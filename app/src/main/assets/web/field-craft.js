// 현장 조합(자연물 재료 → 완성품)의 자료와 판정. docs/ITEM_CRAFTING.md, docs/forest-signs/README.md.
// 자재 관리는 없다(사용자 결정 2026-12-27): 자연물은 사는 순간 숲에 놓인다. 놓은 장식은 그대로 보관하고 꺼낼 수 있다.
// 이 모듈은 놓인 자연물과 조합 후보만 다룬다. 완성품을 숲에 올리는 일은 engine.js가 기존 배치 경로로 한다.
(function(root,factory){
 const api=factory(typeof module==='object'?require('./world.js'):root.ForestWorld);
 if(typeof module==='object')module.exports=api;else root.ForestFieldCraft=api;
})(globalThis,function(W){
 'use strict';
 const NATURAL='assets/forest/naturals/';
 const whole=(art,w,h)=>({art,atlas:[w,h],frame:[0,0,w,h]});
 // sold: 이 지역 가운데 하나가 열리면 꾸미기에서 판다. interim: 제 그림이 아직 없어 기존 그림을 빌려 쓴다(인계 목록).
 const rows=[
  ['round-stone','둥근 돌',2,.068,['forest'],whole(NATURAL+'round-stone.webp',306,189)],
  ['slab','판돌',3,.086,['forest'],whole(NATURAL+'slab.webp',402,171)],
  ['boulder','큰 바위',5,.17,['forest'],whole(NATURAL+'boulder.webp',367,225)],
  ['twig','잔가지',1,.10,['forest'],whole(NATURAL+'twig.webp',414,123)],
  ['bent-branch','휜 가지',2,.13,['forest'],whole(NATURAL+'fork.webp',362,285)],
  ['log','통나무',4,.22,['forest'],whole(NATURAL+'log.webp',428,185)],
  ['broad-leaf','큰 잎',2,.10,['forest'],whole(NATURAL+'leaf.webp',301,208)],
  ['small-moss','작은 이끼',2,.085,['forest'],whole(NATURAL+'small-moss.webp',361,178)],
  ['leaf-handful','낙엽 한 줌',2,.11,['forest'],whole(NATURAL+'leaf-handful.webp',395,179)],
  ['dry-grass','마른 풀 더미',3,.23,['forest','meadow'],{art:'assets/forest/regions/wind-meadow/decor/field-furnishings.webp',atlas:[1774,887],frame:[1049,236,341,163]}],
  // Keep the legacy sprite and IDs for saved decorations only.
  ['silvergrass-ear','억새 이삭',3,.13,['meadow'],whole('assets/forest/signs/grass.webp',307,229)],
  ['bamboo-segment','마른 대 더미',2,.39,['lower'],whole(NATURAL+'bamboo-bundle.webp',724,164)],
 ];
 const MATERIALS=Object.freeze(Object.fromEntries(rows.map(([type,name,price,width,sold,art,interim])=>
  [type,Object.freeze({type,name,price,width,sold,...art,interim:!!interim})])));
 const LIMIT=60,REACH=.2,TREE_REACH=.24,STARTER_MOSS=5,SITE_CREDIT=2;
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
  // 성목 한 그루가 그 자리에서 쉼터가 된다. 나무는 후보의 treeId로 따로 가리킨다(needs에는 놓은 자연물만).
  ['tree-shelter','기본 쉼터',{'round-stone':2,'dry-grass':2},{via:'tree-shelter',type:'shelter'},null,true],
  ['rock-shelter','바위쉼터',{boulder:2,slab:2},{via:'rock-shelter'},['south']],
  ['bamboo-fence','낮은 대나무 울타리',{'bamboo-segment':3},{via:'decor',type:'bamboo-decor-fence'},['lower']],
  ['bamboo-moss-stone','이끼 바위',{boulder:1,'small-moss':1},{via:'decor',type:'bamboo-decor-moss-stone'},['lower']],
  ['bamboo-log-seat','통나무 의자',{log:1,twig:2},{via:'decor',type:'bamboo-decor-log-seat'},['lower']],
  ['bamboo-platform','낮은 대나무 평상',{'bamboo-segment':5},{via:'decor',type:'bamboo-decor-platform'},['lower']],
  ['bamboo-rain-basin','빗물 돌확',{boulder:1,'bamboo-segment':1},{via:'decor',type:'bamboo-decor-rain-basin'},['lower']],
  ['bamboo-leaf-canopy','잎 그늘막',{'bamboo-segment':3,'broad-leaf':3},{via:'decor',type:'bamboo-decor-leaf-canopy'},['lower']],
  ['bamboo-lantern','작은 돌등',{slab:1,'round-stone':1,twig:1},{via:'decor',type:'bamboo-decor-lantern'},['lower']],
  ['bamboo-chime','대나무 풍경',{'bamboo-segment':2,twig:1},{via:'decor',type:'bamboo-decor-chime'},['lower']],
  ['meadow-wall','낮은 돌담 직선',{'round-stone':6},{via:'decor',type:'meadow-decor-wall'},['meadow']],
  ['meadow-sun-rock','볕받이 너럭바위',{slab:2},{via:'decor',type:'meadow-decor-sun-rock'},['meadow']],
  ['meadow-stone-bench','낮은 돌벤치',{'round-stone':2,slab:1},{via:'decor',type:'meadow-decor-stone-bench'},['meadow']],
  ['meadow-thatch-shelter','억새 지붕 쉼터',{log:1,twig:2},{via:'decor',type:'meadow-decor-thatch-shelter'},['meadow']],
  ['meadow-wood-platform','작은 나무 평상',{log:1,twig:2},{via:'decor',type:'meadow-decor-wood-platform'},['meadow']],
  ['meadow-cairn','작은 돌탑',{'round-stone':3},{via:'decor',type:'meadow-decor-cairn'},['meadow']]
 ];
 const RECIPES=Object.freeze(Object.fromEntries(recipes.map(([id,name,needs,result,regions,tree])=>
  [id,Object.freeze({id,name,needs:Object.freeze(needs),result:Object.freeze(result),regions:regions??null,tree:!!tree,
   count:Object.values(needs).reduce((a,b)=>a+b,0),
   price:Object.entries(needs).reduce((sum,[type,n])=>sum+MATERIALS[type].price*n,0)})])));
 // 꾸미기에서 완성품으로 팔지 않고 조합으로만 새로 얻는 품목(기존 보유품·보관함은 그대로).
 const CRAFTED=Object.freeze(new Set(recipes.map(r=>r[3].type??r[0])));

 const names={'bamboo-decor':'ForestBambooDecor','bamboo-grove':'ForestBambooGrove','creek-neighbors':'ForestCreekNeighbors',litter:'ForestLitter',trees:'ForestTrees',environment:'ForestEnvironment'};
 const dep=n=>typeof module==='object'?require('./'+n+'.js'):globalThis[names[n]];
 const lampLocked=(s,r)=>r.id==='bamboo-lantern'&&!dep('bamboo-decor').unlocked(s,r.result.type);
 const bag=s=>s.world?.naturals;
 const state=s=>s.world.naturals??={seq:0,items:[]};
 const items=s=>bag(s)?.items??[];
 const placed=s=>items(s).filter(p=>!p.stored);
 const find=(s,id)=>items(s).find(p=>p.id===id)??null;
 const onGround=(s,id)=>{const p=find(s,id);return p&&!p.stored?p:null;};
 const spec=type=>MATERIALS[type]??null;
 const specOf=(s,id)=>MATERIALS[find(s,id)?.type]??null;
 const distance=(a,b)=>Math.hypot(a.x-b.x,1.6*(a.y-b.y));
 const sold=(s,type)=>!['silvergrass-ear','small-moss','broad-leaf','leaf-handful'].includes(type)&&!!MATERIALS[type]?.sold.some(r=>W.areaOpen(s,r));
 const stock=(s,type)=>items(s).filter(p=>p.type===type).length;
 // Frames are trimmed independently. World height follows the painted aspect ratio.
 const forms=[
  [4,4,280,162],
  [292,4,280,168],
  [580,4,279,216],
  [868,4,280,116],
  [4,228,280,118],
  [292,228,280,129],
  [580,228,280,207],
  [868,228,280,176],
  [4,452,280,196],
  [292,452,280,137],
  [580,452,280,144],
  [868,452,280,122],
  [4,676,280,161],
  [292,676,280,156],
  [580,676,280,165],
  [868,676,280,154]
 ].map((frame,i)=>{
  const type=i<3?'round-stone':i<6?'slab':i<9?'boulder':'small-moss';
  const d=MATERIALS[type],scale=[.96,1,.93,1.02,1,.96,.94,1,1.04,.98,1,1.04,.45,.62,.78,.81][i];
  return {...d,art:NATURAL+'ground-forms.webp',atlas:[1152,896],frame,width:d.width*scale,form:i};
 });
 function appearance(p,now=0,next=1){
  const n=p.id?Number(p.id.slice(4)):next;
  // One stable choice per item. Preview uses the upcoming serial, never a position.
  const index=Math.floor((Math.imul(n,2654435761)>>>0)*3/4294967296);
  switch(p.type){
   case 'round-stone':return forms[index];
   case 'slab':return forms[3+index];
   case 'boulder':return forms[6+index];
   case 'small-moss':{
    // Old saves contain established cushions. Newly placed tufts fill out in one day.
    const age=p.plantedAt===undefined?(p.id?1200:0):now-p.plantedAt;
    return forms[age<240?12:age<600?13:age<1200?14+n%2:9+index];
   }
   default:return MATERIALS[p.type];
  }
 }
 function pose(p,now){
  const d=p&&appearance(p,now);
  return d?{...p,name:d.name,width:d.width,height:d.width*d.frame[3]/d.frame[2]/1.6,flat:true,frame:d.frame,atlas:d.atlas,art:d.art}:null;
 }
 // 새로 놓을 수 있는 자리: 열린 지역의 마른 땅. 물이 불어 있는 동안에는 물가에 새로 놓지 못한다.
 function usable(s,p){
  return !!p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&W.areaContains(s,p)&&W.inside(s,p,W.accessTravel(s))&&
   W.travelSite(s,p)&&!W.inWater(s,p)&&!W.inStream(s,p)&&!W.streamFlooded(s,p);
 }
 // 판돌만은 징검다리를 잇기 위해 물길 위에도 놓는다.
 const fits=(s,type,p)=>usable(s,p)||type==='slab'&&!!p&&W.areaOpen(s,'creek')&&W.inStream(s,p)&&W.areaContains(s,p);
 // 이미 놓인 것이 남아 있어도 되는 자리. 비로 물이 불거나 물길을 고쳐 물에 잠겨도 기록은 그대로다(물이 빠지면 다시 보인다).
 const lies=(s,p)=>!!p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&W.inside(s,p,W.travelBounds(s));
 function forget(s,ids){
  const b=bag(s);
  if(!b?.passed)return;
  b.passed=b.passed.filter(key=>!ids.some(id=>key.split(':')[1].split(',').includes(id)));
  if(!b.passed.length)delete b.passed;
 }
 function add(s,type,point,gift=false){
  const d=MATERIALS[type];
  if(!d)throw Error('자연물을 확인해 주세요.');
  if(!fits(s,type,point))throw Error('열린 숲의 마른 땅을 골라 주세요.');
  const b=state(s);
  if(b.items.length>=LIMIT)throw Error('자연물은 보관함을 포함해 '+LIMIT+'개까지 가질 수 있어요.');
  const p={id:'nat-'+(++b.seq),type,x:point.x,y:point.y};
  if(type==='small-moss')p.plantedAt=s.worldTick;
  if(point.flip)p.flip=true;
  if(gift)p.gift=true;
  b.items.push(p);
  return p;
 }
 // Only newly converted leaves have a lifetime. Player purchases,
 // gifts and older saves have no deadline. Moving a leaf preserves its age.
 function expireMaterials(s){
  const b=bag(s);
  if(!b)return;
  let expired;
  for(const p of b.items)if(p.expiresAt!==undefined&&p.expiresAt<=s.worldTick&&!p.stored)
   (expired??=[]).push(p.id);
  if(!expired)return;
  consume(s,expired);
 }
 function store(s,id){
  const p=onGround(s,id);
  if(!p)throw Error('숲에 놓인 자연물을 확인해 주세요.');
  if(p.expiresAt!==undefined)throw Error('큰 잎은 숲에서 바로 조합해 주세요.');
  p.stored=true;
  forget(s,[id]);
 }
 function move(s,id,point){
  const p=find(s,id);
  if(!p)throw Error('자연물을 찾지 못했어요.');
  if(!fits(s,p.type,point))throw Error('열린 숲의 마른 땅을 골라 주세요.');
  if(!p.stored&&p.x===point.x&&p.y===point.y&&(point.flip===undefined||!!point.flip===!!p.flip))throw Error('바뀐 위치가 없어요.');
  delete p.stored;
  p.x=point.x;p.y=point.y;
  if(point.flip!==undefined)point.flip?p.flip=true:delete p.flip;
  forget(s,[id]);
  return p;
 }
 function consume(s,ids){
  const b=state(s),gone=new Set(ids);
  if(ids.some(id=>!onGround(s,id))||gone.size!==ids.length)throw Error('조합할 자연물을 다시 확인해 주세요.');
  if(s.world.rockMoss)for(const id of gone)delete s.world.rockMoss[id];
  b.items=b.items.filter(p=>!gone.has(p.id));
  forget(s,ids);
 }
 const order=ids=>[...ids].sort((a,b)=>+a.slice(4)-+b.slice(4));
 const keyOf=(recipe,ids,treeId)=>recipe+':'+order(ids).join(',')+(treeId?':'+treeId:'');
 const centre=points=>({x:points.reduce((a,p)=>a+p.x,0)/points.length,y:points.reduce((a,p)=>a+p.y,0)/points.length});
 // 시냇가는 지도 구역이 아니라(그 구간은 남쪽 숲이다) 기존 물가 사물과 같은 둑 거리로 판정한다.
 const inRegions=(s,recipe,point)=>!recipe.regions||recipe.regions.some(r=>r==='creek'?
  W.areaOpen(s,'creek')&&dep('creek-neighbors').nearBank(s,point):r===W.regionAt(s,point));
 // 쓰러진 대는 그 자리에서, 마른 억새 잎더미는 옮긴 자리에서도 한 번만 쓴다.
 // 쓰러진 대와 잎더미는 줄지 않고(거름·죽순도 그대로), 한 자리는 한 번만 쓴다(world.naturals.used).
 function sites(s){
  const out=[],used=new Set(bag(s)?.used??[]);
  if(W.areaOpen(s,'lower')){
   const B=dep('bamboo-grove'),now=B.cycleClock(s);
   for(const q of s.world.bambooCycle?.fallen??[]){
    const id='bamboo-log-'+q.i;
    if(!Number.isFinite(q.x)||used.has(id)||(now-q.at)/B.ROT_SECONDS>=.5)continue;
    out.push({id,type:'bamboo-segment',count:SITE_CREDIT,...B.compostSpot({...q,flip:q.x>1.55})});
   }
  }
  if(W.areaOpen(s,'meadow')){
   const L=dep('litter');
   for(const p of L.piles(s))if(p.kind===L.SILVER.kind&&!used.has(p.id)&&L.silverStage(p).stage===0&&p.O>0)
    out.push({id:p.id,type:'dry-silvergrass-pile',x:p.x,y:p.y});
  }
  return out;
 }
 const siteUsable=(s,id)=>sites(s).some(q=>q.id===id);
 function pruneUsed(s){
  const b=bag(s);
  if(!b?.used)return;
  const B=dep('bamboo-grove'),L=dep('litter');
  const live=new Set([...(s.world.bambooCycle?.fallen??[]).map(q=>'bamboo-log-'+q.i),...L.piles(s).map(p=>p.id)]);
  b.used=b.used.filter(id=>live.has(id));
  if(!b.used.length)delete b.used;
 }
 // 성목: 수종·출처에 상관없이 다 자란 나무. 서 있는 대나무는 나무가 아니다.
 const matureTrees=s=>{const T=dep('trees');return T.active(s).filter(t=>T.stage(t)===2&&W.areaContains(s,t));};
 // origin 곁에 놓인 자연물을 가까운 것부터 고른다. 모자라도 돌려주고, 채워졌는지·거리·현장 재료는 plan이 정한다
 // (제안과 확정이 같은 판정을 쓰도록 후보는 모두 plan을 통과한 것만 낸다).
 function gather(recipe,origin,reach,pool,used,must){
  const picked=[];
  for(const [type,count] of Object.entries(recipe.needs))
   picked.push(...pool.filter(p=>p.type===type&&!used.has(p.id)&&distance(p,origin)<=reach)
    .sort((a,b)=>(b.id===must)-(a.id===must)||distance(a,origin)-distance(b,origin)||+a.id.slice(4)-+b.id.slice(4)).slice(0,count));
  return picked;
 }
 const tryPlan=(s,recipe,ids,treeId)=>{try{return plan(s,recipe,ids,undefined,treeId);}catch{return null;}};
 const acrossStream=(s,list)=>list.length===5&&list.every(p=>W.inStream(s,p))&&
  Math.max(...list.flatMap(a=>list.map(b=>distance(a,b))))>=.06;
 function candidates(s,{only,all=false}={}){
  const pool=placed(s),out=[],passed=new Set(bag(s)?.passed??[]);
  if(!pool.length)return out;
  const trees=matureTrees(s),T=dep('trees');
  const push=(recipe,fit,extra)=>{
   if(all||!passed.has(fit.key))out.push({key:fit.key,recipe:recipe.id,name:recipe.name,ids:order(fit.ids),spot:fit.spot,
    ...(fit.sites.length?{sites:fit.sites}:{}),...extra});
  };
  for(const recipe of Object.values(RECIPES)){
   if(lampLocked(s,recipe)||recipe.regions&&!recipe.regions.some(r=>W.areaOpen(s,r)))continue;
   if(recipe.tree){
    // 자동 제안은 자연물에 가장 가까운 나무 하나, 직접 열었을 때는 닿는 나무를 모두 보여 고르게 한다.
    const found=trees.map(tree=>({tree,fit:tryPlan(s,recipe.id,gather(recipe,tree,TREE_REACH,pool,new Set(),only).map(p=>p.id),tree.id)}))
     .filter(q=>q.fit&&(!only||q.fit.ids.includes(only)))
     .sort((a,b)=>distance(centre(a.fit.ids.map(id=>find(s,id))),a.tree)-distance(centre(b.fit.ids.map(id=>find(s,id))),b.tree));
    for(const {tree,fit} of only?found:found.filter((q,i)=>!found.slice(0,i).some(z=>z.fit.ids.some(id=>q.fit.ids.includes(id)))))
     push(recipe,fit,{treeId:tree.id,treeName:T.name(tree.id)});
    continue;
   }
   // 한 묶음이 거절돼도 그 자연물을 쓴 것으로 치지 않으므로, 바로 곁의 되는 묶음은 다른 기준점에서 그대로 잡힌다.
   const used=new Set();
   for(const anchor of pool){
    if(used.has(anchor.id)||!recipe.needs[anchor.type])continue;
    const picked=gather(recipe,anchor,REACH,pool,used,anchor.id);
    if(!picked.includes(anchor)||only&&!picked.some(p=>p.id===only))continue;
    const fit=tryPlan(s,recipe.id,picked.map(p=>p.id));
    if(!fit)continue;
    for(const p of picked)used.add(p.id);
    push(recipe,fit);
   }
  }
  return out;
 }
 // 사용자가 자연물을 직접 눌렀을 때: '그대로 두기'를 고른 조합도 다시 보여 준다.
 const options=(s,id)=>onGround(s,id)?candidates(s,{only:id,all:true}):[];
 // 확정 직전 재검사. 쓸 자연물(ids)과 나무(treeId)는 화면이 보여 준 그대로여야 하고, 다른 것으로 바꿔 고르지 않는다.
 function plan(s,recipeId,ids,point,treeId){
  const recipe=RECIPES[recipeId];
  if(!recipe)throw Error('조합을 확인해 주세요.');
  if(lampLocked(s,recipe))throw Error('노을이나 밤에 그늘 대숲에서 작은 돌등을 먼저 발견해 주세요.');
  const list=ids.map(id=>onGround(s,id));
  if(!list.length||list.some(p=>!p)||new Set(ids).size!==ids.length)throw Error('조합할 자연물을 다시 확인해 주세요.');
  if(list.some(p=>!recipe.needs[p.type]))throw Error(recipe.name+'에 쓰지 않는 자연물이 섞였어요.');
  let spot,tree=null;
  if(recipe.tree){
   tree=matureTrees(s).find(t=>t.id===treeId);
   if(!tree)throw Error('다 자란 나무 곁에서 지을 수 있어요.');
   spot={x:tree.x,y:tree.y};
   if(list.some(p=>distance(p,tree)>TREE_REACH))throw Error('자연물을 나무 곁으로 모아 주세요.');
  }else{
   if(treeId)throw Error('조합을 확인해 주세요.');
   spot=point?{...point,x:point.x,y:point.y}:centre(list);
   if(list.some(p=>distance(p,spot)>REACH))throw Error('자연물을 조금 더 가까이 모아 주세요.');
  }
  const credit=[],grounds=recipe.tree?[]:sites(s);
  if(recipe.id==='meadow-thatch-shelter'){
   const pile=grounds.filter(q=>q.type==='dry-silvergrass-pile'&&distance(q,spot)<=REACH)
    .sort((a,b)=>distance(a,spot)-distance(b,spot))[0];
   if(!pile)throw Error('바람들판의 마른 억새 잎더미 곁에 통나무 1개와 잔가지 2개를 모아 주세요.');
   credit.push(pile.id);
  }
  for(const [type,count] of Object.entries(recipe.needs)){
   const have=list.filter(p=>p.type===type).length;
   if(have>count)throw Error(recipe.name+'에 쓰지 않는 자연물이 섞였어요.');
   let lack=count-have;
   for(const q of grounds){
    if(lack<=0)break;
    if(q.type!==type||distance(q,spot)>REACH)continue;
    lack-=q.count;credit.push(q.id);
   }
   if(lack>0)throw Error(recipe.name+'에 쓸 자연물이 모자라요.');
  }
  if(recipe.id==='stream-crossing'){
   if(!acrossStream(s,list)||point&&!W.inStream(s,point))throw Error('판돌 다섯 장을 시냇물 위에 이어 놓아 주세요.');
  }else if(!inRegions(s,recipe,spot))throw Error(recipe.name+'은(는) 제 지역에서 지을 수 있어요.');
  return {recipe,ids:[...ids],spot,key:keyOf(recipeId,ids,tree?.id),treeId:tree?.id??null,sites:credit};
 }
 function useSites(s,ids){
  if(!ids.length)return;
  const b=state(s);
  b.used=[...new Set([...(b.used??[]),...ids])];
 }
 function parseKey(key){
  const [recipe,list,treeId]=typeof key==='string'?key.split(':'):[];
  return {recipe,ids:list?list.split(','):[],treeId};
 }
 function pass(s,key){
  const {recipe,ids,treeId}=parseKey(key),r=RECIPES[recipe];
  if(!r||!ids.length||ids.some(id=>!onGround(s,id))||!!treeId!==r.tree||keyOf(recipe,ids,treeId)!==key)throw Error('조합을 확인해 주세요.');
  const b=state(s);
  if(!b.passed?.includes(key))(b.passed??=[]).push(key);
 }
 // 첫 이끼 다섯 포기. 한 번만, 받는 순간 바닥에 놓인다. 이끼 자리가 어느 길로든 생기면 남은 선물 포기는 거둔다
 // (값을 치른 자연물은 그대로 둔다).
 const STARTER_CLUSTER=[[0,0],[-.06,-.017],[.056,-.023],[-.033,.022],[.04,.015]];
 function grantStarter(s,points){
  const b=state(s);
  if(b.starter)return false;
  let spots=points;
  if(!spots){
   const seeds=[{x:.64,y:.52},{x:.75,y:.62},{x:.5,y:.6},{x:.9,y:.7}];
   for(const c of seeds){
    const cluster=STARTER_CLUSTER.map(([dx,dy])=>({x:c.x+dx,y:c.y+dy}));
    if(cluster.every(p=>usable(s,p))){spots=cluster;break;}
   }
  }
  if(!Array.isArray(spots)||spots.length!==STARTER_MOSS||!spots.every(p=>usable(s,p)))throw Error('이끼 다섯 포기를 함께 놓을 수 없어요.');
  b.starter=1;
  for(const p of spots)add(s,'small-moss',p,true);
  return true;
 }
 function settleStarter(s){
  const b=bag(s);
  if(b?.starter!==1)return;
  const gone=b.items.filter(p=>p.gift).map(p=>p.id);
  b.items=b.items.filter(p=>!p.gift);
  forget(s,gone);
  b.starter=2;
 }
 function validate(s){
  const b=s.world?.naturals;
  if(b===undefined)return;
  const owned=W.withOwnedAreas(s),ids=new Set();
  const ok=b&&typeof b==='object'&&Number.isSafeInteger(b.seq)&&b.seq>=0&&Array.isArray(b.items)&&
   // Preserve up to twelve old meadow bundles even if storage was full. New purchases still stop at LIMIT.
   b.items.length<=LIMIT+Math.min(12,b.items.filter(p=>p?.type==='dry-grass').length)&&
   (b.starter===undefined||b.starter===1||b.starter===2)&&b.items.every(p=>{
    const n=typeof p?.id==='string'&&/^nat-[1-9]\d*$/.test(p.id)?+p.id.slice(4):0;
    if(!n||n>b.seq||ids.has(p.id)||!MATERIALS[p.type]||p.stored!==undefined&&p.stored!==true||p.flip!==undefined&&p.flip!==true||
     p.plantedAt!==undefined&&(p.type!=='small-moss'||!Number.isSafeInteger(p.plantedAt)||p.plantedAt<0||p.plantedAt>s.worldTick)||
     p.expiresAt!==undefined&&(p.type!=='broad-leaf'||p.stored||!Number.isSafeInteger(p.expiresAt)||p.expiresAt<0)||
     p.gift!==undefined&&(p.gift!==true||b.starter!==1||p.type!=='small-moss')||!lies(owned,p))return false;
    ids.add(p.id);return true;
   })&&(b.passed===undefined||Array.isArray(b.passed)&&b.passed.length>0&&b.passed.every(key=>{
    const {recipe,ids:use,treeId}=parseKey(key),r=RECIPES[recipe];
    return r&&use.length>0&&use.length<=r.count&&use.every(id=>ids.has(id)&&onGround(s,id))&&!!treeId===r.tree&&
     (!treeId||dep('trees').kind(treeId))&&keyOf(recipe,use,treeId)===key;
   })&&new Set(b.passed).size===b.passed.length)&&
   (b.used===undefined||Array.isArray(b.used)&&b.used.length>0&&b.used.length<=64&&new Set(b.used).size===b.used.length&&
    b.used.every(id=>typeof id==='string'&&/^(bamboo-log-\d+|pile:\d+)$/.test(id)));
  if(!ok)throw Error('자연물 기록을 확인해 주세요.');
 }
 return {lampLocked,MATERIALS,RECIPES,CRAFTED,LIMIT,REACH,TREE_REACH,STARTER_MOSS,SITE_CREDIT,items,placed,find,spec,specOf,appearance,pose,sold,stock,usable,fits,lies,distance,
  add,move,store,consume,expireMaterials,sites,siteUsable,useSites,pruneUsed,matureTrees,candidates,options,plan,pass,keyOf,grantStarter,settleStarter,validate};
});
