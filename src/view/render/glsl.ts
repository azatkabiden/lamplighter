// World shaders. Full: per-pixel light (props, heroes, foes). Foliage: per-vertex light, one paint fetch.
// Switches: FADE (1: cut out transparent obstacles, 2: keep only them, 3: weaken glass, 4: whole copy transparent, share in iBone), INST (placement from attributes), SKIN (bones from texture), HERO (hero handiwork), GLASS.

import { SPARE } from './lamps.ts';
import { materialTable } from './paint.ts';

/** How many obstacles are transparent at once. */
export const MAX_FADES = 40;
/** How many lamps light a frame: high-quality limit plus dying ones. */
export const MAX_LAMPS = 8 + SPARE;

const HEAD = `
precision highp float;precision highp int;precision highp sampler2DArray;precision highp sampler2DShadow;
#ifndef FADE
#define FADE 0
#endif
uniform float uTime,uWarm;
uniform vec3 uEye;
`;

const LIGHT = `
uniform vec3 uGaze,uSunDir,uSunCol,uAmb[4],uFill,uLanCol,uFogCol;
uniform vec4 uLan,uLampPos[${MAX_LAMPS}],uLampCol[${MAX_LAMPS}];
uniform float uFog,uShade;uniform int uLamps;
uniform mat4 uSunMat,uOldMat,uLiveMat;uniform highp sampler2DShadow tSun,tSunOld,tLive,tLan;uniform vec2 uTexel,uSunMix;
const vec3 FILL=vec3(.6630,.2368,.7103);
vec3 ambient(vec3 n){return max(uAmb[0]+uAmb[1]*n.x+uAmb[2]*n.y+uAmb[3]*n.z,vec3(0.))+uFill*max(dot(n,FILL),0.);}
float falloff(float d,float range){float k=d/range;k*=k;k=clamp(1.-k*k,0.,1.);return pow(max(d,.05),-1.7)*k*k;}
bool outside(vec2 p){vec2 e=abs(p-.5);return max(e.x,e.y)>.495;}
float sheet(highp sampler2DShadow m,vec3 s,bool soft){
  if(!soft)return texture(m,s);
  float t=uTexel.x*1.1;return .25*(texture(m,s+vec3(-t,-.4*t,0.))+texture(m,s+vec3(.4*t,-t,0.))+texture(m,s+vec3(t,.4*t,0.))+texture(m,s+vec3(-.4*t,t,0.)));}
float sunShade(vec3 p,vec3 n,bool soft){
  vec4 w=vec4(p+n*.045,1.);vec3 s=(uSunMat*w).xyz;if(outside(s.xy))return 1.;
  float k=1.;
  if(uSunMix.y>0.){vec3 l=(uLiveMat*w).xyz;if(!outside(l.xy)){vec3 t=vec3(uTexel.xx*vec2(1.4,.6),0.);k=soft?.5*(texture(tLive,l-t)+texture(tLive,l+t)):texture(tLive,l);}}
  if(k<=0.)return 0.;
  float a=sheet(tSun,s,soft);
  if(uSunMix.x<1.){s=(uOldMat*w).xyz;a=mix(outside(s.xy)?1.:sheet(tSunOld,s,soft),a,uSunMix.x);}
  return min(k,a);}
// Lantern light: far like a lamp, but within a meter it hits a cap, or face and hand near the flame burn white.
#ifdef CHAR
const float NEAR=2.8; // skin and cloth are lighter than ground, lower cap for them
#else
const float NEAR=1.;
#endif
float lanFall(float d,float range){float f=falloff(d,range);return f*inversesqrt(1.+NEAR*f*f);}
// lantern shadow: one unwrap around it, angle across width, tilt across height
float lanMap(vec3 s,bool soft,float l){
  if(!soft)return texture(tLan,s);
  #ifdef CHAR
  // flame near the face isn't a point: wide shadow edge
  vec2 r=uTexel.y*vec2(3.6,7.2),q=r*.45;return .125*(texture(tLan,s+vec3(r.x,0.,0.))+texture(tLan,s-vec3(r.x,0.,0.))+texture(tLan,s+vec3(0.,r.y,0.))+texture(tLan,s-vec3(0.,r.y,0.))+texture(tLan,s+vec3(q,0.))+texture(tLan,s-vec3(q,0.))+texture(tLan,s+vec3(q.x,-q.y,0.))+texture(tLan,s+vec3(-q.x,q.y,0.)));
  #endif
  vec2 t=uTexel.y*(.7+.8*min(l,3.))*vec2(1.,2.);return .25*(texture(tLan,s+vec3(-t.x,-t.y,0.))+texture(tLan,s+vec3(t.x,-t.y,0.))+texture(tLan,s+vec3(t.x,t.y,0.))+texture(tLan,s+vec3(-t.x,t.y,0.)));}
float lanShade(vec3 d,float l,vec3 n,bool soft){
  if(uTexel.y<=0.)return 1.;
  d+=n*.03;float a=atan(d.x,d.z);vec3 s=vec3(a*.13730265+.5,d.y/l*.5+.5,(l-.03-l*.012)/uLan.w);float k=lanMap(s,soft,l);
  if(abs(a)>2.62){s.x-=sign(a)*.86269807;k*=lanMap(s,soft,l);}return k;}
vec3 lamps(vec3 p,vec3 n){vec3 c=vec3(0.);for(int i=0;i<uLamps;i++){vec3 d=uLampPos[i].xyz-p;float l=dot(d,d);if(l>=uLampPos[i].w*uLampPos[i].w)continue;l=sqrt(l);c+=uLampCol[i].rgb*falloff(l,uLampPos[i].w)*max(dot(n,d/l)*.9+.1,0.)*smoothstep(uLampCol[i].w-.1,uLampCol[i].w+.1,1.-max(d.y,-1.8*d.y)/l);}return c;}
float fogOf(vec3 p){float z=dot(p-uEye,uGaze)*uFog;return 1.-exp(-z*z);}
`;

