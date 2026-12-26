(function(root,factory){const api=factory();if(typeof module==='object')module.exports=api;else root.ForestRecruitment=api;})(globalThis,function(){
'use strict';
const World=typeof module==='object'?require('./world.js'):globalThis.ForestWorld;
const Heredity=typeof module==='object'?require('./heredity.js'):globalThis.ForestHeredity;
const Editions=typeof module==='object'?require('./editions.js'):globalThis.ForestEditions;
const Traits=typeof module==='object'?require('./traits.js'):globalThis.ForestTraits;
// '으로/로'는 ㄹ받침 뒤에서도 '로'다(대숲으로, 달로).
const josa=(w,a,b)=>{const c=String(w).charCodeAt(String(w).length-1)-0xac00,tail=c>=0&&c<11172?c%28:0;return w+(tail&&!(tail===8&&a==='으로')?a:b);};
const ids=['ridley','bonbon','neolbi','bosong','jureong','duri','superbum','maria','dico','madi'],names=['리들리','엘리시','엘레판','베이치','코로나','윌링키','슈퍼범','마리아','디코','마디'];
const needs={madi:'걸어갈 수 있는 쉼터 곁의 고요한 자리',dico:'걸어서 갈 수 있는 바위틈',maria:'열린 호수와 걸어갈 수 있는 물가',ridley:'쉼터와 주울 낙엽 1개',bonbon:'촉촉하고 물이 고이지 않는 이끼와 바위 틈',neolbi:'가까이 이어진 밝은 자리와 넓은 그늘',bosong:'건조하고 고요한 자리, 마실 물',jureong:'주울 낙엽과 마른 정리 자리',duri:'통로가 열린 조용한 쉼터',superbum:'물이 3할 넘게 찬 샘터와 그곳으로 가는 길'};
const goals={madi:'인사를 건네고 조용히 20초 기다리기',dico:'인사를 나누고 조용히 20초 쉬기',maria:'물가에서 인사를 건네고 잠깐 기다리기',ridley:'편안하게 120초 머물고 인사하기',bonbon:'잎틈을 살핀 뒤 편안하게 120초 머물기',neolbi:'햇빛과 그늘을 살핀 뒤 20초 쉬기',bosong:'마실 물을 찾아보기',jureong:'낙엽 한 장을 주워 옮기기',duri:'쉼터 앞을 살피고 조용히 쉬기',superbum:'샘터를 살피고 하늘을 올려다본 뒤 20초 쉬기'};
const retired=[];
const UNATTENDED_SECONDS=90;
const ELEPHAN_LIGHT=50;
const ELLISII_RADIUS=.32, WAIT_SECONDS=60, STARTER_WAIT_SECONDS=20, STARTER_SETTLEMENT_SUNLIGHT=7;
const STARTER_SETS=Object.freeze({bonbon:Object.freeze(['moss','crevice']),dico:Object.freeze(['crevice'])});
const starterVisit=s=>s.firstDay?.starter;
const ownOrVisiting=(s,id)=>s.recruitment.records[id]||s.recruitment.visitor?.species===id||
 s.individuals.some(p=>p.species===id);
const VISIT_MILESTONES={
 madi:{field:'shelterRested',cause:'shelterRestUnseen',message:'첫 손님이 정착한 뒤 친구가 쉼터에서 쉬면 마디를 기다릴 수 있어요.'},
 dico:{field:'leafDamageSeen',cause:'leafDamageUnseen',message:'잎이 찢어진 친구의 상태를 확인하면 디코를 기다릴 수 있어요.'}
};
const ELLISII_FOG_HINT='안개가 끼면 엘리시가 찾아와요.';
const hasFog=s=>s.weather.kind==='fog'&&s.weather.intensity>0;
function ellisiiNeedsFog(s){
 if(ownOrVisiting(s,'bonbon'))return false;
 const first=starterVisit(s);
 return first?first.complete:s.recruitment.serial>0||s.individuals.some(p=>p.active&&p.species!=='ridley');
}
function visitMilestone(s,id){
 const first=starterVisit(s),milestone=Object.hasOwn(VISIT_MILESTONES,id)&&VISIT_MILESTONES[id];
 if(!first?.complete||!milestone||first.species===id||ownOrVisiting(s,id))return null;
 return {...milestone,met:first[milestone.field]===true};
}
function firstShelterRest(s,event){
 const first=starterVisit(s);
 if(!first?.complete||first.shelterRested||ownOrVisiting(s,'madi'))return false;
 first.shelterRested=true;
 event?.(s,'visit-milestone','친구가 쉼터에서 쉬었어요. 이제 마디를 기다릴 수 있어요.');
 return true;
}
function canObserveLeaf(s,p){
 const first=starterVisit(s);
 if(!first||first.species==='dico'||first.leafDamageSeen||!p?.active||ownOrVisiting(s,'dico'))return false;
 const leaves=typeof module==='object'?require('./leaf-state.js'):globalThis.ForestLeafState;
 return !!(leaves.flags(p)&leaves.TORN);
}
function observeLeaf(s,id,event){
 const p=s.individuals.find(p=>p.id===id);
 if(!canObserveLeaf(s,p))return false;
 const first=starterVisit(s);
 first.leafDamageSeen=true;
 event?.(s,'visit-milestone',first.complete?'친구의 잎 손상을 발견했어요. 이제 디코를 기다릴 수 있어요.':
  '친구의 잎 손상을 발견해서 기억해 뒀어요.',{individual:p.id});
 return true;
}
const southLeaf=(s,p)=>!World.guidedRegions(s)||World.regionAt(s,p)==='south';
function arrivalLabel(s,species){
 if(species==='maria'&&shore(s))return '호숫가';
 if(World.guidedRegions(s)){
  if(species==='jureong')return '남쪽 숲';
  if(species==='superbum')return '시냇가 입구';
 }
 return '숲 입구';
}
function visitEntrance(s,species){
 if(World.guidedRegions(s)&&World.southOpen(s)&&['jureong','superbum'].includes(species))
  return species==='superbum'?World.CREEK_TRAIL:World.SOUTH_TRAIL;
 return World.entrance(s);
}
const pendingStarter=s=>{const visit=starterVisit(s);return visit&&!visit.complete?visit:null;};
const starterGift=(s,id)=>STARTER_SETS[pendingStarter(s)?.species]?.includes(id)===true;
const chooseStarterBeforePlacing=(s,id)=>pendingStarter(s)?.species===null&&STARTER_SETS.bonbon.includes(id);
const Space=()=>typeof module==='object'?require('./spatial.js'):globalThis.ForestSpace;
const Litter=()=>typeof module==='object'?require('./litter.js'):globalThis.ForestLitter;
const Social=()=>typeof module==='object'?require('./social.js'):globalThis.ForestSocial;
const Sites=()=>typeof module==='object'?require('./visit-sites.js'):globalThis.ForestVisitSites;
const VISIT_TASKS={
 ridley:[['rest',12]],bonbon:[['moss',3],['leafNook',3],['rest',12]],
 neolbi:[['sun',3],['shade',12]],bosong:[['water',5]],
 jureong:[['pick',2],['carry',2]],superbum:[['spring',4],['sky',10]],
 maria:[['shore',4],['rest',12]],dico:[['leafNook',12]],madi:[['shelter',12]],duri:[['shelter',12]]
};
const ACTIVITIES={
 ridley:[['entry',2],['restSafe',4]],bonbon:[['moss',3],['leafNook',3],['rest',12]],
 neolbi:[['sun',3],['shade',12]],bosong:[['dry',3],['water',5]],
 jureong:[['pick',2],['carry',2],['secondPick',2],['secondCarry',2]],superbum:[['spring',4],['sky',10]],
 maria:[['shoreFirst',4],['shoreSecond',8]],dico:[['leafNook',4],['repairSpot',8]],
 madi:[['shelter',4],['restCalm',8]],duri:[['shelter',4],['restCalm',8]]
};
const VISIT_SOURCES=['natural','selected','direct'];
const CORONA_INSPECTION=[...ACTIVITIES.jureong.slice(0,2),['inspectLeaf',4]];
const ACTIVITY_TITLES={entry:'숲 입구',restSafe:'쉬어 갈 자리',moss:'이끼 자리',leafNook:'바위틈',rest:'잠깐 쉬는 자리',
 sun:'볕 드는 자리',shade:'잎 그늘',dry:'마른 자리',water:'물이 있는 자리',pick:'주울 낙엽',carry:'낙엽 놓을 자리',
 secondPick:'한 장 더',secondCarry:'낙엽 모으는 자리',spring:'샘터',sky:'하늘이 보이는 자리',shoreFirst:'서쪽 갈대 물가',
 shoreSecond:'호숫가 굽이',repairSpot:'바위틈 앞의 마른 자리',shelter:'쉼터 앞',restCalm:'바람이 덜 닿는 자리',inspectLeaf:'지난번 낙엽을 놓은 자리'};
const ACTIVITY_TEXT={entry:'숲 입구를 살펴봐요.',restSafe:'가까운 쉼터 곁으로 가요.',dry:'발밑의 마른 자리를 살펴봐요.',
 secondPick:'아직 남아 있는 다른 낙엽을 찾고 있어요.',secondCarry:'주운 낙엽을 마른 자리에 나란히 놓아요.',
 shoreFirst:'갈대 사이에 비친 물결을 바라봐요.',shoreSecond:'물가의 다음 굽이까지 천천히 걸어가요.',
 repairSpot:'바위틈에서 나와 바깥의 조용한 자리를 살펴봐요.',restCalm:'쉼터 곁에서 바람이 덜 닿는 자리를 찾아요.',
 inspectLeaf:'낙엽을 놓았던 마른 자리에서 잠시 둘러봐요.'};
const visitTasks=v=>v.journey?.inspectLeaf?CORONA_INSPECTION:
 ((v.journey?.activityVersion===1?ACTIVITIES:VISIT_TASKS)[v.species]??VISIT_TASKS.ridley);
const VISIT_STATUS={moss:'이끼 자리를 살펴봐요.',leafNook:'바위틈을 살펴봐요.',rest:'마음에 든 자리에서 잠시 쉬어요.',
 sun:'햇살이 드는 곳을 살펴봐요.',shade:'넓은 그늘에서 쉬어요.',water:'마실 물을 살펴봐요.',
 pick:'옮길 낙엽을 살펴봐요.',carry:'낙엽을 마른 자리에 옮겨요.',spring:'샘터를 살펴봐요.',
 sky:'둥지잎을 펼쳐 하늘을 봐요.',shore:'호숫가를 살펴봐요.',shelter:'쉼터 곁에서 조용히 쉬어요.'};
const goal=(_s,species)=>({
 ridley:'입구 곁에서 잠시 쉬기',bonbon:'이끼와 바위틈을 살핀 뒤 쉬기',neolbi:'햇빛과 그늘을 살펴보기',
 bosong:'마른 자리에서 물이 있는 자리로 가기',jureong:'낙엽을 마른 자리로 옮기기',superbum:World.guidedRegions(_s)?'시냇물을 살피고 하늘 올려다보기':'샘터를 살피고 하늘 올려다보기',
 maria:'서쪽 갈대와 다른 물가 굽이 살피기',dico:'바위틈과 앞의 조용한 자리 살피기',madi:'쉼터 앞에서 바람이 덜 닿는 자리로 가기'
})[species]??goals[species];
const GUEST_REST=1200;
function init(s){s.recruitment??={version:1,serial:0,target:null,visitor:null,progress:{},settled:[],pending:[]};for(const id of ids)s.recruitment.progress[id]??={valid:0,failures:0,comfortable:0,actions:{},rest:0};s.rng.recruitment??=(s.rng.neighbor^0x51f15e5d)>>>0||1;
 const r=s.recruitment,owned=s.individuals.some(p=>p.species==='bonbon');let swap=false;
 r.records??={};
 r.returnSpecies??=null;
 r.waiting??=null;
 const oldDuri=r.visitor?.species==='duri'&&(!r.visitor.pet?.id||r.visitor.pet.species!=='duri');
 if(oldDuri||r.visitor&&retired.includes(r.visitor.species)){
  r.visitor=null;swap=true;
  if(oldDuri&&r.target==='duri')r.target=null;
 }
 if(r.pending.some(x=>retired.includes(x))){r.pending=r.pending.filter(x=>!retired.includes(x));swap=true;}
 if(retired.includes(r.target))r.target=null;
 if(swap&&!owned&&!r.pending.includes('bonbon'))r.pending.unshift('bonbon');
 return s;}
const routeCache=new Map();
function route(s,Space,a,b){const key=JSON.stringify([s.layoutRevision,s.world?.regions,World.iceState(s).stage,World.streamClosed(s),s.patches.map(p=>[p.x,p.y]),s.shelters.facilities,s.spring.x,s.spring.y,Space.obstacles(s).map(o=>[o.id,o.x,o.y,o.rx,o.ry]),a,b]);if(routeCache.has(key))return routeCache.get(key);const result=Space.route(s,a,b);if(routeCache.size>128)routeCache.clear();routeCache.set(key,result);return result;}
const Objects=()=>typeof module==='object'?require('./objects.js'):globalThis.ForestObjects;
const rawLeaves=s=>(typeof module==='object'?require('./litter.js'):globalThis.ForestLitter).floor(s,true);
const elephanSunlight=s=>s.climate.L>=ELEPHAN_LIGHT;
function elephanHabitat(s,Space,Social,preferredSun,shadeId){
 if(!elephanSunlight(s))return null;
 const start=World.entrance(s);
 const shades=Objects().patchesOf(s,'shade').filter(shade=>!shadeId||shade.id===shadeId);
 const spots=s.patches.slice().sort((a,b)=>(b.id===preferredSun)-(a.id===preferredSun));
 for(const sun of spots){
  const point=Space.socket(s,sun.id);
  if(!point||Objects().kindOf(sun.id)==='shade')continue;
  const sunShade=Social.shadeFactor(s,point);
  if(s.climate.L*(1-sunShade)<ELEPHAN_LIGHT)continue;
  for(const shade of shades){
   if(Space.distance(sun,shade)>6*.066667)continue;
   const cover=Space.socket(s,shade.id);
   if(!cover)continue;
   const coverShade=Social.shadeFactor(s,cover);
   if(coverShade<.35-1e-8||coverShade-sunShade<.15)continue;
   if(route(s,Space,point,cover)&&route(s,Space,start,point))return {sun,shade};
  }
 }
 return null;
}
function conditions(s,id,Space,Social){
 const O=Objects(),start=World.entrance(s),shelter=Space.socket(s,'shelter');
 const patch=key=>O.patch(s,key);
 const socket=q=>q&&Space.socket(s,O.objectId(q));
 const accessible=q=>q&&route(s,Space,start,socket(q));
 const safe=s.weather.wind<60&&!s.environment?.storm,base=safe&&shelter&&route(s,Space,start,shelter);
 const gate=(ok,cause,point)=>({ok:!!ok,cause,point});
 const dry=s.patches.find(isDrySpot),litter=patch('litter');
 let gates=[],checks=[],point,arrival;
 switch(id){
  case 'ridley':
   gates=[gate(rawLeaves(s)>=1,'leavesMissing',litter),gate(accessible(litter),'litterRoute',litter)];
   point=litter;
   break;
  case 'bonbon': {
   const moss=patch('moss'),crevice=patch('crevice');
   point=moss??crevice;
   if(!moss||!crevice){
    gates=[gate(moss,'mossMissing',crevice),gate(crevice,'creviceMissing',moss)];
    break;
   }
   const E=typeof module==='object'?require('./environment.js'):globalThis.ForestEnvironment;
   const moisture=100*moss.S/moss.cap,roundedMoss=Math.round(moisture);
   const roundedWater=Number(crevice.W.toFixed(1)),heavy=E.precipitation(s,'rain')>=.6;
   const mossPath=accessible(moss),crevicePath=accessible(crevice);
   gates=[gate(moisture>=40,'mossDry',moss),gate(!heavy,'heavyRain'),
    gate(crevice.W<5,'creviceFlooded',crevice),gate(Space.distance(moss,crevice)<ELLISII_RADIUS,'tooFar',moss),
    gate(mossPath&&crevicePath,'habitatRoute',mossPath?crevice:moss)];
   checks=[
    {label:'이끼 촉촉함 '+(moisture<40&&roundedMoss>=40?'40% 미만':roundedMoss+'%'),need:'40% 이상',ok:gates[0].ok},
    {label:heavy?'지금 큰비가 와요':'큰비 없음',need:'큰비가 그친 뒤',ok:gates[1].ok},
    {label:'바위틈 고인 물 '+(crevice.W<5&&roundedWater>=5?'5 미만':roundedWater),need:'5 미만',ok:gates[2].ok},
    {label:'이끼와 바위틈 사이',need:'가깝게',ok:gates[3].ok},
    {label:'입구에서 가는 길',need:'열림',ok:gates[4].ok}
   ];
   break;
  }
  case 'neolbi': {
   const lit=elephanSunlight(s),shade=O.patchesOf(s,'shade')[0];
   const pair=lit&&shade&&elephanHabitat(s,Space,Social);
   gates=[gate(lit,'lightLow'),gate(shade,'shadeMissing'),gate(pair,'lightShadeRoute',shade)];
   point=pair?.shade;
   break;
  }
  case 'bosong': {
   const site=Sites(),dryPatch=s.patches.find(site.beychiDry),spring=stockedSprings(s)[0];
   const visitor=prospectiveVisitor(s,id);
   arrival=dryPatch&&spring?arrivalSpot(s,visitor,Space):null;
   const place=arrival&&site.options(s,visitor,'dry',{Space,Social,Objects:O,World,from:arrival,firstOnly:true})[0];
   gates=[gate(dryPatch,'dryMissing'),gate(spring,'waterMissing',s.spring)];
   if(dryPatch&&spring)gates.push(arrival?gate(place,'drySpringRoute',dryPatch):gate(false,'arrival',start));
   point=place&&patch(place.waterSite);
   break;
  }
  case 'jureong': {
   if(World.guidedRegions(s)&&!World.southOpen(s)){gates=[gate(false,'southClosed')];break;}
   const sources=leafSources(s);
   const pair=coronaHabitat(s,Space,visitEntrance(s,id),sources);
   gates=[gate(sources.length>0,'leavesMissing',litter),gate(pair,'leafDelivery',dry??litter)];
   point=pair?.drop;
   break;
  }
  case 'superbum': {
   if(World.guidedRegions(s)){
    const open=World.streamPreviewOpen(s);
    const from=visitEntrance(s,id);
    const visitor={species:id,pet:{id:'creek-visitor',species:id,active:false,...from},journey:{activityVersion:1}};
    const lookout=open&&siteOptions(s,visitor,'spring',from,Space,Social)[0];
    gates=[gate(open,'creekClosed')];
    if(open)gates.push(gate(lookout,'creekLookout',from));
    point=lookout?.point;
    break;
   }
   const spring=s.spring,cap=spring.capacity||100,pct=Math.round(100*spring.water/cap);
   gates=[gate(pct>=30,'springAmount',spring),gate(accessible(spring),'springRoute',spring)];
   checks=[{label:'샘터 물 '+pct+'%',need:'30% 이상',ok:gates[0].ok},
    {label:'입구에서 샘터로 가는 길',need:'열림',ok:gates[1].ok}];
   point=spring;
   break;
  }
  case 'maria': {
   const opened=World.lakeOpen(s),ice=opened&&!World.liquidLake(s);
   const bank=opened&&shore(s);
   gates=[gate(opened,'lakeClosed')];
   if(opened)gates.push(gate(!ice,'lakeFrozen',bank),gate(bank&&route(s,Space,start,bank),'shoreRoute',bank));
   point=bank;
   break;
  }
  case 'dico': {
   const crevices=O.patchesOf(s,'crevice');
   const crevice=crevices.find(accessible);
   gates=[gate(crevices.length>0,'creviceMissing'),gate(crevice,'creviceRoute',crevices[0])];
   point=crevice;
   break;
  }
  case 'madi':
   gates=[gate(s.weather.wind<35,'quietWind',shelter)];
   point=shelter;
   break;
  case 'duri':
   gates=[gate(s.weather.wind<35,'willinckiiWind',shelter)];
   point=shelter;
   break;
  default:
   gates=[gate(false,'habitat')];
 }
 if(id==='bonbon'&&ellisiiNeedsFog(s)){
  const fog=gate(hasFog(s),'ellisiiFog');
  gates.push(fog);
  if(checks.length)checks.push({label:'날씨',need:'안개',ok:fog.ok});
 }
 const milestone=visitMilestone(s,id);
 if(milestone)gates.unshift(gate(milestone.met,milestone.cause,id==='madi'?shelter:undefined));
 const habitatFailure=gates.find(g=>!g.ok);
 const blocked=!safe?gate(false,'weather'):!base?gate(false,'entrance',shelter):habitatFailure;
 const need=id==='superbum'&&World.guidedRegions(s)?'걸어서 닿을 수 있는 물가와 하늘이 트인 자리':
  id==='jureong'&&World.guidedRegions(s)?'남쪽 숲에서 옮길 낙엽과 마른 자리':needs[id];
 return {ok:!blocked,safe,habitat:!habitatFailure,checks,gates,arrival,milestone,text:need,cause:blocked?.cause??null,
  point:blocked?blocked.point:point,
  reason:blocked?.cause==='southClosed'?'남쪽 숲을 발견하면 코로나를 만날 수 있어요.':
   blocked?.cause==='creekClosed'?'시냇가를 발견하면 슈퍼범을 만날 수 있어요.':
   milestone&&blocked?.cause===milestone.cause?milestone.message:
   blocked?.cause==='ellisiiFog'?ELLISII_FOG_HINT:
   blocked?.cause==='willinckiiWind'?'바람이 잦아들면 윌링키가 쉼터 앞을 둘러볼 수 있어요.':
   blocked?.cause==='arrival'?'손님이 잠시 머물 빈자리를 비워주세요.':
   blocked?.cause==='creekLookout'?'시냇물 곁에 하늘이 트이고 걸어갈 수 있는 자리를 비워주세요.':!safe?'날씨가 잔잔해지면 찾아와요.':!base?'쉼터로 이어지는 길을 비워주세요.':
   habitatFailure?josa(need,'을','를')+' 마련해 주세요.':'환경이 준비됐어요.'};
}
function makePet(s,species,id,personality){return {id,species,name:names[ids.indexOf(species)],B:50,Q:0,V:0,snowWater:0,energy:75,mood:75,nutrition:50,vit:2,damage:0,burden:0,wetSeconds:0,x:.5,y:.65,xp:0,growthSeconds:0,mounted:false,active:false,action:'wander',actionSeconds:0,target:null,drinkCycle:false,first:{},personality:species==='madi'?{version:1,a:-1,c:0,e:-1}:species==='maria'&&id.startsWith('visit-')?{version:1,a:-1,c:1,e:-1}:species==='dico'&&id.startsWith('visit-')?{version:1,a:0,c:1,e:-1}:personality(id),sources:{rain:0,other:0,unknown:0},visualStage:0,shelter:{phase:'outside',since:s.worldTick},gustExposure:0,braceSeconds:0,windCalmSeconds:0,wet85Seconds:0,wetFilm:0,wetRecovery:false,leafRecovery:false};}
const SPORE_SECONDS=90;
const generation=p=>p.generation??1;
// Progress saved by an earlier build already represents a formed pouch.
const hasSporeSac=p=>!!p.sporeSac||p.sporeSeconds>0;
const ripeningSpore=p=>hasSporeSac(p)&&p.sporeSeconds!==SPORE_SECONDS;
/* 1.3.155: 포자낭은 3단계(레벨 9, XP 115)부터 맺혔다. 돌보지 않고 둔 친구가 거기 닿기까지 58게임일,
   실제 시간으로 19.5시간이 걸린다. 레벨 상한이 10이니 세대 순환이 사실상 게임의 끝에 붙어 있었고,
   핏줄·성격 유전·적응·가계도가 거의 아무에게도 열리지 않았다. 2단계(레벨 6, XP 40)부터 맺히게 했다.
   같은 측정에서 17.3게임일, 5.8시간이다. 어린 모습(0·1단계)은 그대로 제외한다. */
const SPORE_STAGE=2;
const canReceiveSporeSac=p=>p.visualStage>=SPORE_STAGE&&!p.mounted&&!hasSporeSac(p)&&!p.sporeStored;
function sporeStatus(p){
 if(p.sporeStored)return '채집한 포자 1개';
 if(p.sporeSeconds===SPORE_SECONDS)return '포자가 여물었어요';
 if(!hasSporeSac(p))return '친밀도가 가득 차면 포자낭이 맺혀요';
 if(!p.sporeSeconds)return '포자낭이 맺혔어요';
 return '포자 성장 '+(p.sporeSeconds||0)+' / '+SPORE_SECONDS+'초';
}
function growSpore(p,photo){
 if(p.visualStage<SPORE_STAGE||!p.stroll?.perch||p.stroll.perch!==p.perchTree||p.stroll.arrivedAt==null||
    !ripeningSpore(p)||photo.xp<=0)return false;
 p.sporeSeconds=(p.sporeSeconds||0)+1;
 return p.sporeSeconds===SPORE_SECONDS;
}
/* 1.3.158: 포자낭이 맺혀도 사람이 나무 카드에서 착생을 지정하고, 여문 포자를 채집하고,
   심기를 눌러야 2세가 나왔다. 돌보지 않고 100게임일을 돌린 두 판에서 2세가 0명이었다 —
   한 판은 21게임일에 포자낭이 맺히고도 80일을 그대로 있었다. 세 단계 모두 고를 것이 없는
   클릭이라 엔진이 맡는다. 사람이 정하는 것은 나무를 심을지와, 자란 2세를 정원에 들일지다. */
function sporeStep(s,Trees,personality,event,ctx={}){
 const world={...ctx,Trees};
 for(const p of s.individuals){
  if(!p.active||p.mounted)continue;
  // 다 여문 포자는 그 자리에서 떨어져 어린 친구가 된다.
  if(p.sporeSeconds===SPORE_SECONDS&&!p.sporeStored)collectSpore(s,p.id);
  // 친구 기록이 가득 차면 포자는 그대로 보관한다(기존 규칙).
  if(p.sporeStored&&s.individuals.length<50)germinate(s,p.id,personality,event,world);
 }
 sproutStep(s,world,event);
 if(ctx.Obj)independenceStep(s,ctx.Obj,event);
 /* 1.3.162: 포자가 여문 뒤에도 그 친구가 나무 자리를 쥐고 있어, 다른 친구가 포자낭을 맺어도
    영영 못 올라갔다 — 자리를 지우는 길이 사람이 나무 카드를 누를 때뿐이었다. 친구 여섯·나무
    한 그루로 30게임일을 돌린 세 판에서 착생해 본 친구가 한두 명뿐이었다. 기다리는 친구가
    있으면 포자를 다 쓴 친구가 자리를 내준다. 아무도 기다리지 않으면 그대로 둔다. */
 const waiting=s.individuals.filter(p=>p.active&&!p.mounted&&hasSporeSac(p)&&!p.perchTree);
 if(waiting.length)for(const p of s.individuals){
  if(!p.perchTree||hasSporeSac(p)||p.sporeStored||p.stroll?.perch)continue;
  if(waiting.some(q=>Trees.canAssign(q,p.perchTree)))Trees.assignPerch(s,p.perchTree,null);
 }
 // 포자낭이 맺힌 친구는 자기에게 맞는 빈 나무 가운데 가장 가까운 곳으로 간다.
 for(const p of s.individuals){
  if(!p.active||p.mounted||p.sporeStored||!hasSporeSac(p)||p.perchTree)continue;
  const taken=new Set(s.individuals.map(q=>q.perchTree).filter(Boolean));
  let best=null,near=Infinity;
  for(const t of Trees.active(s)){
   if(taken.has(t.id)||Trees.stage(t)!==2||!Trees.canAssign(p,t.id))continue;
   const d=Math.hypot(t.x-p.x,t.y-p.y);
   if(d<near){near=d;best=t;}
  }
  if(best)Trees.assignPerch(s,best.id,p.id);
 }
}
function collectSpore(s,id){
 const p=s.individuals.find(p=>p.id===id);
 if(!p||p.sporeStored||p.sporeSeconds!==SPORE_SECONDS)throw Error('여문 포자가 필요해요.');
 // 잎색은 친밀도를 쌓은 상대에게서도 오고, 새싹은 포자가 여문 나무 밑동에 돋는다. 포자가 보관되는
 // 동안 나무 자리를 내주거나 포자낭 기록이 지워져도 알 수 있게 떨어지는 순간에 적어 둔다.
 const origin={...(p.sporeSac?{mate:p.sporeSac}:{}),...(p.perchTree?{tree:p.perchTree}:{})};
 delete p.sporeSeconds;delete p.sporeSac;p.sporeStored=true;
 if(Object.keys(origin).length)p.sporeOrigin=origin;
}
/* SRS v2.40 HD-04: 2세는 대기 목록 대신 포자가 여문 나무 밑동의 새싹으로 월드에 나온다. 새싹은
   정원 밖 친구와 같은 '쉬는' 기록이라 물·먹이·쉼 자리를 쓰지 않고 누구의 행동 후보에도 들지 않는다.
   두 게임일(초안)이 지나면 스스로 걸어 나와 식구가 된다. 설정 '새 식구를 내가 직접 맞이하기'를
   켜면 예전처럼 대기 목록으로 들어온다. */
const SPROUT_TICKS=2400,SPROUT_RETRY=20,INDEPENDENT_RECHECK=1200;
const isSprout=p=>!!p?.sprout&&!p.active;
const AREA_IDS=['forest','lakeshore','south','creek','meadow','lower'];
function germinate(s,id,personality,event,ctx={}){
 const parent=s.individuals.find(p=>p.id===id);
 if(!parent?.sporeStored)throw Error('먼저 포자를 채집해 주세요.');
 if(s.individuals.length>=50)throw Error('친구 기록이 50명으로 가득해요. 포자는 그대로 보관해요.');
 let n=1;
 const family=Editions.all(s),used=new Set(family.map(p=>p.id));
 while(used.has('spore-'+n))n++;
 const child=makePet(s,parent.species,'spore-'+n,personality);
 child.parentId=parent.id;child.generation=generation(parent)+1;
 // 1.3.142: 성격은 부모에게서 온다. 어느 포자를 심느냐가 그래서 선택이 된다.
 child.personality=personality(child.id,parent.personality);
 const origin=parent.sporeOrigin??{};
 const tree=ctx.Trees?.active(s).find(t=>t.id===(origin.tree??parent.perchTree));
 const mate=family.find(p=>p.id===origin.mate&&p.id!==parent.id);
 const site=tree??parent,area=ctx.Obj?.lifeArea(s,site)||undefined,kind=tree?ctx.Trees.kind(tree.id):undefined;
 // HD-06·08~11: 취향은 부모에게서 한 걸음, 몸통은 부모의 기질, 잎색은 부모와 상대에게서 하나씩.
 const salt=typeof s.deviceId==='string'?s.deviceId:'';
 const taste=Traits.inheritTaste(salt?child.id+'\u0002'+salt:child.id,child.species,parent.taste);
 if(taste)child.taste=taste;
 const born=Heredity.inherit(child.id,parent,mate,{area,tree:kind,salt,
  adapt:parent.homeArea&&parent.homeArea===area?parent.lineageAdapt??0:0});
 child.coat=Heredity.express(born.coat,child.id,salt,born.touched);
 const sky=Editions.exposure(s,tree,tree&&World.regionAt(s,tree)==='north');
 const newly=Editions.birth(s,child,parent,mate,kind,sky,tree);
 const discovery=newly.length?' '+newly.map(key=>Editions.catalog[key][0]).join(' · ')+' 빛깔을 발견했어요.':'';
 const bornAt={...(area?{area}:{}),...(kind?{tree:kind}:{}),...(mate?{mate:mate.id}:{})};
 if(Object.keys(bornAt).length)child.bornAt=bornAt;
 delete parent.sporeStored;delete parent.sporeOrigin;s.individuals.push(child);
 if(s.settings?.adoptByHand){
  event(s,'welcome',parent.name+'의 포자에서 '+child.generation+'세 친구가 자라났어요.'+discovery,{individual:child.id,arrivalWater:child.B});
  return child;
 }
 child.x=site.x;child.y=site.y;
 child.sprout={at:s.worldTick,...(tree?{tree:tree.id}:{})};
 event(s,'sprout',parent.name+'의 포자가 '+(tree?ctx.Trees.data(tree).name+' 밑동에서':'떨어진 자리에서')+' 싹을 틔웠어요.'+discovery,
  {individual:child.id,arrivalWater:child.B,viewPoint:{x:site.x,y:site.y},...(born.speckle?{speckle:true}:{})});   // 몸 물은 이 틱에 숲에 들어온다
 return child;
}
// 새싹이 자라는 자리. 나무가 옮겨지면 새싹도 밑동을 따라간다.
function sproutSite(s,Trees,p){
 const tree=p.sprout?.tree&&Trees?.active(s).find(t=>t.id===p.sprout.tree);
 return tree?{x:tree.x,y:tree.y,tree}:{x:p.x,y:p.y};
}
const sproutsAt=(s,tree)=>s.individuals.filter(p=>isSprout(p)&&p.sprout.tree===tree);
const sproutLeft=(s,p)=>Math.max(0,SPROUT_TICKS-(s.worldTick-p.sprout.at));
function sproutStep(s,ctx,event){
 for(const p of s.individuals){
  if(!isSprout(p))continue;
  const age=s.worldTick-p.sprout.at;
  if(age<SPROUT_TICKS||(age-SPROUT_TICKS)%SPROUT_RETRY||!ctx.Social)continue;
  const site=sproutSite(s,ctx.Trees,p),record=p.sprout;
  p.x=site.x;p.y=site.y;delete p.sprout;
  // 밑동 둘레에서 설 자리를 찾는다. 자리가 없으면 새싹으로 남아 잠시 뒤 다시 찾는다.
  const preferred=[[-.06,.05],[.06,.05],[0,.08],[-.11,.03],[.11,.03],[-.09,.10],[.09,.10]].map(([x,y])=>({x:site.x+x,y:site.y+y}));
  try{ctx.Social.roster(s,p.id,true,{preferred});}
  catch(e){p.sprout=record;p.x=site.x;p.y=site.y;continue;}
  event(s,'welcome',josa(p.name,'이','가')+' 새싹에서 걸어 나와 식구가 되었어요.',{individual:p.id,sprouted:true});
 }
}
/* HD-07 독립: 숲에서 태어난 아이가 다 자라면(2단계) 판단한다. 사는 땅이 붐비고, 열린 땅 가운데 살 수
   있고 취향에 더 맞고 자리가 있는 곳이 있으면 그곳을 집으로 삼는다. 분가는 평생 한 번뿐이다. 남기로 한
   아이는 하루 뒤에 다시 본다 — 그사이 다른 땅에 쉼터와 먹이가 놓이면 그때 떠날 수 있다. */
function independenceStep(s,Obj,event){
 for(const p of s.individuals){
  if(!p.active||p.mounted||!p.bornAt?.area||p.visualStage<SPORE_STAGE)continue;
  if(p.independent&&(p.independent.to||s.worldTick-p.independent.at<INDEPENDENT_RECHECK))continue;
  if(s.worldTick%SPROUT_RETRY)continue;
  const to=Obj.independence(s,p);
  if(to===undefined)return;       // 밤·궂은 날은 모두에게 같다
  // 한 틱에 한 아이만 본다. 길을 재는 일이라, 같은 날 자란 아이들을 한꺼번에 보면 그 틱이 길어진다.
  p.independent={at:s.worldTick,...(to?{to}:{})};
  if(to)event(s,'independent',josa(p.name,'이','가')+' '+josa(Obj.LIFE_AREAS[to].label,'으로','로')+' 분가했어요.',{individual:p.id,area:to});
  return;
 }
}
function validateLineage(s){
 Editions.validate(s);
 const family=Editions.all(s),byId=new Map(family.map(p=>[p.id,p]));
 if(byId.size!==family.length)throw Error('친구 번호가 겹쳐요.');
 const h=s.heredity;
 if(h!==undefined&&(!h||typeof h!=='object'||Array.isArray(h)||!Number.isSafeInteger(h.variMiss)||h.variMiss<0||h.variMiss>9999||
    Object.keys(h).some(k=>k!=='variMiss')))throw Error('숲의 핏줄 기록을 확인해 주세요.');
 for(const p of family){
  if(p.sporeSac!==undefined&&(p.sporeSac===p.id||!byId.has(p.sporeSac)||p.sporeStored))throw Error('포자낭 기록을 확인해 주세요.');
  if(p.sporeSeconds!==undefined&&(!Number.isInteger(p.sporeSeconds)||p.sporeSeconds<0||p.sporeSeconds>SPORE_SECONDS)||
     p.sporeStored!==undefined&&(p.sporeStored!==true||p.sporeSeconds!==undefined))throw Error('포자 성장 기록을 확인해 주세요.');
  const origin=p.sporeOrigin;
  if(origin!==undefined&&(!origin||typeof origin!=='object'||Array.isArray(origin)||!p.sporeStored||
     origin.mate!==undefined&&(origin.mate===p.id||!byId.has(origin.mate))||origin.tree!==undefined&&typeof origin.tree!=='string'||
     Object.keys(origin).some(k=>!['mate','tree'].includes(k))))throw Error('포자 성장 기록을 확인해 주세요.');
  if(p.coat!==undefined&&!Heredity.valid(p.coat)||p.taste!==undefined&&!Traits.validTaste(p.species,p.taste))throw Error('친구의 모색·취향 기록을 확인해 주세요.');
  const born=p.bornAt,sprout=p.sprout,own=p.independent;
  if(born!==undefined&&(!born||typeof born!=='object'||Array.isArray(born)||born.area!==undefined&&!AREA_IDS.includes(born.area)||
      born.tree!==undefined&&!Object.hasOwn(Heredity.TIPS,born.tree)||born.mate!==undefined&&typeof born.mate!=='string'||
      Object.keys(born).some(k=>!['area','tree','mate'].includes(k)))||
     sprout!==undefined&&(!sprout||typeof sprout!=='object'||Array.isArray(sprout)||p.active||p.parentId===undefined||
      !Number.isSafeInteger(sprout.at)||sprout.at<0||sprout.at>s.worldTick||sprout.tree!==undefined&&typeof sprout.tree!=='string'||
      Object.keys(sprout).some(k=>!['at','tree'].includes(k)))||
     own!==undefined&&(!own||typeof own!=='object'||Array.isArray(own)||!Number.isSafeInteger(own.at)||own.at<0||own.at>s.worldTick||
      own.to!==undefined&&!AREA_IDS.includes(own.to)||own.arrived!==undefined&&(own.arrived!==true||!own.to)||Object.keys(own).some(k=>!['at','to','arrived'].includes(k))))
   throw Error('친구가 태어난 자리의 기록을 확인해 주세요.');
  if(p.parentId===undefined&&p.generation===undefined)continue;
  const parent=byId.get(p.parentId);
  if(!parent||parent.species!==p.species||!Number.isSafeInteger(p.generation)||p.generation!==generation(parent)+1||p.generation<2||p.generation>family.length)throw Error('친구의 세대 기록을 확인해 주세요.');
 }
}
function remembered(s){
 return Object.values(s.recruitment?.records||{}).sort((a,b)=>b.deferredAt-a.deferredAt||a.species.localeCompare(b.species));
}
function requestReturn(s,species){
 const r=s.recruitment,v=ids.includes(species)&&r.records[species];
 if(!v||s.individuals.some(p=>p.species===species))throw Error('다시 만날 수 있는 친구를 찾지 못했어요.');
 r.returnSpecies=species;
 return v;
}
function returnStatus(s,v,space=Space(),social=Social()){
 if(v.journey.phase==='intro'){
  const c=conditions(s,v.species,space,social);
  if(!c.ok)return {ok:false,reason:c.reason};
 }
 if(s.weather.wind>=60||s.environment?.storm)return {ok:false,reason:'날씨가 잔잔해지면 다시 만나요.'};
 if(v.species==='bonbon'&&!hasFog(s))return {ok:false,reason:'안개가 끼면 엘리시가 다시 찾아와요.'};
 if(v.species==='maria'&&!World.liquidLake(s))return {ok:false,reason:'열린 호숫가에서 다시 만나요.'};
 const point=returnPoint(s,v,space);
 if(!point)return {ok:false,reason:'손님이 잠시 머물 빈자리를 비워주세요.'};
 if(v.journey.activityVersion&&v.species==='maria'&&
    (v.journey.phase==='intro'||v.journey.index===0)&&!siteOptions(s,v,'shoreFirst',point,space,social).length)
  return {ok:false,reason:'갈대 물가에 걸어서 닿을 수 있는 자리를 살펴봐요.'};
 if(v.journey.shortFinished&&v.species==='maria'&&v.journey.phase==='explore'&&
    !siteOptions(s,v,'shoreSecond',point,space,social).length)
  return {ok:false,reason:'호숫가 굽이에 걸어서 닿을 수 있는 자리를 살펴봐요.'};
 return {ok:true,point,reason:'숲에서 다시 만날 수 있어요.'};
}
function canWait(s,species){
 const r=s.recruitment,starter=pendingStarter(s);
 if(starter&&(!Object.hasOwn(STARTER_SETS,species)||starter.species&&starter.species!==species))return false;
 return ids.includes(species)&&!retired.includes(species)&&!r.records[species]&&
  r.visitor?.species!==species&&!s.individuals.some(p=>p.species===species);
}
function startWaiting(s,species){
 if(!canWait(s,species))throw Error('새로 기다릴 수 있는 친구를 골라주세요.');
 const milestone=visitMilestone(s,species);
 if(milestone&&!milestone.met)throw Error(milestone.message);
 const r=s.recruitment,starter=pendingStarter(s);
 if(starter)starter.species=species;
 if(r.waiting?.species!==species)r.waiting={species,seconds:0};
 return r.waiting;
}
function cancelWaiting(s){
 const r=s.recruitment,previous=r.waiting;
 r.waiting=null;
 return previous;
}
function firstSlot(s,species){
 return s.recruitment.serial>0||species==='bonbon'||s.worldTick>=1200||s.individuals.some(p=>p.species==='bonbon');
}
function prospectiveVisitor(s,species){
 const id='visit-'+(s.recruitment.serial+1)+'-'+species;
 return {id,species,pet:{id,species,active:false},journey:{activityVersion:1}};
}
function newArrivalPoint(s,species,space,social){
 const v=prospectiveVisitor(s,species);
 const point=arrivalSpot(s,v,space);
 if(species==='maria'&&point&&!siteOptions(s,v,'shoreFirst',point,space,social).length)return null;
 if(species==='duri'&&point&&!siteOptions(s,v,'shelter',point,space,social).length)return null;
 return point;
}
function waitingEligibility(s,species,space=Space(),social=Social()){
 const c=conditions(s,species,space,social);
 if(!c.ok)return {eligible:false,reason:c.reason,cause:c.cause,conditions:c};
 if(species==='maria'&&!Sites().shoreWeather(s))
  return {eligible:false,reason:'물가 날씨가 잔잔해지면 찾아와요.',cause:'shoreWeather',conditions:c};
 const point=c.arrival??newArrivalPoint(s,species,space,social);
 if(!point)return {eligible:false,reason:'손님이 잠시 머물 빈자리를 비워주세요.',cause:'arrival',conditions:c};
 return {eligible:true,reason:c.reason,cause:c.cause,point,conditions:c};
}
function waitingStatus(s,space=Space(),social=Social()){
 const r=s.recruitment,w=r.waiting;
 if(!w||!canWait(s,w.species))return null;
 const {eligible,reason,cause,conditions}=waitingEligibility(s,w.species,space,social);
 const starter=pendingStarter(s);
 const remaining=(starter?STARTER_WAIT_SECONDS:WAIT_SECONDS)-w.seconds;
 return {species:w.species,seconds:w.seconds,remaining,ready:remaining<=0,eligible,reason,cause,conditions,
  slotOccupied:!!r.visitor,firstDayPending:!starter&&!firstSlot(s,w.species)};
}
function advanceWaiting(s,space,social,guestPresent){
 const r=s.recruitment,w=r.waiting;
 if(!w)return null;
 if(!canWait(s,w.species)){cancelWaiting(s);return null;}
 const guided=starterVisit(s);
 if(guided&&(guestPresent||r.visitor)){w.seconds=0;return null;}
 const gate=waitingEligibility(s,w.species,space,social);
 const limit=pendingStarter(s)?STARTER_WAIT_SECONDS:WAIT_SECONDS;
 if(gate.eligible&&w.seconds<limit)w.seconds++;
 else if(!gate.eligible&&guided)w.seconds=0;
 return gate;
}
function tick(s,{Space,Social,rng,event,personality,guestPresent}){
 init(s);
 const r=s.recruitment;
 const waiting=advanceWaiting(s,Space,Social,guestPresent);
 if(r.visitor)return;
 if(starterVisit(s)){
  const starter=pendingStarter(s);
  const returning=r.returnSpecies&&r.records[r.returnSpecies];
  if(returning&&(!starter||starter.species===returning.species)&&
     !s.individuals.some(p=>p.species===returning.species)){
   const status=returnStatus(s,returning,Space,Social);
   if(status.ok){recall(s,returning,event,status.point);return;}
  }
  const limit=starter?STARTER_WAIT_SECONDS:WAIT_SECONDS;
  if(waiting?.eligible&&r.waiting.seconds>=limit)
   arrive(s,r.waiting.species,personality,event,{point:waiting.point,source:'selected'});
  return;
 }
 const owned=new Set(s.individuals.map(p=>p.species));
 const available=id=>!owned.has(id)&&!retired.includes(id)&&!r.records[id]&&(id!=='maria'||World.lakeOpen(s));
 const firstDay=r.serial===0&&available('bonbon')?s.firstDay:null;
 if(firstDay){
  const c=conditions(s,'bonbon',Space,Social);
  firstDay.habitatSeconds=c.ok?Math.min(15,firstDay.habitatSeconds+1):0;
  if(s.worldTick>=180&&firstDay.habitatSeconds===15){
   const point=newArrivalPoint(s,'bonbon',Space);
   if(point){arrive(s,'bonbon',personality,event,{point,source:'natural'});return;}
  }
 }
 const returning=r.returnSpecies&&r.records[r.returnSpecies];
 if(returning&&!owned.has(returning.species)){
  const status=returnStatus(s,returning,Space,Social);
  if(status.ok){recall(s,returning,event,status.point);return;}
 }
 const selected=r.waiting?.species;
 if(waiting?.eligible&&r.waiting.seconds>=WAIT_SECONDS&&firstSlot(s,selected)&&!(firstDay&&selected==='bonbon')){
  arrive(s,selected,personality,event,{point:waiting.point,source:'selected'});
  return;
 }
 // 1.3.235 (사용자: "한 명씩 만났는데 전개 속도가 너무 빠른 게 아닐까"): 한 친구를 맞이한 뒤 게임 하루는 새 손님이 오지 않는다.
 // 직접 기다리기로 고른 친구와 다시 만나러 오는 친구는 위에서 먼저 처리되어 그대로다.
 if(s.worldTick<(r.restUntil||0))return;
 const candidates=ids.filter(id=>available(id)&&firstSlot(s,id)&&(id!==selected||waiting.eligible))
  .sort((a,b)=>(b===r.target)-(a===r.target)||r.progress[b].valid-r.progress[a].valid||ids.indexOf(a)-ids.indexOf(b));
 let mariaArrival,beychiArrival;
 for(const id of candidates){
  if(id==='bonbon'&&firstDay)continue;
  const p=r.progress[id];
  if(id!==selected&&!conditions(s,id,Space,Social).ok)continue;
  p.valid++;
  if(id==='bonbon'&&s.worldTick>=240&&r.serial===0){r.pending.push(id);break;}
  if(p.valid<180)continue;
  if(id==='maria'){
   mariaArrival=id===selected?waiting.point:newArrivalPoint(s,id,Space,Social);
   if(!mariaArrival){p.valid=180;continue;}
  }
  p.valid-=180;
  const success=p.failures>=3||rng(s,'recruitment')<.35;
  if(success){p.failures=0;r.pending.push(id);break;}
  p.failures++;
 }
 if(!r.pending.length)return;
 r.pending=r.pending.filter(available);
 const next=r.pending.findIndex(id=>{
  if(id===selected)return waiting.eligible;
  if(id==='bosong'){
   const current=waitingEligibility(s,id,Space,Social);
   beychiArrival=current.point;
   return current.eligible;
  }
  if(id==='bonbon'&&ellisiiNeedsFog(s))return conditions(s,id,Space,Social).ok;
  if(id!=='maria')return true;
  mariaArrival??=newArrivalPoint(s,id,Space,Social);
  return !!mariaArrival;
 });
 if(next>=0){
  const [id]=r.pending.splice(next,1);
  arrive(s,id,personality,event,id===selected?{point:waiting.point,source:'selected'}:{point:id==='maria'?mariaArrival:beychiArrival,source:'natural'});
 }
}
function shore(s,offset=0){
 if(!World.lakeOpen(s))return null;
 const lake=World.LAKE;
 return World.nearShore(s,{x:lake.cx-lake.ru,y:lake.cy+offset});
}
function nearby(point){
 return [point,...[.045,.09,.15].flatMap(r=>Array.from({length:8},(_,i)=>({
  x:point.x+r*Math.cos(i*Math.PI/4),y:point.y+r*Math.sin(i*Math.PI/4)/1.6
 })))];
}
function navigation(s,p){return {...s,individuals:[...s.individuals,p]};}
function arrivalSpot(s,v,space=Space()){
 const nav=navigation(s,v.pet);
 const point=v.species==='maria'&&shore(s,v.journey?.activityVersion?-.28:-.12)||visitEntrance(s,v.species);
 return nearby(point).find(q=>space.walkable(nav,q,v.id)&&
  s.individuals.every(p=>!p.active||space.distance(p,q)>.08));
}
function spawn(s,v){
 return arrivalSpot(s,v)??nearby(World.entrance(s)).find(q=>Space().walkable(navigation(s,v.pet),q,v.id))??World.entrance(s);
}
function returnPoint(s,v,space){
 const start=arrivalSpot(s,v,space);
 if(!start||v.journey.phase==='intro')return start;
 const nav=navigation(s,v.pet);
 const position={x:v.pet.x,y:v.pet.y};
 const lastNearby=nearby(position).find(q=>space.walkable(nav,q,v.id)&&
  s.individuals.every(p=>!p.active||space.distance(p,q)>.08));
 return lastNearby&&route(s,space,start,lastNearby)?lastNearby:start;
}
function clearRoute(v){
 delete v.pet.motion;
 delete v.pet.walkPlan;
 delete v.journey.goal;
 delete v.journey.goalSite;
 delete v.journey.retry;
 delete v.journey.layout;
 delete v.journey.blocked;
}
function defer(s,event,shortFinished=false){
 const r=s.recruitment,v=r.visitor;
 if(!v)throw Error('기록해 둘 손님이 없어요.');
 v.open=false;
 v.deferredAt=s.worldTick;
 v.unattended=0;
 clearRoute(v);
 r.records[v.species]=v;
 r.visitor=null;
 const name=josa(v.pet.name,'이','가');
 const message=shortFinished?name+(v.species==='maria'?' 갈대 물가를 둘러보고 돌아갔어요.':' 낙엽을 내려놓고 돌아갔어요.'):
  name+' 잠시 돌아갔어요. 다시 만날 수 있어요.';
 event?.(s,'visitor-departed',message,{species:v.species,individual:v.id,...(shortFinished?{shortFinished:true}:{})});
 return v;
}
function recall(s,v,event,point){
 const r=s.recruitment;
 delete r.records[v.species];
 if(r.returnSpecies===v.species)r.returnSpecies=null;
 delete v.deferredAt;
 v.open=false;
 v.arrivedAt=v.returnedAt=s.worldTick;
 v.unattended=0;
 clearRoute(v);
 Object.assign(v.pet,point??spawn(s,v));
 r.visitor=v;
 if(starterVisit(s)&&r.waiting)r.waiting.seconds=0;
 event?.(s,'visitor-return',josa(v.pet.name,'이','가')+' 다시 숲에 들렀어요.',{species:v.species,individual:v.id});
 return v;
}
function arrive(s,species,personality,event,options={}){
 const r=s.recruitment;
 if(r.visitor)throw Error('숲에 먼저 찾아온 손님이 있어요.');
 if(r.records[species])return recall(s,r.records[species],event);
 const point=options.point??(Number.isFinite(options.x)&&Number.isFinite(options.y)?options:null);
 const source=options.source??'direct';
 if(!VISIT_SOURCES.includes(source))throw Error('친구가 찾아오는 방법을 확인해 주세요.');
 const id='visit-'+(++r.serial)+'-'+species;
 Object.assign(r.progress[species],{actions:{},rest:0,comfortable:0});
 const v=r.visitor={id,species,pet:makePet(s,species,id,personality),open:false,ready:false,
  arrivedAt:s.worldTick,unattended:0,journey:{phase:'intro',index:0,seconds:0,activityVersion:1,activitySource:source}};
 Editions.welcome(v.pet,s.deviceId);
 if(species==='bonbon'&&s.firstDay&&(!starterVisit(s)||pendingStarter(s)?.species===species)&&
    !s.individuals.some(p=>p.species==='bonbon'))v.firstDay=true;
 Object.assign(v.pet,point??spawn(s,v));
 if(r.waiting?.species===species)cancelWaiting(s);
 if(r.pending.includes(species))r.pending=r.pending.filter(id=>id!==species);
 event?.(s,'visitor',josa(v.pet.name,'이','가')+' '+arrivalLabel(s,species)+'에 찾아왔어요.');
 return v;
}
function migrate(s){
 Editions.migrate(s);
 for(const v of remembered(s))migrateVisit(s,v);
 if(s.recruitment.visitor)migrateVisit(s,s.recruitment.visitor);
}
function migrateVisit(s,v){
 if(v.pet&&!Heredity.valid(v.pet.coat))Editions.welcome(v.pet,s.deviceId);
 v.open=false;
 v.arrivedAt??=s.worldTick;
 v.unattended??=0;
 if(v.species==='bosong'&&v.pet?.name==='보송')v.pet.name='베이치';
 if(v.species==='jureong'&&v.pet?.name==='주렁')v.pet.name='코로나';
 if(v.species==='duri'&&['두리','여울이'].includes(v.pet?.name)&&!v.pet.customName)v.pet.name='윌링키';
 if(v.journey){delete v.pet.motion;delete v.pet.walkPlan;return;}
 const actions=s.recruitment.progress[v.species].actions;
 const completed={moss:actions.leafNook,leafNook:actions.leafNook,water:actions.water,
  sun:actions.sun,shade:actions.shade,spring:actions.spring,sky:actions.sky,shore:v.ready,pick:actions.carry,carry:actions.carry};
 const tasks=VISIT_TASKS[v.species]??VISIT_TASKS.ridley;
 const index=tasks.findIndex(([phase])=>!completed[phase]);
 const phase=v.ready?'ready':actions.greet||v.seconds>0?'explore':'intro';
 v.journey={phase,index:v.ready?tasks.length:Math.max(0,index),seconds:0};
 if(phase==='explore'&&tasks[v.journey.index][0]==='rest'){
  v.journey.seconds=Math.min(tasks[v.journey.index][1]-1,s.recruitment.progress[v.species].rest);
 }
 Object.assign(v.pet,spawn(s,v),{active:false});
 for(const key of ['x','y','seconds','phase','water','leaves','actionTicks','lastPhase','greetAt','guided','companion'])delete v[key];
}
function open(s){
 const v=s.recruitment.visitor;
 if(v?.journey.phase!=='intro')throw Error('첫인사를 기다리는 친구가 없어요.');
 v.open=true;
 v.unattended=0;
}
function close(s){if(s.recruitment.visitor)s.recruitment.visitor.open=false;}
function greet(s){
 const v=s.recruitment.visitor;
 if(v?.journey.phase!=='intro'||!v.open)throw Error('친구를 먼저 만나주세요.');
 v.journey.phase='explore';
 v.open=false;
 v.unattended=0;
 s.recruitment.progress[v.species].actions.greet=true;
 return v.pet;
}
function leafSources(s){
 const l=Litter();
 return [...l.leaves(s).map(q=>({key:'leaf:'+q.id,point:q})),
  ...[...l.piles(s),...Objects().patchesOf(s,'litter')].filter(q=>q.O>=1).map(q=>({key:q.id,point:q}))]
  .filter(q=>southLeaf(s,q.point));
}
const isDrySpot=q=>100*q.S/q.cap<60&&q.W<1;
const stockedSprings=s=>Objects().springs(s).filter(q=>q.water>=1);
function dryLeafBases(s,space){
 const beds=Objects().patchesOf(s,'litter').filter(isDrySpot);
 const dry=s.patches.filter(q=>q.id!=='shelter'&&isDrySpot(q))
  .map(q=>space.socket(s,q.id)).filter(Boolean);
 return [...beds,...dry].filter(p=>southLeaf(s,p));
}
function dryLeafSpots(s,source,from,points=dryLeafBases(s,Space()),space=Space()){
 const l=Litter(),sector=l.sectorOf(from);
 return points.filter(q=>q.id!==source&&l.sectorOf(q)!==sector&&space.distance(q,from)>.08);
}
// A completed topology result is reusable until a leaf moves, ground dries, a destination fills, or the layout changes.
const leafPairCache=new WeakMap();
function coronaHabitat(s,space,start,sources=leafSources(s),sector){
 const points=dryLeafBases(s,space);
 if(!sources.length||!points.length)return null;
 const l=Litter(),open=new Map();
 for(const p of points)for(const q of nearby(p)){
  const sector=l.sectorOf(q);
  if(!open.has(sector))open.set(sector,l.sectorRaw(s,sector)+1<=l.SECTOR);
 }
 const key=JSON.stringify([start,sector,s.layoutRevision,World.bounds(s),World.frozen(s),s.shelters.facilities,
  space.obstacles(s).map(({id,x,y,rx,ry})=>[id,x,y,rx,ry]),
  sources.map(({key,point})=>[key,point.x,point.y]),points.map(({id,x,y})=>[id,x,y]),[...open]]);
 let cache=leafPairCache.get(space);
 if(!cache){cache=new Map();leafPairCache.set(space,cache);}
 if(cache.has(key))return cache.get(key);
 const canWalk=(from,to)=>space.walkable(s,to)&&space.route(s,from,to);
 let result=null;
 const nearest=sources.slice().sort((a,b)=>space.distance(a.point,start)-space.distance(b.point,start));
 for(const {key:source,point:from} of nearest){
  const sourceSector=l.sectorOf(from);
  const options=dryLeafSpots(s,source,from,points,space).flatMap(nearby)
   .filter(q=>southLeaf(s,q)&&l.sectorOf(q)!==sourceSector&&(sector===undefined||l.sectorOf(q)===sector)&&open.get(l.sectorOf(q)));
  if(!options.length)continue;
  const pick=nearby(from).find(q=>canWalk(start,q));
  if(!pick)continue;
  const drop=options.find(q=>canWalk(pick,q));
  if(drop){result={source,pick,drop};break;}
 }
 if(cache.size>=16)cache.delete(cache.keys().next().value);
 cache.set(key,result);
 return result;
}
const leafTask=task=>['pick','carry','secondPick','secondCarry'].includes(task);
const pickTask=task=>task==='pick'||task==='secondPick';
function remainingLeaves(s,v){
 const first=v.journey.firstLeaf;
 if(!first)return [];
 // Existing loose leaf identities survive wind until they are absorbed into a pile. A leaf rematerialized by the
 // delivery, another creature or later weather receives a newer ID and is never counted as the second delivery.
 return Litter().leaves(s).filter(l=>southLeaf(s,l)&&l.id<first.beforeLeafId&&l.sector!==first.sector)
  .map(l=>({key:'leaf:'+l.id,point:l}));
}
function coronaContinuation(s,v,space){
 const start={x:v.pet.x,y:v.pet.y},sources=remainingLeaves(s,v),sector=v.journey.firstLeaf?.sector;
 return coronaHabitat(s,space,start,sources,sector)??coronaHabitat(s,space,start,sources);
}
function leafDestinations(s,v,task){
 const w=v.journey,space=Space(),l=Litter();
 if(pickTask(task)){
  const pair=task==='secondPick'?coronaContinuation(s,v,space):coronaHabitat(s,space,{x:v.pet.x,y:v.pet.y});
  w.source=pair?.source;
  const from=pair&&leafSources(s).find(q=>q.key===pair.source)?.point;
  w.sourcePoint=from&&{x:from.x,y:from.y};
  return pair?[pair.pick]:[];
 }
 const source=leafSources(s).find(q=>q.key===w.source);
 if(!source)return [];
 const points=dryLeafSpots(s,source.key,source.point);
 const preferred=task==='secondCarry'?w.firstLeaf.sector:undefined;
 return points.sort((a,b)=>Number(l.sectorOf(b)===preferred)-Number(l.sectorOf(a)===preferred)||
  space.distance(a,v.pet)-space.distance(b,v.pet));
}
function siteOptions(s,v,task,from=v.pet,space=Space(),social=Social()){
 const sites=Sites();
 return sites?.options(s,v,task,{Space:space,Social:social,Objects:Objects(),World,from})??[];
}
function currentActivity(s){
 const v=s.recruitment?.visitor;
 if(!v?.journey?.activityVersion||v.journey.phase!=='explore')return null;
 return {v,task:visitTasks(v)[v.journey.index][0]};
}
function activityOptions(s){
 const activity=currentActivity(s);
 if(!activity||leafTask(activity.task)||activity.task==='inspectLeaf'||activity.v.journey.seconds||!activityWeather(s,activity.v))return [];
 const options=siteOptions(s,activity.v,activity.task);
 return options.length>=2?options:[];
}
function selectActivityOption(s,id){
 const choice=activityOptions(s).find(c=>c.id===id);
 if(!choice)throw Error('지금 갈 수 있는 자리를 골라주세요.');
 const v=s.recruitment.visitor;
 if(v.journey.optionId!==id){
  clearRoute(v);
  v.journey.optionId=id;
 }
 return choice;
}
function activityInfo(s){
 const activity=currentActivity(s);
 if(!activity)return null;
 const {v,task}=activity,w=v.journey;
 const regionalWater=v.species==='superbum'&&World.guidedRegions(s)&&task==='spring';
 const title=regionalWater?'시냇물 가장자리':ACTIVITY_TITLES[task];
 if(!activityWeather(s,v))return {title,text:v.species==='maria'?'물가 날씨가 잔잔해지면 이어가요.':'날씨가 잔잔해지면 이어가요.'};
 if(w.blocked)return {title,text:task==='shoreSecond'?'호숫가 굽이에 이어진 길을 살펴봐요.':title+'에 걸어서 닿을 길을 살피고 있어요.'};
 const options=!w.goal&&!leafTask(task)?siteOptions(s,v,task):[];
 const option=options.find(o=>o.id===w.optionId)??options[0];
 return {title,text:regionalWater?'시냇물 흐름을 살펴봐요.':ACTIVITY_TEXT[task]??VISIT_STATUS[task],point:w.goal??option?.point,optionId:w.optionId};
}
function target(s,v,task){
 const p=v.pet,O=Objects(),space=Space();
 const socket=type=>O.patchesOf(s,type).map(q=>space.socket(s,q.id)).filter(Boolean);
 if(task==='rest'||task==='sky')return [{x:p.x,y:p.y}];
 if(task==='shore')return [shore(s,.14)].filter(Boolean);
 if(task==='moss')return socket('moss');
 if(task==='leafNook')return socket('crevice');
 if(task==='sun'||task==='shade'){
  const w=v.journey;
  let shade=w.pairLayout===s.layoutRevision&&O.patch(s,w.shade);
  if(task==='sun'||!shade){
   const pair=elephanHabitat(s,space,Social(),task==='shade'?w.sun:undefined);
   if(!pair)return [];
   w.sun=pair.sun.id;
   w.shade=pair.shade.id;
   w.pairLayout=s.layoutRevision;
   shade=pair.shade;
  }
  const point=space.socket(s,task==='sun'?w.sun:shade.id);
  return point?[point]:[];
 }
 if(task==='shelter')return [space.socket(s,'shelter')].filter(Boolean);
 if(task==='water'||task==='spring')return stockedSprings(s).map(q=>space.socket(s,O.objectId(q))).filter(Boolean);
 if(leafTask(task))return leafDestinations(s,v,task);
 if(task==='inspectLeaf'){
  const {point,sector}=v.journey.firstLeaf;
  const bases=dryLeafBases(s,space);
  return [...(point&&bases.some(q=>space.distance(point,q)<=.15)?[point]:[]),...bases]
   .sort((a,b)=>Number(Litter().sectorOf(b)===sector)-Number(Litter().sectorOf(a)===sector)||
    space.distance(a,point??p)-space.distance(b,point??p));
 }
 return [];
}
function openLeafSector(s,from,to){
 const l=Litter(),sector=l.sectorOf(to);
 return sector!==l.sectorOf(from)&&l.sectorRaw(s,sector)+1<=l.SECTOR;
}
function moveLeaf(s,source,to){
 const l=Litter(),leaf=l.leaves(s).find(q=>'leaf:'+q.id===source);
 const bed=Objects().patch(s,source);
 if(!(leaf||bed)||!openLeafSector(s,leaf||bed,to))return false;
 if(leaf)l.leaves(s).splice(l.leaves(s).indexOf(leaf),1);
 else if(bed?.O>=1)bed.O--;
 else return false;
 l.land(s,l.sectorOf(to),to);
 return true;
}
function leafCanBePlaced(s,v){
 const from=leafSources(s).find(q=>q.key===v.journey.source);
 if(!from)return false;
 return dryLeafSpots(s,from.key,from.point).some(base=>nearby(base).some(q=>Space().distance(q,v.pet)<.001));
}
function destination(s,v,nav,task){
 const p=v.pet,w=v.journey,space=Space();
 const site=v.species==='bosong'&&w.goalSite?Objects().patch(s,w.goalSite):null;
 const usable=v.species!=='bosong'||!w.goalSite||(task==='dry'?Sites().beychiDry(site)&&stockedSprings(s).length>0:site?.water>=1);
 if(usable&&w.layout===s.layoutRevision&&w.goal&&space.walkable(nav,w.goal,p.id))return w.goal;
 if(w.layout===s.layoutRevision&&w.retry>s.worldTick)return null;
 delete p.walkPlan;
 delete w.goal;
 delete w.goalSite;
 w.layout=s.layoutRevision;
 if(w.activityVersion&&!leafTask(task)&&task!=='rest'&&task!=='inspectLeaf'){
  const options=siteOptions(s,v,task);
  const found=options.find(o=>o.id===w.optionId)??options[0];
  if(found){w.goal={...found.point};w.goalSite=found.site;return w.goal;}
  w.retry=s.worldTick+8;
  return null;
 }
 const points=target(s,v,task);
 if(task!=='secondCarry'&&task!=='inspectLeaf')points.sort((a,b)=>space.distance(a,p)-space.distance(b,p));
 const source=task==='carry'||task==='secondCarry'?leafSources(s).find(q=>q.key===w.source)?.point:null;
 const shade=task==='shade'?Objects().patch(s,w.shade):null;
 // The remembered sector wins for a second delivery even when a nearby offset crosses the sector boundary.
 const destinations=points.flatMap(nearby);
 if(task==='secondCarry'){
  const l=Litter(),sector=w.firstLeaf?.sector;
  destinations.sort((a,b)=>Number(l.sectorOf(b)===sector)-Number(l.sectorOf(a)===sector));
 }
 for(const q of destinations){
  if((!source||southLeaf(s,q)&&openLeafSector(s,source,q))&&space.walkable(nav,q,p.id)&&
   (!shade||Math.hypot(q.x-shade.x,q.y-shade.y)<.16)&&
   nav.individuals.every(other=>other===p||!other.active||space.distance(other,q)>.07)&&space.route(nav,p,q,p.id,true)){
   w.goal={x:q.x,y:q.y};return w.goal;
  }
 }
 w.retry=s.worldTick+8;
 return null;
}
function status(v){
 if(v.ready)return v.journey.oneLeaf?'낙엽 한 장을 정리하고 잠시 쉬어요.':'이곳에 함께 머물고 싶어 해요.';
 if(v.journey.phase==='intro')return '첫인사를 기다려요.';
 if(v.journey.blocked)return '주변이 편안해지면 다시 움직여요.';
 const task=visitTasks(v)[v.journey.index]?.[0];
 return ACTIVITY_TEXT[task]??VISIT_STATUS[task]??'정원을 둘러봐요.';
}
function worldStep(s,event,guestEngaged=false){
 const v=s.recruitment.visitor;
 if(!v)return;
 const moving=v.journey.phase==='explore'&&explore(s,v,event);
 if(s.recruitment.visitor!==v)return;
 if(moving||v.open||guestEngaged||pendingStarter(s)?.species===v.species){v.unattended=0;return;}
 v.unattended=(v.unattended??0)+1;
 if(v.unattended>=UNATTENDED_SECONDS)defer(s,event);
}
function finishActivity(s,v,event){
 const w=v.journey,p=v.pet;
 w.index=visitTasks(v).length;w.seconds=0;w.phase='ready';
 delete w.optionId;delete w.blocked;
 v.ready=true;
 event?.(s,'visitor-ready',josa(p.name,'이','가')+' 여기서 지내고 싶어 해요.',{viewPoint:{x:p.x,y:p.y}});
 return true;
}
function finishOneLeaf(s,v,event){
 const w=v.journey;
 delete v.pet.carriedLeaf;delete w.source;delete w.sourcePoint;
 clearRoute(v);
 if(w.shortFinished){
  w.inspectLeaf=true;
  w.index=2;w.seconds=0;
  return true;
 }
 w.oneLeaf=true;
 return finishActivity(s,v,event);
}
function activityWeather(s,v){
 if(s.weather.wind>=60||s.environment?.storm||v.species==='duri'&&s.weather.wind>=35)return false;
 return v.species!=='maria'||(v.journey.activityVersion?Sites().shoreWeather(s):World.liquidLake(s));
}
function explore(s,v,event){
 const w=v.journey,p=v.pet,tasks=visitTasks(v);
 const [task,duration]=tasks[w.index],nav=navigation(s,p),space=Space();
 const still={tick:s.worldTick,kind:'rest',distance:0};
 p.motion=still;
 if(!activityWeather(s,v)){w.blocked=true;return;}
 const liveSource=leafTask(task)&&w.source?leafSources(s).find(q=>q.key===w.source)?.point:null;
 const sourceStillThere=liveSource&&(!w.sourcePoint||space.distance(liveSource,w.sourcePoint)<.001);
 if((task==='carry'||task==='secondCarry')&&!sourceStillThere){
  w.index--;w.seconds=0;delete w.source;delete w.sourcePoint;delete p.carriedLeaf;clearRoute(v);return;
 }
 if(pickTask(task)&&w.goal&&!sourceStillThere){
  clearRoute(v);w.seconds=0;
 }
 const goal=destination(s,v,nav,task);
 w.blocked=!goal;
 if(!goal){
  if((task==='secondPick'||task==='secondCarry')&&!coronaContinuation(s,v,space))return finishOneLeaf(s,v,event);
  return;
 }
 const motion=space.travel(nav,p,goal,8);
 p.motion={...motion,tick:s.worldTick};
 if(!motion.arrived){
  if(!motion.distance&&s.worldTick%8===0){delete w.goal;delete p.walkPlan;}
  return motion.distance>0;
 }
 p.motion={...p.motion,kind:motion.distance?motion.kind:leafTask(task)?'litter':({sky:'collect',water:'drink'})[task]??'rest'};
 w.seconds++;
 if(w.seconds<duration)return true;
 if((task==='carry'||task==='secondCarry')&&!leafCanBePlaced(s,v)){
  clearRoute(v);w.seconds=0;
  return true;
 }
 const actions=s.recruitment.progress[v.species].actions;
 actions[task]=true;
 if(w.goalSite){w.sites??={};w.sites[task]=w.goalSite;}
 if(task==='shade')w.visitedShade=w.goalSite??w.shade;
 if(task==='shoreFirst')w.firstShore={x:p.x,y:p.y};
 if(pickTask(task))p.carriedLeaf=true;
 if(task==='carry'||task==='secondCarry'){
  const beforeLeafId=s.objects.litter.nextLeaf;
  if(!moveLeaf(s,w.source,p)){
   w.index--;
   delete actions[task==='carry'?'pick':'secondPick'];
   delete actions[task];
  }else if(task==='carry'&&w.activityVersion)w.firstLeaf={sector:Litter().sectorOf(p),beforeLeafId,point:{x:p.x,y:p.y}};
  delete p.carriedLeaf;delete w.source;delete w.sourcePoint;
 }
 w.index++;w.seconds=0;delete w.goal;delete w.goalSite;delete w.optionId;delete w.retry;delete p.walkPlan;
 if(task==='inspectLeaf')w.oneLeaf=true;
 if(w.activitySource==='natural'&&!w.shortFinished&&(task==='shoreFirst'||task==='carry'&&w.firstLeaf)){
  w.shortFinished=true;
  defer(s,event,true);
  return true;
 }
 if(w.index===tasks.length)return finishActivity(s,v,event);
 return true;
}
function visible(s){return s.recruitment?.visitor?.pet??null;}
function settle(s,event,join){
 const r=s.recruitment,v=r.visitor;
 if(!v?.ready)throw Error('조금 더 서로 익숙해질 시간이 필요해요.');
 if(s.individuals.length>=50)throw Error('함께 지낼 친구 기록이 50명으로 가득해요. 준비된 친구는 기다릴 수 있어요.');
 if(r.settled.includes(v.id))throw Error('이미 함께 살고 있는 친구예요.');
 const p=JSON.parse(JSON.stringify(v.pet));
 delete p.motion;delete p.walkPlan;delete p.carriedLeaf;
 if(v.species==='neolbi'&&v.journey.visitedShade)p.welcomeShade=v.journey.visitedShade;
 const firstLife=typeof module==='object'?require('./first-life.js'):globalThis.ForestFirstLife;
 firstLife.attach(s,p,v);
 // HD-10: 새로 영입하는 1세의 몸통과 잎색은 범위 안에서 저마다 다르다.
 if(!Heredity.valid(p.coat))Editions.welcome(p,s.deviceId);
 s.individuals.push(p);
 join?.(p);
 r.settled.push(v.id);
 r.restUntil=s.worldTick+GUEST_REST;
 const starter=pendingStarter(s);
 if(starter?.species===v.species){
  const sunlight=typeof module==='object'?require('./sunlight.js'):globalThis.ForestSunlight;
  starter.complete=true;
  const amount=sunlight.award(s,STARTER_SETTLEMENT_SUNLIGHT);
  if(amount)event?.(s,'starter-sunlight','첫 손님 정착 보상 · 햇볕 +'+amount,{individual:p.id,amount});
 }
 if(r.target===v.species)r.target=null;
 r.visitor=null;
 event?.(s,'welcome',josa(p.name,'이','가')+(p.active?' 정원에 들어왔어요.':' 함께 살기로 했어요. 친구 목록에서 정원에 들여주세요.'),{individual:p.id,arrivalWater:p.B});
 return p;
}
function validateVisit(s,v){
 const w=v.journey,limit=visitTasks(v).length;
 const point=q=>q&&Number.isFinite(q.x)&&Number.isFinite(q.y);
 const tick=n=>Number.isSafeInteger(n)&&n>=0;
 if(!ids.includes(v.species)||retired.includes(v.species)||v.firstDay!==undefined&&v.firstDay!==true||
    typeof v.open!=='boolean'||typeof v.ready!=='boolean'||v.id!==v.pet?.id||v.pet.species!==v.species||v.pet.active!==false||
    !point(v.pet)||!w||!['intro','explore','ready'].includes(w.phase)||
    (w.phase==='ready')!==v.ready||v.open&&w.phase!=='intro'||
    !Number.isInteger(w.index)||w.index<0||w.index>limit||w.phase==='explore'&&w.index===limit||
    !Number.isInteger(w.seconds)||w.seconds<0||w.goal!==undefined&&!point(w.goal)||
    !tick(v.arrivedAt)||!tick(v.unattended)||v.unattended>=UNATTENDED_SECONDS||
    v.returnedAt!==undefined&&(!tick(v.returnedAt)||v.returnedAt!==v.arrivedAt)||
    w.visitedShade!==undefined&&(v.species!=='neolbi'||Objects().kindOf(w.visitedShade)!=='shade')||
    w.activityVersion!==undefined&&(w.activityVersion!==1||!VISIT_SOURCES.includes(w.activitySource))||
    w.shortFinished!==undefined&&(w.shortFinished!==true||w.activitySource!=='natural'||!['maria','jureong'].includes(v.species))||
    w.firstShore!==undefined&&(v.species!=='maria'||!point(w.firstShore))||
    w.oneLeaf!==undefined&&(v.species!=='jureong'||w.oneLeaf!==true||!v.ready)||
    w.inspectLeaf!==undefined&&(v.species!=='jureong'||w.inspectLeaf!==true||!w.shortFinished||!w.firstLeaf)||
    w.firstLeaf!==undefined&&(v.species!=='jureong'||!w.firstLeaf||!tick(w.firstLeaf.beforeLeafId)||
     !tick(w.firstLeaf.sector)||!Litter().open(s,w.firstLeaf.sector)||w.firstLeaf.point!==undefined&&!point(w.firstLeaf.point)))throw Error('방문 중인 친구 기록을 확인해 주세요.');
}
function validate(s){
 validateLineage(s);
 const r=s.recruitment;
 if(!r||r.version!==1||!Number.isSafeInteger(r.serial)||r.serial<0||!Array.isArray(r.settled)||new Set(r.settled).size!==r.settled.length||!Array.isArray(r.pending)||r.pending.some(x=>!ids.includes(x))||r.target!==null&&!ids.includes(r.target))throw Error('친구 방문 기록을 확인해 주세요.');
 for(const id of ids){const p=r.progress[id];if(!p||['valid','failures','comfortable','rest'].some(k=>!Number.isFinite(p[k])||p[k]<0)||!p.actions)throw Error('친구와 함께한 기록을 확인해 주세요.');}
 const records=r.records;
 if(!records||typeof records!=='object'||Array.isArray(records)||r.returnSpecies!==null&&(!ids.includes(r.returnSpecies)||!records[r.returnSpecies]))throw Error('다시 만날 친구 기록을 확인해 주세요.');
 const w=r.waiting;
 if(w!==null&&(!w||!canWait(s,w.species)||!Number.isInteger(w.seconds)||w.seconds<0||w.seconds>WAIT_SECONDS))throw Error('기다리는 친구 기록을 확인해 주세요.');
 for(const [key,v] of Object.entries(records)){
  if(!v||key!==v.species||v.open||!Number.isSafeInteger(v.deferredAt)||v.deferredAt<v.arrivedAt||r.visitor?.species===key||r.settled.includes(v.id))throw Error('다시 만날 친구 기록을 확인해 주세요.');
  validateVisit(s,v);
 }
 if(r.visitor)validateVisit(s,r.visitor);
}

return {makePet,SPORE_SECONDS,SPORE_STAGE,INDEPENDENT_RECHECK,UNATTENDED_SECONDS,WAIT_SECONDS,STARTER_WAIT_SECONDS,ELLISII_RADIUS,STARTER_SETS,pendingStarter,starterGift,chooseStarterBeforePlacing,firstShelterRest,canObserveLeaf,observeLeaf,arrivalLabel,goal,generation,hasSporeSac,ripeningSpore,canReceiveSporeSac,sporeStatus,growSpore,collectSpore,germinate,sporeStep,SPROUT_TICKS,isSprout,sproutSite,sproutsAt,sproutLeft,arrive,migrate,retired,josa,init,tick,conditions,elephanHabitat,elephanSunlight,open,close,greet,worldStep,visible,status,activityInfo,activityOptions,selectActivityOption,settle,defer,remembered,requestReturn,returnStatus,canWait,startWaiting,cancelWaiting,waitingEligibility,waitingStatus,validate,ids,names,needs,goals};
});
