import { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { useLib } from '../store/lib';
import { useUi } from '../store/ui';
import { dbPagesOf } from '../db/db';
import { NOTE_TR, STATUS_TR, type Book, type BookNote, type NoteType, type ReadingStatus } from '../types';
import { fmtDate } from './common';

const BW = 1000, BH = 640; // mantıksal kitap boyutu (ölçeklenir)
const typing = (t: EventTarget | null) => { const e = t as HTMLElement | null; return !!e && (e.tagName === 'INPUT' || e.tagName === 'TEXTAREA' || e.tagName === 'SELECT'); };
const fForPage = (p: number) => Math.floor(Math.max(1, p) / 2) + 1;

function Cover({ book }: { book: Book }) {
  return (
    <div className="cover3" style={{ background: book.coverImage ? 'url(' + book.coverImage + ') center/cover' : 'linear-gradient(145deg,' + book.color + ',#1a120c 140%)' }}>
      {!book.coverImage && <div className="ct"><div className="orn" /><h1>{book.title}</h1><p>{book.author}</p><div className="orn" /></div>}
      <div className="grain" />
    </div>
  );
}
function TitlePage({ book }: { book: Book }) {
  return (
    <div className="pg title-pg"><div className="inner"><div className="exl">EX LIBRIS</div><h1>{book.title}</h1><h2>{book.author}</h2>
      <div className="rule" /><p className="meta">{STATUS_TR[book.readingStatus]}{book.isbn ? ' · ISBN ' + book.isbn : ''}</p>{book.description && <p className="desc">{book.description}</p>}<div className="stamp">Kitaplık Evim</div></div></div>
  );
}
function PageFace({ n, text, hasNote, onNote, total }: { n: number; text: string | null; hasNote: boolean; onNote: () => void; total: number }) {
  if (n > total || text === null) return <div className="pg blank" />;
  const paras = text.split(/\n\n/);
  return (
    <div className="pg"><div className="txt">{paras.map((p, i) => <p key={i}>{p}</p>)}</div>
      <div className="pn">{n}</div>{hasNote && <button className="ribbon" onClick={(e) => { e.stopPropagation(); onNote(); }} title="Bu sayfada not var" />}</div>
  );
}

export function Reader() {
  const id = useUi((s) => s.readerBookId); const stage = useUi((s) => s.readerStage);
  const book = useLib((s) => s.books.find((b) => b.id === id));
  if (!id || !book || (stage !== 'acik' && stage !== 'donus')) return null;
  return <ReaderInner key={book.id} book={book} closing={stage === 'donus'} />;
}

function ReaderInner({ book, closing }: { book: Book; closing: boolean }) {
  const lib = useLib.getState; const startPage = useUi.getState().readerStartPage;
  const [pages, setPages] = useState<string[] | null>(null);
  const [f, setF] = useState(1); const [turn, setTurn] = useState<number | null>(null); const [drag, setDrag] = useState<{ side: 'r' | 'l'; p: number } | null>(null);
  const [drawer, setDrawer] = useState(false); const [tab, setTab] = useState<'sayfa' | 'tum' | 'imler'>('sayfa'); const [scale, setScale] = useState(1);
  const notes = useLib((s) => s.notes); const marks = useLib((s) => s.bookmarks);
  const myNotes = useMemo(() => notes.filter((n) => n.bookId === book.id), [notes, book.id]); const myMarks = useMemo(() => marks.filter((m) => m.bookId === book.id).sort((a, b) => a.pageNumber - b.pageNumber), [marks, book.id]);
  const boxRef = useRef<HTMLDivElement>(null); const turned = useRef(false);
  useEffect(() => { let alive = true; dbPagesOf(book.id).then((rows) => { if (!alive) return; const arr = rows.map((r) => r.content); setPages(arr.length ? arr : ['Bu kitabın içeriği henüz eklenmedi.\n\nEnvanter › Düzenle bölümünden bir TXT, MD, EPUB veya PDF dosyası yükleyebilir ya da metni yapıştırabilirsiniz.\n\nBu sayfaları şimdilik kendi notlarınız için kullanabilirsiniz: sağdaki “Notlar” düğmesiyle sayfaya bağlı not ekleyin.', '']); }); return () => { alive = false; }; }, [book.id]);
  const N = pages ? Math.max(2, pages.length) : 2; const M = Math.ceil(N / 2); const maxF = M + 1;
  useEffect(() => { if (pages) setF(Math.min(maxF, fForPage(startPage ?? book.lastReadPage))); }, [pages]);
  useEffect(() => { const fit = () => setScale(Math.min((window.innerWidth * 0.97) / (BW + 40), (window.innerHeight - 130) / (BH + 30), 1.35)); fit(); window.addEventListener('resize', fit); return () => window.removeEventListener('resize', fit); }, []);
  const L = f >= 1 && f - 1 >= 1 ? 2 * (f - 1) : 0; const R = f <= M ? 2 * f - 1 : 0;
  // ilerlemeyi kaydet
  useEffect(() => {
    if (!pages) return; const page = R || L || 1; lib().setLastPage(book.id, page); lib().logRead(book.id, page);
    if (book.readingStatus === 'okunacak') lib().setStatus(book.id, 'okunuyor'); if (turned.current && (R || L) >= pages.length && pages.length > 2 && book.readingStatus !== 'okundu' && book.hasContent) lib().setStatus(book.id, 'okundu');
  }, [f, pages]);
  const go = useCallback((nf: number) => { if (!pages) return; turned.current = true; const t = Math.max(0, Math.min(maxF, nf)); setF((cur) => { if (cur === t) return cur; setTurn(t > cur ? cur : cur - 1); window.setTimeout(() => setTurn(null), 950); return t; }); }, [pages, maxF]);
  const close = useCallback(() => useUi.getState().closeBook(), []);
  useEffect(() => {
    const kd = (e: KeyboardEvent) => { if (typing(e.target)) { if (e.key === 'Escape') (e.target as HTMLElement).blur(); return; }
      if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') { e.preventDefault(); turned.current = true; setF((c) => { const t = Math.min(maxF, c + 1); if (t !== c) { setTurn(c); window.setTimeout(() => setTurn(null), 950); } return t; }); }
      else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); turned.current = true; setF((c) => { const t = Math.max(0, c - 1); if (t !== c) { setTurn(t); window.setTimeout(() => setTurn(null), 950); } return t; }); }
      else if (e.key === 'Escape') close(); else if (e.key.toLowerCase() === 'n') setDrawer((d) => !d); else if (e.key === 'Home') go(1); else if (e.key === 'End') go(M); };
    window.addEventListener('keydown', kd); return () => window.removeEventListener('keydown', kd);
  }, [maxF, M, go, close]);
  // fare ile köşeden tutup çevirme
  const startDrag = (e: React.PointerEvent) => {
    if (!pages || typing(e.target) || (e.target as HTMLElement).closest('.ribbon')) return;
    const rect = boxRef.current!.getBoundingClientRect(); const rx = (e.clientX - rect.left) / rect.width;
    const side: 'r' | 'l' | null = rx > 0.62 && f <= M ? 'r' : rx < 0.38 && f >= 1 ? 'l' : null; if (!side) return;
    const x0 = e.clientX; const pw = (rect.width / 2) * 0.95; let moved = false; setDrag({ side, p: 0 });
    const mv = (ev: PointerEvent) => { const dx = side === 'r' ? x0 - ev.clientX : ev.clientX - x0; const p = Math.max(0, Math.min(1, dx / pw)); if (p > 0.02) moved = true; setDrag({ side, p }); };
    const up = (ev: PointerEvent) => { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up);
      const dx = side === 'r' ? x0 - ev.clientX : ev.clientX - x0; const p = dx / pw; setDrag(null);
      if (p > 0.28 || (!moved && (rx > 0.84 || rx < 0.16))) go(side === 'r' ? f + 1 : f - 1); };
    window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up); e.preventDefault();
  };
  const pageNotes = (n: number) => myNotes.some((x) => x.pageNumber === n);
  const sheets = useMemo(() => Array.from({ length: M + 1 }, (_, i) => i), [M]);
  const txt = (n: number) => (pages && n >= 1 && n <= pages.length ? pages[n - 1] : n >= 1 && n <= N ? '' : null);
  const hasMark = R ? myMarks.some((m) => m.pageNumber === R) : false;
  return (
    <div className={'reader' + (closing ? ' closing' : '')}>
      <div className="r-top">
        <div className="r-title"><b>{book.title}</b><span>{book.author}</span></div>
        <div className="grow" />
        <label className="r-jump">Sayfa <input type="number" min={1} max={N} value={R || L || 1} onChange={(e) => { const v = Math.max(1, Math.min(N, +e.target.value || 1)); go(fForPage(v)); }} /> / {N}</label>
        <select className="r-st" value={book.readingStatus} onChange={(e) => lib().setStatus(book.id, e.target.value as ReadingStatus)}>{Object.entries(STATUS_TR).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <button className={'rbtn' + (hasMark ? ' on' : '')} onClick={() => { const pg = R || L; if (!pg) return; const ex = myMarks.find((m) => m.pageNumber === pg); if (ex) lib().deleteBookmark(ex.id); else lib().addBookmark(book.id, pg, 'Sayfa ' + pg); }}>{hasMark ? '★ Yer imi' : '☆ Yer imi'}</button>
        <button className={'rbtn' + (drawer ? ' on' : '')} onClick={() => setDrawer((d) => !d)}>Notlar ({myNotes.length})</button>
        <button className="rbtn" onClick={() => { lib().holdBook(book.id); close(); useUi.getState().say('Kitap elinizde. Bir rafa tıklayarak bırakın.'); }}>Elime al</button>
        <button className="rbtn primary" onClick={close}>Kitabı kapat</button>
      </div>
      <div className="r-stage" style={{ paddingRight: drawer ? 360 : 0, ["--dr" as string]: drawer && window.innerWidth > 760 ? "350px" : "0px" }}>
        <div className="book-wrap" style={{ transform: 'scale(' + scale + ')', width: BW, height: BH }}>
          <div className="book3d" ref={boxRef} onPointerDown={startDrag}>
            <div className="boards" style={{ background: 'linear-gradient(135deg,' + book.color + ',#150e09)' }} />
            <div className="stackL" style={{ width: Math.min(26, f * 2.4), opacity: f > 0 ? 1 : 0 }} /><div className="stackR" style={{ width: Math.min(26, (maxF - f) * 2.4), opacity: f <= M ? 1 : 0 }} />
            <div className="gutter" />
            {!pages ? <div className="loading">Sayfalar yükleniyor…</div> : sheets.map((i) => {
              const flipped = i < f; let ang = flipped ? -180 : 0; let dragging = false;
              if (drag?.side === 'r' && i === f) { ang = -180 * drag.p; dragging = true; } if (drag?.side === 'l' && i === f - 1) { ang = -180 * (1 - drag.p); dragging = true; }
              const z = turn === i || dragging ? 500 : flipped ? i + 1 : M + 2 - i;
              return (
                <div key={i} className={'sheet' + (dragging ? ' dragging' : '') + (turn === i ? ' turning' : '')} style={{ transform: 'rotateY(' + ang + 'deg)', zIndex: z }}>
                  <div className="face front">{i === 0 ? <Cover book={book} /> : <PageFace n={2 * i - 1} text={txt(2 * i - 1)} total={N} hasNote={pageNotes(2 * i - 1)} onNote={() => { setDrawer(true); setTab('sayfa'); }} />}<div className="shade" /></div>
                  <div className="face back">{i === 0 ? <TitlePage book={book} /> : <PageFace n={2 * i} text={txt(2 * i)} total={N} hasNote={pageNotes(2 * i)} onNote={() => { setDrawer(true); setTab('sayfa'); }} />}<div className="shade" /></div>
                </div>
              );
            })}
            {pages && f > M && <div className="backcover" style={{ background: 'linear-gradient(135deg,' + book.color + ',#150e09)' }}><span>Son</span></div>}
          </div>
        </div>
        <button className="nav-arrow left" onClick={() => go(f - 1)} disabled={f <= 0} aria-label="Önceki sayfa">‹</button>
        <button className="nav-arrow right" onClick={() => go(f + 1)} disabled={f >= maxF} aria-label="Sonraki sayfa">›</button>
        <div className="r-hint">← → tuşları • sayfa köşesinden tutup sürükleyin • N: notlar • Esc: kapat</div>
      </div>
      {drawer && <NotesDrawer book={book} L={L} R={R} tab={tab} setTab={setTab} notes={myNotes} marks={myMarks} go={(p) => go(fForPage(p))} />}
    </div>
  );
}

