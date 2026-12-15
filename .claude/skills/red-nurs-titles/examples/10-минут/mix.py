# RED NURS TITLES — Нұрсеріктің обучениесінен. Пример: точный звук ролика «Claude саған 10 минутта кино монтаждап бермейді».
# Звук v3: голос из исходника 1:1 + немного звуков из МОНТАЖ/ЗВУКИ. Без райзеров и transition-звуков.
#   «кодовые» Data — на акцентах, «сердце» (HIT 7) — фундамент и 1, бумага + затвор — фото, печать — «промпт жазу», касса — «табысыңды».
import subprocess, sys
EV = [(27.24, 'paper.wav', .9)]                                  # таймлайн карьеры: только шелест бумаги, без затворов
# «промпт жазу» — серия клавиш «тых-тых», «тыкать кнопки» — «тык-тык» (у type.mp3 щелчок на 0.16 с)
EV += [(t - .16, 'type.mp3', .8) for t in (7.66, 7.74, 7.83, 8.06, 8.15, 8.24, 8.33)]
EV += [(t - .16, 'type.mp3', .9) for t in (8.96, 9.07, 9.6, 9.71)]
EV += [(0.52, 'data2.wav', .3), (5.68, 'data1.wav', .26), (28.2, 'data3.wav', .26), (46.28, 'data2.wav', .26)]
EV += [(14.49, 'hit.wav', .32), (52.11, 'hit.wav', .28)]     # пик удара (0.08 с) — ровно на слове
EV += [(t - .16, 'type.mp3', .9) for t in (38.98, 39.5, 40.1, 40.46)]   # «скилдарын тегін беріп отырмын» — клик-клик-клик
EV += [(t - .16, 'type.mp3', .9) for t in (51.66, 52.18, 52.66, 53.12)]   # «төменге 1 санын жаз» — клик на каждое слово
EV += [(15.27 - .25, 'flash.wav', .55), (20.26 - .25, 'flash.wav', .5), (41.07 - .25, 'flash.wav', .5), (54.53 - .25, 'flash.wav', .5), (55.5 - .25, 'flash.wav', .5)]                     # вспышка камеры на склейке — щелчок затвора ровно на кадре
EV.sort()
args = ['ffmpeg', '-v', 'error', '-y', '-i', 'out/video.mp4', '-i', 'ИСХОДНИК.mp4']
flt = []
for i, (t, n, v) in enumerate(EV):
    args += ['-i', f'a/usfx/{n}']
    flt.append(f'[{i + 2}:a]aresample=48000,aformat=channel_layouts=stereo,adelay={int(t * 1000)}:all=1,volume={v}[s{i}]')
mix = '[1:a]aresample=48000,aformat=channel_layouts=stereo[v];' + ';'.join(flt) + ';[v]' + ''.join(f'[s{i}]' for i in range(len(EV))) + f'amix=inputs={len(EV) + 1}:normalize=0:duration=first[a]'
args += ['-filter_complex', mix, '-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', sys.argv[1]]
subprocess.run(args, check=True); print('sfx', len(EV))
