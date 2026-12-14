/// <reference types="vite/client" />
import {useEffect, useState, type ComponentType} from 'react';
import {App} from '../App';
import {audioEngine} from '../engine/audioEngine';
import {loadCompletedChapter,loadSessionSnapshot,retireCompletedChapter} from '../engine/sessionSaveService';
import {fromEvening} from './core/firstEvening';
import {leaveSeries,loadSeries,saveSeries} from './core/save';
import type {Episode, ShellProps, StoryState} from './core/types';
import {Computer} from './player/Computer';
import {ChapterRoom} from './player/ChapterRoom';
import {PowerOn} from './player/Power';
import {opening} from './player/chapters';
import './player/player.css';

// Keep later systems out of the first XP startup, including their stylesheets.
const sections=import.meta.glob<{episodes:Episode[]}>('./*/episodes.tsx');
const shells=import.meta.glob<{Shell:ComponentType<ShellProps>}>('./shell/Shell.tsx');
const directories=['early','early','remote','tablet','sync','sync','recovery','recovery'];
interface Running {episode:Episode; Shell:ComponentType<ShellProps>; state:StoryState; begin:boolean;}

export function Series() {
  const [boot,setBoot]=useState(true),[available,setAvailable]=useState<StoryState>(),[running,setRunning]=useState<Running>();
  const [starting,setStarting]=useState<Running>();
  const [error,setError]=useState(''),[restart,setRestart]=useState(false),[busy,setBusy]=useState(false);
  useEffect(()=>{
    let alive=true;
    void initialState().then(state=>{if(alive)setAvailable(state);}).catch(reason=>{if(alive)setError(String(reason));}).finally(()=>{if(alive)setBoot(false);});
    return()=>{alive=false;};
  },[]);
  async function initialState(){
    const [state,active,first]=await Promise.all([loadSeries(),loadSessionSnapshot(),loadCompletedChapter()]);
    if(state)return state;
    if(!active && first?.evening)return fromEvening(first,first.evening);
  }
  async function launch(state:StoryState) {
    if(busy || (state.chapter===9&&state.finished))return;
    setBusy(true);setError('');
    try {
      void audioEngine.unlock();void audioEngine.resume();
      const {chapter,fresh:begin}=opening(state);
      const section=sections[`./${directories[chapter-2]}/episodes.tsx`];
      const shell=shells['./shell/Shell.tsx'];
      if(!section || !shell)throw Error('本次安装没有包含当前系统，进度已保留。');
      const [{episodes},{Shell}]=await Promise.all([section(),shell()]);
      const episode=episodes.find(e=>e.chapter===chapter);
      if(!episode)throw Error('当前章节无法载入，进度已保留。');
      const run={state,episode,Shell,begin};
      if(begin)setStarting(run);else setRunning(run);
    }catch(reason){setError(String(reason));}finally{setBusy(false);}
  }
  async function afterFirst(){
    try {
      const first=await loadCompletedChapter();if(!first?.evening)throw Error('未读到当晚的关机记录。');
      const state=fromEvening(first,first.evening);
      await saveSeries(state);setAvailable(state);
    }catch(reason){setError(String(reason));}
  }
  async function newRun(){
    if(busy || !available)return;
    setBusy(true);
    try {
      await retireCompletedChapter();await leaveSeries(available.run);
      setRestart(false);setAvailable(undefined);setError('');
    }catch(reason){setError(String(reason));}finally{setBusy(false);}
  }
  if(boot)return <main className="series-boot" aria-label="读取存档"/>;
  if(starting)return <PowerOn state={starting.state} cancel={()=>setStarting(undefined)} done={()=>{setRunning(starting);setStarting(undefined);}}/>;
  if(running)return <Computer {...running} onLeave={state=>{setRunning(undefined);setAvailable(state);}}/>;
  if(!available && !error)return <App onContinueStory={afterFirst}/>;
  const finished=!!available?.ending&&available.finished;
  return <main className="series-cover">
    {available&&!finished?<ChapterRoom state={available} busy={busy} error={error} onPlay={()=>void launch(available)} onNew={()=>setRestart(true)}/>:<div className="series-cover-content">
      <div className="series-cover-date">2008 — 2026</div>
      <h1>windows.old</h1>
      <p>陈默的桌面</p>
      {available&&<button className="series-restart" onClick={()=>setRestart(true)}>从第一章重新开始</button>}
      {error&&<p role="alert">{error} <button onClick={()=>location.reload()}>重新载入</button></p>}
    </div>}
    {restart&&<div className="series-veil"><section className="series-question" role="dialog" aria-label="重新开始"><p>要从 2008 年 6 月 6 日重新开始吗？这将结束当前这次游戏。</p><button onClick={()=>setRestart(false)}>取消</button><button disabled={busy} onClick={()=>void newRun()}>确认重新开始</button></section></div>}
  </main>;
}
