import type { CSSProperties } from 'react';

import frames from './xp-icon-frames.json';

/** Native authored icon frames, extracted from the original XP and QQ programs. */
export type XpIconName =
  | 'show-desktop'
  | 'desktop'
  | 'broadband'
  | 'broadband-disconnect'
  | 'tray-network-connected'
  | 'display-properties'
  | 'date-time'
  | 'system-properties'
  | 'computer'
  | 'documents'
  | 'pictures'
  | 'music'
  | 'recycle'
  | 'recycle-full'
  | 'folder'
  | 'folder-open'
  | 'folder-pictures'
  | 'folder-music'
  | 'folder-audio'
  | 'drive'
  | 'network'
  | 'network-disconnect'
  | 'control-panel'
  | 'printers'
  | 'search'
  | 'help'
  | 'run'
  | 'notepad'
  | 'text'
  | 'image'
  | 'audio'
  | 'music-file'
  | 'wmp'
  | 'recorder'
  | 'viewer'
  | 'minesweeper'
  | 'oo'
  | 'explorer'
  | 'task-manager'
  | 'wordpad'
  | 'paint'
  | 'calculator'
  | 'xp-flag'
  | 'logoff'
  | 'shutdown'
  | 'standby'
  | 'restart'
  | 'tray-network-off'
  | 'tray-volume'
  | 'nav-back'
  | 'nav-forward'
  | 'nav-up'
  | 'nav-go'
  | 'detail-view'
  | 'dialog-warning'
  | 'dialog-question'
  | 'dialog-information'
  | 'delete'
  | 'copy'
  | 'paste'
  | 'undo'
  | 'redo'
  | 'properties';

const nativeShell: Partial<Record<XpIconName, string>> = {
  computer: 'computer', documents: 'documents', pictures: 'pictures', music: 'music',
  recycle: 'recycle', 'recycle-full': 'recycle-full', folder: 'folder', 'folder-open': 'folder-open',
  'folder-pictures': 'pictures', 'folder-music': 'music', 'folder-audio': 'music', drive: 'drive',
  'control-panel': 'control-panel', printers: 'printers', search: 'search', help: 'help', run: 'run',
  notepad: 'notepad', text: 'text-file', image: 'image-file', audio: 'audio-file', 'music-file': 'audio-file',
  minesweeper: 'minesweeper', explorer: 'folder-open', 'task-manager': 'task-manager', wordpad: 'wordpad',
  paint: 'paint', calculator: 'calculator', 'tray-volume': 'volume',
  'show-desktop': 'show-desktop', desktop: 'desktop', 'dialog-warning': 'dialog-warning',
  'dialog-question': 'dialog-question', 'dialog-information': 'dialog-information', properties: 'properties',
  shutdown: 'shutdown', logoff: 'logoff', 'nav-back': 'nav-back', 'nav-forward': 'nav-forward',
  'nav-up': 'nav-up', 'nav-go': 'nav-go', 'detail-view': 'detail-view', delete: 'delete',
  copy: 'copy', paste: 'paste', undo: 'undo', redo: 'redo',
};
const nativeFrames = new Map<string, number[]>(Object.entries(frames));
function iconUrl(name: XpIconName, size: number): string {
  const requested = size <= 16 ? 16 : size <= 24 ? 24 : size <= 32 ? 32 : 48;
  const variant = requested <= 16 ? 16 : requested <= 32 ? 32 : 48;
  const assetUrl = (path: string) => new URL('assets/themes/xp/' + path, document.baseURI).href;
  if (name === 'xp-flag') return assetUrl(size <= 16 ? 'shell-original/xp-flag-16.png' : 'shell-original/xp-flag.png');
  if (name === 'standby' || name === 'restart') return assetUrl(`luna-original/power-${name}-normal.png`);
  if (name === 'oo') return assetUrl(`qq2008/qq-icon-${variant}.png`);
  if (name === 'recorder' || name === 'wmp' || name === 'viewer') return assetUrl(`media-original/${name}-app-${variant}.png`);
  const system = { 'date-time': 'date-time', 'display-properties': 'display', 'system-properties': 'system' }[name as 'date-time' | 'display-properties' | 'system-properties'];
  if (system) return assetUrl(`system-original/${system}-${variant}.png`);
  if (name === 'network') return assetUrl(`startup-original/network-folder-${variant}.png`);
  if (name === 'broadband') return assetUrl(`startup-original/broadband-connected-${variant}.png`);
  if (name === 'broadband-disconnect' || name === 'network-disconnect') return assetUrl(`startup-original/broadband-disconnected-${variant}.png`);
  if (name === 'tray-network-connected') return assetUrl('startup-original/tray-connected-16.png');
  if (name === 'tray-network-off') return assetUrl('startup-original/tray-disconnected-16.png');
  const native = nativeShell[name];
  if (native) {
    const available = nativeFrames.get(native) ?? [32];
    const frame = available.includes(requested) ? requested : available.find(value => value >= requested) ?? Math.max(...available);
    return assetUrl(`shell-original/${native}-${frame}.png`);
  }
  throw new Error(`Missing original XP resource mapping: ${name}`);
}

