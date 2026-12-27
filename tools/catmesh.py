"""Builds the cat: one smooth skin around a set of soft tubes, plus how each tube pulls on it. Usage: python tools/catmesh.py assets/cat.json"""
import numpy as np, json, sys
from skimage import measure
out=sys.argv[1]
# name, bone, a, b, ra, rb, scale(xyz) about midpoint
P=[]
def tube(bone,a,b,ra,rb,s=(1,1,1)): P.append((bone,np.array(a,float),np.array(b,float),ra,rb,np.array(s,float)))
# body, facing +z
tube('pelvis',(0,.90,-.62),(0,.93,-.25),.27,.285)
tube('spine',(0,.92,-.25),(0,.93,.15),.285,.275)
tube('chest',(0,.93,.15),(0,.92,.52),.285,.265)
tube('neck',(0,1.02,.52),(0,1.36,.76),.215,.215)
# head
tube('head',(0,1.52,.86),(0,1.52,.92),.355,.355,(1.10,.94,.96))
for s in(-1,1):
    tube('head',(s*.15,1.42,1.03),(s*.17,1.42,1.0),.19,.19)
    tube('head',(s*.062,1.405,1.225),(s*.07,1.40,1.2),.088,.09)
    tube('e'+('L' if s>0 else 'R'),(s*.215,1.70,.86),(s*.30,2.03,.83),.150,.018,(1,1,.62))
tube('head',(0,1.33,1.16),(0,1.35,1.1),.08,.09)
tube('head',(0,1.50,1.18),(0,1.6,1.1),.075,.10)
# legs
for s,n in((1,'L'),(-1,'R')):
    tube('fu'+n,(s*.155,.86,.50),(s*.165,.50,.44),.165,.105)
    tube('fl'+n,(s*.165,.50,.44),(s*.165,.13,.50),.103,.080)
    tube('fp'+n,(s*.165,.085,.50),(s*.165,.075,.60),.088,.098,(1.05,.9,1))
    tube('hu'+n,(s*.17,.84,-.52),(s*.20,.50,-.34),.225,.130)
    tube('hl'+n,(s*.20,.50,-.34),(s*.185,.30,-.70),.125,.075)
    tube('hm'+n,(s*.185,.30,-.70),(s*.18,.10,-.60),.073,.075)
    tube('hp'+n,(s*.18,.082,-.58),(s*.18,.075,-.46),.085,.098,(1.05,.9,1))
# tail, straight back, 9 pieces
T=9;L=.19
for i in range(T):
    r=lambda k:.082-.0035*k
    tube('t%d'%i,(0,1.0,-.80-L*i),(0,1.0,-.80-L*(i+1)),r(i),r(i+1))
h=.029
lo=np.array([-.62,-.06,-2.68]);hi=np.array([.62,2.14,1.42])
n=np.ceil((hi-lo)/h).astype(int)
gx,gy,gz=[lo[i]+h*np.arange(n[i]) for i in range(3)]
X=np.stack(np.meshgrid(gx,gy,gz,indexing='ij'),-1).astype(np.float32)
def dist(p,X):
    _,a,b,ra,rb,s=p; m=(a+b)/2; Y=(X-m)/s; a2=(a-m)/s; b2=(b-m)/s
    ab=b2-a2; t=np.clip(((Y-a2)@ab)/(ab@ab),0,1); d=np.linalg.norm(Y-a2-t[...,None]*ab,axis=-1)-(ra+(rb-ra)*t)
    return d*s.min()
k=.045
acc=np.zeros(X.shape[:3],np.float32)
ds=[]
for p in P:
    acc+=np.exp(np.clip(-dist(p,X)/k,-60,20)).astype(np.float32)
F=-k*np.log(acc+1e-26)
v,f,_,_=measure.marching_cubes(F,0,spacing=(h,h,h)); v=v+lo
# drop floating bits
g=np.gradient(F,h)
from scipy.ndimage import map_coordinates
c=((v-lo)/h).T
N=np.stack([map_coordinates(q,c,order=1) for q in g],1);N/=np.linalg.norm(N,axis=1,keepdims=True)
# snap to surface for smoothness
v-=N*map_coordinates(F,c,order=1)[:,None]
bones=[];
for p in P:
    if p[0] not in bones: bones.append(p[0])
W=np.zeros((len(v),len(bones)),np.float32)
kw=.075
for p in P: W[:,bones.index(p[0])]+=np.exp(np.clip(-dist(p,v)/kw,-50,20))
# keep left legs from pulling the right side
side={n:(1 if n.endswith('L') else -1) for n in bones if n[-1] in'LR'}
for b,s in side.items(): W[:,bones.index(b)]*=1/(1+np.exp(-s*v[:,0]/.03))
ix=np.argsort(-W,1)[:,:4]; w=np.take_along_axis(W,ix,1); w/=w.sum(1,keepdims=True)
print(len(v),'points',len(f),'faces',len(bones),'bones')
f=f[:,::-1] if np.einsum('ij,ij->i',np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]),N[f[:,0]]).mean()<0 else f
skin=b''.join([v.astype('<f4').tobytes(),(N*32767).round().astype('<i2').tobytes(),ix.astype('u1').tobytes(),(w*65535).round().clip(0,65535).astype('<u2').tobytes(),f.astype('<u2').tobytes()])
seg={}
for p in P:
    if p[0] not in seg: seg[p[0]]=[p[1].round(4).tolist(),p[2].round(4).tolist()]
import base64  # the site reads one text file, with the numbers above packed as base64
json.dump({'points':len(v),'faces':len(f),'bones':bones,'rest':seg,'skin':base64.b64encode(skin).decode()},open(out,'w'))
