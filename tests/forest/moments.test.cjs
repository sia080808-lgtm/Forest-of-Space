const {test}=require('node:test'),assert=require('node:assert/strict');
const web='../../app/src/main/assets/web';
const F=require(web+'/engine'),AfterRain=require(web+'/after-rain'),Moments=require(web+'/moments'),Leaves=require(web+'/lake-leaves');

function rainExit(offset=0){
 const s=F.create(0,17),p=s.individuals[0];
 s.worldTick=250+offset;s.started=true;s.environment.tutorialDone=true;s.recruitment.nextAttempt=1e9;
 Object.assign(p,{x:.44,y:.52,B:52,energy:82,mood:82,nutrition:62});
 Object.assign(s.weather,{kind:'rain',remaining:200,wind:12,intensity:60,transition:0,rainEpoch:1});
 F.advance(s,120);
 assert(F.Shelter.inside(s,p));
 Object.assign(s.weather,{kind:'cloud',remaining:160,wind:8,intensity:0,transition:10,lastRainEnd:s.worldTick,lastRainEpoch:1});
 Object.assign(s.environment,{precipFrom:{rain:.6},windFrom:12,windTarget:8});
 return s;
}
function run(s,store,seconds,recordSkills){
 for(let i=0;i<seconds;i++){
  s=F.copyForTick(F.step(s));
  const before=JSON.stringify(s);
  store.sample(s,null,null,recordSkills);
  assert.equal(JSON.stringify(s),before,'recording is read-only');
 }
 return s;
}
function localStore(){
 const data=new Map();
 return {getItem:key=>data.get(key),setItem:(key,value)=>data.set(key,value)};
}
function skillGarden(kind){
 const s=F.create(0,2),ridley=s.individuals[0],warm=kind==='warm-stone';
 s.started=true;s.worldTick=warm?11100:300;s.recruitment.nextAttempt=1e9;
 Object.assign(s.environment,{tutorialDone:true,climate:'C03',climateMode:'fixed'});
 Object.assign(s.weather,{kind:warm?'cloud':'sun',wind:warm?4:10,intensity:0,remaining:180,transition:0});
 s.climate.T=warm?20:55;
 if(warm){
  Object.assign(ridley,{x:.57,y:.71,B:60,nutrition:60,energy:61,mood:61,nextObjectChoice:11200});
  const madi=F.Recruitment.arrive(s,'madi',F.personality).pet;
  s.recruitment.visitor=null;
  s.individuals.push(Object.assign(madi,{id:'madi-test',x:.42,y:.74,active:true,xp:150,visualStage:3,nextObjectChoice:11200}));
 }else{
  for(const patch of s.patches)patch.S=patch.id==='moss'?5:0;
  s.spring.water=s.spring.capacity*.2;
  Object.assign(ridley,{x:.87,y:.63,B:60,nutrition:65,energy:75,mood:85,nextObjectChoice:400});
  const id='f-bosong-1';
  s.individuals.push({...F.clone(ridley),id,species:'bosong',name:'베이치',personality:F.personality(id),
   x:.79,y:.58,xp:115,visualStage:3,energy:80,mood:80,socialUntil:400});
 }
 return F.migrate(F.valid(s));
}
function repairGarden(tick=420){
 const s=F.create(0,123),target=s.individuals[0];
 s.started=true;s.worldTick=tick;s.recruitment.nextAttempt=1e9;
 Object.assign(s.environment,{tutorialDone:true,climate:'C03',climateMode:'fixed'});
 Object.assign(s.weather,{kind:'sun',wind:6,intensity:0,remaining:180,transition:0});
 s.climate.T=55;
 Object.assign(target,{species:'superbum',x:.45,y:.71,B:60,nutrition:65,energy:65,mood:65,moodSync:65,
  damage:8,action:'rest',restSelf:true,nextObjectChoice:40999});
 const dico=F.Recruitment.arrive(s,'dico',F.personality).pet;
 s.recruitment.visitor=null;
 s.individuals.push(Object.assign(dico,{id:'mend-dico-123',x:.35,y:.71,B:58,nutrition:60,energy:80,mood:80,
  moodSync:80,xp:0,visualStage:0,active:true,action:'wander',nextObjectChoice:40999}));
 return F.migrate(F.valid(s));
}
for(const [kind,props,stage] of [['warm-stone','stones','do'],['dug-puddle','puddles','sniff']]){
 test(kind+' records the real cast, birth and aftermath against the same readable history event',()=>{
  const storage=localStore(),recorder=Moments.create(storage),seed=skillGarden(kind);
  const s=run(F.clone(seed),recorder,17,true);
  const clip=recorder.list(s).find(c=>c.kind===kind);
  assert.ok(clip);
  assert.equal(clip.frames.length,6);
  const actor=clip.frames[0].people[0],event=s.events.find(e=>e.id===clip.eventId);
  assert.equal(event.tick,clip.tick);
  assert.equal(event.individual,actor.id);
  assert.equal(actor.skill.phase,stage);
  const appears=clip.frames.findIndex(f=>f.skillProps[props].some(p=>p.by===actor.id&&p.born===clip.tick));
  assert.equal(clip.frames[appears].tick,clip.tick);
  assert.ok(appears>=2);
  if(kind==='warm-stone')assert.ok(clip.frames.at(-1).people.every(p=>p.motion.kind==='bask'));
  const playback=Moments.player(clip,false);
  assert.equal(playback.state.skills[props].some(p=>p.born===clip.tick),false);
  playback.update(appears);
  assert.deepEqual(playback.state.skills[props],clip.frames[appears].skillProps[props]);
  playback.restart();
  assert.equal(playback.state.skills[props].some(p=>p.born===clip.tick),false);
  const reloaded=Moments.create(storage),Today=require(web+'/today');
  const history=()=>Today.collect(s,reloaded.hiddenEvents(s)).history.find(row=>row.eventId===event.id);
  assert.deepEqual(reloaded.list(s).find(c=>c.id===clip.id),clip);
  assert.equal(history().text,event.text);
  assert.equal(reloaded.toggleStar(s,clip.id),true);
  assert.ok(reloaded.list({...s,worldTick:s.worldTick+F.Environment.DAY_SECONDS}).some(c=>c.id===clip.id&&c.starred));
  const replayed=run(F.clone(seed),reloaded,17,true);
  assert.equal(reloaded.list(replayed).filter(c=>c.id===clip.id).length,1);
  assert.equal(reloaded.remove(replayed,clip.id),true);
  assert.equal(history().text,event.text);
  const off=Moments.create();
  const unseen=run(F.clone(seed),off,17,false);
  assert.ok(unseen.events.some(e=>e.id===event.id));
  assert.ok(!off.list(unseen).some(c=>c.kind===kind));
 });
}
test('Dico replays the observed repair and keeps the matching skill history row',()=>{
 const storage=localStore(),recorder=Moments.create(storage),observed=new Map();
 let s=repairGarden(F.Environment.DAY_SECONDS-4);
 for(let i=0;i<9;i++){
  s=run(s,recorder,1,true);
  observed.set(s.worldTick,F.clone(s.individuals).reverse());
 }
 const clip=Moments.create(storage).list(s).find(c=>c.kind==='leaf-mend');
 assert.ok(clip);
 assert.equal(clip.tick,F.Environment.DAY_SECONDS);
 assert.deepEqual(clip.frames.map(f=>f.tick),Array.from({length:6},(_,i)=>clip.tick-3+i));
 for(const frame of clip.frames)assert.deepEqual(frame.people,observed.get(frame.tick));
 const before=clip.frames[0].people,after=clip.frames[3].people;
 assert.equal(before[0].skill.phase,'do');
 assert.ok(before[1].damage>after[1].damage);
 assert.equal(after[1].mendedAt,clip.tick);
 const event=s.events.find(e=>e.id===clip.eventId);
 assert.deepEqual([event.tick,event.activity,event.individual,event.companion],
  [clip.tick,'mend',after[0].id,after[1].id]);
 const history=require(web+'/today').collect(s,recorder.hiddenEvents(s)).history;
 assert.equal(history.find(row=>row.eventId===event.id).text,event.text);
 const playback=Moments.player(clip,false);
 playback.update(3);
 assert.equal(playback.state.individuals[1].mendedAt,clip.tick);
});
test('a repair without observed lead-in leaves the written skill record only',()=>{
 const recorder=Moments.create();
 const s=run(run(repairGarden(),recorder,3,false),recorder,6,true);
 assert.ok(s.events.some(e=>e.type==='skill'&&e.activity==='mend'));
 assert.ok(!recorder.list(s).some(c=>c.kind==='leaf-mend'));
});
test('two friends settling at the same real warm stone keep their approach and seated poses',()=>{
 const storage=localStore(),recorder=Moments.create(storage);
 const s=run(skillGarden('warm-stone'),recorder,17,true);
 const [company]=recorder.list(s).filter(c=>c.kind==='warm-company');
 assert.ok(company);
 const seated=company.frames.findIndex(frame=>frame.people.every(p=>p.motion.kind==='bask'));
 assert.ok(seated>0);
 assert.equal(company.frames[seated].tick,company.tick);
 assert.equal(company.frames.length,6);
 const player=Moments.player(company,false),Warm=require(web+'/warm-stone');
 player.update(seated);
 assert.ok(player.state.individuals.every(p=>Warm.at(player.state,p)?.id===s.skills.stones[0].id));
 assert.deepEqual(Moments.create(storage).list(s).find(c=>c.id===company.id),company);
 const reloaded=Moments.create();
 run(F.clone(s),reloaded,2,true);
 assert.ok(!reloaded.list(s).some(c=>c.kind==='warm-company'),'already seated on load is not a new arrival');
});
function shelfVisit(at=7380,reverse=false){
 const s=F.create(0,18),guest=F.clone(s.individuals[0]);
 s.deviceId='shelf-replay-fixture';
 s.individuals.push({...guest,id:'ellisii-18',name:'엘리시',species:'bonbon',personality:F.personality('ellisii-18')});
 s.started=true;s.environment.tutorialDone=true;s.recruitment.nextAttempt=1e9;
 s.worldTick=7199;F.World.openLake(s);F.step(s);F.Shelter.discoverSouth(s);s.worldTick=at;
 Object.assign(s.environment,{climate:'C01',climateMode:'fixed'});
 delete s.environment.climateBlend;delete s.environment.climateFrom;s.climate.T=60;
 Object.assign(s.weather,{kind:'sun',wind:8,intensity:0,remaining:240,transition:0});
 const id='stone-shelf-2';
 F.layout(s,{[id]:{x:2.03,y:1.54,flip:true}});
 const [first,second]=[...s.individuals].sort((a,b)=>a.id.localeCompare(b.id));
 s.objects.friendships={[F.Objects.pairKey(first,second)]:{ids:[first.id,second.id],points:3,day:6,today:1,last:7250}};
 for(const p of s.individuals){
  delete p.motion;delete p.walkPlan;delete p.objectTask;delete p.objectWait;
  Object.assign(p,{B:60,nutrition:65,energy:66,mood:85,action:'wander',target:null,actionSeconds:0,
   nextObjectChoice:at+60,socialUntil:at+60,shelter:{phase:'outside',since:at-24}});
 }
 const [host,walker]=reverse?[first,second]:[second,first];
 const seat=F.World.shelfSeat(F.World.stoneShelf(s,id),1);
 Object.assign(host,{...seat,stroll:{...seat,shelf:1,shelfId:id,far:true,since:at-8,arrivedAt:at-3,deadline:at+90,linger:28}});
 Object.assign(walker,{x:1.63,y:1.665,stroll:{x:2.42,y:1.665,since:at-4,deadline:at+85,linger:21}});
 return F.valid(s);
}
test('shelf replay contains the actual six consecutive approach and reunion frames',()=>{
 const storage=localStore(),recorder=Moments.create(storage),s0=shelfVisit(),live=new Map();
 let s=s0;
 for(let i=0;i<12;i++){
  s=F.step(F.copyForTick(s));
  live.set(s.worldTick,F.clone(s.individuals));
  const before=JSON.stringify(s);
  recorder.sample(s);
  assert.equal(JSON.stringify(s),before);
 }
 const [clip]=recorder.list(s);
 assert.equal(clip.kind,'shelf-reunion');
 const arrival=[...live].find(([,people])=>people[1].motion.quietLook?.kind==='shelf')[0];
 assert.equal(clip.tick,arrival);
 assert.deepEqual(clip.frames.map(f=>f.tick),Array.from({length:6},(_,i)=>arrival-3+i));
 assert.deepEqual(clip.frames[0].people.map(p=>p.motion.quietLook.kind),['shelf-invite','shelf-answer']);
 assert.deepEqual(clip.frames[3].people.map(p=>p.motion.quietLook.kind),['shelf','shelf']);
 for(const frame of clip.frames)assert.deepEqual(frame.people,live.get(frame.tick));
 const playback=Moments.player(clip,false);
 playback.update(3.55);
 assert.ok(playback.state.individuals.every(p=>F.Objects.shelfPose(playback.state,p)?.back));
 assert.deepEqual(playback.momentFrame.people,clip.frames[3].people);
 playback.update(3);
 assert.equal(playback.finished,true);
 playback.restart();
 assert.equal(playback.state.worldTick,arrival-3);
 assert.deepEqual(Moments.create(storage).list(s),[clip]);
});
test('a completed shelf memory follows its place after moving and links only the saved matching scene',()=>{
 const store=localStore(),recorder=Moments.create(store),id='stone-shelf-2';
 let s=run(shelfVisit(),recorder,48);
 const memory=F.PlaceMemories.latest(s,id),clip=recorder.placeClip(s,id,memory);
 assert.ok(clip);
 assert.match(memory.text,/나란히 앉아 쉬었어요/);
 assert.equal(memory.arrival,clip.tick);
 assert.ok(memory.tick>clip.tick);
 assert.equal(recorder.placeClip(s,'stone-shelf',memory),null);
 assert.equal(recorder.placeClip(s,id,{...memory,arrival:memory.arrival+1}),null);
 const original=F.World.stoneShelf(s,id);
 F.layout(s,{[id]:{x:original.x+.02,y:original.y}});
 s=F.migrate(s);
 assert.deepEqual(F.PlaceMemories.latest(s,id),memory);
 assert.equal(Moments.create(store).placeClip(s,id,memory).id,clip.id);
 assert.equal(recorder.remove(s,clip.id),true);
 assert.equal(recorder.placeClip(s,id,memory),null);
 assert.equal(F.PlaceMemories.latest(s,id).text,memory.text);

 const unwritable=Moments.create({getItem:()=>null,setItem(){throw Error('disk full');}});
 const failed=run(shelfVisit(),unwritable,48);
 assert.ok(unwritable.list(failed).some(c=>c.kind==='shelf-reunion'));
 assert.equal(unwritable.placeClip(failed,id,F.PlaceMemories.latest(failed,id)),null);
});

