'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const F=require('../../app/src/main/assets/web/engine');
const G=require('../../app/src/main/assets/web/guest-tools');
const {World:W,Recruitment:R,Environment:E}=F;
function fresh(){
 const s=F.firstGarden(0,{discovery:true,rockStart:false});
 s.started=true;return s;
}
function creek(){
 const s=fresh();
 s.worldTick=8680;s.sunlight.balance=2000;
 W.openLake(s);F.unlockArea(s,'south');
 Object.assign(W.creekClue(s),{since:7260,visited:true,sweeps:3,wet:7400,flow:8400});
 F.unlockArea(s,'creek');
 return s;
}
const bridge={x:1.58,y:2.40};
function meadow(){
 const s=creek();F.placeStreamCrossing(s,bridge);
 return s;
}
test('only the moss is free, use and release lead to Dico and Ellisii, then fireflies, Maria and Madi',()=>{
 let s=fresh();
 const order=[];
 for(let i=1;i<=1100;i++){
  if(i===18){
   assert.equal(F.layoutCost(s,{moss:{x:.64,y:.52}}),0);
   F.layout(s,{moss:{x:.64,y:.52}},{purchase:true});
   assert.equal(R.starterGift(s,'moss'),false);
   assert.equal(R.starterGift(s,'crevice'),false);
   assert.throws(()=>F.layout(s,{crevice:{x:.4,y:.52}},{purchase:true}),/첫 손님/);
  }
  if(s.firstDay.starter.complete&&!F.Objects.patch(s,'crevice')&&F.Sunlight.balance(s)>=12){
   const pos={crevice:G.recommend(s,'crevice',F)},balance=F.Sunlight.balance(s);
   assert.equal(F.layoutCost(s,pos),12);
   const short=F.clone(s);short.sunlight.balance=11;
   assert.throws(()=>F.layout(short,pos,{purchase:true}),/1 더 필요/);
   assert.equal(short.sunlight.balance,11);
   assert.throws(()=>F.transaction(s,n=>F.layout(n,pos,{purchase:true}),()=>false),/저장/);
   assert.equal(s.sunlight.balance,balance);
   F.layout(s,pos,{purchase:true});assert.equal(s.sunlight.balance,balance-12);
  }
  if(i%40===0)s=F.valid(F.migrate(F.clone(s)));
  if(W.trailReady(s)&&!W.lakeOpen(s)){
   assert.deepEqual(order,['dico','bonbon']);assert.ok(s.worldTick>=660&&s.worldTick<900);
   F.unlockArea(s,'lakeshore');
  }
  F.step(s);
  const v=s.recruitment.visitor;
  if(!v)continue;
  if(v.species==='maria')assert.ok(s.firstDay.trail.discovery.lakeSip+3<=s.worldTick);
  if(v.species==='dico'||v.species==='bonbon'){
   const site=v.species==='dico'?'moss':'crevice';
   assert.equal(v.origin,site);assert.ok(s.firstDay.trail.discovery[site]+8<=s.worldTick);
  }
  if(v.ready){order.push(v.species);F.settleVisit(s);F.valid(s);}
  if(order.length===4)break;
 }
 assert.deepEqual(order,['dico','bonbon','maria','madi']);
});
test('creek discovery immediately offers the bridge, only a saved crossing opens the meadow',()=>{
 let s=creek();
 assert.ok(F.firstBridgeDue(s));
 assert.throws(()=>F.buyFinished(s,'stream-crossing',bridge),/판돌 다섯 장/);
 assert.ok(!W.southScrollOpen(s));
 assert.equal(F.nextRegionUnlock(s).bridge,'new');
 assert.match(F.nextRegionUnlock(s).waiting,/판돌 다섯 장/);
 assert.ok(s.events.some(e=>e.guide==='bridge'&&e.tick===W.creekClue(s).opened&&e.text.includes('억새 솜털')));
 assert.ok(F.previewStreamCrossing(s,bridge));
 assert.equal(W.areaOpen(s,'meadow'),false);
 assert.throws(()=>F.unlockArea(s,'meadow'),/징검다리/);
 s.sunlight.balance=13;assert.throws(()=>F.placeStreamCrossing(s,bridge),/1 더 필요/);
 s.sunlight.balance=14;
 assert.throws(()=>F.transaction(s,n=>F.placeStreamCrossing(n,bridge),()=>false),/저장/);
 assert.equal(W.areaOpen(s,'meadow'),false);assert.equal(s.sunlight.balance,14);
 s=F.transaction(s,n=>F.placeStreamCrossing(n,bridge),()=>true);
 assert.equal(W.areaOpen(s,'meadow'),true);assert.equal(s.sunlight.balance,0);
 assert.equal(F.firstBridgeDue(s),false);assert.ok(F.BambooDecor.meadowStarter(s));
 assert.equal(W.streamCrossings(s).length,1);
 F.storeStreamCrossing(s,W.streamCrossings(s)[0].id);
 assert.equal(W.areaOpen(s,'meadow'),true);F.valid(s);
});
test('older discovery saves resume at the bridge regardless of activity or return days',()=>{
 for(const old of [{},{creekActivityDays:[5]},{creekActivityDays:[4,5]},{creekActivityDays:[4,5],meadowRevisitDay:6}]){
  const snapshot=creek();Object.assign(snapshot.world,old);
  snapshot.events=[];
  const s=F.valid(F.migrate(F.clone(snapshot)));
  assert.equal(F.firstBridgeDue(s),true);
  assert.equal(F.revisitMeadowTrail(s),false);
  assert.equal(F.nextRegionUnlock(s).bridge,'new');
  F.step(s);F.valid(s);
  assert.deepEqual(s.world.creekActivityDays,old.creekActivityDays);
  assert.equal(s.world.meadowRevisitDay,old.meadowRevisitDay);
  F.placeStreamCrossing(s,bridge);
  assert.ok(W.areaOpen(s,'meadow'));
  assert.equal(F.firstBridgeDue(F.valid(F.migrate(F.clone(s)))),false);
 }
});
test('no bridge before the flowing creek is opened or while the meadow is disabled',()=>{
 const locked=south();
 assert.equal(F.firstBridgeDue(locked),false);
 assert.throws(()=>F.previewStreamCrossing(locked,bridge),/시냇가/);
 const s=creek();s.world.adminClosedAreas=['meadow'];
 assert.equal(F.firstBridgeDue(s),false);
 assert.throws(()=>F.placeStreamCrossing(s,bridge),/시냇가/);
});
test('five slabs work on the discovery tick with no extra charge or progress on failed save',()=>{
 const s=creek(),tick=s.worldTick;
 const center=W.streamGeometry(s).main.reduce((a,b)=>Math.abs(a.x-bridge.x)<Math.abs(b.x-bridge.x)?a:b);
 const slabs=[-.8,-.4,0,.4,.8].map(k=>F.buyNatural(s,'slab',{x:center.x,y:center.y+center.r*k}).id);
 const balance=F.Sunlight.balance(s);
 assert.equal(F.craftPreview(s,'stream-crossing',slabs).ok,true);
 assert.equal(W.areaOpen(s,'meadow'),false);
 const make=n=>F.craft(n,'stream-crossing',slabs);
 assert.throws(()=>F.transaction(s,make,()=>false),/저장/);
 assert.equal(F.FieldCraft.items(s).length,5);
 assert.equal(W.areaOpen(s,'meadow'),false);
 const next=F.transaction(s,make,()=>true);
 assert.ok(W.areaOpen(next,'meadow'));
 assert.equal(next.firstDay.trail.discovery.meadowAt,tick);
 assert.equal(F.Sunlight.balance(next),balance);
 assert.equal(W.streamCrossings(next).length,1);
 assert.equal(F.FieldCraft.items(next).length,0);
 assert.equal(next.world.meadowRevisitDay,undefined);
 assert.ok(F.BambooDecor.meadowStarter(next));
});
test('money alone cannot open bamboo, meadow exploration and a rest both persist until the next day',()=>{
 let s=meadow();
 assert.ok(!F.discoverBambooTrail(s));
 assert.ok(!F.inspectMeadowRuin(s,'unknown'));
 assert.ok(F.inspectMeadowRuin(s,W.MEADOW_RUIN.id));
 F.placeSilvergrass(s,{x:1.1,y:3.72});
 const sample=F.clone(s); // The meadow activity does not depend on accepting Maria.
 const p=sample.individuals[0];
 Object.assign(p,{x:1.1,y:3.75,motion:{kind:'rest',distance:0,tick:s.worldTick}});
 R.observeCombinations(sample,F.event,p.id);assert.equal(sample.firstDay.trail.discovery.grassRest,undefined);
 R.observeCombinations(sample,F.event);
 assert.equal(sample.firstDay.trail.discovery.grassRest,s.worldTick);
 s.firstDay.trail.discovery.grassRest=s.worldTick;
 s=F.valid(F.migrate(s));
 assert.ok(!F.discoverBambooTrail(s));assert.throws(()=>F.unlockArea(s,'lower'),/다음 날/);
 s.worldTick+=E.DAY_SECONDS;
 const balance=s.sunlight.balance;
 assert.ok(F.discoverBambooTrail(s));F.unlockArea(s,'lower');
 assert.equal(s.sunlight.balance,balance-200);
 assert.equal(W.areaOpen(s,'lower'),true);
});
test('only a full crossing by the same walker counts for Superbum',()=>{
 const s=meadow(),p=s.individuals[0],nodes=R.pairs(s,'superbum')[0].bridge.nodes;
 s.recruitment.settled=['test','test2','test3'];
 const walk=path=>{p.motion={tick:++s.worldTick,distance:.1,path,kind:'walk'};R.observeCombinations(s,F.event)};
 walk([nodes[0]]);walk([nodes.at(-1)]);
 const d=s.firstDay.trail.discovery;
 assert.equal(d.found.superbum,undefined);
 walk(nodes.slice().reverse());assert.ok(d.found.superbum);
 F.storeStreamCrossing(s,W.streamCrossings(s)[0].id);
 R.observeCombinations(s,F.event);assert.equal(d.found.superbum,undefined);
});

