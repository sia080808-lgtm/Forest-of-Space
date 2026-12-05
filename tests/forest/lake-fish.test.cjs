const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const F=require('../../app/src/main/assets/web/engine');
const Fish=require('../../app/src/main/assets/web/lake-fish');
const Audio=require('../../app/src/main/assets/web/audio');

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
 s.worldTick=10890;
 assert.equal(Fish.frame(s,10890),null);
 assert.equal(Fish.frame(F.create(),0),null);
});

test('one rare jump joins both swim poses continuously and lands near the dry bank',()=>{
 const s=garden();
 F.step(s);
 assert.equal(s.world.lake.carpJumpAt,120);
 assert.equal(Fish.frame(s,120).carp.lift,0);
 assert.ok(Fish.frame(s,120.44).carp.lift>.98);
 const {leap,carp}=Fish.frame(s,120.88),bank={x:2.166,y:1.065};
 assert.equal(carp.lift,0);
 assert.ok(F.World.inWater(s,leap.into)&&!F.World.inWater(s,bank));
 assert.ok(Math.abs(carp.x-leap.into.x)<.001&&Math.abs(carp.y-leap.into.y)<.001);
 assert.ok(Fish.glance(s,s.individuals[0],leap.into,bank,121.2)?.amount>.4);
 const starts=[];
 for(let t=121;t<2400;t++){
  s.worldTick=t;
  Fish.step(s);
  if(s.world.lake.carpJumpAt===t)starts.push(t);
 }
 assert.deepEqual(starts,[1680]);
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
