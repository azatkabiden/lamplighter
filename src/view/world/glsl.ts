// Шейдеры воды и погоды. Цвет всегда уже умножен на прозрачность: слой может и закрывать, и светить.
import { LAYER_GLSL } from '../render/glsl.ts';

const COMMON = LAYER_GLSL + `
uniform float uT,uSpan;uniform vec4 uHero;uniform vec3 uCenter,uDrift;
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
`;
const VS = COMMON + `
uniform mat4 projectionMatrix,viewMatrix;
// близко ли к герою на экране: там частиц меньше, чтобы он читался
float clearing(vec3 v){vec3 h=(viewMatrix*vec4(uHero.xyz,1.)).xyz;return mix(.25,1.,smoothstep(.9,2.8,length(v.xy/v.z-h.xy/h.z)*21.));}
// россыпь в коробке вокруг взгляда: сдвигаем мир, а не точки, поэтому за камерой ничего не ползёт
vec3 spread(vec3 rnd,vec3 box,vec3 drift){vec3 q=fract(rnd+(drift-uCenter)/box);return vec3(uCenter.x+(q.x-.5)*box.x,q.y*box.y,uCenter.z+(q.z-.5)*box.z);}
float rim(vec3 p,vec3 box){vec2 e=abs(p.xz-uCenter.xz)/(box.xz*.5);return (1.-smoothstep(.86,1.,max(e.x,e.y)))*(1.-smoothstep(.88,1.,p.y/box.y));}
vec3 glowAt(vec3 p){vec3 c=lamps(p,normalize(uEye-p));float l=length(uLan.xyz-p);if(l<uLan.w)c+=uLanCol*falloff(max(l,.6),uLan.w);return c;}
`;
const OUT = 'out vec4 o;\n';

// ───────────── Вода и лёд

