import { useEffect } from 'react';
import { Routes, Route } from 'react-router-dom';
import { Experience } from '../scene/Experience';
import { useLib } from '../store/lib';
import { useUi } from '../store/ui';
import { audio } from '../audio/ambience';
import { Hud } from './Hud';
import { Reader } from './Reader';
import { InventoryPanel, LibraryPanel, BookFormPanel, MovePanel } from './panels1';
import { ShelfPanel, RoomsPanel, RoomEditPanel, AmbiencePanel } from './panels2';
import { NotesPanel, HistoryPanel, SettingsPanel } from './panels3';

export function App() {
  const ready = useLib((s) => s.ready); const started = useUi((s) => s.started); const audioOn = useUi((s) => s.audioOn);
  const room = useLib((s) => s.rooms.find((r) => r.id === s.currentRoomId));
  useEffect(() => { void useLib.getState().init(); }, []);
  useEffect(() => { if (started && audioOn) audio.start(); audio.apply(room?.sceneConfiguration.ambience ?? null, audioOn && started); }, [room?.sceneConfiguration.ambience, started, audioOn, room?.id]);
  useEffect(() => { const v = () => { if (document.hidden) void audio.ctx?.suspend(); else if (useUi.getState().started && useUi.getState().audioOn) void audio.ctx?.resume(); }; document.addEventListener('visibilitychange', v); return () => document.removeEventListener('visibilitychange', v); }, []);
  return (
    
      <div className="app">
        {ready && <Experience />}
        {ready && started && <>
          <Hud />
          <Routes>
            <Route path="/envanter" element={<InventoryPanel />} /><Route path="/kutuphane" element={<LibraryPanel />} />
            <Route path="/kitap-ekle" element={<BookFormPanel />} /><Route path="/kitap/:id" element={<BookFormPanel />} /><Route path="/tasi" element={<MovePanel />} />
            <Route path="/kitapliklar" element={<ShelfPanel />} /><Route path="/odalar" element={<RoomsPanel />} /><Route path="/oda-duzenle" element={<RoomEditPanel />} />
            <Route path="/ambiyans" element={<AmbiencePanel />} /><Route path="/notlar" element={<NotesPanel />} /><Route path="/gecmis" element={<HistoryPanel />} /><Route path="/ayarlar" element={<SettingsPanel />} />
            <Route path="*" element={null} />
          </Routes>
          <Reader />
        </>}
        {!started && (
          <div className="splash">
            <div className="splash-in"><div className="logo">📖</div><h1>Kitaplık Evim</h1><p>Karlı bir kış akşamında, şöminenin yanındaki kişisel kütüphaneniz.</p>
              <button className="btn primary big" disabled={!ready} onClick={() => { useUi.getState().setStarted(true); audio.start(); }}>{ready ? 'Kütüphaneye gir' : 'Yükleniyor…'}</button>
              <small>Ses ve 3B sahne için dokunun · Kitaplarınız bu cihazda saklanır</small></div>
          </div>
        )}
      </div>
    
  );
}