// Vertex position. Returns world point and normal.
const PLACE = `
in vec4 position,normal,aBake;
uniform mat4 projectionMatrix,viewMatrix,modelMatrix;
#ifdef INST
in vec4 iPos,iRot,iCol;
vec3 turn(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
#endif
#ifdef SKIN
in vec4 aSkin;in float iBone;uniform highp sampler2D tBones;
mat4x3 bone(float b){int y=int(iBone),x=int(b*255.+.5)*3;vec4 a=texelFetch(tBones,ivec2(x,y),0),c=texelFetch(tBones,ivec2(x+1,y),0),d=texelFetch(tBones,ivec2(x+2,y),0);return mat4x3(a.x,c.x,d.x,a.y,c.y,d.y,a.z,c.z,d.z,a.w,c.w,d.w);}
#endif
#ifdef SWAY
uniform vec4 uPush;uniform vec3 uSwing;
#endif
#if FADE==2||FADE==4
#ifndef SWAY
uniform vec4 uPush;
#endif
// The blur uses the frame depth. Transparent things right before the camera go to the near edge of focus, or the hero and foes behind them would blur.
void sharpen(){float d=gl_Position.w,n=-(viewMatrix*vec4(uPush.xyz,1.)).z-6.5;if(uPush.w>0.&&d>.1&&d<n){float k=n+(d-n)*.01;gl_Position.z=(projectionMatrix[3].z/k-projectionMatrix[2].z)*d;}}
#endif
#if FADE==4
in float iBone;out float vFade;void fade(vec2 at){vFade=iBone;}
#elif FADE>0
uniform vec4 uFade[${MAX_FADES}];uniform int uFades;out float vFade;
// obstacle is recognized by base point; the excess goes off screen already in vertices
void fade(vec2 at){vFade=1.;for(int i=0;i<uFades;i++){vec2 d=abs(uFade[i].xy-at);if(max(d.x,d.y)<.003)vFade=min(vFade,uFade[i].z);}
  #if FADE<3
  if((vFade<1.)==(FADE==1))gl_Position=vec4(2.,2.,2.,1.);
  #endif
}
#endif
void place(out vec3 p,out vec3 n){
  p=position.xyz*${UNIT_GLSL()};n=normal.xyz;
  #ifdef SKIN
  mat4x3 m=bone(aSkin.x)*aSkin.z+bone(aSkin.y)*(1.-aSkin.z);p=m*vec4(p,1.);n=mat3(m)*n;
  #endif
  #ifdef INST
  p=turn(iRot,p*iPos.w)+iPos.xyz;n=turn(iRot,n);
  #else
  p=(modelMatrix*vec4(p,1.)).xyz;n=mat3(modelMatrix)*n;
  #endif
  #ifdef SWAY
  float w=position.w*${UNIT_GLSL()};float a=uTime*1.7+iPos.x*.7+iPos.z*.9;p.xz+=w*(uSwing.z*vec2(sin(a)+.4*sin(a*2.3),.7*cos(a*.8))+uSwing.xy*(uSwing.z*.7+max(uSwing.z-1.,0.)*(1.7+sin(uTime*3.1-dot(iPos.xz,uSwing.xy)*.7))));
  vec2 d=p.xz-uPush.xz;float l=length(d);p.xz+=w*8.*d/(l+.01)*max(0.,1.-l/max(uPush.w,.01));
  #endif
  n=normalize(n);}
`;
function UNIT_GLSL(): string { return '0.000244140625'; }

export const SOLID_VS = HEAD + LIGHT + PLACE + `
in vec4 aCol,aUvw;
uniform vec4 uPane;
out vec3 vWp,vNor,vUvw,vCol,vLamp;out vec4 vBake;out vec4 vTint;out float vMat;
void main(){
  place(vWp,vNor);vUvw=aUvw.xyz*${UNIT_GLSL()};vCol=aCol.rgb*aCol.rgb;vMat=floor(aBake.w*255.+.5);vBake=vec4(aBake.xyz,max(normal.w,0.));vTint=vec4(1.,1.,1.,0.);
  #ifdef INST
  vTint=iCol*vec4(2.,2.,2.,1.);
  #endif
  // city windows: a few are lit, the rest flash when the wave reaches the house. Window number is in the glass color's blue, white always waits for the wave
  if(uPane.w>0.&&vMat==24.&&floor(aBake.z*255.+.5)==2.){
    #ifdef INST
    vec2 home=iPos.xz;
    #else
    vec2 home=(modelMatrix*vec4(position.w*${UNIT_GLSL()},0.,aUvw.w*${UNIT_GLSL()},1.)).xz;
    #endif
    float id=floor((1.-aCol.b)*255.+.5),t=fract(sin(dot(vec3(floor(home*4.+.5),id),vec3(12.9898,78.233,37.719)))*43.7585),d=uPane.z-distance(home,uPane.xy)-5.*t;
    vTint=vec4(id>0.&&t<uPane.w?1.:smoothstep(-1.,1.,d)*(1.+1.3*exp(-d*d*.06)),0.,0.,-1.);}
  vLamp=lamps(vWp,vNor)*smoothstep(.15,.75,aBake.x);vBake.w=vBake.w+floor(aCol.a*255.+.5)*2.;
  #ifdef NEARER
  gl_Position=projectionMatrix*viewMatrix*vec4(vWp+normalize(uEye-vWp)*NEARER,1.);
  #else
  gl_Position=projectionMatrix*viewMatrix*vec4(vWp,1.);
  #endif
  #if FADE==2||FADE==4
  sharpen();
  #endif
  #if FADE>0
  #ifdef INST
  fade(iPos.xz);
  #else
  fade((modelMatrix*vec4(position.w*${UNIT_GLSL()},0.,aUvw.w*${UNIT_GLSL()},1.)).xz);
  #endif
  #endif
}
`;

const PAINT = `
uniform highp sampler2DArray tPaint,tBump;uniform sampler2D tNoise;${materialTable()}uniform vec3 uTone[8]; // water: depth, shallows, streaks, foam; moss dark, light; mushroom below, above
vec3 aoTint(vec3 t,float ao){return mix(t,vec3(1.),smoothstep(.12,.85,ao));}
`;

