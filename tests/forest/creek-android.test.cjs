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
 const reeds=F.World.Reeds;
 const id=reeds.ids.find(id=>!reeds.at(s,id));
 const [point]=reeds.candidates(s,{x:.9,y:2.42});
 const planted=F.transaction(s,trial=>F.layout(trial,{[id]:point},{purchase:true}),()=>true);
 assert.equal(planted.social.sessions.length,0);
 assert.ok(reeds.creekArea(reeds.at(planted,id)));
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

test('creek reeds grow on the shallow banks without blocking crossings or hosting lake wildlife',()=>{
 const s=localFriends(false),W=F.World,R=W.Reeds;
 s.sunlight.balance=80;
 F.placeStreamCrossing(s,{x:1.59,y:2.42});
 const [bridge]=W.streamGeometry(s).crossings;
 const id=R.ids.find(id=>!R.at(s,id));
 for(const node of bridge.nodes)assert.throws(()=>F.validateLayout(s,{[id]:node}),/징검다리/);
 const [p]=R.candidates(s,{x:.9,y:2.42});
 assert.ok(W.inStream(s,p));
 const balance=s.sunlight.balance;
 const planted=F.transaction(s,trial=>F.layout(trial,{[id]:p},{purchase:true}),()=>true);
 const reed=R.at(planted,id);
 assert.equal(planted.sunlight.balance,balance-F.Sunlight.prices.reed);
 assert.equal(R.limit,20);
 R.grow(planted);
 assert.equal(reed.age,1);
 assert.ok(bridge.nodes.every(node=>F.Space.walkable(planted,node)));
 reed.age=3600;
 assert.ok(!R.mature(planted).includes(reed));
 const loaded=F.migrate(JSON.parse(JSON.stringify(planted)));
 assert.deepEqual(R.at(loaded,id),reed);
 loaded.world.streamWater={rise:.95,closed:true};
 const nextId=R.ids.find(id=>!R.at(loaded,id));
 const newReed=R.candidates(planted,{x:.8,y:2.42}).find(q=>R.creekArea(q));
 assert.throws(()=>F.validateLayout(loaded,{[nextId]:newReed}),/불어나면/);
 assert.ok(R.candidates(loaded,{x:.8,y:2.42}).every(q=>!R.creekArea(q)));
 F.valid(loaded);
});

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

test('waterfall, moss log and riffle stone move free and preserve their rendered positions after loading',()=>{
 const s=localFriends(false);
 s.sunlight.balance=44;
 const before=()=>[...F.World.streamGeometry(s).fixtures,...Creek.sites(s)];
 for(const id of ['stream-fall','creek-moss-log','creek-riffle-stone']){
  const old=before().find(p=>p.id===id);
  assert.throws(()=>F.moveCreekProp(s,old,id),/바뀐 위치/);
  const positions=F.World.streamGeometry(s).main.flatMap(p=>
   id==='stream-fall'?[p]:[{x:p.x,y:p.y-.115},{x:p.x,y:p.y+.115}]);
  const target=positions.find(point=>{
   try{return F.Space.distance(old,F.previewCreekProp(s,point,id).pose)>.25;}
   catch{return false;}
  });
  assert.ok(target,id);
  const expected=F.previewCreekProp(s,target,id).pose;
  F.moveCreekProp(s,target,id);
  assert.ok(F.Space.distance(before().find(p=>p.id===id),expected)<.0005);
  const loaded=F.migrate(JSON.parse(JSON.stringify(s)));
  const recovered=[...F.World.streamGeometry(loaded).fixtures,...Creek.sites(loaded)].find(p=>p.id===id);
  assert.ok(F.Space.distance(recovered,expected)<.0005);
 }
 assert.equal(s.sunlight.balance,44);
});

test('the willow is plantable on the dry creek bank and its perch is farther away from the current',()=>{
 const s=localFriends(false);
 const geometry=F.World.streamGeometry(s),water=geometry.main.find(p=>p.x>2.17);
 assert.throws(()=>F.layout(s,{'willow-1':water}),/시냇물 밖/);
 const bank=F.Trees.candidates(s,'willow',water).find(p=>{
  if(p.y<1.65)return false;
  try{F.validateLayout(s,{'willow-1':p});return true;}catch{return false;}
 });
 assert.ok(bank);
 F.layout(s,{'willow-1':bank});
 const t=F.Trees.active(F.migrate(s))[0],entry=F.Trees.perchEntry(t,s);
 const W=require(path.join(web,'waterway'));
 assert.ok(W.projection(geometry.main,entry).d>W.projection(geometry.main,t).d);
 assert.ok(!F.World.inStream(s,entry));
 assert.deepEqual({x:t.x,y:t.y},bank);
});

test('built-in creek props stay in storage across waterway edits and restore without spending sunlight',()=>{
 const s=decoratedCreek(),W=F.World,ids=[Creek.FALL,...Object.keys(Creek.HABITATS)];
 const point=(state,id)=>id===Creek.FALL?W.streamGeometry(state).fixtures.find(p=>p.id===id):Creek.at(state,id);
 const original=ids.map(id=>point(s,id));
 assert.ok(original.every(Boolean));
 for(const [i,id] of ids.entries())F.moveCreekProp(s,{...original[i],flip:true},id);
 const before=F.clone(s);
 assert.throws(()=>F.transaction(s,next=>F.storeCreekProp(next,Creek.FALL),()=>false),/저장하지 못했어요/);
 assert.deepEqual(s,before);
 for(const id of ids)F.storeCreekProp(s,id);
 assert.ok(ids.every(id=>!point(s,id)));
 assert.deepEqual(Creek.storedBanks(s).map(p=>p.id),ids.slice(1));
 const loaded=F.migrate(F.clone(s));
 assert.ok(ids.every(id=>!point(loaded,id)));
 F.buyWaterwayKit(loaded);
 const draft=F.clone(W.streamLayout(loaded));
 draft.points[6].y+=.012;
 F.setWaterway(loaded,draft);
 assert.ok(ids.every(id=>!point(loaded,id)));
 const balance=loaded.sunlight.balance;
 for(const [i,id] of ids.entries())F.moveCreekProp(loaded,original[i],id);
 assert.equal(loaded.sunlight.balance,balance);
 assert.ok(ids.every(id=>point(loaded,id)&&Creek.flipped(loaded,id)));
 assert.deepEqual(Creek.storedBanks(loaded),[]);
 F.valid(loaded);
});

test('bending the creek past the placement limits leaves a stored waterfall anchor intact',()=>{
 const s=F.create(0,2);
 s.worldTick=8100;
 F.World.openLake(s);assert.ok(F.Shelter.discoverSouth(s));
 F.storeCreekProp(s,Creek.FALL);
 const saved=F.World.streamLayout(s);
 const points=saved.points.map(p=>p.x>-.2&&p.x<1.2?{...p,y:2.89}:p);
 s.world.streamKits=1;
 F.setWaterway(s,{points});
 const loaded=F.migrate(F.clone(s));
 assert.deepEqual(loaded.world.waterway.objects[0],saved.objects[0]);
 assert.equal(F.World.streamGeometry(loaded).fixtures.some(p=>p.id===Creek.FALL),false);
});

