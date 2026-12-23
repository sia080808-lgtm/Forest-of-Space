'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const F=require('../../app/src/main/assets/web/engine');
const Traits=require('../../app/src/main/assets/web/traits');
const Today=require('../../app/src/main/assets/web/today');

function garden(points=5){
 const s=F.create(0,2);
 s.started=true;s.worldTick=100;s.environment.tutorialDone=true;s.recruitment.nextAttempt=1e8;
 Object.assign(s.weather,{wind:5,kind:'sun',remaining:200});
 const a=s.individuals[0];
 Object.assign(a,{x:.45,y:.04,B:58,nutrition:65,energy:85,mood:90,personality:{version:1,a:-1,e:-1,c:0}});
 const b={...F.clone(a),id:'buddy',name:'친구',x:.59,personality:{version:1,a:1,e:1,c:0}};
 s.individuals.push(b);
 s.objects.friendships={[F.Objects.pairKey(a,b)]:{ids:[a.id,b.id].sort(),points,today:1,day:0,last:90}};
 for(const p of [a,b]){
  p.stroll={x:p.x,y:.25,ordinaryDistance:0,since:s.worldTick,deadline:s.worldTick+90,linger:14};
  p.nextObjectChoice=s.worldTick+5;
 }
 F.valid(s);
 return s;
}
function offer(s,roll=0,held=null,busy=new Set()){
 F.Hangouts.accompany(s,held,busy,()=>roll,Traits);
}
function walk(s){
 const [a]=s.individuals;
 for(let i=0;i<64&&!a.recentWalks?.length;i++){
  F.stepWallpaper(s,true);
  F.valid(s);
 }
}

test('가까운 친구끼리 실제로 동행한 뒤 끝까지 걸은 산책만 저장한다',()=>{
 let s=garden();
 offer(s);
 const [a,b]=s.individuals;
 assert.equal(a.stroll.walkMate,b.id);
 assert.equal(b.stroll.walkMate,a.id);
 assert.ok(F.Space.distance(a.stroll,b.stroll)>.1);
 F.step(s);
 assert.equal(a.stroll.together,1);
 assert.equal(a.recentWalks,undefined);
 assert.match(Today.collect(s).now.text,/나란히 걸어요/);
 s=F.migrate(JSON.parse(JSON.stringify(s)));
 walk(s);
 const [p,q]=s.individuals;
 assert.equal(p.recentWalks[0].walkMate,q.id);
 assert.match(Traits.walkSummary(p,s.individuals),/1번은 친구와 함께/);
 assert.equal(s.events.filter(e=>e.type==='trail'&&e.companion).length,1);
 assert.equal(F.Objects.affinity(s,p,q),5);
 const copy=F.migrate(JSON.parse(JSON.stringify(s)));
 assert.deepEqual(copy.individuals[0].recentWalks,p.recentWalks);
 const row=copy.individuals[0].recentWalks[0];
 row.walkMate=p.id;
 assert.throws(()=>F.valid(copy),/산책 습관/);
 row.walkMate=q.id;row.stop.y=Infinity;
 assert.throws(()=>F.valid(copy),/산책 습관/);
});

test('동행한 친구의 단골 자리를 찾아가 휴식 동작을 닮되 타고난 성격은 남긴다',()=>{
 const s=garden(),[a,b]=s.individuals;
 const row={phase:'morning',distance:.3,stay:14,walkMate:b.id,stop:{x:.45,y:.25}};
 Object.assign(a,{x:.5,y:.5});delete b.stroll;b.hangout={favorite:'rock'};b.nextObjectChoice=180;
 a.recentWalks=[row];offer(s);
 assert.equal(a.stroll.learnedFrom,undefined);
 a.recentWalks.push(F.clone(row));offer(s);
 assert.equal(a.stroll.learnedFrom,b.id);
 assert.ok(F.Space.distance(a.stroll,F.Objects.patch(s,'rock'))<=.18);
 assert.equal(Traits.walkStyle(a),'sit');
 for(let i=0;i<50&&a.stroll?.arrivedAt==null;i++)F.step(s);
 assert.equal(F.Objects.strollPose(s,a,a.stroll.arrivedAt+5).pose,'look');
 for(let i=0;i<20&&a.recentWalks.length===2;i++)F.step(s);
 assert.equal(a.recentWalks.at(-1).learnedFrom,b.id);
 assert.match(Traits.walkSummary(a,s.individuals),/친구의 산책 버릇/);
 assert.equal(Traits.walkStyle(a),'sit');
 F.valid(s);
});

