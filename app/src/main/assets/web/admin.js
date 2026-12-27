(function(root,factory){const api=factory();if(typeof module==='object')module.exports=api;else root.ForestAdmin=api;})(globalThis,function(){
'use strict';
// 0.9.5 관리자 · 창조주 도구 (user: "관리자 창도. 깨끗하게 테스트 할 수 있는 모든 경우의 수", "특정 해금 푼다던가 하는 것까지
// 있는 창조주 영역", "케릭들 레벨 … 리셋시킬 수 있는 기능", "다 관리자 기능으로").
// Every action changes the real save through the app's transaction (the caller wraps it), so it is validated and saved
// like any other change. Water moved into or out of a friend by a tool is booked in ledger.admin so the water total
// still balances. Each action returns a short Korean message for the notice.
const clamp=(v,a=0,b=100)=>Math.max(a,Math.min(b,v));
const World=typeof module==='object'?require('./world.js'):globalThis.ForestWorld;
const MeadowButterfly=typeof module==='object'?require('./meadow-butterfly.js'):globalThis.ForestMeadowButterfly;
// '로' after a vowel or ㄹ, '으로' after other final consonants (numbers read in Korean)
function ro(w){const t=String(w),c=t.charCodeAt(t.length-1);if(/[0-9]$/.test(t))return t+('036'.includes(t.slice(-1))?'으로':'로');if(c<0xac00||c>0xd7a3)return t+'로';const j=(c-0xac00)%28;return t+(j===0||j===8?'로':'으로');}
const TIMES=Object.freeze({morning:[60,'아침'],noon:[400,'한낮'],dusk:[570,'해 질 녘'],night:[1000,'깊은 밤'],dawn:[1170,'새벽']});// 1.2.1: each lands inside its own phase of Environment.timeKey (해 질 녘 540–600, 깊은 밤 900–1140, 새벽 1140–1200)
const SEASONS=Object.freeze(['봄','여름','가을','겨울']);
const WEATHER=Object.freeze({
 sun:['sun',20,15,'맑음'],cloud:['cloud',35,25,'흐림'],drizzle:['rain',30,25,'보슬비'],rain:['rain',80,35,'큰비'],
 fog:['fog',50,10,'안개'],snow:['snow',60,20,'눈'],gale:['cloud',40,75,'강풍']});
const WEATHER_INTENSITY=Object.freeze({rain:'비 세기',snow:'눈 세기',fog:'안개 농도'});
const STATS=Object.freeze({
 full:['모두 적정하게',{B:50,energy:90,mood:90,nutrition:50,damage:0,burden:0,Q:0}],
 thirsty:['목마르게',{B:12}],wet:['과습하게',{B:90,Q:18}],tired:['지치게',{energy:12,mood:12}],
 hungry:['배고프게',{nutrition:12}],rich:['영양 과잉으로',{nutrition:90}],hurt:['잎이 다치게',{damage:35}]});
const pick=(F,s,who)=>s.individuals.filter(p=>who==='all'?p.active:p.id===who);
function water(s,p,next){const d=next-p.B;p.B=next;s.ledger.admin=(s.ledger.admin||0)+d;}
function root(s,p,next){const d=next-p.Q;p.Q=next;s.ledger.admin=(s.ledger.admin||0)+d;}
function clearFishScene(lake){
 if(!lake)return;
 delete lake.carpJumpAt;delete lake.carpReedWave;delete lake.catfishMoonPass;
}
// time: jump forward to the next moment of that time of day (the clock never goes back)
function time(F,s,key){const t=TIMES[key];if(!t)throw Error('시간을 고를 수 없어요.');const now=((s.worldTick%1200)+1200)%1200;let d=t[0]-now;if(d<=0)d+=1200;s.worldTick+=d;/* 1.2.1 (user: "아침 한낮이런거 누르면 해당 시간으로만 가야하는데 계절 앞뒤로 바뀌는 버그"): the jump only moves the time of day — the season calendar moves with it so the season and its day stay put */if(s.environment?.calendar)s.environment.calendar.start+=d;
 clearFishScene(s.world?.lake);
 for(const field of ['cherryThawTick','meadowBroodAt'])if(Number.isFinite(s.environment?.[field]))s.environment[field]+=d;
 return ro(t[1])+' 시간을 옮겼어요.';}
function advance(F,s,seconds){if(![60,600,1200].includes(seconds))throw Error('진행 시간을 고를 수 없어요.');F.advance(s,seconds);return (seconds/60)+'분을 실제로 진행했어요.';}
// Jump to the first day, just after the gradual season change.
function season(F,s,i){
 if(![0,1,2,3].includes(i))throw Error('계절을 고를 수 없어요.');
 const E=F.Environment;E.init(s);
 const len=E.SEASON_LEN,year=E.calendar(s).year;
 s.environment.calendar={...(s.environment.calendar||{}),start:s.worldTick-(year-1)*E.YEAR-i*len-E.SEASON_BLEND};
 delete s.environment.cherryThawTick;delete s.environment.meadowBroodAt;
 F.BambooGrove.spawnShoots(s,()=>F.bambooFootprints(s));
 return SEASONS[i]+' 첫날로 바꿨어요.';
}
// Compare the garden using an isolated clock and weather sample.
function seasonPreview(F,live,index,day,{timeKey='noon',weatherKey='sun'}={}){
 if(!Number.isInteger(index)||!SEASONS[index]||![1,2,3,4].includes(day))throw Error('계절과 일차를 골라 주세요.');
 if(!Object.hasOwn(TIMES,timeKey)||!Object.hasOwn(WEATHER,weatherKey))throw Error('미리 볼 시간대와 날씨를 골라 주세요.');
 const E=F.Environment,s=F.clone(live),end=E.SEASON_LEN-1;
 E.init(s);
 const into=[index===3?70:110,E.DAY_SECONDS+260,2*E.DAY_SECONDS+260,end][day-1];
 const at=timeKey==='noon'?E.TIME_START.noon+120:TIMES[timeKey][0];
 s.worldTick=Math.max(E.YEAR*2,Math.floor(s.worldTick/E.DAY_SECONDS)*E.DAY_SECONDS)+at;
 const previewYear=Math.max(2,E.calendar(live).year);
 const previewStart=s.worldTick-index*E.SEASON_LEN-into;
 s.environment.calendar.start=previewStart-(previewYear-1)*E.YEAR;
 delete s.previewTime;delete s.environment.cherryThawTick;delete s.environment.meadowBroodAt;
 weather(F,s,'sun');
 setWind(s,8);
 const cal=E.calendar(s),climate=E.CLIMATES[s.environment.climate];
 const coldWinter=climate.T+E.SEASON_FX[s.environment.climate].winter.T<45;
 Object.assign(s.climate,{T:clamp(climate.T+E.seasonFx(s).T),L:75});
 const depth=coldWinter?(index===3?[0,.32,.63,.82][day-1]:index===0&&day===1?.30:0):0;
 for(const p of s.patches){
  p.snowWater=p.exposure*12*depth;
  p.roofSnow=p.exposure*12*depth*.81;
 }
 if(!depth)MeadowButterfly?.advance(s);
 if(F.World.lakeOpen(s)){
  const lake=s.world.lake;
  lake.ice={year:index===0?cal.year-2:cal.year-1,start:coldWinter?0:null};
  lake.lilies=[];lake.life=[];clearFishScene(lake);delete lake.mosquitoHunt;
  if(index!==3){
   const shown=s.worldTick,first=previewStart+2*E.DAY_SECONDS;
   lake.nextLily=first;lake.nextLife=first;
   for(let t=first;t<=shown;t++){s.worldTick=t;F.World.lakeStep(s);}
   s.worldTick=shown;
  }
 }
 // Fix the seed scene first, then apply the chosen atmospheric conditions.
 if(weatherKey!=='sun')weather(F,s,weatherKey,false);
 return {state:s,seasonPreview:true,index,day,conditions:{timeKey,weatherKey},time:0,
  update(seconds){this.time+=seconds;},
  status(){return SEASONS[index]+' '+day+'일차 미리보기';}
 };
}
// weather: set it now (no 10-second blend) and hold it for 240 seconds; in a snowy season rain falls as snow
function weather(F,s,key,seasonal=true){const w=WEATHER[key];if(!w)throw Error('날씨를 고를 수 없어요.');const E=F.Environment;E.init(s);delete s.environment.storm;
 const snowy=seasonal&&w[0]==='rain'&&(E.SEASON_FX[s.environment.climate]?.[E.season(s)]?.snow??0)>=.5,kind=snowy?'snow':w[0],W=s.weather,e=s.environment;
 if(W.kind!=='rain'&&kind==='rain')W.rainEpoch=(W.rainEpoch||0)+1;if(W.kind==='rain'&&kind!=='rain'){W.lastRainEnd=s.worldTick;W.lastRainEpoch=W.rainEpoch;}
 Object.assign(W,{kind,intensity:w[1],transition:0,remaining:240,streak:1});setWind(s,w[2]);delete e.visualFrom;delete e.precipFrom;
 return (snowy?'겨울이라 '+w[3]+' 대신 '+ro('눈'):ro(w[3]))+' 날씨를 바꿨어요.';}
function setWind(s,value){
 s.weather.wind=value;
 s.weather.strongSeconds=0;
 s.environment.windFrom=s.environment.windTarget=value;
}
function wind(F,s,value){
 if(!Number.isInteger(value)||value<0||value>100)throw Error('바람 세기는 0부터 100까지 고를 수 있어요.');
 F.Environment.init(s);
 setWind(s,value);
 return '바람 세기를 '+ro(value)+' 바꿨어요.';
}
function intensity(F,s,value){
 const {kind}=s.weather,label=WEATHER_INTENSITY[kind];
 if(!label)throw Error('비, 눈 또는 안개 날씨를 먼저 골라 주세요.');
 if(!Number.isInteger(value)||value<0||value>100)throw Error(label+'는 0부터 100까지 고를 수 있어요.');
 F.Environment.init(s);
 const e=s.environment;
 s.weather.intensity=value;
 if(e.precipFrom)e.precipFrom={...e.precipFrom,[kind]:value/100};
 return label+'를 '+ro(value)+' 바꿨어요.';
}
// 1.2.1 (user: "관리자모드에서 기후 바꾸는 기능에서 계속 서늘한 숲으로만 선택되는 버그"): the admin pick only queued a 30 s change
// (like the player setting), so the old climate stayed lit and nothing seemed to happen. The admin switches at once (the
// usual 60 s blend of temperature and humidity still applies).
function climate(F,s,id){const E=F.Environment;E.init(s);if(!E.CLIMATES[id])throw Error('기후를 확인해 주세요.');const e=s.environment;if(e.climate!==id){e.climateFrom={T:s.climate.T,H:s.climate.H,L:s.climate.L};e.climate=id;e.climateBlend=60;e.seasonStart=s.worldTick;}delete e.pendingClimate;e.climateMode='fixed';return '기후를 '+ro(E.CLIMATES[id].name)+' 바꿨어요.';}
// friends
function level(F,s,who,lv){if(!Number.isInteger(lv)||lv<1||lv>F.LEVELS.length)throw Error('레벨을 고를 수 없어요.');const list=pick(F,s,who);if(!list.length)throw Error('친구를 찾지 못했어요.');for(const p of list){p.xp=F.LEVELS[lv-1];p.growthSeconds=0;}return (who==='all'?'정원 친구 모두':list[0].name)+' 레벨을 '+ro(lv)+' 맞췄어요.';}
function resetLevels(F,s){for(const p of s.individuals){p.xp=0;p.growthSeconds=0;}return '모든 친구의 레벨을 1로 되돌렸어요. 성장 경험도 0이에요.';}
function stats(F,s,who,key){const st=STATS[key];if(!st)throw Error('상태를 고를 수 없어요.');const list=pick(F,s,who);if(!list.length)throw Error('친구를 찾지 못했어요.');
 for(const p of list){for(const [k,v]of Object.entries(st[1])){if(k==='B')water(s,p,v);else if(k==='Q')root(s,p,v);else p[k]=clamp(v);}if(key==='full'){p.wetRecovery=false;p.leafRecovery=false;delete p.tornLeaves;delete p.sleepHere;delete p.braceHere;}if('energy' in st[1])p.mood=p.energy;p.moodSync=p.mood;if(key!=='hurt')p.damageSync=p.damage;p.nextObjectChoice=s.worldTick;}
 return (who==='all'?'정원 친구 모두':list[0].name)+' 상태를 '+st[0]+' 했어요.';}
function summon(F,s,species){const R=F.Recruitment;R.init(s);if(!R.ids.includes(species)||R.retired.includes(species))throw Error('부를 수 없는 친구예요.');if(s.individuals.some(p=>p.species===species))throw Error('이미 함께 사는 친구예요.');if(s.recruitment.visitor?.species!==species){if(s.recruitment.visitor)R.defer(s,F.event);R.arrive(s,species,F.personality,F.event);}return R.josa(R.names[R.ids.indexOf(species)],'이','가')+' 숲 입구에 찾아왔어요.';}
function welcome(F,s,species){summon(F,s,species);const v=s.recruitment.visitor;v.ready=true;const p=F.Recruitment.settle(s,F.event);p.active=true;return F.Recruitment.josa(p.name,'이','가')+' 바로 정원에 들어왔어요.';}
function dismiss(F,s){if(!s.recruitment?.visitor)throw Error('기다리는 손님이 없어요.');F.Recruitment.defer(s,F.event);return '입구의 손님을 돌려보냈어요.';}
// unlocks
function fillLake(F,s){if(!F.World.areaOpen(s,'lakeshore'))throw Error('호수 물가가 아직 열리지 않았어요.');const n=F.World.fillLake(s);if(n===0)throw Error('지금은 더 채울 게 없어요(겨울이거나 이미 가득해요).');return '호수에 연꽃과 물가 이웃을 '+n+'개 채웠어요.';}
function openLake(F,s){if(!F.World.openLake(s))throw Error('호수 물가는 이미 열려 있어요.');return '숲 동쪽에 물가가 열렸어요.';}
function openCreek(F,s){
 const W=F.World;
 if(W.streamPreviewOpen(s))throw Error('시냇가는 이미 열려 있어요.');
 W.openLake(s);
 if(!W.southOpen(s)&&!F.Shelter.discoverSouth(s,F.event,{skipTime:true}))
  throw Error('남쪽 숲에 바위쉼터를 둘 자리가 없어요.');
 s.world.creekDiscovered??=false;
 F.discoverCreek(s,{admin:true});
 return '시냇가를 열었어요.';
}
const AREA_NAMES=Object.freeze({lakeshore:'동쪽 호수',south:'남쪽 숲',creek:'시냇가',meadow:'바람 들판',lower:World.REGION_NAMES.lower});
function settleClosedAreas(F,s,next){
 const W=F.World,oldBox=W.accessTravelBounds(s),box=W.accessTravelBounds(next);
 const lakeClosed=W.areaOpen(s,'lakeshore')&&!W.areaOpen(next,'lakeshore');
 if(!lakeClosed&&oldBox.x1===box.x1&&oldBox.y0===box.y0&&oldBox.y1===box.y1)return;
 const outside=q=>q&&Number.isFinite(q.x)&&Number.isFinite(q.y)&&(!W.inside(next,q,box)||!W.travelSite(next,q));
 const walk=W.accessTravel(next);
 const lowerClosed=W.areaOpen(s,'lower')&&!W.areaOpen(next,'lower');
 const candidates=[];
 for(let y=walk.y0+.07;y<walk.y1-.03;y+=.09)
  for(let x=walk.x0+.07;x<walk.x1-.03;x+=.11)candidates.push({x,y});
 if(!W.areaOpen(next,'lakeshore'))F.Swim.cancel(next);
 const visit=next.recruitment?.visitor;
 if(outside(visit?.pet)||outside(visit?.journey?.goal))F.Recruitment.defer(next,F.event);
 for(const session of [...next.social.sessions])if(outside(session.seat))F.Social.cancel(next,session.ids[0]);
 for(const p of next.individuals){
  const r=p.stroll,goal=W.strollGoal(s,r);
  const lostStroll=outside(r)||outside(goal)||r?.windMeadow&&!W.areaOpen(next,'meadow')||lowerClosed&&r?.areaVisit==='lower'||
   r?.creek&&!W.areaOpen(next,'creek')||r?.south&&!W.areaOpen(next,'south')||
   (r?.lake||r?.ice||r?.board)&&!W.areaOpen(next,'lakeshore');
  if(lostStroll){F.Objects.release(next,p,'interrupt');delete p.stroll;p.nextObjectChoice=next.worldTick;}
  const facility=F.Shelter.facility(next,p.shelterRequest?.facilityId??p.shelter?.facilityId);
  const object=F.Objects.patch(next,p.objectTask?.object);
  if(outside(p.objectTask)||outside(object)||outside(facility)||
   lowerClosed&&(F.BambooGrove.isLog(p.objectTask?.object)||F.BambooGrove.isShoot(p.objectTask?.object))){
   F.Objects.release(next,p,'layout');delete p.shelterRequest;delete p.walkPlan;
   if(outside(facility))F.Shelter.release(p,next.worldTick);
   if(next.shelters.nextGuest===p.id)delete next.shelters.nextGuest;
  }
  if(lostStroll||p.walkPlan?.pts?.some(outside)||outside({x:p.walkPlan?.tx,y:p.walkPlan?.ty}))delete p.walkPlan;
  if(outside(p.creekRouteChange?.point))delete p.creekRouteChange;
  if(outside(p.guideTo))delete p.guideTo;
  if(lostStroll||outside(p.motion?.destination)||p.motion?.path?.some(outside))delete p.motion;
  if(!outside(p))continue;
  if(!p.active){Object.assign(p,{x:.5,y:.55});delete p.motion;continue;}
  // A mounted friend keeps its status but needs a dry anchor on the part of the map that is open.
  const mounted=p.mounted;
  if(mounted)p.mounted=false;
  const ordered=candidates.map(q=>[F.Space.distance(p,q),q]).sort((a,b)=>a[0]-b[0]);
  const landing=ordered.find(([,q])=>F.Space.placement(next,p.id,q,false).ok)?.[1];
  if(!landing)throw Error('친구가 돌아갈 빈자리가 생기면 구역을 닫을 수 있어요.');
  F.relocate(next,p.id,landing);
  p.mounted=mounted;
 }
}
function area(F,s,id,on){
 const W=F.World,index=W.ADMIN_AREAS.indexOf(id);
 if(index<0||typeof on!=='boolean')throw Error('관리자 구역 설정을 확인해 주세요.');
 if(on&&!W.areaReady(s,id))throw Error(AREA_NAMES[W.ADMIN_AREAS[index-1]]+'부터 열어 주세요.');
 const next=F.copyForTick(s),closed=new Set(next.world.adminClosedAreas??[]);
 if(on){
  closed.delete(id);
  next.world.adminClosedAreas=[...closed];
  if(id==='lakeshore')W.openLake(next);
  if(id==='south'&&!W.southOpen(next)){
   next.world.creekDiscovered??=false;
   if(!F.Shelter.discoverSouth(next,F.event,{skipTime:true}))throw Error('남쪽 숲에 바위쉼터를 둘 자리가 없어요.');
  }
  if(id==='creek'&&!W.streamPreviewOpen(next)){next.world.creekDiscovered??=false;F.discoverCreek(next,{admin:true});}
  if(id==='meadow')next.world.southScrollPreview=true;
  if(id==='lower'){
   if(!next.world.lowerScrollPreview)F.remapNorthJournal(next);
   next.world.lowerScrollPreview=true;W.BambooFerns.seed(next);
  }
 }else if(W.areaOpen(s,id))closed.add(id);
 if(closed.size)next.world.adminClosedAreas=W.ADMIN_AREAS.filter(key=>closed.has(key));
 else delete next.world.adminClosedAreas;
 if(!on)settleClosedAreas(F,s,next);
 if(on&&id==='meadow')F.ensureFortress(next);
 if(on&&id==='lower'){
  F.BambooGrove.seedBenches(next);
  F.BambooGrove.spawnShoots(next,()=>F.bambooFootprints(next));
 }
 F.valid(next);
 Object.assign(s,next);
 if(on&&id==='meadow'&&!W.streamCrossings(s).length)return '바람 들판을 열었어요. 징검다리를 놓으면 친구가 건널 수 있어요.';
 return AREA_NAMES[id]+' 구역을 '+(on?'열었어요.':'닫았어요.');
}
function southScrollPreview(F,s,open){
 if(typeof open!=='boolean')throw Error('남쪽 숲길 설정을 확인해 주세요.');
 // Once the meadow has a customized layout, closing it must preserve ownership.
 if(s.world.fortressRuins||s.world.meadowRuin||s.world.meadowPuddles||s.world.silvergrassPlants||s.world.silvergrassReplanted||F.Trees.all(s).some(t=>F.World.inside(s,t,F.World.meadowTreeBounds)))
  return area(F,s,'meadow',open);
 if(open&&!F.World.streamPreviewOpen(s))throw Error('먼저 시냇가를 열어 주세요.');
 if(open){
  s.world.southScrollPreview=true;
  F.ensureFortress(s);
  return F.World.streamCrossings(s).length?'남쪽 숲길을 열었어요. 시냇가 아래로 내려가 보세요.':
   '남쪽 숲길을 열었어요. 징검다리를 놓으면 친구도 시냇가를 건널 수 있어요.';
 }
 if(!F.World.southScrollOpen(s))return '남쪽 숲길을 닫았어요.';
 const next=F.copyForTick(s);
 delete next.world.southScrollPreview;
 settleClosedAreas(F,s,next);
 Object.assign(s,next);
 return '남쪽 숲길을 닫았어요.';
}
function unlockShelter(F,s){F.Shelter.init?.(s);s.shelters.unlocked=true;return '쉼터를 더 지을 수 있어요.';}
function unlockObjects(F,s){for(const m of Object.values(s.objects.upgrades))m.unlocked=3;return '샘터·이끼·낙엽 자리 넓히기를 3단계까지 열었어요.';}
// objects
function spring(F,s,full){const cap=F.Objects.capacity(s,'spring'),next=full?cap:0,d=next-s.spring.water;s.spring.water=next;s.ledger.admin=(s.ledger.admin||0)+d;return full?'샘터를 가득 채웠어요.':'샘터를 비웠어요.';}
// 1.2.1 (user: "낙엽자리 관리자 기능 직관적이지 않음"): these used to raise the spot only up to 10 leaves / 30 compost, so a
// second press did nothing. They now add, up to the spot's capacity, and floorLeaves drops leaves on the forest floor the
// way the wind does (sector and floor limits kept), which is where friends find most leaves now.
function compost(F,s){const z=s.patches.find(p=>p.id==='litter'),room=Math.max(0,F.Objects.capacity(s,'litter')-z.O-z.U),n=Math.min(30,room);if(n<=0)throw Error('낙엽 자리가 가득 찼어요.');z.U+=n;return '낙엽 자리에 거름을 '+Math.round(n)+'만큼 더했어요.';}
function leaves(F,s){const z=s.patches.find(p=>p.id==='litter'),room=Math.max(0,F.Objects.capacity(s,'litter')-z.O-z.U),n=Math.floor(Math.min(10,room));if(n<=0)throw Error('낙엽 자리가 가득 찼어요.');z.O+=n;return '낙엽 자리에 낙엽 '+n+'장을 더했어요.';}
function floorLeaves(F,s){const L=F.Litter;L.init?.(s);const N=L.COLS*L.ROWS;let n=0;
 for(let k=0;k<60&&n<10;k++){if(L.floor(s)+1>L.cap(s))break;const i=(s.worldTick*7+k*11)%N;if(L.sectorRaw(s,i)+1>L.SECTOR)continue;const pile=L.piles(s).find(p=>p.sector===i),q=pile||L.spot(s,i,16);if(!q)continue;L.land(s,i,q);s.objects.ledger.leafInput+=1;n++;}
 if(!n)throw Error('숲 바닥에 낙엽을 더 놓을 자리가 없어요.');return '숲 바닥에 낙엽 '+n+'장을 떨어뜨렸어요.';}
// small neighbours: send every group home except the porter ants (they may be carrying a real leaf)
function clearCreatures(F,s){const c=s.objects?.creatures;if(!c)throw Error('작은 이웃 기록이 없어요.');const n=c.groups.length;c.groups=c.groups.filter(g=>g.kind==='ant');return '작은 이웃 '+(n-c.groups.length)+'무리를 돌려보냈어요(짐꾼개미는 남겨요).';}
// ----- 1.2.0 관리자 모드 패널 (user: "관리자 모드 따로보고 인게임모드 병렬로") -----
const one=(s,id)=>{const p=s.individuals.find(q=>q.id===id&&q.active);if(!p)throw Error('친구를 찾지 못했어요.');return p;};
// a friend's value straight from a slider: water (B, booked in the water ledger), nutrition, energy (% of the friend's pool), level
function set(F,s,id,key,value){const list=id==='all'?s.individuals.filter(p=>p.active):[one(s,id)];if(!list.length)throw Error('친구를 찾지 못했어요.');const v=Number(value);if(!Number.isFinite(v))throw Error('값을 확인해 주세요.');
 const name={B:'수분',nutrition:'영양',energy:'기운',level:'레벨'}[key];if(!name)throw Error('바꿀 수 없는 값이에요.');
 for(const p of list){if(key==='B')water(s,p,clamp(Math.round(v)));else if(key==='nutrition')p.nutrition=clamp(Math.round(v));else if(key==='energy'){p.energy=clamp(Math.round(v));p.mood=p.energy;p.moodSync=p.mood;}else{const lv=Math.round(v);if(lv<1||lv>F.LEVELS.length)throw Error('레벨을 고를 수 없어요.');p.xp=F.LEVELS[lv-1];p.growthSeconds=0;}p.nextObjectChoice=s.worldTick;}
 return (id==='all'?'정원 친구 모두':list[0].name)+' '+name+'을 '+(key==='level'?'Lv.'+Math.round(v):Math.round(v))+(key==='level'?'로':'')+' 맞췄어요.';}
function skillReady(F,s,id){const list=id==='all'?s.individuals.filter(p=>p.active):[one(s,id)];for(const p of list){p.skillRest={};p.nextObjectChoice=s.worldTick;}return (id==='all'?'정원 친구 모두':list[0].name)+' 고유 스킬 대기 시간을 없앴어요.';}
// small neighbours called on purpose (the arrival conditions are skipped; the creature rules apply from the next second)
const CALL={mite:'잎응애',mealy:'솜깍지',keeper:'잎지기',lady:'점박이',gnat:'뿌리날파리',soilmite:'흙지기',spring:'톡토기',ant:'짐꾼개미'};
function creature(F,s,kind,id){const C=F.Creatures,st=s.objects?.creatures;if(!st||!CALL[kind])throw Error('부를 수 없는 이웃이에요.');const G=st.groups,base={since:s.worldTick,bad:0,lastWork:s.worldTick,carry:null},pests=['mite','gnat','mealy'];
 if(pests.includes(kind)){const on=new Set(G.filter(g=>pests.includes(g.kind)).map(g=>g.kind));if(!on.has(kind)&&on.size>=2)throw Error('해충은 한 번에 두 종류까지만 머물러요. 생물 탭에서 돌려보낸 뒤 불러 주세요.');}
 if(['mite','mealy','keeper','lady'].includes(kind)){const p=one(s,id);if(G.some(g=>g.kind===kind&&g.host===p.id))throw Error(p.name+'에게는 이미 '+CALL[kind]+'가 있어요.');
  if(kind==='mite'||kind==='mealy')C.arrive(s,{kind,host:p.id});else G.push({id:'cr:'+st.nextId++,kind,host:p.id,...base,eaten:0,...(kind==='lady'?{stage:'adult'}:{})});st.seen[kind]=1;return p.name+' 잎에 '+CALL[kind]+'를 불렀어요.';}
 if(kind==='gnat'||kind==='soilmite'){if(G.some(g=>g.kind===kind&&g.site==='litter'))throw Error('낙엽 자리에 이미 '+CALL[kind]+'가 있어요.');if(kind==='gnat')C.arrive(s,{kind,site:'litter'});else G.push({id:'cr:'+st.nextId++,kind,site:'litter',...base,eaten:0});st.seen[kind]=1;return '낙엽 자리에 '+CALL[kind]+'를 불렀어요.';}
 /* 1.2.3: the engine's kind is 'springtail' (the button key is 'spring'); passing 'spring' made the save check fail with "작은 이웃 기록을 확인해 주세요" */if(kind==='spring'){if(G.filter(g=>g.kind==='springtail').length>=2)throw Error('톡토기는 두 무리까지 머물러요. 생물 탭에서 돌려보낸 뒤 불러 주세요.');const L=F.Litter,pile=L?.piles?.(s).find(z=>!G.some(g=>g.kind==='springtail'&&g.pile===z.id));if(!pile)throw Error('톡토기가 머물 낙엽 더미가 없어요.');C.arrive(s,{kind:'springtail',pile:pile.id});return '낙엽 더미에 톡토기를 불렀어요.';}
 const p=one(s,id);if(p.species!=='ridley')throw Error('짐꾼개미는 리들리 곁에만 둥지를 틀어요.');if(G.some(g=>g.kind==='ant'&&g.host===p.id))throw Error(p.name+' 곁에는 이미 개미 둥지가 있어요.');const q=C.nestSpot(s,p);if(!q)throw Error('둥지를 틀 빈자리가 없어요.');
 G.push({id:'cr:'+st.nextId++,kind:'ant',...base,nest:q,host:p.id,away:0,hungry:0});st.antLast=s.worldTick;st.seen.ant=1;return p.name+' 곁에 짐꾼개미 둥지를 불렀어요.';}
// 1.2.6 스킬 보기 (user: "친구 항목에서 해당 케릭터의 스킬 연출 볼 수 있게 스킬 사용 키"): puts in place what the friend's skill works on
// (soil water, loose leaves, pests on a friend nearby, rain, nest water and a thirsty friend) and starts the skill now; it then runs
// as in play. Water a tool adds is booked in ledger.admin, leaves in ledger.leafInput.
function skillShow(F,s,id){const S=typeof module==='object'?require('./skills.js'):globalThis.ForestSkills,V=typeof module==='object'?require('./vitals.js'):globalThis.ForestVitals,p=one(s,id),Sh=F.Shelter,O=F.Objects,dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
 if(!p||!p.active)throw Error('정원에 있는 친구를 골라 주세요.');if(Sh.inside(s,p)||p.shelter?.facilityId)throw Error(p.name+' — 쉼터 밖에 있을 때 눌러 주세요.');
 const near=r=>s.individuals.filter(q=>q.id!==p.id&&q.active&&!q.mounted&&!Sh.inside(s,q)&&!q.shelter?.facilityId&&dist(q,p)<r).sort((a,b)=>dist(a,p)-dist(b,p))[0];
 const free=q=>{O.release(s,q,'interrupt');q.action='wander';q.target=null;q.actionSeconds=0;delete q.walkPlan;delete q.stroll;delete q.sleepHere;delete q.braceHere;delete q.objectWait;q.nextObjectChoice=s.worldTick+60;};
 if(p.species==='madi'){
  if(p.skill)throw Error('마디가 이미 친구를 돌보고 있어요.');
  free(p);
  if(!S.force(s,p))throw Error('마디가 깨어 있을 때 주변에 춥거나 더운 친구가 있어야 해요.');
  return p.name+' · 친구의 온도를 돌보러 가요.';
 }
 const solo=()=>{if(!S.well(s,p))throw Error(p.name+' — '+(p.species==='dico'?'큰비·강풍이거나 수분·영양·기운이 낮으면':'밤·큰비·강풍이거나 수분·영양·기운이 낮으면')+' 스킬을 쓰지 않아요.');free(p);};
 if(p.species==='bosong'){solo();if(!S.soilSpots(s,p).length){const z=s.patches.filter(z=>z.id!=='shelter'&&z.cap>0&&dist(z,p)<S.SK.dig.soil).sort((a,b)=>dist(a,p)-dist(b,p))[0];if(!z)throw Error('베이치 둘레(0.8 안)에 흙이 있는 사물이 없어요.');const add=Math.max(0,Math.min(z.cap,S.SK.dig.minS+2)-z.S);z.S+=add;s.ledger.admin=(s.ledger.admin||0)+add;}
  if(S.puddles(s).length>=S.SK.dig.max)throw Error('웅덩이가 이미 두 개예요. 잠시 뒤 다시 눌러 주세요.');if(!S.force(s,p))throw Error('웅덩이를 만들 자리로 가는 길이 없어요.');return p.name+' · 숨은 물을 찾으러 가요.';}
 if(p.species==='jureong'){solo();const L=F.Litter;if(!S.force(s,p)){for(let k=0;k<3;k++){const q={x:p.x+.07+.035*k,y:p.y+.05};if(L.floor(s)+1>L.cap(s))break;const i=L.sectorOf(q);if(L.sectorRaw(s,i)+1>L.SECTOR||!F.Space.walkable(s,q,p.id))continue;L.land(s,i,q);s.objects.ledger.leafInput+=1;}if(!S.force(s,p))throw Error('코로나 둘레에 긁어모을 낙엽을 놓을 자리가 없어요.');}return p.name+' · 흩어진 낙엽을 긁어모으러 가요.';}
 if(p.species==='ridley'){solo();const reach=S.lv(p,'brush','reach'),r=s.individuals.filter(q=>q.id!==p.id&&q.active&&!q.mounted&&!Sh.inside(s,q)&&!q.shelter?.facilityId&&dist(q,p)<reach&&F.Space.route(s,p,S.side(s,p,q))).sort((a,b)=>dist(a,p)-dist(b,p))[0];if(!r)throw Error('리들리 곁(0.4 안)에 갈 수 있는 친구가 있어야 해요.');const G=s.objects.creatures.groups;let g=G.find(g=>['mite','mealy'].includes(g.kind)&&g.host===r.id);
  if(!g){for(const kind of ['mite','mealy']){try{creature(F,s,kind,r.id);g=G.find(g=>g.kind===kind&&g.host===r.id);break;}catch(e){}}}if(!g)throw Error('해충이 두 종류 머물고 있어 부를 수 없어요. 생물 탭에서 돌려보낸 뒤 눌러 주세요.');g.density=Math.max(g.density,S.SK.brush.min+15);
  free(r);if(!S.force(s,p))throw Error(r.name+' 곁으로 가는 길이 없어요.');return p.name+' · '+r.name+'의 잎을 털어 주러 가요.';}
 if(p.species==='bonbon'){solo();const o=O.option(s,p,'moss','moss','free',true);if(o.fail){/* the moss is taken: stand beside it instead (the skill works within 0.2 of the moss) */const m=s.patches.find(z=>z.id==='moss');const q=m&&[[.12,.03],[-.12,.03],[0,.1],[.1,-.06],[-.1,-.06]].map(([dx,dy])=>({x:m.x+dx,y:m.y+dy})).find(q=>F.Space.walkable(s,q,p.id)&&F.Space.route(s,p,q,p.id));if(!q)throw Error('이끼 곁으로 갈 길이 없어요.');p.stroll={x:q.x,y:q.y,since:s.worldTick,deadline:s.worldTick+60,linger:40};p.action='wander';return p.name+' · 이끼 곁으로 가요. 이끼 곁에 있으면 둘레 친구 잎에 물안개가 퍼져요.';}p.objectTask={...o,serial:s.objects.nextSession++,since:s.worldTick,grade:2,remaining:40,stalled:0,deadline:s.worldTick+Math.max(10,Math.min(240,Math.ceil(o.travelSeconds)+10))};p.action='rest';p.target='moss';return p.name+' · 이끼로 가요. 이끼 곁에 있으면 둘레 친구 잎에 물안개가 퍼져요.';}
 if(p.species==='neolbi'||p.species==='superbum'){/* 1.2.9: 엘레판's umbrella only opens for a friend the social rules accept (measured the way they measure, 0.35 on the world scale, with a seat under the leaf that is reachable and not by wet moss); it used to pick the nearest friend by plain distance and say 'opens the umbrella' when nothing could happen */
  const Sp=F.Space,So=F.Social,ok=q=>{if(Sp.distance(q,p)>=.33)return false;const seat=So.restPoint?.(s,[p],q);return !!seat&&!s.patches.some(z=>Sp.distance(z,seat)<.1&&(z.S/z.cap>=.4||z.W>=1))&&!!Sp.route(s,q,seat);};
  const r=p.species==='neolbi'?s.individuals.filter(q=>q.id!==p.id&&q.active&&!q.mounted&&!Sh.inside(s,q)&&!q.shelter?.facilityId&&ok(q)).sort((a,b)=>dist(a,p)-dist(b,p))[0]:near(.6);if(!r)throw Error(p.species==='neolbi'?p.name+' 곁(0.33 안)에 우산 아래로 갈 수 있는 친구가 있어야 해요. 젖은 이끼 곁이면 우산을 펴지 않아요.':p.name+' 곁에 친구가 있어야 해요.');
  if(p.species==='neolbi'){if(!['rain','snow'].includes(s.weather.kind))weather(F,s,'drizzle');}
  else{const need=Math.max(0,15-p.V);if(need>0){const n=F.Social.credit(p,need,'other');s.ledger.admin=(s.ledger.admin||0)+n;}const lo=V.band(r).warnLo;if(r.B>=lo)water(s,r,Math.max(5,lo-6));}
  for(const q of [p,r]){free(q);delete q.socialUntil;}for(const k of Object.keys(s.social.cooldowns))if(k.includes(p.id))delete s.social.cooldowns[k];
  return p.species==='neolbi'?p.name+' · '+r.name+'에게 잎 우산을 펴요.':p.name+' · 목마른 '+r.name+'에게 둥지 물을 나눠 주러 가요.';}
 throw Error(p.name+'에게는 고유 스킬이 없어요.');}
function rockSun(F,s,full){const z=s.patches.find(p=>p.id==='rock');if(!z)throw Error('햇살 바위가 없어요.');z.sun=full?100:0;return full?'햇살 바위에 볕을 가득 채웠어요.':'햇살 바위의 볕을 비웠어요.';}
function climateAuto(F,s){delete s.environment.climateMode;delete s.environment.pendingClimate;return '기후가 다시 계절마다 바뀌어요.';}
// fireflies right away: the first summer night, clear and calm, and the fireflies out
function fireflies(F,s){if(!F.World.areaOpen(s,'lakeshore'))throw Error('호수 물가가 아직 열리지 않았어요.');const E=F.Environment;if(E.season(s)!=='summer')season(F,s,1);time(F,s,'night');weather(F,s,'sun');s.world.lake.fx??={};s.world.lake.fx.fire={night:Math.floor((s.worldTick-620)/1200),on:true,seen:false};return '여름 밤으로 옮기고 반딧불을 띄웠어요.';}
const ACTIONS=Object.freeze({skillShow,time,advance,season,weather,wind,intensity,climate,climateAuto,level,resetLevels,stats,set,skillReady,summon,welcome,dismiss,openLake,openCreek,southScrollPreview,area,fillLake,fireflies,unlockShelter,unlockObjects,spring,compost,leaves,floorLeaves,rockSun,creature,clearCreatures});
function run(F,s,name,...args){const fn=ACTIONS[name];if(!fn)throw Error('알 수 없는 관리자 기능이에요.');const msg=fn(F,s,...args);F.event(s,'admin','관리자 · '+msg);return msg;}
const RAIN_MOTIONS=Object.freeze({
 rainLook:'웅덩이 살펴보기',rainSolo:'혼자 물장구',rainPair:'함께 물장구',rainShake:'잎 물방울 털기'
});
const MOTIONS=Object.freeze({
 sunlight:'햇볕 획득',leafCondition:'잎 상태 보기',mend:'잎 수선',
 madiWarmth:'마디 온기',madiWind:'마디 산들바람',madiShelfBack:'마디 돌선반 뒷모습',
 appearance:'모습 보기',walk:'함께 산책',dance:'빙글빙글 춤추기',chat:'느티나무 아래 수다',fish:'수양버들 아래 송사리 보기',
 spore:'포자낭 맺히기',perch:'나무 착생과 수태 이불',willowPerch:'수양버들 착생',generation:'포자 채집·심기와 2세',swim:'마리아와 함께 수영',
 ...RAIN_MOTIONS
});
function rainPreview(F,kind,species,name,reducedMotion){
 const Rain=typeof module==='object'?require('./after-rain.js'):globalThis.ForestAfterRain;
 const V=typeof module==='object'?require('./vitals.js'):globalThis.ForestVitals;
 const s=F.create(0,1),p=s.individuals[0],Sh=F.Shelter;
 const looking=kind==='rainLook',shaking=kind==='rainShake';
 s.started=true;s.settings.reducedMotion=reducedMotion;s.environment.tutorialDone=true;s.recruitment.nextAttempt=1e9;
 F.World.openLake(s);s.worldTick=7200;Sh.discoverSouth(s);s.worldTick=7210;
 const until=s.worldTick+20,rainEnd=s.worldTick-15;
 Object.assign(s.weather,{kind:'cloud',remaining:150,wind:8,intensity:0,transition:0,rainEpoch:1,lastRainEnd:rainEnd,lastRainEpoch:1});
 Object.assign(s.environment,{windFrom:8,windTarget:8,precipFrom:{rain:0,snow:0}});
 Object.assign(p,{id:'preview-rain-lead',species,name,xp:150,visualStage:3,nutrition:65,energy:82,mood:82,
  nextObjectChoice:looking||shaking||kind==='rainPair'?until:s.worldTick});
 p.B=V.band(p).mid;
 let point,friend=null;
 if(shaking){
  // Start at a real shelter seat and let the normal exit stamp the leaf shake.
  const hut=s.shelters.facilities.find(f=>Sh.seat(s,f,p));
  if(!hut)throw Error('친구가 나올 쉼터 자리를 찾지 못했어요.');
  const seat=Sh.seat(s,hut,p);
  Object.assign(p,seat,{wetFilm:.35,shelter:{...seat,phase:'restingInside',facilityId:hut.id,
   revision:hut.revision,units:Sh.units(p),since:rainEnd}});
  point=Sh.safeExit(s,p,F.Space);
  if(!point)throw Error('친구가 걸어 나올 자리를 찾지 못했어요.');
  Object.assign(p.shelter,{phase:'exiting',exitPoint:point});
 }else{
  let pool;
  if(looking){
   s.weather.afterRainPlayedAt=rainEnd;
   const rock=s.patches.find(z=>z.id==='rock');
   Object.assign(rock,{rainPocket:.52,rainEpoch:1});
   p.skillRest={rake:until};
   pool=Rain.rainPool(s,rock);
  }else{
   s.world.groundPuddles={'south-west':{rainPocket:.88,rainEpoch:1}};
   pool=Rain.groundPools(s)[0];
  }
  if(!pool)throw Error('미리 볼 웅덩이를 만들지 못했어요.');
  point=pool.point;
  Object.assign(p,{x:point.x-(looking?.125:kind==='rainPair'?.062:.080),y:point.y+.012});
  if(kind==='rainPair'){
   const other=species==='bonbon'?'ridley':'bonbon',otherName=F.SPECIES.find(([id])=>id===other)[1];
   // Both actors are present during the first approach. Only the after-rain activity is due.
   Object.assign(p,{socialUntil:until,skillRest:{climate:until,rake:until}});
   friend={...F.clone(p),id:'preview-rain-friend',species:other,name:otherName,nextObjectChoice:until,y:point.y+.006};
   friend.B=V.band(friend).mid;
   friend.x=point.x+.095;
   s.individuals.push(friend);
  }
 }
 const reaction=()=>looking?Rain.glance(s,p):shaking?Rain.shake(s,p):Rain.outing(s);
 let elapsed=0,seen=false,done=false;
 return {state:s,kind,species,point:{x:point.x-(looking?.055:0),y:point.y-.05},time:0,
  update(dt){
   this.time+=dt;elapsed+=dt;
   while(!done&&elapsed>=1){
    elapsed--;F.step(s);
    const active=reaction()!=null;
    if(active)seen=true;
    done=s.worldTick>=until||(seen&&!active);
   }
  },
  status(){
   if(looking)return seen?'가까운 웅덩이를 살폈어요.':'웅덩이 가까이에 있어요.';
   if(shaking)return seen?'쉼터를 나와 잎에 남은 물방울을 털어요.':'쉼터 밖으로 걸어 나와요.';
   const outing=Rain.outing(s);
   if(done){
    const event=s.events.find(e=>e.type==='after-rain');
    if(event?.companion&&friend)return '함께 물장구를 마쳤어요. 친밀도 +'+F.Objects.affinity(s,p,friend);
    return event?'물장구를 마쳤어요.':'장면이 끝났어요.';
   }
   if(outing?.replyAt!=null)return '친구가 물장구에 응답했어요.';
   if(outing?.paired&&outing.started===null)return '두 친구가 웅덩이 가장자리로 다가가요.';
   if(outing?.replyMoving)return '친구가 물가로 다가와요.';
   if(outing?.started!=null)return '웅덩이에서 물장구를 쳐요.';
   return '웅덩이 쪽으로 걸어가요.';
  },
  nextLabel(){return '';},next(){}
 };
}
function swimPreview(F,species,reducedMotion){
 const s=F.create(0,2),maria=s.individuals[0];
 s.started=true;s.worldTick=3709;s.environment.tutorialDone=true;s.settings.reducedMotion=reducedMotion;
 F.World.openLake(s);
 Object.assign(s.weather,{kind:'sun',wind:3,intensity:0,remaining:180,transition:0});
 Object.assign(s.climate,{T:60,L:50});
 const shore=F.World.nearShore(s,{x:1.46,y:.67});
 Object.assign(maria,{...shore,id:'preview-maria',name:'마리아',species:'maria',x:shore.x-.10,y:shore.y-.02,
  B:46,nutrition:65,energy:70,nextObjectChoice:9999,xp:150,visualStage:3});
 const id=species==='maria'?'ridley':species,name=F.SPECIES.find(row=>row[0]===id)[1];
 const buddy={...F.clone(maria),id:'preview-swim-buddy',species:id,name,x:shore.x-.032,y:shore.y+.105,B:45,xp:0,visualStage:0};
 s.individuals.push(buddy);F.step(s);
 let elapsed=0,done=false;
 return {state:s,kind:'swim',species,point:{x:shore.x+.13,y:shore.y},time:0,
  update(dt){this.time+=dt;elapsed+=dt;while(!done&&elapsed>=1){
   elapsed--;F.step(s);done=!s.world.lake.swim;
  }},
  status(){return F.Swim.reason(s,maria)||'수영을 마쳤어요.';},nextLabel(){return '';},next(){}
 };
}
function madiPreview(F,kind,reducedMotion){
 const K=typeof module==='object'?require('./skills.js'):globalThis.ForestSkills;
 const V=typeof module==='object'?require('./vitals.js'):globalThis.ForestVitals;
 const s=F.create(0,18),p=s.individuals[0];
 s.started=true;s.settings.reducedMotion=reducedMotion;s.environment.tutorialDone=true;
 F.World.openLake(s);s.worldTick=7199;F.step(s);F.Shelter.discoverSouth(s);s.worldTick=7380;
 Object.assign(s.weather,{kind:'sun',wind:4,intensity:0,remaining:200,transition:0});
 s.climate.T=kind==='madiWarmth'?24:kind==='madiWind'?79:55;
 Object.assign(p,{id:'preview-madi',species:'madi',name:'마디',x:.42,y:.74,
  xp:150,visualStage:3,B:60,nutrition:65,energy:75,mood:75,motion:null,objectTask:null,stroll:null,
  action:'wander',target:null,actionSeconds:0,shelter:{phase:'outside',since:0}});
 const friend={...F.clone(p),id:'preview-madi-friend',species:'ridley',name:'리들리',x:.57,y:.71,energy:61,mood:61};
 s.individuals.push(friend);
 if(kind==='madiShelfBack'){
  const shelf=F.World.stoneShelf(s);
  for(const [i,q] of [p,friend].entries()){
   const point=F.World.shelfSeat(shelf,i+1);
   Object.assign(q,point,{stroll:{...point,shelf:i+1,since:s.worldTick,
    arrivedAt:s.worldTick,deadline:s.worldTick+60,linger:28}});
  }
  return {state:s,kind,species:'madi',point:{x:shelf.x,y:shelf.y-.09},time:0,
   update(dt){this.time+=dt;},status(){return '마디와 리들리가 돌선반에 나란히 앉아 있어요.';},
   nextLabel(){return '';},next(){}
  };
 }
 const Warm=typeof module==='object'?require('./warm-stone.js'):globalThis.ForestWarmStone;
 const busy=new Set();
 let elapsed=0;
 K.force(s,p);
 return {state:s,kind,species:'madi',point:{x:.5,y:.69},time:0,
  update(dt){this.time+=dt;elapsed+=dt;while(elapsed>=1&&(p.skill||friend.warmVisit||Warm.list(s).length)){
   elapsed--;s.worldTick++;
   Warm.prune(s,null,busy);
   p.motion={...(K.act(s,p)||{kind:'idle',distance:0}),tick:s.worldTick};
   friend.motion={...(K.act(s,friend)||{kind:'idle',distance:0}),tick:s.worldTick};
  }},
  status(){return (K.status(s,p)||'친구에게 온도 도움을 전했어요.')+' · 친구 온도 '+V.temperature(s,friend).value;},
  nextLabel(){return '';},next(){}
 };
}
function motionPreview(F,kind,species,reducedMotion=false){
 const name=F.SPECIES.find(([id])=>id===species)?.[1];
 if(!name||!Object.hasOwn(MOTIONS,kind))throw Error('미리 볼 친구와 모션을 골라 주세요.');
 if(Object.hasOwn(RAIN_MOTIONS,kind))return rainPreview(F,kind,species,name,reducedMotion);
 if(kind==='swim')return swimPreview(F,species,reducedMotion);
 if(kind.startsWith('madi')){
  if(species!=='madi')throw Error('마디의 모션이에요.');
  return madiPreview(F,kind,reducedMotion);
 }
 const friends=typeof module==='object'?require('./friendship.js'):globalThis.ForestFriendship;
 const s=F.create(0,18),T=F.Trees,R=F.Recruitment,p=s.individuals[0];
 s.started=true;s.environment.tutorialDone=true;s.settings.reducedMotion=reducedMotion;
 s.recruitment.nextAttempt=1e9;
 F.World.openLake(s);s.worldTick=7199;F.step(s);F.Shelter.discoverSouth(s);s.worldTick=7380;
 const perch=kind==='perch'||kind==='willowPerch',meeting=['walk','dance','chat','fish'].includes(kind);
 weather(F,s,meeting?'cloud':'sun');
 if(meeting)s.climate.L=45;
 const treeType=kind==='fish'||kind==='willowPerch'?'willow':
  kind==='chat'||perch&&!T.fitsPerch('cherry-1',{species})?'zelkova':perch?'cherry':null;
 const tree=treeType&&{id:treeType+'-1',...(treeType==='willow'?{x:1.724,y:1.01}:{x:1.65,y:1.58})};
 if(tree){
  if(perch&&!T.fitsPerch(tree.id,{species}))throw Error('이 친구는 수양버들에 착생할 수 없어요.');
  F.layout(s,{[tree.id]:tree});
 }
 const shade=tree&&T.canopy(tree),entry=perch&&T.perchEntry(tree,s);
 const spot=perch?{x:entry.x,y:entry.y+.065}:shade?{x:shade.x-.14,y:shade.y+.01}:
  meeting?{x:1.10,y:.86}:{x:.40,y:.65};
 Object.assign(p,spot,{id:'preview-a',species,name,xp:150,visualStage:3,B:60,nutrition:65,energy:75,
  motion:null,action:'wander',target:null,actionSeconds:0,objectTask:null,stroll:null,
  nextObjectChoice:perch?0:s.worldTick+60,shelter:{phase:'outside',since:0}});
 if(kind==='sunlight'){
  p.motion={kind:'photo',distance:0};
  s.sunlight={balance:127,units:F.Sunlight.unitsPerCoin-16};
  let awarded=false;
  return {state:s,kind,species,point:spot,time:0,
   update(dt){
    this.time+=dt;
    if(this.time<.8||awarded)return;
    awarded=true;
    s.worldTick++;
    F.Sunlight.earn(s,[{id:p.id,grade:'good'}]);
   },
   status(){return awarded?'햇볕 +1 · 보유 햇볕 128':'햇볕을 쬐고 있어요';},
   nextLabel(){return '';},next(){}
  };
 }
 if(kind==='leafCondition'){
  const states=[['정상',60,60,0],['수분 부족',12,60,0],['영양 부족',60,12,0],['잎손상',60,60,8]];
  let i=0;
  return {state:s,kind,species,point:spot,time:0,
   update(dt){this.time+=dt;},status(){return states[i][0];},
   nextLabel(){return states[(i+1)%states.length][0]+' 보기';},
   next(){i=(i+1)%states.length;const [,B,nutrition,damage]=states[i];Object.assign(p,{B,nutrition,damage});}
  };
 }
 if(kind==='mend'){
  if(species!=='dico')throw Error('디코의 스킬이에요.');
  const S=typeof module==='object'?require('./skills.js'):globalThis.ForestSkills;
  const friend={...F.clone(p),id:'preview-mend-friend',species:'ridley',name:'리들리',
   x:p.x+.085,damage:12,motion:{kind:'idle',distance:0}};
  s.individuals.push(friend);
  let elapsed=0,done=false,young=false;
  const reset=()=>{
   delete p.skill;delete friend.skillHold;delete friend.mendedAt;
   Object.assign(p,spot,{xp:young?0:150,visualStage:young?0:3,motion:{kind:'idle',distance:0}});
   friend.damage=12;F.Leaf.update(friend);
   elapsed=0;done=!S.force(s,p);
  };
  reset();
  return {state:s,kind,species,point:{x:spot.x+.04,y:spot.y},time:0,
   update(dt){this.time+=dt;elapsed+=dt;while(elapsed>=1&&!done){elapsed--;s.worldTick++;
    p.motion=S.act(s,p)||{kind:'idle',distance:0};done=!p.skill;
   }},
   status(){const age=young?'어린 디코':'성체 디코',meter=Math.round(100-friend.damage);
    return done?age+' · 리들리 손상 88 → '+meter:age+' · '+S.status(s,p)+' · 손상 '+meter;
   },
   nextLabel(){return young?'성체 보기':'어린 모습 보기';},
   next(){young=!young;reset();}
  };
 }
 if(kind==='appearance')return {state:s,kind,species,point:spot,time:0,
  update(dt){this.time+=dt;},
  status(){return (p.visualStage===0?'어린 ':'성체 ')+name;},
  nextLabel(){return p.visualStage===0?'성체 보기':'어린 모습 보기';},
  next(){const young=p.visualStage!==0;p.visualStage=young?0:3;p.xp=young?0:150;}
 };
 const partner={...F.clone(p),id:'preview-b',species:species==='ridley'?'bosong':'ridley',
  name:species==='ridley'?'베이치':'리들리',active:meeting||kind==='spore',
  visualStage:kind==='spore'?0:3,xp:kind==='spore'?0:150,
  x:shade?shade.x+.14:spot.x+.30,y:spot.y};
 s.individuals.push(partner);
 const ids=[p.id,partner.id];
 if(kind==='fish')s.world.lake.life=[{id:'preview-fish',kind:'medaka',x:1.91,y:.84,born:s.worldTick}];
 if(meeting||kind==='spore'){
  const points=kind==='spore'?F.Objects.AFFINITY.close-1:3;
  const pair={ids,points,day:Math.floor(s.worldTick/F.Environment.DAY_SECONDS),today:1,last:s.worldTick-F.Objects.AFFINITY.interval};
  if(kind==='dance')pair.sporeHost=partner.id;
  s.objects.friendships={[JSON.stringify(ids)]:pair};
 }
 if(meeting){
  let roll=0;
  p.motion={kind:'idle',tick:s.worldTick};
  partner.motion={kind:'idle',tick:s.worldTick};
  if(friends.prepare(s,null,()=>kind==='dance'||roll++===0?0:.99).size!==2)
   throw Error('이 모션을 재생할 자리를 잡지 못했어요.');
  friends.tick(s);
 }
 if(perch){T.assignPerch(s,tree.id,p.id);p.sporeSac=partner.id;}
 if(kind==='generation'){p.sporeSac=partner.id;p.sporeSeconds=R.SPORE_SECONDS;}
 const point=tree?{x:tree.x,y:tree.y-.08}:meeting?{x:1.32,y:.80}:{x:.55,y:.60};
 let child=null,finished=false,elapsed=0;
 const preview={state:s,kind,species,point,time:0,
  update(dt){
   this.time+=dt;
   if(kind==='spore'&&this.time>=1&&!finished){F.Objects.awardAffinity(s,p,partner);finished=true;}
   if(finished||!perch&&!meeting)return;
   elapsed+=dt;
   if(elapsed<1)return;
   elapsed-=1;F.step(s);
   finished=meeting?!friends.busy(s,p.id):!!p.perchAfter&&!p.stroll?.perch;
  },
  status(){
   if(kind==='generation'){
    if(!child)return R.sporeStatus(p);
    const subject=R.josa(child.name,'이','가');
    return child.active?'어린 '+subject+' 새싹에서 걸어 나와 식구가 되었어요.':child.sprout?child.generation+'세 '+subject+' 새싹으로 돋았어요.':child.generation+'세 '+subject+' 친구 목록에서 기다려요.';
   }
   if(kind==='spore')return finished?'친밀도가 차서 '+name+'에게 포자낭이 맺혔어요.':'친밀도가 차면 정수리에 포자낭이 나타나요.';
   if(finished)return '재생이 끝났어요.';
   return friends.pose(s,p)?.text||F.Objects.reason(s,p)||MOTIONS[kind];
  },
  nextLabel(){return kind!=='generation'||child?.active?'':child?child.sprout?'새싹이 걸어 나오기':'정원에 들이기':p.sporeStored?'포자 심기':'포자 채집';},
  next(){
   if(!this.nextLabel())return;
   if(child){delete child.sprout;F.roster(s,child.id,true);}   // v2.40: 시연에서는 두 게임일을 기다리지 않는다
   else if(p.sporeStored)child=R.germinate(s,p.id,F.personality,F.event);
   else R.collectSpore(s,p.id);
  }
 };
 return preview;
}
return Object.freeze({ro,TIMES,SEASONS,WEATHER,WEATHER_INTENSITY,STATS,CALL,ACTIONS,run,MOTIONS,RAIN_MOTIONS,motionPreview,seasonPreview});
});
