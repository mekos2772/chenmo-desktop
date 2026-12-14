import { useEffect, useRef, useState } from 'react';
import { Chat } from '../ui/Chat';
import { Note } from '../ui/Note';
import { Folder } from '../ui/Folder';
import { XpPhoto } from './XpPhoto';
import type { AppSpec, Context, Desktop, Effect, Episode } from '../core/types';
import { backupBusy, backupKeys as k, beginTransfer, cancelBackup, storedPhotos, transferReady, type BackupPhoto } from './backup';
import { XpBackupExplorer } from './XpBackupExplorer';
import { XpDump, XpPreview } from './XpPreview';
import { recordingApps } from './SchoolRecorder';
import { draft as audioDraft, player } from './recordings';
import { backupId, c2chat, cancelReceive, catalogue, copyReport, day, defaultReceive, group, groupHistory, help, interruptAnomaly, messageDraft, morning, packageFolder, packageName, receivePhotos, schoolNotes, sources, yong, yongHistory, yongMessage } from './story';
import { schoolContacts, schoolTalk } from './talk';
import { lunchName, lunchNote, openLunch } from './story';
import './scenes.css';

const chapterTitle = '备份完成之前';
const school = 'C:\\Documents and Settings\\陈默\\桌面\\考后整理';
const run = (ctx:Context,e?:Effect) => { if(e)ctx.act(e); };
const prompt = (ctx:Context) => ctx.str('c2.contact',group);
const tomorrow = (ctx:Context) => `刚才电脑蓝屏，照片还没有全部看完。\n盘先放着，别急着删电脑上的东西。\n${ctx.str('c2.agreement')==='accepted'?'九点大勇来。':''}上午还有事，醒了先看 QQ。`;
const notePath = (key:string) => `${school}\\${schoolNotes[key][0]}`;
const phase = (c: Context) => c.state.at.slice(11,16);

function Stage({ctx}:{ctx:Context}) {
  const {state}=ctx, restart=ctx.str(k.phase)==='interrupted';
  useEffect(()=>{
    if(restart && !ctx.has('c2.anomaly.started') && !ctx.has('c2.morning') && !ctx.paused && !ctx.has('c2.typing'))ctx.act(messageDraft(state));
  },[ctx,state,restart]);
  if(['blue','reboot'].includes(ctx.str(k.phase)))return <XpDump ctx={ctx}/>;
  if(ctx.has('c2.promptLunch')) {
    const local=ctx.has('c2.lunchReceived');
    const dismiss=()=>ctx.act({set:{'c2.promptLunch':false}});
    return <div className="early-prompt" role="dialog" aria-label="关闭计算机前"><section>
      <b>{local?'接收的文件':'高三（3）班　陶晓雯'}</b>
      <p>{local?'食堂的手机原图还在电脑上。':'晓雯把食堂的手机原图放到群里了，托你也存一份。'}<br/>现在关机会保留当前进度，下次从这里继续。</p>
      <footer><button data-school="save-lunch" disabled={!local&&!state.online} onClick={()=>run(ctx,openLunch(state))}>{local?'打开所在文件夹':'接收并打开文件夹'}</button>
        <button onClick={()=>{dismiss();ctx.power();}}>仍然关机</button><button onClick={dismiss}>取消</button></footer>
    </section></div>;
  }
  if(ctx.has('c2.sleep'))return <div className="early-night"><h2>2008 年 6 月 9 日　09:27</h2><p>收到的消息</p><button data-school="morning" onClick={()=>ctx.act(morning(state))}>查看上午的消息</button><button onClick={ctx.pause}>暂停</button></div>;
  if(ctx.has('c2.promptDraft'))return <div className="early-prompt" role="dialog"><section><p>是否保留尚未发送的消息？</p><footer>
    <button onClick={()=>ctx.act({close:c2chat,set:{'c2.promptDraft':false}})}>保留</button><button onClick={()=>ctx.act({close:c2chat,set:{'c2.promptDraft':false},draft:{thread:prompt(ctx),text:''}})}>不保留</button><button onClick={()=>ctx.act({set:{'c2.promptDraft':false}})}>取消</button>
  </footer></section></div>;
  return null;
}

