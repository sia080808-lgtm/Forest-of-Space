#!/usr/bin/env python3
"""대숲 배치(placement.json)를 월드 좌표의 JS 모듈로 옮긴다.

원본은 3840 x 5193 소스 픽셀이고, 대숲은 입구 y -0.43에서 북쪽 y -3.43까지 이어진다.
밑동 y 순으로 정렬해 그리는 순서가 곧 앞뒤가 되게 한다.

  python3 tools/bake-bamboo-placement.py
"""
import json,os

DIR='app/src/main/assets/web/assets/forest/regions/bamboo-grove'
OUT='app/src/main/assets/web/bamboo-placement.js'
X0,X1=-0.25,3.30
ENTRY_Y,NORTH_Y=-.43,-3.43
SW,SH=3840,5193

wx=lambda px:round(X0+px/SW*(X1-X0),4)
wy=lambda py:round(ENTRY_Y+py/SH*(NORTH_Y-ENTRY_Y),4)
ww=lambda px:round(px/SW*(X1-X0),4)
wh=lambda py:round(py/SH*(ENTRY_Y-NORTH_Y),4)
art=lambda p:os.path.basename(p).replace('.png','.webp')

def main():
    d=json.load(open(f'{DIR}/placement.json',encoding='utf-8'))
    # panel 이 붙은 좌표는 그 장의 위끝을 0 으로 센다. 전체 y 로 펴 준다.
    off={p['panel']:p['offsetY'] for p in d['panels']}
    full=lambda q,key='y':q[key]+off.get(q.get('panel'),0)
    size={}
    for f in os.listdir(f'{DIR}/sprites'):
        if f.endswith('.png'):
            from PIL import Image
            with Image.open(f'{DIR}/sprites/{f}') as im: size[f]=im.size
    panels=[{'art':art(p['terrain']),'y':wy(p['offsetY']+d['coordinateSystem']['panelHeight'])} for p in d['panels']]
    trail=sorted({(wy(p['offsetY']+q['y']),wx(q['x'])) for p in d['panels'] for q in p['path']})
    objects=[]
    for i,o in enumerate(d['objects']):
        q={'id':o.get('id',i),'a':art(o['sprite']),'x':wx(o['x']),'y':wy(o['y']),'w':ww(o['width']),'h':wh(o['height'])}
        if o.get('flipX'): q['f']=1
        if o.get('opacity',1)!=1: q['o']=round(o['opacity'],2)
        objects.append(q)
    objects.sort(key=lambda q:(q['y'],q['x']))
    ground=[{'a':art(g['sprite']),'x':wx(g['x']),'y':wy(g['y']),'w':ww(g['width']),'h':wh(g['height'])}
            for g in d.get('groundOverlays',[])]
    prop=d['shelter']['props'][0]
    rock={'a':art(prop['sprite']),'x':wx(prop['x']),'y':wy(full(prop)),
          'w':ww(prop['width']),'h':wh(prop['height'])}
    rest={'x':wx(d['shelter']['restPoint']['x']),'y':wy(full(d['shelter']['restPoint'],'y')+off.get(d['shelter'].get('panel'),0)-off.get(d['shelter']['restPoint'].get('panel'),0))}
    clear=d['clearing']
    clearing={'x':wx(clear['x']),'y':wy(full(clear)),'rx':ww(clear['radiusX']),'ry':wh(clear['radiusY'])}
    shoots=[]
    for i,q in enumerate(d['shoots']):
        f=os.path.basename(q['file']); w,h=size.get(f,(85,92))
        shoots.append({'id':i+1,'a':art(q['file']),'x':wx(q['x']),'y':wy(full(q)),
                       'w':ww(w),'h':wh(h),
                       'px':round(q['pixelPivot']['x']/w,3),'py':round(q['pixelPivot']['y']/h,3)})
    n=d.get('neighbors',{})
    stick=n.get('stickInsect',{}); mouse=n.get('stripedFieldMouse',{}); atlas=mouse.get('atlas',{})
    neighbors={
     'stick':{'a':art(stick.get('sprite','sprites/stick-insect.png')),
              'w':ww(stick.get('width',92)),'h':wh(stick.get('height',197))},
     'mouse':{'a':art(atlas.get('sprite','sprites/striped-field-mouse-atlas.png')),
              'w':ww(mouse.get('width',108)),'h':wh(mouse.get('height',39)),
              'cols':atlas.get('columns',4),'fw':atlas.get('frameWidth',330),'fh':atlas.get('frameHeight',118),
              'walk':atlas.get('walkFrames',[0,1,2]),'idle':atlas.get('idleFrame',3),
              'fps':atlas.get('walkFramesPerSecond',8)}}
    j=lambda v:json.dumps(v,ensure_ascii=False,separators=(',',':'))
    body=f"""/* 1.3.107 대숲 배치. art/bamboo-grove-assets(PR #335)의 placement.json을 월드 좌표로 옮긴 것이다.
   원본은 {SW} x {SH} 소스 픽셀이고, 여기서는 월드 x {X0}~{X1} / 입구 {ENTRY_Y}~북단 {NORTH_Y}로 바꿔 둔다.
   objects는 밑동 y 순으로 정렬해 두었다(그리는 순서가 곧 앞뒤). 손으로 고치지 말고 도구로 다시 만든다:
   python3 tools/bake-bamboo-placement.py */
(function(root){{'use strict';
const DIR='assets/forest/regions/bamboo-grove/';
const api=Object.freeze({{
 DIR,TERRAIN_DIR:DIR+'terrain/',SPRITE_DIR:DIR+'sprites/',
 panels:{j(panels)},
 trail:{j(trail)},
 trailHalfWidth:{ww(d['path']['halfWidth'])},
 objects:{j(objects)},
 ground:{j(ground)},
 rock:{j(rock)},
 rest:{j(rest)},
 clearing:{j(clearing)},
 shoots:{j(shoots)},
 neighbors:{j(neighbors)}
}});
if(typeof module==='object')module.exports=api;else root.ForestBambooPlacement=api;
}})(globalThis);
"""
    open(OUT,'w',encoding='utf-8').write(body)
    print(f'줄기 {len(objects)}  바닥 그림 {len(ground)}  죽순 {len(shoots)}  이웃 {list(neighbors)}')
    print('  공터',clearing,'\n  쉼 자리',rest,'\n  돌',rock)

if __name__=='__main__': main()
