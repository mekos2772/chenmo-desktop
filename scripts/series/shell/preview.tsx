import { createRoot } from 'react-dom/client';
import { useStore } from 'zustand';
import '../../../src/themes/xp/foundation.css';
import { Shell } from '../../../src/series/shell/Shell';
import { emptyStory } from '../../../src/series/core/story';
import { createRuntime } from '../../../src/series/core/runtime';
import { Note } from '../../../src/series/ui/Note';
import { Tablet } from '../../../src/series/tablet/Tablet';
import type { Episode, Era, Icon } from '../../../src/series/core/types';

const era = new URLSearchParams(location.search).get('era') as Era;
const tabletPhotos = new URLSearchParams(location.search).has('tabletPhotos');
const at = {xp:'2008-06-09T02:36',win7:'2012-05-23T20:10',win8:'2014-07-18T21:06',win10:'2020-09-04T13:22',win11:'2026-06-09T16:30'}[era]+':00+08:00';
const chapter = ({xp:2,win7:3,win8:5,win10:6,win11:9} as const)[era];
const modern = era === 'win10' || era === 'win11';
const icons: [Icon, string][] = [
  ['computer',era === 'xp' ? '我的电脑' : era === 'win7' ? '计算机' : '此电脑'], ['folder','照片备份'],
  modern ? ['wechat','微信'] : ['qq',era === 'xp' ? '腾讯QQ' : 'QQ'],
  ['note','整理清单.txt'], ['photos',modern ? '照片' : '我的图片'],
  modern ? ['cloud','OneDrive'] : ['music','我的音乐'], ['settings',modern ? '设置' : '控制面板'], ['bin','回收站'],
  ...(modern ? [['table','相片目录.xlsx'] as [Icon,string]] : []), ['file','隐藏的窗口'],
];
const episode: Episode = {
  chapter, era, at, title:'桌面外壳交互验证',intro:'',start:()=>({}),
  desktop:ctx=>({
    apps:icons.map(([icon,label])=>({
      id:icon, icon, title:icon==='note' ? `${label} - 记事本` : label, label, hidden:icon==='file',
      box:{width:era==='xp'?510:603,height:era==='xp'?320:383,x:era==='xp'?164:202,y:117},
      fixed:icon==='file',
      onMove:()=>ctx.act({set:{moves:ctx.num('moves')+1}}),
      render:()=> <Note ctx={ctx} id={icon} path={label} text={'照片备份\n\n01　毕业合影\n02　社团夜拍\n03　江边\n\n原图和冲印版分开存。\n检查一下移动硬盘上的文件夹。'}/>,
    })),
    notification:ctx.has('notice') ? {id:ctx.str('notice'),title:'新消息',text:'有一份新文件。',app:'file'} : undefined,
    locked:ctx.has('locked'),
    overlay:ctx.has('locked') ? <div data-locked/> : ctx.has('overlay') ? <button data-overlay style={{position:'absolute',zIndex:998,top:0,right:0}} onClick={()=>ctx.act({set:{overlay:false}})}>返回桌面</button>
      : era==='win8' && (ctx.str('c5.view') !== 'start' || tabletPhotos) ? <Tablet ctx={ctx}/> : undefined,
  }),
};
const machine = createRuntime({...emptyStory('sample'),chapter,at},episode,{sound:()=>{},request:i=>{document.body.dataset.request=i.type;}},false);
Object.assign(window,{shellTest:machine});
function Preview(){
  const state = useStore(machine.store,s=>s.state);
  return <main className="series-root" data-era={era} data-chapter={chapter}>
    <Shell ctx={machine.context(state)} desktop={machine.describe(state)} windows={state.windows}
      onFocus={machine.onFocus} onPlace={machine.onPlace} onAudio={machine.options} onNetwork={machine.onNetwork} onDrive={machine.onDrive}/>
  </main>;
}
createRoot(document.getElementById('root')!).render(<Preview/>);
