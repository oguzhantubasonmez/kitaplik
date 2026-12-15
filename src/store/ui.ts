import { create } from 'zustand';
import type { Quality } from '../types';

export interface Teleport { x: number; z: number; yaw: number; pitch?: number; instant?: boolean; token: number }
export interface Hover { id: string; x: number; y: number }
export type Toast = { text: string; kind: 'info' | 'hata'; token: number } | null;

interface UiState {
  started: boolean; setStarted: (v: boolean) => void;
  readerBookId: string | null; readerStage: 'yok' | 'ucus' | 'acik' | 'donus'; readerStartPage: number | null;
  openBook: (id: string, page?: number) => void; readerReady: () => void; closeBook: () => void; finishClose: () => void;
  hover: Hover | null; setHover: (h: Hover | null) => void;
  highlightBookId: string | null; setHighlight: (id: string | null) => void;
  toast: Toast; say: (text: string, kind?: 'info' | 'hata') => void;
  seatedId: string | null; setSeated: (id: string | null) => void;
  nearSeat: string | null; nearDoor: string | null; setNear: (s: string | null, d: string | null) => void;
  joy: { x: number; y: number }; setJoy: (x: number, y: number) => void;
  teleport: Teleport | null; goTo: (t: Omit<Teleport, 'token'>) => void;
  fade: number; setFade: (v: number) => void;
  quality: Quality; setQuality: (q: Quality) => void;
  sensitivity: number; setSensitivity: (v: number) => void;
  audioOn: boolean; setAudioOn: (v: boolean) => void;
  hudHidden: boolean; setHudHidden: (v: boolean) => void;
  fps: number; setFps: (v: number) => void;
  webglLost: boolean; setWebglLost: (v: boolean) => void;
  dropHint: string | null; setDropHint: (s: string | null) => void;
}
const ls = (k: string, d: string) => { try { return localStorage.getItem(k) ?? d; } catch { return d; } };
let tk = 1;
export const useUi = create<UiState>((set, get) => ({
  started: false, setStarted: (v) => set({ started: v }),
  readerBookId: null, readerStage: 'yok', readerStartPage: null,
  openBook: (id, page) => { if (get().readerBookId) return; set({ readerBookId: id, readerStage: 'ucus', hover: null, readerStartPage: page ?? null }); },
  readerReady: () => set({ readerStage: 'acik' }),
  closeBook: () => set({ readerStage: 'donus' }),
  finishClose: () => set({ readerBookId: null, readerStage: 'yok' }),
  hover: null, setHover: (h) => set({ hover: h }),
  highlightBookId: null, setHighlight: (id) => set({ highlightBookId: id }),
  toast: null, say: (text, kind = 'info') => { const token = ++tk; set({ toast: { text, kind, token } }); setTimeout(() => { if (get().toast?.token === token) set({ toast: null }); }, 3800); },
  seatedId: null, setSeated: (id) => set({ seatedId: id }),
  nearSeat: null, nearDoor: null, setNear: (s, d) => { const c = get(); if (c.nearSeat !== s || c.nearDoor !== d) set({ nearSeat: s, nearDoor: d }); },
  joy: { x: 0, y: 0 }, setJoy: (x, y) => set({ joy: { x, y } }),
  teleport: null, goTo: (t) => set({ teleport: { ...t, token: ++tk } }),
  fade: 0, setFade: (v) => set({ fade: v }),
  quality: (ls('kq', 'orta') as Quality), setQuality: (q) => { try { localStorage.setItem('kq', q); } catch { /* */ } set({ quality: q }); },
  sensitivity: parseFloat(ls('ks', '1')), setSensitivity: (v) => { try { localStorage.setItem('ks', String(v)); } catch { /* */ } set({ sensitivity: v }); },
  audioOn: true, setAudioOn: (v) => set({ audioOn: v }),
  hudHidden: false, setHudHidden: (v) => set({ hudHidden: v }),
  fps: 0, setFps: (v) => set({ fps: v }),
  webglLost: false, setWebglLost: (v) => set({ webglLost: v }),
  dropHint: null, setDropHint: (s) => set({ dropHint: s })
}));
