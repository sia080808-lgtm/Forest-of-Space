// 0.8.5 빈 땅 산책 (user: "1번 ㄱㄱ"), 넓은 숲 전체의 눈·바람 잎, 고사리 액자 켜기/끄기
const {test}=require('node:test'),a=require('node:assert/strict');
const F=require('../../app/src/main/assets/web/engine'),O=F.Objects,Fx=require('../../app/src/main/assets/web/world-effects');
const V=require('../../app/src/main/assets/web/vitals');
const Space=require('../../app/src/main/assets/web/spatial');
const game=(seed=2)=>{const s=F.create(0,seed);s.started=true;s.environment.tutorialDone=true;s.recruitment.nextAttempt=1e9;return s;};
const fed=s=>{for(const p of s.individuals)Object.assign(p,{B:60,energy:80,nutrition:70,mood:90,damage:0,burden:0,wetRecovery:false,leafRecovery:false});};
const calm=s=>{s.weather.kind='sun';s.weather.intensity=0;s.weather.wind=5;s.weather.remaining=200;};
const outer=q=>q.x<0||q.x>1||q.y<0||q.y>1;
function hotWalk(kind){
 const s=game(),p=s.individuals[0];fed(s);calm(s);
 s.worldTick=F.Environment.SEASON_LEN+300;s.climate.T=80;
 Object.assign(s.environment,{climate:'C04',climateMode:'fixed'});
 Object.assign(p,{x:.47,y:.74});
 if(kind==='shore'){
  F.World.openLake(s);
  const q=F.World.nearShore(s,{x:1.1,y:.6});
  Object.assign(p,{x:q.x-.22,y:q.y});
 }else if(kind==='tree'){
  Object.assign(s.patches.find(q=>q.id==='shade'),{x:1.05,y:.25});
  s.world.trees=[{id:'zelkova-1',x:.72,y:.87}];
 }
 p.stroll={x:p.x,y:p.y,arrivedAt:s.worldTick,since:s.worldTick,deadline:s.worldTick+90,linger:40};
 p.nextObjectChoice=0;
 return {s,p};
}

test('a normal wind-meadow stroll uses a real bridge and the arch, rests, then returns',()=>{
 const A=require('../../app/src/main/assets/web/admin'),s=game(3),p=s.individuals[0],W=F.World;
 const {approach,arch,rest,northBank,walls}=W.WIND_MEADOW;
 A.run(F,s,'openCreek');
 A.run(F,s,'southScrollPreview',true);
 A.run(F,s,'season',2);A.run(F,s,'time','morning');A.run(F,s,'weather','sun');A.run(F,s,'stats','all','full');
 Object.assign(p,{x:arch.x,y:2.30,action:'wander',target:null});
 a.equal(Space.route(s,p,approach,p.id),null);
 const noBridge=F.clone(s);
 O.choose(noBridge,noBridge.individuals[0],()=>0);
 a.equal(noBridge.individuals[0].stroll?.windMeadow,undefined);
 s.sunlight.balance=500;
 F.placeStreamCrossing(s,{x:arch.x,y:2.44});
 const walker={...p,species:'superbum'};
 s.individuals[0]=walker;
 a.ok(Space.walkable(s,arch,walker.id),'the largest friend fits the gap');
 a.ok(Space.segment(s,approach,arch,walker.id));
 a.ok(walls.every(wall=>!Space.walkable(s,wall,walker.id)));
 s.individuals[0]=p;
 const rolls=[.3,0];
 O.choose(s,p,()=>rolls.shift()??.99);
 a.equal(p.stroll?.windMeadow,1);
 const flood=F.clone(s);
 F.step(flood);
 A.run(F,flood,'weather','rain');
 flood.world.streamWater={rise:.719,closed:false};
 F.step(flood);
 a.equal(W.streamClosed(flood),true);
 a.deepEqual(flood.individuals[0].creekRouteChange.point,approach);
 F.valid(flood);
 A.run(F,flood,'southScrollPreview',false);
 a.equal(flood.individuals[0].creekRouteChange,undefined);
 F.valid(flood);
 const seen=new Map();
 let rested=0;
 for(let i=0;i<140&&p.stroll?.windMeadow;i++){
  const before=p.stroll.windMeadow;
  F.step(s);
  if(before!==p.stroll?.windMeadow)seen.set(before,{x:p.x,y:p.y});
  if(p.motion?.kind==='rest'&&p.stroll?.windMeadow===3){
   rested++;
   a.deepEqual({x:p.x,y:p.y},rest);
   if(rested===1){
    a.throws(()=>F.storeStreamCrossing(s,W.streamCrossings(s)[0].id),/돌아올 길이 막혀요/);
    const saved=F.migrate(JSON.parse(JSON.stringify(s)),0);
    a.deepEqual(saved.individuals[0].stroll,p.stroll);
    const roster=F.clone(saved);
    A.run(F,roster,'welcome','maria');
    F.roster(roster,p.id,false);
    a.equal(roster.individuals[0].stroll,undefined);
    F.roster(roster,p.id,true);
    a.ok(W.inside(roster,roster.individuals[0]));
    F.valid(roster);
    const thirsty=saved.individuals[0];
    thirsty.B=8;
    F.step(saved);
    a.notEqual(thirsty.stroll?.windMeadow,3);
    a.ok(thirsty.objectTask?.reason==='water'||thirsty.stroll?.lake==='drink');
   }
  }
 }
 a.equal(rested,13);
 a.deepEqual(seen.get(1),approach);
 a.deepEqual(seen.get(2),arch);
 a.deepEqual(seen.get(4),arch);
 a.ok(Space.distance(seen.get(5),northBank)<.001);
 a.ok(p.windMeadowAfter>s.worldTick);
 O.choose(s,p,()=>0);
 a.equal(p.stroll?.windMeadow,undefined);
 F.valid(s);
});

