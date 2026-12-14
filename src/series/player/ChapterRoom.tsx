import type {StoryState} from '../core/types';
import {chapterNo, names, opening} from './chapters';
import {useScale} from './useScale';
import './chapter-room.css';

interface Props {
  state:StoryState;busy:boolean;error:string;onPlay:()=>void;onNew:()=>void;
}

// The same desk survives a same-day operating system update. The receipts,
// monitor, lamp and keyboard stay put as the light outside changes.
export function ChapterRoom({state,busy,error,onPlay,onNew}:Props){
  const info=opening(state);
  const {chapter,era,place,interval,title,fresh,full,time,note,line}=info;
  const xp=era==='xp',tablet=era==='win8',dorm=era==='win7';
  const width=xp?1024:1280,height=xp?768:800;
  const scale=useScale(width,height);
  const label=!fresh?'继续游戏':chapter===8?'继续重启':tablet?'打开平板':'打开电脑';
  const period=info.home||chapter<6?'night':chapter===9?'dusk':'day';
  return <section className="chapter-room" data-device={xp?'crt':tablet?'slate':dorm?'dorm':'work'} data-light={period}
    data-opening={chapter} aria-label={`${chapterNo(chapter)}　${title}`}
    style={{width,height,transform:`translate(-50%,-50%) scale(${scale})`}}>
    <div className="evening-room">
      {!tablet&&<><div className="room-window" aria-hidden="true"><i/><i/><i/></div><div className="room-light"/><div className="room-desk"/></>}
      {!xp&&!tablet&&<><div className="desk-background" aria-hidden="true"/><div className="desk-rack" aria-hidden="true"><i/><i/><i/><i/><i/><i/></div><div className="desk-column"/></>}
      {tablet&&<div className="desk-parcel" aria-hidden="true"><i/><b>轻放　↑↑</b><div className="desk-cord"/></div>}
      {(xp||dorm)&&<div className="room-books" aria-hidden="true"><i>{xp?'估分表':'装订样本'}</i><i>{xp?'招生简章':'毕业论文'}</i><i>{xp?'英 汉 词 典':'摄影基础'}</i></div>}
      {xp&&<div className="room-clock">{time}</div>}
      {dorm&&<div className="desk-print" aria-hidden="true"><img src="/assets/series/photos/campus.jpg" alt=""/><span>2011.05　校内</span></div>}
      {!tablet&&!xp&&<div className="desk-cup" aria-hidden="true"><i/></div>}
      <div className="room-monitor">
        {xp&&<div className="room-camera" aria-hidden="true"><i/></div>}
        <div className="room-screen">
          <div className="desk-dateline" data-story-at={info.at}>{full}　{time}</div>
          <p className="desk-place">{fresh?interval:'继续游戏'}　·　{place}</p>
          <p className="desk-ordinal">{chapterNo(chapter)}</p>
          <h1>{title}</h1>
          <p className="desk-line">{fresh?line:'上次离开时的文件和窗口已保留。'}</p>
          <div className="desk-os">{fresh&&chapter===8?'Windows 10　→　':''}{names[era]}</div>
        </div>
        <div className="room-brand" aria-hidden="true">{xp?'CRT　17″':tablet?'▦':dorm?'LCD　19″':'IPS　23.8″'}</div>
        <button className="room-power-key series-play" onClick={onPlay} disabled={busy} aria-label={label}>{busy?'读取中…':label}<span aria-hidden="true"/></button>
      </div>
      {!tablet&&<><div className="room-keyboard" aria-hidden="true"/><div className="room-mouse" aria-hidden="true"/></>}
      {chapter<6||info.home?<div className="desk-drive" aria-hidden="true"><i>80 GB</i><span>照片</span></div>:
        <div className="desk-receipt" aria-hidden="true"><b>签　收　单</b><i/><i/><i/><i/><i/><span>{chapter===6?'待核':'已核'}</span></div>}
      <div className="room-notes"><span>{note[0]}</span><strong>{note[1]}</strong><span>{note[2]}</span></div>
    </div>
    <footer className="evening-footer"><span>{fresh?'开机时按 Esc 可略过启动动画':'按 Esc 暂停与保存'}</span><button disabled={busy} className="series-restart" onClick={onNew}>从第一章重新开始</button></footer>
    {error&&<p className="room-error" role="alert">{error}</p>}
  </section>;
}
