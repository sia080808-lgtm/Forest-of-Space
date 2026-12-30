/* 1.3.107 대숲 이웃: 대벌레는 줄기에서 굳고, 등줄쥐는 바닥을 달리다 숨는다.
   등줄쥐는 죽순 껍질을 실제로 갉아 양을 줄이고 자국을 남긴다. */
const {test}=require('node:test');
const a=require('node:assert/strict');
const F=require('../../app/src/main/assets/web/engine');
const A=require('../../app/src/main/assets/web/admin');
const E=require('../../app/src/main/assets/web/environment');
const B=require('../../app/src/main/assets/web/bamboo-grove');
const L=require('../../app/src/main/assets/web/bamboo-life');

function grove(seed=11,season=0){
 let s=F.create(seed);
 s.started=true;s.environment.tutorialDone=true;s.recruitment.nextAttempt=1e9;
 for(const id of F.World.ADMIN_AREAS)A.run(F,s,'area',id,true);
 A.run(F,s,'season',season);A.run(F,s,'climate','C02');A.run(F,s,'weather','sun');A.run(F,s,'wind',18);
 for(let i=0;i<150;i++)s=F.step(s);
 return s;
}
const run=(s,n)=>{for(let i=0;i<n;i++)s=F.step(s);return s;};
const sum=s=>B.liveShoots(s).reduce((n,z)=>n+z.U,0);

function dudeogiGrove(){
 const s=F.create(33,341);
 Object.assign(s,{started:true,worldTick:3959});
 s.environment.tutorialDone=true;s.recruitment.nextAttempt=1e9;s.sunlight.balance=450;
 Object.assign(s.weather,{kind:'cloud',intensity:0,wind:8,wind_dir:0,remaining:240,transition:0});
 Object.assign(s.climate,{T:61,L:56});
 const p=s.individuals[0];
 Object.assign(p,{x:.47,y:.38,B:56,Q:0,energy:85,nutrition:74,action:'wander',
  shelter:{phase:'outside',since:s.worldTick},firstSouthAfter:1e9,windMeadowAfter:1e9,perchAfter:1e9,areaWalkAfter:0,nextObjectChoice:0});
 s.world.bambooTrailFound=true;/* 1.3.233: 대숲은 바람들판 다음에 열린다. 검사는 샛길을 이미 찾은 숲에서 시작한다. */F.unlockArea(s,'lower');
 s.world.bambooCycle={year:E.calendar(s).year,gone:[],dry:[215,246,283],fallen:[],young:[]};
 return s;
}

test('Dudeogi sniffs a live shoot and turns one actual rubbed culm into the normal compost cycle',()=>{
 const Today=require('../../app/src/main/assets/web/today');
 let s=dudeogiGrove(),shoot,amount;
 const snap=s=>s.events.filter(e=>e.activity==='dudeogi-snap');
 for(let i=0;i<20&&L.dudeogi(s)?.mode!=='rub';i++){
  F.step(s);F.valid(s);
  const npc=L.dudeogi(s);
  if(npc?.mode==='sniff'&&npc.shoot&&!shoot){shoot=B.shoot(s,npc.shoot);amount=shoot.U;}
 }
 a.ok(shoot);
 a.equal(B.shoot(s,shoot.id).U,amount);
 const npc=L.dudeogi(s),culm=B.dryCulms(s).find(q=>q.i===npc.culm);
 a.ok(culm&&npc.mode==='rub');
 a.equal(snap(s).length,0);
 F.step(s);
 a.match(Today.collect(s).now.text,/몸을 비비고/);
 s=F.migrate(F.clone(s));
 for(let i=0;i<L.DUDEOGI.RUB&&L.dudeogi(s)?.mode!=='startle';i++){F.step(s);F.valid(s);}
 a.equal(L.dudeogi(s)?.mode,'startle');
 a.equal(snap(s).length,1);
 a.ok(!s.world.bambooCycle.dry.includes(culm.i));
 const log=B.log(s,'bamboo-log-'+culm.i),point={x:culm.o.x,y:culm.o.y};
 a.equal(log.cause,'dudeogi');
 a.ok(!B.stormLogs(s).some(q=>q.i===culm.i));
 a.deepEqual(snap(s)[0].viewPoint,point);
 a.deepEqual(Today.collect(s).history.find(e=>e.text.includes('두덕이가 몸을 비비다')).target,{point,trail:true});
 s=F.migrate(F.clone(s));
 run(s,L.DUDEOGI.STARTLE+3);
 a.equal(L.dudeogi(s)?.mode,'rest');
 a.equal(snap(s).length,1);
 s.worldTick+=Math.ceil(B.CYCLE.ROT*B.LOG.COMPOST)+140;
 F.step(s);
 a.ok(B.log(s,log.id)?.seep>0);
 a.ok(s.events.some(e=>e.text.includes('거름이 모이기 시작')&&e.viewPoint.x===point.x&&e.viewPoint.y===point.y));
 F.valid(s);
});

