import cv2,numpy as np,subprocess
W,H,F,N=1080,1920,24,144
src=cv2.imread('kadr-01-v2.png').astype(np.float32)
X,Y=np.meshgrid(np.arange(W,dtype=np.float32),np.arange(H,dtype=np.float32))
sm=lambda a,b,v:(lambda t:t*t*(3-2*t))(np.clip((v-a)/(b-a),0,1))
# depth: door, left stool, right cabinet are close to the camera
d=np.zeros((H,W),np.float32)
d[:,:95]=1; d[1310:,95:320]=.8; d[1200:,945:]=.8
d=cv2.GaussianBlur(d,(0,0),28)
d=np.maximum(d, .35*sm(1250,1900,Y))
cur=sm(212,262,X)*(1-sm(300,345,X))*sm(150,520,Y)*(1-sm(700,835,Y))
curl=sm(208,220,X)*(1-sm(300,318,X))*sm(130,260,Y)*(1-sm(760,840,Y))
chest=np.exp(-((X-500)/150)**2-((Y-1055)/42)**2)*sm(985,1025,Y)
beam=np.exp(-((Y-(330+(X-200)*1.25))/190)**2)*sm(180,330,X)*(1-sm(640,860,X))
rng=np.random.default_rng(4)
P=[(rng.uniform(220,760),rng.uniform(300,1150),rng.uniform(-5,5),rng.uniform(3,9),rng.uniform(1.2,2.4),rng.uniform(0,6.28),rng.uniform(16,38)) for _ in range(46)]
ff=subprocess.Popen(f'ffmpeg -y -loglevel error -f rawvideo -pix_fmt bgr24 -s {W}x{H} -r {F} -i - -c:v libx264 -crf 15 -preset medium -pix_fmt yuv420p -colorspace bt709 -color_primaries bt709 -color_trc bt709 -vf scale=out_color_matrix=bt709 -movflags +faststart kadr-01.mp4'.split(),stdin=subprocess.PIPE)
cx,cy=1060,960
for n in range(N):
    t=n/F; u=n/(N-1); e=.75*u+.25*u*u*(3-2*u)
    s=1+e*.10
    sx=cx+(X-cx)/s; sy=cy+(Y-cy)/s
    R=lambda m:cv2.remap(m.astype(np.float32),sx.astype(np.float32),sy.astype(np.float32),cv2.INTER_LINEAR)
    br=.5-.5*np.cos(2*np.pi*t/4)           # 4 s calm breath
    ph=2*np.pi*t/5.2
    c=R(cur); sway=6*np.sin(ph-sy/260)+2.5*np.sin(1.7*ph-sy/120+1)
    mx=sx-c*sway; my=sy+R(chest)*5*br
    f=cv2.remap(src,mx.astype(np.float32),my.astype(np.float32),cv2.INTER_LANCZOS4,borderMode=cv2.BORDER_REFLECT)
    f*=(1+.10*R(curl)*np.sin(sx/17-ph*1.1+sy/300))[...,None]
    lay=np.zeros((H,W),np.float32)
    for x,y,vx,vy,r,p,b in P:
        px=x+vx*t+5*np.sin(t*.7+p); py=y+vy*t
        qx=cx+(px-cx)*(1+e*.10); qy=cy+(py-cy)*(1+e*.10)
        a=b*(.55+.45*np.sin(t*1.1+p))
        cv2.circle(lay,(int(qx*16),int(qy*16)),int(r*16),float(a),-1,cv2.LINE_AA,4)
    lay=cv2.GaussianBlur(lay,(0,0),1.3)*R(beam)
    f+=lay[...,None]*np.array([1.,.75,.5],np.float32)
    f+=(R(beam)*2.0*(1+np.sin(ph*.8)))[...,None]*np.array([1.,.6,.35],np.float32)
    f+=rng.normal(0,1.3,(H,W,1)).astype(np.float32)
    ff.stdin.write(np.clip(f+.5,0,255).astype(np.uint8).tobytes())
ff.stdin.close(); ff.wait()
