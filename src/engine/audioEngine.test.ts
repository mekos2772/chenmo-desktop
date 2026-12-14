import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AudioEngine, encodePcm16Wav, resampleAtSpeed, reversePcm } from './audioEngine';
class FakeNode {
 connections = new Set<unknown>();
 connect = vi.fn((node: unknown) => { this.connections.add(node); return node; });
 disconnect = vi.fn(() => this.connections.clear());
}
class FakeGain extends FakeNode {
 gain = {
  value: 1,
  setTargetAtTime: vi.fn((value: number) => { this.gain.value = value; }),
  cancelScheduledValues: vi.fn(),
  setValueAtTime: vi.fn((value: number) => { this.gain.value = value; }),
  linearRampToValueAtTime: vi.fn(),
 };
}
class FakeBufferSource extends FakeNode {
 buffer: AudioBuffer | null = null;
 loop = false;
 onended: (() => void) | null = null;
 start = vi.fn();
 stop = vi.fn();
}
class FakeContext {
 static instances: FakeContext[] = [];
 state: AudioContextState = 'running';
 currentTime = 0;
 destination = new FakeNode();
 gains: FakeGain[] = [];
 mediaSources: FakeNode[] = [];
 bufferSources: FakeBufferSource[] = [];
 captured = new Set<HTMLMediaElement>();
 constructor() { FakeContext.instances.push(this); }
 createGain() { const node = new FakeGain(); this.gains.push(node); return node; }
 createMediaElementSource = vi.fn((element: HTMLMediaElement) => {
  if (this.captured.has(element)) throw new Error('Media element already captured');
  this.captured.add(element);
  const node = new FakeNode(); this.mediaSources.push(node); return node;
 });
 createBufferSource() { const node = new FakeBufferSource(); this.bufferSources.push(node); return node; }
 resume = vi.fn(async () => { this.state = 'running'; });
 suspend = vi.fn(async () => { this.state = 'suspended'; });
 close = vi.fn(async () => { this.state = 'closed'; });
}
class FakeMedia {
 src = 'first.wav';
 paused = true;
 ended = false;
 currentTime = 0;
 volume = 0.75;
 getAttribute(name: string) { return name === 'src' ? this.src : null; }
 pause = vi.fn(() => { this.paused = true; });
 play = vi.fn(async () => { this.paused = false; this.ended = false; });
 get element() { return this as unknown as HTMLMediaElement; }
}
function deferred<T>() {
 let resolve!: (value: T) => void;
 let reject!: (reason: unknown) => void;
 const promise = new Promise<T>((yes, no) => { resolve = yes; reject = no; });
 return { promise, resolve, reject };
}

