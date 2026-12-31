const {test}=require('node:test'),a=require('node:assert/strict');
const web=require('node:path').resolve(__dirname,'../../app/src/main/assets/web');
const F=require(web+'/engine'),A=require(web+'/admin'),W=F.World,P=F.WildPlants,C=F.FieldCraft;
function garden(){
 const s=F.create(0,341);
 for(const id of W.ADMIN_AREAS)A.run(F,s,'area',id,true);
 s.started=true;s.worldTick=5600;s.environment.calendar.start=0;s.sunlight.balance=400;
 W.fillLake(s);F.BambooGrove.spawnShoots(s);return s;
}
const change=(s,fn)=>F.transaction(s,fn,()=>true);
test('retired shop items survive upgrades in place and in storage, including saplings and old materials',()=>{
 const s=garden(),w=s.world;delete w.wildPlants;
 const parents=F.Trees.all(s).map(t=>t.id);
 w.trees.push({id:'cherry-6',x:.64,y:.77,growthAge:3600},{id:'cherry-7',x:.5,y:1.5,growthAge:40,stored:true},
  {id:'cherry-8',x:1.65,y:1.58,growthAge:42,origin:'squirrel'});
 w.meadowDecor??={items:[],unlocked:{}};
 const item=(name,n=1)=>({id:'meadow-decor-'+name+'-'+n,x:1.27,y:3.73,flip:true});
 w.meadowDecor.items.push(item('dry-grass'),{...item('dry-grass',2),stored:true},item('dense-grass'),item('thatch-shelter'));
 w.naturals={seq:3,items:['dry-grass','silvergrass-ear','small-moss'].map((type,i)=>({id:'nat-'+(i+1),type,x:.5,y:.4}))};
 w.silvergrassPlants=[{id:'silvergrass-1',x:1.3,y:3.85,growthStart:100}];
 w.bambooFerns.push({id:'bamboo-fern-1',flip:false,x:.7,y:-.58,growthAge:0});
 w.reeds.push({id:'reed-1',x:1.651,y:.374,age:0});
 w.creekDecor=[{id:'creek-touch-me-not-1',x:.61,side:-1,plantedAt:123}];
 const v=F.migrate(s);F.valid(v);
 a.deepEqual(F.Trees.all(v).map(t=>t.id),[...parents,'cherry-6','cherry-7','cherry-8']);
 a.equal(C.stock(v,'dry-grass'),3);a.equal(C.stock(v,'silvergrass-ear'),1);a.equal(C.sold(v,'silvergrass-ear'),false);a.equal(C.stock(v,'small-moss'),1);
 a.ok(C.items(v).some(t=>t.stored&&t.flip&&t.type==='dry-grass'));
 a.ok(v.world.meadowDecor.items.some(t=>t.id===item('thatch-shelter').id));
 a.ok(v.world.meadowDecor.items.some(t=>t.id===item('dense-grass').id));
 a.ok(!v.world.meadowDecor.items.some(t=>t.id===item('dry-grass').id));
 a.ok(F.Trees.stored(v).some(t=>t.id==='cherry-7'));
 a.equal(v.world.creekDecor.length,1);a.equal(v.world.bambooFerns.length,27);a.equal(v.world.reeds.length,5);
 a.equal(F.Silvergrass.plants(v).length,1);a.equal(v.sunlight.balance,s.sunlight.balance);
 const d=F.BambooDecor.spec('meadow-decor-dry-grass');
 for(const k of ['art','frame','atlas','width'])a.deepEqual(C.spec('dry-grass')[k],d[k]);
 a.deepEqual(F.migrate(v).world.naturals,v.world.naturals);
});
test('a dry meadow pile supplies the roof once, keeps compost, and leaves platform as a separate choice',()=>{
 const s=garden(),L=F.Litter,r='meadow-thatch-shelter';
 const lay=()=>['log','twig','twig'].map((t,i)=>F.buyNatural(s,t,{x:1.22+.05*i,y:3.73}).id);
 const ids=lay(),check=()=>F.craftPreview(s,r,ids);
 a.equal(check().ok,false);a.ok(C.candidates(s).some(o=>o.recipe==='meadow-wood-platform'));
 const sector=Array.from({length:500},(_,i)=>i).find(i=>L.meadowSector(i)&&L.open(s,i));
 for(let i=0;i<5;i++)L.land(s,sector,{x:1.4,y:3.73},L.SILVER.kind);
 const pile=L.piles(s)[0];pile.O=2;a.equal(check().ok,false);pile.O=5;
 a.ok(check().ok);a.ok(C.candidates(s).some(o=>o.recipe===r));
 a.ok(F.craft(s,r,ids).id.startsWith('meadow-decor-thatch-shelter-'));
 a.equal(L.piles(s)[0].O,5);a.equal(C.items(s).length,0);a.equal(F.craftPreview(s,r,lay()).ok,false);
 F.valid(F.migrate(s));
});
test('move and divide across unlocked regions for free, then reload without erasing the new roots',()=>{
 const s=garden(),items=P.list(s);
 const points={tree:[.16,1.285],moss:[1.006,.397],south:[3.141,1.26],reed:[1.651,.374],
  lily:[2.3747,.8782],duck:[1.7,.485],flower:[.37675,2.05335],waterleaf:[1.11122,2.4771],
  grass:[1.27,3.73],fern:[.70873,-.547],shoot:[1.7837,-.6269],bamboo:[1.1453,-3.2494]};
 for(const [kind,[x,y]] of Object.entries(points)){
  const canSplit=!['tree','moss','shoot'].includes(kind);
  const q=items.find(t=>t.kind===kind&&(!canSplit||!t.reason));a.ok(q,kind);
  for(const split of canSplit?[false,true]:[false]){
   let end;
   const output=change(s,n=>{end=P.place(n,q.key,{x,y},split);});
   const v=F.migrate(output);F.valid(v);a.equal(v.sunlight.balance,s.sunlight.balance);
   const list=P.list(v,kind);
   a.ok(list.some(t=>F.Space.distance(t,end)<.015),kind);
   const parent=list.find(t=>t.key===q.key);
   if(split){a.ok(parent&&parent.reason,kind);a.ok(F.Space.distance(q,parent)<.001,kind);}
   else if(q.wild)a.equal(parent,undefined,kind);
  }
 }
 a.deepEqual(s.world.wildPlants,{version:1});
});
test('winter allows a move but forbids division, and an unsuccessful write leaves the original intact',()=>{
 const s=garden();s.worldTick=10900;
 const q=P.list(s,'south')[0];a.match(q.reason,/겨울/);
 a.throws(()=>change(s,n=>P.place(n,q.key,{x:3.141,y:1.26},true)),/겨울/);
 a.throws(()=>F.transaction(s,n=>P.place(n,q.key,{x:3.141,y:1.26}),()=>false),/저장/);
 a.deepEqual(P.list(s,'south')[0],q);
});
test('southern ferns can move and divide on both dry banks and open meadow soil, but not in water',()=>{
 const s=garden(),q=P.list(s,'south').find(p=>!p.reason);
 const near={x:.75,y:2.30},water={x:.75,y:2.36},across={x:2.89,y:2.66};
 a.ok(W.inStream(s,water));
 for(const split of [false,true]){
  a.throws(()=>change(s,n=>P.place(n,q.key,water,split)));
  for(const p of [{x:1,y:W.SOUTH_STREAM.end},{x:1,y:3.5}]){
   const t=F.migrate(change(s,n=>P.place(n,q.key,p,split)));
   a.ok(P.list(t,'south').some(r=>F.Space.distance(r,p)===0));
  }
 }
 const moved=change(s,n=>P.place(n,q.key,near));
 const after=change(moved,n=>P.place(n,q.key,across,true));
 const v=F.migrate(F.clone(after));F.valid(v);
 const root=id=>F.SouthFerns.active(v).find(t=>t.id===id);
 a.equal(F.Space.distance(root(q.id),near),0);
 a.equal(F.Space.distance(root('sf-div-1'),across),0);
 a.equal(root('sf-div-1').growth,.5);a.equal(root(q.id).growth,.5);
 v.worldTick+=3*F.Environment.DAY_SECONDS;
 a.equal(root('sf-div-1').growth,1);
 a.equal(P.list(v,'south').find(p=>p.key===q.key).reason,'');
});
test('closing the creek hides transplanted ferns and prevents placing new ones there until reopening',()=>{
 const s=garden(),q=P.list(s,'south')[0],bank={x:2.89,y:2.66};
 const v=change(s,n=>P.place(n,q.key,bank));
 A.run(F,v,'area','creek',false);
 a.ok(!P.list(v,'south').some(p=>p.key===q.key));
 const other=P.list(v,'south')[0];
 a.throws(()=>change(v,n=>P.place(n,other.key,bank)));
 const loaded=F.migrate(F.clone(v));F.valid(loaded);
 A.run(F,loaded,'area','creek',true);
 a.equal(F.Space.distance(P.list(loaded,'south').find(p=>p.key===q.key),bank),0);
});
test('cutting a single plant persists for each habitat without paying out or affecting the original save',()=>{
 const s=garden(),items=P.list(s),before=F.clone(s);
 for(const kind of ['south','fern','reed','flower','waterleaf','lily','duck','grass','tree','bamboo','shoot']){
  const q=items.find(p=>p.kind===kind);
  const v=F.migrate(change(s,n=>P.cut(n,q)));F.valid(v);
  const roots=P.list(v,kind);
  a.equal(roots.some(p=>p.key===q.key),false,kind);
  a.equal(roots.length,items.filter(p=>p.kind===kind).length-1,kind);
  a.equal(v.sunlight.balance,s.sunlight.balance);
  a.throws(()=>change(v,n=>P.cut(n,q)),/다시 골라/);
 }
 a.throws(()=>change(s,n=>P.cut(n,items.find(p=>p.kind==='moss'))),/기본 이끼/);
 a.throws(()=>F.transaction(s,n=>P.cut(n,items.find(p=>p.kind==='south')),()=>false),/저장/);
 a.deepEqual(s,before);
});
test('cutting divided ferns releases their slots, keeps siblings and never restores a cut mother',()=>{
 let s=garden();
 const fern=id=>P.list(s,'south').find(p=>p.id===id);
 const [mother,second,third]=P.list(s,'south').filter(p=>!p.reason);
 const split=(q,x)=>{s=change(s,n=>P.place(n,q.key,{x,y:2.91},true));};
 split(mother,.2);split(second,.75);
 s=change(s,n=>P.cut(n,fern('sf-div-1')));
 split(third,1.12);
 a.equal(fern('sf-div-2').x,.75);a.equal(fern('sf-div-1').x,1.12);
 a.throws(()=>change(s,n=>P.cut(n,{...third,x:0})),/다시 골라/);
 s=F.migrate(change(s,n=>P.cut(n,second)));F.valid(s);
 a.ok(!fern(second.id));a.equal(fern('sf-div-2').x,.75);
});
test('removing a planted grass clump leaves the other IDs stable and makes its slot available',()=>{
 const s=garden(),G=F.Silvergrass,cal=F.Environment.calendar(s);
 for(const x of [1.27,1.62])G.place(s,{x,y:3.73},cal);
 const q=P.list(s,'grass').find(p=>p.id==='silvergrass-1');
 const v=change(s,n=>P.cut(n,q));
 a.equal(G.plants(v)[0].id,'silvergrass-2');
 G.place(v,{x:1.27,y:3.73},cal);F.valid(v);
 a.equal(G.plants(v)[1].id,'silvergrass-1');
});

