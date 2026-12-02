const {test}=require('node:test'),assert=require('node:assert/strict');
const web='../../app/src/main/assets/web';
const F=require(web+'/engine'),AfterRain=require(web+'/after-rain'),Today=require(web+'/today');

function clearingRain(){
 const s=F.create(0,17),p=s.individuals[0],soil=s.patches.find(z=>z.id==='crevice');
 s.worldTick=250;s.started=true;s.environment.tutorialDone=true;s.recruitment.nextAttempt=1e9;
 Object.assign(p,{x:.44,y:.52,B:52,energy:82,mood:82,nutrition:62});
 Object.assign(s.weather,{kind:'rain',remaining:200,wind:12,intensity:60,transition:0,rainEpoch:1});
 const initial=F.totalWater(s);
 F.advance(s,120);
 assert.ok(F.Shelter.inside(s,p));
 assert.equal(soil.W,0,'the soil is not saturated');
 assert.ok(soil.rainPocket>=.6&&soil.rainPocket<=AfterRain.pocketCapacity('crevice'));
 const l=s.ledger;
 assert.ok(Math.abs(F.totalWater(s)-(initial+l.rain+l.snow+l.condensation+l.spring-l.evaporation-l.outflow-l.physiology))<1e-6);
 Object.assign(s.weather,{kind:'cloud',remaining:160,wind:8,intensity:0,transition:10,lastRainEnd:s.worldTick,lastRainEpoch:1});
 Object.assign(s.environment,{precipFrom:{rain:.6},windFrom:12,windTarget:8});
 return s;
}

function waitForSplash(s){
 for(let i=0;i<45&&!AfterRain.live(s);i++)s=F.copyForTick(F.step(s));
 assert.ok(AfterRain.live(s),'a friend must walk out of the real shelter to the rainwater');
 return s;
}

test('after a real shelter exit, water from the rain yields one four-second splash and a Today entry',()=>{
 let s=clearingRain();
 for(let i=0;i<45&&!AfterRain.outing(s);i++)s=F.copyForTick(F.step(s));
 const walking=Today.collect(s).now;
 assert.match(walking.text,/걸어가고 있어요/);
 s=waitForSplash(s);
 const {started,point}=AfterRain.live(s);
 assert.equal(F.Environment.precipitation(s,'rain'),0);
 assert.deepEqual(Today.collect(s).now.target,walking.target);
 assert.equal(Today.collect(s).now.id,walking.id);
 assert.match(Today.collect(s).now.text,/물웅덩이에서 물장구/);
 for(let second=0;second<4;second++){
  assert.equal(s.worldTick-started,second);
  assert.equal(s.individuals[0].motion.kind,'splash');
  assert.equal(s.individuals[0].motion.water,0);
  s=F.copyForTick(F.step(s));
 }
 assert.equal(AfterRain.live(s),null);
 const [done]=s.events.filter(e=>e.type==='after-rain');
 assert.equal(done.tick-started,4);
 const finished=Today.collect(s).history.find(e=>e.text===done.text);
 assert.deepEqual(finished.target,{point});
 assert.equal(finished.liveId,walking.id);
 F.valid(s);
 const loaded=F.migrate(JSON.parse(JSON.stringify(s)));
 const p=loaded.individuals[0];
 assert.equal(loaded.weather.afterRainPlayedAt,loaded.weather.lastRainEnd);
 AfterRain.observeExit(loaded,p,loaded.shelters.facilities[0].id);
 F.advance(loaded,15);
 assert.equal(loaded.events.filter(e=>e.type==='after-rain').length,1);
});

function nearbyFriend(s,species='bonbon'){
 const p=s.individuals[0];
 const [,name]=F.SPECIES.find(([id])=>id===species);
 const friend={...F.clone(p),id:'rain-friend',species,name,x:.54,y:.52,
  nextObjectChoice:s.worldTick+9,action:'wander',target:null,objectTask:null};
 delete friend.walkPlan;
 s.individuals.push(friend);
 return friend;
}

test('wet shelter exits shake while the friend walks, without using water or taking a movement tick',()=>{
 let s=clearingRain(),shakes=0;
 for(let tick=0;tick<18;tick++){
  s=F.copyForTick(F.step(s));
  const p=s.individuals[0];
  if(AfterRain.shake(s,p)!==null){
   shakes++;
   assert.ok(p.motion.distance>0);
   assert.equal(p.motion.water,0);
   assert.ok(p.wetFilm>0);
  }
 }
 assert.equal(shakes,2);
 const ledger=s.ledger;
 assert.ok(Number.isFinite(ledger.rain));
 F.valid(s);
});

test('all species can reply once and earn one mutual point without extending the solo scene',()=>{
 for(const [index,[species]] of F.SPECIES.entries()){
  const s=F.advance(clearingRain(),13),lead=s.individuals[0],friend=nearbyFriend(s,species);
  if(index%2)s.individuals.reverse();
  let walking=0,tapping=0;
  for(let i=0;i<4;i++){
   F.step(s);
   const scene=AfterRain.live(s);
   assert.ok(scene,species);
   assert.equal(lead.motion.kind,'splash',species);
   if(scene.replyMoving)walking++;
   if(scene.replyAt===s.worldTick){
    tapping++;
    assert.equal(friend.motion.kind,'splash');
    assert.match(Today.collect(s).now.text,/함께 물장구/);
   }
   assert.equal(F.Objects.affinity(s,lead,friend),0);
  }
  F.step(s);
  assert.ok(walking<=2,species);
  assert.equal(tapping,1,species);
  assert.equal(AfterRain.live(s),null);
  assert.equal(F.Objects.affinity(s,lead,friend),1);
  assert.equal(s.events.filter(e=>e.type==='after-rain'&&e.companion===friend.id).length,1);
  const loaded=F.migrate(JSON.parse(JSON.stringify(s)));
  assert.equal(F.Objects.friendRelationships(loaded,lead).closest.firstActivity,'after-rain');
  F.valid(loaded);
 }
});