test('placing the gifted footpath also counts, but neither money nor a day boundary skips meadow time',()=>{
 const s=meadow(),d=s.firstDay.trail.discovery,starter=F.BambooDecor.meadowStarter(s);
 const before=s.sunlight.balance;
 F.unstoreObject(s,starter.id,F.restoreSpot(s,starter.id));
 assert.equal(d.explored,s.worldTick);
 assert.equal(before,s.sunlight.balance);
 s.worldTick+=E.DAY_SECONDS;
 assert.equal(F.discoverBambooTrail(s),false);
 const edge=creek();
 edge.worldTick=8*E.DAY_SECONDS-1;F.placeStreamCrossing(edge,bridge);
 F.inspectMeadowRuin(edge,W.MEADOW_RUIN.id);
 edge.firstDay.trail.discovery.grassRest=edge.worldTick;
 edge.worldTick++;
 assert.equal(F.discoverBambooTrail(edge),false);
 edge.worldTick+=299;
 assert.equal(F.discoverBambooTrail(edge),true);
});
test('only a positive drink at the lake opens the Maria visit, and urgent guidance interrupts the first trip',()=>{
 const s=fresh();s.worldTick=665;W.openLake(s);
 const p=s.individuals[0],d=s.firstDay.trail.discovery;
 s.worldTick+=30;
 assert.equal(R.waitingEligibility(s,'maria').cause,'debutUse');
 const q=W.shorePoint(s,{id:p.id,x:1.45,y:.52});
 function sip(amount){
  Object.assign(p,{x:q.x,y:q.y,B:amount,action:'drink',stroll:{...q,lake:'drink',since:690,deadline:810,arrivedAt:694,linger:60}});
  return F.Objects.stroll(s,p);
 }
 assert.equal(sip(50).water,0);
 assert.equal(d.lakeSip,undefined);
 assert.ok(sip(42).water>0);
 assert.equal(d.lakeSip,s.worldTick);
 assert.equal(F.valid(F.migrate(F.clone(s))).firstDay.trail.discovery.lakeSip,d.lakeSip);
 s.worldTick++;
 sip(40);assert.equal(d.lakeSip,s.worldTick-1);
 p.stroll.firstSip=true;p.B=12;p.guideTo={kind:'spring',id:'spring',until:s.worldTick+45};
 F.step(s);
 assert.ok(!p.stroll?.firstSip);assert.equal(p.objectTask?.object,'spring');
});

