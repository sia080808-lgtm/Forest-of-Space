const {test}=require('node:test');
const a=require('node:assert/strict');
const F=require('../../app/src/main/assets/web/engine');
const Admin=require('../../app/src/main/assets/web/admin');
const Today=require('../../app/src/main/assets/web/today');
const B=F.BambooGrove,L=F.Litter;

function grove(){
 const s=F.create(0,341);
 s.started=true;
 s.environment.tutorialDone=true;
 s.sunlight.balance=300;
 s.world.bambooTrailFound=true;/* 1.3.233: 대숲은 바람들판 다음에 열린다. 검사는 샛길을 이미 찾은 숲에서 시작한다. */
 F.unlockArea(s,'lower');
 return s;
}

function weatherBenches(kind){
 const s=grove(),p=s.individuals[0];
 s.worldTick=3980;s.recruitment.nextAttempt=1e9;
 F.layout(s,{[B.ROCK_BENCH]:{x:1.70,y:-1.11,flip:false}});
 const roof=B.benchSites(s).find(site=>site.id===B.EAVES);
 const hot=kind==='sun';
 Object.assign(s.weather,{kind:hot?'sun':'rain',intensity:hot?0:kind==='storm'?76:35,
  wind:kind==='storm'?58:8,remaining:240,transition:0});
 Object.assign(s.climate,{T:hot?78:61,L:hot?82:56});
 Object.assign(p,{x:roof.x+.245,y:roof.y+.084,B:56,Q:0,energy:85,nutrition:74,action:'wander',nextObjectChoice:0});
 return {s,p,roof};
}
function stepUntil(s,done,limit=40){
 for(let i=0;i<limit;i++){F.step(s);if(done())return true;}
 return false;
}

function readyForBench(s,kind,point,advance=24){
 s.worldTick+=advance;
 const p=s.individuals[0],rain=kind==='rain';
 Object.assign(s.weather,{kind:rain?'rain':'cloud',intensity:rain?35:0,wind:8,
  remaining:240,transition:0});
 Object.assign(s.climate,{T:61,L:56});
 Object.assign(p,{...point,B:56,Q:0,energy:85,nutrition:74,burden:0,wetFilm:0,wetRecovery:false,leafRecovery:false,
  action:'wander',shelter:{phase:'outside',since:s.worldTick},nextObjectChoice:0,areaWalkAfter:0});
 for(const k of ['motion','walkPlan','stroll','objectNeeds','objectTask','objectWait','heatSince','guideTo','skill','skillHold','shelterRequest'])delete p[k];
 return p;
}

function practiceEaves(){
 const {s,p,roof}=weatherBenches('rain'),start={x:roof.x+.245,y:roof.y+.084};
 for(let visit=1;visit<=3;visit++){
  if(visit>1)readyForBench(s,'rain',start);
  a.ok(stepUntil(s,()=>B.seatedBench(s,p)?.id===B.EAVES&&p.motion?.kind==='rest'),'training visit '+visit);
  a.equal(p.bambooRegular[B.EAVES].visits,visit);
  a.equal(!!F.Objects.regionalFavorite(s,p),visit===3);
  F.step(s);
  a.equal(p.bambooRegular[B.EAVES].visits,visit,'each sitting counts once');
 }
 return {s,p,roof};
}

test('a learned favorite survives reload, finds its new anchor and records one real revisit',()=>{
 const {s,p}=practiceEaves(),origin={x:1.46,y:-.96},moved={x:.93,y:-.82,flip:true};
 readyForBench(s,'calm',origin);
 const relocated=F.transaction(s,next=>F.layout(next,{[B.EAVES]:moved}),()=>true);
 const trained=F.migrate(relocated),learner=trained.individuals[0];
 a.deepEqual(learner.bambooRegular,p.bambooRegular);
 const newcomer=F.clone(trained),withoutMemory=newcomer.individuals[0];
 delete withoutMemory.bambooRegular;
 a.ok(stepUntil(newcomer,()=>withoutMemory.stroll?.bambooBench));
 a.equal(withoutMemory.stroll.bambooBench,B.ROCK_BENCH,'without visits the nearer seat stays the default');
 a.ok(stepUntil(trained,()=>learner.stroll?.bambooBench));
 a.equal(learner.stroll.bambooBench,B.EAVES);
 a.equal(learner.stroll.arrivedAt,undefined);
 a.ok(!trained.events.some(e=>e.type==='favorite-place'&&e.text.includes('옮겨 둔')));
 const earlier=F.clone(learner.bambooRegular[B.EAVES]);
 const stopped=F.transaction(trained,draft=>F.storeObject(draft,B.EAVES),()=>true);
 F.step(stopped);
 a.deepEqual(stopped.individuals[0].bambooRegular[B.EAVES],earlier);
 a.ok(!stopped.events.some(e=>e.type==='favorite-place'&&e.text.includes('옮겨 둔')));
 a.ok(stepUntil(trained,()=>B.seatedBench(trained,learner)?.id===B.EAVES&&learner.motion?.kind==='rest'));
 a.equal(learner.bambooRegular[B.EAVES].visits,earlier.visits+1);
 a.deepEqual({x:learner.bambooRegular[B.EAVES].x,y:learner.bambooRegular[B.EAVES].y},{x:moved.x,y:moved.y});
 const returned=Today.collect(trained).history.find(x=>x.text.includes('옮겨 둔 대잎 처마를 다시 찾았어요'));
 a.deepEqual(returned.target,{point:{x:learner.stroll.x,y:learner.stroll.y},trail:true});
 const reloaded=F.migrate(trained),same=reloaded.individuals[0];
 F.step(reloaded);
 a.equal(same.bambooRegular[B.EAVES].visits,learner.bambooRegular[B.EAVES].visits);
 readyForBench(reloaded,'calm',origin);
 const ordinarySameDay=reloaded.events.filter(e=>e.type==='trail'&&e.text.includes('대잎 처마에 앉아 잠깐 쉬었어요')).length;
 a.ok(stepUntil(reloaded,()=>B.seatedBench(reloaded,same)?.id===B.EAVES&&same.motion?.kind==='rest'));
 a.equal(reloaded.events.filter(e=>e.text.includes('옮겨 둔')).length,1);
 a.equal(reloaded.events.filter(e=>e.type==='trail'&&e.text.includes('대잎 처마에 앉아 잠깐 쉬었어요')).length,ordinarySameDay);
});

