import {openDB, type DBSchema} from 'idb';
import type {StoryState} from './types';

interface Archive extends DBSchema { slots: {key:string;value:StoryState} }
let connection: ReturnType<typeof openDB<Archive>> | undefined;
function db() {
  connection ??= openDB<Archive>('chenmo-desktop-2008-2026',1,{
    upgrade(database) { if(!database.objectStoreNames.contains('slots'))database.createObjectStore('slots'); },
    terminated(){ connection=undefined; },
  });
  return connection;
}
export async function loadSeries(): Promise<StoryState|undefined> {
  const row = await (await db()).get('slots','current');
  if (row && (row.schema!==1 || row.chapter<2 || row.chapter>9 || !Array.isArray(row.events) || !row.volume || !Array.isArray(row.queue))) {
    throw Error('此存档版本无法载入。原有进度已保留。');
  }
  return row;
}

export function canWrite(saved: StoryState|undefined, next: StoryState) {
  if (!saved) return true;
  if (next.run!==saved.run || next.revision<saved.revision || next.chapter<saved.chapter) return false;
  if (saved.ending && saved.ending!==next.ending) return false;
  if (saved.finished && !next.finished && saved.chapter===next.chapter) return false;
  return true;
}

/** Preserve the single outcome of a run even if an older browser tab has a
 * deferred autosave or another pending confirmation. Write in one transaction. */
export async function saveSeries(next: StoryState, replaceRun=false) {
  const database=await db();
  const tx=database.transaction('slots','readwrite');
  const previous=await tx.store.get('current');
  const retired=!previous && await tx.store.getKey(`archive-${next.run}`);
  if(retired || (!replaceRun && !canWrite(previous,next))) {
    await tx.done;
    throw Error('另一窗口已经保存了更新的进度。请重新载入。');
  }
  await tx.store.put(next,'current');
  await tx.done;
}

export async function leaveSeries(run:string) {
  const database=await db();
  const tx=database.transaction('slots','readwrite');
  const previous=await tx.store.get('current');
  if(previous?.run===run) {
    await tx.store.put(previous,`archive-${run}`);
    await tx.store.delete('current');
  }
  await tx.done;
}