test('one walker finds the bamboo lunch after the reveal, without a platform, leaf bed or second friend',()=>{
 let s=meadow();
 F.inspectMeadowRuin(s,W.MEADOW_RUIN.id);
 s.firstDay.trail.discovery.grassRest=s.worldTick;
 s.worldTick+=E.DAY_SECONDS;
 F.discoverBambooTrail(s);F.unlockArea(s,'lower');
 const lunch=s.firstDay.trail.discovery.lunch;
 assert.equal(lunch.id,'bamboo-lunch');
 assert.equal(W.regionAt(s,lunch),'lower');
 assert.ok(F.Space.walkable(s,lunch));
 const bad=F.clone(s);bad.firstDay.trail.discovery.lunch.y=NaN;
 assert.throws(()=>F.valid(bad),/도시락/);
 s=F.migrate(F.clone(s));
 const d=s.firstDay.trail.discovery,p=s.individuals[0];
 assert.deepEqual(d.lunch,lunch);
 const events=[],record=(s,type,message)=>events.push(message);
 const path=[{x:lunch.x-.14,y:lunch.y},{x:lunch.x+.14,y:lunch.y}];
 const walk=(held,distance=.28)=>{
  p.motion={tick:++s.worldTick,distance,path,kind:distance?'walk':'rest'};
  R.observeCombinations(s,record,held);
 };
 walk();assert.ok(!d.found.duri,'not yet placed');
 s.worldTick+=6;
 walk(p.id);assert.ok(!d.found.duri,'held');
 walk(null,0);assert.ok(!d.found.duri,'stationary');
 assert.equal(R.conditions(s,'duri',F.Space,F.Social).cause,'debutUse');
 walk();walk();
 assert.equal(events.filter(text=>text.includes('도시락')).length,1);
 assert.equal(d.found.duri,R.pairs(s,'duri')[0].key);
 const restored=F.clone(s);
 R.migrate(restored);
 assert.deepEqual(restored.firstDay.trail.discovery.lunch,d.lunch);
 s.weather.wind=36;
 assert.equal(R.conditions(s,'duri',F.Space,F.Social).cause,'weather');
 s.weather.wind=8;delete s.environment.storm;
 const gate=R.conditions(s,'duri',F.Space,F.Social);
 assert.ok(gate.ok,gate.cause);
 assert.equal(gate.debut.id,lunch.id);
 assert.equal(R.pairGuide(s,'bamboo-decor-platform',lunch),null);
});

