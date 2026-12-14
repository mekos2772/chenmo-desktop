import type { ReactNode } from 'react';

/** Runtime contract for the computers after the first XP evening. Only plain
 * structured-clone data enters the save. Renderers and callbacks never do. */
export type Chapter = 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
export type Era = 'xp' | 'win7' | 'win8' | 'win10' | 'win11';
export type Actor = 'player' | 'system' | 'anomaly';
export type Value = string | number | boolean | string[] | null;
export type Facts = Record<string, Value>;
export type Icon = 'folder' | 'file' | 'computer' | 'qq' | 'wechat' | 'photos' | 'camera' | 'drive' | 'settings' | 'music' | 'note' | 'web' | 'mail' | 'bin' | 'cloud' | 'phone' | 'table' | 'book' | 'update' | 'remote' | 'clock' | 'person';
export type Sound = 'click' | 'key' | 'qq' | 'wechat' | 'error' | 'plug' | 'unplug' | 'disk' | 'startup' | 'shutdown' | 'chime' | 'bump' | 'air' | 'quiet';
export type PhotoId = 'night' | 'original' | 'soft' | 'faded' | 'room' | 'sunset' | 'trip' | 'dinner' | 'campus' | 'couple' | 'family' | 'chair' | 'class';
export interface Entry { seq: number; chapter: number; at: string; actor: Actor; type: string; detail: string; target?: string; }
export interface Message { id: string; from: string; text: string; at: string; actor?: Actor; photo?: PhotoId; }
export interface Thread { messages: Message[]; draft: string; unread: number; }
export interface Box { x: number; y: number; width: number; height: number; }
export interface WindowState extends Box { id: string; minimized: boolean; maximized: boolean; }
export interface Volume { id: string; label: string; connected: boolean; files: string[]; anchor: 'none' | 'disk' | 'old' | 'gone' | 'restored'; }
export interface Timed { id: string; remaining: number; effect: Effect; }
export interface StoryState {
  schema: 1; run: string; revision: number; chapter: Chapter; at: string; elapsed: number;
  facts: Facts; volume: Volume; online: boolean; events: Entry[]; threads: Record<string,Thread>;
  windows: WindowState[]; queue: Timed[]; ending?: 'clean' | 'restore'; finished?: boolean;
  muted: boolean; volumeLevel: number; captions: boolean; gentle: boolean;
}
export interface Notice { thread: string; from: string; text: string; photo?: PhotoId; id?: string; at?: string; }
/** Commands sent through act() become one atomic update, including any new
 * timers. Scheduled effects default to system, immediate effects to player.
 * Names of facts must be chapter-prefixed unless part of an agreed handoff. */
export interface Effect {
  /** Narrative time may move forward to this minute, never backwards. */
  noEarlierThan?: string;
  set?: Facts; at?: string; online?: boolean; volume?: Partial<Omit<Volume,'id'|'anchor'>>;
  log?: string; detail?: string; actor?: Actor; target?: string;
  open?: string | string[]; close?: string | string[]; resetWindows?: boolean; focus?: string;
  message?: Notice | Notice[]; draft?: {thread: string; text: string}; read?: string;
  sound?: Sound; schedule?: Timed[]; cancel?: string[]; clearTimers?: boolean;
  ifFact?: {key: string; is: Value}; ifOpen?: string; ifOnline?: boolean; ifConnected?: boolean;
  commit?: 'transfer' | 'migration' | 'clean' | 'restore'; clearLog?: boolean;
  complete?: boolean;
}
export interface AppSpec {
  id: string; title: string; icon: Icon; label?: string; hidden?: boolean;
  box?: Partial<Box>; fixed?: boolean; unread?: number; badge?: string;
  render: () => ReactNode;
  /** Return false to veto normal shell behaviour, e.g. an unsaved editor. */
  onOpen?: () => void | false; onClose?: () => void | false; onMove?: (box: Box) => void;
}
export interface Desktop {
  apps: AppSpec[]; overlay?: ReactNode; background?: ReactNode;
  interlude?: {text:string; title:string; onContinue:()=>void; disabled?:boolean};
  notification?: { id: string; title: string; text: string; app: string; onDismiss?: () => void };
  /** Shell power always remains available. Return false to handle a story-specific shutdown. */
  onPower?: () => void | false; onNetwork?: (online: boolean) => void | false;
  onStart?: () => void;
  onDrive?: (connected: boolean) => void | false;
  noDrive?: boolean; locked?: boolean; clockText?: string; dateText?: string;
}
export interface Context {
  state: StoryState; era: Era; width: number; height: number; paused: boolean;
  act: (effect: Effect) => void; open: (app: string) => void; close: (app: string) => void;
  connectDrive: () => void;
  sound: (sound: Sound) => void; pause: () => void; power: () => void;
  has: (key: string) => boolean; str: (key: string, fallback?: string) => string;
  num: (key: string, fallback?: number) => number; list: (key: string) => string[];
  isOpen: (id: string) => boolean; focused: string | undefined;
}
export interface Episode {
  chapter: Chapter; title: string; era: Era; at: string; intro: string;
  /** Set up the day's computer once. Opening an app here doesn't call onOpen. */
  start: (state: StoryState) => Effect;
  desktop: (ctx: Context) => Desktop;
}
export interface ShellProps {
  ctx: Context; desktop: Desktop; windows: WindowState[];
  onPlace: (id: string, patch: Partial<Box & { minimized: boolean; maximized: boolean }>) => void;
  onFocus: (id: string) => void; onNetwork: () => void; onDrive: () => void;
  onAudio?: (options: {muted?: boolean; volumeLevel?: number}) => void;
}
export interface PhotoProps {
  id: PhotoId; exposure?: number; blur?: number; zoom?: number;
  className?: string; alt?: string; onReady?: () => void;
}
