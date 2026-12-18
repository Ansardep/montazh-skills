// node engine/stills.mjs <html> <out.jpg> t1 t2 ... — кадры страницы на секундах, листом 3 в ряд (для проверки глазами)
import puppeteer from 'puppeteer-core';
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { CHROME } from './chrome.mjs';
const [html, out, ...ts] = process.argv.slice(2);
const br = await puppeteer.launch({ headless: true, executablePath: CHROME, args: ['--allow-file-access-from-files'] });
const p = (await br.pages())[0];
await p.setViewport({ width: 1920, height: 1080 });
p.on('pageerror', e => console.error('Ошибка:', e.message));
await p.goto('file://' + path.resolve(html) + (process.env.REF ? '#ref' : ''), { waitUntil: 'networkidle0' });
await p.evaluate(() => document.fonts.ready);
const dir = path.join(path.dirname(out), '_st'); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
let i = 0;
for (const t of ts) {
  await p.evaluate(t => window.render(t), +t);
  await p.screenshot({ path: `${dir}/s${String(i++).padStart(3, '0')}.png` });
}
await br.close();
const cols = 3, rows = Math.ceil(ts.length / cols);
execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', '1', '-i', `${dir}/s%03d.png`, '-vf',
  `scale=640:-1,tile=${cols}x${rows}:padding=4`, '-frames:v', '1', out]);
console.log('кадры:', ts.join(' '));
