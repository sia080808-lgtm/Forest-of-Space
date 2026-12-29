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
const north=y=>B.Y1-(y-F.World.SOUTH_SCROLL_END);
const DENSE={x:2.40,y:north(6.50)},EDGE={x:2.95,y:north(7.70)},CLEAR={x:B.CLEARING.x,y:B.CLEARING.y};

test('bamboo thins the local wind: dense 35~50% of open, sparse edge 65~85%, clearing untouched',()=>{
 const s=summer();
 const share=p=>W.wind(s,p)/W.outdoorWind(s,p);
 const dense=share(DENSE),edge=share(EDGE),clear=share(CLEAR);
 a.ok(dense>=.35&&dense<=.50,'밀생 '+(dense*100).toFixed(0)+'%');
 a.ok(edge>=.65&&edge<=.85,'성긴 가장자리 '+(edge*100).toFixed(0)+'%');
 a.ok(clear>.98,'공터 '+(clear*100).toFixed(0)+'%');
 a.equal(B.windCover(s,CLEAR),0);
});

test('north-facing bamboo is cooler than the meadow, including out in the clearing',()=>{
 const s=summer();
 const meadow=W.feltAir(s,{x:1.56,y:F.World.SOUTH_SCROLL_END});
 const clear=W.feltAir(s,CLEAR),dense=W.feltAir(s,DENSE);
 a.ok(clear<meadow,'공터 '+clear.toFixed(1)+' < 바람들판 '+meadow.toFixed(1));
 a.ok(dense<meadow,'밀생 '+dense.toFixed(1)+' < 바람들판 '+meadow.toFixed(1));
});

test('cover never touches the latitude shift: same y, different cover, same shift',()=>{
 const s=summer();
 const open={x:B.CLEARING.x,y:B.CLEARING.y},thick={x:2.40,y:B.CLEARING.y};
 a.ok(B.windCover(s,thick)>B.windCover(s,open));
 a.equal(W.latitudeShift(s,open),W.latitudeShift(s,thick));
});

test('existing IDs survive infill and the glade, rest spot and entrance remain usable',()=>{
 const placement=require('../../app/src/main/assets/web/bamboo-placement');
 const stems=placement.objects.filter(o=>o.a.startsWith('bamboo-'));
 a.equal(stems.length,410);
 a.equal(new Set(placement.objects.map(o=>o.id)).size,411);
 a.equal(B.density(B.CLEARING.x,B.CLEARING.y),0);
 a.equal(B.density(B.REST.x,B.REST.y),0);
 const extra=B.stems().filter(q=>q.id>=1000);
 a.equal(new Set(extra.map(o=>o.id)).size,25);
 a.equal(B.trunks().length,250);
 a.equal(new Set(B.trunks().map(t=>t.i)).size,250);
 a.ok(extra.every(p=>Math.hypot((p.x-B.CLEARING.x)/.29,(p.y-B.CLEARING.y)/.165)>=1));
 // The old centre line no longer excludes vegetation.
 for(const y of [5.5,6.5,7.5].map(north)){
  const cx=B.trailX(y);
  a.ok(B.density(cx,y)>0||Math.abs(y-B.CLEARING.y)<B.CLEARING.ry);
 }
 const band=(lo,hi)=>stems.filter(g=>g.y>lo&&g.y<=hi).length;
 a.deepEqual([band(B.ENTRY_END,B.Y1),band(B.DENSE_END,B.ENTRY_END),band(B.Y0,B.DENSE_END)],[100,200,110]);
});