test('storing a favorite keeps its memory while another shelter is used; mirror-only stays are ordinary',()=>{
 let {s,roof}=practiceEaves();
 const start={x:1.46,y:-.96};
 readyForBench(s,'calm',start);
 s=F.transaction(s,next=>F.storeObject(next,B.EAVES),()=>true);
 let p=s.individuals[0];
 const kept=F.clone(p.bambooRegular[B.EAVES]);
 a.equal(F.Objects.regionalFavorite(s,p),null);
 a.ok(stepUntil(s,()=>B.seatedBench(s,p)?.id===B.ROCK_BENCH&&p.motion?.kind==='rest'));
 a.deepEqual(p.bambooRegular[B.EAVES],kept);
 readyForBench(s,'calm',start);
 s=F.transaction(s,next=>F.unstoreObject(next,B.EAVES,{x:roof.x,y:roof.y,flip:true}),()=>true);
 p=s.individuals[0];
 a.equal(F.Objects.regionalFavorite(s,p).label,'대잎 처마');
 a.ok(stepUntil(s,()=>B.seatedBench(s,p)?.id===B.EAVES&&p.motion?.kind==='rest'));
 a.ok(!s.events.some(e=>e.text.includes('옮겨 둔')));
 readyForBench(s,'calm',start,1200);
 a.ok(stepUntil(s,()=>B.seatedBench(s,p)?.id===B.EAVES&&p.motion?.kind==='rest'));
 a.ok(Today.collect(s).history.some(e=>e.text.includes('단골 쉼터인 대잎 처마를 다시 찾았어요')));
 a.ok(F.welcomeNeolbi(s));
 a.equal(s.individuals.at(-1).bambooRegular,undefined);
});

test('a familiar bamboo walk follows the friend’s preference and records only actual seating',()=>{
 for(const [species,stop,label] of [['ridley','clearing','대숲 공터'],['jureong','basin','대나무 물받이']]){
  let s=grove();
  s.worldTick=3980;s.recruitment.nextAttempt=1e9;
  let p=readyForBench(s,'calm',{x:1.5,y:-1.94},0);
  p.species=species;
  const site=B.benchSites(s).find(q=>q.id===B.ROCK_BENCH);
  p.bambooRegular={[site.id]:{visits:3,x:site.x,y:site.y,at:s.worldTick-240}};
  a.ok(stepUntil(s,()=>p.stroll?.bambooVia?.until,20));
  a.equal(p.stroll.bambooVia.kind,stop);
  a.equal(p.stroll.arrivedAt,undefined);
  a.equal(p.bambooRegular[site.id].visits,3);
  a.ok(Today.collect(s).now?.text.includes(label));
  a.ok(!s.events.some(e=>e.type==='favorite-place'));
  s=F.migrate(F.clone(s));p=s.individuals[0];
  F.valid(s);
  const thirsty=F.clone(s),drinker=thirsty.individuals[0];
  drinker.B=5;
  F.step(thirsty);
  a.equal(drinker.stroll?.bambooVia,undefined);
  F.layout(s,{[site.id]:{x:site.x-.12,y:site.y+.05,flip:true}});
  a.ok(stepUntil(s,()=>B.seatedBench(s,p)?.id===site.id&&p.motion?.kind==='rest',45));
  const moved=B.benchSites(s).find(q=>q.id===site.id);
  a.equal(p.bambooRegular[site.id].visits,4);
  a.equal(p.bambooRegular[site.id].x,moved.x);
  a.deepEqual(Today.collect(s).history.find(e=>e.text.includes('옮겨 둔')).target,
   {point:{x:p.x,y:p.y},trail:true});
 }
});

function clearingFriends({points=6,occupied=false}={}){
 const s=grove();
 s.worldTick=3980;s.recruitment.nextAttempt=1e9;
 a.ok(F.welcomeNeolbi(s));
 const aPet=readyForBench(s,'calm',{x:1.50,y:-1.94},0),bPet=s.individuals[1];
 Object.assign(bPet,F.clone(aPet),{id:bPet.id,name:bPet.name,species:bPet.species,
  personality:bPet.personality,x:1.74,y:-1.86,first:{}});
 const site=B.benchSites(s).find(q=>q.id===B.ROCK_BENCH);
 for(const p of [aPet,bPet])p.bambooRegular={[site.id]:{visits:3,x:site.x,y:site.y,at:s.worldTick-240}};
 const ids=[aPet.id,bPet.id].sort(),last=s.worldTick-140;
 s.objects.friendships={[JSON.stringify(ids)]:{ids,points,last,day:Math.floor(last/F.Environment.DAY_SECONDS),today:1,firstMetAt:last}};
 if(occupied){
  const seat=B.benchSeats(site)[0];
  s.individuals.push({...F.clone(aPet),...seat,id:'occupied-bench-guest',name:'베이치',species:'bosong',
   personality:F.personality('occupied-bench-guest'),stroll:{...seat,regional:'bamboo-bench',areaVisit:'lower',
    layout:s.layoutRevision,since:s.worldTick-2,arrivedAt:s.worldTick-1,deadline:s.worldTick+20,linger:40,benchNoted:true}});
 }
 F.valid(s);
 return s;
}

