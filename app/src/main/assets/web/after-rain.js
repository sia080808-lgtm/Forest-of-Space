(function(root,factory){
 const api=factory(name=>typeof module==='object'?require('./'+name+'.js'):root[{
  environment:'ForestEnvironment',vitals:'ForestVitals',spatial:'ForestSpace',shelter:'ForestShelter',
  world:'ForestWorld',objects:'ForestObjects',skills:'ForestSkills',recruitment:'ForestRecruitment',
  surfaces:'ForestSurfaces','weather-care':'ForestWeatherCare'
 }[name]]);
 if(typeof module==='object')module.exports=api;else root.ForestAfterRain=api;
})(globalThis,function(dep){
'use strict';
const PLAY_SECONDS=4,WINDOW=85,FADE=10,EXIT_WINDOW=18,REACH=.30,APPROACH=8;
const LAST_PLAY_START=FADE+WINDOW-PLAY_SECONDS;
const NEARBY_STEPS=3,NEARBY_REACH=.20,REPLY_STEPS=2,REPLY_REACH=.18,SHAKE_WET=.06;
const GLANCE_REACH=.24,GLANCE_SECONDS=3,GLANCE_GAP=4,WALK_GLANCE_SECONDS=1.7,PASS_RIPPLE_SECONDS=1.1;
const MIN_WATER=.25,MIN_FINISH_WATER=.18,MIN_SKILL_WATER=.6,MAX_PLAY_WIND=30,DRY_RATE=.70;
const BASINS={
 crevice:{cap:1.6,share:.34,min:0,dry:.48,x:.0325,y:.028,radius:.0375},
 rock:{cap:1,share:.16,min:.40,dry:.65,x:.036,y:.028,radius:.037},
 shade:{cap:.76,share:.24,min:.68,dry:.72,x:.096,y:.040,radius:.030},
 litter:{cap:.64,share:.14,min:.78,dry:.82,x:-.087,y:.036,radius:.027}
};
// Existing land art: west and southeast shore paths, then the west trail, central clearing and east shelf path.
const GROUND_SITES={
 'shore-west':{region:'lakeshore',point:{x:1.39,y:.57},cap:.78,min:.55,radius:.032,dry:.59},
 'shore-southeast':{region:'lakeshore',point:{x:2.68,y:1.13},cap:.60,min:.74,radius:.028,dry:.80},
 'south-west':{region:'south',point:{x:.29,y:1.57},cap:.91,min:.35,radius:.036,dry:.55},
 'south-middle':{region:'south',point:{x:1.44,y:1.63},cap:.72,min:.55,radius:.032,dry:.68},
 'south-east':{region:'south',point:{x:2.68,y:1.69},cap:.65,min:.74,radius:.028,dry:.78}
};
const VISIBLE_WATER=.16,PAIR_WATER=.22,PAIR_REACH=.35,PAIR_STEPS=4,PAIR_SECONDS=3,PAIR_RETRY=12;
const SOLO_REACH=.30,SOLO_STEPS=4;
const NOTICE_MOTIONS=['idle','walk','slow','rest','moss'];
const SIP={reach:.11,amount:.5,seconds:2,cooldown:45};
const scenes=new WeakMap(),basinLayouts=new WeakMap(),sips=new WeakMap();
const lastRain=s=>s.weather.lastRainEnd;
function clearedWeather(s){
 const E=dep('environment'),age=s.worldTick-lastRain(s);
 return lastRain(s)>=0&&age>0&&s.weather.kind!=='rain'&&s.weather.kind!=='snow'&&
  !s.environment.storm&&s.weather.wind<=MAX_PLAY_WIND&&E.precipitation(s,'rain')===0&&E.precipitation(s,'snow')===0&&dep('vitals').isDay(s);
}
function glanceWeather(s){
 const E=dep('environment'),w=s.weather;
 return lastRain(s)>=0&&s.worldTick>lastRain(s)&&w.kind!=='rain'&&w.kind!=='snow'&&
  !s.environment.storm&&w.wind<60&&E.precipitation(s,'rain')<=.12&&E.precipitation(s,'snow')===0&&dep('vitals').isDay(s);
}
const readyWeather=s=>{const age=s.worldTick-lastRain(s);return age>=FADE&&age<=FADE+WINDOW&&clearedWeather(s);};
function readyFriend(s,p,leaving=false,finished=null){
 const V=dep('vitals'),band=V.band(p),task=p.objectTask;
 const freeVisit=leaving&&task?.free&&!task.arrived&&task.object!=='shelter';
 const finishedVisit=finished&&finished===task;
 const finishedStroll=finished&&finished===p.stroll;
 return p.active&&!p.mounted&&p.shelter?.phase==='outside'&&!p.shelterRequest&&
  (!task||freeVisit||finishedVisit)&&(!p.stroll||finishedStroll)&&p.firstLife?.phase!=='pending'&&!p.hangout?.visit&&
  !p.skill&&!p.skillHold&&!p.warmVisit&&!p.wetRecovery&&!p.leafRecovery&&
  !p.sleepHere&&!p.restSelf&&!p.braceHere&&!(p.guideTo?.until>s.worldTick)&&
  (p.action==='wander'||freeVisit||finishedVisit)&&p.damage<10&&p.burden<30&&
  !p.objectNeeds?.water&&!p.objectNeeds?.nutrition&&!p.objectNeeds?.energy&&
  p.B>=band.warnLo&&p.B<=band.hi&&p.nutrition>=V.band(p,'n').warnLo&&p.energy>=55&&!dep('objects').coldCall(s,p);
}
function forRain(s,rain){
 let scene=scenes.get(s);
 if(scene?.rain!==rain){
  scene={rain,exits:new Map(),departures:new Map(),greeted:new Set(),shakes:new Map(),glances:new Map(),steps:new Map(),play:null};
  scenes.set(s,scene);
 }
 return scene;
}
function observeExit(s,p,facilityId){
 const rain=lastRain(s),age=s.worldTick-rain;
 if(rain<0||age<0||age>FADE+WINDOW)return;
 const scene=forRain(s,rain);
 if(p.wetFilm>=SHAKE_WET&&!scene.shakes.has(p.id))
  scene.shakes.set(p.id,{at:Math.max(s.worldTick,rain+FADE),layout:s.layoutRevision});
 if(age<=45&&!scene.greeted.has(p.id))scene.departures.set(p.id,{facilityId,at:s.worldTick,layout:s.layoutRevision});
 if(s.weather.afterRainPlayedAt!==rain)scene.exits.set(p.id,{facilityId,until:s.worldTick+EXIT_WINDOW,layout:s.layoutRevision});
}
function shelterGreeting(s,held,busy){
 const scene=scenes.get(s);
 if(!scene?.departures.size||scene.rain!==lastRain(s)||s.worldTick-scene.rain>55||
  !glanceWeather(s)||s.weather.wind>=35)return null;
 const S=dep('spatial');
 const free=p=>p?.active&&p.id!==held&&!busy.has(p.id)&&!p.mounted&&!p.skill&&!p.skillHold&&
  !p.shelterRequest&&p.shelter?.phase==='outside'&&!p.wetRecovery&&!p.leafRecovery&&!p.motion?.quietLook&&
  p.motion?.tick===s.worldTick&&['idle','walk','slow','rest'].includes(p.motion.kind)&&!p.motion.rainSip&&
  !p.motion.rainPair&&!p.motion.firstLife&&!p.motion.hangout&&!p.objectNeeds?.water&&!p.objectNeeds?.nutrition&&
  scene.play?.actor!==p.id&&scene.play?.reply?.id!==p.id&&!shake(s,p)&&!glance(s,p);
 const active=scene.doorLook;
 if(active&&s.worldTick-active.at<2&&s.layoutRevision===active.layout){
  const friends=active.ids.map(id=>s.individuals.find(p=>p.id===id));
  if(friends.every(free)&&S.distance(...friends)<=.32)return {friends,at:active.at};
 }
 scene.doorLook=null;
 const candidates=s.individuals.filter(p=>{
  const d=scene.departures.get(p.id);
  return d&&d.layout===s.layoutRevision&&s.worldTick-d.at<=10&&!scene.greeted.has(p.id)&&free(p);
 });
 for(const [i,a] of candidates.entries())for(const b of candidates.slice(i+1)){
  const first=scene.departures.get(a.id),second=scene.departures.get(b.id);
  if(first.facilityId!==second.facilityId||Math.abs(first.at-second.at)>6||
   s.worldTick-Math.max(first.at,second.at)>5||S.distance(a,b)>.27)continue;
  scene.greeted.add(a.id);scene.greeted.add(b.id);
  scene.doorLook={ids:[a.id,b.id],at:s.worldTick,layout:s.layoutRevision};
  return {friends:[a,b],at:s.worldTick};
 }
 return null;
}
function shake(s,p){
 const stamp=scenes.get(s)?.shakes.get(p.id);
 return stamp&&s.worldTick>=stamp.at&&s.worldTick<=stamp.at+1&&s.layoutRevision===stamp.layout&&
  p.active&&!p.mounted&&p.shelter?.phase==='outside'&&readyWeather(s)?stamp.at:null;
}
function source(s,kind,id){
 if(kind==='puddle')return dep('skills').puddles(s).find(w=>w.id===id);
 return Object.hasOwn(GROUND_SITES,id)?s.world.groundPuddles?.[id]:dep('objects').patch(s,id);
}
function basinLayout(s){
 const old=basinLayouts.get(s);
 const open=s.world.regions.length,trees=s.world.trees?.length??0;
 if(old?.layout===s.layoutRevision&&old.open===open&&old.trees===trees)return old;
 const S=dep('spatial'),Sh=dep('shelter'),W=dep('world'),O=dep('objects'),points=new Map(),ground=new Map(),sectors=new Set();
 const obstacles=S.obstacles(s).filter(z=>!z.id.startsWith('canopy:'));
 const shelves=W.stoneShelves(s).map(W.shelfBounds);
 const sector=point=>Math.floor((point.x+.25)/.45)+':'+Math.floor((point.y+.25)/.38);
 const clear=point=>!sectors.has(sector(point))&&!S.onRock(s,point)&&S.walkable(s,point,undefined,undefined,obstacles)&&
  !Sh.cover(s,point)&&![...points.values(),...ground.values()].some(q=>S.distance(q.point,point)<.20);
 for(const [type,shape] of Object.entries(BASINS)){
  for(const z of O.patchesOf(s,type)){
   const point={x:z.x+(z.flip?-shape.x:shape.x),y:z.y+shape.y};
   if(W.regionAt(s,point)!=='forest'||!clear(point))continue;
   points.set(z.id,{...shape,point,style:type});sectors.add(sector(point));break;
  }
 }
 for(const [id,site] of Object.entries(GROUND_SITES)){
  const p=site.point;
  if(!s.world.regions.includes(site.region)||!clear(p)||shelves.some(box=>W.inside(s,p,box))||
     site.region==='lakeshore'&&W.waterD(p.x,p.y)<1.18)continue;
  ground.set(id,site);sectors.add(sector(p));
 }
 const result={layout:s.layoutRevision,open,trees,points,ground};
 basinLayouts.set(s,result);
 return result;
}
const pocketCapacity=id=>BASINS[dep('objects').kindOf(id)]?.cap;
function evaporation(s,dry,filling){
 return filling ? .10 : DRY_RATE*(dry+.32*s.climate.L/100+.32*s.weather.wind/100);
}
function collectRunoff(s,z,rain,intensity){
 const old=z.rainPocket??0;
 if(!old&&rain<=0)return rain;
 const shape=BASINS[dep('objects').kindOf(z.id)];
 if(!shape)return rain;
 // Keep only rainfall already credited to this patch, before the rest reaches the soil.
 const filling=rain>0&&intensity>=shape.min&&basinLayout(s).points.has(z.id);
 const catchment=filling?Math.min(shape.cap-old,rain*shape.share):0;
 const loss=Math.min(old+catchment,evaporation(s,shape.dry,filling)/60);
 const left=old+catchment-loss;
 if(left>0)z.rainPocket=left;else delete z.rainPocket;
 s.ledger.evaporation+=loss;
 return rain-catchment;
}
function rainPool(s,z,min=VISIBLE_WATER){
 const amount=z.rainPocket??0;
 if(amount<min)return null;
 const site=basinLayout(s).points.get(z.id);
 return site?{...site,amount}:null;
}
function groundStep(s,intensity){
 const records=s.world.groundPuddles;
 if((!records&&intensity<.35)||!dep('world').lakeOpen(s))return;
 const sites=basinLayout(s).ground;
 const W=dep('weather-care');
 if(records)for(const id of Object.keys(records))if(!sites.has(id)){
  s.ledger.outflow+=records[id].rainPocket;delete records[id];
 }
 for(const [id,site] of sites){
  const old=records?.[id];
  if(!old&&intensity<site.min)continue;
  // This catchment is outside the original object patches. Count its rain once and route the excess into the ground.
  const input=intensity>=site.min?W.patchRain({exposure:.09},intensity)*(1-W.rainCover(s,site.point)):0;
  const before=(old?.rainPocket??0)+input,pool=Math.min(site.cap,before);
  const loss=Math.min(pool,evaporation(s,site.dry,input>0)/60);
  s.ledger.rain+=input;s.ledger.outflow+=before-pool;s.ledger.evaporation+=loss;
  if(pool>loss)(s.world.groundPuddles??={})[id]={rainPocket:pool-loss,rainEpoch:input>0?s.weather.rainEpoch:old.rainEpoch};
  else if(old)delete records[id];
 }
 if(s.world.groundPuddles&&!Object.keys(s.world.groundPuddles).length)delete s.world.groundPuddles;
}
const groundWater=s=>Object.values(s.world?.groundPuddles??{}).reduce((sum,p)=>sum+p.rainPocket,0);
function validateGround(s){
 const records=s.world?.groundPuddles;
 if(records===undefined)return;
 if(!records||typeof records!=='object'||Array.isArray(records)||Object.entries(records).some(([id,p])=>{
  const site=Object.hasOwn(GROUND_SITES,id)&&GROUND_SITES[id];
  return !site||!s.world.regions.includes(site.region)||!p||!Number.isFinite(p.rainPocket)||p.rainPocket<0||p.rainPocket>site.cap||
   !Number.isSafeInteger(p.rainEpoch)||p.rainEpoch<0;
 }))throw Error('숲에 고인 빗물 기록을 확인해 주세요.');
}
function poolAt(s,id,water,min){
 if(!water||(water.rainPocket??0)<min)return null;
 if(!Object.hasOwn(GROUND_SITES,id))return rainPool(s,water,min);
 const site=basinLayout(s).ground.get(id);
 return site?{...site,amount:water.rainPocket}:null;
}
function groundPools(s,min=VISIBLE_WATER){
 if(!s.world.groundPuddles)return [];
 return Object.entries(s.world.groundPuddles).flatMap(([id,water])=>{
  const pool=poolAt(s,id,water,min);
  return pool?[{...pool,id,rainEpoch:water.rainEpoch}]:[];
 });
}
function freshPools(s,min){
 const drinking=new Set(Array.from(sips.get(s)?.values()??[],sip=>sip.pool));
 const pools=[];
 for(const z of s.patches){
  const pool=rainPool(s,z,min);
  if(pool)pools.push({...pool,id:z.id,rainEpoch:z.rainEpoch});
 }
 return pools.concat(groundPools(s,min)).filter(pool=>pool.rainEpoch===s.weather.lastRainEpoch&&!drinking.has(pool.id));
}
function spots(s,p,hut){
 const S=dep('spatial'),Sh=dep('shelter'),W=dep('world'),door=hut?Sh.entry(hut):null,near=[];
 const pace=door?null:S.gait({...p,action:'wander'},s).speed;
 const reach=door?REACH:Math.min(NEARBY_REACH,pace*NEARBY_STEPS);
 const add=(kind,id,point,radius)=>{
  if((!door||S.distance(door,point)<=.42)&&S.distance(p,point)<=reach+(door?0:radius*1.06))near.push({kind,id,point,radius});
 };
 for(const pool of freshPools(s,MIN_WATER))add('rain',pool.id,pool.point,pool.radius);
 for(const d of dep('skills').puddles(s))if(d.W>=MIN_SKILL_WATER)add('puddle',d.id,{x:d.x,y:d.y},.035);
 near.sort((a,b)=>S.distance(a.point,p)-S.distance(b.point,p));
 for(const item of near.slice(0,2)){
  const {point,radius}=item;
  const side=p.x<point.x?-1:1;
  const banks=[[0,0],[.68,0],[-.68,0],[.48,.23],[0,.34]];
  // In open ground, play from the near bank so the far edge stays usable.
  if(Object.hasOwn(GROUND_SITES,item.id))banks.unshift([side*1.06,0],[-side*1.06,0]);
  for(const [dx,dy] of banks){
   const to={x:point.x+dx*radius,y:point.y+dy*radius};
   if(S.distance(p,to)>reach||Sh.cover(s,to)||W.onIce(s,to))continue;
   if(door?!(S.walkable(s,to,p.id)&&S.segment(s,p,to,p.id)):!S.canStepDirectly(s,p,to))continue;
   if(s.individuals.some(q=>q!==p&&q.active&&!q.mounted&&S.distance(q,to)<(S.diameter(p)+S.diameter(q))*.55))continue;
   return {...item,to};
  }
 }
 return null;
}
function playPool(s,play){
 const water=source(s,play.kind,play.id);
 if(!water)return null;
 if(play.kind==='rain')return poolAt(s,play.id,water,play.local||play.paired?VISIBLE_WATER:MIN_FINISH_WATER);
 return water.W>=MIN_SKILL_WATER?{point:play.point,radius:play.radius,amount:water.W,cap:water.cap??water.W}:null;
}
function available(s,play){
 return (play.local||play.paired?glanceWeather(s):readyWeather(s))&&play.layout===s.layoutRevision&&!!playPool(s,play);
}
function blocked(s,id,held,busy){
 return id===held||busy.has(id)||s.world?.lake?.boat?.rider===id||s.world?.lake?.swim?.ids.includes(id);
}
function abandon(s,scene){
 if((scene.play?.local||scene.play?.paired)&&scene.play.started===null)scene.pairAfter=s.worldTick+PAIR_RETRY;
 scene.play=null;scene.pass=null;
}
function prepare(s,held,busy){
 const drinks=sips.get(s);
 if(drinks)for(const [id,sip] of drinks)if(id===held||busy.has(id)||sip.last!==s.worldTick-1)drinks.delete(id);
 const scene=scenes.get(s);
 if(!scene)return;
 if(scene.rain!==lastRain(s)){scenes.delete(s);return;}
 const play=scene.play;
 const waiting=play?.paired&&play.started===null;
 const canAnswer=!waiting||s.individuals.some(p=>p.id===play.reply?.id&&!blocked(s,p.id,held,busy)&&pairReady(s,p,play.reply.leisure));
 if(play&&(play.last!==s.worldTick-1||blocked(s,play.actor,held,busy)||!available(s,play)||!canAnswer)){
  abandon(s,scene);
 }
 else if(play?.reply&&play.reply.tapped===null&&blocked(s,play.reply.id,held,busy))play.reply=null;
}
function sipAllowed(s,p){
 const V=dep('vitals'),band=V.band(p),t=p.objectTask,r=p.stroll;
 return p.shelter?.phase==='outside'&&!p.shelterRequest&&!p.warmVisit&&!p.wetRecovery&&!p.leafRecovery&&
  !p.skill&&!p.skillHold&&!(p.guideTo?.until>s.worldTick)&&p.burden<40&&p.B<band.warnLo&&
  (!t||t.reason==='water'&&!t.arrived)&&(!r||r.arrivedAt==null&&(r.lake==='drink'||r.puddle||r.amble))&&
  s.weather.kind!=='snow'&&!s.environment.storm&&s.weather.wind<30&&dep('environment').precipitation(s,'rain')<.25;
}
function sipSpot(s,p,drinks){
 const S=dep('spatial'),reserved=new Set(drinks?[...drinks.values()].map(a=>a.pool):[]),play=scenes.get(s)?.play;
 if(play?.kind==='rain')reserved.add(play.id);
 const nearby=pool=>!reserved.has(pool.id)&&S.distance(p,pool.point)<=SIP.reach;
 const near=s.patches.flatMap(z=>{
  const pool=rainPool(s,z);
  return pool?[{id:z.id,point:pool.point}]:[];
 }).concat(groundPools(s)).filter(nearby).sort((a,b)=>S.distance(p,a.point)-S.distance(p,b.point));
 for(const {id,point} of near){
  const side=p.x<point.x?-1:1;
  const to={x:point.x+side*.022,y:point.y+.01};
  if(S.walkable(s,to,p.id)&&S.segment(s,p,to,p.id))return {pool:id,to};
 }
 return null;
}
function sip(s,p){
 let drinks=sips.get(s),task=drinks?.get(p.id);
 if(!sipAllowed(s,p)){drinks?.delete(p.id);return null;}
 if(!task){
  if(p.rainSipAfter>s.worldTick)return null;
  const spot=sipSpot(s,p,drinks);
  if(!spot)return null;
  if(!drinks)sips.set(s,drinks=new Map());
  task={...spot,deadline:s.worldTick+3,count:0,layout:s.layoutRevision};
  drinks.set(p.id,task);
  p.rainSipAfter=s.worldTick+SIP.cooldown;
 }
 const z=source(s,'rain',task.pool),pool=poolAt(s,task.pool,z,.025),S=dep('spatial');
 if(!pool||task.layout!==s.layoutRevision){drinks.delete(p.id);return null;}
 if(S.distance(p,task.to)>.001){
  const motion=s.worldTick<=task.deadline&&S.travel(s,p,task.to,3);
  if(!motion?.distance&&!motion?.arrived){drinks.delete(p.id);return null;}
  task.last=s.worldTick;return {...motion,rainSip:'walk'};
 }
 const amount=Math.min(SIP.amount,pool.amount,dep('vitals').band(p).warnLo-p.B);
 p.B+=amount;z.rainPocket=Math.max(0,z.rainPocket-amount);
 task.last=s.worldTick;
 if(++task.count>=SIP.seconds||z.rainPocket<.025)drinks.delete(p.id);
 return {kind:'drink',distance:0,water:amount,rainSip:'drink',sipX:pool.point.x};
}
function reserve(s,scene,p,spot,nearby){
 const lastWalkingTick=s.worldTick+(nearby?NEARBY_STEPS-1:APPROACH);
 const offset=spot.to.x-spot.point.x;
 const leadBank=Object.hasOwn(GROUND_SITES,spot.id)&&Math.abs(offset)>.006?Math.sign(offset):0;
 scene.play={...spot,actor:p.id,layout:s.layoutRevision,deadline:lastWalkingTick,
  started:null,nearby,leadBank,bankedLead:!!leadBank,last:s.worldTick-1};
 return scene.play;
}
// Keep the completed activity intact until there is a reachable bank.
function finishLeisure(s,p,finished){
 if(finished){
  if(p.objectTask===finished)dep('objects').release(s,p,'complete');
  else if(p.stroll===finished)delete p.stroll;
 }
}
function offer(s,p,finished=null){
 const rain=lastRain(s),scene=scenes.get(s);
 if(!readyWeather(s))return false;
 if(scene?.rain===rain&&scene.play)return finished?joinAfterLeisure(s,p,scene,finished):false;
 if(s.weather.afterRainPlayedAt===rain||s.worldTick>rain+LAST_PLAY_START-NEARBY_STEPS||!readyToReply(s,p,finished))return false;
 const spot=spots(s,p,null);
 if(!spot)return false;
 finishLeisure(s,p,finished);
 reserve(s,forRain(s,rain),p,spot,true);
 return true;
}
function move(s,p,event){
 const scene=scenes.get(s);
 if(!scene)return null;
 let play=scene.play;
 if(!play){
  const exit=scene.exits.get(p.id);
  if(!exit||!readyWeather(s))return null;
  if(s.weather.afterRainPlayedAt===scene.rain||s.worldTick>exit.until||exit.layout!==s.layoutRevision){scene.exits.delete(p.id);return null;}
  if(!readyFriend(s,p,true))return null;
  const hut=dep('shelter').facility(s,exit.facilityId);
  const spot=hut&&spots(s,p,hut);
  if(!spot)return null;
  scene.exits.delete(p.id);
  if(p.objectTask)dep('objects').release(s,p,'interrupt');
  play=reserve(s,scene,p,spot,false);
 }
 if(play.actor!==p.id)return null;
 if(!leadingReady(s,p,play)||!available(s,play)){abandon(s,scene);return null;}
 if(play.started===null){
  const S=dep('spatial');
  if(S.distance(p,play.to)>=.001){
   if(s.worldTick>play.deadline||!play.nearby&&!S.segment(s,p,play.to,p.id)){abandon(s,scene);return null;}
   const motion=play.nearby?S.stepDirectly(s,p,play.to):S.travel(s,p,play.to,APPROACH);
   if(!motion?.distance&&!motion?.arrived){abandon(s,scene);return null;}
   p.nextObjectChoice=Math.max(p.nextObjectChoice??0,s.worldTick+2);
   play.last=s.worldTick;
   return play.paired||play.local?{...motion,rainPair:true}:motion;
  }
  if(play.paired){
   const answer=play.reply,friend=s.individuals.find(q=>q.id===answer?.id);
   if(!friend||!pairReady(s,friend,answer.leisure)){abandon(s,scene);return null;}
   if(S.distance(friend,answer.to)>=.001){
    if(s.worldTick>play.deadline){abandon(s,scene);return null;}
    p.nextObjectChoice=Math.max(p.nextObjectChoice??0,s.worldTick+2);
    play.last=s.worldTick;
    return {kind:'idle',distance:0,rainPair:true};
   }
  }
  const water=playPool(s,play);
  if(!water||!play.local&&!play.paired&&(s.worldTick>scene.rain+LAST_PLAY_START||water.amount<MIN_WATER)){abandon(s,scene);return null;}
  play.started=s.worldTick;
  s.weather.afterRainPlayedAt=scene.rain;
  if(play.paired)s.weather.afterRainSharedAt=scene.rain;
 }
 if(s.worldTick-play.started>=(play.paired?PAIR_SECONDS:PLAY_SECONDS)){
  scene.play=null;
  const companion=play.reply?.tapped!=null?play.reply.id:scene.pass?.walker;
  const friend=companion&&s.individuals.find(q=>q.id===companion&&q.active);
  const {josa}=dep('recruitment');
  if(friend){
   s.weather.afterRainSharedAt=scene.rain;
   dep('objects').awardAffinity(s,p,friend,{firstActivity:'after-rain'});
  }
  const subject=friend?josa(p.name,'과','와')+' '+josa(friend.name,'이','가'):josa(p.name,'이','가');
  const text=friend&&scene.pass?
   josa(p.name,'이','가')+' 물장구를 치자 '+josa(friend.name,'이','가')+' 지나가며 작은 물결을 남겼어요.':
   subject+' 비가 갠 뒤 웅덩이에서 '+(friend?'함께 ':'')+'물장구를 쳤어요.';
  event(s,'after-rain',text,
   {individual:p.id,viewPoint:play.point,rainEnd:scene.rain,...(play.paired?{paired:true}:{}),...(friend?{companion:friend.id}:{})});
  return null;
 }
 // Normal needs are checked every tick. Defer only the next discretionary visit.
 p.nextObjectChoice=Math.max(p.nextObjectChoice??0,s.worldTick+2);
 play.last=s.worldTick;
 return {kind:'splash',distance:0,...(play.local||play.paired?{rainPair:true}:{})};
}
function readyToReply(s,p,finished=null){
 const W=dep('world');
 return readyFriend(s,p,false,finished)&&!p.canopyProgress&&!p.canopyClosing&&!p.protectedBy&&!(p.settleUntil>=s.worldTick)&&
  !W.inWater(s,p)&&!W.onIce(s,p);
}
// Use the normal walk's swept ground point. The inset keeps the tap inside the
// irregular painted edge, and the time follows the scene's path interpolation.
function passContact(motion,pool){
 const S=dep('spatial'),{wide,high}=dep('surfaces').rainPoolSize(pool,1);
 const rx=wide*.76,ry=high*.76/S.ASPECT;
 let traveled=0;
 for(let i=1;i<motion.path.length;i++){
  const from=motion.path[i-1],to=motion.path[i],distance=S.distance(from,to);
  if(distance===0)continue;
  const x=(from.x-pool.point.x)/rx,y=(from.y-pool.point.y)/ry;
  const dx=(to.x-from.x)/rx,dy=(to.y-from.y)/ry;
  const a=dx*dx+dy*dy,b=x*dx+y*dy,c=x*x+y*y-1;
  const discriminant=b*b-a*c;
  if(c>=0&&b<0&&discriminant>0){
   const u=(-b-Math.sqrt(discriminant))/a;
   if(u>=0&&u<1){
    return {point:{x:from.x+(to.x-from.x)*u,y:from.y+(to.y-from.y)*u},
     fraction:Math.min(1,(traveled+u*distance)/motion.distance)*(motion.duration||1),
     side:Math.sign(dx)||1};
   }
  }
  traveled+=distance;
 }
 return null;
}
function notice(s,scene,p,{id,kind,point},from,seconds=GLANCE_SECONDS){
 const last=scene.glances.get(p.id),seen=last?.seen??[];
 if(seen.includes(id)||last?.tick!=null&&s.worldTick-last.tick<GLANCE_GAP)return;
 const dx=point.x-from.x;
 scene.glances.set(p.id,{tick:s.worldTick,side:Math.abs(dx)>.004?Math.sign(dx):0,
  id,kind,seconds,layout:s.layoutRevision,seen:[...seen,id]});
}
function curiousFriend(s,p){
 const V=dep('vitals'),kind=p.motion?.kind,resting=kind==='rest'||kind==='moss';
 return p.active&&!p.mounted&&p.shelter?.phase==='outside'&&!p.shelterRequest&&!(p.settleUntil>=s.worldTick)&&
  NOTICE_MOTIONS.includes(kind)&&!p.sleepHere&&!p.braceHere&&!V.restingAt(p,'crevice')&&
  p.firstLife?.phase!=='pending'&&!p.skill&&!p.skillHold&&!p.hangout?.visit&&!p.warmVisit&&!p.guideTo&&
  !p.protectedBy&&!p.canopyProgress&&p.damage<30&&p.burden<40&&
  !p.objectNeeds?.water&&!p.objectNeeds?.nutrition&&(resting||!p.wetRecovery&&!p.leafRecovery&&p.energy>=20)&&
  !dep('world').inWater(s,p)&&!dep('world').onIce(s,p);
}
function observePuddles(s,friends,held,busy,onScreen){
 if(!friends.length||!glanceWeather(s))return;
 const scene=scenes.get(s),S=dep('spatial');
 const pools=groundPools(s);
 for(const patch of s.patches){
  const pool=rainPool(s,patch);
  if(pool)pools.push({...pool,id:patch.id});
 }
 if(!pools.length)return;
 // The finished motion describes what the friend actually did, including outdoor recovery visits.
 for(const p of friends){
  if(p.motion?.tick!==s.worldTick||blocked(s,p.id,held,busy)||scene?.play?.reply?.id===p.id)continue;
  const from=p.motion.path?.[0]??p;
  if(p.motion.distance>0&&['walk','slow','hurry'].includes(p.motion.kind)&&p.shelter?.phase==='outside'&&!p.mounted)
   observeStep(s,p,pools,from,onScreen,scene?.pass?.walker===p.id&&scene.pass.tick===s.worldTick);
  if(!curiousFriend(s,p))continue;
  const last=scene?.glances.get(p.id);
  if(last?.tick!=null&&s.worldTick-last.tick<GLANCE_GAP)continue;
  let nearest=null,reach=GLANCE_REACH;
  for(const pool of pools){
   if(last?.seen.includes(pool.id))continue;
   const distance=Math.min(S.distance(from,pool.point),S.distance(p,pool.point));
   if(distance<reach&&(!onScreen||onScreen(p,pool.point))){nearest=pool;reach=distance;}
  }
  if(nearest)notice(s,forRain(s,lastRain(s)),p,{...nearest,kind:'rain'},from,p.motion.distance>0?WALK_GLANCE_SECONDS:GLANCE_SECONDS);
 }
}
function observeStep(s,p,pools,from,onScreen,alreadyPlaying){
 if(alreadyPlaying)return;
 const scene=scenes.get(s),last=scene?.steps.get(p.id),seen=last?.seen??[],S=dep('spatial');
 let match=null;
 for(const pool of pools){
  if(seen.includes(pool.id)||S.distance(from,pool.point)>p.motion.distance+pool.radius*1.5)continue;
  const contact=passContact(p.motion,pool);
  if(contact&&(!match||contact.fraction<match.fraction)&&(!onScreen||onScreen(p,pool.point)))
   match={...contact,id:pool.id,walker:p.id,tick:s.worldTick,layout:s.layoutRevision};
 }
 if(match)forRain(s,lastRain(s)).steps.set(p.id,{...match,seen:[...seen,match.id]});
}
function walkRipples(s){
 const scene=scenes.get(s);
 if(!scene||scene.rain!==lastRain(s)||!glanceWeather(s))return [];
 const ripples=[];
 for(const step of scene.steps.values()){
  if(step.tick==null||step.layout!==s.layoutRevision||s.worldTick-step.tick-step.fraction>=PASS_RIPPLE_SECONDS)continue;
  const pool=poolAt(s,step.id,source(s,'rain',step.id),VISIBLE_WATER);
  if(pool)ripples.push({...step,pool,seconds:PASS_RIPPLE_SECONDS});
 }
 return ripples;
}
function observePassers(s,walkers,held,busy,visible=true,onScreen){
 const scene=scenes.get(s),play=scene?.play;
 if(!walkers.length||play?.started==null||play.started===s.worldTick||play.last!==s.worldTick)return;
 const S=dep('spatial'),pool=play.kind==='rain'?playPool(s,play):null;
 // Let a friend that already started approaching finish its reply.
 const canReply=pool&&!play.paired&&!play.reply&&!scene.pass;
 let first=null;
 for(const p of walkers){
  const m=p.motion,from=m.path?.[0];
  if(!from||m.tick!==s.worldTick||m.kind!=='walk'&&m.kind!=='slow'||blocked(s,p.id,held,busy)||
    Math.min(S.distance(p,play.point),S.distance(from,play.point))>GLANCE_REACH)continue;
  if(visible&&curiousFriend(s,p)&&(!onScreen||onScreen(p,play.point)))notice(s,scene,p,play,from,WALK_GLANCE_SECONDS);
  if(!canReply)continue;
  const contact=passContact(m,pool);
  if(contact&&(!first||contact.fraction<first.fraction||contact.fraction===first.fraction&&p.id<first.walker))
   first={...contact,walker:p.id,tick:s.worldTick,kind:play.kind,id:play.id,layout:play.layout,local:play.local};
 }
 if(first)scene.pass=first;
}
function glance(s,p){
 const scene=scenes.get(s),stamp=scene?.glances.get(p.id);
 if(scene?.rain!==lastRain(s)||stamp?.tick==null||stamp.layout!==s.layoutRevision||
   s.worldTick-stamp.tick>=stamp.seconds||!curiousFriend(s,p)||!glanceWeather(s))return null;
 const water=source(s,stamp.kind,stamp.id);
 return (stamp.kind==='rain'?poolAt(s,stamp.id,water,VISIBLE_WATER):water?.W>=MIN_SKILL_WATER)?
  {tick:stamp.tick,side:stamp.side,seconds:stamp.seconds}:null;
}
function passRipple(s){
 const scene=scenes.get(s),pass=scene?.pass;
 if(!pass||s.worldTick-pass.tick-pass.fraction>=PASS_RIPPLE_SECONDS||
   scene.rain!==lastRain(s)||pass.layout!==s.layoutRevision||!(pass.local?glanceWeather(s):readyWeather(s)))return null;
 const pool=playPool(s,pass);
 return pool?{...pass,pool,seconds:PASS_RIPPLE_SECONDS}:null;
}
function replySpot(s,play,actor,friend,steps){
 const S=dep('spatial'),Sh=dep('shelter'),W=dep('world'),point=play.point;
 if(S.distance(friend,point)>REPLY_REACH)return null;
 const offset=actor.x-point.x;
 const side=Math.abs(offset)>.006?-Math.sign(offset):Math.sign(friend.x-point.x)||1;
 const gap=.54*(S.diameter(actor)+S.diameter(friend));
 const to={x:point.x+side*Math.max(play.radius*.95,side*offset+gap),y:point.y+.006};
 const pace=S.gait({...friend,action:'wander'},s).speed;
 if(S.distance(friend,to)>steps*pace||Sh.cover(s,to)||W.inWater(s,to)||W.onIce(s,to)||
   s.individuals.some(p=>p!==friend&&p.active&&S.distance(p,to)<.5*(S.diameter(p)+S.diameter(friend)))||
   !S.canStepDirectly(s,friend,to))return null;
 return {side,to};
}
function reserveReply(play,friend,spot,earliestTap,fromLeisure=false){
 play.reply={id:friend.id,to:spot.to,earliestTap,tapped:null,last:null,fromLeisure};
 play.replySide=spot.side;
}
// Keep the current discretionary visit or walk so it can continue after the taps.
function pairLeisure(p){
 const t=p.objectTask,walk=p.stroll;
 if(t&&(!t.free||t.reason!=='free'||t.kind!=='rest'&&t.kind!=='moss'||t.object==='shelter'))return undefined;
 if(walk&&(walk.heat||walk.lake||walk.puddle||walk.perch||walk.shelf||walk.ice||walk.board||walk.view||walk.south))return undefined;
 return t??walk??null;
}
function leisureKey(leisure){
 if(!leisure)return null;
 return leisure.object?'visit:'+leisure.serial:'walk:'+leisure.since+':'+leisure.x+':'+leisure.y;
}
function pairReady(s,p,key){
 const leisure=pairLeisure(p);
 return leisure!==undefined&&leisureKey(leisure)===key&&readyToReply(s,p,leisure);
}
function leadingReady(s,p,play){
 return play.paired||play.local?pairReady(s,p,play.leisure):readyFriend(s,p);
}
function availableLeisure(s,p){
 const m=p.motion,leisure=pairLeisure(p);
 const traveling=leisure&&!leisure.arrived&&leisure.arrivedAt==null;
 if(m?.tick!==s.worldTick||!NOTICE_MOTIONS.includes(m.kind)||leisure===undefined||
   traveling&&leisure.deadline<s.worldTick+PAIR_STEPS+PAIR_SECONDS+1||!readyToReply(s,p,leisure))return;
 return {p,key:leisureKey(leisure)};
}
function usableBank(s,p,to,steps){
 const S=dep('spatial'),W=dep('world');
 return S.distance(p,to)<=steps*S.gait({...p},s).speed&&
  !dep('shelter').cover(s,to)&&!W.inWater(s,to)&&!W.onIce(s,to)&&S.canStepDirectly(s,p,to);
}
function pairBanks(s,pool,a,b,bankChecks){
 const S=dep('spatial'),extent=Math.max(pool.radius*1.04,.27*(S.diameter(a)+S.diameter(b)));
 if(extent>pool.radius*1.55)return null;
 const {x,y}=pool.point,side=a.x<=b.x?-1:1;
 const reaches=(p,to)=>{
  const key=p.id+':'+to.x+','+to.y;
  if(!bankChecks.has(key))bankChecks.set(key,usableBank(s,p,to,PAIR_STEPS));
  return bankChecks.get(key);
 };
 for(const [dy,otherY] of [[.006,.006],[.018,.006],[.006,.018],[.018,.018],[-.014,.018],[.018,-.014]]){
  const to={x:x+side*extent,y:y+dy},reply={x:x-side*extent,y:y+otherY};
  if(reaches(a,to)&&reaches(b,reply))return {to,reply,side};
 }
 return null;
}
function soloBank(s,pool,p){
 const {x,y}=pool.point,side=p.x<x?-1:1;
 for(const bank of [side,-side])for(const dy of [.006,.018]){
  const to={x:x+bank*pool.radius*1.02,y:y+dy};
  if(usableBank(s,p,to,SOLO_STEPS))return {to,side:bank};
 }
 return null;
}
function offerLocal(s,friends,held,busy){
 const rain=lastRain(s),scene=scenes.get(s);
 if(!friends.length||scene?.rain===rain&&(scene.play||scene.pairAfter>s.worldTick)||!glanceWeather(s))return;
 const solo=s.weather.afterRainPlayedAt!==rain;
 if(!solo&&s.weather.afterRainSharedAt===rain)return;
 const pools=freshPools(s,PAIR_WATER);
 if(!pools.length)return;
 const shared=!solo&&s.events.some(e=>e.type==='after-rain'&&e.rainEnd===rain&&e.companion);
 if(shared)return;
 const S=dep('spatial'),ready=friends.flatMap(p=>{
  if(blocked(s,p.id,held,busy)||!pools.some(pool=>S.distance(p,pool.point)<=PAIR_REACH))return [];
  const leisure=availableLeisure(s,p);
  return leisure?[leisure]:[];
 });
 let single=null;
 for(const pool of pools){
  const near=ready.filter(({p})=>S.distance(p,pool.point)<=PAIR_REACH);
  const bankChecks=new Map();
  near.sort((a,b)=>S.distance(a.p,pool.point)-S.distance(b.p,pool.point)||a.p.id.localeCompare(b.p.id));
  for(let i=0;i<near.length-1;i++)for(let j=i+1;j<near.length;j++){
   const lead=near[i],answer=near[j],bank=pairBanks(s,pool,lead.p,answer.p,bankChecks);
   if(!bank)continue;
   const play=reserve(s,forRain(s,rain),lead.p,{kind:'rain',id:pool.id,point:pool.point,radius:pool.radius,to:bank.to},true);
   Object.assign(play,{paired:true,leisure:lead.key,leadBank:bank.side,bankedLead:false,deadline:s.worldTick+PAIR_STEPS,last:s.worldTick});
   reserveReply(play,answer.p,{to:bank.reply,side:-bank.side},1,true);
   play.reply.leisure=answer.key;
   for(const {p} of [lead,answer])p.nextObjectChoice=Math.max(p.nextObjectChoice??0,s.worldTick+2);
   return;
  }
  if(solo&&!single&&pool.amount>=MIN_WATER)for(const lead of near){
   if(S.distance(lead.p,pool.point)>SOLO_REACH)break;
   const stroll=lead.p.stroll;
   if(stroll?.arrivedAt!=null&&s.worldTick<stroll.arrivedAt+stroll.linger)continue;
   const bank=soloBank(s,pool,lead.p);
   if(bank){single={pool,lead,bank};break;}
  }
 }
 if(!single)return;
 const {pool,lead,bank}=single,p=lead.p;
 const play=reserve(s,forRain(s,rain),p,{kind:'rain',id:pool.id,point:pool.point,radius:pool.radius,to:bank.to},true);
 Object.assign(play,{local:true,leisure:lead.key,leadBank:bank.side,bankedLead:false,deadline:s.worldTick+SOLO_STEPS,last:s.worldTick});
 p.nextObjectChoice=Math.max(p.nextObjectChoice??0,s.worldTick+2);
}
function canJoin(s,scene=scenes.get(s)){
 const play=scene?.play;
 if(play?.started==null||play.replySide||scene.pass||scene.rain!==lastRain(s)||play.last!==s.worldTick-1)return false;
 const age=s.worldTick-play.started;
 return age>=1&&age<=PLAY_SECONDS-2&&available(s,play);
}
function joinAfterLeisure(s,p,scene,finished){
 const play=scene.play;
 if(play.actor===p.id||!canJoin(s,scene)||!readyToReply(s,p,finished))return false;
 const age=s.worldTick-play.started,steps=Math.min(REPLY_STEPS,PLAY_SECONDS-1-age);
 const actor=s.individuals.find(q=>q.id===play.actor);
 if(!actor||!leadingReady(s,actor,play))return false;
 const spot=replySpot(s,play,actor,p,steps);
 if(!spot)return false;
 finishLeisure(s,p,finished);
 p.nextObjectChoice=s.worldTick;
 // This choice occurs before movement, so this tick can cover the first step.
 reserveReply(play,p,spot,age+1,true);
 return true;
}
function keepReply(s,p){
 const scene=scenes.get(s),play=scene?.play,answer=play?.reply;
 if(!answer?.fromLeisure||answer.id!==p.id||answer.tapped!==null||scene.rain!==lastRain(s)||play.last!==s.worldTick-1||
   (play.started===null?!play.paired||s.worldTick>play.deadline+1:s.worldTick-play.started>=PLAY_SECONDS)||
   !(play.paired?pairReady(s,p,answer.leisure):readyToReply(s,p))||!available(s,play))return false;
 const actor=s.individuals.find(q=>q.id===play.actor);
 return !!actor&&leadingReady(s,actor,play);
}
function invite(s,held,busy){
 const scene=scenes.get(s),play=scene?.play;
 if(play?.started==null||play.replySide||scene.pass||play.last!==s.worldTick)return;
 const age=s.worldTick-play.started;
 const stepsLeft=REPLY_STEPS-age;
 if(age<0||stepsLeft<=0)return;
 const S=dep('spatial');
 const actor=s.individuals.find(p=>p.id===play.actor),point=play.point;
 if(!actor)return;
 const nearby=s.individuals.filter(p=>p!==actor&&S.distance(p,point)<=REPLY_REACH&&
  !blocked(s,p.id,held,busy)&&readyToReply(s,p)&&p.motion?.tick===s.worldTick&&p.motion.kind==='idle'&&p.motion.distance===0);
 nearby.sort((a,b)=>S.distance(a,point)-S.distance(b,point)||a.id.localeCompare(b.id));
 for(const friend of nearby){
  const spot=replySpot(s,play,actor,friend,stepsLeft);
  if(!spot)continue;
  reserveReply(play,friend,spot,age+2,true);
  // Keep the first friend's already playing motion intact for a late reply.
  if(age===0&&!play.leadBank)play.leadBank=-spot.side;
  break;
 }
}
function reply(s,p,paired=false){
 const scene=scenes.get(s),play=scene?.play,answer=play?.reply;
 if(answer?.id!==p.id||answer.tapped!==null||!!play.paired!==paired)return null;
 const approaching=play.started===null;
 if(!play.paired&&(approaching||s.worldTick<=play.started))return null;
 const age=approaching?0:s.worldTick-play.started,S=dep('spatial');
 const lead=s.individuals.find(friend=>friend.id===play.actor);
 const ready=lead&&leadingReady(s,lead,play)&&(paired?pairReady(s,p,answer.leisure):readyToReply(s,p));
 if(age>=PLAY_SECONDS||!ready||!available(s,play)){play.reply=null;return null;}
 if(S.distance(p,answer.to)>.001){
  const mayStep=play.paired?s.worldTick<=play.deadline:age<=REPLY_STEPS;
  const step=mayStep&&S.stepDirectly(s,p,answer.to);
  if(!step){play.reply=null;if(approaching)abandon(s,scene);return null;}
  answer.last=s.worldTick;
  return paired?{...step,rainPair:true}:step;
 }
 if(approaching||age<answer.earliestTap)return paired?{kind:'idle',distance:0,rainPair:true}:null;
 if(!S.canStepDirectly(s,p,answer.to)){play.reply=null;return null;}
 answer.tapped=answer.last=s.worldTick;
 return {kind:'splash',distance:0,...(paired?{rainPair:true}:{})};
}
function reserved(s,id){
 const play=scenes.get(s)?.play,tick=s.worldTick-1;
 return sips.get(s)?.get(id)?.last===tick||
  play?.last===tick&&(play.actor===id||play.reply?.id===id&&play.reply.tapped===null);
}
function outing(s){
 const scene=scenes.get(s),play=scene?.play;
 if(!play||play.last!==s.worldTick||s.offline||play.layout!==s.layoutRevision)return null;
 const pet=s.individuals.find(p=>p.id===play.actor&&p.active&&!p.mounted);
 if(!pet)return null;
 const answer=play.reply,pass=scene.pass;
 const responder=pass?.walker??(answer&&(play.paired||answer.last===s.worldTick||answer.tapped!==null)?answer.id:null);
 const companion=responder?s.individuals.find(p=>p.id===responder&&p.active&&!p.mounted):null;
 return {pet,point:play.point,started:play.started,rainEnd:scene.rain,
  companion,replyAt:pass?.tick??answer?.tapped??null,passing:!!pass,replySide:play.replySide,
  leadBank:play.leadBank,bankedLead:play.bankedLead,paired:!!play.paired,local:!!play.local,
  replyMoving:!!answer&&answer.last===s.worldTick&&answer.tapped===null};
}
function live(s){const current=outing(s);return current?.started!=null?{...current,pool:playPool(s,scenes.get(s).play)}:null;}
function cancel(s,id){
 if(id)sips.get(s)?.delete(id);else sips.delete(s);
 const scene=scenes.get(s);
 if(!scene)return;
 if(!id){scenes.delete(s);return;}
 scene.exits.delete(id);
 scene.departures.delete(id);
 scene.shakes.delete(id);
 const glance=scene.glances.get(id);
 if(glance)scene.glances.set(id,{...glance,tick:null});
 const step=scene.steps.get(id);
 if(step?.tick===s.worldTick)scene.steps.set(id,{...step,tick:null});
 if(scene.play?.actor===id)abandon(s,scene);
 else if(scene.play?.reply?.id===id&&(scene.play.reply.tapped===null||scene.play.reply.tapped===s.worldTick))scene.play.reply=null;
 if(scene.pass?.walker===id&&scene.pass.tick===s.worldTick)scene.pass=null;
}
function copyForTick(from,to){
 const scene=scenes.get(from);
 if(scene)scenes.set(to,{...scene,exits:new Map(scene.exits),departures:new Map(scene.departures),greeted:new Set(scene.greeted),
  shakes:new Map(scene.shakes),glances:new Map(scene.glances),steps:new Map(scene.steps),
  play:scene.play&&{...scene.play,reply:scene.play.reply&&{...scene.play.reply}}});
 const layout=basinLayouts.get(from);if(layout)basinLayouts.set(to,layout);
 const drinks=sips.get(from);if(drinks?.size)sips.set(to,new Map([...drinks].map(([id,sip])=>[id,{...sip}])));
 return to;
}
return {pocketCapacity,collectRunoff,rainPool,groundStep,groundWater,validateGround,groundPools,observeExit,shelterGreeting,shake,prepare,sip,offer,offerLocal,canJoin,keepReply,move,observePuddles,observePassers,glance,passRipple,walkRipples,invite,reply,reserved,outing,live,cancel,copyForTick};
});