test('shoots sit inside the visible width, two per screen, spaced apart',()=>{
 const list=B.shootList();
 a.ok(list.length>=4&&list.length<=8,'죽순 '+list.length);
 for(const q of list)a.ok(q.x>1.1&&q.x<2.15,'x='+q.x.toFixed(2));
 for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length;j++)
  a.ok(Math.abs(list[i].y-list[j].y)>=.2,'죽순이 너무 붙었다');
});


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
 let nutrition=0,fed=0,label='';
 for(let i=0;i<240;i++){
  // This balance belongs to the friend; the resident's foraging is checked in bamboo-life.test.cjs.
  const resident=F.BambooLife.dudeogi(s);
  if(resident?.bio)resident.bio.hunger=0;
  s=F.step(s);
  const t=p.objectTask;
  if(t&&B.isShoot(t.object)&&p.motion?.tick===s.worldTick&&p.motion.nutrition>0){
   if(!fed){
    const restored=F.migrate(F.clone(s));
    a.equal(restored.individuals.find(q=>q.id===p.id).objectTask?.object,t.object);
   }
   nutrition+=p.motion.nutrition;fed++;label=O.reason(s,p);
  }
 }
 a.ok(fed>40,'죽순을 실제로 먹는다: '+fed);
 a.equal(label,'죽순을 갉아 먹고 있어요');
 const after=s.world.bambooShoots.list.reduce((n,z)=>n+z.U+(z.gnaw??0),0);
 a.ok(nutrition>1,'친구가 죽순에서 얻은 영양: '+nutrition.toFixed(2));
 a.ok(Math.abs(nutrition-(before-after))<.08,'실제 먹은 양만큼 영양이 올랐다');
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

test('half shade cools the clearing edge and gives as much relief as dense bamboo',()=>{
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
 a.ok(felt(B.REST)<=felt(DENSE),'쉼 자리가 밀생만큼 시원하다: '+felt(B.REST).toFixed(1)+' < '+felt(DENSE).toFixed(1));
 a.ok(felt(B.REST)<felt(CLEAR),'쉼 자리가 공터 한가운데보다 시원하다');
});

test('on a hot day a friend out in the open walks to the half-shade seat and cools down',()=>{
 let s=F.create(5);
 s.started=true;s.environment.tutorialDone=true;s.recruitment.nextAttempt=1e9;
 for(const id of F.World.ADMIN_AREAS)A.run(F,s,'area',id,true);
 A.run(F,s,'season',1);A.run(F,s,'climate','C04');A.run(F,s,'weather','sun');A.run(F,s,'wind',22);
 for(let i=0;i<170;i++)s=F.step(s);
 const p=s.individuals.find(q=>q.active);
 Object.assign(p,{x:B.CLEARING.x,y:B.CLEARING.y,B:65,nutrition:65,energy:85});
 s.climate.T=84;
 delete p.objectTask;delete p.stroll;delete p.walkPlan;
 a.equal(V.temperature(s,p).label,'더움');
 const start=V.temperature(s,p).value;
 let walking=0,seated=0,coolest=99,label='';
 for(let i=0;i<500;i++){
  s.climate.T=84;
  s=F.step(s);
  if(p.stroll?.shade==='bamboo'){
   walking++;
   if(p.stroll.arrivedAt!=null){seated++;label=O.reason(s,p);}
  }
  if(B.inside(p))coolest=Math.min(coolest,V.temperature(s,p).value);
 }
 a.ok(walking>30,'쉼 자리로 간다: '+walking);
 a.ok(seated>20,'그 자리에 머문다: '+seated);
 a.ok(coolest<start-5,'체감온도가 내려간다: '+start.toFixed(1)+' -> '+coolest.toFixed(1));
 a.equal(label,'대숲 공터의 반그늘에서 더위를 식히고 있어요');
 F.valid(s);
});

/* 1.3.107 한살이: 해마다 한 그루가 늙어 쓰러지고 삭아 사라지며,
   먹히지 않고 남은 죽순 하나가 어린 줄기로 서서 두 해에 걸쳐 굵어진다. */
const E=require('../../app/src/main/assets/web/environment');
const YEAR=14400;
function grove(){
 const s=F.create(0,31);
 s.started=true;s.environment.tutorialDone=true;s.recruitment.nextAttempt=1e9;
 for(const id of F.World.ADMIN_AREAS)A.run(F,s,'area',id,true);
 A.run(F,s,'climate','C02');A.run(F,s,'season',0);A.run(F,s,'weather','sun');A.run(F,s,'wind',20);
 for(let i=0;i<6;i++)F.step(s);
 B.cycleStep(s);
 return s;
}
// 해를 넘긴다. 실제 1년을 돌리는 대신 달력 시작점을 앞으로 당긴다.
const skipYear=(s,n=1)=>{s.environment.calendar.start-=YEAR*n;};
const skipTo=(s,season)=>{const c=E.calendar(s);let d=(season-c.index+4)%4*3600-c.into;if(d<=0)d+=YEAR;s.environment.calendar.start-=d;};

