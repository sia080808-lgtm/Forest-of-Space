(function(root,factory){
 const api=typeof module==='object'
  ?factory(require('./world'),require('./environment'),require('./spatial'),require('./waterway'),require('./vitals'))
  :factory(root.ForestWorld,root.ForestEnvironment,root.ForestSpace,root.ForestWaterway,root.ForestVitals);
 if(typeof module==='object')module.exports=api;else root.ForestCreekNeighbors=api;
})(globalThis,function(World,Env,Space,Waterway,Vit){
'use strict';

const HABITATS=Object.freeze({
 'creek-moss-log':{
  name:'이끼 통나무',text:'시냇가에서 이끼가 덮인 통나무를 발견했어요.',
  guide:'친구가 곁에서 8초 쉬면 기운이 최대 2 올라요. 맑고 잔잔한 아침에는 물총새도 여기 앉아요.',
  width:73,x:.96,side:-1,pad:.070
 },
 'creek-riffle-stone':{
  name:'여울 바위',text:'얕은 여울에서 물결이 감싸는 납작한 바위를 발견했어요.',
  guide:'가재가 나오면 가까이 있던 친구 둘이 함께 관찰해요. 함께 관찰을 마치면 친밀도가 1 올라요. 같은 두 친구는 하루 한 번 받을 수 있어요.',
  width:60,x:1.91,side:1,pad:.050
 }
});
const PLANTS=Object.freeze({
 'creek-touch-me-not':{
  name:'물봉선',text:'물가에 모여 핀 분홍빛 물봉선을 발견했어요.',
  guide:'늦여름부터 가을까지 시냇물 옆 마른 둑에 작은 분홍 꽃이 모여 피어요.'
 },
 'creek-watermilfoil':{
  name:'물수세미',text:'얕은 시냇물 밑에서 흔들리는 물수세미를 발견했어요.',
  guide:'얼지 않은 시냇물 아래에서 가느다란 잎이 흐름을 따라 흔들려요.'
 }
});
const SPECIES=Object.freeze({
 'creek-kingfisher':{
  name:'물총새',host:'creek-moss-log',width:32,duration:25,
  text:'이끼 통나무에 앉아 시냇물을 내려다보는 물총새를 만났어요.',
  guide:'잔잔한 아침에 통나무에서 물을 살피다가 시냇물로 뛰어들어요. 통나무로 돌아오면 젖은 깃을 손질해요.'
 },
 'creek-crayfish':{
  name:'가재',host:'creek-riffle-stone',width:27,duration:28,
  text:'여울 바위 틈에서 집게를 내미는 가재를 만났어요.',
  guide:'비가 갠 뒤나 해 질 무렵 바위 밑에서 기어 나와요. 뒷걸음으로 틈에 숨어요.'
 },
 'creek-minnow':{
  name:'버들치',width:19,text:'시냇물 아래에서 나란히 헤엄치는 버들치를 만났어요.',
  guide:'잔잔한 낮에 작은 떼가 여울을 돌아다녀요. 친구가 건너면 잠깐 흩어졌다 다시 모여요.'
 },
 'creek-river-snail':{
  name:'다슬기',host:'creek-riffle-stone',width:14,text:'비가 갠 여울 바위에서 천천히 기어가는 다슬기를 만났어요.',
  guide:'비가 그치고 물이 빠지면 바위 위로 천천히 기어 나와요.'
 }
});
const SEAT='creek-bank-seat',SEAT_LIFT=.014,SEAT_SECONDS=12;
const seatArt=()=>{
 const decor=typeof module==='object'?require('./bamboo-decor.js'):globalThis.ForestBambooDecor;
 return decor.spec(decor.SUN_ROCK);
};
const CATALOG=Object.freeze({...HABITATS,...PLANTS,...SPECIES,[SEAT]:{name:'물가 앉음돌',width:52,pad:.028}});
const JOURNAL_SPECIES=Object.freeze([...Object.keys(SPECIES),...Object.keys(PLANTS)]);
const FALL='stream-fall',BALSAM='creek-touch-me-not',MILFOIL='creek-watermilfoil';
const DECOR=Object.freeze({
 'creek-moss-log':{limit:3},
 'creek-riffle-stone':{limit:3},
 [SEAT]:{limit:6},
 [BALSAM]:{limit:12},
 [MILFOIL]:{limit:12}
});
const decors=Object.keys(DECOR);
const typeIds=new Map(decors.flatMap(key=>[[key,key],...Array.from({length:DECOR[key].limit},(_,i)=>[key+'-'+(i+1),key])]));
const kind=id=>typeIds.get(id);
const isSeat=id=>kind(id)===SEAT;
const artKey=id=>isSeat(id)?'meadowStonework':kind(id)??id;
const artFrame=id=>isSeat(id)?seatArt().frame:undefined;
const artPath=id=>isSeat(id)?seatArt().art:'assets/forest/creek-neighbors/'+artKey(id).slice(6)+'.webp';
const records=s=>s.world?.creekDecor??[];
const storedBanks=s=>s.world?.storedCreekBanks??[];
const flipped=(s,id)=>s.world.creekFlips?.[id]===true;
const isPlant=id=>Object.hasOwn(PLANTS,kind(id));
const spacing=(a,b)=>isPlant(a)||isPlant(b)?.112:.23;
const isPurchasedId=id=>{
 const type=kind(id);
 return !!type&&id!==type&&(!HABITATS[type]||!id.endsWith('-1'));
};
const stock=(s,type)=>records(s).filter(o=>kind(o.id)===type).length+Number(Object.hasOwn(HABITATS,type));
function nextId(s,type){
 for(let i=HABITATS[type]?2:1;i<=DECOR[type].limit;i++){
  const id=type+'-'+i;
  if(!records(s).some(o=>o.id===id))return id;
 }
 return null;
}
function caption(id){const type=kind(id);return id===FALL?'작은 폭포':CATALOG[type]?.name;}
const flowerSeason=cal=>!!cal&&(cal.id==='summer'&&cal.day>=2||cal.id==='autumn');
function growth(s,record,cal=Env.calendar(s)){
 const age=Math.max(0,s.worldTick-record.plantedAt);
 const stage=age<600?0:age<1800?1:2;
 return {age,stage,winter:cal.id==='winter',flower:stage===2&&flowerSeason(cal),remaining:stage===0?600-age:stage===1?1800-age:0};
}
function validateDecor(s){
 const list=s.world.creekDecor,flips=s.world.creekFlips,stored=s.world.storedCreekBanks;
 if(stored!==undefined&&(!World.southOpen(s)||!Array.isArray(stored)||
  new Set(stored.map(p=>p?.id)).size!==stored.length||
  stored.some(p=>!p||!Object.hasOwn(HABITATS,p.id)||!Number.isFinite(p.x)||!Number.isFinite(p.y)||
   !World.creekRegionPoint(s,p))))throw Error('보관한 시냇가 둑 사물을 확인해 주세요.');
 if(flips!==undefined&&(!flips||typeof flips!=='object'||Array.isArray(flips)||!World.southOpen(s)||
  Object.entries(flips).some(([id,value])=>value!==true||
   !(id===FALL||Waterway.crossingIds.includes(id)||Object.hasOwn(HABITATS,id)||Array.isArray(list)&&list.some(p=>p?.id===id)))))
  throw Error('시냇가 사물 방향을 확인해 주세요.');
 if(list===undefined)return;
 if(!World.southOpen(s)||!Array.isArray(list)||list.length>28+DECOR[SEAT].limit||new Set(list.map(p=>p?.id)).size!==list.length||
  list.some(p=>!p||!isPurchasedId(p.id)||!Number.isFinite(p.x)||p.x<Waterway.minX||p.x>Waterway.maxX||
   ![-1,1].includes(p.side)||p.stored!==undefined&&typeof p.stored!=='boolean'||p.id.startsWith(BALSAM+'-')&&(!Number.isSafeInteger(p.plantedAt)||p.plantedAt<0||p.plantedAt>s.worldTick)))
  throw Error('시냇가 꾸미기 배치를 확인해 주세요.');
}

function recordSightings(s,sightings,tick,context){
 if(!World.streamPreviewOpen(s))return;
 for(const [id,point] of sightings){
  if(!JOURNAL_SPECIES.includes(id)||!World.creekRegionPoint(s,point))continue;
  World.rememberObservation(s.world.creekObservations??={},id,tick,point,context);
 }
}

function validateJournal(s){
 const journal=s.world.creekObservations;
 if(journal===undefined)return;
 if(!journal||typeof journal!=='object'||Array.isArray(journal)||!World.southOpen(s)||Object.entries(journal).some(([id,row])=>
  !JOURNAL_SPECIES.includes(id)||!World.validObservation(row,s.worldTick,Env,point=>World.creekRegionPoint(s,point))))throw Error('시냇가 관찰 수첩 기록을 확인해 주세요.');
}

const clamp=t=>Math.max(0,Math.min(1,t));
const smooth=t=>{const v=clamp(t);return v*v*(3-2*v);};
const mix=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
const spots=new WeakMap();
const fixedObstacles=s=>Space.obstacles(s).filter(o=>!o.id.startsWith('canopy:'));

function bankSite(ground,g,id,center,normal,side,obstacles){
 const def=HABITATS[kind(id)]??(isSeat(id)?CATALOG[SEAT]:{width:26,pad:.055}),edge=center.r*Space.ASPECT;
 const shift=d=>({x:center.x+normal.x*d,y:center.y+normal.y*d/Space.ASPECT});
 const point=shift(side*(edge+def.pad)),water=shift(side*edge*.42);
 if(World.regionAt(ground,point)!=='south'||World.inStream(ground,point)||!World.inStream(ground,water)||
  !Space.walkable(ground,point,undefined,undefined,obstacles)||
  g.fixtures.some(q=>Space.distance(q,point)<.15))return null;
 return {...point,id,water,depth:point.y,width:def.width,opacity:1,face:1,
  ...(isSeat(id)?{bankX:side*normal.x,bankY:side*normal.y,anchor:[.5,.88],discoverable:false}:{})};
}

function siteAt(ground,g,id,x,side,obstacles){
 const p=creekPoint(g,x);
 if(!p)return null;
 const anchor=Waterway.projection(g.main,p);
 return bankSite(ground,g,id,anchor,anchor.normal,side,obstacles);
}

function sites(s,cached=true){
 const g=World.streamGeometry(s);
 if(!g)return [];
 let cache=cached&&spots.get(g);
 if(cache?.revision===s.layoutRevision&&cache.world===s.deviceId)return cache.sites;
 const pins=s.world.creekBanks??{};
 const ground=World.streamDryState(s),obstacles=fixedObstacles(ground),placed=[];
 const ids=Object.keys(HABITATS).filter(id=>!storedBanks(s).some(p=>p.id===id));
 const fits=point=>point&&!placed.some(q=>Space.distance(q,point)<.23);
 for(const id of ids){
  const pin=pins[id];
  if(!pin)continue;
  const point=siteAt(ground,g,id,pin.x,pin.side,obstacles);
  if(fits(point))placed.push(point);
 }
 for(const id of ids){
  if(placed.some(p=>p.id===id))continue;
  const def=HABITATS[id],pin=pins[id];
  const steps=[0,-.15,.15,-.30,.30];
  const alternatives=pin?steps.slice(1).map(dx=>({x:pin.x+dx,side:pin.side,exact:true})): [];
  for(const {x,side,exact} of [...alternatives,...steps.map(dx=>({x:def.x+dx,side:def.side}))]){
   let point;
   if(exact)point=siteAt(ground,g,id,x,side,obstacles);
   else{
    const center=g.main.find(p=>p.x>=x);
    if(!center)continue;
    const {normal}=Waterway.projection(g.main,center);
    point=bankSite(ground,g,id,center,normal,side,obstacles);
   }
   if(fits(point)){placed.push(point);break;}
  }
 }
 const ordered=ids.map(id=>placed.find(p=>p.id===id)).filter(Boolean);
 for(const record of records(s)){
  if(record.stored||!HABITATS[kind(record.id)]&&!isSeat(record.id))continue;
  const point=siteAt(ground,g,record.id,record.x,record.side,obstacles);
  if(point)ordered.push(point);
 }
 cache={world:s.deviceId,revision:s.layoutRevision,sites:ordered};
 if(cached)spots.set(g,cache);
 return ordered;
}

const plantedMemo=new WeakMap();
function plantAt(s,g,record,obstacles){
 if(kind(record.id)===BALSAM)return siteAt(s,g,record.id,record.x,record.side,obstacles);
 const lane=record.side*.61,point=creekPoint(g,record.x,lane);
 if(!point||!World.inside(s,point,World.bounds(s))||!World.inStream(s,point)||
  g.fixtures.some(q=>Space.distance(q,point)<.13)||Waterway.onStep(g,point))return null;
 return {...point,id:record.id,channelX:record.x,lane,depth:point.y,width:34,face:1,submerged:true};
}
function planted(s,cached=true){
 const g=World.streamGeometry(s);
 if(!g||!records(s).length)return [];
 const memo=cached&&plantedMemo.get(g);
 if(memo?.revision===s.layoutRevision&&memo.world===s.deviceId)return memo.poses;
 const dry=World.streamDryState(s),obstacles=fixedObstacles(dry);
 const poses=records(s).filter(p=>!p.stored&&isPlant(p.id)).map(p=>plantAt(dry,g,p,obstacles)).filter(Boolean);
 if(cached)plantedMemo.set(g,{revision:s.layoutRevision,world:s.deviceId,poses});
 return poses;
}
const fixedSites=(s,cached=true)=>[...sites(s,cached),...planted(s,cached)];
function at(s,id){return fixedSites(s).find(p=>p.id===id);}
function storedSite(s,record){
 if(!record?.stored)return null;
 const g=World.streamGeometry(s),ground=World.streamDryState(s),obstacles=fixedObstacles(ground);
 if(!g)return null;
 return isPlant(record.id)?plantAt(ground,g,record,obstacles):siteAt(ground,g,record.id,record.x,record.side,obstacles);
}

function displaced(s,next){
 if(!World.streamPreviewOpen(next))return null;
 const current=fixedSites(s);
 if(!current.length)return null;
 const proposed=fixedSites(next,false);
 return current.find(p=>{
  const q=proposed.find(t=>t.id===p.id);
  return !q||Space.distance(p,q)>.0005;
 })??null;
}

function curveConflict(s,next){
 const g=World.streamGeometry(next),current=fixedSites(s);
 if(!g||!current.length)return null;
 const dry=World.streamDryState(next),obstacles=fixedObstacles(dry),proposed=fixedSites(dry,false);
 for(const p of current){
  const pin=s.world.creekBanks?.[p.id],q=proposed.find(t=>t.id===p.id);
  if(!q||proposed.some(other=>other!==q&&Space.distance(q,other)<spacing(q.id,other.id)))return p;
  if(pin){
   const exact=siteAt(dry,g,p.id,pin.x,pin.side,obstacles);
   if(!exact||Space.distance(exact,q)>.0005)return p;
  }
 }
 return null;
}

function collisionText(site){
 return caption(site.id)+' 자리를 비워 주세요.';
}

// 현장 조합이 시냇가 전용 조합을 제안할 자리: 기존 물가 사물과 같은 둑 거리(bankPlacement의 마른 둑 기준).
function nearBank(s,point){
 const g=World.streamGeometry(s),a=g&&Waterway.projection(g.main,point);
 return !!a&&a.d<=.28&&a.x>=Waterway.minX&&a.x<=Waterway.maxX;
}
function bankPlacement(s,id,point,stand){
 const g=World.streamGeometry(s),anchor=g&&Waterway.projection(g.main,point),type=kind(id);
 const wet=type===MILFOIL;
 if(isPlant(id)&&(World.streamClosed(s)||wet&&World.streamIce(s)>.48))
  throw Error('물이 불거나 얼면 시냇가에 심을 수 없어요.');
 if(!anchor||anchor.d>(wet?.12:.28)||anchor.x<Waterway.minX||anchor.x>Waterway.maxX||
  isPlant(id)&&wet!==World.inStream(s,point))
  throw Error(wet?'시냇가의 얕은 물을 골라 주세요.':'시냇물 가까운 마른 둑을 골라 주세요.');
 const side=(point.x-anchor.x)*anchor.normal.x+(point.y-anchor.y)*Space.ASPECT*anchor.normal.y<0?-1:1;
 const pin={x:anchor.x,side},ground=World.streamDryState(s),obstacles=fixedObstacles(ground);
 const pose=isPlant(id)?plantAt(ground,g,{...pin,id},obstacles):siteAt(ground,g,id,pin.x,pin.side,obstacles);
 // Wild pairs can already be closer than newly planted roots. Snapping to
 // the bank may preserve that spacing but must not collapse two into one.
 const crowded=p=>{
  if(p.id===id)return false;
  const limit=spacing(p.id,id);
  const min=stand&&p.source?Math.min(limit,Space.distance(p.source,stand.source)):limit;
  return Space.distance(p,pose)+1e-9<min;
 };
 if(!pose||(stand?.neighbors??fixedSites(s)).some(crowded))
  throw Error(wet?'징검다리와 다른 식물에서 조금 떨어뜨려 주세요.':'다른 사물과 겹치지 않는 마른 둑을 골라 주세요.');
 return {pin,pose};
}

function visitStart(s,id,def){
 const now=s.worldTick,day=Env.dayTime(s),base=now-day,seen=s.discoveries[def.host];
 const first=seen?.tick+2;
 const bird=id==='creek-kingfisher';
 const firstHours=bird?day<Env.TIME_START.noon:day<Env.TIME_START.noon||
  day>=Env.TIME_START.dusk&&day<Env.TIME_START.night||now>=s.weather.lastRainEnd&&now-s.weather.lastRainEnd<90;
 const starts=bird?[base+54,base+129]:[base+139,base+553,s.weather.lastRainEnd+35];
 if(firstHours&&Number.isFinite(first))starts.push(first);
 return starts.find(at=>now>=at&&now<at+def.duration);
}

function perched(site){
 return {x:site.x,y:site.y-.012,lift:6,depth:site.y+.001};
}

const BIRD_RETURN=13.2,BIRD_PREEN_START=13.55,BIRD_PREEN_END=17.1;
const BIRD_SPLASH=11.34,BIRD_WAKE_END=16.9;
function preenDip(time){
 const dip=(start,contact,end)=>smooth((time-start)/(contact-start))*smooth((end-time)/(end-contact));
 return .82*dip(.12,.48,1.00)+dip(1.08,1.52,2.04)+.73*dip(2.18,2.53,3.15);
}
function bird(site,age,still){
 const home=perched(site),direction=site.water.x>=home.x?1:-1;
 if(still)return {...home,face:direction,opacity:1};
 const opacity=clamp(Math.min(age,25-age)/1.15),water=site.water;
 const ring=age>=BIRD_SPLASH&&age<BIRD_WAKE_END?age-BIRD_SPLASH:undefined;
 if(age>BIRD_RETURN&&age<BIRD_PREEN_END){
  const preen=age>=BIRD_PREEN_START;
  const landing=smooth((age-BIRD_RETURN)/(BIRD_PREEN_START-BIRD_RETURN));
  return {...home,face:direction,opacity,lift:home.lift,water,ring,settle:Math.sin(landing*Math.PI)*.08,
   ...(preen?{preen:true,dip:preenDip(age-BIRD_PREEN_START)}:{})};
 }
 if(age<10.6||age>BIRD_RETURN)return {...home,face:direction,opacity,lift:home.lift+Math.sin(age*3)*.5};
 const down=age<11.45,diving=down?smooth((age-10.6)/.85):1-smooth((age-11.72)/1.48);
 const p=mix(home,water,diving);
 return {...p,depth:p.y+.002,lift:(1-diving)*(home.lift+Math.sin(diving*Math.PI)*9),
  face:down?direction:-direction,angle:(down?.48:-.58)*diving,
  opacity:opacity*(1-.64*smooth((diving-.85)/.15)),
  ring,water};
}

function crayfish(site,age,still){
 const mouth=mix(site,site.water,.30),shallows=mix(site,site.water,.86);
 const exposed=smooth((age-1)/7)*(1-smooth((age-19)/8));
 const reach=still?.60:exposed;
 const p=mix(mouth,shallows,reach);
 const opacity=still?1:clamp(Math.min(age,28-age)/1.3);
 return {...p,face:shallows.x>=mouth.x?1:-1,depth:p.y+.002,opacity,lift:0,
  angle:still?0:Math.sin(age*7)*.045,wet:reach>.57,discoverable:reach>=.50,exposed:exposed>=.50};
}

// Both the decorative banks and the fish sample the same centerline as the playable crossing.
function creekPoint(g,x,lane=0){
 const i=g.main.findIndex(q=>q.x>=x);
 if(i<=0)return null;
 const a=g.main[i-1],b=g.main[i],t=(x-a.x)/(b.x-a.x);
 const dy=(b.y-a.y)*Space.ASPECT,dx=b.x-a.x,angle=Math.atan2(dy,dx);
 const edge=(a.r+(b.r-a.r)*t)*Space.ASPECT;
 return {x:x-Math.sin(angle)*lane*edge,y:a.y+(b.y-a.y)*t+Math.cos(angle)*lane*edge/Space.ASPECT,angle};
}

const floraCache=new WeakMap();
function floraSites(s,g,places){
 const cached=floraCache.get(g);
 if(cached?.revision===s.layoutRevision&&cached.world===s.deviceId)return cached.poses;
 const dry=World.streamDryState(s),obstacles=Space.obstacles(dry),poses=[];
 for(const [count,x] of [.57,1.29,2.19,2.43].entries()){
  const side=count%2===0?-1:1;
  const bank=creekPoint(g,x,1.7*side);
  if(!bank||World.regionAt(s,bank)!=='south'||World.inStream(s,bank)||
   !Space.walkable(dry,bank,undefined,undefined,obstacles)||
   places.some(q=>Space.distance(q,bank)<.13)||g.fixtures.some(q=>Space.distance(q,bank)<.14))continue;
  for(const [i,offset] of [-.035,.026].entries()){
   const p=creekPoint(g,x+offset,(1.68+i*.17)*side);
   if(!p||World.inStream(s,p)||!Space.walkable(dry,p,undefined,undefined,obstacles))continue;
   if(!s.world.wildPlants?.creek?.['flower-'+count+'-'+i])
    poses.push({...p,root:'flower-'+count+'-'+i,id:'creek-touch-me-not',side,width:i?23:27,face:i?-1:1,seed:count+i*.45,depth:p.y});
  }
 }
 for(const [i,x] of [.78,1.21,1.75,2.24].entries()){
  const lane=i%2?.34:-.35,p=creekPoint(g,x,lane);
  if(p&&World.inStream(s,p)&&!g.fixtures.some(q=>Space.distance(q,p)<.12))
   if(!s.world.wildPlants?.creek?.['waterleaf-'+i])
    poses.push({...p,root:'waterleaf-'+i,id:'creek-watermilfoil',channelX:x,lane,width:i%2?31:36,seed:i+.25,face:1,depth:p.y,submerged:true});
 }
 floraCache.set(g,{revision:s.layoutRevision,world:s.deviceId,poses});
 return poses;
}

function plantPose(s,p,record,now,still,cal){
 const phase=record&&kind(p.id)===BALSAM?growth(s,record,cal):null;
 const sway=still?0:Math.sin(now*(p.submerged?1.5:1.12)+(p.seed??p.x)*3)*(p.submerged?.095:.045);
 const angle=p.submerged?p.angle+.19+sway:sway-.08*p.face;
 return {...p,angle,phase,opacity:p.submerged?.76:.92,anchor:p.submerged?[.14,.82]:[.49,.97]};
}
function placementPose(s,p,record){
 const pose=record&&isPlant(p.id)?plantPose(s,p,record,s.worldTick,true):p;
 return {...pose,opacity:1};
}
function vegetation(s,g,places,cal,now,still){
 const ice=World.streamIce(s);
 const flowers=flowerSeason(cal);
 return [...floraSites(s,g,places),...planted(s)].flatMap(p=>{
  const record=records(s).find(q=>q.id===p.id);
  if(p.submerged?(ice>.48||!cal||cal.id==='winter'):(!record&&!flowers||World.streamFlooded(s,p)))return [];
  return [plantPose(s,p,record,now,still,cal)];
 });
}

function crossingActivity(s,g,crossing,fraction){
 const path={crossings:[crossing]};
 let force=0;
 for(const p of s.individuals){
  const motion=p.motion;
  if(!p.active||p.mounted||motion?.tick!==s.worldTick||motion.distance<=0||
   Space.distance(p,crossing)>.25||!motion.path?.some(q=>Waterway.onStep(path,q)&&Waterway.contains(g,q)))continue;
  const pos=mix(motion.path[0],p,clamp(fraction/(motion.duration||1)));
  force=Math.max(force,smooth(1-Space.distance(pos,crossing)/.20));
 }
 return force;
}

function schoolStir(s,g,crossing,now,fraction,visual){
 if(!crossing)return 0;
 const target=crossingActivity(s,g,crossing,fraction);
 if(!visual)return target;
 if(visual.geometry!==g){visual.geometry=g;visual.schools=new Map();}
 const last=visual.schools.get(crossing.id);
 const dt=last&&now>=last.now&&now-last.now<2?Math.min(.12,now-last.now):0;
 const before=dt?last.force:last?.now===now?last.force:0;
 const force=before+(target-before)*(1-Math.exp(-dt*(target>before?7:2.6)));
 visual.schools.set(crossing.id,{now,force});
 return force;
}

function minnows(s,g,now,fraction,still,visual,plants){
 const schools=g.crossings.length?g.crossings:[null];
 return schools.flatMap((bridge,index)=>{
  const before=bridge&&!still?visual?.schools?.get(bridge.id):null;
  const center=bridge?.x??1.46,stir=still?0:schoolStir(s,g,bridge,now,fraction,visual);
  // 흩어졌다 돌아올 때도 가는 쪽을 보게, 직전 장의 흩어짐 세기와 견줘 실제 속도를 잰다.
  const past=before&&now>before.now&&now-before.now<.5?before:{now:now-.25,force:stir};
  const faces=visual?(visual.minnowFaces??=new Map()):null;
  const near=p=>p.submerged&&Math.abs(p.channelX-center)<.45;
  const cover=plants.find(p=>p.id!==MILFOIL&&near(p))??plants.find(near);
  const cycle=(now+index*3)%22;
  const shelter=cover&&(still?.60:smooth((cycle-3)/3)*(1-smooth((cycle-11)/3)))*(1-Math.min(1,stir*2));
  return [-1,0,1].flatMap((slot,i)=>{
   const phase=now*(.79+i*.02)+i*.37+index;
   const drift=still?0:.065*Math.sin(phase);
   // 실제로 물길을 따라 나아가는 쪽을 본다(수초로 들고 날 때 꼬리 쪽으로 헤엄치지 않게).
   const along=(time,push)=>{
    const ph=time*(.79+i*.02)+i*.37+index,x0=center+slot*(.067+.12*push)-.08+.065*Math.sin(ph)+.07*push;
    if(!cover)return x0;
    const c=(time+index*3)%22,hide=smooth((c-3)/3)*(1-smooth((c-11)/3))*(1-Math.min(1,push*2));
    return x0+(cover.channelX+slot*.032-x0)*hide;
   };
   const key=(bridge?.id??'-')+':'+i,speed=still?0:(along(now,stir)-along(past.now,past.force))/(now-past.now);
   const direction=still?1:Math.abs(speed)>.006?Math.sign(speed):faces?.get(key)??(Math.cos(phase)>=0?1:-1);
   faces?.set(key,direction);
   const x=center+slot*(.067+.12*stir)-.08+drift+.07*stir;
   const lane=(i-1)*(.24+.21*stir)+(still?0:.09*Math.sin(phase+i));
   const point=shelter?creekPoint(g,x+(cover.channelX+slot*.032-x)*shelter,lane+(cover.lane-lane)*shelter):creekPoint(g,x,lane);
   if(!point||World.regionAt(s,point)!=='south'||!World.inStream(s,point))return [];
   const face=direction;
   const length=SPECIES['creek-minnow'].width;
   return [{...point,id:'creek-minnow',width:length-i,face,submerged:true,opacity:.72+(i===0?.06:0)-(shelter||0)*.31,
    depth:point.y,angle:(point.angle+(still?0:.08*Math.sin(phase*3)))*face,anchor:[.5,.52]}];
  });
 });
}

function snail(s,site,now,still){
 const age=s.worldTick-s.weather.lastRainEnd;
 if(!site||age<14||age>135||World.streamWater(s).rise>.30||['rain','snow'].includes(s.weather.kind))return null;
 const pace=still?.42:smooth((now-s.weather.lastRainEnd-14)/121);
 const p=mix(site,site.water,.065+.21*pace);
 return {...p,id:'creek-river-snail',depth:site.y+.004,face:site.water.x>=site.x?1:-1,angle:-.10,
  width:SPECIES['creek-river-snail'].width,opacity:.9,anchor:[.5,.83]};
}

function wildlifeWeather(s,cal){
 return cal&&cal.id!=='winter'&&!World.streamClosed(s)&&World.streamIce(s)<=.25&&
  !s.environment.storm&&s.weather.wind<38&&Env.precipitation(s,'rain')<=.09;
}

function hostFor(s,places,type,at){
 const eligible=places.filter(p=>kind(p.id)===type&&!World.streamFlooded(s,p));
  if(!eligible.length||!Number.isFinite(at))return null;
 const day=Math.floor(at/Env.DAY_SECONDS),visit=Math.floor((at-day*Env.DAY_SECONDS)/7);
 const n=eligible.length;
 return eligible[((day+visit)%n+n)%n];
}
function riversideVisits(s,places,fraction){
 const now=s.worldTick+fraction,still=s.settings.reducedMotion;
 return ['creek-kingfisher','creek-crayfish'].flatMap(id=>{
  const def=SPECIES[id],at=visitStart(s,id,def);
  const site=at===undefined?null:hostFor(s,places,def.host,at);
  if(at===undefined||!site)return [];
  const age=now-at,pose=id==='creek-kingfisher'?bird(site,age,still):crayfish(site,age,still);
  return [{...pose,id,width:def.width,episode:at,age}];
 });
}

function observations(s,cal,fraction=0,poses){
 if(!World.streamPreviewOpen(s)||s.mode!=='game'||!wildlifeWeather(s,cal))return [];
 const visits=poses??riversideVisits(s,sites(s),fraction);
 return visits.flatMap(p=>{
  if(p.id!=='creek-kingfisher'||p.opacity<.35)return [];
  if(s.settings.reducedMotion)return [{kind:'creek-kingfisher-perch',episode:p.episode,point:{x:p.x,y:p.y}}];
  const point={x:p.x,y:p.y};
  if(p.preen)return [{kind:'creek-kingfisher-preen',episode:p.episode,point}];
  if(p.age<10.6||p.age>BIRD_RETURN)return [];
  return [{kind:'creek-kingfisher-dive',episode:p.episode,point,water:p.water}];
 });
}

function frame(s,cal,fraction=0,visual){
 const g=s.mode==='game'&&World.streamGeometry(s);
 if(!g)return {sites:[],flora:[],neighbors:[]};
 const places=sites(s),flora=vegetation(s,g,places,cal,s.worldTick+fraction,s.settings.reducedMotion);
 if(!wildlifeWeather(s,cal))return {sites:places,flora,neighbors:[]};
 const now=s.worldTick+fraction,still=s.settings.reducedMotion,neighbors=riversideVisits(s,places,fraction);
 if(Env.dayTime(s)<Env.TIME_START.dusk)neighbors.push(...minnows(s,g,now,fraction,still,visual,flora));
 const riverSnail=snail(s,hostFor(s,places,SPECIES['creek-river-snail'].host,s.weather.lastRainEnd||0),now,still);
 if(riverSnail)neighbors.push(riverSnail);
 return {sites:places,flora,neighbors};
}

function strollSafe(s,p,id){
 return World.streamPreviewOpen(s)&&!World.streamClosed(s)&&World.streamIce(s)<(id===FALL?.25:.98)&&
  (id!==FALL||World.streamWater(s).rise<.50)&&s.weather.wind<35&&
  !s.environment.storm&&Env.precipitation(s,'rain')+Env.precipitation(s,'snow')<=.08&&!Vit.sleepTime(s,p);
}

function strollSite(s,id){
 if(id===FALL)return waterfallBanks(s)[0];
 return at(s,id);
}
function waterfallBanks(s){
 const g=World.streamGeometry(s),fall=g?.fixtures.find(p=>p.id===FALL);
 if(!fall)return [];
 const anchor=Waterway.projection(g.main,fall);
 return [-1,1].map(side=>{
  const d=side*(anchor.r*Space.ASPECT+.069);
  return {x:fall.x+anchor.normal.x*d,y:fall.y+anchor.normal.y*d/Space.ASPECT,id:FALL,water:fall};
 });
}
function strollDestination(s,p,regional=false){
 const favoriteSite=regional?favorite(s,p)?.id:null;
 const flowers=planted(s).filter(q=>kind(q.id)===BALSAM&&
  growth(s,records(s).find(r=>r.id===q.id)).flower&&!World.streamFlooded(s,q));
 const falls=strollSafe(s,p,FALL)?waterfallBanks(s):[];
 const nearby=[...sites(s).filter(q=>!isSeat(q.id)),...flowers,...falls].filter(q=>Space.distance(p,q)>=.16&&Space.distance(p,q)<=1.15)
  .sort((a,b)=>Number(b.id===favoriteSite)-Number(a.id===favoriteSite)||Space.distance(p,a)-Space.distance(p,b));
 let checks=0;
 for(const site of nearby){
  const dx=site.x-site.water.x,dy=site.y-site.water.y,d=Space.distance(site,site.water);
  for(const side of [1,-1]){
   const spot={x:site.x+(dx+dy*1.6*side*.65)*.066/d,y:site.y+(dy-dx/1.6*side*.65)*.066/d};
   if(regional&&spot.y<World.SOUTH_STREAM.y||
    World.streamFlooded(s,spot)||!Space.walkable(s,spot,p.id)||
    s.individuals.some(other=>other!==p&&other.active&&!other.mounted&&
     (Space.distance(other,spot)<.078||other.stroll?.creek===site.id&&Space.distance(other.stroll,spot)<.078)))continue;
   if(regional&&checks++>=2)return null;
   if(Space.route(s,p,spot,p.id))return {...spot,creek:site.id,layout:s.layoutRevision};
  }
 }
 return null;
}

function seatWet(s,site){
 const waterline=World.streamWaterline(s),pad=.020;
 return !!waterline&&Waterway.contains(waterline,{x:site.x-site.bankX*pad,y:site.y-site.bankY*pad/Space.ASPECT});
}
function willowShade(s,point){
 const Trees=typeof module==='object'?require('./trees.js'):globalThis.ForestTrees;
 return Trees.active(s).some(tree=>Trees.kind(tree.id)==='willow'&&Trees.inside(Trees.canopy(tree),point)&&
  Trees.protection(s,tree).shade>=.08);
}
function seatFree(s,p,site){
 return !s.individuals.some(other=>other!==p&&other.active&&!other.mounted&&
  (site.id&&other.stroll?.creek===site.id&&other.stroll.layout===s.layoutRevision||
   Space.distance(other,site)<.4*(Space.diameter(other)+Space.diameter(p))));
}
function seatDestination(s,p,shadeOnly=false){
 if(!World.creekRegionPoint(s,p)||p.y<World.SOUTH_STREAM.y-.18||!strollSafe(s,p)||
    s.worldTick<(p.creekSeatAfter??0)||!records(s).some(q=>!q.stored&&isSeat(q.id)))return null;
 const g=World.streamGeometry(s),origin=Waterway.projection(g.main,p);
 if(origin.d>.74)return null;
 const bankSide=(q,a=Waterway.projection(g.main,q))=>Math.sign((q.x-a.x)*a.normal.x+(q.y-a.y)*a.normal.y*Space.ASPECT);
 const side=bankSide(p,origin);
 const hot=shadeOnly||Vit.temperature(s,p).value>=Vit.tempBand(p).hi;
 const options=sites(s).filter(q=>isSeat(q.id)).map(q=>({q,gap:Space.distance(p,q)}))
  .filter(({q,gap})=>gap>.08&&gap<.72&&side===bankSide(q)&&!seatWet(s,q)&&seatFree(s,p,q))
  .map(({q,gap})=>({q,gap,shade:hot&&willowShade(s,q)}))
  .filter(q=>!shadeOnly||q.shade).sort((a,b)=>Number(b.shade)-Number(a.shade)||a.gap-b.gap);
 const result=options.slice(0,4).find(({q})=>Space.canStepDirectly(s,p,q));
 return result?{x:result.q.x,y:result.q.y,creek:result.q.id,layout:s.layoutRevision}:null;
}
function higherBank(s,p,site){
 const waterline=World.streamWaterline(s),dry=World.streamDryState(s);
 if(!waterline)return null;
 for(const d of [.14,.21,.28])for(const side of [0,-.08,.08]){
  const point={x:site.x+site.bankX*d-site.bankY*side,
   y:site.y+(site.bankY*d+site.bankX*side)/Space.ASPECT};
  if(World.creekRegionPoint(s,point)&&!Waterway.contains(waterline,point)&&
   Space.walkable(s,point,p.id)&&Space.segment(dry,p,point,p.id)&&seatFree(s,p,point))return point;
 }
 return null;
}
function kingfisherGlance(p,poses){
 const bird=poses?.find(q=>q.id==='creek-kingfisher'&&q.age>=10.6&&q.age<=BIRD_RETURN&&q.opacity>.36&&q.water);
 if(!bird||Space.distance(p,bird)>.62)return null;
 const turn=Math.sign(bird.x-p.x),amount=.72*smooth((bird.age-10.6)/.35)*smooth((BIRD_RETURN-bird.age)/.45);
 return turn&&amount>0?{side:turn,amount}:null;
}

function watchTarget(s){
 if(s.mode!=='game'||!wildlifeWeather(s,Env.calendar(s)))return null;
 const def=SPECIES['creek-crayfish'],at=visitStart(s,'creek-crayfish',def);
 const stone=at===undefined?null:hostFor(s,sites(s),def.host,at);
 if(!stone)return null;
 const pose=crayfish(stone,s.worldTick-at,s.settings.reducedMotion);
 return pose.exposed?{stone,crayfish:pose}:null;
}

const LOG_REST=Object.freeze({seconds:8,points:2,interval:180,start:68,limit:80,reach:.125});

function rest(s,p){
 if(!World.streamPreviewOpen(s)||p.y<1.8||p.action!=='wander'||p.objectTask||p.shelterRequest||
  p.shelter?.phase!=='outside'||p.guideTo||p.skill||p.skillHold||p.warmVisit||p.carriedLeaf||p.wetRecovery||
  p.leafRecovery||p.braceHere||p.sleepHere||p.restSelf||p.wetSlow||p.stroll?.firstSouth||
  p.stroll?.perch||p.stroll?.shelf||p.stroll?.board||p.stroll?.lake||p.stroll?.puddle||p.stroll?.ice||
  p.stroll?.heat||isSeat(p.stroll?.creek)||World.streamClosed(s)||s.environment.storm||s.weather.wind>=35||
  Env.precipitation(s,'rain')+Env.precipitation(s,'snow')>.08||Vit.sleepTime(s,p))return null;
 const before=p.creekRest,ongoing=before?.last===s.worldTick-1&&before.left>0;
 if(p.energy<40||p.energy>=(ongoing?LOG_REST.limit:LOG_REST.start)||
  !ongoing&&before?.after>s.worldTick)return null;
 const band=Vit.band(p);
 if(p.B<band.warnLo||p.nutrition<Vit.band(p,'n').warnLo)return null;
 const log=sites(s).filter(site=>kind(site.id)==='creek-moss-log')
  .sort((a,b)=>Space.distance(p,a)-Space.distance(p,b))[0];
 if(!log||World.inStream(s,p)||Space.distance(p,log)>LOG_REST.reach||
  !Space.canStepDirectly(s,p,log)||s.individuals.some(q=>q!==p&&q.active&&q.creekRest?.left>0&&
   q.creekRest.last>=s.worldTick-1))return null;
 const gain=Math.min(LOG_REST.points/LOG_REST.seconds,(LOG_REST.limit-p.energy)*band.max/100);
 Vit.energyPts(p,gain);
 p.creekRest={last:s.worldTick,left:ongoing?before.left-1:LOG_REST.seconds-1,
  after:ongoing?before.after:s.worldTick+LOG_REST.interval};
 if(p.creekRest.left===0)rememberRest(s,p,log.id);
 if(p.stroll){
  if(p.stroll.arrivedAt!=null)p.stroll.arrivedAt++;
  else p.stroll.deadline++;
 }
 return {kind:'rest',distance:0,quietSeat:true,creekLog:true,creekLogId:log.id};
}

const FAVORITE_VISITS=2,PAIR_MIN=3,PAIR_DURATION=5,PAIR_COOLDOWN=120;
function favoriteId(s,id){
 return World.southOpen(s)&&(id===FALL||Object.hasOwn(HABITATS,id)||
  Object.hasOwn(HABITATS,kind(id))&&records(s).some(r=>r.id===id));
}
function rememberRest(s,p,id){
 if(!favoriteId(s,id))return;
 const list=p.creekFavorites??=[],row=list.find(r=>r.id===id);
 if(row){row.visits=Math.min(999,row.visits+1);row.tick=s.worldTick;}
 else list.push({id,visits:1,tick:s.worldTick});
}
function favorite(s,p){
 const list=(p?.creekFavorites??[]).filter(r=>r.visits>=FAVORITE_VISITS)
  .sort((a,b)=>b.visits-a.visits||b.tick-a.tick||a.id.localeCompare(b.id));
 for(const row of list){
  const spot=row.id===FALL?waterfallBanks(s).sort((a,b)=>Space.distance(a,p)-Space.distance(b,p))[0]:sites(s).find(q=>q.id===row.id);
  if(spot)return {id:row.id,label:caption(row.id),point:{x:spot.x,y:spot.y}};
 }
 return null;
}
function captureMeetings(s,held,remember){
 if(!World.streamPreviewOpen(s))return;
 const byPlace=new Map();
 for(const p of s.individuals){
  const m=p.motion,t=p.stroll;
  if(!p.active||p.id===held||p.mounted||m?.tick!==s.worldTick||m.distance!==0||
   p.shelter?.phase!=='outside'||p.objectTask||p.shelterRequest)continue;
  const log=m.creekLogId;
  const id=log??m.creekRestSpot;
  const age=log?LOG_REST.seconds-1-p.creekRest.left:s.worldTick-t?.arrivedAt;
  if(!id||age<PAIR_MIN||!strollSafe(s,p,id)||favorite(s,p)?.id!==id||World.streamFlooded(s,p))continue;
  const nearby=byPlace.get(id)??[],saved=s.placeMemories?.[id];
  const cooling=saved&&s.worldTick-saved.tick<PAIR_COOLDOWN;
  if(cooling&&(s.worldTick-saved.tick>=PAIR_DURATION||!saved.people.some(q=>q.id===p.id)))continue;
  const first=nearby.find(q=>Space.distance(p,q)<=.24&&Space.segment(s,p,q,p.id));
  if(!first){nearby.push(p);byPlace.set(id,nearby);continue;}
  if(!cooling)remember(id,first,p);
  p.motion.creekTogether=first.motion.creekTogether=id;
  byPlace.delete(id);
 }
}
function validateRest(s,p){
 const favorites=p.creekFavorites;
 if(favorites!==undefined&&(!Array.isArray(favorites)||favorites.length>7||
  new Set(favorites.map(row=>row?.id)).size!==favorites.length||
  favorites.some(row=>!row||!favoriteId(s,row.id)||!Number.isSafeInteger(row.visits)||
   row.visits<1||row.visits>999||!Number.isSafeInteger(row.tick)||row.tick<0||row.tick>s.worldTick)))
  throw Error('시냇가 단골 자리 기록을 확인해 주세요.');
 const r=p.creekRest;
 if(r===undefined)return;
 if(!r||!Number.isSafeInteger(r.last)||r.last<0||r.last>s.worldTick||!Number.isSafeInteger(r.left)||
  r.left<0||r.left>=LOG_REST.seconds||!Number.isSafeInteger(r.after)||r.after<r.last||
  r.after>r.last+LOG_REST.interval)throw Error('시냇가 쉼 기록을 확인해 주세요.');
}

// Keep the dormant plant at its planted foot. All three stages fit the
// existing non-flowering pick bounds. Each stage shares one small drawing.
const dryBalsam=[];
function winterStalk(g,stage){
 const line=(x,y,cx,cy,u,v,width,color)=>{
  g.lineWidth=width;g.strokeStyle=color;
  g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(cx,cy,u,v);g.stroke();
 };
 const husk=(x,y,dx,dy)=>{
  g.beginPath();g.moveTo(x,y);
  g.quadraticCurveTo(x+dx*.5-1.7,y+dy*.32,x+dx,y+dy);
  g.quadraticCurveTo(x+dx*.5+1.1,y+dy*.5,x,y);
  g.fillStyle='#97714fc4';g.fill();
  line(x,y,x+dx*.48-.6,y+dy*.48,x+dx,y+dy,.27,'#efd7ac');
 };
 g.lineCap='round';
 const umber='#795c42da',straw='#bc945fda';
 line(0,0,-1,-4,-.5,-7,.82,umber);
 line(.1,-.3,-.7,-3.6,-.38,-6.7,.32,'#e1c396');
 line(-.6,-3,-3,-5,-4.7,-4.3,.56,straw);
 husk(-4.7,-4.3,-1.6,2.8);
 line(-.3,-1,2.4,-4,4.2,-3,.52,umber);
 husk(4.2,-3,2.1,2.3);
 if(stage===0)return;
 line(-.5,-6.8,.8,-10,-.35,-12.8,.65,umber);
 line(-.4,-7,2.3,-8.4,4,-8,.54,straw);
 husk(4,-8,1.6,3.5);
 line(-.5,-5.5,-3.3,-9,-5.6,-8.1,.48,umber);
 husk(-5.6,-8.1,-1.8,3.1);
 if(stage===1)return;
 line(-.1,-10.9,-2.4,-14,-4.6,-12.6,.48,straw);
 husk(-4.6,-12.6,-.5,2.7);
 line(-.35,-12.8,.3,-15.2,2.1,-14.6,.46,umber);
 husk(2.1,-14.6,.65,2.9);
 line(.1,-9.5,3.6,-12.6,5.1,-11.3,.43,umber);
 husk(5.1,-11.3,1.8,2.3);
}
function winterBalsamTile(stage){
 if(!globalThis.ForestEffects?.canvas)return null;
 if(!dryBalsam[stage]){
  const tile=ForestEffects.canvas(120,108),g=tile.getContext('2d');
  g.setTransform(6,0,0,6,60,96);winterStalk(g,stage);
  dryBalsam[stage]=tile;
 }
 return dryBalsam[stage];
}
function paintWinterBalsam(c,p,w,h){
 const stage=p.phase.stage;
 c.save();c.globalAlpha*=p.opacity;c.translate(p.x*w,p.y*h);
 c.fillStyle='#79604c33';c.beginPath();c.ellipse(0,0,3.8,.78,0,0,Math.PI*2);c.fill();
 if(p.flip)c.scale(-1,1);
 c.rotate((p.angle||0)*.45);
 const size=[.74,.85,1][stage];
 c.scale(size,size);
 const tile=winterBalsamTile(stage);
 if(tile)c.drawImage(tile,-10,-16,20,18);
 else winterStalk(c,stage);
 c.restore();
}
function paintYoung(c,p,w,h){
 const stage=p.phase.stage;
 c.save();c.globalAlpha*=p.opacity;c.translate(p.x*w,p.y*h);if(p.flip)c.scale(-1,1);c.rotate(p.angle||0);
 c.lineWidth=.85;c.lineCap='round';c.strokeStyle='#606e48';
 const stems=stage===0?[-3,2]:stage===1?[-6,-3,1,5]:[-8,-5,-2,1,4,7],scale=[.66,1,1.18][stage];
 for(const [i,tip] of stems.entries()){
  const y=(-7-i%2*4)*scale,x=tip*scale;
  c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(x*.4,y*.55,x,y);c.stroke();
  c.fillStyle=i%2?'#6d8156':'#829369';
  c.beginPath();c.ellipse(x,y,3.3*scale,1.45*scale,tip<0?.5:-.5,0,Math.PI*2);c.fill();
 }
 c.restore();
}
function spriteBounds(p,asset){
 const frame=artFrame(p.id),height=p.width*(frame?.[3]??asset.height)/(frame?.[2]??asset.width),[ax,ay]=p.anchor??[.5,.78];
 return [-p.width*ax,-height*ay,p.width,height];
}
function placeSprite(c,p,w,h){
 c.translate(p.x*w,p.y*h-(p.lift||0));
 c.scale(p.flip?-p.face:p.face,1);
 if(p.angle)c.rotate(p.angle);
}
function paintPreening(c,asset,bounds,dip,settle){
 const [x,y,w,h]=bounds;
 const depth=dip*.86+settle;
 const rows=12;
 // Move the head toward the wing while leaving the tail and feet on the log.
 const bend=t=>Math.max(0,1-t/.78)**1.25;
 const localY=t=>y+h*(t+depth*.24*bend(t));
 for(let i=0;i<rows;i++){
  const top=Math.floor(i*asset.height/rows),bottom=Math.floor((i+1)*asset.height/rows);
  const a=top/asset.height,b=bottom/asset.height,mid=(a+b)*.5;
  const left=x-depth*w*.22*bend(mid);
  c.drawImage(asset,0,top,asset.width,bottom-top,left,localY(a),w,localY(b)-localY(a)+.18);
 }
}
// tuckArt: 다슬기가 껍데기로 들어가는 여덟 칸.
function paint(c,p,w,h,asset,tuckArt){
 if(!asset||p.opacity<=0)return;
 if(p.phase?.winter){paintWinterBalsam(c,p,w,h);return;}
 if(p.phase&&!p.phase.flower){paintYoung(c,p,w,h);return;}
 if(p.ring!==undefined){
  const q=p.ring/(BIRD_WAKE_END-BIRD_SPLASH),r=2.5+18*(1-Math.exp(-p.ring*.92));
  c.save();c.strokeStyle='#f0f5e8';c.lineWidth=1;c.globalAlpha=(1-q)*.52;
  c.beginPath();c.ellipse(p.water.x*w,p.water.y*h,r,r*.56,0,0,Math.PI*2);c.stroke();
  c.restore();
 }
 // Ground the flower at the stationary root, independent of the stem sway.
 if(kind(p.id)===BALSAM){
  c.save();c.translate(p.x*w,p.y*h);c.scale(p.width,p.width*.24);
  const wash=c.createRadialGradient(0,0,0,0,0,.58);
  wash.addColorStop(0,'#49563477');wash.addColorStop(.48,'#67744938');wash.addColorStop(1,'#67744900');
  c.globalAlpha*=p.opacity;c.fillStyle=wash;c.fillRect(-.58,-.58,1.16,1.16);c.restore();
 }
 c.save();c.globalAlpha*=p.opacity*(p.wet?.73:1);placeSprite(c,p,w,h);
 const bounds=spriteBounds(p,asset);
 if(p.dip||p.settle)paintPreening(c,asset,bounds,p.dip??0,p.settle??0);
 else if(p.tuck>0&&tuckArt)c.drawImage(tuckArt,Math.round(p.tuck*7)*tuckArt.width/8,0,tuckArt.width/8,tuckArt.height,...bounds);
 else c.drawImage(asset,...(artFrame(p.id)??[]),...bounds);
 c.restore();
}

return {HABITATS,PLANTS,SPECIES,JOURNAL_SPECIES,CATALOG,DECOR,FALL,BALSAM,MILFOIL,SEAT,SEAT_LIFT,SEAT_SECONDS,
 vegetation,kind,artKey,artPath,artFrame,records,storedBanks,flipped,stock,nextId,isPurchasedId,isPlant,isSeat,caption,growth,winterBalsamTile,validateDecor,
 recordSightings,validateJournal,sites,fixedSites,at,storedSite,displaced,curveConflict,collisionText,bankPlacement,nearBank,placementPose,
 frame,observations,strollSafe,strollSite,strollDestination,seatWet,seatFree,seatDestination,higherBank,kingfisherGlance,
 watchTarget,rest,validateRest,favoriteId,rememberRest,favorite,captureMeetings,spriteBounds,placeSprite,paint};
});
