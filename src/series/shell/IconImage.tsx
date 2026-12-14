import { useId } from 'react';
import type { Icon } from '../core/types';
import { XpIcon, type XpIconName } from '../../components/XpIcons';

const xpNames: Partial<Record<Icon, XpIconName>> = {
  folder: 'folder', file: 'text', computer: 'computer', qq: 'oo',
  photos: 'pictures', camera: 'viewer', drive: 'drive', settings: 'control-panel',
  music: 'music-file', note: 'notepad', bin: 'recycle',
  remote: 'broadband', clock: 'date-time',
};

/** A small, era-adaptive desktop pictogram. XP displays its original shell art. */
export function IconImage({ icon, size }: { icon: Icon; size: number }) {
  const gradient = useId();
  const xp = xpNames[icon];
  if (icon === 'qq') return <span className="series-icon" style={{ width: size, height: size }} aria-hidden="true"><XpIcon className="series-icon-history-qq" name="oo" size={size}/></span>;
  let drawing;
  switch (icon) {
    case 'folder':
      drawing = <><path d="M4 13q0-3 3-3h17l6 6h26q3 0 3 3v32H4z" fill="#e88c11"/><path d="M8 17h17l6 5h24v22H8z" fill="#fff6e5"/><path d="M3 23h21l7-5h27q3 0 3 3l-2 30q0 3-3 3H8q-3 0-3-3z" fill={`url(#${gradient})`} stroke="#cd8613" strokeWidth="1"/><path d="M5 24h19l7-5h27" fill="none" stroke="#fff6c4" strokeWidth="2"/></>;
      break;
    case 'cloud':
      drawing = <><path fill="#1149ac" d="M15 30a18 18 0 0 1 35-2l-3 14H15Z"/><path fill="#117ad5" d="M15 50A14 14 0 1 1 23 23l23 13-9 14Z"/><path fill="#159de1" d="M20 50c8-15 19-25 29-25a12.5 12.5 0 1 1 0 25Z"/><path fill="#37c6f0" d="M7 47q21-16 25-15l26 14q-3 4-10 4H15q-5 0-8-3Z"/></>;
      break;
    case 'file': case 'note': case 'book':
      drawing = <><path d="M17 7h22l10 10v39H17z" fill={icon === 'note' ? '#f6d66d' : '#fff'} stroke="#8699ac" strokeWidth="2"/><path d="M39 7v11h10" fill={icon === 'note' ? '#ffedaa' : '#d9e7f4'} stroke="#8699ac" strokeWidth="2"/><path d="M23 28h20M23 34h20M23 40h20M23 46h14" stroke={icon === 'note' ? '#be8b2f' : '#73a9dc'} strokeWidth="2.4" strokeLinecap="round"/>{icon === 'note' && <path d="M17 25h7m-7 7h7m-7 7h7m-7 7h7" stroke="#d2a443" strokeWidth="1.5"/>}{icon === 'book' && <path d="M33 23v26m0-22c-5-4-9-4-14-3v23c6-1 10 0 14 4m0-24c5-4 9-4 14-3v23c-6-1-10 0-14 4" fill="none" stroke="#4884c1" strokeWidth="2"/>}</>;
      break;
    case 'mail':
      drawing = <><rect x="10" y="17" width="44" height="31" rx="3" fill="#f5f9fc" stroke="#96a7b5" strokeWidth="2"/><path d="m12 20 20 16 20-16" fill="none" stroke="#d55348" strokeWidth="3"/><path d="m12 45 15-13m25 13L37 32" fill="none" stroke="#78a4ce" strokeWidth="2"/></>;
      break;
    case 'table':
      drawing = <><path d="M16 8h32a4 4 0 0 1 4 4v40a4 4 0 0 1-4 4H16a4 4 0 0 1-4-4V12a4 4 0 0 1 4-4Z" fill="#249c58" stroke="#dff5e6" strokeWidth="2"/><rect x="17" y="15" width="30" height="31" fill="#fff" opacity=".95"/><path d="M17 24h30M17 32h30M17 40h30M27 15v31M37 15v31" stroke="#45a564" strokeWidth="1.6"/><path d="M17 47h30" stroke="#176f40" strokeWidth="2"/></>;
      break;
    case 'computer': case 'remote':
      drawing = <><rect x="9" y="11" width="46" height="34" rx="3" fill="#596a78" stroke="#e7f0f6" strokeWidth="3"/><rect x="13" y="15" width="38" height="26" fill={`url(#${gradient})`}/><path d="M28 45v5h-9v4h27v-4h-9v-5" fill="#c5cdd1" stroke="#79858e" strokeWidth="1.5"/><path d="M19 35h22" stroke="#ffffff" opacity=".45" strokeWidth="2"/></>;
      break;
    case 'wechat':
      drawing = <>
        <rect x="4" y="4" width="56" height="56" rx="12" fill="#07c160"/>
        <path d="M25 15c-9 0-16 5.6-16 13 0 4.1 2.4 8 6.6 10.2l-1.4 5.2 6.2-3.1q2.6.8 5.3.7C23.5 33 31.6 25 40.6 26 39.5 19.4 33 15 25 15Z" fill="#fff"/>
        <path d="M40 27.5c8.1 0 14.5 5 14.5 11.2 0 3.6-2.2 6.5-5.7 8.7l1.2 4.8-5.3-2.8q-2.3.6-4.7.6c-7.3 0-13.3-5-13.3-11.3 0-6.2 6-11.2 13.3-11.2Z" fill="#fff"/>
        <g fill="#07a555"><circle cx="19.5" cy="24.5" r="2"/><circle cx="30.5" cy="24.5" r="2"/><circle cx="36" cy="35.5" r="1.7"/><circle cx="45" cy="35.5" r="1.7"/></g>
      </>;
      break;
    case 'person':
      drawing = <><circle cx="32" cy="23" r="12" fill={`url(#${gradient})`} stroke="#fff" strokeWidth="2"/><path d="M9 57c1-13 10-21 23-21s22 8 23 21" fill={`url(#${gradient})`} stroke="#fff" strokeWidth="2"/><path d="M19 49c4-5 9-7 13-7s9 2 13 7" fill="none" stroke="#fff" strokeWidth="2" opacity=".65"/></>;
      break;
    case 'photos': case 'camera':
      drawing = <><rect x="9" y="13" width="46" height="39" rx="5" fill="#fff" stroke="#d9e1e8" strokeWidth="2"/><path d="M14 44 25 31l8 8 8-11 12 16v4H14z" fill="#59b97b"/><circle cx="22" cy="24" r="4" fill="#f5c23c"/>{icon === 'camera' && <><path d="M14 19h11l3-4h12l4 4h8v25H14z" fill="#606f7d" stroke="#fff" strokeWidth="2"/><circle cx="34" cy="31" r="9" fill="#1c3042" stroke="#bce1f5" strokeWidth="3"/><circle cx="34" cy="31" r="4" fill="#55a8de"/></>}</>;
      break;
    case 'drive':
      drawing = <><rect x="10" y="13" width="44" height="38" rx="7" fill={`url(#${gradient})`} stroke="#788895" strokeWidth="2"/><path d="M14 36h36v8H14z" fill="#687984"/><circle cx="46" cy="43" r="2" fill="#80dd8c"/><path d="M18 22h28M18 27h20" stroke="#fff" strokeWidth="2" opacity=".65"/></>;
      break;
    case 'settings':
      drawing = <><path d="M29 7h7l2 7 5 2 6-4 5 5-4 6 2 5 7 2v7l-7 2-2 5 4 6-5 5-6-4-5 2-2 7h-7l-2-7-5-2-6 4-5-5 4-6-2-5-7-2v-7l7-2 2-5-4-6 5-5 6 4 5-2z" fill={`url(#${gradient})`} stroke="#477193" strokeWidth="2"/><circle cx="32.5" cy="35" r="9" fill="#eff7fb" stroke="#62849c" strokeWidth="3"/></>;
      break;
    case 'music':
      drawing = <><path d="M36 14v30c0 7-13 9-14 2-1-6 7-9 13-7V22l19-5v24c0 7-13 9-14 2-1-6 7-9 13-7V13z" fill={`url(#${gradient})`} stroke="#8657aa" strokeWidth="2"/><path d="M39 23 52 20" stroke="#fff" strokeWidth="2" opacity=".6"/></>;
      break;
    case 'web':
      drawing = <><circle cx="32" cy="32" r="24" fill={`url(#${gradient})`} stroke="#fff" strokeWidth="2"/><path d="M9 32h46M32 8c-9 9-9 39 0 48m0-48c9 9 9 39 0 48M13 20h38M13 44h38" fill="none" stroke="#fff" strokeWidth="2" opacity=".8"/></>;
      break;
    case 'bin':
      drawing = <><path d="M18 21h28l-2 34H20z" fill={`url(#${gradient})`} stroke="#8299a8" strokeWidth="2"/><path d="M15 17h34M24 12h16l2 5H22z" fill="#dce7ec" stroke="#8598a3" strokeWidth="2"/><path d="M26 27v20m12-20v20" stroke="#fff" strokeWidth="2" opacity=".9"/></>;
      break;
    case 'phone':
      drawing = <><rect x="20" y="6" width="25" height="52" rx="5" fill="#455a70" stroke="#d9e9f5" strokeWidth="2"/><rect x="23" y="12" width="19" height="37" rx="2" fill={`url(#${gradient})`}/><circle cx="32.5" cy="53" r="2" fill="#d9e9f5"/></>;
      break;
    case 'update':
      drawing = <><path d="M49 24a19 19 0 0 0-33-7l-5 5m0-10v10h10M15 40a19 19 0 0 0 33 7l5-5m0 10V42H43" fill="none" stroke={`url(#${gradient})`} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round"/><path d="M23 32h18" stroke="#fff" strokeWidth="3" opacity=".75"/></>;
      break;
    case 'clock':
      drawing = <><circle cx="32" cy="32" r="24" fill={`url(#${gradient})`} stroke="#fff" strokeWidth="3"/><path d="M32 17v16l11 7" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round"/><circle cx="32" cy="33" r="3" fill="#fff"/></>;
      break;
  }
  const hues: Record<Icon, string> = {
    folder: '#eab83c', file: '#83b9e8', computer: '#278dd0', qq: '#f0b52f', wechat: '#49b765',
    photos: '#ec75a0', camera: '#53a7ce', drive: '#778b9d', settings: '#69aaca', music: '#bd85dc',
    note: '#edc54d', web: '#238ed5', mail: '#ea794f', bin: '#8dcce8', cloud: '#9ac9ec',
    phone: '#47a8d1', table: '#2c93c2', book: '#649bd0', update: '#7aba68', remote: '#478ed0',
    clock: '#548ccd', person: '#e9a877',
  };
  return (
    <span className="series-icon" style={{ width: size, height: size }} aria-hidden="true">
      <svg className={xp ? 'series-icon-vector' : 'series-icon-only'} width={size} height={size} viewBox="0 0 64 64" focusable="false">
        <defs><linearGradient id={gradient} x1="0" y1="0" x2=".2" y2="1"><stop stopColor={icon === 'folder' ? '#ffe995' : '#fff'}/><stop offset=".35" stopColor={icon === 'folder' ? '#ffda63' : hues[icon]}/><stop offset="1" stopColor={icon === 'folder' ? '#ffb521' : '#315b78'}/></linearGradient></defs>
        <g style={{ filter: 'drop-shadow(1px 2px 1.5px #14253666)' }}>{drawing}</g>
      </svg>
      {xp && <XpIcon className="series-icon-native" name={xp} size={size} />}
    </span>
  );
}
