#!/usr/bin/env python3
"""대숲 에셋을 게임이 쓰는 WebP로 굽는다.

원본은 art/bamboo-grove-assets(PR #335)의 PNG다. 지형은 원본 비율(3840x1731 = 2.22:1)을
지킨 채 기본 배율 한 화면의 기기화소 폭(약 2556)에 맞춰 줄이고, 스프라이트는 원본 크기
그대로 무손실에 가깝게 굽는다. 세로를 눌러 담으면 세 화면에 펼칠 때 그림이 찌그러진다.

  python3 tools/bake-bamboo-assets.py <원본 PNG 폴더>
  python3 tools/bake-bamboo-assets.py --entrance-blend
"""
import math
import os
import sys
from PIL import Image

OUT='app/src/main/assets/web/assets/forest/regions/bamboo-grove'
TERRAIN_WIDTH=2560
TERRAIN_Q=88
SPRITE_Q=94
TERRAIN=['Bamboo-Grove-01-Entrance','Bamboo-Grove-02-Clearing','Bamboo-Grove-03-Opening']

def smooth(value):
    t=max(0,min(1,value))
    return t*t*(3-2*t)


def bake_entrance_blend():
    """Carry the pale moss-forest soil into the first bamboo terrain panel."""
    source=f'{OUT}/terrain/{TERRAIN[0]}.webp'
    target=f'{OUT}/terrain/{TERRAIN[0]}-Blend.webp'
    image=Image.open(source).convert('RGBA')
    width,height=image.size
    pixels=bytearray(image.tobytes())
    shoulders=[]
    for x in range(width):
        u=x/(width-1)
        side=abs(u-.5)*2
        shoulders.append((max(0,.013+.119*side**1.42+.023*math.sin(u*18)),.22+.08*side))

    for y in range(math.ceil(height*.80)):
        depth=y/(height-1)
        lift=1-smooth((depth-.08)/.72)
        plant_fade=1-smooth((depth-.13)/.38)
        for x,(start,feather) in enumerate(shoulders):
            i=(y*width+x)*4
            r,g,b=pixels[i:i+3]
            soil=smooth((.27*r+.60*g+.13*b-112)/100)
            color=lift*soil
            pixels[i]=min(255,round(r+7*color))
            pixels[i+1]=min(255,round(g+13*color))
            pixels[i+2]=min(255,round(b+31*color))
            pixels[i+3]=round(255*smooth((depth-start)/feather)*(1-.77*(1-soil)*plant_fade))

    Image.frombytes('RGBA',image.size,bytes(pixels)).save(target,'WEBP',quality=90,method=6)
    size=os.path.getsize(target)
    print(f'  {TERRAIN[0]}-Blend  {width}x{height}  {size//1024}KB')
    return size


def main(src,sprites_only=False):
    os.makedirs(OUT+'/terrain',exist_ok=True)
    os.makedirs(OUT+'/sprites',exist_ok=True)
    total=0
    for n in ([] if sprites_only else TERRAIN):
        im=Image.open(f'{src}/{n}.png').convert('RGB')
        h=round(im.height*TERRAIN_WIDTH/im.width)
        p=f'{OUT}/terrain/{n}.webp'
        im.resize((TERRAIN_WIDTH,h),Image.LANCZOS).save(p,'WEBP',quality=TERRAIN_Q,method=6)
        total+=os.path.getsize(p)
        print(f'  {n}  {im.width}x{im.height} -> {TERRAIN_WIDTH}x{h}  {os.path.getsize(p)//1024}KB')
    if not sprites_only:
        total+=bake_entrance_blend()
    for f in sorted(os.listdir(src)):
        if not f.endswith('.png') or f[:-4] in TERRAIN: continue
        im=Image.open(f'{src}/{f}')
        p=f'{OUT}/sprites/{f[:-4]}.webp'
        im.save(p,'WEBP',quality=SPRITE_Q,method=6,exact=True)
        total+=os.path.getsize(p)
        print(f'  {f[:-4]}  {im.size[0]}x{im.size[1]}  {os.path.getsize(p)//1024}KB')
    print(f'합계 {total//1024}KB')

if __name__=='__main__':
    if sys.argv[1:]==['--entrance-blend']:
        bake_entrance_blend()
    else:
        args=[arg for arg in sys.argv[1:] if arg!='--sprites-only']
        main(args[0] if args else '.',sprites_only='--sprites-only' in sys.argv)
