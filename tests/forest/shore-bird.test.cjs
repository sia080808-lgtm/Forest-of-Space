const {test}=require('node:test');
const assert=require('node:assert/strict');
const {createCanvas,loadImage}=require('@napi-rs/canvas');
const path=require('node:path');
const F=require('../../app/src/main/assets/web/engine');
const Bird=require('../../app/src/main/assets/web/shore-bird');

function lake(){
 const s=F.create(0,18);
 s.started=true;F.World.openLake(s);
 s.worldTick=76;
 Object.assign(s.weather,{kind:'sun',wind:9,transition:0});
 return s;
}

test('daily bank positions vary on both sides while toes stay dry and the bill reaches water',()=>{
 const s=lake();
 const sites=Array.from({length:30},(_,day)=>Bird.site(s,day));
 assert.ok(new Set(sites.map(p=>p.x)).size>12);
 assert.deepEqual([...new Set(sites.map(p=>p.face))].sort(),[-1,1]);
 for(const p of sites){
  assert.ok(!F.World.inWater(s,p)&&F.World.waterD(p.bill.x,p.bill.y)<1);
  assert.equal(Math.sign(p.bill.x-p.x),p.face);
 }
 assert.equal(Bird.site(F.create(0,18)),null);
 assert.deepEqual(Bird.site(s),Bird.site(s));
 const bank=Bird.site(s);
 const rock=s.patches.find(p=>p.id==='rock');
 Object.assign(rock,{x:bank.x-.01,y:bank.y+.028});
 const fallback=Bird.site(s);
 assert.notDeepEqual([fallback.x,fallback.y],[bank.x,bank.y]);
 assert.ok(!F.Space.onRock(s,fallback));
});

test('one visit is visible on a calm morning with liquid water',()=>{
 const s=lake(),at=new Set();
 for(let t=0;t<1200;t++){
  s.worldTick=t;
  const starts=Bird.start(s);
  if(starts!=null)at.add(starts);
 }
 assert.deepEqual([...at],[76]);
 s.worldTick=76;
 for(const weather of [
  {kind:'rain',wind:6,intensity:70},{kind:'snow',wind:5,intensity:18},{kind:'sun',wind:35,intensity:0}
 ]){
  Object.assign(s.weather,weather);
  assert.equal(Bird.start(s),null);
 }
 Object.assign(s.weather,{kind:'cloud',wind:12});
 assert.equal(Bird.start(s),76);
 s.worldTick=10800+76+(9*17)%28;
 assert.equal(F.World.liquidLake(s),false);
 assert.equal(Bird.start(s),null);
});

test('the bird lands, drinks twice from one connected point, and takes off',()=>{
 const s=lake(),q=Bird.site(s);
 const pose=t=>{s.worldTick=Math.floor(76+t);return Bird.visit(s,76+t,q);};
 assert.ok(pose(.46).lift>0&&Math.sign(q.x-pose(.46).x)===q.face);
 assert.equal(pose(1.40).lift,0);
 for(const t of [2.77,4.53]){
  const dip=pose(t);
  assert.equal(dip.cell,1);
  assert.deepEqual([dip.x,dip.y,dip.bill], [q.x,q.y,q.bill]);
  assert.equal(dip.rings.length,1);
 }
 assert.ok([6,7,8,9].includes(pose(2.52).cell));
 assert.ok([6,7,8,9].includes(pose(2.99).cell));
 assert.equal(pose(3.32).cell,2);
 const flight=pose(7.92);
 assert.ok(flight.lift>0&&flight.face===-q.face&&Math.sign(q.x-flight.x)===q.face);
 assert.ok(pose(8.76).alpha<.15);
 assert.equal(pose(8.8),null);
 const raw=JSON.stringify(s);
 Bird.visit(s,84,q);
 assert.equal(JSON.stringify(s),raw);
 s.settings.reducedMotion=true;
 assert.deepEqual(pose(.46),pose(2.77));
 assert.deepEqual(pose(2.77).rings,[]);
});

test('a nearby mature tree extends the drinking visit with a branch landing and local song',()=>{
 const s=lake();
 s.world.trees=[{id:'willow-1',x:1.43,y:.67}];
 const start=Bird.start(s),route=Bird.site(s);
 assert.equal(route.branch.tree.id,'willow-1');
 const pose=t=>Bird.visit(s,start+t,route,start);
 assert.ok(pose(8).lift>0);
 assert.equal(pose(9.2).y,route.branch.y);
 assert.equal(pose(9.2).castShadow,false);
 assert.ok(pose(9.2).depth>route.branch.tree.y);
 assert.equal(pose(9.98).cell,2);
 assert.equal(pose(10.69).song,1);
 assert.equal(pose(11.78).song,-1);
 assert.equal(Bird.site(s,1).calls,3);
 const call=Bird.songCue(pose(9.98),route.branch,start);
 assert.ok(call.level>0&&call.pan===0);
 assert.equal(Bird.songCue(pose(9.98),{x:-1,y:0},start),null);
 assert.equal(Bird.songCue(pose(9.2),route.branch,start),null);
 assert.equal(pose(14.8),null);
 s.settings.reducedMotion=true;
 assert.equal(pose(8).lift,0);
 assert.equal(pose(9.98).cell,0);
 s.world.trees[0].growthAge=0;
 assert.equal(Bird.site(s).branch,null);
});

test('the atlas key poses and bow transitions draw with real alpha',async()=>{
 const art=await loadImage(path.join(__dirname,'../../app/src/main/assets/web/assets/forest/lake/life-shore-bird.webp'));
 assert.deepEqual([art.width,art.height],[528,624]);
 const s=lake(),perch=Bird.site(s);
 s.worldTick=78;
 const dip=Bird.visit(s,78.79,perch),c=createCanvas(160,144).getContext('2d');
 const before=JSON.stringify(s);
 c.translate(75-dip.x*360,80-dip.y*576);
 Bird.water(c,dip,360,576);
 Bird.paint(c,art,dip,360,576);
 const pixels=c.getImageData(0,0,160,144).data;
 assert.equal(pixels[3],0);
 assert.ok(pixels.some((n,i)=>i%4===3&&n>150));
 assert.equal(JSON.stringify(s),before);
});

test('the occasional bath uses real shallow water, two timed drops, and the normal exit',()=>{
 const s=lake(),base=1200+76+17;
 s.worldTick=base;s.climate.T=60;
 const route=Bird.site(s);
 assert.ok(route.bath&&F.World.waterD(route.bath.x,route.bath.y)<1);
 assert.equal(Bird.site(s,0).bath,null);
 for(const age of [7.14,7.87]){
  const q=Bird.visit(s,base+age,route,base);
  assert.ok(q.bathing&&q.rings.length);
  assert.deepEqual(q.waterPoint,route.bath);
  assert.equal(Bird.soundCue(q,q,base).cue,'shoreBirdBath');
  assert.equal(Bird.soundCue(q,{x:-1,y:0},base),null);
 }
 assert.equal(Bird.visit(s,base+8,route,base).bathing,true);
 assert.equal(Bird.visit(s,base+9.7,route,base).x,route.x);
 assert.equal(Bird.visit(s,base+13,route,base),null);
 s.settings.reducedMotion=true;
 assert.deepEqual(Bird.visit(s,base+7.14,route,base).rings,[]);
 s.climate.T=30;
 assert.equal(Bird.site(s).bath,null);
});
