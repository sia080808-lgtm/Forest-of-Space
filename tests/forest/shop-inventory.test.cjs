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
