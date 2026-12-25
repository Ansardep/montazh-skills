import cv2,numpy as np,subprocess
c=cv2.VideoCapture('kadr-03-raw.mp4');W,H,N=1080,1920,144
ff=subprocess.Popen('ffmpeg -y -loglevel error -f rawvideo -pix_fmt bgr24 -s 1080x1920 -r 24 -i - -c:v libx264 -crf 17 -preset medium -pix_fmt yuv420p -vf scale=out_color_matrix=bt709 -colorspace bt709 -color_primaries bt709 -color_trc bt709 -movflags +faststart ../../output/qyran/kadr-03.mp4'.split(),stdin=subprocess.PIPE)
rng=np.random.default_rng(3);ZM=2.6;S0=W/756
for n in range(N):
    ok,f=c.read();assert ok;f=cv2.bilateralFilter(f,7,16,3)
    u=n/(N-1);z=ZM**(.35*u+.65*u*u*(1.5-.5*u) )
    k=(1-1/z)/(1-1/ZM);cx=378+(412-378)*k;cy=672+(396-672)*k;s=S0*z
    M=np.float32([[s,0,W/2-s*cx],[0,s,H/2-s*cy]])
    g=cv2.warpAffine(f,M,(W,H),flags=cv2.INTER_CUBIC,borderMode=cv2.BORDER_REFLECT).astype(np.float32)
    # tame the wide gold spill, keep the eye core and cracks
    r=np.clip((n-50)/45,0,1);warm=np.clip((g[...,2]-g[...,0])/110,0,1);core=np.clip((g.max(2)-205)/45,0,1)
    a=cv2.GaussianBlur(warm*(1-core),(0,0),3)*r
    yy,xx=np.ogrid[:H,:W];vg=np.clip(np.hypot((xx-540)/760,(yy-960)/1050),0,1)**1.5
    cs=cv2.GaussianBlur(core,(0,0),2)
    g*=((1-.30*a)*(1-r*(1-cs)*(.24+.34*vg)))[...,None]
    am=.35+.5*k;dt=g-cv2.GaussianBlur(g,(0,0),1.2*z);g+=.55*am*np.sign(dt)*np.maximum(np.abs(dt)-3,0)
    g+=rng.normal(0,1.6,(H,W,1))
    ff.stdin.write(np.clip(g+.5,0,255).astype(np.uint8).tobytes())
ff.stdin.close();ff.wait()
