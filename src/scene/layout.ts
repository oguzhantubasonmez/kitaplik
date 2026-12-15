import * as THREE from 'three';
import type { Book, Bookshelf, Furniture } from '../types';
import { SHELF_DEPTH, SHELF_SPACING, SHELF_BOARD } from '../data/themes';
import { BOUNDS, ASSETS } from '../data/assets';
import { SHELF_SIDE, GAP, booksOnShelf } from '../store/lib';

export const PLINTH = 0.09;
export const boardTop = (i: number) => PLINTH + i * SHELF_SPACING;
export const shelfHeight = (n: number) => PLINTH + n * SHELF_SPACING + 0.05;

export interface AABB { minX: number; maxX: number; minZ: number; maxZ: number }
export interface SeatInfo { id: string; x: number; y: number; z: number; yaw: number; label: string; fx: number; fz: number }
export interface DoorInfo { x: number; z: number; nx: number; nz: number; targetRoomId: string; label: string }
export const world = {
  colliders: [] as AABB[], hw: 4, hd: 3, seats: [] as SeatInfo[], door: null as DoorInfo | null,
  spawn: { x: 0, z: 0, yaw: 0 }, player: { x: 0, z: 0, yaw: 0 }
};

/** Raf içindeki kitapların yerel x merkezleri (m, raf merkezine göre) */
export function layoutShelf(books: Book[], widthM: number) {
  const out: { book: Book; x: number }[] = [];
  let cursor = -widthM / 2 + SHELF_SIDE + 0.004;
  for (const b of books) {
    const t = b.thickness / 100; out.push({ book: b, x: cursor + t / 2 }); cursor += t + GAP / 100;
  }
  return out;
}
export function bookLocalPose(b: Book, x: number, shelfIndex: number) {
  const h = b.height / 100; const d = Math.min(b.depth / 100, SHELF_DEPTH - 0.04);
  return { x, y: boardTop(shelfIndex) + h / 2, z: SHELF_DEPTH / 2 - 0.018 - d / 2, h, d };
}
/** Bir kitabın dünya konumu (rafta ise) */
export function bookWorldPos(book: Book, shelves: { id: string; bookshelfId: string; index: number }[], bookshelves: Bookshelf[], allBooks: Book[]) {
  if (!book.currentShelfId) return null;
  const sh = shelves.find((s) => s.id === book.currentShelfId); if (!sh) return null;
  const bs = bookshelves.find((b) => b.id === sh.bookshelfId); if (!bs) return null;
  const lay = layoutShelf(booksOnShelf(allBooks, sh.id), bs.width).find((l) => l.book.id === book.id); if (!lay) return null;
  const lp = bookLocalPose(book, lay.x, sh.index);
  const v = new THREE.Vector3(lp.x, lp.y, lp.z).applyAxisAngle(new THREE.Vector3(0, 1, 0), bs.rotation);
  v.x += bs.positionX; v.z += bs.positionZ;
  return { pos: v, rot: bs.rotation, bs, sh };
}
export function footprint(cx: number, cz: number, w: number, d: number, rot: number): AABB {
  const c = Math.abs(Math.cos(rot)), s = Math.abs(Math.sin(rot));
  const hw = (w * c + d * s) / 2, hd = (w * s + d * c) / 2;
  return { minX: cx - hw, maxX: cx + hw, minZ: cz - hd, maxZ: cz + hd };
}
export const shelfFootprint = (b: Bookshelf) => footprint(b.positionX, b.positionZ, b.width + 0.06, SHELF_DEPTH + 0.03, b.rotation);
export function furnFootprint(f: Furniture): AABB | null {
  const a = ASSETS[f.model]; const bd = BOUNDS[f.model]; if (!a || !bd || !a.solid) return null;
  const w = bd.size[0] * f.scale, d = bd.size[2] * f.scale; const cx = (bd.min[0] + bd.max[0]) / 2 * f.scale, cz = (bd.min[2] + bd.max[2]) / 2 * f.scale;
  const co = Math.cos(f.rotation), si = Math.sin(f.rotation);
  const x = f.positionX + cx * co + cz * si, z = f.positionZ - cx * si + cz * co;
  return footprint(x, z, w * 0.92, d * 0.92, f.rotation);
}
export const overlaps = (a: AABB, b: AABB, pad = 0) => a.minX < b.maxX + pad && a.maxX > b.minX - pad && a.minZ < b.maxZ + pad && a.maxZ > b.minZ - pad;

// ---- doğal titreşim (alev / mum) ----
const h1 = (n: number) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
export function noise1(t: number) { const i = Math.floor(t), f = t - i, u = f * f * (3 - 2 * f); return h1(i) * (1 - u) + h1(i + 1) * u; }
export function flicker(t: number, seed = 0) {
  return 0.72 + 0.28 * noise1(t * 6.5 + seed * 13.1) * 0.6 + 0.18 * noise1(t * 17.3 + seed * 7.7) + 0.07 * Math.sin(t * 31.0 + seed * 5.0);
}
export const lerp = THREE.MathUtils.lerp; export const clamp = THREE.MathUtils.clamp;
export function dayFactor(t: number) { // 0 (gece) .. 1 (öğle)
  const e = Math.sin(((t - 6) / 12) * Math.PI); return clamp(e * 1.25 + 0.08, 0.04, 1);
}
