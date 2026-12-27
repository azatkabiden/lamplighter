// Water and weather shaders. A step down is ebb: the GPU computes smoothstep with reversed edges, pow of a negative and atan(0,0) as it likes.
// texture() is called only before the first per-pixel branch, after that tap() with ready derivatives. Color is always premultiplied by alpha: a layer can both cover and glow.
import { LAYER_GLSL } from '../render/glsl.ts';
import { BRINK, SINK, SURFACE } from './shores.ts';

/** Half-width of the area where weather lives: the whole visible frame of the game camera, m. */
export const SPAN = 26;
/** No more chasms in frame. */
export const PITS = 12;
/** Firefly flocks near the frame. */
export const FLOCKS = 20;
/** Scatter boxes, m. */
export const BOX = { fall: [SPAN * 1.55, 13, SPAN * 1.25], leaf: [SPAN * 1.5, 8, SPAN * 1.2], mote: [SPAN * 1.4, 3.4, SPAN * 1.15] } as const;
/** Particle speed is a multiple of 1/PACE: then accumulated drift can wrap at PACE boxes and no particle jumps. */
export const PACE = 32;
/** Fog pattern and current ripples repeat every this many meters: their drift wraps at it. */
export const MIST_PERIOD = 1000 / 17, FLOW_PERIOD = 200;
/** Second fog plane shift is faster: layers moving shows in depth. */
export const MIST_PACE = [0.435, 0.476] as const;
const box = (b: readonly number[]): string => `vec3(${b.map((v) => v.toFixed(4)).join(',')})`;

const COMMON = LAYER_GLSL + `
uniform float uT,uSpan;uniform vec4 uHero;uniform vec3 uCenter;uniform vec4 uCloud; // drift: clouds, weed
float ebb(float a,float b,float x){return 1.-smoothstep(a,b,x);}
float sq(float x){return x*x;}
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
`;
const VS = COMMON + `
uniform mat4 projectionMatrix,viewMatrix;
// how close to the hero on screen: fewer particles there, so that the hero reads
float clearing(vec3 v){vec3 h=(viewMatrix*vec4(uHero.xyz,1.)).xyz;return mix(.25,1.,smoothstep(.9,2.8,length(v.xy/min(v.z,-.1)-h.xy/min(h.z,-.1))*21.));}
float pace(float v){return floor(v*${PACE}.+.5)/${PACE}.;}
// scatter in a box around the view: we shift the world, not the points, so nothing crawls behind the camera
vec3 spread(vec3 rnd,vec3 box,vec3 drift){vec3 q=fract(rnd+(drift-uCenter)/box);return vec3(uCenter.x+(q.x-.5)*box.x,q.y*box.y,uCenter.z+(q.z-.5)*box.z);}
float rim(vec3 p,vec3 box){vec2 e=abs(p.xz-uCenter.xz)/(box.xz*.5);return (1.-smoothstep(.86,1.,max(e.x,e.y)))*(1.-smoothstep(.88,1.,p.y/box.y));}
vec3 glowAt(vec3 p){vec3 c=lamps(p,normalize(uEye-p));float l=length(uLan.xyz-p);if(l<uLan.w)c+=uLanCol*falloff(max(l,.6),uLan.w);return c;}
`;
const OUT = 'out vec4 o;\n';

// ───────────── Water and ice

