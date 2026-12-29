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

test('admin can open the south walk and return friends safely when closing it',()=>{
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
 a.equal(W.travelBounds(s).y1,W.SOUTH_SCROLL_END);
 a.equal(F.Space.walkable(s,point),true);
 a.equal(F.Space.placement(s,s.individuals[0].id,point,false).ok,false);
 // 1.3.99: 억새밭도 제 이름을 가진 지역이다. 걷기·배치가 쓰는 bounds는 위에서 그대로임을 확인했다.
 a.equal(W.regionAt(s,point),'meadow');
 Object.assign(s.individuals[0],W.WIND_MEADOW.rest);
 F.valid(s);
 const saved=F.migrate(JSON.parse(JSON.stringify(s)),0);
 a.ok(W.southScrollOpen(saved));
 a.equal(saved.individuals[0].y,W.WIND_MEADOW.rest.y);
 const water=F.totalWater(saved);
 A.run(F,saved,'southScrollPreview',false);
 a.equal(W.areaOpen(saved,'meadow'),false);
 a.ok(W.streamPreviewOpen(saved));
 a.deepEqual(W.bounds(saved),bounds);
 // 1.3.243부터 북쪽 숲길은 '북쪽'이 열려 있을 때만 걷는 범위에 든다. 여기서는 닫혀 있다.
 a.equal(W.areaOpen(saved,'north'),false);
 a.deepEqual(W.accessTravelBounds(saved),{...bounds,y0:W.NORTH_PATH.y1});
 a.equal(F.Space.walkable(saved,point),false);
 a.ok(F.Space.walkable(saved,saved.individuals[0],saved.individuals[0].id));
 a.equal(F.totalWater(saved),water);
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

test('admin area switches preserve ownership, save their child choices, and return friends to open ground',()=>{
 const s=F.create(0,14),W=F.World;
 s.sunlight.balance=500;
 const northOnly=F.clone(s);
 A.run(F,northOnly,'area','lower',true);
 a.ok(W.areaOpen(northOnly,'lower')&&!W.areaOpen(northOnly,'lakeshore'));
 const ends=[1.25,1.86,3.02,5.02,5.02];
 for(const [index,id] of W.ADMIN_AREAS.entries()){
  a.equal(W.areaReady(s,id),true);
  A.run(F,s,'area',id,true);
  a.deepEqual(W.ADMIN_AREAS.map(key=>W.areaOpen(s,key)),W.ADMIN_AREAS.map((_,i)=>i<=index));
  a.equal(W.viewBounds(s).y1,ends[index]);
 }
 const lowerPoint=W.BAMBOO_ENTRY;
 a.equal(W.accessTravelBounds(s).y0,W.BAMBOO_BAND.y0);
 a.equal(F.Space.walkable(s,lowerPoint),true);
 a.equal(F.Space.placement(s,s.individuals[0].id,lowerPoint,false).ok,false);
 F.placeStreamCrossing(s,{x:1.58,y:2.44});
 F.layout(s,{moss:{x:.17,y:1.94}});
 Object.assign(s.individuals[0],W.WIND_MEADOW.rest);
 const owned=()=>({regions:s.world.regions,waterway:s.world.waterway,trees:s.world.trees,
  patches:s.patches,facilities:s.shelters.facilities,water:F.totalWater(s)});
 const prior=F.clone(owned());
 A.run(F,s,'area','lower',false);
 a.equal(s.individuals[0].y,W.WIND_MEADOW.rest.y);
 a.equal(W.accessTravelBounds(s).y1,W.SOUTH_SCROLL_END);
 a.equal(F.Space.walkable(s,lowerPoint),false);
 A.run(F,s,'area','lakeshore',false);
 a.ok(W.ADMIN_AREAS.every(id=>!W.areaOpen(s,id)));
 a.equal(W.areaContains(s,{x:.17,y:1.94}),false);
 a.equal(W.lakeOpen(s)&&W.southScrollOpen(s),true);
 a.equal(W.inside(s,s.individuals[0],W.accessTravel(s)),true);
 a.deepEqual(owned(),prior);
 a.throws(()=>A.run(F,s,'fillLake'),/호수/);
 a.throws(()=>F.storeObject(s,'moss'),/구역/);
 a.throws(()=>F.layout(s,{rock:{x:.17,y:1.94}}),/닫힌 구역/);
 const saved=F.migrate(JSON.parse(JSON.stringify(s)),0);
 a.ok(W.ADMIN_AREAS.every(id=>!W.areaOpen(saved,id)));
 a.ok(F.Shelter.plan(saved,'shelter-0','move',{x:.255,y:.29}));
 A.run(F,saved,'area','lakeshore',true);
 a.ok(W.ADMIN_AREAS.slice(0,-1).every(id=>W.areaOpen(saved,id)));
 a.equal(W.areaOpen(saved,'lower'),false);
 A.run(F,saved,'area','lower',true);
 a.equal(W.viewBounds(saved).y0,W.BAMBOO_BAND.y0);
 a.deepEqual(saved.world.waterway.points,prior.waterway.points);
 for(const [i,p] of saved.world.waterway.objects.entries()){
  const old=prior.waterway.objects[i];
  a.equal(p.id,old.id);
  a.ok(F.Space.distance(p,old)<1e-9);
 }
 F.valid(saved);
});

test('closing individual bands blocks new routes and restores without changing stored content',()=>{
 const s=F.create(0,14),W=F.World,start={x:.93,y:.59},geo={lakeshore:{x:1.36,y:-.01},south:{x:.17,y:1.4},creek:{x:.17,y:1.94},meadow:{x:1.6,y:4.49}};
 s.sunlight.balance=500;
 for(const id of W.ADMIN_AREAS)A.run(F,s,'area',id,true);
 F.placeStreamCrossing(s,{x:1.58,y:2.44});
 F.storeObject(s,'moss');
 for(const [id,point] of Object.entries(geo)){
  const copy=F.clone(s);
  a.ok(F.Space.route(copy,start,point));
  A.run(F,copy,'area',id,false);
  a.equal(F.Space.route(copy,start,point),null);
  a.throws(()=>F.unstoreObject(copy,'moss',point),/닫힌 구역/);
  a.ok(copy.objects.stored.some(p=>p.id==='moss'));
  A.run(F,copy,'area',id,true);
  a.ok(F.Space.route(copy,start,point));
  F.valid(copy);
 }
 const invalid=F.clone(s);invalid.world.adminClosedAreas=['south','south'];
 a.throws(()=>F.migrate(invalid,0),/관리자 구역/);
});