test('after 15 hot seconds a friend finds nearby relief, walks there and rests for 24 seconds',()=>{
 for(const [kind,target,cooled] of [['shade','shade',65],['tree','shade',67],['shore','shore',69]]){
  const {s,p}=hotWalk(kind);
  for(let i=0;i<15;i++){F.step(s);a.equal(p.stroll?.heat,undefined);}
  F.step(s);
  a.equal(p.stroll?.heat,target);
  a.equal(s.worldTick-p.heatSince,15);
  a.match(O.reason(s,p),/더위를 식히러/);
  for(let i=0;i<22&&p.stroll?.arrivedAt==null;i++)F.step(s);
  const arrived=p.stroll?.arrivedAt;
  a.ok(arrived);
  a.equal(Math.round(V.temperature(s,p).value),cooled);
  const copy=F.migrate(JSON.parse(JSON.stringify(s)));
  a.deepEqual(copy.individuals[0].stroll,p.stroll);
  while(s.worldTick<arrived+23){
   F.step(s);
   a.equal(p.motion.kind,'rest');
   a.match(O.reason(s,p),/앉아 더위를 식히고/);
  }
  F.step(s);
  a.equal(p.stroll,undefined);
  F.valid(s);
 }
});

test('a friend takes a short detour to shade when the path straight there is blocked',()=>{
 const {s,p}=hotWalk('shade'),start={x:.543,y:.525};
 Object.assign(p,start);
 Object.assign(p.stroll,start);
 a.equal(V.temperature(s,p).value,80);
 for(let i=0;i<16;i++)F.step(s);
 a.equal(p.stroll?.heat,'shade');
 a.equal(Space.segment(s,start,p.stroll,p.id),false);
 for(let i=0;i<22&&p.stroll?.arrivedAt==null;i++)F.step(s);
 a.ok(p.stroll?.arrivedAt);
 a.equal(V.temperature(s,p).value,65);
 F.valid(s);
});

test('saved heat walks keep their original rest, walk deadline and retry time',()=>{
 const {s,p}=hotWalk('shade');
 for(let i=0;i<16;i++)F.step(s);
 for(let i=0;i<22&&p.stroll?.arrivedAt==null;i++)F.step(s);
 const arrived=p.stroll?.arrivedAt;
 a.ok(arrived);
 Object.assign(p.stroll,{linger:12,deadline:p.stroll.since+20});
 p.heatAfter=s.worldTick+30;
 const copy=F.migrate(JSON.parse(JSON.stringify(s))),friend=copy.individuals[0];
 a.deepEqual(friend.stroll,p.stroll);
 a.equal(friend.heatAfter,p.heatAfter);
 while(copy.worldTick<arrived+11)F.step(copy);
 a.equal(friend.stroll?.heat,'shade');
 F.step(copy);
 a.equal(friend.stroll,undefined);
 F.valid(copy);
});

