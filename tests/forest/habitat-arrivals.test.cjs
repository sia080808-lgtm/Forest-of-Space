const {test}=require('node:test');
const a=require('node:assert/strict');
const F=require('../../app/src/main/assets/web/engine.js');
const {World:W,Recruitment:R,Space,Social,BambooDecor:B,Litter:L}=F;
const probe=(s,id)=>R.waitingEligibility(s,id,Space,Social);
const tick=s=>{s.worldTick++;R.tick(s,{Space,Social,rng:()=>.99,event:F.event,personality:F.personality});};
function garden(){
 const s=F.firstGarden(0,{firstTrail:true});
 s.started=true;
 s.worldTick=8680;
 s.firstDay.starter={species:'bonbon',complete:true};
 Object.assign(s.weather,{kind:'sun',intensity:0,wind:11,transition:0,remaining:210});
 s.climate.L=84;s.sunlight.balance=2000;
 for(const id of ['bonbon','madi','maria']){
  const v=R.arrive(s,id,F.personality,F.event);
  v.ready=true;R.settle(s,F.event);
 }
 s.firstDay.trail.joined=8100;
 for(const id of ['lakeshore','south','creek'])F.unlockArea(s,id);
 return s;
}
function openMeadow(s){
 s.world.creekActivityDays=[4,5];s.world.meadowRevisitDay=6;
 F.unlockArea(s,'meadow');
}
const canopy='bamboo-decor-leaf-canopy-1';
function prepare(s,id){
 if(id==='jureong'){
  F.layout(s,{rock:{x:1.15,y:1.68}},{purchase:true});
  const leaf={x:1.85,y:1.66};L.land(s,L.sectorOf(leaf),leaf);
  return 'rock';
 }
 openMeadow(s);
 if(id==='superbum')return W.streamCrossings(s)[0].id;
 if(id==='bosong'){
  F.placeSilvergrass(s,{x:1.1,y:3.72});
  return 'silvergrass-1';
 }
 F.discoverBambooTrail(s);F.unlockArea(s,'lower');
 F.layout(s,{[canopy]:{x:1.55,y:-1.04}},{purchase:true});
 return canopy;
}
for(const id of ['jureong','superbum','bosong','neolbi'])test(id+' arrives at the placed landmark, persists out of view and walks to completion',()=>{
 let s=garden();
 a.equal(probe(s,id).eligible,false);
 const site=prepare(s,id);
 const gate=probe(s,id);
 a.ok(gate.eligible,gate.reason);
 // Isolate this branch where the shared stepping stones would also welcome Superbum.
 if(id==='bosong'||id==='neolbi'){
  const v=R.arrive(s,'superbum',F.personality,F.event);
  v.ready=true;R.settle(s,F.event);
  s.firstDay.trail.joined=8100;
 }
 for(let i=0;i<24;i++)tick(s);
 a.equal(s.recruitment.visitor,null);
 tick(s);
 const r=s.recruitment.visitor;
 a.equal(r?.species,id);
 a.equal(r.debut.id,site);
 a.ok(Space.distance(r.pet,r.debut)<.30);
 for(let i=0;i<100;i++)R.worldStep(s,F.event,false,false);
 a.equal(r.debut.seen,0);
 for(let i=0;i<3;i++)F.step(s,{debutVisible:true});
 s=F.valid(F.migrate(JSON.parse(JSON.stringify(s))));
 const v=s.recruitment.visitor;
 a.equal(v.debut.seen,3);
 for(let i=0;i<230&&!v.ready;i++)F.step(s,{guestEngaged:true,debutVisible:true});
 a.ok(v.ready,JSON.stringify(v.journey));
 a.equal(F.settleVisit(s).species,id);
 F.valid(s);
});
test('canopy in storage cancels a pending visit and a later replacement starts a fresh wait',()=>{
 const s=garden();prepare(s,'neolbi');
 const v=R.arrive(s,'superbum',F.personality,F.event);
 v.ready=true;R.settle(s,F.event);s.firstDay.trail.joined=8100;
 tick(s);
 F.storeObject(s,canopy);
 for(let i=0;i<30;i++)tick(s);
 a.equal(s.recruitment.visitor,null);
 a.equal(probe(s,'neolbi').cause,'debutSite');
 F.unstoreObject(s,canopy,{x:1.55,y:-1.04});
 for(let i=0;i<23;i++)tick(s);
 a.equal(s.recruitment.visitor,null);
 for(let i=0;i<6;i++)tick(s);
 a.equal(s.recruitment.visitor?.species,'neolbi');
});
