(function(root,factory){
 const api=factory(n=>typeof module==='object'?require('./'+n+'.js'):root[{'after-rain':'ForestAfterRain',friendship:'ForestFriendship' }[n]]);
 if(typeof module==='object')module.exports=api;else root.ForestMoments=api;
})(globalThis,function(dep){
'use strict';
const LIMIT=3,MAX_TICKS=6,MAX_BYTES=650000;
const TITLES={puddle:'물장구',shake:'잎에 맺힌 물 털기',dance:'빙글빙글 춤'};
const clone=value=>JSON.parse(JSON.stringify(value));
const keyFor=s=>'forest-moments-v1:'+s.deviceId+':'+s.createdAt;
const validPoint=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.y);
function validClip(c){
 return typeof c?.id==='string'&&Object.hasOwn(TITLES,c.kind)&&Number.isSafeInteger(c.tick)&&validPoint(c.point)&&
  Array.isArray(c.names)&&c.names.length>0&&c.names.length<=2&&c.names.every(n=>typeof n==='string')&&
  !!c.background?.settings&&!!c.background?.world&&Array.isArray(c.background?.patches)&&
  Array.isArray(c.frames)&&c.frames.length>0&&c.frames.length<=MAX_TICKS&&c.frames.every(f=>
   Number.isSafeInteger(f?.tick)&&Array.isArray(f.people)&&f.people.length>0&&f.people.length<=2&&
   f.people.every(p=>typeof p?.id==='string'&&typeof p.species==='string'&&validPoint(p)));
}
function create(storage){
 let worldKey,lastTick,lastSample,records=[],pending=new Map();
 function save(){
  try{
   const raw=JSON.stringify(records);
   if(raw.length<=MAX_BYTES)storage?.setItem(worldKey,raw);
  }catch{}
 }
 function switchWorld(s){
  const key=keyFor(s);
  if(key!==worldKey){
   worldKey=key;lastTick=lastSample=undefined;records=[];pending.clear();
   try{
    const raw=storage?.getItem(key);
    const saved=raw&&raw.length<=MAX_BYTES?JSON.parse(raw):null;
    if(Array.isArray(saved))records=saved.slice(0,LIMIT).filter(validClip);
   }catch{}
  }
  if((lastTick??0)>s.worldTick){lastSample=undefined;pending.clear();}
  if(records.some(clip=>clip.tick>s.worldTick)){
   records=records.filter(clip=>clip.tick<=s.worldTick);
   save();
  }
  lastTick=s.worldTick;
 }
 function remember(clip){
  records=[clip,...records.filter(r=>r.id!==clip.id)].sort((a,b)=>b.tick-a.tick).slice(0,LIMIT);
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
   const event=s.events.find(e=>e.tick===s.worldTick&&e.individual===first&&
    (clip.kind==='puddle'?e.type==='after-rain':clip.kind==='dance'&&e.type==='friendship'&&e.activity==='dance'));
   if(clip.kind==='shake'||event){
    clip.tick=s.worldTick;
    const last=clip.frames.at(-1);
    if(event&&last.people.length>1&&!event.companion)clip.names=clip.names.slice(0,1);
    remember(clip);
    completed=true;
   }
  }
  if(completed)save();
 }
 return {sample,list(s){switchWorld(s);return records;},discard(){pending.clear();}};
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
