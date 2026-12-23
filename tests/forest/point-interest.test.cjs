'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const F=require('../../app/src/main/assets/web/engine');
const Friends=require('../../app/src/main/assets/web/friendship');
const goal={x:.7,y:.38};
function forest(){
 const s=F.create(0,2),p=s.individuals[0];
 s.started=true;s.environment.tutorialDone=true;s.recruitment.nextAttempt=1e9;s.worldTick=10;
 Object.assign(s.weather,{kind:'sun',intensity:0,wind:5,remaining:200});
 Object.assign(p,{B:60,energy:80,nutrition:70,personality:{version:1,a:1,c:0,e:0}});
 return s;
}
test('빈 땅에 관심을 보인 친구는 직접 걸어서 다녀오고, 탭을 산책 습관으로 세지 않는다',()=>{
 const s=forest(),p=s.individuals[0];
 p.stroll={x:.3,y:.38,since:7,deadline:90,linger:20,ordinaryDistance:.1};
 p.walkPlan={tx:.3,ty:.38,at:9,legacy:false,pts:[{x:.3,y:.38}]};
 assert.equal(Friends.pointResponse(s,p,goal),'walk');
 const next=F.transaction(s,n=>Friends.visitPoint(n,n.individuals[0],goal),()=>true);
 const q=next.individuals[0];
 assert.equal(q.walkPlan,undefined);assert.equal(p.stroll.x,.3);
 assert.equal(q.x,p.x);assert.equal(q.y,p.y);
 assert.equal(Friends.pointResponse(next,q,{x:.32,y:.38}),'look');
 F.step(next);assert.ok(q.x>p.x&&q.x<goal.x);assert.ok(q.motion.distance<=F.Space.GU*1.15);
 const loaded=F.migrate(JSON.parse(JSON.stringify(next))),r=loaded.individuals[0];
 for(let i=0;i<10&&r.stroll;i++){F.step(loaded); F.valid(loaded);}
 assert.equal(r.x,goal.x);assert.equal(r.stroll,undefined);
 assert.equal(r.recentWalks,undefined);
});
test('조심스러운 친구나 가는 길이 막힌 친구는 보고만 있고 돌봄과 잠은 방해받지 않는다',()=>{
 const s=forest(),p=s.individuals[0];
 for(const trait of [{c:1},{e:-1},{a:-1}]){
  Object.assign(p.personality,{a:1,c:0,e:0},trait);
  const before=JSON.stringify(s);
  assert.equal(Friends.pointResponse(s,p,goal),'look');
  assert.equal(JSON.stringify(s),before);
 }
 p.personality.a=1;
 const friend={...F.clone(p),id:'other',x:.6};
 s.individuals.push(friend);
 assert.equal(Friends.pointResponse(s,p,goal),'look');
 s.individuals.pop();
 for(const field of [{B:20},{energy:33},{nutrition:20},{skill:{}},{mounted:true},{objectTask:{reason:'water'}},
   {sleepHere:true},{motion:{sky:{kind:'rainbow'}}},{stroll:{ordinaryDistance:.1,walkMate:'other'}},
   {stroll:{ordinaryDistance:.1,learnedFrom:'other'}},{stroll:{ordinaryDistance:0,board:{}}},{hangout:{visit:{}}},{active:false},{firstLife:{phase:'pending'}}]){
  assert.equal(Friends.pointResponse(s,{...p,...field},goal),null);
 }
 assert.equal(Friends.pointResponse(s,p,{x:NaN,y:0}),null);
 assert.equal(Friends.pointResponse(s,p,s.spring),null);
 assert.equal(Friends.pointResponse(s,null,goal),null);
 s.worldTick=850;assert.equal(Friends.pointResponse(s,p,goal),null);
});

test('스스로 찾아간 쉼 자리에서는 고개만 돌리고 피곤하면 쉬던 대로 쉰다',()=>{
 const s=forest(),p=s.individuals[0];
 Object.assign(p,{action:'rest',motion:{kind:'moss',tick:s.worldTick},
  objectTask:{kind:'moss',reason:'free',object:'moss',arrived:true}});
 const before=JSON.stringify(s);
 assert.equal(Friends.pointResponse(s,p,goal),'look');
 assert.equal(JSON.stringify(s),before);
 p.energy=35;
 assert.equal(Friends.pointResponse(s,p,goal),null);
 p.energy=70;p.objectTask.reason='energy';
 assert.equal(Friends.pointResponse(s,p,goal),null);
});