// Hero handiwork: embroidery, knit, stitching, engraving, face, eyes. Takes fractions of a percent of the frame.
const CRAFT = `
float gB=0.; // height of threads and stitches, meters: the normal tilts by it
float ln(float d,float w,float a){return 1.-smoothstep(w-a,w+a,abs(d));}
float petal(vec2 p,float r,float d){p=abs(p);float b=sqrt(r*r-d*d);return((p.y-b)*d>p.x*b)?length(p-vec2(0.,b)):length(p-vec2(-d,0.))-r;}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
void stitch(inout vec3 c,float d,float al,float a){float gv=ln(d-.0105,.0042,a);c*=1.-.45*gv;gB+=.0014*ln(d-.0105,.0021,a)-.0012*gv;float f=abs(fract(al/.0135)-.5);c=mix(c,vec3(.7,.48,.24),ln(d-.0105,.0021,a)*(1.-smoothstep(.33,.33+a/.0135,f)));}
vec4 band(vec2 q,float a,float kind){ // embroidered border: q.x along the edge, q.y from the edge, meters
  vec3 gold=vec3(.80,.43,.085),cream=vec3(.86,.68,.40),teal=vec3(.10,.40,.40);float nf=1.-smoothstep(.0008,.002,a);
  float on=smoothstep(.0205-a,.0205+a,q.y)*(1.-smoothstep(.0815-a,.0815+a,q.y));vec4 o=vec4(0.);
  float th=mix(1.,.55+.7*(sin((q.x+q.y*.55)*700.)*.5+.5),nf);
  if(kind<1.5)o=mix(o,vec4(gold*th,1.),1.-smoothstep(.0145-a,.0145+a,q.y));
  o=mix(o,vec4(gold*th,1.),max(ln(q.y-.0215,.0031,a),ln(q.y-.0805,.0031,a)));
  float x=q.x/.088,f=fract(x)-.5,sg=f>0.?1.:-1.;o=mix(o,vec4(cream,1.),ln((q.y-.051-.0105*sin(x*6.2832))*.8,.0021,a));
  for(int k=0;k<2;k++){float sd=k==0?-1.:1.;vec2 d=rot(sd*sg*.95)*vec2((f-sg*.25-sd*.085)*.088,q.y-(.051-sg*.002));o=mix(o,vec4(mix(teal,vec3(.17,.52,.44),.5+.5*sg)*mix(1.,th,.6),1.),1.-smoothstep(-a,a,petal(d,.0125,.0072)));}
  vec2 d=vec2((f-sg*.25)*.088,q.y-(.051+sg*.017));float r=length(d),pt=.0088+.0024*cos(atan(d.y,d.x)*5.);
  o=mix(o,vec4(mix(cream,gold,step(.5,fract(x+.5))),1.),1.-smoothstep(pt-a,pt+a,r));o=mix(o,vec4(.62,.13,.07,1.),1.-smoothstep(.0032-a,.0032+a,r));
  float g=(fract(q.x/.022)-.5)*.022,y=q.y-.0885;o=mix(o,vec4(gold,1.),1.-smoothstep(-a,a,max(abs(g)*1.25+y*.75-.0062,-y-.002)));
  vec3 back=kind>.5&&kind<1.5?vec3(.022,.05,.07):vec3(.20,.022,.028);return vec4(mix(back,o.rgb,o.a),max(o.a,on*.76));}
void felt(inout vec3 c,inout float rough,vec2 q,float ed,float cv,float ao,float kind,float d,float al,bool inner,float px){
  vec4 P=texture(tPaint,vec3(q,3.));c*=P.rgb*2.;vec4 e=vec4(0.);if(d<.1&&!inner)e=band(vec2(al,d),px*.8+.0003,kind);c=mix(c,e.rgb,e.a);
  c=mix(c,c*1.32+vec3(.035,.018,.008),smoothstep(.12,.9,ed+(P.a-.5)*.4)*.6*(1.-e.a*.4));c*=mix(vec3(.30,.13,.24),vec3(1.),smoothstep(.05,.92,ao-cv*.22));rough=mix(.93,.62,e.a);}
void hide(inout vec3 c,vec2 q,float ed,float ao){vec3 b=c;vec4 P=texture(tPaint,vec3(q,4.));c*=P.rgb*2.;c=mix(c,b*1.6+vec3(.05,.026,.01),smoothstep(.3,.95,ed+(P.a-.5)*.8)*.5);c*=mix(vec3(.25,.15,.2),vec3(1.),smoothstep(.08,.85,ao));}
bool craft(inout vec3 c,inout vec3 em,inout float rough,inout float metal,int id,vec3 p,float ao,float ed,float cv,vec3 gn){
  float px=length(fwidth(p)),a=px*.8+.0003;
  if(id==2){bool in1=!gl_FrontFacing;if(in1)c=vec3(.13,.02,.035);vec2 h=p.z<p.y?vec2(p.y+.03,p.z):p.xy;felt(c,rough,p.xy,ed,cv,ao,0.,h.y,h.x,in1,length(fwidth(p.xy)));return true;}
  if(id==15){float dz=.156-.14*p.y-.07*smoothstep(-.03,-.2,p.y)-p.z,al=atan(p.x,p.y+.02)*.27;bool in1=length((p-vec3(0.,.012,-.03))/vec3(.238,.283,.257))<1.05&&dz>.045;
    float rad=(length(vec2(p.x/.238,(p.y+.02)/.279))-1.)*.25,rl=in1?0.:smoothstep(.05,.044,dz);if(in1)c=vec3(.15,.024,.035);c=mix(c,vec3(.72,.16,.055),rl*.75);felt(c,rough,vec2(al*1.4,p.z),ed,cv,ao,2.,max(dz-.0335,0.),al,in1,px);
    float w=abs(fract((al+rad*.35)/.024)-.5)*.024;c=mix(c,vec3(.80,.45,.1)*mix(.5,1.,ao),(1.-smoothstep(.0021-a,.0021+a,w))*rl);
    if(dz>.135&&!in1&&p.y>0.){float xs=p.x-.035*smoothstep(-.33,-.47,p.z);c=mix(c,vec3(.80,.45,.1),ln(abs(xs)-.0135,.0019,a)*(1.-smoothstep(.32,.36,abs(fract(p.z/.017)-.5)))*.95);}return true;}
  if(id==16){float al=atan(p.x,p.z)*.27;felt(c,rough,vec2(al,p.y),ed,cv,ao,1.,p.y<.12?max(p.y,0.)*1.15:.5,al,false,length(fwidth(p.xz))*2.+fwidth(p.y));return true;}
  if(id==17){vec2 q=p.xy;px=length(fwidth(q));vec2 k=q/vec2(.0165,.0125);float fx=fract(k.x)-.5,yy=fract(k.y+abs(fx)*1.25),u=(abs(fx)-.25)/.25,h=sqrt(max(0.,1.-u*u))*mix(.62,1.,sin(yy*3.1416)),nf=1.-smoothstep(.0014,.0042,px),gr=smoothstep(.86,1.,abs(fract(q.x/.066+.25)-.5)*2.);
    if(p.z>.0005&&p.z<7.9){float m=step(.05,p.z)*step(p.z,.064),s=step(.022,p.z)*step(p.z,.036)+m+step(.078,p.z)*step(p.z,.092);c=mix(c,mix(vec3(.86,.68,.4),vec3(.74,.18,.09),m),clamp(s,0.,1.));}
    c*=texture(tPaint,vec3(q,3.)).rgb*2.*mix(1.,mix(.42,1.2,h),nf)*mix(1.,.62,gr*mix(.5,1.,nf));c=mix(c,c*1.3+vec3(.04,.025,0.),smoothstep(.1,.8,ed)*.5);c*=mix(vec3(.5,.27,.15),vec3(1.),smoothstep(0.,.7,mix(1.,ao,.72)-cv*.2));rough=.95;gB=(h*.0022-gr*.002)*(1.-smoothstep(.0012,.0036,px));return true;}
  if(id==19){vec2 q=p.xy;a=length(fwidth(q))*.8+.0003;hide(c,q,ed,ao);stitch(c,p.y,p.x,a);
    if(p.z>.5){vec2 e=q-vec2(0.,.078);float r=length(e),an=atan(e.x,e.y),l=ln(r-.026,.0013,a)+ln(r-.0305,.0009,a)+(1.-smoothstep(0.,.0025+a,abs(abs(fract(an/.7854+.5)-.5)*r*.7854)-.0012))*step(.012,r)*step(r,.022)+1.-smoothstep(-a,a,petal(e,.0105,.0055));c*=1.-.5*clamp(l,0.,1.);}rough=.6;return true;}
  if(id==22||id==23){bool b=id==22;float al=b?atan(p.x,p.z)*.13:atan(p.y,p.z+.075)*.1,d=b?p.y+.045:p.x+.252;hide(c,vec2(al,d)*1.3,ed,ao);stitch(c,abs(d-(b?0.:.006)),al,a);
    float y=d-(b?.052:.05),dm=abs(fract(al/.034)-.5)*.034+abs(y);c=mix(c,c*vec3(.48,.42,.42),clamp(ln(dm-.0125,.0013,a)+1.-smoothstep(.0042-a,.0042+a,dm)+ln(abs(y)-.0185,.0011,a),0.,1.));rough=.6;return true;}
  if(id==18){vec2 q=gn.z>gn.x&&gn.z>gn.y?p.xy:gn.y>gn.x?p.xz:p.zy;a=length(fwidth(q))*.8+.00035;float s=abs(p.x),l=0.;bool fz=gn.z>.93||gn.y>.93;
    if(fz&&s>.235){vec2 e=vec2(s-.325,q.y),b=abs(e)-vec2(.058,.092);float r=length(max(b,0.))+min(max(b.x,b.y),0.),in1=step(r,-.014),ph=e.y*64.1141;l=ln(r,.0022,a)+ln(r+.0095,.0011,a)+in1*(ln((e.x-.024*sin(ph))*.62,.0027,a)+ln((e.x+.024*sin(ph))*.62,.0027,a));vec2 k=vec2(e.x,(fract(e.y/.049+.5)-.5)*.049);l+=in1*(1.-smoothstep(.0045-a,.0045+a,abs(k.x)+abs(k.y)));}
    if(fz&&s<.15){vec2 e=abs(q),b=e-vec2(.128,.1);float r=length(max(b,0.))+min(max(b.x,b.y),0.),t=e.x+e.y-.188;l=ln(r,.0018,a)+step(r,-.004)*(ln(t,.0016,a)+ln(t+.012,.001,a));}
    if(gn.x>.93){vec2 e=abs(q);float oc=max(max(e.x,e.y),(e.x+e.y)*.78),r=length(q);l=ln(oc-.118,.0026,a)+ln(oc-.106,.0012,a)+ln(r-.03,.0022,a);l+=(1.-smoothstep(-a,a,abs(fract(atan(q.y,q.x)/.7854+.5)-.5)*.7854*r-.0105*(1.-(r-.04)/.055)))*step(.038,r)*step(r,.094);}
    l=clamp(l,0.,1.);vec3 b=c;vec4 P=texture(tPaint,vec3(q,5.));c*=P.rgb*2.;float gr=smoothstep(.8,.2,ao+(P.a-.5)*.5);c=mix(c,vec3(.17,.08,.05),gr*.7);c=mix(c,b*1.4+.12,smoothstep(.25,.6,ed+(P.a-.5)*.5)*.8);c=mix(c,vec3(.86,.50,.13),l*.94);
    metal=mix(.88,.25,gr);rough=clamp(.5+gr*.3-l*.12,.25,1.);c*=mix(.35,1.,smoothstep(.05,.8,ao));return true;}
  if(id==5){float x=abs(p.x),f=step(.05,p.z);vec2 b=vec2(x-.132,p.y+.07)/vec2(.05,.036);c=mix(c,vec3(.93,.33,.2),exp(-dot(b,b))*.6*f);vec3 nz=(p-vec3(0.,-.05,.232))/vec3(.028,.024,.03);c=mix(c,vec3(.94,.38,.25),exp(-dot(nz,nz))*.32);
    vec2 so=vec2(x-.1,p.y-.066)/vec2(.06,.028);c=mix(c,c*vec3(.86,.6,.54),exp(-dot(so,so))*.42*f);a=length(fwidth(p.xy))*.7+.0003;float dy=p.y+.1395-cv*x*x*20.,wx=x/.046,fr=step(.1,p.z);
    float lo=exp(-pow(abs(dy+.0085)/.0085,2.))*smoothstep(.04,.012,x),hi=exp(-pow(abs(dy-.0055)/.0055,2.))*smoothstep(.042,.014,x);c=mix(c,vec3(.80,.27,.21),max(lo*.46,hi*.42)*fr);
    c=mix(c,vec3(.33,.075,.065),ln(dy,mix(.0025,.0008,clamp(wx*wx,0.,1.)),a)*smoothstep(1.06,.94,wx)*fr*.86);vec2 dm=vec2(x-.05,dy-.001)/.006;c=mix(c,c*vec3(.82,.55,.5),exp(-dot(dm,dm))*.55*fr);
    c*=mix(vec3(.62,.36,.33),vec3(1.),smoothstep(0.,.72,ao));rough=.62;em=c*vec3(1.,.8,.68)*.045;return true;}
  if(id==11){vec2 e=p.xy;float r=length(e/vec2(.70,.735)),aa=fwidth(r)*.9,an=atan(e.y,e.x);vec3 wh=mix(vec3(.93,.89,.85),vec3(.72,.56,.55),smoothstep(.72,1.25,length(e)));
    vec3 ir=mix(vec3(.17,.62,.60),vec3(.018,.13,.19),smoothstep(-.55,.5,e.y));ir=mix(ir,vec3(.50,.92,.74),smoothstep(.75,.3,length((e-vec2(0.,-.32))/vec2(.5,.3)))*.55);ir*=.88+.2*sin(an*23.)*smoothstep(.4,.8,r);ir=mix(ir,vec3(.012,.05,.08),smoothstep(.8,.97,r));
    c=mix(ir,wh,smoothstep(1.-aa,1.+aa,r));c=mix(vec3(.012,.008,.02),c,smoothstep(1.-aa*2.,1.+aa*2.,length(e/vec2(.33,.37))));c*=mix(.42,1.,smoothstep(.62,.12,p.z));
    float hl=max(1.-smoothstep(1.-aa*3.,1.+aa*3.,length((e-vec2(.17,.24))/vec2(.17,.19))),.8*(1.-smoothstep(1.-aa*5.,1.+aa*5.,length((e-vec2(-.24,-.27))/vec2(.085,.095)))));c=mix(c,vec3(1.,.97,.9),hl);em=vec3(1.,.95,.86)*hl*.75+ir*step(r,1.)*.14*(1.-hl);rough=.22;return true;}
  return false;}
`;

