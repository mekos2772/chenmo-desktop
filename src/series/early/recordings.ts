import { applyRecorderEffect, type RecorderEffect } from '../../apps/audioWaveform';
import { CH1_VFS_DATABASE } from '../../chapters/ch01/vfsSeed';
import { getRuntimeAsset, loadRuntimeAssetBlob } from '../../engine/assetManifest';
import { matchAudioSubtitles } from '../../engine/audioSubtitles';
import { readSavedVolume } from '../../engine/vfs';
import type { Context, Effect, Facts } from '../core/types';

const originals = ['practice', 'unknown'];
export const player = 'c2.player';
export const current = 'c2.audio';
export const draft = 'c2.audio.draft';
export const pending = 'c2.audio.pending';
export const copies = 'c2.audio.copies';
export const extras = 'c2.audio.extras';
const field = (id: string) => `c2.audio.${id}`;
const vfsId = (id: string) => originals.includes(id) ? `${id}-recording` : id;

const readVolume = () => readSavedVolume(CH1_VFS_DATABASE);

export async function extraRecordings(ids: string[]): Promise<Facts> {
  const volume = await readVolume();
  const files: string[] = [];
  const facts: Facts = { [extras]: files };
  for (const id of new Set(ids)) {
    const file = volume?.nodes[id];
    if (!file || file.trashed || file.kind !== 'file' || file.mimeType !== 'audio/wav' ||
      !(file.content instanceof Blob) || !file.content.size || originals.some(key => vfsId(key) === id)) continue;
    files.push(id);
    facts[field(id)] = file.name;
    facts[`${field(id)}.revision`] = file.revision;
  }
  return facts;
}

export function recordings(ctx: Context) {
  return [...originals.filter(id => ctx.has(`c1.${id}Available`)), ...ctx.list(extras), ...ctx.list(copies)];
}

export function recordingName(ctx: Context, id: string) {
  return originals.includes(id) ? ctx.str(`c1.${id}Name`, id === 'practice' ? '口语练习.wav' : '未命名.wav') : ctx.str(field(id));
}

export function copyName(ctx: Context, id: string) {
  const stem = recordingName(ctx, id).replace(/\.wav$/i, '');
  const taken = new Set(recordings(ctx).map(key => recordingName(ctx, key).toLowerCase()));
  let name = `${stem} - 副本.wav`;
  for (let n = 2; taken.has(name.toLowerCase()); n++) name = `${stem} - 副本 (${n}).wav`;
  return name;
}

export function openRecording(ctx: Context, id: string): Effect {
  if (ctx.str(current) === id) return { open: player };
  if (ctx.isOpen(player) && ctx.list(draft).length) return { focus: player, set: { [pending]: id } };
  return { open: player, set: { [current]: id, [draft]: [], [pending]: null },
    log: 'audio.open', target: id, detail: recordingName(ctx, id) };
}

export function settleRecording(ctx: Context, save: boolean, name?: string): Effect {
  const id = ctx.str(current), next = ctx.str(pending);
  const writingCopy = !!name || !ctx.list(copies).includes(id);
  const target = writingCopy ? `copy-${ctx.state.revision}` : id;
  const label = name || (writingCopy ? copyName(ctx, id) : recordingName(ctx, id));
  const set: Facts = { [pending]: null, [draft]: [] };
  if (save) {
    set[field(target)] = label;
    set[`${field(target)}.source`] = ctx.str(`${field(id)}.source`, id);
    set[`${field(target)}.steps`] = [...ctx.list(`${field(id)}.steps`), ...ctx.list(draft)];
    set[`${field(target)}.revision`] = ctx.state.revision;
    if (writingCopy) set[copies] = [...ctx.list(copies), target];
  }
  set[current] = next === 'close' ? null : next || (save ? target : id);
  return { set, close: next === 'close' ? player : undefined,
    log: save ? 'audio.save' : 'audio.discard', target: save ? target : id, detail: save ? label : recordingName(ctx, id) };
}

export function recordingSource(ctx: Context) {
  const id = ctx.str(current), source = ctx.str(`${field(id)}.source`, id);
  return {
    source,
    revision: ctx.num(`c1.${source}Revision`, ctx.num(`${field(source)}.revision`, 1)),
    available: recordings(ctx).includes(source),
    changed: ctx.state.events.some(e => e.chapter === 1 && e.target === vfsId(source) && ['audio.saved_as', 'file.saved'].includes(e.type)),
    steps: ctx.list(`${field(id)}.steps`), unsaved: ctx.list(draft),
  };
}

async function applySteps(blob: Blob, steps: string[], signal: AbortSignal) {
  for (const step of steps) {
    const [effect, at] = step.split(':');
    if (!['slow', 'fast', 'reverse', 'trim-start', 'trim-end'].includes(effect)) throw Error('录音编辑记录损坏。');
    blob = await applyRecorderEffect(blob, effect as RecorderEffect, signal, Number(at));
  }
  return blob;
}

export async function loadRecording(input: ReturnType<typeof recordingSource>, signal: AbortSignal) {
  const { source, available, revision, changed, steps, unsaved } = input;
  if (!available) throw Error('找不到录音文件。');
  const id = vfsId(source), asset = `ch01.audio.${source}`;
  const volume = await readVolume().catch(() => undefined);
  const file = volume?.nodes[id];
  if (file?.trashed || volume?.tombstones[id]) throw Error('找不到录音文件。');
  let blob = file?.revision === revision ? file.content : undefined;
  // Rehearsal storageState may contain {} in place of a Blob. A changed WAV
  // has no equivalent shipped source, so never silently undo a player's save.
  if (!(blob instanceof Blob) || !blob.size) {
    if (!originals.includes(source) || changed) throw Error('无法读取已保存的录音。');
    blob = await loadRuntimeAssetBlob(asset);
  }
  if (!blob) throw Error('无法读取录音文件。');
  signal.throwIfAborted();
  const original = await applySteps(blob, steps, signal);
  const edited = unsaved.length ? await applySteps(original, unsaved, signal) : undefined;
  const subtitles = await matchAudioSubtitles(original, getRuntimeAsset(asset)?.subtitles);
  return { original, edited, subtitles };
}