export const WATER_VS = VS + `
in vec4 aPlace;in vec2 aKind;uniform float uLevel,uSoaked;
out vec3 vWp,vLamp;out vec4 vW;
void main(){
  float y=max(aPlace.w+(aKind.x>.5?0.:clamp(uLevel-(${SURFACE}),-${SINK},0.)),uLevel);vW=vec4(min(y-aPlace.z,(aKind.y+${BRINK})*.5),aKind.x,aKind.y,min(uSoaked-aPlace.z,(aKind.y+${BRINK})*.5)); // water doesn't spread above the shores: sim floods only its rectangles. Same in shores.depth
  vWp=vec3(aPlace.x,max(y,aPlace.z+.02),aPlace.y);vLamp=lamps(vWp,vec3(0.,1.,0.));gl_Position=projectionMatrix*viewMatrix*vec4(vWp,1.);}
`;
const MIRROR = `
uniform vec3 uDeep,uShallow,uFoam,uGlint;uniform vec4 uFlow;uniform float uWeed,uMirror,uEnv;uniform samplerCube tEnv;
vec2 gx,gy; // derivatives of the place: taken before branching
// compute the step ourselves: fetching with derivatives is many times costlier on Apple
vec4 tap(vec2 uv,vec2 k){vec2 a=gx*k,b=gy*k;return textureLod(tNoise,uv,.5*log2(max(dot(a,a),dot(b,b))*262144.));}
float grazing(vec3 n,vec3 v){float k=clamp(1.-dot(n,v),0.,1.);k*=k;return k*k;}
// fire reflection: how far the ray off water passes the lamp; in height the glint is stretched by ripples
vec3 streak(vec3 p,vec3 R,vec3 at,vec3 c){vec3 L=at-p;vec3 m=L-R*max(dot(L,R),0.);m.y*=.3;m.z*=.6;float s=dot(m,m);if(s>3.5)return vec3(0.);return c/(1.+.16*(c.r+c.g+c.b))*(exp(-s*14.)*.75+exp(-s*2.2)*.13);}
vec3 fires(vec3 p,vec3 R){vec3 c=streak(p,R,uLan.xyz,uLanCol*.4)*ebb(uLan.w*.4,uLan.w,length(uLan.xyz-p));
  for(int i=0;i<uLamps;i++){vec3 d=uLampPos[i].xyz-p;float w=uLampPos[i].w*1.5;w*=w;float s=dot(d,d);if(s<w)c+=streak(p,R,uLampPos[i].xyz,uLampCol[i].rgb)*(1.-s/w);}return c*uMirror;}
// moon scales: two running ripples met crests; a path where the mirror looks at the moon
vec3 glints(vec2 p,vec3 R){vec2 q=vec2(p.x*.8,p.y*2.5),s=vec2(.8,2.5);float a=tap(q*.62+vec2(uT*.021,uT*.013),s*.62).r,b=tap(q*.53+vec2(-uT*.017,uT*.023)+.43,s*.53).r,c=tap(p*.05+uT*.002,vec2(.05)).r;
  float road=pow(max(dot(R,normalize(vec3(uSunDir.x*.35,.62,-.78))),0.),14.),k=ebb(.004,.02,abs(a-b))*smoothstep(.5,.58,a-road*.05+(c-.5)*.35);return uGlint*k*(.03+road*.2);}
// light net on the shallow bottom: crests of two ripples
float caustic(vec2 p){float a=tap(p*.34+vec2(uT*.012,-uT*.009),vec2(.34)).r,b=tap(p*.41+vec2(-uT*.01,uT*.014)+.37,vec2(.41)).r;return ebb(.0,.045,abs(a-.5))*.6+ebb(.0,.04,abs(b-.5))*.6;}
`;
export const WATER_FS = COMMON + MIRROR + `
in vec3 vWp,vLamp;in vec4 vW;` + OUT + `
void main(){
  vec2 p=vWp.xz;float dp=vW.x;gx=dFdx(p);gy=dFdy(p);float steep=smoothstep(.05,.15,length(vec2(dFdx(dp),dFdy(dp)))/max(length(gx),1e-4)); // a flat bottom has no surf
  float damp=smoothstep(0.,.05,vW.w)*(1.-smoothstep(-.02,.02,dp));
  vec2 al=vec2(dot(p,uFlow.xy)-uFlow.w,dot(p,vec2(-uFlow.y,uFlow.x)));
  vec4 a=texture(tNoise,vec2(al.x*.13,al.y*.34)+.2),b=texture(tNoise,vec2(al.x*.19,al.y*.47)+vec2(uT*.004,0.));
  float st=texture(tNoise,vec2(al.y*.5+b.r*.3,al.x*.085)).a;
  if(dp<-.02){o=vec4(uDeep*.25,1.)*damp*.62*(1.-fogOf(vWp));return;}
  vec3 V=normalize(uEye-vWp),N=normalize(vec3((b.r-.5)*.34,1.,(a.r-.5)*.42)),up=vec3(0.,1.,0.);
  vec3 c=mix(uShallow,uDeep,smoothstep(.03,.5,dp+(a.g-.5)*.12+(b.r-.5)*.2))*mix(.78,1.24,smoothstep(.3,.7,a.r));
  // strokes along the current
  st=smoothstep(.58,.66,st)*smoothstep(.1,.3,dp);c=mix(c,mix(uShallow,uFoam,.2),st*.09);
  c+=uShallow*caustic(p)*ebb(.05,.42,dp)*mix(.5,.22,uWarm);
  // foam: the edge breathes, a second thin line farther off breaks up
  float lap=sin(uT*.9+b.r*14.)*.012,fo=ebb(.035,.07,dp+lap+(b.r-.5)*.1)+ebb(.009,.024,abs(dp-.15+lap*2.+(b.r-.5)*.13))*.8*smoothstep(.4,.6,a.r)*steep;fo=clamp(fo,0.,1.)*smoothstep(-.01,.012,dp);
  float al2=mix(.8,.97,smoothstep(0.,.35,dp)),shine=1.;
  if(uWeed>0.){vec4 w=tap(p*.085+uCloud.zw,vec2(.085)),s=tap(p*.55,vec2(.55));
    float k=smoothstep(.5,.535,w.r+(s.b-.5)*.09+(s.r-.5)*.08+ebb(.05,.5,dp)*.05-(1.-uWeed)*.2)*smoothstep(.02,.08,dp);
    c=mix(c,mix(vec3(.028,.07,.018),vec3(.13,.21,.045),smoothstep(.3,.75,s.b+(s.r-.5)*.5))*mix(1.,1.7,uWarm),k*.94);fo*=1.-k*.7;shine=1.-k*.93;}
  if(vW.y>.02){ // ice: frost at edges, cracks on top and their shadow in the depth
    vec4 f=tap(p*.09,vec2(.09)),g=tap(p*.31+.5,vec2(.31));vec2 in1=p-V.xz*.35;
    float cr=ebb(.003,.013,abs(f.r-.5+(g.r-.5)*.05))+ebb(.004,.016,abs(g.r-.53))*.55*smoothstep(.45,.6,f.r),lo=ebb(.006,.03,abs(tap(in1*.09,vec2(.09)).r-.5+(tap(in1*.31+.5,vec2(.31)).r-.5)*.05));
    float fr=ebb(.05,.9,vW.z+(g.r-.5)*1.1)+smoothstep(.55,.68,f.r+(g.b-.5)*.12)*.75;
    vec3 ice=mix(uDeep,uShallow,smoothstep(.35,.7,f.r+(g.g-.5)*.1));ice=mix(ice,uDeep*.5,lo*.45);ice=mix(ice,uFoam,clamp(cr*.75+fr*.85,0.,1.));
    c=mix(c,ice,vW.y);N=normalize(mix(N,vec3((g.r-.5)*.08,1.,(f.r-.5)*.08),vW.y));fo*=1.-vW.y;al2=mix(al2,.985,vW.y);shine*=1.-(.45+clamp(fr,0.,1.)*.5)*vW.y;}
  c=mix(c,uFoam,fo*.6);
  float sh=mix(1.,sunShade(vWp,up,false),uShade);vec3 dir=uSunCol*max(dot(N,uSunDir),0.)*sh,ld=uLan.xyz-vWp;float ll=length(ld);
  if(ll<uLan.w)dir+=uLanCol*falloff(ll,uLan.w)*max(dot(N,ld/max(ll,.01)),0.)*lanShade(-ld,ll,up,false);
  vec3 R=reflect(-V,N),col=c*(ambient(N)+dir+vLamp);
  col+=(fires(vWp,R)+textureLod(tEnv,R,2.5).rgb*uEnv*mix(.4,.9,uWarm)*(.05+.5*grazing(N,V)*clamp(1.-dot(N,V),0.,1.))+glints(p,reflect(-V,up))*sh)*shine*(1.-fo*.6);
  float A=smoothstep(-.012,.02,dp)*al2,k=fogOf(vWp);
  o=vec4(mix(col,uFogCol,k)*A,A);o+=vec4(uDeep*.25,1.)*damp*(1.-A)*.6;}
`;