export const SOLID_FS = HEAD + LIGHT + PAINT + `
#ifdef HERO
${CRAFT}
#endif
uniform vec4 uRim;uniform vec3 uGlow[8],uPaneOff,uPaneOn,uMoon;uniform float uDetail,uEnv;uniform samplerCube tEnv;
in vec3 vWp,vNor,vUvw,vCol,vLamp;in vec4 vBake;in vec4 vTint;in float vMat;
out vec4 o;
#if FADE==2||FADE==4
in float vFade;
// through a faded obstacle neither relief nor soft shadow edge shows
#define KEEN smoothstep(.4,.8,vFade)
#define CLEAR (SOFT&&vFade>.4)
#else
const float vFade=1.;
#define KEEN 1.
#define CLEAR SOFT
#endif
void main(){
  vec3 V=uEye-vWp;float dist=length(V);V/=dist;float ao=vBake.x,ed=vBake.y,fog=fogOf(vWp);
  int vId=int(vMat+.5);
  if(vId==24){int k=int(vBake.z*255.+.5);vec3 g=vCol*uGlow[k];if(vTint.w<-.5)g=vCol*mix(uPaneOff,uPaneOn,min(vTint.x,1.))*max(vTint.x,1.);
    #if defined(CHAR)&&!defined(HERO)
    if(k==0)g*=1.+.25*uRim.a; // foe eyes: how it is found in the dark
    #endif
    if(k==3){vec3 n=normalize(vNor);float h=max(dot(n,normalize(V+uSunDir)),0.);g*=mix(.25+1.9*max(dot(n,uSunDir),0.)+.5*max(n.y,0.)+9.*pow(h,60.)+1.2*pow(1.-max(dot(n,V),0.),3.),1.,uWarm);} // dead lens: glass, not a flat blot
    // on a transparent obstacle the glow itself fades too: alpha has little share, windows are brighter than white and would hang in air
    o=vec4(mix(g*vFade,uFogCol,fog*.6),vFade);return;}
  float thin=smoothstep(.12,.55,fwidth(vBake.y));ed*=1.-thin;ao=mix(ao,max(ao,.7),max(thin,smoothstep(.15,.6,fwidth(vBake.x)))); // edge and crack thinner than a pixel flicker as dots
  float gl=floor(vBake.w*.5),moss=vBake.w-gl*2.;
  vec3 N=normalize(vNor),c=vCol*vTint.rgb,em=vec3(0.);
  #ifdef HERO
  if(!gl_FrontFacing)N=-N;
  #endif
  vec4 A=MAT[vId*4],B=MAT[vId*4+1],C=MAT[vId*4+2],D=MAT[vId*4+3];float rough=C.z,metal=C.w;
  vec3 dx=dFdx(vUvw),dy=dFdy(vUvw),gn=abs(normalize(cross(dx,dy)+1e-12));bool done=false;
  #ifdef HERO
  done=craft(c,em,rough,metal,vId,vUvw,ao,ed,vBake.z,gn);
  #endif
  if(!done){
    bool top=gn.y>gn.x&&gn.y>gn.z;vec2 q=top?vUvw.xz:gn.x>gn.z?vUvw.zy:vUvw.xy;float layer=A.z;
    if(vId==1&&top){layer=2.;q+=.5;}
    vec2 s=layer==2.?vec2(1.):A.xy;
    vec3 base=c;vec4 P=texture(tPaint,vec3(q*s,layer));
    if(vId==14){float h=clamp((vUvw.y-.33)/.26,0.,1.);vec3 hi=uTone[7];c=mix(uTone[6],hi,smoothstep(0.,.8,h+(P.a-.5)*.35));base=hi;if(vUvw.y<.34)c=mix(c,vec3(.75,.68,.55),.7);em=hi*.3*(1.-uWarm)*(.35+h);}
    c*=P.rgb*2.;
    if(vId==4){float gr=smoothstep(.85,.25,ao+(P.a-.5)*.5);c=mix(c,base.b>base.r?vec3(.2,.085,.045):vec3(.07,.13,.1),gr*.8);metal=mix(.92,.25,gr);rough=clamp(rough+(P.a-.5)*.3+gr*.35,.18,1.);}
    float w=smoothstep(B.x,B.y,ed+(P.a-.5)*B.z);c=mix(c,base*C.x+B.w*(base+.25)*vec3(.17,.15,.12),w*C.y);rough-=w*.1;
    c*=aoTint(D.rgb,ao+(P.a-.5)*.12);
    if(moss>0.&&vId==1){float m=smoothstep(.86,1.02,N.y*.5+texture(tNoise,vWp.xz*.35).r*.8+(1.-ao)*.25)*.75*moss;
      if(m>0.)c=mix(c,mix(uTone[4],uTone[5]*.9,texture(tNoise,vWp.xz*1.1).b)*(.5+.5*ao),m);}
    else if(moss>0.){float n=texture(tNoise,vWp.xz*.23+vWp.y*.1).r;float m=smoothstep(.62,.74,N.y*.5+(n-.5)*1.5+(P.a-.5)*.3+(1.-ao)*.42+vBake.z*.2+.06)*smoothstep(-.35,.3,N.y)*moss;
      if(m>0.){vec3 g=texture(tPaint,vec3(vWp.xz*.75,9.)).rgb;c=mix(c,mix(uTone[4],uTone[5],smoothstep(.2,.8,g.g))*(.45+.6*ao),m);rough=mix(rough,.97,m);}}
    if(dist<uDetail&&A.w>0.&&KEEN>0.){ // stroke relief: tangents from derivatives
      vec2 dq=vec2(dot(dx,top?vec3(1,0,0):gn.x>gn.z?vec3(0,0,1):vec3(1,0,0)),dot(dx,top?vec3(0,0,1):vec3(0,1,0))),eq=vec2(dot(dy,top?vec3(1,0,0):gn.x>gn.z?vec3(0,0,1):vec3(1,0,0)),dot(dy,top?vec3(0,0,1):vec3(0,1,0)));
      vec3 px=dFdx(vWp),py=dFdy(vWp),r1=cross(py,N),r2=cross(N,px);vec2 b=(texture(tBump,vec3(q*s,layer)).rg*2.-1.)*A.w*KEEN*(1.-smoothstep(uDetail*.7,uDetail,dist));
      float h1=dot(b,dq),h2=dot(b,eq),dt=dot(px,r1);N=normalize(abs(dt)*N-sign(dt)*clamp(h1*r1+h2*r2,-abs(dt),abs(dt)));}
  }
  #ifdef HERO
  {float bx=dFdx(gB),by=dFdy(gB);if(done&&dist<uDetail){vec3 px=dFdx(vWp),py=dFdy(vWp),r1=cross(py,N),r2=cross(N,px);float dt=dot(px,r1),m=.9*(length(px)+length(py));N=normalize(abs(dt)*N-sign(dt)*(clamp(bx,-m,m)*r1+clamp(by,-m,m)*r2));}}
  #endif
  em+=vCol*gl*(4./255.);
  float nl=max(dot(N,uSunDir),0.);if(nl>0.)nl*=sunShade(vWp,normalize(vNor),CLEAR);
  vec3 ld=uLan.xyz-vWp;float ll=length(ld);ld/=ll;vec3 lan=vec3(0.);float ln1=dot(N,ld);
  if(ll<uLan.w&&ln1>0.)lan=uLanCol*lanFall(ll,uLan.w)*ln1*lanShade(-ld*ll,ll,normalize(vNor),CLEAR&&ll<10.); // farther the lantern is weak and edge softness doesn't show
  vec3 dir=uSunCol*nl+lan,col=c*(1.-metal)*(ambient(N)+dir+vLamp*(1.-.6*thin))+.045*ambient(N)*ao+c*vec3(1.,.5,.35)*D.w*.12*dir;
  if((dist<uDetail+6.&&rough<.93)||metal>.3){vec3 F=mix(vec3(.04),c,metal);float a=rough*rough,a2=a*a;vec3 sp=vec3(0.);
    if(nl>0.){float nh=max(dot(N,normalize(V+uSunDir)),0.),d=nh*nh*(a2-1.)+1.;sp=uSunCol*(nl*a2/(d*d));}
    if(lan.r>0.){float nh=max(dot(N,normalize(V+ld)),0.),d=nh*nh*(a2-1.)+1.;sp+=lan*(a2/(d*d));}
    col+=F*sp*(.25/mix(.35,1.,rough));
    float graze=1.-max(dot(N,V),0.),g2=graze*graze;graze*=g2*g2;if(rough<.75)col+=textureLod(tEnv,reflect(-V,N),rough*5.).rgb*uEnv*(F+max(vec3(1.-rough)-F,0.)*graze)*ao;}
  #ifdef CHAR
  float fr=1.-clamp(dot(V,N),0.,1.);fr*=fr*fr;col+=uRim.rgb*uRim.a*fr*smoothstep(-.2,.7,N.y+.25)*(.25+c)*ao;
  // moon behind: thin rim on the silhouette's upper edge. Normal without relief, or the rim breaks into strokes
  {vec3 G=normalize(vNor);col+=uRim.rgb*uRim.a*smoothstep(.34,.86,1.-abs(dot(V,G)))*smoothstep(-.1,.55,dot(G,uMoon))*(vec3(.3,.27,.42)+.8*c)*mix(.4,1.,ao);
  #ifndef HERO
  col+=(c+vec3(.045,.028,.1))*(.4+uRim.rgb)*uRim.a*smoothstep(-.1,1.,G.y)*(vId==8?.65:.46)*ao/(1.+5.*dot(col,vec3(.3,.6,.1))); // top lighter, horns brightest
  #endif
  }
  // hit: light lies on the paint, features readable. Warms the hero, brightens the foe with its own color
  #ifdef HERO
  col+=vTint.a*(c*vec3(1.15,.5,.2)+vec3(.95,.4,.13)*fr)*ao;
  #else
  col=mix(col,(c*2.4+.12+.9*fr)*vec3(1.2,1.1,1.)*(.35+.65*ao),vTint.a);
  #endif
  #endif
  o=vec4(min(mix(col+em*vFade,uFogCol,fog),vec3(60.)),vFade);}
`;

