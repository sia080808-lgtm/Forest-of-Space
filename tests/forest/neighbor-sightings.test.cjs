const {test}=require('node:test');
const assert=require('node:assert/strict');
const F=require('../../app/src/main/assets/web/engine');
const Today=require('../../app/src/main/assets/web/today');
const Album=require('../../app/src/main/assets/web/photo-album');
const Guide=require('../../app/src/main/assets/web/observation-guide');
const W=F.World;

test('live neighbor observations persist once and do not register in hidden or inactive worlds',()=>{
 const s=F.create(0,18);
 const observed=['lake-carp','lake-catfish','shore-bird','meadow-cricket','meadow-butterfly','constructor'];
 const found=()=>Object.keys(s.discoveries).filter(id=>observed.includes(id));
 F.step(s,{neighborSightings:observed});
 assert.deepEqual(found(),[]);
 s.started=true;
 F.step(s,{visible:false,neighborSightings:observed});
 assert.deepEqual(found(),[]);
 F.step(s,{neighborSightings:observed});
 const tick=s.worldTick;
 assert.deepEqual(found(),observed.slice(0,-1));
 F.step(s,{neighborSightings:observed});
 assert.equal(s.events.filter(e=>observed.includes(e.discovery)).length,5);
 const loaded=F.migrate(JSON.parse(JSON.stringify(s)),s.savedAt);
 for(const id of found())assert.equal(loaded.discoveries[id].tick,tick);
});

test('album captions use the real season, open region and whole forest view',()=>{
 const s=F.create();
 assert.equal(Album.caption(s,{x:.5,y:.5},false),'봄 1일째 · 이끼의 숲');
 assert.equal(Album.caption(s,{x:2,y:.55},false),'봄 1일째');
 s.world.regions.push('lakeshore','south');
 s.worldTick=2*F.Environment.SEASON_LEN+F.Environment.DAY_SECONDS;
 assert.equal(Album.caption(s,{x:2,y:.55},false),'가을 2일째 · 동쪽 호수');
 assert.equal(Album.caption(s,{x:2,y:1.55},false),'가을 2일째 · 남쪽 숲');
 assert.equal(Album.caption(s,{x:2,y:1.55},true),'가을 2일째 · 숲 전체');
});

test('pillbugs follow the crevice and stop appearing when it is stored',()=>{
 const s=F.create(),crevice=F.Objects.patch(s,'crevice');
 assert.equal(W.sighting(s,'pillbug'),null);
 W.openLake(s);
 Object.assign(crevice,{x:1.45,y:.71});
 Object.assign(s.neighbor,{stage:'visiting',visits:2});
 const before=F.clone(s),sighting=W.sighting(s,'pillbug');
 assert.equal(sighting.region,'lakeshore');
 assert.deepEqual(sighting.point,{x:crevice.x+.04,y:crevice.y+.02});
 assert.deepEqual(Today.collect(s).now.target,{point:sighting.point,neighbor:true});
 assert.deepEqual(s,before);
 s.patches=s.patches.filter(p=>p!==crevice);
 assert.equal(Today.collect(s).now,null);
});

test('pillbugs visit a damp spare crevice and keep the same spot across a save',()=>{
 const s=F.create(0,8);
 s.started=true;
 s.environment.tutorialDone=true;
 s.recruitment.nextAttempt=1e9;
 F.layout(s,{'crevice-2':{x:.85,y:.58}});
 F.storeObject(s,'crevice');
 F.storeObject(s,'moss');
 const crevice=F.Objects.patch(s,'crevice-2');
 s.worldTick=660;
 s.climate.L=24;
 s.weather.kind='rain';
 s.weather.remaining=240;
 const advance=(world,ticks)=>{
  const refuge=F.Objects.patch(world,'crevice-2');
  for(let i=0;i<ticks;i++){
   if(world.weather.remaining<2)world.weather.remaining=240;
   refuge.S=refuge.cap*.7;
   refuge.W=0;
   F.step(world,{visible:false});
  }
 };
 advance(s,119);
 assert.equal(W.pillbugPoint(s),null);
 advance(s,1);
 assert.equal(s.neighbor.site,crevice.id);
 const point=W.pillbugPoint(s);
 assert.deepEqual(point,{x:crevice.x+.04,y:crevice.y+.02});
 assert.deepEqual(s.events.find(e=>e.viewPoint?.x===point.x&&e.viewPoint?.y===point.y)?.viewPoint,point);
 const loaded=F.migrate(F.clone(s));
 assert.deepEqual(W.sighting(loaded,'pillbug'),W.sighting(s,'pillbug'));
 assert.ok(F.Creatures.pillNear(loaded,crevice));
 F.step(loaded);
 assert.deepEqual(loaded.discoveries.neighbor?.viewPoint,point);
 advance(loaded,179);
 assert.deepEqual(W.pillbugPoint(loaded),point,'the longer visit is still in progress');
 advance(loaded,60);
 assert.equal(W.pillbugPoint(loaded),null);
 assert.equal(loaded.neighbor.cooldown,480);
 F.storeObject(s,crevice.id);
 assert.equal(W.pillbugPoint(s),null);
 assert.equal(F.Creatures.pillNear(s,crevice),false);
});

