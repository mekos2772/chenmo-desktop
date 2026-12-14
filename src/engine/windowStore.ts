import { create } from 'zustand';
export type WindowMode = 'normal' | 'minimized' | 'maximized';
export interface WindowBounds { x: number; y: number; width: number; height: number; }
export interface WindowState { id: string; appId: string; title: string; bounds: WindowBounds; restoreBounds?: WindowBounds; mode: WindowMode; zIndex: number; dirty: boolean; documentId?: string; modalParentId?: string; minimizedFrom?: 'normal' | 'maximized'; }
interface WindowManagerState {
  windows: WindowState[]; focusedId: string | null; nextZIndex: number;
  open: (window: Omit<WindowState, 'zIndex' | 'mode'> & { mode?: WindowMode }) => string;
  focus: (id: string) => void; updateBounds: (id: string, bounds: WindowBounds) => void; setDirty: (id: string, dirty: boolean) => void; setDocument: (id: string, documentId: string, title: string) => void;
  minimize: (id: string) => void; toggleMaximize: (id: string, stage: WindowBounds) => void; restore: (id: string) => void; close: (id: string) => void; hydrate: (windows: WindowState[], focusedId: string | null) => void; reset: () => void;
}
const emptyState = { windows: [] as WindowState[], focusedId: null as string | null, nextZIndex: 1 };
function compact(windows: WindowState[], topId?: string): WindowState[] {
  const order = [...windows].sort((a, b) => a.zIndex - b.zIndex).filter(item => item.id !== topId).map(item => item.id);
  if (topId) order.push(topId);
  return windows.map(item => ({ ...item, zIndex: order.indexOf(item.id) + 1 }));
}
export const useWindowStore = create<WindowManagerState>((set, get) => ({
  ...emptyState,
  open: window => {
    if (get().windows.some(item => item.id === window.id)) { get().restore(window.id); get().focus(window.id); return window.id; }
    set(state => ({ windows: [...compact(state.windows), { ...window, mode: window.mode ?? 'normal', zIndex: state.windows.length + 1 }], focusedId: window.mode === 'minimized' ? state.focusedId : window.id, nextZIndex: state.windows.length + 2 }));
    return window.id;
  },
  focus: id => set(state => {
    if (state.focusedId === id || !state.windows.some(item => item.id === id && item.mode !== 'minimized')) return state;
    return { windows: compact(state.windows, id), focusedId: id, nextZIndex: state.windows.length + 1 };
  }),
  updateBounds: (id, bounds) => set(state => ({ windows: state.windows.map(item => item.id === id ? { ...item, bounds, mode: 'normal' } : item) })),
  setDirty: (id, dirty) => set(state => ({ windows: state.windows.map(item => item.id === id ? { ...item, dirty } : item) })),
  setDocument: (id, documentId, title) => set(state => ({ windows: state.windows.map(item => item.id === id ? { ...item, documentId, title } : item) })),
  minimize: id => set(state => {
    const target = state.windows.find(item => item.id === id);
    if (!target || target.mode === 'minimized') return state;
    const top = state.windows.filter(item => item.id !== id && item.mode !== 'minimized').sort((a, b) => b.zIndex - a.zIndex)[0];
    return { windows: state.windows.map(item => item.id === id ? { ...item, minimizedFrom: item.mode === 'maximized' ? 'maximized' : 'normal', mode: 'minimized' } : item), focusedId: state.focusedId === id ? top?.id ?? null : state.focusedId };
  }),
  toggleMaximize: (id, stage) => set(state => ({ windows: state.windows.map(item => item.id !== id ? item : item.mode === 'maximized' ? { ...item, mode: 'normal', bounds: item.restoreBounds ?? item.bounds, restoreBounds: undefined } : { ...item, mode: 'maximized', restoreBounds: item.bounds, bounds: stage }) })),
  restore: id => set(state => ({ windows: state.windows.map(item => item.id === id && item.mode === 'minimized' ? { ...item, mode: item.minimizedFrom ?? 'normal', minimizedFrom: undefined } : item) })),
  close: id => set(state => {
    const windows = compact(state.windows.filter(item => item.id !== id));
    const top = windows.filter(item => item.mode !== 'minimized').sort((a, b) => b.zIndex - a.zIndex)[0];
    return { windows, focusedId: state.focusedId === id ? top?.id ?? null : state.focusedId, nextZIndex: windows.length + 1 };
  }),
  hydrate: (windows, focusedId) => set({ windows: compact(windows), focusedId: windows.some(item => item.id === focusedId && item.mode !== 'minimized') ? focusedId : null, nextZIndex: windows.length + 1 }),
  reset: () => set(emptyState),
}));
