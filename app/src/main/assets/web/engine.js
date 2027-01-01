(function(root,factory){const api=factory();if(typeof module==='object')module.exports=api;else root.Forest=api;})(globalThis,function(){
'use strict';
// SRS 2.5: the one-second world is independent of rendering, UI, and wall clock.
const Space=typeof module==='object'?require('./spatial.js'):globalThis.ForestSpace;
const Social=typeof module==='object'?require('./social.js'):globalThis.ForestSocial;
const Motion=typeof module==='object'?require('./neolbi-motion.js'):globalThis.ForestNeolbiMotion;
const W=typeof module==='object'?require('./weather-care.js'):globalThis.ForestWeatherCare;
const Sh=typeof module==='object'?require('./shelter.js'):globalThis.ForestShelter;
const Env=typeof module==='object'?require('./environment.js'):globalThis.ForestEnvironment;
const Rec=typeof module==='object'?require('./recruitment.js'):globalThis.ForestRecruitment;
const Obj=typeof module==='object'?require('./objects.js'):globalThis.ForestObjects;
const Creatures=typeof module==='object'?require('./creatures.js'):globalThis.ForestCreatures;
const Traits=typeof module==='object'?require('./traits.js'):globalThis.ForestTraits;
const Editions=typeof module==='object'?require('./editions.js'):globalThis.ForestEditions;
const Heredity=typeof module==='object'?require('./heredity.js'):globalThis.ForestHeredity;
const World=typeof module==='object'?require('./world.js'):globalThis.ForestWorld;
const Waterway=typeof module==='object'?require('./waterway.js'):globalThis.ForestWaterway;
const Trees=typeof module==='object'?require('./trees.js'):globalThis.ForestTrees;
const Vit=typeof module==='object'?require('./vitals.js'):globalThis.ForestVitals;
const Boat=typeof module==='object'?require('./lily-boat.js'):globalThis.ForestLilyBoat;
const Swim=typeof module==='object'?require('./shore-swim.js'):globalThis.ForestShoreSwim;
const Skills=typeof module==='object'?require('./skills.js'):globalThis.ForestSkills;
const Friendship=typeof module==='object'?require('./friendship.js'):globalThis.ForestFriendship;
const PlaceMemories=typeof module==='object'?require('./place-memories.js'):globalThis.ForestPlaceMemories;
const SouthFerns=typeof module==='object'?require('./south-ferns.js'):globalThis.ForestSouthFerns;
const Silvergrass=typeof module==='object'?require('./silvergrass.js'):globalThis.ForestSilvergrass;
const BambooGrove=typeof module==='object'?require('./bamboo-grove.js'):globalThis.ForestBambooGrove;
const BambooLife=typeof module==='object'?require('./bamboo-life.js'):globalThis.ForestBambooLife;
const BambooDecor=typeof module==='object'?require('./bamboo-decor.js'):globalThis.ForestBambooDecor;
const FieldCraft=typeof module==='object'?require('./field-craft.js'):globalThis.ForestFieldCraft;
const Synergy=typeof module==='object'?require('./synergy.js'):globalThis.ForestSynergy;
const Ruins=typeof module==='object'?require('./fortress-ruins.js'):globalThis.ForestFortressRuins;
const MeadowPuddles=typeof module==='object'?require('./meadow-puddles.js'):globalThis.ForestMeadowPuddles;
const MeadowGobi=typeof module==='object'?require('./meadow-gobi.js'):globalThis.ForestMeadowGobi;
const WindMeadowLife=typeof module==='object'?require('./wind-meadow-life.js'):globalThis.ForestWindMeadowLife;
const AfterRain=typeof module==='object'?require('./after-rain.js'):globalThis.ForestAfterRain;
const LakeFish=typeof module==='object'?require('./lake-fish.js'):globalThis.ForestLakeFish;
const LakeLeaves=typeof module==='object'?require('./lake-leaves.js'):globalThis.ForestLakeLeaves;
const MeadowButterfly=typeof module==='object'?require('./meadow-butterfly.js'):globalThis.ForestMeadowButterfly;
const SouthNeighbors=typeof module==='object'?require('./south-neighbors.js'):globalThis.ForestSouthNeighbors;
const CreekNeighbors=typeof module==='object'?require('./creek-neighbors.js'):globalThis.ForestCreekNeighbors;
const Scenery=typeof module==='object'?require('./region-scenery.js'):globalThis.ForestRegionScenery;
const QuietSocial=typeof module==='object'?require('./quiet-social.js'):globalThis.ForestQuietSocial;
const Leaf=typeof module==='object'?require('./leaf-state.js'):globalThis.ForestLeafState;
const Sunlight=typeof module==='object'?require('./sunlight.js'):globalThis.ForestSunlight;
const FirstLife=typeof module==='object'?require('./first-life.js'):globalThis.ForestFirstLife;
const Hangouts=typeof module==='object'?require('./hangouts.js'):globalThis.ForestHangouts;
const Litter=typeof module==='object'?require('./litter.js'):globalThis.ForestLitter;
const Bundle=typeof module==='object'?require('./compost-bundle.js'):globalThis.ForestCompostBundle;
const NUTR_USE=Vit.NUTRITION_USE;
const VERSION='1.3.295', RULES='SRS-2.19-objects', SCHEMA=1;
const LEVELS=[0,3,8,15,25,40,60,85,115,150];
const PATCHES=[
 {id:'rock',name:'햇살 바위',cap:2,pool:12,infiltration:4,drain:6,exposure:1,x:.73,y:.32},
 {id:'moss',name:'이끼 자리',cap:5,pool:0,infiltration:12,drain:0,exposure:.8,x:.64,y:.52},
 {id:'shade',name:'잎 그늘',cap:20,pool:12,infiltration:8,drain:2,exposure:.6,x:.78,y:.73},
 {id:'crevice',name:'바위 틈',cap:10,pool:20,infiltration:5,drain:1,exposure:.5,x:.37,y:.48},
 {id:'shelter',name:'기본 쉼터',cap:10,pool:6,infiltration:6,drain:3,exposure:.1,x:.23,y:.22},
 {id:'litter',name:'낙엽 자리',cap:30,pool:10,infiltration:8,drain:1.5,exposure:.8,x:.54,y:.83}
];
const SPECIES=[['ridley','리들리','Platycerium ridleyi','호기심 많은 작은 관찰자'],['bonbon','엘리시','Platycerium ellisii','둥근 잎틈에 작은 이웃이 머물 자리를 내어줘요'],['neolbi','엘레판','Platycerium elephantotis','큰 잎 아래 그늘을 만들어요'],['bosong','베이치','Platycerium veitchii','마른 날 물이 있는 곳을 찾아요'],['jureong','코로나','Platycerium coronarium','바람에 날린 낙엽을 모아요'],['duri','윌링키','Platycerium willinckii','곱슬잎으로 거름을 싸서 쉼터에 가져다 둬요'],['superbum','슈퍼범','Platycerium superbum','둥지잎에 빗물을 모아 목마른 친구에게 나눠줘요'],['maria','마리아','Platycerium stemaria','새침한 호숫가 친구. 먼저 물에 들어가고는 친구가 따라오는지 슬쩍 돌아봐요.'],['dico','디코','Platycerium quadridichotomum','작은 거미와 함께 찢어진 잎을 조용히 꿰매 줘요.'],['madi','마디','Platycerium madagascariense','둥지잎 아래 눈만 빼꼼 내밀어요. 춥거나 더운 친구를 보면 먼저 다가가요.']];
const clone=x=>JSON.parse(JSON.stringify(x));
const clamp=(v,min=0,max=100)=>Math.max(min,Math.min(max,v));
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const uid=()=>typeof crypto!=='undefined'&&crypto.randomUUID?crypto.randomUUID():'forest-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
function seedInt(str){let h=2166136261;for(const c of str)h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0||1;}
function rng(s,key){let x=s.rng[key]>>>0;x^=x<<13;x^=x>>>17;x^=x<<5;s.rng[key]=x>>>0;return (x>>>0)/4294967296;}
/* 1.3.142: a friend grown from a spore keeps its parent's three axes and one of them shifts by one.
   Which axis and which way comes from the child's own id, so the same garden always grows the same
   child. An axis already at an end moves the other way — it never leaves −1..+1. One axis a
   generation makes a lineage wander around its founder rather than drift away from it: six
   generations on, the three axes together are about 1.5 from where they started, out of 6. That
   is the point — a drift would pin every axis to an end within a few generations and flatten the
   garden, while a wander keeps the founder's leaning in its descendants. */
function personality(id,parent){
 const h=seedInt(id);
 if(!parent)return {version:1,a:h%3-1,c:Math.floor(h/3)%3-1,e:Math.floor(h/9)%3-1};
 const hold=v=>[-1,0,1].includes(v)?v:0;
 const grown={version:1,a:hold(parent.a),c:hold(parent.c),e:hold(parent.e)};
 const axis=['a','c','e'][h%3],step=Math.floor(h/3)%2?1:-1;
 const moved=grown[axis]+step;
 grown[axis]=moved>1||moved<-1?grown[axis]-step:moved;
 return grown;
}
function create(now=Date.now(),seed=3172026){const id='ridley-'+seed,deviceId=uid();
 const created=World.init(Obj.init(Env.init(Rec.init(Sh.init(Social.init({schema:SCHEMA,app:'ForestOfSpace',version:VERSION,rules:RULES,createdAt:now,savedAt:now,deviceId,mode:'game',started:false,worldTick:0,layoutRevision:0,
  sunlight:{balance:0,units:0},
  rng:{weather:seedInt(seed+'weather'),behavior:seedInt(seed+'behavior'),neighbor:seedInt(seed+'neighbor')},
  weather:{kind:'sun',remaining:120,streak:1,intensity:35,wind:20,strongSeconds:0,transition:0,lastRainEnd:-9999,rainEpoch:0,lastRainEpoch:0},climate:{T:65,H:70,L:80},
  patches:PATCHES.map(p=>({...p,S:({moss:2,rock:1,shade:4,crevice:2,shelter:3,litter:6})[p.id],W:0,O:0,U:p.id==='litter'?10:0,rainTotal:0,film:0})),spring:{x:.20,y:.72,water:60},
  individuals:[{id,species:'ridley',name:'리들리',B:30,Q:0,V:0,energy:70,mood:70,nutrition:50,vit:2,damage:0,burden:0,wetSeconds:0,x:.47,y:.38,xp:0,growthSeconds:0,mounted:false,active:true,action:'wander',actionSeconds:0,target:null,drinkCycle:false,first:{},personality:personality(id),coat:Heredity.starter(id)}],
  settings:{audio:{master:.65,music:.35,environment:.45,effects:.55},adaptiveQuality:true,reducedMotion:false,showName:false,showLevel:false,showState:true,showSpeech:true,showFrame:true,theme:'auto'},
  ledger:{rain:0,spring:0,evaporation:0,outflow:0,physiology:0},events:[],discoveries:{},neighbor:{observed:0,validSeconds:0,visitSeconds:0,absentSeconds:0,cooldown:0,visits:0,stage:'none'},offline:null,legacy:null}))))));
 if(World.layout)created.world.compactRegions=1;
 created.world.wildPlants={version:1};return created;
}
function firstGarden(now=Date.now(),{starterVisit=false,firstTrail=false,discovery=false,rockStart=true}={}){
 const s=create(now);
 // A new garden remembers its planting plan. Existing saves keep every root.
 if(World.layout)s.world.openPlanting=1;
 // A fresh player's garden varies by device. Explicit seed replays stay deterministic.
 const first=s.individuals[0];first.coat=Heredity.starter(s.deviceId+'|'+first.id);
 s.firstDay={followShown:false,sunlightShown:false,habitatSeconds:0};
 if(starterVisit||firstTrail||discovery){
  s.firstDay.starter={species:null,complete:false};
  s.world.creekDiscovered=false;
  s.patches=s.patches.filter(p=>p.id==='shelter');
  Obj.relayout(s);
  if(discovery)s.firstDay.trail={discovery:rockStart?{stones:{given:0}}:{}};
  else if(firstTrail){
   // Put the existing starter kit in the world, using the regular placement and water ledger.
   const moss=Heredity.roll(s.deviceId,'first-trail')<.5;
   s.firstDay.starter.species=moss?'bonbon':'dico';
   const spots={crevice:{x:.37,y:.48}};
   if(moss)spots.moss={x:.64,y:.52};
   layout(s,spots,{purchase:true});
   s.firstDay.starter.species=null;
   s.firstDay.trail={};
   s.events.length=0;
  }
 }
 return s;
}
function firstDayGuides(s,visible){
 const guide=s.firstDay;
 if(!guide||!visible||s.recruitment.visitor)return;
 if(guide.trail){
  if(!guide.trail.discovery&&!guide.sunlightShown&&guide.starter.complete&&s.worldTick>=240&&Sunlight.balance(s)>=10){
   guide.sunlightShown=true;
   event(s,'first-day','햇볕이 모였어요. 쉴 자리를 꾸며 볼까요?',{guide:'sunlight'});
  }
  return;
 }
 if(s.individuals.some(p=>p.species==='bonbon'))return;
 if(guide.starter){
  if(!guide.followShown&&s.worldTick>=15){
   guide.followShown=true;
   event(s,'first-day','‘친구들’에서 첫 손님을 골라 보세요.',{guide:'starter'});
  }
  return;
 }
 if(!guide.followShown&&s.worldTick>=15){
  guide.followShown=true;
  event(s,'first-day','리들리를 따라가며 첫 사진을 찍어 볼까요?',{guide:'follow'});
 }else if(!guide.sunlightShown&&Sunlight.balance(s)>=Sunlight.prices.moss){
  guide.sunlightShown=true;
  event(s,'first-day','햇볕이 모였어요. 이끼를 놓아 볼까요?',{guide:'sunlight'});
 }
}
// Only the discovery garden needs a physical clue. Its clock advances without a camera.
function creekWait(s){
 const b=World.creekClue(s);
 if(!s.firstDay?.trail?.discovery)return '';
 if(!b?.visited)return '남쪽 숲으로 친구와 산책을 가 보세요.';
 if(b.wet==null)return '남쪽 숲 낙엽 아래에 무언가 있어요. 코로나가 낙엽을 모으거나 이틀 뒤 바람이 불면 드러나요.';
 if(regionDay(s)<=Math.floor(b.wet/Env.DAY_SECONDS))return '젖은 돌을 찾았어요. 다음 날 다시 들러 보세요.';
 if(s.worldTick-b.since<900)return '남쪽 숲에 물이 조금씩 고이고 있어요. 조금 더 둘러보세요.';
 if(b.flow==null&&!(b.moisture>=1))return '젖은 돌에 빗물이 충분히 고이면 물길이 열려요.';
 return '';
}
function brookStep(s,d,held){
 const saved=d.brook;
 if(saved?.opened!=null){
  // Keep the reveal wet even when the purchase was made on a sunny day.
  if(s.worldTick-saved.opened>12){
   // Rain carried over from autumn can only feed the open water.
   const rain=Env.precipitation(s,'rain')*(1-World.brookIce(s,saved));
   const loss=s.weather.kind==='sun'?1/190:s.weather.kind==='cloud'?1/345:1/460;
   const old=saved.moisture??1,next=Math.max(0,Math.min(1,old+rain/23-(rain>0?0:loss)));
   saved.moisture=next;
   if(old<=.24&&next>.24)saved.runAt=s.worldTick;
  }
  return;
 }
 if(s.world.creekDiscovered!==false||!World.creekDiscoverable(s))return;
 const b=d.brook??={since:s.worldTick,sweeps:0};
 if(b.flow!=null)return;
 const now=s.worldTick,point=World.WET_STONE;
 if(b.wet==null){
  const wind=now-b.since>=2*Env.DAY_SECONDS;
  if(!b.visited){
   const walker=s.individuals.find(p=>p.active&&!p.mounted&&p.id!==held&&p.motion?.tick===now&&
    (p.motion.distance>0||['rest','moss','rake','sun'].includes(p.motion.kind))&&World.regionAt(s,p)==='south');
   if(walker)b.visited=true;
   if(wind&&!walker&&(!s.world.southWalk||s.world.southWalk.until<=now)&&now%60===0)
    s.world.southWalk={after:now+1,until:now+Env.DAY_SECONDS};
  }
  if(b.sweeps===3||wind&&b.visited&&!s.individuals.some(p=>p.skill?.brook)){
   b.wet=now;delete b.walkAfter;
   event(s,'world',b.sweeps===3?'코로나가 낙엽 아래에서 젖은 돌을 발견했어요.':'바람에 낙엽이 걷히자 젖은 돌이 드러났어요.',
    {region:'south',viewPoint:point});
  }
 }
 // A brief local shower rescues this one discovery even during snow or
 // a dry season. It never changes global weather, crop moisture or rain XP.
 const rain=Env.precipitation(s,'rain');
 if(b.wet!=null&&now-b.wet>=12&&b.shower==null&&!(b.moisture>=1)){
  b.shower=now;
  event(s,'world','젖은 돌 위로 소나기가 쏟아져요.',{region:'south',viewPoint:point});
 }
 const shower=b.shower!=null&&now-b.shower<22;
 b.moisture=Math.min(1,(b.moisture||0)+Math.max(rain,shower?.72:0)/14);
 if(b.wet!=null&&!creekWait(s)){
  b.flow=now;
  event(s,'world','젖은 돌 사이로 물이 흘러요. 물소리를 따라가 볼까요?',{region:'south',viewPoint:point});
 }
}
function discoverCreek(s,{admin=false}={}){
 const wait=!admin&&World.creekDiscoverable(s)&&creekWait(s);
 if(wait)throw Error(wait);
 if(!World.openCreek(s))throw Error('남쪽 숲에서 물소리가 나는 길을 찾아주세요.');
 const b=World.creekClue(s);
 if(b&&!admin){b.opened=s.worldTick;b.flow??=s.worldTick;b.moisture=1;delete b.shower;}
 s.world.waterway=Waterway.snap(Waterway.defaults());
 s.world.streamKits??=0;
 SouthFerns.replant(s);
 Social.invalidate(s);
 Obj.relayout(s);
 const log=CreekNeighbors.sites(s)[0];
 event(s,'world','물소리를 따라가니 시냇가가 보여요.',{region:'creek',viewPoint:log?{x:log.x,y:log.y}:World.CREEK_TRAIL});
 if(!admin&&firstBridgeDue(s)&&World.streamIceEntry(s))
  event(s,'world','시냇물이 꽁꽁 얼었어요. 얼음 너머로 억새가 보여요.',{region:'creek',viewPoint:bridgeTrail(s)});
 else if(!admin&&firstBridgeDue(s))
  event(s,'world','억새 솜털이 날아왔어요. 징검다리를 놓아 볼까요?',{guide:'bridge',region:'creek',viewPoint:bridgeTrail(s)});
}
const REGION_UNLOCKS=Object.freeze({
 lakeshore:{name:'동쪽 호수',price:40,trail:{x:1.15,y:World.LAKE.cy},entry:{x:World.LAKE.cx-World.LAKE.ru,y:World.LAKE.cy}},
 south:{name:'남쪽 숲',price:70,trail:{x:.85,y:1.16},entry:World.SOUTH_TRAIL},
 creek:{name:'시냇가',price:100,trail:World.CREEK_TRAIL,entry:{x:1.40,y:2.38}},
 meadow:{name:'바람들판',price:150,trail:World.WIND_MEADOW.northBank,entry:World.WIND_MEADOW.approach},
 lower:{name:World.REGION_NAMES.lower,price:200,trail:World.BAMBOO_TRAIL,entry:World.BAMBOO_ENTRY}
});
const regionDay=s=>Math.floor(s.worldTick/Env.DAY_SECONDS);
function inspectMeadowRuin(s,id){
 const d=s.firstDay?.trail?.discovery;
 if(!d||d.explored!==undefined||!World.areaOpen(s,'meadow'))return false;
 const site=id===World.MEADOW_RUIN.id?World.meadowRuin(s):Ruins.types.includes(id)&&Ruins.pose(s,id);
 if(!site||site.stored)return false;
 d.explored=s.worldTick;
 return true;
}
function bambooClue(s,d){
 if(d.grassRest===undefined){
  if(!s.world.silvergrassPlants?.length)return '꾸미기의 식물 탭에서 은빛 억새를 옮겨 심어 보세요.';
  return '친구가 심은 억새 옆에서 쉬면 대나무 잎이 날아와요.';
 }
 if(d.explored===undefined)return '바람들판의 고성 유적을 누르거나 보관함의 첫 오솔길을 놓아 보세요.';
 const last=Math.max(d.grassRest,d.explored);
 if(regionDay(s)<=Math.floor(last/Env.DAY_SECONDS))return '억새에 대나무 잎이 걸렸어요. 다음 날 잎이 날아온 곳을 찾아봐요.';
 if(s.worldTick<(d.meadowAt??0)+300)return '대나무 잎이 바람에 흔들려요. 조금 더 들판에서 놀아 보세요.';
 return '';
}
// Keep the marker on the bank visible at the end of the brook reveal.
function bridgeTrail(s){
 const mouth=World.brookMouth(s);
 return {x:mouth.x+(mouth.x<.2 ? .14 : -.14),y:mouth.y+mouth.r+.055};
}
function regionUnlock(s,id){
 if(!Object.hasOwn(REGION_UNLOCKS,id))return null;
 // The bridge purchase opens the meadow in the same save transaction.
 const manual=id==='meadow'&&!!s.firstDay?.trail?.discovery;
 const area=manual?{...REGION_UNLOCKS.meadow,price:0}:REGION_UNLOCKS[id];
 const owned=World.areaOpen(World.withOwnedAreas(s),id);
 // 1.3.233 (사용자: "조건 없이 지금 화면 처음부터 시작하자마자 위쪽 대숲 열기 뭐 이런 버튼이 있단 말이야"): 대숲만 앞 지역과
 // 무관하게 첫날부터 샛길 버튼이 떴다. 호수 → 남쪽 숲 → 시냇가 → 바람들판 다음, 맨 끝에 둔다. 이미 샛길을 찾아 둔 숲은
 // 그대로 열 수 있고, 관리자와 이미 연 대숲(World.areaReady·areaOpen)은 건드리지 않는다.
 const inOrder=id!=='lower'||s.world.bambooTrailFound===true||World.areaOpen(World.withOwnedAreas(s),'meadow');
 const available=!owned&&!s.world.adminClosedAreas?.includes(id)&&World.areaReady(s,id)&&inOrder;
 if(!available)return {...area,id,owned,available,ready:false};
 const days=s.world.creekActivityDays??[];
 let waiting='';
 if(id==='lakeshore'&&s.firstDay?.trail)
  return {...area,id,price:0,owned,available,ready:World.trailReady(s),
   waiting:World.trailReady(s)?'':s.firstDay.trail.discovery&&s.recruitment.settled.length<2?'세 친구가 모이면 동쪽에 작은 빛이 찾아와요.':'첫날 밤 동쪽의 작은 빛을 따라가 보세요.'};
 if(id==='lakeshore'&&!World.lakeReady(s)&&s.worldTick-(s.environment.calendar.start??0)<World.LAKE.season)
  waiting='첫 봄이 지나면 호수로 이어지는 길이 드러나요.';
 if(id==='south'&&!World.southReady(s))waiting='첫 여름이 지나면 남쪽 숲으로 이어지는 길이 드러나요.';
 if(id==='creek'&&s.firstDay?.trail?.discovery){
  waiting=creekWait(s);
  return {...area,id,owned,available,waiting,ready:!waiting,trail:World.WET_STONE};
 }
 // Only legacy gardens that buy the region use the old visit counter.
 if(id==='meadow'&&!manual){
  if(days.length<2)waiting='친구가 시냇가 물가에서 쉬거나 둘러본 날을 이틀 기록해요. 현재 '+days.length+'/2일. 친구를 마른 물가에 내려놓아 보세요.';
  else if(s.world.meadowRevisitDay===undefined)waiting=meadowRevisitDue(s)?'시냇가의 단서를 확인하거나, 물 위에 모은 판돌로 징검다리를 만들어 보세요.':'시냇가 기록이 2/2일이에요. 게임 속 다른 날에 물가를 다시 찾아오면 징검다리를 만들 수 있어요.';
 }
 if(manual&&!waiting&&!World.streamCrossings(s).length){
  if(World.streamIceEntry(s))return {...area,id,owned,available,ready:true,iceTrail:true,trail:bridgeTrail(s)};
  const stored=World.storedStreamCrossings(s)[0];
  const help=stored?'보관한 징검다리를 시냇물에 다시 놓아 주세요.':'시냇물 위에 판돌 다섯 장을 놓아 징검다리를 만들어 보세요.';
  return {...area,id,owned,available,ready:false,bridge:stored?.id??'new',waiting:help,trail:bridgeTrail(s)};
 }
 if(id==='lower'&&s.firstDay?.trail?.discovery&&!s.world.bambooTrailFound){
  const clue=bambooClue(s,s.firstDay.trail.discovery);
  if(clue)return {...area,id,owned,available:false,ready:false,waiting:clue};
 }
 if(id==='lower'&&!s.world.bambooTrailFound)waiting='이끼의 숲 북쪽에서 대숲으로 이어지는 샛길을 찾아보세요.';
 return {...area,id,owned,available,ready:!waiting,waiting};
}
function discoverBambooTrail(s){
 const offer=regionUnlock(s,'lower');
 if(!offer.available||s.world.bambooTrailFound)return false;
 s.world.bambooTrailFound=true;
 return true;
}
function nextRegionUnlock(s){
 const owned=World.withOwnedAreas(s);
 const id=World.ADMIN_AREAS.find(id=>!World.areaOpen(owned,id));
 return id?regionUnlock(s,id):null;
}
function meadowRevisitDue(s){
 if(s.firstDay?.trail?.discovery)return false;
 const secondDay=s.world.creekActivityDays?.[1];
 return secondDay!==undefined&&regionDay(s)>secondDay&&s.world.meadowRevisitDay===undefined&&
  !s.world.adminClosedAreas?.includes('meadow')&&World.areaOpen(s,'creek')&&!World.southScrollOpen(s);
}
function revisitMeadowTrail(s){
 if(!meadowRevisitDue(s))return false;
 s.world.meadowRevisitDay=regionDay(s);
 return true;
}
function recordCreekActivity(s,active,held){
 const days=s.world.creekActivityDays??[],today=regionDay(s);
 if(days.length>=2||today<=(days.at(-1)??-1)||!World.areaOpen(s,'creek')||World.southScrollOpen(s))return;
 const friend=active.find(p=>{
  if(p.id===held||p.mounted||p.motion?.tick!==s.worldTick||!World.creekRegionPoint(s,p))return false;
  if(p.motion.creekLog||p.motion.creekWatch||p.motion.creekTogether||p.stroll?.creek&&p.stroll.arrivedAt!=null)return true;
  const resting=['idle','rest'].includes(p.motion.kind)&&!World.inStream(s,p);
  const walking=p.motion.distance>0&&['walk','slow','splash'].includes(p.motion.kind);
  if(!resting&&!walking)return false;
  const bank=Waterway.projection(World.streamGeometry(s).main,p);
  return bank&&bank.d<=bank.r*1.6+.18;
 });
 if(!friend)return;
 s.world.creekActivityDays=[...days,today];
 const text=days.length?'시내 건너편에 작은 잎이 흔들려요. 다음에 또 와 볼까요?':'건너편에서 날아온 억새 솜털이 물가에 걸렸어요.';
 event(s,'world',text,{individual:friend.id,viewPoint:REGION_UNLOCKS.meadow.trail});
}
function openMeadowCrossing(s){
 if(World.streamCrossings(s).length||World.storedStreamCrossings(s).length)return;
 const main=World.streamGeometry(s).main;
 for(const x of [1.58,1.38,1.78,1.18,1.98]){
  const point=Waterway.projection(main,{x,y:2.40});
  let layout;
  try{layout=previewStreamCrossing(s,point);}catch{continue;}
  applyWaterway(s,layout);
  return;
 }
}
function unlockArea(s,id){
 const offer=regionUnlock(s,id);
 if(!offer)throw Error('숲의 길을 확인해 주세요.');
 if(offer.owned)return false;
 if(!offer.available)throw Error(offer.waiting||'앞쪽 구역의 길을 먼저 열어 주세요.');
 if(!offer.ready)throw Error(offer.waiting);
 const missing=Sunlight.status(s,offer.price);
 if(missing)throw Error(missing);
 if(id==='lakeshore')World.openLake(s);
 if(id==='south'){
  if(!Sh.discoverSouth(s,event))throw Error('남쪽 숲에 바위쉼터를 둘 자리가 없어요.');
  // Set the guided flag for a newly opened south without changing any old creek ownership.
  s.world.creekDiscovered??=false;
  const d=s.firstDay?.trail?.discovery;
  if(d)d.brook={since:s.worldTick,sweeps:0};
  SouthFerns.replant(s);
  s.world.southWalk={until:s.worldTick+Env.DAY_SECONDS-Env.dayTime(s),after:s.worldTick+1};
 }
 if(id==='creek')discoverCreek(s);
 if(id==='meadow'){
  s.world.southScrollPreview=true;
  if(s.firstDay?.trail?.discovery)s.firstDay.trail.discovery.meadowAt=s.worldTick;
  else openMeadowCrossing(s);
  ensureFortress(s);
  BambooDecor.grantMeadowStarter(s,event);
 }
 if(id==='lower'){
  remapNorthJournal(s);
  s.world.lowerScrollPreview=true;
  World.BambooFerns.seed(s);
  BambooGrove.seedBenches(s);
  const footprints=bambooFootprints(s);
  BambooGrove.replant(s,footprints);
  BambooGrove.spawnShoots(s,()=>footprints);
  Rec.leaveLunch(s);
 }
 if(id!=='south'&&id!=='creek')event(s,'world',{
  lakeshore:s.firstDay?.trail?'숲 끝에 호수가 있었어요.':'숲 동쪽에 호수로 가는 길이 열렸어요.',meadow:'억새 솜털이 날아온 길 끝에 바람들판이 열렸어요.',lower:'이끼의 숲 북쪽에 '+World.REGION_NAMES.lower+'으로 가는 샛길이 생겼어요.'
 }[id],{viewPoint:offer.entry,region:id});
 s.layoutRevision++;
 for(const p of s.individuals)delete p.walkPlan;
 Sunlight.spend(s,offer.price);
 return true;
}
function settleVisit(s){
 return Rec.settle(s,event,pet=>{
  try{Social.roster(s,pet.id,true,FirstLife.arrivalPlacement(s,pet));}
  catch(e){
   if(!['친구가 머물 자리를 비워주세요.','정원에는 쉰 친구까지 함께해요.'].includes(e.message))throw e;
  }
 });
}
function level(p){let n=1;LEVELS.forEach((x,i)=>{if(p.xp>=x)n=i+1;});return n;}
function health(p){return p.active&&!p.mounted&&p.B>=35&&p.B<=80&&p.energy>=40&&p.nutrition>=40&&p.burden<60&&p.damage<30;}
function moisture(p){return 100*p.S/p.cap;}
function totalWater(s){return BambooGrove.water(s)+BambooDecor.water(s)+MeadowPuddles.total(s)+AfterRain.groundWater(s)+Skills.water(s)+Obj.springs(s).reduce((n,z)=>n+z.water+(z.snowWater||0),0)+[...s.patches,...(s.objects?.stored||[])].reduce((n,p)=>n+p.S+p.W+(p.rainPocket||0)+(p.snowWater||0)+(p.roofSnow||0),0)+s.individuals.reduce((n,p)=>n+p.B+p.Q+p.V+(p.snowWater||0),0);}
function event(s,type,text,detail={}){
 s.events.push({id:s.worldTick+'-'+s.events.length,type,text,tick:s.worldTick,layout:s.layoutRevision,...detail});s.events=s.events.filter(e=>s.worldTick-e.tick<=600).slice(-256);}
function discovery(s,id,text,visible,detail={}){if(visible&&!s.discoveries[id]){s.discoveries[id]={tick:s.worldTick,text,layout:s.layoutRevision,...detail};event(s,'discovery',text,{discovery:id,...(detail.viewPoint?{viewPoint:detail.viewPoint}:{})});}}
function bambooDecorStory(s,activity,point,friend){
 if(!point||s.events.some(e=>e.type==='bamboo-decor-life'&&e.activity===activity&&s.worldTick-e.tick<360))return;
 const name=friend?Rec.josa(friend.name,'이','가'):'두덕이가';
 const text=activity==='basin'?' 빗물 돌확에서 목을 축였어요.':' 대나무 풍경 소리에 잠깐 귀를 기울였어요.';
 event(s,'bamboo-decor-life',name+text,{activity,region:'lower',viewPoint:{x:point.x,y:point.y},...(friend?{individual:friend.id}:{})});
}
const WIND_MEADOW_CATALOG=Object.freeze({...MeadowGobi?.CATALOG??{},...WindMeadowLife?.CATALOG??{}});
const LOWER_CATALOG=Object.freeze({...BambooLife?.CATALOG??{}});
const NEIGHBOR_SIGHTING_TEXT={
 'lake-carp':'호수에서 잉어를 만났어요.',
 'lake-catfish':'호수에서 메기를 만났어요.',
 'shore-bird':'물가에서 작은 새를 만났어요.',
 'meadow-cricket':'남쪽 빈터에서 귀뚜라미를 만났어요.',
 'meadow-butterfly':'남쪽 빈터에서 나비를 관찰했어요.',
 ...Object.fromEntries(Object.entries(SouthNeighbors?.SPECIES??{}).map(([kind,entry])=>[SouthNeighbors.sightingId(kind),entry.text])),
 ...Object.fromEntries(Object.entries(CreekNeighbors?.CATALOG??{}).map(([id,entry])=>[id,entry.text])),
 ...Object.fromEntries(Object.entries(WIND_MEADOW_CATALOG).map(([id,entry])=>[id,entry.text])),
 ...Object.fromEntries(Object.entries(LOWER_CATALOG).map(([id,entry])=>[id,entry.text])),
 ...Object.fromEntries((Scenery?.OWN_IDS??[]).map(id=>[id,Scenery.CATALOG[id].text]))
};
const JOURNAL_IDS=new Set([
 'pillbug','ant-body','springtail-rest','spidermite','predatory-mite','root-gnat','soil-mite','rove-beetle','mealybug','ladybird','mending-spider',
 'strider','snail','frog','dragonfly','beetle','medaka','larva','lake-fireflies','lake-carp','lake-catfish','shore-bird',
 'meadow-cricket','meadow-butterfly',...Object.keys(SouthNeighbors.SPECIES).map(SouthNeighbors.sightingId),
 ...Object.keys(WIND_MEADOW_CATALOG),...Object.keys(LOWER_CATALOG),...(Scenery?.OWN_IDS??[])
]);
function recordNeighborObservations(s,sightings,context){
 for(const [id,point] of sightings){
  const region=JOURNAL_IDS.has(id)&&World.regionAt(s,point);
  if(!region)continue;
  const journal=s.world.neighborObservations??={};
  const rows=journal[region]??={};
  World.rememberObservation(rows,id,s.worldTick,point,context);
 }
}
function validateNeighborObservations(s){
 const journal=s.world.neighborObservations;
 if(journal===undefined)return;
 const isRecord=value=>value&&typeof value==='object'&&!Array.isArray(value);
 if(!isRecord(journal)||Object.entries(journal).some(([region,rows])=>!Object.hasOwn(World.REGION_NAMES,region)||
  !isRecord(rows)||Object.entries(rows).some(([id,row])=>!JOURNAL_IDS.has(id)||!World.validObservation(row,s.worldTick,Env,point=>World.regionAt(s,point)===region))))
  throw Error('지역 관찰 수첩 기록을 확인해 주세요.');
}
function light(s,p){return s.climate.L*(1-Social.shadeFactor(s,p));}
function safe(p){return p.B>=35&&p.energy>=40&&p.burden<60;}
function take(p,amount){const a=Math.min(p.W,amount);p.W-=a;const b=Math.min(p.S,amount-a);p.S-=b;return a+b;}
function put(s,p,amount){const a=Math.min(amount,p.cap-p.S);p.S+=a;const b=Math.min(amount-a,p.pool-p.W);p.W+=b;s.ledger.outflow+=amount-a-b;}
function approach(p,t,speed=.009){const d=dist(p,t);if(d<=speed){p.x=t.x;p.y=t.y;return true;}p.x+=(t.x-p.x)/d*speed;p.y+=(t.y-p.y)/d*speed;return false;}
function rotate(items,tick){if(!items.length)return items;const n=tick%items.length;return items.slice(n).concat(items.slice(0,n));}
function greetPlayerAfterHelp(s,held,busy,onScreen){
 if(!onScreen||!['sun','cloud'].includes(s.weather.kind)||s.weather.wind>=30||s.environment.storm||
  !Vit.isDay(s)||Env.precipitation(s,'rain')+Env.precipitation(s,'snow')>=.05)return;
 const p=s.individuals.find(p=>{
  const help=p.playerShelterHelp,motion=p.motion;
  return help&&help.greetedAt===undefined&&s.worldTick-help.helpedAt>=8&&p.active&&p.id!==held&&!p.mounted&&!busy.has(p.id)&&
   p.shelter?.phase==='outside'&&!p.shelterRequest&&(!p.objectTask||p.objectTask.free)&&
   !p.skill&&!p.skillHold&&!p.wetRecovery&&!p.leafRecovery&&
   !p.stroll?.shelf&&!p.warmVisit&&motion?.tick===s.worldTick&&['idle','walk','slow'].includes(motion.kind)&&
   !motion.quietLook&&!motion.rainPair&&!motion.rainSip&&!motion.lakeWatch&&!motion.firstLife&&!motion.hangout&&
   !AfterRain.glance(s,p)&&AfterRain.shake(s,p)==null&&!Sh.cover(s,p)&&onScreen(p);
 });
 if(p){p.playerShelterHelp.greetedAt=s.worldTick;p.motion.playerGreeting=true;}
}
// A reaction can borrow a few seconds from a free outing, never from care or sleep.
// Derive its phase from the world clock so a wallpaper handoff cannot restart it.
function skyResponse(s,p,sky){
 const t=p.stroll;
 if(!sky||!t||t.heat||t.lake||t.ice||t.puddle||t.perch||t.shelf||t.board||t.decorSeat||
    t.shade||t.windbreak||p.action!=='wander'||!LakeLeaves.free(p)||p.carriedLeaf||
    World.waterD(p.x,p.y)>1.36||Vit.sleepTime(s,p)||Object.values(Obj.needs(p,{...p.objectNeeds})).some(Boolean))return null;
 const {a,c}=Traits.persona(p);
 if(sky.kind==='mist'){
  if(t.arrivedAt!=null)return null;
  return {kind:'mist',pace:.74-.12*c+.05*a};
 }
 const since=sky.kind==='rainbow'?4+c-a:1;
 const span=sky.kind==='rainbow'?3+a:4;
 if(sky.age<since||sky.age>=since+span||sky.age>=sky.duration-1)return null;
 return {kind:sky.kind,age:sky.age-since,span,strength:.7+.1*a-.1*c};
}
function step(s,{visible=true,held=null,shelterCarry=false,guestEngaged=false,debutVisible=visible,puddleOnScreen,leafWatch,playerGreetingOnScreen,bambooView,bambooObserved,
 shelfInviteOnScreen=()=>true,neighborSightings,habitatSightings,creekSightings,journalSightings,allowSquirrelSeeds=true}={}){
 if(s.mode!=='game'||!s.started||s.offline)return s;
 const observed=visible&&(habitatSightings?.size||creekSightings?.size||journalSightings?.length)?Env.calendar(s):null;
 const viewContext=observed&&{phase:Env.timeKey(s),weather:Env.weatherKey(s),season:observed.id,day:observed.day};
 if(visible&&creekSightings?.size)CreekNeighbors.recordSightings(s,creekSightings,s.worldTick,{...viewContext,year:observed.year});
 if(visible&&journalSightings?.length)recordNeighborObservations(s,journalSightings,{...viewContext,year:observed.year});
 const previousCreekIce=World.areaOpen(s,'creek')?World.streamIce(s):0;
 s.worldTick++;
 if(s.world.naturals)FieldCraft.expireMaterials(s);
 if(RockMoss.intro(s)&&!s.firstDay.starter.complete&&s.weather.kind==='sun')s.weather.remaining=Math.max(2,s.weather.remaining);
 Env.step(s,rng,event);RockMoss.step(s);World.updateIce(s);
 Editions.rememberWeather(s,Trees,World);
 ensureFortress(s);
 if(s.worldTick%60===0&&World.areaOpen(s,'meadow'))Ruins.grow(s,Env.calendar(s).index);
 if(s.worldTick%60===(s.environment.calendar.start%60+60)%60)Silvergrass.observeAutumn(s,Env.calendar(s));
 if(World.areaOpen(s,'creek'))Obj.regionalSeasonStep(s,previousCreekIce);
 if(World.updateStreamWater(s,Env.precipitation(s,'rain'))){
  for(const p of s.individuals){
   const goal=p.motion?.tick===s.worldTick-1&&p.motion.destination;
   if(p.active&&goal&&Space.floodSeparates(s,p,goal))p.creekRouteChange={tick:s.worldTick,point:{...goal}};
   else delete p.creekRouteChange;
   delete p.walkPlan;
  }
  const crossing=World.streamGeometry(s)?.crossings[0];
  if(crossing){
   World.recordStreamPassage(s,crossing);
   event(s,'waterway',World.streamClosed(s)?'시냇물이 불어나 징검다리가 잠겼어요.':'물이 빠져 징검다리가 다시 드러났어요.');
  }
 }
 const fernWeather=World.BambooFerns.weather(s);
 SouthFerns.step(s,fernWeather,Litter.compostFrond);
 World.Reeds.grow(s);World.BambooFerns.grow(s,()=>bambooFootprints(s),fernWeather,Litter.compostFrond);LakeFish.step(s,event);Trees.grow(s,s.worldTick);const w=s.weather;
 // These sightings were visible in the live scene before this tick began.
 if(visible&&neighborSightings)for(const id of neighborSightings){
  if(Object.hasOwn(NEIGHBOR_SIGHTING_TEXT,id)&&(!id.startsWith('south-')||World.southOpen(s))&&
   (!id.startsWith('wind-')||World.areaOpen(s,'meadow'))&&(!id.startsWith('lakeshore-')||World.lakeOpen(s))&&
   (!id.startsWith('creek-')||World.streamPreviewOpen(s))){
   discovery(s,id,NEIGHBOR_SIGHTING_TEXT[id],true);
  }
 }
 if(visible&&habitatSightings)for(const [id,point] of habitatSightings){
  const kind=Object.hasOwn(World.HABITAT_SIGHTINGS,id)&&World.HABITAT_SIGHTINGS[id];
  if(!kind||s.discoveries[id]||!World.inside(s,point,World.bounds(s)))continue;
  if(id===World.FIRST_PHOTO&&(!s.firstDay||s.worldTick>World.FIRST_PHOTO_END+1))continue;
  const region=World.regionAt(s,point);
  if(!region||kind.region&&region!==kind.region)continue;
  discovery(s,id,kind.text,true,{viewPoint:{x:point.x,y:point.y},viewContext});
 }
 if(held){const p=s.individuals.find(p=>p.id===held);if(!p||(w.wind>=60||W.wind(s,p)>=60||p.B<20)&&!(shelterCarry&&Obj.shelterNeed(s,p)))held=null;}
 const recordMeeting=(activity,a,b,{x,y},place,arrival)=>{
  PlaceMemories.meeting(s,activity,a,b,place,arrival);
  const memory=activity==='walk'&&Friendship.visitPlace(s,a,b,{x,y});
  if(activity==='walk')Hangouts.rememberCompany(s,a,b,{x,y});
  event(s,'friendship',memory||Friendship.momentText(activity,a,b,true),{activity,individual:a.id,companion:b.id,viewPoint:{x,y}});
 };
 Obj.resources(s);Creatures.step(s,event);
 BambooDecor.collectRain(s,Env.precipitation(s,'rain'));
 const settledSoils=MeadowGobi.step(s,{held,event});
 BambooGrove.cycleStep(s,()=>bambooFootprints(s),event);
 BambooLife.step(s,()=>bambooFootprints(s).filter(box=>!box.bambooDecor||BambooDecor.typeOf(box.id)===BambooDecor.BASIN),event,()=>bambooFootprints(s));
 if(visible){
  const npc=BambooLife.dudeogi(s);
  if(npc?.used?.tick===s.worldTick&&npc.used.basin)bambooDecorStory(s,'basin',npc.used);
  if(npc?.bambooChime?.tick===s.worldTick)bambooDecorStory(s,'chime',npc.bambooChime);
 }
 if(s.world.silvergrassGobiSites||settledSoils){
  const cal=Env.calendar(s);
  // A mound emptied on the last winter tick can still contribute to this spring.
  for(const soil of settledSoils??[])if(soil.year+1===cal.year)Silvergrass.rememberGobiSoil(s,soil);
  Silvergrass.growGobiShoots(s,cal,()=>meadowObstructions(s),MeadowGobi.piles(s));
  for(const soil of settledSoils??[])if(soil.year===cal.year)Silvergrass.rememberGobiSoil(s,soil);
 }
 for(const p of s.individuals){
  const id=p.objectTask?.object;
  if(MeadowGobi.isPile(id)&&!MeadowGobi.pile(s,id))Obj.release(s,p,'complete');
 }
 if(allowSquirrelSeeds)SouthNeighbors.seedStep(s,(id,point)=>!!wildTreePlan(s,id,point),(id,point)=>plantWildTree(s,id,point),event);
 // Conservative transfer: each patch debits one pool, and every external loss is ledgered.
 // Existing riders can land before the planners run. New riders board only after
 // shelter, social and species-specific skills have had their ordinary turn.
 const previousRider=s.world?.lake?.boat?.rider;
 if(previousRider)Boat.step(s,held,rng);
 Swim.check(s,held);
 Bundle.prepare(s,held);
 Obj.prepare(s,held,rng,Hangouts.offer,AfterRain,visible);Sh.prepare(s,held,Space);
 const participants=Social.prepare(s,held);
 const aboard=s.world?.lake?.boat?.rider;
 const busy=new Set([...participants,...(s.world?.lake?.swim?.ids||[])]);
 if(aboard)busy.add(aboard);
 for(const p of s.individuals)if(Friendship.busy(s,p.id))busy.add(p.id);
 Skills.prepare(s,{held,busy,event,discovery,visible});
 if(!previousRider)Boat.step(s,held,rng);
 Swim.offer(s,held);
 // An outing can use friends left free by object visits and species skills.
 for(const id of Friendship.prepare(s,held,rng)){participants.add(id);busy.add(id);}
 const rider=s.world?.lake?.boat?.rider;
 AfterRain.prepare(s,held,busy);
 if(visible)for(const id of Friendship.offerShelfWalks(s,held,busy,recordMeeting)){participants.add(id);busy.add(id);}
 Hangouts.accompany(s,held,busy,rng,Traits);
 const crossing=Obj.crossingFrame(s,held,busy,visible);
 const bambooCompany=Obj.bambooCompanyFrame(s,held,busy,visible);
 const quietRest=visible?QuietSocial.restFrame(s,held,busy,()=>[
  ...AfterRain.groundPools(s),...s.patches.map(p=>AfterRain.rainPool(s,p)).filter(Boolean),
  ...Skills.puddles(s).filter(p=>p.W>=.5).map(point=>({point,radius:.035}))
 ]):null;
 const watchLeader=visible&&leafWatch?.tick===s.worldTick-1&&LakeLeaves.calm(s)&&
  leafWatch.key.startsWith(Env.season(s)+':')&&leafWatch.lead!==held&&
  !busy.has(leafWatch.lead)&&s.individuals.find(p=>p.id===leafWatch.lead&&LakeLeaves.free(p)&&
   (!p.stroll||p.stroll.arrivedAt!=null)&&!Vit.sleepTime(s,p));
 const splashPoint=visible&&puddleOnScreen?LakeFish.landing(s):null;
 const walkers=[];
 for(const p of s.individuals)if(p.stroll?.perch&&(p.id===rider||participants.has(p.id)||p.skill||p.skillHold||p.shelterRequest||p.shelter?.phase!=='outside'))Trees.leavePerch(s,p);
 const transfers=[];for(const p of s.individuals)p.harvestTick=0;Social.collect(s,held,Env.precipitation(s,'rain'),Env.area);Social.nest(s,held,Env.precipitation(s,'rain'));
 const rainIntensity=Env.precipitation(s,'rain');
 for(const p of s.patches){
  /* 1.3.192: 가림 비율은 내리는 비와 눈에만 곱해진다(아래 redirected, Env.water의 roof). 비도 눈도 없는 틱에는
     어떤 값이든 결과가 같으므로 구역마다 144점을 다시 재지 않는다 — 맑은 날 틱 시간의 15%가 여기였다. */
  const rain=W.patchRain(p,rainIntensity),cover=rain>0||Env.precipitation(s,'snow')>0?W.rainFraction(s,p):0,weatherWater=Env.water(s,p,cover);
  // Movable leaf canopy physically shields patches within its radius; intercepted water
  // is routed once to the nearest lower patch, never counted as a second rainfall input.
  s.ledger.rain+=rain;p.rainTotal+=rain;if(rain>0){if(!w.rainEpoch)w.rainEpoch=1;p.lastRainTick=s.worldTick;p.rainEpoch=w.rainEpoch;}
  p.film=clamp(p.film+(rain>0?rain*.20:-(.002+.004*light(s,p)/100+.003*w.wind/100)),0,1);
  let receiving=rain;const redirected=rain*cover;receiving-=redirected;
  const edge=s.patches.filter(z=>z.id!==p.id&&z.y>p.y&&dist(z,p)<.42).sort((a,b)=>dist(a,p)-dist(b,p))[0];if(redirected+weatherWater.roofMelt>0){if(edge)transfers.push([edge,redirected+weatherWater.roofMelt]);else s.ledger.outflow+=redirected+weatherWater.roofMelt;}
  receiving=Social.rain(s,p,receiving,held);
  // Rain reaches body water. Prolonged unprotected rain increases uptake within the patch's actual rainfall;
  // shelters, leaf shade, and 엘레판's leaf still cut the rain that reaches each friend.
  for(const [friend,water] of W.rainReceipts(s,p,receiving,rainIntensity)){friend.B+=water;receiving-=water;}
  receiving=AfterRain.collectRunoff(s,p,receiving,rainIntensity);
  receiving+=weatherWater.ground+p.W;p.W=0;const infiltration=Math.min(receiving,p.infiltration/60,p.cap-p.S);p.S+=infiltration;receiving-=infiltration;
  const pool=Math.min(receiving,p.pool);p.W=pool;s.ledger.outflow+=receiving-pool;
  const drain=take(p,Math.min(p.S+p.W,p.drain/60));const lower=s.patches.filter(z=>z.id!==p.id&&z.y>p.y+.015&&dist(z,p)<.32).sort((a,b)=>dist(a,p)-dist(b,p))[0];if(lower)transfers.push([lower,drain]);else s.ledger.outflow+=drain;
  const evaporation=take(p,Math.min(p.S+p.W,(Obj.kindOf(p.id)==='moss'?(.05+.1*light(s,p)/100+.1*w.wind/100):(.2+.6*light(s,p)/100+.4*w.wind/100))/60));s.ledger.evaporation+=evaporation;
 }
 AfterRain.groundStep(s,rainIntensity);
 if(World.areaOpen(s,'meadow'))MeadowPuddles.step(s,rainIntensity,World.streamIce(s),W.rainCover,W.patchRain({exposure:.30},1),Env.precipitation(s,'snow'));
 for(const [to,amount]of transfers)put(s,to,amount);
 Obj.seasonRangeStep(s);
 const active=rotate(s.individuals.filter(p=>p.active),s.worldTick),requests=[],photoWork=[];
 const lakeSky=World.lakeSky(s);
 const leavingIce=World.iceState(s).stage==='leaving';
 const leavingCreek=previousCreekIce>0&&!World.streamIceEntry(s)&&!World.streamClosed(s);
 Space.preparePassing(s,active,held,busy);
 Vit.sunStep(s,light);
 for(const p of active){
  p.motion={kind:'idle',path:[{x:p.x,y:p.y}],distance:0,water:0,tick:s.worldTick};
  Obj.homeStep(s,p);
  Obj.seasonStep(s,p);
  if(p.creekRouteChange&&s.worldTick-p.creekRouteChange.tick>18)delete p.creekRouteChange;
  // species traits (SRS v2.28): water use, strong-light use and root absorption scale by the motif fern's traits
  // SRS v2.34: basic water use by the water stat; strong light now costs water through photosynthesis (vitals.js)
  const tr=Traits.ofPet(p),vb=Vit.band(p),bodyUse=Math.min(p.B,Vit.baseWaterUse(s,p,tr));p.B-=bodyUse;s.ledger.physiology+=bodyUse;
  const ground=Obj.groundAt(s,p),inside=Sh.inside(s,p);
  const boost=p.Q>0&&!inside&&!p.mounted?Trees.absorption(s,p,Obj.kindOf(ground?.id)==='moss'):1;
  const absorb=Math.min(p.Q,2/60*tr.absorb*boost,Math.max(0,vb.warnHi-p.B));p.Q-=absorb;p.B+=absorb;
  const safeDry=inside||p.mounted||ground&&Obj.dry(s,ground.id);
  if(safeDry&&p.Q>0){const q=Math.min(p.Q,3/60);p.Q-=q;if(Sh.inside(s,p)||p.mounted)s.ledger.outflow+=q;else put(s,ground,q);}
  const weatherDamage=W.physiology(s,p,{safeCare:p.mounted,rootPressure:Creatures.rootPressure(s,p)});
  // SRS v2.28 species traits: weather mood (cold or snow / rain on the friend), and 엘레판's tank bonus while its open
  // leaf shelters a friend. Not under a shelter roof or on the mount, where the weather does not reach the friend.
  if(!Sh.inside(s,p)&&!p.mounted){if(tr.cold&&Vit.isCold(s,p))p.mood=clamp(p.mood+tr.cold*Vit.coldExposure(s,p)/60);if(tr.rain&&(p.weatherExposure?.rain||0)>0)p.mood=clamp(p.mood+tr.rain/60);
   if(p.species==='neolbi'&&p.mood<Traits.TANK_MOOD_MAX&&s.social?.sessions?.some(a=>a.type==='CANOPY'&&a.ids[0]===p.id&&a.phase==='rest'))p.mood=Math.min(Traits.TANK_MOOD_MAX,p.mood+Traits.TANK_MOOD/60);}
  // SRS v2.34 능력치: bands, photosynthesis growth, drying, compost, mood and leaf damage folded into 기운 (vitals.js)
  const photosynthesis=Vit.step(s,p,{light:light(s,p),inside:Sh.inside(s,p),moving:!!(p.objectTask&&!p.objectArrived||p.stroll&&!p.stroll.arrivedAt||p.warmVisit&&!p.warmVisit.until||p.firstLife?.goal&&Space.distance(p,p.firstLife.goal)>.001||p.hangout?.visit?.lastTick===s.worldTick-1&&Space.distance(p,p.hangout.visit.point)>.001),held:held===p.id||participants.has(p.id)||Swim.busy(s,p.id),ledger:s.ledger});
  const photo={p,photosynthesis};
  photoWork.push(photo);
  if((p.wetRecovery||p.leafRecovery||p.burden>=40||p.damage>=30)&&participants.has(p.id)){Social.cancel(s,p.id);participants.delete(p.id);}
  if(Swim.act(s,p,event)){p.nutrition=clamp(p.nutrition-NUTR_USE);continue;}
  if(p.id===rider){p.motion.kind='rest';p.nutrition=clamp(p.nutrition-NUTR_USE);continue;}
  const bankRetreat=held!==p.id&&!p.mounted?Obj.creekSeatRetreat(s,p):null;
  if(bankRetreat){
   if(participants.has(p.id)){Social.cancel(s,p.id);participants.delete(p.id);}
   if(p.skill)Skills.stop(s,p);
   Object.assign(p.motion,bankRetreat);
   p.nutrition=clamp(p.nutrition-NUTR_USE);
   continue;
  }
  // Return off-bridge walkers to the nearest clear bank before spring
  // thaw. Friends already on stepping stones keep their normal route.
  const offIce=leavingCreek&&World.inStream(s,p)&&!World.streamStep(s,p);
  if(held!==p.id&&!p.mounted&&(offIce||World.streamClosed(s)&&World.streamFlooded(s,p))){
   if(participants.has(p.id)){Social.cancel(s,p.id);participants.delete(p.id);}
   if(p.skill)Skills.stop(s,p);
   if(p.stroll?.perch)Trees.leavePerch(s,p);
   delete p.stroll;delete p.guideTo;delete p.walkPlan;
   const exit=offIce?stepToStreamBank(s,p,false):leaveFloodedStream(s,p);
   if(exit)Object.assign(p.motion,exit);
   if(!World.streamFlooded(s,p))p.nextObjectChoice=s.worldTick;
   p.nutrition=clamp(p.nutrition-NUTR_USE);
   continue;
  }
  if(held===p.id||p.settleUntil>=s.worldTick&&w.wind<60&&p.B>=20){p.motion.kind=held===p.id?'held':'land';p.nutrition=clamp(p.nutrition-NUTR_USE);continue;}
  if(leavingIce&&!p.mounted&&World.inWater(s,p)){
   if(participants.has(p.id)){Social.cancel(s,p.id);participants.delete(p.id);}
   if(p.skill)Skills.stop(s,p);
   if(p.stroll&&(p.stroll.ice||World.inWater(s,p.stroll)))delete p.stroll;
   const shore=World.freeLanding(s,p,q=>Space.canStepDirectly(s,p,q));
   const exit=shore&&Space.stepDirectly(s,p,shore);
   if(exit){
    Object.assign(p.motion,exit);
    p.energy=clamp(p.energy-1/60);
    if(!World.inWater(s,p))p.nextObjectChoice=s.worldTick;
   }
   delete p.walkPlan;
   p.nutrition=clamp(p.nutrition-NUTR_USE);
   continue;
  }
  if(participants.has(p.id)){p.nutrition=clamp(p.nutrition-NUTR_USE);continue;}
  if(p.mounted){p.motion.kind='rest';if(p.energy<75)p.energy=Math.min(75,p.energy+4/60);continue;}
  const sharedMeal=Obj.meadowMealRest(s,p);
  if(sharedMeal&&!p.objectTask&&!p.skill&&!p.skillHold){
   p.motion.kind='rest';p.motion.quietSeat=true;
   p.motion.meadowMeal={resting:true};
   p.nutrition=clamp(p.nutrition-NUTR_USE);Vit.restNutrition(s,p);continue;
  }
  // SRS v2.36 고유 스킬: a friend busy with its skill (or held still while its leaves are brushed) spends the tick on it
  {const sm=Skills.act(s,p,{event,discovery,visible,held,busy});if(sm){Object.assign(p.motion,sm);if(sm.distance>0)p.energy=clamp(p.energy-1/60);p.nutrition=clamp(p.nutrition-NUTR_USE);continue;}}
  // 슈퍼범 is too large for most rest spots: when tired and nothing else holds it (no object task, no shelter request
  // or seat), it folds its nest frond and rests where it stands (1.5/min up to 75), like other friends on a rest spot.
  // 0.9.5 (user: "오브젝트로 가는 길을 찾고 있는 버그"): a friend with nowhere to sleep at night or to shelter from the rain
  // (shelter full, every rest spot taken or too small) sleeps where it stands instead of standing frozen.
  /* 1.3.187: 쉬는 동안 잎이 낫는 것은 사물에서 쉴 때(Obj.receive)뿐이었다. 다 자란 슈퍼범은 쉼터·이끼에 몸이 맞지 않아
     제자리 쉼이나 대잎 처마에서 쉬는데, 거기서는 잎이 낫지 않아 손상 5 이상이 기운을 분당 2씩 깎는 동안(1.3.75) 제자리 쉼의
     분당 1.5로는 영영 일어나지 못했다(한 판에서 9게임일을 처마에 앉아 있었다). 어디서든 가만히 쉬면 바깥 속도로 낫는다. */
  const mend=rate=>{const fit=Vit.band(p);if(p.damage>0&&p.B>=fit.lo&&p.nutrition>=Vit.band(p,'n').lo&&p.burden<40&&!weatherDamage){p.damage=clamp(p.damage-rate/60);Leaf.update(p);}};
  if(p.sleepHere){const still=Vit.sleepTime(s,p)||Env.precipitation(s,'rain')+Env.precipitation(s,'snow')>=.25;
   // 1.1.1: every 20 s it looks again for a real spot (a shelter seat held by a friend still walking frees up, the rain stops),
   // instead of sleeping out in the open for the rest of the night
   if(!still||s.worldTick>=p.nextObjectChoice||p.B<Vit.band(p).warnLo||p.nutrition<Vit.band(p,'n').warnLo||p.objectTask||p.shelterRequest||p.shelter?.facilityId||s.weather.wind>=60||p.mounted||!p.active){delete p.sleepHere;if(p.objectWait?.reason==='sleep_here')delete p.objectWait;p.nextObjectChoice=s.worldTick;}
   else{p.motion.kind='sleep';p.motion.distance=0;p.action='rest';p.energy=Math.min(80,p.energy+1.5/60);p.nutrition=clamp(p.nutrition-NUTR_USE);Vit.restNutrition(s,p);mend(1);continue;}}
  if(p.braceHere){if(s.weather.wind<60||p.objectTask||p.shelterRequest||p.shelter?.facilityId||p.mounted||!p.active){delete p.braceHere;if(p.objectWait?.reason==='brace_here')delete p.objectWait;p.nextObjectChoice=s.worldTick;}
   else{p.motion.kind='rest';p.motion.distance=0;p.action='rest';continue;}}
  // SRS v2.34: resting where it stands never hides thirst or hunger (water or 영양 under the warning line ends it)
  const vNeed=p.B<Vit.band(p).warnLo||p.nutrition<Vit.band(p,'n').warnLo;
  // 1.3.187: 이미 쉼 자리에 앉아 있으면(대잎 처마·평상·꾸미기 의자) 제자리 쉼이 끼어들지 않고 그 자리의 쉼(분당 3)을 따른다.
  const seated=p.stroll?.arrivedAt!=null&&!!(p.stroll.benchRefuge||p.stroll.decorSeat);
  if(p.species==='superbum'){if(p.energy<40&&!vNeed&&!seated&&!p.objectTask&&!p.shelterRequest&&!p.shelter?.facilityId&&s.weather.wind<60)p.restSelf=true;if(p.restSelf&&(p.energy>=75||vNeed||seated||p.objectTask||p.shelterRequest||s.weather.wind>=60))delete p.restSelf;
   if(p.restSelf){p.motion.kind='rest';p.motion.distance=0;p.action='rest';p.energy=Math.min(80,p.energy+1.5/60);p.nutrition=clamp(p.nutrition-NUTR_USE);Vit.restNutrition(s,p);mend(1);continue;}}
  const exit=p.shelter?.phase==='exiting'&&p.shelter.facilityId;
  const collecting=Bundle.beforeMove(s,p,event);
  const shMotion=collecting||Sh.move(s,p,Space);
  if(exit&&p.shelter.phase==='outside')AfterRain.observeExit(s,p,exit);
  const rainMotion=shMotion?null:AfterRain.sip(s,p)||AfterRain.move(s,p,event)||AfterRain.reply(s,p,true);
  const firstMotion=!visible||shMotion||rainMotion?null:FirstLife.act(s,p,event);
  const hangoutMotion=shMotion||rainMotion||firstMotion?null:Hangouts.act(s,p,event);
  const earlier=shMotion||rainMotion||firstMotion||hangoutMotion;
  const visit=p.objectTask,visitMotion=earlier?null:Obj.move(s,p);
  const beforeStroll=earlier||visitMotion||AfterRain.reply(s,p)||CreekNeighbors.rest(s,p);
  const watching=!beforeStroll&&watchLeader&&leafWatch.other===p.id&&LakeLeaves.strolling(p)&&
   !Object.values(Obj.needs(p)).some(Boolean)&&Space.distance(watchLeader,p)<=.35&&Space.distance(leafWatch.point,p)<=.38;
  const companyMotion=!beforeStroll&&Obj.bambooCompanyMotion(s,p,bambooCompany,held,busy);
  const pause=!beforeStroll&&!companyMotion&&!watching?QuietSocial.sitBesideRestingFriend(s,p,quietRest):null;
  const carpPause=!beforeStroll&&!companyMotion&&!pause&&!watching&&LakeFish.stopForSplash(s,p,splashPoint)&&
   !Object.values(Obj.needs(p)).some(Boolean)&&puddleOnScreen(p,splashPoint);
  const stroll=p.stroll;
  const crossingMotion=!beforeStroll&&!companyMotion&&!pause&&!carpPause&&!watching&&Obj.crossingMotion(s,p,crossing);
  const gobiWatch=visible&&!beforeStroll&&!companyMotion&&!pause&&!carpPause&&!watching&&!crossingMotion&&LakeLeaves.strolling(p)&&
   !stroll.firstSouth&&!stroll.windMeadow&&!stroll.areaVisit&&!stroll.creek&&!stroll.windbreak&&!stroll.shade&&!stroll.amble&&
   !Vit.sleepTime(s,p)&&!Object.values(Obj.needs(p)).some(Boolean)&&MeadowGobi.watchPlay(s,p);
  const watchMotion=gobiWatch?{kind:'rest',distance:0,quietSeat:true,gobiWatch}:null;
  const freeToWalk=!(beforeStroll||companyMotion||pause||carpPause||crossingMotion||watchMotion);
  const response=freeToWalk&&!watching&&lakeSky&&skyResponse(s,p,lakeSky);
  const stop=response&&response.kind!=='mist'&&stroll.arrivedAt==null;
  const walk=!freeToWalk?null:stop?{kind:'idle',distance:0}:Obj.stroll(s,p,recordMeeting,watching?.55:(response?.pace??1));
  if(response&&walk&&!walk.passageYield){
   if(stop||response.pace&&walk.distance>0&&!walk.arrived)stroll.deadline++;
   if(!response.pace||walk.distance>0){
    p.motion.sky=response;
    if(response.kind==='rainbow')Editions.watchRainbow(p,lakeSky.id);
    if(response.kind==='meteor')Editions.watchMeteor(p,lakeSky.id);
   }
  }
  if(stroll?.bambooBench?walk?.kind==='rest':walk?.arrived&&stroll?.regional)Obj.regionalArrival(s,p,event);
  if(walk?.arrived&&stroll?.decorSeat)event(s,'trail',BambooDecor.spec(stroll.decorSeat).name+'에서 친구가 쉬어 가요.',
   {individual:p.id,region:'meadow',viewPoint:{x:p.x,y:p.y}});
  if(stroll&&(carpPause||gobiWatch||crossingMotion))stroll.deadline++;
  if(gobiWatch?.finished)event(s,'gobi-watch',Rec.josa(p.name,'이','가')+' 억새숲에서 더피들이 노는 모습을 구경했어요.',{
   individual:p.id,viewPoint:{x:(p.x+gobiWatch.point.x)/2,y:(p.y+gobiWatch.point.y)/2}
  });
  const freeWalk=walk?.distance>0&&!walk.passageYield&&p.action==='wander'&&
   !stroll.heat&&!stroll.lake&&!stroll.puddle&&!stroll.perch&&!stroll.shelf&&!stroll.ice&&!stroll.board;
  const freeVisit=visitMotion?.distance>0&&visit.free&&!p.guideTo;
  if((freeWalk||freeVisit)&&p.shelter?.phase==='outside')walkers.push(p);
  const motion=beforeStroll||companyMotion||pause||crossingMotion||watchMotion||walk;
  photo.perched=motion?.kind==='rest'&&p.stroll?.perch;
  if(motion){
   if(freeWalk&&BambooGrove.inside(p)&&!p.mounted&&!p.shelterRequest&&!p.skill&&!p.skillHold&&!Object.values(Obj.needs(p)).some(Boolean)){
    const heard=BambooDecor.hearChime(s,p,p.motion.path[0]);
    if(visible&&heard)bambooDecorStory(s,'chime',heard,p);
   }
   Object.assign(p.motion,motion);
   if(watching&&walk?.distance>0){p.motion.lakeWatch=leafWatch.id;if(!walk.arrived)stroll.deadline++;}
   if(visitMotion?.distance>0&&visit?.reason==='water'&&Obj.kindOf(visit.object)==='spring')p.motion.toSpring=true;
   if(motion.distance>0)p.energy=clamp(p.energy-1/60);
   // Keep the time lost to a short puddle detour from expiring the original outing.
   const leisure=p.objectTask??p.stroll;
   if(motion.rainPair&&Number.isFinite(leisure?.deadline)&&!leisure.arrived&&leisure.arrivedAt==null)
    leisure.deadline+=motion.distance>0?2:1;
  }
  if(!collecting){
   const bundlePose=Bundle.afterMove(s,p,event);
   if(bundlePose)p.motion.bundle=bundlePose;
  }
  p.nutrition=clamp(p.nutrition-NUTR_USE);
  const resting=!firstMotion&&!hangoutMotion&&!motion?.rainSip&&!motion?.rainPair&&Obj.receive(s,p,requests);
  Bundle.receive(s,p,requests,event);
  if(resting||p.motion.distance===0&&['rest','sleep'].includes(p.motion.kind))Vit.restNutrition(s,p);
  if(resting&&p.objectTask?.object==='shelter')Rec.firstShelterRest(s,event);
  if(s.firstDay?.trail?.discovery)Rec.observeVisit(s,p,resting);
  if(!shMotion&&!rainMotion&&!hangoutMotion)Hangouts.learn(s,p,event);
  Obj.rootRequests(s,p,requests);
  // 1.3.183: 쉬는 동안 잎이 낫는 조건이 능력치 개편(1.0) 전의 고정값(수분·영양·기운 40 이상)이었다. 레벨이 오른 친구는
  // 영양을 27~35로 지키는 것이 적정이라 한 번도 조건에 들지 못했고, 손상 5 이상은 기운을 계속 깎아(1.3.75) 기운이 40 아래로
  // 내려가면 영영 낫지 못했다(30게임일 내내 기운 0). 수분·영양은 그 친구의 적정 띠 하한으로 보고, 기운은 보지 않는다.
  // 1.3.187: 사물에서 쉴 때뿐 아니라 처마·평상·돌선반처럼 가만히 앉아 쉬는 모든 자리에서 낫는다(위 mend).
  // 스킬을 쓰거나 받느라 멈춰 선 것(디코의 잎 수선을 기다리는 친구 등)은 쉬는 것이 아니다.
  if(resting||p.motion.distance===0&&['rest','sleep'].includes(p.motion.kind)&&!p.skill&&!p.skillHold)mend(inside?2:1);
  if(!firstMotion&&!hangoutMotion&&!p.objectTask&&p.action==='groom'){p.motion.kind='groom';const was=p.actionSeconds;p.actionSeconds=Math.max(0,p.actionSeconds-1);if(was>0&&p.actionSeconds===0)Skills.selfBrush(s,p,{event});}
  if(!firstMotion&&!hangoutMotion&&p.species==='neolbi'&&p.action==='groom'&&p.actionSeconds===7)Motion.start(s,'PE05',{parent:'A02',ids:[p.id],session:p.id+':groom:'+s.worldTick,valid:true,visible,carrying:false});
  const kind=p.motion.kind;
  const still=kind==='idle'||kind==='moss'&&p.motion.distance===0||
   kind==='rest'&&(Vit.restingAt(p,'rock')||p.stroll?.perch);
  photo.still=still&&!carpPause;
  if(p.personalityClip&&(!Motion.active(s,p)||held===p.id||p.motion.distance>0||p.action!=='groom'&&p.personalityClip.parent==='A02'))delete p.personalityClip;
 }
 Obj.finishBambooCompany(s,event);
 QuietSocial.finishRest(s,quietRest,(host,guest)=>{
  const names=Rec.josa(host.name,'과','와')+' '+Rec.josa(guest.name,'이','가');
  event(s,'favorite-place',names+' 억새 뒤에 나란히 앉아 쉬었어요.',{
   individual:guest.id,region:'meadow',viewPoint:{x:(host.x+guest.x)/2,y:(host.y+guest.y)/2}
  });
 });
 Hangouts.observeCompany(s,walkers,event);
 Friendship.learnStops(s,held,busy,event);
 AfterRain.observePassers(s,walkers,held,busy,visible,puddleOnScreen);
 AfterRain.invite(s,held,busy);
 if(visible)AfterRain.observePuddles(s,active,held,busy,puddleOnScreen);
 Swim.begin(s,event);
 Obj.shareMeadowMealRequests(s,requests,held);
 Obj.grant(requests);
 Obj.finishMeadowMeals(s,event);
 Bundle.finish(s);
 // Read the finished tick's condition after water, nutrition and recovery have settled.
 const photoFriends=[];
 for(const {p,photosynthesis,perched,still} of photoWork){
  const absorbed=Litter.absorbRainCompost(s,p,held===p.id||p.mounted||busy.has(p.id)||s.world?.lake?.boat?.rider===p.id||Swim.busy(s,p.id));
  if(absorbed>0){
   p.motion.rainCompost=true;
   if(p.nutrition>Vit.band(p,'n').hi&&visible)
    event(s,'rain-nutrition',p.name+' · 젖은 거름에서 영양을 너무 많이 흡수했어요.',{individual:p.id});
  }
  const status=Vit.photoStatus(p);
  if(held!==p.id&&!p.mounted)Vit.loseConditionEnergy(p,status);
  if(!photosynthesis.xp||status.halted)continue;
  if(perched&&Rec.growSpore(p,photosynthesis)){
   const tree=Trees.active(s).find(t=>t.id===p.perchTree);
   const site=tree?Trees.perchSeat(tree,p):p;
   event(s,'spore',p.name+'의 포자가 여물었어요.',{individual:p.id,sporeSite:{x:site.x,y:site.y,tree:p.perchTree}});
  }
  if(still)p.motion.photosynthesizing=true;
  if(status.cause)continue;
  Vit.awardPhotoGrowth(p,photosynthesis.xp);
  if(still){
   photoFriends.push({id:p.id,grade:photosynthesis.grade});
   p.motion.sunlight=true;
  }
 }
 Sunlight.earn(s,photoFriends,visible);
 Obj.progress(s);
 AfterRain.offerLocal(s,active,held,busy);
 const shelterGreeting=visible?AfterRain.shelterGreeting(s,held,busy):null;
 if(shelterGreeting)QuietSocial.markPair(...shelterGreeting.friends,'shelter',shelterGreeting.at);
 if(visible)for(const {host,guest,at} of Obj.shelfArrivals(s,held,busy))QuietSocial.markPair(host,guest,'shelf',at);
 for(const p of active){
  if(visible&&p.motion.bambooBasin)bambooDecorStory(s,'basin',BambooDecor.basin(s,p.motion.bambooBasin),p);
  if(p.justDrank){
   delete p.justDrank;s.environment.tutorialDone=true;p.actionSeconds=0;
   const snow=p.motion.springSnow,lying=p.motion.snowAt&&Obj.nameOf(p.motion.snowAt);
   const bowl=p.motion.bambooBasin;
   event(s,'drink',p.name+(bowl?' · 빗물 돌확에서 물을 마셨어요.':lying?' · '+lying+'에 쌓인 눈으로 수분을 보충했어요.':snow?' · 샘터에 남은 눈으로 수분을 보충했어요.':' · 스스로 샘터에서 물을 마셨어요.'),{individual:p.id});
   if(!p.first.drink){p.first.drink=true;p.xp=Math.min(150,p.xp+2);}
   discovery(s,'first-drink',bowl?'빗물 돌확에서 처음 물을 마셨어요.':lying?'쌓인 눈으로 처음 수분을 보충했어요.':snow?'샘터에서 처음 눈으로 수분을 보충했어요.':'샘터에서 처음 물을 마셨어요.',visible);
  }
  if(p.motion.water>0)p.motion.contact=p.id+':'+Math.floor(s.worldTick/3)+':water';
 }
 if(visible&&(bambooView||bambooObserved))BambooDecor.observe(s,bambooView,bambooObserved,Env,BambooLife,event);
 Social.tick(s,{visible,record:discovery,event});Friendship.tick(s,held,recordMeeting);Obj.trackRoofMeeting(s,recordMeeting);neighborStep(s,visible);
 const guestPresent=!!s.recruitment.visitor;
 const d=s.firstDay?.trail?.discovery;
 if(d){
  brookStep(s,d,held);
  Rec.observeCombinations(s,event,held);
  if(visible&&d.meadowAt!==undefined&&s.worldTick===d.meadowAt+10&&World.areaOpen(s,'meadow')&&!s.world.silvergrassPlants?.length)
   event(s,'world','은빛 억새를 골라 옮겨 심어 볼까요?',{guide:'meadow-play'});
  if(d.meadowAt!==undefined&&!d.north&&!s.world.bambooTrailFound&&World.areaOpen(s,'meadow')&&!bambooClue(s,d)){
   d.north=s.worldTick;
   event(s,'world','댓잎이 날아왔어요. 이끼의 숲 북쪽을 살펴볼까요?',{viewPoint:World.BAMBOO_TRAIL});
  }
 }
 Rec.worldStep(s,event,guestEngaged,debutVisible);
 Rec.tick(s,{Space,Social,rng,event,personality,guestPresent});
 Rec.sporeStep(s,Trees,personality,event,{Obj,Social});
 firstDayGuides(s,visible);World.lakeStep(s,event);
 if(!s.firstDay?.trail?.discovery)recordCreekActivity(s,active,held);
 MeadowButterfly?.advance(s);
 if(visible){
  greetPlayerAfterHelp(s,held,busy,playerGreetingOnScreen);
  const invitation=Obj.inviteToShelf(s,walkers,held,busy,shelfInviteOnScreen);
  if(invitation)QuietSocial.markShelfInvitation(invitation,s.worldTick);
 }
 snapTiny(s);PlaceMemories.capture(s,held,visible,event,busy,Friendship.snowPartner);
 if(visible)CreekNeighbors.captureMeetings(s,held,(id,a,b)=>{
  const text=PlaceMemories.creekMeeting(s,id,a,b);
  event(s,'favorite-place',text,{individual:a.id,viewPoint:{x:(a.x+b.x)/2,y:(a.y+b.y)/2}});
 });
 return s;
}
// A wallpaper note describes an actual motion, never an observation or a reward.
// Keep three small records in the same save that the visible surface hands back.
function wallpaperActivity(p,tick){
 const m=p.motion;
 if(!p.active||p.mounted||m?.tick!==tick)return;
 if(m.kind==='drink'&&m.water>0)return 'drink';
 if(p.stroll&&p.action==='wander'&&m.distance>0&&!m.passageYield&&(m.kind==='walk'||m.kind==='slow'))return 'walk';
 if(m.photosynthesizing)return 'sun';
 if(m.kind==='sleep'||m.kind==='rest'||m.kind==='groom')return m.kind;
}
function stepWallpaper(s,writable){
 const before=s.worldTick,previous=writable&&s.individuals.map(p=>wallpaperActivity(p,before));
 step(s,{visible:false,shelterCarry:true});
 if(!writable||s.worldTick===before)return s;
 Friendship.wallpaperStep(s);
 for(const [index,p] of s.individuals.entries()){
  const kind=wallpaperActivity(p,s.worldTick);
  if(!kind||kind===previous[index])continue;
  const notes=s.wallpaperNotes||[],same=n=>n.individual===p.id&&n.kind===kind;
  if(notes.some(n=>same(n)&&s.worldTick-n.tick<60))continue;
  const note={individual:p.id,kind,tick:s.worldTick,x:p.x,y:p.y,layout:s.layoutRevision};
  s.wallpaperNotes=[note,...notes.filter(n=>!same(n))].slice(0,3);
 }
 return s;
}
const PILLBUG={light:55,mossMoisture:35,creviceMoisture:40,mossDistance:.36,visit:240,cooldown:480,revisit:.45,nookRevisit:.60};
function pillbugHabitat(s,crevice){
 if(!crevice||crevice.W>=5||s.weather.wind>=60||light(s,crevice)>PILLBUG.light)return null;
 const moss=Obj.patchesOf(s,'moss').find(m=>dist(crevice,m)<PILLBUG.mossDistance&&moisture(m)>=PILLBUG.mossMoisture);
 if(!moss&&moisture(crevice)<PILLBUG.creviceMoisture)return null;
 return {crevice,moss};
}
function neighborStep(s,visible){
 const n=s.neighbor;
 if(n.cooldown>0){n.cooldown--;return;}
 const current=World.pillbugCrevice(s);
 let habitat=pillbugHabitat(s,current);
 if(n.stage==='visiting'){
  n.visitSeconds++;n.absentSeconds=habitat?0:n.absentSeconds+1;
  if(n.visitSeconds>=PILLBUG.visit||n.absentSeconds>=30){n.stage='none';n.observed=0;n.cooldown=PILLBUG.cooldown;n.visitSeconds=0;n.absentSeconds=0;event(s,'neighbor','돌돌이가 바위 틈 너머로 돌아갔어요.');}
  else if(visible&&current){
   discovery(s,'neighbor','작은 이웃, 돌돌이를 만났어요.',true,{viewPoint:World.pillbugPoint(s)});
   const m=habitat?.moss,r=s.patches.find(p=>p.id==='rock');
   if(m&&r&&Env.precipitation(s,'rain')===0&&s.weather.lastRainEnd>=0&&s.worldTick-s.weather.lastRainEnd<=600&&s.weather.lastRainEpoch>0&&m.rainEpoch===s.weather.lastRainEpoch&&r.rainEpoch===s.weather.lastRainEpoch&&moisture(m)-moisture(r)>=15){
    n.observed=(n.observed||0)+1;
    if(n.observed>=20)discovery(s,'EC01','비가 그친 뒤에도 이끼에는 물기가 남아 있었어요.',true,{moss:moisture(m),rock:moisture(r),neighbor:'돌돌이'});
   }else n.observed=0;
  }else n.observed=0;
  return;
 }
 if(!habitat){
  for(const crevice of Obj.patchesOf(s,'crevice')){
   if(crevice===current)continue;
   habitat=pillbugHabitat(s,crevice);
   if(habitat)break;
  }
 }
 if(!habitat)return;
 if(habitat.crevice!==current){
  const id=habitat.crevice.id;
  if(id==='crevice')delete n.site;
  else n.site=id;
  n.validSeconds=0;n.failures=0;n.stage='none';
 }
 n.validSeconds++;
 if(n.validSeconds>=60)n.stage='trace';
 if(n.validSeconds<120)return;
 const nook=s.individuals.some(p=>Social.ellisiiHabitat(s,p));
 if(n.visits===0||rng(s,'neighbor')<(nook?PILLBUG.nookRevisit:PILLBUG.revisit)||(n.failures||0)>=2){
  n.stage='visiting';n.visits++;n.validSeconds=0;n.failures=0;
  event(s,'neighbor','돌돌이가 촉촉한 바위 틈에서 쉬고 있어요.',{viewPoint:World.pillbugPoint(s)});
 }else{n.validSeconds-=60;n.failures=(n.failures||0)+1;}
}
// 1.2.6: taking water out of a patch can leave a rounding crumb below zero (−7e-18 in a leaf shade after 300 s); the save check rejects
// any negative amount, so the garden could fail to save or open ("정원 자원 기록이 올바르지 않아요"). Crumbs this small are set to zero
// every second and when an older save is opened.
function snapTiny(s){const fix=(o,keys)=>{if(o)for(const k of keys)if(o[k]<0&&o[k]>-1e-6)o[k]=0;};for(const z of [...(s.patches||[]),...(s.objects?.stored||[])])fix(z,['S','W','O','U','snowWater','roofSnow']);fix(s.spring,['water','snowWater']);}
function advance(s,seconds,options){for(let i=0;i<seconds;i++)step(s,options);return s;}
function pause(s,now=Date.now()){if(!s.offline){Social.invalidate(s);AfterRain.cancel(s);Swim.cancelApproach(s);s.neighbor.observed=0;s.offline={at:now,mode:s.mode,processed:0};}s.savedAt=Math.max(s.savedAt,now);return s;}
function offlineStep(s){
 for(const p of s.individuals.filter(p=>p.active)){
  // 1.2.3 (user: "앱을 닫아두면 경험치 못 얻게"): no growth while the app is closed; growth comes only from photosynthesis
  if(p.energy<75)p.energy=Math.min(75,p.energy+4/60);
 }
 s.offline.processed++;
}
function resume(s,now=Date.now()){
 if(!s.offline)return {seconds:0,xp:0};
 const start=s.individuals.reduce((n,p)=>n+p.xp,0);const seconds=Math.max(0,Math.min(28800,Math.floor((now-s.offline.at)/1000)));
 if(s.offline.mode==='game'&&s.started)while(s.offline.processed<seconds)offlineStep(s);
 const result={seconds:s.offline.mode==='game'&&s.started?seconds:0,xp:s.individuals.reduce((n,p)=>n+p.xp,0)-start};s.offline=null;Sh.rebuild(s);Swim.cancelApproach(s);s.savedAt=Math.max(s.savedAt,now);return result;
}
function shelfLayout(s,positions,patches,springs){
 const ids=Object.keys(positions).filter(id=>id.startsWith('stone-shelf'));
 if(ids.some(id=>!World.SHELF_IDS.includes(id)))throw Error('돌 선반은 최대 3개까지 놓을 수 있어요.');
 if(ids.length&&!World.southOpen(s))throw Error('남쪽 숲을 열면 돌 선반을 옮길 수 있어요.');
 const shelves=World.shelfDrafts(s,positions);
 return shelves.flatMap(shelf=>{
  const {id,x,y}=shelf,old=World.stoneShelf(s,id),proposal=positions[id],flip=shelf.flip??false;
  const moved=!old||old.x!==x||old.y!==y,changed=moved||!!old.flip!==!!flip;
  if(proposal&&(typeof flip!=='boolean'||!World.shelfOnLand(s,shelf)))
   throw Error('돌 선반을 숲 안쪽의 마른 땅에 놓아주세요.');
  const box=World.shelfBounds(shelf);
  if(changed&&shelves.some(other=>other.id!==id&&World.boxesOverlap(box,World.shelfBounds(other))))
   throw Error('돌 선반끼리 겹쳐요.');
  if(changed&&s.shelters.facilities.some(f=>World.boxesOverlap(box,Sh.setupBounds(f))))
   throw Error('쉼터와 출입 공간을 비워주세요.');
  for(const p of [...patches,...springs]){
   if(p.id==='shelter')continue;
   const prev=Obj.patch(s,Obj.objectId(p));
   if(!changed&&prev&&p.x===prev.x&&p.y===prev.y)continue;
   const rx=Obj.kindOf(Obj.objectId(p))==='spring'?.12:.10;
   if(World.boxesOverlap(box,{x0:p.x-rx,x1:p.x+rx,y0:p.y-.055,y1:p.y+.055}))
    throw Error('돌 선반과 다른 사물이 겹쳐요.');
  }
  if(moved&&s.individuals.some(p=>p.active&&World.inside(s,p,box)))
   throw Error('친구가 있는 자리를 비워주세요.');
  return proposal?[{id,x,y,flip}]:[];
 });
}
function unplacedOriginal(s,id){
 return s.firstDay?.starter&&id!=='shelter'&&PATCHES.some(p=>p.id===id)&&
  !Obj.patch(s,id)&&!s.objects.stored?.some(p=>p.id===id);
}
function objectDrafts(s,positions={}){
 const moved=z=>{
  const p=positions[Obj.objectId(z)];
  return p?{...z,x:p.x,y:p.y,...(p.flip===undefined?{}:{flip:p.flip})}:z;
 };
 const patches=s.patches.map(moved),springs=Obj.springs(s).map(moved);
 for(const [id,point] of Object.entries(positions)){
  if(!(Obj.isCopy(id)||unplacedOriginal(s,id))||Obj.patch(s,id)||(s.objects.stored||[]).some(z=>z.id===id))continue;
  const {x,y}=point,type=Obj.kindOf(id);
  const facing=point.flip===undefined?{}:{flip:point.flip};
  if(type==='spring')springs.push({id,x,y,...facing,capacity:Obj.capacity(s,id),water:0,snowWater:0,inflow:0});
  else{
   const def=PATCHES.find(p=>p.id===type);
   patches.push({...def,id,x,y,...facing,cap:type==='moss'?Obj.capacity(s,id):def.cap,S:id==='moss'&&Rec.starterGift(s,id)?Obj.capacity(s,id)*.8:0,W:0,O:0,U:0,rainTotal:0,film:0,snowWater:0,roofSnow:0});
  }
 }
 return {patches,springs};
}
function bambooFootprints(s,positions={},facilityDraft=null,restore=null){
 if(!World.areaOpen(s,'lower'))return [];
 const changed=Object.keys(positions).length>0;
 const {patches,springs}=changed?objectDrafts(s,positions):{patches:s.patches,springs:Obj.springs(s)};
 const box=(p,rx,ry,y=p.y)=>({id:Obj.objectId(p),x0:p.x-rx,x1:p.x+rx,y0:y-ry,y1:y+ry});
 const ground=patches.filter(p=>p.id!=='shelter'),treeDrafts=changed?Trees.drafts(s,positions):Trees.active(s);
 if(restore&&STORABLE.includes(Obj.kindOf(restore.id)))ground.push(restore);
 const blocks=[...ground.map(p=>box(p,.10,.045,p.y-(Obj.kindOf(p.id)==='rock'?.023:0))),
  ...springs.map(p=>box(p,.115,.052))];
 const structures=facilityDraft?s.shelters.facilities.filter(f=>f.id!==facilityDraft.id).concat(facilityDraft):s.shelters.facilities;
 for(const f of structures)if(World.areaContains(s,f))blocks.push({id:f.id,...Sh.setupBounds(f)});
 for(const t of treeDrafts)if(!t.stored){
  const b=Trees.trunk(t);
  blocks.push(box(t,b.rx+.012,b.ry+.007,b.y));
 }
 if(Trees.kind(restore?.id)){
  const b=Trees.trunk(restore);
  blocks.push(box(restore,b.rx+.012,b.ry+.007,b.y));
 }
 for(const shelf of World.shelfDrafts(s,positions))blocks.push({id:shelf.id,...World.shelfBounds(shelf)});
 const site=BambooGrove.springSite(s),spring=BambooGrove.isSpring(restore?.id)?restore:site&&{...site,...positions[site.id]};
 if(spring)blocks.push(BambooGrove.springFootprint(spring));
 blocks.push(...BambooGrove.benchSites(s,positions,restore).flatMap(BambooGrove.benchPlantSpace));
 const decor=BambooDecor.sites(s,positions,restore);
 blocks.push(...decor.flatMap(BambooDecor.footprints),...decor.flatMap(BambooDecor.pathSoil));
 const bounds={...World.BAMBOO_BAND,y1:World.NORTH_PATH.y1};
 return blocks.filter(b=>World.boxesOverlap(b,bounds));
}
const onlyBambooFerns=positions=>Object.keys(positions).length>0&&Object.keys(positions).every(World.BambooFerns.is);
const fernFootprint=(s,p,box)=>!box.culmsOnly&&!box.sightlineOnly&&World.inside(s,p,box);
const onlyReeds=positions=>Object.keys(positions).length>0&&Object.keys(positions).every(World.Reeds.is);
const springObjectId=BambooGrove.SPRING.id;
const onlyBambooSpring=positions=>Object.keys(positions).length===1&&Object.hasOwn(positions,springObjectId);
function checkBenchPlacements(s,next,ids){
 const B=BambooGrove,benches=B.benchSites(next),obstacles=Space.obstacles(next);
 const terrain=[...next.patches.filter(p=>p.id!=='shelter'),...Obj.springs(next)];
 const basin=B.springSite(next),shelves=World.stoneShelves(next);
 for(const id of ids){
  const bench=benches.find(p=>p.id===id);
  const error='쉼터는 열린 구역의 마른 땅에 놓아주세요.';
  if(!bench)throw Error(error);
  const box=B.benchFootprint(bench),seats=B.benchSeats(bench);
  const corners=[{x:box.x0,y:box.y0},{x:box.x1,y:box.y0},{x:box.x0,y:box.y1},{x:box.x1,y:box.y1}];
  if(World.streamCovers(s,box)||[...corners,bench,...seats].some(p=>!World.areaContains(s,p)||!World.inside(s,p,World.accessTravel(s))||
    !World.travelSite(s,p)||World.inWater(s,p)||World.inStream(s,p)||World.streamFlooded(s,p)))throw Error(error);
  if(benches.some(p=>p.id!==id&&World.boxesOverlap(box,B.benchFootprint(p)))||
    terrain.some(p=>World.boxesOverlap(box,{x0:p.x-.10,x1:p.x+.10,y0:p.y-.045,y1:p.y+.045}))||
    obstacles.some(p=>p.id!==id&&World.boxesOverlap(box,{x0:p.x-p.rx,x1:p.x+p.rx,y0:p.y-p.ry,y1:p.y+p.ry}))||
    shelves.some(p=>World.boxesOverlap(box,World.shelfBounds(p)))||
    next.shelters.facilities.some(p=>World.boxesOverlap(box,Sh.setupBounds(p)))||
    basin&&World.boxesOverlap(box,B.springFootprint(basin))||
    MeadowPuddles.active(next).some(p=>World.boxesOverlap(box,MeadowPuddles.footprint(p))))
   throw Error('쉼터와 다른 사물 사이를 비워 주세요.');
  if(World.areaOpen(next,'meadow')&&silvergrassClash(next,{...box,y0:bench.y-bench.height*.88}))throw Error(silvergrassClashMessage);
  const entrance=Space.socket(next,'shelter');
  if(seats.some(p=>!Space.walkable(next,p)||!Space.route(next,entrance,p)))
   throw Error('쉼터에 앉으러 가는 길을 비워 주세요.');
  checkCreekHabitat(s,next,[bench,...seats]);
 }
 if(s.individuals.some(p=>p.active&&Space.walkable(s,p,p.id)&&!Space.walkable(next,p,p.id)))
  throw Error('친구가 있는 자리를 비워주세요.');
 checkShelterAccess(s,next);
}
function benchDrafts(s,positions,restoring=false){
 const records=BambooGrove.benchRecords(s);
 for(const [id,point] of Object.entries(positions)){
  const item=records.find(p=>p.id===id);
  if(!item||!!item.stored!==restoring)throw Error(restoring?'보관함에 없는 쉼터예요.':'숲에 놓인 쉼터를 선택해 주세요.');
  if(!Number.isFinite(point.x)||!Number.isFinite(point.y)||point.flip!==undefined&&typeof point.flip!=='boolean')
   throw Error('쉼터의 위치와 방향을 확인해 주세요.');
 }
 return records.map(p=>{
  const point=positions[p.id];
  return point?{id:p.id,x:point.x,y:point.y,flip:point.flip??p.flip}:p;
 });
}
function applyBenches(s,records,ids){
 Friendship.cancel(s);Social.invalidate(s);
 s.world.bambooBenches=records;
 for(const p of s.individuals)if(ids.includes(p.stroll?.bambooBench)){
  const t=p.stroll,updated=records.find(row=>row.id===t.bambooBench);
  if(t.arrivedAt==null&&!t.benchWeather&&!t.benchRefuge&&!updated?.stored&&p.bambooRegular?.[t.bambooBench]?.visits>=3)
   p.areaWalkAfter=s.worldTick;
  delete p.stroll;delete p.walkPlan;delete p.motion;
  if(p.action==='rest')p.action='wander';
  p.nextObjectChoice=s.worldTick;
 }
}
function keepBenchSpace(s,positions,ignored){
 if(!s.world?.bambooBenches)return;
 const boxes=BambooGrove.benchSites(s,positions).map(BambooGrove.benchFootprint);
 for(const [id,point] of Object.entries(positions)){
  if(BambooGrove.isBench(id)||id===ignored)continue;
  if(boxes.some(box=>World.inside(s,point,box)))throw Error('쉼터와 다른 사물 사이를 비워 주세요.');
 }
}
function bambooSpringPlacement(s,point){
 const {x,y,flip=BambooGrove.springObject(s)?.flip??false}=point;
 const q=BambooGrove.springObject(s,{x,y,flip});
 const arrival=q&&{x:q.drinkX,y:q.drinkY};
 if(!q||typeof flip!=='boolean'||!Number.isFinite(x)||!Number.isFinite(y)||
   [q,arrival,{x:x-q.width*.48,y:y-.055},{x:x+q.width*.48,y:y-.055}].some(p=>
    !World.areaContains(s,p)||!World.inside(s,p,World.accessTravel(s))||!World.travelSite(s,p)||World.inWater(s,p)))
  throw Error('대나무 물받이는 열린 구역의 마른 땅에 놓아주세요.');
 if(!Space.walkable(s,arrival)||s.shelters.facilities.some(f=>World.boxesOverlap(BambooGrove.springFootprint(q),Sh.setupBounds(f)))||
   [...s.patches,...Obj.springs(s)].some(p=>dist(p,q)<.155)||
   BambooGrove.benchSites(s).some(p=>World.boxesOverlap(BambooGrove.springFootprint(q),BambooGrove.benchFootprint(p))))
  throw Error('다른 사물과 겹치지 않게 물을 마실 자리를 비워 주세요.');
 return {x,y,flip};
}
function endBambooSpringVisits(s){
 for(const p of s.individuals){
  if(BambooGrove.isSpring(p.guideTo?.id))delete p.guideTo;
  if(!BambooGrove.isSpring(p.stroll?.puddle))continue;
  delete p.stroll;
  delete p.walkPlan;
  delete p.motion;
  p.drinkCycle=false;
  p.nextObjectChoice=s.worldTick;
 }
}
function putBambooSpring(s,placement){
 const basin=BambooGrove.springState(s);
 Object.assign(basin,placement,{pouredAt:null});
 delete basin.stored;
 endBambooSpringVisits(s);
}
function layoutPlan(s,positions,seedlings=true,previewRouteFor=null){
 const springDraft=positions[springObjectId];
 if(springDraft&&BambooGrove.springObject(s)?.stored)throw Error('보관함에서 대나무 물받이를 꺼내 주세요.');
 if(springDraft&&onlyBambooSpring(positions))return {...objectDrafts(s),bambooSpring:bambooSpringPlacement(s,springDraft)};
 keepBenchSpace(s,positions,springObjectId);
 const ferns=World.BambooFerns.plan(s,positions);
 const benchMoves=Object.fromEntries(Object.entries(positions).filter(([id])=>BambooGrove.isBench(id)));
 const benchIds=Object.keys(benchMoves),bambooBenches=benchIds.length?benchDrafts(s,benchMoves):undefined;
 if(bambooBenches&&benchIds.length===Object.keys(positions).length){
  checkBenchPlacements(s,{...s,world:{...s.world,bambooBenches}},benchIds);
  return {...objectDrafts(s),bambooBenches,onlyBenches:true};
 }
 const fernDrafts=Object.entries(positions).filter(([id])=>World.BambooFerns.is(id));
 if(fernDrafts.length){
  const boxes=bambooFootprints(s,positions);
  if(fernDrafts.some(([,point])=>boxes.some(box=>fernFootprint(s,point,box))))
   throw Error('다른 사물 아래를 피해 고사리 밑동을 놓아주세요.');
 }
 if(Object.values(positions).some(p=>p?.y<World.NORTH_PATH.y1&&!World.areaOpen(s,'north')))
  throw Error('그늘 대숲을 열면 북쪽 샛길에 배치할 수 있어요.');
 if(s.world?.adminClosedAreas?.length){
  if(Object.values(positions).some(p=>!World.areaContains(s,p)))throw Error('닫힌 구역에는 사물을 놓을 수 없어요.');
  // Validate the complete owned layout, including furniture that is hidden in the admin preview.
  s=World.withOwnedAreas(s);
 }
 if(onlyBambooFerns(positions))return {...objectDrafts(s),ferns};
 const reeds=World.Reeds.plan(s,positions);
 s=World.streamDryState(s);
 if(onlyReeds(positions)){
  const next={...s,world:{...s.world,reeds}};
  const moved=Object.entries(positions).filter(([id,p])=>{
   const old=World.Reeds.at(s,id);
   return !old||old.x!==p.x||old.y!==p.y;
  }).map(([,p])=>p);
  checkCreekHabitat(s,next,moved);
  return {...objectDrafts(s),shelves:[],trees:Trees.all(s),reeds,ferns};
 }
 const known=new Set(['spring',...s.patches.map(p=>p.id),...Obj.springs(s).slice(1).map(z=>z.id),...World.SHELF_IDS]);
 // A stored copy still occupies its slot and can only return via the storage action.
 for(const id of Object.keys(positions)){
  if(BambooGrove.isBench(id)||BambooGrove.isSpring(id)||id.startsWith('stone-shelf')||World.Reeds.is(id)||World.BambooFerns.is(id))continue;
  if(!known.has(id)&&Rec.chooseStarterBeforePlacing(s,id))throw Error('친구들에서 첫 손님을 먼저 골라주세요.');
  if(Trees.kind(id)){
   if(Trees.stored(s).some(t=>t.id===id))throw Error('보관함에서 나무를 먼저 꺼내주세요.');
   continue;
  }
  if(!known.has(id)&&!unplacedOriginal(s,id)&&(!Obj.isCopy(id)||(s.objects.stored||[]).some(p=>p.id===id)))throw Error('같은 오브젝트는 최대 3개까지 놓을 수 있어요.');
 }
 const {patches:next,springs}=objectDrafts(s,positions),[spring,...springCopies]=springs;
 if(s.firstDay?.trail?.discovery){
  const moss=next.find(p=>p.id==='moss'),nook=next.find(p=>p.id==='crevice');
  for(const z of next)if(positions[z.id]&&!Obj.patch(s,z.id)&&['moss','crevice'].includes(z.id)&&World.regionAt(s,z)!=='forest')
   throw Error('첫 이끼와 바위틈은 이끼의 숲에 놓아 주세요.');
  if(RockMoss.intro(s)&&s.recruitment.settled.length<2){
   if(positions.moss&&!Obj.patch(s,'moss')&&!RockMoss.intro(s).done)throw Error('디코와 함께 첫 비를 맞아 주세요.');
   if(moss&&nook&&(positions.crevice||positions.moss)&&Space.distance(moss,nook)>=Rec.ELLISII_RADIUS)
    throw Error('바위틈 곁의 초록 점선 안에 이끼를 모아 주세요.');
  }else if(s.recruitment.settled.length<2&&(positions.crevice||positions.moss)&&nook){
   if(!s.firstDay.starter.complete)throw Error('먼저 이끼를 놓고 첫 손님을 맞이해 주세요.');
   if(!moss||Space.distance(moss,nook)>=Rec.ELLISII_RADIUS)throw Error('이끼 곁의 초록 점선 안에 바위틈을 놓아 주세요.');
  }
 }
 const basin=BambooGrove.springSite(s);
 const basinBox=basin&&BambooGrove.springFootprint({...basin,...springDraft});
 const objects=[...next,...springs];
 for(const q of objects){
  const id=Obj.objectId(q),pool=Obj.kindOf(id)==='spring';
  if(q.flip!==undefined&&typeof q.flip!=='boolean')throw Error('사물 방향을 확인해 주세요.');
  const allowed=id==='spring'?World.inner(s,.14,.18,.14,.16):pool?World.decorInner(s,q,.14,.18,.14,.16):World.decorInner(s,q,.12,.16,.12,.12);
  if(!Number.isFinite(q.x)||!Number.isFinite(q.y)||!World.inside(s,q,allowed)||!World.travelSite(s,q))
   throw Error(pool?'샘터를 정원 안쪽에 놓아주세요.':'숲 가장자리 안쪽에 놓아주세요.');
  if(World.lakeOpen(s)&&q.x>1.2&&World.waterD(q.x,q.y)<1.2)throw Error('물가에서 조금 떨어진 땅에 놓아주세요.');
  if(World.inStream(s,q))throw Error('시냇물 밖에 오브젝트를 놓아주세요.');
  if(id==='shelter'&&(q.x!==.23||q.y!==.22))throw Error('기본 쉼터는 옮길 수 없어요.');
  const old=Obj.patch(s,id);
  if(basinBox&&positions[id]&&World.inside(s,q,basinBox))throw Error('대나무 물받이와 간격을 두고 놓아주세요.');
  if((!old||q.x!==old.x||q.y!==old.y)&&(q.y<World.NORTH_PATH.y1||Obj.isCopy(id)||unplacedOriginal(s,id)||objects.length>7)){
   if(s.shelters.facilities.some(f=>World.inside(s,q,Sh.setupBounds(f))))throw Error('쉼터와 출입 공간을 비워주세요.');
  }
 }
 for(let i=0;i<objects.length;i++)for(let j=i+1;j<objects.length;j++){
  const a=objects[i],b=objects[j],pool=Obj.kindOf(Obj.objectId(a))==='spring'||Obj.kindOf(Obj.objectId(b))==='spring';
  if(dist(a,b)<(pool?.15:.135))throw Error(pool?'샘터로 가는 길을 비워주세요.':'다른 자리와 겹쳐요. 조금 떨어뜨려 주세요.');
 }
 const shelves=shelfLayout(s,positions,next,springs);
 const trees=Trees.drafts(s,positions,seedlings),planted=trees.filter(t=>!t.stored);
 const priorTrees=new Map(Trees.active(s).map(t=>[t.id,t]));
 const ruin=World.meadowRuin(s),ruinFootprint=ruin&&World.meadowRuinFootprint(ruin);
 /* 1.3.198: an open leaf umbrella is an obstacle while it lasts (엘레판's canopy), and it sat in this check of the
    arrangement too: for the dozen seconds an umbrella stood between the shelter door and a rock, the whole record
    counted as "샘터와 쉼터로 이어지는 길을 비워주세요". The arrangement is judged without leaves that will fold again. */
 const world={...s,individuals:s.individuals.map(p=>p.canopyProgress>0?{...p,canopyProgress:0}:p),patches:next,spring,objects:{...s.objects,springCopies},world:{...s.world,trees,...(reeds.length?{reeds}:{}),
  ...(bambooBenches?{bambooBenches}:{})}};
 if(bambooBenches)checkBenchPlacements(s,world,benchIds);
 if(Object.keys(positions).length)checkCreekHabitat(s,world,Object.entries(positions).filter(([id,p])=>{
  const old=Obj.patch(s,id)??Trees.active(s).find(t=>t.id===id)??World.stoneShelf(s,id)??World.Reeds.at(s,id);
  return !old||p.x!==old.x||p.y!==old.y;
 }).map(([,p])=>p),shelves);
 let changedMeadowTree=false;
 for(const t of planted){
  const old=priorTrees.get(t.id),sameSpot=old?.x===t.x&&old?.y===t.y;
  const error=Trees.spotError(s,t,sameSpot);if(error)throw Error(error);
  const footprint=Trees.extent(t),trunk=Trees.trunk(t);
  if(!sameSpot&&World.inside(s,t,World.meadowTreeBounds))changedMeadowTree=true;
  if(planted.some(q=>q!==t&&Trees.plantingOverlap(t,q))||
    objects.some(q=>Math.hypot((q.x-t.x)/(trunk.rx+.10),(q.y-t.y)/(trunk.ry+.045))<1)||
    s.shelters.facilities.some(f=>World.boxesOverlap(footprint,Sh.setupBounds(f)))||
    ruinFootprint&&World.boxesOverlap(footprint,ruinFootprint)||
    World.shelfDrafts(s,positions).some(q=>World.boxesOverlap(footprint,World.shelfBounds(q))))
   throw Error('나무 줄기와 다른 사물 사이를 비워주세요.');
 }
 if(changedMeadowTree)checkMeadowPassage(world);
 const entrance=Space.socket(world,'shelter');
 if(!Space.route(world,entrance,entrance))
  throw routeIssue('샘터와 쉼터로 이어지는 길을 비워주세요.','기본 쉼터 입구',entrance);
 const approaches=Sh.springApproaches(world,Space);
 for(const shelf of shelves){
  for(const slot of [1,2]){
   const seat=World.shelfSeat(shelf,slot);
   if(!Space.walkable(world,seat)||!Space.route(world,entrance,seat))
    throw routeIssue('돌 선반에 올라갈 길을 비워주세요.','돌 선반 자리 '+slot,seat);
  }
 }
 let routePreview=null;
 for(const {id,point} of [...approaches,...next.filter(p=>p.id!=='shelter').map(p=>({id:p.id,point:Space.socket(world,p.id)}))]){
  const path=Space.route(world,entrance,point);
  if(!path||id===previewRouteFor){
   const label=id==='spring'?'기본 샘터':Obj.kindOf(id)==='spring'?'샘터 '+id.at(-1):Obj.nameOf(id);
   if(!path)throw routeIssue('샘터와 쉼터로 이어지는 길을 비워주세요.',label,point??Obj.patch(world,id));
   routePreview={kind:'passage',status:'open',valid:true,label,entrance:point,path:[entrance,...path]};
  }
 }
 checkShelterAccess(s,world,approaches);
 for(const pet of s.individuals)if(pet.active&&Space.walkable(s,pet)&&!Space.walkable(world,pet))throw Error('친구가 있는 자리를 비워주세요.');
 const bambooSpring=springDraft?bambooSpringPlacement(world,springDraft):undefined;
 return {patches:next,springs,shelves,trees,reeds,ferns,routePreview,bambooSpring,bambooBenches};
}
function routeIssue(text,label,point){
 const error=new Error(text);
 error.routeImpact={kind:'passage',status:'blocked',label,blockedEntrance:point&&{x:point.x,y:point.y}};
 return error;
}
function checkShelterAccess(s,next,approaches=Sh.springApproaches(next,Space)){
 s=World.withOwnedAreas(s);next=World.withOwnedAreas(next);
 let before;
 for(const f of next.shelters.facilities){
  if(f.base)continue;
  const door=Sh.entry(f),connected=(world,list)=>list.some(({point})=>Space.route(world,point,door));
  if(!connected(next,approaches)&&connected(s,before??=Sh.springApproaches(s,Space))){
   const label=Sh.name(f)+' 입구';
   throw routeIssue('입구에서 샘터까지 이어지는 통로를 비워주세요.',label,door);
  }
 }
}
function placementIssue(text,point){
 const error=new Error(text);
 if(point)error.point={x:point.x,y:point.y};
 return error;
}

function checkCreekHabitat(s,next,points=[],shelves=[]){
 if(!World.streamPreviewOpen(s))return;
 const conflict=CreekNeighbors.fixedSites(s).find(site=>
  points.some(p=>Space.distance(site,p)<.11)||
  shelves.some(shelf=>World.inside(s,site,World.shelfBounds(shelf))))??CreekNeighbors.displaced(s,next);
 if(conflict)throw placementIssue(CreekNeighbors.collisionText(conflict),conflict);
}

function shapeBrook(s,curve){
 if(!World.brookMovable(s))throw Error('숲에 놓인 젖은 돌을 선택해 주세요.');
 const q=World.brookStone(s);
 if(!World.validBrookCurve(curve)||World.brookMouth(s,q,curve).y<q.y+.16)
  throw Error('합류점을 돌에서 조금 더 멀리 놓아 주세요.');
 const {u,v,a,b,dx}=curve;
 World.creekClue(s).curve=dx===undefined?{u,v,a,b}:{u,v,a,b,dx};
 return s;
}
// Check the outlet in the current edit, which can differ from the saved one.
function validateBrookSource(s,positions,curve){
 if(!World.validBrookCurve(curve))throw Error('물길 모양을 확인해 주세요.');
 return checkBrookClearance(s,positions,false,curve);
}
function checkBrookClearance(s,positions,restore=false,curve){
 if(!Object.keys(positions).length)return;
 const moving=Object.hasOwn(positions,World.BROOK_ID);
 if(!World.brookMovable(s)&&!(restore&&World.storedBrook(s))){
  if(moving&&World.storedBrook(s))throw Error('젖은 돌을 보관함에서 먼저 꺼내 주세요.');
  if(moving)throw Error('시냇가가 열린 뒤 젖은 돌을 옮길 수 있어요.');
  return;
 }
 const p=moving?positions[World.BROOK_ID]:World.brookStone(s);
 if(!World.validStone(p))throw Error('남쪽 숲에서 시냇가로 이어지는 땅에 놓아 주세요.');
 const {x,y}=p;
 if(moving){
  if(World.brookMouth(s,p,curve).y<y+.16||World.inStream(s,p))throw Error('시냇물에서 조금 더 위쪽에 놓아 주세요.');
  if(s.shelters.facilities.some(f=>World.boxesOverlap(Sh.setupBounds(f),World.brookBounds(p))))
   throw Error('쉼터 입구와 젖은 돌 사이를 비워 주세요.');
 }
 const close=(v,w,h)=>Math.abs(x-v.x)<w&&Math.abs(y-v.y)<h;
 // Check only changed items unless the source itself moves. Existing gardens
 // may have an older decoration near the original, previously fixed stone.
 const {patches,springs}=objectDrafts(s,positions);
 if([...patches,...springs,...World.shelfDrafts(s,positions)].some(v=>
    (moving||positions[Obj.objectId(v)])&&close(v,.16,.078))||
    Trees.drafts(s,positions).some(v=>!v.stored&&(moving||positions[v.id])&&close(v,.105,.064)))
  throw Error('젖은 돌과 나무나 다른 사물 사이를 비워 주세요.');
 if(moving)return {x,y};
}
function validateLayout(s,positions,previewRouteFor){
 if(checkBrookClearance(s,positions)){
  positions={...positions};delete positions[World.BROOK_ID];
  if(!Object.keys(positions).length)return s.patches;
 }
 const {ordinary,decor}=splitDecor(positions);
 const placing=Object.keys(decor).length>0;
 const placed=placing?checkDecor(s,positions,decor,true):[];
 if(placing&&!Object.keys(ordinary).length)return s.patches;
 if(Object.keys(ordinary).length&&BambooDecor.records(s).some(p=>!p.stored))
  checkDecorClearance(s,[...bambooFootprints(s,positions),...meadowDecorBlocks(s,positions)],BambooDecor.sites(s,positions));
 const plan=layoutPlan(placing?withDecorDraft(s,placed):s,ordinary,true,previewRouteFor);
 return previewRouteFor?plan.routePreview:plan.patches;
}
function splitDecor(positions){
 const ordinary={},decor={};
 for(const [id,point] of Object.entries(positions))(BambooDecor.spec(id)?decor:ordinary)[id]=point;
 return {ordinary,decor};
}
function meadowDecorBlocks(s,positions={}){
 if(!World.areaOpen(s,'meadow'))return [];
 const {patches,springs}=objectDrafts(s,positions);
 const ordinary={...s,patches,objects:{...s.objects,springCopies:springs.filter(p=>Obj.objectId(p)!=='spring')},
  spring:springs.find(p=>Obj.objectId(p)==='spring')??s.spring,
  world:{...s.world,trees:Trees.drafts(s,positions)}};
 return meadowObstructions(ordinary,undefined,undefined,positions);
}
function checkDecor(s,positions,decor,purchase,restore=false){
 const blocks=bambooFootprints(s,positions);
 const meadow=Object.keys(decor).some(id=>BambooDecor.spec(id).region==='meadow');
 if(meadow)blocks.push(...meadowDecorBlocks(s,positions));
 const neighbors=BambooDecor.sites(s,positions);
 for(const p of World.BambooFerns.drafts(s,positions))if(!p.stored&&!p.dormant&&World.BambooFerns.slot(p.id)<=44)
  blocks.push({id:p.id,x0:p.x-.025,x1:p.x+.025,y0:p.y-.015,y1:p.y+.015});
 for(const p of BambooGrove.logs(s))blocks.push({id:p.id,x0:p.x-.14,x1:p.x+.14,y0:p.y-.035,y1:p.y+.035});
 for(const p of BambooGrove.stems(s))if(p.a==='shelter-rock.webp')
  blocks.push({x0:p.x-p.w*.45,x1:p.x+p.w*.45,y0:p.y-p.h*.24,y1:p.y+p.h*.06});
 const fixed=meadow?blocks.concat(Silvergrass.plants(s).map(p=>({id:p.id,...Silvergrass.footprint(p)}))):blocks;
 const reserved=new Set();
 const placed=Object.entries(decor).map(([id,point])=>{
  const restoring=restore==='mixed'?BambooDecor.records(s).some(p=>p.id===id&&p.stored):restore;
  const placed=BambooDecor.check(s,id,point,BambooDecor.typeOf(id)===BambooDecor.ROOF?blocks:fixed,neighbors,purchase,restoring,reserved);
  reserved.add(id);
  return placed;
 });
 if(placed.some(p=>BambooDecor.spec(p.id).region==='meadow'&&(BambooDecor.isBarrier(p.id)||BambooDecor.typeOf(p.id)===BambooDecor.ROOF))){
  const next=withDecorDraft(s,placed);
  if(s.individuals.some(p=>p.active&&!p.mounted&&Space.walkable(s,p,p.id)&&!Space.walkable(next,p,p.id)))
   throw Error('친구가 있는 자리를 비워주세요.');
  checkMeadowPassage(next);
 }
 return placed;
}
function decorDraft(s,placed,region){
 const pending=new Map(placed.filter(p=>BambooDecor.spec(p.id).region===region).map(p=>[p.id,p]));
 const active=BambooDecor.records(s,region).map(p=>{
  const draft=pending.get(p.id);
  pending.delete(p.id);
  return draft??p;
 });
 return [...active,...pending.values()];
}
function withDecorDraft(s,placed){
 const world={...s.world};
 for(const region of new Set(placed.map(p=>BambooDecor.spec(p.id).region))){
  const key=BambooDecor.bags[region];
  world[key]={...world[key],items:decorDraft(s,placed,region)};
 }
 return {...s,world};
}
function placeDecor(s,placed){
 Social.invalidate(s);
 for(const region of new Set(placed.map(p=>BambooDecor.spec(p.id).region)))
  BambooDecor.state(s,region).items=decorDraft(s,placed,region);
 if(placed.some(p=>BambooDecor.spec(p.id).region==='lower'))BambooDecor.afterPlacement(s,event,placed.filter(p=>BambooDecor.spec(p.id).region==='lower').at(-1));
 BambooDecor.completeMeadowStarter(s,placed,event);
 const d=s.firstDay?.trail?.discovery;
 if(d&&placed.some(p=>BambooDecor.family(p.id)==='gravel'))d.explored??=s.worldTick;
}
function planPebbleRestore(s,points){
 const ids=new Set();
 for(const {id} of points){
  if(BambooDecor.typeOf(id)!==BambooDecor.PEBBLES||ids.has(id))throw Error('보관함의 징검돌을 다시 확인해 주세요.');
  ids.add(id);
 }
 const neighbors=[...BambooDecor.sites(s),...points];
 return points.map(p=>BambooDecor.check(s,p.id,p,[],neighbors,false,true));
}
function restorePebbles(s,points){
 if(!points.length)return;
 const placed=planPebbleRestore(s,points);
 placeDecor(s,placed);
 s.layoutRevision++;
 event(s,'layout','작은 징검돌 '+placed.length+'개를 보관함에서 꺼냈어요.');
}
function planModulePlacement(s,points,anchor){
 const positions={};
 const family=BambooDecor.family(points[0]?.id??anchor?.id);
 if(anchor){
  if(!BambooDecor.isModule(anchor)||BambooDecor.family(anchor.id)!==family||
   !BambooDecor.records(s).some(p=>p.id===anchor.id&&!p.stored))throw Error('숲에 놓인 조각을 다시 골라 주세요.');
  positions[anchor.id]=anchor;
 }
 for(const p of points){
  if(!family||BambooDecor.family(p.id)!==family||!BambooDecor.isModule(p)||positions[p.id]||
   BambooDecor.records(s).some(q=>q.id===p.id&&!q.stored))throw Error('이어 놓을 조각을 확인해 주세요.');
  positions[p.id]=p;
 }
 const placed=checkDecor(s,positions,positions,true,'mixed'),cost=layoutCost(s,positions);
 const error=Sunlight.status(s,cost);
 if(error)throw Error(error);
 return {placed,cost};
}
// Validate a replacement with the old footprint removed. Never delete the
// original or debit the player until the new shape fits at this location.
function reshapeModule(s,id,type){
 const D=BambooDecor,old=D.records(s).find(p=>p.id===id&&!p.stored);
 if(!old||!D.moduleTypes(id).includes(type)||type===D.typeOf(id))throw Error('다른 모양을 골라 주세요.');
 const next=D.nextId(s,type);
 if(!next)throw Error('이 모양은 보유 한도에 도달했어요.');
 const region=D.spec(id).region,key=D.bags[region],bag=s.world[key];
 const check={...s,world:{...s.world,[key]:{...bag,items:bag.items.filter(p=>p!==old)}}};
 const positions={[next]:{x:old.x,y:old.y,turn:old.turn??0,flip:D.isBend(type)&&!!old.flip}};
 const [replacement]=checkDecor(check,positions,positions,true);
 const cost=Math.max(0,D.spec(type).price-D.spec(id).price);
 if(cost)Sunlight.spend(s,cost);
 Social.invalidate(s);
 bag.items[bag.items.indexOf(old)]=replacement;
 if(bag.firstTrail?.id===id)bag.firstTrail.id=next;
 s.layoutRevision++;
 return next;
}
function placeModules(s,points,anchor){
 if(!points.length)return;
 const {placed,cost}=planModulePlacement(s,points,anchor);
 Sunlight.spend(s,cost);
 placeDecor(s,placed);
 s.layoutRevision++;
 event(s,'layout','조각 '+points.length+'개를 이어 놓았어요.');
}
function checkDecorClearance(s,blocks,neighbors=BambooDecor.sites(s)){
 const decor=blocks.filter(b=>b.bambooDecor);
 if(!decor.length)return;
 const old=[...bambooFootprints(s),...meadowObstructions(s)];
 for(const box of decor)for(const other of blocks){
  if(other.pathSoil||other.id===box.id||other.sightlineOnly||!World.boxesOverlap(box,other)||BambooDecor.sharesPost(box,other,neighbors))continue;
  if(!old.some(a=>a.id===box.id&&old.some(b=>b.id===other.id&&World.boxesOverlap(a,b))))
   throw Error('꾸미기 사물과 간격을 두어 주세요.');
 }
}
function wildTreePlan(s,id,{x,y}){
 const positions={[id]:{x,y}};
 if(Trees.spotError(s,{id,x,y})||!Trees.growthStatus(s,id,positions)?.canMature)return null;
 // Keep the existing ground life accessible as the new trunk appears.
 const trunk=Trees.trunk({id,x,y}),near=q=>Math.hypot((q.x-x)/(trunk.rx+.012),(q.y-y)/(trunk.ry+.008))<1;
 if(Creatures.colonies(s).some(g=>near(g.nest))||s.objects.litter?.piles.some(p=>p.O>=1&&near(p))||
  AfterRain.groundPools(s).some(pool=>dist(pool.point,{x,y})<pool.radius+.06))return null;
 try{return layoutPlan(s,positions,true);}catch{return null;}
}
function plantWildTree(s,id,point){
 const plan=wildTreePlan(s,id,point);
 if(!plan)return false;
 // Existing paths check new trunks as they walk. Leave active care and social plans in place.
 s.world.trees=plan.trees.map(t=>t.id===id?{...t,origin:'squirrel',seedHistory:{x:point.x,y:point.y,buriedAt:point.buriedAt,emergedAt:s.worldTick}}:t);
 return true;
}
function layoutCost(s,positions){
 let cost=0;
 for(const id of Object.keys(positions)){
  const tree=Trees.kind(id);
  if(BambooDecor.spec(id)){if(!BambooDecor.records(s).some(p=>p.id===id))cost+=BambooDecor.spec(id).price;}
  else if(World.BambooFerns.is(id)&&!World.BambooFerns.all(s).some(p=>p.id===id))cost+=Sunlight.prices['bamboo-fern'];
  else if(World.Reeds.is(id)&&!World.Reeds.at(s,id))cost+=Sunlight.prices.reed;
  else if(tree&&!Trees.all(s).some(t=>t.id===id))cost+=Sunlight.prices[tree];
  else if(World.SHELF_IDS.includes(id)&&!World.stoneShelf(s,id))
   cost+=Sunlight.prices['stone-shelf'];
  else if((Obj.isCopy(id)||unplacedOriginal(s,id))&&!Obj.patch(s,id)&&!s.objects.stored?.some(p=>p.id===id)&&!Rec.starterGift(s,id))
   cost+=Sunlight.prices[Obj.kindOf(id)];
 }
 return cost;
}
function shelterCost(s,id,kind){
 if(kind==='copy'||kind==='add'&&!Sh.storedFor(s,kind,id))return Sunlight.prices.shelter;
 return 0;
}
// Recipe placements settle once in craftApply (ingredients) or buyFinished
// (sunlight). Keep inventory, terrain and ownership checks on both paths.
const RECIPE_PLACEMENT=Symbol('recipe placement');
function purchaseShelter(s,id,kind,point){
 const cost=shelterCost(s,id,kind);
 const error=Sunlight.status(s,cost);
 if(error)throw Error(error);
 Sh.build(s,id,kind,point);
 Sunlight.spend(s,cost);
 return s;
}
function layout(s,positions,options){
 const out=layoutCore(s,positions,options);
 // 첫 이끼 자리가 어느 길로든 놓이면 남은 선물 포기는 한 번만 정산한다.
 if(s.world.naturals?.starter===1&&(Obj.patch(s,'moss')||s.objects.stored?.some(p=>p.id==='moss')))FieldCraft.settleStarter(s);
 return out;
}
function layoutCore(s,positions,{purchase=false,brookCurve}={}){
 const point=brookCurve===undefined?checkBrookClearance(s,positions):validateBrookSource(s,positions,brookCurve);
 if(!point)return applyLayout(s,positions,purchase);
 const rest={...positions};delete rest[World.BROOK_ID];
 if(Object.keys(rest).length)applyLayout(s,rest,purchase);
 else s.layoutRevision++;
 World.creekClue(s).stone=point;
 if(brookCurve!==undefined)shapeBrook(s,brookCurve);
 return s;
}
function applyLayout(s,positions,purchase){
 const {ordinary,decor}=splitDecor(positions);
 const placing=Object.keys(decor).length>0;
 const placed=placing?checkDecor(s,positions,decor,purchase):[];
 if(placing&&!Object.keys(ordinary).length){
  if(purchase&&purchase!==RECIPE_PLACEMENT)Sunlight.spend(s,layoutCost(s,positions));
  placeDecor(s,placed);s.layoutRevision++;return s;
 }
 const {patches,springs,shelves,trees,reeds,ferns,bambooSpring,bambooBenches,onlyBenches}=layoutPlan(placing?withDecorDraft(s,placed):s,ordinary,purchase);
 if(purchase&&purchase!==RECIPE_PLACEMENT)Sunlight.spend(s,layoutCost(s,positions));
 if(placing)placeDecor(s,placed);
 positions=ordinary;
 if(bambooBenches)applyBenches(s,bambooBenches,Object.keys(positions).filter(BambooGrove.isBench));
 if(onlyBenches){s.layoutRevision++;event(s,'layout','대숲 쉼터의 배치를 바꿨어요.');return s;}
 if(bambooSpring)putBambooSpring(s,bambooSpring);
 if(onlyBambooSpring(positions)){
  s.layoutRevision++;
  event(s,'layout',BambooGrove.SPRING.name+' · 자리를 바꿨어요.');
  return s;
 }
 if(ferns.length)s.world.bambooFerns=ferns;
 if(onlyBambooFerns(positions)){
  s.layoutRevision++;
  return s;
 }
 if(reeds.length)s.world.reeds=reeds;
 if(onlyReeds(positions)){
  Social.invalidate(s);
  s.layoutRevision++;
  event(s,'layout','물가의 갈대 군락 자리를 정했어요.');
  return s;
 }
 for(const p of s.individuals){
  if(!p.stroll?.perch)continue;
  const t=trees.find(t=>t.id===p.perchTree),q=t&&Trees.perchEntry(t,s);
  if(!q||q.x!==p.stroll.x||q.y!==p.stroll.y)Trees.leavePerch(s,p);
 }
 Friendship.cancel(s);Social.invalidate(s);Obj.invalidate(s);s.neighbor.observed=0;
 // Release active tasks before applying positions so returned water and leaves stay in their original pools.
 const place=z=>{
  const saved=Obj.patch(s,Obj.objectId(z));
  return saved?Object.assign(saved,{x:z.x,y:z.y,...(z.flip===undefined?{}:{flip:z.flip})}):z;
 };
 const giftWater=Rec.starterGift(s,'moss')&&!Obj.patch(s,'moss')?patches.find(p=>p.id==='moss')?.S:0;
 if(giftWater)s.ledger.starterWater=(s.ledger.starterWater||0)+giftWater;
 const discovery=s.firstDay?.trail?.discovery;
 if(discovery&&s.recruitment.settled.length<2&&(positions.moss||positions.crevice)){
  const id=Rec.discoverySite(s);
  if(discovery.stones&&positions.crevice)discovery.stones.built=true;
  if(patches.some(z=>z.id===id)){
   delete discovery[id];delete discovery.contact;
   s.firstDay.trail.newPlace={id,after:s.worldTick+4,until:s.worldTick+120};
   event(s,'first-day',id==='moss'?'리들리가 이끼 향을 맡았어요.':discovery.stones?'리들리가 새로 생긴 바위틈을 살펴봐요.':'이끼 곁에 숨기 좋은 바위틈이 생겼어요.');
  }
 }else if(purchase&&s.firstDay?.trail&&s.worldTick<900&&!discovery){
  const fresh=patches.find(z=>['shade','rock','moss','crevice'].includes(Obj.kindOf(z.id))&&!Obj.patch(s,z.id));
  if(fresh)s.firstDay.trail.newPlace={id:fresh.id,until:s.worldTick+80};
 }
 s.patches=patches.map(place);
 const copies=springs.slice(1).map(place);
 place(springs[0]);
 if(copies.length)s.objects.springCopies=copies;
 if(trees.length)s.world.trees=trees;
 for(const {id,...placement} of shelves){
  if(id===World.SHELF_IDS[0])s.world.shelf=placement;
  else (s.world.shelfCopies??={})[id]=placement;
 }
 for(const p of s.individuals)delete p.motion;
 s.layoutRevision++;Obj.relayout(s);event(s,'layout',giftWater?'정원에 촉촉한 이끼를 놓았어요.':'정원의 자리를 바꿨어요. 물과 생활 기록은 그대로예요.');return s;
}
// 1.2.6 보관함 (user: "꾸미공간 오브젝트들 보관하기(월드에서 없애기) 기능 추가", "꾸미기 창에 보관함 기능"): moss, the sun rock, the leaf shade
// and the crevice can be put away and brought back. Put away, the object leaves the world (nobody uses it, nothing is drawn, no rain falls
// on it) and keeps its water in the 보관함; back out, it lands at its old spot or the nearest free one. The spring and the litter bed stay.
const STORABLE=Object.freeze(['moss','rock','shade','crevice']);
function storeTree(s,id){
 const t=Trees.active(s).find(q=>q.id===id);
 if(!t)throw Error('숲에 놓인 나무가 아니에요.');
 if(!World.areaContains(s,t))throw Error('나무가 있는 구역을 먼저 열어 주세요.');
 // SRS v2.40 HD-04: 밑동에 새싹이 자라는 나무는 보관하지 않는다.
 if(Rec.sproutsAt(s,id).length)throw Error('이 나무 밑동에서 새싹이 자라고 있어요. 새싹이 걸어 나온 뒤에 보관해 주세요.');
 Trees.assignPerch(s,id,null);
 t.stored=true;Friendship.cancel(s);s.layoutRevision++;event(s,'layout',Trees.name(id)+' · 보관함에 넣었어요.');return s;
}
function storeReed(s,id){
 const R=World.Reeds,reed=R.at(s,id);
 if(!reed)throw Error('숲에 심은 갈대 군락이 아니에요.');
 if(!World.areaContains(s,reed))throw Error('갈대가 있는 구역을 먼저 열어 주세요.');
 const {shellAt,...record}=reed;
 s.world.reeds=R.all(s).filter(r=>r.id!==id);
 s.world.storedReeds=[...R.stored(s),record];
 Social.invalidate(s);
 s.layoutRevision++;
 event(s,'layout',R.name(id)+' · 보관함에 넣었어요.');
 return s;
}
const storedReed=(s,id)=>World.Reeds.stored(s).find(r=>r.id===id);
function restoreReedPlan(s,reed,point){
 if(!World.areaContains(s,point))throw Error('닫힌 구역에는 갈대를 심을 수 없어요.');
 s=World.withOwnedAreas(s);
 const reeds=World.Reeds.plan(s,{[reed.id]:point},reed);
 const dry=World.streamDryState(s),next={...dry,world:{...dry.world,reeds}};
 checkCreekHabitat(dry,next,[point]);
 if(s.individuals.some(p=>p.active&&Space.walkable(dry,p)&&!Space.walkable(next,p)))
  throw Error('친구가 있는 자리를 비워주세요.');
 return reeds;
}
function storeBambooFern(s,id){
 const F=World.BambooFerns,fern=F.all(s).find(p=>p.id===id&&!p.stored&&!p.dormant);
 if(!fern||!World.areaOpen(s,'lower'))throw Error('대숲에 놓인 고사리를 선택해 주세요.');
 fern.stored=true;
 s.layoutRevision++;
 event(s,'layout',F.name(id)+' · 보관함에 넣었어요.');
 return s;
}
const storedBambooFern=(s,id)=>World.BambooFerns.all(s).find(p=>p.id===id&&p.stored);
function storeObject(s,id){
 if(id===World.BROOK_ID){
  if(!World.brookMovable(s))throw Error('시냇가를 연 뒤 숲에 놓인 젖은 돌을 선택해 주세요.');
  World.creekClue(s).stored=true;
  s.layoutRevision++;
  event(s,'layout','젖은 돌을 보관했어요. 시냇가는 그대로 열려 있어요.');
  return s;
 }
 if(BambooDecor.spec(id)){
  const p=BambooDecor.records(s).find(q=>q.id===id&&!q.stored);
  if(!p||!World.areaContains(s,p)||!World.areaOpen(s,BambooDecor.spec(id).region))throw Error('숲에 놓인 장식을 선택해 주세요.');
  Social.invalidate(s);
  p.stored=true;s.layoutRevision++;return s;
 }
 if(BambooGrove.isBench(id)){
  if(!BambooGrove.benchSites(s).some(p=>p.id===id))throw Error('숲에 놓인 쉼터를 선택해 주세요.');
  applyBenches(s,BambooGrove.benchRecords(s).map(p=>p.id===id?{...p,stored:true}:p),[id]);
  s.layoutRevision++;
  event(s,'layout',BambooGrove.benchDesign(id).name+' · 보관함에 넣었어요.');
  return s;
 }
 if(BambooGrove.isSpring(id)){
  if(!BambooGrove.springSite(s))throw Error('월드에 놓인 대나무 물받이를 선택해 주세요.');
  Object.assign(BambooGrove.springState(s),{stored:true,pouredAt:null});
  endBambooSpringVisits(s);
  s.layoutRevision++;
  event(s,'layout',BambooGrove.SPRING.name+' · 보관함에 넣었어요.');
  return s;
 }
 if(World.BambooFerns.is(id))return storeBambooFern(s,id);if(Trees.kind(id))return storeTree(s,id);if(World.Reeds.is(id))return storeReed(s,id);if(!STORABLE.includes(Obj.kindOf(id)))throw Error(id==='spring'?'샘터는 숲에 꼭 있어야 해요.':id==='litter'?'낙엽 자리는 거름이 모이는 곳이라 숲에 두어요.':'보관할 수 없는 자리예요.');const i=s.patches.findIndex(p=>p.id===id);if(i<0)throw Error('이미 보관함에 있어요.');
 if(!World.areaContains(s,s.patches[i]))throw Error('사물이 있는 구역을 먼저 열어 주세요.');
 Social.invalidate(s);Obj.invalidate(s);const [p]=s.patches.splice(i,1);(s.objects.stored??=[]).push(p);for(const q of s.individuals)delete q.motion;s.layoutRevision++;Obj.relayout(s);event(s,'layout',p.name+' · 보관함에 넣었어요. 물은 그대로 남아 있어요.');return s;}
function validateRestore(s,id,point){
 if(id===World.BROOK_ID){
  if(!World.storedBrook(s))throw Error('보관함에 젖은 돌이 없어요.');
  return checkBrookClearance(s,{[id]:point},true);
 }
 if(World.brookMovable(s)&&point&&World.inside(s,point,World.brookBounds(World.brookStone(s))))
  throw Error('젖은 돌에서 조금 떨어진 곳에 놓아 주세요.');
 if(!World.areaContains(s,point))throw Error('닫힌 구역에는 사물을 놓을 수 없어요.');
 if(BambooDecor.spec(id))return checkDecor(s,{[id]:point},{[id]:point},false,true);
 if(BambooGrove.isBench(id)){
  const bambooBenches=benchDrafts(s,{[id]:point},true);
  checkBenchPlacements(s,{...s,world:{...s.world,bambooBenches}},[id]);
  return bambooBenches;
 }
 keepBenchSpace(s,{[id]:point},springObjectId);
 if(BambooGrove.isSpring(id)){
  if(!BambooGrove.springObject(s)?.stored)throw Error('보관함에 없는 대나무 물받이예요.');
  bambooSpringPlacement(s,point);
  return;
 }
 if(World.BambooFerns.is(id)){
  if(!storedBambooFern(s,id))throw Error('보관함에 없는 고사리예요.');
  World.BambooFerns.check(s,point,id);
  if(bambooFootprints(s).some(box=>fernFootprint(s,point,box)))throw Error('다른 사물 아래를 피해 고사리 밑동을 놓아주세요.');
  return;
 }
 s=World.withOwnedAreas(s);
 const reed=storedReed(s,id);
 if(reed){restoreReedPlan(s,reed,point);return;}
 const tree=Trees.stored(s).find(t=>t.id===id);
 if(tree){
  const error=Trees.spotError(s,{...tree,...point,stored:false});
  if(error)throw Error(error);
  const trees=Trees.restoreDrafts(s,id,point);
  const trial={...s,world:{...s.world,trees}};
  checkCreekHabitat(s,trial,[point]);
  if(s.individuals.some(p=>p.active&&Space.walkable(s,p)&&!Space.walkable(trial,p)))
   throw Error('친구가 있는 자리를 비워주세요.');
  layoutPlan(trial,{});
  if(World.inside(s,point,World.meadowTreeBounds))checkMeadowPassage(World.streamDryState(trial));
  checkShelterAccess(World.streamDryState(s),World.streamDryState(trial));
  return;
 }
 const stored=s.objects?.stored?.find(p=>p.id===id);
 if(!stored)throw Error('보관함에 없는 자리예요.');
 if(!World.inside(s,point,World.decorInner(s,point,.08,.15,.08,.09)))throw Error('숲 가장자리 안쪽에 놓아주세요.');
 if(s.shelters.facilities.some(f=>World.inside(s,point,Sh.setupBounds(f))))throw Error('쉼터와 출입 공간을 비워주세요.');
 const trial={...s,patches:[...s.patches,{...stored,x:point.x,y:point.y,...(point.flip===undefined?{}:{flip:point.flip})}]};
 checkCreekHabitat(s,trial,[point]);
 if(s.individuals.some(p=>p.active&&Space.walkable(s,p)&&!Space.walkable(trial,p)))throw Error('친구가 있는 자리를 비워주세요.');
 shelfLayout(s,{},trial.patches,Obj.springs(s));
 validateLayout(trial,{});
 checkShelterAccess(World.streamDryState(s),World.streamDryState(trial));
}
function restoreSpot(s,id){
 if(id===World.BROOK_ID){
  const origin=World.storedBrook(s);
  if(!origin)throw Error('보관함에 젖은 돌이 없어요.');
  for(let ring=0;ring<=9;ring++)for(let k=0;k<(ring?12:1);k++){
   const angle=k*Math.PI/6;
   try{return validateRestore(s,id,{x:origin.x+.095*ring*Math.cos(angle),y:origin.y+.06*ring*Math.sin(angle)});}catch{}
  }
  return validateRestore(s,id,World.WET_STONE);
 }
 if(BambooDecor.spec(id)){
  const p=BambooDecor.records(s).find(q=>q.id===id&&q.stored);
  if(!p)throw Error('보관함에 없는 장식이에요.');
  const approach=BambooDecor.meadowStarter(s)?.id===id&&BambooDecor.meadowApproach(s);
  for(const q of [...(approach?[approach]:[]),p,...BambooDecor.candidates(s,p,id)]){
   try{validateRestore(s,id,q);return {x:q.x,y:q.y,...(approach===q?{turn:q.turn}:{})};}catch{}
  }
  throw Error('장식을 꺼낼 빈자리가 없어요.');
 }
 const tree=Trees.stored(s).find(t=>t.id===id);
 const reed=storedReed(s,id),fern=storedBambooFern(s,id);
 const spring=BambooGrove.isSpring(id)?BambooGrove.springObject(s):null;
 const bench=BambooGrove.isBench(id)?BambooGrove.benchRecords(s).find(p=>p.id===id&&p.stored):null;
 const item=tree||reed||fern||bench||(spring?.stored?spring:null)||s.objects?.stored?.find(p=>p.id===id);
 if(!item)throw Error('보관함에 없는 자리예요.');
 const treeView=tree&&(item.y>=World.meadowTreeBounds.y0||World.regionAt(s,item)==='north')?item:undefined;
 const spots=tree?[item,...Trees.candidates(s,Trees.kind(id),treeView)]:reed?[item,...World.Reeds.candidates(s,item)]:fern?[item,...World.BambooFerns.candidates(s,item)]:[item];
 if(!tree&&!reed&&!fern)for(let r=.06;r<=.9;r+=.06)for(let k=0;k<12;k++){
  const a=k/12*Math.PI*2;
  spots.push({x:(bench?.x??spring?.x??.5)+Math.cos(a)*r,y:(bench?.y??spring?.y??.55)+Math.sin(a)*r*.8});
 }
 for(const {x,y} of spots){
  try{validateRestore(s,id,{x,y});return {x,y};}catch{}
 }
 throw Error(tree?'나무를 꺼내 놓을 빈자리가 없어요.':'꺼내 놓을 빈자리가 없어요. 다른 사물을 조금 옮겨 주세요.');
}
function unstoreObject(s,id,point=restoreSpot(s,id)){
 const reed=storedReed(s,id);
 if(reed){
  s.world.reeds=restoreReedPlan(s,reed,point);
  const kept=World.Reeds.stored(s).filter(r=>r.id!==id);
  if(kept.length)s.world.storedReeds=kept;else delete s.world.storedReeds;
  Social.invalidate(s);
  s.layoutRevision++;
  event(s,'layout',World.Reeds.name(id)+' · 보관함에서 꺼냈어요.');
  return {x:point.x,y:point.y};
 }
 const restored=validateRestore(s,id,point);
 if(id===World.BROOK_ID){
  const b=World.creekClue(s);
  b.stone=restored;delete b.stored;
  s.layoutRevision++;
  event(s,'layout','젖은 돌을 다시 놓았어요.',{viewPoint:restored});
  return restored;
 }
 if(BambooDecor.spec(id)){
  placeDecor(s,restored);s.layoutRevision++;
  return {x:point.x,y:point.y};
 }
 if(BambooGrove.isBench(id)){
  applyBenches(s,restored,[id]);
  s.layoutRevision++;
  event(s,'layout',BambooGrove.benchDesign(id).name+' · 보관함에서 꺼냈어요.');
  return {x:point.x,y:point.y};
 }
 if(BambooGrove.isSpring(id)){
  putBambooSpring(s,bambooSpringPlacement(s,point));
  s.layoutRevision++;
  event(s,'layout',BambooGrove.SPRING.name+' · 보관함에서 꺼냈어요.');
  return {x:point.x,y:point.y};
 }
 const fern=storedBambooFern(s,id);
 if(fern){
  const {x,y,flip=fern.flip}=point;
  if(fern.x!==x||fern.y!==y)fern.planted=true;
  Object.assign(fern,{x,y,flip});delete fern.stored;
  s.layoutRevision++;
  event(s,'layout',World.BambooFerns.name(id)+' · 보관함에서 꺼냈어요.');
  return {x,y};
 }
 const {x,y,flip}=point,tree=Trees.stored(s).find(t=>t.id===id);
 const facing=flip===undefined?{}:{flip};
 if(tree){
  Object.assign(tree,{x,y,...facing});delete tree.stored;
  Friendship.cancel(s);s.layoutRevision++;
  event(s,'layout',Trees.name(id)+' · 보관함에서 꺼냈어요.');
  return {x,y};
 }
 const stored=s.objects.stored,index=stored.findIndex(p=>p.id===id);
 Social.invalidate(s);Obj.invalidate(s);
 const [p]=stored.splice(index,1);
 if(!stored.length)delete s.objects.stored;
 s.patches.push({...p,x,y,...facing});
 for(const z of s.individuals)delete z.motion;
 s.layoutRevision++;Obj.relayout(s);
 event(s,'layout',p.name+' · 보관함에서 꺼냈어요.');
 return {x,y};
}
function carryPlacement(s,id,point){
 const p=s.individuals.find(q=>q.id===id),f=s.mode==='game'&&(Sh.cover(s,point)||Sh.underArt(s,point));
 const reason=f&&Obj.shelterNeed(s,p);
 if(reason){
  const grown=Sh.desiredStage(p)!==Sh.stage(p),guest=grown?{...p,visualStage:Sh.desiredStage(p)}:p;
  const world=grown?{...s,individuals:s.individuals.map(q=>q===p?guest:q)}:s;
  const seat=Sh.seat(s,f,guest,q=>Sh.fits(f,guest,q)&&Space.placement(world,id,q,false,{meadow:true}).ok);
  if(seat)return {ok:true,...seat,shelterId:f.id,assist:reason};
  return {ok:false,message:Sh.room(s,f,guest)?'이 쉼터에 몸이 들어갈 빈자리가 없어요.':'쉼터가 가득 찼어요.'};
 }
 if(p?.active&&(s.weather.wind>=60||p.B<20))return {ok:false,message:'지금은 쉼터 안에만 내려놓을 수 있어요.'};
 return Space.placement(s,id,point,true,{meadow:true});
}
function stopFriendTasks(s,p){
 const id=p.id;
 for(const helper of s.individuals){
  const task=helper.skill;
  if(task?.target===id&&(task.k==='brush'||task.k==='mend'||task.k==='climate'&&!task.applied)){
   Skills.stop(s,helper);delete helper.walkPlan;
  }
 }
 Skills.stop(s,p);Hangouts.stop(s,p);
}
function relocate(s,id,point,{assist=false}={}){
 const result=assist?carryPlacement(s,id,point):Space.placement(s,id,point,false,{meadow:true});
 if(!result.ok||assist&&!result.assist)throw Error(result.message||'지금은 쉼터에 도와줄 수 없어요.');
 const p=s.individuals.find(x=>x.id===id);
 Social.cancel(s,id);Boat.leaveForMove(s,p);Swim.cancel(s,id);AfterRain.cancel(s,id);
 stopFriendTasks(s,p);
 Obj.release(s,p,'move');Sh.release(p,s.worldTick);
 for(const key of ['stroll','walkPlan','guideTo','skillHold','sleepHere','braceHere','restSelf','shelterRequest'])delete p[key];
 if(s.shelters.nextGuest===id)delete s.shelters.nextGuest;
 p.x=result.x;p.y=result.y;
 const f=result.assist?Sh.facility(s,result.shelterId):Sh.cover(s,p);
 if(result.assist){
  p.shelter={phase:'restingInside',facilityId:f.id,x:p.x,y:p.y,units:Sh.units(p),since:s.worldTick,entered:s.worldTick,revision:f.revision};
  Obj.shelterRest(s,p,result.assist);
  p.playerShelterHelp={helpedAt:s.worldTick};
 }else if(f)p.shelter={phase:'entering',facilityId:f.id,x:p.x,y:p.y,units:Sh.units(p),since:s.worldTick,expires:s.worldTick+10,revision:f.revision,stalled:0};
 p.settleUntil=s.worldTick+1;
 p.motion={kind:'land',path:[{x:p.x,y:p.y}],distance:0,water:0,tick:s.worldTick};
 event(s,'move',p.name+' · 새로운 자리를 살펴봐요.',{individual:id});return s;
}
function needSouthernStream(s){
 if(!World.areaOpen(s,'creek'))throw Error('시냇가를 열면 물길을 편집할 수 있어요.');
}

function buyWaterwayKit(s){
 needSouthernStream(s);
 const count=World.streamKits(s);
 if(count===Number.MAX_SAFE_INTEGER)throw Error('키트를 먼저 사용해 주세요.');
 Sunlight.spend(s,Sunlight.prices['stream-kit']);
 s.world.streamKits=count+1;
 return s;
}

function previewWaterway(s,draft){
 needSouthernStream(s);
 if(!Waterway.selectablePoints(draft?.points))throw Error('물길 배치를 확인해 주세요.');
 const previous=World.streamLayout(s);
 const layout=Waterway.withPoints(previous,draft.points);
 if(Waterway.samePoints(previous,layout))throw Error('바뀐 물길이 없어요.');
 return checkedWaterway(s,layout);
}

function friendTravelInfo(s,p){
 if(!p?.active||p.mounted||p.motion?.tick!==s.worldTick||['held','land'].includes(p.motion.kind))return null;
 const motion=p.motion,goal=motion.destination,f=Sh.facility(s,p.shelter?.facilityId),task=p.objectTask,stroll=p.stroll;
 const point=World.inside(s,goal,World.accessTravelBounds(s))&&!motion.arrived&&!motion.shelterQueue&&Space.distance(p,goal)>.001?goal:null;
 let note='';
 if(motion.shelterQueue)note='쉼터 입구가 비길 기다려요.';
 else if(World.streamClosed(s)&&(motion.floodBlocked||point&&p.creekRouteChange)){
  note=point&&p.creekRouteChange&&Space.distance(p.creekRouteChange.point,point)>.04?
   '징검다리가 잠겨 다른 자리로 가고 있어요.':'징검다리가 잠겨 반대편 길이 막혔어요.';
 }
 else if(p.shelter?.phase==='waitingOutside')note=p.shelter.waitReason==='path'?'쉼터에 갈 수 있는 길을 찾고 있어요.':'들어갈 수 있는 쉼터 자리를 기다려요.';
 else if(motion.passageWait||motion.passageYield)note='좁은 길에서 친구가 먼저 지나가도록 기다려요.';
 else if(p.objectWait?.reason==='capacity')note='다른 친구가 자리를 비우길 기다려요.';
 const object=task?.object;
 const name=f?(p.shelter.phase==='exiting'?'쉼터 바깥':Sh.name(f)):
  object&&Space.distance(task,goal??task)<.02?(object==='spring'?'기본 샘터':Obj.kindOf(object)==='spring'?'샘터 '+object.at(-1):Obj.nameOf(object)):
   Obj.regionalLabel(p)??(stroll?.creek?CreekNeighbors.caption(stroll.creek):stroll?.windMeadow?'바람 들판':stroll?.lake?'호숫가':stroll?.shelf?'돌 선반':stroll?.perch?Trees.name(stroll.perch):null);
 return note||point?{note,point,label:name||'목적지'}:null;
}

function setWaterway(s,draft){
 needSouthernStream(s);
 if(!World.streamKits(s))throw Error('꾸미기에서 물길 커스텀 키트를 구입해 주세요.');
 const fitted=previewWaterway(s,draft);
 applyWaterway(s,fitted);
 s.world.streamKits--;
 return s;
}

function saveWaterwayPreset(s,slot,draft){
 needSouthernStream(s);
 const saved=World.streamLayout(s);
 if(!Waterway.presetSlots.includes(slot)||!Waterway.selectablePoints(draft?.points))throw Error('보관할 물길 배치안을 확인해 주세요.');
 const shape=Waterway.presetShape(draft.points,saved.bank);
 if(Waterway.crossedBank(Waterway.geometry({...shape,objects:[]})))throw Error('굽이를 조금 펴서 물가 선이 서로 겹치지 않게 해 주세요.');
 (s.world.waterwayPresets??={})[slot]=shape;
 return s;
}

function crossingLayout(s,point,id){
 needSouthernStream(s);
 const saved=World.streamLayout(s),objects=saved.objects;
 const crossings=World.streamCrossings(s),stored=World.storedStreamCrossings(s);
 if(id&&![...crossings,...stored].some(p=>p.id===id))throw Error('징검다리를 찾지 못했어요.');
 const slot=id||World.nextStreamCrossing(s);
 if(!slot)throw Error('징검다리를 더 놓을 자리가 없어요.');
 return {slot,layout:{...saved,objects:[...objects.filter(p=>p.id!==slot),{id:slot,kind:'stepping-stones',x:point.x,y:point.y}]}};
}

function sameCreekPosition(a,b){return !!a&&!!b&&Space.distance(a,b)<.0005;}
function creekFacing(s,id,flip){
 if(flip===undefined||CreekNeighbors.flipped(s,id)===flip)return s;
 const flips={...s.world.creekFlips};
 if(flip)flips[id]=true;else delete flips[id];
 if(Object.keys(flips).length)s.world.creekFlips=flips;else delete s.world.creekFlips;
 return s;
}
function checkCreekFacing(point){
 if(point.flip!==undefined&&typeof point.flip!=='boolean')throw Error('시냇가 사물 방향을 확인해 주세요.');
}

function firstBridgeDue(s){
 return !!s.firstDay?.trail?.discovery&&
  !World.southScrollOpen(s)&&World.areaOpen(s,'creek')&&!s.world.adminClosedAreas?.includes('meadow');
}
function previewStreamCrossing(s,point,id){
 if(!id&&s.firstDay?.trail?.discovery&&!World.southScrollOpen(s)&&!firstBridgeDue(s))
  throw Error(regionUnlock(s,'meadow').waiting||'시냇가로 이어지는 길을 먼저 열어 주세요.');
 if(!Number.isFinite(point?.x)||!Number.isFinite(point?.y))throw Error('물길 위에 징검다리를 놓아주세요.');
 checkCreekFacing(point);
 needSouthernStream(s);
 const before=World.streamCrossings(s).find(p=>p.id===id);
 if(point.flip!==undefined&&sameCreekPosition(before,point))return World.streamLayout(s);
 const {layout,slot}=crossingLayout(s,point,id);
 if(Waterway.projection(World.streamGeometry(s).main,point)?.d>.14)
  throw Error('물길 가까이에 징검다리를 놓아주세요.');
 return checkedWaterway(s,Waterway.normalise(layout),slot);
}

function placeStreamCrossing(s,point,id,source){
 const fitted=previewStreamCrossing(s,point,id);
 const slot=id??World.nextStreamCrossing(s);
 if(!id){
  if(source!==RECIPE_PLACEMENT)Sunlight.spend(s,Sunlight.prices['stream-crossing']);
 }
 else{
  const before=World.streamGeometry(s).crossings.find(p=>p.id===id),after=fitted.objects.find(p=>p.id===id);
  if(sameCreekPosition(before,after)){
   if(point.flip!==undefined&&point.flip!==CreekNeighbors.flipped(s,id))return creekFacing(s,id,point.flip);
   throw Error('바뀐 위치가 없어요.');
  }
  const stored=World.storedStreamCrossings(s);
  if(stored.some(p=>p.id===id))s.world.storedCrossings=stored.filter(p=>p.id!==id);
 }
 applyWaterway(s,fitted);
 if(firstBridgeDue(s))unlockArea(s,'meadow');
 return creekFacing(s,slot,point.flip);
}

function storeStreamCrossing(s,id){
 needSouthernStream(s);
 const before=World.streamLayout(s),bridge=World.streamCrossings(s).find(p=>p.id===id);
 if(!bridge)throw Error('보관할 징검다리를 찾지 못했어요.');
 const layout=checkedWaterway(s,{...before,objects:before.objects.filter(p=>p.id!==id)},id);
 s.world.storedCrossings=[...World.storedStreamCrossings(s),{id,x:bridge.x,y:bridge.y}];
 return applyWaterway(s,layout);
}

function previewCreekProp(s,point,id,stand){
 needSouthernStream(s);
 if(!Number.isFinite(point?.x)||!Number.isFinite(point?.y))throw Error('옮길 위치를 골라 주세요.');
 checkCreekFacing(point);
 const before=id===CreekNeighbors.FALL?World.streamGeometry(s).fixtures.find(p=>p.id===id):CreekNeighbors.at(s,id);
 if(point.flip!==undefined&&sameCreekPosition(before,point)){
  const record=CreekNeighbors.records(s).find(p=>p.id===id);
  return {pose:CreekNeighbors.placementPose(s,before,record),facingOnly:true};
 }
 const saved=World.streamLayout(s);
 if(CreekNeighbors.kind(id)){
  const {pin,pose}=CreekNeighbors.bankPlacement(s,id,point,stand);
  if(CreekNeighbors.isPurchasedId(id)){
   const type=CreekNeighbors.kind(id),records=CreekNeighbors.records(s),old=records.find(p=>p.id===id);
   if(!old&&CreekNeighbors.nextId(s,type)!==id)throw Error('이 시냇가 사물은 더 놓을 자리가 없어요.');
   const record={id,...pin,...(type===CreekNeighbors.BALSAM?{plantedAt:old?.plantedAt??s.worldTick}:{})};
   return {decor:old?records.map(p=>p.id===id?record:p):[...records,record],
    pose:CreekNeighbors.placementPose(s,pose,record),purchase:!old};
  }
  if(!Object.hasOwn(CreekNeighbors.HABITATS,id))throw Error('꾸미기에서 새로 심을 포기를 골라 주세요.');
  const banks=Waterway.bankPins({...s.world.creekBanks,[id]:pin});
  return {banks,pose};
 }
 if(id!=='stream-fall')throw Error('옮길 시냇가 사물을 찾지 못했어요.');
 const anchor=Waterway.projection(World.streamGeometry(s).main,point);
 if(!anchor||anchor.d>.14)throw Error('폭포는 물길 위에 놓아 주세요.');
 const draft={...saved,objects:saved.objects.map(p=>p.id===id?{id,kind:p.kind,x:anchor.x,y:anchor.y}:p)};
 const layout=checkedWaterway(s,Waterway.normalise(draft),id);
 const pose=Waterway.geometry(layout).fixtures.find(p=>p.id===id);
 return {layout,pose};
}

function moveCreekProp(s,point,id,source){
 const {layout,banks,decor,pose,purchase,facingOnly}=previewCreekProp(s,point,id);
 const before=id==='stream-fall'?World.streamGeometry(s).fixtures.find(p=>p.id===id):CreekNeighbors.at(s,id);
 if(facingOnly||sameCreekPosition(before,pose)){
  if(point.flip!==undefined&&point.flip!==CreekNeighbors.flipped(s,id))return creekFacing(s,id,point.flip);
  throw Error('바뀐 위치가 없어요.');
 }
 if(banks||decor){
  if(purchase&&source!==RECIPE_PLACEMENT)Sunlight.spend(s,Sunlight.prices[CreekNeighbors.kind(id)]);
  Social.invalidate(s);
  if(banks){
   s.world.creekBanks=banks;
   if(s.world.storedCreekBanks?.some(p=>p.id===id)){
    const stored=s.world.storedCreekBanks.filter(p=>p.id!==id);
    if(stored.length)s.world.storedCreekBanks=stored;else delete s.world.storedCreekBanks;
   }
  }else s.world.creekDecor=decor;
  s.layoutRevision++;
  return creekFacing(s,id,point.flip);
 }
 applyWaterway(s,layout);
 return creekFacing(s,id,point.flip);
}

function storeCreekProp(s,id){
 needSouthernStream(s);
 const items=CreekNeighbors.records(s);
 if(id===CreekNeighbors.FALL){
  const layout=World.streamLayout(s);
  if(layout.objects.some(p=>p.id===id&&!p.stored)){
   return applyWaterway(s,{...layout,objects:layout.objects.map(p=>p.id===id?{...p,stored:true}:p)});
  }
 }
 const bank=Object.hasOwn(CreekNeighbors.HABITATS,id)&&CreekNeighbors.at(s,id);
 const item=items.find(p=>p.id===id&&!p.stored);
 if(!bank&&!item)throw Error('보관할 시냇가 사물을 찾지 못했어요.');
 Social.invalidate(s);
 if(bank)s.world.storedCreekBanks=[...CreekNeighbors.storedBanks(s),{id,x:bank.x,y:bank.y}];
 else s.world.creekDecor=items.map(p=>p.id===id?{...p,stored:true}:p);
 s.layoutRevision++;
 return s;
}

function checkMeadowPassage(s){
 const {approach,rest}=World.WIND_MEADOW;
 const ruin=World.meadowRuin(s),stops=ruin?[approach,ruin,rest]:[approach,rest];
 for(let i=1;i<stops.length;i++)if(!Space.route(s,stops[i-1],stops[i]))
  throw Error('친구들이 고원에서 걸어갈 길을 비워주세요.');
}

function previewMeadowRuin(s,point){
 if(!World.areaOpen(s,'meadow'))throw Error('바람 들판을 먼저 열어주세요.');
 if(!World.inside(s,point,World.MEADOW_RUIN_BOUNDS))throw Error('잔해는 바람 들판 안쪽에 놓아주세요.');
 if(point.flip!==undefined&&typeof point.flip!=='boolean')throw Error('고성 아치 방향을 확인해 주세요.');
 const ruin={...World.MEADOW_RUIN,x:point.x,y:point.y,flip:point.flip??!!World.meadowRuinRecord(s).flip};
 const footprint=World.meadowRuinFootprint(ruin);
 if(silvergrassClash(s,footprint))throw Error(silvergrassClashMessage);
 if(MeadowPuddles.active(s).some(p=>World.boxesOverlap(footprint,MeadowPuddles.footprint(p))))
  throw Error('고성 아치와 웅덩이 사이를 비워주세요.');
 if(Ruins.placed(s).some(p=>World.boxesOverlap(footprint,Ruins.footprint(p))))
  throw Error('다른 잔해와 간격을 두고 놓아주세요.');
 if(Trees.active(s).some(tree=>World.boxesOverlap(footprint,Trees.extent(tree))))
  throw Error('고성 아치와 나무 줄기 사이를 비워주세요.');
 const next={...s,world:{...s.world,meadowRuin:ruin}};
 if(s.individuals.some(p=>p.active&&Space.walkable(s,p,p.id)&&!Space.walkable(next,p,p.id)))
  throw Error('친구가 있는 자리를 비워주세요.');
 checkMeadowPassage(next);
 return ruin;
}

const meadowObstructions=Silvergrass.obstructions;
const silvergrassClash=(s,box)=>!box.grassShelter&&World.areaOpen(s,'meadow')&&Silvergrass.plants(s).some(p=>World.boxesOverlap(box,Silvergrass.footprint(p)));
const silvergrassClashMessage='심은 억새를 먼저 옮겨주세요.';
function previewSilvergrass(s,point,id,moving=false){
 const pose=Silvergrass.preview(s,point,id,moving),box=Silvergrass.footprint(pose);
 if(point.y<=World.MEADOW_EDGE.y1){
  if(point.y<World.SOUTH_STREAM.end&&(!Space.walkable(s,point)||SouthFerns.path(point)||
     SouthFerns.contact(point,SouthFerns.obstructions(s))==='behind'))
   throw Error('길과 사물 밑동을 피해 시냇물 건너편에 심어 주세요.');
  if(SouthFerns.selectable(s).some(q=>Space.distance(q,point)<SouthFerns.MOSS_GAP))
   throw Error('남쪽 숲 식물과 조금 떨어뜨려 주세요.');
 }
 if(meadowObstructions(s).some(p=>p.grassShelter?Silvergrass.contact(pose,[p])==='behind':World.boxesOverlap(p,box)))throw Error('다른 사물에서 조금 떨어뜨려 주세요.');
 return pose;
}
function placeSilvergrass(s,point,id){
 const pose=previewSilvergrass(s,point,id);
 if(!id)Sunlight.spend(s,Sunlight.prices.silvergrass);
 Silvergrass.place(s,pose,Env.calendar(s));
 return s;
}

function previewMeadowPuddle(s,point,id){
 const pose=MeadowPuddles.preview(s,point,id),box=MeadowPuddles.footprint(pose);
 if(silvergrassClash(s,box))throw Error(silvergrassClashMessage);
 const occupied=Ruins.placed(s).some(p=>World.boxesOverlap(box,Ruins.footprint(p)))||s.shelters.facilities.some(f=>Sh.polygon(f).some(q=>World.inside(s,q,box))||Sh.cover(s,pose))||
  Trees.active(s).some(tree=>World.boxesOverlap(box,Trees.extent(tree)));
 if(occupied)throw Error('쉼터와 나무 밑동을 피해서 놓아주세요.');
 return pose;
}

function moveMeadowPuddle(s,point,id){
 MeadowPuddles.move(s,previewMeadowPuddle(s,point,id));
 return s;
}

function ensureFortress(s){
 if(!World.areaOpen(s,'meadow'))return;
 if(!s.world.fortressRuins){
  // Keep existing layouts intact when the two side ruins first appear.
  const defaults=Ruins.types.map(id=>Ruins.pose(s,id));
  for(const p of defaults)Ruins.set(s,p,true);
  for(const p of defaults){
   const points=[p,...[-.14,.14,-.26,.26].flatMap(dy=>[0,-.15,.15].map(dx=>({x:p.x+dx,y:p.y+dy})))];
   for(const spot of points){
    try{
     Ruins.set(s,previewFortressRuin(s,spot,p.id));
     break;
    }catch(error){if(!(error instanceof Error))throw error;}
   }
  }
  s.layoutRevision++;
 }
}

function retireLegacyMeadowRuins(s){
 const retired='fortress-watch',oldShelter=f=>f.variant==='fortress-chamber';
 const chambers=[...s.shelters.facilities,...s.shelters.stored].filter(oldShelter);
 if(!Object.hasOwn(s.world.fortressRuins??{},retired)&&!chambers.length&&
  !Object.hasOwn(s.world.fortressVines??{},retired)&&!Object.hasOwn(s.world.fortressVines??{},'fortress-chamber'))return;
 delete s.world.fortressRuins?.[retired];
 delete s.world.fortressVines?.[retired];
 delete s.world.fortressVines?.['fortress-chamber'];
 const removed=new Set(chambers.map(f=>f.id));
 for(const p of s.individuals){
  if(p.stroll?.windbreak===retired){delete p.stroll;delete p.walkPlan;}
  if(removed.has(p.shelter?.facilityId)||removed.has(p.shelterRequest?.facilityId)){
   Obj.release(s,p,'layout');Sh.release(p,s.worldTick);
   delete p.shelterRequest;delete p.walkPlan;
   if(s.shelters.nextGuest===p.id)delete s.shelters.nextGuest;
  }else if(removed.has(p.bundleTrip?.facility))Bundle.cancel(s,p);
 }
 s.shelters.facilities=s.shelters.facilities.filter(f=>!removed.has(f.id));
 s.shelters.stored=s.shelters.stored.filter(f=>!removed.has(f.id));
 for(const f of chambers){
  delete s.placeMemories?.[f.id];
  const meal=f.compostMeal;
  if(!meal?.amount)continue;
  const compost=[...Litter.piles(s),...Obj.patchesOf(s,'litter')].sort((a,b)=>Space.distance(f,a)-Space.distance(f,b))[0];
  const shelter=s.shelters.facilities.find(q=>!q.compostMeal);
  if(compost)compost.U+=meal.amount;
  else if(shelter)shelter.compostMeal={amount:meal.amount,by:meal.by,at:meal.at,u:.55,v:.67};
  else s.objects.ledger.soil=(s.objects.ledger.soil??0)+meal.amount;
 }
 s.layoutRevision++;
}
function previewFortressRuin(s,point,id){
 const old=Ruins.pose(s,id);
 if(!old||!World.areaOpen(s,'meadow'))throw Error('바람 들판을 먼저 열어주세요.');
 if(!World.inside(s,point,Ruins.BOUNDS)||point.flip!==undefined&&typeof point.flip!=='boolean')
  throw Error('잔해는 바람 들판 안쪽에 놓아주세요.');
 const pose={...old,x:point.x,y:point.y,flip:point.flip??!!old.flip},box=Ruins.footprint(pose);
 delete pose.stored;
 if(silvergrassClash(s,box))throw Error(silvergrassClashMessage);
 if(meadowObstructions(s).some(q=>q.id!==id&&World.boxesOverlap(q,box)))
  throw Error('웅덩이·나무 밑동·다른 잔해를 비켜서 놓아주세요.');
 const next={...s,world:{...s.world,fortressRuins:{...s.world.fortressRuins}}};
 Ruins.set(next,pose);
 if(s.individuals.some(p=>p.active&&Space.walkable(s,p,p.id)&&!Space.walkable(next,p,p.id)))
  throw Error('친구가 있는 자리를 비워주세요.');
 checkMeadowPassage(next);
 return pose;
}
function moveFortressRuin(s,point,id){
 const pose=previewFortressRuin(s,point,id);
 if(s.individuals.some(p=>p.objectTask?.object===id&&p.objectArrived))throw Error('친구가 돌계단에서 내려온 뒤 옮겨주세요.');
 Ruins.set(s,pose);
 Social.invalidate(s);Obj.invalidate(s);s.layoutRevision++;
 return s;
}
function storeFortressRuin(s,id){
 const pose=Ruins.active(s,id);
 if(!pose)throw Error('보관할 고성 잔해를 찾지 못했어요.');
 if(s.individuals.some(p=>p.objectTask?.object===id&&p.objectArrived))throw Error('친구가 돌계단에서 내려온 뒤 보관해 주세요.');
 Ruins.set(s,pose,true);
 Social.invalidate(s);Obj.invalidate(s);s.layoutRevision++;
 return s;
}
function moveMeadowRuin(s,point){
 const ruin=previewMeadowRuin(s,point);
 Social.invalidate(s);
 s.world.meadowRuin=ruin;
 s.layoutRevision++;
 return s;
}

function storeMeadowRuin(s){
 const ruin=World.meadowRuin(s);
 if(!ruin)throw Error('보관할 고성 잔해를 찾지 못했어요.');
 Social.invalidate(s);
 s.world.meadowRuin={...ruin,stored:true};
 s.layoutRevision++;
 return s;
}

function waterwayObstruction(s,previous=null){
 const geometry=World.streamGeometry(s),old=previous&&World.streamGeometry(previous);
 const footprints=old&&new Map(Space.obstacles(s).map(p=>[p.id,p]));
 for(const p of [...s.patches,...Obj.springs(s),...Trees.active(s)]){
  const id=Obj.objectId(p),tree=Trees.kind(id),kind=Obj.kindOf(id);
  const groundScale=footprints&&['moss','litter'].includes(kind)?Obj.scale(s,id):0;
  const footprint=footprints&&(footprints.get(id)??(groundScale?{...p,rx:.10*groundScale,ry:.035*groundScale}:null));
  if(World.inStream(s,p)||
    footprint&&Waterway.coversFootprint(geometry,footprint)&&!Waterway.coversFootprint(old,footprint))
   return {point:p,name:tree?Trees.name(id):Obj.nameOf(id)};
  if(previous&&tree==='willow'&&Trees.spotError(s,p))
   return {point:p,message:'수양버들이 물가에서 멀어져요. 물길을 가까이 두거나 수양버들을 먼저 옮겨 주세요.'};
 }
 for(const p of s.shelters.facilities)if(World.streamCovers(s,Sh.setupBounds(p)))return {point:Sh.entry(p),name:Sh.name(p)};
 for(const p of World.stoneShelves(s))if(World.streamCovers(s,World.shelfBounds(p)))return {point:p,name:'돌 선반'};
 return null;
}

function streamCoversLayout(s){return !!waterwayObstruction(s);}

function checkCreekRoutes(s,next){
 const home=Space.socket(s,'shelter');
 const places=[
  ...s.individuals.filter(p=>p.active&&!p.mounted).map(p=>({point:p,id:p.id})),
  ...[...Obj.springs(s),...s.patches].map(p=>({point:Space.socket(s,Obj.objectId(p)),name:Obj.nameOf(Obj.objectId(p))})),
  ...s.shelters.facilities.map(f=>({point:Sh.entry(f),name:Sh.name(f)})),
  ...World.stoneShelves(s).flatMap(shelf=>[1,2].map(slot=>({point:World.shelfSeat(shelf,slot),name:'돌 선반'})))
 ];
 for(const {point,id,name} of places){
  if(!point||point.y<World.REGIONS.south.y0)continue;
  const from=id?point:home,to=id?home:point;
  if(Space.route(next,from,to,id)||!Space.route(s,from,to,id))continue;
  throw placementIssue(id?'친구가 돌아올 길이 막혀요. 양쪽 둑을 잇는 징검다리가 필요해요.':name+'까지 오갈 길을 남겨 주세요.',point);
 }
}

function checkedWaterway(s,draft,fixtureId){
 s=World.streamDryState(s);
 const previous=World.streamLayout(s),sameCurve=Waterway.samePoints(draft,previous);
 const proposed=Waterway.geometry(draft);
 if(!sameCurve&&Waterway.crossedBank(proposed))throw Error('굽이가 너무 급해 물가 선이 겹쳐요. 가까운 표시 사이를 벌려 주세요.');
 const layout=Waterway.snap(draft,proposed);
 if(!layout){
  const conflict=draft.objects.find(p=>!p.stored&&!proposed.fixtures.some(f=>f.id===p.id))??
   proposed.fixtures.find((p,i)=>proposed.fixtures.slice(0,i).some(q=>Space.distance(p,q)<.20));
  throw placementIssue('징검다리와 폭포가 겹치지 않고 양쪽 둑에 닿도록 놓아 주세요.',conflict);
 }
 if(sameCurve)layout.points=previous.points;
 const next={...s,world:{...s.world,waterway:layout},layoutRevision:s.layoutRevision+1};
 const geometry=World.streamGeometry(next);
 if(!sameCurve)for(const p of Silvergrass.plants(s))if(p.y<World.SOUTH_STREAM.end&&World.inStream(next,p))
  throw placementIssue('물길이 심은 억새와 겹쳐요. 억새를 먼저 옮겨 주세요.',p);
 try{World.Reeds.plan(next,{});}catch(error){
  if(!sameCurve&&error.point)throw placementIssue('갈대 군락이 얕은 물을 벗어나거나 징검다리와 겹쳐요. 물길이나 갈대를 옮겨 주세요.',error.point);
  throw error;
 }
 const wet=s.individuals.find(p=>p.active&&!p.mounted&&World.inStream(next,p)&&!World.streamStep(next,p));
 if(wet)throw placementIssue('친구가 서 있는 물가나 징검다리를 비워 주세요.',wet);
 if(!sameCurve){
  if(World.brookMovable(s)){
   const stone=World.brookStone(s);
   if(World.brookMouth(next,stone).y-stone.y<.16||World.inStream(next,stone))
    throw placementIssue('젖은 돌과 시냇물 사이를 비워 주세요. 돌을 먼저 옮길 수 있어요.',stone);
  }
  const blocked=waterwayObstruction(next,s);
  if(blocked)throw placementIssue(blocked.message??Rec.josa(blocked.name,'과','와')+' 물길이 겹쳐요. 물길을 옮기거나 사물을 먼저 옮겨 주세요.',blocked.point);
  const habitat=CreekNeighbors.curveConflict(s,next);
  if(habitat)throw placementIssue(CreekNeighbors.collisionText(habitat),habitat);
 }else if(fixtureId){
  const habitat=CreekNeighbors.displaced(s,next);
  if(habitat)throw placementIssue(CreekNeighbors.collisionText(habitat),habitat);
  const fixture=geometry.fixtures.find(p=>p.id===fixtureId);
  const close=fixture&&CreekNeighbors.fixedSites(s).find(p=>Space.distance(p,fixture)<.15);
  if(close)throw placementIssue(CreekNeighbors.collisionText(close),close);
 }
 for(const bridge of geometry.crossings){
  const {id,nodes}=bridge;
  if(fixtureId&&id!==fixtureId)continue;
  if(nodes.some((p,i)=>!Space.walkable(next,p)||(i>0&&!Space.segment(next,nodes[i-1],p))))
   throw placementIssue('양쪽 둑으로 걸어 나올 수 있는 곳에 징검돌을 놓아 주세요.',bridge);
 }
 if(!sameCurve||previous.objects.some(p=>p.id===fixtureId&&p.kind==='stepping-stones'))checkCreekRoutes(s,next);
 return layout;
}

function applyWaterway(s,layout){
 Social.invalidate(s);
 s.world.waterway=layout;
 s.layoutRevision++;
 for(const p of s.individuals){
  delete p.walkPlan;delete p.motion;
  if(p.stroll?.perch&&Trees.kind(p.perchTree)==='willow'){
   const t=Trees.active(s).find(tree=>tree.id===p.perchTree);
   if(t){
    const entry=Trees.perchEntry(t,s);
    if(entry.x!==p.stroll.x||entry.y!==p.stroll.y)Trees.leavePerch(s,p);
   }
  }
  if(p.stroll&&World.inStream(s,p.stroll)&&!World.streamStep(s,p.stroll))delete p.stroll;
 }
 return s;
}

function leaveFloodedStream(s,p){
 const g=World.streamGeometry(s),dry=World.streamDryState(s);
 const crossing=g.crossings.find(bridge=>Waterway.onStep({crossings:[bridge]},p));
 if(crossing){
  const {nodes}=crossing,ends=[nodes[0],nodes.at(-1)].sort((a,b)=>Space.distance(a,p)-Space.distance(b,p));
  for(const bank of ends){
   if(!Space.walkable(s,bank,p.id))continue;
   // Only a friend already on a crossing may use the dry stepping-stone graph to get off it.
   const motion=Space.travel(dry,p,bank,0,undefined,1.35);
   if(motion.distance>0)return motion;
   delete p.walkPlan;
  }
 }
 // Recovery for a position left off a bridge by a saved edit or a blocked bank.
 return stepToStreamBank(s,p,true);
}
function stepToStreamBank(s,p,flood){
 const bank=recoverStreamPosition(s,p,flood);
 if(bank){
  const from={x:p.x,y:p.y};
  Object.assign(p,bank);
  return {kind:'walk',path:[from,bank],distance:Space.distance(from,bank),duration:1};
 }
 return null;
}

function recoverStreamPosition(s,p,flood=false){
 const wet=flood?World.streamFlooded:World.inStream;
 if(!wet(s,p)||World.streamStep(s,p))return null;
 for(let r=.016;r<=.20;r+=.016)for(let i=0;i<24;i++){
  const a=i*Math.PI/12,q={x:p.x+Math.cos(a)*r,y:p.y+Math.sin(a)*r/Space.ASPECT};
  if(!wet(s,q)&&Space.walkable(s,q,p.id)&&!s.individuals.some(other=>
   other.active&&other.id!==p.id&&Space.distance(other,q)<.4*(Space.diameter(other)+Space.diameter(p))))return q;
 }
 return null;
}

function valid(s){
 const creekDays=s.world?.creekActivityDays;
 if(creekDays!==undefined&&(!Array.isArray(creekDays)||creekDays.length>2||
  creekDays.some((day,i)=>!Number.isSafeInteger(day)||day<0||day>regionDay(s)||i>0&&day<=creekDays[i-1])))
  throw Error('시냇가에서 지낸 날짜를 확인해 주세요.');
 const revisit=s.world?.meadowRevisitDay;
 if(revisit!==undefined&&(!Number.isSafeInteger(revisit)||creekDays?.length!==2||revisit<=creekDays[1]||revisit>regionDay(s)))
  throw Error('시냇가를 다시 찾아온 날짜를 확인해 주세요.');
 if(s?.restartBackupSlot!==undefined&&s.restartBackupSlot!==0&&s.restartBackupSlot!==1)
  throw Error('다시 시작 전 숲 기록을 확인해 주세요.');
 if(!s||s.schema!==1||s.app!=='ForestOfSpace'||s.rules!==RULES)throw Error('이 버전에서 읽을 수 있는 여백의 숲 백업이 아니에요.');
 const finite=(v,min=0,max=1e15)=>Number.isFinite(v)&&v>=min&&v<=max;
 World.validate(s);RockMoss.validate(s);WildPlants.validate(s);SouthFerns.validate(s);Ruins.validate(s);CreekNeighbors.validateDecor(s);CreekNeighbors.validateJournal(s);validateNeighborObservations(s);Trees.validate(s);SouthNeighbors.validateSeeds(s);Boat.validate(s);Swim.validate(s);AfterRain.validateGround(s);MeadowPuddles.validate(s);MeadowGobi.validate(s);Silvergrass.validate(s);BambooGrove.validateShoots(s);BambooGrove.validateCycle(s);BambooGrove.validateReplants(s);BambooGrove.validateSpring(s);BambooGrove.validateBenches(s);BambooDecor.validate(s);FieldCraft.validate(s);BambooLife.validate(s);const travel=World.travelBounds(s);
 if(s.rainHintSeen!==undefined&&typeof s.rainHintSeen!=='boolean')throw Error('첫 비 안내 기록을 확인해 주세요.');
 if(!finite(s.savedAt)||!finite(s.worldTick)||!Number.isInteger(s.worldTick)||!finite(s.layoutRevision)||!['game','landscape'].includes(s.mode)||typeof s.started!=='boolean')throw Error('시계 또는 모드 기록이 올바르지 않아요.');
 if(!s.weather||!['sun','cloud','rain','fog','snow'].includes(s.weather.kind)||!finite(s.weather.remaining,0,240)||!finite(s.weather.streak,1,2)||!finite(s.weather.intensity,0,100)||!finite(s.weather.wind,0,100)||!finite(s.weather.strongSeconds)||!finite(s.weather.transition,0,10)||!Number.isFinite(s.weather.lastRainEnd))throw Error('날씨 기록을 확인해 주세요.');
 for(const key of ['afterRainPlayedAt','afterRainSharedAt']){
  const tick=s.weather[key];
  if(tick!==undefined&&(!Number.isSafeInteger(tick)||!finite(tick,0,s.worldTick)))throw Error('비가 갠 뒤의 활동 기록을 확인해 주세요.');
 }
 if(!s.climate||['T','H','L'].some(k=>!finite(s.climate[k],0,100)))throw Error('기후 기록을 확인해 주세요.');
 if(!s.rng||['weather','behavior','neighbor'].some(k=>!finite(s.rng[k],0,4294967295)||!Number.isInteger(s.rng[k])))throw Error('난수 기록을 확인해 주세요.');
 /* 1.2.6 보관함: an object put away lives in s.objects.stored (with its water) instead of s.patches */const allPatches=[...(s.patches||[]),...(s.objects?.stored||[])];if(!s.patches||PATCHES.some(z=>(!s.firstDay?.starter||z.id==='shelter')&&!allPatches.some(p=>p.id===z.id))||new Set(allPatches.map(p=>p.id)).size!==allPatches.length||(s.objects?.stored||[]).some(p=>!STORABLE.includes(Obj.kindOf(p.id))))throw Error('정원 구역이 누락되었어요.');
 for(const p of allPatches){const def=PATCHES.find(x=>x.id===Obj.kindOf(p.id));if(!def||Object.keys(def).filter(k=>!['id','x','y','name'].includes(k)).some(k=>p[k]!==((def.id==='moss'&&k==='cap')?Obj.capacity(s,'moss'):def[k]))||!finite(p.S,0,p.cap)||!finite(p.W,0,p.pool)||!finite(p.O)||!finite(p.U)||!finite(p.rainTotal)||!finite(p.film,0,1))throw Error('정원 자원 기록이 올바르지 않아요.');}
 if(allPatches.some(p=>p.rainPocket!==undefined&&!finite(p.rainPocket,0,AfterRain.pocketCapacity(p.id)??-1)))throw Error('고인 빗물 기록을 확인해 주세요.');
 if(!s.spring||!finite(s.spring.x,.14,.86)||!finite(s.spring.y,.18,.84)||!finite(s.spring.water,0,Obj.capacity(s,'spring')))throw Error('샘터 기록을 확인해 주세요.');
 if(allPatches.some(q=>q.flip!==undefined&&typeof q.flip!=='boolean'))throw Error('사물 방향을 확인해 주세요.');
 validateLayout(s,{});
 if(!Array.isArray(s.individuals)||s.individuals.length<1||s.individuals.length>50||s.individuals.filter(p=>p.active).length>50||new Set(s.individuals.map(p=>p.id)).size!==s.individuals.length)throw Error('친구의 식별 기록이 올바르지 않아요.');
 for(const p of s.individuals){if(typeof p.id!=='string'||!/^[-A-Za-z0-9_]{1,100}$/.test(p.id)||typeof p.name!=='string'||p.name.length>40||!Social.supported.includes(p.species)||typeof p.active!=='boolean'||typeof p.mounted!=='boolean'||typeof p.drinkCycle!=='boolean'||!['wander','drink','rest','groom','feed','play'].includes(p.action)||!finite(p.x,travel.x0,travel.x1)||!finite(p.y,travel.y0,travel.y1)||!finite(p.actionSeconds,-10,1000)||!finite(p.wetSeconds)||!p.first)throw Error('친구 기록을 확인해 주세요.');
  const soilMeal=MeadowGobi.isPile(p.target)&&p.objectTask?.object===p.target&&p.objectTask.kind==='nutrition'&&MeadowGobi.hasPile(s,p.target);
  // 1.3.198: the tick a friend finishes a bamboo shoot, the shoot is gone while the errand still names it; the next
  // tick drops the errand. A record caught on that tick was refused ("이동 목적지가 올바르지 않아요").
  const bambooVisit=p.objectTask?.object===p.target&&
   (BambooGrove.isShoot(p.target)||BambooGrove.isLog(p.target));
  if(p.target!==null&&p.target!=='spring'&&!soilMeal&&!bambooVisit&&!PATCHES.some(z=>z.id===p.target)&&
   !((Obj.isCopy(p.target)||Obj.isPile(p.target)||p.target===Ruins.STEPS)&&Obj.patch(s,p.target)))
   throw Error('이동 목적지가 올바르지 않아요.');
  for(const k of ['B','energy','mood','nutrition','damage','burden'])if(!finite(p[k],0,100))throw Error('생활 상태가 범위를 벗어났어요.');
  if(p.tornLeaves!==undefined&&typeof p.tornLeaves!=='boolean')throw Error('잎손상 외형 기록을 확인해 주세요.');
  const help=p.playerShelterHelp;
  if(help!==undefined&&(!help||!Number.isSafeInteger(help.helpedAt)||!finite(help.helpedAt,0,s.worldTick)||
   help.greetedAt!==undefined&&(!Number.isSafeInteger(help.greetedAt)||!finite(help.greetedAt,help.helpedAt,s.worldTick))))
   throw Error('쉼터에 데려다준 기억을 확인해 주세요.');
  CreekNeighbors.validateRest(s,p);
  const routeChange=p.creekRouteChange;
  if(routeChange!==undefined&&(!routeChange||!Number.isSafeInteger(routeChange.tick)||routeChange.tick<0||routeChange.tick>s.worldTick||!World.inside(s,routeChange.point,travel)))
   throw Error('시냇가 이동 기록을 확인해 주세요.');
  if(p.rainSipAfter!==undefined&&(!Number.isSafeInteger(p.rainSipAfter)||!finite(p.rainSipAfter)))throw Error('빗물 마시기 대기 기록을 확인해 주세요.');
  if(p.next_personality_tick!==undefined&&!finite(p.next_personality_tick))throw Error('성격 연출 대기 기록을 확인해 주세요.');
  if(!finite(p.Q,0,20)||!finite(p.V,0,50)||!finite(p.xp,0,150)||!finite(p.growthSeconds,0,360)||p.rootedXp!==undefined&&!finite(p.rootedXp,0,Vit.ROOT_XP)||!p.personality||['a','c','e'].some(k=>![-1,0,1].includes(p.personality[k])))throw Error('성장 또는 성격 기록을 확인해 주세요.');
 }
 const firstDay=s.firstDay;
 if(firstDay!==undefined&&(!firstDay||typeof firstDay.followShown!=='boolean'||typeof firstDay.sunlightShown!=='boolean'||
    !Number.isInteger(firstDay.habitatSeconds)||!finite(firstDay.habitatSeconds,0,15)))throw Error('첫날 안내 기록을 확인해 주세요.');
 const starter=firstDay?.starter;
 if(firstDay?.trail!==undefined){
  const t=firstDay.trail;
  const d=t?.discovery;
  const b=d?.brook;
  if(b!==undefined&&(!b||!Number.isSafeInteger(b.since)||b.since<0||b.since>s.worldTick||
    b.moisture!==undefined&&(!Number.isFinite(b.moisture)||b.moisture<0||b.moisture>1)||
    b.stored!==undefined&&(b.stored!==true||b.opened==null)||
    b.curve!==undefined&&(b.opened==null||!World.validBrookCurve(b.curve))||
    b.stone!==undefined&&(b.opened==null||!World.validStone(b.stone))||
    b.shower!==undefined&&(b.wet==null||!Number.isSafeInteger(b.shower)||b.shower<b.wet||b.shower>s.worldTick)||
    b.runAt!==undefined&&(b.opened==null||!Number.isSafeInteger(b.runAt)||b.runAt<b.opened||b.runAt>s.worldTick)||
    b.side!==undefined&&b.side!==1&&b.side!==-1||
    !Number.isInteger(b.sweeps)||b.sweeps<0||b.sweeps>3||b.visited!==undefined&&b.visited!==true||
    [b.retry,b.opened,b.walkAfter,b.lookAt].some(x=>x!==undefined&&(!Number.isSafeInteger(x)||x<0))||
    b.opened!==undefined&&(b.opened>s.worldTick||b.wet==null||b.opened<b.wet)||
    b.lookAt!==undefined&&(b.wet==null||b.lookAt<b.wet||b.lookAt>s.worldTick)||
    b.wet!==undefined&&(!b.visited||!Number.isSafeInteger(b.wet)||b.wet<b.since||b.wet>s.worldTick||
     b.sweeps<3&&b.wet-b.since<2*Env.DAY_SECONDS)||
    b.flow!==undefined&&(!Number.isSafeInteger(b.flow)||b.wet==null||b.flow>s.worldTick||
      b.flow-b.since<900||Math.floor(b.flow/Env.DAY_SECONDS)<=Math.floor(b.wet/Env.DAY_SECONDS))))
   throw Error('남쪽 숲 물길 기록을 확인해 주세요.');
  if(d!==undefined&&(!d||typeof d!=='object'||Array.isArray(d)||
   d.leafSite!==undefined&&typeof d.leafSite!=='string'||
   [d.found,d.steps].some(q=>q!==undefined&&(!q||typeof q!=='object'||Array.isArray(q)))||
   Object.entries(d.found??{}).some(([k,v])=>!Object.hasOwn(Rec.combinations,k)||typeof v!=='string')||
   Object.values(d.steps??{}).some(v=>typeof v?.key!=='string'||![-1,1].includes(v.bank)||!Number.isSafeInteger(v.until))||
   [d.moss,d.crevice,d.shelter,d.light,d.lakeSip,d.meadowAt,d.grassRest,d.explored,d.north,d.walkAt,t.madiProbe].some(n=>n!==undefined&&(!Number.isSafeInteger(n)||n<0))||
   d.contact!==undefined&&(!['moss','crevice'].includes(d.contact?.site)||typeof d.contact?.who!=='string'||!Number.isSafeInteger(d.contact?.serial))))
   throw Error('첫 만남 기록을 확인해 주세요.');
  if(!starter||!t||typeof t!=='object'||Array.isArray(t)||
    [t.joined,t.retry,t.reminder,t.probe].some(n=>n!==undefined&&(!Number.isSafeInteger(n)||n<0))||
    t.buds!==undefined&&(!t.buds||typeof t.buds!=='object'||Array.isArray(t.buds)||Object.entries(t.buds).some(([id,b])=>
      !Object.hasOwn(Rec.habitats,id)||typeof b?.key!=='string'||!Number.isSafeInteger(b.check)||b.check<0))||
    t.newPlace!==undefined&&(!Number.isSafeInteger(t.newPlace?.until)||typeof t.newPlace.id!=='string'))
   throw Error('첫날의 숲 기록을 확인해 주세요.');
 }
 if(starter!==undefined&&(!starter||typeof starter.complete!=='boolean'||
    starter.species!==null&&(typeof starter.species!=='string'||!Object.hasOwn(Rec.STARTER_SETS,starter.species))||starter.complete&&!starter.species||
    starter.shelterRested!==undefined&&(starter.shelterRested!==true||!starter.complete)||
    starter.leafDamageSeen!==undefined&&starter.leafDamageSeen!==true))
  throw Error('첫 손님 기록을 확인해 주세요.');
 Credits.validate(s);Sunlight.validate(s);Obj.validate(s);W.validate(s);Vit.validate(s);Skills.validate(s);Social.validate(s);Sh.validate(s);Bundle.validate(s);Env.validate(s);Rec.validate(s);FirstLife.validate(s);Hangouts.validate(s);PlaceMemories.validate(s);
 if(!s.settings||!['auto','day','night'].includes(s.settings.theme)||['reducedMotion','showName','showLevel','showState','showSpeech'].some(k=>typeof s.settings[k]!=='boolean')||['showFrame','showFriendSpeech','adoptByHand','adaptiveQuality','holdSpores','slowAtNight'].some(k=>s.settings[k]!==undefined&&typeof s.settings[k]!=='boolean'))throw Error('설정 기록을 확인해 주세요.');
 if(!s.settings.audio||['master','music','environment','effects'].some(k=>!finite(s.settings.audio[k],0,1)))throw Error('소리 설정을 확인해 주세요.');
 if(!s.ledger||['rain','spring','evaporation','outflow','physiology'].some(k=>!finite(s.ledger[k]))||s.ledger.lake!=null&&!finite(s.ledger.lake)||s.ledger.starterWater!=null&&!finite(s.ledger.starterWater)||s.ledger.admin!=null&&!Number.isFinite(s.ledger.admin))throw Error('물 원장이 올바르지 않아요.');
 if(s.wallpaperMoment!==undefined&&(typeof s.wallpaperMoment!=='string'||s.wallpaperMoment.length>16384))
  throw Error('바탕화면의 장면 기록을 확인해 주세요.');
 if(s.wallpaperNotes!==undefined&&(!Array.isArray(s.wallpaperNotes)||s.wallpaperNotes.length>3||
  s.wallpaperNotes.some(n=>!n||!Number.isSafeInteger(n.tick)||n.tick<0||n.tick>s.worldTick||
   !Number.isSafeInteger(n.layout)||n.layout<0||typeof n.individual!=='string'||!/^[-A-Za-z0-9_]{1,100}$/.test(n.individual)||
   !['drink','walk','sun','sleep','rest','groom'].includes(n.kind)||!Number.isFinite(n.x)||!Number.isFinite(n.y))))
  throw Error('바탕화면의 생활 기록을 확인해 주세요.');
 if(!Array.isArray(s.events)||s.events.length>256||s.events.some(e=>typeof e.text!=='string'||!finite(e.tick))||!s.discoveries||Object.values(s.discoveries).some(d=>typeof d.text!=='string'||!finite(d.tick)))throw Error('관찰 기록이 올바르지 않아요.');
 if(!s.neighbor||!['none','trace','visiting'].includes(s.neighbor.stage)||['validSeconds','visitSeconds','absentSeconds','cooldown','visits'].some(k=>!finite(s.neighbor[k]))||
  s.neighbor.site!==undefined&&!['crevice-2','crevice-3'].includes(s.neighbor.site))throw Error('작은 이웃 기록을 확인해 주세요.');
 const brood=s.environment.meadowBroodAt;
 if(brood!==undefined&&(!Number.isSafeInteger(brood)||brood<0||brood>s.worldTick))throw Error('나비의 성장 기록을 확인해 주세요.');
 if(s.offline&&(!finite(s.offline.at)||!finite(s.offline.processed,0,28800)||!['game','landscape'].includes(s.offline.mode)))throw Error('휴식 기록을 확인해 주세요.');
 return s;
}
// Existing friends among newly solid reeds can walk out without moving their saved position.
/* 1.3.198 (user, entering from the wallpaper: "정원을 열지 못했어요 · 기존 위치를 안전하게 복구하지 못했어요"):
   opening a record checks where every friend stands, moves one that is inside something to free ground next to it, and
   refused the whole garden when it found no such ground. Two things made a perfectly healthy forest fail that check:
   a friend on the way up the 고성 계단 (or a copied sun rock) was not counted as "on a stone" — only the first rock and
   crevice were — and the search for free ground used the forest's bounds, so in the 바람들판 it never found any.
   The wallpaper hands the app a forest at whatever second the fingers spread, so it hit this far more often than a
   record saved on leaving the app. Now every stone a friend is climbing counts, the search also looks in the meadow,
   and a friend that still cannot be placed is left where it is: it walks out of an obstacle by itself (0.8.3). */
function stoneTask(s,p){
 const id=p.objectTask?.object;
 return id!=null&&['rock','crevice'].includes(Obj.patch(s,id)?.type??Obj.kindOf(id));
}
function walkableBeforeReeds(s,p){
 s=World.streamDryState(s);
 return Space.walkable(s,p,p.id,undefined,Space.obstacles(s).filter(obstacle=>obstacle.type!=='reed'));
}
function submergesLitter(s,before,after){
 const litter=s.objects?.litter;
 return [...(litter?.leaves??[]),...(litter?.piles??[])].some(p=>Waterway.contains(after,p)&&!Waterway.contains(before,p));
}
function updateUntouchedWaterway(s){
 const current=s.world.waterway;
 if(!World.areaOpen(s,'creek')||!current||current.bank||current.objects.length!==1||
    current.objects[0].stored||s.world.storedCreekBanks?.length)return;
 const old=Waterway.snap(Waterway.previousDefaults());
 if(!Waterway.samePoints(current,old)||!sameCreekPosition(current.objects[0],old.objects[0]))return;
 // Some gardens have placed objects or friends along the old bank. Keep their saved layout if the new bank would cut them off.
 let layout;
 try{layout=checkedWaterway(s,Waterway.defaults());}
 catch(error){if(!error.point)throw error;return;}
 if(submergesLitter(s,World.streamGeometry(s),Waterway.geometry(layout)))return;
 applyWaterway(s,layout);
}

function migrateWaterway(s){
 if(!World.streamPreviewOpen(s))return;
 const stored=s.world.waterway;
 if(stored||s.world.streamKits===undefined){
  const layout=stored?Waterway.normalise(stored):World.STREAM_PREVIEW?Waterway.legacyDefaults():Waterway.defaults();
  const fitted=Waterway.snap(layout);
  if(fitted)s.world.waterway=fitted;
  else{
   const fixtures=Waterway.geometry(layout).fixtures;
   layout.objects=layout.objects.filter(p=>p.kind==='waterfall'||fixtures.some(f=>f.id===p.id));
   s.world.waterway=Waterway.snap(layout)||Waterway.normalise({...layout,objects:[]});
   if(!Waterway.snap(s.world.waterway))s.world.waterway=Waterway.defaults();
  }
 }
 if(!stored&&!World.STREAM_PREVIEW){
  const safe=()=>{
   const dry=World.streamDryState(s),entrance=Space.socket(dry,'shelter');
   const cutOff=dry.individuals.some(p=>p.active&&!p.mounted&&p.y>=World.SOUTH_STREAM.y&&
    (World.inStream(dry,p)||!Space.route(dry,p,entrance,p.id)));
   if(cutOff||streamCoversLayout(dry))return false;
   try{validateLayout(dry,{});return true;}catch{return false;}
  };
  const previous=Waterway.previousDefaults();
  if(!safe()||submergesLitter(s,Waterway.geometry(previous),World.streamGeometry(s))){
   s.world.waterway=Waterway.snap(previous);
   if(!safe())s.world.waterway=Waterway.snap(Waterway.normalise({bank:'outer'}));
  }
 }
 s.world.streamKits??=0;
}

function restoreBambooLayout(s,items){
 if(!items.length)return;
 const clearFacilities=(q)=>Trees.kind(q.id)||!s.shelters.facilities.some(f=>World.inside(s,q,Sh.setupBounds(f)));
 const check=()=>{
  try{validateLayout(s,{});return true;}catch{return false;}
 };
 if(items.every(({q})=>clearFacilities(q))&&check())return;
 // Pieces outside the new northern edge need a reachable site. Reuse the normal layout checks
 // and keep each piece as close to its former spot as clearance permits.
 for(const {list,q} of items)list.splice(list.indexOf(q),1);
 const owned=World.withOwnedAreas(s);
 for(const {list,q,store} of items){
  const preferred={x:q.x,y:q.y};
  const offsets=[0,...Array.from({length:33},(_,i)=>[(i+1)*.065,-(i+1)*.065]).flat()];
  const rows=[preferred.y,...[.23,.50,.77].map(World.bambooPathY)];
  if(!Trees.kind(q.id))rows.push(preferred.y-.08,preferred.y+.08,preferred.y-.16,preferred.y+.16,
    ...[.24,.48,.76,1.05].map(depth=>World.BAMBOO_BAND.y1-depth));
  list.push(q);
  const position=rows.flatMap(y=>offsets.map(dx=>({x:preferred.x+dx,y})))
   .sort((a,b)=>dist(a,preferred)-dist(b,preferred))
   .find(({x,y})=>{
    if(x<World.MAP_SIDES.x0+.08||x>World.MAP_SIDES.x1-.15)return false;
    Object.assign(q,{x,y});
    if(Trees.kind(q.id)&&Trees.spotError(owned,q))return false;
    if(!clearFacilities(q))return false;
    return check();
   });
  if(position)continue;
  Object.assign(q,preferred);
  if(store?.(q)&&!q.stored)list.pop();
 }
}

// Reuse the existing nearest-clear-site search only if compressing an old
// garden caused a collision. Keep the relative order of untouched objects.
function restoreCompactLayout(s){
 const candidates=[];
 for(const list of [s.patches,s.objects?.springCopies,s.world.trees]){
  for(const q of list??[]){
   if(q.stored||q.y>=World.BAMBOO_BAND.y1&&q.y<=World.SOUTH_STREAM.end)continue;
   candidates.push({list,q});
  }
 }
 if(candidates.length)restoreBambooLayout(s,candidates);
}

function remapNorthJournal(s){
 for(const row of Object.values(s.world.neighborObservations?.north??{})){
  for(const point of [row.point,row.first?.point])
   if(point&&point.y<World.NORTH_PATH.y1)point.y=World.bambooY(point.y);
 }
}

// v1.3.113: carry older northern records into the shorter approach and the relocated grove.
function migrateBambooSpacing(s){
 const world=s.world;
 const [major,minor,patch]=String(s.version??'0.0.0').split('.').map(Number);
 if(!world?.lowerScrollPreview||major>1||major===1&&(minor>3||minor===3&&patch>=112))return;
 const north=y=>Number.isFinite(y)&&y<World.NORTH_PATH.y1;
 const move=(point,key='y')=>{
  if(!north(point?.[key]))return false;
  point[key]=World.bambooY(point[key]);
  return true;
 };
 const moveAll=points=>{for(const q of points??[])move(q);};
 const squeezed=[];
 const fixtures=(list,store,margin)=>{
  for(const q of list??[]){
   if(!north(q.y))continue;
   const movedFromEdge=q.y<World.BAMBOO_BAND.y0+margin;
   if(movedFromEdge)move(q);
   const homeMoved=movedHomeBounds.some(box=>World.inside(s,q,box));
   if(!q.stored&&(movedFromEdge||homeMoved))squeezed.push({q,list,store});
  }
 };
 const storePatch=q=>{
  if(!STORABLE.includes(Obj.kindOf(q.id)))return false;
  (s.objects.stored??=[]).push(q);
  return true;
 };
 const changedHomes=new Map(),movedHomeBounds=[];
 const activeHomes=[...(s.shelters?.facilities??[])].sort((a,b)=>a.y-b.y);
 for(const f of activeHomes){
  const before=f.y;
  if(!north(before))continue;
  if(before<World.BAMBOO_BAND.y0+.23||movedHomeBounds.some(box=>World.boxesOverlap(Sh.setupBounds(f),box))){
   move(f);
   movedHomeBounds.push(Sh.setupBounds(f));
  }
  changedHomes.set(f.id,f.y-before);
 }
 for(const f of s.shelters?.stored??[])if(f.y<World.BAMBOO_BAND.y0+.23)move(f);
 fixtures(s.patches,storePatch,.16);
 moveAll(s.objects?.stored);
 fixtures(s.objects?.springCopies,null,.18);
 fixtures(world.trees,q=>{q.stored=true;return true;},.15);
 for(const t of world.trees??[])move(t.seedHistory);
 moveAll(world.bambooFerns);
 move(world.bambooSpring);
 moveAll(world.bambooShoots?.list);
 moveAll(world.bambooCycle?.fallen);
 moveAll(world.bambooCycle?.young);
 moveAll(Object.values(world.bambooRegrowth??{}));
 const life=world.bambooLife;
 for(const q of [...(life?.stick??[]),...(life?.mouse??[]),...(life?.hides??[])]){
  move(q);move(q,'ty');move(q.leg);move(q.goal);
 }
 const litter=s.objects?.litter;
 for(const q of litter?.leaves??[]){move(q);move(q.drift);}
 moveAll(litter?.piles);
 for(const q of litter?.bambooFlights??[]){move(q.from);move(q.to);}
 for(const q of litter?.silver?.flights??[]){move(q.from);move(q.to);}
 move(litter?.silver?.batch);move(litter?.silver?.batch?.tuft);
 const creatures=s.objects?.creatures;
 for(const g of creatures?.groups??[]){
  move(g.nest);move(g.stockpile);move(g.carry,'fromY');move(g.carry?.to);
 }
 moveAll(creatures?.antPause);
 remapNorthJournal(s);
 for(const row of Object.values(world.neighborObservations?.lower??{})){
  move(row.point);move(row.first?.point);
 }
 for(const p of s.individuals){
  const seatShift=changedHomes.get(p.shelter?.facilityId);
  const insideHome=seatShift!==undefined&&p.shelter.phase==='restingInside';
  if(insideHome)p.y+=seatShift;
  const moved=insideHome||move(p);
  const reroute=moved||north(p.stroll?.y)||north(p.guideTo?.y)||north(p.walkPlan?.ty)||changedHomes.has(p.shelter?.facilityId);
  if(!reroute)continue;
  if(p.objectTask||p.bundleTrip||p.carriedLeaf||p.stroll?.perch)Obj.release(s,p,'interrupt');
  delete p.stroll;
  delete p.guideTo;
  delete p.walkPlan;
  delete p.motion;
  p.drinkCycle=false;
  if(seatShift!==undefined){
   if(Number.isFinite(p.shelter.y))p.shelter.y+=seatShift;
   if(p.shelter.exitPoint)p.shelter.exitPoint.y+=seatShift;
  }
 }
 restoreBambooLayout(s,squeezed);
 for(const p of s.individuals)if(p.perchTree&&!Trees.active(s).some(q=>q.id===p.perchTree))delete p.perchTree;
 return true;
}

function migrateNorthBamboo(s){
 const world=s.world;
 if(!world?.lowerScrollPreview)return;
 const older=y=>Number.isFinite(y)&&y>=5.02&&y<=World.LOWER_SCROLL_END;
 const north=y=>World.BAMBOO_BAND.y1-(y-5.02);
 const move=q=>{if(older(q?.y))q.y=north(q.y);};
 const shoots=BambooGrove.shootList();
 for(const q of world.bambooShoots?.list??[]){
  if(!older(q.y))continue;
  const spot=shoots.find(z=>'bamboo-shoot-'+z.seed===q.id);
  if(spot)Object.assign(q,{x:spot.x,y:spot.y});
  else move(q);
 }
 for(const q of [...(world.bambooCycle?.fallen??[]),...(world.bambooCycle?.young??[])])move(q);
 const life=world.bambooLife;
 for(const q of [...(life?.stick??[]),...(life?.mouse??[]),...(life?.hides??[])]){
  move(q);move(q.leg);move(q.goal);
  if(older(q.ty))q.ty=north(q.ty);
 }
 for(const row of Object.values(world.neighborObservations?.lower??{})){move(row?.point);move(row?.first?.point);}
 for(const p of s.individuals){
  const stroll=p.stroll;
  if(stroll?.windMeadow>=6){delete p.stroll;delete p.walkPlan;}
  else if(stroll?.belowMeadow)delete stroll.belowMeadow;
  if(!older(p.y)&&!older(stroll?.y)&&!older(p.walkPlan?.ty))continue;
  move(p);move(p.stroll);
  if(p.stroll?.puddle)move(p.guideTo);
  if(p.objectTask)Obj.release(s,p,'interrupt');
  delete p.walkPlan;
 }
}

function restoreNorthFriends(s){
 if(World.areaOpen(s,'north'))return;
 for(const p of s.individuals){
  if(!p.active||p.y>=World.NORTH_PATH.y1)continue;
  const mounted=p.mounted;
  p.mounted=false;
  for(const point of [{x:p.x,y:0},{x:.6,y:.08},{x:.52,y:.54},{x:.77,y:.77}]){
   const landing=Space.placement(s,p.id,point);
   if(!landing.ok)continue;
   relocate(s,p.id,landing);
   delete p.motion;
   break;
  }
  p.mounted=mounted;
 }
}
function migrate(old,now=Date.now()){
 if(old.app==='ForestOfSpace'){const s=Sunlight.init(clone(old));if(![RULES,'SRS-2.5-stage1','SRS-2.8-stage2','SRS-2.9-stage2','SRS-2.16-weather','SRS-2.17-shelter','SRS-2.18-environment'].includes(s.rules))throw Error('지원하지 않는 규칙 버전이에요. 원본을 유지해요.'); // Retire both placed and stored pine cones from prototype gardens.
 WildPlants.migrate(s);
 const grove=s.world?.bambooDecor;
 if(Array.isArray(grove?.items))grove.items=grove.items.filter(p=>!/^bamboo-decor-pinecones-\d+$/.test(p?.id));
snapTiny(s);migrateWaterway(s);const bambooMoved=migrateBambooSpacing(s);migrateNorthBamboo(s);World.BambooFerns.restorePlots(s);
 const compacted=World.layout?.upgrade(s);
 const fillGrove=!s.world?.groveInfill;World.BambooFerns.seed(s);Obj.migrate(s);
 if(fillGrove&&World.areaOpen(s,'lower'))BambooGrove.replant(s,bambooFootprints(s));
 if(s.rules==='SRS-2.18-environment')s.rules=RULES;Env.init(Rec.init(s));if(s.rules!==RULES)Sh.rebuild(s);if(s.rules!==RULES&&['SRS-2.5-stage1','SRS-2.8-stage2','SRS-2.9-stage2','SRS-2.16-weather','SRS-2.17-shelter'].includes(s.rules)){if(['SRS-2.9-stage2','SRS-2.16-weather','SRS-2.17-shelter'].includes(s.rules))s.rules=RULES;W.init(s);}if(s.rules==='SRS-2.5-stage1'){s.rules=RULES;s.version=VERSION;s.settings.audio={master:.65,music:.35,environment:.45,effects:.55};for(const p of s.patches)p.film=0;}if(s.rules==='SRS-2.8-stage2'){s.rules=RULES;Social.init(s);}if(!s.social&&old.rules==='SRS-2.5-stage1')Social.init(s);World.updateIce(s,old.version!==VERSION);s.version=VERSION;for(const p of s.individuals){delete p.boatAfter;delete p.personalityClip;delete p.motion;if(p.species==='neolbi'){p.canopy=false;p.canopyProgress=0;}delete p.canopyClosing;const streamBank=p.active&&!p.mounted&&!World.streamIceEntry(s)&&recoverStreamPosition(World.streamDryState(s),p);if(streamBank){p.x=streamBank.x;p.y=streamBank.y;delete p.walkPlan;if(p.stroll&&World.inStream(s,p.stroll))delete p.stroll;}if(p.active&&!p.mounted&&s.world?.lake?.boat?.rider!==p.id&&!walkableBeforeReeds(s,p)&&!Space.onRock?.(s,p)&&!stoneTask(s,p)){/* 1.0: a friend on top of the sun rock, or climbing onto it / into the crevice, stays there (it walks out of a stone by itself) */const shore=World.inWater(s,p)&&World.dryLanding(s,p,Space);let q=shore||Space.placement(s,p.id,p);if(!shore&&!q.ok)q=Space.placement(s,p.id,p,true,{meadow:true});/* 1.3.198: see stoneTask — a spot that cannot be corrected is left as it is instead of refusing the whole garden */if(shore||q.ok){p.x=q.x;p.y=q.y;}}}World.init(s);BambooGrove.seedBenches(s);MeadowPuddles.migrate(s);Obj.litterInit(s);retireLegacyMeadowRuins(s);ensureFortress(s);BambooDecor.grantMeadowStarter(s,event);Trees.migratePerches(s);Skills.migrate(s);Swim.migrate(s);Social.migrate(s);Rec.migrate(s);Heredity.migrate(s.individuals);updateUntouchedWaterway(s);
 if(compacted)restoreCompactLayout(s);
 if(World.areaOpen(s,'lower')&&(old.version!==VERSION||bambooMoved||!s.world.bambooRegrowth))BambooGrove.replant(s,bambooFootprints(s));restoreNorthFriends(s);valid(s);Litter.redistributeOnce(s);SouthFerns.replant(s);Boat.rebaseDrift(s);Swim.cancelApproach(s);Social.invalidate(s);s.neighbor.observed=0;for(const p of s.individuals){if(p.name==='새싹이'&&!p.customName)p.name='리들리';if(p.species==='neolbi'&&p.name==='넓이'&&!p.customName)p.name='엘레판';if(p.species==='bonbon'&&p.name==='봉봉'&&!p.customName)p.name='엘리시';if(p.species==='bosong'&&p.name==='보송'&&!p.customName)p.name='베이치';if(p.species==='jureong'&&p.name==='주렁'&&!p.customName)p.name='코로나';if(p.species==='duri'&&['두리','여울이'].includes(p.name)&&!p.customName)p.name='윌링키';}if(s.recruitment?.visitor?.pet?.species==='bosong'&&s.recruitment.visitor.pet.name==='보송')s.recruitment.visitor.pet.name='베이치';if(s.recruitment?.visitor?.pet?.species==='jureong'&&s.recruitment.visitor.pet.name==='주렁')s.recruitment.visitor.pet.name='코로나';return s;}
 if(old.schema!==1||old.app!=='RidleyDeskMobile'||!old.pets?.deully||!Number.isFinite(old.savedAt))throw Error('지원하지 않는 이전 기록이에요. 원본은 바꾸지 않았어요.');
 const s=create(now,seedInt(old.deviceId||'old-ridley')),p=s.individuals[0],o=old.pets.deully;
 for(const [a,b]of [['B','water'],['energy','energy'],['mood','mood'],['nutrition','nutrition'],['damage','damage']]){if(!Number.isFinite(o[b]))throw Error('이전 생활 기록을 읽을 수 없어요.');p[a]=clamp(o[b]);}
 p.id=o.id||old.deviceId+'-deully';p.coat=Heredity.legacy(p);p.name=typeof o.name==='string'?o.name.slice(0,40):'리들리';p.personality=personality(p.id);p.Q=10;p.action='wander';s.legacy=clone(old);
 // Old XP semantics are incompatible: preserve every original field, do not invent growth history.
 event(s,'migration','이전 수분·체력·기분·영양을 이어왔어요. 구버전 성장·다크리·업무 기록은 원본 보관 중이에요.');return valid(s);
}

// Called inside transaction(), so full-garden and storage errors roll back
// both placement and the water ledger. Editor specimens are never discoveries.
function createSpecimen(s,draft){
 const {species,coat,blades,birthEdition,patternSeed}=draft;
 if(!Rec.ids.includes(species)||!Heredity.valid(coat))throw Error('종과 빛깔을 확인해 주세요.');
 if(s.individuals.length>=50||s.individuals.filter(p=>p.active).length>=20)throw Error('친구가 머물 자리를 먼저 비워 주세요.');
 // 1.3.231 (사용자: "관리자모드에서 마디 개체생성할 때 … 생성 안댐"): 기다리던 종은 만들 수 없다고 막았는데, 기다리는 종이
 // 바로 관리자가 만들고 싶은 종이다. 들이면 기다림은 끝난 것으로 한다(같은 종을 기다리며 함께 살 수는 없다).
 // 숲 입구에 와 있는 같은 종 손님은 그대로 둔다.
 if(s.recruitment.waiting?.species===species)Rec.cancelWaiting(s);
 const ids=new Set([...s.individuals,...s.departed||[]].map(p=>p.id));
 let n=1;while(ids.has('studio-'+n))n++;
 const p=Rec.makePet(s,species,'studio-'+n,personality),before=totalWater(s);
 Object.assign(p,{adminMade:true,coat:clone(coat),patternSeed:String(patternSeed??p.id),xp:draft.young?0:120,visualStage:draft.young?0:3});
 if(birthEdition)p.birthEdition=birthEdition;
 if(blades)p.blades=blades.slice();
 s.individuals.push(p);Social.roster(s,p.id,true);
 s.ledger.admin=(s.ledger.admin||0)+totalWater(s)-before;
 return p.id;
}
function favorite(s,id){
 const p=s.individuals.find(q=>q.id===id&&!q.sprout);
 if(!p)throw Error('친구를 찾지 못했어요.');
 if(p.favorite)delete p.favorite;else p.favorite=true;
}
// leaveSpore: 포자낭이나 채집한 포자를 지닌 친구도 보낸다. 그 포자는 새싹이 되지 못한다(화면에서 한 번 더 묻는다).
// 맞는 나무가 없으면 포자가 영영 여물지 않아 그 친구를 끝내 보낼 수 없었다.
function sendAway(s,ids,confirmed=false,leaveSpore=false){
 const leaving=new Set(ids),group=s.individuals.filter(p=>leaving.has(p.id));
 if(!group.length||group.length!==leaving.size||group.some(p=>p.sprout))throw Error('친구를 다시 골라 주세요.');
 if(group.some(p=>p.favorite))throw Error('즐겨찾기한 친구는 보낼 수 없어요.');
 if(!confirmed&&group.some(rareFriend))throw Error('희귀한 친구를 한 번 더 확인해 주세요.');
 if(!s.individuals.some(p=>p.active&&!leaving.has(p.id)))throw Error('정원에 한 친구는 남겨 주세요.');
 if(group.some(p=>p.mounted||s.world?.lake?.boat?.rider===p.id))throw Error('친구가 돌아온 뒤에 보내 주세요.');
 if(!leaveSpore&&group.some(p=>p.sporeStored||Rec.hasSporeSac(p)))throw Error('포자를 지닌 친구를 한 번 더 확인해 주세요.');
 const before=totalWater(s);
 for(const p of group){
  Friendship.cancel(s,p.id);AfterRain.cancel(s,p.id);stopFriendTasks(s,p);
  if(s.shelters.nextGuest===p.id)delete s.shelters.nextGuest;
  if(p.active)Social.roster(s,p.id,false);
  const record={sent:true,coat:p.coat||Heredity.legacy(p)};
  for(const key of ['id','name','species','xp','personality','parentId','generation','homeArea','lineageAdapt','bornAt','birthEdition','blades','adminMade','patternSeed']){
   if(p[key]!==undefined)record[key]=p[key];
  }
  (s.departed??=[]).push(record);
 }
 s.individuals=s.individuals.filter(p=>!leaving.has(p.id));
 const obj=s.objects;
 for(const [k,v] of Object.entries(obj.friendships||{}))if(v.ids.some(id=>leaving.has(id)))delete obj.friendships[k];
 for(const [k,v] of Object.entries(obj.meadowMeals||{}))if(v.seats.some(q=>leaving.has(q.id)))delete obj.meadowMeals[k];
 for(const q of s.individuals)if(leaving.has(q.stroll?.benchHost)){delete q.stroll;delete q.walkPlan;}
 // 남은 기록이 떠난 친구를 가리키면 저장 검사가 보내기 자체를 거절했다(산책 습관·잎 도시락·햇볕).
 for(const q of s.individuals){
  if(leaving.has(q.stroll?.walkMate)||leaving.has(q.stroll?.learnedFrom)){delete q.stroll;delete q.walkPlan;}
  for(const row of q.recentWalks||[])for(const k of ['walkMate','learnedFrom'])if(leaving.has(row[k]))delete row[k];
 }
 for(const f of [...s.shelters.facilities,...s.shelters.stored||[]]){
  const m=f.compostMeal;if(!m)continue;
  if(leaving.has(m.eater)){delete m.eater;delete m.started;}
  if(leaving.has(m.lastEater))delete m.lastEater;
 }
 const pests=obj.creatures;
 if(pests){
  pests.groups=pests.groups.filter(g=>!['mite','keeper','mealy','lady'].includes(g.kind)||!leaving.has(g.host));
  for(const id of leaving)for(const k of ['miteReady','keeperReady','mealyReady','ladyReady'])if(pests[k])delete pests[k][id];
 }
 s.shelters.plannedRoster=s.shelters.plannedRoster.filter(id=>!leaving.has(id));
 // 마지막으로 햇볕을 얻은 친구가 떠나면 그 표시(머리 위 +1)도 거둔다.
 if(leaving.has(s.sunlight?.gain?.id))delete s.sunlight.gain;
 s.ledger.outflow+=before-totalWater(s);
 event(s,'farewell',group.length===1?Rec.josa(group[0].name,'이','가')+' 숲으로 떠났어요.':group.length+'명의 친구가 숲으로 떠났어요.');
}
function rareFriend(p){
 return !!p.birthEdition||p.coat?.vari==='speckle'||['gold','pink','slate','plum','teal','silver','bamboo'].includes(p.coat?.leaf[0])||['cream','russet',...Heredity.RARE_BODIES].includes(p.coat?.body);
}
function welcomeNeolbi(s){
 if(s.individuals.some(p=>p.species==='neolbi'))return false;
 const id='neolbi-welcome-'+s.deviceId;
 if(s.departed?.some(p=>p.id===id))return false;
 const p={...clone(s.individuals[0]),id,species:'neolbi',name:'엘레판',B:45,Q:0,V:0,energy:70,mood:70,nutrition:50,vit:2,damage:0,burden:0,wetSeconds:0,x:.5,y:.55,xp:0,growthSeconds:0,mounted:false,active:false,action:'wander',actionSeconds:0,target:null,drinkCycle:false,first:{},personality:personality(id),sources:{rain:0,other:0,unknown:0}};
 for(const k of ['meteorSeen','meteorReady','rainbowSeen','rainbowReady','edition','birthEdition','blades','adminMade','favorite','patternSeed','coat','taste','bornAt','sprout','independent','sporeOrigin','parentId','generation','sporeSac','sporeStored','sporeSeconds','perchTree','perchAfter','stroll','walkPlan','motion','firstLife','hangout','canopy','canopyProgress','canopyClosing','socialUntil','socialRole','customName','objectTask','objectWait','objectNeeds','objectContact','carriedLeaf','bundleTrip','bundleAfter','rootLitter','nextObjectChoice','lastObject','lastMeadowVisit','litterRouteRetry','objectDebug','objectArrived','skill','skillRest','skillDay','skillHold','mendedAt','brushedAt','guideTo','madiCare','warmVisit','warmReturnAt','heatSince','heatAfter','rainCompostExposure','rainCompostEpoch'])delete p[k];
 delete p.playerShelterHelp;Editions.welcome(p,s.deviceId);
 delete p.recentWalks;delete p.areaMemories;delete p.seasonLean;delete p.areaWalkAfter;delete p.meadowShelter;delete p.creekFavorites;delete p.bambooRegular;
 s.individuals.push(p);for(const k of ['gustExposure','braceSeconds','windCalmSeconds','wet85Seconds','wetFilm'])p[k]=0;p.wetRecovery=p.leafRecovery=false;delete p.weatherExposure;delete p.protectedBy;event(s,'welcome','엘레판이 숲에 찾아왔어요. 친구 목록에서 정원에 들일 수 있어요.',{individual:id,arrivalWater:35});return true;
}

/* 1.3.192: 틱마다 상태 전체를 JSON 글자로 바꿨다가 되읽어 복제했다. 상태의 대부분은 소수라서 글자로 쓰고 읽는 데
   시간이 다 갔다(친구 16명 숲에서 틱 시간의 12%). 값을 바로 옮겨 담되 JSON 왕복과 결과가 같게 한다: undefined·함수·
   심벌은 객체에서 빠지고 배열에서는 null, NaN·무한대는 null, -0은 0, toJSON이 있는 값은 그 규칙대로. */
function tickClone(x){
 if(x===null||typeof x!=='object')return typeof x==='number'?(Number.isFinite(x)?(x===0?0:x):null):x;
 if(typeof x.toJSON==='function')return clone(x);
 if(Array.isArray(x)){const n=x.length,out=new Array(n);for(let i=0;i<n;i++){const v=x[i],t=typeof v;out[i]=v===undefined||t==='function'||t==='symbol'?null:tickClone(v);}return out;}
 const out={};for(const k of Object.keys(x)){const v=x[k],t=typeof v;if(v===undefined||t==='function'||t==='symbol')continue;if(k==='__proto__')Object.defineProperty(out,k,{value:tickClone(v),enumerable:true,writable:true,configurable:true});else out[k]=tickClone(v);}
 return out;
}
function copyForTick(s){
 const next=Trees.copyForTick(s,tickClone(s));
 Silvergrass.copyWindForTick(s,next);
 SouthFerns.copyForTick(s,next);
 if(s.world?.waterway)next.world.waterway=s.world.waterway;
 return Obj.copyForTick(s,Friendship.copyForTick(s,AfterRain.copyForTick(s,QuietSocial.copyForTick(s,next))));
}
// ── 현장 조합 (docs/ITEM_CRAFTING.md, docs/forest-signs/SYSTEM.md) ───────────────────────
// 자재 관리는 없다: 자연물은 사는 순간 숲에 놓이고 보관함·채집·벌목 보상이 없다. 자연물은 발에 걸리지 않는 바닥
// 장식이라 통행·사회 장면을 무효로 하지 않는다. 완성품은 기존 구매·배치 경로를 그대로 타므로 지형·통행·해금·보유
// 한도 검사가 상점에서 살 때와 같다. 값은 자연물을 살 때 이미 냈으므로 다시 받지 않는다.
// Only draw from one pile, never from carried leaves, compost or winter silvergrass.
function leafSource(s,id){
 const p=Litter.pile(s,id);
 return p&&p.kind!==Litter.SILVER.kind&&p.O>=Litter.PILE&&World.areaContains(s,p)?p:null;
}
function makeBroadLeaf(s,id){
 const p=leafSource(s,id);
 if(!p)throw Error('한 더미에 낙엽이 다섯 장 이상 있어야 해요.');
 const spots=[p];
 for(const r of [.055,.11,.165])for(let i=0;i<8;i++)
  spots.push({x:p.x+r*Math.cos(i*Math.PI/4),y:p.y+r*Math.sin(i*Math.PI/4)/1.6});
 const spot=spots.find(q=>FieldCraft.usable(s,q)&&World.regionAt(s,q)===World.regionAt(s,p));
 if(!spot)throw Error('낙엽더미 곁에 큰 잎을 놓을 마른 땅이 필요해요.');
 const leaf=FieldCraft.add(s,'broad-leaf',spot);
 leaf.expiresAt=s.worldTick+Env.SEASON_LEN;
 p.O-=Litter.PILE;
 const ledger=s.objects.ledger;
 ledger.crafted=(ledger.crafted??0)+Litter.PILE;
 Litter.tidy(s);
 event(s,'layout','낙엽 다섯 장을 큰 잎 한 장으로 바꿨어요.');
 return leaf;
}
// Resolve against the current save on confirmation, never a stale UI snapshot.
// Base scenery, unlock gifts and tutorial materials must remain restorable.
function discardSlot(s,id){
 if(typeof id!=='string')return;
 const w=s.world,d=BambooDecor.spec(id);
 if(d){
  const bag=w[BambooDecor.bags[d.region]];
  if(!bag||bag.firstTrail?.id===id)return;
  const items=bag.items;
  if(d.goal&&items.filter(q=>BambooDecor.typeOf(q.id)===d.type).length===1)return;
  return items.some(q=>q.id===id&&q.stored)?items:null;
 }
 const n=FieldCraft.find(s,id);
 if(n){
  if(!n.stored||n.gift||n.type==='boulder'&&RockMoss.intro(s)&&!RockMoss.intro(s).built)return;
  return FieldCraft.items(s);
 }
 if(Obj.isCopy(id)&&s.objects.stored?.some(q=>q.id===id))return s.objects.stored;
 const sh=s.shelters,facility=sh.stored.find(q=>q.id===id);
 if(facility){
  if(facility.base||facility.compostMeal||Sh.isRock(facility)&&
    ![...sh.facilities,...sh.stored].some(q=>q.id!==id&&Sh.isRock(q)))return;
  return sh.stored;
 }
 if(w.storedReeds?.some(q=>q.id===id))return w.storedReeds;
 if(w.storedCrossings?.some(q=>q.id===id))return w.storedCrossings;
 if(w.creekDecor?.some(q=>q.id===id&&q.stored)&&CreekNeighbors.isPurchasedId(id))return w.creekDecor;
 if(w.trees?.some(q=>q.id===id&&q.stored&&!q.origin))return w.trees;
 if(w.bambooFerns?.some(q=>q.id===id&&q.stored))return w.bambooFerns;
}
const canDiscardStored=(s,id)=>!!discardSlot(s,id);
function discardStored(s,id){
 const list=discardSlot(s,id);
 if(!list)throw Error('보관함에서 버릴 수 있는 물건을 다시 골라 주세요.');
 const before=totalWater(s);
 list.splice(list.findIndex(q=>q.id===id),1);
 s.ledger.outflow+=Math.max(0,before-totalWater(s));
 const w=s.world;
 if(World.Reeds.art(id))((w.wildPlants??={version:1}).cleared??={})[id]=true;
 if(w.rockMoss)delete w.rockMoss[id];
 if(w.creekFlips)delete w.creekFlips[id];
 if(w.wildPlants?.recover)for(const key of ['fern','reed','tree','moss'])delete w.wildPlants.recover[key+'-'+id];
 s.layoutRevision++;
 event(s,'layout','보관함에서 물건 한 개를 버렸어요.');
}
function naturalShop(s){
 const room=Math.max(0,FieldCraft.LIMIT-FieldCraft.items(s).length);
 return Object.values(FieldCraft.MATERIALS).filter(d=>FieldCraft.sold(s,d.type)).map(d=>({type:d.type,name:d.name,price:RockMoss.price(s,d.type),
  count:FieldCraft.stock(s,d.type),room,art:d.art,atlas:d.atlas,frame:d.frame,width:d.width,
  makes:Object.values(FieldCraft.RECIPES).filter(r=>r.id!=='litter'&&r.needs[d.type]&&!FieldCraft.lampLocked(s,r)&&(!r.regions||r.regions.some(id=>World.areaOpen(s,id)))).map(r=>r.id)}));
}
// 사서 놓기는 한 번에 일어난다. 놓을 자리가 없으면 햇볕도 줄지 않는다.
function buyNatural(s,type,point){
 const d=FieldCraft.MATERIALS[type];
 if(!d||!FieldCraft.sold(s,type))throw Error('아직 구할 수 없는 자연물이에요.');
 if(!point)throw Error('놓을 자리를 골라 주세요.');
 const price=RockMoss.price(s,type),error=price&&Sunlight.status(s,price);
 if(error)throw Error(error);
 const p=FieldCraft.add(s,type,point);
 if(price)Sunlight.spend(s,price);
 else RockMoss.intro(s).given++;
 return p;
}
const moveNatural=(s,id,point)=>FieldCraft.move(s,id,point);
// 첫 이끼 다섯 포기는 받는 순간 바닥에 놓인다. points를 주지 않으면 이끼 자리 둘레의 빈 땅에 놓는다.
function claimStarterMoss(s,points){
 if(RockMoss.intro(s)||!Rec.starterGift(s,'moss')||Obj.patch(s,'moss')||s.objects.stored?.some(p=>p.id==='moss'))return false;
 return FieldCraft.grantStarter(s,points);
}
function craftProduct(s,recipe,spot,treeId,expectedId){
 const verify=id=>{
  if(expectedId&&id!==expectedId)throw Error('놓을 사물이 바뀌었어요. 다시 골라 주세요.');
  return id;
 };
 const {via,type}=recipe.result,full=()=>Error(recipe.name+'은(는) 더 가질 수 없어요.');
 if(via==='object'){
  const id=verify(Obj.nextCopyId(s,type));
  if(!id)throw full();
  layout(s,{[id]:spot},{purchase:RECIPE_PLACEMENT});return id;
 }
 if(via==='shelf'){
  const id=verify(World.SHELF_IDS.find(k=>!World.stoneShelf(s,k)));
  if(!id||!World.stoneShelves(s).length)throw Error(id?'남쪽 숲을 발견한 뒤 지을 수 있어요.':full().message);
  layout(s,{[id]:spot},{purchase:RECIPE_PLACEMENT});return id;
 }
 if(via==='crossing'){
  const id=verify(World.nextStreamCrossing(s));
  if(!id)throw full();
  placeStreamCrossing(s,spot,undefined,RECIPE_PLACEMENT);return id;
 }
 if(via==='creek'){
  const id=verify(CreekNeighbors.nextId(s,type));
  if(!id)throw full();
  moveCreekProp(s,spot,id,RECIPE_PLACEMENT);return id;
 }
 if(via==='shelter'||via==='tree-shelter'){
  if(Sh.storedFor(s,'add'))throw Error('보관함의 쉼터를 먼저 꺼내 주세요.');
  if(via==='tree-shelter'){
   // 성목 한 그루가 그 밑동 자리의 쉼터 하나로 바뀐다. 그루터기·목재·재생 예약은 없다.
   const tree=Trees.active(s).find(t=>t.id===treeId);
   if(Rec.sproutsAt(s,treeId).length)throw Error('이 나무 밑동에서 새싹이 자라고 있어요. 새싹이 걸어 나온 뒤에 지을 수 있어요.');
   if(Trees.perchOwner(s,treeId))throw Error('이 나무에 머무는 친구가 있어요. 친구가 자리를 옮긴 뒤에 지을 수 있어요.');
   s.world.trees=s.world.trees.filter(t=>t!==tree);
   Friendship.cancel(s);
  }
  const id=verify('shelter-'+s.shelters.nextId);
  Sh.build(s,null,'add',spot);return id;
 }
 if(via==='rock-shelter'){
  const rock=s.shelters.facilities.find(f=>f.kind==='stone');
  if(!rock)throw Error('바위쉼터를 발견한 뒤 지을 수 있어요.');
  const id=verify('shelter-'+s.shelters.nextId);
  Sh.build(s,rock.id,'copy',spot);return id;
 }
 const id=verify(BambooDecor.nextId(s,type));
 if(!id)throw full();
 layout(s,{[id]:BambooDecor.family(type)?{...spot,turn:spot.turn??0}:spot},{purchase:RECIPE_PLACEMENT});
 return id;
}
// Local test currency. Only the active save owns the balance. The same
// transaction writes the new balance and the purchased item together.
const packs=Object.freeze([10,30,50,100]);
const Credits=Object.freeze({
 packs,limit:99999,
 balance:s=>s.testForestCredits??0,
 validate(s){
  const n=s.testForestCredits;
  if(n!==undefined&&(!Number.isSafeInteger(n)||n<0||n>Credits.limit))throw Error('숲 잔액을 확인해 주세요.');
 },
 charge(s,n){
  if(!packs.includes(n))throw Error('충전할 수량을 선택해 주세요.');
  const total=Credits.balance(s)+n;
  if(total>Credits.limit)throw Error('최대 99,999숲까지 보유할 수 있어요.');
  s.testForestCredits=total;
 },
 status(s,cost){
  if(!Number.isSafeInteger(cost)||cost<1)throw Error('숲 가격을 확인해 주세요.');
  const missing=cost-Credits.balance(s);
  return missing>0?missing+'숲이 더 필요해요.':'';
 },
 spend(s,cost){
  const reason=Credits.status(s,cost);
  if(reason)throw Error(reason);
  s.testForestCredits=Credits.balance(s)-cost;
 }
});
// Forest controls sell a finished object, never a live plant, a starter
// gift or a conversion of an existing tree. Paths keep their shape picker.
function finishedPrice(recipeId){
 const r=Object.hasOwn(FieldCraft.RECIPES,recipeId)&&FieldCraft.RECIPES[recipeId];
 if(!r||r.tree||r.id==='litter'||WildPlants.plantGroup(r.result.type||r.id)||BambooDecor.moduleTypes(r.result.type).length>1)return null;
 const fixed={rock:2,spring:3,shelter:4};
 return fixed[recipeId]??Math.max(2,Math.ceil(r.price/5));
}
function buyFinished(s,recipeId,point,expectedId){
 const price=finishedPrice(recipeId),recipe=FieldCraft.RECIPES[recipeId];
 if(price==null||!point||!Number.isFinite(point.x+point.y))throw Error('완성품과 놓을 자리를 확인해 주세요.');
 if(recipe.regions&&!recipe.regions.some(k=>World.areaOpen(s,k)))throw Error('해당 지역을 먼저 열어 주세요.');
 if(FieldCraft.lampLocked(s,recipe))throw Error('그늘 대숲에서 작은 돌등을 먼저 발견해 주세요.');
 if(recipeId==='stream-crossing'&&firstBridgeDue(s))throw Error('첫 징검다리는 판돌 다섯 장으로 완성해 주세요.');
 if(recipe.result.via==='object'){
  const id=Obj.nextCopyId(s,recipe.result.type);
  if(id&&(Rec.starterGift(s,id)||Rec.chooseStarterBeforePlacing(s,id))||id==='crevice'&&s.firstDay?.trail?.discovery&&!RockMoss.intro(s)&&!s.firstDay.starter.complete)
   throw Error('첫 만남을 마친 뒤 이용할 수 있어요.');
 }
 // Same placement rules as field crafting. Only settle the advertised
 // price. Do not call consume(), pruneUsed() or useSites() on this path.
 const shortage=Credits.status(s,price);
 if(shortage)throw Error(shortage);
 const id=craftProduct(s,recipe,point,null,expectedId);
 Credits.spend(s,price);
 return id;
}
// 자연물을 지우고 완성품 하나를 올린다. 실패하면 던지고, 부르는 쪽 사본은 버려진다.
function craftApply(s,plan,spot){
 // 자연물을 먼저 치운다(첫 이끼는 놓이는 순간 남은 선물 포기를 정산하므로 순서가 바뀌면 두 번 지워진다).
 FieldCraft.consume(s,plan.ids);
 const id=craftProduct(s,plan.recipe,spot,plan.treeId);
 FieldCraft.pruneUsed(s);
 FieldCraft.useSites(s,plan.sites);
 return id;
}
const CRAFT_RING=[[0,0],...[.07,.13,.19].flatMap(r=>Array.from({length:8},(_,i)=>[r*Math.cos(i*Math.PI/4),r*.62*Math.sin(i*Math.PI/4)]))];
// 완성 미리보기: 쓸 자연물과 완성품이 설 자리. 숲은 바꾸지 않는다. 자연물 한가운데가 막히면 바로 곁을 찾지만,
// 자리를 지정했거나(point) 나무·징검다리처럼 자리가 정해진 조합은 그 자리에서만 본다.
function craftPreview(s,recipeId,ids,point,treeId){
 let plan;
 try{plan=FieldCraft.plan(s,recipeId,ids,point,treeId);}catch(e){return {ok:false,recipe:recipeId,ids,treeId:treeId??null,reason:e.message};}
 const base={recipe:recipeId,name:plan.recipe.name,ids:plan.ids,key:plan.key,treeId:plan.treeId,sites:plan.sites};
 const fixed=point||plan.treeId||recipeId==='stream-crossing';
 let reason='';
 for(const [dx,dy] of fixed?[[0,0]]:CRAFT_RING){
  const spot={...point,x:plan.spot.x+dx,y:plan.spot.y+dy},next=copyForTick(s);
  try{
   const id=craftApply(next,plan,spot);
   valid(next);
   const out={ok:true,...base,spot,id};
   if(plan.treeId){
    const tree=Trees.active(s).find(t=>t.id===plan.treeId),cover=Trees.protection(s,tree);
    // 사라지는 것: 이 나무의 그늘과 비·바람 가림.
    out.tree={id:tree.id,name:Trees.name(tree.id),canopy:Trees.canopy(tree),cover:{shade:cover.shade,rain:cover.rain,wind:cover.wind}};
   }
   return out;
  }catch(e){reason||=e.message;}
 }
 return {ok:false,...base,reason};
}
function craft(s,recipeId,ids,point,treeId){
 const fit=craftPreview(s,recipeId,ids,point,treeId);
 if(!fit.ok)throw Error(fit.reason);
 const id=craftApply(s,FieldCraft.plan(s,recipeId,ids,point,treeId),fit.spot);
 event(s,'craft',fit.name+' · 숲에서 지었어요.',{viewPoint:{x:fit.spot.x,y:fit.spot.y}});
 return {id,spot:fit.spot,treeId:fit.treeId};
}
const craftPass=(s,key)=>FieldCraft.pass(s,key);
// 숲의 흔적: 이 자리 곁에서 현장 조합의 재료로 쓸 수 있는지. 표시 문구가 아니라 이 판정으로 정한다. 거두는 동작은 없다.
const signUsable=(s,id)=>FieldCraft.siteUsable(s,id);
function transaction(s,change,write){
 const next=copyForTick(s);
 change(next);
 const layoutChanged=next.layoutRevision!==s.layoutRevision;
 // Some regional layout actions do not stop an interaction themselves.
 if(layoutChanged&&next.social.sessions.some(a=>a.layout!==next.layoutRevision))Social.invalidate(next);
 if(World.areaOpen(next,'south')&&(layoutChanged||!World.areaOpen(s,'south')))SouthFerns.replant(next);
 if(layoutChanged&&World.areaOpen(next,'lower')){
  const blocks=bambooFootprints(next);
  checkDecorClearance(s,blocks,BambooDecor.sites(next));
  BambooGrove.replant(next,blocks,undefined,true);
  // A lifted or shifted path releases its old soil. Only genuinely open ground
  // can support a new culm. Never displace an existing youngster to make room.
  const oldPaths=BambooDecor.sites(s).filter(p=>BambooDecor.pathSoil(p).length);
  if(oldPaths.length){
   const current=BambooDecor.sites(next);
   for(const old of oldPaths){
    if(current.some(p=>p.id===old.id&&p.x===old.x&&p.y===old.y&&p.turn===old.turn&&!!p.flip===!!old.flip))continue;
    const cycle=BambooGrove.cycleOf(next);
    if(!cycle||cycle.young.length>=BambooGrove.CYCLE.YOUNG_MAX)break;
    const samples=BambooDecor.pathSoil(old),roots=[...BambooGrove.trunks(next).map(t=>t.o),
     ...BambooGrove.liveShoots(next),...World.BambooFerns.all(next),...BambooGrove.culmState(next).young];
    for(const b of [samples[Math.floor(samples.length/2)],...samples]){
     const p={x:(b.x0+b.x1)/2,y:(b.y0+b.y1)/2};
     if(!BambooGrove.inside(p)||!Space.walkable(next,p)||World.inWater(next,p)||
        blocks.some(box=>World.inside(next,p,box))||roots.some(q=>Space.distance(q,p)<.10))continue;
     cycle.young.push({x:p.x,y:p.y-BambooGrove.YOUNG_ROOT_OFFSET,at:BambooGrove.cycleClock(next)});
     break;
    }
   }
  }
 }
 if(layoutChanged&&World.areaOpen(s,'meadow')&&World.areaOpen(next,'meadow')){
  const oldBlocks=meadowObstructions(s),blocks=meadowObstructions(next);
  checkDecorClearance(s,blocks,BambooDecor.sites(next));
  const changed=blocks.filter(b=>!oldBlocks.some(p=>p.id===b.id&&p.x0===b.x0&&p.x1===b.x1&&p.y0===b.y0&&p.y1===b.y1));
  if(changed.some(box=>silvergrassClash(next,box)))throw Error(silvergrassClashMessage);
  Silvergrass.replant(next,Env.calendar(next),changed,blocks);
 }
 valid(next);
 if(!write(next))throw Error('저장하지 못했어요. 변경은 적용되지 않았어요.');
 return next;
}
const WildPlants=(typeof module==='object'?require('./wild-plants.js'):globalThis.ForestWildPlants)({
 Trees,Friendship,
 World,Space,Env,Obj,Silvergrass,SouthFerns,BambooGrove,BambooDecor,CreekNeighbors,FieldCraft,MeadowPuddles,
 layout,previewSilvergrass,previewCreekProp,moveCreekProp,bambooFootprints,Rec,event,storeObject,discardStored,Litter
});
const RockMoss=(typeof module==='object'?require('./rock-moss.js'):globalThis.ForestRockMoss)({Obj,World,Env,Trees,C:FieldCraft,event});
return {Vitals:Vit,Credits,leafSource,makeBroadLeaf,canDiscardStored,discardStored,RockMoss,WildPlants,validateBrookSource,shapeBrook,createSpecimen,favorite,sendAway,rareFriend,SouthFerns,MeadowGobi,BambooGrove,BambooLife,BambooDecor,bambooFootprints,Ruins,ensureFortress,previewFortressRuin,moveFortressRuin,storeFortressRuin,Silvergrass,meadowObstructions,previewSilvergrass,placeSilvergrass,MeadowPuddles,previewMeadowPuddle,moveMeadowPuddle,Sunlight,FirstLife,Hangouts,PlaceMemories,layoutCost,shelterCost,purchaseShelter,Boat,Swim,World,Trees,Leaf,Creatures,Litter,Bundle,Objects:Obj,Environment:Env,Recruitment:Rec,Shelter:Sh,welcomeNeolbi,VERSION,RULES,PATCHES,SPECIES,LEVELS,create,firstGarden,discoverCreek,discoverBambooTrail,remapNorthJournal,regionUnlock,nextRegionUnlock,meadowRevisitDue,revisitMeadowTrail,firstBridgeDue,inspectMeadowRuin,unlockArea,settleVisit,step,stepWallpaper,advance,pause,resume,offlineStep,buyWaterwayKit,friendTravelInfo,previewWaterway,setWaterway,saveWaterwayPreset,previewStreamCrossing,placeStreamCrossing,storeStreamCrossing,previewCreekProp,moveCreekProp,storeCreekProp,previewMeadowRuin,moveMeadowRuin,storeMeadowRuin,level,health,moisture,totalWater,light,layout,relocate,Space,Social,Weather:W,roster:Social.roster,validateLayout,valid,migrate,transaction,clone,copyForTick,tickClone,personality,event,dist,FieldCraft,Synergy,naturalShop,buyNatural,moveNatural,claimStarterMoss,finishedPrice,buyFinished,craftPreview,craft,craftPass,signUsable,carryPlacement,STORABLE,storeObject,unstoreObject,planPebbleRestore,restorePebbles,planModulePlacement,placeModules,reshapeModule,restoreSpot,validateRestore,objectDrafts};
});
