import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useWindowStore, type WindowState } from './windowStore';

const normalBounds = { x: 120, y: 70, width: 620, height: 460 };
const stageBounds = { x: 0, y: 0, width: 1024, height: 738 };
const manager = () => useWindowStore.getState();

function openWindow(id: string) {
  manager().open({
    id,
    appId: 'notepad',
    title: id + ' - 记事本',
    documentId: id + '-document',
    bounds: { ...normalBounds },
    dirty: true,
  });
}

function windowById(id: string): WindowState {
  const window = manager().windows.find(item => item.id === id);
  if (!window) throw new Error('Missing test window: ' + id);
  return window;
}

function expectBoundedStack() {
  const { windows, focusedId, nextZIndex } = manager();
  const ordered = windows.map(item => item.zIndex).sort((left, right) => left - right);
  expect(ordered).toEqual(windows.map((_, index) => index + 1));
  expect(nextZIndex).toBe(windows.length + 1);
  if (focusedId !== null) {
    expect(windows.some(item => item.id === focusedId && item.mode !== 'minimized')).toBe(true);
  }
}

beforeEach(() => manager().reset());
afterEach(() => manager().reset());

describe('window manager lifecycle', () => {
  it.each([false, true])('keeps focus valid when opening an initially minimized window (existing visible: %s)', hasVisible => {
    if (hasVisible) openWindow('visible');
    manager().open({
      id: 'initially-minimized',
      appId: 'notepad',
      title: '随便写写.txt - 记事本',
      documentId: 'diary',
      bounds: { ...normalBounds },
      mode: 'minimized',
      dirty: true,
    });

    expect(manager().focusedId).toBe(hasVisible ? 'visible' : null);
    expect(windowById('initially-minimized').mode).toBe('minimized');
    expectBoundedStack();
  });

  it('restores a minimized normal window without losing its document or bounds', () => {
    openWindow('note');
    openWindow('other');
    manager().focus('note');
    manager().minimize('note');

    expect(windowById('note').mode).toBe('minimized');
    expect(manager().focusedId).toBe('other');
    manager().restore('note');
    manager().focus('note');

    expect(windowById('note')).toMatchObject({
      mode: 'normal',
      bounds: normalBounds,
      documentId: 'note-document',
      dirty: true,
    });
    expect(manager().focusedId).toBe('note');
    expectBoundedStack();
  });

  it('restores a maximized window and can then return to its original normal bounds', () => {
    openWindow('note');
    manager().toggleMaximize('note', stageBounds);
    manager().minimize('note');
    expect(manager().focusedId).toBeNull();
    manager().restore('note');
    manager().focus('note');

    expect(windowById('note')).toMatchObject({
      mode: 'maximized',
      bounds: stageBounds,
      restoreBounds: normalBounds,
    });
    manager().toggleMaximize('note', stageBounds);
    expect(windowById('note').mode).toBe('normal');
    expect(windowById('note').bounds).toEqual(normalBounds);
    expect(windowById('note').restoreBounds).toBeUndefined();
    expectBoundedStack();
  });

  it('keeps the maximized restore mode when minimize is requested more than once', () => {
    openWindow('note');
    manager().toggleMaximize('note', stageBounds);
    manager().minimize('note');
    manager().minimize('note');
    manager().restore('note');

    expect(windowById('note').mode).toBe('maximized');
    expect(windowById('note').restoreBounds).toEqual(normalBounds);
  });

  it('keeps stacking order bounded through repeated and alternating focus requests', () => {
    openWindow('first');
    openWindow('second');
    openWindow('third');
    for (let index = 0; index < 2_000; index++) manager().focus('third');
    expectBoundedStack();

    const ids = ['first', 'second', 'third'];
    for (let index = 0; index < 2_000; index++) manager().focus(ids[index % ids.length]);
    expect(manager().focusedId).toBe('second');
    expect(windowById('second').zIndex).toBe(manager().windows.length);
    expectBoundedStack();

    manager().minimize('first');
    const previousFocus = manager().focusedId;
    manager().focus('first');
    manager().focus('missing');
    expect(manager().focusedId).toBe(previousFocus);
    expectBoundedStack();
  });

  it('reopens an existing minimized window without duplicating or replacing its document', () => {
    openWindow('note');
    manager().toggleMaximize('note', stageBounds);
    manager().minimize('note');
    manager().open({ id: 'note', appId: 'notepad', title: 'replacement', bounds: stageBounds, dirty: false });

    expect(manager().windows).toHaveLength(1);
    expect(windowById('note')).toMatchObject({
      mode: 'maximized',
      documentId: 'note-document',
      title: 'note - 记事本',
      dirty: true,
    });
    expect(manager().focusedId).toBe('note');
    expectBoundedStack();
  });

  it('compacts after closing and returns focus to the highest visible surviving window', () => {
    openWindow('first');
    openWindow('second');
    openWindow('third');
    manager().minimize('second');
    manager().close('third');

    expect(manager().focusedId).toBe('first');
    expectBoundedStack();
    manager().close('second');
    expect(manager().focusedId).toBe('first');
    expectBoundedStack();
    manager().close('first');
    expect(manager().windows).toEqual([]);
    expect(manager().focusedId).toBeNull();
    expectBoundedStack();
  });

  it('leaves focus empty when the only remaining window is minimized', () => {
    openWindow('hidden');
    manager().minimize('hidden');
    openWindow('visible');
    manager().close('visible');

    expect(manager().focusedId).toBeNull();
    expect(windowById('hidden').mode).toBe('minimized');
    expectBoundedStack();
  });

  it('hydrates old high stacking values while preserving document, order and maximized restore state', () => {
    openWindow('normal');
    openWindow('maximized');
    manager().toggleMaximize('maximized', stageBounds);
    manager().minimize('maximized');
    const saved = manager().windows.map(item => ({ ...item, zIndex: item.id === 'normal' ? 8_000 : 12_000 }));
    manager().reset();
    manager().hydrate(saved, 'normal');

    expect(manager().focusedId).toBe('normal');
    expect(windowById('normal').zIndex).toBeLessThan(windowById('maximized').zIndex);
    expect(windowById('maximized').documentId).toBe('maximized-document');
    expectBoundedStack();
    manager().restore('maximized');
    manager().focus('maximized');
    expect(windowById('maximized').mode).toBe('maximized');
    manager().toggleMaximize('maximized', stageBounds);
    expect(windowById('maximized').bounds).toEqual(normalBounds);
    expectBoundedStack();
  });

  it.each(['missing', 'hidden', null])('clears an invalid hydrated focus (%s)', focusedId => {
    openWindow('visible');
    openWindow('hidden');
    manager().minimize('hidden');
    const saved = manager().windows;
    manager().hydrate(saved, focusedId);

    expect(manager().focusedId).toBeNull();
    expectBoundedStack();
  });
});
