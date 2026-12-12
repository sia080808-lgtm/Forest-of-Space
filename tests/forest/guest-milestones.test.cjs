const {test}=require('node:test');
const assert=require('node:assert/strict');
const F=require('../../app/src/main/assets/web/engine.js');
const R=F.Recruitment;

function guided({complete=true, species='bonbon'}={}){
 const s=F.firstGarden(0,{starterVisit:true});
 s.started=true;
 s.firstDay.starter={species,complete};
 return s;
}
function rest(s){
 const p=s.individuals[0],f=s.shelters.facilities[0];
 Object.assign(p,{B:55,nutrition:60,energy:25,mood:60,...F.Shelter.entry(f)});
 for(let i=0;i<60&&!F.Shelter.inside(s,p);i++)F.step(s);
 assert.ok(F.Shelter.inside(s,p));
 assert.equal(p.objectTask?.object,'shelter');
}
const conditions=(s,id)=>R.conditions(s,id,F.Space,F.Social);
const advanceWaiting=(s,seconds)=>{
 for(let i=0;i<seconds;i++)R.tick(s,{Space:F.Space,Social:F.Social,event:F.event,personality:F.personality});
};

test('Madi unlocks after a credited shelter rest following first settlement, and waits 60 eligible seconds',()=>{
 const before=guided({complete:false});
 rest(before);
 assert.equal(before.firstDay.starter.shelterRested,undefined);
 const s=guided();
 assert.equal(conditions(s,'madi').cause,'shelterRestUnseen');
 assert.throws(()=>R.startWaiting(s,'madi'),/쉼터에서 쉬면/);
 rest(s);
 assert.equal(s.firstDay.starter.shelterRested,true);
 assert.equal(s.events.filter(e=>e.type==='visit-milestone').length,1);
 F.advance(s,4);
 assert.equal(s.events.filter(e=>e.type==='visit-milestone').length,1);
 const loaded=F.migrate(s);
 assert.equal(conditions(loaded,'madi').ok,true);
 R.startWaiting(loaded,'madi');
 advanceWaiting(loaded,59);
 assert.equal(loaded.recruitment.visitor,null);
 advanceWaiting(loaded,1);
 assert.equal(loaded.recruitment.visitor.species,'madi');
});

test('Dico unlocks only on inspection of visibly torn leaves, and the discovery survives healing and a reload',()=>{
 const s=guided(),p=s.individuals[0];
 s.sunlight.balance=12;
 F.layout(s,{crevice:{x:.37,y:.48}},{purchase:true});
 assert.equal(conditions(s,'dico').cause,'leafDamageUnseen');
 assert.throws(()=>R.startWaiting(s,'dico'),/잎이 찢어진/);
 p.damage=F.Leaf.DAMAGE_ON-.1;
 assert.equal(R.observeLeaf(s,p.id,F.event),false);
 p.damage=F.Leaf.DAMAGE_ON;
 assert.equal(conditions(s,'dico').ok,false);
 assert.throws(()=>F.transaction(s,x=>R.observeLeaf(x,p.id,F.event),()=>false),/저장하지 못했어요/);
 assert.equal(s.firstDay.starter.leafDamageSeen,undefined);
 assert.equal(R.observeLeaf(s,p.id,F.event),true);
 assert.equal(R.observeLeaf(s,p.id,F.event),false);
 p.damage=0;
 const loaded=F.migrate(s);
 assert.equal(conditions(loaded,'dico').ok,true);
 R.startWaiting(loaded,'dico');
 advanceWaiting(loaded,60);
 assert.equal(loaded.recruitment.visitor.species,'dico');
});

test('Dico can still be the first guest, and old queued or remembered visits remain readable',()=>{
 const early=guided({complete:false});
 early.individuals[0].damage=F.Leaf.DAMAGE_ON;
 assert.equal(R.observeLeaf(early,early.individuals[0].id,F.event),true);
 assert.equal(F.migrate(early).firstDay.starter.leafDamageSeen,true);
 assert.throws(()=>R.startWaiting(early,'dico'),/골라주세요/);
 const starter=guided({complete:false,species:null});
 R.startWaiting(starter,'dico');
 F.layout(starter,{crevice:{x:.37,y:.48}},{purchase:true});
 advanceWaiting(starter,20);
 assert.equal(starter.recruitment.visitor.species,'dico');
 const legacy=F.create(0);
 R.startWaiting(legacy,'madi');
 assert.equal(F.migrate(legacy).recruitment.waiting.species,'madi');
 const oldGuided=guided();
 oldGuided.recruitment.waiting={species:'madi',seconds:12};
 assert.equal(F.migrate(oldGuided).recruitment.waiting.species,'madi');
 advanceWaiting(oldGuided,1);
 assert.equal(oldGuided.recruitment.waiting.seconds,0);
 const visitor=R.arrive(oldGuided,'madi',F.personality,F.event);
 R.defer(oldGuided,F.event);
 R.requestReturn(oldGuided,'madi');
 advanceWaiting(oldGuided,1);
 assert.equal(oldGuided.recruitment.visitor,visitor);
});

test('Ellisii needs fog for a later first visit and for both intro and mid-walk reunions',()=>{
 const s=F.create(0,5),moss=s.patches.find(p=>p.id==='moss');
 s.started=true;
 s.firstDay={starter:{species:'bonbon',complete:false}};
 Object.assign(s.weather,{kind:'sun',wind:20,transition:0});
 moss.S=moss.cap;
 assert.ok(conditions(s,'bonbon').ok);
 s.firstDay.starter={species:'dico',complete:true};
 R.startWaiting(s,'bonbon');
 let listing=require('../../app/src/main/assets/web/visit-guidance.js').availability(s,'bonbon',F);
 assert.match(listing.guidance,/안개가 끼면/);
 assert.ok(listing.canInvite,'the player can choose to wait before fog arrives');
 assert.deepEqual(listing.checks.find(p=>p.label==='날씨 · 안개'),{label:'날씨 · 안개',ok:false});
 advanceWaiting(s,65);
 assert.equal(R.waitingStatus(s).seconds,0);
 assert.equal(s.recruitment.visitor,null);
 Object.assign(s.weather,{kind:'fog',intensity:0});
 assert.equal(conditions(s,'bonbon').cause,'ellisiiFog');
 s.weather.intensity=75;
 moss.S=moss.cap*.3;
 assert.equal(conditions(s,'bonbon').cause,'mossDry');
 moss.S=moss.cap;
 advanceWaiting(s,R.WAIT_SECONDS-1);
 assert.equal(s.recruitment.visitor,null);
 s.weather.kind='sun';
 advanceWaiting(s,1);
 assert.equal(R.waitingStatus(s).seconds,0);
 s.weather.kind='fog';
 advanceWaiting(s,R.WAIT_SECONDS);
 assert.equal(s.recruitment.visitor.species,'bonbon');
 for(const phase of ['intro','explore']){
  assert.equal(s.recruitment.visitor.journey.phase,phase);
  R.defer(s,F.event);
  s.weather.kind='sun';
  const record=s.recruitment.records.bonbon;
  assert.match(R.returnStatus(s,record).reason,/안개가 끼면/);
  R.requestReturn(s,'bonbon');
  advanceWaiting(s,1);
  assert.equal(s.recruitment.visitor,null);
  assert.equal(s.recruitment.returnSpecies,'bonbon');
  s.weather.kind='fog';
  advanceWaiting(s,1);
  assert.equal(s.recruitment.visitor,record);
  assert.equal(s.recruitment.visitor.journey.phase,phase);
  if(phase==='intro'){R.open(s);R.greet(s);}
 }
});
