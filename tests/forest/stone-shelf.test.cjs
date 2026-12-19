const {test}=require('node:test');
const assert=require('node:assert/strict');
const F=require('../../app/src/main/assets/web/engine');
const Cards=require('../../app/src/main/assets/web/object-cards');
const Today=require('../../app/src/main/assets/web/today');
const O=F.Objects;

function garden(){
 const s=F.create(0,18);
 s.started=true;s.environment.tutorialDone=true;s.recruitment.nextAttempt=1e9;
 F.World.openLake(s);s.worldTick=7199;F.step(s);F.Shelter.discoverSouth(s);
 s.worldTick=7380;
 Object.assign(s.weather,{kind:'sun',wind:10,intensity:0,remaining:240,transition:0});
 const shelf=F.World.stoneShelf(s),original=s.individuals[0];
 s.individuals=['neolbi','superbum','ridley'].map((species,i)=>({
  ...F.clone(original),id:'guest-'+i,name:species,species,x:shelf.x-.23+i*.24,y:shelf.y+.16,
  xp:150,visualStage:3,B:58,nutrition:65,energy:58,stroll:null,objectTask:null,nextObjectChoice:0,
  action:'wander',target:null,shelter:{phase:'outside',since:0}
 }));
 return s;
}
test('normal free walks reserve two distinct seats and both adult friends sit facing the lake',()=>{
 const s=garden(),[first,second,third]=s.individuals;
 // 고정한 난수로 분기를 고른다. 성격이 산책 확률을 움직이므로 여기서는 중립으로 둔다.
 for(const p of s.individuals)p.personality={version:1,a:0,c:0,e:0};
 const freeWalk=()=>{const rolls=[.58,.99,.99,.01];return ()=>rolls.shift()??.5;};
 O.choose(s,first,freeWalk());
 O.choose(s,second,freeWalk());
 assert.deepEqual([first.stroll?.shelf,second.stroll?.shelf],[1,2]);
 assert.equal(O.shelfTarget(s,third,()=>0),null);
 assert.equal(Cards.model(s,'stone-shelf').metrics[1].value,'2명');
 for(let i=0;i<22&&![first,second].every(p=>O.shelfPose(s,p));i++){
  s.worldTick++;
  for(const p of [first,second])O.stroll(s,p);
 }
 assert.ok([first,second].every(p=>O.shelfPose(s,p)?.back));
 assert.match(O.reason(s,first),/나란히/);
 assert.match(Cards.model(s,'stone-shelf').metrics[0].value,/2 \/ 2/);
 F.valid(s);
 const loaded=F.migrate(JSON.parse(JSON.stringify(s)));
 assert.deepEqual(loaded.individuals.slice(0,2).map(p=>p.stroll.shelf),[1,2]);
 for(let i=0;i<28;i++){s.worldTick++;O.stroll(s,first);O.stroll(s,second);}
 for(const p of [first,second]){assert.equal(p.energy,59);assert.equal(p.stroll,undefined);assert.ok(p.shelfAfter>s.worldTick);}
});
test('thirst, rain and pickup interrupt a perch without awarding energy',()=>{
 for(const interrupt of ['water','rain','held']){
  const s=garden(),p=s.individuals[0],seat=O.shelfTarget(s,p,()=>0);
  Object.assign(p,{x:seat.x,y:seat.y,stroll:{...seat,since:s.worldTick,deadline:s.worldTick+90,linger:28,arrivedAt:s.worldTick}});
  if(interrupt==='water')p.B=15;
  if(interrupt==='rain')Object.assign(s.weather,{kind:'rain',intensity:70});
  O.prepare(s,interrupt==='held'?p.id:null,()=>.5);
  assert.equal(p.stroll?.shelf,undefined,interrupt);
  assert.equal(p.energy,58);
  assert.equal(O.shelfPose(s,p),null);
 }
});

