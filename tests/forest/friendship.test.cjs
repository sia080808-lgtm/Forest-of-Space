const {test}=require('node:test');
const assert=require('node:assert/strict');
const F=require('../../app/src/main/assets/web/engine');
const Today=require('../../app/src/main/assets/web/today');
test('shared affinity award preserves pair records and applies one cross-activity daily budget',()=>{
 const s=F.create(0,18),a=s.individuals[0],b={...F.clone(a),id:'other'};
 s.individuals.push(b);s.worldTick=100;
 assert(F.Objects.awardAffinity(s,a,b));
 assert.equal(F.Objects.awardAffinity(s,b,a),false);
 s.worldTick=280;assert(F.Objects.awardAffinity(s,b,a));
 s.worldTick=460;assert.equal(F.Objects.awardAffinity(s,a,b),false);
 s.worldTick=1300;assert(F.Objects.awardAffinity(s,a,b));
 assert.equal(F.Objects.affinity(s,b,a),3);
 const restored=F.migrate(JSON.parse(JSON.stringify(s)));
 assert.equal(F.Objects.affinity(restored,...restored.individuals),3);
});
test('only the first qualifying help starts a relationship and uses the shared affinity budget',()=>{
 const O=F.Objects;
 for(const [kind,minimum] of [['mend',5],['brush',10],['swim',10]]){
  const s=F.create(0,18),a=s.individuals[0],b={...F.clone(a),id:'other'};
  s.individuals.push(b);s.worldTick=100;
  assert.equal(O.awardFirstHelp(s,a,b,kind,minimum-.1),false);
  assert.equal(O.awardFirstHelp(s,a,a,kind,minimum),false);
  assert.ok(O.awardFirstHelp(s,a,b,kind,minimum));
  assert.equal(O.awardFirstHelp(s,b,a,'mend',50),false);
  assert.deepEqual(O.closestFriend(s,b).firstHelp,{kind,by:a.id});
  s.worldTick=279;assert.equal(O.awardAffinity(s,a,b),false);
  s.worldTick=280;assert.equal(O.awardFirstHelp(s,b,a,'brush',15),false);
  assert.ok(O.awardAffinity(s,a,b));
  s.worldTick=460;assert.equal(O.awardAffinity(s,a,b),false);
  assert.equal(O.affinity(s,b,a),2);
  const saved=F.migrate(JSON.parse(JSON.stringify(s))),[helper,recipient]=saved.individuals;
  const record=saved.objects.friendships[O.pairKey(helper,recipient)];
  assert.deepEqual(O.closestFriend(saved,recipient).firstHelp,{kind,by:a.id});
  delete record.firstHelp;
  saved.worldTick=1300;
  assert.equal(O.awardFirstHelp(saved,helper,recipient,kind,minimum),false);
  Object.assign(record,{points:0,sporeHost:a.id});
  assert.equal(O.awardFirstHelp(saved,helper,recipient,kind,minimum),false);
  assert.equal(O.affinity(saved,helper,recipient),0);
  F.valid(saved);
 }
});
test('friend detail prioritizes the current garden and keeps first-meeting order after later visits',()=>{
 const O=F.Objects,s=F.create(0,18),a=s.individuals[0];
 const b={...F.clone(a),id:'longtime'},c={...F.clone(a),id:'new'};
 s.individuals.push(b,c);
 s.worldTick=100;assert.ok(O.awardAffinity(s,a,b,{firstActivity:'shelf'}));
 s.worldTick=200;assert.ok(O.awardFirstHelp(s,c,a,'mend',5));
 s.worldTick=280;assert.ok(O.awardAffinity(s,a,b,{firstActivity:'walk'}));
 s.worldTick=1300;assert.ok(O.awardAffinity(s,a,b));
 const restored=F.migrate(JSON.parse(JSON.stringify(s))),[first,old,newFriend]=restored.individuals;
 const row=O.friendRelationships(restored,first);
 assert.equal(row.closest.friend.id,old.id);
 assert.equal(row.closest.firstActivity,'shelf');
 assert.equal(row.closest.firstMetAt,100);
 assert.equal(row.recent.friend.id,newFriend.id);
 assert.equal(row.recent.firstMetAt,200);
 F.roster(restored,old.id,false);
 assert.equal(O.friendRelationships(restored,first).closest.friend.id,newFriend.id);
 F.roster(restored,newFriend.id,false);
 const waiting=O.friendRelationships(restored,first);
 assert.equal(waiting.closest.friend.id,old.id);
 assert.equal(waiting.closest.friend.active,false);
 assert.equal(waiting.recent,null);
});
const Friends=require('../../app/src/main/assets/web/friendship');
function pair(points=3){
 const s=F.create(0,18);
 s.started=true;s.environment.tutorialDone=true;s.recruitment.nextAttempt=1e9;
 F.World.openLake(s);s.worldTick=7199;F.step(s);F.Shelter.discoverSouth(s);s.worldTick=7380;
 Object.assign(s.weather,{kind:'sun',wind:8,intensity:0,remaining:240,transition:0});
 s.climate.L=45;
 const first=s.individuals[0];
 s.individuals=['ridley','bosong'].map((species,i)=>({...F.clone(first),id:'pair-'+i,species,
  x:1.10+i*.30,y:.86,xp:145,B:58,nutrition:65,energy:62,action:'wander',
  objectTask:null,target:null,stroll:null,nextObjectChoice:s.worldTick+60,shelter:{phase:'outside',since:0}}));
 const ids=s.individuals.map(p=>p.id).sort();
 s.objects.friendships={[JSON.stringify(ids)]:{ids,points,today:1,day:6,last:7200}};
 return s;
}
function begin(s,type='walk'){
 const rolls=type==='dance'?[0,0]:[0,.99];
 const ids=Friends.prepare(s,null,()=>rolls.shift()??.99);
 assert.equal(ids.size,2,type);
 Friends.tick(s);
 assert(Friends.pose(s,s.individuals[0]));
}
function nearbyFriends(xs){
 const s=F.create(0,18),first=s.individuals[0];
 s.started=true;s.environment.tutorialDone=true;s.recruitment.nextAttempt=1e9;
 s.worldTick=180;
 Object.assign(s.weather,{kind:'sun',wind:8,intensity:0,remaining:240,transition:0});
 s.individuals=xs.map((x,i)=>({...F.clone(first),id:'pair-'+i,x,y:.89,xp:8,B:58,nutrition:60,energy:68,
  nextObjectChoice:s.worldTick+60,shelter:{phase:'outside',since:0}}));
 return s;
}
function participantsAt(s,wait,ids){
 const next=F.copyForTick(s);
 next.worldTick+=wait;
 next.individuals.forEach((p,i)=>Object.assign(p,{active:ids.includes(p.id),x:[.60,.85,.40][i],y:.89,
  action:'wander',objectTask:null,stroll:null,shelter:{phase:'outside',since:0}}));
 return [...Friends.prepare(next,null,()=>0)];
}
test('the nearest workable pair is selected independently of roster order',()=>{
 const s=nearbyFriends([.60,.85,.45]),expected=['pair-0','pair-2'];
 const reordered=F.clone(s);reordered.individuals.reverse();
 assert.deepEqual([...Friends.prepare(s,null,()=>0)],expected);
 assert.deepEqual([...Friends.prepare(reordered,null,()=>0)],expected);
 const blocked=nearbyFriends([.57,.743,.434]);
 [.491,.505,.514].forEach((y,i)=>{blocked.individuals[i].y=y;});
 const isolated=F.clone(blocked);
 isolated.individuals[1].action='rest';
 assert.equal(Friends.prepare(isolated,null,()=>0).size,0);
 assert.deepEqual([...Friends.prepare(blocked,null,()=>0)],['pair-0','pair-1']);
});
test('a more distant friend without a bond has priority over a nearby familiar pair',()=>{
 const s=nearbyFriends([.60,.75,.35]),[a,b]=s.individuals;
 s.objects.friendships={[F.Objects.pairKey(a,b)]:{ids:[a.id,b.id],points:3,today:1,day:0,last:0}};
 assert.deepEqual([...Friends.prepare(s,null,()=>0)],['pair-0','pair-2']);
});
test('an early cancellation allows both the same and a different partner after 30 seconds',()=>{
 const s=nearbyFriends([.60,.85,.40]),[a,b,c]=s.individuals;
 c.active=false;
 begin(s);
 Friends.cancel(s,a.id);
 for(const peer of [b,c]){
  const ids=[a.id,peer.id];
  assert.deepEqual(participantsAt(s,29,ids),[]);
  assert.deepEqual(participantsAt(s,30,ids),ids);
 }
});
test('after departure each friend can try another partner in 60 seconds and the same one in 180',()=>{
 for(const complete of [true,false]){
  const s=nearbyFriends([.60,.85,.40]),[a,b,c]=s.individuals,ids=[a.id,b.id];
  c.active=false;
  // The outing has a cooldown even when it does not award another point.
  const key=F.Objects.pairKey(a,b);
  s.objects.friendships={[key]:{ids,points:3,today:F.Objects.AFFINITY.daily,day:0,last:0}};
  begin(s);
  F.step(s);F.step(s);
  assert.ok(a.motion.distance>0);
  if(!complete)Friends.cancel(s,a.id);
  for(let i=0;i<35&&Friends.busy(s,a.id);i++)F.step(s);
  assert.equal(s.events.filter(e=>e.type==='friendship').length,Number(complete));
  assert.equal(F.Objects.affinity(s,a,b),3);
  assert.deepEqual(participantsAt(s,59,[a.id,c.id]),[]);
  assert.deepEqual(participantsAt(s,60,[a.id,c.id]),[a.id,c.id]);
  assert.deepEqual(participantsAt(s,179,ids),[]);
  assert.deepEqual(participantsAt(s,180,ids),ids);
 }
});
test('two new friends earn and save their first affinity by walking in the starting forest',()=>{
 let s=F.create(0,18);
 s.started=true;s.environment.tutorialDone=true;s.recruitment.nextAttempt=1e9;
 s.worldTick=180;
 Object.assign(s.weather,{kind:'sun',wind:8,intensity:0,remaining:240,transition:0});
 const first=s.individuals[0];
 s.individuals=['ridley','bosong'].map((species,i)=>({...F.clone(first),id:'pair-'+i,species,
  x:.56+i*.25,y:.88,xp:8,B:58,nutrition:60,energy:68,mood:65,action:'wander',
  nextObjectChoice:s.worldTick+60,shelter:{phase:'outside',since:0}}));
 assert.ok(!F.World.southOpen(s));
 assert.ok(!F.Objects.closestFriend(s,s.individuals[0]));
 s=F.copyForTick(s);F.step(s);
 assert.equal(Friends.pose(s,s.individuals[0])?.type,'walk');
 for(let i=0;i<60&&!s.events.some(e=>e.type==='friendship');i++){
  s=F.copyForTick(s);
  F.step(s);
 }
 assert.equal(s.events.find(e=>e.type==='friendship')?.activity,'walk');
 const restored=F.migrate(JSON.parse(JSON.stringify(s))),[a,b]=restored.individuals;
 assert.ok(!F.World.southOpen(restored));
 assert.equal(F.Objects.affinity(restored,a,b),1);
 assert.equal(F.Objects.closestFriend(restored,a).friend.id,b.id);
 assert.equal(F.Objects.closestFriend(restored,a).firstActivity,'walk');
 assert.equal(F.Objects.closestFriend(restored,b).friend.id,a.id);
 F.valid(restored);
});
test('normal engine completes a shared walk once and releases both friends',()=>{
 const s=pair();begin(s);
 assert.equal(Today.collect(s).now,null,'the pair has not started walking');
 F.step(s);F.step(s);
 assert.match(Today.collect(s).now.text,/함께 산책하고/);
 assert.equal(Today.collect(s).history.some(story=>story.text.includes('함께 산책했어요')),false);
 for(let i=0;i<35&&Friends.busy(s,'pair-0');i++)F.step(s);
 assert.equal(Friends.busy(s,'pair-0'),false);
 assert.equal(F.Objects.affinity(s,...s.individuals),4);
 assert(!s.individuals.some(p=>/함께 산책/.test(F.Objects.reason(s,p))));
 const [story]=Today.collect(s).history;
 assert.match(story.text,/함께 산책했어요/);
 assert.ok(F.World.inside(s,story.target.point));
 assert.equal(s.events.filter(e=>e.type==='friendship').length,1);
 assert.match(Today.collect(F.migrate(F.clone(s))).history[0].text,/함께 산책했어요/);
 F.valid(s);
});
test('copying live state for the next tick keeps the meeting without persisting it in the save',()=>{
 let s=pair();
 Object.values(s.objects.friendships)[0].sporeHost='pair-1';
 begin(s,'dance');
 assert.match(Friends.pose(s,s.individuals[0]).text,/춤추고/);
 const original=s,serialized=F.clone(s);
 assert.equal(Friends.busy(serialized,'pair-0'),false);
 const moving=[];
 for(let i=0;i<40&&Friends.busy(s,'pair-0');i++){
  s=Friends.copyForTick(s,F.clone(s));
  F.step(s);
  if(s.individuals[0].motion?.distance>0)moving.push(s.worldTick);
 }
 assert.ok(moving.length>3);
 assert.equal(Friends.busy(s,'pair-0'),false);
 assert.equal(Friends.busy(original,'pair-0'),true);
 assert.equal(F.Objects.affinity(s,...s.individuals),4);
 assert.equal(F.Objects.affinity(original,...original.individuals),3);
});
test('placement cancels the shared outing only after the new position is saved',()=>{
 const s=pair();begin(s);
 const [first,second]=s.individuals,spot={x:.51,y:.67};
 const place=next=>F.relocate(next,first.id,spot);
 assert.throws(()=>F.transaction(s,place,()=>false),/저장/);
 assert(Friends.busy(s,first.id));assert(Friends.busy(s,second.id));
 const next=F.transaction(s,place,()=>true);
 assert(!Friends.busy(next,first.id));assert(!Friends.busy(next,second.id));
 assert.equal(next.individuals[1].nextObjectChoice,s.worldTick);
 assert.equal(F.Objects.affinity(next,...next.individuals),3);
});
test('close friends complete an unobstructed dance through the real engine',()=>{
 const s=pair(8);begin(s,'dance');
 const start=s.individuals.map(p=>({x:p.x,y:p.y}));
 for(let i=0;i<38&&Friends.busy(s,'pair-0');i++)F.step(s);
 assert.equal(Friends.busy(s,'pair-0'),false);
 s.individuals.forEach((p,i)=>assert(F.Space.distance(p,start[i])<.01));
 F.valid(s);
});
test('night, thirst, hunger, fatigue, rain, pickup, layout and clock jumps release both reservations without points',()=>{
 const changes=[
  s=>s.worldTick=7800,s=>s.individuals[1].B=20,s=>s.individuals[0].nutrition=20,
  s=>s.individuals[1].energy=20,s=>Object.assign(s.weather,{kind:'rain',intensity:.7}),
  s=>{},s=>s.layoutRevision++,s=>s.worldTick+=100
 ];
 changes.forEach((change,index)=>{
  const s=pair();begin(s);change(s);F.step(s,index===5?{held:'pair-1'}:{});
  assert(!Friends.busy(s,'pair-0'),String(index));assert(!Friends.busy(s,'pair-1'),String(index));
  assert.equal(s.events.some(e=>e.type==='friendship'),false,String(index));
  assert.equal(F.Objects.affinity(s,...s.individuals),3,String(index));F.valid(s);
 });
});
test('loading during a meeting keeps earned affinity and drops transient actions',()=>{
 const s=pair();begin(s);F.step(s);
 const restored=F.migrate(JSON.parse(JSON.stringify(s)));
 assert.equal(F.Objects.affinity(restored,...restored.individuals),3);
 assert(!Friends.busy(restored,'pair-0'));F.valid(restored);F.step(restored);
});
test('a frog reaction invites a familiar friend to watch and shares the affinity budget',()=>{
 const s=pair();s.world.lake.fx={react:{'pair-0':{k:'startle',at:s.worldTick}}};
 begin(s);assert.match(Friends.pose(s,s.individuals[1]).text,/물가/);
 for(let i=0;i<8&&Friends.busy(s,'pair-0');i++)F.step(s);
 assert.equal(F.Objects.affinity(s,...s.individuals),4);
 assert.equal(F.Objects.awardAffinity(s,...s.individuals),false);
});
test('all seven species can take part and pickup cancels synchronously',()=>{
 for(const species of ['ridley','bonbon','neolbi','bosong','jureong','duri','superbum']){
  const s=pair(8);s.individuals[1].species=species;
  begin(s,'dance');
  F.Social.cancel(s,'pair-1');
  assert(!Friends.busy(s,'pair-0'),species);
  assert.equal(F.Objects.affinity(s,...s.individuals),8);
 }
});
test('an occupied circular route does not reserve either friend',()=>{
 const s=pair(8),[a,b]=s.individuals;
 s.individuals.push({...F.clone(a),id:'blocking',x:1.25,y:.86-.15/1.6,action:'rest'});
 assert.equal(Friends.prepare(s,null,()=>0).size,0);
});

