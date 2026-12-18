# python tools/transcribe_whisper.py media/source.mp4 kk engine/out/words.json   (ru — для русского)
# Слова с временем: номер, слово, начало, конец. Файл пишется сразу в UTF-8 (без «>» — в PowerShell он ломает кириллицу).
# Модель whisper large-v3-turbo скачивается сама при первом запуске (~1.6 ГБ), дальше работает без интернета.
# На слабом ноутбуке: переменная WHISPER_MODEL=medium (быстрее, чуть хуже). 15 минут видео ≈ 10–25 минут распознавания.
import sys, os, json, subprocess, numpy as np
from faster_whisper import WhisperModel

if len(sys.argv) < 2: sys.exit('usage: transcribe_whisper.py <видео> [kk|ru] [words.json]')
src, lang = sys.argv[1], (sys.argv[2] if len(sys.argv) > 2 else "kk")
out = sys.argv[3] if len(sys.argv) > 3 else "engine/out/words.json"
model = os.environ.get("WHISPER_MODEL", "large-v3-turbo")
pcm = subprocess.run(["ffmpeg", "-v", "error", "-i", src, "-ac", "1", "-ar", "16000", "-f", "s16le", "-"],
                     capture_output=True, check=True).stdout
x = np.frombuffer(pcm, np.int16).astype(np.float32) / 32768
m = WhisperModel(model, device="cpu", compute_type="int8")
segs, _ = m.transcribe(x, language=lang, word_timestamps=True)
words = []
for s in segs:
    for w in s.words or []:
        t = w.word.strip()
        if t:
            words.append({"i": len(words), "w": t.lower().strip(".,!?«»…"), "s": round(w.start, 2), "e": round(w.end, 2)})
        if len(words) % 200 == 0 and words: print(f"\r{round(w.end)} с из {round(len(x) / 16000)}", end="", file=sys.stderr, flush=True)
os.makedirs(os.path.dirname(out) or ".", exist_ok=True)
json.dump({"duration": round(len(x) / 16000, 2), "words": words}, open(out, "w", encoding="utf-8"), ensure_ascii=False, indent=0)
print(f"\nслов: {len(words)} → {out}", file=sys.stderr)