test('a creek willow keeps its chosen facing through a move, save and restore',()=>{
 const s=localFriends(false),T=F.Trees,id='willow-1';
 const sites=T.candidates(s,'willow',{x:.7,y:2.4}).filter(p=>p.y>1.65).filter(p=>{
  try{F.validateLayout(s,{[id]:p});return true;}catch{return false;}
 });
 const [point,nextPoint]=sites;
 assert.ok(nextPoint);
 F.layout(s,{[id]:point});
 const tree=T.active(s)[0],direction=T.direction(tree),entry=T.perchEntry(tree,s);
 const flip=direction>0,draft=T.drafts(s,{[id]:{...point,flip}})[0];
 assert.equal(T.direction(draft),-direction);
 assert.equal(T.direction(tree),direction,'the draft does not change the live tree');
 assert.ok(Math.abs(T.canopy(draft).x+T.canopy(tree).x-2*tree.x)<1e-10);
 assert.deepEqual(T.perchEntry(draft,s),entry);
 F.layout(s,{[id]:{...point,flip}});
 F.layout(s,{[id]:nextPoint});
 const loaded=F.migrate(JSON.parse(JSON.stringify(s)));
 assert.equal(T.direction(T.active(loaded)[0]),-direction);
 F.storeObject(loaded,id);
 F.unstoreObject(loaded,id);
 assert.equal(T.direction(T.active(loaded)[0]),-direction);
});

test('the twentieth zelkova slot is available and only occupied slots count toward the cap',()=>{
 const s=localFriends(false);
 const tree={x:.55,y:.67,stored:true};
 s.world.trees=Array.from({length:19},(_,i)=>({...tree,id:'zelkova-'+(i+1)}));
 assert.equal(F.Trees.nextId(s,'zelkova'),'zelkova-20');
 const point=F.Trees.candidates(s,'zelkova').find(p=>{
  try{F.validateLayout(s,{'zelkova-20':p});return true;}catch{return false;}
 });
 F.layout(s,{'zelkova-20':point});
 assert.equal(F.Trees.count(s,'zelkova'),20);
 assert.equal(F.Trees.nextId(s,'zelkova'),undefined);
 assert.equal(F.Trees.count(F.migrate(s),'zelkova'),20);
 assert.throws(()=>F.layout(s,{'zelkova-21':point}));
});

function decoratedCreek(){
 const s=F.create(0,18);
 s.started=true;s.worldTick=14475;s.sunlight.balance=200;s.environment.tutorialDone=true;
 assert.ok(F.World.openLake(s));assert.ok(F.Shelter.discoverSouth(s));
 F.placeStreamCrossing(s,{x:1.59,y:2.42});
 return s;
}

test('the map card shows live crossing status while the saved transition locations persist',()=>{
 const s=decoratedCreek(),Cards=require(path.join(web,'object-cards'));
 const [bridge]=F.World.streamGeometry(s).crossings,point={x:bridge.x,y:bridge.y};
 assert.equal(Cards.model(s,bridge.id).passage,'open');
 s.world.streamWater={rise:.71,closed:false};
 Object.assign(s.weather,{kind:'rain',intensity:100,wind:10,transition:0,remaining:200});
 F.step(s,{visible:false});
 assert.equal(Cards.model(s,bridge.id).passage,'closed');
 assert.match(Cards.render(s,bridge.id),/물에 잠김 · 통행 불가/);
 s.world.streamWater={rise:.465,closed:true};
 Object.assign(s.weather,{kind:'sun',intensity:0,wind:10,transition:0,remaining:200});
 F.step(s,{visible:false});
 assert.equal(Cards.model(s,bridge.id).passage,'open');
 assert.match(Cards.render(s,bridge.id),/통행 가능/);
 F.storeStreamCrossing(s,bridge.id);
 const restored=F.migrate(F.clone(s));
 assert.equal(Cards.model(restored,bridge.id),null);
 assert.deepEqual(restored.world.streamPassages.map(row=>row.point),[point,point]);
});

test('regional observation journals keep the latest visible location and pre-tick conditions per region',()=>{
 const s=decoratedCreek();
 const first=[['pillbug',{x:.37,y:.48}],['medaka',{x:2.2,y:.50}],['south-squirrel',{x:1.5,y:1.82}],
  ['ant-body',{x:.4,y:-.5}],['strider',{x:80,y:80}],['unknown',{x:.5,y:.5}]];
 Object.assign(s.weather,{kind:'cloud',wind:10,transition:0,remaining:200});
 F.step(s,{visible:false,journalSightings:first});
 assert.equal(s.world.neighborObservations,undefined);
 s.worldTick=14579;
 F.step(s,{journalSightings:first});
 let rows=s.world.neighborObservations;
 assert.deepEqual(Object.keys(rows),['forest','lakeshore','south','north']);
 assert.equal(rows.forest.pillbug.phase,'morning');
 assert.equal(rows.forest.pillbug.weather,'cloud');
 assert.deepEqual(rows.north['ant-body'].point,first[3][1]);
 assert.equal(rows.lakeshore.strider,undefined);
 const later={x:2.3,y:.56};
 F.step(s,{journalSightings:[['medaka',later],['ant-body',{x:.5,y:.7}]]});
 rows=F.migrate(F.clone(s)).world.neighborObservations;
 assert.equal(rows.lakeshore.medaka.phase,'noon');
 assert.deepEqual(rows.lakeshore.medaka.point,later);
 assert.ok(rows.forest['ant-body']);
 assert.deepEqual(rows.north['ant-body'].point,first[3][1]);
});

test('the creek journal updates a known species with the latest visible pre-tick time and weather',()=>{
 const s=decoratedCreek(),Today=require(path.join(web,'today'));
 const id='creek-minnow',point={x:1.59,y:2.42},later={x:1.60,y:2.43};
 s.worldTick=14579;
 s.discoveries[id]={tick:14475,text:'버들치를 만났어요.'};
 Object.assign(s.weather,{kind:'cloud',wind:10,transition:0,remaining:200});
 F.step(s,{visible:false,creekSightings:new Map([[id,point]])});
 assert.equal(s.world.creekObservations,undefined);
 s.worldTick=14579;
 F.step(s,{creekSightings:new Map([[id,point],['creek-crayfish',{x:80,y:80}],['untrusted',point]])});
 assert.equal(F.Environment.timeKey(s),'noon');
 const first=s.world.creekObservations[id];
 assert.deepEqual(first.first.point,point);
 assert.deepEqual(Object.keys(s.world.creekObservations),[id]);
 assert.equal(first.tick,14579);assert.equal(first.phase,'morning');assert.equal(first.weather,'cloud');
 Object.assign(s.weather,{kind:'sun',wind:10,transition:0,remaining:200});
 F.step(s,{creekSightings:new Map([[id,later]])});
 const loaded=F.migrate(F.clone(s)),row=loaded.world.creekObservations[id];
 assert.deepEqual(row.point,later);assert.equal(row.tick,14580);assert.equal(row.phase,'noon');
 assert.deepEqual(row.first.point,point);assert.equal(row.first.phase,'morning');assert.equal(row.weather,'sun');
 assert.match(Today.observationLabel(row),/낮 · 맑음/);
 assert.equal(loaded.discoveries[id].tick,14475);
});

