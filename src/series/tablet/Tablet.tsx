import { useRef, useState, type PointerEvent, type ReactNode } from 'react';
import type { Context, PhotoId } from '../core/types';
import { Photo } from '../photos/Photo';
import {BootScreen} from '../player/Power';
import { PhotoCrop, StripImage } from './HistoricalCapture';
import { canRecycleTablet, corridorPath, deskNote, endPhoto, faultActive, noteKey, retryPhoto, selectedPhoto, showView, snap,
  screenshotFolder, swipe, tabletNote, togglePanel, unlock, type Content, type View } from './model';
import './tablet.css';

type Props = {ctx:Context};
const sources: PhotoId[] = ['trip','sunset'];
const riverNames = ['江边散步','回程的晚霞'];
const glyphs: Record<string,ReactNode> = {
  start:<path fill="currentColor" stroke="none" d="M3 9 21 6V23H3ZM24 5.5 46 2V23H24ZM3 26H21V43L3 40ZM24 26H46V47L24 43.5Z"/>,
  search:<><circle cx="19" cy="19" r="14"/><path d="m29 29 14 14" strokeWidth="5"/></>,
  share:<><circle cx="24" cy="24" r="16"/><circle cx="24" cy="8" r="5" fill="currentColor"/><circle cx="10" cy="32" r="5" fill="currentColor"/><circle cx="38" cy="32" r="5" fill="currentColor"/></>,
  devices:<><path d="M32 32H4V7H39V16M14 40H29M21 32V40"/><rect x="32" y="19" width="13" height="24"/><path d="M38 39H39"/></>,
  settings:<><path d="M20 3H28L30 9 35 11 41 9 45 16 40 21V27L45 32 41 39 35 37 30 39 28 45H20L18 39 13 37 7 39 3 32 8 27V21L3 16 7 9 13 11 18 9Z"/><circle cx="24" cy="24" r="8"/></>,
  mail:<path d="M4 10H44V38H4ZM4 11 24 26 44 11"/>,
  photos:<><rect x="5" y="7" width="38" height="34"/><path d="m6 36 12-14 7 8 5-5 12 11"/><circle cx="31" cy="17" r="4"/></>,
  reader:<><path d="M24 12Q17 5 4 8V37Q17 35 24 41 31 35 44 37V8Q31 5 24 12V41"/><path d="M10 16 18 17M10 22 18 23M30 17 38 16M30 23 38 22" strokeWidth="2"/></>,
  note:<path d="M9 5H39V43H9ZM15 15H33M15 23H33M15 31H28"/>,
  folder:<path d="M4 39V9H20L25 14H43V39ZM5 20H43"/>,
  power:<path d="M24 3V23M16 9A18 18 0 1 0 32 9"/>,
  profile:<><circle cx="24" cy="15" r="11" fill="currentColor"/><path d="M4 45Q4 28 24 28T44 45" fill="currentColor"/></>,
  left:<path d="M41 24H7M23 7 6 24 23 41"/>, right:<path d="M7 24H41M25 7 42 24 25 41"/>,
  battery:<><rect x="4" y="14" width="37" height="21"/><path d="M45 21V28M9 19H31V30H9Z" fill="currentColor"/></>,
  music:<><path d="M17 35V10L40 5V30M17 17 40 12"/><ellipse cx="11" cy="36" rx="6" ry="5" fill="currentColor"/><ellipse cx="34" cy="31" rx="6" ry="5" fill="currentColor"/></>,
  cloud:<path d="M12 36C-2 36 2 17 12 19 13 8 29 6 33 17 46 14 49 36 37 36Z"/>,
  web:<><circle cx="24" cy="24" r="19"/><ellipse cx="24" cy="24" rx="8" ry="19"/><path d="M5 24H43M9 14H39M9 34H39"/></>,
  volume:<path d="M4 18H12L22 9V39L12 30H4ZM29 16Q36 24 29 32M35 9Q48 24 35 39"/>,
};
function Symbol8({name,size=42}:{name:string;size?:number}) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round">{glyphs[name]}</svg>;
}
function date(ctx:Context) {
  const d = new Date(Date.parse(ctx.state.at)+ctx.state.elapsed);
  const format=(opts:Intl.DateTimeFormatOptions)=>new Intl.DateTimeFormat('zh-CN',{...opts,timeZone:'Asia/Shanghai'}).format(d);
  return [format({hour:'2-digit',minute:'2-digit',hourCycle:'h23'}),format({month:'long',day:'numeric',weekday:'long'}),format({day:'numeric'})];
}
function power(ctx:Context) {
  ctx.act(togglePanel());
  if (ctx.has('c5.recycled') && typeof ctx.state.facts[`${noteKey}.draft`] !== 'string') {
    ctx.act({ complete:true, log:'tablet.poweroff',detail:'关机，硬盘单独留下',sound:'shutdown' });
  } else ctx.power();
}
function SwipeLock({ctx,paper}:Props&{paper:ReactNode}) {
  const [lift,setLift]=useState(0);
  const [reading,read]=useState(false);
  const [attempt,setAttempt]=useState('');
  const origin=useRef<{x:number;y:number}|undefined>(undefined);
  const [time,day]=date(ctx);
  const login=()=>{
    const action=unlock(attempt);
    if(action.set?.['c5.view']==='desktop' && ctx.has('c5.crashed') && !ctx.has('c5.reloginTime')){
      action.set['c5.rebootAt78']=battery(ctx)===78;
      action.set['c5.reloginTime']=time;
    }
    ctx.act(action);setAttempt('');
  };
  const show=()=>ctx.act(showView(ctx.state,'login'));
  return <div className="t81-screen t81-login" data-view={ctx.str('c5.view')}>
    {ctx.str('c5.view')==='lock' ? <button className="t81-lock" aria-label="上滑解锁" data-tablet="unlock" style={{transform:`translateY(${lift}px)`}}
      onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);origin.current={x:e.clientX,y:e.clientY};}}
      onPointerMove={e=>{if(origin.current)setLift(Math.min(0,e.clientY-origin.current.y));}}
      onPointerCancel={()=>{origin.current=undefined;setLift(0);}}
      onPointerUp={e=>{const p=origin.current;origin.current=undefined;setLift(0);if(p && (swipe('lock',e.clientX-p.x,e.clientY-p.y,ctx.width)==='login'||(e.pointerType==='mouse'&&Math.abs(e.clientY-p.y)<5)))show();}}
      onClick={e=>{if(e.detail===0)show();}}>
      <Photo id="trip"/><span><strong>{time}</strong><time>{day}</time><small><Symbol8 name="battery" size={31}/> {battery(ctx)}%</small></span>
      <i className="t81-unlock-hint">向上滑动或点击登录</i>
    </button> : <form onSubmit={e=>{e.preventDefault();login();}} autoComplete="off"><div className="t81-login-pic"><Symbol8 name="profile" size={137}/></div><div>
      <h1>大勇</h1><div className="t81-pass"><input autoFocus autoComplete="off" type="password" aria-label="密码" placeholder="密码" data-tablet="password" value={attempt} onChange={e=>setAttempt(e.target.value)}/>
      <button data-tablet="submit" type="submit" aria-label="登录"><Symbol8 name="right" size={23}/></button></div>
       <button type="button" className="t81-pass-hint" onClick={()=>read(true)}>查看盒底的随箱便条</button>
       {ctx.has('c5.incorrect') && <p role="alert">密码不正确。请再试一次。</p>}
    </div></form>}
    <button aria-label="电源" className="t81-lock-power" onClick={()=>ctx.act(togglePanel('power'))}><Symbol8 name="power" size={30}/></button>
    {ctx.str('c5.charm')==='power' && <Power ctx={ctx}/>}
    {reading&&<div className="t81-paper" role="dialog" aria-label="随箱便条">{paper}<button autoFocus type="button" onClick={()=>read(false)}>放回盒子</button></div>}
  </div>;
}
function Power({ctx}:Props) {
  return <div className="t81-power"><button onClick={()=>ctx.act(showView(ctx.state,'lock'))}>睡眠</button><button data-tablet="shutdown" onClick={()=>ctx.act(togglePanel('confirm'))}>关机</button>
    <button onClick={()=>ctx.act(togglePanel())}>取消</button></div>;
}
export function battery(ctx:Context) {
  const charge=ctx.num('c5.charge',78);
  const steps=Math.max(0,Math.floor((ctx.state.elapsed-ctx.num('c5.powerAt'))/180000));
  return ctx.has('c5.unplugged') ? Math.max(1,charge-steps) : Math.min(78,charge+steps);
}
function PowerPanel({ctx}:Props) {
  const charge=battery(ctx), unplugged=ctx.has('c5.unplugged');
  return <div className="t81-battery"><Symbol8 name="battery" size={52}/><b>{charge}% 可用</b>（{unplugged?'正在使用电池':charge===78?'已接通电源，未充电':'已接通电源，正在充电'}）
    <button data-tablet="adapter" onClick={()=>ctx.act({set:{'c5.unplugged':!unplugged,'c5.charge':charge,'c5.powerAt':ctx.state.elapsed},log:'tablet.adapter',detail:unplugged?'接通电源':'断开电源'})}>{unplugged?'接通电源':'拔下电源'}</button></div>;
}
export function tabletDrive(ctx:Context, connect:boolean) {
  if(connect&&ctx.has('c5.recycled'))return false as const;
  if (connect) ctx.act({volume:{connected:true},set:{'c5.charm':'','c5.view':'desktop'},sound:'plug', log:'volume.attach', target:ctx.state.volume.id,
    detail:`已连接 ${ctx.state.volume.label} (E:)`, open:'c5.drive'});
  else ctx.act({...endPhoto(ctx.state,true),set:{...endPhoto(ctx.state,true).set,'c5.copying':false}});
  return false as const;
}
function Panels({ctx}:Props) {
  const mode=ctx.str('c5.charm'), [time,day]=date(ctx);
  const set=(name='')=>ctx.act(togglePanel(name));
  const [query,setQuery]=useState('');
  if(!mode)return null;
  const list=[['search','搜索'],['share','共享'],['start','开始'],['devices','设备'],['settings','设置']];
  const apps=[['c5.photos','照片'],['c5.reader','阅读器'],['c5.folder','给陈默'],['c5.note','排查记事'],['c5.computer','这台电脑'],['c5.recycle','旧物处理'],['c5.archive','2012排查.zip'],['c5.follow','说明.txt'],['c5.readme','平板先看这个.txt']];
  const open=(id:string)=>{ctx.act(showView(ctx.state,'desktop'));ctx.open(id);};
  return <div className="t81-screen t81-shade" data-panel={mode}>
    <button className="t81-dismiss" aria-label="关闭超级按钮" onClick={()=>set()}/>
    {mode==='bar' ? <><div className="t81-clock"><Symbol8 name="battery" size={34}/><strong>{time}</strong><div>{day}</div></div>
      <div className="t81-charms">{list.map(([key,title])=><button key={key} data-charm={key} onClick={()=>key==='start'?ctx.act(showView(ctx.state,ctx.str('c5.view')==='start'?'desktop':'start')):set(key)}><Symbol8 name={key}/>{title}</button>)}</div></>
     : mode==='battery' ? <PowerPanel ctx={ctx}/> : mode==='confirm' ? <Shutdown ctx={ctx}/> : <div className="t81-panel" role={mode==='recycle'?'dialog':undefined} aria-modal={mode==='recycle'?true:undefined} aria-label={mode==='recycle'?'确认电子回收':undefined}>
       <h2><button aria-label="返回超级按钮" onClick={()=>set('bar')}><Symbol8 name="left" size={25}/></button>{({recycle:'确认旧物回收',mail:'邮件',browser:'Internet Explorer',weather:'天气',saved:'图片',noShare:'共享',contacts:'人脉'} as Record<string,string>)[mode]??list.find(([k])=>k===mode)?.[1]??'设置'}</h2>
      {mode==='mail'&&<><p>尚未添加帐户。</p><p>大勇　上次同步于 7 月 12 日</p><button onClick={()=>open('c5.move')}>本地草稿　搬家清单</button></>}
      {mode==='contacts'&&<><p>收藏夹</p><button onClick={()=>open('c5.folder')}>陈默　寄出的东西</button><p>登录后可同步其他联系人。</p></>}
      {mode==='browser'&&<><p>常用网站</p><button onClick={()=>set('weather')}>天气预报</button><p>最近打开</p><button onClick={()=>open('c5.reader')}>沿河慢行.pdf</button></>}
      {mode==='weather'&&<><p>7 月 18 日　星期五</p><h2>31°　多云</h2><p>今天夜里到明天，午后局部有雷阵雨。东南风 2 至 3 级。</p><p>上次更新　17:00</p></>}
      {mode==='search' && <><input autoFocus aria-label="搜索" placeholder="搜索所有位置" value={query} onChange={e=>setQuery(e.target.value)}/>{apps.filter(([,name])=>name.includes(query)).map(([id,name])=><button key={id} onClick={()=>open(id)}>{name}</button>)}</>}
      {mode==='share' && <><p>选择要共享的内容</p><button data-tablet="capture" onClick={()=>{
        const eligible=ctx.str('c5.view')==='snap' && ctx.str('c5.left')==='photos' && ctx.has('c5.hand') && faultActive(ctx.state) && !ctx.str('c5.phase');
        ctx.act(eligible ? {set:{'c5.shot':true,'c5.shotWidth':ctx.num('c5.divider',420),'c5.shotGentle':ctx.state.gentle,'c5.charm':'saved'},log:'photo.capture',detail:'保存照片应用截图',target:`${screenshotFolder}\\照片.png`,sound:'click'} : togglePanel('noShare'));
      }}>保存照片应用截图</button><p>未登录 Microsoft 帐户。</p></>}
      {mode==='saved' && <><p>已保存到“图片\屏幕截图”。</p><button onClick={()=>open('c5.shot')}>打开图片</button></>}
       {mode==='noShare' && <p>当前没有可共享的照片预览。</p>}
       {mode==='recycle' && <><p>明天把平板和充电线交给楼下收旧电器的？</p>
         <p>硬盘已经拔下来，单独留在家里。关机以后就用不了这台平板了。</p>
          <button data-tablet="recycle-confirm" disabled={!canRecycleTablet(ctx.state)} onClick={()=>ctx.act({set:{'c5.recycled':true,'c5.currentlyUsing':false,'c5.charm':''},log:'tablet.recycle.confirm',detail:'将旧平板送交电子回收，另行留下80G移动硬盘'})}>确认交回收</button>
         <button data-tablet="recycle-cancel" onClick={()=>set()}>取消，先留用平板</button></>}
       {mode==='devices' && <><p>这台电脑</p><button data-tablet="connect" disabled={ctx.has('c5.recycled')} onClick={()=>tabletDrive(ctx,!ctx.state.volume.connected)}><Symbol8 name="devices" size={30}/>{ctx.state.volume.connected?`安全删除 ${ctx.state.volume.label} (E:)`:ctx.has('c5.recycled')?'已收好移动硬盘':'连接移动硬盘（USB）'}</button>
        {ctx.state.volume.connected && <button onClick={()=>open('c5.drive')}>{ctx.state.volume.label} (E:)　74.5 GB</button>}
        <button onClick={()=>open('c5.computer')}>文件资源管理器</button></>}
      {['settings','power'].includes(mode) && <><button onClick={()=>open('c5.computer')}>这台电脑</button><button onClick={()=>ctx.act(showView(ctx.state,'lock'))}>锁定</button>
        <section><label>亮度　{ctx.num('c5.brightness',100)}%<input type="range" min="35" max="100" value={ctx.num('c5.brightness',100)} onChange={e=>ctx.act({set:{'c5.brightness':+e.target.value}})}/></label>
        <button onClick={()=>ctx.act({online:!ctx.state.online,log:'tablet.wifi',detail:ctx.state.online?'断开无线网络':'连接无线网络'})}><Symbol8 name="web" size={26}/>{ctx.state.online?'已连接':'已断开'}</button>
        <button onClick={()=>set('battery')}><Symbol8 name="battery" size={29}/>{battery(ctx)}% 可用</button>
        <button data-tablet="power" onClick={()=>set('power')}><Symbol8 name="power" size={27}/>电源</button></section>
        {mode==='power'&&<Power ctx={ctx}/>}</>}
    </div>}
  </div>;
}
function Shutdown({ctx}:Props) {
  return <div className="t81-confirm"><h2>确定要关闭电脑吗？</h2><button data-tablet="confirm-power" onClick={()=>power(ctx)}>关机</button><button onClick={()=>ctx.act(togglePanel())}>取消</button></div>;
}
function Start({ctx}:Props) {
  const [menu,setMenu]=useState(false);
  const strip=useRef<HTMLDivElement>(null);
  const start=useRef<{x:number;scroll:number} | null>(null);
  const go=(id:string)=>{ctx.act(showView(ctx.state,'desktop'));if(id)ctx.open(`c5.${id}`);};
  const drive=selectedPhoto(ctx.state), damaged=drive && ctx.has('c5.tile') && !ctx.has('c5.tileOff');
  const tile=(name:string,icon:string,color:string,action:()=>void,wide=false,body?:ReactNode)=><button className={`t81-tile${wide?' wide':''}`} style={{backgroundColor:color}} data-tile={icon} onClick={action}>{body??<Symbol8 name={icon} size={58}/>}<span>{name}</span></button>;
  return <div className="t81-screen t81-start" data-view="start">
    <header><h1>开始</h1><div><button onClick={()=>ctx.act(showView(ctx.state,'lock'))}><span>大勇</span><i><Symbol8 name="profile" size={31}/></i></button><button aria-label="电源" onClick={()=>ctx.act(togglePanel('power'))}><Symbol8 name="power" size={26}/></button><button aria-label="搜索" onClick={()=>ctx.act(togglePanel('search'))}><Symbol8 name="search" size={26}/></button></div></header>
    <div className="t81-track" ref={strip} onWheel={e=>{e.currentTarget.scrollLeft+=e.deltaY;}}
      onPointerDown={e=>{start.current={x:e.clientX,scroll:e.currentTarget.scrollLeft};}}
      onPointerMove={e=>{if(!start.current || Math.abs(start.current.x-e.clientX)<12)return;e.currentTarget.setPointerCapture(e.pointerId);e.currentTarget.scrollLeft=start.current.scroll+start.current.x-e.clientX;}}
      onPointerUp={()=>{start.current=null;}} onPointerCancel={()=>{start.current=null;}}>
      <div className="t81-group">
        {tile('邮件','mail','#0073c6',()=>ctx.act(togglePanel('mail')),true)}
        {tile('阅读器','reader','#b62a09',()=>ctx.act(showView(ctx.state,'reader')))}
        {tile('日历','calendar','#5027a1',()=>go('monday'),false,<strong>{date(ctx)[2].replace('日','')}</strong>)}
        {tile('Internet Explorer','web','#187cc0',()=>ctx.act(togglePanel('browser')))}
        {tile('人脉','profile','#cf4b20',()=>ctx.act(togglePanel('contacts')))}
        <div className="t81-live" onContextMenu={e=>{e.preventDefault();setMenu(true);}}>
        {tile('照片','photos','#087f84',()=>drive?ctx.act(showView(ctx.state,'photos')):go('local'),true,
            drive?<><Photo id="campus" className="t81-cover"/>{damaged&&!ctx.has('c5.tileOff')&&<div className="t81-tile-fragments" data-tablet="tile-fragment"><PhotoCrop region="eye" className="t81-frag-eye" alt="磁贴错位的眼睛局部"/><PhotoCrop region="mouth" className="t81-frag-mouth" alt="磁贴错位的嘴角局部"/><PhotoCrop region="fingers" className="t81-frag-fingers" alt="磁贴错位的手指局部"/></div>}</>:<Photo id="trip" className="t81-cover"/>)}
          <button className="t81-live-tools" aria-label="照片磁贴选项" onClick={()=>setMenu(!menu)}>···</button>
        </div>
        {tile('桌面','desktop','#3899c4',()=>go(''),true,<i className="t81-cover t81-mini-wallpaper"/>)}
        {tile('这台电脑','devices','#7041b8',()=>go('computer'))}
        {tile('文件资源管理器','folder','#00a4a4',()=>go('folder'))}
      </div>
      <div className="t81-group two">
        {tile('天气','cloud','#247ec0',()=>ctx.act(togglePanel('weather')),true,<div className="t81-weather"><Symbol8 name="cloud" size={64}/><strong>31°</strong><small>多云</small></div>)}
        {tile('记事本','note','#1485ae',()=>go('note'))}
        {tile('控制面板','settings','#1062a7',()=>ctx.act(togglePanel('settings')))}
        {tile('给陈默','folder','#c3401f',()=>go('folder'),true)}
      </div>
      <div className="t81-group two">
        {tile('图片','photos','#0e6d89',()=>go('local'),true,<Photo id="trip" className="t81-cover"/>)}
        {tile('移动硬盘','devices','#713ab9',()=>ctx.act(togglePanel('devices')))}
        {tile('旧物处理','note','#ad2746',()=>go('recycle'))}
        {tile('2012 排查','folder','#278335',()=>go('archive'),true)}
      </div>
    </div>
    {menu && <aside className="t81-tile-menu"><button data-tablet="live-toggle" onClick={()=>{ctx.act({set:{'c5.tileOff':!ctx.has('c5.tileOff')},cancel:['c5.tilePhase'],log:'tablet.tile.toggle',detail:ctx.has('c5.tileOff')?'打开动态磁贴':'关闭动态磁贴'});setMenu(false);}}>{ctx.has('c5.tileOff')?'打开动态磁贴':'关闭动态磁贴'}</button>
      <button onClick={()=>{ctx.act(endPhoto(ctx.state));setMenu(false);}}>关闭照片应用</button><button onClick={()=>setMenu(false)}>取消</button></aside>}
    <button className="t81-all" aria-label="所有应用" onClick={()=>ctx.act(togglePanel('search'))}>↓</button>
  </div>;
}
const pages = [
  '车过了县城，雨渐渐小了。邻座的大姐把伞上的水朝窗外抖了抖，告诉我们下一站就能看见江。',
  '旅店的窗户正对着街口。卖早点的人推着车，沿路跟熟人打招呼。我才发现来得太早，也未必有地方吃饭。',
  '桥边有人撒网。最小的孩子负责拎一只浅黄色的桶。他说早上打的鱼要送去对面的菜市场。',
  '到了第三座桥，我们决定不再找攻略里那家店。它也许关门了，也许只是地图画错了一条街。最后在菜市场门口吃面，老板问加不加香菜。回想这一天，记得最清楚的竟然是那碗面的热气，而不是我们专门来看什么。',
  '沿江的堤坝上晒了许多床单，风一来，河水也跟着变了颜色。路走到尽头，是一间只卖汽水的铺子。',
  '下午去码头的船少了。售票员把末班车的时间写在纸上，翻过来又画了一张车站附近的地图。',
  '回城时我还在想那张地图。地图上的旅店和菜市场挨在一起，步行过去却要折回一条很长的巷子。',
  '去车站的路上又遇见了那辆早点车。老板认识我，远远就问，今天还要不要香菜。',
];
function Reader({ctx}:Props) {
  const p=ctx.num('c5.page',63);
  const turn=(page:number)=>ctx.act({set:{'c5.page':page},log:'reader.page',detail:`《沿河慢行》　第 ${page} 页`,sound:'click'});
  return <div className="t81-reader" data-tablet="reader"><div><small>沿河慢行　　第三章</small><h2>第三座桥</h2><p>{pages[p-60]}</p>{p===63&&<blockquote>下次别照这个走，绕远了。</blockquote>}</div>
    <footer><button aria-label="上一页" disabled={p<=60} onClick={()=>turn(p-1)}>‹</button><span>{p}</span><button aria-label="下一页" disabled={p>=67} onClick={()=>turn(p+1)}>›</button></footer></div>;
}
function Photos({ctx,width,narrow=false}:Props&{width:number;narrow?:boolean}) {
  const drive=selectedPhoto(ctx.state), zoom=ctx.num('c5.zoom',1), idx=ctx.num('c5.index');
  const phase=ctx.str('c5.phase');
  const damaged=drive && faultActive(ctx.state) && narrow && idx===0;
  const hand=damaged && ctx.has('c5.hand');
  const change=(delta:number)=>ctx.act({set:{'c5.index':(idx+delta+sources.length)%sources.length,'c5.zoom':1},log:'photo.browse',detail:delta>0?'下一张':'上一张'});
  const origin=useRef<number | null>(null);
  return <div className="t81-photos" data-tablet={drive?'drive-photo':'local-photo'}>
    <div className="t81-photo-surface" onPointerDown={e=>{origin.current=e.clientX;}} onPointerUp={e=>{
      if(origin.current!==null && !drive && Math.abs(e.clientX-origin.current)>55) change(e.clientX>origin.current?-1:1);
      origin.current=null;
    }}>
      {damaged && phase!=='retry' ? <><StripImage width={width} hand={hand} gentle={hand && ctx.state.gentle} moving={hand && !ctx.has('c5.played')}/>
        {phase==='stripe' && <i className="t81-stripe"/>}
        {hand && !phase && <button className="t81-retry" data-tablet="retry" aria-label="重新读取照片预览" onClick={()=>{const e=retryPhoto(ctx.state);if(e)ctx.act(e);}}>↻　重新加载</button>}</> :
        <div className="t81-image" style={{transform:`scale(${zoom})`}}><Photo id={drive&&idx===0?'campus':sources[idx]}/></div>}
    </div>
    <header>{drive ? corridorPath : `图片库　›　江边　›　${riverNames[idx]}.jpg`}</header>
    {!damaged && <footer>{drive?<span>1 / 1</span>:<><button aria-label="上一张" onClick={()=>change(-1)}>‹</button><span>{idx+1} / {sources.length}</span><button aria-label="下一张" onClick={()=>change(1)}>›</button></>}
      <button aria-label="缩小" disabled={zoom<=1} onClick={()=>ctx.act({set:{'c5.zoom':zoom-.5}})}>−</button><button aria-label="放大" disabled={zoom>=3} onClick={()=>ctx.act({set:{'c5.zoom':zoom+.5}})}>＋</button></footer>}
  </div>;
}
function SnapDesktop({ctx}:Props) {
  const saved=deskNote(ctx.state.facts), value=ctx.str(`${noteKey}.draft`,saved);
  return <div className="t81-side-desk"><div className="t81-side-note"><header>{value!==saved?'*':''}{tabletNote} - 记事本<button aria-label="关闭分屏记事本" onClick={()=>ctx.act(showView(ctx.state,'desktop'))}>×</button></header>
    <div><button data-tablet="save-note" onClick={()=>ctx.act({set:{[`${noteKey}.saved`]:value,[`${noteKey}.draft`]:null},log:'note.save',detail:value,target:tabletNote})}>保存(S)</button></div>
    <textarea data-tablet="snap-note" aria-label={tabletNote} value={value} onChange={e=>ctx.act({set:{[`${noteKey}.draft`]:e.target.value===saved?null:e.target.value}})}/></div>
    <footer><button aria-label="开始" onClick={()=>ctx.act(showView(ctx.state,'start'))}><Symbol8 name="start" size={23}/></button><Symbol8 name="note" size={22}/><span>{date(ctx)[0]}</span></footer></div>;
}
function PanelApp({ctx,app,width,side=false}:Props&{app:Content;width:number;side?:boolean}) {
  const close=()=>{
    if(app==='photos')ctx.act(endPhoto(ctx.state));
    else ctx.act({...showView(ctx.state,'desktop'),set:{...showView(ctx.state,'desktop').set,'c5.readerOpen':false,'c5.lastApp':ctx.has('c5.photoOpen')?'photos':''}});
  };
  if(app==='desktop')return <SnapDesktop ctx={ctx}/>;
  return <div className="t81-immersive" data-pane={app}>
    {app==='reader'?<Reader ctx={ctx}/>:<Photos ctx={ctx} width={width} narrow={side}/>}
    <div className="t81-appbar"><button aria-label="开始" data-tablet="start" onClick={()=>ctx.act(showView(ctx.state,'start'))}><Symbol8 name="start" size={21}/></button>
      <button aria-label="返回桌面" data-tablet="desktop" onClick={()=>ctx.act(showView(ctx.state,'desktop'))}>―</button><button data-tablet="close-app" aria-label="关闭应用" onClick={close}>×</button></div>
  </div>;
}
function Split({ctx}:Props) {
  const [drag,setDrag]=useState<number>();
  const width=drag??ctx.num('c5.divider',420);
  const app=ctx.str('c5.left') as Content;
  const other=ctx.str('c5.right','desktop') as Content;
  const x=(e:PointerEvent<HTMLButtonElement>)=>{const box=e.currentTarget.parentElement!.getBoundingClientRect();return Math.round((e.clientX-box.left)/box.width*ctx.width);};
  const commit=(raw:number)=>{
    setDrag(undefined);
    if(raw<150){ctx.act(app==='photos'?endPhoto(ctx.state):showView(ctx.state,other));return;}
    if(raw>ctx.width-140){ctx.act(showView(ctx.state,app));return;}
    const next=Math.max(320,Math.min(ctx.width-336,raw));
    ctx.act({set:{'c5.divider':next},log:'tablet.resize',detail:`分隔条移至 ${next} 像素`});
  };
  return <div className="t81-screen t81-split" data-view="snap" style={{gridTemplateColumns:`${width}px 16px 1fr`}}>
    <PanelApp ctx={ctx} app={app} width={width} side/>
    <button role="separator" aria-label="调整分屏宽度" aria-orientation="vertical" aria-valuenow={width} aria-valuemin={320} aria-valuemax={944} className="t81-divider" data-tablet="divider"
      onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);setDrag(width);}} onPointerMove={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId))setDrag(Math.max(35,Math.min(ctx.width-50,x(e))));}}
      onPointerUp={e=>commit(x(e))} onPointerCancel={()=>setDrag(undefined)} onKeyDown={e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight')commit(width+(e.key==='ArrowLeft'?-64:64));else if(e.key==='Home')commit(0);}}><i/></button>
    <PanelApp ctx={ctx} app={other} width={ctx.width-width-16}/>
  </div>;
}
function running(ctx:Context):Content[] {
  const apps:Content[]=[];
  if(ctx.has('c5.photoOpen'))apps.push('photos');
  if(ctx.has('c5.readerOpen'))apps.push('reader');
  if(ctx.str('c5.lastApp')==='reader')apps.reverse();
  return apps;
}
function Edges({ctx}:Props) {
  const [peek,setPeek]=useState<number>();
  const origin=useRef<{x:number;y:number;scale:number;edge:'left'|'right';app:Content}|null>(null);
  const apps=running(ctx);
  const view=ctx.str('c5.view','desktop') as View;
  const companion=view==='reader'||view==='photos'?view:'desktop';
  const previous=apps.find(app=>app!==companion)??'desktop';
  const down=(e:PointerEvent<HTMLButtonElement>,edge:'left'|'right',app=previous)=>{
    const root=e.currentTarget.closest('.t81-root')!.getBoundingClientRect();
    origin.current={x:e.clientX,y:e.clientY,scale:ctx.width/root.width,edge,app};
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const move=(e:PointerEvent<HTMLButtonElement>)=>{
    const p=origin.current;if(!p || !e.currentTarget.hasPointerCapture(e.pointerId))return;
    if(p.edge==='left')setPeek(Math.max(0,(e.clientX-p.x)*p.scale));
  };
  const cancel=()=>{origin.current=null;setPeek(undefined);};
  const up=(e:PointerEvent<HTMLButtonElement>)=>{
    const p=origin.current;if(!p)return;
    const dx=(e.clientX-p.x)*p.scale,dy=(e.clientY-p.y)*p.scale;
    const action=swipe(p.edge,dx,dy,ctx.width);cancel();
    if(Math.abs(dx)+Math.abs(dy)<10){
      if(e.currentTarget.dataset.switchApp)ctx.act(showView(ctx.state,p.app));
      else ctx.act(togglePanel(p.edge==='left'?'switch':'bar'));return;
    }
    if(action==='charms')ctx.act(togglePanel('bar'));
    else if(action==='snap'&&p.app!=='desktop')ctx.act(snap(ctx.state,p.app,Math.round(dx),companion));
    else if(action==='switch')ctx.act(showView(ctx.state,p.app));
  };
  const handlers={onPointerMove:move,onPointerUp:up,onPointerCancel:cancel};
  return <>
    {(['left','right'] as const).map(edge=><button key={edge} className={`t81-edge ${edge}`} data-edge={edge} aria-label={edge==='left'?'切换应用':'超级按钮'} onPointerDown={e=>down(e,edge)} {...handlers}
      onClick={e=>{if(e.detail===0)ctx.act(togglePanel(edge==='left'?'switch':'bar'));}}/>)}
    {ctx.str('c5.charm')==='switch' && <div className="t81-screen t81-shade"><button className="t81-dismiss" aria-label="关闭应用切换器" onClick={()=>ctx.act(togglePanel())}/><div className="t81-switch">
      {(['desktop',...apps] as Content[]).map(app=><div key={app}><button data-switch-app={app} onPointerDown={e=>down(e,'left',app)} {...handlers} onClick={e=>{if(e.detail===0)ctx.act(showView(ctx.state,app));}}>
        <Symbol8 name={app==='desktop'?'start':app}/>{app==='desktop'?'桌面':app==='photos'?'照片':'阅读器'}</button>
        {app!=='desktop'&&<button data-snap={app} onClick={()=>ctx.act(snap(ctx.state,app,430,companion))}>贴靠在左侧</button>}</div>)}
      <button onClick={()=>ctx.act(showView(ctx.state,'start'))}><Symbol8 name="start" size={23}/>开始</button>
    </div></div>}
    {peek!==undefined && peek>25 && <aside className={`t81-peek${peek>215?' ready':''}`} style={{width:Math.min(770,Math.max(175,peek))}}>
      {origin.current?.app==='photos'?(faultActive(ctx.state)&&peek>215?<StripImage width={peek} hand={false}/>:selectedPhoto(ctx.state)?<Photo id="campus"/>:<Photo id="trip"/>):<Symbol8 name="reader"/>}
    </aside>}
  </>;
}
export function Tablet({ctx,paper}:Props&{paper:ReactNode}) {
  const view=ctx.str('c5.view','desktop');
  const locked=['lock','login','boot','crash'].includes(view);
  return <div className="t81-root" data-tablet-view={view}>
    {view==='crash' ? <div className="t81-screen t81-crash" data-view="crash"><strong>:(</strong><p>你的电脑遇到问题，需要重新启动。<br/>我们只收集某些错误信息，然后为你重新启动。</p><p>（完成 {ctx.num('c5.progress')}%）</p><small>如果你想了解更多信息，则可以稍后在线搜索此错误：<br/>VIDEO_TDR_FAILURE</small></div> :
      view==='boot' ? <div className="t81-screen"><BootScreen era="win8"/></div> :
        locked ? <SwipeLock ctx={ctx} paper={paper}/> : view==='start'?<Start ctx={ctx}/>:view==='reader'||view==='photos'?<div className="t81-screen" data-view={view}><PanelApp ctx={ctx} app={view} width={ctx.width}/></div>:view==='snap'?<Split ctx={ctx}/>:null}
    {!locked && <><Edges ctx={ctx}/>{ctx.str('c5.charm')!=='switch'&&<Panels ctx={ctx}/>}</>}
    {locked && ctx.str('c5.charm')==='confirm' && <div className="t81-screen t81-shade"><Shutdown ctx={ctx}/></div>}
    {ctx.num('c5.brightness',100)<100 && <div className="t81-dim" style={{opacity:1-ctx.num('c5.brightness')/100}}/>}
  </div>;
}