test('a cooler interval resets the heat timer and urgent water or a changed layout ends the cooling walk',()=>{
 const {s,p}=hotWalk('shade');
 for(let i=0;i<10;i++)F.step(s);
 s.climate.T=65;F.step(s);
 a.equal(p.heatSince,undefined);
 s.climate.T=80;
 for(let i=0;i<15;i++){F.step(s);a.equal(p.stroll?.heat,undefined);}
 for(let i=0;i<5&&!p.stroll?.heat;i++)F.step(s);
 a.equal(p.stroll?.heat,'shade');
 const layout=F.clone(s);
 layout.layoutRevision++;
 F.step(layout);
 a.equal(layout.individuals[0].stroll?.heat,undefined);
 p.B=18;F.step(s);
 a.equal(p.stroll?.heat,undefined);
 a.equal(p.objectTask?.reason,'water');
 a.ok(p.heatAfter>s.worldTick);
});

test('a summer friend below 70 still picks shade that reaches the comfort range',()=>{
 const {s,p}=hotWalk('shade');
 s.worldTick=F.Environment.SEASON_LEN+190;
 s.climate.T=69;
 s.environment.climate='C01';
 Object.assign(p.stroll,{arrivedAt:s.worldTick,since:s.worldTick,deadline:s.worldTick+90});
 for(let i=0;i<25&&!p.stroll?.heat;i++)F.step(s);
 a.ok(s.climate.T>=68&&s.climate.T<70);
 a.equal(p.stroll?.heat,'shade');
 for(let i=0;i<22&&p.stroll?.arrivedAt==null;i++)F.step(s);
 a.ok(p.stroll.arrivedAt);
 a.equal(V.temperature(s,p).value,65);
 F.valid(s);
});