test('a flooded creek rejects far-bank walks before searching and reopens them when the water recedes',()=>{
 const s=decoratedCreek(),W=F.World,S=F.Space,[pet]=s.individuals;
 const start={x:1.59,y:2.58},sameBank={x:1.69,y:2.65},home=S.socket(s,'shelter');
 Object.assign(pet,start);
 assert.ok(S.route(s,pet,home,pet.id));
 s.world.streamWater={rise:.95,closed:true};
 assert.deepEqual(S.route(s,pet,sameBank,pet.id),[sameBank]);
 const detour=S.route(s,pet,sameBank,pet.id,true,[{left:1.63,right:1.66,top:2.55,bottom:2.69}]);
 assert.ok(detour?.length>1);
 assert.deepEqual(detour.at(-1),sameBank);
 let reads=0;
 const patches=s.patches;
 Object.defineProperty(s,'patches',{configurable:true,get(){reads++;return patches;}});
 assert.equal(S.route(s,pet,home,pet.id,true),null);
 assert.equal(S.travel(s,pet,home).distance,0);
 assert.equal(reads,0,'a far-bank destination needs no obstacle search');
 assert.deepEqual({x:pet.x,y:pet.y},start);
 Object.defineProperty(s,'patches',{configurable:true,writable:true,value:patches});
 s.world.streamWater={rise:.45,closed:false};
 s.layoutRevision++;
 assert.ok(S.route(s,pet,home,pet.id));
 assert.ok(S.travel(s,pet,home).distance>0);
});

test('a narrow or incomplete creek never qualifies for the flooded-bank shortcut',()=>{
 const s=decoratedCreek(),W=F.World,waterway=require(path.join(web,'waterway'));
 const {main}=W.streamGeometry(s),box=W.walk(s);
 assert.equal(waterway.partition(waterway.bankGeometry(main,.1),box,.012),null);
 assert.equal(waterway.partition(waterway.bankGeometry(main.filter(p=>p.x>box.x0)),box,.012),null);
});

test('mirroring a fixture or stream plant preserves the placement and survives storage',()=>{
 const s=decoratedCreek(),W=F.World;
 const bridge=W.streamCrossings(s)[0],pin=F.clone(W.streamLayout(s)),balance=s.sunlight.balance;
 F.placeStreamCrossing(s,{...bridge,flip:true},bridge.id);
 assert.deepEqual(W.streamLayout(s),pin);
 assert.deepEqual(W.streamCrossings(s)[0].nodes,bridge.nodes);
 F.storeStreamCrossing(s,bridge.id);
 F.placeStreamCrossing(s,bridge,bridge.id);
 assert.equal(s.sunlight.balance,balance);
 for(const id of [Creek.FALL,'creek-moss-log','creek-riffle-stone']){
  const pose=id===Creek.FALL?W.streamGeometry(s).fixtures.find(q=>q.id===id):Creek.at(s,id);
  F.moveCreekProp(s,{...pose,flip:true},id);
  const after=id===Creek.FALL?W.streamGeometry(s).fixtures.find(q=>q.id===id):Creek.at(s,id);
  assert.deepEqual(after,pose);
 }
 for(const type of Object.keys(Creek.DECOR)){
  const id=Creek.nextId(s,type),point=creekSpotFor(s,id),balance=s.sunlight.balance;
  assert.ok(point);
  F.moveCreekProp(s,{...point,flip:true},id);
  assert.equal(s.sunlight.balance,balance-F.Sunlight.prices[type]);
  F.storeCreekProp(s,id);
  F.moveCreekProp(s,point,id);
  assert.equal(s.sunlight.balance,balance-F.Sunlight.prices[type]);
  assert.equal(Creek.flipped(F.migrate(F.clone(s)),id),true);
 }
 const mirror=F.migrate(F.clone(s));
 for(const id of [bridge.id,Creek.FALL,'creek-moss-log','creek-riffle-stone'])assert.equal(Creek.flipped(mirror,id),true);
 F.placeStreamCrossing(s,{...W.streamCrossings(s)[0],flip:false},bridge.id);
 assert.equal(Creek.flipped(s,bridge.id),false);
});

test('tree and reed mirroring preserve growth and accept restores in either direction',()=>{
 const s=decoratedCreek(),T=F.Trees,R=F.World.Reeds;
 for(const type of ['zelkova','cherry']){
  const id=T.nextId(s,type),p=T.candidates(s,type).find(point=>{
   try{F.validateLayout(s,{[id]:point});return true;}catch{return false;}
  });
  F.layout(s,{[id]:{...p,flip:true}});
  const flipped=T.active(s).find(q=>q.id===id),friend=s.individuals[0];
  assert.equal(T.direction(flipped),-1);
  assert.ok(Math.abs(T.perchSeat(flipped,friend).x+T.perchSeat({...flipped,flip:false},friend).x-2*p.x)<1e-10);
  F.storeObject(s,id);
  F.unstoreObject(s,id,{...p,flip:false});
  assert.equal(T.direction(T.active(s).find(q=>q.id===id)),1);
 }
 const reed=R.all(s)[0];
 F.layout(s,{[reed.id]:{...reed,flip:true}});
 const restored=R.at(F.migrate(F.clone(s)),reed.id);
 assert.deepEqual(restored,{...reed,flip:true});
});

test('a creek reed can mirror in place beside an existing watermilfoil',()=>{
 const s=decoratedCreek(),R=F.World.Reeds,id=R.ids.find(key=>!R.at(s,key));
 const W=require(path.join(web,'waterway'));
 s.world.waterway=W.snap(W.normalise({...F.World.streamLayout(s),points:W.previousDefaults().points}));
 F.layout(s,{[id]:{x:1.1825206611570256,y:2.3991538842975206}});
 const milfoil=Creek.nextId(s,Creek.MILFOIL),at={x:1.1030165289256197,y:2.4129834710743805};
 F.moveCreekProp(s,at,milfoil);
 const before=R.at(s,id);
 F.layout(s,{[id]:{...before,flip:true}});
 assert.deepEqual(R.at(s,id),{...before,flip:true});
 const preview=F.previewCreekProp(s,{...Creek.at(s,milfoil),flip:true},milfoil).pose;
 s.settings.reducedMotion=true;
 const live=Creek.frame(s,F.Environment.calendar(s)).flora.find(q=>q.id===milfoil);
 assert.deepEqual(preview.anchor,live?.anchor);
 assert.equal(preview.angle,live?.angle);
 F.valid(s);
});

test('a rock shelter preview starts at the closer reachable spring across the creek',()=>{
 const s=decoratedCreek(),Sh=F.Shelter,Space=F.Space,{preview}=require(path.join(web,'layout-impact'));
 const id=s.shelters.facilities.find(Sh.isRock).id,draft={x:1.12,y:2.78};
 F.layout(s,{'spring-2':{x:1.95,y:2.79}});
 const before=F.clone(s),result=preview(F,s,{kind:'shelter',id,facility:{action:'move',draft}});
 assert.equal(result.valid,true);
 assert.equal(result.sourceId,'spring-2');
 assert.deepEqual(result.path[0],Space.socket(s,'spring-2'));
 assert.deepEqual(result.path.at(-1),result.entrance);
 assert.ok(result.path.every(p=>!F.World.inStream(s,p)));
 assert.deepEqual(s,before);
 const flooded=F.clone(s);
 flooded.world.streamWater={rise:.95,closed:true};
 assert.equal(Space.route(flooded,Space.socket(flooded,'spring'),result.entrance),null);
 const fallback=preview(F,flooded,{kind:'shelter',id,facility:{action:'move',draft}});
 assert.equal(fallback.status,'open');
 assert.equal(fallback.sourceId,'spring-2');
 Sh.build(s,id,'move',draft);
 F.valid(s);
 assert.deepEqual(Sh.entry(Sh.facility(F.migrate(F.clone(s)),id)),result.entrance);
});

