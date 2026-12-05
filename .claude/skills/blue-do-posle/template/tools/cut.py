# Нарезка: убирает паузы и выбранные слова. Номера слов для удаления — в drop. Читает media/raw_words.json, пишет media/keep.json и media/words.json.
import json,subprocess
W=json.load(open('media/raw_words.json'))
drop={43,44,45,46,47,92}
keep=[(i,a,b) for i,(w,a,b) in enumerate(W) if i not in drop]
segs=[]
for i,a,b in keep:
    if segs and a-segs[-1][1]<0.3 and segs[-1][2]==i-1: segs[-1][1]=b; segs[-1][2]=i
    else: segs.append([a,b,i])
out=[]
for k,(a,b,i) in enumerate(segs):
    a2=max(0,a-0.08); b2=b+0.14
    if k+1<len(segs): b2=min(b2,(b+segs[k+1][0])/2)
    if k>0: a2=max(a2,(segs[k-1][1]+a)/2)
    out.append((round(a2,3),round(b2,3)))
json.dump(out,open('media/keep.json','w'))
f=[];t=0;words=[]
for j,(a,b) in enumerate(out):
    f.append(f"[0:v]trim={a}:{b},setpts=PTS-STARTPTS[v{j}];[0:a]atrim={a}:{b},asetpts=PTS-STARTPTS,afade=t=in:d=0.02,afade=t=out:st={b-a-0.03:.3f}:d=0.03[a{j}]")
    for i,(w,x,y) in enumerate(W):
        if i not in drop and x>=a-0.01 and y<=b+0.2: words.append([w,round(x-a+t,2),round(min(y,b)-a+t,2)])
    t+=b-a
f.append(''.join(f'[v{j}][a{j}]' for j in range(len(out)))+f'concat=n={len(out)}:v=1:a=1[v][a]')
json.dump(words,open('media/words.json','w'),ensure_ascii=False)
print(len(out),'pieces, total',round(t,2))
open('media/cut_filter.txt','w').write(';'.join(f))
