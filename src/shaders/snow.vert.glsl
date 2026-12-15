attribute vec4 aRand; uniform float uTime; uniform vec3 uBox; uniform vec3 uCenter; uniform float uPx; uniform float uSizeScale; uniform vec4 uExcl; uniform float uExclY;
varying float vA;
void main(){
  float speed = 0.55 + aRand.w*1.1;
  vec3 p;
  p.x = (aRand.x - 0.5) * uBox.x;
  p.z = (aRand.z - 0.5) * uBox.z;
  float fall = uTime * speed + aRand.y * uBox.y;
  p.y = uBox.y - mod(fall, uBox.y);
  p.x += sin(uTime*0.6 + aRand.y*20.0 + aRand.x*6.0) * (0.35 + aRand.w*0.4) + uTime*0.18*(0.3+aRand.w);
  p.x = mod(p.x + uBox.x*0.5, uBox.x) - uBox.x*0.5;
  p.z += cos(uTime*0.5 + aRand.z*20.0) * 0.3;
  p += uCenter;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float size = (0.016 + aRand.w*aRand.w*0.05) * uSizeScale;
  gl_PointSize = size * uPx / max(0.5, -mv.z);
  float dist = -mv.z; vA = smoothstep(32.0, 6.0, dist) * (0.55 + 0.45*aRand.w) * smoothstep(0.0, 1.5, p.y);
  if (p.x > uExcl.x && p.x < uExcl.y && p.z > uExcl.z && p.z < uExcl.w && p.y < uExclY) vA = 0.0;
}