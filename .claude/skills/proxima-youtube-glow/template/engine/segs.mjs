// node engine/segs.mjs — какие отрезки ролика с графикой (window.SEGS) → engine/out/segs.json; заодно звуки (window.SFX) → engine/out/sfx.json
import puppeteer from 'puppeteer-core'; import path from 'path'; import fs from 'fs'; import { CHROME } from './chrome.mjs';
const br = await puppeteer.launch({ headless: true, executablePath: CHROME, args: ['--allow-file-access-from-files'] });
const p = (await br.pages())[0]; p.on('pageerror', e => console.error('Ошибка на странице:', e.message));
await p.goto('file://' + path.resolve('engine/main.html'), { waitUntil: 'networkidle0' });
fs.mkdirSync('engine/out', { recursive: true });
fs.writeFileSync('engine/out/segs.json', JSON.stringify(await p.evaluate(() => window.SEGS)));
fs.writeFileSync('engine/out/sfx.json', JSON.stringify(await p.evaluate(() => window.SFX)));
console.log('segs.json и sfx.json готовы'); await br.close();