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
