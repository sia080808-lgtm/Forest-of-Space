'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const path=require('node:path');
const web=path.join(__dirname,'../../app/src/main/assets/web');
const oldSave=JSON.parse(execFileSync(process.execPath,['-e',`
 const F=require('./engine');
 const s=F.firstGarden();
 s.version='1.3.46';s.worldTick=14475;s.started=true;s.sunlight.balance=37;
 F.World.openLake(s);F.Shelter.discoverSouth(s);
 F.layout(s,{moss:{x:.30,y:2.32}});
 F.relocate(s,s.individuals[0].id,{x:.10,y:2.35});
 console.log(JSON.stringify(F.valid(s)));
`],{cwd:web,encoding:'utf8'}));
globalThis.RidleyNative={};
globalThis.location={search:''};
const F=require(path.join(web,'engine'));
const Creek=require(path.join(web,'creek-neighbors'));

test('Android enables the creek after the usual southern unlock without preview data or free bridges',()=>{
 const first=F.firstGarden();
 assert.equal(F.World.STREAM_PREVIEW,false);
 assert.equal(F.World.streamGeometry(first),null);
 first.worldTick=oldSave.worldTick;
 assert.ok(F.World.openLake(first));
 assert.ok(F.Shelter.discoverSouth(first));
 assert.equal(F.World.streamKits(first),0);
 assert.equal(F.World.streamGeometry(first).crossings.length,0);
 assert.equal(Creek.sites(first).length,2);
});

test('Android upgrades a populated south save without moving friends or putting valuables in water',()=>{
 const s=F.migrate(oldSave);
 assert.equal(s.version,F.VERSION);
 assert.equal(s.sunlight.balance,oldSave.sunlight.balance);
 assert.deepEqual(s.patches.find(p=>p.id==='moss'),oldSave.patches.find(p=>p.id==='moss'));
 const pet=s.individuals[0],prior=oldSave.individuals[0];
 assert.deepEqual({x:pet.x,y:pet.y},{x:prior.x,y:prior.y});
 assert.ok(F.Space.route(s,pet,F.Space.socket(s,'spring'),pet.id));
 assert.ok(s.shelters.facilities.some(site=>F.Space.route(s,pet,F.Shelter.entry(site),pet.id)));
 assert.equal(s.world.waterway.bank,'outer');
 assert.equal(F.World.streamGeometry(s).crossings.length,0);
 assert.equal(Creek.sites(s).length,2);
 assert.deepEqual(F.migrate(s).world.waterway,s.world.waterway);
 F.buyWaterwayKit(s);
 const draft=F.clone(s.world.waterway);
 draft.points[5].y+=.03;
 F.setWaterway(s,draft);
 assert.equal(s.world.waterway.bank,'outer');
 assert.equal(F.World.streamKits(s),0);
 assert.equal(F.World.streamGeometry(s).crossings.length,0);
 F.valid(s);
});

test('a creek edit can be saved while friends are in an ongoing social activity',()=>{
 const s=F.create(0,2);
 s.started=true;s.worldTick=7500;s.sunlight.balance=37;
 F.World.openLake(s);assert.ok(F.Shelter.discoverSouth(s));
 for(const z of s.patches)z.S=z.W=0;
 Object.assign(s.weather,{kind:'sun',wind:10});s.climate.L=75;
 const p=s.individuals[0],fixtures=require(path.join(web,'stage2-fixtures'));
 const canopy=fixtures.pet(s,'elephan','neolbi',.62,.63);
 Object.assign(p,{x:.51,y:.65,B:60,energy:75,nutrition:60});
 s.individuals.push(canopy);
 F.Social.prepare(s);
 assert.ok(s.social.sessions.some(session=>session.type==='CANOPY'));
 const next=F.transaction(s,trial=>F.placeStreamCrossing(trial,{x:1.59,y:2.42}),()=>true);
 assert.equal(next.social.sessions.length,0);
 assert.equal(F.World.streamGeometry(next).crossings.length,1);
 assert.equal(next.sunlight.balance,23);
});

function localFriends(watch){
 const s=F.create(1760000000000,38);
 s.started=true;s.worldTick=F.Environment.SEASON_LEN*2+150;
 s.environment.tutorialDone=true;s.recruitment.serial=1;
 F.World.openLake(s);assert.ok(F.Shelter.discoverSouth(s));
 Object.assign(s.weather,{kind:'sun',wind:10,remaining:240,intensity:0,transition:0});
 const [p]=s.individuals,site=Creek.sites(s)[Number(watch)];
 Object.assign(p,{x:site.x-(watch?.08:.05),y:site.y+(watch?.02:0),action:'wander',
  B:55,nutrition:65,energy:58,mood:58,moodSync:58,nextObjectChoice:1e9,xp:150,visualStage:3,stroll:null});
 if(watch)s.individuals.push({...structuredClone(p),id:'observer-two',name:'방울이',x:site.x+.08});
 return s;
}

