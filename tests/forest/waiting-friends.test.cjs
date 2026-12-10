const test=require('node:test');
const assert=require('node:assert/strict');
const F=require('../../app/src/main/assets/web/engine.js');
const A=require('../../app/src/main/assets/web/admin.js');
const R=F.Recruitment;

function garden(){
 const s=F.create(1);
 s.started=true;
 s.weather.remaining=240;
 s.recruitment.serial=1;
 return s;
}
function tick(s,space=F.Space,rng=()=>.999){
 s.worldTick++;
 R.tick(s,{Space:space,Social:F.Social,rng,event:F.event,personality:F.personality});
}
function ticks(s,seconds){
 for(let i=0;i<seconds;i++)tick(s);
}
const arrive=(s,species)=>R.arrive(s,species,F.personality,F.event);

test('the selected friend needs 60 eligible seconds and can accrue them while another guest is there',()=>{
 const s=garden(),madi=arrive(s,'madi');
 R.startWaiting(s,'dico');
 F.advance(s,R.WAIT_SECONDS-1,{guestEngaged:true});
 assert.equal(s.recruitment.waiting.seconds,R.WAIT_SECONDS-1);
 assert.equal(s.recruitment.visitor,madi);
 assert.equal(R.waitingStatus(s).slotOccupied,true);
 assert.equal(R.waitingStatus(s).ready,false);
 F.step(s,{guestEngaged:true});
 assert.equal(s.recruitment.visitor,madi);
 assert.equal(R.waitingStatus(s).ready,true);
 R.defer(s,F.event);
 F.step(s);
 assert.equal(s.recruitment.visitor.species,'dico');
 assert.equal(s.recruitment.waiting,null);
 assert.equal(s.events.filter(e=>e.type==='visitor'&&e.tick===s.worldTick).length,1);
 assert.equal(R.remembered(s)[0].id,madi.id);
 F.valid(s);
});

test('first-day Ellisii takes priority and a blocked first-day visit still opens other visits at the existing fallback',()=>{
 const s=F.firstGarden(1);
 s.started=true;
 R.startWaiting(s,'dico');
 F.advance(s,179);
 assert.equal(s.recruitment.waiting.seconds,R.WAIT_SECONDS);
 assert.equal(R.waitingStatus(s).firstDayPending,true);
 assert.equal(s.recruitment.visitor,null);
 F.step(s);
 assert.equal(s.recruitment.visitor.species,'bonbon');
 assert.equal(s.recruitment.visitor.firstDay,true);
 assert.equal(s.recruitment.waiting.species,'dico');
 R.defer(s,F.event);
 F.step(s);
 assert.equal(s.recruitment.visitor.species,'dico');
 assert.equal(s.recruitment.waiting,null);

 const blocked=F.firstGarden(1);
 blocked.started=true;
 blocked.worldTick=1199;
 blocked.patches.find(z=>z.id==='moss').S=0;
 R.startWaiting(blocked,'dico').seconds=R.WAIT_SECONDS;
 tick(blocked);
 assert.equal(blocked.recruitment.visitor.species,'dico');
 F.valid(blocked);
});

test('an eligible requested reunion wins the empty slot but a frozen-lake request does not block a ready new guest',()=>{
 const s=garden(),returning=arrive(s,'madi');
 R.defer(s,F.event);
 R.startWaiting(s,'dico');
 ticks(s,R.WAIT_SECONDS-1);
 R.requestReturn(s,'madi');
 tick(s);
 assert.equal(s.recruitment.visitor.id,returning.id);
 assert.equal(R.waitingStatus(s).ready,true);
 R.defer(s,F.event);
 tick(s);
 assert.equal(s.recruitment.visitor.species,'dico');

 const frozen=garden();
 F.World.openLake(frozen);
 arrive(frozen,'maria');
 R.defer(frozen,F.event);
 R.requestReturn(frozen,'maria');
 frozen.worldTick=10800+F.World.ICE.freeze;
 R.startWaiting(frozen,'dico');
 ticks(frozen,R.WAIT_SECONDS);
 assert.equal(F.World.frozen(frozen),true);
 assert.equal(frozen.recruitment.visitor.species,'dico');
 assert.equal(frozen.recruitment.returnSpecies,'maria');
 F.valid(frozen);
});

test('changing weather pauses accrued seconds, and a temporarily blocked entry does not create a visitor',()=>{
 const s=garden(),w=R.startWaiting(s,'dico');
 ticks(s,R.WAIT_SECONDS-1);
 s.weather.wind=70;
 tick(s);
 assert.equal(w.seconds,R.WAIT_SECONDS-1);
 assert.equal(R.waitingStatus(s).eligible,false);
 s.weather.wind=20;
 const {x,y}=F.World.entrance(s);
 const resident=s.individuals[0];
 Object.assign(resident,{x,y});
 for(let i=0;i<8;i++){
  const phi=i*Math.PI/4;
  s.individuals.push({...resident,id:'standing-'+i,x:x+.135*Math.cos(phi),y:y+.135*Math.sin(phi)/F.Space.ASPECT});
 }
 assert.equal(R.conditions(s,'dico',F.Space,F.Social).ok,true);
 assert.equal(R.waitingStatus(s).eligible,false);
 tick(s);
 assert.equal(w.seconds,R.WAIT_SECONDS-1);
 assert.equal(s.recruitment.visitor,null);
 s.individuals.splice(1);
 Object.assign(resident,{x:.47,y:.38});
 tick(s);
 assert.equal(s.recruitment.visitor.species,'dico');
 assert.equal(s.recruitment.waiting,null);
 assert.ok(F.Space.walkable(s,s.recruitment.visitor.pet));
});

