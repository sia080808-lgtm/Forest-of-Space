(function(root,factory){
 const api=factory(n=>typeof module==='object'?require('./'+n+'.js'):root[{'after-rain':'ForestAfterRain',friendship:'ForestFriendship',environment:'ForestEnvironment',objects:'ForestObjects',world:'ForestWorld','warm-stone':'ForestWarmStone'}[n]]);
 if(typeof module==='object')module.exports=api;else root.ForestMoments=api;
})(globalThis,function(dep){
'use strict';
const MAX_TICKS=6,SHELF_LEAD=3,DAY_TICKS=dep('environment').DAY_SECONDS,SHELF='shelf-reunion';
const LITTER_PLAY='litter-play',LEAF_BRUSH='leaf-brush',MAX_LEAF_CLIPS=2;
const YOYO='dico-yoyo',PETALS='petal-pass';
const WARM_STONE='warm-stone',DUG_PUDDLE='dug-puddle',LEAF_MEND='leaf-mend',WARM_COMPANY='warm-company',SNOW_TRAIL='snow-trail';
const MAX_RECENT=3,RECENT_DAYS=3;
const sharedKind=k=>k===YOYO||k===PETALS;
const litterKind=kind=>kind===LITTER_PLAY||kind===LEAF_BRUSH;
const skillKind=k=>k===WARM_STONE||k===DUG_PUDDLE||k===LEAF_MEND;
const TITLES={'wall-dance':'빙글빙글 춤','wall-walk':'나란히 산책','wall-chat':'느티나무 아래 수다',[YOYO]:'디코의 거미 요요',[PETALS]:'벚꽃잎 주고받기',[LITTER_PLAY]:'잎 뿌리기',[LEAF_BRUSH]:'낙엽 더미 가장자리 스치기',puddle:'물장구',shake:'잎에 맺힌 물 털기',dance:'빙글빙글 춤',[SHELF]:'돌선반에서 다시 만났어요',[WARM_STONE]:'마디의 따뜻한 온돌',[DUG_PUDDLE]:'베이치의 작은 웅덩이',[LEAF_MEND]:'디코의 잎 수선',[WARM_COMPANY]:'온돌 곁에서 나란히',[SNOW_TRAIL]:'발자국을 따라 두 걸음'};
const clone=value=>JSON.parse(JSON.stringify(value));
const keyFor=s=>'forest-moments-v1:'+s.deviceId+':'+s.createdAt;
const validPoint=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.y);
const day=tick=>Math.floor(tick/DAY_TICKS);
const eventKind=e=>e.type==='after-rain'?'puddle':e.type==='friendship'&&e.activity==='dance'?'dance':null;
function castingSkill(task){
 if(task?.k==='dig'&&task.phase==='sniff')return DUG_PUDDLE;
 if(task?.phase!=='do')return null;
 if(task.k==='mend')return LEAF_MEND;
 return task.k==='climate'&&task.mode==='warmth'&&!task.applied?WARM_STONE:null;
}
function eventId(s,clip){
 if(clip.kind===SHELF||litterKind(clip.kind)||sharedKind(clip.kind)||skillKind(clip.kind))return;
 if(clip.eventId)return clip.eventId;
 const actor=clip.frames[0].people[0].id;
 return s.events.find(e=>e.tick===clip.tick&&e.individual===actor&&eventKind(e)===clip.kind)?.id;
}
function validBrush(hit,tick){
 return typeof hit?.key==='string'&&Number.isSafeInteger(hit.count)&&hit.count>0&&
  Number.isSafeInteger(hit.tick)&&hit.tick===tick&&Number.isSafeInteger(hit.born)&&
  typeof hit.actor==='string'&&typeof hit.id==='string'&&hit.key.startsWith(hit.id+':')&&
  Number.isFinite(hit.offset)&&hit.offset>=0&&hit.offset<=1&&
  [hit.x,hit.y,hit.pileX,hit.pileY,hit.dx,hit.dy,hit.rot].every(Number.isFinite);
}
function validShared(cue){
 return sharedKind(cue?.kind)&&Number.isFinite(cue.at)&&cue.at>=0&&typeof cue.lead==='string'&&
  (cue.friend===null&&cue.kind===YOYO||typeof cue.friend==='string'&&cue.friend!==cue.lead);
}
function validTrail(hit){
 return Number.isSafeInteger(hit?.tick)&&typeof hit.actor==='string'&&typeof hit.leader==='string'&&hit.actor!==hit.leader&&
  Number.isFinite(hit.duration)&&hit.duration>=.75&&Array.isArray(hit.contacts)&&hit.contacts.length===2&&hit.contacts.every(validPoint)&&
  Array.isArray(hit.marks)&&hit.marks.length===2&&hit.marks.every(m=>validPoint(m)&&Number.isSafeInteger(m.tread)&&
   (m.side===-1||m.side===1)&&(m.big===1||m.big===1.4)&&Number.isFinite(m.age)&&m.age>=0)&&
  hit.marks[0].tread+1===hit.marks[1].tread;
}
function consecutive(c,count){
 return c.frames.every((f,i)=>f.tick===c.frames[0].tick+i&&
  (c.kind===LEAF_MEND||day(f.tick)===day(c.tick))&&f.people.length===count);
}
const hasSkillProps=f=>Array.isArray(f.skillProps?.stones)&&Array.isArray(f.skillProps?.puddles);
function validClip(c){
 return typeof c?.id==='string'&&Object.hasOwn(TITLES,c.kind)&&Number.isSafeInteger(c.tick)&&validPoint(c.point)&&
  Array.isArray(c.names)&&c.names.length>0&&c.names.length<=2&&c.names.every(n=>typeof n==='string')&&
  !!c.background?.settings&&!!c.background?.world&&Array.isArray(c.background?.patches)&&
  Array.isArray(c.frames)&&c.frames.length>0&&c.frames.length<=MAX_TICKS&&c.frames.every(f=>
   Number.isSafeInteger(f?.tick)&&Array.isArray(f.people)&&f.people.length>0&&f.people.length<=2&&
   f.people.every(p=>typeof p?.id==='string'&&typeof p.species==='string'&&validPoint(p)))&&
  (!isWallpaper(c)||c.frames.length>=3&&c.frames.at(-1).tick===c.tick-1&&c.frames.every((f,i)=>
   f.tick===c.frames[0].tick+i&&f.people.length===2&&f.people.every(p=>f.friendship?.[p.id]?.type===c.kind.slice(5))))&&
  (!litterKind(c.kind)||c.frames.length>=3&&c.frames[0].tick===c.tick&&
   c.frames.every((f,i)=>f.people.length===1&&day(f.tick)===day(c.tick)&&f.tick===c.tick+i))&&
  (c.kind!==LEAF_BRUSH||validBrush(c.leafBrush,c.tick)&&c.leafBrush.actor===c.frames[0].people[0].id)&&
  (!sharedKind(c.kind)||validShared(c.shared)&&c.shared.kind===c.kind&&Math.floor(c.shared.at)===c.tick&&
   c.frames.length>=3&&c.frames.every((frame,i)=>frame.tick===c.tick+i&&day(frame.tick)===day(c.tick)&&
    frame.people.length===(c.shared.friend?2:1)&&frame.people[0].id===c.shared.lead&&
    (!c.shared.friend||frame.people[1].id===c.shared.friend)))&&
  (!skillKind(c.kind)||typeof c.eventId==='string'&&c.frames.length>=4&&
   c.frames.some(f=>f.tick===c.tick)&&consecutive(c,c.kind===DUG_PUDDLE?1:2)&&c.frames.every(hasSkillProps))&&
  (c.kind!==WARM_COMPANY||c.frames.length>=4&&c.frames.some(f=>f.tick===c.tick)&&
   consecutive(c,2)&&c.frames.every(hasSkillProps))&&
  (c.kind!==SNOW_TRAIL||validTrail(c.snowTrail)&&c.tick===c.snowTrail.tick&&c.frames.length===4&&
   c.frames[0].tick===c.tick&&consecutive(c,2)&&
   c.frames[0].people[0].motion?.path?.length===2&&c.frames[0].people[0].motion.path.every(validPoint)&&
   c.frames.every(f=>f.people[0].id===c.snowTrail.actor&&f.people[1].id===c.snowTrail.leader))&&
  (c.kind!==SHELF||c.frames.length===MAX_TICKS&&c.names.length===2&&c.frames[0].tick<=c.tick&&c.tick<=c.frames.at(-1).tick&&
   c.frames.every((frame,i)=>frame.people.length===2&&
   day(frame.tick)===day(c.tick)&&frame.tick===c.frames[0].tick+i));
}
// Expand a small pose track only after the owning app has resumed the same forest.
// Motion comes from the original ticks, not from running the simulation a second time.
const isWallpaper=c=>c.kind==='wall-dance'||c.kind==='wall-walk'||c.kind==='wall-chat';
function unpackWallpaper(s){
 let reel;try{reel=JSON.parse(s.wallpaperMoment);}catch{return;}
 if(!reel||!isWallpaper(reel)||reel.deviceId!==s.deviceId||reel.createdAt!==s.createdAt||
    reel.layout!==s.layoutRevision||!Number.isSafeInteger(reel.tick)||!isRecent(s,reel)||
    typeof reel.eventId!=='string'||!/^\d+-\d+$/.test(reel.eventId)||!reel.eventId.startsWith(reel.tick+'-')||
    !Array.isArray(reel.frames)||reel.frames.length<3||reel.frames.length>MAX_TICKS)return;
 const {kind,tick,eventId,frames}=reel;
 const ids=frames[0]?.people;
 if(!Array.isArray(ids)||ids.length!==2||ids[0]?.id===ids[1]?.id)return;
 const actors=ids.map(a=>s.individuals.find(p=>p.id===a?.id));
 if(!actors.every(Boolean))return;
 for(const [i,frame] of frames.entries()){
  if(frame?.tick!==tick-frames.length+i||frame.tick<0||!Array.isArray(frame.people)||frame.people.length!==2)return;
  const w=frame.weather,c=frame.climate;
  if(!['sun','cloud','rain','fog','snow'].includes(w?.kind)||
     ![w.wind,w.intensity,w.transition,c?.T,c?.L,c?.H].every(Number.isFinite))return;
  frame.weather={...s.weather,kind:w.kind,wind:w.wind,intensity:w.intensity,transition:w.transition,
   wind_dir:Number.isFinite(w.wind_dir)?w.wind_dir:s.weather.wind_dir};
  for(const [j,p] of frame.people.entries()){
   const actor=actors[j],m=p?.motion,look=frame.friendship?.[actor.id];
   if(p?.id!==actor.id||!validPoint(p)||![p.xp,p.energy,p.mood,p.damage,p.B,p.nutrition,p.visualStage,p.burden,p.wetFilm].every(Number.isFinite)||
      m?.tick!==frame.tick||typeof m.kind!=='string'||!Number.isFinite(m.distance)||m.duration!=null&&!Number.isFinite(m.duration)||
      m.path!=null&&(!Array.isArray(m.path)||m.path.length>12||!m.path.every(validPoint))||
      look?.type!==kind.slice(5)||![-1,0,1].includes(look.face)||
      look.nod!==undefined&&(kind!=='wall-walk'||![1,2].includes(look.nod)))return;
   const {id,species,name,personality}=actor;
   frame.people[j]={id,species,name,personality,active:true,mounted:false,shelter:{phase:'outside'},
    x:p.x,y:p.y,xp:p.xp,energy:p.energy,mood:p.mood,damage:p.damage,B:p.B,nutrition:p.nutrition,
    visualStage:p.visualStage,burden:p.burden,action:p.action,wetFilm:p.wetFilm,
    motion:{kind:m.kind,tick:m.tick,distance:m.distance,duration:m.duration,arrived:m.arrived,path:m.path}};
  }
 }
 const [a,b]=frames[0].people;
 return {id:kind+':'+tick+':'+a.id,kind,eventId,tick,names:[a.name,b.name],frames,
  point:{x:(a.x+b.x)/2,y:(a.y+b.y)/2}};
}
function decodeSaved(raw){
 let saved;try{saved=raw?JSON.parse(raw):null;}catch{}
 const clips=Array.isArray(saved)?saved:saved?.clips;
 return {clips:Array.isArray(clips)?clips.filter(validClip):[],
  deleted:Array.isArray(saved?.deleted)?saved.deleted.filter(e=>typeof e?.id==='string'&&Number.isSafeInteger(e.tick)):[]};
}
function create(storage,onStorageError,onLoad){
 const incremental=!!(storage?.load&&storage?.write),worlds=new Map();
 let current;
 let worldKey,lastTick,lastSample,records=[],deleted=[],onDisk=new Map(),shelfVisits=new Map(),skillDrafts=new Map(),warmDrafts=new Map();
 const pending=new Map(),leafClips=new Map(),snowDrafts=new Map();
 let sharedClip;
 let leafStep,previousLeafStep;
 function forgetLeaves(){leafClips.clear();leafStep=previousLeafStep=undefined;}
 function discard(){pending.clear();shelfVisits.clear();skillDrafts.clear();warmDrafts.clear();snowDrafts.clear();forgetLeaves();sharedClip=undefined;}
 function dropIdle(view){
  if(view!==current&&!view.request&&!view.dirty)worlds.delete(view.key);
 }
 function storageError(view){
  view.request=null;
  view.retryAt=Date.now()+5000;
  if(!view.failed){view.failed=true;onStorageError?.();}
  dropIdle(view);
 }
 function flush(view){
  if(!view.loaded||!view.dirty||view.request||Date.now()<view.retryAt)return;
  const {clips,deleted}=view,byId=new Map(clips.map(c=>[c.id,c]));
  const put=clips.filter(c=>{
   const previous=view.saved.get(c.id);
   // Read and star actions reuse the immutable scene payload.
   return previous?.frames!==c.frames||previous?.background!==c.background;
  });
  const remove=[...view.saved.keys()].filter(id=>!byId.has(id));
  const orderChanged=clips.length!==view.ids.length||clips.some((c,i)=>c.id!==view.ids[i]);
  const flagsChanged=clips.some(c=>{
   const previous=view.saved.get(c.id);
   return previous?.starred!==c.starred||previous?.unread!==c.unread;
  });
  const ids=orderChanged?clips.map(c=>c.id):view.ids;
  const metadata=orderChanged||flagsChanged||deleted!==view.savedDeleted?
   {ids,deleted,flags:clips.map(c=>[c.starred??null,c.unread??null])}:null;
  view.dirty=false;
  if(!put.length&&!remove.length&&!metadata){dropIdle(view);return;}
  view.request=Promise.resolve().then(()=>storage.write(view.key,{put,remove,metadata})).then(()=>{
   Object.assign(view,{request:null,saved:byId,ids,savedDeleted:deleted,failed:false,retryAt:0});
   flush(view);
   dropIdle(view);
  },()=>{
   view.dirty=true;
   storageError(view);
  });
 }
 function load(view){
  if(view.loaded||view.request||Date.now()<view.retryAt)return;
  view.request=Promise.resolve().then(()=>storage.load(view.key,decodeSaved)).then(data=>{
   const clips=data.clips.filter(validClip),removed=data.deleted;
   Object.assign(view,{loaded:true,request:null,clips,deleted:removed,saved:new Map(clips.map(c=>[c.id,c])),
    ids:clips.map(c=>c.id),savedDeleted:removed,failed:false,retryAt:0});
   if(view===current){
    records=clips;deleted=removed;
    onLoad?.();
   }else dropIdle(view);
  },()=>storageError(view));
 }
 function save(clips=records,removed=deleted){
  if(incremental){
   if(!current.loaded)return false;
   Object.assign(current,{clips,deleted:removed,dirty:true});
   flush(current);
   return true;
  }
  try{
   storage?.setItem(worldKey,JSON.stringify({clips,deleted:removed}));
   if(storage?.setItem)onDisk=new Map(clips.map(c=>[c.id,c.tick]));
   return true;
  }catch{return false;}
 }
 function switchWorld(s){
  const key=keyFor(s);
  if(key!==worldKey){
   worldKey=key;lastTick=lastSample=undefined;records=[];deleted=[];onDisk.clear();discard();
   if(incremental){
    const previous=current;
    current=worlds.get(key)??{key,retryAt:0};
    worlds.set(key,current);
    if(current.loaded){records=current.clips;deleted=current.deleted;}
    if(previous)dropIdle(previous);
   }else{
    try{
     const saved=decodeSaved(storage?.getItem(key));
     records=saved.clips;deleted=saved.deleted;
     onDisk=new Map(records.map(c=>[c.id,c.tick]));
    }catch{}
   }
  }
  if(incremental){
   load(current);
   if(!current.loaded)return false;
   flush(current);
  }
  if((lastTick??0)>s.worldTick){lastSample=undefined;discard();}
  if(lastTick===undefined||lastTick>s.worldTick||day(lastTick)!==day(s.worldTick)){
   shelfVisits.clear();warmDrafts.clear();snowDrafts.clear();forgetLeaves();sharedClip=undefined;
   for(const [id,draft] of skillDrafts)if(draft.kind!==LEAF_MEND)skillDrafts.delete(id);
   const clips=records.filter(item=>item.starred===true||isRecent(s,item)),removed=deleted.filter(item=>isRecent(s,item));
   if(clips.length!==records.length||removed.length!==deleted.length){
    records=clips;deleted=removed;
    save();
   }
  }
  lastTick=s.worldTick;
  return true;
 }
 function background(s){
  return clone({...s,individuals:[],events:[],wallpaperMoment:undefined,placeMemories:undefined,legacy:null,recruitment:{...s.recruitment,visitor:null}});
 }
 // An interrupted handoff can arrive more than once. Acknowledge only after
 // the clip (or its deletion) is durable, so stars and read flags always win.
 function receiveWallpaper(s){
  if(!s.started||s.mode!=='game'||s.offline||!s.wallpaperMoment||!switchWorld(s))return false;
  const clip=unpackWallpaper(s);
  if(!clip)return true;
  const removed=e=>e.id===clip.eventId&&e.tick===clip.tick;
  if(incremental?current.saved.has(clip.id)||current.savedDeleted.some(removed):
      onDisk.has(clip.id)||deleted.some(removed))return true;
  if(records.some(c=>c.id===clip.id)||deleted.some(removed))return false;
  clip.frames=clone(clip.frames);
  clip.background=background(s);
  if(!validClip(clip))return true;
  let count=1;
  const next=[{...clip,unread:true},...records.filter(c=>c.starred||!isWallpaper(c)||++count<=MAX_RECENT)];
  if(!save(next)){onStorageError?.();return false;}
  records=next;
  return !incremental;
 }
 function addScene(clip,keep=c=>c.id!==clip.id){
  const previous=records.find(c=>c.id===clip.id);
  records=[{...clip,unread:!previous||previous.unread===true},...records.filter(keep)];
 }
 function recentScene(clip){
  if(!validClip(clip))return false;
  // The most recent examples stay easy to find. Any scene the player stars is retained.
  let recent=1;
  addScene(clip,c=>c.starred||c.kind!==clip.kind||day(c.tick)!==day(clip.tick)||++recent<=MAX_RECENT);
  return true;
 }
 const recorded=id=>records.some(c=>c.id===id)||deleted.some(c=>c.id===id);
 function weatherFrame(s,people,extra){
  return clone({tick:s.worldTick,people,weather:s.weather,climate:s.climate,...extra});
 }
 function skillFrame(s,people){
  return weatherFrame(s,people,{skillProps:{stones:s.skills?.stones??[],puddles:s.skills?.puddles??[]}});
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
   const pair=SHELF+':'+O.pairKey(host,guest),at=guest.stroll.arrivedAt;
   const id=pair+':'+day(s.worldTick);
   const recorded=c=>day(c.tick)===day(s.worldTick)&&(c.id===id||c.id===pair);
   if(records.some(recorded)||deleted.some(recorded))continue;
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
    visit.clip={id,kind:SHELF,tick:at,placeId:shelf.id,point:{x:shelf.x,y:shelf.y},names:[host.name,guest.name],background:background(s),frames:visit.frames};
   }
   if(!visit.clip&&s.worldTick>=at+1)continue;
   visit.frames.push(frame());
   if(visit.clip&&visit.frames.length===MAX_TICKS){addScene(visit.clip);completed=true;}
   else next.set(key,visit);
  }
  shelfVisits=next;
  return completed;
 }
 function leafAllowed(kind,id){
  const matches=item=>day(item.tick)===day(lastTick)&&item.id.startsWith(kind+':');
  return records.filter(matches).length+deleted.filter(matches).length+
   [...leafClips.values()].filter(matches).length<MAX_LEAF_CLIPS&&
   !records.some(c=>c.id===id)&&!deleted.some(c=>c.id===id)&&!leafClips.has(id);
 }
 function frame(s,p){return clone({tick:s.worldTick,people:[p],weather:s.weather,climate:s.climate});}
 function startLeaf(s,p,kind,id,point,leafBrush){
  const clip={id,kind,point,names:[p.name],tick:s.worldTick,background:background(s),frames:[frame(s,p)]};
  if(leafBrush)clip.leafBrush=leafBrush;
  leafClips.set(id,clip);
  return clip;
 }
 function brush(s,hit){
  if(!switchWorld(s))return;
  const step=leafStep?.s.worldTick===hit.tick?leafStep:previousLeafStep;
  if(!step||step.s.worldTick!==hit.tick||!validBrush(hit,hit.tick)||day(hit.tick)!==day(s.worldTick))return;
  const p=step.s.individuals.find(p=>p.active&&p.id===hit.actor&&p.id!==step.held);
  const id=LEAF_BRUSH+':'+hit.tick+':'+hit.actor;
  if(!p||!leafAllowed(LEAF_BRUSH,id))return;
  const {start,heard,...contact}=hit;
  const clip=startLeaf(step.s,p,LEAF_BRUSH,id,{x:hit.x,y:hit.y},contact);
  if(leafStep?.s.worldTick===hit.tick+1){
   const next=leafStep.s.individuals.find(q=>q.active&&q.id===p.id&&q.id!==leafStep.held);
   if(next)clip.frames.push(frame(leafStep.s,next));
  }
 }
 function captureLeaves(s,held,onScreen){
  if(!onScreen||s.settings.reducedMotion){forgetLeaves();return false;}
  previousLeafStep=leafStep;
  leafStep={s,held};
  let complete=false;
  for(const [id,clip] of leafClips){
   const actor=clip.frames[0].people[0].id,p=s.individuals.find(q=>q.active&&q.id===actor&&q.id!==held);
   const consecutive=clip.frames.at(-1).tick+1===s.worldTick;
   const playing=clip.kind!==LITTER_PLAY||p?.motion?.kind==='litter'&&p.carriedLeaf?.key===clip.frames[0].people[0].carriedLeaf.key;
   if(p&&consecutive&&playing&&onScreen(p)){
    clip.frames.push(frame(s,p));
    if(clip.frames.length<(clip.kind===LITTER_PLAY?4:3))continue;
   }
   leafClips.delete(id);
   if(clip.frames.length>=3){addScene(clip);complete=true;}
  }
  for(const p of s.individuals){
   const task=p.objectTask,contact=p.objectContact;
   // Start at pickup so the recorded pose contains the complete scoop and toss.
   if(!p.active||p.id===held||p.motion?.kind!=='litter'||task?.kind!=='litterPlay'||
      !p.carriedLeaf||contact?.cue!=='pickup'||contact.tick!==s.worldTick||!onScreen(p))continue;
   const id=LITTER_PLAY+':'+task.serial+':'+p.id;
   if(leafAllowed(LITTER_PLAY,id))startLeaf(s,p,LITTER_PLAY,id,{x:p.x,y:p.y});
  }
  return complete;
 }
 function shared(s,cue,done){
  if(!cue){sharedClip=undefined;return;}
  if(!switchWorld(s))return;
  if(!validShared(cue)||day(cue.at)!==day(s.worldTick)||s.settings.reducedMotion)return;
  const tick=Math.floor(cue.at),id=cue.kind+':'+tick+':'+cue.lead;
  if(!sharedClip||sharedClip.id!==id){
   if(done||tick!==s.worldTick||!leafAllowed(cue.kind,id))return;
   const lead=s.individuals.find(p=>p.active&&p.id===cue.lead);
   const friend=cue.friend&&s.individuals.find(p=>p.active&&p.id===cue.friend);
   if(!lead||cue.friend&&!friend)return;
   const point=friend?{x:(lead.x+friend.x)/2,y:(lead.y+friend.y)/2}:{x:lead.x,y:lead.y};
   sharedClip={id,kind:cue.kind,tick,point,shared:clone(cue),names:friend?[lead.name,friend.name]:[lead.name],
    background:background(s),frames:[]};
  }
  const clip=sharedClip;
  if(!appendShared(s,clip)){sharedClip=undefined;return;}
  if(done){
   sharedClip=undefined;
   if(!validClip(clip))return;
   addScene(clip);
   if(!save())onStorageError?.();
   return true;
  }
 }
 function appendShared(s,clip){
  const last=clip.frames.at(-1)?.tick;
  if(last===s.worldTick)return true;
  if(last!=null&&last!==s.worldTick-1||clip.frames.length>=MAX_TICKS)return false;
  const cue=clip.shared,lead=s.individuals.find(p=>p.active&&p.id===cue.lead);
  const friend=cue.friend&&s.individuals.find(p=>p.active&&p.id===cue.friend);
  if(!lead||cue.friend&&!friend)return false;
  clip.frames.push(clone({tick:s.worldTick,people:friend?[lead,friend]:[lead],weather:s.weather,climate:s.climate}));
  return true;
 }
 function captureSkills(s,held,enabled){
  if(!enabled){skillDrafts.clear();return false;}
  const tick=s.worldTick,stones=s.skills?.stones??[],puddles=s.skills?.puddles??[];
  const next=new Map();
  let completed=false;
  for(const actor of s.individuals){
   if(!actor.active||actor.id===held)continue;
   let draft=skillDrafts.get(actor.id);
   if(draft&&(draft.layout!==s.layoutRevision||draft.frames.at(-1).tick!==tick-1))draft=null;
   const task=actor.skill;
   const kind=castingSkill(task);
   const companionId=kind===DUG_PUDDLE?null:kind?task.target:draft?.companion??null;
   const companion=companionId&&s.individuals.find(p=>p.id===companionId&&p.active&&p.id!==held);
   if(companionId&&!companion)continue;
   const people=companion?[actor,companion]:[actor];
   const frame=()=>skillFrame(s,people);
   if(!draft?.clip){
    const mending=draft?.kind===LEAF_MEND;
    const point=mending?(companion?.mendedAt===tick?companion:null):
     draft&&(draft.kind===WARM_STONE?stones:puddles).find(p=>p.by===actor.id&&p.born===tick);
    const event=point&&draft.frames.length>=2&&s.events.find(e=>e.tick===tick&&e.type==='skill'&&e.individual===actor.id&&
     (!mending||e.activity==='mend'&&e.companion===companionId));
    if(event){
     const id=draft.kind+':'+tick+':'+actor.id;
     if(recorded(id))continue;
     draft.clip={id,kind:draft.kind,tick,eventId:event.id,
      point:{x:point.x,y:point.y},names:people.map(p=>p.name),background:draft.background,frames:draft.frames};
    }else{
     if(!kind)continue;
     if(!draft||draft.kind!==kind||draft.at!==task.at||draft.companion!==companionId)
      draft={kind,at:task.at,layout:s.layoutRevision,companion:companionId,background:background(s),frames:[]};
     draft.frames.push(frame());
     if(draft.frames.length>3)draft.frames.shift();
     next.set(actor.id,draft);
     continue;
    }
   }
   draft.frames.push(frame());
   if(draft.frames.length<MAX_TICKS&&tick<draft.clip.tick+(draft.kind===WARM_STONE?3:2)){
    next.set(actor.id,draft);continue;
   }
   if(recentScene(draft.clip))completed=true;
  }
  skillDrafts=next;
  return completed;
 }
 function captureWarmCompany(s,held,enabled){
  if(!enabled||!s.skills?.stones?.length){warmDrafts.clear();return false;}
  const Warm=dep('warm-stone'),tick=s.worldTick,next=new Map();
  let completed=false;
  for(const stone of s.skills.stones){
   if(stone.until<=tick)continue;
   const people=Warm.visitors(s,stone);
   if(people.length!==2||people.some(p=>p.id===held||p.motion?.tick!==tick))continue;
   const id=WARM_COMPANY+':'+stone.born+':'+stone.id;
   if(recorded(id))continue;
   const settled=people.every(p=>p.motion.kind==='bask'&&Warm.at(s,p));
   const previous=warmDrafts.get(id);
   const draft=previous?.layout===s.layoutRevision&&previous.frames.at(-1).tick===tick-1&&
    previous.frames[0].people.every((p,i)=>p.id===people[i].id)?previous:null;
   if(draft?.clip){
    if(!settled)continue;
    draft.frames.push(skillFrame(s,people));
    if(draft.frames.length===MAX_TICKS){if(recentScene(draft.clip))completed=true;}
    else next.set(id,draft);
   }else if(!settled){
    const approach=draft??{layout:s.layoutRevision,background:background(s),frames:[]};
    approach.frames.push(skillFrame(s,people));
    if(approach.frames.length>3)approach.frames.shift();
    next.set(id,approach);
   }else if(draft){
    draft.clip={id,kind:WARM_COMPANY,tick,point:{x:stone.x,y:stone.y},names:people.map(p=>p.name),
     background:draft.background,frames:draft.frames};
    draft.frames.push(skillFrame(s,people));
    next.set(id,draft);
   }
  }
  warmDrafts=next;
  return completed;
 }
 function snowTrail(s,hit,held){
  if(!s.started||s.mode!=='game'||s.offline||s.settings.reducedMotion||
     !validTrail(hit)||hit.tick!==s.worldTick||held===hit.actor||held===hit.leader)return;
  if(!switchWorld(s))return;
  const id=SNOW_TRAIL+':'+hit.tick+':'+hit.actor;
  if(snowDrafts.has(id)||recorded(id))return;
  const people=[hit.actor,hit.leader].map(id=>s.individuals.find(p=>p.active&&p.id===id));
  if(!people.every(Boolean))return;
  const [a,b]=hit.marks;
  const clip={id,kind:SNOW_TRAIL,tick:hit.tick,point:{x:(a.x+b.x)/2,y:(a.y+b.y)/2},names:people.map(p=>p.name),
   background:background(s),snowTrail:clone(hit),frames:[weatherFrame(s,people)]};
  snowDrafts.set(id,clip);
 }
 function captureSnowTrails(s,held,enabled){
  if(!enabled||s.settings.reducedMotion){snowDrafts.clear();return false;}
  let completed=false;
  for(const [id,clip] of snowDrafts){
   if(clip.frames.at(-1).tick===s.worldTick)continue;
   const {actor,leader}=clip.snowTrail;
   const people=[actor,leader].map(id=>s.individuals.find(p=>p.active&&p.id===id&&p.id!==held));
   if(!people.every(Boolean)||clip.background.layoutRevision!==s.layoutRevision||
      clip.frames.at(-1).tick+1!==s.worldTick){snowDrafts.delete(id);continue;}
   clip.frames.push(weatherFrame(s,people));
   if(clip.frames.length===4){
    snowDrafts.delete(id);
    if(recentScene(clip))completed=true;
   }
  }
  return completed;
 }
 function sample(s,held,leafOnScreen,recordSkills=false){
  if(!switchWorld(s))return;
  if(!s.started||s.mode!=='game'||s.offline||lastSample===s.worldTick)return;
  lastSample=s.worldTick;
  if(sharedClip&&(!leafOnScreen||!appendShared(s,sharedClip)))sharedClip=undefined;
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
  let completed=captureLeaves(s,held,leafOnScreen);
  if(captureSkills(s,held,recordSkills))completed=true;
  if(captureWarmCompany(s,held,recordSkills))completed=true;
  if(captureSnowTrails(s,held,recordSkills))completed=true;
  if(captureShelf(s,held))completed=true;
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
    if(!records.some(r=>r.id===clip.id&&r.starred))addScene(clip);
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
  const next=records.filter(r=>r!==clip),source=clip.kind===SHELF||clip.kind===WARM_COMPANY||clip.kind===SNOW_TRAIL||
   litterKind(clip.kind)||sharedKind(clip.kind)||skillKind(clip.kind)?clip.id:eventId(s,clip);
  const removed=source&&isRecent(s,clip)?[...deleted,{id:source,tick:clip.tick}]:deleted;
  if(!save(next,removed))return false;
  records=next;deleted=removed;
  return true;
 }
 function toggleStar(s,id){
  switchWorld(s);
  const clip=records.find(c=>c.id===id);
  if(!clip)return false;
  const starred=!clip.starred;
  const kept=!starred&&!isRecent(s,clip)?records.filter(c=>c!==clip):
   records.map(c=>c===clip?{...c,starred}:c);
  if(!save(kept))return false;
  records=kept;return true;
 }
 function placeClip(s,id,memory){
  if(memory?.kind!=='shelf'||memory.arrival===undefined)return null;
  switchWorld(s);
  const friends=new Set(memory.people.map(p=>p.id)),W=dep('world');
  return records.find(c=>{
   if(c.kind!==SHELF||c.tick!==memory.arrival||c.tick>s.worldTick||(incremental?current.saved?.get(c.id)?.tick:onDisk.get(c.id))!==c.tick)return false;
   const people=c.frames.find(f=>f.tick===c.tick)?.people;
   return people?.length===friends.size&&(!c.placeId||c.placeId===id)&&
    people.every(p=>friends.has(p.id)&&p.stroll?.shelf&&(p.stroll.shelfId??W.SHELF_IDS[0])===id);
  })??null;
 }
 function hasUnread(s){switchWorld(s);return records.some(c=>c.unread===true&&c.tick<=s.worldTick);}
 function markRead(s){
  if(!hasUnread(s))return true;
  records=records.map(c=>{
   if(c.unread!==true||c.tick>s.worldTick)return c;
   const {unread,...seen}=c;
   return seen;
  });
  return save();
 }
 return {receiveWallpaper,sample,brush,shared,snowTrail,remove,toggleStar,placeClip,list(s){switchWorld(s);return records;},
  hiddenEvents(s){switchWorld(s);return new Set([...deleted.map(e=>e.id),...records.map(c=>eventId(s,c)).filter(Boolean)]);},
  hasUnread,markRead,discard};
}
function player(clip,reduced){
 const base=clone(clip.background),frames=clone(clip.frames);
 base.settings.reducedMotion=reduced;
 let elapsed=0,index=-1;
 const p={state:base,clip,point:clip.point,time:0,fraction:0,paused:false,finished:false,
  status:()=>p.finished?'재생 완료':p.paused?'일시정지':'재생 중',
  pause(){if(!p.finished)p.paused=true;},
  play(){if(p.finished)p.restart();else p.paused=false;},
  restart(){elapsed=0;index=-1;p.paused=p.finished=false;p.update(0);},
  update(dt){
   if(p.paused||p.finished)return;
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
   if(frame.skillProps)Object.assign(p.state.skills??={},frame.skillProps);
   const rain=frame.rain?{...frame.rain,pet:frame.people.find(q=>q.id===frame.rain.leader),
    companion:frame.people.find(q=>q.id===frame.rain.partner)}:null;
   p.momentFrame={...frame,rain};
  }};
 p.restart();
 return p;
}
function isToday(s,clip){return clip.tick<=s.worldTick&&day(clip.tick)===day(s.worldTick);}
function isRecent(s,clip){return clip.tick<=s.worldTick&&day(s.worldTick)-day(clip.tick)<RECENT_DAYS;}
function title(clip){
 if(clip.kind==='wall-walk'&&clip.frames?.some(f=>f.people.some(p=>f.friendship?.[p.id]?.nod)))
  return '둘만의 단골 자리에서 인사';
 if(clip.kind===LITTER_PLAY){
  const cal=dep('environment').calendar(clip.background);
  if((cal.blend<.5?cal.prev:cal.id)==='spring')return '벚꽃잎 뿌리기';
  return '낙엽 뿌리기';
 }
 return TITLES[clip.kind];
}
return {create,player,TITLES,title,isWallpaper,isToday,isRecent,isSkill:clip=>skillKind(clip.kind)};
});
