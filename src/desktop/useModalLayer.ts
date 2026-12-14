import { useLayoutEffect, type RefObject } from 'react';

/** All desktop modal layers share keyboard ownership and return focus on dismissal. */
export function useModalLayer(stage: RefObject<HTMLElement | null>, key: string): void {
  useLayoutEffect(() => {
    if (!key) return;
    const root = stage.current;
    const layers = root?.querySelectorAll<HTMLElement>('.modal-shade');
    const layer = layers?.[layers.length - 1];
    if (!layer) return;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const entries = () => [...layer.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href], summary, [tabindex="0"]')].filter(element => element.offsetParent !== null);
    const initial = layer.querySelector<HTMLElement>('[autofocus]') ?? entries()[0];
    initial?.focus({ preventScroll: true });
    const trap = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') return;
      const targets = entries();
      if (!targets.length) { event.preventDefault(); return; }
      const current = document.activeElement;
      if (!layer.contains(current) || (event.shiftKey && current === targets[0]) || (!event.shiftKey && current === targets[targets.length - 1])) {
        event.preventDefault();
        (event.shiftKey ? targets[targets.length - 1] : targets[0]).focus();
      }
    };
    layer.addEventListener('keydown', trap);
    return () => {
      layer.removeEventListener('keydown', trap);
      if (previous?.isConnected && !previous.closest('[inert]')) previous.focus({ preventScroll: true });
    };
  }, [stage, key]);
}
