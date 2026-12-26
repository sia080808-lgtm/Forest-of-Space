const {test}=require('node:test');
const assert=require('node:assert/strict');
const F=require('../../app/src/main/assets/web/engine');
const Admin=require('../../app/src/main/assets/web/admin');
const Life=require('../../app/src/main/assets/web/wind-meadow-life');
const V=require('../../app/src/main/assets/web/vitals');
const {Ruins,World,Objects,Shelter,MeadowPuddles:Pools}=F;

function meadow(){
 const s=F.create(1,25);s.started=true;s.worldTick=140;s.environment.tutorialDone=true;
 for(const id of World.ADMIN_AREAS.slice(0,-1))Admin.run(F,s,'area',id,true);
 Admin.run(F,s,'weather','sun');Admin.run(F,s,'wind',5);s.weather.transition=0;
 return s;
}

test('only the arch, wall and steps remain and a legacy chamber can be retired safely',()=>{
 let s=meadow();
 assert.equal(Ruins.placed(s).length,2);
 assert.equal(World.meadowRuin(s).id,'wind-meadow-ruin');
 assert.equal(s.shelters.facilities.length,2);
 const before=Ruins.pose(s,'fortress-wall');
 F.storeFortressRuin(s,before.id);
 const legacy={id:'shelter-'+s.shelters.nextId++,kind:'stone',variant:'fortress-chamber',level:1,x:.58,y:4.4,base:false,revision:0};
 const p=s.individuals[0];p.x=legacy.x;p.y=legacy.y;
 p.shelter={phase:'restingInside',since:0,facilityId:legacy.id,x:p.x,y:p.y,units:Shelter.units(p),revision:0};
 s.shelters.facilities.push(legacy);
 s.placeMemories={[legacy.id]:{kind:'shelter',tick:s.worldTick,people:[{id:p.id,name:p.name}]}};
 s.world.fortressRuins['fortress-watch']={x:2.64,y:3.86,stored:true};
 s.world.fortressVines={'fortress-watch':480,'fortress-chamber':820,'fortress-wall':720};
 const fixture=F.clone(s);
 s=F.migrate(s,1);
 assert.equal(Ruins.placed(s).length,1);
 assert.equal(Ruins.pose(s,before.id).stored,true);
 assert.equal(s.shelters.facilities.some(f=>f.id===legacy.id),false);
 assert.ok(!Object.hasOwn(s.placeMemories,legacy.id));
 assert.equal(s.individuals[0].shelter.phase,'outside');
 assert.ok(F.Space.walkable(s,s.individuals[0],p.id));
 assert.ok(!Object.hasOwn(s.world.fortressRuins,'fortress-watch'));
 assert.deepEqual(s.world.fortressVines,{'fortress-wall':720});
 F.moveFortressRuin(s,{...before,flip:true},before.id);
 assert.equal(Ruins.active(s,before.id).flip,true);
 Admin.run(F,s,'area','meadow',false);
 assert.equal(Ruins.placed(s).length,0);
 Admin.run(F,s,'area','meadow',true);
 assert.equal(Ruins.placed(s).length,2);
 F.valid(s);

 fixture.shelters.stored.push(fixture.shelters.facilities.pop());
 const reloaded=F.migrate(fixture,1);
 assert.ok(!reloaded.shelters.stored.some(f=>f.id===legacy.id));
 assert.equal(F.migrate(reloaded,1).layoutRevision,reloaded.layoutRevision);
});

