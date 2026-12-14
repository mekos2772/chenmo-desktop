import { audioEngine } from './audioEngine';

/**
 * Authentic Windows XP system sounds (shutdown / recycle / balloon / error).
 * Files live in public/assets/themes/xp/sounds and are routed through the shared "ui" bus so
 * master volume, pause and shutdown mute all behave like every other diegetic sound.
 */
type XpSoundName = 'shutdown' | 'recycle' | 'balloon' | 'exclamation' | 'ding' | 'error';

const FILES: Record<XpSoundName, string> = {
  shutdown: 'xp-shutdown.wav',
  recycle: 'xp-recycle.wav',
  balloon: 'xp-balloon.wav',
  exclamation: 'xp-exclamation.wav',
  ding: 'xp-ding.wav',
  error: 'xp-error.wav',
};

const BASE = new URL('assets/themes/xp/sounds/', document.baseURI).toString();
const cache = new Map<XpSoundName, Promise<AudioBuffer | null>>();

function load(name: XpSoundName): Promise<AudioBuffer | null> {
  const existing = cache.get(name);
  if (existing) return existing;
  const pending = audioEngine.decode(BASE + FILES[name]).catch(() => null);
  cache.set(name, pending);
  return pending;
}

/** Preloads the sounds CH1 actually uses so the first cue is not delayed by decoding. */
export function preloadXpSounds(): void {
  void load('shutdown');
  void load('recycle');
}

/** Returns the decoded duration so the shutdown scene can wait for the system sound. */
export async function getXpSoundDuration(name: XpSoundName): Promise<number> {
  return (await load(name))?.duration ?? 0;
}

export async function playXpSound(name: XpSoundName, volume = 0.55): Promise<boolean> {
  const buffer = await load(name);
  if (!buffer) return false;
  try {
    await audioEngine.play('xp.system.' + name, buffer, 'ui', { volume });
    return true;
  } catch {
    return false;
  }
}