export const WATER_VS = VS + `
in vec4 aPlace;in vec2 aKind;uniform float uLevel,uSoaked;
out vec3 vWp,vLamp;out vec4 vW;
void main(){
  float y=max(aPlace.w,uLevel);vW=vec4(min(y-aPlace.z,(aKind.y+.35)*.5),aKind.x,aKind.y,min(uSoaked-aPlace.z,(aKind.y+.35)*.5)); // выше берегов вода не расползается: sim затапливает только свои прямоугольники
 
  vWp=vec3(aPlace.x,max(y,aPlace.z+.02),aPlace.y);vLamp=lamps(vWp,vec3(0.,1.,0.));gl_Position=projectionMatrix*viewMatrix*vec4(vWp,1.);}
`;
const MIRROR = `
uniform vec3 uDeep,uShallow,uFoam,uGlint;uniform vec4 uFlow;uniform float uWeed,uMirror,uEnv;uniform samplerCube tEnv;
// отражение огня: насколько луч от воды проходит мимо лампы; по высоте отсвет вытянут рябью
vec3 streak(vec3 p,vec3 R,vec3 at,vec3 c){vec3 L=at-p;vec3 m=L-R*max(dot(L,R),0.);m.y*=.3;m.z*=.6;float s=dot(m,m);return c/(1.+.16*(c.r+c.g+c.b))*(exp(-s*14.)*.75+exp(-s*2.2)*.13);}
vec3 fires(vec3 p,vec3 R){vec3 c=streak(p,R,uLan.xyz,uLanCol*.4)*smoothstep(uLan.w,uLan.w*.4,length(uLan.xyz-p));
  for(int i=0;i<uLamps;i++){vec3 d=uLampPos[i].xyz-p;float w=uLampPos[i].w*1.5;w*=w;float s=dot(d,d);if(s<w)c+=streak(p,R,uLampPos[i].xyz,uLampCol[i].rgb)*(1.-s/w);}return c*uMirror;}
// лунные чешуйки: две бегущие ряби совпали гребнями; дорожка там, где зеркало смотрит на луну
vec3 glints(vec2 p,vec3 R){vec2 q=vec2(p.x*.8,p.y*2.5);float a=texture(tNoise,q*.62+vec2(uT*.021,uT*.013)).r,b=texture(tNoise,q*.53+vec2(-uT*.017,uT*.023)+.43).r,c=texture(tNoise,p*.05+uT*.002).r;
  float road=pow(max(dot(R,normalize(vec3(uSunDir.x*.35,.62,-.78))),0.),14.),k=smoothstep(-.01,.05,min(a,b)-.585+road*.045+(c-.5)*.2);return uGlint*k*k*(.06+road*.42);}
`;
export const WATER_FS = COMMON + MIRROR + `
in vec3 vWp,vLamp;in vec4 vW;` + OUT + `
void main(){
  vec2 p=vWp.xz;float dp=vW.x;
  float damp=smoothstep(0.,.05,vW.w)*(1.-smoothstep(-.02,.02,dp));
  vec2 al=vec2(dot(p,uFlow.xy)-uFlow.w,dot(p,vec2(-uFlow.y,uFlow.x)));
  vec4 a=texture(tNoise,vec2(al.x*.13,al.y*.34)+.2),b=texture(tNoise,vec2(al.x*.19,al.y*.47)+vec2(uT*.004,0.));
  if(dp<-.02){o=vec4(uDeep*.25,1.)*damp*.62*(1.-fogOf(vWp));return;}
  vec3 V=normalize(uEye-vWp),N=normalize(vec3((b.r-.5)*.34,1.,(a.r-.5)*.42)),up=vec3(0.,1.,0.);
  vec3 c=mix(uShallow,uDeep,smoothstep(.03,.5,dp+(a.g-.5)*.12+(b.r-.5)*.2))*mix(.78,1.24,smoothstep(.3,.7,a.r));
  // мазки вдоль течения
  float st=smoothstep(.58,.66,texture(tNoise,vec2(al.y*.5+b.r*.3,al.x*.085)).a)*smoothstep(.1,.3,dp);c=mix(c,mix(uShallow,uFoam,.35),st*.42);
  // пена: кромка дышит, вторая тонкая линия поодаль рвётся
  float lap=sin(uT*.9+b.r*14.)*.012,fo=smoothstep(.07,.035,dp+lap+(b.r-.5)*.1)+smoothstep(.024,.009,abs(dp-.15+lap*2.+(b.r-.5)*.13))*.8*smoothstep(.4,.6,a.r);fo=clamp(fo,0.,1.)*smoothstep(-.01,.012,dp);
  float al2=mix(.8,.97,smoothstep(0.,.35,dp)),shine=1.;
  if(uWeed>0.){vec4 w=texture(tNoise,p*.085+uDrift.xz*.0006),s=texture(tNoise,p*.55);
    float k=smoothstep(.5,.535,w.r+(s.b-.5)*.09+(s.r-.5)*.08+smoothstep(.5,.05,dp)*.05-(1.-uWeed)*.2)*smoothstep(.02,.08,dp);
    c=mix(c,mix(vec3(.028,.07,.018),vec3(.13,.21,.045),smoothstep(.3,.75,s.b+(s.r-.5)*.5))*mix(1.,1.7,uWarm),k*.94);fo*=1.-k*.7;shine=1.-k*.93;}
  if(vW.y>.02){ // лёд: иней по краям, трещины сверху и их тень в толще
    vec4 f=texture(tNoise,p*.09),g=texture(tNoise,p*.31+.5);vec2 in1=p-V.xz*.35;
    float cr=smoothstep(.013,.003,abs(f.r-.5+(g.r-.5)*.05))+smoothstep(.016,.004,abs(g.r-.53))*.55*smoothstep(.45,.6,f.r),lo=smoothstep(.03,.006,abs(texture(tNoise,in1*.09).r-.5+(texture(tNoise,in1*.31+.5).r-.5)*.05));
    float fr=smoothstep(.9,.05,vW.z+(g.r-.5)*1.1)+smoothstep(.55,.68,f.r+(g.b-.5)*.12)*.75;
    vec3 ice=mix(uDeep,uShallow,smoothstep(.35,.7,f.r+(g.g-.5)*.1));ice=mix(ice,uDeep*.5,lo*.45);ice=mix(ice,uFoam,clamp(cr*.75+fr*.85,0.,1.));
    c=mix(c,ice,vW.y);N=normalize(mix(N,vec3((g.r-.5)*.08,1.,(f.r-.5)*.08),vW.y));fo*=1.-vW.y;al2=mix(al2,.985,vW.y);shine*=1.-(.45+clamp(fr,0.,1.)*.5)*vW.y;}
  c=mix(c,uFoam,fo*.72);
  float sh=mix(1.,sunShade(vWp,up,false),uShade);vec3 dir=uSunCol*max(dot(N,uSunDir),0.)*sh,ld=uLan.xyz-vWp;float ll=length(ld);
  if(ll<uLan.w)dir+=uLanCol*falloff(ll,uLan.w)*max(dot(N,ld/ll),0.)*lanShade(-ld,ll,up,false);
  vec3 R=reflect(-V,N),col=c*(ambient(N)+dir+vLamp);
  col+=(fires(vWp,R)+textureLod(tEnv,R,2.5).rgb*uEnv*mix(.4,.9,uWarm)*(.05+.5*pow(1.-max(dot(N,V),0.),5.))+glints(p,reflect(-V,up))*sh)*shine*(1.-fo*.6);
  float A=smoothstep(-.012,.02,dp)*al2,k=fogOf(vWp);
  o=vec4(mix(col,uFogCol,k)*A,A);o+=vec4(uDeep*.25,1.)*damp*(1.-A)*.6;}
`;

