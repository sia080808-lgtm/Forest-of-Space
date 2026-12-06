const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const web=path.resolve(__dirname,'../../app/src/main/assets/web');
const F=require(web+'/engine');
const South=require(web+'/south-neighbors');
const W=F.World,E=F.Environment;

function garden(tick,rainAge){
 const s=F.create(0,18);s.started=true;s.environment.tutorialDone=true;
 s.worldTick=Math.max(7201,tick);W.openLake(s);F.Shelter.discoverSouth(s);
 s.worldTick=tick;s.environment.calendar.start=0;s.climate.T=58;
 Object.assign(s.weather,{kind:'sun',wind:8,intensity:0,transition:0});
 if(rainAge!==undefined)s.weather.lastRainEnd=tick-rainAge;
 return s;
}
const visits=s=>South.visits(s,E.calendar(s));
const meadow=[{x:.375,y:1.688,depth:1.704},{x:.484,y:1.731,depth:1.748}];

test('south visits use unlock, season, rain end, and daylight without changing RNG or the save',()=>{
 for(const [kind,s] of [
  ['grasshopper',garden(19640)],
  ['land-snail',garden(17360,96)],
  ['hedgehog',garden(16159)],
  ['squirrel',garden(7276)],
  ['salamander',garden(17274,29)]
 ]){
  const before=F.clone(s),event=visits(s).find(q=>q.kind===kind);
  assert.ok(event,kind);
  const cache={},pose=South.frame(cache,s,event,s.worldTick+.2,meadow,false);
  assert.ok(pose&&pose.opacity>.45,kind);
  assert.equal(W.regionAt(s,pose),'south');
  assert.equal(W.inWater(s,pose),false);
  assert.deepEqual(s,before);
  s.weather.kind='rain';s.weather.intensity=100;
  assert.deepEqual(visits(s),[]);
  s.weather.kind='sun';s.world.regions=['forest','lakeshore'];
  assert.deepEqual(visits(s),[]);
 }
});

test('close friends cue one grasshopper hop and reduced motion holds each species in a visible pose',()=>{
 const s=garden(19640),event=visits(s).find(q=>q.kind==='grasshopper'),memo={};
 Object.assign(s.individuals[0],{x:meadow[0].x,y:meadow[0].depth});
 const at=event.at+6;
 const begin=South.frame(memo,s,event,at,meadow,false);
 const air=South.frame(memo,s,event,at+.32,meadow,false);
 const landed=South.frame(memo,s,event,at+2,meadow,false);
 assert.equal(begin.x,meadow[0].x);
 assert.ok(air.lift>=8&&air.x>begin.x);
 assert.equal(landed.x,meadow[1].x);
 assert.equal(South.frame(memo,s,event,at+6,meadow,false).x,landed.x);
 const held=South.frame({},s,event,at+6,meadow,true);
 assert.equal(held.x,meadow[0].x);
 assert.equal(held.lift,0);

 const autumn=garden(7276),squirrel=visits(autumn).find(q=>q.kind==='squirrel');
 const planted={id:'zelkova-1',x:1.06,y:2.32,growthAge:1800};
 autumn.world.trees=[planted];
 const atAge=age=>South.frame({},autumn,squirrel,squirrel.at+age,[],false);
 const landing=atAge(21.98),grip=atAge(22.02);
 assert.equal(landing.climb,undefined);
 assert.ok(landing.lift<.2);
 assert.equal(grip.frame,0);
 assert.ok(grip.climb&&grip.depth>planted.y);
 assert.ok(Math.abs(grip.x-planted.x)<.02);
 const strides=[22.36,22.66,23,23.27,23.55,23.84,24.1].map(atAge);
 assert.deepEqual(strides.map(q=>q.frame),[1,2,3,2,1,2,4]);
 assert.ok(strides.every((q,i)=>q.y<(i?strides[i-1]:grip).y&&!q.behindTree));
 const behind=atAge(24.42);
 assert.equal(behind.frame,5);
 assert.ok(behind.behindTree&&behind.depth<planted.y&&behind.opacity>.95);
 assert.equal(atAge(24.91),null);
 const resting=South.frame({},autumn,squirrel,squirrel.at+23,[],true);
 assert.equal(resting.lift,0);
 assert.equal(resting.frame,1);
 assert.equal(resting.climb,undefined);
});

