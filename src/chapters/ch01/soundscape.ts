import { audioEngine } from '../../engine/audioEngine';
import { getRuntimeAssetUrl } from '../../engine/assetManifest';

export type Ch1SoundscapeMood = 'evening' | 'late' | 'alone' | 'uneasy';

const tracks = [
 { key: 'cicadas', id: 'ch01.audio.cicadas', bus: 'ambientOutside' },
 { key: 'tv', id: 'ch01.audio.tv', bus: 'ambientOutside' },
 { key: 'fan', id: 'ch01.audio.fan', bus: 'hardware' },
] as const;

// The room empties out gradually: the distant TV recedes and the steady PC
// becomes more noticeable. These are track gains, independent of user/bus gain.
// Source RMS: cicadas -25.4, TV -28.9, fan -31.8 dBFS; leave their peaks room.
const moods: Record<Ch1SoundscapeMood, { cicadas: number; tv: number; fan: number; fadeMs: number }> = {
 evening: { cicadas: 0.22, tv: 0.28, fan: 0.28, fadeMs: 6000 },
 late: { cicadas: 0.19, tv: 0.16, fan: 0.30, fadeMs: 8000 },
 alone: { cicadas: 0.155, tv: 0.07, fan: 0.32, fadeMs: 7000 },
 uneasy: { cicadas: 0.115, tv: 0.025, fan: 0.34, fadeMs: 6500 },
};

/** Only plays assets present in the manifest; missing recordings remain silent. */
export class Ch1Soundscape {
 private generation = 0;
 private active = false;
 private shuttingDown = false;
 private mood: Ch1SoundscapeMood = 'evening';
 private playing = new Set<string>();
 private buffers = new Map<string, Promise<AudioBuffer | null>>();

 /** May be set before start or after restoring a save; never restarts a loop. */
 setMood(mood: Ch1SoundscapeMood): void {
  if (this.mood === mood) return;
  this.mood = mood;
  if (!this.active || this.shuttingDown) return;
  const mix = moods[mood];
  for (const track of tracks) if (this.playing.has(track.id)) {
   audioEngine.fade(track.id, mix[track.key], mix.fadeMs);
  }
 }

 private getBuffer(id: string): Promise<AudioBuffer | null> {
  const url = getRuntimeAssetUrl(id);
  if (!url) return Promise.resolve(null);
  let pending = this.buffers.get(id);
  if (!pending) {
   pending = audioEngine.decode(url).catch(() => {
    this.buffers.delete(id); // A later start may retry a transient loading failure.
    return null;
   });
   this.buffers.set(id, pending);
  }
  return pending;
 }

 async start(): Promise<void> {
  this.stop();
  this.active = true;
  this.shuttingDown = false;
  const generation = this.generation;
  // Load the ending cue before the final two-second pause, without playing it.
  void this.getBuffer('ch01.audio.breath');
  void this.getBuffer('ch01.audio.keyboard-mouse');
  for (const name of ['tap0','tap1','tap2','copy0','copy1','copy2','seat']) void this.getBuffer('ch01.echo.' + name);
  await Promise.all(tracks.map(async track => {
   const buffer = await this.getBuffer(track.id);
   if (!buffer || generation !== this.generation || (this.shuttingDown && track.bus === 'hardware')) return;
   try {
    await audioEngine.play(track.id, buffer, track.bus, { loop: true, volume: 0 });
   } catch { return; }
   // stop() cancels the engine's pending play. An old completion must never stop
   // or fade a replacement track with the same ID after a restart/load.
   if (generation !== this.generation || (this.shuttingDown && track.bus === 'hardware')) return;
   this.playing.add(track.id);
   audioEngine.fade(track.id, moods[this.mood][track.key], 2400);
  }));
 }

 async key(name: string): Promise<void> {
  const id = 'ch01.echo.' + name;
  const generation = this.generation;
  const current = () => this.active && !this.shuttingDown && generation === this.generation;
  if (!current()) return;
  const buffer = await this.getBuffer(id);
  if (!buffer || !current()) return;
  const copy = name.startsWith('copy');
  await audioEngine.play(id,buffer,copy ? 'application' : 'ui',{
    volume:copy ? .26 : name === 'seat' ? .16 : .18, duration:buffer.duration, isCurrent:current,
  }).catch(() => {});
 }

 async typing(): Promise<void> {
  if (!this.active) return;
  const generation = this.generation;
  const buffer = await this.getBuffer('ch01.audio.keyboard-mouse');
  if (!buffer || generation !== this.generation) return;
  try { await audioEngine.play('ch01.audio.keyboard-mouse', buffer, 'ui', { volume: 0.5 }); }
  catch { /* Optional room audio must not interrupt the desktop. */ }
 }

 beginShutdown(): void {
  if (!this.active || this.shuttingDown) return;
  this.shuttingDown = true;
  for (const track of tracks) if (track.bus === 'hardware') {
   if (this.playing.has(track.id)) audioEngine.fade(track.id, 0, 1900);
   else audioEngine.stop(track.id); // Also cancel a play still waiting for unlock.
  }
 }

 async breath(): Promise<number> {
  if (!this.active) return 0;
  const generation = this.generation;
  const buffer = await this.getBuffer('ch01.audio.breath');
  if (!buffer || generation !== this.generation) return 0;
  try { await audioEngine.play('ch01.audio.breath', buffer, 'voice', { volume: 0.7 }); }
  catch { return 0; }
  return generation === this.generation ? buffer.duration : 0;
 }

 stop(): void {
  this.generation++;
  this.active = false;
  this.playing.clear();
  for (const track of tracks) audioEngine.stop(track.id);
  audioEngine.stop('ch01.audio.breath');
  audioEngine.stop('ch01.audio.keyboard-mouse');
  for (const name of ['tap0','tap1','tap2','copy0','copy1','copy2','seat']) audioEngine.stop('ch01.echo.' + name);
 }
}