export const LEAF_VS = HEAD + LIGHT + PLACE + `
#ifdef THIN
uniform float uDot;
#endif
in vec4 aCol,aUvw;
out vec3 vCol,vLight;out vec4 vUv;out float vMat;
void main(){
  vec3 p,n;place(p,n);vCol=aCol.rgb*aCol.rgb*iCol.rgb*2.;vMat=floor(aBake.w*255.+.5);if(vMat<1.5)vCol*=.42; // the trunk under the branches is in shade
  vUv=vec4(aUvw.xy*${UNIT_GLSL()},aBake.xy);
  vec3 dir=uSunCol*max(dot(n,uSunDir),0.)*sunShade(p,n,SOFT);
  vec3 ld=uLan.xyz-p;float ll=length(ld);if(ll<uLan.w){float k=dot(n,ld/ll);if(k>0.)dir+=uLanCol*lanFall(ll,uLan.w)*k*lanShade(-ld,ll,n,false);}
  vLight=ambient(n)+dir*vec3(1.03,1.015,1.01)+lamps(p,n);float f=fogOf(p);vLight=vLight*(1.-f);
  #ifdef THIN
  // a blade of grass edge-on or far, thinner than a screen point, would break into dots
  vec3 d=turn(iRot,vec3(aUvw.z,0.,aUvw.w)*(${UNIT_GLSL()}*iPos.w)),e=p-uEye,s=normalize(vec3(-e.z,0.,e.x));float v=dot(d,s),m=uDot*dot(e,uGaze);
  if(abs(v)<m&&dot(d,d)>0.)p+=s*(v<0.?abs(v)-m:m-v);
  #endif
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);vFog=f;
  #if FADE==2||FADE==4
  sharpen();
  #endif
  #if FADE>0
  fade(iPos.xz);
  #endif
}
`.replace('out float vMat;', 'out float vFog;out float vMat;');

