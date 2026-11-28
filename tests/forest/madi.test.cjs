const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const web=path.resolve(__dirname,'../../app/src/main/assets/web');
const F=require(web+'/engine');
const K=require(web+'/skills');
const V=require(web+'/vitals');
const Traits=require(web+'/traits');
const Admin=require(web+'/admin');
const Motion=require(web+'/madi-motion');
const Rig=require(web+'/rig');
const Madi=require(web+'/madi-rig');

function garden(T=22){
 const s=F.create(0,2),r=s.individuals[0];
 s.started=true;s.worldTick=300;s.environment.tutorialDone=true;s.environment.climate=T>65?'C04':'C03';
 Object.assign(s.weather,{kind:'sun',wind:10,remaining:180});
 s.climate.T=T;
 Object.assign(r,{x:.57,y:.71,B:60,nutrition:60,energy:61,mood:61,nextObjectChoice:400});
 const m=F.Recruitment.arrive(s,'madi',F.personality).pet;
 s.recruitment.visitor=null;
 Object.assign(m,{id:'madi-test',x:.42,y:.74,active:true,xp:150,visualStage:3,nextObjectChoice:400});
 s.individuals.push(m);
 F.valid(s);
 return {s,m,r};
}
function skillTick(s,ctx={}){
 s.worldTick++;K.prepare(s,ctx);
 return K.act(s,s.individuals.find(p=>p.species==='madi'),ctx);
}

test('Madi is discoverable, keeps the shy personality and the agreed species and skill growth',()=>{
 const s=F.create(0,2);
 assert(F.SPECIES.some(([id])=>id==='madi'));
 delete s.recruitment.progress.madi;
 const restored=F.migrate(s);
 assert(restored.recruitment.progress.madi);
 assert(F.Recruitment.conditions(s,'madi',F.Space,F.Social).ok);
 const visit=F.Recruitment.arrive(restored,'madi',F.personality);
 assert.deepEqual(visit.pet.personality,{version:1,a:-1,c:0,e:-1});
 F.Recruitment.open(restored);
 assert(F.Recruitment.steps(restored).buttons.greet);
 F.Recruitment.act(restored,'greet');
 for(let i=0;i<160&&!visit.ready;i++)F.Recruitment.encounterStep(restored);
 assert(visit.ready);
 assert.equal(F.Recruitment.settle(restored,F.event).species,'madi');
 assert.deepEqual(Object.values(Traits.hex('madi',1)),[2,2,4,2,5,3]);
 assert.deepEqual(Object.values(Traits.hex('madi',10)),[3,3,4,3,5,3]);
 assert.equal(Traits.of('madi').cold,0);
 assert.match(K.levelLines({species:'madi',xp:150}).now,/±24.+기운 \+8.+75초.+10초.+90초/);
 F.valid(restored);
});

test('the normal engine automatically warms and cools without stopping the recipient',()=>{
 for(const [temperature,mode,value]of [[20,'warmth',35],[82,'wind',65]]){
  const {s,m,r}=garden(temperature);
  for(let i=0;i<12&&!r.madiCare;i++)F.step(s);
  assert.equal(r.madiCare?.mode,mode);
  assert.equal(r.madiCare?.until,s.worldTick+75);
  assert.equal(r.madiCare?.repeatUntil,s.worldTick+90);
  assert.equal(m.skillRest.climate,s.worldTick+10);
  assert.equal(r.skillHold,undefined);
  assert.equal(V.temperature(s,r).value,value);
  const withoutHelp={...r};delete withoutHelp.madiCare;
  if(mode==='wind')assert.equal(V.baseWaterUse(s,r),V.baseWaterUse(s,withoutHelp)/2);
  else assert.equal(V.coldExposure(s,r),0);
  F.valid(s);
  const copy=F.migrate(JSON.parse(JSON.stringify(s)));
  assert.deepEqual(copy.individuals[0].madiCare,r.madiCare);
  F.step(copy);
  assert.deepEqual(copy.individuals[0].madiCare,r.madiCare,'reloading mid-cast cannot apply a second buff');
 }
});

test('other friends are eligible after ten seconds, the same friend after ninety, and invalid casts retry after ten',()=>{
 const {s,m,r}=garden(22);
 for(let i=0;i<12&&!r.madiCare;i++)skillTick(s);
 assert(r.madiCare);
 const finished=s.worldTick,other={...F.clone(r),id:'madi-other',x:.40,y:.74};
 delete other.madiCare;s.individuals.push(other);
 while(s.worldTick<finished+9)skillTick(s);
 assert.equal(m.skill,undefined);
 skillTick(s);
 assert.equal(m.skill?.target,other.id);
 other.active=false;
 skillTick(s);
 assert.equal(m.skill,undefined);
 assert.equal(m.skillRest.climate,s.worldTick+10);
 while(s.worldTick<finished+89)skillTick(s);
 assert.equal(m.skill,undefined);
 skillTick(s);
 assert.equal(m.skill?.target,r.id);
});

test('ordinary visits give way to assistance, but held or busy friends and urgent care do not',()=>{
 const {s,m,r}=garden(23);
 m.objectTask={object:'shade',kind:'rest',free:true};
 K.prepare(s,{busy:new Set([r.id])});
 assert(!m.skill);
 K.prepare(s,{held:r.id});
 assert(!m.skill);
 m.wetRecovery=true;K.prepare(s);assert(!m.skill);
 m.wetRecovery=false;K.prepare(s);
 assert.equal(m.objectTask,undefined);
 assert.equal(m.skill?.target,r.id);
});

test('moving recipients reuse the same destination and plan until the refresh interval',()=>{
 const {s,m,r}=garden(82);
 m.x=.27;r.x=.61;
 skillTick(s);
 const t=m.skill;
 assert.equal(t.phase,'go');
 const [x,y,at]=[t.x,t.y,t.routedAt];
 const plan=m.walkPlan?.at;
 for(let i=0;i<3;i++){
  r.x+=.002;
  skillTick(s);
  assert.deepEqual([t.x,t.y,t.routedAt],[x,y,at]);
  if(m.walkPlan)assert.equal(m.walkPlan.at,plan);
 }
});

test('administrator dance, swimming, temperature and real south shelf contexts render for Madi',()=>{
 for(const kind of ['madiWarmth','madiWind','madiShelfBack','dance','swim']){
  const preview=Admin.motionPreview(F,kind,'madi');
  assert(preview.status());
  if(kind==='madiShelfBack')assert(F.Objects.shelfPose(preview.state,preview.state.individuals[0])?.back);
  preview.update(8);
  if(kind==='madiWarmth'||kind==='madiWind')assert(preview.state.individuals[1].madiCare);
 }
 assert.equal(Motion.resolve('rest',{shelfBack:true}),'shelfBack');
 assert.equal(Motion.resolve('walk',{swim:'entry'}),'swimEnter');
 const assets=Object.fromEntries(Object.entries(Madi.files).map(([k,file])=>[k,{k,file}]));
 for(const file of Object.values(Madi.files))assert(fs.existsSync(path.join(web,file)));
 const draws=[],c=new Proxy({}, {get:(obj,k)=>k==='drawImage'?image=>draws.push(image):k==='onLeafTear'?undefined:()=>{}});
 Rig.draw(c,assets,{species:'madi',kind:'idle',phase:0,reduced:true});
 assert(draws.includes(assets.madiTucked));
 assert(!draws.includes(assets.madiLeaf));
 assert(draws.includes(assets.madiEyes));
 draws.length=0;
 Madi.drawBack(c,Madi.artFor(assets));
 assert.deepEqual(draws,[assets.madiBackSeat]);
});
