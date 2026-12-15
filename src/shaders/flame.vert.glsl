varying vec2 vUv;
uniform float uScale;
void main(){
  vUv = uv;
  vec4 mv = modelViewMatrix * vec4(0.0,0.0,0.0,1.0);
  vec3 sc = vec3(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz), 1.0);
  mv.xy += position.xy * sc.xy;
  gl_Position = projectionMatrix * mv;
}