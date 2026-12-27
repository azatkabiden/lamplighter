// Layer shaders. Common blending: color is premultiplied by density, glow doesn't dim what's under it. No discard.
import { GLYPHS } from './atlas.ts';
import { INK_NAMES } from './inks.ts';
import { RAYS } from './shade.ts';

/** How many bodies effects can hold on to at once: the hero and 63 foes, there are never more alive on screen. */
export const ANCHORS = 64;
const HEAD = `precision highp float;precision highp int;
uniform float uTime,uLit,uCalm;uniform vec3 uEye;uniform mat4 projectionMatrix,viewMatrix;
uniform vec4 uHot[${INK_NAMES.length}],uCool[${INK_NAMES.length}],uAnchor[${ANCHORS}];
`;
const VS = HEAD + `
in vec3 position;
out vec4 vHot,vCool;
void ink(float i){int k=int(i+.5);vHot=uHot[k];vCool=uCool[k];if(vHot.w<=0.){vHot.rgb*=uLit;vCool.rgb*=uLit;}vHot.rgb=mix(vHot.rgb,min(vHot.rgb,vec3(1.5)),uCalm);}
// closer to the eye by b meters: grass and bumps do not hide the drawing on the ground
vec4 near(vec3 w,float b){vec4 p=viewMatrix*vec4(w,1.),c=projectionMatrix*p,q=projectionMatrix*vec4(p.xy,p.z+b,1.);c.z=q.z/q.w*c.w;return c;}
vec4 cell(float i){int k=int(i+.5);if(k<16)return vec4(float(k%8)*.125,float(k/8)*.125,.125,.125);k-=16;return vec4(float(k%4)*.25,.25+float(k/4)*.25,.25,.25);}
vec2 inCell(vec4 c,vec2 q){return c.xy+(.5+q*.485)*c.zw;}
`;
const FS = `precision highp float;precision highp int;uniform float uTime,uCalm,uBold;uniform sampler2D tAtlas,tGrain;
in vec4 vHot,vCool;out vec4 o;
void put(vec3 c,float a){a=clamp(a,0.,1.)*vCool.w;o=vec4(c*a,a*(1.-vHot.w));}
`;

/** Particle: five vec4. Position from birth is computed by formula. */
export const PUFF_VS = VS + `
in vec4 iA,iB,iC,iD,iE; // place, birth | speed, life | size, size, angle, spin | drag, weight, shape, paint | anchor, pull, stretch, floor
out vec2 vUv;out vec3 vK;
void main(){
  float t=uTime-iA.w,k=iB.w<0.?0.:t/iB.w;
  if(iB.w==0.||k<0.||k>=1.){gl_Position=vec4(2.,2.,2.,1.);return;}
  if(iB.w<0.)t=0.;
  float g=iD.x>.01?(1.-exp(-iD.x*t))/iD.x:t;vec3 v=iB.xyz*exp(-iD.x*t),p=iA.xyz+iB.xyz*g;
  p.y-=iD.y*.5*t*t/(1.+iD.x*t*.5);v.y-=iD.y*t;
  if(iD.y<0.)p.xz+=vec2(sin(t*3.1+iC.z*7.),cos(t*2.7+iC.z*5.))*.07*min(t*2.,1.);
  if(iE.x>=0.){vec3 a=uAnchor[int(iE.x+.5)].xyz;if(iE.y>0.){float e=k*k*k;p=mix(p,a+vec3(0.,.85,0.),e);v=mix(v,(a-p)*4.,e);}else p+=a;}
  if(p.y<iE.w){p.y=iE.w;v*=.02;}
  float s=mix(iC.x,iC.y,k);if(iB.w>0.)s*=min(1.,k*9.+.25);
  ink(iD.w);
  vec4 q=viewMatrix*vec4(p,1.);vec2 c=position.xy,up=vec2(0.,1.);float a=iC.z+iC.w*t;
  if(iE.z>0.){vec2 d=(viewMatrix*vec4(v,0.)).xy;float l=length(d);if(l>.01)up=d/l;c.y*=1.+min(iE.z*l,6.);}else up=vec2(-sin(a),cos(a));
  q.xy+=(vec2(up.y,-up.x)*c.x+up*c.y)*s;q.z+=.12;
  // what flies right in front of the hero fades: the hero is always visible
  vec4 h=viewMatrix*vec4(uAnchor[0].xyz+vec3(0.,.95,0.),1.);float shy=q.z>h.z-.3?mix(.3,1.,smoothstep(.35,.95,length((q.xy-h.xy)*vec2(1.,.75)))):1.;
  vK=vec3(iB.w<0.?0.:smoothstep(.35,1.,k)*.96,(1.-k*k*k*k)*shy,iB.w<0.?-.05:.36-k*.95);
  vUv=inCell(cell(iD.z),position.xy);
  gl_Position=projectionMatrix*q;
}`;
export const PUFF_FS = FS + `
in vec2 vUv;in vec3 vK;
void main(){vec3 m=texture(tAtlas,vUv).rgb;float e=vK.x,a=smoothstep(e,e+.3,m.r*(1.-.25*e)+(m.b-.5)*.55*e*step(.02,m.r))*mix(m.r,1.,step(.55,m.r)*.35)*vK.y;put(mix(vCool.rgb,vHot.rgb,clamp(m.g+vK.z,0.,1.)),a);}`;

