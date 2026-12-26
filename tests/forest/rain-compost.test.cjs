const {test}=require('node:test');
const assert=require('node:assert/strict');
const Forest=require('../../app/src/main/assets/web/engine');
const Vitals=require('../../app/src/main/assets/web/vitals');
const Cards=require('../../app/src/main/assets/web/object-cards');
const Today=require('../../app/src/main/assets/web/today');
const {Litter,Objects}=Forest;

function garden(compost){
 const s=Forest.create(0,1),p=s.individuals[0],bed=Objects.patch(s,'litter');
 s.started=true;s.environment.tutorialDone=true;s.recruitment.nextAttempt=1e9;
 s.objects.ledger.leafInput+=compost-bed.U;bed.U=compost;
 return {s,p,bed};
}

test('ordinary rain can lead to one voluntary rest, conserved uptake and an immediate growth stop',()=>{
 const {s,p,bed}=garden(35),control=garden(10);
 let occurred=false,sawWetFade=false,sawWarning=false,sat=false;
 for(let i=0;i<650;i++){
  const previous={nutrition:p.nutrition,compost:bed.U,absorbed:s.objects.ledger.absorbed,growth:p.growthSeconds,sunlight:{...s.sunlight}};
  Forest.step(s);Forest.step(control.s);
  const w=s.weather;
  if(w.lastRainEpoch&&w.kind!=='rain'&&Forest.Environment.precipitation(s,'rain')>0){
   sawWetFade=true;
   assert.equal(Litter.rainCompostReady(s,bed),false);
   assert.equal(p.rainCompostExposure,undefined);
  }
  if(Litter.rainCompostReady(s,bed)){
   sawWarning=true;
   assert.match(Cards.model(s,'litter').status,/영양을 빠르게 흡수/);
  }
  if(p.rainCompostExposure?.seconds===11)sat=true;
  if(!s.events.some(e=>e.tick===s.worldTick&&e.type==='rain-nutrition'&&e.individual===p.id))continue;
  assert.equal(occurred,false);
  occurred=true;
  assert.ok(sat&&p.motion.distance===0);
  assert.equal(p.nutrition,Vitals.band(p,'n').hi+3);
  assert.equal(Vitals.photoStatus(p).cause,'영양 과잉');
  assert.match(Objects.reason(s,p),/거름에서 뿌리로 영양/);
  assert.ok(Today.collect(s).history.some(e=>e.target?.individual===p.id&&e.text.includes('영양을 너무 많이')));
  assert.equal(p.growthSeconds,previous.growth);
  assert.deepEqual(s.sunlight,previous.sunlight);
  const used=previous.compost-bed.U;
  assert.ok(Math.abs(s.objects.ledger.absorbed-previous.absorbed-used)<1e-8);
  assert.ok(Math.abs(p.nutrition-previous.nutrition-used)<.01);
  assert.equal(p.rainCompostEpoch,w.lastRainEpoch);
  assert.equal(bed.rainFedEpoch,w.lastRainEpoch);
 }
 assert.ok(occurred&&sawWetFade&&sawWarning);
 assert.ok(control.p.nutrition<=50);
 assert.ok(!control.s.events.some(e=>e.type==='rain-nutrition'));
 Forest.valid(s);
});

test('moving or being held clears continuous exposure and reloading cannot duplicate a rain pulse',()=>{
 let {s,p,bed}=garden(35);
 s.worldTick=300;
 Object.assign(s.weather,{kind:'cloud',rainEpoch:3,lastRainEpoch:3,lastRainEnd:288});
 Object.assign(bed,{rainEpoch:3,W:0});
 Object.assign(p,{x:bed.x,y:bed.y,nutrition:50,motion:{kind:'rest',distance:0}});
 const absorb=(unavailable=false)=>{s.worldTick++;return Litter.absorbRainCompost(s,p,unavailable);};
 const settle=n=>{for(let i=0;i<n;i++)assert.equal(absorb(),0);};
 settle(11);
 p.motion.distance=.04;
 assert.equal(absorb(),0);
 assert.equal(p.rainCompostExposure,undefined);
 p.motion.distance=0;
 settle(11);
 assert.equal(absorb(true),0);
 assert.equal(p.rainCompostExposure,undefined);
 settle(11);
 s.worldTick+=20;
 settle(1);
 assert.equal(p.rainCompostExposure.seconds,1);
 settle(10);
 s=Forest.migrate(JSON.parse(JSON.stringify(s)));p=s.individuals[0];bed=Objects.patch(s,'litter');
 assert.equal(p.rainCompostExposure.seconds,11);
 p.motion={kind:'rest',distance:0};
 assert.ok(absorb()>0);
 s.objects.ledger.leafInput+=35-bed.U;bed.U=35;
 p.nutrition=50;
 const other={...p,id:'other',rainCompostEpoch:undefined};
 assert.equal(Litter.absorbRainCompost(s,other,false),0);
 assert.equal(other.rainCompostExposure,undefined);
 const save=Forest.migrate(JSON.parse(JSON.stringify(s)));
 assert.equal(Objects.patch(save,'litter').rainFedEpoch,3);
 assert.equal(save.individuals[0].rainCompostEpoch,3);
 assert.equal(Litter.absorbRainCompost(save,save.individuals[0],false),0);
});
