const {test}=require('node:test');
const a=require('node:assert/strict');
const F=require('../../app/src/main/assets/web/engine');
const A=require('../../app/src/main/assets/web/admin');
const Life=require('../../app/src/main/assets/web/wind-meadow-life');

const beds=[
 {x:1.31,y:3.50,width:.28,seed:1},{x:1.82,y:3.49,width:.31,seed:2},
 {x:.96,y:3.54,width:.31,seed:3},{x:2.20,y:3.52,width:.27,seed:4}
];
const update=(event,s)=>Life.update(event,s,beds,'autumn',F.World.SOUTH_SCROLL_END);

test('a random meadow flock stays put until a nearby walking friend flushes it',()=>{
 const s=F.create(0,25);
 for(const id of F.World.ADMIN_AREAS.slice(0,-1))A.run(F,s,'area',id,true);
 A.run(F,s,'weather','sun');A.run(F,s,'wind',23);
 const p=s.individuals[0];
 Object.assign(p,{x:1.56,y:3.30,stroll:{windMeadow:1},motion:{distance:.04,destination:{x:1.56,y:3.88}}});
 const picks=new Set();
 for(let tick=1;tick<=24;tick++){
  s.worldTick=tick;
  const visit=update(null,s)?.visit;
  a.ok(visit);
  picks.add(visit.from.seed);
 }
 a.equal(picks.size,2);
 const snapshot=JSON.stringify(s),event=update(null,s),visit=event.visit;
 a.equal(update(event,s).visit,visit);
 a.equal(JSON.stringify(s),snapshot,'wildlife preview does not drive the friend or write the save');
 Object.assign(p,{x:visit.from.x+.02,y:visit.from.y,motion:{distance:0}});
 s.worldTick+=3;
 a.equal(update(event,s).visit.flushed,undefined,'standing still does not trigger takeoff');
 p.motion.distance=.02;
 s.worldTick++;
 a.equal(update(event,s).visit.flushed,s.worldTick);
 a.equal(Life.birds(visit,s.worldTick+.08,false).filter(bird=>bird.flying).length,1);
 a.equal(Life.birds(visit,s.worldTick+.82,false).filter(bird=>bird.flying).length,visit.count);
 a.equal(Life.birds(visit,s.worldTick+.82,true).length,0,'reduced motion omits the burst of flight');
 s.worldTick+=10;
 a.equal(update(event,s).visit,undefined);
});

test('1.3.100: an everyday meadow walk draws the flock, and fog is weather enough for it',()=>{
 const s=F.create(0,25);
 for(const id of F.World.ADMIN_AREAS.slice(0,-1))A.run(F,s,'area',id,true);
 A.run(F,s,'weather','fog');A.run(F,s,'wind',46);
 s.worldTick=1;
 const p=s.individuals[0];
 // No stroll at all: before 1.3.100 only the one-off `stroll.windMeadow` sightseeing walk counted,
 // so the flock disappeared from a save for good once every friend had taken that walk once.
 Object.assign(p,{x:1.56,y:3.30,motion:{distance:.04,destination:{x:1.56,y:3.88}}});
 a.ok(update(null,s)?.visit,'억새밭을 걷기만 해도 내려앉는다');
 A.run(F,s,'wind',52);
 a.equal(update(null,s),null,'바람이 거세면 오지 않는다');
 A.run(F,s,'wind',46);A.run(F,s,'weather','rain');
 a.equal(update(null,s),null,'비 오는 날에는 오지 않는다');
 A.run(F,s,'weather','fog');
 s.worldTick=535;
 a.ok(update(null,s)?.visit,'한낮 끝까지는 온다');
 s.worldTick=545;
 a.equal(update(null,s),null,'해 질 녘에는 오지 않는다');
 s.worldTick=1;
 p.motion.distance=0;
 a.equal(update(null,s)?.visit,undefined,'서 있기만 하는 친구는 부르지 않는다');
});

test('a gust moves down the grass in sequence and lets the first clump recover',()=>{
 const upper={x:1.48,y:3.05},lower={x:1.64,y:4.55};
 a.ok(Life.gust(upper,3.60,0,27)>.17);
 a.equal(Life.gust(lower,3.60,0,27),0);
 a.equal(Life.gust(upper,5.71,0,27),0);
 a.ok(Life.gust(lower,5.71,0,27)>.17);
 a.equal(Life.gust(lower,5.71,0,0),0);
});

