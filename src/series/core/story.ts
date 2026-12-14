import type { Actor, AppSpec, Box, Chapter, Effect, Entry, Episode, Era, Facts, Notice, Sound, StoryState, Thread, WindowState } from './types';

export const dimensions = (era: Era) => era === 'xp' ? {width:1024, height:768} : {width:1280, height:800};
const fixedTime = '2008-06-09T03:11:00+08:00';
const dawn = ['02:38','03:08','03:11','09:27'].map(time=>Date.parse(`2008-06-09T${time}:00+08:00`));
export function localStamp(ms:number){return new Date(ms+8*3600000).toISOString().slice(0,19)+'+08:00';}
/** The clock on the taskbar and the timestamps in the archive share a time
 * zone. Waiting to confirm a scene can never move the clock past its cut. */
export function storyStamp(state: Pick<StoryState,'at'|'elapsed'|'chapter'>) {
  const start=Date.parse(state.at);
  if(!Number.isFinite(start))return state.at;
  const cut=state.chapter===2?dawn.find(t=>t>start):undefined;
  return localStamp(Math.min(start+Math.max(0,state.elapsed),cut===undefined?Infinity:cut-1));
}
const many = <T,>(value?: T | T[]): T[] => value === undefined ? [] : Array.isArray(value) ? value : [value];
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(n, min));

export function emptyStory(run: string, facts: Facts = {}, events: Entry[] = []): StoryState {
  return { schema:1, run, revision:0, chapter:2, at:'2008-06-09T01:26:00+08:00', elapsed:0,
    facts, events, volume:{ id:'USB-20080609-80G', label:'照片', connected:false, files:[], anchor:'none' },
    online:true, windows:[], threads:{}, queue:[], captions:false, gentle:false, muted:false, volumeLevel:.8 };
}

export function defaultGeometry(era: Era, count: number, box: Partial<Box> = {}): Box {
  const screen = dimensions(era), height = screen.height - (era === 'xp' ? 30 : era === 'win11' ? 48 : 40);
  const w = clamp(box.width ?? (era === 'xp' ? 620 : 820), 160, screen.width);
  const h = clamp(box.height ?? (era === 'xp' ? 462 : 570), 80, height);
  const shift = (count % 5) * 24;
  return { x:clamp(box.x ?? Math.floor((screen.width-w)*.42)+shift, 0, screen.width-w),
    y:clamp(box.y ?? Math.floor((height-h)*.34)+shift, 0, height-h), width:w, height:h };
}
export function activeWindow(windows: WindowState[]) {
  return [...windows].reverse().find(w => !w.minimized)?.id;
}
export function place(state: StoryState, id: string, patch: Partial<WindowState>, focus = false): StoryState {
  const win = state.windows.find(w => w.id === id);
  if (!win) return state;
  const next = {...win, ...patch, id};
  if ((!focus || state.windows.at(-1) === win) && Object.keys(patch).every(key => win[key as keyof WindowState] === next[key as keyof WindowState])) return state;
  return { ...state, revision:state.revision+1, windows:focus ? [...state.windows.filter(w=>w!==win), next] : state.windows.map(w=>w===win ? next : w) };
}

export type Environment = { era: Era; apps: (s: StoryState) => AppSpec[]; play?: (name: Sound) => void };
function journal(state: StoryState, actor: Actor, type: string, detail: string, target?: string) {
  const seq = Math.max(state.events.at(-1)?.seq ?? 0, Number(state.facts['system.lastClearedSeq'] ?? 0)) + 1;
  state.events = [...state.events, {seq, chapter:state.chapter, at:storyStamp(state), actor, type, detail, ...(target ? {target} : {})}];
}