test('familiar friends meet at the clearing, walk abreast and only record their actual shared rest',()=>{
 let s=clearingFriends(),waited=false,walking=0,seatedOne=false,restPoint;
 const history=()=>s.events.filter(e=>e.activity==='bamboo-company');
 for(let tick=0;tick<48;tick++){
  s=F.copyForTick(s);F.step(s);
  const [leader,peer]=s.individuals,now=Today.collect(s).now;
  if(leader.motion.quietLook?.kind==='bamboo-wait'){
   waited=true;
   a.equal(leader.motion.distance,0);
   a.equal(leader.motion.quietLook.id,peer.id);
   a.equal(history().length,0);
  }
  if(now?.id.endsWith(':walk')&&now.id.startsWith('bamboo-company:')){
   walking++;
   a.ok(waited&&[leader,peer].every(p=>p.motion.distance>0&&p.stroll.arrivedAt==null));
   a.ok(Math.abs(F.Space.distance(leader,peer)-.23)<.004);
   a.deepEqual(now.target,{point:{x:(leader.x+peer.x)/2,y:(leader.y+peer.y)/2},trail:true});
   a.equal(history().length,0);
  }
  const resting=[leader,peer].filter(p=>B.seatedBench(s,p)?.id===B.ROCK_BENCH&&p.motion.kind==='rest');
  if(resting.length===1&&!restPoint){
   seatedOne=true;
   a.equal(history().length,0);
  }
  if(resting.length===2){
   a.notEqual(leader.stroll.bambooSeat,peer.stroll.bambooSeat);
   restPoint={x:(leader.x+peer.x)/2,y:(leader.y+peer.y)/2};
  }
  F.valid(s);
 }
 a.ok(waited&&walking>=3&&seatedOne&&restPoint);
 a.equal(history().length,1);
 a.deepEqual(history()[0].viewPoint,restPoint);
 const reloaded=F.migrate(F.clone(s));
 a.deepEqual(Today.collect(reloaded).history.find(e=>e.text.includes('바위 곁 평상에 나란히')).target,
  {point:restPoint,trail:true});
});

test('a blocked spare seat or a friend’s need for water leaves the ordinary grove trips in charge',()=>{
 for(const options of [{points:1},{occupied:true}]){
  let s=clearingFriends(options);
  for(let tick=0;tick<32;tick++){
   s=F.copyForTick(s);F.step(s);
   a.ok(s.individuals.every(p=>!p.motion.bambooCompany&&p.motion.quietLook?.kind!=='bamboo-wait'));
   a.ok(!s.events.some(e=>e.activity==='bamboo-company'));
  }
 }
 let s=clearingFriends();
 for(let tick=0;tick<22&&!F.Objects.bambooCompanyScene(s)?.walk;tick++){
  s=F.copyForTick(s);F.step(s);
 }
 a.ok(F.Objects.bambooCompanyScene(s)?.walk);
 s.individuals[1].B=5;
 s=F.copyForTick(s);F.step(s);
 a.equal(s.individuals[1].stroll?.bambooBench,undefined);
 a.ok(s.individuals.every(p=>!p.motion.bambooCompany));
 a.equal(F.Objects.bambooCompanyScene(s),null);
 a.ok(!s.events.some(e=>e.activity==='bamboo-company'));
});

test('the two movable shelters offer different weather stays and Today records actual seating',()=>{
 for(const [kind,id,line] of [['rain',B.EAVES,'비를 피했어요'],['sun',B.ROCK_BENCH,'더위를 식혔어요']]){
  const {s,p}=weatherBenches(kind);
  a.ok(stepUntil(s,()=>p.stroll?.benchWeather&&p.stroll.arrivedAt==null));
  a.ok(!Today.collect(s).now?.id.startsWith('weather-bench:'));
  a.ok(!s.events.some(e=>e.text.includes(line)));
  a.ok(stepUntil(s,()=>p.motion?.kind==='rest'&&B.seatedBench(s,p)?.id===id));
  a.equal(s.events.filter(e=>e.text.includes(line)).length,1);
  const {now,history}=Today.collect(s),point={x:p.stroll.x,y:p.stroll.y};
  a.deepEqual(now.target,{individual:p.id});
  a.deepEqual(history.find(e=>e.text.includes(line)).target,{point,trail:true});
  if(kind==='rain'){
   a.ok(F.Weather.rainCover(s,p)>=.76);
   a.ok(F.Objects.strollPose(s,p,p.stroll.arrivedAt+2.9).glance.amount>.3);
   a.equal(F.Objects.strollPose(s,p,p.stroll.arrivedAt+5.7).glance,null);
   delete p.stroll.benchWeather;
   F.step(s);
   a.equal(p.stroll.benchWeather,'rain');
   a.equal(s.events.filter(e=>e.text.includes(line)).length,1);
   Object.assign(s.weather,{intensity:82,wind:53});
   F.step(s);
   a.equal(B.seatedBench(s,p)?.id,B.EAVES,'the seated friend stays sheltered when the rain intensifies');
   a.equal(p.stroll.benchRefuge,'shelterRain');
   a.ok(F.Weather.rainCover(s,p)>=.76);
   a.ok(F.Weather.wind(s,p)<=s.weather.wind*.31);
  }
 }
 const {s,p}=weatherBenches('storm');
 a.ok(stepUntil(s,()=>p.stroll?.benchRefuge==='shelterRain',12));
 a.equal(p.stroll.bambooBench,B.EAVES);
});

