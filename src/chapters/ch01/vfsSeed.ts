import { ch1Seed, type ChapterSeedFile } from './definition';
import type { SeedNode } from '../../engine/vfs';
import { loadRuntimeAssetBlob } from '../../engine/assetManifest';

export const CH1_VFS_DATABASE = 'chenmo-ch1-save-v1';
export const CH1_ASSET_BY_FILE_ID = new Map<string, string>(ch1Seed.flatMap((item) => item.assetId ? [[item.id, item.assetId] as const] : []));

function parentPathOf(path: string): string {
 const divider = path.lastIndexOf('/');
 return divider < 0 ? '' : path.slice(0, divider);
}
function baseName(path: string): string {
 const divider = path.lastIndexOf('/');
 return divider < 0 ? path : path.slice(divider + 1);
}

export function createCh1VfsSeed(media: ReadonlyMap<string, Blob> = new Map()): SeedNode[] {
 const byPath = new Map(ch1Seed.map((item) => [item.path, item.id]));
 return ch1Seed.map((item: ChapterSeedFile) => {
  const parentPath = parentPathOf(item.path);
  const parentId: string | null = parentPath ? byPath.get(parentPath) ?? null : null;
  if (parentPath && !parentId) throw new Error('Missing CH1 seed parent directory: ' + parentPath);
  const isDirectory = item.kind === 'directory';
  const mimeType = item.mime ?? (item.kind === 'shortcut' ? 'application/x-virtual-shortcut' : undefined);
  return {
   id: item.id,
   parentId,
   name: baseName(item.path),
   kind: isDirectory ? 'directory' : 'file',
   ...(isDirectory ? {} : { content: item.assetId ? media.get(item.assetId) ?? '' : item.content ?? '', ...(mimeType ? { mimeType } : {}), ...(item.appId ? { defaultAppId: item.appId } : {}) }),
   createdAt: Date.parse(item.createdAt),
   modifiedAt: Date.parse(item.modifiedAt),
   protected: false,
  } satisfies SeedNode;
 });
}

export async function loadCh1VfsSeed(): Promise<SeedNode[]> {
 const media = new Map<string, Blob>();
 await Promise.all(ch1Seed.map(async (item) => {
  if (!item.assetId) return;
  const blob = await loadRuntimeAssetBlob(item.assetId);
  if (blob) media.set(item.assetId, blob);
 }));
 return createCh1VfsSeed(media);
}
