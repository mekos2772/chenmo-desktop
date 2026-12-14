import { useState } from 'react';
import { XpIcon } from '../../components/XpIcons';
import { storyStamp } from '../core/story';
import type { AppSpec, ShellProps } from '../core/types';
import { IconImage } from './IconImage';

interface Props extends ShellProps {
  cloud?: AppSpec; panel: string | null; toggle: (name: 'calendar' | 'volume') => void; onPeek: () => void;
}

function Calendar({ today }: { today: Date }) {
  const [offset, setOffset] = useState(0);
  const year = today.getUTCFullYear();
  const month = today.getUTCMonth() + offset;
  const first = new Date(Date.UTC(year, month, 1));
  const start = (first.getUTCDay() + 6) % 7;
  return <section className="series-calendar" role="dialog" aria-label="日期和日历">
    <header><button aria-label="上个月" onClick={() => setOffset(offset - 1)}>‹</button>
      <button title="返回今天" onClick={() => setOffset(0)}>{first.getUTCFullYear()}年{first.getUTCMonth() + 1}月</button>
      <button aria-label="下个月" onClick={() => setOffset(offset + 1)}>›</button></header>
    <div className="series-month">{[...'一二三四五六日'].map(day => <b key={day}>{day}</b>)}
      {Array.from({ length: 42 }, (_, i) => {
        const date = new Date(Date.UTC(year, month, i + 1 - start));
        return <span key={i} aria-current={date.toUTCString().slice(0, 16) === today.toUTCString().slice(0, 16) ? 'date' : undefined}
          className={first.getUTCMonth() === date.getUTCMonth() ? '' : 'is-outside'}>{date.getUTCDate()}</span>;
      })}
    </div>
  </section>;
}

export function Tray({ ctx, desktop, onNetwork, onDrive, onAudio, panel, cloud, toggle, onPeek }: Props) {
  const { volume, online, muted, volumeLevel } = ctx.state;
  const disk = volume.connected;
  const unavailable = !['disk', 'none'].includes(volume.anchor);
  // Chapter timestamps use China Standard Time, independently of the host's zone.
  const today = new Date(Date.parse(storyStamp(ctx.state)) + 8 * 3_600_000);
  const clock = desktop.clockText ?? today.toISOString().slice(11, 16);
  const date = desktop.dateText ?? `${today.getUTCFullYear()}/${today.getUTCMonth() + 1}/${today.getUTCDate()}`;
  const networkLabel = `网络：${online ? '已连接，单击断开' : '已断开，单击连接'}`;
  const driveLabel = `移动硬盘“${volume.label}”：${unavailable ? '无介质' : disk ? '已连接，单击弹出' : '未连接，单击接入'}`;
  const xp = ctx.era === 'xp';
  return <div className="series-system-tray" aria-label="通知区域">
    {cloud && <button className="tray-cloud" title={cloud.title} aria-label={cloud.title} onClick={() => ctx.open(cloud.id)}><IconImage icon="cloud" size={22}/></button>}
    {ctx.era === 'win8' && <button type="button" className="tray-battery" aria-label="电池与电源设置" title="电池" onClick={() => ctx.act({ set: { 'c5.charm': 'battery' } })}>
      <svg width="19" height="13" viewBox="0 0 19 13" stroke="currentColor" fill="none"><rect x="1" y="2" width="15" height="9" rx="1"/><path d="M18 4v5M3 6.5h9" strokeWidth="2"/></svg>
    </button>}
    {!desktop.noDrive && <button type="button" className={`tray-drive${disk ? '' : ' is-off'}`} data-drive-state={disk ? 'connected' : 'disconnected'}
      aria-label={driveLabel} title={driveLabel} onClick={onDrive} disabled={unavailable && !desktop.onDrive}>
      {xp ? <XpIcon name="drive" size={16}/> : <svg width="18" height="18" viewBox="0 0 18 18" stroke="currentColor" fill="none"><path d="M4 4h10l2 7v3H2v-3zM2 11h14"/><circle cx="13" cy="12.5" r=".75" fill="currentColor" stroke="none"/></svg>}
      {!disk && <i aria-hidden="true">×</i>}
    </button>}
    <button type="button" className="tray-network" data-network-state={online ? 'online' : 'offline'} aria-label={networkLabel} title={networkLabel} onClick={onNetwork}>
      {xp ? <XpIcon name={online ? 'tray-network-connected' : 'tray-network-off'} size={16}/> : <svg width="18" height="18" viewBox="0 0 18 18" stroke="currentColor" fill="none" strokeWidth="1.45">
        {online ? <><path d="M1 6q8-8 16 0M4 9q5-5 10 0M6.5 12q2.5-2.5 5 0"/><circle cx="9" cy="14.5" r=".8" fill="currentColor"/></> : <><circle cx="9" cy="9" r="7"/><path d="M2 9h14M9 2c-4 4-4 10 0 14M9 2c4 4 4 10 0 14"/></>}
      </svg>}
    </button>
    {onAudio && <button type="button" className="tray-volume" aria-expanded={panel === 'volume'} aria-label="音量" title={muted ? '已静音' : `音量：${Math.round(volumeLevel * 100)}%`} onClick={() => toggle('volume')}>
      {xp ? <XpIcon name="tray-volume" size={16}/> : <svg width="18" height="18" viewBox="0 0 18 18" stroke="currentColor" fill="none" strokeWidth="1.3"><path d="M2 7h3l4-4v12l-4-4H2z"/><path d={muted || !volumeLevel ? 'm12 7 4 4m0-4-4 4' : 'M11 6q4 3 0 6M13 3q7 6 0 12'}/></svg>}
    </button>}
    <button type="button" className="tray-clock" aria-label={`${date} ${clock}`} title={date} aria-expanded={panel === 'calendar'} onClick={() => toggle('calendar')}><span>{clock}</span><small>{date}</small></button>
    {!xp && <button className="series-show-desktop" title="显示桌面" aria-label="显示桌面" onClick={onPeek}/>}
    {panel === 'calendar' && <Calendar today={today}/>}
    {panel === 'volume' && onAudio && <section className="series-volume" role="dialog" aria-label="扬声器">
      <label>音量　{Math.round(volumeLevel * 100)}<input type="range" min="0" max="100" aria-label="扬声器音量" value={Math.round(volumeLevel * 100)} onChange={e => onAudio({ volumeLevel: Number(e.currentTarget.value) / 100, muted: false })}/></label>
      <label><input type="checkbox" checked={muted} onChange={() => onAudio({ muted: !muted })}/> 静音</label>
    </section>}
  </div>;
}
