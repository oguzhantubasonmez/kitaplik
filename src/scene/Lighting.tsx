import { useEffect, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Environment, useTexture } from '@react-three/drei';
import * as THREE from 'three';
import type { ThemeDef } from '../data/themes';
import type { Ambience } from '../types';
import { dayFactor, clamp } from './layout';

const A = import.meta.env.BASE_URL + 'assets/hdri/';

/** Dış manzara (Poly Haven HDRI'dan tonemapped panorama) + iç mekan HDRI aydınlatması + saatine göre pencere ışığı */
export function Lighting({ theme, W, D, H, amb, quality }: { theme: ThemeDef; W: number; D: number; H: number; amb: Ambience; quality: string }) {
  const scene = useThree((s) => s.scene);
  const bg = useTexture(A + theme.outdoor + '_bg.webp');
  const d = dayFactor(amb.timeOfDay);
  useMemo(() => { bg.mapping = THREE.EquirectangularReflectionMapping; bg.colorSpace = THREE.SRGBColorSpace; }, [bg]);
  useEffect(() => { scene.background = bg; return () => { scene.background = null; }; }, [bg, scene]);
  useEffect(() => { scene.backgroundIntensity = 0.1 + 0.9 * Math.pow(d, 1.3); scene.backgroundRotation.set(0, theme.id === 'kis' ? 0.6 : theme.id === 'manzara' ? 2.4 : 1.2, 0); }, [d, scene, theme.id]);
  // pencere ışığı yönü: ilk pencerenin duvarına göre
  const wall = theme.windows[0]?.wall ?? 'w';
  const pos = useMemo<[number, number, number]>(() => (wall === 'w' ? [-W / 2 - 9, 6.5, 0.4] : wall === 'e' ? [W / 2 + 9, 6.5, 0.4] : wall === 'n' ? [0.4, 6.5, -D / 2 - 9] : [0.4, 6.5, D / 2 + 9]), [wall, W, D]);
  const sunCol = useMemo(() => {
    const night = new THREE.Color('#6f86c8'), day = new THREE.Color(theme.windowColor), dusk = new THREE.Color('#ffb27a');
    const t = amb.timeOfDay; const lowSun = clamp(1 - Math.abs(Math.sin(((t - 6) / 12) * Math.PI)) * 1.6, 0, 1) * (t > 6 && t < 20 ? 1 : 0);
    return day.clone().lerp(dusk, lowSun * 0.85).lerp(night, clamp(1 - d * 2.2, 0, 1));
  }, [amb.timeOfDay, d, theme.windowColor]);
  const lightScale = amb.light;
  return (
    <>
      <Environment files={A + theme.env + '_1k.hdr'} environmentIntensity={theme.envIntensity * (0.45 + 0.55 * lightScale) * (0.55 + 0.45 * d)} />
      <hemisphereLight args={[theme.hemi[0], theme.hemi[1], theme.hemi[2] * lightScale * (0.4 + 0.6 * d)]} />
      <directionalLight position={pos} target-position={[0, 0.5, 0]} color={sunCol} intensity={theme.windowIntensity * (0.1 + 0.9 * d) * lightScale * (theme.windows.length ? 1 : 0)} castShadow={quality !== 'dusuk'} shadow-mapSize={quality === 'yuksek' ? [2048, 2048] : [1024, 1024]} shadow-camera-left={-7} shadow-camera-right={7} shadow-camera-top={7} shadow-camera-bottom={-7} shadow-camera-near={1} shadow-camera-far={30} shadow-bias={-0.0006} shadow-normalBias={0.03} shadow-radius={5} />
      <pointLight position={[0, H - 0.5, 0]} color="#ffcf9a" intensity={2.4 * lightScale} distance={14} decay={2} />
    </>
  );
}
