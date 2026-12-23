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
function offerLeisure(s,p){
 p.nextObjectChoice=s.worldTick;
 F.Objects.choose(s,p,()=>.99,H.offer);
 assert.ok(p.hangout?.visit,p.species+' has a reachable leisure visit');
}
function normalRest(s,p,q){
 Object.assign(p,q);
 p.stroll={...q,since:s.worldTick-5,arrivedAt:s.worldTick-1,deadline:s.worldTick+30,linger:30};
 p.nextObjectChoice=s.worldTick+6;
}
const events=(s,p)=>s.events.filter(e=>e.individual===p.id&&e.type==='favorite-place');

test('every character can walk to its own kind of favorite place and holds the planned pose',()=>{
 for(const [species,site,pose] of rows){
  const {s,p}=garden(species);
  assert.equal(H.info(s,p),null);
  assert.equal(H.preview(s,p),true,species+' has a valid scene');
  const frames=visit(s,p);
  assert.ok(frames.some(m=>m.distance>0),species+' walks there');
  assert.ok(frames.filter(m=>m.distance>0).length<=8);
  assert.equal(frames.at(-1).hangout,site);
  assert.equal(frames.at(-1).kind,pose);
  assert.ok(frames.flatMap(m=>m.path).every(q=>!F.World.inWater(s,q)));
 }
});

test('an older garden learns only after completing visits to the same place on separate days',()=>{
 let {s,p}=garden('dico');
 assert.equal(p.hangout,undefined);
 normalRest(s,p,{x:.425,y:.52});
 const first=visit(s,p);
 assert.equal(first.length,0);
 assert.ok(p.stroll?.arrivedAt);
 assert.equal(p.hangout.sample,'crevice');
 assert.equal(H.info(s,p),null);
 assert.equal(events(s,p).length,0);
 F.advance(s,70);
 assert.ok(!p.hangout.favorite);
 s=F.migrate(F.clone(s));p=s.individuals[0];
 nextDay(s,p);
 normalRest(s,p,{x:.425,y:.52});
 assert.equal(visit(s,p).length,0);
 assert.equal(p.hangout.favorite,'crevice');
 assert.equal(H.info(s,p).name,'바위틈');
 assert.equal(events(s,p).length,1);
 F.advance(s,75);
 assert.equal(events(s,p).length,1);
});

test('moving, storing and restoring a remembered object keeps the same favorite identity',()=>{
 const {s,p}=garden('dico');
 p.hangout={favorite:'crevice'};
 Object.assign(p,{x:.47,y:.65});
 offerLeisure(s,p);visit(s,p);
 F.storeObject(s,'crevice');
 assert.equal(H.info(s,p).point,null);
 const moved=F.unstoreObject(s,'crevice',{x:.85,y:.60});
 assert.deepEqual(H.info(s,p).point,moved);
 nextDay(s,p);
 Object.assign(p,{x:.85,y:.80});
 offerLeisure(s,p);visit(s,p);
 assert.equal(p.hangout.favorite,'crevice');
 assert.ok(F.Space.distance(p,moved)<.14);
});

test('thirst interrupts travel, and time away or unsafe lake weather cannot teach a favorite',()=>{
 const {s,p}=garden('maria');
 Object.assign(p,{x:1.28,y:.32});
 offerLeisure(s,p);F.step(s);
 assert.ok(p.hangout.visit);
 Admin.run(F,s,'stats',p.id,'thirsty');
 F.advance(s,5);
 assert.equal(p.hangout.visit,undefined);
 assert.equal(p.hangout.sample,undefined);
 assert.ok(p.objectTask?.reason==='water'||p.stroll?.lake==='drink');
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
 Object.assign(p,{x:.47,y:.65});
 offerLeisure(s,p);F.step(s);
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
 Object.assign(p,{x:.85,y:.77});
 offerLeisure(s,p);
 const frames=visit(s,p);
 assert.equal(frames.at(-1).hangout,'crevice-2');
 assert.equal(p.hangout.favorite,'crevice');
 assert.equal(H.info(s,p).available,false);
 assert.equal(events(s,p).length,0);
});


test('a favorite never cancels a stroll already under way or a new ordinary choice',()=>{
 const {s,p}=garden('dico');
 p.hangout={favorite:'crevice'};
 const q={x:.98,y:.76};
 p.stroll={...q,since:s.worldTick-5,deadline:s.worldTick+90,linger:25};
 p.nextObjectChoice=s.worldTick+20;
 for(let i=0;i<5;i++){
  F.step(s);
  assert.deepEqual({x:p.stroll?.x,y:p.stroll?.y},q);
  assert.equal(p.motion.hangout,undefined);
 }
 reset(s,p);
 p.nextObjectChoice=s.worldTick;
 const values=[.40,.80,.75,.70,.60,.80,.55];
 let calls=0;
 F.Objects.choose(s,p,()=>values.shift()??.8,()=>{calls++;return true;});
 assert.ok(p.stroll,'ordinary planner selected a walk');
 assert.equal(calls,0,'the optional local visit had no chance before that choice');
});

test('a landmark that needs a long detour is skipped even when it looks close',()=>{
 const {s,p}=garden('ridley');
 Object.assign(p,{x:.92,y:.04});
 p.hangout={favorite:'rock'};
 const speed=F.Space.gait({...p},s).speed;
 const points=[{x:.61,y:.385},{x:.85,y:.385},{x:.73,y:.415}];
 const feet=points.filter(q=>F.Space.walkable(s,q,p.id));
 const closest=Math.min(...feet.map(q=>F.Space.distance(p,q)));
 const routeLength=q=>F.Space.route(s,p,q,p.id,true)?.reduce((sum,z,i,route)=>sum+F.Space.distance(i?route[i-1]:p,z),0)??Infinity;
 assert.ok(closest/speed<8);
 assert.ok(Math.min(...feet.map(routeLength))/speed>8);
 assert.equal(H.offer(s,p),false);
 assert.equal(p.hangout.visit,undefined);
 assert.ok(p.hangout.nextAt>s.worldTick);
 const retry=p.hangout.nextAt;
 F.step(s);
 assert.equal(p.hangout.nextAt,retry);
 assert.equal(p.motion.hangout,undefined);
});