export const LEAF_FS = HEAD + PAINT + `
uniform vec3 uFogCol;in vec3 vCol,vLight;in vec4 vUv;in float vFog;in float vMat;out vec4 o;
#if FADE==2||FADE==4
in float vFade;
#else
const float vFade=1.;
#endif
void main(){
  int vId=int(vMat+.5);vec4 A=MAT[vId*4],B=MAT[vId*4+1],C=MAT[vId*4+2],D=MAT[vId*4+3];
  vec4 P=texture(tPaint,vec3(vUv.xy*A.xy,A.z));vec3 c=vCol*P.rgb*2.;
  c=mix(c,vCol*C.x+B.w*vec3(.06,.07,.01),smoothstep(B.x,B.y,vUv.w+(P.a-.5)*B.z)*C.y);c*=aoTint(D.rgb,vUv.z);
  o=vec4((c+.02)*vLight+uFogCol*vFog,vFade);}
`;

export const GROUND_VS = HEAD + LIGHT + `
in vec4 position,normal,aBake,aUvw;uniform mat4 projectionMatrix,viewMatrix,modelMatrix;
out vec3 vWp,vNor,vMask,vLamp;out vec3 vBake;
void main(){vWp=(modelMatrix*vec4(position.xyz*${UNIT_GLSL()},1.)).xyz;vNor=normalize(normal.xyz);vMask=aUvw.xyz*${UNIT_GLSL()};vBake=aBake.xyz;vLamp=lamps(vWp,vNor);gl_Position=projectionMatrix*viewMatrix*vec4(vWp,1.);}
`;
export const GROUND_FS = HEAD + LIGHT + PAINT + `
uniform vec3 uSoil[8];uniform float uDetail;
in vec3 vWp,vNor,vMask,vLamp;in vec3 vBake;out vec4 o;
void main(){
  vec2 p=vWp.xz;float ao=vBake.x,ed=vBake.y,cv=vBake.z,dP=vMask.x,dS=vMask.y,dT=vMask.z,dist=length(uEye-vWp);
  vec4 n=texture(tNoise,p*.045),m=texture(tNoise,p*.19+.3),G=texture(tPaint,vec3(p*.25,13.));float f=G.a;vec3 N=normalize(vNor);
  vec3 g=mix(uSoil[0],uSoil[1],smoothstep(.38,.62,n.r));g=mix(g,uSoil[2],smoothstep(.52,.3,m.r)*.7);g=mix(g,uSoil[3],smoothstep(.56,.72,m.r)*.55);
  g*=mix(.72,1.28,m.g)*G.rgb*2.;g=mix(g,g*1.5+vec3(.03,.03,0.),smoothstep(.15,.7,ed+(f-.5)*.5)*.5);
  float edge=1.03+(texture(tNoise,p*.12+.7).r-.5)*1.5+(f-.5)*.3,e2=2.75+(m.r-.5)*1.6+(f-.5)*.3,w=.035+fwidth(dP);
  float pt=max(smoothstep(edge+w,edge-w,dP),smoothstep(e2+w,e2-w,dT)),bw=1.22+(f-.5)*.22+(m.r-.5)*.3,bk=smoothstep(bw+.05,bw-.05,dS);vec3 c=g;
  float gl=(1.-pt)*smoothstep(edge+.24,edge,dP);c=mix(c,c*1.3+vec3(.02,.03,0.),gl*.5);
  if(max(pt,bk)>.001){vec4 S=texture(tPaint,vec3(p*.5,14.));vec3 d=mix(uSoil[4],uSoil[5],smoothstep(.25,.75,S.a));d=mix(d,d*vec3(.72,.7,.78),smoothstep(.55,.35,m.r))*S.rgb*2.;d*=mix(1.,1.32,smoothstep(.15,.8,ed+(f-.5)*.5));
    float lip=max(smoothstep(edge-.2,edge,dP)*step(dP,edge+w),smoothstep(e2-.22,e2,dT)*step(dT,e2+w));d*=1.-.5*lip;
    vec3 mud=mix(uSoil[6],uSoil[7],S.a)*S.rgb*2.;mud=mix(mud*vec3(.42,.5,.62),mud,smoothstep(-.44,-.2,vWp.y+(f-.5)*.1));c=mix(mix(c,d,pt),mud,bk);}
  c*=mix(vec3(.45,.5,.62),vec3(1.),smoothstep(.1,.8,ao-cv*.25));
  if(dist<uDetail){vec2 b=max(pt,bk)>.5?(texture(tBump,vec3(p*.5,14.)).rg*2.-1.)*.5:(texture(tBump,vec3(p*.25,13.)).rg*2.-1.)*.35;N=normalize(N-vec3(b.x,0.,b.y)*(1.-smoothstep(uDetail*.7,uDetail,dist)));}
  vec3 dir=uSunCol*max(dot(N,uSunDir),0.)*mix(1.,sunShade(vWp,vNor,SOFT),uShade),ld=uLan.xyz-vWp;float ll=length(ld);
  if(ll<uLan.w)dir+=uLanCol*lanFall(ll,uLan.w)*max(dot(N,ld/ll),0.)*lanShade(-ld,ll,vNor,SOFT);
  o=vec4(mix((c+.02)*(ambient(N)+dir+vLamp),uFogCol,fogOf(vWp)),1.);}
`;

