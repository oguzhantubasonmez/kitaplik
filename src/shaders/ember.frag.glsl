precision highp float; varying float vLife; varying float vTw;
void main(){
  vec2 c = gl_PointCoord - 0.5; float d = length(c);
  float a = smoothstep(0.5, 0.0, d) * vLife * vTw;
  gl_FragColor = vec4(vec3(1.0, 0.55 + 0.3*vLife, 0.18) * 2.0, a);
  #include <colorspace_fragment>
}