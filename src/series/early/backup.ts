import type { Effect, Facts, PhotoId, StoryState, Timed } from '../core/types';

/** The episode supplies the catalogue separately from the IDs that still exist
 * on C:. Losing a source later must not remove the copy already on the disk. */
export interface BackupPhoto {
  id: string;
  name: string;
  path: string;
  photo: PhotoId;
  date: string;
  bytes: number;
  pixels: [number, number];
  kind: 'camera' | 'album' | 'local';
}

export const backupKeys = {
  folder: 'c2.backup.folder', saved: 'c2.backup.saved', phase: 'c2.backup.phase',
  selection: 'c2.backup.selection', clipboard: 'c2.backup.clipboard', pending: 'c2.backup.pending',
  written: 'c2.backup.written', skipped: 'c2.backup.skipped', failed: 'c2.backup.failed',
  final: 'c2.backup.final', half: 'c2.backup.half', duration: 'c2.backup.duration',
  available: 'c2.backup.available', // auxiliary limit for small-volume fixtures
} as const;
const k = backupKeys;
const timer = 'c2.backup.write';
const DISK_BYTES = 80_000_000_000;
export const CRASH_MS = 2450, DUMP_MS = 4800, REBOOT_MS = 3650;
const status = (state: StoryState) => state.facts[k.phase];
const ids = (facts: Facts, key: string): string[] => Array.isArray(facts[key]) ? facts[key] : [];
const equalName = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
const get = (catalogue: BackupPhoto[], id: string) => catalogue.find(file => file.id === id);
const onDisk = (disk: string[], name: string) => disk.some(item => equalName(item, name));