test('돌봄과 조작 및 기존 이동이 먼저이며, 중단된 동행은 습관으로 남지 않는다',()=>{
 for(const cause of ['stranger','held','busy','thirst','board','tired','after','bad weather','skip']){
  const s=garden(cause==='stranger'?1:5),[a,b]=s.individuals;
  if(cause==='thirst')b.B=4;
  if(cause==='board')b.stroll.board={};
  if(cause==='tired')a.energy=20;
  if(cause==='after')a.stroll.since=b.stroll.since=90;
  if(cause==='bad weather')s.weather.wind=60;
  const before=JSON.stringify(s);
  offer(s,cause==='skip'?.99:0,cause==='held'?b.id:null,new Set(cause==='busy'?[a.id]:[]));
  assert.equal(JSON.stringify(s),before,cause);
 }
 const s=garden(),[a,b]=s.individuals;
 offer(s);F.step(s);
 b.B=4;F.step(s);
 assert.equal(b.stroll?.walkMate,undefined);
 walk(s);
 assert.equal(a.recentWalks[0].walkMate,undefined);
 assert.equal(s.events.filter(e=>e.type==='trail'&&e.companion).length,0);
});

test('기존 친밀도 산책도 완주한 횟수와 최근 한 자리만 기억해 산책 계획에 반영한다',()=>{
 const s=garden(6),[a,b]=s.individuals;
 const pair=s.objects.friendships[F.Objects.pairKey(a,b)];
 s.worldTick=310;
 for(const p of [a,b]){
  delete p.stroll;
  p.y=.78;p.nextObjectChoice=370;
 }
 const friends=require('../../app/src/main/assets/web/friendship');
 const rolls=[0,.99];
 assert.equal(friends.prepare(s,null,()=>rolls.shift()??.99).size,2);
 assert.equal(pair.sharedWalk,undefined);
 friends.tick(s);
 for(let i=0;i<40&&friends.busy(s,a.id);i++)F.step(s);
 const memory=s.objects.friendships[F.Objects.pairKey(a,b)].sharedWalk;
 assert.equal(memory.count,1);
 assert.equal(memory.tick,s.worldTick);
 const copy=F.migrate(JSON.parse(JSON.stringify(s)));
 const record=copy.objects.friendships[F.Objects.pairKey(a,b)];
 assert.deepEqual(record.sharedWalk,memory);
 record.sharedWalk.count=3;
 assert.throws(()=>F.valid(copy),/친밀도/);
});

test('닫힌 지역에서 함께 걸은 기록은 저장되지만 다시 열기 전에는 그곳으로 가지 않는다',()=>{
 const s=garden(6),[a,b]=s.individuals;
 const stop={x:.5,y:F.World.SOUTH_SCROLL_END-.2};
 a.recentWalks=[{phase:'morning',distance:.3,stay:14,walkMate:b.id,stop}];
 const pair=s.objects.friendships[F.Objects.pairKey(a,b)];
 pair.sharedWalk={...stop,count:2,tick:s.worldTick};
 const reloaded=F.migrate(JSON.parse(JSON.stringify(s)));
 const before=F.clone(reloaded.individuals[0].stroll);
 delete reloaded.individuals[1].stroll;
 offer(reloaded);
 assert.deepEqual(reloaded.individuals[0].stroll,before);
 pair.sharedWalk.y=F.World.SOUTH_SCROLL_END+.1;
 assert.throws(()=>F.valid(s));
});
