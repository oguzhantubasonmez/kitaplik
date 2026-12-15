import * as THREE from 'three';
import { useMemo } from 'react';
import { useTexture } from '@react-three/drei';
import type { MatDef } from '../data/themes';

const geoCache = new Map<string, THREE.BufferGeometry>();
/** Dünya ölçeğinde UV'li kutu: doku tile (metre) başına bir kez tekrar eder. */
export function boxGeo(w: number, h: number, d: number, tile = 1): THREE.BufferGeometry {
  const key = [w, h, d, tile].map((n) => n.toFixed(3)).join('|');
  let g = geoCache.get(key);
  if (g) return g;
  g = new THREE.BoxGeometry(w, h, d);
  const uv = g.getAttribute('uv') as THREE.BufferAttribute;
  // yüz sırası: +x, -x, +y, -y, +z, -z  (her biri 4 köşe)
  const dims: [number, number][] = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) {
    const i = f * 4 + v; uv.setXY(i, (uv.getX(i) * dims[f][0]) / tile, (uv.getY(i) * dims[f][1]) / tile);
  }
  uv.needsUpdate = true; geoCache.set(key, g); return g;
}
export const noRay = () => null;

const matCache = new Map<string, THREE.MeshStandardMaterial>();
const TEX_BASE = import.meta.env.BASE_URL + 'assets/textures/';
/** Poly Haven PBR dokularından (diff + normal + ARM[ao/rough/metal]) paylaşılan materyal */
export function usePBR(def: MatDef, over?: { tint?: string; normal?: number; rough?: number; metal?: number; side?: THREE.Side }): THREE.MeshStandardMaterial {
  const base = TEX_BASE + def.tex + '/';
  const [diff, nor, arm] = useTexture([base + 'diff.webp', base + 'nor.webp', base + 'arm.webp']) as THREE.Texture[];
  return useMemo(() => {
    const tint = over?.tint ?? def.tint ?? '#ffffff'; const ns = over?.normal ?? def.normal ?? 1; const rs = over?.rough ?? def.rough ?? 1;
    const key = [def.tex, tint, ns, rs, over?.metal ?? 0, over?.side ?? 0].join('|');
    let m = matCache.get(key);
    if (m) return m;
    for (const t of [diff, nor, arm]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; }
    diff.colorSpace = THREE.SRGBColorSpace; nor.colorSpace = THREE.NoColorSpace; arm.colorSpace = THREE.NoColorSpace;
    m = new THREE.MeshStandardMaterial({
      map: diff, normalMap: nor, normalScale: new THREE.Vector2(ns, ns), aoMap: arm, roughnessMap: arm, metalnessMap: arm,
      color: new THREE.Color(tint), roughness: rs, metalness: over?.metal ?? 0, side: over?.side ?? THREE.FrontSide
    });
    matCache.set(key, m); return m;
  }, [diff, nor, arm, def.tex, def.tint, def.normal, def.rough, over?.tint, over?.normal, over?.rough, over?.metal, over?.side]);
}