test('a shelter memory starts only after a real arrival and survives a save',()=>{
 const s=F.create(0,17),p=s.individuals[0],id='shelter-0';
 s.worldTick=250;s.started=true;s.environment.tutorialDone=true;s.recruitment.nextAttempt=1e9;
 Object.assign(p,{x:.44,y:.52,B:52,energy:82,mood:82,nutrition:62});
 Object.assign(s.weather,{kind:'rain',remaining:200,wind:12,intensity:60,transition:0,rainEpoch:1});
 assert.equal(F.PlaceMemories.latest(s,id),null);
 for(let i=0;i<120&&!F.Shelter.inside(s,p);i++)F.step(s);
 assert.ok(F.Shelter.inside(s,p));
 assert.equal(F.PlaceMemories.latest(s,id),null);
 F.advance(s,3);
 const saved=F.PlaceMemories.latest(s,id);
 assert.match(saved.text,/리들리가 쉼터에서 쉬었어요/);
 assert.equal(F.PlaceMemories.latest(F.migrate(s),id).tick,saved.tick);
});

test('a shelf clip is once per unordered pair per forest day, even after deletion and reload',()=>{
 const storage=localStore(),recorder=Moments.create(storage),s=run(shelfVisit(),recorder,12);
 const [clip]=recorder.list(s);
 const reversed=run(shelfVisit(7520,true),recorder,22);
 assert.deepEqual(recorder.list(reversed),[clip]);
 assert.equal(recorder.remove(reversed,clip.id),true);
 const reloaded=Moments.create(storage);
 assert.deepEqual(reloaded.list(reversed),[]);
 assert.deepEqual(reloaded.list(run(shelfVisit(7600,true),reloaded,22)),[]);
 const nextDay=shelfVisit(8580,true);
 assert.deepEqual(reloaded.list(nextDay),[]);
 assert.equal(reloaded.list(run(nextDay,reloaded,22)).length,1);
 const finalReload=Moments.create(storage);
 assert.equal(finalReload.list({...nextDay,worldTick:F.Environment.DAY_SECONDS*9}).length,1);
 assert.deepEqual(finalReload.list({...nextDay,worldTick:F.Environment.DAY_SECONDS*10}),[]);
});
test('aborted or unobserved shelf approaches do not produce a replay',()=>{
 const interrupted=Moments.create(),approaching=run(shelfVisit(),interrupted,5);
 assert.equal(approaching.individuals[1].stroll.shelf,2);
 F.step(approaching,{held:approaching.individuals[1].id});
 interrupted.sample(approaching,approaching.individuals[1].id);
 assert.deepEqual(interrupted.list(run(approaching,interrupted,12)),[]);

 const unseen=Moments.create();
 let off=F.advance(shelfVisit(),5);
 for(let i=0;i<8;i++){
  off=F.step(F.copyForTick(off),{visible:false});
  unseen.sample(off);
 }
 assert.ok(off.individuals.every(p=>F.Objects.shelfPose(off,p)));
 assert.deepEqual(unseen.list(off),[]);
});
test('a real wet shelter exit and finished splash produce ordered, independently playable snapshots',()=>{
 const s0=rainExit(),recorder=Moments.create();
 const s=run(s0,recorder,35);
 const [puddle,shake]=recorder.list(s);
 assert.equal(puddle.kind,'puddle');
 assert.equal(shake.kind,'shake');
 assert.ok(s.events.some(e=>e.type==='after-rain'&&e.tick===puddle.tick));
 assert.equal(shake.frames.length,2);
 assert.ok(shake.frames.every(f=>f.people[0].motion.distance>0&&f.shake[f.people[0].id]>=0));
 const snapshot=JSON.stringify(puddle),save=JSON.stringify(s),p=Moments.player(puddle,false);
 assert.equal(p.momentFrame.rain.pet,p.state.individuals[0]);
 for(let i=0;i<10;i++)p.update(.5);
 assert.equal(p.finished,true);
 p.restart();
 assert.equal(p.finished,false);
 assert.equal(p.fraction,0);
 p.state.individuals[0].x=-100;
 assert.equal(JSON.stringify(puddle),snapshot);
 assert.equal(JSON.stringify(s),save);
 const still=Moments.player(shake,true),tick=still.state.worldTick;
 still.update(1);
 assert.equal(still.state.worldTick,tick);
 assert.equal(still.state.settings.reducedMotion,true);
});
test('unstarred moments survive reload for three forest dates',()=>{
 const storage=localStore(),recorder=Moments.create(storage),before=rainExit(),first=run(before,recorder,35);
 const later=rainExit(45);
 later.deviceId=first.deviceId;later.createdAt=first.createdAt;
 const latest=run(later,recorder,35);
 const clips=recorder.list(latest);
 assert.deepEqual(clips.map(c=>c.kind),['puddle','shake','puddle','shake']);
 assert.deepEqual(Moments.create(storage).list(latest),clips);
 assert.equal(Moments.create(storage).list({...latest,deviceId:'another-forest'}).length,0);
 assert.equal(Moments.create(storage).list({...first,worldTick:F.Environment.DAY_SECONDS-1}).length,4);
 for(const date of [1,2])assert.deepEqual(Moments.create(storage).list({...first,worldTick:F.Environment.DAY_SECONDS*date}),clips);
 assert.deepEqual(Moments.create(storage).list(first).map(c=>c.id),clips.slice(2).map(c=>c.id));
 assert.deepEqual(Moments.create(storage).list({...first,worldTick:F.Environment.DAY_SECONDS*3}),[]);
 assert.deepEqual(Moments.create(storage).list(first),[]);
 assert.deepEqual(Moments.create({getItem:()=>'{broken'}).list(latest),[]);
});
test('unread is scoped to the saved forest and clears on acknowledgement or expiry',()=>{
 const storage=localStore(),recorder=Moments.create(storage),seed=rainExit();
 assert.equal(recorder.hasUnread(seed),false);
 const s=run(seed,recorder,35),afterReload=Moments.create(storage);
 assert.equal(afterReload.hasUnread(s),true);
 assert.equal(afterReload.hasUnread({...s,deviceId:'another-forest'}),false);
 assert.equal(afterReload.hasUnread(s),true);
 const failed=Moments.create({...storage,setItem:()=>{throw Error('storage full');}});
 assert.equal(failed.markRead(s),false);
 assert.equal(Moments.create(storage).hasUnread(s),true);
 assert.equal(afterReload.markRead(s),true);
 assert.equal(Moments.create(storage).hasUnread(s),false);
 const another=rainExit(45);
 another.deviceId=s.deviceId;another.createdAt=s.createdAt;
 const fresh=run(another,afterReload,35);
 assert.equal(afterReload.hasUnread(fresh),true);
 assert.equal(afterReload.hasUnread({...fresh,worldTick:F.Environment.DAY_SECONDS*3}),false);
});
test('deleting a recorded scene survives reload and hides its duplicate history without changing the world',()=>{
 const storage=localStore(),recorder=Moments.create(storage);
 const s=run(rainExit(),recorder,35),[clip,shake]=recorder.list(s),before=JSON.stringify(s);
 const Today=require(web+'/today');
 const history=()=>Today.collect(s).history;
 assert.ok(history().some(row=>row.text.includes('물장구')));
 assert.ok(!Today.collect(s,recorder.hiddenEvents(s)).history.some(row=>row.text.includes('물장구')));
 assert.equal(recorder.remove(s,clip.id),true);
 const reloaded=Moments.create(storage);
 assert.deepEqual(reloaded.list(s),[shake]);
 assert.ok(reloaded.hiddenEvents(s).has(clip.eventId));
 assert.equal(JSON.stringify(s),before);
 const dayAfterTomorrow={...s,worldTick:F.Environment.DAY_SECONDS*2};
 assert.ok(reloaded.hiddenEvents(dayAfterTomorrow).has(clip.eventId));
 assert.equal(reloaded.hiddenEvents({...s,worldTick:F.Environment.DAY_SECONDS*3}).size,0);
});
test('an earlier version’s recorded clips from today can still be replayed and removed',()=>{
 const recorder=Moments.create(),s=run(rainExit(),recorder,35);
 const old=recorder.list(s).map(({eventId,...clip})=>clip);
 let raw=JSON.stringify(old);
 const migrated=Moments.create({getItem:()=>raw,setItem:(_,value)=>{raw=value;}});
 assert.deepEqual(migrated.list(s),old);
 assert.equal(migrated.remove(s,old[0].id),true);
 assert.equal(migrated.hiddenEvents(s).size,1);
 assert.deepEqual(JSON.parse(raw).clips,[old[1]]);
});
test('an aborted puddle visit leaves no replay',()=>{
 const recorder=Moments.create();
 let s=rainExit();
 for(let i=0;i<45&&!AfterRain.live(s);i++)s=run(s,recorder,1);
 assert.ok(AfterRain.live(s));
 AfterRain.cancel(s);
 s=run(s,recorder,6);
 assert.ok(!recorder.list(s).some(c=>c.kind==='puddle'));
});
function closePair(){
 const s=F.create(0,1);
 s.started=true;s.environment.tutorialDone=true;s.recruitment.nextAttempt=1e9;
 F.World.openLake(s);s.worldTick=7199;F.step(s);F.Shelter.discoverSouth(s);s.worldTick=7380;
 Object.assign(s.weather,{kind:'sun',wind:8,intensity:0,remaining:240,transition:0});
 s.climate.L=45;
 const lead=s.individuals[0];
 s.individuals=['ridley','bosong'].map((species,i)=>({...F.clone(lead),id:'pair-'+i,species,
  x:1.10+i*.30,y:.86,xp:145,B:58,nutrition:65,energy:62,action:'wander',objectTask:null,target:null,
  stroll:null,nextObjectChoice:s.worldTick+60,shelter:{phase:'outside',since:0}}));
 const ids=s.individuals.map(p=>p.id);
 s.objects.friendships={[JSON.stringify(ids)]:{ids,points:8,today:1,day:6,last:7200}};
 return s;
}
function homeTicks(s,seconds,writable=true){
 for(let i=0;i<seconds;i++)s=F.stepWallpaper(F.Space.copyForTick(s,F.copyForTick(s)),writable);
 return s;
}
test('a real wallpaper dance keeps six poses, never awards twice and survives a repeated handoff',()=>{
 const s=closePair(),preview=homeTicks(F.clone(s),24,false),normal=homeTicks(F.clone(s),24);
 assert.ok(!preview.wallpaperMoment);
 const {wallpaperMoment,wallpaperNotes,...rest}=normal;
 assert.deepEqual(rest,preview);
 assert.ok(wallpaperMoment.length<8192);
 const received=F.migrate(F.clone(normal)),before=JSON.stringify(received);
 const storage=localStore(),recorder=Moments.create(storage);
 assert.equal(recorder.receiveWallpaper(received),true);
 const [clip]=recorder.list(received);
 assert.equal(clip.kind,'wall-dance');assert.equal(clip.frames.length,6);
 assert.equal(clip.background.wallpaperMoment,undefined);
 assert.ok(recorder.hasUnread(received));
 assert.ok(recorder.hiddenEvents(received).has(clip.eventId));
 const replay=Moments.player(clip,false);
 for(const frame of clip.frames){
  assert.equal(replay.state.worldTick,frame.tick);
  assert.deepEqual(replay.state.individuals,frame.people);
  assert.ok(frame.people.every(p=>frame.friendship[p.id].type==='dance'));
  replay.update(1);
 }
 assert.equal(replay.finished,true);
 assert.equal(JSON.stringify(received),before);
 assert.ok(recorder.markRead(received));assert.ok(recorder.toggleStar(received,clip.id));
 const reloaded=Moments.create(storage);
 assert.ok(reloaded.receiveWallpaper(received));
 assert.equal(reloaded.list(received).length,1);
 assert.equal(reloaded.list(received)[0].starred,true);
 assert.equal(reloaded.hasUnread(received),false);
 assert.ok(reloaded.remove(received,clip.id));
 const afterDelete=Moments.create(storage);
 assert.ok(afterDelete.receiveWallpaper(received));
 assert.deepEqual(afterDelete.list(received),[]);
});
test('a quiet wallpaper walk waits for a durable clip before acknowledging the handoff',async()=>{
 const s=closePair();
 s.individuals[1].x=s.individuals[0].x+.24;
 Object.values(s.objects.friendships)[0].points=1;
 const home=homeTicks(s,16),pending=()=>new Promise(resolve=>setImmediate(resolve));
 const writes=[];let commit;
 const recorder=Moments.create({load:async()=>({clips:[],deleted:[]}),write:(world,delta)=>{
  writes.push(delta);return new Promise(resolve=>{commit=resolve;});
 }});
 assert.equal(recorder.receiveWallpaper(home),false);
 await pending();
 assert.equal(recorder.receiveWallpaper(home),false);
 await pending();
 assert.equal(writes.length,1);assert.equal(writes[0].put[0].kind,'wall-walk');
 assert.equal(recorder.receiveWallpaper(home),false);
 commit();await pending();
 assert.equal(recorder.receiveWallpaper(home),true);
 assert.equal(writes.length,1);assert.equal(recorder.list(home).length,1);
 const full=Moments.create({setItem(){throw Error('full');}});
 assert.equal(full.receiveWallpaper(home),false);
 assert.deepEqual(full.list(home),[]);
});
test('no partial, stale, foreign or broken wallpaper recording reaches the album',()=>{
 const early=homeTicks(closePair(),10);
 assert.ok(!early.wallpaperMoment);
 early.individuals[0].energy=1;
 assert.ok(!homeTicks(early,16).wallpaperMoment);
 const s=homeTicks(closePair(),24),reel=JSON.parse(s.wallpaperMoment);
 reel.frames[2].tick++;
 for(const candidate of [{...s,layoutRevision:2},{...s,deviceId:'another-forest'},
   {...s,worldTick:s.worldTick+3*F.Environment.DAY_SECONDS},{...s,wallpaperMoment:'{'},{...s,wallpaperMoment:JSON.stringify(reel)}]){
  const recorder=Moments.create(localStore());
  assert.ok(recorder.receiveWallpaper(candidate));
  assert.deepEqual(recorder.list(candidate),[]);
 }
 assert.throws(()=>F.valid({...s,wallpaperMoment:'x'.repeat(16385)}),/바탕화면/);
});
test('ordinary close friends complete a dance and the highlight keeps their actual motion and pose',()=>{
 const s=closePair();
 const recorder=Moments.create(),after=run(s,recorder,30),[dance]=recorder.list(after);
 assert.equal(dance.kind,'dance');
 assert.equal(dance.frames.length,6);
 assert.equal(after.events.find(e=>e.type==='friendship'&&e.activity==='dance').tick,dance.tick);
 assert.ok(dance.frames.every(f=>f.people.every(p=>p.motion.path.length>1&&f.friendship[p.id].type==='dance')));
});
test('replay time stays accurate even when the canvas skips frames',()=>{
 const fs=require('node:fs'),vm=require('node:vm');
 const source=fs.readFileSync(require.resolve(web+'/scene'),'utf8');
 const Scene=vm.runInNewContext(source+'\nForestScene',{requestAnimationFrame(){}});
 const times=[];
 const scene={ready:true,w:393,last:1000,draw(){},inspector:{clip:{},update(dt){times.push(dt);}}};
 Scene.prototype.frame.call(scene,1450);
 assert.equal(scene.dt,.1);
 assert.deepEqual(times,[.45]);
 delete scene.inspector.clip;
 Scene.prototype.frame.call(scene,1900);
 assert.deepEqual(times,[.45,.1]);
});
test('paused replays keep their painted frame, repaint after invalidation and resume without skipping time',()=>{
 const fs=require('node:fs'),vm=require('node:vm');
 const source=fs.readFileSync(require.resolve(web+'/scene'),'utf8');
 const Scene=vm.runInNewContext(source+'\nForestScene',{requestAnimationFrame(){}});
 const recorder=Moments.create(),s=run(shelfVisit(),recorder,12),[clip]=recorder.list(s);
 const play=Moments.player(clip,false),draws=[];
 const scene=Object.assign(Object.create(Scene.prototype),{
  ready:true,w:393,last:1000,inspector:play,draw(){draws.push(this.phase);}
 });
 assert.equal(scene.hasMomentImage(play),false);
 scene.frame(1450);
 const {time,fraction,momentFrame}=play;
 assert.equal(scene.hasMomentImage(play),true);
 play.pause();
 assert.equal(play.status(),'일시정지');
 scene.frame(8450);
 assert.deepEqual(draws,[time]);
 assert.equal(play.fraction,fraction);
 assert.equal(play.momentFrame,momentFrame);
 scene.paintedMoment=null;
 assert.equal(scene.hasMomentImage(play),false);
 scene.frame(8500);
 assert.deepEqual(draws,[time,time]);
 assert.equal(scene.hasMomentImage(play),true);
 play.play();
 assert.equal(play.status(),'재생 중');
 scene.frame(8550);
 assert.ok(Math.abs(play.time-time-.05)<1e-9);
 scene.frame(15000);
 assert.equal(play.status(),'재생 완료');
 assert.equal(scene.hasMomentImage(play),true);
 play.play();
 assert.equal(play.status(),'재생 중');
 assert.equal(play.time,clip.frames[0].tick);
 assert.equal(scene.hasMomentImage(play),false);
});
test('autumn lake leaves stay inside the real water, are always present, and allow a read-only glance',()=>{
 const s=F.create(0,3);s.worldTick=7400;
 assert.deepEqual(Leaves.points(s,0),[]);
 F.World.openLake(s);
 const before=JSON.stringify(s),first=Leaves.points(s,0);
 assert.notDeepEqual(first,Leaves.points(s,1));
 for(let t=0;t<360;t+=.5){
  const points=Leaves.points(s,t);
  assert.ok(points.filter(p=>p.alpha>.4).length>=2);
  assert.ok(points.every(p=>F.World.inWater(s,p)&&/^(maple|ginkgo)-[12]$/.test(p.sprite)));
 }
 const west=first[0],walker={x:west.x-.12,y:west.y};
 assert.deepEqual(Leaves.glance(first,{x:0,y:0},false),null);
 assert.ok(Leaves.glance(first,walker,false).amount>.6);
 assert.deepEqual(Leaves.glance(first,walker,true),{side:0,amount:0});
 assert.equal(JSON.stringify(s),before);
 s.settings.reducedMotion=true;
 assert.deepEqual(Leaves.points(s,0),Leaves.points(s,21));
 s.worldTick=11000;
 assert.deepEqual(Leaves.points(s,0),[]);
});
test('spring petals and summer leaves float in open water and use the same nearby glance',()=>{
 const s=F.create(0,3);
 assert.deepEqual(Leaves.points(s,0),[]);
 F.World.openLake(s);
 for(const [index,sprite] of [[0,/^cherry-[12]$/],[1,/^lake-green-leaf$/]]){
  s.worldTick=index*F.Environment.SEASON_LEN+240;
  const before=JSON.stringify(s),first=Leaves.points(s,0);
  assert.ok(first.length>1&&first.every(q=>sprite.test(q.sprite)&&F.World.inWater(s,q)));
  assert.notDeepEqual(first,Leaves.points(s,2));
  const leaf=first[0];
  assert.ok(Leaves.glance(first,{x:leaf.x-.12,y:leaf.y},false).amount>.6);
  assert.equal(JSON.stringify(s),before);
  s.settings.reducedMotion=true;
  assert.deepEqual(Leaves.points(s,0),Leaves.points(s,2));
  s.settings.reducedMotion=false;
 }
 s.worldTick=3*F.Environment.SEASON_LEN+240;
 assert.deepEqual(Leaves.points(s,0),[]);
});
test('lake drift spans both shores and crosses the middle while staying inside the painted water',()=>{
 const s=F.create(0,3),{cx,cy}=F.World.LAKE;
 s.worldTick=7400;
 F.World.openLake(s);
 const opening=Leaves.points(s,0);
 assert.ok(opening.some(q=>q.x<cx-.45));
 assert.ok(opening.some(q=>Math.abs(q.x-cx)<.15&&Math.abs(q.y-cy)<.16));
 assert.ok(opening.some(q=>q.x>cx+.45));

 for(let bearing=0;bearing<8;bearing++){
  Object.assign(s.weather,{wind:100,wind_dir:bearing*Math.PI/4});
  const crossing=[];
  for(let t=0;t<48;t+=.25){
   const points=Leaves.points(s,t);
   assert.ok(points.length<=5&&points.filter(q=>q.alpha>.4).length>=2);
   assert.ok(points.every(q=>F.World.waterD(q.x,q.y)<.97));
   crossing.push(...points.filter(q=>q.sprite==='maple-2'&&q.alpha>.55));
  }
  assert.ok(crossing.some(q=>q.x>cx+.45));
  assert.ok(crossing.some(q=>Math.abs(q.x-cx)<.05));
  assert.ok(crossing.some(q=>q.x<cx-.45));
 }

 const windy=Leaves.points(s,0);
 s.weather.wind=0;
 assert.notDeepEqual(Leaves.points(s,0),windy);
 s.settings.reducedMotion=true;
 const still=Leaves.points(s,0);
 Object.assign(s.weather,{wind:100,wind_dir:0});
 assert.deepEqual(Leaves.points(s,20),still);
});

