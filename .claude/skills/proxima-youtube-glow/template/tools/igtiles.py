# python -I tools/igtiles.py <скрин.png> <y_первого_ряда> <высота_плитки> <рядов> [старт_номера]
# Режет скрин профиля Instagram (3 колонки) на отдельные рилсы с просмотрами → engine/frames/ig/<n>.jpg
# Как у Нұрсерік: потом в сцене 15 самых просматриваемых, 3 ряда по 5, по одному на затемнённом фоне, топ-3 с синей обводкой.
# Координаты бери в пикселях САМОГО скрина (айфон: 1290 px в ширину), не уменьшенной копии.
# Сортировку по просмотрам делай сам: переименуй файлы 1.jpg, 2.jpg … от самых сильных.
import os, sys
from PIL import Image
src, y0, th, rows = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), int(sys.argv[4])
n = int(sys.argv[5]) if len(sys.argv) > 5 else 1
im = Image.open(src).convert("RGB"); W = im.width; gap = round(W * .0045); tw = (W - 2 * gap) / 3
out = os.path.join("engine", "frames", "ig"); os.makedirs(out, exist_ok=True)
for r in range(rows):
    for c in range(3):
        x = round(c * (tw + gap)); y = y0 + r * (th + gap)
        im.crop((x + 2, y + 2, round(x + tw) - 2, y + th - 2)).save(os.path.join(out, f"{n}.jpg"), quality=95); n += 1
print("плиток:", n - 1)
