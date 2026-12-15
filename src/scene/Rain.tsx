import { useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import rainV from '../shaders/rain.vert.glsl?raw';
import rainF from '../shaders/rain.frag.glsl?raw';
import { noRay } from './geom';

/** Pencere dışında yağmur çizgileri (GPU) */
export function Rain({ center, box, count, excl }: { center: [number, number, number]; box: [number, number, number]; count: number; excl?: [number, number, number, number, number] }) {
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry(); const r = new Float32Array(count * 2 * 4); const e = new Float32Array(count * 2);
    for (let i = 0; i < count; i++) { const a = [Math.random(), Math.random(), Math.random(), Math.random()]; for (let k = 0; k < 2; k++) { r.set(a, (i * 2 + k) * 4); e[i * 2 + k] = k; } }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 2 * 3), 3)); g.setAttribute('aRand', new THREE.BufferAttribute(r, 4)); g.setAttribute('aEnd', new THREE.BufferAttribute(e, 1));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(...center), 80); return g;
  }, [count, center[0], center[1], center[2]]);
  const uniforms = useMemo(() => ({ uTime: { value: 0 }, uBox: { value: new THREE.Vector3(...box) }, uCenter: { value: new THREE.Vector3(...center) }, uExcl: { value: new THREE.Vector4(0, 0, 0, 0) }, uExclY: { value: 0 } }), []);
  if (excl) { uniforms.uExcl.value.set(excl[0], excl[1], excl[2], excl[3]); uniforms.uExclY.value = excl[4]; } else { uniforms.uExcl.value.set(0, 0, 0, 0); uniforms.uExclY.value = 0; }
  uniforms.uBox.value.set(...box); uniforms.uCenter.value.set(...center);
  useFrame(({ clock }) => { uniforms.uTime.value = clock.elapsedTime; });
  return <lineSegments geometry={geo} frustumCulled={false} raycast={noRay} renderOrder={3}><shaderMaterial uniforms={uniforms} vertexShader={rainV} fragmentShader={rainF} transparent depthWrite={false} /></lineSegments>;
}
