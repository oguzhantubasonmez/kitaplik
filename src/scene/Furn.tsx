import { Component, type ReactNode } from 'react';
import { Clone, useGLTF } from '@react-three/drei';
import type { Furniture } from '../types';
import { assetUrl, BOUNDS, ASSETS } from '../data/assets';
import { Candle, FlameLight, FlameSprite } from './fx';
import { noRay } from './geom';

/** Modüler asset sistemi: GLB yüklenemezse sade, yarı saydam bir yer tutucu gösterilir; uygulama çalışmaya devam eder. */
class AssetBoundary extends Component<{ id: string; children: ReactNode }, { err: boolean }> {
  state = { err: false };
  static getDerivedStateFromError() { return { err: true }; }
  componentDidCatch(e: unknown) { console.warn('[asset] yüklenemedi:', this.props.id, e); }
  render() {
    if (!this.state.err) return this.props.children;
    const b = BOUNDS[this.props.id]; const s = b?.size ?? [0.6, 0.6, 0.6]; const m = b?.min ?? [-0.3, 0, -0.3];
    return (
      <mesh position={[m[0] + s[0] / 2, s[1] / 2, m[2] + s[2] / 2]} raycast={noRay}>
        <boxGeometry args={s as [number, number, number]} /><meshStandardMaterial color="#8a7a66" transparent opacity={0.35} wireframe />
      </mesh>
    );
  }
}

function Model({ id }: { id: string }) {
  const g = useGLTF(assetUrl(id), false, true);
  return <Clone object={g.scene} castShadow receiveShadow />;
}

export function Furn({ f, lightMult }: { f: Furniture; lightMult: number }) {
  const def = ASSETS[f.model];
  return (
    <group position={[f.positionX, f.positionY, f.positionZ]} rotation={[0, f.rotation, 0]} scale={f.scale}>
      <AssetBoundary id={f.model}><Model id={f.model} /></AssetBoundary>
      {f.model === 'Lantern_01' && (
        <group position={[0, 0.095, 0]}>
          <FlameSprite position={[0, -0.02, 0]} width={0.05} height={0.1} seed={0.31} intensity={1.0} small />
          <FlameLight position={[0, 0.03, 0]} base={3.4} distance={6} seed={4} mult={lightMult} />
        </group>
      )}
      {f.model === 'wooden_candlestick' && <Candle position={[0, 0.205, 0]} height={0.17} seed={f.positionX * 3.1 + f.positionZ} lightMult={lightMult} />}
      {f.model === 'lantern_chandelier_01' && <FlameLight position={[0, -0.55, 0]} base={9} distance={9} seed={9} mult={lightMult} color="#ffb877" />}
      {f.model === 'modern_ceiling_lamp_01' && <pointLight position={[0, 0.3, 0]} color="#ffe6c4" intensity={9 * lightMult} distance={9} decay={2} />}
      {f.model === 'desk_lamp_arm_01' && <pointLight position={[0, 0.75, 0.3]} color="#ffd9a0" intensity={3 * lightMult} distance={4} decay={2} />}
      {def?.seat && null}
    </group>
  );
}