test('a live leaf toss is stored with its real pickup phase and season',()=>{
 const s=F.create(0,3),p=s.individuals[0],storage=localStore(),store=Moments.create(storage);
 Object.assign(s,{started:true,worldTick:232});
 Object.assign(s.environment,{tutorialDone:true,climate:'C03',climateMode:'fixed'});
 Object.assign(s.weather,{kind:'sun',wind:8,intensity:0,remaining:240,transition:0});
 s.recruitment.nextAttempt=1e9;s.climate.T=55;
 Object.assign(p,{x:.43,y:.61,xp:115,visualStage:3,B:55,nutrition:67,energy:73,mood:78,
  drinkCycle:false,socialUntil:292});
 const pile={x:.53,y:.586};
 for(let i=0;i<8;i++)F.Litter.land(s,F.Litter.sectorOf(pile),pile);
 const option=F.Objects.option(s,p,'pile:1','litterPlay','free',true);
 assert.ok(!option.fail,option.fail);
 Object.assign(p,{action:'play',target:'pile:1',nextObjectChoice:262,objectTask:{
  ...option,serial:s.objects.nextSession++,since:232,deadline:282,remaining:14,grade:2,stalled:0
 }});
 let state=s;
 for(let i=0;i<12;i++){
  state=F.step(F.copyForTick(state));
  store.sample(state,null,()=>true);
 }
 const [clip]=Moments.create(storage).list(state);
 assert.equal(clip.kind,'litter-play');
 assert.equal(Moments.title(clip),'벚꽃잎 뿌리기');
 assert.equal(clip.frames.length,4);
 for(const {people:[friend]} of clip.frames){
  assert.equal(friend.objectContact.tick,clip.tick);
  assert.equal(friend.carriedLeaf.amount,.5);
 }
});

