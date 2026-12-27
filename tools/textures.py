"""Paints the surfaces: desk wood, wall plaster, cork, felt, paper, the city behind the window. Usage: python tools/textures.py assets [wood wall cork paper city]
Wood and cork also have a half size in assets/s for phones."""
import numpy as np, os, sys
from PIL import Image
from scipy.ndimage import gaussian_filter
from scipy.signal import fftconvolve
from scipy.spatial import cKDTree
out=sys.argv[1]; only=sys.argv[2:]; F=np.float32
def grid(rng,h,w,cy,cx,oct=5,p=.5):
    a=np.zeros((h,w),F);amp=1;tot=0
    for o in range(oct):
        ny,nx=max(2,int(cy*2**o)),max(2,int(cx*2**o))
        g=rng.random((ny+1,nx+1),dtype=F);g[-1]=g[0];g[:,-1]=g[:,0]
        yy=np.linspace(0,ny,h,endpoint=False);xx=np.linspace(0,nx,w,endpoint=False)
        y0=yy.astype(int);x0=xx.astype(int);fy=(yy-y0).astype(F)[:,None];fx=(xx-x0).astype(F)[None]
        fy=fy*fy*(3-2*fy);fx=fx*fx*(3-2*fx); r0=g[y0];r1=g[y0+1]
        a+=amp*((r0[:,x0]*(1-fx)+r0[:,x0+1]*fx)*(1-fy)+(r1[:,x0]*(1-fx)+r1[:,x0+1]*fx)*fy);tot+=amp;amp*=p
    return a/tot
def streak(rng,h,w,sy,sx): # white noise drawn out into threads, 0 mean, unit spread
    a=gaussian_filter(rng.standard_normal((h,w),dtype=F),(sy,sx),mode='wrap'); return a/a.std()
