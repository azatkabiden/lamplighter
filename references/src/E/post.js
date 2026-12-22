// Постобработка: затенение в стыках, объёмный туман с лучами, частицы, свечение, фокус, цвет.
import * as THREE from 'three';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { U } from './mat.js';
const VS = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
export const DU = { tDepth: { value: null }, res: { value: new THREE.Vector2() }, nf: { value: new THREE.Vector2() } };
export const DF = 'uniform sampler2D tDepth;uniform vec2 res,nf;float lz(float d){return nf.x*nf.y/(nf.y-d*(nf.y-nf.x));}float soft(float k){return clamp((lz(texture2D(tDepth,gl_FragCoord.xy/res).x)-lz(gl_FragCoord.z))*k,0.,1.);}';
const COM = 'varying vec2 u;uniform mat4 iP,iV;' + DF + 'vec3 vp(vec2 p){float d=texture2D(tDepth,p).x;vec4 q=iP*vec4(p*2.-1.,d*2.-1.,1.);return q.xyz/q.w;}float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}';
export function post(renderer, cam, W, H, o) {
  const hw = Math.ceil(W / 2), hh = Math.ceil(H / 2), HF = { type: THREE.HalfFloatType, depthBuffer: false }, rt = (w, h, p = {}) => new THREE.WebGLRenderTarget(w, h, { ...HF, ...p });
  const main = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(W, H, THREE.FloatType) }), a1 = rt(hw, hh), a2 = rt(hw, hh), f1 = rt(hw, hh), f2 = rt(hw, hh), c1 = rt(W, H), c2 = rt(W, H);
  const cu = { iP: { value: cam.projectionMatrixInverse }, iV: { value: cam.matrixWorld } }, q = new FullScreenQuad();
  const M = (u, f) => new THREE.ShaderMaterial({ uniforms: { ...DU, ...cu, ...u }, vertexShader: VS, fragmentShader: COM + f, depthTest: false, depthWrite: false }), go = (m, t) => { q.material = m; renderer.setRenderTarget(t); q.render(renderer); };
  DU.res.value.set(W, H); DU.nf.value.set(cam.near, cam.far); DU.tDepth.value = main.depthTexture;
  const NP = Math.min(6, o.pts.length), sun = o.sun;
  const ao = M({ hr: { value: new THREE.Vector2(hw, hh) }, pr: { value: 0.5 * hh * cam.projectionMatrix.elements[5] } }, `uniform vec2 hr;uniform float pr;void main(){vec3 p=vp(u);vec2 e=1./hr;vec3 r=vp(u+vec2(e.x,0.))-p,l=p-vp(u-vec2(e.x,0.)),t=vp(u+vec2(0.,e.y))-p,b=p-vp(u-vec2(0.,e.y));vec3 n=normalize(cross(abs(r.z)<abs(l.z)?r:l,abs(t.z)<abs(b.z)?t:b));
   float R=.62,s=0.,ph=ign(gl_FragCoord.xy)*6.2832;float px=min(R*pr/-p.z,${(hh * 0.25).toFixed(1)});for(int i=0;i<22;i++){float k=(float(i)+.5)/22.,a=ph+float(i)*2.39996;vec3 d=vp(u+vec2(cos(a),sin(a))*k*px*e)-p;float dd=dot(d,d);s+=max(dot(d,n)-.0022*-p.z,0.)/(dd+.012)*smoothstep(R*R,R*R*.2,dd);}
   gl_FragColor=vec4(clamp(1.-s*.155,0.,1.),-p.z,0.,1.);}`);
  const blur = (src, dir, k) => M({ t: { value: src }, dr: { value: new THREE.Vector2(...dir) } }, `uniform sampler2D t;uniform vec2 dr;void main(){vec4 c=texture2D(t,u);float z=lz(texture2D(tDepth,u).x),w=1.;vec4 s=c;for(int i=-${k};i<=${k};i++){if(i==0)continue;vec2 p=u+dr*float(i);float g=exp(-float(i*i)/${(k * k * 0.5).toFixed(1)})*smoothstep(.06*z+.05,0.,abs(lz(texture2D(tDepth,p).x)-z));s+=texture2D(t,p)*g;w+=g;}gl_FragColor=s/w;}`);
  const fog = M({ tArr: U.tArr, sm: { value: sun.shadow.map.texture }, sM: { value: sun.shadow.matrix }, sD: { value: sun.position.clone().normalize() }, sC: { value: new THREE.Color(o.fog.sun) }, amb: { value: new THREE.Color(o.fog.amb) }, dn: { value: new THREE.Vector4(...o.fog.d) }, pP: { value: o.pts.slice(0, NP).map((p) => p.position) }, pC: { value: o.pts.slice(0, NP).map((p) => p.userData.fog) }, cp: { value: cam.position }, bw: { value: o.beam ? new THREE.Vector4(...o.beam) : new THREE.Vector4(0, 0, 0, 0) }, ba: { value: new THREE.Vector4(...(o.beamA || [0, 0, 0, 0])) } }, `
   precision highp sampler2DArray;uniform sampler2DArray tArr;uniform sampler2D sm;uniform mat4 sM;uniform vec3 sD,sC,amb,cp;uniform vec4 dn,bw,ba;uniform vec3 pP[${NP}],pC[${NP}];
   #include <packing>
   float sh(vec3 p){vec4 q=sM*vec4(p,1.);q.xyz/=q.w;if(q.x<0.||q.y<0.||q.x>1.||q.y>1.)return 1.;return step(q.z-.0012,unpackRGBAToDepth(texture2D(sm,q.xy)));}
   void main(){vec3 v=vp(u);vec3 w=(iV*vec4(v,1.)).xyz,d=w-cp;float L=min(length(d),70.);d=normalize(d);float t0=min(5.,L*.3);const int N=56;float st=(L-t0)/float(N),t=t0+st*ign(gl_FragCoord.xy);vec3 a=vec3(0.);float T=1.;float mu=dot(d,sD);float ph=.35+1.5*pow(max(mu,0.),3.)+.35*mu*mu;
   for(int i=0;i<N;i++){vec3 p=cp+d*t;float n=texture(tArr,vec3(p.xz*.045+p.y*.03,0.)).z*.6+texture(tArr,vec3(p.xz*.11-p.y*.05+.3,0.)).z*.4;float de=(dn.x*exp(-max(p.y+.3,0.)*dn.y)*smoothstep(.36,.66,n)*1.9+dn.z);
    vec3 s=amb+sC*ph*sh(p);for(int k=0;k<${NP};k++){vec3 q=pP[k]-p;float r=dot(q,q);s+=pC[k]/(r+.45)*pow(smoothstep(k==0?22.:16.,0.,r),2.);}
    vec3 e2=vec3(0.);if(bw.w>0.){vec3 q=p-bw.xyz;for(int b=0;b<2;b++){float an=b==0?ba.x:ba.y;vec2 bd=vec2(cos(an),sin(an));float al=dot(q.xz,bd),pe=abs(q.x*bd.y-q.z*bd.x);float wd=.17+al*.042;if(al>0.)e2+=vec3(1.,.66,.32)*exp(-(pe*pe+pow(q.y+al*.02,2.))/(wd*wd))*(.3+1.1*n)*.2/(.2+al*.03)*smoothstep(30.,5.,al)*ba.z;}}
    float e=exp(-de*st);a+=T*(1.-e)*s+T*e2*st*.02;T*=e;t+=st;}
   gl_FragColor=vec4(a,T);}`);
  const comb = M({ t: { value: main.texture }, ta: { value: a1.texture }, tf: { value: f1.texture }, hr: { value: new THREE.Vector2(hw, hh) } }, `uniform sampler2D t,ta,tf;uniform vec2 hr;void main(){vec3 c=texture2D(t,u).rgb;float z=lz(texture2D(tDepth,u).x);vec4 f=vec4(0.);float a=0.,w=0.;for(int i=0;i<9;i++){vec2 p=u+(vec2(float(i%3),float(i/3))-1.)/hr;vec4 A=texture2D(ta,p);float g=1./(.02+abs(A.y-z)/z);a+=A.x*g;f+=texture2D(tf,p)*g;w+=g;}a/=w;f/=w;if(!(dot(c,c)<1e9))c=vec3(0.);if(!(dot(f,f)<1e9))f=vec4(0.,0.,0.,1.);if(!(a<2.))a=1.;c=min(c,vec3(40.));float l=dot(c,vec3(.33));a=mix(a,1.,smoothstep(1.2,4.,l));c*=mix(vec3(a),pow(vec3(a),vec3(.78,.9,.96)),.6);gl_FragColor=vec4(c*f.a+f.rgb,1.);}`);
  const dof = M({ t: { value: c1.texture }, foc: { value: o.focus }, amt: { value: o.dof * H / 1080 }, dz: { value: o.dz } }, `uniform sampler2D t;uniform float foc,amt,dz;float coc(vec2 p){float z=lz(texture2D(tDepth,p).x);return clamp((abs(z-foc)-dz)/foc*amt*4.,0.,amt);}void main(){float c0=coc(u);vec3 s=texture2D(t,u).rgb;float w=1.;float ph=ign(gl_FragCoord.xy)*6.28;for(int i=1;i<64;i++){float r=sqrt(float(i)/64.)*amt,a=float(i)*2.39996+ph;vec2 p=u+vec2(cos(a),sin(a))*r/res;float c=min(coc(p),c0*1.5+.5),k=smoothstep(r-1.5,r+1.,c);s+=min(texture2D(t,p).rgb,vec3(8.))*k;w+=k;}gl_FragColor=vec4(s/w,1.);}`);
  const fin = M({ t: { value: null }, exp_: { value: o.exp }, lit: { value: +o.lit }, sat: { value: o.sat ?? 1.08 } }, `uniform sampler2D t;uniform float exp_,lit,sat;vec3 tm(vec3 x){x*=.62;return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
   void main(){vec2 e=1./res;vec3 c=texture2D(t,u).rgb;vec3 b=(texture2D(t,u+vec2(e.x*2.,0.)).rgb+texture2D(t,u-vec2(e.x*2.,0.)).rgb+texture2D(t,u+vec2(0.,e.y*2.)).rgb+texture2D(t,u-vec2(0.,e.y*2.)).rgb)*.25;vec3 dl=c-b;c=max(c+dl*.28/(1.+3.*dot(abs(dl),vec3(1.))),0.);c*=exp_;
   float l=dot(c,vec3(.25,.62,.13));c=max(mix(vec3(l),c,sat),0.);float pk=max(c.r,max(c.g,c.b));c=mix(c,vec3(pk)*vec3(1.,.93,.8),smoothstep(1.2,14.,pk)*.75);c=tm(c);c=pow(c,vec3(1./2.2));
   c=mix(c,c*c*(3.-2.*c),.14);float y=dot(c,vec3(.3,.59,.11));c=mix(c,c*(lit>.5?mix(vec3(.92,.96,1.2),vec3(1.04,1.,.95),smoothstep(.05,.6,y)):mix(vec3(.88,.98,1.14),vec3(1.03,1.,.97),smoothstep(.1,.6,y))),.85);
   vec2 v=(u-.5)*vec2(1.05,1.);c*=1.-smoothstep(.36,.95,length(v))*.42;c+=(ign(gl_FragCoord.xy)-.5)/255.;gl_FragColor=vec4(c,1.);}`);
  const bloom = new UnrealBloomPass(new THREE.Vector2(W, H), o.bloom ?? 0.34, 0.72, 1.15); bloom.setSize(W, H);
  return { main, run(fx) {
    go(ao, a2); go(blur(a2.texture, [1 / hw, 0], 4), f2); go(blur(f2.texture, [0, 1 / hh], 4), a1); go(fog, f1); go(blur(f1.texture, [1 / hw, 0], 5), f2); go(blur(f2.texture, [0, 1 / hh], 5), f1); go(comb, c1);
    renderer.autoClear = false; renderer.setRenderTarget(c1); renderer.render(fx, cam); let r = c1; if (o.dof > 0) { go(dof, c2); r = c2; } bloom.render(renderer, null, r, 0, false); renderer.autoClear = true; fin.uniforms.t.value = r.texture; go(fin, null);
  } };
}
