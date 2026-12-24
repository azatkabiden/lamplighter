import * as THREE from 'three';
import type { Crowd } from '../render/crowd.ts';
import type { View } from '../render/index.ts';
import { SOLID_VS } from '../render/glsl.ts';

/**
 * Два слоя: сперва тело и вещи героя пишутся в маску вместе с врагами рядом, потом маска одним куском ложится на кадр.
 * Поэтому силуэт ровный: складки, швы и слои одежды в нём не видны, а кромка идёт только по краю героя.
 * Маска хранит самое близкое к камере место: r и g покрытие и близость героя, a и b врагов. Враг ближе, значит он закрыл.
 * Глубину кадра здесь брать нельзя: бледная преграда перед камерой пишет в неё себя, и врага за ней уже не узнать.
 */
const SPAN = { hero: [2, 4], foe: [1, 8] } as const;
const f1 = (v: number): string => v.toFixed(1);
const MASK = `precision highp float;uniform vec3 uGaze,uMe;uniform float uFoe;in vec3 vWp;out vec4 o;
void main(){float n=dot(uMe+vec3(0.,.9,0.)-vWp,uGaze);o=uFoe>.5?vec4(0.,0.,clamp((n+${f1(SPAN.foe[0])})/${f1(SPAN.foe[1])},0.,1.),1.):vec4(1.,clamp((n+${f1(SPAN.hero[0])})/${f1(SPAN.hero[1])},0.,1.),0.,0.);}`;
/** Кусок кадра вокруг героя, м от груди. */
const HALF = 2.2;
/** Может ли кто-то из толпы закрыть героя: камера смотрит с юга, рост и размах берутся с запасом. Остальные в маску не идут. */
export function covering(c: Pick<Crowd, 'actors' | 'radius'>, me: { readonly x: number; readonly z: number }): boolean {
  for (const a of c.actors) { const r = c.radius * a.scale, z = a.position.z - me.z; if (a.visible && Math.abs(a.position.x - me.x) < r + 1 && z > -r / 2 && z < r + 2.5) return true; }
  return false;
}
const VS = `in vec3 position;uniform mat4 projectionMatrix,viewMatrix;uniform vec3 uMe;out vec2 vUv;
void main(){vec4 c=projectionMatrix*viewMatrix*vec4(uMe+vec3(0.,.9,0.),1.);vec2 p=c.xy/c.w+position.xy*vec2(projectionMatrix[0][0],projectionMatrix[1][1])*${f1(HALF)}/c.w;vUv=p*.5+.5;gl_Position=vec4(p,0.,1.);}`;
const FS = `precision highp float;precision highp int;uniform sampler2D tMask;uniform vec2 uStep;uniform float uForce;
in vec2 vUv;out vec4 o;
void main(){
  vec4 m=texture(tMask,vUv);if(min(m.r,m.a)<.02)discard;
  float near=0.,far=0.,gap=m.b/m.a*${f1(SPAN.foe[1])}-${f1(SPAN.foe[0])}-(m.g/m.r*${f1(SPAN.hero[1])}-${f1(SPAN.hero[0])}),k=smoothstep(.06,.18,gap)*smoothstep(.3,.7,m.r)*smoothstep(.3,.7,m.a)*uForce;if(k<.01)discard;
  for(int i=0;i<8;i++){float a=float(i)*.7854+.39;vec2 d=vec2(cos(a),sin(a))*uStep;near+=texture(tMask,vUv+d).r;far+=texture(tMask,vUv+d*3.).r;}
  float rim=smoothstep(.12,.55,1.-near*.125),glow=1.-far*.125;
  o=vec4(mix(mix(vec3(.42,.07,.03),vec3(.85,.24,.07),glow),vec3(1.5,.78,.32),rim),1.)*(mix(.5,.95,max(rim,glow*.5))*k);}`;

/** Силуэт героя поверх врага, который его закрыл: тёплый, с яркой кромкой. */
export type Shade = ReturnType<typeof makeShade>;
export function makeShade(view: View) {
  const uMe = { value: new THREE.Vector3() }, uForce = { value: 0 }, uStep = { value: new THREE.Vector2() };
  const mask = new THREE.WebGLRenderTarget(1, 1, { format: THREE.RGBAFormat, type: THREE.UnsignedByteType, depthBuffer: false, generateMipmaps: false, samples: 4 }), inside = new THREE.Scene();
  // герой и враги с костями делят одну программу, вещам врагов (щит, гриб) нужна своя
  const cloth = (foe: number, bones: boolean): THREE.RawShaderMaterial => new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: SOLID_VS, fragmentShader: MASK, defines: { INST: 1, ...(bones ? { SKIN: 1 } : {}), CHAR: 1, HERO: 1, SOFT: 'false' }, uniforms: { ...view.shared, uMe, uFoe: { value: foe } },
    transparent: true, depthWrite: false, depthTest: false, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
  });
  const body = cloth(0, true), flesh = cloth(1, true), thing = cloth(1, false), foes = new Map<Crowd, THREE.Group>();
  const paint = new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: VS, fragmentShader: FS, uniforms: { ...view.shared, tMask: { value: mask.texture }, uMe, uStep, uForce },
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
  const group = (geometries: readonly THREE.BufferGeometry[], m: THREE.Material): THREE.Group => {
    const it = new THREE.Group();
    for (const g of geometries) { const o = new THREE.Mesh(g, m); o.frustumCulled = false; it.add(o); }
    inside.add(it);
    return it;
  };
  // программа для вещей собирается под экраном загрузки, вместе с первой маской, а не при первом щите в бою
  const first = new THREE.InstancedBufferGeometry();
  first.boundingSphere = new THREE.Sphere(); first.instanceCount = 0;
  group([first], thing);
  return {
    add(c: Crowd): void { all.set(c, group(c.ranks.slice(0, -1).flatMap((r) => r.geometries), body)); },
    remove(c: Crowd): void { all.get(c)?.removeFromParent(); all.delete(c); },
    /** crowds: все толпы врагов; рисуются только те, кто рядом с героем, упрощённой сеткой тени. */
    show(force: number, me: { readonly x: number; readonly y: number; readonly z: number }, crowds: Iterable<Crowd>): void {
      quad.visible = force > 0;
      if (!quad.visible) return;
      uForce.value = force * force * (3 - 2 * force); uMe.value.set(me.x, me.y, me.z);
      for (const c of crowds) {
        let g = foes.get(c);
        if (!g) foes.set(c, (g = group(c.ranks[c.ranks.length - 1].geometries, c.boned ? flesh : thing)));
        g.visible = covering(c, me);
      }
    },
    free(): void { remove(); inside.clear(); all.clear(); foes.clear(); quad.geometry.dispose(); first.dispose(); mask.dispose(); for (const m of [body, flesh, thing, paint]) m.dispose(); },
  };
}