/** Water film on pavement: puddles between stones and wet shine. */
export const WET_VS = VS + `
in vec3 position;out vec3 vWp,vLamp;
void main(){vWp=vec3(uCenter.x+position.x*uSpan,.05,uCenter.z+position.z*uSpan);vLamp=vec3(0.);gl_Position=projectionMatrix*viewMatrix*vec4(vWp,1.);}
`;
export const WET_FS = COMMON + MIRROR + `
uniform vec4 uWet;in vec3 vWp;` + OUT + `
void main(){
  vec2 p=vWp.xz;gx=dFdx(p);gy=dFdy(p);vec4 a=texture(tNoise,p*.062),b=texture(tNoise,p*.24+vec2(uT*.006,uT*.01)*uWet.y);
  float mid=1.-smoothstep(5.,11.,distance(p,uWet.zw)+a.g*4.); // one big puddle in the middle of the square
  float pool=smoothstep(.5,.56,a.r+(b.g-.5)*.02+(uWet.x-1.+1.6*mid)*.12),film=.22*uWet.x;
  vec3 V=normalize(uEye-vWp),N=normalize(vec3((b.r-.5)*mix(.5,.1+.22*uWet.y,pool),1.,(a.g-.5+b.r-.5)*mix(.5,.12,pool))),R=reflect(-V,N);
  vec3 sky=textureLod(tEnv,R,mix(4.,1.5,pool)).rgb*uEnv*(.06+.6*grazing(N,V));
  float edge=smoothstep(.485,.51,a.r)*(1.-smoothstep(.51,.56,a.r));
  vec3 lit=fires(vWp,R)*mix(.4,1.+.8*mid,pool)+sky*mix(.5,1.2,pool)+mid*pool*uGlint*(.04+.13*smoothstep(.5,.72,texture(tNoise,vec2(p.x*.3,p.y*.045)+b.rg*.03).r))+(pool>0.?glints(p,reflect(-V,vec3(0.,1.,0.)))*pool*.55:vec3(0.))+uFoam*ambient(vec3(0.,1.,0.))*edge*.1;
  float A=mix(film,.72,pool)*uWet.x,k=1.-fogOf(vWp);o=vec4((mix(uDeep,uShallow,.25)*(ambient(N)+.5*uSunCol)*A+lit*uWet.x)*k,A*k);}
`;