test('the nearest reachable shelter wins in the garden and at either bamboo seat',()=>{
 for(const siteId of ['shelter',B.EAVES,B.ROCK_BENCH]){
  const s=grove(),Bamboo=F.BambooGrove,p=s.individuals[0];
  s.worldTick=3980;s.recruitment.nextAttempt=1e9;
  const site=Bamboo.benchSites(s).find(q=>q.id===siteId);
  const point=site?{x:site.x+.245,y:site.y+.084}:{x:.47,y:.38};
  Object.assign(s.weather,{kind:'rain',intensity:76,wind:70,remaining:240,transition:0});
  Object.assign(p,{...point,B:56,Q:0,energy:65,nutrition:55,action:'wander',nextObjectChoice:0});
  F.step(s);
  if(siteId==='shelter'){
   a.equal(p.objectTask?.object,'shelter');
   a.equal(p.shelter.facilityId,'shelter-0');
  }else{
   a.equal(p.stroll?.bambooBench,siteId);
   a.equal(Bamboo.seatedBench(s,p),null);
   F.valid(s);
   const before=F.Weather.rainCover(s,p);
   a.ok(stepUntil(s,()=>Bamboo.seatedBench(s,p)?.id===siteId));
   a.ok(F.Weather.rainCover(s,p)>before);
   a.ok(F.Weather.wind(s,p)<35);
   const startEnergy=p.energy;
   for(let i=0;i<12;i++)F.step(s);
   a.ok(p.energy>startEnergy+.4,'actual sitting restores energy');
   const reloaded=F.migrate(F.clone(s)),again=reloaded.individuals[0];
   a.equal(Bamboo.seatedBench(reloaded,again)?.id,siteId);
   a.ok(F.Weather.rainCover(reloaded,again)>=.68);
   F.valid(reloaded);
   const arrived=p.stroll.arrivedAt;
   for(let i=0;i<52;i++)F.step(s);
   a.equal(p.stroll.arrivedAt,arrived,'long storms keep the seated friend in the same spot');
   a.equal(F.Objects.strollPose(s,p).pose,'sit');
   F.storeObject(s,siteId);
   a.notEqual(p.stroll?.bambooBench,siteId);
   a.notEqual(Bamboo.seatedBench(s,p)?.id,siteId);
  }
  F.valid(s);
 }
});

test('a full closest bench sends the third friend to another reachable shelter',()=>{
 const {s,p,roof}=weatherBenches('storm');
 const seats=B.benchSeats(roof);
 const guests=seats.map((seat,i)=>{
  const id='ridley-test-'+i;
  return {...F.clone(p),id,personality:F.personality(id),x:seat.x,y:seat.y,
   stroll:{...seat,regional:'bamboo-bench',areaVisit:'lower',layout:s.layoutRevision,arrivedAt:s.worldTick,
    since:s.worldTick-5,deadline:s.worldTick+90,linger:60,benchRefuge:'shelterRain'}};
 });
 s.individuals.push(...guests);
 F.step(s);
 a.notEqual(p.stroll?.bambooBench,B.EAVES);
 a.ok(p.stroll?.bambooBench===B.ROCK_BENCH||p.objectTask?.object==='shelter');
 a.ok(guests.every(q=>B.seatedBench(s,q)?.id===B.EAVES));
 F.valid(s);
});

test('friends choosing on the same tick reserve the last indoor place and a bamboo seat',()=>{
 const s=grove(),Sh=F.Shelter,p=s.individuals[0],f=s.shelters.facilities[0];
 s.worldTick=3980;s.recruitment.nextAttempt=1e9;
 Object.assign(s.weather,{kind:'rain',intensity:76,wind:75,remaining:240,transition:0});
 Object.assign(p,{x:.47,y:.38,B:56,Q:0,energy:65,nutrition:55,action:'wander',nextObjectChoice:0});
 const add=(id,point)=>{
  const q={...F.clone(p),...point,id,personality:F.personality(id)};
  s.individuals.push(q);return q;
 };
 const second=add('ridley-z',{x:.49,y:.52});
 for(let i=0;i<2;i++){
  const seat=Sh.seat(s,f,p);
  a.ok(seat);
  const q=add('ridley-inside-'+i,seat);
  q.shelter={phase:'restingInside',facilityId:f.id,...seat,units:Sh.units(q),since:s.worldTick,revision:f.revision};
 }
 F.step(s);
 a.equal(p.shelter.facilityId,f.id);
 a.equal(second.stroll?.bambooBench,B.EAVES);
 F.valid(s);
});

test('a familiar walker joins the spare eaves seat, resumes its route and never sits at a stored bench',()=>{
 let {s,p,roof}=weatherBenches('rain');
 a.ok(stepUntil(s,()=>B.seatedBench(s,p)?.id===B.EAVES));
 const goal={x:roof.x+.37,y:roof.y+.19},id='ellisii-341';
 const guest={...F.clone(p),id,name:'엘리시',species:'bonbon',personality:F.personality(id),
  x:roof.x+.27,y:roof.y+.08,nextObjectChoice:0,areaWalkAfter:0,
  stroll:{...goal,linger:18,since:s.worldTick-1,deadline:s.worldTick+45}};
 for(const k of ['motion','walkPlan','objectTask','objectNeeds','objectWait'])delete guest[k];
 s.individuals.push(guest);
 s.objects.friendships={[F.Objects.pairKey(p,guest)]:{ids:[p.id,id].sort(),points:3,
  day:Math.floor(s.worldTick/F.Environment.DAY_SECONDS),today:1,last:s.worldTick-8}};
 a.ok(stepUntil(s,()=>guest.motion?.kind==='rest'&&B.seatedBench(s,guest)?.id===B.EAVES));
 a.equal(guest.stroll.benchHost,p.id);
 a.notEqual(guest.stroll.bambooSeat,p.stroll.bambooSeat);
 a.match(Today.collect(s).now.text,/나란히 앉아/);
 a.ok(stepUntil(s,()=>guest.stroll?.x===goal.x&&guest.stroll?.y===goal.y));
 const flipped={x:roof.x-.06,y:roof.y+.02,flip:true};
 s=F.transaction(s,draft=>F.layout(draft,{[B.EAVES]:flipped}),()=>true);
 const installed=B.benchSites(s).find(site=>site.id===B.EAVES);
 for(const [index,tip] of B.eavesTips(installed).entries()){
  const old=B.eavesTips(roof)[index];
  a.ok(Math.abs((tip.x-installed.x)+(old.x-roof.x))<1e-9);
  a.ok(Math.abs(tip.ground.y-old.ground.y-.02)<1e-9);
 }
 s=F.transaction(s,draft=>F.storeObject(draft,B.EAVES),()=>true);
 a.ok(s.individuals.every(q=>q.stroll?.bambooBench!==B.EAVES));
 a.ok(!B.benchSites(s).some(site=>site.id===B.EAVES));
 a.ok(Today.collect(F.migrate(s)).history.some(e=>e.text.includes('비를 피했어요')));
});

