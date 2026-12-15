import { useEffect } from 'react';
import { useThree } from '@react-three/fiber';
import { EffectComposer, N8AO, Bloom, ToneMapping, Vignette, SMAA } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import * as THREE from 'three';

/** Filmik tonlama, ortam tıkanması (AO), hafif bloom ve vinyet. Kalite 'dusuk' ise sadece donanım tonlaması. */
export function Effects({ quality }: { quality: string }) {
  const gl = useThree((s) => s.gl);
  useEffect(() => {
    gl.toneMapping = quality === 'dusuk' ? THREE.ACESFilmicToneMapping : THREE.NoToneMapping; gl.toneMappingExposure = 1.0;
  }, [gl, quality]);
  if (quality === 'dusuk') return null;
  return (
    <EffectComposer multisampling={quality === 'yuksek' ? 4 : 0} enableNormalPass={false}>
      <N8AO aoRadius={0.55} distanceFalloff={0.6} intensity={quality === 'yuksek' ? 3.2 : 2.4} quality={quality === 'yuksek' ? 'medium' : 'low'} halfRes={quality !== 'yuksek'} color="#1a0f08" />
      <Bloom intensity={0.38} luminanceThreshold={0.92} luminanceSmoothing={0.3} mipmapBlur radius={0.7} />
      <ToneMapping mode={ToneMappingMode.AGX} />
      <Vignette offset={0.32} darkness={0.55} />
      {quality === 'orta' ? <SMAA /> : <></>}
    </EffectComposer>
  );
}
