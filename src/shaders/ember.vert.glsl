attribute vec4 aRand; uniform float uTime; uniform float uSize; uniform vec3 uBase; uniform float uPx;
varying float vLife; varying float vTw;
void main(){
  float speed = 0.25 + aRand.w*0.35;
  float t = fract(uTime*speed + aRand.x);
  vec3 p = uBase + vec3((aRand.y-0.5)*0.55, 0.0, (aRand.z-0.5)*0.22);
  p.y += t * (0.9 + aRand.w*1.4);
  p.x += sin(t*6.2831*(0.7+aRand.y) + aRand.z*9.0) * 0.12 * t + (aRand.y-0.5)*0.25*t;
  p.z += (aRand.z-0.5) * 0.25 * t;
  vLife = 1.0 - t; vTw = 0.6 + 0.4*sin(uTime*18.0 + aRand.x*40.0);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = uSize * uPx * (0.5 + aRand.w) * vLife / max(0.2, -mv.z);
}