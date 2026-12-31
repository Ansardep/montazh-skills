# Собирает video.html из plan.json:  python3 tools/gen.py plan.json
# plan.json:
# {
#   "frames": 1443, "dur": 48.1,
#   "photo":   {"src": "media/post.png", "s": 0, "e": 4.54, "top": 975},          (необязательно)
#   "overlays":[{"s": 7.6, "e": 13.68, "dir": "media/oldA/", "label": "Ең алғашқы видеоларым"}],
#   "scenes":  [[a, b, "тонкая строка l1", [время каждого слова l1], "ЖИРНАЯ СТРОКА l2", время l2], ...]
# }
# Время — в секундах от начала ролика. l1 может быть "" (тогда слова []).
import json, sys
p = json.load(open(sys.argv[1]))
head = open('head.html', encoding='utf-8').read().replace('__FRAMES__', str(p['frames'])).replace('__DUR__', f"{p['dur']:.2f}")
out = []
ph = p.get('photo')
if ph:
    d = ph['e'] - ph['s']
    out.append(f'''  <section class="scene" data-s="{ph['s']}" data-e="{ph['e']}" data-push="0" data-tr="none" data-sfx="none">
    <img class="post abs" src="{ph['src']}" style="left:50px;top:{ph.get('top', 975)}px" data-in="0.05" data-fx="blur" data-from="top" data-dist="60" data-dur="0.5" data-float="4" data-sfx="pop" data-vol="0.2" data-out="{d-0.25:.2f}" data-odur="0.25" data-outfx="up">
  </section>
''')
for a, b, l1, w, l2, t2 in p['scenes']:
    fs = min(170, int(860 / (0.56 * len(l2))))
    f1 = min(62, int(860 / (0.53 * len(l1)))) if l1 else 62
    ov = ''
    for o in p.get('overlays', []):
        if o['s'] - 0.01 <= a < o['e']:
            f0 = 1 + round((a - o['s']) * 30); first = abs(a - o['s']) < 0.02
            fx1 = 'data-fx="blur" data-dur="0.3" data-sfx="whoosh" data-vol="0.15"' if first else 'data-fx="none"'
            ov = f'    <img class="ovl abs seq" data-seq="{o["dir"]}" data-f0="{f0}" data-in="0" {fx1}>\n'
            if o.get('label'):
                ov += f'    <div class="tagp abs" data-in="0" data-fx="{"rise" if first else "none"}">{o["label"]}</div>\n'
    body = ''
    if l1:
        ws = ' '.join(f'{x-a:.2f}' for x in w)
        body += f'      <div class="l1" style="font-size:{f1}px" data-in="{max(0, w[0]-a):.2f}" data-fx="rise" data-rdur="0.45" data-w="{ws}">{l1}</div>\n'
    t = max(0, t2 - a); left = b - a - t
    if left >= len(l2) * 0.035 + 0.45:   # успевает — по буквам со «вжух»
        fx = 'data-fx="rise" data-letters data-stag="0.03" data-rdur="0.5" data-sfx="whoosh" data-vol="0.1"'
    else:                                 # быстро — сразу с «тык»
        fx = 'data-fx="rise" data-rdur="0.28" data-sfx="click" data-vol="0.16"'
    body += f'      <div class="l2" style="font-size:{fs}px" data-in="{t:.2f}" {fx}>{l2}</div>\n'
    out.append(f'  <section class="scene" data-s="{a}" data-e="{b}" data-push="0" data-tr="none" data-sfx="none">\n{ov}'
               f'    <div class="blk" style="bottom:660px" data-in="0" data-fx="none" data-out="{b-a-0.12:.2f}" data-odur="0.12" data-outfx="fade">\n{body}    </div>\n  </section>\n')
open('video.html', 'w', encoding='utf-8').write(head + ''.join(out) + '</div>\n<script src="engine.js"></script>\n</body></html>\n')
print('video.html готов,', len(out), 'сцен')