test('a layout cannot push a pinned creek habitat away and the next draft is evaluated afresh',()=>{
 const s=decoratedCreek(),id='creek-moss-log';
 F.moveCreekProp(s,{x:1.26,y:2.30},id);
 const spot=Creek.sites(s).find(p=>p.id===id),snapshot=F.clone(s);
 assert.throws(()=>F.layout(s,{rock:{x:spot.x,y:spot.y}}),error=>{
  assert.match(error.message,/이끼 통나무/);assert.deepEqual(error.point,{x:spot.x,y:spot.y});return true;
 });
 assert.deepEqual(s,snapshot);
 assert.doesNotThrow(()=>F.validateLayout(s,{rock:{x:s.patches.find(p=>p.id==='rock').x,y:s.patches.find(p=>p.id==='rock').y}}));
 assert.deepEqual(Creek.sites(s).find(p=>p.id===id),spot);
});

test('storing and restoring a crossing is free, retains its ID, and protects a route to the far bank',()=>{
 const s=decoratedCreek(),W=F.World,[bridge]=W.streamCrossings(s),[pet]=s.individuals;
 const original={x:pet.x,y:pet.y},home=F.Space.socket(s,'shelter');
 Object.assign(pet,{x:1.59,y:2.59});
 assert.ok(F.Space.route(s,pet,home,pet.id));
 const blocked=F.clone(s);
 assert.throws(()=>F.storeStreamCrossing(s,bridge.id),/친구가 돌아올 길/);
 assert.deepEqual(s,blocked);
 Object.assign(pet,original);
 F.layout(s,{litter:{x:1.50,y:2.56}});
 assert.throws(()=>F.storeStreamCrossing(s,bridge.id),/낙엽 자리까지 오갈 길/);
 const litter=decoratedCreek().patches.find(p=>p.id==='litter');
 F.layout(s,{litter:{x:litter.x,y:litter.y}});
 const balance=s.sunlight.balance;
 F.storeStreamCrossing(s,bridge.id);
 assert.equal(W.streamCrossings(s).length,0);
 assert.notEqual(W.nextStreamCrossing(s),bridge.id);
 const loaded=F.migrate(JSON.parse(JSON.stringify(s)));
 assert.deepEqual(W.storedStreamCrossings(loaded),[{id:bridge.id,x:bridge.x,y:bridge.y}]);
 F.placeStreamCrossing(loaded,bridge,bridge.id);
 assert.equal(W.streamCrossings(loaded)[0].id,bridge.id);
 assert.equal(W.storedStreamCrossings(loaded).length,0);
 assert.equal(loaded.sunlight.balance,balance);
 F.valid(loaded);
});

test('a path preview reports the obstructing object and charges a kit only for a committed curve',()=>{
 const s=decoratedCreek(),W=F.World;
 F.buyWaterwayKit(s);F.layout(s,{moss:{x:.30,y:2.06}});
 const draft=F.clone(W.streamLayout(s)),snapshot=F.clone(s);
 draft.points[4].y=2.06;
 assert.throws(()=>F.previewWaterway(s,draft),error=>{
  assert.match(error.message,/이끼 자리와 물길/);assert.deepEqual(error.point,{x:.30,y:2.06});return true;
 });
 assert.deepEqual(s,snapshot);
 draft.points[4].y=2.28;
 const accepted=F.previewWaterway(s,draft);
 assert.notDeepEqual(accepted.points,s.world.waterway.points);
 assert.deepEqual(accepted.objects.map(p=>p.id),s.world.waterway.objects.map(p=>p.id));
 assert.deepEqual(s,snapshot);
 F.setWaterway(s,draft);
 assert.deepEqual(W.streamLayout(s),accepted);assert.equal(W.streamKits(s),0);
});

test('new controls change the curve horizontally and vertically beyond the old editable slots',()=>{
 const s=decoratedCreek(),W=F.World,waterway=require(path.join(web,'waterway'));
 F.buyWaterwayKit(s);
 const draft=F.clone(W.streamLayout(s));
 draft.points[3].x=.06;
 draft.points[4].x=.59;
 draft.points[8].y=2.30;
 const layout=F.previewWaterway(s,draft);
 assert.deepEqual(layout.points,draft.points);
 assert.deepEqual(layout.objects.map(p=>p.id),draft.objects.map(p=>p.id));
 F.setWaterway(s,draft);
 assert.deepEqual(F.migrate(F.clone(s)).world.waterway.points,draft.points);
 assert.equal(W.streamKits(s),0);
 // Older neighbouring controls were allowed to sit closer together than new drags.
 const old=waterway.defaults();old.points[4].x=.51;old.points[5].x=.56;
 assert.deepEqual(waterway.normalise(old).points,old.points);
 const start=old.points[4].x;
 old.points[4].x=.37;
 assert.equal(waterway.limits(4,old.points,start)[1],start);
});

test('bend count and edits near both margins survive preset and garden reload',()=>{
 const s=decoratedCreek(),W=F.World,Waterway=require(path.join(web,'waterway'));
 const base=W.streamLayout(s),count=Waterway.bendCount(base.points);
 const points=Waterway.resizeBends(base.points,count+1);
 const left=Waterway.bendIndex(0),right=Waterway.bendIndex(count);
 assert.equal(points.length,base.points.length+1);
 const small=Waterway.resizeBends(points,3);
 assert.equal(Waterway.bendCount(small),3);
 assert.deepEqual(small[1],points[1]);
 assert.deepEqual(small.at(-2),points.at(-2));
 points[left]={...points[left],x:points[left].x-.025,y:points[left].y+.01};
 points[right]={...points[right],x:points[right].x+.025,y:points[right].y-.01};
 F.saveWaterwayPreset(s,'1',{points});
 F.buyWaterwayKit(s);
 F.setWaterway(s,{points});
 const loaded=F.migrate(F.clone(s)),saved=W.streamLayout(loaded);
 assert.deepEqual(saved.points,points);
 assert.deepEqual(saved.points[0],base.points[0]);
 assert.deepEqual(saved.points.at(-1),base.points.at(-1));
 assert.deepEqual(loaded.world.waterwayPresets['1'].points,points);
 assert.equal(W.streamCrossings(loaded).length,1);
 assert.equal(W.streamKits(loaded),0);
});

test('a draft that covers the edge of an installed rock keeps the rock, layout and unused kit',()=>{
 const s=decoratedCreek(),W=F.World,waterway=require(path.join(web,'waterway'));
 F.buyWaterwayKit(s);
 s.world.waterway=waterway.snap(waterway.normalise({...W.streamLayout(s),points:waterway.previousDefaults().points}));
 const rock={x:.25,y:2.125};
 F.layout(s,{rock});
 const before=F.clone(s),draft=F.clone(W.streamLayout(s));
 draft.points[4].y=2.015;
 const geometry=waterway.geometry(draft);
 assert.equal(waterway.contains(geometry,rock),false);
 assert.equal(waterway.coversFootprint(geometry,F.Space.obstacles(s).find(p=>p.id==='rock')),true);
 assert.throws(()=>F.setWaterway(s,draft),error=>{
  assert.match(error.message,/햇살 바위와 물길/);
  assert.deepEqual(error.point,rock);
  return true;
 });
 assert.deepEqual(s,before);
});

test('a bend whose banks cross is refused before any waterway or kit changes',()=>{
 const s=decoratedCreek(),W=F.World,[bridge]=W.streamCrossings(s);
 F.storeStreamCrossing(s,bridge.id);
 F.buyWaterwayKit(s);
 const before=F.clone(s),draft=F.clone(W.streamLayout(s));
 draft.points[9].y=1.66;
 assert.throws(()=>F.setWaterway(s,draft),/굽이가 너무 급해/);
 assert.deepEqual(s,before);
});