/** Плёнка воды на мостовой: лужи между камнями и мокрый блеск. */
export const WET_VS = VS + `
in vec3 position;out vec3 vWp,vLamp;
void main(){vWp=vec3(uCenter.x+position.x*uSpan,.05,uCenter.z+position.z*uSpan);vLamp=vec3(0.);gl_Position=projectionMatrix*viewMatrix*vec4(vWp,1.);}
`;
export const WET_FS = COMMON + MIRROR + `
uniform vec4 uWet;in vec3 vWp;` + OUT + `
void main(){
  vec2 p=vWp.xz;vec4 a=texture(tNoise,p*.062),b=texture(tNoise,p*.24+vec2(uT*.006,uT*.01)*uWet.y);
  float pool=smoothstep(.5,.56,a.r+(b.g-.5)*.02+(uWet.x-1.)*.12),film=.22*uWet.x;
  vec3 V=normalize(uEye-vWp),N=normalize(vec3((b.r-.5)*mix(.5,.1+.22*uWet.y,pool),1.,(a.g-.5+b.r-.5)*mix(.5,.12,pool))),R=reflect(-V,N);
  vec3 sky=textureLod(tEnv,R,mix(4.,1.5,pool)).rgb*uEnv*(.06+.6*pow(1.-max(dot(N,V),0.),4.));
  float edge=smoothstep(.485,.51,a.r)*(1.-smoothstep(.51,.56,a.r));
  vec3 lit=fires(vWp,R)*mix(.4,1.,pool)+sky*mix(.5,1.2,pool)+glints(p,reflect(-V,vec3(0.,1.,0.)))*pool*.55+uFoam*ambient(vec3(0.,1.,0.))*edge*.1;
  float A=mix(film,.72,pool)*uWet.x,k=1.-fogOf(vWp);o=vec4((mix(uDeep,uShallow,.25)*(ambient(N)+.5*uSunCol)*A+lit*uWet.x)*k,A*k);}
`;

// ───────────── Круги на воде и всплески дождя