function Attachment({ctx}:{ctx:Context}) {
  const status=ctx.str('c2.receive'), receiving=status==='receiving', done=status==='done';
  const path=ctx.str('c2.receive.path',defaultReceive), timer=ctx.state.queue.find(t=>t.id==='c2.receive');
  return <div className="early-attachment" data-receive={status||'pending'}><b>{packageName}　38.6 MB</b>
    {done ? <><span>已接收</span><button data-school="unpack" onClick={()=>ctx.open('c2.rar')}>{ctx.has('c2.extracted')?'打开文件夹':'打开'}</button></> : <>
      <select aria-label="保存到" value={path} disabled={receiving} onChange={e=>ctx.act({set:{'c2.receive.path':e.target.value}})}><option value={defaultReceive}>接收的文件</option><option value={school}>考后整理</option></select>
      {receiving?<progress max={4300} value={4300-(timer?.remaining??0)}/>:<button data-school="receive" disabled={!ctx.state.online} onClick={()=>run(ctx,receivePhotos(ctx.state,path))}>{status==='cancelled'?'重新接收':'接收'}</button>}
      {status!=='cancelled'?<button data-school="reject" onClick={()=>ctx.act(cancelReceive(ctx.state))}>{receiving?'取消':'拒绝'}</button>:<span>已取消</span>}
    </>}
  </div>;
}

function SchoolQQ({ctx}:{ctx:Context}) {
  const thread=prompt(ctx), friend=thread===yong, overnight=ctx.has('c2.morning'), after=ctx.state.volume.anchor==='disk';
  const sleeping=friend && ctx.has('c2.yongAway');
  const contact=schoolContacts.find(c=>c.thread===thread)!;
  const history=friend?yongHistory:groupHistory;
  const choices=schoolTalk(ctx,thread).map(p=>sleeping?{...p,reply:[]}:p);
  const meeting=ctx.str('c2.agreement')==='accepted';
  const draftHelp=()=>{
    ctx.act({draft:{thread:yong,text:help},set:{'c2.help.draft':help,'c2.help.source':'choice'},log:'draft.created',detail:help,target:yong});
    requestAnimationFrame(()=>{const input=document.querySelector<HTMLTextAreaElement>('[data-window-id="c2.qq"] textarea');input?.focus();input?.setSelectionRange(help.length,help.length);});
  };
  return <Chat ctx={ctx} app={c2chat} variant="qq08" thread={thread} name={contact.name} subtitle={sleeping?'离线　可发送离线消息':contact.subtitle} contacts={schoolContacts.map(t=>({...t,app:c2chat}))}
    onSelect={id=>{const cancel=interruptAnomaly(ctx.state,'switched');ctx.act({...cancel,set:{...cancel.set,'c2.contact':id}});}} history={history} choices={choices}
    onVideo={!overnight ? ()=>ctx.open('c2.preview'):undefined}
    onDraft={text=>{
      const interrupted=interruptAnomaly(ctx.state,'edited');
      return {...interrupted,set:{...interrupted.set,'c2.typing':true,...(friend&&!after&&phase(ctx)==='03:08'?{'c2.help.draft':text,'c2.help.source':'typed'}:{})},schedule:[{id:'c2.typing',remaining:750,effect:{set:{'c2.typing':false}}}]};
    }}
    onSend={text=>{
      const interrupted=interruptAnomaly(ctx.state,'manual');
      const consent=friend && !after && phase(ctx)==='02:38' && /今天不去|改天再挖|不去了/.test(text)?'canceled':friend && !after && phase(ctx)==='02:38' && /九点老地方|九点见|行吧，九点/.test(text)?'accepted':'';
      const alarm=friend&&!after&&/不对|别下|救|出事/.test(text);
      return {cancel:interrupted.cancel,set:{...interrupted.set,...(consent?{'c2.agreement':consent}:{}),...(alarm?{'c2.help.sent':text}:{}),...(overnight?{'c2.morningReply':text}:{})}};
    }}
    footer={friend&&!after&&!ctx.has('c2.extracted')?<Attachment ctx={ctx}/>:!friend&&!after&&ctx.has('c2.lunchOffered')?
      <div className="early-attachment"><b>{lunchName}　323 KB</b><button data-school="lunch" disabled={(!ctx.has('c2.lunchReceived')&&!ctx.state.online)||backupBusy(ctx.state)} onClick={()=>run(ctx,openLunch(ctx.state))}>{ctx.has('c2.lunchReceived')?'打开所在文件夹':'接收并打开文件夹'}</button></div>:undefined}>
    {!friend&&!after&&<button type="button" data-school="album" disabled={!ctx.state.online} onClick={()=>ctx.act({set:{'c2.albumRetrieved':true,'c2.backup.path':'C:\\我的文档\\群相册'},open:backupId,log:'qq.album',detail:'下载群相册中的两张小图',target:group})}>群相册</button>}
    {friend && !after && meeting&&!ctx.has('c2.memo')&&<button type="button" data-school="memo" onClick={()=>ctx.act({set:{'c2.memo':true,'note.c2.appointment.saved':schoolNotes.appointment[1]},open:'c2.appointment',log:'note.save',target:'c2.appointment',detail:'存为上午的事.txt'})}>存个便条</button>}
    {friend&&!after&&ctx.has(k.final)&&backupBusy(ctx.state)&&<button data-school="help" type="button" onClick={draftHelp}>大勇，我这边不对</button>}
    {friend&&after&&!overnight&&<button data-school="tomorrow" type="button" onClick={()=>ctx.act({open:'c2.tomorrow',set:ctx.has('note.c2.tomorrow.saved')||ctx.has('note.c2.tomorrow.draft')?{}:{'note.c2.tomorrow.draft':tomorrow(ctx)}})}>明日便条</button>}
  </Chat>;
}

