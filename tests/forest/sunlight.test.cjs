const test=require('node:test');
const assert=require('node:assert/strict');
const F=require('../../app/src/main/assets/web/engine.js');
const {Sunlight}=F;

test('sunlight accrues from real daylight photosynthesis and stops while paused, with older saves staying compatible',()=>{
 const old=F.create(1,3172026);
 delete old.sunlight;
 const s=F.migrate(old);
 assert.deepEqual(s.sunlight,{balance:0,units:0});
 s.started=true;
 F.advance(s,125);
 assert.ok(s.sunlight.balance>=8);
 assert.ok(s.sunlight.gain.tick<=s.worldTick);
 const before=JSON.stringify(s.sunlight);
 F.pause(s,1000);
 F.advance(s,1000);
 F.resume(s,20000);
 assert.equal(JSON.stringify(s.sunlight),before);
 assert.equal(F.migrate(s).sunlight.balance,s.sunlight.balance);
});

test('four simultaneous photosynthesizing friends contribute at 100%, 75%, 50% and 25%',()=>{
 const s=F.create(1);
 const contributors=Array.from({length:6},(_,i)=>({id:'friend-'+i,grade:'good'}));
 Sunlight.earn(s,contributors);
 assert.equal(s.sunlight.units,40);
 for(let i=0;i<4;i++)Sunlight.earn(s,contributors);
 assert.equal(s.sunlight.balance,1);
 assert.equal(s.sunlight.units,8);
 assert.equal(s.sunlight.gain.id,'friend-2');
});

test('purchase and price share a single placement transaction and rollback on save failure',()=>{
 const s=F.create(1);
 const [position]=F.Trees.candidates(s,'zelkova').filter(point=>{
  try{F.validateLayout(s,{'zelkova-1':point});return true;}catch{return false;}
 });
 assert.ok(position);
 const positions={'zelkova-1':position};
 const cost=F.layoutCost(s,positions);
 const buy=next=>F.layout(next,positions,{purchase:true});
 assert.equal(cost,Sunlight.prices.zelkova);
 assert.throws(()=>F.transaction(s,buy,()=>true),/햇볕/);
 s.sunlight.balance=cost;
 assert.throws(()=>F.transaction(s,buy,()=>false),/저장/);
 assert.equal(s.sunlight.balance,cost);
 assert.equal(F.Trees.active(s).length,0);
 const bought=F.transaction(s,buy,()=>true);
 assert.equal(bought.sunlight.balance,0);
 assert.equal(F.layoutCost(bought,positions),0);
 F.storeObject(bought,'zelkova-1');
 F.unstoreObject(bought,'zelkova-1',position);
 assert.equal(bought.sunlight.balance,0);
 assert.equal(F.Trees.active(bought).length,1);
});

test('a friend photosynthesizing on moss can save up for a second decoration',()=>{
 const s=F.create(1,3172026);
 s.started=true;
 F.advance(s,106);
 const moss=F.Objects.patch(s,'moss');
 const draft={'moss-2':{x:moss.x-.55,y:moss.y}};
 F.layout(s,draft,{purchase:true});
 assert.equal(Sunlight.balance(s),0);

 let mossEarned=false;
 for(let i=0;i<360;i++){
  F.step(s);
  const motion=s.individuals[0].motion;
  if(motion?.kind==='moss'&&motion.sunlight)mossEarned=true;
 }
 assert.ok(mossEarned);
 assert.ok(Sunlight.balance(s)>=Sunlight.prices.shade);

 F.advance(s,620-s.worldTick);
 const atNight=Sunlight.balance(s);
 F.advance(s,90);
 assert.equal(Sunlight.balance(s),atNight);
});
