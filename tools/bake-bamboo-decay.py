#!/usr/bin/env python3
"""대숲 한살이 그림(stages.json)을 월드 좌표의 JS 모듈로 옮긴다.

art/bamboo-fall-compost(PR #336)의 캔버스는 소스 픽셀 단위다. 대숲 배치와 같은 축척
(1 소스px = 3.55/3840 월드 x, 3.0/5193 월드 y)으로 옮기면 등방이라 그림 비율이 그대로다.
밑동 기준점이 그루터기 자리이고, 줄기는 거기서 오른쪽으로 눕는다.

  python3 tools/bake-bamboo-decay.py
"""
import json

DIR='app/src/main/assets/web/assets/forest/regions/bamboo-grove/decay'
OUT='app/src/main/assets/web/bamboo-decay.js'
SX,SY=3.55/3840,3.0/5193

wx=lambda px:round(px*SX,5)
wy=lambda py:round(py*SY,5)
art=lambda p:p.replace('.png','.webp')

def main():
    d=json.load(open(f'{DIR}/stages.json',encoding='utf-8'))
    cv,pv=d['canvas'],d['pivot']
    fa,da=d['fallAnimation'],d['decayAnimation']
    o={
     'stages':[{'id':q['id'],'a':art(q['sprite'])} for q in d['stages']],
     # 정지 그림: 밑동을 (x,y)에 맞춘다
     'still':{'w':wx(cv['width']),'h':wy(cv['height']),'px':wx(pv['x']),'py':wy(pv['y'])},
     # 거름에 다가서는 자리. 밑동 기준점에서의 거리로 옮긴다(+x 는 줄기가 누운 쪽, +y 는 아래).
     'contact':{'x':wx(d['compostContact']['x']-pv['x']),'y':wy(d['compostContact']['y']-pv['y'])},
     # 거름만 줄일 때 건드리는 범위: 소스 x 100 부터 (그루터기는 그대로 둔다)
     'compostFrom':wx(100-pv['x']),
     'fall':{'a':art(fa['sprite']),'fw':fa['frameWidth'],'fh':fa['frameHeight'],'n':fa['frames'],
             'cols':fa['columns'],'fps':fa['framesPerSecond'],
             'w':wx(fa['frameWidth']*fa['scaleToStage']),'h':wy(fa['frameHeight']*fa['scaleToStage']),
             'px':wx(fa['pivot']['x']*fa['scaleToStage']),'py':wy(fa['pivot']['y']*fa['scaleToStage'])},
     'decay':{'a':art(da['sprite']),'fw':da['frameWidth'],'fh':da['frameHeight'],'n':da['frames'],
              'cols':da['columns'],'stageFrames':da['stageFrames'],
              'w':wx(da['frameWidth']),'h':wy(da['frameHeight']),
              'px':wx(da['pivot']['x']),'py':wy(da['pivot']['y'])}
    }
    j=lambda v:json.dumps(v,ensure_ascii=False,separators=(',',':'))
    body=f"""/* 1.3.107 대숲 한살이 그림. art/bamboo-fall-compost(PR #336)의 stages.json을 월드 좌표로 옮긴 것이다.
   대숲 배치와 같은 축척(1 소스px = {SX:.6f} 월드 x, {SY:.6f} 월드 y)이라 등방이고 그림 비율이 그대로다.
   밑동 기준점이 그루터기 자리다. 손으로 고치지 말고 도구로 다시 만든다:
   python3 tools/bake-bamboo-decay.py */
(function(root){{'use strict';
const DIR='assets/forest/regions/bamboo-grove/decay/';
const api=Object.freeze({{
 DIR,
 stages:{j(o['stages'])},
 still:{j(o['still'])},
 contact:{j(o['contact'])},
 compostFrom:{o['compostFrom']},
 fall:{j(o['fall'])},
 decay:{j(o['decay'])},
 FALL_SECONDS:{round(fa['frames']/fa['framesPerSecond'],3)}
}});
if(typeof module==='object')module.exports=api;else root.ForestBambooDecay=api;
}})(globalThis);
"""
    open(OUT,'w',encoding='utf-8').write(body)
    print('단계',[q['id'] for q in o['stages']])
    print('정지',o['still'],'\n거름 접근점',o['contact'],'\n낙하',o['fall']['n'],'프레임',round(fa['frames']/fa['framesPerSecond'],2),'초')
    print('분해',o['decay']['n'],'프레임, 단계 프레임',o['decay']['stageFrames'])

if __name__=='__main__': main()