test('an active stroll keeps going, and a held responder falls back to solo without a point',()=>{
 for(const scenario of ['stroll','held']){
  const s=F.advance(clearingRain(),13),lead=s.individuals[0],friend=nearbyFriend(s);
  if(scenario==='stroll')friend.stroll={x:.72,y:.54,since:s.worldTick,deadline:s.worldTick+12,linger:10};
  F.step(s);
  if(scenario==='stroll'){
   assert.ok(friend.motion.distance>0);
   assert.equal(friend.stroll.x,.72);
  }
  F.step(s,{held:scenario==='held'?friend.id:null});
  assert.equal(AfterRain.live(s).companion,null);
  assert.notEqual(friend.motion.kind,'splash');
  F.advance(s,3);
  assert.equal(F.Objects.affinity(s,lead,friend),0);
  assert.equal(s.events.filter(e=>e.type==='after-rain'&&!e.companion).length,1);
 }
});

function openGroundWalk(offset,start=-.03){
 const s=F.create(0,1),lead=s.individuals[0];
 F.World.openLake(s);
 s.worldTick=7200;
 assert.ok(F.Shelter.discoverSouth(s));
 s.worldTick=7210;s.started=true;s.environment.tutorialDone=true;s.recruitment.nextAttempt=1e9;
 Object.assign(s.weather,{kind:'cloud',remaining:120,wind:8,intensity:0,transition:0,rainEpoch:1,lastRainEnd:7195,lastRainEpoch:1});
 s.world.groundPuddles={'south-west':{rainPocket:.88,rainEpoch:1}};
 const {point}=AfterRain.groundPools(s)[0];
 Object.assign(lead,{x:point.x-.049,y:point.y,B:52,energy:82,mood:82,nutrition:62});
 F.advance(s,2);
 assert.ok(AfterRain.live(s));
 assert.ok(lead.x<point.x-.035,'the lead splashes from the near bank');
 const friend=nearbyFriend(s);
 const x=point.x+offset;
 Object.assign(friend,{x,y:point.y+start,stroll:{x,y:point.y+.12,since:s.worldTick,deadline:s.worldTick+12,linger:10}});
 return {s,lead,friend,point};
}

function lingerEnds(friend,tick){
 Object.assign(friend.stroll,{x:friend.x,y:friend.y,arrivedAt:tick-10,linger:10});
}
test('a finished stroll joins in up to two steps without prolonging the lead or duplicating affinity',()=>{
 for(const [age,offset,steps] of [[1,.150,2],[2,.100,1]]){
  let {s,point,friend}=openGroundWalk(offset,.006);
  const {started}=AfterRain.live(s);
  lingerEnds(friend,started+age);
  let walked=0,tapped=0;
  for(let i=1;i<=4;i++){
   s=F.copyForTick(F.step(s));
   const [lead,p]=s.individuals,play=AfterRain.live(s);
   if(i<age){
    assert.ok(p.stroll);
    assert.equal(play?.companion,null);
   }
   if(play?.replyMoving){
    assert.equal(play.companion,p);
    assert.equal(p.stroll,undefined);
    assert.ok(p.motion.distance>0);
    walked++;
   }
   if(play?.replyAt===s.worldTick){assert.equal(p.motion.kind,'splash');tapped++;}
   if(i<4){assert.equal(lead.motion.kind,'splash');assert.equal(F.Objects.affinity(s,lead,p),0);}
  }
  assert.equal(walked,steps);
  assert.equal(tapped,1);
  const [lead,p]=s.individuals,[event]=s.events.filter(e=>e.type==='after-rain');
  assert.equal(event.tick,started+4);
  assert.equal(event.companion,p.id);
  assert.deepEqual(event.viewPoint,point);
  assert.equal(F.Objects.affinity(s,lead,p),1);
  F.advance(s,3);
  assert.equal(s.events.filter(e=>e.type==='after-rain').length,1);
  F.valid(s);
 }
});

test('an arrived free visit finishes before the reply can book its bank',()=>{
 const s=waitForSplash(clearingRain()),lead=s.individuals[0],friend=nearbyFriend(s);
 const task={object:'moss',kind:'moss',reason:'free',free:true,arrived:true,x:.538,y:.49,
  since:s.worldTick-15,deadline:s.worldTick+10,remaining:1,serial:120};
 Object.assign(friend,{x:task.x,y:task.y,action:'rest',target:task.object,objectTask:task,objectArrived:true});
 F.step(s);
 assert.equal(friend.objectTask,task);
 assert.ok(task.complete);
 assert.equal(AfterRain.live(s).companion,null);
 F.step(s);
 assert.equal(friend.lastObject?.object,'moss');
 assert.equal(friend.objectTask,undefined);
 assert.equal(AfterRain.live(s).companion,friend);
 assert.ok(AfterRain.live(s).replyMoving);
 F.advance(s,2);
 assert.equal(F.Objects.affinity(s,lead,friend),1);
});

test('unfinished linger, being out of reach, held or newly thirsty leave the lead solo',()=>{
 for(const kind of ['linger','remote','held','thirst']){
  const {s,lead,friend}=openGroundWalk(kind==='remote'?.31:.150,.006);
  const {started}=AfterRain.live(s);
  lingerEnds(friend,started+(kind==='linger'?4:1));
  const old=friend.stroll;
  F.step(s);
  if(kind==='linger')assert.equal(friend.stroll,old);
  if(kind==='linger'||kind==='remote')assert.equal(AfterRain.live(s)?.companion,null);
  else assert.ok(AfterRain.live(s)?.replyMoving);
  if(kind==='thirst')friend.B=33;
  F.step(s,{held:kind==='held'?friend.id:null});
  assert.equal(AfterRain.live(s)?.companion,null);
  if(kind==='thirst')assert.ok(friend.objectTask?.reason==='water'||friend.motion.rainSip);
  F.advance(s,2);
  assert.equal(F.Objects.affinity(s,lead,friend),0,kind);
  assert.ok(s.events.some(e=>e.type==='after-rain'&&!e.companion));
 }
});

