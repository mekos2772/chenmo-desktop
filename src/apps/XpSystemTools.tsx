import { useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { XpIcon, iconForApp, type XpIconName } from '../components/XpIcons';
import '../themes/xp/system-tools.css';

export interface RunDialogProps {
  onRun: (command: string) => void;
  onCancel: () => void;
  error?: string;
  onBrowse?: () => void;
}

const RUN_HISTORY_KEY = 'chenmo-desktop:xp:run-history:v1';
function readRunHistory(): string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(RUN_HISTORY_KEY) ?? '[]');
    return Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === 'string' && entry.length > 0 && entry.length <= 512).slice(0, 12) : [];
  } catch { return []; }
}

/** The host resolves commands against the guest desktop; this never executes a system command. */
export function RunDialog({ onRun, onCancel, error, onBrowse }: RunDialogProps) {
  const input = useRef<HTMLInputElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  const listId = useId();
  const errorId = useId();
  const [command, setCommand] = useState('');
  const [history, setHistory] = useState(readRunHistory);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const [lastSubmission, setLastSubmission] = useState<string | null>(null);
  const visibleError = error && (lastSubmission === null || command.trim() === lastSubmission) ? error : undefined;

  useLayoutEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    input.current?.focus();
    return () => { if (previous?.isConnected && !previous.closest('[inert]')) previous.focus({ preventScroll: true }); };
  }, []);

  function chooseHistory(value: string) {
    setCommand(value); setHistoryOpen(false); setHistoryIndex(-1);
    input.current?.focus();
  }
  function run() {
    const value = command.trim();
    if (!value) return;
    const next = [value, ...history.filter(entry => entry.toLocaleLowerCase() !== value.toLocaleLowerCase())].slice(0, 12);
    setHistory(next); setLastSubmission(value); setHistoryOpen(false); setHistoryIndex(-1);
    try { localStorage.setItem(RUN_HISTORY_KEY, JSON.stringify(next)); } catch { /* History is optional when storage is unavailable. */ }
    onRun(value);
  }
  function keyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.nativeEvent.isComposing) return;
    if (event.key === 'Escape' || (event.altKey && event.key === 'F4')) {
      event.preventDefault(); event.stopPropagation();
      if (historyOpen && event.key === 'Escape') { setHistoryOpen(false); setHistoryIndex(-1); }
      else onCancel();
      return;
    }
    if (event.key === 'Tab') {
      if (historyOpen) { setHistoryOpen(false); setHistoryIndex(-1); }
      const entries = [...(layer.current?.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), [tabindex="0"]') ?? [])].filter(element => element.offsetParent !== null && !element.closest('[role="listbox"]'));
      const index = entries.indexOf(document.activeElement as HTMLElement);
      if (index < 0 || (!event.shiftKey && index === entries.length - 1) || (event.shiftKey && index === 0)) {
        event.preventDefault(); event.stopPropagation();
        (event.shiftKey ? entries.at(-1) : entries[0])?.focus();
      }
    }
    if (event.target !== input.current) return;
    if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && history.length) {
      event.preventDefault(); event.stopPropagation(); setHistoryOpen(true);
      setHistoryIndex(index => !historyOpen ? (event.key === 'ArrowDown' ? 0 : history.length - 1) : (index + (event.key === 'ArrowDown' ? 1 : -1) + history.length) % history.length);
    } else if (event.key === 'Enter' && historyOpen && historyIndex >= 0) {
      event.preventDefault(); event.stopPropagation(); chooseHistory(history[historyIndex]);
    }
  }

  return <div className="modal-shade xst-run-layer" ref={layer} onClick={event => event.stopPropagation()} onKeyDown={keyDown}>
    <section className="xp-dialog xst-run-dialog" role="dialog" aria-modal="true" aria-label="运行" aria-describedby="xst-run-description">
      <header><XpIcon name="run" size={16} />运行</header>
      <button type="button" className="dialog-close" aria-label="关闭运行" onClick={onCancel}>×</button>
      <form className="xst-run-body" onSubmit={event => { event.preventDefault(); run(); }}>
        <div className="xst-run-message"><XpIcon name="run" size={32} /><p id="xst-run-description">键入程序、文件夹、文档或Internet资源的名称，Windows将为您打开它。</p></div>
        <div className="xst-run-entry">
          <label htmlFor={listId + '-input'}>打开(O):</label>
          <div className="xst-run-combo" onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) { setHistoryOpen(false); setHistoryIndex(-1); } }}>
            <input ref={input} id={listId + '-input'} autoFocus autoComplete="off" maxLength={512} role="combobox" aria-expanded={historyOpen} aria-controls={listId} aria-autocomplete="list" aria-activedescendant={historyOpen && historyIndex >= 0 ? listId + '-' + historyIndex : undefined} aria-invalid={!!visibleError} aria-describedby={visibleError ? errorId : undefined} value={command} onChange={event => { setCommand(event.target.value); setHistoryIndex(-1); }} />
            <button type="button" className="xst-combo-arrow" aria-label="显示运行历史" aria-expanded={historyOpen} aria-controls={listId} disabled={!history.length} onClick={() => { setHistoryOpen(!historyOpen); setHistoryIndex(-1); input.current?.focus(); }} />
            {historyOpen && <div id={listId} className="xst-run-history" role="listbox" aria-label="运行历史">{history.map((value, index) => <button type="button" role="option" aria-selected={historyIndex === index} id={listId + '-' + index} key={value} tabIndex={-1} onMouseDown={event => event.preventDefault()} onMouseEnter={() => setHistoryIndex(index)} onClick={() => chooseHistory(value)}>{value}</button>)}</div>}
          </div>
        </div>
        {visibleError && <p id={errorId} role="alert" className="xst-run-error"><XpIcon name="dialog-warning" size={16} />{visibleError}</p>}
        <footer className="xst-actions"><button type="submit" className="xp-button xst-default" disabled={!command.trim()}>确定</button><button type="button" className="xp-button" onClick={onCancel}>取消</button>{onBrowse && <button type="button" className="xp-button" onClick={onBrowse}>浏览(B)…</button>}</footer>
      </form>
    </section>
  </div>;
}