test('the app tick copies retain a shared seat visit through completion',()=>{
 let s=garden();
 s.worldTick=7560;
 s.climate.L=80;
 // 고정한 난수로 분기를 고른다. 성격이 산책 확률을 움직이므로 여기서는 중립으로 둔다.
 for(const p of s.individuals)p.personality={version:1,a:0,c:0,e:0};
 for(const p of s.individuals.slice(0,2)){
  const rolls=[.58,.99,.99,.01];
  O.choose(s,p,()=>rolls.shift()??.5);
 }
 const bothSeated=()=>s.individuals.slice(0,2).every(p=>O.shelfPose(s,p)?.back);
 const affinity=()=>O.affinity(s,...s.individuals.slice(0,2));
 const tick=()=>{s=F.step(F.copyForTick(s));};
 for(let i=0;i<24&&!bothSeated();i++)tick();
 assert.ok(bothSeated());
 const {x,y}=F.World.stoneShelf(s);
 assert.match(Today.collect(s).now.text,/돌선반에 나란히/);
 assert.deepEqual(Today.collect(s).now.target,{point:{x,y}});
 for(let i=0;i<32&&affinity()===0;i++)tick();
 assert.equal(affinity(),1);
 const stories=Today.collect(s).history.filter(r=>r.text.includes('돌선반에서 함께 쉬었어요'));
 assert.equal(stories.length,1);
 assert.deepEqual(stories[0].target,{point:{x,y}});
 F.valid(s);
});

function shelfExitGarden(flip=false){
 const s=garden();
 s.worldTick=7380;
 Object.assign(s.environment,{climate:'C01',climateMode:'fixed'});
 delete s.environment.climateBlend;delete s.environment.climateFrom;s.climate.T=60;
 const id=flip?'stone-shelf-2':'stone-shelf';
 if(flip)F.layout(s,{[id]:{x:2.03,y:1.54,flip:true}});
 const shelf=F.World.stoneShelf(s,id);
 s.individuals[0].species='bonbon';
 s.individuals[2].active=false;
 const friends=s.individuals.slice(0,2);
 for(const [i,p] of friends.entries()){
  const seat=F.World.shelfSeat(shelf,i+1);
  Object.assign(p,seat,{nextObjectChoice:7500,socialUntil:7500,B:63,energy:67,
   stroll:{...seat,shelf:i+1,shelfId:id,since:7376,arrivedAt:7378+4*i,deadline:7470,linger:28}});
 }
 const key=O.pairKey(...friends);
 s.objects.friendships={[key]:{ids:friends.map(p=>p.id),points:3,day:6,today:1,last:7300}};
 return {s,id,key,seats:friends.map(({x,y})=>({x,y}))};
}
test('familiar shelf companions take a brief parallel walk after a real visit on either shelf orientation',()=>{
 for(const flip of [false,true]){
  const fixture=shelfExitGarden(flip),Social=require('../../app/src/main/assets/web/friendship');
  let {s}=fixture;
  const tick=()=>{s=F.step(F.copyForTick(s));};
  const both=()=>s.individuals.slice(0,2);
  while(s.worldTick<7405)tick();
  const energy=both().map(p=>p.energy);
  tick();
  assert.ok(both().every(p=>!p.stroll&&Social.busy(s,p.id)));
  assert.ok(both()[0].energy>energy[0]+.8&&both()[1].energy<energy[1]+.2,'only the completed rest earns its usual recovery');
  assert.deepEqual(s.objects.friendships[fixture.key].shelfRests[fixture.id],{count:1,last:7406});
  assert.equal(s.events.filter(row=>row.activity==='shelf').length,1);
  tick();
  assert.ok(both()[0].motion.distance>0,'first friend walks off the slab');
  assert.equal(both()[1].motion.distance,0,'second friend follows a beat later');
  tick();
  assert.ok(both().every(p=>p.motion.distance>0&&p.y>fixture.seats[0].y));
  assert.equal(Math.sign(both()[1].x-both()[0].x),Math.sign(fixture.seats[1].x-fixture.seats[0].x));
  const loaded=F.migrate(F.clone(s));
  assert.ok(loaded.individuals.slice(0,2).every(p=>!Social.busy(loaded,p.id)));
  while(s.worldTick<7416&&both().some(p=>Social.busy(s,p.id)))tick();
  assert.ok(both().every(p=>!Social.busy(s,p.id)));
  assert.equal(s.events.filter(e=>e.activity==='walk').length,0,'no second reward or memory for the same visit');
  F.valid(s);
 }
});
test('rain or an urgent need interrupts both friends during the shelf walk',()=>{
 const Social=require('../../app/src/main/assets/web/friendship');
 for(const reason of ['rain','water','held']){
  let {s}=shelfExitGarden();
  while(s.worldTick<7408)s=F.step(F.copyForTick(s));
  const [a]=s.individuals;
  assert.ok(Social.busy(s,a.id));
  if(reason==='rain')Object.assign(s.weather,{kind:'rain',remaining:180,intensity:65,transition:0});
  if(reason==='water')a.B=16;
  s=F.step(F.copyForTick(s),reason==='held'?{held:a.id}:undefined);
  assert.ok(s.individuals.slice(0,2).every(p=>!Social.busy(s,p.id)),reason);
 }
});

