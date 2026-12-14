import type { CameraAction, CameraSession } from '../../engine/ooVideo';

export interface FeedFrame {
  self: 'idle' | 'down' | 'smile' | 'delayed' | 'lean' | 'still';
  frame: number;
  remote: 'idle' | 'leave' | 'connect' | 'return';
  remoteFrame: number;
  event?: CameraAction;
}

/** All offsets are visible scene time. A frame event is submitted only after drawing. */
export function cameraScene(c: CameraSession, ms: number, typingDepth: number, gentle: boolean, echoDepth = 0): FeedFrame {
  const call = c.mode === 'call';
  const idle = Math.floor(ms / 125) % 32;
  const f: FeedFrame = { self: 'idle', frame: idle, remote: 'idle', remoteFrame: Math.floor(ms / 133) % 32 };
  const show = (self: FeedFrame['self'], frame: number, event?: CameraAction) => ({ ...f, self, frame, event });
  if (c.phase === 'frozen') return show('still', 0);
  if (c.phase === 'return') return ms < 1250 ? f : show('smile', Math.min(15, 7 + Math.floor((ms - 1250) / 160)));
  if (c.phase === 'inspect') {
    const approach = ms - 2140;
    if (approach < 0) return f;
    const step = gentle ? 136 : 57;
    if (approach >= 19 * step) return show('still', 0, 'frozen');
    return show('lean', Math.floor(approach / step));
  }
  if (c.phase === 'smile') {
    if (echoDepth > 0) return show('delayed', Math.round(echoDepth * 11));
    const linger = Math.min(2, Math.floor((ms % 3900) / 1700));
    return show('smile', 15 - linger, c.enlarged && ms >= 3700 ? 'inspect' : undefined);
  }
  const look = ms - (call ? 12300 : 5250);
  if (call && ms < 2000) { f.remote = 'connect'; f.remoteFrame = Math.floor(ms / 125); }
  if (call && ms >= 7100 && !c.steppedAway) f.event = 'leaving';
  if (call && ms >= 9250 && look < 2720) {
    f.remote = look < 1520 ? 'leave' : 'return';
    f.remoteFrame = Math.min(11,Math.floor((f.remote === 'leave' ? ms - 9250 : look - 1520) / 100));
  }
  if (look >= 930) return show('smile', Math.min(15, Math.floor((look - 930) / 112)), look >= 2850 ? 'smile' : undefined);
  const lower = Math.max(typingDepth, Math.min(7, look / 55));
  return lower >= 0.5 ? { ...f, self: 'down', frame: Math.round(lower) } : f;
}