function acceptCommit(s: StoryState, key: Effect['commit']) {
  switch (key) {
    case 'transfer': return s.chapter === 2 && s.volume.anchor === 'none' && s.volume.connected;
    case 'migration': return s.chapter === 7 && s.volume.anchor === 'disk';
    case 'clean': case 'restore': return s.chapter === 9 && s.volume.anchor === 'old' && !s.ending
      && s.facts['c9.confirming']===key && ['originalOpened','reflectionSeen','questionRead','memoryRead','identitySaved','returnRead'].every(k=>s.facts[`c9.${k}`]===true);
    default: return true;
  }
}
function commit(s: StoryState, key: NonNullable<Effect['commit']>) {
  if (key === 'transfer') {
    s.at = fixedTime;
    s.elapsed = 0;
    s.volume = {...s.volume, anchor:'disk'};
    journal(s,'anomaly','xp.transfer','03:11　写入中断。物理内存转储完成。', s.volume.id);
  } else if (key === 'migration') {
    s.volume = {...s.volume, anchor:'old', connected:false};
    journal(s,'anomaly','volume.migration',`Windows 更新重启。E:\\（${s.volume.label}）无介质，0 B。未完成的用户会话移至 C:\\Windows.old，保留区 42.8 GB。`, 'C:\\Windows.old');
  } else {
    s.volume = {...s.volume, anchor:key === 'clean' ? 'gone' : 'restored', connected:false};
    s.ending = key;
    journal(s,'player','recovery.'+key,key === 'clean' ? '确认永久清理' : '确认恢复', 'C:\\Windows.old');
  }
}
function valid(s: StoryState, e: Effect) {
  if (e.ifOnline !== undefined && e.ifOnline !== s.online) return false;
  if (e.ifConnected !== undefined && e.ifConnected !== s.volume.connected) return false;
  if (e.ifOpen && !s.windows.some(w=>w.id===e.ifOpen)) return false;
  if (e.ifFact && s.facts[e.ifFact.key] !== e.ifFact.is) return false;
  return acceptCommit(s,e.commit);
}
function updateThread(s: StoryState, id: string, update: (t: Thread) => Thread) {
  s.threads = {...s.threads, [id]:update(s.threads[id] ?? {messages:[],draft:'',unread:0})};
}
function appendMessage(s: StoryState, m: Notice, actor: Actor) {
  const id = m.id ?? `${s.chapter}-${s.revision}-${m.thread}-${s.threads[m.thread]?.messages.length ?? 0}`;
  if (s.threads[m.thread]?.messages.some(row => row.id === id)) return;
  const outgoing = m.from === '陈默' || m.from === '我';
  const writer = outgoing ? actor : actor === 'anomaly' ? actor : 'system';
  updateThread(s,m.thread,t=>({...t, unread:t.unread+Number(!outgoing), messages:[...t.messages,
    { id, from:m.from, actor:writer, text:m.text, at:m.at??storyStamp(s), ...(m.photo ? {photo:m.photo} : {}) }]}));
  journal(s,writer,outgoing ? 'message.sent' : 'message.received',m.text,m.thread);
}
function canFinish(s: StoryState) {
  return s.chapter === 9 ? !!s.ending : s.chapter >= 7 ? s.volume.anchor === 'old' : s.volume.anchor === 'disk';
}

/** Apply one indivisible action. Guards are evaluated against the world before
 * execution. Opening a file uses the new world, so conditional apps can appear
 * in the same update as their new backing file. */