function NoteItem({ n }: { n: BookNote }) {
  const [edit, setEdit] = useState(false); const [v, setV] = useState(n.content); const [t, setT] = useState<NoteType>(n.noteType);
  return (
    <li className="note"><div className="nh"><b>{n.pageNumber ? 'Sayfa ' + n.pageNumber : 'Genel'}</b><span>{NOTE_TR[n.noteType]}</span><i>{fmtDate(n.updatedAt)}</i></div>
      {edit ? (<><select value={t} onChange={(e) => setT(e.target.value as NoteType)}>{Object.entries(NOTE_TR).map(([k, x]) => <option key={k} value={k}>{x}</option>)}</select><textarea rows={4} value={v} onChange={(e) => setV(e.target.value)} />
        <div className="btns"><button className="btn sm primary" onClick={() => { useLib.getState().updateNote(n.id, v, t); setEdit(false); }}>Kaydet</button><button className="btn sm ghost" onClick={() => { setV(n.content); setEdit(false); }}>Vazgeç</button></div></>)
        : (<><p>{n.content}</p><div className="btns"><button className="btn sm ghost" onClick={() => setEdit(true)}>Düzenle</button><button className="btn sm danger" onClick={() => useLib.getState().deleteNote(n.id)}>Sil</button></div></>)}
    </li>
  );
}
function NotesDrawer({ book, L, R, tab, setTab, notes, marks, go }: { book: Book; L: number; R: number; tab: 'sayfa' | 'tum' | 'imler'; setTab: (t: 'sayfa' | 'tum' | 'imler') => void; notes: BookNote[]; marks: { id: string; pageNumber: number; name: string }[]; go: (p: number) => void }) {
  const [target0, setTarget] = useState<string>('R'); const target = target0 === 'R' && !R ? (L ? 'L' : 'G') : target0 === 'L' && !L ? (R ? 'R' : 'G') : target0; const [type, setType] = useState<NoteType>('sayfa'); const [text, setText] = useState('');
  const tgtPage = target === 'R' ? R : target === 'L' ? L : null;
  const visible = notes.filter((n) => n.pageNumber !== null && (n.pageNumber === L || n.pageNumber === R)).sort((a, b) => (a.pageNumber! - b.pageNumber!));
  const list = tab === 'sayfa' ? visible : [...notes].sort((a, b) => (a.pageNumber ?? 0) - (b.pageNumber ?? 0));
  const add = () => { if (!text.trim()) return; useLib.getState().addNote(book.id, target === 'G' ? null : tgtPage, target === 'G' ? 'genel' : type, text.trim()); setText(''); };
  return (
    <aside className="drawer" onPointerDown={(e) => e.stopPropagation()}>
      <div className="tabs"><button className={tab === 'sayfa' ? 'on' : ''} onClick={() => setTab('sayfa')}>Bu sayfalar</button><button className={tab === 'tum' ? 'on' : ''} onClick={() => setTab('tum')}>Tüm notlar ({notes.length})</button><button className={tab === 'imler' ? 'on' : ''} onClick={() => setTab('imler')}>Yer imleri ({marks.length})</button></div>
      {tab !== 'imler' ? (
        <>
          <div className="addnote">
            <div className="two"><select value={target} onChange={(e) => setTarget(e.target.value)}>{R ? <option value="R">Sağ sayfa ({R})</option> : null}{L ? <option value="L">Sol sayfa ({L})</option> : null}<option value="G">Genel kitap notu</option></select>
              <select value={type} disabled={target === 'G'} onChange={(e) => setType(e.target.value as NoteType)}>{Object.entries(NOTE_TR).filter(([k]) => k !== 'genel').map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
            <textarea rows={3} placeholder={target === 'G' ? 'Kitap hakkında genel not…' : (tgtPage ?? '') + '. sayfa için not…'} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) add(); }} />
            <button className="btn primary" onClick={add}>Notu ekle</button>
          </div>
          <ul className="notes">{list.map((n) => <NoteItem key={n.id} n={n} />)}{list.length === 0 && <li className="empty">{tab === 'sayfa' ? 'Bu sayfalarda not yok.' : 'Bu kitapta henüz not yok.'}</li>}</ul>
          {tab === 'tum' && <div className="hint">Not satırına tıklayıp sayfaya gitmek için “Yer imleri” sekmesini veya sayfa kutusunu kullanın.</div>}
        </>
      ) : (
        <ul className="notes">{marks.map((m) => <li key={m.id} className="note"><div className="nh"><b>{m.name}</b></div><div className="btns"><button className="btn sm" onClick={() => go(m.pageNumber)}>Sayfaya git</button><button className="btn sm danger" onClick={() => useLib.getState().deleteBookmark(m.id)}>Sil</button></div></li>)}{marks.length === 0 && <li className="empty">Yer imi yok. Üstteki ☆ Yer imi düğmesini kullanın.</li>}</ul>
      )}
    </aside>
  );
}
