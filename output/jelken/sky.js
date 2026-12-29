// Аспан, күн, ауа перспективасы және көлемді бұлт (raymarching + уақыт бойынша жинақтау).
import * as T from 'three'; import { G, U, ATM, CL } from './ctx.js';
export const TODS = [
  { az: 78, el: 13, sun: [3.6, 2.35, 1.3], z: [.1, .22, .47], h: [.66, .62, .62], g: [1.6, .85, .4], hz: 5.5e-5, cov: .5, st: 0, ex: 1.0, hs: 1.5, w: 9 },
  { az: 150, el: 47, sun: [3.7, 3.5, 3.15], z: [.06, .19, .52], h: [.47, .67, .88], g: [.55, .5, .42], hz: 4e-5, cov: .44, st: 0, ex: 1.15, hs: 1.3, w: 8 },
  { az: 262, el: 8, sun: [3.9, 1.7, .62], z: [.08, .14, .36], h: [.78, .44, .29], g: [2.4, .9, .3], hz: 5.5e-5, cov: .55, st: 0, ex: 1.2, hs: 1.4, w: 8 },
  { az: 215, el: 34, sun: [.62, .66, .7], z: [.12, .155, .19], h: [.25, .29, .32], g: [.16, .17, .17], hz: 2.4e-4, cov: .93, st: 1, ex: 1.45, hs: 6.6, w: 17 }];
export function setSky(i) { const t = TODS[i], a = t.az * Math.PI / 180, e = t.el * Math.PI / 180; U.sunD.value.set(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)); U.sunC.value.setRGB(...t.sun); U.skyZ.value.setRGB(...t.z); U.skyH.value.setRGB(...t.h); U.skyG.value.setRGB(...t.g); U.haze.value = t.hz; U.cov.value = t.cov; U.storm.value = t.st; return t; }
export const skyMesh = new T.Mesh(new T.SphereGeometry(1, 48, 32), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: { ...U, env: { value: 0 } }, vertexShader: 'varying vec3 d;uniform float env;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position*(env>.5?10.:1.),1.);gl_Position=env>.5?p:p.xyww;}',
  fragmentShader: `${ATM}${CL}uniform float env;varying vec3 d;void main(){vec3 v=normalize(d);vec3 c=skyc(v);if(env>.5){vec3 g=(sunC*max(sunD.y,.1)*.8+skyH)*vec3(.17,.17,.13);c=mix(c,mix(fogc(v),g,smoothstep(0.,-.35,v.y)),smoothstep(.02,-.02,v.y));c=min(c,vec3(4.));c=mix(vec3(dot(c,vec3(.3,.5,.2))),c,.62);}else{
  float mu=dot(v,sunD);c+=sunC*14.*(1.-storm)*smoothstep(.99994,.99998,mu)+sunC*.5*exp(-(1.-mu)*2600.);
  if(v.y>.02){vec2 p=(eye.xz*.25+v.xz/(v.y+.09)*7000.+wind)/52000.;float a=texture(vol,vec3(p*vec2(1.,3.2),.13)).b,b=texture(vol,vec3(p*vec2(4.,9.)+a*.3,.55)).b;float ci=smoothstep(.45,.95,a*.62+b*.45)*smoothstep(.02,.22,v.y)*.42;c=mix(c,skyH*.75+sunC*(.22+.35*pow(max(mu,0.),8.)),ci);}}
  gl_FragColor=vec4(c,1.);}` })); skyMesh.frustumCulled = false; skyMesh.renderOrder = 50;
