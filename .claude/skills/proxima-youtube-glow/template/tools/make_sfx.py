# python tools/make_sfx.py a/sfx — синтезирует ВСЕ звуки, которые зовёт движок (без лицензий, тихие и «дорогие»):
# w_soft, whoosh, swish, pop, tick, click, hit, ding, paper, dig1. Свои звуки с такими же именами — лучше: просто положи поверх.
# Существующие файлы не трогает (флаг --force — перезаписать).
import numpy as np, wave, os, sys
SR = 48000
out = sys.argv[1] if len(sys.argv) > 1 and not sys.argv[1].startswith('--') else 'a/sfx'
force = '--force' in sys.argv
os.makedirs(out, exist_ok=True)
rng = np.random.default_rng(7)
made = []

def save(name, x, peak=.9):
    p = os.path.join(out, name + '.wav')
    if os.path.exists(p) and not force: return
    x = np.asarray(x, np.float64); x = x / (np.max(np.abs(x)) + 1e-9) * peak
    fade = min(len(x), int(.004 * SR)); x[-fade:] *= np.linspace(1, 0, fade)
    st = np.stack([x, x], 1)
    w = wave.open(p, 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((st * 32767).astype(np.int16).tobytes()); w.close(); made.append(name)

def T(sec): n = int(sec * SR); return np.arange(n) / SR, n
def lowpass(x, a):   # быстрый однополюсный фильтр, a может быть массивом
    a = np.broadcast_to(np.asarray(a, np.float64), x.shape); y = np.empty_like(x); acc = 0.0
    for i in range(len(x)): acc += a[i] * (x[i] - acc); y[i] = acc
    return y
def band(x, lo, hi):  # полоса частот через FFT
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); X[(f < lo) | (f > hi)] = 0; return np.fft.irfft(X, len(x))

# w_soft — мягкий вжух 0.55 с, пик посередине (build.py ставит пик ровно на событие)
t, n = T(.55); k = t / t[-1]; bell = np.sin(np.pi * k) ** 3
save('w_soft', lowpass(rng.standard_normal(n), .02 + .10 * bell) * bell, .8)
# whoosh — вжух шире 0.75 с (полноэкранные вставки)
t, n = T(.75); k = t / t[-1]; bell = np.sin(np.pi * k ** .8) ** 2
save('whoosh', lowpass(rng.standard_normal(n), .02 + .22 * bell) * bell + np.sin(2 * np.pi * np.cumsum(90 + 60 * k) / SR) * bell * .15)
# swish — короткий 0.4 с
t, n = T(.4); k = t / t[-1]; bell = np.sin(np.pi * k) ** 2
save('swish', lowpass(rng.standard_normal(n), .04 + .16 * bell) * bell)
# pop — «буль» с падающим тоном 0.09 с
t, n = T(.09); f = 1100 * np.exp(-t * 28) + 280
save('pop', np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 40) * np.minimum(1, t / .002))
# tick — сухой тик 0.035 с
t, n = T(.035)
save('tick', (np.sin(2 * np.pi * 3200 * t) * .6 + band(rng.standard_normal(n), 2000, 9000) * .5) * np.exp(-t * 220), .7)
# click — клик мышкой/отправка 0.05 с (два щелчка)
t, n = T(.05); c = band(rng.standard_normal(n), 1500, 7000) * np.exp(-t * 300)
c2 = np.roll(c, int(.012 * SR)) * .5; c2[:int(.012 * SR)] = 0
save('click', c + c2 + np.sin(2 * np.pi * 2100 * t) * np.exp(-t * 250) * .3, .8)
# hit — мягкий удар для глав: саб + щелчок 1.1 с
t, n = T(1.1); f = 42 + 70 * np.exp(-t * 9)
save('hit', np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 3.2) + band(rng.standard_normal(n), 800, 6000) * np.exp(-t * 70) * .35)
# ding — лёгкий «дзынь» хорошего результата 1.2 с
t, n = T(1.2); s = np.zeros(n)
for fr, a, d in [(1760, 1, 4.5), (2637, .45, 6), (3520, .25, 8), (5274, .12, 11)]: s += np.sin(2 * np.pi * fr * t) * a * np.exp(-t * d)
save('ding', s * np.minimum(1, t / .003), .75)
# paper — шорох фото/карточки 0.25 с
t, n = T(.25); k = t / t[-1]
crackle = (rng.random(n) > .985) * rng.standard_normal(n)
save('paper', band(rng.standard_normal(n) * .4 + crackle * 3, 1200, 9000) * np.sin(np.pi * k) ** .6, .7)
# dig1 — цифровой блип плашки автора 0.16 с (две ноты)
t, n = T(.16); s = np.zeros(n)
for st, fr in [(0, 1318.5), (.06, 1975.5)]:
    m = t >= st; tt = t[m] - st; s[m] += np.sign(np.sin(2 * np.pi * fr * tt)) * .25 * np.exp(-tt * 45) + np.sin(2 * np.pi * fr * tt) * np.exp(-tt * 30)
save('dig1', s, .7)
print('звуки готовы:', ', '.join(made) if made else 'все уже были', '→', out)
