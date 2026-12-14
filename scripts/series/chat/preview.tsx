import { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { AppSpec, Context, Effect, Era, StoryState } from '../../../src/series/core/types';
import { advanceClock, applyEffect, emptyStory } from '../../../src/series/core/story';
import { Chat } from '../../../src/series/ui/Chat';
import './preview.css';

type Variant = NonNullable<React.ComponentProps<typeof Chat>['variant']>;
const variants: {id:Variant;name:string;era:Era}[] = [
  {id:'qq08',name:'QQ 2008',era:'xp'},
  {id:'qq12',name:'QQ 2012',era:'win7'},
  {id:'qq14',name:'QQ 2014',era:'win8'},
  {id:'wechat',name:'微信 Windows',era:'win10'},
  {id:'wechat4',name:'微信 4',era:'win11'},
];
const initialState = (): StoryState => {
  const base=emptyStory('isolated-chat-preview');
  return {
    ...base,
    chapter:7,
    at:'2026-07-18T21:18:00+08:00',
    windows:[{id:'preview-chat',x:0,y:0,width:1060,height:660,minimized:false,maximized:false}],
    threads:{
      'qq.yong':{draft:'',unread:0,messages:[
        {id:'sample-yong-1',from:'大勇',text:'周末回来时记得把那个盒子带上。',at:'2026-07-18T20:49:00+08:00'},
        {id:'sample-yong-2',from:'陈默',text:'好，我放在包里了。',at:'2026-07-18T20:51:00+08:00'},
      ]},
      'qq.class':{draft:'',unread:2,messages:[
        {id:'sample-class-1',from:'班长',text:'周五晚上的聚餐，能来的接龙。',at:'2026-07-18T19:12:00+08:00'},
      ]},
      'wx.qing':{draft:'',unread:0,messages:[
        {id:'sample-qing-1',from:'方晴',text:'相册里的照片我收到了，谢谢。',at:'2026-07-18T20:13:00+08:00'},
        {id:'sample-qing-2',from:'陈默',text:'有几张是从旧电脑里找出来的。',at:'2026-07-18T20:17:00+08:00'},
      ]},
      'wx.mom':{draft:'',unread:1,messages:[
        {id:'sample-mom-1',from:'妈妈',text:'到家了吗？路上慢点。',at:'2026-07-18T20:58:00+08:00'},
      ]},
    },
  };
};
const app: AppSpec = {id:'preview-chat',title:'聊天样张',icon:'wechat',render:()=>null};

function Preview() {
  const [variant,setVariant]=useState<Variant>('qq08');
  const [active,setActive]=useState('qq.yong');
  const [state,setState]=useState<StoryState>(initialState);
  const era=variants.find(v=>v.id===variant)!.era;
  const env=useMemo(()=>({era,apps:()=>[app]}),[era]);
  const ctx: Context = {
    state,era,width:1060,height:660,paused:false,focused:'preview-chat',
    act:(effect:Effect)=>setState(prev=>applyEffect(prev,effect,env,'player')),
    open:()=>setState(prev=>applyEffect(prev,{open:'preview-chat',focus:'preview-chat'},env,'player')),
    close:()=>setState(prev=>applyEffect(prev,{close:'preview-chat'},env,'player')),
    sound:()=>{},pause:()=>{},power:()=>{},has:key=>!!state.facts[key],str:(key,fallback='')=>String(state.facts[key]??fallback),num:(key,fallback=0)=>Number(state.facts[key]??fallback),list:key=>Array.isArray(state.facts[key])?state.facts[key] as string[]:[],isOpen:id=>state.windows.some(w=>w.id===id&&!w.minimized),
  };
  useEffect(()=>{
    const timer=window.setInterval(()=>setState(prev=>advanceClock(prev,200,env)),200);
    return ()=>window.clearInterval(timer);
  },[env]);
  const offline=()=>ctx.act({online:!state.online});
  const addPhoto=()=>ctx.act({message:{thread:active,from:'陈默',text:'',photo:'campus'},log:'photo.sent',detail:'campus',target:active});
  const contactList=[
    {thread:'qq.yong',name:'大勇',app:'preview-chat',subtitle:'最近联系　21:04'},
    {thread:'qq.class',name:'班级群（32）',app:'preview-chat',subtitle:'班长：周五晚上的聚餐',offline:false},
    {thread:'wx.qing',name:'方晴',app:'preview-chat',subtitle:'相册里的照片我收到了'},
    {thread:'wx.mom',name:'妈妈',app:'preview-chat',subtitle:'到家了吗？路上慢点。'},
  ];
  return <main className="preview-page">
    <header className="preview-top"><div><p className="preview-eyebrow">SERIES UI · ISOLATED PREVIEW</p><h1>五代即时通讯样张</h1><p className="preview-subtitle">仅加载聊天组件；消息、草稿、未读、离线与短语回信由 story state 驱动。</p></div><div className="preview-status"><span className={state.online?'is-online':'is-offline'}>{state.online?'网络已连接':'当前离线'}</span><button type="button" onClick={offline}>{state.online?'模拟断网':'重新连接'}</button></div></header>
    <nav className="preview-tabs" aria-label="选择聊天外观">{variants.map(item=><button type="button" key={item.id} className={variant===item.id?'is-active':''} aria-pressed={variant===item.id} onClick={()=>setVariant(item.id)}>{item.name}</button>)}</nav>
    <section className="preview-stage" aria-label={`${variant}聊天界面样张`}>
      <div className={`preview-window preview-window--${variant}`}>
        <div className="preview-titlebar"><span><i className={`preview-title-icon preview-title-icon--${variant}`}>{variant.startsWith('qq')?'Q':'微'}</i>{variant.startsWith('qq')?'与朋友聊天中 — '+(contactList.find(c=>c.thread===active)?.name??''): '微信'}</span><span className="preview-caption" aria-hidden="true"><i>—</i><i>□</i><i>×</i></span></div>
        <Chat key={variant} ctx={ctx} thread={active} name={contactList.find(c=>c.thread===active)?.name??'大勇'} app="preview-chat" variant={variant} contacts={contactList} onSelect={id=>setActive(id)} choices={[
          {text:'我记得，周末回去找。',aliases:['这周末我找找。'],reply:['嗯，不着急。','到了再说。'],delay:1100},
          {text:'好，我知道了。',reply:'那先这样。'},
          {text:'取消',reply:'这句不会被发送。'},
        ]} onSend={text=>text==='取消'?false:undefined} onDraft={()=>undefined} onPaste={()=>({draft:{thread:active,text:'（从游戏内场景粘贴的文字）'}})} onChoosePhoto={addPhoto} onFile={()=>ctx.act({log:'file.send',detail:'文件发送操作',target:active})} onVideo={()=>ctx.act({log:'call.video',detail:'视频聊天操作',target:active})} onRemote={()=>ctx.act({log:'remote.request',detail:'远程协助请求',target:active})}/>
      </div>
    </section>
    <footer className="preview-foot"><span><b>交互试用</b>：点短语只填入草稿；发送后记录在对应联系人线程。输入“取消”可检查发送 veto。</span><span><b>粘贴</b>：Ctrl/Cmd+V、textarea 右键菜单均调用游戏内回调，不读取宿主剪贴板。</span><span>变更会话、草稿保留、未读清零、断网阻止发送、延迟回信都可现场检查。</span></footer>
  </main>;
}

const root = createRoot(document.getElementById('root')!);
if (location.search.includes('chapter=')) {
  void import('./chapter').then(({ ChapterPreview }) => root.render(<ChapterPreview/>));
} else root.render(<Preview/>);