test('crossing an open puddle in a normal stride keeps the exact same walk and earns one reply',()=>{
 const {s,lead,friend,point}=openGroundWalk(.030),control=F.copyForTick(s);
 const motionFields=p=>[p.x,p.y,p.action,p.actionSeconds,p.stroll,p.walkPlan,p.motion,p.nextObjectChoice,p.energy];
 const started=s.worldTick;
 const observe=AfterRain.observePassers;
 for(let age=1;age<=4;age++){
  F.step(s);
  try{
   AfterRain.observePassers=()=>{};
   F.step(control);
  }finally{AfterRain.observePassers=observe;}
  assert.deepEqual(motionFields(friend),motionFields(control.individuals[1]));
  if(age===1){
   const pass=AfterRain.passRipple(s),scene=AfterRain.live(s);
   assert.ok(AfterRain.glance(s,friend));
   assert.ok(pass&&scene.passing&&scene.companion===friend);
   assert.match(Today.collect(s).now.text,/물웅덩이에서 물장구/);
   const [from,to]=friend.motion.path,{distance,duration}=friend.motion;
   assert.ok(from.y<point.y-.02&&to.y>point.y+.01,'both step endpoints are outside the puddle');
   assert.ok(pass.fraction>0&&pass.fraction<1);
   assert.ok(Math.abs(F.Space.distance(from,pass.point)/distance*(duration||1)-pass.fraction)<1e-9);
   assert.equal(pass.point.x,friend.x);
   assert.equal(F.Objects.affinity(s,lead,friend),0);
  }else if(age===2)assert.equal(AfterRain.glance(s,friend)?.tick,started+1);
  else assert.equal(AfterRain.glance(s,friend),null);
  if(age===2)assert.match(Today.collect(s).now.text,/지나가며 물웅덩이에 작은 물결/);
 }
 assert.equal(AfterRain.live(s),null);
 assert.equal(F.Objects.affinity(s,lead,friend),1);
 assert.equal(F.Objects.affinity(control,control.individuals[0],control.individuals[1]),0);
 const entries=s.events.filter(e=>e.type==='after-rain');
 assert.equal(entries.length,1);
 assert.equal(entries[0].tick,started+4);
 assert.equal(entries[0].companion,friend.id);
 assert.match(entries[0].text,/지나가며 작은 물결/);
 F.valid(s);
});

test('a near miss only glances, and picking up a passer on the contact tick cancels the reply',()=>{
 for(const scenario of ['near-miss','picked-up']){
  const {s,lead,friend}=openGroundWalk(scenario==='near-miss'?.052:.030);
  F.step(s);
  assert.ok(AfterRain.glance(s,friend));
  if(scenario==='picked-up'){
   assert.ok(AfterRain.passRipple(s));
   AfterRain.cancel(s,friend.id);
   assert.equal(AfterRain.glance(s,friend),null);
  }
  assert.equal(AfterRain.passRipple(s),null);
  assert.equal(AfterRain.live(s).companion,null);
  F.advance(s,3);
  assert.equal(F.Objects.affinity(s,lead,friend),0);
  assert.equal(s.events.filter(e=>e.type==='after-rain'&&!e.companion).length,1);
 }
});

test('an ordinary foot crossing makes a water ripple even with no active play and keeps the exact route',()=>{
 const {s,friend,point}=openGroundWalk(.030);
 AfterRain.cancel(s);
 s.weather.afterRainPlayedAt=s.weather.afterRainSharedAt=s.weather.lastRainEnd;
 const control=F.copyForTick(s);
 F.step(s);F.step(control,{visible:false});
 assert.deepEqual(s,control);
 assert.equal(AfterRain.outing(s),null);
 const [ripple]=AfterRain.walkRipples(s);
 assert.equal(ripple.walker,friend.id);
 assert.deepEqual(ripple.pool.point,point);
 assert.ok(ripple.fraction>0&&ripple.fraction<1);
 assert.ok(friend.motion.distance>0);
 assert.equal(AfterRain.walkRipples(control).length,0);
 const pickedUp=F.copyForTick(s);
 AfterRain.cancel(pickedUp,friend.id);
 assert.equal(AfterRain.walkRipples(pickedUp).length,0);
 F.advance(s,2);
 assert.equal(AfterRain.walkRipples(s).length,0);
 assert.ok(!s.events.some(e=>e.type==='after-rain'));
});

test('the last active tick may produce a ripple that finishes after the four-second event',()=>{
 const {s,lead,friend}=openGroundWalk(.030,-.13);
 F.advance(s,2);
 assert.equal(AfterRain.passRipple(s),null);
 F.step(s);
 const pass=AfterRain.passRipple(s);
 assert.ok(pass&&pass.fraction>0);
 F.step(s);
 assert.equal(AfterRain.live(s),null);
 assert.equal(AfterRain.passRipple(s)?.tick,pass.tick);
 assert.equal(F.Objects.affinity(s,lead,friend),1);
 F.step(s);
 assert.equal(AfterRain.passRipple(s),null);
});

function puddleCuriosity(){
 const s=F.create(0,1),friend=s.individuals[0],soil=s.patches.find(p=>p.id==='crevice');
 s.started=true;s.worldTick=410;s.environment.tutorialDone=true;s.recruitment.nextAttempt=1e9;
 Object.assign(s.weather,{kind:'cloud',remaining:160,wind:10,intensity:0,transition:0,rainEpoch:1,lastRainEnd:302,lastRainEpoch:1});
 Object.assign(soil,{rainPocket:.43,rainEpoch:1});
 const pool=AfterRain.rainPool(s,soil),x=pool.point.x+.19,y=pool.point.y+.03;
 Object.assign(friend,{x,y,B:54,nutrition:65,energy:82,mood:84,nextObjectChoice:560});
 return {s,friend,soil,pool};
}