test('a friend rests at the log for eight ticks, gains two energy points and consumes no extra water',()=>{
 const s=localFriends(false),control=F.clone(s);
 const [pet]=s.individuals,[other]=control.individuals;
 other.creekRest={last:s.worldTick,left:0,after:s.worldTick+180};
 for(let i=0;i<8;i++){
  F.step(s);F.step(control);
  assert.equal(pet.motion.creekLog,true);
  assert.equal(pet.motion.distance,0);
 }
 const band=require(path.join(web,'vitals')).band(pet);
 assert.ok(Math.abs((pet.energy-other.energy)*band.max/100-2)<1e-8);
 assert.ok(Math.abs(pet.B-other.B)<1e-8);
 F.step(s);
 assert.ok(!pet.motion.creekLog);
 assert.equal(F.migrate(s).individuals[0].creekRest.left,0);
});

test('a completed crayfish watch earns one affinity point and persists its once-a-day limit',()=>{
 const s=localFriends(true);
 s.settings.reducedMotion=true;
 for(let i=0;i<6;i++)F.step(s);
 const [pair]=Object.values(s.objects.friendships);
 assert.equal(pair.points,1);
 assert.equal(pair.firstActivity,'creek-watch');
 assert.equal(pair.creekWatchDay,Math.floor(s.worldTick/F.Environment.DAY_SECONDS));
 const loaded=F.migrate(s);
 loaded.worldTick=F.Environment.SEASON_LEN*2+564;
 for(let i=0;i<6;i++){
  F.step(loaded);
  assert.ok(!loaded.individuals.some(p=>p.motion?.creekWatch));
 }
});

test('creek plants follow a revised riverbank and only the aquatic plants sit under the surface',()=>{
 const s=localFriends(false);
 s.sunlight.balance=20;
 const before=Creek.frame(s,F.Environment.calendar(s)).flora;
 assert.ok(before.some(p=>p.id==='creek-touch-me-not'));
 assert.ok(before.some(p=>p.id==='creek-watermilfoil'));
 for(const p of before)assert.equal(F.World.inStream(s,p),!!p.submerged);
 F.buyWaterwayKit(s);
 const draft=F.clone(F.World.streamLayout(s));
 draft.points[7].y-=.12;
 F.setWaterway(s,draft);
 const after=Creek.frame(s,F.Environment.calendar(s)).flora;
 assert.notDeepEqual(after,before);
 for(const p of after)assert.equal(F.World.inStream(s,p),!!p.submerged);
 const winter=Creek.frame(s,{...F.Environment.calendar(s),id:'winter'});
 assert.deepEqual(winter.flora,[]);
 assert.deepEqual(winter.neighbors,[]);
});

test('minnows move with actual bridge crossings and rain snails emerge only after the water settles',()=>{
 const s=localFriends(false),p=s.individuals[0],visual={};
 s.sunlight.balance=40;
 F.placeStreamCrossing(s,{x:1.59,y:2.42});
 const [bridge]=F.World.streamGeometry(s).crossings;
 const start=bridge.nodes[0],end=bridge.nodes.at(-1);
 Object.assign(p,{x:start.x,y:start.y,stroll:{...end,since:s.worldTick,deadline:s.worldTick+90,linger:20}});
 s.weather.lastRainEnd=s.worldTick-40;
 const frame=(fraction=0)=>Creek.frame(s,F.Environment.calendar(s),fraction,visual);
 assert.ok(frame().neighbors.some(p=>p.id==='creek-river-snail'));
 assert.equal(visual.schools.get(bridge.id).force,0);
 for(let i=0;i<3;i++){
  F.step(s);
  for(let f=0;f<1;f+=.05){
   const fish=frame(f).neighbors.filter(p=>p.id==='creek-minnow');
   assert.equal(fish.length,3);
   assert.ok(fish.every(p=>F.World.inStream(s,p)));
  }
 }
 assert.ok(visual.schools.get(bridge.id).force>.3);
 for(let i=0;i<4;i++){
  F.step(s);
  for(let f=0;f<1;f+=.05)frame(f);
 }
 assert.ok(visual.schools.get(bridge.id).force<.08);
 s.weather.kind='rain';
 s.weather.intensity=4;
 assert.ok(!frame().neighbors.some(p=>p.id==='creek-river-snail'));
 s.world.streamWater={rise:.85,closed:true};
 assert.deepEqual(frame().neighbors,[]);
});