test('only wilted fronds yield one leaf per root, keep the crown and recover after a day',()=>{
 const S=F.SouthFerns,L=F.Litter,B=W.BambooFerns,Cards=require(web+'/object-cards');
 for(const [kind,id,key] of [['wood','mf-0',300],['south','sf-60',60],['south','sf-bank-94',94],['fern','bamboo-fern-45']]){
  const s=garden(),find=v=>P.list(v,kind).find(p=>p.id===id),src=find(s);
  if(kind==='fern'){
   const b=B.all(s).find(p=>p.id===id);b.growthAge=B.dryAge(b)+1;
  }else{
   const row=S.record(s,src,B.dryAge({id:'bamboo-fern-'+key})+1);
   if(kind==='wood')s.world.wildPlants.mossFerns={[id]:{...row,from:src.from}};
   else (s.world.southFerns??={})[id]=row;
  }
  s.layoutRevision++;
  const q=find(s);a.equal(q.stage,3,id);a.match(Cards.render(s,id),/trim-fern/);
  a.throws(()=>change(s,n=>P.place(n,q.key,{x:.2,y:1.68},true)),/시든/);
  const before=F.clone(s);
  a.throws(()=>F.transaction(s,n=>P.trim(n,q),()=>false),/저장/);a.deepEqual(s,before);
  const v=F.migrate(change(s,n=>P.trim(n,q)));F.valid(v);
  a.equal(L.floor(v)-L.floor(s),1,id);a.equal(v.objects.ledger.leafInput-s.objects.ledger.leafInput,1);
  a.equal(find(v).stage,4);a.equal(F.Space.distance(find(v),q),0);
  a.throws(()=>change(v,n=>P.trim(n,q)),/시든/);
  for(let i=0;i<F.Environment.DAY_SECONDS;i++){v.worldTick++;if(kind==='fern')B.grow(v,undefined,{wet:false,hot:false});}
  a.equal(find(v).stage,0,id);a.equal(F.Space.distance(find(v),q),0);F.valid(v);
 }
});
test('wet and dry days, a sheltered bank, winter and spring all affect the fern clock',()=>{
 const s=garden(),S=F.SouthFerns,B=W.BambooFerns,D=F.Environment.DAY_SECONDS,p=S.sites[1];
 const row=S.record(s,p);
 s.worldTick+=D;
 const c=S.season(s),age=(clock,r=row,bank=false)=>S.life(s,p,r,clock,bank).age;
 a.equal(age(c),D);a.equal(age({...c,wet:600}),1800);
 const mature={...row,age:3*D};
 a.ok(age({...c,hot:400},mature)>age(c,mature));
 a.ok(age(c,mature,true)<age(c,mature));
 const old={x:p.x,y:p.y,start:s.worldTick-D};
 a.equal(S.life(s,p,old).stage,2);
 s.worldTick=10801;B.grow(s);a.equal(B.stage(B.all(s)[0]),5);
 a.ok(P.list(s,'south').every(q=>q.stage===5&&q.reason));
 s.worldTick=14401;B.grow(s);a.equal(B.stage(B.all(s)[0]),4);
 s.worldTick+=500;
 a.ok(P.list(s,'south').every(q=>q.stage===0));F.valid(s);
});
test('transplants preserve age, divisions start small and a planted bamboo fern never drifts at renewal',()=>{
 const s=garden(),B=W.BambooFerns,p=P.list(s,'fern').find(q=>!q.reason);
 const v=change(s,n=>P.place(n,p.key,{x:.70873,y:-.547}));
 const f=B.all(v).find(t=>t.id===p.id),at={x:f.x,y:f.y};
 a.ok(f.planted);
 f.growthAge=B.dryAge(f)+B.drySpan(f)-1;
 B.grow(v);a.equal(B.stage(f),4);a.equal(F.Space.distance(f,at),0);
 const q=P.list(s,'wood').find(t=>!t.reason);
 const divided=change(s,n=>P.place(n,q.key,{x:.32,y:.61},true));
 const child=P.list(divided,'wood').find(t=>t.id==='mf-11');
 a.equal(child.stage,1);a.equal(P.list(divided,'wood').find(t=>t.id===q.id).stage,1);a.ok(child.reason);
 const cut=change(divided,n=>P.cut(n,q));F.valid(F.migrate(cut));
 a.ok(P.list(cut,'wood').some(t=>t.key===child.key));
});

