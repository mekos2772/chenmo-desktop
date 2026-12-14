import { beforeEach, describe, expect, it, vi } from 'vitest';
import { audioEngine } from '../../engine/audioEngine';
import { getRuntimeAssetUrl } from '../../engine/assetManifest';
import { Ch1Soundscape } from './soundscape';

vi.mock('../../engine/audioEngine', () => ({ audioEngine: {
 decode: vi.fn(), play: vi.fn(), stop: vi.fn(), fade: vi.fn(),
 setBusVolume: vi.fn(), setMasterVolume: vi.fn(),
} }));
vi.mock('../../engine/assetManifest', () => ({ getRuntimeAssetUrl: vi.fn() }));

const cicadas = 'ch01.audio.cicadas';
const tv = 'ch01.audio.tv';
const fan = 'ch01.audio.fan';
const breath = 'ch01.audio.breath';
const keyboard = 'ch01.audio.keyboard-mouse';
const buffer = { duration: 4 } as AudioBuffer;
function deferred<T>() {
 let resolve!: (value: T) => void;
 const promise = new Promise<T>(yes => { resolve = yes; });
 return { promise, resolve };
}

beforeEach(() => {
 vi.resetAllMocks();
 vi.mocked(getRuntimeAssetUrl).mockImplementation(id => id);
 vi.mocked(audioEngine.decode).mockResolvedValue(buffer);
 vi.mocked(audioEngine.play).mockResolvedValue(undefined);
});

