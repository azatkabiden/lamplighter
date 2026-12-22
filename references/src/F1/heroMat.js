// Материал героя: чистые грани A2, мягкие светлые рёбра, лёгкая тень в складках, еле заметная фактура кожи и металла.
import * as THREE from 'three';
import { patch } from './paint.js';
export const glowMat = () => new THREE.MeshBasicMaterial({ vertexColors: true });
export function heroMat(T, o = {}) {
  return patch(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide }), T, { moss: 0, bump: 1, ...o, key: 'heroA2',
    vpars: 'attribute vec3 aEd,aEs,aSn;varying vec3 vEd,vSn;flat varying vec3 vEs;', vert: 'vEd=aEd;vEs=aEs;vSn=normalMatrix*aSn;',
    fpars: 'varying vec3 vEd,vSn;flat varying vec3 vEs;float gK=0.,gSkin=0.;',
    frag: `{int id=int(vBake.w+.5);float ao=vBake.x;vec3 p=vUvw;float px=.5*(length(dFdx(p))+length(dFdy(p)))+1e-6;
      float bw=min(id==22?.0065:id==23?.012:.0095,vBake.y*.6),w=max(bw,px*1.4),fd=clamp(bw/(px*1.2),0.,1.);vec3 k=1.-smoothstep(vec3(0.),vec3(w),vEd);
      float cx=min(dot(k,max(vEs,vec3(0.))),1.)*fd,cv=min(dot(k,max(-vEs,vec3(0.))),1.)*fd;vec3 kk=k*min(vec3(1.),abs(vEs)*6.);gK=max(kk.x,max(kk.y,kk.z))*fd;
      vec3 gn=abs(vNormal*mat3(viewMatrix));vec3 bn=abs(normalize(cross(dFdx(p),dFdy(p))+1e-9));vec2 q=bn.y>bn.x&&bn.y>bn.z?p.xz:bn.x>bn.z?p.zy:p.xy;vec3 c=diffuseColor.rgb,base=c;
      float fo=smoothstep(.08,.72,ao);
      if(id==20){vec4 a=TA(q*.8+.1),n=TB(q*1.1);c*=mix(.93,1.07,a.r*.6+n.r*.4);c=mix(c,base*1.42+.012,cx*.62);c*=1.-.22*cv;c*=mix(vec3(.40,.32,.46),vec3(1.),fo);gRgh=.92;gSss=.08;}
      else if(id==21){vec4 a=TA(q*1.5+.3),n=TB(q*2.6);c*=mix(.86,1.13,a.r*.45+n.r*.55);c=mix(c,base*1.7+vec3(.03,.018,.008),cx*.62);c*=1.-.25*cv;c*=mix(vec3(.36,.26,.34),vec3(1.),fo);gBump=n.r*.0022+a.g*.0004;gRgh=.62+.12*a.r-.08*cx;}
      else if(id==22){vec4 a=TA(q*1.3+.5),n=TB(q*1.6);float s=n.g*smoothstep(.5,.62,TB(q*.7+.3).r);c*=mix(.84,1.08,a.r*.5+n.r*.5);c=mix(c,base*1.25+.04,s*.28);c=mix(c,base*1.4+.07,cx*.75);c*=mix(vec3(.34,.3,.38),vec3(1.),fo);gMet=.62;gRgh=clamp(.44+.14*a.r-.1*cx-.05*s,.2,1.);gBump=n.r*.0012-s*.0004;}
      else if(id==23){c*=mix(vec3(.80,.62,.58),vec3(1.),smoothstep(.0,.55,ao));c=mix(c,c*1.07+.008,cx*.4);gRgh=.62;gSss=.32;gSkin=1.;}
      else if(id==24){c=mix(c,base*1.5+vec3(.02,.01,.004),cx*.6);c*=mix(vec3(.45,.34,.38),vec3(1.),smoothstep(.0,.6,ao));gRgh=.6;gSkin=.35;}
      else if(id==25){c*=mix(.72,1.,smoothstep(.0,.5,ao));gRgh=.34;gEmi=base*.16;gSkin=.6;}
      else if(id==26){vec4 n=TB(vec2(q.x*2.4,q.y*.7));c*=mix(.8,1.2,smoothstep(.3,.7,n.a));c=mix(c,base*1.6+.02,cx*.55);c*=mix(vec3(.4,.32,.4),vec3(1.),fo);gRgh=.74;}
      else{c=mix(c,base*1.3,cx*.4);c*=mix(.6,1.,fo);gRgh=.55;gSkin=.4;}
      diffuseColor.rgb=c;}`,
    rimK: '*(1.-.75*gSkin)',
    nrm: `{vec3 sv=normalize(vSn);if(dot(sv,normal)<0.)sv=-sv;float sm=gSkin>.9?.65:gSkin>.5?1.:0.;normal=normalize(mix(normal,sv,max(sm,gK*.78)));}`,
    // кожа не проваливается в холодную тень
    tail: `if(gSkin>0.){vec3 warm=diffuseColor.rgb*vec3(1.,.86,.78);float have=dot(outgoingLight,vec3(.3,.6,.1)),want=dot(warm,vec3(.3,.6,.1))*uFill+1e-4;outgoingLight=mix(outgoingLight,warm*uFill*(1.+.35*have/want),smoothstep(1.7,.5,have/want)*.85*gSkin);}` ,
    uniforms: { uFill: { value: o.fill ?? 0.5 } } });
}