function visit(s,start,{offset=0,interruptAt}={}){
 const [a,b,c]=s.individuals;
 c.active=false;
 s.worldTick=start;
 for(const p of [a,b]){
  delete p.stroll;delete p.shelfAfter;delete p.walkPlan;
  p.objectTask=null;p.objectWait=null;delete p.skill;p.nextObjectChoice=0;
 }
 const seats=[O.shelfTarget(s,a,()=>0)];
 const place=(p,seat)=>Object.assign(p,{x:seat.x,y:seat.y,action:'wander',
  stroll:{...seat,since:s.worldTick,deadline:s.worldTick+90,linger:28,arrivedAt:s.worldTick}});
 place(a,seats[0]);
 const end=start+(interruptAt??28);
 for(let tick=start+1;tick<=end;tick++){
  s.worldTick=tick;
  if(tick===start+Math.max(1,offset))place(b,O.shelfTarget(s,b,()=>0));
  O.prepare(s,tick===start+interruptAt?b.id:null,()=>.5);
  O.stroll(s,a);O.stroll(s,b);
 }
 return [a,b];
}

test('completed joint rests persist by unordered pair and obey cooldown and the daily cap',()=>{
 const s=garden();
 let [a,b]=visit(s,7260);
 assert.equal(O.affinity(s,a,b),1);
 assert.equal(O.affinity(s,b,a),1);
 visit(s,7340);
 assert.equal(O.affinity(s,a,b),1,'short interval');
 visit(s,7460);
 assert.equal(O.affinity(s,a,b),2);
 visit(s,7620);
 assert.equal(O.affinity(s,a,b),2,'same-day cap');
 visit(s,8460);
 assert.equal(O.affinity(s,a,b),3);
 F.valid(s);
 const restored=F.migrate(JSON.parse(JSON.stringify(s)));
 assert.equal(O.affinity(restored,...restored.individuals.slice(0,2).reverse()),3);
 assert.equal(O.affinity(s,a,s.individuals[2]),0);
 const bad=F.clone(s);
 Object.values(bad.objects.friendships)[0].points=99;
 assert.throws(()=>F.valid(bad),/친밀도/);
});

test('short overlap, an interrupted partner or a clock jump do not award affinity',()=>{
 for(const options of [{offset:17},{interruptAt:24},{interruptAt:28}]){
  const s=garden(),[a,b]=visit(s,7260,options);
  assert.equal(O.affinity(s,a,b),0);
 }
 const s=garden(),[a,b]=visit(s,7260,{interruptAt:12});
 // Keep both reservations but advance the clock with no simulation ticks.
 delete b.shelfAfter;
 const seat=O.shelfTarget(s,b,()=>0);
 Object.assign(b,{x:seat.x,y:seat.y,stroll:{...a.stroll,...seat,arrivedAt:7261}});
 s.worldTick=7310;
 O.prepare(s,null,()=>.5);
 O.stroll(s,a);O.stroll(s,b);
 assert.equal(O.affinity(s,a,b),0);
});
test('two completed visits save the same pair and shelf even during the affinity cooldown',()=>{
 const s=garden();
 const [a,b]=visit(s,7260);
 const key=O.pairKey(a,b);
 const rest=()=>s.objects.friendships[key].shelfRests['stone-shelf'];
 assert.deepEqual(rest(),{count:1,last:7288});
 visit(s,7340,{offset:17});
 assert.equal(rest().count,1);
 visit(s,7400);
 assert.equal(O.affinity(s,a,b),1);
 assert.deepEqual(rest(),{count:2,last:7428});
 const loaded=F.migrate(JSON.parse(JSON.stringify(s)));
 assert.deepEqual(loaded.objects.friendships[O.pairKey(b,a)].shelfRests,{'stone-shelf':rest()});
 const old=F.clone(s);
 delete old.objects.friendships[key].shelfRests;
 assert.doesNotThrow(()=>F.migrate(old));
 const bad=F.clone(s);
 bad.objects.friendships[key].shelfRests['stone-shelf'].last=s.worldTick+1;
 assert.throws(()=>F.valid(bad),/함께 쉬었던 돌 선반/);
});

