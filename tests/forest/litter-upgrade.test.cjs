const {test}=require('node:test'),a=require('node:assert/strict');
const F=require('../../app/src/main/assets/web/engine'),A=require('../../app/src/main/assets/web/admin'),L=F.Litter,W=F.World;
function crowded(){
 const s=F.create(0,11);
 s.started=true;s.environment.tutorialDone=true;
 for(const id of W.ADMIN_AREAS)if(!W.areaOpen(s,id))A.run(F,s,'area',id,true);
 s.objects.litter.leaves=[];
 for(let i=0;i<30;i++){
  const {cx:x,cy:y}=L.bounds(i,s);
  for(let n=0;n<5;n++)L.land(s,i,{x,y});
  const p=L.piles(s).at(-1);
  p.O=3.75;p.U=1.25;
 }
 return s;
}
test('old forest save redistributes once, preserving records, nutrients, RNG and the original save',()=>{
 const s=crowded();
 delete s.objects.litter.driftsPlaced;
 const before=JSON.stringify(s),updated=F.migrate(s,0);
 F.valid(updated);
 a.equal(JSON.stringify(s),before);
 a.equal(L.floor(updated),L.floor(s));a.equal(L.compost(updated),L.compost(s));
 a.equal(updated.rng.litter,s.rng.litter);
 const records=g=>L.piles(g).map(({x,y,sector,...p})=>p);
 a.deepEqual(records(updated),records(s));
 const moss=L.piles(updated).filter(p=>W.regionAt(updated,p)==='forest');
 a.ok(Math.abs(moss.length/30-.22)<.04);
 for(const p of L.piles(updated))if(W.regionAt(updated,p)!=='forest'){
  a.ok(L.open(updated,p.sector)&&!W.inWater(updated,p)&&W.areaContains(updated,p));
 }
 const saved=JSON.parse(JSON.stringify(updated));
 a.deepEqual(F.migrate(saved,0).objects.litter,saved.objects.litter);
});
test('fresh saves keep their layout and an old unopened garden never sends leaves to locked land',()=>{
 const fresh=crowded();
 a.deepEqual(F.migrate(fresh,0).objects.litter,fresh.objects.litter);
 const s=F.create(0,13);
 delete s.objects.litter.driftsPlaced;
 const m=F.migrate(s,0);
 a.deepEqual(L.leaves(m),L.leaves(s));a.ok(m.objects.litter.driftsPlaced);
});
test('already apportioned garden breaks up the old grid once, without changing forest stock',()=>{
 const s=crowded(),before=JSON.stringify(s.objects.litter.piles);
 delete s.objects.litter.pocketsPlaced;
 const u=F.migrate(s,0);
 F.valid(u);
 a.notEqual(JSON.stringify(L.piles(u)),before);
 a.ok(L.piles(u).every(p=>W.regionAt(u,p)==='forest'));
 a.equal(L.floor(s),L.floor(u));a.equal(L.compost(s),L.compost(u));
 a.equal(s.rng.litter,u.rng.litter);
 a.deepEqual(F.migrate(u,0).objects.litter,u.objects.litter);
});
