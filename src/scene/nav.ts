import { useLib } from '../store/lib';
import { useUi } from '../store/ui';
import { THEMES } from '../data/themes';
import { world } from './layout';

export function doorSpawn(roomId: string) {
  const r = useLib.getState().rooms.find((x) => x.id === roomId); if (!r) return { x: 0, z: 0, yaw: 0 };
  const T = THEMES[r.theme]; const { width: W, depth: D } = r.sceneConfiguration; const w = T.door.wall, o = T.door.offset;
  const p = { n: { x: o, z: -D / 2, nx: 0, nz: 1 }, s: { x: o, z: D / 2, nx: 0, nz: -1 }, e: { x: W / 2, z: o, nx: -1, nz: 0 }, w: { x: -W / 2, z: o, nx: 1, nz: 0 } }[w];
  const x = p.x + p.nx * 1.35, z = p.z + p.nz * 1.35;
  // şömineli odalarda girişte bakış şömineye dönük olur
  const la = T.lookAt ?? (T.fireplace ? [0, -D / 2 + 0.5] as [number, number] : null);
  if (la) return { x, z, yaw: Math.atan2(-(la[0] - x), -(la[1] - z)) };
  return { x, z, yaw: Math.atan2(-p.nx, -p.nz) };
}
let busy = false;
export function goToRoom(id: string, then?: () => void) {
  const lib = useLib.getState(), ui = useUi.getState(); if (busy) return;
  if (lib.currentRoomId === id) { then?.(); return; }
  busy = true; ui.setSeated(null); ui.setFade(1);
  setTimeout(() => {
    lib.setCurrentRoom(id); const sp = doorSpawn(id); useUi.getState().goTo({ ...sp, instant: true });
    setTimeout(() => { useUi.getState().setFade(0); busy = false; then?.(); }, 350);
  }, 480);
}
export function nextRoomId(): string | null {
  const { rooms, currentRoomId } = useLib.getState(); if (rooms.length < 2) return null;
  const i = rooms.findIndex((r) => r.id === currentRoomId); return rooms[(i + 1) % rooms.length].id;
}
export function useDoor() {
  const ui = useUi.getState(); const near = world.door;
  if (!near) return;
  if (ui.nearDoor) goToRoom(ui.nearDoor); else ui.say('Kapıdan geçmek için kapıya yaklaşın.');
}
/** Aranan kitabın bulunduğu odaya gider, rafın önünde durur ve kitabı vurgular. */
export function locateBook(bookId: string) {
  const lib = useLib.getState(); const b = lib.books.find((x) => x.id === bookId); const ui = useUi.getState();
  if (!b) return;
  if (!b.currentBookshelfId || !b.currentRoomId) { ui.say(b.currentShelfId ? 'Kitap bir rafta değil.' : 'Bu kitap şu an rafta değil' + (lib.heldBookId === b.id ? ' (elinizde).' : ' (rafsız).')); return; }
  const bs = lib.bookshelves.find((x) => x.id === b.currentBookshelfId)!;
  const go = () => {
    const f = { x: Math.sin(bs.rotation), z: Math.cos(bs.rotation) };
    useUi.getState().setSeated(null);
    useUi.getState().goTo({ x: bs.positionX + f.x * 1.5, z: bs.positionZ + f.z * 1.5, yaw: bs.rotation, instant: false });
    useUi.getState().setHighlight(b.id); setTimeout(() => { if (useUi.getState().highlightBookId === b.id) useUi.getState().setHighlight(null); }, 9000);
  };
  goToRoom(b.currentRoomId, go);
}
