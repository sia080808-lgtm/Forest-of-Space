const {test}=require('node:test');
const assert=require('node:assert/strict');
const F=require('../../app/src/main/assets/web/engine');
const Admin=require('../../app/src/main/assets/web/admin');
const {World,Objects,Space,MeadowGobi,MeadowPuddles}=F;

function forest({wet=true,bridge=true,point={x:1.87,y:2.74}}={}){
 const s=F.create(0,7);
 s.started=true;s.environment.tutorialDone=true;s.recruitment.nextAttempt=1e9;s.sunlight.balance=500;
 for(const id of World.ADMIN_AREAS.slice(0,-1))Admin.run(F,s,'area',id,true);
 if(bridge)F.placeStreamCrossing(s,{x:1.58,y:2.44});
 Admin.run(F,s,'season',1);Admin.run(F,s,'time','morning');Admin.run(F,s,'weather','sun');Admin.run(F,s,'wind',5);
 s.weather.remaining=240;
 MeadowGobi.step(s);
 const g=s.world.meadowGobi;
 if(wet)g.mounds.push({id:'gobi-soil-'+g.nextMound++,x:1.23,y:3.47,U:1.5,W:0,born:s.worldTick,until:s.worldTick+500});
 s.world.meadowPuddles=MeadowPuddles.active(s).map(z=>({...z,water:wet?z.capacity:0}));
 Object.assign(s.individuals[0],{...point,B:58,nutrition:63,energy:77,windMeadowAfter:0});
 F.valid(s);
 return s;
}
const choose=(s,p)=>Objects.choose(s,p,()=>.65);

test('a friend crosses on foot, stays for available water and food, then leaves the dry meadow',()=>{
 const s=forest({point:{x:1.76,y:2.05}}),p=s.individuals[0],id=p.id;
 choose(s,p);
 assert.equal(p.stroll?.areaVisit,'meadow');
 F.step(s);
 const loaded=F.migrate(JSON.parse(JSON.stringify(s)),0),walker=loaded.individuals[0];
 assert.equal(walker.id,id);
 assert.deepEqual(walker.stroll,p.stroll);
 let visits=0,usedCrossing=false;
 for(let i=0;i<180;i++){
  F.step(loaded);
  usedCrossing||=!!World.streamStep(loaded,walker);
  if(walker.y>=World.SOUTH_STREAM.end)visits++;
 }
 assert.ok(usedCrossing);
 assert.ok(visits>=135,'the same friend stays after arriving and wrapping up the stroll');
 assert.ok(Number.isSafeInteger(walker.areaMemories?.meadow));
 for(const pool of MeadowPuddles.active(loaded))pool.water=0;
 loaded.world.meadowGobi.mounds.length=0;
 let returned=false;
 for(let i=0;i<240&&!returned;i++){
  F.step(loaded);
  returned=walker.y<2.20;
 }
 assert.ok(returned,'when local care disappears the same friend goes elsewhere');
 F.valid(loaded);
});

test('a familiar available companion changes the next outing without a preset area',()=>{
 const base=forest({wet:false}),p=base.individuals[0];
 const buddy={...F.clone(p),id:'buddy',name:'친구',x:1.84,y:3.54};
 base.individuals.push(buddy);
 const bonded=F.clone(base),[walker,friend]=bonded.individuals;
 bonded.objects.friendships={[Objects.pairKey(walker,friend)]:{
  ids:[walker.id,friend.id].sort(),points:8,last:bonded.worldTick,today:1,day:Math.floor(bonded.worldTick/1200)
 }};
 choose(base,p);
 assert.notEqual(p.stroll?.areaVisit,'meadow');
 choose(bonded,walker);
 assert.equal(walker.stroll?.areaVisit,'meadow');
 assert.ok(Space.distance(walker.stroll,friend)<.31&&Space.distance(walker.stroll,friend)>.14);
 F.valid(bonded);
});

test('regional trips respect the real creek crossing and give way to an urgent drink',()=>{
 const point={x:1.76,y:2.05};
 const noBridge=forest({point,bridge:false}),blocked=noBridge.individuals[0];
 choose(noBridge,blocked);
 assert.notEqual(blocked.stroll?.areaVisit,'meadow');
 const s=forest({point}),p=s.individuals[0];
 choose(s,p);
 assert.equal(p.stroll?.areaVisit,'meadow');
 p.B=17;
 F.step(s);
 assert.equal(p.stroll?.areaVisit,undefined);
 assert.equal(p.action,'drink');
 F.valid(s);
});

