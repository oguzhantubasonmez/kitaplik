import { useMemo } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import type { OpeningDef, ThemeDef, Wall } from '../data/themes';
import { GlassFX } from './Glass';
import { boxGeo, usePBR, noRay } from './geom';
import { FlameSprite, Embers, FlameLight, Candle } from './fx';
import { flicker } from './layout';
import type { Ambience } from '../types';
import { useUi } from '../store/ui';
import { world } from './layout';

export const WALL_T = 0.3;
const sgn: Record<Wall, number> = { n: -1, s: 1, e: -1, w: 1 };
const wallRot: Record<Wall, number> = { n: Math.PI, s: 0, e: Math.PI / 2, w: -Math.PI / 2 };
export function wallPlace(wall: Wall, W: number, D: number): { pos: [number, number, number]; rot: number; len: number } {
  if (wall === 'n') return { pos: [0, 0, -D / 2], rot: wallRot.n, len: W };
  if (wall === 's') return { pos: [0, 0, D / 2], rot: wallRot.s, len: W };
  if (wall === 'e') return { pos: [W / 2, 0, 0], rot: wallRot.e, len: D };
  return { pos: [-W / 2, 0, 0], rot: wallRot.w, len: D };
}
const localX = (wall: Wall, off: number) => sgn[wall] * off;

interface Piece { x: number; y: number; w: number; h: number }
function wallPieces(L: number, H: number, ops: { c: number; w: number; y0: number; y1: number }[]): Piece[] {
  const sorted = [...ops].sort((a, b) => a.c - b.c); const out: Piece[] = []; let cur = -L / 2;
  for (const o of sorted) {
    const a = o.c - o.w / 2, b = o.c + o.w / 2;
    if (a > cur + 0.001) out.push({ x: (cur + a) / 2, y: H / 2, w: a - cur, h: H });
    if (o.y0 > 0.001) out.push({ x: o.c, y: o.y0 / 2, w: o.w, h: o.y0 });
    if (o.y1 < H - 0.001) out.push({ x: o.c, y: (o.y1 + H) / 2, w: o.w, h: H - o.y1 });
    cur = b;
  }
  if (L / 2 > cur + 0.001) out.push({ x: (cur + L / 2) / 2, y: H / 2, w: L / 2 - cur, h: H });
  return out;
}

function WindowUnit({ w, h, theme, dark, amb }: { w: number; h: number; theme: ThemeDef; dark: boolean; amb: Ambience }) {
  const wood = usePBR(theme.trim);
  const t = 0.07, depth = 0.1;
  const bars: { p: [number, number, number]; s: [number, number, number] }[] = [
    { p: [-(w - t) / 2, 0, 0], s: [t, h, depth] }, { p: [(w - t) / 2, 0, 0], s: [t, h, depth] },
    { p: [0, (h - t) / 2, 0], s: [w, t, depth] }, { p: [0, -(h - t) / 2, 0], s: [w, t, depth] }
  ];
  const cols = Math.max(1, Math.round(w / 1.0));
  for (let i = 1; i < cols; i++) bars.push({ p: [-w / 2 + (i * w) / cols, 0, 0], s: [i % 2 ? 0.045 : 0.035, h, depth * 0.8] });
  if (h > 1.3) bars.push({ p: [0, h * 0.18, 0], s: [w, 0.035, depth * 0.8] });
  if (h > 2.2) bars.push({ p: [0, -h * 0.3, 0], s: [w, 0.04, depth * 0.8] });
  return (
    <group position={[0, 0, 0.1]}>
      {bars.map((b, i) => <mesh key={i} position={b.p} geometry={boxGeo(...b.s, 1)} material={wood} castShadow receiveShadow />)}
      <mesh position={[0, -h / 2 - 0.03, -0.12]} geometry={boxGeo(w + 0.26, 0.05, 0.3, 1)} material={wood} castShadow receiveShadow />
      <mesh position={[0, 0, 0.0]} raycast={noRay} renderOrder={2}>
        <planeGeometry args={[w - 0.02, h - 0.02]} />
        <meshPhysicalMaterial color="#e8f0ff" transparent opacity={dark ? 0.16 : 0.07} roughness={0.04} metalness={0} envMapIntensity={1.2} clearcoat={1} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>
      <GlassFX w={w} h={h} rain={amb.rain} snow={amb.snow} />
    </group>
  );
}