test('legacy bamboo transplants stay rooted after reload while native crowns still disperse',()=>{
 const s=garden(),B=W.BambooFerns;
 delete s.world.fernClimate;
 const [moved,native]=B.all(s);
 delete moved.planted;delete native.planted;
 moved.x+=.005;
 const saved=F.migrate(s),[p,q]=B.all(saved);
 a.equal(p.planted,true);a.ok(!q.planted);
 for(const f of [p,q])f.growthAge=B.dryAge(f)+B.drySpan(f)-1;
 B.grow(saved);
 a.equal(p.x,moved.x);a.equal(p.y,moved.y);
 a.ok(F.Space.distance(q,native)>.1);
 F.valid(saved);
});

test('spent fronds feed the original ground once, including after reloading just before or after renewal',()=>{
 const B=W.BambooFerns,S=F.SouthFerns,L=F.Litter,Cards=require(web+'/object-cards');
 for(const [kind,id,key] of [['wood','mf-0',300],['south','sf-60',60],['south','sf-bank-94',94],['fern','bamboo-fern-45',45]]){
  const s=garden(),find=v=>P.list(v,kind).find(p=>p.id===id),p=find(s);
  const ref={id:'bamboo-fern-'+key},age=B.dryAge(ref)+B.drySpan(ref)-1;
  if(kind==='wood')s.world.wildPlants.mossFerns={[id]:{...S.record(s,p,age),from:p.from}};
  if(kind==='south')s.world.southFerns={[id]:S.record(s,p,age)};
  if(kind==='fern')B.all(s).find(b=>b.id===id).growthAge=age;
  s.layoutRevision++;
  const t=F.migrate(s),u=L.compost(t),input=t.objects.ledger.leafInput;
  a.equal(find(t).stage,3);a.match(Cards.render(t,id),/양분/);
  F.step(t);F.valid(t);
  a.equal(find(t).stage,4);a.equal(L.compost(t),u+1);
  a.equal(t.objects.ledger.leafInput,input+1);
  const pile=L.piles(t).find(z=>z.fernHumus);
  a.ok(F.Space.distance(pile,p)<.22);a.equal(pile.U,1);a.equal(pile.O,0);
  a.match(Cards.render(t,pile.id),/시든 고사리/);
  const saved=F.migrate(t);F.step(saved);a.equal(L.compost(saved),u+1);F.valid(saved);
  const harvested=change(s,n=>P.trim(n,find(n)));
  F.step(harvested);a.equal(L.compost(harvested),u);F.valid(harvested);
 }
});

