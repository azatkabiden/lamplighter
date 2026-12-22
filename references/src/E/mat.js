// Единый физический материал: трипланарный рельеф из массива, мох, влага, просвечивание. Плюс земля, хвоя и вода.
import * as THREE from 'three';
import { TILE } from './core-tile.js';
export const U = { tArr: { value: null }, uMoss: { value: new THREE.Color('#5c7a2e') }, uMoss2: { value: new THREE.Color('#31491f') }, uWet: { value: 0 }, uTime: { value: 1.7 }, tRefl: { value: null }, mRefl: { value: new THREE.Matrix4() }, uClip: { value: -99 }, uDeep: { value: new THREE.Color() }, uShal: { value: new THREE.Color() }, uSky: { value: new THREE.Color() }, uRefl: { value: 1 } };
const VP = `attribute vec4 aM,aX;attribute vec3 aT,aN;varying vec4 vM,vX;varying vec3 vT,vTN,vWP,vWN;flat varying float vL;`;
const VM = `vM=aM;vX=aX;vT=aT;vTN=aN;vL=aM.x;vec4 eP=vec4(transformed,1.);vec3 eN=objectNormal;
#ifdef USE_INSTANCING
eP=instanceMatrix*eP;eN=mat3(instanceMatrix)*eN;
#endif
vWP=(modelMatrix*eP).xyz;vWN=mat3(modelMatrix)*eN;`;
const FP = `precision highp sampler2DArray;uniform sampler2DArray tArr;uniform vec3 uMoss,uMoss2;uniform float uWet,uClip;varying vec4 vM,vX;varying vec3 vT,vTN,vWP,vWN;flat varying float vL;
const float TL[16]=float[16](${TILE.map((v) => v.toFixed(3)).join(',')});
vec3 eG;float eBump,eR,eMt,eTr,eAO;
vec2 tri(float l,vec3 p,vec3 n,out vec3 g){vec3 w=pow(abs(n),vec3(5.));w/=w.x+w.y+w.z+1e-5;vec4 a=texture(tArr,vec3(p.zy,l)),b=texture(tArr,vec3(p.xz,l)),c=texture(tArr,vec3(p.xy,l));
 vec2 A=(a.xy-.5019)*4.,B=(b.xy-.5019)*4.,C=(c.xy-.5019)*4.;g=w.x*vec3(0.,A.y,A.x)+w.y*vec3(B.x,0.,B.y)+w.z*vec3(C.x,C.y,0.);return w.x*a.zw+w.y*b.zw+w.z*c.zw;}
vec3 ePert(vec3 N,vec3 vp,vec2 dH,float fd){vec3 sx=dFdx(vp),sy=dFdy(vp),r1=cross(sy,N),r2=cross(N,sx);float d=dot(sx,r1)*fd;vec3 g=sign(d)*(dH.x*r1+dH.y*r2);return normalize(abs(d)*N-g);}
`;
const LIGHT = THREE.ShaderChunk.lights_physical_pars_fragment.replace(/#define RE_Direct\s+RE_Direct_Physical/, '') + `
void RE_Direct_E(const in IncidentLight dl,const in vec3 gp,const in vec3 gn,const in vec3 gv,const in vec3 gc,const in PhysicalMaterial m,inout ReflectedLight r){
 RE_Direct_Physical(dl,gp,gn,gv,gc,m,r);
 if(eTr>0.){float nl=dot(gn,dl.direction);vec3 t=vL>14.5?vec3(1.25,.55,.38):vec3(1.02,1.16,.62);float w=clamp((nl+.45)/1.45,0.,1.)-clamp(nl,0.,1.);float b=vL>14.5?0.:clamp(-nl,0.,1.)*.55+pow(clamp(dot(gv,-dl.direction),0.,1.),3.)*.9;
 r.directDiffuse+=dl.color*t*m.diffuseColor*(w+b)*eTr*RECIPROCAL_PI;}
}
#define RE_Direct RE_Direct_E
`;
const patch = (s, albedo, nrm = true) => {
  Object.assign(s.uniforms, { tArr: U.tArr, uMoss: U.uMoss, uMoss2: U.uMoss2, uWet: U.uWet, uClip: U.uClip, uTime: U.uTime });
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VP).replace('#include <project_vertex>', '#include <project_vertex>\n' + VM);
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + FP).replace('#include <lights_physical_pars_fragment>', LIGHT)
    .replace('#include <color_fragment>', 'if(vWP.y<uClip)discard;eG=vec3(0.);eBump=0.;eTr=0.;eAO=1.;eR=.8;eMt=0.;\n#include <color_fragment>\n' + albedo)
    .replace('#include <metalnessmap_fragment>', 'roughnessFactor=eR;float metalnessFactor=eMt;')
    .replace('#include <normal_fragment_maps>', nrm ? 'normal=ePert(normal,-vViewPosition,vec2(dot(eG,dFdx(vT)),dot(eG,dFdy(vT))),faceDirection);' : '')
    .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=vColor.rgb*vX.z;')
    .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=eAO;reflectedLight.indirectSpecular*=eAO*eAO;');
  if (!nrm) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);');
};
const SURF = `{float k=TL[int(vL+.5)]*vX.w;vec3 tn=normalize(vTN+1e-4),wn=normalize(vWN+1e-4);vec3 g;vec2 h=tri(vL,vT*k,tn,g);
 vec3 c=diffuseColor.rgb;float cav=mix(1.,smoothstep(0.,.75,h.x)*.75+.35,min(1.,vM.y));
 c*=mix(1.,h.y*2.,min(1.,vM.y)*.9)*mix(1.,cav,.7);float nz=texture(tArr,vec3(vWP.xz*.21+vWP.y*.13,0.)).z;c*=.8+nz*.4;
 eR=clamp(vM.z+(.5-h.x)*.22*min(1.,vM.y),.06,1.);eMt=vM.w;eG=g*vM.y;eTr=vX.y;eAO=mix(1.,cav,.6);
 if(vX.x>0.){vec3 mg;float mk=1.5;vec2 mh=tri(8.,vWP*mk,wn,mg);float n1=texture(tArr,vec3(vWP.xz*.34+vWP.y*.27,0.)).z;
  float n2=texture(tArr,vec3(vWP.zx*.9+vWP.y*.6,0.)).z;float m=smoothstep(.44,.62,vX.x*(.62+.34*wn.y)+(n1-.5)*1.3+(n2-.5)*.75+(1.-h.x)*.2-.125);m*=smoothstep(-.75,-.1,wn.y);
  vec3 mc=mix(uMoss2,uMoss,clamp(mh.y*1.7-.1,0.,1.))*(.72+n1*.62);c=mix(c*(1.-.35*smoothstep(0.,.5,m)*(1.-m)),mc,m);eR=mix(eR,.95,m);eMt*=1.-m;eTr=max(eTr,m*.25);
  eG=mix(eG,vec3(0.),m);eMoss=m;eMG=mg*m;}
 float wet=uWet*smoothstep(.2,.9,wn.y)*(1.-eMoss);c*=1.-.28*wet;eR=mix(eR,eR*.52,wet);
 if(vL>14.5)eAO=1.;
 diffuseColor.rgb=mix(c,vec3(0.),step(.5,vX.z));}`;
const std = (o, fn, key) => { const m = new THREE.MeshStandardMaterial({ vertexColors: true, ...o }); m.onBeforeCompile = fn; m.customProgramCacheKey = () => key; return m; };
export const surface = (o = {}) => std(o, (s) => { patch(s, SURF); s.fragmentShader = s.fragmentShader.replace('vec3 eG;', 'vec3 eG,eMG;float eMoss;').replace('eG=vec3(0.);eBump', 'eMG=vec3(0.);eMoss=0.;eG=vec3(0.);eBump').replace('vec2(dot(eG,dFdx(vT)),dot(eG,dFdy(vT)))', 'vec2(dot(eG,dFdx(vT))+dot(eMG,dFdx(vWP)),dot(eG,dFdy(vT))+dot(eMG,dFdy(vWP)))'); }, 'surf');
// Листва, трава, хвоя: нормали объёма, без переворота, со светом насквозь.
export const foliage = (o = {}) => std({ side: THREE.DoubleSide, ...o }, (s) => patch(s, `eR=vM.z;eTr=vX.y;float nz=texture(tArr,vec3(vWP.xz*.12,0.)).z;diffuseColor.rgb*=.68+nz*.64;eAO=vX.w;
`, false), 'fol' + (o.map ? 'm' : ''));
// Земля: трава, тропа, берег смешиваются по высоте рельефа. aM: тропа, берег, сырость, вариация
export const groundMat = () => std({}, (s) => patch(s, `{vec3 n=normalize(vWN);vec3 p=vWP;vec4 A=texture(tArr,vec3(p.xz*.9,12.)),A2=texture(tArr,vec3(p.zx*.31+.3,12.)),B=texture(tArr,vec3(p.xz*.62,9.)),B2=texture(tArr,vec3(p.xz*1.9+.4,9.)),D=texture(tArr,vec3(p.xz*.8+.2,8.));float n0=texture(tArr,vec3(p.xz*.13,0.)).z,n1=texture(tArr,vec3(p.xz*.05+.3,0.)).z;
 float hp=vM.x,hb=vM.y;float wp=smoothstep(.36,.64,hp+(B.z-A.z)*.5+(n0-.5)*.35);float wb=smoothstep(.36,.64,hb+(B.z-.5)*.6);
 float ms=smoothstep(.48,.62,n0*.8+D.z*.28+vX.x*.4)*(1.-wp)*(1.-wb);
 vec3 gr=vColor.rgb*(.35+A.w*1.1+A2.w*.35);vec3 lt=vec3(.105,.062,.028)*(.4+A.w*1.6);gr=mix(gr,lt,smoothstep(.55,.72,n1*.5+A2.z*.55)*.6);
 vec3 mo=mix(uMoss2,uMoss,clamp(D.w*1.7,0.,1.))*.9;gr=mix(gr,mo,ms);
 vec3 di=mix(vec3(.105,.062,.036),vec3(.235,.165,.105),clamp(B.w*1.25-.1+(n0-.5)*.5,0.,1.))*(.55+B2.w*.8);
 vec3 bk=mix(vec3(.05,.04,.03),vec3(.15,.125,.095),B.w)*(.6+B2.w*.7);
 vec3 c=mix(gr,di,wp);c=mix(c,bk,wb);
 vec2 ga=(A.xy-.5019)*4.*.6+(A2.xy-.5019).yx*1.4,gb=(B.xy-.5019)*4.+(B2.xy-.5019)*2.4,gd=(D.xy-.5019)*3.;ga=mix(ga,gd,ms);vec2 g=mix(ga,gb,max(wp,wb));
 float pud=vM.z*smoothstep(.62,.45,B.z*.6+n0*.55)*max(wp,wb);float wet=clamp(uWet*.75*wp+wb*.85+pud,0.,1.);
 g*=1.-pud*.9;c*=1.-.42*wet;eR=mix(mix(.95,.86,wp),.34,wet*(.35+.65*(1.-B.z)));eR=mix(eR,.07,pud);eAO=mix(.62+.5*mix(A.z,B.z,wp),1.,pud);eTr=(1.-wp)*(1.-wb)*.18;
 eG=vec3(g.x,0.,g.y);diffuseColor.rgb=c;}`), 'ground');
// Вода: рябь, отражение леса и огней, цвет по глубине, пена у берега. aM: глубина, пена, течение u, v
export const waterMat = () => { const m = std({ transparent: true, depthWrite: true }, (s) => {
  patch(s, `float fo=0.;{vec2 p=vWP.xz;vec2 f=vec2(vM.z,vM.w);vec4 a=texture(tArr,vec3(f*vec2(.16,.42)-vec2(uTime*.06,0.),0.)),b=texture(tArr,vec3(f*vec2(.4,.85)+vec2(.3-uTime*.1,.1),0.)),q=texture(tArr,vec3(p*1.1+.4,0.));
   vec2 g=((a.xy-.5019)*4.*2.6+(b.xy-.5019)*4.*1.8+(q.xy-.5019)*4.*.7);eG=vec3(g.x,0.,g.y);
   float d=max(vM.x,0.);vec3 cd=mix(uShal,uDeep,1.-exp(-d*3.2));
   float lace=texture(tArr,vec3(p*.95+g*.03,8.)).z,ln=texture(tArr,vec3(f*vec2(.35,1.4)-vec2(uTime*.1,0.),8.)).z;float edge=smoothstep(.16,.0,d);
   fo=clamp(vM.y,0.,1.);fo=smoothstep(.70,.95,fo*.72+lace*.45+(ln-.5)*.6-.04)*.8+smoothstep(.05,.01,d+(lace-.5)*.07)*.45;fo=clamp(fo,0.,1.)*.75;
   diffuseColor.rgb=mix(cd,vec3(.72,.80,.82),fo);diffuseColor.a=mix(clamp(1.-exp(-d*5.5),0.,.96)*.9+.06,.95,fo);eR=mix(.16,.75,fo);eMt=0.;}`);
  Object.assign(s.uniforms, { tRefl: U.tRefl, mRefl: U.mRefl, uDeep: U.uDeep, uShal: U.uShal, uSky: U.uSky, uRefl: U.uRefl });
  s.fragmentShader = s.fragmentShader.replace('vec3 eG;', 'vec3 eG;uniform float uTime,uRefl;uniform vec3 uDeep,uShal,uSky;uniform sampler2D tRefl;uniform mat4 mRefl;')
    .replace('vec2(dot(eG,dFdx(vT)),dot(eG,dFdy(vT)))', 'vec2(dot(eG,dFdx(vWP)),dot(eG,dFdy(vWP)))*.55')
    .replace('#include <opaque_fragment>', `{vec3 v=normalize(vViewPosition);float fr=.02+.98*pow(1.-clamp(dot(v,normal),0.,1.),4.);vec4 r=mRefl*vec4(vWP,1.);vec2 uvr=r.xy/r.w+eG.xz*vec2(.022,.03);vec3 rf=texture2D(tRefl,uvr).rgb;float k=clamp(fr*2.2+.10,0.,1.)*(1.-fo)*uRefl;outgoingLight=mix(outgoingLight,rf,k);diffuseColor.a=max(diffuseColor.a,k);}
#include <opaque_fragment>`);
  }, 'water'); return m; };
