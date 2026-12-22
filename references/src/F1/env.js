// Процедурное окружение для бликов металла: небо, тёплые и холодные пятна.
import * as THREE from 'three';
export function envMap(renderer, lit) {
  const s = new THREE.Scene(), m = new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { l: { value: lit } }, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 d;uniform float l;
  float sp(vec3 n,vec3 c,float k){return exp(k*(dot(n,normalize(c))-1.));}
  void main(){vec3 n=normalize(d);vec3 z=mix(vec3(.10,.16,.42),vec3(.62,.6,.82),l),h=mix(vec3(.16,.26,.55),vec3(1.5,.8,.45),l),g=mix(vec3(.03,.04,.08),vec3(.16,.13,.08),l);
  vec3 c=n.y>0.?mix(h,z,pow(n.y,.55)):mix(h*.35,g,pow(-n.y,.35));
  c+=mix(vec3(1.1,1.5,2.8),vec3(6.,3.4,1.6),l)*sp(n,vec3(-.6,.75,-.25),26.);c+=vec3(5.,2.3,.8)*sp(n,vec3(.7,.25,.75),mix(16.,20.,l));c+=mix(vec3(.4,.7,1.6),vec3(.7,.8,1.3),l)*sp(n,vec3(.3,.7,.9),30.)*1.4;
  gl_FragColor=vec4(c,1.);}` }); s.add(new THREE.Mesh(new THREE.SphereGeometry(5, 48, 32), m)); const p = new THREE.PMREMGenerator(renderer), t = p.fromScene(s, 0.01).texture; return t;
}
