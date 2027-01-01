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
const MadiEffects=require(web+'/madi-effects');
const Warm=require(web+'/warm-stone');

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
 F.Recruitment.greet(restored);
 assert.equal(visit.journey.phase,'explore');
 assert.throws(()=>F.Recruitment.greet(restored),/먼저 만나/);
 restored.started=true;
 for(let i=0;i<160&&!visit.ready;i++)F.step(restored);
 assert(visit.ready);
 assert.equal(F.Recruitment.settle(restored,F.event).species,'madi');
 assert.deepEqual(Object.values(Traits.hex('madi',1)),[2,2,4,2,5,3]);
 assert.deepEqual(Object.values(Traits.hex('madi',10)),[3,3,4,3,5,3]);
 assert.equal(Traits.of('madi').cold,0);
 assert.match(K.levelLines({species:'madi',xp:150}).now,/±24.+기운 \+8.+75초.+10초.+90초/);
 F.valid(restored);
});

test('the normal engine automatically cools a friend without stopping them',()=>{
 const {s,m,r}=garden(82);
 for(let i=0;i<12&&!r.madiCare;i++)F.step(s);
 assert.equal(r.madiCare?.mode,'wind');
 assert.equal(r.madiCare?.until,s.worldTick+75);
 assert.equal(r.madiCare?.repeatUntil,s.worldTick+90);
 assert.equal(m.skillRest.climate,s.worldTick+10);
 assert.equal(r.skillHold,undefined);
 assert.equal(V.temperature(s,r).value,V.tempBand(r).hi);
 assert.equal(V.baseWaterUse(s,r),.8*Traits.ofPet(r).keep*.5/60);
 F.valid(s);
 const copy=F.migrate(JSON.parse(JSON.stringify(s)));
 assert.deepEqual(copy.individuals[0].madiCare,r.madiCare);
 F.step(copy);
 assert.deepEqual(copy.individuals[0].madiCare,r.madiCare,'reloading mid-cast cannot apply a second buff');
});

test('the normal engine puts a warm stone in the garden and the intended friend sits and warms',()=>{
 const {s,m,r}=garden(20);
 s.worldTick=3*F.Environment.SEASON_LEN+300;
 s.environment.climateMode='fixed';
 s.weather.kind='cloud';s.weather.wind=4;
 for(let i=0;i<24&&!Warm.at(s,r);i++)F.step(s);
 const stone=Warm.at(s,r);
 assert(stone);
 assert.equal(stone.amount,24);
 assert.equal(stone.until-stone.born,75);
 assert.equal(m.skillRest.warmth,stone.born+30);
 assert.equal(r.madiCare,undefined);
 assert.equal(V.temperature(s,r).value,V.tempBand(r).lo);
 assert.equal(V.coldExposure(s,r),0);
 assert.equal(r.skillHold,undefined);
 F.step(s);assert.equal(r.motion.kind,'bask');
 const restore=F.migrate(JSON.parse(JSON.stringify(s)));
 assert.deepEqual(Warm.at(restore,restore.individuals[0]),stone);
 assert.deepEqual(restore.individuals[0].warmVisit,r.warmVisit);
 F.valid(s);
});