function Unpack({ctx}:{ctx:Context}) {
  const path=packageFolder(ctx.state), done=ctx.has('c2.extracted');
  return <div className="early-archive"><div className="early-command"><button data-school="extract" onClick={()=>ctx.act({set:{'c2.extracted':true,'c2.backup.path':path,[k.selection]:[]},open:backupId,close:'c2.rar',log:done?'folder.open':'archive.extract',detail:`${done?'打开':'解压到'} ${path}`,target:packageName})}>{done?'打开文件夹':'解压到…'}</button><span>{path}</span></div>
    <Folder ctx={ctx} compact display="details" path={path} files={catalogue(ctx.state).filter(f=>f.id.startsWith('c2.card.')).map(f=>({...f,icon:'photos',type:'JPEG 图像'}))}
      onOpen={id=>ctx.act({set:{'c2.thumb':id,'c2.thumbDisk':false,'c2.fragment':null},open:'c2.picture',cancel:['c2.fragment']})}/><div className="early-command">12 个文件　38.6 MB</div></div>;
}

function SchoolFiles({ctx}:{ctx:Context}) {
  const [rename, setRename]=useState(false);
  const [text,setText]=useState(ctx.str('c2.studyName','高考复习'));
  return <div className="early-archive"><div className="early-command"><span>本地磁盘 (C:)　可用空间 {ctx.str('c2.receive')==='done'?'53.8':'92.4'} MB</span>
    <button onClick={()=>ctx.open(backupId)}>我的图片</button><button onClick={()=>setRename(!rename)}>重命名复习资料</button></div>
    {rename&&<form className="early-command" onSubmit={e=>{e.preventDefault();if(text.trim()){ctx.act({set:{'c2.studyName':text.trim()},log:'file.rename',detail:text.trim(),target:'c2.study'});setRename(false);}}}><input aria-label="资料名称" value={text} onChange={e=>setText(e.target.value)}/><button>确定</button></form>}
    <Folder ctx={ctx} path={school} display="details" files={[
      ...['keep','box','summer',...(ctx.has('c2.memo')?['appointment']:[])].map(id=>({id:'c2.'+id,name:schoolNotes[id][0],icon:'note' as const,date:'2008-06-08 22:16'})),
      {id:'c2.study',name:ctx.str('c2.studyName','高考复习'),icon:'folder'},
      ...(ctx.has('c1.diaryAvailable')?[{id:'c2.diary',name:ctx.str('c1.diaryName','日记.txt'),icon:'note' as const}]:[]),
      ...(ctx.str('c2.receive')==='done'?[{id:'c2.rar',name:packageName,icon:'file' as const,size:'38.6 MB'}]:[]),
      {id:backupId,name:'我的图片',icon:'photos'},
    ]} onOpen={id=>ctx.open(id)}/></div>;
}

