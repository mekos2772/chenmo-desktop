import type { Box, Effect, Facts, PhotoId, StoryState } from '../core/types';

export const wordId = 'c3.yearbook', viewerId = 'c3.viewer';
export const albumFile = '毕业册_0521.docx';
export const nightFile = '2011-05_社团夜拍_硬盘版.jpg';
export const nightDate = '2011-05-14 22:16';
export const description = '五月的展板拆了两回，第一回少了一卷胶带。没有谁记得最后一张照片是谁喊的，倒是记得拍完有人一直问夜宵吃什么。把这张放在这里，是因为六个人那天都没赶着先走。以后不一定还能凑齐，但那天我们确实一起把东西收完了。';
export interface Album {
  title: string;
  caption: string;
  cover: string;
  photo: PhotoId | '';
  size: number;
  wrap: 'inline' | 'square' | 'above';
}
const original: Album = { title: '活动室最后一盏灯', caption: '', cover: '以后常联系', photo: '', size: 100, wrap: 'inline' };
const fields = Object.keys(original) as (keyof Album)[];
const prefix = (draft: boolean) => draft ? 'c3.word.edit.' : 'c3.word.saved.';
export function album(state: StoryState, saved = false): Album {
  const read = (field: keyof Album) => (!saved ? state.facts[prefix(true) + field] : null) ?? state.facts[prefix(false) + field] ?? original[field];
  return Object.fromEntries(fields.map(field => [field, read(field)])) as unknown as Album;
}

export function unsavedAlbum(state: StoryState) {
  const a = album(state), b = album(state, true);
  return fields.some(field => a[field] !== b[field]);
}

export function albumName(state: StoryState) {
  return (state.facts['c3.word.saved'] ? albumFile : '毕业纪念册_初排.docx') + (unsavedAlbum(state) ? ' *' : '');
}

export function editAlbum(patch: Partial<Album>): Effect {
  const set: Facts = {};
  for (const field of fields) {
    const value = patch[field];
    if (value !== undefined) set[prefix(true) + field] = typeof value === 'number' ? Math.min(100, Math.max(35, Math.round(value))) : value;
  }
  return { set };
}

export function insertPhoto(photo: PhotoId, via: 'paste' | 'insert'): Effect {
  return { set: { ...editAlbum({ photo, size: 100, wrap: 'inline' }).set, 'c3.word.page': 3 },
    log: 'word.embed', detail: `${via === 'paste' ? '粘贴' : '插入'}图片，嵌入第 3 页`, target: photo };
}

export function albumFits(a: Album) {
  return !a.photo || (a.wrap === 'square' && a.size <= 78) || a.size <= 56;
}

export function requestAlbumClose(state: StoryState, reason: 'close' | 'power' = 'close'): Effect | undefined {
  if (!unsavedAlbum(state)) return;
  return { set: { 'c3.word.confirm': reason }, focus: wordId };
}

export function settleAlbum(state: StoryState, choice: 'save' | 'discard' | 'cancel'): Effect {
  const set: Facts = { 'c3.word.confirm': null };
  if (choice === 'cancel') return { set };
  const document = album(state);
  for (const field of fields) {
    if (choice === 'save') set[prefix(false) + field] = document[field];
    set[prefix(true) + field] = null;
  }
  if (choice === 'save') {
    set['c3.word.saved'] = true;
    set['c3.word.savedAt'] = state.at;
  }
  return { set, close: state.facts['c3.word.confirm'] === 'close' ? wordId : undefined,
    log: `word.${choice}`, target: wordId, detail: choice === 'save' ? `保存 ${albumFile}，${document.title}` : '放弃本次更改' };
}

const pulseTimer = 'c3.aero.redraw';
export const aeroKeys = { count: 'c3.aero.moves', pulse: 'c3.aero.pulse', seen: 'c3.aero.seen', source: 'c3.viewer.source',
  operation: 'c3.viewer.operation', local: 'c3.viewer.local', clip: 'c3.viewer.clip' } as const;
const a = aeroKeys;

export function canReadPhoto(state: StoryState, local: boolean) {
  return local ? !!state.facts[a.local] : state.volume.connected && state.volume.files.includes(nightFile);
}

/** The shell can emit many move events per pointer gesture. This reducer is
 * called once for a real overlap, never for resize or programmatic focus. */
export function comparePhoto(state: StoryState, box: Box): Effect | undefined {
  const word = state.windows.find(w => w.id === wordId && !w.minimized);
  if (!word || state.chapter !== 3 || !state.windows.some(w => w.id === viewerId && !w.minimized)
    || state.facts[a.source] === 'local' || !canReadPhoto(state, false) || state.facts[a.seen]
    || Math.min(box.x + box.width, word.x + word.width) - Math.max(box.x, word.x) < 35
    || Math.min(box.y + box.height, word.y + word.height) - Math.max(box.y, word.y) < 35) return;
  const n = Number(state.facts[a.count] ?? 0) + 1;
  const set: Facts = { [a.count]: n };
  if (n < 3) return { set };
  const splice = n === 4;
  return { set: { ...set, [a.pulse]: splice ? 'splice' : 'shadow', [a.seen]: splice },
    log: splice ? 'viewer.composite' : 'viewer.redraw', detail: splice ? '拖动原盘查看器时，合照上六张脸短暂重叠' : '窗口边缘留下灰影',
    actor: splice ? 'anomaly' : 'system', target: nightFile, sound: splice ? 'disk' : 'click',
    schedule: [{ id: pulseTimer, remaining: splice ? 820 : 370, effect: { set: { [a.pulse]: null }, ifOpen: viewerId } }] };
}

export function stopViewer(): Effect {
  return { set: { [a.pulse]: null, [a.operation]: null }, cancel: [pulseTimer, 'c3.viewer.read'] };
}

export function viewerOperation(state: StoryState, op: 'copy' | 'check'): Effect | undefined {
  if (state.facts[a.operation] || !canReadPhoto(state, false)) return;
  const copy = op === 'copy';
  return { set: { [a.operation]: op }, sound: 'disk', log: `viewer.${op}`, detail: copy ? '复制到本机“桌面临时\\纪念册预览”' : '检查旧盘',
    target: copy ? nightFile : state.volume.id, ifConnected: true,
    schedule: [{ id: 'c3.viewer.read', remaining: copy ? 2100 : 3200,
      effect: { ifConnected: true, ifOpen: viewerId, ifFact: { key: a.operation, is: op },
        set: { [a.operation]: copy ? 'copied' : 'checked', ...(copy ? { [a.local]: true } : { 'c3.viewer.checked': true }) },
        log: copy ? 'file.written' : 'drive.checked', target: copy ? nightFile : state.volume.id,
        detail: copy ? `桌面临时\\纪念册预览\\${nightFile}` : '未发现需要修复的问题。' } }] };
}
