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
