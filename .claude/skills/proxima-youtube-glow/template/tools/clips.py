# python -I tools/clips.py <vert|horiz> <имя_папки> <видео1> [видео2 ...]
# Готовые работы автора → кадры 3 с для сцен «колонки работ» / превью в окне Claude: engine/frames/<имя_папки>/<n>/f%05d.jpg
# vert = 9:16 (450×800), horiz = 16:9 (640×360). Кусок берётся с 35 % длины ролика (там обычно уже «мясо», а не заставка).
# Правило Нұрсерік: НИКАКИХ повторов — две похожие работы (тот же креатив в двух версиях) не ставить рядом.
import os, subprocess, sys
kind, name, files = sys.argv[1], sys.argv[2], sys.argv[3:]
vf = {"vert": "scale=450:800:force_original_aspect_ratio=increase:flags=lanczos,crop=450:800",
      "horiz": "scale=640:360:force_original_aspect_ratio=increase:flags=lanczos,crop=640:360"}[kind]
for i, p in enumerate(files):
    out = os.path.join("engine", "frames", name, str(i + 1)); os.makedirs(out, exist_ok=True)
    d = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", p], capture_output=True, text=True).stdout)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", str(d * .35), "-t", "3", "-i", p, "-vf",
                    vf + ",fps=30,setparams=color_primaries=unknown:color_trc=unknown:colorspace=unknown", "-q:v", "3",
                    os.path.join(out, "f%05d.jpg")], check=True)
    print(out, "←", os.path.basename(p), flush=True)
