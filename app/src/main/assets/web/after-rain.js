(function(root,factory){
 const api=factory(name=>typeof module==='object'?require('./'+name+'.js'):root[{
  environment:'ForestEnvironment',vitals:'ForestVitals',spatial:'ForestSpace',shelter:'ForestShelter',
  world:'ForestWorld',objects:'ForestObjects',skills:'ForestSkills',recruitment:'ForestRecruitment'
 }[name]]);
 if(typeof module==='object')module.exports=api;else root.ForestAfterRain=api;
})(globalThis,function(dep){
'use strict';
const PLAY_SECONDS=4,WINDOW=60,FADE=10,EXIT_WINDOW=18,REACH=.30,APPROACH=8,MIN_WATER=.6;
const POCKET_CAP=1.6,POCKET_SHARE=.34;
const SURFACES={rock:.28,crevice:.25,shade:.34,litter:.23};
const scenes=new WeakMap();
const lastRain=s=>s.weather.lastRainEnd;
function readyWeather(s){
 const E=dep('environment'),age=s.worldTick-lastRain(s);
 return lastRain(s)>=0&&age>=FADE&&age<=FADE+WINDOW&&s.weather.kind!=='rain'&&s.weather.kind!=='snow'&&
  !s.environment.storm&&s.weather.wind<30&&E.precipitation(s,'rain')===0&&E.precipitation(s,'snow')===0&&dep('vitals').isDay(s);
}
function readyFriend(s,p,leaving=false){
 const V=dep('vitals'),band=V.band(p),task=p.objectTask;
 const freeVisit=leaving&&task?.free&&!task.arrived&&task.object!=='shelter';
 return p.active&&!p.mounted&&p.shelter?.phase==='outside'&&!p.shelterRequest&&
  (!task||freeVisit)&&!p.stroll&&!p.skill&&!p.skillHold&&!p.warmVisit&&!p.wetRecovery&&!p.leafRecovery&&
  !p.sleepHere&&!p.restSelf&&!p.braceHere&&(p.action==='wander'||freeVisit)&&p.damage<10&&p.burden<30&&
  !p.objectNeeds?.water&&!p.objectNeeds?.nutrition&&!p.objectNeeds?.energy&&
  p.B>=band.warnLo&&p.B<=band.hi&&p.nutrition>=band.warnLo&&p.energy>=55&&!dep('objects').coldCall(s,p);
}
function observeExit(s,p,facilityId){
 const rain=lastRain(s),age=s.worldTick-rain;
 if(rain<0||age<0||age>FADE+WINDOW||s.weather.afterRainPlayedAt===rain)return;
 let scene=scenes.get(s);
 if(scene?.rain!==rain){scene={rain,exits:new Map(),play:null};scenes.set(s,scene);}
 scene.exits.set(p.id,{facilityId,until:s.worldTick+EXIT_WINDOW,layout:s.layoutRevision});
}
function source(s,kind,id){
 return kind==='rain'?dep('objects').patch(s,id):dep('skills').puddles(s).find(w=>w.id===id);
}
function collectRunoff(s,z,rain){
 const old=z.rainPocket??0;
 if(!old&&rain<=0)return rain;
 if(dep('objects').kindOf(z.id)!=='crevice')return rain;
 // Water on the bare rock collects at its foot before the rest reaches the soil.
 const catchment=Math.min(POCKET_CAP-old,Math.max(0,rain)*POCKET_SHARE);
 const evaporation=rain>0 ? .10 : .48+.32*s.climate.L/100+.32*s.weather.wind/100;
 const loss=Math.min(old+catchment,evaporation/60);
 const left=old+catchment-loss;
 if(left>0)z.rainPocket=left;else delete z.rainPocket;
 s.ledger.evaporation+=loss;
 return rain-catchment;
}
const surfaceWater=z=>z.W+(z.rainPocket??0);
function rainPool(s,z,min=MIN_WATER){
 const O=dep('objects'),type=O.kindOf(z.id),base=SURFACES[type];
 const amount=surfaceWater(z);
 if(!base||amount<min||!z.rainEpoch||z.rainEpoch!==s.weather.rainEpoch)return null;
 const size=base*O.scale(s,z.id),runoff=type==='crevice'||type==='rock';
 const offset=runoff ? .028 : -size*.016;
 return {point:{x:z.x+size*.13,y:z.y+offset},radius:size*.15,runoff,amount};
}
function spots(s,p,hut){
 const S=dep('spatial'),Sh=dep('shelter'),W=dep('world'),door=Sh.entry(hut),near=[];
 const add=(kind,id,point,radius)=>{
  if(S.distance(door,point)<=.42&&S.distance(p,point)<=REACH)near.push({kind,id,point,radius});
 };
 for(const z of s.patches){
  const pool=z.rainEpoch===s.weather.lastRainEpoch&&rainPool(s,z);
  if(pool)add('rain',z.id,pool.point,pool.radius);
 }
 for(const d of dep('skills').puddles(s))if(d.W>=MIN_WATER)add('puddle',d.id,{x:d.x,y:d.y},.035);
 near.sort((a,b)=>S.distance(a.point,p)-S.distance(b.point,p));
 for(const item of near.slice(0,2)){
  const {point,radius}=item;
  for(const [dx,dy] of [[0,0],[.68,0],[-.68,0],[.48,.23],[0,.34]]){
   const to={x:point.x+dx*radius,y:point.y+dy*radius};
   if(S.distance(p,to)>REACH||Sh.cover(s,to)||W.onIce(s,to)||!S.walkable(s,to,p.id)||!S.segment(s,p,to,p.id))continue;
   if(s.individuals.some(q=>q!==p&&q.active&&!q.mounted&&S.distance(q,to)<(S.diameter(p)+S.diameter(q))*.55))continue;
   return {...item,to};
  }
 }
 return null;
}
function available(s,play){
 if(!readyWeather(s)||play.layout!==s.layoutRevision)return false;
 const pool=source(s,play.kind,play.id);
 return !!pool&&surfaceWater(pool)>=MIN_WATER;
}
function prepare(s,held,busy){
 const scene=scenes.get(s);
 if(!scene)return;
 if(scene.rain!==lastRain(s)||s.worldTick>scene.rain+FADE+WINDOW){scenes.delete(s);return;}
 const play=scene.play;
 if(play&&(play.actor===held||busy.has(play.actor)||s.world?.lake?.boat?.rider===play.actor||
    s.world?.lake?.swim?.ids.includes(play.actor)||!available(s,play)))scene.play=null;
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
  play=scene.play={...spot,actor:p.id,layout:s.layoutRevision,deadline:s.worldTick+APPROACH,started:null};
 }
 if(play.actor!==p.id)return null;
 if(!readyFriend(s,p)||!available(s,play)){scene.play=null;return null;}
 if(play.started===null){
  const S=dep('spatial');
  if(S.distance(p,play.to)>=.001){
   if(s.worldTick>play.deadline||!S.segment(s,p,play.to,p.id)){scene.play=null;return null;}
   const motion=S.travel(s,p,play.to,APPROACH);
   if(!motion.distance&&!motion.arrived){scene.play=null;return null;}
   p.nextObjectChoice=Math.max(p.nextObjectChoice??0,s.worldTick+2);
   play.last=s.worldTick;
   return motion;
  }
  if(s.worldTick>scene.rain+FADE+WINDOW-PLAY_SECONDS){scene.play=null;return null;}
  play.started=s.worldTick;
  s.weather.afterRainPlayedAt=scene.rain;
 }
 if(s.worldTick-play.started>=PLAY_SECONDS){
  scene.play=null;
  event(s,'after-rain',dep('recruitment').josa(p.name,'이','가')+' 비가 갠 뒤 웅덩이에서 물장구를 쳤어요.',
   {individual:p.id,viewPoint:play.point,rainEnd:scene.rain});
  return null;
 }
 // Normal needs are checked every tick. Defer only the next discretionary visit.
 p.nextObjectChoice=Math.max(p.nextObjectChoice??0,s.worldTick+2);
 play.last=s.worldTick;
 return {kind:'splash',distance:0};
}
function outing(s){
 const scene=scenes.get(s),play=scene?.play;
 if(!play||play.last!==s.worldTick||s.offline||play.layout!==s.layoutRevision)return null;
 const pet=s.individuals.find(p=>p.id===play.actor&&p.active&&!p.mounted);
 return pet?{pet,point:play.point,started:play.started,rainEnd:scene.rain}:null;
}
function live(s){const current=outing(s);return current?.started!=null?current:null;}
function cancel(s,id){
 const scene=scenes.get(s);
 if(!scene)return;
 if(!id){scenes.delete(s);return;}
 scene.exits.delete(id);
 if(scene.play?.actor===id)scene.play=null;
}
function copyForTick(from,to){
 const scene=scenes.get(from);
 if(scene)scenes.set(to,{...scene,exits:new Map(scene.exits),play:scene.play&&{...scene.play}});
 return to;
}
return {POCKET_CAP,collectRunoff,rainPool,observeExit,prepare,move,outing,live,cancel,copyForTick};
});
