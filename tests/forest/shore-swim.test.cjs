const {test}=require('node:test');
const assert=require('node:assert/strict');
const F=require('../../app/src/main/assets/web/engine');
const Vit=require('../../app/src/main/assets/web/vitals');
const Tr=require('../../app/src/main/assets/web/traits');
const Skills=require('../../app/src/main/assets/web/skills');

function game(species='ridley'){
 const s=F.create(0,2);
 s.started=true;F.World.openLake(s);s.worldTick=3709;
 Object.assign(s.weather,{kind:'sun',wind:3,intensity:0,remaining:180,transition:0});
 Object.assign(s.climate,{T:60,L:50});
 const shore=F.World.nearShore(s,{x:1.46,y:.67});
 const p=s.individuals[0];
 Object.assign(p,{species,x:shore.x-.032,y:shore.y+.105,B:45,nutrition:65,energy:70,nextObjectChoice:9999});
 const m={...F.clone(p),id:'maria-1',species:'maria',name:'마리아',x:shore.x-.10,y:shore.y-.02,B:46,xp:150,visualStage:3};
 s.individuals.push(m);
 return {s,m,p};
}
function started(s){
 for(let i=0;i<14&&s.world.lake.swim?.started==null;i++)F.step(s);
 const a=s.world.lake.swim;
 assert(a&&a.started!=null,'the invitation and dry approaches must complete');
 return a;
}
test('Maria swims with every existing species and each finishes at its own water limit',()=>{
 for(const [species] of F.SPECIES.filter(([id])=>id!=='maria')){
  const {s,m,p}=game(species),a=started(s);
  assert.equal(a.duration,10);
  const before=p.B;
  assert.equal(Skills.today(s,m),0);
  assert.equal(F.Objects.affinity(s,m,p),0);
  const lakeBefore=s.ledger.lake||0;
  const sample=F.Swim.pose(s,m.id,.5);
  assert(sample&&!F.World.inWater(s,m),'physical state remains on the bank');
  const durationEnd=a.started+F.Swim.END;
  while(s.worldTick<durationEnd){
   F.step(s);
   for(const swimmer of [p,m]){
    assert(!F.World.inWater(s,swimmer));
    assert(swimmer.B<=Vit.band(swimmer).hi+1e-8);
    const q=F.Swim.pose(s,swimmer.id,.5);
    if(q?.depth===1)assert(F.World.inWater(s,q));
   }
  }
  assert.equal(p.B,Vit.band(p).hi,species);
  assert.equal(m.B,Vit.band(m).hi);
  assert((s.ledger.lake||0)-lakeBefore>p.B-before);
  assert.equal(s.events.filter(e=>e.type==='swim').length,2);
  assert.equal(Skills.today(s,m),1);
  assert.equal(Skills.today(s,p),0);
  assert.equal(F.Objects.affinity(s,m,p),1);
  assert.deepEqual(F.Objects.closestFriend(s,p).firstHelp,{kind:'swim',by:m.id});
  assert.equal(m.skillDay?.last,'함께 수영 · '+p.name+' 수분 '+Math.round(before)+' → '+Vit.band(p).hi);
  const saved=F.migrate(F.clone(s));
  assert.equal(saved.individuals[1].skillDay?.last,m.skillDay?.last);
  F.valid(s);
  F.step(s);
  assert(!F.Swim.busy(s,p.id));
  assert.equal(m.swimAfter,s.worldTick+120);
  assert.equal(p.swimAfter,s.worldTick+120);
  assert.equal(Skills.today(s,m),1);
 }
});
test('a completed swim with under 10 points gained by the companion gives no first affinity',()=>{
 const {s,m,p}=game();
 p.B=Vit.band(p).hi-3;
 const session=started(s);
 F.advance(s,session.started+F.Swim.END-s.worldTick);
 assert.equal(Skills.today(s,m),1);
 assert.equal(p.B,Vit.band(p).hi);
 assert.equal(F.Objects.affinity(s,m,p),0);
});
test('a sudden wind cancels water intake after a save round trip; no completion refill',()=>{
 const {s,p}=game();
 started(s);
 F.advance(s,7);
 const restored=F.migrate(JSON.parse(JSON.stringify(s)));
 const lake=restored.ledger.lake;
 const water=restored.individuals.find(x=>x.id===p.id).B;
 assert(water>45&&water<65);
 Object.assign(restored.weather,{wind:75,remaining:180});
 F.step(restored);
 assert(!restored.world.lake.swim);
 assert.equal(restored.ledger.lake,lake);
 assert(restored.individuals.find(x=>x.id===p.id).B<65);
 assert.equal(F.Objects.affinity(restored,...restored.individuals),0);
 F.valid(restored);
});
test('Maria can swim with someone else after two minutes and with the same friend after five',()=>{
 const {s,m,p}=game(),positions=[{x:m.x,y:m.y},{x:p.x,y:p.y}],a=started(s);
 F.advance(s,a.started+F.Swim.END+1-s.worldTick);
 const finished=s.worldTick;
 assert.equal(s.world.lake.swimPairs[m.id+':'+p.id],finished+300);
 const next=F.migrate(F.clone(s)),[buddy,maria]=next.individuals;
 for(const [i,swimmer] of [maria,buddy].entries()){
  F.Objects.release(next,swimmer,'interrupt');F.Shelter.release(swimmer,next.worldTick);
  delete swimmer.shelterRequest;
  Object.assign(swimmer,positions[i],{B:45});
 }
 const other={...F.clone(buddy),id:'other',active:true};
 next.individuals.push(other);buddy.active=false;
 const offerAt=tick=>{next.worldTick=tick;F.Swim.offer(next,null);return next.world.lake.swim;};
 const decision=tick=>Math.ceil(tick/10)*10;
 assert.equal(offerAt(decision(finished+120)-10),undefined);
 assert.deepEqual(offerAt(decision(finished+120))?.ids,[maria.id,other.id]);
 delete next.world.lake.swim;buddy.active=true;other.active=false;
 assert.equal(offerAt(decision(finished+300)-10),undefined);
 assert.deepEqual(offerAt(decision(finished+300))?.ids,[maria.id,buddy.id]);
 F.valid(next);
});

