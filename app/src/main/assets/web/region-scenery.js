(function(root,factory){
 const api=typeof module==='object'?factory(require('./creek-neighbors.js')):factory(root.ForestCreekNeighbors);
 if(typeof module==='object')module.exports=api;else root.ForestRegionScenery=api;
})(globalThis,function(Creek){
'use strict';

/* 1.3.101 (user: "이끼통나무, 여울바위 이런 무생물들이 왜 작은 이윳임?", "식물도 이웃은 아니지"):
   '작은 이웃'은 동물만 모은다. 그 지역에 원래 있는 풀·바위·유적은 여기 '풍경'으로 모아
   '지역 발견' 탭의 지역 카드 안에서 보여 준다. 꾸미기로 사는 사물은 내 살림이지 발견이 아니라서 넣지 않는다.
   설명은 위치가 아니라 하는 일로 쓴다 — 사물은 옮기고 보관할 수 있기 때문이다. */
const CATALOG=Object.freeze({
 'forest-ferns':{name:'고사리 덤불',art:'assets/forest/ferns/fern-1.png',
  text:'숲 가장자리의 고사리 덤불을 들여다봤어요.',note:'숲 가장자리에 둘러 자라요'},
 'lakeshore-lily':{name:'수련',art:'assets/forest/lake/lily-full.png',
  text:'호수에 핀 수련을 봤어요.',note:'여름 호수에 피었다가 가을에 잠겨요'},
 'lakeshore-duckweed':{name:'개구리밥',art:'assets/forest/dex/scene-duckweed.png',
  text:'호숫가에 뜬 개구리밥을 봤어요.',note:'얕은 물가에 작게 떠다녀요'},
 'south-stone-shelf':{name:'돌선반',art:'assets/forest/stone-shelf.webp',
  text:'남쪽 숲의 돌선반을 봤어요.',note:'둘이 나란히 앉아 쉬어요'},
 'south-rock-shelter':{name:'바위쉼터',art:'assets/forest/dex/scene-rock-shelter.png',
  text:'남쪽 숲의 바위쉼터를 봤어요.',note:'비와 바람을 피해 들어가요'},
 'creek-moss-log':{note:'친구가 올라앉아 쉬어요'},
 'creek-riffle-stone':{note:'가재가 나오면 친구 둘이 함께 바라봐요'},
 'creek-touch-me-not':{note:'늦여름부터 가을까지 둑에 분홍 꽃이 피어요'},
 'creek-watermilfoil':{note:'물속에서 잎이 흐름을 따라 흔들려요'},
 'lower-bamboo':{name:'대나무',art:'assets/forest/regions/bamboo-grove/sprites/bamboo-light.webp',
  text:'대숲의 대나무를 올려다봤어요.',note:'늙으면 쓰러지고, 삭은 자리에서 새 줄기가 올라와요'},
 'lower-shoot':{name:'죽순',art:'assets/forest/regions/bamboo-grove/sprites/Bamboo-Shoot-01.webp',
  text:'대숲에 돋은 죽순을 봤어요.',note:'봄부터 초여름까지 돋아요. 친구도 등줄쥐도 갉아 먹어요'},
 'lower-clearing-rock':{name:'공터 쉼돌',art:'assets/forest/regions/bamboo-grove/sprites/shelter-rock.webp',
  text:'대숲 공터의 쉼돌을 봤어요.',note:'둘레 줄기가 그늘을 드리워 더운 날 쉬어 가요'},
 'wind-silvergrass':{name:'은빛 억새',art:'assets/forest/wind-meadow-silvergrass.webp',
  text:'바람들판의 은빛 억새를 봤어요.',note:'가을에 은빛 이삭이 패요. 멧새가 여기 내려앉아요'},
 'wind-arch':{name:'고성 아치',art:'assets/forest/wind-meadow-ruined-arch.webp',
  text:'바람들판의 고성 아치를 봤어요.',note:'친구들이 그 아래를 지나다녀요'},
 'wind-wall':{name:'무너진 성벽',art:'assets/forest/fortress-wall.webp',
  text:'바람들판의 무너진 성벽을 봤어요.',note:'바람을 막아 줘요. 돌틈에 도마뱀이 살아요'},
 'wind-steps':{name:'고성 계단',art:'assets/forest/fortress-steps.webp',
  text:'바람들판의 고성 계단을 봤어요.',note:'추운 아침에 올라가 볕을 쬐어요'}
});
// 시냇가 네 가지는 이미 시냇가 도감에 있던 항목이라 이름·그림·첫 발견 문구를 그대로 쓴다(저장 기록 보존).
for(const id of Object.keys(CATALOG))if(id.startsWith('creek-')){
 const entry=Creek?.CATALOG?.[id];
 if(entry)Object.assign(CATALOG[id],{name:entry.name,text:entry.text,art:Creek.artPath(id)});
}
const REGIONS=Object.freeze({
 forest:['forest-ferns'],
 lakeshore:['lakeshore-lily','lakeshore-duckweed'],
 south:['south-stone-shelf','south-rock-shelter'],
 creek:['creek-moss-log','creek-riffle-stone','creek-touch-me-not','creek-watermilfoil'],
 meadow:['wind-silvergrass','wind-arch','wind-wall','wind-steps'],
 lower:['lower-bamboo','lower-shoot','lower-clearing-rock']
});
// 시냇가 네 가지는 예전처럼 시냇가 관찰 기록에 남는다. 나머지는 지역 관찰 수첩을 쓴다.
const OWN_IDS=Object.freeze(Object.keys(CATALOG).filter(id=>!id.startsWith('creek-')));
const list=region=>(REGIONS[region]??[]).map(id=>({id,...CATALOG[id]}));
return Object.freeze({CATALOG,REGIONS,OWN_IDS,list});
});
