const test=require('node:test');
const assert=require('node:assert/strict');
const F=require('../../app/src/main/assets/web/engine.js');
const {Objects:O,Litter:L,Shelter:Sh,Bundle:B}=F;
const V=require('../../app/src/main/assets/web/vitals.js');

function world({nutrition,compost=8,raw=5}={}){
 const s=F.firstGarden(0,{starterVisit:true});
 s.started=true;
 Object.assign(s.firstDay.starter,{species:'bonbon',complete:true});
 Object.assign(s.shelters.facilities[0],{x:.42,y:.29});
 const eater=s.individuals[0],will=F.clone(eater);
 // by default the eater is a hair above its own hunger line (40.05 when every friend's line was 40)
 nutrition??=V.band(eater,'n').warnLo+.05;
 Object.assign(eater,{x:.48,y:.62,B:55,energy:25,nutrition});
 Object.assign(will,{id:'will-20',name:'윌링키',species:'duri',x:.46,y:.42,B:56,energy:23,nutrition:55});
 s.individuals.push(will);
 const q={x:.41,y:.411};
 s.objects.litter.piles.push({id:'pile:1',sector:L.sectorOf(q),...q,born:0,O:raw,U:compost,S:50,cap:100,W:0,playBoostUntil:0});
 s.objects.litter.nextPile=2;
 F.valid(s);
 return {s,will,eater,shelter:s.shelters.facilities[0],source:L.pile(s,'pile:1')};
}
const balance=s=>O.storedLeaf(s)+s.objects.ledger.absorbed+(s.objects.ledger.soil||0)-s.objects.ledger.leafInput;
const bundleEvents=s=>s.events.filter(e=>e.type.startsWith('bundle-'));
function runUntil(s,limit,settled){
 for(let i=0;i<limit;i++){
  F.step(s);
  F.valid(s);
  if(settled())return;
 }
 assert.fail(JSON.stringify(bundleEvents(s)));
}

test('a normal shelter visit gathers one real meal and a hungry occupant eats it inside',()=>{
 const {s,will,eater,shelter}=world();const initial=balance(s);
 const motions=new Set();let placeTick=null,eatTicks=0,mealIntake=0;
 runUntil(s,100,()=>{
  if(will.motion.bundle)motions.add(will.motion.bundle.phase);
  if(will.motion.bundle?.phase==='wrap'){
   const distance=F.Space.distance(will,will.motion.bundle);
   assert.ok(distance>.035&&distance<.075,'stops next to the compost instead of directly on it');
  }
  if(shelter.compostMeal){
   assert.ok(shelter.compostMeal.amount<=B.MEAL);
   assert.equal(shelter.compostMeal.by,will.id);
   assert.ok(Sh.inPoly(B.point(shelter),Sh.polygon(shelter)));
   if(placeTick===null){placeTick=s.worldTick;assert.ok(Sh.inside(s,will));}
  }
  if(eater.motion.bundle?.phase==='eat'){
   assert.ok(Sh.inside(s,eater));assert.ok(B.inReach(shelter,eater) || !shelter.compostMeal);
   assert.ok(eater.motion.nutrition>0 && eater.motion.nutrition<=O.feedingRate(eater)+1e-9);
   assert.ok(eater.nutrition<=V.band(eater).mid);
   eatTicks++;mealIntake+=eater.motion.nutrition;
  }
  assert.ok(Math.abs(balance(s)-initial)<1e-7);
  return eatTicks>0&&!shelter.compostMeal;
 });
 assert.deepEqual([...motions],['wrap','carry','drop']);
 assert.deepEqual(bundleEvents(s).map(e=>e.type),['bundle-pickup','bundle-place','bundle-eat']);
 assert.ok(eatTicks>1);
 assert.ok(Math.abs(mealIntake-B.MEAL)<1e-7);
 assert.equal(will.skillDay.n,1);
});