test('a zelkova can be planted behind a new ruin and the leeside follows the wind',()=>{
 const s=meadow(),wall=Ruins.active(s,'fortress-wall'),point={x:wall.x,y:wall.y-.18};
 s.weather.wind=78;s.weather.wind_dir=-Math.PI/2;
 const probe={...s.individuals[0],...point};
 assert.ok(F.Weather.wind(s,probe)<55);
 s.weather.wind_dir=Math.PI/2;
 assert.equal(Ruins.windCover(s,probe),0);
 assert.ok(F.Weather.wind(s,probe)>76&&F.Weather.wind(s,probe)<=F.Weather.outdoorWind(s,probe));
 assert.ok(World.meadowTreeSite(s,point));
 s.sunlight.balance=95;
 const tree={...point,id:F.Trees.nextId(s,'zelkova')};
 F.layout(s,{[tree.id]:tree},{purchase:true});
 assert.ok(F.Trees.active(s).some(t=>t.x===point.x&&t.y===point.y));
 F.valid(s);
});

test('the world ticks through the real stair approach and treads before granting rock care',()=>{
 let s=meadow();s.climate.T=55;
 const steps=Ruins.rock(s);steps.sun=75;
 let p=s.individuals[0];
 Object.assign(p,{x:2.47,y:4.70,B:54,energy:30,nutrition:65});
 const seen=new Set();
 for(let i=0;i<24&&!p.objectArrived;i++){
  F.step(s);seen.add(p.objectTask?.stairLeg);
 }
 assert.deepEqual([...seen].filter(Number.isInteger),[0,1,2]);
 assert.equal(p.objectTask.object,Ruins.STEPS);
 assert.ok(V.restingAt(p,'rock'));
 assert.equal(V.rockSun(s,Ruins.STEPS)>60,true);
 assert.throws(()=>F.storeFortressRuin(s,Ruins.STEPS),/내려온 뒤/);
 const care=s.world.fortressStepSun;
 s=F.migrate(s,1);p=s.individuals[0];
 assert.equal(p.objectTask.object,Ruins.STEPS);
 assert.equal(s.world.fortressStepSun,care);
 assert.equal(V.chill(s,p),0);
 F.valid(s);
});

test('a well-fed meadow resident takes a local walk, looks at the arch, then picks a different stop',()=>{
 const s=meadow(),p=s.individuals[0];
 Object.assign(p,{x:1.57,y:3.89,B:58,energy:74,nutrition:65});
 Objects.choose(s,p,()=>.54);
 assert.equal(p.stroll?.meadowVisit,'arch');
 const visit=p.stroll;
 for(let i=0;i<25&&visit.arrivedAt==null;i++)F.step(s);
 assert.ok(visit.arrivedAt!=null&&World.inside(s,p,World.accessTravel(s)));
 assert.equal(Objects.strollPose(s,p)?.pose,'look');
 const loaded=F.migrate(s,1);
 assert.equal(Objects.strollPose(loaded,loaded.individuals[0])?.place,'wind-meadow');
 while(p.stroll===visit)F.step(s);
 assert.equal(p.lastMeadowVisit,'arch');
 Objects.choose(s,p,()=>.54);
 assert.ok(p.stroll?.meadowVisit&&p.stroll.meadowVisit!=='arch');
 F.valid(s);
});

test('a well-fed meadow resident visits sunlit stairs for real photosynthesis and leaves for water',()=>{
 const s=meadow(),p=s.individuals[0],steps=Ruins.rock(s);
 steps.sun=75;
 Object.assign(p,{x:2.47,y:4.70,B:55,energy:74,nutrition:65});
 Objects.choose(s,p,()=>.30);
 assert.equal(p.objectTask?.object,Ruins.STEPS);
 const legs=new Set([p.objectTask.stairLeg]);
 for(let i=0;i<24&&!p.objectArrived;i++){F.step(s);legs.add(p.objectTask?.stairLeg);}
 assert.deepEqual([...legs].filter(Number.isInteger),[0,1,2]);
 assert.ok(V.restingAt(p,'rock'));
 const sunlight=steps.sun;
 F.step(s);
 assert.ok(p.motion.photosynthesizing);
 assert.ok(steps.sun<sunlight+V.SUN.clear-1e-8);
 s.world.meadowPuddles=Pools.active(s).map(q=>({...q,water:q.capacity}));
 p.B=19;
 for(let i=0;i<8&&!p.stroll?.puddle;i++)F.step(s);
 assert.ok(Pools.isId(p.stroll?.puddle));
 assert.equal(p.objectTask,undefined);
 F.valid(s);
});

