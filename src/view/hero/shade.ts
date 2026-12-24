import * as THREE from 'three';
import type { Crowd } from '../render/crowd.ts';
import type { View } from '../render/index.ts';
import { DEPTH_GLSL, SOLID_VS } from '../render/glsl.ts';

type Body = { readonly x: number; readonly z: number; readonly r: number; readonly top: number };
/** Сколько врагов рядом закрывают разом. */
const FOES = 12;
/**
 * Два слоя: сперва тело и вещи пишутся в маску (r: здесь есть герой, g: насколько он близко к камере), потом маска одним куском ложится на кадр.
 * Поэтому силуэт ровный: складки, швы и слои одежды в нём не видны, а кромка идёт только по краю героя.
 * Глубина кадра ближе самого переднего места героя, значит он закрыт. Сам себя он не закрывает: рука и фонарь за спиной не просвечивают.
 */
const MASK = `precision highp float;uniform vec3 uEye,uGaze,uMe;in vec3 vWp;out vec4 o;
void main(){o=vec4(1.,clamp((dot(uMe+vec3(0.,.9,0.)-vWp,uGaze)+2.)*.25,0.,1.),0.,1.);}`;
/** Кусок кадра вокруг героя, м от груди. */
const HALF = 2.2;
const VS = `in vec3 position;uniform mat4 projectionMatrix,viewMatrix;uniform vec3 uMe;out vec2 vUv;out vec3 vWay;
void main(){vec4 c=projectionMatrix*viewMatrix*vec4(uMe+vec3(0.,.9,0.),1.);vec2 p=c.xy/c.w+position.xy*vec2(projectionMatrix[0][0],projectionMatrix[1][1])*${HALF.toFixed(1)}/c.w;vUv=p*.5+.5;gl_Position=vec4(p,0.,1.);
  // путь от глаза на метр вглубь кадра
  vWay=transpose(mat3(viewMatrix))*vec3(p.x/projectionMatrix[0][0],p.y/projectionMatrix[1][1],-1.);}`;
/** Закрывать должен враг: место точки кадра в мире рядом с его телом. Трава, камни и деревья не в счёт, у земли запас больше из-за травы. */
const FS = `precision highp float;precision highp int;uniform vec3 uEye,uGaze,uMe;uniform vec4 uFoe[${FOES}];uniform int uFoes;uniform sampler2D tMask;uniform vec2 uStep;uniform float uForce;${DEPTH_GLSL}
in vec2 vUv;in vec3 vWay;out vec4 o;
void main(){
  vec2 m=texture(tMask,vUv).rg;if(m.r<.02)discard;
  float s=sceneZ(),z=layerZ(uMe+vec3(0.,.9,0.))+2.-4.*m.g/m.r;
  vec3 p=uEye+vWay*s;float k=0.,near=0.,far=0.;
  for(int i=0;i<uFoes;i++){vec4 f=uFoe[i];if(length(p.xz-f.xy)<f.z+.7&&p.y<f.w+.5)k=1.;}
  k*=smoothstep(0.,.08,z-s-mix(.9,.12,smoothstep(.35,.7,p.y-uMe.y)))*smoothstep(.3,.7,m.r)*uForce;if(k<.01)discard;
  for(int i=0;i<8;i++){float a=float(i)*.7854+.39;vec2 d=vec2(cos(a),sin(a))*uStep;near+=texture(tMask,vUv+d).r;far+=texture(tMask,vUv+d*3.).r;}
  float rim=smoothstep(.12,.55,1.-near*.125),glow=1.-far*.125;
  o=vec4(mix(mix(vec3(.42,.07,.03),vec3(.85,.24,.07),glow),vec3(1.5,.78,.32),rim),1.)*(mix(.5,.95,max(rim,glow*.5))*k);}`;

/** Силуэт героя поверх врага, который его закрыл: тёплый, с яркой кромкой. */
export type Shade = ReturnType<typeof makeShade>;
export function makeShade(view: View) {
  const uMe = { value: new THREE.Vector3() }, uFoe = { value: Array.from({ length: FOES }, () => new THREE.Vector4()) }, uFoes = { value: 0 }, uForce = { value: 0 }, uStep = { value: new THREE.Vector2() };
  const mask = new THREE.WebGLRenderTarget(1, 1, { format: THREE.RGFormat, type: THREE.UnsignedByteType, depthBuffer: false, generateMipmaps: false, samples: 4 }), inside = new THREE.Scene();
  const body = new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: SOLID_VS, fragmentShader: MASK, defines: { INST: 1, SKIN: 1, CHAR: 1, HERO: 1, SOFT: 'false' }, uniforms: { ...view.shared, uMe },
    transparent: true, depthWrite: false, depthTest: false, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
  });
  const paint = new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: VS, fragmentShader: FS, uniforms: { ...view.shared, tMask: { value: mask.texture }, uMe, uFoe, uFoes, uStep, uForce },
    transparent: true, depthWrite: false, depthTest: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  });
  const quad = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(Float32Array.of(-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0), 3)).setIndex([0, 1, 2, 0, 2, 3]), paint), clear = new THREE.Color();
  inside.matrixWorldAutoUpdate = false;
  quad.visible = false;
  // маска рисуется прямо перед куском: глубина кадра уже готова
  quad.onBeforeRender = (r, _scene, camera) => {
    const to = r.getRenderTarget(), auto = r.autoClear, alpha = r.getClearAlpha();
    if (!to) return;
    const w = Math.max(1, to.width >> 1), h = Math.max(1, to.height >> 1);
    if (mask.width !== w || mask.height !== h) mask.setSize(w, h);
    // кромка одной толщины при любом размере кадра
    uStep.value.set(0.0026 * (h / w), 0.0026);
    r.getClearColor(clear); r.setClearColor(0, 0); r.autoClear = true;
    r.setRenderTarget(mask); r.render(inside, camera);
    r.setClearColor(clear, alpha); r.autoClear = auto; r.setRenderTarget(to);
  };
  const remove = view.addLayer(quad, 8.1, { depth: true }), all = new Map<Crowd, THREE.Group>();
  return {
    add(c: Crowd): void {
      const group = new THREE.Group();
      for (const r of c.ranks.slice(0, -1)) for (const g of r.geometries) { const o = new THREE.Mesh(g, body); o.frustumCulled = false; group.add(o); }
      all.set(c, group); inside.add(group);
    },
    remove(c: Crowd): void { all.get(c)?.removeFromParent(); all.delete(c); },
    show(force: number, me: { readonly x: number; readonly y: number; readonly z: number }, foes: readonly Body[], count: number): void {
      quad.visible = force > 0;
      if (!quad.visible) return;
      uForce.value = force * force * (3 - 2 * force); uMe.value.set(me.x, me.y, me.z);
      const n = (uFoes.value = Math.min(count, FOES));
      for (let i = 0; i < n; i++) { const f = foes[i]; uFoe.value[i].set(f.x, f.z, f.r, f.top); }
    },
    free(): void { remove(); inside.clear(); all.clear(); quad.geometry.dispose(); mask.dispose(); body.dispose(); paint.dispose(); },
  };
}