export function fileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} 字节`;
  if (bytes < 1024 ** 2) return `${Math.ceil(bytes / 1024)} KB`;
  if (bytes < 1024 ** 3) return `${(bytes / 1024 ** 2).toFixed(2)} MB`;
  return `${(bytes / 1024 ** 3).toFixed(1)} GB`;
}

/** Preserve a single real backup directory and the user-chosen label over
 * reconnects. volume.files is the cross-chapter filename index. */
export function createDirectory(state: StoryState, name: string): Effect | undefined {
  const clean = name.trim();
  if (!state.volume.connected || state.facts[k.folder] || backupBusy(state) || !clean || clean.length > 70
    || /[\\/:*?"<>|]|\.$/.test(clean) || /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i.test(clean)) return;
  return { set: { [k.folder]: clean }, log: 'file.mkdir', detail: `新建文件夹“${clean}”`, target: state.volume.id, ifConnected: true };
}

export function storedPhotos(state: StoryState, catalogue: BackupPhoto[]): BackupPhoto[] {
  return ids(state.facts, k.saved).flatMap(id => {
    const item = get(catalogue, id);
    return item && onDisk(state.volume.files, item.name) ? [item] : [];
  });
}

export function spaceRemaining(state: StoryState, catalogue: BackupPhoto[]) {
  const available = state.facts[k.available];
  return Math.max(0, (typeof available === 'number' ? available : DISK_BYTES) - storedPhotos(state, catalogue).reduce((sum, file) => sum + file.bytes, 0));
}

export function backupBusy(state: StoryState) {
  return ['writing', 'conflict', 'fault'].includes(String(status(state)));
}

export function writeRemaining(state: StoryState) {
  return state.queue.find(item => item.id === timer)?.remaining ?? 0;
}

export function writeProgress(state: StoryState) {
  const duration = Number(state.facts[k.duration]);
  if (status(state) === 'writing' && state.facts[k.half] && state.facts[k.final] && !writeRemaining(state)) return .92;
  if (!duration || !writeRemaining(state)) return 0;
  if (status(state) === 'fault') return state.facts[k.half] ? .92 : .58;
  if (state.facts[k.final] && ids(state.facts,k.pending).length === 1) return .92 * Math.max(0,1 - 2 * writeRemaining(state) / duration);
  return Math.min(1, Math.max(0, (state.facts[k.half] ? 1 : .5) - writeRemaining(state) / duration));
}

type Plan = { pending: string[]; saved: string[]; written: string[]; skipped: string[]; disk: string[]; final: boolean; space: number };

function nextFile(batch: Plan, catalogue: BackupPhoto[], replace = false): Effect {
  const { pending, saved, written, skipped, disk, final, space } = batch;
  const file = get(catalogue, pending[0]);
  const set: Facts = { [k.pending]: pending, [k.written]: written, [k.skipped]: skipped, [k.failed]: [], [k.saved]: saved,
    [k.half]: false, [k.final]: final, [k.duration]: 0 };
  const stop = (phase: string, failed: string[] = []): Effect => ({ set: { ...set, [k.phase]: phase, [k.failed]: failed } });
  if (!pending.length) return stop(written.length ? 'done' : 'skipped');
  if (!file) return stop('missing', pending);
  if (onDisk(disk, file.name) && !replace) return stop('conflict');

  const previous = saved.find(id => equalName(get(catalogue, id)?.name ?? '', file.name));
  const extra = file.bytes - (get(catalogue, previous ?? '')?.bytes ?? 0);
  if (space < extra) return stop('full', pending);
  const newDisk = [...disk.filter(name => !equalName(name, file.name)), file.name];
  const newSaved = [...saved.filter(id => id !== previous), file.id];
  // The next file only enters the volume at the END of its own write. At a
  // name conflict the timer chain ends and waits indefinitely for a decision.
  const after = nextFile({ ...batch, pending: pending.slice(1), disk: newDisk, saved: newSaved,
    written: [...written, file.id], space: space - extra }, catalogue);
  const confirm = final && pending.length === 1;
  const duration = confirm ? 9000 : Math.min(3100, 1300 + Math.floor(file.bytes / 2300));
  const step = (effect: Effect): Timed => ({ id: timer, remaining: duration / 2,
    effect: { ifConnected: true, ifFact: { key: k.phase, is: 'writing' }, actor: 'system', ...effect } });
  const finish = step({ ...after, volume: { files: newDisk }, log: 'file.written',
    detail: `${replace ? '已替换' : '已复制'} ${file.name}，${fileSize(file.bytes)}，${file.pixels.join(' × ')}`, target: file.id });
  // A real write remains outstanding at the final flush. Nothing commits in
  // the background while the player reads a conversation or leaves the desk.
  return { set: { ...set, [k.phase]: 'writing', [k.duration]: duration },
    schedule: [step({ set: { [k.half]: true }, schedule: confirm ? [] : [finish] })], sound: 'disk' };
}

function available(state: StoryState) {
  return state.chapter === 2 && state.volume.anchor === 'none' && state.volume.connected && !!state.facts[k.folder];
}

export function startBackup(state: StoryState, catalogue: BackupPhoto[], selection: string[], finalBatch = false): Effect | undefined {
  const pending = [...new Set(selection)];
  if (!available(state) || backupBusy(state) || !pending.length || pending.some(id => !get(catalogue, id))) return;
  const final = finalBatch && state.at.startsWith('2008-06-09T03:08:');
  return { ...nextFile({ pending, saved: storedPhotos(state, catalogue).map(file => file.id), written: [], skipped: [],
    disk: state.volume.files, final, space: spaceRemaining(state, catalogue) }, catalogue),
    ifConnected: true, log: 'file.copy', detail: `复制到“${state.facts[k.folder]}”：${pending.map(id => get(catalogue, id)?.name).join('、')}`,
    target: state.volume.id };
}

export function decideConflict(state: StoryState, catalogue: BackupPhoto[], decision: 'replace' | 'skip'): Effect | undefined {
  const f = state.facts, pending = ids(f, k.pending), current = get(catalogue, pending[0]);
  if (!available(state) || !current || status(state) !== 'conflict') return;
  const skip = decision === 'skip';
  return { ...nextFile({ pending: skip ? pending.slice(1) : pending, saved: ids(f, k.saved), written: ids(f, k.written),
    skipped: skip ? [...ids(f, k.skipped), current.id] : ids(f, k.skipped), disk: state.volume.files, final: !!f[k.final],
    space: spaceRemaining(state, catalogue) }, catalogue, !skip),
    log: `file.${decision}`, detail: `${skip ? '跳过' : '确认替换'} ${current.name}`, target: current.id, ifConnected: true };
}

function interrupted(state: StoryState, phase: string): Facts {
  return { [k.phase]: phase, [k.failed]: ids(state.facts, k.pending), [k.half]: false, [k.final]: false, [k.pending]: [], [k.duration]: 0 };
}

export function cancelBackup(state: StoryState, remove = false): Effect | undefined {
  if (!backupBusy(state)) return;
  return { cancel: [timer], set: interrupted(state, remove ? 'removed' : 'cancelled'),
    ...(remove ? { volume: { connected: false }, sound: 'unplug' as const } : {}),
    log: 'file.cancel', detail: `${remove ? '已断开设备' : '已取消复制'}，已完成 ${ids(state.facts, k.written).length} 张，未完成 ${ids(state.facts, k.pending).length} 张`, target: state.volume.id };
}

/** Both the chapter menu and the final copy dialogue can continue the flush. */
export function transferReady(state: StoryState) {
  return available(state) && status(state) === 'writing' && state.at.startsWith('2008-06-09T03:08:')
    && !!state.facts[k.final] && ids(state.facts, k.pending).length === 1 && (writeRemaining(state) > 0 || !!state.facts[k.half]);
}

export function beginTransfer(state: StoryState): Effect | undefined {
  if (!transferReady(state)) return;
  const restart: Timed = { id: timer, remaining: REBOOT_MS,
    effect: { set: { [k.phase]: 'interrupted' }, sound: 'startup' } };
  const reboot: Timed = { id: timer, remaining: DUMP_MS,
    effect: { set: { [k.phase]: 'reboot' }, schedule: [restart] } };
  const crash: Timed = { id: timer, remaining: CRASH_MS,
    effect: { ifConnected: true, ifFact: { key: k.phase, is: 'fault' }, commit: 'transfer', actor: 'anomaly',
      set: { ...interrupted(state, 'blue'), 'c2.takeover_committed':true, 'c2.takeover_at':'2008-06-09T03:11:00+08:00',
        'c2.controller_before':'original_chenmo', 'c2.controller_after':'later_chenmo' }, schedule: [reboot] } };
  return { ifConnected: true, ifFact: { key: k.phase, is: 'writing' },
    set: { [k.phase]: 'fault', 'c2.preview_open_before':state.windows.some(w=>w.id==='c2.preview') }, schedule: [crash] };
}