test('a prepared selection rechecks habitat when a slot opens and dispatches without a natural roll',()=>{
 const s=garden();
 arrive(s,'madi');
 const w=R.startWaiting(s,'dico');
 ticks(s,R.WAIT_SECONDS);
 assert.equal(w.seconds,R.WAIT_SECONDS);
 R.defer(s,F.event);
 const crevice=s.patches.splice(s.patches.findIndex(z=>z.id==='crevice'),1)[0];
 tick(s);
 assert.equal(s.recruitment.visitor,null);
 assert.equal(w.seconds,R.WAIT_SECONDS);
 assert.equal(R.waitingStatus(s).eligible,false);
 s.patches.push(crevice);
 s.layoutRevision++;
 tick(s,F.Space,()=>assert.fail('selected arrival must not use a natural roll'));
 assert.equal(s.recruitment.visitor.species,'dico');
 assert.equal(s.recruitment.waiting,null);
});

test('frozen Maria may be selected, but only safe thawed time counts and natural visits continue',()=>{
 const s=garden();
 F.World.openLake(s);
 s.worldTick=10800;
 const w=R.startWaiting(s,'maria');
 const dico=s.recruitment.progress.dico;
 dico.valid=179;
 dico.failures=3;
 tick(s);
 assert.equal(s.recruitment.visitor.species,'dico');
 assert.equal(w.seconds,0);
 assert.equal(R.waitingStatus(s).eligible,false);
 R.defer(s,F.event);
 s.worldTick=14400;
 ticks(s,R.WAIT_SECONDS);
 assert.equal(s.recruitment.visitor.species,'maria');
 assert.equal(F.World.regionAt(s,s.recruitment.visitor.pet),'lakeshore');
 assert.equal(s.recruitment.waiting,null);
});

test('older interest stays separate, pause and reload preserve progress, and replacement/cancellation leave natural records alone',()=>{
 const older=garden();
 older.recruitment.target='superbum';
 older.recruitment.progress.superbum.valid=42;
 older.recruitment.progress.superbum.failures=2;
 delete older.recruitment.waiting;
 let s=F.migrate(F.clone(older));
 assert.equal(s.recruitment.target,'superbum');
 assert.equal(s.recruitment.waiting,null);
 R.startWaiting(s,'dico');
 F.advance(s,15);
 const snapshot=F.clone(s.recruitment.progress);
 F.pause(s,5000);
 s=F.migrate(F.clone(s));
 F.advance(s,200);
 F.resume(s,24*60*60*1000);
 assert.deepEqual(s.recruitment.waiting,{species:'dico',seconds:15});
 assert.equal(s.worldTick,15);
 const before=F.clone(s);
 assert.throws(()=>F.transaction(s,next=>R.startWaiting(next,'madi'),()=>false),/저장하지 못했어요/);
 assert.deepEqual(s,before);
 assert.equal(R.startWaiting(s,'dico').seconds,15);
 assert.deepEqual(R.startWaiting(s,'madi'),{species:'madi',seconds:0});
 assert.equal(R.cancelWaiting(s).species,'madi');
 assert.equal(s.recruitment.waiting,null);
 assert.equal(s.recruitment.target,'superbum');
 assert.deepEqual(s.recruitment.progress,snapshot);
 F.valid(s);
});

test('natural and administrator arrivals fulfill a pending selection once, and unavailable species cannot be selected',()=>{
 const s=garden();
 assert.throws(()=>R.startWaiting(s,'ridley'),/친구를 골라주세요/);
 assert.throws(()=>R.startWaiting(s,'duri'),/친구를 골라주세요/);
 R.startWaiting(s,'dico');
 const dico=s.recruitment.progress.dico;
 dico.valid=179;
 dico.failures=3;
 tick(s);
 assert.equal(s.recruitment.visitor.species,'dico');
 assert.equal(s.recruitment.waiting,null);
 assert.throws(()=>R.startWaiting(s,'dico'),/친구를 골라주세요/);
 R.defer(s,F.event);
 assert.throws(()=>R.startWaiting(s,'dico'),/친구를 골라주세요/);
 R.startWaiting(s,'madi');
 A.run(F,s,'summon','madi');
 assert.equal(s.recruitment.visitor.species,'madi');
 assert.equal(s.recruitment.waiting,null);
 F.valid(s);
});

test('all nine recruitable friends can arrive by waiting, explore their real habitat and settle',()=>{
 const species=F.SPECIES.filter(([id])=>!R.retired.includes(id));
 assert.equal(species.length,9);
 for(const [id,name] of species){
  const s=garden();
  if(id==='ridley'){
   F.welcomeNeolbi(s);
   F.roster(s,s.individuals[1].id,true);
   s.individuals.shift();
  }
  if(id==='maria')F.World.openLake(s);
  if(id==='bonbon')A.run(F,s,'weather','fog');
  R.startWaiting(s,id);
  F.advance(s,R.WAIT_SECONDS-1);
  assert.equal(s.recruitment.visitor,null,name);
  F.step(s);
  const v=s.recruitment.visitor;
  assert.equal(v?.species,id,name);
  assert.equal(s.recruitment.waiting,null,name);
  R.open(s);R.greet(s);
  for(let i=0;i<170&&!v.ready;i++)F.step(s,{guestEngaged:true});
  assert.equal(v.ready,true,name);
  assert.equal(F.settleVisit(s).active,true,name);
  assert.equal(s.individuals.at(-1).species,id,name);
  F.valid(s);
 }
});
