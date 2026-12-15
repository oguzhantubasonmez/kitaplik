precision highp float;
varying vec2 vUv;
uniform float uTime; uniform float uSeed; uniform float uIntensity; uniform vec3 uCore; uniform vec3 uMid; uniform vec3 uEdge; uniform float uWidth;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float v=0.0, a=0.5; for(int i=0;i<5;i++){ v+=a*noise(p); p=p*2.03+vec2(1.7,9.2); a*=0.5; } return v; }
void main(){
  vec2 uv = vUv; float t = uTime + uSeed*17.0;
  float h = uv.y;
  // yukarı akan, yanlara salınan gürültü
  vec2 q = vec2(uv.x*2.2 + uSeed*3.1, h*2.6 - t*1.35);
  float n = fbm(q + vec2(fbm(q*1.3 + t*0.35)*0.9, 0.0));
  float sway = (fbm(vec2(h*2.0, t*0.8 + uSeed))-0.5) * 0.35 * h;
  float x = (uv.x - 0.5 - sway) * 2.0;
  float width = uWidth * (1.0 - pow(h, 1.35)) ;
  float body = 1.0 - smoothstep(width*0.45, width, abs(x) + (n-0.5)*0.55*h);
  float tip = smoothstep(1.0, 0.25, h + (n-0.5)*0.55);
  float a = body * tip * smoothstep(0.0, 0.06, h);
  float heat = clamp(a*1.25 + (0.55-h)*0.55 + (n-0.5)*0.4, 0.0, 1.0);
  vec3 col = mix(uEdge, uMid, smoothstep(0.1, 0.55, heat));
  col = mix(col, uCore, smoothstep(0.55, 0.95, heat));
  float alpha = a * uIntensity;
  gl_FragColor = vec4(col * (0.8 + 1.4*heat), alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}