import { useEffect, useState } from 'react';
import { useStore } from 'zustand';
import '../../../src/themes/xp/foundation.css';
import '../../../src/series/player/player.css';
import { Shell } from '../../../src/series/shell/Shell';
import { chapter2 } from '../../../src/series/early/School';
import { chapter3 } from '../../../src/series/early/College';
import { ChatRoom } from '../../../src/series/sync/LifeApps';
import { response, responseName } from '../../../src/series/sync/transfer';
import { Win11Chat } from '../../../src/series/recovery/Win11Chat';
import type { Chapter, Context, Episode, Sound, StoryState } from '../../../src/series/core/types';
import { createRuntime } from '../../../src/series/core/runtime';
import { emptyStory } from '../../../src/series/core/story';
import { GameClock } from '../../../src/engine/gameClock';
import { Chat } from '../../../src/series/ui/Chat';

declare global {
  interface Window {
    previewThreads?: StoryState['threads'];
    chatPreview?: ReturnType<typeof createRuntime>;
    previewSounds?: Sound[];
  }
}

const chapter = Number(new URLSearchParams(location.search).get('chapter')) as Chapter;
const modern = chapter >= 8;
const app = chapter===2?'c2.qq':chapter===3?'c3.qq':chapter===5?'qq14-demo':modern?'win11-chat':'sync.chat';
const active = chapter===5?'qq.yong':modern?'wx.qing':'wx.sun';
const lessRecent = chapter===5?'qq.qing':modern?'wx.sun':'wx.qing';
const date = chapter===5?'2014-07-18':chapter>=7?'2026-06-09':'2026-06-08';
const stamp = (time:string) => `${date}T${time}:00+08:00`;
const sample = [
  [active,chapter===5?'大勇':modern?'方晴':'孙姐','17:30',chapter===5?'你那边收到快递了吗？':modern?'书架那边我量过了，二十八厘米正好。':'南城那家的返图回来了，表上还有两行要对。'],
  [active,'陈默','17:32',chapter===5?'到了。电量一直是七十八。':modern?'正好，我带个卷尺去。':'我看到了，先按签收单改。'],
  [active,chapter===5?'大勇':modern?'方晴':'孙姐','17:36',chapter===5?'旧电池一直这样，留着插电用吧。':modern?'好。还有，晚上回来记得买番茄。':'好，改完告诉我，我再核一遍。'],
  [lessRecent,modern?'孙姐':'方晴','17:38',modern?'明天我先把备用电脑留着。':'你回来的时候带一袋纸巾。'],
  ['wx.mom','妈妈','17:37','到家了跟我说一声。'],
  ['wx.shao','老邵','17:18','月底一起吃饭，别又说尽量。'],
];
function layout(ctx: Context) {
  if (modern) return <Win11Chat chapter={chapter===9?9:8} ctx={ctx}/>;
  if (chapter!==5) return <ChatRoom ctx={ctx}/>;
  const thread = ctx.str('c5.contact','qq.yong');
  return <Chat ctx={ctx} name={thread==='qq.yong'?'大勇':'方晴'} app={app} thread={thread} variant="qq14"
    contacts={[{thread:'qq.yong',name:'大勇',subtitle:'罗勇'},{thread:'qq.qing',name:'方晴',subtitle:'校刊编辑部'}]}
    choices={[{text:'好，知道了。',reply:'那就好。'},'下次一起吃饭。']} onSelect={id=>ctx.act({set:{'c5.contact':id}})}/>;
}
const sampleEpisode: Episode = {
  chapter, era:chapter===5?'win8':modern?'win11':'win10', at:stamp('17:40'), intro:'', title:'聊天窗口',
  start:()=>({open:app,volume:{connected:chapter===7},set:{
    'c6.clipText':chapter===7?response:'签收单上的展架数目','c6.clipSource':chapter===7?responseName:'',
    'c6.response':chapter===7,'c7.signedOut':false,'c9.originalOfferReceived':chapter===9,
  },
    message:sample.map(([thread,from,time,text])=>({thread,from,text,at:stamp(time)}))}),
  desktop:ctx=>({apps:[{id:app,title:chapter===5?'QQ 2014':'微信',icon:chapter===5?'qq':'wechat',
    box:modern?{width:980,height:650}:{width:820,height:570},render:()=>layout(ctx)}]}),
};
function createPreview(){
  const episode = chapter===2 ? chapter2 : chapter===3 ? chapter3 : sampleEpisode;
  const state = emptyStory('chat-preview');
  if (chapter===7) state.volume.anchor='disk';
  if (chapter===2) state.threads = window.previewThreads ?? {};
  else { state.chapter=(chapter-1) as Chapter; state.finished=true; state.revision=1; }
  window.previewSounds=[];
  const machine = createRuntime(state,episode,{sound:s=>window.previewSounds?.push(s),request:()=>{}},true);
  if (chapter===3) machine.act({resetWindows:true,open:app});
  window.chatPreview=machine;
  return machine;
}

export function ChapterPreview() {
  const [machine] = useState(createPreview);
  const state = useStore(machine.store,s=>s.state);
  const ctx = machine.context(state);
  useEffect(()=>{
    const clock = new GameClock();
    const detach = machine.attach(clock);
    return ()=>{detach();clock.dispose();};
  },[machine]);
  return <div className="series-root" data-chapter={chapter} style={{width:ctx.width,height:ctx.height,transform:'translate(-50%, -50%)'}}>
    <Shell ctx={ctx} desktop={machine.describe(state)} windows={state.windows} onPlace={machine.onPlace} onFocus={machine.onFocus} onNetwork={machine.onNetwork} onDrive={machine.onDrive}/>
  </div>;
}
