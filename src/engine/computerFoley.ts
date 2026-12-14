import { audioEngine } from './audioEngine';
import { getRuntimeAssetUrl } from './assetManifest';

// Short attacks from the existing 2008 keyboard recording. The pointer cue is
// a shortened mechanical attack, not an additional claimed mouse recording.
const keyOffsets = [0.032, 0.194, 0.478, 0.753, 1.021, 1.188];
let nextMount = 0;
let decoded: Promise<AudioBuffer | null> | null = null;
function load() {
  if (!decoded) {
    const url = getRuntimeAssetUrl('ch01.audio.keyboard-mouse');
    if (!url) return Promise.resolve(null);
    decoded = audioEngine.decode(url).catch(() => { decoded = null; return null; });
  }
  return decoded;
}
export function isTypingKey(event: Pick<KeyboardEvent, 'key' | 'code' | 'ctrlKey' | 'metaKey' | 'altKey'>): boolean {
  if (event.ctrlKey || event.metaKey || event.altKey) return false;
  return event.key.length === 1 || ['Enter', 'Backspace', 'Delete', 'Space'].includes(event.key) || (event.key === 'Process' && /^(Key|Digit|Numpad)/.test(event.code));
}

/** Listen only inside the simulated computer. No text or host input is retained. */
export function mountComputerFoley(root: HTMLElement, { isActive }: { isActive: () => boolean }): () => void {
  const prefix = 'computer.foley.' + ++nextMount;
  let alive = true, serial = 0, lastKey = -Infinity, lastPointer = -Infinity;
  let buffer: AudioBuffer | null = null;
  void load().then(value => { if (alive) buffer = value; });
  const current = () => alive && isActive() && document.visibilityState === 'visible';
  function play(pointer: boolean) {
    if (!buffer || !current()) return; // Never replay an old keystroke after loading.
    const now = performance.now();
    if (now - (pointer ? lastPointer : lastKey) < (pointer ? 45 : 48)) return;
    if (pointer) lastPointer = now; else lastKey = now;
    const index = serial++;
    void audioEngine.play(prefix + '.' + (pointer ? 'pointer' : index % 3), buffer, 'ui', {
      offset: pointer ? 0.952 : keyOffsets[index % keyOffsets.length],
      duration: pointer ? 0.035 : 0.09,
      volume: pointer ? 2 : 3,
      isCurrent: current,
    }).catch(() => undefined);
  }
  function keydown(event: KeyboardEvent) {
    if (!event.isTrusted || !isTypingKey(event) || !(event.target instanceof Element)) return;
    const field = event.target.closest('textarea, input, [contenteditable="true"]');
    if (!field || field.closest('[inert]') || field.matches(':disabled,[readonly],[data-foley="video"]')) return;
    if (field instanceof HTMLInputElement && !['text', 'password', 'search', 'email', 'url', 'number', 'tel'].includes(field.type)) return;
    play(false);
  }
  function pointerdown(event: PointerEvent) {
    if (!event.isTrusted || ![0, 2].includes(event.button) || !(event.target instanceof Element)) return;
    const control = event.target.closest('button, input, select, [role="option"], .file-entry');
    if (!control || control.closest('[inert]') || control.matches(':disabled,[aria-disabled="true"]')) return;
    play(true);
  }
  root.addEventListener('keydown', keydown, true);
  root.addEventListener('pointerdown', pointerdown, true);
  return () => {
    alive = false;
    root.removeEventListener('keydown', keydown, true);
    root.removeEventListener('pointerdown', pointerdown, true);
    for (const suffix of ['pointer', '0', '1', '2']) audioEngine.stop(prefix + '.' + suffix);
  };
}
