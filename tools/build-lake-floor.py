"""Paint the lake floor (paper, damp banks, ink-wash water) and its winter ice layer.
Usage: python3 tools/build-lake-floor.py [--early-spring]
The water shape is the same formula as world.js waterD() (ellipse + three sines) so what is drawn is what blocks walking;
the drawing adds a soft wash around it. The images cover x 1.05..3.3, y -0.25..1.25 (0.9.5: the whole lake and the land
east of it, user: "호수는 확장시켜 놓자")."""
import numpy as np, math, random, os, sys
from PIL import Image, ImageDraw, ImageFilter
ROOT=os.path.join(os.path.dirname(__file__),'..','app','src','main','assets','web','assets','forest')
early='--early-spring' in sys.argv[1:]
X0,X1,Y0,Y1=1.05,3.3,-.25,1.25; K=1 if early else 2; PX=360*K; PY=576*K
W=int((X1-X0)*PX); H=int((Y1-Y0)*PY)
random.seed(7)
def P(u,v): return ((u-X0)*PX,(v-Y0)*PY)
yy,xx=np.mgrid[0:H,0:W].astype(np.float32); U=xx/PX+X0; V=yy/PY+Y0
def noise(grid,oct=3,seed=0):
    r=np.random.default_rng(seed);out=np.zeros((H,W),np.float32);amp=1;tot=0
    for o in range(oct):
        gw=max(2,int(grid*2**o)); gh=max(2,int(grid*2**o*H/W))
        g=r.random((gh,gw)).astype(np.float32)
        out+=np.asarray(Image.fromarray((g*255).astype(np.uint8)).resize((W,H),Image.BICUBIC),np.float32)/255*amp;tot+=amp;amp*=.5
    return out/tot
def smooth(m,r): return np.asarray(Image.fromarray((np.clip(m,0,1)*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r)),np.float32)/255
# --- the shared water shape (world.js waterD) ---
def waterD(u,v): return np.sqrt(((u-2.25)/.74)**2+((v-.56)/.46)**2)+.045*np.sin(v*11+1.3)+.03*np.sin(v*23+.4)+.02*np.sin(u*19+2.1)
D=waterD(U,V)
fine=noise(330,2,9)              # the soft, granular edge the user chose ("물가 경계는 이 컨셉이 나음")
if early:
    # Broad damp patches with a restrained paper grain at the retreating shore.
    bank=noise(30,3,16)
    d=D+(bank-.5)*.21+(fine-.5)*.19
else:
    d=D+(fine-.5)*.7
water=d<1.0
# paper: mirror the forest floor at x 1.25 so the join is invisible
gw=np.asarray(Image.open(os.path.join(ROOT,'garden-wide.png')).convert('RGB'),np.float32)
tt=np.mod(U+.25,3.0); gx=np.where(tt<1.5,tt,3.0-tt)-.25; gx=((gx+.25)/1.5*gw.shape[1]).astype(int).clip(0,gw.shape[1]-1)
gy=((V+.25)/1.5*gw.shape[0]).astype(int).clip(0,gw.shape[0]-1)
rgb=gw[gy,gx].copy()
alpha=np.clip((U-1.10)/.12,0,1)
wm=smooth(water,1.6*K)
damp=np.clip(1-(d-1.0)/.55,0,1)*(1-wm); damp=damp**1.6
if early:
    # Water is cool celadon; warm sand stays visible between banks of pale green.
    bank_strength=.37*damp*(.60+.40*bank)
    rgb=rgb*(1-bank_strength[...,None])+np.array([181,192,155])*bank_strength[...,None]
else:
    rgb=rgb*(1-.35*damp[...,None])+np.array([206,193,166])*(.35*damp[...,None])
    rgb=rgb*(1-.18*damp[...,None])+np.array([196,201,172])*(.18*damp[...,None])
band=np.clip(1-np.abs(d-1.03)/.06,0,1)*(1-wm)
rim=.065 if early else .18
rgb=rgb*(1-rim*band[...,None])+np.array([170,162,140])*(rim*band[...,None])
inner=np.clip((1.0-d)/.9,0,1)**.8
shallow=[173,200,189] if early else [180,203,200]
deep=[140,176,172] if early else [150,178,180]
wc=np.array(shallow,np.float32)*(1-inner[...,None])+np.array(deep,np.float32)*inner[...,None]
wc=wc*(0.97+0.05*noise(62 if early else 170,2,5)[...,None])
edge=np.clip(1-np.abs(d-.975)/.035,0,1); wc=wc*(1-(.075 if early else .22)*edge[...,None])
wc=wc+((np.sin(V*95+noise(40,3,1)*6)*.5+.5)**8*inner)[...,None]*22
rgb=rgb*(1-.9*wm[...,None])+wc*(.9*wm[...,None])
img=Image.fromarray(np.clip(rgb,0,255).astype(np.uint8)).convert('RGBA'); img.putalpha(Image.fromarray((alpha*255).astype(np.uint8)))
ov=Image.new('RGBA',(W,H),(0,0,0,0)); dr=ImageDraw.Draw(ov)
for _ in range(30):
    u=random.uniform(1.62,2.9); v=random.uniform(.2,.95); x,y=P(u,v)
    if not water[int(y),int(x)]: continue
    L=random.uniform(30,70)*K/2; dr.arc([x-L,y-L*.18,x+L,y+L*.18],200,340,fill=(238,244,240,150),width=K)
img.alpha_composite(ov.filter(ImageFilter.GaussianBlur(1.0)))
# Shore plants are separate scenery so shallow water, snow, and dusk can share the same layout.
if early:
    img.save(os.path.join(ROOT,'lake','lake-floor-early-spring.webp'),quality=88,method=6)
    sys.exit()
img.save(os.path.join(ROOT,'lake','lake-floor.png'),optimize=True)
# The ice shape shares the water mask. Its fine cracks have their own seed.
random.seed(31)
ice=np.array([222,230,230],np.float32)*(1-inner[...,None])+np.array([206,218,220],np.float32)*inner[...,None]
ice=ice*(0.98+0.03*noise(120,2,3)[...,None])
ia=Image.fromarray(np.dstack([np.clip(ice,0,255),wm*.92*255]).astype(np.uint8),'RGBA')
cd=ImageDraw.Draw(ia)
for _ in range(9):
    u=random.uniform(1.65,2.85); v=random.uniform(.25,.9); x,y=P(u,v)
    if not water[int(y),int(x)]: continue
    pts=[(x,y)]
    for _ in range(4): x+=random.uniform(-18,18)*K; y+=random.uniform(-8,8)*K; pts.append((x,y))
    cd.line(pts,fill=(178,192,196,150),width=1)
ia.save(os.path.join(ROOT,'lake','lake-ice.png'),optimize=True)
print(W,H)
