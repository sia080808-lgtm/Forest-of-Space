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
 const s=meadow();
 weather(s,'rain');
 advance(s,60);
 const wet=P.total(s);
 assert.ok(wet>0);
 A.run(F,s,'season',3);
 s.worldTick+=150;
 weather(s,'snow');
 W.updateIce(s);
 assert.equal(W.streamIce(s),1);
 advance(s,25);
 assert.equal(P.total(s),wet);
 const dry=meadow();
 A.run(F,dry,'season',3);
 weather(dry,'snow');
 advance(dry,100);
 assert.equal(P.total(dry),0);
 assert.equal(P.active(dry).length,5);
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