interface XpIconProps {
  name: XpIconName;
  size?: number;
  className?: string;
  style?: CSSProperties;
}

/** Renders one authentic Windows XP icon at the requested logical size. */
export function XpIcon({ name, size = 32, className = 'xp-icon', style }: XpIconProps) {
  const resolved = size <= 16 ? 16 : size <= 24 ? 24 : size <= 32 ? 32 : 48;
  return (
    <img
      src={iconUrl(name, resolved)}
      width={size}
      height={size}
      alt=""
      aria-hidden="true"
      draggable={false}
      className={className}
      style={{ width: size, height: size, ...style }}
    />
  );
}

export function iconForFile(kind: string, mime?: string, appId?: string, path?: string): XpIconName {
  if (kind === 'shortcut') return iconForApp(appId ?? 'explorer');
  if (kind === 'directory') {
    if (path?.includes('毕业照片') || path?.includes('我的图片')) return 'folder-pictures';
    if (path?.includes('本地音乐')) return 'folder-music';
    if (path?.includes('英语录音')) return 'folder-audio';
    return 'folder';
  }
  if (appId === 'minesweeper') return 'minesweeper';
  if (appId === 'oo') return 'oo';
  if (appId === 'media-player' || mime === 'audio/mpeg') return 'music-file';
  if (appId === 'sound-recorder' || mime?.startsWith('audio/')) return 'audio';
  if (appId === 'image-viewer' || mime?.startsWith('image/')) return 'image';
  return 'text';
}

export function iconForApp(appId: string, trashFull = false): XpIconName {
  switch (appId) {
    case 'computer': return 'computer';
    case 'documents': return 'documents';
    case 'recycle':
    case 'recycle-bin': return trashFull ? 'recycle-full' : 'recycle';
    case 'exam': return 'folder';
    case 'photos': return 'folder-pictures';
    case 'audio': return 'folder-audio';
    case 'music': return 'folder-music';
    case 'explorer': return 'folder';
    case 'notepad': return 'notepad';
    case 'image-viewer': return 'viewer';
    case 'sound-recorder': return 'recorder';
    case 'media-player': return 'wmp';
    case 'minesweeper': return 'minesweeper';
    case 'accounts': return 'text';
    case 'broadband':
    case 'connection-properties': return 'broadband';
    case 'network-connections': return 'network';
    case 'oo-login':
    case 'oo-main': return 'oo';
    case 'task-manager': return 'task-manager';
    case 'system-properties': return 'system-properties';
    case 'control-panel': return 'control-panel';
    case 'display-properties': return 'display-properties';
    case 'date-time': return 'date-time';
    case 'volume-control': return 'tray-volume';
    case 'oo': return 'oo';
    default: return 'folder';
  }
}
