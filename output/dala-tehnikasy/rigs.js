// Сүйегі бар модельдер (адам, мал): жүктеу, көшіру, қозғалту.
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SU from 'three/addons/utils/SkeletonUtils.js';
import { scene } from './game.js';
const L = new GLTFLoader(), TL = new T.TextureLoader(), cache = {}, tx = {};
const tex = (n, ext) => tx[n] ??= (() => { const t = TL.load(`assets/${n}.${ext}`); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; return t; })();
const tpl = n => cache[n] ??= L.loadAsync(`assets/${n}.glb`).then(r => { const g = r.scene; g.scale.setScalar(.01); g.traverse(m => { if (!m.isMesh) return; const k = m.material.name, f = k === 'main' ? 'horse_brown_saddle' : k === 'reins' ? 'horse_reins' : k, op = /opacity/.test(f); m.material = new T.MeshStandardMaterial({ map: tex(f, op ? 'webp' : 'jpg'), roughness: /head/.test(f) ? .62 : .88, alphaTest: op ? .35 : 0, side: op ? T.DoubleSide : T.FrontSide, color: 0xffffff, envMapIntensity: 1.7 }); m.userData.n = f; m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; }); return g; });
export async function spawn(n) { const g = SU.clone(await tpl(n)), o = new T.Group(); o.add(g); const rig = new Rig(o); scene.add(o); return rig; }
const q = new T.Quaternion(), X = new T.Vector3(1, 0, 0), Zv = new T.Vector3(0, 0, 1);
export class Rig { constructor(o) { this.o = o; this.b = {}; o.updateMatrixWorld(true); o.traverse(b => { if (!b.isBone && !/^(Bip0|[a-z]+_)/.test(b.name) || b.isMesh) return; const k = b.name.replace(/^(Bip0\d|[a-z]+)[_ ]/, ''); b.getWorldQuaternion(q); const p = new T.Quaternion(); b.parent.getWorldQuaternion(p).invert(); this.b[k] = { b, r: b.quaternion.clone(), x: X.clone().applyQuaternion(p), z: Zv.clone().applyQuaternion(p) }; }); }
  sw(n, a, ax = 'x') { const e = this.b[n]; if (e) e.b.quaternion.setFromAxisAngle(e[ax], a).multiply(e.r); return this; }
  add(n, a, ax = 'x') { const e = this.b[n]; if (e) e.b.quaternion.premultiply(q.setFromAxisAngle(e[ax], a)); return this; } }
// Адам анимациялары
let clips; const made = {};
export const loadClips = () => clips ??= fetch('assets/clips.json').then(r => r.json());
export async function person(n, child) { const rig = await spawn(n), C = await loadClips(), mx = new T.AnimationMixer(rig.o), A = {}; const key = child ? 'c' : 'a'; for (const k in C) { const c = made[key + k] ??= new T.AnimationClip(k, C[k].d, C[k].t.map(t => { const pos = t.n.endsWith('position'), nm = child ? t.n.replace('Bip01', 'Bip02') : t.n; return new (pos ? T.VectorKeyframeTrack : T.QuaternionKeyframeTrack)(nm, t.t, pos && child ? t.v.map(v => v * .79) : t.v); })); A[k] = mx.clipAction(c); } rig.mx = mx; rig.A = A; rig.cur = null;
  rig.play = (k, sp = 1) => { if (rig.cur !== k) { const a = A[k]; a.reset().setEffectiveWeight(1).fadeIn(.25).play(); if (rig.cur) A[rig.cur].fadeOut(.25); else mx.update(0); if (k !== 'walk' && k !== 'run') a.time = Math.random() * a.getClip().duration; rig.cur = k; } A[k].timeScale = sp; }; return rig; }
