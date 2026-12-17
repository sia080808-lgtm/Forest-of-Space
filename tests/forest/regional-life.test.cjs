const {test}=require('node:test');
const assert=require('node:assert/strict');
const Forest=require('../../app/src/main/assets/web/engine');
const Admin=require('../../app/src/main/assets/web/admin');
const Creek=require('../../app/src/main/assets/web/creek-neighbors');
const Today=require('../../app/src/main/assets/web/today');
const Traces=require('../../app/src/main/assets/web/habitat-traces');
const {World,Objects,Silvergrass,Weather}=Forest;

function forest(species='ridley',point={x:.92,y:2.18},wind=10){
 const s=Forest.create(0,25);
 s.started=true;
 s.environment.tutorialDone=true;
 s.recruitment.nextAttempt=1e9;
 s.sunlight.balance=500;
 for(const area of ['lakeshore','south','creek','meadow'])Admin.run(Forest,s,'area',area,true);
 Forest.placeStreamCrossing(s,{x:1.58,y:2.44});
 const p=species==='ridley'?s.individuals[0]:Forest.Recruitment.arrive(s,species,Forest.personality).pet;
 if(species!=='ridley'){
  s.individuals[0].active=false;
  s.recruitment.visitor=null;
  s.recruitment.settled.push(p.id);
  s.individuals.push(p);
 }
 s.worldTick=130;
 Object.assign(s.weather,{kind:'cloud',wind,wind_dir:0,intensity:0,remaining:240,transition:0});
 Object.assign(s.climate,{T:62,L:60});
 Object.assign(p,point,{active:true,mounted:false,B:55,Q:0,energy:81,nutrition:75,action:'wander',
  shelter:{phase:'outside',since:s.worldTick},firstSouthAfter:1e9,windMeadowAfter:1e9,perchAfter:1e9,nextObjectChoice:0});
 return {s,p};
}

function arrive(s,p,kind){
 Objects.choose(s,p,()=>.9,null,null,true);
 assert.equal(p.stroll?.regional,kind);
 assert.equal(p.stroll.arrivedAt,undefined);
 const {x,y}=p.stroll;
 for(let i=0;i<40&&p.stroll?.arrivedAt===undefined;i++)Forest.step(s);
 assert.equal(p.stroll?.arrivedAt,s.worldTick);
 assert.deepEqual(Today.collect(s).history[0].target,{point:{x,y},trail:true});
 assert.deepEqual(Today.collect(s).now.target,{individual:p.id});
}

test('weather-sensitive choices reach real resting places and yield to urgent care',()=>{
 const water=forest('maria');
 arrive(water.s,water.p,'water');
 assert.match(Today.collect(water.s).now.text,/물소리/);
 water.p.B=12;
 Forest.step(water.s);
 assert.notEqual(water.p.stroll?.regional,'water');

 const lee=forest('dico',{x:.92,y:3.32},26);
 arrive(lee.s,lee.p,'lee');
 assert.ok(Weather.wind(lee.s,lee.p)<Weather.outdoorWind(lee.s,lee.p));
 const goal={x:lee.p.stroll.x,y:lee.p.stroll.y};
 for(let i=0;i<18;i++)Forest.step(lee.s);
 assert.equal(lee.p.meadowShelter?.visits,1);
 assert.equal(Objects.regionalFavorite(lee.s,lee.p),null);
 Object.assign(lee.p,{x:.92,y:3.32,nextObjectChoice:0,areaWalkAfter:0});
 arrive(lee.s,lee.p,'lee');
 for(let i=0;i<18;i++)Forest.step(lee.s);
 assert.deepEqual(Objects.regionalFavorite(lee.s,lee.p)?.point,goal);
 const saved=Forest.migrate(JSON.parse(JSON.stringify(lee.s)));
 assert.deepEqual(Objects.regionalFavorite(saved,saved.individuals[1])?.point,goal);
 Admin.run(Forest,saved,'area','meadow',false);
 assert.equal(Objects.regionalFavorite(saved,saved.individuals[1]),null);
});

test('the actual spring thaw and visible autumn heads each lead to one seasonal story',()=>{
 const spring=forest();
 spring.s.worldTick=10900;
 World.updateIce(spring.s);
 spring.s.worldTick=14400;
 while(World.streamIce(spring.s)>=.25&&spring.s.worldTick<14600)spring.s.worldTick++;
 spring.s.worldTick--;
 assert.ok(World.streamIce(spring.s)>=.25);
 spring.p.nextObjectChoice=spring.s.worldTick+10;
 Forest.step(spring.s);
 assert.equal(spring.s.world.regionalSeasons.thaw.visited,false);
 assert.ok(World.streamIce(spring.s)<.25);
 spring.p.nextObjectChoice=0;
 arrive(spring.s,spring.p,'thaw');
 assert.equal(spring.s.world.regionalSeasons.thaw.visited,true);

 const autumn=forest('ridley',{x:.92,y:3.32});
 autumn.s.worldTick=7259;
 assert.equal(Silvergrass.newHeads(autumn.s).length,0);
 autumn.s.worldTick=7295;
 autumn.p.nextObjectChoice=7300;
 Forest.step(autumn.s);
 assert.ok(Silvergrass.newHeads(autumn.s).length);
 assert.equal(autumn.s.world.regionalSeasons.heads.visited,false);
 autumn.p.nextObjectChoice=0;
 arrive(autumn.s,autumn.p,'heads');
 assert.equal(autumn.s.world.regionalSeasons.heads.visited,true);
 assert.match(Today.collect(autumn.s).now.text,/이삭을 바라봐요/);
 Objects.regionalArrival(autumn.s,autumn.p,Forest.event);
 assert.equal(autumn.s.events.filter(e=>e.type==='world'&&e.region==='meadow').length,1);
 const saved=Forest.migrate(JSON.parse(JSON.stringify(autumn.s)));
 Admin.run(Forest,saved,'area','meadow',false);
 assert.ok(Today.collect(saved).history.every(row=>!row.text.includes('이삭')));
});

