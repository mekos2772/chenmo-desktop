import { useEffect, useRef, useState } from 'react';
import type { Context } from '../core/types';
import { backupKeys, DUMP_MS, writeRemaining } from './backup';
import {BootScreen} from '../player/Power';
import './early.css';

const localPath = 'assets/chapters/ch01/camera/chenmo/';

/** This surface draws only the game's existing, prerecorded sprites. */
export function XpPreview({ ctx, id = 'c2.preview', typing = false }: { ctx: Context; id?: string; typing?: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [failed, fail] = useState(false);
  const phase = ctx.str(backupKeys.phase);
  const stage = ctx.state.volume.anchor === 'disk' ? 'upright' : phase === 'fault' ? 'freeze' :
    phase === 'writing' && ctx.has(backupKeys.final) && ctx.has(backupKeys.half) ? 'hesitate' : 'tired';
  const current = useRef({ stage, typing, ctx });
  useEffect(() => { current.current = { stage, typing, ctx }; });
  useEffect(() => {
    const surface = canvas.current;
    if (!surface) return;
    const paint = surface.getContext('2d');
    if (!paint) return;
    const sheets = ['idle','down'].map(name => { const image = new Image(); image.src = `${localPath}${name}.jpg`; return image; });
    let gone = false, request = 0, elapsed = 0, depth = 0, last = performance.now();
    const shown = new Set<string>();
    function frame(now: number) {
      if (gone || !surface || !paint) return;
      request = requestAnimationFrame(frame);
      if (now - last < 92) return;
      const delta = Math.min(125, now - last);
      last = now;
      const { ctx: active, stage: pose, typing: editing } = current.current;
      if (active.paused || document.hidden || !document.hasFocus()) return;
      const box = surface.getBoundingClientRect();
      if (!box.width || document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2) !== surface) return;
      elapsed += delta;
      depth = Math.min(7, Math.max(0, depth + (editing && pose === 'tired' ? 1 : -1) * delta / 58));
      const down = depth >= .5;
      const step = down ? Math.round(depth) : pose === 'freeze' ? 4 : Math.floor(elapsed / 130) % 32;
      const tired = pose === 'tired', straight = pose === 'upright';
      const sheet = sheets[Number(down)], x = (step % 4) * 480, y = Math.floor(step / 4) * 360;
      paint.drawImage(sheet, x, y, 480, 360, 0, 0, 480, 360);
      if (!straight) {
        paint.save();
        paint.beginPath(); paint.ellipse(238,218,198,214,0,0,Math.PI*2); paint.clip();
        paint.translate(232, 319); paint.rotate(tired ? -.062 : -.034);
        paint.translate(-232 + (tired ? -4 : 1), -319 + (tired ? 8 : 3));
        paint.drawImage(sheet, x, y, 480, 360, 0, 0, 480, 360);
        paint.restore();
      }
      surface.dataset.pose = pose;
      if (!shown.has(pose)) {
        shown.add(pose);
        const key = 'c2.preview.' + pose;
        if (!active.has(key)) active.act({ set: { [key]: true }, actor: 'system', log: 'camera.preview',
          detail: ({tired:'本地预览中歪坐',hesitate:'复制途中，预览里的人抬起肩膀',freeze:'预览短暂停住',upright:'本地预览中坐直'} as Record<string,string>)[pose], target: id });
      }
    }
    void Promise.all(sheets.map(s => s.decode())).then(() => { if (!gone) request = requestAnimationFrame(frame); })
      .catch(() => { if (!gone) fail(true); });
    return () => { gone = true; cancelAnimationFrame(request); };
  }, [id]);
  return <section className="e2-preview">
    <div className="e2-feed">{failed ? '无法打开视频预览。' : <canvas ref={canvas} aria-label="陈默的本地预览" width={480} height={360} style={{filter: `brightness(${ctx.num('c2.preview.light', 100)}%)`}}/>}</div>
    <label>亮度 <input type="range" min="60" max="145" value={ctx.num('c2.preview.light',100)} onChange={e => ctx.act({ set: { 'c2.preview.light': +e.target.value } })}/></label>
    <footer>本地预览　未连接<button onClick={() => ctx.close(id)}>关闭预览</button></footer>
  </section>;
}

export function XpDump({ ctx }: { ctx: Context }) {
  const phase = ctx.str(backupKeys.phase);
  if (phase === 'reboot') return <div className="e2-reboot" data-dump="reboot"><BootScreen era="xp"/></div>;
  if (phase !== 'blue') return null;
  const percent = Math.max(0, Math.floor((1 - writeRemaining(ctx.state) / DUMP_MS) * 100));
  return <pre className="e2-blue" data-dump="blue">{`A problem has been detected and Windows has been shut down to prevent damage
to your computer.

KERNEL_DATA_INPAGE_ERROR

If this is the first time you've seen this Stop error screen,
restart your computer. If this screen appears again, follow
these steps:

Check to make sure any new hardware or software is properly installed.
If this is a new installation, ask your hardware or software manufacturer
for any Windows updates you might need.

If problems continue, disable or remove any newly installed hardware
or software. Disable BIOS memory options such as caching or shadowing.
If you need to use Safe Mode to remove or disable components, restart
your computer, press F8 to select Advanced Startup Options, and then
select Safe Mode.

Technical information:

*** STOP: 0x0000007A (0xC03E5080,0xC000000E,0xF94200C0,0x00944860)

Beginning dump of physical memory
Dumping physical memory to disk: ${percent}`}</pre>;
}