test('an idle friend notices shallow visible water without moving or gaining a reward',()=>{
 const {s,friend,soil}=puddleCuriosity();
 soil.rainPocket=.20;
 const control=F.copyForTick(s);
 for(let i=0;i<9;i++){
  F.step(s);
  F.step(control,{visible:false});
  assert.deepEqual(s,control);
  const look=AfterRain.glance(s,friend);
  if(i<3){
   assert.equal(look?.side,-1);
   assert.equal(look?.seconds,3);
   assert.equal(look?.tick,411);
   assert.equal(friend.motion.kind,'idle');
   assert.equal(friend.motion.distance,0);
  }else assert.equal(look,null);
 }
 assert.equal(AfterRain.live(s),null);
 assert.ok(!s.events.some(e=>e.type==='after-rain'));
});

test('a friend on an ordinary route notices water without changing a step and reacts once per rain',()=>{
 const {s,friend,pool}=puddleCuriosity();
 friend.stroll={x:friend.x+.24,y:friend.y,since:s.worldTick,deadline:s.worldTick+18,linger:10};
 const control=F.copyForTick(s);
 F.step(s);F.step(control,{visible:false});
 assert.deepEqual(s,control);
 assert.equal(AfterRain.glance(s,friend)?.tick,411);
 assert.equal(friend.motion.kind,'walk');
 assert.ok(friend.motion.distance>0);
 F.advance(s,3);
 assert.equal(AfterRain.glance(s,friend),null);
 Object.assign(friend,{x:pool.point.x+.19,y:pool.point.y+.03,stroll:null});
 F.step(s);
 assert.equal(AfterRain.glance(s,friend),null);
});

test('damp ground, dried, remote, hidden and occupied puddle encounters produce no ambient reaction',()=>{
 for(const scenario of ['damp','dried','remote','hidden','held','needs','rain','strong-wind']){
  const {s,friend,soil}=puddleCuriosity();
  if(scenario==='damp'){soil.film=.9;delete soil.rainPocket;}
  if(scenario==='dried')soil.rainPocket=.10;
  if(scenario==='remote')friend.x+=.23;
  if(scenario==='needs')friend.B=18;
  if(scenario==='rain')s.weather.kind='rain';
  if(scenario==='strong-wind')s.weather.wind=65;
  F.step(s,{visible:scenario!=='hidden',held:scenario==='held'?friend.id:null});
  assert.equal(AfterRain.glance(s,friend),null,scenario);
 }
});

test('thin water near either stone is noticed on the first tick after an immediate weather clear',()=>{
 const Admin=require(web+'/admin');
 for(const id of ['rock','crevice']){
  const {s,friend,soil}=puddleCuriosity();
  delete soil.rainPocket;
  const stone=s.patches.find(z=>z.id===id);
  Object.assign(stone,{rainPocket:.22,rainEpoch:1});
  const {point}=AfterRain.rainPool(s,stone);
  Object.assign(friend,{x:point.x+.10,y:point.y+.025});
  Object.assign(s.weather,{kind:'rain',intensity:60});
  Admin.run(F,s,'weather','sun');
  assert.equal(AfterRain.glance(s,friend),null);
  F.step(s);
  assert.equal(s.worldTick-s.weather.lastRainEnd,1);
  assert.equal(AfterRain.glance(s,friend)?.tick,s.worldTick,id);
  assert.equal(AfterRain.live(s),null);
  while(AfterRain.rainPool(s,stone))F.step(s);
  assert.ok(s.worldTick-s.weather.lastRainEnd<10);
  assert.equal(AfterRain.glance(s,friend),null);
 }
});

test('a friend can notice a second visible pool, including older water left near a stone',()=>{
 const {s,friend,soil}=puddleCuriosity();
 s.weather.lastRainEnd=s.worldTick-175;
 soil.rainEpoch=0;
 const rock=s.patches.find(z=>z.id==='rock');
 Object.assign(rock,{rainPocket:.60,rainEpoch:1});
 const previous={x:friend.x,y:friend.y};
 F.step(s);
 assert.equal(AfterRain.glance(s,friend)?.tick,s.worldTick);
 F.advance(s,4);
 assert.equal(AfterRain.glance(s,friend),null);
 const {point}=AfterRain.rainPool(s,rock);
 Object.assign(friend,{x:point.x,y:point.y+.07});
 F.step(s);
 assert.equal(AfterRain.glance(s,friend)?.tick,s.worldTick);
 assert.equal(AfterRain.glance(s,friend)?.side,0);
 Object.assign(friend,previous);
 F.advance(s,5);
 assert.equal(AfterRain.glance(s,friend),null);
});

function realRockEncounter(reason){
 const s=F.create(0,16),friend=s.individuals[0],rock=F.Objects.patch(s,'rock');
 s.started=true;s.worldTick=8650;s.environment.tutorialDone=true;s.recruitment.nextAttempt=1e9;
 Object.assign(s.weather,{kind:'rain',remaining:25,wind:12,intensity:62,transition:0,rainEpoch:1});
 F.advance(s,33,{visible:false});
 assert.equal(F.Environment.calendar(s).id,'autumn');
 assert.equal(s.weather.kind,'cloud');
 assert.ok(s.weather.transition>0&&F.Environment.precipitation(s,'rain')>.12);
 assert.ok(AfterRain.rainPool(s,rock));
 F.Objects.release(s,friend,'interrupt');
 delete friend.stroll;
 delete friend.sleepHere;
 delete friend.wetRecovery;
 Object.assign(friend,{x:F.Space.rockTop(s).x,y:F.Space.rockTop(s).y,
  B:reason==='dry'?68:54,nutrition:65,energy:38,action:'rest',target:'rock',
  nextObjectChoice:s.worldTick+30,shelter:{phase:'outside'}});
 const task=F.Objects.option(s,friend,'rock','rest',reason);
 assert.ok(!task.fail,task.fail);
 friend.objectTask={...task,serial:s.objects.nextSession++,arrived:true,since:s.worldTick,
  deadline:s.worldTick+10,grade:2,remaining:15,stalled:0};
 Object.assign(friend,{x:task.x,y:task.y,objectArrived:true});
 return {s,friend,rock};
}

