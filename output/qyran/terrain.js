// Жер: Алматы мен Іле Алатауының нағыз биіктік картасы (57×57 км) және Sentinel-2 спутник суреті. Clipmap тор — алыс-жақынға қарай LOD.
import * as T from 'three'; import { G, U, ATM, CL, clamp } from './ctx.js';
export const W = 57150, N0 = 2048; const H0 = 600;
let Hm; const tex = {};
const img = u => new Promise((r, j) => { const i = new Image(); i.onload = () => r(i); i.onerror = j; i.src = u; });
const px = i => { const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(i, 0, 0); return x.getImageData(0, 0, i.width, i.height).data; };
const mir = (i, n) => { i = ((i % (2 * n)) + 2 * n) % (2 * n); return i < n ? i : 2 * n - 1 - i; };
export function height(x, z) { const u = (x / W + .5) * N0 - .5, v = (z / W + .5) * N0 - .5, i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, a = mir(i, N0), b = mir(i + 1, N0), c = mir(j, N0) * N0, d = mir(j + 1, N0) * N0; return (Hm[c + a] * (1 - f) + Hm[c + b] * f) * (1 - g) + (Hm[d + a] * (1 - f) + Hm[d + b] * f) * g; }
const HG = `
uniform highp sampler2D hm;const float W=${W}.;
float hf(ivec2 i,int l){int n=${N0}>>l;i=((i%(2*n))+2*n)%(2*n);i=min(i,2*n-1-i);return texelFetch(hm,i,l).r;}
float hl(vec2 p,int l){float n=float(${N0}>>l);vec2 u=(p/W+.5)*n-.5,f=fract(u);ivec2 i=ivec2(floor(u));return mix(mix(hf(i,l),hf(i+ivec2(1,0),l),f.x),mix(hf(i+ivec2(0,1),l),hf(i+ivec2(1,1),l),f.x),f.y);}
float hgt(vec2 p,float l){int a=int(floor(l));float f=l-float(a);float h=hl(p,a);return f>.002?mix(h,hl(p,a+1),f):h;}
`;
const LIT = `
uniform sampler2D nt,st,kt;uniform vec3 todW;
vec2 muv(vec2 p){return p/W+.5;}
vec3 nrm(vec2 u,out float ao){vec3 t=texture2D(nt,u).rgb;ao=t.b;vec2 q=t.rg*2.-1.;vec2 f=1.-2.*mod(floor(u),2.);q*=f;return normalize(vec3(q.x,sqrt(max(1.-dot(q,q),.04)),q.y));}
`;
export let group, lod = [], trees, city;
export async function loadTerrain(R, prog, low) {
  const [h, c, n, s, k, d, v] = await Promise.all(['h.webp', low ? 'c2.webp' : 'c.webp', 'n.jpg', 'sh.jpg', 'k.jpg', 'd.jpg', 'v.webp'].map(f => img('assets/' + f).then(i => (prog(), i))));
  const p = px(h); Hm = new Float32Array(N0 * N0); for (let i = 0; i < Hm.length; i++) Hm[i] = H0 + 2 * (p[i * 4] * 256 + p[i * 4 + 1]);
  // 2 метрлік баспалдақты тегістеу (жазықта)
  { const s0 = Hm.slice(); for (let y = 1; y < N0 - 1; y++) for (let x = 1; x < N0 - 1; x++) { const i = y * N0 + x, a = (s0[i - 1] + s0[i + 1] + s0[i - N0] + s0[i + N0]) / 4; if (Math.abs(a - s0[i]) < 5) Hm[i] = (s0[i] + a * 2) / 3; } }
  const mm = [{ data: Hm, width: N0, height: N0 }]; for (let q = N0 / 2; q >= 1; q /= 2) { const a = mm[mm.length - 1].data, b = new Float32Array(q * q), w = q * 2; for (let y = 0; y < q; y++) for (let x = 0; x < q; x++) { const i = y * 2 * w + x * 2; b[y * q + x] = (a[i] + a[i + 1] + a[i + w] + a[i + w + 1]) / 4; } mm.push({ data: b, width: q, height: q }); }
  const ht = new T.DataTexture(Hm, N0, N0, T.RedFormat, T.FloatType); ht.mipmaps = mm; ht.minFilter = T.NearestMipmapNearestFilter; ht.magFilter = T.NearestFilter; ht.needsUpdate = true;
  const mk = (i, w = T.MirroredRepeatWrapping, an = 16) => { const t = new T.Texture(i); t.flipY = false; t.wrapS = t.wrapT = w; t.anisotropy = low ? 4 : an; t.minFilter = T.LinearMipmapLinearFilter; t.needsUpdate = true; return t; };
  const vp = px(v), vd = new Uint8Array(64 ** 3 * 4); for (let z = 0; z < 64; z++) for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { const a = (((z >> 3) * 64 + y) * 512 + (z & 7) * 64 + x) * 4, b = ((z * 64 + y) * 64 + x) * 4; vd[b] = vp[a]; vd[b + 1] = vp[a + 1]; vd[b + 2] = vp[a + 2]; vd[b + 3] = 255; }
  const vt = new T.Data3DTexture(vd, 64, 64, 64); vt.wrapS = vt.wrapT = vt.wrapR = T.RepeatWrapping; vt.magFilter = T.LinearFilter; vt.minFilter = T.LinearFilter; vt.needsUpdate = true; U.vol.value = vt;
  const B = { ...U, hm: { value: ht }, nt: { value: mk(n) }, st: { value: mk(s) }, kt: { value: mk(k) }, ct: { value: mk(c) }, dt: { value: mk(d, T.RepeatWrapping) }, todW: { value: new T.Vector3(1, 0, 0) } }; tex.B = B;
  group = new T.Group(); const N = low ? 96 : 144, g = new T.BufferGeometry(), P = [], I = []; for (let y = 0; y <= N; y++) for (let x = 0; x <= N; x++) P.push(x - N / 2, 0, y - N / 2); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const a = y * (N + 1) + x; (x + y) & 1 ? I.push(a, a + N + 1, a + 1, a + 1, a + N + 1, a + N + 2) : I.push(a, a + N + 1, a + N + 2, a, a + N + 2, a + 1); } g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I);
  const vs = `precision highp int;${HG}uniform vec4 lv;uniform vec3 eye;uniform float lk;varying vec3 wp;void main(){vec2 w=lv.xy+position.xz*lv.z;vec2 a=abs(w-eye.xz)/(${N / 2}.*lv.z);float m=clamp((max(a.x,a.y)-.68)/.22,0.,1.);w-=mod(position.xz+${N}.,2.)*lv.z*m;float h=hgt(w,clamp(lk+m-1.,0.,6.));wp=vec3(w.x,h,w.y);gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}`;
  const fs = `${ATM}${CL}const float W=${W}.;${LIT}uniform sampler2D ct,dt;uniform vec4 inn;varying vec3 wp;
  void main(){vec2 q=abs(wp.xz-inn.xy);if(max(q.x,q.y)<inn.z)discard;vec2 u=muv(wp.xz);vec3 V=wp-eye;float t=length(V);vec3 d=V/t;float ao;vec3 n=nrm(u,ao);
  vec3 c=texture2D(ct,u).rgb;c=clamp(c+(c-texture2D(ct,u,2.2).rgb)*.75,0.,1.);float sat=c.g-max(c.r,c.b);c=pow(c,vec3(2.2));vec3 k=texture2D(kt,u).rgb;float near=exp(-t/5200.);
  float rock=smoothstep(.86,.6,n.y)*(1.-k.b);vec3 w=vec3(rock,(1.-rock)*(1.-k.b),k.b);
  if(near>.02){vec2 p=wp.xz;vec3 a=texture2D(dt,p/310.).rgb,b=texture2D(dt,p.yx/57.+.3).rgb,e=texture2D(dt,p/11.).rgb;vec3 z=(a-.5)*1.1+(b-.5)*1.2*smoothstep(3500.,400.,t)+(e-.5)*1.1*smoothstep(500.,60.,t);float l=dot(z,w*vec3(1.25,1.,.35));
   vec2 g=vec2(dFdx(l),dFdy(l));float cl2=texture2D(dt,p/137.+.6).g*texture2D(dt,p.yx/23.).g*4.-1.;l+=cl2*.5*w.y*smoothstep(2600.,300.,t);c*=max(1.+l*mix(2.1,1.1,k.b)*near,.16);n=normalize(n+vec3(-g.x,0.,-g.y)*0.+vec3((a.r-b.g)*.5,0.,(b.r-a.g)*.5)*near*(1.-k.b*.6));}
  if(k.g>.03){float cf=k.g*smoothstep(9000.,2500.,t);vec2 b=wp.xz/26.,ce=floor(b),f=abs(fract(b)-.5);float r=fract(sin(dot(ce,vec2(12.9898,78.233)))*43758.5453),r2=fract(r*57.31);float e=fwidth(b.x)+fwidth(b.y);float rf=smoothstep(.36,.36-max(e*.5,.05),max(f.x,f.y*1.25))*step(.3,r)*clamp(1.6-e,0.,1.);vec3 rc=r2>.8?vec3(.34,.13,.08):mix(vec3(.16,.17,.18),vec3(.5,.48,.45),r2);c=mix(c,rc,rf*cf*.8);c*=1.-cf*.35*(1.-rf);}
  float fo=k.r;c=mix(c,c*vec3(.82,.95,.78),fo);
  vec3 s3=texture2D(st,u).rgb;float sh=dot(s3,todW);sh*=cshade(wp);float nl=max(dot(n,sunD),0.);
  vec3 amb=mix(skyH*.55,skyZ*1.25+skyH*.35,n.y*.5+.5)*mix(ao,1.,.15);
  vec3 L=sunC*nl*sh+amb+sunC*.05*(1.-n.y)*ao;
  vec3 o=c*L;
  float back=pow(max(dot(d,sunD),0.),4.);o+=c*sunC*sh*back*fo*.35;o+=k.b*sunC*sh*pow(max(dot(reflect(d,n),sunD),0.),18.)*.16;
  float lake=smoothstep(.05,.12,pow(c.b,.4545)-pow(c.r,.4545))*smoothstep(.97,.995,n.y)*(1.-k.b);if(lake>0.){vec3 r=reflect(d,vec3(0.,1.,0.));float f=.03+.97*pow(1.-max(-d.y,0.),5.);o=mix(o,mix(o*.8,skyc(r),f)+sunC*sh*pow(max(dot(normalize(r+(texture2D(dt,wp.xz/40.+time*.01).rgb-.5)*.08),sunD),0.),260.)*3.,lake);}
  if(night>0.&&k.g>.02){vec2 ce=floor(wp.xz/34.),f=fract(wp.xz/34.)-.5;float r=fract(sin(dot(ce,vec2(12.9898,78.233)))*43758.5453);float fw=clamp(t/9000.,0.,1.);float pt=mix(smoothstep(.22,.02,length(f))*step(.55,r)*5.,.32,fw);o+=mix(vec3(1.,.62,.25),vec3(1.,.86,.66),r)*pt*k.g*night;}
  gl_FragColor=vec4(aerial(o,t,d),1.);}`;
  const L = low ? 7 : 7, s0 = low ? 20 : 14; lod = []; for (let i = 0; i < L; i++) { const m = new T.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, uniforms: { ...B, lv: { value: new T.Vector4(0, 0, s0 * 2 ** i, 0) }, lk: { value: i }, inn: { value: new T.Vector4(0, 0, -1, 0) } } }), o = new T.Mesh(g, m); o.frustumCulled = false; group.add(o); lod.push({ m, s: s0 * 2 ** i, h: N / 2 * s0 * 2 ** i }); }
  // Шырша орманы мен қала үйлері: камера айналасындағы торда, шейдердің өзі орналастырады
  const inst = (geo, M, S, vsb, fsb) => { const ig = new T.InstancedBufferGeometry(); ig.index = geo.index; ig.setAttribute('position', geo.attributes.position); ig.setAttribute('normal', geo.attributes.normal); const a = new Float32Array(M * M * 2); for (let i = 0; i < M * M; i++) { a[i * 2] = i % M - M / 2; a[i * 2 + 1] = (i / M | 0) - M / 2; } ig.setAttribute('ic', new T.InstancedBufferAttribute(a, 2)); ig.instanceCount = M * M;
    const m = new T.ShaderMaterial({ uniforms: { ...B, ctr: { value: new T.Vector2() } }, vertexShader: `precision highp int;${HG}uniform sampler2D kt;uniform vec3 eye;uniform vec2 ctr;attribute vec2 ic;varying vec3 wp,vn;varying vec4 vr;vec2 h2(vec2 p){return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453);}void main(){vec2 cl=ctr+ic;vec2 r=h2(mod(cl,1009.)),r2=h2(mod(cl+37.,997.));vec2 p=(cl+.5+(r-.5)*.8)*${S}.;vec3 k=textureLod(kt,p/W+.5,0.).rgb;float ds=length(p-eye.xz)/${S * M / 2}.;float on=1.-smoothstep(.75,.98,ds);vec3 q=position;vn=normal;${vsb}wp=vec3(p.x,hgt(p,0.),p.y)+q;gl_Position=on<.01?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(wp,1.);}`,
      fragmentShader: `${ATM}${CL}const float W=${W}.;${LIT}varying vec3 wp,vn;varying vec4 vr;void main(){vec3 V=wp-eye;float t=length(V);vec3 d=V/t;float ao;vec2 u=muv(wp.xz);vec3 tn=nrm(u,ao),n=normalize(vn);float sh=dot(texture2D(st,u).rgb,todW)*cshade(wp);vec3 c;vec3 em=vec3(0.);${fsb}vec3 L=sunC*max(dot(n,sunD),0.)*sh+mix(skyH*.45,skyZ*1.1+skyH*.35,n.y*.5+.5);gl_FragColor=vec4(aerial(c*L+em,t,d),1.);}` });
    const o = new T.Mesh(ig, m); o.frustumCulled = false; group.add(o); return { m, S, o }; };
  const cone = new T.BufferGeometry(); { const p = [], nn = [], id = []; for (const [y0, y1, r] of [[.08, .68, .2], [.42, 1, .14]]) { const b = p.length / 3; for (let i = 0; i < 6; i++) { const a = i / 6 * 6.2832; p.push(Math.cos(a) * r, y0, Math.sin(a) * r); nn.push(Math.cos(a) * .9, .35, Math.sin(a) * .9); } p.push(0, y1, 0); nn.push(0, 1, 0); for (let i = 0; i < 6; i++) id.push(b + i, b + 6, b + (i + 1) % 6); } cone.setAttribute('position', new T.Float32BufferAttribute(p, 3)); cone.setAttribute('normal', new T.Float32BufferAttribute(nn, 3)); cone.setIndex(id); }
  trees = inst(cone, low ? 74 : 120, 21, `on*=smoothstep(.25,.6,k.r-r2.x*.35);float hh=(13.+r2.y*15.)*on;q*=vec3(hh,hh,hh);vr=vec4(r,r2.x,position.y);`, `c=mix(vec3(.018,.034,.016),vec3(.045,.066,.026),vr.x)*(.35+.9*vr.w);`);
  const box = new T.BoxGeometry(1, 1, 1); box.translate(0, .5, 0);
  city = inst(box, low ? 56 : 92, 44, `on*=step(r2.x*.75+.12,k.g);float hh=r.y>.82?26.+r2.y*30.:8.+r2.y*9.;q*=vec3(14.+r.x*20.,hh,12.+r2.y*14.)*step(.01,on);q.y*=on;vr=vec4(r,q.y,r2.y);if(r.x>.5){q=q.zyx;vn=vn.zyx;}`, `c=mix(vec3(.42,.40,.37),mix(vec3(.5,.44,.36),vec3(.36,.38,.41),vr.x),vr.w);if(n.y>.5)c=mix(vec3(.2,.19,.18),vec3(.3,.12,.08),step(.7,vr.y)*step(vr.y,.82));else{vec2 g=vec2((abs(n.x)>.5?wp.z:wp.x)/3.4,vr.z/3.1);vec2 f=fract(g);float w=step(.25,f.x)*step(f.x,.75)*step(.3,f.y)*step(f.y,.8)*smoothstep(2200.,300.,t);float l=step(.58,fract(sin(dot(floor(g),vec2(41.3,289.1)))*4375.5));c=mix(c,vec3(.05,.065,.08),w);em=vec3(1.,.66,.3)*w*l*night*1.6;}`);
  return group;
}
export function setTod(i) { tex.B.todW.value.set(+(i === 0), +(i === 1), +(i === 2)); }
export function updTerrain(e) { let pv; lod.forEach((l, i) => { const q = l.s * 2, x = Math.round(e.x / q) * q, z = Math.round(e.z / q) * q; l.m.uniforms.lv.value.set(x, z, l.s, 0); if (pv) l.m.uniforms.inn.value.set(pv[0], pv[1], pv[2] - l.s * .5, 0); pv = [x, z, l.h]; }); for (const t of [trees, city]) { t.m.uniforms.ctr.value.set(Math.floor(e.x / t.S), Math.floor(e.z / t.S)); t.o.visible = e.y - height(e.x, e.z) < 1500; } }
