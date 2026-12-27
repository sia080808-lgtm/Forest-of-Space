const {test}=require('node:test');
const assert=require('node:assert/strict');
const F=require('../../app/src/main/assets/web/engine');
const Cards=require('../../app/src/main/assets/web/object-cards');
const Sh=F.Shelter;

function garden(){
 const s=F.create(0,18);
 s.started=true;
 s.environment.tutorialDone=true;
 s.recruitment.nextAttempt=1e9;
 F.World.openLake(s);
 return s;
}
function discover(s,{legacy=false}={}){
 s.worldTick=7199;
 F.step(s);
 if(legacy)Sh.discoverSouth(s);
 else{
  s.sunlight.balance=70;
  F.unlockArea(s,'south');
 }
 return s.shelters.facilities.find(Sh.isRock);
}

test('an existing lake save buys the south once and preserves all three ordinary shelters',()=>{
 const old=garden();
 old.shelters.unlocked=true;
 Sh.build(old,null,'add',{x:1.35,y:.03});
 Sh.build(old,null,'add',{x:.45,y:.012});
 old.worldTick=7198;
 const entrance=F.World.entrance(old),s=F.migrate(JSON.parse(JSON.stringify(old)));
 F.step(s);
 assert.equal(F.World.southOpen(s),false);
 assert.equal(F.Space.walkable(s,{x:2,y:1.60}),false);
 assert.equal(F.Space.walkable(s,{x:.67,y:-.53}),false);
 assert.equal(F.Space.walkable(s,{x:1.54,y:2.21}),false);
 F.step(s);
 assert.equal(F.World.southOpen(s),false);
 s.sunlight.balance=70;
 F.unlockArea(s,'south');
 assert.equal(s.sunlight.balance,0);
 const f=s.shelters.facilities.find(Sh.isRock);
 assert.equal(s.shelters.facilities.length,4);
 assert.equal(f.level,1);
 assert.deepEqual(s.shelters.facilities.filter(f=>!Sh.isRock(f)),old.shelters.facilities);
 assert.deepEqual(F.World.entrance(s),entrance);
 assert.ok(F.Space.route(s,F.Space.socket(s,'spring'),Sh.entry(f)));
 assert.ok(F.Space.route(s,{x:1.03,y:1.05},{x:2.23,y:1.70}));
 assert.equal(F.World.viewBounds(s).y0,F.World.REGIONS.forest.y0);
 assert.equal(F.Space.walkable(s,{x:.67,y:-.53}),false);
 assert.ok(s.events.some(e=>/남쪽 숲.*바위쉼터/.test(e.text)));
 F.advance(s,6);
 assert.equal(s.events.filter(e=>e.discovery==='south-rock-shelter').length,1);
 F.valid(s);
});

test('a previous north-side placement is preserved but inaccessible until the grove opens',()=>{
 const s=garden();discover(s,{legacy:true});
 const north={x:.67,y:-.53},meadow={x:1.54,y:2.21};
 F.layout(s,{'zelkova-1':meadow});
 s.world.trees.push({id:'cherry-1',...north,growthAge:0});
 Object.assign(s.individuals[0],{x:.80,y:-.53});
 const loaded=F.migrate(F.clone(s));
 assert.deepEqual(loaded.world.regions,s.world.regions);
 assert.deepEqual(loaded.shelters.facilities,s.shelters.facilities);
 assert.equal(F.World.areaContains(loaded,north),false);
 assert.ok(F.World.areaContains(loaded,loaded.individuals[0]));
 assert.throws(()=>F.validateLayout(loaded,{'cherry-2':north}),/북쪽 샛길/);
 F.valid(loaded);
 for(const [id,point] of [['cherry-1',north],['zelkova-1',meadow]]){
  const tree=loaded.world.trees.find(t=>t.id===id);
  assert.deepEqual({x:tree.x,y:tree.y},point);
 }
});

