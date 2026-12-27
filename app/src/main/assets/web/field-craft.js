// 현장 조합(자연물 재료 → 완성품)의 자료와 판정. docs/ITEM_CRAFTING.md, docs/forest-signs/README.md.
// 이 모듈은 재료의 보유·배치와 조합 후보만 다룬다. 완성품을 숲에 올리는 일은 engine.js가 기존 배치 경로로 한다.
(function(root,factory){
 const api=factory(typeof module==='object'?require('./world.js'):root.ForestWorld);
 if(typeof module==='object')module.exports=api;else root.ForestFieldCraft=api;
})(globalThis,function(W){
 'use strict';
 const FORAGE='assets/forest/forage/',NATURAL='assets/forest/naturals/';
 const BAMBOO='assets/forest/regions/bamboo-grove/decor/placement-atlas.webp';
 const MEADOW='assets/forest/regions/wind-meadow/decor/field-furnishings.webp';
 const whole=(art,w,h)=>({art,atlas:[w,h],frame:[0,0,w,h]});
 // sold: 이 지역 가운데 하나가 열리면 꾸미기에서 판다. interim: 제 그림이 아직 없어 기존 그림을 빌려 쓴다(인계 목록).
 const rows=[
  ['round-stone','둥근 돌',2,.075,['forest'],whole(FORAGE+'pebble.png',78,44)],
  ['slab','판돌',3,.15,['forest'],{art:BAMBOO,atlas:[1536,1024],frame:[633,70,266,150]},true],
  ['boulder','큰 바위',5,.17,['forest'],whole(FORAGE+'river-stone.png',82,57),true],
  ['twig','잔가지',1,.10,['forest'],whole(FORAGE+'twig.png',124,54)],
  ['bent-branch','휜 가지',2,.13,['forest'],whole(NATURAL+'fork.webp',281,225)],
  ['log','통나무',4,.17,['forest'],whole(NATURAL+'wood.webp',318,177)],
  ['broad-leaf','넓은 잎',2,.10,['forest'],whole(NATURAL+'leaf.webp',301,208)],
  ['small-moss','작은 이끼',2,.07,['forest'],whole(FORAGE+'mossy-stone.png',90,55),true],
  ['leaf-handful','낙엽 한 줌',2,.07,['forest'],whole(FORAGE+'maple-leaf.png',54,90),true],
  ['dry-grass','마른 풀단',3,.14,['forest'],{art:MEADOW,atlas:[1774,887],frame:[1049,236,341,163]},true],
  ['bamboo-segment','마른 대 마디',2,.20,['lower'],whole(NATURAL+'bamboo-bundle.webp',724,164)],
  ['silvergrass-ear','억새 이삭',3,.13,['meadow'],whole('assets/forest/signs/grass.webp',307,229)]
 ];
 const MATERIALS=Object.freeze(Object.fromEntries(rows.map(([type,name,price,width,sold,art,interim])=>
  [type,Object.freeze({type,name,price,width,sold,...art,interim:!!interim})])));
 const LIMIT=60,REACH=.2,STARTER_MOSS=5;
 // via: engine.js가 완성품을 올릴 때 쓰는 기존 경로. regions: 결과를 지을 수 있는 지역(없으면 어디서나).
 const recipes=[
  ['moss','이끼 자리',{'small-moss':5},{via:'object',type:'moss'}],
  ['shade','잎 그늘',{twig:2,'broad-leaf':3},{via:'object',type:'shade'}],
  ['rock','햇살 바위',{boulder:1,slab:1,'round-stone':1},{via:'object',type:'rock'}],
  ['crevice','바위틈',{boulder:2},{via:'object',type:'crevice'}],
  ['litter','낙엽 자리',{'leaf-handful':5,twig:1},{via:'object',type:'litter'}],
  ['spring','샘터',{'round-stone':4,slab:2},{via:'object',type:'spring'}],
  ['stone-shelf','돌 선반',{boulder:1,slab:2},{via:'shelf'},['south']],
  ['stream-crossing','징검다리',{slab:5},{via:'crossing'},['creek']],
  ['creek-moss-log','이끼 통나무',{log:1,'small-moss':2},{via:'creek',type:'creek-moss-log'},['creek']],
  ['creek-riffle-stone','여울 바위',{boulder:1,'round-stone':3},{via:'creek',type:'creek-riffle-stone'},['creek']],
  ['creek-bank-seat','물가 앉음돌',{slab:1,'round-stone':2},{via:'creek',type:'creek-bank-seat'},['creek']],
  ['shelter','기본 쉼터',{'round-stone':2,'bent-branch':2,twig:1,'dry-grass':2},{via:'shelter'}],
  ['rock-shelter','바위쉼터',{boulder:2,slab:2},{via:'rock-shelter'},['south']],
  ['bamboo-fence','낮은 대나무 울타리',{'bamboo-segment':3},{via:'decor',type:'bamboo-decor-fence'},['lower']],
  ['bamboo-moss-stone','이끼 바위',{boulder:1,'small-moss':1},{via:'decor',type:'bamboo-decor-moss-stone'},['lower']],
  ['bamboo-log-seat','통나무 의자',{log:1,twig:2},{via:'decor',type:'bamboo-decor-log-seat'},['lower']],
  ['bamboo-platform','낮은 대나무 평상',{'bamboo-segment':5},{via:'decor',type:'bamboo-decor-platform'},['lower']],
  ['bamboo-rain-basin','빗물 돌확',{boulder:1,'bamboo-segment':1},{via:'decor',type:'bamboo-decor-rain-basin'},['lower']],
  ['bamboo-leaf-canopy','잎 그늘막',{'bamboo-segment':3,'broad-leaf':3},{via:'decor',type:'bamboo-decor-leaf-canopy'},['lower']],
  ['bamboo-chime','대나무 풍경',{'bamboo-segment':2,twig:1},{via:'decor',type:'bamboo-decor-chime'},['lower']],
  ['meadow-wall','낮은 돌담 직선',{'round-stone':6},{via:'decor',type:'meadow-decor-wall'},['meadow']],
  ['meadow-sun-rock','볕받이 너럭바위',{slab:2},{via:'decor',type:'meadow-decor-sun-rock'},['meadow']],
  ['meadow-stone-bench','낮은 돌벤치',{'round-stone':2,slab:1},{via:'decor',type:'meadow-decor-stone-bench'},['meadow']],
  ['meadow-thatch-shelter','억새 지붕 쉼터',{log:1,twig:2,'silvergrass-ear':3},{via:'decor',type:'meadow-decor-thatch-shelter'},['meadow']],
  ['meadow-wood-platform','작은 나무 평상',{log:1,twig:2},{via:'decor',type:'meadow-decor-wood-platform'},['meadow']],
  ['meadow-cairn','작은 돌탑',{'round-stone':3},{via:'decor',type:'meadow-decor-cairn'},['meadow']]
 ];
 const RECIPES=Object.freeze(Object.fromEntries(recipes.map(([id,name,needs,result,regions])=>
  [id,Object.freeze({id,name,needs:Object.freeze(needs),result:Object.freeze(result),regions:regions??null,
   count:Object.values(needs).reduce((a,b)=>a+b,0),
   price:Object.entries(needs).reduce((sum,[type,n])=>sum+MATERIALS[type].price*n,0)})])));
 // 꾸미기에서 완성품으로 팔지 않고 조합으로만 새로 얻는 품목(기존 보유품·보관함은 그대로).
 const CRAFTED=Object.freeze(new Set(recipes.map(r=>r[3].type??r[0])));

 const bag=s=>s.world?.naturals;
 const state=s=>s.world.naturals??={seq:0,items:[]};
 const items=s=>bag(s)?.items??[];
 const placed=s=>items(s).filter(p=>!p.stored);
 const find=(s,id)=>items(s).find(p=>p.id===id)??null;
 const spec=type=>MATERIALS[type]??null;
 const specOf=(s,id)=>MATERIALS[find(s,id)?.type]??null;
 const distance=(a,b)=>Math.hypot(a.x-b.x,1.6*(a.y-b.y));
 const sold=(s,type)=>!!MATERIALS[type]?.sold.some(r=>W.areaOpen(s,r));
 const stock=(s,type)=>items(s).filter(p=>p.type===type).length;
 function pose(p){
  const d=MATERIALS[p?.type];
  return d?{...p,name:d.name,width:d.width,height:d.width*d.frame[3]/d.frame[2]/1.6,flat:true,frame:d.frame,atlas:d.atlas,art:d.art}:null;
 }
 // 재료는 발에 걸리지 않는 바닥 장식이다. 열린 지역의 마른 땅이면 어디든 놓는다.
 function usable(s,p){
  return !!p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&W.areaContains(s,p)&&W.inside(s,p,W.accessTravel(s))&&
   W.travelSite(s,p)&&!W.inWater(s,p)&&!W.inStream(s,p)&&!W.streamFlooded(s,p);
 }
 // 판돌만은 징검다리를 잇기 위해 물길 위에도 놓는다.
 const fits=(s,type,p)=>usable(s,p)||type==='slab'&&!!p&&W.areaOpen(s,'creek')&&W.inStream(s,p)&&W.areaContains(s,p);
 function forget(s,ids){
  const b=bag(s);
  if(!b?.passed)return;
  b.passed=b.passed.filter(key=>!ids.some(id=>key.split(':')[1].split(',').includes(id)));
  if(!b.passed.length)delete b.passed;
 }
 function add(s,type,point,gift=false){
  const d=MATERIALS[type];
  if(!d)throw Error('자연물을 확인해 주세요.');
  const b=state(s);
  if(b.items.length>=LIMIT)throw Error('자연물은 '+LIMIT+'개까지 가질 수 있어요.');
  if(point&&!fits(s,type,point))throw Error('열린 숲의 마른 땅을 골라 주세요.');
  const p={id:'nat-'+(++b.seq),type,x:point?.x??0,y:point?.y??0};
  if(!point)p.stored=true;
  if(gift)p.gift=true;
  b.items.push(p);
  return p;
 }
 function move(s,id,point){
  const p=find(s,id);
  if(!p)throw Error('자연물을 찾지 못했어요.');
  if(!fits(s,p.type,point))throw Error('열린 숲의 마른 땅을 골라 주세요.');
  if(!p.stored&&p.x===point.x&&p.y===point.y)throw Error('바뀐 위치가 없어요.');
  p.x=point.x;p.y=point.y;delete p.stored;
  if(point.flip!==undefined)point.flip?p.flip=true:delete p.flip;
  forget(s,[id]);
  return p;
 }
 function store(s,id){
  const p=find(s,id);
  if(!p||p.stored)throw Error('보관할 자연물을 찾지 못했어요.');
  p.stored=true;forget(s,[id]);
  return p;
 }
 function consume(s,ids){
  const b=state(s),gone=new Set(ids);
  if(ids.some(id=>!find(s,id))||gone.size!==ids.length)throw Error('조합할 자연물을 다시 확인해 주세요.');
  b.items=b.items.filter(p=>!gone.has(p.id));
  forget(s,ids);
 }
 const keyOf=(recipe,ids)=>recipe+':'+[...ids].sort((a,b)=>+a.slice(4)-+b.slice(4)).join(',');
 const centre=points=>({x:points.reduce((a,p)=>a+p.x,0)/points.length,y:points.reduce((a,p)=>a+p.y,0)/points.length});
 function inRegions(s,recipe,point){
  if(!recipe.regions)return true;
  const at=W.regionAt(s,point);
  return recipe.regions.includes(at)||recipe.regions.includes('creek')&&W.areaOpen(s,'creek')&&(W.inStream(s,point)||at==='south');
 }
 // anchor를 포함해 조합법에 맞는 가까운 재료 묶음을 고른다. 가까운 것부터, 모자라면 null.
 function gather(s,recipe,anchor,pool,used){
  const picked=[anchor];
  for(const [type,count] of Object.entries(recipe.needs)){
   const want=count-(anchor.type===type?1:0);
   const near=pool.filter(p=>p.type===type&&p.id!==anchor.id&&!used.has(p.id)&&distance(p,anchor)<=REACH)
    .sort((a,b)=>distance(a,anchor)-distance(b,anchor)||+a.id.slice(4)-+b.id.slice(4));
   if(near.length<want)return null;
   picked.push(...near.slice(0,want));
  }
  return picked;
 }
 function candidates(s,{only,all=false}={}){
  const pool=placed(s),out=[],passed=new Set(bag(s)?.passed??[]);
  if(!pool.length)return out;
  for(const recipe of Object.values(RECIPES)){
   if(recipe.regions&&!recipe.regions.some(r=>W.areaOpen(s,r)))continue;
   const used=new Set();
   for(const anchor of pool){
    if(used.has(anchor.id)||!recipe.needs[anchor.type])continue;
    const picked=gather(s,recipe,anchor,pool,used);
    if(!picked||only&&!picked.some(p=>p.id===only))continue;
    const spot=centre(picked);
    if(!inRegions(s,recipe,spot))continue;
    const ids=picked.map(p=>p.id),key=keyOf(recipe.id,ids);
    for(const id of ids)used.add(id);
    if(all||!passed.has(key))out.push({key,recipe:recipe.id,name:recipe.name,ids,spot});
   }
  }
  return out;
 }
 // 사용자가 재료를 직접 눌렀을 때: '그대로 두기'를 고른 조합도 다시 보여 준다.
 const options=(s,id)=>find(s,id)&&!find(s,id).stored?candidates(s,{only:id,all:true}):[];
 // 보관함 재료를 한자리에 얹어 짓는 좁은 땅용. 숲에 놓인 재료를 먼저 쓰고 모자란 만큼 보관함에서 채운다.
 function fill(s,recipeId,ids=[]){
  const recipe=RECIPES[recipeId];
  if(!recipe)return null;
  const chosen=ids.map(id=>find(s,id)),picked=[];
  if(chosen.some(p=>!p)||new Set(ids).size!==ids.length)return null;
  for(const [type,count] of Object.entries(recipe.needs)){
   const mine=chosen.filter(p=>p.type===type);
   if(mine.length>count)return null;
   const spare=items(s).filter(p=>p.stored&&p.type===type&&!ids.includes(p.id)).slice(0,count-mine.length);
   if(mine.length+spare.length<count)return null;
   picked.push(...mine,...spare);
  }
  return picked.length===recipe.count&&chosen.every(p=>picked.includes(p))?picked.map(p=>p.id):null;
 }
 function plan(s,recipeId,ids,point){
  const recipe=RECIPES[recipeId];
  if(!recipe)throw Error('조합을 확인해 주세요.');
  const list=ids.map(id=>find(s,id));
  if(list.some(p=>!p)||new Set(ids).size!==ids.length)throw Error('조합할 자연물을 다시 확인해 주세요.');
  for(const [type,count] of Object.entries(recipe.needs))
   if(list.filter(p=>p.type===type).length!==count)throw Error(recipe.name+'에 쓸 자연물이 모자라요.');
  if(list.length!==recipe.count)throw Error(recipe.name+'에 쓰지 않는 자연물이 섞였어요.');
  const out=list.filter(p=>!p.stored);
  if(!out.length&&!point)throw Error('지을 자리를 골라 주세요.');
  const spot=point?{x:point.x,y:point.y}:centre(out);
  if(out.some(p=>distance(p,spot)>REACH))throw Error('자연물을 조금 더 가까이 모아 주세요.');
  if(!inRegions(s,recipe,spot))throw Error(recipe.name+'은(는) 제 지역에서 지을 수 있어요.');
  return {recipe,ids:[...ids],spot,key:keyOf(recipeId,ids)};
 }
 function pass(s,key){
  const [recipe,list]=String(key).split(':'),ids=list?.split(',')??[];
  if(!RECIPES[recipe]||!ids.length||ids.some(id=>!find(s,id))||keyOf(recipe,ids)!==key)throw Error('조합을 확인해 주세요.');
  const b=state(s);
  if(!b.passed?.includes(key))(b.passed??=[]).push(key);
 }
 // 첫 이끼 다섯 포기. 한 번만 주고, 기존 선물 이끼가 다른 길로 놓이면 남은 포기는 거둔다.
 function grantStarter(s){
  const b=state(s);
  if(b.starter)return false;
  b.starter=1;
  for(let i=0;i<STARTER_MOSS;i++)add(s,'small-moss',null,true);
  return true;
 }
 function settleStarter(s){
  const b=bag(s);
  if(b?.starter!==1)return;
  b.items=b.items.filter(p=>!p.gift);
  b.starter=2;
 }
 function validate(s){
  const b=s.world?.naturals;
  if(b===undefined)return;
  const owned=W.withOwnedAreas(s),ids=new Set();
  const ok=b&&typeof b==='object'&&Number.isSafeInteger(b.seq)&&b.seq>=0&&Array.isArray(b.items)&&b.items.length<=LIMIT&&
   (b.starter===undefined||b.starter===1||b.starter===2)&&b.items.every(p=>{
    const n=typeof p?.id==='string'&&/^nat-[1-9]\d*$/.test(p.id)?+p.id.slice(4):0;
    if(!n||n>b.seq||ids.has(p.id)||!MATERIALS[p.type]||!Number.isFinite(p.x)||!Number.isFinite(p.y)||
     p.stored!==undefined&&p.stored!==true||p.flip!==undefined&&p.flip!==true||p.gift!==undefined&&(p.gift!==true||b.starter!==1)||
     !p.stored&&!fits(owned,p.type,p))return false;
    ids.add(p.id);return true;
   })&&(b.passed===undefined||Array.isArray(b.passed)&&b.passed.length>0&&b.passed.every(key=>{
    const [recipe,list]=typeof key==='string'?key.split(':'):[];
    const use=list?.split(',')??[];
    return RECIPES[recipe]&&use.length===RECIPES[recipe].count&&use.every(id=>ids.has(id))&&keyOf(recipe,use)===key;
   })&&new Set(b.passed).size===b.passed.length);
  if(!ok)throw Error('자연물 기록을 확인해 주세요.');
 }
 return {MATERIALS,RECIPES,CRAFTED,LIMIT,REACH,STARTER_MOSS,items,placed,find,spec,specOf,pose,sold,stock,usable,fits,distance,
  add,move,store,consume,candidates,options,fill,plan,pass,keyOf,grantStarter,settleStarter,validate};
});
