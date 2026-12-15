import { useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useLib } from '../store/lib';
import { useUi } from '../store/ui';
import { THEMES } from '../data/themes';
import { goToRoom, nextRoomId } from '../scene/nav';
import { statusBadge } from './common';

const MENU: [string, string][] = [['/envanter', 'Envanter'], ['/kutuphane', 'Kitaplarım'], ['/kitap-ekle', '＋ Kitap ekle'], ['/kitapliklar', 'Kitaplıklar'], ['/odalar', 'Odalar'], ['/ambiyans', 'Ambiyans'], ['/notlar', 'Notlar'], ['/gecmis', 'Geçmiş'], ['/ayarlar', 'Ayarlar']];

function Joystick() {
  const ref = useRef<HTMLDivElement>(null); const knob = useRef<HTMLDivElement>(null);
  const set = (e: React.PointerEvent) => { const r = ref.current!.getBoundingClientRect(); let x = (e.clientX - r.left - r.width / 2) / (r.width / 2), y = (e.clientY - r.top - r.height / 2) / (r.height / 2); const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; } knob.current!.style.transform = 'translate(' + x * 34 + 'px,' + y * 34 + 'px)'; useUi.getState().setJoy(x, y); };
  const end = () => { knob.current!.style.transform = ''; useUi.getState().setJoy(0, 0); };
  return <div className="joy" ref={ref} onPointerDown={(e) => { (e.target as HTMLElement).setPointerCapture(e.pointerId); set(e); }} onPointerMove={(e) => { if (e.buttons || e.pointerType === 'touch') set(e); }} onPointerUp={end} onPointerCancel={end}><div className="knob" ref={knob} /></div>;
}

export function Hud() {
  const nav = useNavigate(); const loc = useLocation();
  const rooms = useLib((s) => s.rooms); const cur = useLib((s) => s.currentRoomId); const held = useLib((s) => s.heldBookId); const books = useLib((s) => s.books);
  const hover = useUi((s) => s.hover); const toast = useUi((s) => s.toast); const nearSeat = useUi((s) => s.nearSeat); const nearDoor = useUi((s) => s.nearDoor); const seated = useUi((s) => s.seatedId);
  const audioOn = useUi((s) => s.audioOn); const stage = useUi((s) => s.readerStage); const fade = useUi((s) => s.fade); const lost = useUi((s) => s.webglLost); const hidden = useUi((s) => s.hudHidden);
  const room = rooms.find((r) => r.id === cur); const hb = books.find((b) => b.id === held); const hb2 = hover ? books.find((b) => b.id === hover.id) : null; const nid = nextRoomId();
  const panelOpen = loc.pathname !== '/'; const touch = typeof window !== 'undefined' && matchMedia('(pointer:coarse)').matches;
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.code === 'Escape' && loc.pathname !== '/' && !(e.target as HTMLElement)?.closest?.('input,textarea,select')) nav('/'); }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [loc.pathname]);
  if (stage === 'acik' || stage === 'donus') return <div className="fade" style={{ opacity: fade }} />;
  return (
    <>
      {!hidden && <div className="topbar">
        <div className="where"><b>{room?.name}</b><span>{room ? THEMES[room.theme].name : ''}</span></div>
        <nav>{MENU.map(([to, l]) => <button key={to} className={'chip' + (loc.pathname === to ? ' on' : '')} onClick={() => nav(loc.pathname === to ? '/' : to)}>{l}</button>)}
          <button className="chip" title="Sesi aç/kapat" onClick={() => { const v = !audioOn; useUi.getState().setAudioOn(v); if (v) { import('../audio/ambience').then((m) => m.audio.start()); } }}>{audioOn ? '🔊' : '🔇'}</button></nav>
      </div>}
      {!panelOpen && <div className="cross" />}
      {hb2 && hover && !hb && !panelOpen && <div className="tip" style={{ left: Math.min(hover.x + 16, innerWidth - 270), top: hover.y + 16 }}><b>{hb2.title}</b><span>{hb2.author}</span>{statusBadge(hb2.readingStatus)}<em>Tıkla: oku · G: elinize al</em></div>}
      {hb && <div className="held"><span>Elinizde: <b>{hb.title}</b></span><em>Bir rafa tıklayarak bırakın</em><button className="btn sm" onClick={() => { if (!useLib.getState().autoPlace(hb.id, cur)) useUi.getState().say('Uygun boş raf yok.', 'hata'); else useUi.getState().say('Kitap uygun bir rafa yerleştirildi.'); }}>Otomatik yerleştir</button><button className="btn sm ghost" onClick={() => { useLib.getState().unplaceBook(hb.id); useUi.getState().say('Kitap rafsız bırakıldı (Envanter\'de görünür).'); }}>Rafsız bırak</button></div>}
      {!panelOpen && !hb && (seated ? <div className="prompt">E / Esc: Koltuktan kalk</div> : nearSeat ? <div className="prompt">E: Otur</div> : nearDoor ? <div className="prompt">E: Kapıdan geç{nid ? ' → ' + rooms.find((r) => r.id === nid)?.name : ''}</div> : null)}
      {touch && !panelOpen && <><Joystick /><div className="tbtns">{nearSeat || seated ? <button onClick={() => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE' }))}>{seated ? 'Kalk' : 'Otur'}</button> : null}{nearDoor && <button onClick={() => window.dispatchEvent(new CustomEvent('kitaplik:door'))}>Kapı</button>}</div></>}
      {toast && <div className={'toast ' + toast.kind} key={toast.token}>{toast.text}</div>}
      {lost && <div className="lost">3B görüntü bağlantısı koptu. Sayfayı yenileyin veya Ayarlar'dan kaliteyi düşürün.</div>}
      <div className="fade" style={{ opacity: fade }} />
      {!panelOpen && rooms.length > 1 && <div className="roomtabs">{rooms.map((r) => <button key={r.id} className={r.id === cur ? 'on' : ''} onClick={() => r.id !== cur && goToRoom(r.id)}>{r.name}</button>)}</div>}
    </>
  );
}
