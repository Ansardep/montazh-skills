import cv2,numpy as np,subprocess
c=cv2.VideoCapture('kadr-04-raw.mp4');F=[]
while 1:
    ok,f=c.read()
    if not ok:break
    F.append(f)
W,H,N=1080,1920,144;O=14;S0=W/756;ZM=1.55
ff=subprocess.Popen('ffmpeg -y -loglevel error -f rawvideo -pix_fmt bgr24 -s 1080x1920 -r 24 -i - -ss 0.5833 -i kadr-04-raw.mp4 -map 0:v -map 1:a -t 6 -c:v libx264 -crf 17 -preset medium -pix_fmt yuv420p -vf scale=out_color_matrix=bt709 -colorspace bt709 -color_primaries bt709 -color_trc bt709 -af afade=t=in:d=0.1,afade=t=out:st=5.85:d=0.15 -c:a aac -b:a 160k -movflags +faststart ../../output/qyran/kadr-04.mp4'.split(),stdin=subprocess.PIPE)
rng=np.random.default_rng(4);lit=F[30].astype(np.float32)
for n in range(N):
    f=F[n+O].astype(np.float32)
    w=.92*np.clip((32-(n+O))/14,0,1)          # glow already on at the cut, as scene 3 ends
    if w>0:f=f*(1-w)+lit*w
    f=cv2.bilateralFilter(f.astype(np.float32),5,14,3)
    u=n/(N-1);z=ZM**(.3*u+.7*u*u*(1.5-.5*u));k=(1-1/z)/(1-1/ZM)
    cx=378+(372-378)*k;cy=672+(455-672)*k;s=S0*z
    g=cv2.warpAffine(f,np.float32([[s,0,W/2-s*cx],[0,s,H/2-s*cy]]),(W,H),flags=cv2.INTER_CUBIC,borderMode=cv2.BORDER_REFLECT)
    r=np.clip((n-95)/30,0,1);lum=g.max(2)/255
    g=np.clip(g,0,255);m=g.max(2)/255;g=g*(np.maximum(m,.02)**(.55*r))[...,None];g[...,0]*=1-.10*r
    d=g-cv2.GaussianBlur(g,(0,0),1.3*z);g+=.45*np.sign(d)*np.maximum(np.abs(d)-3,0)
    g+=rng.normal(0,1.5,(H,W,1))
    ff.stdin.write(np.clip(g+.5,0,255).astype(np.uint8).tobytes())
ff.stdin.close();ff.wait()
