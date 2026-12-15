/* 1.3.107 대숲: 배치는 좌표만으로 정해지고, 차폐는 국소 풍속에만 한 번 물린다.
   위도 보정은 같은 y면 차폐와 무관하게 같다. */
const {test}=require('node:test');
const a=require('node:assert/strict');
const F=require('../../app/src/main/assets/web/engine');
const A=require('../../app/src/main/assets/web/admin');
const W=require('../../app/src/main/assets/web/weather-care');
const B=require('../../app/src/main/assets/web/bamboo-grove');

function summer(){
 const s=F.create(0,25);
 s.started=true;s.environment.tutorialDone=true;s.recruitment.nextAttempt=1e9;
 for(const id of F.World.ADMIN_AREAS)A.run(F,s,'area',id,true);
 A.run(F,s,'climate','C02');A.run(F,s,'weather','sun');A.run(F,s,'wind',20);A.run(F,s,'season',1);
 for(let i=0;i<40;i++){F.step(s);Object.assign(s.weather,{kind:'sun',wind:20,wind_dir:0,transition:0});}
 const now=((s.worldTick%1200)+1200)%1200;let d=300-now;if(d<0)d+=1200;
 s.worldTick+=d;if(s.environment?.calendar)s.environment.calendar.start+=d;F.step(s);
 s.climate.T=65;Object.assign(s.weather,{kind:'sun',wind:20,wind_dir:0,transition:0});
 return s;
}
const DENSE={x:2.40,y:6.50},EDGE={x:2.95,y:7.70},CLEAR={x:B.CLEARING.x,y:B.CLEARING.y};

test('bamboo thins the local wind: dense 35~50% of open, sparse edge 65~85%, clearing untouched',()=>{
 const s=summer();
 const share=p=>W.wind(s,p)/W.outdoorWind(s,p);
 const dense=share(DENSE),edge=share(EDGE),clear=share(CLEAR);
 a.ok(dense>=.35&&dense<=.50,'밀생 '+(dense*100).toFixed(0)+'%');
 a.ok(edge>=.65&&edge<=.85,'성긴 가장자리 '+(edge*100).toFixed(0)+'%');
 a.ok(clear>.98,'공터 '+(clear*100).toFixed(0)+'%');
 a.equal(B.windCover(s,CLEAR),0);
});

test('a sheltered spot is hotter than the clearing, and both are hotter than the meadow',()=>{
 const s=summer();
 const meadow=W.feltAir(s,{x:1.56,y:F.World.SOUTH_SCROLL_END});
 const clear=W.feltAir(s,CLEAR),dense=W.feltAir(s,DENSE);
 a.ok(meadow<clear,'바람들판 '+meadow.toFixed(1)+' < 공터 '+clear.toFixed(1));
 a.ok(clear<dense,'공터 '+clear.toFixed(1)+' < 밀생 '+dense.toFixed(1));
});

test('cover never touches the latitude shift: same y, different cover, same shift',()=>{
 const s=summer();
 const open={x:B.CLEARING.x,y:6.76},thick={x:2.40,y:6.76};
 a.ok(B.windCover(s,thick)>B.windCover(s,open));
 a.equal(W.latitudeShift(s,open),W.latitudeShift(s,thick));
});

test('layout is deterministic, keeps the clearing and the rest spot empty, and leaves the trail walkable',()=>{
 const first=B.culms().map(g=>[g.x,g.y,g.depth].join(','));
 a.ok(first.length>60&&first.length<700,'줄기 '+first.length);
 a.equal(B.density(B.CLEARING.x,B.CLEARING.y),0);
 a.equal(B.density(B.REST.x,B.REST.y),0);
 // 샛길은 친구가 지나갈 만큼 비어 있다
 const Puddles=require('../../app/src/main/assets/web/meadow-puddles');
 for(const y of [5.5,6.5,7.5]){
  const cx=Puddles.trailX(y);
  for(const dx of [-.06,0,.06])a.equal(B.density(cx+dx,y),0,'y='+y+' dx='+dx);
 }
 // 세 화면의 밀도 순서: 초입 < 가운데, 끝자락 < 가운데
 const band=(lo,hi)=>B.culms().filter(g=>g.y>=lo&&g.y<hi&&g.x>1.0&&g.x<2.1).length;
 const entry=band(B.Y0,B.Y0+1),mid=band(B.Y0+1,B.Y0+2),tail=band(B.Y0+2,B.Y1);
 a.ok(entry<mid,'초입 '+entry+' < 가운데 '+mid);
 a.ok(tail<mid,'끝자락 '+tail+' < 가운데 '+mid);
});

test('shoots sit inside the visible width, two per screen, spaced apart',()=>{
 const list=B.shootList();
 a.ok(list.length>=4&&list.length<=8,'죽순 '+list.length);
 for(const q of list)a.ok(q.x>1.1&&q.x<2.15,'x='+q.x.toFixed(2));
 for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length;j++)
  a.ok(Math.abs(list[i].y-list[j].y)>=.2,'죽순이 너무 붙었다');
});

const O=require('../../app/src/main/assets/web/objects');
const V=require('../../app/src/main/assets/web/vitals');

function spring(){
 const s=F.create(7);
 s.started=true;s.environment.tutorialDone=true;s.recruitment.nextAttempt=1e9;
 for(const id of F.World.ADMIN_AREAS)A.run(F,s,'area',id,true);
 A.run(F,s,'season',0);A.run(F,s,'climate','C02');A.run(F,s,'weather','sun');
 let t=s;for(let i=0;i<140;i++)t=F.step(t);
 return t;
}

