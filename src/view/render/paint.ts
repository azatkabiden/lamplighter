// Paint: stroke layers (color and relief) are drawn once at start, in a frame the material takes one or two fetches from them.
import * as THREE from 'three';

const NOISE = `
precision highp float;precision highp int;in vec2 u;out vec4 o;
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec2 h2(vec2 p){return vec2(h1(p+.17),h1(p.yx+7.31));}
float vn(vec2 p,vec2 per){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(h1(mod(i,per)),h1(mod(i+vec2(1,0),per)),f.x),mix(h1(mod(i+vec2(0,1),per)),h1(mod(i+vec2(1,1),per)),f.x),f.y);}
float fb(vec2 p,vec2 per){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*vn(p,per);p*=2.;per*=2.;a*=.5;}return s;}
`;
// Brush: r stroke tone, g bristles, b cracks, a chips
const BRUSH = NOISE + `
vec2 dab(vec2 p,vec2 per,float asp){vec2 i=floor(p);float best=-1.,val=.5,hh=0.;
 for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){vec2 c=mod(i+vec2(x,y),per),q=p-(i+vec2(x,y)+h2(c));float pr=h1(c+3.7),an=(h1(c+9.1)-.5)*1.5;q=mat2(cos(an),-sin(an),sin(an),cos(an))*q;
  float br=vn(vec2(q.x*2.,q.y*16.)+c*7.,vec2(4096.))-.5,d=max(abs(q.x)/(1.15*asp)+br*.35,abs(q.y)/.52+br*.12);
  if(d<1.&&pr>best){best=pr;val=h1(c+5.3);hh=(1.-smoothstep(.55,1.,abs(q.y)/.52))*.55+br*.9+.25;}}
 return vec2(val,hh);}
vec2 vor(vec2 p,vec2 per){vec2 i=floor(p),f=fract(p),mr,mg;float md=8.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),r=g+h2(mod(i+g,per))-f;float d=dot(r,r);if(d<md){md=d;mr=r;mg=g;}}
 float e=8.;for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){vec2 g=mg+vec2(x,y),r=g+h2(mod(i+g,per))-f;if(dot(mr-r,mr-r)>1e-4)e=min(e,dot(.5*(mr+r),normalize(r-mr)));}return vec2(e,h1(mod(i+mg,per)+2.2));}
void main(){vec2 w=vec2(fb(u*6.,vec2(6.)),fb(u*6.+vec2(0,.5),vec2(6.)))-.5,d=dab(u*12.,vec2(12.),1.25),d2=dab(u*vec2(7.,8.),vec2(7.,8.),1.2);
 vec2 v=vor(u*5.+w*1.3+fb(u*40.,vec2(40.))*.12,vec2(5.)),pv=vor(u*18.+w*.8,vec2(18.));
 o=vec4(mix(d.x,d2.x,.45),clamp(mix(d.y,d2.y,.3),0.,1.),(1.-smoothstep(0.,.035,v.x))*smoothstep(.42,.62,fb(u*4.+.3,vec2(4.))),smoothstep(.12,.3,pv.x)*step(.9,pv.y));}`;
// Noise: r coarse, g scratches, b moss cushions, a fiber along v
const GRAIN = NOISE + `
void main(){float sc=0.;for(int k=0;k<3;k++){float n=float(k)*4.+10.;vec2 p=u*n,i=floor(p);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 c=mod(i+vec2(x,y),vec2(n))+float(k)*31.,q=p-(i+vec2(x,y)+h2(c));float a=h1(c+1.)*6.283,l=.25+.7*h1(c+2.);q=mat2(cos(a),-sin(a),sin(a),cos(a))*q;if(h1(c+3.)>.45)sc=max(sc,(1.-smoothstep(0.,.045,abs(q.y+q.x*q.x*.2)))*(1.-smoothstep(l*.6,l,abs(q.x)))*(.4+.6*h1(c+4.)));}}
 float mo=0.;for(int k=0;k<2;k++){float n=k==0?16.:34.;vec2 p=u*n+.3*float(k),i=floor(p),f=fract(p);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),c=mod(i+g,vec2(n)),r=g+h2(c+float(k)*9.)-f;mo=max(mo,(1.-dot(r,r)*1.5)*(.55+.45*h1(c+4.))*(k==0?1.:.75));}}
 float b=fb(u*3.,vec2(3.));o=vec4(fb(u*8.,vec2(8.)),sc,clamp(mo,0.,1.),clamp(fb(vec2(u.x*26.+b*2.2-1.1,u.y*3.),vec2(26.,3.))*.72+vn(vec2(u.x*64.+b*5.,u.y*4.),vec2(64.,4.))*.32,0.,1.));}`;