export const CLOUDFS = n => `precision highp float;precision highp sampler3D;in vec2 u;layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;${ATM}${CL}
uniform sampler2D dt;uniform mat4 ivp;uniform float nr,fr,fri;
float dens(vec3 p,float cv,bool hi){float h=(p.y-C0)/(C1-C0);if(h<0.||h>1.||cv<=0.)return 0.;vec3 q=p+vec3(wind.x,0.,wind.y);float top=mix(.22,1.,cv);float pr=smoothstep(0.,.07,h)*smoothstep(top,top*.35,h);
 vec3 g=vec3(dot(q,vec3(.36,.48,-.8)),dot(q,vec3(-.8,.6,0.)),dot(q,vec3(.48,.64,.6)));float b=texture(vol,g/3000.).r*.8+texture(vol,g.zxy/1300.).r*.2;float s=clamp((b*1.02-(1.-cv*pr*1.02))/max(cv*pr,.05),0.,1.);if(s<=0.)return 0.;if(hi){float e=texture(vol,g/520.+vec3(0.,0.,time*.002)).g,e2=texture(vol,g.yzx/200.).g;e=e*.68+e2*.32;s=clamp((s-(1.-e)*.42*(1.-s*.6))/.78,0.,1.);}return s*(.55+h*.9);}
void main(){float z=texture(dt,u).r;vec4 a=ivp*vec4(u*2.-1.,1.,1.);vec3 d=normalize(a.xyz/a.w-eye);vec4 zz=ivp*vec4(u*2.-1.,z*2.-1.,1.);float mx=z>=1.?1e6:length(zz.xyz/zz.w-eye);if(mx<30.)mx=1e6;
 float t0,t1;if(eye.y<C0){if(d.y<=0.){t0=1e9;t1=0.;}else{t0=(C0-eye.y)/d.y;t1=(C1-eye.y)/d.y;}}else if(eye.y>C1){if(d.y>=0.){t0=1e9;t1=0.;}else{t0=(C1-eye.y)/d.y;t1=(C0-eye.y)/d.y;}}else{t0=0.;t1=abs(d.y)<1e-4?1e6:((d.y>0.?C1:C0)-eye.y)/d.y;}
 t1=min(min(t1,mx),26000.);vec3 col=vec3(0.);float T=1.,ad=0.,aw=0.;
 if(t0<t1){float j=fract(52.9829189*fract(dot(gl_FragCoord.xy+fri*5.588238,vec2(.06711056,.00583715))));float dt=max(20.,t0*.017);float mu=dot(d,sunD);float ph=mix(.75*pow(1.+.36-1.2*mu,-1.5)*.64,.9*pow(1.+.6-1.55*mu,-1.5)*.4,.35)*.62+.30;ph=min(ph,3.);float t=t0;
  float gr=1.1,Ln=(t1-t0)/dt;for(int k=0;k<7;k++)gr=pow(1.+Ln*(gr-1.),1./${n}.);gr=clamp(gr,1.005,${n > 40 ? 1.085 : 1.16});
  float gj=pow(gr,j);t+=dt*(gj-1.)/(gr-1.);dt*=gj;
  for(int i=0;i<${n};i++){if(t>t1||T<.02)break;vec3 p=eye+d*t;float cv=covr(p.xz);float s=cv>.01?dens(p,cv,t<12000.):0.;
   if(s>.002){float sg=s*.026;float l=0.,st=30.;vec3 q=p;for(int k=0;k<${n > 40 ? 5 : 3};k++){q+=sunD*st;l+=dens(q,cv,k<1)*st;st*=1.9;}float h=(p.y-C0)/(C1-C0);
    float be=exp(-l*.016)*.75+exp(-l*.0042)*.27;float pw=1.-exp(-s*7.)*.55;vec3 am=vec3(.9,.95,1.2)*flash+mix(skyH*.42+skyZ*.15,skyH*.55+skyZ*1.25,smoothstep(0.,.7,h));
    vec3 S=sunC*be*ph*pw*.92+am*(.62+.3*h);float a=1.-exp(-sg*dt);vec3 e=fogT(t,d);S=S*e+fogc(d)*(1.-e);col+=S*a*T;ad+=t*a*T;aw+=a*T;T*=1.-a;}
   t+=dt;dt*=gr;}}
 float fa=aw>0.?ad/aw:30000.;float f=1.-smoothstep(16000.,25500.,fa);o0=vec4(col*f,mix(1.,T,f));o1=vec4(fa,0.,0.,1.);}`;
