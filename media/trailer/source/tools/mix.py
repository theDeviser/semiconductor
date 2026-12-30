import json, os, subprocess, sys
import numpy as np
from scipy.signal import butter, sosfilt, sosfiltfilt
from scipy.ndimage import maximum_filter1d, uniform_filter1d
SR=48000; O=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../out/'); END=29.8
rd=lambda n:np.stack([np.fromfile(O+f'{n}.{c}.f32',dtype=np.float32) for c in 'lr'],1).astype(float)
new=rd('fresh'); old=rd('old'); N=int(END*SR); new=new[:N]
START,STOP,DEAD=0.8,4.18,5.35
# 2018: a small orchestra through a small laptop speaker, then the tape runs down
t=np.arange(int((DEAD-START)*SR))/SR; s0=STOP-START; L=DEAD-STOP
speed=np.where(t<s0,1,np.clip(1-(t-s0)/L,0,1)**1.15); src=np.cumsum(speed)/SR
idx=src*SR; w=np.stack([np.interp(idx,np.arange(len(old)),old[:,c]) for c in (0,1)],1)
w=w.mean(1,keepdims=True)*0.75+w*0.25
sos=butter(2,[230,4200],'band',fs=SR,output='sos'); w=sosfilt(sos,w,axis=0)
w*=(np.clip(speed*2.2,0,1)**.7)[:,None]
f=int(.02*SR); w[-f:]*=np.linspace(1,0,f)[:,None]
rows=[(0,6),(7.7,6),(7.95,0),(11.45,0),(11.7,6),(15.2,6),(15.95,2.5),(16.38,0),(24.2,0),(24.8,2.5),(30,2.5)]
tt=np.arange(N)/SR; new*=(10**(np.interp(tt,[r[0] for r in rows],[r[1] for r in rows])/20))[:,None]
mix=new.copy(); a=int(START*SR); mix[a:a+len(w)]+=w*float(sys.argv[1] if len(sys.argv)>1 else 0.95)
fo=int(1.3*SR); mix[-fo:]*=(np.cos(np.linspace(0,np.pi,fo))*.5+.5)[:,None]
# gentle look-ahead limiter at -1.2 dB, after gain
def limit(x,g,top=10**(-1.3/20)):
    x=x*g; up=np.abs(x).max(1); pk=maximum_filter1d(up,int(.006*SR)); red=np.minimum(1,top/np.maximum(pk,1e-9))
    from scipy.ndimage import minimum_filter1d
    red=minimum_filter1d(red,int(.03*SR)); red=uniform_filter1d(red,int(.012*SR)); return x*red[:,None], red
g=float(sys.argv[2] if len(sys.argv)>2 else 1.5)
y,red=limit(mix,g); print('limiter max dB',20*np.log10(red.min()),'share limiting >1dB',np.mean(red<.89))
y.astype('<f4').tofile(O+'mix.f32')
subprocess.run(['ffmpeg','-y','-v','error','-f','f32le','-ar','48000','-ac','2','-i',O+'mix.f32','-c:a','pcm_s24le',O+'mix.wav'],check=True)
print(subprocess.run(['ffmpeg','-hide_banner','-i',O+'mix.wav','-af','ebur128=peak=true','-f','null','-'],capture_output=True,text=True).stderr.split('Summary')[1])
for i in np.arange(0,END,.5):
    s=y[int(i*SR):int((i+.5)*SR)]; r=20*np.log10(np.sqrt((s**2).mean())+1e-9); print(f'{i:5.1f} {r:6.1f} '+'#'*max(0,int(r+60)))
# how loud each picture is, for the light in the hall
F=30; n=int(END*F)+2; e=[]
for i in range(n):
    s=y[max(0,int((i/F-.03)*SR)):int((i/F+.05)*SR)]; e.append(round(float(np.sqrt((s**2).mean())) if len(s) else 0,4))
json.dump(e,open(O+'loud.json','w'))
