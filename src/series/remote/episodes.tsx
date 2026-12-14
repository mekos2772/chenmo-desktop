import {useEffect, useState} from 'react';
import {BootScreen,PowerMessage} from '../player/Power';
import type {Context, Desktop, Effect, Episode, AppSpec} from '../core/types';
import {Chat} from '../ui/Chat';
import {Note} from '../ui/Note';
import {Folder,type FolderEntry} from '../ui/Folder';
import {Photo} from '../photos/Photo';
import {Win7Yearbook} from '../early/Win7Yearbook';
import {albumName,requestAlbumClose,wordId,unsavedAlbum,nightDate,nightFile} from '../early/yearbook';
import {dormBill} from '../early/talk';
import {HistoricalCapture} from '../tablet/HistoricalCapture';
import {sharing,visibleFrame,control,unshare,copyToTemp,installUpdate,readDetails,cancelEject,deferUpdate} from '../tablet/model';
import {invitation,morning,phrases,qing,ready,say,takeFrame,time,unplug,yong} from './story';
import './remote.css';

const people=[{thread:qing,name:'方晴',app:'c4.qq'},{thread:yong,name:'大勇',app:'c4.qq'}];
const folder='c4.folder',assist='c4.assist',qq='c4.qq',eject='c4.eject',inspect='c4.inspect',update='c4.update';
const apply=(c:Context,e?:Effect)=>{if(e)c.act(e);};
const dialog=(c:Context,key:string)=>c.act({set:{'c4.updatePage':key}});
const shared=(c:Context)=>sharing(c.state);
const stop=(c:Context)=>c.act({...unshare(),set:{...unshare().set,'c4.invited':false},close:assist,sound:'unplug'});
function Messenger({c}:{c:Context}){
  const current=c.str('c4.who',qing),friend=current===yong;
  const [file,setFile]=useState(false);
  const thread=people.find(p=>p.thread===current)??people[0];
  return <Chat ctx={c} {...thread} contacts={people} variant="qq12" subtitle={c.state.online?'在线':'离线'} choices={phrases(c,current)}
    onSelect={id=>{setFile(false);c.act({set:{'c4.who':id}});}}
    onRemote={friend?()=>apply(c,invitation(c.state)):undefined}
    onFile={friend?()=>c.open('c4.received'):()=>setFile(true)}
    onSend={(text):Effect|undefined=>{
      if(!friend)return;
      if(c.has('c4.installed')&&!c.has('c4.morning'))return {set:{'c4.followup':true},log:'remote.followup',detail:'更新后给大勇回信'};
      if(!c.has('c4.contacted')&&!phrases(c,current).some(p=>p.text===text || p.aliases?.includes(text)))return {set:{'c4.contacted':true},schedule:[{id:'c4.online',remaining:2150,effect:{ifOnline:true,message:say('我在。是那张照片吗？你可以点上面的远程协助，或者打字跟我说。'),sound:'qq'}}]};
    }}
    footer={file?<div className="rm-file">发送文件　<button disabled={!c.state.online} onClick={()=>{setFile(false);c.act({message:{from:'陈默',thread:qing,text:'[文件] '+albumName(c.state).replace(' *','')},schedule:[{id:'c4.book',remaining:2100,effect:{ifOnline:true,sound:'qq',message:{from:'方晴',thread:qing,text:c.has('c3.word.saved.photo')?'照片和标题都在。页数我再对一遍。':'收到。照片那页还空着，你记得补上。'}}}]});}}>{albumName(c.state).replace(' *','')}（已保存）</button><button onClick={()=>setFile(false)}>取消</button></div>:undefined}/>
}
function remoteTarget(c:Context):{text:string;button:string;open:string;set?:Effect['set'];ifConnected?:true}{
  if(!c.state.volume.connected)return {text:'看到了。把硬盘接上，在计算机里找大学那一层。',button:'请他打开计算机',open:folder,set:{'c4.location':'root'}};
  if(c.isOpen(inspect))return {text:'你已经开了属性。你来点，常规和详细信息来回切两次，我看着。',button:'请他切回属性',open:inspect};
  if(c.isOpen('c4.original') || (c.isOpen(folder)&&c.str('c4.location')==='night'))return {
    text:'图已经找到了啊。你把 QQ 挪开，在属性里来回切两次详细信息，我看着。',button:'请他打开照片属性',open:inspect,
    set:{'c4.source':'original','c4.tab':'general','c4.annotation':''},ifConnected:true,
  };
  return {text:'盘已经接上了。在大学那一层找夜拍，你开一下原图的属性。',button:'请他打开照片盘',open:folder,set:{'c4.location':'drive'},ifConnected:true};
}
function Assist({c}:{c:Context}){
  const permission=c.str('c4.permission');
  const target=remoteTarget(c);
  const allow=(grant:boolean)=>c.act({set:{'c4.shared':true,'c4.control':grant,'c4.paused':false,'c4.permission':'live','c4.stopped':false},close:assist,
    log:'remote.share.start',detail:grant?'允许大勇操作当前桌面':'只与大勇共享屏幕',message:say(target.text+(grant?'要我帮忙就点上头的“'+target.button+'”。':'')),sound:'plug'});
  const decline=(later:boolean)=>c.act({close:assist,set:{'c4.permission':'','c4.invited':later},log:later?'remote.defer':'remote.decline',detail:later?'稍后处理':'未开放桌面',
    message:later?undefined:say('行，打字也能讲。先看看原盘照片的属性，详细信息多点进去一次。')});
  return <div className="rm-dialog rm-remote"><header>QQ 远程协助</header>
    {!c.state.online?<p>网络连接已断开。</p>:c.has('c4.shared')?<><p>正在与大勇共享桌面。</p><button onClick={()=>stop(c)}>停止共享</button></>:permission==='choose'?<>
      <p>共享整个桌面</p><p>大勇能看到桌面上显示的窗口和通知。选择允许控制后，可以随时按 Esc 收回。</p>
      <footer><button data-rm="watch" autoFocus onClick={()=>allow(false)}>我自己操作</button><button onClick={()=>allow(true)}>允许大勇控制</button><button onClick={()=>decline(true)}>取消</button></footer></>:<>
      <p><b>大勇</b> 邀请您使用远程协助。</p><p>接受后可选择共享与控制权限。请先收起不想展示的窗口。</p><p className="rm-fine">仅模拟本次游戏中的桌面。</p>
      <footer><button data-rm="accept" onClick={()=>c.act({set:{'c4.permission':'choose'}})}>接受并共享桌面…</button><button onClick={()=>decline(false)}>只文字说明</button><button onClick={()=>decline(true)}>稍后再说</button><button onClick={()=>decline(false)}>拒绝</button></footer></>}
  </div>;
}
function RemoteBar({c}:{c:Context}){
  const granted=c.has('c4.control'),paused=c.has('c4.paused');
  useEffect(()=>{
    if(!granted||c.paused)return;
    const reclaim=(event:KeyboardEvent)=>{if(event.key==='Escape'){event.preventDefault();event.stopPropagation();apply(c,control(c.state,false));}};
    window.addEventListener('keydown',reclaim,true);return()=>window.removeEventListener('keydown',reclaim,true);
  },[c,granted]);
  if(!c.has('c4.shared'))return null;
  const target=remoteTarget(c);
  return <div className="rm-bar"><i/>大勇　{paused?'已暂停':granted?'对方可控制':'正在共享桌面'}
    {!paused&&<button onClick={()=>apply(c,control(c.state,!granted))}>{granted?'收回控制 (Esc)':'允许控制'}</button>}
    {granted&&<button onClick={()=>c.act({schedule:[{id:'c4.remoteOpen',remaining:950,effect:{ifOnline:true,ifConnected:target.ifConnected,ifFact:{key:'c4.control',is:true},actor:'system',open:target.open,set:target.set,log:'remote.browse',detail:target.button.replace('请他','大勇')}}]})}>{target.button}</button>}
    <button onClick={()=>c.act({set:{'c4.paused':!paused,'c4.control':false},cancel:['c4.remoteOpen'],log:paused?'remote.resume':'remote.pause'})}>{paused?'恢复共享':'暂停共享'}</button>
    <button onClick={()=>stop(c)}>停止共享</button></div>;
}
function Frame({c,n}:{c:Context;n:1|2}){
  const eligible=visibleFrame(c.state)===n;
  useEffect(()=>{
    const key=n===1?'c4.sawName':'c4.sawWarning';
    if(!eligible||c.has(key)||c.paused)return;
    c.act({set:{[key]:true},actor:'system',log:'remote.visible',detail:n===1?'属性页显示大勇':'设备状态显示别重启',message:say(n===1?'等一下。那里刚才是空的吧？':'你也看见了吧？先别急着重启。'),sound:'qq'});
  },[eligible,c,n]);
  if(!eligible||c.has(`c4.decline${n}`))return null;
  return <div className="rm-consent">{c.has(`c4.capture${n}`)?'大勇已将截图保存在他的电脑上。':<><b>大勇</b>　我能留张截图作对照吗？只存在我这边。<div>
    <button data-rm={'frame'+n} onClick={()=>apply(c,takeFrame(c.state,n))}>{n===1?'允许并截屏，留在大勇的电脑':'允许并截第二张'}</button>
    <button onClick={()=>c.act({set:{[`c4.decline${n}`]:true},log:'remote.frame.declined',detail:`不同意截图 ${n}`})}>先别截</button></div></>}</div>;
}
function Properties({c,copy=false}:{c:Context;copy?:boolean}){
  const detail=copy?c.has('c4.copyTab'):c.str('c4.tab')==='details',app=copy?'c4.localProps':inspect;
  const change=(details:boolean)=>{
    if(copy){c.act({set:{'c4.copyTab':details,...(details?{'c4.copyChecked':true}:{})},log:'photo.details.copy',detail:'桌面副本'});return;}
    if(details)apply(c,readDetails(c.state));else c.act({set:{'c4.tab':'general','c4.annotation':''},cancel:['c4.nameRead']});
  };
  const path=copy?'C:\\Users\\陈默\\Desktop\\临时文件夹':'E:\\大学\\2011-05_社团夜拍';
  return <div className="rm-props"><nav><button aria-pressed={!detail} onClick={()=>change(false)}>常规</button><button aria-pressed={detail} onClick={()=>change(true)}>详细信息</button></nav>
    <article><div className="rm-preview"><Photo id="night"/><div>{nightFile}<br/><small>{path}</small></div></div>
    {!detail?<dl><dt>文件类型</dt><dd>JPEG 图像 (.jpg)</dd><dt>打开方式</dt><dd>Windows 照片查看器</dd><dt>大小</dt><dd>2.77 MB (2,901,440 字节)</dd><dt>创建时间</dt><dd>{copy?c.str('c4.copyAt').slice(0,16).replace('T',' '):nightDate}</dd><dt>修改时间</dt><dd>{nightDate}</dd></dl>:<><h4>说明</h4><dl><dt>标题</dt><dd>DSC_0518</dd><dt>备注</dt><dd data-rm="annotation">{copy?'':c.str('c4.annotation')}</dd></dl><h4>图像</h4><dl><dt>拍摄日期</dt><dd>{nightDate}</dd><dt>尺寸</dt><dd>1600 × 1200</dd><dt>位深度</dt><dd>24</dd></dl></>}
    {!copy&&detail&&<Frame c={c} n={1}/>}</article>
    <footer>{detail&&<button onClick={()=>change(true)}>刷新</button>}<button onClick={()=>c.close(app)}>确定</button><button onClick={()=>c.close(app)}>取消</button><button disabled>应用(A)</button></footer></div>;
}
function PhotoWindow({c,id}:{c:Context;id:string}){
  const [zoom,setZoom]=useState(100);
  return <div className="rm-view"><header>文件(F)　　　打印(P)　　　电子邮件(E)　　　刻录(B)　　　打开(O)</header><article><Photo id={id==='normal'?'campus':'night'} zoom={zoom/100}/></article><footer>缩放 <input aria-label="缩放" type="range" value={zoom} min="50" max="300" onChange={e=>setZoom(+e.target.value)}/><button onClick={()=>setZoom(100)}>适合窗口</button>{id!=='normal'&&<button onClick={()=>properties(c,id)}>属性</button>}</footer></div>;
}
function properties(c:Context,id:string){
  if(id==='copy'&&c.has('c4.copy'))c.act({set:{'c4.copyTab':false},open:'c4.localProps'});
  if(id==='original'&&c.state.volume.connected)c.act({set:{'c4.source':'original','c4.tab':'general','c4.annotation':''},open:inspect,cancel:['c4.nameRead'],log:'photo.properties',detail:`原盘 ${nightFile}`});
}
function Explorer({c,local=false}:{c:Context;local?:boolean}){
  const s=c.state,loc=local?'local':c.str('c4.location','root');
  const dir=(id:string,name:string):FolderEntry=>({id,name,icon:'folder',directory:true});
  const go=(to:string)=>c.act({set:{'c4.location':to},log:'folder.open',detail:to});
  const up=({drive:'root',college:'drive',night:'college'} as Record<string,string>)[loc];
  const path=({root:'计算机',drive:'E:\\',college:'E:\\大学',night:'E:\\大学\\2011-05_社团夜拍',local:'C:\\Users\\陈默\\Desktop\\临时文件夹'} as Record<string,string>)[loc];
  const original:FolderEntry={id:'original',name:nightFile,icon:'photos',photo:'night',bytes:2901440,date:nightDate};
  const driveItem:FolderEntry=s.volume.connected?{...dir('drive',s.volume.label+' (E:)'),icon:'drive',description:'移动硬盘　74.5 GB'}:
    {id:'connect-drive',name:`${s.volume.label}（未连接）`,icon:'drive',type:'双击接入',onOpen:c.connectDrive};
  const rows:FolderEntry[]=loc==='root'?[{...dir('temp','临时文件夹'),description:'桌面'},driveItem,{id:'bill',name:'五月宿舍账.txt',icon:'note'},{id:wordId,name:albumName(s),icon:'book'}]:
    loc==='drive'?[dir('college','大学')]:loc==='college'?[dir('night','2011-05_社团夜拍')]:loc==='local'?(c.has('c4.copy')?[{...original,id:'copy'}]:[]):[original,{id:'normal',name:'活动室门口.jpg',icon:'photos',photo:'campus',date:'2011-05-14 19:10',size:'2.04 MB'}];
  function open(id:string){
    if(id==='connect-drive')c.connectDrive();
    else if(['drive','college','night'].includes(id))go(id);
    else if(id===wordId)c.open(id);
    else c.open('c4.'+id);
  }
  const paste=()=>{
    const e=copyToTemp(s);if(!e)return;
    c.act({...e,open:'c4.progress',schedule:e.schedule?.map(t=>({...t,effect:{...t.effect,close:'c4.progress'}}))});
  };
  return <Folder ctx={c} path={path} display="details" files={rows} onUp={up?()=>go(up):undefined} onBack={up?()=>go(up):undefined}
    detail={loc==='root'&&!s.volume.connected?'双击移动硬盘接入，也可通过通知区域的 USB 图标连接。':undefined}
    onOpen={open} onProperties={loc==='night'||local?id=>id==='normal'?c.open('c4.normal'):properties(c,id):undefined}
    onCopy={loc==='night'?ids=>{if(ids.includes('original'))c.act({set:{'c4.clip':true},log:'file.copy.request',detail:`E 盘的 ${nightFile}`});else c.open('c4.normal');}:undefined}
    onPaste={local&&c.has('c4.clip')&&s.volume.connected&&!c.has('c4.copying')?paste:undefined}
    onDelete={local?()=>c.act({set:{'c4.copy':false},close:['c4.copy','c4.localProps'],log:'file.delete',detail:'删除桌面副本'}):undefined}/>
}
function Eject({c}:{c:Context}){
  const stage=c.str('c4.ejectState');
  const finish=()=>c.act({close:eject,volume:{connected:false},set:{'c4.location':'root','c4.clip':false,'c4.ejectState':'','c4.ejectSeen':true},sound:'unplug',log:'volume.eject',detail:'可以安全移除设备',target:c.state.volume.id});
  return <div className="rm-dialog"><header>{c.state.volume.label} (E:)　USB 大容量存储设备</header>
    {stage==='warning'?<><p>正在停止该设备…</p><p className="rm-status" role="status">别重启</p><Frame c={c} n={2}/></>:stage==='busy'?<p>该设备正在使用。请先关闭从此设备打开的照片和属性窗口，等待文件复制结束。</p>:stage==='pending'?<p>正在停止该设备…</p>:<p>是否要从计算机中弹出此设备？</p>}
    <footer>{stage==='warning'?<button data-rm="unplug" onClick={finish}>安全移除</button>:<button disabled={stage==='pending'} data-rm="eject" onClick={()=>apply(c,unplug(c.state))}>{stage==='busy'?'重试':'弹出'}</button>}<button onClick={()=>c.act(cancelEject)}>取消</button></footer></div>;
}
function Received({c}:{c:Context}){
  return <div className="rm-receive"><h3>大勇　·　图片接收</h3>{[1,2].filter(i=>c.has('c4.capture'+i)).map(i=>{
    const local=c.has('c4.received'+i),name=`远程协助_${i}.png`,path='C:\\Users\\陈默\\Documents\\Tencent Files\\Image\\'+name;
    return <section key={i}><b>{name}</b>　{local?<><button onClick={()=>c.act({set:{['c4.received'+i]:false},log:'file.delete',detail:'删除本机图片 '+name})}>删除本机副本</button><p>{path}</p><HistoricalCapture id={i===1?'c4.capture1':'c4.capture2'} ctx={c}/></>:c.has('c4.refused'+i)?'已拒绝':<><button disabled={!c.state.online} data-rm={'receive'+i} onClick={()=>c.act({set:{['c4.received'+i]:true,[`c4.received${i}Path`]:path},log:'file.receive',detail:name,target:path,sound:'qq'})}>接收</button><button onClick={()=>c.act({set:{['c4.refused'+i]:true},log:'file.refuse',detail:name})}>拒绝</button></>}</section>;
  })}{!c.has('c4.capture1')&&!c.has('c4.capture2')&&<p>没有待接收的文件。</p>}</div>;
}
function Update({c}:{c:Context}){
  const step=c.str('c4.updatePage'),dirty=unsavedAlbum(c.state);
  const later=()=>c.act({...deferUpdate,set:{...deferUpdate.set,'c4.deferCount':c.num('c4.deferCount')+1}});
  function reboot(){
    if(dirty){c.act({open:wordId,...requestAlbumClose(c.state,'power'),set:{'c3.word.confirm':'power','c4.waitForWord':true}});return;}
    if(typeof c.state.facts['note.c4.bill.draft']==='string'){c.open('c4.bill');c.close('c4.bill');return;}
    c.act({...installUpdate(c.state),volume:{connected:false},set:{...installUpdate(c.state).set,'c4.location':'root','c4.invited':false,'c4.permission':'','c4.waitForWord':false,'c4.who':yong,'c4.clip':false},at:time(c.state,'21:17')});
  }
  return <div className="rm-update"><aside>控制面板主页<br/><br/>检查更新<br/><br/>更改设置<br/><br/>查看更新历史记录</aside><main>
    {c.has('c4.installed')?<><header>Windows 是最新的</header><p>已成功安装 3 个重要更新。</p></>:step==='more'?<><header>要安装的更新</header><p>Windows 7 安全更新</p><p>用于 Windows 7 的更新</p><p>Internet Explorer 累积安全更新</p><button onClick={()=>dialog(c,'')}>返回</button></>:step==='confirm'?<><header>重新启动计算机</header><p>Windows 将关闭打开的程序。{shared(c)&&'与大勇的远程连接即将中断。'}</p><footer><button data-rm="restart" onClick={reboot}>重新启动</button><button onClick={()=>dialog(c,'')}>取消</button></footer></>:<><header>有适用于计算机的更新</header><p>3 个重要更新可用</p><p>已下载更新。完成安装后，您需要重新启动计算机。</p><button onClick={()=>dialog(c,'more')}>查看更新</button><footer><button data-rm="install" onClick={()=>dialog(c,'confirm')}>立即安装并重新启动</button><button onClick={later}>稍后提醒</button></footer></>}
  </main></div>;
}
function desktop(c:Context):Desktop{
  const s=c.state,has=c.has;
  const showQQ=()=>c.act({set:{'c4.who':yong},open:qq});
  const finish=()=>c.act({complete:true,volume:{connected:false},set:{...unshare().set},log:'session.shutdown',detail:'关机并保留硬盘',sound:'shutdown'});
  const closeWord=()=>{const e=requestAlbumClose(s);if(e){c.act(e);return false as const;}};
  const next=()=>{if(c.has('c4.waitForWord'))c.act({open:update,set:{'c4.waitForWord':false}});else if(c.has('c4.powerReady'))finish();else c.power();};
  const resetCopy=()=>c.act({set:{'c4.copying':false},cancel:['c4.copy'],log:'file.cancel',detail:'取消复制'});
  const apps:AppSpec[]=[
    {id:folder,title:'计算机',icon:'computer',box:{x:153,y:112,width:750,height:484},render:()=> <Explorer c={c}/>},
    {id:qq,title:'QQ 2012',icon:'qq',box:{x:124,y:70,width:692,height:590},unread:people.reduce((n,t)=>n+(s.threads[t.thread]?.unread??0),0),render:()=> <Messenger c={c}/>},
    {id:'c4.temp',title:'临时文件夹',icon:'folder',box:{x:468,y:89,width:730,height:473},render:()=> <Explorer c={c} local/>},
    {id:wordId,title:albumName(s)+' - Microsoft Word',label:albumName(s),icon:'book',box:{x:223,y:42,width:765,height:665},render:()=> <Win7Yearbook ctx={c} onPower={next}/>,onClose:closeWord},
    {id:'c4.bill',title:'五月宿舍账.txt - 记事本',label:'五月宿舍账.txt',icon:'note',box:{width:525,height:344},render:()=> <Note ctx={c} id="c4.bill" text={c.str('note.c3.bill.saved',dormBill(c.str('c3.meal')))+(has('c3.bill.paid')?'\n\n5月21日　老邵收到了。':'')}/>},
    {id:update,title:'Windows Update',icon:'update',box:{width:705,height:396},render:()=> <Update c={c}/>,onClose:()=>dialog(c,'')},
    {id:assist,title:'远程协助 - 大勇',icon:'remote',hidden:true,box:{width:499,height:280},render:()=> <Assist c={c}/>},
    {id:inspect,title:nightFile+' 属性',icon:'photos',hidden:true,box:{x:208,y:74,width:437,height:572},render:()=> <Properties c={c}/>,onClose:()=>c.act({cancel:['c4.nameRead'],set:{'c4.annotation':''}})},
    {id:'c4.localProps',title:nightFile+' 属性',icon:'photos',hidden:true,box:{x:684,y:74,width:437,height:572},render:()=> <Properties c={c} copy/>},
    {id:'c4.progress',title:'正在复制 1 个项目',icon:'folder',hidden:true,box:{width:462,height:194},render:()=> <div className="rm-dialog"><p>从 社团夜拍 复制到 临时文件夹</p><div className="rm-meter"/><footer><button onClick={()=>c.close('c4.progress')}>取消</button></footer></div>,onClose:resetCopy},
    {id:eject,title:'安全删除硬件并弹出媒体',icon:'drive',hidden:true,box:{width:479,height:335},render:()=> <Eject c={c}/>,onClose:()=>c.act(cancelEject)},
    {id:'c4.received',title:'QQ 文件传输',icon:'file',label:'QQ 接收文件',box:{width:650,height:590},render:()=> <Received c={c}/>},
    ...['original','normal','copy'].map((id):AppSpec=>({id:'c4.'+id,title:(id==='normal'?'活动室门口.jpg':nightFile)+' - Windows 照片查看器',icon:'photos',hidden:true,box:{x:393,y:74,width:750,height:579},render:()=> <PhotoWindow c={c} id={id}/>})),
  ];
  const reboot=c.num('c4.reboot');
  const reminder=has('c4.reminder')&&!has('c4.installed')&&!c.isOpen(update);
  const canLeave=ready(s)||has('c4.morning');
  const nextDay=canLeave&&!has('c4.morning');
  const dirtyBill=typeof s.facts['note.c4.bill.draft']==='string';
  const interlude=canLeave?nextDay?'第二天上午　09:18':'结束今天的桌面':'回到桌面';
  const tip=has('c4.installed')&&!canLeave?'重新打开 QQ，给大勇回个话。':!has('c4.contacted')?'和大勇约好了看照片。QQ 里有他的联系方式。':!has('c4.name')?'原盘上那张照片的备注，第二次读还一样吗？':!has('c4.copyChecked')?'可以把原件复制到临时文件夹，再右键看属性。':!canLeave?'先关闭原盘上的文件，再从右下角安全弹出硬盘。':'可以在桌面继续聊天，或从开始菜单关机。';
  return {apps,locked:!!reboot,overlay:reboot?<div className="rm-reboot">{reboot===3?<BootScreen era="win7"/>:<PowerMessage era="win7">{reboot===1?'正在注销…':reboot===2?'正在配置 Windows 更新，请勿关闭计算机。':'欢迎'}</PowerMessage>}</div>:<RemoteBar c={c}/>,
    notification:reminder?{id:`c4-u-${c.num('c4.deferCount')}`,title:'Windows Update',text:'更新已准备好安装。单击此处查看。',app:update,onDismiss:()=>c.act({set:{'c4.reminder':false}})}:
      has('c4.installed')&&!c.isOpen(qq)&&!has('c4.followup')?{id:'c4-chat',title:'QQ 2012',text:has('c4.contacted')?'大勇　电脑起来没？':'方晴　样书的目录还差两页。',app:qq}:undefined,
    onNetwork:online=>{if(!online)c.act({...unshare('网络断开'),set:{...unshare().set,'c4.invited':false,'c4.permission':''},close:assist,cancel:['c4.remoteOpen','c4.invite']});},
    onDrive:connected=>{if(!connected){c.act({open:eject,set:{'c4.ejectState':'ask'},at:time(s,'21:07')});return false;}},
    onPower:()=>{
      const e=requestAlbumClose(s,'power');if(e){c.act({...e,open:wordId,set:{...e.set,'c4.waitForWord':false,'c4.powerReady':canLeave}});return false;}
      if(canLeave){finish();return false;}
      if(has('c4.installed')&&has('c4.contacted')){showQQ();return false;}
      if(has('c4.shared'))stop(c);
    },
    interlude:{title:interlude,disabled:dirtyBill||unsavedAlbum(s),text:dirtyBill||unsavedAlbum(s)?'先保存或关闭正在编辑的文件。':tip,onContinue:()=>{if(nextDay)c.act(morning(s));else if(canLeave)finish();}},
  };
}
export const chapter4:Episode={chapter:4,at:'2012-05-23T20:10:00+08:00',era:'win7',title:'重启以后再说',intro:'今晚和大勇约好看照片。',
  start:()=>({open:qq,set:{'c4.who':qing,'c4.reminder':true,'c4.location':'root','c3.word.confirm':null,'c3.viewer.clip':''},message:{thread:qing,from:'方晴',text:'我自己那本样书的目录还差两页，今天不一定能交。'},sound:'qq'}),desktop};
export const episodes=[chapter4];
