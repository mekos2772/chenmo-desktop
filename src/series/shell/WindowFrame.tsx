import { useRef, useState, type PointerEvent } from 'react';
import type { AppSpec, Box, ShellProps, WindowState } from '../core/types';
import { IconImage } from './IconImage';

type Gesture = { kind: 'move' | 'resize'; pointer: number; sx: number; sy: number; scale: number; box: Box };
type Props = Pick<ShellProps, 'ctx' | 'onFocus' | 'onPlace'> & {
  app: AppSpec; state: WindowState; workHeight: number; zIndex: number;
};

function WindowSymbol({ name }: { name: 'min' | 'max' | 'restore' | 'close' }) {
  const shapes = {
    min: 'M1 6h10', max: 'M1.5 1.5h9v9h-9z', close: 'm1.5 1.5 9 9m0-9-9 9',
    restore: 'M3.5 3.5v-2h7v7h-2M1.5 3.5h7v7h-7z',
  };
  return <svg viewBox="0 0 12 12" aria-hidden="true"><path d={shapes[name]} fill="none" stroke="currentColor" /></svg>;
}

const clamp = (value: number, min: number, max: number) => Math.round(Math.max(min, Math.min(value, max)));

/** A captured gesture only updates local geometry until release. The runtime
 * commits it once and dispatches any chapter-specific move callback. */
export function WindowFrame({ app, state, workHeight, zIndex, ctx, onPlace, onFocus }: Props) {
  const gesture = useRef<Gesture | null>(null);
  const [preview, setPreview] = useState<Partial<Box>>({});
  const { id, maximized, minimized } = state;
  const focused = ctx.focused === id;
  const box = maximized ? { x: 0, y: 0, width: ctx.width, height: workHeight } : { ...state, ...preview };

  function start(event: PointerEvent<HTMLElement>, kind: Gesture['kind']) {
    if (maximized || event.button !== 0 || (event.target as Element).closest('button')) return;
    const surface = event.currentTarget.closest('[data-shell]');
    if (!surface) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    gesture.current = { pointer: event.pointerId, sx: event.clientX, sy: event.clientY, kind, box,
      scale: ctx.width / surface.getBoundingClientRect().width };
  }

  function update(event: PointerEvent<HTMLElement>, commit: boolean) {
    const drag = gesture.current;
    if (!drag || event.pointerId !== drag.pointer) return;
    const dx = (event.clientX - drag.sx) * drag.scale;
    const dy = (event.clientY - drag.sy) * drag.scale;
    const { x, y, width, height } = drag.box;
    const patch = drag.kind === 'move'
      ? { x: clamp(x + dx, 0, ctx.width - width), y: clamp(y + dy, 0, workHeight - height) }
      : { width: clamp(width + dx, Math.min(width, 300), ctx.width - x), height: clamp(height + dy, Math.min(height, 180), workHeight - y) };
    if (!commit) { setPreview(patch); return; }
    cancel();
    if (Object.keys(patch).some(key => patch[key as keyof Box] !== drag.box[key as keyof Box])) onPlace(id, patch);
  }

  function cancel() { gesture.current = null; setPreview({}); }
  const events = { onPointerMove: (e: PointerEvent<HTMLElement>) => update(e, false),
    onPointerUp: (e: PointerEvent<HTMLElement>) => update(e, true), onPointerCancel: cancel, onLostPointerCapture: cancel };
  const toggleMax = () => { if (!app.fixed) onPlace(id, { maximized: !maximized, minimized: false }); };
  const style = { left: box.x, top: box.y, width: box.width, height: box.height, zIndex, display: minimized ? 'none' : undefined };
  return <section role="dialog" className={`series-window-frame${focused ? ' is-focused' : ''}${maximized ? ' is-maximized' : ''}${app.fixed ? ' is-fixed' : ''}`}
    data-window-id={id} style={style} aria-label={app.title} onPointerDownCapture={() => { if (!focused) onFocus(id); }}>
    <header className="series-window-titlebar" onPointerDown={e => start(e, 'move')} {...events}
      onDoubleClick={e => { if (!(e.target as Element).closest('button')) toggleMax(); }}>
      <span className="series-window-icon"><IconImage icon={app.icon} size={16}/></span>
      <strong title={app.title}>{app.title}</strong>
      <div className="series-window-controls">
        <button type="button" className="window-control-min" aria-label={`最小化${app.title}`} title="最小化" onClick={() => onPlace(id, { minimized: true })}><WindowSymbol name="min"/></button>
        {!app.fixed && <button type="button" className="window-control-max" aria-label={`${maximized ? '还原' : '最大化'}${app.title}`} title={maximized ? '还原' : '最大化'} onClick={toggleMax}><WindowSymbol name={maximized ? 'restore' : 'max'}/></button>}
        <button type="button" className="window-control-close" aria-label={`关闭${app.title}`} title="关闭" onClick={() => ctx.close(id)}><WindowSymbol name="close"/></button>
      </div>
    </header>
    <div className="series-window-content">{app.render()}</div>
    {!app.fixed && !maximized && <div className="series-window-resize" role="separator" aria-label={`调整${app.title}大小`} onPointerDown={e => start(e, 'resize')} {...events}/>}
  </section>;
}