test('a visible pile brush preserves fractional contact across reload without duplicate records',()=>{
 const s=F.create(0,3),storage=localStore(),store=Moments.create(storage);
 s.started=true;s.worldTick=7332;s.environment.tutorialDone=true;
 const point={x:.53,y:.586};
 for(let i=0;i<8;i++)F.Litter.land(s,F.Litter.sectorOf(point),point);
 let state=F.step(F.copyForTick(s));
 const id=state.individuals[0].id, pile=state.objects.litter.piles[0];
 store.sample(state,null,()=>true);
 const hit={key:pile.id+':5',id:pile.id,count:Math.ceil(pile.O),pileX:pile.x,pileY:pile.y,born:pile.born,
  actor:id,tick:state.worldTick,x:.545,y:.59,offset:.88,dx:.002,dy:-.008,rot:-.15,start:12.88,heard:true};
 // Rendering can report a contact just after the next simulation tick.
 state=F.step(F.copyForTick(state));store.sample(state,null,()=>true);
 store.brush(state,hit);store.brush(state,hit);
 state=F.step(F.copyForTick(state));assert.equal(store.sample(state,null,()=>true),true);
 const reopened=Moments.create(storage),[clip]=reopened.list(state);
 assert.equal(clip.kind,'leaf-brush');
 assert.equal(reopened.list(state).length,1);
 assert.deepEqual(clip.frames.map(f=>f.tick),[hit.tick,hit.tick+1,hit.tick+2]);
 assert.equal(clip.leafBrush.offset,.88);
 assert.equal(clip.leafBrush.start,undefined);
 assert.equal(reopened.remove(state,clip.id),true);
 assert.equal(Moments.create(storage).list(state).length,0);
});