test('completed dives leave water ripples and completed takeoff leaves dry fluff',()=>{
 const {s}=forest(),traces=Traces.create();
 const water=Creek.sites(s).map(q=>q.water).find(q=>World.inStream(s,q));
 assert.ok(water);
 const grass={x:.88,y:3.42},cue=(kind,point)=>({kind,point,tracePoint:point,episode:1,completesAt:2});
 const ripple=cue('creek-kingfisher-dive',water),fluff=cue('meadow-bunting-fluff',grass);
 traces.observe(s,1,[ripple,fluff]);
 traces.observe(s,2,[ripple,fluff]);
 assert.deepEqual(traces.list(s,2).map(row=>row.kind),['creek-kingfisher-dive']);
 assert.deepEqual(traces.list(s,3).map(row=>row.kind),['creek-kingfisher-dive','meadow-bunting-fluff']);
 assert.deepEqual(traces.list(s,8).map(row=>row.kind),['meadow-bunting-fluff']);
 assert.deepEqual(traces.list(s,30),[]);
 traces.observe(s,31,[{...ripple,tracePoint:grass,episode:31,completesAt:32},
  {...fluff,tracePoint:water,episode:31,completesAt:32}]);
 traces.observe(s,32,[]);
 assert.deepEqual(traces.list(s,33),[]);
});

test('a passing friend shares a real silvergrass windbreak for three ticks and resumes its route',()=>{
 const {s,p:host}=forest('dico',{x:.8815130703,y:3.4120028629},26);
 const guest=s.individuals[0],seat={x:.9926271169,y:3.5159365645},destination={x:.7626271169,y:3.6159365645};
 s.worldTick=300;
 s.environment.calendar.start=-3600;
 s.environment.climate='C02';
 s.environment.climateMode='fixed';
 s.weather.kind='sun';
 delete s.firstDay;
 for(const p of [host,guest]){
  Object.assign(p,{active:true,B:55,Q:0,energy:81,nutrition:75,mood:90,action:'wander',nextObjectChoice:345,
   shelter:{phase:'outside',since:300},firstSouthAfter:1e9,windMeadowAfter:1e9,perchAfter:1e9});
  delete p.objectTask;
 }
 host.meadowShelter={x:host.x,y:host.y,visits:2};
 host.stroll={x:host.x,y:host.y,regional:'lee',areaVisit:'meadow',since:295,arrivedAt:297,deadline:390,linger:18,layout:s.layoutRevision};
 Object.assign(guest,seat,{stroll:{...destination,since:300,deadline:390,linger:12}});
 Objects.awardAffinity(s,host,guest);
 s.objects.friendships[Objects.pairKey(host,guest)].points=4;
 const run=()=>Forest.step(s,{visible:true,puddleOnScreen:()=>false});
 for(let i=0;i<3;i++){
  run();
  assert.equal(guest.motion.quietSeat,true);
  assert.deepEqual({x:guest.x,y:guest.y},seat);
  assert.match(Today.collect(s).now?.text,/나란히 앉아/);
 }
 assert.equal(s.events.filter(e=>e.type==='favorite-place'&&e.region==='meadow').length,1);
 run();
 assert.equal(guest.motion.quietSeat,undefined);
 assert.ok(guest.motion.distance>0);
 assert.deepEqual(guest.motion.destination,destination);
});

test('a recent fallen bamboo is visited once only after the wind calms',()=>{
 const {s}=forest('ridley',{x:1.527588662275403,y:-2.2429});
 const B=Forest.BambooGrove;
 Admin.run(Forest,s,'area','lower',true);
 const p=s.individuals[0];
 Object.assign(s.world.bambooCycle??={},{year:1,dry:[360],fallen:[],young:[],gone:[]});
 s.weather.wind=64;
 B.cycleStep(s,()=>[],Forest.event);
 assert.equal(B.logs(s)[0].fallTick,s.worldTick);
 Objects.choose(s,p,()=>.9,null,null,true);
 assert.notEqual(p.stroll?.regional,'storm-bamboo');
 assert.equal(B.logs(s)[0].lookedAt,undefined);
 s.weather.wind=12;
 s.worldTick+=20;
 p.nextObjectChoice=p.areaWalkAfter=0;
 delete p.stroll;
 delete p.objectTask;
 p.action='wander';
 arrive(s,p,'storm-bamboo');
 const log=B.logs(s)[0];
 assert.equal(log.lookedAt,s.worldTick);
 assert.match(Today.collect(s).history[0].text,/쓰러진 대나무/);
 const saved=Forest.migrate(JSON.parse(JSON.stringify(s)));
 assert.equal(B.logs(saved)[0].lookedAt,log.lookedAt);
 const friend=saved.individuals[0];
 friend.nextObjectChoice=friend.areaWalkAfter=0;
 delete friend.stroll;
 Objects.choose(saved,friend,()=>.9,null,null,true);
 assert.notEqual(friend.stroll?.stormLog,log.id);
});
