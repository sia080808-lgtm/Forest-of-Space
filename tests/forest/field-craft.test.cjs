const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const web=path.resolve(__dirname,'../../app/src/main/assets/web');
const F=require(web+'/engine'),A=require(web+'/admin'),CN=require(web+'/creek-neighbors'),C=F.FieldCraft,W=F.World,T=F.Trees;
function forest(all=true){
 const s=F.create(0,341);s.started=true;s.environment.tutorialDone=true;s.sunlight.balance=400;
 if(all)for(const id of ['lakeshore','south','creek','meadow','lower'])A.run(F,s,'area',id,true);
 return s;
}
const commit=(s,change)=>F.transaction(s,change,()=>true);
const ground=(s,near)=>{
 for(let r=0;r<.6;r+=.03)for(let i=0;i<12;i++){
  const p={x:near.x+r*Math.cos(i*Math.PI/6),y:near.y+r*.6*Math.sin(i*Math.PI/6)};
  if(C.usable(s,p))return p;
 }
 throw Error('no ground');
};
function lay(s,needs,near){
 const ids=[];let i=0;
 for(const [type,n] of Object.entries(needs))for(let k=0;k<n;k++,i++)
  ids.push(F.buyNatural(s,type,{x:near.x+.02*(i%3-1),y:near.y+.012*(Math.floor(i/3)-1)}).id);
 return ids;
}
const recipe=id=>C.RECIPES[id].needs;
test('recipes use known naturals and existing art; no gathering, stock crafting or felling entry point',()=>{
 a.equal(Object.keys(C.RECIPES).length,28);a.ok(C.RECIPES['tree-shelter'].tree);
 for(const r of Object.values(C.RECIPES))for(const type of Object.keys(r.needs))a.ok(C.MATERIALS[type],type);
 for(const d of Object.values(C.MATERIALS)){
  a.ok(fs.existsSync(path.join(web,d.art)),d.art);a.ok(d.price>0&&d.sold.length);
  a.ok(d.frame[0]+d.frame[2]<=d.atlas[0]&&d.frame[1]+d.frame[3]<=d.atlas[1]);
 }
 for(const name of ['storeNatural','gatherSign','fellTree','fellPreview'])a.equal(F[name],undefined);
 a.equal(C.fill,undefined);a.equal(typeof C.store,'function');
});
test('buying and placing is one step: no spot or a bad spot costs nothing; a single natural stays as decoration',()=>{
 const s=forest(false),at=ground(s,{x:.8,y:.6}),before=s.sunlight.balance;
 a.throws(()=>F.buyNatural(s,'round-stone'),/놓을 자리/);
 a.throws(()=>F.buyNatural(s,'round-stone',{x:-9,y:-9}),/마른 땅/);
 a.throws(()=>F.buyNatural(s,'bamboo-segment',at),/아직 구할 수 없는/);
 a.equal(s.sunlight.balance,before);a.equal(s.world.naturals,undefined);
 const p=F.buyNatural(s,'round-stone',at);
 a.equal(s.sunlight.balance,before-2);a.deepEqual(C.candidates(s),[]);a.equal(p.stored,undefined);
 F.moveNatural(s,p.id,ground(s,{x:.9,y:.62}));a.equal(s.sunlight.balance,before-2);
 a.throws(()=>F.moveNatural(s,p.id,{x:-9,y:-9}),/마른 땅/);
 F.valid(s);F.valid(JSON.parse(JSON.stringify(s)));
});
test('stone bench: found on site, previewed with the exact stones, declined once, then built as one stored-and-movable product',()=>{
 const s=forest(),at=ground(s,{x:1.3,y:3.75}),paid=s.sunlight.balance;
 const ids=lay(s,recipe('meadow-stone-bench'),at),extra=F.buyNatural(s,'round-stone',{x:at.x+.5,y:at.y}).id;
 const spent=paid-s.sunlight.balance;
 const found=C.candidates(s).filter(c=>c.recipe==='meadow-stone-bench');
 a.equal(found.length,1);a.deepEqual([...found[0].ids].sort(),[...ids].sort());
 const before=JSON.stringify(s),view=F.craftPreview(s,found[0].recipe,found[0].ids);
 a.ok(view.ok,view.reason);a.equal(JSON.stringify(s),before);
 F.craftPass(s,found[0].key);
 a.equal(C.candidates(s).filter(c=>c.recipe==='meadow-stone-bench').length,0);
 a.equal(C.options(s,ids[0]).filter(c=>c.recipe==='meadow-stone-bench').length,1);
 F.valid(s);
 const made=F.craft(s,found[0].recipe,found[0].ids);
 a.equal(F.BambooDecor.typeOf(made.id),'meadow-decor-stone-bench');
 a.deepEqual(made.spot,view.spot);a.equal(paid-s.sunlight.balance,spent);
 a.deepEqual(C.items(s).map(p=>p.id),[extra]);a.equal(s.world.naturals.passed,undefined);
 a.throws(()=>F.craft(s,found[0].recipe,found[0].ids),/다시 확인/);
 F.storeObject(s,made.id);F.valid(s);
 a.ok(F.BambooDecor.records(s).find(p=>p.id===made.id).stored);a.equal(paid-s.sunlight.balance,spent);
});
test('moving a declined natural asks again, and a failed build keeps every natural',()=>{
 const s=forest(),at=ground(s,{x:1.3,y:3.75}),ids=lay(s,recipe('meadow-cairn'),at);
 const c=C.candidates(s).find(c=>c.recipe==='meadow-cairn');
 F.craftPass(s,c.key);F.moveNatural(s,ids[0],{x:at.x+.03,y:at.y+.02});
 a.equal(C.candidates(s).filter(c=>c.recipe==='meadow-cairn').length,1);
 const far=F.buyNatural(s,'round-stone',{x:at.x+.6,y:at.y}).id,before=JSON.stringify(s);
 a.equal(F.craftPreview(s,'meadow-cairn',[ids[0],ids[1],far]).ok,false);
 a.throws(()=>F.craft(s,'meadow-cairn',[ids[0],ids[1],far]),/가까이/);
 a.throws(()=>F.craft(s,'meadow-cairn',[ids[0],ids[1]]),/모자라요/);
 a.equal(JSON.stringify(s),before);
});
test('region-bound products are only offered and built in their region; reward-locked decor keeps its existing lock',()=>{
 const s=forest(),at=ground(s,{x:.8,y:.6}),ids=lay(s,recipe('meadow-cairn'),at);
 a.equal(C.candidates(s).some(c=>c.recipe==='meadow-cairn'),false);
 a.match(F.craftPreview(s,'meadow-cairn',ids).reason,/제 지역/);
 const rock=lay(s,recipe('meadow-sun-rock'),ground(s,{x:1.3,y:3.75})),before=JSON.stringify(s);
 a.equal(F.BambooDecor.unlocked(s,'meadow-decor-sun-rock'),false);
 a.match(F.craftPreview(s,'meadow-sun-rock',rock).reason,/해금 조건/);a.equal(JSON.stringify(s),before);
});
test('forest objects keep their own limits and functions: a crafted spring is a real spring copy',()=>{
 const s=forest(false),at=ground(s,{x:1.0,y:.75}),springs=F.Objects.springs(s).length;
 const made=F.craft(s,'spring',lay(s,recipe('spring'),at));
 a.equal(made.id,'spring-2');a.equal(F.Objects.springs(s).length,springs+1);F.valid(s);
});
test('first moss: five pieces land on the ground at once, once; built or bypassed, the gift is settled once and paid naturals stay',()=>{
 const s=F.firstGarden(1,{discovery:true,rockStart:false}),paid=s.sunlight.balance;
 a.ok(F.claimStarterMoss(s));a.equal(F.claimStarterMoss(s),false);
 const gifts=C.items(s).filter(p=>p.gift);a.equal(gifts.length,5);a.equal(s.sunlight.balance,paid);
 const again=JSON.parse(JSON.stringify(s));F.valid(again);a.equal(F.claimStarterMoss(again),false);
 const c=C.candidates(s).find(c=>c.recipe==='moss');a.ok(c);
 const built=commit(s,n=>F.craft(n,'moss',c.ids));
 a.ok(F.Objects.patch(built,'moss'));a.equal(built.sunlight.balance,paid);a.equal(C.items(built).length,0);
 a.equal(built.world.naturals.starter,2);a.equal(F.claimStarterMoss(built),false);
 s.sunlight.balance=10;const mine=C.add(s,'small-moss',ground(s,{x:1.0,y:.8})).id;
 const direct=commit(s,n=>F.layout(n,{moss:{x:.75,y:.62}},{purchase:true}));
 a.ok(F.Objects.patch(direct,'moss'));a.deepEqual(C.items(direct).map(p=>p.id),[mine]);a.equal(F.claimStarterMoss(direct),false);
 a.throws(()=>F.transaction(s,n=>F.layout(n,{moss:{x:.75,y:.62}},{purchase:true}),()=>false),/저장하지 못했어요/);
 a.equal(C.items(s).filter(p=>p.gift).length,5);
});
test('rising water: naturals laid before the rain stay valid, new ones cannot go into the flood, other purchases still work',()=>{
 const bank={x:.5,y:2.21};
 let s=forest();a.ok(C.fits(s,'twig',bank));
 s=commit(s,n=>F.buyNatural(n,'twig',bank));
 A.run(F,s,'weather','rain');
 for(let i=0;i<150&&!W.streamClosed(s);i++)F.step(s);
 a.ok(W.streamClosed(s)&&W.streamFlooded(s,bank));
 a.equal(C.fits(s,'twig',bank),false);a.throws(()=>F.buyNatural(s,'twig',bank),/마른 땅/);
 F.valid(JSON.parse(JSON.stringify(s)));
 const n=commit(s,x=>F.buyNatural(x,'twig',ground(x,{x:.8,y:.6})));
 a.equal(C.items(n).length,2);a.ok(C.find(n,C.items(s)[0].id));
});
test('stepping stones need five different slabs actually lying in the stream, and unlock nothing until confirmed',()=>{
 const s=forest(),bank={x:.5,y:2.21},regions=[...s.world.regions],before=W.streamCrossings(s).length;
 a.ok(!W.inStream(s,bank));
 const dry=Array.from({length:5},(_,i)=>F.buyNatural(s,'slab',{x:bank.x+.01*i,y:bank.y-.01*i}).id);
 a.equal(C.candidates(s).some(c=>c.recipe==='stream-crossing'),false);
 a.equal(F.craftPreview(s,'stream-crossing',dry).ok,false);
 a.equal(F.craftPreview(s,'stream-crossing',dry,{x:.5,y:2.25}).ok,false);
 const wet=[];
 for(let i=0;i<5;i++){
  const p={x:.5,y:2.23+i*.022};a.ok(W.inStream(s,p));
  wet.push(F.buyNatural(s,'slab',p).id);
  a.equal(W.streamCrossings(s).length,before);a.deepEqual(s.world.regions,regions);
  a.equal(C.candidates(s).some(c=>c.recipe==='stream-crossing'),i===4);
 }
 a.equal(F.craftPreview(s,'stream-crossing',[...wet.slice(0,4),dry[0]]).ok,false);
 a.equal(F.craftPreview(s,'stream-crossing',[wet[0],wet[0],wet[1],wet[2],wet[3]]).ok,false);
 const view=F.craftPreview(s,'stream-crossing',wet);a.ok(view.ok,view.reason);
 const next=commit(s,n=>F.craft(n,'stream-crossing',wet));
 a.equal(W.streamCrossings(next).length,before+1);a.equal(C.items(next).length,5);F.valid(next);
});
function withTree(wantFit=true){
 let s=forest();s.shelters.unlocked=true;
 const around=[[-.1,.04,'round-stone'],[.1,.04,'round-stone'],[-.06,.07,'dry-grass'],[.06,.07,'dry-grass']];
 // 기존 배치 규칙(입구 겹침, 숲 가장자리)에 걸리지 않는 나무를 고른다. 걸리는 나무는 아래 거절 검사에서 따로 본다.
 for(const tree of T.active(s).filter(t=>T.stage(t)===2&&around.every(([dx,dy])=>C.usable(s,{x:t.x+dx,y:t.y+dy})))){
  const t=F.clone(s),ids=around.map(([dx,dy,type])=>F.buyNatural(t,type,{x:tree.x+dx,y:tree.y+dy}).id);
  if(wantFit===F.craftPreview(t,'tree-shelter',ids,null,tree.id).ok)return {s:t,tree:T.active(t).find(q=>q.id===tree.id),ids};
 }
 throw Error('no such tree');
}
test('a grown tree of any origin becomes a shelter on its own root spot: nothing happens until confirmed, and only the shelter remains',()=>{
 const {s,tree,ids}=withTree(),trees=T.active(s).length,shelters=s.shelters.facilities.length,paid=s.sunlight.balance;
 a.equal(tree.growthAge,undefined);
 const c=C.candidates(s).find(c=>c.recipe==='tree-shelter');
 a.ok(c);a.equal(c.treeId,tree.id);a.deepEqual(c.spot,{x:tree.x,y:tree.y});a.deepEqual([...c.ids].sort(),[...ids].sort());a.ok(c.key.endsWith(':'+tree.id));
 a.equal(T.active(s).length,trees);
 const before=JSON.stringify(s),view=F.craftPreview(s,c.recipe,c.ids,c.spot,c.treeId);
 a.equal(JSON.stringify(s),before);
 a.ok(view.ok,view.reason);
 a.equal(view.tree.id,tree.id);a.ok(view.tree.cover.shade>0);a.deepEqual(view.spot,{x:tree.x,y:tree.y});
 a.equal(F.craftPreview(s,c.recipe,c.ids,c.spot).ok,false);
 a.equal(F.craftPreview(s,c.recipe,c.ids,c.spot,'cherry-19').ok,false);
 a.throws(()=>F.transaction(s,n=>F.craft(n,c.recipe,c.ids,c.spot,c.treeId),()=>false),/저장하지 못했어요/);
 a.equal(JSON.stringify(s),before);
 F.craftPass(s,c.key);a.equal(C.candidates(s).some(q=>q.recipe==='tree-shelter'),false);a.equal(C.options(s,ids[0]).some(q=>q.treeId===tree.id),true);
 const next=commit(s,n=>F.craft(n,c.recipe,c.ids,c.spot,c.treeId));
 a.equal(T.all(next).some(t=>t.id===tree.id),false);a.equal(T.active(next).length,trees-1);
 a.equal(next.shelters.facilities.length,shelters+1);
 const built=next.shelters.facilities.at(-1);a.equal(built.x,tree.x);a.equal(built.y,tree.y);
 a.equal(C.items(next).length,0);a.equal(next.sunlight.balance,paid);a.equal(T.effects(next,{x:tree.x,y:tree.y+.05}).shade<T.effects(s,{x:tree.x,y:tree.y+.05}).shade,true);
 a.throws(()=>F.craft(next,c.recipe,c.ids,c.spot,c.treeId));
 F.valid(next);F.valid(F.migrate(F.clone(next)));
});
test('a tree with a perching friend or still growing is refused with everything kept; naturals alone never convert a tree',()=>{
 const {s,tree,ids}=withTree();
 tree.growthAge=T.YOUNG_AGE;
 a.equal(C.candidates(s).some(c=>c.recipe==='tree-shelter'),false);
 a.match(F.craftPreview(s,'tree-shelter',ids,null,tree.id).reason,/다 자란 나무/);
 delete tree.growthAge;
 const friend=s.individuals.find(p=>p.active);friend.perchTree=tree.id;
 const before=JSON.stringify(s),view=F.craftPreview(s,'tree-shelter',ids,null,tree.id);
 a.equal(view.ok,false);a.equal(JSON.stringify(s),before);a.ok(T.active(s).some(t=>t.id===tree.id));
});
test('between two grown trees the player is shown each tree separately and only the chosen one goes',()=>{
 let s=forest();s.shelters.unlocked=true;
 const trees=T.active(s).filter(t=>T.stage(t)===2);let pair=null;
 for(const p of trees)for(const q of trees)if(p!==q&&!pair&&C.distance(p,q)<C.TREE_REACH*1.6)pair=[p,q];
 if(!pair){
  const p=trees[0];
  s.world.trees.push({...p,id:T.nextId(s,T.kind(p.id)),x:p.x+.2,y:p.y});pair=[p,s.world.trees.at(-1)];
 }
 const mid={x:(pair[0].x+pair[1].x)/2,y:(pair[0].y+pair[1].y)/2+.03};
 const ids=[[-.03,0,'round-stone'],[.03,0,'round-stone'],[-.015,.02,'dry-grass'],[.015,.02,'dry-grass']]
  .map(([dx,dy,type])=>C.add(s,type,{x:mid.x+dx,y:mid.y+dy}).id);
 const shown=C.options(s,ids[0]).filter(c=>c.recipe==='tree-shelter');
 a.deepEqual(shown.map(c=>c.treeId).sort(),pair.map(t=>t.id).sort());
 a.equal(new Set(shown.map(c=>c.key)).size,2);
 a.equal(C.candidates(s).filter(c=>c.recipe==='tree-shelter').length,1);
});
test('fallen bamboo is used where it lies: it stands in for two segments once, keeps its compost and is never harvested',()=>{
 const UI=require(web+'/forest-signs'),R=require(web+'/after-rain'),B=F.BambooGrove;
 const s=forest();B.cycleStep(s,()=>F.bambooFootprints(s));
 const stem=B.stems(s).find(o=>o.a==='bamboo-single.webp'),standing=B.stems(s).length;
 s.world.bambooCycle.dry=[stem.id];B.fallDryCulm(s,stem.id);
 const row=()=>UI.collect(F,s,R).rows.find(r=>r.kind==='wood');
 const before=JSON.stringify(s);a.equal(row().usable,true);a.equal(JSON.stringify(s),before);
 const site=C.sites(s)[0],at=ground(s,site);
 a.ok(C.distance(at,site)<C.REACH,'open ground beside the fallen culm');
 const twig=F.buyNatural(s,'twig',at).id;
 const c=C.candidates(s).find(c=>c.recipe==='bamboo-chime');
 a.ok(c);a.deepEqual(c.ids,[twig]);a.deepEqual(c.sites,[site.id]);
 const view=F.craftPreview(s,c.recipe,c.ids);
 if(view.ok){
  const log=JSON.stringify(s.world.bambooCycle.fallen);
  F.craft(s,c.recipe,c.ids);
  a.equal(JSON.stringify(s.world.bambooCycle.fallen),log);a.equal(B.stems(s).length,standing);
  a.deepEqual(s.world.naturals.used,[site.id]);a.equal(row().usable,false);a.equal(C.items(s).length,0);
  F.buyNatural(s,'twig',at);a.equal(C.candidates(s).some(c=>c.recipe==='bamboo-chime'),false);
  F.valid(s);
 }else a.match(view.reason,/해금 조건|간격|마른 땅/);
 s.worldTick+=3700;a.equal(C.sites(s).length,0);
});
test('shop data lists only naturals whose region is open',()=>{
 const s=forest(false),types=F.naturalShop(s).map(p=>p.type);
 a.ok(types.includes('round-stone'));a.equal(types.includes('bamboo-segment'),false);a.equal(types.includes('silvergrass-ear'),false);
 a.ok(F.naturalShop(forest()).some(p=>p.type==='bamboo-segment'&&p.makes.includes('bamboo-platform')));
 a.equal(F.naturalShop(s)[0].stored,undefined);
});
test('old saves without naturals stay valid and bad records are rejected',()=>{
 const s=forest(false);a.equal(s.world.naturals,undefined);F.valid(s);
 const p=F.buyNatural(s,'twig',ground(s,{x:.8,y:.6}));
 for(const bad of [{...p,type:'gold'},{...p,id:'nat-9'},{...p,x:NaN},{...p,gift:true}]){
  const t=JSON.parse(JSON.stringify(s));t.world.naturals.items=[bad];a.throws(()=>F.valid(t),/자연물 기록/);
 }
 const t=JSON.parse(JSON.stringify(s));t.world.naturals.passed=['meadow-cairn:nat-7'];a.throws(()=>F.valid(t),/자연물 기록/);
});
test('a tree whose spot cannot hold a shelter is refused in place: no other tree or spot is picked and everything stays',()=>{
 const {s,tree,ids}=withTree(false),before=JSON.stringify(s);
 const view=F.craftPreview(s,'tree-shelter',ids,null,tree.id);
 a.equal(view.ok,false);a.ok(view.reason);a.equal(view.treeId,tree.id);
 a.throws(()=>commit(s,n=>F.craft(n,'tree-shelter',ids,null,tree.id)));
 a.equal(JSON.stringify(s),before);
});
function creekForest(){
 const s=F.create(1,341);s.started=true;s.environment.tutorialDone=true;s.sunlight.balance=400;
 for(const id of ['lakeshore','south','creek','meadow','lower'])A.run(F,s,'area',id,true);
 return s;
}
const CREEK={
 'creek-moss-log':[['log',.23337,1.99706],['small-moss',.12687,2.03334],['small-moss',.12687,1.96078]],
 'creek-riffle-stone':[['boulder',.2,2.0],['round-stone',.14,2.03],['round-stone',.14,1.97],['round-stone',.26,2.03]],
 'creek-bank-seat':[['slab',.2,2.0],['round-stone',.14,2.03],['round-stone',.14,1.97]]
};
for(const [id,layout] of Object.entries(CREEK))test(id+': offered on the creek bank, previewed, built once and restored from a save',()=>{
 const s=creekForest();
 a.equal(W.regionAt(s,{x:layout[0][1],y:layout[0][2]}),'south');
 const ids=layout.map(([type,x,y])=>C.add(s,type,{x,y}).id);
 const c=C.candidates(s).find(c=>c.recipe===id);
 a.ok(c,'candidate');a.deepEqual([...c.ids].sort(),[...ids].sort());
 a.ok(C.options(s,ids[0]).some(o=>o.key===c.key));
 const view=F.craftPreview(s,c.recipe,c.ids);a.ok(view.ok,view.reason);
 const next=commit(s,n=>F.craft(n,c.recipe,c.ids));
 a.equal(CN.kind(view.id),id);a.ok(CN.at(next,view.id));a.equal(C.items(next).length,0);
 const back=F.migrate(JSON.parse(JSON.stringify(next)));F.valid(back);a.ok(CN.at(back,view.id));
 a.throws(()=>F.craft(next,c.recipe,c.ids));
});
test('creek-only products are refused away from the bank and before the creek opens; the south forest as a whole is not allowed',()=>{
 const s=creekForest(),far=ground(s,{x:1.5,y:1.5});
 a.equal(W.regionAt(s,far),'south');a.equal(CN.nearBank(s,far),false);
 const ids=[['slab',0,0],['round-stone',-.04,.02],['round-stone',.04,.02]].map(([type,dx,dy])=>C.add(s,type,{x:far.x+dx,y:far.y+dy}).id);
 a.equal(C.candidates(s).some(c=>c.recipe==='creek-bank-seat'),false);
 a.match(F.craftPreview(s,'creek-bank-seat',ids).reason,/제 지역/);
 const shut=F.create(1,341);shut.started=true;shut.sunlight.balance=400;
 for(const id of ['lakeshore','south'])A.run(F,shut,'area',id,true);
 a.equal(W.areaOpen(shut,'creek'),false);
 const at=ground(shut,{x:1.5,y:1.5});
 const more=[['slab',0,0],['round-stone',-.04,.02],['round-stone',.04,.02]].map(([type,dx,dy])=>C.add(shut,type,{x:at.x+dx,y:at.y+dy}).id);
 a.equal(C.candidates(shut).some(c=>c.recipe.startsWith('creek-')),false);
 a.equal(F.craftPreview(shut,'creek-bank-seat',more).ok,false);
});
test('what is offered can be built: suggestions, options and the build use one distance rule, and a failed bunch does not hide a good one beside it',()=>{
 const s=F.firstGarden(1,{discovery:true,rockStart:false});s.sunlight.balance=100;
 const xs=[.50,.32,.66,.67,.68],ids=xs.map(x=>C.add(s,'small-moss',{x,y:.4}).id);
 a.equal(F.craftPreview(s,'moss',ids).ok,false);
 a.equal(C.candidates(s).some(c=>c.recipe==='moss'),false);
 for(const id of ids)a.equal(C.options(s,id).some(c=>c.recipe==='moss'),false);
 const more=[.62,.64].map(x=>C.add(s,'small-moss',{x,y:.41}).id);
 const found=C.candidates(s).filter(c=>c.recipe==='moss');
 a.equal(found.length,1);a.ok(more.every(id=>found[0].ids.includes(id)));a.equal(found[0].ids.includes(ids[1]),false);
 for(const c of [...C.candidates(s),...ids.concat(more).flatMap(id=>C.options(s,id))]){
  const view=F.craftPreview(s,c.recipe,c.ids,c.treeId?c.spot:undefined,c.treeId);
  a.ok(view.ok||!/가까이|모자라요|제 지역|섞였어요/.test(view.reason),c.recipe+' '+view.reason);
 }
});
test('with fallen bamboo, the suggestion, preview and confirmation name the same site',()=>{
 const B=F.BambooGrove,s=forest();B.cycleStep(s,()=>F.bambooFootprints(s));
 const stem=B.stems(s).find(o=>o.a==='bamboo-single.webp');
 s.world.bambooCycle.dry=[stem.id];B.fallDryCulm(s,stem.id);
 const site=C.sites(s)[0],at=ground(s,site),twig=F.buyNatural(s,'twig',at).id;
 const c=C.candidates(s).find(c=>c.sites);a.ok(c);
 const view=F.craftPreview(s,c.recipe,c.ids);
 a.deepEqual(view.sites,c.sites);a.deepEqual(C.plan(s,c.recipe,c.ids).sites,c.sites);
 a.deepEqual(C.options(s,twig).find(o=>o.key===c.key).sites,c.sites);
 if(view.ok){const next=commit(s,n=>F.craft(n,c.recipe,c.ids));a.deepEqual(next.world.naturals.used,c.sites);}
});
test('stored naturals survive reload but cannot be offered, consumed or spent remotely',()=>{
 const s=forest(),ids=lay(s,recipe('rock'),{x:.63,y:.46}),before=s.sunlight.balance;
 const o=C.candidates(s).find(q=>q.recipe==='rock');a.ok(o);
 F.craftPass(s,o.key);C.store(s,ids[0]);
 const t=F.migrate(F.clone(s)),p=C.find(t,ids[0]);F.valid(t);
 a.equal(p.stored,true);a.equal(C.items(t).length,3);a.equal(C.placed(t).length,2);
 a.equal(C.options(t,ids[0]).length,0);a.equal(C.candidates(t).length,0);
 a.equal(F.craftPreview(t,'rock',ids).ok,false);
 a.throws(()=>C.consume(t,ids));a.throws(()=>F.craftPass(t,o.key));
 a.throws(()=>C.store(t,p.id));a.throws(()=>F.moveNatural(t,p.id,{x:-9,y:-9}));a.equal(p.stored,true);
 F.moveNatural(t,p.id,{x:p.x,y:p.y});a.equal(p.stored,undefined);
 a.equal(C.candidates(t)[0].key,o.key);a.equal(t.sunlight.balance,before);F.valid(t);
});