test('starred scenes keep their frames across days and do not block a new shelf visit',()=>{
 const storage=localStore(),recorder=Moments.create(storage),s=run(shelfVisit(),recorder,12);
 const [clip]=recorder.list(s);
 assert.ok(recorder.toggleStar(s,clip.id));
 assert.equal(recorder.list(s)[0].starred,true);
 const reopened=Moments.create(storage),tomorrow=run(shelfVisit(8580,true),reopened,22);
 const [fresh,saved]=reopened.list(tomorrow);
 assert.notEqual(fresh.id,saved.id);
 assert.equal(saved.id,clip.id);
 assert.deepEqual(saved.frames,clip.frames);
 assert.equal(Moments.isToday(tomorrow,saved),false);
 assert.equal(Moments.player(saved,false).state.worldTick,clip.frames[0].tick);
 assert.ok(reopened.toggleStar(tomorrow,saved.id));
 assert.deepEqual(Moments.create(storage).list(tomorrow),[fresh,{...clip,starred:false}]);
 assert.ok(reopened.toggleStar(tomorrow,clip.id));
 const muchLater={...tomorrow,worldTick:F.Environment.DAY_SECONDS*20};
 assert.ok(reopened.list(muchLater).some(c=>c.id===clip.id&&c.starred));
 assert.ok(reopened.toggleStar(muchLater,clip.id));
 assert.deepEqual(Moments.create(storage).list(muchLater),[]);
});

