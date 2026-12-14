export interface AudioSubtitleCue { start:number; end:number; text:string; }
export interface AudioSubtitleTrack { sourceSha256:string; cues:readonly AudioSubtitleCue[]; }

/** Captions are evidence about a specific recording, never about its filename. */
export async function matchAudioSubtitles(blob:Blob, track:AudioSubtitleTrack|undefined):Promise<readonly AudioSubtitleCue[]|undefined>{
 if(!track||!blob.size||!globalThis.crypto?.subtle)return undefined;
 if(!/^[a-f0-9]{64}$/i.test(track.sourceSha256))return undefined;
 let previousEnd=0;
 for(const cue of track.cues){
  if(!Number.isFinite(cue.start)||!Number.isFinite(cue.end)||cue.start<previousEnd||cue.end<=cue.start||!cue.text.trim())return undefined;
  previousEnd=cue.end;
 }
 if(!track.cues.length)return undefined;
 const digest=await crypto.subtle.digest('SHA-256',await blob.arrayBuffer());
 const sha256=Array.from(new Uint8Array(digest),value=>value.toString(16).padStart(2,'0')).join('');
 return sha256===track.sourceSha256.toLowerCase()?track.cues:undefined;
}