function south(){
 const s=fresh();
 s.worldTick=8680;s.sunlight.balance=2000;
 W.openLake(s);F.unlockArea(s,'south');
 return s;
}
test('south: money alone cannot reveal water, three actual sweeps, overnight and 15 minutes are all required',()=>{
 let s=south();
 assert.throws(()=>F.unlockArea(s,'creek'),/산책/);
 assert.throws(()=>F.discoverCreek(s),/산책/);
 const v=R.arrive(s,'jureong',F.personality,F.event);
 v.ready=true;F.settleVisit(s);
 let p=s.individuals.at(-1);
 delete p.firstLife;
 Object.assign(p,{active:true,settleUntil:0,nextObjectChoice:8700,x:1.886,y:1.681,B:65,nutrition:87,energy:85});
 Object.assign(s.weather,{kind:'sun',intensity:0,wind:8,remaining:230});
 F.advance(s,5);
 assert.equal(W.creekClue(s).sweeps,1);
 assert.throws(()=>F.unlockArea(s,'creek'),/낙엽/);
 s=F.valid(F.migrate(F.clone(s)));
 F.advance(s,6);
 const b=W.creekClue(s);
 assert.equal(b.sweeps,3);assert.ok(b.wet);
 assert.throws(()=>F.unlockArea(s,'creek'),/다음 날/);
 F.advance(s,36);assert.equal(b.moisture,1);
 s.worldTick=9599;assert.equal(F.regionUnlock(s,'creek').ready,false);
 F.step(s);assert.equal(b.flow,9600);
 s.sunlight.balance=99;assert.throws(()=>F.unlockArea(s,'creek'),/1 더 필요/);
 s.sunlight.balance=100;
 assert.throws(()=>F.transaction(s,t=>F.unlockArea(t,'creek'),()=>false),/저장/);
 assert.equal(W.areaOpen(s,'creek'),false);assert.equal(s.sunlight.balance,100);
 s=F.transaction(s,t=>F.unlockArea(t,'creek'),()=>true);
 assert.ok(W.areaOpen(s,'creek'));assert.equal(s.sunlight.balance,0);
 assert.equal(F.unlockArea(s,'creek'),false);
 F.valid(F.migrate(s));
});
test('south: wind after two full days, no bypass for a garden without a visit or at a midnight boundary',()=>{
 const s=south(),b=W.creekClue(s);
 s.worldTick+=2*E.DAY_SECONDS-2;
 F.step(s);assert.equal(b.wet,undefined);
 b.visited=true;
 F.step(s);assert.equal(b.wet,s.worldTick);
 assert.throws(()=>F.unlockArea(s,'creek'),/다음 날/);
 F.advance(s,36);s.worldTick=12000;F.step(s);
 assert.ok(F.regionUnlock(s,'creek').ready);
 const edge=south();
 Object.assign(W.creekClue(edge),{since:9590,visited:true,sweeps:3,wet:9599});
 edge.worldTick=9600;
 assert.throws(()=>F.unlockArea(edge,'creek'),/고이고/);
 F.advance(edge,36);edge.worldTick=10490;
 assert.equal(F.regionUnlock(edge,'creek').ready,true);
 const bad=F.clone(edge);W.creekClue(bad).sweeps=4;
 assert.throws(()=>F.valid(bad),/물길/);
});