test('rock shelter keeps its identity, mirror and upgrades through moving, storage, reload and selected restoration',()=>{
 const s=garden(),f=discover(s,{legacy:true}),id=f.id;
 assert.equal(Cards.model(s,id).name,'바위쉼터');
 Sh.build(s,id,'move',{x:.92,y:1.61,flip:true});
 Sh.build(s,id,'store');
 assert.equal(Sh.facility(s,id),undefined);
 const loaded=F.migrate(JSON.parse(JSON.stringify(s)));
 F.advance(loaded,2);
 assert.equal(loaded.shelters.facilities.some(Sh.isRock),false);
 assert.equal(loaded.shelters.unlocked,false);
 Sh.build(loaded,id,'restore');
 let live=Sh.facility(loaded,id);
 assert.deepEqual([live.kind,live.x,live.y,live.flip],['stone',.92,1.61,true]);
 loaded.shelters.unlocked=true;
 for(const [level,capacity,seats] of [[1,12,3],[2,16,4],[3,24,5]]){
  if(level>1){
   const before=Sh.transform(live);
   // Simulate the level recorded in an old save, with no new upgrade action.
   live.level=level;
   const legacy=F.migrate(JSON.parse(JSON.stringify(loaded)));
   live=Sh.facility(legacy,id);
   loaded.shelters=legacy.shelters;
   assert.throws(()=>Sh.build(loaded,id,'expand'),/쉼터 배치/);
   assert.ok(Sh.transform(live).extra>before.extra);
   assert.ok(Sh.transform(live).sy>before.sy);
  }
  const standard={...live,kind:undefined};
  assert.equal(live.level,level);
  assert.equal(Sh.capacity(live),capacity);
  assert.equal(Sh.seats(live),seats);
  assert.deepEqual(Sh.polygon(live),Sh.polygon(standard));
 }
 assert.match(Cards.model(loaded,id).name,/큰 바위쉼터/);
 Sh.build(loaded,id,'store');
 Sh.build(loaded,null,'add',{x:1.35,y:.03});
 assert.equal(Sh.storedFor(loaded,'restore',id).level,3);
 Sh.build(loaded,id,'restore');
 assert.equal(Sh.facility(loaded,id).level,3);
 F.valid(loaded);
});

test('all adult species can walk into the level-one rock shelter',()=>{
 for(const species of ['ridley','neolbi','superbum','bonbon','bosong','jureong','duri']){
  const s=garden(),f=discover(s),e=Sh.entry(f),p=s.individuals[0];
  s.worldTick=8200;
  Object.assign(s.weather,{kind:'cloud',wind:10,intensity:0,remaining:240,transition:0});
  Object.assign(p,{species,xp:150,visualStage:3,x:e.x+.01,y:e.y+.07,energy:60,mood:75,B:55,nutrition:60,
   action:'rest',target:'shelter',sleepHere:false,stroll:null,objectTask:null,nextObjectChoice:0,shelter:{phase:'outside',since:0}});
  for(let n=0;n<45&&!Sh.inside(s,p);n++)F.step(s);
  assert.equal(p.shelter.facilityId,f.id,species);
  assert.ok(Sh.inside(s,p),species);
  assert.throws(()=>Sh.build(s,f.id,'store'),/쉼터 안이나 입구/);
  if(species==='superbum'){
   s.worldTick=8400;
   p.energy=80;
   for(let n=0;n<20&&p.shelter.facilityId===f.id;n++)F.step(s);
   assert.notEqual(p.shelter.facilityId,f.id);
   assert.ok(p.y>1.25,'the exit is near the rock shelter');
  }
 }
});

