(function(root,factory){
 const api=factory(typeof module==='object'?require('./spatial.js'):root.ForestSpace,
  typeof module==='object'?require('./vitals.js'):root.ForestVitals,
  typeof module==='object'?require('./objects.js'):root.ForestObjects,
  typeof module==='object'?require('./environment.js'):root.ForestEnvironment,
  typeof module==='object'?require('./lake-leaves.js'):root.ForestLakeLeaves,
  typeof module==='object'?require('./world.js'):root.ForestWorld,
  typeof module==='object'?require('./shelter.js'):root.ForestShelter);
 if(typeof module==='object')module.exports=api;else root.ForestQuietSocial=api;
})(globalThis,function(Space,V,Objects,E,Leaves,World,Shelter){
'use strict';
const SIT_SECONDS=3,SIT_GAP=80;
const pauses=new WeakMap();
function copyForTick(from,to){
 const pause=pauses.get(from);
 if(pause)pauses.set(to,pause);
 return to;
}
function rockHost(s,p){
 return p.active&&!p.mounted&&!p.skill&&!p.skillHold&&!p.wetRecovery&&!p.leafRecovery&&!p.shelterRequest&&
  p.objectTask?.arrived&&V.restingAt(p,'rock')&&p.objectTask.reason!=='sleep'&&
  Space.distance(p,p.objectTask)<.012&&Space.onRock(s,p);
}
function meadowGround(s,p){
 return World.regionAt(s,p)==='south'&&!World.inWater(s,p)&&!Space.onRock(s,p)&&!Shelter.cover(s,p);
}
function silvergrassSeat(s,p){
 return Objects.regionalMeadowSafe(s,p)&&!Space.onRock(s,p)&&
  !Shelter.cover(s,p)&&Objects.meadowWindbreak(s,p);
}
function restPlace(s,p){
 if(rockHost(s,p))return 'rock';
 const t=p.stroll;
 const regular=p.meadowShelter;
 if(t?.regional==='lee'&&t.layout===s.layoutRevision&&regular?.visits>=2&&Space.distance(p,regular)<.12&&
  Leaves.free(p)&&p.shelter?.phase==='outside'&&!V.sleepTime(s,p)&&!Object.values(Objects.needs(p)).some(Boolean)&&
  Objects.strollPose(s,p)?.pose==='sit'&&silvergrassSeat(s,p))return 'lee';
 if(t?.south&&Leaves.free(p)&&!V.sleepTime(s,p)&&Objects.strollPose(s,p)?.meadow&&
  meadowGround(s,p))return 'meadow';
 return null;
}
function restFrame(s,held,busy,meadowPools){
 const previous=pauses.get(s);
 if(!V.isDay(s)||s.weather.wind>=35||s.environment.storm||E.precipitation(s,'rain')+E.precipitation(s,'snow')>=.04){
  if(previous?.guest)pauses.set(s,{after:previous.after});
  return null;
 }
 const hosts=new Map();
 for(const p of s.individuals){
  if(p.id===held||busy.has(p.id))continue;
  const place=restPlace(s,p);
  if(place)hosts.set(p.id,{p,place});
 }
 if(!hosts.size&&!previous?.guest)return null;
 const pools=[...hosts.values()].some(h=>h.place==='meadow'||h.place==='lee')?meadowPools():[];
 const wet=p=>pools.some(q=>Space.distance(q.point,p)<q.radius);
 for(const [id,h] of hosts)if(h.place!=='rock'&&wet(h.p))hosts.delete(id);
 return {hosts,previous,used:null,wet};
}
function sitBesideRestingFriend(s,p,frame){
 if(!frame||frame.used||!Leaves.strolling(p)||p.stroll.firstSouth||p.stroll.stormLog||p.energy<45||V.sleepTime(s,p)||
  Object.values(Objects.needs(p)).some(Boolean))return null;
 let moment=frame.previous;
 const canSit=place=>place==='rock'||!frame.wet(p)&&(place==='lee'?silvergrassSeat(s,p):meadowGround(s,p));
 if(moment?.guest){
  if(moment.guest!==p.id||s.worldTick>=moment.until)return null;
  const host=frame.hosts.get(moment.host);
  if(!host||host.place!==moment.place||!canSit(moment.place)||Space.distance(host.p,p)>.25||
   Space.distance(p,moment.spot)>.006||p.stroll.since!==moment.route)return null;
 }else{
  if(moment&&s.worldTick<moment.after)return null;
  const host=[...frame.hosts.values()].find(({p:q,place})=>q!==p&&canSit(place)&&
   (place==='rock'||q.stroll.arrivedAt+q.stroll.linger-1-s.worldTick>=SIT_SECONDS)&&Space.distance(q,p)<=.22&&
   Space.distance(q,p)>=(Space.diameter(q)+Space.diameter(p))*.68);
  if(!host||Space.onRock(s,p)||!Space.walkable(s,p,p.id)||
   s.individuals.some(q=>q.active&&q.id!==p.id&&Space.distance(q,p)<.4*(Space.diameter(q)+Space.diameter(p))))return null;
  moment={host:host.p.id,place:host.place,guest:p.id,spot:{x:p.x,y:p.y},route:p.stroll.since,since:s.worldTick,
   until:s.worldTick+SIT_SECONDS,after:s.worldTick+SIT_GAP};
 }
 frame.used=moment;
 p.stroll.deadline++;
 return {kind:'rest',distance:0,quietSeat:true};
}
function markPair(a,b,kind,tick){
 a.motion.quietLook={id:b.id,kind,tick};b.motion.quietLook={id:a.id,kind,tick};
}
function markShelfInvitation({host,guest,seat},tick){
 host.motion.quietLook={id:guest.id,kind:'shelf-invite',tick,seat};
 guest.motion.quietLook={id:host.id,kind:'shelf-answer',tick};
}
function finishRest(s,frame,onLee){
 if(!frame)return;
 const {used,previous}=frame;
 if(!used){if(previous?.guest)pauses.set(s,{after:previous.after});return;}
 const host=frame.hosts.get(used.host)?.p,guest=s.individuals.find(p=>p.id===used.guest);
 pauses.set(s,used);
 if(host&&guest?.motion?.quietSeat&&restPlace(s,host)===used.place&&['rest','idle'].includes(host.motion?.kind)&&
  !host.motion.distance){
  markPair(host,guest,used.place,used.since);
  if(used.place==='lee'&&s.worldTick===used.since)onLee?.(host,guest);
 }
}
function glance(s,p,pos,fraction,reduced,inView){
 const cue=p.motion?.quietLook;
 if(!cue)return null;
 const other=s.individuals.find(q=>q.id===cue.id&&q.active&&!q.mounted);
 if(!other||!inView(other))return null;
 const age=s.worldTick+fraction-cue.tick;
 if(cue.kind==='shelf-invite'){
  if(age<0||age>=1)return null;
  const first=age<.42,point=first?other:cue.seat;
  const phase=first?age/.42:(age-.42)/.58;
  return {side:Math.sign(point.x-pos.x),amount:reduced?0:Math.sin(Math.PI*phase),kind:cue.kind};
 }
 const side=Math.sign(other.x-pos.x);
 const seconds=cue.kind==='shelf-answer'?1:1.75;
 const within=age>=0&&age<seconds;
 if(!within)return null;
 const amount=Math.max(0,Math.min(1,age/.24,(seconds-age)/.42))*.72;
 return {side,amount:reduced?0:amount,kind:cue.kind};
}
return {copyForTick,restFrame,sitBesideRestingFriend,finishRest,markPair,markShelfInvitation,glance};
});
