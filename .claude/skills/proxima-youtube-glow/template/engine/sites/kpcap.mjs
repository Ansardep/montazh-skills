// node engine/sites/kpcap.mjs <сцена> — снимает сайт Kinopark покадрово (своё время страницы) в engine/frames/br2/<сцена>/f%05d.jpg, 1920×1080
import { CHROME } from '../chrome.mjs';
import puppeteer from 'puppeteer-core'; import path from 'path'; import fs from 'fs';
const NAME = process.argv[2];
// страница-обёртка: базовый адрес сайта, своё время, крючки к сцене
const SRC = 'engine/sites/kp_src.html', PG = 'engine/sites/kinopark.html';
let h = fs.readFileSync(SRC, 'utf8');
h = h.replace('<head>', `<head><base href="https://nurserik-sites.pages.dev/kinopark/">
<script>(()=>{let vt=0;const q=[];performance.now=()=>vt;const D0=Date.now();Date.now=()=>D0+vt;
window.requestAnimationFrame=f=>{q.push(f);return q.length};window.cancelAnimationFrame=()=>{};
window.__step=ms=>{vt+=ms;const a=q.splice(0);a.forEach(f=>{try{f(vt)}catch(e){console.error(e)}});};})();</script>
<style>a[href="/#cases"]{display:none!important}#toast,.toast{display:none!important}</style>`);
h = h.replace('function loop(){', 'window.__P={seats,state,orbit,look,get tween(){return tween},goSeat,goOver,toggleSeat,setLights};\nfunction loop(){');
fs.writeFileSync(PG, h);
const ease = k => k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2, cl = x => Math.max(0, Math.min(1, x));
const seat = (r, f) => `__P.seats.filter(s=>s.row===${r}&&!s.taken).sort((a,b)=>Math.abs(a.num/a.n-${f})-Math.abs(b.num/b.n-${f}))[0]`;
const S = {
  // обзор зала → место в 6 ряду → вид → место в 15 ряду → вид → снова обзор
  '12_kinopark': { n: 657, at: [[4.8, `__P.toggleSeat(${seat(6, .5)},false)`], [5.2, `__P.goSeat(__P.state.selected.at(-1))`],
      [10.6, `__P.toggleSeat(${seat(15, .4)},false)`], [11.0, `__P.goSeat(__P.state.selected.at(-1))`], [16.4, `__P.goOver()`]],
    per: `(t)=>{ const P=__P; if(P.state.mode==='over' && !P.tween){ P.orbit.vth=0; P.orbit.vph=0; P.orbit.th += t<5 ? .0032 : .0026; }
      else if(P.state.mode==='seat'){ const a = t<11 ? 7.2 : 13.0, u = cl((t-a)/3.2); P.look.yaw = (t<11 ? -.35 : .35) + (t<11 ? .7 : -.7)*ease(u); } }` },
  'mix_kp': { n: 75, warm: 2.6, at: [[0, `__P.toggleSeat(${seat(9, .55)},false);__P.goSeat(__P.state.selected.at(-1))`]],
    per: `(t)=>{ const P=__P; if(P.state.mode==='seat'){ P.look.yaw = .3 - .55*ease(cl(t/2.5)); } }` },
};
const sc = S[NAME]; if (!sc) throw new Error('нет сцены ' + NAME);
const out = `engine/frames/br2/${NAME}`; fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
const br = await puppeteer.launch({ headless: true, executablePath: CHROME, protocolTimeout: 0, args: ['--allow-file-access-from-files', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const p = (await br.pages())[0]; await p.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
p.on('pageerror', e => console.log('err', e.message));
await p.goto('file://' + path.resolve(PG), { waitUntil: 'networkidle0', timeout: 120000 });
await new Promise(r => setTimeout(r, 4000));
await p.evaluate(`window.ease=${ease};window.cl=${cl};window.__per=${sc.per}`);
for (let i = 0; i < 150; i++) await p.evaluate(() => __step(33.3333));
const step = 1 / 30, warm = sc.warm || 0, act = sc.at.slice();
let T = -warm;
for (let i = -Math.round(warm * 30); i < sc.n; i++, T += step) {
  while (act.length && (act[0][0] === 0 || act[0][0] <= T + 1e-6)) await p.evaluate(`{${act.shift()[1]}}`);
  await p.evaluate(t => { __per(t); __step(33.3333); }, T);
  if (i >= 0) { await p.screenshot({ path: `${out}/f${String(i + 1).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 93 }); if (i % 30 === 0) process.stdout.write(`\r${NAME} ${i}/${sc.n}`); }
}
await br.close(); console.log(`\r${NAME} готово ${sc.n}`);
