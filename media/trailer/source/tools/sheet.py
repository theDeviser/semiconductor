import sys,glob
from PIL import Image,ImageDraw
d,out,cols,w=sys.argv[1],sys.argv[2],int(sys.argv[3]),int(sys.argv[4]); fs=sorted(glob.glob(d+'/*.jpg'))
if len(sys.argv)>5: a,b,st=map(int,sys.argv[5].split(':')); fs=[f for f in fs if a<=int(f[-8:-4])<=b and (int(f[-8:-4])-a)%st==0]
im=Image.open(fs[0]); h=round(w*im.height/im.width); S=Image.new('RGB',(cols*w,-(-len(fs)//cols)*h))
for i,f in enumerate(fs):
    x=Image.open(f).resize((w,h),Image.LANCZOS); n=int(f[-8:-4]); ImageDraw.Draw(x).text((5,4),f'{n} {n/30:.2f}s',fill=(120,255,160)); S.paste(x,(i%cols*w,i//cols*h))
S.save(out,quality=88)
