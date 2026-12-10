const test=require('node:test');
const assert=require('node:assert/strict');
const F=require('../../app/src/main/assets/web/engine.js');
const R=F.Recruitment;

function visitor(species){
 const s=F.create(1);
 s.started=true;
 if(species==='maria')F.World.openLake(s);
 const v=R.arrive(s,species,F.personality,F.event);
 R.open(s);R.greet(s);
 return {s,v};
}
function finish(s){
 for(let i=0;i<160&&!s.recruitment.visitor.ready;i++)F.step(s);
 assert.equal(s.recruitment.visitor.ready,true,R.status(s.recruitment.visitor));
}

test('a moved moss socket is found without losing the guest or pausing the garden',()=>{
 const {s,v}=visitor('bonbon');
 F.advance(s,2);
 const moss=s.patches.find(p=>p.id==='moss');
 const first=v.journey.goal;
 F.layout(s,{moss:{x:moss.x+.044,y:moss.y}});
 F.step(s);
 assert.equal(v.journey.layout,s.layoutRevision);
 assert.notDeepEqual(v.journey.goal,first);
 finish(s);
 assert.equal(F.settleVisit(s).id,v.id);
});

test('Maria keeps her shore position and journey through save, pause and reload',()=>{
 const {s,v}=visitor('maria');
 assert.equal(F.World.regionAt(s,v.pet),'lakeshore');
 const intro={x:v.pet.x,y:v.pet.y};
 F.advance(s,5);
 const position={x:v.pet.x,y:v.pet.y};
 assert.notDeepEqual(position,intro);
 F.pause(s,1000);
 const restored=F.migrate(F.clone(s));
 F.resume(restored,5000);
 const resumed=restored.recruitment.visitor;
 assert.equal(resumed.journey.phase,'explore');
 assert.equal(resumed.journey.index,v.journey.index);
 assert.deepEqual({x:resumed.pet.x,y:resumed.pet.y},position);
 finish(restored);
 assert.equal(F.World.regionAt(restored,resumed.pet),'lakeshore');
 assert.equal(F.settleVisit(restored).active,true);
});

test('Corona carries a real leaf to another sector across a save, and settles once',()=>{
 let {s,v}=visitor('jureong');
 const l=F.Litter;
 l.land(s,l.sectorOf({x:.53,y:.95}),{x:.53,y:.95});
 for(let i=0;i<100&&!v.pet.carriedLeaf;i++)F.step(s);
 assert.ok(v.pet.carriedLeaf);
 const leaf=l.leaves(s).find(q=>'leaf:'+q.id===v.journey.source);
 assert.ok(leaf);
 s=F.migrate(F.clone(s));
 finish(s);
 assert.equal(l.leaves(s).some(q=>q.id===leaf.id),false);
 assert.notEqual(l.sectorOf(s.recruitment.visitor.pet),leaf.sector);
 const ready=s.events.filter(e=>e.type==='visitor-ready').length;
 F.advance(s,12);
 assert.equal(s.events.filter(e=>e.type==='visitor-ready').length,ready);
 assert.equal(F.settleVisit(s).active,true);
 assert.throws(()=>F.settleVisit(s));
});

test('an old visitor partly finished in the greeting room keeps completed tasks and needs no second greeting',()=>{
 const {s,v}=visitor('superbum');
 delete v.journey;
 Object.assign(v,{seconds:65,open:true,water:20,leaves:3,phase:'sky',x:.55,y:.62});
 s.recruitment.progress.superbum.actions.spring=true;
 s.version='1.2.59';
 const restored=F.migrate(F.clone(s)),guest=restored.recruitment.visitor;
 assert.equal(guest.open,false);
 assert.equal(guest.journey.phase,'explore');
 assert.equal(guest.journey.index,1);
 finish(restored);
 assert.ok(restored.recruitment.progress.superbum.actions.sky);
 F.valid(restored);
});

test('an invited Ellisii leaves the greeting spot even if the moss dries after her arrival',()=>{
 const s=F.create(0,5);
 s.started=true;
 s.worldTick=900;
 s.firstDay={starter:{species:'dico',complete:true}};
 Object.assign(s.weather,{kind:'fog',intensity:75,wind:10,remaining:240,transition:0});
 const moss=F.Objects.patch(s,'moss');
 moss.S=moss.cap;
 R.startWaiting(s,'bonbon');
 for(let i=0;i<R.WAIT_SECONDS;i++)R.tick(s,{Space:F.Space,Social:F.Social,event:F.event,personality:F.personality});
 const v=s.recruitment.visitor,position={x:v.pet.x,y:v.pet.y};
 F.advance(s,5);
 assert.equal(v.journey.phase,'intro');
 assert.deepEqual({x:v.pet.x,y:v.pet.y},position);
 moss.S=0;
 R.open(s);R.greet(s);
 let moved=false;
 for(let i=0;i<65&&!v.ready;i++){
  moss.S=0;
  F.step(s,{guestEngaged:true});
  moved ||= v.pet.motion?.distance>0;
 }
 assert.ok(moved);
 assert.ok(v.ready,R.status(v));
});