test('a calm morning stroll actively chooses a creek bank, sits briefly, and yields to care or high water',()=>{
 const s=localFriends(false),[pet]=s.individuals;
 Object.assign(pet,{x:1.03,y:2.10,B:62,energy:73,nutrition:67,objectNeeds:{}});
 const rolls=[.95,.05],target=F.Objects.strollTarget(s,pet,()=>rolls.shift()??.95);
 assert.equal(target.creek,'creek-moss-log');
 assert.ok(F.Space.route(s,pet,target,pet.id));
 assert.ok(!F.World.inStream(s,target));
 const since=s.worldTick;
 pet.stroll={...target,arrivedAt:since,since,deadline:since+90,linger:12};
 Object.assign(pet,{x:target.x,y:target.y});
 assert.equal(F.Objects.strollPose(s,pet,since+5).pose,'sit');
 const loaded=F.migrate(F.clone(s));
 assert.equal(loaded.individuals[0].stroll.creek,target.creek);
 for(const prepare of [trial=>{trial.individuals[0].B=12;},trial=>{trial.world.streamWater={rise:.95,closed:true};}]){
  const trial=F.clone(s),friend=trial.individuals[0];prepare(trial);
  assert.equal(F.Objects.stroll(trial,friend),null);
  assert.equal(friend.stroll,undefined);
 }
});

test('a recorded creek walk can reopen the latest Android save with its progress and journal intact',()=>{
 const s=F.migrate(localFriends(false)),[pet]=s.individuals;
 s.sunlight.balance=338;
 Object.assign(pet,{x:1.03,y:2.10,B:62,energy:73,nutrition:67,objectNeeds:{}});
 const rolls=[.95,.05],target=F.Objects.strollTarget(s,pet,()=>rolls.shift()??.95);
 assert.equal(target.creek,'creek-moss-log');
 const since=s.worldTick;
 pet.stroll={...target,arrivedAt:since,since,deadline:since+90,linger:12};
 Object.assign(pet,{x:target.x,y:target.y});
 F.advance(s,4);
 const saved=JSON.parse(JSON.stringify(s));
 const memory=saved.trailMemories?.creek;
 assert.equal(memory?.individual,pet.id);
 assert.deepEqual(memory.point,{x:target.x,y:target.y});
 const loaded=F.migrate(saved,saved.savedAt);
 assert.deepEqual(loaded.trailMemories,saved.trailMemories);
 assert.deepEqual(loaded.world.regions,saved.world.regions);
 assert.deepEqual(loaded.world.waterway.points,saved.world.waterway.points);
 assert.deepEqual(loaded.patches,saved.patches);
 assert.equal(loaded.worldTick,saved.worldTick);
 assert.equal(loaded.sunlight.balance,338);
 assert.match(F.PlaceMemories.trailStories(loaded).find(row=>row.id.startsWith('trail:creek:'))?.text??'',/시냇가/);
 F.valid(loaded);
});

test('Today follows the kingfisher’s visible dive or reduced-motion perch without recording a sighting',()=>{
 const s=localFriends(false),Today=require(path.join(web,'today'));
 s.worldTick=2*F.Environment.SEASON_LEN+65;
 const now=F.Environment.calendar(s),live=Today.createLiveHabitats(),before=F.clone(s);
 const frames=Creek.observations(s,now,.25);
 assert.equal(frames[0]?.kind,'creek-kingfisher-dive');
 assert.equal(live.observe(s,s.worldTick+.25,frames),true);
 assert.deepEqual(live.list(s)[0].target,{point:frames[0].point,neighbor:true});
 assert.deepEqual(s,before);
 s.worldTick+=3;
 const resting=Creek.frame(s,now,.9).neighbors.find(p=>p.id==='creek-kingfisher');
 const preening=Creek.observations(s,now,.9);
 assert.equal(preening[0]?.kind,'creek-kingfisher-preen');
 assert.ok(resting.dip>.5);
 assert.ok(resting.ring>0);
 assert.ok(F.World.inStream(s,resting.water));
 assert.notDeepEqual(preening[0].point,frames[0].point);
 assert.equal(live.observe(s,s.worldTick+.9,preening),true);
 assert.deepEqual(live.list(s)[0].target,{point:preening[0].point,neighbor:true});
 s.settings.reducedMotion=true;
 assert.equal(Creek.observations(s,now)[0]?.kind,'creek-kingfisher-perch');
 assert.equal(Creek.frame(s,now,.9).neighbors.find(p=>p.id==='creek-kingfisher').dip,undefined);
});

function creekSpotFor(s,id,around=1.4){
 const wet=Creek.kind(id)===Creek.MILFOIL,g=F.World.streamGeometry(s);
 return [...g.main].sort((a,b)=>Math.abs(a.x-around)-Math.abs(b.x-around))
  .flatMap(p=>wet?[p]:[{x:p.x,y:p.y-.12},{x:p.x,y:p.y+.12}])
  .find(p=>{try{F.previewCreekProp(s,p,id);return true;}catch{return false;}});
}

test('purchased creek scenery is charged once and retains its ID and planting date through storage',()=>{
 const s=decoratedCreek(),start=s.sunlight.balance;
 for(const type of Object.keys(Creek.DECOR)){
  const id=Creek.nextId(s,type),point=creekSpotFor(s,id),cost=F.Sunlight.prices[type],prior=s.sunlight.balance;
  assert.ok(point,type);
  const copy=F.clone(s),draft=F.previewCreekProp(copy,point,id);
  assert.equal(draft.purchase,true);
  assert.equal(copy.sunlight.balance,prior);
  F.moveCreekProp(s,point,id);
  assert.equal(s.sunlight.balance,prior-cost);
  assert.ok(Creek.at(s,id));
  const plantedAt=Creek.records(s).find(p=>p.id===id).plantedAt;
  F.storeCreekProp(s,id);
  assert.equal(Creek.at(s,id),undefined);
  const loaded=F.migrate(JSON.parse(JSON.stringify(s)));
  assert.equal(Creek.records(loaded).find(p=>p.id===id).stored,true);
  F.moveCreekProp(loaded,point,id);
  assert.ok(Creek.at(loaded,id));assert.equal(loaded.sunlight.balance,prior-cost);
  assert.equal(Creek.records(loaded).find(p=>p.id===id).plantedAt,plantedAt);
  F.moveCreekProp(s,point,id);
 }
 assert.equal(s.sunlight.balance,start-45);
 assert.ok(Creek.sites(s).some(p=>p.id==='creek-moss-log'));
 assert.ok(Creek.sites(s).some(p=>p.id==='creek-riffle-stone'));
 F.valid(s);
});

test('the balsam keeps three growth stages and flowers only in season',()=>{
 const s=decoratedCreek(),id=Creek.nextId(s,Creek.BALSAM);
 F.moveCreekProp(s,creekSpotFor(s,id),id);
 const record=Creek.records(s).find(p=>p.id===id),start=record.plantedAt;
 const cards=require(path.join(web,'object-cards'));
 for(const [age,stage,label] of [[0,0,'어린 싹'],[600,1,'잎이 자라는 포기'],[1800,2,'성숙한 포기']]){
  s.worldTick=start+age;
  s.environment.calendar.start=s.worldTick;
  const visible=Creek.frame(s,F.Environment.calendar(s)).flora.find(p=>p.id===id);
  assert.equal(visible?.phase.stage,stage);
  assert.ok(Number.isFinite(visible.angle));
  assert.equal(visible.phase.flower,false);
  assert.match(cards.render(s,id),new RegExp(label));
 }
 s.environment.calendar.start=s.worldTick-2*F.Environment.SEASON_LEN-200;
 const blooming=Creek.frame(s,F.Environment.calendar(s)).flora.find(p=>p.id===id);
 assert.equal(blooming.phase.flower,true);
 assert.match(cards.render(s,id),/꽃이 피었어요/);
 assert.equal(Creek.records(F.migrate(F.clone(s))).find(p=>p.id===id).plantedAt,start);
});