test('the final moment at a matching first-life site can be learned without creating a second trip',()=>{
 const {s,p}=garden('dico');
 p.firstLife={phase:'complete',at:s.worldTick-10,finishedAt:s.worldTick,seconds:0,site:'crevice'};
 Object.assign(p,{x:.425,y:.515,motion:{kind:'inspect-frond',distance:0,firstLife:'frond-inspection'}});
 H.learn(s,p);
 assert.equal(p.hangout?.sample,'crevice');
 assert.equal(H.info(s,p),null);
 assert.equal(p.hangout?.visit,undefined);
 assert.equal(H.offer(s,p),false);
});


test('Maria can learn a far shore by finishing normal long walks on different days',()=>{
 const {s,p}=garden('maria');
 const east={x:3.0387,y:.4955};
 for(let i=0;i<2;i++){
  if(i)nextDay(s,p);
  normalRest(s,p,east);
  Object.assign(p.stroll,{far:true,view:true,since:s.worldTick-35});
  const frames=visit(s,p);
  assert.equal(frames.length,0);
  assert.equal(p.stroll?.far,true);
  assert.ok(F.Space.distance(p,east)<.001);
 }
 assert.equal(p.hangout.favorite,'shore-e');
 assert.equal(H.info(s,p).name,'호수 동쪽 물가');
 F.valid(F.migrate(F.clone(s)));
});

test('a long walk saved with the old visit limit yields after the new approach deadline',()=>{
 const {s,p}=garden('maria');
 p.hangout={favorite:'shore-a',visit:{
  site:'shore-a',point:{x:1.4747,y:.3846},start:s.worldTick-7,lastTick:s.worldTick,
  layout:s.layoutRevision,seconds:0
 }};
 const restored=F.migrate(F.clone(s)),friend=restored.individuals[0];
 F.step(restored);
 assert.equal(friend.hangout.favorite,'shore-a');
 assert.equal(friend.hangout.visit,undefined);
 assert.equal(friend.hangout.lastDay,undefined);
 assert.equal(friend.motion.hangout,undefined);
 F.valid(restored);
});

test('Ridley can reopen a meadow save during a visit to the fortress steps and learn the same landmark',()=>{
 let {s,p}=garden('ridley');
 s.worldTick=7*D+185;
 for(const id of ['lakeshore','south','creek','meadow'])Admin.run(F,s,'area',id,true);
 p=s.individuals[0];
 const steps=F.Ruins.active(s,F.Ruins.STEPS);
 const setNearSteps=()=>{
  reset(s,p);
  Object.assign(p,{x:steps.x-.12,y:steps.y+.13});
  assert.ok(F.Space.walkable(s,p,p.id));
  s.climate.L=100;
 };
 setNearSteps();
 s.sunlight.balance=173;
 p.xp=20;
 offerLeisure(s,p);
 assert.equal(p.hangout.visit.site,steps.id);
 assert.ok(p.hangout.visit.point.y>F.World.walk(s).y1);

 const reload=()=>{
  const {worldTick}=s, balance=s.sunlight.balance, xp=p.xp;
  s=F.migrate(JSON.parse(JSON.stringify(s)));
  p=s.individuals[0];
  assert.equal(s.worldTick,worldTick);
  assert.equal(s.sunlight.balance,balance);
  assert.equal(p.xp,xp);
  assert.ok(F.World.areaOpen(s,'meadow'));
 };
 reload();
 assert.equal(p.hangout.visit.site,steps.id);
 assert.equal(visit(s,p).at(-1).hangout,steps.id);
 assert.equal(p.hangout.sample,steps.id);
 reload();

 s.worldTick+=D;
 setNearSteps();
 offerLeisure(s,p);
 visit(s,p);
 reload();
 assert.equal(p.hangout.favorite,steps.id);
 assert.equal(H.info(s,p).name,'고성 계단');
 assert.equal(H.info(s,p).available,true);
 assert.equal(events(s,p).length,1);
});

test('산책 초대는 실제 단골 방문 중에만 보이고 돌봄, 도착 후 출발, 배치 변경에 즉시 사라진다',()=>{
 const {s,p}=garden('ridley');
 offerLeisure(s,p);F.step(s);
 assert.equal(H.invitation(s,p),null);
 const v=p.hangout.visit;
 p.hangout.favorite=v.site;
 const snapshot=JSON.stringify(s);
 assert.equal(H.invitation(s,p),v);
 assert.equal(JSON.stringify(s),snapshot);
 const copy=F.migrate(JSON.parse(snapshot));
 F.step(copy);
 assert.equal(H.invitation(copy,copy.individuals[0])?.start,v.start);
 s.layoutRevision++;assert.equal(H.invitation(s,p),null);s.layoutRevision--;
 const energy=p.energy;p.energy=0;assert.equal(H.invitation(s,p),null);p.energy=energy;
 let arrived=false;
 for(let n=0;n<14&&p.hangout.visit;n++){
  F.step(s);
  if(p.hangout.visit?.seconds>0){assert.ok(H.invitation(s,p));arrived=true;}
 }
 assert.ok(arrived);assert.equal(H.invitation(s,p),null);
});
