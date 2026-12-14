import { useEffect, useLayoutEffect, useRef, type KeyboardEvent, type ReactNode } from 'react';

export interface MenuPosition { x: number; y: number }

/** The game scales the entire desktop with a CSS transform. Coordinates from
 * pointer events and DOMRects must be converted to the window's local units. */
export function menuPosition(root: HTMLElement, source: HTMLElement | {clientX: number; clientY: number}): MenuPosition {
  const bounds = root.getBoundingClientRect();
  const point = source instanceof HTMLElement ? source.getBoundingClientRect() : source;
  return {
    x: (('left' in point ? point.left : point.clientX) - bounds.left) * root.offsetWidth / (bounds.width || 1),
    y: (('bottom' in point ? point.bottom : point.clientY) - bounds.top) * root.offsetHeight / (bounds.height || 1),
  };
}

interface Props {
  at: MenuPosition;
  label: string;
  className: string;
  dismiss: () => void;
  children: ReactNode;
}

export function Menu({at, label, className, dismiss, children}: Props) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const panel = ref.current, root = panel?.parentElement;
    if (!panel || !root) return;
    const place = () => {
      panel.style.left = `${Math.max(0, Math.min(at.x, root.clientWidth - panel.offsetWidth))}px`;
      panel.style.top = `${Math.max(0, Math.min(at.y, root.clientHeight - panel.offsetHeight))}px`;
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(root);
    observer.observe(panel);
    panel.focus({preventScroll:true});
    return () => observer.disconnect();
  }, [at]);
  useEffect(() => {
    function outside(event: PointerEvent) {
      const panel = ref.current, target = event.target;
      if (!panel || !(target instanceof Element) || panel.contains(target)) return;
      if (panel.parentElement?.contains(target) && target.closest('[data-menu-button]')) return;
      dismiss();
    }
    document.addEventListener('pointerdown', outside, true);
    return () => document.removeEventListener('pointerdown', outside, true);
  }, [dismiss]);

  function navigate(event: KeyboardEvent<HTMLDivElement>) {
    event.stopPropagation();
    if (event.key === 'Tab' || event.key === 'Escape') {
      event.preventDefault();
      dismiss();
      return;
    }
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End', 'Enter'].includes(event.key)) return;
    if (event.key === 'Enter' && event.target instanceof HTMLButtonElement) return;
    event.preventDefault();
    const items = [...event.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')];
    const index = items.findIndex(item => item === event.target);
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1 :
      event.key === 'ArrowUp' ? (index <= 0 ? items.length - 1 : index - 1) : (index + 1) % items.length;
    items[next]?.focus();
  }

  return <div ref={ref} className={className} role="menu" aria-label={label} tabIndex={-1}
    onKeyDown={navigate} onContextMenu={event => { event.preventDefault(); event.stopPropagation(); }}
    onClick={event => {
      event.stopPropagation();
      if (event.target instanceof Element && event.target.closest('button:not(:disabled)')) dismiss();
    }}>{children}</div>;
}
