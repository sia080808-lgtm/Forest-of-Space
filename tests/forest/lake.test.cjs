// 0.9.0 동쪽 호수 물가 (SRS v2.33): region, water, unlock by walks after the forest has grown, saves
const {test}=require('node:test'),a=require('node:assert/strict');
const F=require('../../app/src/main/assets/web/engine'),W=F.World,Sp=F.Space;
const game=(seed=2)=>{const s=F.create(0,seed);s.started=true;s.environment.tutorialDone=true;s.recruitment.nextAttempt=1e9;return s;};
const fed=s=>{for(const p of s.individuals)Object.assign(p,{B:60,energy:80,nutrition:70,mood:90,damage:0,burden:0,wetRecovery:false,leafRecovery:false});};
const calm=s=>{s.weather.kind='sun';s.weather.intensity=0;s.weather.wind=5;s.weather.remaining=200;};
const three=s=>{const b=JSON.stringify(s.individuals[0]);while(s.individuals.filter(p=>p.active).length<3){const q=JSON.parse(b);q.id='lk'+s.individuals.length;q.x=.3+.1*s.individuals.length;q.y=.6;s.individuals.push(q);}};

test('lake ice forms from the winter boundary and persists through changing weather',()=>{
 const s=game(),p=s.individuals[0],middle={x:W.LAKE.cx,y:W.LAKE.cy};
 W.openLake(s);s.environment.climate='C03';s.environment.climateMode='fixed';s.worldTick=10799;
 calm(s);F.step(s);
 a.deepEqual(W.iceState(s),{stage:'forming',amount:0});
 a.equal(Sp.walkable(s,middle,p.id),false);
 a.equal(Sp.placement(s,p.id,middle,false).ok,false);
 for(let t=0;t<W.ICE.freeze/2;t++)F.step(s);
 a.deepEqual(W.iceState(s),{stage:'forming',amount:.5});
 a.equal(Sp.walkable(s,middle,p.id),false);
 for(let t=0;t<W.ICE.freeze/2;t++)F.step(s);
 a.equal(W.iceEntry(s),true);
 a.equal(Sp.walkable(s,middle,p.id),true);
 s.weather.kind='snow';s.weather.intensity=80;F.step(s);
 calm(s);F.step(s);
 a.equal(W.iceState(s).amount,1);
 F.valid(F.migrate(F.clone(s)));
 const dry=game();W.openLake(dry);dry.environment.climate='C04';dry.worldTick=10990;
 a.equal(W.liquidLake(dry),true);
});

test('during spring thaw only friends already on ice can cross it to the shore',()=>{
 const s=game();
 W.openLake(s);three(s);fed(s);
 s.environment.climate='C03';s.environment.climateMode='fixed';s.worldTick=14398;
 calm(s);F.step(s);
 const [first,second,onLand]=s.individuals;
 Object.assign(first,{x:2.18,y:.55});Object.assign(second,{x:2.34,y:.56});
 Object.assign(onLand,{x:1.36,y:.56});
 const middle={x:2.25,y:.56},far={x:3.12,y:.56};
 F.step(s);
 a.equal(W.iceState(s).stage,'leaving');
 a.equal(Sp.walkable(s,middle,onLand.id),false);
 a.equal(Sp.segment(s,onLand,far,onLand.id),false);
 a.equal(Sp.placement(s,onLand.id,middle,false).ok,false);
 a.ok(first.motion.distance>0&&second.motion.distance>0);
 for(let t=1;t<W.ICE.leave;t++){
  F.step(s);
  a.equal(W.inWater(s,onLand),false);
  if(!W.inWater(s,first)&&!W.inWater(s,second))break;
 }
 a.ok(s.worldTick<14400+W.ICE.leave,'both reached land during the exit window');
 a.ok(!W.inWater(s,first)&&!W.inWater(s,second));
 s.worldTick=14400+W.ICE.leave+15;
 a.equal(W.iceState(s).stage,'thawing');
 a.equal(W.iceEntry(s),false);
 a.equal(W.liquidLake(s),false);
 s.worldTick=14400+W.ICE.thaw;
 a.equal(W.liquidLake(s),true);
 F.valid(s);
});

