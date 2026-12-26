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

test('a frozen basin retains its water and snow does not fill dry basins with liquid',()=>{
 // SRS v2.41 SR-14부터 웅덩이 자리에 눈이 쌓인다(P.total에 든다). 이 검사가 지키는 것은 그대로다:
 // 언 물은 줄지 않고, 눈이 내린다고 액체 물이 생기지 않는다. 그래서 물만 따로 센다.
 const liquid=s=>P.active(s).reduce((n,p)=>n+p.water,0),lying=s=>P.active(s).reduce((n,p)=>n+(p.snow||0),0);
 const s=meadow();
 weather(s,'rain');
 advance(s,60);
 const wet=P.total(s);
 assert.ok(wet>0);
 assert.equal(lying(s),0);
 A.run(F,s,'season',3);
 s.worldTick+=150;
 weather(s,'snow');
 W.updateIce(s);
 assert.equal(W.streamIce(s),1);
 advance(s,25);
 assert.equal(liquid(s),wet);
 assert.ok(lying(s)>0,'눈은 쌓인다');
 assert.ok(Math.abs(P.total(s)-liquid(s)-lying(s))<1e-9);
 const dry=meadow();
 A.run(F,dry,'season',3);
 weather(dry,'snow');
 advance(dry,100);
 assert.equal(liquid(dry),0);
 assert.ok(lying(dry)>0);
 assert.equal(P.active(dry).length,5);
 F.valid(dry);
});

test('a friend drinking at night records real sip bursts for its meadow basin',()=>{
 const s=meadow();
 s.worldTick=4350;s.environment.calendar.start=0;
 s.environment.climateMode='fixed';
 Object.assign(s.climate,{T:60,H:72,L:19});
 weather(s,'sun');A.run(F,s,'wind',20);s.weather.transition=0;
 s.world.meadowPuddles=P.active(s).map((p,i)=>({...p,water:p.capacity*(i===0?.17:i===2?1:0)}));
 const pool=P.active(s)[2],p=s.individuals[0];
 Object.assign(p,{x:1.02,y:4.06,B:17,nutrition:61,energy:80});
 const initial=pool.water,bursts=[];
 let drank=0;
 for(let i=0;i<11;i++){
  advance(s,1);
  const motion=p.motion;
  if(motion.rainSip==='drink')drank+=motion.water;
  if(motion.meadowSip){
   assert.equal(motion.tick,s.worldTick);
   assert.equal(motion.meadowSip,pool.id);
   assert.ok(motion.water>0);
   bursts.push(s.worldTick);
  }
 }
 assert.equal(F.Environment.timeKey(s),'night');
 assert.equal(bursts.length,3);
 assert.ok(bursts.slice(1).every((t,i)=>t-bursts[i]===4));
 assert.ok(drank>1&&pool.water<=initial-drank+1e-8);
 F.valid(s);
});

/* 1.3.165 (user: "바람들판 웅덩이는 안 언다고 해야하나? 위도가 내려갈 수록 따듯해지니까?")
   웅덩이는 시냇가 얼음을 그대로 복사했다. 제 자리가 네 도 가까이 따뜻한 남쪽 웅덩이도 시냇가가 얼면
   같이 얼었다. 이제 겨울 진행도에 그 자리의 두께를 곱한다. 고치기 전 코드에서는 첫 단언부터 실패한다. */
test('1.3.165 바람들판 웅덩이는 제 위도로 언다; 포근한 겨울에는 물이 남는다',()=>{
 const winter=climate=>{
  const s=meadow();
  A.run(F,s,'climate',climate);
  weather(s,'rain');
  advance(s,90);
  A.run(F,s,'season',3);
  s.worldTick+=150;
  weather(s,'snow');
  W.updateIce(s);
  assert.equal(W.streamIce(s),1,'겨울이 깊어 시냇가는 다 얼었다');
  return s;
 };

 const mild=winter('C01');
 assert.ok(!W.liquidLake(mild),'같은 겨울에 호수는 얼어 있다');
 for(const z of P.active(mild)){
  assert.ok(!P.frozen(mild,z),'포근한 겨울에는 바람들판에 물이 남는다: '+z.id);
  assert.ok(z.water>0,'남은 물이 실제로 담겨 있다: '+z.id);
 }

 const mid=winter('C02');
 const pools=P.active(mid);
 for(const z of pools)assert.ok(P.frozen(mid,z),'온화한 겨울에는 바람들판도 언다: '+z.id);
 // 같은 겨울 안에서도 남쪽 얼음이 더 얇다 — 위도가 두께로 계속 드러난다.
 assert.ok(W.iceDepth(mid,pools[0])>W.iceDepth(mid,pools.at(-1))+.1,'북쪽이 더 두껍게 언다');

 const cold=winter('C03');
 for(const z of P.active(cold))assert.equal(W.iceDepth(cold,z),1,'서늘한 겨울에는 끝까지 언다: '+z.id);

 const dry=winter('C04');
 for(const z of P.active(dry))assert.ok(!P.frozen(dry,z),'마른 숲 겨울은 전과 같이 얼지 않는다');

 // 위도를 보지 않는 물(호수·시냇가)은 기후만 따른다. 좌표 없는 두께가 그 기준이다.
 assert.ok(W.iceDepth(mild)>W.iceDepth(mild,P.active(mild).at(-1)),'같은 겨울에도 남쪽 자리가 더 얇다');
 assert.equal(W.iceDepth(dry),0,'마른 숲은 어디서도 얼지 않는다');
 F.valid(mild);
});

test('1.3.165 얼지 않은 웅덩이는 겨울에도 마실 물로 남는다',()=>{
 const s=meadow();
 A.run(F,s,'climate','C01');
 weather(s,'rain');
 advance(s,90);
 A.run(F,s,'season',3);
 s.worldTick+=150;
 weather(s,'snow');
 W.updateIce(s);

 for(const z of P.active(s))assert.ok(P.liquid(s,z.id),'포근한 겨울의 웅덩이는 마실 물이다: '+z.id);
 advance(s,30);
 assert.ok(P.active(s).every(z=>P.liquid(s,z.id)),'겨울이 이어지는 동안에도 그대로다');

 const cold=meadow();
 A.run(F,cold,'climate','C03');
 weather(cold,'rain');
 advance(cold,90);
 A.run(F,cold,'season',3);
 cold.worldTick+=150;
 weather(cold,'snow');
 W.updateIce(cold);
 for(const z of P.active(cold)){
  assert.equal(P.liquid(cold,z.id),null,'서늘한 겨울에는 마실 수 없다: '+z.id);
  assert.ok(z.water>0,'얼어도 담긴 물은 그대로다');
 }
 F.valid(cold);
});
