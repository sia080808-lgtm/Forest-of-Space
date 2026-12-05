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

test('the stone, toes and bill register across the western shore',()=>{
 const s=lake(),stone=Bird.site(s);
 assert.ok(stone&&!F.World.inWater(s,stone)&&F.World.inWater(s,stone.bill));
 assert.ok(stone.bill.x>stone.x&&F.World.waterD(stone.bill.x,stone.bill.y)<1);
 assert.equal(Bird.site(F.create(0,18)),null);
 const rock=s.patches.find(p=>p.id==='rock');
 Object.assign(rock,{x:stone.x-.01,y:stone.y+.04});
 const fallback=Bird.site(s);
 assert.ok(fallback&&(fallback.x!==stone.x||fallback.y!==stone.y));
 assert.ok(!F.Space.onRock(s,fallback)&&F.World.inWater(s,fallback.bill));
 const withShelf=lake();
 withShelf.world.regions.push('south');
 withShelf.world.shelf={x:1.285,y:.695,flip:false};
 assert.ok(F.World.shelfOnLand(withShelf,withShelf.world.shelf));
 const shifted=Bird.site(withShelf);
 assert.ok(shifted&&(shifted.x!==stone.x||shifted.y!==stone.y));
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
 assert.ok(pose(.46).lift>0&&pose(.46).x<q.x);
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
 assert.ok(flight.lift>0&&flight.face===-1&&flight.x<q.x);
 assert.equal(pose(8.8),null);
 const raw=JSON.stringify(s);
 Bird.visit(s,84,q);
 assert.equal(JSON.stringify(s),raw);
 s.settings.reducedMotion=true;
 assert.deepEqual(pose(.46),pose(2.77));
 assert.deepEqual(pose(2.77).rings,[]);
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