test('wilt accounting respects available compost space and keeps the fifth loose leaf usable',()=>{
 const s=garden(),L=F.Litter,root=F.SouthFerns.active(s).find(p=>p.id==='sf-60');
 const rng=s.rng.litter,amount=F.Objects.storedLeaf(s);
 L.compostFrond(s,root);L.compostFrond(s,root);
 a.equal(s.rng.litter,rng);a.equal(L.piles(s).length,1);a.equal(F.Objects.storedLeaf(s),amount+2);
 const p=L.piles(s)[0];
 for(let i=0;i<4;i++)a.equal(L.land(s,p.sector,p),'loose');
 a.equal(p.O,0);a.equal(L.leafPile(s,p.sector),undefined);a.equal(L.land(s,p.sector,p),'formed');a.equal(L.leafPile(s,p.sector),p);a.equal(p.O,5);a.equal(p.U,2);
 a.ok(F.leafSource(s,p.id));L.validate(s);
 p.U+=F.Objects.litterCap(s)-L.compost(s)-.25;
 const soil=s.objects.ledger.soil;
 L.compostFrond(s,root);L.compostFrond(s,root);
 a.equal(L.compost(s),F.Objects.litterCap(s));a.equal(s.objects.ledger.soil-soil,1.75);L.validate(s);
});

