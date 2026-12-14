import { getRuntimeAsset } from '../../engine/assetManifest';
import type { OoAttachmentKind } from '../../engine/computerTypes';

// This is the copy on disk. A different picture in a viewer does not rewrite
// an attachment the other person already received. Renaming it changes no bytes.
const knownFiles: [string, OoAttachmentKind][] = [
  ['ch01.photo.class.1', 'class-photo'], ['prop.chair.ch01.stage1', 'chair'],
  ['ch01.photo.netcafe', 'netcafe'], ['ch01.audio.practice', 'practice'],
  ['ch01.audio.unknown', 'short-recording'],
];
export async function classifyTransfer(blob: Blob, mime: string) {
  const digest = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer());
  const sha256 = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2,'0')).join('');
  const known = knownFiles.find(([id]) => getRuntimeAsset(id)?.sha256 === sha256);
  const kind: OoAttachmentKind = known?.[1] ?? (mime === 'audio/wav' ? 'other-wave' : 'other');
  return { sha256, kind };
}

/** Only explicit observations become subjects that Chen Mo can bring up. */
export function observation(type: string, id: string | undefined, detail: Record<string, unknown>) {
  if (type === 'chair.observed' && detail.stage === 2) return 'seen-near';
  if (type === 'notepad.auto_reply' && !detail.interrupted) return 'diary-replied';
  if (type === 'file.opened' && id === 'math-notes' && detail.original) return 'math-read';
  if (type === 'file.opened' && id === 'exam-notes' && detail.original) return 'list-read';
  if (type === 'audio.played' && detail.original !== false) {
    if (id === 'practice-recording') return 'practice-played';
    if (id === 'unknown-recording') return 'unknown-played';
  }
}
