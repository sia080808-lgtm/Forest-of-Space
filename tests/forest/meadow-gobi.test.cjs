const {test}=require('node:test');
const assert=require('node:assert/strict');
const F=require('../../app/src/main/assets/web/engine');
const A=require('../../app/src/main/assets/web/admin');
const Cards=require('../../app/src/main/assets/web/object-cards');
const Today=require('../../app/src/main/assets/web/today');
const {MeadowGobi:G,MeadowPuddles:P,World:W,Silvergrass:S,Environment:E}=F;

function meadow(){
 const s=F.create(0,25);
 s.started=true;
 for(const id of W.ADMIN_AREAS.slice(0,-1))A.run(F,s,'area',id,true);
 A.run(F,s,'season',1);A.run(F,s,'time','morning');A.run(F,s,'weather','sun');
 s.weather.remaining=240;
 s.world.meadowPuddles=P.active(s).map(p=>({...p,water:p.capacity}));
 return s;
}
const advance=(s,count)=>{for(let i=0;i<count;i++)F.step(s);};

function lowerMeadow(water,nutrition,bridge=true){
 const s=meadow();
 s.sunlight.balance=500;
 A.run(F,s,'area','lower',true);
 A.run(F,s,'season',2);   // 죽순이 없는 가을: 이 검사는 들판과 숲 사이의 전환을 본다
 A.run(F,s,'wind',5);
 if(bridge)F.placeStreamCrossing(s,{x:1.58,y:2.44});
 Object.assign(s.individuals[0],{x:1.56,y:W.SOUTH_SCROLL_END-.10,B:water,nutrition,energy:80});
 return s;
}
function soilForLowerMeadow(s){
 G.step(s);
 const g=s.world.meadowGobi;
 const mound={id:'gobi-soil-'+g.nextMound++,x:.93,y:3.70,U:1.5,W:0,born:s.worldTick,until:s.worldTick+500};
 g.mounds.push(mound);
 return mound;
}

test('friends deep in the meadow walk to nearby-region water and food before returning to the garden',()=>{
 const thirsty=lowerMeadow(22,65),drink=thirsty.individuals[0],pool=P.active(thirsty).at(-1);
 assert.ok(F.dist(drink,pool)>.68);
 advance(thirsty,1);
 assert.equal(drink.stroll?.puddle,pool.id);
 let drank=0;
 for(let i=0;i<70&&drink.stroll?.puddle===pool.id;i++){
  advance(thirsty,1);
  if(drink.motion.rainSip==='drink')drank+=drink.motion.water;
 }
 assert.ok(drank>0&&pool.water<pool.capacity);   // 1.3.222: 땅속 물이 스며 정확히 마신 만큼 줄지는 않는다
 assert.ok(drink.B>22);
 const hungry=lowerMeadow(52,16),eat=hungry.individuals[0],mound=soilForLowerMeadow(hungry);
 assert.ok(F.dist(eat,mound)>.90);
 advance(hungry,1);
 assert.equal(eat.objectTask?.object,mound.id);
 for(let i=0;i<70&&!eat.motion.nutrition;i++)advance(hungry,1);
 assert.ok(eat.motion.nutrition>0&&mound.U<1.5);
});

test('a saved trip to the garden can switch to water or food that becomes available in the meadow',()=>{
 for(const [water,nutrition,oldTarget] of [[22,65,'spring'],[52,16,'litter']]){
  const s=lowerMeadow(water,nutrition);
  for(const pool of P.active(s))pool.water=0;
  advance(s,1);
  assert.equal(s.individuals[0].objectTask?.object,oldTarget);
  const loaded=F.migrate(s,0),p=loaded.individuals[0];
  const source=oldTarget==='spring'?P.active(loaded).at(-1):soilForLowerMeadow(loaded);
  if(oldTarget==='spring')source.water=source.capacity;
  advance(loaded,7);
  assert.equal(p.stroll?.puddle??p.objectTask?.object,source.id);
  F.valid(loaded);
 }
});