/** Start of any layer (addLayer): uTime, uWarm, uEye, ambient(n), falloff, lamps(p, n), sunShade, lanShade, fogOf, tNoise, tPaint. */
export const LAYER_GLSL = HEAD + LIGHT + PAINT;
/** Only for layers with depth: true. sceneZ() is the view distance to what's already drawn in this pixel, layerZ(p) to the layer point. */
export const DEPTH_GLSL = `uniform highp sampler2D tDepth;uniform vec2 uNear,uPixel;
float sceneZ(){float d=texture(tDepth,gl_FragCoord.xy*uPixel).x;return uNear.x*uNear.y/(uNear.y-d*(uNear.y-uNear.x));}
float layerZ(vec3 p){return dot(p-uEye,uGaze);}
`;

/** Beams and fog planes: fade where they touch things and near the camera, instead of cutting straight. */
/** Spot under a living one: darkens the ground so the body stands on it and separates from it. */
export const SPOT_VS = 'in vec3 position;in vec4 iPos;out vec2 q;uniform mat4 projectionMatrix,viewMatrix;void main(){q=position.xy;gl_Position=projectionMatrix*viewMatrix*vec4(iPos.x+q.x*iPos.w,iPos.y+.03,iPos.z+q.y*iPos.w,1.);gl_Position.z-=.0009*gl_Position.w;}';
export const SPOT_FS = 'precision highp float;in vec2 q;out vec4 o;void main(){float d=max(1.-dot(q,q),0.);o=vec4(0.,0.,0.,.82*d*d*(3.-2.*d));}';
export const FX_VS = 'in vec3 position;in vec4 rgba;out vec3 c,p;uniform mat4 projectionMatrix,viewMatrix;void main(){c=rgba.rgb*rgba.a;p=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}';
export const FX_FS = 'precision highp float;uniform vec3 uEye,uGaze;' + DEPTH_GLSL + 'in vec3 c,p;out vec4 o;void main(){float gap=sceneZ()-layerZ(p);\n#ifdef LIES\no=vec4(c*smoothstep(-.03,0.,gap),1.);\n#else\no=vec4(c*smoothstep(0.,1.6,gap),1.);\n#endif\n}';

