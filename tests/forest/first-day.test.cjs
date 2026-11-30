const test=require('node:test');
const assert=require('node:assert/strict');
const F=require('../../app/src/main/assets/web/engine.js');

test('a fresh garden offers real follow and sunlight guides before the first Ellisii visit',()=>{
 const s=F.firstGarden(1);
 s.started=true;
 F.advance(s,179);
 assert.equal(s.recruitment.visitor,null);
 const guides=s.events.filter(e=>e.type==='first-day');
 assert.deepEqual(guides.map(e=>e.guide),['follow','sunlight']);
 assert.equal(guides[0].tick,15);
 assert.ok(F.Sunlight.balance(s)>=F.Sunlight.prices.moss);
 assert.deepEqual(F.migrate(F.clone(s)).firstDay,s.firstDay);
 F.step(s);
 assert.equal(s.recruitment.visitor.species,'bonbon');
 assert.equal(s.recruitment.visitor.firstDay,true);
 assert.equal(F.valid(s),s);
});

test('the first-day visitor waits for a safe garden and can join the active roster after a short visit',()=>{
 const s=F.firstGarden(1);
 s.started=true;
 F.advance(s,179);
 const calm=s.weather.wind;
 s.weather.wind=70;
 s.worldTick++;
 const tick=()=>F.Recruitment.tick(s,{Space:F.Space,Social:F.Social,rng:()=>0,event:F.event,personality:F.personality});
 tick();
 assert.equal(s.firstDay.habitatSeconds,0);
 assert.equal(s.recruitment.visitor,null);
 s.weather.wind=calm;
 for(let t=0;t<14;t++){s.worldTick++;tick();}
 assert.equal(s.recruitment.visitor,null);
 s.worldTick++;
 tick();
 assert.equal(s.recruitment.visitor.species,'bonbon');
 F.Recruitment.open(s);
 assert.deepEqual(F.Recruitment.steps(s).buttons,{greet:true,guide:true});
 for(let second=0;second<90&&!s.recruitment.visitor.ready;second++)F.Recruitment.encounterStep(s);
 assert.equal(s.recruitment.visitor.ready,true);
 assert.throws(()=>F.transaction(s,F.settleVisit,()=>false),/저장하지 못했어요/);
 assert.equal(s.individuals.length,1);
 assert.equal(s.recruitment.visitor.ready,true);
 const joined=F.transaction(s,F.settleVisit,()=>true);
 assert.equal(joined.recruitment.visitor,null);
 assert.deepEqual(joined.individuals.filter(p=>p.active).map(p=>p.name),['리들리','엘리시']);
});

test('existing gardens retain the ordinary Ellisii visit and do not get first-day guides',()=>{
 const s=F.create(1);
 s.started=true;
 F.advance(s,20);
 assert.equal(s.firstDay,undefined);
 assert.equal(s.events.some(e=>e.type==='first-day'),false);
 F.Recruitment.arrive(s,'bonbon',F.personality,F.event);
 F.Recruitment.open(s);
 assert.equal(s.recruitment.visitor.firstDay,undefined);
 assert.deepEqual(F.Recruitment.steps(s).buttons,{greet:false,guide:false});
 for(let second=0;second<148;second++)F.Recruitment.encounterStep(s);
 assert.equal(s.recruitment.visitor.ready,false);
 F.Recruitment.encounterStep(s);
 assert.equal(s.recruitment.visitor.ready,true);
 assert.equal(F.settleVisit(s).active,false);
});