test('squirrels use planted trees, finish on the ground without them and stop using a moved or stored tree',()=>{
 const s=garden(7276),event=visits(s).find(q=>q.kind==='squirrel');
 const at=(age,memo={})=>South.frame(memo,s,event,event.at+age,[],false);
 const empty=at(23);
 assert.ok(empty&&empty.climb===undefined&&W.regionAt(s,empty)==='south');
 const t={id:'zelkova-1',x:1.06,y:2.32,growthAge:1800};
 s.world.trees=[t];
 F.valid(s);
 const memo={},grip=at(22.1,memo);
 assert.ok(grip.climb&&Math.abs(grip.x-t.x)<.06);
 F.layout(s,{[t.id]:{x:2.05,y:1.78}});
 assert.equal(at(22.35,memo),null,'a live visit never jumps to a tree that was moved');
 const relocated=at(22.1);
 assert.ok(relocated.climb&&Math.abs(relocated.x-2.05)<.06);
 const saved=F.migrate(F.clone(s));F.valid(saved);

 const storeMemo={};
 assert.ok(at(22.1,storeMemo).climb);
 F.storeObject(s,t.id);
 assert.equal(at(22.35,storeMemo),null,'a stored tree cannot keep drawing a climb');
 assert.ok(at(22.45).climb===undefined);

 for(const tree of [{id:'cherry-1',x:2.05,y:1.78,growthAge:4000},
  {id:'zelkova-2',x:-.06,y:1.85,growthAge:4000},{id:'zelkova-3',x:.65,y:1.28,growthAge:1800}]){
  s.world.trees=[tree];
  const pose=at(22.25);
  assert.ok(pose?.climb&&Math.abs(pose.x-tree.x)<.12,tree.id);
 }
 s.world.trees=[{id:'cherry-2',x:1.06,y:2.32,growthAge:300}];
 assert.equal(at(22.15).climb,undefined,'seedlings remain on the ground encounter');
});

test('actual southern leaf piles draw the morning squirrel and evening hedgehog without spending leaves',()=>{
 const pileAt={x:1.73,y:1.92};
 function makePile(s){
  for(let i=0;i<5;i++)F.Litter.land(s,F.Litter.sectorOf(pileAt),pileAt);
  return F.Litter.piles(s)[0];
 }
 const morning=garden(7276),event=visits(morning).find(q=>q.kind==='squirrel');
 const pile=makePile(morning);
 const tree={id:'cherry-1',x:2.05,y:1.78,growthAge:4000};
 morning.world.trees=[tree];
 const at=(age,memo={})=>South.frame(memo,morning,event,event.at+age,[],false);
 const before=F.clone(morning),session={};
 const cache=at(11,session);
 assert.equal(cache.habitatId,pile.id);
 assert.ok(cache.seed>0&&cache.seed<1&&F.Space.distance(cache,pile)<.075);
 const grip=at(22.1,session);
 assert.ok(grip.climb&&Math.abs(grip.x-tree.x)<.05);
 assert.deepEqual(morning,before);

 morning.world.trees=[];
 const ground=at(11),returning=at(21);
 assert.equal(ground.habitatId,pile.id);
 assert.equal(returning.face,-ground.face);
 assert.equal(returning.climb,undefined);

 const evening=garden(16159),hedge=visits(evening).find(q=>q.kind==='hedgehog'),leaves=makePile(evening),memo={};
 const sniff=South.frame(memo,evening,hedge,hedge.at+6.5,[],false);
 assert.equal(sniff.habitatId,leaves.id);
 assert.ok(sniff.sniff>0&&F.Space.distance(sniff,leaves)<.075);
 const resting=South.frame(memo,evening,hedge,hedge.at+16,[],false);
 assert.ok(resting.resting&&resting.curl>.99&&F.Space.distance(resting,leaves)<.075);
 assert.deepEqual(resting.restPoint,{x:leaves.x,y:leaves.y});
 assert.equal(South.frame({},evening,hedge,hedge.at+16,[],true).leafAge,null);
 leaves.O=0;leaves.U=4;
 assert.equal(South.frame(memo,evening,hedge,hedge.at+17,[],false),null);
 const next=South.frame({},evening,hedge,hedge.at+12,[],false);
 assert.equal(next.habitatId,undefined,'compost alone must never be treated as a leaf pile');
});