function Door({ theme, roomName, targetName }: { theme: ThemeDef; roomName: string; targetName: string }) {
  const leaf = usePBR({ tex: 'dark_wood', tile: 0.9, tint: '#b08a6c' });
  const frame = usePBR(theme.trim);
  const w = 1.0, h = 2.15;
  const go = () => { const ev = new CustomEvent('kitaplik:door'); window.dispatchEvent(ev); };
  return (
    <group position={[0, h / 2, 0.02]}>
      <mesh position={[-(w + 0.12) / 2, 0, 0.05]} geometry={boxGeo(0.12, h + 0.12, 0.2, 1)} material={frame} castShadow receiveShadow />
      <mesh position={[(w + 0.12) / 2, 0, 0.05]} geometry={boxGeo(0.12, h + 0.12, 0.2, 1)} material={frame} castShadow receiveShadow />
      <mesh position={[0, h / 2 + 0.06, 0.05]} geometry={boxGeo(w + 0.36, 0.14, 0.2, 1)} material={frame} castShadow receiveShadow />
      <group onClick={(e) => { e.stopPropagation(); if ((e as unknown as { delta: number }).delta < 6) go(); }} onPointerOver={() => { document.body.style.cursor = 'pointer'; }} onPointerOut={() => { document.body.style.cursor = ''; }}>
        <mesh position={[0, 0, 0.06]} geometry={boxGeo(w, h, 0.06, 1)} material={leaf} castShadow receiveShadow />
        {[[-0.22, 0.45], [0.22, 0.45], [-0.22, -0.5], [0.22, -0.5]].map(([x, y], i) => (
          <mesh key={i} position={[x, y, 0.025]} geometry={boxGeo(0.34, 0.8 - (i > 1 ? 0.1 : 0), 0.025, 1)} material={leaf} castShadow receiveShadow />
        ))}
        <mesh position={[0.38, -0.05, -0.02]} rotation={[Math.PI / 2, 0, 0]} castShadow><cylinderGeometry args={[0.022, 0.022, 0.07, 16]} /><meshStandardMaterial color="#b88a3a" metalness={1} roughness={0.28} /></mesh>
        <mesh position={[0.38, -0.05, -0.065]}><sphereGeometry args={[0.03, 20, 14]} /><meshStandardMaterial color="#c79a48" metalness={1} roughness={0.25} /></mesh>
      </group>
    </group>
  );
}

