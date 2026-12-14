import { openDB, type DBSchema } from 'idb';
import type { ChapterEvent, ShutdownPhase } from '../chapters/ch01/sessionStore';
import type { WindowState } from './windowStore';
import type { MinesweeperState } from '../apps/minesweeper';
import type { GameFile } from '../apps/contracts';
import type { ComputerSnapshot } from './computerTypes';
import type { FirstEvening } from '../series/core/firstEvening';

export interface ImageSnapshot { file: GameFile; blob?: Blob; }

export interface SessionSnapshot {
 schemaVersion:1;
 storyTimeMs:number;
 gameTimeMs:number;
 chairStage:1|2;
 chairStage1Observed:boolean;
 observedAnomalyIds:string[];
 diaryReplyPhase:'waiting'|'started'|'completed'|'suppressed';
 screensaverUsed:boolean;
 screenSaverActive?:boolean;
 screensaverStage?:1|2;
 finalLinePhase:'waiting'|'started'|'completed';
 shutdownPhase:ShutdownPhase;
 networkConnected:boolean;
 computer?:ComputerSnapshot;
 minesweeper?:MinesweeperState;
 gentleVideo?:boolean;
 desktop?:{positions:Record<string,{x:number;y:number}>;alignToGrid:boolean};
 nextEventSeq:number;
 events:ChapterEvent[];
 windows:WindowState[];
 focusedId:string|null;
 buffers:Record<string,string>;
 dirtyDocuments:Record<string,boolean>;
 audioBuffers?:Record<string,Blob>;
 audioSettings?:{subtitles:boolean;masterVolume:number};
 explorerPaths:Record<string,string>;
 imageStages:Record<string,1|2>;
 imageSnapshots?:Record<string,ImageSnapshot>;
 recordingSnapshots?:Record<string,ImageSnapshot>;
 savedAt:number;
}
export type CompletedChapterArchive = Pick<SessionSnapshot,
 'schemaVersion'|'storyTimeMs'|'gameTimeMs'|'chairStage'|'chairStage1Observed'|'observedAnomalyIds'|
 'diaryReplyPhase'|'screensaverUsed'|'finalLinePhase'|'networkConnected'|'nextEventSeq'|'events'
> & { chapter:'CH1'; completedAt:number; evening?:FirstEvening };
interface SaveDb extends DBSchema { snapshots:{key:string;value:SessionSnapshot|CompletedChapterArchive}; }
const DB_NAME='chenmo-ch1-session-v1';
const STORE='snapshots';
let dbPromise:ReturnType<typeof openDB<SaveDb>>|null=null;
function database(){if(!dbPromise)dbPromise=openDB<SaveDb>(DB_NAME,1,{upgrade(db){if(!db.objectStoreNames.contains(STORE))db.createObjectStore(STORE)}});return dbPromise;}
export async function loadSessionSnapshot():Promise<SessionSnapshot|null>{const db=await database();const record=await db.get(STORE,'active');return record&&'windows' in record?record:null;}
export async function saveSessionSnapshot(snapshot:SessionSnapshot):Promise<void>{if(!Number.isFinite(snapshot.storyTimeMs)||snapshot.schemaVersion!==1)throw new Error('Invalid CH1 save snapshot');const db=await database();await db.put(STORE,{...snapshot,savedAt:Date.now()},'active');}
export async function clearSessionSnapshot():Promise<void>{const db=await database();await db.delete(STORE,'active');}

/** Preserve actual chapter history before removing the resumable slot, in one transaction. */
export async function archiveCompletedChapter(record:Omit<CompletedChapterArchive,'schemaVersion'|'chapter'|'completedAt'>):Promise<void>{
 const db=await database();const transaction=db.transaction(STORE,'readwrite');
 await transaction.store.put({...record,schemaVersion:1,chapter:'CH1',completedAt:Date.now()},'completed-CH1');
 await transaction.store.delete('active');await transaction.done;
}
export async function loadCompletedChapter():Promise<CompletedChapterArchive|null>{const db=await database();const record=await db.get(STORE,'completed-CH1');return record&&'chapter' in record?record:null;}
export async function retireCompletedChapter():Promise<void>{
  const db=await database();const tx=db.transaction(STORE,'readwrite');
  const previous=await tx.store.get('completed-CH1');
  if(previous&&'completedAt' in previous){await tx.store.put(previous,'past-'+previous.completedAt);await tx.store.delete('completed-CH1');}
  await tx.done;
}