test('a sunlit lizard uses different real ruin edges and hides at the same rock when startled',()=>{
 const s=F.create(0,25);
 for(const id of F.World.ADMIN_AREAS.slice(0,-1))A.run(F,s,'area',id,true);
 A.run(F,s,'weather','sun');A.run(F,s,'wind',12);
 s.climate.T=53;
 const p=s.individuals[0];
 Object.assign(p,{x:1.58,y:3.95,motion:{distance:.04}});
 const keys=new Set();
 for(let tick=100;tick<130;tick++){
  s.worldTick=tick;
  const {visit}=Life.updateLizard(null,s,false);
  a.ok(visit?.site.key.startsWith('ruin:'));
  keys.add(visit.site.key);
 }
 a.equal(keys.size,2);
 const unchanged=JSON.stringify(s),memory=Life.updateLizard(null,s,false),visit=memory.visit;
 a.equal(JSON.stringify(s),unchanged);
 const start=Life.lizard(visit,visit.start),peek=Life.lizard(visit,visit.start+.75),bask=Life.lizard(visit,visit.start+4);
 a.equal(start.x,visit.site.den.x);
 a.equal(peek.phase,'peek');
 a.equal(bask.x,visit.site.bask.x);
 a.equal(bask.depth,peek.depth);
 a.equal(Life.lizard(visit,visit.start+.75,true),null);
 a.equal(Life.lizard(visit,visit.start+4,true).stroke,0);
 Object.assign(p,visit.site.bask,{motion:{distance:0}});
 s.worldTick+=5;
 a.equal(Life.updateLizard(memory,s,false).visit.alert,undefined);
 p.motion.distance=.03;
 s.worldTick++;
 a.equal(Life.updateLizard(memory,s,false).visit.alert,s.worldTick);
 const dash=Life.lizard(visit,s.worldTick+.5);
 a.equal(dash.phase,'retreat');
 a.equal(dash.face,-visit.site.side);
 a.equal(dash.depth,peek.depth);
 a.equal(Life.lizard(visit,s.worldTick+1),null);
 F.storeMeadowRuin(s);
 a.equal(Life.updateLizard(memory,s,false).visit,undefined);
 for(const ruin of F.Ruins.placed(s))F.storeFortressRuin(s,ruin.id);
 a.deepEqual(Life.lizardSites(s),[],'there is no separate lizard den after storing the ruins');
 a.equal(Life.updateLizard(memory,s,true),null);
 A.run(F,s,'weather','rain');
 a.equal(Life.updateLizard(memory,s,false),null);
});

test('the wall lizard walks the sunny crown, hides from a close passing friend and peeks after it leaves',()=>{
 const s=F.create(0,25);
 for(const id of F.World.ADMIN_AREAS.slice(0,-1))A.run(F,s,'area',id,true);
 A.run(F,s,'weather','sun');A.run(F,s,'wind',6);
 s.climate.T=55;
 const wall=F.Ruins.active(s,'fortress-wall'),p=s.individuals[0];
 Object.assign(p,{x:wall.x+.06,y:wall.y+.30,motion:{distance:.03}});
 s.worldTick=203;
 const unchanged=JSON.stringify(s),memory=Life.updateLizard(null,s,false),visit=memory.visit;
 a.equal(JSON.stringify(s),unchanged);
 a.ok(visit.site.wall);
 const advance=count=>{for(let i=0;i<count;i++){s.worldTick++;Life.updateLizard(memory,s,false);}};
 const pose=()=>Life.lizard(visit,s.worldTick+.35,false);
 a.equal(pose().phase,'peek');
 a.ok(pose().lip);
 advance(6);
 const morning=pose();
 a.equal(morning.phase,'bask');
 a.ok(morning.x<wall.x&&morning.y<wall.y&&morning.depth>wall.y);
 const walk=[];
 for(let i=0;i<19;i++){
  advance(1);
  const frame=pose();
  if(frame.phase==='walk')walk.push(frame);
 }
 const later=pose();
 a.ok(walk.length>=2&&walk.every(q=>q.x>morning.x&&q.x<later.x));
 a.ok(walk.every(q=>q.face===1));
 a.equal(later.phase,'bask');
 a.ok(later.x>morning.x+.09&&later.y<morning.y);
 Object.assign(p,{x:later.x,y:wall.y+.105,motion:{distance:.04}});
 advance(1);
 a.equal(pose().phase,'retreat');
 a.equal(Life.lizard(visit,s.worldTick+.35,true),null);
 Object.assign(p,{x:visit.site.den.x,motion:{distance:0}});
 advance(6);
 a.equal(pose(),null);
 p.y=wall.y+.31;
 advance(4);
 const peek=pose();
 a.equal(peek.phase,'peek');
 a.equal(peek.lip.x,visit.site.den.x);
 a.equal(peek.face,-1);

 s.worldTick=450;
 p.motion.distance=.03;
 const afternoon=Life.updateLizard(null,s,false);
 for(let i=0;i<7;i++){s.worldTick++;Life.updateLizard(afternoon,s,false);}
 const high=Life.lizard(afternoon.visit,s.worldTick+.35,true);
 a.equal(high.phase,'bask');
 a.equal(high.stroke,0);
 a.ok(high.x>later.x+.11&&high.y<later.y);
 F.moveFortressRuin(s,{x:wall.x,y:wall.y,flip:true},wall.id);
 a.equal(Life.updateLizard(afternoon,s,false).visit,undefined);
 a.equal(Life.lizardSites(s).find(q=>q.wall).den.y,visit.site.den.y);
 const mirrored=Life.lizardSites(s).find(q=>q.wall);
 a.ok(Math.abs(high.x+mirrored.track[7].x-2*wall.x)<1e-8);
});