test('winter balsam keeps its planted root and growth while showing dry stems until spring',t=>{
 const {createCanvas}=require('@napi-rs/canvas');
 const old=globalThis.ForestEffects;
 globalThis.ForestEffects={canvas:createCanvas};
 t.after(()=>{if(old===undefined)delete globalThis.ForestEffects;else globalThis.ForestEffects=old;});
 const cards=require(path.join(web,'object-cards')),s=decoratedCreek(),E=F.Environment;
 const id=Creek.nextId(s,Creek.BALSAM);
 F.moveCreekProp(s,creekSpotFor(s,id),id);
 const record=Creek.records(s).find(p=>p.id===id),saved={...record};
 const frost=()=>Creek.frame(s,E.calendar(s)).flora.find(p=>p.id===id);
 const art=createCanvas(10,10),c=createCanvas(120,120).getContext('2d');
 const sizes=[];
 for(const [stage,age] of [0,600,1800].entries()){
  s.worldTick=record.plantedAt+age;
  s.environment.calendar.start=s.worldTick-3*E.SEASON_LEN-1300;
  const p=frost();
  assert.equal(p.phase.winter,true);assert.equal(p.phase.stage,stage);assert.equal(p.phase.flower,false);
  assert.ok(Creek.placementPose(s,p,record).phase.winter);
  assert.ok(!Creek.frame(s,E.calendar(s)).flora.some(q=>q.submerged||q.id===Creek.BALSAM));
  const m=cards.model(s,id);
  assert.doesNotMatch(m.description,/분홍|모여 핀/);
  assert.match(m.status,/봄/);assert.match(m.metrics[0].value,/마른 줄기/);
  assert.equal(m.metrics[0].value.includes('씨방'),stage===2);
  const tile=Creek.winterBalsamTile(stage);
  assert.equal(tile,Creek.winterBalsamTile(stage));
  c.setTransform(3,0,0,3,60,90);c.clearRect(-20,-30,40,40);
  const matrix=c.getTransform();
  Creek.paint(c,{...p,x:0,y:0},360,576,art);
  assert.deepEqual(c.getTransform(),matrix);
  const data=c.getImageData(0,0,120,120).data;
  let visible=0;
  for(let i=0;i<data.length;i+=4)if(data[i+3]>40){
   visible++;assert.ok(data[i]>=data[i+1],'no green leaves in winter');
  }
  sizes.push(visible);
 }
 assert.ok(sizes[0]>0&&sizes[0]<sizes[1]&&sizes[1]<sizes[2]);
 const winter=frost();
 s.environment.calendar.start=s.worldTick-100;
 const spring=frost();
 assert.ok(!spring.phase.winter&&!spring.phase.flower);
 assert.deepEqual([winter.x,winter.y],[spring.x,spring.y]);
 assert.match(cards.render(s,id),/성숙한 포기/);
 s.environment.calendar.start=s.worldTick-2*E.SEASON_LEN-100;
 assert.equal(frost().phase.flower,true);
 assert.deepEqual(record,saved);
});

test('a planted milfoil shelters the same school during a quiet water cycle',()=>{
 const s=decoratedCreek(),E=F.Environment,school=F.World.streamGeometry(s).crossings[0]?.x??1.46;
 s.worldTick=8;
 s.environment.calendar.start=s.worldTick;
 Object.assign(s.weather,{kind:'sun',remaining:230,wind:7,intensity:0,transition:0});
 const fish=()=>Creek.frame(s,E.calendar(s)).neighbors.filter(p=>p.id==='creek-minnow');
 const before=fish(),id=Creek.nextId(s,Creek.MILFOIL);
 F.moveCreekProp(s,creekSpotFor(s,id,school),id);
 const after=fish(),cover=Creek.frame(s,E.calendar(s)).flora.find(p=>p.id===id);
 assert.ok(cover?.submerged&&Number.isFinite(cover.angle));
 assert.equal(after.length,before.length);
 assert.ok(after.length>0);
 assert.ok(F.Space.distance(after[1],cover)<F.Space.distance(before[1],cover));
 assert.ok(after.every(p=>F.World.inStream(s,p)));
 F.storeCreekProp(s,id);
 assert.deepEqual(fish(),before);
});

test('extra habitats offer alternative perches without spawning extra kingfishers',()=>{
 const s=decoratedCreek(),C=Creek,E=F.Environment;
 Object.assign(s.weather,{kind:'sun',remaining:240,wind:8,transition:0,intensity:0});
 for(let i=0;i<2;i++){
  const id=C.nextId(s,'creek-moss-log');
  F.moveCreekProp(s,creekSpotFor(s,id,1.3+i*.85),id);
 }
 const w=C.sites(s).filter(p=>C.kind(p.id)==='creek-moss-log');
 assert.equal(w.length,3);assert.equal(C.nextId(s,'creek-moss-log'),null);
 const chosen=new Set();
 for(let day=12;day<18;day++){
  s.worldTick=day*E.DAY_SECONDS+60;
  s.environment.calendar.start=s.worldTick-2*E.SEASON_LEN-200;
  const birds=C.frame(s,E.calendar(s)).neighbors.filter(q=>q.id==='creek-kingfisher');
  assert.equal(birds.length,1);
  const host=w.find(p=>Math.abs(birds[0].x-p.x)<.01);
  assert.ok(host);chosen.add(host.id);
 }
 assert.equal(chosen.size,3);
});

test('a finished waterfall visit gives one energy point and high water prevents the visit',()=>{
 const s=decoratedCreek(),p=s.individuals[0],C=Creek,E=F.Environment;
 s.worldTick=2*E.SEASON_LEN+160;
 Object.assign(s.weather,{kind:'sun',remaining:230,wind:7,intensity:0,transition:0});
 const bank=C.strollSite(s,C.FALL);
 Object.assign(p,{x:bank.x,y:bank.y,B:62,energy:72,nutrition:65,mood:60,objectNeeds:{}});
 p.stroll={x:p.x,y:p.y,creek:C.FALL,layout:s.layoutRevision,
  since:s.worldTick-30,arrivedAt:s.worldTick-12,deadline:s.worldTick+40,linger:12};
 const interrupted=F.clone(s),other=interrupted.individuals[0];
 interrupted.world.streamWater={rise:.55,closed:false};
 assert.equal(F.Objects.stroll(interrupted,other),null);
 assert.equal(other.energy,72);
 assert.equal(other.stroll,undefined);
 assert.match(require(path.join(web,'object-cards')).render(s,C.FALL),/기운 최대 1/);
 assert.equal(F.Objects.stroll(s,p),null);
 const maxEnergy=require(path.join(web,'vitals')).band(p).max;
 assert.equal(p.energy,72+100/maxEnergy);
 assert.equal(p.stroll,undefined);
});