describe('CH1 layered soundscape', () => {
 it('applies a pre-start mood after loading, fading in each loop without global gain changes', async () => {
  const scene = new Ch1Soundscape();
  scene.setMood('alone');
  expect(audioEngine.fade).not.toHaveBeenCalled();
  await scene.start();
  expect(audioEngine.play).toHaveBeenCalledTimes(3);
  expect(audioEngine.play).toHaveBeenCalledWith(tv, buffer, 'ambientOutside', { loop: true, volume: 0 });
  expect(audioEngine.fade).toHaveBeenCalledWith(cicadas, 0.155, 2400);
  expect(audioEngine.fade).toHaveBeenCalledWith(tv, 0.07, 2400);
  expect(audioEngine.fade).toHaveBeenCalledWith(fan, 0.32, 2400);
  expect(audioEngine.setBusVolume).not.toHaveBeenCalled();
  expect(audioEngine.setMasterVolume).not.toHaveBeenCalled();
 });

 it('uses the latest mood when decode and play resolve separately', async () => {
  const decoded = deferred<AudioBuffer>();
  const started = deferred<void>();
  vi.mocked(audioEngine.decode).mockReturnValue(decoded.promise);
  vi.mocked(audioEngine.play).mockReturnValue(started.promise);
  const scene = new Ch1Soundscape();
  const starting = scene.start();
  scene.setMood('late');
  decoded.resolve(buffer);
  await Promise.resolve();
  await Promise.resolve();
  expect(audioEngine.play).toHaveBeenCalledTimes(3);
  scene.setMood('uneasy');
  started.resolve();
  await starting;
  expect(audioEngine.fade).toHaveBeenCalledWith(tv, 0.025, 2400);
  expect(audioEngine.fade).toHaveBeenCalledWith(fan, 0.34, 2400);
 });

 it('changes only loop gains with long ramps and ignores duplicate mood updates', async () => {
  const scene = new Ch1Soundscape();
  await scene.start();
  vi.mocked(audioEngine.fade).mockClear();
  vi.mocked(audioEngine.play).mockClear();
  scene.setMood('late');
  expect(audioEngine.fade).toHaveBeenCalledWith(tv, 0.16, 8000);
  scene.setMood('late');
  expect(audioEngine.fade).toHaveBeenCalledTimes(3);
  scene.setMood('alone');
  scene.setMood('uneasy');
  expect(audioEngine.fade).toHaveBeenLastCalledWith(fan, 0.34, 6500);
  expect(audioEngine.play).not.toHaveBeenCalled();
 });

 it('does not start decoded ambience or cues after stop', async () => {
  const decoded = deferred<AudioBuffer>();
  vi.mocked(audioEngine.decode).mockReturnValue(decoded.promise);
  const scene = new Ch1Soundscape();
  const pending = [scene.start(), scene.typing(), scene.breath()];
  scene.stop();
  decoded.resolve(buffer);
  expect(await Promise.all(pending)).toEqual([undefined, undefined, 0]);
  expect(audioEngine.play).not.toHaveBeenCalled();
  await scene.typing();
  expect(await scene.breath()).toBe(0);
  expect(audioEngine.play).not.toHaveBeenCalled();
 });

 it('does not let an old play completion stop or fade replacement loops after restart', async () => {
  const oldPlay = deferred<void>();
  vi.mocked(audioEngine.play).mockReturnValue(oldPlay.promise);
  const scene = new Ch1Soundscape();
  const old = scene.start();
  await Promise.resolve();
  await Promise.resolve();
  expect(audioEngine.play).toHaveBeenCalledTimes(3);
  vi.mocked(audioEngine.play).mockResolvedValue(undefined);
  scene.setMood('alone');
  await scene.start();
  vi.mocked(audioEngine.stop).mockClear();
  vi.mocked(audioEngine.fade).mockClear();
  oldPlay.resolve();
  await old;
  expect(audioEngine.stop).not.toHaveBeenCalled();
  expect(audioEngine.fade).not.toHaveBeenCalled();
 });

 it('coalesces pending loads across rapid starts and preserves the restored mood', async () => {
  const decoded = deferred<AudioBuffer>();
  vi.mocked(audioEngine.decode).mockReturnValue(decoded.promise);
  const scene = new Ch1Soundscape();
  const first = scene.start();
  scene.stop();
  scene.setMood('late');
  const second = scene.start();
  decoded.resolve(buffer);
  await Promise.all([first, second]);
  expect(audioEngine.decode).toHaveBeenCalledTimes(12);
  expect(new Set(vi.mocked(audioEngine.decode).mock.calls.map(call => call[0])).size).toBe(12);
  expect(audioEngine.play).toHaveBeenCalledTimes(3);
  expect(audioEngine.fade).toHaveBeenCalledWith(tv, 0.16, 2400);
 });

 it('preserves outside sound, fades only hardware on shutdown and cannot raise it with mood changes', async () => {
  const scene = new Ch1Soundscape();
  await scene.start();
  vi.mocked(audioEngine.fade).mockClear();
  vi.mocked(audioEngine.stop).mockClear();
  scene.beginShutdown();
  scene.beginShutdown();
  scene.setMood('uneasy');
  expect(audioEngine.fade).toHaveBeenCalledTimes(1);
  expect(audioEngine.fade).toHaveBeenCalledWith(fan, 0, 1900);
  expect(audioEngine.stop).not.toHaveBeenCalled();
  expect(await scene.breath()).toBe(4);
  expect(audioEngine.play).toHaveBeenLastCalledWith(breath, buffer, 'voice', { volume: 0.7 });
 });

 it('never starts hardware decoded after shutdown but still brings in outside ambience', async () => {
  const decoded = deferred<AudioBuffer>();
  vi.mocked(audioEngine.decode).mockReturnValue(decoded.promise);
  const scene = new Ch1Soundscape();
  const pending = scene.start();
  scene.beginShutdown();
  decoded.resolve(buffer);
  await pending;
  expect(audioEngine.play).toHaveBeenCalledTimes(2);
  expect(audioEngine.play).not.toHaveBeenCalledWith(fan, expect.anything(), expect.anything(), expect.anything());
  expect(audioEngine.fade).toHaveBeenCalledWith(cicadas, 0.22, 2400);
 });

 it('cancels hardware awaiting play and does not fade it back in after shutdown', async () => {
  const started = deferred<void>();
  vi.mocked(audioEngine.play).mockReturnValue(started.promise);
  const scene = new Ch1Soundscape();
  const pending = scene.start();
  await Promise.resolve();
  await Promise.resolve();
  vi.mocked(audioEngine.stop).mockClear();
  scene.beginShutdown();
  expect(audioEngine.stop).toHaveBeenCalledWith(fan);
  started.resolve();
  await pending;
  expect(audioEngine.fade).toHaveBeenCalledTimes(2);
  expect(audioEngine.fade).not.toHaveBeenCalledWith(fan, expect.anything(), expect.anything());
 });

 it('does not clean up new one-shots when old cue completions arrive', async () => {
  const scene = new Ch1Soundscape();
  await scene.start();
  const started = deferred<void>();
  vi.mocked(audioEngine.play).mockReturnValue(started.promise);
  const oldBreath = scene.breath();
  const oldTyping = scene.typing();
  await Promise.resolve();
  vi.mocked(audioEngine.play).mockResolvedValue(undefined);
  await scene.start();
  await scene.breath();
  await scene.typing();
  vi.mocked(audioEngine.stop).mockClear();
  started.resolve();
  expect(await oldBreath).toBe(0);
  await oldTyping;
  expect(audioEngine.stop).not.toHaveBeenCalled();
  expect(audioEngine.play).toHaveBeenCalledWith(keyboard, buffer, 'ui', { volume: 0.5 });
 });

 it('keeps missing or failed tracks silent and retries transient decode failures on restart', async () => {
  vi.mocked(getRuntimeAssetUrl).mockImplementation(id => id === tv ? undefined : id);
  vi.mocked(audioEngine.decode).mockRejectedValue(new Error('network'));
  const scene = new Ch1Soundscape();
  await scene.start();
  expect(audioEngine.play).not.toHaveBeenCalled();
  vi.mocked(audioEngine.decode).mockResolvedValue(buffer);
  await scene.start();
  expect(audioEngine.play).toHaveBeenCalledTimes(2);
  expect(audioEngine.fade).toHaveBeenCalledTimes(2);
 });
});