export interface TaskManagerWindow { id: string; title: string; appId: string; mode: string }
export interface TaskManagerProps {
  windows: readonly TaskManagerWindow[];
  onSwitch: (id: string) => void;
  onEndTask: (id: string) => void;
  networkConnected?: boolean;
  ooRunning?: boolean;
}
const TASK_TABS = ['应用程序', '进程', '性能', '联网', '用户'] as const;
const PROCESS_APPS: Record<string, { image: string; memory: number; cpu: number }> = {
  notepad: { image: 'notepad.exe', memory: 3456, cpu: 1 },
  explorer: { image: 'explorer.exe', memory: 9216, cpu: 1 },
  computer: { image: 'explorer.exe', memory: 5120, cpu: 1 },
  'recycle-bin': { image: 'explorer.exe', memory: 4096, cpu: 1 },
  recycle: { image: 'explorer.exe', memory: 4096, cpu: 1 },
  'image-viewer': { image: 'rundll32.exe', memory: 12288, cpu: 2 },
  'sound-recorder': { image: 'sndrec32.exe', memory: 5632, cpu: 2 },
  'media-player': { image: 'wmplayer.exe', memory: 22528, cpu: 3 },
  minesweeper: { image: 'winmine.exe', memory: 3072, cpu: 1 },
  oo: { image: 'QQ.exe', memory: 18432, cpu: 2 },
  'oo-main': { image: 'QQ.exe', memory: 18432, cpu: 2 },
  'oo-login': { image: 'QQ.exe', memory: 18432, cpu: 2 },
  broadband: { image: 'rundll32.exe', memory: 4096, cpu: 0 },
  'network-connections': { image: 'explorer.exe', memory: 5120, cpu: 1 },
  'connection-properties': { image: 'rundll32.exe', memory: 4096, cpu: 0 },
  'control-panel': { image: 'explorer.exe', memory: 6144, cpu: 1 },
  'display-properties': { image: 'rundll32.exe', memory: 4096, cpu: 0 },
  'volume-control': { image: 'sndvol32.exe', memory: 3072, cpu: 0 },
  calculator: { image: 'calc.exe', memory: 2688, cpu: 1 },
  paint: { image: 'mspaint.exe', memory: 6144, cpu: 1 },
  wordpad: { image: 'wordpad.exe', memory: 5120, cpu: 1 },
  cmd: { image: 'cmd.exe', memory: 2048, cpu: 1 },
  'task-manager': { image: 'taskmgr.exe', memory: 4096, cpu: 1 },
  'system-properties': { image: 'rundll32.exe', memory: 4096, cpu: 0 },
  'date-time': { image: 'rundll32.exe', memory: 3072, cpu: 0 },
};
interface GuestProcess { id: string; image: string; pid: number; user: string; cpu: number; memory: number; windowIds?: string[] }
const CORE_PROCESSES: readonly GuestProcess[] = [
  { id: 'system', image: 'System', pid: 4, user: 'SYSTEM', cpu: 0, memory: 236 },
  { id: 'smss', image: 'smss.exe', pid: 536, user: 'SYSTEM', cpu: 0, memory: 420 },
  { id: 'csrss', image: 'csrss.exe', pid: 612, user: 'SYSTEM', cpu: 0, memory: 3328 },
  { id: 'winlogon', image: 'winlogon.exe', pid: 636, user: 'SYSTEM', cpu: 0, memory: 2784 },
  { id: 'services', image: 'services.exe', pid: 680, user: 'SYSTEM', cpu: 0, memory: 3668 },
  { id: 'lsass', image: 'lsass.exe', pid: 692, user: 'SYSTEM', cpu: 0, memory: 1740 },
  { id: 'svchost-system', image: 'svchost.exe', pid: 856, user: 'SYSTEM', cpu: 0, memory: 8920 },
  { id: 'svchost-network', image: 'svchost.exe', pid: 932, user: 'NETWORK SERVICE', cpu: 0, memory: 4352 },
  { id: 'svchost-local', image: 'svchost.exe', pid: 1048, user: 'LOCAL SERVICE', cpu: 0, memory: 3584 },
  { id: 'spoolsv', image: 'spoolsv.exe', pid: 1256, user: 'SYSTEM', cpu: 0, memory: 4072 },
  { id: 'desktop-shell', image: 'explorer.exe', pid: 1460, user: '陈默', cpu: 1, memory: 18944 },
];
function idHash(value: string) { return [...value].reduce((hash, character) => (hash * 31 + character.charCodeAt(0)) >>> 0, 0); }
function guestProcessList(windows: readonly TaskManagerWindow[], ooRunning: boolean): GuestProcess[] {
  const processes = CORE_PROCESSES.map(item => ({ ...item }));
  const byFamily = new Map<string, GuestProcess>([['explorer.exe', processes[processes.length - 1]]]);
  const usedPids = new Set(processes.map(item => item.pid));
  for (const item of windows) {
    const profile = PROCESS_APPS[item.appId] ?? { image: 'rundll32.exe', memory: 4096, cpu: 1 };
    // XP's desktop/folders and OO's panel/conversations share their owning process.
    const shared = ['explorer.exe', 'QQ.exe', 'taskmgr.exe', 'wmplayer.exe'].includes(profile.image);
    const family = shared ? profile.image : item.id;
    const existing = byFamily.get(family);
    const cpu = item.mode === 'minimized' ? 0 : profile.cpu;
    if (existing) {
      existing.memory += Math.floor(profile.memory * .15);
      existing.cpu = Math.max(existing.cpu, cpu);
      if (family !== 'explorer.exe') existing.windowIds?.push(item.id);
      continue;
    }
    let pid = 1600 + (idHash(family) % 500) * 4;
    while (usedPids.has(pid)) pid += 4;
    usedPids.add(pid);
    const next: GuestProcess = { id: 'process-' + family, image: profile.image, pid, user: '陈默', cpu, memory: profile.memory + (idHash(item.id) % 9) * 64, windowIds: [item.id] };
    byFamily.set(family, next); processes.push(next);
  }
  if (ooRunning || byFamily.has('QQ.exe')) {
    const oo = byFamily.get('QQ.exe');
    if (oo) oo.windowIds = ['oo-process'];
    else processes.push({ id: 'process-OO.exe', image: 'QQ.exe', pid: 3648, user: '陈默', cpu: 0, memory: 18432, windowIds: ['oo-process'] });
  }
  if (!windows.some(item => item.appId === 'task-manager')) processes.push({ id: 'taskmgr', image: 'taskmgr.exe', pid: 1580, user: '陈默', cpu: 1, memory: 4096 });
  return processes;
}
function usageSamples(value: number, seed: number, length = 54) {
  return Array.from({ length }, (_, index) => Math.max(0, Math.min(100, value + (value ? ((seed + index * 7) % 11) - 5 : 0))));
}
function UsageGraph({ values, label, color = '#00f600', max = 100 }: { values: readonly number[]; label: string; color?: string; max?: number }) {
  const points = values.map((value, index) => `${index / Math.max(1, values.length - 1) * 240},${80 - Math.min(1, Math.max(0, value / max)) * 78}`).join(' ');
  return <svg className="xst-usage-graph" viewBox="0 0 240 82" preserveAspectRatio="none" role="img" aria-label={label}><defs><pattern id={'grid-' + color.replace('#', '')} width="12" height="10" patternUnits="userSpaceOnUse"><path d="M12 0H0V10" fill="none" stroke="#095009" strokeWidth=".6" /></pattern></defs><rect width="240" height="82" fill="#000" /><rect width="240" height="82" fill={'url(#grid-' + color.replace('#', '') + ')'} /><polyline points={points} fill="none" stroke={color} strokeWidth="1.2" vectorEffect="non-scaling-stroke" /></svg>;
}
function TabStrip({ labels, current, onChange, prefix }: { labels: readonly string[]; current: number; onChange: (index: number) => void; prefix: string }) {
  function choose(index: number, focus: boolean) {
    onChange(index);
    if (focus) document.getElementById(prefix + '-tab-' + index)?.focus();
  }
  return <div className="xst-tabs" role="tablist" aria-label="属性页">{labels.map((label, index) => <button type="button" role="tab" id={prefix + '-tab-' + index} aria-selected={current === index} aria-controls={prefix + '-panel-' + index} tabIndex={current === index ? 0 : -1} key={label} onClick={() => choose(index, false)} onKeyDown={event => {
    let next = index;
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') next = (index + (event.key === 'ArrowRight' ? 1 : -1) + labels.length) % labels.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = labels.length - 1;
    else return;
    event.preventDefault(); event.stopPropagation(); choose(next, true);
  }}>{label}</button>)}</div>;
}
function ctrlTab(event: KeyboardEvent<HTMLElement>, current: number, count: number, change: (index: number) => void, prefix: string) {
  if (!event.ctrlKey || event.key !== 'Tab') return;
  event.preventDefault(); event.stopPropagation();
  const index = (current + (event.shiftKey ? -1 : 1) + count) % count;
  change(index); document.getElementById(prefix + '-tab-' + index)?.focus();
}