export const RING_VS = VS + `
in vec3 position;in vec4 iAt;in float iPower;out vec2 vQ;out float vK;out vec3 vLit;out float vP;
void main(){
  float life=.9+iPower*.9,k=(uT-iAt.w)/life;vQ=position.xz*1.15;vK=k;vP=min(iPower,1.);
  if(k<0.||k>=1.){gl_Position=vec4(2.,2.,2.,1.);return;}
  vec3 p=vec3(iAt.x,iAt.y+.018,iAt.z);p.xz+=position.xz*1.15*(.22+iPower*1.1);vLit=ambient(vec3(0.,1.,0.))+uSunCol*.6+glowAt(p)*.7;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}
`;
export const RING_FS = COMMON + `
uniform vec3 uFoam;in vec2 vQ;in float vK;in vec3 vLit;in float vP;` + OUT + `
void main(){
  float r=length(vQ),e=1.-pow(1.-vK,1.8),w=mix(26.,13.,vK)*(1.4-vP*.4);
  float s=exp(-pow((r-e)*w,2.))+.55*exp(-pow((r-e*.62)*w*1.2,2.))+.3*exp(-pow((r-e*.3)*w*1.4,2.));
  float n=texture(tNoise,vQ*.21+vK*.03+vP).r;s*=smoothstep(.3,.5,n)*pow(1.-vK,1.3)*(.45+.4*vP);o=vec4(uFoam*(vLit*1.7+.16),.8)*min(s,1.);}
`;
export const SPLASH_VS = VS + `
in vec3 position;in vec4 iRnd;uniform vec2 uAmount;out vec3 vQ;out float vK,vA;out vec3 vLit;
void main(){
  float n=iRnd.w*7.+uT*(1.7+iRnd.z*.6),k=fract(n);n=floor(n);vec2 h=vec2(hash(iRnd.xy+n*.173),hash(iRnd.yx+n*.311));
  vec3 box=vec3(uSpan*1.6,1.,uSpan*1.3),p=spread(vec3(h.x,0.,h.y),box,vec3(0.));p.y=.06;
  vQ=position;vK=k;vA=step(iRnd.z,uAmount.x)*rim(p,box)*smoothstep(1.1,2.2,length(p.xz-uHero.xz));vLit=(ambient(vec3(0.,1.,0.))+uSunCol*.7+glowAt(p))*uAmount.y;
  float s=.085+.09*iRnd.z;
  if(position.y<.5)p.xz+=position.xz*s*(.4+k*1.3);else{p.xz+=vec2(position.x*s*(.5+k*.8),0.);p.y+=(position.z+1.)*s*.9*sin(min(k*2.2,1.)*3.1416);}
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);if(vA<=0.||(position.y>.5&&k>.45))gl_Position=vec4(2.,2.,2.,1.);}
`;
export const SPLASH_FS = COMMON + `
uniform vec3 uFall;in vec3 vQ;in float vK,vA;in vec3 vLit;` + OUT + `
void main(){float s;
  if(vQ.y<.5){float r=length(vQ.xz);s=exp(-pow((r-.72)*8.,2.))*(1.-vK)*.55;}
  else{vec2 q=vec2(vQ.x,vQ.z*.5+.5);s=(smoothstep(.2,.05,abs(abs(q.x)-q.y*.75))+smoothstep(.12,.03,abs(q.x))*.6)*smoothstep(1.,.5,q.y)*(1.-vK*2.);}
  o=vec4(uFall*vLit,.6)*max(s,0.)*vA;}
`;

// ───────────── Дождь и снег, листья, светлячки

