const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const F=require('../../app/src/main/assets/web/engine');
const Fish=require('../../app/src/main/assets/web/lake-fish');
const Effects=require('../../app/src/main/assets/web/world-effects');
const Admin=require('../../app/src/main/assets/web/admin');
const Audio=require('../../app/src/main/assets/web/audio');
const {createCanvas}=require('@napi-rs/canvas');

function garden(){
 const s=F.create(0,18);
 s.started=true;s.environment.tutorialDone=true;s.recruitment.nextAttempt=1e9;
 F.World.openLake(s);s.worldTick=119;
 Object.assign(s.weather,{kind:'sun',wind:8,remaining:240,transition:0});
 const p=s.individuals[0];
 Object.assign(p,{x:2.22,y:1.065,B:62,energy:81,nutrition:65,action:'wander',
  nextObjectChoice:220,shelter:{phase:'outside',since:0},
  stroll:{x:1.94,y:1.061,since:119,deadline:219,linger:12}});
 return s;
}

test('both routes stay in open water, and motion reduction holds both sprites still',()=>{
 const s=garden(),bounds={x0:Infinity,x1:-Infinity};
 for(let t=0;t<310;t+=.125){
  const {carp,catfish,leap}=Fish.frame(s,t);
  assert.equal(leap,null);
  for(const q of [carp,catfish])assert.ok(F.World.waterD(q.x,q.y)<.89);
  bounds.x0=Math.min(bounds.x0,carp.x);bounds.x1=Math.max(bounds.x1,carp.x);
 }
 assert.ok(bounds.x1-bounds.x0>1);
 s.settings.reducedMotion=true;
 assert.deepEqual(Fish.frame(s,0),Fish.frame(s,121.5));
 assert.deepEqual(Fish.frame(s,35).bubbles,[]);
 s.worldTick=10890;
 assert.equal(Fish.frame(s,10890),null);
 assert.equal(Fish.frame(F.create(),0),null);
});

test('carp and catfish dive in turn, pass through a visible shadow and surface farther along the route',()=>{
 const s=garden(),before=F.clone(s);
 for(const [kind,shallow,shadow,deep,rising,up] of [
  ['carp',29,33,35.4,43,46],['catfish',62,66.5,69.65,85,90]
 ]){
  const other=kind==='carp'?'catfish':'carp';
  const frames=[shallow,shadow,deep,rising,up].map(t=>Fish.frame(s,t));
  const [near,dark,gone,returning,visible]=frames.map(f=>f[kind]);
  assert.ok(near.alpha>.55&&visible.alpha>.55);
  assert.ok(dark.alpha===0&&dark.shadow>0);
  assert.ok(returning.alpha>0&&returning.shadow>0);
  assert.deepEqual([gone.depth,gone.alpha,gone.shadow],[1,0,0]);
  assert.ok(frames[2][other].alpha+frames[2][other].shadow>.2);
  assert.ok(Math.hypot(gone.x-visible.x,gone.y-visible.y)>.09);
  assert.equal(frames[2].leap,null);
  assert.ok(frames[2].bubbles.length>=2);
  for(const b of frames[2].bubbles){
   assert.ok(F.World.inWater(s,b));
   assert.ok(Math.hypot(b.x-gone.x,b.y-gone.y)<.10);
  }
  assert.deepEqual(frames[4].bubbles,[]);
 }
 assert.deepEqual(Fish.frame(s,37).bubbles,[],'between the two carp bubble packets');
 assert.deepEqual(s,before,'depth and surface effects never change the save or RNG');
});

