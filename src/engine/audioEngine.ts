export type AudioBusName = 'ambientOutside' | 'hardware' | 'ui' | 'voice' | 'application' | 'diegeticMusic';
export interface PcmClip { channels: Float32Array[]; sampleRate: number; }
export function resampleAtSpeed(input:Float32Array,speed:number):Float32Array {if(!Number.isFinite(speed)||speed<=0)throw new RangeError('speed must be positive');if(input.length===0)return new Float32Array();const length=Math.max(1,Math.round(input.length/speed));const output=new Float32Array(length);for(let i=0;i<length;i++){const source=i*speed;const left=Math.min(Math.floor(source),input.length-1);const right=Math.min(left+1,input.length-1);const fraction=source-left;output[i]=input[left]*(1-fraction)+input[right]*fraction;}return output;}
export function reversePcm(input:Float32Array):Float32Array {const out=new Float32Array(input.length);for(let i=0;i<input.length;i++)out[i]=input[input.length-1-i];return out;}
function ascii(view:DataView,offset:number,value:string):void{for(let i=0;i<value.length;i++)view.setUint8(offset+i,value.charCodeAt(i));}
export function encodePcm16Wav(clip:PcmClip):ArrayBuffer {const channels=clip.channels.length;if(channels<1||channels>32)throw new RangeError('invalid channel count');if(!Number.isInteger(clip.sampleRate)||clip.sampleRate<1)throw new RangeError('invalid sample rate');const samples=clip.channels[0].length;if(clip.channels.some(c=>c.length!==samples))throw new RangeError('channel lengths differ');const dataBytes=samples*channels*2;const buffer=new ArrayBuffer(44+dataBytes);const view=new DataView(buffer);ascii(view,0,'RIFF');view.setUint32(4,36+dataBytes,true);ascii(view,8,'WAVE');ascii(view,12,'fmt ');view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,channels,true);view.setUint32(24,clip.sampleRate,true);view.setUint32(28,clip.sampleRate*channels*2,true);view.setUint16(32,channels*2,true);view.setUint16(34,16,true);ascii(view,36,'data');view.setUint32(40,dataBytes,true);let offset=44;for(let frame=0;frame<samples;frame++)for(let channel=0;channel<channels;channel++){const sample=Math.max(-1,Math.min(1,clip.channels[channel][frame]));view.setInt16(offset,sample<0?Math.round(sample*32768):Math.round(sample*32767),true);offset+=2;}return buffer;}
interface Track {source:AudioBufferSourceNode;gain:GainNode;bus:AudioBusName;buffer:AudioBuffer;startedAt:number;offset:number;loop:boolean;volume:number;fade?:{from:number;to:number;startedAt:number;endsAt:number};}
const busNames:AudioBusName[]=['ambientOutside','hardware','ui','voice','application','diegeticMusic'];
interface BoundMedia {
 source: MediaElementAudioSourceNode;
 bus: AudioBusName;
 resumeSource: string | null;
 playRequest: number;
 pendingPlay: Promise<boolean> | null;
 onError?: () => void;
 release: () => void;
}
// A media element may only be captured once, including after an effect is replayed.
const mediaSources = new WeakMap<HTMLMediaElement, { context: AudioContext; source: MediaElementAudioSourceNode }>();
export class AudioEngine {
 private context:AudioContext|null=null; private master:GainNode|null=null; private buses=new Map<AudioBusName,GainNode>(); private tracks=new Map<string,Track>(); private busVolume=new Map<AudioBusName,number>(busNames.map(name=>[name,1])); private masterVolume=1;
 private media = new Map<HTMLMediaElement, BoundMedia>();
 private suspended = false;
 private lifecycle = 0;
 private disposalVersion = 0;
 private busStops = new Map<AudioBusName, number>();
 private pendingTracks = new Map<string, object>();
 async unlock():Promise<boolean>{if(typeof window==='undefined')return false;const AudioContextCtor=window.AudioContext;if(!AudioContextCtor)return false;if(!this.context){this.context=new AudioContextCtor();this.master=this.context.createGain();this.master.gain.value=this.masterVolume;this.master.connect(this.context.destination);for(const name of busNames){const gain=this.context.createGain();gain.gain.value=this.busVolume.get(name)??1;gain.connect(this.master);this.buses.set(name,gain);}}if(this.context.state==='suspended'&&!this.suspended)await this.context.resume();return true;}
 async decode(url:string):Promise<AudioBuffer>{if(!await this.unlock()||!this.context)throw new Error('Audio is unavailable until a browser AudioContext can be created');const response=await fetch(url);if(!response.ok)throw new Error('Audio request failed: '+response.status);return this.context.decodeAudioData(await response.arrayBuffer());}
 async play(id:string,buffer:AudioBuffer,bus:AudioBusName,options:{loop?:boolean;volume?:number;offset?:number;duration?:number;isCurrent?:()=>boolean}={}):Promise<void>{
  // Short physical cues must never queue across a pause or an async unlock.
  const lifecycle = this.lifecycle;
  if (options.duration !== undefined && this.suspended) return;
  const request = {};
  const stopped = this.busStops.get(bus) ?? 0;
  const version = this.disposalVersion;
  this.pendingTracks.set(id, request);
  try {
   const available = await this.unlock();
   if (this.pendingTracks.get(id) !== request || stopped !== (this.busStops.get(bus) ?? 0) || version !== this.disposalVersion) return;
   if (options.isCurrent && !options.isCurrent()) return;
   if (options.duration !== undefined && (this.suspended || lifecycle !== this.lifecycle)) return;
   if (!available || !this.context) throw new Error('Audio is unavailable');
   this.stop(id);
   const source = this.context.createBufferSource();
   const gain = this.context.createGain();
   const offset = Math.max(0, Math.min(options.offset ?? 0, Math.max(0, buffer.duration - 0.001)));
   source.buffer = buffer;
   source.loop = options.loop ?? false;
   gain.gain.value = options.volume ?? 1;
   source.connect(gain);
   gain.connect(this.buses.get(bus)!);
   const track: Track = { source, gain, bus, buffer, startedAt: this.context.currentTime, offset, loop: source.loop, volume: gain.gain.value };
   this.tracks.set(id, track);
   source.onended = () => {
    if (this.tracks.get(id) === track) this.tracks.delete(id);
    source.disconnect();
    gain.disconnect();
   };
   if (options.duration === undefined) source.start(0, offset);
   else {
    const duration = Math.max(0.001, Math.min(options.duration, buffer.duration - offset));
    const now = this.context.currentTime;
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(options.volume ?? 1, now + Math.min(0.002, duration / 2));
    gain.gain.setValueAtTime(options.volume ?? 1, now + Math.max(duration / 2, duration - 0.006));
    gain.gain.linearRampToValueAtTime(0, now + duration);
    source.start(0, offset, duration);
   }
  } finally {
   if (this.pendingTracks.get(id) === request) this.pendingTracks.delete(id);
  }
 }
 stop(id:string):void{this.pendingTracks.delete(id);const track=this.tracks.get(id);if(!track)return;this.tracks.delete(id);try{track.source.stop();}catch{}track.source.disconnect();track.gain.disconnect();}
 stopBus(bus:AudioBusName):void{
  this.busStops.set(bus, (this.busStops.get(bus) ?? 0) + 1);
  for(const [id,track] of this.tracks)if(track.bus===bus)this.stop(id);
  for (const [element, media] of this.media) if (media.bus === bus) {
   this.pauseMediaElement(element);
   try { element.currentTime = 0; } catch { /* Metadata may not be available yet. */ }
  }
 }
 async bindMediaElement(element: HTMLMediaElement, bus: AudioBusName, options: { signal?: AbortSignal; onError?: () => void } = {}): Promise<() => void> {
  const { signal, onError } = options;
  const stopped = this.busStops.get(bus) ?? 0;
  const version = this.disposalVersion;
  if (signal?.aborted) return () => {};
  const available = await this.unlock();
  if (signal?.aborted || version !== this.disposalVersion || stopped !== (this.busStops.get(bus) ?? 0)) return () => {};
  if (!available || !this.context) throw new Error('Audio is unavailable');
  let cached = mediaSources.get(element);
  if (cached && cached.context !== this.context) throw new Error('This media element belongs to a closed audio context');
  if (!cached) {
   cached = { context: this.context, source: this.context.createMediaElementSource(element) };
   mediaSources.set(element, cached);
  }
  this.media.get(element)?.release();
  const media: BoundMedia = { source: cached.source, bus, resumeSource: null, playRequest: 0, pendingPlay: null, onError, release: () => {} };
  const release = () => {
   signal?.removeEventListener('abort', release);
   if (this.media.get(element) !== media) return;
   this.pauseMediaElement(element);
   this.media.delete(element);
   media.source.disconnect();
  };
  media.release = release;
  media.source.connect(this.buses.get(bus)!);
  this.media.set(element, media);
  signal?.addEventListener('abort', release, { once: true });
  return release;
 }
 async playMediaElement(element: HTMLMediaElement, preparation?: { bus: AudioBusName; ready: Promise<unknown>; isCurrent: () => boolean }): Promise<boolean> {
  if (this.suspended) return false;
  if (preparation) {
   const lifecycle = this.lifecycle;
   const stopped = this.busStops.get(preparation.bus) ?? 0;
   await this.unlock();
   await preparation.ready;
   if (lifecycle !== this.lifecycle || stopped !== (this.busStops.get(preparation.bus) ?? 0) || !preparation.isCurrent()) return false;
  }
  const media = this.media.get(element);
  if (!media || this.suspended) return false;
  if (media.pendingPlay) return media.pendingPlay;
  if (!element.paused && !element.ended) return true;
  const source = element.getAttribute('src');
  const request = ++media.playRequest;
  const current = () => this.media.get(element) === media && request === media.playRequest && source === element.getAttribute('src') && !this.suspended;
  const pending = (async () => {
   try { await element.play(); }
   catch (error) { if (current()) throw error; return false; }
   return current();
  })();
  media.pendingPlay = pending;
  try { return await pending; }
  finally { if (media.pendingPlay === pending) media.pendingPlay = null; }
 }
 pauseMediaElement(element: HTMLMediaElement): void {
  const media = this.media.get(element);
  if (media) { media.resumeSource = null; media.playRequest++; media.pendingPlay = null; }
  element.pause();
 }
 pauseTrack(id:string):void{const track=this.tracks.get(id);if(!track||!this.context)return;const elapsed=this.context.currentTime-track.startedAt;track.offset=track.loop?((track.offset+elapsed)%track.buffer.duration):Math.min(track.offset+elapsed,track.buffer.duration);this.stop(id);this.tracks.set(id,{...track,offset:track.offset,source:track.source,gain:track.gain});}
 async resumeTrack(id:string):Promise<void>{const track=this.tracks.get(id);if(!track)return;await this.play(id,track.buffer,track.bus,{loop:track.loop,volume:track.volume,offset:track.offset});}
 fade(id:string,target:number,durationMs:number):void{
  const track = this.tracks.get(id);
  if (!track || !this.context) return;
  const now = this.context.currentTime;
  const previous = track.fade;
  // Cancelling an unfinished linear ramp removes its endpoint. Calculate the
  // held value before cancelling so a new mood never jumps back to its start.
  const progress = previous && now < previous.endsAt ? Math.max(0, (now - previous.startedAt) / (previous.endsAt - previous.startedAt)) : 1;
  const current = previous ? previous.from + (previous.to - previous.from) * progress : track.gain.gain.value;
  const volume = Math.max(0, target);
  const end = now + Math.max(0, durationMs) / 1000;
  track.gain.gain.cancelScheduledValues(now);
  track.gain.gain.setValueAtTime(current, now);
  track.gain.gain.linearRampToValueAtTime(volume, end);
  track.volume = volume;
  track.fade = { from: current, to: volume, startedAt: now, endsAt: end };
 }
 setMasterVolume(value:number):void{this.masterVolume=Math.max(0,Math.min(1,value));if(this.master&&this.context)this.master.gain.setTargetAtTime(this.masterVolume,this.context.currentTime,0.015);}
 setBusVolume(bus:AudioBusName,value:number):void{const volume=Math.max(0,Math.min(1,value));this.busVolume.set(bus,volume);const node=this.buses.get(bus);if(node&&this.context)node.gain.setTargetAtTime(volume,this.context.currentTime,0.015);}
 async suspend(): Promise<void> {
  if (!this.suspended) for (const [element, media] of this.media) {
   media.resumeSource = !element.paused && !element.ended && !media.pendingPlay ? element.getAttribute('src') : null;
   media.playRequest++;
   media.pendingPlay = null;
   element.pause();
  }
  this.suspended = true;
  this.lifecycle++;
  if (this.context && this.context.state !== 'closed') await this.context.suspend();
 }
 async resume(): Promise<void> {
  this.suspended = false;
  const lifecycle = ++this.lifecycle;
  if (this.context && this.context.state !== 'closed') await this.context.resume();
  if (this.suspended || lifecycle !== this.lifecycle) return;
  const pending: Promise<unknown>[] = [];
  for (const [element, media] of this.media) {
   const source = media.resumeSource;
   media.resumeSource = null;
   if (source !== null && source === element.getAttribute('src') && element.paused && !element.ended) {
    pending.push(this.playMediaElement(element).catch(() => media.onError?.()));
   }
  }
  await Promise.all(pending);
 }
 getCurrentTime(id:string):number{const track=this.tracks.get(id);if(!track)return 0;if(!this.context)return track.offset;const elapsed=this.context.currentTime-track.startedAt;return track.loop?(track.offset+elapsed)%track.buffer.duration:Math.min(track.offset+elapsed,track.buffer.duration);}
 dispose():void{
  this.lifecycle++;
  this.disposalVersion++;
  this.pendingTracks.clear();
  for (const media of [...this.media.values()]) media.release();
  for(const id of [...this.tracks.keys()])this.stop(id);
  this.buses.clear();this.master?.disconnect();void this.context?.close();this.context=null;this.master=null;
 }
}
export const audioEngine=new AudioEngine();
