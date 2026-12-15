precision highp float; varying float vA;
void main(){
  gl_FragColor = vec4(0.72,0.8,0.92,vA);
  #include <colorspace_fragment>
}