# python -I tools/thumbzoom.py <вход.jpg> <выход.png> [приближение] — приближает кадр к правому верхнему углу:
# герой и эмблема Claude уходят вправо/в угол, слева остаётся небо. Без склеек. 1280×720
import sys
from PIL import Image
src, dst, k = sys.argv[1], sys.argv[2], float(sys.argv[3]) if len(sys.argv) > 3 else 1.14
W, H = 1280, 720
im = Image.open(src).convert("RGB").resize((round(W * k), round(H * k)), Image.LANCZOS)
x0, y0 = im.width - W, round((im.height - H) * 0.15)   # держим правый край, чуть выше середины (эмблема в углу)
im.crop((x0, y0, x0 + W, y0 + H)).save(dst); print(dst)