/** Guest resources are a deterministic model of these windows, never host telemetry. */
export function TaskManager({ windows, onSwitch, onEndTask, networkConnected = false, ooRunning = false }: TaskManagerProps) {
  const prefix = useId();
  const [tab, setTab] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [selectedProcess, setSelectedProcess] = useState<string | null>(null);
  const [allUsers, setAllUsers] = useState(true);
  const [sort, setSort] = useState<{ column: 'image' | 'pid' | 'user' | 'cpu' | 'memory'; descending: boolean }>({ column: 'image', descending: false });
  const liveWindows = windows.filter(item => item.mode !== 'closed');
  const apps = liveWindows.filter(item => item.appId !== 'oo-main' && item.appId !== 'task-manager');
  const active = apps.find(item => item.id === selected);
  const guestProcesses = guestProcessList(liveWindows, ooRunning);
  const cpu = Math.min(42, guestProcesses.reduce((sum, item) => sum + item.cpu, 0));
  const commitKb = 65536 + guestProcesses.reduce((sum, item) => sum + item.memory, 0);
  const physicalKb = 512 * 1024;
  const usedKb = Math.min(physicalKb - 16384, commitKb);
  const processes = [{ id: 'idle', image: 'System Idle Process', pid: 0, user: 'SYSTEM', cpu: 100 - cpu, memory: 28 }, ...guestProcesses].filter(item => allUsers || item.user === '陈默').sort((left, right) => {
    const a = left[sort.column], b = right[sort.column];
    return (typeof a === 'number' && typeof b === 'number' ? a - b : String(a).localeCompare(String(b))) * (sort.descending ? -1 : 1);
  });
  const process = processes.find(item => item.id === selectedProcess);
  const sampleSeed = apps.reduce((seed, item) => seed + idHash(item.id), 3);
  const cpuHistory = usageSamples(cpu, sampleSeed);
  const memoryHistory = usageSamples(usedKb / physicalKb * 100, sampleSeed % 7).map(value => value / 100 * physicalKb);
  const countText = (value: number) => Math.round(value).toLocaleString('en-US');
  function sortBy(column: typeof sort.column) { setSort(previous => ({ column, descending: previous.column === column ? !previous.descending : column === 'memory' || column === 'cpu' })); }
  function listKey(event: KeyboardEvent<HTMLElement>, rows: readonly { id: string }[], id: string | null, select: (id: string) => void, action: () => void) {
    if ((event.target as HTMLElement).closest('input')) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp' || event.key === 'Home' || event.key === 'End') {
      event.preventDefault(); event.stopPropagation();
      const current = rows.findIndex(item => item.id === id);
      const index = event.key === 'Home' ? 0 : event.key === 'End' ? rows.length - 1 : Math.max(0, Math.min(rows.length - 1, current + (event.key === 'ArrowDown' ? 1 : -1)));
      const next = rows[index];
      if (next) { select(next.id); document.getElementById(prefix + '-row-' + next.id)?.scrollIntoView({ block: 'nearest' }); }
    } else if (event.key === 'Enter' && id) { event.preventDefault(); event.stopPropagation(); action(); }
  }
  const endSelected = () => { if (tab === 0 && active) onEndTask(active.id); else if (tab === 1 && process?.windowIds?.length) for (const id of process.windowIds) onEndTask(id); };
  return <div className="xst-tool xst-task-manager" onKeyDown={event => {
    ctrlTab(event, tab, TASK_TABS.length, setTab, prefix);
    if (event.key === 'Delete' || (event.altKey && event.key.toLowerCase() === 'e')) { if (tab < 2) { event.preventDefault(); event.stopPropagation(); endSelected(); } }
  }}>
    <TabStrip labels={TASK_TABS} current={tab} onChange={setTab} prefix={prefix} />
    <section className="xst-tab-panel xst-task-panel" role="tabpanel" id={prefix + '-panel-' + tab} aria-labelledby={prefix + '-tab-' + tab}>
      {tab === 0 && <><div className="xst-list-frame" tabIndex={0} role="listbox" aria-label="正在运行的应用程序" aria-activedescendant={active ? prefix + '-row-' + active.id : undefined} onKeyDown={event => listKey(event, apps, selected, setSelected, () => active && onSwitch(active.id))}>
        <div className="xst-app-columns" aria-hidden="true"><span>任务</span><span>状态</span></div>
        {apps.map(item => <div role="option" aria-selected={active?.id === item.id} id={prefix + '-row-' + item.id} key={item.id} className={'xst-app-row' + (active?.id === item.id ? ' selected' : '')} onClick={event => { setSelected(item.id); (event.currentTarget.parentElement as HTMLElement)?.focus(); }} onDoubleClick={() => onSwitch(item.id)}><span><XpIcon name={taskIcon(item.appId)} size={16} />{item.title}</span><span>正在运行</span></div>)}
        {!apps.length && <p className="xst-empty-list">没有正在运行的应用程序。</p>}
      </div><div className="xst-task-actions"><button className="xp-button" disabled={!active} onClick={endSelected}>结束任务(E)</button><button className="xp-button" disabled={!active} onClick={() => active && onSwitch(active.id)}>切换至(S)</button></div></>}
      {tab === 1 && <><div className="xst-list-frame xst-process-list" tabIndex={0} role="listbox" aria-label="正在运行的进程" aria-activedescendant={process ? prefix + '-row-' + process.id : undefined} onKeyDown={event => listKey(event, processes, selectedProcess, setSelectedProcess, endSelected)}>
        <div className="xst-process-columns" aria-hidden="true">{(['image', 'pid', 'user', 'cpu', 'memory'] as const).map((column, index) => <button type="button" tabIndex={-1} key={column} onClick={() => sortBy(column)}>{['映像名称', 'PID', '用户名', 'CPU', '内存使用'][index]}{sort.column === column && (sort.descending ? ' ▾' : ' ▴')}</button>)}</div>
        {processes.map(item => <div role="option" aria-selected={process?.id === item.id} id={prefix + '-row-' + item.id} key={item.id} className={'xst-process-row' + (process?.id === item.id ? ' selected' : '')} onClick={event => { setSelectedProcess(item.id); event.currentTarget.parentElement?.focus(); }}><span>{item.image}</span><span>{item.pid}</span><span>{item.user}</span><span>{String(item.cpu).padStart(2, '0')}</span><span>{countText(item.memory)} K</span></div>)}
      </div><div className="xst-task-actions xst-process-actions"><label><input type="checkbox" checked={allUsers} onChange={event => setAllUsers(event.target.checked)} />显示所有用户的进程(U)</label><button className="xp-button" disabled={!process?.windowIds?.length} onClick={endSelected}>结束进程(E)</button></div></>}
      {tab === 2 && <div className="xst-performance"><div className="xst-graph-row"><fieldset className="xst-meter"><legend>CPU 使用</legend><div className="xst-meter-screen"><span className="xst-meter-bars" style={{ height: Math.max(4, cpu) + '%' }} /><b>{cpu}%</b></div></fieldset><fieldset className="xst-history"><legend>CPU 使用记录</legend><UsageGraph values={cpuHistory} label={`CPU 使用记录，当前 ${cpu}%`} /></fieldset></div><div className="xst-graph-row"><fieldset className="xst-meter"><legend>页面文件使用</legend><div className="xst-meter-screen"><span className="xst-meter-bars memory" style={{ height: usedKb / physicalKb * 100 + '%' }} /><b>{Math.round(usedKb / 1024)} MB</b></div></fieldset><fieldset className="xst-history"><legend>页面文件使用记录</legend><UsageGraph values={memoryHistory} max={physicalKb} label={`页面文件使用记录，当前 ${Math.round(usedKb / 1024)} MB`} color="#ffff00" /></fieldset></div><div className="xst-performance-stats"><fieldset><legend>总数</legend><Stat label="句柄" value={countText(3400 + apps.length * 124)} /><Stat label="线程数" value={countText(216 + apps.length * 7)} /><Stat label="进程数" value={String(guestProcesses.length + 1)} /></fieldset><fieldset><legend>物理内存 (K)</legend><Stat label="总数" value={countText(physicalKb)} /><Stat label="可用数" value={countText(physicalKb - usedKb)} /><Stat label="系统缓存" value={countText(Math.floor((physicalKb - usedKb) * .34))} /></fieldset><fieldset><legend>认可用量 (K)</legend><Stat label="总数" value={countText(usedKb)} /><Stat label="限制" value="1,280,000" /><Stat label="峰值" value={countText(usedKb)} /></fieldset><fieldset><legend>核心内存 (K)</legend><Stat label="总数" value="31,488" /><Stat label="分页数" value="22,208" /><Stat label="未分页" value="9,280" /></fieldset></div></div>}
      {tab === 3 && <div className="xst-networking"><fieldset><legend>{networkConnected ? '宽带连接' : '本地连接'}</legend><UsageGraph values={Array.from({ length: 54 }, () => 0)} label={networkConnected ? '宽带连接网络使用率 0%，已连接 100 Mbps' : '本地连接网络使用率 0%，网络电缆被拔出'} color="#00f600" /><div className="xst-network-scale"><span>0%</span><span>100%</span></div></fieldset><div className="xst-list-frame"><table className="xst-network-table"><thead><tr><th>适配器名称</th><th>网络使用率</th><th>连接速度</th><th>状态</th></tr></thead><tbody><tr><td>本地连接</td><td>0%</td><td>{networkConnected ? '100 Mbps' : '—'}</td><td>{networkConnected ? '已连接' : '网络电缆被拔出'}</td></tr>{networkConnected && <tr><td>宽带连接</td><td>0%</td><td>100 Mbps</td><td>已连接</td></tr>}</tbody></table></div></div>}
      {tab === 4 && <div className="xst-list-frame"><table className="xst-users-table"><thead><tr><th>用户</th><th>ID</th><th>状态</th><th>客户端名</th><th>会话</th></tr></thead><tbody><tr><td><span className="xst-user-cell"><XpIcon name="computer" size={16} />陈默</span></td><td>0</td><td>运行中</td><td></td><td>Console</td></tr></tbody></table></div>}
    </section>
    <footer className="xst-task-status"><span>进程数: {guestProcesses.length + 1}</span><span>CPU 使用: {cpu}%</span><span>认可用量: {Math.round(usedKb / 1024)}M / 1250M</span></footer>
  </div>;
}
function taskIcon(appId: string): XpIconName {
  if (appId === 'task-manager') return 'task-manager';
  if (appId === 'system-properties') return 'computer';
  if (appId === 'oo' || appId === 'oo-login' || appId === 'oo-main') return 'oo';
  if (appId === 'network-connections' || appId === 'broadband' || appId === 'connection-properties') return 'network';
  if (appId === 'control-panel') return 'control-panel';
  if (appId === 'calculator' || appId === 'paint' || appId === 'wordpad') return appId;
  return iconForApp(appId);
}
function Stat({ label, value }: { label: string; value: ReactNode }) { return <div className="xst-stat"><span>{label}</span><span>{value}</span></div>; }