function DiskPicture({ctx}:{ctx:Context}) {
  const item=catalogue(ctx.state).find(f=>f.id===ctx.str('c2.thumb'));
  const disk=ctx.has('c2.thumbDisk'), visible=!!item&&(!disk||ctx.state.volume.connected);
  const ref=useRef<HTMLDivElement>(null);
  const active=ctx.str('c2.fragment');
  useEffect(()=>{
    if(!disk || !visible || ctx.paused || ctx.state.volume.anchor!=='disk' || ctx.has('c2.fragment.seen') || active!=='pending' || !ref.current)return;
    const b=ref.current.getBoundingClientRect();
    if(!b.width || !ref.current.contains(document.elementFromPoint(b.left+b.width*.5,b.top+b.height*.79)))return;
    ctx.act({set:{'c2.fragment':'show','c2.fragment.seen':true,'c2.disk_read_fragment_presented':true},log:'photo.fragment',detail:'查看器下缘出现短暂的同脸图像',target:item?.id,actor:'anomaly',
      schedule:[{id:'c2.fragment',remaining:1150,effect:{ifConnected:true,ifOpen:'c2.picture',set:{'c2.fragment':null,'c2.fragment.end':'redraw'}}}]});
  },[active,ctx,disk,item,visible]);
  return <div className="early-disk-photo" ref={ref}>{visible?<><XpPhoto key={item.id} item={item}/>
    {disk&&active==='show'&&<div data-disk-fragment="visible"/>}</>:<span>设备未连接。</span>}</div>;
}
function openDisk(ctx:Context,item:BackupPhoto) {
  const show=ctx.state.volume.anchor==='disk' && !ctx.has('c2.fragment.seen');
  ctx.act({open:'c2.picture',set:{'c2.thumb':item.id,'c2.thumbDisk':true,'c2.disk_read_request_id':ctx.state.revision,'c2.source_file_id':item.id,'c2.fragment':null},
    log:'photo.open',target:item.id,detail:`F:\\${ctx.str(k.folder)}\\${item.name}`,sound:'disk',ifConnected:true,
    schedule:show?[{id:'c2.fragment',remaining:1300,effect:{ifConnected:true,ifOpen:'c2.picture',set:{'c2.fragment':'pending'}}}]:[]});
}
function Results({ctx}:{ctx:Context}) {
  const photos=storedPhotos(ctx.state,catalogue(ctx.state));
  return <div className="early-archive"><div className="early-command"><b>复制中断</b><button onClick={()=>ctx.open('c2.report')}>查看复制结果</button><span>F:\{ctx.str(k.folder)}</span></div>
    <Folder ctx={ctx} compact display="icons" thumbnails path={'F:\\'+ctx.str(k.folder)} files={ctx.state.volume.connected?photos.map(f=>({...f,icon:'photos',thumbnail:<XpPhoto item={f} thumbnail/>,onOpen:()=>openDisk(ctx,f)})):[]}/>
    <div className="early-command">{ctx.state.volume.connected?`文件夹内有 ${photos.length} 张照片，原位置的文件未删除。`:'设备已断开'}</div></div>;
}
function SchoolNotes(ctx:Context): AppSpec[] {
  return Object.entries(schoolNotes).map(([key,[name,text]])=>({id:`c2.${key}`,title:`${name} - 记事本`,label:name,icon:'note',hidden:!((key==='appointment' && ctx.has('c2.memo')) || (key==='tomorrow' && ctx.has('note.c2.tomorrow.saved'))),render:()=><Note ctx={ctx} id={`c2.${key}`} path={notePath(key)} text={text}/>}));
}
function schoolSegment(ctx:Context):Desktop['interlude'] {
  const {state}=ctx, stamp=phase(ctx), ready=transferReady(state);
  const audioDirty=ctx.isOpen(player)&&ctx.list(audioDraft).length>0;
  const editing=audioDirty||state.windows.some(w=>typeof state.facts[`note.${state.facts['note.window.'+w.id]??w.id}.draft`]==='string');
  const busy=backupBusy(state)||ctx.str('c2.receive')==='receiving';
  if(['blue','reboot','fault'].includes(ctx.str(k.phase))||ctx.has('c2.sleep'))return;
  if(stamp==='03:08')return {title:'继续复制',disabled:!ready||audioDirty,
    text:audioDirty?'录音机中还有未保存的更改，请先保存或关窗处理。':ready?'最后一张照片正在写入。也可以返回桌面，继续整理或取消。':busy?'请回到桌面处理当前复制。':ctx.has('c2.lunchOffered')?'晓雯想留一份食堂的手机原图。可以在班群里接收，再从“我的电脑”复制到照片盘。也可以选自己想留的照片。':!sources(state).length?'电脑上还没有相片。可以从班群相册下载，或接收大勇的原图并解压。':'在“我的电脑”把最后一批照片复制到移动硬盘。已有的照片可以重新选择并覆盖。',
    onContinue:()=>run(ctx,beginTransfer(state))};
  const morningNow=ctx.has('c2.morning');
  const next=stamp==='01:26'?'02:38':stamp==='02:38'?'03:08':'09:27';
  const tip=editing?'还有未保存的文件，请先保存或关窗处理。':busy?'文件仍在传输。可返回桌面等它完成，或取消。':morningNow?'上午的消息已送达，可继续聊天，也可以合上这台电脑。':`下一段　${next}　${next==='02:38'?'整理收尾':next==='03:08'?'最后一批。保留当前文件与窗口。':'查看上午的消息'}`;
  return {title:morningNow?'结束本章':`进入下一时段　${next}`,text:tip,disabled:editing||busy,onContinue:()=>{
    if(morningNow){ctx.act({complete:true,sound:'shutdown'});return;}
    if(next==='09:27'){ctx.act(morning(state));return;}
    const invitation=next==='02:38'?['郭磊刚回来说少了后面几张，我又给他重传了。今晚最后一次，再掉就不给了。','对了，上午九点还去不去？','你那个摄像头现在还能用不？郭磊说上大学还要在群里开视频。']:ctx.has('c2.yongAway')?[]:['总算传完了。他刚才回我“收到了”，就这三个字让我熬到三点。','你那边完了没？我等你关，省得你又挑一晚上。'];
    const offer=next==='03:08'&&state.online&&storedPhotos(state,catalogue(state)).length>0;
    const message=[...invitation.map(yongMessage),...(offer?[lunchNote]:[])];
    ctx.act({at:day(next),log:'session.segment',detail:`${next}　${next==='02:38'?'整理收尾':'最后一批'}`,set:{'c2.contact':offer&&ctx.has('c2.yongAway')?group:yong,'c2.lunchOffered':offer},...(state.online&&message.length?{message,sound:'qq' as const}:{})});
  }};
}