test('dry leaves at the winter boundary contribute once, green and recovering crowns do not',()=>{
 const s=garden(),S=F.SouthFerns,B=W.BambooFerns,seen=[];
 s.worldTick=10799;
 const [dry,green,rest]=S.active(s);
 s.world.southFerns={
  [dry.id]:S.record(s,dry,B.dryAge({id:'bamboo-fern-'+dry.key})+12),
  [green.id]:S.record(s,green,4000),[rest.id]:S.record(s,rest,-500)};
 const fern=B.all(s)[0];fern.growthAge=B.dryAge(fern)+3;
 const onWilt=(v,q)=>seen.push(q.id),weather={wet:false,hot:false};
 for(let i=0;i<3;i++){
  s.worldTick++;S.step(s,weather,onWilt);B.grow(s,null,weather,onWilt);
 }
 for(const q of [dry,fern])a.equal(seen.filter(id=>id===q.id).length,1);
 for(const q of [green,rest])a.ok(!seen.includes(q.id));
 F.valid(s);
});

test('a continuous run and reloaded clocks agree on the tick of natural decay, and trimmed roots stay quiet',()=>{
 const S=F.SouthFerns,B=W.BambooFerns,s=garden(),fern=S.active(s).find(p=>p.id==='sf-60');
 const id={id:'bamboo-fern-60'};
 s.world.southFerns={[fern.id]:S.record(s,fern,B.dryAge(id)+B.drySpan(id)-52)};
 s.layoutRevision++;
 const hits=[];
 for(let i=0;i<4;i++){
  let t=F.clone(s);
  const times=[];
  for(let tick=1;tick<=70;tick++){
   if(i===1&&tick%7===0)t=F.migrate(t);
   if(i===3){
    // A speculative tick may be discarded, then replayed for the real frame.
    const draft=F.copyForTick(t);draft.worldTick++;
    S.step(draft,{wet:false,hot:tick%3===0},()=>{});
    t=F.copyForTick(t);
   }
   if(i===2&&tick===12)P.trim(t,P.list(t,'south').find(p=>p.id===fern.id));
   t.worldTick++;
   S.step(t,{wet:false,hot:tick%3===0},(v,p)=>{if(p.id===fern.id)times.push(tick);});
  }
  hits.push(times);
 }
 a.equal(hits[0].length,1);a.ok(hits[0][0]<52);
 a.deepEqual(hits[1],hits[0]);a.deepEqual(hits[2],[]);a.deepEqual(hits[3],hits[0]);
});

