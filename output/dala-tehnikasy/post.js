// Кадрды өңдеу: bloom, көлемді күн сәулесі, шаң-тұман, түс және виньетка.
import * as T from 'three';
const VS = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
const quad = new T.Mesh(new T.PlaneGeometry(2, 2)), qs = new T.Scene(), qc = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false; qs.add(quad);
const mat = (fs, uniforms, o = {}) => new T.ShaderMaterial({ vertexShader: VS, fragmentShader: 'varying vec2 u;' + fs, uniforms, depthTest: false, depthWrite: false, toneMapped: false, ...o });
const RT = (o = {}) => new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, ...o });
const main = RT({ samples: 4 }); main.depthTexture = new T.DepthTexture(4, 4); main.depthTexture.type = T.UnsignedIntType;
const dn = [RT(), RT(), RT(), RT(), RT()], up = [RT(), RT(), RT(), RT()], ray = [RT(), RT()];
const LIN = 'uniform float nr,fr;float dist(float d){return nr*fr/(fr-d*(fr-nr));}';
const mPre = mat('uniform sampler2D t;uniform vec2 p;uniform float th;void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++){vec2 o=vec2(i<2?-1.:1.,mod(float(i),2.)*2.-1.);c+=min(texture2D(t,u+o*p).rgb,vec3(14.));}c*=.25;float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*max(l-th,0.)/max(l,1e-4),1.);}', { t: { value: null }, p: { value: new T.Vector2() }, th: { value: 1 } });
const mDn = mat('uniform sampler2D t;uniform vec2 p;void main(){vec3 c=texture2D(t,u).rgb*4.;c+=texture2D(t,u+p).rgb+texture2D(t,u-p).rgb+texture2D(t,u+p*vec2(1.,-1.)).rgb+texture2D(t,u-p*vec2(1.,-1.)).rgb;gl_FragColor=vec4(c/8.,1.);}', { t: { value: null }, p: { value: new T.Vector2() } });
const mUp = mat('uniform sampler2D t,b;uniform vec2 p;void main(){vec3 c=vec3(0.);c+=texture2D(t,u+vec2(-2.,0.)*p).rgb+texture2D(t,u+vec2(2.,0.)*p).rgb+texture2D(t,u+vec2(0.,2.)*p).rgb+texture2D(t,u+vec2(0.,-2.)*p).rgb;c+=2.*(texture2D(t,u+p).rgb+texture2D(t,u-p).rgb+texture2D(t,u+p*vec2(1.,-1.)).rgb+texture2D(t,u-p*vec2(1.,-1.)).rgb);gl_FragColor=vec4(c/12.*.85+texture2D(b,u).rgb,1.);}', { t: { value: null }, b: { value: null }, p: { value: new T.Vector2() } });
// Күн сәулесі: аспан ашық жерлерден күнге қарай радиалды жинау
const mMask = mat(LIN + 'uniform sampler2D t,d;uniform vec2 s;uniform float as;void main(){float z=dist(texture2D(d,u).r);vec3 c=min(texture2D(t,u).rgb,vec3(4.));vec2 q=(u-s)*vec2(as,1.);gl_FragColor=vec4(c*smoothstep(500.,900.,z)*exp(-dot(q,q)*5.),1.);}', { t: { value: null }, d: { value: main.depthTexture }, s: { value: new T.Vector2() }, as: { value: 1.7 }, nr: { value: .1 }, fr: { value: 1800 } });
const mRay = mat('uniform sampler2D t;uniform vec2 s;uniform float k;void main(){vec2 d=(s-u)*k/12.,p=u+d*fract(sin(dot(gl_FragCoord.xy,vec2(12.98,78.2)))*43758.5);vec3 c=vec3(0.);float w=1.,a=0.;for(int i=0;i<12;i++){c+=texture2D(t,p).rgb*w;a+=w;w*=.93;p+=d;}gl_FragColor=vec4(c/a,1.);}', { t: { value: null }, s: { value: new T.Vector2() }, k: { value: .5 } });
const fin = { t: { value: null }, b: { value: null }, r: { value: null }, d: { value: main.depthTexture }, nr: { value: .1 }, fr: { value: 1800 }, rk: { value: 0 }, sc: { value: new T.Color() }, ex: { value: 1 }, nt: { value: 0 }, lo: { value: 0 }, tm: { value: 0 }, sv: { value: new T.Vector3() }, as: { value: new T.Vector2(1, 1) }, iv: { value: new T.Matrix4() }, pv: { value: new T.Matrix4() }, mb: { value: 0 }, mz: { value: new T.Vector2() } };
const mFin = mat(LIN + `uniform sampler2D t,b,r,d;uniform float rk,ex,nt,lo,tm;uniform vec3 sc,sv;uniform vec2 as,mz;uniform mat4 iv,pv;uniform float mb;
vec3 aces(vec3 c){c=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*c;vec3 a=c*(c+.0245786)-.000090537,b=c*(.983729*c+.432951)+.238081;return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*(a/b),0.,1.);}
void main(){vec3 c=texture2D(t,u).rgb;float dz=texture2D(d,u).r,z=min(dist(dz),900.);
if(mb>0.){vec4 w=iv*vec4(vec3(u,dz)*2.-1.,1.);w/=w.w;vec4 p=pv*w;vec2 m=(u-p.xy/p.w*.5-.5)*mb*smoothstep(mz.x,mz.y,z);float l=length(m);if(l>.0008&&p.w>0.){m*=min(1.,.022/l);float j=fract(sin(dot(gl_FragCoord.xy,vec2(12.98,78.2)))*43758.5);for(int i=0;i<6;i++)c+=texture2D(t,u+m*((float(i)+j)/6.-.5)).rgb;c/=7.;}}
vec3 v=normalize(vec3((u*2.-1.)*as,-1.));float g=pow(max(dot(v,sv),0.),6.);
c=mix(c,sc*(.22+.6*g),(1.-exp(-z*.0011))*(.18+.55*g*(.35+lo))*(1.-nt));
c+=texture2D(b,u).rgb*(.075+.05*nt);c+=texture2D(r,u).rgb*rk;
c=aces(c*ex);float l=dot(c,vec3(.2126,.7152,.0722));
c=mix(vec3(l),c,1.1-.12*nt);c=mix(c*vec3(.95,1.,1.05),c*vec3(1.05,1.005,.94),smoothstep(.08,.65,l));c=mix(c,c*c*(3.-2.*c),.1);
vec2 q=u-.5;c*=1.-dot(q,q)*.55;c+=(fract(sin(dot(gl_FragCoord.xy+tm,vec2(12.98,78.2)))*43758.5)-.5)*.009;
gl_FragColor=vec4(mix(c*12.92,1.055*pow(max(c,vec3(0.)),vec3(1./2.4))-.055,step(.0031308,c)),1.);}`, fin);
let W = 0, H = 0; const vp = new T.Matrix4(); const v = new T.Vector3(), cv = new T.Vector3();
export function postSize(w, h) { w = Math.max(16, w | 0); h = Math.max(16, h | 0); if (w === W && h === H) return; W = w; H = h; main.setSize(w, h); dn.forEach((r, i) => r.setSize(Math.max(2, w >> i + 1), Math.max(2, h >> i + 1))); up.forEach((r, i) => r.setSize(Math.max(2, w >> i + 1), Math.max(2, h >> i + 1))); ray.forEach(r => r.setSize(w >> 2, h >> 2)); }
export function postRender(R, scene, cam, o) {
  const go = (m, to) => { quad.material = m; R.setRenderTarget(to); R.render(qs, qc); }, px = (m, r) => m.uniforms.p.value.set(1 / r.width, 1 / r.height), au = R.shadowMap.autoUpdate;
  R.setRenderTarget(main); R.render(scene, cam); R.shadowMap.autoUpdate = false;
  mPre.uniforms.t.value = main.texture; px(mPre, main); mPre.uniforms.th.value = o.night > .5 ? .55 : 1.25; go(mPre, dn[0]);
  for (let i = 1; i < 5; i++) { mDn.uniforms.t.value = dn[i - 1].texture; px(mDn, dn[i - 1]); go(mDn, dn[i]); }
  for (let i = 3; i >= 0; i--) { const s = i === 3 ? dn[4] : up[i + 1]; mUp.uniforms.t.value = s.texture; mUp.uniforms.b.value = dn[i].texture; px(mUp, s); go(mUp, up[i]); }
  v.copy(o.sunDir).multiplyScalar(500).add(cam.position); cv.copy(o.sunDir).transformDirection(cam.matrixWorldInverse); const front = -cv.z; v.project(cam); const sx = v.x * .5 + .5, sy = v.y * .5 + .5, k = T.MathUtils.smoothstep(front, .1, .5) * (1 - T.MathUtils.smoothstep(Math.max(Math.abs(v.x), Math.abs(v.y)), 1, 2.2)) * (1 - o.night);
  fin.rk.value = k * (.35 + .3 * o.lo); if (k > .01) { mMask.uniforms.t.value = main.texture; mMask.uniforms.s.value.set(sx, sy); mMask.uniforms.as.value = cam.aspect; mMask.uniforms.nr.value = cam.near; mMask.uniforms.fr.value = cam.far; go(mMask, ray[0]); mRay.uniforms.s.value.set(sx, sy); mRay.uniforms.t.value = ray[0].texture; mRay.uniforms.k.value = .75; go(mRay, ray[1]); mRay.uniforms.t.value = ray[1].texture; mRay.uniforms.k.value = .22; go(mRay, ray[0]); }
  fin.t.value = main.texture; fin.b.value = up[0].texture; fin.r.value = ray[0].texture; fin.nr.value = cam.near; fin.fr.value = cam.far; fin.sc.value.copy(o.sun); fin.ex.value = o.ex; fin.nt.value = o.night; fin.lo.value = o.lo; fin.tm.value = (fin.tm.value + 7.3) % 100; fin.sv.value.copy(cv); { const t = Math.tan(cam.fov * Math.PI / 360); fin.as.value.set(t * cam.aspect, t); }
  vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); fin.iv.value.copy(vp).invert(); fin.mb.value = o.snap ? 0 : Math.min(1, .011 / Math.max(o.dt, .004)); fin.mz.value.set(...o.mz);
  go(mFin, null); fin.pv.value.copy(vp); R.shadowMap.autoUpdate = au;
}
/* Су бетіндегі толқын: екі буфер арасында толқын теңдеуін шешу */
const rp = [0, 1].map(() => new T.WebGLRenderTarget(160, 160, { type: T.HalfFloatType, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: false }));
const mRip = mat('uniform sampler2D t;uniform vec4 d;void main(){vec2 e=vec2(1./160.,0.);vec4 c=texture2D(t,u);float s=texture2D(t,u+e.xy).r+texture2D(t,u-e.xy).r+texture2D(t,u+e.yx).r+texture2D(t,u-e.yx).r;float v=(s*.5-c.g)*.982;vec2 q=(u-d.xy)*160.;v+=d.z*exp(-dot(q,q)/d.w);gl_FragColor=vec4(clamp(v,-2.,2.),c.r,0.,1.);}', { t: { value: null }, d: { value: new T.Vector4(0, 0, 0, 2) } });
let rT = 0; export const ripTex = { value: rp[0].texture };
export function ripple(R, dt, x, y, a, w = 2) { mRip.uniforms.d.value.set(x, y, a, w); rT = Math.min(rT + dt, .07); while (rT > .022) { rT -= .022; mRip.uniforms.t.value = rp[0].texture; quad.material = mRip; const o = R.getRenderTarget(); R.setRenderTarget(rp[1]); R.render(qs, qc); R.setRenderTarget(o); rp.reverse(); mRip.uniforms.d.value.z = 0; } ripTex.value = rp[0].texture; }
