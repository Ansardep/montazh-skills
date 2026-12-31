import numpy as np, wave, sys
sr=44100; bpm=92; beat=60/bpm; bar=4*beat; L=float(sys.argv[2]) if len(sys.argv)>2 else 72
n=int(L*sr); out=np.zeros((n,2))
rng=np.random.default_rng(7)
def add(sig,t,pan=0.0,g=1.0):
  i=int(t*sr); j=min(n,i+len(sig))
  if i>=n: return
  s=sig[:j-i]*g; out[i:j,0]+=s*(1-pan)*1; out[i:j,1]+=s*(1+pan)*1
def env(d,a=0.005,r=None):
  t=np.arange(int(d*sr))/sr; e=np.minimum(1,t/a); 
  if r: e*=np.exp(-t/r)
  return t,e
def kick():
  t,e=env(0.45,0.001,0.12); f=45+90*np.exp(-t*30); return np.sin(2*np.pi*np.cumsum(f)/sr)*e*1.0
def snare():
  t,e=env(0.3,0.001,0.07); nz=rng.standard_normal(len(t)); 
  nz=np.convolve(nz,[1,-0.6],'same'); return (nz*0.5+np.sin(2*np.pi*190*t)*0.4)*e*0.55
def hat(o=False):
  t,e=env(0.12 if not o else 0.3,0.001,0.02 if not o else 0.08); nz=rng.standard_normal(len(t)); nz=np.diff(nz,prepend=0); return nz*e*0.12
def note(m,d,g=0.18):
  f=440*2**((m-69)/12); t,e=env(d,0.01,d*0.6)
  s=sum(np.sin(2*np.pi*f*k*t+0.3*np.sin(2*np.pi*f*t))*a for k,a in [(1,1),(2,.35),(3,.12),(4,.05)])
  trem=1+0.15*np.sin(2*np.pi*4.5*t); return s*e*trem*g
def bass(m,d):
  f=440*2**((m-69)/12); t,e=env(d,0.01,d*0.8); return (np.sin(2*np.pi*f*t)+0.2*np.sin(4*np.pi*f*t))*e*0.38
prog=[[53,57,60,64],[52,55,59,62],[50,53,57,60],[48,52,55,59]]  # Fmaj7 Em7 Dm7 Cmaj7
roots=[41,40,38,36]
nb=int(L/bar)+1
for b in range(nb):
  t0=b*bar; ch=prog[b%4]
  for k,m in enumerate(ch): add(note(m,bar*0.95),t0+k*0.012,pan=(k-1.5)*0.15)
  add(note(ch[-1]+12,beat*1.5,0.07),t0+beat*2.5,0.3)
  add(bass(roots[b%4],beat*1.8),t0); add(bass(roots[b%4],beat*1.2),t0+beat*2.5)
  if b>=1:
    for s in [0,beat*2.5]: add(kick(),t0+s)
    for s in [beat,beat*3]: add(snare(),t0+s,0.05)
  for h in range(8):
    sw=0.06*beat if h%2 else 0
    add(hat(h==7),t0+h*beat/2+sw,-0.25,0.9 if h%2==0 else 0.6)
# lowpass warmth + vinyl noise
from numpy.fft import rfft, irfft
for c in range(2):
  X=rfft(out[:,c]); f=np.fft.rfftfreq(n,1/sr); X*=1/(1+(f/7000)**4); out[:,c]=irfft(X,n)
out+=rng.standard_normal((n,2))*0.004
fi=int(1.0*sr); out[:fi]*=np.linspace(0,1,fi)[:,None]; fo=int(2.5*sr); out[-fo:]*=np.linspace(1,0,fo)[:,None]
out/=np.abs(out).max()*1.12
w=wave.open(sys.argv[1],'w'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(sr); w.writeframes((out*32767).astype(np.int16).tobytes())
