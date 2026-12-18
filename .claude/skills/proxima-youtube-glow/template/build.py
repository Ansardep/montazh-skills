# python -u build.py — собирает весь ролик: куски с графикой (engine/main.html) + чистые куски спикера, звук, склейка.
# Настройки — config.json. Куски называются по кадрам (fx_<от>_<до>.mp4, gap_<от>_<до>.mp4): после правок
# пересчитай engine/out/segs.json и sfx.json и удали только изменённые fx-куски — остальное не рендерится заново.
# Из обучения PROXIMA (Нұрсерік): Full HD, x264 veryfast CRF 16 — быстро и «хорошее качество, плотнее не надо».
# Любое видео (25/50/60 к/с, 4K) приводится к 1920×1080, 30 к/с — так кадры графики и звук совпадают до кадра.
import json, os, shutil, subprocess, sys, numpy as np
if not os.path.exists('config.json'): sys.exit('Нет config.json: скопируй config.example.json → config.json и впиши путь к видео в source')
C = json.load(open('config.json', encoding='utf-8'))
SRC, OUT = C['source'], 'engine/out/pieces'
if not os.path.exists(SRC): sys.exit('Не нашёл видео: ' + SRC + ' (проверь source в config.json)')
if not os.path.exists('engine/out/segs.json'): sys.exit('Сначала: node engine/segs.mjs')
os.environ['HD'] = '1'; os.environ['SRC'] = SRC; os.makedirs(OUT, exist_ok=True)
dur = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', SRC], capture_output=True, text=True).stdout)
HOOK = C.get('hook') or {}                       # готовый хук (необязательно): {"video": "...mp4", "audio": "...wav", "source_end": 35.03}
F0 = round(HOOK.get('source_end', 0) * 30)        # с какого кадра исходника начинается основная часть
FEND = round(C.get('end', dur) * 30)
ENC = ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '16', '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-color_range', 'tv', '-g', '60',
       '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-video_track_timescale', '15360']
segs = json.load(open('engine/out/segs.json', encoding='utf-8-sig'))
parts, f = [], F0
for a, b in segs:
    fa, fb = max(F0, round(a * 30)), min(FEND, round(b * 30))
    if fb <= fa: continue
    if fa > f: parts.append(('gap', f, fa))
    parts.append(('fx', fa, fb)); f = fb
if f < FEND: parts.append(('gap', f, FEND))
print('кусков', len(parts), '· графики', round(sum(b - a for k, a, b in parts if k == 'fx') / 30), 'с', flush=True)
lst = []
if HOOK.get('video'):
    hv = 'engine/out/hook_hd.mp4'
    if not os.path.exists(hv):
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', HOOK['video'], '-vf', 'fps=30,scale=1920:1080:flags=lanczos,format=yuv420p', *ENC, '-an', hv], check=True)
    lst.append(f"file '{os.path.abspath(hv)}'")
for k, a, b in parts:
    o = f"{OUT}/{k}_{a}_{b}.mp4"; lst.append(f"file '{os.path.abspath(o)}'")
    if os.path.exists(o) and os.path.getsize(o) > 10000: continue
    ss = f"{max(0, a / 30 - .004):.4f}"
    if k == 'gap':
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', ss, '-i', SRC, '-frames:v', str(b - a), '-vf', 'fps=30,scale=1920:1080:flags=lanczos,format=yuv420p', *ENC, '-an', o + '.tmp.mp4'], check=True)
    else:
        # кадр спикера кладём прямо на страницу и снимаем JPEG — в 5–8 раз быстрее PNG с прозрачностью
        bg = 'engine/frames/_bg'; shutil.rmtree(bg, ignore_errors=True); os.makedirs(bg)
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', ss, '-i', SRC, '-frames:v', str(b - a), '-vf',
                        'fps=30,scale=1920:1080:flags=lanczos:in_color_matrix=bt709:out_color_matrix=bt601:out_range=pc,format=yuvj420p', '-q:v', '2', bg + '/f%05d.jpg'], check=True)
        for tr in range(3):   # Chrome иногда падает на длинном куске — повтор
            if subprocess.run(['node', 'engine/render.mjs', 'engine/main.html', ss, f"{float(ss) + (b - a) / 30:.4f}", 'full', o + '.tmp.mp4'], env=dict(os.environ, BG0=str(a), JPG='1')).returncode == 0: break
        else: raise SystemExit('не получилось: ' + o)
        shutil.rmtree(bg, ignore_errors=True)
    os.replace(o + '.tmp.mp4', o); print('готов', k, a, b, flush=True)
open('engine/out/list.txt', 'w', encoding='utf-8').write('\n'.join(lst))
# звук: хук + голос исходника + тихие звуки под голосом (громче в паузах, тише на словах). Музыку автор кладёт сам.
SR = 48000
def load(p, ss=None):
    a = ['ffmpeg', '-v', 'error'] + (['-ss', str(ss)] if ss is not None else []) + ['-i', p, '-vn', '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-']
    return np.frombuffer(subprocess.run(a, capture_output=True).stdout, np.float32).reshape(-1, 2).copy()
voice = load(SRC, F0 / 30)[:round((FEND - F0) / 30 * SR)]; n = len(voice)
fx = np.zeros_like(voice)
for t, name, vol in json.load(open('engine/out/sfx.json', encoding='utf-8')):
    p = f'a/sfx/{name}.wav'
    if not os.path.exists(p): continue
    b = load(p); pk = 0
    if name.startswith(('w_', 'whoosh', 'swish', 'trans')): pk = min(int(np.argmax(np.abs(b[:, 0]))), int(.5 * SR))   # вжух: пик ровно на событии
    o = int(round((t - F0 / 30) * SR)) - pk; a0, b0 = max(0, o), max(0, -o); m = min(n - a0, len(b) - b0)
    if m > 0: fx[a0:a0 + m] += b[b0:b0 + m] * vol
env = np.sqrt(np.convolve((voice ** 2).mean(1), np.ones(1440) / 1440, 'same'))
talk = np.convolve((env > .02).astype(np.float32), np.ones(4800) / 4800, 'same')[:, None]
mix = voice + fx * (.8 - .5 * talk)
if HOOK.get('audio'): mix = np.concatenate([load(HOOK['audio']), mix])
pk = np.abs(mix).max(); mix *= .97 / pk if pk > .97 else 1
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'aac', '-b:a', '320k', 'engine/out/mix.m4a'], input=mix.astype(np.float32).tobytes(), check=True)
fin = C.get('output', 'ГОТОВО_1080.mp4')
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', 'engine/out/list.txt', '-i', 'engine/out/mix.m4a', '-map', '0:v', '-map', '1:a',
                '-c:v', 'copy', '-c:a', 'copy', '-shortest', '-movflags', '+faststart', fin], check=True)
print('ВСЁ ГОТОВО →', fin, flush=True)
