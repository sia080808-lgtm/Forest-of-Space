const test=require('node:test');
const assert=require('node:assert/strict');
const F=require('../../app/src/main/assets/web/engine');
const Admin=require('../../app/src/main/assets/web/admin');
const H=F.Hangouts,D=F.Environment.DAY_SECONDS;
const rows=[
 ['ridley','rock','look'],['bonbon','moss','moss'],['neolbi','shade','rest'],
 ['bosong','spring','sniff'],['jureong','litter','look'],['duri','stone-shelf','rest'],
 ['superbum','spring','collect'],['maria','shore-a','rest'],['dico','crevice','inspect-frond'],
 ['madi','shelter-0','peek']
];
function garden(species){
 const s=F.create(1,5),p=s.individuals[0];
 s.started=true;s.worldTick=D+185;s.recruitment.nextAttempt=100000;
 p.species=species;
 if(species==='maria'||species==='duri')F.World.openLake(s);
 if(species==='jureong')Admin.run(F,s,'leaves');
 if(species==='duri'){
  s.worldTick=7*D+185;
  assert.equal(F.Shelter.discoverSouth(s),true);
  F.relocate(s,p.id,{x:2.84,y:1.53});
 }
 reset(s,p);
 return {s,p};
}
function reset(s,p){
 Admin.run(F,s,'weather','sun');Admin.run(F,s,'stats',p.id,'full');
 F.Objects.release(s,p,'move');delete p.stroll;delete p.walkPlan;
 p.nextObjectChoice=s.worldTick+4;
}
function nextDay(s,p){
 s.worldTick+=D;
 reset(s,p);
}
function visit(s,p){
 const expectedDay=Math.floor(s.worldTick/D),frames=[];
 for(let i=0;i<80&&p.hangout?.lastDay!==expectedDay;i++){
  F.step(s);F.valid(s);
  if(p.motion?.hangout)frames.push(F.clone(p.motion));
 }
 assert.equal(p.hangout?.lastDay,expectedDay,p.species+' completed a visit');
 return frames;
}
const events=(s,p)=>s.events.filter(e=>e.individual===p.id&&e.type==='favorite-place');

test('every character can walk to its own kind of favorite place and holds the planned pose',()=>{
 for(const [species,site,pose] of rows){
  const {s,p}=garden(species);
  assert.equal(H.info(s,p),null);
  assert.equal(H.preview(s,p),true,species+' has a valid scene');
  const frames=visit(s,p);
  assert.ok(frames.some(m=>m.distance>0),species+' walks there');
  assert.equal(frames.at(-1).hangout,site);
  assert.equal(frames.at(-1).kind,pose);
  assert.ok(frames.flatMap(m=>m.path).every(q=>!F.World.inWater(s,q)));
 }
});

test('an older garden learns only after completing visits to the same place on separate days',()=>{
 let {s,p}=garden('dico');
 assert.equal(p.hangout,undefined);
 const first=visit(s,p);
 assert.equal(first.at(-1).hangout,'crevice');
 assert.equal(p.hangout.sample,'crevice');
 assert.equal(H.info(s,p)?.name,null);
 assert.equal(events(s,p).length,0);
 F.advance(s,70);
 assert.ok(!p.hangout.favorite);
 s=F.migrate(F.clone(s));p=s.individuals[0];
 nextDay(s,p);
 visit(s,p);
 assert.equal(p.hangout.favorite,'crevice');
 assert.equal(H.info(s,p).name,'바위틈');
 assert.equal(events(s,p).length,1);
 F.advance(s,75);
 assert.equal(events(s,p).length,1);
});

test('moving, storing and restoring a remembered object keeps the same favorite identity',()=>{
 const {s,p}=garden('dico');
 p.hangout={favorite:'crevice'};
 visit(s,p);
 F.storeObject(s,'crevice');
 assert.equal(H.info(s,p).point,null);
 const moved=F.unstoreObject(s,'crevice',{x:.85,y:.60});
 assert.deepEqual(H.info(s,p).point,moved);
 nextDay(s,p);
 visit(s,p);
 assert.equal(p.hangout.favorite,'crevice');
 assert.ok(F.Space.distance(p,moved)<.14);
});

test('thirst interrupts travel, and time away or unsafe lake weather cannot teach a favorite',()=>{
 const {s,p}=garden('maria');
 F.step(s);
 assert.ok(p.hangout.visit);
 Admin.run(F,s,'stats',p.id,'thirsty');
 F.advance(s,5);
 assert.equal(p.hangout.visit,undefined);
 assert.equal(p.hangout.sample,undefined);
 assert.equal(p.objectTask?.reason,'water');
 nextDay(s,p);
 F.pause(s,1000);
 F.advance(s,25);
 assert.ok(!p.hangout.sample);
 F.resume(s,2000);
 Admin.run(F,s,'weather','rain');
 F.advance(s,25);
 assert.ok(!p.hangout.visit);
 assert.ok(!p.hangout.sample);
});

test('a paused or edited trip is re-evaluated without losing a learned place',()=>{
 let {s,p}=garden('dico');
 p.hangout={favorite:'crevice'};
 F.step(s);
 assert.ok(p.hangout.visit);
 F.pause(s,1000);
 s=F.migrate(F.clone(s));p=s.individuals[0];
 F.resume(s,2000);
 assert.equal(p.hangout.favorite,'crevice');
 assert.ok(p.hangout.visit);
 F.storeObject(s,'crevice');
 F.step(s);
 assert.equal(p.hangout.visit,undefined);
 assert.equal(p.hangout.favorite,'crevice');
 assert.equal(p.motion.hangout,undefined);
});

test('a blocked favorite uses another open object without replacing the learned ID',()=>{
 const {s,p}=garden('dico');
 F.layout(s,{'crevice-2':{x:.85,y:.58}});
 p.hangout={favorite:'crevice'};
 F.storeObject(s,'crevice');
 const frames=visit(s,p);
 assert.equal(frames.at(-1).hangout,'crevice-2');
 assert.equal(p.hangout.favorite,'crevice');
 assert.equal(H.info(s,p).available,false);
 assert.equal(events(s,p).length,0);
});