test('south: carrying interrupts the sweep, a new approach resumes the saved count and a neighbour can visit',()=>{
 const s=south(),b=W.creekClue(s),K=require('../../app/src/main/assets/web/skills');
 const v=R.arrive(s,'jureong',F.personality,F.event);
 v.ready=true;F.settleVisit(s);
 const p=s.individuals.at(-1);
 delete p.firstLife;
 Object.assign(p,{active:true,settleUntil:0,nextObjectChoice:8700,x:1.886,y:1.681,B:65,nutrition:87,energy:85});
 Object.assign(s.weather,{kind:'sun',intensity:0,wind:8,remaining:230});
 F.advance(s,5);
 assert.equal(b.sweeps,1);
 K.prepare(s,{held:p.id});
 assert.equal(p.skill,undefined);assert.equal(p.walkPlan,undefined);
 assert.equal(b.sweeps,1);assert.equal(b.wet,undefined);
 s.worldTick+=31;K.prepare(s);
 assert.equal(p.skill?.brook,true);
 F.advance(s,6);assert.equal(b.sweeps,3);assert.ok(b.wet);
 const other=s.individuals[0];Object.assign(other,{x:1.44,y:1.68});
 const visit=R.discoveryWalk(s,other);
 assert.equal(visit?.discovery,'wet-stone');assert.equal(R.discoveryWalk(s,other),null);
 F.valid(F.migrate(F.clone(s)));
});
test('south: a spring joins the live creek downstream, including after a channel edit',()=>{
 const s=south(),b=W.creekClue(s),q=W.WET_STONE;
 const upper=Array.from({length:20},(_,i)=>W.brookX(q.y+i*.01));
 assert.equal(upper[0],q.x);
 Object.assign(b,{visited:true,sweeps:3,wet:s.worldTick,side:-1,moisture:1});
 s.worldTick=9600;F.step(s);
 F.unlockArea(s,'creek');
 const first=W.brookMouth(s);
 function connected(){
  const mouth=W.brookMouth(s);
  assert.ok(W.inStream(s,mouth));
  assert.equal(W.brookX(mouth.y,mouth),mouth.x);
  assert.equal(W.brookX(q.y,mouth),q.x);
  const last=W.brookPoint(.9999,mouth);
  assert.ok(last.x<mouth.x);assert.ok(Math.abs((mouth.y-last.y)/(mouth.x-last.x)-mouth.slope)<.01);
  for(let i=1;i<=500;i++){
   const p=W.brookPoint(i/500,mouth),prev=W.brookPoint((i-1)/500,mouth);
   assert.ok(Math.hypot(p.x-prev.x,p.y-prev.y)<.012);
  }
 }
 connected();
 const restored=F.valid(F.migrate(F.clone(s)));
 assert.equal(W.creekClue(restored).side,-1);
 assert.deepEqual(W.brookMouth(restored),first);
 s.world.waterway=F.clone(s.world.waterway);
 for(const point of s.world.waterway.points)if(Math.abs(point.x-first.x)<.46)point.y+=.13;
 assert.ok(W.brookMouth(s).y>first.y+.1);
 connected();
});
test('wet stone: first dry spell gets one shower, then a paid creek dries and revives only with rain',()=>{
 let s=south(),b=W.creekClue(s);
 Object.assign(b,{since:7250,visited:true,sweeps:3,wet:9599});
 const weather=kind=>{
  Object.assign(s.weather,{kind,intensity:kind==='rain'?85:0,wind:5,remaining:235,transition:0});
 };
 weather('sun');s.worldTick=9600;
 assert.throws(()=>F.unlockArea(s,'creek'),/빗물/);
 F.advance(s,10);assert.equal(b.shower,undefined);
 F.advance(s,3);assert.ok(b.shower);assert.ok(b.moisture>0&&b.moisture<1);
 assert.equal(s.weather.kind,'sun');assert.equal(F.regionUnlock(s,'creek').ready,false);
 s=F.valid(F.migrate(F.clone(s)));b=W.creekClue(s);const shower=b.shower;
 F.advance(s,25);assert.equal(b.moisture,1);assert.equal(b.shower,shower);
 assert.equal(F.regionUnlock(s,'creek').ready,true);
 F.unlockArea(s,'creek');assert.equal(b.shower,undefined);
 weather('sun');F.advance(s,210);
 assert.equal(W.brookWater(b),0);assert.equal(b.shower,undefined);assert.ok(W.areaOpen(s,'creek'));
 weather('rain');F.advance(s,3);assert.ok(b.moisture<.15);assert.equal(b.runAt,undefined);
 F.advance(s,32);assert.equal(b.moisture,1);assert.ok(b.runAt>b.opened);
 weather('sun');F.advance(s,65);assert.ok(b.moisture<1&&b.moisture>.4);
 const restored=F.valid(F.migrate(F.clone(s)));
 assert.equal(W.brookWater(W.creekClue(restored)),b.moisture);
});
test('wet stone: real rain can fill the source before the first visit without an extra shower',()=>{
 const s=south(),b=W.creekClue(s);
 Object.assign(s.weather,{kind:'rain',intensity:90,remaining:120,transition:0});
 F.advance(s,20);assert.equal(b.moisture,1);
 Object.assign(b,{visited:true,sweeps:3,wet:s.worldTick});
 F.advance(s,45);assert.equal(b.shower,undefined);
});
test('wet stone: move after unlock, free and reversible, with durable position and shorter curved course',()=>{
 const id=W.BROOK_ID,plan={ [id]:{x:1.22,y:2.02} };
 assert.throws(()=>F.layout(south(),plan),/열린/);
 const s=creek(),price=F.Sunlight.balance(s),source=W.brookStone(s),mouth=W.brookMouth(s);
 assert.equal(F.layoutCost(s,plan),0);F.validateLayout(s,plan);
 assert.throws(()=>F.transaction(s,t=>F.layout(t,plan,{purchase:true}),()=>false),/저장/);
 assert.deepEqual(W.brookStone(s),source);
 F.layout(s,plan,{purchase:true});assert.equal(F.Sunlight.balance(s),price);
 const t=F.valid(F.migrate(F.clone(s))),stone=W.brookStone(t),end=W.brookMouth(t);
 assert.deepEqual(stone,plan[id]);assert.ok(end.y-stone.y<mouth.y-source.y);
 assert.ok(W.inStream(t,end));assert.ok(end.x<mouth.x);
 assert.deepEqual(W.brookPoint(0,end,stone),stone);
 assert.notEqual(W.brookPoint(.5,end,stone).x,(end.x+stone.x)/2);
 for(const p of [{x:1,y:1.22},{x:.38,y:2.36},{x:NaN,y:2.01}]){
  assert.throws(()=>F.layout(t,{[id]:p}));
  assert.deepEqual(W.brookStone(t),stone);
 }
 for(const key of ['moisture','stone','runAt']){
  const bad=F.clone(t);W.creekClue(bad)[key]=key==='stone'?{x:999,y:2}:-1;
  assert.throws(()=>F.valid(bad),/물길/);
 }
});
test('wet stone: a later tree or custom main river cannot cover the source or consume a kit',()=>{
 const s=creek(),p={x:1.22,y:2.20};
 s.world.streamKits=4;
 F.layout(s,{[W.BROOK_ID]:p});
 const before=F.clone(s),draft=F.clone(s.world.waterway);
 for(const v of draft.points)if(Math.abs(v.x-p.x)<=.52)v.y=p.y;
 assert.throws(()=>F.transaction(s,t=>F.setWaterway(t,draft),()=>true),/젖은 돌/);
 assert.throws(()=>F.validateLayout(s,{'cherry-1':p}),/젖은 돌/);
 assert.throws(()=>F.transaction(s,t=>F.layout(t,{'cherry-1':p}),()=>true),/젖은 돌/);
 assert.deepEqual(s,before);
});
test('wet stone storage hides only the tributary, survives reload and restores once without another purchase',()=>{
 const id=W.BROOK_ID,p={x:1.22,y:2.02};
 assert.throws(()=>F.storeObject(south(),id));
 let s=creek();const balance=F.Sunlight.balance(s),opened=W.creekClue(s).opened;
 F.layout(s,{[id]:p});F.storeObject(s,id);
 aStored();
 function aStored(){
  assert.equal(W.brookMovable(s),false);assert.ok(W.areaOpen(s,'creek'));
  assert.equal(W.creekClue(s).opened,opened);assert.equal(W.storedBrook(s).id,id);
 }
 s=F.valid(F.migrate(F.clone(s)));aStored();
 assert.throws(()=>F.storeObject(s,id));assert.throws(()=>F.layout(s,{[id]:p}));
 assert.deepEqual(F.restoreSpot(s,id),p);
 assert.throws(()=>F.unstoreObject(s,id,{x:.38,y:2.36}));aStored();
 assert.throws(()=>F.transaction(s,t=>F.unstoreObject(t,id,p),()=>false));aStored();
 F.layout(s,{'cherry-1':p});assert.notDeepEqual(F.restoreSpot(s,id),p);
 const dest={x:1.57,y:1.9};
 F.unstoreObject(s,id,dest);
 assert.equal(W.storedBrook(s),null);assert.ok(W.brookMovable(s));
 assert.deepEqual(W.brookStone(s),dest);assert.throws(()=>F.unstoreObject(s,id,dest));
 assert.equal(F.Sunlight.balance(s),balance);assert.equal(W.creekClue(s).opened,opened);
 F.valid(F.migrate(F.clone(s)));
});
test('brook presets pass through the bends and join the real stream',()=>{
 const s=creek(),q=W.brookStone(s);
 assert.equal(W.brookCurve(s),W.BROOK_SHAPES.natural);
 assert.equal(Object.keys(W.BROOK_SHAPES).length,4);
 for(const [name,c] of Object.entries(W.BROOK_SHAPES)){
  F.shapeBrook(s,c);
  const m=W.brookMouth(s),at=W.brookPath(m,q);
  assert.deepEqual(at(0),q);assert.deepEqual(at(1),m);assert.ok(W.inStream(s,m));
  for(const [t,offset] of [[c.u,c.a],[c.v,c.b]]){
   const point=at(t),baseline=q.x+(m.x-q.x)*t;
   assert.ok(Math.abs(point.x-baseline-offset*(m.y-q.y)*1.6)<1e-8);
   assert.ok(Math.abs(W.brookX(point.y,m,q)-point.x)<1e-8);
   const left=at(t-.0001),right=at(t+.0001);
   assert.ok(Math.abs(left.x+right.x-2*point.x)<1e-6);
  }
  if(name==='line')for(let i=1;i<=85;i++)assert.ok(Math.abs(at(i/100).x-q.x-(m.x-q.x)*i/100)<1e-9);
 }
});
test('brook editor: drag both bends and outlet, rollback, reload, move and restore',()=>{
 let s=creek();const q=W.brookStone(s),price=F.Sunlight.balance(s),id=W.BROOK_ID;
 const original=W.brookCurve(s),p={x:q.x-.14,y:q.y+.2},r={x:q.x+.26,y:q.y+.54};
 let curve=W.dragBrook(s,q,original,0,p);
 curve=W.dragBrook(s,q,curve,1,r);
 const at=W.brookPath(W.brookMouth(s,q,curve),q);
 assert.ok(F.dist(at(curve.u),p)<1e-9);assert.ok(F.dist(at(curve.v),r)<1e-9);
 curve=W.dragBrook(s,q,curve,2,{x:q.x-.2,y:-50});
 assert.throws(()=>F.transaction(s,t=>F.shapeBrook(t,curve),()=>false),/저장/);
 assert.deepEqual(W.brookCurve(s),original);
 s=F.transaction(s,t=>F.shapeBrook(t,curve),()=>true);
 assert.equal(W.brookMouth(s).x,q.x-.2);assert.ok(W.inStream(s,W.brookMouth(s)));
 F.layout(s,{[id]:{x:1.22,y:2.02}});F.storeObject(s,id);
 assert.throws(()=>F.shapeBrook(s,original));
 s=F.valid(F.migrate(F.clone(s)));F.unstoreObject(s,id,{x:1.57,y:1.9});
 assert.deepEqual(W.brookCurve(s),curve);assert.ok(W.inStream(s,W.brookMouth(s)));
 assert.equal(F.Sunlight.balance(s),price);
});
test('brook editor rejects invalid curves and limits extreme gestures',()=>{
 const s=creek(),q=W.brookStone(s),c=W.brookCurve(s);
 assert.throws(()=>F.shapeBrook(south(),c));
 for(const fields of [{a:Infinity},{b:.45},{u:.45,v:.56},{dx:null},{dx:1},{v:NaN}]){
  assert.throws(()=>F.shapeBrook(s,{...c,...fields}));
  const broken=F.clone(s);W.creekClue(broken).curve={...c,...fields};
  assert.throws(()=>F.valid(broken),/물길/);
 }
 for(const x of [-80,90])for(const y of [-5,500])for(const i of [0,1,2]){
  const next=W.dragBrook(s,q,W.brookCurve(s),i,{x,y});
  F.shapeBrook(s,next);assert.ok(W.inStream(s,W.brookMouth(s)));
 }
});
test('brook presets preserve previously valid outlets next to the bank',()=>{
 const s=creek(),p={x:.91,y:2.29};
 F.layout(s,{[W.BROOK_ID]:p});
 const old=W.brookMouth(s);
 assert.ok(old.y-p.y>=.16);
 for(const c of Object.values(W.BROOK_SHAPES)){
  F.shapeBrook(s,c);
  assert.equal(W.brookMouth(s).x,old.x);
  assert.equal(W.brookMouth(s).y,old.y);
 }
});
test('brook length: a moved spring and fixed join save together, without a fee',()=>{
 const s=creek(),q=W.brookStone(s),m=W.brookMouth(s),before=F.clone(s);
 const id=W.BROOK_ID,p={x:q.x-.06,y:q.y+.25},positions={[id]:p};
 const curve={...W.BROOK_SHAPES.bow,dx:m.x-p.x};
 const apply=t=>F.layout(t,positions,{purchase:true,brookCurve:curve});
 assert.deepEqual(F.validateBrookSource(s,positions,curve),p);
 assert.throws(()=>F.transaction(s,apply,()=>false),/저장/);
 assert.deepEqual(s,before);
 const next=F.valid(F.migrate(F.transaction(s,apply,()=>true)));
 assert.deepEqual(W.brookStone(next),p);assert.deepEqual(W.brookCurve(next),curve);
 const end=W.brookMouth(next);
 assert.equal(end.x,m.x);assert.equal(end.y,m.y);assert.ok(end.y-p.y<m.y-q.y);
 assert.equal(F.Sunlight.balance(next),F.Sunlight.balance(s));
 assert.equal(W.streamKits(next),W.streamKits(s));
 F.storeObject(next,id);F.unstoreObject(next,id,p);
 assert.deepEqual(W.brookCurve(next),curve);
});
test('brook length: use draft outlet for clearance and reject invalid moves before applying either edit',()=>{
 const s=creek(),id=W.BROOK_ID,p={x:1.65,y:2.28},positions={[id]:p};
 const c={...W.BROOK_SHAPES.line,dx:-.4},before=F.clone(s);
 assert.throws(()=>F.validateLayout(s,positions),/시냇물/);
 for(const bad of [{...c,dx:0},{...c,dx:NaN},{...c,u:0}]){
  assert.throws(()=>F.layout(s,positions,{brookCurve:bad}));
  assert.deepEqual(s,before);
 }
 F.layout(s,positions,{brookCurve:c});
 assert.deepEqual(W.brookStone(s),p);assert.equal(W.brookMouth(s).x,1.25);
 assert.throws(()=>F.layout(s,{[id]:{x:1.22,y:2.02},'cherry-1':{x:1.22,y:2.02}},{brookCurve:c}),/젖은 돌/);
 assert.deepEqual(W.brookStone(s),p);
});

