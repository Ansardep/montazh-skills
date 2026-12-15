# RED NURS TITLES — Нұрсеріктің обучениесінен. Скилл Нұрсеріктің платформасындағы білімнен алынды, айдаладан емес.
# Звук: голос из исходника 1:1 (не трогаем!) + немного звуков, тихо. Без райзеров, без пачек вжухов, без «кассы».
#   python scripts/mix.py ИСХОДНИК.mp4 ИТОГ.mp4        (события — в sfx.json рядом, или правь список EV ниже)
# Правила Нұрсерік:
#   type.mp3   — «клик» клавиши (щелчок на 0.16 с): серия на «промпт жазу», по клику на каждое слово CTA/«тегін беріп…»
#   dataN.wav  — «кодовый», айтишный звук на акцентных красных цифрах/словах (10, екі, 7, 20)
#   hit.wav    — «сердце»-удар (пик на 0.08 с) — ставить ровно на слово: «фундамент», «1»
#   flash.wav  — затвор (щелчок на 0.25 с) — на каждую вспышку камеры на склейке
#   paper.wav  — шелест бумаги в начале бумажного таймлайна (затворы на каждое фото — НЕ ставить, «слишком много»)
import json, os, subprocess, sys
src, dst = sys.argv[1], sys.argv[2]
EV = json.load(open('sfx.json', encoding='utf-8')) if os.path.exists('sfx.json') else []   # [[время, "файл", громкость], ...]
EV = sorted(map(tuple, EV))
args = ['ffmpeg', '-v', 'error', '-y', '-i', 'out/video.mp4', '-i', src]
flt = []
for i, (t, n, v) in enumerate(EV):
    args += ['-i', f'a/usfx/{n}']
    flt.append(f'[{i + 2}:a]aresample=48000,aformat=channel_layouts=stereo,adelay={int(t * 1000)}:all=1,volume={v}[s{i}]')
if EV:
    mix = '[1:a]aresample=48000,aformat=channel_layouts=stereo[v];' + ';'.join(flt) + ';[v]' + ''.join(f'[s{i}]' for i in range(len(EV))) + f'amix=inputs={len(EV) + 1}:normalize=0:duration=first[a]'
    args += ['-filter_complex', mix, '-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k']
else:
    args += ['-map', '0:v', '-map', '1:a', '-c', 'copy']
args += ['-movflags', '+faststart', dst]
subprocess.run(args, check=True); print('sfx', len(EV), '->', dst)
