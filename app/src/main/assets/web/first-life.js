(function(root,factory){
 const api=factory();
 if(typeof module==='object')module.exports=api;
 else root.ForestFirstLife=api;
})(globalThis,function(){
'use strict';
const dep=name=>typeof module==='object'?require('./'+name+'.js'):globalThis[{
 spatial:'ForestSpace',objects:'ForestObjects',world:'ForestWorld',environment:'ForestEnvironment',
 shelter:'ForestShelter',vitals:'ForestVitals',litter:'ForestLitter', 'visit-sites':'ForestVisitSites'
}[name]];
const STUDY={
 ridley:{activity:'look-around',task:'restSafe',kind:'sniff',time:3,walk:'새 자리를 천천히 둘러보러 가요.',label:'새 자리를 두리번거려요.'},
 bonbon:{activity:'moss-rest',task:'moss',kind:'rest',time:4,walk:'쉬기 좋은 이끼 가장자리로 가요.',label:'이끼 가장자리에 기대 잠깐 쉬어요.'},
 neolbi:{activity:'shade-rest',task:'shade',kind:'rest',time:5,walk:'큰 잎을 접고 쉴 그늘로 가요.',label:'잎 그늘 아래에서 큰 잎을 접고 쉬어요.'},
 bosong:{activity:'spring-look',task:'water',kind:'sniff',time:3,walk:'샘터 곁 마른 발판으로 가요.',label:'샘터에 가만히 고개를 기울여요.'},
 jureong:{activity:'leaf-inspection',kind:'sniff',time:4,walk:'낙엽이 모이는 자리로 가요.',label:'낙엽이 모이는 자리를 살펴봐요.'},
 duri:{activity:'shelter-rest',task:'restCalm',kind:'rest',time:4,walk:'쉼터 앞의 조용한 자리로 가요.',label:'쉼터 앞에서 곱슬잎을 내려놓고 쉬어요.'},
 superbum:{activity:'sky-look',task:'sky',kind:'collect',time:4,walk:'하늘이 보이는 자리로 가요.',label:'둥지잎을 들어 하늘을 올려다봐요.'},
 maria:{activity:'shore-look',task:'shoreSecond',kind:'rest',time:4,walk:'물결이 보이는 마른 물가로 가요.',label:'마른 물가에 멈춰 물결을 바라봐요.'},
 dico:{activity:'frond-inspection',task:'repairSpot',kind:'inspect-frond',time:4,walk:'잎을 살펴보기 좋은 바위틈으로 가요.',label:'바위틈 곁에서 자기 잎 가장자리를 살펴봐요.'},
 madi:{activity:'shelter-peek',task:'restCalm',kind:'peek',time:4,walk:'쉼터 앞의 빈터로 걸어가요.',label:'쉼터 앞에서 둥지잎 아래로 눈을 빼꼼 내밀어요.'}
};
const copy=p=>({x:p.x,y:p.y});
const isPoint=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y);
const delay=8;
function attach(s,p,visit){
 const study=STUDY[p.species];
 if(!study||p.firstLife)return;
 const journey=visit.journey,sites=journey.sites??{},site=sites[study.task]??(p.species==='neolbi'?journey.visitedShade:undefined);
 const anchor=p.species==='jureong'?journey.firstLeaf?.point:
  p.species==='maria'&&journey.index>0?copy(p):undefined;
 p.firstLife={phase:'pending',at:s.worldTick,seconds:0,
  ...(site?{site}:{}),...(isPoint(anchor)?{anchor:copy(anchor)}:{}),
  ...(Object.keys(sites).length?{sites:{...sites}}:{})};
}
function info(s,id){
 const p=typeof id==='string'?s.individuals.find(q=>q.id===id):id;
 const f=p?.firstLife,study=p&&STUDY[p.species];
 if(!f||!study)return null;
 const point=f.goal??f.anchor,moving=p.motion?.firstLife?!!p.motion.distance:undefined;
 return {activity:study.activity,label:moving?study.walk:study.label,phase:f.phase,
  ...(point?{point:copy(point)}:{}),...(moving!==undefined?{moving}:{})};
}
function otherOuting(stroll){
 return stroll&&(stroll.lake||stroll.puddle||stroll.heat||stroll.view||stroll.cool||stroll.ice||
  stroll.south||stroll.perch||stroll.board||stroll.shelf);
}
function available(s,p){
 const V=dep('vitals'),E=dep('environment'),O=dep('objects'),band=V.band(p);
 if(!p.active||p.mounted||p.B<band.lo||p.B>band.hi||p.energy<50||p.nutrition<V.band(p,'n').lo||
    p.burden>=40||p.damage>=10||p.wetRecovery||p.leafRecovery||V.sleepTime(s,p)||V.isCold(s)||
    s.environment?.storm||s.weather.wind>=45||E.precipitation(s,'rain')+E.precipitation(s,'snow')>=.25)return false;
 if(p.skill||p.skillHold||p.shelterRequest||p.shelter?.facilityId||p.shelter?.phase!=='outside'||p.warmVisit||
    p.sleepHere||p.braceHere||p.carriedLeaf||otherOuting(p.stroll)||(p.guideTo?.until>=s.worldTick)||p.settleUntil>=s.worldTick)return false;
 return !p.objectTask||p.objectTask.free||p.objectTask.reason==='welcomeShade'||O.at(s,p)&&p.objectTask.complete;
}
function dicoGoals(s,p,preferred){
 const O=dep('objects'),Space=dep('spatial'),Sh=dep('shelter');
 // At the welcome crevice, keep the approach to its opposite front corner.
 const sites=s.firstDay?.trail?.discovery&&preferred==='moss'?O.patchesOf(s,'moss'):O.patchesOf(s,'crevice');
 return sites.sort((a,b)=>Number(O.objectId(b)===preferred)-Number(O.objectId(a)===preferred)||
  Space.distance(p,a)-Space.distance(p,b)).flatMap(z=>{
  const side=p.x>=z.x?-1:1;
  return [side,-side,0].flatMap(dir=>[.035,.052].map(dy=>({
   site:O.objectId(z),point:{x:z.x+dir*.055,y:z.y+dy}
  })));
 }).filter(({point})=>!Sh.cover(s,point));
}
const shelterBounds=(s,p)=>s.shelters.facilities.map(f=>dep('shelter').outdoorBounds(f,p));
const clearShelters=(q,bounds)=>!bounds.some(b=>q.x>b.left&&q.x<b.right&&q.y>b.top&&q.y<b.bottom);
const shelterStudy=p=>p.species==='madi'||p.species==='duri';
function shelterGoals(s,p,preferred,bounds){
 const Sh=dep('shelter'),Space=dep('spatial');
 return s.shelters.facilities.slice().sort((a,b)=>Number(b.id===preferred)-Number(a.id===preferred)||
  Space.distance(p,Sh.entry(a))-Space.distance(p,Sh.entry(b))).flatMap(f=>{
  const door=Sh.entry(f),front=Math.max(door.y,bounds[s.shelters.facilities.indexOf(f)].bottom);
  const side=p.x<door.x?-1:1;
  return [[side*.082,.04],[-side*.082,.04],[0,.079],[side*.15,.065],[-side*.15,.065]]
   .map(([dx,dy])=>({site:f.id,point:{x:door.x+dx,y:front+dy}}));
 });
}
function arrivalPlacement(s,p){
 if(!shelterStudy(p))return undefined;
 const bounds=shelterBounds(s,p);
 return {preferred:shelterGoals(s,p,p.firstLife.site,bounds).map(({point})=>point),accept:q=>clearShelters(q,bounds)};
}
function outdoorGoals(s,p,preferred,bounds){
 return p.species==='dico'?dicoGoals(s,p,preferred):shelterGoals(s,p,preferred,bounds);
}
function goalCandidates(s,p,bounds){
 if(p.species==='dico'||shelterStudy(p))return outdoorGoals(s,p,p.firstLife.site,bounds);
 const Space=dep('spatial'),O=dep('objects'),W=dep('world'),f=p.firstLife,cfg=STUDY[p.species];
 if(p.species==='jureong'){
  const L=dep('litter'),near=f.anchor??p,loose=L.leaves(s),piles=L.piles(s);
  const beds=O.patchesOf(s,'litter').filter(z=>z.W<1);
  const existing=[...loose,...piles,...beds].sort((a,b)=>Space.distance(a,near)-Space.distance(b,near));
  return existing.slice(0,5).flatMap(q=>[
   ...(Space.distance(q,p)<.09?[{point:copy(p)}]:[]),
   {point:{x:q.x,y:q.y+.045}},{point:{x:q.x+.05,y:q.y}},{point:{x:q.x-.05,y:q.y}}
  ]);
 }
 if(p.species==='maria'){
  if(!dep('visit-sites').shoreWeather(s))return [];
  const point=f.anchor,keep=point&&W.regionAt(s,point)==='lakeshore'&&W.waterD(point.x,point.y)>=W.LAKE.edge&&
   W.waterD(point.x,point.y)<=W.LAKE.edge+.085;
  if(keep)return [{point},...dep('visit-sites').options(s,{species:p.species,pet:p,journey:{}},cfg.task)];
 }
 if(p.species==='neolbi'&&p.objectTask?.reason==='welcomeShade')return [{point:copy(p.objectTask),site:p.objectTask.object}];
 const sites=dep('visit-sites').options(s,{species:p.species,pet:p,journey:{sites:f.sites}},cfg.task);
 sites.sort((a,b)=>Number(b.site===f.site)-Number(a.site===f.site));
 if(p.species==='ridley'&&!f.site&&!dep('shelter').cover(s,p))sites.unshift({point:copy(p)});
 return sites;
}
function clearGoal(p){
 const f=p.firstLife;
 if(f.goal)delete p.walkPlan;
 delete f.goal;delete f.goalSite;
 f.seconds=0;
}
function act(s,p,event){
 const f=p.firstLife,study=STUDY[p.species];
 if(!f||f.phase!=='pending'||!study)return null;
 const dico=p.species==='dico',nearShelter=shelterStudy(p);
 if(s.worldTick<=f.at+(dico||nearShelter?0:1))return null;
 const O=dep('objects'),Space=dep('spatial'),W=dep('world'),Sites=dep('visit-sites'),Sh=dep('shelter');
 if(!available(s,p)||p.species==='maria'&&!Sites.shoreWeather(s)){
  if(f.goal)clearGoal(p);
  return null;
 }
 if(f.layout!==s.layoutRevision){clearGoal(p);delete f.retryAt;f.layout=s.layoutRevision;}
 // Older pending saves may still be aiming for the outer visitor socket.
 if(dico&&f.goal){
  const crevice=O.patch(s,f.goalSite);
  if(!crevice||f.goal.y>crevice.y+.053)clearGoal(p);
 }
 const bounds=nearShelter?shelterBounds(s,p):undefined;
 if(nearShelter&&f.goal&&(!Sh.facility(s,f.goalSite)||!clearShelters(f.goal,bounds)))clearGoal(p);
 if(!f.goal){
  if(f.retryAt>s.worldTick)return null;
  const live=point=>Space.walkable(s,point,p.id)&&!W.inWater(s,point)&&
   s.individuals.every(q=>q===p||!q.active||q.mounted||Space.distance(q,point)>.4*(Space.diameter(p)+Space.diameter(q)));
  const candidate=goalCandidates(s,p,bounds).find(({point})=>live(point)&&Space.route(s,p,point,p.id,true,bounds));
  if(!candidate){f.retryAt=s.worldTick+delay;return null;}
  f.goal=copy(candidate.point);f.goalSite=candidate.site;
 }
 if(!Space.walkable(s,f.goal,p.id)||W.inWater(s,f.goal)){
  clearGoal(p);f.retryAt=s.worldTick+delay;return null;
 }
 const motion=Space.travel(s,p,f.goal,delay,bounds);
 if(!motion.distance&&!motion.arrived){
  clearGoal(p);f.retryAt=s.worldTick+delay;return null;
 }
 if(p.stroll)delete p.stroll;
 if(p.objectTask)O.release(s,p,'complete');
 if(!f.announced){
  f.announced=true;
  event?.(s,'first-life-start',p.name+' · '+(motion.distance?study.walk:study.label),{individual:p.id,activity:study.activity,viewPoint:copy(p)});
 }
 if(motion.arrived&&!motion.distance&&++f.seconds>=study.time){
  const point=copy(f.goal),site=f.goalSite;
  if(p.species==='neolbi'){delete p.welcomeShade;delete p.welcomeShadeRetry;}
  clearGoal(p);
  p.firstLife={phase:'complete',at:f.at,finishedAt:s.worldTick,seconds:0,anchor:point,...(site?{site}:{})};
  event?.(s,'first-life-complete',p.name+' · '+study.label,{individual:p.id,activity:study.activity,viewPoint:point});
 }
 p.nextObjectChoice=Math.max(p.nextObjectChoice??0,s.worldTick+2);
 return {...motion,kind:motion.arrived&&!motion.distance?study.kind:motion.kind,firstLife:study.activity};
}
function validate(s){
 const tick=v=>Number.isSafeInteger(v)&&v>=0;
 const site=v=>typeof v==='string'&&v.length>0&&v.length<=80;
 for(const p of s.individuals){
  const f=p.firstLife;
  if(f===undefined)continue;
  if(!f||!STUDY[p.species]||!['pending','complete'].includes(f.phase)||!tick(f.at)||f.at>s.worldTick||
     !tick(f.seconds)||f.seconds>=STUDY[p.species].time||
     f.phase==='complete'&&(!tick(f.finishedAt)||f.finishedAt<f.at||f.finishedAt>s.worldTick)||
     f.site!==undefined&&!site(f.site)||f.goalSite!==undefined&&!site(f.goalSite)||
     f.anchor!==undefined&&!isPoint(f.anchor)||f.goal!==undefined&&!isPoint(f.goal)||
     f.retryAt!==undefined&&!tick(f.retryAt)||f.layout!==undefined&&!tick(f.layout)||
     f.announced!==undefined&&f.announced!==true||f.sites!==undefined&&(!f.sites||typeof f.sites!=='object'||
      Array.isArray(f.sites)||Object.values(f.sites).some(v=>!site(v))))
   throw Error('첫 일상 기록을 확인해 주세요.');
 }
}
return {attach,arrivalPlacement,outdoorGoals,shelterBounds,info,act,validate};
});
