const {test}=require('node:test');
const assert=require('node:assert/strict');
const F=require('../../app/src/main/assets/web/engine');
const Skills=require('../../app/src/main/assets/web/skills');

function rockGarden(){
 const s=F.create(0,66),host=s.individuals[0];
 const guest={...F.clone(host),id:'ellisii-66',species:'bonbon',name:'엘리시'};
 s.started=true;s.worldTick=200;s.environment.tutorialDone=true;s.recruitment.nextAttempt=1e9;
 Object.assign(s.weather,{kind:'sun',remaining:200,wind:8});
 F.Objects.patch(s,'rock').S=.1;
 s.individuals.push(guest);
 for(const p of s.individuals)Object.assign(p,{B:57,nutrition:70,energy:83,mood:83,nextObjectChoice:260,socialUntil:260});
 Object.assign(host,{x:.74,y:.28,objectArrived:true,action:'rest',target:'rock',
  objectTask:{object:'rock',kind:'rest',reason:'free',free:true,arrived:true,x:.74,y:.28,
   serial:s.objects.nextSession++,since:198,deadline:260,remaining:22}});
 Object.assign(guest,{x:.90,y:.32,action:'wander',stroll:{x:1.12,y:.34,since:200,deadline:240,linger:12,amble:true}});
 F.valid(s);
 return s;
}
function step(s,options){
 const next=F.copyForTick(s);
 F.step(next,options);
 return next;
}
test('a passing friend sits beside a resting rock friend for three ticks and resumes its own route',()=>{
 let s=rockGarden();
 const [host,guest]=s.individuals;
 const initial=F.Objects.affinity(s,host,guest);
 for(let i=1;i<=3;i++){
  s=step(s);
  const [seated,visitor]=s.individuals;
  assert.equal(visitor.motion.quietSeat,true);
  assert.equal(visitor.motion.quietLook.id,seated.id);
  assert.equal(seated.motion.quietLook.id,visitor.id);
  assert.deepEqual([visitor.x,visitor.y],[.90,.32]);
  assert.equal(visitor.stroll.deadline,240+i);
  assert.equal(visitor.stroll.arrivedAt,undefined);
 }
 s=step(s);
 const [seated,visitor]=s.individuals;
 assert.equal(visitor.motion.kind,'walk');
 assert.equal(visitor.stroll.x,1.12);
 assert.equal(visitor.motion.quietSeat,undefined);
 assert.equal(F.Objects.affinity(s,seated,visitor),initial);
});
test('taking care of a need or leaving the rock ends a quiet sit on the next tick',()=>{
 for(const change of [s=>{s.individuals[1].B=25;},s=>{delete s.individuals[0].objectTask;}]){
  const s=step(rockGarden());
  assert.equal(s.individuals[1].motion.quietSeat,true);
  change(s);
  const next=step(s);
  assert.equal(next.individuals[1].motion.quietSeat,undefined);
  assert.equal(next.individuals[1].motion.quietLook,undefined);
 }
});