test('rain snails follow active moss or rock edges and leave a trail on safe ground',()=>{
 for(const id of ['moss','rock']){
  const s=garden(17360,96),event=visits(s).find(q=>q.kind==='land-snail');
  F.layout(s,{[id]:{x:1.9,y:1.83}});
  const before=F.clone(s),at=(age,still=false)=>South.frame({},s,event,event.at+age,[],still);
  const q=at(62);
  assert.equal(q.habitatId,id);
  assert.ok(F.Space.distance(q,F.Objects.patch(s,id))<.10);
  assert.ok(q.trail&&q.trail.x<q.x&&F.Space.walkable(s,q)&&F.Space.walkable(s,q.trail));
  assert.equal(at(62,true).trail,undefined);
  assert.deepEqual(s,before);
  F.storeObject(s,id);
  assert.equal(at(62).habitatId,undefined);
 }
});

test('a squirrel cache survives reload and sprouts the source tree only after rain',()=>{
 const s=garden(7276),pile={x:1.73,y:1.92};
 Object.assign(s.weather,{remaining:220});
 for(let i=0;i<5;i++)F.Litter.land(s,F.Litter.sectorOf(pile),pile);
 s.world.trees=[{id:'cherry-1',x:2.05,y:1.78,growthAge:F.Trees.MATURE_AGE}];
 const first=visits(s).find(q=>q.kind==='squirrel');
 s.worldTick=first.at-1;
 while(s.worldTick<first.at+11)F.step(s);
 const burying=South.frame({},s,first,s.worldTick,[],false);
 assert.equal(burying.face,Math.sign(burying.seedHome.x-burying.x));
 while(s.worldTick<first.at+14)F.step(s);
 const seed=s.world.squirrelSeed;
 assert.ok(seed&&seed.type==='cherry');
 assert.ok(F.Space.distance(seed,pile)<.08);
 assert.equal(s.world.trees.length,1);

 const loaded=F.migrate(F.clone(s),s.savedAt);
 assert.deepEqual(loaded.world.squirrelSeed,seed);
 // Game days pass while the seed keeps the species of the original tree.
 loaded.worldTick=seed.buriedAt+2*E.DAY_SECONDS-1;
 F.step(loaded);
 assert.equal(loaded.world.trees.length,1,'an older rain does not sprout the seed');
 loaded.weather.lastRainEnd=loaded.worldTick-2;
 while(loaded.worldTick<seed.buriedAt+2*E.DAY_SECONDS+20)F.step(loaded,{allowSquirrelSeeds:false});
 assert.equal(loaded.world.trees.length,1,'no tree ID can be allocated during a decoration draft');
 for(let i=0;i<20;i++)F.step(loaded);
 const sprouted=loaded.world.trees.find(t=>t.origin==='squirrel');
 assert.ok(sprouted);
 assert.equal(F.Trees.kind(sprouted.id),'cherry');
 assert.deepEqual({x:sprouted.x,y:sprouted.y},{x:seed.x,y:seed.y});
 assert.ok(F.Space.walkable(loaded,pile),'the existing leaf pile stays accessible');
 assert.equal(F.Trees.stage(sprouted),0);
 assert.equal(loaded.world.squirrelSeed,undefined);
 F.valid(loaded);
 F.storeObject(loaded,sprouted.id);
 assert.equal(F.Trees.stored(loaded)[0].id,sprouted.id);
 const restored=F.migrate(F.clone(loaded),0);
 assert.equal(F.Trees.stored(restored)[0].origin,'squirrel');
});

test('a new decoration can postpone germination without losing or moving the seed',()=>{
 const s=garden(9680),point={x:1.9,y:1.83};
 Object.assign(s.weather,{remaining:220,lastRainEnd:9650});
 s.world.squirrelSeed={type:'zelkova',...point,buriedAt:7280,reclaim:false};
 F.layout(s,{moss:point});
 F.step(s);
 for(let i=0;i<19;i++)F.step(s);
 assert.equal(F.Trees.all(s).length,0);
 assert.ok(s.world.squirrelSeed);
 F.storeObject(s,'moss');
 for(let i=0;i<20;i++)F.step(s);
 const [tree]=F.Trees.all(s);
 assert.equal(tree.origin,'squirrel');
 assert.deepEqual({x:tree.x,y:tree.y},point);
 F.valid(s);
});