test('canceling at the bank before entry sets only the 30-second retry wait',()=>{
 const {s,m,p}=game();
 started(s);F.Swim.cancel(s);
 assert.equal(m.swimAfter,s.worldTick+30);
 assert.equal(p.swimAfter,s.worldTick+30);
 assert.equal(s.world.lake.swimPairs,undefined);
 assert.equal(Skills.today(s,m),0);
 assert.equal(m.skillDay?.last,undefined);
 F.valid(s);
});

test('a blocked shore says why, waits briefly, then releases both friends without spending a swim',()=>{
 for(const clear of [true,false]){
  const {s,m,p}=game();
  s.worldTick++;
  F.Swim.offer(s);
  const a=s.world.lake.swim;
  assert.ok(a&&a.started===null);
  const blocker={...F.clone(p),...a.lanes[1].bank,id:'bank-blocker',mounted:true};
  s.individuals.push(blocker);
  F.step(s);
  assert.match(F.Swim.reason(s,p),/길이 막혀/);
  if(clear){blocker.active=false;started(s);continue;}
  F.advance(s,3);
  assert.equal(s.world.lake.swim,undefined);
  assert.equal(F.Swim.reason(s,m),'');
  assert.equal(m.swimAfter,s.worldTick+30);
  assert.equal(p.swimAfter,s.worldTick+30);
  assert.equal(s.world.lake.swimPairs,undefined);
  assert.equal(s.ledger.lake,undefined);
  F.step(s);
  assert.ok(!F.Swim.busy(s,p.id));
  F.valid(s);
 }
});

test('reopening a save or resuming the app releases an invitation that had not entered the water',()=>{
 const {s,m,p}=game();s.worldTick++;F.Swim.offer(s);F.step(s);
 assert.equal(s.world.lake.swim?.started,null);
 const loaded=F.migrate(F.clone(s));
 F.pause(s,1);F.resume(s,1001);
 for(const world of [s,loaded]){
  assert.equal(world.world.lake.swim,undefined);
  for(const id of [m.id,p.id])assert.equal(world.individuals.find(q=>q.id===id).swimAfter,world.worldTick+30);
  assert.equal(world.world.lake.swimPairs,undefined);
  F.valid(world);
 }
});

test('a swim saved by the previous build completes its original 20-second swim',()=>{
 const {s,m,p}=game(),a=started(s);
 delete a.duration;
 delete a.buddyWater;
 const restored=F.migrate(F.clone(s));
 F.advance(restored,a.started+27-restored.worldTick);
 assert.equal(restored.individuals.find(q=>q.id===p.id).B,Vit.band(p).hi);
 assert.equal(restored.individuals.find(q=>q.id===m.id).B,Vit.band(m).hi);
 assert.equal(restored.individuals.find(q=>q.id===m.id).skillDay?.last,'함께 수영 · '+p.name+' 수분 '+Vit.band(p).hi);
 F.step(restored);assert.equal(restored.world.lake.swim,undefined);
 F.valid(restored);
});

test('Maria can be recruited only at the open lake and uses a reserved founding personality',()=>{
 const {s}=game();
 s.individuals.pop();
 assert(F.Recruitment.conditions(s,'maria',F.Space,F.Social).ok);
 const guest=F.Recruitment.arrive(s,'maria',F.personality);
 assert.equal(guest.pet.name,'마리아');
 assert.deepEqual(guest.pet.personality,{version:1,a:-1,c:1,e:-1});
 F.Recruitment.open(s);
 F.Recruitment.greet(s);
 for(let i=0;i<70&&!guest.ready;i++)F.step(s);
 assert(guest.ready);
 assert.equal(F.Recruitment.settle(s,F.event).B,50);
 F.valid(s);
 const forest=F.create(0,2);
 assert(!F.Recruitment.conditions(forest,'maria',F.Space,F.Social).ok);
 assert.equal(Object.values(Tr.HEX.maria).reduce((a,b)=>a+b),18);
});
test('friends with urgent thirst keep their normal water task and nobody swims on ice',()=>{
 const {s,p}=game();p.B=26;
 F.Swim.offer(s,null);
 F.step(s);
 assert(!s.world.lake.swim);
 assert(p.B<40);
 p.B=45;s.worldTick=10800;
 assert.equal(F.World.iceState(s).stage,'forming');
 F.Swim.offer(s,null);
 assert(!s.world.lake.swim);
 s.worldTick+=F.World.ICE.freeze;
 assert(F.World.frozen(s));
 F.Swim.offer(s,null);
 assert(!s.world.lake.swim);
});

test('Maria has two water contacts on the existing swim entry with no extra rewards',()=>{
 const {s,m}=game(),a=started(s),markers=new Map();
 const before=F.clone(s);
 for(let t=0;t<3;t++)for(const fraction of [.1,.3,.5,.7,.9]){
  const q=F.Swim.pose({...s,worldTick:a.started+1+t},m.id,fraction);
  for(const impact of q.entrySplashes??[])markers.set(impact.key,impact);
 }
 assert.equal(markers.size,2);
 for(const {point} of markers.values())assert.ok(F.World.waterD(point.x,point.y)<1);
 assert.deepEqual(s,before);
});