test('three private waterway slots keep shapes without a kit and preserve live bridges when used',()=>{
 const s=decoratedCreek(),W=F.World,baseline=F.clone(W.streamLayout(s)),balance=s.sunlight.balance;
 const draft=F.clone(baseline);
 draft.points[4].y=2.28;
 assert.ok(F.previewWaterway(s,draft));
 assert.throws(()=>F.setWaterway(s,draft),/키트/);
 F.saveWaterwayPreset(s,'1',draft);
 F.saveWaterwayPreset(s,'2',baseline);
 assert.throws(()=>F.saveWaterwayPreset(s,'4',draft),/배치안/);
 assert.throws(()=>F.saveWaterwayPreset(s,'3',{points:{length:draft.points.length}}),/배치안/);
 assert.equal(s.sunlight.balance,balance);
 assert.equal(W.streamKits(s),0);
 assert.deepEqual(W.streamLayout(s),baseline);
 const preset=F.migrate(F.clone(s)).world.waterwayPresets['1'];
 assert.deepEqual(preset.points,draft.points);
 assert.equal(preset.bank,baseline.bank);
 const bridge=W.streamCrossings(s)[0];
 F.storeStreamCrossing(s,bridge.id);
 F.buyWaterwayKit(s);
 F.setWaterway(s,preset);
 assert.equal(W.streamKits(s),0);
 assert.equal(W.streamCrossings(s).length,0);
 assert.equal(W.storedStreamCrossings(s)[0].id,bridge.id);
 F.valid(s);
});

test('a friend travel note uses the actual shortcut goal and distinguishes blocked crossings from waiting',()=>{
 const s=decoratedCreek(),[p]=s.individuals,S=F.Space;
 F.layout(s,{'spring-2':{x:1.95,y:2.79}});
 Object.assign(p,{x:1.63,y:2.7});
 const point=S.socket(s,'spring-2',p.id);
 p.objectTask={object:'spring-2',...point};
 p.motion={...S.travel(s,p,point),tick:s.worldTick};
 assert.deepEqual(F.friendTravelInfo(s,p),{point,label:'샘터 2',note:''});
 p.motion={kind:'idle',tick:s.worldTick,shelterQueue:true};
 assert.match(F.friendTravelInfo(s,p).note,/쉼터 입구/);
 s.world.streamWater={rise:.95,closed:true};
 p.motion={...S.travel(s,p,S.socket(s,'spring')),tick:s.worldTick};
 const blocked=F.friendTravelInfo(s,p);
 assert.match(blocked.note,/징검다리가 잠겨/);
 assert.equal(blocked.point,null);
 p.motion.tick--;
 assert.equal(F.friendTravelInfo(s,p),null);
});

test('repeated creek rests follow stable purchased IDs and shared rest records only actual overlap',()=>{
 const s=decoratedCreek(),id=Creek.nextId(s,'creek-riffle-stone'),[a]=s.individuals;
 const point=creekSpotFor(s,id);
 F.moveCreekProp(s,point,id);
 Creek.rememberRest(s,a,id);
 assert.equal(Creek.favorite(s,a),null);
 Creek.rememberRest(s,a,id);
 assert.equal(Creek.favorite(s,a)?.id,id);
 F.storeCreekProp(s,id);
 assert.equal(Creek.favorite(s,a),null);
 const loaded=F.migrate(F.clone(s));
 F.moveCreekProp(loaded,point,id);
 assert.equal(Creek.favorite(loaded,loaded.individuals[0])?.id,id);
 loaded.environment.calendar.start=loaded.worldTick-100;
 Object.assign(loaded.weather,{kind:'sun',wind:5,intensity:0,transition:0});
 const spot=Creek.at(loaded,id),p=loaded.individuals[0],q={...F.clone(p),id:'another',name:'친구'};
 loaded.individuals.push(q);
 for(const friend of [p,q]){
  Object.assign(friend,{x:spot.x,y:spot.y,shelter:{phase:'outside'},
   stroll:{creek:id,arrivedAt:loaded.worldTick-4},motion:{tick:loaded.worldTick,kind:'idle',distance:0,creekRestSpot:id}});
 }
 q.x+=.04;
 const record=(place,x,y)=>F.PlaceMemories.creekMeeting(loaded,place,x,y);
 const needs=[p.energy,q.energy];
 Creek.captureMeetings(loaded,q.id,record);
 assert.equal(F.PlaceMemories.latest(loaded,id),null);
 Creek.captureMeetings(loaded,null,record);
 assert.match(F.PlaceMemories.latest(loaded,id)?.text,/단골 물가/);
 assert.equal(p.motion.creekTogether,id);
 assert.deepEqual([p.energy,q.energy],needs);
 delete p.motion.creekTogether;
 q.motion={tick:loaded.worldTick,kind:'walk',distance:.011};
 Creek.captureMeetings(loaded,null,()=>assert.fail('a moving friend is not resting'));
 assert.equal(p.motion.creekTogether,undefined);
});

test('the approved A curve replaces a safe untouched creek and leaves kit edits and presets intact',()=>{
 const W=require(path.join(web,'waterway'));
 const s=F.firstGarden();
 s.worldTick=7500;
 F.World.openLake(s); F.Shelter.discoverSouth(s);
 s.sunlight.balance=37;
 s.world.waterway=W.snap(W.previousDefaults());
 const restored=F.migrate(s);
 assert.deepEqual(restored.world.waterway.points.map(p=>p.y),[1.30,1.51,1.67,1.98,2.21,2.37,2.47,2.44,2.39,2.44,2.57,2.74,2.98,3.31]);
 assert.ok(W.samePoints(F.migrate(restored).world.waterway,restored.world.waterway));
 F.buyWaterwayKit(s);
 const edited=F.clone(s.world.waterway);
 edited.points[5].y+=.03;
 F.saveWaterwayPreset(s,'1',edited);
 F.setWaterway(s,edited);
 const loaded=F.migrate(s);
 assert.ok(W.samePoints(loaded.world.waterway,s.world.waterway));
 assert.ok(F.Space.distance(loaded.world.waterway.objects[0],s.world.waterway.objects[0])<1e-9);
 assert.deepEqual(loaded.world.waterwayPresets,s.world.waterwayPresets);
 assert.equal(F.World.streamKits(loaded),0);
});

test('winter closes the creek even when the dry forest lake stays open and spring thaws it gradually',()=>{
 const world={regions:['south','lakeshore'],creekDiscovered:true};
 for(const climate of ['C01','C04']){
  const s={world,environment:{climate},worldTick:10800};
  assert.equal(F.World.streamIce(s),0);
  s.worldTick+=45;
  assert.ok(F.World.streamIce(s)>0&&F.World.streamIce(s)<1);
  s.worldTick+=45;
  assert.equal(F.World.streamIce(s),1);
  assert.equal(F.World.iceState(s).stage,climate==='C04'?'water':'frozen');
 }
 const dry={world,environment:{climate:'C04'},worldTick:14400};
 assert.equal(F.World.streamIce(dry),1);
 dry.worldTick+=120;
 assert.ok(F.World.streamIce(dry)>0&&F.World.streamIce(dry)<1);
 dry.worldTick+=60;
 assert.equal(F.World.streamIce(dry),0);
});