test('legacy saves already on the ice retain a valid position and thin ice redirects a thirsty friend',()=>{
 const old=game(),middle={x:2.25,y:.56};
 W.openLake(old);old.worldTick=10818;old.version='1.3.13';
 Object.assign(old.individuals[0],middle);
 const loaded=F.migrate(old);
 a.equal(W.iceEntry(loaded),true);
 a.equal(loaded.individuals[0].x,middle.x);
 const fresh=game(),p=fresh.individuals[0];W.openLake(fresh);fed(fresh);calm(fresh);
 fresh.environment.climate='C03';fresh.environment.climateMode='fixed';fresh.worldTick=10816;
 Object.assign(p,{x:1.38,y:.55,B:20,nextObjectChoice:0});
 for(let i=0;i<5;i++)F.step(fresh);
 a.equal(W.iceState(fresh).stage,'forming');
 a.equal(p.stroll?.lake,undefined);
 a.ok(p.x<1.38,'thirsty walker heads away from the frozen shore');
 F.valid(fresh);
});

test('LK-01 a save without the lake keeps the forest only; the shore adds x 1.25..3.3 and walking stops at the water',()=>{
 const s=game();a.equal(W.lakeOpen(s),false);a.deepEqual(W.bounds(s),{x0:-.25,y0:-.25,x1:1.25,y1:1.25});a.equal(W.inWater(s,{x:1.7,y:.56}),false);
 s.world.regions=[...s.world.regions,'lakeshore'];a.equal(W.bounds(s).x1,3.3);
 const id=s.individuals[0].id;a.ok(Sp.walkable(s,{x:1.35,y:.56},id),'the shore');a.equal(Sp.walkable(s,{x:1.65,y:.56},id),false,'the water');
 a.ok(W.inWater(s,{x:1.7,y:.56})&&!W.inWater(s,{x:1.35,y:.56}));F.valid(s);
 const back=F.migrate(JSON.parse(JSON.stringify(s)));F.valid(back);a.equal(W.lakeOpen(back),true);
});
test('LK-02 the end of spring offers the lake and opening it spends 40 sunlight',()=>{
 const s=game();s.worldTick=200;F.step(s);a.equal(W.lakeOpen(s),false,'not during spring');
 s.worldTick=(s.environment.calendar?.start??0)+3600;F.step(s);
 a.equal(W.lakeOpen(s),false);a.equal(W.lakeReady(s),true);
 s.sunlight.balance=40;F.unlockArea(s,'lakeshore');
 a.equal(W.lakeOpen(s),true);a.equal(s.sunlight.balance,0);a.ok(Number.isSafeInteger(s.world.lake.openedAt));
 a.ok(s.events.some(e=>/호수로 가는 길이 열렸어요/.test(e.text)));F.valid(s);
});
test('LK-03 nothing can be placed on the water; a bad lake record is refused',()=>{
 const s=game();s.world.regions=[...s.world.regions,'lakeshore'];
 const moss=s.patches.find(p=>p.id==='moss');a.throws(()=>F.validateLayout(s,{[moss.id]:{x:1.56,y:.56}}),/물가/);
 const bad=game();bad.world.lake={ready:'yes',scents:0};a.throws(()=>F.valid(bad),/호수/);
 const bad2=game();bad2.world.regions=['forest','sea'];a.throws(()=>F.valid(bad2));
});
test('LK-04 water lilies appear at random on open water from late spring, grow through their stages, fade in autumn, clear in winter',()=>{
 const run=seed=>{const s=game(seed);s.world.regions=[...s.world.regions,'lakeshore'];const c0=s.environment.calendar?.start??0;const stages=new Set();
  for(let t=2400;t<7200;t++){s.worldTick=c0+t;W.lakeStep(s);for(const l of s.world.lake.lilies)stages.add(W.lilyStage(s,l));}
  return {s,stages,c0};};
 const {s,stages,c0}=run(2),L=s.world.lake.lilies;
 a.ok(L.length>=1&&L.length<=W.LILY.max,'count '+L.length);
 for(const l of L){a.ok(W.inWater(s,l)&&W.waterD(l.x,l.y)>.55&&W.waterD(l.x,l.y)<.94,'on open water');for(const m of L)if(m!==l)a.ok(Math.hypot(l.x-m.x,(l.y-m.y)*.62)>=W.LILY.gap);}
 for(const st of ['leaf','bud','half','full'])a.ok(stages.has(st),'saw '+st);F.valid(s);
 a.deepEqual(run(2).s.world.lake.lilies,L,'same seed, same lilies');
 for(let t=7200;t<7200+1000;t++){s.worldTick=c0+t;W.lakeStep(s);}a.ok(s.world.lake.lilies.every(l=>['sink','wither'].includes(W.lilyStage(s,l))),'autumn: sinking or withered');
 s.worldTick=c0+10800+5;W.lakeStep(s);a.equal(s.world.lake.lilies.length,0,'winter ice clears them');
 const bad=game();bad.world.regions=['forest','lakeshore'];bad.world.lake={ready:true,scents:3,lilies:[{id:'x',x:'1',y:.5,born:0}]};a.throws(()=>F.valid(bad),/호수/);
});
test('LK-05 the admin switch opens the shore at once (no growth conditions, no walks) and only once',()=>{
 const s=game();a.equal(W.openLake(s),true);a.equal(W.lakeOpen(s),true);a.equal(s.world.lake.scents,3);a.equal(W.openLake(s),false);a.equal(s.world.regions.filter(r=>r==='lakeshore').length,1);F.valid(s);
});
test('LK-06 lake neighbours: spring eggs grow into tadpoles and frogs, summer brings the pest and those that eat it, winter clears them',()=>{
 const s=game(3);W.openLake(s);const c0=s.environment.calendar?.start??0,kinds=new Set();
 for(let t=0;t<7200;t++){s.worldTick=c0+t;s.weather.wind=5;s.weather.kind='sun';W.lakeStep(s);for(const o of s.world.lake.life)kinds.add(o.kind);}
 for(const k of ['eggs','tadpole','frog','strider','snail','medaka','larva','dragonfly'])a.ok(kinds.has(k),'saw '+k+' ('+[...kinds]+')');
 for(const o of s.world.lake.life){if(['frog','nymph','dragonfly'].includes(o.kind))continue;a.ok(W.inWater(s,o),o.kind+' on the water');}
 for(const [k,n] of Object.entries(W.LIFE.cap))a.ok(s.world.lake.life.filter(o=>o.kind===k).length<=n,k+' cap');F.valid(s);
 // the pest bothers a friend standing next to it
 const p=s.individuals[0];s.world.lake.life.push({id:'lifeX',kind:'larva',x:1.45,y:.5,born:s.worldTick});p.x=1.45;p.y=.5;p.mood=50;p.active=true;W.lakeStep(s);a.ok(p.mood<50);
 s.worldTick=c0+10800+5;s.world.lake.nextLife=0;W.lakeStep(s);a.equal(s.world.lake.life.length,0,'winter clears them');
 const bad=game();bad.world.regions=['forest','lakeshore'];bad.world.lake={ready:true,scents:3,life:[{id:'x',kind:'shark',x:1.5,y:.5,born:0}]};a.throws(()=>F.valid(bad),/호수/);
});
test('warm summer larvae hatch in batches across both shallows and settle to a lower storm cap',()=>{
 const s=game(18);W.openLake(s);calm(s);s.climate.T=65;s.worldTick=3600;
 const larvae=()=>s.world.lake.life.filter(o=>o.kind==='larva');
 W.lakeStep(s);
 a.ok(larvae().length>=2&&larvae().length<=3,'the first birth is a batch');
 a.equal(new Set(larvae().map(o=>o.x<W.LAKE.cx)).size,1);
 for(let t=3601;t<=4200;t++){s.worldTick=t;W.lakeStep(s);a.ok(larvae().length<=8);}
 a.ok(larvae().length>4);
 a.equal(new Set(larvae().map(o=>o.x<W.LAKE.cx)).size,2);
 a.ok(larvae().every(o=>W.waterD(o.x,o.y)>=.8&&W.waterD(o.x,o.y)<1));
 Object.assign(s.weather,{kind:'rain',intensity:.9,wind:65});
 for(let t=4201;t<=4800;t++){s.worldTick=t;W.lakeStep(s);}
 a.ok(larvae().length>=2&&larvae().length<=4);
 a.equal(larvae().some(o=>o.born>4200),false);
 F.valid(F.migrate(F.clone(s)));
});
test('nearby hunters feed locally and leave a reserve of larvae and tadpoles',()=>{
 const s=game(18);W.openLake(s);s.worldTick=3600;s.weather.wind=45;
 const lake=s.world.lake,at=(id,kind,x,y,n)=>({id,kind,x,y,n,born:3300,rest:1e9});
 lake.life=[at('a','medaka',1.76,.74),at('b','beetle',1.76,.74),at('c','tadpole',1.69,.75,4),
  at('d','larva',1.70,.77),at('e','larva',1.73,.77),at('f','larva',2.85,.37),at('g','larva',2.84,.39)];
 const ids=()=>lake.life.filter(o=>o.kind==='larva').map(o=>o.id);
 for(let t=3600;t<4800;t+=60){s.worldTick=t;W.lakeStep(s);}
 a.deepEqual(ids(),['f','g']);
 a.equal(lake.life.find(o=>o.id==='c').n,2);
});
test('LK-07 lake events: frog surprise once a day, dragonfly emergence watched in the morning, summer-night fireflies, walking on winter ice',()=>{
 const s=game(4);s.world.regions=[...s.world.regions,'lakeshore'];const c0=s.environment.calendar?.start??0,p=s.individuals[0];p.active=true;
 // frog surprise (summer)
 s.world.lake??={ready:true,scents:3};s.worldTick=c0+3600+100;s.world.lake.life=[{id:'lifeF',kind:'frog',x:1.4,y:.5,born:s.worldTick}];s.world.lake.nextLife=1e12;p.x=1.42;p.y=.5;const ev=[];
 W.lakeStep(s,(st,type,text)=>ev.push(text));a.equal(W.reaction(s,p).kind,'startle');a.ok(ev.some(t=>/개구리/.test(t)));a.equal(s.world.lake.life[0].dive,s.worldTick);
 s.world.lake.life[0].dive=-1e9;s.worldTick+=30;W.lakeStep(s);a.notEqual(s.world.lake.life[0].dive,s.worldTick,'once a day for each friend');
 // dragonfly emergence: only in the morning, friends close by watch it
 const day=Math.ceil((c0+3600+1300)/1200)*1200;s.world.lake.life=[{id:'lifeN',kind:'nymph',x:1.47,y:.37,born:day-2000}];p.x=1.45;p.y=.4;p.mood=50;s.world.lake.nextLife=0;s.worldTick=day+700;W.lakeStep(s);a.equal(s.world.lake.life[0].kind,'nymph','not at night');
 s.worldTick=day+1200+50;s.world.lake.nextLife=0;W.lakeStep(s);a.equal(s.world.lake.life[0].kind,'dragonfly');a.ok(p.mood>50);a.equal(W.reaction(s,p).kind,'watch');a.ok(s.discoveries['lake-dragonfly']);
 // fireflies on a clear calm summer night (about half the nights)
 const nt=day+700,nn=Math.floor((nt-620)/1200);s.worldTick=nt;s.weather.kind='sun';s.weather.wind=5;s.world.lake.fx.fire={night:nn,on:true,seen:false};p.x=1.3;p.mood=50;W.lakeStep(s);a.ok(W.fireflies(s)&&p.mood>50);s.weather.kind='rain';a.equal(W.fireflies(s),false,'not in the rain');a.ok(s.discoveries['lake-fireflies']);
 // winter: ice is walkable and a small treat, thaw moves friends back to the shore
 s.worldTick=c0+10800+100;const q={x:1.6,y:.56};a.ok(W.frozen(s)&&W.onIce(s,q)&&F.Space.walkable(s,q,p.id));p.x=1.6;p.y=.56;p.mood=50;for(let i=0;i<120;i++){s.worldTick++;W.lakeStep(s);}a.ok(p.mood>50.9);
 s.worldTick=c0+14400+100;W.lakeStep(s);a.equal(W.inWater(s,p),false,'thawed: back on the shore');F.valid(s);
 const bad=game();bad.world.regions=['forest','lakeshore'];bad.world.lake={ready:true,scents:3,fx:{react:{x:{k:'dance',at:1}}}};a.throws(()=>F.valid(bad),/호수/);
});
test('manual relocation ends lakeside drinking and old saves cannot drink away from the shore',()=>{
 const s=game(5);W.openLake(s);s.worldTick=3660;calm(s);
 const p=s.individuals[0];Object.assign(p,{x:1.32,y:.5,B:25,energy:80,nutrition:70,mood:80});
 for(let t=0;t<90&&!(p.stroll?.lake==='drink'&&p.motion.water>0);t++){calm(s);F.step(s);}
 a.equal(p.stroll?.lake,'drink');a.ok(p.motion.water>0);
 const spot={x:.51,y:.67},water=s.ledger.lake,oldSave=F.clone(s);
 a.throws(()=>F.relocate(s,p.id,s.spring));a.equal(p.stroll?.lake,'drink');
 F.relocate(s,p.id,spot);
 a.equal(p.stroll,undefined);a.equal(p.walkPlan,undefined);
 const oldPet=oldSave.individuals[0];Object.assign(oldPet,spot,{settleUntil:s.worldTick+1});
 for(const state of [s,F.migrate(oldSave)]){
  for(let t=0;t<3;t++){calm(state);F.step(state);}
  a.equal(state.ledger.lake,water);
  a.notEqual(state.individuals[0].stroll?.lake,'drink');
 }
});