function meadowGarden(){
 const s=rockGarden(),[host,guest]=s.individuals;
 s.worldTick=7199;
 F.World.openLake(s);
 F.step(s,{visible:false});F.Shelter.discoverSouth(s);
 delete s.world.southWalk;
 s.worldTick=7400;
 Object.assign(s.weather,{kind:'sun',remaining:180,wind:8,intensity:0,transition:0});
 for(const p of [host,guest]){
  F.Objects.release(s,p);
  delete p.walkPlan;
  Object.assign(p,{B:59,energy:70,nutrition:65,action:'wander',nextObjectChoice:7450,socialUntil:7450,
   shelter:{phase:'outside',since:0}});
 }
 Object.assign(host,{x:1.58,y:1.79,stroll:{x:1.58,y:1.79,south:true,arrivedAt:7395,since:7380,deadline:7460,linger:17}});
 Object.assign(guest,{x:1.74,y:1.80,stroll:{x:2.10,y:1.91,south:true,since:7390,deadline:7460,linger:12}});
 return s;
}
test('a nearby leisure walker sits in the meadow for three ticks without losing its route',()=>{
 let s=meadowGarden();
 const route={...s.individuals[1].stroll};
 const Today=require('../../app/src/main/assets/web/today');
 for(let i=1;i<=3;i++){
  s=step(s);
  const [host,guest]=s.individuals;
  assert.equal(guest.motion.quietSeat,true);
  assert.equal(host.motion.quietLook?.kind,'meadow');
  assert.equal(guest.motion.quietLook?.id,host.id);
  assert.deepEqual([guest.x,guest.y],[1.74,1.80]);
  assert.deepEqual(guest.stroll,{...route,deadline:route.deadline+i});
  assert.match(Today.collect(s).now?.text,/빈터에 잠깐 함께 앉았어요/);
  assert.equal(F.Objects.affinity(s,host,guest),0);
 }
 s=step(s);
 assert.ok(s.individuals[1].motion.distance>0);
 assert.equal(s.individuals[1].stroll.x,route.x);
 assert.equal(s.individuals[1].motion.quietSeat,undefined);
});
test('first-time walkers keep walking and new care needs cut a meadow pause short',()=>{
 const s=meadowGarden(),guest=s.individuals[1];
 guest.stroll.firstSouth=true;
 guest.stroll.layout=s.layoutRevision;
 assert.notEqual(step(s).individuals[1].motion.quietSeat,true);
 delete guest.stroll.firstSouth;
 const resting=step(s);
 assert.equal(resting.individuals[1].motion.quietSeat,true);
 resting.individuals[1].B=15;
 const thirsty=step(resting).individuals[1];
 assert.equal(thirsty.motion.quietSeat,undefined);
 assert.equal(thirsty.action,'drink');
});
test('friends do not take a meadow seat in a puddle left by a friend',()=>{
 const s=meadowGarden(),p=s.individuals[1];
 const skills=Skills.init(s);
 skills.puddles.push({id:'pd:1',x:p.x,y:p.y,W:2,from:'moss',born:s.worldTick,by:p.id});
 skills.nextId=2;
 const next=step(s);
 assert.notEqual(next.individuals[1].motion.quietSeat,true);
 assert.ok(next.individuals[1].motion.distance>0);
});
function rainGarden(){
 let s=F.create(0,5);
 const host=s.individuals[0],guest={...F.clone(host),id:'ellisii-5',species:'bonbon',name:'엘리시',personality:F.personality('ellisii-5')};
 s.individuals.push(guest);s.started=true;s.worldTick=250;s.environment.tutorialDone=true;s.recruitment.nextAttempt=1e9;
 for(const [i,p] of s.individuals.entries()){
  const [x,y]=[[.44,.52],[.54,.53]][i];
  Object.assign(p,{x,y,B:52,energy:82,mood:82,nutrition:62,nextObjectChoice:0,socialUntil:0});
 }
 Object.assign(s.weather,{kind:'rain',remaining:200,wind:12,intensity:60,transition:0,rainEpoch:1});
 for(let i=0;i<120;i++)s=step(s);
 assert.ok(s.individuals.every(p=>F.Shelter.inside(s,p)));
 Object.assign(s.weather,{kind:'cloud',remaining:160,wind:8,intensity:0,transition:10,lastRainEnd:s.worldTick,lastRainEpoch:1});
 Object.assign(s.environment,{precipFrom:{rain:.6},windFrom:12,windTarget:8});
 return s;
}
test('friends finishing real exits from the same shelter return a look without stopping in the doorway',()=>{
 let s=rainGarden();
 const exited=new Set(),seen=[];
 for(let i=0;i<23;i++){
  const prior=s;
  s=step(s);
  for(const [index,p] of s.individuals.entries())if(prior.individuals[index].shelter.phase==='exiting'&&p.shelter.phase==='outside')exited.add(p.id);
  if(s.individuals.some(p=>p.motion.quietLook?.kind==='shelter')){
   const [a,b]=s.individuals;
   assert.equal(exited.size,2);
   assert.equal(a.motion.quietLook.id,b.id);
   assert.equal(b.motion.quietLook.id,a.id);
   assert.ok(s.individuals.every(p=>p.shelter.phase==='outside'&&!p.motion.quietSeat));
   seen.push(s.worldTick);
  }
 }
 assert.ok(seen.length>=1&&seen.length<=2);
});
test('a shelf occupant acknowledges the later arrival only after the other seat is reached',()=>{
 let s=F.create(0,18);
 const first=s.individuals[0],second={...F.clone(first),id:'shelf-friend',species:'bonbon',name:'엘리시'};
 s.individuals.push(second);s.started=true;s.worldTick=7199;s.environment.tutorialDone=true;s.recruitment.nextAttempt=1e9;
 Object.assign(s.weather,{kind:'sun',remaining:240,wind:8});
 F.World.openLake(s);F.step(s);F.Shelter.discoverSouth(s);s.worldTick=7380;
 const shelf=F.World.stoneShelf(s),seats=[F.World.shelfSeat(shelf,1),F.World.shelfSeat(shelf,2)];
 for(const [i,p] of s.individuals.entries()){
  const seat=seats[i];
  delete p.objectTask;delete p.walkPlan;
  Object.assign(p,{x:seat.x+(i?.12:0),y:seat.y+(i?.19:0),B:58,nutrition:65,energy:66,mood:85,
   action:'wander',nextObjectChoice:7420,socialUntil:7420,shelter:{phase:'outside',since:7380},
   stroll:{...seat,shelf:i+1,far:true,since:7372,deadline:7462,linger:28,...(i?{}:{arrivedAt:7377})}});
 }
 F.valid(s);
 const initial=F.Objects.affinity(s,first,second);
 const cueTicks=[];
 for(let i=0;i<9;i++){
  s=step(s);
  const [host,guest]=s.individuals;
  if(host.motion.quietLook?.kind==='shelf'){
   assert.ok(F.Objects.shelfPose(s,host)&&F.Objects.shelfPose(s,guest));
   assert.equal(guest.motion.quietLook.id,host.id);
   assert.equal(host.motion.quietLook.tick,guest.stroll.arrivedAt);
   cueTicks.push(s.worldTick);
  }else if(guest.stroll.arrivedAt==null){
   assert.equal(guest.motion.quietLook,undefined);
  }
 }
 assert.equal(cueTicks.length,2);
 assert.equal(F.Objects.affinity(s,...s.individuals),initial);
});
