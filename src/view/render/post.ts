// Полноэкранные проходы: крупное затенение, свечение и размытие в половине разрешения, сборка кадра.
import * as THREE from 'three';
import { fullscreen } from './paint.ts';
import type { Quality } from './quality.ts';

const DEPTH = 'uniform highp sampler2D tDepth;uniform vec2 uNear;float lz(float d){return uNear.x*uNear.y/(uNear.y-d*(uNear.y-uNear.x));}';
const AO = `precision highp float;in vec2 u;out vec4 o;${DEPTH}uniform vec4 uProj;uniform vec2 uPx;
vec3 at(vec2 p){float z=lz(texture(tDepth,p).x);return vec3((p*2.-1.)*uProj.xy*z,-z);}
void main(){vec3 p=at(u);float z=-p.z;vec3 r=at(u+vec2(uPx.x,0.))-p,l=p-at(u-vec2(uPx.x,0.)),t=at(u+vec2(0.,uPx.y))-p,b=p-at(u-vec2(0.,uPx.y));
 vec3 n=normalize(cross(abs(r.z)<abs(l.z)?r:l,abs(t.z)<abs(b.z)?t:b));vec2 g=floor(mod(gl_FragCoord.xy,4.));float a=(g.x*4.+mod(g.y+2.*g.x,4.))*.3927+.1,s=0.;vec2 R=.62/(uProj.xy*z*2.);
 for(int i=0;i<TAPS;i++){float k=(float(i)+.5+fract(a*1.7))/float(TAPS+1),f=a+float(i)*2.39996;vec3 v=at(u+vec2(cos(f),sin(f))*R*k)-p;float d=dot(v,v);s+=max(dot(v,n)-.012*z*.1,0.)/(d+.004)*sqrt(d)*max(1.-d/.55,0.);}
 o=vec4(clamp(1.-s*1.75/float(TAPS),0.,1.),clamp(z/64.,0.,1.),0.,1.);}`;
const AO_BLUR = `precision highp float;in vec2 u;out vec4 o;uniform sampler2D tMap;uniform vec2 uPx;
void main(){vec2 c=texture(tMap,u).rg;float s=c.r,w=1.;for(int i=0;i<8;i++){vec2 d=vec2(i<3?-1.5:i<5?0.:1.5,i==0||i==3||i==5?-1.5:i==1||i==6?0.:1.5);vec2 t=texture(tMap,u+d*uPx).rg;float k=max(0.,1.-abs(t.g-c.g)*90.);s+=t.r*k;w+=k;}o=vec4(s/w,c.g,0.,1.);}`;
const DOWN = `precision highp float;in vec2 u;out vec4 o;uniform sampler2D tMap;uniform vec2 uPx;uniform float uCut;
vec3 t(vec2 d){vec3 c=min(texture(tMap,u+d*uPx).rgb,vec3(40.));return uCut>0.?c*smoothstep(uCut-.15,uCut+.15,dot(c,vec3(.299,.587,.114))):c;}
void main(){o=vec4((t(vec2(-1.,-1.))+t(vec2(1.,-1.))+t(vec2(-1.,1.))+t(vec2(1.,1.)))*.25,1.);}`;
const UP = `precision highp float;in vec2 u;out vec4 o;uniform sampler2D tMap;uniform vec2 uPx;uniform float uGain;
void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++)c+=texture(tMap,u+vec2(i<2?-.75:.75,(i&1)==0?-.75:.75)*uPx).rgb;o=vec4(c*.25*uGain,1.);}`;
const FINAL = `precision highp float;in vec2 u;out vec4 o;${DEPTH}
uniform sampler2D tScene,tAo,tHalf,tBloom;uniform vec2 uPx;uniform vec4 uFocus;uniform vec3 uGrade;uniform float uExposure,uBloom;
vec3 S(vec2 p){return texture(tScene,p).rgb;}
float L(vec3 c){float l=dot(c,vec3(.3,.59,.11))*uExposure;return sqrt(l/(1.+l));}
vec3 T(vec3 c){return c/(1.+c.g);}vec3 iT(vec3 c){return c/max(1.-c.g,.02);}
vec3 smoothed(){vec3 m=S(u);
 #ifdef FXAA
 float nw=L(S(u+vec2(-.5,-.5)*uPx)),ne=L(S(u+vec2(.5,-.5)*uPx)),sw=L(S(u+vec2(-.5,.5)*uPx)),se=L(S(u+vec2(.5,.5)*uPx)),c=L(m),lo=min(c,min(min(nw,ne),min(sw,se))),hi=max(c,max(max(nw,ne),max(sw,se)));
 if(hi-lo<max(.035,hi*.11))return m;
 vec2 d=vec2(sw+se-nw-ne,nw+sw-ne-se);d=clamp(d/(min(abs(d.x),abs(d.y))+max((nw+ne+sw+se)*.03,.008)),-6.,6.)*uPx;
 vec3 a=.5*(T(S(u-d/6.))+T(S(u+d/6.))),b=a*.5+.25*(T(S(u-d*.5))+T(S(u+d*.5)));vec3 rb=iT(b);float lb=L(rb);return lb<lo||lb>hi?iT(a):rb;
 #endif
 return m;}
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){vec3 c=smoothed();
 #ifdef DOF
 float z=lz(texture(tDepth,u).x),r=clamp((abs(z-uFocus.x)-uFocus.y)*uFocus.z,0.,uFocus.w);
 if(r>.25){vec2 k=uPx*r;vec3 b=vec3(0.);b+=texture(tHalf,u+k*vec2(.55,.2)).rgb;b+=texture(tHalf,u+k*vec2(-.2,.55)).rgb;b+=texture(tHalf,u+k*vec2(-.55,-.2)).rgb;b+=texture(tHalf,u+k*vec2(.2,-.55)).rgb;c=mix(c,b*.25,smoothstep(.25,1.6,r));}
 #endif
 #ifdef AO
 float ao=texture(tAo,u).r;c*=mix(mix(1.,ao,.9),1.,smoothstep(.7,2.5,c.r+c.g*.5));
 #endif
 #ifdef BLOOM
 c+=texture(tBloom,u).rgb*uBloom;
 #endif
 c=pow(aces(c*uExposure*.86),vec3(1./2.2));float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,1.1);c*=mix(vec3(1.),uGrade,.7);
 vec2 v=(u-.5)*vec2(1.05,1.);c*=1.-smoothstep(.3,.88,length(v))*.42;
 c+=(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/255.;o=vec4(c,1.);}`;

