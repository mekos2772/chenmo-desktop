import { describe, expect, it } from 'vitest';
import { matchAudioSubtitles, type AudioSubtitleTrack } from './audioSubtitles';

async function trackFor(blob:Blob):Promise<AudioSubtitleTrack>{
 const digest=await crypto.subtle.digest('SHA-256',await blob.arrayBuffer());
 return {sourceSha256:Array.from(new Uint8Array(digest),value=>value.toString(16).padStart(2,'0')).join(''),cues:[{start:0,end:2,text:'spoken words'}]};
}

describe('audio subtitle identity',()=>{
 it('returns cues only for the exact bytes they describe',async()=>{
  const source=new Blob(['recorded speech']);
  const track=await trackFor(source);
  expect(await matchAudioSubtitles(source,track)).toEqual(track.cues);
  expect(await matchAudioSubtitles(new Blob(['edited or replaced speech']),track)).toBeUndefined();
 });
 it('does not invent cues for missing recordings or absent metadata',async()=>{
  expect(await matchAudioSubtitles(new Blob(['voice']),undefined)).toBeUndefined();
  expect(await matchAudioSubtitles(new Blob(),await trackFor(new Blob()))).toBeUndefined();
 });
 it('rejects overlapping, reversed, empty or nonfinite cue ranges',async()=>{
  const source=new Blob(['voice']);const track=await trackFor(source);
  for(const cues of [[{start:2,end:1,text:'bad'}],[{start:-1,end:2,text:'bad'}],[{start:0,end:Infinity,text:'bad'}],[{start:0,end:1,text:''}],[{start:0,end:2,text:'first'},{start:1,end:3,text:'overlap'}]]){
   expect(await matchAudioSubtitles(source,{...track,cues})).toBeUndefined();
  }
 });
});