test('friends drying or recovering energy on the sun rock notice real runoff during a natural autumn clearing',()=>{
 for(const reason of ['dry','energy']){
  const {s,friend,rock}=realRockEncounter(reason),control=F.copyForTick(s);
  F.step(s);F.step(control,{puddleOnScreen:()=>false});
  assert.deepEqual(s,control);
  assert.ok(F.Environment.precipitation(s,'rain')>0,'weather is still finishing its normal transition');
  assert.equal(friend.objectTask?.reason,reason);
  assert.equal(friend.motion.kind,'rest');
  assert.equal(friend.motion.distance,0);
  assert.ok(AfterRain.rainPool(s,rock));
  assert.equal(AfterRain.glance(s,friend)?.tick,s.worldTick);
  assert.equal(AfterRain.glance(s,friend)?.side,1);
  assert.equal(AfterRain.live(s),null);
 }
});

test('a rock-side glance waits until both the friend and the actual water can be seen',()=>{
 const {s,friend,rock}=realRockEncounter('energy'),pool=AfterRain.rainPool(s,rock);
 F.advance(s,4,{puddleOnScreen:()=>false});
 assert.equal(AfterRain.glance(s,friend),null);
 const onScreen=(p,point)=>p.id===friend.id&&point.x===pool.point.x&&point.y===pool.point.y;
 F.step(s,{puddleOnScreen:onScreen});
 const noticed=s.worldTick;
 assert.equal(AfterRain.glance(s,friend)?.tick,noticed);
 F.advance(s,3,{puddleOnScreen:onScreen});
 assert.equal(AfterRain.glance(s,friend),null);
 F.advance(s,5,{puddleOnScreen:onScreen});
 assert.equal(AfterRain.glance(s,friend),null);
 assert.ok(AfterRain.rainPool(s,rock));
});

function nearbyPairAtRock(){
 const {s,friend:lead,rock}=realRockEncounter('energy');
 const pool=AfterRain.rainPool(s,rock),other=nearbyFriend(s);
 F.Objects.release(s,lead,'interrupt');
 for(const [p,dx] of [[lead,-.112],[other,.126]]){
  Object.assign(p,{x:pool.point.x+dx,y:pool.point.y+.017,B:56,nutrition:67,energy:83,mood:82,
   nextObjectChoice:s.worldTick+25,action:'wander',target:null,drinkCycle:false,shelter:{phase:'outside',since:s.worldTick}});
  delete p.objectNeeds;
 }
 return {s,lead,other,rock,pool};
}

test('two ordinary friends by a real rock pool take turns once as autumn rain clears',()=>{
 let {s,pool}=nearbyPairAtRock();
 F.step(s);
 const accepted=AfterRain.outing(s);
 assert.ok(accepted?.paired);
 assert.deepEqual(accepted.point,pool.point);
 assert.match(Today.collect(s).now.text,/웅덩이 가장자리로 다가가고 있어요/);
 assert.ok(F.Environment.precipitation(s,'rain')>0);
 let first=null,second=null;
 let moves=new Map();
 for(let i=0;i<8;i++){
  s=F.copyForTick(F.step(s));
  const out=AfterRain.live(s);
  if(out&&first===null)first=out.started;
  if(out?.replyAt!=null&&second===null)second=out.replyAt;
  for(const p of s.individuals){
   if(p.motion.rainPair&&p.motion.distance>0)moves.set(p.id,1+(moves.get(p.id)??0));
  }
 }
 assert.ok(first!==null&&second!==null);
 assert.equal(second,first+1);
 assert.ok([...moves.values()].every(count=>count<=3));
 const [event]=s.events.filter(e=>e.type==='after-rain');
 assert.equal(event.tick,first+3);
 assert.equal(event.companion,accepted.companion.id);
 assert.match(event.text,/함께 물장구/);
 assert.equal(F.Objects.affinity(s,...s.individuals),1);
 F.advance(s,8);
 assert.equal(s.events.filter(e=>e.type==='after-rain').length,1);
 assert.equal(F.Objects.affinity(s,...s.individuals),1);
 F.valid(s);
});

test('the short shared taps preserve an ordinary walk and yield immediately to care or removed water',()=>{
 for(const change of ['resume','thirst','held','dry']){
  const {s,lead,other,rock,pool}=nearbyPairAtRock();
  const goal={x:pool.point.x+.35,y:pool.point.y+.10};
  const walk=other.stroll={...goal,since:s.worldTick,deadline:s.worldTick+40,linger:5};
  F.step(s);
  assert.ok(AfterRain.outing(s)?.paired,change);
  assert.equal(other.stroll,walk,change);
  if(change==='thirst')other.B=18;
  if(change==='dry')delete rock.rainPocket;
  F.step(s,{held:change==='held'?other.id:null});
  if(change==='thirst'){
   assert.notEqual(other.stroll,walk);
   assert.ok(other.objectTask?.reason==='water'||other.motion.rainSip||other.stroll?.lake==='drink');
  }
  if(change!=='resume'){
   assert.equal(AfterRain.outing(s),null,change);
   F.advance(s,8,{held:change==='held'?other.id:null});
   assert.equal(F.Objects.affinity(s,lead,other),0,change);
   continue;
  }
  let tap=null,returned=false;
  for(let i=0;i<11;i++){
   F.step(s);
   const out=AfterRain.live(s);
   if(out?.replyAt!=null)tap=out.replyAt;
   if(tap!=null&&s.worldTick>tap&&other.stroll===walk&&!other.motion.rainPair&&other.motion.distance>0)returned=true;
  }
  assert.ok(tap!=null&&returned);
  assert.equal(F.Objects.affinity(s,lead,other),1);
 }
});

