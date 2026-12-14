import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { PointerEvent, ReactNode, RefObject } from 'react';
import { XpIcon, iconForApp } from '../components/XpIcons';
import type { WindowBounds, WindowState } from '../engine/windowStore';
import '../themes/xp/window-behavior.css';

interface Props {
  item: WindowState;
  trashFull?: boolean;
  focused: boolean;
  blocked?: boolean;
  canResize?: boolean;
  canMaximize?: boolean;
  stageRef: RefObject<HTMLElement | null>;
  children: ReactNode;
  onFocus: () => void;
  onBounds: (bounds: WindowBounds) => void;
  onMinimize: () => void;
  onMaximize: () => void;
  onClose: () => void;
}

type Edge = 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w' | 'nw';
type Command = 'restore' | 'move' | 'size' | 'minimize' | 'maximize' | 'close';
type MenuPosition = { x: number; y: number; keyboard: boolean };
type KeyboardOperation = { kind: 'move' | 'size'; current: WindowBounds; edge?: Edge };
const commandKeys: Partial<Record<string, Command>> = { r: 'restore', m: 'move', s: 'size', n: 'minimize', x: 'maximize', c: 'close' };
const edges: Edge[] = ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw'];
const fixedApps = new Set(['sound-recorder', 'minesweeper', 'oo-login', 'oo-main', 'broadband', 'connection-properties', 'system-properties', 'display-properties', 'date-time']);
const workArea = { width: 1024, height: 738 };
const menuSize = { width: 184, height: 146 };
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
const cursorFor = (edge: Edge | 'move') => {
  const cursor = edge === 'move' ? 'move' : ({ n: 'ns', ne: 'nesw', e: 'ew', se: 'nwse', s: 'ns', sw: 'nesw', w: 'ew', nw: 'nwse' }[edge]);
  return `var(--xp-cursor-${cursor}, ${cursor === 'move' ? 'move' : cursor + '-resize'})`;
};

function moveBounds(bounds: WindowBounds, dx: number, dy: number): WindowBounds {
  return { ...bounds, x: clamp(bounds.x + dx, 140 - bounds.width, workArea.width - 140), y: clamp(bounds.y + dy, 0, workArea.height - 28) };
}

function resizeBounds(bounds: WindowBounds, edge: Edge, dx: number, dy: number, minimum: { width: number; height: number }): WindowBounds {
  let left = bounds.x, top = bounds.y, right = left + bounds.width, bottom = top + bounds.height;
  if (edge.includes('w')) left = clamp(left + dx, Math.min(0, right - minimum.width), right - minimum.width);
  if (edge.includes('e')) right = clamp(right + dx, left + minimum.width, Math.max(workArea.width, left + minimum.width));
  if (edge.includes('n')) top = clamp(top + dy, 0, Math.max(0, bottom - minimum.height));
  if (edge.includes('s')) bottom = clamp(bottom + dy, top + minimum.height, Math.max(workArea.height, top + minimum.height));
  return { x: left, y: top, width: right - left, height: bottom - top };
}

