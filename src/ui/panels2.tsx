import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLib, SHELF_SIDE, fillRoomSamples } from '../store/lib';
import { useUi } from '../store/ui';
import { THEMES, THEME_LIST, SHELF_MODELS, SHELF_DEPTH, onWall, type Wall } from '../data/themes';
import { ASSETS, ADDABLE } from '../data/assets';
import type { Bookshelf, Room, ShelfModel, ThemeId } from '../types';
import { Panel, Field, Slider, Toggle } from './common';
import { goToRoom } from '../scene/nav';
import { footprint, shelfFootprint, furnFootprint, overlaps, type AABB } from '../scene/layout';
import { audio } from '../audio/ambience';

const WALL_TR: Record<Wall, string> = { n: 'Kuzey (karşı)', s: 'Güney (arka)', e: 'Doğu (sağ)', w: 'Batı (sol)' };
function blockedZones(room: Room, wall: Wall): [number, number][] {
  const T = THEMES[room.theme]; const out: [number, number][] = [];
  const sgnW = (o: number) => o; // dünya koordinatında along
  for (const w of T.windows) if (w.wall === wall) out.push([sgnW(w.offset) - w.width / 2 - 0.1, sgnW(w.offset) + w.width / 2 + 0.1]);
  if (T.door.wall === wall) out.push([T.door.offset - 0.75, T.door.offset + 0.75]);
  if (T.fireplace && wall === 'n') out.push([-1.8, 1.8]);
  return out;
}
function shelfRect(room: Room, wall: Wall, along: number, width: number): AABB {
  const { width: W, depth: D } = room.sceneConfiguration; const p = onWall(wall, along, W, D);
  return footprint(p.x, p.z, width + 0.06, SHELF_DEPTH + 0.03, p.rot);
}
function otherRects(room: Room, ignoreShelfId?: string): AABB[] {
  const s = useLib.getState(); const out: AABB[] = [];
  for (const b of s.bookshelves) if (b.roomId === room.id && b.id !== ignoreShelfId) out.push(shelfFootprint(b));
  for (const f of s.furniture) if (f.roomId === room.id) { const a = furnFootprint(f); if (a) out.push(a); }
  if (THEMES[room.theme].fireplace) out.push({ minX: -1.7, maxX: 1.7, minZ: -room.sceneConfiguration.depth / 2, maxZ: -room.sceneConfiguration.depth / 2 + 0.7 });
  return out;
}
function findSpot(room: Room, wall: Wall, width: number): { x: number; z: number; rot: number } | null {
  const { width: W, depth: D } = room.sceneConfiguration; const L = wall === 'n' || wall === 's' ? W : D; const zones = blockedZones(room, wall); const others = otherRects(room);
  for (let a = -L / 2 + width / 2 + 0.15; a <= L / 2 - width / 2 - 0.15; a += 0.1) {
    if (zones.some(([lo, hi]) => a + width / 2 > lo && a - width / 2 < hi)) continue;
    if (others.some((o) => overlaps(shelfRect(room, wall, a, width), o, 0.05))) continue;
    const p = onWall(wall, a, W, D); return { x: p.x, z: p.z, rot: p.rot };
  }
  return null;
}
function validShelf(room: Room, b: Bookshelf): string | null {
  const { width: W, depth: D } = room.sceneConfiguration; const r = shelfFootprint(b);
  if (r.minX < -W / 2 + 0.02 || r.maxX > W / 2 - 0.02 || r.minZ < -D / 2 + 0.02 || r.maxZ > D / 2 - 0.02) return 'Duvarın dışına taşıyor.';
  if (otherRects(room, b.id).some((o) => overlaps(r, o, 0))) return 'Başka bir mobilya/kitaplıkla çakışıyor.';
  return null;
}