test('first opening plants a graduated mix of editable ferns and migration preserves changes',()=>{
 const s=grove(),ferns=F.World.BambooFerns,initial=ferns.all(s);
 const edge=F.World.BAMBOO_BAND.y1;
 const edges=[F.World.NORTH_PATH.y1,edge+.06,edge,edge-.20,edge-.47];
 a.deepEqual(edges.slice(1).map((bottom,i)=>initial.filter(q=>q.y>bottom&&q.y<=edges[i]).length),[6,2,4,8]);
 a.deepEqual([...new Set(initial.map(ferns.stage))].sort(),[0,1,2]);
 const id=initial[0].id;
 F.storeObject(s,id);
 a.equal(ferns.all(F.migrate(F.clone(s))).find(q=>q.id===id).stored,true);
 const legacy=F.clone(s);
 delete legacy.world.bambooFernsSeeded;
 delete legacy.world.bambooFerns;
 a.equal(ferns.all(F.migrate(legacy)).length,26);
});

test('a real bamboo flight lands once, forms a pile on the fifth leaf, and yields compost',()=>{
 const s=grove();
 Admin.run(F,s,'season',2);
 s.weather.wind=32;
 s.weather.wind_dir=0;
 s.objects.arrivedToday=s.objects.dayQuota;
 const initial=L.floor(s)+L.compost(s),input=s.objects.ledger.leafInput;
 let seenFlight=false,pile=null;
 for(let i=0;i<850&&!pile;i++){
  s.worldTick++;
  L.step(s);
  seenFlight||=L.bambooFlights(s).length>0;
  pile=L.piles(s).find(q=>q.kind==='bamboo');
 }
 a.ok(seenFlight);
 a.ok(pile);
 // Five intact leaves remain available for the manual broad-leaf action.
 a.equal(pile.O,5);a.equal(pile.U,0);
 s.worldTick=pile.born+45;
 L.step(s);
 a.ok(Math.abs(pile.O+pile.U-5)<1e-8);
 a.ok(pile.U>0);
 a.ok(Math.abs(L.floor(s)+L.compost(s)-initial-(s.objects.ledger.leafInput-input))<1e-8);
 L.validate(s);
 // A fractional stock close to capacity can appear while a leaf is in flight.
 pile.O=L.SECTOR-.10;
 pile.U=0;
 s.objects.litter.bambooFlights=[{from:{x:pile.x,y:pile.y-.15},to:{x:pile.x,y:pile.y},at:s.worldTick-2,span:3}];
 const before=s.objects.ledger.leafInput;
 s.worldTick++;
 L.step(s);
 a.equal(s.objects.ledger.leafInput,before);
 L.validate(s);
});

test('the bamboo basin follows the spring upgrade capacity and accounts for overflow',()=>{
 const s=grove();
 Object.assign(s.objects.upgrades.spring,{unlocked:3});
 for(const capacity of [60,90,120]){
  a.equal(B.springSite(s).capacity,s.spring.capacity);
  a.equal(B.springSite(s).capacity,capacity);
  const basin=B.springState(s);
  const startingWater=capacity-.25;
  Object.assign(basin,{water:startingWater,cup:0});
  const before=s.ledger.spring??0,oldOutflow=s.ledger.outflow??0;
  for(let i=0;i<35;i++){s.worldTick++;B.cycleStep(s);}
  a.equal(basin.water,capacity);
  a.ok(s.ledger.outflow>oldOutflow);
  a.ok(Math.abs(basin.water-startingWater+basin.cup-(s.ledger.spring-before)+(s.ledger.outflow-oldOutflow))<1e-8);
  B.validateSpring(s);
  const restored=F.migrate(F.clone(s));
  a.deepEqual(B.spring(restored),basin);
  a.equal(B.springSite(restored).capacity,capacity);
  if(capacity<120){
   F.Objects.upgrade(s,'spring');
   a.equal(basin.water,capacity,'upgrading adds room without adding any water');
  }
 }
});

test('the bamboo water basin moves its drinking spot, preserves water in storage and works after reload',()=>{
 let s=grove();
 const id=B.SPRING.id;
 for(let i=0;i<67;i++)F.step(s);
 const initial=B.spring(s).water;
 a.ok(initial>0);
 a.throws(()=>F.layout(s,{[id]:{x:-8,y:-2}}),/마른 땅/);
 F.layout(s,{[id]:{x:1.51,y:-1.7,flip:true}});
 const moved=B.springSite(s);
 a.equal(moved.x,1.51);
 a.ok(moved.drinkX>moved.x);
 const friend=s.individuals[0];
 Object.assign(friend,{x:moved.drinkX+.05,y:moved.drinkY+.03,B:24,nextObjectChoice:s.worldTick});
 for(const key of ['stroll','walkPlan','motion','objectTask'])delete friend[key];
 for(let i=0;i<10&&!friend.motion?.water;i++)F.step(s);
 a.equal(friend.stroll?.puddle,id);
 a.ok(friend.motion.water>0);
 a.ok(Math.abs(B.spring(s).water-(initial-friend.motion.water))<1e-8);
 const saved={water:B.spring(s).water,cup:B.spring(s).cup};
 F.storeObject(s,id);
 a.equal(friend.stroll,undefined);
 a.equal(B.springSite(s),null);
 const balance=s.ledger.spring;
 for(let i=0;i<100;i++)F.step(s);
 a.equal(s.ledger.spring,balance);
 s=F.migrate(F.clone(s));
 a.equal(B.springObject(s).stored,true);
 a.throws(()=>F.layout(s,{[id]:{x:2.22,y:-1.94}}),/보관함/);
 a.deepEqual(F.unstoreObject(s,id,{x:2.22,y:-1.94}),{x:2.22,y:-1.94});
 a.equal(B.spring(s).water,saved.water);
 a.equal(B.spring(s).cup,saved.cup);
 a.equal(B.springSite(s).flip,true);
 a.equal(B.springSite(s).x,2.22);
 F.valid(s);
});