test('a friend eats a bamboo shoot: the shoot drains, 영양 rises by what it lost',()=>{
 let s=spring();
 const shoots=B.liveShoots(s).sort((x,y)=>x.y-y.y);
 a.equal(shoots.length,6);
 const before=shoots.reduce((n,z)=>n+z.U,0);
 const target=shoots[2];
 const p=s.individuals.find(q=>q.active);
 Object.assign(p,{x:target.x-.05,y:target.y,nutrition:20,B:55,energy:70});
 delete p.objectTask;delete p.walkPlan;
 const start=p.nutrition;
 let fed=0,label='';
 for(let i=0;i<240;i++){
  s=F.step(s);
  const t=p.objectTask;
  if(t&&B.isShoot(t.object)&&p.motion?.tick===s.worldTick&&p.motion.nutrition>0){fed++;label=O.reason(s,p);}
 }
 a.ok(fed>40,'죽순을 실제로 먹는다: '+fed);
 a.equal(label,'죽순을 갉아 먹고 있어요');
 const after=B.liveShoots(s).reduce((n,z)=>n+z.U,0);
 const gone=before-after;
 a.ok(gone>1,'죽순이 줄었다: '+gone.toFixed(2));
 a.ok(Math.abs((p.nutrition-start)-gone)<.6,'줄어든 양만큼 영양이 올랐다');
 a.equal(O.nameOf(target.id),'죽순');
 F.valid(s);
});

test('shoots are a spring meal only: autumn clears them and the friend lets the task go',()=>{
 let s=spring();
 const target=B.liveShoots(s).sort((x,y)=>x.y-y.y)[2];
 const p=s.individuals.find(q=>q.active);
 Object.assign(p,{x:target.x-.05,y:target.y,nutrition:20,B:55,energy:70});
 delete p.objectTask;delete p.walkPlan;
 for(let i=0;i<60;i++)s=F.step(s);
 a.ok(B.isShoot(p.objectTask?.object),'먹는 중이었다');
 A.run(F,s,'season',2);
 for(let i=0;i<30;i++)s=F.step(s);
 a.equal(B.liveShoots(s).length,0);
 a.equal(s.world.bambooShoots,undefined);
 a.ok(!B.isShoot(p.objectTask?.object),'가을에는 죽순 일을 놓는다');
 F.valid(s);
});

test('half shade: the clearing edge keeps its shade, and on a hot day it is the coolest seat',()=>{
 const s=summer();
 s.climate.T=78;
 const rest=B.shade(s,B.REST),middle=B.shade(s,CLEAR);
 a.ok(rest>.35,'쉼 자리는 그늘이 짙다: '+rest.toFixed(2));
 a.ok(middle<.05,'공터 가운데는 하늘이 열려 있다: '+middle.toFixed(2));
 a.ok(B.shade(s,DENSE)>rest,'줄기가 빽빽한 곳이 그늘은 더 짙다');
 a.equal(B.shade(s,{x:1.6,y:4.5}),0,'바람들판에는 대숲 그늘이 없다');
 // 그늘만으로는 모자란다. 쉼 자리는 같은 그늘에 공터의 바람이 더해져 체감온도가 가장 낮다.
 const p=s.individuals.find(q=>q.active);
 const felt=q=>V.temperature(s,{...p,...q}).value;
 a.equal(V.temperature(s,{...p,...CLEAR}).label,'더움','더운 날을 세워 둔다');
 a.ok(felt(B.REST)<felt(DENSE),'쉼 자리가 밀생보다 시원하다: '+felt(B.REST).toFixed(1)+' < '+felt(DENSE).toFixed(1));
 a.ok(felt(B.REST)<felt(CLEAR),'쉼 자리가 공터 한가운데보다 시원하다');
});

test('on a hot day a friend out in the open walks to the half-shade seat and cools down',()=>{
 let s=F.create(5);
 s.started=true;s.environment.tutorialDone=true;s.recruitment.nextAttempt=1e9;
 for(const id of F.World.ADMIN_AREAS)A.run(F,s,'area',id,true);
 A.run(F,s,'season',1);A.run(F,s,'climate','C04');A.run(F,s,'weather','sun');A.run(F,s,'wind',22);
 for(let i=0;i<170;i++)s=F.step(s);
 const p=s.individuals.find(q=>q.active);
 Object.assign(p,{x:1.05,y:7.70,B:55,nutrition:55,energy:70});
 delete p.objectTask;delete p.stroll;delete p.walkPlan;
 a.equal(V.temperature(s,p).label,'더움');
 const start=V.temperature(s,p).value;
 let walking=0,seated=0,coolest=99,label='';
 for(let i=0;i<500;i++){
  s=F.step(s);
  if(p.stroll?.shade==='bamboo'){
   walking++;
   if(p.stroll.arrivedAt!=null){seated++;label=O.reason(s,p);}
  }
  if(p.y>=B.Y0)coolest=Math.min(coolest,V.temperature(s,p).value);
 }
 a.ok(walking>30,'쉼 자리로 간다: '+walking);
 a.ok(seated>20,'그 자리에 머문다: '+seated);
 a.ok(coolest<start-5,'체감온도가 내려간다: '+start.toFixed(1)+' -> '+coolest.toFixed(1));
 a.equal(label,'대숲 공터의 반그늘에서 더위를 식히고 있어요');
 F.valid(s);
});
