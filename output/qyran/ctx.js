// Ортақ күй мен көмекші функциялар.
import * as T from 'three';
export const G = { time: 0, dt: 0, planes: [], q: { hi: true }, tod: 0 };
export const $ = id => document.getElementById(id), clamp = (x, a, b) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t, rand = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.random() * a.length | 0], damp = (a, b, k, dt) => mix(a, b, 1 - Math.exp(-k * dt)), ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
export const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
// Барлық шейдерге ортақ жарық пен ауа
export const U = { sunD: { value: V(0, 1, 0) }, sunC: { value: new T.Color() }, skyZ: { value: new T.Color() }, skyH: { value: new T.Color() }, skyG: { value: new T.Color() }, haze: { value: 1 }, time: { value: 0 }, eye: { value: V() }, vol: { value: null }, cov: { value: .5 }, night: { value: 0 }, wind: { value: new T.Vector2() } };
export const ATM = `
uniform vec3 sunD,sunC,skyZ,skyH,skyG,eye;uniform float haze,time,cov,night;uniform vec2 wind;
vec3 skyc(vec3 d){float y=max(d.y,0.);float mu=max(dot(d,sunD),0.);vec3 c=mix(skyH,skyZ,1.-exp(-y*4.2));c=mix(c,skyZ*.62,smoothstep(.35,1.,y));
 float lo=exp(-y*5.);c+=skyG*(pow(mu,5.)*.42*lo+pow(mu,24.)*.38+pow(mu,220.)*.8);return c;}
vec3 fogc(vec3 d){return skyc(normalize(vec3(d.x,max(d.y,.015)+.03,d.z)));}
vec3 fogT(float t,vec3 d){float H=2300.,y=max(eye.y-650.,0.),k=t*d.y/H;float od=t*haze*exp(-y/H)*(abs(k)<1e-3?1.:(1.-exp(-min(max(k,-60.),60.)))/k)+t*haze*.10;return exp(-od*vec3(.62,.95,1.5));}
vec3 aerial(vec3 c,float t,vec3 d){vec3 e=fogT(t,d);return c*e+fogc(d)*(1.-e);}
`;
export const CL = `
uniform highp sampler3D vol;
const float C0=3650.,C1=6350.;
float covr(vec2 p){vec2 q=(p+wind)/41000.;float a=texture(vol,vec3(q,.37)).b,b=texture(vol,vec3(q*3.1+.3,.71)).b;return smoothstep(1.-cov-.16,1.-cov+.24,a*.68+b*.32);}
float cshade(vec3 w){vec3 p=w+sunD*((C0+700.-w.y)/max(sunD.y,.17));return 1.-.62*smoothstep(.25,.85,covr(p.xz))*smoothstep(C0+900.,C0-100.,w.y);}
`;
