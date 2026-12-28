// 날씨·배치 시너지(docs/ITEM_CRAFTING.md '조합과 시너지는 구분한다'). 조합과 달리 두 사물이 그대로 남고, 재료를 쓰지
// 않으며, 배치나 날씨가 바뀌면 사라진다. 받는 사물 하나에 한 가지만 붙고 크기는 한 단계(STEP)다. 친구를 만나는
// 조건에는 더하지 않는다. 판정은 읽기 전용이다.
(function(root,factory){
 const api=factory(root);
 if(typeof module==='object')module.exports=api;else root.ForestSynergy=api;
})(globalThis,function(root){
 'use strict';
 const names={objects:'ForestObjects',social:'ForestSocial',vitals:'ForestVitals','bamboo-decor':'ForestBambooDecor','field-craft':'ForestFieldCraft',environment:'ForestEnvironment',world:'ForestWorld'};
 const dep=n=>typeof module==='object'?require('./'+n+'.js'):root[names[n]];
 const STEP=.15,DRIP_REACH=.2,LEAF_REACH=.12;
 const far=(a,b)=>Math.hypot(a.x-b.x,1.6*(a.y-b.y));
 const raining=s=>dep('environment').precipitation(s,'rain')>0;
 const sunny=s=>s.weather.kind==='sun'&&dep('vitals').isDay(s);
 // 그늘이 닿는 샘터: 맑은 낮에 물이 덜 마른다. 그늘은 기존 판정(잎 그늘·나무·친구 그늘·대숲)을 그대로 읽는다.
 const springShaded=(s,z)=>dep('social').shadeFactor(s,z)>0;
 // 잎 끝 아래의 빗물 돌확: 비 오는 동안 물이 더 모인다. 잎 그늘막이 가장 가깝고, 없으면 곁에 놓은 넓은 잎.
 function dripSource(s,p){
  const D=dep('bamboo-decor'),C=dep('field-craft');
  const canopy=D.records(s,'lower').filter(q=>!q.stored&&D.typeOf(q.id)==='bamboo-decor-leaf-canopy'&&far(q,p)<=DRIP_REACH)
   .sort((a,b)=>far(a,p)-far(b,p))[0];
  if(canopy)return canopy;
  return C.placed(s).filter(q=>q.type==='broad-leaf'&&far(q,p)<=LEAF_REACH).sort((a,b)=>far(a,p)-far(b,p))[0]??null;
 }
 const springEvaporation=(s,z)=>sunny(s)&&springShaded(s,z)?1-STEP:1;
 const basinRain=(s,p)=>dripSource(s,p)?1+STEP:1;
 // 화면용 목록. existing: 이미 다른 코드가 효과를 주고 있어 여기서는 알리기만 한다(두 번 주지 않는다).
 function list(s){
  const O=dep('objects'),D=dep('bamboo-decor'),W=dep('world'),rows=[];
  for(const z of O.springs(s))if(springShaded(s,z))
   rows.push({kind:'shade-water',id:O.objectId(z),point:{x:z.x,y:z.y},active:sunny(s),amount:STEP});
  if(W.areaOpen(s,'lower'))for(const p of D.basins(s)){
   const source=dripSource(s,p);
   if(source)rows.push({kind:'leaf-drip',id:p.id,with:source.id,point:{x:p.x,y:p.y},active:raining(s),amount:STEP});
  }
  if(W.areaOpen(s,'meadow'))for(const q of D.records(s,'meadow')){
   if(q.stored||D.typeOf(q.id)!==D.ROOF)continue;
   const wall=D.thatchWindbreak(s,q.id);
   if(wall)rows.push({kind:'wind-lee',id:q.id,with:wall.id,point:{x:q.x,y:q.y},active:s.weather.wind>0,amount:1,existing:true});
  }
  return rows;
 }
 return {STEP,DRIP_REACH,LEAF_REACH,springEvaporation,basinRain,list};
});
