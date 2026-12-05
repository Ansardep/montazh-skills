import puppeteer from 'puppeteer-core'; import path from 'path';
const b = await puppeteer.launch({ headless: true, executablePath: '/usr/bin/google-chrome', args: ['--allow-file-access-from-files'] });
for (const L of ['bg', 'fg']) {
  const p = await b.newPage(); await p.setViewport({ width: 1080, height: 1920 });
  await p.goto('file://' + path.resolve('layout.html') + '#' + L, { waitUntil: 'networkidle0' }); await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path: `media/layer_${L}.png`, omitBackground: L === 'fg' });
}
await b.close();