test('when the meadow is dry and the spring unreachable a thirsty hungry friend can still eat',()=>{
 const s=lowerMeadow(22,16,false),p=s.individuals[0];
 const mound=soilForLowerMeadow(s);
 for(const pool of P.active(s))pool.water=0;
 advance(s,1);
 assert.equal(p.objectTask?.object,mound.id);
 for(let i=0;i<70&&!p.motion.nutrition;i++)advance(s,1);
 assert.ok(p.motion.nutrition>0&&mound.U<1.5);
});

test('five wild Gobi emerge on existing meadow saves and play together before scattering',()=>{
 const s=F.migrate(meadow(),0);
 assert.equal(s.world.meadowGobi,undefined);
 advance(s,1);
 const g=s.world.meadowGobi,first=g.actors.map(({x,y})=>[x,y]);
 assert.equal(g.actors.length,5);
 advance(s,8);
 assert.ok(g.play.ids.length>=2);
 assert.ok(g.actors.some(a=>a.mode==='roam'));
 assert.ok(g.actors.every((a,i)=>a.x!==first[i][0]||a.y!==first[i][1]));
 advance(s,20);
 assert.equal(g.play,undefined);
 assert.equal(g.actors.filter(a=>a.mode==='play').length,0);
 F.valid(s);
});

test('Gobi faces each step including small turns during group play and after loading',()=>{
 const s=meadow(),directions=new Set();
 let shortTurn,playStep=false;
 for(let i=0;i<20;i++){
  advance(s,1);
  for(const a of s.world.meadowGobi.actors){
   const dx=a.x-a.from.x;
   if(Math.abs(dx)<=1e-6)continue;
   const direction=Math.sign(dx);
   directions.add(direction);
   assert.equal(a.facing,direction);
   playStep||=a.mode==='play';
   if(!shortTurn&&Math.abs(dx)<.008){
    const legacy=structuredClone(s);
    legacy.world.meadowGobi.actors[a.id].facing=-direction;
    shortTurn={legacy,id:a.id,direction};
   }
  }
 }
 assert.deepEqual(directions,new Set([-1,1]));
 assert.ok(playStep&&shortTurn);
 const {legacy,id,direction}=shortTurn,loaded=F.migrate(legacy,0);
 for(const reduced of [false,true]){
  assert.equal(G.poses(loaded,loaded.worldTick+.5,reduced).find(p=>p.id===id).face,direction);
 }
});

test('Gobi walks around the wall and staircase and can use the gap between both arch piers',()=>{
 const s=meadow(),{Ruins:R}=F;
 advance(s,1);
 const wall=R.active(s,'fortress-wall');
 F.moveFortressRuin(s,{x:wall.x+.12,y:wall.y+.025,flip:true},wall.id);
 const moved=R.active(s,wall.id),stairs=R.active(s,R.STEPS),arch=W.meadowRuin(s);
 const trace=(x,y,start,end)=>{
  const g=s.world.meadowGobi,a=g.actors[0],path=[];
  delete g.play;g.nextPlay=s.worldTick+50;
  Object.assign(a,{x,y:y+start,goal:{x,y:y+end},until:s.worldTick+10,feedAt:s.worldTick+10,mode:'roam'});
  const stones=R.groundObstacles(s,.018);
  for(let i=0;i<5;i++){
   s.worldTick++;G.step(s);
   assert.ok(F.Space.segment(s,a.from,a,null,stones));
   path.push({x:a.x,y:a.y});
  }
  return path;
 };
 for(const [x,y] of [[moved.x-.242,moved.y],[stairs.x+.081,stairs.y]]){
  assert.ok(trace(x,y,-.20,.09).every(p=>p.y<y-.07||Math.abs(p.x-x)>.08));
 }
 for(const pier of W.meadowRuinWalls(arch)){
  assert.ok(trace(pier.x,pier.y,-.10,.10).every(p=>Math.abs(p.x-pier.x)>.03||p.y<pier.y-.04));
 }
 assert.ok(trace(arch.x,arch.y,-.10,.11).at(-1).y>arch.y+.05);
});