test('visible water can host one shared tap after a solo even past its old window, including across saves',()=>{
 for(const legacyShared of [false,true]){
  const {s,lead,other}=nearbyPairAtRock(),rain=s.worldTick-112;
  Object.assign(s.weather,{lastRainEnd:rain,afterRainPlayedAt:rain});
  F.event(s,'after-rain','비가 갠 뒤 물장구를 쳤어요.',{individual:lead.id,rainEnd:rain,
   ...(legacyShared?{companion:other.id}:{})});
  for(let i=0;i<5&&AfterRain.live(s)==null;i++)F.step(s);
  if(legacyShared){
   assert.equal(AfterRain.outing(s),null);
   assert.equal(s.weather.afterRainSharedAt,undefined);
   continue;
  }
  assert.ok(AfterRain.live(s)?.paired);
  assert.equal(s.weather.afterRainSharedAt,rain);
  assert.match(Today.collect(s).now.id,/:pair$/);
  const loaded=F.migrate(JSON.parse(JSON.stringify(s)));
  F.advance(loaded,12);
  assert.equal(AfterRain.outing(loaded),null);
  assert.equal(loaded.weather.afterRainSharedAt,rain);
  assert.equal(loaded.events.filter(e=>e.type==='after-rain').length,1);
  F.advance(s,3);
  const rows=Today.collect(s).history;
  const together=rows.find(row=>row.text.includes('함께 물장구'));
  assert.match(together.liveId,/:pair$/);
  assert.equal(s.events.filter(e=>e.type==='after-rain'&&e.companion).length,1);
 }
});

test('an already nearby friend takes a short solo turn even after the old play window',()=>{
 const {s,friend}=puddleCuriosity();
 F.step(s);
 assert.ok(AfterRain.outing(s)?.local);
 let walking=0;
 for(let i=0;i<10;i++){
  F.step(s);
  if(friend.motion.rainPair&&friend.motion.distance>0)walking++;
 }
 assert.ok(walking>0&&walking<=4);
 const [event]=s.events.filter(e=>e.type==='after-rain');
 assert.equal(event.individual,friend.id);
 assert.equal(event.companion,undefined);
 F.valid(s);
});

test('the time spent at a puddle does not expire an already started walk',()=>{
 const {s,friend,pool,soil}=puddleCuriosity();
 const tick=s.worldTick,deadline=tick+8;
 soil.rainPocket=.60;
 Object.assign(friend,{x:pool.point.x+.28,y:pool.point.y+.018,energy:83,
  motion:{kind:'walk',tick,distance:.03}});
 const goal={x:.90,y:.68};
 const walk=friend.stroll={...goal,since:tick-3,deadline,linger:8};
 AfterRain.offerLocal(s,[friend],null,new Set());
 assert.ok(AfterRain.outing(s)?.local);
 while(s.worldTick<=deadline)F.step(s);
 assert.equal(friend.stroll,walk);
 assert.ok(walk.deadline>deadline);
 assert.ok(friend.motion.distance>0&&!friend.motion.rainPair);
});

test('a nearby friend outside the old joint range can reach a legal bank within four ticks',()=>{
 const {s,other,pool}=nearbyPairAtRock();
 Object.assign(other,{x:pool.point.x+.267,y:pool.point.y+.023});
 F.step(s);
 const plan=AfterRain.outing(s);
 assert.ok(plan?.paired);
 let walking=0;
 for(let i=0;i<9;i++){
  F.step(s);
  if(other.motion.rainPair&&other.motion.distance>0)walking++;
 }
 assert.ok(walking>0&&walking<=4);
 assert.equal(s.events.filter(e=>e.type==='after-rain'&&e.companion).length,1);
});

test('a newly chosen puddle visit can take three plain steps, then keeps the four-second play',()=>{
 const {s,friend,pool,soil}=puddleCuriosity();
 s.weather.lastRainEnd=396;
 soil.rainPocket=.60;
 Object.assign(friend,{x:pool.point.x+.14,y:pool.point.y+.05,nextObjectChoice:s.worldTick});
 for(let i=0;i<3;i++){
  F.step(s);
  assert.equal(AfterRain.outing(s)?.started,null);
  assert.equal(friend.motion.kind,'walk');
  assert.ok(friend.motion.distance>0);
 }
 F.step(s);
 const start=AfterRain.live(s)?.started;
 assert.equal(start,s.worldTick);
 F.advance(s,4);
 const played=s.events.filter(e=>e.type==='after-rain');
 assert.equal(played.length,1);
 assert.equal(played[0].tick-start,4);
});

test('a completed dry-ground leisure visit can yield to a playable puddle after 70 seconds',()=>{
 const {s,friend,soil}=puddleCuriosity();
 s.weather.lastRainEnd=330;
 soil.rainPocket=.61;
 const moss=s.patches.find(p=>p.id==='moss'),task={object:moss.id,kind:'moss',reason:'free',free:true,arrived:true,
  x:moss.x-.02,y:moss.y,since:s.worldTick-13,deadline:s.worldTick+12,remaining:1,serial:100};
 Object.assign(friend,{x:task.x,y:task.y,action:'rest',target:moss.id,objectTask:task,objectArrived:true,nextObjectChoice:460});
 F.step(s);
 assert.equal(friend.objectTask,task);
 assert.equal(AfterRain.outing(s),null);
 F.step(s);
 assert.equal(friend.objectTask,undefined);
 assert.equal(friend.lastObject.object,moss.id);
 assert.equal(AfterRain.outing(s)?.started,null);
 assert.equal(friend.motion.kind,'walk');
 F.advance(s,8);
 assert.equal(s.events.filter(e=>e.type==='after-rain').length,1);
});

test('a stroll hands off only after its full linger and only when ordinary care allows it',()=>{
 for(const thirsty of [false,true]){
  const {s,friend,soil}=puddleCuriosity();
  s.weather.lastRainEnd=330;
  soil.rainPocket=.61;
  const walk={x:friend.x,y:friend.y,since:390,deadline:425,arrivedAt:400,linger:12};
  Object.assign(friend,{stroll:walk,nextObjectChoice:s.worldTick});
  F.step(s);
  assert.equal(friend.stroll,walk,'the completed route retains its scheduled linger');
  assert.equal(AfterRain.outing(s),null);
  if(thirsty)friend.B=18;
  F.advance(s,10);
  assert.equal(s.events.filter(e=>e.type==='after-rain').length,thirsty?0:1);
  if(thirsty)assert.ok(friend.motion.rainSip||friend.objectTask?.reason==='water'||friend.B>18);
 }
});

