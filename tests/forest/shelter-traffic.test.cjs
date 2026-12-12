const {test}=require('node:test'),assert=require('node:assert/strict');
const F=require('../../app/src/main/assets/web/engine'),Sh=F.Shelter,Space=F.Space;
const frozen=require('./fixtures/shelter-traffic-066.json');
function stalled(){return F.migrate(frozen);}
function noCrossing(s,p,old){
 let from=old;
 for(const to of p.motion.path.slice(1)){
  const dx=to.x-from.x,dy=(to.y-from.y)*Space.ASPECT,len=dx*dx+dy*dy;
  for(const z of s.individuals.filter(z=>z.active&&z.id!==p.id)){
   const t=len?Math.max(0,Math.min(1,((z.x-from.x)*dx+(z.y-from.y)*Space.ASPECT*dy)/len)):0;
   assert.ok(Space.distance(z,{x:from.x+t*dx,y:from.y+t*dy/Space.ASPECT})>=.4*(Space.diameter(p)+Space.diameter(z))-1e-8);
  }
  from=to;
 }
}
test('066 reproduction: empty shelter recovers both friends from the serialized entrance deadlock',()=>{
 const s=stalled(),f=s.shelters.facilities[0];assert.equal(Sh.ledger(s,f).used,0);
 const initial=s.individuals.map(p=>({id:p.id,xp:p.xp,size:Sh.growth(p),energy:p.energy}));
 for(let i=0;i<45&&!s.individuals.every(p=>Sh.inside(s,p));i++){
  const before=s.individuals.map(p=>({x:p.x,y:p.y}));F.step(s);F.valid(s);
  s.individuals.forEach((p,n)=>assert.ok(Space.distance(before[n],p)<=Space.gait(p,s).speed+1e-8));
  assert.ok(Sh.ledger(s,f).used+Sh.ledger(s,f).reserved<=Sh.capacity(f));
 }
 assert.ok(s.individuals.every(p=>Sh.inside(s,p)));F.advance(s,5);
 s.individuals.forEach((p,n)=>{assert.equal(p.id,initial[n].id);assert.equal(p.xp,initial[n].xp);assert.equal(Sh.growth(p),initial[n].size);assert.ok(p.energy>initial[n].energy);assert.match(Sh.label(s,p),/안에서/);});
});
test('066 entrance route avoids the other character continuously, with no collision bypass',()=>{
 const s=stalled();for(let tick=0;tick<35;tick++){
  Sh.prepare(s,null,Space);
  for(const p of s.individuals){const from={x:p.x,y:p.y},m=Sh.move(s,p,Space);if(m){p.motion=m;noCrossing(s,p,from);}}
  s.worldTick++;
 }
 assert.ok(s.individuals.every(p=>Sh.inside(s,p)));
});
test('066 deadlock save resumes with identity, resources and original positions preserved',()=>{
 const old=stalled(),s=F.migrate(old);
 const stable=p=>[p.id,p.name,p.xp,p.B,p.Q,p.V,p.energy,p.nutrition,p.x,p.y];
 assert.deepEqual(s.individuals.map(stable),old.individuals.map(stable));
 for(let i=0;i<40&&!s.individuals.every(p=>Sh.inside(s,p));i++)F.step(s);
 assert.ok(s.individuals.every(p=>Sh.inside(s,p)));F.valid(s);
});
test('066 repeated shelter departures and arrivals do not leave a vacant shelter deadlocked',()=>{
 const s=stalled();let vacantWaiting=0;
 for(let i=0;i<1500;i++){
  F.step(s);const f=s.shelters.facilities[0];
  if(Sh.ledger(s,f).used===0&&s.individuals.every(p=>Sh.wants(s,p)))vacantWaiting++;else vacantWaiting=0;
  assert.ok(vacantWaiting<90,`empty for ${vacantWaiting}s at ${s.worldTick}`);
 }
 F.valid(s);
});
test('SH24 base shelter: adult Elephan (8) and adult Ridley (4) share 12 units; capacity is still enforced',()=>{
 const s=stalled();for(const p of s.individuals){p.energy=30;p.xp=115;p.visualStage=3;Sh.release(p,s.worldTick);}
 F.advance(s,45);assert.equal(s.individuals.filter(p=>Sh.inside(s,p)).length,2);
 const f=s.shelters.facilities[0],v=Sh.ledger(s,f);assert.equal(v.total,12);assert.equal(v.free,0);
 const extra={...F.clone(s.individuals.find(p=>p.species!=='neolbi')),id:'extra-adult',x:.55,y:.66};Sh.release(extra,s.worldTick);assert.equal(Sh.seat(s,f,extra),null,'Elephan + two adults (16 units) is refused');
});
test('066 no phantom waiting label after rest need ends',()=>{
 const s=F.create(0,67),p=s.individuals[0];Object.assign(p,{B:60,energy:80,action:'groom',target:null});
 p.shelter={phase:'waitingOutside',since:0,waitReason:'capacity'};Sh.prepare(s,null,Space);
 assert.equal(p.shelter.phase,'outside');assert.doesNotMatch(Sh.label(s,p),/기다리고/);
});
test('066 blocked entrance explains the path problem and retains the same queue request',()=>{
 const s=F.create(0,67),p=s.individuals[0];s.started=true;Object.assign(p,{B:55,energy:30,action:'rest',target:'shelter'});
 const rock=s.patches.find(z=>z.id==='rock'),old={x:rock.x,y:rock.y};Object.assign(rock,Sh.entry(s.shelters.facilities[0],Sh.seat(s,s.shelters.facilities[0],p)));
 Sh.prepare(s,null,{...Space,route:()=>null});assert.equal(p.shelter.waitReason,'path');assert.match(Sh.label(s,p),/입구가 막혀/);assert.equal(s.shelters.unlocked,false);
 const request=p.shelterRequest.id;Object.assign(rock,old);Sh.prepare(s,null,Space);assert.equal(p.shelterRequest.id,request);
 F.advance(s,40);assert.ok(Sh.inside(s,p));
});
test('066 too-close saved friends may separate, but cannot walk through each other',()=>{
 const s=F.create(0,67),p=s.individuals[0],q=F.clone(p);q.id='other';Object.assign(p,{x:.5,y:.6});Object.assign(q,{x:.53,y:.6});s.individuals.push(q);
 const before=Space.distance(p,q),m=Space.travel(s,p,{x:.42,y:.6});assert.ok(m.distance>0);assert.ok(Space.distance(p,q)>before);
 Object.assign(p,{x:.5,y:.6});assert.equal(Space.route(s,p,{x:.515,y:.6},p.id,true),null);
});