test('the active friend feels the shore and daytime tree shade, with a cap when they overlap',()=>{
 const {s,r}=garden(80),W=F.World,E=F.Environment;
 s.worldTick=E.SEASON_LEN+300;
 W.openLake(s);
 const open={x:r.x,y:r.y},shore=W.shorePoint(s,r);
 assert(shore);
 const tree={id:'zelkova-1',x:.38,y:.83};
 s.world.trees=[tree];
 const at=point=>V.temperature(s,Object.assign(r,{x:point.x,y:point.y}));
 assert.deepEqual(at(open),{value:80,label:'더움'});
 assert.equal(at(shore).value,72);
 assert.equal(at(F.Trees.canopy(tree)).value,70);

 const willow={id:'willow-1',...shore},canopy=F.Trees.canopy(willow);
 willow.x+=shore.x-canopy.x;willow.y+=shore.y-canopy.y;
 s.world.trees=[willow];
 assert(F.Social.shadeFactor(s,Object.assign(r,shore))>0);
 assert.equal(at(shore).value,V.tempBand(r).hi);
 const leafShade=s.patches.find(z=>z.id==='shade'),previousShade={x:leafShade.x,y:leafShade.y};
 Object.assign(leafShade,shore);
 s.climate.T=85;
 assert.equal(at(shore).value,69,'lake and shade cool by at most 16 together');
 s.climate.T=80;
 Object.assign(leafShade,previousShade);
 assert.equal(V.temperature(s).value,80,'the world header uses ambient temperature');
 assert.equal(at(open).value,80,'relief ends when the friend leaves');

 s.worldTick=E.SEASON_LEN+900;
 assert.equal(at(shore).value,72,'lake relief still works without daylight');
 s.worldTick=E.SEASON_LEN+300;
 s.climate.T=68;
 assert.deepEqual(at(shore),{value:V.tempBand(r).hi,label:'적정'});
 s.world.trees=[];
 s.environment.climate='C03';
 s.worldTick=3*E.SEASON_LEN+300;
 s.climate.T=80;
 assert(W.frozen(s));
 assert.equal(at(shore).value,80);
 s.climate.T=20;
 assert.equal(at(shore).value,20);
 const closed=F.clone(s);
 closed.world.regions=closed.world.regions.filter(id=>id!=='lakeshore');
 closed.worldTick=E.SEASON_LEN+300;
 closed.climate.T=80;
 assert.equal(V.temperature(closed,closed.individuals[0]).value,80);
});

test('Madi helps with heat remaining after local cooling',()=>{
 const {s,m,r}=garden(70);
 const shade=s.patches.find(z=>z.id==='shade');
 Object.assign(shade,{x:r.x,y:r.y});
 assert.deepEqual(V.temperature(s,r),{value:V.tempBand(r).hi,label:'적정'});
 skillTick(s);
 assert.equal(m.skill,undefined);
 s.climate.T=80;
 assert.equal(V.temperature(s,r).value,72);
 for(let i=0;i<12&&!r.madiCare;i++)skillTick(s);
 assert.equal(r.madiCare?.mode,'wind');
 assert.deepEqual(V.temperature(s,r),{value:V.tempBand(r).hi,label:'적정'});
});

test('base water use rises smoothly above 65 after the shore, shade and Madi cool the friend',()=>{
 const {s,r,m}=garden(65),W=F.World,E=F.Environment;
 s.worldTick=E.SEASON_LEN+300;
 W.openLake(s);
 const baseline=V.baseWaterUse(s,r),used=ratio=>assert(Math.abs(V.baseWaterUse(s,r)/baseline-ratio)<1e-12);
 const top=V.tempBand(r).hi; // heat adds water use above the friend's own upper limit
 for(const [over,ratio] of [[0,1],[2,1.06],[5,1.15],[10,1.30],[15,1.45],[25,1.45]]){const ambient=top+over;
  s.climate.T=ambient;used(ratio);
 }
 s.climate.T=80;
 const shore=W.shorePoint(s,r);assert(shore);
 const open={x:r.x,y:r.y};
 Object.assign(r,shore);used(.5*(1+(72-top)*.03));
 const willow={id:'willow-1',...shore},canopy=F.Trees.canopy(willow);
 willow.x+=shore.x-canopy.x;willow.y+=shore.y-canopy.y;
 s.world.trees=[willow];
 used(.5);
 Object.assign(r,open);
 r.madiCare={mode:'wind',amount:8,by:m.id,until:s.worldTick+30};
 assert.equal(V.temperature(s,r).value,72);
 used(.5*(1+(72-top)*.03));
 r.madiCare.amount=16;used(.5);
 r.madiCare.until=s.worldTick;used(1+Math.min(.45,(80-top)*.03));
});