// ───────────── Water rings and rain splashes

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
  float r=length(vQ),rest=max(1.-vK,0.),e=1.-pow(rest,1.8),w=mix(26.,13.,vK)*(1.4-vP*.4);
  float s=exp(-sq((r-e)*w))+.55*exp(-sq((r-e*.62)*w*1.2))+.3*exp(-sq((r-e*.3)*w*1.4));
  float n=texture(tNoise,vQ*.21+vK*.03+vP).r;s*=smoothstep(.3,.5,n)*pow(rest,1.3)*(.45+.4*vP);o=vec4(uFoam*(vLit*1.7+.16),.8)*min(s,1.);}
`;
export const SPLASH_VS = VS + `
in vec3 position;in vec4 iRnd;uniform vec2 uAmount;uniform vec4 uPits[${PITS}];uniform vec2 uPitTurn[${PITS}];uniform int uPitCount;out vec3 vQ;out float vK,vA;out vec3 vLit;
void main(){
  float n=iRnd.w*7.+uT*(1.7+iRnd.z*.6),k=fract(n);n=mod(floor(n),61.);vec2 h=vec2(hash(iRnd.xy+n*.173),hash(iRnd.yx+n*.311));
  vec3 box=vec3(uSpan*1.6,1.,uSpan*1.3),p=spread(vec3(h.x,0.,h.y),box,vec3(0.));p.y=.06;
  vQ=position;vK=k;vA=step(iRnd.z,uAmount.x)*rim(p,box)*smoothstep(1.1,2.2,length(p.xz-uHero.xz));vLit=(ambient(vec3(0.,1.,0.))+uSunCol*.7+glowAt(p))*uAmount.y;
  for(int i=0;i<uPitCount;i++){vec2 d=p.xz-uPits[i].xy,t=uPitTurn[i];if(abs(dot(d,t))<uPits[i].z&&abs(d.y*t.x-d.x*t.y)<uPits[i].w)vA=0.;} // over a chasm drops have nothing to break on
  float s=.085+.09*iRnd.z;
  if(position.y<.5)p.xz+=position.xz*s*(.4+k*1.3);else{p.xz+=vec2(position.x*s*(.5+k*.8),0.);p.y+=(position.z+1.)*s*.9*sin(min(k*2.2,1.)*3.1416);}
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);if(vA<=0.||(position.y>.5&&k>.45))gl_Position=vec4(2.,2.,2.,1.);}
`;
export const SPLASH_FS = COMMON + `
uniform vec3 uFall;in vec3 vQ;in float vK,vA;in vec3 vLit;` + OUT + `
void main(){float s;
  if(vQ.y<.5){float r=length(vQ.xz);s=exp(-sq((r-.72)*8.))*(1.-vK)*.55;}
  else{vec2 q=vec2(vQ.x,vQ.z*.5+.5);s=(ebb(.05,.2,abs(abs(q.x)-q.y*.75))+ebb(.03,.12,abs(q.x))*.6)*ebb(.5,1.,q.y)*(1.-vK*2.);}
  o=vec4(uFall*vLit,.6)*max(s,0.)*vA;}