export function SystemProperties({ onClose }: { onClose?: () => void } = {}) {
  const prefix = useId();
  return <div className="xst-tool xst-system-properties" onKeyDown={event => { if (onClose && (event.key === 'Escape' || event.key === 'Enter')) { event.preventDefault(); event.stopPropagation(); onClose(); } }}>
    <TabStrip labels={['常规']} current={0} onChange={() => undefined} prefix={prefix} />
    <section className="xst-tab-panel xst-system-general" role="tabpanel" id={prefix + '-panel-0'} aria-labelledby={prefix + '-tab-0'}>
      <div className="xst-system-art" aria-hidden="true"><img className="xst-system-logo" src={new URL('assets/themes/xp/system-original/system-properties.png', document.baseURI).toString()} width={118} height={113} alt="" draggable={false} /></div>
      <div className="xst-system-information"><section><h3>系统:</h3><p>Microsoft Windows XP<br />Professional<br />版本 2002<br />Service Pack 3</p></section><section><h3>注册到:</h3><p>陈默</p></section><section><h3>计算机:</h3><p>Intel<sup>®</sup><br />Pentium<sup>®</sup> 4 CPU<br />512 MB 的内存</p></section></div>
    </section>
    {onClose && <footer className="xst-actions"><button autoFocus className="xp-button xst-default" onClick={onClose}>确定</button></footer>}
  </div>;
}

