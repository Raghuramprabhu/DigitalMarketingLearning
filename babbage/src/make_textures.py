# Generates every surface texture used by the engine page (original work, no photos).
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates
rng=np.random.default_rng(1834)
def noise(h,w,beta=2.0,sx=1,sy=1,lo=0):
    """tileable noise with a 1/f^beta spectrum, stretched by sx, sy"""
    f=np.fft.fft2(rng.standard_normal((h,w)))
    fy=np.fft.fftfreq(h)[:,None]*h*sy; fx=np.fft.fftfreq(w)[None]*w*sx
    r=np.sqrt(fx*fx+fy*fy); r[0,0]=1
    a=1/r**(beta/2); a[r<lo]=0; a[0,0]=0
    n=np.real(np.fft.ifft2(f*a)); n-=n.mean(); return n/n.std()
def save(a,name,q=86):
    a=np.clip(a,0,255).astype(np.uint8); Image.fromarray(a).save(f'tex/{name}.webp',quality=q,method=6)
def mix(a,b,t): return a+(b-a)*t[...,None]
def grain(h,w,rings=9):
    warp=noise(h,w,3.2,sx=5,sy=1)*0.55
    v=np.linspace(0,1,h,endpoint=False)[:,None]
    r=np.sin(2*np.pi*(v*rings+warp))*.5+.5
    fine=noise(h,w,1.1,sx=26,sy=1)
    pores=noise(h,w,.4,sx=30,sy=1); pores=np.clip((pores-1.5)*.9,0,1)
    return r**1.6,fine,pores
# ---- oak floor, 8 boards across, staggered joints
H=W=2048; nb=8; bh=H//nb
col=np.zeros((H,W,3)); hgt=np.zeros((H,W)); rough=np.zeros((H,W))
pal=np.array([[156,128,98],[164,136,105],[148,120,91],[170,143,112],[160,133,104]],float)
for b in range(nb):
    r,fine,pores=grain(bh,W,rings=5+rng.random()*6)
    cuts=sorted((rng.random()*W+np.array([0,W*.5])+rng.integers(-160,160,2))%W)
    c=np.zeros((bh,W,3)); h=np.zeros((bh,W))
    for k in range(2):
        x0,x1=int(cuts[k]),int(cuts[(k+1)%2]); idx=np.arange(x0,x1 if x1>x0 else x1+W)%W
        base=pal[rng.integers(len(pal))]+rng.normal(0,3.5)
        c[:,idx]=base; 
        for e in (idx[0],idx[-1]): h[:,e]-=2.2; c[:,e]*=.35; h[:,(e+1)%W]-=1.2; c[:,(e+1)%W]*=.6
        yy=[int(bh*.17),int(bh*.83)]
        for e in (idx[14],idx[-15]):      # nails
            for y in yy:
                Y,X=np.ogrid[:bh,:W]; d=np.hypot(Y-y,X-e); m=np.clip(1-(d-4),0,1); c=mix(c,np.array([52,46,42.]),m); h-=m*.5
    t=np.clip(.36*r+.13*fine+.2,0,1)
    c*= (1.10-.34*t)[...,None]; c*=(1+.035*fine)[...,None]; c*=(1-.42*pores)[...,None]
    h+=-.25*t-.55*pores+.06*fine
    e=np.minimum(np.arange(bh),np.arange(bh)[::-1])[:,None]
    gap=np.clip(1-e/2.2,0,1); c*=(1-.78*gap)[...,None]; h-=gap*2.4; h-=np.clip(1-e/9,0,1)**2*.5
    col[b*bh:(b+1)*bh]=c; hgt[b*bh:(b+1)*bh]=h
wear=noise(H,W,3); wear=(wear-wear.min())/(wear.max()-wear.min())
dust=noise(H,W,1.7)
col*= (0.90+.18*wear)[...,None]; col+=dust[...,None]*2.2
save(col,'floor',84)
g=hgt; g=(g-g.min())/(g.max()-g.min()); rough=.50+.22*(1-wear)+.035*dust+.12*np.clip(-hgt,0,1)
save(g*255,'floor_h',80); save(rough*255,'floor_r',72)
# ---- mahogany
h=w=1024
r,fine,pores=grain(h,w,rings=19); r2,_,_=grain(h,w,rings=7); m=noise(h,w,2.6,sx=3,sy=1)
c=mix(np.full((h,w,3),[104,56,36.]),np.array([66,33,22.]),np.clip(.34*r+.26*r2+.14*fine,0,1))
c*=(1+.04*fine+.05*m)[...,None]; c*=(1-.5*pores)[...,None]; save(c,'mahogany',84)
# ---- metal wear: hairlines at every angle, smears, tiny pits (roughness)
s=1024; hair=np.zeros((s,s))
for _ in range(2600):
    x,y=rng.random(2)*s; a=rng.normal(0,.55) if rng.random()<.7 else rng.random()*np.pi; L=rng.integers(14,190); 
    t=np.arange(L); bend=rng.normal(0,.0006); xs=(x+t*np.cos(a)-bend*t*t*np.sin(a)); ys=(y+t*np.sin(a)+bend*t*t*np.cos(a))
    hair[(ys.astype(int))%s,(xs.astype(int))%s]+=rng.random()*.9
hair=gaussian_filter(hair,.55,mode='wrap'); smear=noise(s,s,2.7,sx=1,sy=2.2); mot=noise(s,s,1.5); pit=np.clip(noise(s,s,.5)-2.6,0,1)
rg=.44+.085*smear+.03*mot+.34*np.clip(hair,0,1)+.4*gaussian_filter(pit,.7,mode='wrap')
save(rg*255,'metal_r',80)
tint=np.clip(1-.055*np.clip(smear,0,3)-.05*np.clip(mot,0,3)-.35*pit,0,1); save(np.stack([tint*255,tint**1.25*255,tint**1.9*255],-1),'metal_t',80)
# ---- cast iron bump, plaster
n=noise(512,512,1.0,lo=6); save(128+n*30,'cast_h',74)
p=noise(1024,1024,2.4); q=noise(1024,1024,1.3,sx=1,sy=1.6,lo=5); trowel=noise(1024,1024,2.2,sx=.5,sy=2.4)
base=np.array([232,232,226.]); c=base*(1+.012*p+.010*trowel+.008*q)[...,None]; stain=np.clip(noise(1024,1024,3.2)-1.0,0,2); c-=stain[...,None]*np.array([5,7,11.]); save(c,'plaster',80); save(128+22*trowel+20*q,'plaster_h',72)
# ---- card stock
c=np.array([222,205,168.])*(1+.018*noise(512,512,1.0,lo=3)+.02*noise(512,512,2.5))[...,None]; fib=np.clip(noise(512,512,.6,sx=7,sy=1)-2,0,1); c-=fib[...,None]*34; save(c,'card',82)