function coldStairMorning({familiar=true,simultaneous=false,bridge=false}={}){
 const s=meadow();s.environment.climate='C03';s.recruitment.nextAttempt=1e9;
 if(bridge){s.sunlight.balance=500;F.placeStreamCrossing(s,{x:1.58,y:2.44});}
 Admin.run(F,s,'season',3);Admin.run(F,s,'time','morning');Admin.run(F,s,'weather','sun');
 s.weather.remaining=240;s.weather.transition=0;s.climate.T=24;
 const steps=Ruins.rock(s),approach=Ruins.stairApproach(steps),a=s.individuals[0];
 steps.sun=66;
 Object.assign(a,{x:approach.x-.07,y:approach.y+.08,B:56,nutrition:65,energy:36,windMeadowAfter:0,action:'wander'});
 const b={...F.clone(a),id:'stair-buddy',species:'bonbon',name:'엘리시',x:approach.x+.03,y:approach.y+.11,
  energy:70,B:55,nutrition:60,action:'wander',target:null,nextObjectChoice:0};
 if(!simultaneous){
  for(let i=0;i<22&&!a.objectArrived;i++)F.step(s);
  assert.ok(V.restingAt(a,'rock'));
 }
 s.individuals.push(b);
 if(familiar)s.objects.friendships={[Objects.pairKey(a,b)]:{
  ids:[a.id,b.id].sort(),points:8,last:s.worldTick,today:1,day:Math.floor(s.worldTick/1200)
 }};
 return s;
}

test('a familiar friend climbs the real treads to a free seat and both share the same sunlight reserve',()=>{
 const s=coldStairMorning(),[host,guest]=s.individuals,legs=new Set();
 for(let i=0;i<25&&!guest.objectArrived;i++){
  F.step(s);legs.add(guest.objectTask?.stairLeg);
  if(!guest.objectArrived)assert.ok(V.chill(s,guest)>0);
 }
 assert.deepEqual([...legs].filter(Number.isInteger),[0,1,2]);
 assert.equal(guest.objectTask.reason,'stairsTogether');
 assert.equal(Objects.stairPair(s).since,s.worldTick);
 assert.ok(host.x<guest.x&&F.Space.distance(host,guest)>.08&&host.y===guest.y);
 assert.ok(s.individuals.every(p=>V.restingAt(p,'rock')&&V.chill(s,p)===0));
 assert.throws(()=>F.storeFortressRuin(s,Ruins.STEPS),/내려온 뒤/);
 const loaded=F.migrate(s,1),before=V.rockSun(loaded,Ruins.STEPS);
 F.step(loaded);
 const light=F.light(loaded,Ruins.rock(loaded))>=60?V.SUN.clear:0;
 assert.ok(Math.abs(V.rockSun(loaded,Ruins.STEPS)-(before+light-2*V.SUN.use))<1e-8);
 assert.ok(Objects.stairPair(loaded));
 F.valid(loaded);
});

test('two familiar ordinary arrivals can sit together, and daytime or thirst does not reserve a social seat',()=>{
 const together=coldStairMorning({simultaneous:true});
 for(let i=0;i<40&&!Objects.stairPair(together);i++)F.step(together);
 assert.ok(Objects.stairPair(together));
 for(const caseName of ['loose-bond','afternoon','thirst','full-seat']){
  const s=coldStairMorning({familiar:caseName!=='loose-bond',bridge:caseName==='thirst'}),[host,guest]=s.individuals;
  if(caseName==='afternoon')Admin.run(F,s,'time','noon');
  if(caseName==='full-seat')host.objectTask.x=host.x=Ruins.top(Ruins.rock(s)).x;
  if(caseName==='thirst'){
   F.step(s);
   assert.equal(guest.objectTask?.reason,'stairsTogether');
   guest.B=17;
  }
  F.step(s);
  assert.notEqual(guest.objectTask?.reason,'stairsTogether');
  if(caseName==='thirst')assert.equal(guest.action,'drink');
  F.valid(s);
 }
});