const MACRO = `precision highp float;in vec2 u;out vec4 o;uniform sampler2D A,B;void main(){vec4 b=texture(B,u);o=vec4(b.r,texture(A,u).r,b.b,b.a);}`;

// Layer: rgb color multiplier halved, a wear noise; h relief height in meters.
const LAYERS = `
precision highp float;precision highp int;in vec2 u;out vec4 o;uniform sampler2D A,B;uniform int layer;uniform bool bump;uniform vec2 metres;
float ss(float a,float b,float x){return smoothstep(a,b,x);}
vec4 paint(vec2 q,out float h){
 vec4 a=texture(A,q),b=texture(A,q.yx*2.+.4),n=texture(B,q);vec3 m=vec3(1.);float w=.5;h=0.;
 if(layer==0){ // stone, 2 m
  vec4 cr=texture(A,q+.21),pt=texture(A,q*2.+.6);float ck2=texture(A,q+.21+vec2(.004,.006)).b,p2=texture(A,q*2.+.6+vec2(-.005,.008)).a;
  m*=mix(.72,1.24,ss(.1,.9,mix(a.r,b.r,.5)));m=mix(m,m*vec3(1.16,1.,.82),ss(.5,.75,n.r)*.8);m=mix(m,m*vec3(.82,.93,1.16),ss(.48,.3,n.r)*.7);
  m*=1.-.86*cr.b;m+=.65*clamp(ck2-cr.b,0.,1.);m*=1.-.4*pt.a;m+=.45*clamp(p2-pt.a,0.,1.);w=.5+(a.r-.5)*.3+(n.r-.5)*.7;h=b.g*.0012-cr.b*.012-pt.a*.006+ss(.2,.8,a.r)*.0018+n.r*.007;
 }else if(layer==1){ // wood: 1 m across, 2 m along grain
  float g=texture(B,vec2(q.x,q.y)).a,an=texture(B,q*vec2(.5,.5)+.3).r,ring=fract(abs(fract(q.x+.33)-.5)*11.+(an-.5)*3.+g*.9),l=ss(0.,.2,ring)*(1.-ss(.82,1.,ring)),t=texture(A,vec2(q.x,q.y)+.2).r,ck=ss(.66,.74,texture(B,q*vec2(2.,1.)+vec2(.4,.2)).a);
  m*=mix(.55,1.38,ss(.3,.72,g));m=mix(m,m*vec3(1.2,1.02,.75),t*.55);m*=mix(.62,1.05,l);m*=1.-.6*ck;w=g;h=g*.008+l*.004-ck*.012;
 }else if(layer==2){ // end grain: rings around the middle, 1 m
  float r=length(q-.5),g=texture(B,vec2(r*2.,.3)).a,ring=fract(r*24.+(n.r-.5)*1.2),l=ss(0.,.25,ring)*(1.-ss(.8,1.,ring));m*=mix(.7,1.25,ss(.3,.7,g))*mix(.62,1.08,l);m*=vec3(1.12,1.,.82);w=g;h=l*.004;
 }else if(layer==3){ // wool cloth, 1 m
  vec4 k=texture(B,q*2.);m*=mix(.8,1.18,a.r*.6+n.r*.4);m=mix(m,m*vec3(1.14,.9,.8),n.r*.7);m*=.96+.08*k.a;w=b.g+.1;h=a.g*.0012+k.r*.001;
 }else if(layer==4){ // leather, 1 m
  float s=texture(B,q+.2).g*ss(.5,.62,texture(B,q+.6).r);m*=mix(.7,1.26,a.r*.55+n.r*.45);m=mix(m,m*vec3(1.22,.95,.7),n.r*.8);m+=s*.5;w=n.r;h=n.r*.005-s*.0015+a.g*.0008;
 }else if(layer==5){ // metal, 1 m
  float s=texture(B,q).g*ss(.46,.6,texture(B,q+.3).r);m*=mix(.62,1.16,a.r*.65+n.r*.35);m=mix(m,vec3(1.6),s*.4);w=n.r;h=a.g*.0009-s*.0012+n.r*.003;
 }else if(layer==6){ // needles: 1 m across, 2 m along
  float s=texture(B,vec2(q.x*2.,q.y)+.1).a;m*=mix(.5,1.42,ss(.28,.72,s)*.65+a.r*.35);w=s;h=s*.012;
 }else if(layer==7){ // fur
  float s=texture(B,q+.3).a;m*=mix(.5,1.5,ss(.28,.72,s)*.6+a.r*.4);w=s;h=s*.012;
 }else if(layer==8){ // horn: rings across, 2 m along
  float s=texture(B,q).a,r=sin(q.y*188.4956+s*3.)*.5+.5;m*=mix(.66,1.18,s)*mix(.72,1.06,ss(.05,.4,r))*mix(.9,1.1,a.r);w=.5;h=r*.004+s*.004;
 }else if(layer==9){ // moss
  float t=n.b*.16+a.r*.5+n.r*.42;m=mix(vec3(.45),vec3(1.45),ss(.25,.85,t));w=t;h=n.b*.006+a.r*.01;m*=vec3(1.,1.,.9);
 }else if(layer==10){ // hair
  float s=texture(B,q+.3).a;m*=mix(.68,1.32,ss(.3,.7,s));w=s;h=s*.006;
 }else if(layer==13){ // meadow, 4 m
  float f=texture(A,q*2.+.3).r,g=texture(A,q.yx).r;m*=mix(.66,1.34,f*.5+g*.5);w=f;h=(f+g)*.02+texture(A,q*2.+.3).g*.008;
 }else if(layer==14){ // ground, 2 m
  float p1=texture(A,q+.15).a,p2=texture(A,q+.15+vec2(-.004,.006)).a,f=texture(A,q+.3).r;m*=1.+.55*p1-.9*clamp(p2-p1,0.,1.);m*=1.-.45*texture(A,q+.5).b;m*=.94+.12*b.g;w=a.r*.5+f*.5;h=p1*.02+f*.006+b.g*.002;
 }else{m*=mix(.82,1.12,a.r);w=a.r;h=a.g*.0008;}
 return vec4(m*.5,w);}
void main(){float h,hx,hy;vec4 p=paint(u,h);if(!bump){o=clamp(p,0.,1.);return;}
 float e=1./512.;paint(u+vec2(e,0.),hx);paint(u+vec2(0.,e),hy);o=vec4(clamp(vec2(hx-h,hy-h)/(e*metres),-1.,1.)*.5+.5,0.,1.);}`;

