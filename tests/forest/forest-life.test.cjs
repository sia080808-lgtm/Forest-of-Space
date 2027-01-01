'use strict';
const {test}=require('node:test'),a=require('node:assert/strict');
const F=require('../../app/src/main/assets/web/engine.js');
const L=require('../../app/src/main/assets/web/forest-life.js');
const R=F.Recruitment;
function garden(){
 const s=F.create(1000,18);s.started=true;s.environment.tutorialDone=true;
 return s;
}
function io(){
 const parked=new Map();
 return {parked,read:k=>parked.get(k),park(k,v){parked.set(k,v);return true;},write(s){this.live=JSON.stringify(s);return true;}};
}
const opt={name:'고요한 숲',species:'dico'};
test('a legacy garden stays slot zero, and only the selected garden advances across reloads',()=>{
 const s=garden(),db=io();
 s.worldTick=7680;s.sunlight.balance=111;s.individuals[0].name='여울';
 s.individuals[0].sporeStored=true;s.individuals[0].sporeOrigin={held:true,star:true};
 a.equal(L.directory(s).slots[0].name,'여백의 숲');
 const b=L.switchGarden(s,1,db,opt,2000);
 a.equal(b.individuals[0].species,'dico');
 a.equal(b.individuals.length,1);a.equal(b.sunlight.balance,0);a.equal(b.worldTick,0);
 a.notEqual(b.deviceId,s.deviceId);
 F.advance(b,20);
 const current=F.migrate(JSON.parse(JSON.stringify(b)));
 const restored=L.switchGarden(current,0,db,null,2000+86400000);
 a.equal(restored.worldTick,7680);a.equal(restored.offline,null);
 a.equal(restored.individuals[0].xp,s.individuals[0].xp);
 a.equal(restored.individuals[0].sporeOrigin.star,true);
 a.equal(restored.sunlight.balance,111);a.equal(restored.individuals[0].name,'여울');
 a.equal(L.switchGarden(restored,1,db,null,100000000).worldTick,20);
});
test('stopping at a progress step cannot activate or duplicate the destination',()=>{
 const s=garden(),db=io();
 db.write(s);
 const original=db.live,plan=L.prepareGarden(s,1,db,opt,2000);
 a.equal(db.live,original);a.equal(db.parked.size,0);
 L.parkGarden(plan,db);
 a.equal(db.live,original);a.equal(L.directory(JSON.parse(db.read(0))).slots.length,1);
 const retry=L.prepareGarden(JSON.parse(db.live),1,db,opt,3000);
 L.parkGarden(retry,db);L.activateGarden(retry,db);
 const restored=F.migrate(JSON.parse(db.live));
 a.equal(L.index(restored),1);a.equal(L.directory(restored).slots.length,2);
 a.equal(restored.individuals[0].species,'dico');
});
test('snapshot failure, commit failure and invalid destination never replace a live save',()=>{
 const s=garden(),db=io(),before=JSON.stringify(s);
 db.write(s);
 a.throws(()=>L.switchGarden(s,1,{...db,park:()=>false},opt),/보관/);
 a.throws(()=>L.switchGarden(s,1,{...db,write:()=>false},opt),/저장/);
 a.equal(db.live,before);a.equal(JSON.stringify(s),before);
 const active=L.switchGarden(s,1,db,opt),safelyStored=db.live;
 for(const broken of ['','{',JSON.stringify(active)]){
  db.parked.set(0,broken);
  a.throws(()=>L.switchGarden(active,0,db));
  a.equal(db.live,safelyStored);
 }
});
test('up to four unique gardens, starter selection, restart and import retain the local directory',()=>{
 const db=io(),old=garden();let s=old;
 for(const [j,species] of L.starters.entries()){
  const name='새 숲 '+j;
  s=L.switchGarden(s,j+1,db,{species,name});
  a.equal(s.individuals[0].species,species);F.step(s);F.valid(s);
  a.throws(()=>L.switchGarden(s,j+2,db,{species,name}));
 }
 a.throws(()=>L.switchGarden(s,4,db,opt));
 a.equal(L.directory(s).slots.length,4);
 a.deepEqual(L.preserveBook(s,garden()).forestBook,s.forestBook);
 a.equal(L.preserveBook(old,F.clone(s)).forestBook,undefined);
 const origin=L.switchGarden(s,0,db);
 a.equal(L.directory(origin).slots.length,4);
 a.equal(L.index(origin),0);
});
test('night rollback is one boundary, not a permanent lock, and respects settings',()=>{
 const s=garden();
 for(const rate of [2,3,4]){
  s.worldTick=1799;a.equal(L.afterStep(rate,s),rate);
  s.worldTick++;a.equal(L.afterStep(rate,s),1);
  s.settings.slowAtNight=false;a.equal(L.afterStep(rate,s),rate);delete s.settings.slowAtNight;
  s.worldTick++;a.equal(L.afterStep(rate,s),rate);
 }
});
function ready(){
 const s=garden();F.World.openLake(s);s.worldTick=7199;F.step(s);F.Shelter.discoverSouth(s);s.worldTick=7400;
 F.layout(s,{'cherry-1':{x:1.65,y:1.58}});
 const p=s.individuals[0];Object.assign(p,{xp:150,visualStage:3});
 s.individuals.push({...F.clone(p),id:'mate',active:false});
 F.Trees.assignPerch(s,'cherry-1',p.id);
 p.sporeSac='mate';p.sporeSeconds=R.SPORE_SECONDS;
 return s;
}
test('default automatic sprouting still works, and a held spore can be planted once with its original mate',()=>{
 const auto=ready();F.step(auto);a.equal(auto.individuals.length,3);
 const s=ready();s.settings.holdSpores=true;F.step(s);
 const p=s.individuals[0];a.equal(p.sporeStored,true);a.equal(s.individuals.length,2);
 a.equal(p.sporeOrigin.at,s.worldTick);a.equal(p.sporeOrigin.season,'autumn');
 p.sporeOrigin.star=true;s.settings.holdSpores=false;
 const g=F.migrate(F.clone(s));F.step(g);
 a.equal(g.individuals[0].sporeOrigin.star,true);
 a.throws(()=>L.sprout(g,p.id,'cherry-88'));
 a.throws(()=>F.transaction(g,w=>L.sprout(w,p.id,'cherry-1'),()=>false),/저장/);
 a.equal(g.individuals.length,2);a.equal(g.individuals[0].sporeStored,true);
 const next=F.transaction(g,w=>L.sprout(w,p.id,'cherry-1'),()=>true);
 const child=next.individuals.at(-1);
 a.equal(child.bornAt.mate,'mate');a.equal(child.parentId,p.id);
 a.equal(child.generation,2);a.equal(child.sprout.tree,'cherry-1');
 a.throws(()=>L.sprout(next,p.id,'cherry-1'));
 a.equal(next.individuals.length,3);F.valid(F.migrate(next));
});
test('bad spore timing, season, flags and settings are rejected',()=>{
 const s=ready();s.settings.holdSpores=true;F.step(s);
 for(const field of [{at:s.worldTick+1},{star:1},{held:'yes'},{season:'other'}]){
  const bad=F.clone(s);Object.assign(bad.individuals[0].sporeOrigin,field);a.throws(()=>F.valid(bad));
 }
 for(const key of ['holdSpores','slowAtNight']){
  const bad=F.clone(s);bad.settings[key]=1;a.throws(()=>F.valid(bad));
 }
});
test('guided garden keeps the first stone across a switch and completes the free pair after reload',()=>{
 const db=io(),old=garden();
 old.sunlight.balance=87;
 const start=L.switchGarden(old,1,db,{name:'처음 숲',tutorial:true,species:'dico'});
 a.equal(start.individuals[0].species,'ridley');
 a.equal(L.directory(start).slots[1].species,'ridley');
 a.deepEqual(start.patches.map(p=>p.id),['shelter']);
 a.equal(F.RockMoss.intro(start).given,0);
 const first=F.buyNatural(start,'boulder',{x:.34,y:.44});
 const back=L.switchGarden(start,0,db);
 a.equal(back.sunlight.balance,87);
 a.equal(F.RockMoss.intro(back),undefined);
 const live=L.switchGarden(F.migrate(JSON.parse(db.live)),1,db);
 a.equal(F.RockMoss.intro(live).given,1);
 const second=F.buyNatural(live,'boulder',{x:.42,y:.44});
 F.craft(live,'crevice',[first.id,second.id]);
 a.ok(F.Objects.patch(live,'crevice'));
 a.equal(live.sunlight.balance,0);
 a.equal(F.RockMoss.intro(live).given,2);
 F.valid(live);
});
test('skipping starts with the chosen friend, prepared habitat and no first-day prompts',()=>{
 for(const species of L.starters){
  const db=io(),old=F.firstGarden(1000,{discovery:true});old.started=true;
  const next=L.switchGarden(old,1,db,{...opt,species,tutorial:false});
  a.equal(next.individuals[0].species,species);
  a.ok(F.Objects.patch(next,'crevice')&&F.Objects.patch(next,'moss'));
  a.equal(F.RockMoss.intro(next),undefined);
  next.sunlight.balance=80;
  F.advance(next,20);
  a.equal(next.events.some(e=>e.type==='first-day'),false);
  a.equal(F.RockMoss.intro(L.switchGarden(next,0,db)).given,0);
 }
});

test('test packs are atomic and shared across gardens without restoring an old balance',()=>{
 const s=garden(),db=io(),C=F.Credits;
 a.equal(C.balance(s),0);
 for(const n of [0,1,11,'30',-10,NaN])a.throws(()=>C.charge(s,n));
 a.throws(()=>F.transaction(s,q=>C.charge(q,30),()=>false));
 a.equal(C.balance(s),0);
 for(const n of [10,30,50,100])C.charge(s,n);
 a.equal(C.balance(s),190);
 const b=L.switchGarden(s,1,db,opt,2000);
 a.equal(C.balance(b),190);a.equal(JSON.parse(db.parked.get(0)).testForestCredits,undefined);
 C.spend(b,2);
 const first=L.switchGarden(b,0,db,null,3000);
 a.equal(C.balance(F.migrate(F.clone(first))),188);
 a.equal(C.balance(L.preserveBook(first,s)),188);
 a.equal(C.balance(L.preserveBook(first,garden())),188);
 first.testForestCredits=99995;
 a.throws(()=>C.charge(first,10));a.equal(C.balance(first),99995);
 for(const n of [-1,0.1,100000,'30',null])a.throws(()=>F.valid({...first,testForestCredits:n}));
});
