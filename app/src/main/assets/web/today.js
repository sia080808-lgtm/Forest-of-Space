(function(root,factory){
 const api=typeof module==='object'
  ?factory(require('./world'),require('./environment'),require('./recruitment'),require('./objects'),require('./warm-stone'),require('./shore-swim'),require('./friendship'),require('./after-rain'),require('./trees'),require('./place-memories'),require('./bamboo-grove'),require('./bamboo-life'))
  :factory(root.ForestWorld,root.ForestEnvironment,root.ForestRecruitment,root.ForestObjects,root.ForestWarmStone,root.ForestShoreSwim,root.ForestFriendship,root.ForestAfterRain,root.ForestTrees,root.ForestPlaceMemories,root.ForestBambooGrove,root.ForestBambooLife);
 if(typeof module==='object')module.exports=api;else root.ForestToday=api;
})(globalThis,function(World,Env,Recruitment,Objects,Warm,Swim,Friendship,AfterRain,Trees,PlaceMemories,Bamboo,BambooLife){
'use strict';
const RECENT_LIMIT=3,LIVE_RECENT_SECONDS=12;
const LIVE_HABITATS={
 'hedgehog-leaf-rest':['고슴도치가 낙엽더미 옆에서 쉬고 있어요.','고슴도치가 낙엽더미 옆에서 쉬었어요.'],
 'shore-bird-bath':['작은 새가 얕은 물가에서 목욕하고 있어요.','작은 새가 얕은 물가에서 목욕했어요.'],
 'ant-leaf-carry':['짐꾼개미가 낙엽을 옮기고 있어요.','짐꾼개미가 낙엽을 옮겼어요.'],
 'creek-kingfisher-dive':['물총새가 시냇물에 뛰어들고 있어요.','물총새가 뛰어든 시냇물에 작은 물결이 번졌어요.'],
 'meadow-bunting-fluff':['멧새가 억새 사이에서 날아오르고 있어요.','멧새가 날아오른 자리에 억새 솜털이 남았어요.'],
 'creek-kingfisher-preen':['물총새가 통나무에 돌아와 젖은 깃을 손질하고 있어요.','물총새가 통나무로 돌아와 젖은 깃을 손질했어요.'],
 'creek-kingfisher-perch':['물총새가 이끼 통나무에 앉아 있어요.','물총새가 이끼 통나무에 앉아 있었어요.']
};
const PHASES={morning:'아침',noon:'낮',dusk:'해질녘',night:'밤',deep:'깊은 밤',dawn:'새벽'};
const STORIES=new Set(['skill','world','discovery','spore','sprout','independent','welcome','swim','friendship','after-rain','rain-nutrition','favorite-place','trail','gobi-watch','bamboo-decor-reward','meadow-decor-reward','bamboo-decor-life']);
const lakePoint={x:World.LAKE.cx-World.LAKE.ru,y:World.LAKE.cy};
const SIGHTING_TEXT={
 dragonfly:'잠자리가 동쪽 호수 위를 날고 있어요.',
 pillbug:'돌돌이가 바위틈에 나와 있어요.',
 frog:'개구리가 동쪽 호수에 나와 있어요.'
};
const pair=(a,b)=>Recruitment.josa(a.name,'과','와')+' '+Recruitment.josa(b.name,'이','가');
function location(s,point,meadow=false){
 if(meadow&&!World.areaOpen(s,'meadow'))return null;
 return World.inside(s,point,meadow?World.accessTravel(s):undefined)?{point:{x:point.x,y:point.y}}:null;
}

function bambooActivity(s){
 if(!World.areaOpen(s,'lower'))return null;
 const npc=BambooLife.dudeogi(s);
 const used=npc?.used?.tick===s.worldTick?npc.used.kind:null;
 const npcText=used==='drink'?(npc.used.basin?'두덕이가 빗물 돌확에서 물을 마시고 있어요.':'두덕이가 대나무 물받이에서 물을 마시고 있어요.'):
  used==='shoot'?'두덕이가 돋아난 죽순을 조금 먹고 있어요.':
  used==='fern'?'두덕이가 고사리 잎을 조금씩 뜯어 먹고 있어요.':
  npc?.mode==='rub'?'두덕이가 마른 대나무에 몸을 비비고 있어요.':
  npc?.mode==='sniff'?'두덕이가 낙엽 사이에서 죽순을 찾고 있어요.':null;
 if(npcText&&npc.since<s.worldTick&&npc.layout===s.layoutRevision)
  return {id:'dudeogi:'+npc.since+':'+npc.mode,text:npcText,
   target:{point:{x:npc.x,y:npc.y},trail:true}};
 const friend=s.individuals.find(p=>p.active&&!p.mounted&&p.motion?.tick===s.worldTick&&
  (p.motion.bambooBasin||p.motion.bambooDrink||p.stroll?.shade==='bamboo'&&p.stroll.arrivedAt!=null&&p.motion.kind==='rest'));
 if(!friend)return null;
 const text=friend.motion.bambooDrink?'의 물받이에서 물을 마시고 있어요.':' 그늘에서 더위를 식히고 있어요.';
 return {id:'bamboo-activity:'+friend.id+':'+friend.motion.kind,
  text:Recruitment.josa(friend.name,'이','가')+(friend.motion.bambooBasin?' 빗물 돌확에서 물을 마시고 있어요.':' '+World.REGION_NAMES.lower+text),target:{individual:friend.id}};
}

function liveScene(s){
 const winter=PlaceMemories.snowScene(s);
 if(winter&&winter.phase!=='figure'){
  const [a,b]=winter.ids.map(id=>s.individuals.find(q=>q.id===id));
  const text=b?pair(a,b)+(s.worldTick-winter.start<2?' 함께 눈을 굴려요.':' 가볍게 눈싸움을 해요.'):
   Recruitment.josa(a.name,'이','가')+' 작은 눈덩이를 굴려요.';
  return {id:'snow-play:'+winter.start,text,target:{individual:a.id}};
 }
 const creekWatch=Friendship.scene(s,'creek-watch');
 const creekSpot=creekWatch&&location(s,creekWatch.point);
 if(creekSpot)return {id:creekWatch.id,text:creekWatch.text,target:{...creekSpot,neighbor:true}};
 const splash=AfterRain.outing(s);
 if(splash)return {id:'after-rain:'+splash.rainEnd+(splash.paired?':pair':''),
  text:splash.passing&&splash.companion&&splash.replyAt<s.worldTick?
   Recruitment.josa(splash.companion.name,'이','가')+' 지나가며 물웅덩이에 작은 물결을 남겼어요.':
   !splash.passing&&splash.replyAt!==null&&splash.companion?pair(splash.pet,splash.companion)+' 비가 갠 뒤 함께 물장구를 치고 있어요.':
   splash.paired&&splash.started===null&&splash.companion?pair(splash.pet,splash.companion)+' 웅덩이 가장자리로 다가가고 있어요.':
   Recruitment.josa(splash.pet.name,'이','가')+(splash.started===null?' 비가 갠 뒤 물웅덩이로 걸어가고 있어요.':' 비가 갠 뒤 물웅덩이에서 물장구를 치고 있어요.'),
  target:location(s,splash.point)};
 const warming=new Map();
 for(const p of s.individuals){
  if(!p.active||!p.warmVisit)continue;
  const stone=Warm.at(s,p);
  if(!stone)continue;
  const other=warming.get(stone.id);
  if(other){
   const [a,b]=p.species==='madi'?[p,other]:[other,p];
   return {id:stone.id,text:pair(a,b)+' 온돌 곁에서 쉬고 있어요.',target:location(s,stone)};
  }
  warming.set(stone.id,p);
 }
 const swim=s.world?.lake?.swim;
 if(swim?.started!=null){
  const [a,b]=swim.ids.map(id=>s.individuals.find(p=>p.id===id&&p.active));
  const pose=a&&Swim.pose(s,a.id,1);
  if(b&&pose?.swimPhase==='stroke')return {id:'swimming:'+swim.started,text:pair(a,b)+' 함께 헤엄치고 있어요.',target:location(s,pose)};
 }
 const shared=Friendship.scene(s);
 const target=shared&&location(s,shared.point);
 if(target)return {id:shared.id,text:shared.text,target};
 const walker=s.individuals.find(p=>p.active&&p.stroll?.firstSouth&&!p.mounted&&
  p.motion?.tick===s.worldTick&&['idle','walk','slow','hurry'].includes(p.motion.kind));
 if(walker)return {id:'first-south:'+walker.stroll.since,text:Recruitment.josa(walker.name,'이','가')+
  (walker.stroll.arrivedAt==null?' 호숫가를 돌아 남쪽 숲으로 가고 있어요.':' 남쪽 빈터를 둘러보고 있어요.'),
  target:{individual:walker.id}};
 const visitor=s.individuals.find(p=>p.active&&p.motion?.tick===s.worldTick&&p.motion.quietSeat&&p.motion.quietLook?.kind==='meadow');
 const leeGuest=World.areaOpen(s,'meadow')&&s.individuals.find(p=>p.active&&!p.mounted&&
  p.motion?.tick===s.worldTick&&p.motion.quietSeat&&p.motion.quietLook?.kind==='lee');
 const leeHost=leeGuest&&s.individuals.find(p=>p.active&&!p.mounted&&p.id===leeGuest.motion.quietLook.id);
 if(leeHost){
  const point={x:(leeGuest.x+leeHost.x)/2,y:(leeGuest.y+leeHost.y)/2};
  return {id:'meadow-lee:'+leeGuest.id+':'+leeGuest.motion.quietLook.tick,
   text:pair(leeHost,leeGuest)+' 억새 뒤에 나란히 앉아 바람을 피하고 있어요.',target:{point,trail:true}};
 }
 const sitter=visitor&&s.individuals.find(p=>p.active&&p.id===visitor.motion.quietLook.id);
 if(sitter){const spot=location(s,sitter);if(spot)return {id:'meadow:'+visitor.motion.quietLook.tick,
  text:pair(sitter,visitor)+' 남쪽 빈터에 잠깐 함께 앉았어요.',target:{...spot,trail:true}};}
 const resting=s.individuals.filter(p=>(p.stroll?.benchWeather||p.stroll?.benchRefuge)&&p.motion?.tick===s.worldTick&&
  p.motion.kind==='rest'&&Bamboo.seatedBench(s,p));
 const joined=resting.find(p=>resting.some(q=>q.id===p.stroll.benchHost&&q.stroll.bambooBench===p.stroll.bambooBench));
 if(joined){
  const host=resting.find(p=>p.id===joined.stroll.benchHost);
  return {id:'bench-friends:'+joined.id+':'+joined.stroll.since,
   text:pair(host,joined)+' '+Bamboo.benchDesign(joined.stroll.bambooBench).name+'에 나란히 앉아 있어요.',target:{individual:joined.id}};
 }
 if(resting.length){
  const p=resting[0];
  return {id:'weather-bench:'+p.id+':'+p.stroll.since,
   text:Recruitment.josa(p.name,'이','가')+' '+Objects.reason(s,p)+'.',target:{individual:p.id}};
 }
 const company=Objects.bambooCompanyScene(s);
 if(company)return {id:company.id+(company.walk?':walk':':rest'),
  text:pair(...company.friends)+(company.walk?' 대숲 공터를 나란히 걷고 있어요.':' 바위 곁 평상에 나란히 앉아 있어요.'),
  target:{point:company.point,trail:true}};
 const creekSitter=World.areaOpen(s,'creek')&&s.individuals.find(p=>p.active&&!p.mounted&&
  p.motion?.tick===s.worldTick&&p.motion.creekSeat&&p.stroll?.arrivedAt!=null);
 if(creekSitter)return {id:'creek-seat:'+creekSitter.id+':'+creekSitter.stroll.arrivedAt,
  text:Recruitment.josa(creekSitter.name,'이','가')+' '+Objects.reason(s,creekSitter)+'.',target:{individual:creekSitter.id}};
 const partner=s.individuals.find(p=>p.active&&p.motion?.tick===s.worldTick&&p.motion.walkMate&&p.stroll?.walkMate===p.motion.walkMate);
 const peer=partner&&s.individuals.find(q=>q.active&&q.id===partner.motion.walkMate&&q.motion?.tick===s.worldTick&&q.motion.walkMate===partner.id);
 if(peer)return {id:'walking:'+partner.id+':'+partner.stroll.since,text:pair(partner,peer)+' 나란히 걸어요.',target:{individual:partner.id}};
 const regional=s.individuals.find(p=>p.active&&!p.mounted&&p.stroll?.regional&&
  !p.stroll.benchWeather&&!p.stroll.benchRefuge&&
  World.areaOpen(s,p.stroll.areaVisit)&&p.motion?.tick===s.worldTick&&
  ['walk','slow','idle','rest'].includes(p.motion.kind));
 if(regional)return {id:'regional:'+regional.id+':'+regional.stroll.since,
  text:Recruitment.josa(regional.name,'이','가')+' '+Objects.reason(s,regional)+'.',target:{individual:regional.id}};
 const bamboo=bambooActivity(s);
 if(bamboo)return bamboo;
 const butterfly=PlaceMemories.flowerVisits(s).find(v=>v.age>0);
 if(butterfly)return {id:'path-flower:'+butterfly.site.seed+':'+(s.worldTick-butterfly.age),
  text:'풀길 옆 들꽃에 나비가 찾아왔어요.',target:{point:{x:butterfly.site.x,y:butterfly.site.y},trail:true}};
 const sky=World.lakeSky(s);
 if(sky)return {id:sky.id,text:sky.text,target:location(s,sky.point)};
 if(World.lakeOpen(s)&&World.fireflies(s))return {id:'fireflies',text:'물가에서 반딧불이가 반짝이고 있어요.',target:location(s,lakePoint)};
 for(const kind of World.SIGHTING_KINDS){
  const sighting=World.sighting(s,kind);
  if(sighting)return {
   id:'neighbor:'+kind+':'+sighting.id,text:SIGHTING_TEXT[kind],
   target:{point:sighting.point,neighbor:true}
  };
 }
 return null;
}

function historyItem(s,event){
 const {type,text,individual,discovery,tick,region}=event;
 if(event.snowFigure&&(event.layout!==s.layoutRevision||!World.areaContains(s,event.viewPoint)))return null;
 if(region&&!World.areaOpen(s,region))return null;
 if(!STORIES.has(type)||typeof text!=='string'||!text.trim()||discovery?.startsWith?.('skill-')||Object.hasOwn(World.HABITAT_SIGHTINGS,discovery))return null;
 const p=individual&&s.individuals.find(q=>q.id===individual);
 const fireflies=discovery==='lake-fireflies'||type==='world'&&text.includes('반딧불');
 const view=event.viewPoint||(fireflies&&World.lakeOpen(s)?lakePoint:discovery==='neighbor'?Objects.patch(s,'crevice'):null);
 if(type==='swim'&&!event.completed&&!text.includes('수영을 마치고'))return null;
 const buddy=type==='swim'&&s.individuals.find(q=>q.id===event.companion);
 const spot=region?
  (World.inside(s,view,World.viewBounds(s))&&World.areaContains(s,view)?{point:{x:view.x,y:view.y}}:null):
  location(s,view,type==='gobi-watch');
 if(spot&&type==='gobi-watch')spot.neighbor=true;
 if(spot&&(type==='trail'||region))spot.trail=true;
 return {
  key:fireflies?'fireflies:'+tick:type==='friendship'
   ?JSON.stringify([type,event.activity,...[individual,event.companion].sort()]):text,
  label:s.worldTick-tick<60?'조금 전':'오늘 '+PHASES[Env.timeKey({worldTick:tick})],
  text:p&&buddy?pair(p,buddy)+' 함께 수영했어요.':text,
  target:spot||(p&&type!=='gobi-watch'?{individual:p.id}:null),
  ...(type==='after-rain'&&Number.isSafeInteger(event.rainEnd)&&s.worldTick-tick<4?{liveId:'after-rain:'+event.rainEnd+(event.paired?':pair':'')}:{})
 };
}

const WALLPAPER_ACTIVITY={walk:'숲길을 산책했어요.',drink:'물을 마셨어요.',sun:'햇빛을 받으며 광합성을 했어요.',sleep:'잠이 들었어요.',rest:'잠시 쉬었어요.',groom:'잎을 다듬었어요.'};
function wallpaperStories(s,day){
 const rows=[];
 for(const note of s.wallpaperNotes||[]){
  const {individual,kind,tick,x,y,layout}=note,friend=s.individuals.find(p=>p.id===individual);
  const daysAgo=day-Math.floor(tick/Env.DAY_SECONDS);
  if(!friend||tick>s.worldTick||daysAgo>2)continue;
  const point={x,y},spot=layout===s.layoutRevision&&World.inside(s,point,World.viewBounds(s))&&World.areaContains(s,point);
  const when=['오늘','어제','이틀 전'][daysAgo]+' '+PHASES[Env.timeKey({worldTick:tick})];
  const place=spot&&World.REGION_NAMES[World.regionAt(s,point)];
  rows.push({id:'wallpaper:'+tick+':'+individual+':'+kind,tick,
   label:place?when+' · '+place:when,
   text:Recruitment.josa(friend.name,'이','가')+' '+WALLPAPER_ACTIVITY[kind],
   target:spot?{point}:{individual}});
 }
 return rows;
}

function growthStories(s,day){
 const rows=[];
 for(const tree of Trees.all(s))for(const [tick,stage,phrase] of
  [[tree.youngAt,1,'어린나무로'],[tree.matureAt,2,'성목으로']]){
  if(tick===undefined||tick>s.worldTick)continue;
  const daysAgo=day-Math.floor(tick/Env.DAY_SECONDS);
  if(daysAgo>2)continue;
  rows.push({
   id:'tree-growth:'+tree.id+':'+stage,tick,
   label:daysAgo===0&&s.worldTick-tick<60?'조금 전':['오늘','어제','이틀 전'][daysAgo]+' '+PHASES[Env.timeKey({worldTick:tick})],
   text:Trees.name(tree.id)+' · '+phrase+' 자랐어요.',
   target:tree.stored?null:{tree:tree.id}
  });
 }
 return rows.sort((a,b)=>b.tick-a.tick).slice(0,RECENT_LIMIT);
}

function habitatStories(s){
 return Object.keys(World.HABITAT_SIGHTINGS).flatMap(id=>{
  const entry=s.discoveries?.[id],point=entry?.viewPoint;
  if(!World.inside(s,point,World.bounds(s)))return [];
  const c=entry.viewContext;
  const season=Object.hasOwn(Env.SEASON_NAMES,c?.season)&&Number.isInteger(c.day)&&c.day>=1&&c.day<=3
   ?Env.SEASON_NAMES[c.season]+' '+c.day+'일째':null;
  const weather=Object.hasOwn(Env.NAMES,c?.weather)?Env.NAMES[c.weather]:null;
  const phase=Object.hasOwn(PHASES,c?.phase)?PHASES[c.phase]:null;
  const place=World.REGION_NAMES[World.regionAt(s,point)];
  const label=c?[place,season,phase,weather].filter(Boolean).join(' · '):'처음 본 자리';
  return [{id:'habitat:'+id,sighting:id,tick:entry.tick,label,text:entry.text,target:{point,neighbor:true}}];
 }).sort((a,b)=>b.tick-a.tick);
}

function observationLabel(row){
 return `${row.year}년차 ${Env.SEASON_NAMES[row.season]} ${row.day}일째 · ${PHASES[row.phase]} · ${Env.NAMES[row.weather]}`;
}

function collect(s,hiddenEvents){
 const now=liveScene(s),history=[],seen=new Set();
 const day=Math.floor(s.worldTick/Env.DAY_SECONDS),walks=PlaceMemories.trailStories(s);
 const events=walks.length?[...s.events,...walks].sort((a,b)=>a.tick-b.tick):s.events;
 for(let i=events.length-1;i>=0&&history.length<RECENT_LIMIT;i--){
  const event=events[i];
  if(event.tick>s.worldTick||Math.floor(event.tick/Env.DAY_SECONDS)!==day||hiddenEvents?.has(event.id))continue;
  const row=historyItem(s,event);
  if(!row||seen.has(row.key)||event.lakeSky&&event.lakeSky===now?.id||now?.id==='fireflies'&&row.key.startsWith('fireflies:'))continue;
  seen.add(row.key);
  history.push({id:JSON.stringify([event.id,event.tick,event.type,event.text,event.individual,event.companion]),
   eventId:event.id,tick:event.tick,individual:event.individual,...row});
 }
 return {now,history,wallpaper:wallpaperStories(s,day),growth:growthStories(s,day),habitats:habitatStories(s)};
}
function firstPhotoFriend(s){
 if(!s.started||!s.firstDay||s.worldTick<15||s.worldTick>World.FIRST_PHOTO_END||s.discoveries?.[World.FIRST_PHOTO])return null;
 return s.individuals.find(p=>p.species==='ridley'&&p.active&&!p.mounted)??null;
}
function createLiveHabitats(){
 let world=null,last=-Infinity,rows=[];
 const worldKey=s=>[s.deviceId,s.createdAt,s.layoutRevision].join(':');
 function status(list){return list.map(row=>row.id+':'+row.label).join('|');}
 function observe(s,at,frames){
  const key=worldKey(s),previous=rows;
  if(!frames){world=null;last=-Infinity;rows=[];return previous.length>0;}
  if(key!==world||at<last||at-last>2){world=key;rows=[];}
  last=at;
  if(!frames.length&&!rows.length)return previous.length>0;
  const active=new Map();
  for(const frame of frames){
   if(active.has(frame.kind)||!Object.hasOwn(LIVE_HABITATS,frame.kind)||!World.regionAt(s,frame.point))continue;
   const [text]=LIVE_HABITATS[frame.kind];
   active.set(frame.kind,{kind:frame.kind,id:'habitat-live:'+frame.kind+':'+frame.episode,label:'지금',text,target:{point:frame.point,neighbor:true}});
  }
  const next=[...active.values()];
  for(const row of rows){
   if(active.has(row.kind))continue;
   const endedAt=row.endedAt??at;
   if(at-endedAt>=LIVE_RECENT_SECONDS)continue;
   next.push(row.endedAt===undefined?{...row,endedAt,label:'조금 전',text:LIVE_HABITATS[row.kind][1]}:row);
  }
  rows=next;
  return status(previous)!==status(rows);
 }
 return {observe,list:s=>worldKey(s)===world&&s.worldTick>=Math.floor(last)&&s.worldTick<=last+2?rows:[]};
}
return {collect,observationLabel,firstPhotoFriend,createLiveHabitats};
});