test('bamboo and grass stands move atomically, retaining offsets and age after reload',()=>{
 for(const [kind,id,x,y,count] of [['bamboo','1037',1.58,-2.15,5],['grass','2028',.2,3.73,12]]){
  const s=garden(),list=P.list(s,kind),first=list.find(q=>q.id===id);
  a.equal(new Set(list.map(t=>t.key)).size,list.length,'every visible root has a distinct edit key');
  const group=P.stand(list,first,.25);
  a.equal(group.length,count);
  const before=JSON.stringify(s);
  a.throws(()=>change(s,n=>P.moveStand(n,group,{x:3.299,y})));
  a.throws(()=>F.transaction(s,n=>P.moveStand(n,group,{x,y}),()=>false),/저장/);
  a.equal(JSON.stringify(s),before);
  const moved=F.migrate(change(s,n=>P.moveStand(n,group,{x,y})));F.valid(moved);
  const found=P.list(moved,kind);
  for(const q of group){
   const pos={x:x+(q.x-first.x),y:y+(q.y-first.y)};
   const root=found.find(p=>F.Space.distance(pos,p)<1e-6);
   a.ok(root);
   if(kind==='grass')a.equal(root.start,q.start);
   else a.equal(root.key,q.key);
  }
  if(kind==='bamboo'){
   const B=F.BambooGrove;
   a.ok(B.shade(moved,first)<B.shade(s,first));
   a.ok(B.windCover(moved,first)<B.windCover(s,first));
   a.ok(B.shade(moved,{x,y})>B.shade(s,{x,y}));
  }
  a.throws(()=>change(moved,n=>P.moveStand(n,group,{x,y})),/달라졌/);
  const cut=F.migrate(change(s,n=>P.cutStand(n,group)));
  a.equal(P.list(cut,kind).length,list.length-count);
  a.equal(cut.sunlight.balance,s.sunlight.balance);
 }
});