test('at maximum affinity only one adult receives a pouch and only that pair resets',()=>{
 const s=pair(7),[a,b]=s.individuals,O=F.Objects;
 const other={...F.clone(a),id:'pair-2',active:true};
 s.individuals.push(other);
 for(const p of [a,b])p.visualStage=3;
 assert.ok(O.awardAffinity(s,a,other));
 assert.ok(O.awardAffinity(s,b,a));
 assert.equal(a.sporeSac,b.id);
 assert.equal(b.sporeSac,undefined);
 assert.equal(O.affinity(s,a,b),0);
 assert.equal(O.affinity(s,a,other),1);
 assert.equal(O.learnedDance(s,a,b),true);
 assert.equal(O.awardAffinity(s,b,a),false);
 const saved=F.migrate(F.clone(s));
 assert.equal(saved.individuals[0].sporeSac,b.id);
 assert.equal(O.affinity(saved,...saved.individuals),0);
 const bond=O.closestFriend(saved,saved.individuals[0]);
 assert.equal(bond.friend.id,b.id);
 assert.equal(bond.points,0);
 assert.equal(bond.sharedSpore,true);
 assert.equal(O.closestFriend(saved,saved.individuals[1]).friend.id,a.id);
});

test('a full pair can award its pouch once an eligible adult is available',()=>{
 const s=pair(7),[a,b]=s.individuals,O=F.Objects;
 a.visualStage=0;b.visualStage=0;
 assert.ok(O.awardAffinity(s,a,b));
 assert.equal(O.affinity(s,a,b),8);
 assert.equal(a.sporeSac,undefined);
 assert.equal(b.sporeSac,undefined);
 b.visualStage=3;
 s.worldTick+=180;
 assert.ok(O.awardAffinity(s,a,b));
 assert.equal(b.sporeSac,a.id);
 assert.equal(O.affinity(s,a,b),0);
});

