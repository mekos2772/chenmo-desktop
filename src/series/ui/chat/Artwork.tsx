import type { ReactNode } from 'react';

const paths = {
  chat: <path d="M4.7 17.4A8.5 8.5 0 0 1 2 11.2C2 6.3 6.5 3 12 3s10 3.3 10 8.2-4.5 8.3-10 8.3c-1.5 0-2.8-.2-4.2-.7L3.6 21Z"/>,
  contacts: <><rect x="4" y="2.8" width="16.3" height="18.4" rx="1.8"/><path d="M2 7h3M2 12h3M2 17h3M8 17c0-5 8.5-5 8.5 0"/><circle cx="12.2" cy="9" r="2.2"/></>,
  collection: <><path d="M4 5h16v14H4zM10 5v7l2-1 2 1V5"/><path d="M2.5 5H22"/></>,
  files: <path d="M3 4.5h7l2.6 3H21v12H3Z"/>,
  folder: <path d="M2.5 18.5V5.2h7.2L12 8h9.5v10.5Z"/>,
  records: <><path d="M3 11.4C3 6.6 7 3 12 3a9 9 0 0 1 9 8.7 9 9 0 0 1-9 8.5 10 10 0 0 1-4-.9L4 21l.9-4.3A8 8 0 0 1 3 11.4Z"/><path d="M12 6.5v5l3.8 2.2"/></>,
  video: <><rect x="2.5" y="6" width="13" height="12" rx="2"/><path d="m15.5 10 6-3.4v10.8l-6-3.4z"/></>,
  remote: <><rect x="2.2" y="3.5" width="19.6" height="13" rx="1.2"/><path d="M12 16.5V20m-4 0h8M8 8h8l-2-2m2 6H8l2 2"/></>,
  picture: <><rect x="2.5" y="4" width="19" height="16" rx="1.8"/><circle cx="8" cy="9" r="1.6"/><path d="m3 17 5-4 3 3 4.6-5.6 5.5 6.6"/></>,
  smile: <><circle cx="12" cy="12" r="9.3"/><path d="M7.6 13.9c1.6 4.4 7.1 4.4 8.8 0M8.7 8.7v1M15.3 8.7v1"/></>,
  phrases: <><path d="M3.5 4H20v13H10l-5 3v-3H3.5Z"/><path d="M7.5 8.5H16m-8.5 4H13"/></>,
  more: <path d="M5 12h.1M12 12h.1M19 12h.1" strokeWidth="2.8"/>,
  settings: <path d="M4 6.5h16M4 12h16M4 17.5h16"/>,
  search: <><circle cx="10" cy="10" r="6.5"/><path d="m15 15 6 6"/></>,
  add: <path d="M3 12h18M12 3v18"/>,
  close: <path d="m5 5 14 14M19 5 5 19"/>,
  down: <path d="m5 8 7 7 7-7"/>,
} satisfies Record<string, ReactNode>;
export type GlyphName = keyof typeof paths;
export function Glyph({name}: {name: GlyphName}) {
  return <svg className="series-chat__glyph" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>;
}

export function QqArt({name, size=16}: {name:string; size?:number}) {
  return <img src={`/assets/themes/xp/qq2008/${name}.png`} alt="" width={size} height={size} draggable={false}/>;
}

// Each speaker keeps the same small, local portrait in the roster and transcript.
const portraits: Record<string, string> = {
  '大勇': 'yong.jpg', '罗勇':'yong.jpg', '老邵':'cat.svg', '方晴':'qing.svg', '孙姐':'sun.svg',
  '妈妈':'mom.jpg', '妈':'mom.jpg', '爸爸':'dad.jpg', '许老师':'hills.svg', '陶晓雯':'xiaowen.jpg',
  '郭磊':'lei.jpg', '班长':'leaf.svg', '陈默': 'camera.svg', '我':'camera.svg',
};
const defaults = ['hills.svg','leaf.svg','cat.svg','sun.svg','qing.svg','camera.svg'];
function portrait(name: string, qq = false) {
  if (qq && ['大勇','罗勇'].includes(name)) return '/assets/themes/xp/qq2008/avatar-default-male.png';
  if (qq && ['陈默','我'].includes(name)) return '/assets/themes/xp/user-chenmo.png';
  if (/(班$|群)/.test(name)) return qq ? '/assets/themes/xp/qq2008/toolbar-invite.png' : '/assets/series/chat/class.jpg';
  const hash = Array.from(name).reduce((n,c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7);
  return `/assets/series/chat/${portraits[name] ?? defaults[hash % defaults.length]}`;
}
export function Avatar({name, qq=false, muted=false}: {name: string; qq?: boolean; muted?: boolean}) {
  return <img className={`series-chat__avatar${muted ? ' is-muted' : ''}`} src={portrait(name, qq)} alt="" draggable={false}/>;
}
