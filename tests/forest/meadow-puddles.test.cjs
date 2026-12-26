const {test}=require('node:test');
const assert=require('node:assert/strict');
const F=require('../../app/src/main/assets/web/engine');
const A=require('../../app/src/main/assets/web/admin');
const {MeadowPuddles:P,World:W}=F;

function meadow(){
 const s=F.create(0,25);
 s.started=true;
 for(const id of W.ADMIN_AREAS.slice(0,-1))A.run(F,s,'area',id,true);
 A.run(F,s,'season',1);
 A.run(F,s,'time','morning');
 return s;
}
function weather(s,kind){
 A.run(F,s,'weather',kind);
 s.weather.remaining=240;
}
function advance(s,seconds){
 for(let i=0;i<seconds;i++)F.step(s,{visible:false});
}
const waterBudget=s=>F.totalWater(s)-s.ledger.rain-s.ledger.spring+s.ledger.evaporation+s.ledger.outflow+s.ledger.physiology;

test('five meadow depressions appear on older saves and fill and dry with conserved water',()=>{
 const old=meadow(),s=F.migrate(old,0);
 const initial=P.active(s);
 assert.equal(s.world.meadowPuddles,undefined);
 assert.equal(initial.length,5);
 for(const p of initial)assert.deepEqual(F.previewMeadowPuddle(s,p,p.id),p);
 const budget=waterBudget(s);
 weather(s,'rain');
 advance(s,100);
 assert.ok(P.active(s).every(p=>p.water>0));
 assert.ok(Math.abs(waterBudget(s)-budget)<1e-6);
 weather(s,'sun');
 advance(s,36);
 const after=P.active(s);
 assert.ok(after.find(p=>p.id==='meadow-puddle-3').water>after.find(p=>p.id==='meadow-puddle-4').water);
 for(let i=0;i<210;i++)P.step(s,0,0,()=>0,1);
 assert.ok(P.active(s).every(p=>p.water>0),'wetland puddles persist for several clear minutes');
 for(let i=0;i<6*F.Environment.DAY_SECONDS;i++)P.step(s,0,0,()=>0,1);
 assert.ok(P.active(s).every(p=>p.water===0));
 assert.deepEqual(P.active(s).map(p=>[p.x,p.y]),initial.map(p=>[p.x,p.y]));
 assert.ok(Math.abs(waterBudget(s)-budget)<1e-6);
 F.valid(s);
});

test('full wetland puddles outlast a typical clear morning but dry in a prolonged drought',()=>{
 const s=meadow();
 weather(s,'sun');
 Object.assign(s.climate,{H:55,T:65});s.weather.wind=16;
 s.world.meadowPuddles=P.active(s).map(p=>({...p,water:p.capacity}));
 const budget=waterBudget(s),clear=seconds=>{
  for(let i=0;i<seconds;i++)P.step(s,0,0,()=>0,1);
 };
 clear(600);
 assert.ok(P.active(s).every(p=>p.water>0));
 clear(F.Environment.DAY_SECONDS);
 assert.equal(P.find(s,'meadow-puddle-4').water,0);
 assert.ok(P.find(s,'meadow-puddle-3').water>0);
 clear(5*F.Environment.DAY_SECONDS);
 assert.equal(P.total(s),0);
 assert.ok(Math.abs(waterBudget(s)-budget)<1e-6);
});