test('new grove paths move living roots, prevent planting and release soil when stored',()=>{
 const s=garden(),B=F.BambooGrove,D=F.BambooDecor,id=D.ROAD+'-1';
 const root=P.list(s,'bamboo').find(q=>q.id==='1037');
 const pose={x:root.x,y:root.y,turn:0,flip:false};
 const paved=change(s,n=>F.layout(n,{[id]:pose},{purchase:true}));
 const shifted=B.trunks(paved).find(q=>q.i===1037).o;
 a.ok(F.Space.distance(shifted,root)>.05);
 a.equal(shifted.growthAge,B.CYCLE.GROW);
 a.throws(()=>change(paved,n=>P.place(n,root.key,pose)),/심을 곳/);
 const back=F.migrate(change(paved,n=>F.storeObject(n,id)));F.valid(back);
 a.equal(back.world.bambooCycle.young.length,(paved.world.bambooCycle?.young.length??0)+1);
 a.ok(B.culmState(back).young.some(p=>F.Space.distance(p,root)<1e-6));
 a.deepEqual(F.migrate(back).world.bambooCycle,back.world.bambooCycle);
});

test('older gardens keep custom fern slots and never reseed a cleared centre on reload',()=>{
 const s=garden(),w=s.world;
 delete w.groveInfill;
 w.bambooFerns=w.bambooFerns.filter(q=>W.BambooFerns.slot(q.id)>44);
 const custom={id:'bamboo-fern-40',x:1.71,y:-2.08,flip:false,planted:true,growthAge:250};
 w.bambooFerns.push(custom);
 const loaded=F.migrate(s);F.valid(loaded);
 a.deepEqual(W.BambooFerns.all(loaded).find(q=>q.id===custom.id),custom);
 const root=P.list(loaded,'fern').find(q=>q.id==='bamboo-fern-42');
 const cut=F.migrate(change(loaded,n=>P.cut(n,root)));
 a.ok(!P.list(cut,'fern').some(q=>q.key===root.key));
});

test('close moss divisions regrow on both sides and a move preserves the frond and age',()=>{
 const s=garden(),S=F.SouthFerns,q=P.list(s,'wood').find(p=>!p.reason);
 const split=change(s,n=>P.place(n,q.key,{x:.32,y:.61},true));
 const v=F.migrate(split),mother=S.mossPlants(v).find(r=>r.id===q.id);
 const child=S.mossPlants(v).find(r=>r.id==='mf-11');
 a.equal(mother.growth,.5);a.equal(child.growth,.5);a.notEqual(child.fern,mother.fern);
 const second=P.list(s,'wood').find(p=>p.id!==q.id&&!p.reason);
 const near=change(v,n=>P.place(n,second.key,{x:.40,y:.61}));
 const close=F.migrate(near);
 a.equal(S.mossPlants(close).find(r=>r.id===child.id).fern,child.fern);
 a.equal(P.list(close,'wood').find(r=>r.key===second.key).age,second.age);
 a.throws(()=>change(close,n=>P.place(n,second.key,{x:.35,y:.61})),/떨어뜨려/);
 close.worldTick+=F.Environment.DAY_SECONDS*1.5;
 for(const id of [mother.id,child.id])a.equal(S.mossPlants(close).find(p=>p.id===id).growth,1);
});

test('clover, sedge and ferns keep plant names on cards and both halves after reload',()=>{
 const s=garden(),Cards=require(web+'/object-cards');
 for(const name of ['세잎클로버','사초','남쪽 숲 고사리','대숲 고사리']){
  const grove=name==='대숲 고사리',kind=grove?'fern':'south',before=P.list(s,kind);
  const mother=before.find(q=>q.name===name&&!q.reason);a.ok(mother,name);
  const pos=grove?{x:.70873,y:-.547}:{x:3.141,y:1.26};
  const v=F.migrate(change(s,n=>P.place(n,mother.key,pos,true)));
  const after=P.list(v,kind),child=after.find(q=>!before.some(r=>r.id===q.id));
  a.equal(after.length,before.length+1);
  for(const q of [after.find(t=>t.id===mother.id),child]){
   a.equal(q.name,name);a.equal(q.stage,1);a.ok(q.reason);
   if(!grove)a.equal(Cards.model(v,q.id).name,name);
   else a.equal(W.BambooFerns.all(v).find(t=>t.id===q.id).growthAge,W.BambooFerns.matureAge/2);
  }
 }
});

