import { useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import type { Book, Bookshelf as BS, Shelf } from '../types';
import { SHELF_DEPTH, SHELF_SPACING, SHELF_BOARD, SHELF_MODELS } from '../data/themes';
import { boxGeo, usePBR, noRay } from './geom';
import { BookMesh, useBookTextures, spineStripCanvas, specSig } from './BookMesh';
import { PLINTH, boardTop, shelfHeight, layoutShelf, bookLocalPose } from './layout';
import { useLib, booksOnShelf, SHELF_SIDE, usedOnShelf } from '../store/lib';
import { useUi } from '../store/ui';

const STRIP_PPCM = 8;
/** Bir rafın uzaktaki kitapları tek dokuda: raf başına 1 çizim çağrısı. Yakındaki kitaplar ayrıca tam 3B model olarak önünde durur. */
function ShelfStrip({ laid: laid0, inner, shelfIndex }: { laid: { book: Book; x: number }[]; inner: number; shelfIndex: number }) {
  const reading = useUi((s) => s.readerBookId); const laid = reading ? laid0.filter((l) => l.book.id !== reading) : laid0;
  const sig = laid.map((l) => specSig(l.book)).join('|');
  const tex = useMemo(() => {
    const PX = STRIP_PPCM; const Wp = Math.max(16, Math.ceil(inner * 100 * PX)); const Hp = Math.ceil(0.34 * 100 * PX);
    const c = document.createElement('canvas'); c.width = Wp; c.height = Hp; const g = c.getContext('2d')!;
    for (const l of laid) { const sc = spineStripCanvas(l.book, PX); const x = (l.x + inner / 2) * 100 * PX - (l.book.thickness * PX) / 2; g.drawImage(sc, x, Hp - sc.height, l.book.thickness * PX, sc.height); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  }, [sig, inner]);
  useMemo(() => () => tex.dispose(), [tex]);
  return <mesh position={[0, boardTop(shelfIndex) + 0.17, SHELF_DEPTH / 2 - 0.018 - 0.0175]} raycast={noRay}><planeGeometry args={[inner, 0.34]} /><meshStandardMaterial map={tex} alphaTest={0.5} roughness={0.7} metalness={0.05} /></mesh>;
}

function ShelfBook({ book, x, shelfIndex, bs, shelf }: { book: Book; x: number; shelfIndex: number; bs: BS; shelf: Shelf }) {
  const g = useRef<THREE.Group>(null!); const glow = useRef<THREE.MeshBasicMaterial>(null!);
  const lp = bookLocalPose(book, x, shelfIndex);
  const jit = useMemo(() => { let h = 2166136261; for (let i = 0; i < book.id.length; i++) { h ^= book.id.charCodeAt(i); h = Math.imul(h, 16777619); } const r = (k: number) => ((((h >>> 0) % 9973) * (k * 7919 + 13)) % 1000) / 1000; return { back: r(1) * 0.016, rot: (r(2) - 0.5) * (r(3) > 0.7 ? 0.05 : 0.012) }; }, [book.id]);
  const [near, setNear] = useState(true); const acc = useRef(0); const wp = useMemo(() => new THREE.Vector3(), []);
  const hovered = useUi((s) => s.hover?.id === book.id); const hl = useUi((s) => s.highlightBookId === book.id);
  const reading = useUi((s) => s.readerBookId === book.id); const held = useLib((s) => s.heldBookId);
  useFrame(({ clock, camera }, dt) => {
    if (!g.current) return; const target = hovered || hl ? 0.032 : 0; g.current.position.z = THREE.MathUtils.damp(g.current.position.z, lp.z - jit.back + target, 12, dt);
    acc.current += dt; if (acc.current > 0.35) { acc.current = 0; g.current.getWorldPosition(wp); const d = wp.distanceTo(camera.position); const n = hovered || hl || d < (near ? 4.6 : 3.8); if (n !== near) setNear(n); }
    if (glow.current) glow.current.opacity = hl ? 0.18 + 0.14 * Math.sin(clock.elapsedTime * 4) : hovered ? 0.1 : 0;
  });
  const hover = useUi.getState;
  return (
    <group ref={g} position={[lp.x, lp.y, lp.z - jit.back]} rotation={[0, jit.rot, 0]} visible={!reading}>
      {near && <BookMesh book={book} />}
      {(hovered || hl) && <mesh raycast={noRay} scale={[1.04, 1.02, 1.04]}><boxGeometry args={[book.thickness / 100, lp.h, lp.d]} /><meshBasicMaterial ref={glow} color="#ffc872" transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} /></mesh>}
      <mesh visible onPointerOver={(e) => { e.stopPropagation(); if (useLib.getState().heldBookId) return; hover().setHover({ id: book.id, x: e.nativeEvent.clientX, y: e.nativeEvent.clientY }); }}
        onPointerMove={(e) => { if (useLib.getState().heldBookId) return; hover().setHover({ id: book.id, x: e.nativeEvent.clientX, y: e.nativeEvent.clientY }); e.stopPropagation(); }}
        onPointerOut={() => { if (hover().hover?.id === book.id) hover().setHover(null); }}
        onClick={(e) => { e.stopPropagation(); if (useLib.getState().heldBookId || e.delta > 6) return; if (e.distance > 5.2) { hover().say('Kitabı okumak için rafa biraz yaklaşın.'); return; } hover().openBook(book.id); }}>
        <boxGeometry args={[book.thickness / 100 + 0.002, lp.h, lp.d]} /><meshBasicMaterial visible={false} />
      </mesh>
    </group>
  );
}

function DropPlane({ bs, shelf, inner, laid }: { bs: BS; shelf: Shelf; inner: number; laid: { book: Book; x: number }[] }) {
  const held = useLib((s) => s.heldBookId); const [mx, setMx] = useState<number | null>(null);
  const book = useLib((s) => s.books.find((b) => b.id === s.heldBookId));
  if (!held || !book) return null;
  const fits = usedOnShelf(useLib.getState().books, shelf.id) + book.thickness + 0.25 <= shelf.capacity;
  const idxFor = (x: number) => laid.filter((l) => l.x < x).length;
  const markerX = (() => { const i = mx === null ? laid.length : idxFor(mx); if (i === 0) return -bs.width / 2 + SHELF_SIDE; const l = laid[i - 1]; return l.x + l.book.thickness / 200 + 0.002; })();
  return (
    <group position={[0, boardTop(shelf.index) + 0.17, SHELF_DEPTH / 2 + 0.02]}>
      <mesh onPointerMove={(e) => { e.stopPropagation(); setMx(e.object.worldToLocal(e.point.clone()).x); useUi.getState().setDropHint(bs.name + ' • ' + (shelf.index + 1) + '. raf' + (fits ? '' : ' (dolu)')); }}
        onPointerOut={() => { setMx(null); useUi.getState().setDropHint(null); }}
        onClick={(e) => {
          e.stopPropagation(); if (e.delta > 6) return;
          const x = e.object.worldToLocal(e.point.clone()).x; const st = useLib.getState(); const sh = st.shelves.find((s) => s.id === shelf.id)!;
          const err = st.moveBook(held, { roomId: bs.roomId, bookshelfId: bs.id, shelfId: sh.id, index: idxFor(x) });
          useUi.getState().say(err ?? ('"' + book.title + '" ' + bs.name + ' rafına bırakıldı.'), err ? 'hata' : 'info');
        }}>
        <planeGeometry args={[inner, 0.34]} /><meshBasicMaterial color={fits ? '#ffcf80' : '#ff6a5a'} transparent opacity={mx === null ? 0.05 : 0.1} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
      {mx !== null && fits && <mesh position={[markerX, 0, 0.002]} raycast={noRay}><planeGeometry args={[0.006, 0.3]} /><meshBasicMaterial color="#ffd48a" toneMapped={false} /></mesh>}
    </group>
  );
}

export function BookshelfView({ bs }: { bs: BS }) {
  useBookTextures();
  const sm = SHELF_MODELS[bs.model] ?? SHELF_MODELS.mese;
  const wood = usePBR({ tex: sm.tex, tile: bs.model === 'boyali' ? 1.2 : 0.9, tint: sm.tint, normal: 1 });
  const backWood = usePBR({ tex: sm.tex, tile: 0.9, tint: sm.back, normal: 1 });
  const all = useLib((s) => s.books); const shelves = useLib((s) => s.shelves);
  const mine = useMemo(() => shelves.filter((s) => s.bookshelfId === bs.id).sort((a, b) => a.index - b.index), [shelves, bs.id]);
  const n = bs.shelfCount; const H = shelfHeight(n); const W = bs.width; const D = SHELF_DEPTH; const inner = W - SHELF_SIDE * 2;
  return (
    <group position={[bs.positionX, 0, bs.positionZ]} rotation={[0, bs.rotation, 0]}>
      {[-1, 1].map((s) => <mesh key={s} position={[s * (W / 2 - SHELF_SIDE / 2), H / 2, 0]} geometry={boxGeo(SHELF_SIDE, H, D, 0.9)} material={wood} castShadow receiveShadow />)}
      <mesh position={[0, H / 2, -D / 2 + 0.006]} geometry={boxGeo(W - 0.02, H, 0.012, 0.9)} material={backWood} receiveShadow />
      {Array.from({ length: n }, (_, i) => (
        <group key={i}>
          <mesh position={[0, boardTop(i) - SHELF_BOARD / 2, 0]} geometry={boxGeo(inner, SHELF_BOARD, D - 0.012, 0.9)} material={wood} castShadow receiveShadow />
          <mesh position={[0, boardTop(i) - SHELF_BOARD / 2 - 0.004, D / 2 - 0.006]} geometry={boxGeo(inner, SHELF_BOARD + 0.014, 0.014, 0.9)} material={wood} castShadow receiveShadow />
        </group>
      ))}
      <mesh position={[0, PLINTH / 2 - 0.01, D / 2 - 0.02]} geometry={boxGeo(W, PLINTH, 0.03, 0.9)} material={wood} castShadow receiveShadow />
      <mesh position={[0, H - 0.015, 0.01]} geometry={boxGeo(W + 0.05, 0.045, D + 0.04, 0.9)} material={wood} castShadow receiveShadow />
      <mesh position={[0, H - 0.055, D / 2 + 0.01]} geometry={boxGeo(W - 0.04, 0.06, 0.02, 0.9)} material={wood} castShadow receiveShadow />
      {mine.map((sh) => {
        const laid = layoutShelf(booksOnShelf(all, sh.id), bs.width);
        return (
          <group key={sh.id}>
            <ShelfStrip laid={laid} inner={inner} shelfIndex={sh.index} />
            {laid.map((l) => <ShelfBook key={l.book.id} book={l.book} x={l.x} shelfIndex={sh.index} bs={bs} shelf={sh} />)}
            <DropPlane bs={bs} shelf={sh} inner={inner} laid={laid} />
          </group>
        );
      })}
    </group>
  );
}
