const test=require('node:test');
const assert=require('node:assert/strict');
const F=require('../../app/src/main/assets/web/engine.js');
const R=F.Recruitment;

function garden(){
 const s=F.create(1);
 s.started=true;s.weather.remaining=240;s.recruitment.serial=1;
 return s;
}
function tickVisit(s){
 s.worldTick++;
 R.tick(s,{Space:F.Space,Social:F.Social,personality:F.personality,rng:()=>.999,event:F.event});
}
function roll(s,species){
 const progress=s.recruitment.progress[species];
 progress.valid=179;progress.failures=3;
 tickVisit(s);
 assert.equal(s.recruitment.visitor?.species,species);
 return s.recruitment.visitor;
}
function greet(s){R.open(s);R.greet(s);}
function until(s,predicate,limit=160){
 for(let i=0;i<limit&&!predicate();i++)F.step(s);
 assert.ok(predicate());
}
const phase=s=>s.recruitment.visitor?.journey.phase;

test('natural Maria leaves after the first shore, resumes at the same checkpoint and reaches a different shore',()=>{
 let s=garden();F.World.openLake(s);
 const v=roll(s,'maria'),start={x:v.pet.x,y:v.pet.y};
 greet(s);
 until(s,()=>!!s.recruitment.records.maria);
 const held=s.recruitment.records.maria,first=held.journey.firstShore;
 assert.equal(held.id,v.id);
 assert.equal(held.journey.shortFinished,true);
 assert.equal(held.journey.index,1);
 assert.equal(held.ready,false);
 assert.ok(F.Space.distance(start,first)>.08);
 const exits=()=>s.events.filter(e=>e.type==='visitor-departed'&&e.shortFinished);
 assert.equal(exits().length,1);
 assert.equal(s.recruitment.progress.maria.actions.shoreFirst,true);

 F.pause(s,1000);
 s=F.migrate(F.clone(s));
 const worldTick=s.worldTick;
 F.advance(s,50);
 F.resume(s,24*60*60*1000);
 assert.equal(s.worldTick,worldTick);
 assert.equal(s.recruitment.records.maria.journey.index,1);
 R.requestReturn(s,'maria');tickVisit(s);
 assert.equal(s.recruitment.visitor.id,v.id);
 assert.ok(!s.recruitment.visitor.open);
 assert.equal(s.recruitment.visitor.journey.index,1);
 until(s,()=>phase(s)==='ready');
 const second=s.recruitment.visitor.pet;
 assert.equal(s.recruitment.progress.maria.actions.shoreSecond,true);
 assert.ok(F.Space.distance(first,second)>.15);
 assert.equal(exits().length,1);
 assert.equal(F.settleVisit(s).id,v.id);
 F.valid(s);
});

test('willing Maria stays through both activities, and new natural roll does not place her in bad shore weather',()=>{
 const s=garden();F.World.openLake(s);
 R.startWaiting(s,'maria');
 for(let i=0;i<R.WAIT_SECONDS;i++)tickVisit(s);
 assert.equal(s.recruitment.visitor.species,'maria');
 assert.equal(s.recruitment.visitor.journey.activitySource,'selected');
 greet(s);until(s,()=>phase(s)==='ready');
 assert.equal(R.remembered(s).length,0);
 assert.ok(s.recruitment.progress.maria.actions.shoreFirst&&s.recruitment.progress.maria.actions.shoreSecond);
 F.valid(s);

 const windy=garden();F.World.openLake(windy);windy.weather.wind=35;
 const maria=windy.recruitment.progress.maria;
 maria.valid=179;maria.failures=3;
 tickVisit(windy);
 assert.equal(windy.recruitment.visitor,null);
 assert.equal(maria.valid,180);
 windy.weather.wind=20;tickVisit(windy);
 assert.equal(windy.recruitment.visitor.species,'maria');
});

