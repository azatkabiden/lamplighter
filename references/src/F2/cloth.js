// Shader handiwork: embroidery, knitting, stitching, chasing, engraving, face and eyes. All computed from exact coordinates, so crisp up close and no flicker far off.
export const CRAFT = `
float aal(float d,float w,float a){return 1.-smoothstep(w-a,w+a,abs(d));}
float ves(vec2 p,float r,float d){p=abs(p);float b=sqrt(r*r-d*d);return((p.y-b)*d>p.x*b)?length(p-vec2(0.,b)):length(p-vec2(-d,0.))-r;}
mat2 rt(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
// embroidery: q.x along the edge, q.y from the edge, meters. a: thread cover
vec4 embr(vec2 q,float px,float kind,out float hh){
  float a=px*.75+.00035,nf=1.-smoothstep(.0005,.0014,px);vec3 gold=vec3(.80,.43,.085),cream=vec3(.86,.68,.40),teal=vec3(.10,.40,.40);vec4 o=vec4(0.);hh=0.;
  float bk=smoothstep(.0205-a,.0205+a,q.y)*(1.-smoothstep(.0815-a,.0815+a,q.y));
  // dense edge overcast
  float e=1.-smoothstep(.0145-a,.0145+a,q.y);float th=sin((q.x+q.y*.55)*700.)*.5+.5;if(kind<1.5){o=mix(o,vec4(gold*mix(1.,mix(.55,1.25,th),nf),1.),e);hh+=e*th*.0009*nf;}
  // cords along the trim edges
  for(int k=0;k<2;k++){float y=k==0?.0215:.0805;float bd=abs(fract(q.x/.0085)-.5)*2.;float w=.0034-.0012*bd*bd*nf;float l=aal(q.y-y,w,a);float s=mix(1.,mix(1.2,.6,bd),nf);o=mix(o,vec4(gold*s,1.),l);hh+=l*(1.-bd*bd)*.0012*nf;}
  // vine: stem, satin-stitch leaves, berries
  float L=.088,x=q.x/L,f=fract(x)-.5;float ys=.051+.0105*sin(x*6.2832),st=aal((q.y-ys)*.8,.0021,a);o=mix(o,vec4(cream*mix(1.,.75+.45*step(.5,fract(q.x*180.)),nf),1.),st);hh+=st*.0008;
  for(int k=0;k<4;k++){float cx=k<2?-.25:.25,sg=k<2?-1.:1.;float sd=(k==0||k==2)?-1.:1.;vec2 c=vec2(cx+sd*.085,.051+sg*.0105-sg*.0125);vec2 d=vec2((f-c.x)*L,q.y-c.y);d=rt(sd*sg*.95)*d;float v=ves(d,.0125,.0072);float l=1.-smoothstep(-a,a,v);float t2=sin((d.y*1.+abs(d.x)*1.2)*1100.)*.5+.5;float mid=aal(d.x,.0008,a)*nf;vec3 cl=mix(teal,vec3(.17,.52,.44),.5+.5*sg);o=mix(o,vec4(cl*mix(1.,mix(.65,1.3,t2)*(1.-.5*mid),nf),1.),l);hh+=l*(.0007+.0006*t2*nf);}
  {float cx=f>0.?.25:-.25,sg=f>0.?1.:-1.;vec2 d=vec2((f-cx)*L,q.y-(.051+sg*.0105+sg*.0065));float r=length(d*vec2(1.,1.)),an=atan(d.y,d.x);float pt=.0088+.0024*cos(an*5.);float l=1.-smoothstep(pt-a,pt+a,r);float t2=sin(an*30.)*.5+.5;o=mix(o,vec4(mix(cream,gold,step(.5,fract(x+.5)))*mix(1.,mix(.72,1.2,t2),nf),1.),l);float c0=1.-smoothstep(.0032-a,.0032+a,r);o=mix(o,vec4(.62,.13,.07,1.),c0);hh+=l*.0014+c0*.0008;}
  // little teeth outside
  {float g=(fract(q.x/.022)-.5)*.022,y=q.y-.0885;float t=max(abs(g)*1.25+y*.75-.0062,-y-.002);float l=1.-smoothstep(-a,a,t);o=mix(o,vec4(gold*mix(1.,.7+.5*step(.5,fract(q.x*330.)),nf),1.),l);hh+=l*.0008;}
  if(kind>.5&&kind<1.5&&o.a<1.)o=vec4(mix(vec3(.022,.05,.07),o.rgb,o.a),max(o.a,bk*.8));else o=vec4(mix(vec3(.20,.022,.028),o.rgb,o.a),max(o.a,bk*.72));
  return o;}
void felt(inout vec3 c,vec2 q,vec3 base,float px,float ed,float cv,float ao,float kind,float d,float along,float lining){
  vec4 a=TA(q*.55+.1),n=TB(q*.7);c*=mix(.8,1.18,a.r*.6+n.r*.4);c=mix(c,c*vec3(1.14,.9,.8),n.r*.7);
  float nf=1.-smoothstep(.0008,.0022,px),tw=sin((q.x+q.y)*1500.)*.5+.5,t2=sin((q.x-q.y)*1500.)*.5+.5;float we=mix(tw,t2,step(.5,fract(q.y*120.)));c*=1.+(we-.5)*.17*nf;
  float hh=0.;vec4 e=vec4(0.);if(d<.1&&lining<.5)e=embr(vec2(along,d),px,kind,hh);c=mix(c,e.rgb,e.a);
  float w=smoothstep(.12,.9,ed+(a.g-.4)*.35);c=mix(c,c*1.32+vec3(.035,.018,.008),w*.6*(1.-e.a*.4));c*=mix(vec3(.30,.13,.24),vec3(1.),smoothstep(.05,.92,ao-cv*.22));
  gBump=hh+we*.00025*nf*(1.-e.a)+a.g*.0006;gRgh=mix(.93,.62,e.a);gSss=.12;}
void hide(inout vec3 c,vec2 q,vec3 base,float ed,float ao){ // warm worn leather
  vec4 a=TA(q*.9+.3),n=TB(q*1.2);float g=TB(q*5.).b;c*=mix(.74,1.2,a.r*.5+n.r*.5);c=mix(c,c*vec3(1.25,.95,.68),n.r*.8);float s=TB(q*1.1+.2).g*smoothstep(.52,.66,TB(q*.7+.6).r);c+=base*s*.45;
  float w=smoothstep(.3,.95,ed+(n.r-.5)*.8);c=mix(c,base*1.6+vec3(.05,.026,.01),w*.5);c*=mix(vec3(.25,.15,.2),vec3(1.),smoothstep(.08,.85,ao));gBump=n.r*.004-s*.001+g*.0009*(1.-smoothstep(.0008,.002,length(fwidth(q))));gRgh=.5+.2*a.r-.12*w;}
void stitch(inout vec3 c,float d,float al,float px,vec3 th){float a=px*.8+.0003;float gv=aal(d-.0105,.0042,a);c*=1.-.45*gv;gBump-=gv*.0012;float f=fract(al/.0135)-.5;float l=aal(d-.0105,.0021,a)*(1.-smoothstep(.33,.33+a/.0135,abs(f)));c=mix(c,th,l);gBump+=l*.0022;}
void craft(inout vec3 c,int id){
  float ao=vBake.x,ed=vBake.y,cv=vBake.z;vec3 p=vUvw,base=c;
  if(id==2){vec2 q=p.xy;float px=length(fwidth(p.xy)),ln=gl_FrontFacing?0.:1.;if(ln>.5){c=vec3(.13,.02,.035);base=c;}vec2 h=p.z<p.y?vec2(p.y+.03,p.z):p.xy;felt(c,q,base,px,ed,cv,ao,0.,h.y,h.x,ln);}
  else if(id==15){float px=length(fwidth(p.xyz)),rad=(length(vec2(p.x/.238,(p.y+.02)/.279))-1.)*.25,zc=.156-.14*p.y-.07*smoothstep(-.03,-.2,p.y),dz=zc-p.z,al=atan(p.x,p.y+.02)*.27;float ln=step(length((p-vec3(0.,.012,-.03))/vec3(.238,.283,.257)),1.05)*step(.045,dz);
    if(ln>.5){c=vec3(.15,.024,.035);base=c;}float rl=smoothstep(.05,.044,dz);c=mix(c,vec3(.72,.16,.055),rl*.75*(1.-ln));base=c;felt(c,vec2(al*1.4,p.z),base,px,ed,cv,ao,2.,max(dz-.0335,0.),al,ln);
    if(rl>.01&&ln<.5){float a=px*.8+.0004,w=abs(fract((al+rad*.35)/.024)-.5)*.024,l=1.-smoothstep(.0021-a,.0021+a,w);c=mix(c,vec3(.80,.45,.1)*mix(.5,1.,ao),l*rl);gBump+=l*rl*.0016;}
    float xs=p.x-.035*smoothstep(-.33,-.47,p.z);if(dz>.135&&ln<.5&&p.y>0.){float a=px*.8+.0004,s=aal(abs(xs)-.0135,.0019,a)*(1.-smoothstep(.32,.36,abs(fract(p.z/.017)-.5)));c=mix(c,vec3(.80,.45,.1),s*.95);gBump+=s*.0015;c*=1.-.4*aal(abs(xs)-.0072,.0016,a);}}
  else if(id==16){float px=length(fwidth(p));float al=atan(p.x,p.z)*.27;felt(c,vec2(al,p.y),base,min(px,length(fwidth(p.xz))*2.+fwidth(p.y)),ed,cv,ao,1.,p.y<.12?max(p.y,0.)*1.15:.5,al,0.);}
  else if(id==17){ // knitting: braids of loops
    ao=mix(1.,ao,.72);    vec2 q=p.xy;float px=length(fwidth(q));vec4 a=TA(q*.6+.2),n=TB(q*.8);vec2 k=q/vec2(.0165,.0125);float fx=fract(k.x)-.5,yy=fract(k.y+abs(fx)*1.25),u=(abs(fx)-.25)/.25;float h=sqrt(max(0.,1.-u*u))*mix(.62,1.,sin(yy*3.1416));float nf=1.-smoothstep(.0014,.0042,px);
    float rb=abs(fract(q.x/.066+.25)-.5)*2.,gr=smoothstep(.86,1.,rb);
    if(p.z>.0005&&p.z<9.){float s=step(.022,p.z)*step(p.z,.036)+step(.05,p.z)*step(p.z,.064)+step(.078,p.z)*step(p.z,.092);vec3 st=vec3(.74,.18,.09);c=mix(c,mix(vec3(.86,.68,.4),st,step(.05,p.z)*step(p.z,.064)),clamp(s,0.,1.));base=c;}
    c*=mix(.82,1.16,a.r*.5+n.r*.5);c=mix(c,c*vec3(1.08,.9,.7),n.r*.6);c*=mix(1.,mix(.42,1.2,h),nf)*mix(1.,.62,gr*mix(.5,1.,nf));float w=smoothstep(.1,.8,ed);c=mix(c,c*1.3+vec3(.04,.025,0.),w*.5);c*=mix(vec3(.5,.27,.15),vec3(1.),smoothstep(.0,.7,ao-cv*.2));gBump=h*.0034*nf-gr*.003;gRgh=.95;gSss=.16;}
  else if(id==19){vec2 q=p.xy;float px=length(fwidth(q));hide(c,q,base,ed,ao);stitch(c,p.y,p.x,px,vec3(.78,.55,.27)*mix(.4,1.,ao));
    if(p.z>.5){vec2 e=q-vec2(0.,.078);float a=px*.8+.0003,r=length(e);float an=atan(e.x,e.y);float l=aal(r-.026,.0013,a)+aal(r-.0305,.0009,a);float ry=(1.-smoothstep(.0,.0025+a,abs(abs(fract(an/.7854+.5)-.5)*r*.7854)-.0012))*step(.012,r)*step(r,.022);float fl=1.-smoothstep(-a,a,ves(e,.0105,.0055));l=clamp(l+ry+fl,0.,1.);c*=1.-.5*l;gBump-=l*.0012;}}
  else if(id==22||id==23){float al=id==22?atan(p.x,p.z)*.13:atan(p.y,p.z+.075)*.1,d=id==22?p.y+.045:p.x+.252;float px=length(fwidth(p));hide(c,vec2(al,d)*1.3,base,ed,ao);stitch(c,abs(d-(id==22?.0:.006))+.0,al,px,vec3(.78,.55,.27)*mix(.4,1.,ao));
    {float a=px*.8+.0003,y=d-(id==22?.052:.05),f=(fract(al/.034)-.5)*.034;float dm=abs(f)+abs(y);float l=aal(dm-.0125,.0013,a)+(1.-smoothstep(.0042-a,.0042+a,dm))+aal(abs(y)-.0185,.0011,a);l=clamp(l,0.,1.);c=mix(c,c*vec3(.48,.42,.42),l);gBump-=l*.0014;}}
  else if(id==18){ // engraved steel with gold inlay
    vec3 gn=normalize(abs(cross(dFdx(p),dFdy(p)))+1e-9);vec2 q=gn.z>gn.x&&gn.z>gn.y?p.xy:gn.y>gn.x?p.xz:p.zy;float px=length(fwidth(q)),a=px*.8+.00035,s=abs(p.x),l=0.;bool fz=gn.z>.93,fy=gn.y>.93;
    if((fz||fy)&&s>.235){vec2 e=vec2(s-.325,q.y);vec2 b=abs(e)-vec2(.058,.092);float r=length(max(b,0.))+min(max(b.x,b.y),0.);l=aal(r-.0,.0022,a)+aal(r+.0095,.0011,a);float in1=step(r,-.014);float ph=e.y*6.2832/.098;l+=in1*(aal((e.x-.024*sin(ph))*.62,.0027,a)+aal((e.x+.024*sin(ph))*.62,.0027,a));vec2 c2=vec2(e.x,(fract(e.y/.049+.5)-.5)*.049);l+=in1*(1.-smoothstep(.0045-a,.0045+a,abs(c2.x)+abs(c2.y)));}
    if((fz||fy)&&s<.15){vec2 e=abs(q);vec2 b=e-vec2(.128,.1);float r=length(max(b,0.))+min(max(b.x,b.y),0.);l=aal(r,.0018,a);vec2 k=e-vec2(.108,.08);float t=k.x+k.y;l+=step(r,-.004)*(aal(t-.0,.0016,a)+aal(t+.012,.001,a));}
    if(gn.x>.93){vec2 e=abs(q);float oc=max(max(e.x,e.y),(e.x+e.y)*.78),an=atan(q.y,q.x),r=length(q);l=aal(oc-.118,.0026,a)+aal(oc-.106,.0012,a)+aal(r-.03,.0022,a);float ra=abs(fract(an/.7854+.5)-.5)*.7854*r;l+=(1.-smoothstep(-a,a,ra-(.0105*(1.-(r-.04)/.055))))*step(.038,r)*step(r,.094);}
    l=clamp(l,0.,1.);vec4 t=TA(q*1.1+.5),n=TB(q*1.1);float sc=TB(q*.9).g*smoothstep(.46,.6,TB(q*.6+.3).r);c*=mix(.74,1.12,t.r*.65+n.r*.35);float gr=smoothstep(.8,.2,ao+(n.r-.5)*.5);c=mix(c,vec3(.17,.08,.05),gr*.7);c=mix(c,base*1.35+.05,sc*.35);
    float w=smoothstep(.25,.6,ed+(n.r-.5)*.5);c=mix(c,base*1.4+.12,w*.8);c=mix(c,vec3(.86,.50,.13)*mix(.75,1.15,t.r),l*.94);gMet=mix(.88,.25,gr);gRgh=clamp(mix(.42,.62,t.r)+gr*.3-w*.12-l*.12,.25,1.);gBump=-l*.0022-sc*.0008+n.r*.0025;c*=mix(.35,1.,smoothstep(.05,.8,ao));}
  else if(id==5){ // face
    float sm=vBake.w-5.,x=abs(p.x);vec4 a=TA(p.xy*1.3+.37);c*=mix(.965,1.035,a.r);float f=step(.05,p.z);vec2 b=vec2(x-.132,p.y+.07)/vec2(.05,.036);c=mix(c,vec3(.93,.33,.2),exp(-dot(b,b))*.6*f);
    vec3 nz=(p-vec3(0.,-.05,.232))/vec3(.028,.024,.03);c=mix(c,vec3(.94,.38,.25),exp(-dot(nz,nz))*.32);vec2 so=vec2(x-.1,p.y-.066)/vec2(.06,.028);c=mix(c,c*vec3(.86,.6,.54),exp(-dot(so,so))*.42*f);
    float aa=length(fwidth(p.xy))*.7+.0003,ym=-.1395+sm*x*x*20.,dy=p.y-ym,wx=x/.046;float fr=step(.1,p.z);
    float lo=exp(-pow(abs(dy+.0085)/.0085,2.))*smoothstep(.04,.012,x),hi=exp(-pow(abs(dy-.0055)/.0055,2.))*smoothstep(.042,.014,x);c=mix(c,vec3(.80,.27,.21),max(lo*.46,hi*.42)*fr);c=mix(c,c*1.16+vec3(.03,.012,.01),exp(-dot(vec2(x/.018,(dy+.0085)/.0036),vec2(x/.018,(dy+.0085)/.0036)))*.5*fr);
    float w=mix(.0025,.0008,clamp(wx*wx,0.,1.));float ml=aal(dy,w,aa)*smoothstep(1.06,.94,wx)*fr;c=mix(c,vec3(.33,.075,.065),ml*.86);vec2 dm=vec2(x-.05,dy-.001)/vec2(.006,.006);c=mix(c,c*vec3(.82,.55,.5),exp(-dot(dm,dm))*.55*fr);
    c*=mix(vec3(.62,.36,.33),vec3(1.),smoothstep(.0,.72,ao));gRgh=.62;gSss=.75;gEmi=c*vec3(1.,.8,.68)*.045;}
  else if(id==11){ // eye: white, iris, pupil, highlights
    vec2 e=p.xy;float v=p.z,r=length(e/vec2(.70,.735)),aa=fwidth(r)*.9,an=atan(e.y,e.x);vec3 wh=mix(vec3(.93,.89,.85),vec3(.72,.56,.55),smoothstep(.72,1.25,length(e)));
    vec3 ir=mix(vec3(.17,.62,.60),vec3(.018,.13,.19),smoothstep(-.55,.5,e.y));ir=mix(ir,vec3(.50,.92,.74),smoothstep(.75,.3,length((e-vec2(0.,-.32))/vec2(.5,.3)))*.55);ir*=.88+.2*sin(an*23.+sin(an*7.)*2.)*smoothstep(.4,.8,r);ir=mix(ir,vec3(.012,.05,.08),smoothstep(.8,.97,r));
    vec3 cc=mix(ir,wh,smoothstep(1.-aa,1.+aa,r));float pr=length(e/vec2(.33,.37));cc=mix(vec3(.012,.008,.02),cc,smoothstep(1.-aa*2.,1.+aa*2.,pr));cc*=mix(.42,1.,smoothstep(.62,.12,v));
    float h1=1.-smoothstep(1.-aa*3.,1.+aa*3.,length((e-vec2(.17,.24))/vec2(.17,.19))),h3=.8*(1.-smoothstep(1.-aa*5.,1.+aa*5.,length((e-vec2(-.24,-.27))/vec2(.085,.095))));float hl=max(h1,h3);c=mix(cc,vec3(1.,.97,.9),hl);gEmi=vec3(1.,.95,.86)*hl*.75+ir*step(r,1.)*.14*(1.-hl);gRgh=.22;}
}`;
