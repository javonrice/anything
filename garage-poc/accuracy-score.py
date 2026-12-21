import json,numpy as np,sys
from PIL import Image
r=json.load(open(sys.argv[1]));S=np.load('S.npy');T=np.load('T.npy')
PPI=1158/198.0;NOSE=1257;GROUND=555;CL=915.5
def cr(p,n=10):
    o=[];p=[tuple(q) for q in p]
    for i in range(len(p)-1):
        a,b,c,d=p[max(0,i-1)],p[i],p[i+1],p[min(len(p)-1,i+2)]
        for k in range(n):
            t=k/n;t2=t*t;t3=t2*t
            o.append(tuple(0.5*(2*b[j]+(-a[j]+c[j])*t+(2*a[j]-5*b[j]+4*c[j]-d[j])*t2+(-a[j]+3*b[j]-3*c[j]+d[j])*t3) for j in (0,1)))
    o.append(p[-1]);return np.array(o)
def at(d,x): return np.interp(x,d[:,0],d[:,1])
m=__import__('re').match(r'(\d{3})/(\d{2})R(\d{2})',r['tire']);tr=(int(m[3])+2*int(m[1])*int(m[2])/100/25.4)/2
C={l['id']:(cr(l['side']),cr(l['top']) if l['top'] else None) for l in r['lines']}
def arch(x):
    AR=tr+r.get('archGap',1.8);y=-1
    for w in (r['FO'],r['FO']+r['WB']):
        dx=x-w
        if abs(dx)<AR:y=max(y,tr+np.sqrt(AR*AR-dx*dx))
    return y
H,W=S.shape;mod=np.zeros_like(S)
for px in range(W):
    x=(NOSE-(px+80))/PPI
    if x<0 or x>r['L']:continue
    ys=[at(C[l['id']][0],x) for l in r['lines']]
    a=arch(x);ybot=max(ys[5],a) if a>0 else ys[5]; ytop=max(ys)
    for py in range(H):
        y=(GROUND-(py+190))/PPI
        if ybot<=y<=ytop:mod[py,px]=True
# wheels
yy,xx=np.mgrid[0:H,0:W]
for w in (r['FO'],r['FO']+r['WB']):
    cx=NOSE-w*PPI-80;cy=GROUND-tr*PPI-190
    mod|=((xx-cx)**2+(yy-cy)**2)<=(tr*PPI)**2
ex=np.ones_like(S,bool)
for w in (r['FO'],r['FO']+r['WB']):
    cx=NOSE-w*PPI-80;ex[:,int(cx-(tr+4.5)*PPI):int(cx+(tr+4.5)*PPI)]=False
iou=((mod&S)&ex).sum()/((mod|S)&ex).sum()
# arch check: arch top height in reference vs model

# roofline deviation
dev=[]
for px in range(120,1240,4):
    a=np.where(S[:,px-80])[0];b=np.where(mod[:,px-80])[0]
    if len(a) and len(b):dev.append((abs(a.min()-b.min())/PPI,round((NOSE-px)/PPI,1)))
# top view
Ht,Wt=T.shape;mt=np.zeros_like(T)
for px in range(Wt):
    x=(NOSE-(px+80))/PPI
    if x<0 or x>r['L']:continue
    z=max(at(C[l['id']][1],x) for l in r['lines'] if C[l['id']][1] is not None)
    lo=CL-z*PPI-640;hi=CL+z*PPI-640;mt[int(max(0,lo)):int(hi)+1,px]=True
mask=np.ones_like(T,bool);
for x0,x1 in ((76,88),):
    p1=int(NOSE-x0*PPI-80);p0=int(NOSE-x1*PPI-80);mask[:,p0:p1]=False
ioutop=((mt&T)&mask).sum()/((mt|T)&mask).sum()
print(f"side body outline (arches excluded) {iou*100:.1f}% | top silhouette match {ioutop*100:.1f}%  roofline error mean {np.mean([d[0] for d in dev]):.2f} in, worst {max(dev)}; 95% of points within {np.percentile([d[0] for d in dev],95):.2f} in")
# overlay image
ov=np.full((H,W,3),255,np.uint8);ov[S]=(255,170,230);ov[mod&~S]=(90,160,255);ov[mod&S]=(140,110,200)
Image.fromarray(ov).save(sys.argv[1].replace('.json','_side_overlay.png'))
ovt=np.full((Ht,Wt,3),255,np.uint8);ovt[T]=(255,170,230);ovt[mt&~T]=(90,160,255);ovt[mt&T]=(140,110,200)
Image.fromarray(ovt).save(sys.argv[1].replace('.json','_top_overlay.png'))