/** Layer → how many meters it covers in width and height. */
const METRES: Record<number, [number, number]> = { 0: [2, 2], 1: [1, 2], 2: [1, 1], 6: [1, 2], 7: [0.5, 1.3333], 8: [0.5, 2], 9: [1.3333, 1.3333], 10: [0.4, 2], 13: [4, 4], 14: [2, 2] };
const LAYER_COUNT = 15;
const SIZE = 512;

export type Paint = { paint: THREE.Texture; bump: THREE.Texture; noise: THREE.Texture; dispose: () => void };

export const FULL_VS = 'in vec2 position;out vec2 u;void main(){u=position*.5+.5;gl_Position=vec4(position,0.,1.);}';
/** Full-frame triangle. */
export function fullscreen(fragmentShader: string, uniforms: Record<string, THREE.IUniform>, defines: Record<string, string | number> = {}): THREE.Mesh<THREE.BufferGeometry, THREE.RawShaderMaterial> {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 3, -1, -1, 3]), 2));
  g.boundingSphere = new THREE.Sphere();
  const m = new THREE.Mesh(g, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: FULL_VS, fragmentShader, uniforms, defines, depthTest: false, depthWrite: false }));
  m.frustumCulled = false;
  return m;
}

/** One view's paint weighs 42 MB: a small view has a smaller size. */
export function makePaint(renderer: THREE.WebGLRenderer, anisotropy: number, size = SIZE): Paint {
  const camera = new THREE.Camera();
  const options = { type: THREE.UnsignedByteType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, depthBuffer: false } as const;
  const draw = (mesh: THREE.Mesh, rt: THREE.WebGLRenderTarget, layer = 0): void => {
    renderer.setRenderTarget(rt, layer);
    renderer.render(mesh, camera);
    renderer.setRenderTarget(null);
  };
  const flat = (src: string, size: number, uniforms = {}): THREE.WebGLRenderTarget => {
    const rt = new THREE.WebGLRenderTarget(size, size, options);
    const mesh = fullscreen(src, uniforms);
    draw(mesh, rt);
    mesh.geometry.dispose();
    mesh.material.dispose();
    return rt;
  };
  const a = flat(BRUSH, 1024), b = flat(GRAIN, 1024);
  const uniforms = { A: { value: a.texture }, B: { value: b.texture }, layer: { value: 0 }, bump: { value: false }, metres: { value: new THREE.Vector2() } };
  const noise = flat(MACRO, size, uniforms);
  const mesh = fullscreen(LAYERS, uniforms);
  const [paint, bump] = [false, true].map((isBump) => {
    const rt = new THREE.WebGLArrayRenderTarget(size, size, LAYER_COUNT, { ...options, anisotropy, generateMipmaps: true, format: isBump ? THREE.RGFormat : THREE.RGBAFormat });
    uniforms.bump.value = isBump;
    for (let i = 0; i < LAYER_COUNT; i++) {
      rt.texture.generateMipmaps = i === LAYER_COUNT - 1; // mipmaps once, after the last layer
      uniforms.layer.value = i;
      uniforms.metres.value.set(...(METRES[i] ?? [1, 1]));
      draw(mesh, rt, i);
    }
    return rt;
  });
  mesh.geometry.dispose();
  mesh.material.dispose();
  a.dispose();
  b.dispose();
  return { paint: paint.texture, bump: bump.texture, noise: noise.texture, dispose: () => { paint.dispose(); bump.dispose(); noise.dispose(); } };
}