test('with five friends and a blocked doorway, a waiting friend resumes into another shelter after closing the app',()=>{
 const s=F.create(0,43),p=s.individuals[0];
 F.World.openLake(s);s.shelters.unlocked=true;
 Sh.build(s,'shelter-0','add',{x:.94,y:.66});
 s.started=true;s.environment.tutorialDone=true;s.recruitment.nextAttempt=1e9;s.worldTick=780;
 Object.assign(s.weather,{kind:'cloud',wind:8,remaining:190,transition:0});
 Object.assign(p,{x:.21,y:.57,B:55,nutrition:65,energy:72,action:'rest',target:'shelter'});
 Sh.prepare(s,null,Space);
 const f=Sh.facility(s,p.shelter.facilityId),e=Sh.entry(f,p.shelter);
 assert.equal(f.id,'shelter-0');
 for(const [i,pos] of [e,{x:e.x-.09,y:e.y-.025},{x:e.x+.10,y:e.y-.023},{x:.50,y:.62}].entries()){
  s.individuals.push({...F.clone(p),...pos,id:'door-blocker-'+i,mounted:true,shelter:{phase:'outside',since:s.worldTick},target:null,action:'wander'});
 }
 F.advance(s,3);
 assert.equal(p.motion.distance,0);
 assert.match(Sh.label(s,p),/입구에서 길이 나길/);
 const before={x:p.x,y:p.y};
 F.pause(s,1);F.resume(s,1001);
 assert.deepEqual({x:p.x,y:p.y},before);
 let rerouted=false;
 for(let i=0;i<80&&!Sh.inside(s,p);i++){
  F.step(s);
  if(p.shelter.phase==='rerouting'){rerouted=true;assert.match(Sh.label(s,p),/다른 쉼터/);}
 }
 assert.ok(rerouted&&Sh.inside(s,p));
 assert.equal(p.shelter.facilityId,'shelter-1');
 assert.equal(Sh.ledger(s,f).reserved,0);
 F.valid(s);
});