test('bamboo ages, falls in a gale and rots away over two seasons',()=>{
 const s=grove();
 const st=s.world.bambooCycle;
 a.equal(st.dry.length,0,'첫 해에는 아직 아무도 늙지 않는다');

 skipYear(s);B.cycleStep(s);
 a.equal(st.dry.length,1,'해가 바뀌면 한 그루가 마른다');
 a.equal(B.trunks().find(row=>row.i===st.dry[0]).o.a,'bamboo-single.webp');
 const aged=st.dry[0];

 s.weather.wind=20;B.cycleStep(s);
 a.equal(st.dry.length,1,'바람이 약하면 그대로 서 있다');
 a.equal(st.fallen.length,0);

 s.weather.wind=75;B.cycleStep(s);
 a.equal(st.dry.length,0);
 a.equal(st.fallen.length,1,'강풍이 불면 쓰러진다');
 a.equal(st.fallen[0].i,aged);

 // 두 계절이 지나면 삭아 사라진다
 s.weather.wind=20;
 skipTo(s,2);B.cycleStep(s);
 a.equal(st.fallen.length,1,'한 계절 만에는 아직 남아 있다');
 skipTo(s,0);B.cycleStep(s);
 a.equal(st.fallen.length,0);
 a.deepEqual(st.gone,[aged],'두 계절 뒤 사라진다');
 F.valid(F.clone(s));
});

test('an uneaten shoot stands as a young culm and thickens over two years',()=>{
 const s=grove();
 const st=s.world.bambooCycle;
 const live=B.liveShoots(s);
 a.ok(live.length>=2,'봄에는 죽순이 나 있다');
 // 가장 많이 남은 하나만 줄기가 된다
 live[0].U=.2;live[1].U=B.SHOOT_U;
 const winner={x:live[1].x,y:live[1].y};
 skipTo(s,2);B.cycleStep(s);            // 죽순 계절이 끝난다
 a.equal(st.young.length,1,'남은 죽순 하나가 어린 줄기로 선다');
 a.ok(Math.abs(st.young[0].x-winner.x)<1e-9&&Math.abs(st.young[0].y-winner.y)<1e-9);
 a.equal(s.world.bambooShoots,undefined,'그 해 죽순 기록은 거둬 간다');

 const size=()=>B.culmState(s).young[0].size;
 a.ok(size()<.4,'갓 선 줄기는 가늘다 '+size().toFixed(2));
 skipYear(s);a.ok(size()>.6&&size()<.9,'한 해 뒤 '+size().toFixed(2));
 skipYear(s);a.equal(size(),1,'두 해면 다 굵어진다');
 a.ok(B.culmState(s).young[0].y>st.young[0].y,'죽순 자리보다 앞에 선다');
 F.valid(F.clone(s));
});

test('a shoot eaten to nothing leaves no young culm',()=>{
 const s=grove();
 for(const q of B.liveShoots(s))q.U=0;
 skipTo(s,2);B.cycleStep(s);
 a.equal(s.world.bambooCycle.young.length,0);
 a.equal(s.world.bambooShoots,undefined);
});

test('the grove keeps its number over many years and the record stays sound',()=>{
 const s=grove();
 const st=s.world.bambooCycle;
 for(let y=0;y<30;y++){
  skipYear(s);
  s.weather.wind=75;B.cycleStep(s);
  s.weather.wind=20;
  for(const q of B.liveShoots(s))q.U=B.SHOOT_U;
  skipTo(s,2);B.cycleStep(s);
  skipTo(s,0);B.cycleStep(s);
 }
 const C=B.culmState(s);
 const all=B.trunks().length;
 const standing=all-C.gone.size-C.fallen.size+C.young.length;
 a.ok(standing>=all*.92&&standing<=all*1.1,`서 있는 줄기 ${standing} / ${all}`);
 a.ok(st.gone.length<=B.CYCLE.GONE_MAX&&st.young.length<=B.CYCLE.YOUNG_MAX,
  '기록이 길어지지 않는다 gone '+st.gone.length+' young '+st.young.length);
 F.valid(F.clone(s));
 // 잘못된 기록은 거절한다
 const bad=F.clone(s);bad.world.bambooCycle.young.push({x:1,y:6,at:-5});
 a.throws(()=>F.valid(bad),/대숲 줄기 기록/);
 const bad2=F.clone(s);bad2.world.bambooCycle.gone=Array.from({length:40},(_,i)=>i);
 a.throws(()=>F.valid(bad2),/대숲 줄기 기록/);
});