`;

// ───────────── Rain and snow, leaves, fireflies

export const FALL_VS = VS + `
in vec3 position;in vec4 iRnd;uniform vec4 uKind;uniform vec3 uFall,uWind;uniform float uDot;uniform vec3 uDrift;out vec2 vQ;out vec4 vC;
// uKind: share of particles, 1 snow, stretch, opacity
void main(){
  float snow=uKind.y,v=pace(mix(.88+.24*iRnd.w,.6+.8*iRnd.w,snow));vec3 box=${box(BOX.fall)},p=spread(iRnd.xyz,box,uDrift*v);
  float a=uT*(1.+iRnd.x*1.3)+iRnd.z*40.;p.xz+=snow*(1.-min(length(uWind.xz)*.12,.8))*.3*vec2(sin(a),cos(a*.8));
  vec3 vel=uWind*v,ax=normalize(vel+vec3(0.,-1e-4,0.)),V=uEye-p;float dist=length(V);V/=dist;vec3 sd=normalize(cross(ax,V)+vec3(1e-5,0.,0.));
  float pix=dist*uDot,w=mix(.0085,.04+.05*iRnd.x*iRnd.x,snow),wide=max(w,pix),len=mix(.34+.22*iRnd.x,wide*(1.+length(vel)*uKind.z),snow);
  vQ=position.xy;p+=sd*position.x*wide+ax*position.y*len;
  float A=uKind.w*(w/wide)*rim(p,box);vec3 v3=(viewMatrix*vec4(p,1.)).xyz;A*=clearing(v3)*smoothstep(-.1,.4,p.y);
  vec3 lit=ambient(vec3(0.,1.,0.))*1.5+uSunCol*.9+glowAt(p)*mix(.5,.35,snow);vC=vec4(uFall*lit,1.)*A;vC.a*=mix(.55,.95,snow);
  gl_Position=projectionMatrix*vec4(v3,1.);if(iRnd.w*.999>uKind.x)gl_Position=vec4(2.,2.,2.,1.);}
`;
export const FALL_FS = COMMON + `
uniform vec4 uKind;in vec2 vQ;in vec4 vC;` + OUT + `
void main(){float s=uKind.y>.5?ebb(.35,1.,length(vQ)):(1.-vQ.x*vQ.x)*smoothstep(-1.,.7,vQ.y)*ebb(.85,1.,vQ.y);o=vC*s;}
`;
export const LEAF_VS = VS + `
in vec3 position;in vec4 iRnd;uniform vec3 uLeafA,uLeafB,uBreeze;uniform vec2 uLeaf;out vec2 vQ;out vec4 vC;
void main(){
  vec3 box=${box(BOX.leaf)},p=spread(iRnd.xyz,box,uBreeze*pace(.7+.6*iRnd.w));float a=uT*(.8+iRnd.x)+iRnd.z*50.;p.xz+=vec2(sin(a),cos(a*.7))*.45;p.y+=sin(a*1.9)*.12;
  float b=uT*(1.6+iRnd.y*2.)+iRnd.x*40.,cb=cos(b),sb=sin(b),ca=cos(a*.8),sa=sin(a*.8);vec3 X=vec3(ca,sa*sb*.6,sa*cb),Y=normalize(vec3(-sa*.5,cb*.8,ca*sb+.3)),n=normalize(cross(X,Y)+vec3(0.,1e-5,0.));
  float s=(.055+.05*iRnd.y)*uLeaf.y;vQ=position.xy;p+=(X*position.x*.62+Y*position.y)*s;if(n.y<0.)n=-n;
  vec3 v3=(viewMatrix*vec4(p,1.)).xyz;float A=rim(p,box)*clearing(v3)*smoothstep(0.,.3,p.y);
  vC=vec4(mix(uLeafA,uLeafB,step(.5,iRnd.x))*(.7+.6*iRnd.z)*(ambient(n)+uSunCol*(.35+.65*max(dot(n,uSunDir),0.))+glowAt(p)*.7),1.)*A;
  gl_Position=projectionMatrix*vec4(v3,1.);if(iRnd.w*.999>uLeaf.x)gl_Position=vec4(2.,2.,2.,1.);}
