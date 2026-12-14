import type { AudioSubtitleCue } from '../engine/audioSubtitles';
export type { AudioSubtitleCue } from '../engine/audioSubtitles';
export type GameFileKind = 'file' | 'directory' | 'shortcut';
export interface GameFile {
 id: string; revision?: number; path: string; name: string; kind: GameFileKind; mime?: string; appId?: string; content?: string; assetId?: string; createdAt: string; modifiedAt: string; size: number; readOnly: boolean; deleted: boolean;
}
export interface ExplorerProps { currentPath: string; currentDirectoryId: string; items: GameFile[]; onNavigate:(path:string)=>void; onOpen:(file:GameFile)=>void; onCreateText:()=>void; onCreateFolder:()=>void; onDelete:(file:GameFile)=>void; onRename:(file:GameFile,name:string)=>void; onProperties:(file:GameFile)=>void; onCopy:(file:GameFile)=>void; onCut:(file:GameFile)=>void; onPaste:()=>void; onDropFile:(sourceId:string,directoryId:string,operation:'move'|'copy')=>void; }
export interface NotepadProps { fileName:string; onOpen?:()=>void; onNew?:()=>void; value:string; dirty:boolean; onChange:(value:string)=>void; onSave:()=>void; onSaveAs:()=>void; readOnly?:boolean; revealEnd?:string; externalGroup?:string; }
export interface ImageViewerProps { fileName:string; src?:string; image?:Blob; onPrevious?:()=>void; onNext?:()=>void; }
export interface RecorderProps {
 fileName:string; src?:string; original?:Blob; onOpen?:()=>void; subtitles?:readonly AudioSubtitleCue[];
 audioSubtitlesEnabled?:boolean; edited?:Blob; dirty?:boolean; onChange?:(audio:Blob|null)=>void;
 onPlayback?:()=>void; onStop?:()=>void; onSave?:(audio:Blob)=>void|Promise<void>; onSaveAs?:(audio:Blob)=>void|Promise<void>;
 inspectAudio?:(samples:Float32Array,sampleRate:number)=>{start:number;end:number}|undefined;
 onAudition?:(start:number,end:number,duration:number)=>void;
}