test('during group play two Gobi briefly wave their fronds in turn',()=>{
 const s=meadow(),wavers=new Set();
 advance(s,8);
 const play=s.world.meadowGobi.play;
 assert.ok(play);
 let positive=false,negative=false;
 while(s.worldTick<play.until){
  for(let frame=0;frame<10;frame++){
   const time=s.worldTick+frame/10;
   const waved=G.poses(s,time,false).filter(p=>p.flutter!==0);
   assert.ok(waved.length<=1);
   for(const p of waved){
    assert.ok(play.ids.includes(p.id));
    wavers.add(p.id);
    positive||=p.flutter>0;negative||=p.flutter<0;
   }
   assert.ok(G.poses(s,time,true).every(p=>p.flutter===0));
  }
  advance(s,1);
 }
 assert.equal(wavers.size,2);
 assert.ok(positive&&negative);
 assert.ok(G.poses(s,s.worldTick,false).every(p=>p.flutter===0));
});

test('buried Gobi replenish and leave edible soil that a hungry friend actually eats and saves',()=>{
 const s=meadow(),p=s.individuals[0];
 Object.assign(p,{x:.91,y:3.65,B:52,nutrition:34,energy:78});
 advance(s,20);
 const g=s.world.meadowGobi,a=g.actors.find(a=>a.mode==='down');
 assert.ok(a);
 assert.equal(G.poses(s,s.worldTick+.9,false).find(p=>p.id===a.id).depth,1);
 const stock=[a.water,a.nutrition];
 advance(s,4);
 assert.ok(a.water>stock[0]&&a.nutrition>stock[1]);
 advance(s,2);
 const mound=G.piles(s)[0],amount=mound.U;
 assert.ok(amount>=2.4&&amount<=3);
 const full=Cards.model(s,mound.id).metrics[0];
 assert.deepEqual(full,{id:'nutrition',label:'남은 양분',value:Cards.amount(amount),note:''});
 assert.equal(a.mode,'out');
 assert.deepEqual([mound.x,mound.y],[a.x,a.y]);
 const absorbed=s.objects.ledger.absorbed;
 advance(s,14);
 assert.equal(p.objectTask.object,mound.id);
 assert.ok(p.motion.nutrition>0);
 assert.ok(mound.U<amount);
 assert.ok(mound.lastEatenAt<=s.worldTick);
 assert.equal(s.world.silvergrassGobiSites,undefined);
 assert.ok(Number(Cards.model(s,mound.id).metrics[0].value)<Number(full.value));
 assert.equal(s.objects.ledger.absorbed,absorbed);
 const loaded=F.migrate(s,0);
 assert.equal(loaded.individuals[0].target,mound.id);
 assert.equal(G.pile(loaded,mound.id).U,mound.U);
 for(let i=0;i<180&&G.pile(loaded,mound.id);i++)advance(loaded,1);
 assert.ok(!G.pile(loaded,mound.id));
 assert.equal(Cards.render(loaded,mound.id),'');
 assert.notEqual(loaded.individuals[0].objectTask?.object,mound.id);
 const soil={x:mound.x,y:mound.y};
 assert.deepEqual(loaded.world.silvergrassGobiSites,{year:2,sites:[soil]});
 assert.equal(loaded.world.silvergrassReplanted,undefined);
 const winter=F.migrate(loaded,0);
 winter.environment.calendar.start=winter.worldTick-E.YEAR+1;
 const blocked=F.migrate(winter,0);
 F.moveMeadowPuddle(blocked,soil,P.active(blocked)[0].id);
 advance(blocked,1);
 assert.equal(blocked.world.silvergrassReplanted,undefined);
 assert.equal(blocked.world.silvergrassGobiSites,undefined);
 advance(winter,1);
 const cal=E.calendar(winter);
 assert.deepEqual([cal.id,cal.year,cal.into],['spring',2,0]);
 assert.equal(winter.world.silvergrassGobiSites,undefined);
 const base=S.layout(S.meadowAnchors(false),cal.year,winter.world.silvergrassWind,W.SOUTH_SCROLL_END);
 const roots=S.withReplanted(base,winter,cal);
 const baseBySeed=new Map(base.map(p=>[p.seed,p]));
 const moved=roots.filter(p=>p.x!==baseBySeed.get(p.seed).x||p.y!==baseBySeed.get(p.seed).y);
 assert.equal(roots.length,base.length);
 assert.equal(moved.length,1);
 const [sprout]=moved;
 assert.equal(sprout.born,cal.year);
 assert.equal(S.appearance(sprout,cal).stage,1);
 assert.ok(F.dist(sprout,soil)<.15);
 assert.ok(Math.abs(sprout.x-P.trailX(sprout.y-.04))>.26);
 assert.equal(S.contact(sprout,F.meadowObstructions(winter)),null);
 assert.ok(P.active(winter).every(p=>!S.nearBank(sprout,p)));
 assert.deepEqual(S.withReplanted(base,F.migrate(winter,0),cal),roots);
 F.valid(loaded);
});

