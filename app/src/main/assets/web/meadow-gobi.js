(function(root,factory){
 const api=typeof module==='object'?factory(require('./world.js'),require('./environment.js'),require('./spatial.js'),require('./meadow-puddles.js'),require('./fortress-ruins.js')):
  factory(root.ForestWorld,root.ForestEnvironment,root.ForestSpace,root.ForestMeadowPuddles,root.ForestFortressRuins);
 if(typeof module==='object')module.exports=api;else root.ForestMeadowGobi=api;
})(globalThis,function(World,Env,Space,Puddles,Ruins){
'use strict';

// 도감 항목. 조건은 숫자가 아니라 풍경으로 적는다(시냇가 카탈로그와 같은 형식).
const CATALOG=Object.freeze({
 'wind-gobi':Object.freeze({
  name:'더피',classification:'Osmunda 계열 · 고비과(양치식물)',art:'assets/forest/dex/wind-gobi.png',
  text:'바람들판의 억새 사이에서 흙을 파고 있는 더피를 만났어요.',
  guide:'억새밭에 다섯이 살아요. 촉촉한 흙에 몸을 묻고 물과 양분을 모은 뒤, 나온 자리에 작은 양분더미를 남겨요. 친구들이 와서 그 더미를 먹어요. 가까이 사는 더피끼리는 둥글게 돌며 잎을 살랑여요.',
  absent:'지금은 흙 속에 들어가 있어요. 잎 끝만 땅 위에 남아 있어요.'
 })
});
// 몸이 읽히는 문턱. scene.js가 depth<.994일 때만 몸통을 그리고, 그 직전에는 눈만 남는다.
const VISIBLE_DEPTH=.9;
const HOMES=Object.freeze([
 {x:1.09,y:3.37},{x:1.80,y:3.49},{x:.98,y:3.77},{x:2.12,y:3.84},{x:1.16,y:World.layout?3.92:4.42}
]);
const RINGS=[0,.12,.24,.40,.58], MAX_PILES=4, PILE_LIFE=Env.DAY_SECONDS, PILE_SETTLING=600;
const LEGACY_LIFE=500, LEGACY_SETTLING=300, HARVEST_GAP=125;
const ANT_GAP=85, BONUS_AMOUNT=1.20, AID_AGE=85;
const Grass=()=>typeof module==='object'?require('./silvergrass.js'):globalThis.ForestSilvergrass;
const WATCH_SECONDS=4, WATCH_GAP=100;
const BODY_PAD=.018;
const clamp=(x,min=0,max=1)=>Math.max(min,Math.min(max,x));
const lerp=(a,b,t)=>a+(b-a)*t;
const smooth=t=>t*t*(3-2*t);
const point=p=>({x:p.x,y:p.y});
const faceAlong=(dx,previous)=>Math.abs(dx)>1e-6?Math.sign(dx):previous;
const state=s=>s.world?.meadowGobi;
const isPile=id=>typeof id==='string'&&/^gobi-soil-[1-9]\d*$/.test(id);
function active(s){
 const g=state(s);
 return g&&g.layout===s.layoutRevision&&World.areaOpen(s,'meadow')?g:null;
}
const piles=s=>active(s)?.mounds??[];
const pile=(s,id)=>piles(s).find(p=>p.id===id);
const hasPile=(s,id)=>state(s)?.mounds.some(p=>p.id===id);
const dist=Space.distance;
const moundLifetime=p=>p.until-p.born;
const moundSettling=p=>moundLifetime(p)===LEGACY_LIFE?LEGACY_SETTLING:PILE_SETTLING;
const moundFullness=p=>clamp(p.U/(moundLifetime(p)===LEGACY_LIFE?1.55:2.7));
const drySpell=s=>s.climate.H<44&&Env.precipitation(s,'rain')<.1;
const thawedRim=s=>Env.season(s)==='winter'&&Env.timeKey(s)==='noon'&&
 s.weather.kind==='sun'&&s.weather.wind<40&&s.climate.T>=34;
/* 1.3.165: 흙이 어는 것과 고인 물이 어는 것은 다른 일이다. 웅덩이는 절반쯤 얼어야 못 마시지만
   (FREEZE_LIMIT .55) 흙은 수분이 적어 더 쉽게 언다. 흙은 겨울 진행도만 보던 예전 기준을 그대로 쓴다. */
const SOIL_FREEZE=.30;
const frozenGround=s=>World.streamIce(s)>=SOIL_FREEZE;
const soilFrozen=s=>frozenGround(s)&&!thawedRim(s);

function roll(g){
 let n=g.seed;
 n^=n<<13;n^=n>>>17;n^=n<<5;
 g.seed=n>>>0;
 return g.seed/4294967296;
}

function onLand(s,p,obs,basins){
 return p.x>World.MAP_SIDES.x0+.12&&p.x<World.MAP_SIDES.x1-.12&&
  p.y>World.SOUTH_STREAM.end+.06&&p.y<World.SOUTH_SCROLL_END-.11&&
  Space.walkable(s,p,null,null,obs,BODY_PAD)&&
  !World.inStream(s,p)&&!basins.some(z=>Math.hypot((p.x-z.x)/(z.rx+.025),(p.y-z.y)/(z.ry+.016))<1);
}

function nearby(s,p,obs,basins,accept=()=>true){
 for(const r of RINGS)for(let i=0;i<(r?8:1);i++){
  const a=i*Math.PI/4,q={x:p.x+r*Math.cos(a),y:p.y+r*.63*Math.sin(a)};
  if(onLand(s,q,obs,basins)&&accept(q))return q;
 }
 return null;
}

function routeStep(s,a,goal,obs,basins){
 const range=dist(a,goal);
 if(range<.0001)return false;
 const speed=a.mode==='play'?.092:.062,heading=Math.atan2((goal.y-a.y)*1.6,goal.x-a.x);
 for(const turn of [0,.68,-.68,1.38,-1.38]){
  const step=Math.min(speed,range),angle=heading+turn;
  const q={x:a.x+step*Math.cos(angle),y:a.y+step*Math.sin(angle)/1.6};
  const half={x:(a.x+q.x)*.5,y:(a.y+q.y)*.5};
  if(!onLand(s,q,obs,basins)||!onLand(s,half,obs,basins)||!Space.segment(s,a,q,null,obs))continue;
  a.facing=faceAlong(q.x-a.x,a.facing);
  a.x=q.x;a.y=q.y;
  return true;
 }
 return false;
}

function wetness(s,q,basins){
 const soil=clamp((s.climate.H-48)/48)*.54;
 const rainfall=Env.precipitation(s,'rain')*.48;
 const recent=clamp(1-(s.worldTick-(s.weather.lastRainEnd??-9999))/360)*.23;
 /* 1.3.165: 땅이 젖었는지는 그 자리의 웅덩이를 본다. 남쪽 웅덩이가 겨울에도 물이면 그 둘레 흙도
    마르지 않는다. 흙 자체가 어는지(soilFrozen)는 바람들판 북쪽 기준 그대로 둔다. */
 const frozen=Puddles.frozen(s,q);
 const bank=frozen&&!thawedRim(s)?0:basins.reduce((best,z)=>
  Math.max(best,clamp(1-dist(q,z)/.48)*Math.sqrt(z.water/z.capacity)*.83),0);
 return clamp(soil+rainfall+recent+bank*(frozen?.38:1));
}

function digSpot(s,g,a,obs,basins){
 if(!canForage(s))return null;
 const free=q=>!World.streamFlooded(s,q)&&!g.mounds.some(p=>dist(p,q)<.145)&&
  !g.actors.some(p=>p.id!==a.id&&['dig','down','out'].includes(p.mode)&&dist(p.goal??p,q)<.15);
 const early=s.worldTick+8>=(g.harvest?.last??0)+ANT_GAP;
 for(const aid of [early?g.aid?.ant:null,g.aid?.corona]){
  if(aid&&dist(a,aid)<.52&&free(aid)&&onLand(s,aid,obs,basins)&&wetness(s,aid,basins)>=.23)return point(aid);
 }
 const local=[point(a)];
 for(const b of basins){
  if(dist(a,b)>.72||!b.water)continue;
  local.push({x:b.x+Math.sign(a.x-b.x||1)*(b.rx+.06),y:b.y},
   {x:b.x,y:b.y+Math.sign(a.y-b.y||1)*(b.ry+.068)});
 }
 return local.sort((p,q)=>dist(a,p)-dist(a,q))
  .map(p=>nearby(s,p,obs,basins,q=>dist(a,q)<.52&&free(q)&&wetness(s,q,basins)>=.23))
  .find(Boolean)??null;
}

function change(a,mode,t){
 a.mode=mode;a.since=t;delete a.goal;
}

const canForage=s=>!soilFrozen(s)&&s.climate.T>=27&&Env.precipitation(s,'rain')<.6&&
 (Env.season(s)!=='winter'||Env.timeKey(s)==='noon');
const sleepingTime=(s,a)=>{
 const t=Env.dayTime(s);
 return t>=Env.TIME_START.dusk+14+a.id*8&&t<Env.TIME_START.dawn+a.id*8||
  Env.season(s)==='winter'&&frozenGround(s)&&s.climate.T<20;
};
function bedSpot(s,g,a,obs,basins){
 const free=q=>!World.streamFlooded(s,q)&&!g.mounds.some(p=>dist(p,q)<.13)&&
  !g.actors.some(p=>p!==a&&['bed','sleep'].includes(p.mode)&&dist(p.goal??p,q)<.13);
 const hosts=[World.meadowRuin(s),Ruins.active(s,'fortress-wall')].filter(Boolean);
 const sites=[...hosts.map(host=>({x:host.x+(a.x<host.x?-.25:.25),y:host.y+.13})),HOMES[a.id]]
  .sort((p,q)=>dist(a,p)-dist(a,q));
 for(const site of sites){
  const q=nearby(s,site,obs,basins,p=>dist(a,p)<.55&&free(p));
  if(q)return q;
 }
 return nearby(s,a,obs,basins,free);
}
function restForNight(s,g,a,obs,basins){
 const t=s.worldTick;
 if(a.mode==='sleep')return;
 if(a.mode!=='bed'){
  change(a,'bed',t);
  a.goal=bedSpot(s,g,a,obs,basins)??point(a);a.until=t+12;
 }
 const q=a.goal;
 if(dist(a,q)<.025||t>=a.until||!onLand(s,q,obs,basins)||!routeStep(s,a,q,obs,basins)){
  change(a,'sleep',t);delete a.until;
 }
}

function chooseWalk(s,g,a,obs,basins){
 const home=HOMES[a.id],angle=roll(g)*Math.PI*2,r=.16+roll(g)*.46;
 a.goal=nearby(s,{x:lerp(a.x,home.x,.32)+Math.cos(angle)*r,
  y:lerp(a.y,home.y,.32)+Math.sin(angle)*r*.63},obs,basins)??point(a);
 a.until=s.worldTick+7+Math.floor(roll(g)*8);
}

function circle(meet,slot,t){
 const a=(t-meet.start)*.73+slot*Math.PI*2/meet.ids.length;
 return {x:meet.x+.115*Math.cos(a),y:meet.y+.066*Math.sin(a)};
}

function startPlay(s,g,obs,basins){
 const t=s.worldTick;
 if(g.play||t<g.nextPlay||s.weather.wind>=55||Env.precipitation(s,'rain')>=.6||Env.dayTime(s)>=Env.TIME_START.dusk)return;
 const free=g.actors.filter(a=>a.mode==='roam'&&!sleepingTime(s,a)&&(a.mealLookAt??-10)+2<t);
 const leader=free.length?free[Math.floor(roll(g)*free.length)]:null;
 const partners=leader?free.filter(a=>a!==leader&&dist(a,leader)<1.05).sort((a,b)=>dist(a,leader)-dist(b,leader)):[];
 const size=roll(g)<.12?5:roll(g)<.68?3:2;
 const members=leader?[leader,...partners.slice(0,size-1)]:[];
 const meet=leader&&members.length>=2&&nearby(s,leader,obs,basins,q=>
  [0,1,2,3,4,5,6,7].every(i=>onLand(s,{x:q.x+.13*Math.cos(i*Math.PI/4),y:q.y+.077*Math.sin(i*Math.PI/4)},obs,basins)));
 g.nextPlay=t+(meet?(drySpell(s)?70:35)+Math.floor(roll(g)*22):7);
 if(!meet)return;
 g.play={...meet,ids:members.map(a=>a.id),start:t+6,until:t+17};
 for(const a of members)change(a,'play',t);
}

const dayOf=s=>Math.floor(s.worldTick/Env.DAY_SECONDS);
const stock=g=>g.mounds.reduce((sum,p)=>sum+p.U,0);
const harvestQuota=(s,moisture)=>Env.season(s)==='winter'?1:drySpell(s)||moisture<.38?2:moisture<.53?3:4;
const nearbyAid=(g,kind,q)=>g.aid?.[kind]&&dist(g.aid[kind],q)<.09;
function addMound(s,g,q,amount){
 g.mounds.push({...point(q),id:'gobi-soil-'+g.nextMound++,U:amount,W:0,born:s.worldTick,until:s.worldTick+PILE_LIFE});
}
function emerge(s,g,a,moisture,obs,basins,event){
 change(a,'out',s.worldTick);
 a.until=s.worldTick+2;
 if(!moisture||!canForage(s)||World.streamFlooded(s,a)||g.mounds.length>=MAX_PILES)return;
 const t=s.worldTick,day=dayOf(s),count=g.harvest?.day===day?g.harvest.count:0;
 const since=t-(g.harvest?.last??-HARVEST_GAP),fast=since<HARVEST_GAP&&nearbyAid(g,'ant',a);
 if(count>=harvestQuota(s,moisture)||since<(fast?ANT_GAP:HARVEST_GAP))return;
 const bonus=nearbyAid(g,'corona',a)&&g.aid.bonusDay!==day&&g.mounds.length<MAX_PILES-1&&stock(g)<3&&
  nearby(s,a,obs,basins,q=>dist(a,q)>.145&&dist(a,q)<.30&&
   !g.mounds.some(p=>dist(p,q)<.145)&&!g.actors.some(p=>p!==a&&dist(p,q)<.08)&&Space.segment(s,a,q,null,obs));
 g.harvest={day,count:count+1,last:t};
 addMound(s,g,a,2.4+roll(g)*.6);
 if(nearbyAid(g,'ant',a))delete g.aid.ant;
 if(fast)event?.(s,'gobi-ant-harvest','리들리의 개미가 가져온 묵은 억새 잎 덕에 더피 양분더미가 일찍 생겼어요.',{viewPoint:point(a)});
 if(bonus){
  addMound(s,g,bonus,BONUS_AMOUNT);
  g.aid.bonusDay=day;delete g.aid.corona;
  event?.(s,'gobi-corona-harvest','코로나가 모아 둔 억새 잎으로 더피가 작은 양분더미를 하나 더 만들었어요.',{viewPoint:bonus});
 }
}

function landFeatures(s){
 return {basins:Puddles.active(s),obs:[...Space.obstacles(s).filter(p=>p.type!=='meadow-wall'&&p.id!==Ruins.STEPS),
  ...Ruins.groundObstacles(s,BODY_PAD)]};
}
function aidAllowed(s,g,kind){
 if(!g||!canForage(s)||Env.dayTime(s)>=Env.TIME_START.dusk||s.weather.wind>=45||
    Env.precipitation(s,'rain')+Env.precipitation(s,'snow')>=.25||g.mounds.length>=MAX_PILES||g.aid?.[kind])return false;
 const day=dayOf(s),count=g.harvest?.day===day?g.harvest.count:0;
 if(kind==='ant')return Env.season(s)!=='winter'&&s.weather.kind!=='rain'&&s.weather.kind!=='snow'&&!!g.harvest&&s.worldTick-g.harvest.last>=25&&s.worldTick-g.harvest.last<HARVEST_GAP-6&&
  (!g.aid?.trip)&&count<4;
 return g.aid?.bonusDay!==day&&g.mounds.length<MAX_PILES-1&&stock(g)<3&&count<4;
}
function aidPlan(s,p,kind,land){
 const g=active(s),ant=kind==='ant';
 if(!aidAllowed(s,g,kind)||p.y<World.SOUTH_STREAM.end+.09||p.y>World.SOUTH_SCROLL_END-.12)return null;
 const {obs,basins}=land??landFeatures(s);
 const from=ant?nearby(s,p,obs,basins,q=>dist(p,q)<.14):point(p);
 if(!from)return null;
 const usable=q=>onLand(s,q,obs,basins)&&!World.streamFlooded(s,q)&&
  !g.mounds.some(m=>dist(m,q)<.145)&&wetness(s,q,basins)>=.23;
 const sites=g.actors.filter(a=>dist(from,a)<.65&&!sleepingTime(s,a)&&a.mode==='roam')
  .sort((a,b)=>dist(from,a)-dist(from,b))
  .map(a=>nearby(s,a,obs,basins,q=>dist(a,q)<.30&&usable(q)&&
   (g.harvest?.day!==dayOf(s)||g.harvest.count<harvestQuota(s,wetness(s,q,basins))))).filter(Boolean);
 if(!sites.length)return null;
 const reach=ant?.34:.48;
 const busyLeaf=ant?s.individuals.find(friend=>friend.skill?.k==='meadowRake')?.skill.leaf:g.aid?.trip?.leaf;
 const leaves=Grass().oldLeafSites(s,from,reach).filter(q=>onLand(s,q,obs,basins)&&(!busyLeaf||dist(q,busyLeaf)>.025))
  .sort((a,b)=>dist(from,a)-dist(from,b)).slice(0,6);
 const route=(a,b)=>ant?Space.segment(s,a,b,null,obs)&&[.25,.5,.75].every(u=>
  onLand(s,{x:lerp(a.x,b.x,u),y:lerp(a.y,b.y,u)},obs,basins)):Space.route(s,a,b,p.id,true);
 for(const leaf of leaves)for(const to of sites){
  if(dist(leaf,to)<.12||dist(leaf,to)>reach)continue;
  const side=Math.sign(from.x-leaf.x)||1;
  const spots=ant?[leaf]:[{x:leaf.x+side*.058,y:leaf.y+.018},{x:leaf.x-side*.058,y:leaf.y+.018}];
  const stand=spots.find(q=>onLand(s,q,obs,basins)&&route(from,q)&&route(q,to));
  if(stand)return {from,leaf,stand,to,layout:s.layoutRevision};
 }
 return null;
}
function leaveAid(s,kind,to,event,friend,land){
 const g=active(s),t=s.worldTick;
 if(!aidAllowed(s,g,kind))return false;
 if(kind==='corona'&&(!friend||dist(friend,to)>.035))return false;
 const {obs,basins}=land??landFeatures(s);
 if(!onLand(s,to,obs,basins)||wetness(s,to,basins)<.23||g.mounds.some(q=>dist(q,to)<.145))return false;
 (g.aid??={})[kind]={...point(to),at:t,until:kind==='ant'?g.harvest.last+HARVEST_GAP:t+AID_AGE};
 event?.(s,'gobi-'+kind+'-aid',kind==='ant'?'리들리의 개미가 성체 억새의 묵은 잎을 더피에게 날라 줬어요.':
  '코로나가 성체 억새의 묵은 잎을 모아 더피 옆에 뒀어요.',{viewPoint:point(to),individual:friend?.id});
 return true;
}
function aidStep(s,g,land,held,event){
 const t=s.worldTick;
 if(g.aid){
  for(const kind of ['ant','corona'])if(g.aid[kind]&&(g.aid[kind].until<=t||
   !onLand(s,g.aid[kind],land.obs,land.basins)))delete g.aid[kind];
  const trip=g.aid.trip;
  if(trip){
   if(trip.layout!==s.layoutRevision||trip.host===held||!s.individuals.some(p=>p.id===trip.host&&p.active&&!p.mounted&&dist(p,trip.from)<.72)||
      !canForage(s)||s.weather.wind>=45)delete g.aid.trip;
   else if(t>=trip.end){
    delete g.aid.trip;
    leaveAid(s,'ant',trip.to,event,s.individuals.find(p=>p.id===trip.host),land);
   }
  }
 }
 if(t%6||!aidAllowed(s,g,'ant'))return;
 for(const p of s.individuals){
  if(p.species!=='ridley'||!p.active||p.mounted||p.id===held||p.B<35||p.energy<40)continue;
  const plan=aidPlan(s,p,'ant',land);
  if(!plan)continue;
  const pick=t+Math.max(2,Math.ceil(dist(plan.from,plan.leaf)/.075)),
   end=pick+1+Math.max(2,Math.ceil(dist(plan.leaf,plan.to)/.067));
  if(end>=g.harvest.last+HARVEST_GAP-6)continue;
  (g.aid??={}).trip={...plan,host:p.id,at:t,pick,end};
  break;
 }
}
function aidView(s,time,reduced){
 const aid=active(s)?.aid;
 if(!aid)return {leaves:[],workers:[]};
 const leaves=[aid.ant,aid.corona].filter(q=>q&&(reduced||time-q.at>=.70)),trip=aid.trip,workers=[];
 if(trip&&!reduced)for(const delay of [0,.38]){
  const t=time-delay;
  if(t<trip.at||t>=trip.end)continue;
  const loaded=t>=trip.pick+.35;
  const a=loaded?trip.leaf:trip.from,b=loaded?trip.to:trip.leaf;
  const u=loaded?clamp((t-trip.pick-.35)/(trip.end-trip.pick-.35)):clamp((t-trip.at)/(trip.pick-trip.at));
  workers.push({x:lerp(a.x,b.x,u),y:lerp(a.y,b.y,u)+delay*.024,dir:b.x<a.x?-1:1,loaded});
 }
 return {leaves,workers};
}

function noticeMeal(s,mound){
 const g=active(s),t=s.worldTick;
 if(!g||mound.looked||Number(mound.id.slice('gobi-soil-'.length))%3!==1||t<(g.nextMealLook??0))return;
 const a=g.actors.filter(q=>q.mode==='roam'&&!sleepingTime(s,q)&&dist(q,mound)<.31)
  .sort((p,q)=>dist(p,mound)-dist(q,mound))[0];
 if(!a)return;
 mound.looked=true;g.nextMealLook=t+60;a.mealLookAt=t;
 a.facing=faceAlong(mound.x-a.x,a.facing);
}

function watchPlay(s,p){
 const g=active(s),play=g?.play,t=s.worldTick;
 if(!play||!p.stroll||t<=play.start||t>=play.until||p.y<=World.SOUTH_STREAM.end||s.weather.wind>=35||
  Env.precipitation(s,'rain')+Env.precipitation(s,'snow')>=.05||s.environment.storm)return null;
 let watch=play.watch;
 if(watch){
  if(watch.id!==p.id||watch.layout!==s.layoutRevision||t!==watch.last+1||t>=watch.since+WATCH_SECONDS||
   watch.route!==p.stroll.since||dist(p,watch.spot)>.006)return null;
 }else{
  if(t<(g.nextWatch??0)||play.until-t<WATCH_SECONDS||dist(p,play)<.19||dist(p,play)>.40||
   !Space.walkable(s,p,p.id)||Space.onRock(s,p)||World.inWater(s,p)||World.streamFlooded(s,p)||
   Puddles.active(s).some(z=>Math.hypot((p.x-z.x)/(z.rx+.025),(p.y-z.y)/(z.ry+.018))<1)||
   !Space.segment(s,p,play,p.id))return null;
  const players=play.ids.map(id=>g.actors[id]).filter(a=>a.mode==='play'&&dist(a,play)<.21);
  if(players.length<2)return null;
  players.sort((a,b)=>dist(a,p)-dist(b,p));
  watch=play.watch={id:p.id,spot:point(p),route:p.stroll.since,layout:s.layoutRevision,since:t,last:t,reply:players[0].id};
  g.nextWatch=t+WATCH_GAP;
 }
 watch.last=t;
 const day=Math.floor(t/Env.DAY_SECONDS),finished=t===watch.since+WATCH_SECONDS-1&&g.watchStoryDay!==day;
 if(finished)g.watchStoryDay=day;
 return {point:point(play),since:watch.since,finished};
}

function initialize(s,obs,basins){
 const t=s.worldTick;
 const g={seed:((s.rng.neighbor^0x7389d45b)>>>0)||1,layout:s.layoutRevision,nextPlay:t+5,nextMound:1,
  mounds:[],actors:[]};
 for(const [id,home] of HOMES.entries()){
  const origin=nearby(s,home,obs,basins,q=>!g.actors.some(a=>dist(a,q)<.10))??home;
  g.actors.push({...origin,id,facing:id%2?1:-1,mode:'roam',since:t,feedAt:t+16+id*8,water:.40,nutrition:.40});
 }
 return g;
}

function step(s,{held,event}={}){
 if(!World.areaOpen(s,'meadow'))return;
 const t=s.worldTick,land=landFeatures(s),{obs,basins}=land;
 const g=s.world.meadowGobi??=initialize(s,obs,basins);
 const carriedSources=new Set(s.individuals.map(p=>p.bundleTrip).filter(t=>isPile(t?.source)&&
  (t.phase==='carry'||t.phase==='drop')).map(t=>t.source));
 let settledSoils;
 g.mounds=g.mounds.filter(p=>{
  if(g.layout!==s.layoutRevision&&!onLand(s,p,obs,basins))return false;
  const eatenThrough=p.U<=1e-8;
  if(!eatenThrough&&t<p.until){
   const start=p.until-moundSettling(p),previous=Math.max(start,p.settledAt??p.born);
   if(t>previous){
    // Scale the stock left after any meals so skipped ticks and a resumed save settle by the same fraction.
    p.U*=(p.until-t)/(p.until-previous);
    p.settledAt=t;
   }
   if(p.U>1e-8)return true;
  }
  // An empty but live mound can still receive a lunch returned on an interrupted walk.
  if(t<p.until&&carriedSources.has(p.id))return true;
  if(p.lastEatenAt!==undefined&&(!soilFrozen(s)||Env.season(s)==='spring')&&onLand(s,p,obs,basins)&&
     !World.streamFlooded(s,p)&&wetness(s,p,basins)>=.23){
   const worldTick=eatenThrough?p.lastEatenAt:Math.min(p.until,t);
   const {year}=Env.calendar({worldTick,environment:s.environment});
   (settledSoils??=[]).push({...point(p),year});
  }
  return false;
 });
 g.layout=s.layoutRevision;
 aidStep(s,g,land,held,event);
 if(g.play&&(t>=g.play.until||s.weather.wind>=55||Env.precipitation(s,'rain')>=.6||Env.dayTime(s)>=Env.TIME_START.night||
  g.play.ids.some(id=>sleepingTime(s,g.actors[id]))))delete g.play;
 startPlay(s,g,obs,basins);
 for(const a of g.actors){
  a.from=point(a);
  if(!onLand(s,a,obs,basins)){
   const q=nearby(s,a,obs,basins)??nearby(s,HOMES[a.id],obs,basins);
   if(!q)continue;
   Object.assign(a,q,{from:q});change(a,'roam',t);
  }
  if(sleepingTime(s,a)&&!(a.mode==='down'&&Env.dayTime(s)<Env.TIME_START.night&&canForage(s))){
   restForNight(s,g,a,obs,basins);continue;
  }
  if(a.mode==='sleep'){
   change(a,'wake',t);a.until=t+2;a.feedAt=Math.max(a.feedAt,t+4+a.id*3);continue;
  }
  if(a.mode==='bed')change(a,'roam',t);
  if(a.mode==='roam'&&t<(a.mealLookAt??-10)+2)continue;
  if(a.mode==='play'){
   if(g.play?.ids.includes(a.id)){
    const slot=g.play.ids.indexOf(a.id);
    const watch=g.play.watch;
    if(watch?.reply===a.id&&watch.layout===s.layoutRevision&&watch.last===t-1&&t<=watch.since+2){
     a.facing=faceAlong(watch.spot.x-a.x,a.facing);continue;
    }
    routeStep(s,a,circle(g.play,slot,Math.max(t,g.play.start)),obs,basins);
    continue;
   }
   change(a,'roam',t);
  }
  if(a.mode==='dig'){
   if(!onLand(s,a.goal,obs,basins)||t>=a.until){
    change(a,'roam',t);a.feedAt=t+12;
   }else{
    routeStep(s,a,a.goal,obs,basins);
    if(dist(a,a.goal)<.018){change(a,'down',t);a.until=t+8;}
    continue;
   }
  }
  if(a.mode==='down'){
   const moisture=wetness(s,a,basins);
   if(moisture<.18||soilFrozen(s)||s.climate.T<27){
    emerge(s,g,a,0,obs,basins,event);a.feedAt=t+15;
   }else if(t>a.since){
    a.water=clamp(a.water+.126*moisture+.060);
    a.nutrition=clamp(a.nutrition+.115);
    if(t>=a.until){emerge(s,g,a,moisture,obs,basins,event);a.feedAt=t+42+Math.floor(roll(g)*28);}
   }
   continue;
  }
  if(a.mode==='out'||a.mode==='wake'){
   if(t<a.until)continue;
   change(a,'roam',t);
  }
  a.water=clamp(a.water-.011);
  a.nutrition=clamp(a.nutrition-.009);
  if(t>=a.feedAt&&(a.water<.58||a.nutrition<.57)){
   const q=digSpot(s,g,a,obs,basins);
   if(q){
    change(a,'dig',t);a.goal=q;a.until=t+14;
    continue;
   }
   a.feedAt=t+10+Math.floor(roll(g)*6);
  }
  if(!a.goal||t>=a.until||dist(a,a.goal)<.025)chooseWalk(s,g,a,obs,basins);
  routeStep(s,a,a.goal,obs,basins);
 }
 return settledSoils;
}

function validateAid(s,g){
 const aid=g.aid,t=s.worldTick;
 if(aid===undefined)return true;
 const tick=n=>Number.isSafeInteger(n)&&n>=0;
 const point=q=>q&&Number.isFinite(q.x)&&Number.isFinite(q.y)&&q.y>World.SOUTH_STREAM.end&&q.y<World.SOUTH_SCROLL_END;
 const packed=q=>q===undefined||point(q)&&tick(q.at)&&q.at<=t&&tick(q.until)&&q.until>q.at&&q.until-q.at<=HARVEST_GAP;
 const trip=aid?.trip;
 return !!aid&&packed(aid.ant)&&packed(aid.corona)&&(aid.bonusDay===undefined||tick(aid.bonusDay)&&aid.bonusDay<=dayOf(s))&&
  (trip===undefined||trip&&[trip.from,trip.leaf,trip.to].every(point)&&typeof trip.host==='string'&&
   tick(trip.layout)&&trip.layout<=s.layoutRevision&&tick(trip.at)&&trip.at<=t&&tick(trip.pick)&&tick(trip.end)&&
   trip.at<trip.pick&&trip.pick<trip.end&&trip.end-trip.at<=20);
}
function validate(s){
 const g=state(s);
 if(!g)return;
 const finite=p=>!!p&&Number.isFinite(p.x)&&Number.isFinite(p.y);
 const tick=n=>Number.isSafeInteger(n)&&n>=0;
 if(!validateAid(s,g)||!Array.isArray(g.actors)||g.actors.length!==HOMES.length||!Array.isArray(g.mounds)||
  g.mounds.length>6||g.mounds.length>MAX_PILES&&g.mounds.some(p=>!p||moundLifetime(p)!==LEGACY_LIFE)||
  !tick(g.nextMound)||!tick(g.nextPlay)||!tick(g.layout)||!tick(g.seed)||!g.seed||
  (g.nextMealLook!==undefined&&!tick(g.nextMealLook))||
  (g.nextWatch!==undefined&&!tick(g.nextWatch))||
  (g.watchStoryDay!==undefined&&(!tick(g.watchStoryDay)||g.watchStoryDay>Math.floor(s.worldTick/Env.DAY_SECONDS)))||
  (g.harvest!==undefined&&(!g.harvest||!tick(g.harvest.day)||!tick(g.harvest.last)||g.harvest.last>s.worldTick||
   g.harvest.day!==Math.floor(g.harvest.last/Env.DAY_SECONDS)||![1,2,3,4].includes(g.harvest.count)))||
  g.actors.some((a,i)=>!a||a.id!==i||!finite(a)||!['roam','play','dig','down','out','bed','sleep','wake'].includes(a.mode)||
   ![-1,1].includes(a.facing)||!tick(a.since)||!tick(a.feedAt)||(a.until!=null&&!tick(a.until))||
   (a.mealLookAt!==undefined&&(!tick(a.mealLookAt)||a.mealLookAt>s.worldTick))||
   (a.from!=null&&!finite(a.from))||(a.goal!=null&&!finite(a.goal))||(['dig','bed'].includes(a.mode)&&!a.goal)||
   ![a.water,a.nutrition].every(x=>Number.isFinite(x)&&x>=0&&x<=1))||
  g.mounds.some(p=>!finite(p)||!isPile(p.id)||!tick(p.born)||!tick(p.until)||![LEGACY_LIFE,PILE_LIFE].includes(moundLifetime(p))||
   (p.settledAt!=null&&(!tick(p.settledAt)||p.settledAt<=p.until-moundSettling(p)||p.settledAt>=p.until))||
   (p.looked!==undefined&&p.looked!==true)||
   (p.lastEatenAt!==undefined&&(!tick(p.lastEatenAt)||p.lastEatenAt<p.born||p.lastEatenAt>=p.until||p.lastEatenAt>s.worldTick))||
   !Number.isFinite(p.U)||p.U<0||p.U>(moundLifetime(p)===LEGACY_LIFE?1.8:3)||p.W!==0)||
  new Set(g.mounds.map(p=>p.id)).size!==g.mounds.length||
  g.play&&(!finite(g.play)||!tick(g.play.start)||!tick(g.play.until)||!Array.isArray(g.play.ids)||
   g.play.ids.length<2||g.play.ids.some(i=>!g.actors[i])||new Set(g.play.ids).size!==g.play.ids.length||
   g.play.watch!==undefined&&(!g.play.watch||typeof g.play.watch.id!=='string'||!finite(g.play.watch.spot)||
    !tick(g.play.watch.route)||!tick(g.play.watch.layout)||!tick(g.play.watch.since)||!tick(g.play.watch.last)||
    g.play.watch.since<g.play.start||g.play.watch.last<g.play.watch.since||g.play.watch.last>=g.play.until||
    g.play.watch.last>s.worldTick||g.play.watch.layout>s.layoutRevision||
    !g.play.ids.includes(g.play.watch.reply))))
  throw Error('억새숲 더피 기록을 확인해 주세요.');
}

function playFlutter(play,a,time){
 if(!play||a.mode!=='play')return 0;
 const slot=play.ids.indexOf(a.id),count=play.ids.length;
 if(slot<0)return 0;
 // One leaf ripples, then a nearby playmate answers a moment later.
 const lead=play.start%count,turn=(slot+count-lead)%count;
 if(turn>1)return 0;
 const start=play.start+1.15+(play.start%4)*.22+turn*2.1;
 const u=(time-start)/1.8;
 if(u<=0||u>=1)return 0;
 return Math.sin(Math.PI*u)**2*Math.sin(Math.PI*3.3*u)*.27;
}

function poses(s,time,reduced){
 const g=active(s);
 if(!g)return [];
 const fraction=reduced?1:clamp(time-s.worldTick);
 return g.actors.map(a=>{
  const from=a.from??a,moving=dist(a,from)>.006,phase=time*2.8+a.id*.27;
  const age=time-a.since,settle=reduced?1:smooth(clamp(age/1.5));
  const fold=a.mode==='sleep'?settle:a.mode==='wake'?1-settle:0;
  const depth=a.mode==='down'?(reduced?1:smooth(clamp(age/1.06))):a.mode==='out'?(reduced?0:1-smooth(clamp(age/1.23))):fold;
  const hop=moving&&!reduced&&!depth?Math.pow(Math.max(0,Math.sin(phase*Math.PI*2)),1.35)*(a.mode==='play'?5.9:3.6):0;
  const glance=(time-(a.mealLookAt??-10))/1.7;
  const looking=a.mode==='roam'&&glance>=0&&glance<1;
  const reply=looking?Math.sin(Math.PI*glance)**2*Math.sin(Math.PI*3.2*glance)*.28:0;
  const watch=g.play?.watch,watchAge=(time-(watch?.since??-10)-1)/1.45;
  const watchReply=watch?.layout===s.layoutRevision&&watch.last===s.worldTick&&watchAge>0&&watchAge<1;
  const groupFlutter=watchReply?(watch.reply===a.id?Math.sin(Math.PI*watchAge)**2*Math.sin(3*Math.PI*watchAge)*.32:0):playFlutter(g.play,a,time);
  return {id:a.id,x:lerp(from.x,a.x,fraction),y:lerp(from.y,a.y,fraction),depth,
   face:looking?a.facing:faceAlong(a.x-from.x,a.facing),hop,fold,sway:reduced?0:Math.sin(phase*Math.PI)*(.065+hop*.017)*(1-fold*.86),
   flutter:reduced?0:groupFlutter+reply,
   scatter:reduced?0:['down','out'].includes(a.mode)?Math.sin(clamp(age/1.35)*Math.PI):0};
 });
}

return {step,validate,isPile,piles,pile,hasPile,poses,moundFullness,noticeMeal,watchPlay,aidPlan,leaveAid,aidView,CATALOG,HOMES,VISIBLE_DEPTH};
});
