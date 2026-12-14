import { create } from 'zustand';

export type ShutdownPhase = 'idle' | 'requested' | 'finalLine' | 'confirmDocuments' | 'shuttingDown' | 'ended';
export interface ChapterEvent { id:string; seq:number; chapter:'CH1'; type:string; gameTimeMs:number; actor:'player'|'system'|'anomaly'; targetId?:string; payload:Record<string,string|number|boolean|null>; }
interface Ch1SessionState {
 chairStage:1|2; chairStage1Observed:boolean; chairObservationIds:string[]; observedAnomalyIds:string[];
 diaryReplyPhase:'waiting'|'started'|'completed'|'suppressed'; screensaverUsed:boolean; finalLinePhase:'waiting'|'started'|'completed'; shutdownPhase:ShutdownPhase;
 networkConnected:boolean; gameTimeMs:number; nextEventSeq:number; events:ChapterEvent[];
 setGameTime:(gameTimeMs:number)=>void; beginChairObservation:(id:string)=>1|2; endChairObservation:(id:string)=>void;
 beginDiaryReply:()=>boolean; completeDiaryReply:()=>void; suppressDiaryReply:()=>void; markAnomalySeen:(id:string)=>void;
 consumeScreensaver:()=>boolean; beginShutdown:()=>boolean; beginFinalLine:()=>boolean; completeFinalLine:()=>void; setShutdownPhase:(phase:ShutdownPhase)=>void; setNetworkConnected:(connected:boolean)=>void;
 record:(type:string,actor:ChapterEvent['actor'],gameTimeMs:number,targetId?:string,payload?:ChapterEvent['payload'])=>void; reset:()=>void;
}
const initial:Pick<Ch1SessionState,'chairStage'|'chairStage1Observed'|'chairObservationIds'|'observedAnomalyIds'|'diaryReplyPhase'|'screensaverUsed'|'finalLinePhase'|'shutdownPhase'|'networkConnected'|'gameTimeMs'|'nextEventSeq'|'events'>={
 chairStage:1,chairStage1Observed:false,chairObservationIds:[],observedAnomalyIds:[],diaryReplyPhase:'waiting',screensaverUsed:false,finalLinePhase:'waiting',shutdownPhase:'idle',networkConnected:false,gameTimeMs:0,nextEventSeq:1,events:[],
};
export const useCh1Session=create<Ch1SessionState>((set,get)=>({
 ...initial,
 setGameTime:(gameTimeMs)=>set({gameTimeMs}),
 beginChairObservation:(id)=>{const state=get();if(!state.chairObservationIds.includes(id)){const observedAnomalyIds=state.chairStage===1&&!state.observedAnomalyIds.includes('chair.photo')?[...state.observedAnomalyIds,'chair.photo']:state.observedAnomalyIds;set({chairObservationIds:[...state.chairObservationIds,id],chairStage1Observed:state.chairStage1Observed||state.chairStage===1,observedAnomalyIds});}return state.chairStage;},
 endChairObservation:(id)=>set((state)=>{const chairObservationIds=state.chairObservationIds.filter(item=>item!==id);const chairStage=state.chairStage===1&&state.chairStage1Observed&&chairObservationIds.length===0?2:state.chairStage;return{chairObservationIds,chairStage};}),
 beginDiaryReply:()=>{if(get().diaryReplyPhase!=='waiting')return false;set({diaryReplyPhase:'started'});return true;},
 completeDiaryReply:()=>set((state)=>({diaryReplyPhase:'completed',observedAnomalyIds:state.observedAnomalyIds.includes('diary.reply')?state.observedAnomalyIds:[...state.observedAnomalyIds,'diary.reply']})),
 suppressDiaryReply:()=>set((state)=>state.diaryReplyPhase==='waiting'?{diaryReplyPhase:'suppressed'}:state),
 markAnomalySeen:(id)=>set((state)=>state.observedAnomalyIds.includes(id)?state:{observedAnomalyIds:[...state.observedAnomalyIds,id]}),
 consumeScreensaver:()=>{const state=get();if(state.screensaverUsed||state.observedAnomalyIds.length===0)return false;set({screensaverUsed:true});return true;},
 beginShutdown:()=>{if(get().shutdownPhase==='ended')return false;set({shutdownPhase:'requested'});return true;},
 beginFinalLine:()=>{if(get().finalLinePhase!=='waiting')return false;set({finalLinePhase:'started'});return true;},
 completeFinalLine:()=>set({finalLinePhase:'completed'}),
 setShutdownPhase:(shutdownPhase)=>set({shutdownPhase}),
 setNetworkConnected:(networkConnected)=>set({networkConnected}),
 record:(type,actor,gameTimeMs,targetId,payload={})=>set((state)=>{const event:ChapterEvent={id:'ch1-event-'+state.nextEventSeq,seq:state.nextEventSeq,chapter:'CH1',type,gameTimeMs,actor,...(targetId?{targetId}:{}),payload};return{events:[...state.events,event],nextEventSeq:state.nextEventSeq+1};}),
 reset:()=>set(initial),
}));