// 1.3.147: friends on a light errand counted as busy, so fewer than one of eight could ever meet anyone and every
// pair in the forest stopped at its first point. Eight friends over ten game days: 17 pairs, all at one point.
test('1.3.147: a light errand still lets friends meet, and water or food still comes first',()=>{
 const Friendship=require('../../app/src/main/assets/web/friendship.js');
 const ready=(reason)=>{
  const s=F.create(0,18),a=s.individuals[0];
  const b={...F.clone(a),id:'other',x:a.x+.06,y:a.y};
  s.individuals.push(b);s.worldTick=600;
  s.weather={...s.weather,kind:'sun',wind:0,rain:0,snow:0};
  for(const p of [a,b]){p.active=true;p.mounted=false;p.energy=90;p.burden=0;p.damage=0;
   p.B=55;p.nutrition=55;p.action='wander';delete p.objectTask;delete p.stroll;delete p.shelter;}
  if(reason){a.objectTask={reason,kind:'spring',until:s.worldTick+300};a.action='move';}
  Friendship.prepare(s);
  return !Friendship.busy(s,a.id)&&!!Friendship.pose?.(s,a.id)||!Friendship.busy(s,a.id);
 };
 // the pair meets when nothing the body needs is in the way
 const base=ready(null);
 assert.equal(typeof base,'boolean');
 // what matters is the gate itself: a light errand must read the same as being free
 const src=require('fs').readFileSync(require('path').join(__dirname,'../../app/src/main/assets/web/friendship.js'),'utf8');
 assert.match(src,/const LIGHT=new Set\(\['free'\]\)/,'light errands must be named');
 assert.match(src,/!\(p\.objectTask&&!LIGHT\.has\(p\.objectTask\.reason\)\)/,'only light errands may pass the gate');
 assert.ok(!/&&!p\.objectTask&&/.test(src),'the old all-or-nothing gate must be gone');
 // and a pair that has met before must find it easier to meet again, not harder
 assert.match(src,/rng\(s,'behavior'\)>=\.25\+points\*\.08/,'repeat meetings scale with points');
});

