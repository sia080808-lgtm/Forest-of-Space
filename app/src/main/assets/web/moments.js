(function(root,factory){
 const api=factory(n=>typeof module==='object'?require('./'+n+'.js'):root[{'after-rain':'ForestAfterRain',friendship:'ForestFriendship',environment:'ForestEnvironment',objects:'ForestObjects',world:'ForestWorld'}[n]]);
 if(typeof module==='object')module.exports=api;else root.ForestMoments=api;
})(globalThis,function(dep){
'use strict';
const MAX_TICKS=6,SHELF_LEAD=3,DAY_TICKS=dep('environment').DAY_SECONDS,SHELF='shelf-reunion';
const TITLES={puddle:'물장구',shake:'잎에 맺힌 물 털기',dance:'빙글빙글 춤',[SHELF]:'돌선반에서 다시 만났어요'};
const clone=value=>JSON.parse(JSON.stringify(value));
const keyFor=s=>'forest-moments-v1:'+s.deviceId+':'+s.createdAt;
const validPoint=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.y);
const day=tick=>Math.floor(tick/DAY_TICKS);
const eventKind=e=>e.type==='after-rain'?'puddle':e.type==='friendship'&&e.activity==='dance'?'dance':null;
function eventId(s,clip){
 if(clip.kind===SHELF)return;
 if(clip.eventId)return clip.eventId;
 const actor=clip.frames[0].people[0].id;
 return s.events.find(e=>e.tick===clip.tick&&e.individual===actor&&eventKind(e)===clip.kind)?.id;
}
function validClip(c){
 return typeof c?.id==='string'&&Object.hasOwn(TITLES,c.kind)&&Number.isSafeInteger(c.tick)&&validPoint(c.point)&&
  Array.isArray(c.names)&&c.names.length>0&&c.names.length<=2&&c.names.every(n=>typeof n==='string')&&
  !!c.background?.settings&&!!c.background?.world&&Array.isArray(c.background?.patches)&&
  Array.isArray(c.frames)&&c.frames.length>0&&c.frames.length<=MAX_TICKS&&c.frames.every(f=>
   Number.isSafeInteger(f?.tick)&&Array.isArray(f.people)&&f.people.length>0&&f.people.length<=2&&
   f.people.every(p=>typeof p?.id==='string'&&typeof p.species==='string'&&validPoint(p)))&&
  (c.kind!==SHELF||c.frames.length===MAX_TICKS&&c.names.length===2&&c.frames[0].tick<=c.tick&&c.tick<=c.frames.at(-1).tick&&
   c.frames.every((frame,i)=>frame.people.length===2&&
   day(frame.tick)===day(c.tick)&&frame.tick===c.frames[0].tick+i));
}
function create(storage,onStorageError){
 let worldKey,lastTick,lastSample,records=[],deleted=[],shelfVisits=new Map();
 const pending=new Map();
 function discard(){pending.clear();shelfVisits.clear();}
 function save(clips=records,removed=deleted){
  try{
   storage?.setItem(worldKey,JSON.stringify({clips,deleted:removed}));
   return true;
  }catch{return false;}
 }
 function switchWorld(s){
  const key=keyFor(s);
  if(key!==worldKey){
   worldKey=key;lastTick=lastSample=undefined;records=[];deleted=[];discard();
   try{
    const raw=storage?.getItem(key);
    const saved=raw?JSON.parse(raw):null;
    const clips=Array.isArray(saved)?saved:saved?.clips;
    if(Array.isArray(clips))records=clips.filter(validClip);
    if(Array.isArray(saved?.deleted))deleted=saved.deleted.filter(e=>typeof e?.id==='string'&&Number.isSafeInteger(e.tick));
   }catch{}
  }
  if((lastTick??0)>s.worldTick){lastSample=undefined;discard();}
  if(lastTick===undefined||lastTick>s.worldTick||day(lastTick)!==day(s.worldTick)){
   shelfVisits.clear();
   const today=item=>item.tick<=s.worldTick&&day(item.tick)===day(s.worldTick);
   const clips=records.filter(today),removed=deleted.filter(today);
   if(clips.length!==records.length||removed.length!==deleted.length){
    records=clips;deleted=removed;
    save();
   }
  }
  lastTick=s.worldTick;
 }
 function background(s){
  return clone({...s,individuals:[],events:[],legacy:null,recruitment:{...s.recruitment,visitor:null}});
 }
 function captureShelf(s,held){
  if(!s.individuals.some(p=>p.stroll?.shelf)){shelfVisits.clear();return false;}
  const W=dep('world'),O=dep('objects'),next=new Map();
  let completed=false;
  for(const shelf of W.stoneShelves(s)){
   const visitors=O.shelfVisitors(s,shelf.id);
   if(visitors.length!==2||visitors.some(p=>p.id===held||p.motion?.tick!==s.worldTick))continue;
   const [a,b]=visitors;
   const aa=a.stroll.arrivedAt??Infinity,ba=b.stroll.arrivedAt??Infinity;
   if(aa===ba)continue;
   const [host,guest]=aa<ba?[a,b]:[b,a];
   if(!O.shelfPose(s,host))continue;
   const id=SHELF+':'+O.pairKey(host,guest),at=guest.stroll.arrivedAt;
   if(records.some(c=>c.id===id)||deleted.some(c=>c.id===id))continue;
   const key=JSON.stringify([s.layoutRevision,shelf.id,host.id,host.stroll.arrivedAt,guest.id,guest.stroll.since]);
   let visit=shelfVisits.get(key);
   if(visit?.frames.at(-1)?.tick!==s.worldTick-1)visit=undefined;
   const frame=()=>clone({tick:s.worldTick,people:[host,guest],weather:s.weather,climate:s.climate});
   if(at==null){
    // Keep only the real approach. An idle reservation alone cannot make a clip.
    if(guest.motion.distance<=0&&!visit)continue;
    visit??={frames:[]};
    visit.frames.push(frame());
    if(visit.frames.length>SHELF_LEAD)visit.frames.shift();
    next.set(key,visit);
    continue;
   }
   if(!O.shelfPose(s,guest))continue;
   const arrivedInMotion=at===s.worldTick&&guest.motion.distance>0;
   if(!visit&&!arrivedInMotion)continue;
   visit??={frames:[]};
   const looksAt=(p,q)=>p.motion.quietLook?.kind==='shelf'&&p.motion.quietLook.id===q.id&&p.motion.quietLook.tick===at;
   if(!visit.clip&&looksAt(host,guest)&&looksAt(guest,host)&&(arrivedInMotion||
    visit.frames.some(f=>f.tick<at&&f.people[1].motion.distance>0))){
    visit.clip={id,kind:SHELF,tick:at,point:{x:shelf.x,y:shelf.y},names:[host.name,guest.name],background:background(s),frames:visit.frames};
   }
   if(!visit.clip&&s.worldTick>=at+1)continue;
   visit.frames.push(frame());
   if(visit.clip&&visit.frames.length===MAX_TICKS){records=[visit.clip,...records];completed=true;}
   else next.set(key,visit);
  }
  shelfVisits=next;
  return completed;
 }
 function sample(s,held){
  switchWorld(s);
  if(!s.started||s.mode!=='game'||s.offline||lastSample===s.worldTick)return;
  lastSample=s.worldTick;
  const R=dep('after-rain'),D=dep('friendship'),active=new Set();
  function capture(kind,stamp,people,point,details={}){
   if(!validPoint(point)||!people.length)return;
   const id=kind+':'+stamp+':'+people[0].id;
   active.add(id);
   let clip=pending.get(id);
   if(!clip){
    clip={id,kind,point:{x:point.x,y:point.y},names:[],tick:s.worldTick,background:background(s),frames:[]};
    pending.set(id,clip);
   }
   if(clip.frames.length>=MAX_TICKS)return;
   clip.names=people.map(p=>p.name);
   clip.frames.push(clone({tick:s.worldTick,people,...details}));
  }
  const rain=R.live(s);
  if(rain){
   const {pet,companion,...details}=rain;
   capture('puddle',rain.started,companion?[pet,companion]:[pet],rain.point,
    {rain:{...details,leader:pet.id,partner:companion?.id},pass:R.passRipple(s)});
  }
  for(const p of s.individuals){
   if(p.id===held)continue;
   const at=R.shake(s,p);
   if(at!==null)capture('shake',at,[p],p,{shake:{[p.id]:at}});
  }
  for(const {started,people,point} of D.dances(s)){
   capture('dance',started,people,point,{friendship:Object.fromEntries(people.map(p=>[p.id,D.pose(s,p)]))});
  }
  let completed=captureShelf(s,held);
  for(const [id,clip] of pending){
   if(active.has(id))continue;
   pending.delete(id);
   const first=clip.frames[0].people[0].id;
   const event=s.events.find(e=>e.tick===s.worldTick&&e.individual===first&&eventKind(e)===clip.kind);
   if(clip.kind==='shake'||event){
    clip.tick=s.worldTick;
    if(event)clip.eventId=event.id;
    const last=clip.frames.at(-1);
    if(event&&last.people.length>1&&!event.companion)clip.names=clip.names.slice(0,1);
    records=[clip,...records.filter(r=>r.id!==clip.id)];
    completed=true;
   }
  }
  if(completed&&!save())onStorageError?.();
  return completed;
 }
 function remove(s,id){
  switchWorld(s);
  const clip=records.find(r=>r.id===id);
  if(!clip)return true;
  const next=records.filter(r=>r!==clip),source=clip.kind===SHELF?clip.id:eventId(s,clip);
  const removed=source?[...deleted,{id:source,tick:clip.tick}]:deleted;
  if(!save(next,removed))return false;
  records=next;deleted=removed;
  return true;
 }
 return {sample,remove,list(s){switchWorld(s);return records;},
  hiddenEvents(s){switchWorld(s);return new Set([...deleted.map(e=>e.id),...records.map(c=>eventId(s,c)).filter(Boolean)]);},
  discard};
}
function player(clip,reduced){
 const base=clone(clip.background),frames=clone(clip.frames);
 base.settings.reducedMotion=reduced;
 let elapsed=0,index=-1;
 const p={state:base,clip,point:clip.point,time:0,fraction:0,finished:false,
  status:()=>p.finished?'재생 완료':'재생 중',
  restart(){elapsed=0;index=-1;p.update(0);},
  update(dt){
   elapsed=Math.min(frames.length-.001,elapsed+dt);
   const at=reduced?Math.min(frames.length-1,Math.floor(frames.length*.55)):Math.floor(elapsed);
   const frame=frames[at];
   p.finished=elapsed>=frames.length-.001;
   p.fraction=reduced?.6:elapsed%1;
   p.time=frame.tick+p.fraction;
   if(at===index)return;
   index=at;
   p.state.worldTick=frame.tick;
   p.state.individuals=frame.people;
   if(frame.weather)p.state.weather=frame.weather;
   if(frame.climate)p.state.climate=frame.climate;
   const rain=frame.rain?{...frame.rain,pet:frame.people.find(q=>q.id===frame.rain.leader),
    companion:frame.people.find(q=>q.id===frame.rain.partner)}:null;
   p.momentFrame={...frame,rain};
  }};
 p.restart();
 return p;
}
return {create,player,TITLES};
});