test('an untouched mound cannot seed the meadow, and the last meal of winter can feed the spring renewal',()=>{
 const winter=meadow();
 winter.worldTick=E.YEAR-2;
 winter.environment.calendar.start=0;
 winter.environment.climateMode='fixed';
 Object.assign(winter.climate,{T:54,H:94,L:70});
 Object.assign(winter.weather,{kind:'sun',remaining:200,intensity:0,wind:5});
 G.step(winter);
 const t=winter.worldTick;
 const p=winter.individuals[0],g=winter.world.meadowGobi;
 Object.assign(p,{x:.93,y:3.717,B:52,nutrition:28,energy:75,mood:70});
 const mound={id:'gobi-soil-'+g.nextMound++,x:.93,y:3.70,U:.025,W:0,born:t,until:t+500};
 g.mounds.push(mound);
 const empty=F.clone(winter);
 Object.assign(G.pile(empty,mound.id),{born:t-499,until:t+1});
 advance(empty,2);
 assert.equal(empty.world.silvergrassGobiSites,undefined);
 assert.equal(empty.world.silvergrassReplanted,undefined);
 advance(winter,1);
 assert.equal(winter.worldTick,E.YEAR-1);
 assert.equal(p.motion.nutrition,.025);
 assert.equal(mound.U,0);
 assert.equal(mound.lastEatenAt,E.YEAR-1);
 const loaded=F.migrate(winter,0),dry=F.clone(loaded);
 dry.climate.H=20;
 for(const pool of P.active(dry))pool.water=0;
 advance(dry,1);
 assert.equal(dry.world.silvergrassGobiSites,undefined);
 assert.equal(dry.world.silvergrassReplanted,undefined);
 advance(loaded,1);
 assert.ok(W.streamIce(loaded)>.30);
 assert.equal(Object.values(loaded.world.silvergrassReplanted).filter(p=>p.born===2).length,1);
 F.valid(loaded);
});

test('dry soil and ice do not yield new mounds, and locking the meadow hides its residents and food',()=>{
 const s=meadow();
 Object.assign(s.climate,{T:68,H:37});
 for(const p of P.active(s))p.water=0;
 for(let i=0;i<90;i++){s.worldTick++;G.step(s);}
 assert.equal(G.piles(s).length,0);
 assert.equal(s.world.meadowGobi.actors.length,5);
 A.run(F,s,'season',3);A.run(F,s,'time','noon');s.climate.T=10;
 for(const p of P.active(s))p.water=p.capacity;
 for(let i=0;i<90;i++){s.worldTick++;G.step(s);}
 assert.equal(G.piles(s).length,0);
 A.run(F,s,'area','meadow',false);
 assert.deepEqual(G.poses(s,s.worldTick,false),[]);
 assert.deepEqual(G.piles(s),[]);
 assert.equal(s.world.meadowGobi.actors.length,5);
 F.valid(s);
});

test('Gobi keeps feeding from damp ground when all four food spots are occupied',()=>{
 const s=meadow(),start=s.worldTick;
 Object.assign(s.climate,{T:61,H:76});
 while(G.piles(s).length<4&&s.worldTick-start<480){s.worldTick++;G.step(s);}
 assert.equal(G.piles(s).length,4);
 const g=s.world.meadowGobi,born=g.nextMound,recovered=new Set();
 for(let i=0;i<140;i++){
  const buried=g.actors.filter(a=>a.mode==='down').map(a=>[a,a.water,a.nutrition]);
  s.worldTick++;G.step(s);
  for(const [a,water,nutrition] of buried)if(a.water>water&&a.nutrition>nutrition)recovered.add(a.id);
  assert.equal(G.piles(s).length,4);
 }
 assert.ok(recovered.size>=3);
 assert.equal(g.nextMound,born);
 F.valid(s);
});