export interface DateTimePropertiesProps {
  storyTimeMs: number;
  onApply?: (date: Date) => void;
  onClose?: () => void;
}
interface DateParts { year: number; month: number; day: number; hour: number; minute: number; second: number }
const XP_ZONE_OFFSET_MS = 8 * 60 * 60 * 1000;
const XP_ZONE_LABEL = '(GMT+08:00) 北京，重庆，香港特别行政区，乌鲁木齐';
function dateParts(timeMs: number): DateParts {
  const date = new Date((Number.isFinite(timeMs) ? timeMs : Date.UTC(2008, 5, 6, 14, 30)) + XP_ZONE_OFFSET_MS);
  return { year: date.getUTCFullYear(), month: date.getUTCMonth(), day: date.getUTCDate(), hour: date.getUTCHours(), minute: date.getUTCMinutes(), second: date.getUTCSeconds() };
}
function daysInMonth(year: number, month: number) { return new Date(Date.UTC(year, month + 1, 0)).getUTCDate(); }
function asDate(parts: DateParts) { return new Date(Date.UTC(parts.year, parts.month, parts.day, parts.hour, parts.minute, parts.second) - XP_ZONE_OFFSET_MS); }
function AnalogClock({ hour, minute, second }: Pick<DateParts, 'hour' | 'minute' | 'second'>) {
  // ClockWndMain draws the face and hands with GDI; it has no bitmap resource.
  // Keep the native square hour marks, recessed minute dots and teal hands.
  const center = 65.5, radius = 59;
  const point = (angle: number, length: number) => ({ x: center + Math.sin(angle * Math.PI / 180) * length, y: center - Math.cos(angle * Math.PI / 180) * length });
  const hand = (angle: number, length: number) => {
    const tip = point(angle, length), left = point(angle - 90, 3), tail = point(angle + 180, 4), right = point(angle + 90, 3);
    return `${tip.x},${tip.y} ${left.x},${left.y} ${tail.x},${tail.y} ${right.x},${right.y}`;
  };
  const minutes = minute + second / 60;
  const secondTip = point(second * 6, radius * .72);
  const hands = [
    { name: 'hour', points: hand((hour % 12 + minutes / 60) * 30, radius * .6) },
    { name: 'minute', points: hand(minutes * 6, radius * .78) },
  ];
  return <svg className="xst-clock" viewBox="0 0 132 132" role="img" aria-label={`${hour}时${minute}分${second}秒`}>
    {Array.from({ length: 60 }, (_, index) => {
      const mark = point(index * 6, radius), x = Math.round(mark.x), y = Math.round(mark.y);
      return index % 5 === 0 ? <g key={index} className="xst-clock-hour-mark" shapeRendering="crispEdges"><rect x={x - 2} y={y - 2} width="4" height="4" fill="#000" /><path d={`M${x - 2} ${y - 2}h3v1h-2v3h-1Z`} fill="#0ff" /><rect x={x - 1} y={y - 1} width="2" height="2" fill="#008080" /></g> : <g key={index} className="xst-clock-minute-mark" shapeRendering="crispEdges"><path d={`M${x - 1} ${y - 1}h2v1h-1v1h-1Z`} fill="#aca899" /><path d={`M${x + 1} ${y}h1v2h-2v-1h1Z`} fill="#fff" /></g>;
    })}
    {hands.map(item => <g key={item.name} className={'xst-clock-' + item.name}><polygon points={item.points} fill="#aca899" transform="translate(2 2)" /><polygon points={item.points} fill="#fff" transform="translate(-1 -1)" /><polygon points={item.points} fill="#008080" /></g>)}
    <line className="xst-clock-second" x1={center} y1={center} x2={secondTip.x} y2={secondTip.y} stroke="#000" strokeWidth="1" />
  </svg>;
}
function ZoneMap() {
  return <img className="xst-zone-map" src={new URL('assets/themes/xp/system-original/time-zone-map.png', document.baseURI).toString()} width={356} height={184} alt="" aria-hidden="true" draggable={false} />;
}