`;
export const LEAF_FS = `precision highp float;in vec2 vQ;in vec4 vC;` + OUT + `
void main(){float w=(1.-vQ.y*vQ.y)*(.75+.25*vQ.y),e=abs(vQ.x)-w,a=fwidth(e)+.02;float s=1.-smoothstep(-a,a,e);o=vC*s;o.rgb*=mix(.72,1.1,smoothstep(0.,.12,abs(vQ.x)));}
`;
export const MOTE_VS = VS + `
in vec3 position;in vec4 iRnd;uniform vec3 uMoteA,uMoteB;uniform vec4 uWave,uFlock[${FLOCKS}];uniform float uMotes,uCrest,uFlocks;uniform vec3 uDust;out vec2 vQ;out vec3 vC;
void main(){
  vec3 box=${box(BOX.mote)},p=spread(iRnd.xyz,box,uDust*pace(.5+iRnd.w));p.y+=.35;
  float home=1.;if(iRnd.z<uFlocks){ // flock: spot by water or lantern, denser at the center
    vec2 h=fract(iRnd.xy*vec2(37.17,53.71)+iRnd.w*vec2(11.3,7.9));vec4 f=uFlock[int(fract(iRnd.w*193.7+iRnd.x*7.3)*${FLOCKS}.)];float q=h.x*6.2832+uT*(.1+.16*iRnd.y);p=vec3(f.x,p.y*(.35+.4*h.y),f.y);p.xz+=vec2(cos(q),sin(q))*f.w*(.12+.88*h.y*h.y);home=f.z;}
  float a=uT*(.25+.3*iRnd.x)+iRnd.w*60.;p+=vec3(sin(a)+.4*sin(a*2.3),.5*sin(a*1.4),cos(a*.9)+.4*cos(a*2.1))*.55;
  float blink=smoothstep(-.35,.6,sin(uT*(.7+iRnd.y)+iRnd.z*50.)),crest=uCrest*exp(-sq((length(p.xz-uWave.xy)-uWave.z)/3.));p.y+=crest*1.2;
  vec3 v3=(viewMatrix*vec4(p,1.)).xyz;float s=(.05+.055*iRnd.x)*(1.+crest);v3.xy+=position.xy*s;vQ=position.xy;
  vC=mix(uMoteA,uMoteB,step(.55,iRnd.y))*(blink+crest*2.)*home*rim(p,box)*clearing(v3);gl_Position=projectionMatrix*vec4(v3,1.);if(iRnd.w*.999>max(uMotes,crest))gl_Position=vec4(2.,2.,2.,1.);}
`;
export const MOTE_FS = `precision highp float;in vec2 vQ;in vec3 vC;` + OUT + `
void main(){float r=length(vQ);o=vec4(vC*(1.-smoothstep(.12,.42,r)+.35*pow(max(1.-r,0.),2.5)),0.);}
`;

// ───────────── Fog, gas, shared light layer

export const MIST_VS = VS + `
in vec3 position;uniform vec3 uMistCol;uniform vec4 uMist;out vec3 vWp,vC;out float vA;
void main(){
  vec2 cell=uSpan*vec2(1.,.86)*2./MIST_CELLS,mid=floor(uCenter.xz/cell+.5)*cell; // the grid moves in whole cells: vertex light does not swim as the hero walks
  vWp=vec3(mid.x+position.x*uSpan,position.y,mid.y+position.z*uSpan*.86);vec2 e=abs(vWp.xz-uCenter.xz)/(uSpan*vec2(1.,.86));
  float d=length(vWp.xz-uHero.xz),far=smoothstep(12.,34.,length(uEye-vWp));
  vA=(1.-smoothstep(.75,.95,max(e.x,e.y)))*mix(.3,.62,far)*mix(.15,1.,smoothstep(2.,uHero.w,d)); // creeps below the knee: otherwise the plane cuts foes across
  float l=length(uLan.xyz-vWp);vC=uMistCol*(1.+uMist.z)+(lamps(vWp,vec3(0.,1.,0.))+(l<uLan.w?uLanCol*falloff(max(l,1.4),uLan.w):vec3(0.))*.35)*(uMistCol+.1)*1.3;gl_Position=projectionMatrix*viewMatrix*vec4(vWp,1.);}
