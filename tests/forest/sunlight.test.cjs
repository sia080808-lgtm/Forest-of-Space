const test=require('node:test');
const assert=require('node:assert/strict');
const F=require('../../app/src/main/assets/web/engine.js');
const {Sunlight}=F;

function waitToAfford(s,object,seconds){
 const cost=Sunlight.prices[object];
 for(let i=0;i<seconds&&Sunlight.balance(s)<cost;i++)F.step(s);
 assert.ok(Sunlight.balance(s)>=cost,object+' is affordable after '+seconds+' seconds');
}

test('sunlight accrues from real daylight photosynthesis and stops while paused, with older saves staying compatible',()=>{
 const old=F.create(1,3172026);
 delete old.sunlight;
 const s=F.migrate(old);
 assert.deepEqual(s.sunlight,{balance:0,units:0});
 s.started=true;
 waitToAfford(s,'moss',180);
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
 waitToAfford(s,'moss',180);
 const moss=F.Objects.patch(s,'moss');
 const draft={'moss-2':{x:moss.x-.55,y:moss.y}};
 F.layout(s,draft,{purchase:true});
 assert.equal(Sunlight.balance(s),0);

 let mossEarned=false;
 while(s.worldTick<620&&(!mossEarned||Sunlight.balance(s)<Sunlight.prices.shade)){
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

test('each starter earns a one-time settlement reward and can buy the next plant',()=>{
 const R=F.Recruitment;
 for(const [species,plant] of [['bonbon','shade'],['dico','moss']]){
  const s=F.firstGarden(1000,{starterVisit:true});
  s.started=true;
  R.startWaiting(s,species);
  const positions={crevice:{x:.37,y:.48}};
  if(species==='bonbon')positions.moss={x:.64,y:.52};
  F.layout(s,positions,{purchase:true});
  F.advance(s,20);
  assert.equal(s.recruitment.visitor?.species,species);
  assert.equal(s.events.some(e=>e.type==='starter-sunlight'),false);
  R.open(s);
  R.greet(s);
  for(let i=0;i<120&&!s.recruitment.visitor.ready;i++)F.step(s,{guestEngaged:true});
  assert.ok(s.recruitment.visitor.ready);
  const before=F.clone(s);
  assert.throws(()=>F.transaction(s,F.settleVisit,()=>false),/저장하지 못했어요/);
  assert.deepEqual(s,before);
  const loaded=F.migrate(F.transaction(s,F.settleVisit,()=>true));
  assert.equal(Sunlight.balance(loaded),Sunlight.balance(before)+7);
  assert.equal(loaded.sunlight.units,before.sunlight.units);
  assert.equal(loaded.firstDay.starter.complete,true);
  assert.equal(loaded.events.filter(e=>e.type==='starter-sunlight').length,1);
  assert.throws(()=>F.settleVisit(loaded),/서로 익숙해질/);
  waitToAfford(loaded,plant,60);
  const money=Sunlight.balance(loaded);
  const point=plant==='moss'?{x:.64,y:.52}:{x:.78,y:.73};
  F.layout(loaded,{[plant]:point},{purchase:true});
  assert.equal(Sunlight.balance(loaded),money-Sunlight.prices[plant]);
  const subsequent=R.arrive(loaded,'madi',F.personality,F.event);
  subsequent.ready=true;
  F.settleVisit(loaded);
  assert.equal(Sunlight.balance(loaded),money-Sunlight.prices[plant]);
  assert.equal(loaded.events.filter(e=>e.type==='starter-sunlight').length,1);
  F.valid(loaded);
 }
});

test('starter settlement caps the wallet and leaves the natural gain record intact',()=>{
 const s=F.firstGarden(0,{starterVisit:true}),R=F.Recruitment;
 R.startWaiting(s,'dico');
 const v=R.arrive(s,'dico',F.personality,F.event);
 v.ready=true;
 s.sunlight={balance:999998,units:23,gain:{id:s.individuals[0].id,tick:0,amount:1}};
 F.settleVisit(s);
 assert.equal(Sunlight.balance(s),999999);
 assert.equal(s.sunlight.units,23);
 assert.equal(s.sunlight.gain.amount,1);
 assert.equal(s.events.find(e=>e.type==='starter-sunlight').amount,1);
 F.valid(s);
});
