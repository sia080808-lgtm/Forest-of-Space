(function(root,factory){
 const api=typeof module==='object'
  ?factory(require('./spatial'),require('./world'),require('./environment'),require('./objects'),require('./shelter'),require('./social'),require('./weather-care'),require('./vitals'),require('./visit-sites'),require('./first-life'),require('./fortress-ruins'))
  :factory(root.ForestSpace,root.ForestWorld,root.ForestEnvironment,root.ForestObjects,root.ForestShelter,root.ForestSocial,root.ForestWeatherCare,root.ForestVitals,root.ForestVisitSites,root.ForestFirstLife,root.ForestFortressRuins);
 if(typeof module==='object')module.exports=api;else root.ForestHangouts=api;
})(globalThis,function(Space,World,Env,Objects,Shelter,Social,Weather,Vitals,VisitSites,FirstLife,Ruins){
'use strict';
const plans={
 ridley:{type:'rock',pose:'look',line:'햇살 바위 앞에서 숲을 두리번거려요.'},
 bonbon:{type:'moss',pose:'moss',line:'촉촉한 이끼 가장자리에서 몸을 낮춰 쉬어요.'},
 neolbi:{type:'shade',pose:'rest',line:'잎 그늘 아래에서 큰 잎을 접고 쉬어요.'},
 bosong:{type:'spring',pose:'sniff',line:'샘터 옆 마른 땅의 냄새를 맡아요.'},
 jureong:{type:'litter',pose:'look',line:'마른 낙엽이 모여든 가장자리를 둘러봐요.'},
 duri:{type:'shelf',pose:'rest',line:'돌 선반 앞에서 잠깐 쉬어요.'},
 superbum:{type:'spring',pose:'collect',line:'트인 자리에서 둥지잎을 들고 하늘을 봐요.'},
 maria:{type:'shore',pose:'rest',line:'마른 호숫가 굽이에서 잔잔한 물결을 봐요.'},
 dico:{type:'crevice',pose:'inspect-frond',line:'바위틈 앞에서 잎 가장자리를 조용히 살펴요.'},
 madi:{type:'shelter',pose:'peek',line:'쉼터 앞에서 둥지잎 아래로 눈을 빼꼼 내밀어요.'}
};
const PAUSE=4, RETRY=65, AFTER_FIRST_LIFE=100, APPROACH_SECONDS=8;
const day=s=>Math.floor(s.worldTick/Env.DAY_SECONDS);
const point=q=>({x:q.x,y:q.y});
const phased=(p,s)=>[...p.id].reduce((n,c)=>(n*31+c.charCodeAt(0))%113,0)+35<=Env.dayTime(s);
const landmarkId=/^(?:(?:rock|moss|shade|spring|litter|crevice)(?:-[23])?|shelter-\d+|stone-shelf(?:-[23])?|shore-(?:[ab]|n|ne|e|se|s|sw|w))$/;
const savedId=id=>id===Ruins.STEPS||typeof id==='string'&&landmarkId.test(id);
function matches(p,id){
 if(!savedId(id))return false;
 const type=plans[p.species].type;
 const kind=id.startsWith('stone-shelf')?'shelf':id.startsWith('shelter-')?'shelter':
  id.startsWith('shore-')?'shore':Objects.kindOf(id);
 return kind===type;
}
const dry=q=>!q||(q.W<1&&(q.snowWater||0)<.5);
const offsets=(q,list)=>list.map(([x,y])=>({x:q.x+x,y:q.y+y}));
const outdoors=(s,q)=>!Shelter.cover(s,q)&&!World.inWater(s,q);

function name(s,id){
 if(id.startsWith('shore-'))return SHORE_LABELS[id];
 if(id.startsWith('stone-shelf'))return '돌 선반'+(id.endsWith('2')||id.endsWith('3')?' '+id.at(-1):'');
 if(id.startsWith('shelter-')){
  const all=[...s.shelters.facilities,...s.shelters.stored];
  const f=all.find(z=>z.id===id);
  if(!f)return '쉼터 앞뜰';
  const same=all.filter(q=>Shelter.name(q)===Shelter.name(f)).sort((a,b)=>a.id.localeCompare(b.id));
  return Shelter.name(f)+(same.length>1?' '+(same.indexOf(f)+1):'')+' 앞뜰';
 }
 return Objects.nameOf(id)+(Objects.isCopy(id)?' '+id.at(-1):'');
}

function landmark(s,id){
 if(id.startsWith('shore-'))return World.lakeOpen(s)&&SHORE[id];
 if(id.startsWith('stone-shelf'))return World.stoneShelf(s,id);
 if(id.startsWith('shelter-'))return Shelter.facility(s,id);
 return Objects.patch(s,id);
}

// Keep the original welcome bends addressable. Other points come from
// the world's dry shoreline ring, so a far shore walk can teach its own bank.
const SHORE=Object.freeze({...VisitSites.shoreBends,
 'shore-n':{x:2.25,y:.0954},'shore-ne':{x:2.8387,y:.1941},'shore-e':{x:3.0387,y:.4955},
 'shore-se':{x:2.8124,y:.9415},'shore-s':{x:2.25,y:1.0499},'shore-sw':{x:1.6976,y:.9348},'shore-w':{x:1.4737,y:.5389}
});
const SHORE_LABELS={'shore-a':'호숫가 첫 굽이','shore-b':'호숫가 안쪽 굽이','shore-n':'호수 북쪽 물가',
 'shore-ne':'호수 북동쪽 물가','shore-e':'호수 동쪽 물가','shore-se':'호수 남동쪽 물가',
 'shore-s':'호수 남쪽 물가','shore-sw':'호수 남서쪽 물가','shore-w':'호수 서쪽 물가'};
function candidates(s,p,preferred,bounds,maxDistance=Infinity){
 const type=plans[p.species].type;
 if(type==='shore'){
  if(!VisitSites.shoreWeather(s))return [];
  return Object.entries(SHORE).flatMap(([site,point])=>{
   const task=site==='shore-a'?'shoreFirst':site==='shore-b'?'shoreSecond':null;
   if(Space.distance(p,point)>maxDistance+(task ? .16 : 0))return [];
   if(!task)return [{site,point}];
   return VisitSites.options(s,{species:p.species,pet:p,journey:{}},task).map(o=>({site:o.id,point:o.point}));
  });
 }
 if(type==='shelter'||type==='crevice')return FirstLife.outdoorGoals(s,p,preferred,bounds);
 if(type==='shelf')return World.stoneShelves(s).flatMap(z=>
  offsets(z,[[-.09,.085],[.09,.085],[0,.12]]).map(q=>({site:z.id,point:q})));
 const plots=Objects.patchesOf(s,type).filter(z=>
  type==='moss'?dry(z)&&z.S>=.35*z.cap:type==='litter'?dry(z)&&z.O>=.5:type!=='spring'||p.species==='superbum'||z.water>=1);
 return plots.flatMap(z=>{
  const site=Objects.objectId(z);
  let points;
  if(type==='moss'||type==='shade'){
   const region=Objects.region(s,site,'rest');
   points=offsets(region,[[0,0],[-.03,0],[.03,0]]).filter(q=>Objects.fits(s,p,site,q,'rest'));
  }else if(type==='rock')points=offsets(z,[[-.12,.065],[.12,.065],[0,.095]]);
  else if(type==='litter')points=offsets(z,[[-.12,-.045],[.12,-.045],[0,.06]]);
  else if(p.species==='bosong')points=offsets(z,[[.10,.068],[-.10,.068],[0,.09]]);
  else points=offsets(z,[[.17,.065],[-.17,.065],[.19,.11]]);
  return points.map(q=>({site,point:q}));
 });
}
function siteUsable(s,p,site,q){
 if(!matches(p,site))return false;
 const type=plans[p.species].type,z=landmark(s,site);
 if(!z||!outdoors(s,q)||!Space.walkable(s,q,p.id)||!dry(Objects.groundAt(s,q)))return false;
 if(type==='shade')return dry(z)&&s.climate.L>=35&&Social.shadeFactor(s,q)>=.35&&Objects.fits(s,p,site,q,'rest');
 if(type==='rock')return s.climate.L*(1-Social.shadeFactor(s,q))>=30;
 if(type==='moss')return dry(z)&&z.S>=.35*z.cap&&Objects.fits(s,p,site,q,'rest');
 if(type==='litter')return dry(z)&&z.O>=.5;
 if(type==='shore')return VisitSites.shoreWeather(s)&&World.regionAt(s,q)==='lakeshore'&&
  World.waterD(q.x,q.y)>=World.LAKE.edge&&World.waterD(q.x,q.y)<=World.LAKE.edge+.085;
 if(type==='crevice')return dry(z);
 if(type==='shelter')return Weather.wind(s,{...p,...q})<35;
 if(type==='spring')return p.species==='superbum'?Social.shadeFactor(s,q)<.2&&Weather.wind(s,{...p,...q})<30:z.water>=1;
 return true;
}

function comfortable(s,p){
 const v=Vitals.targets(p);
 return p.active&&!p.mounted&&p.shelter?.phase==='outside'&&!p.shelterRequest&&!(p.guideTo?.until>=s.worldTick)&&
  !p.skill&&!p.skillHold&&!p.warmVisit&&!p.carriedLeaf&&!p.sleepHere&&!p.braceHere&&
  p.B>=v.water.start&&p.B<=Vitals.band(p).hi&&p.nutrition>=v.nutrition.start&&p.energy>=55&&
  p.burden<40&&p.damage<10&&!p.wetRecovery&&!p.leafRecovery&&
  !Object.values(p.objectNeeds??{}).some(Boolean)&&p.heatSince==null&&!(p.settleUntil>=s.worldTick)&&
  Env.dayTime(s)<Env.TIME_START.dusk&&!Vitals.isCold(s)&&!s.environment?.storm&&s.weather.wind<35&&
  Env.precipitation(s,'rain')<.15&&Env.precipitation(s,'snow')<.15;
}
function free(s,p){
 const life=p.firstLife;
 return !p.stroll&&!p.objectTask&&!(p.action==='groom'&&p.actionSeconds>0)&&
  (!life||life.phase==='complete'&&s.worldTick-life.finishedAt>=AFTER_FIRST_LIFE)&&comfortable(s,p);
}

function busyPoint(s,p,q){
 return s.individuals.some(other=>{
  if(other===p||!other.active||other.mounted)return false;
  const gap=.4*(Space.diameter(p)+Space.diameter(other));
  return Space.distance(other,q)<gap||other.objectTask&&Space.distance(other.objectTask,q)<gap;
 });
}
function goal(s,p,preferred,bounds,{maxDistance,maxTravel}){
 return candidates(s,p,preferred,bounds,maxDistance).sort((a,b)=>
  Number(b.site===preferred)-Number(a.site===preferred)||Space.distance(p,a.point)-Space.distance(p,b.point))
  .find(({site,point:q})=>{
   if(Space.distance(p,q)>maxDistance||!siteUsable(s,p,site,q)||busyPoint(s,p,q))return false;
   const route=Space.route(s,p,q,p.id,true,bounds);
   return route&&route.reduce((length,z,i)=>length+Space.distance(i?route[i-1]:p,z),0)<=maxTravel+1e-8;
  });
}
const outsideArt=(q,bounds)=>!bounds?.some(b=>q.x>b.left&&q.x<b.right&&q.y>b.top&&q.y<b.bottom);
const boundsFor=(s,p)=>p.species==='madi'?FirstLife.shelterBounds(s,p):undefined;

function info(s,p){
 const h=p?.hangout,v=h?.visit,motion=p?.motion;
 const active=motion?.hangout&&motion?.tick===s.worldTick;
 const site=h?.favorite??v?.site??(active?motion.hangout:undefined);
 if(!site)return null;
 const z=h.favorite&&landmark(s,h.favorite);
 const current=z&&point(z);
 const moving=active?motion.distance>0:undefined;
 return {name:h.favorite?name(s,h.favorite):null,point:current||null,available:!!current,moving,
  label:active?(moving?'익숙한 '+name(s,motion.hangout)+' 쪽으로 걸어가요.':plans[p.species].line):null};
}

// No new task or timer. Only an actual visit to the learned site can invite the player.
function invitation(s,p){
 const h=p?.hangout,v=h?.visit;
 if(!v||v.site!==h.favorite||v.lastTick!==s.worldTick||v.layout!==s.layoutRevision||
    p.motion?.tick!==s.worldTick||p.motion.hangout!==v.site||!free(s,p))return null;
 return v;
}

function stop(s,p){
 const h=p.hangout,v=h?.visit;
 if(!v)return;
 if(p.walkPlan?.tx===v.point.x&&p.walkPlan.ty===v.point.y)delete p.walkPlan;
 delete h.visit;
 if(p.nextObjectChoice<=s.worldTick+1)delete p.nextObjectChoice;
 h.nextAt=s.worldTick+RETRY;
}

function observe(s,p,h,v,event){
 const today=day(s);
 if(h.lastDay===today)return;
 h.lastDay=today;
 if(h.favorite)return;
 if(h.sample===v.site&&h.sampleDay<today){
  h.favorite=v.site;
  delete h.sample;delete h.sampleDay;delete h.watch;
  event?.(s,'favorite-place',p.name+' · '+name(s,h.favorite)+'에 단골 자리가 생겼어요.',
   {individual:p.id,viewPoint:point(p)});
 }else{
  h.sample=v.site;h.sampleDay=today;
 }
}

// Only the normal object planner can offer an optional detour, after it gives
// the existing leisure choices their chance. An active visit never owns a stroll.
function offer(s,p){
 const h=p.hangout;
 if(!plans[p.species]||h?.visit||s.worldTick<Env.DAY_SECONDS||h?.lastDay===day(s)||
    h?.nextAt>s.worldTick||!phased(p,s)||!free(s,p)||
    s.individuals.some(q=>q!==p&&q.active&&q.hangout?.visit?.lastTick>=s.worldTick-1))return false;
 const bounds=boundsFor(s,p);
 if(!outsideArt(p,bounds))return false;
 const memory=p.hangout??={};
 const first=p.firstLife?.site,preferred=memory.favorite??memory.sample??(matches(p,first)?first:undefined);
 const maxDistance=Space.gait({...p},s).speed*APPROACH_SECONDS;
 const target=goal(s,p,preferred,bounds,{maxDistance,maxTravel:maxDistance});
 if(!target){memory.nextAt=s.worldTick+RETRY;return false;}
 memory.visit={site:target.site,point:point(target.point),start:s.worldTick,lastTick:s.worldTick,layout:s.layoutRevision,seconds:0};
 delete memory.watch;
 p.nextObjectChoice=s.worldTick+2;
 return true;
}

function act(s,p,event){
 const h=p.hangout,v=h?.visit;
 if(!v)return null;
 const inTime=v.seconds>0||s.worldTick-v.start<APPROACH_SECONDS||Space.distance(p,v.point)<.001;
 if(!inTime||v.layout!==s.layoutRevision||s.worldTick-v.lastTick>1||!free(s,p)||
    !siteUsable(s,p,v.site,v.point)||busyPoint(s,p,v.point)){
  stop(s,p);return null;
 }
 const motion=Space.travel(s,p,v.point,0,boundsFor(s,p));
 if(!motion.arrived&&!motion.distance){stop(s,p);return null;}
 v.lastTick=s.worldTick;
 if(motion.arrived&&!motion.distance){
  motion.kind=plans[p.species].pose;
  if(++v.seconds>=PAUSE){
   observe(s,p,h,v,event);
   stop(s,p);
  }
 }
 p.nextObjectChoice=Math.max(p.nextObjectChoice??0,s.worldTick+2);
 return {...motion,hangout:v.site};
}

function nearbySite(s,p){
 const bounds=boundsFor(s,p);
 if(!outsideArt(p,bounds)||!outdoors(s,p))return null;
 if(plans[p.species].type==='shore'){
  const d=World.waterD(p.x,p.y);
  if(!VisitSites.shoreWeather(s)||World.regionAt(s,p)!=='lakeshore'||d>World.LAKE.edge+.18)return null;
  let nearest=null,range=.42;
  for(const [site,q] of Object.entries(SHORE)){
   const distance=Space.distance(p,q);
   if(distance<range){nearest=site;range=distance;}
  }
  return nearest;
 }
 return candidates(s,p,p.hangout?.sample,bounds,.12).find(({site,point:q})=>
  Space.distance(p,q)<=.10&&siteUsable(s,p,site,p))?.site;
}
function observedSite(s,p){
 const t=p.objectTask;
 if(t?.arrived&&['moss','rest','splash','litterPlay'].includes(t.kind)&&matches(p,t.object)&&siteUsable(s,p,t.object,p))return t.object;
 const walk=p.stroll;
 if(walk?.arrivedAt==null||walk.heat||walk.lake||walk.puddle||walk.perch||walk.board||walk.ice)return null;
 return nearbySite(s,p);
}

// A friend can learn while doing an ordinary activity. Observation never
// claims the walk plan or changes the normal task, pose, cadence or position.
function learn(s,p,event){
 const h=p.hangout,first=p.firstLife;
 if(!plans[p.species]||h?.favorite||h?.visit||h?.lastDay===day(s)||p.motion.distance||
    !comfortable(s,p))return;
 if(first?.phase==='complete'&&first.finishedAt===s.worldTick){
  const site=matches(p,first.site)&&outsideArt(p,boundsFor(s,p))&&siteUsable(s,p,first.site,p)
   ?first.site:nearbySite(s,p);
  if(site)observe(s,p,p.hangout??={},{site},event);
  return;
 }
 if(first?.phase==='pending'||s.worldTick<Env.DAY_SECONDS)return;
 const site=observedSite(s,p);
 if(!site)return;
 const memory=p.hangout??={},last=memory.watch;
 const seconds=last?.site===site&&last.at===s.worldTick-1&&last.layout===s.layoutRevision?last.seconds+1:1;
 if(seconds>=PAUSE){
  delete memory.watch;
  observe(s,p,memory,{site},event);
 }else memory.watch={site,at:s.worldTick,seconds,layout:s.layoutRevision};
}
function preview(s,p){
 if(!plans[p.species])return false;
 const clock=Env.DAY_SECONDS;
 const checkpoint=Math.floor(Math.max(s.worldTick,clock)/clock)*clock+155;
 s.worldTick=checkpoint<s.worldTick?checkpoint+clock:checkpoint;
 const bounds=boundsFor(s,p);
 const target=goal(s,p,undefined,bounds,{maxDistance:2.1,maxTravel:Infinity});
 if(!target)return false;
 // The sandbox opens a few steps from the landmark. Take that starting point
 // from the actual walking route, including the same art avoidance as gameplay.
 const route=[point(p),...Space.route(s,p,target.point,p.id,true,bounds)];
 let left=.20;
 for(let i=route.length-1;i>0;i--){
  const from=route[i-1],to=route[i],length=Space.distance(from,to);
  if(length>=left){
   const q={x:to.x+(from.x-to.x)*left/length,y:to.y+(from.y-to.y)*left/length};
   if(outsideArt(q,bounds)&&Space.placement(s,p.id,q,false).ok)Object.assign(p,q);
   break;
  }
  left-=length;
 }
 delete p.firstLife;
 p.hangout={favorite:target.site};
 return offer(s,p);
}

// Only redirect an ordinary walk at departure. Neither partner waits or
// reserves a place. If a direct line is blocked, keep the original walk.
function beside(s,p,center){
 if(!center||Space.distance(p,center)>Objects.STROLL.reach+.18||!World.areaContains(s,center))return;
 const side=Math.sign(p.x-center.x)||1;
 for(const [dx,dy] of [[.15*side,0],[-.15*side,0],[0,.10],[0,-.10]]){
  const q={x:center.x+dx,y:center.y+dy},d=Space.distance(p,q);
  if(d<.15||d>Objects.STROLL.reach||World.inWater(s,q)||World.inStream(s,q)||Space.onRock(s,q)||
     !World.areaContains(s,q)||!outdoors(s,q)||!dry(Objects.groundAt(s,q))||
     s.individuals.some(f=>f!==p&&f.active&&f.stroll&&Space.distance(f.stroll,q)<.12))continue;
  if(Space.canStepDirectly(s,p,q))return q;
 }
}
// A completed two-stage walk from the existing friendship system also
// teaches a place. Keep just its latest stop and a saturated repetition count.
function rememberCompany(s,a,b,stop){
 const pair=s.objects.friendships?.[Objects.pairKey(a,b)];
 if(!pair)return;
 const last=pair.sharedWalk;
 pair.sharedWalk={...point(stop),tick:s.worldTick,count:last&&s.worldTick-last.tick<3*Env.DAY_SECONDS?2:1};
}
function accompany(s,held,busy,rng,traits){
 if(!s.objects.friendships||!s.individuals.some(p=>p.stroll?.since===s.worldTick&&p.stroll.ordinaryDistance===0))return;
 const ready=p=>p.id!==held&&!busy.has(p.id)&&p.action==='wander'&&!p.objectTask&&
  p.stroll?.ordinaryDistance!==undefined&&p.stroll.arrivedAt==null&&!p.stroll.board&&
  !p.stroll.walkMate&&!p.stroll.learnedFrom&&!p.hangout?.visit&&p.firstLife?.phase!=='pending'&&comfortable(s,p);
 for(const p of s.individuals){
  const t=p.stroll;
  if(t?.since!==s.worldTick||t.ordinaryDistance!==0||!ready(p))continue;
  const walks=p.recentWalks??[],social=traits.persona(p).e;
  const shared=q=>{
   const pair=s.objects.friendships[Objects.pairKey(p,q)];
   const last=pair?.sharedWalk;
   const recent=last&&s.worldTick-last.tick<3*Env.DAY_SECONDS?last:null;
   const samples=walks.filter(r=>r.walkMate===q.id);
   return {friend:q,count:(recent?.count??0)+samples.length,stop:samples.at(-1)?.stop??recent};
  };
  const close=q=>q!==p&&q.active&&!q.mounted&&Objects.affinityTotal(s,p,q)>=Objects.AFFINITY.familiar;
  const near=s.individuals.filter(q=>close(q)&&ready(q)&&Space.distance(p,q)<.78&&Space.distance(q,q.stroll)>.14)
   .sort((a,b)=>Objects.affinityTotal(s,p,b)-Objects.affinityTotal(s,p,a));
  const companion=near[0];
  if(companion){
   const {count}=shared(companion);
   if(rng(s,'behavior')<Math.min(.9,.52+.14*social+.12*count)){
    const stop=beside(s,p,companion.stroll);
    if(stop){
     Object.assign(t,stop,{walkMate:companion.id});
     companion.stroll.walkMate=p.id;
     delete p.walkPlan;
     continue;
    }
   }
  }
  // Follow a moved landmark, never a stored one. No extra reward or XP.
  if(walks.at(-1)?.learnedFrom)continue;
  const lesson=s.individuals.filter(close).map(shared).filter(m=>m.count>=2||
   m.count===1&&Objects.affinityTotal(s,p,m.friend)>=Objects.AFFINITY.close).sort((a,b)=>b.count-a.count)[0];
  if(!lesson||rng(s,'behavior')>=Math.min(.50,.18+.10*lesson.count))continue;
  const {friend}=lesson,favorite=friend.hangout?.favorite;
  const stop=beside(s,p,favorite?landmark(s,favorite):lesson.stop);
  if(stop){
   Object.assign(t,stop,{learnedFrom:friend.id});
   delete p.walkPlan;
  }
 }
}
function observeCompany(s,walkers,event){
 for(const a of walkers){
  const t=a.stroll;
  if(!t?.walkMate||a.id>t.walkMate)continue;
  const b=walkers.find(q=>q.id===t.walkMate&&q.stroll?.walkMate===a.id);
  if(!b||Space.distance(a,b)>.34)continue;
  a.motion.walkMate=b.id;b.motion.walkMate=a.id;
  if(t.together===2)continue;
  t.together=b.stroll.together=(t.together??0)+1;
  if(t.together===2)event(s,'trail',a.name+' · '+b.name+' 둘이 나란히 산책했어요.',
   {individual:a.id,companion:b.id,viewPoint:{x:(a.x+b.x)/2,y:(a.y+b.y)/2}});
 }
}

function validate(s){
 const tick=v=>Number.isSafeInteger(v)&&v>=0;
 const elapsed=v=>tick(v)&&v<=s.worldTick;
 const recordedDay=v=>tick(v)&&v<=day(s);
 // Saved visits can reach the whole owned map, even when an area is hidden.
 const travel=World.travel(s);
 for(const p of s.individuals){
  const h=p.hangout;
  if(h===undefined)continue;
  const v=h?.visit,w=h?.watch;
  if(!h||typeof h!=='object'||Array.isArray(h)||!plans[p.species]||
   h.favorite!==undefined&&!matches(p,h.favorite)||h.sample!==undefined&&(!matches(p,h.sample)||!recordedDay(h.sampleDay))||
   h.sample===undefined&&h.sampleDay!==undefined||h.lastDay!==undefined&&!recordedDay(h.lastDay)||
   h.nextAt!==undefined&&!tick(h.nextAt)||w!==undefined&&(!w||!matches(p,w.site)||!elapsed(w.at)||
    !tick(w.layout)||!tick(w.seconds)||w.seconds<1||w.seconds>=PAUSE)||v!==undefined&&(!v||!matches(p,v.site)||!World.inside(s,v.point,travel)||
    !elapsed(v.start)||!elapsed(v.lastTick)||v.lastTick<v.start||!tick(v.layout)||!tick(v.seconds)||v.seconds>=PAUSE))
   throw Error('단골 자리 기록을 확인해 주세요.');
 }
}
return {offer,act,learn,info,invitation,preview,stop,validate,accompany,observeCompany,rememberCompany};
});