/** Reads the supplied game/display clock in UTC+8, independently of the host's locale. */
export function DateTimeProperties({ storyTimeMs, onApply, onClose }: DateTimePropertiesProps) {
  const prefix = useId();
  const [tab, setTab] = useState(0);
  const [draft, setDraft] = useState<DateParts | null>(null);
  const [page, setPage] = useState<{ year: number; month: number } | null>(null);
  const actual = dateParts(storyTimeMs);
  const date = draft ?? actual;
  const calendar = page ?? { year: date.year, month: date.month };
  const firstWeekday = new Date(Date.UTC(calendar.year, calendar.month, 1)).getUTCDay();
  const dayCount = daysInMonth(calendar.year, calendar.month);
  const cells = Array.from({ length: 42 }, (_, index) => { const day = index - firstWeekday + 1; return day >= 1 && day <= dayCount ? day : null; });
  const years = useMemo(() => Array.from({ length: 130 }, (_, index) => 1970 + index), []);
  const pad = (value: number) => String(value).padStart(2, '0');
  function moveMonth(delta: number) {
    const value = new Date(Date.UTC(calendar.year, calendar.month + delta, 1));
    if (value.getUTCFullYear() < 1970 || value.getUTCFullYear() > 2099) return;
    setPage({ year: value.getUTCFullYear(), month: value.getUTCMonth() });
  }
  function editTime(field: 'hour' | 'minute' | 'second', value: string) {
    if (!value.trim() || !Number.isFinite(Number(value))) return;
    setDraft({ ...date, [field]: Math.max(0, Math.min(field === 'hour' ? 23 : 59, Math.trunc(Number(value)))) });
  }
  function apply(close: boolean) { if (onApply && draft) { onApply(asDate(draft)); setDraft(null); } if (close) onClose?.(); }
  function dayKey(event: KeyboardEvent<HTMLButtonElement>, day: number) {
    if (!onApply) return;
    const delta = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : event.key === 'ArrowUp' ? -7 : event.key === 'ArrowDown' ? 7 : 0;
    if (!delta) return;
    event.preventDefault(); event.stopPropagation();
    const next = new Date(Date.UTC(calendar.year, calendar.month, day + delta));
    if (next.getUTCFullYear() < 1970 || next.getUTCFullYear() > 2099) return;
    const year = next.getUTCFullYear(), month = next.getUTCMonth(), nextDay = next.getUTCDate();
    setPage({ year, month }); setDraft({ ...date, year, month, day: nextDay });
    requestAnimationFrame(() => document.getElementById(prefix + '-day-' + nextDay)?.focus());
  }
  return <div className="xst-tool xst-date-time" onKeyDown={event => {
    ctrlTab(event, tab, 2, setTab, prefix);
    if (event.key === 'Escape' && onClose) { event.preventDefault(); event.stopPropagation(); onClose(); }
  }}>
    <TabStrip labels={['日期和时间', '时区']} current={tab} onChange={setTab} prefix={prefix} />
    <section className="xst-tab-panel xst-date-panel" role="tabpanel" id={prefix + '-panel-' + tab} aria-labelledby={prefix + '-tab-' + tab}>
      {tab === 0 ? <><div className="xst-date-columns"><fieldset className="xst-calendar-field"><legend>日期(D)</legend><div className="xst-calendar-controls"><select aria-label="查看月份" value={calendar.month} onChange={event => setPage({ ...calendar, month: Number(event.target.value) })}>{Array.from({ length: 12 }, (_, month) => <option value={month} key={month}>{month + 1}月</option>)}</select><select aria-label="查看年份" value={calendar.year} onChange={event => setPage({ ...calendar, year: Number(event.target.value) })}>{years.map(year => <option key={year}>{year}</option>)}</select></div><div className="xst-calendar"><div className="xst-weekdays">{['日', '一', '二', '三', '四', '五', '六'].map(day => <span key={day}>{day}</span>)}</div><div className="xst-days" role="group" aria-label={`${calendar.year}年${calendar.month + 1}月日历`}>{cells.map((day, index) => {
        const selected = day === date.day && calendar.month === date.month && calendar.year === date.year;
        const today = day === actual.day && calendar.month === actual.month && calendar.year === actual.year;
        return day === null ? <span key={index} /> : onApply ? <button type="button" id={prefix + '-day-' + day} key={index} className={(selected ? ' selected' : '') + (today ? ' today' : '')} aria-label={`${calendar.year}年${calendar.month + 1}月${day}日`} aria-pressed={selected} onClick={() => setDraft({ ...date, year: calendar.year, month: calendar.month, day })} onKeyDown={event => dayKey(event, day)}>{day}</button> : <span key={index} className={(selected ? ' selected' : '') + (today ? ' today' : '')} aria-current={today ? 'date' : undefined}>{day}</span>;
      })}</div></div><div className="xst-calendar-nav"><button type="button" aria-label="上个月" disabled={calendar.year === 1970 && calendar.month === 0} onClick={() => moveMonth(-1)}>◂</button><button type="button" onClick={() => setPage(null)}>今天: {actual.month + 1}/{actual.day}</button><button type="button" aria-label="下个月" disabled={calendar.year === 2099 && calendar.month === 11} onClick={() => moveMonth(1)}>▸</button></div></fieldset><fieldset className="xst-time-field"><legend>时间(T)</legend><AnalogClock hour={date.hour} minute={date.minute} second={date.second} />{onApply ? <div className="xst-time-inputs">{(['hour', 'minute', 'second'] as const).map((part, index) => <span key={part}><input type="number" min={0} max={part === 'hour' ? 23 : 59} aria-label={['小时', '分钟', '秒'][index]} value={pad(date[part])} onChange={event => editTime(part, event.target.value)} />{index < 2 && <b>:</b>}</span>)}</div> : <output className="xst-time-readout" aria-label="当前时间">{pad(date.hour)}:{pad(date.minute)}:{pad(date.second)}</output>}</fieldset></div><p className="xst-current-zone">当前时区: 中国标准时间</p></> : <div className="xst-time-zone"><p>{XP_ZONE_LABEL}</p><ZoneMap /><div className="xst-zone-caption"><span>中国标准时间</span><span>GMT +08:00</span></div><p className="xst-zone-note">此时区不实行夏时制。</p></div>}
    </section>
    {(onClose || onApply) && <footer className="xst-actions"><button className="xp-button xst-default" onClick={() => apply(true)}>确定</button>{onApply && onClose && <button className="xp-button" onClick={onClose}>取消</button>}{onApply && <button className="xp-button" disabled={!draft} onClick={() => apply(false)}>应用(A)</button>}</footer>}
  </div>;
}
