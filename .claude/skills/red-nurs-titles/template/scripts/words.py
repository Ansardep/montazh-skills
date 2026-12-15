# RED NURS TITLES — Нұрсеріктің обучениесінен. Скилл Нұрсеріктің платформасындағы білімнен алынды, айдаладан емес.
# Распознавание по словам: media/a.wav -> media/words.json (+ .txt по фразам)
import json, wave, numpy as np
from faster_whisper import WhisperModel
w = wave.open('media/a.wav'); a = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768
m = WhisperModel('large-v3', device='cpu', compute_type='int8')
segs, _ = m.transcribe(a, word_timestamps=True, language='kk', beam_size=5, vad_filter=True,
                       vad_parameters=dict(min_silence_duration_ms=300), condition_on_previous_text=False)
W = []; log = open('media/words.txt', 'w', encoding='utf-8')
for s in segs:
    log.write(f'[{s.start:.2f}-{s.end:.2f}] {s.text}\n'); log.flush()
    W += [[x.word.strip(), round(x.start, 2), round(x.end, 2)] for x in s.words]
open('media/words.json', 'w', encoding='utf-8').write(json.dumps(W, ensure_ascii=False))
print('words', len(W))
