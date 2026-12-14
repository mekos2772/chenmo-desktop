import {useEffect, useLayoutEffect, useRef, useState} from 'react';
import {XpStartup} from '../../desktop/XpStartup';
import {GameClock} from '../../engine/gameClock';
import {audioEngine} from '../../engine/audioEngine';
import {createRoom} from '../core/sound';
import type {Era,StoryState} from '../core/types';
import {dateParts, names, opening} from './chapters';
import {useScale} from './useScale';
import './power.css';

const portrait='/assets/themes/xp/user-chenmo.png';
const ignore=()=>{};

function Spinner({era}:{era:Era}){
  return <span aria-hidden="true" className={`boot-spin spin-${era}`}><i/><i/><i/><i/><i/></span>;
}

function Flag(){
  return <svg className="boot-flag" viewBox="0 0 120 116" aria-hidden="true">
    <defs>
      {['#ff5a22','#9fd72f','#24acff','#ffc51b'].map((color,i)=><radialGradient key={color} id={'glow'+i} cx={i%2?'0':'1'} cy={i>1?'0':'1'} r="1.2"><stop stopColor="#fff"/><stop offset=".31" stopColor={color}/><stop offset="1" stopColor={['#dc2702','#5cad0a','#1966ce','#ff9e00'][i]}/></radialGradient>)}
    </defs>
    <path fill="url(#glow0)" d="M25 15Q50 4 69 18L58 58Q39 44 14 55Z"/>
    <path fill="url(#glow1)" d="M73 20Q97 34 117 23L106 63Q86 74 62 60Z"/>
    <path fill="url(#glow2)" d="M13 59Q38 48 57 62L46 102Q27 88 2 99Z"/>
    <path fill="url(#glow3)" d="M61 64Q85 78 105 67L94 107Q74 118 50 104Z"/>
  </svg>;
}

export function BootScreen({era}:{era:Era}){
  if(era==='xp')return <XpStartup phase="boot" avatarUrl={portrait} onLogin={ignore} onWake={ignore} onPower={ignore}/>;
  return <div className="boot-black" data-system={era} aria-label={`${names[era]} 启动`} role="status">
    {era==='win7'?<><div className="boot-seven-orbit"><i/><i/><i/><i/><Flag/></div><p>正在启动 Windows</p><small>© Microsoft Corporation</small></>:
      <><svg className="boot-mark" viewBox="0 0 100 100" aria-hidden="true"><path fill="currentColor" d={era==='win11'?'M1 1h47v47H1zm51 0h47v47H52zM1 52h47v47H1zm51 0h47v47H52z':'M0 13 40 7v41H0zM44 6.5 100 0v48H44zM0 52h40v41L0 87zM44 52h56v48l-56-6.5z'}/></svg><Spinner era={era}/></>}
  </div>;
}

export function PowerMessage({era,children}:{era:Era;children:string}){
  return <div className="power-message" data-system={era} role="status">
    {era==='xp'?<><img src="/assets/themes/xp/startup-original/logon-brand.png" alt="Windows XP"/><strong>{children}</strong></>:
      <><Spinner era={era}/><span>{children}</span>{era==='win7'&&<div className="boot-edition"><Flag/>Windows 7 <small>旗舰版</small></div>}</>}
  </div>;
}

