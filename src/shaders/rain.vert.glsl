attribute vec4 aRand; attribute float aEnd; uniform float uTime; uniform vec3 uBox; uniform vec3 uCenter; uniform vec4 uExcl; uniform float uExclY; varying float vA;
void main(){
  float speed = 9.0 + aRand.w*3.0;
  vec3 p; p.x = (aRand.x-0.5)*uBox.x; p.z = (aRand.z-0.5)*uBox.z;
  float fall = uTime*speed + aRand.y*uBox.y; p.y = uBox.y - mod(fall, uBox.y);
  p.y += aEnd * 0.55; p.x += aEnd * 0.06; p += uCenter;
  vec4 mv = modelViewMatrix * vec4(p,1.0); gl_Position = projectionMatrix*mv;
  vA = (0.25 + 0.3*aRand.w) * (1.0 - aEnd*0.6) * smoothstep(40.0, 5.0, -mv.z);
  if (p.x > uExcl.x && p.x < uExcl.y && p.z > uExcl.z && p.z < uExcl.w && p.y < uExclY) vA = 0.0;
}