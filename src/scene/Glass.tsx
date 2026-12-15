import { useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { noRay } from './geom';

const vert = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }';
const frag = /* glsl */ `
precision highp float; varying vec2 vUv; uniform float uTime, uRain, uSnow; uniform vec2 uSize;
float h11(float n){ return fract(sin(n*127.1)*43758.5453); }
float h21(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float a=.5, s=0.; for(int i=0;i<4;i++){ s+=a*noise(p); p*=2.03; a*=.5; } return s; }
vec2 dropLayer(vec2 p, float scale, float density){
  vec2 g=p*scale; vec2 id=floor(g); vec2 f=fract(g)-.5; float n=h21(id);
  vec2 off=(vec2(h21(id+3.1),h21(id+7.7))-.5)*.5; float r=mix(.10,.26,h21(id+1.7));
  float present=step(1.-density, n); vec2 d=f-off; d.y*=1.18; float l=length(d);
  float body=smoothstep(r,r*.72,l)*present; float hl=smoothstep(r*.45,0.,length(d-vec2(-r*.28,r*.32)))*present;
  return vec2(body,hl);
}
vec2 runDrops(vec2 m, float scale, float t, float density){
  float col=floor(m.x*scale); float rx=h11(col+11.7); if(rx>density) return vec2(0.);
  float sp=.025+.05*h11(col+4.3); float hy=1.-fract(t*sp+h11(col+9.1));
  float jit=(h11(col+2.2)-.5)*.5; float dx=(fract(m.x*scale)-.5-jit)/scale; float dy=(vUv.y-hy)*uSize.y;
  float head=smoothstep(1.,.55,length(vec2(dx/.0075, dy/.011)));
  float trail=step(0.,dy)*smoothstep(.45,0.,dy)*smoothstep(.0032,.0008,abs(dx))*.55;
  return vec2(max(head,trail), head);
}
void main(){
  vec2 m=vUv*uSize; float edge=min(min(m.x,uSize.x-m.x), min(m.y,uSize.y-m.y));
  float fog=(0.07+0.16*uSnow+0.14*uRain);
  fog*= (0.35+0.9*(1.-smoothstep(0.,0.7,edge))) * (0.75+0.5*(1.-vUv.y)) * (0.55+0.9*fbm(m*2.6+vec2(0.,uTime*0.01)));
  float dens=.03+.12*uRain+.035*uSnow;
  vec2 a=dropLayer(m,13.,dens), b=dropLayer(m+vec2(7.3,2.1),27.,dens*1.4);
  vec2 rd=runDrops(m,9.,uTime,.05+.5*uRain+.05*uSnow);
  float clear=clamp(max(max(a.x,b.x*.8),rd.x),0.,1.);
  float alpha=fog*(1.-.88*clear);
  float tint=(a.x*.10+b.x*.06+rd.y*.10);
  float hl=clamp(a.y*.9+b.y*.5+rd.y*.4,0.,1.);
  vec3 col=mix(vec3(.80,.86,.94), vec3(1.), hl);
  alpha=clamp(alpha+tint+hl*.55,0.,.8);
  if(alpha<.003) discard;
  gl_FragColor=vec4(col,alpha);
  #include <colorspace_fragment>
}
`;

/** Cam yüzeyi efekti: buğu, sabit damlalar ve (yağmurda) akan damla izleri. Shader tamamen prosedürel. */
export function GlassFX({ w, h, rain, snow, z = -0.02 }: { w: number; h: number; rain: boolean; snow: number; z?: number }) {
  const uniforms = useMemo(() => ({ uTime: { value: 0 }, uRain: { value: 0 }, uSnow: { value: 0 }, uSize: { value: new THREE.Vector2(w, h) } }), [w, h]);
  useFrame(({ clock }, dt) => { uniforms.uTime.value = clock.elapsedTime; uniforms.uRain.value += ((rain ? 1 : 0) - uniforms.uRain.value) * Math.min(1, dt * 0.6); uniforms.uSnow.value += ((rain ? 0 : snow) - uniforms.uSnow.value) * Math.min(1, dt * 0.6); });
  return (
    <mesh position={[0, 0, z]} raycast={noRay} renderOrder={4}>
      <planeGeometry args={[w - 0.1, h - 0.1]} />
      <shaderMaterial uniforms={uniforms} vertexShader={vert} fragmentShader={frag} transparent depthWrite={false} side={THREE.DoubleSide} toneMapped={false} />
    </mesh>
  );
}