test('small stone lantern requires its dusk discovery, then crafts without spending credits',()=>{
 const s=forest(),at=ground(s,{x:1.53,y:-.7}),key='bamboo-lantern',D=F.BambooDecor,E=F.Environment;
 const ids=lay(s,recipe(key),at);
 a.ok(!C.candidates(s).some(c=>c.recipe===key));
 a.throws(()=>F.craft(s,key,ids),/발견/);
 s.testForestCredits=10;
 a.throws(()=>F.buyFinished(s,key,at),/발견/);
 s.worldTick=E.TIME_START.dusk+1;
 D.observe(s,{x:1.1,y:-1.24},()=>false,E,F.BambooLife,F.event);
 a.equal(D.records(s).filter(p=>p.stored).length,1);
 a.deepEqual(C.candidates(s).map(c=>c.recipe),[key]);
 const view=F.craftPreview(s,key,ids);a.ok(view.ok,view.reason);
 const made=F.craft(s,key,ids);
 a.equal(D.typeOf(made.id),D.LAMP);a.equal(s.testForestCredits,10);
 a.ok(ids.every(id=>!C.find(s,id)));a.throws(()=>F.craft(s,key,ids));
 a.equal(D.lampWarmth(s,made.spot,E),6);
 a.equal(D.lampWarmth(s,{...made.spot,x:made.spot.x+.19},E),0);
 F.storeObject(s,made.id);
 a.equal(D.lampWarmth(s,made.spot,E),0);
 F.valid(s);
});