test('a meadow friend can leave a free outing for a reachable wall pocket in a gale',()=>{
 const s=meadow(),p=s.individuals[0],wall=Ruins.active(s,'fortress-wall');
 s.sunlight.balance=500;
 F.placeStreamCrossing(s,{x:1.58,y:2.44});
 Object.assign(p,{x:wall.x+.28,y:wall.y,B:55,energy:72,nutrition:61});
 const outing=Objects.option(s,p,Ruins.STEPS,'rest','free',true);
 assert.ok(!outing.fail&&outing.free);
 p.objectTask={...outing,serial:s.objects.nextSession++,since:s.worldTick,remaining:15,
  deadline:s.worldTick+60,stalled:0,grade:2};
 s.weather.wind=71;s.weather.wind_dir=-Math.PI/2;p.nextObjectChoice=s.worldTick;
 assert.ok(F.Weather.wind(s,p)>=60);
 Objects.choose(s,p,()=>.97);
 assert.equal(p.objectTask,undefined);
 assert.equal(p.stroll?.windbreak,wall.id);
 assert.ok(F.Weather.wind(s,{...p,...p.stroll})<50);
 F.valid(s);
});

test('the existing lizard chooses new stone crevices and loses a den when the object is put away',()=>{
 const s=meadow();s.climate.T=57;
 const den=Life.lizardSites(s).find(site=>site.wall);
 assert.ok(den);
 Object.assign(s.individuals[0],{x:den.bask.x+.01,y:den.bask.y-.265,motion:{distance:.02}});
 const memory=Life.updateLizard(null,s,false),visit=memory?.visit;
 assert.ok(visit?.site.key.startsWith('fortress-wall'));
 assert.equal(Life.lizard(visit,visit.start+.6,false).phase,'peek');
 for(let i=0;i<6;i++){s.worldTick++;Life.updateLizard(memory,s,false);}
 assert.equal(Life.lizard(visit,s.worldTick+.4,false).phase,'bask');
 F.storeFortressRuin(s,'fortress-wall');
 assert.ok(Life.lizardSites(s).every(site=>!site.key.startsWith('fortress-wall')));
 assert.equal(Life.updateLizard(memory,s,false).visit,undefined);
});

test('a nearby thirsty friend walks to a basin and drinking draws from its stored water',()=>{
 const s=meadow(),p=s.individuals[0];
 s.world.meadowPuddles=Pools.active(s).map(q=>({...q,water:q.capacity}));
 const pool=s.world.meadowPuddles[0];
 Object.assign(p,{x:pool.x+.17,y:pool.y+.18,B:34,energy:70,nutrition:65});
 const debited=()=>F.totalWater(s)-s.ledger.rain-s.ledger.spring+s.ledger.evaporation+s.ledger.outflow+s.ledger.physiology;
 const initial=debited();
 let drank=0;
 for(let i=0;i<32;i++){
  F.step(s);
  if(p.motion?.rainSip==='drink')drank+=p.motion.water;
 }
 assert.ok(drank>0);
 assert.ok(pool.water<pool.capacity);   // 마신 만큼 줄지만 땅속 물이 조금씩 스며 정확히 그만큼은 아니다(합계는 아래 원장으로 본다)
 assert.equal(Math.abs(debited()-initial)<1e-6,true);
 // 1.3.222: 물량이 세 배가 되어 이 웅덩이는 32틱 안에 바닥나지 않는다(예전에는 비워서 다음 웅덩이로 옮겼다).
 assert.ok(pool.water>0);
 F.valid(s);
});