export function Walls({ theme, W, D, H, nextRoomName, roomName, amb }: { theme: ThemeDef; W: number; D: number; H: number; nextRoomName: string; roomName: string; amb: Ambience }) {
  const wallMat = usePBR(theme.wall);
  const trim = usePBR(theme.trim);
  const wainMat = usePBR(theme.wainscot?.mat ?? theme.wall);
  const night = false;
  const walls: Wall[] = ['n', 's', 'e', 'w'];
  return (
    <group>
      {walls.map((wl) => {
        const pl = wallPlace(wl, W, D);
        const wins = theme.windows.filter((o) => o.wall === wl);
        const door = theme.door.wall === wl ? theme.door : null;
        const ops: { c: number; w: number; y0: number; y1: number }[] = wins.map((o) => ({ c: localX(wl, o.offset), w: o.width, y0: o.sill, y1: o.sill + o.height }));
        if (door) ops.push({ c: localX(wl, door.offset), w: 1.0 + 0.1, y0: 0, y1: 2.15 + 0.02 });
        const pieces = wallPieces(pl.len, H, ops);
        // süpürgelik: kapı genişliği hariç
        const baseOps = door ? [{ c: localX(wl, door.offset), w: 1.3, y0: 0, y1: 1 }] : [];
        const baseSegs: Piece[] = []; { let cur = -pl.len / 2; for (const o of [...baseOps].sort((a, b) => a.c - b.c)) { const a = o.c - o.w / 2; if (a > cur) baseSegs.push({ x: (cur + a) / 2, y: 0, w: a - cur, h: 0 }); cur = o.c + o.w / 2; } if (pl.len / 2 > cur) baseSegs.push({ x: (cur + pl.len / 2) / 2, y: 0, w: pl.len / 2 - cur, h: 0 }); }
        const WH = theme.wainscot?.h ?? 0;
        const wp = WH ? wallPieces(pl.len, WH, ops.filter((o) => o.y0 < WH - 0.05).map((o) => ({ ...o, y1: Math.max(o.y1, WH + 1) }))) : [];
        return (
          <group key={wl} position={pl.pos} rotation={[0, pl.rot, 0]}>
            {wp.map((p, i) => <mesh key={'wn' + i} position={[p.x, p.y, -0.018]} geometry={boxGeo(p.w, p.h, 0.036, theme.wainscot!.mat.tile)} material={wainMat} castShadow receiveShadow />)}
            {wp.filter((p) => p.h >= WH - 0.01).map((p, i) => <mesh key={'rail' + i} position={[p.x, WH + 0.03, -0.03]} geometry={boxGeo(p.w, 0.06, 0.06, 1)} material={trim} receiveShadow />)}
            {pieces.map((p, i) => <mesh key={i} position={[p.x, p.y, WALL_T / 2]} geometry={boxGeo(p.w, p.h, WALL_T, theme.wall.tile)} material={wallMat} castShadow receiveShadow />)}
            {baseSegs.map((p, i) => <mesh key={'b' + i} position={[p.x, 0.07, -0.012]} geometry={boxGeo(p.w, 0.14, 0.026, 1)} material={trim} castShadow receiveShadow />)}
            <mesh position={[0, H - 0.05, -0.02]} geometry={boxGeo(pl.len, 0.1, 0.05, 1)} material={trim} receiveShadow />
            {wins.map((o, i) => <group key={'w' + i} position={[localX(wl, o.offset), o.sill + o.height / 2, 0]}><WindowUnit w={o.width} h={o.height} theme={theme} dark={night} amb={amb} /></group>)}
            {door && <group position={[localX(wl, door.offset), 0, 0]}><Door theme={theme} roomName={roomName} targetName={nextRoomName} /></group>}
          </group>
        );
      })}
    </group>
  );
}

export function Shell({ theme, W, D, H }: { theme: ThemeDef; W: number; D: number; H: number }) {
  const floor = usePBR(theme.floor);
  const ceil = usePBR(theme.ceiling);
  const beam = usePBR(theme.beams ?? theme.trim);
  const nb = theme.beams ? Math.max(2, Math.floor(D / 1.7)) : 0;
  return (
    <group>
      <mesh position={[0, -0.05, 0]} geometry={boxGeo(W + 0.7, 0.1, D + 0.7, theme.floor.tile)} material={floor} receiveShadow />
      <mesh position={[0, H + 0.05, 0]} geometry={boxGeo(W + 0.7, 0.1, D + 0.7, theme.ceiling.tile)} material={ceil} castShadow receiveShadow />
      {Array.from({ length: nb }, (_, i) => {
        const z = -D / 2 + ((i + 0.5) / nb) * D;
        return <mesh key={i} position={[0, H - 0.12, z]} geometry={boxGeo(W, 0.24, 0.22, 1)} material={beam} castShadow receiveShadow />;
      })}
    </group>
  );
}

