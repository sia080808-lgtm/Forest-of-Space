'use strict';
// 0.9.5 관리자 도구: every action works on a real save, keeps it valid, keeps the water total balanced (ledger.admin)
const test=require('node:test'),a=require('node:assert/strict'),F=require('../../app/src/main/assets/web/engine.js'),A=require('../../app/src/main/assets/web/admin.js');
const game=()=>{const s=F.create(0,3);s.started=true;F.advance(s,300);return s;};
const bal=s=>F.totalWater(s)-s.ledger.rain+s.ledger.evaporation+s.ledger.outflow+s.ledger.physiology-(s.ledger.lake||0)-(s.ledger.admin||0);
test('AD-01 time, season, weather, climate; the clock only moves forward',()=>{const s=game(),t0=s.worldTick;
 A.run(F,s,'time','night');a.equal(((s.worldTick%1200)+1200)%1200,1000);a.ok(s.worldTick>t0);
 A.run(F,s,'season',3);a.equal(F.Environment.season(s),'winter');A.run(F,s,'weather','rain');a.equal(s.weather.kind,'snow','winter rain falls as snow');
 A.run(F,s,'season',1);A.run(F,s,'weather','gale');a.ok(s.weather.wind>=60);A.run(F,s,'climate','C04');F.valid(s);
 a.throws(()=>A.run(F,s,'advance',7),/진행/);});
test('the admin season jump visibly lands on the first day of the selected season',()=>{
 const s=game(),clock=s.worldTick;
 for(const [index,id] of F.Environment.SEASONS.entries()){
  A.run(F,s,'season',index);
  const cal=F.Environment.calendar(s);
  a.equal(cal.id,id);
  a.equal(cal.day,1);
  a.equal(cal.blend,1);
  a.equal(s.worldTick,clock);
 }
});
test('AD-02 levels, reset, stats keep water balanced; summon and welcome a friend',()=>{const s=game(),b0=bal(s);
 A.run(F,s,'level','all',10);a.ok(s.individuals.filter(p=>p.active).every(p=>p.xp===150&&F.level(p)===10));
 A.run(F,s,'resetLevels');a.ok(s.individuals.every(p=>p.xp===0&&p.growthSeconds===0));
 for(const k of Object.keys(A.STATS))A.run(F,s,'stats','all',k);a.ok(Math.abs(bal(s)-b0)<1e-9,'water balanced');F.valid(s);
 A.run(F,s,'summon','neolbi');a.equal(s.recruitment.visitor.species,'neolbi');A.run(F,s,'dismiss');a.equal(s.recruitment.visitor,null);
 A.run(F,s,'welcome','bosong');a.ok(s.individuals.some(p=>p.species==='bosong'&&p.active));a.throws(()=>A.run(F,s,'summon','bosong'),/이미/);F.valid(s);});
test('AD-03 unlocks and objects',()=>{const s=game();A.run(F,s,'openLake');a.ok(F.World.lakeOpen(s));a.throws(()=>A.run(F,s,'openLake'),/이미/);
 A.run(F,s,'unlockShelter');a.equal(s.shelters.unlocked,true);A.run(F,s,'unlockObjects');a.ok(Object.values(s.objects.upgrades).every(m=>m.unlocked===3));
 const b0=bal(s);A.run(F,s,'spring',false);a.equal(s.spring.water,0);A.run(F,s,'spring',true);a.ok(Math.abs(bal(s)-b0)<1e-9);A.run(F,s,'compost');A.run(F,s,'leaves');A.run(F,s,'clearCreatures');F.valid(s);
 a.ok(s.events.some(e=>e.type==='admin'));a.throws(()=>A.run(F,s,'nope'),/관리자/);});

test('admin can prepare the creek and toggle the saved south scroll without extending playable ground',()=>{
 const s=game(),W=F.World,tick=s.worldTick;
 a.equal(W.southScrollOpen(s),false);
 a.throws(()=>A.run(F,s,'southScrollPreview',true),/시냇가/);
 A.run(F,s,'openCreek');
 a.equal(s.worldTick,tick);
 a.ok(W.streamPreviewOpen(s));
 a.ok(s.shelters.facilities.some(F.Shelter.isRock));
 a.throws(()=>A.run(F,s,'openCreek'),/이미/);
 F.valid(s);
 const bounds=W.bounds(s),point={x:W.CREEK_TRAIL.x,y:W.SOUTH_STREAM.end+.8};
 A.run(F,s,'southScrollPreview',true);
 a.ok(W.southScrollOpen(s));
 a.deepEqual(W.bounds(s),bounds);
 a.equal(F.Space.walkable(s,point),false);
 a.equal(W.regionAt(s,point),undefined);
 const saved=F.migrate(JSON.parse(JSON.stringify(s)),0);
 a.ok(W.southScrollOpen(saved));
 A.run(F,saved,'southScrollPreview',false);
 a.equal(W.southScrollOpen(saved),false);
 a.ok(W.streamPreviewOpen(saved));
 a.deepEqual(W.bounds(saved),bounds);
 F.valid(saved);
});

test('season preview shows sixteen day selections without rewriting the garden clock or save',()=>{
 const s=game(),E=F.Environment;
 F.World.openLake(s);
 const live=JSON.stringify(s),summer=[];
 for(let index=0;index<4;index++)for(let day=1;day<=4;day++){
  const v=A.seasonPreview(F,s,index,day),cal=E.calendar(v.state);
  a.equal(cal.index,index);
  a.equal(cal.day,Math.min(day,3));
  a.equal(v.day,day);
  a.equal(E.timeKey(v.state),'noon');
  if(day===4)a.equal(cal.into,E.SEASON_LEN-1);
  if(index===0&&day===1)a.equal(F.World.iceState(v.state).stage,'thawing');
  if(index===3&&day===1)a.equal(F.World.iceState(v.state).stage,'forming');
  if(index===1)summer.push(v.state.world.lake.lilies.map(l=>F.World.lilyStage(v.state,l)).join(','));
  v.update(.1);a.equal(v.time,.1);
 }
 a.ok(new Set(summer).size>2,'lilies follow their usual lifecycle on preview days');
 a.equal(JSON.stringify(s),live);
 a.throws(()=>A.seasonPreview(F,s,0,5),/일차/);
 s.environment.climate='C04';
 const dry=A.seasonPreview(F,s,3,4).state;
 a.equal(F.World.iceState(dry).stage,'water');
 a.ok(dry.patches.every(p=>p.snowWater===0));
});
