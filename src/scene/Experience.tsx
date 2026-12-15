import { Suspense, useEffect, useMemo } from 'react';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import { useLib } from '../store/lib';
import { useUi } from '../store/ui';
import { THEMES, SHELF_DEPTH, type Wall } from '../data/themes';
import { ASSETS } from '../data/assets';
import type { Room } from '../types';
import { Walls, Shell, Rug, Fireplace, wallPlace } from './Room';
import { Furn } from './Furn';
import { BookshelfView } from './Bookshelf';
import { Lighting } from './Lighting';
import { Player } from './Player';
import { Effects } from './Effects';
import { Snow, Dust } from './fx';
import { Rain } from './Rain';
import { Veranda } from './Veranda';
import { HeldBook, FlyingBook } from './FlyingBook';
import { world, shelfFootprint, furnFootprint, type AABB } from './layout';
import { nextRoomId, useDoor, doorSpawn } from './nav';

function RoomScene({ room }: { room: Room }) {
  const T = THEMES[room.theme]; const { width: W, depth: D, height: H, ambience: amb } = room.sceneConfiguration;
  const allF = useLib((s) => s.furniture); const allB = useLib((s) => s.bookshelves); const rooms = useLib((s) => s.rooms);
  const quality = useUi((s) => s.quality);
  const furniture = useMemo(() => allF.filter((f) => f.roomId === room.id), [allF, room.id]);
  const shelves = useMemo(() => allB.filter((b) => b.roomId === room.id), [allB, room.id]);
  const next = rooms[(rooms.findIndex((r) => r.id === room.id) + 1) % rooms.length];
  useEffect(() => {
    const cols: AABB[] = shelves.map(shelfFootprint);
    for (const f of furniture) { const a = furnFootprint(f); if (a) cols.push(a); }
    if (T.fireplace) cols.push({ minX: -1.7, maxX: 1.7, minZ: -D / 2, maxZ: -D / 2 + 0.7 });
    world.colliders = cols; world.hw = W / 2; world.hd = D / 2;
    world.seats = furniture.filter((f) => ASSETS[f.model]?.seat).map((f) => {
      const s = ASSETS[f.model].seat!; const sx = Math.sin(f.rotation), cz = Math.cos(f.rotation);
      return { id: f.id, x: f.positionX + s.z * sx * f.scale, y: s.y * f.scale, z: f.positionZ + s.z * cz * f.scale, yaw: f.rotation + Math.PI, fx: f.positionX, fz: f.positionZ, label: ASSETS[f.model].label };
    });
    const w = T.door.wall, o = T.door.offset;
    const p = { n: { x: o, z: -D / 2, nx: 0, nz: 1 }, s: { x: o, z: D / 2, nx: 0, nz: -1 }, e: { x: W / 2, z: o, nx: -1, nz: 0 }, w: { x: -W / 2, z: o, nx: 1, nz: 0 } }[w];
    world.door = rooms.length > 1 ? { x: p.x + p.nx * 0.9, z: p.z + p.nz * 0.9, nx: p.nx, nz: p.nz, targetRoomId: next.id, label: next.name } : null;
  }, [furniture, shelves, room.id, rooms.length, next?.id]);
  const lightMult = amb.light;
  const winWalls = useMemo(() => Array.from(new Set(T.windows.map((w) => w.wall))) as Wall[], [T]);
  const qf = quality === 'dusuk' ? 0.35 : quality === 'orta' ? 0.75 : 1;
  const volumes = winWalls.map((w) => {
    const L = w === 'n' || w === 's' ? W : D; const out = 18; const s = w === 'n' || w === 'w' ? -1 : 1;
    if (w === 'w' || w === 'e') return { w, center: [s * (W / 2 + out / 2 + 0.3), 0, 0] as [number, number, number], box: [out, 9, L + 8] as [number, number, number] };
    return { w, center: [0, 0, s * (D / 2 + out / 2 + 0.3)] as [number, number, number], box: [L + 8, 9, out] as [number, number, number] };
  });
  const snowCount = Math.round(7000 * amb.snow * qf / Math.max(1, winWalls.length * 0.6));
  const rainCount = Math.round(2600 * (0.4 + amb.rainVolume) * qf / Math.max(1, winWalls.length * 0.6));
  const excl: [number, number, number, number, number] | undefined = T.veranda ? [-W / 2 - 3.05, -W / 2, -D / 2 - 0.25, D / 2 + 0.25, 2.7] : undefined;
  const nearC: [number, number, number] = [-W / 2 - 3.0 - 3.5, 0, 0]; const nearB: [number, number, number] = [7, 5, D + 5];
  return (
    <>
      <Lighting theme={T} W={W} D={D} H={H} amb={amb} quality={quality} />
      <Shell theme={T} W={W} D={D} H={H} />
      <Walls theme={T} W={W} D={D} H={H} nextRoomName={next?.name ?? ''} roomName={room.name} amb={amb} />
      <Rug theme={T} />
      {T.fireplace && <Fireplace theme={T} W={W} D={D} H={H} amb={amb} light={lightMult} quality={quality} />}
      {furniture.map((f) => <Furn key={f.id} f={f} lightMult={lightMult} />)}
      {shelves.map((b) => <BookshelfView key={b.id} bs={b} />)}
      {volumes.map((v) => (
        <group key={v.w}>
          {amb.snow > 0.02 && !amb.rain && <Snow center={v.center} box={v.box} count={snowCount} excl={excl} />}
          {amb.rain && <Rain center={v.center} box={v.box} count={rainCount} excl={excl} />}
        </group>
      ))}
      {T.veranda && amb.snow > 0.02 && !amb.rain && <Snow center={nearC} box={nearB} count={Math.round(1400 * amb.snow * qf)} sizeScale={1.9} excl={excl} />}
      {T.veranda && amb.rain && <Rain center={nearC} box={nearB} count={Math.round(900 * qf)} excl={excl} />}
      {T.veranda && <Veranda W={W} D={D} H={H} amb={amb} />}
      <Dust center={[0, 1.4, 0]} box={[W - 1, 2.6, D - 1]} count={quality === 'dusuk' ? 60 : 180} opacity={0.3 + 0.25 * amb.light} />
    </>
  );
}