test('LK-08 a thirsty friend near the open shore walks to the water and drinks (lake inflow recorded); not when frozen; lake neighbours are remembered for the guide',()=>{
 const s=game(5);s.world.regions=[...s.world.regions,'lakeshore'];const c0=s.environment.calendar?.start??0;s.worldTick=c0+3600+100;calm(s);
 const p=s.individuals[0];Object.assign(p,{x:1.32,y:.5,B:15,energy:80,nutrition:70,mood:80,active:true});s.individuals=[p];
 let drank=0;const w0=F.totalWater(s);for(let t=0;t<400&&!drank;t++){calm(s);p.energy=80;p.nutrition=70;F.step(s);if((s.ledger.lake||0)>0&&p.stroll?.lake)drank=1;}
 a.ok(drank,'drank at the lake: '+JSON.stringify(p.stroll)+' '+p.action);a.ok(W.waterD(p.x,p.y)>=1.0,'on the shore, not in the water');
 for(let t=0;t<400&&p.stroll?.lake;t++){calm(s);F.step(s);}a.ok(p.B>=40,'drank up: '+p.B);a.ok(s.ledger.lake>20);F.valid(s);
 const w=game(5);w.world.regions=[...w.world.regions,'lakeshore'];w.worldTick=(w.environment.calendar?.start??0)+10800+100;a.equal(W.shorePoint(w,{x:1.32,y:.5}),null,'frozen: no drinking');
 const g=game(3);g.world.regions=[...g.world.regions,'lakeshore'];const g0=g.environment.calendar?.start??0;for(let t=0;t<7200;t+=60){g.worldTick=g0+t;g.weather.wind=5;g.weather.kind='sun';W.lakeStep(g);}
 a.ok(Object.keys(g.world.lake.seen).length>=6,'seen '+Object.keys(g.world.lake.seen));F.valid(g);
 const bad=game();bad.world.regions=['forest','lakeshore'];bad.world.lake={ready:true,scents:3,seen:{shark:1}};a.throws(()=>F.valid(bad),/호수/);
});
test('1.1.1 admin fill lake, fireflies stay the night, a far friend walks home instead of sleeping out',()=>{const F=require('../../app/src/main/assets/web/engine'),A=require('../../app/src/main/assets/web/admin'),W=require('../../app/src/main/assets/web/world'),Sp=require('../../app/src/main/assets/web/spatial');
 const fresh=()=>{const s=F.create(0,1);s.started=true;s.environment.tutorialDone=true;s.recruitment.nextAttempt=1e9;A.run(F,s,'openLake');return s;};
 // fill: summer gets lilies at mixed stages and the season's neighbours; winter adds nothing; save stays valid
 {const s=fresh();A.run(F,s,'season',1);A.run(F,s,'fillLake');const L=s.world.lake;a.ok(L.lilies.length>=6);a.ok(new Set(L.lilies.map(l=>W.lilyStage(s,l))).size>=2);a.ok(L.life.length>=10);F.valid(JSON.parse(JSON.stringify(s)));
  const w=fresh();A.run(F,w,'season',3);a.throws(()=>A.run(F,w,'fillLake'));}
 // fireflies: once out on a calm night they stay though the wind picks up (not in rain)
 {const s=fresh();A.run(F,s,'season',1);A.run(F,s,'time','night');s.weather.kind='sun';s.weather.wind=10;F.step(s);s.world.lake.fx.fire.on=true;F.step(s);a.ok(W.fireflies(s));s.weather.wind=40;a.ok(W.fireflies(s),'wind 40');s.weather.kind='rain';a.ok(!W.fireflies(s),'rain');}
 // a friend at the far east shore at night still reaches a spot (the old 30 s cap made it give up halfway)
 {const s=fresh();A.run(F,s,'season',1);const p=s.individuals[0];let q=null;for(let y=-.2;y<1.2&&!q;y+=.02){const c={x:3.0,y};if(Sp.walkable(s,c,p.id))q=c;}Object.assign(p,q,{B:55,nutrition:55,energy:70});A.run(F,s,'time','night');
  for(let t=0;t<200;t++)F.step(s);a.ok(p.x<1.2,'walked home: x '+p.x.toFixed(2));a.ok(!p.sleepHere);}});