test('Dudeogi leaves the standing culm alone when a friend steps into the fall path',()=>{
 const s=dudeogiGrove();
 for(let i=0;i<20&&L.dudeogi(s)?.mode!=='rub';i++)F.step(s);
 const npc=L.dudeogi(s);
 a.equal(npc?.mode,'rub');
 const id=npc.culm,{o}=B.dryCulms(s).find(q=>q.i===id);
 Object.assign(s.individuals[0],{x:o.x+(o.x>1.55?-.29:.29),y:o.y+.018,nextObjectChoice:s.worldTick+30});
 F.step(s);
 a.equal(L.dudeogi(s).mode,'rest');
 a.ok(s.world.bambooCycle.dry.includes(id));
 a.ok(s.world.bambooCycle.fallen.length===0);
 a.ok(!s.events.some(e=>e.activity==='dudeogi-snap'));
});

test('the resident curls up through night and hard rain, then stretches and walks after dawn',()=>{
 let s=dudeogiGrove();
 s.worldTick=4724;
 F.step(s);
 const resident=L.dudeogi(s);
 a.ok(resident);
 a.equal(resident.mode,'sleep');
 const point={x:resident.x,y:resident.y,at:resident.at};
 // An older save could have been written while the temporary visitor was about to fade.
 resident.mode='leave';
 s.world.bambooLife.dudeogiAfter=s.worldTick+126;
 s=F.migrate(F.clone(s));
 Object.assign(s.weather,{kind:'rain',intensity:48,remaining:240,transition:0});
 run(s,60);
 const sleeping=L.dudeogi(s);
 a.deepEqual({x:sleeping.x,y:sleeping.y,at:sleeping.at},point);
 a.equal(sleeping.mode,'sleep');
 a.equal(L.dudeogiPose(s,sleeping).sleep,1);
 a.notEqual(L.dudeogiPose(s,sleeping,0).breathing,L.dudeogiPose(s,sleeping,.5).breathing);
 a.equal(L.dudeogiPose(s,sleeping,.5,true).breathing,0);
 a.equal(s.world.bambooLife.dudeogiAfter,undefined);
 Object.assign(s.weather,{kind:'cloud',intensity:0,wind:8,remaining:240,transition:0});
 F.step(s);
 a.equal(L.dudeogi(s).mode,'wake');
 a.ok(L.dudeogiPose(s,L.dudeogi(s),.9).stretch>0);
 run(s,8);
 a.equal(L.dudeogi(s)?.at,point.at);
 a.ok(Math.hypot(L.dudeogi(s).x-point.x,L.dudeogi(s).y-point.y)>.01);
 F.valid(s);
});

test('the live neighbor guide follows resident Dudeogi, including while asleep',()=>{
 const Guide=require('../../app/src/main/assets/web/observation-guide');
 const id='lower-dudeogi';
 const locked=F.create(33,341);
 a.equal(Guide.live(locked,F).has(id),false);
 const s=dudeogiGrove();
 a.equal(Guide.live(s,F).has(id),false,'the guide waits for an actual resident');
 s.worldTick=4724;
 F.step(s);
 const npc=L.dudeogi(s),point={x:npc.x,y:npc.y};
 a.equal(npc.mode,'sleep');
 const sightings=Guide.live(s,F);
 a.equal(sightings.get(id).place,'그늘 대숲');
 a.deepEqual(Guide.guide(s,F,id,'lower',sightings),{
  text:'그늘 대숲에서 잠들어 있어요.',point,action:'지금 보러 가기',live:true
 });
 const newSite={x:1.56,y:-1.85};
 Object.assign(npc,newSite,{mode:'idle'});
 a.deepEqual(Guide.live(s,F).get(id).point,newSite);
 a.equal(s.discoveries[id],undefined,'opening the guide does not mark the resident as met');
});