/** A hidden window remains mounted: minimizing never destroys its application session. */
export function DesktopWindow({ item, trashFull, focused, blocked = false, canResize, canMaximize, stageRef, children, onFocus, onBounds, onMinimize, onMaximize, onClose }: Props) {
  const frameRef = useRef<HTMLElement>(null);
  const iconRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const stopOperationRef = useRef<((cancel?: boolean) => void) | null>(null);
  const keyboardOperationRef = useRef<KeyboardOperation | null>(null);
  const [menu, setMenu] = useState<MenuPosition | null>(null);
  const resizable = canResize ?? !fixedApps.has(item.appId);
  const maximizable = canMaximize ?? resizable;
  const visible = item.mode !== 'minimized';
  const normal = item.mode === 'normal';
  const minimum = { width: Math.min(320, item.bounds.width), height: Math.min(210, item.bounds.height) };
  const commands: { id: Command; label: string; disabled: boolean }[] = [
    { id: 'restore', label: '还原(R)', disabled: item.mode !== 'maximized' },
    { id: 'move', label: '移动(M)', disabled: !normal },
    { id: 'size', label: '大小(S)', disabled: !normal || !resizable },
    { id: 'minimize', label: '最小化(N)', disabled: false },
    { id: 'maximize', label: '最大化(X)', disabled: !normal || !maximizable },
    { id: 'close', label: '关闭(C)', disabled: false },
  ];

  useEffect(() => () => stopOperationRef.current?.(), []);
  useLayoutEffect(() => {
    if (!visible || blocked || !focused) {
      setMenu(null);
      stopOperationRef.current?.();
    }
    const frame = frameRef.current, active = document.activeElement;
    if ((!visible || blocked) && active instanceof HTMLElement && frame?.contains(active)) active.blur();
  }, [visible, blocked, focused]);
  useLayoutEffect(() => {
    setMenu(null);
    stopOperationRef.current?.();
  }, [item.mode]);
  useLayoutEffect(() => {
    if (!menu) return;
    const target = menu.keyboard ? menuRef.current?.querySelector<HTMLButtonElement>('button:not(:disabled)') : menuRef.current;
    target?.focus({ preventScroll: true });
  }, [menu]);

  function dismissMenu(restoreFocus = false) {
    setMenu(null);
    if (restoreFocus && visible && !blocked) {
      const target = returnFocusRef.current;
      (target?.isConnected && frameRef.current?.contains(target) ? target : frameRef.current)?.focus({ preventScroll: true });
    }
  }

  function openMenu(point?: { x: number; y: number }, keyboard = false) {
    if (blocked || !visible) return;
    stopOperationRef.current?.();
    if (!focused) onFocus();
    const frame = frameRef.current?.getBoundingClientRect(), stage = stageRef.current?.getBoundingClientRect();
    if (!frame || !stage || !stage.width) return;
    const scale = stage.width / workArea.width;
    const x = (frame.left - stage.left) / scale, y = (frame.top - stage.top) / scale;
    const active = document.activeElement;
    if (!menu && active instanceof HTMLElement) returnFocusRef.current = active;
    const menuX = clamp(point ? (point.x - stage.left) / scale : x, 0, workArea.width - menuSize.width);
    const menuY = clamp(point ? (point.y - stage.top) / scale : y + 26, 0, workArea.height - menuSize.height);
    setMenu({ x: menuX - x - 1, y: menuY - y - 1, keyboard });
  }

  function operationCursor(kind: Edge | 'move') {
    const stage = stageRef.current;
    const previous = stage?.style.getPropertyValue('--window-operation-cursor') ?? '';
    stage?.style.setProperty('--window-operation-cursor', cursorFor(kind));
    stage?.classList.add('window-operation-active');
    return () => {
      stage?.classList.remove('window-operation-active');
      if (previous) stage?.style.setProperty('--window-operation-cursor', previous);
      else stage?.style.removeProperty('--window-operation-cursor');
    };
  }

  function startPointer(event: PointerEvent<HTMLElement>, kind: 'move' | Edge) {
    if (event.button !== 0 || !normal || blocked || !visible || (kind !== 'move' && !resizable)) return;
    if ((event.target as HTMLElement).closest('button,[role="menu"]')) return;
    event.preventDefault();
    event.stopPropagation();
    dismissMenu();
    stopOperationRef.current?.();
    if (!focused) onFocus();
    const stage = stageRef.current?.getBoundingClientRect();
    if (!stage?.width) return;
    const scale = stage.width / workArea.width;
    const startX = event.clientX, startY = event.clientY, pointerId = event.pointerId;
    const original = { ...item.bounds }, capture = event.currentTarget;
    const resetCursor = operationCursor(kind);
    capture.setPointerCapture(pointerId);
    const move = (pointer: globalThis.PointerEvent) => {
      if (pointer.pointerId !== pointerId) return;
      const dx = (pointer.clientX - startX) / scale, dy = (pointer.clientY - startY) / scale;
      onBounds(kind === 'move' ? moveBounds(original, dx, dy) : resizeBounds(original, kind, dx, dy, minimum));
    };
    const stop = (cancel = false) => {
      document.removeEventListener('pointermove', move);
      document.removeEventListener('pointerup', up);
      document.removeEventListener('pointercancel', cancelPointer);
      window.removeEventListener('blur', cancelPointer);
      if (capture.hasPointerCapture(pointerId)) capture.releasePointerCapture(pointerId);
      resetCursor();
      stopOperationRef.current = null;
      if (cancel) onBounds(original);
    };
    const up = (pointer: globalThis.PointerEvent) => { if (pointer.pointerId === pointerId) stop(); };
    const cancelPointer = () => stop(true);
    stopOperationRef.current = stop;
    document.addEventListener('pointermove', move);
    document.addEventListener('pointerup', up);
    document.addEventListener('pointercancel', cancelPointer);
    window.addEventListener('blur', cancelPointer);
  }

  function startKeyboard(kind: 'move' | 'size') {
    dismissMenu();
    stopOperationRef.current?.();
    const original = { ...item.bounds };
    keyboardOperationRef.current = { kind, current: original };
    const resetCursor = operationCursor(kind === 'move' ? 'move' : 'se');
    frameRef.current?.focus({ preventScroll: true });
    const stop = (cancel = false) => {
      resetCursor();
      keyboardOperationRef.current = null;
      stopOperationRef.current = null;
      window.removeEventListener('blur', cancelOperation);
      if (cancel) onBounds(original);
    };
    const cancelOperation = () => stop(true);
    stopOperationRef.current = stop;
    window.addEventListener('blur', cancelOperation);
  }

  function runCommand(command: Command) {
    if (blocked || !visible || commands.find(item => item.id === command)?.disabled) return;
    dismissMenu(command === 'restore' || command === 'maximize');
    if (command === 'move' || command === 'size') startKeyboard(command);
    else if (command === 'minimize') { stopOperationRef.current?.(); onMinimize(); }
    else if (command === 'close') { stopOperationRef.current?.(); onClose(); }
    else onMaximize();
  }

  // Capture before application shortcuts and the desktop's Escape-to-pause handler.
  useEffect(() => {
    if (!visible || blocked || !focused) return;
    const keyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing) return;
      const consume = () => { event.preventDefault(); event.stopPropagation(); };
      if (event.altKey && (event.code === 'Space' || event.key === ' ')) {
        consume();
        if (menu) dismissMenu(true); else openMenu(undefined, true);
        return;
      }
      if (event.altKey && event.key === 'F4') { consume(); runCommand('close'); return; }
      const operation = keyboardOperationRef.current;
      if (stopOperationRef.current && event.key === 'Escape') { consume(); stopOperationRef.current(true); return; }
      if (operation) {
        consume();
        if (event.key === 'Enter') { stopOperationRef.current?.(); return; }
        const step = event.shiftKey ? 1 : 8;
        const dx = event.key === 'ArrowLeft' ? -step : event.key === 'ArrowRight' ? step : 0;
        const dy = event.key === 'ArrowUp' ? -step : event.key === 'ArrowDown' ? step : 0;
        if (!dx && !dy) return;
        if (operation.kind === 'move') operation.current = moveBounds(operation.current, dx, dy);
        else {
          let edge = operation.edge ?? '';
          if (dx && !/[ew]/.test(edge)) edge += dx < 0 ? 'w' : 'e';
          if (dy && !/[ns]/.test(edge)) edge = (dy < 0 ? 'n' : 's') + edge;
          operation.edge = edge as Edge;
          stageRef.current?.style.setProperty('--window-operation-cursor', cursorFor(operation.edge));
          operation.current = resizeBounds(operation.current, operation.edge, dx, dy, minimum);
        }
        onBounds(operation.current);
        return;
      }
      if (!menu) return;
      consume();
      if (event.key === 'Escape' || event.key === 'Tab') { dismissMenu(true); return; }
      const buttons = Array.from(menuRef.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)') ?? []);
      const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp' || event.key === 'Home' || event.key === 'End') {
        const next = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1 : event.key === 'ArrowDown' ? (index + 1) % buttons.length : (index < 0 ? buttons.length - 1 : (index - 1 + buttons.length) % buttons.length);
        buttons[next]?.focus({ preventScroll: true });
      } else if (event.key === 'Enter' || event.key === ' ') (buttons[index] ?? buttons[0])?.click();
      else {
        const command = commandKeys[event.key.toLowerCase()];
        if (command) runCommand(command);
      }
    };
    const pointerDown = (event: globalThis.PointerEvent) => {
      if (keyboardOperationRef.current) {
        event.preventDefault(); event.stopPropagation(); stopOperationRef.current?.();
      } else if (menu && event.target instanceof Node && !menuRef.current?.contains(event.target) && !iconRef.current?.contains(event.target)) dismissMenu();
    };
    document.addEventListener('keydown', keyDown, true);
    document.addEventListener('pointerdown', pointerDown, true);
    return () => {
      document.removeEventListener('keydown', keyDown, true);
      document.removeEventListener('pointerdown', pointerDown, true);
    };
  });

  const bounds = item.mode === 'maximized' ? { x: 0, y: 0, ...workArea } : item.bounds;
  return <article ref={frameRef} tabIndex={-1} data-app={item.appId}
    className={'xp-window ' + (focused && !blocked ? 'focused ' : '') + (item.appId === 'oo' || item.appId === 'oo-main' || item.appId === 'oo-login' ? 'oo-window qq-window ' : '') + (!resizable ? 'fixed-window ' : '') + (item.mode === 'maximized' ? 'maximized' : '')}
    style={{ left: bounds.x, top: bounds.y, width: bounds.width, height: bounds.height, display: visible ? undefined : 'none', zIndex: item.zIndex }}
    inert={blocked || !visible} aria-hidden={!visible || undefined}
    onPointerDownCapture={() => { if (!focused && !blocked) onFocus(); }}
    onFocusCapture={() => { if (!focused && !blocked) onFocus(); }}>
    <header className="window-titlebar" onPointerDown={event => startPointer(event, 'move')}
      onContextMenu={event => { event.preventDefault(); event.stopPropagation(); openMenu({ x: event.clientX, y: event.clientY }); }}
      onDoubleClick={event => { if (!(event.target as HTMLElement).closest('button') && (maximizable || item.mode === 'maximized')) { event.stopPropagation(); dismissMenu(); onMaximize(); } }}>
      <button ref={iconRef} type="button" className="window-title-icon window-system-icon" aria-label="窗口系统菜单" aria-haspopup="menu" aria-expanded={Boolean(menu)}
        onPointerDown={event => { event.preventDefault(); event.stopPropagation(); }}
        onClick={event => { event.stopPropagation(); if (event.detail < 2) { if (menu) dismissMenu(true); else openMenu(); } }}
        onDoubleClick={event => { event.preventDefault(); event.stopPropagation(); runCommand('close'); }}><XpIcon name={iconForApp(item.appId, trashFull)} size={16}/></button>
      <strong>{item.title}{item.dirty ? ' *' : ''}</strong>
      <div className="window-controls" onDoubleClick={event => event.stopPropagation()}>
        <button className="win-btn-min" aria-label="最小化" onPointerDown={event => event.stopPropagation()} onClick={event => { event.stopPropagation(); runCommand('minimize'); }}><span aria-hidden="true"/></button>
        <button className={'win-btn-max ' + (item.mode === 'maximized' ? 'win-btn-restore' : '')} aria-label={item.mode === 'maximized' ? '还原' : '最大化'} disabled={!maximizable && item.mode !== 'maximized'} onPointerDown={event => event.stopPropagation()} onClick={event => { event.stopPropagation(); runCommand(item.mode === 'maximized' ? 'restore' : 'maximize'); }}><span aria-hidden="true"/></button>
        <button className="win-btn-close" aria-label="关闭" onPointerDown={event => event.stopPropagation()} onClick={event => { event.stopPropagation(); runCommand('close'); }}><span aria-hidden="true"/></button>
      </div>
    </header>
    <div className="window-content">{children}</div>
    {resizable && normal && edges.map(edge => <div key={edge} className={'window-resize-hit resize-' + edge + (edge === 'se' ? ' window-resize-grip' : '')} data-edge={edge} aria-hidden="true" onPointerDown={event => startPointer(event, edge)}/>)}
    {menu && visible && focused && !blocked && <div ref={menuRef} role="menu" aria-label={item.title + ' 窗口系统菜单'} tabIndex={-1} className="window-system-menu" style={{ left: menu.x, top: menu.y }}
      onPointerDown={event => event.stopPropagation()} onClick={event => event.stopPropagation()} onContextMenu={event => { event.preventDefault(); event.stopPropagation(); }}>
      {commands.map(command => <div key={command.id}>{command.id === 'close' && <hr role="separator"/>}<button type="button" role="menuitem" tabIndex={-1} data-command={command.id} disabled={command.disabled} onClick={() => runCommand(command.id)}>
        <span className={'system-command-icon command-' + command.id} aria-hidden="true"/><span>{command.label}</span>{command.id === 'close' && <span className="system-command-shortcut">Alt+F4</span>}
      </button></div>)}
    </div>}
  </article>;
}