test('a failed star write leaves the previous membership in memory and on disk',()=>{
 const storage=localStore(),recorder=Moments.create(storage);
 const s=run(rainExit(),recorder,35),[clip]=recorder.list(s);
 const target={...storage,setItem:()=>{throw Error('storage full');}};
 const full=Moments.create(target);
 assert.equal(full.toggleStar(s,clip.id),false);
 assert.equal(full.list(s)[0].starred,undefined);
 assert.equal(Moments.create(storage).list(s)[0].starred,undefined);
});

test('shared replays use actual engine frames even when rendering skips ticks and keep the cue across days',()=>{
 const storage=localStore(),recorder=Moments.create(storage);
 let s=shelfVisit();
 const [lead,friend]=s.individuals;
 const cue={kind:'petal-pass',at:s.worldTick+.63,lead:lead.id,friend:friend.id};
 const observed=new Map();
 for(let i=0;i<4;i++){
  observed.set(s.worldTick,s.individuals.map(p=>[p.id,p.x,p.y]));
  if(i===0||i===3)assert.equal(!!recorder.shared(s,cue,i===3),i===3);
  else recorder.sample(s,null,()=>true);
  if(i<3)s=F.step(F.copyForTick(s));
 }
 const [clip]=recorder.list(s);
 assert.ok(recorder.toggleStar(s,clip.id));
 const [archived]=Moments.create(storage).list({...s,worldTick:s.worldTick+F.Environment.DAY_SECONDS});
 assert.deepEqual(archived.shared,cue);
 for(const f of archived.frames)assert.deepEqual(f.people.map(p=>[p.id,p.x,p.y]),observed.get(f.tick));
 const replay=Moments.player(archived,false);
 replay.update(1.2);
 assert.ok(Math.abs(replay.time-(Math.floor(cue.at)+1.2))<1e-9);
});