test('ST-01 a free friend sometimes walks out to the open ground, lingers there and then chooses again (no resource used)',()=>{
 const s=game(2),p=s.individuals[0];let started=0,arrived=0,ended=0,out=0,prev=null;
 s.worldTick=200;for(let t=0;t<410;t++){fed(s);calm(s);F.step(s);const r=p.stroll;
  if(r&&(!prev||prev.since!==r.since)){started++;a.ok(outer(r)||Math.hypot(r.x-.5,r.y-.5)>.3,'target on the open ground '+JSON.stringify(r));a.equal(p.objectTask,undefined);}
  if(r&&r.arrivedAt!=null&&(!prev||prev.arrivedAt==null))arrived++;if(prev&&!r)ended++;if(r?.arrivedAt!=null&&outer(p))out++;
  if(r)a.match(O.reason?O.reason(s,p)||'':'',/산책|둘러보고|두리번|냄새|앉아 쉬고/);prev=r?{...r}:null;}
 a.ok(started>=2&&arrived>=1&&ended>=1,`started ${started} arrived ${arrived} ended ${ended}`);a.ok(out>0,'stood on the open ground');F.valid(s);
 const back=F.migrate(JSON.parse(JSON.stringify(s)));F.valid(back);
});
test('ST-02 night, rain or a need ends the walk at once',()=>{
 const s=game(2),p=s.individuals[0];fed(s);calm(s);s.worldTick=300;
 p.stroll={x:-.12,y:.5,since:300,deadline:390,linger:20};p.nextObjectChoice=0;s.worldTick=800;F.step(s);   // deep night (1.0: 750..1050)
 a.equal(p.stroll,undefined,'night');a.equal(p.objectTask?.reason,'sleep');
 const r=game(2),q=r.individuals[0];fed(r);r.worldTick=300;q.stroll={x:-.12,y:.5,since:300,deadline:390,linger:20};q.nextObjectChoice=0;q.B=15;F.step(r);
 a.equal(q.stroll,undefined,'thirst');a.equal(q.objectTask?.reason,'water');
 const bad=game(2);bad.individuals[0].stroll={x:'x',y:.5,since:0,deadline:9,linger:9};a.throws(()=>F.valid(bad));
});
test('ST-03 snowfall follows the viewport and precipitation while wind-blown leaves follow world area',()=>{
 const s=game();
 const flakes=t=>{
  const draws=[];
  const c={save(){},restore(){},drawImage(_art,x,y,w,h){draws.push({x,y,w,h});}};
  Fx.snowfall(c,s,393,730,t);
  return draws;
 };
 a.deepEqual(flakes(1),[]);
 Object.assign(s.weather,{kind:'snow',intensity:35,wind:45,transition:0});
 const before=JSON.stringify(s),light=flakes(1);
 a.ok(light.length>0);
 a.notDeepEqual(light,flakes(2));
 a.equal(JSON.stringify(s),before);
 s.weather.intensity=60;
 const strong=flakes(1);
 a.ok(strong.length>light.length);
 a.deepEqual(strong.slice(0,light.length),light);
 s.environment.precipFrom={snow:0};
 s.weather.transition=10;
 a.deepEqual(flakes(1),[]);
 s.weather.transition=5;
 a.ok(flakes(1).length<strong.length&&flakes(1).length>0);
 s.weather.transition=0;
 s.settings.reducedMotion=true;
 a.deepEqual(flakes(1),flakes(2));
 a.ok(flakes(1).length<strong.length);
 s.settings.reducedMotion=false;
 const positions=[];
 const screen={save(){},restore(){},drawImage(_art,x){positions.push(x);}};
 Fx.snowfall(screen,s,393,730,600);
 s.weather.wind_dir=Math.PI;
 Fx.snowfall(screen,s,393,730,600.04);
 for(let i=0;i<strong.length;i++){
  const dx=Math.abs(positions[i+strong.length]-positions[i]);
  a.ok(Math.min(dx,405-dx)<3,'flakes move continuously when the wind reverses');
 }
 const countLeaves=area=>{
  let n=0;
  const c={save(){},restore(){},translate(){},rotate(){},drawImage(){n++;}};
  Fx.particles(c,s,540,864,3,{terrain:{}},area);
  return n;
 };
 a.ok(countLeaves(2.25)>countLeaves(1)*2);
 const src=require('fs').readFileSync(require('path').join(__dirname,'../../app/src/main/assets/web/scene.js'),'utf8');
 a.match(src,/ForestEffects\.particles\(c,s,bw\*w,bh\*h,phase,this\.assets,bw\*bh\)/);
 a.match(src,/this\.shelterDebug\(\);c\.restore\(\);\s*ForestEffects\.rain\([^;]+;\s*ForestEffects\.snowfall\(c,s,this\.vw,this\.vh,phase\)/);
});
test('ST-04 the fern frame can be turned off and on (a setting; old saves keep it on)',()=>{
 const s=game();a.equal(s.settings.showFrame,true);delete s.settings.showFrame;F.valid(s);s.settings.showFrame=false;F.valid(s);s.settings.showFrame='no';a.throws(()=>F.valid(s));
 const src=require('fs').readFileSync(require('path').join(__dirname,'../../app/src/main/assets/web/scene.js'),'utf8');a.match(src,/drawFrame\(c,base\)\{const im=this\.assets\.frame;if\(!im\|\|this\.state\(\)\.settings\?\.showFrame===false\)return;/);
});
test('ST-05 0.8.7 light stroll poses: look around (turning), smell the grass, sit, stand up; card text follows; state untouched',()=>{
 const s=game(2),p=s.individuals[0];fed(s);calm(s);s.worldTick=200;p.x=-.1;p.y=.5;p.stroll={x:-.1,y:.5,since:190,deadline:280,linger:20,arrivedAt:200};p.nextObjectChoice=1e9;
 const at=e=>O.strollPose(s,p,200+e);a.equal(at(1).pose,'look');a.notEqual(at(1).face,at(1.5).face,'turns this way and that');a.equal(at(5).pose,'sniff');a.equal(at(15).pose,'sit');a.equal(at(19.5).pose,'idle');
 const before=JSON.stringify(s);for(const e of [1,5,15])O.strollPose(s,p,200+e);a.equal(JSON.stringify(s),before,'pure');
 s.worldTick=205;a.match(O.reason(s,p),/냄새/);s.worldTick=215;a.match(O.reason(s,p),/앉아 쉬고/);s.worldTick=201;a.match(O.reason(s,p),/두리번/);
 const src=require('fs').readFileSync(require('path').join(__dirname,'../../app/src/main/assets/web/scene.js'),'utf8');a.match(src,/strollPose\?\.\(s,p,s\.worldTick\+fraction\)/);a.match(src,/kind==='sniff'\?'drink':/);
});
test('ST-06 0.9.5 no frozen waiting: a friend with nowhere to sleep sleeps where it stands; card text follows',()=>{
 const s=game(2),p=s.individuals[0];fed(s);calm(s);s.worldTick=800;p.x=.5;p.y=.5;p.energy=30;
 // block every sleeping spot: make the friend think the shelter and rest spots are taken by giving them to others
 const base=JSON.stringify(p);for(let i=0;i<12;i++){const q=JSON.parse(base);q.id='z'+i;s.individuals.push(q);}   /* 1.0: more friends than every spot (9 fit now) */
 let slept=false;for(let t=0;t<400;t++){fed(s);for(const q of s.individuals)q.energy=Math.min(q.energy,40);calm(s);s.worldTick=800+t;F.step(s);for(const q of s.individuals){if(q.sleepHere){slept=true;a.match(O.reason(s,q),/그 자리에서 잠들었어요/);}}}
 a.ok(slept,'someone slept where it stood');F.valid(s);
});
test('ST-1.2.18 shore walks in every season (spring 30%, summer 50%, autumn 25%), morning walks can reach the eastern shore',()=>{const W=require('../../app/src/main/assets/web/world');
 const at=(season,tod)=>{const s=game(4);fed(s);calm(s);W.openLake(s);const k={spring:0,summer:1,autumn:2}[season];s.worldTick=Math.ceil(s.worldTick/1200)*1200+tod;s.environment.calendar.start=s.worldTick-k*3600-10;return s;};
 const seq=v=>{let i=0;return ()=>v[Math.min(i++,v.length-1)];};
 a.deepEqual({...O.SHORE_WALK},{spring:.3,summer:.5,autumn:.25,winter:.15});
 const nearWater=(s,q)=>[...Array(21)].some((_,j)=>W.inWater(s,{x:q.x+.15*Math.cos(j*.3),y:q.y+.15*Math.sin(j*.3)}));
 {const s=at('spring',100),p=s.individuals[0];const q=O.strollTarget(s,p,seq([.1,.9,.5]));a.ok(q?.view&&!q.cool&&!q.far,'a spring morning walk to the nearest shore');a.ok(nearWater(s,q));}
 for(const season of ['spring','summer','autumn']){
  const s=at(season,100),p=s.individuals[0];
  const q=O.strollTarget(s,p,seq([.1,.32,.97,.5]));
  a.ok(q?.far&&q.x>=W.LAKE.cx+W.LAKE.ru/3&&nearWater(s,q));
  p.stroll={...q,since:s.worldTick,deadline:s.worldTick+225,linger:10};
  for(let i=0;i<225&&p.stroll&&p.stroll.arrivedAt==null;i++){s.worldTick++;O.stroll(s,p);}
  a.ok(p.stroll?.arrivedAt&&p.x>W.LAKE.cx+W.LAKE.ru/3,'arrives on eastern shore in '+season);
 }
 {const s=at('spring',500),p=s.individuals[0];const q=O.strollTarget(s,p,seq([.1,.1,.5]));a.ok(q?.view&&!q.far,'no far walks in the afternoon');}
 {const s=at('autumn',100),p=s.individuals[0];a.ok(O.strollTarget(s,p,seq([.24,.9,.5]))?.view);a.ok(!O.strollTarget(s,p,seq([.26,.9,.5]))?.view,'autumn 25%');}
 {const s=at('summer',100),p=s.individuals[0];const q=O.strollTarget(s,p,seq([.4,.9,.5]));a.ok(q?.cool&&!q.view,'summer stays a cool-off walk');}
 {const s=at('spring',100),p=s.individuals[0];p.stroll={x:2,y:.5,view:true,since:s.worldTick,deadline:s.worldTick+90,linger:10};a.match(O.reason(s,p)||'',/호수|물가/);F.validate?.(s);}
});

test('a sunny winter ice walk reaches the lake, glides and stops when wind rises',()=>{
 const s=game(),p=s.individuals[0];fed(s);calm(s);
 s.world.regions.push('lakeshore');s.worldTick=(s.environment.calendar?.start??0)+10900;
 const target=O.strollTarget(s,p,()=>.35);a.ok(target?.ice);
 Object.assign(p,{x:target.x,y:target.y,stroll:{...target,since:s.worldTick,deadline:s.worldTick+225,linger:12}});
 O.stroll(s,p);a.equal(p.stroll.arrivedAt,s.worldTick);
 O.stroll(s,p);a.equal(p.stroll.gliding,true);a.ok(p.stroll.x>target.x);
 s.weather.wind=30;O.stroll(s,p);a.equal(p.stroll,undefined);
});
test('cool winter forest: a healthy friend leaves the garden, reaches ice and completes the return glide',()=>{
 const s=game(4),p=s.individuals[0];fed(s);F.World.openLake(s);s.worldTick=12000;
 s.environment.climate='C03';s.environment.climateMode='fixed';s.climate.T=25;
 let reached=false,turned=false;
 for(let t=0;t<350&&!turned;t++){
  calm(s);F.step(s);
  if(p.stroll?.ice&&F.World.onIce(s,p))reached=true;
  if(p.stroll?.glideLeg===2&&p.stroll.arrivedAt!=null)turned=true;
 }
 a.ok(reached);a.ok(turned);F.valid(s);
});
