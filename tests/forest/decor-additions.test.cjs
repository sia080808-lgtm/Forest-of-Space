const {test}=require('node:test');
const assert=require('node:assert/strict');
const F=require('../../app/src/main/assets/web/engine');
const Cards=require('../../app/src/main/assets/web/object-cards');
const O=F.Objects;
const second={x:.98,y:.55},third={x:.10,y:.90};
test('terrain mirrors in place, keeps its stock and survives storage or reloading',()=>{
 for(const kind of O.COPY_KINDS){
  const s=F.create(0,18),item=O.patch(s,kind),before=F.clone(item),balance=s.sunlight.balance;
  assert.equal(item.flip,undefined);
  const p={x:item.x,y:item.y,flip:true};
  F.layout(s,{[kind]:p},{purchase:true});
  assert.deepEqual(item,{...before,flip:true});
  assert.equal(s.sunlight.balance,balance);
  if(F.STORABLE.includes(kind)){
   F.storeObject(s,kind);
   assert.equal(s.objects.stored.find(q=>q.id===kind).flip,true);
   F.unstoreObject(s,kind,{...p,flip:false});
   assert.deepEqual(O.patch(s,kind),{...before,flip:false});
  }
  F.layout(s,{[kind+'-2']:{...second,flip:true}});
  const loaded=F.migrate(F.clone(s));
  assert.equal(O.patch(loaded,kind+'-2').flip,true);
 }
});
test('a mirrored basin and rock put their interaction spots on the mirrored side',()=>{
 const s=F.create(0,18),rock=O.patch(s,'rock'),spring=O.patch(s,'spring');
 const top=F.Space.rockTop(s),edge=O.region(s,'spring','edgeDrink');
 F.layout(s,{rock:{...rock,flip:true},spring:{...spring,flip:true}});
 assert.equal(F.Space.rockTop(s).x,2*rock.x-top.x);
 assert.ok(Math.abs(O.region(s,'spring','edgeDrink').x-(2*spring.x-edge.x))<1e-10);
});
test('each terrain type permits two additional placements and preserves old saves',()=>{
 const old=F.create(0,18);
 for(const kind of O.COPY_KINDS){
  const s=F.migrate(F.clone(old),0);
  const original=F.clone(O.patch(s,kind));
  assert.equal(O.nextCopyId(s,kind),kind+'-2');
  const positions={[kind+'-2']:second,[kind+'-3']:third};
  const water=F.totalWater(s),leaves=O.storedLeaf(s);
  F.validateLayout(s,positions);
  assert.equal(O.patchesOf(s,kind).length,1);
  F.layout(s,positions);F.valid(s);
  assert.equal(F.totalWater(s),water,kind);
  assert.equal(O.storedLeaf(s),leaves,kind);
  assert.deepEqual(O.patch(s,kind),original,kind);
  assert.equal(O.patchesOf(s,kind).length,3);
  assert.equal(O.nextCopyId(s,kind),null);
  assert.throws(()=>F.layout(s,{[kind+'-4']:{x:1,y:1}}),/최대 3/);
  const loaded=F.migrate(F.clone(s),0);
  assert.deepEqual(O.patchesOf(loaded,kind),O.patchesOf(s,kind));
  assert.match(Cards.model(loaded,kind+'-3').name,/3$/);
 }
});
test('storage retains the copy and its water and cannot bypass the limit',()=>{
 const s=F.create(0,18);
 F.layout(s,{'moss-2':second,'moss-3':third});
 O.patch(s,'moss-2').S=3;
 F.storeObject(s,'moss-2');
 assert.equal(O.nextCopyId(s,'moss'),null);
 assert.throws(()=>F.layout(s,{'moss-2':second}),/최대 3/);
 F.unstoreObject(s,'moss-2');F.valid(s);
 assert.equal(O.patch(s,'moss-2').S,3);
});
test('a friend reaches a stocked additional spring when the original is dry',()=>{
 const s=F.create(0,18),p=s.individuals[0];
 F.layout(s,{'spring-2':second});
 const extra=O.patch(s,'spring-2');
 extra.water=28;s.spring.water=0;
 s.started=true;s.environment.tutorialDone=true;s.environment.climateMode='fixed';s.recruitment.nextAttempt=1e9;
 Object.assign(s.weather,{kind:'sun',wind:8,intensity:0,remaining:200,transition:0});
 Object.assign(p,{x:.94,y:.68,B:27,nutrition:54,energy:72});
 let drank=false;
 for(let t=0;t<90;t++){F.step(s);if(p.objectTask?.object==='spring-2'&&p.motion.water>0){drank=true;break;}}
 assert.ok(drank);
 assert.equal(s.spring.water,0);
 assert(extra.water<28);assert(p.B>24);
 F.valid(s);
});
test('additional shade protects its own position and additional litter decomposes under the shared forest budget',()=>{
 const s=F.create(0,18);
 F.layout(s,{'shade-2':second,'litter-2':third});
 const shade=O.patch(s,'shade-2'),bed=O.patch(s,'litter-2');
 assert.equal(F.Weather.rainCover(s,shade),.5);
 assert.ok(F.light(s,shade)<s.climate.L);
 bed.O=3;bed.S=bed.cap/2;
 s.worldTick=100;
 const leaves=O.storedLeaf(s);
 s.objects.arrivedToday=s.objects.dayQuota;
 F.Litter.step(s);
 assert.ok(bed.U>0);assert.ok(bed.O<3);
 assert.ok(Math.abs(O.storedLeaf(s)-leaves)<1e-8);
 F.valid(s);
});
