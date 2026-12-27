const test=require('node:test');
const assert=require('node:assert/strict');
const F=require('../../app/src/main/assets/web/engine.js');
const A=require('../../app/src/main/assets/web/admin.js');
const R=F.Recruitment;

function garden(species){
 const s=F.create(1,5);
 s.started=true;s.recruitment.serial=1;s.recruitment.nextAttempt=100000;
 A.run(F,s,'weather','sun');
 if(species==='maria')F.World.openLake(s);
 if(species==='jureong')A.run(F,s,'floorLeaves');
 if(species==='ridley'){
  F.welcomeNeolbi(s);F.roster(s,s.individuals[1].id,true);s.individuals.shift();
 }
 return s;
}
function explore(s,species){
 const v=R.arrive(s,species,F.personality,F.event);
 R.open(s);R.greet(s);
 for(let i=0;i<160&&!v.ready;i++)F.step(s,{guestEngaged:true});
 assert.ok(v.ready,species+' completes their visit');
 return v;
}
function finish(s,p){
 for(let i=0;i<45&&p.firstLife.phase!=='complete';i++){
  F.step(s);F.valid(s);
 }
 assert.equal(p.firstLife.phase,'complete',p.species+' completes their first daily moment');
}
const cues=(s,p)=>s.events.filter(e=>e.individual===p.id&&e.type.startsWith('first-life-'));

test('the nine first moments use distinct poses after settling through the visitor activity',()=>{
 for(const [species,activity,kind,site] of [
  ['ridley','look-around','sniff','restSafe'],['bonbon','moss-rest','rest','moss'],
  ['neolbi','shade-rest','rest','shade'],['bosong','spring-look','sniff','water'],
  ['jureong','leaf-inspection','sniff'],['superbum','sky-look','collect'],
  ['maria','shore-look','rest'],['dico','frond-inspection','inspect-frond','repairSpot'],
  ['madi','shelter-peek','peek','restCalm']
 ]){
  const s=garden(species),v=explore(s,species);
  assert.equal(F.FirstLife.info(s,v.pet),null);
  const p=F.settleVisit(s);
  const before=F.FirstLife.info(s,p);
  assert.equal(before.phase,'pending');
  assert.equal(before.activity,activity);
  assert.equal(cues(s,p).length,0);
  assert.equal(p.firstLife.site,site?v.journey.sites?.[site]:undefined);
  finish(s,p);
  assert.equal(p.motion.kind,kind);
  assert.equal(p.motion.firstLife,activity);
  assert.equal(F.FirstLife.info(s,p.id).phase,'complete');
  if(species==='neolbi')assert.equal(p.welcomeShade,undefined);
  if(species==='maria')assert.ok(!F.World.inWater(s,p));
  assert.deepEqual(cues(s,p).map(e=>[e.type,e.activity]),[['first-life-start',activity],['first-life-complete',activity]]);
 }
});

test('Dico takes a visible walk to the visited crevice before showing the leaf inspection',()=>{
 const s=garden('dico'),visit=explore(s,'dico');
 const p=F.settleVisit(s),start={x:p.x,y:p.y};
 const crevice=F.Objects.patch(s,visit.journey.sites.repairSpot);
 F.step(s);
 assert.equal(p.motion.firstLife,'frond-inspection');
 assert.equal(F.FirstLife.info(s,p).moving,true);
 assert.match(F.FirstLife.info(s,p).label,/바위틈으로 가요/);
 finish(s,p);
 assert.equal(p.firstLife.site,crevice.id);
 assert.ok(F.Space.distance(start,p)>.15);
 assert.ok(F.Space.distance(crevice,p)<.145);
 assert.equal(p.motion.kind,'inspect-frond');
 assert.match(F.FirstLife.info(s,p).label,/바위틈 곁에서/);
});

test('Madi settles outside the shelter art when another resident occupies her visit spot',()=>{
 const s=garden('madi'),visit=explore(s,'madi');
 F.relocate(s,s.individuals[0].id,visit.pet);
 const p=F.settleVisit(s),home=F.Shelter.facility(s,visit.journey.sites.restCalm);
 assert.ok(p.active);
 assert.ok(p.y>F.Shelter.outdoorBounds(home,p).bottom);
 F.step(s);
 assert.equal(p.motion.firstLife,'shelter-peek');
 finish(s,p);
 assert.equal(p.firstLife.site,home.id);
 assert.equal(p.shelter.phase,'outside');
});

