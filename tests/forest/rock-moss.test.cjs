const {test}=require('node:test'),a=require('node:assert/strict');
const F=require('../../app/src/main/assets/web/engine');
const {FieldCraft:C,RockMoss:M}=F;
const garden=()=>{const s=F.create(0,23);s.started=true;s.sunlight.balance=100;s.worldTick=200;return s;};
const add=(s,x,type='round-stone')=>F.buyNatural(s,type,{x,y:.44});
test('six stone surfaces fill to their own limits and stay through winter and reload',()=>{
 const s=garden(),stones=[add(s,.40),add(s,.53,'slab'),add(s,.66,'boulder')];
 for(let i=0;i<500;i++)M.step(s);
 const max=[1,2,3,3,5,5];
 const ids=[...stones.map(p=>p.id),'rock','crevice','spring'];
 a.deepEqual(ids.map(id=>M.source(s,id).count),max);
 M.transplant(s,'spring',[{x:.36,y:.41},{x:.40,y:.45}]);
 s.worldTick=11200;a.equal(F.Environment.calendar(s).id,'winter');
 const saved=F.valid(F.migrate(F.clone(s)));
 for(let i=0;i<200;i++)M.step(saved);
 a.deepEqual(ids.map(id=>M.count(saved,id)),[1,2,3,3,5,3]);
 a.equal(C.stock(saved,'small-moss'),2);
});
test('mature neighbouring stone accelerates growth and keeps its moss while moved or stored',()=>{
 const s=garden(),p=add(s,.35),q=add(s,.47),base=F.clone(s);
 s.world.rockMoss={[p.id]:1};M.step(s);M.step(base);
 a.ok(s.world.rockMoss[q.id]>base.world.rockMoss[q.id]);
 C.store(s,p.id);a.equal(M.source(s,p.id),null);
 F.moveNatural(s,p.id,{x:.6,y:.5});a.equal(M.source(s,p.id).count,1);
 C.consume(s,[p.id]);a.equal(s.world.rockMoss[p.id],undefined);
});
test('rain helps growth and transplanted moss cannot be overdrafted, lost to failed saves or placed in water',()=>{
 const s=garden(),p=add(s,.46,'boulder'),dry=F.clone(s);
 Object.assign(s.weather,{kind:'rain',transition:0,intensity:35});
 M.step(s);M.step(dry);a.ok(s.world.rockMoss[p.id]>dry.world.rockMoss[p.id]);
 s.world.rockMoss[p.id]=1.25;
 const spot={x:.48,y:.44};
 a.throws(()=>M.transplant(s,p.id,[spot,spot]));
 a.throws(()=>M.transplant(s,p.id,[{x:-999,y:-999}]));
 a.throws(()=>F.transaction(s,n=>M.transplant(n,p.id,[spot]),()=>false));
 a.equal(C.stock(s,'small-moss'),0);a.equal(M.count(s,p.id),1);
 M.transplant(s,p.id,[spot]);a.equal(s.world.rockMoss[p.id],.25);
 a.throws(()=>M.transplant(s,p.id,[spot]));a.equal(C.stock(s,'small-moss'),1);
 s.world.rockMoss[p.id]=4;a.throws(()=>F.valid(s),/이끼 성장/);
});
test('the shower resumes after reload without replacing harvested tufts',()=>{
 let s=F.firstGarden(1,{discovery:true});s.started=true;
 const rocks=[.34,.42].map(x=>add(s,x,'boulder').id);
 F.craft(s,'crevice',rocks);
 for(let i=0;i<540&&!s.firstDay.starter.complete;i++){
  F.step(s);if(s.recruitment.visitor?.ready)F.settleVisit(s);
 }
 for(let i=0;i<15;i++)F.step(s);
 a.equal(M.count(s,'crevice'),2);a.equal(M.canPick(s),false);
 s=F.valid(F.migrate(F.clone(s)));const epoch=s.weather.rainEpoch;
 for(let i=0;i<20;i++)F.step(s);
 a.equal(s.weather.rainEpoch,epoch);a.equal(M.count(s,'crevice'),5);
 M.transplant(s,'crevice',[{x:.59,y:.45}]);s=F.valid(F.migrate(F.clone(s)));
 for(let i=0;i<30;i++)F.step(s);
 a.equal(M.count(s,'crevice'),4);
});