test('the in-transit last meal survives save/load and can return safely after a pickup interruption',()=>{
 const {s,will}=world({compost:B.MEAL,raw:0});const initial=balance(s);
 runUntil(s,20,()=>will.bundleTrip?.phase==='carry');
 assert.equal(L.pile(s,'pile:1').U,0);
 const restored=F.migrate(JSON.parse(JSON.stringify(s)));
 const carrier=restored.individuals.find(p=>p.id===will.id);
 assert.equal(carrier.bundleTrip.phase,'carry');
 const trial=F.copyForTick(restored);
 F.step(trial,{held:will.id});
 assert.equal(trial.individuals.find(p=>p.id===will.id).bundleTrip,undefined);
 assert.equal(L.pile(trial,'pile:1').U,B.MEAL);
 assert.equal(L.pile(restored,'pile:1').U,0);
 assert.ok(Math.abs(balance(trial)-initial)<1e-7);
 assert.equal(bundleEvents(trial).some(e=>e.type==='bundle-place'),false);
 F.valid(trial);
});

test('a hungry friend outside seeks the stocked room and no one else duplicates the cache',()=>{
 const {s,will,eater,shelter}=world({nutrition:60});
 runUntil(s,35,()=>!!shelter.compostMeal);
 assert.equal(shelter.compostMeal.amount,B.MEAL);
 O.release(s,eater);Sh.release(eater,s.worldTick);
 Object.assign(eater,{x:.70,y:.53,nutrition:32,energy:74,B:55});
 assert.equal(Sh.inside(s,eater),false);
 let outsideZero=false;
 runUntil(s,40,()=>{
  if(!Sh.inside(s,eater)&&eater.objectTask?.reason==='bundleMeal'){
   assert.equal(eater.motion.nutrition,undefined);
   outsideZero=true;
  }
  return eater.motion.bundle?.phase==='eat';
 });
 assert.ok(outsideZero);
 assert.equal(eater.shelter.facilityId,shelter.id);
 assert.equal(bundleEvents(s).filter(e=>e.type==='bundle-place').length,1);
 assert.equal(shelter.compostMeal.by,will.id);
});

test('a long wait or urgent need ends a carry and returns the meal without a second debit',()=>{
 for(const interruption of ['long wait','water']){
  const {s,will}=world({compost:B.MEAL,raw:0});const initial=balance(s);
  runUntil(s,20,()=>will.bundleTrip?.phase==='carry');
  if(interruption==='long wait')s.worldTick+=55;
  else will.B=10;
  F.step(s);
  assert.equal(will.bundleTrip,undefined,interruption);
  assert.equal(L.pile(s,'pile:1').U,B.MEAL,interruption);
  assert.equal(bundleEvents(s).filter(e=>e.type==='bundle-pickup').length,1);
  if(interruption==='water')assert.equal(will.objectTask?.reason,'water');
  assert.ok(Math.abs(balance(s)-initial)<1e-7);
  F.valid(s);
 }
});

test('a shelter walk can notice a nearby meal after leaving a barren starting spot',()=>{
 const {s,will,source,shelter}=world({nutrition:60});
 Object.assign(will,{x:.72,y:.48});
 Object.assign(source,{x:.49,y:.47});
 source.sector=L.sectorOf(source);
 assert.ok(F.Space.distance(will,source)>.19);
 F.step(s);
 assert.equal(will.shelter.phase,'moving');
 assert.equal(will.bundleTrip,undefined);
 runUntil(s,40,()=>!!shelter.compostMeal);
 assert.equal(bundleEvents(s).filter(e=>e.type==='bundle-pickup').length,1);
 assert.equal(shelter.compostMeal.amount,B.MEAL);
});

test('furniture edits keep one physical meal attached to its original shelter',()=>{
 const {s,shelter}=world({nutrition:60});
 runUntil(s,35,()=>!!shelter.compostMeal);
 const amount=balance(s);
 const record=F.clone(shelter.compostMeal);
 const oldSpot=B.point(shelter);
 for(const [i,p] of s.individuals.entries()){
  O.release(s,p);Sh.release(p,s.worldTick);
  Object.assign(p,{x:.72+i*.09,y:.78});
 }
 s.shelters.unlocked=true;
 Sh.build(s,shelter.id,'copy',{x:.33,y:.64});
 assert.equal(s.shelters.facilities.find(f=>f.id!==shelter.id).compostMeal,undefined);
 Sh.build(s,shelter.id,'move',{x:.30,y:.24});
 const movedSpot=B.point(shelter);
 assert.ok(F.Space.distance(oldSpot,movedSpot)>.1);
 Sh.build(s,shelter.id,'flip',{flip:true});
 assert.deepEqual(shelter.compostMeal,record);
 assert.ok(Sh.inPoly(B.point(shelter),Sh.polygon(shelter)));
 assert.ok(F.Space.distance(movedSpot,B.point(shelter))>.04);
 assert.ok(Math.abs(balance(s)-amount)<1e-7);
 F.valid(s);
});

