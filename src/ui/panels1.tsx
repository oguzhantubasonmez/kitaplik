import { useMemo, useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useLib, booksOnShelf, usedOnShelf } from '../store/lib';
import { useUi } from '../store/ui';
import { STATUS_TR, type Book, type ReadingStatus } from '../types';
import { Panel, Field, useLocationText, statusBadge } from './common';
import { locateBook, goToRoom } from '../scene/nav';
import { importFile, fileToCover } from '../lib/import';

export function InventoryPanel() {
  const books = useLib((s) => s.books); const rooms = useLib((s) => s.rooms); const bss = useLib((s) => s.bookshelves); const notes = useLib((s) => s.notes);
  const nav = useNavigate(); const loc = useLocationText();
  const [q, setQ] = useState(''); const [st, setSt] = useState<string>(''); const [room, setRoom] = useState(''); const [bs, setBs] = useState(''); const [onlyNotes, setOnlyNotes] = useState(false);
  const noteCount = useMemo(() => { const m = new Map<string, number>(); for (const n of notes) m.set(n.bookId, (m.get(n.bookId) ?? 0) + 1); return m; }, [notes]);
  const list = useMemo(() => {
    const k = q.trim().toLocaleLowerCase('tr');
    return books.filter((b) => (!k || b.title.toLocaleLowerCase('tr').includes(k) || b.author.toLocaleLowerCase('tr').includes(k) || b.isbn.replace(/[-\s]/g, '').includes(k.replace(/[-\s]/g, ''))) && (!st || b.readingStatus === st) && (!room || b.currentRoomId === room || (room === '_none' && !b.currentRoomId)) && (!bs || b.currentBookshelfId === bs) && (!onlyNotes || noteCount.has(b.id)))
      .sort((a, b) => a.title.localeCompare(b.title, 'tr'));
  }, [books, q, st, room, bs, onlyNotes, noteCount]);
  return (
    <Panel title={'Kitap envanteri (' + books.length + ')'} wide actions={<button className="btn" onClick={() => nav('/kitap-ekle')}>+ Kitap ekle</button>}>
      <div className="filters">
        <input className="search" placeholder="Ad, yazar veya ISBN ara…" value={q} onChange={(e) => setQ(e.target.value)} autoFocus />
        <select value={st} onChange={(e) => setSt(e.target.value)}><option value="">Tüm durumlar</option>{Object.entries(STATUS_TR).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <select value={room} onChange={(e) => { setRoom(e.target.value); setBs(''); }}><option value="">Tüm odalar</option>{rooms.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}<option value="_none">Rafta değil</option></select>
        <select value={bs} onChange={(e) => setBs(e.target.value)} disabled={!room || room === '_none'}><option value="">Tüm kitaplıklar</option>{bss.filter((b) => b.roomId === room).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select>
        <label className="chk"><input type="checkbox" checked={onlyNotes} onChange={(e) => setOnlyNotes(e.target.checked)} /> Notu olanlar</label>
      </div>
      <div className="count">{list.length} kitap{list.length > 250 ? ' (ilk 250 gösteriliyor — aramayı daraltın)' : ''}</div>
      <ul className="rows">
        {list.slice(0, 250).map((b) => (
          <li key={b.id} className="row">
            <div className="spine" style={{ background: b.color, width: Math.max(10, b.thickness * 3) }} />
            <div className="grow"><div className="t">{b.title}</div><div className="s">{b.author || 'Yazar yok'}{b.isbn ? ' · ISBN ' + b.isbn : ''}</div><div className="loc">{loc(b)}</div></div>
            <div className="meta">{statusBadge(b.readingStatus)}{noteCount.get(b.id) ? <span className="nc">{noteCount.get(b.id)} not</span> : null}</div>
            <div className="acts">
              <button className="btn sm" onClick={() => { nav('/'); locateBook(b.id); }}>Göster</button>
              <button className="btn sm" onClick={() => { nav('/'); setTimeout(() => useUi.getState().openBook(b.id), 100); }}>Oku</button>
              <button className="btn sm ghost" onClick={() => nav('/tasi?kitap=' + b.id)}>Taşı</button>
              <button className="btn sm ghost" onClick={() => nav('/kitap/' + b.id)}>Düzenle</button>
            </div>
          </li>
        ))}
        {list.length === 0 && <li className="empty">Eşleşen kitap yok.</li>}
      </ul>
    </Panel>
  );
}

export function LibraryPanel() {
  const books = useLib((s) => s.books); const rooms = useLib((s) => s.rooms); const nav = useNavigate();
  const groups = useMemo(() => [...rooms.map((r) => ({ id: r.id, name: r.name, items: books.filter((b) => b.currentRoomId === r.id) })), { id: '_n', name: 'Rafta olmayanlar', items: books.filter((b) => !b.currentRoomId) }].filter((g) => g.items.length), [books, rooms]);
  return (
    <Panel title="Kitaplığım" wide>
      {groups.map((g) => (
        <section key={g.id} className="grp"><h3>{g.name} <small>{g.items.length}</small></h3>
          <div className="cards">{g.items.map((b) => (
            <button key={b.id} className="card" onClick={() => nav('/kitap/' + b.id)} title={b.title}>
              <div className="cover" style={{ background: b.coverImage ? 'url(' + b.coverImage + ') center/cover' : 'linear-gradient(135deg,' + b.color + ',#111)' }}>{!b.coverImage && <span>{b.title}</span>}</div>
              <div className="ct">{b.title}</div><div className="ca">{b.author}</div>
            </button>))}</div>
        </section>))}
    </Panel>
  );
}

function shelfOptions(roomId: string) {
  const s = useLib.getState(); const bss = s.bookshelves.filter((b) => b.roomId === roomId);
  return bss.map((b) => ({ b, shelves: s.shelves.filter((x) => x.bookshelfId === b.id).sort((a, c) => a.index - c.index) }));
}

/** Kitap ekleme + düzenleme (id varsa düzenleme) */
export function BookFormPanel() {
  const { id } = useParams(); const nav = useNavigate(); const lib = useLib.getState; const books = useLib((s) => s.books); const rooms = useLib((s) => s.rooms); useLib((s) => s.bookshelves); useLib((s) => s.shelves);
  const cur = useLib((s) => s.currentRoomId); const loc = useLocationText();
  const editing = id ? books.find((b) => b.id === id) : undefined;
  const [f, setF] = useState({ title: '', author: '', isbn: '', description: '', status: 'okunacak' as ReadingStatus, cover: null as string | null, text: '', fileName: null as string | null });
  const [place, setPlace] = useState<'auto' | 'manual' | 'none'>('auto'); const [roomId, setRoomId] = useState(cur ?? ''); const [bsId, setBsId] = useState(''); const [shId, setShId] = useState('');
  const [busy, setBusy] = useState(false); const [msg, setMsg] = useState('');
  useEffect(() => { if (editing) setF({ title: editing.title, author: editing.author, isbn: editing.isbn, description: editing.description, status: editing.readingStatus, cover: editing.coverImage, text: '', fileName: editing.filePath }); }, [editing?.id]);
  const opts = shelfOptions(roomId);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((o) => ({ ...o, [k]: v }));
  const onFile = async (file?: File) => { if (!file) return; setBusy(true); setMsg('Dosya okunuyor…'); try { const r = await importFile(file); set('text', r.text); setF((o) => ({ ...o, text: r.text, fileName: file.name, title: o.title || r.title || file.name.replace(/\.[^.]+$/, ''), author: o.author || r.author || '' })); setMsg(file.name + ' okundu (' + r.text.length.toLocaleString('tr-TR') + ' karakter).'); } catch (e) { setMsg('Dosya okunamadı: ' + (e as Error).message); } setBusy(false); };
  const onCover = async (file?: File) => { if (!file) return; set('cover', await fileToCover(file)); };
  const submit = async () => {
    if (!f.title.trim()) { setMsg('Kitap adı gerekli.'); return; }
    setBusy(true);
    if (editing) {
      lib().updateBook(editing.id, { title: f.title.trim(), author: f.author.trim(), isbn: f.isbn.trim(), description: f.description, coverImage: f.cover, readingStatus: f.status });
      if (f.text.trim()) { const n = await lib().setBookContent(editing.id, f.text, f.fileName); useUi.getState().say('İçerik güncellendi: ' + n + ' sayfa.'); } else useUi.getState().say('Kitap güncellendi.');
      nav('/envanter');
    } else {
      const target = place === 'manual' && shId ? { roomId, bookshelfId: bsId, shelfId: shId } : place === 'auto' ? ('auto' as const) : null;
      const b = await lib().addBook({ title: f.title, author: f.author, isbn: f.isbn, description: f.description, coverImage: f.cover, readingStatus: f.status, text: f.text, fileName: f.fileName }, target, roomId || cur);
      const nb = lib().books.find((x) => x.id === b.id)!;
      useUi.getState().say(nb.currentShelfId ? '"' + nb.title + '" eklendi: ' + loc(nb) : '"' + nb.title + '" eklendi ancak yerleştirilemedi (raf dolu).', nb.currentShelfId ? 'info' : 'hata');
      nav('/'); if (nb.currentShelfId) setTimeout(() => locateBook(nb.id), 300);
    }
    setBusy(false);
  };
  return (
    <Panel title={editing ? 'Kitabı düzenle' : 'Kitap ekle'}>
      <div className="form">
        <Field label="Kitap adı *"><input value={f.title} onChange={(e) => set('title', e.target.value)} autoFocus /></Field>
        <Field label="Yazar"><input value={f.author} onChange={(e) => set('author', e.target.value)} /></Field>
        <div className="two"><Field label="ISBN"><input value={f.isbn} onChange={(e) => set('isbn', e.target.value)} inputMode="numeric" /></Field>
          <Field label="Okuma durumu"><select value={f.status} onChange={(e) => set('status', e.target.value as ReadingStatus)}>{Object.entries(STATUS_TR).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field></div>
        <Field label="Açıklama"><textarea rows={3} value={f.description} onChange={(e) => set('description', e.target.value)} /></Field>
        <Field label="Kapak görseli" hint="JPG/PNG — kitabın ön kapağında 3D olarak görünür.">
          <div className="filerow">{f.cover && <img src={f.cover} alt="" className="thumb" />}<input type="file" accept="image/*" onChange={(e) => void onCover(e.target.files?.[0])} /></div></Field>
        <Field label="Kitap içeriği (TXT, MD, EPUB, PDF)" hint={editing ? 'Yeni dosya seçerseniz sayfalar yeniden oluşturulur; notlar korunur.' : 'Sayfalara bölünür; okurken sayfa çevirirsiniz.'}>
          <input type="file" accept=".txt,.md,.epub,.pdf,text/plain" onChange={(e) => void onFile(e.target.files?.[0])} /></Field>
        <Field label="…veya metni yapıştırın"><textarea rows={4} value={f.text} onChange={(e) => set('text', e.target.value)} placeholder="Kitap metni…" /></Field>
        {editing && <div className="hint">Mevcut: {editing.hasContent ? editing.pageCount + ' sayfa' : 'içerik yok'}{editing.filePath ? ' · ' + editing.filePath : ''}</div>}
        {!editing && (
          <fieldset className="place"><legend>Yerleştirme</legend>
            <div className="seg"><button className={place === 'auto' ? 'on' : ''} onClick={() => setPlace('auto')}>Otomatik</button><button className={place === 'manual' ? 'on' : ''} onClick={() => setPlace('manual')}>Rafı seç</button><button className={place === 'none' ? 'on' : ''} onClick={() => setPlace('none')}>Sonra</button></div>
            {place !== 'none' && <Field label="Oda"><select value={roomId} onChange={(e) => { setRoomId(e.target.value); setBsId(''); setShId(''); }}>{rooms.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select></Field>}
            {place === 'manual' && <div className="two">
              <Field label="Kitaplık"><select value={bsId} onChange={(e) => { setBsId(e.target.value); setShId(''); }}><option value="">Seçin…</option>{opts.map((o) => <option key={o.b.id} value={o.b.id}>{o.b.name}</option>)}</select></Field>
              <Field label="Raf"><select value={shId} onChange={(e) => setShId(e.target.value)}><option value="">Seçin…</option>{(opts.find((o) => o.b.id === bsId)?.shelves ?? []).map((s) => <option key={s.id} value={s.id}>{s.index + 1}. raf ({Math.round(usedOnShelf(useLib.getState().books, s.id))}/{s.capacity} cm)</option>)}</select></Field></div>}
          </fieldset>
        )}
        {msg && <div className="msg">{msg}</div>}
        <div className="btns"><button className="btn primary" disabled={busy} onClick={() => void submit()}>{busy ? 'Bekleyin…' : editing ? 'Kaydet' : 'Ekle ve rafa koy'}</button>
          {editing && <button className="btn danger" onClick={() => { if (confirm('Bu kitap ve tüm notları silinsin mi?')) { lib().deleteBook(editing.id); nav('/envanter'); } }}>Sil</button>}</div>
      </div>
    </Panel>
  );
}

/** Kitap taşıma paneli: kitap → oda → kitaplık → raf */
export function MovePanel() {
  const books = useLib((s) => s.books); const rooms = useLib((s) => s.rooms); const cur = useLib((s) => s.currentRoomId); useLib((s) => s.shelves); useLib((s) => s.bookshelves);
  const nav = useNavigate(); const loc = useLocationText();
  const qs = new URLSearchParams(location.hash.split('?')[1] ?? '');
  const [bookId, setBookId] = useState(qs.get('kitap') ?? ''); const [q, setQ] = useState('');
  const [roomId, setRoomId] = useState(cur ?? ''); const [bsId, setBsId] = useState(''); const [shId, setShId] = useState('');
  const opts = shelfOptions(roomId); const book = books.find((b) => b.id === bookId);
  const filtered = useMemo(() => { const k = q.toLocaleLowerCase('tr'); return books.filter((b) => !k || b.title.toLocaleLowerCase('tr').includes(k) || b.author.toLocaleLowerCase('tr').includes(k)).slice(0, 80); }, [books, q]);
  const go = () => {
    if (!book || !shId) return; const err = useLib.getState().moveBook(book.id, { roomId, bookshelfId: bsId, shelfId: shId });
    useUi.getState().say(err ?? '"' + book.title + '" taşındı: ' + loc(useLib.getState().books.find((b) => b.id === book.id)!), err ? 'hata' : 'info'); if (!err) { setShId(''); }
  };
  return (
    <Panel title="Kitap taşı">
      <div className="form">
        <Field label="1. Kitabı seç"><input placeholder="Kitap ara…" value={q} onChange={(e) => setQ(e.target.value)} /></Field>
        <select size={6} className="list" value={bookId} onChange={(e) => setBookId(e.target.value)}>{filtered.map((b) => <option key={b.id} value={b.id}>{b.title} — {b.author}</option>)}</select>
        {book && <div className="hint">Şu an: {loc(book)} · {book.thickness} cm kalınlık</div>}
        <Field label="2. Hedef oda"><select value={roomId} onChange={(e) => { setRoomId(e.target.value); setBsId(''); setShId(''); }}>{rooms.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select></Field>
        <Field label="3. Hedef kitaplık"><select value={bsId} onChange={(e) => { setBsId(e.target.value); setShId(''); }}><option value="">Seçin…</option>{opts.map((o) => <option key={o.b.id} value={o.b.id}>{o.b.name}</option>)}</select></Field>
        <Field label="4. Hedef raf"><select value={shId} onChange={(e) => setShId(e.target.value)}><option value="">Seçin…</option>{(opts.find((o) => o.b.id === bsId)?.shelves ?? []).map((s) => { const free = s.capacity - usedOnShelf(useLib.getState().books, s.id); return <option key={s.id} value={s.id}>{s.index + 1}. raf · {booksOnShelf(useLib.getState().books, s.id).length} kitap · {Math.max(0, Math.round(free))} cm boş</option>; })}</select></Field>
        <div className="btns"><button className="btn primary" disabled={!book || !shId} onClick={go}>Taşı</button>
          <button className="btn" disabled={!book} onClick={() => { if (book) { nav('/'); useLib.getState().holdBook(book.id); useUi.getState().say('Kitap elinize alındı. Bir rafa tıklayarak bırakın.'); } }}>Elime al</button>
          <button className="btn ghost" disabled={!book?.currentRoomId} onClick={() => { if (book?.currentRoomId) { nav('/'); goToRoom(book.currentRoomId); } }}>Odasına git</button></div>
      </div>
    </Panel>
  );
}
export type { Book };
