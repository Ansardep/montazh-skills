# RED NURS TITLES — Нұрсеріктің обучениесінен. Скилл Нұрсеріктің платформасындағы білімнен алынды, айдаладан емес.
# Трекинг головы по маскам: media/mask/*.png -> media/track.json  [[cx, cy, w], ...] на каждый кадр (сглажено)
import glob, json, numpy as np, cv2
T = []
for f in sorted(glob.glob('media/mask/*.png')):
    a = cv2.imdecode(np.fromfile(f, np.uint8), cv2.IMREAD_UNCHANGED)[:, :, 3]
    a = cv2.resize(a, (a.shape[1] // 4, a.shape[0] // 4)) > 128          # 360x270
    rows = np.where(a.any(1))[0]
    if len(rows) == 0: T.append(T[-1] if T else [180, 80, 60]); continue
    top = rows[0]; band = a[top:top + 55]                                 # голова ≈ верхние 220 px кадра персоны
    ys, xs = np.nonzero(band)
    cx, cy = xs.mean(), top + ys.mean()
    w = np.percentile(xs, 95) - np.percentile(xs, 5)
    T.append([cx * 4, cy * 4, w * 4])
T = np.array(T, float)
# сглаживание туда-обратно (без запаздывания), сильное — чтобы титры плавно шли за головой и не «улетали»
def ema(x, k):
    y = x.copy()
    for i in range(1, len(y)): y[i] = y[i - 1] + k * (y[i] - y[i - 1])
    for i in range(len(y) - 2, -1, -1): y[i] = y[i + 1] + k * (y[i] - y[i + 1])
    return y
S = np.stack([ema(T[:, 0], .1), ema(T[:, 1], .1), ema(T[:, 2], .08)], 1)
json.dump([[round(v, 1) for v in r] for r in S], open('media/track.json', 'w'))
print('frames', len(S), 'x', S[:, 0].min().round(), S[:, 0].max().round(), 'y', S[:, 1].min().round(), S[:, 1].max().round(), 'w', S[:, 2].mean().round())
