const {test}=require('node:test'),a=require('node:assert/strict');
const F=require('../../app/src/main/assets/web/engine');
const Today=require('../../app/src/main/assets/web/today');
const Warm=require('../../app/src/main/assets/web/warm-stone');
const Skills=require('../../app/src/main/assets/web/skills');

test('show a shared warm stone only while both friends are actually sitting there',()=>{
 const s=F.create(0,2),ridley=s.individuals[0];
 const madi=F.Recruitment.arrive(s,'madi',F.personality).pet;
 madi.active=true;s.individuals.push(madi);
 s.worldTick=11000;
 Skills.init(s);
 const stone=Warm.place(s,madi,{x:.53,y:.71},24,75,1);
 for(const [seat,p] of [madi,ridley].entries()){
  const x=stone.x+(seat?1:-1)*Warm.RULE.seatGap,y=stone.y+.006;
  Object.assign(p,{x,y,warmVisit:{stone:stone.id,seat,x,y,layout:s.layoutRevision,deadline:s.worldTick,stalled:0,until:s.worldTick+10}});
 }
 a.match(Today.collect(s).now.text,/마디와 리들리가 온돌/);
 a.deepEqual(Today.collect(s).now.target.point,{x:stone.x,y:stone.y});
 delete ridley.warmVisit.until;
 a.equal(Today.collect(s).now,null);
});

test('today keeps up to three recent stories, with usable targets and legacy swim results',()=>{
 const s=F.create(0,2),p=s.individuals[0];
 F.World.openLake(s);
 s.worldTick=1199;F.event(s,'skill','어제 쓰던 스킬',{individual:p.id});
 s.worldTick=1290;F.event(s,'discovery','작은 이웃, 돌돌이를 만났어요.',{discovery:'neighbor'});
 F.event(s,'world','물가에 반딧불이 떠올랐어요.',{viewPoint:{x:1.51,y:.56}});
 F.event(s,'discovery','여름밤 물가의 반딧불을 보았어요.',{discovery:'lake-fireflies'});
 s.worldTick=1450;F.event(s,'swim','마리아가 친구를 물가로 이끌었어요.',{individual:p.id});
 F.event(s,'swim','마리아와 친구가 수영을 마치고 돌아왔어요.',{individual:p.id});
 F.event(s,'drink','리들리가 물을 마셨어요.',{individual:p.id});
 s.worldTick=1480;
 const past=Today.collect(s).history;
 a.deepEqual(past.map(x=>x.label),['조금 전','오늘 아침','오늘 아침']);
 a.match(past[0].text,/수영을 마치고/);
 a.deepEqual(past[0].target,{individual:p.id});
 a.deepEqual(past[1].target,{point:{x:F.World.LAKE.cx-F.World.LAKE.ru,y:F.World.LAKE.cy}});
 a.ok(past[2].target.point);
 s.worldTick=2400;
 a.deepEqual(Today.collect(s).history,[]);
});