test('carp slow to forage, while catfish rest by cover and use a broader bottom route at night',()=>{
 const s=garden();
 const at=(t,k)=>Fish.frame(s,t)[k],distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
 const travel=(start,end,kind)=>{
  let total=0;
  for(let t=start;t<end;t++)total+=distance(at(t,kind),at(t+1,kind));
  return total;
 };
 assert.ok(travel(5,35,'catfish')<.03);
 assert.ok(travel(5,35,'carp')>.55);
 assert.ok(travel(600,700,'catfish')>1.7*travel(0,100,'catfish'));
 assert.ok(at(10,'catfish').depth>.65&&at(610,'catfish').depth<.35);
 assert.ok(at(64,'carp').grazing>.95&&at(76,'carp').grazing===0);
 assert.ok(distance(at(63.5,'carp'),at(64.5,'carp'))<.35*distance(at(75,'carp'),at(76,'carp')));
 for(const boundary of [F.Environment.TIME_START.dusk,F.Environment.TIME_START.night,F.Environment.TIME_START.dawn,F.Environment.DAY_SECONDS]){
  assert.ok(distance(at(boundary-.05,'catfish'),at(boundary+.05,'catfish'))<.01);
 }
 for(let t=0;t<F.Environment.DAY_SECONDS;t+=.25){
  const first=at(t,'catfish').heading,second=at(t+.25,'catfish').heading;
  assert.ok(Math.acos(Math.cos(first-second))<.24,'the catfish turns smoothly between routes and pauses');
 }
});
test('carp feeding reduces local stock once and a rich larva patch can replace a bottom meal',()=>{
 const s=garden(),lake=s.world.lake,events=[];
 s.worldTick=4864;Fish.step(s,F.event);Fish.step(s,F.event);
 assert.deepEqual(lake.benthos,[3,4]);
 assert.equal(lake.carpMeal.kind,'bottom');
 s.worldTick=5040;Fish.step(s,F.event);
 assert.deepEqual(lake.benthos,[4,4]);
 const at=(id,x,y)=>({id,kind:'larva',x,y,born:4800,rest:1e9});
 lake.life=[at('a',1.70,.77),at('b',1.72,.76),at('c',1.69,.76),at('d',2.85,.37),at('e',2.84,.38),at('f',2.86,.39)];
 s.worldTick=5064;Fish.step(s,(_state,type)=>events.push(type));
 assert.equal(lake.carpMeal.kind,'larva');
 assert.equal(lake.life.length,5);
 assert.deepEqual(lake.benthos,[4,4]);
 assert.deepEqual(events,['lake-feeding']);
 const reach=Fish.frame(s,5064.61),contact=Fish.frame(s,5064.63);
 assert.ok(reach.carpBite.age<0&&contact.carpBite.age>=0);
 assert.ok(F.World.waterDistance2(contact.carp,lake.carpMeal)<.06**2);
 for(let t=5064;t<5066.1;t+=1/60){
  const first=Fish.frame(s,t).carp,second=Fish.frame(s,t+1/60).carp;
  assert.ok(F.World.inWater(s,first)&&Math.acos(Math.cos(first.heading-second.heading))<.16);
 }
 s.settings.reducedMotion=true;
 assert.equal(Fish.frame(s,5064.63).carpBite,null);
 F.valid(F.migrate(F.clone(s)));
});

test('catfish protects covered and depleted schools and strikes at most once per night before medaka recover',()=>{
 const s=garden(),lake=s.world.lake;
 const atSchool=(id,t,n)=>{const {x,y}=Fish.frame(s,t).catfish;return {id,kind:'medaka',x:x+.06,y,n,born:3600,rest:1e9};};
 s.worldTick=5450;
 const near=atSchool('near',5450),far={id:'far',kind:'medaka',x:2.86,y:.38,born:3600,rest:1e9};
 lake.life=[near,far];Fish.step(s);
 assert.equal(near.n,4);assert.equal(F.World.schoolSize(far),5);
 assert.equal(lake.catfishMeal.school,near.id);
 assert.equal(Fish.frame(s,5450.3).strike.meal.school,near.id);
 s.worldTick=5455;Fish.step(s);assert.equal(near.n,4);
 s.worldTick=near.regrowAt;F.World.lakeStep(s);
 assert.equal(near.n,5);assert.equal(near.regrowAt,undefined);
 s.worldTick=6650;Object.assign(near,atSchool('near',6650,5));
 lake.lilies=[{id:'cover',x:near.x,y:near.y,born:6600}];Fish.step(s);
 assert.equal(near.n,5);assert.equal(lake.catfishMeal.tick,5450);
 lake.lilies=[];near.n=3;Fish.step(s);assert.equal(near.n,3);
 lake.life=[near];near.n=5;Fish.step(s);assert.equal(near.n,5);
 const saved=F.migrate(F.clone(s));F.valid(saved);
 assert.deepEqual(saved.world.lake.catfishMeal,lake.catfishMeal);
});

test('deep fish disappear in the underwater draw and bubbles still show in the separate surface draw',()=>{
 const s=garden(),canvas=createCanvas(384,576),c=canvas.getContext('2d');
 const strip=createCanvas(120,10),brush=strip.getContext('2d');
 brush.fillStyle='#ac8356';brush.fillRect(0,2,120,6);
 const assets={carp:strip,catfish:strip},hasPixels=()=>
  c.getImageData(0,0,canvas.width,canvas.height).data.some((alpha,i)=>i%4===3&&alpha>0);
 const render=(t,surface)=>{
  c.clearRect(0,0,384,576);
  const f=Fish.frame(s,t);
  Fish.paint(c,100,576,f,assets,p=>p!==f.catfish,surface,createCanvas);
  return hasPixels();
 };
 assert.equal(render(33,false),true,'the fish-shaped shadow still shows while descending');
 assert.equal(render(35.4,false),false,'the deeply submerged fish has no body or shadow');
 assert.equal(render(35.4,true),true,'bubbles are on the surface at the same moment');
 assert.equal(render(37,true),false,'the packet fades out');
 assert.equal(render(46,false),true,'the colored fish shows again');
});