test('a saved resident walks in calm winter, moderate wind and light rain',()=>{
 for(const {name,season,weather,wind,intensity} of [
  {name:'winter',season:3,weather:'cloud',wind:8,intensity:0},
  {name:'moderate wind',season:0,weather:'cloud',wind:45,intensity:0},
  {name:'light rain',season:0,weather:'rain',wind:20,intensity:35}
 ]){
  let s=dudeogiGrove();
  F.step(s);
  // v1.3.130 left the resident in this state every tick in all three conditions.
  Object.assign(L.dudeogi(s),{mode:'rest',since:s.worldTick});
  s=F.migrate(F.clone(s));
  A.run(F,s,'season',season);
  Object.assign(s.weather,{kind:weather,wind,intensity,remaining:240,transition:0});
  const {x,y}=L.dudeogi(s);
  run(s,24);
  a.ok(Math.hypot(L.dudeogi(s).x-x,L.dudeogi(s).y-y)>.01,name);
  F.valid(s);
 }
});

test('nearby friends trigger a glance then a safe step away, including after reloading the route',()=>{
 let s=dudeogiGrove();
 F.step(s);
 const pet=s.individuals[0],resident=L.dudeogi(s);
 const distance=(q,p)=>Math.hypot(q.x-p.x,1.6*(q.y-p.y));
 const footprints=()=>F.bambooFootprints(s);
 const step=()=>{s.worldTick++;L.step(s,footprints);F.valid(s);};
 Object.assign(pet,{x:resident.x-.11,y:resident.y});
 step();
 a.equal(resident.mode,'alert');
 a.notEqual(L.dudeogiPose(s,resident,.4).glance,0);
 step();step();
 a.equal(resident.destination?.mode,'idle');
 s=F.migrate(F.clone(s));
 const from=distance(L.dudeogi(s),s.individuals[0]);
 step();
 a.ok(distance(L.dudeogi(s),s.individuals[0])>from,'first step should increase the distance');
 for(let i=0;i<15;i++)step();
 a.ok(distance(L.dudeogi(s),s.individuals[0])>.20,'a stationary friend should not freeze the resident');
});

test('resident Dudeogi finds water across the grove and eats from both living food sources',()=>{
 const Today=require('../../app/src/main/assets/web/today');
 const Ferns=F.World.BambooFerns;
 let s=dudeogiGrove();
 s.createdAt=29;
 const used=new Set();
 let savedWhileTraveling=false;
 for(let i=0;i<1450&&used.size<3;i++){
  if(s.weather.remaining<50||i===0)
   Object.assign(s.weather,{kind:'cloud',intensity:0,wind:8,remaining:240,transition:0});
  const old=L.dudeogi(s);
  const basin=B.spring(s),amount=basin?.water,cup=basin?.cup;
  const ledger=s.ledger.physiology;
  const shoot=old?.shoot&&B.shoot(s,old.shoot),shootBefore=shoot?.U;
  const fern=old?.fern&&Ferns.all(s).find(q=>q.id===old.fern);
  const grazed=fern?Ferns.graze(s,fern):0;
  F.step(s);
  const resident=L.dudeogi(s);
  if(!savedWhileTraveling&&resident?.destination?.mode==='drink'&&resident.route.length>2){
   const expected=F.clone(s).world.bambooLife.dudeogi;
   s=F.migrate(F.clone(s));
   a.deepEqual(L.dudeogi(s),expected,'the multi-leg water route survives reload');
   savedWhileTraveling=true;
  }
  if(resident?.used?.tick!==s.worldTick)continue;
  F.valid(s);
  const kind=resident.used.kind;
  if(kind==='drink'&&cup+B.SPRING.flow<B.SPRING.cup){
   a.ok(B.spring(s).water<amount,'a sip lowers the water level');
   a.ok(s.ledger.physiology-ledger>=amount-B.spring(s).water-1e-8);
   a.match(Today.collect(s).now.text,/물받이에서 물을/);
   used.add(kind);
  }
  if(kind==='shoot'){
   a.ok(shoot.U<shootBefore&&shoot.U>=L.DUDEOGI.SHOOT_RESERVE-1e-8);
   a.match(Today.collect(s).now.text,/죽순을 조금 먹고/);
   used.add(kind);
  }
  if(kind==='fern'){
   a.ok(Ferns.graze(s,fern)>grazed&&Ferns.graze(s,fern)<=Ferns.grazeMax);
   a.match(Today.collect(s).now.text,/고사리 잎을/);
   used.add(kind);
  }
 }
 a.ok(savedWhileTraveling,'the resident can route around the grove obstacles before drinking');
 a.deepEqual([...used].sort(),['drink','fern','shoot']);
});

