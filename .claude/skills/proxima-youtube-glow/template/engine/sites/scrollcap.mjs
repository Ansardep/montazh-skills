// node engine/sites/scrollcap.mjs <имя> <ссылка> <кадров> '<ключи [[сек, y],…]>' — любой сайт покадрово: плавная прокрутка по ключам, видео на странице перематываются ровно по кадру, CSS-анимации замедлены под шаг 1/30 с. Пишет engine/frames/br2/<имя>/f%05d.jpg
import { CHROME } from '../chrome.mjs';
import puppeteer from 'puppeteer-core'; import fs from 'fs';
const [NAME, URL, N, KEYS] = process.argv.slice(2);
// ключи прокрутки: [секунда, y в пикселях]. Пример для 18 с: [[0,0],[3,120],[4.4,1700],[7.6,4350],[12.6,7100],[17.9,9700]]
const sc = { n: +N, k: JSON.parse(KEYS) };
const eio = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
const Y = t => { const k = sc.k; if (t <= k[0][0]) return k[0][1]; for (let i = 1; i < k.length; i++) if (t <= k[i][0]) { const [a, ya] = k[i - 1], [b, yb] = k[i]; return ya + (yb - ya) * eio((t - a) / (b - a)); } return k.at(-1)[1]; };
const out = `engine/frames/br2/${NAME}`; fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
const br = await puppeteer.launch({ headless: true, executablePath: CHROME, protocolTimeout: 0, args: ['--allow-file-access-from-files', '--autoplay-policy=no-user-gesture-required', '--hide-scrollbars'] });
const p = (await br.pages())[0]; await p.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
await p.evaluateOnNewDocument(() => { let vt = 0; const q = []; performance.now = () => vt; const D0 = Date.now(); Date.now = () => D0 + vt;
  window.requestAnimationFrame = f => { q.push(f); return q.length }; window.cancelAnimationFrame = () => {};
  window.__step = ms => { vt += ms; const a = q.splice(0); a.forEach(f => { try { f(vt) } catch (e) {} }); };
  window.__vids = async () => { await Promise.all([...document.querySelectorAll('video')].map(v => { v.pause(); if (!v.duration) return; const ct = (vt / 1000) % v.duration; if (Math.abs(v.currentTime - ct) < .001) return; return new Promise(r => { v.addEventListener('seeked', r, { once: true }); v.currentTime = ct; setTimeout(r, 800); }); })); }; });
await p.goto(URL, { waitUntil: 'networkidle2', timeout: 60000 });
await p.addStyleTag({ content: 'html{scroll-behavior:auto!important}' });
const cdp = await p.target().createCDPSession(); await cdp.send('Animation.enable'); await cdp.send('Animation.setPlaybackRate', { playbackRate: .1 });
await new Promise(r => setTimeout(r, 2500));
await p.evaluate(y => scrollTo(0, y), Y(0));
for (let i = 0; i < 40; i++) { await p.evaluate(() => __step(33.333)); await new Promise(r => setTimeout(r, 40)); }
for (let i = 0; i < sc.n; i++) {
  const t0 = Date.now(), t = i / 30;
  await p.evaluate(async y => { scrollTo(0, y); __step(33.333); await __vids(); }, Y(t));
  const left = 333 - (Date.now() - t0); if (left > 0) await new Promise(r => setTimeout(r, left));   // CSS-время ровно 33 мс на кадр
  await p.screenshot({ path: `${out}/f${String(i + 1).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 93 });
  if (i % 30 === 0) process.stdout.write(`\r${NAME} ${i}/${sc.n}`);
}
await br.close(); console.log(`\r${NAME} готово ${sc.n}`);
