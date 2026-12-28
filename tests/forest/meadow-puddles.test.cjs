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
 // 1.3.222: 땅속 물이 스며든다. 보통 날씨의 가뭄에는 바닥까지 마르지 않고 어느 높이에서 멈춘다(예전: 엿새에 말랐다).
 for(let i=0;i<18*F.Environment.DAY_SECONDS;i++)P.step(s,0,0,()=>0,1);
 assert.ok(P.active(s).every(p=>p.water>0&&p.water<p.capacity));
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
 // 1.3.222: 용량만 세 배이고 증발은 예전 양이다. 가득 찬 웅덩이는 가뭄에 세 배쯤 오래 간다(예전: 하루 / 엿새).
 clear(F.Environment.DAY_SECONDS);
 assert.ok(P.active(s).every(p=>p.water>0),'하루 가뭄에는 하나도 마르지 않는다');
 // 땅속 물이 스며들어, 이 정도 가뭄(습도 55·기온 65·바람 16)은 아무리 길어도 바닥까지 마르지 않는다. 가득에서 내려와 멈춘다.
 clear(77*F.Environment.DAY_SECONDS);   // 가득에서 한 달 넘게 천천히 내려와 용량의 3할 가까이에서 멈춘다
 const settled=P.active(s).map(p=>p.water);
 assert.ok(P.active(s).every(p=>p.water>0&&p.water<p.capacity));
 clear(F.Environment.DAY_SECONDS);
 assert.ok(P.active(s).every((p,i)=>Math.abs(p.water-settled[i])<.05*p.capacity),'더 줄지 않는다');
 // 증발이 스미는 속도를 넘으면 마른다: 바싹 마르고 뜨겁고 바람이 센 날이 이어질 때.
 Object.assign(s.climate,{H:5,T:95});s.weather.wind=60;
 clear(18*F.Environment.DAY_SECONDS);
 assert.equal(P.total(s),0);
 // 날이 풀리면 비가 없어도 다시 찬다.
 Object.assign(s.climate,{H:80,T:40});s.weather.wind=5;
 clear(F.Environment.DAY_SECONDS);
 assert.ok(P.active(s).every(p=>p.water>0));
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
 // 1.3.256: 가운데 기본 길이 없어져 웅덩이를 들판 한가운데로도 옮길 수 있다.
 assert.doesNotThrow(()=>F.previewMeadowPuddle(s,{x:1.58,y:3.70},p.id));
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
 assert.ok(drank>1&&pool.water<initial);   // 땅속 물이 스며 정확히 마신 만큼은 아니다
 F.valid(s);
});

/* 1.3.165 (user: "바람들판 웅덩이는 안 언다고 해야하나? 위도가 내려갈 수록 따듯해지니까?")
   웅덩이는 시냇가 얼음을 그대로 복사했다. 제 자리가 네 도 가까이 따뜻한 남쪽 웅덩이도 시냇가가 얼면
   같이 얼었다. 이제 겨울 진행도에 그 자리의 두께를 곱한다. 고치기 전 코드에서는 첫 단언부터 실패한다. */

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

test('a wall protects the actual drinking bank only when it is upwind',()=>{
 const s=meadow();
 s.worldTick=4350;s.environment.calendar.start=0;s.environment.climateMode='fixed';
 Object.assign(s.climate,{T:60,H:72,L:19});
 weather(s,'sun');A.run(F,s,'wind',20);s.weather.transition=0;s.weather.wind_dir=Math.PI;
 s.world.meadowPuddles=P.active(s).map((p,i)=>({...p,water:i===2?p.capacity:0}));
 s.sunlight.balance=400;
 F.placeModules(s,[{id:F.BambooDecor.WALL+'-1',x:1.16,y:3.983,turn:2,flip:false}]);
 const p=s.individuals[0];
 Object.assign(p,{x:1.02,y:4.06,B:17,nutrition:61,energy:80});
 let sips=0;
 for(let i=0;i<11;i++){
  advance(s,1);
  if(!p.motion.meadowSip)continue;
  assert.ok(p.motion.water>0);
  const wind=p.weatherExposure.wind;
  assert.ok(wind>0&&wind<F.Weather.outdoorWind(s,p));
  s.weather.wind_dir=0;
  assert.equal(F.BambooDecor.meadowWindCover(s,p),0);assert.ok(F.Weather.wind(s,p)>wind);
  s.weather.wind_dir=Math.PI;sips++;
 }
 assert.ok(sips>0);
});