test('moving a basin preserves its water, checks the footprint and survives reload and area toggles',()=>{
 let s=meadow();
 weather(s,'rain');
 advance(s,60);
 const [p,other]=P.active(s),point={x:.58,y:3.32};
 const original=F.clone(s);
 assert.throws(()=>F.previewMeadowPuddle(s,other,p.id),/겹치지 않게/);
 assert.throws(()=>F.previewMeadowRuin(s,other),/아치와 웅덩이/);
 assert.throws(()=>F.previewMeadowPuddle(s,{x:1.58,y:3.70},p.id),/흙길/);
 assert.throws(()=>F.previewMeadowPuddle(s,{x:.70,y:2.72},p.id),/들판 안/);
 assert.throws(()=>F.transaction(s,next=>F.moveMeadowPuddle(next,point,p.id),()=>false),/저장하지 못했어요/);
 assert.deepEqual(s,original);
 s=F.transaction(s,next=>F.moveMeadowPuddle(next,point,p.id),()=>true);
 assert.equal(s.sunlight.balance,original.sunlight.balance);
 assert.equal(P.total(s),P.total(original));
 assert.deepEqual(P.active(s)[0],{...p,...point});
 assert.deepEqual(P.active(s).slice(1),P.active(original).slice(1));
 s=F.migrate(s,0);
 assert.deepEqual(P.active(s)[0],{...p,...point});
 A.run(F,s,'southScrollPreview',false);
 assert.equal(P.active(s).length,0);
 const total=P.total(s);
 advance(s,20);
 assert.equal(P.total(s),total);
 A.run(F,s,'southScrollPreview',true);
 assert.deepEqual(P.active(s)[0],{...p,...point});
});

test('1.3.222 한겨울에도 웅덩이는 얼지 않는다: 물은 마실 물로 남고, 내린 눈은 쌓였다가 녹아 물이 된다',()=>{
 const liquid=s=>P.active(s).reduce((n,p)=>n+p.water,0),lying=s=>P.active(s).reduce((n,p)=>n+(p.snow||0),0);
 for(const climate of ['C01','C02','C03','C04']){
  const s=meadow();
  A.run(F,s,'climate',climate);
  weather(s,'rain');
  advance(s,60);
  assert.ok(liquid(s)>0);
  A.run(F,s,'season',3);
  s.worldTick+=150;
  weather(s,'snow');
  W.updateIce(s);
  advance(s,25);
  for(const z of P.active(s)){
   assert.ok(!P.frozen(s,z),climate+' 얼지 않는다: '+z.id);
   assert.ok(P.liquid(s,z.id),climate+' 마실 물이다: '+z.id);
   assert.equal(P.key(s,z),'water');
  }
  assert.ok(Math.abs(P.total(s)-liquid(s)-lying(s))<1e-9);
  F.valid(s);
 }
 // 서늘한 숲의 시냇가는 같은 겨울에 다 언다. 웅덩이만 열려 있다.
 const cold=meadow();
 A.run(F,cold,'climate','C03');A.run(F,cold,'season',3);cold.worldTick+=150;weather(cold,'snow');W.updateIce(cold);
 assert.equal(W.streamIce(cold),1);
 // 마른 웅덩이에 눈이 내리면 쌓이고, 원장과 합계가 맞는다.
 const dry=meadow();
 A.run(F,dry,'season',3);
 weather(dry,'snow');
 advance(dry,100);
 assert.ok(lying(dry)+liquid(dry)>0);
 assert.equal(P.active(dry).length,5);
 F.valid(dry);
});

test('1.3.222 물량은 세 배다: 예전 판의 용량(1배·6배)은 불러올 때 지금 용량으로 오르고 담긴 물은 그대로다',()=>{
 const base=[.68,.92,1.40,.55,1.02];
 const s=meadow();
 weather(s,'rain');advance(s,5);
 P.active(s).forEach((z,i)=>assert.equal(z.capacity,Math.round(base[i]*18*100)/100));
 for(const k of [1,6]){
  const old=F.clone(s);
  old.world.meadowPuddles.forEach((z,i)=>{z.capacity=Math.round(base[i]*k*100)/100;z.water=Math.min(z.water,z.capacity);delete z.snow;});
  const water=old.world.meadowPuddles.map(z=>z.water);
  P.migrate(old);
  old.world.meadowPuddles.forEach((z,i)=>{assert.equal(z.capacity,Math.round(base[i]*18*100)/100);assert.equal(z.water,water[i]);});
  P.validate(old);
 }
});