export const FALL_VS = VS + `
in vec3 position;in vec4 iRnd;uniform vec4 uKind;uniform vec3 uFall,uWind;uniform float uDot;out vec2 vQ;out vec4 vC;
// uKind: доля частиц, 1 снег, вытянутость, прозрачность
void main(){
  float snow=uKind.y,v=mix(.88+.24*iRnd.w,.6+.8*iRnd.w,snow);vec3 box=vec3(uSpan*1.55,13.,uSpan*1.25),p=spread(iRnd.xyz,box,uDrift*v);
  float a=uT*(1.+iRnd.x*1.3)+iRnd.z*40.;p.xz+=snow*(1.-min(length(uWind.xz)*.12,.8))*.3*vec2(sin(a),cos(a*.8));
  vec3 vel=uWind*v,ax=normalize(vel),V=uEye-p;float dist=length(V);V/=dist;vec3 sd=normalize(cross(ax,V)),up=normalize(cross(V,sd));
  float pix=dist*uDot,w=mix(.0085,.04+.05*iRnd.x*iRnd.x,snow),wide=max(w,pix),len=mix(.34+.22*iRnd.x,wide*(1.+length(vel)*uKind.z),snow);
  vQ=position.xy;p+=sd*position.x*wide+mix(ax,up*0.+ax,snow)*position.y*len;
  float id=float(gl_InstanceID)/uSpan*uSpan;float A=uKind.w*(w/wide)*rim(p,box);vec3 v3=(viewMatrix*vec4(p,1.)).xyz;A*=clearing(v3)*smoothstep(-.1,.4,p.y);
  vec3 lit=ambient(vec3(0.,1.,0.))*1.5+uSunCol*.9+glowAt(p)*mix(.5,.35,snow);vC=vec4(uFall*lit,1.)*A;vC.a*=mix(.55,.95,snow);
  gl_Position=projectionMatrix*vec4(v3,1.);if(iRnd.w*.999>uKind.x)gl_Position=vec4(2.,2.,2.,1.);}
`.replace('float id=float(gl_InstanceID)/uSpan*uSpan;', '').replace('mix(ax,up*0.+ax,snow)', 'ax').replace(',up=normalize(cross(V,sd))', '');
export const FALL_FS = COMMON + `
uniform vec4 uKind;in vec2 vQ;in vec4 vC;` + OUT + `
void main(){float s=uKind.y>.5?smoothstep(1.,.35,length(vQ)):(1.-vQ.x*vQ.x)*smoothstep(-1.,.7,vQ.y)*smoothstep(1.,.85,vQ.y);o=vC*s;}
`;
export const LEAF_VS = VS + `
in vec3 position;in vec4 iRnd;uniform vec3 uLeafA,uLeafB,uBreeze;uniform vec2 uLeaf;out vec2 vQ;out vec4 vC;
void main(){
  vec3 box=vec3(uSpan*1.5,8.,uSpan*1.2),p=spread(iRnd.xyz,box,uBreeze*(.7+.6*iRnd.w));float a=uT*(.8+iRnd.x)+iRnd.z*50.;p.xz+=vec2(sin(a),cos(a*.7))*.45;p.y+=sin(a*1.9)*.12;
  float b=uT*(1.6+iRnd.y*2.)+iRnd.x*40.,cb=cos(b),sb=sin(b),ca=cos(a*.8),sa=sin(a*.8);vec3 X=vec3(ca,sa*sb*.6,sa*cb),Y=normalize(vec3(-sa*.5,cb*.8,ca*sb+.3)),n=normalize(cross(X,Y));
  float s=(.055+.05*iRnd.y)*uLeaf.y;vQ=position.xy;p+=(X*position.x*.62+Y*position.y)*s;if(n.y<0.)n=-n;
  vec3 v3=(viewMatrix*vec4(p,1.)).xyz;float A=rim(p,box)*clearing(v3)*smoothstep(0.,.3,p.y);
  vC=vec4(mix(uLeafA,uLeafB,step(.5,iRnd.x))*(.7+.6*iRnd.z)*(ambient(n)+uSunCol*(.35+.65*max(dot(n,uSunDir),0.))+glowAt(p)*.7),1.)*A;
  gl_Position=projectionMatrix*vec4(v3,1.);if(iRnd.w*.999>uLeaf.x)gl_Position=vec4(2.,2.,2.,1.);}
`;
export const LEAF_FS = `precision highp float;in vec2 vQ;in vec4 vC;` + OUT + `
void main(){float w=(1.-vQ.y*vQ.y)*(.75+.25*vQ.y),e=abs(vQ.x)-w,a=fwidth(e)+.02;float s=1.-smoothstep(-a,a,e);o=vC*s;o.rgb*=mix(.72,1.1,smoothstep(0.,.12,abs(vQ.x)));}
`;
export const MOTE_VS = VS + `
in vec3 position;in vec4 iRnd;uniform vec3 uMoteA,uMoteB;uniform vec4 uWave;uniform float uMotes,uCrest;out vec2 vQ;out vec3 vC;
void main(){
  vec3 box=vec3(uSpan*1.4,3.4,uSpan*1.15),p=spread(iRnd.xyz,box,vec3(uDrift.x,0.,uDrift.z)*.06*(.5+iRnd.w));p.y+=.35;
  float a=uT*(.25+.3*iRnd.x)+iRnd.w*60.;p+=vec3(sin(a)+.4*sin(a*2.3),.5*sin(a*1.4),cos(a*.9)+.4*cos(a*2.1))*.55;
  float blink=smoothstep(-.35,.6,sin(uT*(.7+iRnd.y)+iRnd.z*50.)),crest=uCrest*exp(-pow((length(p.xz-uWave.xy)-uWave.z)/3.,2.));p.y+=crest*1.2;
  vec3 v3=(viewMatrix*vec4(p,1.)).xyz;float s=(.05+.055*iRnd.x)*(1.+crest);v3.xy+=position.xy*s;vQ=position.xy;
  vC=mix(uMoteA,uMoteB,step(.55,iRnd.y))*(blink+crest*2.)*rim(p,box)*clearing(v3);gl_Position=projectionMatrix*vec4(v3,1.);if(iRnd.w*.999>max(uMotes,crest))gl_Position=vec4(2.,2.,2.,1.);}
`;
export const MOTE_FS = `precision highp float;in vec2 vQ;in vec3 vC;` + OUT + `
void main(){float r=length(vQ);o=vec4(vC*(smoothstep(.42,.12,r)+.35*pow(max(1.-r,0.),2.5)),0.);}
`;

