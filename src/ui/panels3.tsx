import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLib } from '../store/lib';
import { useUi } from '../store/ui';
import { NOTE_TR, STATUS_TR } from '../types';
import { Panel, Field, Slider, Toggle, fmtDate, statusBadge } from './common';
import { dbExportAll, dbImportAll } from '../db/db';
import { audio } from '../audio/ambience';

export function NotesPanel() {
  const notes = useLib((s) => s.notes); const books = useLib((s) => s.books); const nav = useNavigate(); const [q, setQ] = useState('');
  const rows = useMemo(() => notes.map((n) => ({ n, b: books.find((b) => b.id === n.bookId) })).filter((x) => x.b && (q.trim() === '' || (x.n.content + ' ' + x.b.title).toLocaleLowerCase('tr').includes(q.trim().toLocaleLowerCase('tr')))).sort((a, b) => b.n.updatedAt - a.n.updatedAt), [notes, books, q]);
  return (
    <Panel title={'Notlarım (' + notes.length + ')'} wide>
      <div className="form"><Field label="Notlarda ara"><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="not metni veya kitap adı…" /></Field></div>
      <ul className="rows">{rows.map(({ n, b }) => (
        <li key={n.id} className="row col"><div className="line"><span className="t">{b!.title}</span><span className="meta">{n.pageNumber ? 'Sayfa ' + n.pageNumber : 'Genel'} · {NOTE_TR[n.noteType]}</span></div>
          <div className="s pre">{n.content}</div><div className="line"><span className="loc">{fmtDate(n.updatedAt)}</span><div className="grow" /><button className="btn sm" onClick={() => { nav('/'); useUi.getState().openBook(b!.id, n.pageNumber ?? undefined); }}>Sayfada aç</button><button className="btn sm danger" onClick={() => useLib.getState().deleteNote(n.id)}>Sil</button></div></li>))}
        {rows.length === 0 && <li className="empty">Not bulunamadı. Bir kitabı açıp sayfa notları ekleyebilirsiniz.</li>}</ul>
    </Panel>
  );
}

export function HistoryPanel() {
  const events = useLib((s) => s.events); const books = useLib((s) => s.books); const nav = useNavigate();
  const last = useMemo(() => { const seen = new Set<string>(); const out: { id: string; at: number; page: number }[] = []; for (const e of [...events].sort((a, b) => b.at - a.at)) { if (seen.has(e.bookId)) continue; seen.add(e.bookId); out.push({ id: e.bookId, at: e.at, page: e.page }); } return out; }, [events]);
  const rd = books.filter((b) => b.readingStatus === 'okunuyor');
  return (
    <Panel title="Okuma geçmişi" wide>
      <h3 className="h3">Şu an okunanlar ({rd.length})</h3>
      <ul className="rows">{rd.map((b) => <li key={b.id} className="row"><div className="grow"><div className="t">{b.title}</div><div className="s">{b.author}</div><div className="loc">Kaldığınız sayfa: {b.lastReadPage}</div></div><button className="btn sm" onClick={() => { nav('/'); useUi.getState().openBook(b.id); }}>Devam et</button></li>)}{rd.length === 0 && <li className="empty">Henüz okunmakta olan kitap yok.</li>}</ul>
      <h3 className="h3">Son açılan kitaplar</h3>
      <ul className="rows">{last.slice(0, 40).map((e) => { const b = books.find((x) => x.id === e.id); if (!b) return null; return <li key={e.id} className="row"><div className="grow"><div className="t">{b.title}</div><div className="loc">{fmtDate(e.at)} · sayfa {e.page}</div></div>{statusBadge(b.readingStatus)}<button className="btn sm" onClick={() => { nav('/'); useUi.getState().openBook(b.id); }}>Aç</button></li>; })}{last.length === 0 && <li className="empty">Henüz bir kitap açılmadı.</li>}</ul>
      <div className="hint">Toplam: {books.filter((b) => b.readingStatus === 'okundu').length} okundu · {rd.length} okunuyor · {books.filter((b) => b.readingStatus === 'okunacak').length} okunacak · {Object.values(STATUS_TR).length} durum</div>
    </Panel>
  );
}