test('uncollected food settles gradually and matches after loading and stepping across missed ticks',()=>{
 const s=meadow();
 advance(s,26);
 const mound=G.piles(s)[0],id=mound.id,full=mound.U;
 const start=mound.born+600,middle=mound.born+900,end=mound.until;
 s.worldTick=start;G.step(s);
 assert.equal(G.pile(s,id).U,full);
 s.worldTick=middle;G.step(s);
 assert.ok(Math.abs(G.pile(s,id).U-full/2)<1e-8);
 const loaded=F.migrate(s,0);
 for(let i=middle+1;i<end;i++){
  s.worldTick=i;G.step(s);
 }
 loaded.worldTick=end-1;G.step(loaded);
 assert.ok(Math.abs(G.pile(s,id).U-full/600)<1e-8);
 assert.ok(Math.abs(G.pile(loaded,id).U-G.pile(s,id).U)<1e-8);
 loaded.worldTick=end;G.step(loaded);
 assert.equal(G.pile(loaded,id),undefined);
});

test('Gobi bed down in stages, stop play and production at night, and wake in stages',()=>{
 const s=meadow();
 Object.assign(s.climate,{T:60,H:76});
 s.worldTick=540;G.step(s);
 const g=s.world.meadowGobi;
 s.worldTick=544;
 while(s.worldTick<580){s.worldTick++;G.step(s);}
 assert.ok(g.actors.some(p=>p.mode==='sleep'||p.mode==='bed'));
 assert.ok(g.actors.some(p=>!['sleep','bed'].includes(p.mode)));
 while(s.worldTick<620){s.worldTick++;G.step(s);}
 assert.ok(g.actors.every(p=>p.mode==='sleep'));
 assert.equal(g.play,undefined);
 const next=g.nextMound,positions=g.actors.map(p=>[p.x,p.y]);
 for(let i=0;i<70;i++){s.worldTick++;G.step(s);}
 assert.equal(g.nextMound,next);
 assert.deepEqual(g.actors.map(p=>[p.x,p.y]),positions);
 assert.ok(G.poses(s,s.worldTick,true).every(p=>p.fold===1&&p.depth===1&&p.hop===0));
 const loaded=F.migrate(s,0);
 loaded.worldTick=1140;G.step(loaded);
 assert.equal(loaded.world.meadowGobi.actors[0].mode,'wake');
 assert.ok(loaded.world.meadowGobi.actors.slice(1).every(p=>p.mode==='sleep'));
 assert.equal(loaded.world.meadowGobi.nextMound,next);
 F.valid(loaded);
});

test('daily mound production follows damp, drought and winter thaw conditions without depending on customers',()=>{
 for(const [season,humidity,water,min,max] of [[1,76,1,3,4],[1,37,.72,1,2],[1,37,0,0,0],[3,76,1,1,1]]){
  const s=meadow();
  A.run(F,s,'season',season);
  Object.assign(s.climate,{T:60,H:humidity});
  if(season===3){
   s.world.lake.ice={year:F.Environment.calendar(s).year,start:-90};
   // 1.3.165: 흙은 겨울 진행도만 본다(웅덩이의 FREEZE_LIMIT과 다른 기준).
   assert.equal(F.World.streamIce(s),1);
  }
  for(const pool of P.active(s))pool.water=pool.capacity*water;
  for(;s.worldTick<620;s.worldTick++){
   G.step(s);
   s.world.meadowGobi.mounds.length=0;
  }
  const made=s.world.meadowGobi.nextMound-1;
  assert.ok(made>=min&&made<=max,`season=${season} humidity=${humidity}, made ${made}`);
 }
});

