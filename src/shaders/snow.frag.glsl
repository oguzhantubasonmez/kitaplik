precision highp float; varying float vA;
void main(){
  vec2 c = gl_PointCoord - 0.5; float d = length(c);
  float a = smoothstep(0.5, 0.15, d) * vA;
  if(a < 0.01) discard;
  gl_FragColor = vec4(vec3(0.93,0.96,1.0), a);
  #include <colorspace_fragment>
}