`;
// uMist: density, gust stretch, glare, layer
export const MIST_FS = COMMON + `
uniform vec4 uMist,uSlide;uniform vec2 uWay;in vec3 vWp,vC;in float vA;` + OUT + `
// A gust stretches the pattern by averaging along the wind. The coordinates themselves must not be scaled or turned: all the drift gathered so far would jump with them.
void main(){
  vec2 q=vWp.xz-(vWp.y>.3?uSlide.zw:uSlide.xy)+vWp.y*3.7,w=uWay*uMist.y;
  float n=texture(tNoise,q*.034).r;
  if(uMist.y>0.){vec2 d=w*.034*2.6;n=(n+texture(tNoise,q*.034+d).r+texture(tNoise,q*.034-d).r)/3.;}
  #if MIST_TAPS>1
  vec2 f=q*.085+vec2(uT*.0021,-uT*.0017);float m=texture(tNoise,f).r;
  if(uMist.y>0.){vec2 d=w*.085*1.8;m=(m+texture(tNoise,f+d).r+texture(tNoise,f-d).r)/3.;}
  n=n*.62+m*.38;
  #endif
  float a=smoothstep(.5-.2*uMist.x+.1*uMist.y,.76-.12*uMist.x-.07*uMist.y,n)*vA*uMist.x;o=vec4(vC,1.)*a;}
`;
export const GAS_VS = VS + `
in vec3 position;in vec4 iAt;out vec2 vQ;out float vPart;out float vA;out vec3 vLit;
void main(){
  float i=position.z,seed=iAt.w;vPart=i;vQ=position.xy;vA=1.;vec3 p=iAt.xyz;vLit=ambient(vec3(0.,1.,0.))*1.6+uSunCol*.6+min(glowAt(p+vec3(0.,.5,0.)),vec3(2.));vLit=min(vLit,vec3(1.6));
  if(i<.5){p.xz+=position.xy*3.1;p.y+=.05;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);return;}
  float h=hash(vec2(seed,i)),g=hash(vec2(i,seed+3.));bool drop=i>5.5;
  float k=fract(uT*(drop?.45:.11)+h),a=g*6.283+uT*.12;p+=vec3(cos(a)*(drop?1.4:1.3)*g,drop?k*1.3:.25+k*1.1,sin(a)*(drop?1.4:1.3)*g);vA=max(sin(k*3.1416),0.);
  vec4 v=viewMatrix*vec4(p,1.);v.xy+=position.xy*(drop?.06+.07*g:.85+k*.75);gl_Position=projectionMatrix*v;}
`;
export const GAS_FS = COMMON + `
in vec2 vQ;in float vPart;in float vA;in vec3 vLit;` + OUT + `
void main(){float r=length(vQ);vec3 c=vec3(.42,.62,.08);bool ring=vPart<.5;float n=texture(tNoise,ring?vQ*.24+vec2(uT*.007,0.):vQ*.16+vPart*.31+uT*.004).r;
  if(ring){float a=r>.01?atan(vQ.y,vQ.x):0.,line=ebb(.008,.02,abs(r-.94))*(.55+.45*step(.42,fract(a*2.8648+uT*.06)));o=vec4(c*(vLit*.35+.25),.6)*ebb(.5,1.,r)*smoothstep(.35,.65,n)*.5+vec4(vec3(.62,.78,.12),.4)*line*.42;return;}
  if(vPart>5.5){o=vec4(c*vLit*1.3+.25,.6)*(ebb(.1,.35,abs(r-.7))*.7+ebb(.1,.28,length(vQ-vec2(-.3,.35)))) *vA*step(r,1.);return;}
  o=vec4(c*vLit*(.6+n*.7),.85)*ebb(.1,1.,r)*smoothstep(.3,.62,n)*vA*.15;} // a foe inside the cloud must read: the circle and bubbles hold the border
