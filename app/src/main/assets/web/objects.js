(function(root,factory){const api=factory();if(typeof module==='object')module.exports=api;else root.ForestObjects=api;})(globalThis,function(){
'use strict';
const World=typeof module==='object'?require('./world.js'):globalThis.ForestWorld;
const MeadowPuddles=typeof module==='object'?require('./meadow-puddles.js'):globalThis.ForestMeadowPuddles;
const Grass=typeof module==='object'?require('./silvergrass.js'):globalThis.ForestSilvergrass;
const Gobi=typeof module==='object'?require('./meadow-gobi.js'):globalThis.ForestMeadowGobi;
const Decor=typeof module==='object'?require('./bamboo-decor.js'):globalThis.ForestBambooDecor;
const Bamboo=typeof module==='object'?require('./bamboo-grove.js'):globalThis.ForestBambooGrove;
const dep=n=>typeof module==='object'?require('./'+n+'.js'):globalThis[{trees:'ForestTrees',recruitment:'ForestRecruitment',friendship:'ForestFriendship',spatial:'ForestSpace',shelter:'ForestShelter','weather-care':'ForestWeatherCare',environment:'ForestEnvironment',social:'ForestSocial',litter:'ForestLitter',creatures:'ForestCreatures',traits:'ForestTraits',world:'ForestWorld',vitals:'ForestVitals',skills:'ForestSkills','lily-boat':'ForestLilyBoat','after-rain':'ForestAfterRain','creek-neighbors':'ForestCreekNeighbors',synergy:'ForestSynergy'}[n]];
const Ruins=typeof module==='object'?require('./fortress-ruins.js'):globalThis.ForestFortressRuins;
const Bundle=()=>typeof module==='object'?require('./compost-bundle.js'):globalThis.ForestCompostBundle;
const clamp=(v,a=0,b=100)=>Math.max(a,Math.min(b,v)),eps=1e-8;
const HEAT_WALK=Object.freeze({hot:72,summerHot:68,delay:15,drop:5,reach:.45,walk:22,rest:24,retry:25});
const WELCOME_SHADE=Object.freeze({minDistance:.16,retry:45,attempts:3});
const LITTER_PATH_RETRY=45,LITTER_PROGRESS_SECONDS=8,LITTER_PROGRESS_DISTANCE=.02,MEALY_FEED_BREAK=180;
const capacities={moss:[5,7,9],spring:[60,90,120],litter:[100,150,200]},BASE_DAILY=[45,68,90],OLD_DAILY=[20,30,40];
// 0.8.0 (SRS v2.31): leaves per day follow the season (spring x0.6, summer x0.8, autumn x2, winter x0.3, rounded up). A day's
// quota is fixed by the season at the start of that day. None of these values is 20/30/40, so the 0.6.x mapping never
// touches them.
const LITTER_SEASON={spring:.6,summer:.8,autumn:2,winter:.3};
const seasonDaily=(base,id)=>Math.ceil(base*(LITTER_SEASON[id]??1)-1e-9);
// 1.3.145: 하루 할당량이 열린 생활권 수만큼 커지므로, 허용 목록도 그 배수까지 넓힌다.
// (어떤 값도 0.6.x의 20/30/40과 겹치지 않아 옛 저장 이전은 그대로다.)
const AREA_MAX=6;
// 생활권마다 한 몫을 다 주면 바닥에 낙엽이 439장까지 쌓여 틱이 44% 느려졌다(7게임일 측정).
// 한 몫의 절반씩만 더해 더미가 두꺼워지는 만큼만 늘린다.
const LEAF_AREA_SHARE=.5;
const daily=[...new Set(BASE_DAILY.flatMap(b=>Array.from({length:AREA_MAX},(_,n)=>b*(1+n*LEAF_AREA_SHARE))
  .flatMap(base=>[seasonDaily(base,null),...Object.keys(LITTER_SEASON).map(k=>seasonDaily(base,k))])))];
const envSeason=s=>{const E=typeof module==='object'?require('./environment.js'):globalThis.ForestEnvironment;return s.environment&&E?.season?E.season(s):null;};
/* 1.3.145: 하루 낙엽은 0.7.0에 정한 값이다. 그때 숲은 생활권 하나였고 지금은 여섯이라, 같은 45장이
   열세 배 넓어진 땅에 흩어져 한 칸에 더미가 될 만큼 모이지 않는다(7게임일 측정: 더미의 낙엽 평균 4장,
   톡토기 조건 435번 검사 가운데 241번이 '낙엽 3장 미만'). 열린 생활권 수에 맞춰 늘린다. 거름 용량과
   바닥 상한이 따로 막으므로 영양이 끝없이 불어나지는 않는다. */
const openAreas=s=>Object.keys(LIFE_AREAS).filter(id=>id==='forest'||World.areaOpen(s,id)).length;
const leafScale=s=>1+(openAreas(s)-1)*LEAF_AREA_SHARE;
const quota=s=>seasonDaily(BASE_DAILY[level(s,'litter')-1]*leafScale(s),envSeason(s));
const rates={rock:1,moss:2,shade:1.5,crevice:1,shelter:3};   // SRS v2.34: shelter 4 -> 3 (photosynthesis shares the work of 기운)
const REST_ENERGY_LIMIT=80;
const SPRING_USE=Object.freeze({drinkRate:10,splashRate:6,targetWater:50});
// 1.3.186: where the snow lies deep, a friend the spring cannot serve eats it. The six things whose snow is stored
// (rock, moss, litter place, shade plant, crevice, shelter roof) are samples of one snowfield: the whole ground is drawn
// from their depth, so eating out of their store would bare the winter ground (tried: at half the store the white ground
// turns paper-coloured). The snowfield is treated like the lake instead: it does not run down, and what is eaten is
// entered as snow that came in (ledger.snow), so the water total still balances. It needs deep snow on that very thing.
const GROUND_SNOW=Object.freeze({kinds:['rock','moss','litter','shade','crevice'],deep:.5,nearest:3});
const snowLies=z=>!!z&&z.exposure>0&&(z.snowWater||0)>=12*z.exposure*GROUND_SNOW.deep;
const springSip=p=>Math.min(SPRING_USE.drinkRate/60,Math.max(0,SPRING_USE.targetWater-p.B));
function springDrinkSource(z,amount){
 if(z.water>eps&&z.water>=amount-eps)return 'water';
 return z.snowWater>eps?'snowWater':null;
}
const shelterRestRate=s=>rates.shelter+(dep('vitals').isCold(s)?2:0);
const names={moss:'이끼 자리',spring:'샘터',litter:'낙엽 자리',rock:'햇살 바위',shade:'잎 그늘',crevice:'바위틈',shelter:'쉼터'};
const isPile=id=>typeof id==='string'&&id.startsWith('pile:');
const COPY_KINDS=Object.freeze(['rock','moss','shade','crevice','litter','spring']);
const copyKinds=new Map(COPY_KINDS.flatMap(id=>[[id+'-2',id],[id+'-3',id]]));
const stash=(s,id)=>(s.objects?.stored||[]).find(p=>p.id===id);
const springs=s=>[s.spring,...(s.objects?.springCopies||[])];
const objectId=z=>z.id??'spring';
const isShoot=id=>Bamboo.isShoot(id);
const isLog=id=>Bamboo.isLog(id);
const logDrinkPoint=(log,offset=.06)=>({x:log.x+(log.flip?-offset:offset),y:log.y+.05});
const logHasSeat=(s,log,p)=>s.individuals.filter(q=>q!==p&&q.active&&q.objectTask?.object===log.id).length<Bamboo.LOG.SEAT;
const kindOf=id=>isPile(id)||Gobi.isPile(id)||isShoot(id)||isLog(id)?'litter':id===Ruins.STEPS?'rock':copyKinds.get(id)??id;
const isCopy=id=>copyKinds.has(id);
const patch=(s,id)=>kindOf(id)==='spring'?springs(s).find(z=>objectId(z)===id):isPile(id)?dep('litter').pile(s,id):Gobi.isPile(id)?Gobi.pile(s,id):isShoot(id)?Bamboo.shoot(s,id):isLog(id)?Bamboo.log(s,id):id===Ruins.STEPS?Ruins.rock(s):s.patches.find(p=>p.id===id);
const patchesOf=(s,kind)=>{
 if(kind==='spring')return springs(s);
 const found=s.patches.filter(z=>kindOf(z.id)===kind);
 if(kind==='rock'){const steps=Ruins.rock(s);if(steps)found.push(steps);}
 return found;
};
/* 1.3.187: '바위틈로'·'죽순로'가 되지 않게. 받침이 없거나 ㄹ받침이면 '로', 나머지는 '으로'. */
const toward=w=>{const c=String(w).charCodeAt(String(w).length-1)-0xac00,f=c>=0&&c<11172?c%28:0;return w+(f&&f!==8?'으로':'로');};
const silverPile=(s,id)=>{const z=isPile(id)&&s?dep('litter').pile(s,id):null;return z?.kind==='silvergrass'?z:null;};
const nameOf=(id,s)=>isPile(id)?(silverPile(s,id)?(dep('litter').silverStage(silverPile(s,id)).stage===2?'억새 거름':'억새 잎더미'):'낙엽더미'):Gobi.isPile(id)?'더피 양분 더미':isShoot(id)?'죽순':isLog(id)?'쓰러진 대나무':Bamboo.isSpring(id)?Bamboo.SPRING.name:Ruins.DESIGNS[id]?.name??names[kindOf(id)];
const level=(s,id)=>s.objects?.upgrades?.[id]?.level||1;
const capacity=(s,id)=>(capacities[kindOf(id)]||[0])[level(s,kindOf(id))-1];
/* 1.3.163: 숲 전체가 담을 수 있는 낙엽·거름은 열린 땅만큼 넓어진다. v1.3.145에서 하루 낙엽을
   생활권 수에 맞춰 늘렸는데(leafScale) 담을 그릇은 레벨만 보고 있어서, 분해된 거름이 갈 곳이 없어
   매 5게임일 150~530씩 흙으로 샜다. 낙엽 자리 하나의 용량(capacity)은 그대로다. */
const litterCap=s=>capacity(s,'litter')*leafScale(s);
const scale=(s,id)=>!isPile(id)&&capacities[kindOf(id)]?1+(level(s,kindOf(id))-1)*.15:1;
function nextCopyId(s,id,drafts={}){
 const kind=kindOf(id);
 if(!COPY_KINDS.includes(kind))return null;
 if(s.firstDay?.starter&&!patch(s,kind)&&!stash(s,kind)&&!Object.hasOwn(drafts,kind))return kind;
 return [kind+'-2',kind+'-3'].find(key=>!patch(s,key)&&!stash(s,key)&&!Object.hasOwn(drafts,key))||null;
}
const moist=z=>z?.cap?100*z.S/z.cap:0;
function init(s){
 if(!s.objects)s.objects={version:1,nextSession:1,dayIndex:Math.floor(s.worldTick/1200),dayQuota:quota(s),arrivedToday:0,playBoostUntil:0,decomposedTotal:0,upgrades:{},ledger:{leafInput:0,absorbed:0},lastResourceTick:-1};
 {const o=s.objects,k=OLD_DAILY.indexOf(o.dayQuota);if(k>=0)o.dayQuota=BASE_DAILY[k];}
 for(const id of ['moss','spring','litter'])s.objects.upgrades[id]??={level:1,useSeconds:0,stageUseSeconds:0,pressureSeconds:0,pressureEvidence:false,unlocked:1};
 for(const z of springs(s)){z.capacity=capacity(s,'spring');z.snowWater??=0;}
 for(const z of [...patchesOf(s,'moss'),...(s.objects.stored||[]).filter(z=>kindOf(z.id)==='moss')]){
  z.cap=capacity(s,'moss');z.pool=0;z.drain=0;
 }
 if(s.shelters){dep('litter').init(s);(typeof module==='object'?require('./creatures.js'):globalThis.ForestCreatures).init(s);}
 return s;
}
function storedLeaf(s){const L=dep('litter');return s.patches.reduce((v,p)=>v+p.O+p.U,0)+L.leaves(s).length+L.antCarry(s)+L.piles(s).reduce((v,p)=>v+p.O+p.U,0)+s.individuals.reduce((v,p)=>v+(p.carriedLeaf?.amount||0)+(p.rootLitter||0),0)+Bundle().stored(s);}
function migrate(s){
 if(s.objects)return s;
 // Only recognized older rules reach here; never convert an unknown save speculatively.
 for(const z of s.patches)for(const k of ['S','W','O','U'])if(!Number.isFinite(z[k])||z[k]<0)throw Error('기존 자원 기록을 읽을 수 없어요. 원본을 유지해요.');
 for(const z of s.patches)if(!Number.isFinite(z.cap)||!Number.isFinite(z.pool)||z.S>z.cap||z.W>z.pool)throw Error('기존 물량이 용량을 벗어났어요.');
 const m=patch(s,'moss'),oldWater=m.S+m.W,allO=s.patches.reduce((v,p)=>v+p.O,0),allU=s.patches.reduce((v,p)=>v+p.U,0);
 init(s);m.S=Math.min(5,oldWater);m.W=0;
 let spill=oldWater-m.S;const into=Math.min(spill,Math.max(0,s.spring.capacity-s.spring.water));s.spring.water+=into;spill-=into;s.ledger.outflow+=spill;
 for(const z of s.patches){z.O=z.id==='litter'?allO:0;z.U=z.id==='litter'?allU:0;}
 s.objects.migration={from:s.rules,tick:s.worldTick,waterMovedToSpring:into,waterOutflow:spill,leafTotal:storedLeaf(s)};
 s.objects.overflow=Math.max(0,storedLeaf(s)-litterCap(s));
 return s;
}
const Warm=typeof module==='object'?require('./warm-stone.js'):globalThis.ForestWarmStone;
function release(s,p,reason='complete'){
 if(p.bundleTrip)Bundle().cancel(s,p);
 if(p.warmVisit)Warm.leave(s,p);
 if(p.stroll?.heat)endHeatWalk(s,p);
 if((p.stroll?.windMeadow||p.stroll?.meadowVisit||p.stroll?.areaVisit)&&(['inactive','interrupt','move'].includes(reason)||p.stroll.areaVisit&&reason==='layout')){
  delete p.stroll;delete p.walkPlan;
 }
 if(p.stroll?.perch)dep('trees').leavePerch(s,p);
 if(p.carriedLeaf){const z=patch(s,p.carriedLeaf.pile)||patch(s,'litter');if(!z)throw Error('낙엽의 원래 자리를 찾지 못했어요.');z.O+=p.carriedLeaf.amount;p.objectContact={id:p.carriedLeaf.key+':put',cue:'putdown',tick:s.worldTick};delete p.carriedLeaf;}
 if(p.objectTask){p.lastObject={object:p.objectTask.object,kind:p.objectTask.kind,tick:s.worldTick};delete p.objectTask;}
 if(p.stroll?.shelf&&(reason==='interrupt'||reason==='layout'||reason==='move'))leaveShelf(s,p);
 delete p.objectWait;delete p.objectArrived;delete p.objectDebug;
 if(reason!=='replace'){delete p.nextObjectChoice;p.target=null;p.action='wander';p.actionSeconds=0;}
}
function invalidate(s){for(const p of s.individuals){
 delete p.litterRouteRetry;
 if(p.objectTask||p.bundleTrip||p.carriedLeaf||p.stroll?.shelf||p.stroll?.heat||p.stroll?.areaVisit||p.warmVisit)release(s,p,'layout');
}}
function relayout(s){if(s.objects?.litter)dep('litter').relocate(s);if(s.objects?.creatures)(typeof module==='object'?require('./creatures.js'):globalThis.ForestCreatures).relocate(s);}
function springWater(s){
 const E=dep('environment');if(s.objects.lastResourceTick===s.worldTick)return;
 const rain=12/60*E.precipitation(s,'rain')*3,snow=12/60*E.precipitation(s,'snow')*3;
 for(const z of springs(s)){
 /* 1.3.172: 샘터에 쌓이는 눈의 한도가 36으로 박혀 있었다. 담는 물은 60(넓히면 90·120)인데 눈만 따로 놀아서,
    샘터를 넓혀도 눈은 늘지 않았고 겨울에 내린 눈의 3분의 1이 그냥 버려졌다(측정: 서늘한 겨울 한 철에 208 중 70).
    친구는 물이 한 모금보다 적으면 쌓인 눈을 먹으므로(1.3.74), 눈을 더 받아 두면 녹기를 기다리지 않고 그 눈으로
    버틴다. 한도를 담는 물과 같게 했다. 녹는 속도는 그대로여서 겨울 눈이 천천히 녹는 성질은 바뀌지 않는다.
    측정(친구 여섯·기후 셋 × 3시드, 겨울 한 철): 서늘한 겨울 목마름 5.4 → 3.4%, 온화한 겨울 2.1 → 0.5%,
    버려진 눈 70 → 45. */
 s.ledger.rain+=rain;s.ledger.snow+=snow;const snowIn=Math.min(snow,z.capacity-z.snowWater);z.snowWater+=snowIn;s.ledger.outflow+=snow-snowIn;
 /* 1.3.166 (user: "샘터 눈 안 녹는 거 고쳐"): 샘터 눈은 기온 30을 넘어야 녹았다. 겨울 기온이 27(온화한 숲)이나
    20(서늘한 숲)인 해에는 한 방울도 녹지 않아, 눈이 쌓이기만 하고 샘터는 비어 보였다(측정: 겨울 한 철에 내린 눈
    1,633~2,232 중 샘터에 머문 것이 평균 11.9~17.3, 물은 4.5~7.2). 샘터는 돌 웅덩이에 물이 고여 그 아래가 얼지
    않으므로, 쌓인 눈은 바깥 땅의 눈보다 일찍 녹기 시작한다. 녹기 시작하는 기온을 30에서 10으로 내리고, 가장 빨리
    녹는 기온(70)과 그때의 속도는 그대로 두었다. 바깥 사물과 친구 잎의 눈(environment.js)은 겨울 풍경이고 녹아도
    흙으로 갈 뿐이라 그대로 둔다. */
 const melt=s.climate.T>10?Math.min(z.snowWater,3*(.2+1.8*clamp((s.climate.T-10)/60,0,1))/60):0;z.snowWater-=melt;
 const input=rain+melt,stored=Math.min(input,Math.max(0,z.capacity-z.water));z.water+=stored;z.inflow=input;s.ledger.outflow+=input-stored;
 // 그늘이 닿는 샘터는 맑은 낮에 덜 마른다(synergy.js, 한 단계).
 const evap=Math.min(z.water,(.2+.6*s.climate.L/100+.4*s.weather.wind/100)/60*dep('synergy').springEvaporation(s,z));z.water-=evap;s.ledger.evaporation+=evap;
 }
}
function resources(s){
 const st=s.objects;if(st.lastResourceTick===s.worldTick)return;springWater(s);
 const day=Math.floor(s.worldTick/1200);if(day!==st.dayIndex){st.dayIndex=day;st.arrivedToday=0;st.dayQuota=quota(s);}
 // v2.24 step 1: leaves fall one at a time into world sectors; only floor leaves gate the fall (not compost).
 if(!st.litter)dep('litter').init(s);dep('litter').step(s);
 st.lastResourceTick=s.worldTick;
}
function litterRates(s,id='litter'){return dep('litter').rates(s,patch(s,id));}
function footprint(p){const Sh=dep('shelter'),Space=dep('spatial');return {rx:Space.diameter(p)*Sh.growth(p)*.34,ry:.007*Sh.growth(p)};}
function region(s,id,kind='rest'){
 const z=patch(s,id),g=scale(s,id),type=kindOf(id);if(!z)return null;
 if(type==='moss')return {x:z.x,y:z.y-.03,rx:.12*g,ry:.038*g};
 if(isShoot(id))return {x:z.x,y:z.y,rx:.042,ry:.020};
 if(isLog(id)){
  // 거름은 줄기 하나에 한 곳뿐이다. 먹으러 갈 때는 그 자리로, 걸터앉을 때는 누운 줄기 위로.
  if(kind==='nutrition'){const c=Bamboo.compostSpot(z);return {x:c.x,y:c.y,rx:.052,ry:.024};}
  return {x:z.x+(z.flip?-.10:.10),y:z.y+.012,rx:.11,ry:.022};
 }
 if(isPile(id)||Gobi.isPile(id))return {x:z.x,y:z.y,rx:.06,ry:.026};
 if(type==='litter')return {x:z.x,y:z.y-.035,rx:.10*g,ry:.034*g};
 const direction=z.flip?-1:1;
 if(type==='spring')return kind==='edgeDrink'?{x:z.x+.105*g*direction,y:z.y+.038*g,rx:.04*g,ry:.027*g}:{x:z.x,y:z.y+.017*g,rx:.067*g,ry:.027*g};
 // 0.6.30: rest under the leaves, just in front of the stem (the drawn leaves span about -.15..+.13 of the anchor);
 // before, the spot was below the plant and mostly inside its own obstacle, so friends rested far out by the side.
 if(type==='shade')return {x:z.x+.035*direction,y:z.y+.02,rx:.075,ry:.018};
 if(type==='rock')return dep('spatial').rockTop(s,id);
 // 0.6.35: rest right in front of the crevice stones (their footprint ends about .004 below the anchor, plus the friend's
 // body padding). Before, the spot was .07 below the anchor, well away from the stones, so a friend resting "at the
 // crevice" could be standing on whatever was placed below it (a user's layout had the moss patch there).
 if(type==='crevice')return {x:z.x+.003*direction,y:z.y+.03,rx:.07,ry:.015};
 return {x:z.x,y:z.y+.070,rx:.067,ry:.026};
}
// Resting uses the open end of the gap. Keep the old soil/drinking area
// separate so a water task and a saved, occupied spot retain their position.
function creviceDoors(s,id){
 const z=patch(s,id),sign=z.flip?1:-1;
 return [[.092,.012],[.076,.015],[.108,.02],[.065,.022]].map(([dx,dy])=>({x:z.x+sign*dx,y:z.y+dy}));
}
function fits(s,p,id,q,kind){
 if(kind==='rest'&&kindOf(id)==='crevice'&&patch(s,id)&&
    creviceDoors(s,id).some(a=>Math.hypot(q.x-a.x,q.y-a.y)<.001))return true;
 const r=region(s,id,kind),f=footprint(p);if(!r)return false;
 const inside=([x,y])=>((q.x+x-r.x)/r.rx)**2+((q.y+y-r.y)/r.ry)**2<=1+eps;
 const feet=[[-f.rx,0],[f.rx,0],[0,-f.ry],[0,f.ry]];
 // Compost can be reached from the edge. Playing or resting still needs the entire footprint.
 if(kind==='nutrition'&&kindOf(id)==='litter')return inside([0,0])||feet.some(inside);
 return feet.every(inside);
}
function groundAt(s,p){
 if(dep('shelter').inside(s,p))return patch(s,'shelter');
 return s.patches.filter(z=>z.id!=='shelter'&&fits(s,p,z.id,p,'rest')).sort((a,b)=>Math.hypot(a.x-p.x,a.y-p.y)-Math.hypot(b.x-p.x,b.y-p.y))[0]||null;
}
function spaceCapacity(s,id){return kindOf(id)==='moss'?(level(s,'moss')+1)*4:kindOf(id)==='spring'?12:isPile(id)?4:isShoot(id)?4:isLog(id)?Bamboo.LOG.SEAT*4:8;}
function used(s,id,exclude){const Sh=dep('shelter');return s.individuals.filter(p=>p.id!==exclude&&p.active&&p.objectTask?.object===id).reduce((n,p)=>n+Sh.units(p),0);}
function dry(s,id){
 const z=patch(s,id);
 if(id===Ruins.STEPS)return !!z&&dep('environment').precipitation(s,'rain')+dep('environment').precipitation(s,'snow')<.15;
 return z&&moist(z)<40&&z.W<=.5;
}
function windAt(s,p,q,id){
 const W=dep('weather-care'),probe={...p,...q,shelter:{phase:'outside'}};
 if(id==='shelter')return s.weather.wind*.2;
 let a=W.wind(s,probe);/* 1.2.4: tucked into the crevice a friend is out of the wind from any side (it was only from one wind direction, so in a storm the crevice was never usable) */if(kindOf(id)==='crevice')a*=.5;return a;
}
function effectsValid(s,p,t){
 const z=patch(s,t.object);if(!z)return false;const type=kindOf(t.object),a=t.object==='shelter'?s.weather.wind*.2:windAt(s,p,t,t.object);
 if(t.reason==='stairsTogether'&&(!stairMorning(s,z)||!t.arrived&&!stairHost(s,t.stairCompanion)))return false;
 if(t.reason==='rainCompost')return a<50&&p.rainCompostEpoch!==s.weather.lastRainEpoch&&dep('litter').rainCompostReady(s,z);
 if(t.object==='shelter')return true;
 if(t.kind==='snow')return snowLies(z)&&a<60;
 if(type==='moss')return (!isCopy(t.object)||t.reason!=='water'||z.S>=1||t.arrived)&&a<60&&dep('environment').precipitation(s,'rain')<.6&&p.burden<40&&!p.wetRecovery&&p.wet85Seconds<30&&!s.patches.some(z=>kindOf(z.id)!=='moss'&&z.W>1&&Math.hypot(p.x-z.x,p.y-z.y)<.06);
 if(t.kind==='drink'||t.kind==='edgeDrink')return !!springDrinkSource(z,springSip(p))&&a<60;
 if(t.kind==='splash')return z.water>=z.capacity*.2&&a<60&&p.energy>=30&&p.burden<40&&!p.wetRecovery;
 if(t.kind==='litterPlay')return (z.O>=.5||p.carriedLeaf?.amount>=.5)&&p.energy>=30&&p.burden<40&&!p.wetRecovery&&a<60&&z.W<=1;
 if(t.kind==='nutrition')return z.U>eps&&a<60&&z.W<=1;
 if(isLog(t.object))return t.kind==='rest'&&z.run<=Bamboo.LOG.WET&&a<50&&dry(s,t.object);
 if(t.kind==='rootDrink')return z.W>eps&&a<60&&p.burden<40&&!p.wetRecovery;
 if(type==='shade')return a<60&&!p.wetRecovery&&p.burden<40&&z.W<=.5;
 /* 1.2.4: in rain or wind the crevice is a refuge even when wet (it was refused once rain soaked it, leaving friends out in the storm) */if(type==='crevice'&&['safety','shelterRain'].includes(t.reason))return a<50;
 return a<50&&dry(s,t.object);
}
function needs(p,n=p.objectNeeds??{water:false,energy:false,nutrition:false,mood:false}){
 // SRS v2.34: drink / feed before leaving the fit band (warning line 5 inside it), up to the middle; 기운 below 40% of the pool
 // rests to 80%. The old mood is folded into 기운, so there is no separate mood need any more.
 const V=dep('vitals').targets(p);n.mood=false;
 for(const [k,v,start,end]of [['water',p.B,V.water.start,V.water.end],['energy',p.energy,V.energy.start,V.energy.end],['nutrition',p.nutrition,V.nutrition.start,V.nutrition.end]]){if(v<start)n[k]=true;if(v>=end-eps)n[k]=false;}
 return n;
}
function urgency(s,p){if(dep('weather-care').wind(s,p)>=60||p.burden>=60)return 0;if(p.B<20||p.energy<20||p.nutrition<20)return 1;return 2;}
// 0.8.3 (user: "케릭들 쉼터에 쉬러 잘 안 가던데" → 밤 잠·비 피하기): at night (from 'night' to 'dawn' of the game day) a friend
// without an urgent need goes to sleep, in the shelter if there is room, otherwise on moss / in leaf shade / by the stones,
// and stays until dawn; while it rains or snows it shelters there until it stops.
function sleepTime(s,p){return dep('vitals').sleepTime(s,p);}   // SRS v2.34 ST34-09: deep night for all, dusk when tired, shade lovers wake first
function rainCover(s,p){const E=dep('environment');return (stormy(s)||E.precipitation(s,'rain')+E.precipitation(s,'snow')>=.6)&&p.species!=='superbum'&&!(p.species==='neolbi'&&canShield(s,p))&&!dep('shelter').inside(s,p);}
/* 1.2.6: heavy rain for a friend whether it is already in cover or not (rainCover is false inside the shelter, so a hungry friend walked out to feed and straight back in) */function heavyRain(s,p){const E=dep('environment');return (stormy(s)||E.precipitation(s,'rain')+E.precipitation(s,'snow')>=.6)&&p.species!=='superbum';}
function strollWeather(s){
 const t=dep('environment').timeKey(s);
 return (t==='morning'||t==='noon'||t==='dusk')&&!rainy(s)&&!['rain','snow','storm'].includes(s.weather.kind);
}
function iceWeather(s){
 const e=dep('environment');
 return World.areaOpen(s,'lakeshore')&&World.iceEntry(s)&&strollWeather(s)&&s.weather.wind<30&&
  e.precipitation(s,'snow')===0&&e.precipitation(s,'rain')===0;
}
function sunnyIceBreak(s,p){
 // In the cool forest a settled sunny winter day reaches T=25 (35 - 15 + 5).
 return s.climate.T>=25&&p.energy>=60&&s.weather.kind==='sun'&&iceWeather(s);
}
function coldCall(s,p){const V=dep('vitals');if(!V.isCold(s,p)||dep('traits').ofPet(p).cold>=0||p.mounted)return false;if(sunnyIceBreak(s,p)||V.warmEnough(s,p))return false;if(dep('shelter').inside(s,p)||V.restingAt(p,'rock')&&V.rockSun(s,p.objectTask.object)>0)return false;/* SR-17: 억새숲에 사는(철 거처 포함) 친구에게는 억새 지붕 쉼터가 몸 덥히는 자리다 */if(homeLandOf(p)==='meadow'&&Decor.meadowRoof(s,p))return false;return true;}
// 1.2.1: a friend waits by 엘레판 for its leaf only when that can really happen (both healthy enough for a leaf umbrella,
// 엘레판 outside and not tied up) or the umbrella is already over it; otherwise it takes cover like everyone else
/* 1.2.19 (user: "우산문제도 pr"): two friends under 엘레판's leaf umbrella can stand right by the shelter door for the whole rain. A friend
   heading in (슈퍼범, 코로나) then found no way, re-booked, found no way again … — each failed search is the slowest thing the engine
   does (~0.1 s), every few seconds, all rain long. A door it cannot get through now counts like a full shelter: after 8 s it goes
   somewhere else, and keeps away for 5 minutes (a full shelter: 2). */
function blockedDoor(p){const a=p.shelter;return !!a&&(a.phase==='rerouting'||a.phase==='waitingOutside'&&['path','traffic'].includes(a.waitReason)||a.phase==='moving'&&!!p.walkPlan&&Array.isArray(p.walkPlan.pts)&&!p.walkPlan.pts.length);}
function underLeaf(s,p){if(s.social?.sessions?.some(a=>a.type==='CANOPY'&&a.ids.includes(p.id)))return true;const W=dep('weather-care');if(!W.leafFit(s,p)||gaveUpLeaf(s,p))return false;/* 1.2.3 (user: "봄에 큰비로 … 아무도 안 들어가"): the umbrella holds one friend; once 엘레판 has opened it over someone else the other friends nearby stopped waiting forever in the rain — now only a 엘레판 whose umbrella is still free counts */return s.individuals.some(z=>z.active&&z.species==='neolbi'&&z.id!==p.id&&!z.mounted&&!z.shelter?.facilityId&&!s.social?.sessions?.some(a=>a.ids.includes(z.id))&&!gaveUpLeaf(s,z)&&W.leafFit(s,z)&&s.weather.wind<W.limit(z)&&Math.hypot(z.x-p.x,z.y-p.y)<.3);}
// 엘레판 stays out in the rain only while a friend it could hold its leaf over is close by and outside
/* 1.2.6 (user: "겨울에도 … 큰 비에도 안들어가"): the wait for 엘레판's leaf umbrella could never end — the umbrella only opens for two friends with nothing else to do (and not beside wet moss), but the waiting friends kept what they were doing (엘리시 asleep on the sun rock, 엘레판 asleep on the moss) and stood in the downpour. A friend that has waited 10 s without the umbrella opening gives up on it for 2 minutes and takes cover */function gaveUpLeaf(s,p){return p.leafGiveUp>s.worldTick;}
function canShield(s,h){const W=dep('weather-care');return !h.shelter?.facilityId&&!gaveUpLeaf(s,h)&&W.leafFit(s,h)&&s.weather.wind<W.limit(h)&&s.individuals.some(z=>z.active&&z.id!==h.id&&!z.mounted&&!z.shelter?.facilityId&&W.leafFit(s,z)&&Math.hypot(z.x-h.x,z.y-h.y)<.35);}
/* 1.2.4 (user: "폭풍치는데 아무도 안 들어가"): a storm is shown as 폭풍 for its whole 110 s, but its first 20 s and last 30 s are only rain .35 · wind 45 — friends read that as drizzle and stayed out. The whole storm now counts as heavy rain */function stormy(s){return !!s.environment?.storm;}
function rainy(s){const E=dep('environment');return stormy(s)||E.precipitation(s,'rain')+E.precipitation(s,'snow')>=.25;}
function rainRefuge(s,p){
 if(p.species==='neolbi'&&canShield(s,p))return false;
 const E=dep('environment'),rain=E.precipitation(s,'rain'),traits=dep('traits').ofPet(p),band=dep('vitals').band(p);
 /* 1.3.141: caution does not move this threshold. Taking cover earlier shortens the time a friend
    spends in the rain, and that reaches further than it looks — the ant colonies that settle beside
    a standing ridley stopped forming, and friends gathered less sunlight. Caution leans on where a
    friend chooses to live instead (the rest term in the area score). */
 return ((rain+E.precipitation(s,'snow')>=.6||stormy(s))&&p.species!=='superbum'||
  p.B+6*rain*traits.wet>=(traits.rain>0?band.hi:band.warnHi))&&!underLeaf(s,p);
}
function safetyNeed(s,p){
 const wind=dep('shelter').inside(s,p)?s.weather.wind:dep('weather-care').wind(s,p);
 return wind>=60||p.burden>=40||p.wetRecovery||
  (p.leafRecovery||p.damage>=10)&&p.B>=40&&p.nutrition>=40;
}
function shelterNeed(s,p){
 if(!p?.active||p.mounted||dep('shelter').inside(s,p)||
    p.shelter?.phase==='held'&&p.shelter.beforeHeld==='restingInside')return null;
 if(safetyNeed(s,p))return 'safety';
 if(p.B<20||p.nutrition<20)return null;
 const task=p.objectTask;
 const check={...p,objectNeeds:{...p.objectNeeds}};
 if(['safety','shelterRain','warm','dry','energy','sleep'].includes(task?.reason)&&!goalsDone(s,check,task))return task.reason;
 if(rainy(s)&&rainRefuge(s,p))return 'shelterRain';
 if(coldCall(s,p))return 'warm';
 if(sleepTime(s,p))return 'sleep';
 if(!rainy(s)&&p.B>dep('vitals').band(p).hi)return 'dry';
 const need=needs(check);
 return need.energy&&!need.water&&!need.nutrition?'energy':null;
}
function shelterRest(s,p,reason){
 const tick=s.worldTick;
 p.objectTask={x:p.x,y:p.y,object:'shelter',kind:'rest',reason,free:false,arrived:true,
  serial:s.objects.nextSession++,since:tick,grade:urgency(s,p),remaining:0,stalled:0,deadline:tick+10};
 p.objectArrived=true;p.nextObjectChoice=tick+5;p.target='shelter';p.action='rest';p.drinkCycle=false;
 delete p.restCooldown;
}
function goalsDone(s,p,t){const n=needs(p);if(t.complete)return true;if(t.free)return t.remaining<=0;
 if(t.reason==='bundleMeal')return !Bundle().hasMeal(s,p)||n.water;
 if(t.reason==='safety')return dep('weather-care').wind(s,{...p,shelter:{phase:'outside'}})<50&&!p.wetRecovery&&!p.leafRecovery&&p.burden<40&&p.damage<10&&s.weather.wind<50;
 if(t.reason==='sleep')return !sleepTime(s,p);if(t.reason==='shelterRain')return !rainy(s)&&!(t.nearRefuge&&Bamboo.lightRain(s));if(t.reason==='dry')return p.B<=dep('vitals').band(p).mid+2;if(t.reason==='warm'){const V=dep('vitals');return !V.isCold(s,p)||sunnyIceBreak(s,p)||
  !dep('shelter').inside(s,p)&&V.warmEnough(s,p);}
 if(t.reason==='water')return !n.water;if(t.reason==='nutrition')return !n.nutrition;
 if(kindOf(t.object)==='moss')return !n.energy&&!n.mood;
 return t.reason==='energy'?!n.energy:t.reason==='mood'?!n.mood:false;
}
function points(s,p,id,kind,reason){
 if(kind==='rest'&&kindOf(id)==='crevice')return creviceDoors(s,id);
 if(id==='shelter'){if(p.restCooldown>s.worldTick)return [];const Sh=dep('shelter');if(Sh.inside(s,p))return [{x:p.x,y:p.y}];/* 1.2.10 (user: "쉼터 찾으러 가다가 쉼터 차 있으면 … 다시 쉴 곳 찾다가 차 있던 쉼터 갔다가 … 무한 뺑뺑이"): friends that had already picked the shelter but were not seated or booked yet were not counted, so at nightfall or in rain everyone picked it, walked to the door, waited 8 s, gave up and came back two minutes later. A full shelter (seats taken, booked or already chosen by others) is now not picked at all, except when the wind is dangerous, where waiting at the door is still the safest */const danger=dep('weather-care').wind(s,p)>=60,pend=danger?[]:s.individuals.filter(q=>q.id!==p.id&&q.active&&!q.mounted&&q.objectTask?.object==='shelter'&&!q.shelter?.facilityId),open=f=>Sh.room(s,f,p)&&(danger||(()=>{const v=Sh.ledger(s,f,p.id);return v.friends+pend.length<v.seats&&v.free-pend.reduce((n,q)=>n+Sh.units(q),0)>=Sh.units(p);})());
  const meal=reason==='bundleMeal';
  return s.shelters.facilities.filter(f=>open(f)&&(!meal||Bundle().available(f,p))).flatMap(f=>{
   const q=meal?Sh.reachableSeat(s,f,p,dep('spatial'),q=>Bundle().inReach(f,q),Bundle().seatPoint(f)):
    Sh.seat(s,f,p,q=>!!dep('spatial').route(s,p,Sh.entry(f,q),p.id));
   return q?[Sh.entry(f,q)]:[];
  });}
 const r=region(s,id,kind),g=scale(s,id),large=dep('shelter').units(p)>4;
 if((Gobi.isPile(id)||isShoot(id)||isLog(id))&&kind==='nutrition'){
  const side=p.x<r.x?-1:1,edge=(r.rx+footprint(p).rx*.5)*side,front={x:r.x,y:r.y+.017};
  const seats=[{x:r.x+edge,y:r.y},{x:r.x-edge,y:r.y},front,{x:r.x,y:r.y}];
  if(dep('spatial').distance(p,front)<.001)return [front,...seats.slice(0,2),seats[3]];
  return seats;
 }
 const offsets=kind==='edgeDrink'?[[0,0]]:large?[[0,0],[-.015,0],[.015,0]]:[[0,0],[-.035,0],[.035,0],[-.065,0],[.065,0],[0,.014],[0,-.014]];
 const spots=offsets.map(([x,y])=>({x:r.x+x*g,y:r.y+y*g}));
 if(id===Ruins.STEPS&&kind==='rest'&&stairMorning(s,patch(s,id))){
  const side=patch(s,id).flip?-1:1;
  // Leave the other side of the real top tread open when the first friend sits.
  spots.unshift({x:r.x-.044*side,y:r.y},{x:r.x+.044*side,y:r.y});
 }
 if(kind==='nutrition'&&kindOf(id)==='litter'){
  const edge=r.rx+footprint(p).rx*.5;
  spots.push({x:r.x-edge,y:r.y},{x:r.x+edge,y:r.y});
 }
 return spots;
}
function litterPathCooling(s,p,id){return p?.litterRouteRetry?.some(r=>r.object===id&&r.until>s.worldTick);}
function option(s,p,id,kind,reason,free=false,avoidFriends=false){
 const Space=dep('spatial'),Sh=dep('shelter'),z=patch(s,id);if(!z)return {fail:'stored',object:id,kind};   /* 1.2.6: put away in the 보관함 */
 // The crevice gap holds one friend at a time. A second friend used to be blocked by its
 // body on the way, gave up and chose the crevice again, so it looked frozen "heading to the crevice".
 const type=kindOf(id);
 if(type==='litter'&&litterPathCooling(s,p,id))return {fail:'blocked_path',object:id,kind};
 if(type==='crevice'&&s.individuals.some(z=>z.id!==p.id&&z.active&&z.objectTask?.object===id))return {fail:'capacity',object:id,kind};if(Gobi.isPile(id)||isShoot(id)||isLog(id)){
  if(isLog(id)?!logHasSeat(s,z,p):s.individuals.filter(q=>q!==p&&q.active&&q.objectTask?.object===id).length>=(isShoot(id)?1:Bamboo.LOG.SEAT))return {fail:'capacity',object:id,kind};
 }else if(id!=='shelter'&&used(s,id,p.id)+(kind==='nutrition'?Math.min(Sh.units(p),spaceCapacity(s,id)):Sh.units(p))>spaceCapacity(s,id))return {fail:'capacity',object:id,kind};   /* 1.0: a big friend may eat at compost alone */
 let fail='shape',best;
 for(const q of points(s,p,id,kind,reason)){
  const t={...q,object:id,kind,reason,free};
  if(!effectsValid(s,p,t)){fail=type==='spring'&&!springDrinkSource(z,springSip(p))?'empty_water':kind==='litterPlay'&&z.O<.5?'no_play_leaves':kind==='nutrition'&&z.U<=eps?'no_nutrients':'unsafe_weather';continue;}
  // 1.0: eating compost only needs the friend beside it, so a big friend (grown 슈퍼범) is not shut out of 영양
  if(id!=='shelter'&&!fits(s,p,id,q,kind))continue;
  if(id!=='shelter'&&s.individuals.some(z=>z.id!==p.id&&z.active&&(z.objectTask?.object===id&&Space.distance(z.objectTask,q)<.4*(Space.diameter(p)+Space.diameter(z))||Space.distance(z,q)<.4*(Space.diameter(p)+Space.diameter(z))))){fail='capacity';continue;}
  if(!Space.walkable(s,q,p.id)){fail='blocked_path';continue;}
  const ascending=id===Ruins.STEPS&&!Space.onRock(s,p),start=ascending?Ruins.stairApproach(z):q;
  const route=Space.route(s,p,start,p.id,avoidFriends);if(!route){fail='blocked_path';continue;}
  const stairs=ascending?[start,...Ruins.stairTreads(z),q]:[];
  if(stairs.slice(1).some((point,j)=>!Space.segment(s,stairs[j],point,p.id))){fail='blocked_path';continue;}
  const seconds=[...route,...stairs.slice(1)].reduce((a,z,i,all)=>a+Space.distance(i?all[i-1]:p,z),0)/Space.gait(p,s).speed;
  const target={water:50,energy:80,nutrition:50,mood:80},key={water:'B',energy:'energy',nutrition:'nutrition',mood:'mood'};
  let score=reason==='safety'?100:100*clamp(((target[reason]||75)-(p[key[reason]]||0))/(target[reason]||75),0,1);
  if(id==='moss'&&needs(p).energy&&needs(p).mood)score+=20*Math.max((75-p.energy)/75,(80-p.mood)/80);
  if(reason==='energy')score+=(rates[type]||0)*8;/* 1.0.1: a friend that feels the cold rests in the warm shelter on a cold day */if(['energy','sleep','warm'].includes(reason)&&dep('traits').ofPet(p).cold<0&&dep('vitals').isCold(s))score+=id==='shelter'?60:type==='rock'&&dep('vitals').rockSun(s,id)>5?30+dep('vitals').rockSun(s,id)*.5:0;/* 1.0.2: a sun rock that holds a lot of sun (over 60) is chosen before the shelter */if(!p.objectTask&&p.action==='rest'&&p.target==='shelter'&&id==='shelter'&&reason==='energy')score+=35;if(reason==='safety'&&dry(s,id))score+=20;if(reason==='water')score+=type==='spring'?45:type==='moss'&&dep('traits').ofPet(p).hex.water<=2&&p.B>=dep('vitals').band(p).lo?60:-30;if((reason==='sleep'||reason==='shelterRain')&&id==='shelter')score+=40;if(reason==='dry')score+=type==='rock'&&dep('vitals').rockSun(s,id)>5?60:id==='shelter'?40:20;
  // SRS v2.40 HD-07: 분가한 친구는 집이 있는 땅의 잠자리·쉼 자리를 조금 멀어도 먼저 고른다(걸어서 30초 몫).
  // SRS v2.41 SR-09: 철 거처도 같은 끌림을 받는다(homeLand).
  /* SR-12: 철 거처에 머무는 동안은 그 땅의 물과 먹이도 같은 몫만큼 먼저 고른다(분가한 집은 예전 그대로 잠자리·쉼만).
     그 땅에 쓸 수 있는 것이 없으면 다른 땅의 것을 그대로 고른다 — 목마름·배고픔을 참게 하지 않는다. */
  if(homeLandOf(p)&&(HOME_REST.includes(reason)||seasonStay(p)&&SEASON_KEEP.includes(reason))&&lifeArea(s,q)===homeLandOf(p))score+=INDEPENDENT_HOME;
  if(free)score=30+(type==='moss'?(p.personality.c||0)*3:kindOf(id)==='litter'?(p.personality.a||0)*3:0);
  score-=seconds*2+(p.lastObject?.object===id&&s.worldTick-p.lastObject.tick<60?20:0);
  const option={...t,score,travelSeconds:seconds,...(ascending?{stairLeg:0}:{})};
  if(id!=='shelter'||!World.southOpen(s))return option;
  if(!best||score>best.score)best=option;
 }
 return best||{object:id,kind,fail};
}
const feedingRate=p=>dep('vitals').COMPOST_FEED*dep('traits').ofPet(p).nutr;
// A few seconds' worth of compost is a meal. Prefer that over the trace a
// pile has just made this tick, but keep the trace viable if no meal can be reached.
const mealSize=p=>Math.min(10*feedingRate(p),Math.max(eps,50-p.nutrition));
const mealStock=(p,z)=>!!z&&z.U>=mealSize(p);
const MEAL_WINDOW=30;
// Measure net nutrition, including upkeep and pests. Travel never counts as eating.
// A newly drained pile gets one early check. With no better meal, keep taking
// real crumbs and wait for the next window instead of routing every five seconds.
function reviewMeal(s,p,t){
 const now=s.worldTick;
 if(t.mealAt==null){t.mealAt=now;t.mealBase=p.nutrition;} // existing saves
 if(now-t.mealAt>=MEAL_WINDOW){
  const stalled=p.nutrition<=t.mealBase+eps;
  t.mealBase=p.nutrition;t.mealAt=now;
  t.checkedTrace=true;
  if(!stalled)delete t.fromMeal;
  return stalled||!mealStock(p,patch(s,t.object));
 }
 if(!t.checkedTrace&&patch(s,t.object)?.U<feedingRate(p)){
  t.checkedTrace=true;
  return true;
 }
 return false;
}
const inMeadow=(s,p)=>World.areaOpen(s,'meadow')&&p.y>=World.SOUTH_STREAM.end;
const MEADOW_WIND_OFFSETS=[[.17,0],[-.17,0],[0,.105],[0,-.105],[.25,.10],[-.25,.10],[.25,-.10],[-.25,-.10]];
/* 1.3.107 반그늘 쉼터: 대숲은 바람이 막혀 그늘만으로는 더위가 가시지 않는다. 공터 북쪽 가장자리는
   둘레 벽의 그늘과 공터로 드는 바람이 함께 닿아, 더운 시간에 실제로 체감온도가 가장 낮은 자리다. */
function bambooCool(s,p){
 if(p.stroll||!World.areaOpen(s,'lower')||!dep('vitals').isDay(s)||s.weather.wind>=45||rainy(s)||s.weather.kind==='snow')return null;
 const V=dep('vitals'),here=V.temperature(s,p);
 if(here.label!=='더움')return null;
 const Space=dep('spatial'),inside=Bamboo.inside(p);
 const sites=inside?[Bamboo.restSpot(s)]:[.48,.62,.73].flatMap(depth=>{
  const y=Bamboo.Y1-depth;
  return [-.22,.22].map(offset=>({x:Bamboo.trailX(y)+offset,y}));
 });
 const q=sites.find(point=>{
  const away=Space.distance(p,point);
  if(away>(inside?2.6:1.30)||away<.06||Bamboo.shade(s,point)<.2||V.temperature(s,{...p,...point}).value>here.value-3)return false;
  if(s.individuals.some(other=>other!==p&&other.active&&!other.mounted&&
   (Space.distance(other,point)<.13||other.stroll?.shade==='bamboo'&&Space.distance(other.stroll,point)<.13)))return false;
  return Space.walkable(s,point,p.id)&&!!Space.route(s,p,point,p.id);
 });
 return q?{...q,shade:'bamboo'}:null;
}
function grassPocket(s,p,W){
 if(!inMeadow(s,p)||W.outdoorWind(s,p)<23||Grass.windCover(s,p)>=.17)return null;
 const Space=dep('spatial'),obstacles=Space.obstacles(s),current=W.wind(s,p);
 for(const [dx,dy] of MEADOW_WIND_OFFSETS){
  const q={x:p.x+dx,y:p.y+dy};
  if(Grass.windCover(s,q)<.17||!Space.walkable(s,q,p.id,undefined,obstacles)||
   !Space.segment(s,p,q,p.id,obstacles))continue;
  const wind=W.wind(s,{...p,...q});
  if(wind<58&&wind<=current-5)return {...q,windbreak:'silvergrass'};
 }
 return null;
}
function meadowMeal(s,p,skip,avoid,attempts){
 const Space=dep('spatial');
 // 겨울 억새: 바람들판에 쌓인 낙엽더미(억새 거름)도 이곳 끼니다. 더피 더미와 같은 순서로 고른다.
 // A trace cannot pull a friend back from a stocked meal across the creek.
 const min=mealSize(p);
 // Finish a single Gobi bite already underfoot without travelling to a depleted mound.
 const seated=z=>!p.objectTask&&Gobi.isPile(z.id)&&z.U>eps&&Space.distance(p,{x:z.x,y:z.y+.017})<.001;
 const piles=[...Gobi.piles(s),...dep('litter').piles(s).filter(z=>inMeadow(s,z))]
  .filter(z=>z.id!==skip&&z.id!==avoid&&(z.U>=min||seated(z))&&z.W<=1&&!litterPathCooling(s,p,z.id))
  .sort((a,b)=>Space.distance(p,a)-Space.distance(p,b)||a.id.localeCompare(b.id));
 for(const pile of piles.slice(0,2)){
  attempts.push(pile.id);
  const meal=option(s,p,pile.id,'nutrition','nutrition');
  if(!meal.fail&&(pile.U>=min||meal.travelSeconds===0))return meal;
 }
 return null;
}
function litterSpots(s,key,p,skip,tried){
 const fed=key==='U',beds=patchesOf(s,'litter');
 const nearest=z=>p?Math.hypot(z.x-p.x,z.y-p.y):0;
 const resident=fed&&p&&inMeadow(s,p),min=fed&&p?mealSize(p):0;
 const nearbySoil=fed&&p?[...Gobi.piles(s),...Bamboo.liveShoots(s),...Bamboo.logs(s)]
  .filter(z=>resident&&Gobi.isPile(z.id)||dep('spatial').distance(p,z)<.90):[];
 const piles=[...dep('litter').piles(s),...nearbySoil].filter(z=>
  z.id!==skip&&!tried?.includes(z.id)&&!litterPathCooling(s,p,z.id)&&(fed?z.U>eps&&z.W<=1:z.O>=.5))
  .sort((a,b)=>(fed&&p?Number(b.U>=min)-Number(a.U>=min):0)||
   nearest(a)-nearest(b)||a.id.localeCompare(b.id));
 // Bound route searches to two piles; the placed litter beds are also candidates.
 return [...piles.slice(0,2).map(z=>z.id),...(fed?beds.filter(z=>z.id!==skip).map(z=>z.id):['litter'])];
}
// 0.8.5 빈 땅 산책 (user: "1번 ㄱㄱ"): a free friend sometimes walks out to the open ground of the wide forest (0.7.0 ring
// outside the old garden), lingers there for a while and then chooses again. It only happens on a free choice (no need,
// not night, not rain), keeps no object or resource, and any need, night, rain or danger ends it.
const SHORE_WALK=Object.freeze({spring:.3,summer:.5,autumn:.25,winter:.15}),STROLL=Object.freeze({reach:.9,chance:.4,min:.25,linger:10,lingerSpread:9,deadline:90});
const MEADOW_RETURN_WAIT=240;
const LIFE_AREAS={
 forest:{label:'이끼숲',neighbors:['lakeshore','south','lower'],spots:[[.77,.87],[.84,.42]]},
 lakeshore:{label:'호숫가',neighbors:['forest','south'],spots:[[1.42,.90],[2.36,1.13]]},
 south:{label:'남쪽 숲',neighbors:['forest','lakeshore','creek','meadow'],spots:[[1.39,1.60],[2.31,1.70]]},
 creek:{label:'시냇가',neighbors:['south','meadow'],spots:[[1.79,2.04],[1.86,2.83]]},
 meadow:{label:'억새숲',neighbors:['creek','south'],spots:[[1.56,3.48],[1.63,World.layout?3.992:4.49],[.95,3.68],[2.20,3.55]]},
 // 대숲은 샛길을 따라 들어가 공터에서 쉰다. 멈출 자리는 모두 샛길 위에 둔다.
 lower:{label:World.REGION_NAMES.lower,neighbors:['forest'],spots:[...[.27,.84,2.02,2.62].map(depth=>World.layout?.mapY(Bamboo.Y1-depth)??Bamboo.Y1-depth).map(y=>[Bamboo.trailX(y),y]),
  [Bamboo.REST.x,Bamboo.REST.y]]}
};
const AREA_MEMORY=2400,AREA_REVISIT=120;
const REGIONAL_VISITS={
 water:{area:'creek',label:'시냇가',going:'바람이 잔잔해 시냇가로 가고 있어요',there:'시냇가에 앉아 물소리를 듣고 있어요',past:'잔잔한 시냇가에서 물소리를 들었어요.'},
 lee:{area:'meadow',label:'억새숲 바람막이',going:'억새숲에서 바람이 덜 드는 자리로 가고 있어요',there:'억새 뒤에 앉아 바람을 피하고 있어요',past:'억새 뒤에서 바람을 피해 쉬었어요.'},
 thaw:{area:'creek',label:'얼음이 풀린 시냇가',season:'spring',going:'얼음이 풀린 시냇가로 가고 있어요',there:'얼음이 풀린 시냇물을 내려다봐요',past:'얼음이 풀린 시냇가를 다시 찾았어요.'},
 heads:{area:'meadow',label:'가을 억새 이삭',season:'autumn',going:'가을 억새 이삭을 보러 가고 있어요',there:'올가을 올라온 억새 이삭을 바라봐요',past:'올가을 처음 올라온 억새 이삭을 보러 갔어요.'},
 'bamboo-bench':{area:'lower',label:'대숲 쉼터'},
 'storm-bamboo':{area:'lower',label:'강풍이 지난 그늘 대숲',going:'바람이 잦아든 대숲으로 돌아가고 있어요',there:'쓰러진 대나무 곁을 살펴봐요',past:'강풍이 지나간 뒤 쓰러진 대나무를 살펴봤어요.'}
};
/* 1.3.141 2단계: each species has one outing of its own. The six shared outings above are taken by
   anyone; these belong to a single kind of friend and use what that friend already does — 리들리 by
   the shoots it sniffs, 코로나 by the fallen culm it rakes, 슈퍼범 at the shallow water it catches.
   No new art: the stroll poses already cover looking around, sniffing and sitting. One per friend a day. */
const SPECIES_VISITS=Object.freeze({
 ridley:{area:'lower',near:'shoot',label:'죽순 곁',
  going:'대숲 죽순 곁으로 가고 있어요',there:'죽순에 코를 대고 냄새를 맡아요',past:'대숲에서 죽순 냄새를 맡았어요.'},
 bonbon:{area:'creek',near:'creek',label:'여울 곁',
  going:'시냇가 여울로 가고 있어요',there:'여울 곁에서 물안개를 피워요',past:'시냇가 여울에 물안개를 피웠어요.'},
 neolbi:{area:'meadow',near:'wall',label:'돌담 뒤',
  going:'바람들판 돌담 뒤로 가고 있어요',there:'돌담에 기대 잎을 활짝 펴요',past:'바람들판 돌담 뒤에서 잎을 폈어요.'},
 bosong:{area:'creek',near:'creek',label:'물가 흙',
  going:'시냇가 물가로 가고 있어요',there:'물가 흙을 킁킁 살펴요',past:'시냇가 물가 흙을 살폈어요.'},
 jureong:{area:'lower',near:'log',label:'쓰러진 줄기',
  going:'쓰러진 대나무 쪽으로 가고 있어요',there:'줄기 둘레의 대잎을 긁어모아요',past:'쓰러진 대나무 둘레의 대잎을 긁어모았어요.'},
 duri:{area:'forest',near:'pile',label:'낙엽더미',
  going:'낙엽더미 쪽으로 가고 있어요',there:'늘어진 잎을 낙엽 위에 펼쳐요',past:'낙엽더미 곁에 늘어진 잎을 펼쳤어요.'},
 superbum:{area:'lakeshore',near:'shore',label:'얕은 물가',
  going:'호숫가 얕은 물로 가고 있어요',there:'둥지잎을 기울여 물을 받아요',past:'호숫가에서 둥지잎에 물을 받았어요.'},
 maria:{area:'lakeshore',near:'shore',label:'물가',
  going:'호숫가로 가고 있어요',there:'물속을 들여다봐요',past:'호숫가에서 물속을 들여다봤어요.'},
 dico:{area:'forest',near:'moss',label:'이끼 곁',
  going:'이끼 곁으로 가고 있어요',there:'이끼 사이로 잎을 살펴요',past:'이끼 사이에서 잎을 살폈어요.'},
 madi:{area:'meadow',near:'grass',label:'억새 사이',
  going:'억새 사이로 가고 있어요',there:'억새 이삭 사이로 빼꼼 내밀어요',past:'억새 이삭 사이로 빼꼼 내밀었어요.'}});
/* 바람들판은 숲에서 멀어 친구가 좀처럼 닿지 않는다. 재어 보니 엘레판과 마디의 나들이는 한 번도
   일어나지 않았다. 그래서 두 친구에게는 가까운 숲에서 할 수 있는 같은 결의 일을 하나 더 둔다.
   바람들판까지 간 날에는 위의 자리를, 그렇지 않은 날에는 아래 자리를 쓴다. */
const NEAR_VISITS=Object.freeze({
 neolbi:{area:'south',near:'shelf',label:'돌선반 곁',
  going:'남쪽 숲 돌선반 곁으로 가고 있어요',there:'돌선반에 기대 잎을 활짝 펴요',past:'남쪽 숲 돌선반 곁에서 잎을 폈어요.'},
 madi:{area:'forest',near:'spring',label:'샘터 돌 틈',
  going:'샘터 돌 틈으로 가고 있어요',there:'샘터 돌 틈으로 빼꼼 내밀어요',past:'샘터 돌 틈으로 빼꼼 내밀었어요.'}});
const visitRows=species=>[SPECIES_VISITS[species],NEAR_VISITS[species]].filter(Boolean);
const SPECIES_VISIT_RETRY=90;
/* How far a friend will set out for its own outing. The shared strolls stay within 0.9 because a
   friend picks one every few seconds; this one happens once a day and measures a path twice at
   most, so it may cross a region. */
const VISIT_REACH=2.6;
// Where each of those outings can actually stand, taken from what already exists in that area.
function speciesSites(s,p,near){
 if(near==='shoot')return Bamboo.liveShoots(s);
 /* A culm only falls in a gale, so most days there is none. 코로나 then rakes the clearing instead —
    the same work, a place that is always there. */
 if(near==='log'){const logs=Bamboo.logs(s).filter(z=>z.run<=Bamboo.LOG.WET);
  return logs.length?logs.map(z=>Bamboo.compostSpot(z)):[Bamboo.REST];}
 if(near==='pile')return dep('litter').piles(s);
 if(near==='moss')return patchesOf(s,'moss');
 // Grass.plants holds only what the player planted; oldLeafSites is where the silvergrass really stands.
 if(near==='grass')return Grass.oldLeafSites(s,p,1.48)||[];
 if(near==='wall'){const w=Ruins.active(s,'fortress-wall');return w?[w]:[];}
 if(near==='shelf')return World.stoneShelves?.(s)||[];
 if(near==='spring')return springs(s);
 if(near==='shore'){const q=World.shorePoint?.(s,p);return q?[q]:[];}
 return [];
}
function speciesGoal(s,p,row){
 const Space=dep('spatial');
 if(row.near==='creek'){
  const Creek=dep('creek-neighbors');
  if(World.streamIce(s)>=.25||!Creek.strollSafe(s,p))return null;
  return Creek.strollDestination(s,p,true);
 }
 const sites=speciesSites(s,p,row.near).filter(q=>Number.isFinite(q?.x)&&Number.isFinite(q?.y));
 if(!sites.length)return null;
 const spots=[];
 for(const q of sites)for(const [dx,dy] of [[.13,.03],[-.13,.03]])spots.push({x:q.x+dx,y:q.y+dy});
 spots.sort((a,b)=>Space.distance(p,a)-Space.distance(p,b));
 let checks=0;
 for(const q of spots){
  const d=Space.distance(p,q);
  if(d<.14||d>VISIT_REACH||lifeArea(s,q)!==row.area||Space.onRock(s,q)||World.inWater(s,q)||
   !Space.walkable(s,q,p.id)||
   s.individuals.some(o=>o!==p&&o.active&&!o.mounted&&
    (Space.distance(o,q)<.12||o.stroll?.species&&Space.distance(o.stroll,q)<.12)))continue;
  if(checks++>=2)return null;
  if(Space.route(s,p,q,p.id))return {x:q.x,y:q.y};
 }
 return null;
}
function speciesOuting(s,p){
 const rows=visitRows(p.species);
 if(!rows.length)return null;
 const E=dep('environment'),day=Math.floor(E.calendar(s).into/E.DAY_SECONDS);
 const stamp=E.calendar(s).year+'-'+E.calendar(s).index+'-'+day;
 if(p.speciesVisitDay===stamp||s.worldTick-(p.speciesVisitTry??-1e9)<SPECIES_VISIT_RETRY)return null;
 /* The place has to be within reach: the friend is already there, or one area away. Otherwise a
    friend in the moss forest would measure a path to the wind meadow every time and never get there. */
 const here=lifeArea(s,p);
 let row=null,goal=null;
 for(const candidate of rows){
  if(!World.areaOpen(s,candidate.area))continue;
  if(here!==candidate.area&&!LIFE_AREAS[here]?.neighbors.includes(candidate.area))continue;
  const found=speciesGoal(s,p,candidate);
  if(found){row=candidate;goal=found;break;}
 }
 if(!goal)return null;
 const Space=dep('spatial'),seconds=Space.distance(p,goal)/Space.gait(p,s).speed;
 /* The day is stamped on arrival, not on setting out. A friend that has just moved in is in the
    middle of its first day, and that clears the walk on the next tick; stamping here would spend
    the day on a walk that never happened. */
 p.speciesVisitTry=s.worldTick;
 return {...goal,species:p.species,speciesDay:stamp,areaVisit:row.area,layout:s.layoutRevision,since:s.worldTick,
  deadline:s.worldTick+Math.max(90,Math.ceil(seconds*2)+18),linger:16};
}
const DISCOVERY_SHORES=[{x:1.55,y:.82},{x:1.78,y:1.00},{x:2.50,y:1.07}];
const DISCOVERY_MEADOWS=[{x:1.54,y:1.86},{x:1.86,y:1.79},{x:2.34,y:1.64}];
const SHELF_LINGER=28,SHELF_RETURN=180,SHELF_ENERGY=1;
const SHELF_MEMORY_LIMIT=4;
const SHELF_RECALL_RADIUS=1.05,SHELF_FRIEND_RECALL=.88,SHELF_SOLO_RECALL=.37;
const AFFINITY=Object.freeze({sharedSeconds:15,interval:180,daily:2,familiar:3,close:8});
const FIRST_ACTIVITIES=new Set(['walk','shelf','after-rain','creek-watch','meadow-meal','shelter','canopy']);
// 1.3.161: 비 오는 날과 밤에 친구들은 한 쉼터에 나란히 앉아 하루 1,200초 넘게 함께 보내는데,
// 그 시간이 친해지는 일로 세어지지 않았다 — 만남은 낮·맑음·바람 30 미만에서만 열려서 열흘을 돌려도
// 한 쌍이 넉 점을 넘지 못했다. 돌선반과 같은 방식으로 한 지붕 아래 보낸 시간을 센다.
const SHELTER_SHARED=60;
const FIRST_HELP_MIN=Object.freeze({mend:5,brush:10,swim:10});
const shelfMeetings=new WeakMap(),shelterMeetings=new WeakMap(),crossingWalks=new WeakMap(),bambooCompanies=new WeakMap();
function copyForTick(from,to){
 const meetings=shelfMeetings.get(from);
 if(meetings?.size)shelfMeetings.set(to,new Map(meetings));
 const roofs=shelterMeetings.get(from);
 if(roofs?.size)shelterMeetings.set(to,new Map(roofs));
 const crossing=crossingWalks.get(from);
 if(crossing)crossingWalks.set(to,{...crossing,plan:crossing.plan?{...crossing.plan}:null});
 const bamboo=bambooCompanies.get(from);
 if(bamboo)bambooCompanies.set(to,{...bamboo,plan:bamboo.plan?{...bamboo.plan}:null});
 return to;
}
const pairIds=(a,b)=>[a.id,b.id].sort();
const pairKey=(a,b)=>JSON.stringify(pairIds(a,b));
function affinity(s,a,b){return s.objects?.friendships?.[pairKey(a,b)]?.points??0;}
// points returns to zero each time a pouch is handed over, so it cannot say how long two friends have known each other.
function affinityTotal(s,a,b){
 const pair=s.objects?.friendships?.[pairKey(a,b)];
 return pair?.total??pair?.points??0;
}
function friendRelationships(s,p){
 const records=s.objects?.friendships;
 let closest=null,recent=null;
 if(!records)return {closest,recent};
 for(const friend of s.individuals){
  if(friend.id===p.id)continue;
  const pair=records[pairKey(p,friend)];
  if(!pair||!pair.points&&!pair.sporeHost)continue;
  const rank=pair.points+(pair.sporeHost?AFFINITY.close+1:0);
  const bond={friend,sharedPlace:!!pair.walkSpot&&pair.walkSpot.last>pair.walkSpot.first,points:pair.points,sharedSpore:!!pair.sporeHost,firstHelp:pair.firstHelp,
   firstActivity:pair.firstActivity,firstMetAt:pair.firstMetAt,rank,last:pair.last};
  if(!closest||(friend.active===closest.friend.active
    ?rank>closest.rank||rank===closest.rank&&pair.last>closest.last
    :friend.active))closest=bond;
  if(friend.active&&pair.firstMetAt!==undefined&&(!recent||pair.firstMetAt>recent.firstMetAt||
    pair.firstMetAt===recent.firstMetAt&&friend.id<recent.friend.id))recent=bond;
 }
 return {closest,recent};
}
function closestFriend(s,p){return friendRelationships(s,p).closest;}
function crossingActive(s,id){
 const plan=crossingWalks.get(s)?.plan;
 return !!plan&&(plan.leader===id||plan.buddy===id);
}
function crossingReady(s,p,held,busy){
 const t=p?.stroll;
 return p?.active&&p.id!==held&&!busy.has(p.id)&&!p.mounted&&p.action==='wander'&&!p.objectTask&&!p.guideTo&&
  !p.skill&&!p.skillHold&&!p.shelterRequest&&p.shelter?.phase==='outside'&&!p.wetRecovery&&!p.leafRecovery&&
  p.burden<40&&p.damage<10&&(!t||t.arrivedAt==null&&!t.windMeadow&&!t.firstSouth&&!t.windbreak&&!t.shade&&!t.creek&&!t.perch&&
  !t.heat&&!t.lake&&!t.puddle&&!t.shelf&&!t.ice&&!t.board&&t.deadline>=s.worldTick)&&
  !Object.values(needs(p,{...p.objectNeeds})).some(Boolean)&&!sleepTime(s,p)&&!coldCall(s,p);
}
function crossingRoute(s,p,buddy,nodes,goal){
 const Space=dep('spatial'),entry=nodes[0],exit=nodes.at(-1),length=Space.distance(entry,exit);
 if(length<.01)return null;
 const forward=(n,side=0)=>({x:exit.x+((exit.x-entry.x)*n-(exit.y-entry.y)*1.6*side)/length,
  y:exit.y+((exit.y-entry.y)*n+(exit.x-entry.x)*side/1.6)/length});
 const dry=(q,o)=>!World.inStream(s,q)&&!World.streamStep(s,q)&&Space.walkable(s,q,o.id);
 const leaderExit=forward(.22),buddyExit=forward(.066);
 const span=Space.distance(exit,goal),ratio=Math.min(.72,.93/Math.max(.01,span));
 const pathSide=Math.sign(buddy.x-p.x)||1;
 const along={x:exit.x+(goal.x-exit.x)*ratio,y:exit.y+(goal.y-exit.y)*ratio};
 const reunion=[{...along,x:along.x+pathSide*.14},{...along,x:along.x-pathSide*.14},forward(.30,.15),forward(.30,-.15)]
  .find(q=>dry(q,buddy)&&Space.segment(s,buddyExit,q,buddy.id)&&
  Space.distance(q,leaderExit)>.15);
 if(!dry(leaderExit,p)||!dry(buddyExit,buddy)||!reunion||
  !Space.segment(s,exit,leaderExit,p.id)||!Space.segment(s,exit,buddyExit,buddy.id)||
  !Space.canStepDirectly(s,p,entry)||!Space.segment(s,buddy,entry,buddy.id)||!Space.route(s,leaderExit,goal,p.id))return null;
 return {leader:p.id,buddy:buddy.id,leaderSince:p.stroll.since,buddySince:buddy.stroll?.since,
  nodes,leaderExit,buddyExit,reunion,area:lifeArea(s,reunion)===goal.areaVisit?goal.areaVisit:null,
  phase:'invite',leg:0,stalled:0,goAt:s.worldTick+2,until:s.worldTick+29,layout:s.layoutRevision};
}
function crossingFrame(s,held,busy,visible){
 const ready=p=>crossingReady(s,p,held,busy);
 const common=visible&&World.areaOpen(s,'creek')&&!World.streamClosed(s)&&strollWeather(s)&&s.weather.wind<35;
 const previous=crossingWalks.get(s);
 if(previous?.plan){
  const plan=previous.plan,a=s.individuals.find(p=>p.id===plan.leader),b=s.individuals.find(p=>p.id===plan.buddy);
  if(common&&plan.layout===s.layoutRevision&&s.worldTick<plan.until&&ready(a)&&ready(b)&&
     a.stroll?.since===plan.leaderSince&&b.stroll?.since===plan.buddySince)return plan;
  previous.plan=null;
 }
 if(!common||s.worldTick<(previous?.after??0))return null;
 const Space=dep('spatial'),bridges=World.streamGeometry(s)?.crossings??[];
 if(!bridges.length)return null;
 for(const a of s.individuals){
  const trip=a.stroll;
  if(!trip?.areaVisit||!ready(a)||World.inStream(s,a)||World.streamStep(s,a))continue;
  for(const bridge of bridges){
   const ends=[bridge.nodes[0],bridge.nodes.at(-1)],near=Space.distance(a,ends[0])<Space.distance(a,ends[1])?0:1;
   const entry=ends[near],exit=ends[1-near];
   if(Space.distance(a,entry)>.27||Space.distance(trip,exit)+.15>=Space.distance(trip,entry))continue;
   const b=s.individuals.find(q=>q!==a&&affinity(s,a,q)>=AFFINITY.familiar&&ready(q)&&
    !World.inStream(s,q)&&!World.streamStep(s,q)&&Space.distance(a,q)<.31&&Space.distance(q,entry)<.32&&
    Space.distance(q,entry)<Space.distance(q,exit));
   if(!b)continue;
   const nodes=near?[...bridge.nodes].reverse():bridge.nodes;
   const plan=crossingRoute(s,a,b,nodes,trip);
   crossingWalks.set(s,{plan,after:s.worldTick+(plan?130:15)});
   return plan;
  }
 }
 return null;
}
function crossingMotion(s,p,plan){
 if(!plan||!plan.phase||p.id!==plan.leader&&p.id!==plan.buddy)return null;
 const leading=p.id===plan.leader,other=s.individuals.find(q=>q.id===(leading?plan.buddy:plan.leader));
 const signal={phase:plan.phase,side:Math.sign(other.x-p.x)||1};
 const wait={kind:'idle',distance:0,crossingCompany:{...signal,waiting:true}};
 if(s.worldTick<plan.goAt)return wait;
 if(plan.phase==='invite')plan.phase='leader';
 if(leading!==(plan.phase==='leader'))return wait;
 const nodes=plan.nodes,goal=nodes[plan.leg]??(leading?plan.leaderExit:plan.buddyExit);
 const motion=dep('spatial').travel(s,p,goal,4);
 plan.stalled=motion.arrived||motion.distance>0?0:plan.stalled+1;
 if(plan.stalled>=3){plan.phase=null;crossingWalks.get(s).plan=null;return null;}
 if(motion.arrived){
  plan.leg++;
  if(plan.leg>nodes.length){
   if(leading){plan.phase='buddy';plan.leg=0;plan.goAt=s.worldTick+1;}
   else{
    const t=s.worldTick;
    p.stroll={...plan.reunion,since:t,deadline:t+35,linger:10,
     ...(plan.area?{areaVisit:plan.area,layout:s.layoutRevision}:{})};
    p.nextObjectChoice=t+5;
    delete p.walkPlan;
    plan.phase=null;
    crossingWalks.get(s).plan=null;
   }
  }
 }
 return {...motion,crossingCompany:{...signal,phase:leading?'leader':'buddy'}};
}
function learnedDance(s,a,b){
 const pair=s.objects?.friendships?.[pairKey(a,b)];
 return pair?.points===AFFINITY.close||!!pair?.sporeHost;
}
// 비·눈이면 비를 피한 것으로, 밤이면 나란히 잠든 것으로 읽는다.
function roofKind(s){
 const E=dep('environment');
 if(E.precipitation(s,'rain')+E.precipitation(s,'snow')>=.05)return 'shelter-rain';
 return dep('vitals').isDay(s)?'shelter':'shelter-night';
}
// 한 지붕 아래 있는 두 친구: 같은 쉼터 안에 앉은 쌍과, 엘레판이 잎을 펴 지켜 주는 쌍.
function roofPairs(s){
 const inside=new Map(),pairs=[];
 for(const p of s.individuals){
  if(!p.active||p.mounted||p.shelter?.phase!=='restingInside')continue;
  const id=p.shelter.facilityId;if(!id)continue;
  if(!inside.has(id))inside.set(id,[]);
  inside.get(id).push(p);
 }
 for(const [id,friends] of inside){
  if(friends.length<2)continue;
  friends.sort((a,b)=>a.id.localeCompare(b.id));
  for(let i=0;i<friends.length;i++)for(let j=i+1;j<friends.length;j++)pairs.push({a:friends[i],b:friends[j],place:'shelter:'+id});
 }
 for(const p of s.individuals){
  const id=p.weatherExposure?.protectedBy;
  if(!id||!p.active||p.mounted)continue;
  const host=s.individuals.find(q=>q.id===id&&q.active&&!q.mounted);
  if(host)pairs.push({a:host,b:p,place:'canopy',canopy:true});
 }
 return pairs;
}
function trackRoofMeeting(s,recordMeeting){
 const previous=shelterMeetings.get(s),meetings=new Map(),tick=s.worldTick;
 for(const {a,b,place,canopy} of roofPairs(s)){
  const key=pairKey(a,b),last=previous?.get(key);
  const since=last&&last.place===place&&last.tick===tick-1?last.since:tick;
  if(tick-since+1<SHELTER_SHARED){meetings.set(key,{place,since,tick});continue;}
  // 하루 2점과 쌍별 간격은 그대로다. 막히면 그냥 다시 센다.
  if(awardAffinity(s,a,b,{firstActivity:canopy?'canopy':'shelter'}))
   recordMeeting?.(canopy?'canopy':roofKind(s),a,b,{x:(a.x+b.x)/2,y:(a.y+b.y)/2});
  meetings.set(key,{place,since:tick,tick});
 }
 shelterMeetings.set(s,meetings);
}
// 오늘의 숲의 '지금' 칸에 쓴다. 가장 오래 함께 있은 쌍 하나.
function roofScene(s){
 const meetings=shelterMeetings.get(s);
 if(!meetings?.size)return null;
 let best=null;
 for(const {a,b,place,canopy} of roofPairs(s)){
  const visit=meetings.get(pairKey(a,b));
  if(visit?.place!==place||visit.tick!==s.worldTick)continue;
  const held=s.worldTick-visit.since+1;
  if(held<AFFINITY.sharedSeconds)continue;
  if(!best||held>best.held)best={a,b,held,since:visit.since,kind:canopy?'canopy':roofKind(s)};
 }
 return best;
}
const visitShelfId=p=>p.stroll?.shelfId??World.SHELF_IDS[0];
function trackShelfMeeting(s){
 const previous=shelfMeetings.get(s),meetings=new Map(),tick=s.worldTick;
 for(const shelf of World.stoneShelves(s)){
  const seated=shelfVisitors(s,shelf.id).filter(p=>shelfPose(s,p));
  if(seated.length!==2)continue;
  const [a,b]=seated,key=pairKey(a,b),arrival=Math.max(a.stroll.arrivedAt,b.stroll.arrivedAt);
  const last=previous?.get(shelf.id),follows=last?.key===key&&last.arrival===arrival&&last.tick===tick-1;
  meetings.set(shelf.id,{key,arrival,since:follows?last.since:tick,tick});
 }
 shelfMeetings.set(s,meetings);
}
function finishShelfMeeting(s,p,recordMeeting){
 const id=visitShelfId(p),meetings=shelfMeetings.get(s),visit=meetings?.get(id);
 if(visit?.tick!==s.worldTick||s.worldTick-visit.since+1<AFFINITY.sharedSeconds)return;
 const other=shelfVisitors(s,id).find(q=>q.id!==p.id&&shelfPose(s,q));
 if(!other||visit.key!==pairKey(p,other))return;
 meetings.delete(id);
 awardAffinity(s,p,other,{firstActivity:'shelf'});
 const pair=s.objects.friendships[visit.key],places=pair.shelfRests??={};
 const earlier=places[id];
 places[id]={count:Math.min(SHELF_MEMORY_LIMIT,(earlier?.count??0)+1),last:s.worldTick};
 recordMeeting?.('shelf',p,other,World.stoneShelf(s,id),id,visit.arrival);
}
function finishShelfVisit(s,p,recordMeeting){
 finishShelfMeeting(s,p,recordMeeting);
 const {arrivedAt,linger}=p.stroll;
 if(s.worldTick-arrivedAt>=linger&&p.energy<80)p.energy=Math.min(80,p.energy+SHELF_ENERGY);
 leaveShelf(s,p);
}
function shelfWalkPairs(s){
 const meetings=shelfMeetings.get(s),pairs=[];
 if(!meetings?.size)return pairs;
 for(const [id,visit] of meetings){
  if(visit.tick!==s.worldTick||s.worldTick-visit.since+1<AFFINITY.sharedSeconds)continue;
  const friends=shelfVisitors(s,id).filter(p=>shelfPose(s,p)&&availableForShelf(s,p));
  if(friends.length!==2||visit.key!==pairKey(...friends)||affinity(s,...friends)<AFFINITY.familiar)continue;
  const remaining=p=>p.stroll.arrivedAt+p.stroll.linger-s.worldTick;
  friends.sort((a,b)=>remaining(a)-remaining(b));
  if(remaining(friends[0])!==0||remaining(friends[1])>8)continue;
  pairs.push({friends,shelf:World.stoneShelf(s,id)});
 }
 return pairs;
}
function awardAffinity(s,a,b,{firstHelp,firstActivity}={}){
 if(a.id===b.id||![a,b].every(p=>s.individuals.includes(p)&&p.active))return false;
 const key=pairKey(a,b),friends=s.objects.friendships??={},previous=friends[key];
 if(firstHelp&&previous)return false;
 const day=Math.floor(s.worldTick/dep('environment').DAY_SECONDS);
 const today=previous?.day===day?previous.today:0;
 // A pair at the cap can finish its cycle on a later encounter if a recipient became available.
 if(previous?.points===AFFINITY.close)return givePairSpore(s,previous,a,b);
 if(today>=AFFINITY.daily||previous&&s.worldTick-previous.last<AFFINITY.interval)return false;
 const current={...previous,ids:pairIds(a,b),points:(previous?.points??0)+1,total:(previous?.total??previous?.points??0)+1,day,today:today+1,last:s.worldTick};
 if(!previous){
  current.firstMetAt=s.worldTick;
  if(firstHelp)current.firstHelp=firstHelp;
  else if(FIRST_ACTIVITIES.has(firstActivity))current.firstActivity=firstActivity;
 }
 if(current.points===AFFINITY.close)givePairSpore(s,current,a,b);
 friends[key]=current;
 return true;
}
function awardFirstHelp(s,a,b,kind,amount,{fullyMended=false}={}){
 if(!Number.isFinite(amount)||amount<=0||!Object.hasOwn(FIRST_HELP_MIN,kind)||
    amount+eps<FIRST_HELP_MIN[kind]&&!(kind==='mend'&&fullyMended))return false;
 return awardAffinity(s,a,b,{firstHelp:{kind,by:a.id}});
}
function givePairSpore(s,pair,a,b){
 const rec=dep('recruitment');
 // SRS v2.40 HD-05: 포자가 여물 나무가 선 땅에 빈자리가 있을 때만 맺힌다. 자리가 없으면 친밀도는
 // 가득 찬 채 기다리고, 자리가 난 뒤의 다음 만남에 맺힌다.
 const eligible=[a,b].filter(p=>rec.canReceiveSporeSac(p)&&sporeRoom(s,p));
 if(!eligible.length)return false;
 // A ready perch is useful. On equal footing, alternate who carries the next pouch.
 eligible.sort((x,y)=>Number(!!y.perchTree)-Number(!!x.perchTree)||Number(x.id===pair.sporeHost)-Number(y.id===pair.sporeHost)||x.id.localeCompare(y.id));
 const host=eligible[0];
 host.sporeSac=host===a?b.id:a.id;
 pair.sporeHost=host.id;
 pair.points=0;
 return true;
}

function shelfWeather(s){
 const E=dep('environment');
 return strollWeather(s)&&dep('vitals').isDay(s)&&s.weather.wind<30&&
  !World.frozen(s)&&E.precipitation(s,'rain')+E.precipitation(s,'snow')<.05;
}
function shelfVisitors(s,id=World.SHELF_IDS[0]){
 return s.individuals.filter(p=>p.stroll?.shelf&&visitShelfId(p)===id&&p.active&&!p.mounted&&!p.objectTask);
}
function knowsShelf(s,p,friend,id){
 return (s.objects.friendships?.[pairKey(p,friend)]?.shelfRests?.[id]?.count??0)>=2;
}
function availableForShelf(s,p){
 return p.shelter?.phase==='outside'&&!p.shelterRequest&&!p.shelter.facilityId&&
  !safetyNeed(s,p)&&!coldCall(s,p)&&!Object.values(needs(p,{...p.objectNeeds})).some(Boolean);
}
function shelfWaitsFor(s,p,host,route,spare){
 const Space=dep('spatial');
 const length=route.reduce((total,q,i)=>total+Space.distance(q,i?route[i-1]:p),0);
 return host.stroll.linger-(s.worldTick-host.stroll.arrivedAt)>=length/Space.gait(p,s).speed+spare;
}
function shelfTarget(s,p,rng){
 const Space=dep('spatial');
 if(!World.southOpen(s)||!shelfWeather(s)||p.shelfAfter>s.worldTick)return null;
 const candidates=World.stoneShelves(s)
  .map(shelf=>({shelf,distance:Space.distance(p,shelf),others:s.individuals.filter(q=>q.id!==p.id&&q.stroll?.shelf&&visitShelfId(q)===shelf.id)}))
  .filter(q=>q.distance<=1.65&&q.others.length<2).sort((a,b)=>a.distance-b.distance);
 if(!candidates.length)return null;
 const roll=rng(s,'behavior');
 const approaches=new Map();
 function approach({shelf,others}){
  if(approaches.has(shelf.id))return approaches.get(shelf.id);
  for(const slot of [1,2]){
   if(others.some(q=>q.stroll.shelf===slot))continue;
   const seat=World.shelfSeat(shelf,slot);
   const route=Space.route(s,p,seat,p.id);
   if(!route)continue;
   const choice={seat:{...seat,shelf:slot,far:true,...(shelf.id===World.SHELF_IDS[0]?{}:{shelfId:shelf.id})},route};
   approaches.set(shelf.id,choice);
   return choice;
  }
  approaches.set(shelf.id,null);
  return null;
 }
 if(s.objects.friendships&&roll<SHELF_FRIEND_RECALL&&!p.shelterRequest&&!p.shelter?.facilityId&&
  !Object.values(needs(p)).some(Boolean)){
  let solo=null;
  for(const candidate of candidates){
   const {shelf,distance,others}=candidate;
   if(distance>SHELF_RECALL_RADIUS)break;
   const friend=others.find(q=>shelfPose(s,q)&&knowsShelf(s,p,q,shelf.id));
   if(friend){
    // The seated friend may still be waiting for its turn in prepare().
    if(!availableForShelf(s,friend))continue;
    const choice=approach(candidate);
    if(choice&&shelfWaitsFor(s,p,friend,choice.route,2))return {...choice.seat,rememberedShelf:true};
   }else if(!solo&&!others.length&&roll<SHELF_SOLO_RECALL&&
    s.individuals.some(q=>q!==p&&q.active&&knowsShelf(s,p,q,shelf.id))){
    solo=approach(candidate);
   }
  }
  if(solo)return {...solo.seat,rememberedShelf:true};
 }
 for(const candidate of candidates){
  const companion=candidate.distance<.72&&candidate.others.find(q=>shelfPose(s,q));
  const chance=companion?(affinity(s,p,companion)>=AFFINITY.close?.80:.65):.23;
  if(roll>=chance)continue;
  const choice=approach(candidate);
  if(choice)return choice.seat;
 }
 return null;
}
function leaveShelf(s,p){
 if(p.stroll?.arrivedAt!=null)p.shelfAfter=s.worldTick+SHELF_RETURN;
 delete p.stroll;delete p.walkPlan;p.nextObjectChoice=s.worldTick;
}
function shelfPose(s,p){
 const r=p.stroll,shelf=World.stoneShelf(s,visitShelfId(p));
 if(!r?.shelf||!shelf||r.arrivedAt==null||!p.active||p.mounted||p.objectTask||p.skill||p.skillHold||
   Math.hypot(r.x-p.x,r.y-p.y)>.002||!shelfWeather(s))return null;
 return {back:shelf.y>World.LAKE.cy+World.LAKE.rv,lift:shelf.rise};
}
function shelfDeparture(s,p){
 const elapsed=s.worldTick-(p.shelfAfter-SHELF_RETURN);
 if(!(elapsed>=0&&elapsed<=2)||p.stroll?.shelf||!p.active||p.mounted||p.motion?.kind==='land')return null;
 const origin=p.motion?.tick===s.worldTick?p.motion.path?.[0]??p:p;
 for(const shelf of World.stoneShelves(s)){
  for(const slot of [1,2]){
   const seat=World.shelfSeat(shelf,slot);
   if(Math.hypot(origin.x-seat.x,origin.y-seat.y)<.003)return {origin,lift:shelf.rise,elapsed};
  }
 }
 return null;
}
function inviteToShelf(s,walkers,held,busy,onScreen){
 if(!onScreen||!walkers.length||!World.southOpen(s)||!shelfWeather(s))return null;
 const Space=dep('spatial'),Rain=dep('after-rain'),outing=Rain.outing(s);
 const free=p=>p.id!==held&&!busy.has(p.id)&&!p.motion?.quietLook&&!p.motion?.playerGreeting&&
  !p.motion?.rainPair&&!p.motion?.rainSip&&!p.motion?.lakeWatch&&p!==outing?.pet&&p!==outing?.companion&&
  !Rain.glance(s,p)&&Rain.shake(s,p)==null;
 for(const host of s.individuals){
  if(!host.stroll?.shelf||host.stroll.invitedOnce||host.motion?.tick!==s.worldTick||host.motion.kind!=='rest'||
   !free(host)||!shelfPose(s,host)||!availableForShelf(s,host)||!onScreen(host))continue;
  const id=visitShelfId(host),slot=host.stroll.shelf===1?2:1;
  if(s.individuals.some(p=>p!==host&&p.stroll?.shelf&&visitShelfId(p)===id))continue;
  const seat=World.shelfSeat(World.stoneShelf(s,id),slot);
  for(const guest of walkers){
   const t=guest.stroll;
   if(!t||t.arrivedAt!=null||t.shelf||t.heat||t.lake||t.puddle||t.perch||t.ice||t.board||t.view||t.cool||t.south||t.amble||
    guest.objectTask||guest.skill||guest.skillHold||guest.shelfAfter>s.worldTick||Space.distance(guest,host)>.34||
    affinity(s,host,guest)<AFFINITY.familiar||!free(guest)||!availableForShelf(s,guest)||!onScreen(guest))continue;
   const route=Space.route(s,guest,seat,guest.id);
   if(!route||!shelfWaitsFor(s,guest,host,route,6))continue;
   guest.stroll={...seat,shelf:slot,shelfId:id,far:true,since:s.worldTick,deadline:s.worldTick+STROLL.deadline,
    linger:SHELF_LINGER,invitedBy:host.id};
   delete guest.walkPlan;
   host.stroll.invitedOnce=true;
   return {host,guest,seat};
  }
 }
 return null;
}
function shelfArrivals(s,held,busy){
 if(!World.southOpen(s))return [];
 const willing=p=>p.id!==held&&!busy.has(p.id)&&!p.motion?.quietLook&&p.motion?.tick===s.worldTick&&
  !p.shelterRequest&&shelfPose(s,p);
 const seated=s.individuals.filter(p=>p.stroll?.shelf&&p.stroll.arrivedAt!=null&&willing(p));
 const arrivals=[];
 for(const guest of seated){
  const at=guest.stroll.arrivedAt;
  if(at>s.worldTick||s.worldTick-at>1)continue;
  const host=seated.find(p=>p.stroll.arrivedAt<at&&p.stroll.shelf!==guest.stroll.shelf&&
   visitShelfId(p)===visitShelfId(guest));
  if(host)arrivals.push({host,guest,at});
 }
 return arrivals;
}
function shelfGreeting(s,p){
 if(p.stroll?.invitedOnce||!shelfPose(s,p))return 0;
 const booked=shelfVisitors(s,visitShelfId(p)).find(q=>q.id!==p.id);
 if(booked&&shelfPose(s,booked))return 0;
 const Space=dep('spatial'),visitor=(booked?[booked]:s.individuals).find(q=>q.id!==p.id&&(!q.stroll?.shelf||visitShelfId(q)===visitShelfId(p))&&q.active&&!q.mounted&&!q.objectTask&&!q.skill&&!q.skillHold&&
  q.action==='wander'&&affinity(s,p,q)>=AFFINITY.familiar&&Space.distance(p,q)<.38);
 return visitor?(visitor.x<p.x?-1:1):0;
}

function heatWalkThreshold(s){return dep('environment').season(s)==='summer'?HEAT_WALK.summerHot:HEAT_WALK.hot;}
function trackHeat(s,p){
 const V=dep('vitals');
 const hot=heatWalkThreshold(s);
 if(!p.active||p.mounted||p.shelter?.facilityId||
    s.climate.T<hot&&!inMeadow(s,p)||V.temperature(s,p).value<hot){
  delete p.heatSince;
 }else p.heatSince??=s.worldTick;
}
function heatWeather(s,p){
 return s.weather.wind<50&&!rainy(s)&&!['rain','snow'].includes(s.weather.kind)&&!sleepTime(s,p);
}
function endHeatWalk(s,p){
 delete p.stroll;delete p.walkPlan;
 p.action='wander';p.target=null;p.nextObjectChoice=s.worldTick;
 p.heatAfter=s.worldTick+HEAT_WALK.retry;
}
function heatDestination(s,p){
 const V=dep('vitals'),S=dep('spatial'),T=dep('trees');
 const coolerThan=Math.max(V.tempBand(p).hi,V.temperature(s,p).value-HEAT_WALK.drop),spots=[];
 const add=(x,y,heat)=>{
  const q={x,y},distance=S.distance(p,q);
  if(distance>.025&&distance<=HEAT_WALK.reach)spots.push({...q,heat,distance});
 };
 if(V.isDay(s)){
  for(const z of patchesOf(s,'shade')){
   const q=region(s,objectId(z));
   for(const dx of [0,-.05,.05])add(q.x+dx,q.y,'shade');
   // A friend approaching from behind can rest just past either edge of the stem.
   for(const dx of [-.06,.06])add(q.x+dx,q.y+.004,'shade');
  }
  for(const tree of T.active(s)){
   const q=T.canopy(tree);
   for(const dx of [0,-q.rx*.55,q.rx*.55])add(q.x+dx,q.y+q.ry*.24,'shade');
  }
 }
 if(World.liquidLake(s)){
  const near=World.nearShore(s,p);
  if(near)for(const [dx,dy] of [[0,0],[0,.06],[0,-.06],[.08,0],[-.08,0]])add(near.x+dx,near.y+dy,'shore');
 }
 if(inMeadow(s,p)&&dep('weather-care').outdoorWind(s,p)>=14){
  for(const [dx,dy] of MEADOW_WIND_OFFSETS){
   const q={x:p.x+dx,y:p.y+dy};
   if(inMeadow(s,q)&&Grass.windCover(s,q)<.05)add(q.x,q.y,'breeze');
  }
 }
 if(!spots.length)return null;
 const obs=S.obstacles(s),others=s.individuals.filter(q=>q!==p&&q.active&&!q.mounted),blocked=[];
 spots.sort((a,b)=>a.distance-b.distance);
 for(const q of spots){
  if(World.inWater(s,q)||!S.walkable(s,q,p.id,undefined,obs)||dep('shelter').cover(s,q))continue;
  if(others.some(a=>{
   const gap=.4*(S.diameter(p)+S.diameter(a));
   return S.distance(q,a)<gap||a.stroll?.heat&&S.distance(q,a.stroll)<gap;
  }))continue;
  if(V.temperature(s,{...p,x:q.x,y:q.y}).value>coolerThan)continue;
  const spot={x:q.x,y:q.y,heat:q.heat};
  if(S.segment(s,p,spot,p.id,obs))return spot;
  if(blocked.length<2)blocked.push(spot);
 }
 for(const spot of blocked){
  const path=S.route(s,p,spot,p.id,true);
  if(!path)continue;
  let length=0,from=p;
  for(const point of path){length+=S.distance(from,point);from=point;}
  if(length<=HEAT_WALK.reach)return spot;
 }
 return null;
}
function startHeatWalk(s,p){
 const t=p.stroll;
 if(p.heatSince==null||s.worldTick-p.heatSince<HEAT_WALK.delay||p.heatAfter>s.worldTick||
  p.skill||p.skillHold||p.guideTo||p.carriedLeaf||p.shelterRequest||p.shelter?.facilityId||
  p.sleepHere||p.braceHere||p.restSelf||p.damage>=10||
  t?.shelf||t?.perch||t?.ice||t?.board||t?.lake||t?.puddle||!heatWeather(s,p))return false;
 p.heatAfter=s.worldTick+HEAT_WALK.retry;
 const Creek=dep('creek-neighbors'),seat=Creek.seatDestination(s,p,true);
 const spot=seat??heatDestination(s,p);
 if(!spot)return false;
 if(p.objectTask)release(s,p,'interrupt');
 delete p.objectWait;delete p.walkPlan;
 p.action=seat?'wander':'rest';p.target=null;
 p.stroll={...spot,layout:s.layoutRevision,since:s.worldTick,deadline:s.worldTick+HEAT_WALK.walk,
  linger:seat?Creek.SEAT_SECONDS:HEAT_WALK.rest};
 if(seat)p.creekSeatAfter=s.worldTick+100;
 return true;
}

function firstSouthWalk(s,p,n){
 const pending=s.world.southWalk,Sh=dep('shelter'),Space=dep('spatial');
 if(!pending||!World.areaOpen(s,'south')||s.worldTick>=pending.until||s.worldTick<pending.after||p.y>World.REGIONS.south.y0||
  World.frozen(s)||World.inWater(s,p)||!strollWeather(s)||s.weather.wind>=40||
  Object.values(n).some(Boolean)||p.shelter?.phase!=='outside'||Sh.cover(s,p)||p.shelterRequest||
  p.skill||p.skillHold||p.guideTo||p.carriedLeaf||p.restSelf||p.sleepHere||p.braceHere||
  p.firstLife?.phase==='pending'||p.hangout?.visit||p.settleUntil>=s.worldTick)return false;
 pending.after=s.worldTick+15;
 const shores=[...DISCOVERY_SHORES].sort((a,b)=>Space.distance(p,a)-Space.distance(p,b));
 for(const shore of shores){
  if(!Space.route(s,p,shore,p.id,true))continue;
  const meadow=DISCOVERY_MEADOWS.find(q=>!Space.onRock(s,q)&&Space.route(s,shore,q,p.id,true));
  if(!meadow)continue;
  delete s.world.southWalk;delete p.walkPlan;delete p.objectWait;
  const since=s.worldTick;
  p.stroll={...meadow,shore:{...shore},south:true,firstSouth:true,layout:s.layoutRevision,
   since,deadline:since+225,linger:9};
  p.action='wander';p.target=null;p.nextObjectChoice=since+5;
  return true;
 }
 return false;
}

function windMeadowTarget(s,p){
 const W=dep('world'),Space=dep('spatial');
 const {approach,bank,northBank,rest}=W.WIND_MEADOW;
 // Keep the first sightseeing loop. Ordinary trips use the same paths without booking a return leg.
 if(p.windMeadowAfter===undefined&&W.areaOpen(s,'meadow')&&p.y>=-.35&&p.y<=bank.y&&Math.abs(p.x-bank.x)<=1.45&&
  dep('environment').dayTime(s)<490&&strollWeather(s)&&s.weather.wind<40&&!coldCall(s,p)&&
  !W.streamClosed(s)&&(W.streamIceEntry(s)||W.streamCrossings(s).length)&&
  !s.individuals.some(q=>q.active&&q.stroll?.windMeadow)&&
  Space.route(s,p,approach,p.id)&&Space.walkable(s,rest,p.id)&&Space.route(s,bank,northBank,p.id)){
  return {...rest,windMeadow:1,far:true};
 }
 return null;
}
function lifeArea(s,point){
 if(!World.areaContains(s,point))return null;
 if(World.areaOpen(s,'lower')&&Bamboo.inside(point))return 'lower';
 if(inMeadow(s,point))return 'meadow';
 if(World.areaOpen(s,'creek')&&point.y>=World.SOUTH_STREAM.y)return 'creek';
 if(World.areaOpen(s,'south')&&point.y>=World.REGIONS.south.y0)return 'south';
 if(World.areaOpen(s,'lakeshore')&&point.x>=World.REGIONS.lakeshore.x0&&point.y>=World.REGIONS.lakeshore.y0)return 'lakeshore';
 return 'forest';
}
/* 1.3.144 핏줄 적응: 개체마다 그날 가장 오래 머문 생활권을 '집'으로 적는다. 하루 1,200틱 가운데
   300틱 넘게 머문 땅만 집으로 치므로, 온종일 돌아다닌 날은 어제 집이 그대로 남는다.
   적응은 집이 바뀌는 날에만 움직인다. 부모와 같은 땅에 자리 잡으면 물려받은 단계 위로 한 단계
   오르고, 다른 땅으로 옮기면 한 단계 내려간다. 창시자는 물려받을 데가 없어 쌓지 않는다.
   한 세대에 한 번만 오르므로 두 세대가 이어 같은 땅에 살아야 상한 2에 닿는다. */
const ADAPT_MAX=2,HOME_MIN=300;
function settleHome(s,p,area){
 if(p.homeArea===area)return;
 const parent=p.parentId?s.individuals.find(q=>q.id===p.parentId)??s.departed?.find(q=>q.id===p.parentId):null;
 p.homeArea=area;
 if(!parent){p.lineageAdapt=0;return;}
 const base=p.lineageAdapt??parent.lineageAdapt??0;
 p.lineageAdapt=parent.homeArea===area?Math.min(ADAPT_MAX,base+1):Math.max(0,base-1);
}
// 시계가 되돌아가도(관리자 시간 이동) 날짜가 다르면 집계를 정리하고 다시 센다.
function homeStep(s,p){
 const day=Math.floor(s.worldTick/1200);
 let tally=p.areaDay;
 if(tally&&tally.day!==day){
  const best=Object.entries(tally.at).sort((a,b)=>b[1]-a[1])[0];
  // 분가해서 정한 집은 하루 머문 자리로 다시 바뀌지 않는다(SRS v2.40 HD-07).
  // 철 거처에 머문 날은 집을 다시 적지 않는다. 철이 끝나면 돌아오므로 적응이 깎이면 안 된다(SRS v2.41 SR-09).
  if(best&&best[1]>=HOME_MIN&&!p.independent?.to&&!p.seasonLean?.to)settleHome(s,p,best[0]);
  tally=null;
 }
 /* 철 거처가 정해져 있는 동안의 시간은 아예 세지 않는다. 세어 두면 돌아온 날의 합계에서
    철 거처가 가장 길어, 다음 날 집이 그 땅으로 바뀐다(독립 검토 F1). */
 if(p.seasonLean?.to){if(!tally)delete p.areaDay;return;}
 const area=lifeArea(s,p);
 if(!area){if(!tally)delete p.areaDay;return;}
 if(!tally)tally=p.areaDay={day,at:{}};
 tally.at[area]=(tally.at[area]??0)+1;
}
/* 철 나기 1단계(SRS v2.41 SR-04~08): 더위·추위가 개체마다 천천히 쌓인다. 이 단계는 쌓고 적기만 하고
   행동은 하나도 바꾸지 않는다 — 나들이 점수·분가·수분·영양·기운 어디에서도 이 값을 읽지 않는다.
   재는 것은 그 자리의 바깥 공기(위도 보정 포함)가 그 친구의 적정 구간을 벗어난 만큼이고, 단위는
   나들이 점수가 이미 쓰는 감점과 같다(weatherPreference와 같은 식). 양수는 더위, 음수는 추위다.
   v는 반나절(600틱) 이동평균이다 — 한 계절이 사흘이라 하루 단위로 모으면 철이 끝난 뒤에야 움직인다.
   norm은 한 해(14,400틱) 이동평균, 곧 그 친구가 익숙해진 날씨다. 기울기는 v-norm이다.
   익숙해진 날씨를 빼지 않으면 서늘한 숲에서는 일 년 내내 남쪽만 바라고, 네 기후 가운데 셋에서는
   여름에도 북쪽을 바라지 않았다(측정, SRS SR-05). 처음 잴 때는 둘 다 지금 값으로 시작해 기울기가 0이다.
   wish는 문턱을 넘으면 서고 절반 아래로 내려와야 풀린다(문턱 언저리에서 오락가락하지 않게).
   숫자는 전부 초안이다. */
const HEAT_COST=.38,coldCost=traits=>.18-.038*traits.cold;
const comfortWarmth=traits=>55+((traits.light[0]+traits.light[1])/2-53)*.21-traits.cold*1.35;
const thermalStrain=(temperature,warmth)=>({hot:Math.max(0,temperature-warmth-5),cold:Math.max(0,warmth-9-temperature)});
const SEASON_LEAN=Object.freeze({every:10,window:600,year:14400,enter:1,leave:.5,max:12,persona:.2,adapt:.25});
function thermalCost(s,p,traits=dep('traits').preference(p)){
 const {hot,cold}=thermalStrain(dep('weather-care').feltAir(s,p),comfortWarmth(traits));
 return HEAT_COST*hot-coldCost(traits)*cold;
}
// 활동성이 높으면 먼저 움직이고, 조심성이 높으면 심해지기 전에 움직인다. 적응한 땅은 덜 떠난다.
function seasonThreshold(p){
 const ch=dep('traits').persona(p);
 return SEASON_LEAN.enter*(1-SEASON_LEAN.persona*(ch.a+ch.c))+SEASON_LEAN.adapt*adaptLevel(p);
}
const seasonLeanOf=p=>p.seasonLean?p.seasonLean.v-p.seasonLean.norm:0;
function seasonStep(s,p){
 if(s.worldTick%SEASON_LEAN.every)return;
 const L=SEASON_LEAN,cost=thermalCost(s,p);
 if(!Number.isFinite(cost))return;      // 깨진 기후 값으로 쌓인 기록을 지우지 않는다
 const row=p.seasonLean??={v:cost||0,norm:cost||0};
 // ||0: 반올림이 -0을 내면 저장(JSON)을 거친 값과 달라진다.
 // 한 해 평균은 한 번에 차이의 1/1,440만 움직인다. 1e-4로 자르면 차이 0.07 아래에서 멈춰 서서 1e-6까지 둔다.
 const keep=x=>Math.round(Math.max(-L.max,Math.min(L.max,x))*1e6)/1e6||0;
 row.v=keep(row.v+(cost-row.v)*L.every/L.window);
 row.norm=keep(row.norm+(cost-row.norm)*L.every/L.year);
 const lean=row.v-row.norm,limit=seasonThreshold(p),side=lean>0?'north':'south',size=Math.abs(lean);
 if(row.wish&&(size<limit*L.leave||row.wish!==side)){delete row.wish;delete row.since;}
 if(!row.wish&&size>=limit){row.wish=side;row.since=s.worldTick;}
 // 시계가 되돌아가면(관리자 시간 이동) 시작 시각만 지금으로 당긴다.
 else if(row.since>s.worldTick)row.since=s.worldTick;
 if(row.at>s.worldTick)row.at=s.worldTick;
}
/* 철 나기 2단계(SRS v2.41 SR-09~11): 바람이 선 친구가 철 거처를 정하고, 철이 끝나면 돌아온다.
   온도가 다른 땅은 대숲(서늘)·가운데 네 지역(0)·억새숲(따뜻) 셋뿐이라 '한 칸'은 이 기후대 한 칸이다.
   가는 길·머무는 끌림·잠자리는 분가가 쓰던 것을 그대로 쓴다(homeLandOf). 철 거처가 있는 동안은 그곳이 집이다.
   가는 땅은 살 수 있어야 하고(물·먹이·쉼 자리), 자리가 남아야 하고, 길이 있어야 한다. 없으면 왜 못 갔는지 적어 둔다.
   하루는 머물고, 돌아온 뒤 하루는 다시 떠나지 않는다. 숫자는 전부 초안이다. */
// thirsty·breezy는 지금 레벨의 종족값으로 본다(레벨이 오르면 값도 올라, 다 자란 친구는 바람을 덜 탄다).
const SEASON_RANGE=Object.freeze({retry:150,stay:1200,rest:1200,stage:2,thirsty:5,water:1,breezy:2,wind:18});
const SEASON_BLOCKS=Object.freeze(['closed','water','food','rest','seats','wind','route']);
const SEASON_BAND={lower:-1,meadow:1};
const homeLandOf=p=>p.seasonLean?.to??p.independent?.to;
const SEASON_KEEP=['water','nutrition'],seasonStay=p=>!!p.seasonLean?.to&&!p.seasonLean.back;
const seasonOpen=(s,id)=>id==='forest'||World.areaOpen(s,id);
// 사는 곳: 분가한 집, 없으면 집, 그 땅이 닫혔으면 지금 있는 땅.
function seasonBase(s,p){const id=p.independent?.to??p.homeArea;return id&&seasonOpen(s,id)?id:lifeArea(s,p)??'forest';}
function seasonReach(s,p,to){
 const Space=dep('spatial');
 const spot=LIFE_AREAS[to].spots.map(([x,y])=>({x,y})).find(q=>lifeArea(s,q)===to&&!World.inWater(s,q)&&Space.walkable(s,q,p.id));
 return !!(spot&&Space.route(s,p,spot,p.id));
}
function seasonTarget(s,p){
 const base=seasonBase(s,p),band=(SEASON_BAND[base]??0)+(p.seasonLean.wish==='north'?-1:1);
 if(Math.abs(band)>1)return null;
 // 끝 땅에 사는 친구는 가운데(이끼숲)로 나온다.
 return band<0?'lower':band>0?'meadow':'forest';
}
function seasonBlocked(s,p,to,rows){
 if(!seasonOpen(s,to))return 'closed';
 const hex=dep('traits').preference(p).hex,row=areaConditions(s,p)[to];
 // 물을 많이 쓰는 친구는 물이 넉넉한 땅으로만 간다. 바람에 약한 친구는 바람 부는 날 억새숲으로 떠나지 않는다.
 if(row.water<(hex.water>=SEASON_RANGE.thirsty?SEASON_RANGE.water:LIVABLE.water))return 'water';
 if(row.food<LIVABLE.food)return 'food';
 if(row.rest<LIVABLE.rest)return 'rest';
 const guests=s.individuals.filter(q=>q.active&&q.id!==p.id&&q.seasonLean?.to===to&&!q.seasonLean.back).length;
 /* 철 손님은 그 땅의 자리 수까지만 든다. 그 땅에 사는 식구는 빼지 않는다 — 처음에는 뺐더니 대숲(자리 4)에
    이미 집을 둔 친구들 때문에 여름마다 대부분 '자리 없음'으로 막혔다(측정, SRS SR-10). */
 if(guests>=rows[to].seats)return 'seats';
 if(to==='meadow'&&hex.leaf<=SEASON_RANGE.breezy&&s.weather.wind>=SEASON_RANGE.wind)return 'wind';
 return seasonReach(s,p,to)?null:'route';
}
function seasonHome(row){delete row.to;delete row.from;delete row.dir;delete row.back;delete row.blocked;}
function seasonRangeStep(s){
 /* 머무는 친구·돌아가는 친구는 매 틱 모두 본다. 새로 정하는 일만 한 틱에 한 친구다(길을 재는 일이다).
    정하는 일을 마쳤다고 여기서 나가 버리면 뒤 순서 친구의 도착·귀가 처리가 밀린다(독립 검토 F2). */
 let weather,decided=false;
 for(const p of s.individuals){
  const row=p.seasonLean;
  if(!row||!p.active||p.mounted)continue;
  if(row.to){
   // 돌아가는 길: 닿으면 끝. 돌아갈 땅이 닫혔으면 닿을 수 없으니 그 자리에서 접는다(F3).
   if(row.back){if(lifeArea(s,p)===row.to||!seasonOpen(s,row.to)){seasonHome(row);row.at=s.worldTick;}continue;}
   /* 머무는 조건: 그 땅이 열려 있고, 여전히 살 수 있고(물·먹이·쉼 자리 — 겨울에 웅덩이가 얼면 돌아온다),
      아직 닿지 못했다면 길이 있고(F4), 하루를 못 채웠거나 떠날 때의 바람이 그대로 서 있다.
      살림과 길은 retry 틱마다 한 번만 다시 본다. */
   const open=seasonOpen(s,row.to);
   let livable=true;
   if(open&&(s.worldTick-row.at)%SEASON_RANGE.retry===0&&s.worldTick>row.at){
    const land=areaConditions(s,p)[row.to];
    livable=land.water>=LIVABLE.water&&land.food>=LIVABLE.food&&land.rest>=LIVABLE.rest&&
     (lifeArea(s,p)===row.to||seasonReach(s,p,row.to));
   }
   if(open&&livable&&(s.worldTick-row.at<SEASON_RANGE.stay||row.wish===row.dir))continue;
   // 머무는 사이 분가했으면 새 집으로 돌아간다(F5).
   const home=p.independent?.to??row.from;
   if(home===row.to||lifeArea(s,p)===home||!seasonOpen(s,home)){seasonHome(row);row.at=s.worldTick;}
   else{row.to=row.from=home;row.back=true;delete row.dir;row.at=s.worldTick;}
   continue;
  }
  if(!row.wish){if(row.blocked)delete row.blocked;continue;}
  if(decided||p.visualStage<SEASON_RANGE.stage||s.worldTick<(row.at??-1e9)+(row.blocked?SEASON_RANGE.retry:SEASON_RANGE.rest))continue;
  // 밤·궂은 날은 모두에게 같다.
  weather??=dep('vitals').isDay(s)&&strollWeather(s)&&s.weather.wind<40;
  if(!weather)continue;
  const to=seasonTarget(s,p),from=seasonBase(s,p);
  // 이미 그쪽 끝 땅에 산다. 더 갈 곳이 없으니 길을 재지 않고 다음 친구를 본다.
  if(!to||to===from){row.at=s.worldTick;delete row.blocked;continue;}
  const blocked=seasonBlocked(s,p,to,family(s).areas);
  row.at=s.worldTick;
  if(blocked)row.blocked=blocked;
  else{delete row.blocked;row.to=to;row.from=from;row.dir=row.wish;delete p.areaWalkAfter;}
  decided=true;
 }
}
// 적응한 땅에서만 쓴다. 적응은 지역을 고르는 점수에만 더하고 수분·영양·기운은 건드리지 않는다.
const adaptLevel=p=>p.homeArea?Math.min(ADAPT_MAX,Math.max(0,p.lineageAdapt??0)):0;
/* SRS v2.40 HD-05 숲의 수용력. 대기 목록이 하던 인구 조절을 태어나기 전으로 옮긴다.
   자리는 사람이 가꾸는 것에서만 나온다: 그 땅의 물자리(샘터·대숲 물받이·물웅덩이·호수)와
   쉼 자리(쉼터 인원, 이끼·바위·잎 그늘·바위틈). 물이 마르거나 눈이 쌓여도 바뀌지 않는다.
   숫자는 전부 초안이다 — 기본 배치에서 이끼숲 6, 호숫가 5, 숲 전체는 스무 명까지. */
const HOME_REST=['sleep','warm','energy'],INDEPENDENT_HOME=60,LIVABLE={water:.5,food:.45,rest:.65},AREA_SEATS_MAX=8,FOREST_SEATS_MAX=20,INDEPENDENT_CROWD=.75,INDEPENDENT_PULL=.9,INDEPENDENT_LOAD=1.2;
const familyRows=s=>Object.fromEntries(Object.keys(LIFE_AREAS).filter(id=>id==='forest'||World.areaOpen(s,id)).map(id=>[id,{label:LIFE_AREAS[id].label,water:0,rest:0,seats:0,family:0,coming:0}]));
function familyArea(s,p,rows){
 const area=p.homeArea??p.bornAt?.area??lifeArea(s,p);
 return area&&(!rows||rows[area])?area:'forest';
}
// 포자가 여물 나무가 선 땅. 착생한 나무가 없으면 스스로 올라갈 가장 가까운 빈 성목을 본다.
function sporeArea(s,p,rows){
 const Trees=dep('trees'),active=Trees.active(s);
 let tree=active.find(t=>t.id===(p.sporeOrigin?.tree??p.perchTree));
 if(!tree){
  const taken=new Set(s.individuals.map(q=>q.perchTree).filter(Boolean));
  let near=Infinity;
  for(const t of active){
   if(taken.has(t.id)||Trees.stage(t)!==2||!Trees.canAssign(p,t.id))continue;
   const d=Math.hypot(t.x-p.x,t.y-p.y);
   if(d<near){near=d;tree=t;}
  }
 }
 const area=tree&&lifeArea(s,tree);
 return area&&(!rows||rows[area])?area:familyArea(s,p,rows);
}
function family(s){
 const Sh=dep('shelter'),rec=dep('recruitment'),rows=familyRows(s);
 const add=(key,point,n=1)=>{const row=rows[lifeArea(s,point)];if(row)row[key]+=n;};
 for(const z of springs(s))add('water',z);
 if(Bamboo.spring(s))add('water',Bamboo.springSite(s));
 if(rows.lakeshore)rows.lakeshore.water+=2;
 for(const z of MeadowPuddles.active(s))add('water',z);
 for(const z of [...s.patches,Ruins.rock(s)].filter(Boolean))if(['moss','rock','shade','crevice'].includes(kindOf(z.id)))add('rest',z);
 if(rows.lower)rows.lower.rest+=2;
 for(const f of s.shelters.facilities)if(World.areaContains(s,f))add('rest',f,Sh.seats(f));
 const total={seats:0,family:0,coming:0};
 for(const p of s.individuals){
  if(p.active)rows[familyArea(s,p,rows)].family++;
  else if(rec.isSprout(p))rows[familyArea(s,p,rows)].coming++;
  if(p.active&&(rec.hasSporeSac(p)||p.sporeStored))rows[sporeArea(s,p,rows)].coming++;
 }
 for(const row of Object.values(rows)){
  row.seats=Math.min(AREA_SEATS_MAX,1+2*Math.min(3,row.water)+Math.floor(row.rest/2));
  total.seats+=row.seats;total.family+=row.family;total.coming+=row.coming;
 }
 total.seats=Math.min(FOREST_SEATS_MAX,total.seats);
 return {areas:rows,total};
}
function sporeRoom(s,p){
 const f=family(s),row=f.areas[sporeArea(s,p,f.areas)];
 return row.family+row.coming<row.seats&&f.total.family+f.total.coming<f.total.seats;
}
/* HD-07 독립. 돌려주는 값: undefined는 아직 판단할 때가 아님(밤·궂은 날), null은 남는다,
   지역 id는 그곳으로 분가한다. 평소 나들이와 달리 열린 땅 전부를 보고, 길은 한 번만 잰다. */
function independence(s,p){
 if(!dep('vitals').isDay(s)||!strollWeather(s)||s.weather.wind>=40)return undefined;
 // '태어난 땅'은 지금 사는 곳으로 읽는다. 새싹에서 나와 다른 땅에 자리 잡았으면 그곳이 붐비는지를 본다.
 const f=family(s),born=familyArea(s,p,f.areas),here=f.areas[born];
 if(here.family<Math.ceil(here.seats*INDEPENDENT_CROWD))return null;
 const Space=dep('spatial'),areas=areaConditions(s,p),traits=dep('traits').preference(p);
 const stops=id=>LIFE_AREAS[id].spots.map(([x,y])=>({x,y}));
 /* 물과 먹이의 양은 겨루지 않는다 — 사물이 모인 이끼숲이 늘 이겨서 아무도 떠나지 않는다. 다만 물·먹이·
    쉼 자리가 모두 있는 땅만 '살 수 있는 땅'으로 친다. 물만 있는 땅으로 분가시키면 집만 바뀌고 먹고 자는
    일은 이끼숲에서 해서, 낮의 2~18%만 새 땅에 머물렀다(측정). 살 수 있는 땅 안에서는 날씨 궁합(취향)과
    붐비는 정도가 정한다. 태어난 땅이 자리를 넘길수록 떠나기 쉽고, 문턱 언저리에서는 취향이 맞는 아이만 떠난다. */
 const livable=id=>areas[id].water>=LIVABLE.water&&areas[id].food>=LIVABLE.food&&areas[id].rest>=LIVABLE.rest;
 const load=id=>(f.areas[id].family+f.areas[id].coming+(id===born?0:1))/f.areas[id].seats;
 const fit=id=>Math.max(...stops(id).map(q=>weatherPreference(s,p,q,traits)))+.3*(traits.tasteWater??0)*Math.min(1,areas[id].water)+
  .25*(traits.tasteFood??0)*Math.min(1,areas[id].food)-INDEPENDENT_LOAD*load(id);
 const home=fit(born);
 const ranked=Object.keys(f.areas).filter(id=>id!==born&&f.areas[id].family+f.areas[id].coming<f.areas[id].seats&&livable(id))
  .map(id=>({id,fit:fit(id)})).filter(row=>row.fit>home).sort((a,b)=>b.fit-a.fit||a.id.localeCompare(b.id));
 // 가장 맞는 땅에 길이 없으면(징검다리 없는 억새숲 등) 다음 땅을 본다. 길은 둘까지만 잰다.
 let best=null;
 for(const row of ranked.slice(0,2)){
  const spot=stops(row.id).find(q=>lifeArea(s,q)===row.id&&Space.walkable(s,q,p.id));
  if(spot&&Space.route(s,p,spot,p.id)){best=row;break;}
 }
 if(!best)return null;
 settleHome(s,p,best.id);delete p.areaDay;
 return best.id;
}
/* 분가한 친구가 집으로 가는 길. 처음에는 새 집까지, 그 뒤로는 물을 마시거나 친구를 보러 다른 땅에 나왔다가
   할 일이 없어지면 집으로 돌아간다. 이 귀갓길이 없으면 사물이 모인 이끼숲이 붙잡아서, 집만 바뀌고 낮의
   16~27%만 새 땅에 머물렀다(측정). 목마름·배고픔·비 피하기·잠은 그대로 먼저다(여유로울 때만 불린다). */
function independenceTrip(s,p){
 // SRS v2.41 SR-09: 철 거처가 있으면 그곳이 지금의 집이다. 분가 기록(arrived)은 분가한 집에 닿았을 때만 적는다.
 const to=homeLandOf(p);
 if(!to)return null;
 if(lifeArea(s,p)===to){if(p.independent?.to===to)p.independent.arrived=true;return null;}
 if(!World.areaOpen(s,to)&&to!=='forest')return null;
 const own={to};
 const Space=dep('spatial');
 for(const [x,y] of LIFE_AREAS[own.to].spots){
  const q={x,y};
  if(lifeArea(s,q)!==own.to||World.inWater(s,q)||!Space.walkable(s,q,p.id))continue;
  const route=Space.route(s,p,q,p.id);
  if(!route)return null;
  const distance=route.reduce((sum,point,i)=>sum+Space.distance(i?route[i-1]:p,point),0);
  return {...q,areaVisit:own.to,layout:s.layoutRevision,since:s.worldTick,
   deadline:s.worldTick+Math.max(60,Math.ceil(distance/Space.gait(p,s).speed*1.65)+18),linger:14};
 }
 return null;
}
function areaConditions(s,p){
 const Sh=dep('shelter'),Space=dep('spatial'),L=dep('litter');
 const areas=Object.fromEntries(Object.keys(LIFE_AREAS).map(id=>[id,{water:0,food:0,rest:0,crowd:0,bond:0,anchors:{}}]));
 const resource=(id,point,amount,anchor=point)=>{
  const row=areas[lifeArea(s,point)];
  if(!row||!amount)return;
  if(!row.anchors[id]||Space.distance(p,anchor)<Space.distance(p,row.anchors[id]))row.anchors[id]=anchor;
  row[id]+=amount;
 };
 for(const z of springs(s))if(z.water>=1||z.snowWater>eps)resource('water',z,Math.min(2,z.water+z.snowWater),{x:z.x,y:z.y+.16});
 const basin=Bamboo.spring(s),site=basin&&Bamboo.springSite(s);
 if(basin?.water>=.5)resource('water',site,Math.min(basin.water,2),{x:site.drinkX,y:site.drinkY});
 if(World.liquidLake(s))areas.lakeshore.water=2;
 for(const z of dep('skills').puddles(s))if(z.W>=.5)resource('water',z,Math.min(z.W,2));
 for(const z of MeadowPuddles.active(s))if(MeadowPuddles.offered(s,z))
  resource('water',z,Math.min(MeadowPuddles.offered(s,z),2),{x:z.x,y:z.y+z.ry+.08});
 for(const z of [...patchesOf(s,'litter'),...L.piles(s),...Gobi.piles(s),...Bamboo.liveShoots(s),...Bamboo.logs(s)])if(z.U>eps&&z.W<=1)
  resource('food',z,Math.min(2,z.U/(feedingRate(p)*20)),isLog(z.id)?Bamboo.compostSpot(z):{x:z.x+.13,y:z.y+.03});
 for(const z of Bamboo.logs(s)){
  if(z.water>=.5)resource('water',z,Math.min(z.water,2),logDrinkPoint(z));
  // 걸터앉을 줄기는 삭아 내리기 전까지다. 거름만 남은 자리는 쉼 자리로 세지 않는다.
  if(z.run<=Bamboo.LOG.WET&&logHasSeat(s,z,p))
   resource('rest',z,.75,{x:z.x+(z.flip?-.10:.10),y:z.y+.03});
 }
 for(const z of [...s.patches,Ruins.rock(s)].filter(Boolean)){
  const kind=kindOf(z.id);
  if(['moss','rock','shade','crevice'].includes(kind)&&dry(s,z.id)&&used(s,z.id,p.id)+Sh.units(p)<=spaceCapacity(s,z.id))
   resource('rest',z,.75,{x:z.x,y:z.y+.12});
 }
 if(World.areaOpen(s,'lower'))resource('rest',Bamboo.REST,1.25);
 // SR-18: 억새숲에 놓은 쉼 자리도 쉴 곳이다. 억새 지붕 쉼터는 비·눈에도 쓰고, 지붕 없는 자리는 젖지 않는 날에만 센다.
 if(World.areaOpen(s,'meadow')){
  const wet=rainy(s)||['rain','snow','storm'].includes(s.weather.kind);
  for(const q of Decor.meadowSeats(s))if((q.type===Decor.ROOF||!wet)&&decorSeatOpen(s,p,q,Space))resource('rest',q,.75);
 }
 for(const f of s.shelters.facilities)if(World.areaContains(s,f)&&Sh.room(s,f,p))resource('rest',f,1.5,Sh.entry(f));
 for(const q of s.individuals){
  if(q.id===p.id||!q.active||q.mounted)continue;
  const row=areas[lifeArea(s,q)];
  if(!row)continue;
  row.crowd++;
  if(q.stroll?.areaVisit&&areas[q.stroll.areaVisit]!==row)areas[q.stroll.areaVisit].crowd++;
  if(q.stroll?.areaVisit||q.stroll?.windMeadow||q.shelter?.facilityId||q.skill||q.skillHold||q.objectTask&&!q.objectTask.free)continue;
  const bond=affinity(s,p,q);
  if(bond>row.bond){row.bond=bond;row.friend=q;}
 }
 return areas;
}
function weatherPreference(s,p,q,traits){
 const W=dep('weather-care'),V=dep('vitals');
 const site={x:q.x,y:q.y,id:p.id,active:true};
 const shade=V.isDay(s)?dep('social').shadeFactor(s,site):0;
 const warmth=comfortWarmth(traits);
 const temperature=V.temperatureValue(s,site,1,shade),breeze=W.wind(s,site);
 const field=W.meadowExposure(s,site),sunlight=s.climate.L*(1-shade)+8*field-4;
 const lightCost=V.isDay(s)?Math.abs(sunlight-(traits.light[0]+traits.light[1])/2)*.046:0;
 const {hot,cold}=thermalStrain(temperature,warmth);
 const windCost=Math.max(0,breeze-22)*(temperature>62?.018:.055)*traits.leaf;
 const openSun=V.isDay(s)?field*(traits.hex.sun-3)*.58*clamp((sunlight-29)/40,0,1):0;
 const summerBreeze=dep('environment').season(s)==='summer'?
  field*1.65*clamp((s.climate.T-65)/10,0,1)*clamp((breeze-10)/22,0,1):0;
 return openSun+summerBreeze-lightCost-HEAT_COST*hot-coldCost(traits)*cold-windCost;
}
function regionalSeasonStep(s,previousIce){
 const cal=dep('environment').calendar(s);
 let kind;
 if(cal.id==='spring'&&previousIce>=.25&&World.streamIce(s)<.25&&World.areaOpen(s,'creek'))kind='thaw';
 if(cal.id==='autumn'&&cal.blend>=.5&&cal.into%48===0&&World.areaOpen(s,'meadow')&&
    s.world.regionalSeasons?.heads?.year!==cal.year&&Grass.newHeads(s).length)kind='heads';
 if(kind&&s.world.regionalSeasons?.[kind]?.year!==cal.year)
  (s.world.regionalSeasons??={})[kind]={year:cal.year,visited:false};
}
function regionalMeadowSafe(s,q,pools=MeadowPuddles.active(s)){
 return lifeArea(s,q)==='meadow'&&!World.inWater(s,q)&&!World.inStream(s,q)&&!World.streamFlooded(s,q)&&
  !pools.some(z=>Math.hypot((q.x-z.x)/(z.rx+.025),(q.y-z.y)/(z.ry+.018))<1);
}
const meadowWindbreak=(s,q)=>Grass.windCover(s,q)>=.17;
const REGULAR_BENCH_VISITS=3,MAX_BENCH_VISITS=99;
const regularBench=(p,id)=>{
 const visit=p?.bambooRegular?.[id];
 return visit?.visits>=REGULAR_BENCH_VISITS?visit:null;
};
const benchMoved=(site,visit)=>Math.hypot(site.x-visit.x,(site.y-visit.y)*1.6)>.008;
function regionalFavorite(s,p){
 if(p?.bambooRegular){
  const Space=dep('spatial');
  const choices=Bamboo.benchSites(s).filter(site=>regularBench(p,site.id)).sort((a,b)=>
   p.bambooRegular[b.id].visits-p.bambooRegular[a.id].visits||p.bambooRegular[b.id].at-p.bambooRegular[a.id].at);
  for(const site of choices){
   const seat=Bamboo.benchSeats(site).find(q=>Space.walkable(s,q,p.id));
   if(seat)return {label:site.name,point:{x:seat.x,y:seat.y}};
  }
 }
 const point=p?.meadowShelter;
 if(point?.visits>=2&&regionalMeadowSafe(s,point)&&dep('spatial').walkable(s,point,p.id))
  return {label:REGIONAL_VISITS.lee.label,point:{x:point.x,y:point.y}};
 return World.areaOpen(s,'creek')?dep('creek-neighbors').favorite(s,p):null;
}
function stormBambooGoal(s,p){
 if(p.y>.18||!Bamboo.stormReturnWeather(s))return null;
 const Space=dep('spatial'),recent=Bamboo.stormLogs(s),bounds=Bamboo.stormPathBounds(recent);
 const distance=q=>Space.distance(p,q);
 const targets=recent.filter(q=>q.lookedAt===undefined&&distance(q)<1.48&&
  !s.individuals.some(other=>other!==p&&other.active&&other.stroll?.stormLog===q.id));
 targets.sort((a,b)=>distance(a)-distance(b));
 const log=targets[0];
 if(!log)return null;
 const near=Bamboo.compostSpot(log);
 const safe=q=>distance(q)>.08&&distance(q)<1.58&&lifeArea(s,q)==='lower'&&
  !World.inWater(s,q)&&!Space.onRock(s,q)&&!!Space.route(s,p,q,p.id,true,bounds);
 const banks=[-.09,.09].map(dy=>({x:near.x,y:near.y+dy})).sort((a,b)=>distance(a)-distance(b));
 const lookout=banks.find(safe);
 if(lookout)return {...lookout,stormLog:log.id,regionalFace:Math.sign(log.x-lookout.x)||1};
 const clearing=[Bamboo.REST,Bamboo.CLEARING].find(safe);
 return clearing?{x:clearing.x,y:clearing.y,stormLog:log.id,stormClearing:true}:null;
}
function openBambooSeat(s,p,q,Space){
 return !s.individuals.some(other=>other!==p&&other.active&&!other.mounted&&
  (other.stroll?.bambooBench===q.bambooBench&&other.stroll.bambooSeat===q.bambooSeat||
   Space.distance(other,q)<.42*(Space.diameter(other)+Space.diameter(p))));
}
function bambooBenchGoal(s,p,weather,joining){
 if(s.weather.wind>=34)return null;
 const Space=dep('spatial');
 const seats=Bamboo.benchSites(s).flatMap(site=>{
  const visit=regularBench(p,site.id);
  const reach=weather==='rain' ? .72 : visit ? Math.max(site.reach,benchMoved(site,visit)?2.2:1.38) : site.reach;
  if(weather==='rain'&&site.id!==Bamboo.EAVES||weather==='heat'&&site.id!==Bamboo.ROCK_BENCH||
     Space.distance(p,site)>reach)return [];
  const host=weather&&s.individuals.find(q=>q!==p&&q.stroll?.bambooBench===site.id&&affinity(s,p,q)>=AFFINITY.familiar&&
   Bamboo.seatedBench(s,q)&&q.stroll.arrivedAt+q.stroll.linger-s.worldTick>=8&&Space.distance(p,q)<.37);
  if(joining&&!host)return [];
  return Bamboo.benchSeats(site).map(q=>({seat:{...q,regionalFace:q.x<site.x?1:-1,...(host?{benchHost:host.id}:{})},visit}));
 }).sort((a,b)=>Number(!!b.seat.benchHost)-Number(!!a.seat.benchHost)||
  (b.visit?.visits??0)-(a.visit?.visits??0)||(b.visit?.at??0)-(a.visit?.at??0)||Space.distance(p,a.seat)-Space.distance(p,b.seat));
 const budget=seats.some(row=>row.visit)?4:2;
 let attempts=0;
 for(const {seat:q} of seats){
  if(Space.distance(p,q)<.08||!openBambooSeat(s,p,q,Space))continue;
  if(attempts++>=budget)return null;
  if(Space.walkable(s,q,p.id)&&Space.route(s,p,q,p.id,true))return q;
 }
 return null;
}
function startWeatherBench(s,p){
 const old=p.stroll,V=dep('vitals'),Space=dep('spatial');
 if(s.weather.wind>=34||!V.isDay(s)||(!World.areaOpen(s,'lower')&&!s.world.bambooBenches)||
    s.worldTick<(p.areaWalkAfter??0)||p.B>=V.band(p).hi||p.guideTo?.until>s.worldTick||p.carriedLeaf||
    old&&(old.arrivedAt!=null||old.areaVisit||old.south||old.perch||old.shelf||old.heat||old.puddle||old.lake||
    old.cool||old.view||old.ice||old.board||old.creek||old.meadowVisit||old.windMeadow||old.windbreak||old.shade||old.amble))return false;
 const weather=Bamboo.lightRain(s)?'rain':s.weather.kind==='sun'&&
  dep('weather-care').feltAir(s,p)>=V.tempBand(p).hi?'heat':null;
 if(!weather)return false;
 const seat=bambooBenchGoal(s,p,weather,!!old);
 if(!seat)return false;
 if(weather==='heat'&&!old&&Bamboo.inside(p)&&
    Space.distance(p,Bamboo.REST)+.14<Space.distance(p,seat)&&bambooCool(s,p))return false;
 p.areaWalkAfter=s.worldTick+24;
 const seconds=Space.distance(p,seat)/Space.gait(p,s).speed;
 const resume=old&&{x:old.x,y:old.y,seconds:Math.max(1,Math.min(60,old.deadline-s.worldTick)),linger:old.linger};
 p.stroll={...seat,regional:'bamboo-bench',areaVisit:lifeArea(s,seat),benchWeather:weather,
  ...(resume?{benchResume:resume}:{}),layout:s.layoutRevision,since:s.worldTick,
  deadline:s.worldTick+Math.max(18,Math.ceil(seconds*2)+8),linger:seat.benchHost?7:24};
 delete p.objectWait;delete p.walkPlan;
 p.action='wander';p.target=null;p.nextObjectChoice=s.worldTick+5;
 return true;
}
function bambooBenchCurrent(s,t){
 const site=Bamboo.benchSites(s).find(row=>row.id===t.bambooBench),seat=site&&Bamboo.benchSeats(site)[t.bambooSeat];
 return seat&&Math.hypot(seat.x-t.x,seat.y-t.y)<.001;
}

const REFUGE_REASONS=new Set(['safety','shelterRain','sleep','energy','warm']);
// SR-17: 억새숲이 집(분가·철 거처)인 친구가 억새숲 안에 있고, 놓인 억새 지붕 쉼터가 있을 때.
function warmRoofs(s,p){
 return homeLandOf(p)==='meadow'&&inMeadow(s,p)&&dep('traits').ofPet(p).cold<0&&Decor.meadowSeats(s).some(q=>q.type===Decor.ROOF);
}
function warmRoofPlan(s,p,Space){
 const seats=Decor.meadowSeats(s).filter(q=>q.type===Decor.ROOF).map(q=>({q,min:Space.distance(p,q)})).sort((a,b)=>a.min-b.min);
 let checks=0;
 for(const {q} of seats){
  if(!decorSeatOpen(s,p,q,Space)||!World.travelSite(s,q)||!Space.walkable(s,q,p.id))continue;
  if(checks++>=3)break;
  const route=Space.route(s,p,q,p.id,true);
  if(route)return {decor:q,travel:route.reduce((sum,z,i)=>sum+Space.distance(i?route[i-1]:p,z),0)};
 }
 return null;
}
// SR-17: 남쪽 철 거처(억새숲)로 가는 중인 친구는 추위를 숲의 은신처가 아니라 그 걸음으로 푼다. 억새 지붕 쉼터가 놓여 있을 때만.
function seasonWarmTrip(s,p){
 return seasonStay(p)&&p.seasonLean.to==='meadow'&&!inMeadow(s,p)&&World.areaOpen(s,'meadow')&&
  Decor.meadowSeats(s).some(q=>q.type===Decor.ROOF)&&coldCall(s,p);
}
function refugeNeed(s,p,n){
 const W=dep('weather-care'),V=dep('vitals'),t=p.stroll;
 // Check outside wind for an occupied seat so its own protection cannot end a visit.
 const openWind=t?.benchRefuge||t?.decorSeat?W.wind(s,{...p,stroll:undefined}):W.wind(s,p);
 if(openWind>=60||(s.weather.wind>=60&&!W.host(s,p))||(t?.benchRefuge==='safety'&&s.weather.wind>=50))return 'safety';
 if(p.B<20||p.nutrition<20)return null;
 const lightRain=Bamboo.lightRain(s)&&V.isDay(s)&&p.B<V.band(p).hi;
 if(lightRain?(!t||t.benchRefuge||t.decorSeat||t.bambooBench&&!t.benchWeather):rainy(s)&&rainRefuge(s,p))return 'shelterRain';
 // SR-17: 지붕 밑에 앉아 있어도 '밖이라면 추운가'로 본다(지붕 덕에 추위가 풀려 자리를 뜨고 다시 추워지는 왕복을 막는다).
 if(warmRoofs(s,p)&&coldCall(s,{...p,stroll:undefined}))return 'warm';
 if(coldCall(s,p))return null;
 if(sleepTime(s,p))return 'sleep';
 return n.energy&&!n.water&&!n.nutrition?'energy':null;
}
function setBenchRefuge(s,t,reason){
 t.benchRefuge=reason;
 if(reason==='shelterRain'&&t.bambooBench===Bamboo.EAVES&&Bamboo.lightRain(s))t.benchWeather='rain';
 else delete t.benchWeather;
}
function decorSeatOf(s,t){
 return t?.layout===s.layoutRevision&&Decor.meadowSeats(s).find(q=>q.id===t.decorSeat&&q.slot===t.decorSlot&&q.x===t.x&&q.y===t.y);
}
function decorSeatOpen(s,p,q,Space){
 return !s.individuals.some(other=>other!==p&&other.active&&!other.mounted&&
  (other.stroll?.layout===s.layoutRevision&&other.stroll.decorSeat===q.id&&other.stroll.decorSlot===q.slot||
   Space.distance(other,q)<.47*(Space.diameter(other)+Space.diameter(p))));
}
const meadowStoneSeat=type=>type===Decor.STONE_BENCH||type===Decor.SUN_ROCK;
const meadowSeatLift=type=>type===Decor.STONE_BENCH?.042:type===Decor.SUN_ROCK?.031:0;
function archRest(s,p,walk){
 if(!walk.rest||p.wetRecovery||p.leafRecovery||Object.values(needs(p)).some(Boolean)||coldCall(s,p)||sleepTime(s,p))return false;
 const Space=dep('spatial'),arch=World.meadowRuin(s);
 if(!arch)return false;
 const seat=Decor.meadowSeats(s).filter(q=>meadowStoneSeat(q.type)&&Space.distance(arch,q)<.76&&
  Space.distance(p,q)<.48&&(p.y-arch.y)*(q.y-arch.y)>0)
  .sort((a,b)=>Space.distance(p,a)-Space.distance(p,b))
  .find(q=>decorSeatOpen(s,p,q,Space)&&Space.canStepDirectly(s,p,q));
 if(!seat)return false;
 startDecorRefuge(s,p,seat,'leisure',Space.distance(p,seat)/Space.gait(p,s).speed);
 p.stroll.linger=10;
 return true;
}
function nearestRefuge(s,p,Space,Sh,reason){
 const sites=Bamboo.benchSites(s);
 // 사용자("억새숲에 쉼터가 있는데도 남쪽 숲 바위 쉼터로 쉬러 가더라"): 1.10 안에 있을 때만 후보였다.
 // 억새숲 안에 있는 친구는 거리와 상관없이 억새숲 자리를 후보로 본다(가장 가까운 3곳만 길을 찾는다).
 const reach=inMeadow(s,p)?Infinity:1.10;
 const local=Decor.meadowSeats(s).filter(q=>Space.distance(p,q)<reach&&(q.type===Decor.ROOF||
  reason==='energy'&&(q.type!==Decor.SUN_ROCK||dep('vitals').isDay(s)&&s.weather.kind==='sun')));
 if(!sites.length&&!local.length)return null;
 const seats=[...sites.flatMap(site=>Bamboo.benchSeats(site).map(q=>({site,q,min:Space.distance(p,q)}))),
  ...local.map(q=>({q,min:Space.distance(p,q)}))].sort((a,b)=>a.min-b.min);
 let best=null,localChecks=0;
 for(const {site,q,min} of seats){
  if(best&&min>=best.travel)break;
  if(!(site?openBambooSeat(s,p,q,Space):decorSeatOpen(s,p,q,Space))||
     !World.travelSite(s,q)||!Space.walkable(s,q,p.id))continue;
  if(!site&&localChecks++>=3)continue;
  const route=Space.route(s,p,q,p.id,true);
  if(!route)continue;
  const travel=route.reduce((sum,z,i)=>sum+Space.distance(i?route[i-1]:p,z),0);
  if(!best||travel<best.travel)best=site?{seat:{...q,regionalFace:q.x<site.x?1:-1},travel}:{decor:q,travel};
 }
 const indoor=Sh.nearestRefuge(s,p,Space,best?.travel);
 return indoor?{indoor,travel:indoor.travel}:best;
}
function startDecorRefuge(s,p,seat,reason,seconds){
 release(s,p,'replace');
 delete p.walkPlan;delete p.shelterRequest;delete p.sleepHere;delete p.braceHere;
 p.stroll={x:seat.x,y:seat.y,decorSeat:seat.id,decorSlot:seat.slot,decorReason:reason,layout:s.layoutRevision,
  since:s.worldTick,deadline:s.worldTick+Math.max(18,Math.ceil(seconds*2)+8),linger:45};
 p.action='wander';p.target=null;p.nextObjectChoice=s.worldTick+5;
}
function startBenchRefuge(s,p,seat,reason,seconds){
 release(s,p,'replace');
 delete p.walkPlan;delete p.shelterRequest;delete p.sleepHere;delete p.braceHere;
 p.stroll={...seat,regional:'bamboo-bench',areaVisit:lifeArea(s,seat),layout:s.layoutRevision,since:s.worldTick,
  deadline:s.worldTick+Math.max(18,Math.ceil(seconds*2)+8),linger:60};
 setBenchRefuge(s,p.stroll,reason);
 p.action='wander';p.target=null;p.nextObjectChoice=s.worldTick+5;
}
function bambooCompanionReady(s,p,held,busy,seated=false){
 const t=p?.stroll;
 return t?.bambooBench===Bamboo.ROCK_BENCH&&t.layout===s.layoutRevision&&!t.benchWeather&&!t.benchRefuge&&
  p.active&&!p.mounted&&p.id!==held&&!busy.has(p.id)&&p.shelter?.phase==='outside'&&
  !p.objectTask&&!p.skill&&!p.skillHold&&!p.guideTo&&!p.shelterRequest&&!p.wetRecovery&&!p.leafRecovery&&
  p.burden<40&&p.damage<10&&Bamboo.inside(p)&&
  (t.arrivedAt==null?t.deadline>=s.worldTick&&p.action==='wander':seated&&!!Bamboo.seatedBench(s,p))&&
  !Object.values(needs(p,{...p.objectNeeds})).some(Boolean)&&!sleepTime(s,p)&&!coldCall(s,p);
}
function bambooCompanySeats(s,a,b){
 const Space=dep('spatial');
 if(a.stroll.bambooSeat===b.stroll.bambooSeat)return false;
 return [a,b].every(p=>{
  const seat=p.stroll;
  return bambooBenchCurrent(s,seat)&&!Space.floodSeparates(s,p,seat)&&
   !s.individuals.some(q=>q!==a&&q!==b&&q.active&&!q.mounted&&
    (q.stroll?.bambooBench===seat.bambooBench&&q.stroll.bambooSeat===seat.bambooSeat||
     Space.distance(q,seat)<.42*(Space.diameter(p)+Space.diameter(q))));
 });
}
function bambooCompanyRoute(s,a,b){
 const Space=dep('spatial'),center=Bamboo.CLEARING,aspect=Space.ASPECT;
 const dx=(a.stroll.x+b.stroll.x)/2-center.x,dy=((a.stroll.y+b.stroll.y)/2-center.y)*aspect;
 const len=Math.hypot(dx,dy);
 if(len<.32||!Bamboo.inside(a.stroll)||!Bamboo.inside(b.stroll))return null;
 const point=(forward,side)=>({x:center.x+(dx*forward-dy*side)/len,y:center.y+(dy*forward+dx*side)/len/aspect});
 const entry=[point(-.05,-.115),point(-.05,.115)],exit=[point(.20,-.115),point(.20,.115)];
 const safe=(p,q)=>!World.inWater(s,q)&&!World.streamFlooded(s,q)&&Space.walkable(s,q,p.id);
 const first=Space.distance(a,entry[0])+Space.distance(b,entry[1])<=Space.distance(a,entry[1])+Space.distance(b,entry[0])?0:1;
 for(const side of [first,1-first]){
  const lanes=[a,b].map((p,i)=>{
   const j=i===0?side:1-side;
   return {id:p.id,since:p.stroll.since,seat:p.stroll.bambooSeat,entry:entry[j],exit:exit[j]};
  });
  if(lanes.every((lane,i)=>{
   const pet=i===0?a:b;
   return safe(pet,lane.entry)&&safe(pet,lane.exit)&&Space.segment(s,lane.entry,lane.exit,pet.id)&&
    !!Space.route(s,pet,lane.entry,pet.id,true)&&!!Space.route(s,lane.exit,pet.stroll,pet.id,true);
  }))return lanes;
 }
 return null;
}
function bambooCompanyFriends(s,plan){
 return plan.lanes.map(lane=>s.individuals.find(p=>p.id===lane.id));
}
function bambooCompanyFrame(s,held,busy,visible){
 const Space=dep('spatial'),open=visible&&World.areaOpen(s,'lower')&&strollWeather(s)&&s.weather.wind<34;
 const state=bambooCompanies.get(s),plan=state?.plan;
 if(plan){
  const friends=bambooCompanyFriends(s,plan);
  if(!open||s.worldTick>=plan.until||!friends.every((p,i)=>bambooCompanionReady(s,p,held,busy,plan.phase==='seat')&&
     p.stroll.since===plan.lanes[i].since&&p.stroll.bambooSeat===plan.lanes[i].seat)||!bambooCompanySeats(s,...friends)){
   state.plan=null;
   return null;
  }
  const at=key=>friends.every((p,i)=>Space.distance(p,plan.lanes[i][key])<.002);
  if(plan.phase==='gather'&&at('entry')){
   plan.metAt??=s.worldTick;
   if(s.worldTick-plan.metAt>=2){
    plan.phase='walk';
    for(const p of friends){delete p.stroll.bambooVia;delete p.walkPlan;}
   }
  }
  if(plan.phase==='walk'&&at('exit'))plan.phase='seat';
  if(plan.phase==='walk'){
   const speed=Math.min(...friends.map(p=>Space.gait(p,s).speed));
   plan.steps=friends.map((p,i)=>{
    const q=plan.lanes[i].exit,distance=Space.distance(p,q),f=Math.min(1,speed/Math.max(.001,distance));
    return {x:p.x+(q.x-p.x)*f,y:p.y+(q.y-p.y)*f};
   });
   if(!friends.every((p,i)=>Space.canStepDirectly(s,p,plan.steps[i]))){state.plan=null;return null;}
   plan.speed=speed;
  }
  return plan;
 }
 if(!open||s.worldTick<(state?.after??0))return null;
 const walkers=s.individuals.filter(p=>bambooCompanionReady(s,p,held,busy)&&Space.distance(p,Bamboo.CLEARING)<.55);
 for(const a of walkers){
  if(a.stroll.bambooVia?.kind!=='clearing'||Space.distance(a,Bamboo.CLEARING)>.19)continue;
  for(const b of walkers){
   if(a===b||Space.distance(a,b)>.51||Space.distance(b,Bamboo.CLEARING)<Space.distance(a,Bamboo.CLEARING)+.045||
      affinity(s,a,b)<AFFINITY.familiar||!bambooCompanySeats(s,a,b))continue;
   const lanes=bambooCompanyRoute(s,a,b);
   if(!lanes){bambooCompanies.set(s,{plan:null,after:s.worldTick+8});continue;}
   const session={id:'bamboo-company:'+s.worldTick,lanes,phase:'gather',until:s.worldTick+13};
   bambooCompanies.set(s,{plan:session,after:s.worldTick+110});
   return session;
  }
 }
 return null;
}
function bambooCompanyMotion(s,p,plan,held,busy){
 if(!plan||plan.phase==='seat'||bambooCompanies.get(s)?.plan!==plan)return null;
 const Space=dep('spatial'),i=plan.lanes.findIndex(lane=>lane.id===p.id);
 if(i<0)return null;
 const peer=s.individuals.find(q=>q.id===plan.lanes[1-i].id);
 if(!bambooCompanionReady(s,p,held,busy)||!bambooCompanionReady(s,peer,held,busy)){
  bambooCompanies.get(s).plan=null;return null;
 }
 if(plan.phase==='walk'){
  if(Space.distance(p,plan.lanes[i].exit)<.002)return {kind:'idle',distance:0,bambooCompany:plan.id};
  const move=Space.stepDirectly(s,p,plan.steps[i]);
  return move&&{...move,duration:move.distance/plan.speed,bambooCompany:plan.id};
 }
 const q=plan.lanes[i].entry;
 if(Space.distance(p,q)>.001)return Space.travel(s,p,q,3);
 if(i!==0)return {kind:'idle',distance:0};
 plan.lookAt??=s.worldTick;
 return {kind:'idle',distance:0,quietLook:{kind:'bamboo-wait',id:peer.id,tick:plan.lookAt}};
}
function bambooCompanyScene(s){
 const plan=bambooCompanies.get(s)?.plan;
 if(!plan||!World.areaOpen(s,'lower'))return null;
 const [a,b]=bambooCompanyFriends(s,plan);
 if(![a,b].every(p=>p?.active&&!p.mounted&&p.stroll?.layout===s.layoutRevision&&p.motion?.tick===s.worldTick))return null;
 const walking=plan.phase==='walk'&&[a,b].every(p=>p.motion.bambooCompany===plan.id&&p.motion.distance>0);
 const seated=plan.phase==='seat'&&[a,b].every(p=>p.motion.kind==='rest'&&Bamboo.seatedBench(s,p));
 return walking||seated?{id:plan.id,walk:walking,friends:[a,b],point:{x:(a.x+b.x)/2,y:(a.y+b.y)/2}}:null;
}
function finishBambooCompany(s,event){
 const plan=bambooCompanies.get(s)?.plan;
 if(!plan)return;
 if(plan.phase==='walk'){
  if(!bambooCompanyFriends(s,plan).every(p=>p?.motion?.tick===s.worldTick&&p.motion.bambooCompany===plan.id)){
   bambooCompanies.get(s).plan=null;return;
  }
  plan.until=s.worldTick+32;
 }
 if(plan.phase!=='seat'||plan.noted)return;
 const scene=bambooCompanyScene(s);
 if(!scene)return;
 plan.noted=true;
 const Rec=dep('recruitment'),[a,b]=scene.friends;
 const names=Rec.josa(a.name,'과','와')+' '+Rec.josa(b.name,'이','가');
 event(s,'trail',names+' 바위 곁 평상에 나란히 앉아 쉬었어요.',{
  individual:a.id,companion:b.id,activity:'bamboo-company',region:'lower',viewPoint:scene.point
 });
}

function regionalGoal(s,p,kind){
 const visit=REGIONAL_VISITS[kind],Space=dep('spatial'),Creek=dep('creek-neighbors');
 if(kind==='bamboo-bench')return bambooBenchGoal(s,p);
 if(!World.areaOpen(s,visit.area))return null;
 if(kind==='storm-bamboo')return stormBambooGoal(s,p);
 if(visit.area==='creek'){
  if(World.streamIce(s)>=.25||!Creek.strollSafe(s,p))return null;
  return Creek.strollDestination(s,p,true);
 }
 const heads=kind==='heads',direction=s.weather.wind_dir??0;
 const roots=heads?Grass.newHeads(s):Grass.oldLeafSites(s,p,1.48);
 const offsets=heads?[[-.15,.03],[.15,.03]]:[
  [.15*Math.cos(direction),.094*Math.sin(direction)],[.23*Math.cos(direction),.144*Math.sin(direction)]
 ];
 const points=roots.flatMap(q=>offsets.map(([dx,dy])=>({x:q.x+dx,y:q.y+dy,...(heads?{regionalFace:dx>0?-1:1}:{})})));
 const distance=q=>Space.distance(p,q);
 points.sort((a,b)=>distance(a)-distance(b));
 if(!heads&&p.meadowShelter)points.unshift(p.meadowShelter);
 const wind=dep('weather-care'),pools=MeadowPuddles.active(s);
 let checks=0;
 for(const q of points){
  const d=distance(q);
  if(d<.14||d>1.22||!regionalMeadowSafe(s,q,pools)||Space.onRock(s,q)||
    !heads&&(!meadowWindbreak(s,q)||wind.wind(s,q)>wind.outdoorWind(s,q)-4)||
    s.individuals.some(other=>other!==p&&other.active&&!other.mounted&&
     (Space.distance(other,q)<.12||other.stroll?.regional&&Space.distance(other.stroll,q)<.12))||
    !Space.walkable(s,q,p.id))continue;
  if(checks++>=2)return null;
  if(Space.route(s,p,q,p.id))return {x:q.x,y:q.y,...(heads?{regionalFace:q.regionalFace}:{})};
 }
 return null;
}
function bambooWalkStop(s,p,seat,traits){
 if(!regularBench(p,seat.bambooBench)||!Bamboo.inside(seat))return null;
 const Space=dep('spatial'),basin=Bamboo.springSite(s),direct=Space.distance(p,seat);
 const water=basin&&{kind:'basin',x:basin.drinkX,y:basin.drinkY+.033};
 const clearing={kind:'clearing',x:Bamboo.CLEARING.x,y:Bamboo.CLEARING.y};
 const stops=traits.water>=traits.leaf?[water,clearing]:[clearing,water];
 return stops.find(q=>{
  if(!q||!Bamboo.inside(q)||World.inWater(s,q)||World.streamFlooded(s,q)||!Space.walkable(s,q,p.id))return false;
  const first=Space.distance(p,q),second=Space.distance(q,seat);
  return first>.08&&second>.14&&first+second<=direct+.52&&
   !!Space.route(s,p,q,p.id,true)&&!!Space.route(s,q,seat,p.id,true);
 })??null;
}
function regionalOuting(s,p){
 const cal=dep('environment').calendar(s),traits=dep('traits').ofPet(p).hex;
 const seasonal=cal.id==='spring'?'thaw':cal.id==='autumn'?'heads':null;
 const milestone=s.world.regionalSeasons?.[seasonal];
 const preference=traits.water>=4&&s.weather.wind<=24?'water':traits.leaf>=4&&s.weather.wind>=18?'lee':null;
 const options=[];
 if(seasonal&&milestone?.year===cal.year&&!milestone.visited&&
  !s.individuals.some(other=>other!==p&&other.active&&other.stroll?.regional===seasonal))options.push(seasonal);
 if(World.areaOpen(s,'lower')&&p.y<=.18)options.push('storm-bamboo');
 if(World.areaOpen(s,'lower')||s.world.bambooBenches)options.push('bamboo-bench');
 if(preference)options.push(preference);
 for(const kind of options){
  const visit=REGIONAL_VISITS[kind],goal=regionalGoal(s,p,kind);
  if(!goal)continue;
  const Space=dep('spatial'),via=kind==='bamboo-bench'&&bambooWalkStop(s,p,goal,traits);
  const distance=via?Space.distance(p,via)+Space.distance(via,goal):Space.distance(p,goal);
  const seconds=distance/Space.gait(p,s).speed;
  return {...goal,...(via?{bambooVia:via}:{}),regional:kind,areaVisit:kind==='bamboo-bench'?lifeArea(s,goal):visit.area,layout:s.layoutRevision,since:s.worldTick,
   deadline:s.worldTick+Math.max(90,Math.ceil(seconds*2)+18),linger:kind==='bamboo-bench'?24:kind==='lee'?18:14};
 }
 /* 1.3.141: a friend's own outing comes last. The six shared outings above read the season and the
    weather, so taking their turn would quietly change what the whole forest does; this one waits
    for a chance none of them wanted. */
 return speciesOuting(s,p);
}
function regionalLabel(p){
 return Bamboo.benchDesign(p.stroll?.bambooBench)?.name??
  (p.stroll?.stormClearing?'그늘 대숲 빈터':
   REGIONAL_VISITS[p.stroll?.regional]?.label??
   (visitRows(p.stroll?.species).find(r=>r.area===p.stroll?.areaVisit)??SPECIES_VISITS[p.stroll?.species])?.label);
}
function recordBambooSeat(s,p,event){
 const t=p.stroll,site=!t.benchNoted&&Bamboo.seatedBench(s,p);
 if(!site)return;
 t.benchNoted=true;
 const regular=(p.bambooRegular??={}),before=regular[site.id],familiar=regularBench(p,site.id);
 const moved=familiar&&benchMoved(site,familiar);
 const day=dep('environment').DAY_SECONDS;
 const returned=familiar&&Math.floor(familiar.at/day)<Math.floor(s.worldTick/day);
 regular[site.id]={visits:Math.min(MAX_BENCH_VISITS,(before?.visits??0)+1),x:site.x,y:site.y,at:s.worldTick};
 const Rec=dep('recruitment'),name=Rec.josa(p.name,'이','가'),target=Rec.josa(site.name,'을','를');
 const host=t.benchHost&&s.individuals.find(q=>q.id===t.benchHost&&Bamboo.seatedBench(s,q)?.id===site.id);
 if(familiar&&!moved&&!returned&&!host&&!t.benchWeather&&!t.benchRefuge)return;
 const text=moved?'옮겨 둔 '+target+' 다시 찾았어요.':returned?'단골 쉼터인 '+target+' 다시 찾았어요.':
  host?site.name+'에서 '+Rec.josa(host.name,'과','와')+' 잠깐 나란히 앉았어요.':
  t.benchRefuge==='safety'?site.name+'에서 바람을 피했어요.':
  t.benchRefuge==='shelterRain'||t.benchWeather==='rain'&&Bamboo.lightRain(s)?site.name+'에서 비를 피했어요.':
  t.benchWeather==='heat'?'바위 곁 평상 그늘에서 더위를 식혔어요.':site.name+'에 앉아 잠깐 쉬었어요.';
 event(s,moved||returned?'favorite-place':'trail',name+' '+text,
  {individual:p.id,viewPoint:{x:t.x,y:t.y},region:t.areaVisit});
}
function regionalArrival(s,p,event){
 const t=p.stroll,visit=REGIONAL_VISITS[t?.regional];
 if(t?.bambooBench){recordBambooSeat(s,p,event);return;}
 if(!visit||t.arrivedAt!==s.worldTick)return;
 if(visit.season){
  const marker=s.world.regionalSeasons?.[t.regional],cal=dep('environment').calendar(s);
  if(!marker||marker.year!==cal.year||marker.visited||visit.season!==cal.id)return;
  marker.visited=true;
 }
 if(t.stormLog){
  const log=Bamboo.log(s,t.stormLog);
  if(!log||log.lookedAt!==undefined)return;
  log.lookedAt=s.worldTick;
 }
 const name=dep('recruitment').josa(p.name,'이','가');
 const text=t.stormClearing?'쓰러진 줄기를 피해 그늘 대숲 빈터에 머물렀어요.':visit.past;
 event(s,visit.season?'world':'trail',name+' '+text,{individual:p.id,viewPoint:{x:t.x,y:t.y},region:t.areaVisit});
}
/* 1.3.154: friends had no way of seeking each other out, so meetings were left to walking past by chance.
   Over twenty game days the same pair met again only once every four days and half of the points went to pairs
   still at zero, so no pair ever reached the eight that make a pouch. A free friend now goes to see a friend it
   is already close to, once a day. Water, food, energy, shelter from rain and sleep still come first. */
const FRIEND_VISIT=Object.freeze({near:.22,linger:26,retry:150,reach:2,close:6});
// The friend being visited does not have to be idle — sitting down beside one that is resting is the point. It only
// has to be somewhere a visitor can reach and stay put long enough to be there when the visitor arrives.
const friendVisitFree=q=>q.active&&!q.mounted&&!q.sleepHere&&!q.skill&&!q.skillHold&&
 (!q.shelter?.phase||q.shelter.phase==='outside')&&
 (q.objectTask?q.objectTask.arrived===true:!q.stroll||q.stroll.arrivedAt!=null);
function friendOuting(s,p,rng){
 if(!strollWeather(s)||s.weather.wind>=40||!dep('vitals').isDay(s))return null;
 if(Object.values(needs(p)).some(Boolean)||p.skill||p.skillHold||p.mounted||p.sleepHere)return null;
 if(s.worldTick-(p.friendVisitTry??-1e9)<FRIEND_VISIT.retry)return null;
 const E=dep('environment'),cal=E.calendar(s),day=Math.floor(cal.into/E.DAY_SECONDS);
 const stamp=cal.year+'-'+cal.index+'-'+day;
 if(p.friendVisitDay===stamp)return null;
 p.friendVisitTry=s.worldTick;
 const Space=dep('spatial'),records=s.objects?.friendships??{};
 let best=null;
 for(const q of s.individuals){
  if(q===p||!friendVisitFree(q))continue;
  const record=records[pairKey(p,q)],points=record?.points??0;
  // A pair needs eight points for a pouch but could only reach three by chance, so one shared moment is enough
  // to make a friend worth going to see.
  if(points<1)continue;
  // A pair that has rested together on a shelf already has its own way back to each other (1.3.0), so leave it to that.
  if(record?.shelfRests&&Object.keys(record.shelfRests).length)continue;
  // Walking over is only worth it when the pair could earn from the visit.
  if(record&&(s.worldTick-record.last<AFFINITY.interval||record.day===day&&record.today>=AFFINITY.daily))continue;
  const d=Space.distance(p,q);
  if(d>FRIEND_VISIT.reach||d<FRIEND_VISIT.near)continue;
  if(!best||points>best.points||points===best.points&&d<best.d)best={q,points,d};
 }
 if(!best)return null;
 const q=best.q,side=Math.sign(p.x-q.x)||1;
 for(const dx of [FRIEND_VISIT.near*side,-FRIEND_VISIT.near*side]){
  const goal={x:q.x+dx,y:q.y+.04};
  if(World.inWater(s,goal)||Space.onRock(s,goal)||!Space.walkable(s,goal,p.id)||!Space.route(s,p,goal,p.id))continue;
  const seconds=Space.distance(p,goal)/Space.gait(p,s).speed;
  return {...goal,friendVisit:q.id,friendClose:best.points>=FRIEND_VISIT.close,friendDay:stamp,
   since:s.worldTick,deadline:s.worldTick+Math.max(90,Math.ceil(seconds*2)+18),linger:FRIEND_VISIT.linger};
 }
 return null;
}
function areaOuting(s,p,rng){
 if(!strollWeather(s)||s.weather.wind>=40||s.worldTick<(p.areaWalkAfter??0))return null;
 const moving=independenceTrip(s,p);
 if(moving){p.areaWalkAfter=s.worldTick+50;return moving;}
 // 집으로 가는 길이 막혀 있으면 잠깐 쉬었다 다시 본다(고를 때마다 실패하는 길을 재지 않게).
 if(homeLandOf(p)&&lifeArea(s,p)!==homeLandOf(p)){p.areaWalkAfter=s.worldTick+50;return null;}
 if(!World.areaOpen(s,'creek')&&!World.areaOpen(s,'lower')&&
    !(p.bambooRegular&&Bamboo.benchSites(s).some(site=>regularBench(p,site.id))))return null;
 const current=lifeArea(s,p);
 if(!current)return null;
 p.areaWalkAfter=s.worldTick+50+Math.floor(rng(s,'behavior')*31);
 const regional=regionalOuting(s,p);
 if(regional)return regional;
 const Space=dep('spatial'),areas=areaConditions(s,p),here=areas[current],traits=dep('traits').preference(p);
 // SRS v2.40 HD-06: 물려받은 취향은 이 점수에만 닿는다. 취향이 없는 친구는 예전 값 그대로다.
 const tasteWater=traits.tasteWater??0,tasteFood=traits.tasteFood??0;
 const comfort=q=>weatherPreference(s,p,q,traits);
 const stops=id=>LIFE_AREAS[id].spots.map(([x,y])=>({x,y}));
 const weather=id=>Math.max(...(id===current?[p,...stops(id)]:stops(id)).map(comfort));
 // A comfortable stop can become familiar, but its pull fades as visits get older.
 if(here.water>=.5&&here.food>=.45&&here.rest>=.65)
  (p.areaMemories??={})[current]=s.worldTick;
 /* 1.3.141: personality tilts the same score, never overrules it. Water is worth up to 2 points and
    food 1.75, while the three personality terms together stay around one point, so a thirsty or
    hungry friend still walks to the water and the food. Personality only picks the winner between
    two areas that offer about the same. */
 const ch=dep('traits').persona(p);
 /* 1.3.144: 핏줄이 적응한 땅은 단계마다 조금 더 끌린다. 물 두 점·먹이 1.75점에 견주면 작아서,
    목마르거나 배고픈 친구는 적응과 상관없이 물과 먹이가 있는 쪽으로 간다. */
 const adapt=adaptLevel(p);
 const score=id=>{
  const row=areas[id],memory=p.areaMemories?.[id];
  const familiar=memory===undefined?0:.55*Math.max(0,1-(s.worldTick-memory)/AREA_MEMORY);
  return (2+.3*tasteWater)*Math.min(1,row.water)+(1.75+.25*tasteFood)*Math.min(1,row.food)+(.9+.18*ch.c)*Math.min(1,row.rest)+
   (.36+.14*ch.e)*row.bond+familiar+weather(id)-(.60-.12*ch.e)*Math.max(0,row.crowd-1)+
   (id===p.homeArea?.30*adapt:0)+(homeLandOf(p)===id?INDEPENDENT_PULL:0);
 };
 const exploring=rng(s,'behavior')<.12+.05*ch.a;
 // A lively friend holds on to where it already is a little less, so it moves between areas more often.
 const stay=score(current)+1-.22*ch.a;
 const destinations=LIFE_AREAS[current].neighbors.filter(id=>World.areaOpen(s,id)).map(id=>({id,interest:score(id)+1.7*rng(s,'behavior')+
   (exploring&&p.areaMemories?.[id]===undefined?(id==='lower'?4:2.2):0)}))
  .filter(row=>row.interest>stay).sort((a,b)=>b.interest-a.interest);
 const pools=MeadowPuddles.active(s);
 // Score all nearby areas cheaply before searching real paths to at most two stops.
 let checks=0;
 for(const {id} of destinations){
  const {friend,anchors}=areas[id];
  const spots=Object.values(anchors).sort((a,b)=>Space.distance(p,a)-Space.distance(p,b));
  if(friend)spots.unshift({x:friend.x+Math.sign(p.x-friend.x||1)*.22,y:friend.y+.06});
  const ranked=[...spots,...stops(id)].map((q,i)=>({q,score:comfort(q)-i*.26}));
  ranked.sort((a,b)=>b.score-a.score);
  for(const {q} of ranked){
   if(lifeArea(s,q)!==id||Space.distance(p,q)<STROLL.min||Space.onRock(s,q)||World.inWater(s,q)||
    id==='meadow'&&pools.some(z=>Math.hypot((q.x-z.x)/(z.rx+.025),(q.y-z.y)/(z.ry+.018))<1)||
    !Space.walkable(s,q,p.id)||s.individuals.some(other=>other!==p&&other.active&&
     (Space.distance(other,q)<.4*(Space.diameter(other)+Space.diameter(p))||other.stroll?.areaVisit&&Space.distance(other.stroll,q)<.16)))continue;
   if(checks>=2)return null;
   checks++;
   const route=Space.route(s,p,q,p.id);
   if(!route)continue;
   const distance=route.reduce((sum,point,i)=>sum+Space.distance(i?route[i-1]:p,point),0);
   return {...q,areaVisit:id,layout:s.layoutRevision,since:s.worldTick,
    deadline:s.worldTick+Math.max(60,Math.ceil(distance/Space.gait(p,s).speed*1.65)+18),linger:14};
  }
 }
 return null;
}
const ARCH_STEPS=8,ARCH_TRACE_LIMIT=12;
function meadowArchLeg(s,p,lines,arch,side){
 const Space=dep('spatial'),mouth={x:arch.x,y:arch.y+side*.106};
 const sameSide=q=>side*(q.y-arch.y)>.072;
 const reachable=(a,b)=>Space.walkable(s,b,p.id)&&Space.segment(s,a,b,p.id);
 const entries=lines.flatMap(line=>line.points.flatMap((q,i)=>{
  const gap=Space.distance(q,mouth);
  return sameSide(q)&&gap<.115?[{line,i,gap}]:[];
 })).sort((a,b)=>a.gap-b.gap);
 let best=null,score=Infinity;
 for(const entry of entries.slice(0,6)){
  const start=entry.line.points[entry.i];
  if(!reachable(mouth,start))continue;
  for(const direction of [-1,1]){
   let {line,i}=entry,dir=direction;
   const points=[start],visited=new Set([line]);
   for(let j=1;j<ARCH_TRACE_LIMIT;j++){
    if(i+dir<0||i+dir>ARCH_STEPS){
     const port=line.ports[i===0?0:1];
     if(!port)break;
     const connected=lines.find(other=>!visited.has(other)&&other.ports.some(q=>q&&Decor.distance(port,q)<.016));
     if(!connected)break;
     const enter=connected.ports.findIndex(q=>q&&Decor.distance(port,q)<.016);
     dir=enter===0?1:-1;i=enter===0?0:ARCH_STEPS;line=connected;visited.add(line);
    }
    i+=dir;const next=line.points[i];
    if(!sameSide(next)||Space.distance(mouth,next)>.59||!reachable(points.at(-1),next))break;
    points.push(next);
   }
   const tip=points.at(-1),length=Space.distance(start,tip);
   if(length<.075)continue;
   const rank=entry.gap*2-Math.min(.38,length)+(side*(p.y-arch.y)>0?Space.distance(p,tip)*.45:0);
   if(rank<score){best=points;score=rank;}
  }
 }
 return {mouth,points:best??[]};
}
function meadowArchWalk(s,p,arch,rng){
 const Space=dep('spatial');
 if(!arch||p.wetRecovery||p.leafRecovery||p.guideTo||s.worldTick<(p.meadowArchAfter??0)||Space.distance(p,arch)>1.08||
  s.individuals.some(q=>q.active&&q.stroll?.archWalk&&q.stroll.layout===s.layoutRevision))return null;
 const lines=Decor.records(s,'meadow').filter(q=>!q.stored&&Decor.family(q.id)==='gravel'&&Space.distance(q,arch)<1.1).map(q=>{
  const line=Decor.shape(q);
  return {ports:line.ports,points:Array.from({length:ARCH_STEPS+1},(_,i)=>line.at(i/ARCH_STEPS))};
 });
 if(!lines.length)return null;
 const side=p.y<arch.y?-1:1,entry=meadowArchLeg(s,p,lines,arch,side),exit=meadowArchLeg(s,p,lines,arch,-side);
 if(!entry.points.length&&!exit.points.length)return null;
 const nearest=entry.points.map((q,i)=>({i,q,gap:Space.distance(p,q)})).sort((a,b)=>a.gap-b.gap)
  .find(({q,gap})=>gap<=.56&&Space.canStepDirectly(s,p,q));
 if(entry.points.length&&!nearest)return null;
 const approach=nearest?entry.points.slice(0,nearest.i+1).reverse():[];
 const gate={x:arch.x,y:arch.y},stops=[...approach,entry.mouth,gate,exit.mouth,...exit.points];
 const points=stops.filter((q,i)=>!i||Space.distance(stops[i-1],q)>.003);
 if(Space.distance(p,points[0])>.56||!Space.canStepDirectly(s,p,points[0])||
  points.some((q,i)=>i&&(!Space.walkable(s,q,p.id)||!Space.segment(s,points[i-1],q,p.id))))return null;
 const end=points.pop();
 return {...end,meadowVisit:'arch',archWalk:{via:points,rest:rng(s,'behavior')<.42}};
}
function meadowStrollTarget(s,p,rng){
 const Space=dep('spatial'),pools=MeadowPuddles.active(s),sites=[];
 const arch=World.meadowRuin(s),wall=Ruins.active(s,'fortress-wall');
 const placed=meadowArchWalk(s,p,arch,rng);
 if(placed)return placed;
 const add=(host,meadowVisit,offsets)=>{
  if(!host||p.lastMeadowVisit===meadowVisit)return;
  for(const [x,y] of offsets)sites.push({x:host.x+x,y:host.y+y,meadowVisit});
 };
 add(arch,'arch',[[-.17,.14],[.17,-.14]]);
 add(wall,'wall',[[-.11,.14],[.11,-.19]]);
 const start=Math.floor(rng(s,'behavior')*sites.length);
 const clear=q=>inMeadow(s,q)&&!Space.onRock(s,q)&&
  !pools.some(z=>Math.hypot((q.x-z.x)/(z.rx+.025),(q.y-z.y)/(z.ry+.018))<1)&&
  !s.individuals.some(other=>other!==p&&other.active&&other.stroll?.meadowVisit&&Space.distance(q,other.stroll)<.12);
 for(const q of [...sites.slice(start),...sites.slice(0,start)]){
  const distance=Space.distance(p,q);
  if(distance>=STROLL.min&&distance<=STROLL.reach&&clear(q)&&Space.canStepDirectly(s,p,q))return q;
 }
 const angle=rng(s,'behavior')*Math.PI*2;
 for(let i=0;i<6;i++){
  const a=angle+i*2.39996,r=i<3?.45:.29;
  const q={x:p.x+r*Math.cos(a),y:p.y+r*Math.sin(a)/1.6,meadowVisit:'trail'};
  if(clear(q)&&Space.canStepDirectly(s,p,q))return q;
 }
 return null;
}
function meadowStairs(s,p,current){
 const steps=Ruins.rock(s),Space=dep('spatial');
 if(!steps||steps.sun<10||!dep('vitals').isDay(s)||current?.object===steps.id||
    p.lastObject?.object===steps.id&&s.worldTick-p.lastObject.tick<60||
    Space.distance(p,Ruins.stairApproach(steps))>STROLL.reach)return null;
 const visit=option(s,p,steps.id,'rest','free',true,true);
 return visit.fail?null:visit;
}
function stairMorning(s,steps){
 return !!steps&&steps.sun>=10&&s.weather.kind==='sun'&&s.weather.wind<32&&!rainy(s)&&
  dep('environment').timeKey(s)==='morning'&&dep('vitals').isCold(s,steps)&&dry(s,Ruins.STEPS);
}
function stairHost(s,record){
 if(!record)return null;
 const q=s.individuals.find(p=>p.id===record.id&&p.active&&!p.mounted);
 const t=q?.objectTask;
 return q?.objectArrived&&t?.object===Ruins.STEPS&&t.kind==='rest'&&t.serial===record.serial&&!t.complete?q:null;
}
function stairsCompanion(s,p,current,n){
 if(current||p.action!=='wander'||p.shelter?.phase!=='outside'||p.shelterRequest||p.skill||p.skillHold||p.guideTo||
    p.wetRecovery||p.leafRecovery||p.stroll?.areaVisit||p.stroll?.firstSouth||p.stroll?.windMeadow||
    p.stroll?.shelf||p.stroll?.perch||p.stroll?.lake||p.stroll?.puddle||p.stroll?.heat||p.stroll?.ice||
    crossingActive(s,p.id)||Object.values(n).some(Boolean)||!inMeadow(s,p))return null;
 const steps=Ruins.rock(s),Space=dep('spatial');
 if(!stairMorning(s,steps)||Space.distance(p,Ruins.stairApproach(steps))>.44||
    p.lastObject?.object===Ruins.STEPS&&s.worldTick-p.lastObject.tick<60)return null;
 const guests=s.individuals.filter(q=>q.active&&q.objectTask?.object===Ruins.STEPS);
 if(guests.length!==1)return null;
 const [host]=guests,t=host.objectTask,bond={id:host.id,serial:t.serial};
 const hostNeeds=needs(host,{...host.objectNeeds});
 if(affinity(s,p,host)<AFFINITY.familiar||!stairHost(s,bond)||hostNeeds.water||hostNeeds.nutrition||
    !['warm','energy','free'].includes(t.reason))return null;
 const visit=option(s,p,Ruins.STEPS,'rest','free',true,true);
 if(visit.fail||t.free&&t.remaining<Math.ceil(visit.travelSeconds/.6)+4||t.reason==='energy'&&host.energy>=75)return null;
 return {...visit,reason:'stairsTogether',stairCompanion:bond};
}
function stairPair(s){
 if(!World.areaOpen(s,'meadow'))return null;
 const seated=s.individuals.filter(p=>p.active&&!p.mounted&&p.objectArrived&&p.objectTask?.object===Ruins.STEPS&&
  p.objectTask.kind==='rest'&&!p.objectTask.complete&&p.objectTask.stairSeatedAt!==undefined);
 if(seated.length!==2||!stairMorning(s,Ruins.rock(s)))return null;
 seated.sort((a,b)=>a.objectTask.stairSeatedAt-b.objectTask.stairSeatedAt||a.objectTask.serial-b.objectTask.serial);
 const [host,guest]=seated;
 if(affinity(s,host,guest)<AFFINITY.familiar)return null;
 return {guest,host,since:guest.objectTask.stairSeatedAt};
}
function strollTarget(s,p,rng){const W=dep('world'),Space=dep('spatial'),b=W.accessWalk(s),G=W.GARDEN;
 const bank=W.WIND_MEADOW.bank;
 /* SR-13: 철 거처에 머무는 친구의 산책은 그 땅 안에서 돈다. 밖에 나와 있으면 산책 삼아 그 땅으로 돌아간다.
    예전에는 평범한 산책이 이끼숲 쪽을 목적지로 잡아, 한 번 나가면 수백 틱씩 철 거처를 비웠다(측정). */
 if(seasonStay(p)&&!(p.seasonLean.to==='meadow'&&inMeadow(s,p))){
  const to=p.seasonLean.to,spots=LIFE_AREAS[to].spots,first=Math.floor(rng(s,'behavior')*spots.length);
  for(let i=0;i<spots.length;i++){
   const [x,y]=spots[(first+i)%spots.length],q={x,y};
   if(lifeArea(s,q)===to&&!W.inWater(s,q)&&Math.hypot(x-p.x,y-p.y)>=STROLL.min&&Space.walkable(s,q,p.id)&&Space.route(s,p,q,p.id))return {...q,far:lifeArea(s,p)!==to};
  }
 }
 if(inMeadow(s,p)&&strollWeather(s)&&s.weather.wind<40)return meadowStrollTarget(s,p,rng);
 if(W.areaOpen(s,'meadow')&&p.y>b.y1)return Space.route(s,p,bank,p.id)?{...bank,south:true,far:true}:null;
 const seat=dep('creek-neighbors').seatDestination(s,p);
 if(seat&&!p.guideTo&&!p.wetRecovery&&!p.leafRecovery&&!coldCall(s,p))return seat;
 // 0.9.0: while the lake shore waits to be found, about a third of the walks head for the forest's east edge
 if(W.lakeReady?.(s)&&rng(s,'behavior')<.35){for(let i=0;i<6;i++){const q={x:W.LAKE.east+(b.x1-W.LAKE.east)*rng(s,'behavior'),y:b.y0+(b.y1-b.y0)*rng(s,'behavior')};if(Math.hypot(q.x-p.x,q.y-p.y)>=STROLL.min&&Space.walkable(s,q,p.id))return q;}}
 // 1.0.1 물가 시원함: on a summer day half of the walks go to cool off by the open lake (only when it is reachable)
 // Spring through autumn, a third of morning shore walks seek the eastern third.
 const season=dep('environment').season(s),usualShare=SHORE_WALK[season]??0;
 const share=p.species==='maria'?Math.min(.80,usualShare+.25):usualShare;
 if(dep('vitals').isDay(s)&&share>0&&W.areaOpen(s,'lakeshore')&&!W.frozen(s)&&strollWeather(s)&&rng(s,'behavior')<share){
  const morning=((s.worldTick%1200)+1200)%1200<400,eastOnly=season!=='winter';
  const longWalk=morning&&rng(s,'behavior')<(eastOnly?1/3:.25);
  const farShore=longWalk&&W.shoreAnywhere(s,p,rng(s,'behavior'),eastOnly);
  for(const far of [true,false]){
   const shore=far?farShore:W.shorePoint(s,p);
   if(!shore)continue;
   for(let i=0;i<6;i++){
    const q={x:shore.x-.06+.12*rng(s,'behavior'),y:shore.y-.06+.12*rng(s,'behavior')};
    if(far&&eastOnly&&q.x<W.LAKE.cx+W.LAKE.ru/3)continue;
    if(!W.inWater(s,q)&&Math.hypot(q.x-p.x,q.y-p.y)>=STROLL.min&&Space.walkable(s,q,p.id))
     return {...q,...(season==='summer'?{cool:true}:{view:true}),...(far?{far:true}:{})};
   }
  }
 }
 // 0.9.3 겨울 얼음 놀이: when the lake is frozen, some walks go out onto the ice
 if(iceWeather(s)&&!coldCall(s,p)&&rng(s,'behavior')<(s.weather.kind==='sun'?.85:.60)){
  const lake=W.LAKE;
  for(let i=0;i<6;i++){
   const q={x:lake.cx-lake.ru*(.60+.25*rng(s,'behavior')),y:lake.cy+lake.rv*(rng(s,'behavior')-.5)};
   if(W.onIce(s,q)&&Math.hypot(q.x-p.x,q.y-p.y)>=STROLL.min&&Space.walkable(s,q,p.id))return {...q,ice:true,far:true};
  }
 }
 if(W.areaOpen(s,'creek')&&p.y>=1.15&&dep('environment').dayTime(s)<320&&strollWeather(s)&&!coldCall(s,p)){
  const creek=dep('creek-neighbors');
  if(creek.strollSafe(s,p)&&rng(s,'behavior')<.22){
   const destination=creek.strollDestination(s,p);
   if(destination)return destination;
  }
 }
 // In the morning there is time to visit the north path or the south meadow before other needs.
 if(W.areaOpen(s,'south')&&dep('environment').dayTime(s)<400&&strollWeather(s)&&s.weather.wind<40&&rng(s,'behavior')<.18){
  const nearX=Math.max(.20,Math.min(2.86,p.x));
  const spots=[{x:p.x<1.3?.43:nearX,y:-.48},{x:1.30,y:1.66},{x:nearX,y:2.15},{x:2.23,y:1.70}];
  const first=spots[Math.floor(rng(s,'behavior')*spots.length)];
  const nearer=spots.filter(q=>q!==first).sort((a,b)=>Space.distance(p,a)-Space.distance(p,b));
  for(const q of [first,...nearer]){
   const distance=Space.distance(p,q);
   if(distance>=STROLL.min&&distance<=2.6&&!Space.onRock(s,q)&&Space.route(s,p,q,p.id))return {...q,far:true,south:true};
  }
 }
 const shelf=shelfTarget(s,p,rng);
 if(shelf)return shelf;
 // 1.0.1: a walk ends within 0.9 of where the friend is. Since the shore was widened (0.9.5) a walk could pick a spot at
 // the far east end of the lake, far from every object, and each later choice then searched very long paths.
 const R=STROLL.reach,X0=Math.max(b.x0,p.x-R),X1=Math.min(b.x1,p.x+R),Y0=Math.max(b.y0,p.y-R),Y1=Math.min(b.y1,p.y+R);
 for(let i=0;i<8;i++){const q={x:X0+(X1-X0)*rng(s,'behavior'),y:Y0+(Y1-Y0)*rng(s,'behavior')};const outer=q.x<G.x0+.05||q.x>G.x1-.05||q.y<G.y0+.05||q.y>G.y1-.05;
  if(i<6&&!outer||Math.hypot(q.x-p.x,q.y-p.y)<STROLL.min)continue;if(Space.walkable(s,q,p.id))return {...q,ordinaryDistance:0};}return null;}
// 0.8.7 산책 동작 (user: "산책할 때 가벼운 모션들 먼저"): while it lingers at the walk's end the friend looks around (turning
// this way and that), bends to smell the grass, sits down for a little while and gets up again before walking on. Pure
// function of the stroll record and the clock: the scene draws it and the card text follows it; no state or RNG changes.
function strollPlace(s,p){
 const r=p.stroll;
 if(!r||r.arrivedAt==null||p.objectTask||p.mounted||!p.active||
  Math.hypot(p.x-r.x,p.y-r.y)>.015)return null;
 if(decorSeatOf(s,r))return 'meadow-decor';
 if(r.regional==='lee'||r.regional==='heads')return 'regional-meadow';
 if(r.stormLog)return 'storm-bamboo';
 if(r.bambooBench)return 'bamboo-bench';
 if(r.meadowVisit&&r.layout===s.layoutRevision)return 'wind-meadow';
 if(r.creek)return 'creek';
 if(r.south){
  const region=World.regionAt(s,p);
  if(region==='south'&&!dep('spatial').onRock(s,p))return r.firstSouth?'first-south':'meadow';
  if(region==='north'&&p.x>=-.08&&p.x<=.57&&p.y>=-.54)return 'fern';
 }
 if((r.view||r.cool)&&World.liquidLake(s)&&!World.inWater(s,p)&&World.waterD(p.x,p.y)<1.24)return 'shore';
 return null;
}
function strollPose(s,p,t=s.worldTick){const r=p.stroll;if(!r||r.arrivedAt==null||p.objectTask||r.lake)return null;const e=t-r.arrivedAt,L=r.linger,sit=Math.max(7,L-7);
 if(e<0||!r.benchRefuge&&!r.decorSeat&&!dep('creek-neighbors').isSeat(r.creek)&&e>=L-1)return {pose:'idle'};
 const place=strollPlace(s,p);
 if(place==='meadow-decor'){
  return {pose:'sit',face:r.decorSlot===0?1:-1,place,lift:meadowSeatLift(Decor.typeOf(r.decorSeat))};
 }
 if(place==='bamboo-bench'){
  const face=r.regionalFace??(r.bambooSeat===0?1:-1);
  const plan=bambooCompanies.get(s)?.plan;
  const companion=plan?.noted&&plan.lanes.some(lane=>lane.id===p.id)&&bambooCompanyFriends(s,plan).find(q=>q!==p);
  const peer=companion||(r.benchHost?s.individuals.find(q=>q.id===r.benchHost):
   r.benchWeather&&s.individuals.find(q=>q.stroll?.benchHost===p.id&&q.stroll?.bambooBench===r.bambooBench&&q.stroll.arrivedAt!=null));
  const together=peer&&Bamboo.seatedBench(s,peer)?.id===r.bambooBench;
  const greet=together?t-Math.max(r.arrivedAt,peer.stroll.arrivedAt):-1;
  const atDrop=r.benchWeather==='rain'&&Bamboo.lightRain(s)?e-2.2:-1;
  const glance=greet>=0&&greet<1.35?{side:Math.sign(peer.x-p.x),amount:.58*Math.sin(Math.PI*greet/1.35)}:
   atDrop>=0&&atDrop<1.5?{side:-face,amount:.52*Math.sin(Math.PI*atDrop/1.5)}:null;
  return {pose:'sit',face,place,glance};
 }
 if(place==='storm-bamboo')return r.stormClearing?
  {pose:e<2?'look':'sit',place}:{pose:e<5?'look':e<8?'sniff':'sit',face:r.regionalFace,place};
 if(place==='regional-meadow')return r.regional==='lee'?
  {pose:e<3?'look':'sit',place,meadow:true}:{pose:'look',face:r.regionalFace,place};
 if(place==='wind-meadow'){
  const host=r.meadowVisit==='arch'?World.meadowRuin(s):r.meadowVisit==='wall'?Ruins.active(s,'fortress-wall'):null;
  const face=host?Math.sign(host.x-p.x)||1:Math.floor(e/1.9)%2?-1:1;
  if(e>=sit)return {pose:'sit',face,place,meadow:true};
  return {pose:r.meadowVisit==='trail'&&e>=3&&e<6.5?'sniff':'look',face,place};
 }
 if(place==='fern'&&e<6.5)return {pose:e>=2?'sniff':'look',face:p.x>.26?-1:1,place};
 if(place==='creek'){
  const C=dep('creek-neighbors'),site=C.strollSite(s,r.creek);
  const center=C.kind(r.creek)===C.BALSAM?site:site?.water;
  const face=center&&Math.abs(center.x-p.x)>.006?(center.x<p.x?-1:1):1;
  if(C.isSeat(r.creek)&&site)return {pose:'sit',face,place,lift:C.SEAT_LIFT};
  return {pose:C.kind(r.creek)===C.BALSAM?(e>=2&&e<7?'sniff':'look'):e<4?'look':'sit',face,place};
 }
 if(place==='shore')return {pose:e>=sit?'sit':'look',face:p.x<World.LAKE.cx?1:-1,place};
 if(r.south){
  if(place==='meadow'&&L>=15&&e>=4)return {pose:'sit',meadow:true};
  return {pose:'look',face:Math.floor(e/1.9)%2?-1:1};
 }
 if(r.ordinaryDistance!==undefined){
  // Keep the departure clock, interruptions and physics untouched. Meet the
  // morning with a longer look or sniff and settle sooner toward sunset.
  const model=r.learnedFrom&&s.individuals.find(q=>q.id===r.learnedFrom);
  const style=dep('traits').walkStyle(model||p);
  const phase=dep('environment').timeKey({worldTick:r.arrivedAt});
  const stretch=phase==='morning'?1.5:phase==='dusk'?-1.5:0;
  const look=style==='look'?Math.max(6,L-4+stretch):style==='sit'?1.5:2.5;
  const sniff=style==='look'?0:style==='sit'?2+stretch/2:5.5+stretch;
  if(e<look)return {pose:'look',face:Math.floor(e/1.5)%2?1:-1};
  if(e<Math.min(L-2,look+sniff))return {pose:'sniff'};
  return {pose:'sit'};
 }
 if(e<4)return {pose:'look',face:Math.floor(e/1.3)%2?1:-1};if(e<6.5)return {pose:'sniff'};if(e>=sit)return {pose:'sit'};
 return {pose:'look',face:Math.floor(e/1.8)%2?-1:1};}
function cancelCreekStroll(s,p,n){
 const t=p.stroll;
 if(!t?.creek)return false;
 const C=dep('creek-neighbors'),stone=C.isSeat(t.creek),seat=stone&&C.at(s,t.creek);
 const seated=seat&&t.arrivedAt!=null;
 const settledWeather=seated&&!s.environment.storm&&s.weather.wind<35&&World.streamIce(s)<.25&&
  dep('environment').precipitation(s,'rain')<.65&&!sleepTime(s,p);
 const available=!stone||seat&&!C.seatWet(s,seat)&&(seated||C.seatFree(s,p,seat));
 if(t.layout===s.layoutRevision&&available&&(settledWeather||C.strollSafe(s,p,t.creek))&&!World.streamFlooded(s,t)&&
  !Object.values(n).some(Boolean)&&!coldCall(s,p)&&!safetyNeed(s,p)&&!p.shelterRequest&&
  p.shelter?.phase==='outside'&&!p.skill&&!p.skillHold)return false;
 delete p.stroll;delete p.walkPlan;p.nextObjectChoice=s.worldTick;return true;
}
function planCreekSeatRetreat(s,p){
 const t=p.stroll;
 if(!t||t.layout!==s.layoutRevision)return null;
 if(t.creekBankExit)return t;
 const C=dep('creek-neighbors');
 if(!C.isSeat(t.creek)||t.arrivedAt==null)return null;
 const seat=C.at(s,t.creek);
 if(!seat||!C.seatWet(s,seat)&&dep('environment').precipitation(s,'rain')<.65)return null;
 const bank=C.higherBank(s,p,seat);
 if(!bank)return null;
 p.stroll={...bank,creekBankExit:true,layout:s.layoutRevision,since:s.worldTick,deadline:s.worldTick+14,linger:0};
 delete p.walkPlan;p.action='wander';p.target=null;
 return p.stroll;
}
function creekSeatRetreat(s,p){
 const exit=planCreekSeatRetreat(s,p);
 if(!exit)return null;
 if(s.worldTick>exit.deadline||World.streamFlooded(s,exit)){
  delete p.stroll;delete p.walkPlan;p.nextObjectChoice=s.worldTick;return null;
 }
 // The first step may start in the newly swollen water. The goal is on the dry part of the same bank.
 const Space=dep('spatial'),dry=World.streamDryState(s);
 const motion=Space.travel(dry,p,exit,0,undefined,1.25,[]);
 if(!motion.distance&&World.streamFlooded(s,p))return null;
 if(motion.arrived){delete p.stroll;delete p.walkPlan;p.nextObjectChoice=s.worldTick;}
 return {...motion,creekBankExit:true,...(exit.since===s.worldTick?{decorStepOff:dep('creek-neighbors').SEAT_LIFT}:{})};
}
function stroll(s,p,recordMeeting,pace=1){const t=p.stroll;if(!t)return null;if(p.objectTask||!p.active||p.mounted){delete p.stroll;return null;}
 if((t.discovery||t.archWalk)&&t.layout!==s.layoutRevision){
  delete p.stroll;delete p.walkPlan;p.nextObjectChoice=s.worldTick;return null;
 }
 if(t.decorSeat){
  const seat=decorSeatOf(s,t);
  if(!seat){delete p.stroll;delete p.walkPlan;p.nextObjectChoice=s.worldTick;return null;}
  if(t.decorReason==='leisure'&&t.arrivedAt!=null&&s.worldTick-t.arrivedAt>=t.linger){
   delete p.stroll;delete p.walkPlan;p.nextObjectChoice=s.worldTick;p.action='wander';
   const Space=dep('spatial');
   const landing=[0,-.11,.11].map(dx=>({x:seat.x+dx,y:seat.y+.075}))
    .find(q=>Space.canStepDirectly(s,p,q));
   const step=landing&&Space.stepDirectly(s,p,landing);
   return step?{...step,arrived:false,decorStepOff:meadowSeatLift(seat.type)}:null;
  }
  if(t.arrivedAt!=null){
   const rate=seat.type===Decor.ROOF?shelterRestRate(s):seat.type===Decor.SUN_ROCK?2:1.5;
   if(p.energy<REST_ENERGY_LIMIT)p.energy=Math.min(REST_ENERGY_LIMIT,p.energy+rate/60);
   p.action='rest';
   return {kind:t.decorReason==='sleep'?'sleep':'rest',distance:0,quietSeat:true};
  }
 }
 if(t.shade==='bamboo'){
  if(t.layout!==s.layoutRevision||Bamboo.shade(s,t)<.2||dep('vitals').temperature(s,{...p,...t}).label==='추움'||
   (t.arrivedAt!=null&&s.worldTick-t.arrivedAt>=t.linger)){
   delete p.stroll;delete p.walkPlan;p.nextObjectChoice=s.worldTick;return null;
  }
  if(t.arrivedAt!=null)return {kind:'rest',distance:0};
 }
 const inGrass=t.windbreak==='silvergrass';
 if(t.windbreak&&(t.layout!==s.layoutRevision||(inGrass?Grass.windCover(s,t)<.15||s.weather.wind<16:
  (t.windbreak==='decor-wall'?Decor.meadowWindCover(s,t)<.17:Ruins.windCover(s,t)<.22)||s.weather.wind<50)||
  dep('weather-care').wind(s,{...p,...t})>=(inGrass?58:t.windbreak==='decor-wall'?55:50)||(t.arrivedAt!=null&&s.worldTick-t.arrivedAt>=t.linger))){
  delete p.stroll;delete p.walkPlan;p.nextObjectChoice=s.worldTick;return null;
 }
 if(t.windbreak&&t.arrivedAt!=null)return {kind:'rest',distance:0};
 if(t.creek&&cancelCreekStroll(s,p,needs(p,{...p.objectNeeds})))return null;
 if(t.lake==='drink'&&!World.liquidLake(s)){delete p.stroll;p.nextObjectChoice=s.worldTick;return null;}
 const meadow=MeadowPuddles.isId(t.puddle);
 const basin=meadow?MeadowPuddles.usable(s,t.puddle):null;
 const bowl=Decor.typeOf(t.puddle)===Decor.BASIN;
 const stone=bowl?Decor.basin(s,t.puddle):null;
 if((meadow||bowl)&&(t.layout!==s.layoutRevision||(meadow?!basin:!(stone?.water>eps)))){
  delete p.stroll;delete p.walkPlan;p.nextObjectChoice=s.worldTick;return null;
 }
 if(t.arrivedAt!=null&&(t.lake==='drink'||t.puddle)&&Math.hypot(p.x-t.x,p.y-t.y)>.002){
  delete p.stroll;p.nextObjectChoice=s.worldTick;return null;
 }
 if(t.perch&&t.arrivedAt!=null){
  if(s.worldTick-t.arrivedAt>=t.linger){dep('trees').leavePerch(s,p);return null;}
  if(p.energy<75)p.energy=Math.min(75,p.energy+1.5/60);
  return {kind:'rest',distance:0};
 }
 if(t.shelf){
  if(!shelfWeather(s)||!World.stoneShelf(s,visitShelfId(p))||Object.values(needs(p)).some(Boolean)){leaveShelf(s,p);return null;}
  if(t.invitedBy){
   const host=s.individuals.find(q=>q.id===t.invitedBy);
   if(!host||visitShelfId(host)!==visitShelfId(p)||!shelfPose(s,host)||!availableForShelf(s,host)||
    s.worldTick-host.stroll.arrivedAt>=host.stroll.linger){leaveShelf(s,p);return null;}
  }
  if(t.arrivedAt!=null){
   if(s.worldTick-t.arrivedAt>=t.linger){
    finishShelfVisit(s,p,recordMeeting);return null;
   }
   return {kind:'rest',distance:0};
  }
 }
 if(t.ice){
  const W=dep('world');
  if(!iceWeather(s)||coldCall(s,p)){
   delete p.stroll;p.nextObjectChoice=s.worldTick;return null;
  }
  if(t.arrivedAt!=null&&(!t.gliding||t.glideLeg===1)){
   // Skate out and turn back once before lingering. Old single-leg saves finish normally.
   const leg=t.gliding?2:1;
   const next={x:t.x+(leg===1?.37:-.30),y:t.y+(W.LAKE.cy-t.y)*.45};
   if(W.onIce(s,next)&&dep('spatial').walkable(s,next,p.id)){
    Object.assign(t,next,{gliding:true,glideLeg:leg,deadline:s.worldTick+STROLL.deadline});delete t.arrivedAt;
   }
  }
 }
 if(t.board){
  const b=s.world?.lake?.boat,B=dep('lily-boat');
  if(b&&!b.rider&&!b.drift&&B.calm(s)&&B.canRide(s,p)&&b.x===t.board.x&&b.y===t.board.y&&s.worldTick<t.deadline){
   const m=dep('spatial').travel(s,p,t.board);
   if(m.distance>0||m.arrived)return m;
  }
  delete t.board;delete p.walkPlan;
 }
 if(t.arrivedAt==null){
  const via=t.bambooVia;
  if(via){
   if(via.until>s.worldTick&&!World.streamFlooded(s,via))return {kind:'idle',distance:0};
   if(via.until!==undefined||World.streamFlooded(s,via)||t.stalled>=5){
    delete t.bambooVia;delete p.walkPlan;t.stalled=0;
   }
  }
  const Space=dep('spatial'),goal=World.strollGoal(s,t),givingWay=Space.passageStep(s,p,goal);
  if(givingWay){t.stalled=0;t.deadline++;return givingWay;}
  // The lower fronds sit beside the trail, so only leisure walkers near their roots slow down.
  if(t.south&&!t.firstSouth&&p.y<World.NORTH_PATH.y1){
   const fern=Math.max(0,1-Math.hypot((p.x-.35)/.32,(p.y+.345)/.14));
   pace=Math.min(pace,1-.33*fern);
  }
  const bounds=t.stormLog?Bamboo.stormPathBounds(Bamboo.stormLogs(s)):undefined;
  const m=Space.travel(s,p,t.archWalk?t:goal,t.areaVisit?7:0,bounds,pace,t.archWalk?.via);
  if(t.ordinaryDistance!==undefined)t.ordinaryDistance+=m.distance;
  if(m.distance>0)t.stalled=0;else if(!m.arrived)t.stalled=(t.stalled||0)+1;
  if(m.arrived&&t.archWalk){
   const walk=t.archWalk;
   delete t.archWalk;delete p.walkPlan;
   if(archRest(s,p,walk)){m.arrived=false;return m;}
  }
  if(m.arrived&&t.bambooVia){
   t.bambooVia.until=s.worldTick+(t.bambooVia.kind==='basin'?3:2);
   delete p.walkPlan;m.arrived=false;return m;
  }
  if(m.arrived&&t.shore){delete t.shore;delete p.walkPlan;t.stalled=0;m.arrived=false;return m;}
  if(m.arrived&&t.windMeadow&&t.windMeadow!==3){
   delete p.walkPlan;
   if(t.windMeadow===5){
    delete p.stroll;
    p.windMeadowAfter=s.worldTick+MEADOW_RETURN_WAIT;
    p.nextObjectChoice=s.worldTick;
   }
   else {
    t.windMeadow++;t.stalled=0;m.arrived=false;
    const d=s.firstDay?.trail?.discovery;
    // Keep the usual arch and return route. Only change where the first outing pauses.
    if(t.windMeadow===3&&d&&d.grassRest===undefined){
     for(const grass of s.world.silvergrassPlants??[]){
      const q={x:grass.x+.095,y:grass.y+.072};
      if(Space.walkable(s,q,p.id)&&Space.route(s,p,q,p.id)){
       t.grassStop={...q,layout:s.layoutRevision};break;
      }
     }
    }
   }
   return m;
  }
  if(m.arrived){
   t.arrivedAt=s.worldTick;delete t.invitedBy;
   if(t.species)p.speciesVisitDay=t.speciesDay;
   if(t.friendVisit)p.friendVisitDay=t.friendDay;
   if(t.areaVisit)p.areaWalkAfter=s.worldTick+AREA_REVISIT;
   if(t.areaVisit==='lower')(p.areaMemories??={}).lower=s.worldTick;
  }else if(t.stalled>=(t.areaVisit?12:3)||s.worldTick>t.deadline){if(t.heat)endHeatWalk(s,p);else{delete p.stroll;p.nextObjectChoice=s.worldTick;}}return m;}
 if(t.windMeadow){
  if(s.worldTick-t.arrivedAt<t.linger)return {kind:'rest',distance:0};
  t.windMeadow=4;
  t.deadline=s.worldTick+STROLL.deadline;delete t.arrivedAt;delete p.walkPlan;
  return {kind:'idle',distance:0};
 }
 if(t.heat){
  if(s.worldTick-t.arrivedAt<t.linger)return {kind:'rest',distance:0};
  endHeatWalk(s,p);return null;
 }
 if(t.lake==='drink'){const n=Math.max(0,Math.min(LAKE_DRINK.rate,LAKE_DRINK.target-p.B));p.B+=n;s.ledger.lake=(s.ledger.lake||0)+n;
  const d=s.firstDay?.trail?.discovery;
  if(d&&n>0&&World.areaOpen(s,'lakeshore'))d.lakeSip??=s.worldTick;
  if(p.B>=LAKE_DRINK.target-eps||s.worldTick-t.arrivedAt>=LAKE_DRINK.most){delete p.stroll;p.objectNeeds??=needs(p);p.objectNeeds.water=false;p.justDrank=p.B>=LAKE_DRINK.target-eps;p.drinkCycle=false;p.nextObjectChoice=s.worldTick;}return {kind:n>0?'drink':'idle',water:n,distance:0};}
 if(t.puddle){
  const bambooSpring=Bamboo.isSpring(t.puddle);
  const d=meadow?basin:bowl?stone:bambooSpring?Bamboo.spring(s):isLog(t.puddle)?Bamboo.log(s,t.puddle):dep('skills').puddles(s).find(x=>x.id===t.puddle);
  // 억새숲 웅덩이는 얼지 않은 물이 먼저, 없으면 쌓인 눈을 먹는다(SR-14).
  const key=meadow?(d&&MeadowPuddles.key(s,d))||'water':bowl||bambooSpring||isLog(t.puddle)?'water':'W';
  const n=d?Math.max(0,Math.min(LAKE_DRINK.rate,LAKE_DRINK.target-p.B,d[key])):0;
  if(d){d[key]-=n;p.B+=n;}
  if(!d||d[key]<=eps||p.B>=LAKE_DRINK.target-eps||s.worldTick-t.arrivedAt>=LAKE_DRINK.most){
   delete p.stroll;
   if(p.guideTo?.id===t.puddle)delete p.guideTo;
   p.objectNeeds??=needs(p);p.objectNeeds.water=p.B<LAKE_DRINK.target-eps;
   if(!meadow)p.justDrank=p.B>=LAKE_DRINK.target-eps&&(!bowl||n>0);
   p.drinkCycle=false;p.nextObjectChoice=s.worldTick;
  }
  if(meadow&&n>0){
   const sip={kind:'drink',water:n,distance:0,rainSip:'drink',sipX:d.x};
   if(key==='snow')sip.springSnow=true;
   else if((s.worldTick-t.arrivedAt)%4===1)sip.meadowSip=d.id;
   return sip;
  }
  if(bowl&&n>0)return {kind:'drink',water:n,distance:0,bambooBasin:d.id,sipX:d.x};
  return {kind:n>0?'drink':'idle',water:n,distance:0,...(bambooSpring&&n>0?{bambooDrink:true}:{})};
 }
 if(!t.benchRefuge&&s.worldTick-t.arrivedAt>=t.linger){
  const Creek=dep('creek-neighbors');
  const seat=Creek.isSeat(t.creek)&&Creek.at(s,t.creek);
  if(seat){
   const bank=Creek.higherBank(s,p,seat);
   delete p.stroll;delete p.walkPlan;p.nextObjectChoice=s.worldTick;p.action='wander';
   const step=bank&&dep('spatial').stepDirectly(s,p,bank);
   return step?{...step,arrived:false,decorStepOff:Creek.SEAT_LIFT}:null;
  }
  if(t.ordinaryDistance>0&&Math.hypot(p.x-t.x,p.y-t.y)<.015){
   const phase=dep('environment').timeKey({worldTick:t.since});
   const row={phase,distance:t.ordinaryDistance,stay:t.linger};
   if(t.together===2&&t.walkMate){row.walkMate=t.walkMate;row.stop={x:p.x,y:p.y};}
   if(t.learnedFrom)row.learnedFrom=t.learnedFrom;
   p.recentWalks=[...(p.recentWalks||[]),row].slice(-dep('traits').WALK_LIMIT);
  }
  if(t.meadowVisit)p.lastMeadowVisit=t.meadowVisit;
  if(t.creek)Creek.rememberRest(s,p,t.creek);
  if(t.regional==='lee'){
   const previous=p.meadowShelter;
   const visits=previous&&dep('spatial').distance(previous,t)<.12?Math.min(previous.visits+1,999):1;
   p.meadowShelter={x:t.x,y:t.y,visits};
  }
  if(t.creek===Creek.FALL&&p.energy<80){
   const V=dep('vitals');
   V.energyPts(p,Math.min(1,(80-p.energy)*V.band(p).max/100));
  }
  delete p.stroll;p.nextObjectChoice=s.worldTick;
  if(t.benchResume&&dep('spatial').walkable(s,t.benchResume,p.id)){
   const {x,y,seconds,linger}=t.benchResume;
   p.stroll={x,y,linger,since:s.worldTick,deadline:s.worldTick+seconds};
   p.nextObjectChoice=s.worldTick+5;
  }
 }
 else if(t.discovery)return {kind:'rest',distance:0};
 else if(t.creek){
  const creekSeat=dep('creek-neighbors').isSeat(t.creek);
  return {kind:creekSeat?'rest':'idle',distance:0,creekRestSpot:t.creek,...(creekSeat?{creekSeat:true}:{})};
 }
 else if(t.bambooBench){
  if(Bamboo.seatedBench(s,p)&&p.energy<REST_ENERGY_LIMIT)p.energy=Math.min(REST_ENERGY_LIMIT,p.energy+rates.shelter/60);
  return {kind:'rest',distance:0};
 }
 return null;}
// 0.9.4 물가에서 물 마시기 (SRS v2.33 LK-07): once the shore is open (not frozen), a thirsty friend walks to the water's edge
// to drink when it is nearer than the spring or the spring is nearly empty. The lake never runs dry; what a friend drinks
// is recorded as lake inflow (ledger.lake) so the water balance still closes. Uses the walk record (p.stroll.lake).
const LAKE_DRINK=Object.freeze({rate:10/60,target:50,deadline:120,linger:60,most:420});   // same pace as the spring (10 a minute), at most 7 minutes at the water
// 1.0: a lake walk is only kept while it can still happen; a friend inside the shelter (whose move runs first) does not start one
function nearestSpring(s,p){
 const available=springs(s).filter(z=>z.water>=2);
 return available.sort((a,b)=>Math.hypot(a.x-p.x,a.y-p.y)-Math.hypot(b.x-p.x,b.y-p.y))[0]||s.spring;
}
function lakeDrink(s,p,current,forced=false,first=false){
 if(!World.liquidLake(s)){
  if(p.stroll?.lake==='drink'){delete p.stroll;delete p.walkPlan;}
  return false;
 }
 const Space=dep('spatial'),obstacles=Space.obstacles(s);
 const free=q=>Space.walkable(s,q,p.id,undefined,obstacles);
 if(p.stroll?.lake){
  if((p.stroll.arrivedAt!=null||s.worldTick<=p.stroll.deadline)&&free(p.stroll))return true;
  delete p.stroll;delete p.walkPlan;
 }
 // A thirsty friend can leave the shelter at night when the spring is dry.
 if(p.shelter?.phase&&p.shelter.phase!=='outside'&&!(p.shelter.phase==='restingInside'&&
  p.B<dep('vitals').band(p).lo&&springs(s).every(z=>z.water<2)))return false;
 const q=World.shorePoint(s,first?{id:p.id,x:1.45,y:.52}:p,free);
 if(!q)return false;
 const sp=nearestSpring(s,p),dl=Math.hypot(q.x-p.x,q.y-p.y),ds=Math.hypot(sp.x-p.x,sp.y-p.y);if(!forced&&!(sp.water<2||dl<ds*.8))return false;
 if((first||inMeadow(s,p))&&!Space.route(s,p,q,p.id))return false;
 if(current)release(s,p,'replace');delete p.objectWait;p.stroll={x:q.x,y:q.y,since:s.worldTick,deadline:s.worldTick+LAKE_DRINK.deadline,linger:LAKE_DRINK.linger,lake:'drink',...(first?{firstSip:true}:{})};p.action='drink';p.target=null;p.nextObjectChoice=s.worldTick+5;return true;}
// SRS v2.36 SK-03: drink from a puddle 베이치 dug up (same pace as the spring, up to 50) when it was shown to this friend,
// or is nearer than the spring (0.8 of its distance), or the spring is nearly empty. Uses the walk record (p.stroll.puddle).
function puddleDrink(s,p,current,forced,meadowOnly=false){
 const walk=p.stroll;
 if(walk?.puddle){
  const retained=Decor.typeOf(walk.puddle)===Decor.BASIN?walk.layout===s.layoutRevision&&Decor.basin(s,walk.puddle)?.water>eps:
   Bamboo.isSpring(walk.puddle)?!!Bamboo.spring(s):
   !MeadowPuddles.isId(walk.puddle)||walk.layout===s.layoutRevision&&MeadowPuddles.usable(s,walk.puddle);
  if(retained&&(walk.arrivedAt!=null||s.worldTick<=walk.deadline))return true;
  delete p.stroll;delete p.walkPlan;
 }
 if(p.shelter?.phase&&p.shelter.phase!=='outside')return false;
 const Space=dep('spatial'),sp=nearestSpring(s,p),springDistance=Math.hypot(sp.x-p.x,sp.y-p.y),resident=inMeadow(s,p);
 const pools=meadowOnly?[]:dep('skills').puddles(s).filter(d=>d.W>=.5&&(!forced||d.id===forced));
 // 대숲: 바위 물자리와 쓰러진 줄기에 고인 빗물
 if(!meadowOnly){
  pools.push(...Bamboo.logs(s).filter(d=>d.water>=.5&&(!forced||d.id===forced)));
  const basin=Bamboo.spring(s),site=basin&&Bamboo.springSite(s);
  if(basin?.water>=.5&&(!forced||forced===site.id))pools.push({id:site.id,x:site.drinkX,y:site.drinkY});
  if(!forced&&Bamboo.inside(p))pools.push(...Decor.basins(s).filter(q=>q.water>=.25&&Decor.distance(p,q)<.95));
 }
 if(!forced&&p.y>=World.SOUTH_STREAM.end-.10)
  pools.push(...MeadowPuddles.active(s).filter(d=>MeadowPuddles.worth(s,d)&&(resident||Space.distance(p,d)<.68)));
 const sites=pools.flatMap(d=>{
  const meadow=MeadowPuddles.isId(d.id);
  if(Decor.typeOf(d.id)===Decor.BASIN)return Decor.banks(d).map(point=>({id:d.id,point,bowl:true}));
  if(!meadow)return Bamboo.isLog(d.id)
   ?[.06,.16].map(offset=>({id:d.id,point:logDrinkPoint(d,offset)}))
   :[{id:d.id,point:{x:d.x,y:d.y}}];
  return [{x:d.x-d.rx*.62,y:d.y+d.ry*.86},{x:d.x+d.rx*.62,y:d.y+d.ry*.86},
   {x:d.x-d.rx*.62,y:d.y-d.ry*.86},{x:d.x+d.rx*.62,y:d.y-d.ry*.86}]
   .map(point=>({id:d.id,point,meadow}));
 }).map(site=>({...site,distance:Math.hypot(site.point.x-p.x,site.point.y-p.y)}))
  .sort((a,b)=>(resident?Number(!!b.meadow)-Number(!!a.meadow):0)||a.distance-b.distance||a.id.localeCompare(b.id));
 const freeBank=(point,id)=>!s.individuals.some(other=>{
  if(!other.active||other.id===p.id)return false;
  const gap=.4*(Space.diameter(other)+Space.diameter(p));
  return Space.distance(other,point)<gap||other.stroll?.puddle===id&&Space.distance(other.stroll,point)<gap;
 });
 const reachable=sites.find(({point,distance,meadow,id,bowl})=>
  (resident&&meadow||forced||sp.water<2||distance<springDistance*.8||(bowl||Bamboo.isSpring(id))&&Bamboo.inside(p)&&distance<=springDistance)&&
  (!(meadow||bowl||Bamboo.isSpring(id))||freeBank(point,id))&&Space.route(s,p,point,p.id,!!meadow));
 if(!reachable)return false;
 if(current)release(s,p,'replace');
 delete p.objectWait;
 p.stroll={...reachable.point,since:s.worldTick,deadline:s.worldTick+LAKE_DRINK.deadline,
  linger:LAKE_DRINK.linger,puddle:reachable.id,...(reachable.meadow||reachable.bowl?{layout:s.layoutRevision}:{})};
 p.action='drink';p.target=null;p.nextObjectChoice=s.worldTick+5;
 return true;
}
function ambleSpot(s,p,rng,blocked=false){const Space=dep('spatial');for(let k=0;k<6;k++){const a=rng(s,'behavior')*6.283,r=.06+rng(s,'behavior')*.08,q={x:p.x+Math.cos(a)*r,y:p.y+Math.sin(a)*r*.7};if(Space.walkable(s,q,p.id)&&(!blocked||Space.route(s,p,q,p.id,true)))return q;}return null;}
// 1.0.2: a started task is held at most 5 minutes; after that the friend chooses again (a feed that cannot reach its
// target, e.g. while mealybugs drain 영양 faster than it eats, must not block grooming forever)
const HOLD=300;
function perchWeather(s,p){
 return strollWeather(s)&&!sleepTime(s,p)&&!coldCall(s,p)&&s.weather.wind<30;
}
function perchTarget(s,p){
 if(!p.perchTree||p.visualStage<dep('recruitment').SPORE_STAGE||!dep('recruitment').ripeningSpore(p)||s.worldTick<(p.perchAfter||0)||!perchWeather(s,p)||
    p.shelterRequest||p.shelter?.phase!=='outside'||p.skill||p.skillHold||p.canopyProgress||p.sleepHere||p.braceHere)return null;
 const tree=dep('trees').active(s).find(t=>t.id===p.perchTree);
 if(!tree)return null;
 const q=dep('trees').perchEntry(tree,s),space=dep('spatial');
 if(World.inWater(s,q)||!space.walkable(s,q,p.id)||s.individuals.some(other=>other.active&&other.id!==p.id&&space.distance(other,q)<(space.diameter(other)+space.diameter(p))/2)){
  p.perchAfter=s.worldTick+30;return null;
 }
 // travel() plans the route once and shares the ordinary walk's stall/deadline checks.
 return {...q,perch:tree.id};
}
function startGroom(s,p){
 p.action='groom';
 p.target=null;
 p.actionSeconds=p.species==='ridley'?dep('skills').SK.brush.time:8;
 p.nextObjectChoice=s.worldTick+p.actionSeconds;
}
function canReturnToWelcomeShade(s,p,n){
 return p.species==='neolbi'&&s.weather.wind<60&&strollWeather(s)&&!sleepTime(s,p)&&!coldCall(s,p)&&
  !Object.values(n).some(Boolean)&&p.B<=dep('vitals').band(p).hi&&
  !p.shelterRequest&&!p.shelter?.facilityId&&!p.skill&&!p.skillHold&&!p.carriedLeaf&&
  !p.sleepHere&&!p.braceHere&&!(p.guideTo?.until>s.worldTick)&&!(p.settleUntil>=s.worldTick);
}
// Use the regular reservation, walking and rest logic for the first new spot.
function firstPlaceOption(s,p,n){
 const t=s.firstDay?.trail,q=t?.newPlace;
 if(!q)return null;
 if(t.discovery){
  if(t.discovery.contact||t.discovery[q.id]!==undefined||p.objectTask?.object===q.id)return null;
  if(q.id==='moss'&&p.species!=='ridley')return null;
 }
 if(q.until<s.worldTick||!patch(s,q.id)){delete t.newPlace;return null;}
 if(q.after>s.worldTick||Object.values(n).some(Boolean)||p.shelterRequest||p.skill||p.carriedLeaf||
    p.shelter?.facilityId||sleepTime(s,p)||p.firstLife?.phase==='pending'||p.wetRecovery||p.leafRecovery)return null;
 const task=option(s,p,q.id,kindOf(q.id)==='moss'?'moss':'rest','free',true,true);
 if(task.fail){q.after=s.worldTick+4;return null;}
 delete t.newPlace;return task;
}
function welcomeShadeOption(s,p,n){
 const id=p.welcomeShade;
 if(!id||kindOf(id)!=='shade'||!patch(s,id)||!canReturnToWelcomeShade(s,p,n))return null;
 if(dep('spatial').distance(p,region(s,id))<WELCOME_SHADE.minDistance)return null;
 // A crowded or blocked spot costs at most three route searches per layout.
 const retry=p.welcomeShadeRetry?.layout===s.layoutRevision?p.welcomeShadeRetry:null;
 if(retry&&(retry.attempts>=WELCOME_SHADE.attempts||retry.after>s.worldTick))return null;
 p.welcomeShadeRetry={layout:s.layoutRevision,after:s.worldTick+WELCOME_SHADE.retry,attempts:(retry?.attempts??0)+1};
 const q=option(s,p,id,'rest','welcomeShade',true,true);
 return q.fail?null:q;
}
function startObjectTask(s,p,next,rng,grade){
 delete p.stroll;const debug=p.objectDebug;release(s,p,'replace');p.objectDebug=debug;
 const serial=s.objects.nextSession++;
 p.objectTask={...next,serial,since:s.worldTick,grade,remaining:12+Math.floor(rng(s,'behavior')*(next.kind==='splash'?8:12)),
  stalled:0,deadline:s.worldTick+Math.max(10,Math.min(240,Math.ceil(next.travelSeconds)+10))};
 p.nextObjectChoice=s.worldTick+5;
 p.action=['drink','edgeDrink','rootDrink','snow'].includes(next.kind)?'drink':
  next.kind==='rest'||next.kind==='moss'?'rest':next.kind==='nutrition'?'feed':'play';
 p.target=next.object;p.drinkCycle=next.reason==='water';
}
function choose(s,p,rng,offerHangout,rain,visible=false){
 if(!p.active||p.mounted)return;
 // Plan the step off the stone before weather care can replace the stroll.
 if(planCreekSeatRetreat(s,p))return;
 if(p.warmVisit){if(Warm.keep(s,p))return;Warm.leave(s,p);}
 const W=dep('weather-care'),Sh=dep('shelter'),V=dep('vitals'),n=needs(p);p.objectNeeds=n;
 let t=p.stroll;
 if(t?.decorSeat){
  const seat=decorSeatOf(s,t),Space=dep('spatial'),leisure=t.decorReason==='leisure';
  const reason=leisure?seat&&meadowStoneSeat(seat.type)&&strollWeather(s)&&s.weather.wind<40&&
   !p.wetRecovery&&!p.leafRecovery&&!Object.values(n).some(Boolean)&&!coldCall(s,p)&&!sleepTime(s,p)&&!p.guideTo?'leisure':null:refugeNeed(s,p,n);
  if(seat&&reason&&(seat.type===Decor.ROOF||reason==='energy'||leisure)&&
     !p.shelter?.facilityId&&!p.shelterRequest&&!p.skill&&!p.skillHold&&!p.objectTask&&
     !Space.floodSeparates(s,p,seat)&&!World.streamFlooded(s,seat)&&
     (t.arrivedAt==null?s.worldTick<=t.deadline&&(!leisure||decorSeatOpen(s,p,seat,Space)):
      Space.distance(p,seat)<.055)){
   t.decorReason=reason;return;
  }
  delete p.stroll;delete p.walkPlan;p.nextObjectChoice=s.worldTick;t=null;
 }
 if(t?.benchRefuge){
  const Space=dep('spatial'),reason=refugeNeed(s,p,n);
  if(reason&&t.layout===s.layoutRevision&&bambooBenchCurrent(s,t)&&!Space.floodSeparates(s,p,t)&&
     !World.streamFlooded(s,t)&&!p.skill&&!p.skillHold&&!p.objectTask&&!p.shelterRequest&&!p.shelter?.facilityId&&
     (t.arrivedAt==null?t.deadline>=s.worldTick:Bamboo.seatedBench(s,p))){
   setBenchRefuge(s,t,reason);return;
  }
  delete p.stroll;delete p.walkPlan;p.nextObjectChoice=s.worldTick;t=null;
 }
 if(t?.heat){
  const interrupted=t.layout!==s.layoutRevision||!heatWeather(s,p)||n.water||n.nutrition||n.energy||
   p.skill||p.skillHold||p.shelter?.facilityId||p.shelterRequest||p.objectTask||
   p.wetRecovery||p.leafRecovery||p.burden>=40||p.damage>=10||p.B>V.band(p).hi;
  const noLongerHot=t.arrivedAt==null&&(s.climate.T<heatWalkThreshold(s)&&!inMeadow(s,p)||
   V.careActive(s,p,'wind')&&V.temperature(s,p).value<=V.tempBand(p).hi);
  if(!interrupted&&!noLongerHot)return;
  endHeatWalk(s,p);
 }
 if(p.stroll?.creek)cancelCreekStroll(s,p,n);
 if(t?.bambooBench===Bamboo.EAVES&&!t.benchWeather&&Bamboo.lightRain(s)){
  t.benchWeather='rain';delete t.bambooVia;delete p.walkPlan;t.stalled=0;
 }
 const calmBench=t?.benchWeather==='rain'&&Bamboo.lightRain(s);
 if(t?.areaVisit&&(t.layout!==s.layoutRevision||lifeArea(s,t)!==t.areaVisit||!strollWeather(s)&&!calmBench||s.weather.wind>=40||
    t.regional==='lee'&&s.weather.wind>=18&&Grass.windCover(s,t)<.12||
    t.regional==='thaw'&&World.streamIce(s)>=.25||
    t.bambooBench&&(s.weather.wind>=34||!bambooBenchCurrent(s,t)||t.benchWeather==='rain'&&t.arrivedAt==null&&!calmBench)||
    t.stormLog&&(!Bamboo.stormReturnWeather(s)||!Bamboo.stormLogs(s).some(q=>q.id===t.stormLog&&
     (q.lookedAt===undefined||q.lookedAt===t.arrivedAt)))||
    dep('spatial').floodSeparates(s,p,t)||Object.values(n).some(Boolean)||coldCall(s,p)||sleepTime(s,p)||
    safetyNeed(s,p)||p.shelterRequest||p.shelter?.facilityId||p.skill||p.skillHold)){
  if(t.bambooVia&&t.layout!==s.layoutRevision)p.areaWalkAfter=s.worldTick;
  delete p.stroll;delete p.walkPlan;p.nextObjectChoice=s.worldTick;
 }
 if(t?.meadowVisit&&(t.layout!==s.layoutRevision||!inMeadow(s,t)||!strollWeather(s)||s.weather.wind>=40||
    Object.values(n).some(Boolean)||coldCall(s,p)||sleepTime(s,p)||safetyNeed(s,p)||
    p.shelterRequest||p.shelter?.facilityId||p.skill||p.skillHold||t.archWalk&&(p.guideTo||p.wetRecovery||p.leafRecovery))){
  delete p.stroll;delete p.walkPlan;p.nextObjectChoice=s.worldTick;
 }
 if(p.stroll?.windMeadow&&(!World.areaOpen(s,'meadow')||p.stroll.windMeadow>=6&&!World.areaOpen(s,'lower')||
  World.streamClosed(s)||!strollWeather(s)||s.weather.wind>=40||
  Object.values(n).some(Boolean)||coldCall(s,p)||sleepTime(s,p)||safetyNeed(s,p)||p.shelterRequest||p.skill||p.skillHold)){
  delete p.stroll;delete p.walkPlan;p.nextObjectChoice=s.worldTick;
 }
 // 1.0: a walk that has run past its deadline before arriving always ends (it may have been held up by another move)
 if((p.stroll?.board||p.stroll?.view||p.stroll?.cool||p.stroll?.ice||p.stroll?.south)&&(!strollWeather(s)||p.stroll.south&&s.weather.wind>=40)){
  delete p.stroll;delete p.walkPlan;p.nextObjectChoice=s.worldTick;
 }
 if(p.stroll?.south&&(Object.values(n).some(Boolean)||sleepTime(s,p)||coldCall(s,p)||safetyNeed(s,p)||
  p.stroll.firstSouth&&(p.stroll.layout!==s.layoutRevision||World.frozen(s)||p.shelterRequest||p.skill||p.skillHold))){
  delete p.stroll;delete p.walkPlan;p.nextObjectChoice=s.worldTick;
 }
 if(p.stroll&&p.stroll.arrivedAt==null&&s.worldTick>p.stroll.deadline+5){delete p.stroll;if(p.action==='drink')p.action='wander';}
 // 1.2.4: a friend sheltering from strong wind (safety) also gives up a full shelter after 8 s and takes the crevice, rock or shade instead of standing in the storm.
 // 0.8.3: a friend waiting outside a full shelter (seats taken while it walked there) gives it up after 8 s and rests
 // elsewhere instead of waiting all night (sleep, rain, a free visit); a tired friend or one sheltering from a storm keeps waiting.
 {const c=p.objectTask;if(c&&c.object==='shelter'&&['sleep','shelterRain','free','warm','safety'].includes(c.reason)&&(p.shelter?.phase==='waitingOutside'&&['crowd','capacity'].includes(p.shelter.waitReason)||blockedDoor(p))){c.fullWait=(c.fullWait||0)+1;if(c.fullWait>=8){const door=blockedDoor(p);release(s,p,'full');p.restCooldown=s.worldTick+(door?300:120);p.nextObjectChoice=0;}}}
 const danger=safetyNeed(s,p);
 const bambooWalk=p.stroll?.shade==='bamboo';
 if((p.stroll?.windbreak==='silvergrass'||bambooWalk)&&
    (Object.values(n).some(Boolean)||p.shelterRequest||p.skill||p.skillHold||heavyRain(s,p)||sleepTime(s,p)||bambooWalk&&danger)){
  delete p.stroll;delete p.walkPlan;p.nextObjectChoice=s.worldTick;
 }
 if(p.stroll?.windbreak||p.stroll?.shade)return;
 let current=p.objectTask;
 if(current?.reason==='stairsTogether'){
  if(!danger&&!rainCover(s,p)&&!Object.values(n).some(Boolean)&&!p.skill&&!p.skillHold&&!p.shelterRequest&&
     effectsValid(s,p,current)&&!goalsDone(s,p,current))return;
  release(s,p,'complete');delete p.walkPlan;current=null;
 }
 if(current?.reason==='welcomeShade'&&!current.complete){
  if(!danger&&canReturnToWelcomeShade(s,p,n)&&effectsValid(s,p,current)&&
     (current.arrived||s.worldTick<=current.deadline))return;
  release(s,p,'interrupt');current=null;
 }
 if(p.stroll?.perch&&(danger||!perchWeather(s,p)||Object.values(n).some(Boolean)||p.B>dep('vitals').band(p).hi))dep('trees').leavePerch(s,p);
 if(p.stroll?.shelf&&(!shelfWeather(s)||danger||coldCall(s,p)||Object.values(n).some(Boolean)))leaveShelf(s,p);
 const grade=urgency(s,p),valid=current&&effectsValid(s,p,current)&&!goalsDone(s,p,current);
 const emergencyChange=current&&grade<(current.grade??2);
 // Keep an active weather stay in the rock shelter as the friend warms or dries inside.
 // 사용자 제보("겨울에 쉼터에 들어갔다가 좀만 녹였다가 다시 나와서 … 왔다 갔다"): 바위 쉼터에서만 머물렀고 다른 쉼터에서는
 // 들어서자마자 '안이라 안 춥다'로 볼일이 끝나 1~5틱 만에 나왔다가 30~40틱 뒤 다시 들어왔다. 모든 쉼터에서 머문다.
 // 1.3.263: 비 피하기는 예전대로 바위 쉼터에서만 붙든다(1.3.262에서 함께 넓혔다가 비 갠 뒤 장면 검사가 깨졌다).
 const inShelter=valid&&current.object==='shelter'&&Sh.inside(s,p);
 const inRockShelter=inShelter&&Sh.isRock(Sh.facility(s,p.shelter?.facilityId));
 const stayingForRain=inRockShelter&&current.reason==='shelterRain';
 const stayingForWarmth=inShelter&&current.reason==='warm';
 if(valid&&!emergencyChange&&s.worldTick<(p.nextObjectChoice||0)&&
   !(current.kind==='nutrition'&&s.worldTick-current.mealAt>=MEAL_WINDOW))return;
 // 1.0.1: finish what was started. Without this a friend whose 수분 and 영양 sit right on the band edge flipped between
 // drinking, feeding and resting every 5 seconds and finished none of them. A drink or feed runs until its target; a rest
 // gives way only when 수분 or 영양 falls 3 below the band (danger and a sharper urgency still interrupt).
 /* 1.2.1: heavy rain or a hard cold ends a drink/feed/rest hold, so the friend can take cover */const weatherCall=rainCover(s,p)||coldCall(s,p);
 // Let these skills finish before assigning normal visits. Urgent care still takes priority.
 if((p.skill||p.skillHold)&&!danger&&!weatherCall&&grade>1&&dep('skills').keepSkill(s,p))return;
 // Repeatedly eating can stall below 50 while dense mealybugs feed. Pause a
 // long meal briefly for leaf care, unless water, nutrition or shelter is urgent.
 if(valid&&!danger&&!weatherCall&&current.kind==='nutrition'&&current.arrived&&
   s.worldTick-(current.fedSince??current.since)>=MEALY_FEED_BREAK&&p.nutrition>=20&&
   p.B>=dep('vitals').band(p).warnLo&&(dep('creatures').onLeaf(s,p.id).mealy?.density||0)>=20){
  release(s,p,'complete');startGroom(s,p);return;
 }
 if(!current&&!danger&&!weatherCall&&grade>1&&p.objectWait?.reason==='blocked_path'&&
   p.stroll?.amble&&p.stroll.arrivedAt==null&&p.stroll.deadline>s.worldTick)return;
 const review=valid&&current.kind==='nutrition'&&current.arrived&&n.nutrition&&reviewMeal(s,p,current);
 const mealOptions=review?litterSpots(s,'U',p,current.object)
  .filter(id=>id!==current.fromMeal&&!litterPathCooling(s,p,id)&&mealStock(p,patch(s,id))):null;
 const lookForMeal=!!mealOptions?.length;
 // In the wetland, look on this side of the creek before keeping a trip back
 // to the garden. Existing guidance and a meal already in progress keep priority.
 const resident=inMeadow(s,p),lo=V.band(p,'n').lo;
 const deferDrink=n.water&&(heavyRain(s,p)&&p.B>=20||W.rainRestoresWater(s,p,dep('environment').precipitation(s,'rain')));
 const wantsDrink=n.water&&!deferDrink&&(p.B<lo||!n.energy&&!n.nutrition||p.B/50<=Math.min(p.energy/80,p.nutrition/50));
 const wantsMeal=n.nutrition&&!(heavyRain(s,p)&&p.nutrition>=20)&&(p.nutrition<lo||!n.energy||p.nutrition/50<p.energy/80);
 let localFood,attempts;
 const findLocalFood=()=>{
  if(localFood===undefined){
   localFood=null;
   if(resident&&wantsMeal){
    attempts=[];
    localFood=meadowMeal(s,p,review?current.object:null,current?.fromMeal,attempts);
   }
  }
  return localFood;
 };
 const remote=resident&&valid&&!current.arrived&&patch(s,current.object)?.y<World.SOUTH_STREAM.end;
 if(resident&&!danger&&!weatherCall&&n.water&&!deferDrink&&
    (MeadowPuddles.isId(p.stroll?.puddle)||remote&&current.reason==='water'&&!(p.guideTo?.until>s.worldTick))&&
    puddleDrink(s,p,current,null,true))return;
 const switchToLocalMeal=remote&&!danger&&!weatherCall&&current.kind==='nutrition'&&findLocalFood();
 // 1.3.186: a friend that came to the moss to drink and drank it dry kept "resting on the dry moss" for the rest of the
 // five-minute hold, still thirsty, though it could drink elsewhere. A drink at a spent moss is no longer held.
 const spent=valid&&current.reason==='water'&&current.arrived&&kindOf(current.object)==='moss'&&(patch(s,current.object)?.S||0)<=eps&&n.water;
 if(valid&&!spent&&!emergencyChange&&!danger&&!weatherCall&&!lookForMeal&&!switchToLocalMeal&&s.worldTick-(current.since??s.worldTick)<HOLD){if(['water','nutrition'].includes(current.reason)||current.reason==='energy'&&p.B>=V.band(p).lo-3&&p.nutrition>=lo-3){p.nextObjectChoice=s.worldTick+5;return;}}
 if(valid&&current.object===Ruins.STEPS&&current.free&&!danger&&!weatherCall&&!Object.values(n).some(Boolean)){
  p.nextObjectChoice=s.worldTick+5;return;
 }
 if(valid&&!emergencyChange&&current.reason==='safety'&&danger){p.nextObjectChoice=s.worldTick+5;return;}
 if(!current&&!p.stroll&&crossingActive(s,p.id)&&World.areaOpen(s,'creek')&&!World.streamClosed(s)&&strollWeather(s)&&
    s.weather.wind<35&&!danger&&!weatherCall&&!Object.values(n).some(Boolean))return;
 if(!current&&!danger&&!Object.values(n).some(Boolean)&&p.action==='groom'&&p.actionSeconds>0)return;
 // One idle friend may walk to the new lake. Care and a guide always take priority.
 const discovery=s.firstDay?.trail?.discovery;
 if(discovery&&(p.stroll?.firstSip||discovery.lakeSip===undefined&&s.recruitment.settled.length===2&&
    World.liquidLake(s)&&s.worldTick>=(s.world.lake.openedAt??0)+7)){
  const free=!current&&!danger&&!weatherCall&&!p.skill&&!p.skillHold&&!p.shelterRequest&&
   grade>1&&!p.wetRecovery&&!p.leafRecovery&&!deferDrink&&!(p.guideTo?.until>s.worldTick)&&
   !p.carriedLeaf&&!n.energy&&!n.nutrition&&p.shelter?.phase==='outside'&&!rainy(s)&&s.weather.wind<30&&
   !sleepTime(s,p)&&World.liquidLake(s);
  if(p.stroll?.firstSip){
   if(free&&p.stroll.lake==='drink'&&s.worldTick<=p.stroll.deadline)return;
   delete p.stroll;delete p.walkPlan;p.nextObjectChoice=s.worldTick;
  }else if(free&&(!p.stroll||p.stroll.ordinaryDistance!==undefined||p.stroll.amble)&&
     p.B<LAKE_DRINK.target-eps&&!s.individuals.some(q=>q.stroll?.lake==='drink')&&
     lakeDrink(s,p,null,true,true))return;
 }
 const walk=p.stroll;
 // A second leisure roll should not replace a walk to a newly noticed spot.
 if(!current&&walk?.discovery&&walk.layout===s.layoutRevision&&s.worldTick<=walk.deadline&&
    !danger&&!weatherCall&&!Object.values(n).some(Boolean)&&!p.skill&&!p.skillHold&&!p.shelterRequest&&
    !p.carriedLeaf&&strollWeather(s)&&!sleepTime(s,p))return;
 const finishedStroll=walk?.arrivedAt!=null&&s.worldTick-walk.arrivedAt>=walk.linger&&
  !walk.heat&&!walk.lake&&!walk.puddle&&!walk.perch&&!walk.shelf&&!walk.ice&&!walk.board;
 if(!current&&s.worldTick<(p.nextObjectChoice||0)&&!danger&&grade>1&&!(finishedStroll&&rain?.canJoin(s)))return;
 const definitions=[],options=[];
 let sharedStairs;
 const add=(id,k,r,free=false,exact=false)=>{
  const all=exact||!COPY_KINDS.includes(id)?[]:patchesOf(s,id).map(objectId);
  if(id==='rock'&&!exact&&p.y<3.09){const i=all.indexOf(Ruins.STEPS);if(i>=0)all.splice(i,1);}
  if(all.length>1)all.sort((a,b)=>dep('spatial').distance(p,patch(s,a))-dep('spatial').distance(p,patch(s,b)));
  for(const target of all.length?all:[id])definitions.push([target,k,r,free]);
 };
 if(!danger&&!rainCover(s,p)&&!wantsDrink&&!wantsMeal&&!p.shelter?.facilityId&&!p.shelterRequest&&!p.skill&&!p.skillHold&&
    !p.carriedLeaf&&!(p.guideTo?.until>s.worldTick)&&(!current||current.free||!valid||current.reason==='warm'&&!p.objectArrived)&&seasonWarmTrip(s,p)){
  if(p.stroll?.areaVisit==='meadow'&&p.stroll.layout===s.layoutRevision&&s.worldTick<=p.stroll.deadline){p.nextObjectChoice=s.worldTick+5;return;}
  if(s.worldTick>=(p.areaWalkAfter??0)){
   const trip=independenceTrip(s,p);
   if(trip){
    if(current)release(s,p,'replace');
    delete p.objectWait;delete p.walkPlan;
    p.stroll=trip;p.action='wander';p.target=null;p.nextObjectChoice=s.worldTick+5;return;
   }
   p.areaWalkAfter=s.worldTick+50;   // 길이 없으면 잠깐 뒤에 다시 본다. 그동안은 예전처럼 은신처로 간다.
  }
 }
 const mealOption=!danger&&!n.water&&Bundle().hasMeal(s,p)?option(s,p,'shelter','rest','bundleMeal'):null;
 // 1.2.1: with nothing to drink (empty spring, no snow, dry moss) a thirsty friend no longer stands in the open waiting — it
 // falls through to cover/warmth/rest and comes back when water arrives
 const hasMossWater=patchesOf(s,'moss').some(z=>z.S>=1),hasCreviceWater=patchesOf(s,'crevice').some(z=>z.W>0);
 const sp=nearestSpring(s,p);
 const snowSpots=s.patches.filter(z=>GROUND_SNOW.kinds.includes(kindOf(z.id))&&snowLies(z));
 const canDrink=springs(s).some(z=>z.water>=1||(z.snowWater||0)>.01)||hasMossWater||hasCreviceWater||snowSpots.length>0;
 // 0.6.28 plant side of the small-neighbour ecology: a friend with pests on its leaves tidies them more and seeks shade or
 // water (moist leaves slow spider mites), and avoids playing in litter where root-fly larvae live (it still feeds there
 // when nothing else has nutrient). Same RNG draws as before, so choices stay deterministic.
 const P=s.objects?.creatures?dep('creatures').pressure(s,p):{leaf:false,mite:false,gnatSites:[]},clean=ids=>ids.filter(id=>!P.gnatSites.includes(id)),lastInfested=ids=>[...ids.filter(id=>!P.gnatSites.includes(id)),...ids.filter(id=>P.gnatSites.includes(id))];
 // Drop guidance when the exact water source dries up or is put away.
 if(p.guideTo&&p.guideTo.until>s.worldTick&&['crevice','spring'].includes(p.guideTo.kind)){
  const z=patch(s,p.guideTo.id??p.guideTo.kind);
  if(p.guideTo.kind==='spring'?!(z?.water>=1):!(z?.W>0))delete p.guideTo;
 }
 const Space=dep('spatial');
 if((World.areaOpen(s,'lower')||s.world.bambooBenches||resident&&s.world.meadowDecor?.items.some(q=>!q.stored))&&!p.shelter?.facilityId&&!p.shelterRequest&&
    (!p.skill&&!p.skillHold||danger)&&!(p.guideTo?.until>s.worldTick)&&!p.carriedLeaf&&
    (s.worldTick>=(p.nextObjectChoice||0)||emergencyChange)&&
    (!current||current.free||!valid||emergencyChange||weatherCall&&current.object!=='shelter')){
  const reason=refugeNeed(s,p,n);
  if(reason&&(!danger||reason==='safety')&&(reason==='safety'||!wantsDrink&&!wantsMeal)){
   const plan=reason==='warm'?warmRoofPlan(s,p,Space):nearestRefuge(s,p,Space,Sh,reason);
   const seconds=plan&&plan.travel/Space.gait(p,s).speed;
   if(plan&&reason==='energy'&&Bamboo.inside(p)){
    const nearby=Bamboo.logs(s).filter(log=>log.run<=Bamboo.LOG.WET&&Space.distance(p,log)<.5)
     .map(log=>option(s,p,log.id,'rest',reason,false,true))
     .filter(q=>!q.fail&&q.travelSeconds<seconds).sort((a,b)=>a.travelSeconds-b.travelSeconds)[0];
    if(nearby){startObjectTask(s,p,nearby,rng,grade);return;}
   }
   if(plan&&danger&&p.skill)dep('skills').stop(s,p);
   if(plan?.decor){startDecorRefuge(s,p,plan.decor,reason,seconds);return;}
   if(plan?.seat){startBenchRefuge(s,p,plan.seat,reason,seconds);return;}
   if(plan?.indoor){
    // Book the closest reachable indoor shelter by the same rule used in the comparison.
    startObjectTask(s,p,{...plan.indoor.door,object:'shelter',kind:'rest',reason,free:false,
     nearRefuge:true,travelSeconds:seconds},rng,grade);
    Sh.book(s,p,plan.indoor,Space);
    return;
   }
  }
 }
 if(!danger&&!weatherCall&&!Object.values(n).some(Boolean)&&!p.skill&&!p.skillHold&&!p.shelterRequest&&
    p.shelter?.phase==='outside'&&!sleepTime(s,p)&&(!current||current.free&&!valid)){
  if(p.stroll?.benchWeather)return;
  if(startWeatherBench(s,p)){
   if(current)release(s,p,'replace');
   return;
  }
 }
 const canUseWindbreak=danger&&(!current||current.free)&&W.wind(s,p)>=60&&p.burden<60&&!heavyRain(s,p)&&!coldCall(s,p);
 const decorWall=canUseWindbreak&&resident&&MEADOW_WIND_OFFSETS.map(([dx,dy])=>({x:p.x+dx,y:p.y+dy})).find(q=>
  Decor.meadowWindCover(s,q)>.18&&W.wind(s,{...p,...q})<55&&Space.walkable(s,q,p.id)&&Space.segment(s,p,q,p.id));
 const wall=decorWall?{...decorWall,windbreak:'decor-wall'}:canUseWindbreak&&
  Ruins.windPocket(s,p,q=>Space.walkable(s,q,p.id)&&Space.route(s,p,q,p.id));
 const grass=!wall&&(!current||current.free)&&!Object.values(n).some(Boolean)&&!p.skill&&!p.skillHold&&!p.shelterRequest&&
  !p.shelter?.facilityId&&!sleepTime(s,p)&&!heavyRain(s,p)&&(danger||coldCall(s,p))&&grassPocket(s,p,W);
 const bamboo=!wall&&!grass&&(!current||current.free)&&!Object.values(n).some(Boolean)&&!p.skill&&!p.skillHold&&
  !p.shelterRequest&&!p.shelter?.facilityId&&!sleepTime(s,p)&&!heavyRain(s,p)&&!danger&&!coldCall(s,p)&&bambooCool(s,p);
 const pocket=wall||grass||bamboo;
 if(pocket){
  if(current)release(s,p,'replace');
  delete p.walkPlan;delete p.objectWait;
  p.stroll={...pocket,layout:s.layoutRevision,since:s.worldTick,deadline:s.worldTick+(bamboo?180:grass?15:30),linger:bamboo?45:grass?14:15};
  p.action='wander';p.target=null;return;
 }
 if(danger){
  for(const id of ['shelter','rock','crevice'])add(id,'rest','safety');
 }
 // SRS v2.36 SK-03: a friend 베이치 showed water to goes only there (no wasted walk to an empty spring)
 else if(n.water&&!deferDrink&&p.guideTo&&p.guideTo.until>s.worldTick&&(p.guideTo.kind==='puddle'?puddleDrink(s,p,current,p.guideTo.id):p.guideTo.kind==='lake'?lakeDrink(s,p,current,true):false))return;
 else if(n.water&&!deferDrink&&p.guideTo&&p.guideTo.until>s.worldTick&&['crevice','spring'].includes(p.guideTo.kind)){const id=p.guideTo.id??p.guideTo.kind;if(p.guideTo.kind==='crevice')add(id,'rootDrink','water',false,true);else{add(id,'drink','water',false,true);add(id,'edgeDrink','water',false,true);}}
 else if(wantsDrink&&puddleDrink(s,p,current,null))return;
 else if(wantsDrink&&lakeDrink(s,p,current))return;
 else if(wantsDrink&&canDrink){add('spring',p.wetRecovery||p.burden>=40||sp.water<sp.capacity*.2?'edgeDrink':'drink','water');add('spring','edgeDrink','water');if(p.B>=20&&hasMossWater&&p.Q<12)add('moss','moss','water');if(p.B>=20&&hasCreviceWater)add('crevice','rootDrink','water');}
 // SRS v2.34 생존 우선: once 수분 or 영양 is in its bad band it is fixed before resting (a low 기운 caused by hunger must not
 // keep a friend resting while it starves)
 else if(mealOption&&!mealOption.fail)options.push(mealOption);
 else if(wantsMeal){
  const meal=findLocalFood();
  if(meal)options.push(meal);
  else{
   // The meadow shortlist has already been routed. Leave room for the
   // nearest two alternatives, including piles on the other side of the creek.
   const ids=attempts?.length?litterSpots(s,'U',p,review?current.object:null,attempts):
    mealOptions||litterSpots(s,'U',p);
   for(const id of lastInfested(ids)){
    if(review&&(id===current.fromMeal||!mealStock(p,patch(s,id))))continue;
    add(id,'nutrition','nutrition',false,true);
   }
  }
 }
 // SRS v2.34 선제 행동: a friend dries off when over-wet (sun rock while it holds sun, shelter, crevice); in rain it
 // shelters before 수분 would pass its warning line within a minute (rain lovers wait until the top of the band)
 else if(!rainy(s)&&p.B>dep('vitals').band(p).hi&&!sleepTime(s,p)){for(const id of ['rock','shelter','crevice'])add(id,'rest','dry');}
 else if(sleepTime(s,p)||rainy(s)&&(stayingForRain||rainRefuge(s,p))){   /* rain: 엘레판 and the friends near it keep sheltering under its leaf */const r=sleepTime(s,p)?'sleep':'shelterRain';for(const id of (r==='sleep'?['shelter','moss','shade','crevice','rock']:['shelter','shade','crevice','rock']))add(id,id==='moss'?'moss':'rest',r);}
 // 1.2.1 (user: "날씨 추운 한겨울에도 아무도 쉼터로 들어가질 않음"): a friend that feels the cold used to wait until its 기운 ran low;
 // now on a cold day it goes to warm up first — the shelter, or the sun rock while it still holds sun
 // 1.2.1: in the rain a friend beside 엘레판 (and 엘레판 itself) waits where it is for the leaf umbrella instead of wandering off
 // on a free visit — the umbrella starts only while both stay close and free
 else if(rainy(s)&&(underLeaf(s,p)||p.species==='neolbi'&&canShield(s,p))){if(s.social?.sessions?.some(a=>a.type==='CANOPY'&&a.ids.includes(p.id))){p.nextObjectChoice=s.worldTick+5;return;}   /* 1.2.6: wait with nothing else to do (so the umbrella can open), and for 10 s at most */if(current)release(s,p,'complete');if(!(p.leafWait&&s.worldTick-p.leafWait.last<=6))p.leafWait={since:s.worldTick,last:s.worldTick};p.leafWait.last=s.worldTick;if(s.worldTick-p.leafWait.since>=10){delete p.leafWait;p.leafGiveUp=s.worldTick+120;p.nextObjectChoice=0;return choose(s,p,rng);}p.nextObjectChoice=s.worldTick+2;return;}
 else if(!n.water&&!n.nutrition&&Warm.visit(s,p))return;
 else if((sharedStairs=stairsCompanion(s,p,current,n)))options.push(sharedStairs);
 else if(coldCall(s,p)||stayingForWarmth){add('shelter','rest','warm');for(const z of patchesOf(s,'rock'))if(dep('vitals').rockSun(s,z.id)>5)add(z.id,'rest','warm',false,true);}
 else if(n.energy){
  if(resident&&Ruins.rock(s))add(Ruins.STEPS,'rest','energy');
  if(Bamboo.inside(p))for(const log of Bamboo.logs(s))
   if(log.run<=Bamboo.LOG.WET&&Space.distance(p,log)<.5)add(log.id,'rest','energy');
  for(const id of ['shelter','moss','shade','rock','crevice'])add(id,id==='moss'?'moss':'rest','energy');
 }
 else if(!n.water&&!n.nutrition&&(!valid||current.free)&&startHeatWalk(s,p))return;
 else if(n.mood){add('moss','moss','mood');for(const id of clean(litterSpots(s,'O',p)))add(id,'litterPlay','mood');add('spring','splash','mood');}
 else if(!current&&p.action==='rest'&&p.target==='shelter'){add('shelter','rest','free',true);}
 else {
  // Free visits preserve species expression without competing with actual needs.
  if(valid&&current.reason==='rainCompost'){p.nextObjectChoice=s.worldTick+5;return;}
  if(p.stroll&&!current){
   if(finishedStroll&&rain?.offer(s,p,walk))return;
   p.nextObjectChoice=s.worldTick+5;return;
  }
  if(!current&&rain?.keepReply(s,p))return;
  const welcomeChoice=!valid&&!p.stroll&&(firstPlaceOption(s,p,n)||welcomeShadeOption(s,p,n));
  if(welcomeChoice)options.push(welcomeChoice);
  else {
   if(s.firstDay?.trail?.discovery&&!current&&!p.stroll&&!Object.values(n).some(Boolean)&&strollWeather(s)&&
    !p.shelterRequest&&!p.shelter?.facilityId&&!p.skill&&!p.skillHold&&!sleepTime(s,p)&&p.firstLife?.phase!=='pending'){
    const visit=dep('recruitment').discoveryWalk(s,p);
    if(visit){p.stroll=visit;p.target=null;p.action='wander';p.nextObjectChoice=s.worldTick+5;return;}
   }
   const seat=(!current||current.free&&!valid)&&perchTarget(s,p);
   if(seat){
    if(current)release(s,p,'complete');
    delete p.objectWait;p.action='wander';p.target=null;
    p.stroll={...seat,since:s.worldTick,deadline:s.worldTick+150,linger:60};
    p.perchAfter=s.worldTick+dep('trees').PERCH_RETURN;p.nextObjectChoice=s.worldTick+5;return;
   }
   if(!current&&visible&&!P.mite&&firstSouthWalk(s,p,n))return;
   const finishedVisit=current?.free&&current.reason==='free'&&current.arrived&&
    current.object!=='shelter'&&goalsDone(s,p,current);
   const meadow=(!current||current.free&&!valid)&&!P.mite&&windMeadowTarget(s,p);
   if(meadow){
    if(current)release(s,p,'complete');
    delete p.objectWait;p.action='wander';p.target=null;
    p.stroll={...meadow,since:s.worldTick,deadline:s.worldTick+STROLL.deadline*2.5,linger:14};
    p.windMeadowAfter=s.worldTick+MEADOW_RETURN_WAIT;p.nextObjectChoice=s.worldTick+5;return;
   }
   if((!current||current.free&&!valid)&&!P.mite&&!Object.values(n).some(Boolean)&&
      !p.skill&&!p.skillHold&&!p.shelterRequest&&!p.shelter?.facilityId){
    const trip=areaOuting(s,p,rng)||friendOuting(s,p,rng);
    if(trip){
     if(current)release(s,p,'complete');
     delete p.objectWait;delete p.walkPlan;
     p.stroll=trip;p.action='wander';p.target=null;p.nextObjectChoice=s.worldTick+5;return;
    }
   }
   const roll=rng(s,'behavior'),groomUp=P.leaf?.55:.25;const doneFree=!current||current.free&&!valid;if(roll<groomUp&&doneFree){if(current)release(s,p,'complete');startGroom(s,p);return;}
   if((!current||finishedVisit)&&rain?.offer(s,p,finishedVisit?current:null))return;
   const litter=dep('litter');
   const rainCompost=!current&&!P.leaf&&!n.water&&!n.nutrition&&!n.energy&&litter.rainCompostVisits(s,p)
    .map(id=>option(s,p,id,'rest','rainCompost',true)).find(o=>!o.fail&&litter.canFinishRainCompost(s,o.travelSeconds));
   const local=resident&&doneFree&&!P.mite&&!Object.values(n).some(Boolean)&&strollWeather(s)&&s.weather.wind<40&&
     !p.skill&&!p.skillHold&&!p.shelterRequest&&!p.shelter?.facilityId;
   const stairs=!rainCompost&&local&&roll<groomUp+.24&&meadowStairs(s,p,current);
   if(rainCompost||stairs)options.push(rainCompost||stairs);
   else{
    const winterOuting=s.weather.kind==='sun'&&iceWeather(s);
    /* 1.3.141: strolling happens far more often than moving between areas, so this is where
       personality is actually felt. It only reaches down: a settled friend strolls less and stays
       longer where it stopped, while a lively one keeps the pace every friend used to keep.
       Raising it instead left the ridleys walking too much for an ant colony to settle beside one,
       and friends gathered less sunlight — the forest around them changed more than they did.
       The stroll radius stays at STROLL.reach; 1.0.1 capped it at .9 to keep path-finding cheap. */
    const settled=-Math.min(0,dep('traits').persona(p).a);
    const walkChance=(local ? .91-groomUp : winterOuting ? .65 : STROLL.chance)-.12*settled;
    const walkOff=q=>{
     if(current)release(s,p,'complete');
     delete p.objectWait;
     p.stroll={...q,since:s.worldTick,deadline:s.worldTick+STROLL.deadline*(q.far?2.5:1),
      ...(q.meadowVisit?{layout:s.layoutRevision}:{}),
      linger:q.shelf?SHELF_LINGER:q.creek?dep('creek-neighbors').SEAT_SECONDS:STROLL.linger+6*settled+Math.floor(rng(s,'behavior')*STROLL.lingerSpread)};
     if(q.archWalk){p.meadowArchAfter=s.worldTick+180;delete p.walkPlan;}
     if(dep('creek-neighbors').isSeat(q.creek))p.creekSeatAfter=s.worldTick+100;
     const boat=dep('lily-boat');
     if(!q.meadowVisit&&!q.south&&!q.shelf&&!q.creek){if(q.far)boat.offerCrossing(s,p,rng);else boat.offerLoop(s,p,rng);}
     p.action='wander';p.target=null;p.nextObjectChoice=s.worldTick+5;
    };
    /* SRS v2.40 HD-07: 분가한 친구는 집이 있는 땅에서 논다. 산책 자리가 집 밖으로 나오면 두 번까지 다시 고르고,
       들를 사물도 집 안이거나 바로 곁(0.42)의 것만 본다. 시냇가가 열리기 전의 숲에는 '사는 구역 안에서 지내는'
       규칙(1.3.92)이 없어서, 이게 없으면 산책과 들르기로 하루 다섯 번쯤 이끼숲으로 넘어가 거기 붙잡혔다(측정). */
    const homeLand=homeLandOf(p);
    if(doneFree&&!P.mite&&roll>=groomUp&&roll<groomUp+walkChance){
     let q=strollTarget(s,p,rng);
     for(let again=0;q&&homeLand&&again<2&&lifeArea(s,q)!==homeLand&&lifeArea(s,p)===homeLand;again++){
      const other=strollTarget(s,p,rng);
      if(other&&lifeArea(s,other)===homeLand)q=other;
     }
     if(q){walkOff(q);return;}
    }
    if(!current&&offerHangout?.(s,p))return;
    const play=clean(litterSpots(s,'O',p))[0],free=[['moss','moss'],...(play?[[play,'litterPlay']]:[]),['spring','splash'],['shade','rest'],['rock','rest'],['crevice','rest'],...(Math.floor(roll*1000)%2?[]:[['shelter','rest']])];if(P.mite){free.unshift(['shade','rest'],['spring','splash']);}const first=P.mite?0:Math.floor(roll*free.length)%free.length;
    for(let j=0;j<free.length;j++){const [id,k]=free[(j+first)%free.length];add(id,k,'free',true);}
    if((World.areaOpen(s,'creek')||homeLand)&&!P.mite){
     const here=homeLand??lifeArea(s,p),Space=dep('spatial');
     const nearby=z=>z&&World.areaContains(s,z)&&(lifeArea(s,z)===here||Space.distance(p,z)<.42);
     for(let i=definitions.length-1;i>=0;i--){
      const [id]=definitions[i];
      if(id==='shelter'?!s.shelters.facilities.some(nearby):!nearby(patch(s,id)))definitions.splice(i,1);
     }
     /* 1.3.198: by the creek, on the lake shore and in the south there is often nothing left on this list — the moss,
        the rock and the spring are all back in the first forest. The friend then fell through to the "nothing free"
        branch below and ambled about under "자리가 나길 기다리며 주변을 거닐고 있어요" (or "필요한 자원이 있는 자리를
        찾고 있어요") though it needed nothing and no spot was taken: a tenth of the daytime by the creek, about one
        twentieth on the lake shore. With nothing to visit nearby it walks on instead — an ordinary stroll. The same
        holds for a friend that has just finished sleeping, warming up or sitting out the rain there. */
     if(!definitions.length&&!options.length&&!valid){
      const q=strollTarget(s,p,rng);
      if(q){walkOff(q);return;}
      if(current)release(s,p,'complete');
      delete p.objectWait;p.action='wander';p.target=null;p.nextObjectChoice=s.worldTick+5;return;
     }
    }
   }
  }
 }
 for(const d of definitions){const o=option(s,p,...d);options.push(o);if(d[3]&&!o.fail)break;}
 // 1.3.186: a shallow spring (under a fifth full: every winter, when friends live on its packed snow) sends everyone to
 // the dry rim, and the rim holds one friend. One drinker, one friend still walking there from across the forest, or one
 // asleep on that spot kept up to seven thirsty friends ambling ("샘터 자리가 나길 기다리며") beside a spring heaped with
 // snow. The rim still comes first; when it is taken, a friend uses the ordinary waterside spots, as it does when the
 // spring is full. A friend keeping its roots dry (wet recovery, root burden) stays with the rim only.
 if(wantsDrink&&!p.wetRecovery&&!(p.burden>=40))for(const o of [...options]){
  if(o.kind!=='edgeDrink'||o.fail!=='capacity'||kindOf(o.object)!=='spring'||options.some(x=>x.object===o.object&&x.kind==='drink'))continue;
  const shore=option(s,p,o.object,'drink','water');
  options.push(shore.fail?shore:{...shore,shallow:true});
 }
 // 1.3.186: with the rim and the waterside both taken, or the spring eaten bare (measured: bare for half of a cold winter
 // once fifteen friends share it), a thirsty friend goes to the nearest thing with deep snow on it and eats there.
 if(wantsDrink&&definitions[0]?.[2]==='water'&&options.every(o=>o.fail)){
  const far=z=>dep('spatial').distance(p,z);
  for(const z of snowSpots.sort((a,b)=>far(a)-far(b)||a.id.localeCompare(b.id)).slice(0,GROUND_SNOW.nearest)){
   const o=option(s,p,z.id,'snow','water');options.push(o);if(!o.fail)break;
  }
 }
 if(resident&&definitions[0]?.[2]==='water'&&options.every(o=>o.fail)){
  const meal=findLocalFood();
  if(meal)options.push(meal);
 }
 p.objectDebug=options.map(o=>({object:o.object,kind:o.kind,...(o.score!=null?{score:o.score}:{}),reason:o.fail||'eligible'}));
 const stocked=o=>o?.kind==='nutrition'&&mealStock(p,patch(s,o.object));
 const candidates=options.filter(o=>!o.fail);
 if(!definitions[0]?.[3])candidates.sort((a,b)=>Number(stocked(b))-Number(stocked(a))||b.score-a.score||a.object.localeCompare(b.object));
 let next=candidates[0];
 if(valid&&!spent&&!emergencyChange&&next&&current.reason===next.reason&&!switchToLocalMeal&&!(lookForMeal&&stocked(next))&&
   (s.worldTick-current.since<3||next.score<(current.score??-1e3)+15))next=null;
 // If terrain covers the preferred door, finish the detour to the reserved one
 // before choosing another leisure spot. Needs and safety still take priority.
 if(valid&&current.free&&next?.free&&!emergencyChange&&current.object==='shelter'&&
    p.shelter?.facilityId&&['moving','entering'].includes(p.shelter.phase)){
  const room=Sh.facility(s,p.shelter.facilityId),first=room&&Sh.seat(s,room,p);
  if(first&&first.x!==p.shelter.x&&!dep('spatial').walkable(s,Sh.entry(room,first),p.id))next=null;
 }
 if(!next&&valid&&!emergencyChange){p.nextObjectChoice=s.worldTick+5;return;}
 if(next){if(current?.object===next.object&&current.kind===next.kind&&valid){current.score=next.score;if(current.reason!==next.reason){current.reason=next.reason;current.free=next.free;current.grade=grade;}   /* 0.8.5: already at the same spot for another reason (a free visit to the shelter when the heavy rain starts) keeps the spot but takes the new reason */p.nextObjectChoice=s.worldTick+5;return;}
  // Do not turn around for the same unproductive source while walking away.
  if(lookForMeal&&next.kind==='nutrition')next.fromMeal=current.object;
  startObjectTask(s,p,next,rng,grade);
 }else {
  delete p.stroll;const debug=p.objectDebug;release(s,p,'replace');p.objectDebug=debug;p.objectWait={reason:options[0]?.fail||'no_resource',object:definitions[0]?.[0]||null,since:current?.since??s.worldTick};p.action='wander';p.target=null;p.actionSeconds=5;p.nextObjectChoice=s.worldTick+5;
  // 0.9.5 (user: "케릭터들 웰케 정적으로 멈춰만 있냐"): instead of standing still until a spot frees up, a friend with
  // nowhere to sleep sleeps where it stands, and one waiting for a spot (spring busy or empty, shelter full) ambles nearby.
  {const why=definitions[0]?.[2];if(danger&&s.weather.wind>=60&&!p.burden&&!p.wetRecovery){p.braceHere=true;p.objectWait.reason='brace_here';p.action='rest';p.nextObjectChoice=s.worldTick+10;}else if((why==='sleep'||why==='shelterRain')&&!danger){p.sleepHere=true;p.objectWait.reason='sleep_here';p.action='rest';p.nextObjectChoice=s.worldTick+20;}
   else if(!danger){const q=ambleSpot(s,p,rng,p.objectWait.reason==='blocked_path');if(q){p.stroll={x:q.x,y:q.y,since:s.worldTick,deadline:s.worldTick+30,linger:4+Math.floor(rng(s,'behavior')*5),amble:true};p.objectWait.ambled=true;}}}

 }
}
const MEADOW_MEAL_REST=3;
const meadowMealRest=(s,p)=>s.objects.meadowMeals&&Object.values(s.objects.meadowMeals)
 .find(m=>m.restAt!==undefined&&m.seats.some(q=>q.id===p.id));
function mealAtSeat(s,p,q,held){
 return p&&p.active&&!p.mounted&&p.id!==held&&!(p.settleUntil>=s.worldTick)&&!p.skill&&!p.skillHold&&
  !p.shelter?.facilityId&&dep('spatial').distance(p,q)<=.002;
}
function canRestAfterMeal(s,p){
 return !p.objectTask&&!p.shelterRequest&&p.B>=dep('vitals').band(p).warnLo&&p.nutrition>=20&&
  !s.environment.storm&&!heavyRain(s,p)&&!shelterNeed(s,p);
}
function pruneMeadowMeals(s,held){
 for(const [id,m] of Object.entries(s.objects.meadowMeals??{})){
  if(!inMeadow(s,m)||m.layout!==s.layoutRevision||m.seats.some(q=>{
   const p=s.individuals.find(p=>p.id===q.id);
   return !mealAtSeat(s,p,q,held)||(m.restAt===undefined?p.objectTask?.serial!==q.serial||!at(s,p):!canRestAfterMeal(s,p));
  }))delete s.objects.meadowMeals[id];
 }
}
function shareMeadowMealRequests(s,requests,held){
 let diners;
 for(const request of requests){
  const p=request.diner,pile=request.source,t=p?.objectTask;
  if(!p||t?.object!==pile.id||request.amount<=eps||!mealAtSeat(s,p,t,held))continue;
  diners??=new Map();
  if(!diners.has(pile.id))diners.set(pile.id,[]);
  diners.get(pile.id).push(request);
 }
 if(!diners)return;
 for(const [id,group] of diners){
  if(group.length!==2)continue;
  const [left,right]=group,other=left.diner,p=right.diner,pile=right.source;
  // An older save may still have three reservations at a pile. Let those finish normally.
  if(s.individuals.some(q=>q!==p&&q!==other&&q.active&&q.objectTask?.object===id)||
     (other.x-pile.x)*(p.x-pile.x)>=0||Math.abs(p.x-other.x)<.075)continue;
  const meals=s.objects.meadowMeals??={};
  let meal=meals[id];
  if(!meal||meal.restAt!==undefined||meal.seats.some(q=>!group.some(({diner})=>diner.id===q.id&&diner.objectTask.serial===q.serial))){
   meal=meals[id]={
    x:pile.x,y:pile.y,layout:s.layoutRevision,began:s.worldTick,fed:0,next:0,
    seats:[other,p].sort((a,b)=>a.objectTask.fedSince-b.objectTask.fedSince||a.id.localeCompare(b.id))
     .map(p=>({id:p.id,serial:p.objectTask.serial,x:p.x,y:p.y}))
   };
  }
  const turn=meal.seats[meal.next].id;
  for(const request of group){
   const motion=request.diner.motion;
   motion.meadowMeal={x:meal.x,y:meal.y,at:s.worldTick};
   motion.kind='rest';motion.quietSeat=true;
   if(request.diner.id!==turn)request.amount=0;
  }
 }
}
function finishMeadowMeals(s,event){
 const meals=s.objects.meadowMeals;
 if(!meals)return;
 for(const [id,m] of Object.entries(meals)){
  const pair=m.seats.map(q=>s.individuals.find(p=>p.id===q.id));
  if(m.restAt!==undefined){
   if(pair.some(p=>!p?.motion?.meadowMeal?.resting)){delete meals[id];continue;}
   for(const [i,p] of pair.entries())p.motion.quietLook={id:pair[1-i].id,kind:'meadow-meal',tick:m.restAt+1};
   m.restTicks=(m.restTicks??0)+1;
   if(m.restTicks<MEADOW_MEAL_REST)continue;
   delete meals[id];
   if(awardAffinity(s,...pair,{firstActivity:'meadow-meal'}))event?.(s,'friendship',
    `${dep('recruitment').josa(pair[0].name,'과','와')} ${dep('recruitment').josa(pair[1].name,'이','가')} 바람들판에서 양분을 나눠 먹고 함께 쉬었어요.`,
    {activity:'meadow-meal',individual:pair[0].id,companion:pair[1].id,viewPoint:{x:m.x,y:m.y}});
   continue;
  }
  if(pair.some(p=>!p?.motion?.meadowMeal||p.objectTask?.object!==id)){delete meals[id];continue;}
  if(pair[m.next].motion.nutrition>0){m.fed|=1<<m.next;m.next=1-m.next;}
  if((Gobi.pile(s,id)?.U??0)>eps){
   if(pair.every(p=>!p.objectTask.complete))continue;
   if(pair.some(p=>!p.objectTask.complete)){delete meals[id];continue;}
  }
  if(m.fed!==3){delete meals[id];continue;}
  m.restAt=s.worldTick;
  for(const p of pair)release(s,p);
 }
 if(!Object.keys(meals).length)delete s.objects.meadowMeals;
}
function prepare(s,held,rng,offerHangout,rain,visible=true){
 if(s.world.southWalk?.until<=s.worldTick)delete s.world.southWalk;
 pruneMeadowMeals(s,held);
 for(const p of [...s.individuals].sort((a,b)=>urgency(s,a)-urgency(s,b)||(a.objectWait?.since??s.worldTick)-(b.objectWait?.since??s.worldTick)||a.id.localeCompare(b.id))){
  if(!p.active||p.mounted||held===p.id){if(p.stroll?.firstSouth){delete p.stroll;delete p.walkPlan;}delete p.heatSince;release(s,p,'interrupt');continue;}
  trackHeat(s,p);
  if(meadowMealRest(s,p))continue;
  if(dep('friendship').busy(s,p.id)||s.world?.lake?.swim?.ids.includes(p.id)||p.id===s.world?.lake?.boat?.rider||s.social.sessions.some(a=>a.ids.includes(p.id)))continue;
  choose(s,p,rng,offerHangout,rain,visible);
 }
 trackShelfMeeting(s);
}
function at(s,p){const t=p.objectTask;if(!t)return false;if(t.object==='shelter')return dep('shelter').inside(s,p);return dep('spatial').distance(p,t)<.001&&fits(s,p,t.object,p,t.kind)&&effectsValid(s,p,t);}
// Small steps around an obstruction can cancel each other out. Sample
// displacement over several ticks so a real detour has time to make progress.
function litterWalkStalled(s,p,t,Space){
 const last=t.litterProgress;
 if(last&&s.worldTick-last.at<LITTER_PROGRESS_SECONDS)return false;
 t.litterProgress={x:p.x,y:p.y,at:s.worldTick};
 return !!last&&Space.distance(p,last)<LITTER_PROGRESS_DISTANCE;
}
function move(s,p){
 const t=p.objectTask;if(!t)return null;const Space=dep('spatial');if(t.object==='shelter')return null;
 const stairs=t.object===Ruins.STEPS&&t.stairLeg!=null&&Ruins.active(s,Ruins.STEPS);
 const leg=stairs&&[Ruins.stairApproach(stairs),...Ruins.stairTreads(stairs)][t.stairLeg];
 const m=Space.travel(s,p,leg||t);
 if(leg&&m.arrived){
  t.stairLeg++;if(t.stairLeg>=3)delete t.stairLeg;
  delete p.walkPlan;return {...m,arrived:false};
 }
 if(p.canopyClosing)return m;
 const litter=kindOf(t.object)==='litter';
 const pacing=litter&&!m.arrived&&litterWalkStalled(s,p,t,Space);
 if(m.arrived&&t.litterProgress)delete t.litterProgress;
 if(m.distance>0)t.stalled=0;else if(!m.arrived)t.stalled=(t.stalled||0)+1;
 if(!m.arrived&&(pacing||t.stalled>=3||s.worldTick>t.deadline)){
  t.replans=(t.replans||0)+1;t.stalled=0;t.deadline=s.worldTick+15;
  if(t.replans===1&&litter){
   // Try another side and discard the cached detour even if the same spot wins.
   t.litterProgress={x:p.x,y:p.y,at:s.worldTick};
   delete p.walkPlan;
   const spot=option(s,p,t.object,t.kind,t.reason,t.free,true);
   if(!spot.fail&&(spot.x!==t.x||spot.y!==t.y)){
    t.x=spot.x;t.y=spot.y;t.deadline=s.worldTick+Math.ceil(spot.travelSeconds)+10;
   }
  }
  if(t.replans>1){
   if(litter){
    const recent=(p.litterRouteRetry||[]).filter(r=>r.until>s.worldTick&&r.object!==t.object);
    p.litterRouteRetry=[...recent,{object:t.object,until:s.worldTick+LITTER_PATH_RETRY}].slice(-3);
    delete p.walkPlan;
   }
   release(s,p,'blocked');p.objectWait={reason:'blocked_path',object:t.object,since:t.since};p.nextObjectChoice=s.worldTick+5;
  }
 }
 // 0.6.37: a friend that reaches its spot while the spot has become unusable (the crevice turned wet or windy, the spring
 // ran dry, ...) used to count as arrived, so the stuck timeout above never fired and it stood there for good, still
 // "heading to" the object. After 5 s it now lets the task go and waits with the real reason, then chooses again.
 if(m.arrived&&p.objectTask===t&&!at(s,p)){t.unfit=(t.unfit||0)+1;if(t.unfit>=5){const z=patch(s,t.object);const why=!effectsValid(s,p,t)?(z&&kindOf(t.object)==='spring'&&!springDrinkSource(z,springSip(p))?'empty_water':'unsafe_weather'):'shape';release(s,p,'blocked');p.objectWait={reason:why,object:t.object,since:t.since};p.nextObjectChoice=s.worldTick+5;}}
 else if(t.unfit)t.unfit=0;
 return m;
}
function grant(requests){
 const groups=new Map();for(const r of requests)if(r.amount>0){const key=r.sourceId;const g=groups.get(key)||[];g.push(r);groups.set(key,g);}
 for(const group of groups.values()){
  const available=Math.max(0,group[0].source[group[0].key]),total=group.reduce((v,r)=>v+r.amount,0),factor=Math.min(1,available/total);let used=0;
  for(const r of group){const n=Math.min(r.amount*factor,Math.max(0,available-used));used+=n;r.apply(n);}
  group[0].source[group[0].key]=Math.max(0,available-used);
 }
}
function requestNutrition(s,p,requests,source,key,id,amount,done,{fromGobi=false}={}){
 requests.push({sourceId:id+':'+key,source,key,amount:Math.max(0,amount),diner:Gobi.isPile(id)?p:null,apply:n=>{
  p.nutrition+=n;p.motion.nutrition=n;
  if(Gobi.isPile(id)){
   if(n>0){source.lastEatenAt=s.worldTick;Gobi.noticeMeal(s,source);}
  }else if(!fromGobi&&!isShoot(id)&&!isLog(id))s.objects.ledger.absorbed+=n;
  done(n);
 }});
}
function receive(s,p,requests){
 const t=p.objectTask;if(!t||!at(s,p))return false;
 const z=patch(s,t.object),type=kindOf(t.object);t.arrived=true;p.objectArrived=true;
 if(t.object===Ruins.STEPS&&t.kind==='rest')t.stairSeatedAt??=s.worldTick;
 if(t.reason==='welcomeShade'&&p.welcomeShade===t.object){
  delete p.welcomeShade;
  delete p.welcomeShadeRetry;
 }
 const add=(source,key,amount,apply)=>requests.push({sourceId:(source===s.spring?'spring':source.id)+':'+key,source,key,amount:Math.max(0,amount),apply});
 const recover=(key,rate,max)=>{if(p[key]<max)p[key]=Math.min(max,p[key]+rate/60);};
 if(t.kind==='moss'){recover('energy',rates.moss,REST_ENERGY_LIMIT);p.motion.kind='moss';}
 else if(t.kind==='rest'){
  // An exhausted Superbum can spend a whole wet night in the crevice
  // when the shelter is full. Fold the nest frond for protected rest while
  // drying. Keep the normal water loss and the existing recovery threshold.
  const folded=type==='crevice'&&t.reason==='safety'&&p.species==='superbum'&&p.wetRecovery&&p.energy<40;
  const rate=folded?rates.shelter:t.object==='shelter'?shelterRestRate(s):rates[type]||1;
  recover('energy',rate,REST_ENERGY_LIMIT);
  p.motion.kind='rest';
 }
 else if(t.kind==='drink'||t.kind==='edgeDrink'){
  const {targetWater}=SPRING_USE;
  const finishDrink=()=>{t.complete=true;p.drinkCycle=false;(p.objectNeeds??=needs(p)).water=false;p.justDrank=true;};
  // root water can lift 수분 past the target between ticks: finish the drink then too
  if(p.B>=targetWater-eps)finishDrink();
  else{
   // Let meltwater collect when it is too shallow for a sip. Packed snow is a separate source.
   const amount=springSip(p),source=springDrinkSource(z,amount);
   add(z,source,amount,n=>{
    p.B+=n;p.motion.water=n;p.motion.kind=n>0?'drink':'idle';
    if(n>0&&source==='snowWater')p.motion.springSnow=true;
    if(p.B>=targetWater-eps)finishDrink();
   });
  }
 }else if(t.kind==='snow'){
  // Eaten where it lies, at the pace of a drink, and booked as snow that came in (see GROUND_SNOW).
  const {targetWater}=SPRING_USE;
  const finish=()=>{t.complete=true;p.drinkCycle=false;(p.objectNeeds??=needs(p)).water=false;p.justDrank=true;};
  const n=p.B>=targetWater-eps||!snowLies(z)?0:springSip(p);
  if(n>eps){s.ledger.snow+=n;p.B+=n;p.motion.water=n;p.motion.kind='drink';p.motion.springSnow=true;p.motion.snowAt=t.object;}
  if(p.B>=targetWater-eps)finish();
 }else if(t.kind==='splash'){
  t.splashAt??=s.worldTick;
  recover('mood',2,80);p.energy=clamp(p.energy-1/60);p.motion.kind='splash';
  const {splashRate,targetWater}=SPRING_USE;
  add(z,'water',Math.min(splashRate/60,targetWater-p.B),n=>{p.B+=n;p.motion.water=n;if(n>0&&p.B>=targetWater-eps){p.objectNeeds??=needs(p);p.objectNeeds.water=false;if(!t.hydrationComplete){t.hydrationComplete=true;p.justDrank=true;}}});
 }
 else if(t.kind==='litterPlay'){
  if(!p.carriedLeaf&&z.O>=.5){z.O-=.5;p.carriedLeaf={amount:.5,pile:t.object,key:'leaf:'+p.id+':'+t.serial};p.objectContact={id:p.carriedLeaf.key+':pick',cue:'pickup',tick:s.worldTick};}
  if(p.carriedLeaf){recover('mood',3,80);p.energy=clamp(p.energy-1/60);p.motion.kind='litter';if(t.object!=='litter')z.playBoostUntil=s.worldTick+120;else s.objects.playBoostUntil=s.worldTick+120;}
 }else if(t.kind==='nutrition'){
  t.fedSince??=s.worldTick;
  if(t.mealAt==null){
   // The engine deducted this tick's upkeep immediately before receive().
   t.mealAt=s.worldTick;
   t.mealBase=p.nutrition+dep('vitals').NUTRITION_USE;
  }
  requestNutrition(s,p,requests,z,'U',z.id,Math.min(feedingRate(p),50-p.nutrition),()=>{
   if(p.nutrition>=50-eps){t.complete=true;(p.objectNeeds??=needs(p)).nutrition=false;}
  });
  p.motion.kind='groom';
 }else if(t.kind==='rootDrink')p.motion.kind='drink';
 // ELL-SPC-03: Ellisii (legacy key 'bonbon') no longer stores spring water in V; water sharing (A04) is retired. Existing V is preserved.
 if(t.free||t.kind==='splash'){t.remaining--;if(t.remaining<=0)t.complete=true;}
 const meta=s.objects.upgrades[kindOf(t.object)];if(meta&&meta.lastUsedTick!==s.worldTick){meta.useSeconds++;meta.stageUseSeconds++;meta.lastUsedTick=s.worldTick;}
 return ['moss','rest'].includes(t.kind);
}
function rootRequests(s,p,requests){
 const z=groundAt(s,p),t=p.objectTask;if(!z||p.mounted||p.motion.distance>0||p.motion.kind==='held'||dep('shelter').inside(s,p))return;
 // SRS v2.34: moss is like sphagnum, it holds water and gives it slowly to a friend resting on it (+3/min up to 55, never
 // into over-wet); a friend weak to water prefers it to the spring
 let amount=0,body=false;if(kindOf(z.id)==='moss'){if(t?.object===z.id&&at(s,p)&&z.S>0&&p.B<55){amount=Math.min(3/60,55-p.B);body=true;}else if(z.S>=z.cap*.2&&p.B<45&&p.Q<12)amount=Math.min(.5/60,12-p.Q);}
 else if(t?.kind==='rootDrink'&&at(s,p))amount=Math.min(1/60,20-p.Q);
 else if(moist(z)>=60)amount=Math.min(4/60,20-p.Q);
 if(amount>0){const key=t?.kind==='rootDrink'?'W':z.W>0?'W':'S';requests.push({sourceId:z.id+':'+key,source:z,key,amount,apply:n=>{if(body){p.B+=n;p.motion.water=n;if(t?.reason==='water'&&p.B>=50-eps){t.complete=true;(p.objectNeeds??=needs(p)).water=false;if(s.environment)s.environment.tutorialDone=true;}}else p.Q+=n;}});}
}
function upgradeStatus(s,id){const m=s.objects.upgrades[id];if(!m)return null;return {...m,capacity:capacity(s,id),nextCapacity:capacities[id][m.level],requiredSeconds:m.level===1?180:360,ready:m.level<3&&m.unlocked>m.level};}
function progress(s){
 for(const id of ['spring','litter','moss']){const m=s.objects.upgrades[id],z=patch(s,id);let pressure=false;
  if(id==='spring')pressure=springs(s).every(z=>z.water<=z.capacity*.1)&&s.individuals.some(p=>p.active&&p.B<35);
  if(id==='litter')pressure=dep('litter').floor(s)>=dep('litter').cap(s)*.9&&s.objects.arrivedToday<s.objects.dayQuota;
  if(id==='moss')pressure=s.individuals.some(p=>kindOf(p.objectWait?.object)==='moss'&&p.objectWait.reason==='capacity');
  m.pressureSeconds=pressure?Math.min(10,m.pressureSeconds+1):0;if(m.pressureSeconds>=10)m.pressureEvidence=true;
  if(m.level<3&&m.stageUseSeconds>=(m.level===1?180:360)&&m.pressureEvidence)m.unlocked=Math.max(m.unlocked,m.level+1);
 }
}
function planUpgrade(s,id){
 const meta=upgradeStatus(s,id);if(!meta?.ready)throw Error('실제로 이용하고 공간·잔량 부족을 겪으면 확장할 수 있어요.');
 if(s.individuals.some(p=>p.active&&kindOf(p.objectTask?.object)===id))throw Error('친구들이 이용을 마친 뒤 넓힐 수 있어요.');
 const next=JSON.parse(JSON.stringify(s));next.objects.upgrades[id].level++;init(next);
 const Space=dep('spatial'),wb=World.walk(next);
 const all=[...next.patches.filter(z=>z.id!=='shelter'),...springs(next)];
 for(const z of patchesOf(next,id)){
  const key=objectId(z),r=region(next,key);
  if(r.x-r.rx<wb.x0||r.x+r.rx>wb.x1||r.y-r.ry<wb.y0||r.y+r.ry>wb.y1)throw Error('넓어질 공간을 숲 안에 확보해 주세요.');
  if(all.some(other=>other!==z&&Math.hypot((other.x-r.x)/(r.rx+.055),(other.y-r.y)/(r.ry+.035))<1))
   throw Error('주변 오브젝트를 옮겨 넓어질 공간을 비워주세요.');
  if(next.individuals.some(p=>p.active&&fits(next,p,key,p,'rest')))throw Error('친구가 있는 자리를 비워주세요.');
 }
 for(const f of next.shelters.facilities)for(const z of springs(next)){
  const Sh=dep('shelter'),door=Sh.entry(f),id=objectId(z);
  if(!Space.route(next,door,Space.socket(next,id)))throw Error('샘터와 쉼터를 잇는 길을 비워주세요.');
 }
 return next;
}
function upgrade(s,id){planUpgrade(s,id);const m=s.objects.upgrades[id];m.level++;m.stageUseSeconds=0;m.pressureSeconds=0;m.pressureEvidence=false;init(s);s.layoutRevision++;}
function reason(s,p){const friend=dep('friendship').pose(s,p);if(friend)return friend.text;
 if(p.motion?.tick===s.worldTick&&p.motion.sky){
  if(p.motion.sky.kind==='rainbow')return '호수 위 무지개를 바라보고 있어요';
  if(p.motion.sky.kind==='meteor')return '물에 비친 별똥별을 눈으로 따라가요';
  if(p.motion.sky.kind==='mist')return '물안개를 헤치며 조심조심 걸어요';
 }
 if(p.motion?.tick===s.worldTick&&p.motion.quietLook?.kind==='bamboo-wait')return '대숲 공터에서 친구를 기다리고 있어요';
 if(p.motion?.bambooCompany&&bambooCompanyScene(s)?.walk)return '친구와 대숲 공터를 나란히 걷고 있어요';
 const crossing=p.motion?.tick===s.worldTick&&p.motion.crossingCompany;
 if(crossing)return crossing.waiting?'징검다리 곁에서 친구를 기다리고 있어요':'친구와 차례로 징검다리를 건너고 있어요';
 if(p.motion?.tick===s.worldTick&&p.motion.gobiWatch)return '더피들이 노는 모습을 보고 있어요';
 const sharedMeal=p.motion?.tick===s.worldTick&&p.motion.meadowMeal;
 if(sharedMeal)return sharedMeal.resting?'양분을 나눠 먹고 친구와 쉬고 있어요':
  p.motion.nutrition>0?'친구와 양분을 번갈아 먹고 있어요':'친구 곁에서 차례를 기다리고 있어요';
 if(p.motion?.tick===s.worldTick&&p.motion.rainCompost)return '비에 젖은 거름에서 뿌리로 영양을 흡수하고 있어요';
 const rainSip=p.motion?.tick===s.worldTick?p.motion.rainSip:null;
 if(rainSip)return rainSip==='walk'?'가까운 빗물 웅덩이로 가고 있어요':'웅덩이에서 빗물을 조금 마시고 있어요';
 const t=p.objectTask,w=p.objectWait;
 if(Decor.typeOf(p.stroll?.puddle)===Decor.BASIN&&!t)
  return p.stroll.arrivedAt==null?'빗물 돌확으로 물을 마시러 가고 있어요':'빗물 돌확에서 물을 마시고 있어요';
 if(Bamboo.isSpring(p.stroll?.puddle)&&!t)
  return p.stroll.arrivedAt==null?'대나무 물받이로 물을 마시러 가고 있어요':'대나무 물받이에서 물을 마시고 있어요';
 if(t?.reason==='stairsTogether'&&stairHost(s,t.stairCompanion))
  return t.arrived?'고성 계단에서 친구와 몸을 녹이고 있어요':'친구 곁에서 쉬려고 고성 계단을 올라가고 있어요';
 if(p.stroll?.shade==='bamboo'&&!t){
  const spot=Bamboo.restSpot(s),clearing=spot&&p.stroll.x===spot.x&&p.stroll.y===spot.y;
  return p.stroll.arrivedAt==null?(clearing?'대숲 공터의 그늘로 가고 있어요':'대숲 초입의 그늘로 가고 있어요'):
   (clearing?'대숲 공터의 반그늘에서 더위를 식히고 있어요':'대숲 초입의 그늘에서 더위를 식히고 있어요');
 }
 if(p.stroll?.windbreak&&!t){
  if(p.stroll.windbreak==='silvergrass')return p.stroll.arrivedAt==null?'억새 사이로 바람을 피해 가고 있어요':'억새 속에서 바람을 피하고 있어요';
  return p.stroll.arrivedAt==null?'돌담 뒤로 바람을 피해 가고 있어요':'고성 잔해 뒤에서 바람을 피하고 있어요';
 }
 if(t?.object===Ruins.STEPS)return !p.objectArrived?'고성 계단을 올라가고 있어요':dep('vitals').isCold(s)&&dep('vitals').rockSun(s,Ruins.STEPS)>0?'따뜻한 돌계단 위에서 몸을 녹이고 있어요':'고성 계단 위에서 볕을 쬐고 있어요';
 if(p.stroll?.perch&&!t){
  const trees=dep('trees'),type=trees.kind(p.stroll.perch),name=trees.TYPES[type].name;
  const spot=type==='cherry'?' 낮은 가지':' 줄기';
  return p.stroll.arrivedAt==null?name+'의 수태 자리로 가고 있어요':name+spot+'에서 쉬고 있어요';
 }
 if(p.stroll?.shelf&&!t){
  if(!shelfPose(s,p))return p.stroll.invitedBy?'친구가 권한 돌 선반 자리로 가고 있어요':
   p.stroll.rememberedShelf?'친구와 쉬었던 돌 선반으로 가고 있어요':'돌 선반으로 걸어가고 있어요';
  const nearby=shelfVisitors(s,visitShelfId(p)).filter(q=>q!==p);
  if(nearby.some(q=>shelfPose(s,q)))return '친구와 나란히 앉아 쉬고 있어요';
  if(nearby.some(q=>q.stroll.invitedBy===p.id))return '친구에게 옆자리를 권했어요';
  return shelfGreeting(s,p)?'근처에 있는 친구를 바라봐요':'돌 선반에 앉아 쉬고 있어요';
 }
 if(p.motion?.tick===s.worldTick&&p.motion.quietLook?.kind==='lee')return '억새 뒤에 친구와 나란히 앉아 있어요';
 if(p.stroll?.stormClearing&&!t)return p.stroll.arrivedAt==null?'쓰러진 줄기를 피해 대숲 빈터로 가고 있어요':'그늘 대숲 빈터에 앉아 쉬어요';
 if(p.stroll?.regional&&!t){
  const bench=Bamboo.benchDesign(p.stroll.bambooBench);
  const refuge=p.stroll.benchRefuge;
  if(refuge&&bench){
   const purpose=refuge==='safety'?'바람을 피하러':refuge==='shelterRain'?'비를 피하러':'쉬러';
   return p.stroll.arrivedAt==null?purpose+' '+bench.name+' 쪽으로 가요':
    bench.name+(refuge==='safety'?'에서 바람을 피하고 있어요':refuge==='shelterRain'?'에서 비를 피하고 있어요':'에 앉아 기운을 회복하고 있어요');
  }
  if(p.stroll.benchWeather==='rain'&&Bamboo.lightRain(s))return p.stroll.arrivedAt==null?
   '비를 피하러 대잎 처마로 가요':'대잎 처마에서 비를 피하고 있어요';
  if(p.stroll.benchWeather==='heat')return p.stroll.arrivedAt==null?
   '시원한 바위 곁 평상으로 가요':'바위 곁 평상 그늘에서 더위를 식히고 있어요';
  const via=p.stroll.bambooVia;
  if(via?.kind==='basin')return via.until>s.worldTick?'대나무 물받이 곁에 잠깐 멈췄어요':
   '대나무 물받이 곁을 지나 '+bench.name+' 쪽으로 가요';
  if(via?.kind==='clearing')return via.until>s.worldTick?'대숲 공터를 잠깐 둘러봐요':
   '대숲 공터를 지나 '+bench.name+' 쪽으로 가요';
  if(bench)return bench.name+(p.stroll.arrivedAt==null?' 쪽으로 쉬러 가요':'에 앉아 쉬어요');
  const visit=REGIONAL_VISITS[p.stroll.regional];
  return p.stroll.arrivedAt==null?visit.going:visit.there;
 }
 if(p.stroll?.species&&!t){
  const own=visitRows(p.stroll.species).find(r=>r.area===p.stroll.areaVisit)||SPECIES_VISITS[p.stroll.species];
  if(own)return p.stroll.arrivedAt==null?own.going:own.there;
 }
 if((p.stroll?.creekBankExit||p.motion?.tick===s.worldTick&&p.motion.creekBankExit)&&!t)return '시냇가에서 마른 둑으로 올라가고 있어요';
 if(p.stroll?.creek&&!t){
  const C=dep('creek-neighbors'),id=p.stroll.creek,name=C.caption(id);
  if(p.stroll.arrivedAt==null)return name+' 곁으로 산책 가고 있어요';
  if(C.isSeat(id))return '물가 앉음돌에 앉아서 시냇물을 보고 있어요';
  if(C.kind(id)===C.BALSAM)return '꽃핀 물봉선을 가까이에서 살펴봐요';
  return id===C.FALL?'작은 폭포 곁에서 물소리를 들으며 쉬어요':name+' 곁에서 시냇물을 바라봐요';
 }
 if(MeadowPuddles.isId(p.stroll?.puddle)&&!t)return '가까운 빗물 웅덩이로 가고 있어요';
 if(isLog(p.stroll?.puddle)&&!t)return '쓰러진 대나무에 고인 물로 가고 있어요';
 if(Bamboo.isSpring(p.stroll?.puddle)&&!t)return '대숲 물자리로 가고 있어요';
 if(p.stroll?.lake&&!t)return p.stroll.arrivedAt==null?'목이 말라 호수 물가로 가고 있어요':'호수 물가에서 물을 마시고 있어요';
 if(p.stroll?.windMeadow&&!t){
  const r=p.stroll;
  return r.windMeadow>3?'바람 들판에서 돌아오고 있어요':r.arrivedAt==null?'바람 들판으로 산책 가고 있어요':'바람 들판 산책길에서 쉬고 있어요';
 }
 if(p.stroll?.decorSeat&&!t){
  const walk=p.stroll,name=Decor.spec(walk.decorSeat)?.name??'쉼 자리';
  return walk.arrivedAt==null?name+' 쪽으로 가고 있어요':walk.decorReason==='sleep'?name+'에서 자고 있어요':
   walk.decorReason==='safety'?name+'에서 바람을 피하고 있어요':walk.decorReason==='shelterRain'?name+'에서 비를 피하고 있어요':name+'에서 쉬고 있어요';
 }
 if(p.stroll?.meadowVisit&&!t){
  const r=p.stroll,place=r.meadowVisit==='arch'?'고성 아치':r.meadowVisit==='wall'?'돌담':'억새숲 길';
  if(r.archWalk)return '마사토길을 따라 돌문을 지나고 있어요';
  if(r.arrivedAt==null)return place+' 쪽으로 산책하고 있어요';
  const pose=strollPose(s,p)?.pose;
  return pose==='sit'?place+' 곁에 앉아 잠시 쉬어요':pose==='sniff'?'길가 풀 냄새를 맡고 있어요':place+' 주변을 둘러보고 있어요';
 }
 if(p.stroll?.learnedFrom&&!t){
  const q=s.individuals.find(f=>f.id===p.stroll.learnedFrom);
  if(q){
   if(p.stroll.arrivedAt==null)return q.name+' 생각이 나서 익숙한 곳으로 걸어가요';
   const verb={look:'주변을 둘러봐요',sniff:'풀 향을 맡아요',sit:'앉아 쉬어요'}[strollPose(s,p)?.pose];
   if(verb)return q.name+'처럼 '+verb;
  }
 }
 if(p.stroll?.walkMate&&!t&&p.motion?.tick===s.worldTick&&p.motion.walkMate===p.stroll.walkMate){
  const q=s.individuals.find(f=>f.id===p.stroll.walkMate);
  if(q)return dep('recruitment').josa(q.name,'과','와')+' 나란히 걸어요';
 }
 if(p.stroll?.areaVisit&&!t){
  const area=LIFE_AREAS[p.stroll.areaVisit].label;
  return p.stroll.arrivedAt==null?area+' 쪽으로 걸어가고 있어요':area+'에서 잠깐 쉬어 가요';
 }
 if(p.stroll?.heat&&!t){
  if(p.stroll.heat==='breeze')return p.stroll.arrivedAt==null?'바람이 잘 드는 곳으로 가고 있어요':'시원한 바람을 쐬고 있어요';
  const shore=p.stroll.heat==='shore';
  return p.stroll.arrivedAt==null?(shore?'더위를 식히러 호숫가로 가고 있어요':'더위를 식히러 그늘로 가고 있어요'):
   (shore?'호숫가에 앉아 더위를 식히고 있어요':'그늘에 앉아 더위를 식히고 있어요');
 }
 // 거닐기와 거닐기 사이 1틱 동안 '빈 자리를 찾고 있어요'가 끼어 문구가 깜빡였다. 거니는 기다림이면 같은 문구를 유지한다.
 if((p.stroll?.amble||!p.stroll&&w?.ambled)&&!t)return w?.reason==='empty_water'?'샘터에 물이 모이길 기다리며 주변을 거닐고 있어요':w?.object==='spring'?'샘터 자리가 나길 기다리며 주변을 거닐고 있어요':'자리가 나길 기다리며 주변을 거닐고 있어요';
 if(p.stroll&&!t){if(p.stroll.board)return '물가에 떠 있는 연잎으로 걸어가고 있어요';if(p.stroll.ice)return p.stroll.arrivedAt!=null?'얼음 위에서 쉬고 있어요':p.stroll.gliding?'얼음 위에서 스케이트를 타고 있어요':'언 호수로 산책 가고 있어요';if(p.stroll.south){
 const north=World.regionAt(s,p.stroll)==='north';
 if(p.stroll.firstSouth&&p.stroll.arrivedAt==null)return '호숫가를 돌아 새로 발견한 남쪽 숲으로 가고 있어요';
 if(strollPose(s,p)?.meadow)return '남쪽 빈터에 앉아 잠깐 쉬고 있어요';
 if(north&&strollPose(s,p)?.pose==='sniff')return '북쪽 숲길에서 고사리 냄새를 맡고 있어요';
 return p.stroll.arrivedAt==null?(north?'북쪽 숲길로 산책 가고 있어요':'남쪽 숲으로 산책 가고 있어요'):(north?'북쪽 숲길을 둘러보고 있어요':'남쪽 숲을 둘러보고 있어요');
 }if(strollPlace(s,p)==='shore'){
  const bank=p.x<World.LAKE.cx?'서쪽':'동쪽';
  return p.stroll.cool?'호수 '+bank+' 물가에서 더위를 식히고 있어요':'호수 '+bank+' 물가에서 물결을 바라보고 있어요';
 }if(p.stroll.friendVisit){
  const q=s.individuals.find(f=>f.id===p.stroll.friendVisit),name=q?.name||'친구',J=dep('recruitment').josa;
  if(p.stroll.arrivedAt==null)return p.stroll.friendClose?J(name,'이','가')+' 보고 싶어 찾아가요':J(name,'을','를')+' 보러 가고 있어요';
  return name+(p.stroll.friendClose?' 곁에 나란히 앉았어요':' 곁에 앉아 있어요');
 }if(p.stroll.cool)return p.stroll.arrivedAt==null?'더위를 식히러 물가로 가고 있어요':'물가에서 더위를 식히고 있어요';if(p.stroll.view)return p.stroll.arrivedAt==null?'호수 물가로 산책 가고 있어요':'물가에서 호수를 구경하고 있어요';if(p.stroll.arrivedAt==null)return '숲 가장자리로 산책 가고 있어요';if(p.stroll.scent)return '동쪽에서 물 냄새를 맡고 있어요';return ({look:'숲 가장자리를 두리번거리고 있어요',sniff:'고개를 숙여 풀 냄새를 맡고 있어요',sit:'숲 가장자리에 잠깐 앉아 쉬고 있어요'})[strollPose(s,p)?.pose]||'숲 가장자리를 천천히 둘러보고 있어요';}
 if(w)return ({empty_water:'비가 와서 물이 모이길 기다려요',no_play_leaves:'낙엽이 더 모이길 기다려요',no_nutrients:'낙엽이 천천히 거름이 되고 있어요',capacity:'편히 머물 빈 자리를 찾고 있어요',shape:'몸에 맞는 자리를 찾고 있어요',blocked_path:'오브젝트로 갈 수 있는 길을 찾고 있어요',sleep_here:'쉴 자리가 없어 그 자리에서 잠들었어요',brace_here:'바람이 세서 그 자리에 몸을 낮추고 있어요',unsafe_weather:'안전하게 머물 곳을 찾고 있어요'})[w.reason]||'필요한 자원이 있는 자리를 찾고 있어요';
 if(!t)return null;
 if(t.object==='shelter')return dep('shelter').label(s,p);
 // The grant can drain the pile to zero after a successful feeding tick.
 const nutritionLabel=isShoot(t.object)?'죽순을 갉아 먹고 있어요':isLog(t.object)?'삭은 대나무에서 영양을 얻고 있어요':Gobi.isPile(t.object)?'더피가 남긴 양분 더미를 먹고 있어요':silverPile(s,t.object)?'억새 잎이 남긴 거름에서 양분을 얻고 있어요':'분해된 낙엽에서 영양을 얻고 있어요';
 if(t.kind==='nutrition'&&p.motion?.tick===s.worldTick&&p.motion.nutrition>0)return nutritionLabel;
 if(!at(s,p)){
  const motion=p.motion?.tick===s.worldTick?p.motion:null;
  if(motion?.kind==='held')return '친구를 옮기는 중이에요';
  if(motion?.kind==='land')return '새로운 자리를 살펴보고 있어요';
  if(p.canopyClosing)return '걸음을 떼기 전에 큰 잎을 접고 있어요';
  if(t.unfit)return '이곳에서 머물 자리를 살펴보고 있어요';
  const place=nameOf(t.object,s);
  if(motion?.distance>0)return t.reason==='welcomeShade'?'처음 살핀 잎 그늘로 돌아가고 있어요':toward(place)+' 가고 있어요';
  if(t.stalled||t.replans)return place+'까지 갈 길을 찾고 있어요';
  return toward(place)+' 갈 준비를 하고 있어요';
 }
 if(t.reason==='welcomeShade')return '처음 살핀 잎 그늘에서 쉬고 있어요';
 if(t.reason==='rainCompost')return '비에 젖은 거름 곁에서 쉬고 있어요';
 if(t.kind==='snow')return nameOf(t.object)+'에 쌓인 눈으로 수분을 보충하고 있어요';
 if(kindOf(t.object)==='moss')return (patch(s,t.object)?.S||0)<=eps?'이끼는 말랐지만 포근하게 쉬고 있어요':'포근한 이끼에서 놀며 천천히 쉬고 있어요';
 if(t.kind==='splash')return p.motion?.water>0?'샘터에서 물장구를 치며 물도 마시고 있어요':'샘터에서 살짝 물장구를 치고 있어요';
 return ({nutrition:'먹을 자리를 살펴보고 있어요',litterPlay:'낙엽을 가지고 놀고 있어요',splash:'샘터에서 물장구를 치며 물도 마시고 있어요',drink:'물가에서 천천히 물을 마시고 있어요',edgeDrink:'마른 가장자리에서 물을 마시고 있어요',rootDrink:'바위틈에 남은 물기를 느끼고 있어요'})[t.kind]||nameOf(t.object)+'에서 쉬고 있어요';
}
function validate(s){
 const st=s.objects,f=(v,max=1e15)=>Number.isFinite(v)&&v>=0&&v<=max;
 const seasons=s.world?.regionalSeasons;
 if(seasons!==undefined&&(!seasons||typeof seasons!=='object'||Array.isArray(seasons)||
  Object.entries(seasons).some(([key,row])=>!['thaw','heads'].includes(key)||!row||
   !Number.isSafeInteger(row.year)||row.year<1||typeof row.visited!=='boolean')))
  throw Error('시냇가와 억새숲의 계절 기록을 확인해 주세요.');
 const copies=st?.springCopies;
 if(copies!==undefined&&(!Array.isArray(copies)||copies.length>2||new Set(copies.map(z=>z?.id)).size!==copies.length||
  copies.some(z=>!z||!['spring-2','spring-3'].includes(z.id))))throw Error('샘터 추가 기록을 확인해 주세요.');
 if(springs(s).some(z=>z.capacity!==capacity(s,'spring')||!f(z.water,z.capacity+eps)||!f(z.snowWater,z.capacity+eps))||
  [...patchesOf(s,'moss'),...((st?.stored||[]).filter(z=>kindOf(z.id)==='moss'))].some(z=>z.cap!==capacity(s,'moss')))throw Error('오브젝트 용량 기록을 확인해 주세요.');
 if(!st||st.version!==1||!Number.isSafeInteger(st.nextSession)||st.nextSession<1||!Number.isInteger(st.dayIndex)||!f(st.dayIndex)||!f(st.arrivedToday,st.dayQuota+eps)||!daily.includes(st.dayQuota)||!f(st.playBoostUntil)||!f(st.decomposedTotal))throw Error('오브젝트 순환 기록을 확인해 주세요.');
 for(const [id,m]of Object.entries(st.upgrades)){if(!capacities[id]||![1,2,3].includes(m.level)||![1,2,3].includes(m.unlocked)||m.unlocked<m.level||!f(m.useSeconds)||!f(m.stageUseSeconds)||!f(m.pressureSeconds,10)||typeof m.pressureEvidence!=='boolean')throw Error('확장 기록을 확인해 주세요.');}
 if(Object.keys(st.upgrades).length!==3||!f(st.ledger.leafInput)||!f(st.ledger.absorbed)||!f(s.spring.water,s.spring.capacity+eps)||!f(s.spring.snowWater,s.spring.capacity+eps))throw Error('자원 원장을 확인해 주세요.');
 if(st.litter)dep('litter').validate(s);if(st.creatures)(typeof module==='object'?require('./creatures.js'):globalThis.ForestCreatures).validate(s);else{const total=storedLeaf(s);if(total>litterCap(s)+(st.overflow||0)+1e-6)throw Error('낙엽 저장량이 용량을 초과했어요.');}
 for(const p of s.individuals){const w=p.walkPlan;if(w!==undefined&&!(w&&Number.isFinite(w.tx)&&Number.isFinite(w.ty)&&Number.isFinite(w.at)&&typeof w.legacy==='boolean'&&Array.isArray(w.pts)&&w.pts.length<=64&&(w.pts.length||Number.isFinite(w.fx)&&Number.isFinite(w.fy))&&w.pts.every(q=>q&&Number.isFinite(q.x)&&Number.isFinite(q.y))))throw Error('친구 길 기록을 확인해 주세요.');}
 if(st.meadowMeals!==undefined){
  const meals=st.meadowMeals,people=new Set(s.individuals.map(p=>p.id)),seated=new Set();
  const tick=n=>Number.isSafeInteger(n)&&n>=0&&n<=s.worldTick;
  if(!meals||typeof meals!=='object'||Array.isArray(meals)||Object.keys(meals).length>6)throw Error('바람들판 식사 기록을 확인해 주세요.');
  for(const [id,m] of Object.entries(meals)){
   if(!Gobi.isPile(id)||!m||!Number.isFinite(m.x)||!Number.isFinite(m.y)||!tick(m.began)||
      !Number.isSafeInteger(m.layout)||m.layout<0||m.layout>s.layoutRevision||!Number.isInteger(m.fed)||m.fed<0||m.fed>3||
      m.next!==0&&m.next!==1||
      m.restAt!==undefined&&(!tick(m.restAt)||m.restAt<m.began||m.fed!==3)||
      m.restTicks!==undefined&&(!Number.isInteger(m.restTicks)||m.restTicks<1||m.restTicks>=MEADOW_MEAL_REST||m.restAt===undefined)||
      !Array.isArray(m.seats)||m.seats.length!==2)
    throw Error('바람들판 식사 기록을 확인해 주세요.');
   for(const q of m.seats){
    if(!q||!people.has(q.id)||seated.has(q.id)||!Number.isFinite(q.x)||!Number.isFinite(q.y)||
       !Number.isSafeInteger(q.serial)||q.serial<1||q.serial>=st.nextSession)throw Error('바람들판 식사 자리 기록을 확인해 주세요.');
    seated.add(q.id);
   }
  }
 }
 if(st.friendships!==undefined){
  const records=st.friendships,people=new Set(s.individuals.map(p=>p.id));
  if(!records||typeof records!=='object'||Array.isArray(records))throw Error('친밀도 기록을 확인해 주세요.');
  for(const [key,v] of Object.entries(records)){
   if(!v||!Array.isArray(v.ids)||v.ids.length!==2||v.ids[0]>=v.ids[1]||v.ids.some(id=>!people.has(id))||
    key!==JSON.stringify(v.ids)||!Number.isInteger(v.points)||v.points<(v.sporeHost?0:1)||v.points>AFFINITY.close||
    (v.sporeHost!==undefined&&!v.ids.includes(v.sporeHost))||
    (v.firstHelp!==undefined&&(!v.firstHelp||!Object.hasOwn(FIRST_HELP_MIN,v.firstHelp.kind)||!v.ids.includes(v.firstHelp.by)))||
    (v.sharedWalk!==undefined&&(!World.inside(s,v.sharedWalk,World.HISTORY_BOUNDS)||![1,2].includes(v.sharedWalk.count)||
     !Number.isSafeInteger(v.sharedWalk.tick)||!f(v.sharedWalk.tick,s.worldTick)))||
    (v.walkSpot!==undefined&&(!World.inside(s,v.walkSpot,World.HISTORY_BOUNDS)||
     !Number.isSafeInteger(v.walkSpot.first)||v.walkSpot.first<0||!Number.isSafeInteger(v.walkSpot.last)||
     v.walkSpot.last<v.walkSpot.first||v.walkSpot.last>Math.floor(s.worldTick/dep('environment').DAY_SECONDS)))||
    (v.firstMetAt!==undefined&&(!Number.isSafeInteger(v.firstMetAt)||v.firstMetAt<0||v.firstMetAt>v.last))||
    (v.total!==undefined&&(!Number.isSafeInteger(v.total)||v.total<v.points||v.total<1))||
    (v.firstActivity!==undefined&&(!FIRST_ACTIVITIES.has(v.firstActivity)||v.firstHelp!==undefined))||
    (v.creekWatchDay!==undefined&&(!Number.isSafeInteger(v.creekWatchDay)||v.creekWatchDay<0||v.creekWatchDay>Math.floor(s.worldTick/dep('environment').DAY_SECONDS)))||
    !Number.isInteger(v.today)||v.today<1||v.today>AFFINITY.daily||(!v.sporeHost&&v.today>v.points)||
    !Number.isSafeInteger(v.last)||v.last<0||v.last>s.worldTick||
    v.day!==Math.floor(v.last/dep('environment').DAY_SECONDS))throw Error('친밀도 기록을 확인해 주세요.');
   if(v.shelfRests!==undefined&&(!v.shelfRests||typeof v.shelfRests!=='object'||Array.isArray(v.shelfRests)||
    Object.entries(v.shelfRests).some(([id,rest])=>!World.SHELF_IDS.includes(id)||!rest||
     !Number.isSafeInteger(rest.count)||rest.count<1||rest.count>SHELF_MEMORY_LIMIT||
     !Number.isSafeInteger(rest.last)||rest.last<0||rest.last>s.worldTick)))
    throw Error('함께 쉬었던 돌 선반 기록을 확인해 주세요.');
  }
 }
 const shelfSlots=new Set();
 for(const p of s.individuals){
  const shade=p.welcomeShade,retry=p.welcomeShadeRetry;
  if(shade!==undefined&&(p.species!=='neolbi'||kindOf(shade)!=='shade')||
    retry!==undefined&&(!shade||!retry||!Number.isSafeInteger(retry.layout)||retry.layout<0||retry.layout>s.layoutRevision||
     !Number.isSafeInteger(retry.after)||retry.after<0||![1,2,3].includes(retry.attempts)))
   throw Error('처음 살핀 잎 그늘 기록을 확인해 주세요.');
  const retries=p.litterRouteRetry;
  if(retries!==undefined&&(!Array.isArray(retries)||retries.length>3||
   retries.some(r=>!r||kindOf(r.object)!=='litter'||!f(r.until))))throw Error('낙엽 자리 경로 대기 기록을 확인해 주세요.');
  const slot=p.stroll?.shelf;
  if(slot!=null){
   const id=visitShelfId(p),shelf=World.stoneShelf(s,id),key=id+':'+slot;
   const q=shelf&&World.shelfSeat(shelf,slot);
   if(![1,2].includes(slot)||!q||p.stroll.x!==q.x||p.stroll.y!==q.y||shelfSlots.has(key))throw Error('돌 선반 자리 기록을 확인해 주세요.');
   shelfSlots.add(key);
  }
  if(p.shelfAfter!=null&&!f(p.shelfAfter))throw Error('돌 선반 대기 기록을 확인해 주세요.');
  const task=p.objectTask,stairCompanion=task?.stairCompanion;
  if(task?.reason==='stairsTogether'&&(!stairCompanion||task.object!==Ruins.STEPS||task.kind!=='rest'||!task.free||
     typeof stairCompanion.id!=='string'||stairCompanion.id===p.id||!Number.isSafeInteger(stairCompanion.serial)||stairCompanion.serial<1)||
     task?.stairSeatedAt!==undefined&&(task.object!==Ruins.STEPS||!task.arrived||!Number.isSafeInteger(task.stairSeatedAt)||
      task.stairSeatedAt<task.since||task.stairSeatedAt>s.worldTick))
   throw Error('고성 계단에서 함께 쉬는 기록을 확인해 주세요.');
  const stroll=p.stroll,regular=p.meadowShelter;
  const walks=p.recentWalks;
  const companion=id=>id!==p.id&&typeof id==='string'&&s.individuals.some(q=>q.id===id);
  const socialWalk=r=>!(r.walkMate!==undefined&&r.learnedFrom!==undefined)&&
   (r.walkMate===undefined||companion(r.walkMate))&&(r.learnedFrom===undefined||companion(r.learnedFrom));
  if(stroll&&(!socialWalk(stroll)||(stroll.walkMate!==undefined||stroll.learnedFrom!==undefined)&&stroll.ordinaryDistance===undefined||
     stroll.together!==undefined&&(!stroll.walkMate||![1,2].includes(stroll.together)))||
    stroll?.ordinaryDistance!==undefined&&!f(stroll.ordinaryDistance)||
    walks!==undefined&&(!Array.isArray(walks)||walks.length>dep('traits').WALK_LIMIT||
    walks.some(row=>!row||!socialWalk(row)||row.walkMate!==undefined&&(!row.stop||!World.inside(s,row.stop,World.HISTORY_BOUNDS))||
     typeof row.phase!=='string'||!Object.hasOwn(dep('traits').WALK_PHASES,row.phase)||
     !f(row.distance)||row.distance<=0||!Number.isInteger(row.stay)||!f(row.stay,60)||row.stay<=0)))
   throw Error('산책 습관 기록을 확인해 주세요.');
  const leisure=stroll?.decorReason==='leisure';
  if(stroll?.decorSeat!==undefined&&(!Decor.spec(stroll.decorSeat)||
    !(leisure?meadowStoneSeat(Decor.typeOf(stroll.decorSeat)):REFUGE_REASONS.has(stroll.decorReason))||
    ![0,1].includes(stroll.decorSlot)||!Number.isSafeInteger(stroll.layout)||stroll.layout<0||stroll.layout>s.layoutRevision||
    stroll.layout===s.layoutRevision&&!decorSeatOf(s,stroll)))throw Error('억새숲 쉼 자리 기록을 확인해 주세요.');
  const bamboo=p.bambooRegular;
  if(bamboo!==undefined&&(!bamboo||typeof bamboo!=='object'||Array.isArray(bamboo)||
   Object.entries(bamboo).some(([id,entry])=>!Bamboo.isBench(id)||!World.inside(s,entry,World.travelBounds(s))||
    !Number.isSafeInteger(entry.visits)||entry.visits<1||entry.visits>MAX_BENCH_VISITS||
    !Number.isSafeInteger(entry.at)||entry.at<0||entry.at>s.worldTick))||
    stroll?.benchNoted!==undefined&&(stroll.benchNoted!==true||stroll.regional!=='bamboo-bench'||stroll.arrivedAt==null))
   throw Error('단골 쉼터 기록을 확인해 주세요.');
  const resume=stroll?.benchResume,via=stroll?.bambooVia;
  if(task?.nearRefuge!==undefined&&(task.nearRefuge!==true||task.object!=='shelter'||task.kind!=='rest')||
    stroll?.benchRefuge!==undefined&&(!REFUGE_REASONS.has(stroll.benchRefuge)||!Bamboo.isBench(stroll.bambooBench)||
     stroll.regional!=='bamboo-bench'||stroll.bambooVia||stroll.benchResume||stroll.benchHost)||
    stroll?.benchWeather!==undefined&&((stroll.benchWeather==='rain'?Bamboo.EAVES:
    stroll.benchWeather==='heat'?Bamboo.ROCK_BENCH:null)!==stroll.bambooBench||stroll.regional!=='bamboo-bench')||
    stroll?.benchHost!==undefined&&(!stroll.benchWeather||stroll.benchHost===p.id||!s.individuals.some(q=>q.id===stroll.benchHost))||
    resume!==undefined&&(!stroll.benchHost||!World.inside(s,resume,World.travelBounds(s))||
     !Number.isFinite(resume.seconds)||resume.seconds<1||resume.seconds>60||!Number.isFinite(resume.linger)||resume.linger<0)||
    via!==undefined&&(!stroll.bambooBench||stroll.benchWeather||stroll.arrivedAt!=null||!via||
     !['basin','clearing'].includes(via.kind)||!Bamboo.inside(via)||!World.inside(s,via,World.travelBounds(s))||
     via.until!==undefined&&(!Number.isSafeInteger(via.until)||via.until<stroll.since||via.until>s.worldTick+3)))
   throw Error('쉼터 산책 기록을 확인해 주세요.');
  if(regular!==undefined&&(!regular||!World.inside(s,regular,World.travelBounds(s))||
    !Number.isSafeInteger(regular.visits)||regular.visits<1||regular.visits>999)||
   stroll?.regional!==undefined&&(!Object.hasOwn(REGIONAL_VISITS,stroll.regional)||
    stroll.regional!=='bamboo-bench'&&REGIONAL_VISITS[stroll.regional].area!==stroll.areaVisit||
    stroll.regional==='heads'&&![-1,1].includes(stroll.regionalFace)||
    stroll.regional==='bamboo-bench'&&(!Bamboo.isBench(stroll.bambooBench)||![0,1].includes(stroll.bambooSeat)||
     stroll.regionalFace!==undefined&&![-1,1].includes(stroll.regionalFace))||
    stroll.regional==='storm-bamboo'&&(!Bamboo.isLog(stroll.stormLog)||
     (stroll.stormClearing===undefined?![-1,1].includes(stroll.regionalFace):stroll.stormClearing!==true))))
   throw Error('친구의 시냇가와 억새숲 방문 기록을 확인해 주세요.');
  if(p.areaWalkAfter!==undefined&&(!Number.isSafeInteger(p.areaWalkAfter)||p.areaWalkAfter<0)||
   p.areaMemories!==undefined&&(!p.areaMemories||typeof p.areaMemories!=='object'||Array.isArray(p.areaMemories)||
    Object.entries(p.areaMemories).some(([id,tick])=>!Object.hasOwn(LIFE_AREAS,id)||!Number.isSafeInteger(tick)||tick<0||tick>s.worldTick))||
   stroll?.areaVisit!==undefined&&(typeof stroll.areaVisit!=='string'||!Object.hasOwn(LIFE_AREAS,stroll.areaVisit)||
    !World.inside(s,stroll,World.travelBounds(s))||
    !Number.isSafeInteger(stroll.layout)||stroll.layout<0||stroll.layout>s.layoutRevision))
   throw Error('친구가 머문 구역의 기록을 확인해 주세요.');
  if(p.homeArea!==undefined&&!Object.hasOwn(LIFE_AREAS,p.homeArea)||
   p.lineageAdapt!==undefined&&(!Number.isInteger(p.lineageAdapt)||p.lineageAdapt<0||p.lineageAdapt>ADAPT_MAX)||
   p.areaDay!==undefined&&(!p.areaDay||typeof p.areaDay!=='object'||Array.isArray(p.areaDay)||
    !Number.isSafeInteger(p.areaDay.day)||p.areaDay.day<0||
    !p.areaDay.at||typeof p.areaDay.at!=='object'||Array.isArray(p.areaDay.at)||
    Object.entries(p.areaDay.at).some(([id,n])=>!Object.hasOwn(LIFE_AREAS,id)||!Number.isSafeInteger(n)||n<1)))
   throw Error('친구가 자리 잡은 땅의 기록을 확인해 주세요.');
  if(p.seasonLean!==undefined&&(!p.seasonLean||typeof p.seasonLean!=='object'||Array.isArray(p.seasonLean)||
    ['v','norm'].some(k=>!Number.isFinite(p.seasonLean[k])||Math.abs(p.seasonLean[k])>SEASON_LEAN.max)||
    Object.keys(p.seasonLean).some(k=>!['v','norm','wish','since','to','from','dir','back','at','blocked'].includes(k))||
    (p.seasonLean.to===undefined)!==(p.seasonLean.from===undefined)||
    p.seasonLean.to!==undefined&&(!Object.hasOwn(LIFE_AREAS,p.seasonLean.to)||!Object.hasOwn(LIFE_AREAS,p.seasonLean.from)||
     !Number.isSafeInteger(p.seasonLean.at))||
    p.seasonLean.back!==undefined&&(p.seasonLean.back!==true||p.seasonLean.to===undefined)||
    p.seasonLean.dir!==undefined&&(!['north','south'].includes(p.seasonLean.dir)||p.seasonLean.to===undefined||p.seasonLean.back!==undefined)||
    p.seasonLean.to!==undefined&&p.seasonLean.back===undefined&&p.seasonLean.dir===undefined||
    p.seasonLean.at!==undefined&&(!Number.isSafeInteger(p.seasonLean.at)||p.seasonLean.at<0)||
    p.seasonLean.blocked!==undefined&&(!SEASON_BLOCKS.includes(p.seasonLean.blocked)||p.seasonLean.to!==undefined)||
    (p.seasonLean.wish===undefined)!==(p.seasonLean.since===undefined)||
    p.seasonLean.wish!==undefined&&(!['north','south'].includes(p.seasonLean.wish)||
     !Number.isSafeInteger(p.seasonLean.since)||p.seasonLean.since<0)))
   throw Error('친구가 철을 나는 기록을 확인해 주세요.');
  if(p.lastMeadowVisit!==undefined&&!['arch','wall','trail'].includes(p.lastMeadowVisit))
   throw Error('억새숲 방문 기록을 확인해 주세요.');
  if(stroll?.meadowVisit!==undefined&&(!['arch','wall','trail'].includes(stroll.meadowVisit)||
   !Number.isSafeInteger(stroll.layout)||stroll.layout<0||stroll.layout>s.layoutRevision))
   throw Error('억새숲 산책 기록을 확인해 주세요.');
  const archWalk=stroll?.archWalk;
  if(p.meadowArchAfter!==undefined&&(!Number.isSafeInteger(p.meadowArchAfter)||p.meadowArchAfter<0)||
   archWalk!==undefined&&(!archWalk||stroll.meadowVisit!=='arch'||stroll.arrivedAt!=null||
    typeof archWalk.rest!=='boolean'||!Array.isArray(archWalk.via)||archWalk.via.length>2*ARCH_TRACE_LIMIT+2||
    archWalk.via.some(q=>!q||!Number.isFinite(q.x)||!Number.isFinite(q.y)||!World.inside(s,q,World.MEADOW_BAND))))
   throw Error('돌문 산책 기록을 확인해 주세요.');
  if(p.creekSeatAfter!==undefined&&(!Number.isSafeInteger(p.creekSeatAfter)||p.creekSeatAfter<0)||
   stroll?.creekBankExit!==undefined&&(stroll.creekBankExit!==true||stroll.creek!==undefined||stroll.arrivedAt!=null||
    !World.creekRegionPoint(s,stroll)||!Number.isSafeInteger(stroll.layout)||stroll.layout<0||stroll.layout>s.layoutRevision))
   throw Error('시냇가 물가 앉음돌 이동 기록을 확인해 주세요.');
  if(stroll?.grassStop!==undefined&&(!stroll.windMeadow||!Number.isSafeInteger(stroll.grassStop?.layout)||
     !World.inside(s,stroll.grassStop,World.MEADOW_BAND)))throw Error('억새 쉼 자리를 확인해 주세요.');
  if(p.windMeadowAfter!==undefined&&(!Number.isSafeInteger(p.windMeadowAfter)||p.windMeadowAfter<0)||
   stroll?.windMeadow!==undefined&&(!World.southScrollOpen(s)||![1,2,3,4,5].includes(stroll.windMeadow)||
    stroll.x!==World.WIND_MEADOW.rest.x||stroll.y!==World.WIND_MEADOW.rest.y||
    stroll.arrivedAt!=null&&stroll.windMeadow!==3))
   throw Error('바람 들판 산책 기록을 확인해 주세요.');
  if(stroll?.firstSouth!==undefined&&(stroll.firstSouth!==true||!stroll.south||
   !World.inside(s,stroll,World.REGIONS.south)||!Number.isSafeInteger(stroll.layout)||
   stroll.layout<0||stroll.layout>s.layoutRevision)||
   stroll?.shore!==undefined&&(!stroll.firstSouth||stroll.arrivedAt!=null||!World.inside(s,stroll.shore)||
    World.inWater(s,stroll.shore)))throw Error('남쪽 숲 첫 산책 기록을 확인해 주세요.');
  // 1.3.141: a friend's own outing names its own species and an area that is open.
  if(stroll?.species!==undefined&&(stroll.species!==p.species||!visitRows(stroll.species).length||
   !visitRows(stroll.species).some(r=>World.areaOpen(s,r.area))))throw Error('친구별 나들이 기록을 확인해 주세요.');
  if(p.speciesVisitDay!==undefined&&typeof p.speciesVisitDay!=='string')throw Error('친구별 나들이 기록을 확인해 주세요.');
  if(p.speciesVisitTry!==undefined&&!Number.isFinite(p.speciesVisitTry))throw Error('친구별 나들이 기록을 확인해 주세요.');
  if(stroll?.species!==undefined&&typeof stroll.speciesDay!=='string')throw Error('친구별 나들이 기록을 확인해 주세요.');
  if(stroll?.friendVisit!==undefined&&(typeof stroll.friendVisit!=='string'||typeof stroll.friendDay!=='string'||
   stroll.friendVisit===p.id))throw Error('친구를 보러 간 기록을 확인해 주세요.');
  if(p.friendVisitDay!==undefined&&typeof p.friendVisitDay!=='string')throw Error('친구를 보러 간 기록을 확인해 주세요.');
  if(p.friendVisitTry!==undefined&&!Number.isFinite(p.friendVisitTry))throw Error('친구를 보러 간 기록을 확인해 주세요.');
  if(stroll?.rememberedShelf!==undefined&&(stroll.rememberedShelf!==true||slot==null))
   throw Error('돌 선반에 다시 가는 기록을 확인해 주세요.');
  if(stroll?.invitedOnce!==undefined&&(stroll.invitedOnce!==true||slot==null||stroll.arrivedAt==null)||
   stroll?.invitedBy!==undefined&&(typeof stroll.invitedBy!=='string'||!/^[-A-Za-z0-9_]{1,100}$/.test(stroll.invitedBy)||
    stroll.invitedBy===p.id||slot==null||stroll.arrivedAt!=null))throw Error('돌 선반 빈자리 초대 기록을 확인해 주세요.');
  if(p.heatSince!==undefined&&(!Number.isSafeInteger(p.heatSince)||p.heatSince<0||p.heatSince>s.worldTick)||
   p.heatAfter!==undefined&&(!Number.isSafeInteger(p.heatAfter)||p.heatAfter<0)||
   stroll?.heat!==undefined&&(!['shade','shore','breeze'].includes(stroll.heat)||!Number.isSafeInteger(stroll.layout)||stroll.layout<0||
    stroll.layout>s.layoutRevision||!Number.isSafeInteger(stroll.linger)||stroll.linger<1||
    !Number.isSafeInteger(stroll.since)||!Number.isSafeInteger(stroll.deadline)||stroll.deadline<=stroll.since))
   throw Error('더위를 식히는 산책 기록을 확인해 주세요.');
 }
 for(const p of s.individuals){const r=p.stroll;if(r&&(!Number.isFinite(r.x)||!Number.isFinite(r.y)||!f(r.since)||!f(r.deadline)||!f(r.linger,60)||r.arrivedAt!=null&&!f(r.arrivedAt)||r.stalled!=null&&!f(r.stalled,1e6)||r.lake!=null&&r.lake!=='drink'||r.amble!=null&&r.amble!==true||r.cool!=null&&r.cool!==true||r.view!=null&&r.view!==true||r.south!=null&&(r.south!==true||!World.southOpen(s))||r.creek!=null&&(!World.southOpen(s)||!dep('creek-neighbors').caption(r.creek)||!f(r.layout))))throw Error('산책 기록을 확인해 주세요.');}
 for(const p of s.individuals){
  const at=p.objectTask?.splashAt;
  if(at!==undefined&&(p.objectTask.kind!=='splash'||!Number.isSafeInteger(at)||at<0||at>s.worldTick))
   throw Error('물장구 기록을 확인해 주세요.');
 }
 for(const p of s.individuals){const t=p.objectTask;if(t&&(!nameOf(t.object)||(Gobi.isPile(t.object)||isShoot(t.object))&&t.kind!=='nutrition'||isLog(t.object)&&!['nutrition','rest'].includes(t.kind)||(isPile(t.object)||isCopy(t.object))&&!patch(s,t.object)||!['moss','rest','drink','edgeDrink','rootDrink','snow','splash','litterPlay','nutrition'].includes(t.kind)||t.kind==='snow'&&!GROUND_SNOW.kinds.includes(kindOf(t.object))||!Number.isFinite(t.x)||!Number.isFinite(t.y)||!Number.isInteger(t.serial)||t.serial<1||t.serial>=st.nextSession||!f(t.since)||!Number.isFinite(t.remaining)||t.fedSince!=null&&(!f(t.fedSince)||t.fedSince<t.since)))throw Error('오브젝트 이용 기록을 확인해 주세요.');if(p.carriedLeaf&&(!f(p.carriedLeaf.amount,.5)||p.carriedLeaf.pile!=='litter'&&!patch(s,p.carriedLeaf.pile)||typeof p.carriedLeaf.key!=='string'))throw Error('운반 중인 낙엽을 확인해 주세요.');}
}
return {COPY_KINDS,objectId,kindOf,isCopy,patchesOf,springs,nextCopyId,litterInit:s=>{if(s.objects&&s.shelters){{const k=OLD_DAILY.indexOf(s.objects.dayQuota);if(k>=0)s.objects.dayQuota=BASE_DAILY[k];}dep('litter').init(s);(typeof module==='object'?require('./creatures.js'):globalThis.ForestCreatures).init(s);}return s;},litterRates,litterSpots,isPile,nameOf,relayout,init,migrate,resources,springWater,storedLeaf,patch,level,capacity,litterCap,scale,rates,REST_ENERGY_LIMIT,SPRING_USE,GROUND_SNOW,snowLies,toward,shelterRestRate,region,fits,groundAt,windAt,dry,spaceCapacity,used,option,prepare,choose,at,move,stroll,strollPlace,strollPose,strollTarget,creekSeatRetreat,shelfTarget,shelfPose,shelfDeparture,shelfVisitors,shelfWalkPairs,finishShelfVisit,trackRoofMeeting,roofPairs,roofScene,SHELTER_SHARED,inviteToShelf,shelfArrivals,shelfGreeting,shelterNeed,shelterRest,copyForTick,AFFINITY,pairKey,affinity,affinityTotal,closestFriend,crossingActive,crossingFrame,crossingMotion,bambooCompanyFrame,bambooCompanyMotion,bambooCompanyScene,finishBambooCompany,stairPair,friendRelationships,awardAffinity,awardFirstHelp,learnedDance,coldCall,STROLL,SHORE_WALK,receive,meadowMealRest,shareMeadowMealRequests,finishMeadowMeals,feedingRate,requestNutrition,rootRequests,grant,needs,release,invalidate,progress,planUpgrade,upgrade,upgradeStatus,reason,validate,lifeArea,areaConditions,LIFE_AREAS,openAreas,leafScale,family,familyArea,sporeArea,sporeRoom,independence,AREA_SEATS_MAX,FOREST_SEATS_MAX,ADAPT_MAX,homeStep,seasonStep,seasonRangeStep,seasonTarget,seasonBlocked,homeLandOf,SEASON_RANGE,SEASON_BLOCKS,seasonThreshold,seasonLeanOf,thermalCost,SEASON_LEAN,settleHome,adaptLevel,regionalSeasonStep,regionalArrival,regionalLabel,regionalFavorite,regionalMeadowSafe,meadowWindbreak,rainRefuge,SPECIES_VISITS,NEAR_VISITS,visitRows,speciesOuting,FRIEND_VISIT,friendOuting};
});