function SignIn({era,enter,back,waiting}:{era:Era;enter:()=>void;back:()=>void;waiting:boolean}){
  if(era==='xp')return <XpStartup phase={waiting?'welcome':'users'} avatarUrl={portrait} onLogin={enter} onPower={back} onWake={ignore}/>;
  if(era==='win7'&&waiting)return <PowerMessage era={era}>欢迎</PowerMessage>;
  return <div className="boot-login" data-system={era}>
    <div className="boot-user">
      <button type="button" data-login-user aria-label="登录陈默" onClick={enter} disabled={waiting} autoFocus>
        <span className="boot-portrait"><img src={portrait} alt=""/></span>陈默
        {era!=='win7'&&!waiting&&<span className="boot-enter">登录</span>}
      </button>
      {waiting&&<span className="boot-welcome" role="status"><Spinner era={era}/>欢迎</span>}
    </div>
    {era==='win7'&&<div className="boot-edition"><Flag/>Windows 7 <small>旗舰版</small></div>}
    {!waiting&&<button type="button" className="boot-off" aria-label="关闭计算机" title="关闭计算机" onClick={back}><svg width="23" height="23" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8" fill="none"><path d="M12 2v10M7 5a9 9 0 1 0 10 0"/></svg></button>}
  </div>;
}

export function ClockScreen({era,at,label,onWake}:{era:Era;at:string;label?:string;onWake?:()=>void}){
  const {year,date,weekday,time}=dateParts(at);
  return <div className="boot-lock" data-system={era} data-scene-time={at}>
    <div className="lock-date"><strong>{time}</strong><span>{label&&`${year} 年 `}{date}，{weekday}</span>{label&&<small>{label}</small>}</div>
    {onWake&&<button aria-label="解锁屏幕" type="button" onClick={onWake} autoFocus><span>按任意键或单击屏幕</span></button>}
  </div>;
}

type Step='power'|'kernel'|'update'|'lock'|'account'|'welcome';
const kernelTime:Record<Era,number>={xp:3850,win7:5250,win8:3800,win10:4200,win11:3750};

/** No story store or clock is mounted while the person is choosing an account.
 * Closing this tab leaves the last successful shutdown as the active save. */
export function PowerOn({state,done,cancel}:{state:StoryState;done:()=>void;cancel:()=>void}){
  const {era,at,chapter}=opening(state);
  const [step,setStep]=useState<Step>('power');
  const [room]=useState(()=>createRoom(era));
  const timer=useRef<GameClock|null>(null);
  const modern=era==='win10'||era==='win11';
  // Release the boot ambience before Computer starts its own loops in layout.
  // A passive cleanup can otherwise stop the newly mounted desktop's tracks.
  useLayoutEffect(()=>{
    const clock=new GameClock();timer.current=clock;
    audioEngine.setMasterVolume(state.muted?0:state.volumeLevel);
    const off=clock.subscribeRunState(on=>{void(on?audioEngine.resume():audioEngine.suspend());});
    room.start();
    if(chapter!==8)room.sound('click');
    return ()=>{off();clock.dispose();room.stop();timer.current=null;};
  },[chapter,room,state]);
  useEffect(()=>{
    const clock=timer.current!;
    const showAccount=()=>setStep(modern?'lock':'account');
    const finishKernel=()=>era==='win8'?done():chapter===8?setStep('update'):showAccount();
    const after=step==='power'?clock.schedule(530,()=>setStep('kernel')):
      step==='kernel'?clock.schedule(kernelTime[era],finishKernel):
      step==='update'?clock.schedule(2500,showAccount):
      step==='welcome'?clock.schedule(era==='xp'?2900:1950,done):undefined;
    if(step==='welcome'&&(era==='xp'||era==='win7'||era==='win11'))room.sound('startup');
    function key(e:KeyboardEvent){
      if(e.repeat||e.altKey||e.ctrlKey||e.metaKey||e.isComposing||['Tab','Shift','Alt','Control','Meta'].includes(e.key))return;
      if(step==='lock'){e.preventDefault();setStep('account');}
      else if(e.key==='Escape'){
        e.preventDefault();
        if(step==='welcome')done();
        else if(step==='account')cancel();
        else if(era==='win8')done();
        else setStep('account');
      }
    }
    window.addEventListener('keydown',key);
    return()=>{after?.();window.removeEventListener('keydown',key);};
  },[step,era,room,modern,chapter,done,cancel]);
  const width=era==='xp'?1024:1280,height=era==='xp'?768:800;
  const scale=useScale(width,height);
  return <main className="series-player" onContextMenu={e=>e.preventDefault()}>
    <div className="series-root power-on" data-boot={step} data-system={era} style={{width,height,transform:`translate(-50%,-50%) scale(${scale})`}}>
      {step==='kernel'&&<BootScreen era={era}/>}
      {step==='update'&&<PowerMessage era={era}>正在完成更新，请保持电脑开启。</PowerMessage>}
      {step==='lock'&&<ClockScreen era={era} at={at} onWake={()=>setStep('account')}/>}
      {(step==='account'||step==='welcome')&&<SignIn era={era} waiting={step==='welcome'} enter={()=>setStep('welcome')} back={cancel}/>}
      {state.captions&&step==='welcome'&&era!=='win10'&&<span className="series-sound-caption">[开机声]</span>}
    </div>
  </main>;
}

export function ClosingScreen({era,reboot,children}:{era:Era;reboot:boolean;children:React.ReactNode}){
  const [stopped,setStopped]=useState(false);
  useEffect(()=>{
    const clock=new GameClock();clock.schedule(reboot?930:2850,()=>setStopped(true));
    return()=>clock.dispose();
  },[reboot]);
  if(stopped)return <div className="series-off">{children}</div>;
  return <div className="power-exit" data-shutdown={era}>{!reboot&&<PowerMessage era={era}>{era==='xp'?'Windows 正在关机…':era==='win7'?'正在关机…':'正在关机'}</PowerMessage>}</div>;
}
