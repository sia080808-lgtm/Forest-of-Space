'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {createCanvas}=require('@napi-rs/canvas');
const F=require('../../app/src/main/assets/web/engine');
const S=require('../../app/src/main/assets/web/surfaces');
const N=require('../../app/src/main/assets/web/friend-nature');
const source=require('node:fs').readFileSync(require.resolve('../../app/src/main/assets/web/scene.js'),'utf8');
const {rainGesture,rainContact}=require('node:vm').runInNewContext(source+'\n({rainGesture,rainContact})',{Forest:F,ForestSurfaces:S});

function garden(){
 const s=F.create(0,45),p=s.individuals[0];
 s.started=true;s.worldTick=1388;
 Object.assign(p,{x:.251,y:.517,wetFilm:.25});
 const ctx=createCanvas(360,576).getContext('2d');
 const scene={ctx,w:360,h:576,assets:{meadowButterfly:{}},petSize:()=>36};
 return {s,p,scene,ctx};
}
function rigFrame(ctx,x,y,mirror=1){
 const world=ctx.getTransform();
 ctx.save();ctx.translate(x,y);ctx.scale(mirror*36/1254,36/1254);ctx.translate(-627,-1065.9);
 return world;
}
test('한 방울이 잎을 따라 구르고 끝에 매달린 뒤, 움직이는 친구와 분리되어 떨어진다',()=>{
 const {s,p,scene,ctx}=garden(),v={};
 Object.assign(s.weather,{kind:'rain',intensity:35,transition:0});
 const start=N.dripPose(p.species,.25,false),edge=N.dripPose(p.species,2.47,true);
 assert.ok(edge.radius>start.radius&&edge.stretch>start.stretch&&edge.y>start.y);
 assert.ok(N.dripPose(p.species,1.8,true).x<N.dripPose(p.species,1.8,false).x);
 const before=JSON.stringify(s);
 for(const [phase,x,mirror] of [[2.51,80,1],[2.67,114,-1]]){
  scene.phase=phase;
  const world=rigFrame(ctx,x,120,mirror);
  N.rainBeads(scene,s,p,world,v,{species:p.species,seed:0},0,true,36);
  ctx.restore();
  assert.ok(Math.abs(v.drop.x-(80+36*edge.x))<.01);
  assert.ok(Math.abs(v.drop.y-(120+36*edge.y))<.01);
 }
 assert.equal(JSON.stringify(s),before);
});
test('마른 날, 눈 위, 동작 줄이기, 쉼터와 기존 우산 위에는 새 빗방울을 떨어뜨리지 않는다',()=>{
 for(const state of ['sun','snow','still','shelter','canopy']){
  const {s,p,scene,ctx}=garden(),v={};
  Object.assign(s.weather,{kind:state==='sun'?'sun':'rain',intensity:45,transition:0});
  if(state==='still')s.settings.reducedMotion=true;
  if(state==='shelter'){
   const f=s.shelters.facilities[0],seat=F.Shelter.seat(s,f,p);
   Object.assign(p,seat,{shelter:{...seat,facilityId:f.id,phase:'restingInside'}});
   assert.ok(F.Shelter.inside(s,p));
  }
  if(state==='canopy')p.species='neolbi';
  scene.phase=2.59;
  N.rainBeads(scene,s,p,rigFrame(ctx,80,120),v,{species:p.species,seed:0,snow:state==='snow'?.5:0},0,false,36);
  ctx.restore();
  assert.ok(!v.drop,state);
 }
});
function flower(){
 const g=garden(),{s,scene}=g;
 s.wornGrass=[[1,1,8,1300]];
 const site={x:.1741,y:.5048,seed:30415,strength:1};
 function frame(t){
  s.worldTick=1385+Math.floor(t);scene.pathWing=null;
  const visit=F.PlaceMemories.flowerVisits(s,[site])[0];
  const base={x:site.x,y:site.y-.02,depth:site.y,fold:.55,opacity:1,tilt:-.38,air:0};
  return visit&&N.pathVisit(scene,s,visit,t,base);
 }
 return {...g,frame};
}
test('풀길에 이미 찾아온 나비 한 마리가 기울어진 잎에 앉고 같은 꽃으로 돌아간다',()=>{
 const {s,p,scene,ctx,frame}=flower();
 assert.ok(!frame(3.6));assert.ok(frame(4.4));assert.ok(frame(7.3));
 const wing=scene.pathWing;
 assert.equal(wing.flight.id,p.id);assert.equal(wing.look.side,-1);assert.equal(wing.look.lift,1);
 const before=JSON.stringify(s);
 N.perchPoint(wing,ctx,rigFrame(ctx,100,270,-1),{species:p.species,leafTilt:.13},0);
 ctx.restore();
 assert.ok(wing.flight.tip.x<100&&wing.flight.tip.y<260);
 let drawn=0;
 N.paintVisit(scene,{paint(c,pose){drawn++;assert.equal(c,ctx);assert.ok(Math.abs(pose.x*360-wing.flight.tip.x)<.01);}});
 assert.equal(drawn,1);
 assert.equal(JSON.stringify(s),before);
 assert.ok(frame(11.94));assert.ok(scene.pathWing.u<.002);assert.ok(!frame(12));
});
test('나비가 앉은 뒤 이동하거나 안아 들어도 다른 친구의 잎으로 순간이동하지 않는다',()=>{
 const {s,p,scene,frame}=flower();
 assert.ok(frame(4.4));assert.ok(frame(7.1));
 s.individuals.push({...p,id:'other'});
 scene.carry={id:p.id};assert.ok(frame(7.2));
 assert.equal(scene.pathWing.look,null);
 scene.carry=null;assert.ok(frame(7.7));assert.ok(scene.pathWing.u<.6);
 assert.equal(scene.pathWing.flight.id,p.id);
 assert.ok(!frame(8.3));
});
test('날씨·거리·행동·동작 줄이기 조건을 벗어나면 기존 들꽃 장면을 유지한다',()=>{
 for(const change of [g=>g.s.weather.kind='rain',g=>g.s.settings.reducedMotion=true,g=>g.p.x=.7,
  g=>g.p.motion={kind:'walk',distance:.012},g=>g.p.motion={kind:'sleep'},g=>g.p.objectTask={kind:'drink'},
  g=>g.scene.editing=true,g=>g.scene.inspector={},g=>g.p.mounted=true]){
  const g=flower();change(g);assert.ok(!g.frame(4.48));
 }
});
function pair(total){
 const g=garden(),{p,s,scene}=g;
 const other={...p,id:'other',species:'bonbon',x:p.x+.08};
 s.individuals.push(other);
 const key=JSON.stringify([p.id,other.id].sort());
 s.objects.friendships={[key]:{points:0,total}};
 const pool={point:{x:p.x+.04,y:p.y-.006},amount:1.4,cap:2,radius:.04};
 const rain={pet:p,companion:other,paired:true,started:100,replyAt:101,leadBank:-1,replySide:1,pool};
 const at=time=>N.exchange(scene,s,rain,time,rainGesture,rainContact);
 return {...g,other,rain,at};
}
test('웅덩이에서 실제 발이 닿는 박자로만 물방울이 오가고 친한 친구가 응수한다',()=>{
 const {s,p,other,rain,at,ctx,scene}=pair(F.Objects.AFFINITY.familiar);
 const before=JSON.stringify(s);
 assert.equal(at(100.45),null);
 const arc=at(100.59);
 assert.equal(arc.hit,null);assert.ok(arc.start.x<arc.end.x);
 assert.deepEqual(arc.start,rainContact(p,36,1,rain.pool,-1,360,576,false,null));
 N.paintSpray(ctx,arc);
 assert.ok(ctx.getImageData(0,0,360,576).data.some(v=>v));
 assert.equal(at(100.96).hit.id,other.id);assert.ok(at(100.96).hit.amount>.95);
 assert.equal(at(101.48),null);
 assert.equal(at(101.62).side,-1);assert.equal(at(102).hit.id,p.id);
 assert.equal(at(102.5),null);assert.equal(JSON.stringify(s),before);
 scene.inspector={momentFrame:{rain}};assert.equal(at(102).hit.id,p.id);
 rain.replyAt=null;assert.equal(at(102),null);
});
test('지나가는 친구, 답장이 없는 장면, 혼자 놀기, 편집, 동작 줄이기는 물방울 응수 제외',()=>{
 const first=pair(0);assert.ok(first.at(100.91));assert.equal(first.at(101.73),null);
 for(const change of [g=>g.rain.passing=true,g=>g.rain.paired=false,g=>g.rain.pool=null,
  g=>g.other.motion={distance:.05},g=>g.scene.carry={id:g.p.id},g=>g.s.settings.reducedMotion=true,
  g=>g.scene.editing=true,g=>g.other.active=false]){
  const g=pair(7);change(g);assert.equal(g.at(100.6),null);assert.equal(g.at(101.8),null);
 }
});

test('겹치는 두 들꽃 방문 순서가 바뀌어도 앉은 나비는 원래 자리에서 떠난다',()=>{
 const {scene,s,p,frame}=flower();
 assert.ok(frame(4.4));assert.ok(frame(7.3));
 const first=scene.pathWing.flight;
 first.tip={x:91,y:266};scene.pathWing=null;
 const second={site:{seed:30412,x:.34,y:.5},age:4};
 assert.equal(N.pathVisit(scene,s,second,4.3+.2,{}),false);
 assert.ok(frame(7.5));assert.equal(scene.pathWing.flight,first);
 p.motion={kind:'walk',distance:.02};
 assert.ok(frame(8.56));
 const point=t=>{assert.ok(frame(t));return N.visitPose(scene.pathWing,360,576).x*360;};
 assert.ok(Math.abs(point(9.059)-point(9.061))<.4);
});
