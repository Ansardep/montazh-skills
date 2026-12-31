import numpy as np, sys, wave
sr=44100; D=float(sys.argv[2]); bpm=110; beat=60/bpm; N=int(sr*D)
t=np.arange(N)/sr; out=np.zeros((N,2))
def n2f(n): return 440*2**((n-69)/12)
def add(sig,start,pan=0.5,g=1.0):
    i=int(start*sr); s=sig[:max(0,N-i)]
    if i>=N or len(s)==0: return
    out[i:i+len(s),0]+=s*g*(1-pan)*2*0.5; out[i:i+len(s),1]+=s*g*pan*2*0.5
def env(n,a,r):
    e=np.ones(n); ai=int(a*sr); ri=int(r*sr)
    e[:ai]=np.linspace(0,1,ai) if ai else 1
    if ri: e[-ri:]*=np.linspace(1,0,ri)
    return e
# Am F C G (vi IV I V) in C
prog=[[57,60,64],[53,57,60],[48,52,55],[55,59,62]]
bass=[45,41,48,43]
bar=4*beat
nb=int(D/bar)+1
rng=np.random.default_rng(1)
for b in range(nb):
    ch=prog[b%4]; st=b*bar
    intensity=min(1,b/3)  # build
    # pad strings
    n=int(bar*sr*1.05); tt=np.arange(n)/sr
    pad=sum(sum(np.sin(2*np.pi*n2f(m)*(1+d)*tt) for d in(-0.004,0,0.004)) for m in ch+[ch[0]+12])
    add(pad*env(n,0.4,0.5)*0.035,st,0.5)
    # piano arpeggio 8ths
    arp=ch+[ch[0]+12,ch[1]+12,ch[2],ch[1],ch[0]+12]
    for k in range(8):
        f=n2f(arp[k]+12); n=int(0.6*sr); tt=np.arange(n)/sr
        s=(np.sin(2*np.pi*f*tt)+0.4*np.sin(4*np.pi*f*tt)+0.15*np.sin(6*np.pi*f*tt))*np.exp(-tt*5)
        add(s*0.07,st+k*beat/2,0.35+0.3*(k%2))
    # bass
    n=int(bar*sr); tt=np.arange(n)/sr
    bs=np.sin(2*np.pi*n2f(bass[b%4]-12)*tt)+0.3*np.sin(2*np.pi*n2f(bass[b%4])*tt)
    add(bs*env(n,0.02,0.2)*0.18*(0.4+0.6*intensity),st)
    if b>=1:
        for k in range(4):
            # kick
            n=int(0.35*sr); tt=np.arange(n)/sr
            f=50+90*np.exp(-tt*30); kk=np.sin(2*np.pi*np.cumsum(f)/sr)*np.exp(-tt*9)
            add(kk*0.5,st+k*beat)
            # hats 8ths
            for h in(0,0.5):
                n=int(0.06*sr); hn=rng.standard_normal(n); hn=np.diff(hn,prepend=0)*np.exp(-np.arange(n)/sr*60)
                add(hn*0.025*(1 if h else 0.6),st+(k+h)*beat,0.6)
        # clap on 2,4
        if b>=2:
            for k in(1,3):
                n=int(0.25*sr); cn=rng.standard_normal(n)*np.exp(-np.arange(n)/sr*18)
                cn=np.convolve(cn,np.ones(4)/4,'same')
                add(cn*0.12,st+k*beat)
    # riser into each 4th bar
    if b%4==3:
        n=int(bar*sr); nn=rng.standard_normal(n)*np.linspace(0,1,n)**2
        nn=np.diff(nn,prepend=0)
        add(nn*0.03,st)
# reverb-ish
for dly,g in((0.11,0.25),(0.23,0.18),(0.37,0.12)):
    i=int(dly*sr); out[i:,0]+=out[:-i,1]*g; out[i:,1]+=out[:-i,0]*g
fade=int(2*sr); out[-fade:]*=np.linspace(1,0,fade)[:,None]
out/=np.abs(out).max()*1.05
w=wave.open(sys.argv[1],'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(sr)
w.writeframes((out*32767).astype(np.int16).tobytes()); w.close()
