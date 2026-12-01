(function(root,factory){
 const api=typeof module==='object'
  ?factory(require('./spatial'),require('./world'),require('./environment'),require('./objects'),require('./shelter'),require('./social'),require('./weather-care'),require('./vitals'),require('./visit-sites'),require('./first-life'))
  :factory(root.ForestSpace,root.ForestWorld,root.ForestEnvironment,root.ForestObjects,root.ForestShelter,root.ForestSocial,root.ForestWeatherCare,root.ForestVitals,root.ForestVisitSites,root.ForestFirstLife);
 if(typeof module==='object')module.exports=api;else root.ForestHangouts=api;
})(globalThis,function(Space,World,Env,Objects,Shelter,Social,Weather,Vitals,VisitSites,FirstLife){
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
const PAUSE=4, RETRY=65, AFTER_FIRST_LIFE=100, MAX_TRIP=45;
const day=s=>Math.floor(s.worldTick/Env.DAY_SECONDS);
const point=q=>({x:q.x,y:q.y});
const phased=(p,s)=>[...p.id].reduce((n,c)=>(n*31+c.charCodeAt(0))%113,0)+35<=Env.dayTime(s);
const landmarkId=/^(?:(?:rock|moss|shade|spring|litter|crevice)(?:-[23])?|shelter-\d+|stone-shelf(?:-[23])?|shore-[ab])$/;
const savedId=id=>typeof id==='string'&&landmarkId.test(id);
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
 if(id==='shore-a')return '호숫가 첫 굽이';
 if(id==='shore-b')return '호숫가 안쪽 굽이';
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
 if(id==='shore-a'||id==='shore-b')return World.lakeOpen(s)&&SHORE[id];
 if(id.startsWith('stone-shelf'))return World.stoneShelf(s,id);
 if(id.startsWith('shelter-'))return Shelter.facility(s,id);
 return Objects.patch(s,id);
}

// These are the same two lake bends used by the welcome walk.
const SHORE=VisitSites.shoreBends;
function candidates(s,p,preferred,bounds){
 const type=plans[p.species].type;
 if(type==='shore')return ['shoreFirst','shoreSecond'].flatMap(task=>
  VisitSites.options(s,{species:p.species,pet:p,journey:{}},task).map(o=>({site:o.id,point:o.point})));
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

function specialOuting(t){
 return t&&(t.lake||t.puddle||t.heat||t.view||t.cool||t.ice||t.south||t.perch||t.board||t.shelf);
}
function available(s,p){
 const v=Vitals.targets(p),life=p.firstLife;
 return p.active&&!p.mounted&&p.shelter?.phase==='outside'&&!p.shelterRequest&&!(p.guideTo?.until>=s.worldTick)&&
  !p.skill&&!p.skillHold&&!p.warmVisit&&!p.carriedLeaf&&!p.sleepHere&&!p.braceHere&&
  p.B>=v.water.start&&p.B<=Vitals.band(p).hi&&p.nutrition>=v.nutrition.start&&p.energy>=55&&
  p.burden<40&&p.damage<10&&!p.wetRecovery&&!p.leafRecovery&&
  !Object.values(p.objectNeeds??{}).some(Boolean)&&(!p.objectTask||p.objectTask.free)&&
  !specialOuting(p.stroll)&&p.stroll?.arrivedAt==null&&p.heatSince==null&&!(p.action==='groom'&&p.actionSeconds>0)&&!(p.settleUntil>=s.worldTick)&&
  (!life||life.phase==='complete'&&s.worldTick-life.finishedAt>=AFTER_FIRST_LIFE)&&
  Env.dayTime(s)<Env.TIME_START.dusk&&!Vitals.isCold(s)&&!s.environment?.storm&&s.weather.wind<35&&
  Env.precipitation(s,'rain')<.15&&Env.precipitation(s,'snow')<.15;
}

function busyPoint(s,p,q){
 return s.individuals.some(other=>{
  if(other===p||!other.active||other.mounted)return false;
  const gap=.4*(Space.diameter(p)+Space.diameter(other));
  return Space.distance(other,q)<gap||other.objectTask&&Space.distance(other.objectTask,q)<gap;
 });
}
function goal(s,p,preferred,bounds){
 return candidates(s,p,preferred,bounds).sort((a,b)=>
  Number(b.site===preferred)-Number(a.site===preferred)||Space.distance(p,a.point)-Space.distance(p,b.point))
  .find(({site,point:q})=>siteUsable(s,p,site,q)&&!busyPoint(s,p,q)&&
   Space.distance(p,q)<2.1&&Space.route(s,p,q,p.id,true,bounds));
}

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
  delete h.sample;delete h.sampleDay;
  event?.(s,'favorite-place',p.name+' · '+name(s,h.favorite)+'에 단골 자리가 생겼어요.',
   {individual:p.id,viewPoint:point(p)});
 }else{
  h.sample=v.site;h.sampleDay=today;
 }
}

