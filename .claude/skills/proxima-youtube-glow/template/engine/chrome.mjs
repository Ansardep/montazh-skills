// Где Google Chrome у ученика: Windows (для всех / только для себя), Mac, Linux. Свой путь — переменная CHROME.
import fs from 'fs';
import path from 'path';
const L = process.env.LOCALAPPDATA || '';
const LIST = [
  process.env.CHROME,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  L && path.join(L, 'Google/Chrome/Application/chrome.exe'),
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  path.join(process.env.HOME || '', 'Applications/Google Chrome.app/Contents/MacOS/Google Chrome'),
  '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser',
].filter(Boolean);
export const CHROME = LIST.find(f => fs.existsSync(f));
if (!CHROME) { console.error('Не нашёл Google Chrome. Установи Chrome (google.com/chrome) или укажи путь в переменной CHROME.'); process.exit(1); }