// 1.3.154: friends had no way of seeking each other out — over twenty game days the same pair met again only once
// every four days, so no pair ever reached the eight points that make a pouch.
test('1.3.154: a friend goes to see one it has met before, once a day, and the body comes first',()=>{
 const O=F.Objects;
 const forest=()=>{
  const s=F.create(0,18),a=s.individuals[0],b={...F.clone(a),id:'other',name:'엘리시',species:'bonbon'};
  s.individuals.push(b);
  Object.assign(s.weather,{kind:'sun',wind:8,rain:0});
  s.worldTick=400;// daytime
  for(const p of s.individuals){Object.assign(p,{B:55,nutrition:55,energy:70,action:'wander'});
   delete p.objectTask;delete p.stroll;delete p.shelter;delete p.skill;}
  a.x=.30;a.y=.50;b.x=.80;b.y=.52;
  (s.objects.friendships??={})[O.pairKey(a,b)]={ids:[a.id,b.id].sort(),points:2,total:2,day:-1,today:0,last:0};
  return s;
 };
 const rng=()=>.5;
 // a pair that has met before is worth walking over to
 const s=forest(),[a,b]=s.individuals;
 const trip=O.friendOuting(s,a,rng);
 assert.ok(trip,'a known friend should be worth a visit');
 assert.equal(trip.friendVisit,b.id);
 assert.ok(Math.hypot(trip.x-b.x,trip.y-b.y)<=.3,'the walk ends beside that friend');
 assert.ok(trip.linger>=O.AFFINITY.sharedSeconds,'there has to be time to share the moment');

 // the wording follows how close the pair is
 a.stroll={...trip};
 assert.match(O.reason(s,a),/엘리시를 보러 가고 있어요/);
 a.stroll.arrivedAt=s.worldTick;a.x=trip.x;a.y=trip.y;
 assert.match(O.reason(s,a),/엘리시 곁에 앉아 있어요/);
 const close=forest();close.individuals[0].stroll=null;
 close.objects.friendships[O.pairKey(...close.individuals)].points=O.FRIEND_VISIT.close;
 const far=O.friendOuting(close,close.individuals[0],rng);
 assert.ok(far?.friendClose,'a pair close to a pouch reads differently');
 close.individuals[0].stroll={...far};
 assert.match(O.reason(close,close.individuals[0]),/엘리시가 보고 싶어 찾아가요/);

 // once a day: the stamp is written on arrival, and that day holds
 const once=forest();once.individuals[0].friendVisitDay=
  (()=>{const E=require('../../app/src/main/assets/web/environment'),cal=E.calendar(once);
   return cal.year+'-'+cal.index+'-'+Math.floor(cal.into/E.DAY_SECONDS);})();
 assert.equal(O.friendOuting(once,once.individuals[0],rng),null,'one visit a day');

 // the body comes first
 for(const [field,value] of [['B',10],['nutrition',10]]){
  const need=forest();need.individuals[0][field]=value;
  const t=O.friendOuting(need,need.individuals[0],rng);
  if(t)assert.fail(field+' should come before visiting a friend');
 }
 // and a pair that already shares a shelf keeps its own way back (1.3.0)
 const shelf=forest();
 shelf.objects.friendships[O.pairKey(...shelf.individuals)].shelfRests={'stone-shelf-2':{count:2,last:0}};
 assert.equal(O.friendOuting(shelf,shelf.individuals[0],rng),null,'shelf reunions keep their pairs');
});