function act(s,p,event){
 const plan=plans[p.species];
 if(!plan)return null;
 let h=p.hangout,v=h?.visit;
 if(v&&(v.layout!==s.layoutRevision||s.worldTick-v.lastTick>1||s.worldTick-v.start>MAX_TRIP)){
  stop(s,p);return null;
 }
 if(!available(s,p)){
  if(v)stop(s,p);
  return null;
 }
 if(!v&&(s.worldTick<Env.DAY_SECONDS||h?.lastDay===day(s)||h?.nextAt>s.worldTick||
    !phased(p,s)||s.individuals.some(q=>q!==p&&q.active&&q.hangout?.visit?.lastTick>=s.worldTick-1)))return null;
 const bounds=plan.type==='shelter'?FirstLife.shelterBounds(s,p):undefined;
 if(!v){
  // A routine stroll may leave Madi behind a painted support. Let her finish
  // leaving it before starting a new outdoor scene.
  if(bounds?.some(b=>p.x>b.left&&p.x<b.right&&p.y>b.top&&p.y<b.bottom))return null;
  h=p.hangout??={};
  const first=p.firstLife?.site,preferred=h.favorite??h.sample??(matches(p,first)?first:undefined);
  const target=goal(s,p,preferred,bounds);
  if(!target){h.nextAt=s.worldTick+RETRY;return null;}
  v=h.visit={site:target.site,point:point(target.point),start:s.worldTick,lastTick:s.worldTick,layout:s.layoutRevision,seconds:0};
 }
 if(!siteUsable(s,p,v.site,v.point)||busyPoint(s,p,v.point)){stop(s,p);return null;}
 if(p.objectTask)Objects.release(s,p,'complete');
 delete p.stroll;
 const motion=Space.travel(s,p,v.point,0,bounds);
 if(!motion.arrived&&!motion.distance){stop(s,p);return null;}
 v.lastTick=s.worldTick;
 if(motion.arrived&&!motion.distance){
  motion.kind=plan.pose;
  if(++v.seconds>=PAUSE){
   observe(s,p,h,v,event);
   stop(s,p);
  }
 }
 p.nextObjectChoice=Math.max(p.nextObjectChoice??0,s.worldTick+2);
 return {...motion,hangout:v.site};
}

function preview(s,p){
 if(!plans[p.species])return false;
 const clock=Env.DAY_SECONDS;
 const checkpoint=Math.floor(Math.max(s.worldTick,clock)/clock)*clock+155;
 s.worldTick=checkpoint<s.worldTick?checkpoint+clock:checkpoint;
 const bounds=p.species==='madi'?FirstLife.shelterBounds(s,p):undefined;
 const target=goal(s,p,undefined,bounds);
 if(!target)return false;
 // The sandbox opens a few steps from the landmark. Take that starting point
 // from the actual walking route, including the same art avoidance as gameplay.
 const route=[point(p),...Space.route(s,p,target.point,p.id,true,bounds)];
 let left=.20;
 for(let i=route.length-1;i>0;i--){
  const from=route[i-1],to=route[i],length=Space.distance(from,to);
  if(length>=left){
   const q={x:to.x+(from.x-to.x)*left/length,y:to.y+(from.y-to.y)*left/length};
   if(Space.placement(s,p.id,q,false).ok)Object.assign(p,q);
   break;
  }
  left-=length;
 }
 delete p.firstLife;
 p.nextObjectChoice=s.worldTick+3;
 p.hangout={favorite:target.site};
 return true;
}

function validate(s){
 const tick=v=>Number.isSafeInteger(v)&&v>=0;
 const elapsed=v=>tick(v)&&v<=s.worldTick;
 const recordedDay=v=>tick(v)&&v<=day(s);
 for(const p of s.individuals){
  const h=p.hangout;
  if(h===undefined)continue;
  const v=h?.visit;
  if(!h||typeof h!=='object'||Array.isArray(h)||!plans[p.species]||
   h.favorite!==undefined&&!matches(p,h.favorite)||h.sample!==undefined&&(!matches(p,h.sample)||!recordedDay(h.sampleDay))||
   h.sample===undefined&&h.sampleDay!==undefined||h.lastDay!==undefined&&!recordedDay(h.lastDay)||
   h.nextAt!==undefined&&!tick(h.nextAt)||v!==undefined&&(!v||!matches(p,v.site)||!World.inside(s,v.point)||
    !elapsed(v.start)||!elapsed(v.lastTick)||v.lastTick<v.start||!tick(v.layout)||!tick(v.seconds)||v.seconds>=PAUSE))
   throw Error('단골 자리 기록을 확인해 주세요.');
 }
}
return {act,info,preview,stop,validate};
});
