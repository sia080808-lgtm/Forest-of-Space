const test=require('node:test');
const assert=require('node:assert/strict');
const F=require('../../app/src/main/assets/web/engine.js');
const {Objects:O,Litter:L,Shelter:Sh,Bundle:B}=F;
const V=require('../../app/src/main/assets/web/vitals.js');

function world({nutrition=40.05,compost=8,raw=5}={}){
 const s=F.firstGarden(0,{starterVisit:true});
 s.started=true;
 Object.assign(s.firstDay.starter,{species:'bonbon',complete:true});
 Object.assign(s.shelters.facilities[0],{x:.42,y:.29});
 const eater=s.individuals[0],will=F.clone(eater);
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