export function Rug({ theme }: { theme: ThemeDef }) {
  const r = theme.rug; const mat = usePBR(r?.mat ?? theme.floor);
  if (!r) return null;
  return (
    <group position={[r.x, 0.007, r.z]} rotation={[0, r.rot ?? 0, 0]}>
      <mesh geometry={boxGeo(r.w, 0.014, r.d, r.mat.tile)} material={mat} receiveShadow castShadow />
      <mesh position={[0, 0.001, 0]} geometry={boxGeo(r.w - 0.5, 0.016, r.d - 0.5, r.mat.tile * 0.55)} material={mat} receiveShadow />
    </group>
  );
}

function cylGeo(r: number, len: number, tile: number) {
  const g = new THREE.CylinderGeometry(r, r * 1.06, len, 20, 6); g.rotateZ(Math.PI / 2);
  const p = g.getAttribute('position'); const uv = g.getAttribute('uv');
  for (let i = 0; i < p.count; i++) { const x = p.getX(i); const k = 1 + 0.07 * Math.sin(x * 23 + p.getY(i) * 40); p.setY(i, p.getY(i) * k); p.setZ(i, p.getZ(i) * k); uv.setXY(i, uv.getX(i) * (2 * Math.PI * r) / tile, uv.getY(i) * len / tile); }
  g.computeVertexNormals(); return g;
}

