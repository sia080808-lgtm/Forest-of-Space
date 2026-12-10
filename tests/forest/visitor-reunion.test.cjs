const test=require('node:test');
const assert=require('node:assert/strict');
const F=require('../../app/src/main/assets/web/engine.js');
const R=F.Recruitment;

function garden(){
 const s=F.create(1);
 s.started=true;
 s.weather.remaining=240;
 return s;
}
function visitor(s,species){
 return R.arrive(s,species,F.personality,F.event);
}
function greet(s){R.open(s);R.greet(s);}
function tick(s){
 s.worldTick++;
 R.tick(s,{Space:F.Space,Social:F.Social,rng:()=>.999,event:F.event,personality:F.personality});
}
function finish(s,v){
 for(let i=0;i<180&&!v.ready;i++)F.step(s);
 assert.equal(v.ready,true);
}

test('an unattended guest waits across offline time, then makes room for another guest',()=>{
 let s=garden();
 const initial=visitor(s,'bonbon');
 F.advance(s,89);
 assert.equal(initial.unattended,89);
 F.pause(s,5000);
 s=F.migrate(F.clone(s));
 F.resume(s,24*60*60*1000);
 assert.equal(s.worldTick,89);
 assert.equal(s.recruitment.visitor.id,initial.id);
 assert.equal(s.recruitment.visitor.unattended,89);
 s.recruitment.pending.push('dico');
 F.step(s);
 assert.equal(s.recruitment.visitor.species,'dico');
 assert.deepEqual(R.remembered(s).map(v=>[v.id,v.journey.phase,v.deferredAt]),[[initial.id,'intro',90]]);
 assert.equal(s.events.filter(e=>e.type==='visitor-departed').length,1);
 F.valid(s);
});

test('an open greeting or focused guest does not leave and closing starts a fresh grace period',()=>{
 const s=garden(),v=visitor(s,'bonbon');
 F.advance(s,89);
 R.open(s);
 F.advance(s,100);
 assert.equal(v.unattended,0);
 R.close(s);
 greet(s);
 finish(s,v);
 assert.equal(v.unattended,0);
 F.advance(s,89);
 F.step(s,{guestEngaged:true});
 assert.equal(v.unattended,0);
 F.advance(s,89);
 assert.equal(s.recruitment.visitor,v);
 F.step(s);
 assert.equal(R.remembered(s)[0].journey.phase,'ready');
});

test('a safe return waits for the live slot and preserves the same ready identity through reload',()=>{
 let s=garden();
 const first=visitor(s,'bonbon');
 greet(s);
 finish(s,first);
 const placed=F.clone(s.recruitment.progress.bonbon.actions);
 const id=first.id;
 assert.throws(()=>F.transaction(s,next=>R.defer(next,F.event),()=>false),/저장하지 못했어요/);
 assert.equal(s.recruitment.visitor.id,id);
 assert.equal(R.remembered(s).length,0);
 R.defer(s,F.event);
 const dico=visitor(s,'dico');
 R.requestReturn(s,'bonbon');
 s=F.migrate(F.clone(s));
 tick(s);
 assert.equal(s.recruitment.visitor.id,dico.id);
 R.defer(s,F.event);
 Object.assign(s.weather,{kind:'sun',intensity:35,transition:0});
 tick(s);
 assert.equal(s.recruitment.visitor,null);
 Object.assign(s.weather,{kind:'fog',intensity:75});
 tick(s);
 const again=s.recruitment.visitor;
 assert.equal(again.id,id);
 assert.equal(again.ready,true);
 assert.equal(again.journey.phase,'ready');
 assert.equal(again.returnedAt,s.worldTick);
 assert.equal(s.recruitment.returnSpecies,null);
 assert.deepEqual(s.recruitment.progress.bonbon.actions,placed);
 assert.deepEqual(R.remembered(s).map(v=>v.species),['dico']);
 assert.equal(F.settleVisit(s).id,id);
 assert.throws(()=>R.requestReturn(s,'bonbon'));
 F.valid(s);
});

test('a requested frozen-lake reunion never blocks another natural visit',()=>{
 const s=garden();
 F.World.openLake(s);
 visitor(s,'maria');
 R.defer(s,F.event);
 R.requestReturn(s,'maria');
 s.worldTick=10800+F.World.ICE.freeze;
 assert.equal(F.World.frozen(s),true);
 const dico=s.recruitment.progress.dico;
 dico.valid=179;
 dico.failures=3;
 tick(s);
 assert.equal(s.recruitment.visitor.species,'dico');
 assert.equal(s.recruitment.returnSpecies,'maria');
 R.defer(s,F.event);
 s.worldTick=14400;
 tick(s);
 assert.equal(s.recruitment.visitor.species,'maria');
 assert.equal(s.recruitment.returnSpecies,null);
 F.valid(s);
});

test('a deferred Corona keeps its unspent source through reload and moves it only once',()=>{
 let s=garden();
 const v=visitor(s,'jureong'),l=F.Litter,p={x:.53,y:.95};
 l.land(s,l.sectorOf(p),p);
 greet(s);
 for(let i=0;i<90&&!v.pet.carriedLeaf;i++)F.step(s);
 assert.ok(v.pet.carriedLeaf);
 const source=v.journey.source;
 const sourceLeaf=()=>l.leaves(s).find(q=>'leaf:'+q.id===source);
 assert.ok(sourceLeaf());
 const journey=v.journey.index;
 R.defer(s,F.event);
 assert.ok(sourceLeaf());
 assert.equal(F.Recruitment.visible(s),null);
 s=F.migrate(F.clone(s));
 R.requestReturn(s,'jureong');
 tick(s);
 const resumed=s.recruitment.visitor;
 assert.equal(resumed.id,v.id);
 assert.equal(resumed.journey.index,journey);
 assert.equal(resumed.journey.source,source);
 finish(s,resumed);
 assert.equal(sourceLeaf(),undefined);
 assert.equal(s.events.filter(e=>e.type==='visitor-ready').length,1);
 R.defer(s,F.event);
 R.requestReturn(s,'jureong');
 tick(s);
 F.advance(s,2);
 assert.equal(s.events.filter(e=>e.type==='visitor-ready').length,1);
 assert.equal(F.settleVisit(s).id,v.id);
 F.valid(s);
});

test('Elephan requires a distinct sunny and shady pair and remembers the shade actually visited',()=>{
 const s=garden();
 const habitat=()=>R.elephanHabitat(s,F.Space,F.Social);
 F.layout(s,{shade:{x:.1,y:.91}});
 assert.equal(habitat(),null);
 F.layout(s,{shade:{x:.78,y:.73}});
 const pair=habitat();
 assert.ok(pair);
 assert.notEqual(pair.sun.id,pair.shade.id);
 const v=visitor(s,'neolbi');
 greet(s);
 finish(s,v);
 assert.equal(v.journey.visitedShade,pair.shade.id);
 const p=F.settleVisit(s);
 assert.equal(p.welcomeShade,pair.shade.id);
 assert.equal(F.migrate(F.clone(s)).individuals.find(q=>q.id===p.id).welcomeShade,pair.shade.id);
});