test('stand selection follows the transplant list and species, including clover and sedge across habitats',()=>{
 const s=garden(),rows=P.list(s),get=id=>rows.find(q=>q.id===id);
 a.ok(rows.every(P.groupable));
 const edge=get('edge-rock-0'),south=get('sf-33'),rush=get('sf-bank-82');
 for(const first of [edge,rush]){
  const group=P.stand(rows,first,Infinity);
  a.equal(group[0],first);
  a.deepEqual(new Set(group.map(q=>q.kind)),new Set(['herb','south']));
  a.deepEqual(new Set(group),new Set(rows.filter(q=>q.name===first.name)));
 }
 for(const pair of [[edge,get('edge-spring-1')],[south,rush],[south,get('sf-60')],[get('cherry-1'),get('zelkova-1')],[edge,edge]]){
  a.throws(()=>change(s,n=>P.moveStand(n,pair,{x:.6,y:.45})),/같은 종류/);
 }
 a.throws(()=>change(s,n=>P.cutStand(n,[edge,south])),/한 포기씩/);
 const before=JSON.stringify(s),dest={x:edge.x,y:edge.y+.05};
 // The first root fits. Only the second root is on unsuitable soil.
 change(s,n=>P.place(n,edge.key,dest));
 a.throws(()=>change(s,n=>P.moveStand(n,[edge,south],dest)),/심을 곳/);
 const move=n=>P.moveStand(n,[edge,south],{x:edge.x,y:edge.y+.12});
 a.throws(()=>F.transaction(s,move,()=>false),/저장/);
 a.equal(JSON.stringify(s),before);
 const moved=change(s,move);
 a.throws(()=>change(moved,move),/달라졌/);
});

test('all transplant families can move together, keep growth and survive a save round trip',()=>{
 const s=garden();
 F.layout(s,{'moss-2':{x:.98,y:.55}},{purchase:true});
 s.world.meadowDecor={items:[1,2].map(i=>({id:'meadow-decor-dense-grass-'+i,x:1.27+.39*i,y:3.73,flip:true})),unlocked:{}};
 const rows=P.list(s),tested=new Set();
 for(const [aId,bId,dx=.05,dy=0] of [
  ['path-0','path-1'],['shore-0','shore-1',-.05],['edge-rock-1','edge-moss-1'],
  ['edge-rock-0','sf-33',0,.12],['edge-spring-1','sf-bank-82',-.05],
  ['grove-353','grove-371'],['grove-336','grove-311'],['cherry-1','cherry-2'],
  ['meadow-decor-dense-grass-1','meadow-decor-dense-grass-2'],['moss','moss-2'],
  ['mf-0','mf-1'],['sf-32','sf-23'],['reed-7','reed-8'],['lily1','lily4',0,.05],
  ['duck-0','duck-1',0,.05],['flower-0-0','flower-0-1'],['waterleaf-0','waterleaf-1'],
  ['bamboo-fern-45','bamboo-fern-46'],['bamboo-shoot-52','bamboo-shoot-145']
 ]){
  const pair=[aId,bId].map(id=>rows.find(q=>q.id===id)),first=pair[0];
  a.ok(P.samePlant(...pair),aId);
  tested.add(P.standKind(first));
  let targets;
  const moved=change(s,n=>{targets=P.moveStand(n,pair,{x:first.x+dx,y:first.y+dy});});
  const saved=F.migrate(moved);F.valid(saved);
  a.equal(F.Sunlight.balance(saved),F.Sunlight.balance(s));
  const group=P.list(saved).filter(q=>P.samePlant(q,first));
  pair.forEach((q,i)=>{
   const next=group.find(p=>F.Space.distance(p,targets[i])<1e-6);
   a.ok(next,q.key);
   if(q.kind!=='flower'&&q.kind!=='waterleaf'){
    a.equal(next.key,q.key);
    a.ok(F.Space.distance({x:q.x+dx,y:q.y+dy},next)<1e-6);
   }
   a.equal(next.age,q.age,q.key);
  });
  a.ok(F.Space.distance(...targets)>.001);
 }
 // Grass and bamboo have separate multi-root tests above.
 for(const group of Object.values(Object.groupBy(rows,P.standKind))){
  if(group.length>1&&!['grass','bamboo'].includes(group[0].kind))a.ok(tested.has(P.standKind(group[0])),group[0].name);
 }
});