test('a familiar pair greets and a close pair takes the free seat more often',()=>{
 const s=garden(),[a,b]=s.individuals;
 const seat=O.shelfTarget(s,a,()=>0);
 Object.assign(a,{x:seat.x,y:seat.y,stroll:{...seat,since:s.worldTick,arrivedAt:s.worldTick,linger:28,deadline:s.worldTick+90}});
 const ids=[a.id,b.id].sort(),key=JSON.stringify(ids);
 assert.equal(O.shelfGreeting(s,a),0);
 assert.equal(O.shelfTarget(s,b,()=>.72),null);
 s.objects.friendships={[key]:{ids,points:3,today:1,day:Math.floor(s.worldTick/1200),last:s.worldTick}};
 assert.notEqual(O.shelfGreeting(s,a),0);
 assert.match(O.reason(s,a),/친구를 바라봐요/);
 assert.equal(O.shelfTarget(s,b,()=>.72),null);
 s.objects.friendships[key].points=8;
 assert.equal(O.shelfTarget(s,b,()=>.72).shelf,2);
 assert.equal(O.shelfTarget(s,b,()=>.80),null);
});
test('a repeat memory recalls the matching seated friend but leaves an almost finished rest alone',()=>{
 const s=garden();
 const [host,guest]=visit(s,7260);
 visit(s,7460);
 delete host.shelfAfter;delete guest.shelfAfter;
 const seat=O.shelfTarget(s,host,()=>0);
 Object.assign(host,{x:seat.x,y:seat.y,stroll:{...seat,since:s.worldTick,arrivedAt:s.worldTick,linger:28,deadline:s.worldTick+90}});
 const remembered=O.shelfTarget(s,guest,()=>.84);
 assert.equal(remembered?.shelf,2);
 assert.equal(remembered.rememberedShelf,true);
 const old=F.clone(s);
 delete old.objects.friendships[O.pairKey(host,guest)].shelfRests;
 assert.equal(O.shelfTarget(old,old.individuals[1],()=>.84),null);
 host.stroll.arrivedAt=s.worldTick-27;
 assert.equal(O.shelfTarget(s,guest,()=>.84),null);
});

test('an empty remembered shelf is an optional stroll, with the same weather and cooldown limits',()=>{
 const s=garden();
 const [host,guest]=visit(s,7260);
 visit(s,7460);
 delete guest.shelfAfter;
 assert.equal(host.stroll,undefined);
 assert.equal(O.shelfTarget(s,guest,()=>.30)?.rememberedShelf,true);
 assert.equal(O.shelfTarget(s,guest,()=>.50),null);
 guest.shelfAfter=s.worldTick+1;
 assert.equal(O.shelfTarget(s,guest,()=>0),null);
 delete guest.shelfAfter;
 Object.assign(s.weather,{kind:'rain',intensity:60});
 assert.equal(O.shelfTarget(s,guest,()=>0),null);
});