interface AssetRow { id: string; name: string; authors: string[]; license: string; url: string }
export function SettingsPanel() {
  const q = useUi((s) => s.quality); const sens = useUi((s) => s.sensitivity); const audioOn = useUi((s) => s.audioOn); const fps = useUi((s) => s.fps);
  const [assets, setAssets] = useState<{ models: AssetRow[]; textures: AssetRow[]; hdris: AssetRow[] } | null>(null); const [prog, setProg] = useState<string>('');
  const say = useUi.getState().say;
  useEffect(() => { fetch(import.meta.env.BASE_URL + 'assets/ASSETS.json').then((r) => r.json()).then(setAssets).catch(() => setAssets(null)); }, []);
  const exportAll = async () => { const d = await dbExportAll(); const blob = new Blob([JSON.stringify(d)], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'kitaplik-yedek-' + new Date().toISOString().slice(0, 10) + '.json'; a.click(); say('Yedek indirildi.'); };
  const importAll = (file: File) => { file.text().then(async (t) => { try { const d = JSON.parse(t); if (!d.books || !d.rooms) throw new Error('x'); if (!confirm('Mevcut veriler yedekle DEĞİŞTİRİLECEK. Devam?')) return; await dbImportAll(d); location.reload(); } catch { say('Geçersiz yedek dosyası.', 'hata'); } }); };
  const prefetch = async () => {
    const base = import.meta.env.BASE_URL; const all = await fetch(base + 'assets/ASSETS.json').then((r) => r.json());
    const urls: string[] = [];
    for (const m of all.models) urls.push(base + 'assets/models/' + m.id + '.glb'); for (const t of all.textures) for (const k of ['diff', 'nor', 'arm']) urls.push(base + 'assets/textures/' + t.id + '/' + k + '.webp');
    for (const h of all.hdris) { urls.push(base + 'assets/hdri/' + h.id + '_bg.webp'); } urls.push(base + 'assets/hdri/warm_reception_dinner_1k.hdr', base + 'assets/hdri/wooden_lounge_1k.hdr');
    let ok = 0, fail = 0; const queue = [...urls];
    await Promise.all(Array.from({ length: 4 }, async () => { while (queue.length) { const u = queue.shift()!; try { const r = await fetch(u); if (r.ok) { await r.arrayBuffer(); ok++; } else fail++; } catch { fail++; } setProg(ok + fail + ' / ' + urls.length); } }));
    setProg('Tamamlandı: ' + ok + ' dosya önbellekte' + (fail ? ', ' + fail + ' başarısız' : '') + '.');
  };
  return (
    <Panel title="Ayarlar" wide>
      <div className="form">
        <h3 className="h3">Görüntü ve kontrol</h3>
        <Field label="Grafik kalitesi" hint={fps ? 'Şu an ≈ ' + fps + ' FPS' : undefined}><select value={q} onChange={(e) => useUi.getState().setQuality(e.target.value as 'dusuk' | 'orta' | 'yuksek')}><option value="dusuk">Düşük</option><option value="orta">Orta</option><option value="yuksek">Yüksek (gölge, AO, kenar yumuşatma)</option></select></Field>
        <Slider label="Kamera hassasiyeti" value={sens} min={0.3} max={2.5} onChange={(v) => useUi.getState().setSensitivity(v)} fmt={(v) => v.toFixed(2) + '×'} />
        <Toggle label="Sesler açık" value={audioOn} onChange={(v) => { useUi.getState().setAudioOn(v); if (v) audio.start(); }} />
        <h3 className="h3">Veri</h3>
        <div className="hint">Tüm kitaplar, notlar, odalar ve okuma durumu bu cihazda (tarayıcı IndexedDB) saklanır; sunucu gerekmez. Yedeği JSON olarak indirebilir ve başka cihaza yükleyebilirsiniz.</div>
        <div className="btns"><button className="btn" onClick={exportAll}>Yedeği indir (JSON)</button><label className="btn file">Yedekten geri yükle<input type="file" accept="application/json" hidden onChange={(e) => e.target.files?.[0] && importAll(e.target.files[0])} /></label></div>
        <div className="btns"><button className="btn" onClick={prefetch}>Çevrimdışı kullanım için tüm 3B varlıkları indir</button>{prog && <span className="hint">{prog}</span>}</div>
        <div className="btns"><button className="btn danger" onClick={() => { if (confirm('TÜM veriler silinip örnek kütüphane yeniden kurulacak. Emin misiniz?')) void useLib.getState().resetAll().then(() => location.reload()); }}>Örnek verilere sıfırla</button></div>
        <h3 className="h3">Kontroller</h3>
        <ul className="keys"><li><b>W A S D</b> / ok tuşları: yürü · <b>Q E</b>: dön (E: otur/kalk/kapı)</li><li><b>Fare sürükle</b> veya dokunarak sürükle: etrafa bak</li><li><b>Tıkla</b>: kitabı aç · <b>G</b>: kitabı elinize al · rafa tıklayıp bırak</li><li><b>Kitap açıkken</b>: ← → sayfa çevir · N notlar · Esc kapat</li></ul>
        <h3 className="h3">3B varlık kaynakları ve lisanslar</h3>
        <div className="hint">Tüm 3B modeller, dokular ve HDRI gökyüzü/ortam görüntüleri <b>Poly Haven</b> (polyhaven.com) kaynaklıdır ve <b>CC0 1.0</b> lisanslıdır (atıf zorunlu değil, ticari kullanım serbest). Örnek kitap metinleri Project Gutenberg kamu malı eserleridir.</div>
        {assets && <details><summary>Varlık listesi ({assets.models.length} model, {assets.textures.length} doku, {assets.hdris.length} HDRI)</summary><ul className="lic">{[...assets.models, ...assets.textures, ...assets.hdris].map((a) => <li key={a.id}><a href={a.url} target="_blank" rel="noreferrer">{a.name}</a> — {a.authors?.join(', ')} — {a.license}</li>)}</ul></details>}
      </div>
    </Panel>
  );
}
