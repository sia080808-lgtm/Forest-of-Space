/* 1.3.107 대숲 한살이 그림. art/bamboo-fall-compost(PR #336)의 stages.json을 월드 좌표로 옮긴 것이다.
   대숲 배치와 같은 축척(1 소스px = 0.000924 월드 x, 0.000578 월드 y)이라 등방이고 그림 비율이 그대로다.
   밑동 기준점이 그루터기 자리다. 손으로 고치지 말고 도구로 다시 만든다:
   python3 tools/bake-bamboo-decay.py */
(function(root){'use strict';
const DIR='assets/forest/regions/bamboo-grove/decay/';
const api=Object.freeze({
 DIR,
 stages:[{"id":"fallen","a":"bamboo-fallen.webp"},{"id":"drying","a":"bamboo-drying.webp"},{"id":"leaf-litter","a":"bamboo-leaf-litter.webp"},{"id":"compost","a":"bamboo-compost.webp"}],
 still:{"w":0.47333,"h":0.18486,"px":0.05917,"py":0.12016},
 contact:{"x":0.15716,"y":-0.01271},
 compostFrom:0.03328,
 fall:{"a":"bamboo-fall-motion.webp","fw":288,"fh":305,"n":32,"cols":4,"fps":24,"w":0.43133,"h":0.28544,"px":0.05991,"py":0.23303},
 decay:{"a":"bamboo-decay-motion.webp","fw":426,"fh":199,"n":20,"cols":4,"stageFrames":[0,5,12,19],"w":0.39383,"h":0.11496,"px":0.02311,"py":0.06355},
 FALL_SECONDS:1.333
});
if(typeof module==='object')module.exports=api;else root.ForestBambooDecay=api;
})(globalThis);
