import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { GameClock } from '../../engine/gameClock';
import { audioEngine } from '../../engine/audioEngine';
import { getRuntimeAssetUrl } from '../../engine/assetManifest';
import type { CameraSession, CameraAction } from '../../engine/ooVideo';
import { cameraScene } from './cameraScene';
import { Cadence } from './cadence';
import { cast } from '../../locales/cast';

interface Props {
  clock: GameClock;
  camera: CameraSession;
  active: boolean;
  editSerial: number;
  echo: (shot: number, gaps: number[]) => void;
  sound: (name: string) => void;
  gentle: boolean;
  subtitles: boolean;
  action: (action: CameraAction, shot: number) => void;
  progress: (shot: number, ms: number) => void;
}
const localSheets = ['chenmo.idle','chenmo.smile','chenmo.down','chenmo.delayed','chenmo.lean','chenmo.close','chenmo.still'];
const sheets = [...localSheets,'akai19.connect','akai19.idle','akai19.leave','akai19.return'];
const images = new Map<string, Promise<HTMLImageElement>>();
function loadSheet(name: string) {
  let pending = images.get(name);
  if (!pending) {
    const image = new Image();
    image.src = getRuntimeAssetUrl('ch01.camera.' + name) ?? '';
    pending = image.decode().then(() => image).catch(error => { images.delete(name); throw error; });
    images.set(name, pending);
  }
  return pending;
}
function draw(target: HTMLCanvasElement | null, image: HTMLImageElement, n: number) {
  if (!target) return;
  const { width, height } = target;
  target.getContext('2d')?.drawImage(image, (n % 4) * width, Math.floor(n / 4) * height, width, height, 0, 0, width, height);
}