function desktop(ctx:Context): Desktop {
  const {state}=ctx, after=state.volume.anchor==='disk', am=ctx.has('c2.morning'), stamp=phase(ctx);
  const showing=ctx.str(k.phase), locked=ctx.has('c2.sleep')||showing==='blue'||showing==='reboot';
  const apps:AppSpec[]=[
    {id:backupId,title:after?'复制结果':'我的电脑',icon:'computer',hidden:am,box:{x:190,y:178,width:828,height:466},render:()=>after?<Results ctx={ctx}/>:<XpBackupExplorer ctx={ctx} catalogue={catalogue(state)} sourceIds={sources(state)} finalBatch={stamp==='03:08'} onOpenDisk={item=>openDisk(ctx,item)}/>,onClose:()=>{run(ctx,cancelBackup(state));}},
    {id:'c2.files',title:'考后整理',icon:'folder',hidden:after,box:{x:215,y:125,width:677,height:460},render:()=><SchoolFiles ctx={ctx}/>},
    {id:c2chat,title:'QQ 2008',icon:'qq',unread:(state.threads[group]?.unread??0)+(state.threads[yong]?.unread??0),box:{x:82,y:24,width:630,height:528},render:()=><SchoolQQ ctx={ctx}/>,onClose:()=>{
      run(ctx,ctx.str('c2.anomaly.result')==='editing'?interruptAnomaly(state,'closed'):undefined);
      if(state.threads[prompt(ctx)]?.draft && !after){ctx.act({set:{'c2.promptDraft':true}});return false;}
    }},
    {id:'c2.preview',title:'视频设置 - 本地预览',label:'本地预览',icon:'camera',hidden:am,box:{x:715,y:10,width:304,height:317},render:()=><XpPreview ctx={ctx} typing={ctx.has('c2.typing')}/>},
    {id:'c2.rar',title:packageName+' - WinRAR',icon:'file',hidden:after||ctx.str('c2.receive')!=='done',label:packageName,box:{x:190,y:85,width:655,height:446},render:()=><Unpack ctx={ctx}/>},
    {id:'c2.picture',title:catalogue(state).find(f=>f.id===ctx.str('c2.thumb'))?.name+' - Windows 图片和传真查看器',icon:'photos',hidden:true,box:{x:101,y:138,width:600,height:492},render:()=><DiskPicture ctx={ctx}/>,onClose:()=>{ctx.act({set:{'c2.fragment':null,'c2.thumbDisk':false,...(ctx.has('c2.fragment')?{'c2.fragment.end':'close'}:{})},cancel:['c2.fragment']});}},
    {id:'c2.report',title:'复制结果.txt - 记事本',hidden:true,icon:'note',render:()=><Note ctx={ctx} id="c2.report" path="复制结果.txt" text={copyReport(state)}/>},
    {id:'c2.diary',title:ctx.str('c1.diaryName','日记.txt')+' - 记事本',hidden:true,icon:'note',render:()=><Note ctx={ctx} id="c2.diary" path={ctx.str('c1.diaryName','日记.txt')} text={ctx.str('c1.diary')}/>},
    ...recordingApps(ctx),
    ...SchoolNotes(ctx),
  ];
  return {apps,locked,overlay:<Stage ctx={ctx}/>,interlude:schoolSegment(ctx),
    onDrive:connected=>{
      if(!connected&&backupBusy(state)){run(ctx,cancelBackup(state,true));return false;}
      if(!connected&&ctx.has('c2.thumbDisk'))ctx.act({set:{'c2.fragment':null,'c2.fragment.end':'removed'},cancel:['c2.fragment'],close:'c2.picture'});
    },
    onNetwork:online=>{
      if(!online && ctx.str('c2.receive')==='receiving')ctx.act(cancelReceive(state,true));
      if(online&&stamp==='03:08'&&!after&&!ctx.has('c2.lunchOffered')&&storedPhotos(state,catalogue(state)).length)ctx.act({set:{'c2.lunchOffered':true},message:lunchNote,sound:'qq'});
    },
    onPower:()=>{
      if(ctx.isOpen(player)&&ctx.list(audioDraft).length){ctx.close(player);return false;}
      if(!after&&stamp==='03:08'&&ctx.has('c2.lunchOffered')&&!backupBusy(state)&&ctx.str('c2.receive')!=='receiving'){
        ctx.act({set:{'c2.promptLunch':true}});return false;
      }
      if(backupBusy(state))run(ctx,cancelBackup(state));
      if(ctx.str('c2.receive')==='receiving')ctx.act(cancelReceive(state,true));
      if(am){ctx.act({complete:true,sound:'shutdown'});return false;}
      if(after){ctx.act({set:{'c2.sleep':true},clearTimers:true,resetWindows:true,sound:'shutdown',log:'session.shutdown',detail:'关闭计算机'});return false;}
    }};
}

export const chapter2:Episode={chapter:2,title:chapterTitle,era:'xp',at:day('01:26'),intro:'按 Esc 查看当晚安排和下一时段。右下角的硬盘图标可接入或弹出模拟设备。',
  start:()=>({open:c2chat,set:{'c2.contact':group,'c2.agreement':'unanswered'},sound:'qq',message:[{thread:group,from:'陶晓雯',text:'我妈睡了，我才敢开电脑。'},{thread:group,from:'陶晓雯',text:'你们最后那个单词填的是啥，我越想越觉得写错了。'},yongMessage('轮到你了，接一下。我给郭磊传了两次，他两次都掉线。'),yongMessage('别用群相册那张，你放大一看，全班都跟抹了油似的。')]}),desktop};