function doorwayCrowd(tight){
 const s=F.create(0,3),outgoing=s.individuals[0],first=F.clone(outgoing),second=F.clone(outgoing);
 s.started=true;s.worldTick=132;s.environment.tutorialDone=true;s.recruitment.nextAttempt=1e9;
 s.environment.climate='C01';s.environment.climateMode='fixed';s.climate.T=60;
 Object.assign(s.weather,{kind:'sun',wind:8,intensity:0,remaining:240,transition:0});
 for(const [p,id,species,energy] of [[outgoing,'outgoing','ridley',78],[first,'incoming-1','bosong',50],[second,'incoming-2','bonbon',50]]){
  Object.assign(p,{id,species,xp:115,visualStage:3,B:58,nutrition:65,energy,mood:85,action:'wander',target:null,
   nextObjectChoice:192,objectNeeds:{water:false,energy:false,nutrition:false,mood:false},
   shelter:{phase:'outside',since:90},socialUntil:202});
 }
 const f=s.shelters.facilities[0],position=Sh.seat(s,f,outgoing);
 assert.ok(position);
 Object.assign(outgoing,position,{shelter:{...position,phase:'restingInside',facilityId:f.id,
  units:Sh.units(outgoing),since:90,entered:100,revision:f.revision}});
 for(const [q,x,y] of tight?[[first,.18,.46],[second,.26,.40]]:[[first,.18,.44],[second,.26,.44]]){
  Object.assign(q,{x,y,action:'rest',target:'shelter'});
  const task=F.Objects.option(s,q,'shelter','rest','free',true);
  assert.ok(!task.fail);
  q.objectTask={...task,serial:s.objects.nextSession++,since:s.worldTick,deadline:s.worldTick+90,remaining:20};
 }
 s.individuals.push(first,second);F.valid(s);return s;
}
function interpolated(p,fraction){
 const m=p.motion;
 let remaining=m.distance*Math.min(1,fraction/(m.duration||1)),from=m.path[0];
 for(const to of m.path.slice(1)){
  const d=Space.distance(from,to);
  if(d>remaining)return {x:from.x+(to.x-from.x)*remaining/d,y:from.y+(to.y-from.y)*remaining/d};
  remaining-=d;from=to;
 }
 return from;
}
for(const tight of [false,true])test('a departing friend clears the shelter opening before both guests enter'+(tight?' at close spacing':''),()=>{
 let s=doorwayCrowd(tight);
 const bookings=new Map(),entered=new Map();
 for(let n=0;n<29;n++){
  s=F.step(Space.copyForTick(s,F.copyForTick(s)));F.valid(s);
  const [exiter,...guests]=s.individuals,f=s.shelters.facilities[0];
  const ledger=Sh.ledger(s,f);assert.ok(ledger.used+ledger.reserved<=ledger.total);
  for(const p of guests){
   if(n===0){bookings.set(p.id,p.shelterRequest.id);assert.equal(p.motion.shelterQueue,'exit');}
   if(p.shelterRequest)assert.equal(p.shelterRequest.id,bookings.get(p.id));
   if(p.shelter.phase==='entering'&&!entered.has(p.id)){
    entered.set(p.id,s.worldTick);
    assert.equal(Sh.intersects(f,exiter),false,'the outgoing profile has left the doorway');
   }
   if(p.motion.shelterQueue)assert.equal(p.shelter.stalled,0);
  }
  for(let fraction=0;fraction<=20;fraction++){
   for(const [i,p] of s.individuals.entries())for(const q of s.individuals.slice(i+1)){
    const r=.4*(Space.diameter(p)+Space.diameter(q));
    assert.ok(Space.distance(interpolated(p,fraction/20),interpolated(q,fraction/20))>=r-1e-8,
     'continuous clearance at tick '+s.worldTick+' '+p.id+' '+q.id);
   }
  }
 }
 assert.ok(entered.get('incoming-1')<entered.get('incoming-2'));
 assert.ok(s.individuals.slice(1).every(p=>Sh.inside(s,p)));
});

test('an unrelated shelter can keep accepting friends during a departure queue',()=>{
 const s=doorwayCrowd(true),visits=s.individuals.slice(1).map(p=>p.objectTask);
 F.World.openLake(s);s.shelters.unlocked=true;
 Sh.build(s,'shelter-0','add',{x:.94,y:.66});
 s.individuals.slice(1).forEach((p,i)=>Object.assign(p,{objectTask:visits[i],action:'rest',target:'shelter'}));
 const second=Sh.facility(s,'shelter-1'),door=Sh.entry(second),waiting=F.clone(s.individuals[1]);
 Object.assign(waiting,{id:'other-shelter',x:door.x,y:door.y+.10,shelter:{phase:'outside',since:100}});
 waiting.objectTask={...waiting.objectTask,serial:s.objects.nextSession++};
 s.individuals.push(waiting);
 Sh.prepare(s,null,Space);F.valid(s);
 assert.equal(waiting.shelter.facilityId,second.id);
 assert.equal(Sh.waitingAtDoor(s,waiting),undefined);
 assert.ok(Sh.move(s,waiting,Space).distance>0);
 assert.ok(s.individuals.slice(1,3).some(p=>Sh.waitingAtDoor(s,p)?.leaving));
});