test('ordinary rock and shelter placement clear grove roots, keep the entrance usable and persist regrowth',()=>{
 let s=grove();
 const rock={x:2.22,y:-1.40},shelter={x:.81,y:-1.65};
 const stemsBefore=B.stems(s),fernId=F.World.BambooFerns.ids[0];
 s=F.transaction(s,draft=>F.layout(draft,{[fernId]:rock},{purchase:true}),()=>true);
 const oldFern=F.World.BambooFerns.all(s).find(q=>q.id===fernId);
 s=F.transaction(s,draft=>F.layout(draft,{rock}),()=>true);
 s=F.transaction(s,draft=>F.purchaseShelter(draft,'shelter-0','move',shelter),()=>true);
 const boxes=F.bambooFootprints(s).filter(b=>b.id==='rock'||b.id==='shelter-0');
 const covered=q=>boxes.some(box=>F.World.inside(s,q,box));
 const culms=rows=>rows.filter(q=>q.a.startsWith('bamboo-'));
 const blocked=culms(stemsBefore).filter(covered);
 a.ok(blocked.length>0);
 // 꾸미기에 밀린 줄기는 빈자리를 남기고 하루 뒤부터 5분 간격으로 한 포기씩 돋는다(docs/forest-signs/REGROWTH.md).
 a.equal(culms(B.stems(s)).length,culms(stemsBefore).length-blocked.length);
 const waiting=Object.values(s.world.bambooRegrowth).filter(q=>q.due);
 a.equal(waiting.length,blocked.length);
 a.ok(waiting.every(q=>q.dormant&&q.due>=s.worldTick+B.REGROW_DELAY));
 a.equal(new Set(waiting.map(q=>q.due)).size>1||waiting.length===1,true);
 F.valid(F.migrate(F.clone(s)));
 s.worldTick+=B.REGROW_DELAY-1;B.replant(s,F.bambooFootprints(s));
 a.equal(culms(B.stems(s)).length,culms(stemsBefore).length-blocked.length);
 s.worldTick=Math.max(...waiting.map(q=>q.due));B.replant(s,F.bambooFootprints(s));
 a.equal(culms(B.stems(s)).length,culms(stemsBefore).length);
 a.equal(culms(B.stems(s)).some(covered),false);
 a.ok(blocked.every(q=>B.stems(s).some(moved=>moved.id===q.id&&moved.growthAge===0)));
 // 돌아온 줄기는 한 포기씩만 돌아오고, 그 사이 자연 죽순·어린 대가 잡은 자리와 겹치지 않는다. 다시 불러도 예약이 또 생기지 않는다.
 const back=B.stems(s).filter(q=>blocked.some(b=>b.id===q.id));
 a.equal(new Set(back.map(q=>q.id)).size,blocked.length);
 const taken=[...(s.world.bambooShoots?.list??[]).filter(q=>!q.dormant&&q.U>1e-6),...(s.world.bambooCycle?.young??[]).filter(q=>!q.dormant)];
 a.equal(back.some(q=>taken.some(r=>Math.hypot(q.x-r.x,q.y-r.y)<.01)),false);
 const settled=JSON.stringify(s.world.bambooRegrowth);B.replant(s,F.bambooFootprints(s),undefined,true);
 a.equal(JSON.stringify(s.world.bambooRegrowth),settled);
 const nextFern=F.World.BambooFerns.all(s).find(q=>q.id===fernId);
 a.ok(covered(oldFern)&&!covered(nextFern));
 a.equal(nextFern.growthAge,0);
 const entry=F.Shelter.entry(s.shelters.facilities[0]);
 a.ok(F.Space.route(s,entry,F.Space.socket(s,'spring')));
 const restored=F.migrate(F.clone(s));
 a.deepEqual(restored.world.bambooRegrowth,s.world.bambooRegrowth);
 a.deepEqual(F.World.BambooFerns.all(restored),F.World.BambooFerns.all(s));
 F.valid(restored);
});

test('a v1.3.111 save keeps closely planted approach trees and grove litter on upgrade',()=>{
 const old=grove(),W=F.World,y=-3.56;
 old.version='1.3.111';
 old.world.trees=[
  {id:'zelkova-1',x:.23,y:-.40,growthAge:0},
  {id:'cherry-1',x:.23,y:-.45,growthAge:1}
 ];
 old.objects.litter.piles.push({
  id:'pile:'+old.objects.litter.nextPile++,kind:'bamboo',sector:L.sectorOf({x:.62,y}),
  x:.62,y,O:4,U:1,S:30,cap:100,W:0,playBoostUntil:0,born:0
 });
 const saved=old.objects.litter.piles.at(-1);
 const next=F.migrate(old);
 const trees=F.Trees.active(next);
 a.deepEqual(trees.map(t=>[t.id,t.growthAge]),[['zelkova-1',0],['cherry-1',1]]);
 a.deepEqual(trees.map(t=>t.y),[-.40,-.45]);
 a.equal(F.Trees.plantingOverlap(...trees),false);
 const pile=next.objects.litter.piles.find(q=>q.id===saved.id);
 a.equal(pile.sector,saved.sector);
 a.equal(L.sectorOf(pile,next),saved.sector);
 a.equal(pile.y,W.bambooY(y));
 a.equal(pile.O+pile.U,5);
 a.deepEqual(F.migrate(next).world.trees,next.world.trees);
});