/* 1.3.107 쓰러진 줄기: 삭으면서 거름이 배어 나오고, 끊어진 마디에 빗물이 고인다.
   고인 물은 사물의 '젖음'(W)과 다른 칸에 둔다. W 가 1 을 넘으면 먹이·쉼 자리에서 거절되기 때문이다. */
const O=require('../../app/src/main/assets/web/objects');

// 쓰러진 지 at 초 된 줄기를 놓는다. 그만큼의 시간이 이미 흘러 있어야 하므로 달력을 먼저 당긴다.
function felled(s,{at=0,U=0,water=0,seep=0,flip=false}={}){
 const {i,o}=B.trunks().find(({o})=>o.a==='bamboo-single.webp'&&(o.x>1.55)===flip&&o.y>B.Y1-.85);
 let cal=E.calendar(s);
 let now=(cal.year-1)*YEAR+cal.index*3600+cal.into;
 while(now<at+60){skipYear(s);cal=E.calendar(s);now=(cal.year-1)*YEAR+cal.index*3600+cal.into;}
 s.world.bambooCycle={year:cal.year,gone:[],dry:[],young:[],
  fallen:[{i,at:now-at,x:o.x,y:o.y,U,W:0,water,seep}]};
 return B.logs(s)[0];
}

test('one fallen culm leaves exactly one compost, and only in the last stage',()=>{
 const s=grove();
 const log=felled(s);
 a.equal(log.U,0,'막 쓰러진 줄기에는 아직 거름이 없다');
 a.equal(log.stage,'fallen');

 // 네 단계를 거치는 동안 거름은 마지막에만 생긴다
 const ROT=B.CYCLE.ROT;
 const seen=[];
 for(const run of [.1,.4,.6,.8,.99]){
  const q=felled(s,{at:Math.round(ROT*run)});
  F.step(s);
  const now=B.logs(s)[0];
  seen.push([now.stage,+now.U.toFixed(2)]);
 }
 a.deepEqual(seen.map(q=>q[0]),['fallen','drying','leaf-litter','compost','compost']);
 a.deepEqual(seen.slice(0,3).map(q=>q[1]),[0,0,0],'삭기 전에는 거름이 없다');
 a.ok(seen[3][1]>0&&seen[4][1]>seen[3][1],'마지막 단계에서 모인다 '+JSON.stringify(seen.slice(3)));

 // 한 줄기에 거름은 한 곳뿐이고, 그 자리가 곧 먹으러 가는 자리다
 felled(s,{at:ROT-60});
 F.step(s);
 const list=B.logs(s);
 a.equal(list.length,1,'줄기 하나');
 const fed=list.filter(q=>q.U>0);
 a.equal(fed.length,1,'거름도 한 곳');
 const spot=B.compostSpot(list[0]);
 const where=O.region(s,list[0].id,'nutrition');
 a.ok(Math.hypot(where.x-spot.x,where.y-spot.y)<1e-9,'먹는 자리가 그 한 곳이다');
 a.ok(Math.hypot(spot.x-list[0].x,spot.y-list[0].y)>.1,'그루터기와는 떨어져 있다');

 // 거름으로 먹을 수 있고, 삭은 줄기는 더 이상 쉼 자리가 아니다.
 const p=s.individuals.find(x=>x.active);
 const full=B.logs(s)[0];
 const near=B.compostSpot(full);
 p.x=near.x-.05;p.y=near.y+.14;p.B=55;delete p.stroll;delete p.objectTask;delete p.objectWait;p.nextObjectChoice=0;
 const pick=O.option(s,p,full.id,'nutrition');
 a.equal(pick.fail,undefined,'먹이 자리로 받아 준다 '+JSON.stringify(pick.fail));
 const seat=O.option(s,p,full.id,'rest');
 a.ok(seat.fail,'삭고 나면 거름만 남아 앉을 수 없다');
 F.valid(F.clone(s));
});