test('stick insects choose open culms, at most three, and none in winter',()=>{
 let s=run(grove(),900);
 const sticks=L.sticks(s);
 a.ok(sticks.length>0&&sticks.length<=L.STICK.MAX,'최대 세 마리: '+sticks.length);
 const open=L.stickOpen(s,()=>F.bambooFootprints(s));
 for(const q of sticks)a.ok(open.some(o=>o.id===q.stem),'가려지지 않은 줄기에 붙는다');
 for(let i=0;i<sticks.length;i++)for(let j=i+1;j<sticks.length;j++)
  a.ok(Math.hypot(sticks[i].x-sticks[j].x,1.6*(sticks[i].y-sticks[j].y))>=L.STICK.GAP*.9,'서로 떨어져 앉는다');
 A.run(F,s,'season',3);
 s=run(s,3);
 a.equal(L.sticks(s).length,0,'겨울에는 없다');
 F.valid(s);
});

test('1.3.202: every stick insect clings to a living culm that stands there, and leaves when it dries',()=>{
 let s=run(grove(),900);
 const host=q=>B.stems(s).find(o=>o.id===q.stem);
 const seen=L.sticks(s);
 a.ok(seen.length>0);
 for(const q of seen){
  const o=host(q);
  a.ok(o&&L.PERCH[o.a],'붙은 대가 실제로 있다');
  a.deepEqual([q.x,q.y],[o.x,o.y]);
  a.ok(q.y<=B.ENTRY_END,'풀섶이 줄기를 덮는 초입에는 붙지 않는다');
 }
 const first=seen[0];
 s.world.bambooCycle.dry.push(first.stem);
 s=run(s,L.STICK.TRY+1);
 a.equal(L.sticks(s).some(q=>q.id===first.id),false,'마른 대에서는 떠난다');
 F.valid(s);
});

test('1.3.202: an old record without a culm moves to a nearby open culm, or leaves when there is none',()=>{
 let s=run(grove(),900);
 const kept=L.sticks(s)[0];
 a.ok(kept);
 const {x,y}=kept;
 s.world.bambooLife.stick=[{id:'bamboo-stick-1',x:x+.04,y:y+.02,up:.4,climb:0,freeze:0}];
 F.valid(s);
 s=F.step(s);
 const moved=L.sticks(s).find(q=>q.id==='bamboo-stick-1');
 a.ok(moved&&Number.isInteger(moved.stem),'가까운 대로 옮겨 붙는다');
 a.ok(Math.hypot(moved.x-x-.04,1.6*(moved.y-y-.02))<L.STICK.REACH);
 const open=L.stickOpen(s);
 const far=B.stems(s).find(o=>L.PERCH[o.a]&&o.y>B.Y0+.1&&o.y<B.Y1-.1&&o.x>0&&o.x<3&&
  open.every(q=>Math.hypot(q.x-o.x,1.6*(q.y-o.y))>L.STICK.REACH));
 a.ok(far);
 s.world.bambooLife.stick=[{id:'bamboo-stick-2',x:far.x,y:far.y,up:.4,climb:0,freeze:0}];
 s=F.step(s);
 a.equal(L.sticks(s).some(q=>q.id==='bamboo-stick-2'),false);
 F.valid(s);
});