test('the last walk at each place keeps its camera point through reload and the rest of the day',()=>{
 const s=F.create(0,18),p=s.individuals[0];
 s.started=true;s.environment.tutorialDone=true;s.recruitment.nextAttempt=1e9;
 F.World.openLake(s);s.worldTick=7199;F.step(s);F.Shelter.discoverSouth(s);
 const visit=(point,flags,tick,age=3,visible=true)=>{
  s.worldTick=tick;
  delete p.objectTask;
  Object.assign(p,point,{stroll:{...point,...flags,linger:17,since:tick-20,arrivedAt:tick-age,deadline:tick+60},
   motion:{kind:'idle',tick,distance:0}});
  F.PlaceMemories.capture(s,null,visible);
 };
 const north={x:.43,y:-.48},west={x:1.58,y:.82},east={x:2.92,y:.23},meadow={x:1.58,y:1.79};
 visit(north,{south:true},7300,3,false);
 a.equal(s.trailMemories,undefined);
 visit(north,{south:true},7330,6);
 a.equal(F.Objects.strollPose(s,p).pose,'sniff');
 a.match(F.Objects.reason(s,p),/고사리/);
 visit(west,{view:true},7360);
 a.equal(F.Objects.strollPose(s,p).face,1);
 visit(east,{view:true},7390,11);
 a.deepEqual(F.Objects.strollPose(s,p),{pose:'sit',face:-1,place:'shore'});
 visit(east,{view:true},7420);
 a.deepEqual(s.trailMemories.shore.point,west);
 visit(meadow,{south:true},7450,5);
 a.ok(F.PlaceMemories.updated(s));
 s.worldTick=8170;s.events=[];
 const loaded=F.migrate(s),rows=Today.collect(loaded).history;
 a.deepEqual(rows.map(row=>row.target),[meadow,west,north].map(point=>({point,trail:true})));
 loaded.worldTick=8400;
 a.deepEqual(Today.collect(loaded).history,[]);
});

test('tree growth records actual live milestones, lasts three days and survives loading and storing',()=>{
 let s=F.create(0,65);
 s.started=true;s.sunlight.balance=1000;s.worldTick=1200;
 const id='cherry-1',point={x:.42,y:.94};
 F.layout(s,{[id]:point},{purchase:true});
 const active=()=>F.Trees.active(s).find(t=>t.id===id);
 active().growthAge=F.Trees.YOUNG_AGE-1;
 F.pause(s,0);F.resume(s,90000);
 a.deepEqual(Today.collect(s).growth,[]);
 a.equal(active().growthAge,F.Trees.YOUNG_AGE-1);
 s.worldTick+=1200;
 a.deepEqual(Today.collect(s).growth,[]);
 F.step(s,{visible:false});
 const promoted=s.worldTick;
 a.equal(active().youngAt,promoted);
 a.equal(F.Trees.promotedNow(s),true);
 F.step(s);
 a.equal(F.Trees.promotedNow(s),false);
 a.equal(active().youngAt,promoted);
 active().growthAge=F.Trees.MATURE_AGE-1;
 s.worldTick=3600;
 F.step(s);
 s=F.migrate(s);
 a.deepEqual(Today.collect(s).growth.map(r=>r.id),['tree-growth:cherry-1:2','tree-growth:cherry-1:1']);
 F.storeObject(s,id);
 a.equal(Today.collect(s).growth[0].target,null);
 F.unstoreObject(s,id,{x:.82,y:.94});
 a.deepEqual(Today.collect(s).growth[0].target,{tree:id});
 s.worldTick=4800;
 a.match(Today.collect(s).growth[1].label,/이틀 전/);
 s.worldTick=6000;
 a.deepEqual(Today.collect(s).growth.map(r=>r.id),['tree-growth:cherry-1:2']);
});

test('a live habitat keeps its key and last real point briefly after the scene ends',()=>{
 const s=F.create(0,41);s.started=true;F.World.openLake(s);s.worldTick=50;
 const tracker=Today.createLiveHabitats(),water={x:1.58,y:.57};
 const cue={kind:'shore-bird-bath',episode:40,point:water};
 a.equal(tracker.observe(s,50,[cue]),true);
 const now=tracker.list(s)[0];
 a.equal(now.label,'지금');
 const updated={...water,y:.59};
 a.equal(tracker.observe(s,50.7,[{...cue,point:updated}]),false);
 a.deepEqual(tracker.list(s)[0].target.point,updated);
 s.worldTick=51;
 a.equal(tracker.observe(s,51,[]),true);
 a.equal(tracker.list(s)[0].id,now.id);
 a.equal(tracker.list(s)[0].label,'조금 전');
 a.deepEqual(tracker.list(s)[0].target.point,updated);
 a.deepEqual(s.discoveries,{});
 for(let tick=52;tick<63;tick++){s.worldTick=tick;tracker.observe(s,tick,[]);}
 a.equal(tracker.list(s).length,1);
 s.worldTick=63;a.equal(tracker.observe(s,63,[]),true);
 a.deepEqual(tracker.list(s),[]);
 tracker.observe(s,63,[cue]);
 const replaced=F.create(0,42);replaced.worldTick=63;
 a.deepEqual(tracker.list(replaced),[]);
 tracker.observe(s,63.2,null);a.deepEqual(tracker.list(s),[]);
});