test('wind reaches other friends after ten seconds, the same friend after ninety, and retries after ten',()=>{
 const {s,m,r}=garden(82);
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

test('Madi makes room for wide leaves, then leaves the warm stone where it landed',()=>{
 const {s,m,r}=garden(22);
 Object.assign(r,{species:'superbum',xp:150,visualStage:3,x:.49,y:.73});
 skillTick(s);
 assert.equal(m.skill?.phase,'go');
 assert(m.skill.x<m.x,'backs away from a nearby friend');
 for(let i=0;i<18&&!Warm.list(s).length;i++)skillTick(s);
 const stone=Warm.list(s)[0];
 assert(stone);
 assert(Math.abs(m.x-r.x)>=.22);
 const oldPosition=[stone.x,stone.y];
 r.x+=.021;
 skillTick(s);
 assert.deepEqual([stone.x,stone.y],oldPosition);
 F.valid(s);
 const restored=F.migrate(JSON.parse(JSON.stringify(s)));
 assert.deepEqual(Warm.list(restored),[stone]);
});

test('two visitors reserve separate warm seats and make room for another friend',()=>{
 const {s,m,r}=garden(12);
 for(let i=0;i<16&&!Warm.list(s).length;i++)skillTick(s);
 const [stone]=Warm.list(s);
 assert(r.warmVisit);
 const guest=(id,x,y)=>({...F.clone(r),id,x,y,warmVisit:undefined});
 const other=guest('madi-guest',stone.x-.065,stone.y+.055),third=guest('madi-guest-3',stone.x,stone.y+.09);
 s.individuals.push(other,third);
 assert(Warm.visit(s,other));
 assert.equal(other.warmVisit.seat,1-r.warmVisit.seat);
 assert(!Warm.visit(s,third));
 for(let i=0;i<7&&!(Warm.at(s,r)&&Warm.at(s,other));i++){
  s.worldTick++;K.act(s,r);K.act(s,other);
 }
 assert.equal(Warm.at(s,r),stone);
 assert.equal(Warm.at(s,other),stone);
 assert(Warm.at(s,r).until>r.warmVisit.until);
 assert.equal(V.temperature(s,other).value,Math.min(V.tempBand(other).lo,12+stone.amount)); // the stone warms by its own amount, up to the friend's lower limit
 other.B=12;K.prepare(s);
 assert.equal(other.warmVisit,undefined);
 assert.equal(V.temperature(s,other).value,12);
 assert.equal(Warm.list(s).length,1);
 F.valid(s);
});

test('a level-up preserves a warm stone and cooldown; at most two can coexist',()=>{
 const {s,m,r}=garden(22);
 m.xp=8;
 for(let i=0;i<16&&!Warm.list(s).length;i++)skillTick(s);
 const first=Warm.list(s)[0];
 assert.equal(first.amount,12);
 assert.equal(first.until-first.born,40);
 const second={...F.clone(r),id:'stone-second',x:.85,y:.82,warmVisit:undefined};
 s.individuals.push(second);
 while(m.skill)skillTick(s);
 Warm.leave(s,m);
 m.xp=150;m.x=.68;m.y=.79;
 while(s.worldTick<first.born+29)skillTick(s);
 assert.equal(m.skill,undefined);
 assert.equal(m.skillRest.warmth,first.born+30);
 assert.equal(first.amount,12);
 skillTick(s);
 assert.equal(m.skill?.target,second.id);
 for(let i=0;i<7&&Warm.list(s).length<2;i++)skillTick(s);
 const next=Warm.list(s)[1];
 assert(next);
 assert.equal(next.until-next.born,75);
 assert.equal(next.amount,24);
 assert(first.until>next.born);
 const third={...F.clone(r),id:'stone-third',x:.2,y:.88,warmVisit:undefined};
 s.individuals.push(third);
 m.x=.385;m.y=.85;
 s.worldTick=next.born+5;
 // A forced preview can clear cooldowns but cannot add a third live deployable.
 assert.equal(K.force(s,m),false);
 assert.equal(Warm.list(s).length,2);
 s.worldTick=first.until;
 K.prepare(s);
 assert.equal(Warm.get(s,first.id),undefined);
 assert.equal(Warm.list(s)[0].id,next.id);
 assert.equal(r.warmVisit,undefined);
 F.valid(s);
});

test('an older saved warmth buff can finish without spawning an extra stone',()=>{
 const {s,m,r}=garden(20);
 r.madiCare={mode:'warmth',amount:24,until:s.worldTick+55,repeatUntil:s.worldTick+70,by:m.id};
 const copy=F.migrate(JSON.parse(JSON.stringify(s)));
 assert.equal(V.temperature(copy,copy.individuals[0]).value,V.tempBand(copy.individuals[0]).lo);
 assert.deepEqual(Warm.list(copy),[]);
});

test('wind casts with three leaf beats and uses at most three existing leaf sprites',()=>{
 const leaf=t=>Madi.poseAt('wind',t).leaf;
 assert(leaf(.20)<-.6&&leaf(.55)<-.8&&leaf(.91)>1);
 assert.equal(leaf(.38),0);
 assert.equal(leaf(.75),0);
 assert.equal(leaf(1.50),0);
 const assets=Object.fromEntries(['ginkgo-1','maple-2','ginkgo-2'].map(k=>['prop_'+k,{width:8,height:5,k}]));
 const draws=[],ctx=new Proxy({}, {get:(obj,k)=>k==='drawImage'?image=>draws.push(image.k):()=>{}});
 const anchors={x:65,y:100,targetX:140,targetY:105};
 MadiEffects.gust(ctx,assets,{...anchors,time:1.65});
 assert.deepEqual(draws,['ginkgo-1','maple-2','ginkgo-2']);
 MadiEffects.gust(ctx,assets,{...anchors,time:3.6});
 MadiEffects.gust(ctx,assets,{...anchors,time:1.65,reduced:true});
 assert.equal(draws.length,3);
 for(const species of ['ridley','bonbon','neolbi','bosong','jureong','superbum','maria','dico','madi']){
  const a=MadiEffects.receiveWind(species,.19,1);
  assert(a>0);
  assert.equal(-a,MadiEffects.receiveWind(species,.19,-1));
  assert.equal(MadiEffects.receiveWind(species,.82,1),0);
 }
 assert(MadiEffects.receiveWind('dico',.19,1)>MadiEffects.receiveWind('superbum',.19,1));
});

test('administrator dance, swimming, temperature and real south shelf contexts render for Madi',()=>{
 for(const kind of ['madiWarmth','madiWind','madiShelfBack','dance','swim']){
  const preview=Admin.motionPreview(F,kind,'madi');
  assert(preview.status());
  if(kind==='madiShelfBack')assert(F.Objects.shelfPose(preview.state,preview.state.individuals[0])?.back);
  preview.update(8);
  if(kind==='madiWarmth')assert(Warm.at(preview.state,preview.state.individuals[1]));
  if(kind==='madiWind')assert(preview.state.individuals[1].madiCare);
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

test('a cold Madi takes the other seat on the stone it gave to a friend',()=>{
 let {s}=garden(20);
 s.worldTick=3*F.Environment.SEASON_LEN+300;
 s.environment.climateMode='fixed';
 Object.assign(s.weather,{kind:'cloud',wind:4});
 for(let i=0;i<36;i++){
  const [r,m]=s.individuals;
  if(Warm.at(s,r)&&Warm.at(s,m)){
   assert.equal(r.warmVisit.stone,m.warmVisit.stone);
   assert.notEqual(r.warmVisit.seat,m.warmVisit.seat);
   assert.equal(V.temperature(s,m).label,'적정');
   F.valid(F.migrate(F.clone(s)));
   return;
  }
  s=F.step(F.copyForTick(s));
 }
 assert.fail('both friends should warm up at the same stone');
});

test('dry moss insulates only after arrival, and lit lanterns warm nearby friends without stacking',()=>{
 const {s,r}=garden(5),D=F.BambooDecor,E=F.Environment;
 Admin.run(F,s,'area','lower',true);
 const moss=F.Objects.patch(s,'moss');moss.S=0;
 const value=()=>V.temperature(s,r).value;
 const before=value();
 r.objectTask={object:'moss',kind:'moss'};r.objectArrived=false;
 assert.equal(value(),before);
 r.objectArrived=true;
 assert.equal(value(),before+4);assert.ok(V.coldExposure(s,r)<1);
 moss.S=1;assert.equal(value(),before+4);
 Object.assign(r,{x:1.1,y:-1.24});
 s.worldTick=E.TIME_START.noon+1;
 const lamp={id:D.LAMP+'-1',x:r.x+.1,y:r.y};
 s.world.bambooDecor={items:[lamp]};
 const raw=V.temperatureValue(s,r);
 assert.equal(value(),raw+4);
 s.worldTick=E.TIME_START.dusk+1;
 assert.equal(value(),V.temperatureValue(s,r)+6);
 r.objectArrived=false;
 assert.equal(value(),V.temperatureValue(s,r)+6);
 lamp.x+=.2;assert.equal(value(),V.temperatureValue(s,r));
 lamp.x=r.x;s.worldTick=E.TIME_START.noon+1;s.weather.kind='snow';
 assert.equal(value(),V.temperatureValue(s,r)+6);
 s.climate.T=V.tempBand(r).lo-1;s.weather.wind=0;
 assert.equal(value(),V.tempBand(r).lo);assert.ok(V.warmEnough(s,r));assert.equal(V.coldExposure(s,r),0);
});
