import { useState, type CSSProperties } from 'react';
import { XpIcon } from '../../components/XpIcons';
import type { AppSpec, ShellProps } from '../core/types';
import { IconImage } from './IconImage';
import { WindowFrame } from './WindowFrame';
import { StartMenu } from './StartMenu';
import { Tray } from './Tray';
import './shell.css';

type Point = { x: number; y: number; app?: AppSpec };
const titles = { xp: 'Windows XP', win7: 'Windows 7', win8: 'Windows 8.1', win10: 'Windows 10', win11: 'Windows 11' };

function AppGlyph({ app, size }: { app: AppSpec; size: number }) {
  const badge = app.badge || (app.unread ? String(Math.min(99, app.unread)) : '');
  return <span className="series-app-glyph"><IconImage icon={app.icon} size={size}/>{badge && <span className="series-app-badge">{badge}</span>}</span>;
}

/** The runtime owns window order and geometry. Hidden apps can still be opened
 * from a file, a notification or a chapter event. */
export function Shell(props: ShellProps) {
  const { ctx, desktop, windows, onPlace, onFocus } = props;
  const { era, width, height } = ctx;
  const barHeight = era === 'xp' ? 30 : era === 'win11' ? 48 : 40;
  const workHeight = height - barHeight;
  const [panel, setPanel] = useState<'start' | 'search' | 'calendar' | 'volume' | null>(null);
  const [context, setContext] = useState<Point | null>(null);
  const [dismissed, setDismissed] = useState('');
  const [large, setLarge] = useState(false);
  const [sorted, setSorted] = useState(false);
  const [selected, setSelected] = useState('');
  const [peek, setPeek] = useState<string[]>([]);
  const style = { width, height, '--bar': `${barHeight}px` } as CSSProperties;
  const label = `${titles[era]} 桌面`;
  if (desktop.locked) return <div className="series-shell" data-shell={era} aria-label={label} style={style}>{desktop.overlay}</div>;

  const visible = desktop.apps.filter(a => !a.hidden);
  if (sorted) visible.sort((a, b) => (a.label ?? a.title).localeCompare(b.label ?? b.title, 'zh-CN'));
  const tasks = desktop.apps.filter(a => windows.some(w => w.id === a.id));
  const pins = era === 'xp' ? [] : ['folder', 'computer', 'web', 'photos', 'wechat', 'settings']
    .map(icon => visible.find(a => a.icon === icon)).filter((a): a is AppSpec => !!a).slice(0, era === 'win11' ? 5 : 3);
  const buttons = [...pins, ...tasks.filter(a => !pins.includes(a))];
  const cloud = (era === 'win10' || era === 'win11') ? visible.find(a => a.icon === 'cloud') : undefined;
  const size = large ? 48 : era === 'xp' ? 32 : 40;
  const rowHeight = large ? 98 : era === 'xp' ? 77 : 89;
  const rows = Math.floor((workHeight - 10) / rowHeight);
  const notice = desktop.notification;
  const starting = panel === 'start' || panel === 'search';
  const closePanels = () => { setPanel(null); setContext(null); };
  function open(id: string) { closePanels(); ctx.open(id); }
  function start(search = false) {
    setContext(null);
    if (desktop.onStart) { setPanel(null); desktop.onStart(); }
    else setPanel(starting && !search ? null : search ? 'search' : 'start');
  }
  function showDesktop() {
    const active = windows.filter(w => !w.minimized).map(w => w.id);
    if (active.length) { setPeek(active); for (const id of active) onPlace(id, { minimized: true }); }
    else { for (const id of peek) if (ctx.isOpen(id)) onPlace(id, { minimized: false }); setPeek([]); }
  }
  function power() { closePanels(); if (desktop.onPower?.() !== false) ctx.power(); }
  const contextApp = context?.app;
  return <div className="series-shell" data-shell={era} style={style} aria-label={label}
    onPointerDownCapture={e => {
      const target = e.target as Element;
      if (!target.closest('.series-context-menu')) setContext(null);
      if (!target.closest('.series-start-menu,.series-calendar,.series-volume,.series-start-button,.series-search-box,.tray-clock,.tray-volume')) setPanel(null);
      if (!target.closest('.series-desktop-icon,.series-context-menu')) setSelected('');
    }} onContextMenu={event => {
      const target = event.target as Element;
      if (target.closest('.series-window-frame,.series-taskbar,.series-start-menu,.series-wallpaper-custom') || event.defaultPrevented) return;
      if (target !== event.currentTarget && !target.closest('.series-desktop')) return;
      event.preventDefault();
      const rect = event.currentTarget.getBoundingClientRect();
      const id = target.closest<HTMLElement>('[data-app-id]')?.dataset.appId;
      setSelected(id ?? '');
      setContext({ x: Math.max(0, Math.min(width - 205, (event.clientX - rect.left) * width / rect.width)),
        y: Math.max(0, Math.min(workHeight - 120, (event.clientY - rect.top) * height / rect.height)), app: visible.find(app => app.id === id) });
    }}>
    <div className={`series-wallpaper wallpaper-${era}`} aria-hidden="true"/>
    {desktop.background && <div className="series-wallpaper-custom">{desktop.background}</div>}
    <main className="series-desktop" aria-label="桌面">
      <div className="series-desktop-icons">
        {visible.map((app, index) => {
          const left = (era === 'xp' ? 2 : 5) + Math.floor(index / rows) * (era === 'xp' ? 78 : 88);
          const top = 8 + index % rows * rowHeight;
          return <button type="button" className={`series-desktop-icon${selected === app.id ? ' is-selected' : ''}`} data-app-id={app.id} key={app.id}
            style={{ left, top }} title={app.title} aria-label={`打开${app.label ?? app.title}`} onClick={e => {
              setSelected(app.id);
              if (e.detail === 0 || (era === 'win8' && 'pointerType' in e.nativeEvent && e.nativeEvent.pointerType === 'touch')) open(app.id);
            }} onDoubleClick={() => open(app.id)}>
            <AppGlyph app={app} size={size}/><span>{app.label ?? app.title}</span>
          </button>;
        })}
      </div>
      {/* Keep nodes stable while a click raises a window. Reparenting a title
          bar during pointer capture can cancel that same drag. */}
      {tasks.map(app => {
        const index = windows.findIndex(w => w.id === app.id);
        return <WindowFrame key={app.id} app={app} ctx={ctx} state={windows[index]} zIndex={10 + index} workHeight={workHeight} onFocus={onFocus} onPlace={onPlace}/>;
      })}
    </main>
    {context && <div className="series-context-menu" style={{ left: context.x, top: context.y }} role="menu">
      {contextApp && <><button type="button" role="menuitem" onClick={() => open(contextApp.id)}><b>打开(O)</b></button><hr/></>}
      <button type="button" role="menuitem" onClick={() => { setLarge(!large); closePanels(); }}>{large ? '中等图标' : '大图标'}</button>
      <button type="button" role="menuitemcheckbox" aria-checked={sorted} onClick={() => { setSorted(!sorted); closePanels(); }}>按名称排序<span>{sorted && '✓'}</span></button>
    </div>}
    <footer className="series-taskbar" aria-label="任务栏">
      <button type="button" className="series-start-button" aria-label="开始" title="开始" aria-expanded={starting} onClick={() => start()}>
        {era === 'xp' || era === 'win7' ? <XpIcon name="xp-flag" className="series-start-flag" size={era === 'xp' ? 23 : 25}/> : <span className="series-window-logo" aria-hidden="true"><i/><i/><i/><i/></span>}
        {era === 'xp' && <span className="xp-start-word">开始</span>}
      </button>
      {(era === 'win10' || era === 'win11') && <button className="series-search-box" type="button" onClick={() => start(true)} aria-label="搜索">
        <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.45"><circle cx="7" cy="7" r="5.4"/><path d="m11 11 5 5"/></svg><span>{era === 'win10' ? '在这里输入你要搜索的内容' : '搜索'}</span>
      </button>}
      <div className="series-task-buttons" aria-label="任务栏应用">
        {buttons.map(app => {
          const win = windows.find(w => w.id === app.id);
          const active = ctx.focused === app.id && !win?.minimized;
          return <button type="button" key={app.id} title={app.title} className={`series-task-button${active ? ' is-active' : ''}${win ? ' is-open' : ''}`}
            data-task-id={win && app.id} data-pin-id={!win ? app.id : undefined} onClick={() => {
              if (!win) open(app.id);
              else if (active) onPlace(app.id, { minimized: true });
              else onFocus(app.id);
            }} aria-label={`${!win ? '打开' : win.minimized ? '还原' : active ? '最小化' : '切换到'}${app.title}`} aria-pressed={active}>
            <AppGlyph app={app} size={era === 'xp' ? 16 : era === 'win7' ? 32 : 28}/><span>{app.title}</span>
          </button>;
        })}
      </div>
      <Tray {...props} cloud={cloud} panel={panel} toggle={name => setPanel(name === panel ? null : name)} onPeek={showDesktop}/>
    </footer>
    {starting && <StartMenu key={panel} apps={visible} ctx={ctx} search={panel === 'search'} open={open} power={power}/>}
    {notice && dismissed !== notice.id && <aside className="series-notification" role="status" data-notification={notice.id}>
      <button type="button" onClick={() => { setDismissed(notice.id); open(notice.app); }}><strong>{notice.title}</strong><span>{notice.text}</span></button>
      <button type="button" aria-label="关闭通知" onClick={() => { setDismissed(notice.id); notice.onDismiss?.(); }}>×</button>
    </aside>}
    {desktop.overlay}
  </div>;
}