export function Fireplace({ theme, W, D, H, amb, light, quality }: { theme: ThemeDef; W: number; D: number; H: number; amb: Ambience; light: number; quality: string }) {
  const stone = usePBR({ tex: 'rustic_stone_wall', tile: 1.1, tint: theme.id === 'akademi' ? '#8d8279' : '#c8bcae', normal: 1.3 });
  const dark = usePBR({ tex: 'rock_wall_08', tile: 0.9, tint: '#3d322b', normal: 1.0 });
  const slate = usePBR({ tex: 'slate_floor', tile: 1.0, tint: '#9a928a' });
  const wood = usePBR({ tex: 'dark_wood', tile: 0.8, tint: '#8d6c55' });
  const bark = usePBR({ tex: 'bark_brown_02', tile: 0.5, tint: '#8f7b6a' });
  const coalTex = usePBR({ tex: 'burned_ground_01', tile: 0.5, tint: '#a09080' });
  const coalMat = useMemo(() => { const m = coalTex.clone(); m.emissive = new THREE.Color('#ff4a0e'); m.emissiveMap = coalTex.map; m.emissiveIntensity = 1.2; return m; }, [coalTex]);
  const logG = useMemo(() => [cylGeo(0.075, 0.95, 0.5), cylGeo(0.07, 0.85, 0.5), cylGeo(0.08, 0.8, 0.5)], []);
  const z0 = -D / 2; const BD = 0.6; const OW = 1.3, OH = 1.0, Y0 = 0.1; const BW = 3.3;
  const on = amb.fireplace;
  useFrame(({ clock }) => { coalMat.emissiveIntensity = on ? 0.9 + 0.7 * flicker(clock.elapsedTime, 3) : 0.05; });
  const sideW = (BW - OW) / 2;
  return (
    <group>
      {/* baca / taş kütle */}
      <mesh position={[-(OW / 2 + sideW / 2), H / 2, z0 + BD / 2]} geometry={boxGeo(sideW, H, BD, 1.1)} material={stone} castShadow receiveShadow />
      <mesh position={[(OW / 2 + sideW / 2), H / 2, z0 + BD / 2]} geometry={boxGeo(sideW, H, BD, 1.1)} material={stone} castShadow receiveShadow />
      <mesh position={[0, (Y0 + OH + H) / 2, z0 + BD / 2]} geometry={boxGeo(OW, H - Y0 - OH, BD, 1.1)} material={stone} castShadow receiveShadow />
      <mesh position={[0, Y0 / 2, z0 + BD / 2]} geometry={boxGeo(OW, Y0, BD, 1.1)} material={slate} castShadow receiveShadow />
      {/* ocak içi */}
      <mesh position={[0, Y0 + OH / 2, z0 + 0.18]} geometry={boxGeo(OW, OH, 0.04, 0.9)} material={dark} receiveShadow />
      <mesh position={[-OW / 2 + 0.01, Y0 + OH / 2, z0 + 0.18 + (BD - 0.18) / 2]} geometry={boxGeo(0.02, OH, BD - 0.18, 0.9)} material={dark} receiveShadow />
      <mesh position={[OW / 2 - 0.01, Y0 + OH / 2, z0 + 0.18 + (BD - 0.18) / 2]} geometry={boxGeo(0.02, OH, BD - 0.18, 0.9)} material={dark} receiveShadow />
      <mesh position={[0, Y0 + OH - 0.01, z0 + 0.18 + (BD - 0.18) / 2]} geometry={boxGeo(OW, 0.02, BD - 0.18, 0.9)} material={dark} />
      {/* ocak taşı (hearth) */}
      <mesh position={[0, 0.045, z0 + BD + 0.38]} geometry={boxGeo(2.5, 0.09, 0.76, 1)} material={slate} castShadow receiveShadow />
      {/* mantel kirişi */}
      <mesh position={[0, Y0 + OH + 0.13, z0 + BD - 0.05]} geometry={boxGeo(2.7, 0.17, 0.46, 0.9)} material={wood} castShadow receiveShadow />
      {[-1, 1].map((s) => <mesh key={s} position={[s * 0.78, Y0 + OH + 0.035, z0 + BD - 0.08]} geometry={boxGeo(0.14, 0.1, 0.38, 0.6)} material={wood} castShadow />)}
      {/* odunlar ve kor */}
      <group position={[0, 0.12, z0 + 0.4]}>
        <mesh position={[0, 0.02, 0.02]} rotation={[0, 0.06, 0]} geometry={logG[0]} material={bark} castShadow receiveShadow />
        <mesh position={[0.02, 0.02, 0.2]} rotation={[0, -0.1, 0]} geometry={logG[1]} material={bark} castShadow receiveShadow />
        <mesh position={[0, 0.15, 0.1]} rotation={[0, 1.2, 0.08]} geometry={logG[2]} material={bark} castShadow receiveShadow />
        <mesh position={[0, -0.005, 0.1]} rotation={[-Math.PI / 2, 0, 0]} material={coalMat}><planeGeometry args={[1.05, 0.62]} /></mesh>
      </group>
      {on && (
        <group>
          <FlameSprite position={[-0.28, 0.2, z0 + 0.46]} width={0.55} height={0.78} seed={0.1} intensity={0.95} />
          <FlameSprite position={[0.26, 0.2, z0 + 0.5]} width={0.6} height={0.7} seed={0.5} intensity={0.95} />
          <FlameSprite position={[0, 0.22, z0 + 0.42]} width={0.7} height={0.95} seed={0.8} intensity={1.0} />
          <FlameSprite position={[-0.1, 0.2, z0 + 0.56]} width={0.5} height={0.6} seed={0.3} intensity={0.9} />
          <FlameSprite position={[0.14, 0.2, z0 + 0.36]} width={0.45} height={0.8} seed={0.65} intensity={0.9} />
          <Embers position={[0, 0.3, z0 + 0.45]} count={quality === 'dusuk' ? 25 : 70} />
        </group>
      )}
      <FlameLight position={[0, 0.55, z0 + BD + 0.05]} color="#ff8a3a" base={22} distance={11} seed={1} enabled={on} mult={light} castShadow={quality === 'yuksek'} />
      <FlameLight position={[0, 1.1, z0 + BD + 1.6]} color="#ff9a50" base={6} distance={9} seed={2} enabled={on} mult={light} />
    </group>
  );
}
