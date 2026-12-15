import { useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import flameV from '../shaders/flame.vert.glsl?raw';
import flameF from '../shaders/flame.frag.glsl?raw';
import embV from '../shaders/ember.vert.glsl?raw';
import embF from '../shaders/ember.frag.glsl?raw';
import snowV from '../shaders/snow.vert.glsl?raw';
import snowF from '../shaders/snow.frag.glsl?raw';
import { flicker } from './layout';
import { noRay } from './geom';

const flameGeo = new THREE.PlaneGeometry(1, 1, 1, 1); flameGeo.translate(0, 0.5, 0);

/** Kameraya dönük, GPU gürültüsüyle sürekli hareket eden alev */
export function FlameSprite({ position, width = 0.4, height = 0.7, seed = 0, intensity = 1, small = false, flameWidth = 0.8 }: { position: [number, number, number]; width?: number; height?: number; seed?: number; intensity?: number; small?: boolean; flameWidth?: number }) {
  const mat = useRef<THREE.ShaderMaterial>(null!);
  const uniforms = useMemo(() => ({
    uTime: { value: 0 }, uSeed: { value: seed }, uIntensity: { value: intensity }, uWidth: { value: flameWidth },
    uCore: { value: new THREE.Color(small ? '#fff3c8' : '#fff0b0') }, uMid: { value: new THREE.Color('#ff9a1f') }, uEdge: { value: new THREE.Color('#d1330a') }
  }), []);
  useFrame(({ clock }) => { uniforms.uTime.value = clock.elapsedTime; uniforms.uIntensity.value = intensity; });
  return (
    <mesh position={position} scale={[width, height, 1]} geometry={flameGeo} raycast={noRay} renderOrder={5}>
      <shaderMaterial ref={mat} uniforms={uniforms} vertexShader={flameV} fragmentShader={flameF} transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
    </mesh>
  );
}

/** Kor/kıvılcım parçacıkları (GPU) */
export function Embers({ position, count = 70, spread = 1 }: { position: [number, number, number]; count?: number; spread?: number }) {
  const { size, camera } = useThree();
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry(); const a = new Float32Array(count * 4); const p = new Float32Array(count * 3);
    for (let i = 0; i < count * 4; i++) a[i] = Math.random();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aRand', new THREE.BufferAttribute(a, 4));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 4); return g;
  }, [count]);
  const uniforms = useMemo(() => ({ uTime: { value: 0 }, uSize: { value: 0.02 * spread }, uBase: { value: new THREE.Vector3(...position) }, uPx: { value: 800 } }), []);
  useFrame(({ clock }) => { uniforms.uTime.value = clock.elapsedTime; const cam = camera as THREE.PerspectiveCamera; uniforms.uPx.value = size.height / (2 * Math.tan((cam.fov * Math.PI) / 360)); });
  return <points geometry={geo} frustumCulled={false} raycast={noRay}><shaderMaterial uniforms={uniforms} vertexShader={embV} fragmentShader={embF} transparent depthWrite={false} blending={THREE.AdditiveBlending} /></points>;
}

/** Alev + ona bağlı titreyen sıcak ışık */
export function FlameLight({ position, color = '#ff9c45', base = 1.4, distance = 5, seed = 0, enabled = true, mult = 1, castShadow = false }: { position: [number, number, number]; color?: string; base?: number; distance?: number; seed?: number; enabled?: boolean; mult?: number; castShadow?: boolean }) {
  const l = useRef<THREE.PointLight>(null!);
  useFrame(({ clock }) => { if (l.current) l.current.intensity = enabled ? base * mult * flicker(clock.elapsedTime, seed) : 0; });
  return <pointLight ref={l} position={position} color={color} distance={distance} decay={2} castShadow={castShadow} shadow-mapSize={[256, 256]} shadow-bias={-0.004} />;
}

