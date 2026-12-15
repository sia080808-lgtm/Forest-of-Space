#!/usr/bin/env python3
"""대숲 에셋을 게임이 쓰는 WebP로 굽는다.

원본은 art/bamboo-grove-assets(PR #335)의 PNG다. 지형은 원본 비율(3840x1731 = 2.22:1)을
지킨 채 기본 배율 한 화면의 기기화소 폭(약 2556)에 맞춰 줄이고, 스프라이트는 원본 크기
그대로 무손실에 가깝게 굽는다. 세로를 눌러 담으면 세 화면에 펼칠 때 그림이 찌그러진다.

  python3 tools/bake-bamboo-assets.py <원본 PNG 폴더>
"""
import os,sys
from PIL import Image

OUT='app/src/main/assets/web/assets/forest/regions/bamboo-grove'
TERRAIN_WIDTH=2560
TERRAIN_Q=88
SPRITE_Q=94
TERRAIN=['Bamboo-Grove-01-Entrance','Bamboo-Grove-02-Clearing','Bamboo-Grove-03-Opening']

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
    for f in sorted(os.listdir(src)):
        if not f.endswith('.png') or f[:-4] in TERRAIN: continue
        im=Image.open(f'{src}/{f}')
        p=f'{OUT}/sprites/{f[:-4]}.webp'
        im.save(p,'WEBP',quality=SPRITE_Q,method=6,exact=True)
        total+=os.path.getsize(p)
        print(f'  {f[:-4]}  {im.size[0]}x{im.size[1]}  {os.path.getsize(p)//1024}KB')
    print(f'합계 {total//1024}KB')

if __name__=='__main__':
    args=[arg for arg in sys.argv[1:] if arg!='--sprites-only']
    main(args[0] if args else '.',sprites_only='--sprites-only' in sys.argv)
