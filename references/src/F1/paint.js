// Роспись: две бесшовные процедурные текстуры мазков + материал, который красит по локальным координатам и запечённым маскам.
import * as THREE from 'three';
const NOISE = `
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec2 h2(vec2 p){return vec2(h1(p+.17),h1(p.yx+7.31));}
float vn(vec2 p,vec2 per){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 #define W(o) h1(mod(i+o,per))
 return mix(mix(W(vec2(0,0)),W(vec2(1,0)),f.x),mix(W(vec2(0,1)),W(vec2(1,1)),f.x),f.y);}
float fb(vec2 p,vec2 per){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*vn(p,per);p*=2.;per*=2.;a*=.5;}return s;}`;
export function makeTextures(renderer, size = 2048) {
  const make = (body) => {
    const rt = new THREE.WebGLRenderTarget(size, size, { type: THREE.UnsignedByteType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, depthBuffer: false, anisotropy: 8 });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 u;' + NOISE + body })); m.frustumCulled = false; const s = new THREE.Scene(); s.add(m);
    renderer.setRenderTarget(rt); renderer.render(s, new THREE.Camera()); renderer.setRenderTarget(null); return rt.texture;
  };
  // A: r тон мазка, g рельеф щетины, b трещины, a сколы
  const A = make(`
  vec2 dab(vec2 p,vec2 per,float asp){ // перекрывающиеся мазки кистью
    vec2 i=floor(p);float best=-1.,val=.5,hh=0.;
    for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){vec2 c=mod(i+vec2(x,y),per),r=h2(c),q=p-(i+vec2(x,y)+r);float pr=h1(c+3.7),an=(h1(c+9.1)-.5)*1.5;q=mat2(cos(an),-sin(an),sin(an),cos(an))*q;
      float br=(vn(vec2(q.x*2.,q.y*16.)+c*7.,vec2(4096.))-.5);float d=max(abs(q.x)/(1.15*asp)+br*.35,abs(q.y)/.52+br*.12);
      if(d<1.&&pr>best){best=pr;val=h1(c+5.3);hh=(1.-smoothstep(.55,1.,abs(q.y)/.52))*.55+br*.9+.25;}}
    return vec2(val,hh);}
  vec2 vor(vec2 p,vec2 per){vec2 i=floor(p),f=fract(p),mr,mg;float md=8.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),r=g+h2(mod(i+g,per))-f;float d=dot(r,r);if(d<md){md=d;mr=r;mg=g;}}
    float e=8.;for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){vec2 g=mg+vec2(x,y),r=g+h2(mod(i+g,per))-f;if(dot(mr-r,mr-r)>1e-4)e=min(e,dot(.5*(mr+r),normalize(r-mr)));}return vec2(e,h1(mod(i+mg,per)+2.2));}
  void main(){
    vec2 w=vec2(fb(u*6.,vec2(6.)),fb(u*6.+vec2(0,.5),vec2(6.)))-.5;
    vec2 d=dab(u*12.,vec2(12.),1.25),d2=dab(u*vec2(7.,8.)+.0,vec2(7.,8.),1.2);
    float tone=mix(d.x,d2.x,.45);
    vec2 v=vor(u*5.+w*1.3+fb(u*40.,vec2(40.))*.12,vec2(5.));float cr=v.x; float mask=smoothstep(.42,.62,fb(u*4.+.3,vec2(4.)));
    float crack=(1.-smoothstep(.0,.035,cr))*mask;
    vec2 pv=vor(u*18.+w*.8,vec2(18.));float pit=smoothstep(.12,.3,pv.x)*step(.9,pv.y);
    gl_FragColor=vec4(tone,clamp(mix(d.y,d2.y,.3),0.,1.),crack,pit);}`);
  // B: r крупный шум, g царапины, b подушки мха, a волокно (вдоль v)
  const B = make(`
  void main(){
    float f=fb(u*8.,vec2(8.));float sc=0.;for(int k=0;k<3;k++){float n=float(k)*4.+10.;vec2 p=u*n,i=floor(p);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 c=mod(i+vec2(x,y),vec2(n))+float(k)*31.,q=p-(i+vec2(x,y)+h2(c));float a=h1(c+1.)*6.283;q=mat2(cos(a),-sin(a),sin(a),cos(a))*q;float l=.25+.7*h1(c+2.);if(h1(c+3.)>.45)sc=max(sc,(1.-smoothstep(.0,.045,abs(q.y+q.x*q.x*.2)))*(1.-smoothstep(l*.6,l,abs(q.x)))*(.4+.6*h1(c+4.)));}}
    float mo=0.;for(int k=0;k<2;k++){float n=k==0?16.:34.;vec2 p=u*n+.3*float(k),i=floor(p),fr=fract(p);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),c=mod(i+g,vec2(n));vec2 r=g+h2(c+float(k)*9.)-fr;mo=max(mo,(1.-dot(r,r)*1.5)*(.55+.45*h1(c+4.))*(k==0?1.:.75));}}
    float g=fb(vec2(u.x*26.+fb(u*3.,vec2(3.))*2.2-1.1,u.y*3.),vec2(26.,3.));float g2=vn(vec2(u.x*64.+fb(u*3.,vec2(3.))*5.,u.y*4.),vec2(64.,4.));
    gl_FragColor=vec4(f,sc,clamp(mo,0.,1.),clamp(g*.72+g2*.32,0.,1.));}`);
  return { A, B };
}
const VPARS = `attribute vec4 aBake;attribute vec3 aUvw;varying vec4 vBake;varying vec3 vUvw;varying vec3 vWp;`;
const FPARS = `varying vec4 vBake;varying vec3 vUvw;varying vec3 vWp;uniform sampler2D tA,tB;uniform float uRim,uLit,uSeedless;uniform vec3 uRimC;
float gBump=0.;float gMet=0.;float gRgh=.85;vec3 gEmi=vec3(0.);float gSss=0.;uniform float uFill;
vec4 TA(vec2 p){return texture2D(tA,p);}vec4 TB(vec2 p){return texture2D(tB,p);}
float ln(float d,float w,float a){return 1.-smoothstep(w-a,w+a,abs(d));}
vec3 lum(vec3 c,float k){return c*k;}
vec3 hsh(vec3 c,vec3 t,float k){return mix(c,c*t,k);}
void paintIt(inout vec3 c,vec3 wN,float dist){
  int id=int(vBake.w+.5);float ao=vBake.x,ed=vBake.y,cv=vBake.z;vec3 p=vUvw;
  vec3 gn=abs(normalize(cross(dFdx(p),dFdy(p))+1e-9));vec2 q=gn.y>gn.x&&gn.y>gn.z?p.xz:gn.x>gn.z?p.zy:p.xy;
  float up=wN.y;vec3 base=c;float px=length(fwidth(q))+1e-5;
  #define FADE(s) (1.-smoothstep(.25,.7,px*(s)))
  if(id==0){ // камень
    vec4 a=TA(q*.42+.13),b=TA(q.yx*.95+.4),n=TB(q*.5);
    float t=mix(mix(a.r,b.r,.45),n.r*.6+TB(q*1.3+.7).r*.4,.45);c*=mix(.68,1.28,t);c=mix(c,c*vec3(1.16,1.,.82),smoothstep(.5,.75,n.r)*.8);c=mix(c,c*vec3(.82,.93,1.16),smoothstep(.48,.3,n.r)*.7);
    float ck=max(a.b*.0,TA(q*.62+.21).b),ck2=TA(q*.62+.21+vec2(.004,.006)).b;c*=1.-.72*ck;c+=base*.5*clamp(ck2-ck,0.,1.);
    float pt=TA(q*.8+.6).a,pt2=TA(q*.8+.6+vec2(-.003,.005)).a;c*=1.-.4*pt;c+=base*.45*clamp(pt2-pt,0.,1.);
    float w=smoothstep(.3,.62,ed+(a.r-.5)*.3+(n.r-.5)*.7);c=mix(c,base*1.75+vec3(.05,.045,.035),w*.8);
    c*=mix(vec3(.34,.3,.42),vec3(1.),smoothstep(.12,.85,ao+(b.r-.5)*.15));
    float bs=mix(.25,1.,smoothstep(.0012,.004,px));gBump=b.g*.0007*bs-ck*.014-pt*.007+a.r*.0014+n.r*.009+TB(q*1.9+.3).r*.0035;gRgh=.86-.12*w;
    vec4 mo=TB(vWp.xz*.9),mh=TB(vWp.xz*.23+vWp.y*.1);float m=smoothstep(.62,.74,up*.5+(mh.r-.5)*1.5+(b.r-.5)*.22+(1.-ao)*.42+cv*.2+.06)*smoothstep(-.35,.3,up);
    vec3 mg=mix(vec3(.045,.12,.035),vec3(.27,.4,.09),smoothstep(.25,.85,mo.b*.2+b.r*.55+n.r*.35));c=mix(c,mg*(.45+.6*ao),m);gBump=mix(gBump,mo.b*.01+b.r*.006,m);gRgh=mix(gRgh,.97,m);
  }else if(id==1){ // дерево: волокно вдоль Y
    vec2 o=vec2(.31+floor(p.y*.0),.23);float an=TB(vec2(p.x*.5+p.z*.3,p.y*.35)).r;
    vec2 g2=gn.y>max(gn.x,gn.z)?vec2(length(p.xz-vec2(.013,.02))*2.2,.3):gn.x>gn.z?p.zy:p.xy;
    float gr=TB(vec2(g2.x*1.25,g2.y*.42)).a;float ring=fract(length(vec2(q.x*1.+.33+(an-.5)*.35,.12))*11.+gr*.9);
    float line=smoothstep(.0,.2,ring)*(1.-smoothstep(.82,1.,ring));vec4 a=TA(vec2(q.x*1.1,q.y*.28)+.2);
    c*=mix(.55,1.38,smoothstep(.3,.72,gr));c=mix(c,c*vec3(1.2,1.02,.75),a.r*.55);c*=mix(.62,1.05,line);
    float crk=smoothstep(.66,.74,TB(vec2(g2.x*2.1+.4,g2.y*.3+.2)).a);c*=1.-.6*crk*FADE(9.);
    float w=smoothstep(.28,.6,ed+(gr-.5)*.9);c=mix(c,base*2.1+vec3(.05,.035,.02),w*.72);c*=mix(vec3(.3,.23,.32),vec3(1.),smoothstep(.12,.85,ao));
    gBump=gr*.008+line*.004-crk*.012;gRgh=.78-.1*w;
    float m=smoothstep(.86,1.02,up*.5+TB(vWp.xz*.35).r*.8+(1.-ao)*.25);vec4 mo=TB(vWp.xz*1.1);c=mix(c,mix(vec3(.05,.13,.035),vec3(.24,.36,.08),mo.b)*(.5+.5*ao),m*.75*uSeedless);
  }else if(id==2){ // ткань: y и z = расстояния до кромок
    q=p.xy;px=length(fwidth(q))+1e-5;
    vec4 a=TA(q*.62+.1),n=TB(q*.8);c*=mix(.72,1.24,a.r*.75+n.r*.25);c=mix(c,c*vec3(1.12,.92,.84),n.r);
    vec2 wv=q*vec2(235.,235.);float we=sin(wv.x)*sin(wv.y)*.5+.5,tw=sin((q.x+q.y)*150.)*.5+.5;c*=1.+(we-.5)*.2*FADE(75.);
    float d=min(p.y,p.z);bool hem=d<.42;if(hem){float aa=px*1.2;float st=ln(d-.03,.0045,aa)*smoothstep(.25,.4,abs(fract((p.z<p.y?p.y:p.x)*17.)-.5));c=mix(c,vec3(.82,.6,.27),st);
      float bd=ln(d-.088,.029,aa);vec2 e=vec2(fract((p.z<p.y?p.y:p.x)*9.)-.5,(d-.088)*9.);float dm=abs(e.x)+abs(e.y);vec3 bc=mix(vec3(.72,.44,.12),vec3(.2,.045,.06),smoothstep(.17,.17+aa*9.,dm)*(1.-smoothstep(.27,.27+aa*9.,dm)));c=mix(c,bc*mix(.8,1.2,a.r),bd*step(.055,d));}
    float w=smoothstep(.3,.75,ed+(a.g-.4)*.5);c=mix(c,base*1.6+vec3(.05,.03,.02),w*.62);c*=mix(vec3(.3,.17,.33),vec3(1.),smoothstep(.1,.9,ao-cv*.18));gBump=we*.0007*FADE(75.)+a.g*.0006;gRgh=.94;gSss=.12;
  }else if(id==3){ // кожа
    vec4 a=TA(q*1.0+.3),n=TB(q*1.4);c*=mix(.66,1.3,a.r*.6+n.r*.4);c=mix(c,c*vec3(1.22,.95,.7),n.r*.8);float s=TB(q*1.1+.2).g*smoothstep(.5,.62,TB(q*.7+.6).r);c+=base*s*.6;
    float w=smoothstep(.25,.6,ed+(n.r-.5)*.7);c=mix(c,base*2.2+vec3(.06,.035,.015),w*.72);c*=mix(vec3(.26,.17,.26),vec3(1.),smoothstep(.12,.85,ao));gBump=n.r*.005-s*.0015+a.g*.0008;gRgh=.56+.2*a.r-.1*w;
  }else if(id==4){ // металл
    vec4 a=TA(q*1.1+.5),n=TB(q*1.1);float s=TB(q*.9).g*smoothstep(.46,.6,TB(q*.6+.3).r);c*=mix(.62,1.16,a.r*.65+n.r*.35);
    float gr=smoothstep(.85,.25,ao+(n.r-.5)*.5);vec3 rust=base.b>base.r?vec3(.2,.085,.045):vec3(.07,.13,.1);c=mix(c,rust,gr*.8);c=mix(c,base*1.5+.1,s*.5);
    float w=smoothstep(.22,.55,ed+(n.r-.5)*.6);c=mix(c,base*1.6+.22,w*.9);gMet=mix(.92,.25,gr);gRgh=clamp(mix(.36,.62,a.r)+gr*.35-w*.16-s*.08,.18,1.);gBump=a.g*.0006-s*.0012+n.r*.003;c*=mix(.35,1.,smoothstep(.05,.8,ao));
  }else if(id==5){ // лицо: p в координатах головы
    vec4 a=TA(p.xy*1.7+.37),n=TB(p.xy*1.1);float x=abs(p.x);c*=mix(.9,1.09,a.r);
    float bl=exp(-dot(vec2(x-.112,p.y+.066)/vec2(.05,.036),vec2(x-.112,p.y+.066)/vec2(.05,.036)))*step(0.,p.z);c=mix(c,vec3(.86,.25,.17),bl*.42*mix(.7,1.15,a.r));
    float nt=exp(-dot((p-vec3(0.,-.055,.262))/.036,(p-vec3(0.,-.055,.262))/.036));c=mix(c,vec3(.88,.3,.2),nt*.42);
    float sk=exp(-dot(vec2(x-.088,p.y-.004)/vec2(.062,.046),vec2(x-.088,p.y-.004)/vec2(.062,.046)));c=mix(c,c*vec3(.8,.58,.56),sk*.45);
    float fr=smoothstep(.62,.7,TA(p.xy*5.5+.1).a)*exp(-dot(vec2(x-.07,p.y+.04)/vec2(.07,.024),vec2(x-.07,p.y+.04)/vec2(.07,.024)));c=mix(c,vec3(.42,.14,.07),fr*.55);
    float lp=smoothstep(1.,.75,length(vec2(x/.05,(p.y+.14)/.02)))*step(.12,p.z);c=mix(c,vec3(.74,.25,.19),lp*.55);float ml=(1.-smoothstep(.0022,.0052,abs(p.y+.138+x*x*.0)))*smoothstep(.066,.05,x)*step(.1,p.z);c=mix(c,vec3(.2,.045,.045),ml*.9);c=mix(c,vec3(.98,.55,.45),exp(-dot(vec2(x/.02,(p.y+.152)/.0045),vec2(x/.02,(p.y+.152)/.0045)))*step(.1,p.z)*.45);
    c=mix(c,c*vec3(.86,.62,.55),smoothstep(-.17,-.26,p.y)*.6);
    float w=smoothstep(.35,.9,ed);c=mix(c,c*1.18+vec3(.04,.025,.01),w*.55);c*=mix(vec3(.52,.27,.25),vec3(1.),smoothstep(.05,.7,ao-cv*.05));gRgh=.55;gSss=.5;gBump=a.g*.0003;
  }else if(id==6){ // хвоя и листья: v вдоль ветки, 0 у ствола
    vec4 a=TA(q*vec2(.9,.5)+.2);float st=TB(vec2(p.x*1.6,p.y*.55)+.1).a;c*=mix(.5,1.42,smoothstep(.28,.72,st)*.65+a.r*.35);float w=smoothstep(.2,.6,ed+(st-.5)*.8);c=mix(c,base*1.9+vec3(.06,.07,.01),w*.6);
    c*=mix(vec3(.2,.27,.34),vec3(1.),smoothstep(.1,.85,ao));gBump=st*.012;gRgh=.86;gSss=.22;
  }else if(id==7){ // шерсть
    vec4 a=TA(vec2(q.x*1.5,q.y*.8)+.2);float st=TB(vec2(q.x*2.2,q.y*.7)+.3).a;c*=mix(.5,1.5,smoothstep(.28,.72,st)*.6+a.r*.4);float w=smoothstep(.16,.6,ed+(st-.5)*.9);c=mix(c,base*2.+vec3(.05,.045,.1),w*.75);
    c*=mix(vec3(.3,.22,.45),vec3(1.),smoothstep(.1,.85,ao));gBump=st*.012;gRgh=.8;
  }else if(id==8){ // рог, коготь, зуб: v вдоль
    vec4 a=TA(q*1.2+.2);float st=TB(vec2(q.x*1.8,q.y*.5)).a;float rg=sin(p.y*95.+st*3.)*.5+.5;c*=mix(.66,1.18,st)*mix(.72,1.06,smoothstep(.05,.4,rg));c*=mix(.9,1.1,a.r);float w=smoothstep(.3,.7,ed);c=mix(c,base*1.4+.06,w*.6);c*=mix(vec3(.35,.24,.3),vec3(1.),smoothstep(.1,.85,ao));gBump=rg*.004+st*.004;gRgh=.5;
  }else if(id==9){ // мох
    vec4 mo=TB(q*1.4),a=TA(q*1.1);float mt=mo.b*.16+a.r*.5+mo.r*.42;c*=mix(.45,1.45,smoothstep(.25,.85,mt));c=mix(c,vec3(.42,.5,.12),smoothstep(.72,.95,mt)*.3+smoothstep(.3,.7,ed)*.3);c*=mix(vec3(.25,.3,.35),vec3(1.),smoothstep(.1,.85,ao));gBump=mo.b*.006+a.r*.01;gRgh=.97;gSss=.12;
  }else if(id==10){ // волосы
    float st=TB(vec2(q.x*2.6+q.y*.6,q.y*.5)+.3).a;c*=mix(.5,1.6,smoothstep(.3,.7,st));float w=smoothstep(.2,.6,ed+(st-.5)*.6);c=mix(c,vec3(.52,.24,.1),w*.62);c*=mix(vec3(.3,.18,.25),vec3(1.),smoothstep(.1,.85,ao));gBump=st*.006;gRgh=.55;
  }else if(id==11){ // глаз: z вдоль взгляда
    float r=length(p.xy);float aa=fwidth(r)*1.2;c=mix(vec3(.88,.83,.78),vec3(.7,.5,.47),smoothstep(.55,1.,r));vec3 ir=mix(vec3(.5,.29,.07),vec3(.06,.24,.27),smoothstep(.12,.5,r+sin(atan(p.y,p.x)*14.)*.03));ir*=mix(1.35,.55,smoothstep(-.4,.45,p.y));
    c=mix(ir,c,smoothstep(.62-aa,.62+aa,r));c=mix(c,vec3(.03,.02,.03),(smoothstep(.5,.6,r)-smoothstep(.62,.62+aa*2.,r))*.92);c=mix(vec3(.012,.01,.015),c,smoothstep(.3-aa,.3+aa,r));c*=mix(.42,1.,smoothstep(.62,.1,p.y));c*=mix(.45,1.,smoothstep(.0,.7,ao));
    float hl=1.-smoothstep(.13-aa,.13+aa,length(p.xy-vec2(-.2,.24)));hl=max(hl,.55*(1.-smoothstep(.065-aa,.065+aa,length(p.xy-vec2(.2,-.22)))));c=mix(c,vec3(1.),hl);gEmi=vec3(1.,.93,.82)*hl*.55;gRgh=.12;
  }else if(id==13){vec4 a=TA(q*1.2);c*=mix(.6,1.3,a.r);c=mix(c,base*1.6+.2,smoothstep(.3,.6,ed));gRgh=.2;}
  else if(id==14){ // шляпка гриба: p в локальных координатах
    vec4 a=TA(q*1.3),n=TB(q*.9);float h=clamp((p.y-.33)/.26,0.,1.);vec3 hi=mix(vec3(.05,.62,.72),vec3(.66,.1,.045),uLit),lo=mix(vec3(.02,.16,.38),vec3(.26,.025,.03),uLit);c=mix(lo,hi,smoothstep(.0,.8,h+(a.r-.5)*.35));c*=mix(.75,1.2,a.r);float w=smoothstep(.3,.7,ed+(n.r-.5)*.5);c=mix(c,hi*1.35+.08,w*.6);if(p.y<.34)c=mix(c,vec3(.75,.68,.55),.7);c*=mix(.4,1.,smoothstep(.1,.8,ao));gEmi=hi*mix(.3,.0,uLit)*(.35+h);gRgh=.45;gBump=a.r*.003;
  }else{vec4 a=TA(q*1.1);c*=mix(.82,1.12,a.r);c*=mix(.35,1.,smoothstep(.1,.85,ao));gRgh=.7;}
}`;
export function patch(m, T, o = {}) {
  m.userData.u = { tA: { value: T.A }, tB: { value: T.B }, uRim: { value: o.rim ?? 0 }, uLit: { value: o.lit ?? 0 }, uRimC: { value: new THREE.Color(o.rimC || '#ffffff') }, uSeedless: { value: o.moss ?? 1 } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, m.userData.u, o.uniforms || {});
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VPARS + (o.vpars || '')).replace('#include <project_vertex>', `#include <project_vertex>
      vBake=aBake;vUvw=aUvw;{vec4 w=vec4(transformed,1.);
      #ifdef USE_INSTANCING
      w=instanceMatrix*w;
      #endif
      vWp=(modelMatrix*w).xyz;}` + (o.vert || ''));
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + FPARS + (o.fpars || ''))
      .replace('#include <color_fragment>', `#include <color_fragment>
      vec3 vNs=dot(vNormal,vNormal)>1e-6?normalize(vNormal):vec3(0.,0.,1.);vec3 wNg=normalize((vec4(vNs,0.)*viewMatrix).xyz);${o.frag || 'paintIt(diffuseColor.rgb,wNg,length(vViewPosition));'}`)
      .replace('#include <normal_fragment_begin>', o.flat2 ? '#include <normal_fragment_begin>\n normal=normalize(vNormal);' : '#include <normal_fragment_begin>\n' + (o.nrm || '')).replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gRgh;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=gMet;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      if(!(dot(normal,normal)>.2))normal=normalize(vViewPosition);
      {vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);float bx=dFdx(gBump),by=dFdy(gBump);{float sl=length(vec2(bx,by))/(length(dx)+length(dy)+1e-7);float kk=min(1.,.9/max(sl,1e-4))*(1.-smoothstep(1.6,3.,sl));bx*=kk;by*=kk;}vec3 r1=cross(dy,normal),r2=cross(normal,dx);float dt=dot(dx,r1);dt*=faceDirection;vec3 gr=sign(dt)*(bx*r1+by*r2);normal=normalize(max(abs(dt),1e-9)*normal-clamp(gr,-abs(dt)*.9,abs(dt)*.9)*${(o.bump ?? 1).toFixed(2)});}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance+=gEmi;`)
      .replace('#include <opaque_fragment>', `{vec3 vd=normalize(vViewPosition);float fr=pow(1.-clamp(dot(vd,normal),0.,1.),3.);vec3 wn=(vec4(normal,0.)*viewMatrix).xyz;
      outgoingLight+=uRimC*uRim*fr${o.rimK || ''}*smoothstep(-.2,.7,wn.y+.25)*(.25+diffuseColor.rgb)*vBake.x;outgoingLight+=diffuseColor.rgb*vec3(1.,.5,.35)*gSss*.12*reflectedLight.directDiffuse/max(diffuseColor.rgb,vec3(.04));if(!(outgoingLight.r>=0.&&outgoingLight.g>=0.&&outgoingLight.b>=0.))outgoingLight=vec3(0.);outgoingLight=min(outgoingLight,vec3(60.));${o.tail || ''}}
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'p' + (o.key || '') + (o.bump ?? 1) + (o.flat2 ? 'f' : ''); return m;
}
