import { Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { KeyboardEvent, PointerEvent } from 'react';
import { XpIcon } from '../components/XpIcons';
import type { XpIconName } from '../components/XpIcons';
import '../themes/xp/desktop-icons.css';

type Position = { x: number; y: number };
export interface DesktopIconItem {
  id: string;
  label: string;
  icon: XpIconName;
  shortcut?: boolean;
  defaultPosition?: Position;
  renamable?: boolean;
  deletable?: boolean;
}
interface Props {
  items: readonly DesktopIconItem[];
  selectedId: string | null;
  positions: Record<string, Position>;
  alignToGrid?: boolean;
  onSelect: (id: string | null) => void;
  onOpen: (id: string) => void;
  onMove: (id: string, position: Position) => void;
  onRename: (id: string, name: string) => void;
  onDelete: (id: string) => void;
  onContextMenu: (id: string, point: Position) => void;
  renameRequest?: { id: string; token: number };
}
type Rename = { id: string; value: string; original: string };
type Drag = { id: string; pointerId: number; target: HTMLButtonElement; start: Position; origin: Position; current: Position; scale: number; moved: boolean };
const area = { width: 1024, height: 738 };
const iconSize = { width: 76, height: 75 };
const grid = { x: 84, y: 76, inset: 10 };
const clamp = (value: number, max: number) => Math.max(0, Math.min(max, value));
const constrain = (point: Position): Position => ({ x: clamp(point.x, area.width - iconSize.width), y: clamp(point.y, area.height - iconSize.height) });
function snap(point: Position): Position {
  const axis = (value: number, step: number, max: number) => grid.inset + clamp(Math.round((value - grid.inset) / step), Math.floor((max - grid.inset) / step)) * step;
  return { x: axis(point.x, grid.x, area.width - iconSize.width), y: axis(point.y, grid.y, area.height - iconSize.height) };
}

/** Selection, labels and positions remain owned by the desktop/VFS host. */
export function DesktopIcons({ items, selectedId, positions, alignToGrid = true, onSelect, onOpen, onMove, onRename, onDelete, onContextMenu, renameRequest }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonsRef = useRef(new Map<string, HTMLButtonElement>());
  const inputRef = useRef<HTMLInputElement>(null);
  const dragRef = useRef<Drag | null>(null);
  const suppressClickRef = useRef<{ id: string; until: number } | null>(null);
  const renameRef = useRef<Rename | null>(null);
  const handledRequestRef = useRef<Props['renameRequest']>(undefined);
  const [rename, setRename] = useState<Rename | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const selectedExists = items.some(item => item.id === selectedId);
  const renameId = rename?.id;
  const positionOf = (item: DesktopIconItem, index = items.indexOf(item)) => constrain(positions[item.id] ?? item.defaultPosition ?? { x: 10 + Math.floor(index / 9) * 84, y: 10 + (index % 9) * 76 });

  useEffect(() => () => {
    const drag = dragRef.current;
    dragRef.current = null;
    if (drag?.target.hasPointerCapture(drag.pointerId)) drag.target.releasePointerCapture(drag.pointerId);
  }, []);
  useLayoutEffect(() => {
    const current = renameRef.current;
    if (!current || current.id !== renameId) return;
    const input = inputRef.current;
    if (!input) return;
    input.focus({ preventScroll: true });
    const extension = current.value.lastIndexOf('.');
    input.setSelectionRange(0, extension > 0 ? extension : current.value.length);
  }, [renameId]);
  useEffect(() => {
    if (renameRef.current && !items.some(item => item.id === renameRef.current?.id)) finishRename(false, false);
    if (!renameRequest || (handledRequestRef.current?.id === renameRequest.id && handledRequestRef.current.token === renameRequest.token)) return;
    handledRequestRef.current = renameRequest;
    beginRename(renameRequest.id);
  });

  function select(id: string) {
    onSelect(id);
    buttonsRef.current.get(id)?.focus({ preventScroll: true });
  }
  function finishRename(commit: boolean, restoreFocus = true) {
    const current = renameRef.current;
    if (!current) return;
    renameRef.current = null;
    setRename(null);
    const name = current.value.trim();
    if (commit && name && name !== current.original) onRename(current.id, name);
    if (restoreFocus) buttonsRef.current.get(current.id)?.focus({ preventScroll: true });
  }
  function beginRename(id: string) {
    const item = items.find(item => item.id === id);
    if (!item || item.renamable === false) return;
    if (renameRef.current?.id === id) { inputRef.current?.focus({ preventScroll: true }); return; }
    finishRename(true, false);
    select(id);
    const current = { id, value: item.label, original: item.label };
    renameRef.current = current;
    setRename(current);
  }
  function suppressed(id: string) {
    const suppression = suppressClickRef.current;
    return suppression?.id === id && performance.now() < suppression.until;
  }
  function stopDrag(cancel = false) {
    const drag = dragRef.current;
    if (!drag) return;
    dragRef.current = null;
    setDraggingId(null);
    if (drag.moved) {
      suppressClickRef.current = { id: drag.id, until: performance.now() + 500 };
      onMove(drag.id, cancel ? drag.origin : alignToGrid ? snap(drag.current) : drag.current);
    }
    if (drag.target.hasPointerCapture(drag.pointerId)) drag.target.releasePointerCapture(drag.pointerId);
  }
  function pointerDown(event: PointerEvent<HTMLButtonElement>, item: DesktopIconItem, point: Position) {
    event.stopPropagation();
    if (event.button !== 0 || renameRef.current?.id === item.id) return;
    event.preventDefault();
    finishRename(true, false);
    select(item.id);
    stopDrag();
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect?.width) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { id: item.id, pointerId: event.pointerId, target: event.currentTarget, start: { x: event.clientX, y: event.clientY }, origin: point, current: point, scale: rect.width / area.width, moved: false };
  }
  function pointerMove(event: PointerEvent<HTMLButtonElement>) {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const dx = (event.clientX - drag.start.x) / drag.scale, dy = (event.clientY - drag.start.y) / drag.scale;
    if (!drag.moved && Math.hypot(dx, dy) <= 4) return;
    event.preventDefault();
    event.stopPropagation();
    if (!drag.moved) { drag.moved = true; setDraggingId(drag.id); }
    drag.current = constrain({ x: drag.origin.x + dx, y: drag.origin.y + dy });
    onMove(drag.id, drag.current);
  }
  function keyDown(event: KeyboardEvent<HTMLButtonElement>, item: DesktopIconItem) {
    if (event.defaultPrevented || event.nativeEvent.isComposing) return;
    if (event.key === 'Escape' && dragRef.current?.moved) { event.preventDefault(); event.stopPropagation(); stopDrag(true); return; }
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    let target: string | undefined;
    if (event.key === 'Enter') { event.preventDefault(); event.stopPropagation(); onOpen(item.id); return; }
    if (event.key === 'F2') { event.preventDefault(); event.stopPropagation(); beginRename(item.id); return; }
    if (event.key === 'Delete') { event.preventDefault(); event.stopPropagation(); if (item.deletable !== false) onDelete(item.id); return; }
    if (event.key === 'Home') target = items[0]?.id;
    else if (event.key === 'End') target = items[items.length - 1]?.id;
    else if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) {
      const origin = positionOf(item), horizontal = event.key === 'ArrowLeft' || event.key === 'ArrowRight';
      const sign = event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 1;
      const candidates = items.filter(candidate => candidate.id !== item.id).map(candidate => {
        const point = positionOf(candidate), dx = point.x - origin.x, dy = point.y - origin.y;
        const along = (horizontal ? dx : dy) * sign, across = horizontal ? dy : dx;
        return { id: candidate.id, along, score: along * along + across * across * 4 };
      }).filter(candidate => candidate.along > 1).sort((a, b) => a.score - b.score);
      target = candidates[0]?.id ?? item.id;
    } else return;
    event.preventDefault();
    event.stopPropagation();
    if (target) select(target);
  }

  return <div ref={containerRef} className="desktop-icons" aria-label="桌面图标">
    {items.map((item, index) => {
      const point = positionOf(item, index), editing = rename?.id === item.id;
      return <Fragment key={item.id}>
        <button ref={node => { if (node) buttonsRef.current.set(item.id, node); else buttonsRef.current.delete(item.id); }} type="button" data-desktop-id={item.id}
          className={'desktop-icon' + (selectedId === item.id ? ' selected' : '') + (draggingId === item.id ? ' dragging' : '') + (editing ? ' renaming' : '')}
          style={{ left: point.x, top: point.y }} tabIndex={selectedId === item.id || (!selectedExists && index === 0) ? 0 : -1} aria-label={item.label} aria-pressed={selectedId === item.id} title={item.label}
          onFocus={() => onSelect(item.id)} onPointerDown={event => pointerDown(event, item, point)} onPointerMove={pointerMove}
          onPointerUp={event => { if (dragRef.current?.pointerId === event.pointerId) { event.stopPropagation(); stopDrag(); } }}
          onPointerCancel={() => stopDrag(true)} onLostPointerCapture={() => stopDrag(true)}
          onClick={event => { event.stopPropagation(); if (suppressed(item.id)) event.preventDefault(); else onSelect(item.id); }}
          onDoubleClick={event => { event.preventDefault(); event.stopPropagation(); if (!suppressed(item.id) && !editing) onOpen(item.id); }}
          onKeyDown={event => keyDown(event, item)}
          onContextMenu={event => {
            event.preventDefault(); event.stopPropagation(); stopDrag(); finishRename(true, false); select(item.id);
            const rect = containerRef.current?.getBoundingClientRect();
            if (rect?.width) onContextMenu(item.id, { x: clamp((event.clientX - rect.left) * area.width / rect.width, area.width), y: clamp((event.clientY - rect.top) * area.height / rect.height, area.height) });
          }}>
          <span className={'desktop-glyph glyph-' + item.id} aria-hidden="true"><XpIcon name={item.icon} size={32}/>{item.shortcut&&<img className="shortcut-overlay" src={new URL('assets/themes/xp/shell-original/shortcut-overlay-32.png',document.baseURI).href} width={32} height={32} alt="" draggable={false}/>}</span>
          <span className="desktop-icon-label">{item.label}</span>
        </button>
        {editing && <input ref={inputRef} className="desktop-icon-rename" style={{ left: point.x - 1, top: point.y + 35 }} aria-label="重命名桌面图标" value={rename.value} spellCheck={false}
          onPointerDown={event => event.stopPropagation()} onClick={event => event.stopPropagation()} onDoubleClick={event => event.stopPropagation()} onContextMenu={event => event.stopPropagation()}
          onChange={event => { const current = { ...rename, value: event.target.value }; renameRef.current = current; setRename(current); }} onBlur={() => finishRename(true, false)}
          onKeyDown={event => {
            event.stopPropagation();
            if (event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229) return;
            if (event.key === 'Enter' || event.key === 'Escape') { event.preventDefault(); finishRename(event.key === 'Enter'); }
          }}/>} 
      </Fragment>;
    })}
  </div>;
}
