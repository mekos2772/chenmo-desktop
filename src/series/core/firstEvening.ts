import type {CompletedChapterArchive} from '../../engine/sessionSaveService';
import type {GameFile} from '../../apps/contracts';
import type {OoSnapshot} from '../../engine/computerTypes';
import {ooAuthorName} from '../../engine/computerTypes';
import {emptyStory,localStamp} from './story';
import type {Entry,Facts,Thread} from './types';

export interface FirstEvening {
  facts: Facts; threads: Record<string,Thread>; gentle:boolean; captions:boolean; volumeLevel:number;
}
export function captureEvening(files:GameFile[],oo:OoSnapshot,options:Pick<FirstEvening,'gentle'|'captions'|'volumeLevel'>): FirstEvening {
  const facts:Facts={};
  const names = {chair:'chair-photo',class:'class-photo-1',classroom:'class-photo-2',practice:'practice-recording',unknown:'unknown-recording',diary:'diary',family:'family-photo'};
  for (const [key,id] of Object.entries(names)) {
    const file=files.find(f=>f.id===id && !f.deleted);
    facts[`c1.${key}Available`]=!!file;
    if (file) {
      facts[`c1.${key}Path`]=file.path;
      facts[`c1.${key}Name`]=file.name;
      facts[`c1.${key}Revision`]=file.revision ?? 1;
      if(key==='diary') facts['c1.diary']=file.content ?? '';
    }
  }
  for(const [key,event] of [['seat','seat-promised'],['eraser','eraser-promised'],['sawSmile','video-smile'],['comparedAudio','cough-matched'],['recordingDate','audio-verified']]) {
    facts['c1.'+key]=!!oo.story?.observedEvents?.includes(event);
  }
  const threads:Record<string,Thread>={};
  for(const chat of ['akai','class-3'] as const) {
    const id=chat==='akai'?'qq.yong':'qq.class';
    const messages=oo.messages.filter(m=>(m.conversationId??'akai')===chat&&(m.delivery==='received'||m.delivery==='sent')).map(m=>({
      id:m.id,from:ooAuthorName(m.sender),text:m.text,at:localStamp(m.timeMs),actor:m.sender==='self'?'player' as const:'system' as const,
    }));
    threads[id]={messages,draft:oo.conversations?.[chat]?.draft??'',unread:0};
  }
  return {...options,facts,threads};
}

export function fromEvening(archive:CompletedChapterArchive,evening:FirstEvening) {
  const events:Entry[]=archive.events.filter(e=>!['input.activity','window.focused','window.moved','window.resized'].includes(e.type)).map(e=>({
    chapter:1,seq:e.seq,actor:e.actor,type:e.type,at:localStamp(e.gameTimeMs),target:e.targetId,
    detail:String(e.payload.text ?? e.payload.fileName ?? e.payload.name ?? e.payload.kind ?? ''),
  }));
  const state=emptyStory('run-'+archive.completedAt,{...evening.facts,'c1.chairStage':archive.chairStage,'c1.savedAt':archive.completedAt},events);
  state.threads=evening.threads;state.gentle=evening.gentle;state.captions=evening.captions;state.volumeLevel=evening.volumeLevel;
  return state;
}
