import { Component, Suspense, useMemo, type ReactNode } from 'react';
import { Clone, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { assetUrl } from '../data/assets';
import type { Ambience } from '../types';
import { boxGeo, usePBR, noRay } from './geom';
import { FlameLight, FlameSprite } from './fx';

class Safe extends Component<{ children: ReactNode }, { e: boolean }> { state = { e: false }; static getDerivedStateFromError() { return { e: true }; } render() { return this.state.e ? null : this.props.children; } }
function Model({ id }: { id: string }) { const g = useGLTF(assetUrl(id), false, true); return <Clone object={g.scene} />; }
/** Dış mekan GLB: gölge düşürmez (iç mekânın pencere ışığını engellemesin) */
function Prop({ id, p, rot = 0, s = 1, children }: { id: string; p: [number, number, number]; rot?: number; s?: number; children?: ReactNode }) {
  return <group position={p} rotation={[0, rot, 0]} scale={s}><Safe><Suspense fallback={null}><Model id={id} /></Suspense></Safe>{children}</group>;
}
const snowMatShared = new THREE.MeshStandardMaterial({ color: '#eef3fb', roughness: 0.92, emissive: '#6f86a8', emissiveIntensity: 0.22 });
/** Üstüne yağmış kar tabakası (yassı elipsoid) */
function Cap({ p, s, rot = 0 }: { p: [number, number, number]; s: [number, number, number]; rot?: number }) {
  return <mesh position={p} scale={s} rotation={[0, rot, 0]} material={snowMatShared} raycast={noRay}><sphereGeometry args={[1, 18, 10]} /></mesh>;
}

export function Veranda({ W, D, amb }: { W: number; D: number; H: number; amb: Ambience }) {
  const deck = usePBR({ tex: 'oak_wood_planks', tile: 0.9, tint: '#7d6e5e', normal: 1 });
  const roofMat = usePBR({ tex: 'dark_wooden_planks', tile: 1.4, tint: '#7a6552', normal: 1 });
  const wood = usePBR({ tex: 'dark_wood', tile: 1.0, tint: '#7a6048', normal: 1 });
  const paintedWood = usePBR({ tex: 'oak_wood_planks', tile: 1.0, tint: '#d8d2c6', normal: 0.8 });
  const snowTex = usePBR({ tex: 'snow_02', tile: 3.5, tint: '#dbe6f5', normal: 1 });
  const ground = useMemo(() => { const m = snowTex.clone(); m.emissive = new THREE.Color('#7f93b3'); m.emissiveMap = snowTex.map; m.emissiveIntensity = 0.5; return m; }, [snowTex]);
  const xo = -W / 2 - 0.3; const VD = 2.7; const xe = xo - VD; const zh = D / 2 + 0.25; const ZL = zh * 2;
  const balusters = useMemo(() => {
    const gs: THREE.BufferGeometry[] = []; const add = (x: number, z: number) => { const g = new THREE.BoxGeometry(0.035, 0.78, 0.035); g.translate(x, 0.5, z); gs.push(g); };
    for (let z = -zh + 0.1; z <= zh; z += 0.13) add(xe + 0.05, z);
    for (let x = xe + 0.2; x < xo - 0.1; x += 0.13) { add(x, -zh + 0.05); add(x, zh - 0.05); }
    return mergeGeometries(gs)!;
  }, [xe, zh, xo]);
  const posts: [number, number][] = [[xe + 0.06, -zh + 0.06], [xe + 0.06, -zh / 3], [xe + 0.06, zh / 3], [xe + 0.06, zh - 0.06]];
  const rise = 0.3; const roofLen = Math.hypot(VD + 0.5, rise); const roofAng = Math.atan2(rise, VD + 0.5);
  // süzülen kar / saksı üstü karları ve yer yamaları
  const patches = useMemo(() => { const out: { p: [number, number, number]; s: [number, number, number]; r: number }[] = []; let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let i = 0; i < 14; i++) out.push({ p: [xe + 0.35 + rnd() * (VD - 0.5), 0.0, -zh + 0.25 + rnd() * (ZL - 0.5)], s: [0.25 + rnd() * 0.35, 0.025 + rnd() * 0.02, 0.2 + rnd() * 0.35], r: rnd() * 3 });
    return out; }, [xe, zh, ZL]);
  const day = amb.timeOfDay; const warm = day < 7 || day > 16.5;
  return (
    <group>
      {/* zemin: veranda döşemesi + karlı arazi */}
      <mesh position={[xo - VD / 2 + 0.05, -0.05, 0]} geometry={boxGeo(VD + 0.1, 0.07, ZL, 0.9)} material={deck} receiveShadow />
      <mesh position={[xo - VD - 38, -0.075, 0]} rotation={[0, 0, 0]} material={ground} raycast={noRay} receiveShadow><boxGeometry args={[80, 0.05, 90]} /></mesh>
      {patches.map((q, i) => <mesh key={i} position={q.p} rotation={[0, q.r, 0]} scale={q.s} material={snowMatShared} raycast={noRay}><sphereGeometry args={[1, 14, 8]} /></mesh>)}
      {/* yapı: direkler, çatı, korkuluk */}
      {posts.map(([x, z], i) => <mesh key={i} position={[x, 1.3, z]} geometry={boxGeo(0.12, 2.6, 0.12, 1)} material={wood} />)}
      <mesh position={[xe + 0.06, 2.52, 0]} geometry={boxGeo(0.14, 0.18, ZL + 0.2, 1)} material={wood} />
      <mesh position={[xo - 0.05, 2.8, 0]} geometry={boxGeo(0.14, 0.14, ZL + 0.2, 1)} material={wood} />
      {[-1, 1].map((sd) => <mesh key={sd} position={[xo - (VD + 0.5) / 2 + 0.2, 2.66, sd * (zh + 0.04)]} rotation={[0, 0, roofAng]} geometry={boxGeo(roofLen, 0.1, 0.1, 1)} material={wood} />)}
      <mesh position={[xo - (VD + 0.5) / 2 + 0.2, 2.67, 0]} rotation={[0, 0, roofAng]} geometry={boxGeo(roofLen, 0.06, ZL + 0.2, 1.1)} material={roofMat} />
      <mesh position={[xe + 0.06, 0.97, 0]} geometry={boxGeo(0.1, 0.06, ZL, 1)} material={wood} />
      {[-1, 1].map((sd) => <mesh key={sd} position={[(xo + xe) / 2, 0.97, sd * (zh - 0.05)]} geometry={boxGeo(VD, 0.06, 0.1, 1)} material={wood} />)}
      <mesh geometry={balusters} material={paintedWood} />
      <Cap p={[xe + 0.06, 1.015, 0]} s={[0.07, 0.035, ZL / 2 - 0.1]} />
      {[-1, 1].map((sd) => <Cap key={sd} p={[(xo + xe) / 2, 1.015, sd * (zh - 0.05)]} s={[VD / 2 - 0.1, 0.035, 0.07]} />)}
      {/* eşyalar */}
      <Prop id="painted_wooden_bench" p={[xo - 0.45, 0, -1.55]} rot={-Math.PI / 2} s={1.25}><Cap p={[0, 0.46, 0.02]} s={[0.55, 0.035, 0.2]} /></Prop>
      <Prop id="outdoor_table_chair_set_01" p={[xo - 1.55, 0, 0.95]} rot={Math.PI / 2} s={1.0}><Cap p={[0, 0.77, 0]} s={[0.36, 0.03, 0.36]} /></Prop>
      <Prop id="vintage_oil_lamp" p={[xo - 1.55, 0.78, 0.95]} s={0.8}>
        <FlameSprite position={[0, 0.5, 0]} width={0.05} height={0.1} seed={0.7} intensity={1} small />
        <FlameLight position={[0, 0.55, 0]} base={4} distance={7} seed={11} mult={amb.light} color="#ffb467" />
      </Prop>
      <Prop id="planter_box_02" p={[xe + 0.38, 0, -0.1]} rot={Math.PI / 2} s={1.15}><Cap p={[0, 0.43, 0]} s={[0.62, 0.07, 0.22]} /></Prop>
      <Prop id="planter_box_01" p={[xe + 0.34, 0, -1.95]} rot={Math.PI / 2}><Cap p={[0, 0.41, 0]} s={[0.44, 0.06, 0.2]} /></Prop>
      <Prop id="planter_pot_clay" p={[xo - 0.4, 0, 2.2]} s={1.4}><Cap p={[0, 0.2, 0]} s={[0.12, 0.04, 0.12]} /></Prop>
      <Prop id="Barrel_01" p={[xe + 0.45, 0, 2.15]}><Cap p={[0, 0.88, 0]} s={[0.26, 0.05, 0.26]} /></Prop>
      <Prop id="wooden_bucket_01" p={[xo - 0.35, 0, -2.3]} rot={0.6}><Cap p={[0, 0.54, 0]} s={[0.16, 0.04, 0.16]} /></Prop>
      <Prop id="wicker_basket_02" p={[xo - 0.5, 0, -0.8]} rot={0.3} s={1.4} />
      <Prop id="wooden_lantern_01" p={[xo - 0.3, 0, 0.25]} s={1.1}>
        <FlameSprite position={[0, 0.2, 0]} width={0.07} height={0.14} seed={0.2} intensity={1} small />
      </Prop>
      {/* karlı bahçe: çalılar, kayalar, kütük */}
      <Prop id="boulder_01" p={[xe - 3.2, 0, -3.4]} rot={1.1} s={1.3}><Cap p={[0, 1.22, 0]} s={[0.7, 0.2, 0.8]} /></Prop>
      <Prop id="boulder_01" p={[xe - 6.5, 0, 3.8]} rot={2.4} s={1.8}><Cap p={[0, 1.72, 0]} s={[0.95, 0.26, 1.05]} /></Prop>
      <Prop id="tree_stump_01" p={[xe - 2.2, 0.1, 2.9]} s={0.9}><Cap p={[0, 0.34, 0]} s={[0.55, 0.07, 0.55]} /></Prop>
      <Prop id="shrub_01" p={[xe - 1.6, 0, -2.6]} rot={0.4}><Cap p={[0, 0.32, 0]} s={[1.0, 0.18, 0.2]} /></Prop>
      <Prop id="shrub_01" p={[xe - 4.4, 0, 0.9]} rot={-0.3} s={1.3}><Cap p={[0, 0.4, 0]} s={[1.2, 0.2, 0.22]} /></Prop>
      <pointLight position={[xo - 1.4, 2.2, 0]} color={warm ? '#9db8e6' : '#b8cdf0'} intensity={2.2} distance={8} decay={2} />
    </group>
  );
}