test('one rare jump joins both swim poses continuously and lands near the dry bank',()=>{
 const s=garden();
 F.step(s);
 assert.equal(s.world.lake.carpJumpAt,120);
 assert.equal(Fish.frame(s,120).carp.lift,0);
 assert.ok(Fish.frame(s,120.44).carp.lift>.98);
 assert.equal(Fish.frame(s,120.44).carp.depth,0);
 const {leap,carp}=Fish.frame(s,120.88),bank={x:2.166,y:1.065};
 assert.equal(carp.lift,0);
 assert.ok(F.World.inWater(s,leap.into)&&!F.World.inWater(s,bank));
 assert.ok(Math.abs(carp.x-leap.into.x)<.001&&Math.abs(carp.y-leap.into.y)<.001);
 assert.equal(carp.depth,0);
 assert.ok(Fish.glance(s,s.individuals[0],leap.into,bank,121.2)?.amount>.4);
 const starts=[];
 for(let t=121;t<2400;t++){
  s.worldTick=t;
  Fish.step(s);
  if(s.world.lake.carpJumpAt===t){
   starts.push(t);
   assert.equal(Fish.frame(s,t+.44).carp.depth,0);
  }
 }
 assert.deepEqual(starts,[1710]);
 s.worldTick=2520;Object.assign(s.weather,{kind:'rain',intensity:80});
 Fish.step(s);assert.equal(Fish.landing(s),null);
 s.weather.kind='sun';s.weather.wind=55;
 Fish.step(s);assert.equal(Fish.landing(s),null);
});

test('only an on-screen free walker pauses for one tick then resumes the same stroll',()=>{
 const before=garden(),after=F.clone(before),quiet=F.clone(before),old={...after.individuals[0].stroll};
 for(const s of [before,after,quiet])F.step(s);
 quiet.settings.reducedMotion=true;
 const p=after.individuals[0],previous={x:p.x,y:p.y};
 assert.ok(Fish.stopForSplash({...after,worldTick:121},p,Fish.landing(after)));
 F.step(before,{puddleOnScreen:()=>false});
 F.step(quiet,{puddleOnScreen:()=>true});
 F.step(after,{puddleOnScreen:()=>true});
 assert.equal(p.motion.distance,0);
 assert.ok(!p.motion.sunlight);
 assert.deepEqual({x:p.x,y:p.y},previous);
 assert.ok(before.individuals[0].motion.distance>0&&quiet.individuals[0].motion.distance>0);
 assert.equal(p.stroll.deadline,old.deadline+1);
 assert.equal(p.stroll.x,old.x);
 F.step(after,{puddleOnScreen:()=>true});
 assert.ok(p.motion.distance>0);
 F.valid(after);
});

test('the splash plays once while observed and old saves stay valid',()=>{
 const s=garden();
 const older=F.clone(s);
 delete older.world.lake;
 F.valid(F.migrate(JSON.parse(JSON.stringify(older)),0));
 assert.ok(Fish.frame(older,older.worldTick)?.carp);
 assert.doesNotThrow(()=>F.step(older));
 F.step(s);
 const point=Fish.landing(s),clock={};
 assert.equal(Fish.cue(clock,s,point.at-.04,point),null);
 assert.equal(Fish.cue(clock,s,point.at+.01,point)?.level,.85);
 assert.equal(Fish.cue(clock,s,point.at+.04,point),null);
 assert.equal(Fish.cue({},s,point.at+.01,point),null);
 assert.ok(fs.existsSync(path.join(__dirname,'../../app/src/main/assets/web/assets/audio',Audio.FILES.carpSplash)));
 for(const name of ['carp','catfish'])assert.ok(fs.existsSync(path.join(__dirname,'../../app/src/main/assets/web/assets/forest/lake/life-'+name+'.png')));
 const saved=F.migrate(JSON.parse(JSON.stringify(s)),0);
 assert.deepEqual(Fish.landing(saved),point);
 saved.world.lake.carpJumpAt='120';
 assert.throws(()=>F.valid(saved),/잉어/);
});

