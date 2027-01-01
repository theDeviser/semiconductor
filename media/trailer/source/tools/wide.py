# Puts the new scenes inside the first film. Needs out/original, out/wide (the new shots) and out/box.png. Writes out/wide-film.
import os, shutil
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../out'))
import numpy as np
from PIL import Image
from concurrent.futures import ThreadPoolExecutor
O='original/%04d.jpg'; N='wide/%04d.jpg'
ld=lambda p:np.asarray(Image.open(p).convert('RGB'),float)
# when the old address row comes in and goes out
row=[];tit=[]
idx=list(range(990,1095))
def m(i):
    a=ld(O%i); return a[850:935,700:1420].std(), np.sort(a[130:330,180:1740].mean(2).ravel())[-9000:].mean()
with ThreadPoolExecutor(8) as ex: r=list(ex.map(m,idx))
row={i:x[0] for i,x in zip(idx,r)}; tit={i:x[1] for i,x in zip(idx,r)}
top=max(tit.values()); box=np.asarray(Image.open('box.png').convert('RGBA'),float); BY=890-120; BX=(1920-1100)//2
START=982                                                         # the new address is in place before the old one starts to show
def withbox(a,i):
    k=min(1,max(0,(i-START)/10)); k=k*k*(3-2*k)
    if k<=0 or i>1094: return a
    dim=min(1,tit[i]/(top*.97)) if i in tit and i>1060 else 1
    a=a.copy(); R=a[BY:BY+240,BX:BX+1100]; al=box[...,3:]/255*k; R[:]=R*(1-al)+box[...,:3]*dim*al; return a
CH=51; CARD=45; X=12; J=940
seq=[('o',i) for i in range(934)]+[('n',934+i) for i in range(CH+CARD)]+[('x',934+CH+CARD+i,J+i,(i+1)/(X+1)) for i in range(X)]+[('o',i) for i in range(J+X,1310)]
for k in range(508,620): seq[k]=('n',k)                            # the laptop and the tracking
shutil.rmtree('wide-film',ignore_errors=True); os.makedirs('wide-film')
def one(t):
    n,e=t; dst='wide-film/%04d.jpg'%n
    if e[0]=='o' and not (START<=e[1]<=1094): shutil.copy(O%e[1],dst); return
    if e[0]=='n': shutil.copy(N%e[1],dst); return
    a=ld(N%e[1])*(1-e[3])+ld(O%e[2])*e[3] if e[0]=='x' else withbox(ld(O%e[1]),e[1])
    Image.fromarray(np.clip(a+.5,0,255).astype(np.uint8)).save(dst,quality=97,subsampling=0)
with ThreadPoolExecutor(8) as ex: list(ex.map(one,enumerate(seq)))
print('frames',len(seq),'seconds',len(seq)/30,'added',(len(seq)-1310)/30)