test('the entrance eaves and deep rock bench are reached and used by normal walkers',()=>{
 const start=grove();
 const sites=B.benchSites(start);
 a.deepEqual(sites.map(site=>site.name),['대잎 처마','바위 곁 평상']);
 a.ok(sites[0].y>-1.43&&sites[1].y<-2.43);
 const starts=[{x:1.30,y:-.85},{x:1.56,y:-2.54}];
 for(const [index,site] of sites.entries()){
  const s=F.clone(start),p=s.individuals[0];
  s.worldTick=190;
  s.recruitment.nextAttempt=1e9;
  delete s.firstDay;
  Object.assign(s.weather,{kind:'cloud',wind:10,intensity:0,remaining:160,transition:0});
  Object.assign(s.climate,{T:57,L:55});
  Object.assign(p,starts[index],{B:57,Q:0,energy:81,nutrition:70,mood:90,action:'wander',
   firstSouthAfter:1e9,windMeadowAfter:1e9,perchAfter:1e9,nextObjectChoice:0});
  for(let i=0;i<55&&p.stroll?.arrivedAt===undefined;i++)F.step(s);
  a.equal(p.stroll?.bambooBench,site.id);
  const goal=B.benchSeats(site)[p.stroll.bambooSeat];
  a.ok(F.Space.distance(p,goal)<.001);
  a.equal(p.bambooRegular,undefined,'walking to a seat does not teach it yet');
  a.equal(F.Objects.strollPose(s,p).pose,'sit');
  F.step(s);
  a.ok(Today.collect(s).history.some(story=>story.text.includes(site.name)&&story.target?.trail));
  const saved=F.migrate(F.clone(s));
  a.deepEqual(saved.individuals[0].stroll,p.stroll);
  saved.individuals[0].B=10;
  F.step(saved);
  a.equal(saved.individuals[0].stroll?.bambooBench,undefined);
 }
});

test('a previous forest layout retains its decor when the entrance bench needs another site',()=>{
 const s=grove();
 s.version='1.3.123';
 delete s.world.bambooBenches;
 const site=B.benchSites(s)[0];
 const shade=s.patches.find(p=>p.id==='shade');
 const moved={x:site.x,y:site.y-.065};
 F.layout(s,{shade:moved});
 const after=B.benchSites(s)[0];
 a.equal(after.id,site.id);
 a.notEqual(after.y,site.y);
 a.deepEqual({x:shade.x,y:shade.y},moved);
 const saved=F.migrate(F.clone(s));
 a.equal(B.benchSites(saved)[0].y,after.y);
 a.equal(B.benchRecords(saved).length,2);
 a.throws(()=>F.layout(saved,{shade:{x:after.x,y:after.y-.065}}),/쉼터/);
 Admin.run(F,saved,'area','lower',false);
 a.deepEqual(B.benchSites(saved),[]);
});

test('fixed benches keep clear on unlock and relocate legacy roots on upgrade',()=>{
 const opened=grove();
 const before=F.clone(opened);
 delete before.world.bambooRegrowth;
 delete before.world.bambooBenches;
 before.version='1.3.122';
 const sites=B.benchSites(before),spaces=sites.flatMap(B.benchPlantSpace);
 // The new planting leaves both seats clear. Recreate two legacy transplants
 // explicitly, so this still exercises relocation under each seat.
 a.ok(B.trunks(opened).every(({o})=>!spaces.some(box=>F.World.inside(opened,o,box))));
 before.world.bambooRegrowth=Object.fromEntries(sites.map((seat,j)=>[
  [185,400][j],{x:seat.x,y:seat.y-.04,age:B.CYCLE.GROW}
 ]));
 const restored=F.clone(before);
 B.replant(restored,F.bambooFootprints(restored));
 const original=B.trunks(before).map(({o})=>o);
 const occupied=spaces.filter(box=>!box.sightlineOnly);
 const covered=original.filter(root=>occupied.some(box=>F.World.inside(before,root,box)));
 const inFront=original.filter(root=>spaces.some(box=>box.sightlineOnly&&F.World.inside(before,root,box))&&
  !occupied.some(box=>F.World.inside(before,root,box)));
 a.ok(covered.length>1);
 // The new layout keeps the sightline open. Test an old transplanted root there.
 const sight=spaces.find(box=>box.sightlineOnly);
 const old={x:(sight.x0+sight.x1)/2,y:sight.y1-.05,age:B.CYCLE.GROW};
 const legacy=F.clone(before);
 legacy.world.bambooRegrowth={349:old};
 const loaded=F.migrate(legacy);
 a.deepEqual(loaded.world.bambooRegrowth[349],old);
 a.ok(B.trunks(loaded).some(q=>q.i===349&&q.o.x===old.x&&q.o.y===old.y));

 const existing=original.find(root=>root.y<-2.92&&!spaces.some(box=>F.World.inside(before,root,box)));
 before.world.bambooRegrowth[existing.id]={x:existing.x,y:existing.y,age:1400};
 const upgraded=F.migrate(before);
 for(const s of [restored,upgraded]){
  const stems=B.stems(s);
  a.equal(stems.length,B.stems(before).length);
  const replacements=stems.filter(q=>covered.some(root=>root.id===q.id));
  a.equal(replacements.length,covered.length);
  a.ok(replacements.every(q=>q.replantShoot===0&&!spaces.some(box=>F.World.inside(s,q,box))));
  a.ok(inFront.every(root=>!s.world.bambooRegrowth[root.id]));
  a.deepEqual(F.migrate(F.clone(s)).world.bambooRegrowth,s.world.bambooRegrowth);
 }
 a.equal(upgraded.world.bambooRegrowth[existing.id].age,1400);
 const id=covered[0].id,shoot=upgraded.world.bambooRegrowth[id];
 shoot.age=1199;
 B.cycleStep(upgraded,()=>F.bambooFootprints(upgraded));
 const grown=B.stems(upgraded).find(row=>row.id===id);
 a.equal(grown.replantShoot,undefined);
 a.deepEqual({x:grown.x,y:grown.y},{x:shoot.x,y:shoot.y});
});

