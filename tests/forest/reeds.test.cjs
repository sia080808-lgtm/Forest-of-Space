const {test}=require('node:test');
const assert=require('node:assert/strict');
const F=require('../../app/src/main/assets/web/engine');
const Bird=require('../../app/src/main/assets/web/shore-bird');
const {Reeds:R}=F.World;

function lakeshore(){
 const s=F.create(0,18);
 s.started=true;
 F.World.openLake(s);
 s.sunlight.balance=100;
 Object.assign(s.weather,{kind:'sun',wind:7,intensity:0,transition:0,remaining:220});
 s.climate.T=63;
 return s;
}

function plant(s){
 const [position]=R.candidates(s,{x:1.48,y:.35});
 F.layout(s,{'reed-1':position},{purchase:true});
 return R.at(s,'reed-1');
}

test('reeds occupy shallow shoreline, grow by game time, and can move without interrupting friends',()=>{
 const closed=F.create(0,18),s=lakeshore(),player=s.individuals[0];
 const [spot]=R.candidates(s,{x:1.48,y:.35});
 assert.deepEqual(R.all(closed),[]);
 assert.throws(()=>F.validateLayout(closed,{'reed-1':spot}),/얕은 물가/);
 assert.throws(()=>F.validateLayout(s,{'reed-1':{x:F.World.LAKE.cx,y:F.World.LAKE.cy}}),/얕은 물가/);
 const r=plant(s);
 assert.equal(F.Sunlight.balance(s),86);
 assert.equal(R.status(s,r).name,'새순');
 assert.throws(()=>F.validateLayout(s,{'reed-2':spot}),/간격/);
 r.age=1199;
 F.step(s);
 assert.equal(R.status(s,r).name,'어린 갈대');
 const before=F.clone(player),next=R.candidates(s,{x:2.8,y:.4})[0];
 F.layout(s,{'reed-1':next});
 assert.deepEqual(R.at(s,'reed-1'),{id:'reed-1',...next,age:1200});
 assert.deepEqual(player,before);
 assert.equal(F.Sunlight.balance(s),86);
 const moved=R.at(s,'reed-1');
 moved.age=3599;s.worldTick=10800+F.World.ICE.freeze+1;
 R.grow(s);
 assert.equal(moved.age,3599);
 assert.throws(()=>F.validateLayout(s,{'reed-1':spot}),/녹으면/);
 s.worldTick=14401;R.grow(s);
 assert.equal(R.status(s,moved).name,'다 자란 갈대');
 F.valid(s);
});

test('a summer nymph uses a mature planted stem and waits for calm before opening its wings',()=>{
 const s=lakeshore(),r=plant(s);
 r.age=3600;
 let nymph;
 for(s.worldTick=3600;s.worldTick<4500&&!nymph;s.worldTick++){
  F.World.lakeStep(s);
  nymph=s.world.lake.life.find(o=>o.kind==='nymph'&&o.reed===r.id);
 }
 assert.ok(nymph);
 assert.equal(R.host(s,nymph),r);
 const tick=Math.ceil((nymph.born+F.World.LIFE.emerge)/1200)*1200;
 s.worldTick=tick;
 s.weather.kind='rain';
 F.World.lakeStep(s);
 assert.equal(nymph.kind,'nymph');
 s.worldTick=tick+F.World.LIFE.check;
 s.weather.kind='sun';
 F.World.lakeStep(s);
 assert.equal(nymph.kind,'dragonfly');
 assert.equal(nymph.rest,s.worldTick+R.takeoff);
 assert.equal(R.host(s,nymph),r);
 F.valid(s);
 const target=R.candidates(s,{x:3,y:.4})[0];
 F.layout(s,{'reed-1':target});
 assert.equal(R.host(s,nymph),null);
 assert.deepEqual({x:nymph.x,y:nymph.y},{x:r.x,y:r.y});
});

test('mature reeds add a bird route while shallow dipping and tree perches remain available',()=>{
 const s=lakeshore();
 const initial=Bird.site(s,0),r=plant(s);
 assert.deepEqual(Bird.site(s,0),initial);
 r.age=3600;
 const route=Bird.site(s,0);
 assert.ok(F.World.waterDistance2(route,r)<.215**2);
 assert.ok(!F.World.inWater(s,route)&&F.World.inWater(s,route.bill));
 s.world.trees=[{id:'willow-1',x:1.43,y:.67}];
 assert.equal(Bird.site(s,1).branch?.tree.id,'willow-1');
});