test('an old save keeps all six existing mounds and their original stock and lifespan',()=>{
 const s=meadow();G.step(s);
 const g=s.world.meadowGobi;
 for(let i=0;i<6;i++)g.mounds.push({id:'gobi-soil-'+g.nextMound++,x:1.25+i*.20,y:3.48,U:1.6,W:0,born:s.worldTick,until:s.worldTick+500});
 const loaded=F.migrate(s,0);
 assert.deepEqual(G.piles(loaded),g.mounds);
 const born=g.nextMound;
 for(let i=0;i<60;i++){loaded.worldTick++;G.step(loaded);}
 assert.equal(loaded.world.meadowGobi.nextMound,born);
 assert.equal(G.piles(loaded).length,6);
 F.valid(loaded);
});

test('an actual nutrient debit can cue one nearby Gobi with the ordinary nutrition rate',()=>{
 const s=meadow(),O=F.Objects,p=s.individuals[0];
 G.step(s);
 const g=s.world.meadowGobi,a=g.actors[0];
 const mound={id:'gobi-soil-'+g.nextMound++,x:a.x+.12,y:a.y,U:2.7,W:0,born:s.worldTick,until:s.worldTick+1200};
 g.mounds.push(mound);
 Object.assign(p,{x:mound.x,y:mound.y,nutrition:33,motion:{}});
 const regular=O.patch(s,'litter'),rate=.025;
 regular.U=2.7;
 const feed=source=>{
  const requests=[];
  O.requestNutrition(s,p,requests,source,'U',source.id,rate,()=>{});
  assert.equal(a.mealLookAt,undefined);
  O.grant(requests);
 };
 feed(regular);
 assert.equal(a.mealLookAt,undefined);
 const previous=p.nutrition;
 feed(mound);
 assert.equal(a.mealLookAt,s.worldTick);
 assert.ok(Math.abs(p.nutrition-previous-rate)<1e-8);
 assert.ok(Math.abs(mound.U-regular.U)<1e-8);
 const reply=G.poses(s,s.worldTick+.5,false).find(v=>v.id===a.id);
 assert.ok(reply.flutter!==0&&reply.face===1);
 assert.equal(G.poses(s,s.worldTick+.5,true).find(v=>v.id===a.id).flutter,0);
 const looked=a.mealLookAt;
 s.worldTick++;
 G.noticeMeal(s,mound);
 assert.equal(a.mealLookAt,looked);
});

function passingGobiPlay(){
 const s=meadow(),p=s.individuals[0];
 A.run(F,s,'wind',5);
 advance(s,12);
 F.Objects.release(s,p);
 Object.assign(p,{x:2.10,y:3.68,B:56,nutrition:62,energy:75,windMeadowAfter:0,
  stroll:{x:2.12,y:3.42,since:s.worldTick,deadline:s.worldTick+50,linger:12},nextObjectChoice:s.worldTick+20});
 assert.ok(s.world.meadowGobi.play?.ids.length>=2);
 return s;
}

test('a free walker sits to watch the real group, gets a leaf wave, and resumes the same walk',()=>{
 let s=passingGobiPlay();
 const p=s.individuals[0],walk={...p.stroll},spot={x:p.x,y:p.y};
 for(let i=0;i<4;i++){
  s=F.step(F.copyForTick(s));
  const watcher=s.individuals[0],play=s.world.meadowGobi.play;
  assert.equal(watcher.motion.kind,'rest');
  assert.ok(watcher.motion.quietSeat&&watcher.motion.gobiWatch);
  assert.deepEqual({x:watcher.x,y:watcher.y},spot);
  assert.deepEqual(watcher.stroll,{...walk,deadline:walk.deadline+i+1});
  if(i===1){
   const a=s.world.meadowGobi.actors[play.watch.reply];
   assert.deepEqual(a.from,{x:a.x,y:a.y});
   assert.ok(G.poses(s,s.worldTick+.35,false).find(q=>q.id===a.id).flutter!==0);
   assert.equal(G.poses(s,s.worldTick+.35,true).find(q=>q.id===a.id).flutter,0);
  }
 }
 const events=s.events.filter(e=>e.type==='gobi-watch');
 assert.equal(events.length,1);
 const record=Today.collect(s).history.find(row=>row.eventId===events[0].id);
 assert.deepEqual(record.target,{point:events[0].viewPoint,neighbor:true});
 F.step(s);
 assert.ok(s.individuals[0].motion.distance>0);
 assert.equal(s.individuals[0].stroll.since,walk.since);
 assert.equal(s.events.filter(e=>e.type==='gobi-watch').length,1);
 const restored=F.migrate(s,0);
 assert.deepEqual(Today.collect(restored).history.find(row=>row.eventId===events[0].id).target,record.target);
 A.run(F,restored,'area','meadow',false);
 assert.equal(Today.collect(restored).history.find(row=>row.eventId===events[0].id).target,null);
 F.valid(restored);

 const another=passingGobiPlay();
 another.world.meadowGobi.watchStoryDay=Math.floor(another.worldTick/F.Environment.DAY_SECONDS);
 advance(another,4);
 assert.ok(another.individuals[0].motion.gobiWatch);
 assert.ok(!another.events.some(e=>e.type==='gobi-watch'));
});

