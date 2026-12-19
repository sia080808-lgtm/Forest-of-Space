(function(root,factory){
 const api=factory(typeof module==='object'?require('./world.js'):root.ForestWorld);
 if(typeof module==='object')module.exports=api;else root.ForestBambooDecor=api;
})(globalThis,function(W){
 'use strict';

 const ART='assets/forest/regions/bamboo-grove/decor/placement-atlas.webp';
 const PEBBLES='bamboo-decor-pebble-path';
 const raisedGround=new Set(['slab-path','pebble-path','twig-pile','pinecones']);
 const rows=[
  ['straight-path','곧은 흙길',3,.46,0,[33,108,274,90]],
  ['curved-path','굽은 흙길',3,.39,0,[350,47,238,190]],
  ['slab-path','넓적 디딤돌',5,.38,0,[633,70,266,150]],
  ['pebble-path','작은 징검돌',4,.29,0,[965,67,209,149]],
  ['fence','낮은 대나무 울타리',6,.32,.77,[1239,92,259,117]],
  ['fern','어린 고사리 장식',3,.16,.22,[58,305,212,159]],
  ['bracken','고사리 군락 장식',5,.23,.37,[335,287,272,190]],
  ['moss-stone','이끼 바위',6,.22,.72,[645,323,247,142]],
  ['twig-pile','마른 가지 더미',3,.23,0,[934,346,264,105]],
  ['young-bamboo','어린 대나무 장식',8,.21,.30,[1283,282,175,197]],
  ['log-seat','통나무 의자',8,.31,.83,[33,579,268,116]],
  ['seat-stone','앉음돌',5,.18,.77,[366,586,205,112]],
  ['platform','낮은 대나무 평상',10,.33,.78,[632,571,274,133]],
  ['rain-basin','빗물 돌확',8,.18,.84,[969,579,193,123],'대숲에서 친구나 두덕이가 물 마시는 모습을 봐요.'],
  ['leaf-canopy','잎 그늘막',12,.34,.75,[1232,531,270,184]],
  ['chime','대나무 풍경',7,.13,.39,[85,764,144,193],'대숲 꾸미기 아이템 3종을 놓아요.'],
  ['lantern','작은 돌등',8,.11,.59,[388,775,163,169],'노을이나 밤에 대숲을 둘러봐요.'],
  ['fallen-leaves','대잎 더미',2,.20,0,[641,819,260,110]],
  ['pinecones','솔방울',2,.12,0,[990,812,168,109]],
  ['wildflowers','흰 들꽃 장식',4,.19,.30,[1238,779,255,167]]
 ];
 const catalog=Object.freeze(Object.fromEntries(rows.map(([kind,name,price,width,base,frame,goal],index)=>{
  const type='bamboo-decor-'+kind;
  return [type,Object.freeze({type,name,price,width,base,aboveSnow:raisedGround.has(kind),frame,index,goal,limit:index<5?24:12})];
 })));
 const typeOf=id=>{
  if(typeof id!=='string')return null;
  const type=id.replace(/-\d+$/,'');
  return Object.hasOwn(catalog,type)?type:null;
 };
 const spec=id=>catalog[typeOf(id)]??null;
 const state=s=>s.world.bambooDecor??={items:[],unlocked:{}};
 const records=s=>s.world.bambooDecor?.items??[];
 const unlocked=(s,id)=>!!s.world.bambooDecor?.unlocked[typeOf(id)];
 const pointInGrove=(s,p)=>W.inside(s,p,W.BAMBOO_BAND)&&W.areaContains(s,p);
 const usable=(s,p)=>pointInGrove(s,p)&&W.inside(s,p,W.accessTravel(s))&&W.travelSite(s,p)&&!W.inWater(s,p)&&!W.inStream(s,p)&&!W.streamFlooded(s,p);
 function nextId(s,type){
  const d=spec(type);
  if(!d)return null;
  const used=new Set(records(s).map(p=>p.id));
  for(let i=1;i<=d.limit;i++)if(!used.has(type+'-'+i))return type+'-'+i;
  return null;
 }
 function locked(s,type){
  if(!W.areaOpen(s,'lower'))return '그늘 대숲이 열리면 놓을 수 있어요.';
  return unlocked(s,type)?'':spec(type)?.goal??'';
 }
 function pose(p){
  const d=spec(p?.id);
  return d&&{...p,name:d.name,width:d.width,height:d.width*d.frame[3]/d.frame[2]/1.6,flat:!d.base,aboveSnow:d.aboveSnow,frame:d.frame};
 }
 function footprint(p){
  const d=spec(p?.id);
  if(!d?.base)return null;
  const radius=d.width*d.base/2;
  return {id:p.id,x0:p.x-radius,x1:p.x+radius,y0:p.y-radius*.35,y1:p.y+radius*.23,bambooDecor:true};
 }
 function sites(s,positions={},restore){
  if(!W.areaOpen(s,'lower'))return [];
  const installed=records(s),placed=installed.flatMap(p=>p.stored?[]:[{...p,...positions[p.id],id:p.id}]);
  for(const [id,p] of Object.entries(positions))if(spec(id)&&!installed.some(row=>row.id===id))placed.push({...p,id});
  if(spec(restore?.id))placed.push(restore);
  return placed.filter(p=>pointInGrove(s,p)).map(pose);
 }
 function candidates(s,near){
  const seed=near&&pointInGrove(s,near)?{x:near.x,y:near.y}:{x:1.32,y:-.85};
  const out=[seed];
  for(let r=.075;r<=.81;r+=.075)for(let i=0;i<12;i++){
   const a=i*Math.PI/6;
   out.push({x:seed.x+r*Math.cos(a),y:seed.y+r*.66*Math.sin(a)});
  }
  for(let y=-.53;y>=W.BAMBOO_BAND.y0+.22;y-=.22)for(const x of [.38,.75,1.14,1.51,1.89,2.26,2.65])out.push({x,y});
  return out.filter(p=>usable(s,p));
 }
 function check(s,id,q,blocks,neighbors,purchased=false,restoring=false){
  const d=spec(id),existing=records(s).find(p=>p.id===id);
  if(!d||!W.areaOpen(s,'lower'))throw Error('그늘 대숲이 열려야 놓을 수 있어요.');
  if(existing?!!existing.stored!==restoring:!purchased||id!==nextId(s,d.type)||locked(s,d.type))
   throw Error('보유한 사물과 해금 조건을 확인해 주세요.');
  const p={id,x:q.x,y:q.y,flip:q.flip??existing?.flip??false};
  const art=pose(p),box=footprint(p);
  const corners=box?[{x:box.x0,y:box.y0},{x:box.x1,y:box.y1}]:[
   {x:p.x-d.width*.36,y:p.y-art.height*.37},{x:p.x+d.width*.36,y:p.y+art.height*.32}];
  if(typeof p.flip!=='boolean'||![p,...corners].every(q=>usable(s,q)))
   throw Error('그늘 대숲 안쪽의 마른 땅을 골라 주세요.');
  if(!box&&neighbors.some(old=>old.id!==id&&typeOf(old.id)===d.type&&
   Math.hypot(p.x-old.x,(p.y-old.y)*1.6)<d.width*.34))throw Error('같은 장식은 조금 떨어뜨려 놓아주세요.');
  if(box&&blocks.some(b=>b.id!==id&&!b.sightlineOnly&&W.boxesOverlap(box,b)))
   throw Error('설치된 사물이나 식물 밑동과 간격을 두어 주세요.');
  return p;
 }
 function award(s,kind,event,point){
  const type='bamboo-decor-'+kind;
  if(unlocked(s,type)||!W.areaOpen(s,'lower'))return false;
  const id=nextId(s,type);
  if(!id)return false;
  const bag=state(s),home={x:1.32,y:-.85};
  bag.unlocked[type]=true;
  bag.items.push({id,...home,flip:false,stored:true});
  event(s,'bamboo-decor-reward',catalog[type].name+' 1개를 받았어요. 꾸미기 보관함에서 꺼낼 수 있어요.',point?{viewPoint:{x:point.x,y:point.y}}:{});
  return true;
 }
 function afterPlacement(s,event,point){
  if(new Set(records(s).filter(p=>!p.stored).map(p=>typeOf(p.id))).size>=3)award(s,'chime',event,point);
 }
 function observe(s,view,shown,Env,BambooLife,event){
  if(!W.areaOpen(s,'lower'))return;
  if(!unlocked(s,'lantern')&&view&&pointInGrove(s,view)&&['dusk','night','deep'].includes(Env.timeKey(s)))
   award(s,'lantern',event,view);
  if(!shown||unlocked(s,'rain-basin'))return;
  const drinking=s.individuals.find(p=>p.active&&!p.mounted&&p.motion?.tick===s.worldTick&&p.motion.kind==='drink'&&
   p.motion.water>0&&pointInGrove(s,p)&&shown(p));
  const used=BambooLife.dudeogi(s)?.used;
  const point=drinking||(used?.kind==='drink'&&s.worldTick-used.tick<=2&&pointInGrove(s,used)&&shown(used)?used:null);
  if(point)award(s,'rain-basin',event,point);
 }
 function validate(s){
  const d=s.world.bambooDecor;
  if(d===undefined)return;
  const owned=W.withOwnedAreas(s),fixed=[...Object.keys(catalog).filter(t=>catalog[t].goal)];
  const ids=new Set();
  const valid=d&&Array.isArray(d.items)&&d.unlocked&&typeof d.unlocked==='object'&&!Array.isArray(d.unlocked)&&
   W.areaOpen(owned,'lower')&&Object.entries(d.unlocked).every(([k,v])=>fixed.includes(k)&&v===true)&&d.items.every(p=>{
    const a=spec(p?.id);
    if(!a||ids.has(p.id)||typeof p.flip!=='boolean'||p.stored!==undefined&&p.stored!==true||
     !pointInGrove(owned,p)||a.goal&&!d.unlocked[a.type])return false;
    const slot=Number(p.id.slice(a.type.length+1));
    if(p.id!==a.type+'-'+slot||!Number.isInteger(slot)||slot<1||slot>a.limit)return false;
    ids.add(p.id);return true;
   })&&Object.keys(d.unlocked).every(type=>d.items.some(p=>typeOf(p.id)===type));
  if(!valid)throw Error('대숲 꾸미기 보관 기록을 확인해 주세요.');
 }
 return {ART,PEBBLES,catalog,typeOf,spec,state,records,unlocked,nextId,locked,pose,footprint,sites,candidates,check,afterPlacement,observe,validate};
});
