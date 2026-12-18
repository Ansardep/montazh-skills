// node engine/sites/kcap.mjs <сцена> — снимает сайт Қайрата покадрово (своё время страницы) в engine/frames/br2/<сцена>/f%05d.jpg, 1920×1080
import { CHROME } from '../chrome.mjs';
import puppeteer from 'puppeteer-core'; import path from 'path'; import fs from 'fs';
const NAME = process.argv[2];
const ease = k => k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2, cl = x => Math.max(0, Math.min(1, x));
// сценарий: n кадров; at — разовые действия по секунде; per(t) — плавное движение камеры каждый кадр (код в странице)
const S = {
  '06_kairat_site': { n: 414, time: 'night', at: [[3.2, `__K.enterSector(__K.sectors.find(s=>s.id==='N1'))`], [8.4, `const s=__K.sectors.find(s=>s.id==='N1'); __K.enterSeat(s, Math.floor(s.seats.length*.45))`]],
    per: `(t)=>{ const K=__K; if(t<3.2){ K.orbit.az = 2.0 + t*.09; K.orbit.rad = 330 - t*18; } else if(!K.tween && !K.look && t<8.4){ K.orbit.az += .0016*Math.sin((t-5.2)*1.1); } else if(K.look && !K.tween){ const u=(t-10.6)/3.2; K.look.yaw = K.look.baseYaw + .55*Math.sin(Math.max(0,u)*Math.PI*.9 - .2); } }` },
  '07_kairat_view': { n: 291, time: 'sunset', at: [[0, `const s=__K.sectors.find(s=>s.id==='W5'); __K.enterSeat(s, Math.floor(s.seats.length*.5))`], [5.0, `const s=__K.sectors.find(s=>s.id==='E5'); __K.enterSeat(s, Math.floor(s.seats.length*.3))`]], warm: 2.4,
    per: `(t)=>{ const K=__K; if(K.look && !K.tween){ const u = t<5 ? (t-0)/5 : (t-7.2)/2.6; K.look.yaw = K.look.baseYaw + (t<5 ? -.6 + 1.1*ease(cl(u)) : .5 - .9*ease(cl(u))); K.look.pitch = Math.max(-.7, Math.min(.5, K.look.pitch)); } }` },
  '09_ticket': { n: 228, time: 'night', at: [[0, `const s=__K.sectors.find(s=>s.id==='W6'); __K.enterSeat(s, Math.floor(s.seats.length*.4))`]], warm: 2.6,
    per: `(t)=>{ const K=__K; if(K.look && !K.tween){ K.look.yaw = K.look.baseYaw - .35 + .7*ease(cl(t/7.6)); } }` },
  '10_player': { n: 288, time: 'sunset', at: [[0, `__K.enterTeam()`], [4.2, `__K.focusPlayer(__K.players.find(p=>(p.p&&p.p.num===14)||p.num===14) || __K.players[3])`]], warm: 2.4,
    per: `(t)=>{ const K=__K; if(!K.tween && !K.look){ K.orbit.az += t<4.2 ? .0022 : .0035; } }` },
  'mix_k': { n: 72, time: 'night', at: [[0, `const s=__K.sectors.find(s=>s.id==='S3'); __K.enterSeat(s, Math.floor(s.seats.length*.5))`]], warm: 2.6,
    per: `(t)=>{ const K=__K; if(K.look && !K.tween){ K.look.yaw = K.look.baseYaw + .3 - .5*ease(cl(t/2.4)); } }` },
};
const sc = S[NAME]; if (!sc) throw new Error('нет сцены ' + NAME);
const out = `engine/frames/br2/${NAME}`; fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
const br = await puppeteer.launch({ headless: true, executablePath: CHROME, protocolTimeout: 0, args: ['--allow-file-access-from-files', '--ignore-gpu-blocklist'] });
const p = (await br.pages())[0]; await p.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
p.on('pageerror', e => console.log('err', e.message));
await p.goto('file://' + path.resolve('engine/sites/kairat.html'), { waitUntil: 'networkidle0', timeout: 120000 });
await new Promise(r => setTimeout(r, 4000));
await p.evaluate(`window.ease=${ease};window.cl=${cl};window.__per=${sc.per};__K.setTime('${sc.time}')`);
for (let i = 0; i < 150; i++) await p.evaluate(() => __step(33.3333));     // загрузка и вступление
const step = 1 / 30, warm = sc.warm || 0, act = sc.at.slice();
// warm: первые действия до записи (чтобы кадр начинался уже на месте)
let T = -warm;
for (let i = -Math.round(warm * 30); i < sc.n; i++, T += step) {
  while (act.length && act[0][0] - warm <= T + 1e-6 + (act[0][0] === 0 ? warm : 0) && (act[0][0] === 0 ? true : act[0][0] <= T + 1e-6)) { await p.evaluate(`{${act.shift()[1]}}`); }
  await p.evaluate(t => { __per(t); __step(33.3333); }, T);
  if (i >= 0) { await p.screenshot({ path: `${out}/f${String(i + 1).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 93 }); if (i % 30 === 0) process.stdout.write(`\r${NAME} ${i}/${sc.n}`); }
}
await br.close(); console.log(`\r${NAME} готово ${sc.n}`);