/** Ground drawing: four vec4. */
export const MARK_VS = VS + `
in vec4 iA,iB,iC,iD; // place, angle | size, size, birth, life | shape, paint, anchor, spin | strength, 0 0 0
out vec2 vUv;out vec3 vK;
void main(){
  float t=uTime-iB.z,k=iB.w<0.?0.:t/iB.w;
  if(k<0.||k>=1.){gl_Position=vec4(2.,2.,2.,1.);return;}
  float s=mix(iB.x,iB.y,1.-pow(1.-k,3.)),a=iA.w+iC.w*(iB.w<0.?uTime:t),c=cos(a),n=sin(a);vec3 p=iA.xyz;if(iC.z>=0.)p+=uAnchor[int(iC.z+.5)].xyz;
  ink(iC.y);p.xz+=vec2(position.x*c-position.y*n,position.x*n+position.y*c)*s;p.y+=.05;
  vK=vec3(iB.w<0.?0.:smoothstep(.45,1.,k)*.96,iD.x*(1.-k*k*k),iB.w<0.?0.:.25-k*.7);
  vUv=inCell(cell(iC.x),position.xy);
  gl_Position=near(p,.32);
}`;
export const MARK_FS = PUFF_FS;

/** Strip of 64 segments, one for zones, strokes and beams: x along 0…1, y across 0…1. */
export const ZONE_VS = VS + `
in vec4 iA,iB,iC,iD; // place, angle | kind, r, r0 or 0, angle or width | fill, strength, pattern, flash | inside, outline, outline kind, wall shadow row + 1
out vec2 vP,vW;out vec2 vMid;out vec4 vB,vC,vD,vEdge,vDim;
const float M=.16;
void main(){
  ink(iD.x);int k=int(iD.y+.5);vEdge=uHot[k];vDim=uCool[k];vB=iB;vC=iC;vD=iD;vMid=iA.xz;vec2 q=position.xy;
  if(iB.x>3.5)vP=vec2(mix(-M-iB.w*.5,iB.y+M+iB.w*.5,q.x),(q.y-.5)*(iB.w+2.*M));
  else if(iB.x>2.5)vP=vec2(mix(-M,iB.y+M,q.x),(q.y-.5)*(iB.w+2.*M));
  else{float full=step(6.27,iB.w),r0=max(iB.z-M,0.),r1=iB.y+M,e=full>.5?0.:min(M/max(iB.y*.5,.3),.6),a=mix(-iB.w*.5-e,iB.w*.5+e,q.x),r=mix(r0,r1,q.y);vP=vec2(cos(a),sin(a))*r;
    if(full<.5&&iB.z<=0.)vP-=vec2(M,0.)*(1.-q.y);}
  float c=cos(iA.w),n=sin(iA.w);vW=iA.xz+vec2(vP.x*c-vP.y*n,vP.x*n+vP.y*c);
  gl_Position=near(vec3(vW.x,iA.y+.06,vW.y),.42);
}`;
export const ZONE_FS = FS + `
uniform sampler2D tShade;
in vec2 vP,vW;in vec2 vMid;in vec4 vB,vC,vD,vEdge,vDim;
// how far the zone is open: to the wall along the ray and to the shadow edge sideways, so that the outline runs there too
float ray(int i,int row){i=vB.x>2.5?clamp(i,0,${RAYS - 1}):i&${RAYS - 1};return min(texelFetch(tShade,ivec2(i,row),0).r,99.);}
float open(float sd){
  int row=int(vD.w-.5);float s,far,step1;vec2 d=vW-vMid;
  if(vB.x>2.5){s=vP.y/vB.w+.5;far=vP.x;step1=vB.w/${RAYS}.;}else{s=atan(d.y,d.x)/6.2831853+1.;far=length(d);step1=far*6.2831853/${RAYS}.;}
  float at=s*${RAYS}.-.5,k=fract(at),a=ray(int(floor(at)),row),b=ray(int(floor(at))+1,row),slope=(b-a)/max(vB.x>2.5?step1:min(a,b)*6.2831853/${RAYS}.,1e-3);
  // an even wall between rays is straight, and the shadow edge cuts off at once; wall distance along the normal so the outline doesn't sink at grazing angles; gaps thinner than a palm aren't drawn
  if(abs(b-a)<.6){float v=mix(a,b,k)-far;sd=min(sd,v<0.?v:v/sqrt(1.+slope*slope));}else sd=min(sd,(k<.5?a:b)-far);
  int leap=max(1,int(ceil(.05/max(step1,1e-4))));
  for(int j=-4;j<=4;j++){float d1=ray(int(floor(at+.5))+j*leap,row);if(j!=0&&d1<far-.3)sd=min(sd,(abs(float(j))-.5)*float(leap)*step1-.03);}
  return sd;
}
void over(inout vec4 b,vec3 c,float a,float add){a=clamp(a,0.,1.);b=b*(1.-a*(1.-add))+vec4(c*a,a*(1.-add));}
void main(){
  float sd,t,along,r=vB.y,span;
  if(vB.x>3.5){sd=vB.w*.5-length(vec2(vP.x-clamp(vP.x,0.,r),vP.y));t=vP.x/r;along=vP.x+vP.y;span=r;}
  else if(vB.x>2.5){sd=min(vB.w*.5-abs(vP.y),min(vP.x,r-vP.x));t=vP.x/r;along=vP.x+vP.y;span=r;}
  else{float p=length(vP),h=atan(vP.y,vP.x);sd=r-p;if(vB.z>0.)sd=min(sd,p-vB.z);if(vB.w<6.27)sd=min(sd,p*sin(clamp(vB.w*.5-abs(h),-1.57,1.57)));span=r-vB.z;t=(p-vB.z)/span;along=h*r;}
  vec4 g=texture(tGrain,vW*.22),g2=texture(tGrain,vW*.5+vec2(uTime*.03,-uTime*.05));
  float aa=max(fwidth(sd),.004);if(vD.w>.5&&sd>-.1)sd=open(sd);
  float w=sd+(g.r-.5)*.045-(vD.z>3.5?.075:0.),in1=smoothstep(-aa,aa,w),k=vC.z,p=vC.x,edge=exp(-max(w,0.)*3.2);
  vec4 b=vec4(0.);
  if(vD.z>2.5&&vD.z<3.5){ // shared lane outline: goes under all of its bodies at once
    over(b,vDim.rgb*.12,smoothstep(-.055-aa,-.055+aa,w)*.82,0.);over(b,vEdge.rgb*(.8+.35*g.r),in1,0.);o=b*vC.y;return;
  }
  if(k<.5){ // warning: brush hatching in the filled part, denser at the edge
    float f=smoothstep(p+aa/span,p-aa/span,t),s=abs(fract((vW.x-vW.y)*.95+g.a*.5)-.5)*2.,h=smoothstep(.42,.58,s+(g.b-.5)*.5);
    over(b,vDim.rgb,in1*(.13+.22*edge),0.);over(b,mix(vDim.rgb,vEdge.rgb,.35+.4*h),in1*f*(.3+.24*h+.25*edge),0.);
    over(b,vEdge.rgb*1.25+.15,in1*exp(-abs(t-p)*span*16.)*step(.02,p)*step(p,.999),.3);
    over(b,mix(vEdge.rgb,vec3(1.5,1.1,.75),.6)*mix(1.,.6,uCalm),in1*vC.w*(.3+.4*h)*mix(1.,.55,smoothstep(0.,.5,t)*(1.-edge)),.2);
  }else if(k<1.5){ // fire: heat in the cracks, tongues at the edges
    float n=texture(tGrain,vW*.42+vec2(g.a*.25,-uTime*.11)).r*.6+g2.g*.55,h=smoothstep(.35,.95,n+.25-edge*.35);
    over(b,vec3(.045,.012,.01),in1*(vD.z>3.5?1.:.62),0.);over(b,mix(vCool.rgb*.7,vHot.rgb*.6,h*h*h),in1*smoothstep(.42,.72,n)*.8,.2);
  }else if(k<2.5){ // poison: thick puddle, bubbles and a light rim
    float n=smoothstep(.16,.24,abs(g2.g-.42)),c=smoothstep(.62,.78,g.r+edge*.25);
    over(b,vCool.rgb*.5,in1*.74,0.);over(b,vHot.rgb*.33,in1*(1.-n)*.3+in1*c*.28,0.);
  }else if(k<3.5){ // cold: faceted frost
    float c=smoothstep(.2,.02,abs(fract(g.g*2.2+g.a)-.5)),f=k>2.9?smoothstep(p+aa/span,p-aa/span,t):1.;
    over(b,vCool.rgb,in1*(.18+.2*edge+.36*f*step(2.9,k)),0.);if(k>2.9)over(b,vHot.rgb,in1*exp(-abs(t-p)*span*13.)*step(.02,p)*step(p,.999)*.9,.2);over(b,vHot.rgb*.7,in1*(c*.28+edge*.22)*(.35+.65*f),.15);over(b,vHot.rgb*.8,in1*vC.w*(.12+.5*c+.3*edge),.2);
  }else if(k<4.5){ // light: warm circle, calm petal rings
    float d=clamp(t,0.,1.),pet=abs(fract(along*1.15)-.5)*2.,ring=smoothstep(.05,.0,abs(sd-.34-.12*(1.-pet*pet))-.018);
    over(b,vCool.rgb,in1*(.1+.16*edge)*(.8+.4*g.r),.7);over(b,vHot.rgb*.6,in1*ring*.5,.4);
  }else if(k<5.5){ // tar
    float s=smoothstep(.7,.78,g2.a*.5+g.r*.45+.12);over(b,vCool.rgb,in1*.86,0.);over(b,vHot.rgb*1.4,in1*(s*.35+edge*.2),0.);
  }else if(k<6.5){ // pull: arcs run toward the center
    float q=fract((1.-t)*span*.55-uTime*.9*(1.-uCalm*.7)),c=smoothstep(0.,.12,q)*smoothstep(.5,.14,q),z=smoothstep(.1,.5,abs(fract(along*.42+g.a*.6)-.5));
    over(b,vCool.rgb,in1*(.12+.12*edge),0.);over(b,vHot.rgb*.7,in1*c*z*.55,.3);
  }else if(k<7.5){ // darkness
    over(b,vCool.rgb,in1*(.5+.35*g2.r-.3*edge),0.);
  }else if(k<8.5){ // wind: long strokes along the direction
    float s=texture(tGrain,vec2(vP.x*.09-uTime*.55,vP.y*.24)).b;over(b,vHot.rgb*.7,in1*smoothstep(.6,.85,s)*.4*(1.-edge),.2);
  }else over(b,vCool.rgb,in1*(.2+.2*edge),0.);
  float L=vD.z>1.5?0.:.075,C=.055;if(vD.z<.5){L*=1.+1.4*uBold;C*=1.+uBold*.8;}
  if(L>0.){
    if(vD.z>.5){ // help: thin double line with gaps
      float l=smoothstep(aa,-aa,abs(w-.03)-.02),d=smoothstep(.12,.2,abs(fract(along*.62)-.5));over(b,vDim.rgb*.12,smoothstep(.055+aa,.055-aa,abs(w-.03))*.42*d,0.);over(b,vEdge.rgb*.85,(l*d+smoothstep(aa,-aa,abs(w-.13)-.01)*.6),.35);
    }else{ // danger: thick line in a dark rim, teeth point inward
      float z=abs(fract(along*1.35)-.5)*2.,tooth=L+.13*smoothstep(.62,.95,z)*step(k,.5),o1=smoothstep(-C-aa,-C+aa,w)*smoothstep(tooth+C+aa,tooth+C-aa,w),l=smoothstep(-aa,aa,w)*smoothstep(tooth+aa,tooth-aa,w);
      over(b,vDim.rgb*.12,o1*.82,0.);over(b,vEdge.rgb*(.8+.35*g.r)+vC.w*vec3(1.2,.9,.6)*(1.-uCalm*.7),l,0.);
      over(b,vec3(1.1,1.,.8),uBold*smoothstep(aa,-aa,abs(w-L*.5)-.035),0.); // "outline" setting: light core, the edge shows on both snow and darkness
    }
  }
  o=b*vC.y;
}`;