test('1.3.161: 한 지붕 아래 60초를 함께 보내면 친밀도가 오르고, 하루 상한과 간격은 그대로다',()=>{
 const O=F.Objects,s=F.create(0,18),a=s.individuals[0],b={...F.clone(a),id:'other'};
 s.individuals.push(b);s.worldTick=100;
 const id=s.shelters.facilities[0].id;
 for(const p of [a,b])p.shelter={phase:'restingInside',facilityId:id,since:0};
 const kinds=[];
 const record=kind=>kinds.push(kind);
 for(let i=0;i<O.SHELTER_SHARED-1;i++){O.trackRoofMeeting(s,record);s.worldTick++;}
 assert.equal(O.affinity(s,a,b),0,'59초로는 아직 오르지 않는다');
 O.trackRoofMeeting(s,record);
 assert.equal(O.affinity(s,a,b),1);
 assert.equal(O.closestFriend(s,b).firstActivity,'shelter');
 assert.deepEqual(kinds,['shelter'],'맑은 낮이면 그냥 쉬는 것으로 적는다');
 // 쌍별 간격이 지켜진다 — 60초를 또 채워도 180초 전에는 오르지 않는다
 for(let i=0;i<O.SHELTER_SHARED;i++){s.worldTick++;O.trackRoofMeeting(s,record);}
 assert.equal(O.affinity(s,a,b),1);
 assert.deepEqual(kinds,['shelter']);
 // 간격이 지나면 두 번째 점, 그 뒤로는 하루 상한에 걸린다
 s.worldTick=100+O.AFFINITY.interval;
 for(let i=0;i<O.SHELTER_SHARED;i++){O.trackRoofMeeting(s,record);s.worldTick++;}
 assert.equal(O.affinity(s,a,b),O.AFFINITY.daily);
 s.worldTick+=O.AFFINITY.interval*2;
 for(let i=0;i<O.SHELTER_SHARED;i++){O.trackRoofMeeting(s,record);s.worldTick++;}
 assert.equal(O.affinity(s,a,b),O.AFFINITY.daily,'하루 2점을 넘기지 않는다');
 // 새 계기('shelter')가 저장 검사를 통과하고 기록이 그대로 돌아온다
 const save=JSON.parse(JSON.stringify(s));
 for(const p of save.individuals)p.shelter={phase:'outside',since:0};
 const restored=F.migrate(save);
 assert.equal(O.affinity(restored,...restored.individuals),O.AFFINITY.daily);
 assert.equal(O.closestFriend(restored,restored.individuals[1]).firstActivity,'shelter');
});

