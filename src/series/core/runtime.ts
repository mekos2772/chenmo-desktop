import {createStore} from 'zustand/vanilla';
import type {GameClock} from '../../engine/gameClock';
import type {Context, Desktop, Effect, Episode, Sound, StoryState, WindowState} from './types';
import {activeWindow, advanceClock, applyEffect, dimensions, enterEpisode, place, type Environment} from './story';
import {intermission} from '../player/chapters';

export type Intent = { type:'power'|'pause' } | { type:'unsaved'; app:string; document:string };
export interface Host {
  sound: (name:Sound)=>void;
  request: (intent:Intent)=>void;
  transition?: (jump:NonNullable<ReturnType<typeof intermission>>)=>void;
}

/** A small window manager and a single timeline per running computer. Selectors
 * are pure. Only callbacks enter the reducer, which also handles timed effects. */
export function createRuntime(initial:StoryState, episode:Episode, host:Host, begin:boolean) {
  const env:Environment={era:episode.era, apps:s=>describe(s).apps,play:host.sound};
  const size=dimensions(episode.era);
  const store=createStore<{state:StoryState}>(()=>({state:initial}));
  const current=()=>store.getState().state;
  let last=0, clock:GameClock|undefined, paused=false, stop: (()=>void)|undefined;
  const publish=(state:StoryState)=>{if(current()!==state)store.setState({state});};
  function settle(){
    if(!clock)return;
    const now=clock.getElapsedMs(),delta=now-last;
    last=now;
    if(delta>0)publish(advanceClock(current(),delta,env));
  }
  function arm(){
    stop?.(); stop=undefined;
    if(!clock || current().finished)return;
    const due=Math.max(0,Math.min(1000,...current().queue.map(item=>item.remaining)));
    stop=clock.schedule(due,()=>{settle();arm();});
  }
  function act(effect:Effect){
    if(paused)return;
    settle();
    const before=current(),next=applyEffect(before,effect,env);
    const jump=next.at===before.at?undefined:intermission(before,effect);
    if(jump)host.transition?.(jump);
    publish(next);
    arm();
  }
  function spec(id:string){return describe(current()).apps.find(app=>app.id===id);}
  function open(id:string){
    if(paused)return;
    const app=spec(id);if(!app)return;
    if(app.onOpen?.()===false)return;
    act({open:id,log:'window.open',target:id,detail:app.title});
  }
  function close(id:string){
    if(paused)return;
    const app=spec(id);
    if(app?.onClose?.()===false)return;
    const dirty=noteForWindow(current(),id);
    if(dirty){host.request({type:'unsaved',app:id,document:dirty});return;}
    act({close:id,log:'window.close',detail:app?.title,target:id});
  }
  function context(state: StoryState=current()):Context {
    const f=state.facts;
    return {state,era:episode.era,...size,paused,act,open,close,sound:host.sound,
      connectDrive:()=>{if(!current().volume.connected)onDrive();},
      pause:()=>host.request({type:'pause'}),power:()=>host.request({type:'power'}),
      has:key=>!!f[key],str:(key,fallback='')=>typeof f[key]==='string'?f[key]:fallback,
      num:(key,fallback=0)=>typeof f[key]==='number'?f[key]:fallback,
      list:key=>Array.isArray(f[key])?f[key]:[],isOpen:id=>state.windows.some(w=>w.id===id),
      focused:activeWindow(state.windows)};
  }
  function describe(state:StoryState):Desktop {return episode.desktop(context(state));}
  function onPlace(id:string,patch:Partial<WindowState>){
    if(paused)return;
    const before=current(), next=place(before,id,patch,patch.minimized===false);
    if(before===next)return;
    publish(next);
    const moved=next.windows.find(w=>w.id===id);
    if(moved&&(patch.x!==undefined||patch.y!==undefined))spec(id)?.onMove?.(moved);
  }
  function onFocus(id:string){ if(!paused)publish(place(current(),id,{minimized:false},true)); }
  function onNetwork(){
    if(paused)return;
    const next=!current().online;
    if(describe(current()).onNetwork?.(next)===false)return;
    act({online:next,sound:next?'plug':'unplug',log:next?'network.connect':'network.disconnect',detail:next?'连接网络':'断开网络'});
  }
  function onDrive(){
    if(paused)return;
    const state=current(), next=!state.volume.connected;
    if(describe(state).onDrive?.(next)===false)return;
    if(!['none','disk'].includes(state.volume.anchor))return;
    act({volume:{connected:next},sound:next?'plug':'unplug',log:next?'drive.connect':'drive.eject',target:state.volume.id,detail:state.volume.label});
  }
  // First messages enter the save during construction. Play their optional
  // alert after the audio bus has been mounted, including React effect replay.
  let arrival:Sound|undefined;
  if(begin)publish(enterEpisode(initial,episode,{...env,play:name=>{arrival=name;}}));
  return {store,current,describe,context,act,onPlace,onFocus,onNetwork,onDrive,
    attach(timer:GameClock){clock=timer;last=timer.getElapsedMs();clock.setPaused(paused);arm();
      const chime=arrival ? timer.schedule(90,()=>{if(arrival)host.sound(arrival);arrival=undefined;}) : undefined;
      return ()=>{chime?.();stop?.();stop=undefined;clock=undefined;};},
    setPaused(value:boolean){settle();paused=value;clock?.setPaused(value);arm();},
    options(options: Partial<Pick<StoryState,'captions'|'muted'|'gentle'|'volumeLevel'>>){
      publish({...current(),...options,revision:current().revision+1});
    },
  };
}

export function noteForWindow(state:StoryState,id:string) {
  const document=state.facts[`note.window.${id}`]??id;
  return typeof document==='string' && typeof state.facts[`note.${document}.draft`]==='string'?document:undefined;
}
