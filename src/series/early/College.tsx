import { useRef, useState } from 'react';
import { useMediaAudio } from '../../apps/useMediaAudio';
import './college-player.css';
import type { AppSpec, Context, Desktop, Effect, Episode, PhotoId } from '../core/types';
import { Photo } from '../photos/Photo';
import { Chat } from '../ui/Chat';
import { timeLabel } from '../ui/chat/conversation';
import { Folder, type FolderEntry } from '../ui/Folder';
import { Note } from '../ui/Note';
import { AeroPhotoViewer, Win7Yearbook } from './Win7Yearbook';
import { aeroKeys as a, album, albumName, canReadPhoto, comparePhoto, description, nightDate, nightFile, requestAlbumClose, stopViewer, viewerId, wordId } from './yearbook';
import { c3chat, may, qing, shao } from './story';
import { askForPhoto, cancelSend, canEndCollege, collegeContacts, collegeTalk, dormBill, fullName, later, march, mealEffect, sampleName, sendFile, smallName } from './talk';
import './scenes.css';

const amount=(c:Context)=>c.str('c3.meal')==='bring'?'43.40':'31.40';
const actor=(c:Context)=>c.str('c3.contact',shao);
const stamp = (id:string,from:string,text:string) => ({thread:id,from,text});
export function CollegeFilePicker({ctx:c,onClose}:{ctx:Context;onClose:()=>void}) {
  const latest=c.state.threads[qing]?.messages.filter(m=>m.from==='方晴').at(-1);
  const available=canReadPhoto(c.state,false)||canReadPhoto(c.state,true);
  const busy=c.has('c3.sending')||!c.state.online;
  const send=(kind:'sample'|'photo'|'full'|'document')=>{const e=sendFile(c,kind);if(e){c.act(e);onClose();}};
  return <div className="e3-modal"><section role="dialog" aria-label="选择文件"><h3>选择要发送给方晴的文件</h3>
    <div className="e3-last-message" role="status" aria-atomic="true">
      {latest ? <div key={latest.id}><header>{latest.from}　<time dateTime={latest.at}>{timeLabel(latest.at,true)}</time></header>{latest.text}</div> : '尚未收到方晴的消息'}
    </div>
    <div className="early-send-list"><button data-send="sample" disabled={!canReadPhoto(c.state,false)||busy} onClick={()=>send('sample')}>{sampleName}　活动室门口</button>
      <button data-send="photo" disabled={!available||busy} onClick={()=>send('photo')}>{smallName}　86 KB</button>
      <button data-send="full" disabled={!available||busy} onClick={()=>send('full')}>{fullName}　原尺寸</button>
      <button data-send="document" disabled={!c.has('c3.word.saved')||busy} onClick={()=>send('document')}>毕业册_0521.docx　已保存的版本</button></div>
    {!c.state.online?<p>网络已断开，请检查连接。</p>:!available&&<p>请在“计算机”中接入照片所在的移动硬盘。</p>}
    <footer><button onClick={onClose}>取消</button></footer>
  </section></div>;
}
function CollegeChat({ctx:c}:{ctx:Context}) {
  const [choose,setChoose]=useState(false);
  const thread=actor(c), person=collegeContacts.find(t=>t.thread===thread)!, bill=c.str('c3.bill'), waiting=c.has('c3.sending');
  const onSend=(text:string):Effect|undefined=>{
    if(thread===shao){
      const meal=mealEffect(c,text);if(meal)return meal;
      if(text==='放你书下面了，你回来点一下。'&&!c.has('c3.bill.paid'))return {set:{'c3.bill.tendered':true},schedule:[{id:'c3.bill.confirm',remaining:2850,effect:{ifOnline:true,noEarlierThan:may('20:15'),set:{'c3.bill.paid':true,'c3.bill.outstanding':0},sound:'qq',message:stamp(shao,'老邵',`${amount(c)}，收着了。零钱压你键盘底下了。`)}}]};
    }
    if(thread===qing && text.trim()===c.str('note.clipboard').trim() && text.length>8)return {set:{'c3.sent.excerpt':text},schedule:[{id:'c3.excerpt',remaining:1900,effect:{ifOnline:true,message:stamp(qing,'方晴',text.length<65?'这段可以留，下面不要放太多字。':'照片自己会说，不用每张都升华。')}}]};
  };
  return <div className="early-qq"><Chat ctx={c} app={c3chat} variant="qq12" thread={thread} name={person.name} subtitle={person.subtitle} contacts={collegeContacts.map(p=>({...p,app:c3chat}))}
    history={thread===shao?[{from:'老邵',text:'水电我先交了。',at:may('19:30')},{from:'老邵',text:'论文别再叫最终版了，你已经最终七回了。',at:may('19:31')}]:[]}
    onSelect={id=>{setChoose(false);c.act({set:{'c3.contact':id}});}} choices={collegeTalk(c,thread)} onSend={onSend}
    onPaste={()=>({draft:{thread,text:(c.state.threads[thread]?.draft||'')+c.str('note.clipboard')}})}
    onFile={thread===qing?()=>setChoose(true):undefined}
    footer={thread===shao?<div className="early-attachment"><b>五月宿舍账.txt</b>{bill==='done'?<button data-college="bill-open" onClick={()=>c.open('c3.bill')}>打开</button>:<><span>我的文档</span><button data-college="bill-accept" disabled={!c.state.online} onClick={()=>c.act({set:{'c3.bill':'done','note.c3.bill.saved':dormBill(c.str('c3.meal'))},log:'qq.file.received',detail:'我的文档\\五月宿舍账.txt',target:'c3.bill'})}>{bill==='cancelled'?'重新接收':'接收'}</button><button onClick={()=>c.act({set:{'c3.bill':'cancelled'}})}>取消</button></>}
      {c.has('c3.meal')&&<button data-college="cash-note" onClick={()=>{const text=c.has('c3.bill.paid')?'老邵已收，退宿前一天核押金。':`给老邵 ${amount(c)}，水电 31.40${c.str('c3.meal')==='bring'?'，饭 12':''}，现金。\n明早 9 点，北门打印店。`;c.act({open:'c3.cash',set:{'c3.cash':true,...(!c.has('c3.cash')?{'note.c3.cash.saved':text}:{})},log:'note.save',detail:'寝室便签',target:'c3.cash'});}}>记到便签</button>}</div>:thread===qing?<div className="early-attachment">
      {waiting?<><span>发送中　{c.str('c3.sending')}</span><progress/><button data-college="cancel-send" onClick={()=>c.act(cancelSend)}>取消</button></>:<><button data-college="attach" onClick={()=>setChoose(true)}>发送文件…</button><span>{c.str('c3.transferState')==='sent'?`传输完成　${c.str('c3.sent.name')}`:c.str('c3.transferState')==='cancelled'?'传输已取消':''}</span></>}
      {c.has('c3.sent.photo')&&<button onClick={()=>c.open('c3.attendance')}>核对名单</button>}</div>:undefined}/>
    {choose&&thread===qing&&<CollegeFilePicker ctx={c} onClose={()=>setChoose(false)}/>}
  </div>;
}
function Computer({ctx:c}:{ctx:Context}) {
  const [folder,setFolder]=useState('');
  const [props,setProps]=useState('');
  const {connected:drive,label}=c.state.volume, name=`${label} (E:)`;
  const old=folder==='disk'&&drive;
  const local=folder==='local';
  const device:FolderEntry=drive
    ? {id:'disk',name,icon:'drive',type:'移动硬盘',size:'74.5 GB',onOpen:()=>{c.sound('disk');setFolder('disk');}}
    : {id:'connect-drive',name:`${label==='照片'?'照片盘':label}（未连接）`,icon:'drive',type:'双击接入',onOpen:()=>{setFolder('');c.connectDrive();}};
  const picture=(id:PhotoId)=>c.act({open:'c3.photo',set:{'c3.photo':id},log:'photo.open',detail:'查看本机相册',target:id});
  const localPhoto=(id:PhotoId,title:string):FolderEntry=>({id,name:title,icon:'photos',photo:id,onOpen:()=>picture(id)});
  const historical=(isLocal:boolean):FolderEntry=>({id:isLocal?'local-view':'original',name:nightFile,icon:'photos',date:nightDate,photo:'night',type:'JPEG 图像',size:'2.77 MB',onOpen:()=>{
    if(canReadPhoto(c.state,isLocal))c.act({open:viewerId,set:{[a.source]:isLocal?'local':'disk','c3.viewer.opened':true,...(isLocal?{'c3.viewer.localOpened':true}:{})},at:later(c.state,'20:18'),log:'photo.open',target:nightFile,detail:isLocal?'桌面临时\\纪念册预览':'E:\\大学\\2011-05_社团夜拍',sound:isLocal?'click':'disk'});
  }});
  const files:FolderEntry[]=old?[historical(false),{id:'attendance',name:'活动登记.xlsx',icon:'table',onOpen:()=>c.open('c3.attendance')},
    {id:'sample',name:sampleName,icon:'photos',photo:'campus',date:'2011-05-14 19:10',onOpen:()=>picture('campus')}]:local?[localPhoto('sunset','晚霞.jpg'),localPhoto('campus','活动室门口.jpg'),localPhoto('dinner','散伙饭.jpg'),...(c.has(a.local)?[historical(true)]:[])]:[
    {id:'local',name:'我的图片 (C:)',icon:'folder',onOpen:()=>setFolder('local')},device,
    {id:'text',name:'纪念册文字.txt',icon:'note',onOpen:()=>c.open('c3.text')},{id:'march',name:'2012-03.txt',icon:'note',onOpen:()=>c.open('c3.march')},
    ...(c.has('c3.thesis.print')?[{id:'print',name:'论文_送印版.docx',icon:'book' as const,onOpen:()=>c.open('c3.thesis')}]:[]),
  ];
  const path=old?`${name}\\大学\\2011-05_社团夜拍`:local?'我的图片\\桌面临时\\纪念册预览':'计算机';
  return <div className="early-archive"><Folder ctx={c} files={files} thumbnails display={old||local?'tiles':'details'} path={path} onUp={()=>setFolder('')} onProperties={id=>setProps(id)} tools={<button data-college="root" onClick={()=>setFolder('')}>计算机</button>}/>
    {props&&<div className="e3-modal"><section><h3>属性</h3><p>{files.find(f=>f.id===props)?.name}</p><p>{props==='connect-drive'?'移动硬盘　未连接':props==='disk'?'移动硬盘　NTFS　容量 74.5 GB':props==='original'||props==='local-view'?`JPEG 图像　1600 × 1200　${nightDate}`:path}</p><footer><button onClick={()=>setProps('')}>确定</button></footer></section></div>}
  </div>;
}
function Thesis({ctx:c}:{ctx:Context}) {
  const broken=!c.has('c3.thesis.line'), updated=c.has('c3.thesis.updated');
  return <div className="early-paper"><div className="early-command"><button data-college="line" disabled={!broken} onClick={()=>c.act({set:{'c3.thesis.line':true},log:'word.edit',detail:'删除目录中的手动换行'})}>删除手动换行</button>
    <button data-college="pages" disabled={broken} onClick={()=>c.act({set:{'c3.thesis.updated':true},log:'word.update',detail:'更新目录页码 8、9、10、12'})}>更新页码</button>
    <button data-college="print" disabled={!updated} onClick={()=>c.act({set:{'c3.thesis.print':true},at:later(c.state,'21:44'),log:'word.save',detail:'论文_送印版.docx',target:'c3.thesis'})}>保存送印版</button></div>
    <article><h2>目　录</h2>{['第三章　调研分析','第四章　结论','参考文献',broken?'致\n谢':'致谢'].map((t,i)=><p key={i}><span>{t}</span><i/>{(updated?[8,9,10,12]:[8,10,10,13])[i]}</p>)}</article>
    {c.has('c3.thesis.confirm')&&<div className="e3-modal"><section><h3>Microsoft Office Word</h3><p>是否保存对论文的更改？</p><footer>{['保存','不保存','取消'].map((text,i)=><button key={i} onClick={()=>{
      const power=c.str('c3.thesis.confirm')==='power';
      c.act({set:{'c3.thesis.confirm':null,...(i===1?{'c3.thesis.line':false,'c3.thesis.updated':false}:i===0?{'c3.thesis.saved':true,'c3.thesis.print':updated}:{})},close:i===2?undefined:'c3.thesis'});
      if(i!==2&&power)finish(c);
    }}>{text}</button>)}</footer></section></div>}
  </div>;
}
function Attendance({ctx:c}:{ctx:Context}) {
  const rows=[['陈默','展板','22:14'],['方晴','表格','22:16'],['老邵','搬箱子','22:18'],['蒋宁','接线板','22:08'],['顾佳','胶带','22:17'],['周超','收灯','22:19'],['李鸣','引导','19:10 早退'],['周洁','登记','19:40 早退']];
  return <div className="early-table"><div className="early-command">2011 年 5 月　社团活动登记　|　纸质签到手抄</div><table><thead><tr><th/><th>A</th><th>B</th><th>C</th></tr></thead><tbody>{[['姓名','分工','最后签到'],...rows].map((r,i)=><tr key={i}><th>{i+1}</th>{r.map((cell,j)=><td key={j}>{cell}</td>)}</tr>)}</tbody></table>
    <div className="early-command"><button data-college="credit" onClick={()=>c.act({set:{'c3.credits':true,'c3.word.edit.caption':`活动收尾人员：${rows.slice(0,6).map(r=>r[0]).join('、')}。\n${album(c.state).caption}`,'c3.word.page':3},open:wordId,log:'word.credits',detail:'插入活动收尾人员六人署名'})} disabled={c.has('c3.credits')}>将收尾人员署名插入纪念册</button></div>
  </div>;
}
function Music({ctx:c}:{ctx:Context}) {
  const ref=useRef<HTMLAudioElement>(null);
  const [playing,setPlaying]=useState(false),[error,setError]=useState(false);
  const [at,position]=useState(0),[length,duration]=useState(0);
  const level=c.num('c3.player.level',65),loop=c.has('c3.player.loop');
  const src='assets/chapters/ch01/audio/summer.mp3';
  const {play,pause}=useMediaAudio(ref,src,'diegeticMusic',()=>setError(true));
  const clock=(t:number)=>`${Math.floor(t/60).toString().padStart(2,'0')}:${Math.floor(t%60).toString().padStart(2,'0')}`;
  const seek=(t:number)=>{if(ref.current&&length){ref.current.currentTime=Math.min(t,length);position(ref.current.currentTime);}};
  const toggle=()=>{if(playing)pause();else if(length){setError(false);void play();}};
  return <section className="c3-audio" aria-label="千千静听" onKeyDown={e=>{if(e.key===' '&&e.target instanceof HTMLInputElement){e.preventDefault();toggle();}}}>
    <audio ref={ref} src={src} loop={loop} onLoadedMetadata={e=>{e.currentTarget.volume=level/100;duration(e.currentTarget.duration);}}
      onTimeUpdate={e=>position(e.currentTarget.currentTime)} onPlay={()=>setPlaying(true)} onPause={()=>setPlaying(false)} onEnded={()=>setPlaying(false)}/>
    <div className="c3-audio-readout"><time>{clock(at)}</time><div><b>{error?'无法打开音频文件':'01. 风吹进来'}</b><br/>{playing?'播放':at?'暂停':'停止'}　MP3　{loop?'单曲循环':'顺序播放'}</div><i>TTPlayer</i></div>
    <input type="range" aria-label="播放位置" min="0" max={length} step="0.1" value={at} onChange={e=>seek(+e.target.value)}/>
    <div className="c3-audio-keys"><button aria-label="回到开头" onClick={()=>seek(0)}>Ⅰ◀</button><button aria-label={playing?'暂停':'播放'} onClick={toggle} disabled={!length}>{playing?'Ⅱ':'▶'}</button>
      <button aria-label="停止" onClick={()=>{pause();seek(0);}}>■</button><button aria-label="单曲循环" aria-pressed={loop} onClick={()=>c.act({set:{'c3.player.loop':!loop}})}>↻</button><span>音量</span>
      <input aria-label="播放器音量" type="range" min="0" max="100" value={level} onChange={e=>{if(ref.current)ref.current.volume=+e.target.value/100;c.act({set:{'c3.player.level':+e.target.value}});}}/></div>
    <button className="c3-audio-track" onDoubleClick={()=>{seek(0);void play();}}>01　风吹进来.mp3 <span>{clock(length)}</span></button>
  </section>;
}
function thesisDirty(c:Context){return c.has('c3.thesis.line')&&!c.has('c3.thesis.print')&&!c.has('c3.thesis.saved');}
function finish(c:Context,saving=false){
  if(c.has('c3.sending'))c.act(cancelSend);
  if(!canEndCollege(c.state,saving)){c.power();return;}
  c.act({at:later(c.state,'22:31'),complete:true,log:'session.shutdown',detail:'保存会话并关机',sound:'shutdown'});
}
function note(c:Context,id:string,title:string,text:string,visible=false): AppSpec {
  return {id,title:`${title} - 记事本`,label:title,icon:'note',hidden:!visible,render:()=><Note id={id} path={`我的文档\\${title}`} text={text} ctx={c}/>};
}
function college(c:Context):Desktop {
  const s=c.state;
  const small=!!c.has('c3.sent.photo'), read=c.has('c3.viewer.localOpened');
  const apps:AppSpec[]=[
    {id:'c3.computer',title:'计算机',icon:'computer',box:{x:160,y:111,width:745,height:488},render:()=><Computer ctx={c}/>},
    {id:c3chat,title:'QQ 2012',icon:'qq',unread:collegeContacts.reduce((n,t)=>n+(s.threads[t.thread]?.unread??0),0),box:{x:104,y:54,width:675,height:562},render:()=><CollegeChat ctx={c}/>},
    {id:wordId,title:albumName(s)+' - Microsoft Word',label:albumName(s),icon:'book',box:{x:187,y:28,width:755,height:677},render:()=><Win7Yearbook ctx={c} onPower={saving=>{if(thesisDirty(c))c.act({set:{'c3.thesis.confirm':'power'},focus:'c3.thesis'});else finish(c,saving);}}/>,onClose:()=>{const e=requestAlbumClose(s);if(e){c.act(e);return false;}}},
    {id:'c3.thesis',title:c.has('c3.thesis.print')?'论文_送印版.docx - Microsoft Word':`论文_最终版7.docx${thesisDirty(c)?' *':''} - Microsoft Word`,label:'老邵的论文',icon:'book',box:{x:692,y:99,width:520,height:521},render:()=><Thesis ctx={c}/>,onClose:()=>{if(thesisDirty(c)){c.act({set:{'c3.thesis.confirm':'close'}});return false;}}},
    {id:viewerId,title:nightFile+' - Windows 照片查看器',label:'社团夜拍',icon:'photos',hidden:true,box:{x:618,y:93,width:580,height:497},render:()=><AeroPhotoViewer ctx={c}/>,onMove:box=>{const e=comparePhoto(s,box);if(e)c.act({...e,at:e.actor==='anomaly'?later(s,'20:34'):undefined});},onClose:()=>{c.act(stopViewer());}},
    {id:'c3.photo',title:'Windows 照片查看器',hidden:true,icon:'photos',render:()=><div className="early-disk-photo"><Photo id={c.str('c3.photo') as PhotoId}/></div>},
    {id:'c3.attendance',title:'活动登记.xlsx - Microsoft Excel',label:'活动登记.xlsx',icon:'table',hidden:!small,box:{width:550,height:415},render:()=><Attendance ctx={c}/>},
    {id:'c3.music',title:'千千静听',icon:'music',fixed:true,box:{width:375,height:202},render:()=><Music ctx={c}/>},
    note(c,'c3.bill','五月宿舍账.txt',dormBill(c.str('c3.meal')),c.str('c3.bill')==='done'),note(c,'c3.cash','寝室便签.txt','',c.has('c3.cash')),
    note(c,'c3.text','纪念册文字.txt',description,true),note(c,'c3.march','2012-03.txt',march,true),
    note(c,'c3.display','显示问题_随手记.txt',`旧盘的 2011 合照拖动时闪了一下，脸像是叠在一起。${read?'拷到本机正常。':''}可能照片查看器，也可能显卡驱动。\n别为这个去重装系统。纪念册还没做完。`,c.has(a.seen)),
  ];
  const unread=collegeContacts.find(t=>s.threads[t.thread]?.unread);
  const ready=canEndCollege(s);
  return {apps,notification:unread&&!c.isOpen(c3chat)?{id:`c3-${unread.thread}-${s.threads[unread.thread].messages.length}`,title:unread.name,text:s.threads[unread.thread].messages.at(-1)?.text||'',app:c3chat}:undefined,
    onNetwork:online=>{if(!online&&c.has('c3.sending'))c.act(cancelSend);},onDrive:connected=>{
      if(!connected){if(c.has('c3.sending')&&c.has('c3.sendFromDisk'))c.act(cancelSend);c.act(stopViewer());}
    },onPower:()=>{
      const request=requestAlbumClose(s,'power');if(request){c.act(request);return false;}
      if(thesisDirty(c)){c.act({set:{'c3.thesis.confirm':'power'},focus:'c3.thesis'});return false;}
      if(!ready){if(c.has('c3.sending'))c.act(cancelSend);return;}
      finish(c);return false;
    },interlude:{title:'结束今天的桌面',text:ready?'想再改一页可以回到桌面。关闭计算机前请先保存或关闭已编辑的记事本。':'纪念册还在初排。排好照片保存一版，或检查过查看器以后，再结束今天。现在关机会保留当前进度。',disabled:!ready||s.windows.some(w=>typeof s.facts[`note.${s.facts['note.window.'+w.id]??w.id}.draft`]==='string'),onContinue:()=>{college(c).onPower?.();}},
  };
}
export const chapter3:Episode={chapter:3,era:'win7',title:'我们也在照片里',at:may('19:42'),intro:'毕业纪念册还差社团照片，老邵正要下楼买饭。',start:s=>({
  volume:{files:[...s.volume.files,nightFile]},open:['c3.thesis',wordId],set:{'c3.contact':shao,'c3.bill.outstanding':31.4},message:stamp(shao,'老邵','下楼？我去买饭。还有，你的水电钱别忘了。'),sound:'qq',
  schedule:[askForPhoto(42000)],
}),desktop:college};