test('1.1.2 lake life moves about: striders and medaka roam the water, eggs and the nymph stay, everything stays where it belongs',()=>{
 const s=game(3);W.openLake(s);const c0=s.environment.calendar?.start??0;s.worldTick=c0+3600+300;s.weather.kind='sun';s.weather.wind=5;W.fillLake(s);
 const L=s.world.lake.life,p0=new Map(L.map(o=>[o.id,{x:o.x,y:o.y}]));
 for(let i=0;i<900;i++){s.worldTick++;W.lakeStep(s);for(const o of s.world.lake.life){if(['frog','nymph','dragonfly'].includes(o.kind))continue;a.ok(W.inWater(s,o),o.kind+' stays on the water');}}
 const moved=k=>s.world.lake.life.filter(o=>o.kind===k&&p0.has(o.id)).map(o=>Math.hypot(o.x-p0.get(o.id).x,o.y-p0.get(o.id).y));
 a.ok(moved('strider').some(d=>d>.1),'a strider roamed '+moved('strider'));a.ok(moved('medaka').some(d=>d>.1),'medaka roamed');
 for(const k of ['eggs','nymph'])a.ok(moved(k).every(d=>d===0),k+' stays put');
 for(const o of s.world.lake.life)if(o.kind==='dragonfly')a.ok(W.waterD(o.x,o.y)<1.26,'dragonfly over the lake or its shore');
 F.valid(JSON.parse(JSON.stringify(s)));const bad=JSON.parse(JSON.stringify(s));bad.world.lake.life[0].tx='x';bad.world.lake.life[0].ty=1;a.throws(()=>F.valid(bad),/호수/);
});
// 1.2.5 (user: "호수 가는 길에서 멈추는 버그"): a second thirsty friend no longer heads for the spot another friend is drinking at
test('1.2.5 two thirsty friends pick different shore spots and both reach the water',()=>{const F=require('../../app/src/main/assets/web/engine'),W=require('../../app/src/main/assets/web/world.js'),a=require('node:assert/strict');
 const s=F.create(5,4);s.started=true;s.environment.tutorialDone=true;W.openLake(s);const [p]=s.individuals;const q={...F.clone(p),id:'p-two',name:'둘',x:p.x+.02,y:p.y+.02,active:true};s.individuals.push(q);
 const first=W.shorePoint(s,p);p.stroll={x:first.x,y:first.y,since:0,deadline:999,linger:60,lake:'drink'};const second=W.shorePoint(s,q);
 a.ok(Math.hypot(first.x-second.x,first.y-second.y)>=.08,'second spot is apart');p.x=first.x;p.y=first.y;a.ok(Math.hypot(W.shorePoint(s,q).x-first.x,W.shorePoint(s,q).y-first.y)>=.08,'a friend standing at the spot also counts');});