test('incremental recording stores one new payload and keeps read and star changes in metadata',async()=>{
 const s=F.create(0,82),p=s.individuals[0];
 s.started=true;s.worldTick=700;
 const background={...F.clone(s),individuals:[],events:[]};
 const old=Array.from({length:120},(_,i)=>({id:'old-'+i,kind:'shake',tick:400-i,
  point:{x:p.x,y:p.y},names:[p.name],background,frames:[{tick:400-i,people:[p]}],unread:true,...(i===1?{starred:true}:{})}));
 const writes=[],complete=[];
 const store=Moments.create({load:async()=>({clips:old,deleted:[]}),write(_world,delta){
  writes.push(delta);
  return new Promise(resolve=>complete.push(resolve));
 }});
 const pending=()=>new Promise(resolve=>setImmediate(resolve));
 store.list(s);
 await pending();
 assert.equal(store.list(s).length,120);
 assert.ok(store.markRead(s));
 await pending();
 assert.equal(writes.length,1);
 assert.equal(writes[0].put.length,0,'marking 120 clips as read transfers no frames or backgrounds');
 assert.ok(writes[0].metadata.flags.every(([,unread])=>unread===null));

 const savedShake=AfterRain.shake;
 try{
  let stamp=s.worldTick;
  AfterRain.shake=()=>stamp;
  store.sample(s);
  s.worldTick++;stamp=null;
  assert.equal(store.sample(s),true);
 }finally{AfterRain.shake=savedShake;}
 const fresh=store.list(s)[0];
 assert.equal(fresh.kind,'shake');
 assert.notEqual(fresh.id,old[0].id);
 assert.ok(store.toggleStar(s,old[0].id));
 await pending();
 assert.equal(writes.length,1,'a second write waits for the active transaction');
 complete.shift()();
 await pending();
 assert.deepEqual(writes[1].put.map(c=>c.id),[fresh.id]);
 assert.equal(writes[1].metadata.ids.length,121);
 assert.deepEqual(writes[1].metadata.flags.slice(0,3),[[null,true],[true,null],[true,null]]);

 assert.ok(store.remove(s,fresh.id));
 complete.shift()();
 await pending();
 assert.deepEqual(writes[2].remove,[fresh.id]);
 assert.equal(writes[2].put.length,0);
 assert.equal(store.list(s).length,120);
 complete.shift()();
 await pending();
});