export const WATER_FS = HEAD + LIGHT + PAINT + `
uniform float uEnv;uniform samplerCube tEnv;uniform vec3 uFlow;
in vec3 vWp,vNor,vMask,vLamp;in vec3 vBake;out vec4 o;
void main(){
  vec2 q=vec2(dot(vWp.xz,uFlow.xy)-uTime*uFlow.z,vMask.x);float dp=vMask.y;vec4 a=texture(tNoise,vec2(q.x*.15,q.y*.4)+.2),b=texture(tNoise,vec2(q.x*.21,q.y*.55));
  vec3 c=mix(uTone[1],uTone[0],smoothstep(.02,.42,dp+(a.g-.5)*.2))*mix(.84,1.18,a.g);
  float hl=smoothstep(.62,.7,texture(tNoise,vec2(q.y*.55+b.r*.25,q.x*.09)).a)*smoothstep(.1,.25,dp);c=mix(c,uTone[2],hl*mix(.4,.6,uWarm));
  float fo=smoothstep(.075,.045,dp+(b.r-.5)*.09)+smoothstep(.018,.008,abs(dp-.135+(b.r-.5)*.12))*.75*smoothstep(.35,.6,a.r);fo=clamp(fo,0.,1.);c=mix(c,uTone[3],fo*.8);
  vec3 N=normalize(vec3((b.r-.5)*.5,1.,(a.r-.5)*.5)),V=normalize(uEye-vWp);float sh1=mix(1.,sunShade(vWp,vec3(0.,1.,0.),false),uShade);
  vec3 dir=uSunCol*max(dot(N,uSunDir),0.)*sh1,ld=uLan.xyz-vWp;float ll=length(ld);if(ll<uLan.w)dir+=uLanCol*lanFall(ll,uLan.w)*max(dot(N,ld/ll),0.)*lanShade(-ld,ll,vec3(0.,1.,0.),false);
  float r=mix(mix(.6,.3,uWarm),.8,fo),a2=r*r*r*r,nh=max(dot(N,normalize(V+uSunDir)),0.),d=nh*nh*(a2-1.)+1.;
  vec3 col=c*(ambient(N)+dir+vLamp)+.04*uSunCol*sh1*a2/(d*d)*.35+textureLod(tEnv,reflect(-V,N),r*5.).rgb*uEnv*mix(.35,1.,uWarm)*(.04+.5*pow(1.-max(dot(N,V),0.),5.));
  // lights on water: the streak stretches toward the eye, so the glint is wider vertically
  vec3 R=reflect(-V,normalize(vec3((b.r-.5)*.35,1.,(a.r-.5)*.35)));
  for(int i=0;i<uLamps;i++){ld=uLampPos[i].xyz-vWp;ll=length(ld);float w=uLampPos[i].w*1.6;if(ll<w){vec3 h=(ld/ll-R)*vec3(1.,.55,.55);col+=uLampCol[i].rgb*falloff(ll,w)*exp(-dot(h,h)*9.)*.35;}}
  ld=uLan.xyz-vWp;ll=length(ld);if(ll<uLan.w){vec3 h=(ld/ll-R)*vec3(1.,.55,.55);col+=uLanCol*lanFall(ll,uLan.w)*exp(-dot(h,h)*9.)*.2;}
  o=vec4(mix(col,uFogCol,fogOf(vWp)),smoothstep(-.01,.015,dp)*mix(.86,.97,smoothstep(0.,.35,dp)));}
`;

export const GLASS_FS = HEAD + `
uniform vec3 uGlow[8];in vec3 vWp,vNor,vUvw,vCol,vLamp;in vec4 vBake;in vec4 vTint;in float vMat;out vec4 o;
#if FADE==3
in float vFade;
#else
const float vFade=1.;
#endif
void main(){int k=int(vBake.z*255.+.5);float f=1.-abs(dot(normalize(vNor),normalize(uEye-vWp)));o=vec4(uGlow[k]*.06*(.6+f)+vec3(.01,.015,.03),vFade);}
`;

// Outline: the same mesh inflated along normals by the same width in screen points, backfaces shown. Own depth, so in a crowd each one is outlined.
export const LINE_VS = HEAD + PLACE + `uniform vec2 uLine;
void main(){vec3 p,n;place(p,n);mat4 m=projectionMatrix*viewMatrix;gl_Position=m*vec4(p,1.);
  vec4 q=m*vec4(p+n*.05,1.);vec2 d=(q.xy/q.w-gl_Position.xy/gl_Position.w)/uLine;gl_Position.xy+=d/max(length(d),.0001)*uLine*gl_Position.w;
  // slightly farther from the eye: folds inside the silhouette are hidden by the body, the rim remains
  q=m*vec4(p+normalize(p-uEye)*.16,1.);gl_Position.z=q.z/q.w*gl_Position.w;}`;
export const LINE_FS = 'precision highp float;uniform vec3 uLineCol;out vec4 o;void main(){o=vec4(uLineCol,1.);}';

// Shadows. Sun: ordinary map. Lantern: angle unwrap with half a radian margin past the seam. A prop unwraps whole
// from its pivot, and a triangle the lantern still tore (lantern inside the prop) is discarded per pixel.
export const SUN_SHADOW_VS = HEAD + PLACE + `void main(){vec3 p,n;place(p,n);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);if(int(aBake.w*255.+.5)==24)gl_Position=vec4(2.,2.,2.,1.);}`;
export const LAN_SHADOW_VS = HEAD + PLACE + `uniform vec4 uLan;in vec4 aUvw;out vec3 vD;
void main(){vec3 p,n;place(p,n);vD=p-uLan.xyz;float l=length(vD);
  #ifdef INST
  vec2 a=iPos.xz;
  #else
  vec2 a=(modelMatrix*vec4(position.w*${UNIT_GLSL()},0.,aUvw.w*${UNIT_GLSL()},1.)).xz;
  #endif
  a-=uLan.xz;float c=atan(a.x,a.y),t=atan(vD.x,vD.z)-c;t+=c-6.2831853*floor(t/6.2831853+.5);
  gl_Position=vec4(t/3.6415927,vD.y/l,l/uLan.w*2.-1.,1.);if(int(aBake.w*255.+.5)==24)gl_Position=vec4(2.,2.,2.,1.);}`;
export const LAN_SHADOW_FS = `precision highp float;in vec3 vD;uniform vec2 uLanSize;out vec4 o;void main(){float x=(gl_FragCoord.x/uLanSize.x*2.-1.)*3.6415927,e=abs(atan(vD.x,vD.z)-x);if(min(e,abs(6.2831853-e))>.35||dot(vD,vD)<.09)discard;o=vec4(1.);}`;
export const DEPTH_FS = `precision highp float;out vec4 o;void main(){o=vec4(1.);}`;