/** Mum: mum gövdesi + fitil + alev + yerel ışık. position = mumun tabanı */
export function Candle({ position, height = 0.16, radius = 0.011, seed = 0, lightMult = 1, light = true }: { position: [number, number, number]; height?: number; radius?: number; seed?: number; lightMult?: number; light?: boolean }) {
  const lit = useRef<THREE.MeshStandardMaterial>(null!);
  useFrame(({ clock }) => { if (lit.current) lit.current.emissiveIntensity = 0.5 + 0.5 * flicker(clock.elapsedTime, seed); });
  return (
    <group position={position}>
      <mesh position={[0, height / 2, 0]} castShadow>
        <cylinderGeometry args={[radius * 0.92, radius, height, 16]} />
        <meshStandardMaterial ref={lit} color="#efe2c4" roughness={0.55} emissive="#ff8a30" emissiveIntensity={0.4} />
      </mesh>
      <mesh position={[0, height + 0.006, 0]}><cylinderGeometry args={[0.0012, 0.0016, 0.012, 6]} /><meshStandardMaterial color="#1a120c" roughness={0.9} /></mesh>
      <FlameSprite position={[0, height + 0.008, 0]} width={0.026} height={0.056} seed={seed} intensity={1.1} small flameWidth={0.9} />
      {light && <FlameLight position={[0, height + 0.05, 0]} base={1.6} distance={4.5} seed={seed} mult={lightMult} />}
    </group>
  );
}

/** Pencere dışı kar yağışı: GPU parçacıkları; yalnızca dış hacimde (iç mekanda kar yok) */
export function Snow({ center, box, count, sizeScale = 1, excl }: { center: [number, number, number]; box: [number, number, number]; count: number; sizeScale?: number; excl?: [number, number, number, number, number] }) {
  const { size, camera } = useThree();
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry(); const a = new Float32Array(count * 4); for (let i = 0; i < a.length; i++) a[i] = Math.random();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3)); g.setAttribute('aRand', new THREE.BufferAttribute(a, 4));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(...center), 60); return g;
  }, [count, center[0], center[1], center[2]]);
  const uniforms = useMemo(() => ({ uTime: { value: 0 }, uBox: { value: new THREE.Vector3(...box) }, uCenter: { value: new THREE.Vector3(...center) }, uPx: { value: 800 }, uSizeScale: { value: sizeScale }, uExcl: { value: new THREE.Vector4(0, 0, 0, 0) }, uExclY: { value: 0 } }), []);
  if (excl) { uniforms.uExcl.value.set(excl[0], excl[1], excl[2], excl[3]); uniforms.uExclY.value = excl[4]; } else { uniforms.uExcl.value.set(0, 0, 0, 0); uniforms.uExclY.value = 0; }
  uniforms.uBox.value.set(...box); uniforms.uCenter.value.set(...center); uniforms.uSizeScale.value = sizeScale;
  useFrame(({ clock }) => { uniforms.uTime.value = clock.elapsedTime; const cam = camera as THREE.PerspectiveCamera; uniforms.uPx.value = size.height / (2 * Math.tan((cam.fov * Math.PI) / 360)); });
  return <points geometry={geo} frustumCulled={false} raycast={noRay} renderOrder={3}><shaderMaterial uniforms={uniforms} vertexShader={snowV} fragmentShader={snowF} transparent depthWrite={false} /></points>;
}

/** Havada süzülen toz zerrecikleri (pencere ışığında) */
export function Dust({ center, box, count = 160, opacity = 0.35 }: { center: [number, number, number]; box: [number, number, number]; count?: number; opacity?: number }) {
  const ref = useRef<THREE.Points>(null!);
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry(); const p = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) { p[i * 3] = (Math.random() - 0.5) * box[0]; p[i * 3 + 1] = Math.random() * box[1]; p[i * 3 + 2] = (Math.random() - 0.5) * box[2]; }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); return g;
  }, [count, box[0], box[1], box[2]]);
  useFrame(({ clock }) => { if (ref.current) { const t = clock.elapsedTime; ref.current.position.set(center[0] + Math.sin(t * 0.07) * 0.2, center[1] + Math.sin(t * 0.11) * 0.1, center[2] + Math.cos(t * 0.05) * 0.2); ref.current.rotation.y = t * 0.01; } });
  return <points ref={ref} geometry={geo} raycast={noRay}><pointsMaterial size={0.012} color="#fff1d6" transparent opacity={opacity} depthWrite={false} sizeAttenuation blending={THREE.AdditiveBlending} /></points>;
}