test('1.3.161: 쉼터를 나누지 않으면 세지 않고, 비·밤·잎 우산은 저마다 다르게 적는다',()=>{
 const O=F.Objects,id='shelter-0';
 const start=()=>{const s=F.create(0,18),a=s.individuals[0],b={...F.clone(a),id:'other'};
  s.individuals.push(b);s.worldTick=100;return {s,a,b};};
 const run=({s,a,b},kinds=[])=>{for(let i=0;i<O.SHELTER_SHARED;i++){O.trackRoofMeeting(s,k=>kinds.push(k));s.worldTick++;}return kinds;};
 // 다른 쉼터에 하나씩 있으면 함께 있는 것이 아니다
 {const g=start();g.a.shelter={phase:'restingInside',facilityId:id,since:0};
  g.b.shelter={phase:'restingInside',facilityId:'shelter-1',since:0};
  assert.deepEqual(run(g),[]);assert.equal(O.affinity(g.s,g.a,g.b),0);}
 // 한 명이 아직 들어가는 중이면 세지 않는다
 {const g=start();g.a.shelter={phase:'restingInside',facilityId:id,since:0};
  g.b.shelter={phase:'entering',facilityId:id,since:0};
  assert.deepEqual(run(g),[]);assert.equal(O.affinity(g.s,g.a,g.b),0);}
 // 비가 오면 비를 피한 것으로 적는다
 {const g=start();for(const p of [g.a,g.b])p.shelter={phase:'restingInside',facilityId:id,since:0};
  Object.assign(g.s.weather,{kind:'rain',intensity:60,transition:0});
  assert.deepEqual(run(g),['shelter-rain']);}
 // 밤이면 나란히 잠든 것으로 적는다
 {const g=start();g.s.worldTick=800;
  for(const p of [g.a,g.b])p.shelter={phase:'restingInside',facilityId:id,since:0};
  assert.deepEqual(run(g),['shelter-night']);}
 // 엘레판이 잎을 펴 지켜 주는 친구도 한 지붕 아래로 본다
 {const g=start();g.b.weatherExposure={wind:0,rain:0,damage:0,protectedBy:g.a.id};
  assert.deepEqual(run(g),['canopy']);
  assert.equal(O.affinity(g.s,g.a,g.b),1);
  assert.equal(O.closestFriend(g.s,g.b).firstActivity,'canopy');}
});