`;
/** How many crystals cast a rainbow at once. */
export const PRISMS = 6;
/** How many light spots open darkness. More than the renderer's lamps, and the number doesn't depend on quality. */
export const BRIGHTS = 16;
/** Multiplies the finished frame: darkness, warmth wave, aurora, cloud shadows. Ground position comes from the view ray. */
// Computed at grid vertices: clouds, wave and darkness vary over meters, not screen points. Only rainbow beams are thin, they're per pixel.
export const TINT_VS = COMMON + `
#define BRIGHTS ${BRIGHTS}
in vec2 position;uniform mat4 projectionMatrix,viewMatrix;out vec3 vM;out vec2 vP;
uniform vec4 uBright[BRIGHTS];uniform int uBrights;
uniform vec4 uWave,uTint,uDarkness;uniform vec3 uOuter,uInner,uDark;uniform float uCrest,uFlash;
// uTint: clouds, aurora, rainbow, wave strength; uDarkness: visible, m, strength
void main(){
  vec3 D=transpose(mat3(viewMatrix))*vec3(position.x/projectionMatrix[0][0],position.y/projectionMatrix[1][1],-1.);gl_Position=vec4(position,0.,1.);
  vec2 p=uEye.xz+D.xz*((uEye.y-.4)/max(-D.y,.05));vec3 m=vec3(1.+uFlash*vec3(.8,.95,1.25));float n=textureLod(tNoise,p*.021-uCloud.xy,0.).r;
  m*=1.-uTint.x*smoothstep(.43,.6,n)*.62;
  if(uTint.w>0.){float d=distance(p,uWave.xy)+(n-.5)*7.,k=1.-smoothstep(uWave.z-uWave.w,uWave.z+uWave.w,d),c=exp(-sq((d-uWave.z)/2.4))*uCrest;c*=.25+.75*smoothstep(1.5,5.,distance(p,uHero.xz));m*=mix(uOuter,uInner,k)*(1.+c*vec3(1.7,1.,.36));}
  if(uTint.y>0.){float w=textureLod(tNoise,p*.011+vec2(uT*.0016,-uT*.0011),0.).r,x=p.x*.16+p.y*.05+w*11.+uT*.05,a=.5+.5*sin(x),b=.5+.5*sin(x*.73+2.1);a*=a*a;b*=b*b;m*=1.+uTint.y*(a*vec3(-.18,.85,.32)+b*vec3(.8,-.12,.52));}
  if(uDarkness.y>0.){float k=smoothstep(uDarkness.x*.6,uDarkness.x*1.12,distance(p,uHero.xz)+(n-.5)*2.);
    for(int i=0;i<uBrights;i++)k*=mix(1.,smoothstep(.25,1.05,distance(p,uBright[i].xy)/uBright[i].z),uBright[i].w);m*=mix(vec3(1.),uDark,k*uDarkness.y);}
  vM=m;vP=p;}
`;
export const TINT_FS = `
#ifdef RAINBOW
${COMMON}
#define PRISMS ${PRISMS}
uniform vec4 uPrism[PRISMS],uTint;in vec2 vP;
#else
precision highp float;
#endif
in vec3 vM;` + OUT + `
void main(){
  vec3 m=vM;
  #ifdef RAINBOW
  // rays spread from the crystals, color changes with distance
  if(uTint.z>0.)for(int i=0;i<PRISMS;i++){vec2 d=vP-uPrism[i].xy;float r=length(d)/max(uPrism[i].z,.01);if(r>1.1)continue;
    float w=textureLod(tNoise,d/max(length(d),.001)*.07+uPrism[i].xy*.17+uT*.0012,0.).r,s=smoothstep(.5,.62,w)*smoothstep(.1,.35,r)*(1.-smoothstep(.6,1.1,r));
    m*=1.+uTint.z*uPrism[i].w*s*(1.7*(.5+.5*cos(6.2832*(r*1.4-.1+vec3(0.,.33,.67))))-.15);}
  #endif
  o=vec4(m,1.);}
`;