/** The canvas receives only project artwork. No host devices or streaming APIs. */
export function CameraFeed(props: Props) {
  const { clock, camera, active, editSerial, subtitles } = props;
  const { mode, shot, phase, enlarged } = camera;
  const me = useRef<HTMLCanvasElement>(null), friend = useRef<HTMLCanvasElement>(null);
  const latest = useRef(props), gesture = useRef(new Cadence());
  const cursor = useRef({ shot, ms: camera.elapsedMs, depth: 0 });
  const [load, setLoad] = useState<'loading' | 'ready' | 'error'>('loading');
  const [caption, setCaption] = useState('');
  const call = mode === 'call';
  useLayoutEffect(() => {
    if (!active || latest.current.camera.shot !== shot) gesture.current = new Cadence();
    if (active && editSerial !== latest.current.editSerial && clock.isRunning && me.current?.getClientRects().length) {
      const tap = gesture.current.edit(clock.getStoryTimeMs());
      if (tap !== undefined) props.sound('tap' + tap);
    }
    latest.current = props;
  });
  useEffect(() => {
    if (!caption) return;
    const stop = clock.schedule(1150, () => setCaption(''));
    return stop;
  }, [caption, clock]);
  useEffect(() => () => { audioEngine.stop('ch1.cam.bump'); }, []);
  useEffect(() => {
    if (!active) return;
    let cancelled = false, stop: (() => void) | undefined;
    if (cursor.current.shot !== shot) cursor.current = { shot, ms: camera.elapsedMs, depth: 0 };
    const position = cursor.current;
    const soundUrl = getRuntimeAssetUrl('ch01.camera.bump');
    const bump = phase === 'inspect' && soundUrl ? audioEngine.decode(soundUrl).catch(() => null) : null;
    const needed = call ? sheets : localSheets;
    void Promise.all(needed.map(loadSheet)).then(loaded => {
      if (cancelled) return;
      const atlas = Object.fromEntries(needed.map((name, index) => [name, loaded[index]]));
      setLoad('ready');
      let last = clock.getStoryTimeMs();
      function tick() {
        const p = latest.current, canvas = me.current;
        if (!canvas || cancelled || p.camera.shot !== shot || !p.active) return;
        const now = clock.getStoryTimeMs();
        const delta = Math.min(125, Math.max(0, now - last));
        last = now;
        const rect = canvas.getBoundingClientRect();
        const center = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
        if (!clock.isRunning || !rect.width || !center?.closest('.oo-camera-self') || !document.hasFocus()) {
          gesture.current = new Cadence(); stop = clock.schedule(100, tick); return;
        }
        const { typing, depth, tap, gaps } = gesture.current.sample(now);
        // Hold the downcast eyes while the player types. The look back waits for a pause.
        const cue = call ? 12300 : 5250;
        const reading = phase === 'normal' && position.ms >= cue && position.ms <= cue + 930;
        const midEdit = phase === 'inspect' && position.ms < 2140;
        if (!typing || !(reading || midEdit)) position.ms += delta;
        position.depth = Math.min(7, Math.max(0, position.depth + (typing ? 1 : -1) * delta / 55));
        const frame = cameraScene(p.camera, position.ms, position.depth, p.gentle, depth);
        const still = p.camera.phase === 'frozen' && !p.camera.portrait ? 'still' : 'close';
        draw(canvas, atlas['chenmo.' + (frame.self === 'still' ? still : frame.self)], frame.frame);
        if (call) draw(friend.current, atlas['akai19.' + frame.remote], frame.remoteFrame);
        canvas.dataset.frame = `${frame.self}-${frame.frame}`;
        p.progress(shot, position.ms);
        if (phase === 'smile' && tap !== undefined) {
          p.sound('copy' + tap % 3);
          if (gaps) {
            p.echo(shot, gaps);
            if (p.subtitles) setCaption('[又响了几下键盘声]');
            if (call && !p.camera.noticedTyping) p.action('typing', shot);
          }
        }
        if (frame.event === 'leaving') p.sound('seat');
        if (frame.event === 'frozen') {
          if (p.subtitles && !p.gentle) setCaption('[一声短促的碰撞]');
          if (bump && !p.gentle) void bump.then(buffer => {
            if (buffer && me.current && clock.isRunning && latest.current.active) return audioEngine.play('ch1.cam.bump', buffer, 'application', { volume: 0.52, duration: buffer.duration });
          }).catch(() => {});
        }
        if (frame.event) p.action(frame.event, shot);
        if (frame.event && frame.event !== 'leaving') return;
        const fast = phase === 'inspect' && position.ms >= 2120;
        if (phase !== 'frozen' || call) stop = clock.schedule(fast ? 24 : phase === 'smile' ? 32 : phase === 'normal' ? 48 : 92, tick);
      }
      tick();
    }).catch(() => { if (!cancelled) setLoad('error'); });
    return () => { cancelled = true; stop?.(); };
  }, [clock, active, call, phase, shot, camera.elapsedMs]);

  return <aside aria-label={call ? '视频聊天' : '视频设置'} className={'oo-camera' + (enlarged ? ' is-large' : '') + (call ? '' : ' is-local')} data-phase={phase}>
    {call && <div className="oo-camera-friend"><div className="oo-camera-heading">对方视频　{cast.akai}</div><canvas ref={friend} width={320} height={240} aria-label={cast.akai+'的视频'}/></div>}
    <div className="oo-camera-self">
      <div className="oo-camera-heading">{call ? '我的视频' : '本地视频预览'}
        <button type="button" className="oo-client-link" onClick={() => props.action(enlarged ? 'shrink' : 'expand', shot)}>{enlarged ? '缩小' : '放大'}</button>
      </div>
      <button type="button" className="oo-camera-picture" title={enlarged ? '缩小我的视频' : '放大我的视频'} aria-label={enlarged ? '缩小我的视频' : '放大我的视频'} onClick={() => props.action(enlarged ? 'shrink' : 'expand', shot)}>
        <canvas ref={me} width={480} height={360} aria-label="陈默的本地预览"/>
        {load !== 'ready' && <span>{load === 'error' ? '无法打开视频设备。请关闭后重试。' : '正在打开视频设备…'}</span>}
        {subtitles && caption && <span>{caption}</span>}
      </button>
    </div>
    <div className="oo-camera-controls"><i title="麦克风已关闭"/>{call ? '视频已连接' : '未连接'}
      <button type="button" aria-label={call ? '挂断' : '关闭预览'} className={call ? 'oo-camera-hangup' : 'xp-button'} onClick={() => props.action('hangup', shot)}>{call ? null : '关闭预览'}</button>
    </div>
  </aside>;
}