test('rain pools in the broken joints and the water ledger stays balanced',()=>{
 const s=grove();
 felled(s,{at:Math.round(B.CYCLE.ROT*.2)});   // 아직 마디가 남은 단계
 A.run(F,s,'weather','rain');
 for(let i=0;i<4;i++)F.step(s);
 const before=F.totalWater(s);
 for(let i=0;i<90;i++)F.step(s);
 const pooled=B.logs(s)[0];
 a.ok(pooled.water>.5,'비에 고인다 '+pooled.water.toFixed(2));
 a.ok(pooled.water<=B.LOG.W+1e-9,'마디가 넘치지는 않는다');
 a.equal(pooled.W,0,'사물의 젖음 칸은 건드리지 않는다');
 a.ok(F.totalWater(s)>before,'고인 물이 숲의 물 총량에 들어간다');
 F.valid(F.clone(s));

 // 맑은 날에는 아주 느리게 마른다 (좁고 그늘진 마디라 습지 웅덩이와 같은 속도)
 A.run(F,s,'weather','sun');
 for(let i=0;i<6;i++){F.step(s);Object.assign(s.weather,{kind:'sun',intensity:20,wind:16,transition:0});}
 const was=B.logs(s)[0].water;
 for(let i=0;i<300;i++){F.step(s);Object.assign(s.weather,{kind:'sun',intensity:20,wind:16,transition:0});}
 const left=B.logs(s)[0].water;
 a.ok(left<was,'맑으면 줄어든다');
 a.ok(left>was*.5,'다섯 분 만에 절반이 마르지는 않는다 '+was.toFixed(2)+' -> '+left.toFixed(2));
});

test('when the trunk finally rots away its water goes back to the ground',()=>{
 const s=grove();
 felled(s,{at:B.CYCLE.ROT-2,U:1,water:1.2,seep:1});
 const out=s.ledger.outflow||0;
 for(let i=0;i<4;i++)F.step(s);
 a.equal(B.logs(s).length,0,'두 계절이면 사라진다');
 a.ok((s.ledger.outflow||0)>=out+1.2-1e-6,'남은 물은 흙으로 돌아간다');
 F.valid(F.clone(s));

 // 잘못된 기록은 거절한다
 const bad=F.clone(s);
 bad.world.bambooCycle.fallen=[{i:B.trunks()[0].i,at:0,x:1,y:B.Y1-.2,U:0,W:0,water:99,seep:0}];
 a.throws(()=>F.valid(bad),/대숲 줄기 기록/);
 const bad2=F.clone(s);
 bad2.world.bambooCycle.fallen=[{i:B.trunks()[0].i,at:0,x:1,y:B.Y1-.2,U:B.LOG.U+5,W:0,water:0,seep:0}];
 a.throws(()=>F.valid(bad2),/대숲 줄기 기록/);
});

function bambooVisitor(s,point,vitals){
 const p=s.individuals.find(q=>q.active);
 const delta=(310-s.worldTick%1200+1200)%1200;
 s.worldTick+=delta;s.environment.calendar.start+=delta;
 Object.assign(s.weather,{kind:'sun',remaining:240,transition:0,wind:4});
 Object.assign(p,point,{B:49,nutrition:50,energy:70,...vitals,nextObjectChoice:0});
 delete p.objectTask;delete p.objectNeeds;delete p.stroll;delete p.walkPlan;
 p.target=null;
 return p;
}

test('a friend eats the one compost pile and can reload during the meal',()=>{
 const s=grove();
 const log=felled(s,{at:B.CYCLE.ROT*.9,U:2,seep:2});
 const c=B.compostSpot(log);
 const p=bambooVisitor(s,{x:c.x,y:c.y+.045},{nutrition:18});
 for(let i=0;i<120&&!(p.motion?.tick===s.worldTick&&p.motion.nutrition>0&&p.target===log.id);i++)F.step(s);
 a.equal(p.target,log.id);
 a.ok(p.motion?.nutrition>0,'영양을 얻는다');
 a.ok(log.U<2,'먹은 만큼 거름이 준다');
 const restored=F.migrate(F.clone(s));
 a.equal(restored.individuals.find(q=>q.id===p.id).objectTask?.object,log.id);
});