test('shelf layout survives save and reload, mirrors seat order, and clears the former reservations',()=>{
 const s=garden(),[first,second]=s.individuals;
 const legacy=F.migrate(JSON.parse(JSON.stringify(s)));
 const old=F.World.stoneShelf(legacy);
 assert.deepEqual(old,{x:2.63,y:1.38,rise:10});
 const seat=O.shelfTarget(s,first,()=>0);
 first.stroll={...seat,since:s.worldTick,deadline:s.worldTick+90,linger:28};
 second.stroll={...F.World.shelfSeat(old,2),shelf:2,far:true,since:s.worldTick,deadline:s.worldTick+90,linger:28};
 const proposal={x:old.x-.4,y:old.y+.025,flip:true};
 const next=F.transaction(s,n=>F.layout(n,{'stone-shelf':proposal}),()=>true);
 assert.deepEqual(F.World.stoneShelf(s),old);
 assert.equal(s.individuals[0].stroll.shelf,1);
 assert(next.individuals.every(p=>!p.stroll?.shelf));
 const loaded=F.migrate(JSON.parse(JSON.stringify(next)));
 const shelf=F.World.stoneShelf(loaded);
 assert.deepEqual(shelf,{...proposal,rise:10});
 const target=O.shelfTarget(loaded,loaded.individuals[0],()=>0);
 assert.deepEqual([target.x,target.y,target.shelf],[proposal.x+.117,proposal.y,1]);
 assert.equal(F.World.shelfSeat(shelf,2).x,proposal.x-.117);
 const visitor=loaded.individuals[0];
 visitor.stroll={...target,since:loaded.worldTick,deadline:loaded.worldTick+90,linger:28};
 for(let i=0;i<35&&!O.shelfPose(loaded,visitor);i++){loaded.worldTick++;O.stroll(loaded,visitor);}
 assert.equal(O.shelfPose(loaded,visitor)?.lift,shelf.rise);
 assert.deepEqual([visitor.x,visitor.y],[target.x,target.y]);
});

test('shelf layout rejects water, map edges and occupied spots without saving',()=>{
 const s=garden(),old=F.World.stoneShelf(s),original=JSON.stringify(s);
 const f=s.shelters.facilities.find(F.Shelter.isRock),room=F.Shelter.setupBounds(f);
 for(const [point,error] of [
  [{x:F.World.LAKE.cx,y:F.World.LAKE.cy},/마른 땅/],
  [{x:F.World.bounds(s).x1,y:old.y},/마른 땅/],
  [{x:(room.x0+room.x1)/2,y:(room.y0+room.y1)/2},/쉼터와 출입/],
  [{x:s.individuals[0].x,y:s.individuals[0].y},/친구가 있는 자리/]
 ]){
  assert.throws(()=>F.transaction(s,n=>F.layout(n,{'stone-shelf':point}),()=>assert.fail('invalid draft reached save')),error);
  assert.equal(JSON.stringify(s),original);
 }
 assert.throws(()=>F.validateLayout(F.create(),{'stone-shelf':old}),/남쪽 숲/);
});

test('three shelf placements round trip and keep visits and affinity separate per shelf',()=>{
 const s=garden(),[a,b,c]=s.individuals;
 const copies={'stone-shelf-2':{x:2.03,y:1.54,flip:true},'stone-shelf-3':{x:1.45,y:1.58,flip:false}};
 F.layout(s,copies);
 assert.equal(F.World.stoneShelves(s).length,3);
 assert.throws(()=>F.layout(s,{'stone-shelf-4':{x:1.25,y:1.40,flip:false}}),/최대 3/);
 assert.throws(()=>F.layout(s,{'stone-shelf-3':copies['stone-shelf-2']}),/끼리 겹쳐/);
 const settle=(p,id,slot)=>{
  const seat=F.World.shelfSeat(F.World.stoneShelf(s,id),slot);
  Object.assign(p,{...seat,stroll:{...seat,shelf:slot,shelfId:id,
   since:s.worldTick,deadline:s.worldTick+90,linger:28,arrivedAt:s.worldTick}});
 };
 settle(a,'stone-shelf',1);settle(b,'stone-shelf-2',1);settle(c,'stone-shelf-2',2);
 const loaded=F.migrate(JSON.parse(JSON.stringify(s)));
 const [first,second,third]=loaded.individuals;
 assert.deepEqual(F.World.stoneShelves(loaded),F.World.stoneShelves(s));
 assert.equal(O.shelfVisitors(loaded,'stone-shelf').length,1);
 assert.equal(Cards.model(loaded,'stone-shelf-2').metrics[0].value,'2 / 2명');
 assert.doesNotMatch(O.reason(loaded,first),/나란히/);
 for(let i=0;i<28;i++){
  loaded.worldTick++;
  O.prepare(loaded,null,()=>.5);
  for(const p of loaded.individuals)O.stroll(loaded,p);
 }
 assert.equal(O.affinity(loaded,first,second),0);
 assert.equal(O.affinity(loaded,second,third),1);
 F.valid(loaded);
});