/** Weapon stroke. */
export const SLASH_VS = VS + `
in vec4 iA,iB,iC,iD; // place, angle | r0, r, arc or width, tilt | birth, swing, life, side | paint, kind, anchor, seed
out vec2 vQ;out vec4 vK;
void main(){
  float t=uTime-iC.x;if(t<0.||t>=iC.z){gl_Position=vec4(2.,2.,2.,1.);return;}
  ink(iD.x);vec2 q=position.xy;float head=clamp(t/iC.y,0.,1.),tail=clamp((t-iC.y*.45)/(iC.z-iC.y*.45),0.,1.),u=mix(tail*tail*.92,head,q.x);vec3 p=iA.xyz;if(iD.z>=0.)p+=uAnchor[int(iD.z+.5)].xyz;
  float body=pow(sin(3.1416*clamp(q.x*.93+.03,0.,1.)),.8)*mix(.55,1.,q.x);vec2 d;float lift=0.;
  if(iD.y<.5){float a=iA.w+iC.w*iB.z*(u-.5),r=mix(iB.y-(iB.y-iB.x)*body,iB.y,q.y);d=vec2(cos(a),sin(a))*r;lift=iB.w*(u-.5)*iC.w;}
  else if(iD.y<1.5){float r=mix(iB.x,iB.y,u),thin=pow(q.x,.55)*(1.-pow(q.x,7.)),w=(q.y-.5)*iB.z*thin;d=vec2(r*cos(iA.w)-w*sin(iA.w),r*sin(iA.w)+w*cos(iA.w));lift=(q.y-.5)*.2*thin;}
  else if(iD.y>2.5){float k=t/iC.z,a=iA.w+6.28319*q.x,r=max(mix(iB.x,iB.y,1.-(1.-k)*(1.-k))+(q.y-.5)*iB.z,0.);vQ=q;vK=vec4(k,iD.y,iC.y,floor(iB.y*4.4));p+=vec3(cos(a)*r,0.,sin(a)*r);gl_Position=near(p,.3);return;}
  else{float a=mix(2.3,-.25,u),r=mix(iB.y-(iB.y-iB.x)*body,iB.y,q.y);d=vec2(cos(iA.w),sin(iA.w))*cos(a)*r;lift=sin(a)*r;}
  p+=vec3(d.x,lift,d.y);p.y=max(p.y,.06);vQ=q;vK=vec4(tail,iD.y,iD.w,u);gl_Position=near(p,.65);
}`;
export const SLASH_FS = FS + `
in vec2 vQ;in vec4 vK;
void main(){
  if(vK.y>2.5){ // narrow border: a thin line and a row of dabs, their number does not change with growth
    float g=texture(tGrain,vec2(vQ.x*3.,vQ.y*.4+.3)).r,u=abs(fract(vQ.x*vK.w)-.5)*2.,l=smoothstep(.2,.1,abs(vQ.y-.24)),d=smoothstep(.62,.4,length(vec2(u,(vQ.y-.7)*3.4))),f=1.-vK.x;
    put(mix(vCool.rgb,vHot.rgb,.3*d+.12),(l*.8+d)*smoothstep(vK.x*.8,vK.x*.8+.25,g+.15)*f*f*vK.z);return;
  }
  float n=texture(tGrain,vec2(vQ.x*.35+vK.z,vQ.y*.55+vK.z*3.)).b,e=vK.x,lead=smoothstep(.0,.9,vQ.x),y=abs(vK.y-1.)<.5?1.-abs(vQ.y*2.-1.):vQ.y,
  side=smoothstep(0.,.3,y)*smoothstep(1.,.95,y),a=side*smoothstep(0.,.12,vQ.x)*smoothstep(e*.95,e*.95+.3,n*.75+lead*.35+y*.12)*(1.-e*e);
  // only the edge is light, past it a transparent hatched body: you see whom the stroke hit through it
  float rim=smoothstep(.7,.93,y+(n-.5)*.16),h=clamp(rim*(.55+.45*lead)+smoothstep(.62,.9,n)*.35*lead-e*.4,0.,1.);
  put(mix(vCool.rgb,vHot.rgb,h),a*mix(.16+.5*smoothstep(.3,.75,n),1.,rim));}`;