// ───────────── Туман, газ, общий слой света

export const MIST_VS = VS + `
in vec3 position;uniform vec3 uMistCol;uniform vec4 uMist;out vec3 vWp,vC;out float vA;
void main(){
  vWp=vec3(uCenter.x+position.x*uSpan,position.y,uCenter.z+position.z*uSpan*.86);vec2 e=abs(position.xz);
  float d=length(vWp.xz-uHero.xz),far=smoothstep(12.,34.,length(uEye-vWp));
  vA=(1.-smoothstep(.8,1.,max(e.x,e.y)))*mix(.3,.62,far)*mix(.15,1.,smoothstep(2.,uHero.w,d)); // стелется ниже колена: иначе плоскость режет врагов поперёк
  float l=length(uLan.xyz-vWp);vC=uMistCol*(1.+uMist.z)+(lamps(vWp,vec3(0.,1.,0.))+(l<uLan.w?uLanCol*falloff(max(l,1.4),uLan.w):vec3(0.))*.35)*(uMistCol+.1)*1.3;gl_Position=projectionMatrix*viewMatrix*vec4(vWp,1.);}
`;
// uMist: плотность, вытянутость порывом, засвет, слой
export const MIST_FS = COMMON + `
uniform vec4 uMist;uniform vec2 uWay;in vec3 vWp,vC;in float vA;` + OUT + `
void main(){
  vec2 q=vWp.xz-uDrift.xz*.42*(1.+vWp.y*.35)+vWp.y*3.7;q=vec2(dot(q,uWay)*mix(1.,.3,uMist.y),dot(q,vec2(-uWay.y,uWay.x))*mix(1.,1.9,uMist.y));
  float n=texture(tNoise,q*.034).r;
  #if MIST_TAPS>1
  n=n*.62+texture(tNoise,q*.083+vec2(uT*.0021,-uT*.0017)).r*.38;
  #endif
  float a=smoothstep(.5-.2*uMist.x+.1*uMist.y,.76-.12*uMist.x-.07*uMist.y,n)*vA*uMist.x;o=vec4(vC,1.)*a;}
`;
export const GAS_VS = VS + `
in vec3 position;in vec4 iAt;out vec2 vQ;out float vPart;out float vA;out vec3 vLit;
void main(){
  float i=position.z,seed=iAt.w;vPart=i;vQ=position.xy;vA=1.;vec3 p=iAt.xyz;vLit=ambient(vec3(0.,1.,0.))*1.6+uSunCol*.6+min(glowAt(p+vec3(0.,.5,0.)),vec3(2.));vLit=min(vLit,vec3(1.6));
  if(i<.5){p.xz+=position.xy*3.1;p.y+=.05;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);return;}
  float h=hash(vec2(seed,i)),g=hash(vec2(i,seed+3.));bool drop=i>5.5;
  float k=fract(uT*(drop?.45:.11)+h),a=g*6.283+uT*.12;p+=vec3(cos(a)*(drop?1.4:1.3)*g,drop?k*1.3:.25+k*1.1,sin(a)*(drop?1.4:1.3)*g);vA=sin(k*3.1416);
  vec4 v=viewMatrix*vec4(p,1.);v.xy+=position.xy*(drop?.06+.07*g:.85+k*.75);gl_Position=projectionMatrix*v;}
`;
export const GAS_FS = COMMON + `
in vec2 vQ;in float vPart;in float vA;in vec3 vLit;` + OUT + `
void main(){float r=length(vQ);vec3 c=vec3(.42,.62,.08);
  if(vPart<.5){float a=atan(vQ.y,vQ.x),n=texture(tNoise,vQ*.24+vec2(uT*.007,0.)).r,line=smoothstep(.02,.008,abs(r-.94))*(.55+.45*step(.42,fract(a*2.8648+uT*.06)));o=vec4(c*(vLit*.35+.25),.6)*smoothstep(1.,.5,r)*smoothstep(.35,.65,n)*.5+vec4(vec3(.62,.78,.12),.4)*line*.42;return;}
  if(vPart>5.5){o=vec4(c*vLit*1.3+.25,.6)*(smoothstep(.35,.1,abs(r-.7))*.7+smoothstep(.28,.1,length(vQ-vec2(-.3,.35)))) *vA*step(r,1.);return;}
  float n=texture(tNoise,vQ*.16+vPart*.31+uT*.004).r;o=vec4(c*vLit*(.6+n*.7),.85)*smoothstep(1.,.1,r)*smoothstep(.3,.62,n)*vA*.17;} // враг внутри облака должен читаться: границу держат круг и пузырьки
`;
/** Сколько кристаллов бросают радугу одновременно. */
export const PRISMS = 6;
/** Умножает готовый кадр: темнота, волна тепла, сияние, тени облаков. Место на земле берётся из луча взгляда. */
export const TINT_VS = COMMON + `
in vec2 position;uniform mat4 projectionMatrix,viewMatrix;out vec3 vD;
void main(){vD=transpose(mat3(viewMatrix))*vec3(position.x/projectionMatrix[0][0],position.y/projectionMatrix[1][1],-1.);gl_Position=vec4(position,0.,1.);}
`;
export const TINT_FS = COMMON + `
#define PRISMS ${PRISMS}
uniform vec3 uPrism[PRISMS];
uniform vec4 uWave,uTint,uDarkness;uniform vec3 uOuter,uInner,uDark;uniform float uCrest,uFlash;in vec3 vD;` + OUT + `
// uTint: облака, сияние, радуга, сила волны; uDarkness: видно, м, сила
void main(){
  vec2 p=uEye.xz+vD.xz*((uEye.y-.4)/max(-vD.y,.05));vec3 m=vec3(1.+uFlash*vec3(.8,.95,1.25));float n=texture(tNoise,p*.021-uDrift.xz*.0035).r;
  m*=1.-uTint.x*smoothstep(.43,.6,n)*.62;
  if(uTint.w>0.){float d=distance(p,uWave.xy)+(n-.5)*7.,k=1.-smoothstep(uWave.z-uWave.w,uWave.z+uWave.w,d),c=exp(-pow((d-uWave.z)/2.4,2.))*uCrest;c*=.25+.75*smoothstep(1.5,5.,distance(p,uHero.xz));m*=mix(uOuter,uInner,k)*(1.+c*vec3(1.7,1.,.36));}
  if(uTint.y>0.){float w=texture(tNoise,p*.011+vec2(uT*.0016,-uT*.0011)).r,x=p.x*.16+p.y*.05+w*11.+uT*.05,a=pow(.5+.5*sin(x),3.),b=pow(.5+.5*sin(x*.73+2.1),3.);m*=1.+uTint.y*(a*vec3(-.18,.85,.32)+b*vec3(.8,-.12,.52));}
  // радуга: от кристаллов расходятся лучи, цвет меняется с расстоянием
  if(uTint.z>0.)for(int i=0;i<PRISMS;i++){vec2 d=p-uPrism[i].xy;float r=length(d)/max(uPrism[i].z,.01);if(r>1.1)continue;
    float w=textureLod(tNoise,normalize(d+1e-4)*.07+uPrism[i].xy*.17+uT*.0012,0.).r,s=smoothstep(.5,.62,w)*smoothstep(.1,.35,r)*(1.-smoothstep(.6,1.1,r));
    m*=1.+uTint.z*s*(1.7*(.5+.5*cos(6.2832*(r*1.4-.1+vec3(0.,.33,.67))))-.15);}
  if(uDarkness.y>0.){float k=smoothstep(uDarkness.x*.6,uDarkness.x*1.12,distance(p,uHero.xz)+(n-.5)*2.);
    for(int i=0;i<uLamps;i++)k*=smoothstep(.25,1.05,distance(p,uLampPos[i].xz)/uLampPos[i].w);m*=mix(vec3(1.),uDark,k*uDarkness.y);}
  o=vec4(m,1.);}
`;