export function applyEffect(prev: StoryState, e: Effect, env: Environment, origin: Actor = 'player'): StoryState {
  if (prev.finished || !valid(prev,e)) return prev;
  const actor = e.actor ?? origin;
  if ((e.commit === 'clean' || e.commit === 'restore') && (origin !== 'player' || actor !== 'player')) return prev;
  const s = {...prev, revision:prev.revision+1};
  if (e.at) { s.at = e.at; s.elapsed = 0; }
  if(e.noEarlierThan && Date.parse(e.noEarlierThan)>Date.parse(storyStamp(s))) { s.at=e.noEarlierThan; s.elapsed=0; }
  if (e.set) s.facts = {...s.facts, ...e.set};
  if (e.online !== undefined) s.online = e.online;
  if (e.volume) {
    const {label,files,connected} = e.volume;
    const available = ['none','disk'].includes(s.volume.anchor);
    s.volume = {...s.volume, label:available && label?.trim() ? label.trim() : s.volume.label,
      files:available && files ? [...new Set(files)] : s.volume.files,
      connected:available && (connected ?? s.volume.connected)};
  }
  if (e.commit) commit(s,e.commit);
  if (e.clearLog) {
    s.facts = {...s.facts,'system.lastClearedSeq':s.events.at(-1)?.seq ?? s.facts['system.lastClearedSeq'] ?? 0,'system.logCleared':true};
    s.events = [];
  }
  if (e.log) journal(s,actor,e.log,e.detail ?? '',e.target);
  if (e.draft) { const {thread,text} = e.draft; updateThread(s,thread,t=>({...t,draft:text})); }
  for (const m of many(e.message)) appendMessage(s,m,actor);
  if (e.read) updateThread(s,e.read,t=>({...t,unread:0}));
  const closing = many(e.close);
  if (e.resetWindows) s.windows = [];
  else if (closing.length) s.windows = s.windows.filter(w=>!closing.includes(w.id));
  for (const id of many(e.open)) {
    const existing = s.windows.find(w=>w.id===id);
    const spec = existing ? undefined : env.apps(s).find(a=>a.id===id);
    if (!existing && !spec) continue;
    const box = existing || {...defaultGeometry(env.era,s.windows.length,spec?.box),id,maximized:false};
    s.windows = [...s.windows.filter(w=>w.id!==id),{...box,minimized:false}];
  }
  if (e.focus) s.windows = place(s,e.focus,{minimized:false},true).windows;
  const replacements = new Set([...(e.cancel ?? []), ...(e.schedule ?? []).map(item=>item.id)]);
  const retained = e.clearTimers ? [] : s.queue.filter(({id,effect})=>!replacements.has(id)
    && !(effect.ifOpen && (e.resetWindows || closing.includes(effect.ifOpen))));
  // Do not remove an offline reminder meant for later. Cancel only work that
  // was actually in flight on the connection which was just severed.
  s.queue = [...retained, ...(e.schedule ?? [])].filter(({effect,remaining})=>Number.isFinite(remaining)
    && !(effect.ifConnected && !s.volume.connected && prev.volume.connected)
    && !(effect.ifOnline && !s.online && prev.online));
  if (e.complete && canFinish(s)) {
    s.finished = true; s.queue = [];
    journal(s,'system','chapter.complete','本次会话结束');
  }
  if (e.sound) env.play?.(e.sound);
  return s;
}

/** Clock steps subtract the exact elapsed time. Chained timers use the time of
 * their parent, even across a late animation frame or a restored session. */
export function advanceClock(input: StoryState, ms: number, env: Environment): StoryState {
  if (input.finished || ms < 0 || !Number.isFinite(ms)) return input;
  let s = input, left = ms;
  for (let i=0; i<1000; i++) {
    const due = Math.max(0, Math.min(...s.queue.map(t=>t.remaining)));
    const delta = Math.min(due,left);
    if (delta > 0) s = {...s,elapsed:s.elapsed+delta,queue:s.queue.map(t=>({...t,remaining:t.remaining-delta}))};
    left -= delta;
    const next = s.queue.find(t=>t.remaining<=0);
    if (!next) return s;
    s = {...s,queue:s.queue.filter(t=>t!==next),revision:s.revision+1};
    s = applyEffect(s,next.effect,env,'system');
    if (s.finished) return s;
  }
  throw Error('定时事件循环未能结束');
}

export function enterEpisode(previous: StoryState, episode: Episode, env: Environment): StoryState {
  if (previous.ending || (previous.revision > 0 && (!previous.finished || episode.chapter !== previous.chapter+1))) return previous;
  if (previous.revision === 0 && episode.chapter !== 2) return previous;
  const last=previous.events.at(-1)?.at;
  const at=last&&Date.parse(last)>Date.parse(episode.at)?localStamp(Date.parse(last)):episode.at;
  const s: StoryState = {...previous, chapter:episode.chapter, at, elapsed:0, finished:false, windows:[], queue:[],
    volume:{...previous.volume,connected:false}, online:true};
  journal(s,'system','session.start',episode.title,episode.era);
  return applyEffect(s,episode.start(s),env,'system');
}

export const episodeEra: Record<Chapter,Era> = {2:'xp',3:'win7',4:'win7',5:'win8',6:'win10',7:'win10',8:'win11',9:'win11'};
