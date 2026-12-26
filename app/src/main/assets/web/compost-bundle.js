(function(root,factory){const api=factory();if(typeof module==='object')module.exports=api;else root.ForestCompostBundle=api;})(globalThis,function(){
'use strict';
const use=(file,global)=>typeof module==='object'?require('./'+file+'.js'):globalThis[global];
const Obj=()=>use('objects','ForestObjects'),Sh=()=>use('shelter','ForestShelter'),Space=()=>use('spatial','ForestSpace');
const Gobi=()=>use('meadow-gobi','ForestMeadowGobi');
const Vit=()=>use('vitals','ForestVitals'),Env=()=>use('environment','ForestEnvironment'),Litter=()=>use('litter','ForestLitter');
const MEAL=1.5, ACTION_SECONDS=2, RETRY=45, LOOK_AGAIN=4, ROUTE_RETRY=10;
const MAX_APPROACH=14, MAX_CARRY=55, REACH=.13, EPS=1e-8;
const MOTION_TEXT=Object.freeze({
 wrap:'넓은 잎을 접어 도시락을 싸고 있어요',
 carry:'잎 도시락을 들고 쉼터로 가고 있어요',
 drop:'쉼터에 잎 도시락을 내려놓고 있어요',
 eat:'잎 도시락을 펼쳐 먹고 있어요'
});
const allShelters=s=>[...(s.shelters?.facilities??[]),...(s.shelters?.stored??[])];
const isCarrier=p=>p.species==='duri';
const isCarrying=trip=>trip?.phase==='carry'||trip?.phase==='drop';
const source=(s,id)=>Obj().patch(s,id)||s.objects?.stored?.find(z=>z.id===id);
const clock=(phase,at)=>({phase,at});
const still=p=>({kind:'idle',distance:0,path:[{x:p.x,y:p.y}]});

// 겨울 억새: 억새 더미의 거름은 더피 더미처럼 숲의 거름 한도 밖이다. 거기서 싼 도시락도 한도에 세지 않는다.
const outside=(s,id)=>Gobi().isPile(id)||source(s,id)?.kind==='silvergrass';
function stored(s){
 const carrying=s.individuals.reduce((n,p)=>n+(isCarrying(p.bundleTrip)&&!outside(s,p.bundleTrip.source)?MEAL:0),0);
 return allShelters(s).reduce((n,f)=>n+(f.compostMeal?.fromGobi?0:f.compostMeal?.amount||0),carrying);
}
function localToWorld(f,u,v){
 const t=Sh().transform(f);
 return {x:(t.x+(f.flip?1-u:u)*(220+t.extra))/360,y:(t.y+v*300*t.sy)/576};
}
function worldToLocal(f,p){
 const t=Sh().transform(f),u=(p.x*360-t.x)/(220+t.extra);
 return {u:f.flip?1-u:u,v:(p.y*576-t.y)/(300*t.sy)};
}
function center(f){
 const poly=Sh().polygon(f);
 return {x:poly.reduce((total,p)=>total+p.x,0)/poly.length,y:poly.reduce((total,p)=>total+p.y,0)/poly.length};
}
function point(f,meal=f.compostMeal){
 if(!meal)return center(f);
 const q=localToWorld(f,meal.u,meal.v);
 return Sh().inPoly(q,Sh().polygon(f))?q:center(f);
}
function dropPoint(f,p){
 const mid=center(f),side=mid.x<p.x?-1:1;
 const q={x:p.x+side*.065,y:p.y-.009};
 if(Sh().inPoly(q,Sh().polygon(f)))return q;
 return {x:p.x+(mid.x-p.x)*.25,y:p.y+(mid.y-p.y)*.25};
}
function seatPoint(f){
 const q=point(f),side=center(f).x<q.x?-1:1;
 return {x:q.x+side*.026,y:q.y-.026};
}
function inReach(f,p){return Space().distance(point(f),p)<=REACH;}
function available(f,p){
 const meal=f?.compostMeal;
 if(!meal||meal.amount<=EPS||meal.by===p.id||meal.eater&&meal.eater!==p.id)return false;
 const band=Vit().band(p);
 return p.nutrition<(meal.eater===p.id?Vit().band(p,'n').mid:Vit().band(p,'n').warnLo);
}
function residentMeal(s,p){
 const f=Sh().facility(s,p.shelter?.facilityId);
 return f&&available(f,p)&&Sh().inside(s,p)&&inReach(f,p)?f:null;
}
function hasMeal(s,p){
 return Sh().inside(s,p)?!!residentMeal(s,p):
  s.shelters.facilities.some(f=>available(f,p));
}
function cancel(s,p){
 const trip=p.bundleTrip;
 if(!trip)return;
 if(isCarrying(trip)){
  const pile=source(s,trip.source);
  if(Gobi().isPile(trip.source)){
   if(pile&&s.worldTick<pile.until)pile.U+=MEAL;
  }else{
   if(!pile)throw Error('도시락을 원래 낙엽더미에 돌려놓을 수 없어요.');
   pile.U+=MEAL;
  }
 }
 delete p.bundleTrip;
 delete p.walkPlan;
 p.bundleAfter=s.worldTick+RETRY;
}
function prepare(s,held){
 for(const f of s.shelters.facilities){
  const meal=f.compostMeal;
  if(!meal?.eater)continue;
  const p=s.individuals.find(p=>p.id===meal.eater);
  if(!p||p.id===held||!available(f,p)||p.shelter?.facilityId!==f.id||!Sh().inside(s,p)||
   !inReach(f,p)||p.B<Vit().band(p).warnLo)delete meal.eater;
 }
 for(const p of s.individuals){
  const trip=p.bundleTrip;
  if(trip&&(!p.active||p.mounted||p.id===held||p.objectTask?.object!=='shelter'||
   p.shelter?.facilityId!==trip.facility||p.shelter.phase==='exiting'||needsCare(p)||
   Gobi().isPile(trip.source)&&!isCarrying(trip)&&!Gobi().pile(s,trip.source)))cancel(s,p);
 }
}
function needsCare(p){
 const band=Vit().band(p);
 return p.B<band.lo||p.nutrition<Vit().band(p,'n').lo||p.energy<20||p.wetRecovery||p.leafRecovery||p.burden>=40;
}
function clearForCollect(s,p){
 const band=Vit().band(p);
 return !s.environment.storm&&s.weather.wind<45&&
  Env().precipitation(s,'rain')+Env().precipitation(s,'snow')<.2&&p.energy>=22&&
  p.B>=band.warnLo&&p.nutrition>=Vit().band(p,'n').warnLo&&!needsCare(p);
}
function sourceReady(s,p,z){
 return z&&z.U>=MEAL&&z.W<=1&&(!Gobi().isPile(z.id)||s.worldTick<z.until)&&Obj().windAt(s,p,z,z.id)<45&&
  !s.individuals.some(other=>other.id!==p.id&&other.active&&
   other.objectTask?.kind==='nutrition'&&other.objectTask.object===z.id&&z.U<MEAL+.5);
}
function routeDistance(s,p,q){
 const route=Space().route(s,p,q,p.id,true);
 return route?.reduce((distance,step,i)=>distance+Space().distance(i?route[i-1]:p,step),0)??Infinity;
}
function collectSpot(s,p,pile,door,direct){
 const side=p.x<pile.x?-1:1;
 // A small curl reaches a short way to either side. Use the ordinary compost
 // contact footprint and walkable routes rather than stopping on the heap.
 for(const q of [{x:pile.x+side*.056,y:pile.y+.005},{x:pile.x-side*.056,y:pile.y+.005}]){
  if(!Obj().fits(s,p,pile.id,q,'nutrition')||!Space().walkable(s,q,p.id)||
   s.individuals.some(other=>other.id!==p.id&&other.active&&Sh().overlap(p,q,other)))continue;
  const detour=routeDistance(s,p,q)+routeDistance(s,{...p,...q},door)-direct;
  if(detour<=.14)return q;
 }
 return null;
}
function start(s,p,f){
 if(!isCarrier(p)||p.shelter.phase!=='moving'||p.objectTask?.object!=='shelter'||
  p.bundleAfter>s.worldTick||f.compostMeal||!clearForCollect(s,p)||
  s.individuals.some(other=>other.id!==p.id&&other.bundleTrip?.facility===f.id))return null;
 const door=Sh().entry(f,p.shelter),direct=Space().distance(p,door);
 const nearby=[...Litter().piles(s),...Obj().patchesOf(s,'litter'),...Gobi().piles(s)]
  .filter(z=>Space().distance(p,z)<=.19&&sourceReady(s,p,z))
  .sort((a,b)=>Space().distance(p,a)-Space().distance(p,b)).slice(0,3);
 // A walk can start far from the compost. Check again as the friend moves;
 // a failed path search can wait longer than a simple proximity check.
 p.bundleAfter=s.worldTick+(nearby.length?ROUTE_RETRY:LOOK_AGAIN);
 for(const z of nearby){
  const q=collectSpot(s,p,z,door,direct);
  if(!q)continue;
  delete p.walkPlan;
  return p.bundleTrip={...clock('approach',s.worldTick),source:z.id,facility:f.id,
   layout:s.layoutRevision,x:q.x,y:q.y};
 }
 return null;
}
function beforeMove(s,p,event){
 const f=Sh().facility(s,p.shelter?.facilityId);
 const trip=p.bundleTrip||(f&&start(s,p,f));
 if(!trip)return null;
 if(!f||f.id!==trip.facility||trip.layout!==s.layoutRevision||f.compostMeal||
  trip.phase==='carry'&&s.worldTick-trip.at>=MAX_CARRY||
  p.shelter.phase==='exiting'||p.objectTask?.object!=='shelter'){
  cancel(s,p);
  return null;
 }
 if(isCarrying(trip))return null;
 const z=Obj().patch(s,trip.source);
 if(!clearForCollect(s,p)||!sourceReady(s,p,z)||s.worldTick-trip.at>MAX_APPROACH){
  cancel(s,p);
  return null;
 }
 if(trip.phase==='approach'){
  if(Space().distance(p,trip)>.002){
   const move=Space().travel(s,p,trip);
   if(!move.distance){cancel(s,p);return null;}
   return move;
  }
  Object.assign(trip,clock('wrap',s.worldTick));
 }
 if(s.worldTick-trip.at<ACTION_SECONDS)return {...still(p),bundle:{...clock('wrap',trip.at),x:z.x,y:z.y}};
 z.U-=MEAL;
 Object.assign(trip,clock('carry',s.worldTick));
 delete p.walkPlan;
 event(s,'bundle-pickup',p.name+'가 양분을 모아 잎 도시락을 싸요.',{individual:p.id,amount:MEAL,object:z.id,viewPoint:{x:z.x,y:z.y}});
 return null;
}
function afterMove(s,p,event){
 const trip=p.bundleTrip;
 if(!isCarrying(trip))return null;
 const f=Sh().facility(s,trip.facility);
 if(!f||p.shelter?.facilityId!==f.id||p.shelter.phase==='exiting'){cancel(s,p);return null;}
 if(!Sh().inside(s,p))return clock('carry',trip.at);
 if(trip.phase==='carry')Object.assign(trip,clock('drop',s.worldTick));
 const q=dropPoint(f,p);
 if(s.worldTick-trip.at<ACTION_SECONDS)return {...clock('drop',trip.at),...q};
 f.compostMeal={amount:MEAL,by:p.id,at:s.worldTick,...worldToLocal(f,q)};
 if(Gobi().isPile(trip.source)){
  f.compostMeal.fromGobi=true;
  const pile=Gobi().pile(s,trip.source);
  if(pile&&s.worldTick<pile.until)pile.lastEatenAt=s.worldTick;
 }else if(outside(s,trip.source))f.compostMeal.fromGobi=true;   // 한도 밖에서 온 도시락이라는 표시를 같이 쓴다.
 delete p.bundleTrip;
 use('skills','ForestSkills').recordUse(s,p,null,'친구가 먹을 잎 도시락을 쉼터에 챙겨 뒀어요.');
 event(s,'bundle-place',p.name+'가 쉼터에 잎 도시락을 두고 가요.',{individual:p.id,amount:MEAL,object:f.id,viewPoint:q});
 return null;
}
function receive(s,p,requests,event){
 const f=residentMeal(s,p);
 if(!f||p.B<Vit().band(p).warnLo||p.motion.distance>0||p.motion.bundle)return;
 const meal=f.compostMeal,q=point(f);
 const amount=Math.min(Obj().feedingRate(p),Vit().band(p).mid-p.nutrition);
 if(amount<=EPS)return;
 const at=meal.eater===p.id?meal.started:s.worldTick;
 meal.eater=p.id;
 meal.started=at;
 Obj().requestNutrition(s,p,requests,meal,'amount',f.id,amount,n=>{
  p.motion.kind='groom';
  p.motion.bundle={...clock('eat',at),...q};
  if(meal.lastEater!==p.id){
   meal.lastEater=p.id;
   event(s,'bundle-eat',p.name+'가 쉼터에서 '+(s.individuals.find(other=>other.id===meal.by)?.name||'윌링키')+'가 싸 둔 잎 도시락을 펼쳐 먹어요.',
    {individual:p.id,companion:meal.by,object:f.id,viewPoint:q});
  }
 },{fromGobi:meal.fromGobi});
}
function finish(s){
 for(const f of s.shelters.facilities)if(f.compostMeal?.amount<=EPS)delete f.compostMeal;
}
function status(s,p){
 const text=p.motion?.tick===s.worldTick&&MOTION_TEXT[p.motion.bundle?.phase];
 return text||(!p.active||p.mounted?null:
  p.bundleTrip?.phase==='approach'?'쉼터로 가는 길에 도시락 재료를 챙기러 가요':
  p.objectTask?.reason==='bundleMeal'&&!Sh().inside(s,p)?'잎 도시락을 먹으러 쉼터로 가고 있어요':null);
}
function validate(s){
 const tick=t=>Number.isSafeInteger(t)&&t>=0&&t<=s.worldTick;
 const people=new Map(s.individuals.map(p=>[p.id,p])),facilities=allShelters(s),destinations=new Set();
 // 도시락을 싸 둔 친구가 숲으로 떠나도 도시락은 쉼터에 남는다.
 const packer=id=>people.get(id)||(s.departed||[]).find(p=>p.id===id);
 const fail=()=>{throw Error('쉼터 잎 도시락 기록을 확인해 주세요.');};
 for(const f of facilities){
  if(f.compostMeal===undefined)continue;
  const m=f.compostMeal;
  if(!m||!Number.isFinite(m.amount)||m.amount<=0||m.amount>MEAL||!packer(m.by)||!isCarrier(packer(m.by))||!tick(m.at)||
   !Number.isFinite(m.u)||m.u<0||m.u>1||!Number.isFinite(m.v)||m.v<0||m.v>1||
   m.eater!==undefined&&(m.eater===m.by||!people.has(m.eater)||!tick(m.started))||
   m.lastEater!==undefined&&!people.has(m.lastEater)||m.fromGobi!==undefined&&m.fromGobi!==true)fail();
 }
 for(const p of s.individuals){
  if(p.bundleAfter!==undefined&&(!Number.isSafeInteger(p.bundleAfter)||p.bundleAfter<0))fail();
  const t=p.bundleTrip;
  if(t===undefined)continue;
  const gobi=Gobi().isPile(t?.source);
  if(!isCarrier(p)||!t||!['approach','wrap','carry','drop'].includes(t.phase)||!tick(t.at)||
   !Number.isSafeInteger(t.layout)||t.layout<0||t.layout>s.layoutRevision||
   !Number.isFinite(t.x)||!Number.isFinite(t.y)||Obj().kindOf(t.source)!=='litter'||
   (gobi?!isCarrying(t)&&!Gobi().hasPile(s,t.source):!source(s,t.source))||
   !facilities.some(f=>f.id===t.facility)||destinations.has(t.facility))fail();
  destinations.add(t.facility);
 }
}
return {MEAL,ACTION_SECONDS,stored,point,seatPoint,inReach,available,residentMeal,hasMeal,cancel,prepare,beforeMove,afterMove,receive,finish,status,validate};
});