test('1.3.202: the picture stays on its culm in the wind and is small beside a friend',()=>{
 const vm=require('node:vm'),fs=require('node:fs');
 const scene=vm.runInNewContext(fs.readFileSync(require.resolve('../../app/src/main/assets/web/scene.js'),'utf8')+'\nForestScene.prototype',{Forest:F});
 const w=360,h=576,o=B.stems({}).find(q=>q.a==='bamboo-light.webp'&&q.f);
 for(const sway of [0,.12,-.12])for(const up of [0,.5,1]){
  const at=[],drawn=[];
  const c={save(){},restore(){},rotate(){},scale(){},translate:(x,y)=>at.push([x,y]),drawImage:(...q)=>drawn.push(q)};
  scene.paintStickInsect.call({phase:0,observeJournal(){}},c,w,h,{settings:{},weather:{wind:0},worldTick:1},o,sway,
   {id:'bamboo-stick-3',stem:o.id,x:o.x,y:o.y,up,climb:0,freeze:0},{height:160});
  const q=L.stickPoint(o,up),lift=(o.y-q.y)*h;
  a.ok(Math.abs(at[0][0]-(q.x*w+sway*lift))<1e-6,'대가 휘면 같이 휜다');
  a.ok(Math.abs(at[0][1]-q.y*h)<1e-6);
  a.equal(drawn.length,1);
  a.ok(drawn[0][7]<48*.6,'친구 키(48)의 절반 남짓이다');
 }
});

test('a stick insect climbs only in the deep night and holds still in a gale',()=>{
 let s=run(grove(),900);
 a.ok(L.sticks(s).length>0);
 const climbed=key=>{
  const now=((s.worldTick%1200)+1200)%1200;let d=E.TIME_START[key]+30-now;if(d<0)d+=1200;
  s.worldTick+=d;if(s.environment?.calendar)s.environment.calendar.start+=d;
  let moved=0;
  for(let i=0;i<120;i++){const before=L.sticks(s).map(q=>q.up);s=F.step(s);
   L.sticks(s).forEach((q,n)=>{if(before[n]!==undefined&&Math.abs(q.up-before[n])>1e-9)moved++;});}
  return moved;
 };
 a.ok(climbed('deep')>0,'깊은 밤에는 줄기를 오르내린다');
 a.equal(climbed('noon'),0,'낮에는 붙어만 있다');
 A.run(F,s,'wind',L.STICK.WIND+5);
 a.ok(L.sticks(s).every(q=>L.frozen(s,q)),'강풍에는 움직이지 않는다');
 F.valid(s);
});

test('a friend walking close freezes a stick insect for eight seconds',()=>{
 let s=run(grove(),900);
 const insect=L.sticks(s)[0];
 a.ok(insect);
 const p=s.individuals.find(q=>q.active);
 Object.assign(p,{x:insect.x+.05,y:insect.y,B:55,nutrition:55,energy:70});
 delete p.objectTask;delete p.stroll;delete p.walkPlan;
 s=F.step(s);
 const still=L.sticks(s).find(q=>q.id===insect.id);
 a.equal(still.freeze-s.worldTick,L.STICK.FREEZE);
 a.equal(L.frozen(s,still),true);
 F.valid(s);
});

test('field mice keep to the night, come out briefly by day and stay in when it rains',()=>{
 let s=grove();
 let night=0,day=0;
 for(let i=0;i<2400;i++){
  s=F.step(s);
  if(L.mice(s).length)(E.dayTime(s)>=E.TIME_START.dusk?night++:day++);
 }
 a.ok(night>day*1.5,'밤이 훨씬 많다: 밤 '+night+' 낮 '+day);
 a.ok(day>0&&day<night,'낮에도 가끔 짧게 나온다: '+day);
 A.run(F,s,'weather','rain');
 s=run(s,3);
 a.equal(L.mice(s).length,0,'비가 오면 나오지 않는다');
 F.valid(s);
});

test('a field mouse gnaws real shoot, leaves a mark and stops at the cap',()=>{
 let s=grove();
 const before=sum(s);
 for(let i=0;i<2400;i++){
  // Keep Dudeogi sated so this test attributes the missing shoot mass to the field mice.
  const resident=L.dudeogi(s);
  if(resident)resident.bio.hunger=0;
  s=F.step(s);
 }
 const live=B.liveShoots(s),after=sum(s);
 const eaten=before-after;
 a.ok(eaten>.05&&eaten<before*.25,'껍질만 갉는다: '+eaten.toFixed(2)+' / '+before.toFixed(2));
 const marks=live.map(z=>z.gnaw||0);
 a.ok(marks.some(m=>m>0),'자국이 남는다: '+marks.map(m=>m.toFixed(2)).join(' '));
 a.ok(marks.every(m=>m<=L.MOUSE.GNAW_CAP+1e-9),'상한을 넘지 않는다');
 a.ok(Math.abs(eaten-marks.reduce((n,m)=>n+m,0))<1e-6,'갉힌 양과 자국이 같다');
 F.valid(s);
});