test('an actual west-shore landing sends a crest to one reed and draws out a hidden frog',()=>{
 const s=garden(),R=F.World.Reeds,lake=s.world.lake;
 s.worldTick=1710;Fish.step(s);
 assert.equal(Fish.frame(s,1710.50).reedWave,null);
 s.worldTick++;Fish.step(s);Fish.step(s);
 const host=R.at(s,'reed-7');
 assert.deepEqual(lake.carpReedWave,{id:host.id,x:host.x,y:host.y});
 const approach=Fish.frame(s,1712).reedWave;
 assert.equal(approach.brush,0);
 assert.ok(F.World.inWater(s,approach.to));
 const time=approach.arrival+.48,crest=Fish.frame(s,time).reedWave;
 assert.ok(Math.abs(Fish.frame(s,approach.arrival+.22).reedWave.brush)>.05);
 assert.ok(crest.arrival>crest.from.at+1.5);
 const frog={id:'life6',kind:'frog',x:host.x+.06,y:host.y,born:1700,rest:1880,reedVisit:{...lake.carpReedWave,at:1711}};
 lake.life=[frog];s.worldTick=Math.floor(time);
 assert.equal(R.frogPose(s,frog,time).alpha,0);
 assert.ok(R.frogPose(s,frog,time,crest.arrival).alpha>.95);
 assert.equal(Fish.frame(s,crest.arrival+2).reedWave,null);
 const loaded=F.migrate(JSON.parse(JSON.stringify(s)),0);
 assert.deepEqual(Fish.frame(loaded,time).reedWave,crest);
 s.settings.reducedMotion=true;
 assert.equal(Fish.frame(s,time).reedWave,null);
 s.settings.reducedMotion=false;
 F.layout(s,{[host.id]:R.candidates(s,{x:2.3,y:1.02})[0]});
 assert.equal(Fish.frame(s,time).reedWave,null);
 Admin.run(F,loaded,'time','noon');
 assert.equal(loaded.world.lake.carpReedWave,undefined);
 F.valid(loaded);
});

test('one moonlit pass bends smoothly through the reflection while living lilies shelter the same school',()=>{
 const s=garden(),lake=s.world.lake,moon=Effects.moonReflection(F.World.LAKE);
 s.worldTick=4324;
 const fish={id:'life1',kind:'medaka',x:moon.x+.1,y:moon.y+.03,born:3800,n:5};
 const pad={id:'lily1',x:moon.x+.19,y:moon.y+.11,born:4300};
 lake.life=[fish,{id:'life2',kind:'medaka',x:moon.x+.31,y:moon.y+.20,born:3800,n:5}];lake.lilies=[pad];
 const storm=F.clone(s);storm.weather.wind=65;Fish.step(storm);
 const newMoon=F.clone(s);newMoon.environment.calendar.start=-(4*1200);Fish.step(newMoon);
 assert.ok(!storm.world.lake.catfishMoonPass&&!newMoon.world.lake.catfishMoonPass);
 const alone=F.clone(s);alone.world.lake.lilies=[];Fish.step(alone);
 assert.equal(alone.world.lake.catfishMoonPass,undefined);
 alone.worldTick=4624;Fish.step(alone);
 assert.deepEqual(alone.world.lake.catfishMoonPass,{at:4624});
 Fish.step(s);
 assert.deepEqual(lake.catfishMoonPass,{at:4324,refuge:{school:fish.id,pad:pad.id}});
 const before=F.clone(s),at=Fish.frame(s,4333);
 assert.ok(Math.hypot(at.catfish.x-moon.x,at.catfish.y-moon.y)<.001&&at.catfish.moonGlow>.8);
 assert.ok(at.moonPass.wake>.8&&at.moonPass.refuge.pull>.9);
 assert.equal(at.moonPass.refuge.pad.id,pad.id);
 assert.equal(Fish.frame(s,4327).moonPass.refuge,null);
 assert.equal(Fish.frame(s,4343).moonPass.refuge,null);
 assert.equal(Fish.frame(s,4344).moonPass,null);
 for(let t=4324;t<4344;t+=.025){
  const a=Fish.frame(s,t).catfish,b=Fish.frame(s,t+.025).catfish;
  assert.ok(F.World.inWater(s,a)&&Math.acos(Math.cos(b.heading-a.heading))<.12);
 }
 assert.deepEqual(s,before,'rendered sheltering does not move or eat any fish');
 s.worldTick=4330;Fish.step(s);
 assert.equal(lake.catfishMeal,undefined);
 assert.equal(fish.n,5);
 const loaded=F.migrate(F.clone(s));
 assert.deepEqual(loaded.world.lake.catfishMoonPass,lake.catfishMoonPass);
 loaded.settings.reducedMotion=true;
 assert.equal(Fish.frame(loaded,4333).moonPass,null);
 s.worldTick=4424;Fish.step(s);
 assert.equal(lake.catfishMoonPass.at,4324);
 lake.lilies=[];
 assert.equal(Fish.frame(s,4333).moonPass.refuge,null);
});
