/** Only the receiver of an active transmission can witness an image. */
export type CameraBeat = 'declined' | 'connected' | 'leaving' | 'smile' | 'typing' | 'frozen' | 'hangup';
export type CameraAction = 'accept' | 'decline' | 'test' | 'hangup' | 'expand' | 'shrink'
  | 'leaving' | 'smile' | 'typing' | 'inspect' | 'frozen' | 'dismissStill' | 'interrupt';
export interface CameraSession {
  request?: 'waiting' | 'accepted' | 'declined' | 'expired';
  mode: 'closed' | 'call' | 'local';
  phase: 'normal' | 'smile' | 'inspect' | 'frozen' | 'return';
  enlarged: boolean;
  steppedAway?: boolean;
  noticedTyping?: boolean;
  /** Short, quantized intervals of the imitation already performed. No key data. */
  imitation?: number[];
  portrait?: 'close';
  smile?: 'call' | 'local';
  frozen?: 'call' | 'local';
  still?: 'offered' | 'declined' | 'saved';
  fileId?: string;
  /** A new shot invalidates callbacks from a previous render or closed session. */
  shot: number;
  elapsedMs: number;
}
export const emptyCamera: CameraSession = { mode: 'closed', phase: 'normal', enlarged: false, shot: 0, elapsedMs: 0 };

export function changeCamera(c: CameraSession, action: CameraAction, connected: boolean): CameraSession {
  const cut = (patch: Partial<CameraSession>): CameraSession => ({ ...c, ...patch, shot: c.shot + 1, elapsedMs: 0 });
  if (action === 'interrupt') {
    if (c.mode === 'closed' && c.request !== 'waiting') return c;
    return cut({ mode: 'closed', enlarged: false, request: c.request === 'waiting' ? 'expired' : c.request });
  }
  if (action === 'dismissStill') return c.still === 'offered' ? { ...c, still: 'declined' } : c;
  if (action === 'accept' || action === 'decline') {
    if (!connected || c.request !== 'waiting' || c.mode !== 'closed') return c;
    if (action === 'decline') return { ...c, request: 'declined' };
    return cut({ mode: 'call', request: 'accepted', phase: c.frozen ? 'return' : c.smile ? 'smile' : 'normal', enlarged: false });
  }
  if (action === 'test') {
    if (c.mode !== 'closed') return c;
    return cut({ mode: 'local', enlarged: true, phase: c.frozen ? 'return' : c.smile ? 'inspect' : 'normal' });
  }
  if (c.mode === 'closed') return c;
  if (action === 'hangup') return cut({ mode: 'closed', enlarged: false });
  if (c.mode === 'call' && !connected) return c;
  if (action === 'expand' && !c.enlarged) {
    return c.phase === 'smile' ? cut({ enlarged: true, phase: 'inspect' }) : { ...c, enlarged: true };
  }
  if (action === 'shrink' && c.enlarged) {
    return c.phase === 'inspect' ? cut({ enlarged: false, phase: 'smile' }) : { ...c, enlarged: false };
  }
  if (action === 'leaving' && c.mode === 'call' && c.phase === 'normal' && !c.steppedAway) return { ...c, steppedAway: true };
  if (action === 'typing' && c.phase === 'smile' && c.mode === 'call' && c.smile === 'call' && !c.noticedTyping) return { ...c, noticedTyping: true };
  if (action === 'smile' && c.phase === 'normal' && !c.smile) return cut({ phase: 'smile', smile: c.mode });
  if (action === 'inspect' && c.phase === 'smile' && c.enlarged) return cut({ phase: 'inspect' });
  if (action === 'frozen' && c.phase === 'inspect' && c.enlarged && !c.frozen) return cut({ phase: 'frozen', frozen: c.mode, portrait:'close' });
  return c;
}