test('a field mouse steps to the soil beside the entrance shoot before gnawing',()=>{
 const s=grove();
 const shoot=B.liveShoots(s)[0],before=shoot.U;
 const mouse={id:'bamboo-mouse-1',x:shoot.x-.18,y:shoot.y-.018,rest:0,walk:0,heading:-1,until:s.worldTick+80};
 mouse.tx=mouse.x;mouse.ty=mouse.y;
 s.world.bambooLife={seed:374286,stick:[],mouse:[mouse],hides:[],next:2};
 F.step(s);
 a.equal(mouse.walk,L.MOUSE.WALK);
 const start=L.mousePose(mouse,0),middle=L.mousePose(mouse,.5),end=L.mousePose(mouse,1);
 a.ok(start.x<middle.x&&middle.x<end.x,'moves within one engine tick');
 a.equal(shoot.U,before,'the approach does not take a bite');
 F.step(s);
 a.equal(L.mousePose(mouse,0).x,end.x,'the next tick starts at the same point');
 run(s,L.MOUSE.WALK-1);
 a.equal(mouse.walk,0);
 a.equal(mouse.heading,1);
 a.ok(shoot.x-mouse.x>.036,'the mouse body is beside the shoot');
 a.equal(mouse.y,shoot.y+L.MOUSE.FEED_FOOT_Y,'visible feet are on the ground below the peel');
 a.equal(L.mouseFeeding(mouse,[shoot]),shoot);
 a.equal(shoot.U,before);
 F.step(s);
 a.ok(shoot.U<before,'gnawing now consumes the shoot');
 F.valid(s);
});

test('wet-soil footprints follow real mouse steps and fade after the mouse reaches a shoot',()=>{
 const s=grove(),shoot=B.liveShoots(s)[0];
 const mouse={id:'bamboo-mouse-1',x:shoot.x-.18,y:shoot.y-.018,rest:0,walk:0,heading:-1,until:s.worldTick+80};
 mouse.tx=mouse.x;mouse.ty=mouse.y;
 s.world.bambooLife={seed:374286,stick:[],mouse:[mouse],hides:[],next:2};
 const dry=F.clone(s);
 s.weather.lastRainEnd=s.worldTick-12;
 F.step(s);
 a.deepEqual(L.tracks(s),[]);
 for(let tick=0;tick<L.MOUSE.WALK;tick++){
  const start={x:mouse.x,y:mouse.y};
  F.step(s);
  const marks=L.tracks(s).filter(mark=>mark.at===s.worldTick);
  a.ok(marks.length>0);
  for(const mark of marks){
   const progress=(mark.x-start.x)/(mouse.x-start.x);
   a.ok(progress>0&&progress<=1);
   a.ok(Math.abs(mark.y-(start.y+(mouse.y-start.y)*progress))<1e-8);
  }
 }
 a.equal(shoot.gnaw??0,0);
 F.step(s);
 a.ok(shoot.gnaw>0);
 a.ok(Math.hypot(L.tracks(s).at(-1).x-shoot.x,L.tracks(s).at(-1).y-shoot.y)<.08);
 F.valid(s);
 const reloaded=F.migrate(F.clone(s));
 a.deepEqual(L.tracks(reloaded),L.tracks(s));
 const rainy=F.clone(s);
 A.run(F,rainy,'weather','rain');run(rainy,3);
 a.deepEqual(L.tracks(rainy),[]);
 run(dry,L.MOUSE.WALK+2);
 a.deepEqual(L.tracks(dry),[]);
 s.world.bambooLife.mouse=[];
 const last=L.tracks(s).at(-1).at;
 s.worldTick=last+L.TRACK.LIFE-1;
 F.step(s);
 a.deepEqual(L.tracks(s),[]);
});

function crossingMouse(s,x,y,tx){
 const mouse={id:'bamboo-mouse-1',x,y,tx,ty:y,walk:L.MOUSE.WALK,rest:0,heading:1,
  leg:{x,y,heading:1,travel:1,layout:s.layoutRevision},until:s.worldTick+80};
 s.world.bambooLife={seed:374286,stick:[],mouse:[mouse],hides:[],next:2};
 return mouse;
}

