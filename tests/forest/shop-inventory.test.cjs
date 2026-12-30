const {test}=require('node:test'),a=require('node:assert/strict');
const web='../../app/src/main/assets/web/',F=require(web+'engine'),Cards=require(web+'object-cards');
const C=F.FieldCraft,L=F.Litter,D=F.BambooDecor,at={x:.5,y:.5};
const save=(s,fn)=>F.valid(F.migrate(F.clone(F.transaction(s,fn,()=>true))));
function garden(){
 const s=F.create(0,88);s.started=true;s.sunlight.balance=400;s.environment.tutorialDone=true;return s;
}
function heap(s,n=5,kind){
 for(let i=0;i<n;i++)L.land(s,L.sectorOf(at,s),at,kind);
 return L.piles(s)[0];
}
test('rock moss, large leaves and litter are not sold in legacy or new forests',()=>{
 for(const s of [garden(),F.firstGarden(0,{discovery:true}),F.firstGarden(0,{discovery:true,rockStart:false})]){
  const items=F.naturalShop(s);
  for(const type of ['small-moss','leaf-handful','broad-leaf']){
   a.ok(!items.find(q=>q.type===type));a.throws(()=>F.buyNatural(s,type,at));
  }
  a.ok(!items.some(q=>q.makes.includes('litter')));
 }
});
test('a newly formed pile of five can be converted by hand, even after the next tick and a reload',()=>{
 let s=garden();const id=heap(s).id;
 for(let i=0;i<5;i++)F.step(s);
 s=F.valid(F.migrate(F.clone(s)));
 a.match(Cards.render(s,id),/큰 잎으로 바꾸기/);
 const made=save(s,n=>F.makeBroadLeaf(n,id));
 a.equal(L.pile(made,id),null);a.equal(C.stock(made,'broad-leaf'),1);
 a.equal(made.sunlight.balance,s.sunlight.balance);a.equal(made.objects.ledger.crafted,5);
 a.throws(()=>F.makeBroadLeaf(made,id));
});
test('only five raw leaves of the selected pile are spent, compost and remainders stay',()=>{
 const s=garden(),p=heap(s,11);p.U=2;
 const v=save(s,n=>F.makeBroadLeaf(n,p.id)),q=L.pile(v,p.id);
 a.equal(q.O,6);a.equal(q.U,2);a.equal(p.O,11);
 const end=save(v,n=>F.makeBroadLeaf(n,p.id));
 a.equal(L.pile(end,p.id).O,1);a.equal(C.stock(end,'broad-leaf'),2);
 a.doesNotMatch(Cards.render(end,p.id),/큰 잎으로 바꾸기/);
 a.throws(()=>F.makeBroadLeaf(end,p.id));
 const winter=garden(),grass=heap(winter,5,'silvergrass');
 a.throws(()=>F.makeBroadLeaf(winter,grass.id));
});
test('capacity and failed writes never spend leaves',()=>{
 const s=garden(),p=heap(s);
 a.throws(()=>F.transaction(s,n=>F.makeBroadLeaf(n,p.id),()=>false),/저장/);
 a.equal(p.O,5);a.equal(C.items(s).length,0);
 for(let i=0;i<C.LIMIT;i++)C.add(s,'twig',at);
 a.throws(()=>F.makeBroadLeaf(s,p.id));a.equal(p.O,5);
});
test('discard only one stored item including its attached moss, with rollback and no refund',()=>{
 const s=garden(),x=F.buyNatural(s,'round-stone',at),y=F.buyNatural(s,'round-stone',at);
 s.world.rockMoss={[x.id]:1,[y.id]:1};
 C.store(s,x.id);
 a.throws(()=>F.discardStored(s,y.id));a.throws(()=>F.discardStored(s,'shelter-0'));
 a.throws(()=>F.transaction(s,n=>F.discardStored(n,x.id),()=>false),/저장/);
 a.ok(C.find(s,x.id).stored);a.equal(F.RockMoss.count(s,x.id),1);
 const v=save(s,n=>F.discardStored(n,x.id));
 a.equal(C.find(v,x.id),null);a.equal(C.stock(v,'round-stone'),1);
 a.equal(F.RockMoss.count(v,x.id),0);a.equal(F.RockMoss.count(v,y.id),1);
 a.equal(v.sunlight.balance,s.sunlight.balance);a.throws(()=>F.discardStored(v,x.id));
});
test('additional patches and bought road pieces can be discarded without losing base objects',()=>{
 const s=garden();F.layout(s,{'moss-2':{x:.98,y:.55}},{purchase:true});F.storeObject(s,'moss-2');
 const v=save(s,n=>F.discardStored(n,'moss-2'));a.equal(F.Objects.nextCopyId(v,'moss'),'moss-2');
 F.storeObject(v,'moss');a.equal(F.canDiscardStored(v,'moss'),false);
 v.world.bambooTrailFound=true;F.unlockArea(v,'lower');
 const id=D.ROAD+'-1';F.layout(v,{[id]:{x:1.5,y:-1.45,flip:false,turn:0}},{purchase:true});
 F.storeObject(v,id);const next=save(v,n=>F.discardStored(n,id));
 a.equal(D.nextId(next,D.ROAD),id);
});
test('a new five-leaf material can move but cannot be stored or have its lifetime reset',()=>{
 let s=garden();const id=heap(s).id;
 const legacy=C.add(s,'broad-leaf',at),purchased=F.buyNatural(s,'twig',at);
 const leaf=F.makeBroadLeaf(s,id),deadline=s.worldTick+F.Environment.SEASON_LEN;
 a.equal(leaf.expiresAt,deadline);
 a.throws(()=>C.store(s,leaf.id),/바로 조합/);
 C.move(s,leaf.id,{x:.53,y:.46});
 a.equal(leaf.expiresAt,deadline);
 s=F.migrate(F.clone(s));s.worldTick=deadline-2;
 F.step(s);a.ok(C.find(s,leaf.id));
 F.step(s);a.equal(C.find(s,leaf.id),null);
 a.ok(C.find(s,legacy.id));a.ok(C.find(s,purchased.id));F.valid(s);
});
test('raw piles move with their age and compost but cannot enter storage or overwrite another sector',()=>{
 const s=garden(),p=heap(s,6);p.U=.25;
 a.match(Cards.render(s,p.id),/move-leaf-pile/);
 a.throws(()=>C.store(s,p.id));a.throws(()=>L.movePile(s,p.id,{x:Infinity,y:1}));
 const dest={x:.81,y:.5},next=save(s,n=>L.movePile(n,p.id,dest)),q=L.pile(next,p.id);
 a.deepEqual(q,{...p,...dest,sector:L.sectorOf(dest,next)});
 heap(next,5);
 a.throws(()=>L.movePile(next,p.id,at));a.equal(q.x,.81);
 F.makeBroadLeaf(next,p.id);a.equal(L.movablePile(next,p.id),null);
});
test('an unused dry silvergrass heap can move in the meadow without renewing roof credit or freshness',()=>{
 const s=garden(),A=require(web+'admin');
 for(const id of F.World.ADMIN_AREAS)A.run(F,s,'area',id,true);
 const origin={x:1.4,y:3.73},dest={x:1.1,y:3.73};
 for(let i=0;i<5;i++)L.land(s,L.sectorOf(origin,s),origin,L.SILVER.kind);
 const p=L.piles(s).find(p=>p.kind===L.SILVER.kind);
 p.O=4.5;p.U=.5;
 a.throws(()=>L.movePile(s,p.id,at));
 const n=save(s,v=>L.movePile(v,p.id,dest));
 a.deepEqual(L.pile(n,p.id),{...p,...dest,sector:L.sectorOf(dest,n)});
 a.equal(C.sites(n).find(q=>q.id===p.id).x,dest.x);
 C.useSites(n,[p.id]);a.throws(()=>L.movePile(n,p.id,origin));
 a.equal(F.signUsable(F.migrate(n),p.id),false);
});