test('a free morning walk can reach the southern meadow and yields when the friend needs water',()=>{
 const s=garden(),p=s.individuals[0],O=F.Objects;
 discover(s);
 s.worldTick=7300;
 Object.assign(s.weather,{kind:'sun',wind:30,intensity:0,remaining:240,transition:0});
 Object.assign(p,{x:.87,y:.98,B:55,nutrition:65,energy:74,action:'wander',target:null,shelter:{phase:'outside',since:0}});
 O.release(s,p);
 delete p.stroll;
 p.nextObjectChoice=0;
 // 고정한 난수로 분기를 고른다. 성격이 산책 확률을 움직이므로 여기서는 중립으로 둔다.
 p.personality={version:1,a:0,c:0,e:0};
 const rolls=[.6,.9,.01,.75,.5],rng=()=>rolls.shift()??.5;
 O.choose(s,p,rng);
 assert.ok(p.stroll?.south);
 assert.ok(p.stroll.y>1.25);
 assert.equal(p.stroll.board,undefined);
 assert.match(O.reason(s,p),/남쪽 숲/);
 for(let n=0;n<110&&p.stroll?.arrivedAt==null;n++)F.step(s);
 assert.ok(p.stroll?.arrivedAt>=7300);
 assert.ok(p.y>1.25);
 p.B=15;p.nextObjectChoice=0;
 O.choose(s,p,()=>.5);
 assert.equal(p.stroll?.south,undefined);
 assert.equal(p.action,'drink');
});

function discoveryWalkGarden(){
 const s=garden(),p=s.individuals[0];
 Object.assign(s.environment,{climate:'C01',climateMode:'fixed'});
 Object.assign(s.weather,{kind:'sun',wind:8,intensity:0,remaining:240,transition:0});
 Object.assign(p,{x:.86,y:.94,B:59,energy:76,nutrition:61,action:'wander',target:null,nextObjectChoice:7300});
 discover(s);
 p.nextObjectChoice=0;
 return s;
}

test('only one friend walks via the shore on discovery day, including across a save and a hidden preview',()=>{
 let s=discoveryWalkGarden();
 const p=s.individuals[0],second={...F.clone(p),id:'forest-walk-friend',x:1.05,y:.35};
 s.individuals.push(second);
 assert.equal(s.world.southWalk.until,8400);
 F.step(s,{visible:false});
 assert.ok(s.world.southWalk);
 assert.ok(s.individuals.every(q=>!q.stroll?.firstSouth));
 const loaded=F.migrate(JSON.parse(JSON.stringify(s)));
 for(const q of loaded.individuals){
  F.Objects.release(loaded,q);
  delete q.stroll;
  q.nextObjectChoice=0;
 }
 s=F.step(F.copyForTick(loaded));
 const walkers=s.individuals.filter(q=>q.stroll?.firstSouth);
 assert.equal(walkers.length,1);
 const id=walkers[0].id,shore={...walkers[0].stroll.shore};
 assert.equal(s.world.southWalk,undefined);
 assert.match(F.Objects.reason(s,walkers[0]),/호숫가를 돌아/);
 s=F.migrate(JSON.parse(JSON.stringify(s)));
 let crossedShore=false;
 for(let i=0;i<110;i++){
  s=F.step(F.copyForTick(s));
  const walker=s.individuals.find(q=>q.id===id);
  assert.ok(s.individuals.every(q=>q.id===id||!q.stroll?.firstSouth));
  assert.ok(walker.motion.path.every(q=>!F.World.inWater(s,q)));
  if(!walker.stroll?.shore&&!crossedShore){
   assert.ok(F.Space.distance(shore,walker)<.001);
   crossedShore=true;
  }
  if(walker.stroll?.arrivedAt!=null){
   assert.ok(crossedShore);
   assert.equal(F.World.regionAt(s,walker),'south');
   assert.equal(F.Objects.strollPose(s,walker,s.worldTick+5).pose,'look');
   F.advance(s,10);
   assert.ok(s.individuals.every(q=>!q.stroll?.firstSouth));
   assert.equal(s.trailMemories?.['first-south']?.individual,id);
   F.valid(s);
   return;
  }
 }
 assert.fail('the selected friend should reach the southern meadow');
});