/** Beam facing the eye. */
export const RAY_VS = VS + `
in vec4 iA,iB,iC; // start, width | end, birth | life (below 0: a frame), paint, kind, seed
out vec2 vQ;out vec4 vK;
float h1(float n){return fract(sin(n*127.1)*43758.5453)-.5;}
void main(){
  float t=uTime-iB.w,k=iC.x<0.?0.:t/iC.x;if(k<0.||k>=1.){gl_Position=vec4(2.,2.,2.,1.);return;}
  ink(iC.y);vec2 q=position.xy;float s=iC.z,u=q.x,w=iA.w;vec3 d=iB.xyz-iA.xyz,p=iA.xyz+d*u;float L=length(d);
  vec3 side=normalize(cross(d,uEye-p)+1e-5);
  if(s>.5&&s<1.5){float seg=u*max(3.,floor(L*1.6)),f=fract(seg),c=floor(seg),z=iC.w*31.+floor(uTime*14.*(1.-uCalm)),m=sin(3.1416*u);p+=(side*mix(h1(c+z),h1(c+1.+z),f)+vec3(0.,mix(h1(c+z+9.),h1(c+10.+z),f),0.))*min(.7,L*.22)*min(m*3.,1.);w*=.6+.8*abs(h1(c+z+3.))+.3*(1.-u);}
  else if(s>1.5&&s<2.5){float m=sin(3.1416*u);p+=side*sin(u*L*3.-uTime*5.)*.06*m;p.y-=m*.12*L*.12;}
  else if(s>2.5&&s<3.5)w*=mix(1.,.55,u);
  else if(s>3.5&&s<4.5)w*=mix(.25,1.,sqrt(u));
  else if(s<.5)w*=min(1.,u*7.+.35)*(1.-.35*k);
  else if(s>5.5)w*=u*(2.-u);
  p+=side*(q.y-.5)*w;vQ=q;vK=vec4(k,s,L,iC.w);gl_Position=near(p,s>2.5&&s<4.5?0.:.2);
}`;
export const RAY_FS = FS + `
in vec2 vQ;in vec4 vK;
void main(){float x=abs(vQ.y-.5)*2.,s=vK.y,k=vK.x,u=vQ.x,n=texture(tGrain,vec2(u*vK.z*.12-uTime*.9*step(s,.5),vQ.y*.3+vK.w)).b,a,h;
  if(s<.5){a=smoothstep(1.,.55,x+(n-.5)*.7+k*.8);h=smoothstep(.65,.1,x+(n-.5)*.4+k*.5);a*=smoothstep(1.,.96,u);}
  else if(s<1.5){a=smoothstep(1.,.5,x+k*.9);h=smoothstep(.75,.2,x+k*.6);a*=smoothstep(k*1.3-.4,k*1.3,u+n*.4);}
  else if(s<2.5){float d=smoothstep(.1,.3,abs(fract(u*vK.z*1.4-uTime*1.6)-.5));a=smoothstep(1.,.5,x)*mix(.6,1.,d);h=d*smoothstep(.9,.2,x);}
  else if(s<3.5){a=pow(1.-x,1.3)*(1.-u)*(1.-u*.4)*smoothstep(0.,.04,u)*(.42+.38*n);h=smoothstep(.45,0.,x)*(1.-u)*.6;a*=(1.-k*k);}
  else if(s<4.5){a=pow(1.-x,1.6)*pow(1.-u,1.1)*(.75+.4*n)*.55*(1.-k*k);h=(1.-u)*.6*(1.-x);}
  else if(s>5.5){a=smoothstep(1.,.4,x+(n-.5)*.6*(1.-u))*u*u;h=smoothstep(.8,.1,x)*u;}
  else{float d=abs(fract(u*vK.z*5.+vQ.y*.6)-.5)*2.;a=smoothstep(1.,.75,x)*smoothstep(.02,.2,d+.1)*(1.-k*k);h=smoothstep(.3,.8,d)*(1.-x);}
  put(mix(vCool.rgb,vHot.rgb,clamp(h,0.,1.)),a);}`;

