(function(root,factory){
 const api=factory(typeof module==='object'?require('./spatial.js'):root.ForestSpace,
  typeof module==='object'?require('./vitals.js'):root.ForestVitals,
  typeof module==='object'?require('./objects.js'):root.ForestObjects,
  typeof module==='object'?require('./environment.js'):root.ForestEnvironment,
  typeof module==='object'?require('./lake-leaves.js'):root.ForestLakeLeaves);
 if(typeof module==='object')module.exports=api;else root.ForestQuietSocial=api;
})(globalThis,function(Space,V,Objects,E,Leaves){
'use strict';
const ROCK_SIT=3,ROCK_GAP=80;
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
function rockFrame(s,held,busy){
 const previous=pauses.get(s);
 if(!V.isDay(s)||s.weather.wind>=35||s.environment.storm||E.precipitation(s,'rain')+E.precipitation(s,'snow')>=.04){
  if(previous?.guest)pauses.set(s,{after:previous.after});
  return null;
 }
 const hosts=s.individuals.filter(p=>p.id!==held&&!busy.has(p.id)&&rockHost(s,p));
 return hosts.length||previous?.guest?{hosts,previous,used:null}:null;
}
function sitBesideRock(s,p,frame){
 if(!frame||frame.used||!Leaves.strolling(p)||p.energy<45||V.sleepTime(s,p)||
  Object.values(Objects.needs(p)).some(Boolean))return null;
 let moment=frame.previous;
 if(moment?.guest){
  if(moment.guest!==p.id||s.worldTick>=moment.until)return null;
  if(!frame.hosts.some(q=>q.id===moment.host&&Space.distance(q,p)<=.25)||
   Space.distance(p,moment.spot)>.006||p.stroll.since!==moment.route)return null;
 }else{
  if(moment&&s.worldTick<moment.after)return null;
  const host=frame.hosts.find(q=>Space.distance(q,p)<=.22&&
   Space.distance(q,p)>=(Space.diameter(q)+Space.diameter(p))*.68);
  if(!host||Space.onRock(s,p)||!Space.walkable(s,p,p.id)||
   s.individuals.some(q=>q.active&&q.id!==p.id&&Space.distance(q,p)<.4*(Space.diameter(q)+Space.diameter(p))))return null;
  moment={host:host.id,guest:p.id,spot:{x:p.x,y:p.y},route:p.stroll.since,since:s.worldTick,
   until:s.worldTick+ROCK_SIT,after:s.worldTick+ROCK_GAP};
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
function finishRock(s,frame){
 if(!frame)return;
 const {used,previous}=frame;
 if(!used){if(previous?.guest)pauses.set(s,{after:previous.after});return;}
 const host=frame.hosts.find(p=>p.id===used.host),guest=s.individuals.find(p=>p.id===used.guest);
 pauses.set(s,used);
 if(host&&guest?.motion?.quietSeat&&rockHost(s,host)&&['rest','idle'].includes(host.motion?.kind)&&
  !host.motion.distance)markPair(host,guest,'rock',used.since);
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
return {copyForTick,rockFrame,sitBesideRock,finishRock,markPair,markShelfInvitation,glance};
});
