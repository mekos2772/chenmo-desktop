import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { Context, Effect, Era, Facts, StoryState } from '../../../src/series/core/types';
import { noteForWindow } from '../../../src/series/core/runtime';
import { Folder } from '../../../src/series/ui/Folder';
import { Note } from '../../../src/series/ui/Note';
import '../../../src/series/shell/shell.css';
import '../../../src/series/early/early.css';
import './ui-preview.css';

const eras:Era[]=['xp','win7','win8','win10','win11'];
const params = new URLSearchParams(location.search);
const initial = '陈默的复习清单\n\n准考证、身份证都放在透明袋里。\n橡皮分一半给大勇。';
const windowId = 'demo-window';

function Preview(){
  const [era,setEra]=useState<Era>('xp');
  const [state,setState]=useState<StoryState>(()=>({schema:1,run:'ui-preview',revision:0,chapter:2,at:'2008-06-09T03:11:00+08:00',elapsed:0,facts:{'note.demo-note.saved':initial} as Facts,volume:{id:'demo',label:'照片',connected:false,files:[],anchor:'none'},online:true,events:[],threads:{},windows:[],queue:[],muted:false,volumeLevel:.8,captions:false,gentle:false}));
  const [opened,setOpened]=useState('');
  const [openedCount,countOpen]=useState(0);
  const [mounted,setMounted]=useState(true);
  const [selection,setSelection]=useState<string[]>([]);
  const path=era==='xp'?'C:/Documents and Settings/陈默/桌面/高考复习':'C:/Users/陈默/Documents/高考复习';
  const files=[
    {id:'exam',name:'考前清单.txt',icon:'note' as const,type:'文本文档',size:'2.4 KB',bytes:2486,date:'2008-06-06 21:46',path,description:'最后看一遍，记得带准考证。'},
    {id:'photo',name:'候选一.jpg',icon:'photos' as const,type:params.has('compact')?'1600 × 1200':'JPEG 图像',size:'1.82 MB',bytes:1908400,date:era==='xp'?'2008-06-05 20:15':'2011-05-14 22:16',path,
      photo:era==='xp'&&!params.has('compact')?undefined:'night' as const,description:era==='xp'?'原始相片':'社团夜拍原始相片',
      thumbnail:params.has('compact')?<img data-test-thumbnail src="/assets/themes/xp/shell-original/image-file-48.png" alt=""/>:undefined},
    {id:'voice',name:'英语练习.wav',icon:'music' as const,type:'波形声音',size:'2.35 MB',date:'2008-05-30 18:23',path},
    {id:'folder',name:'我的图片',icon:'folder' as const,type:'文件夹',date:'2008-06-06 18:00',path,directory:true},
    {id:'held',name:'收据.txt',icon:'note' as const,type:'文本文档',size:'832 KB',date:'2008-05-09 11:43',readOnly:true,path},
  ];
  const context:Context={state,era,width:era==='xp'?1024:1280,height:era==='xp'?768:800,paused:false,focused:'another-window',
    act:(effect:Effect)=>setState(prev=>({...prev,revision:prev.revision+1,facts:{...prev.facts,...effect.set},events:effect.log?[...prev.events,{seq:prev.revision+1,chapter:prev.chapter,at:prev.at,actor:effect.actor??'player',type:effect.log,detail:effect.detail??'',target:effect.target}]:prev.events})),
    open:id=>{setOpened('打开 '+id);countOpen(n=>n+1);},close:id=>setOpened('关闭 '+id),sound:()=>{},pause:()=>{},power:()=>{},has:key=>!!state.facts[key],str:(key,fallback='')=>typeof state.facts[key]==='string'?String(state.facts[key]):fallback,num:(key,fallback=0)=>typeof state.facts[key]==='number'?Number(state.facts[key]):fallback,list:key=>Array.isArray(state.facts[key])?state.facts[key] as string[]:[],isOpen:()=>false};
  const callbacks=params.has('bare')?{}:{
    onDelete:(id:string)=>setOpened('已确认删除：'+id), onCopy:(ids:string[])=>setOpened('复制：'+ids.join(', ')),
    onCut:(ids:string[])=>setOpened('剪切：'+ids.join(', ')), onPaste:()=>setOpened('从游戏内剪贴板粘贴'),
    onKeepLocal:(ids:string[])=>setOpened('保留本地：'+ids.join(', ')), onFormat:(ids:string[])=>setOpened('格式化：'+ids.join(', ')),
    onDragFiles:(ids:string[])=>setOpened('拖放：'+ids.join(' → ')),
  };
  return <main className={`demo demo--${era}`} data-era={era}>
    <header className="demo__heading"><strong>文件应用　交互样张</strong><nav aria-label="选择系统">{eras.map(item=><button key={item} aria-pressed={era===item} onClick={()=>{setEra(item);setOpened('');}}>{({xp:'Windows XP',win7:'Windows 7',win8:'Windows 8.1',win10:'Windows 10',win11:'Windows 11'})[item]}</button>)}</nav></header>
    <div className="demo__window series-shell" data-shell={era}>
      <div className="demo__title">{era==='xp'?'本地磁盘 (C:) - 资源管理器':era==='win11'?'文档 - 文件资源管理器':era==='win8'?'文档':'文件资源管理器'}</div>
      <div className="demo__title">{era==='xp'?'考前清单.txt - 记事本':'考前清单.txt'}</div>
      <div className={`demo__app demo__folder${params.has('compact')?' e2-list':''}`}><Folder ctx={context} path={path} files={files} thumbnails {...callbacks}
        display={params.has('details')?'details':undefined}
        compact={params.has('compact')} selected={params.has('compact')?selection:undefined} onSelectionChange={setSelection}
        onProperties={params.has('compact')?id=>setOpened('外部属性：'+id):undefined}/></div>
      <div className="demo__app demo__note" data-window-id={windowId}>{mounted&&<Note key={era} ctx={context} id="demo-note" text={initial}
        readOnly={params.has('readonly')} path={path+'/考前清单.txt'} onSelectionCopy={text=>({set:{'note.demo.clipboard':text},log:'note.selection.copy',detail:text})}/>}</div>
    </div>
    <output className="demo__status" aria-live="polite">{opened||'就绪'}</output>
    <div hidden data-test-state={JSON.stringify({facts:state.facts,dirty:noteForWindow(state,windowId),openedCount,selection})}>
      <button data-test-mount onClick={()=>setMounted(v=>!v)}>切换窗口挂载</button>
    </div>
  </main>;
}

createRoot(document.getElementById('root')!).render(<Preview/>);
