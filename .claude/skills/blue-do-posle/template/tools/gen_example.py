# ПРИМЕР (ролик «Видеоң неге атпайды»). Скопируй в tools/gen.py, замени сцены под свой ролик: времена — абсолютные секунды из media/words.json.
import re
DUR=34.23; NF=1027; B='#2f80ff'
def r(x,s): return f'{x-s:.2f}'
def words(cls,top,txt,ts,s,extra='',out=None):
    o=f' data-out="{r(out,s)}"' if out else ''
    return f'<div class="{cls} cx" style="top:{top}px;{extra}" data-in="{r(ts[0],s)}" data-fx="words" data-w="{" ".join(r(t,s) for t in ts)}"{o}>{txt}</div>'
def script(top,txt,t,s,extra='',out=None):
    o=f' data-out="{r(out,s)}"' if out else ''
    return f'<div class="script cx" style="top:{top}px;{extra}" data-in="{r(t,s)}" data-fx="blur" data-from="bottom" data-dist="30"{o}>{txt}</div>'
def big(top,txt,t,s,size=124,bh=True,out=None,end='.'):
    o=f' data-out="{r(out,s)}"' if out else ''
    return f'<div class="big ink cx{" bh" if bh else ""}" style="top:{top}px;font-size:{size}px;letter-spacing:{-size/21:.1f}px" data-in="{r(t,s)}" data-fx="squash" data-sfx="thud" data-vol="0.16"{o}>{txt}<span class="dot">{end}</span></div>'
def win(s,top=1060):
    return f'<div class="win" style="left:150px;top:{top}px;width:780px;height:470px" data-in="0" data-fx="blur" data-from="bottom" data-dist="120"><img class="seq" data-seq="media/frames/" data-f0="{round(s*30)+1}" data-nf="{NF}"></div>'
def icon(name,top,t,s):
    return f'<div class="ico cx" style="top:{top}px" data-in="{r(t,s)}" data-fx="pop" data-sfx="pop" data-float="6"><img src="a/icons/{name}.png"></div>'
def pill(txt,t,s,top=1580,mark='✓'):
    return f'<div class="pill2 cx" style="top:{top}px" data-in="{r(t,s)}" data-fx="blur" data-from="bottom" data-dist="60" data-sfx="pop"><i>{mark}</i>{txt}</div>'
def row(txt,arrow,col,t,s,top):
    return f'<div class="row cx" style="top:{top}px" data-in="{r(t,s)}" data-fx="slide" data-from="left" data-dist="300" data-sfx="pop"><span>{txt}</span><b style="background:{col}">{arrow}</b></div>'
sc=[]
def speaker(s,e,body,extra=''):
    sc.append(f'<section class="scene" data-s="{s}" data-e="{e}" data-cam="1" data-cy="30"{extra}>\n  '+'\n  '.join(body)+'\n</section>')
def white(s,e,body,extra=''):
    sc.append(f'<section class="scene full bg-white dots" data-s="{s}" data-e="{e}" data-push="0.02"{extra}>\n  <div class="glow2"></div>\n  '+'\n  '.join(body)+'\n</section>')
