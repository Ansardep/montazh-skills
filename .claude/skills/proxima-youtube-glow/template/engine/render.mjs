// node engine/render.mjs <html> <start> <end> <full|over> <out.mp4>   (обычно его вызывает build.py, вручную не нужно)
// Рисует страницу кадр за кадром и сразу отдаёт кадры в ffmpeg. HD=1 — Full HD (по умолчанию в build.py), без него 4K.
// full — непрозрачная графика (с кадром спикера внутри страницы, BG0 + JPG=1 — в 5–8 раз быстрее PNG); over — прозрачный слой поверх исходника.
import puppeteer from 'puppeteer-core';
import fs from 'fs';
import path from 'path';
import { spawn } from 'child_process';

const [html, S, E, MODE, OUT] = process.argv.slice(2);
const s = +S, e = +E, FPS = 30, PAGES = +(process.env.PAGES || 3);
const SRC = process.env.SRC || JSON.parse(fs.readFileSync('config.json', 'utf8')).source;
const n = Math.round((e - s) * FPS), HD = !!process.env.HD;   // HD=1 — Full HD 1920×1080
import { CHROME } from './chrome.mjs';
// x264: CRF 16 в Full HD / 15 в 4K — визуально без потерь. Одинаковые настройки у всех кусков → склейка без пережатия
const ENC = ['-c:v', 'libx264', '-preset', HD ? 'veryfast' : 'medium', '-crf', HD ? '16' : '15', '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-color_range', 'tv', '-g', '60',
  '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-video_track_timescale', '15360'];

const open = async () => {
  const br = await puppeteer.launch({ headless: true, executablePath: CHROME, protocolTimeout: 900000,
    args: ['--allow-file-access-from-files', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--force-color-profile=srgb'] });
  const p = (await br.pages())[0];
  await p.setViewport({ width: 1920, height: 1080, deviceScaleFactor: HD ? 1 : 2 });
  p.on('pageerror', er => console.error('Ошибка на странице:', er.message));
  p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) console.error('console:', m.text()); });   // нет Gotham/картинки — не ошибка, берётся Inter
  await p.goto('file://' + path.resolve(html) + (HD ? '#hd' : '') + (process.env.BG0 ? '&bg=' + process.env.BG0 : ''), { waitUntil: 'networkidle0' });
  await p.evaluate(() => document.fonts.ready);
  return { br, p };
};

const ff = MODE === 'over'
  ? ['-v', 'error', '-y', '-ss', String(s), '-t', String(n / FPS), '-i', SRC, '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'png', '-i', '-',
     '-filter_complex', (HD ? '[0:v]scale=1920:1080:flags=lanczos[b];' : '') + '[1:v]format=rgba[o];' + (HD ? '[b]' : '[0:v]') + '[o]overlay=0:0:format=auto:eof_action=pass,format=yuv420p[v]', '-map', '[v]', ...ENC, '-an', OUT]
  : ['-v', 'error', '-y', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', process.env.JPG ? 'mjpeg' : 'png', '-i', '-', '-vf', (process.env.JPG ? 'format=rgb24,lutrgb=r=clipval+3:g=clipval+2:b=clipval+3,'.replace(/clipval\+(\d)/g, "'clip(val+$1,0,255)'") : '') + (HD ? 'scale=1920:1080' : 'scale=3840:2160') + ':flags=lanczos:out_range=tv:out_color_matrix=bt709,format=yuv420p', ...ENC, '-an', OUT];
const enc = spawn('ffmpeg', ff, { stdio: ['pipe', 'inherit', 'inherit'] });

const t0 = Date.now();
const tabs = await Promise.all(Array.from({ length: PAGES }, open));
const buf = new Map(); let next = 0;
const flush = async () => {
  while (buf.has(next)) {
    const b = buf.get(next); buf.delete(next); next++;
    if (!enc.stdin.write(b)) await new Promise(r => enc.stdin.once('drain', r));
  }
};
await Promise.all(tabs.map(async ({ p }, k) => {
  for (let i = k; i < n; i += PAGES) {
    while (i - next > PAGES * 6) await new Promise(r => setTimeout(r, 15));   // не убегать далеко вперёд — память
    await p.evaluate(t => window.render(t), s + i / FPS);
    const b = await p.screenshot(MODE === 'over' ? { type: 'png', omitBackground: true } : process.env.JPG ? { type: 'jpeg', quality: 95 } : { type: 'png' });
    buf.set(i, b); await flush();
    if (i % 30 === 0) process.stdout.write(`\r${path.basename(OUT)}: ${Math.round(next / n * 100)}%  ${((Date.now() - t0) / 1000).toFixed(0)} с   `);
  }
}));
await flush(); enc.stdin.end();
await new Promise(r => enc.on('close', r));
await Promise.all(tabs.map(({ br }) => br.close()));
console.log(`\r${path.basename(OUT)}: готово, ${n} кадров за ${((Date.now() - t0) / 1000).toFixed(0)} с`);
