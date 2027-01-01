const {test}=require('node:test'),a=require('node:assert/strict');
const F=require('../../app/src/main/assets/web/engine'),P=F.WildPlants,C=F.FieldCraft;

test('live plants and inert items share one classification across galleries and placement',()=>{
 for(const [type,group] of Object.entries({
  'small-moss':'moss',mosslet:'moss',moss:'moss','moss-2':'moss',
  willow:'tree','cherry-1':'tree',reed:'leaf','bamboo-fern':'leaf',
  'creek-watermilfoil':'leaf','bamboo-decor-young-bamboo':'bamboo','meadow-decor-dense-grass':'leaf'
 }))a.equal(P.plantGroup(type),group,type);
 for(const type of ['rock','crevice','litter','log','dry-grass','broad-leaf','bamboo-segment','silvergrass-ear',
  'meadow-decor-dry-grass','bamboo-decor-moss-stone','creek-moss-log','meadow-decor-wall'])
  a.equal(P.plantGroup(type),null,type);
 for(const r of Object.values(C.RECIPES))if(F.finishedPrice(r.id)!=null)
  a.equal(P.plantGroup(r.result.type||r.id),null,r.id);
});
test('individual moss keeps its identity and age through transplant, stand move and storage',()=>{
 const s=F.create(0,18),moss=()=>P.list(s,'mosslet');
 for(const x of [.32,.4])C.add(s,'small-moss',{x,y:.4});
 const roots=moss();
 a.equal(roots.length,2);
 a.ok(P.groupable(roots[0])&&!P.samePlant(roots[0],P.list(s,'moss')[0]));
 a.throws(()=>P.place(s,roots[0].key,{x:.32,y:.5},true));
 P.place(s,roots[0].key,{x:.32,y:.5});
 P.moveStand(s,moss(),{x:.42,y:.5});
 a.deepEqual(moss().map(p=>[p.id,p.x,p.y]),[['nat-1',.42,.5],['nat-2',.5,.4]]);
 C.store(s,roots[0].id);
 a.equal(moss().length,1);
 C.move(s,roots[0].id,{x:.32,y:.4});
 a.equal(moss().length,2);
 a.equal(C.find(s,roots[0].id).plantedAt,0);
 F.valid(s);
});
test('finished placement charges the displayed price once, and never consumes materials',()=>{
 const s=F.create(0,18);
 s.sunlight.balance=18;s.testForestCredits=2;
 for(const x of [.32,.4])C.add(s,'small-moss',{x,y:.4});
 C.add(s,'boulder',{x:.55,y:.46});
 const snapshot=F.clone(s);
 const purchase=d=>F.buyFinished(d,'rock',{x:.4,y:.65},'rock-2');
 a.throws(()=>F.transaction(s,purchase,()=>false),/저장/);
 a.deepEqual(s,snapshot);
 a.throws(()=>F.buyFinished(s,'rock',{x:.4,y:.65},'rock-3'),/바뀌/);
 a.throws(()=>F.transaction(s,d=>F.buyFinished(d,'rock',{x:-50,y:-50}),()=>true));
 a.deepEqual(s,snapshot);
 const next=F.transaction(s,purchase,()=>true);
 a.equal(F.Sunlight.balance(next),18);a.equal(F.Credits.balance(next),0);
 a.ok(F.Objects.patch(next,'rock-2'));
 a.deepEqual(next.world.naturals,s.world.naturals);
 a.throws(()=>F.buyFinished(next,'rock',{x:.7,y:.65}),/숲/);
 F.valid(next);
});
test('finished goods respect discovery, tutorial and recipe exclusions',()=>{
 const s=F.create(0,18);
 a.deepEqual(['rock','spring','shelter'].map(F.finishedPrice),[2,3,4]);
 for(const r of Object.values(C.RECIPES)){
  if(F.finishedPrice(r.id)==null||['rock','spring','shelter'].includes(r.id))continue;
  a.equal(F.finishedPrice(r.id),Math.max(2,Math.ceil(r.price/5)),r.id);
 }
 for(const id of ['moss','litter','tree-shelter','meadow-wall','missing']){
  a.equal(F.finishedPrice(id),null,id);
  a.throws(()=>F.buyFinished(s,id,{x:.3,y:.4}));
 }
 a.throws(()=>F.buyFinished(s,'bamboo-platform',{x:.3,y:.4}),/지역/);
});
