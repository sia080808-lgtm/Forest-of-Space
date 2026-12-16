const {test}=require('node:test');
const a=require('node:assert/strict');
const F=require('../../app/src/main/assets/web/engine');
const Admin=require('../../app/src/main/assets/web/admin');
const B=F.BambooGrove,L=F.Litter;

function grove(){
 const s=F.create(0,341);
 s.started=true;
 s.environment.tutorialDone=true;
 s.sunlight.balance=300;
 F.discoverBambooTrail(s);
 F.unlockArea(s,'lower');
 return s;
}

test('first opening plants a graduated mix of editable ferns and migration preserves changes',()=>{
 const s=grove(),ferns=F.World.BambooFerns,initial=ferns.all(s);
 const edges=[-.28,-.53,-.78,-1.03,-1.28];
 a.deepEqual(edges.slice(1).map((bottom,i)=>initial.filter(q=>q.y>bottom&&q.y<=edges[i]).length),[2,4,6,8]);
 a.deepEqual([...new Set(initial.map(ferns.stage))].sort(),[0,1,2]);
 const id=initial[0].id;
 F.storeObject(s,id);
 a.equal(ferns.all(F.migrate(F.clone(s))).find(q=>q.id===id).stored,true);
 const legacy=F.clone(s);
 delete legacy.world.bambooFernsSeeded;
 delete legacy.world.bambooFerns;
 a.equal(ferns.all(F.migrate(legacy)).length,20);
});

test('a real bamboo flight lands once, forms a pile on the fifth leaf, and yields compost',()=>{
 const s=grove();
 Admin.run(F,s,'season',2);
 s.weather.wind=32;
 s.weather.wind_dir=0;
 s.objects.arrivedToday=s.objects.dayQuota;
 const initial=L.floor(s)+L.compost(s),input=s.objects.ledger.leafInput;
 let seenFlight=false,pile=null;
 for(let i=0;i<850&&!pile;i++){
  s.worldTick++;
  L.step(s);
  seenFlight||=L.bambooFlights(s).length>0;
  pile=L.piles(s).find(q=>q.kind==='bamboo');
 }
 a.ok(seenFlight);
 a.ok(pile);
 a.ok(Math.abs(pile.O+pile.U-5)<1e-8);
 a.ok(pile.U>0);
 a.ok(Math.abs(L.floor(s)+L.compost(s)-initial-(s.objects.ledger.leafInput-input))<1e-8);
 L.validate(s);
 // A fractional stock close to capacity can appear while a leaf is in flight.
 pile.O=L.SECTOR-.10;
 pile.U=0;
 s.objects.litter.bambooFlights=[{from:{x:pile.x,y:pile.y-.15},to:{x:pile.x,y:pile.y},at:s.worldTick-2,span:3}];
 const before=s.objects.ledger.leafInput;
 s.worldTick++;
 L.step(s);
 a.equal(s.objects.ledger.leafInput,before);
 L.validate(s);
});

test('the spring collects and overflows only the water entered in its ledger',()=>{
 const s=grove(),before=s.ledger.spring??0,oldOutflow=s.ledger.outflow??0;
 for(let i=0;i<240;i++){s.worldTick++;B.cycleStep(s);}
 const q=B.spring(s);
 a.equal(q.water,B.SPRING.capacity);
 a.ok(q.pouredAt<s.worldTick);
 a.ok(Math.abs(q.water+q.cup-(s.ledger.spring-before)+(s.ledger.outflow-oldOutflow))<1e-8);
 B.validateSpring(s);
 const restored=F.migrate(F.clone(s));
 a.deepEqual(B.spring(restored),q);
});