test('Madi walks around the side of the shelter art to reach the outdoor peek spot',()=>{
 const s=garden('madi'),visit=explore(s,'madi');
 const p=F.settleVisit(s),home=F.Shelter.facility(s,visit.journey.sites.restCalm);
 F.relocate(s,p.id,{x:.629,y:.08});
 const art=F.Shelter.outdoorBounds(home,p),rock=F.Objects.patch(s,'rock');
 let walking=0,crossed=false;
 for(let i=0;i<45&&p.firstLife.phase==='pending';i++){
  F.step(s);F.valid(s);
  if(!p.motion.distance)continue;
  assert.equal(p.motion.firstLife,'shelter-peek');
  walking+=p.motion.distance;
  for(const [j,a] of p.motion.path.slice(0,-1).entries()){
   const b=p.motion.path[j+1];
   // Madi cannot squeeze between the shelter and the sun rock.
   if(a.y<rock.y&&b.y>=rock.y){
    const x=a.x+(b.x-a.x)*(rock.y-a.y)/(b.y-a.y);
    assert.ok(x>=rock.x+.01+.116+F.Space.shoulder(p)-1e-8);
    crossed=true;
   }
   for(let k=0;k<=16;k++){
    const x=a.x+(b.x-a.x)*k/16,y=a.y+(b.y-a.y)*k/16;
    assert.ok(x<=art.left||x>=art.right||y<=art.top||y>=art.bottom);
   }
  }
 }
 assert.ok(crossed&&walking>.58&&walking<1.15);
 assert.equal(p.firstLife.phase,'complete');
 assert.equal(p.motion.kind,'peek');
 assert.match(F.FirstLife.info(s,p).label,/쉼터 앞에서/);
});

test('safe active forest time is required and reloading a partial moment preserves its single cue',()=>{
 let s=garden('maria');
 A.run(F,s,'welcome','maria');
 let p=s.individuals.at(-1);
 F.roster(s,p.id,false);
 F.advance(s,6);
 assert.equal(cues(s,p).length,0);
 F.roster(s,p.id,true);
 A.run(F,s,'weather','gale');
 F.advance(s,6);
 assert.equal(cues(s,p).length,0);
 A.run(F,s,'weather','sun');
 F.advance(s,6,{visible:false});
 assert.equal(cues(s,p).length,0);
 for(let i=0;i<30&&!p.firstLife.seconds;i++)F.step(s);
 assert.equal(p.firstLife.phase,'pending');
 assert.ok(p.firstLife.seconds>0);
 assert.deepEqual(cues(s,p).map(e=>e.type),['first-life-start']);

 F.pause(s,1000);
 const pending=F.clone(p.firstLife),tick=s.worldTick;
 s=F.migrate(s);p=s.individuals.at(-1);
 F.advance(s,30);
 F.resume(s,121000);
 assert.equal(s.worldTick,tick);
 assert.deepEqual(p.firstLife,pending);
 finish(s,p);
 s=F.migrate(s);p=s.individuals.at(-1);
 F.advance(s,30);
 assert.deepEqual(cues(s,p).map(e=>e.type),['first-life-start','first-life-complete']);
});

test('the first daily moment yields to urgent drinking with a balanced water ledger',()=>{
 const s=garden('madi');
 A.run(F,s,'welcome','madi');
 const p=s.individuals.at(-1);
 A.run(F,s,'stats',p.id,'thirsty');
 const before=F.totalWater(s)-s.ledger.rain+s.ledger.evaporation+s.ledger.outflow+s.ledger.physiology-s.ledger.admin-(s.ledger.lake??0);
 F.advance(s,5);
 assert.equal(p.firstLife.phase,'pending');
 assert.equal(cues(s,p).length,0);
 assert.equal(p.objectTask?.reason,'water');
 assert.ok(Math.abs(F.totalWater(s)-s.ledger.rain+s.ledger.evaporation+s.ledger.outflow+s.ledger.physiology-s.ledger.admin-(s.ledger.lake??0)-before)<1e-8);
 F.valid(s);
});

test('existing residents and a failed settlement save do not create a first daily moment',()=>{
 let s=garden('dico');
 const original=s.individuals[0].id;
 const v=explore(s,'dico');
 assert.throws(()=>F.transaction(s,F.settleVisit,()=>false),/저장하지 못했어요/);
 assert.equal(s.recruitment.visitor.id,v.id);
 assert.equal(s.individuals.length,1);
 assert.equal(F.FirstLife.info(s,original),null);
 s=F.migrate(s);
 assert.equal(F.FirstLife.info(s,original),null);
 s=F.transaction(s,F.settleVisit,()=>true);
 assert.equal(F.FirstLife.info(s,v.id).phase,'pending');
 assert.equal(F.FirstLife.info(s,original),null);
});