/** Ribbon behind a real blade. */
export const RIBBON_VS = VS + `
in vec4 aInfo; // along 0 tail…1 head, across, paint, strength
out vec2 vQ;out vec4 vK;
void main(){ink(aInfo.z);vQ=aInfo.xy;vK=vec4((1.-aInfo.w)*.9,0.,.37,0.);gl_Position=near(position,.15);}`;

/** Digits on top of everything. */
export const DIGIT_VS = VS + `
in vec4 iA,iB,iC; // place, size | shift x, y, glyph, paint | strength, tilt
out vec2 vUv;out float vA;
void main(){ink(iB.w);vec4 p=viewMatrix*vec4(iA.xyz,1.);vec2 q=position.xy*vec2(.5,.62);q.x+=q.y*iC.y;p.xy+=(q+iB.xy)*iA.w;vUv=vec2((iB.z+.5+position.x*.47)/${GLYPHS.length}.,.5+position.y*.48);vA=iC.x;gl_Position=projectionMatrix*p;}`;
export const DIGIT_FS = `precision highp float;uniform sampler2D tDigits;in vec2 vUv;in vec4 vHot,vCool;in float vA;out vec4 o;
void main(){vec2 m=texture(tDigits,vUv).rg;float a=max(m.r,m.g)*vA;o=vec4(mix(vCool.rgb,vHot.rgb,m.r)*a,a);}`;