test('a dry leaf on the old bank keeps its position and prevents an unsafe A migration',()=>{
 const W=require(path.join(web,'waterway'));
 const s=F.firstGarden(),point={x:.05,y:2.01};
 s.worldTick=7500;
 F.World.openLake(s); F.Shelter.discoverSouth(s);
 s.world.waterway=W.snap(W.previousDefaults());
 assert.equal(F.World.inStream(s,point),false);
 assert.equal(W.contains(W.geometry(W.defaults()),point),true);
 F.Litter.land(s,F.Litter.sectorOf(point),point);
 const leaf=s.objects.litter.leaves.at(-1);
 for(const explicit of [true,false]){
  const save=F.clone(s);
  if(!explicit)delete save.world.waterway;
  const loaded=F.migrate(save);
  assert.equal(F.World.inStream(loaded,point),false);
  assert.ok(W.samePoints(s.world.waterway,loaded.world.waterway));
  assert.deepEqual(loaded.objects.litter.leaves.find(p=>p.id===leaf.id),leaf);
 }
});

test('a legacy stored waterfall and bank props stay stored when loading the old default creek',()=>{
 const W=require(path.join(web,'waterway'));
 const s=F.firstGarden();
 s.worldTick=7500;
 F.World.openLake(s); F.Shelter.discoverSouth(s);
 s.world.waterway=W.snap(W.previousDefaults());
 F.storeCreekProp(s,Creek.FALL);
 const bank=Object.keys(Creek.HABITATS)[0];
 F.storeCreekProp(s,bank);
 const loaded=F.migrate(s);
 assert.ok(W.samePoints(s.world.waterway,loaded.world.waterway));
 assert.deepEqual(loaded.world.waterway.objects[0],s.world.waterway.objects[0]);
 assert.equal(F.World.streamGeometry(loaded).fixtures.some(p=>p.id===Creek.FALL),false);
 assert.equal(Creek.at(loaded,bank),undefined);
 assert.deepEqual(Creek.storedBanks(loaded),Creek.storedBanks(s));
});


test('creek snails and both plants retain genuinely observed positions across a reload',()=>{
 const s=decoratedCreek();
 const ids=['creek-river-snail','creek-touch-me-not','creek-watermilfoil'];
 const sightings=new Map(ids.map((id,index)=>[id,{x:1.59+.01*index,y:2.42}]));
 F.step(s,{visible:false,creekSightings:sightings});
 assert.equal(s.world.creekObservations,undefined);
 F.step(s,{creekSightings:sightings});
 const loaded=F.migrate(F.clone(s));
 for(const [id,point] of sightings)assert.deepEqual(loaded.world.creekObservations[id].first.point,point);
});

test('1.3.183 a friend on the only stepping stones answers "no way across" at once, and the answer matches the full search',()=>{
 const s=localFriends(false),[p]=s.individuals,Sp=F.Space,Wt=require(path.join(web,'waterway'));
 s.sunlight.balance=40;
 F.placeStreamCrossing(s,{x:1.59,y:2.42});
 const stream=F.World.streamRouteGeometry(s),[bridge]=stream.crossings;
 const north=bridge.nodes[0],south=bridge.nodes.at(-1),mid=bridge.nodes[3];
 const other={...structuredClone(p),id:'on-the-stones',name:'방울이'};
 s.individuals.push(other);
 Object.assign(p,{x:south.x+.02,y:south.y+.30});
 const far={x:north.x-.10,y:north.y-.30};
 // 다리가 비어 있으면 건너는 길이 있다
 Object.assign(other,{x:.30,y:.60});
 assert.ok(Sp.route(s,p,far,p.id,true));
 // 물 위 돌에 선 친구, 그리고 물가 어귀를 막고 선 친구 모두 다리를 막는다
 const r=.4*2*Sp.diameter(p);
 assert.equal(Wt.contains(stream,north),false);
 for(const spot of [mid,bridge.nodes[2],north]){
  Object.assign(other,{x:spot.x,y:spot.y});
  assert.equal(Wt.stepsTaken(stream,bridge,other,r),true);
  assert.equal(Sp.route(s,p,far,p.id,true),null);
  // 친구를 무시한 길은 그대로 있다(다리가 사라진 것이 아니다)
  assert.ok(Sp.route(s,p,far,p.id,false));
  // 같은 둑 안의 길은 영향이 없다
  assert.ok(Sp.route(s,p,{x:p.x+.2,y:p.y+.05},p.id,true));
 }
 // 다리에서 물러나 있으면 막지 않는다
 Object.assign(other,{x:north.x-.20,y:north.y-.12});
 assert.equal(Wt.stepsTaken(stream,bridge,other,r),false);
 assert.ok(Sp.route(s,p,far,p.id,true));
 // 건너편 자리 서른 곳을 물어도 금방 끝난다(전에는 한 번에 60~170ms씩 그래프를 끝까지 뒤졌다)
 Object.assign(other,{x:mid.x,y:mid.y});
 const t=process.hrtime.bigint();
 for(let i=0;i<30;i++)assert.equal(Sp.route(s,p,{x:far.x-.3+i*.02,y:far.y-(i%5)*.03},p.id,true),null);
 const ms=Number(process.hrtime.bigint()-t)/1e6;
 assert.ok(ms<150,'30 blocked crossings took '+ms.toFixed(0)+'ms');
 // 걸어가려는 친구도 같은 답을 받는다
 p.stroll=null;delete p.walkPlan;
 const step=Sp.travel(s,p,far,0);
 assert.equal(step.distance,0);
 assert.equal(p.walkPlan.pts.length,0);
 assert.equal(p.walkPlan.floodBlocked,undefined);
});

test('1.3.216 minnows face the way they swim while slipping into and out of the water weeds',()=>{
 const s=localFriends(false),visual={};
 let moving=0,backwards=0,last=null;
 for(let t=0;t<44*20;t++){
  if(t&&t%20===0)s.worldTick++;
  const fish=Creek.frame(s,F.Environment.calendar(s),(t%20)/20,visual).neighbors.filter(p=>p.id==='creek-minnow');
  if(last&&last.length===fish.length)fish.forEach((q,i)=>{
   const vx=(q.x-last[i].x)*360*20;
   if(Math.abs(vx)>3){moving++;if(Math.sign(vx)!==q.face)backwards++;}
  });
  last=fish;
 }
 assert.ok(moving>600,'the school has to travel for this check to mean anything');
 assert.ok(backwards<moving*.05,`minnows swam tail-first for ${backwards} of ${moving} moving frames`);
});

test('an open creek with no steps rejects unreachable outings without a search or flood flag',()=>{
 const s=localFriends(false),[p]=s.individuals,Sp=F.Space;
 s.sunlight.balance=80;
 assert.equal(F.World.streamClosed(s),false);
 assert.equal(F.World.streamRouteGeometry(s).crossings.length,0);
 Object.assign(p,{x:1.59,y:2.58});
 const north={x:1.59,y:2.24},nearby={x:1.69,y:2.65};
 assert.ok(Sp.route(s,p,nearby,p.id));
 const patches=s.patches;
 let reads=0;
 Object.defineProperty(s,'patches',{configurable:true,get(){reads++;return patches;}});
 assert.equal(Sp.route(s,p,north,p.id),null);
 assert.equal(Sp.route(s,p,north,p.id,true),null);
 assert.equal(Sp.travel(s,p,north).distance,0);
 assert.equal(reads,0);
 assert.ok(!p.walkPlan.floodBlocked);
 Object.defineProperty(s,'patches',{configurable:true,writable:true,value:patches});
 F.placeStreamCrossing(s,{x:1.59,y:2.42});
 assert.ok(Sp.route(s,p,north,p.id),'a new crossing immediately enables a route');
 assert.ok(Sp.travel(s,p,north).distance>0);
});
