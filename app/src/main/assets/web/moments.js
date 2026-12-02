(function(root,factory){
 const api=factory(n=>typeof module==='object'?require('./'+n+'.js'):root[{'after-rain':'ForestAfterRain',friendship:'ForestFriendship',environment:'ForestEnvironment'}[n]]);
 if(typeof module==='object')module.exports=api;else root.ForestMoments=api;
})(globalThis,function(dep){
'use strict';
const MAX_TICKS=6,DAY_TICKS=dep('environment').DAY_SECONDS;
const TITLES={puddle:'물장구',shake:'잎에 맺힌 물 털기',dance:'빙글빙글 춤'};
const clone=value=>JSON.parse(JSON.stringify(value));
const keyFor=s=>'forest-moments-v1:'+s.deviceId+':'+s.createdAt;
const validPoint=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.y);
const day=tick=>Math.floor(tick/DAY_TICKS);
const eventKind=e=>e.type==='after-rain'?'puddle':e.type==='friendship'&&e.activity==='dance'?'dance':null;
function eventId(s,clip){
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
   f.people.every(p=>typeof p?.id==='string'&&typeof p.species==='string'&&validPoint(p)));
}
function create(storage,onStorageError){
 let worldKey,lastTick,lastSample,records=[],deleted=[],pending=new Map();
 function save(clips=records,removed=deleted){
  try{
   storage?.setItem(worldKey,JSON.stringify({clips,deleted:removed}));
   return true;
  }catch{return false;}
 }
 function switchWorld(s){
  const key=keyFor(s);
  if(key!==worldKey){
   worldKey=key;lastTick=lastSample=undefined;records=[];deleted=[];pending.clear();
   try{
    const raw=storage?.getItem(key);
    const saved=raw?JSON.parse(raw):null;
    const clips=Array.isArray(saved)?saved:saved?.clips;
    if(Array.isArray(clips))records=clips.filter(validClip);
    if(Array.isArray(saved?.deleted))deleted=saved.deleted.filter(e=>typeof e?.id==='string'&&Number.isSafeInteger(e.tick));
   }catch{}
  }
  if((lastTick??0)>s.worldTick){lastSample=undefined;pending.clear();}
  if(lastTick===undefined||lastTick>s.worldTick||day(lastTick)!==day(s.worldTick)){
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
  let completed=false;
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
  const next=records.filter(r=>r!==clip),source=eventId(s,clip);
  const removed=source?[...deleted,{id:source,tick:clip.tick}]:deleted;
  if(!save(next,removed))return false;
  records=next;deleted=removed;
  return true;
 }
 return {sample,remove,list(s){switchWorld(s);return records;},
  hiddenEvents(s){switchWorld(s);return new Set([...deleted.map(e=>e.id),...records.map(c=>eventId(s,c)).filter(Boolean)]);},
  discard(){pending.clear();}};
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
   const rain=frame.rain?{...frame.rain,pet:frame.people.find(q=>q.id===frame.rain.leader),
    companion:frame.people.find(q=>q.id===frame.rain.partner)}:null;
   p.momentFrame={...frame,rain};
  }};
 p.restart();
 return p;
}
return {create,player,TITLES};
});
