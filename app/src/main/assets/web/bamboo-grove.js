/* 이끼의 숲 북쪽 대숲. 배치는 결정적이며, 한살이 기록은 줄기의 고정 번호를 쓴다. */
(function(root,factory){
 const dependency=(name,global)=>typeof module==='object'?require('./'+name+'.js'):root[global];
 const api=factory(dependency('world','ForestWorld'),
  dependency('bamboo-placement','ForestBambooPlacement'));
 if(typeof module==='object')module.exports=api;else root.ForestBambooGrove=api;
})(globalThis,function(World,Place){
'use strict';
const Env=()=>typeof module==='object'?require('./environment.js'):globalThis.ForestEnvironment;
const Decay=()=>typeof module==='object'?require('./bamboo-decay.js'):globalThis.ForestBambooDecay;
const Objects=()=>typeof module==='object'?require('./objects.js'):globalThis.ForestObjects;
const {y0:Y0,y1:Y1}=World.BAMBOO_BAND;
const layout=World.layout;
const ENTRY_END=Y1-(layout?.5:1),DENSE_END=Y1-(layout?1:2);
const CLEARING=Object.freeze(layout?{...Place.clearing,y:-1.138,ry:.15}:Place.clearing);
const REST=Object.freeze(layout?{...Place.rest,y:-1.15}:Place.rest);
const REST_CLEAR=Object.freeze({rx:.17,ry:.085});
const EAVES='bamboo-leaf-eaves',ROCK_BENCH='bamboo-rock-bench';
// Bench contact points are measured on the painted planks at the approved camera angle.
const BENCHES=[
 {id:EAVES,name:'대잎 처마',place:'대숲 초입',y:layout?.seats[0][1]??-.94,side:-1,width:.62,ratio:471/640,reach:1.12,rainCover:.76,windCover:.70,
  seats:[[.408,.680],[.593,.715]]},
 {id:ROCK_BENCH,name:'바위 곁 평상',place:'대숲 깊은 곳',y:layout?.seats[1][1]??-2.67,side:1,width:.69,ratio:402/640,reach:.94,rainCover:.68,windCover:.65,
  seats:[[.421,.765],[.582,.795]]}
];
const SIDES=World.MAP_SIDES;

const hash=n=>{const x=Math.sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x);};
const smooth=t=>t*t*(3-2*t);
const clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v;
function trailX(y){return sourceTrailX(layout?.sourceY(y)??y);}
function sourceTrailX(y){
 const knots=Place.trail;
 const slot=knots.findIndex(point=>point[0]>y);
 if(slot<=0)return knots[slot===0?0:knots.length-1][1];
 const [a,x0]=knots[slot-1],[b,x1]=knots[slot],t=(y-a)/(b-a);
 const prev=knots[Math.max(0,slot-2)],next=knots[Math.min(knots.length-1,slot+1)];
 const m=(x1-prev[1])*(b-a)/(b-prev[0]),n=(next[1]-x0)*(b-a)/(next[0]-a);
 return x0+(m+((3*(x1-x0)-2*m-n)+(2*(x0-x1)+m+n)*t)*t)*t;
}

/* 그 자리의 대나무 밀도 0~1. 초입은 성글고 가운데가 가장 빽빽하며 끝자락은 열린다.
   공터와 쉼터 자리, 샛길은 비워 둔다. 공터 바로 바깥은 오히려 빽빽하게 해서 '방'의 벽을 만든다. */
const benchDesign=id=>BENCHES.find(row=>row.id===id);
const isBench=id=>!!benchDesign(id);
const benchPose=(id,point)=>{
 const design=benchDesign(id);
 return design&&{...design,x:point.x,y:point.y,flip:!!point.flip,height:design.width*design.ratio/1.6};
};
function benchFootprint(site){
 return {id:site.id,x0:site.x-site.width*.48,x1:site.x+site.width*.48,
  y0:site.y-site.height*.55,y1:site.y+.025};
}
function benchPlantSpace(site){
 const footprint={...benchFootprint(site),naturalOnly:true};
 const behind={...footprint,y0:site.y-site.height*.88,y1:footprint.y0,culmsOnly:true};
 if(site.id!=='bamboo-rock-bench')return [footprint,behind];
 // Keep bamboo to the sides, with a small opening in front of the deep bench.
 return [footprint,behind,{x0:site.x-(site.flip?.25:.26),x1:site.x+(site.flip?.26:.25),
  y0:site.y,y1:site.y+.27,naturalOnly:true,sightlineOnly:true}];
}
const benchPlacements=new WeakMap();
function defaultBenches(s){
 const cached=benchPlacements.get(s);
 if(cached?.revision===s.layoutRevision)return cached.sites;
 const Sh=typeof module==='object'?require('./shelter.js'):globalThis.ForestShelter;
 const Trees=typeof module==='object'?require('./trees.js'):globalThis.ForestTrees;
 const spring=springSite(s);
 const patches=[...s.patches,...Objects().springs(s)].filter(p=>p.id!=='shelter'&&inside(p));
 const blocks=patches.map(p=>({x0:p.x-.13,x1:p.x+.13,y0:p.y-.065,y1:p.y+.05}));
 for(const facility of s.shelters.facilities)if(inside(facility))blocks.push(Sh.setupBounds(facility));
 for(const tree of Trees.active(s))if(inside(tree)){
  const {x,y,rx,ry}=Trees.trunk(tree);
  blocks.push({x0:x-rx,x1:x+rx,y0:y-ry,y1:y+ry});
 }
 if(spring)blocks.push(springFootprint(spring));
 // A previous layout may already occupy the ideal spot. Keep the player's objects in place.
 const sites=BENCHES.flatMap(design=>{
  for(const dy of [0,-.24,.24,-.42,.42]){
   const y=design.y+dy,x=layout?.seats[design.side<0?0:1][0]??trailX(y)+design.side*.55;
   const site=benchPose(design.id,{x,y});
   const footprint=benchFootprint(site);
   if(blocks.some(box=>World.boxesOverlap(box,footprint)))continue;
   return [site];
  }
  return [];
 });
 benchPlacements.set(s,{revision:s.layoutRevision,sites});
 return sites;
}
function benchRecords(s){
 if(s.world?.bambooBenches!==undefined)return s.world.bambooBenches;
 if(!World.areaOpen(s,'lower'))return [];
 const sites=defaultBenches(s);
 return BENCHES.map(({id,y,side})=>{
  const site=sites.find(p=>p.id===id);
  return site?{id,x:site.x,y:site.y,flip:false}:{id,x:trailX(y)+side*.55,y,flip:false,stored:true};
 });
}
function seedBenches(s){
 if(s.world.bambooBenches!==undefined)return;
 const owned=World.withOwnedAreas(s);
 if(World.areaOpen(owned,'lower'))s.world.bambooBenches=benchRecords(owned);
}
function benchSites(s,positions={},restore){
 if(!World.areaOpen(s,'lower')&&!s.world?.bambooBenches)return [];
 return benchRecords(s).flatMap(p=>{
  const returning=p.stored&&restore?.id===p.id;
  if(p.stored&&!returning)return [];
  const site=benchPose(p.id,{...p,...(returning?restore:positions[p.id])});
  return site&&World.areaContains(s,site)?[site]:[];
 });
}
function validateBenches(s){
 const records=s.world.bambooBenches;
 if(records===undefined)return;
 const owned=World.withOwnedAreas(s);
 if(!Array.isArray(records)||records.length!==BENCHES.length||new Set(records.map(p=>p?.id)).size!==BENCHES.length||
  !World.areaOpen(owned,'lower')||records.some(p=>!p||!isBench(p.id)||typeof p.flip!=='boolean'||
   !World.inside(owned,p,World.travelBounds(owned))||p.stored!==undefined&&p.stored!==true))
  throw Error('대숲 쉼터의 배치와 보관 기록을 확인해 주세요.');
}
function benchSeats(site){
 const mirror=site.flip?-1:1;
 return site.seats.map(([u,v],index)=>({x:site.x+(u-.5)*site.width*mirror,y:site.y+(v-1)*site.height,
  bambooBench:site.id,bambooSeat:index}));
}
function seatedBench(s,p){
 const t=p.stroll;
 if(!p.active||p.mounted||!t?.bambooBench||t.arrivedAt==null||t.layout!==s.layoutRevision||
    !t.benchRefuge&&s.worldTick-t.arrivedAt>=t.linger||p.objectTask||p.shelter?.facilityId)return null;
 const site=benchSites(s).find(q=>q.id===t.bambooBench);
 const seat=site&&benchSeats(site)[t.bambooSeat];
 return seat&&Math.hypot(seat.x-p.x,(seat.y-p.y)*1.6)<.022?site:null;
}
function lightRain(s){
 if(s.weather.kind!=='rain'||s.environment?.storm||s.weather.wind>=34)return false;
 const amount=Env().precipitation(s,'rain');
 return amount>=.12&&amount<.58&&Env().precipitation(s,'snow')<.03;
}
// Coordinates measured on the visible fringe, and reflected with the sprite.
function eavesTips(site){
 const direction=site.flip?-1:1;
 return [[-.42,.62],[.26,.51]].map(([u,v])=>{
  const x=site.x+u*site.width*direction;
  return {x,y:site.y-site.height*v,ground:{x,y:site.y+.043}};
 });
}
function benchWalls(s){
 return benchSites(s).map(site=>{
  const seats=benchSeats(site);
  return {id:site.id,x:(seats[0].x+seats[1].x)/2,y:seats[0].y-.067,rx:site.width*.38,ry:.023};
 });
}
function density(x,y){
 if(y<Y0||y>Y1)return 0;
 const t=(Y1-y)/(Y1-Y0);
 let d=t<.30?.24+smooth(t/.30)*.34:t<.66?.58+smooth((t-.30)/.36)*.42
  :Math.pow(1-(t-.66)/.34,2)*.88+.12;
 const c=Math.hypot((x-CLEARING.x)/CLEARING.rx,(y-CLEARING.y)/CLEARING.ry);
 if(c<.88)d*=smooth(clamp((c-.30)/.58));
 else if(c<1.9)d*=1+.42*smooth(clamp((1.9-c)/1.02));   // 공터를 둘러싼 벽
 const r=Math.hypot((x-REST.x)/REST_CLEAR.rx,(y-REST.y)/REST_CLEAR.ry);
 if(r<1.3)d*=smooth(clamp((r-.55)/.75));

 return clamp(d);
}

/* 줄기 목록. 밑동 y가 깊이를 정해 아래쪽일수록 굵고 진하다.
   키는 한 화면을 넘지 않게 잘라, 밀생 구간의 줄기가 초입 화면까지 올라와 덮는 것을 막는다. */
function generateCulms(){
 const culms=[];
 const stepX=.115, stepY=.072;
 let n=0;
 for(let y=Y0-.04;y<=Y1+.04;y+=stepY){
  for(let x=SIDES.x0;x<=SIDES.x1;x+=stepX){
   n++;
   const jx=x+(hash(n*1.7)-.5)*stepX*1.6, jy=y+(hash(n*2.3)-.5)*stepY*1.5;
   const d=density(jx,jy);
   if(d<=0||hash(n*3.1)>d*.72)continue;
   const near=clamp((jy-Y0)/(Y1-Y0)*.26+hash(n*5.9)*.74);
   culms.push({
    x:jx,y:jy,seed:n,
    depth:near,
    height:(.50+hash(n*4.7)*.42)*(.72+near*.52),
    lean:(hash(n*6.3)-.5)*.5,
    sway:hash(n*7.1)*6.28
   });
  }
 }
 return culms.sort((a,b)=>a.y-b.y);
}

let cached=null;
const culms=()=>cached??=generateCulms();

// 죽순: 봄~초여름에만. 보이는 x 범위 안에서 화면마다 둘씩, 서로 떨어뜨려 둔다.
// Keep the saved shoot IDs in source panel order.
const SHOOT_IDS=[52,145,480,572,944,1074];
const shootSites=Place.shoots.map(({x,y},i)=>{
 const seed=SHOOT_IDS[i];
 return {x,y:layout?.mapY(y)??y,seed,size:.62+hash(seed*9.1)*.3};
});
const shootList=()=>shootSites;

/* 죽순은 봄과 초여름에만 땅에서 올라온다. 소량의 양분 먹이이고, 친구가 먹은 만큼 줄어
   다 먹으면 사라진다. 더피 양분더미와 같은 모양이라 기존 섭식 흐름을 그대로 탄다.
   해가 바뀌면 그 해의 죽순이 새로 난다. */
const SHOOT_U=1.4;
const isShoot=id=>typeof id==='string'&&/^bamboo-shoot-[1-9]\d*$/.test(id);
function shootSeason(cal){return cal.id==='spring'||cal.id==='summer'&&cal.day<=2;}
function seasonalShoots(s,cal){
 const st=s?.world?.bambooShoots;
 return st?.year===cal.year&&shootSeason(cal)?st.list:[];
}
function liveShoots(s){
 if(!s?.world||!World.areaOpen(s,'lower')||!s.world.bambooShoots)return [];
 return seasonalShoots(s,Env().calendar(s)).filter(q=>!q.dormant&&q.U>1e-6);
}
function spawnShoots(s,getFootprints,cal=Env().calendar(s)){
 if(!World.areaOpen(s,'lower')||!shootSeason(cal)||s.world.bambooShoots?.year===cal.year)return;
 const dormant=new Map((s.world.bambooShoots?.list??[]).filter(q=>q.dormant&&q.U>1e-6).map(q=>[q.id,q]));
 const list=shootList().map(q=>{
  const id='bamboo-shoot-'+q.seed;
  return dormant.get(id)??{id,x:q.x,y:q.y,U:SHOOT_U,W:0,size:q.size};
 });
 s.world.bambooShoots={year:cal.year,list};
 replant(s,getFootprints?.()??[]);
}
const shoot=(s,id)=>liveShoots(s).find(q=>q.id===id)||null;
function forageShoot(s,q,bite){
 q.U-=bite;
 q.foraged??={amount:0,at:s.worldTick+World.BambooFerns.forageDelay};
 q.foraged.amount+=bite;
}
const shootGrowth=(s,q)=>q.regrewAt===undefined?1:clamp((s.worldTick-q.regrewAt)/Env().DAY_SECONDS);
function resproutShoot(s,q){
 q.U=Math.min(SHOOT_U,q.U+q.foraged.amount);
 q.regrewAt=s.worldTick;
 delete q.foraged;
}
function validateShoots(s){
 const st=s?.world?.bambooShoots;
 if(st===undefined)return;
 if(!st||!Number.isSafeInteger(st.year)||st.year<1||!Array.isArray(st.list)||st.list.length>12||
  new Set(st.list.map(q=>q?.id)).size!==st.list.length||
  st.list.some(q=>!q||!isShoot(q.id)||!Number.isFinite(q.x)||!Number.isFinite(q.y)||
   !Number.isFinite(q.U)||q.U<0||q.U>SHOOT_U+1e-9||q.W!==0||!Number.isFinite(q.size)||
   q.dormant!==undefined&&q.dormant!==true||
   q.foraged!==undefined&&(!q.foraged||!Number.isFinite(q.foraged.amount)||q.foraged.amount<=0||
    q.foraged.amount+q.U>SHOOT_U+1e-9||!Number.isSafeInteger(q.foraged.at)||q.foraged.at<0||
    q.foraged.at>s.worldTick+World.BambooFerns.forageDelay)||
   q.regrewAt!==undefined&&(!Number.isSafeInteger(q.regrewAt)||q.regrewAt<0||q.regrewAt>s.worldTick)||
   q.gnaw!==undefined&&(!Number.isFinite(q.gnaw)||q.gnaw<0||q.gnaw>.5)))
  throw Error('대숲 죽순 기록을 확인해 주세요.');
}


/* 1.3.107 대숲의 한살이. 해마다 한 그루가 늙어 잎이 누렇게 변하고, 강풍이 부는 날 쓰러져
   두 계절에 걸쳐 삭아 사라진다. 봄 죽순 가운데 친구도 등줄쥐도 끝내 먹지 않고 가장 많이 남은
   하나가 그 자리에서 어린 줄기로 서서, 두 해에 걸쳐 굵어진다. 그래서 숲의 그루 수는 유지되고
   배치는 해가 갈수록 조금씩 달라진다. 배치 자체는 그대로 두고 어느 그루가 어떤 단계인지만 저장한다. */
const SEASON=3600, FULL_YEAR=SEASON*4;
const clock=cal=>(cal.year-1)*FULL_YEAR+Math.min(FULL_YEAR,cal.index*SEASON+cal.into);
const CYCLE=Object.freeze({
 ROT:SEASON*2,          // 쓰러진 뒤 삭아 사라지기까지
 GROW:FULL_YEAR*2,      // 어린 줄기가 다 굵어지기까지
 WIND:60,               // 이만큼 부는 날 마른 줄기가 쓰러진다
 DRY_MAX:3, GONE_MAX:24, YOUNG_MAX:12,
 YOUNG_MIN:.34          // 갓 선 어린 줄기의 크기
});
/* 쓰러진 줄기는 삭으면서 밑동에 거름을 내놓는다. 친구와 등줄쥐가 먹고, 남은 것은 흙으로 돌아간다.
   줄기 위에는 둘까지 걸터앉아 쉴 수 있다. 대숲에서 봄 죽순 말고 먹을 것이 생기는 자리다. */
/* 쓰러진 줄기는 네 단계를 거쳐 삭는다(PR #336 그림): 쓰러진 직후 → 마르는 중 → 삭는 중 → 거름.
   그루터기는 네 단계 모두 원래 자리에 남는다(그림 안에 있다). 거름은 마지막 단계에서
   한 줄기에 한 곳만 생기고, 그 한 곳에서 친구가 영양을 얻는다. */
const STAGE=Object.freeze(['fallen','drying','leaf-litter','compost']);
const LOG=Object.freeze({U:3,SEAT:2,
 COMPOST:.75,    // 이 진행률부터 거름이 모인다(마지막 단계)
 W:2.2,          // 쓰러진 직후~마르는 중, 끊어진 마디에 고이는 물의 상한
 CATCH:.022,     // 비 1.0에 1초당 받는 양
 EVAP:1/36/60,   // 습지 웅덩이와 같은 느린 증발 (1초당)
 WET:.5});       // 이 진행률을 넘기면 마디가 삭아 물이 고이지 않는다
const STORM_RETURN_WINDOW=600;
const isLog=id=>typeof id==='string'&&/^bamboo-log-[0-9]+$/.test(id);
const EMPTY=Object.freeze({gone:new Set(),dry:new Set(),fallen:new Map(),young:[]});
const isStem=o=>o.a.startsWith('bamboo-');
// The entrance fringe starts slightly nearer the moss forest. Use the same root for art and placement.
function entranceRoot(o){
 if(!isStem(o)||o.a==='bamboo-single.webp')return o;
 const blend=-1.16,soilEdge=-.10;
 const t=o.y<=Y1?(o.y-blend)/(Y1-blend):(soilEdge-o.y)/(soilEdge-Y1);
 const y=o.y+.29*smooth(clamp(t));
 return y===o.y?o:{...o,y};
}
// Stable IDs beyond the original 0..410. Never renumber old stems or affect the simulation RNG.
function centreStands(){
 // Generate historical IDs in source space before applying either planting.
 const {clearing:CLEARING,rest:REST,shoots:shootSites}=Place;
 const added=[];
 for(let k=0;k<52;k++){
  const y=-3.43+.09+(k+hash(k+71)*.67)*.054;
  let x=sourceTrailX(y)+(hash(k*7+98)-.5)*.43;
  // Leave a short approach to either side of each seasonal shoot.
  for(const q of shootSites)if(Math.abs(q.y-y)<.057&&Math.abs(x-q.x)<.27)x=q.x+Math.sign(x-q.x)*.32;
  if(Math.hypot((x-CLEARING.x)/.29,(y-CLEARING.y)/.165)<1||
     Math.hypot((x-REST.x)/.19,(y-REST.y)/.11)<1||
     [...added,...Place.objects,...shootSites].some(o=>Math.hypot(x-o.x,1.6*(y-o.y))<.106))continue;
  const young=y>-1.12,kind=young?k%2:k%4;
  const a=['pair','arc','single','light'][kind],h=(young?.162:.208)+hash(k+131)*.075;
  added.push({x,y,id:1000+k,a:'bamboo-'+a+'.webp',w:h*1.6*[.68,.92,.704,.82][kind],h,
   o:.94,f:hash(k+83)>.5});
 }
 added.push({id:1100,x:1.79,y:-1.617,w:.285,h:.256,a:'bamboo-single.webp',o:.93});
 return added;
}
// Stable root IDs. Keep the old catalogue for saved transplants and fallen culms.
const planting=layout?new Set(layout.groves.keys()):new Set([
 0,1,2,4,6,7,9,10,12,14,15,16,18,20,23,24,26,29,31,32,
 33,35,37,38,39,40,41,43,44,49,50,51,52,53,54,55,57,58,59,60,
 63,64,65,67,70,71,72,73,74,77,78,80,82,84,86,88,89,90,91,93,
 94,96,97,99,102,103,104,105,106,108,109,110,111,114,115,116,117,118,119,122,
 124,127,128,129,131,132,133,141,142,143,146,147,148,150,151,152,153,156,157,162,
 163,167,170,171,173,175,176,178,179,180,182,183,184,185,187,188,189,190,194,199,
 200,201,202,205,206,210,211,212,215,217,219,220,221,223,225,226,229,232,235,239,
 240,241,243,246,249,250,252,254,256,257,259,261,262,263,264,267,268,270,272,273,
 276,277,278,281,283,285,293,294,297,298,301,302,306,311,312,316,317,320,321,325,
 328,331,336,338,339,340,341,346,347,350,352,353,355,356,358,361,364,369,370,371,
 372,374,375,378,380,382,384,386,387,388,389,391,392,393,394,395,398,400,401,403,
 404,407,408,409,410,1002,1004,1006,1008,1010,1011,1013,1015,1016,1028,1029,1030,1031,1033,1036,
 1037,1038,1040,1042,1043,1044,1045,1048,1051,1100
]);
// Thin only the compact map's default planting. Keep the original slots,
// sizes and IDs in the catalogue for saved transplants and lifecycle records.
// Single culms still age and fall, and the clearing and trail edges stay open.
if(layout)for(const id of [
 15, 16, 24, 43, 44, 52, 60, 63, 65, 82, 94, 103, 104, 109, 124, 129, 157, 189, 201, 205, 220, 262, 270, 276, 298, 301, 306, 328, 336, 338, 364, 370, 407, 410, 1004, 1008, 1028, 1043, 1045, 1051
])planting.delete(id);
// Each entry gives a stable root ID, then x, y and mature height in thousandths of a world unit.
// The outer leaves of each stand step down towards the adjacent glade.
// Saved transplants and growing shoots are still resolved by stemAt.
const groves=new Map([
 [331,[2660,-2447,490]],[1011,[1875,-2981,438]],[109,[1648,-3286,312]],[294,[2796,-2111,535]],
 [1006,[2547,-3105,374]],[143,[3177,-2284,439]],[210,[208,-1661,444]],[350,[472,-2879,546]],
 [105,[2437,-2524,524]],[241,[2291,-1531,420]],[26,[894,-1525,610]],[106,[2794,-2595,459]],
 [394,[1976,-3275,457]],[15,[1771,-1009,432]],[74,[2816,-554,456]],[374,[646,-2969,333]],
 [261,[2710,-1815,535]],[1048,[2148,-1111,488]],[51,[245,-679,395]],[306,[237,-2442,542]],
 [347,[886,-3044,313]],[71,[309,-2175,431]],[364,[474,-2679,508]],[358,[697,-1307,531]],
 [1036,[2082,-1378,467]],[257,[1163,-2099,514]],[235,[3035,-1658,445]],[23,[337,-1266,534]],
 [122,[3034,-748,554]],[392,[2239,-3019,329]],[250,[-156,-1743,520]],[1016,[844,-2212,487]],
 [151,[-62,-918,401]],[1031,[2004,-1625,292]],[355,[485,-2477,446]],[298,[771,-2510,470]],
 [49,[2517,-915,431]],[206,[375,-1617,453]],[283,[836,-2365,527]],[111,[50,-2949,547]],
 [223,[606,-1535,564]],[336,[1570,-2840,530]],[97,[-101,-2737,495]],[259,[2504,-1779,527]],
 [1030,[2280,-1843,550]],[263,[2163,-2047,534]],[277,[967,-1820,513]],[219,[2493,-1604,478]],
 [1037,[2197,-1213,427]],[226,[1134,-1672,493]],[212,[3179,-1556,457]],[14,[359,-884,574]],
 [401,[502,-3127,417]],[179,[2706,-792,373]],[103,[3142,-2488,397]],[73,[-25,-2074,561]],
 [312,[586,-2790,437]],[1033,[2465,-1393,498]],[395,[1718,-3039,346]],[316,[3052,-2190,479]],
 [31,[-144,-1302,536]],[1045,[311,-1063,457]],[1010,[2019,-3141,435]],[1002,[716,-3094,301]],
 [38,[287,-1523,529]],[199,[2137,-792,397]],[325,[2383,-2286,520]],[96,[298,-2553,503]],
 [302,[2515,-2187,597]],[353,[68,-1333,484]],[252,[2454,-1958,582]],[407,[2197,-3327,353]],
 [91,[2740,-2294,493]],[188,[-33,-1181,444]],[217,[2899,-1246,563]],[167,[2345,-1148,385]],
 [281,[935,-1937,588]],[264,[2373,-2089,596]],[53,[2382,-703,415]],[384,[1112,-3194,435]],
 [57,[302,-1796,445]],[410,[2228,-3193,336]],[131,[434,-3336,441]],[254,[107,-1817,502]],
 [378,[2421,-3316,307]],[41,[2926,-1463,448]],[225,[2649,-1423,436]],[32,[1127,-1514,461]],
 [4,[20,-617,317]],[20,[-102,-1045,518]],[328,[1021,-2191,548]],[153,[92,-748,451]],
 [382,[706,-3315,305]],[88,[-153,-2561,470]],[215,[1120,-1390,497]],[102,[2991,-2711,427]],
 [346,[2481,-2701,599]],[60,[2724,-972,433]],[178,[1688,-1111,433]],[65,[1183,-1837,464]],
 [297,[1192,-2220,536]],[116,[3120,-3013,298]],[185,[324,-3122,434]],[1051,[2088,-958,491]],
 [183,[512,-1361,560]],[380,[18,-3182,290]],[39,[3184,-1318,502]],[187,[1894,-1172,519]],
 [54,[3063,-1814,509]],[190,[1860,-1365,403]],[1038,[2272,-1328,503]],[267,[529,-2220,453]],
 [64,[70,-1964,531]],[157,[515,-1049,491]],[293,[522,-2372,494]],[18,[139,-1096,415]],
 [340,[304,-3007,427]],[156,[1684,-877,417]],[77,[3095,-2075,422]],[239,[2861,-1647,457]],
 [93,[78,-2690,498]],[176,[2553,-1281,447]],[6,[426,-783,388]],[171,[3074,-1184,526]],
 [99,[3002,-2578,442]],[82,[98,-2272,499]],[273,[737,-1970,465]],[132,[3105,-3343,300]],
 [182,[714,-1438,496]],[16,[-120,-775,386]],[301,[2210,-2317,493]],[388,[2487,-3204,337]],
 [52,[2874,-868,532]],[1029,[2236,-1737,292]],[58,[1155,-1983,572]],[7,[538,-898,396]],
 [387,[1824,-3328,412]],[1013,[741,-2852,424]],[50,[5,-1654,511]],[189,[1894,-924,384]],
 [403,[1793,-3157,393]],[141,[2537,-779,467]],[398,[263,-3247,407]],[370,[2695,-2868,497]],
 [240,[2673,-1648,478]],[90,[710,-2708,433]],[249,[2187,-2200,519]],[94,[2858,-2466,433]],
 [270,[2979,-1974,522]],[118,[2807,-2981,449]],[321,[3044,-2388,412]],[320,[2808,-2713,516]],
 [80,[6,-2396,560]],[10,[3010,-492,407]],[1015,[1565,-2701,407]],[104,[83,-2496,545]],
 [372,[1617,-3175,302]],[268,[466,-1725,456]],[339,[2448,-2906,474]],[391,[2851,-3308,432]],
 [205,[639,-2597,515]],[108,[54,-2807,497]],[128,[2966,-3080,364]],[246,[972,-2058,579]],
 [175,[2933,-1061,563]],[117,[1007,-3313,383]],[70,[3199,-1916,439]],[1100,[2181,-1632,292]],
 [35,[2959,-1352,453]],[44,[-155,-1563,484]],[404,[-81,-3342,305]],[86,[659,-2300,493]],
 [180,[2640,-1083,492]],[220,[1040,-1402,547]],[341,[-75,-3038,303]],[129,[138,-3063,332]],
 [0,[-16,-457,279]],[33,[107,-1521,435]],[2,[2548,-466,311]],[262,[85,-2162,520]],
 [133,[94,-3331,311]],[59,[2257,-1948,605]],[12,[153,-924,425]],[393,[3033,-2880,523]],
 [1004,[2655,-3239,436]],[352,[3144,-2756,487]],[371,[261,-2773,566]],[272,[284,-1980,468]],
 [148,[404,-1169,533]],[55,[-66,-1887,542]],[40,[622,-1676,472]],[211,[827,-1631,561]],
 [285,[2608,-2087,466]],[1028,[2120,-1485,292]],[243,[2741,-1971,475]],[400,[544,-2079,422]],
 [114,[-117,-2918,490]],[124,[3138,-3165,297]],[173,[3202,-715,389]],[142,[265,-523,361]],
 [311,[831,-2619,429]],[152,[3147,-829,449]],[1043,[2323,-934,530]],[232,[559,-1885,420]],
 [386,[2661,-3345,438]],[389,[2765,-3142,456]],[256,[731,-2095,546]],[9,[2875,-658,384]],
 [72,[-159,-2271,525]],[1040,[2022,-1245,425]],[221,[2781,-1349,536]],[147,[2564,-651,319]],
 [278,[2665,-1535,451]],[67,[-111,-2169,561]],[37,[1906,-1474,292]],[375,[2552,-2604,561]],
 [78,[991,-2305,548]],[1042,[1957,-1027,489]],[1,[3176,-457,318]],[119,[-152,-3215,340]],
 [84,[387,-2290,453]],[150,[1555,-946,517]],[361,[3194,-2914,494]],[89,[2925,-2264,436]],
 [162,[3056,-599,509]],[170,[2463,-1071,443]],[24,[3190,-982,560]],[200,[2722,-1203,516]],
 [115,[183,-2878,563]],[202,[2540,-1169,544]],[194,[257,-1414,519]],[29,[453,-1482,542]],
 [409,[662,-3203,324]],[408,[2928,-3196,388]],[146,[-160,-516,259]],[317,[2459,-2406,490]],
 [110,[814,-2954,292]],[276,[2873,-1859,467]],[163,[2987,-950,507]],[43,[-73,-1433,474]],
 [356,[2647,-2753,562]],[201,[183,-1208,522]],[1008,[2627,-2971,422]],[63,[3194,-1707,542]],
 [338,[280,-2667,540]],[369,[916,-3148,328]],[184,[3182,-1090,506]],[127,[2059,-2989,435]],
 [1044,[2327,-808,426]],[229,[2049,-1739,292]],
]);
function standRoot(o){
 const site=groves.get(o.id);
 if(!site)return o;
 const [x,y,height]=site;
 const h=o.a==='bamboo-single.webp'||o.a==='bamboo-dry.webp'?o.h:height/1000;
 return {...o,x:x/1000,y:y/1000,h,w:o.w*h/o.h};
}
// Alternate paintings are assigned once by root ID. The simulation and
// its random sequence are independent of camera position and reloads.
// Texture pivots are bottom-centre. Perch and foot coordinates are normalized.
const VARIANTS=Object.freeze({
 'bamboo-crown.webp':Object.freeze({ratio:494/495,low:[0.515,0.8],high:[0.52,0.5],width:0.016,foot:[0.45,0.55,0.062]}),
 'bamboo-cascade.webp':Object.freeze({ratio:736/496,low:[0.472,0.8],high:[0.47,0.63],width:0.009,foot:[0.46,0.53,0.058]}),
 'bamboo-jade.webp':Object.freeze({ratio:404/496,low:[0.479,0.8],high:[0.483,0.5],width:0.021,foot:[0.394,0.58,0.067]}),
 'bamboo-fan.webp':Object.freeze({ratio:528/500,low:[0.52,0.8],high:[0.55,0.5],width:0.011,foot:[0.46,0.55,0.054]}),
 'bamboo-plume.webp':Object.freeze({ratio:512/502,low:[0.494,0.8],high:[0.511,0.5],width:0.014,foot:[0.42,0.58,0.062]}),
 'bamboo-spring.webp':Object.freeze({ratio:462/503,low:[0.518,0.76],high:[0.529,0.5],width:0.015,foot:[0.46,0.54,0.049]})
});
const paintings=new Map([
 [223,'bamboo-crown.webp'], [235,'bamboo-crown.webp'],
 [71,'bamboo-cascade.webp'], [106,'bamboo-cascade.webp'],
 [64,'bamboo-jade.webp'], [361,'bamboo-jade.webp'],
 [67,'bamboo-fan.webp'], [41,'bamboo-fan.webp'],
 [206,'bamboo-plume.webp'], [219,'bamboo-plume.webp'],
 [387,'bamboo-spring.webp'], [1,'bamboo-spring.webp']
]);
function compactRoot(o){
 const site=layout.groves.get(o.id);
 if(o.id===85)return {...o,x:1.19,y:-1.151};
 if(!site)return {...o,y:layout.mapY(standRoot(entranceRoot(o)).y)};
 const [x,y,w,h]=site;
 const a=paintings.get(o.id);
 if(a)return {...o,x,y,a,w:1.6*h*VARIANTS[a].ratio,h};
 return {...o,x,y,w,h};
}
const catalogue=Place.objects.concat(centreStands()).map(layout?compactRoot:o=>standRoot(entranceRoot(o)));
const nativeStems=catalogue.filter(o=>!isStem(o)||planting.has(o.id));
const catalogueTrunks=catalogue.filter(isStem).map(o=>({o,i:o.id}));
// Retain all six individually ageing stems. Select clustered neighbours,
// never renumbering a stem or changing a saved regrowth position.
const openIds=new Set([71,67,64,18,148,206,283,1016,387,1006,156,241,1038,331,89,235,1033]);
const openStems=nativeStems.filter(o=>!isStem(o)||openIds.has(o.id));
const openTrunks=catalogueTrunks.filter(q=>openIds.has(q.i)&&planting.has(q.i));
function retained(s,i){
 const cycle=s?.world?.bambooCycle;
 return (planting.has(i)&&(!s?.world?.openPlanting||openIds.has(i)))||!!s?.world?.bambooRegrowth?.[i]||cycle?.fallen?.some(f=>f.i===i)||cycle?.dry?.includes(i);
}
function customRoots(s){
 const cycle=s?.world?.bambooCycle;
 return !!(s?.world?.bambooRegrowth||cycle?.fallen?.length||cycle?.dry?.length);
}
const nativeTrunks=nativeStems.filter(isStem).map(o=>({o,i:o.id}));
const stemIds=new Set(catalogueTrunks.map(q=>q.i));
const REPLANT_YOUNG_MIN=.22,REPLANT_SHOOT_AGE=1200;
const regrowth=s=>s?.world?.bambooRegrowth;
const coveredBy=(q,boxes,pad=0)=>boxes.some(b=>
 q.x>=b.x0-pad&&q.x<=b.x1+pad&&q.y>=b.y0-pad/1.6&&q.y<=b.y1+pad/1.6);
function stemAt(o,moved){
 if(!moved)return o;
 const {x,y,age}=moved;
 const growth=clamp((age-REPLANT_SHOOT_AGE)/(CYCLE.GROW-REPLANT_SHOOT_AGE));
 return {...o,x,y,growthAge:age,growthScale:REPLANT_YOUNG_MIN+(1-REPLANT_YOUNG_MIN)*smooth(growth),
  ...(age<REPLANT_SHOOT_AGE?{replantShoot:age/REPLANT_SHOOT_AGE}:{})};
}
function stems(s){
 const rows=regrowth(s);
 if(!customRoots(s))return s?.world?.openPlanting?openStems:nativeStems;
 const fallen=new Set(s.world.bambooCycle?.fallen.map(q=>q.i));
 return catalogue.flatMap(o=>{
  if(isStem(o)&&!retained(s,o.id))return [];
  const moved=rows?.[o.id];
  if(moved?.dormant)return fallen.has(o.id)?[o]:[];
  return [stemAt(o,moved)];
 });
}
// Legacy rows can still finish an already recorded lifecycle. New aging only selects individual culms.
function trunks(s){
 const rows=regrowth(s);
 if(!customRoots(s))return s?.world?.openPlanting?openTrunks:nativeTrunks;
 return catalogueTrunks.flatMap(({o,i})=>!retained(s,i)||rows?.[i]?.dormant?[]:[{o:stemAt(o,rows?.[i]),i}]);
}
function dryCulms(s){
 const dry=s.world?.bambooCycle?.dry;
 return dry?.length?trunks(s).filter(q=>dry.includes(q.i)):[];
}

const REPLANT_CELL=.09;
const occupiedCell=(x,y)=>x+':'+y;
function replantSpace(s,boxes,roots){
 const ground=[],legacyBank=[];
 const walk=World.accessTravel(s);
 for(let row=0,y=walk.y0+.035;y<Y1-.035;y+=.060,row++){
  for(let x=walk.x0+.035+(row%2)*.045;x<walk.x1-.035;x+=.09){
   const point={x,y};
   if(coveredBy(point,boxes,.03)||World.inWater(s,point)||
      Math.hypot((x-CLEARING.x)/(CLEARING.rx+.065),(y-CLEARING.y)/(CLEARING.ry+.035))<1||
      Math.hypot((x-REST.x)/(REST_CLEAR.rx+.08),(y-REST.y)/(REST_CLEAR.ry+.04))<1)continue;
   ground.push(point);
   // Keep historic seeded sites stable for old shelter layouts. New paths can use the entire grove.
   if(Math.abs(x-trailX(y))>=Place.trailHalfWidth+.075)legacyBank.push(point);
  }
 }
 const occupied=new Map();
 function add(point){
  const key=occupiedCell(Math.floor(point.x/REPLANT_CELL),Math.floor(point.y*1.6/REPLANT_CELL));
  const cell=occupied.get(key);
  if(cell)cell.push(point);
  else occupied.set(key,[point]);
 }
 for(const root of roots)add(root);
 function available(point){
  const x0=Math.floor(point.x/REPLANT_CELL),y0=Math.floor(point.y*1.6/REPLANT_CELL);
  for(let x=x0-1;x<=x0+1;x++)for(let y=y0-1;y<=y0+1;y++){
   if(occupied.get(occupiedCell(x,y))?.some(q=>Math.hypot(q.x-point.x,1.6*(q.y-point.y))<REPLANT_CELL))
    return false;
  }
  return true;
 }
 return (seed,origin,forageGround)=>{
  if(forageGround){
   const room=point=>!coveredBy(point,forageGround,.018)&&available(point);
   let best=null,gap=Infinity;
   if(!coveredBy(origin,boxes,.014)&&!World.inWater(s,origin)&&room(origin))best=origin;
   else for(const point of ground){
    const distance=Math.hypot(point.x-origin.x,1.6*(point.y-origin.y));
    if(distance<gap&&room(point)){best=point;gap=distance;}
   }
   if(best)add(best);
   return best?{x:best.x,y:best.y}:null;
  }
  const candidates=seed<1000?legacyBank:ground;
  const offset=Math.floor(hash(seed*17.3+origin.x*43+origin.y*19)*candidates.length);
  for(let i=0;i<candidates.length;i++){
   const point=candidates[(offset+i)%candidates.length];
   if(!available(point))continue;
   add(point);
   return point;
  }
  return null;
 };
}
const YOUNG_ROOT_OFFSET=.035;
// Legacy shoots acquire the same shape on first relocation, even if
// older neighbours turn to litter and array indices shift.
const shootForm=q=>q.form??Math.floor(12*hash(31*q.x+93*q.y+q.at));
const youngRoot=q=>({x:q.x,y:q.y+YOUNG_ROOT_OFFSET});
const hasPending=s=>Object.values(regrowth(s)??{}).some(q=>q.dormant)||
 World.BambooFerns.all(s).some(p=>!p.stored&&(p.regrowAt===undefined?p.dormant:p.regrowAt<=s.worldTick))||
 (s.world?.bambooCycle?.young??[]).some(q=>q.dormant)||
 !!s.world?.bambooShoots&&seasonalShoots(s,Env().calendar(s)).some(q=>q.U>1e-6&&(q.foraged?q.foraged.at<=s.worldTick:q.dormant));
const REGROW_DELAY=1200,REGROW_GAP=300;
function replant(s,boxes=[],cal=Env().calendar(s),delay=false){
 if(!World.areaOpen(s,'lower'))return;
 const rows=regrowth(s)??{};
 const footprints=boxes.filter(box=>!box.sightlineOnly);
 const fernFootprints=footprints.filter(box=>!box.culmsOnly);
 const ferns=World.BambooFerns.all(s),cycle=s.world.bambooCycle;
 const shoots=seasonalShoots(s,cal);
 const isForaged=ferns.some(p=>!p.stored&&p.regrowAt!==undefined)||shoots.some(q=>q.foraged&&q.U>1e-6);
 if(!boxes.length&&!isForaged&&!hasPending(s))return;
 const decor=isForaged?(typeof module==='object'?require('./bamboo-decor.js'):globalThis.ForestBambooDecor).forageGround(s):[];
 const frozenRoots=new Map(cycle?.fallen.map(q=>[q.i,q])??[]);
 const pendingStems=[],pendingFerns=[],pendingYoung=[],pendingShoots=[],roots=[],movedShoots=new Set();
 for(const {o,i} of catalogueTrunks){
  if(!retained(s,i))continue;
  const row=rows[i],point=row??o,fallen=frozenRoots.get(i);
  if(fallen){
   roots.push(Number.isFinite(fallen.x)?fallen:point);
   if(coveredBy(point,footprints)&&!row?.dormant)rows[i]={x:point.x,y:point.y,age:0,dormant:true};
  }else if(row?.dormant||coveredBy(point,footprints))pendingStems.push({i,point});
  else roots.push(point);
 }
 for(const fern of ferns){
  if(fern.stored)continue;
  const bitten=fern.regrowAt!==undefined;
  const covered=coveredBy(fern,fernFootprints)||bitten&&coveredBy(fern,decor,.018);
  if(bitten&&fern.regrowAt>s.worldTick){
   if(covered)fern.dormant=true;
   if(!fern.dormant)roots.push(fern);
   continue;
  }
  if(fern.dormant||covered)pendingFerns.push(fern);
  else{
   if(bitten)World.BambooFerns.resprout(fern);
   roots.push(fern);
  }
 }
 for(const q of cycle?.young??[]){
  const point=youngRoot(q);
  if(q.dormant||coveredBy(point,footprints))pendingYoung.push({q,point});
  else roots.push(point);
 }
 for(const q of shoots){
  if(q.U<=1e-6){delete q.foraged;continue;}
  const covered=coveredBy(q,footprints)||q.foraged&&coveredBy(q,decor,.018);
  if(q.foraged&&q.foraged.at>s.worldTick){
   if(covered&&!q.dormant){q.dormant=true;movedShoots.add(q.id);}
   if(!q.dormant)roots.push(q);
   continue;
  }
  if(q.dormant||covered)pendingShoots.push(q);
  else{
   if(q.foraged)resproutShoot(s,q);
   roots.push(q);
  }
 }
 if(Object.keys(rows).length)s.world.bambooRegrowth=rows;
 if(!pendingStems.length&&!pendingFerns.length&&!pendingYoung.length&&!pendingShoots.length&&!movedShoots.size)return;
 const activeSeeds=new Set(shoots.map(q=>q.id));
 roots.push(...shootSites.filter(q=>!activeSeeds.has('bamboo-shoot-'+q.seed)));
 const find=replantSpace(s,boxes,roots);
 // docs/forest-signs/REGROWTH.md: 꾸미기에 밀린 줄기는 빈자리를 잠시 남긴다. 게임 하루 뒤부터 자리를 찾고,
 // 함께 밀린 줄기는 5분 간격으로 한 포기씩 돋는다. 자리가 없으면 예정 시각이 지나도 기다린다.
 const roads=footprints.filter(b=>b.pathSoil);
 let queued=Object.values(rows).filter(q=>q.due>s.worldTick).length;
 for(const {i,point} of pendingStems){
  const old=rows[i],due=old?.dormant?old.due:delay&&!coveredBy(point,roads)?s.worldTick+REGROW_DELAY+REGROW_GAP*queued++:undefined;
  if(due>s.worldTick){rows[i]={x:point.x,y:point.y,age:0,dormant:true,due};continue;}
  const road=!old?.dormant&&coveredBy(point,roads);
  const site=find(i,point,road?roads:null);
  rows[i]=site?{...site,age:road?(old?.age??CYCLE.GROW):0}:{x:point.x,y:point.y,age:0,dormant:true};
 }
 if(pendingStems.length){
  s.world.bambooRegrowth=rows;
  if(cycle){
   const replaced=new Set(pendingStems.map(q=>q.i));
   cycle.dry=cycle.dry.filter(i=>!replaced.has(i));
   cycle.gone=cycle.gone.filter(i=>!replaced.has(i));
  }
 }
 for(const fern of pendingFerns){
  const site=find(World.BambooFerns.slot(fern.id)+4096,fern,fern.regrowAt!==undefined?decor:coveredBy(fern,roads)?roads:null);
  if(site){const shift=coveredBy(fern,roads)&&fern.regrowAt===undefined;Object.assign(fern,site);if(!shift)World.BambooFerns.resprout(fern);delete fern.dormant;}
  else fern.dormant=true;
 }
 for(const {q,point} of pendingYoung){
  const road=coveredBy(point,roads),site=find(8192+q.at,point,road?roads:null);
  if(site){Object.assign(q,{form:shootForm(q),x:site.x,y:site.y-YOUNG_ROOT_OFFSET,at:road?q.at:clock(cal)});delete q.dormant;}
  else q.dormant=true;
 }
 for(const q of pendingShoots){
  const site=find(12288+Number(q.id.slice('bamboo-shoot-'.length)),q,q.foraged?decor:coveredBy(q,roads)?roads:null);
  if(site){
   Object.assign(q,site);delete q.dormant;
   if(q.foraged)resproutShoot(s,q);
  }
  else q.dormant=true;
  movedShoots.add(q.id);
 }
 for(const p of s.individuals)if(movedShoots.has(p.objectTask?.object)){
  Objects().release(s,p,'layout');
  delete p.walkPlan;
 }
}
function validateReplants(s){
 const rows=regrowth(s);
 if(rows===undefined)return;
 const owned=World.withOwnedAreas(s),walk=World.travelBounds(owned);
 if(!rows||typeof rows!=='object'||Array.isArray(rows)||!World.areaOpen(owned,'lower')||
    Object.entries(rows).some(([key,q])=>!stemIds.has(Number(key))||String(Number(key))!==key||
     !World.inside(s,q,walk)||!Number.isSafeInteger(q.age)||q.age<0||q.age>CYCLE.GROW||
     q.dormant!==undefined&&q.dormant!==true||q.due!==undefined&&(!q.dormant||!Number.isSafeInteger(q.due)||q.due<0)))throw Error('대숲에서 다시 자라는 줄기 기록을 확인해 주세요.');
}
const cycleOf=s=>!s?.world||!World.areaOpen(s,'lower')?null
 :(s.world.bambooCycle??={year:0,gone:[],dry:[],fallen:[],young:[]});

function ageOne(s,st){
 if(st.dry.length>=CYCLE.DRY_MAX)return;
 const eligible=trunks(s).filter(q=>q.o.a==='bamboo-single.webp'&&(q.o.growthAge??CYCLE.GROW)>=CYCLE.GROW&&
  !st.dry.includes(q.i)&&!st.fallen.some(f=>f.i===q.i));
 const standing=eligible.filter(q=>!st.gone.includes(q.i));
 if(!standing.length){
  const oldest=st.gone.findIndex(id=>eligible.some(q=>q.i===id));
  if(oldest>=0){const [id]=st.gone.splice(oldest,1);standing.push(eligible.find(q=>q.i===id));}
 }
 if(!standing.length)return;
 st.dry.push(standing[Math.floor(hash(st.year*13.7+7.3)*standing.length)].i);
}
// 계절이 끝나면 남은 죽순을 거둔다. 가장 많이 남은 하나만 줄기가 되고 나머지는 땅으로 돌아간다.
function sprout(s,st,cal,now,getFootprints){
 const sh=s.world.bambooShoots;
 if(!sh||shootSeason(cal)||sh.list.every(q=>q.dormant))return;
 const best=sh.list.filter(q=>!q.dormant&&q.U>1e-6).sort((a,b)=>Number(!!b.transplanted)-Number(!!a.transplanted)||b.U-a.U)[0];
 const matureSlot=st.young.length>=CYCLE.YOUNG_MAX?st.young.findIndex(q=>!q.dormant):-1;
 if(best&&st.young.length>=CYCLE.YOUNG_MAX&&matureSlot<0)best.dormant=true;
 if(best&&!best.dormant){
  // 한살이 목록이 가득 차면 자리를 기다리는 줄기는 보존하고, 먼저 선 줄기를 숲에 돌려보낸다.
  if(matureSlot>=0){st.young.splice(matureSlot,1);if(st.gone.length)st.gone.shift();}
  const q={x:best.x,y:best.y,at:now};
  st.young.push(q);
  const boxes=getFootprints?.()??[];
  if(coveredBy(youngRoot(q),boxes))replant(s,boxes);
 }
 const waiting=sh.list.filter(q=>q.dormant&&q.U>1e-6);
 if(waiting.length)sh.list=waiting;
 else delete s.world.bambooShoots;
}
// A low stone basin catches the spout's water; the cup and the basin are separate volumes.
const SPRING=Object.freeze({id:'bamboo-stone-spring',name:'대나무 물받이',x:layout?1.693:1.905,y:layout?-1.111:-2.09,
 drinkX:layout?1.577:1.789,drinkY:layout?-1.088:-2.067,width:.32,cup:1.6,flow:.053});
const isSpring=id=>id===SPRING.id;
const springCapacity=s=>Objects().capacity(s,'spring');
const springFootprint=q=>({id:SPRING.id,x0:q.x-.146,x1:q.x+.146,y0:q.y-.079,y1:q.y+.015});
function springObject(s,point=s.world?.bambooSpring){
 if(!s.world?.lowerScrollPreview)return null;
 const {x=SPRING.x,y=SPRING.y,flip=false,stored=false}=point??{};
 const drinkX=x+(SPRING.drinkX-SPRING.x)*(flip?-1:1),drinkY=y+(SPRING.drinkY-SPRING.y);
 return {...SPRING,x,y,flip,stored,drinkX,drinkY,capacity:springCapacity(s)};
}
function springSite(s){
 const q=springObject(s);
 return q&&!q.stored&&World.areaContains(s,q)&&World.inside(s,q,World.accessTravel(s))&&World.travelSite(s,q)?q:null;
}
const spring=s=>springSite(s)?s.world.bambooSpring??null:null;
const springState=s=>s.world.bambooSpring??={water:0,cup:0,pouredAt:null};
function springStep(s){
 const site=springSite(s);
 if(!site)return;
 const basin=springState(s);
 // The seep replenishes the pivoting cup from outside the garden's stored water.
 const flow=Math.min(SPRING.flow,SPRING.cup-basin.cup);
 basin.cup+=flow;
 s.ledger.spring=(s.ledger.spring||0)+flow;
 if(basin.cup<SPRING.cup-1e-8)return;
 const kept=Math.min(basin.cup,Math.max(0,site.capacity-basin.water));
 basin.water+=kept;
 s.ledger.outflow=(s.ledger.outflow||0)+basin.cup-kept;
 basin.cup=0;
 basin.pouredAt=s.worldTick;
}
function validateSpring(s){
 const basin=s.world?.bambooSpring;
 if(basin===undefined)return;
 if(!basin||!Number.isFinite(basin.water)||basin.water<0||basin.water>springCapacity(s)+1e-8||
  !Number.isFinite(basin.cup)||basin.cup<0||basin.cup>SPRING.cup+1e-8||
  ((basin.x!==undefined||basin.y!==undefined)&&!World.inside(s,basin,World.travelBounds(World.withOwnedAreas(s))))||
  (basin.flip!==undefined&&typeof basin.flip!=='boolean')||(basin.stored!==undefined&&basin.stored!==true)||
  basin.pouredAt!==null&&(!Number.isSafeInteger(basin.pouredAt)||basin.pouredAt<0||basin.pouredAt>s.worldTick))
  throw Error('대숲 물자리 기록을 확인해 주세요.');
}
function fallDryCulm(s,i,event,cause){
 const st=cycleOf(s),index=st?.dry.indexOf(i)??-1;
 if(index<0)return null;
 const o=trunks(s).find(q=>q.i===i)?.o;
 if(cause==='dudeogi'&&!o)return null;
 st.dry.splice(index,1);
 const q={i,at:clock(Env().calendar(s)),fallTick:s.worldTick,x:o?.x??0,y:o?.y??Y0,U:0,W:0,water:0,seep:0};
 if(cause==='dudeogi')q.cause=cause;
 st.fallen.push(q);
 event?.(s,'world',cause==='dudeogi'?'두덕이가 몸을 비비다 마른 대나무를 꺾었어요.':
  World.REGION_NAMES.lower+'에서 강풍에 늙은 대나무가 꺾였어요.',
  {region:'lower',viewPoint:{x:q.x,y:q.y},...(cause==='dudeogi'?{activity:'dudeogi-snap'}:{})});
 return q;
}
function cycleStep(s,getFootprints,event){
 springStep(s);
 const st=cycleOf(s);
 if(!st)return;
 for(const q of Object.values(regrowth(s)??{}))if(!q.dormant&&q.age<CYCLE.GROW)q.age++;
 const cal=Env().calendar(s),now=clock(cal);
 spawnShoots(s,getFootprints,cal);
 const tick=s.worldTick;
 const forageDue=World.BambooFerns.all(s).some(p=>!p.stored&&p.regrowAt===tick)||
  seasonalShoots(s,cal).some(q=>q.foraged?.at===tick);
 if(forageDue||tick%60===0&&hasPending(s))replant(s,getFootprints?.()??[],cal);
 if(st.year!==cal.year){
  const first=!st.year;
  st.year=cal.year;
  if(!first)ageOne(s,st);          // 처음 들어온 해에는 아직 아무도 늙지 않는다
 }
 if((s.weather?.wind??0)>=CYCLE.WIND&&st.dry.length)fallDryCulm(s,st.dry[0],event);
 const E=Env(),rain=E.precipitation(s,'rain'),wet=rain>0||['rain','fog','snow'].includes(s.weather?.kind);
 for(const q of st.fallen){
  // 삭는 동안 밑동에 거름이 배어 나온다. 이미 배어 나온 양(seep)과 남은 양(U)을 따로 센다.
  if(q.x===undefined){
   const o=regrowth(s)?.[q.i]??catalogueTrunks.find(z=>z.i===q.i)?.o;
   q.x=o?.x??0;q.y=o?.y??Y0;
  }
  q.U??=0;q.W=0;q.water??=0;q.seep??=0;
  const run=clamp((now-q.at)/CYCLE.ROT);
  // 거름은 마지막 단계에서만 모인다. 한 줄기에 한 곳이고, 그 자리가 곧 친구가 먹는 자리다.
  const want=run<=LOG.COMPOST?0:LOG.U*clamp((run-LOG.COMPOST)/(1-LOG.COMPOST));
  if(want>q.seep+1e-9){
   if(q.seep===0)event?.(s,'world',World.REGION_NAMES.lower+'의 쓰러진 대나무 밑동에 거름이 모이기 시작했어요.',
    {region:'lower',viewPoint:{x:q.x,y:q.y}});
   q.U=Math.min(LOG.U,q.U+(want-q.seep));
   q.seep=want;
  }
  // 끊어진 마디가 그릇이 된다. 비에 고이고 맑은 날 마른다. 삭아 내리면 그릇이 사라진다.
  if(run>LOG.WET){
   if(q.water>0){s.ledger.outflow=(s.ledger.outflow||0)+q.water;q.water=0;}
  }else if(rain>0){
   const n=Math.min(LOG.CATCH*rain,LOG.W-q.water);
   if(n>0){q.water+=n;s.ledger.rain+=n;}
  }else if(!wet&&q.water>0){
   // 마디 안은 좁고 그늘져 잘 마르지 않는다. 습지 웅덩이와 같은 느린 속도를 쓴다.
   const n=Math.min(LOG.EVAP,q.water);
   if(n>0){q.water-=n;s.ledger.evaporation+=n;}
  }
 }
 for(let i=st.fallen.length-1;i>=0;i--)if(now-st.fallen[i].at>=CYCLE.ROT){
  const rest=st.fallen[i].water||0;
  if(rest>0)s.ledger.outflow=(s.ledger.outflow||0)+rest;
  st.gone.push(st.fallen[i].i);
  st.fallen.splice(i,1);
 }
 while(st.gone.length>CYCLE.GONE_MAX)st.gone.shift();
 sprout(s,st,cal,now,getFootprints);
}
/* 렌더가 읽는 지금의 단계. fallen 값은 삭아 가며 옅어지는 불투명도다. */
/* 지금 누워 있는 줄기들. 저장된 항목을 그대로 돌려주므로 먹으면 그만큼 줄어든다. */
/* 지금 누워 있는 줄기들. 저장된 항목을 그대로 돌려주므로 먹으면 그만큼 줄어든다.
   run 은 삭아 가는 진행률(0~1), stage 는 그릴 단계, flip 은 줄기가 누운 쪽이다.
   그루터기는 늘 (x,y) 자리에 있고, 거름도 그 줄기 하나에 한 곳뿐이다. */
function logs(s){
 const st=s?.world?.bambooCycle;
 if(!st||!World.areaOpen(s,'lower'))return [];
 const now=clock(Env().calendar(s));
 return st.fallen.filter(q=>Number.isFinite(q.x)&&Number.isFinite(q.y)).map(q=>{
  const run=clamp((now-q.at)/CYCLE.ROT);
  return Object.assign(q,{id:'bamboo-log-'+q.i,run,
   stage:STAGE[Math.min(STAGE.length-1,Math.floor(run*STAGE.length))],
   flip:q.x>1.55});   // 맵 오른쪽에 선 줄기는 왼쪽으로 눕는다
 });
}
// 거름에 다가서는 자리. 그루터기에서 줄기가 누운 쪽으로 떨어져 있다.
function compostSpot(q){
 const c=Decay().contact;
 return {x:q.x+(q.flip?-c.x:c.x),y:q.y+c.y};
}
const log=(s,id)=>logs(s).find(q=>q.id===id)||null;
// 현장 조합(field-craft.js)이 쓰러진 대의 삭은 정도를 읽는다. 기록은 바꾸지 않는다.
const cycleClock=s=>clock(Env().calendar(s));
function stormReturnWeather(s){
 const E=Env();
 return s.weather.wind<28&&!s.environment.storm&&E.precipitation(s,'rain')+E.precipitation(s,'snow')<.04;
}
function stormLogs(s){
 return logs(s).filter(q=>q.cause!=='dudeogi'&&q.fallTick!==undefined&&s.worldTick-q.fallTick<=STORM_RETURN_WINDOW&&q.run<.25);
}
function stormPathBounds(logs){
 return logs.map(q=>{
  const end=q.x+(q.flip?-.32:.32);
  return {left:Math.min(q.x,end)-.021,right:Math.max(q.x,end)+.021,top:q.y-.04,bottom:q.y+.031};
 });
}
// 물 수지에 더해지는 양. 줄기가 삭아 사라질 때 남은 물은 흙으로 돌아간다.
const water=s=>{
 const basin=s?.world?.bambooSpring;
 return (s?.world?.bambooCycle?.fallen??[]).reduce((n,q)=>n+(q.water||0),0)+(basin?.water??0)+(basin?.cup??0);
};
function culmState(s){
 const st=s?.world?.bambooCycle;
 if(!st||!World.areaOpen(s,'lower'))return EMPTY;
 const now=clock(Env().calendar(s));
 return {
  gone:new Set(st.gone),
  dry:new Set(st.dry),
  // 쓰러진 줄기: 삭아 가는 진행률과 그릴 단계, 누운 쪽, 쓰러진 뒤 흐른 시간
  fallen:new Map(st.fallen.map(q=>{
   const run=clamp((now-q.at)/CYCLE.ROT);
   return [q.i,{id:'bamboo-log-'+q.i,at:q.at,run,since:now-q.at,flip:q.x>1.55,
    stage:Math.min(STAGE.length-1,Math.floor(run*STAGE.length)),
    U:q.U??0,x:q.x,y:q.y}];
  })),
  // 죽순 자리보다 반 뼘 앞으로 내어 세운다. 어린 줄기는 빛이 드는 쪽으로 돋고,
  // 그래야 뒤에 선 굵은 줄기에 묻히지 않는다.
  young:st.young.filter(q=>!q.dormant).map(q=>({...youngRoot(q),form:shootForm(q),
   size:CYCLE.YOUNG_MIN+(1-CYCLE.YOUNG_MIN)*clamp((now-q.at)/CYCLE.GROW)}))
 };
}
function validateCycle(s){
 const st=s?.world?.bambooCycle;
 if(st===undefined)return;
 const idx=v=>Number.isSafeInteger(v)&&v>=0&&v<4096;
 const when=v=>Number.isFinite(v)&&v>=0&&v<1e9;
 if(!st||typeof st!=='object'||!Number.isSafeInteger(st.year)||st.year<0||
  !Array.isArray(st.gone)||st.gone.length>CYCLE.GONE_MAX||!st.gone.every(idx)||
  !Array.isArray(st.dry)||st.dry.length>8||!st.dry.every(idx)||
  !Array.isArray(st.fallen)||st.fallen.length>8||
  !st.fallen.every(q=>q&&typeof q==='object'&&idx(q.i)&&when(q.at)&&
   (q.x===undefined||Number.isFinite(q.x)&&Number.isFinite(q.y))&&
   (q.fallTick===undefined||Number.isSafeInteger(q.fallTick)&&q.fallTick>=0&&q.fallTick<=s.worldTick)&&
   (q.cause===undefined||q.cause==='dudeogi'&&q.fallTick!==undefined)&&
   (q.lookedAt===undefined||q.fallTick!==undefined&&Number.isSafeInteger(q.lookedAt)&&q.lookedAt>=q.fallTick&&q.lookedAt<=s.worldTick)&&
   (q.U===undefined||Number.isFinite(q.U)&&q.U>=0&&q.U<=LOG.U+1e-9)&&
   (q.W===undefined||q.W===0)&&
   (q.water===undefined||Number.isFinite(q.water)&&q.water>=0&&q.water<=LOG.W+1e-9)&&
   (q.seep===undefined||Number.isFinite(q.seep)&&q.seep>=0&&q.seep<=LOG.U+1e-9))||
  !Array.isArray(st.young)||st.young.length>CYCLE.YOUNG_MAX||
  !st.young.every(q=>q&&typeof q==='object'&&Number.isFinite(q.x)&&Number.isFinite(q.y)&&when(q.at)&&
   (q.form===undefined||Number.isInteger(q.form)&&q.form>=0&&q.form<12)&&
   (q.dormant===undefined||q.dormant===true)))
  throw Error('대숲 줄기 기록을 확인해 주세요.');
}

/* 바람 차폐: 밀생은 트인 곳 풍속의 35~50%, 성긴 가장자리는 65~85%가 되게 한다.
   국소 풍속에 한 번만 곱해지며, 위도 보정에는 영향을 주지 않는다. */
/* 1.3.107 반그늘: 줄기가 빽빽할수록 그늘이 짙다. 공터 가운데는 하늘이 열려 그늘이 거의 없지만,
   공터를 둘러싼 높은 벽이 북쪽 가장자리의 쉼 자리에는 하루 내내 그늘을 드리운다. */
const SHADE_MAX=.56;
// Index the unedited forest once. Only nearby roots and the relatively few edited rows
// affect an environmental query. A move, a cut and regrowth all change the same canopy.
const canopyCells=new Map(),cell=(x,y)=>x+64*y;
for(const {o} of nativeTrunks){
 const key=cell(Math.floor(o.x/.39),Math.floor(o.y/.25));
 if(!canopyCells.has(key))canopyCells.set(key,[]);
 canopyCells.get(key).push(o);
}
function canopy(s,p){
 const life=s.world.bambooCycle,rows=regrowth(s);
 const cx=Math.floor(p.x/.39),cy=Math.floor(p.y/.25);
 const live=id=>!life||!life.gone.includes(id)&&!life.fallen.some(f=>f.i===id);
 const weight=q=>{
  const dx=q.x-p.x,dy=(q.y-p.y)*1.6;
  return Math.max(0,1-(dx*dx+dy*dy)/.15)**2;
 };
 let base=0,total=0;
 for(let x=cx-1;x<=cx+1;x++)for(let y=cy-1;y<=cy+1;y++){
  const group=canopyCells.get(cell(x,y));
  if(!group)continue;
  for(const o of group){
   if(s.world.openPlanting&&!openIds.has(o.id))continue;
   const w=weight(o);base+=w;
   if(!rows?.[o.id]&&live(o.id))total+=w;
  }
 }
 if(rows)for(const i in rows){
  const r=rows[i];
  if(!r.dormant&&live(+i))total+=weight(r)*clamp(r.age/CYCLE.GROW);
 }
 if(life?.young.length){
  const now=cycleClock(s);
  for(const q of life.young)if(!q.dormant)total+=weight(youngRoot(q))*(.12+.88*clamp((now-q.at)/CYCLE.GROW));
 }
 const natural=density(p.x,p.y);
 return clamp(natural*Math.min(1,total/Math.max(.22,base))+.17*Math.max(0,total-base));
}
function shade(s,p){
 const benchShade=p&&seatedBench(s,p)?.id===ROCK_BENCH ? .44 : 0;
 if(!p||!World.areaOpen(s,'lower')||p.y<Y0-.02||p.y>Y1+.02)return benchShade;
 let v=Math.pow(canopy(s,p),.8)*SHADE_MAX;
 const r=Math.hypot((p.x-REST.x)/(REST_CLEAR.rx*1.25),(p.y-REST.y)/(REST_CLEAR.ry*1.25));
 if(r<1)v=Math.max(v,.42*(1-r*r*.30));
 return clamp(Math.max(v,benchShade),0,SHADE_MAX);
}
const restSpot=s=>World.areaOpen(s,'lower')?{x:REST.x,y:REST.y}:null;
function windCover(s,p){
 if(!p||!World.areaOpen(s,'lower'))return 0;
 const d=canopy(s,p);
 if(d<=0)return 0;
 return clamp(Math.pow(d,.7)*.62,0,.62);
}

const inside=p=>World.inside(null,p,World.BAMBOO_BAND);
const clearing=()=>CLEARING;

return {VARIANTS,shootForm,cycleOf,YOUNG_ROOT_OFFSET,Y0,Y1,ENTRY_END,DENSE_END,CLEARING,REST,REST_CLEAR,SHOOT_U,density,culms,shootList,
 liveShoots,spawnShoots,shoot,forageShoot,shootGrowth,isShoot,shootSeason,validateShoots,windCover,shade,restSpot,SHADE_MAX,inside,clearing,hash,
 CYCLE,LOG,SPRING,isSpring,springFootprint,spring,springState,springObject,springSite,validateSpring,cycleStep,culmState,validateCycle,trunks,dryCulms,fallDryCulm,
 stems,cycleClock,ROT_SECONDS:CYCLE.ROT,replant,REGROW_DELAY,REGROW_GAP,hasPending,validateReplants,logs,log,stormLogs,stormPathBounds,stormReturnWeather,water,isLog,compostSpot,STAGE,trailX,
 EAVES,ROCK_BENCH,benchDesign,isBench,benchPose,benchRecords,seedBenches,benchSites,benchFootprint,benchPlantSpace,benchSeats,benchWalls,
 validateBenches,seatedBench,lightRain,eavesTips};
});