test('a small visible pool can host an outing for an already-outside friend choosing free time',()=>{
 const s=F.create(0,1),p=s.individuals[0],soil=s.patches.find(z=>z.id==='crevice');
 s.started=true;s.worldTick=410;s.environment.tutorialDone=true;s.recruitment.nextAttempt=1e9;
 Object.assign(s.weather,{kind:'cloud',remaining:120,wind:30,intensity:0,transition:0,rainEpoch:1,lastRainEnd:396,lastRainEpoch:1});
 Object.assign(p,{x:.50,y:.535,B:53,energy:82,mood:86,nutrition:65});
 Object.assign(soil,{rainPocket:.42,rainEpoch:1});
 assert.ok(!p.shelter.facilityId&&soil.rainPocket<.6);
 const water=F.totalWater(s);
 let walking=0,tapping=0;
 for(let i=0;i<8;i++){
  F.step(s);
  const play=AfterRain.outing(s);
  if(play?.started===null&&p.motion.distance>0)walking++;
  if(play?.started!=null&&p.motion.kind==='splash')tapping++;
 }
 assert.equal(walking,2);
 assert.equal(tapping,4);
 assert.equal(s.events.filter(e=>e.type==='after-rain').length,1);
 const l=s.ledger;
 assert.ok(Math.abs(F.totalWater(s)-(water+l.rain+l.snow+l.condensation+l.spring-l.evaporation-l.outflow-l.physiology))<1e-6);
 F.valid(s);
});

test('a newly available companion can reply without restarting or extending the lead splash',()=>{
 for(const alreadyAtBank of [false,true]){
  const s=waitForSplash(clearingRain()),lead=s.individuals[0],first=AfterRain.live(s).started;
  const companion=nearbyFriend(s);
  if(alreadyAtBank)Object.assign(companion,{x:.4745,y:.514});
  F.step(s);
  assert.equal(AfterRain.live(s).leadBank,0);
  F.step(s);
  assert.equal(AfterRain.live(s).replyMoving,!alreadyAtBank);
  assert.equal(AfterRain.live(s).replyAt,null,'the lead finishes its already playing tap first');
  F.step(s);
  const play=AfterRain.live(s);
  assert.equal(play.replyAt,s.worldTick);
  assert.equal(play.started,first);
  assert.equal(play.companion,companion);
  F.step(s);
  assert.equal(AfterRain.live(s),null);
  assert.equal(F.Objects.affinity(s,lead,companion),1);
  assert.equal(s.events.find(e=>e.type==='after-rain').tick-first,4);
 }
});

test('no event is scheduled without standing water; renewed rain, picking up and needs stop play',()=>{
 const dry=clearingRain();
 for(const z of dry.patches){z.W=0;delete z.rainPocket;}
 dry.environment.precipFrom.rain=0;
 F.advance(dry,60);
 assert.equal(dry.weather.afterRainPlayedAt,undefined);
 assert.ok(!dry.events.some(e=>e.type==='after-rain'));
 for(const reason of ['rain','held','thirst','layout','dried']){
  const s=waitForSplash(clearingRain()),p=s.individuals[0];
  if(reason==='rain')Object.assign(s.weather,{kind:'rain',intensity:65});
  if(reason==='thirst')p.B=18;
  if(reason==='layout')s.layoutRevision++;
  if(reason==='dried'){const z=s.patches.find(z=>z.id==='crevice');z.W=0;delete z.rainPocket;}
  F.step(s,{held:reason==='held'?p.id:null});
  assert.equal(AfterRain.live(s),null,reason);
  assert.ok(!s.events.some(e=>e.type==='after-rain'),reason);
 }
});

test('standing rainwater survives saving and storage, and dries only while exposed',()=>{
 const s=F.migrate(JSON.parse(JSON.stringify(clearingRain()))),soil=s.patches.find(z=>z.id==='crevice');
 assert.ok(soil.rainPocket>.6);
 const water=F.totalWater(s),amount=soil.rainPocket;
 F.storeObject(s,'crevice');
 assert.ok(Math.abs(F.totalWater(s)-water)<1e-9);
 F.advance(s,90);
 assert.equal(s.objects.stored.find(z=>z.id==='crevice').rainPocket,amount);
 F.unstoreObject(s,'crevice');F.advance(s,100);
 assert.ok((s.patches.find(z=>z.id==='crevice').rainPocket??0)<amount);
 F.valid(s);
});

function settledRain(intensity,regions=0){
 const s=F.create(0,17);
 if(regions)F.World.openLake(s);
 if(regions===2){s.worldTick=7200;assert.ok(F.Shelter.discoverSouth(s));}
 s.worldTick+=250;s.started=true;s.environment.tutorialDone=true;s.recruitment.nextAttempt=1e9;
 Object.assign(s.weather,{kind:'rain',remaining:200,wind:12,intensity,transition:0,rainEpoch:1});
 F.advance(s,105);
 Object.assign(s.weather,{kind:'cloud',remaining:160,wind:8,intensity:0,transition:10,lastRainEnd:s.worldTick,lastRainEpoch:1});
 Object.assign(s.environment,{precipFrom:{rain:intensity/100},windFrom:12,windTarget:8});
 return F.advance(s,11);
}

test('light, steady and heavy rain leave one, two and up to four distinct low spots',()=>{
 for(const [intensity,expected] of [[35,['crevice']],[60,['crevice','rock']],[70,['crevice','rock','shade']],[85,['crevice','litter','rock','shade']]]){
  const s=settledRain(intensity);
  const wet=s.patches.filter(z=>AfterRain.rainPool(s,z,.16));
  assert.deepEqual(wet.map(z=>z.id).sort(),expected);
  for(const z of wet){
   const {point}=AfterRain.rainPool(s,z,.16);
   assert.ok(F.Space.walkable(s,point)&&!F.Shelter.cover(s,point)&&!F.World.inWater(s,point));
  }
  if(intensity===85){F.advance(s,42);assert.ok(AfterRain.rainPool(s,s.patches.find(z=>z.id==='crevice'),.16));
   assert.equal(AfterRain.rainPool(s,s.patches.find(z=>z.id==='litter'),.16),null);}
 }
});