test('the guide finds visible adult lake neighbors at their current coordinates',()=>{
 const s=F.create();
 W.openLake(s);
 Object.assign(s.weather,{kind:'sun',intensity:0,wind:8});
 s.worldTick=3600;
 const frog={id:'live-frog',kind:'tadpole',x:1.62,y:.55,born:3600};
 const dragonfly={id:'live-dragonfly',kind:'nymph',x:2.62,y:.91,born:3600};
 s.world.lake.life=[frog,dragonfly];
 assert.equal(Today.collect(s).now,null);
 frog.kind='frog';frog.dive=s.worldTick;
 assert.match(Today.collect(s).now.text,/개구리/);
 dragonfly.kind='dragonfly';
 assert.match(Today.collect(s).now.text,/잠자리/);
 const id=Today.collect(s).now.id;
 dragonfly.x=2.52;
 assert.equal(Today.collect(s).now.id,id);
 assert.equal(W.sighting(s,'dragonfly').point.x,2.52);
 s.worldTick+=F.Environment.TIME_START.night;
 assert.equal(W.sighting(s,'dragonfly'),null);
 assert.match(Today.collect(s).now.text,/개구리/);
 s.worldTick=3600+F.Environment.TIME_START.dawn;
 assert.ok(W.sighting(s,'dragonfly'));
 Object.assign(s.weather,{kind:'rain',intensity:.4});
 assert.equal(W.sighting(s,'dragonfly'),null);
 Object.assign(s.weather,{kind:'sun',wind:60});
 assert.equal(W.sighting(s,'dragonfly'),null);
 s.environment.climate='C03';s.worldTick=10800+W.ICE.freeze;
 assert.equal(W.frozen(s),true);
 assert.equal(Today.collect(s).now,null);
});

test('habitat observations store the first real point per scene and Today retains it after event pruning',()=>{
 const s=F.create(0,18);s.started=true;s.worldTick=7270;W.openLake(s);
 F.Shelter.discoverSouth(s);
 const point={x:1.76,y:1.92};
 const observation=new Map([['hedgehog-leaf-rest',point],['shore-bird-bath',{x:.40,y:.56}],['ant-leaf-carry',null]]);
 F.step(s,{visible:false,habitatSightings:observation});
 assert.equal(s.discoveries['hedgehog-leaf-rest'],undefined);
 F.step(s,{habitatSightings:observation});
 assert.deepEqual(s.discoveries['hedgehog-leaf-rest'].viewPoint,point);
 assert.equal(s.discoveries['shore-bird-bath'],undefined);
 assert.equal(s.discoveries['ant-leaf-carry'],undefined);
 const savedAt=s.discoveries['hedgehog-leaf-rest'].tick;
 F.step(s,{habitatSightings:new Map([['hedgehog-leaf-rest',{x:2.05,y:1.92}]])});
 assert.equal(s.discoveries['hedgehog-leaf-rest'].tick,savedAt);
 s.events=[];s.worldTick+=1200;
 const loaded=F.migrate(JSON.parse(JSON.stringify(s)),s.savedAt);
 assert.deepEqual(Today.collect(loaded).habitats[0].target,{point,neighbor:true});
});


test('first observation keeps the time and weather of the frame before the engine advances',()=>{
 const s=F.create(0,18);s.started=true;s.worldTick=179;
 Object.assign(s.weather,{kind:'cloud',wind:1,remaining:200,transition:0});
 const spot={x:.4,y:.52};
 F.step(s,{habitatSightings:new Map([['ant-leaf-carry',spot]])});
 const entry=s.discoveries['ant-leaf-carry'];
 assert.equal(s.worldTick,180);
 assert.deepEqual(entry.viewContext,{phase:'morning',weather:'cloud',season:'spring',day:1});
 assert.match(Today.collect(s).habitats[0].label,/봄 1일째 · 아침 · 흐림/);
 delete entry.viewContext;
 assert.equal(Today.collect(s).habitats[0].label,'처음 본 자리');
});


test('encyclopedia reads actual lake stages and timed meadow and shore neighbors without making a discovery',()=>{
 const s=F.create(0,18),sightings=()=>Guide.live(s,F);
 s.started=true;
 assert.match(Guide.guide(s,F,'frog','lakeshore',sightings()).text,/첫 봄/);
 assert.match(Guide.guide(s,F,'meadow-cricket','south',sightings()).text,/첫 여름/);
 s.worldTick=7296;
 assert.ok(W.openLake(s));
 assert.ok(F.Shelter.discoverSouth(s));
 Object.assign(s.weather,{kind:'sun',intensity:0,transition:0,wind:8,remaining:240});
 s.world.lake.life=[{kind:'eggs',id:'test-eggs',x:2.05,y:.5,born:7290}];
 const before=JSON.stringify(s),water=sightings();
 assert.deepEqual(water.get('frog').point,{x:2.05,y:.5});
 assert.ok(water.has('shore-bird'));
 assert.ok(water.has('lake-carp'));
 assert.equal(JSON.stringify(s),before);
 s.weather.wind=50;
 const absent=Guide.guide(s,F,'shore-bird','lakeshore',sightings());
 assert.equal(absent.live,undefined);
 assert.equal(absent.action,'주로 나타나는 지역 보기');
 s.worldTick=7883;
 s.weather.wind=8;
 assert.ok(sightings().has('meadow-cricket'));
 s.worldTick=14824;
 delete s.environment.cherryThawTick;
 F.step(s);
 assert.ok(sightings().has('meadow-butterfly'));
 assert.equal(s.discoveries['meadow-cricket'],undefined);
 assert.equal(s.world.neighborObservations,undefined);
});
