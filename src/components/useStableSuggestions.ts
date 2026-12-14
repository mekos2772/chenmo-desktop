import { useEffect, useLayoutEffect, useState, type FocusEvent, type PointerEvent } from 'react';

type Suggestion = string | { id: string; text: string };
type Snapshot<T> = { thread: string; items: T[] };
type Interaction = { hover?: boolean; focus?: boolean; pressed?: boolean };

function same(a: Suggestion, b: Suggestion | undefined) {
  return a === b || (typeof a === 'object' && typeof b === 'object' && a.id === b.id && a.text === b.text);
}

/** Only the displayed labels are pinned. Sending still matches the live script. */
export function useStableSuggestions<T extends Suggestion>(thread: string, live: T[], previewActive: boolean, menuOpen: boolean) {
  const [menu, setMenu] = useState<Snapshot<T>>();
  const [selection, setSelection] = useState<Snapshot<T> & Interaction>();
  const selected = previewActive && selection?.thread === thread ? selection : undefined;
  const menuItems = menuOpen && menu?.thread === thread ? menu.items : live;
  const preview = selected?.items ?? menuItems.slice(0, 2);
  const changed = preview.length !== Math.min(live.length, 2) || preview.some((item, i) => !same(item, live[i]));

  useLayoutEffect(() => {
    if (menuOpen && menu?.thread !== thread) setMenu({ thread, items: live });
    if (!menuOpen && menu) setMenu(undefined);
    // Inserting a draft removes the strip without firing pointerleave or blur.
    if (selection && !selected) setSelection(undefined);
  }, [menuOpen, menu, thread, live, selection, selected]);

  useEffect(() => {
    // Start the grace period when the labels change, not when the mouse arrives.
    // A parked mouse must not hide future replies indefinitely.
    if (!changed || !selected?.hover || selected.focus || selected.pressed || menuOpen) return;
    const timer = window.setTimeout(() => setSelection(current => current === selected ? undefined : current), 10_000);
    return () => window.clearTimeout(timer);
  }, [changed, selected, menuOpen]);

  function update(change: Interaction) {
    if (!previewActive) return;
    setSelection(previous => {
      const next = { ...(previous?.thread === thread ? previous : { thread, items: preview }), ...change };
      return next.hover || next.focus || next.pressed ? next : undefined;
    });
  }
  function hover(event: PointerEvent<HTMLDivElement>) {
    const overButton = event.target instanceof HTMLButtonElement;
    if (overButton !== !!selected?.hover || (overButton && changed)) update({ hover: overButton });
  }
  const leave = () => update({ hover: false, pressed: false });
  const previewProps = {
    onPointerEnter: hover, onPointerMove: hover, onPointerLeave: leave, onPointerCancel: leave,
    onPointerDown: () => update({ pressed: true }), onPointerUp: () => update({ pressed: false }),
    onFocus: () => update({ focus: true }),
    onBlur: (event: FocusEvent<HTMLDivElement>) => {
      if (!event.currentTarget.contains(event.relatedTarget)) update({ focus: false });
    },
  };
  return { preview, previewProps, menuItems };
}