test('thirst, being held, or leaving the world interrupts watching without a history entry',()=>{
 for(const cause of ['thirst','held','hidden']){
  const s=passingGobiPlay(),p=s.individuals[0];
  F.step(s);
  assert.ok(p.motion.gobiWatch);
  if(cause==='thirst')p.B=18;
  F.step(s,cause==='held'?{held:p.id}:cause==='hidden'?{visible:false}:{});
  assert.equal(p.motion.gobiWatch,undefined);
  if(cause==='thirst')assert.equal(p.action,'drink');
  advance(s,7);
  assert.ok(!s.events.some(e=>e.type==='gobi-watch'));
 }
});

function leafHelper(species){
 const s=meadow();
 A.run(F,s,'wind',5);
 s.environment.climateMode='fixed';
 s.recruitment.nextAttempt=1e9;
 Object.assign(s.climate,{T:60,H:76,L:65});
 Object.assign(s.individuals[0],{species,x:1.05,y:3.31,B:68,energy:84,nutrition:75,
  nextObjectChoice:s.worldTick+14,...(species==='ridley'?{settleUntil:s.worldTick+250}:{})});
 return s;
}

test('Ridley ants carry a mature tuft leaf and advance a normal harvest across a reload',()=>{
 let s=leafHelper('ridley'),first,carried;
 for(let i=0;i<160&&!s.events.some(e=>e.type==='gobi-ant-harvest');i++){
  F.step(s);F.valid(s);
  const g=s.world.meadowGobi;
  if(g.harvest)first??=g.harvest.last;
  if(!carried&&g.aid?.trip){
   const trip=g.aid.trip;
   assert.equal(trip.host,s.individuals[0].id);
   assert.ok(S.oldLeafSites(s,trip.leaf,.001).length);
   assert.ok(G.aidView(s,trip.pick+.65,false).workers.some(q=>q.loaded));
   carried=true;
   s=F.migrate(JSON.parse(JSON.stringify(s)));
  }
 }
 const visit=s.events.find(e=>e.type==='gobi-ant-harvest'),g=s.world.meadowGobi;
 assert.ok(carried&&visit&&visit.tick-first>=85&&visit.tick-first<125);
 assert.equal(g.harvest.count,2);
 assert.equal(g.mounds.length,2);
 assert.equal(g.aid.ant,undefined);
 assert.equal(s.events.filter(e=>e.type==='gobi-ant-aid').length,1);
 assert.ok(g.mounds.every(q=>q.U>=2.4&&q.U<=3));
});

