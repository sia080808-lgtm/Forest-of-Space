'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const F=require('../../app/src/main/assets/web/engine');
const A=require('../../app/src/main/assets/web/admin'),Today=require('../../app/src/main/assets/web/today');
const M=F.PlaceMemories;
function garden(){
 const s=F.create(0,5),p=s.individuals[0];
 s.started=true;s.environment.tutorialDone=true;s.recruitment.nextAttempt=1e5;
 A.run(F,s,'weather','sun');A.run(F,s,'stats',p.id,'full');
 F.Objects.release(s,p,'move');delete p.stroll;delete p.walkPlan;
 s.worldTick=12116;s.environment.calendar.start=0;
 for(const z of s.patches)z.snowWater=z.exposure*11;
 Object.assign(p,{x:.399,y:.376,energy:89,B:60,nutrition:65,xp:8,visualStage:1,action:'wander',nextObjectChoice:1e6});
 const q={...F.clone(p),id:'bonbon-9',name:'봉봉',species:'bonbon',x:.564,y:.373};
 s.individuals.push(q);
 for(const a of [p,q])a.stroll={x:a.x+.026,y:a.y+.006,since:s.worldTick-1,deadline:s.worldTick+35,linger:21,ordinaryDistance:.19};
 return s;
}
function pair(){
 const s=garden();
 for(let i=0;i<15&&!s.snowPlay;i++)F.step(s);
 assert.equal(s.snowPlay?.phase,'pair');return s;
}
test('눈이 쌓인 겨울에 둘이 눈을 굴리고 눈싸움한 뒤 만든 눈사람 한 곳이 앱과 배경화면에 이어진다',()=>{
 let s=pair();
 assert.match(Today.collect(s).now.text,/눈을 굴려요/);
 const t=s.worldTick;
 for(let i=1;i<=5;i++){
  const next=F.copyForTick(s),before=JSON.stringify(s);
  if(i%2)F.stepWallpaper(next,true);else F.step(next);
  assert.equal(JSON.stringify(s),before);
  F.valid(next);s=F.migrate(F.clone(next));
  if(i===3)assert.match(Today.collect(s).now.text,/눈싸움/);
 }
 assert.equal(s.worldTick,t+5);assert.equal(M.snowScene(s)?.phase,'figure');
 const story=Today.collect(s).history.find(e=>e.text.includes('눈사람'));
 assert.deepEqual(story.target.point,s.snowPlay.point);
 const life=s.snowPlay.life,temp=s.climate.T;
 s.climate.T=60;M.capture(s,null,false);
 assert.ok(s.snowPlay.life<life-1);
 s.climate.T=temp;s.snowPlay.life=.1;F.step(s);
 assert.equal(M.snowScene(s),null);assert.equal(s.events.filter(e=>e.snowFigure).length,1);
});
test('목마름, 돌봄, 옮기기, 시간 건너뛰기, 추위 대피와 영역 변경은 눈놀이보다 우선한다',()=>{
 for(const reason of ['water','task','held','skip','day','gone','busy','layout']){
  const s=pair(),[p]=s.individuals;
  s.worldTick+=reason==='skip'?74:1;
  for(const q of s.individuals)q.motion.tick=s.worldTick;
  if(reason==='water')p.B=10;
  if(reason==='task')p.objectTask={kind:'drink'};
  if(reason==='day')s.environment.calendar.start=s.worldTick-144;
  if(reason==='gone')p.active=false;
  if(reason==='layout')s.layoutRevision++;
  const before=F.totalWater(s),friends=F.clone(s.individuals);
  M.capture(s,reason==='held'?p.id:null,true,F.event,reason==='busy'?new Set([p.id]):null);
  assert.equal(M.snowScene(s),null,reason);
  assert.equal(F.totalWater(s),before);assert.deepEqual(s.individuals,friends);
  assert.equal(s.events.some(e=>e.snowFigure),false);
 }
});
test('혼자 굴린 눈으로 눈사람을 만들지 않고 눈이 없거나 엉뚱한 위치인 경우에는 놀지 않는다',()=>{
 const s=garden(),[p]=s.individuals;s.individuals=[p];s.worldTick=12120;
 const walk=()=>{p.motion={tick:s.worldTick,kind:'walk',distance:.03};M.capture(s,null,true);};
 for(const z of s.patches)z.snowWater=0;
 walk();assert.equal(s.snowPlay,undefined);
 for(const z of s.patches)z.snowWater=z.exposure*11;
 walk();assert.equal(M.snowScene(s)?.phase,'roll');
 assert.throws(()=>F.valid({...s,snowPlay:{...s.snowPlay,point:{x:-123,y:512}}}),/눈놀이/);
 for(let i=0;i<4;i++){s.worldTick++;walk();}
 assert.equal(M.snowScene(s),null);
 assert.ok(!s.events.some(e=>e.snowFigure));
});