test('the first photo is offered only in the first garden and the engine keeps a single observed pin',()=>{
 const s=F.firstGarden(0);s.started=true;
 const id=F.World.FIRST_PHOTO,point={x:.30,y:.76};
 a.equal(Today.firstPhotoFriend(s),null);
 for(let i=0;i<15;i++)F.step(s);
 const ridley=s.individuals[0];
 a.equal(Today.firstPhotoFriend(s)?.id,ridley.id);
 a.equal(ridley.motion.kind,'drink');a.ok(ridley.motion.water>0);
 a.equal(s.discoveries[id],undefined);
 F.step(s,{habitatSightings:new Map([[id,point]])});
 a.deepEqual(s.discoveries[id].viewPoint,point);
 a.equal(Today.firstPhotoFriend(s),null);
 a.equal(Today.collect(s).habitats[0].sighting,id);
 const old=F.create(0);old.started=true;old.worldTick=15;
 a.equal(Today.firstPhotoFriend(old),null);
 F.step(old,{habitatSightings:new Map([[id,point]])});
 a.equal(old.discoveries[id],undefined);
 const late=F.firstGarden(0);late.started=true;late.worldTick=181;
 a.equal(Today.firstPhotoFriend(late),null);
 F.step(late,{habitatSightings:new Map([[id,point]])});
 a.equal(late.discoveries[id],undefined);
});

test('the bamboo cycle reports the fall and first compost once, with a usable target and region gate',()=>{
 const s=F.create(0,42),B=F.BambooGrove;
 s.world.lowerScrollPreview=true;
 s.worldTick=14400;
 const stem=B.trunks(s).find(q=>q.o.a==='bamboo-single.webp');
 s.world.bambooCycle={year:2,dry:[stem.i],fallen:[],gone:[],young:[]};
 s.weather.wind=B.CYCLE.WIND-1;
 B.cycleStep(s,undefined,F.event);
 a.equal(Today.collect(s).history.length,0);
 s.weather.wind=B.CYCLE.WIND;
 B.cycleStep(s,undefined,F.event);
 B.cycleStep(s,undefined,F.event);
 const fall=Today.collect(s).history;
 a.equal(fall.length,1);
 a.match(fall[0].text,/그늘 대숲에서 강풍/);
 a.deepEqual(fall[0].target,{point:{x:stem.o.x,y:stem.o.y},trail:true});
 const logId='bamboo-log-'+stem.i;
 const cards=require('../../app/src/main/assets/web/object-cards');
 a.match(cards.render(s,logId,''),/강풍에 늙은 대나무가 꺾였어요/);
 const loaded=F.migrate(F.clone(s));
 a.deepEqual(Today.collect(loaded).history,fall);
 loaded.world.adminClosedAreas=['lower'];
 a.deepEqual(Today.collect(loaded).history,[]);

 s.worldTick+=B.CYCLE.ROT*B.LOG.COMPOST+1;
 s.weather.wind=20;
 B.cycleStep(s,undefined,F.event);
 s.worldTick++;
 B.cycleStep(s,undefined,F.event);
 const compost=Today.collect(s).history;
 a.equal(compost.length,1);
 a.match(compost[0].text,/거름이 모이기 시작했어요/);
 a.match(cards.render(s,logId,''),/거름이 모였어요/);
});

