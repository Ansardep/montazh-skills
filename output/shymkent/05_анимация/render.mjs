// node render.mjs plan | stills 1 5 9 | full
import puppeteer from 'puppeteer-core';
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
const [mode = 'plan', ...args] = process.argv.slice(2);
const SC = JSON.parse(fs.readFileSync('script.json', 'utf8'));
const FPS = 30, [W, H] = [720, 1280], GAP = SC.gap ?? 0.25;
fs.mkdirSync('out', { recursive: true });
const probe = f => +execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString();

let t = 0.5; const lines = SC.lines.map(L => { const d = L.to - L.from, e = Object.assign({}, L, { t0: t, t1: t + d }); t += d + GAP; return e });
const TOT = lines[lines.length - 1].t1 + (SC.tail ?? 1.2), N = Math.round(TOT * FPS);
// кадр ауысулары
const ev = [];
for (const e of lines) { ev.push({ t: e === lines[0] ? 0 : e.t0 - 0.15, set: e.set, shot: e.shot }); for (const [off, set, shot] of (e.cuts || [])) ev.push({ t: e.t0 + off, set, shot }) }
ev.sort((a, b) => a.t - b.t); ev.forEach((x, i) => { if (!x.set) x.set = ev[i - 1].set });
const subs = []; for (const e of lines) for (const [s, z, txt, ws, key] of (e.subs || [])) subs.push({ s: e.t0 + s, e: e.t0 + z, ws: ws.map(([a, w]) => [e.t0 + a, w]), key });
const titles = []; for (const e of lines) for (const [s, z, sm, big] of (e.titles || [])) titles.push({ s: e.t0 + s, e: e.t0 + z, sm, big });
const frames = [];
for (let i = 0; i < N; i++) {
  const tt = i / FPS; let k = 0; for (let j = 0; j < ev.length; j++) if (ev[j].t <= tt) k = j;
  const c = ev[k], nx = ev[k + 1] ? ev[k + 1].t : TOT;
  const sb = subs.find(s => tt >= s.s && tt < s.e), ti = titles.find(s => tt >= s.s && tt < s.e);
  let cta = -1; for (const e of lines) if (e.cta !== undefined && tt >= e.t0 + e.cta) cta = +(tt - e.t0 - e.cta).toFixed(3);
  const fade = Math.max(0, 1 - tt / .5, (tt - (TOT - .6)) / .6);
  frames.push({ t: +tt.toFixed(4), set: c.set, shot: c.shot, st: +(tt - c.t).toFixed(3), sd: +(nx - c.t).toFixed(3), cta, fade: +Math.min(1, fade).toFixed(3),
    sw: sb ? sb.ws.map(([a, w], j) => [w, +(tt - a).toFixed(3), j === sb.key ? 1 : 0]) : null,
    title: ti ? { s: ti.sm, b: ti.big, p: +(tt - ti.s).toFixed(3), q: +(ti.e - tt).toFixed(3) } : null });
}
if (mode === 'plan') { console.log(`Ұзақтығы ${TOT.toFixed(1)} с, ${N} кадр`); ev.forEach(x => console.log(x.t.toFixed(2), x.set, x.shot)); process.exit(0) }

const browser = await puppeteer.launch({ headless: true, executablePath: '/usr/bin/google-chrome', args: ['--allow-file-access-from-files', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage(); await page.setViewport({ width: W, height: H });
page.on('pageerror', e => console.error('Сахна қатесі:', e.message));
await page.goto('file://' + path.resolve('scene.html')); await page.waitForFunction(() => document.title === 'ready', { timeout: 180000 });
if (mode === 'stills') {
  for (const s of args.map(Number)) { await page.evaluate(f => renderFrame(f), frames[Math.min(N - 1, Math.round(s * FPS))]); await page.screenshot({ path: `out/still_${s}.jpg`, type: 'jpeg', quality: 90 }) }
  console.log('ok');
} else {
  if (!process.env.MUX) { fs.rmSync('out/frames', { recursive: true, force: true }); fs.mkdirSync('out/frames', { recursive: true }) }
  if (!process.env.MUX) for (let i = 0; i < N; i++) { await page.evaluate(f => renderFrame(f), frames[i]); await page.screenshot({ path: `out/frames/f${String(i).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 92 }); if (i % 60 === 0) process.stdout.write(`\rкадр: ${Math.round(i / N * 100)}%`) }
  const inA = [], flt = [], tr = [];
  lines.forEach(e => tr.push({ f: e.audio, a: e.from, b: e.to, at: e.t0, vol: 1 }));
  lines.forEach(e => (e.sfx || []).forEach(([off, f, vol]) => tr.push({ f, a: 0, b: probe(f), at: Math.max(0, e.t0 + off), vol })));
  tr.forEach((e, k) => { inA.push('-i', e.f); flt.push(`[${k + 1}:a]atrim=${e.a}:${e.b},asetpts=PTS-STARTPTS,aformat=sample_rates=44100:channel_layouts=mono,adelay=${Math.round(e.at * 1000)}:all=1,volume=${e.vol}[a${k}]`) });
  flt.push(`${tr.map((_, k) => `[a${k}]`).join('')}amix=inputs=${tr.length}:normalize=0:duration=longest,apad,atrim=0:${TOT.toFixed(3)},loudnorm=I=-15:TP=-2[vox]`);
  const mk = tr.length + 1; inA.push('-i', SC.music);
  flt.push(`[${mk}:a]aformat=sample_rates=44100:channel_layouts=mono,atrim=0:${TOT.toFixed(3)},afade=t=in:d=0.5,afade=t=out:st=${(TOT - 2).toFixed(2)}:d=2,volume=${SC.musicVol ?? .25}[mus]`);
  flt.push(`[vox][mus]amix=inputs=2:normalize=0:duration=first,alimiter=limit=0.89[aout]`);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', String(FPS), '-i', 'out/frames/f%05d.jpg', ...inA, '-filter_complex', flt.join(';'), '-map', '0:v', '-map', '[aout]',
    '-vf', 'scale=1080:1920:flags=lanczos', '-c:v', 'libx264', '-crf', '20', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-t', TOT.toFixed(3), '-movflags', '+faststart', 'out/final.mp4'], { stdio: ['ignore', 'ignore', 'inherit'] });
  console.log('\nДайын');
}
await browser.close();
