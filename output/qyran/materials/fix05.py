# Scene 5: remove stray table at the right edge, full-width scale, trim to 144 frames
import cv2,numpy as np,subprocess
c=cv2.VideoCapture('kadr-05-raw.mp4');F=[]
for _ in range(144):
    ok,f=c.read();F.append(f)
ff=subprocess.Popen('ffmpeg -y -loglevel error -f rawvideo -pix_fmt bgr24 -s 1080x1920 -r 24 -i - -i kadr-05-raw.mp4 -map 0:v -map 1:a -t 6 -c:v libx264 -crf 17 -preset medium -pix_fmt yuv420p -vf scale=out_color_matrix=bt709 -colorspace bt709 -color_primaries bt709 -color_trc bt709 -af afade=t=in:d=0.1,afade=t=out:st=5.85:d=0.15 -c:a aac -b:a 160k -movflags +faststart ../../output/qyran/kadr-05.mp4'.split(),stdin=subprocess.PIPE)
K=[70,76,86,96,106,116,126,136,143];LIP=[768,766,762,758,753,749,745,741,739];PIL=[978,975,970,966,960,957,951,948,947]
yy,xx=np.mgrid[0:1344,0:768].astype(np.float32)
for n,f in enumerate(F):
    if n>=70:
        lip=np.interp(n,K,LIP);p=np.interp(n,K,PIL);y=np.arange(1344)
        e=np.full(1344,lip+7.);  e[(y>774)&(y<808)]=lip-1
        e=cv2.GaussianBlur(e.reshape(-1,1).astype(np.float32),(1,9),2).ravel()-1
        a=np.maximum(e-11,lip-4.5);e=np.minimum(e,767);t=np.clip((y-585)/70,0,1)
        m=(y>=585)&(y<p-1)
        mx=xx.copy();A=a[:,None];E_=e[:,None]
        w=A+(xx-A)*(E_-A)/(767-A);w=xx+(w-xx)*t[:,None]
        on=m[:,None]&(xx>A)&(E_<767)
        mx[on]=w[on].astype(np.float32)
        f=cv2.remap(f,mx,yy,cv2.INTER_LINEAR)
    g=cv2.resize(f,(1080,1920),interpolation=cv2.INTER_LANCZOS4).astype(np.float32)
    g+=.3*(g-cv2.GaussianBlur(g,(0,0),1.4))
    ff.stdin.write(np.clip(g+.5,0,255).astype(np.uint8).tobytes())
ff.stdin.close();ff.wait()
