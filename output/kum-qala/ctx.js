// Ортақ күй: барлық модульдер осы нысан арқылы байланысады.
export const G = { time: 0, dt: 0, chars: [], q: {} };
export const $ = id => document.getElementById(id), clamp = (x, a, b) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t, rand = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.random() * a.length | 0], damp = (a, b, k, dt) => mix(a, b, 1 - Math.exp(-k * dt));