test('autumn rain leaves ice only in a wet brook and winter dries it without new flow',()=>{
 const s=creek(),b=W.creekClue(s);
 s.environment.calendar.start=0;s.environment.climate='C02';
 s.worldTick=3*E.SEASON_LEN-2;
 const weather=kind=>Object.assign(s.weather,{kind,intensity:kind==='rain'?85:0,wind:5,remaining:235,transition:0});
 weather('rain');b.moisture=.6;
 assert.equal(W.brookIce(s),0);
 F.advance(s,44);
 assert.ok(b.moisture>.6);
 assert.ok(W.brookIce(s)>0&&W.brookIce(s)<1);
 assert.equal(W.brookIce(s),W.streamIce(s));
 weather('sun');F.advance(s,53);
 assert.equal(W.brookIce(s),1);assert.ok(b.moisture>0&&b.moisture<1);
 F.advance(s,160);assert.equal(b.moisture,0);
 weather('rain');F.advance(s,12);assert.equal(b.moisture,0);
 s.worldTick=4*E.SEASON_LEN+200;
 assert.equal(W.brookIce(s),0);
 F.advance(s,20);assert.ok(b.moisture>.5);
});

test('a frozen wet stone and its channel hold still and reuse their wash, then animate again in spring',()=>{
 const {createCanvas}=require('@napi-rs/canvas'),web=__dirname+'/../../app/src/main/assets/web/';
 const Scene=require('node:vm').runInNewContext(require('node:fs').readFileSync(web+'scene.js','utf8')+'\nForestScene',{
  Forest:F,ForestSurfaces:require(web+'surfaces'),document:{createElement:()=>createCanvas(1,1)}
 });
 const s=creek(),q=W.brookStone(s),canvas=createCanvas(600,700),ctx=canvas.getContext('2d');
 const scene=Object.assign(Object.create(Scene.prototype),{ctx,w:390,h:624,assets:{terrain:createCanvas(1024,512)}});
 s.environment.calendar.start=0;s.environment.climate='C02';s.worldTick=3*E.SEASON_LEN+150;
 const draw=(t)=>{
  ctx.resetTransform();ctx.clearRect(0,0,600,700);ctx.translate(260-q.x*390,45-q.y*624);
  scene.brook(s,null,s.worldTick+t);return canvas.toBuffer('image/png');
 };
 const first=draw(.2),ice=scene.brookTile.frost;
 assert.ok(ice);assert.ok(first.equals(draw(1.7)));assert.equal(scene.brookTile.frost,ice);
 s.worldTick=4*E.SEASON_LEN+300;
 assert.ok(!first.equals(draw(.2)));assert.ok(!draw(.2).equals(draw(1.7)));
});