describe('media audio lifecycle', () => {
 let engine: AudioEngine;
 beforeEach(() => {
  FakeContext.instances = [];
  vi.stubGlobal('window', { AudioContext: FakeContext });
  engine = new AudioEngine();
 });
 afterEach(() => { engine.dispose(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

 it('routes application and music through independent buses and the master, preserving element volume', async () => {
  engine.setMasterVolume(0.4);
  engine.setBusVolume('application', 0.2);
  const recorder = new FakeMedia();
  const music = new FakeMedia();
  await engine.bindMediaElement(recorder.element, 'application');
  await engine.bindMediaElement(music.element, 'diegeticMusic');
  const context = FakeContext.instances[0];
  expect(context.mediaSources[0].connections).toEqual(new Set([context.gains[5]]));
  expect(context.mediaSources[1].connections).toEqual(new Set([context.gains[6]]));
  expect(context.gains[5].connections).toEqual(new Set([context.gains[0]]));
  expect(context.gains[6].connections).toEqual(new Set([context.gains[0]]));
  expect(context.gains[0].connections).toEqual(new Set([context.destination]));
  expect(context.gains[0].gain.value).toBe(0.4);
  expect(context.gains[5].gain.value).toBe(0.2);
  engine.setMasterVolume(0);
  engine.setBusVolume('diegeticMusic', 0.3);
  expect(context.gains[0].gain.value).toBe(0);
  expect(context.gains[6].gain.value).toBe(0.3);
  expect(music.volume).toBe(0.75);
 });

 it('reuses one source across effect replay and src changes without duplicate connections or playback', async () => {
  const media = new FakeMedia();
  const first = await engine.bindMediaElement(media.element, 'application');
  first();
  media.src = 'edited.wav';
  const second = await engine.bindMediaElement(media.element, 'diegeticMusic');
  const context = FakeContext.instances[0];
  first(); // An old cleanup must not detach the replacement binding.
  expect(context.createMediaElementSource).toHaveBeenCalledTimes(1);
  expect(context.mediaSources[0].connections).toEqual(new Set([context.gains[6]]));
  expect(await engine.playMediaElement(media.element)).toBe(true);
  expect(await engine.playMediaElement(media.element)).toBe(true);
  expect(media.play).toHaveBeenCalledTimes(1);
  second();
  expect(media.paused).toBe(true);
  expect(context.mediaSources[0].connections.size).toBe(0);
  await engine.resume();
  expect(media.play).toHaveBeenCalledTimes(1);
 });

 it('cancels an unfinished binding before creating or connecting a source', async () => {
  await engine.unlock();
  const unlock = deferred<boolean>();
  vi.spyOn(engine, 'unlock').mockReturnValue(unlock.promise);
  const request = new AbortController();
  const media = new FakeMedia();
  const binding = engine.bindMediaElement(media.element, 'application', { signal: request.signal });
  request.abort();
  unlock.resolve(true);
  (await binding)();
  expect(FakeContext.instances[0].createMediaElementSource).not.toHaveBeenCalled();
  expect(await engine.playMediaElement(media.element)).toBe(false);
 });

 it('disconnects a completed binding immediately when its owner is aborted', async () => {
  const media = new FakeMedia();
  const request = new AbortController();
  await engine.bindMediaElement(media.element, 'application', { signal: request.signal });
  await engine.playMediaElement(media.element);
  request.abort();
  expect(media.paused).toBe(true);
  expect(FakeContext.instances[0].mediaSources[0].connections.size).toBe(0);
  await engine.suspend();
  await engine.resume();
  expect(media.play).toHaveBeenCalledTimes(1);
 });

 it('resumes only media that was playing, preserving its position across repeated suspend calls', async () => {
  const playing = new FakeMedia();
  const paused = new FakeMedia();
  const ended = new FakeMedia();
  ended.paused = false; ended.ended = true;
  for (const media of [playing, paused, ended]) await engine.bindMediaElement(media.element, 'application');
  await engine.playMediaElement(playing.element);
  playing.currentTime = 7;
  await engine.suspend();
  await engine.suspend();
  expect(playing.paused).toBe(true);
  expect(playing.currentTime).toBe(7);
  await engine.unlock();
  expect(FakeContext.instances[0].state).toBe('suspended');
  await engine.resume();
  await engine.resume();
  expect(playing.play).toHaveBeenCalledTimes(2);
  expect(playing.currentTime).toBe(7);
  expect(paused.play).not.toHaveBeenCalled();
  expect(ended.play).not.toHaveBeenCalled();
 });

 it('stops only the requested bus and clears its pending resume while outside ambience continues', async () => {
  const recorder = new FakeMedia();
  const music = new FakeMedia();
  await engine.play('cicadas', { duration: 20 } as AudioBuffer, 'ambientOutside', { loop: true });
  await engine.bindMediaElement(recorder.element, 'application');
  await engine.bindMediaElement(music.element, 'diegeticMusic');
  await engine.playMediaElement(recorder.element);
  await engine.playMediaElement(music.element);
  recorder.currentTime = 12;
  music.currentTime = 9;
  await engine.suspend();
  engine.stopBus('application');
  await engine.resume();
  expect(recorder.paused).toBe(true);
  expect(recorder.currentTime).toBe(0);
  expect(recorder.play).toHaveBeenCalledTimes(1);
  expect(music.paused).toBe(false);
  expect(music.currentTime).toBe(9);
  expect(FakeContext.instances[0].bufferSources[0].stop).not.toHaveBeenCalled();
  engine.stopBus('diegeticMusic');
  expect(music.paused).toBe(true);
  expect(music.currentTime).toBe(0);
 });

 it('invalidates bindings still waiting for unlock when their bus is stopped', async () => {
  await engine.unlock();
  const unlock = deferred<boolean>();
  vi.spyOn(engine, 'unlock').mockReturnValue(unlock.promise);
  const media = new FakeMedia();
  const binding = engine.bindMediaElement(media.element, 'application');
  engine.stopBus('application');
  unlock.resolve(true);
  await binding;
  expect(FakeContext.instances[0].createMediaElementSource).not.toHaveBeenCalled();
  expect(await engine.playMediaElement(media.element)).toBe(false);
 });

 it('does not restore an obsolete src or a released source on resume', async () => {
  const media = new FakeMedia();
  const release = await engine.bindMediaElement(media.element, 'application');
  await engine.playMediaElement(media.element);
  await engine.suspend();
  media.src = 'replacement.wav';
  await engine.resume();
  expect(media.play).toHaveBeenCalledTimes(1);
  expect(media.paused).toBe(true);
  await engine.playMediaElement(media.element);
  await engine.suspend();
  release();
  await engine.resume();
  expect(media.play).toHaveBeenCalledTimes(2);
  expect(media.paused).toBe(true);
 });

 it('honors an explicit pause during suspension and keeps newly bound media paused', async () => {
  const first = new FakeMedia();
  const second = new FakeMedia();
  await engine.bindMediaElement(first.element, 'application');
  await engine.playMediaElement(first.element);
  await engine.suspend();
  engine.pauseMediaElement(first.element);
  await engine.bindMediaElement(second.element, 'diegeticMusic');
  expect(await engine.playMediaElement(second.element)).toBe(false);
  expect(FakeContext.instances[0].state).toBe('suspended');
  await engine.resume();
  expect(first.play).toHaveBeenCalledTimes(1);
  expect(second.play).not.toHaveBeenCalled();
 });

 it('cancels an in-flight play on stop and reports current playback failures', async () => {
  const media = new FakeMedia();
  await engine.bindMediaElement(media.element, 'application');
  const pending = deferred<void>();
  media.play.mockImplementationOnce(() => { media.paused = false; return pending.promise; });
  const play = engine.playMediaElement(media.element);
  engine.stopBus('application');
  pending.resolve();
  expect(await play).toBe(false);
  expect(media.paused).toBe(true);
  media.play.mockRejectedValueOnce(new Error('unsupported format'));
  await expect(engine.playMediaElement(media.element)).rejects.toThrow('unsupported format');
 });

 it('does not revive a play request still preparing when the game suspends and resumes', async () => {
  const media = new FakeMedia();
  await engine.bindMediaElement(media.element, 'application');
  const ready = deferred<void>();
  const play = engine.playMediaElement(media.element, { bus: 'application', ready: ready.promise, isCurrent: () => true });
  await engine.suspend();
  await engine.resume();
  ready.resolve();
  expect(await play).toBe(false);
  expect(media.play).not.toHaveBeenCalled();
 });

 it('cancels prepared playback on explicit pause or stopBus without affecting another bus', async () => {
  const media = new FakeMedia();
  await engine.bindMediaElement(media.element, 'application');
  const firstReady = deferred<void>();
  let current = true;
  const first = engine.playMediaElement(media.element, { bus: 'application', ready: firstReady.promise, isCurrent: () => current });
  current = false;
  firstReady.resolve();
  expect(await first).toBe(false);
  const secondReady = deferred<void>();
  const second = engine.playMediaElement(media.element, { bus: 'application', ready: secondReady.promise, isCurrent: () => true });
  engine.stopBus('application');
  secondReady.resolve();
  expect(await second).toBe(false);
  const thirdReady = deferred<void>();
  const third = engine.playMediaElement(media.element, { bus: 'application', ready: thirdReady.promise, isCurrent: () => true });
  engine.stopBus('diegeticMusic');
  thirdReady.resolve();
  expect(await third).toBe(true);
  expect(media.play).toHaveBeenCalledTimes(1);
 });

 it('shares pending playback across repeated play requests and does not resume an attempt that never started', async () => {
  const media = new FakeMedia();
  await engine.bindMediaElement(media.element, 'application');
  const pending = deferred<void>();
  media.play.mockImplementationOnce(() => { media.paused = false; return pending.promise; });
  const first = engine.playMediaElement(media.element);
  const second = engine.playMediaElement(media.element);
  expect(media.play).toHaveBeenCalledTimes(1);
  await engine.suspend();
  pending.resolve();
  expect(await first).toBe(false);
  expect(await second).toBe(false);
  await engine.resume();
  expect(media.play).toHaveBeenCalledTimes(1);
 });

 it('reports failed resume playback and ignores a resume superseded by another suspend', async () => {
  const media = new FakeMedia();
  const onError = vi.fn();
  await engine.bindMediaElement(media.element, 'application', { onError });
  await engine.playMediaElement(media.element);
  await engine.suspend();
  media.play.mockRejectedValueOnce(new Error('playback denied'));
  await engine.resume();
  expect(onError).toHaveBeenCalledTimes(1);
  await engine.playMediaElement(media.element);
  await engine.suspend();
  const pending = deferred<void>();
  FakeContext.instances[0].resume.mockImplementationOnce(() => pending.promise);
  const resume = engine.resume();
  await engine.suspend();
  pending.resolve();
  await resume;
  expect(media.play).toHaveBeenCalledTimes(3);
  expect(media.paused).toBe(true);
 });

 it('disposes bound and still-pending media without restoring playback', async () => {
  const playing = new FakeMedia();
  await engine.bindMediaElement(playing.element, 'application');
  await engine.playMediaElement(playing.element);
  const context = FakeContext.instances[0];
  const unlock = deferred<boolean>();
  vi.spyOn(engine, 'unlock').mockReturnValue(unlock.promise);
  const pending = engine.bindMediaElement(new FakeMedia().element, 'diegeticMusic');
  engine.dispose();
  unlock.resolve(true);
  await pending;
  expect(playing.paused).toBe(true);
  expect(context.mediaSources[0].connections.size).toBe(0);
  expect(context.createMediaElementSource).toHaveBeenCalledTimes(1);
  expect(context.close).toHaveBeenCalledTimes(1);
 });
});

describe('buffer playback and fades', () => {
 let engine: AudioEngine;
 const buffer = { duration: 30 } as AudioBuffer;
 beforeEach(() => {
  FakeContext.instances = [];
  vi.stubGlobal('window', { AudioContext: FakeContext });
  engine = new AudioEngine();
 });
 afterEach(() => { engine.dispose(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

 it('plays one bounded physical attack on the UI bus with a click-free envelope', async () => {
  await engine.play('key', buffer, 'ui', { offset: 0.194, duration: 0.09, volume: 3 });
  const context = FakeContext.instances[0];
  expect(context.bufferSources[0].start).toHaveBeenCalledWith(0, 0.194, 0.09);
  expect(context.gains[7].connections).toEqual(new Set([context.gains[3]]));
  expect(context.gains[7].gain.linearRampToValueAtTime).toHaveBeenLastCalledWith(0, 0.09);
 });
 it('drops a physical attack when its caller becomes inactive during unlock', async () => {
  await engine.unlock(); const unlock = deferred<boolean>(); let active = true;
  vi.spyOn(engine, 'unlock').mockReturnValue(unlock.promise);
  const pending = engine.play('key', buffer, 'ui', { duration: 0.09, isCurrent: () => active });
  active = false; unlock.resolve(true); await pending;
  expect(FakeContext.instances[0].bufferSources).toHaveLength(0);
 });
 it('does not replay queued physical attacks after pause and resume', async () => {
  await engine.unlock(); const unlock = deferred<boolean>();
  const spy = vi.spyOn(engine, 'unlock').mockReturnValue(unlock.promise);
  const pending = engine.play('key', buffer, 'ui', { duration: 0.09 });
  await engine.suspend(); await engine.resume(); unlock.resolve(true); await pending; spy.mockRestore();
  expect(FakeContext.instances[0].bufferSources).toHaveLength(0);
 });
 it('cancels a pending start when stopped before unlock', async () => {
  await engine.unlock();
  const unlock = deferred<boolean>();
  vi.spyOn(engine, 'unlock').mockReturnValue(unlock.promise);
  const pending = engine.play('fan', buffer, 'hardware', { loop: true });
  engine.stop('fan');
  unlock.resolve(true);
  await pending;
  expect(FakeContext.instances[0].bufferSources).toHaveLength(0);
 });

 it('keeps the newest same-ID request when unlocks resolve out of order', async () => {
  await engine.unlock();
  const oldUnlock = deferred<boolean>();
  vi.spyOn(engine, 'unlock').mockReturnValueOnce(oldUnlock.promise).mockResolvedValue(true);
  const old = engine.play('fan', buffer, 'hardware', { volume: 0.1 });
  await engine.play('fan', buffer, 'hardware', { volume: 0.3 });
  const context = FakeContext.instances[0];
  oldUnlock.resolve(true);
  await old;
  expect(context.bufferSources).toHaveLength(1);
  expect(context.bufferSources[0].stop).not.toHaveBeenCalled();
  expect(context.gains[7].gain.value).toBe(0.3);
 });

 it('cancels pending starts only on the stopped bus', async () => {
  await engine.unlock();
  const unlock = deferred<boolean>();
  vi.spyOn(engine, 'unlock').mockReturnValue(unlock.promise);
  const fan = engine.play('fan', buffer, 'hardware');
  const outside = engine.play('cicadas', buffer, 'ambientOutside');
  engine.stopBus('hardware');
  unlock.resolve(true);
  await Promise.all([fan, outside]);
  const context = FakeContext.instances[0];
  expect(context.bufferSources).toHaveLength(1);
  expect(context.gains[7].connections).toEqual(new Set([context.gains[1]]));
 });

 it('does not let a disposed request populate a replacement context', async () => {
  await engine.unlock();
  const oldUnlock = deferred<boolean>();
  const unlock = vi.spyOn(engine, 'unlock').mockReturnValueOnce(oldUnlock.promise);
  const old = engine.play('fan', buffer, 'hardware');
  engine.dispose();
  unlock.mockRestore();
  await engine.play('fan', buffer, 'hardware', { volume: 0.3 });
  oldUnlock.resolve(true);
  await old;
  expect(FakeContext.instances[0].bufferSources).toHaveLength(0);
  expect(FakeContext.instances[1].bufferSources).toHaveLength(1);
  expect(FakeContext.instances[1].bufferSources[0].stop).not.toHaveBeenCalled();
 });

 it('retargets a ramp from its interpolated value and preserves the target on track resume', async () => {
  await engine.play('fan', buffer, 'hardware', { loop: true, volume: 0.2 });
  const context = FakeContext.instances[0];
  const gain = context.gains[7].gain;
  engine.fade('fan', 0.6, 4000);
  context.currentTime = 2;
  engine.fade('fan', 0.1, 2000);
  expect(gain.setValueAtTime).toHaveBeenLastCalledWith(0.4, 2);
  expect(gain.linearRampToValueAtTime).toHaveBeenLastCalledWith(0.1, 4);
  context.currentTime = 5;
  engine.fade('fan', 0.3, 0);
  engine.fade('fan', 0.25, 1000);
  expect(gain.setValueAtTime).toHaveBeenLastCalledWith(0.3, 5);
  engine.pauseTrack('fan');
  await engine.resumeTrack('fan');
  expect(context.gains[8].gain.value).toBe(0.25);
 });

 it('keeps fades below independently controlled buses and master while media plays', async () => {
  engine.setMasterVolume(0.4);
  engine.setBusVolume('ambientOutside', 0.25);
  const media = new FakeMedia();
  await engine.bindMediaElement(media.element, 'application');
  await engine.playMediaElement(media.element);
  await engine.play('cicadas', buffer, 'ambientOutside', { loop: true, volume: 0.2 });
  engine.fade('cicadas', 0.1, 6000);
  const context = FakeContext.instances[0];
  expect(context.gains[0].gain.value).toBe(0.4);
  expect(context.gains[1].gain.value).toBe(0.25);
  expect(context.gains[7].connections).toEqual(new Set([context.gains[1]]));
  expect(media.volume).toBe(0.75);
  expect(media.paused).toBe(false);
  expect(context.mediaSources[0].connections).toEqual(new Set([context.gains[5]]));
  await engine.suspend();
  await engine.resume();
  expect(context.bufferSources).toHaveLength(1);
  expect(media.play).toHaveBeenCalledTimes(2);
 });
});

describe('PCM editing',()=>{
 it('changes duration at half and double speed',()=>{const samples=new Float32Array([0,0.5,1,0.5,0]);expect(resampleAtSpeed(samples,0.5).length).toBe(10);expect(resampleAtSpeed(samples,2).length).toBe(3);});
 it('reverses samples without changing the original',()=>{const input=new Float32Array([0,0.25,-1]);expect(Array.from(reversePcm(input))).toEqual([-1,0.25,0]);expect(Array.from(input)).toEqual([0,0.25,-1]);});
 it('encodes a valid little-endian PCM16 WAV header and samples',()=>{const wav=encodePcm16Wav({channels:[new Float32Array([-1,0,1])],sampleRate:8000});const view=new DataView(wav);const tag=(start:number,length:number)=>String.fromCharCode(...new Uint8Array(wav,start,length));expect(tag(0,4)).toBe('RIFF');expect(tag(8,4)).toBe('WAVE');expect(tag(36,4)).toBe('data');expect(view.getUint32(24,true)).toBe(8000);expect(view.getUint32(40,true)).toBe(6);expect(view.getInt16(44,true)).toBe(-32768);expect(view.getInt16(48,true)).toBe(32767);});
 it('rejects channels with different lengths',()=>{expect(()=>encodePcm16Wav({channels:[new Float32Array(1),new Float32Array(2)],sampleRate:44100})).toThrow();});
});