test('frozen second shore keeps Maria in her record and lets an available guest arrive',()=>{
 const s=garden();F.World.openLake(s);
 const v=roll(s,'maria');
 greet(s);until(s,()=>!!s.recruitment.records.maria);
 R.requestReturn(s,'maria');
 s.worldTick=10800+F.World.ICE.freeze;
 assert.equal(F.World.frozen(s),true);
 const dico=roll(s,'dico');
 assert.equal(s.recruitment.returnSpecies,'maria');
 R.defer(s,F.event);s.worldTick=14400;
 tickVisit(s);
 assert.equal(s.recruitment.visitor.id,v.id);
 assert.equal(s.recruitment.visitor.journey.index,1);
 assert.equal(s.recruitment.records.dico.id,dico.id);
 F.valid(s);
});

test('Corona remembers actual first delivery and can complete without recirculating the delivered leaf',()=>{
 let s=garden();
 F.Litter.leaves(s).splice(1);
 s.objects.arrivedToday=s.objects.dayQuota;
 const v=roll(s,'jureong');greet(s);
 until(s,()=>!!s.recruitment.records.jureong);
 const before=s.recruitment.records.jureong.journey.firstLeaf;
 assert.equal(s.recruitment.records.jureong.journey.index,2);
 assert.ok(before);
 assert.ok(s.recruitment.progress.jureong.actions.carry);
 const afterLeaves=F.Litter.leaves(s).slice();
 assert.ok(afterLeaves.every(l=>l.id>=before.beforeLeafId));
 s=F.migrate(F.clone(s));
 R.requestReturn(s,'jureong');tickVisit(s);
 assert.equal(s.recruitment.visitor.id,v.id);
 F.step(s);
 assert.equal(s.recruitment.visitor.journey.inspectLeaf,true);
 assert.equal(s.recruitment.visitor.ready,false);
 assert.match(R.activityInfo(s).title,/지난번 낙엽/);
 s=F.migrate(F.clone(s));
 assert.equal(s.recruitment.visitor.journey.inspectLeaf,true);
 until(s,()=>phase(s)==='ready');
 assert.equal(s.recruitment.visitor.journey.oneLeaf,true);
 assert.equal(s.recruitment.progress.jureong.actions.secondCarry,undefined);
 for(const l of afterLeaves)assert.ok(F.Litter.leaves(s).some(q=>q.id===l.id));
 F.valid(s);
});

test('Corona can move two distinct pre-existing leaves and naturally returns between deliveries',()=>{
 const s=garden(),v=roll(s,'jureong');greet(s);
 until(s,()=>!!s.recruitment.records.jureong);
 const first=v.journey.firstLeaf;
 R.requestReturn(s,'jureong');tickVisit(s);
 assert.equal(s.recruitment.visitor.id,v.id);
 until(s,()=>phase(s)==='ready');
 assert.equal(s.recruitment.progress.jureong.actions.secondCarry,true);
 assert.equal(v.journey.oneLeaf,undefined);
 assert.equal(F.Litter.sectorOf(v.pet),first.sector);
 assert.equal(s.events.filter(e=>e.type==='visitor-departed'&&e.shortFinished).length,1);
 F.valid(s);
});

test('legacy Maria retains her in-flight task indices, and real alternative choices replan immediately',()=>{
 let s=garden();F.World.openLake(s);
 const old=R.arrive(s,'maria',F.personality,F.event);
 greet(s);
 delete old.journey.activityVersion;delete old.journey.activitySource;
 old.journey.index=1;old.journey.seconds=2;
 s=F.migrate(F.clone(s));
 const restored=s.recruitment.visitor;
 assert.equal(restored.journey.index,1);
 assert.equal(restored.journey.seconds,2);
 assert.equal(R.activityInfo(s),null);
 until(s,()=>phase(s)==='ready');
 assert.equal(restored.journey.index,2);
 assert.equal(R.remembered(s).length,0);

 const choices=garden();
 F.layout(choices,{'crevice-2':{x:1.04,y:.7}});
 const dico=R.arrive(choices,'dico',F.personality,F.event);greet(choices);
 const options=R.activityOptions(choices);
 assert.ok(options.length>=2);
 const chosen=R.selectActivityOption(choices,options[1].id);
 assert.deepEqual(R.activityInfo(choices).point,chosen.point);
 until(choices,()=>dico.journey.index===1);
 assert.equal(dico.journey.sites.leafNook,chosen.id);
 assert.throws(()=>R.selectActivityOption(choices,'old-unavailable-choice'),/골라주세요/);
 F.valid(choices);
});