test('only open regions collect rainwater, with four forest, two shore and three southern puddles at most',()=>{
 assert.deepEqual(AfterRain.groundPools(settledRain(85)),[]);
 assert.deepEqual(AfterRain.groundPools(settledRain(85,1)).map(p=>p.region),['lakeshore','lakeshore']);
 const moderate=AfterRain.groundPools(settledRain(60,2));
 assert.equal(moderate.filter(p=>p.region==='lakeshore').length,1);
 assert.equal(moderate.filter(p=>p.region==='south').length,2);
 const s=settledRain(85,2),ground=AfterRain.groundPools(s);
 assert.equal(ground.length,5);
 for(const p of ground){
  assert.equal(F.World.regionAt(s,p.point),p.region);
  assert.ok(!F.World.inWater(s,p.point)&&F.Space.walkable(s,p.point)&&!F.Shelter.cover(s,p.point));
 }
 const earth=s.patches.flatMap(z=>{const p=AfterRain.rainPool(s,z);return p?[p]:[];}).concat(ground);
 assert.equal(earth.length,9);
 for(const [i,p] of earth.entries())for(const q of earth.slice(i+1))assert.ok(F.Space.distance(p.point,q.point)>=.20);
 assert.deepEqual(AfterRain.groundPools(F.migrate(F.clone(s))),ground);
 F.advance(s,30);
 assert.ok(AfterRain.groundPools(s).length<5,'shallow catchments disappear before the deepest');
 assert.ok(AfterRain.groundPools(s).some(p=>p.id==='south-west'));
});

test('small south pools are still visible and playable during a typical clear-weather outing',()=>{
 const s=settledRain(60,2);
 F.advance(s,30);
 const pool=AfterRain.groundPools(s,.25).find(p=>p.id==='south-middle');
 assert.ok(pool&&pool.amount>=.25&&pool.amount<.6);
 F.advance(s,32);
 assert.ok(!AfterRain.groundPools(s,.25).some(p=>p.id==='south-middle'));
 F.valid(s);
});

test('a friend can drink from off-garden rain, and covering a basin drains its water with a balanced ledger',()=>{
 const s=settledRain(85,2),pool=AfterRain.groundPools(s).find(p=>p.id==='south-west'),p=s.individuals[0];
 F.relocate(s,p.id,{x:pool.point.x-.055,y:pool.point.y+.025});
 Object.assign(p,{B:30,nutrition:65,energy:82});
 const initial=F.totalWater(s),before={...s.ledger};
 let amount=0;
 for(let i=0;i<6;i++){F.step(s);if(p.motion.rainSip==='drink')amount+=p.motion.water;}
 assert.ok(amount>.5&&amount<=pool.amount);
 const west=AfterRain.groundPools(s).find(q=>q.id==='shore-west');
 const covering={x:west.point.x,y:west.point.y+.028};
 F.layout(s,{rock:covering});
 assert.ok(!AfterRain.groundPools(s).some(q=>q.id===west.id));
 F.advance(s,2);
 assert.equal(s.world.groundPuddles?.[west.id],undefined);
 const l=s.ledger;
 assert.ok(Math.abs(F.totalWater(s)-(initial+(l.rain-before.rain)+(l.spring-before.spring)+(l.lake??0)-(before.lake??0)+(l.snow-before.snow)+(l.condensation-before.condensation)-(l.evaporation-before.evaporation)-(l.outflow-before.outflow)-(l.physiology-before.physiology)))<1e-6);
 F.valid(s);
});

test('a thirsty friend briefly sips nearby rainwater, conserving it, then continues seeking water',()=>{
 let s=settledRain(60),p=s.individuals[0];
 F.relocate(s,p.id,{x:.46,y:.53});Object.assign(p,{B:30,energy:82,nutrition:65});
 const initial=F.totalWater(s),before={...s.ledger};
 let sipped=0,walked=false;
 for(let i=0;i<10;i++){
  s=F.copyForTick(F.step(s));p=s.individuals[0];
  if(p.motion.rainSip==='walk')walked=true;
  if(p.motion.rainSip==='drink'){
   sipped+=p.motion.water;
   assert.equal(p.motion.kind,'drink');
   assert.match(F.Objects.reason(s,p),/빗물을 조금 마시고/);
  }
 }
 assert.ok(walked);
 assert.equal(sipped,1);
 assert.ok(p.B<35&&p.objectTask?.reason==='water');
 assert.ok(p.rainSipAfter>s.worldTick);
 const l=s.ledger;
 assert.ok(Math.abs(F.totalWater(s)-(initial+(l.rain-before.rain)+(l.spring-before.spring)-(l.evaporation-before.evaporation)-(l.outflow-before.outflow)-(l.physiology-before.physiology)))<1e-6);
 F.valid(s);
});

test('rainwater does not divert a distant or already guided friend',()=>{
 const s=settledRain(85),p=s.individuals[0];
 Object.assign(p,{x:.18,y:.6,B:28,energy:85,nutrition:65,shelter:{phase:'outside'}});
 delete p.objectTask;delete p.stroll;delete p.shelterRequest;
 assert.equal(AfterRain.sip(s,p),null);
 Object.assign(p,{x:.46,y:.53,guideTo:{kind:'spring',until:s.worldTick+30}});
 assert.equal(AfterRain.sip(s,p),null);
});

test('opening a save mid-activity does not duplicate that rainfall’s splash',()=>{
 const s=waitForSplash(clearingRain());
 const saved=F.migrate(JSON.parse(JSON.stringify(s)));
 assert.equal(AfterRain.live(saved),null);
 assert.equal(saved.weather.afterRainPlayedAt,s.weather.lastRainEnd);
 AfterRain.observeExit(saved,saved.individuals[0],saved.shelters.facilities[0].id);
 F.advance(saved,40);
 assert.ok(!saved.events.some(e=>e.type==='after-rain'));
});
