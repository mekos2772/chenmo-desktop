import {useEffect,useLayoutEffect,useRef,useState,type ComponentType,type CSSProperties} from 'react';
import {useStore} from 'zustand';
import {GameClock} from '../../engine/gameClock';
import {audioEngine} from '../../engine/audioEngine';
import {createRuntime,noteForWindow,type Intent} from '../core/runtime';
import {createRoom} from '../core/sound';
import {saveSeries} from '../core/save';
import type {Episode,ShellProps,StoryState} from '../core/types';
import {ClockScreen,ClosingScreen} from './Power';
import {intermission} from './chapters';
import {useScale} from './useScale';

interface Props { state: StoryState; episode: Episode; begin: boolean; Shell: ComponentType<ShellProps>; onLeave:(s:StoryState)=>void; }
export function Computer({state:initial,episode,begin,Shell,onLeave}:Props){
  const [modal,setModal]=useState<Intent>();
  const [jump,setJump]=useState<ReturnType<typeof intermission>>();
  const [arriving,setArriving]=useState(begin);
  const [room]=useState(()=>createRoom(episode.era));
  const [machine]=useState(()=>createRuntime(initial,episode,{sound:room.sound,request:setModal,transition:setJump},begin));
  const state=useStore(machine.store,s=>s.state);
  const [failure,setFailure]=useState('');
  const [saved,setSaved]=useState(-1);
  const [caption,setCaption]=useState('');
  const captionTimer=useRef<(()=>void)|undefined>(undefined);
  const [poweredOff,setPoweredOff]=useState(false);
  const timer=useRef<GameClock|null>(null);
  const scale=useScale(machine.context().width,machine.context().height);
  const closed=poweredOff||!!state.finished;
  const paused=!!modal||!!failure||closed||!!jump;
  const ctx={...machine.context(state),paused};
  const desktop=episode.desktop(ctx);
  const closing=useRef(false);
  const shutdownQueue=useRef<'shell'|'confirmed'|null>(null);

  useLayoutEffect(()=>{
    const clock=new GameClock();timer.current=clock;
    const detach=machine.attach(clock);
    const off=clock.subscribeRunState(running=>{if(running||!machine.current().finished)void (running?audioEngine.resume():audioEngine.suspend());});
    room.start();
    const save=()=>{void saveSeries(machine.current()).catch(err=>setFailure(String(err)));};
    const visibility=()=>{if(document.hidden)save();};
    document.addEventListener('visibilitychange',visibility);
    window.addEventListener('pagehide',save);
    return ()=>{off();detach();clock.dispose();timer.current=null;room.stop();
      document.removeEventListener('visibilitychange',visibility);window.removeEventListener('pagehide',save);};
  },[machine,room]);
  useLayoutEffect(()=>{machine.setPaused(paused);},[machine,paused]);
  useEffect(()=>{
    if(!arriving)return;
    return timer.current?.schedule(1450,()=>setArriving(false));
  },[arriving]);
  useEffect(()=>{
    if(!jump)return;
    const clock=new GameClock();
    clock.schedule(jump.duration,()=>{setJump(undefined);setArriving(true);});
    return()=>clock.dispose();
  },[jump]);
  useEffect(()=>{
    if(!closed)return;
    void audioEngine.resume();
    const clock=new GameClock();
    clock.schedule(episode.chapter===7&&state.finished?850:2670,room.stop);
    return()=>clock.dispose();
  },[closed,episode.chapter,room,state.finished]);
  useEffect(()=>{audioEngine.setMasterVolume(state.muted?0:state.volumeLevel);},[state.muted,state.volumeLevel]);
  // Store each transaction (and remaining timer delays once a second). A new
  // document cannot observe a committed outcome without the matching facts.
  useEffect(()=>{
    if(failure)return;
    let alive=true;
    const persist=(s:StoryState)=>{
      void saveSeries(s).then(()=>{if(alive)setSaved(value=>Math.max(value,s.revision));}).catch(reason=>{if(alive)setFailure(String(reason));});
    };
    persist(machine.current());
    const release=machine.store.subscribe(({state:s},{state:prev})=>{
      if(s.revision!==prev.revision || Math.floor(s.elapsed/1000)!==Math.floor(prev.elapsed/1000))persist(s);
      if(!s.captions)return;
      const last=s.events.at(-1);
      if(last?.seq===prev.events.at(-1)?.seq)return;
      const title=last?.type==='message.received'?'新消息':last?.type==='drive.eject'?'设备断开':last?.type==='drive.connect'?'设备接入':'';
      if(title){setCaption(title);captionTimer.current?.();captionTimer.current=timer.current?.schedule(1200,()=>setCaption(''));}
    });
    return()=>{alive=false;release();};
  },[machine,failure]);
  useEffect(()=>{
    function onKey(e:KeyboardEvent){
      if(e.defaultPrevented||e.isComposing||e.repeat)return;
      if(jump){if(e.key==='Escape'){e.preventDefault();setJump(undefined);}return;}
      if(e.key==='Escape'&&!failure&&!state.finished&&!poweredOff){e.preventDefault();shutdownQueue.current=null;setModal(value=>value?undefined:{type:'pause'});return;}
      if(paused)return;
      if(e.altKey&&e.key==='F4'&&ctx.focused){e.preventDefault();ctx.close(ctx.focused);return;}
      if(e.key==='Tab'&&e.altKey){e.preventDefault();const win=state.windows.at(-2);if(win)machine.onFocus(win.id);}
      if((e.ctrlKey||e.metaKey)&&!e.altKey&&!e.shiftKey&&e.key.toLowerCase()==='a'&&
        (e.target instanceof HTMLTextAreaElement||e.target instanceof HTMLInputElement)&&e.target.selectionStart!==null){
        e.preventDefault();e.target.select();return;
      }
      if((e.key==='Home'||e.key==='End')&&!e.altKey&&(e.target instanceof HTMLTextAreaElement||e.target instanceof HTMLInputElement)){
        const el=e.target;
        if(el.selectionStart===null||el.selectionEnd===null)return;
        e.preventDefault();
        const back=el.selectionDirection==='backward';
        const position=back?el.selectionStart:el.selectionEnd;
        const anchor=back?el.selectionEnd:el.selectionStart;
        const whole=e.ctrlKey||e.metaKey;
        const lineEnd=el.value.indexOf('\n',position);
        const target=e.key==='Home'?(whole?0:el.value.slice(0,position).lastIndexOf('\n')+1):
          (whole||lineEnd===-1?el.value.length:lineEnd);
        if(e.shiftKey)el.setSelectionRange(Math.min(target,anchor),Math.max(target,anchor),target<anchor?'backward':'forward');
        else el.setSelectionRange(target,target);
        if(el instanceof HTMLTextAreaElement){
          if(whole)el.scrollTop=target===0?0:el.scrollHeight;
          if(el.wrap==='off')el.scrollLeft=e.key==='Home'?0:el.scrollWidth;
        }
        return;
      }
      if(e.target instanceof HTMLElement && e.target.matches('textarea,input,[contenteditable=true]') && (e.key.length===1||['Backspace','Enter','Delete','Process'].includes(e.key)))room.sound('key');
    }
    window.addEventListener('keydown',onKey);return()=>window.removeEventListener('keydown',onKey);
  });
  async function leave(){
    if(closing.current)return;
    closing.current=true;
    try{machine.setPaused(true);const snapshot=machine.current();await saveSeries(snapshot);onLeave(snapshot);}
    catch(e){setFailure(String(e));closing.current=false;}
  }
  function answer(save:boolean){
    if(modal?.type!=='unsaved')return;
    machine.setPaused(false);
    const prefix='note.'+modal.document;
    machine.act({set:{[prefix+'.draft']:null,...(save?{[prefix+'.saved']:ctx.str(prefix+'.draft')}:{})},
      log:save?'note.save':'note.discard',target:modal.document,detail:save?'保存修改':'放弃修改',close:modal.app});
    setModal(undefined);
    if(shutdownQueue.current)power(shutdownQueue.current);
  }
  function power(source:'shell'|'confirmed'='shell'){
    shutdownQueue.current=null;
    const now=machine.current();
    for(const window of now.windows){
      const doc=noteForWindow(now,window.id);
      if(doc){shutdownQueue.current=source;setModal({type:'unsaved',app:window.id,document:doc});return;}
    }
    const original=machine.describe(now);
    if(source==='shell' && original.onPower?.()===false)return;
    machine.act({log:'session.shutdown',detail:'保存会话并关机',sound:'shutdown'});
    setPoweredOff(true);
  }
  function continueScene(){
    if(!desktop.interlude||desktop.interlude.disabled)return;
    machine.setPaused(false);setModal(undefined);desktop.interlude.onContinue();
  }
  const shellCtx={...ctx,power:()=>power()};
  const shellDesktop={...desktop,onPower:()=>{power();return false as const;}};
  return <main className="series-player" onContextMenu={e=>e.preventDefault()}>
    <section className="series-root" data-era={episode.era} data-chapter={state.chapter}
      style={{width:ctx.width,height:ctx.height,transform:`translate(-50%,-50%) scale(${scale})`}}
      onPointerDownCapture={e=>{if(!paused&&e.button===0&&e.pointerType!=='touch')room.sound('click');}}
      onPasteCapture={e=>e.preventDefault()} onCopyCapture={e=>e.preventDefault()} onCutCapture={e=>e.preventDefault()}
      onDragOver={e=>e.preventDefault()} onDrop={e=>e.preventDefault()}>
      <div className={'series-surface'+(arriving?' just-on':'')} inert={paused}>
        <Shell ctx={shellCtx} desktop={shellDesktop} windows={state.windows} onPlace={machine.onPlace} onFocus={machine.onFocus} onNetwork={machine.onNetwork} onDrive={machine.onDrive} onAudio={machine.options}/>
      </div>
      {caption&&state.captions&&!paused&&<span className="series-sound-caption">[{caption}]</span>}
      {jump&&<div className="time-change" style={{'--hold':`${jump.duration}ms`} as CSSProperties}><ClockScreen era={episode.era} at={jump.at} label={jump.label}/></div>}
      {closed&&<ClosingScreen era={episode.era} reboot={episode.chapter===7&&!!state.finished}>
        {state.finished&&state.chapter===9?<><h1>windows.old</h1><p>陈默的桌面</p></>:state.finished?<p>第{'〇一二三四五六七八九'[state.chapter]}章　完</p>:<p>计算机已关闭</p>}
        <button disabled={saved<state.revision} onClick={()=>void leave()}>{state.finished&&state.chapter!==9?'下一章':'返回标题'}</button>
      </ClosingScreen>}
      {(failure||(modal&&!state.finished))&&<div className="series-veil">
        {failure?<section className="series-question" role="alert"><p>{failure}</p><button onClick={()=>location.reload()}>重新载入</button><button onClick={()=>setFailure('')}>重试保存</button></section>:
          modal?.type==='pause'?<section className="series-question" role="dialog" aria-label="游戏菜单"><h2>{episode.title}</h2>
            {episode.intro&&<p>{episode.intro}</p>}
            {desktop.interlude&&<div className="series-interlude"><p>{desktop.interlude.text}</p><button data-interlude disabled={desktop.interlude.disabled} onClick={continueScene}>{desktop.interlude.title}</button></div>}
            <label>主音量　<input aria-label="主音量" type="range" value={state.volumeLevel} min="0" max="1" step=".01" onChange={e=>machine.options({volumeLevel:Number(e.currentTarget.value)})}/></label>
            <label><input type="checkbox" checked={state.captions} onChange={e=>machine.options({captions:e.target.checked})}/> 音频字幕</label>
            <label><input type="checkbox" checked={state.gentle} onChange={e=>machine.options({gentle:e.target.checked})}/> 降低惊吓强度</label>
            <footer><button onClick={()=>void leave()}>保存并返回标题</button><button autoFocus onClick={()=>setModal(undefined)}>继续游戏</button></footer></section>:
          modal?.type==='unsaved'?<section className="series-question" role="dialog" aria-label="保存更改"><p>要保存对“{desktop.apps.find(app=>app.id===modal.app)?.title}”的更改吗？</p><footer><button onClick={()=>answer(true)}>保存</button><button onClick={()=>answer(false)}>不保存</button><button onClick={()=>{shutdownQueue.current=null;setModal(undefined);}}>取消</button></footer></section>:
          <section className="series-question" role="dialog" aria-label="关闭计算机"><p>关闭计算机并保留当前进度吗？</p><button onClick={()=>{machine.setPaused(false);setModal(undefined);power('confirmed');}}>关机</button><button onClick={()=>setModal(undefined)}>取消</button></section>}
      </div>}
    </section>
  </main>;
}