/** Environment for highlights: sky and three colored patches. The same function on CPU gives ambient light. */
const ENV_GLSL = `
vec3 sky(vec3 n,float w){vec3 z=mix(vec3(.10,.16,.42),vec3(.62,.6,.82),w),h=mix(vec3(.16,.26,.55),vec3(1.5,.8,.45),w),g=mix(vec3(.03,.04,.08),vec3(.16,.13,.08),w),c=n.y>0.?mix(h,z,pow(n.y,.55)):mix(h*.35,g,pow(-n.y,.35));
 c+=mix(vec3(1.1,1.5,2.8),vec3(6.,3.4,1.6),w)*exp(26.*(dot(n,normalize(vec3(-.6,.75,-.25)))-1.));c+=vec3(5.,2.3,.8)*exp(mix(16.,20.,w)*(dot(n,normalize(vec3(.7,.25,.75)))-1.));
 return c+mix(vec3(.4,.7,1.6),vec3(.7,.8,1.3),w)*exp(30.*(dot(n,normalize(vec3(.3,.7,.9)))-1.))*1.4;}`;

export function makeEnvironment(renderer: THREE.WebGLRenderer): { texture: THREE.CubeTexture; update: (warm: number) => void; dispose: () => void } {
  const rt = new THREE.WebGLCubeRenderTarget(64, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const uniforms = { face: { value: 0 }, warm: { value: 0 } };
  const mesh = fullscreen(`precision highp float;in vec2 u;out vec4 o;uniform float warm;uniform int face;${ENV_GLSL}
   void main(){vec2 p=u*2.-1.;vec3 d=face==0?vec3(1.,-p.y,-p.x):face==1?vec3(-1.,-p.y,p.x):face==2?vec3(p.x,1.,p.y):face==3?vec3(p.x,-1.,-p.y):face==4?vec3(p.x,-p.y,1.):vec3(-p.x,-p.y,-1.);o=vec4(sky(normalize(d),warm),1.);}`, uniforms);
  const camera = new THREE.Camera();
  return {
    texture: rt.texture,
    update(warm) {
      uniforms.warm.value = warm;
      for (let i = 0; i < 6; i++) {
        uniforms.face.value = i;
        rt.texture.generateMipmaps = i === 5;
        renderer.setRenderTarget(rt, i);
        renderer.render(mesh, camera);
      }
      renderer.setRenderTarget(null);
    },
    dispose() { rt.dispose(); mesh.geometry.dispose(); mesh.material.dispose(); },
  };
}

// Material table: scale x, y (fetches per meter), layer, relief strength; wear from, to, noise, addition;
// how many times lighter, share, roughness, metal; crack color, translucency.
const ROWS: Record<number, number[]> = {
  0: [0.5, 0.5, 0, 1, 0.3, 0.62, 1, 0.3, 1.75, 0.8, 0.86, 0, 0.34, 0.3, 0.42, 0],
  1: [1, 0.5, 1, 1, 0.28, 0.6, 0.9, 0.3, 2.1, 0.72, 0.78, 0, 0.3, 0.23, 0.32, 0],
  2: [1, 1, 3, 1, 0.12, 0.9, 0.35, 0.2, 1.3, 0.6, 0.93, 0, 0.3, 0.13, 0.24, 0.12],
  3: [1, 1, 4, 1, 0.25, 0.6, 0.7, 0.3, 2.2, 0.72, 0.6, 0, 0.26, 0.17, 0.26, 0],
  4: [1, 1, 5, 1, 0.22, 0.55, 0.6, 1.2, 1.6, 0.9, 0.46, 0.9, 0.35, 0.35, 0.35, 0],
  5: [1, 1, 11, 0, 2, 3, 0, 0, 1, 0, 0.62, 0, 0.62, 0.36, 0.33, 0.75],
  6: [1, 0.5, 6, 1, 0.2, 0.6, 0.8, 1, 1.9, 0.6, 0.86, 0, 0.2, 0.27, 0.34, 0.22],
  7: [2, 0.75, 7, 1, 0.16, 0.6, 0.9, 0.6, 2, 0.75, 0.8, 0, 0.3, 0.22, 0.45, 0],
  8: [2, 0.5, 8, 1, 0.3, 0.7, 0, 0.35, 1.4, 0.6, 0.5, 0, 0.35, 0.24, 0.3, 0],
  9: [0.75, 0.75, 9, 1, 0.3, 0.9, 0.6, 1.4, 1.2, 0.35, 0.97, 0, 0.25, 0.3, 0.35, 0.12],
  10: [2.5, 0.5, 10, 1, 0.2, 0.7, 0.4, 1, 1.6, 0.45, 0.55, 0, 0.3, 0.18, 0.25, 0],
  12: [1, 1, 11, 0, 2, 3, 0, 0, 1, 0, 0.7, 0, 0.35, 0.35, 0.35, 0],
  13: [1, 1, 11, 0, 0.3, 0.6, 0, 1.2, 1.6, 1, 0.25, 0, 0.6, 0.6, 0.6, 0],
  14: [1, 1, 11, 0, 0.3, 0.7, 0.5, 0.5, 1.35, 0.6, 0.45, 0, 0.4, 0.4, 0.4, 0],
};
export function materialTable(): string {
  const rows = Array.from({ length: 25 }, (_, id) => ROWS[id] ?? ROWS[12]).flatMap((r) => [0, 4, 8, 12].map((k) => `vec4(${r.slice(k, k + 4).map((v) => v.toFixed(4)).join(',')})`));
  return `const vec4 MAT[100]=vec4[100](${rows.join(',')});`;
}