test('the first walk yields immediately to care and an unused discovery expires at the next dawn',()=>{
 for(const interruptedBy of ['water','snow','held']){
  const s=discoveryWalkGarden(),p=s.individuals[0];
  F.step(s);
  assert.ok(p.stroll?.firstSouth);
  assert.ok(p.nextObjectChoice>s.worldTick+1);
  if(interruptedBy==='water')p.B=15;
  if(interruptedBy==='snow')Object.assign(s.weather,{kind:'snow',intensity:75,transition:0});
  F.step(s,{held:interruptedBy==='held'?p.id:null});
  assert.equal(p.stroll?.firstSouth,undefined);
  if(interruptedBy==='water')assert.equal(p.action,'drink');
  assert.equal(s.world.southWalk,undefined);
 }
 const expired=discoveryWalkGarden();
 expired.worldTick=expired.world.southWalk.until-1;
 F.step(expired);
 assert.equal(expired.world.southWalk,undefined);
 assert.ok(expired.individuals.every(q=>!q.stroll?.firstSouth));
 const old=discoveryWalkGarden();
 delete old.world.southWalk;
 const loaded=F.migrate(JSON.parse(JSON.stringify(old)));
 for(let i=0;i<95;i++){
  F.step(loaded);
  assert.ok(loaded.individuals.every(q=>!q.stroll?.firstSouth));
 }
});

test('nearby leaf shade does not replace the first walk in its departure tick',()=>{
 const s=discoveryWalkGarden(),p=s.individuals[0];
 s.individuals.push({...F.clone(p),id:'z-host',species:'neolbi',B:57,x:.90,y:.93});
 F.step(s);
 assert.ok(p.stroll?.firstSouth);
 assert.ok(p.motion.distance>0);
 assert.ok(s.social.sessions.every(q=>!q.ids.includes(p.id)));
});

test('fern-side leisure walks slow down locally and only longer meadow visits sit',()=>{
 const s=discoveryWalkGarden(),O=F.Objects;
 require('../../app/src/main/assets/web/admin').run(F,s,'area','lower',true);
 const p=s.individuals[0];
 delete s.world.southWalk;
 const target={x:.39,y:-.59};
 const record=q=>({...q,south:true,since:s.worldTick,deadline:s.worldTick+90,linger:16});
 Object.assign(p,{x:.35,y:-.344,stroll:record(target)});
 const slow=O.stroll(s,p);
 assert.equal(slow.kind,'slow');
 Object.assign(p,{x:.35,y:-.344,stroll:{...record(target),south:undefined}});
 delete p.walkPlan;
 const ordinary=O.stroll(s,p);
 assert.ok(slow.distance<ordinary.distance*.85);
 Object.assign(p,{x:.35,y:-.53,stroll:record(target)});
 delete p.walkPlan;
 const farther=O.stroll(s,p);
 assert.ok(farther.distance>slow.distance);
 const end=q=>Object.assign(record(q),{arrivedAt:s.worldTick});
 p.stroll=end(target);
 assert.equal(O.strollPose(s,p,s.worldTick+8).pose,'look');
 const meadow={x:1.62,y:1.84};
 Object.assign(p,meadow,{stroll:end(meadow)});
 assert.deepEqual(O.strollPose(s,p,s.worldTick+8),{pose:'sit',meadow:true});
 p.stroll.linger=12;
 assert.equal(O.strollPose(s,p,s.worldTick+8).pose,'look');
});

