(function(root,factory){const api=factory();if(typeof module==='object')module.exports=api;else root.ForestWarmStone=api;})(globalThis,function(){
'use strict';
const dep=n=>typeof module==='object'?require('./'+n+'.js'):globalThis[{vitals:'ForestVitals',spatial:'ForestSpace',objects:'ForestObjects',shelter:'ForestShelter',world:'ForestWorld',environment:'ForestEnvironment'}[n]];
const RULE=Object.freeze({cooldown:30,max:2,reach:.23,seatGap:.074,minStay:8,maxStay:12,walk:18,retry:15});
const EMPTY=Object.freeze([]);
const list=s=>s.skills?.stones??EMPTY;
const live=(s,stone)=>stone.until>s.worldTick;
const get=(s,id)=>list(s).find(stone=>stone.id===id&&live(s,stone));
const inRange=(s,p)=>list(s).some(stone=>live(s,stone)&&dep('spatial').distance(p,stone)<=RULE.reach);
const full=(s,p)=>list(s).filter(stone=>stone.by===p.id&&live(s,stone)).length>=RULE.max;

function fitsWeather(s,p){
 const V=dep('vitals'),band=V.band(p);
 return p.active&&!p.mounted&&!p.sleepHere&&!p.braceHere&&!p.wetRecovery&&!p.leafRecovery&&
  p.burden<40&&p.damage<10&&p.B>=band.warnLo&&p.B<=band.hi&&p.nutrition>=V.band(p,'n').warnLo&&
  !(p.settleUntil>=s.worldTick)&&!p.guideTo&&!V.sleepTime(s,p)&&s.weather.wind<60&&!s.environment?.storm&&
  dep('environment').precipitation(s,'rain')<.35;
}
function guest(s,p){
 if(!p||p.warmVisit||p.warmReturnAt>s.worldTick||p.skill||p.skillHold||p.carriedLeaf||
   p.stroll?.shelf||p.stroll?.perch||p.stroll?.lake||p.stroll?.puddle||p.stroll?.board||
   !dep('vitals').isCold(s,p)||!fitsWeather(s,p))return false;
 if(p.objectTask?.reason==='warm')return ['outside','moving','waitingOutside','rerouting'].includes(p.shelter?.phase??'outside');
 return !p.shelterRequest&&!p.shelter?.facilityId&&(!p.objectTask||p.objectTask.free);
}

function ground(s,q,obs){
 return !dep('world').inWater(s,q)&&!dep('shelter').cover(s,q)&&dep('spatial').walkable(s,q,undefined,undefined,obs);
}
const point=(stone,side)=>({x:stone.x+(side?1:-1)*RULE.seatGap,y:stone.y+.006});
function freeSeat(s,p,at,obs,others){
 const S=dep('spatial');
 return ground(s,at,obs)&&S.walkable(s,at,p.id,undefined,obs)&&S.segment(s,p,at,p.id,obs)&&
  !others.some(q=>S.distance(q,at)<.4*(S.diameter(q)+S.diameter(p))||
   q.warmVisit&&S.distance(q.warmVisit,at)<.4*(S.diameter(q)+S.diameter(p)));
}
function landing(s,actor,target,planned){
 const S=dep('spatial'),obs=S.obstacles(s),dir=target.x<actor.x?-1:1;
 const spots=[[-dir*.047,0],[dir*.047,0],[0,.033]].map(([dx,dy])=>({x:target.x+dx,y:target.y+dy}));
 if(planned&&Number.isFinite(planned.x)&&S.distance(target,planned)<=.14)spots.unshift(planned);
 const others=s.individuals.filter(p=>p.active&&!p.mounted),V=dep('vitals');
 const share=V.temperature(s,actor).value<V.tempBand(actor).lo;
 let fallback=null;
 for(const q of spots){
  if(!ground(s,q,obs)||!S.segment(s,target,q,target.id,obs))continue;
  const first=target.x<=q.x?0:1;
  const side=[first,1-first].find(i=>freeSeat(s,target,point(q,i),obs,others.filter(p=>p!==target)));
  if(side===undefined)continue;
  if(!share||freeSeat(s,actor,point(q,1-side),obs,others.filter(p=>p!==actor)))return q;
  fallback??=q;
 }
 return fallback;
}
function place(s,p,q,amount,seconds,scale){
 const st=s.skills;
 const stone={id:'warm:'+st.nextId++,by:p.id,x:q.x,y:q.y,born:s.worldTick,until:s.worldTick+seconds,amount,scale,layout:s.layoutRevision};
 (st.stones??=[]).push(stone);
 return stone;
}
function leave(s,p,wait=RULE.retry){
 if(!p.warmVisit)return;
 delete p.warmVisit;delete p.walkPlan;
 p.warmReturnAt=s.worldTick+wait;
 p.nextObjectChoice=s.worldTick;
 p.action='wander';p.target=null;p.actionSeconds=0;
}
function seat(s,p,stone,obs){
 const S=dep('spatial'),others=s.individuals.filter(q=>q!==p&&q.active&&!q.mounted);
 const side=p.x<=stone.x?0:1, speed=S.gait({...p,action:'wander',drinkCycle:false},s).speed;
 for(const i of [side,1-side]){
  if(others.some(q=>q.warmVisit?.stone===stone.id&&q.warmVisit.seat===i))continue;
  const at=point(stone,i);
  const walk=Math.ceil(S.distance(p,at)/speed);
  if(walk>=RULE.walk||stone.until-s.worldTick<walk+RULE.minStay||!freeSeat(s,p,at,obs,others))continue;
  return {...at,stone:stone.id,seat:i,deadline:Math.min(stone.until-RULE.minStay,s.worldTick+RULE.walk),
   layout:s.layoutRevision,stalled:0};
 }
 return null;
}
function visit(s,p,specific,extraReach=0){
 if(!list(s).length||!guest(s,p))return false;
 const S=dep('spatial');
 const near=(specific?[specific]:list(s)).filter(stone=>live(s,stone)&&S.distance(p,stone)<=RULE.reach+extraReach);
 if(!near.length||dep('vitals').temperature(s,p).value>=dep('vitals').tempBand(p).lo)return false;
 near.sort((a,b)=>S.distance(p,a)-S.distance(p,b)||a.born-b.born);
 const obs=S.obstacles(s);
 for(const stone of near){
  const target=seat(s,p,stone,obs);
  if(!target)continue;
  dep('objects').release(s,p,'interrupt');
  dep('shelter').release(p,s.worldTick);delete p.shelterRequest;
  if(s.shelters.nextGuest===p.id)delete s.shelters.nextGuest;
  delete p.stroll;delete p.walkPlan;
  p.action='wander';p.drinkCycle=false;p.warmVisit=target;
  return true;
 }
 // A full or blocked nearby stone needs no route checks on every tick.
 p.warmReturnAt=s.worldTick+RULE.retry;
 return false;
}
function join(s,p,stone){
 return stone?.by===p.id&&visit(s,p,stone,.12);
}
function keep(s,p){
 const t=p.warmVisit;
 return !!(t&&t.layout===s.layoutRevision&&!p.skill&&!p.skillHold&&!p.objectTask&&!p.shelterRequest&&
  !p.shelter?.facilityId&&dep('vitals').isCold(s,p)&&fitsWeather(s,p)&&get(s,t.stone)&&
  (t.until===undefined?s.worldTick<=t.deadline:t.until>s.worldTick));
}
function at(s,p){
 const t=p?.warmVisit;
 if(!t?.until||t.layout!==s.layoutRevision||t.until<=s.worldTick||Math.abs(p.x-t.x)>.001||Math.abs(p.y-t.y)>.001)return null;
 return get(s,t.stone)??null;
}
function visitors(s,stone){
 return s.individuals.filter(p=>p.active&&p.warmVisit?.stone===stone.id);
}
function act(s,p){
 if(!keep(s,p)){leave(s,p);return null;}
 const t=p.warmVisit,S=dep('spatial');
 if(t.until!==undefined){
  if(at(s,p)){p.action='rest';return {kind:'bask',distance:0};}
  leave(s,p);return null;
 }
 p.action='wander';p.drinkCycle=false;
 const movement=S.travel(s,p,t,6);
 if(movement.arrived){
  const stay=RULE.minStay+(s.worldTick+t.seat)%(RULE.maxStay-RULE.minStay+1);
  t.until=Math.min(get(s,t.stone).until,s.worldTick+stay);
  p.action='rest';
  delete p.walkPlan;
  return {...movement,kind:movement.distance?'walk':'bask'};
 }
 t.stalled=movement.distance?0:t.stalled+1;
 if(t.stalled>=3)leave(s,p);
 return movement;
}
function prune(s,held,busy){
 const stones=s.skills?.stones;
 if(stones?.length){
  let obs;
  for(let i=stones.length-1;i>=0;i--){
   const stone=stones[i];
   if(!live(s,stone)||stone.layout!==s.layoutRevision&&!ground(s,stone,obs??=dep('spatial').obstacles(s)))stones.splice(i,1);
   else if(stone.layout!==s.layoutRevision)stone.layout=s.layoutRevision;
  }
 }
 for(const p of s.individuals){
  if(p.warmVisit&&(p.id===held||busy.has(p.id)||!keep(s,p)))leave(s,p);
  if(p.warmReturnAt<=s.worldTick)delete p.warmReturnAt;
 }
}
function validate(s,levels){
 if(s.skills?.stones!==undefined&&!Array.isArray(s.skills.stones))throw Error('온돌 기록을 확인해 주세요.');
 const stones=new Map(),owners=new Map(),seats=new Set();
 const fail=()=>{throw Error('온돌과 몸 녹이는 자리 기록을 확인해 주세요.');};
 for(const stone of list(s)){
  if(!stone||typeof stone.id!=='string'||!/^warm:[1-9]\d*$/.test(stone.id)||Number(stone.id.slice(5))>=s.skills.nextId||
   stones.has(stone.id)||typeof stone.by!=='string'||!(stone.born<=s.worldTick)||
   ![stone.born,stone.until,stone.layout].every(Number.isSafeInteger)||stone.born<0||stone.layout<0||stone.layout>s.layoutRevision||
   ![stone.x,stone.y].every(Number.isFinite)||!(stone.scale>=.65&&stone.scale<=1)||
   !levels.amount.some((n,i)=>n===stone.amount&&stone.until-stone.born===levels.seconds[i]))fail();
  stones.set(stone.id,stone);owners.set(stone.by,(owners.get(stone.by)||0)+1);
  if(owners.get(stone.by)>RULE.max)fail();
 }
 for(const p of s.individuals){
  const v=p.warmVisit;
  if(p.warmReturnAt!==undefined&&(!Number.isSafeInteger(p.warmReturnAt)||p.warmReturnAt<0||p.warmReturnAt>s.worldTick+RULE.retry))fail();
  if(v===undefined)continue;
  const stone=v&&stones.get(v.stone),key=v&&v.stone+':'+v.seat;
  if(!stone||![0,1].includes(v.seat)||seats.has(key)||!Number.isSafeInteger(v.layout)||v.layout<0||v.layout>s.layoutRevision||
   !Number.isSafeInteger(v.stalled)||v.stalled<0||v.stalled>=3||!Number.isSafeInteger(v.deadline)||
   v.deadline>stone.until-RULE.minStay||v.x!==stone.x+(v.seat?1:-1)*RULE.seatGap||v.y!==stone.y+.006||
   v.until!==undefined&&(!Number.isSafeInteger(v.until)||v.until>stone.until||v.until>s.worldTick+RULE.maxStay))fail();
  seats.add(key);
 }
}
return {RULE,list,get,inRange,full,guest,landing,place,visit,join,keep,at,visitors,act,leave,prune,validate};
});