T,S,G=330,384,420   # тонкая, курсив, жирное
s,e=0,2.95; speaker(s,e,[words('small',T,'егер сендер блогта',[0.02,0.22,0.6],s), big(G,'харизма',1.34,s), script(S,'көрсете алмасаңдар',2.12,s)])
s,e=2.95,4.25; white(s,e,[icon('cross_mark',330,3.0,s), words('small',520,'онда вообще',[2.96,3.16],s), big(580,'блог жүргізбе',3.48,s,118,False), win(s)])
s,e=4.25,6.4; speaker(s,e,[])
s,e=6.4,10.8; white(s,e,[words('small',330,'харизма көрсетесің бе?',[6.46,6.88,7.42],s), row('охват','↑','#21c063',7.88,s,440), words('small',640,'көрсете алмайсың ба?',[8.68,9.02,9.36],s), row('охват','↓','#ff4a4a',9.84,s,750), win(s,1060)])
s,e=10.8,13.7; speaker(s,e,[words('small',T,'сенің видеоң',[10.9,11.38],s), script(S,'не үшін',11.6,s), big(G,'атпайды',11.7,s,end='?'), pill('осы бір харизма үшін',12.48,s,mark='!')])
s,e=13.7,17.84; speaker(s,e,[words('small',T,'адамдар харизмасын көрсетіп',[13.72,14.74,15.36],s), script(S,'бақырып, шыңғырып',16.06,s), big(G,'сөйлейді',17.5,s)])
s,e=17.84,20.2; white(s,e,[icon('fire',330,17.84,s), words('small',520,'сол кезде',[17.84,18.08],s), big(580,'видеолар',18.28,s,130,False), script(730,'атады',18.72,s,'font-size:84px'), win(s,1060)])
s,e=20.2,21.7; speaker(s,e,[words('small',T,'видеоның',[20.26],s), script(S,'ату',20.78,s), big(G,'секреті осы',20.96,s,112)])
s,e=21.7,23.3; speaker(s,e,[words('small',T,'ақпарат пайдалы болса,',[21.76,22.2,22.4],s), script(S,'маған',22.58,s), big(G,'тіркеліп ал',22.76,s,112), pill('тіркелу',22.92,s,mark='+')])
s,e=23.3,25.15; white(s,e,[words('small',330,'мен',[23.34],s), f'<div class="big ink cx" style="top:370px;font-size:300px;letter-spacing:-14px" data-in="{r(23.56,s)}" data-fx="squash" data-count="1 5" data-cdur="0.35" data-sfx="thud" data-vol="0.2">5</div>', script(640,'жылдық тәжірибе',23.82,s,'font-size:80px'), words('small',760,'мобилограф',[24.16],s,'font-weight:700'), win(s,1060)])
s,e=25.15,28.0; speaker(s,e,[words('small',T,'қазір Шымкент қаласында',[25.22,25.74,25.88],s), script(S,'мобилография бойынша',26.14,s), big(G,'интенсив',26.78,s)],' data-trans="wipe" data-wc="'+B+'" data-sfx="whoosh"')
s,e=28.0,DUR; white(s,e,[words('small',330,'толық ақпарат керек болса,',[28.02,28.64,28.94,29.18],s), script(394,'директке жаз',29.74,s,'font-size:84px'),
  f'<div class="chat2" style="left:110px;top:520px" data-in="{r(30.0,s)}" data-fx="blur" data-from="bottom" data-dist="60"><div class="ph2" data-in="{r(30.3,s)}" data-fx="type" data-dur="0.7" data-sfx="tick">оффлайн курс</div><div class="send" data-in="{r(30.3,s)}" data-fx="none" data-press="{r(31.2,s)}">➤</div></div>',
  win(s,1060), pill('толық ақпарат беремін',31.92,s,top=1600)])
head=open('tools/head.html').read().replace('{NF}',str(NF)).replace('{DUR}',f'{DUR:.2f}').replace('data-ty="320"','data-ty="0"')
css='''<style>
.row { display:flex; align-items:center; gap:30px; padding:14px 18px 14px 44px; border-radius:40px; background:#fff; box-shadow:0 20px 50px rgba(30,50,90,.15); font:800 84px Inter; letter-spacing:-4px; color:#151515; }
.row b { width:96px; height:96px; border-radius:28px; color:#fff; display:grid; place-items:center; font-size:64px; letter-spacing:0; }
.chat2 { position:absolute; width:860px; height:140px; border-radius:44px; background:#fff; box-shadow:0 30px 80px rgba(30,50,90,.16), 0 0 0 3px rgba(47,128,255,.35); }
.chat2 .ph2 { position:absolute; left:50px; top:38px; font:700 56px Inter; letter-spacing:-2px; color:#151515; white-space:nowrap; }
.chat2 .send { position:absolute; right:20px; top:20px; width:100px; height:100px; border-radius:50%; background:#2f80ff; color:#fff; display:grid; place-items:center; font-size:44px; }
</style>'''
head=head.replace('</head>',css+'</head>')
open('video.html','w').write(head+'\n'.join(sc)+'\n</div>\n<script src="engine.js"></script>\n</body></html>\n')
print('ok')
