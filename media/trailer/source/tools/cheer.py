# The first film's own sound, with three more seconds of applause that swells as the arms go up. Writes out/mix.wav.
import numpy as np, subprocess, os
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../out'))
SR=48000
raw=subprocess.run(['ffmpeg','-v','error','-i','../original.mp4','-f','f32le','-ac','2','-ar','48000','-'],capture_output=True).stdout
a=np.frombuffer(raw,np.float32).reshape(-1,2).astype(float); D=int(3.0*SR); c=int(34.2*SR); h=int(.25*SR)
for t in np.arange(30.5,37,.5):
    s=a[int(t*SR):int((t+.5)*SR)].mean(1); f=np.abs(np.fft.rfft(s*np.hanning(len(s)))); print(t,'centre Hz',int((f*np.fft.rfftfreq(len(s),1/SR)).sum()/f.sum()),end=' | ')
k=np.linspace(0,np.pi/2,2*h)[:,None]
out=np.concatenate([a[:c-h], a[c-h:c+h]*np.cos(k)+a[c-h-D:c+h-D]*np.sin(k), a[c+h-D:]])
t=np.arange(len(out))/SR; g=10**(np.interp(t,[0,31.7,32.6,33.7,35.2,99],[0,0,6,6,0,0])/20); out*=g[:,None]
assert abs(out[:int(31.5*SR)]-a[:int(31.5*SR)]).max()==0 and len(out)==len(a)+D
from scipy.ndimage import maximum_filter1d, minimum_filter1d, uniform_filter1d
top=10**(-2/20); u0,u1=int(31.6*SR),int(35.3*SR); seg=out[u0:u1]; red=np.minimum(1,top/np.maximum(maximum_filter1d(np.abs(seg).max(1),int(.006*SR)),1e-9)); red=uniform_filter1d(minimum_filter1d(red,int(.02*SR)),int(.01*SR)); out[u0:u1]=seg*red[:,None]; print('\nmost held down dB',20*np.log10(red.min()),'share of time',(red<.9).mean())
p=np.abs(out).max(); print('\npeak dB',20*np.log10(p),'peak in cheer',20*np.log10(np.abs(out[int(31.7*SR):int(35.2*SR)]).max()),'seconds',len(out)/SR)
for x in np.arange(30.5,37,.5): print(x,round(20*np.log10(out[int(x*SR):int((x+.5)*SR)].std()),1),end='  ')
out.astype('<f4').tofile('mix.f32'); subprocess.run('ffmpeg -v error -y -f f32le -ar 48000 -ac 2 -i mix.f32 -c:a pcm_s24le mix.wav',shell=True,check=True)