def mix(a,b,t): return np.array(a,F)[None,None]*(1-t[...,None])+np.array(b,F)[None,None]*t[...,None]
def save(n,a,q=90,small=None):
    im=Image.fromarray(np.clip(a,0,255).astype(np.uint8));im.save(f'{out}/{n}',quality=q,subsampling=0)
    if small: os.makedirs(f'{out}/s',exist_ok=True);im.resize((im.width//2,im.height//2),Image.LANCZOS).save(f'{out}/s/{n}',quality=small)

def wood():
    rng=np.random.default_rng(7);H,W=2048,4096;alb=np.zeros((H,W,3),F);bump=np.zeros((H,W),F);rough=np.zeros((H,W),F);edges=[0,410,840,1220,1660,H]
    for i in range(5):
        y0,y1=edges[i],edges[i+1];h=y1-y0
        warp=grid(rng,h,W,2,3,4)*1.5+grid(rng,h,W,1,2,2)*2.2
        yy=np.linspace(0,1,h,dtype=F)[:,None]*(2.6+rng.random()*1.4)+rng.random()*9
        s=(yy+warp)*2.1; saw=s-np.floor(s); ring=np.clip(saw**2.2,0,1)*np.clip((1-saw)*9,0,1)     # slow light wood, then a tight dark line
        fib=streak(rng,h,W,.8,70)*.55+streak(rng,h,W,2.4,190)*.6+streak(rng,h,W,.6,18)*.3           # fibres at three lengths
        cloud=grid(rng,h,W,3,5,4)
        t=np.clip(ring*.62+.26+fib*.105+(cloud-.5)*.55,0,1)
        pore=np.clip((streak(rng,h,W,.75,11)-1.55)*1.25,0,1)*np.clip(.35+ring*1.1,0,1)               # short dark flecks, thicker in the dark rings
        base=mix((158,104,64),(92,53,30),t)*(.92+.17*rng.random()); base*=(1-.55*pore)[...,None]
        e=np.minimum(np.arange(h),np.arange(h)[::-1])[:,None].astype(F); g=np.clip(e/3.2,0,1); soft=np.clip(e/16,0,1)
        alb[y0:y1]=base*(.22+.78*g)[...,None]*(.9+.1*soft)[...,None]
        bump[y0:y1]=fib*.32-pore*2.6-ring*.35-(1-g)*5-(1-soft)*.8
        rough[y0:y1]=128+fib*7+pore*60-ring*16
    wear=grid(rng,H,W,3,5,5); alb*=(.88+.24*wear)[...,None]
    fleck=np.clip((gaussian_filter(rng.standard_normal((H,W),dtype=F),1.1)*4-3.1),0,1); alb+=fleck[...,None]*9
    save('wood.jpg',alb,86,86)
    b=np.clip(128+bump*17,0,255); r=np.clip(rough+58*(.5-wear)*2,60,240)
    save('wood_br.jpg',np.stack([b,r,np.zeros_like(r)],-1),76,86)

def wall():
    rng=np.random.default_rng(8);n=grid(rng,1024,1024,60,60,4,.62);big=grid(rng,1024,1024,3,3,4)
    save('wall.jpg',mix((118,99,92),(92,77,74),np.clip(big*.9+n*.2,0,1)),92)
    peel=gaussian_filter(rng.standard_normal((1024,1024),dtype=F),3.2,mode='wrap');peel/=peel.std();fine=gaussian_filter(rng.standard_normal((1024,1024),dtype=F),1,mode='wrap');fine/=fine.std()
    save('wall_b.jpg',np.stack([np.clip(128+peel*24+fine*7,0,255)]*3,-1)[...,0],88)

def cork():
    rng=np.random.default_rng(9);N=2048;k=46000;pts=rng.random((k,2))*N;big=rng.random(k)<.05
    Y,X=np.mgrid[0:N,0:N].astype(F);wx=(grid(rng,N,N,150,150,3)-.5)*22;wy=(grid(rng,N,N,150,150,3)-.5)*22
    q=np.stack([(X+wx)%N,(Y+wy)%N],-1).reshape(-1,2);d,i=cKDTree(pts,boxsize=N).query(q,k=2,workers=4)
    d=d.reshape(N,N,2).astype(F);i=i[:,0].reshape(N,N);gap=np.clip((d[...,1]-d[...,0])/3.4,0,1)
    tone=rng.random(k).astype(F)[i];warm=rng.random(k).astype(F)[i];dark=(rng.random(k)<.035).astype(F)[i];lite=(rng.random(k)<.10).astype(F)[i]
    fine=gaussian_filter(rng.standard_normal((N,N),dtype=F),1.2,mode='wrap');fine/=fine.std()
    c=mix((188,138,90),(150,100,60),np.clip(tone*.7+fine*.13+.15,0,1));c+=(warm-.5)[...,None]*np.array([14,2,-8],F)
    c*=(1-.46*dark)[...,None];c+=lite[...,None]*np.array([20,18,14],F);c*=(.80+.20*gap)[...,None]
    pit=np.clip((gaussian_filter(rng.standard_normal((N,N),dtype=F),2.1,mode='wrap')*7.4-2.5),0,1);c*=(1-.5*pit)[...,None]
    save('cork.jpg',c,80,86);save('cork_b.jpg',np.clip(120+gap*46+(tone-.5)*60+fine*9-pit*70-dark*20,0,255)[::2,::2],84,86)

def paper():
    rng=np.random.default_rng(10);p=np.zeros((1024,1024),F);Y,X=np.mgrid[0:1024,0:1024].astype(F)/1024
    for i in range(26):
        a=rng.random()*np.pi;p+=np.abs((X-rng.random())*np.cos(a)+(Y-rng.random())*np.sin(a))*rng.normal()*.9
    p=(p-p.min())/np.ptp(p);f=gaussian_filter(rng.standard_normal((1024,1024),dtype=F),1.3);save('paper_b.jpg',p*150+46+f/f.std()*9,88)
    a=gaussian_filter(rng.standard_normal((1024,1024),dtype=F),(.7,5),mode='wrap');b=gaussian_filter(rng.standard_normal((1024,1024),dtype=F),(5,.7),mode='wrap')
    save('felt_b.jpg',np.clip(128+(a/a.std()+b/b.std())*30,0,255),86)

def city():
    rng=np.random.default_rng(11);cw,ch=1600,1414;k=.75
    sky=np.linspace(0,1,ch,dtype=F)[:,None]*np.ones((1,cw),F);im=mix((12,17,38),(44,36,62),sky**1.4);bl=np.zeros_like(im);x=0;R=lambda a:int(round(a*k))
    while x<cw:
        bw=int(rng.integers(R(90),R(260)));top=int(ch*(.42+.36*rng.random()));im[top:,x:x+bw]=np.array([13,15,28],F)*(.8+.6*rng.random())
        for wy in range(top+R(26),ch-R(20),int(rng.integers(R(34),R(52)))):
            for wx in range(x+R(16),min(x+bw-R(16),cw-R(20)),int(rng.integers(R(30),R(46)))):
                if rng.random()<.34: bl[wy:wy+R(13),wx:wx+R(11)]=np.array([(255,190,110),(255,214,150),(190,215,255),(255,160,90)][rng.integers(4)])*(.5+.7*rng.random())
        x+=bw+int(rng.integers(-R(20),R(16)))
    def disc(img,r):
        y,x=np.mgrid[-r-1:r+2,-r-1:r+2];d=np.clip(r+.5-np.hypot(x,y),0,1).astype(F);d/=d.sum();return np.stack([fftconvolve(img[...,i],d,mode='same') for i in range(3)],-1)
    spots=np.zeros_like(im)
    for i in range(64):
        xx,yy=rng.integers(20,cw-20),int(ch*(.60+.36*rng.random()));spots[yy-2:yy+3,xx-2:xx+3]+=np.array([(255,120,60),(255,176,90),(255,70,60),(110,190,255),(255,210,140)][rng.integers(5)],F)*7
    save('city.jpg',(disc(im+bl,R(17))*1.25+disc(spots,R(27))*3.4)[32:-32,32:-32],90)

for f in (wood,wall,cork,paper,city):
    if not only or f.__name__ in only: f(); print(f.__name__,flush=True)