test('mosquito metamorphosis preserves prey for the lake and a saved dragonfly chase resolves once',()=>{
 const old=game(6);W.openLake(old);calm(old);
 old.worldTick=3660;old.climate.T=65;
 const lake=old.world.lake;
 lake.life=Array.from({length:6},(_,i)=>({id:'larva-'+i,kind:'larva',x:1.70+i*.006,y:.77,born:3300,rest:4000}));
 lake.life.push({id:'patrol',kind:'dragonfly',x:1.82,y:.77,born:3500,rest:4000});
 const s=F.migrate(JSON.parse(JSON.stringify(old)));
 const L=s.world.lake,life=L.life,events=[];
 const tick=()=>W.lakeStep(s,(_state,type,message)=>events.push({type,message}));
 tick();
 const pupa=life.find(o=>o.kind==='pupa');
 a.ok(pupa&&W.inWater(s,pupa));
 a.equal(pupa.rest,undefined);
 a.ok(life.filter(o=>o.kind==='larva').length>=5);
 for(let i=0;i<120;i++){s.worldTick++;tick();}
 a.equal(pupa.kind,'mosquito');
 a.ok(L.seen.larva!=null&&L.seen.pupa!=null&&L.seen.mosquito!=null);
 for(let i=0;i<4;i++){s.worldTick++;tick();}
 const start=W.mosquitoChase(s,s.worldTick);
 a.equal(start.hunter,'patrol');
 a.equal(start.prey,pupa.id);
 const middle=W.mosquitoChase(s,s.worldTick+1.5),end=W.mosquitoChase(s,s.worldTick+3);
 const target=W.mosquitoFlight(pupa,s.worldTick+3);
 a.notEqual(middle.x,start.x);
 a.deepEqual({x:end.x,y:end.y},{x:target.x,y:target.y});
 const saved=F.migrate(JSON.parse(JSON.stringify(s)));F.valid(saved);
 const caught=[];
 for(let i=0;i<7;i++){
  saved.worldTick++;
  W.lakeStep(saved,(_state,type,message)=>{if(type==='lake-feeding')caught.push(message);});
 }
 a.ok(life.some(o=>o.id===pupa.id));
 a.ok(!saved.world.lake.life.some(o=>o.id===pupa.id));
 a.deepEqual(caught,['잠자리가 물 위로 날아오른 모기를 낚아챘어요.']);
 a.equal(events.filter(e=>e.type==='lake-feeding').length,0);
 F.valid(saved);
});

test('adult mosquitoes leave without a hunter and active pursuits stop when the weather turns',()=>{
 const s=game(6);W.openLake(s);calm(s);
 s.worldTick=3700;s.climate.T=65;
 const lake=s.world.lake;
 const adult={id:'adult',kind:'mosquito',x:1.70,y:.77,born:3700};
 lake.life=[adult];lake.nextLife=4000;
 const mood=s.individuals[0].mood;
 for(let i=0;i<27;i++){s.worldTick++;W.lakeStep(s);}
 a.equal(lake.life.length,0);
 a.equal(s.individuals[0].mood,mood);
 lake.life=[{...adult,born:s.worldTick-4},{id:'patrol',kind:'dragonfly',x:1.82,y:.77,born:3500}];
 W.lakeStep(s);
 a.ok(W.mosquitoChase(s,s.worldTick));
 s.weather.kind='rain';
 a.equal(W.mosquitoesVisible(s),false);
 a.equal(W.mosquitoChase(s,s.worldTick),null);
 s.worldTick++;W.lakeStep(s);
 a.deepEqual(lake.life.map(o=>o.kind),['dragonfly']);
 a.equal(lake.mosquitoHunt,undefined);
 F.valid(s);
});
