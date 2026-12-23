'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const F=require('../../app/src/main/assets/web/engine.js');
const T=require('../../app/src/main/assets/web/traits.js');

function garden(){
 const s=F.create(0,2);
 s.started=true;s.environment.tutorialDone=true;s.recruitment.nextAttempt=1e9;s.worldTick=10;
 return s;
}
function tick(s){
 Object.assign(s.individuals[0],{B:60,energy:80,nutrition:70,mood:90,damage:0,burden:0,wetRecovery:false,leafRecovery:false});
 Object.assign(s.weather,{kind:'sun',intensity:0,wind:5,remaining:200});
 F.step(s);
}

test('같은 산책도 개체와 시간대에 따라 다르게 쉬고, 표정과 설명을 읽어도 상태는 바뀌지 않는다',()=>{
 const s=garden(),p=s.individuals[0];
 for(let i=0;i<180&&p.stroll?.arrivedAt==null;i++)tick(s);
 assert.ok(p.stroll.ordinaryDistance>0);
 const at=age=>F.Objects.strollPose(s,p,p.stroll.arrivedAt+age).pose;
 for(const [a,pose,label] of [[-1,'sit',/앉아/],[0,'sniff',/냄새/],[1,'look',/두리번/]]){
  p.personality={a,c:0,e:0};s.worldTick=p.stroll.arrivedAt+5;
  const before=JSON.stringify(s);
  assert.equal(at(5),pose);
  assert.match(F.Objects.reason(s,p),label);
  assert.equal(at(p.stroll.linger-1),'idle');
  assert.equal(JSON.stringify(s),before);
 }
 p.personality.a=0;
 assert.equal(at(8),'sniff');
 p.stroll.arrivedAt=550;
 assert.equal(at(8),'sit');
 delete p.stroll.ordinaryDistance;
 assert.equal(at(5),'sniff','이전 버전 산책은 원래 모습 유지');
});

test('도착해 끝까지 머문 일반 산책만 최근 여덟 번까지 기록하고 저장과 복원 후에도 이어진다',()=>{
 let s=garden(),count=0;
 assert.equal(T.walkSummary(s.individuals[0]),'');
 const expected=[];
 for(let i=0;i<574;i++){
  const p=s.individuals[0],r=p.stroll;
  if(r?.ordinaryDistance>0&&r.arrivedAt!==undefined&&s.worldTick+1===r.arrivedAt+r.linger){
   expected.push({phase:F.Environment.timeKey({worldTick:r.since}),distance:r.ordinaryDistance,stay:r.linger});
   count++;
  }
  tick(s);
  assert.deepEqual(p.recentWalks||[],expected.slice(-8));
  if(i===120||i===310){
   const copy=F.migrate(JSON.parse(JSON.stringify(s)));
   assert.deepEqual(copy.individuals[0].recentWalks,p.recentWalks);
   s=copy;
  }
 }
 assert.ok(count>8);
 const p=s.individuals[0];
 assert.match(T.walkSummary(p),/최근 8번.+한낮.+평균/);
 F.valid(s);
 for(const invalid of [{phase:['noon']},{distance:-1},{distance:Infinity},{stay:99}]){
  const bad=F.clone(s);
  Object.assign(bad.individuals[0].recentWalks[0],invalid);
  assert.throws(()=>F.valid(bad),/산책 습관/);
 }
 p.recentWalks.push(p.recentWalks[0]);
 assert.throws(()=>F.valid(s),/산책 습관/);
});

test('목이 마르면 평소처럼 산책을 중단하고, 끝내지 못한 걸음은 기록하지 않는다',()=>{
 const s=garden(),p=s.individuals[0];
 for(let i=0;i<180&&p.stroll?.arrivedAt==null;i++)tick(s);
 assert.ok(p.stroll.ordinaryDistance>0);
 p.B=5;F.step(s);
 assert.equal(p.stroll?.ordinaryDistance,undefined);
 assert.equal(p.recentWalks,undefined);
 F.valid(s);
});