test('nearby friends can sit on an intact fallen culm and reload while resting',()=>{
 const s=grove();
 const log=felled(s,{at:B.CYCLE.ROT*.2});
 const p=bambooVisitor(s,{x:log.x+.10,y:log.y+.07},{energy:21});
 for(let i=0;i<100&&!(p.objectTask?.object===log.id&&p.objectTask.arrived);i++)F.step(s);
 a.equal(p.objectTask?.object,log.id);
 a.equal(p.objectTask.kind,'rest');
 a.ok(p.objectTask.arrived,'실제 앉는 자리까지 간다');
 const restored=F.migrate(F.clone(s));
 a.equal(restored.individuals.find(q=>q.id===p.id).objectTask?.kind,'rest');
});

test('friends drink on the side where each culm fell, using the stored water',()=>{
 for(const flip of [false,true]){
  const s=grove();
  const log=felled(s,{at:B.CYCLE.ROT*.2,water:1.8,flip});
  const dir=flip?-1:1;
  const p=bambooVisitor(s,{x:log.x+dir*.06,y:log.y+.065},{B:24});
  let drink=0;
  for(let i=0;i<100&&drink<=0;i++){
   F.step(s);
   if(p.stroll?.puddle!==log.id)continue;
   a.ok(dir*(p.stroll.x-log.x)>0,'줄기가 누운 방향에서 마신다');
   if(p.motion?.tick===s.worldTick)drink=p.motion.water||0;
  }
  a.ok(drink>0,'실제 저장된 물을 마신다');
  a.ok(log.water<1.65);
  F.valid(F.clone(s));
 }
});

test('a hot friend near the open entrance can choose a reachable patch of deeper shade',()=>{
 let s=summer();
 const p=s.individuals[0],O=F.Objects,V=require('../../app/src/main/assets/web/vitals');
 Object.assign(p,{x:B.trailX(B.Y1),y:B.Y1+.035,B:65,nutrition:65,energy:85,nextObjectChoice:s.worldTick});
 s.climate.T=85;
 delete p.objectTask;delete p.stroll;delete p.walkPlan;
 const start=V.temperature(s,p).value;
 const before={x:p.x,y:p.y};
 for(let i=0;i<45&&!p.stroll?.shade;i++){
  s.climate.T=85;
  s=F.step(s);
 }
 a.equal(p.stroll?.shade,'bamboo');
 const spot={x:p.stroll.x,y:p.stroll.y};
 a.ok(!B.inside(before)&&B.inside(spot));
 a.ok(B.shade(s,spot)>=.2);
 a.match(O.reason(s,p),/대숲 초입의 그늘/);
 a.ok(V.temperature(s,{...p,...spot}).value<=start-3);
 F.valid(s);
});

test('grove plantings frame the two seats and keep player transplants after reload',()=>{
 const s=F.create(0,341);
 s.started=true;s.environment.tutorialDone=true;s.world.bambooTrailFound=true;
 s.sunlight.balance=450;
 F.unlockArea(s,'lower');
 const roots=B.trunks(s),boxes=F.bambooFootprints(s);
 const inArea=(x0,x1,y0,y1)=>roots.filter(({o})=>o.x>=x0&&o.x<=x1&&o.y>=y0&&o.y<=y1);
 a.equal(roots.length,250);
 a.ok(inArea(-.16,.59,-1.25,-.45).length>=9);
 a.ok(inArea(2.08,3.21,-1.25,-.45).length>=16);
 a.equal(inArea(.68,1.14,-.89,-.45).length,0,'clear ground in front of the eaves');
 a.equal(inArea(1.76,2.22,-2.61,-2.40).length,0,'clear view of stone shelter');
 for(const {o} of roots)a.ok(!boxes.some(b=>F.World.inside(s,o,b)));
 const point={x:1.651,y:-2.249};
 F.WildPlants.place(s,'bamboo-53',point,false);
 const restored=F.migrate(F.clone(s));F.valid(restored);
 const moved=B.trunks(restored).filter(q=>q.i===53);
 a.equal(moved.length,1);
 a.equal(moved[0].o.x,point.x);a.equal(moved[0].o.y,point.y);
 a.equal(B.trunks(restored).length,250);
});
