# Lays the reference drawing over straight-on renders (window.orthoCheck) of the finished model and scores the outline.
# Needs paths.json (outlines pulled from the drawing SVG) and o_side|front|rear|top.png beside it. Drawing files are not in this repo.
import json,numpy as np
from PIL import Image,ImageDraw
from scipy import ndimage as nd
P=1158/198;K=8;o={p['i']:p for p in json.load(open('paths.json'))}
V={'side':(-6,62,lambda x,y:((1257-x)/P,(555-y)/P),lambda b:b[0]>90 and b[2]<1262 and b[1]>200 and b[3]<562),
'front':(-46,62,lambda x,y:((x-1660.6)/P,(555-y)/P),lambda b:b[0]>1400 and b[2]<1922 and b[1]>205 and b[3]<562),
'rear':(-46,62,lambda x,y:((x-1662)/P,(1138-y)/P),lambda b:b[0]>1400 and b[2]<1922 and b[1]>790 and b[3]<1145),
'top':(-6,46,lambda x,y:((1257-x)/P,(y-915.5)/P),lambda b:b[0]>90 and b[2]<1262 and b[1]>650 and b[3]<1180)}
OUT={'side':292,'front':291,'rear':294,'top':293};res={}
for v,(a0,b1,f,sel) in V.items():
    im=Image.open(f'o_{v}.png').convert('RGB');W,H=im.size
    flip=(lambda u:W-u) if v=='side' else (lambda u:u)   # camera looks from +z: nose is on the right
    T=lambda p:[(flip((f(*q)[0]-a0)*K) if v in('side','top') else (f(*q)[0]-a0)*K,(b1-f(*q)[1])*K) for q in p]
    if v=='top': T=lambda p:[(W-(f(*q)[0]-a0)*K,(b1-f(*q)[1])*K) for q in p]
    ov=im.copy();d=ImageDraw.Draw(ov)
    for i,p in o.items():
        if sel(p['box']) and p['box'][2]-p['box'][0]+p['box'][3]-p['box'][1]>25: d.line(T(p['pts']),fill=(0,255,255),width=1)
    ov.save(f'ov_{v}.png')
    ref=Image.new('L',(W,H));ImageDraw.Draw(ref).polygon(T(o[OUT[v]]['pts']),fill=255);ref=np.array(ref)>0
    a=np.array(im).astype(int);bg=np.array([11,11,16]);m=np.abs(a-bg).sum(2)>6;m=nd.binary_fill_holes(m)
    if v=='top':
        fl=np.array(im);m=None
    if m is not None:
        lab,n=nd.label(m);m=lab==(1+np.argmax(nd.sum(m,lab,range(1,n+1))))
        if v=='side': m[int((b1-0.3)*K):]=False;ref[int((b1-0.3)*K):]=False
        res[v]=(m&ref).sum()/(m|ref).sum();e=np.concatenate([nd.distance_transform_edt(~(ref^nd.binary_erosion(ref)))[(m^nd.binary_erosion(m))]])/K
        print(f'{v}: outline overlap {res[v]*100:.1f}%  edge error mean {e.mean():.2f} in, 95% within {np.percentile(e,95):.2f} in')