test('the same friend changes regional choice with the weather through the existing route',()=>{
 const start={x:1.76,y:2.05};
 const base=forest({wet:false,point:start}),p=base.individuals[0];
 Admin.run(F,base,'time','noon');
 p.species='jureong';p.B=61;p.nutrition=64;p.energy=80;
 const calm=F.clone(base),windy=F.clone(base);
 // A warm summer day lets the meadow breeze offset the meadow's added latitude heat.
 // Keep temperature and light equal so the two choices differ by wind alone.
 for(const s of [calm,windy]){
  Object.assign(s.climate,{T:67,L:48});
  Object.assign(s.weather,{kind:'cloud',transition:0,wind_dir:0});
 }
 calm.weather.wind=4;
 windy.weather.wind=32;
 const [a]=calm.individuals,[b]=windy.individuals;
 choose(calm,a);choose(windy,b);
 assert.equal(a.stroll?.areaVisit,'creek');
 assert.equal(a.stroll.regional,'water');
 assert.equal(b.stroll?.areaVisit,'meadow');
 assert.ok(Space.route(windy,b,b.stroll,b.id).some(q=>World.inStream(windy,q)));
 assert.equal(b.id,a.id);
 assert.equal(b.home,undefined);
 b.B=17;
 F.step(windy);
 assert.equal(b.stroll?.areaVisit,undefined);
 assert.equal(b.action,'drink');
 F.valid(windy);
});

test('a cold friend walks into silvergrass and can leave the windbreak when thirsty',()=>{
 const s=forest({wet:true,point:{x:2.33,y:3.55}}),p=s.individuals[0];
 Admin.run(F,s,'season',3);Admin.run(F,s,'time','noon');
 Object.assign(s.climate,{T:35,L:62});
 Object.assign(s.weather,{kind:'sun',wind:32,wind_dir:0,transition:0,remaining:240});
 const exposed=F.Weather.wind(s,p);
 choose(s,p);
 const target=p.stroll;
 assert.equal(target?.windbreak,'silvergrass');
 assert.ok(F.Weather.wind(s,{...p,...target})<=exposed-5);
 for(let i=0;i<13&&target.arrivedAt==null;i++)F.step(s);
 assert.ok(target.arrivedAt!=null);
 assert.ok(F.dist(p,target)<.005);
 assert.ok(F.Weather.wind(s,p)<exposed);
 p.B=17;
 F.step(s);
 assert.notEqual(p.stroll?.windbreak,'silvergrass');
 assert.equal(p.action,'drink');
 F.valid(s);
});

function companions({bond=true,reverse=false,idle=false}={}){
 const s=forest(),a=s.individuals[0],b={...F.clone(a),id:'creek-buddy',name:'엘리시',species:'bonbon'},t=s.worldTick;
 s.individuals.push(b);
 const points=reverse?[[1.610,2.560],[1.740,2.595]]:[[1.555,2.330],[1.680,2.300]];
 const goal=reverse?{x:1.58,y:1.71,areaVisit:'south'}:{x:1.58,y:3.58,areaVisit:'meadow'};
 for(const [i,p] of s.individuals.entries())Object.assign(p,{x:points[i][0],y:points[i][1],B:57,nutrition:65,energy:80,
  nextObjectChoice:t+25,socialUntil:t+120});
 a.stroll={...goal,since:t,deadline:t+100,linger:14,layout:s.layoutRevision};
 if(!idle)b.stroll={x:1.82,y:b.y,since:t,deadline:t+100,linger:14};
 if(bond)s.objects.friendships={[Objects.pairKey(a,b)]:{
  ids:[a.id,b.id].sort(),points:8,last:t,today:1,day:Math.floor(t/1200)
 }};
 F.valid(s);
 return s;
}

test('friends queue on dry banks and use the same real stepping stones one at a time',()=>{
 for(const reverse of [false,true]){
  let s=companions({reverse,idle:reverse});
  const route={...s.individuals[0].stroll},used=[],waiting=new Set();
  for(let i=0;i<45;i++){
   s=F.step(F.copyForTick(s));
   const [leader,buddy]=s.individuals,inWater=s.individuals.filter(p=>World.inStream(s,p));
   assert.ok(inWater.length<=1);
   for(const p of inWater){assert.ok(World.streamStep(s,p));if(!used.includes(p.id))used.push(p.id);}
   for(const p of [leader,buddy])if(p.motion.crossingCompany?.waiting){
    assert.equal(p.motion.distance,0);
    assert.ok(!World.inStream(s,p));
    waiting.add(p.id);
   }
   if(i<24)assert.equal(leader.stroll?.since,route.since);
  }
  assert.deepEqual(used,s.individuals.map(p=>p.id));
  assert.equal(waiting.size,2);
  assert.ok(s.individuals.every(p=>reverse?p.y<2.26:p.y>World.SOUTH_STREAM.end));
  F.valid(s);
 }
});

test('thirst, a closing creek or lack of familiarity leaves both independent',()=>{
 for(const cause of ['thirst','flood','unfamiliar']){
  const s=companions({bond:cause!=='unfamiliar'}),[a,b]=s.individuals;
  if(cause==='unfamiliar'){
   for(let i=0;i<8;i++){
    F.step(s);
    assert.ok(!a.motion.crossingCompany&&!b.motion.crossingCompany);
   }
   assert.ok(a.y>2.33);
   continue;
  }
  F.step(s);
  assert.ok(a.motion.crossingCompany?.waiting&&b.motion.crossingCompany?.waiting);
  if(cause==='thirst')b.B=17;
  else s.world.streamWater={rise:.95,closed:true};
  F.step(s);
  assert.ok(!a.motion.crossingCompany&&!b.motion.crossingCompany);
  if(cause==='thirst')assert.equal(b.action,'drink');
  else assert.ok(s.individuals.every(p=>!World.inStream(s,p)));
  F.valid(s);
 }
});