test('an asynchronous load from another forest cannot replace the current scenes',async()=>{
 const s=F.create(0,3);s.started=true;s.worldTick=500;
 const open=new Map(),writes=[];
 const recorder=Moments.create({load:key=>new Promise(resolve=>open.set(key,resolve)),
  write:async(key,delta)=>{writes.push({key,delta});}});
 const pending=()=>new Promise(resolve=>setImmediate(resolve));
 const a={...s,deviceId:'storage-a'},b={...s,deviceId:'storage-b'};
 const key=garden=>'forest-moments-v1:'+garden.deviceId+':'+garden.createdAt;
 const clip=(garden,id)=>({id,kind:'shake',tick:garden.worldTick-1,names:[garden.individuals[0].name],
  point:garden.individuals[0],background:garden,frames:[{tick:garden.worldTick-1,people:garden.individuals}]});
 recorder.list(a);
 recorder.list(b);
 await pending();
 open.get(key(b))({clips:[clip(b,'new-forest')],deleted:[]});
 await pending();
 open.get(key(a))({clips:[clip(a,'old-forest')],deleted:[]});
 await pending();
 assert.deepEqual(recorder.list(b).map(c=>c.id),['new-forest']);
 assert.deepEqual(writes,[]);
});

test('failed incremental saves retry the pending changes together',async t=>{
 const s=F.create(0,81),pet=s.individuals[0];
 s.started=true;s.worldTick=600;
 const old={id:'old',kind:'shake',tick:599,point:pet,names:[pet.name],
  background:{...F.clone(s),individuals:[],events:[]},frames:[{tick:599,people:[pet]}],unread:true};
 let now=1000,errors=0;
 t.mock.method(Date,'now',()=>now);
 const writes=[];
 const store=Moments.create({load:async()=>({clips:[old],deleted:[]}),async write(_world,delta){
  writes.push(delta);
  if(writes.length===1)throw Error('write failed');
 }},()=>{errors++;});
 const settled=()=>new Promise(resolve=>setImmediate(resolve));
 store.list(s);
 await settled();
 assert.ok(store.toggleStar(s,old.id));
 await settled();
 assert.equal(errors,1);
 assert.ok(store.markRead(s));
 await settled();
 assert.equal(writes.length,1);

 now+=5000;
 store.list(s);
 await settled();
 assert.equal(writes.length,2);
 assert.deepEqual(writes[1].put,[]);
 assert.deepEqual(writes[1].metadata.flags,[[true,null]]);
 assert.equal(errors,1);
});