test('the standing base blocks a mouse route and the same ground opens as the stem disappears',()=>{
 const s=grove(),stem=B.stems(s).find(q=>q.id===148);
 const left=stem.x-.052,right=stem.x+.052,y=stem.y-.007;
 const blocked=crossingMouse(s,left,y,right);
 F.step(s);
 a.equal(blocked.x,left);
 a.equal(blocked.walk,0);
 s.world.bambooCycle.gone.push(stem.id);
 const clear=crossingMouse(s,left,y,right);
 F.step(s);
 a.ok(clear.x>left,'the standing root is what blocked the first route');
 F.valid(s);
});

test('a placed rock interrupts a previously clear mouse route before its feet reach the rock',()=>{
 const s=grove(),rock={x:2.22,y:-1.40};
 const left=rock.x-.22,y=rock.y-.023;
 const mouse=crossingMouse(s,left,y,rock.x+.15);
 F.step(s);
 a.ok(mouse.x>left);
 const stoppedAt=mouse.x;
 F.layout(s,{rock});
 a.ok(F.bambooFootprints(s).some(box=>box.id==='rock'&&box.x0>stoppedAt));
 F.step(s);
 a.equal(mouse.x,stoppedAt);
 a.equal(mouse.walk,0);
 F.valid(s);
});

test('a shoot already gnawed to the cap is left alone and still feeds a friend',()=>{
 let s=grove();
 const target=B.liveShoots(s)[0];
 target.gnaw=L.MOUSE.GNAW_CAP;target.U=B.SHOOT_U-L.MOUSE.GNAW_CAP;
 const left=target.U;
 s=run(s,600);
 const now=B.liveShoots(s).find(z=>z.id===target.id);
 a.equal(now.gnaw,L.MOUSE.GNAW_CAP);
 a.equal(now.U,left,'상한에 닿은 죽순은 더 갉지 않는다');
 const p=s.individuals.find(q=>q.active);
 Object.assign(p,{x:now.x-.05,y:now.y,nutrition:20,B:55,energy:70});
 delete p.objectTask;delete p.stroll;delete p.walkPlan;
 let fed=0;
 for(let i=0;i<200;i++){s=F.step(s);if(p.motion?.tick===s.worldTick&&p.motion.nutrition>0)fed++;}
 a.ok(fed>20,'갉힌 죽순도 친구의 밥이 된다: '+fed);
 F.valid(s);
});

test('a field mouse bolts when a friend comes near and keeps that patch clear',()=>{
 let s=grove();
 const p=s.individuals.find(q=>q.active);
 Object.assign(p,{B:55,nutrition:55,energy:70});
 let fled=null;
 for(let i=0;i<900&&!fled;i++){
  s=F.step(s);
  const mice=L.mice(s);
  if(!mice.length)continue;
  const mouse=mice[0],count=mice.length;
  Object.assign(p,{x:mouse.x+.08,y:mouse.y});
  delete p.objectTask;delete p.stroll;delete p.walkPlan;
  s=F.step(s);
  if(L.mice(s).length<count)fled={mouse,hides:s.world.bambooLife.hides.slice()};
 }
 a.ok(fled,'친구가 다가오면 사라진다');
 a.equal(fled.hides.length,1);
 a.equal(fled.hides[0].until-s.worldTick,L.MOUSE.HIDE);
 a.ok(Math.hypot(fled.hides[0].x-fled.mouse.x,fled.hides[0].y-fled.mouse.y)<1e-9,'사라진 자리를 비워 둔다');
 F.valid(s);
});

test('the record survives a save round trip and a closed grove clears it',()=>{
 let s=run(grove(),900);
 a.ok(L.sticks(s).length+L.mice(s).length>0);
 const loaded=F.migrate(JSON.parse(JSON.stringify(s)),0);
 a.deepEqual(loaded.world.bambooLife,s.world.bambooLife);
 F.valid(loaded);
 const broken=JSON.parse(JSON.stringify(s));
 broken.world.bambooLife.stick.push({id:'bamboo-stick-9',x:9,y:9,up:0,climb:0,freeze:0});
 a.throws(()=>L.validate(broken),/대숲 이웃 기록/);
 A.run(F,s,'area','lower',false);
 s=run(s,2);
 a.equal(s.world.bambooLife,undefined,'대숲이 닫히면 기록도 비운다');
 F.valid(s);
});