test('six shelters per type include storage, new copies start small and legacy levels survive reload',()=>{
 const admin=require('../../app/src/main/assets/web/admin');
 const s=F.create(0,17);
 s.started=true;s.environment.tutorialDone=true;s.recruitment.nextAttempt=1e9;
 for(const area of F.World.ADMIN_AREAS)if(!F.World.areaOpen(s,area))admin.run(F,s,'area',area,true);
 s.sunlight.balance=1200;
 F.placeStreamCrossing(s,{x:1.58,y:2.43});
 s.shelters.unlocked=true;const start=s.sunlight.balance;
 const [base,rock]=s.shelters.facilities;
 base.level=3;rock.level=2;
 Sh.build(s,base.id,'move',{x:.24,y:1.18});
 Sh.build(s,rock.id,'move',{x:1.56,y:1.20,flip:true});
 const sites=[[.25,-.38],[.8,2.04],[1.52,-.46],[1.78,-1.48],[.36,-1.62],[1.2,.50],[.53,-2.46],[2.22,1.86],[2.1,-.88],[2.36,-2.05]];
 for(const [i,[x,y]] of sites.entries()){
  const src=i%2?rock:base;
  assert.ok(Sh.canCopy(s,src));
  F.purchaseShelter(s,src.id,'copy',{x,y});
  const built=s.shelters.facilities.at(-1);
  assert.equal(built.level,1);
  assert.equal(!!built.flip,!!src.flip);
  assert.equal(Sh.isRock(built),Sh.isRock(src));
 }
 assert.equal(s.sunlight.balance,start-10*F.Sunlight.prices.shelter);
 assert.equal(new Set(s.shelters.facilities.map(f=>f.id)).size,12);
 assert.equal(Sh.standardRoom(s),false);
 assert.throws(()=>Sh.build(s,null,'add',{x:0,y:0}),/최대 6/);
 Sh.build(s,rock.id,'store');
 const saved=F.clone(s);
 for(const src of [base,s.shelters.facilities.find(Sh.isRock)]){
  assert.equal(Sh.canCopy(s,src),false);
  assert.throws(()=>F.purchaseShelter(s,src.id,'copy',{x:1.56,y:1.2}),/최대 6/);
 }
 assert.deepEqual(s,saved);
 const loaded=F.migrate(JSON.parse(JSON.stringify(s)));
 assert.equal(Sh.storedFor(loaded,'restore',rock.id).level,2);
 F.purchaseShelter(loaded,rock.id,'restore');
 assert.equal(Sh.facility(loaded,rock.id).level,2);
 assert.equal(Sh.facility(loaded,base.id).level,3);
 assert.equal(loaded.sunlight.balance,s.sunlight.balance);
 F.valid(loaded);
});

test('ordinary walks avoid the roof and side of a mirrored or upgraded rock shelter',()=>{
 const s=garden(),rock=discover(s),visitor=s.individuals[0];
 for(const flip of [false,true])for(const level of [1,3]){
  rock.level=level;rock.flip=flip;
  const t=Sh.transform(rock),point=(x,y)=>({x:(t.x+(flip?500-x:x)*(220+t.extra)/500)/360,y:(t.y+y*t.sy)/576});
  const roof=point(443,227);
  assert.equal(F.Space.walkable(s,roof,visitor.id),false,`roof ${flip} level ${level}`);
  assert.equal(F.Space.walkable(s,Sh.entry(rock),visitor.id),true,`door ${flip} level ${level}`);
  const from=point(520,227),end=point(420,227);
  assert.equal(F.Space.segment(s,from,end,visitor.id),false);
 }
});

test('Elephan keeps its rock shelter while rain or cold persists near an unavailable umbrella guest',()=>{
 for(const [reason,intensity] of [['shelterRain',70],['warm',24]]){
  const s=garden(),rock=discover(s);
  s.worldTick=8580;Object.assign(s.weather,{kind:'rain',intensity,wind:10,remaining:240,transition:0});
  s.environment.windTarget=10;s.climate.T=22;s.environment.climateBlend=0;delete s.environment.climateFrom;
  const host=s.individuals[0];
  Object.assign(host,{species:'neolbi',xp:150,visualStage:3,B:64,nutrition:74,energy:83,action:'rest',target:'shelter',nextObjectChoice:0});
  const seat=Sh.seat(s,rock,host);
  Object.assign(host,seat);
  host.shelter={...seat,phase:'restingInside',facilityId:rock.id,units:Sh.units(host),since:s.worldTick-8,entered:s.worldTick-8,revision:rock.revision};
  host.objectTask={object:'shelter',kind:'rest',reason,...seat,serial:s.objects.nextSession++,since:s.worldTick-8,grade:2,remaining:18,stalled:0,deadline:s.worldTick+30};
  const door=Sh.entry(rock,seat),other={...F.clone(host),id:'outside-test',species:'ridley',x:door.x+.12,y:door.y+.13,
   B:65,energy:83,target:null,action:'wander',objectTask:null,shelter:{phase:'outside',since:s.worldTick},nextObjectChoice:s.worldTick+240};
  s.individuals.push(other);
  for(let i=0;i<150;i++){
   F.step(s,{held:other.id});
   assert.equal(host.shelter.phase,'restingInside',reason+' '+i);
  }
  assert.equal(host.shelter.facilityId,rock.id);
 }
});