test('a returned squirrel retrieves a marked cache instead of sprouting it',()=>{
 const s=garden(9666);
 Object.assign(s.weather,{remaining:220});
 s.world.squirrelSeed={type:'zelkova',x:1.73,y:1.92,buriedAt:8500,reclaim:true};
 const morning=visits(s).find(q=>q.kind==='squirrel');
 assert.ok(morning);
 s.worldTick=morning.at-1;
 F.step(s);assert.equal(s.world.squirrelVisit?.reclaim,true);
 while(s.worldTick<morning.at+14)F.step(s);
 assert.equal(s.world.squirrelSeed,undefined);
 assert.equal(F.Trees.all(s).length,0);
 assert.ok(s.events.some(e=>e.tick===s.worldTick&&e.text.includes('다시 찾아 먹었어요')));
});

test('new observations are saved once through the ordinary world and absent in older saves until seen',()=>{
 const source=garden(7276),s=F.migrate(F.clone(source)),ids=Object.keys(South.SPECIES).map(South.sightingId);
 assert.ok(ids.every(id=>!s.discoveries[id]));
 F.step(s,{visible:false,neighborSightings:ids});
 assert.ok(ids.every(id=>!s.discoveries[id]));
 F.step(s,{neighborSightings:ids});
 F.step(s,{neighborSightings:ids});
 for(const id of ids)assert.equal(s.events.filter(e=>e.discovery===id).length,1,id);
 const copy=F.migrate(F.clone(s));
 F.valid(copy);
 assert.ok(ids.every(id=>copy.discoveries[id]?.tick===s.discoveries[id].tick));
});

test('wildlife atlases are transparent six-frame strips and duckweed stays on open water',()=>{
 for(const file of [...Object.keys(South.SPECIES).map(South.imagePath),South.CLIMB_ART,'assets/forest/lake/duckweed.png']){
  const png=fs.readFileSync(path.join(web,file));
  assert.equal(png.readUInt32BE(16),960,file);
  assert.equal(png.readUInt32BE(20),160,file);
  assert.equal(png[25],6,file);
 }
 const context={Forest:F};
 vm.runInNewContext(fs.readFileSync(web+'/scene.js','utf8')+'\nthis.scene=ForestScene.prototype;',context);
 const duckweed=context.scene.drawLakeDuckweed,s=garden(4800),phase={assets:{duckweed:{width:960,height:160}},phase:9};
 const paint=(state,view={x0:1.5,x1:3.0,y0:.3,y1:1.0},frogs)=>{
  const drawn=[],c={save(){},restore(){},globalAlpha:1,drawImage(...args){drawn.push(args);}};
  duckweed.call(phase,c,360,576,state,E.calendar(state),view,frogs);
  return drawn;
 };
 const before=F.clone(s),drawn=paint(s);
 assert.ok(drawn.length>=12&&drawn.length<=15);
 for(const args of drawn)assert.ok(W.inWater(s,{x:(args[5]+args[7]/2)/360,y:(args[6]+args[8]/2)/576}));
 const swimmers=new Map([['frog',{kind:'frogswim',x:1.68*360,y:.704*576,dx:0,dy:1}]]);
 const parted=paint(s,undefined,swimmers);
 assert.equal(parted.length,drawn.length);
 assert.ok(parted.some((args,i)=>Math.hypot(args[5]-drawn[i][5],args[6]-drawn[i][6])>4));
 for(const args of parted)assert.ok(W.inWater(s,{x:(args[5]+args[7]/2)/360,y:(args[6]+args[8]/2)/576}));
 swimmers.get('frog').y=.83*576;
 assert.deepEqual(paint(s,undefined,swimmers),drawn,'clumps return after the frog has moved away');
 assert.deepEqual(s,before);
 assert.equal(paint(s,{x0:-.2,x1:.8,y0:-.2,y1:.8}).length,0);
 const winter=garden(10850);
 assert.equal(paint(winter).length,0);
 s.settings.reducedMotion=true;
 const still=paint(s);phase.phase=19;
 swimmers.get('frog').y=.704*576;
 assert.deepEqual(paint(s,undefined,swimmers),still);
});