test('Corona sweeps a mature tuft and the next actual dig yields one separately edible smaller mound',()=>{
 const s=leafHelper('jureong'),p=s.individuals[0],motions=new Set();
 for(let i=0;i<85&&!s.events.some(e=>e.type==='gobi-corona-harvest');i++){
  F.step(s);F.valid(s);
  const phase=p.motion.meadowLeaf?.phase;
  if(phase)motions.add(phase);
 }
 const g=s.world.meadowGobi,bonus=s.events.find(e=>e.type==='gobi-corona-harvest');
 assert.deepEqual([...motions],['gather','carry','drop']);
 assert.ok(bonus);
 assert.equal(g.harvest.count,1);
 assert.equal(g.mounds.length,2);
 const [normal,small]=g.mounds;
 assert.ok(normal.U>=2.4&&small.U===1.20&&F.Space.distance(small,normal)>.145);
 assert.equal(F.Objects.patch(s,small.id),small);
 assert.equal(g.aid.corona,undefined);
 g.mounds=[];
 assert.equal(G.aidPlan(s,p,'corona'),null,'the meadow has already made its extra mound for the day');
});

function sharedMeadowMeal(){
 const s=meadow();
 A.run(F,s,'wind',5);
 s.environment.climateMode='fixed';
 s.recruitment.nextAttempt=1e9;
 Object.assign(s.climate,{T:60,H:76,L:65});
 const [a]=s.individuals;
 const b=F.clone(a);
 Object.assign(a,{x:.82,y:3.67,B:58,energy:72,nutrition:29});
 Object.assign(b,{id:'meadow-meal-guest',name:'다크리',x:1.07,y:3.67,B:58,energy:72,nutrition:29});
 s.individuals.push(b);
 G.step(s);
 const g=s.world.meadowGobi;
 g.nextMound=2;
 g.mounds=[{id:'gobi-soil-1',x:.93,y:3.70,U:.51,W:0,born:s.worldTick,until:s.worldTick+E.DAY_SECONDS}];
 F.valid(s);
 return s;
}

test('meadow friends sit on opposite sides and alternate real bites from one store across a reload',()=>{
 let s=sharedMeadowMeal(),previous,loaded=false,consumed=0,resting=0;
 const id='gobi-soil-1',diners=new Set();
 for(let i=0;i<70;i++){
  const atOriginalPile=!!G.pile(s,id);
  F.step(s);F.valid(s);
  const [a,b]=s.individuals,records=s.objects.meadowMeals?.[id];
  if(records&&records.restAt===undefined&&!loaded){
   assert.equal(a.objectTask.object,id);
   assert.equal(b.objectTask.object,id);
   assert.ok(a.x<.93&&b.x>.93);
  }
  const eats=atOriginalPile?[a,b].filter(p=>p.motion?.nutrition>0):[];
  assert.ok(eats.length<=1);
  if(eats.length){
   const [p]=eats;
   consumed+=p.motion.nutrition;
   if(p.motion.meadowMeal){
    assert.notEqual(p.id,previous);
    diners.add(p.id);previous=p.id;
   }
  }
  if([a,b].every(p=>p.motion?.meadowMeal?.resting))resting++;
  if(records&&diners.size===2&&!loaded){s=F.migrate(JSON.parse(JSON.stringify(s)));loaded=true;}
  if(s.events.some(e=>e.activity==='meadow-meal'))break;
 }
 const [a,b]=s.individuals;
 assert.equal(diners.size,2);
 assert.ok(loaded);
 assert.ok(Math.abs(consumed-.51)<1e-8);
 assert.equal(resting,3);
 assert.equal(F.Objects.affinity(s,a,b),1);
 assert.equal(G.pile(s,id),undefined);
 const restored=F.migrate(JSON.parse(JSON.stringify(s)));
 advance(restored,8);
 assert.equal(restored.events.filter(e=>e.activity==='meadow-meal').length,1);
 assert.equal(F.Objects.affinity(restored,...restored.individuals),1);
});

test('picking up a friend interrupts the after-meal rest without awarding affinity',()=>{
 const s=sharedMeadowMeal(),[a,b]=s.individuals;
 for(let i=0;i<70&&s.objects.meadowMeals?.['gobi-soil-1']?.restAt===undefined;i++)F.step(s);
 assert.ok(s.objects.meadowMeals?.['gobi-soil-1']?.restAt);
 F.step(s,{held:b.id});
 advance(s,5);
 assert.equal(s.objects.meadowMeals,undefined);
 assert.equal(F.Objects.affinity(s,a,b),0);
 assert.equal(s.events.some(e=>e.activity==='meadow-meal'),false);
 F.valid(s);
});