function meadowLunch(amount){
 const {s,shelter}=world({nutrition:60,compost:0,raw:0});
 const admin=require('../../app/src/main/assets/web/admin');
 for(const id of F.World.ADMIN_AREAS.slice(0,-1))admin.run(F,s,'area',id,true);
 admin.run(F,s,'season',1);admin.run(F,s,'time','morning');admin.run(F,s,'weather','sun');admin.run(F,s,'wind',5);
 s.weather.remaining=240;s.sunlight.balance=500;
 F.placeStreamCrossing(s,{x:1.58,y:2.44});
 Sh.build(s,shelter.id,'move',{x:2.11,y:2.83});
 const [eater,will]=s.individuals;
 Object.assign(will,{x:1.65,y:3.55,B:58,energy:23,nutrition:63});
 const G=F.MeadowGobi;
 G.step(s);
 const g=s.world.meadowGobi,source={id:'gobi-soil-'+g.nextMound++,x:1.594,y:3.53,U:amount,W:0,
  born:s.worldTick,until:s.worldTick+F.Environment.DAY_SECONDS};
 g.mounds.push(source);
 F.valid(s);
 return {s,will,eater,shelter:s.shelters.facilities[0],source};
}

test('a wind-meadow mound becomes a shared leaf lunch on an ordinary shelter walk without changing the leaf ledger',()=>{
 const {s,will,eater,shelter,source}=meadowLunch(2.55),initial=balance(s);
 runUntil(s,55,()=>!!shelter.compostMeal);
 assert.equal(shelter.compostMeal.fromGobi,true);
 assert.equal(shelter.compostMeal.amount,B.MEAL);
 assert.ok(Math.abs(source.U-(2.55-B.MEAL))<1e-8);
 assert.equal(bundleEvents(s).find(e=>e.type==='bundle-pickup').object,source.id);
 assert.equal(source.lastEatenAt,shelter.compostMeal.at);
 assert.ok(Math.abs(balance(s)-initial)<1e-7);
 const put=F.migrate(JSON.parse(JSON.stringify(s))),guest=put.individuals.find(p=>p.id===eater.id);
 O.release(put,guest);Sh.release(guest,put.worldTick);
 Object.assign(guest,{x:2.25,y:2.99,nutrition:34,B:55,energy:58});
 const restored=put.shelters.facilities[0],lunch=B.point(restored);
 let intake=0;
 runUntil(put,130,()=>{
  if(guest.motion?.bundle?.phase==='eat'){
   const distance=F.Space.distance(guest,lunch);
   assert.ok(distance>.024&&distance<.09);
   intake+=guest.motion.nutrition;
  }
  return !restored.compostMeal;
 });
 assert.ok(Math.abs(intake-B.MEAL)<1e-7);
 assert.ok(Math.abs(balance(put)-initial)<1e-7);
 assert.equal(restored.compostMeal,undefined);
 assert.equal(bundleEvents(put).find(e=>e.type==='bundle-eat').companion,will.id);
});

test('a Gobi mound emptied by packing can be refunded while alive; expired soil does not invalidate a carried lunch',()=>{
 for(const expired of [false,true]){
  const {s,will,source}=meadowLunch(B.MEAL),initial=balance(s);
  runUntil(s,15,()=>will.bundleTrip?.phase==='carry');
  assert.equal(source.U,0);
  if(expired){s.worldTick=499;Object.assign(source,{born:0,until:500});}
  else F.step(s);
  const loaded=F.migrate(JSON.parse(JSON.stringify(s)));
  F.step(loaded,{held:will.id});
  const saved=loaded.individuals.find(p=>p.id===will.id);
  assert.equal(saved.bundleTrip,undefined);
  const pile=F.MeadowGobi.pile(loaded,source.id);
  if(expired)assert.equal(pile,undefined);
  else {assert.equal(pile?.U,B.MEAL);assert.equal(pile.lastEatenAt,undefined);}
  assert.ok(Math.abs(balance(loaded)-initial)<1e-7);
  F.valid(loaded);
 }
});