export type Post = ReturnType<typeof makePost>;

export type DepthLinks = { tDepth: THREE.IUniform<THREE.Texture | null>; uNear: THREE.IUniform<THREE.Vector2>; uPixel: THREE.IUniform<THREE.Vector2> };

export function makePost(renderer: THREE.WebGLRenderer, links: DepthLinks) {
  const camera = new THREE.Camera();
  // 11 бит на цвет вдвое легче полуточности; где такая цель не рисуется, берём полуточность
  const gl = renderer.getContext() as WebGL2RenderingContext;
  const light = !!gl.getExtension('EXT_color_buffer_float');
  const hdr = light ? { type: THREE.UnsignedInt101111Type, format: THREE.RGBFormat } as const : { type: THREE.HalfFloatType, format: THREE.RGBAFormat } as const;
  const shared = { uNear: links.uNear, tDepth: links.tDepth };
  const u = {
    ao: { ...shared, uProj: { value: new THREE.Vector4() }, uPx: { value: new THREE.Vector2() } },
    map: { tMap: { value: null as THREE.Texture | null }, uPx: { value: new THREE.Vector2() }, uCut: { value: 0 }, uGain: { value: 1 } },
    final: { ...shared, tScene: { value: null as THREE.Texture | null }, tAo: { value: null as THREE.Texture | null }, tHalf: { value: null as THREE.Texture | null }, tBloom: { value: null as THREE.Texture | null }, uPx: { value: new THREE.Vector2() }, uFocus: { value: new THREE.Vector4() }, uGrade: { value: new THREE.Vector3(1, 1, 1) }, uExposure: { value: 1 }, uBloom: { value: 0 } },
  };
  const ao = fullscreen(AO, u.ao, { TAPS: 8 }), blur = fullscreen(AO_BLUR, u.map), down = fullscreen(DOWN, u.map), up = fullscreen(UP, u.map), final = fullscreen(FINAL, u.final);
  up.material.blending = THREE.AdditiveBlending;
  up.material.transparent = true;
  let main: THREE.WebGLRenderTarget, late: THREE.WebGLRenderTarget, half: THREE.WebGLRenderTarget, aoA: THREE.WebGLRenderTarget, aoB: THREE.WebGLRenderTarget, chain: THREE.WebGLRenderTarget[] = [];
  let quality: Quality, size = '';
  let all: THREE.WebGLRenderTarget[] = [];

  const target = (w: number, h: number, o: THREE.RenderTargetOptions = {}): THREE.WebGLRenderTarget => {
    const rt = new THREE.WebGLRenderTarget(Math.max(1, w), Math.max(1, h), { depthBuffer: false, ...hdr, ...o });
    all.push(rt);
    return rt;
  };
  const draw = (mesh: THREE.Mesh, rt: THREE.WebGLRenderTarget | null): void => {
    renderer.setRenderTarget(rt);
    renderer.render(mesh, camera);
  };
  const pass = (mesh: THREE.Mesh, from: THREE.WebGLRenderTarget, to: THREE.WebGLRenderTarget, cut = 0, gain = 1): void => {
    u.map.tMap.value = from.texture;
    u.map.uPx.value.set(1 / from.width, 1 / from.height);
    u.map.uCut.value = cut;
    u.map.uGain.value = gain;
    draw(mesh, to);
  };
  // отдача уровней свечения: ближнее ореолом, дальнее широким облаком
  const GAIN = [0.44, 0.52, 0.6, 0.68, 0.76];

  const meshes = [ao, blur, down, up, final];
  return {
    meshes,
    get target() { return main; },
    /** Тот же цвет без глубины: сюда рисуют слои, которым глубину нужно читать. */
    get late() { return late; },
    resize(width: number, height: number, q: Quality) {
      const now = JSON.stringify([width, height, q]);
      if (now === size) return;
      size = now;
      for (const t of all) t.dispose();
      all = [];
      quality = q;
      const w = Math.round(width * q.scale), h = Math.round(height * q.scale), hw = w >> 1, hh = h >> 1;
      const depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
      main = target(w, h, { depthBuffer: true, depthTexture, samples: q.msaa });
      // заводится до первого рисования: при заведении Three выделяет общий цвет заново и стирает его
      renderer.initRenderTarget(main);
      late = target(w, h);
      late.texture.dispose();
      late.texture = main.texture;
      renderer.initRenderTarget(late);
      half = target(hw, hh);
      aoA = target(hw, hh, { format: THREE.RGFormat, type: THREE.UnsignedByteType });
      aoB = target(hw, hh, { format: THREE.RGFormat, type: THREE.UnsignedByteType });
      chain = [4, 8, 16, 32, 64].map((k) => target(Math.round(w / k), Math.round(h / k)));
      const d: Record<string, number> = {};
      if (q.fxaa) d.FXAA = 1;
      if (q.dof) d.DOF = 1;
      if (q.ao) d.AO = 1;
      if (q.bloom) d.BLOOM = 1;
      final.material.defines = d;
      final.material.needsUpdate = true;
      ao.material.defines = { TAPS: q.ao || 1 };
      ao.material.needsUpdate = true;
      shared.tDepth.value = depthTexture;
      links.uPixel.value.set(1 / w, 1 / h);
      Object.assign(u.final.tScene, { value: main.texture });
      u.final.tAo.value = aoB.texture;
      u.final.tHalf.value = half.texture;
      u.final.tBloom.value = chain[0].texture;
      u.final.uPx.value.set(1 / w, 1 / h);
      u.ao.uPx.value.set(1 / hw, 1 / hh);
    },
    /** focus: расстояние резкости, запас резкости, пикселей на метр, предел в пикселях (при высоте 1080) */
    finish(cam: THREE.PerspectiveCamera, look: { focus: [number, number, number, number]; grade: THREE.Vector3; exposure: number; bloom: number }, out: THREE.WebGLRenderTarget | null) {
      const ty = Math.tan((cam.fov * Math.PI) / 360), px = main.height / 1080;
      shared.uNear.value.set(cam.near, cam.far);
      u.ao.uProj.value.set(ty * cam.aspect, ty, 0, 0);
      if (quality.ao) { draw(ao, aoA); pass(blur, aoA, aoB); }
      if (quality.dof || quality.bloom) pass(down, main, half);
      if (quality.bloom) {
        pass(down, half, chain[0], 1);
        for (let i = 1; i < 5; i++) pass(down, chain[i - 1], chain[i]);
        renderer.autoClear = false;
        for (let i = 4; i > 0; i--) pass(up, chain[i], chain[i - 1], 0, GAIN[i] / GAIN[i - 1]);
        renderer.autoClear = true;
      }
      const [f, range, per, max] = look.focus;
      u.final.uFocus.value.set(f, range, per * px, max * px);
      u.final.uGrade.value.copy(look.grade);
      u.final.uExposure.value = look.exposure;
      u.final.uBloom.value = GAIN[0] * look.bloom;
      draw(final, out);
    },
    /** Полноэкранные проходы: сколько раз закрашен кадр и сколько выборок на пиксель кадра. */
    cost(): { fullscreen: number; passes: number; taps: number } {
      const s = quality.scale ** 2;
      let f = 1, n = 1, taps = 1 + (quality.fxaa ? 8 : 0) / s + (quality.dof ? 5 : 0) + (quality.ao ? 1 : 0) + (quality.bloom ? 1 : 0);
      const add = (area: number, t: number): void => { f += area * s; n++; taps += area * s * t; };
      if (quality.ao) { add(0.25, 5 + quality.ao); add(0.25, 9); }
      if (quality.dof || quality.bloom) add(0.25, 4);
      if (quality.bloom) { for (const k of [4, 8, 16, 32, 64]) add(1 / (k * k), 4); for (const k of [32, 16, 8, 4]) add(1 / (k * k), 4); }
      return { fullscreen: f, passes: n, taps };
    },
    dispose() {
      for (const t of all) t.dispose();
      for (const m of meshes) { m.geometry.dispose(); m.material.dispose(); }
    },
  };
}
