import { useState, type ReactNode } from 'react';
import type { AppSpec, Context, Episode } from '../core/types';
import { noteForWindow } from '../core/runtime';
import { Folder, type FolderEntry } from '../ui/Folder';
import { Note } from '../ui/Note';
import { IconImage } from '../shell/IconImage';
import { HistoricalCapture } from './HistoricalCapture';
import { Tablet, tabletDrive } from './Tablet';
import { canRecycleTablet, corridorPath, deskNote, firstNote, noteKey, openTabletPhoto, screenshotFolder, showView, tabletNote, togglePanel } from './model';
import './episode.css';

const win8At='2014-07-18T21:06:00+08:00';
const home='C:\\Users\\大勇';
const pictures=`${home}\\Pictures\\2012排查`;
const documents={
  readme:['平板先看这个.txt','左下角磕过，贴膜没换，里面屏没裂。充电到七十八就不动了，别替它等到一百。充电线有个地方接触不好，我缠过胶带。\n\n书和照片懒得清了，你不要就删。账号已经退出，没给你留银行卡。小转接头也在，硬盘要用带电的那个口，别把接口掰了。\n\n要是你觉得没用，附近找个收旧电器的处理掉，不用再寄回来。'],
  move:['新住处量尺寸.txt','书架宽八十，门口最窄七十六，拆了再搬。\n锅盖找到了，锅还没找到。\n房东说漏水已经修，入住那天拍一次水表。\n\n寄陈默　平板、原装线、小转接头、旧资料。\n\n公司那边周一报到，别把劳动合同打进快递箱。旧地址别再收件了。'],
  follow:['说明.txt','陈默，\n\n那回你让我截的图一直在。我把两张放进压缩包了。\n\n先开平板自己的照片，再接上你的盘。试试咱们活动室门口那张，我记得你说是缩小以后才有问题。\n\n我出门常把照片搁左边，右边看游记。开着照片回开始屏幕，等小方块换到刚看过的照片，再点阅读器。从左边缘拉出照片，拖到一半放手就行。\n\n有事打电话，我周一换地方上班。\n大勇'],
  note:[tabletNote,firstNote],
  monday:['周一报到.txt','7 月 21 日　星期一\n\n8 点 40 到，提前两班车。身份证、合同、两张一寸照。\n中午问问公司食堂能不能用饭卡。'],
};
const shotName=(n:1|2)=>`2012-05-23_远程协助_${n}.png`;
const present=(ctx:Context,n:1|2)=>ctx.has(`c4.received${n}`)&&ctx.has(`c4.capture${n}`);
function Files({ctx,external=false}:{ctx:Context;external?:boolean}){
  const open=(id:string)=>()=>ctx.open(`c5.${id}`);
  const txt=(id:keyof typeof documents):FolderEntry=>({id,name:documents[id][0],icon:'file',date:id==='note'&&ctx.has('c5.reloginTime')?`2014/7/18 ${ctx.str('c5.reloginTime')}`:'2014/7/12 23:16',bytes:new TextEncoder().encode(id==='note'?deskNote(ctx.state.facts):ctx.str(`note.c5.${id}.saved`,documents[id][1])).length,onOpen:open(id)});
  const files:FolderEntry[]=[
    {id:'archive',name:'2012排查.zip',icon:'folder',type:'压缩(zipped)文件夹',date:'2012/5/24 10:21',onOpen:open('archive')},
    {id:'photo',name:'江边散步.jpg',icon:'photos',photo:'trip',date:'2014/5/2 16:03',onOpen:open('local')},
    {id:'reader',name:'沿河慢行.pdf',icon:'book',type:'PDF 文档',description:`书签　第 ${ctx.num('c5.page',63)} 页`,date:'2014/5/1 20:09',onOpen:open('reader')},
    txt('readme'),txt('move'),txt('follow'),txt('note'),
    {id:'package',name:'随箱便条.jpg',icon:'photos',date:'2014/7/15 10:35',onOpen:open('package')},
    ...(ctx.has('c5.shot')?[{id:'shot',name:'照片.png',icon:'photos' as const,path:screenshotFolder,onOpen:open('shot')}]:[]),
    ...([1,2] as const).filter(n=>ctx.has(`c5.frame${n}`)&&present(ctx,n)).map(n=>({id:`frame${n}`,name:shotName(n),path:pictures,icon:'photos' as const,onOpen:open(`frame${n}`)})),
    {id:'usb',name:ctx.state.volume.connected?`${ctx.state.volume.label} (E:)`:'连接移动硬盘',icon:'drive',type:ctx.state.volume.connected?'USB 磁盘':'设备',onOpen:()=>ctx.state.volume.connected?ctx.open('c5.drive'):ctx.act(togglePanel('devices'))},
  ];
  const original:FolderEntry={id:'external-photo',name:'活动室门口.jpg',icon:'photos',photo:'campus',date:'2011/5/14 17:52',path:corridorPath,description:'JPEG 图片　1600 × 1200',onOpen:()=>{const effect=openTabletPhoto(ctx.state,true);if(effect)ctx.act(effect);}};
  if(external&&!ctx.state.volume.connected)return <div className="tv-disconnected">位置不可用。请重新连接移动硬盘。</div>;
  return <Folder ctx={ctx} path={external?corridorPath.slice(0,corridorPath.lastIndexOf('\\')):'这台电脑\\给陈默'} display={external?'icons':'details'} files={external?[original]:files} onUp={external?open('computer'):undefined}/>;
}
function Archive({ctx}:{ctx:Context}){
  const [which,select]=useState<1|2>();
  const entries=([1,2] as const).filter(n=>present(ctx,n));
  const extracted=entries.filter(n=>ctx.has(`c5.frame${n}`));
  const unpack=(n:1|2)=>{
    const path=`${pictures}\\${shotName(n)}`;
    ctx.act({set:{[`c5.frame${n}`]:true,[`c5.frame${n}Origin`]:`c4.capture${n}`,[`c5.frame${n}Path`]:path},log:'file.extract',target:path,detail:`从本机压缩包解压 ${shotName(n)} 到图片目录`,sound:'disk'});
  };
  return <div className="tv-archive">
    <div className="tv-path"><IconImage icon="folder" size={19}/>这台电脑　›　给陈默　›　2012排查.zip</div>
    <header><span>名称</span><span>类型</span><span>修改日期</span></header>
    {entries.map(n=><button key={n} data-tablet={`archive-${n}`} aria-pressed={which===n} onClick={()=>select(n)}>
      <span><IconImage icon="photos" size={21}/>{shotName(n)}</span><span>PNG 图片</span><span>{ctx.str(`c4.capture${n}At`).slice(0,16).replace('T',' ').replaceAll('-','/')}</span>
    </button>)}
    <div className="tv-archive-view">{which&&entries.includes(which)?<HistoricalCapture id={`c4.capture${which}`} ctx={ctx}/>:<p>{entries.length?'选择要预览的文件。':'此压缩文件夹为空。'}</p>}</div>
    <div className="tv-extract"><span>解压到　图片\2012排查{extracted.length>0&&<small data-tablet="extracted-files">已解压 {extracted.length} 张</small>}</span>
      {which&&extracted.includes(which)?<button onClick={()=>ctx.open(`c5.frame${which}`)}>打开图片</button>:<button data-tablet={`extract-frame-${which}`} disabled={!which} onClick={()=>which&&unpack(which)}>解压所选文件</button>}
    </div>
  </div>;
}
function ExitChecklist({ctx}:{ctx:Context}){
  const connected=ctx.state.volume.connected,crash=ctx.has('c5.crashed');
  const draft=ctx.str('c5.finalDraft'),dirty=draft!==ctx.str('c5.finalSaved');
  const unsaved=ctx.state.windows.find(w=>noteForWindow(ctx.state,w.id));
  const snapDraft=typeof ctx.state.facts[`${noteKey}.draft`]==='string';
  const recycled=ctx.has('c5.recycled');
  const save=()=>ctx.act({set:{'c5.finalSaved':draft},log:'note.save',detail:'保存旧物处理清单（草稿未发送）',sound:'click'});
  return <div className="tv-recycle">
    <h2>周末收拾的东西</h2>
    <p>平板、充电线、小转接头放一袋。{crash?'那张照片又把机器弄蓝屏了。电也只充到七十八，楼下收旧电器的说连电源一起拿过去。':'大勇说屏没裂。再试试他纸条上说的那张照片，能用就先留着。'}</p>
    <p>那块 80G 的盘我自己收好。放书桌右边第二个抽屉，别跟电源线搁一块。</p>
    <label>回大勇　<span>草稿，未发送</span><textarea readOnly={recycled} aria-label="写给大勇的草稿" data-tablet="final-draft" value={draft} onChange={e=>ctx.act({set:{'c5.finalDraft':e.target.value}})} onKeyDown={e=>{if(!recycled&&(e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){e.preventDefault();save();}}}/></label>
    <div className="tv-disposal"><span role="status">{dirty?'草稿有改动':draft?'草稿已保存':''}</span>{!recycled&&<button onClick={save}>保存清单</button>}</div>
    {recycled?<p>明天带平板下楼。硬盘留在家里。</p>:<p className="tv-caution">{connected?'硬盘还接在平板上。':!crash?'还没试完。大勇说在开始屏幕等照片换过一次，再把照片拖到阅读器左边。':unsaved||snapDraft?'记事本里还有没存的内容。':dirty?'先把想回大勇的话存下来。':'准备好就关机，明天送去回收。'}</p>}
    <div className="tv-disposal">{recycled?<button onClick={()=>ctx.act({complete:true,log:'chapter.complete.request',detail:'关机，留下外接硬盘并结束本章',sound:'shutdown'})}>关机</button>:<>
      {connected&&<button onClick={()=>ctx.act(togglePanel('devices'))}>先安全弹出外接硬盘</button>}
      {(unsaved||snapDraft)&&<button onClick={()=>ctx.open(unsaved?.id??'c5.note')}>回到未保存的文档</button>}
      <button onClick={()=>ctx.close('c5.recycle')}>稍后再说</button><button data-tablet="recycle" disabled={dirty||!!unsaved||snapDraft||!canRecycleTablet(ctx.state)} onClick={()=>ctx.act(togglePanel('recycle'))}>将平板送交电子回收</button>
    </>}</div>
  </div>;
}
export function PackageNote(){
  return <div className="tv-package-note"><article>陈默，<p>收拾屋才翻出来的，平板也一起给你。开机还是 0609。左下角那道是膜裂了。</p><p>你拿那个硬盘插上试试。别用原来那台。带电的转接头在盒底下，别当包装扔了。</p><small>大勇</small></article></div>;
}
function app(id:string,title:string,icon:AppSpec['icon'],render:()=>ReactNode,width=740,height=520,label?:string):AppSpec{
  return {id:`c5.${id}`,title,icon,render,hidden:!label,box:{width,height},label};
}
function tabletApps(ctx:Context):AppSpec[]{
  const text=(id:keyof typeof documents,label?:string)=>{
    const [title,original]=documents[id];
    const body=id==='follow'?original.replace('那回你让我截的图一直在。我把两张放进压缩包了。',present(ctx,1)&&present(ctx,2)?'那回你让我截的图一直在。我把两张放进压缩包了。':present(ctx,1)||present(ctx,2)?'翻出咱俩那晚留的一张截图，我给你打包了。':'那年你找我看电脑，后来还出过毛病吗？'):original;
    return app(id,`${title} - 记事本`,'note',()=> <Note id={`c5.${id}`} ctx={ctx} text={id==='note'?deskNote(ctx.state.facts):body} path={`${home}\\Desktop\\${title}`}/>,655,417,label);
  };
  const immersive=(id:'reader'|'local'|'photos',title:string,label?:string):AppSpec=>({
    id:`c5.${id}`,title,icon:id==='reader'?'book':'photos',label,hidden:!label,render:()=>null,
    onOpen:()=>{ctx.act(id==='local'?openTabletPhoto(ctx.state,false)!:showView(ctx.state,id));return false;},
  });
  const picture=(id:string,title:string,image:ReactNode)=>app(id,`${title} - Windows 照片查看器`,'photos',()=> <div className="tv-picture">{image}</div>,834,585);
  return [
    app('computer','这台电脑','computer',()=> <Files ctx={ctx}/>,883,565,'这台电脑'),
    app('folder','给陈默','folder',()=> <Files ctx={ctx}/>,883,565,'给陈默'),
    app('package','随箱便条.jpg - Windows 照片查看器','camera',()=> <PackageNote/>,660,480,'随箱便条.jpg'),
    immersive('reader','阅读器 · 沿河慢行','阅读器'),immersive('photos','照片','照片'),immersive('local','照片 · 江边'),
    app('archive','2012排查.zip - 压缩文件夹','folder',()=> <Archive ctx={ctx}/>,820,654,'2012排查.zip'),
    text('note','排查记事.txt'),text('readme'),text('move'),text('follow'),text('monday'),
    app('recycle','旧物处理','file',()=> <ExitChecklist ctx={ctx}/>,690,564,'旧物处理'),
    app('drive',ctx.state.volume.label+' (E:)','drive',()=> <Files ctx={ctx} external/>,815,526),
    ...(ctx.has('c5.shot')?[picture('shot','照片.png',<HistoricalCapture ctx={ctx} id="c5.shot"/>)]:[]),
    ...([1,2] as const).filter(n=>ctx.has(`c5.frame${n}`)&&present(ctx,n)).map(n=>picture(`frame${n}`,shotName(n),<HistoricalCapture ctx={ctx} id={`c4.capture${n}`}/>)),
  ];
}
export const episodes:Episode[]=[{
  chapter:5,title:'电量停在百分之七十八',era:'win8',at:win8At,
  intro:'2014 年夏。大勇搬家寄来一箱东西。平板左下角磕过，插着电，数字一晚上没动。桌面有他留的“给陈默”。从屏幕右边缘拉出设备，左边缘切换应用，鼠标也能点。',
  start:state=>({set:{'c5.view':'lock','c5.charm':'','c5.source':'','c5.photoOpen':false,'c5.readerOpen':false,'c5.local':false,
    'c5.tile':false,'c5.tileOff':false,'c5.settled':false,'c5.hand':false,'c5.phase':'','c5.contactPending':false,'c5.crashed':false,'c5.shot':false,
    'c5.frame1':false,'c5.frame2':false,'c5.recycled':false,'c5.charge':78,'c5.powerAt':0,'c5.unplugged':false,'c5.brightness':100,'c5.incorrect':false,
    'c5.page':63,'c5.zoom':1,'c5.index':0,'c5.divider':420,'c5.gentle':state.gentle,'c5.finalDraft':'','c5.finalized':false,'c5.noteCopied':false,
    'c5.ch4Screenshot1':!!state.facts['c4.capture1'],'c5.ch4Screenshot2':!!state.facts['c4.capture2'],
    'c5.ch4Received1':!!state.facts['c4.received1'],'c5.ch4Received2':!!state.facts['c4.received2'],
    'c5.ch4Restarted':!!state.facts['c4.installed'],'c5.currentlyUsing':true},volume:{connected:false},log:'chapter.enter',detail:'锁屏，便条压在平板下面',target:'tablet.lock'}),
  desktop:ctx=>({apps:tabletApps(ctx),overlay:<Tablet ctx={ctx} paper={<PackageNote/>}/>,noDrive:true,
    notification:ctx.str('c5.view')==='desktop' && ctx.has('c5.reloginTime') && !ctx.has('c5.rebootRead') && !ctx.isOpen('c5.note') && !ctx.has('c5.recycled') ? {
      id:'c5.reboot',title:'Windows 已从意外关闭中恢复',app:'c5.note',
      text:typeof ctx.state.facts[`${noteKey}.saved`]==='string'?'排查记事.txt　·　打开上次保存的版本':`排查记事.txt　·　${ctx.str('c5.reloginTime')} 已更新`,
      onDismiss:()=>ctx.act({set:{'c5.rebootRead':true}}),
    }:undefined,
    onStart:()=>ctx.act(showView(ctx.state,'start')),
    onDrive:next=>tabletDrive(ctx,next),onNetwork:next=>{ctx.act({online:next,log:next?'network.connect':'network.disconnect',detail:next?'连接无线网络':'断开无线网络'});return false;},
    onPower:()=>{if(ctx.has('c5.recycled'))ctx.act({complete:true,log:'tablet.poweroff',detail:'关机，硬盘单独留下',sound:'shutdown'});else ctx.power();return false;}}),
}];