export function Experience() {
  const rooms = useLib((s) => s.rooms); const cur = useLib((s) => s.currentRoomId); const quality = useUi((s) => s.quality);
  const room = rooms.find((r) => r.id === cur) ?? rooms[0];
  useEffect(() => { if (room) { const sp = doorSpawn(room.id); useUi.getState().goTo({ ...sp, instant: true }); } }, [room?.id === undefined]);
  useEffect(() => {
    const kd = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement; if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT')) return;
      const ui = useUi.getState(); if (ui.readerBookId) return;
      if (e.code === 'KeyE') { if (ui.seatedId) ui.setSeated(null); else if (ui.nearSeat) ui.setSeated(ui.nearSeat); else if (ui.nearDoor) useDoor(); }
      else if (e.code === 'Escape' && ui.seatedId) ui.setSeated(null);
      else if (e.code === 'KeyG') { const h = ui.hover; const l = useLib.getState(); if (l.heldBookId) { ui.say('Elinizde zaten bir kitap var; önce bir rafa bırakın.', 'hata'); } else if (h) { l.holdBook(h.id); useUi.getState().setHover(null); ui.say('Kitap elinize alındı. Bırakmak için bir rafa tıklayın.'); } }
    };
    const door = () => { const ui = useUi.getState(); if (ui.nearDoor) useDoor(); else ui.say('Kapıdan geçmek için kapıya yaklaşın.'); };
    window.addEventListener('keydown', kd); window.addEventListener('kitaplik:door', door);
    return () => { window.removeEventListener('keydown', kd); window.removeEventListener('kitaplik:door', door); };
  }, []);
  if (!room) return null;
  return (
    <Canvas shadows="percentage" dpr={[1, quality === 'yuksek' ? 2 : 1.5]} camera={{ fov: 62, near: 0.05, far: 120, position: [0, 1.62, 3] }} gl={{ antialias: quality !== 'orta' && quality !== 'dusuk' ? false : true, powerPreference: 'high-performance', preserveDrawingBuffer: true }}
      onCreated={({ gl }) => {
        gl.outputColorSpace = THREE.SRGBColorSpace; gl.shadowMap.type = THREE.PCFSoftShadowMap;
        gl.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); useUi.getState().setWebglLost(true); });
        gl.domElement.addEventListener('webglcontextrestored', () => useUi.getState().setWebglLost(false));
      }}>
      <Suspense fallback={null}>
        <RoomScene key={room.id} room={room} />
        <Player />
        <HeldBook />
        <FlyingBook />
        <Effects quality={quality} />
      </Suspense>
    </Canvas>
  );
}
