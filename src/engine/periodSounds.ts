import { audioEngine } from './audioEngine';

/** `logon` is the first-login startup cue; `relogon` is XP's distinct logon sound. */
export type PeriodSoundName = 'startup' | 'logon' | 'relogon' | 'logoff' | 'qqMessage' | 'qqOnline' | 'error' | 'information';

export interface PeriodSoundOptions {
  volume?: number;
  signal?: AbortSignal;
}

export interface PeriodSoundResult {
  /** True once the source was started, not when its last sample finishes. */
  played: boolean;
  /** Decoded duration; schedule narrative timing on the shared story clock. */
  durationMs: number;
}

const SOUNDS: Record<PeriodSoundName, { file: string; volume: number }> = {
  startup: { file: 'xp-startup.wav', volume: 0.5 },
  logon: { file: 'xp-startup.wav', volume: 0.5 },
  relogon: { file: 'xp-logon.wav', volume: 0.5 },
  logoff: { file: 'xp-logoff.wav', volume: 0.5 },
  qqMessage: { file: 'qq-message.mp3', volume: 0.45 },
  qqOnline: { file: 'qq-online.mp3', volume: 0.45 },
  error: { file: 'xp-error.wav', volume: 0.45 },
  information: { file: 'xp-information.wav', volume: 0.4 },
};

const names = Object.keys(SOUNDS) as PeriodSoundName[];
const buffers = new Map<string, Promise<AudioBuffer | null>>();
interface PlaybackRequest {
  id: string;
  controller: AbortController;
  generation: number;
}
// One request per physical cue also prevents startup/logon aliases overlapping.
// Completed sources remain at most one small cancellation record per file until
// replaced/stopped; AudioEngine itself releases ended sources from its tracks.
const requests = new Map<string, PlaybackRequest>();
let generation = 0;
let nextRequest = 0;

function assetUrl(name: PeriodSoundName): string | null {
  if (typeof document === 'undefined') return null;
  return new URL('assets/themes/xp/sounds/period/' + SOUNDS[name].file, document.baseURI).href;
}

function load(name: PeriodSoundName): Promise<AudioBuffer | null> {
  const url = assetUrl(name);
  if (!url) return Promise.resolve(null);
  const cached = buffers.get(url);
  if (cached) return cached;
  const pending = audioEngine.decode(url).catch(() => null);
  buffers.set(url, pending);
  // A transient fetch/decode failure may be retried on the next real event.
  void pending.then(buffer => {
    if (!buffer && buffers.get(url) === pending) buffers.delete(url);
  });
  return pending;
}

/** Call from the user's start/login gesture after unlocking the shared engine. */
export async function preloadPeriodSounds(selected: readonly PeriodSoundName[] = names): Promise<void> {
  await Promise.all(selected.map(load));
}

export async function getPeriodSoundDurationMs(name: PeriodSoundName): Promise<number> {
  return ((await load(name))?.duration ?? 0) * 1000;
}

/**
 * Play one native cue on the shared ui bus. This does not schedule story events.
 * AbortSignal and stopPeriodSounds cancel decoding waiters immediately and also
 * stop already started sources. Shared decoded buffers remain reusable.
 */
export async function playPeriodSound(name: PeriodSoundName, options: PeriodSoundOptions = {}): Promise<PeriodSoundResult> {
  const silent = (): PeriodSoundResult => ({ played: false, durationMs: 0 });
  if (options.signal?.aborted || !assetUrl(name)) return silent();
  const key = SOUNDS[name].file;
  requests.get(key)?.controller.abort();
  const request: PlaybackRequest = {
    id: 'xp.period.' + name + '.' + ++nextRequest,
    controller: new AbortController(),
    generation,
  };
  requests.set(key, request);
  const forwardAbort = () => request.controller.abort();
  options.signal?.addEventListener('abort', forwardAbort, { once: true });
  const cancelled = new Promise<null>(resolve => {
    request.controller.signal.addEventListener('abort', () => {
      options.signal?.removeEventListener('abort', forwardAbort);
      audioEngine.stop(request.id);
      if (requests.get(key) === request) requests.delete(key);
      resolve(null);
    }, { once: true });
  });
  // Recheck after installing the listener as callers can supply an already
  // aborted signal before an asynchronous preload/decode has completed.
  if (options.signal?.aborted) forwardAbort();
  const current = () => !request.controller.signal.aborted && request.generation === generation && requests.get(key) === request;
  const buffer = await Promise.race([load(name), cancelled]);
  if (!buffer || !current()) {
    request.controller.abort();
    return silent();
  }
  const volume = Number.isFinite(options.volume) ? Math.max(0, Math.min(1, options.volume!)) : SOUNDS[name].volume;
  // AudioEngine.play itself awaits AudioContext.resume. The second current()
  // check stops a source even if cancellation happens inside that await.
  const starting = audioEngine.play(request.id, buffer, 'ui', { volume }).then(() => {
    if (current()) return true;
    audioEngine.stop(request.id);
    return false;
  }).catch(() => false);
  const played = await Promise.race([starting, cancelled.then(() => false)]);
  if (!played || !current()) {
    request.controller.abort();
    return silent();
  }
  return { played: true, durationMs: buffer.duration * 1000 };
}

/** Stops these cues, including pending decodes, without muting room/voice tracks. */
export function stopPeriodSounds(): void {
  generation++;
  for (const request of [...requests.values()]) request.controller.abort();
}