test('today links current bamboo resting and drinking to the friend only while the action is real',()=>{
 const s=F.create(0,13),p=s.individuals[0];
 s.world.lowerScrollPreview=true;
 s.worldTick=200;
 Object.assign(p,F.BambooGrove.restSpot(s),{
  motion:{tick:s.worldTick,kind:'walk'},
  stroll:{shade:'bamboo'}
 });
 a.equal(Today.collect(s).now,null);
 p.stroll.arrivedAt=s.worldTick;
 p.motion.kind='rest';
 a.match(Today.collect(s).now.text,/그늘 대숲 그늘에서/);
 a.deepEqual(Today.collect(s).now.target,{individual:p.id});
 delete p.stroll;
 Object.assign(p.motion,{kind:'drink',bambooDrink:true});
 a.match(Today.collect(s).now.text,/물받이에서 물을/);
 s.worldTick++;
 a.equal(Today.collect(s).now,null);
});

test('바탕화면에서 실제로 물을 마신 장면만 한 번 남기고 보상·관찰·일반 기록을 바꾸지 않는다',()=>{
 const s=F.create(0,33);s.started=true;
 const preview=F.clone(s),game=F.clone(s);
 for(let i=0;i<25;i++){
  F.stepWallpaper(s,true);F.stepWallpaper(preview,false);
  F.step(game,{visible:false,shelterCarry:true});
 }
 const {wallpaperNotes,...rest}=s;
 a.deepEqual(rest,game);a.deepEqual(preview,game);
 a.equal(wallpaperNotes.length,1);
 const note=wallpaperNotes[0];
 a.equal(note.kind,'drink');a.ok(note.tick<25);
 const loaded=F.migrate(JSON.parse(JSON.stringify(s))),row=Today.collect(loaded).wallpaper[0];
 a.match(row.text,/리들리가 물을 마셨어요/);
 a.deepEqual(row.target,{point:{x:note.x,y:note.y}});
 a.deepEqual(Today.collect(loaded).history,Today.collect(game).history);
 loaded.layoutRevision++;
 a.deepEqual(Today.collect(loaded).wallpaper[0].target,{individual:note.individual});
 loaded.worldTick+=F.Environment.DAY_SECONDS;
 a.match(Today.collect(loaded).wallpaper[0].label,/^어제 /);
 loaded.worldTick+=2*F.Environment.DAY_SECONDS;
 a.deepEqual(Today.collect(loaded).wallpaper,[]);
 F.pause(s);const frozen=F.clone(s);F.stepWallpaper(s,true);a.deepEqual(s,frozen);
});

test('바탕화면의 산책은 걸어간 위치로 연결하고 최근 세 건까지만 저장한다',()=>{
 const s=F.create(0,33);s.started=true;
 const p=s.individuals[0];
 Object.assign(p,{B:60,Q:10,energy:100,nutrition:65,action:'wander',nextObjectChoice:25,
  stroll:{x:.65,y:.35,layout:s.layoutRevision,since:0,deadline:25,linger:10}});
 s.wallpaperNotes=['sun','sleep','rest'].map(kind=>({kind,individual:p.id,tick:0,x:p.x,y:p.y,layout:0}));
 F.stepWallpaper(s,true);
 a.ok(p.motion.distance>0);
 const notes=Today.collect(s).wallpaper;
 a.equal(notes.length,3);a.match(notes[0].text,/산책/);
 a.deepEqual(notes[0].target,{point:{x:p.x,y:p.y}});
 a.notEqual(p.x,p.stroll.x);
 F.valid(s);
 const invalid=note=>({...s,wallpaperNotes:[{...s.wallpaperNotes[0],...note}]});
 for(const change of [{x:Infinity},{individual:'"<test>'},{kind:'seen'},{tick:s.worldTick+1}])
  a.throws(()=>F.valid(invalid(change)),/바탕화면/);
 a.throws(()=>F.valid({...s,wallpaperNotes:[...s.wallpaperNotes,s.wallpaperNotes[0]]}),/바탕화면/);
});