test('a frozen creek gives a direct route and a first meadow visit without buying stones, until spring',()=>{
 const s=creek(),p=s.individuals[0],S=F.Space;
 s.environment.calendar.start=0;s.environment.climate='C02';
 const winter=3*E.SEASON_LEN;
 s.worldTick=winter+89;W.updateIce(s);
 assert.equal(F.regionUnlock(s,'meadow').bridge,'new');
 assert.equal(W.streamIceEntry(s),false);
 const q=W.streamGeometry(s).main.reduce((a,b)=>Math.abs(a.x-1.6)<Math.abs(b.x-1.6)?a:b);
 const from={x:q.x,y:q.y-.115},to={x:q.x,y:q.y+.115};
 assert.ok(!S.walkable(s,q,p.id));
 s.worldTick++;const balance=s.sunlight.balance;
 assert.equal(F.regionUnlock(s,'meadow').iceTrail,true);
 F.unlockArea(s,'meadow');
 assert.equal(s.sunlight.balance,balance);
 assert.equal(W.streamCrossings(s).length,0);
 Object.assign(p,from);
 assert.equal(S.route(s,p,to,p.id).length,1);
 let onIce=false;
 for(let n=0;n<25&&S.distance(p,to)>1e-6;n++){
  S.travel(s,p,to);s.worldTick++;
  if(W.inStream(s,p))onIce=true;
 }
 assert.ok(onIce&&S.distance(p,to)<1e-6);
 assert.ok(S.segment(s,p,from,p.id));
 s.worldTick=4*E.SEASON_LEN-1;Object.assign(p,{x:q.x,y:q.y});
 const saved=F.valid(F.migrate(F.clone(s))),friend=saved.individuals[0];
 assert.ok(W.inStream(saved,friend));
 F.step(saved);
 assert.equal(W.streamIceEntry(saved),false);
 assert.ok(!W.inStream(saved,friend)&&friend.motion.distance>0&&friend.motion.distance<=.20);
 assert.ok(!S.segment(saved,from,to,friend.id));
 assert.equal(W.streamCrossings(saved).length,0);
 F.valid(saved);
});

test('creek ice shortcuts follow the creek even when the lake stays open, and respect a flood closure',()=>{
 const s=meadow(),p=s.individuals[0],S=F.Space;
 s.environment.calendar.start=0;s.environment.climate='C04';
 const from={x:1,y:2.31},to={x:1,y:2.54};
 s.worldTick=3*E.SEASON_LEN+89;W.updateIce(s);
 assert.ok(!S.segment(s,from,to,p.id));
 assert.notEqual(S.route(s,from,to,p.id)?.length,1);
 s.worldTick++;
 assert.ok(!W.iceEntry(s)&&W.streamIceEntry(s));
 assert.equal(S.route(s,from,to,p.id).length,1);
 s.world.streamWater={rise:1,closed:true};
 assert.ok(!W.streamIceEntry(s)&&!S.segment(s,from,to,p.id));
 delete s.world.streamWater;
 s.worldTick=4*E.SEASON_LEN;
 assert.ok(!W.streamIceEntry(s)&&!S.segment(s,from,to,p.id));
 assert.ok(S.route(s,from,to,p.id)?.length>1);
});