test('both bamboo shelters move and flip as objects, go into storage, and restore without duplicating',()=>{
 const save=(s,edit)=>F.transaction(s,edit,()=>true);
 let s=grove();
 const original=B.benchSites(s);
 const balance=s.sunlight.balance;
 a.equal(original.length,2);
 const moved={x:original[0].x-.08,y:original[0].y-.065,flip:true};
 a.throws(()=>F.transaction(s,next=>F.layout(next,{[original[0].id]:moved}),()=>false),/저장하지 못했어요/);
 a.deepEqual(B.benchSites(s),original);
 s=save(s,next=>F.layout(next,{[original[0].id]:moved,[original[1].id]:{...original[1],flip:true}},{purchase:true}));
 for(const old of original){
  const live=B.benchSites(s).find(p=>p.id===old.id);
  a.equal(live.flip,true);
  a.ok(B.benchSeats(live)[0].x>live.x);
  a.ok(B.benchWalls(s).some(p=>p.id===old.id));
 }
 const [first,second]=B.benchSites(s),p=s.individuals[0];
 Object.assign(p,{stroll:{...B.benchSeats(first)[0]},motion:{kind:'rest'}});
 const companion={...F.clone(p),id:'e1',species:'neolbi',name:'엘레판',stroll:undefined,motion:undefined,x:p.x+.06};
 s.individuals.push(companion);
 const ids=[companion.id,p.id];
 s.social.sessions.push({id:'social-'+(++s.social.serial),type:'CANOPY',ids,key:'CANOPY:'+ids.slice().sort().join(':'),
  phase:'approach',elapsed:0,started:s.worldTick,layout:s.layoutRevision,steps:0,total:0,rain:0,lastTick:-1});
 a.throws(()=>save(s,next=>F.layout(next,{[first.id]:second})),/사물 사이/);
 s=save(s,next=>{F.storeObject(next,first.id);F.storeObject(next,second.id);});
 a.equal(s.individuals[0].stroll,undefined);
 a.equal(s.individuals[0].motion,undefined);
 a.deepEqual(s.social.sessions,[]);
 a.deepEqual(B.benchSites(s),[]);
 a.deepEqual(B.benchWalls(s),[]);
 s=F.migrate(F.clone(s));
 a.equal(B.benchRecords(s).filter(p=>p.stored&&p.flip).length,2);
 a.deepEqual(F.restoreSpot(s,first.id),{x:moved.x,y:moved.y});
 s=save(s,next=>F.unstoreObject(next,first.id));
 s=save(s,next=>F.unstoreObject(next,second.id,{x:second.x,y:second.y,flip:false}));
 a.deepEqual(B.benchRecords(s),[
  {id:first.id,...moved},{id:second.id,x:second.x,y:second.y,flip:false}
 ]);
 a.equal(s.sunlight.balance,balance);
 a.deepEqual(B.benchRecords(F.migrate(F.clone(s))),B.benchRecords(s));
});

test('1.3.187 a worn-out friend with torn leaves mends them while it sits under the bamboo eaves, so the rest can end',()=>{
 const s=grove(),p=s.individuals[0];
 s.worldTick=3980;s.recruitment.nextAttempt=1e9;
 const calm=()=>{Object.assign(s.weather,{kind:'cloud',intensity:0,wind:8,remaining:200,transition:0});s.climate.T=60;};
 calm();
 const roof=B.benchSites(s).find(site=>site.id===B.EAVES),seat=B.benchSeats(roof)[0];
 Object.assign(p,{x:seat.x,y:seat.y,B:50,Q:0,energy:30,nutrition:50,damage:12,burden:0,action:'wander',nextObjectChoice:0,
  stroll:{...seat,regional:'bamboo-bench',areaVisit:'lower',layout:s.layoutRevision,arrivedAt:s.worldTick,
   since:s.worldTick-5,deadline:s.worldTick+90,linger:60,benchRefuge:'energy'}});
 F.Leaf.update(p);
 let seated=0;
 for(let t=0;t<300;t++){calm();p.B=50;p.nutrition=50;F.step(s);if(B.seatedBench(s,p)&&p.motion.kind==='rest')seated++;}
 a.ok(seated>=280,'stays on the seat: '+seated);
 // 바깥 속도(분당 1)로 낫는다. 고치기 전에는 12 그대로였다.
 a.ok(p.damage<12-seated/60+.1&&p.damage>12-5.2,'mends about one a minute: '+p.damage);
 a.doesNotThrow(()=>F.valid(s));
 // 굶주렸으면 낫지 않는다(사물에서 쉴 때와 같은 조건)
 {const before=p.damage;calm();p.nutrition=10;p.B=50;F.step(s);a.ok(p.damage>=before-1e-9);}
});

test('bamboo litter follows a moved crown and a bare clearing cannot shed leaves',()=>{
 const s=grove();
 s.objects.arrivedToday=s.objects.dayQuota;
 const roots=B.trunks(s),source=roots.find(({o})=>o.a==='bamboo-light.webp');
 const point={x:1.651,y:-2.249};
 const rows=s.world.bambooRegrowth={};
 for(const {i} of roots)rows[i]={...point,age:0,dormant:true};
 const input=s.objects.ledger.leafInput;
 s.worldTick++;
 L.step(s);
 a.equal(L.bambooFlights(s).length,0);
 rows[source.i]={...point,age:B.CYCLE.GROW};
 s.worldTick=s.objects.litter.nextBambooFall;
 L.step(s);
 const [f]=L.bambooFlights(s);
 a.ok(f);
 a.equal(f.from.x,point.x);
 a.ok(f.from.y<point.y&&f.from.y>point.y-source.o.h);
 a.ok(F.Space.distance(point,f.to)<.25);
 a.equal(s.objects.ledger.leafInput,input);
 s.worldTick=f.at+f.span;
 L.step(s);
 a.equal(s.objects.ledger.leafInput,input+1);
 L.validate(s);
});