export function ShelfPanel() {
  const rooms = useLib((s) => s.rooms); const cur = useLib((s) => s.currentRoomId); const bss = useLib((s) => s.bookshelves); const books = useLib((s) => s.books);
  const room = rooms.find((r) => r.id === cur); const mine = bss.filter((b) => b.roomId === cur);
  const [nf, setNf] = useState({ name: '', model: 'ceviz' as ShelfModel, width: 1.8, shelves: 5, wall: 'n' as Wall });
  const say = useUi.getState().say;
  if (!room) return null;
  const add = () => {
    const spot = findSpot(room, nf.wall, nf.width); if (!spot) { say('Bu duvarda ' + nf.width.toFixed(1) + ' m genişliğinde boş yer yok. Başka duvar veya daha dar bir kitaplık deneyin.', 'hata'); return; }
    const b = useLib.getState().addBookshelf(room.id, { name: nf.name.trim() || 'Kitaplık ' + (mine.length + 1), model: nf.model, x: spot.x, z: spot.z, rot: spot.rot, width: nf.width, shelfCount: nf.shelves });
    say('"' + b.name + '" eklendi.');
  };
  const patch = (b: Bookshelf, p: Partial<Bookshelf>) => {
    const test = { ...b, ...p }; const err = validShelf(room, test); if (err) { say(err, 'hata'); return; }
    const e2 = useLib.getState().updateBookshelf(b.id, p); if (e2) say(e2, 'hata');
  };
  const mv = (b: Bookshelf, dx: number, dz: number) => { const c = Math.cos(b.rotation), s = Math.sin(b.rotation); patch(b, { positionX: +(b.positionX + dx * c + dz * s).toFixed(3), positionZ: +(b.positionZ - dx * s + dz * c).toFixed(3) }); };
  return (
    <Panel title={'Kitaplıklar — ' + room.name} wide>
      <h3 className="h3">Yeni kitaplık ekle</h3>
      <div className="form two-col">
        <Field label="Ad"><input value={nf.name} onChange={(e) => setNf({ ...nf, name: e.target.value })} placeholder="örn. Roman rafı" /></Field>
        <Field label="Model / ahşap"><select value={nf.model} onChange={(e) => setNf({ ...nf, model: e.target.value as ShelfModel })}>{Object.entries(SHELF_MODELS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select></Field>
        <Slider label="Genişlik (m)" value={nf.width} min={0.8} max={2.6} step={0.1} onChange={(v) => setNf({ ...nf, width: +v.toFixed(1) })} fmt={(v) => v.toFixed(1) + ' m'} />
        <Slider label="Raf sayısı" value={nf.shelves} min={3} max={8} step={1} onChange={(v) => setNf({ ...nf, shelves: v })} fmt={(v) => String(v)} />
        <Field label="Duvar"><select value={nf.wall} onChange={(e) => setNf({ ...nf, wall: e.target.value as Wall })}>{(Object.keys(WALL_TR) as Wall[]).map((w) => <option key={w} value={w}>{WALL_TR[w]}</option>)}</select></Field>
        <div className="btns end"><button className="btn primary" onClick={add}>Kitaplık ekle</button></div>
      </div>
      <h3 className="h3">Bu odadaki kitaplıklar ({mine.length})</h3>
      <ul className="rows">{mine.map((b) => {
        const count = books.filter((x) => x.currentBookshelfId === b.id).length;
        return (
          <li key={b.id} className="row col">
            <div className="line"><input className="inl" value={b.name} onChange={(e) => useLib.getState().updateBookshelf(b.id, { name: e.target.value })} /><span className="meta">{count} kitap</span></div>
            <div className="line wrap">
              <select value={b.model} onChange={(e) => useLib.getState().updateBookshelf(b.id, { model: e.target.value as ShelfModel })}>{Object.entries(SHELF_MODELS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select>
              <label className="mini">Genişlik <input type="number" min={0.8} max={2.6} step={0.1} value={b.width} onChange={(e) => patch(b, { width: Math.max(0.8, Math.min(2.6, +e.target.value)) })} /> m</label>
              <label className="mini">Raf <input type="number" min={3} max={8} step={1} value={b.shelfCount} onChange={(e) => patch(b, { shelfCount: Math.max(3, Math.min(8, Math.round(+e.target.value))) })} /></label>
              <button className="btn sm" onClick={() => patch(b, { shelfCount: Math.min(8, b.shelfCount + 1) })}>+ Raf</button>
            </div>
            <div className="line wrap">
              <span className="lab">Yer:</span>
              <button className="btn sm ghost" onClick={() => mv(b, -0.1, 0)}>◀</button><button className="btn sm ghost" onClick={() => mv(b, 0.1, 0)}>▶</button>
              <button className="btn sm ghost" onClick={() => mv(b, 0, -0.1)}>Geri</button><button className="btn sm ghost" onClick={() => mv(b, 0, 0.1)}>İleri</button>
              <button className="btn sm ghost" onClick={() => patch(b, { rotation: +(b.rotation - Math.PI / 12).toFixed(4) })}>⟲ 15°</button><button className="btn sm ghost" onClick={() => patch(b, { rotation: +(b.rotation + Math.PI / 12).toFixed(4) })}>⟳ 15°</button>
              <button className="btn sm ghost" onClick={() => patch(b, { rotation: +(b.rotation + Math.PI / 2).toFixed(4) })}>⟳ 90°</button>
              <button className="btn sm danger" onClick={() => { if (confirm(count + ' kitap raftan çıkarılacak (silinmez). Kitaplık kaldırılsın mı?')) useLib.getState().removeBookshelf(b.id); }}>Kaldır</button>
            </div>
          </li>
        );
      })}</ul>
    </Panel>
  );
}

export function RoomsPanel() {
  const rooms = useLib((s) => s.rooms); const cur = useLib((s) => s.currentRoomId); const books = useLib((s) => s.books); const nav = useNavigate();
  const [name, setName] = useState(''); const [theme, setTheme] = useState<ThemeId>('klasik'); const [fill, setFill] = useState(true); const [busy, setBusy] = useState(false);
  return (
    <Panel title="Odalarım" wide>
      <ul className="rows">{rooms.map((r) => (
        <li key={r.id} className={'row' + (r.id === cur ? ' cur' : '')}>
          <div className="grow"><div className="t">{r.name}</div><div className="s">{THEMES[r.theme].name}</div><div className="loc">{books.filter((b) => b.currentRoomId === r.id).length} kitap</div></div>
          <div className="acts"><button className="btn sm" onClick={() => { nav('/'); goToRoom(r.id); }} disabled={r.id === cur}>{r.id === cur ? 'Buradasın' : 'Git'}</button>
            <button className="btn sm ghost" onClick={() => { if (r.id !== cur) goToRoom(r.id); nav('/oda-duzenle'); }}>Düzenle</button></div>
        </li>))}</ul>
      <h3 className="h3">Yeni oda oluştur</h3>
      <div className="form">
        <Field label="Oda adı"><input value={name} onChange={(e) => setName(e.target.value)} placeholder="örn. Hafta sonu okuma odası" /></Field>
        <Field label="Oda teması / modeli" hint={THEMES[theme].desc}><select value={theme} onChange={(e) => setTheme(e.target.value as ThemeId)}>{THEME_LIST.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></Field>
        <div className="hint">Işıklandırma, ortam sesi ve ambiyans değerleri temadan gelir; oluşturduktan sonra “Ambiyans” panelinden oda bazlı değiştirebilirsiniz.</div>
        <Toggle label="Boş rafları örnek kitaplarla doldur (sonradan silebilir/taşıyabilirsiniz)" value={fill} onChange={setFill} />
        <div className="btns"><button className="btn primary" disabled={busy} onClick={async () => { setBusy(true); const r = useLib.getState().createRoom(theme, name.trim() || THEMES[theme].name); if (fill) await fillRoomSamples(r.id, 0.25); setBusy(false); useUi.getState().say('"' + r.name + '" oluşturuldu.'); nav('/'); goToRoom(r.id); }}>{busy ? 'Oda hazırlanıyor…' : 'Odayı oluştur ve gir'}</button></div>
      </div>
    </Panel>
  );
}

export function RoomEditPanel() {
  const rooms = useLib((s) => s.rooms); const cur = useLib((s) => s.currentRoomId); const furn = useLib((s) => s.furniture); const nav = useNavigate();
  const room = rooms.find((r) => r.id === cur); const mine = useMemo(() => furn.filter((f) => f.roomId === cur), [furn, cur]); const [add, setAdd] = useState('ArmChair_01');
  if (!room) return null; const T = THEMES[room.theme];
  const U = useLib.getState;
  return (
    <Panel title="Oda düzenle" wide>
      <div className="form"><Field label="Oda adı"><input value={room.name} onChange={(e) => U().updateRoom(room.id, { name: e.target.value })} /></Field>
        <div className="hint">Tema: {T.name} · {room.sceneConfiguration.width}×{room.sceneConfiguration.depth} m, tavan {room.sceneConfiguration.height} m</div></div>
      <h3 className="h3">Mobilya ve dekor ({mine.length})</h3>
      <div className="form two-col"><Field label="Yeni nesne ekle"><select value={add} onChange={(e) => setAdd(e.target.value)}>{ADDABLE.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}</select></Field>
        <div className="btns end"><button className="btn primary" onClick={() => { U().addFurniture(room.id, add, +(Math.random() * 1 - 0.5).toFixed(2), 0.3); useUi.getState().say('Eklendi. Yerleştirmek için okları kullanın.'); }}>Ekle</button></div></div>
      <ul className="rows">{mine.map((f) => (
        <li key={f.id} className="row col"><div className="line"><span className="t">{ASSETS[f.model]?.label ?? f.model}</span><span className="meta">{f.positionX.toFixed(1)}, {f.positionZ.toFixed(1)} · {Math.round((f.rotation * 180) / Math.PI)}°</span></div>
          <div className="line wrap">
            <button className="btn sm ghost" onClick={() => U().updateFurniture(f.id, { positionX: +(f.positionX - 0.1).toFixed(2) })}>◀</button><button className="btn sm ghost" onClick={() => U().updateFurniture(f.id, { positionX: +(f.positionX + 0.1).toFixed(2) })}>▶</button>
            <button className="btn sm ghost" onClick={() => U().updateFurniture(f.id, { positionZ: +(f.positionZ - 0.1).toFixed(2) })}>Geri</button><button className="btn sm ghost" onClick={() => U().updateFurniture(f.id, { positionZ: +(f.positionZ + 0.1).toFixed(2) })}>İleri</button>
            <button className="btn sm ghost" onClick={() => U().updateFurniture(f.id, { rotation: +(f.rotation - Math.PI / 12).toFixed(3) })}>⟲</button><button className="btn sm ghost" onClick={() => U().updateFurniture(f.id, { rotation: +(f.rotation + Math.PI / 12).toFixed(3) })}>⟳</button>
            <button className="btn sm ghost" onClick={() => U().updateFurniture(f.id, { positionY: +(f.positionY + 0.05).toFixed(2) })}>↑</button><button className="btn sm ghost" onClick={() => U().updateFurniture(f.id, { positionY: Math.max(0, +(f.positionY - 0.05).toFixed(2)) })}>↓</button>
            <button className="btn sm danger" onClick={() => U().removeFurniture(f.id)}>Kaldır</button></div></li>))}</ul>
      <div className="btns"><button className="btn danger" disabled={rooms.length < 2} onClick={() => { if (confirm('Oda silinsin mi? Kitapları rafsız kalır (silinmez).')) { U().deleteRoom(room.id); nav('/odalar'); } }}>Odayı sil</button></div>
    </Panel>
  );
}

export function AmbiencePanel() {
  const rooms = useLib((s) => s.rooms); const cur = useLib((s) => s.currentRoomId); const room = rooms.find((r) => r.id === cur);
  const q = useUi((s) => s.quality); const sens = useUi((s) => s.sensitivity);
  if (!room) return null; const a = room.sceneConfiguration.ambience; const set = (p: Partial<typeof a>) => useLib.getState().setAmbience(room.id, p);
  const tod = (v: number) => { const h = Math.floor(v), m = Math.round((v - h) * 60); return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0'); };
  return (
    <Panel title={'Ambiyans — ' + room.name}>
      <div className="form">
        <div className="hint">Bu ayarlar yalnızca “{room.name}” odası için saklanır.</div>
        <Toggle label="Şömine ateşi" value={a.fireplace} onChange={(v) => set({ fireplace: v })} />
        {!THEMES[room.theme].fireplace && a.fireplace && <div className="hint">Bu odada şömine yok; ateş sesi yine de çalar.</div>}
        <Toggle label="Dışarıda yağmur (kar yerine)" value={a.rain} onChange={(v) => set({ rain: v })} />
        <Slider label="Kar yağışı yoğunluğu" value={a.snow} min={0} max={1} onChange={(v) => set({ snow: v })} fmt={(v) => Math.round(v * 100) + '%'} />
        <Slider label="Işık parlaklığı" value={a.light} min={0.3} max={1.8} onChange={(v) => set({ light: v })} fmt={(v) => v.toFixed(2) + '×'} />
        <Slider label="Günün saati" value={a.timeOfDay} min={0} max={24} step={0.25} onChange={(v) => set({ timeOfDay: v })} fmt={tod} />
        <h3 className="h3">Ses</h3>
        <Slider label="Ortam sesi seviyesi" value={a.master} min={0} max={1} onChange={(v) => { set({ master: v }); }} fmt={(v) => Math.round(v * 100) + '%'} />
        <Toggle label="Şömine sesi" value={a.fireSound} onChange={(v) => set({ fireSound: v })} />
        <Slider label="Şömine sesi seviyesi" value={a.fireVolume} min={0} max={1} onChange={(v) => set({ fireVolume: v })} fmt={(v) => Math.round(v * 100) + '%'} />
        <Toggle label="Yağmur sesi" value={a.rainSound} onChange={(v) => set({ rainSound: v })} />
        <Slider label="Yağmur sesi seviyesi" value={a.rainVolume} min={0} max={1} onChange={(v) => set({ rainVolume: v })} fmt={(v) => Math.round(v * 100) + '%'} />
        <Toggle label="Rüzgar sesi" value={a.windSound} onChange={(v) => set({ windSound: v })} />
        <Slider label="Rüzgar / kar fırtınası sesi" value={a.windVolume} min={0} max={1} onChange={(v) => set({ windVolume: v })} fmt={(v) => Math.round(v * 100) + '%'} />
        <h3 className="h3">Genel</h3>
        <Slider label="Kamera hassasiyeti" value={sens} min={0.3} max={2.5} onChange={(v) => useUi.getState().setSensitivity(v)} fmt={(v) => v.toFixed(2) + '×'} />
        <Field label="FPS / kalite ayarı"><select value={q} onChange={(e) => useUi.getState().setQuality(e.target.value as 'dusuk' | 'orta' | 'yuksek')}><option value="dusuk">Düşük (en akıcı)</option><option value="orta">Orta</option><option value="yuksek">Yüksek (gölge + AO)</option></select></Field>
        <div className="btns"><button className="btn" onClick={() => { audio.start(); useUi.getState().say('Ses etkinleştirildi.'); }}>Sesi başlat</button></div>
      </div>
    </Panel>
  );
}
