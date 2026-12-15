import { type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import type { Book } from '../types';
import { STATUS_TR } from '../types';
import { useLib } from '../store/lib';

export function Panel({ title, children, wide, actions }: { title: string; children: ReactNode; wide?: boolean; actions?: ReactNode }) {
  const nav = useNavigate();
  return (
    <aside className={'panel' + (wide ? ' wide' : '')} role="dialog" aria-label={title}>
      <header className="panel-h"><h2>{title}</h2><div className="grow" />{actions}<button className="x" onClick={() => nav('/')} aria-label="Kapat">Kapat ✕</button></header>
      <div className="panel-b">{children}</div>
    </aside>
  );
}
export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return <label className="field"><span className="lab">{label}</span>{children}{hint && <span className="hint">{hint}</span>}</label>;
}
export function Slider({ label, value, min, max, step = 0.01, onChange, fmt }: { label: string; value: number; min: number; max: number; step?: number; onChange: (v: number) => void; fmt?: (v: number) => string }) {
  return (
    <label className="field slider"><span className="lab">{label}<b>{fmt ? fmt(value) : value.toFixed(2)}</b></span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(parseFloat(e.target.value))} /></label>
  );
}
export function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return <label className="toggle"><input type="checkbox" checked={value} onChange={(e) => onChange(e.target.checked)} /><span className="sw" /><span>{label}</span></label>;
}
export function useLocationText() {
  const rooms = useLib((s) => s.rooms); const bss = useLib((s) => s.bookshelves); const shs = useLib((s) => s.shelves); const held = useLib((s) => s.heldBookId);
  return (b: Book): string => {
    if (held === b.id) return 'Elinizde';
    if (!b.currentShelfId) return 'Rafta değil';
    const sh = shs.find((x) => x.id === b.currentShelfId); const bs = bss.find((x) => x.id === b.currentBookshelfId); const r = rooms.find((x) => x.id === b.currentRoomId);
    return [r?.name, bs?.name, sh ? (sh.index + 1) + '. raf' : ''].filter(Boolean).join(' › ');
  };
}
export const statusBadge = (s: Book['readingStatus']) => <span className={'badge ' + s}>{STATUS_TR[s]}</span>;
export const fmtDate = (t: number) => new Date(t).toLocaleString('tr-TR', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
