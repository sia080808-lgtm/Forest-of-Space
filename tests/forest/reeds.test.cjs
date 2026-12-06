const {test}=require('node:test');
const assert=require('node:assert/strict');
const F=require('../../app/src/main/assets/web/engine');
const Bird=require('../../app/src/main/assets/web/shore-bird');
const Cards=require('../../app/src/main/assets/web/object-cards');
const {Reeds:R}=F.World;

function lakeshore(){
 const s=F.create(0,18);
 s.started=true;s.deviceId='reed-test';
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

test('the old shore clumps join a save once without consuming purchased slots or changing existing plants',()=>{
 const previous=lakeshore();
 previous.version='1.3.40';
 const paid={id:'reed-1',x:1.505,y:.358,age:410};
 previous.world.reeds=[paid];
 const s=F.migrate(previous),r=R.at(s,'reed-8'),east=R.at(s,'reed-10');
 assert.deepEqual(r,{id:'reed-8',x:1.505,y:.358,age:3600});
 assert.equal(east.x,2.955);
 assert.deepEqual(R.at(s,'reed-1'),paid);
 assert.equal(R.ids.filter(id=>!R.at(s,id)).length,15);
 assert.equal(R.all(s).length,5);
 assert.equal(R.all(previous).length,1);
 assert.equal(s.sunlight.balance,previous.sunlight.balance);
 const target=R.candidates(s,{x:2.5,y:.98})[0];
 F.layout(s,{'reed-8':target},{purchase:true});
 const moved={id:'reed-8',...target,age:3600};
 assert.deepEqual(R.at(s,'reed-8'),moved);
 assert.throws(()=>F.validateLayout(s,{'reed-8':paid}),/간격/);
 assert.equal(s.sunlight.balance,previous.sunlight.balance);
 const reopened=F.migrate(s);
 assert.deepEqual(R.all(reopened),R.all(s));
 assert.ok(!R.all(reopened).some(q=>q.id==='reed-8'&&q.x===r.x));
});

test('four native clumps and sixteen purchased clumps fill the twenty slots across save and reload',()=>{
 const s=lakeshore(),initial=F.clone(R.all(s));
 const ids=Array.from({length:20},(_,i)=>`reed-${i+1}`).filter(id=>!initial.some(r=>r.id===id));
 s.sunlight.balance=500;
 assert.equal(R.limit,20);
 assert.deepEqual(R.ids,ids);
 const near={x:1.48,y:.35};
 for(const id of ids){
  const [position]=R.candidates(s,near);
  F.layout(s,{[id]:position},{purchase:true});
 }
 assert.equal(R.all(s).length,20);
 assert.deepEqual(R.all(s).slice(0,4),initial);
 assert.equal(F.Sunlight.balance(s),500-16*F.Sunlight.prices.reed);
 const reopened=F.migrate(JSON.parse(JSON.stringify(s)));
 assert.deepEqual(R.all(reopened),R.all(s));
 const [free]=R.candidates(reopened,near);
 assert.throws(()=>F.validateLayout(reopened,{'reed-21':free}));
 const existing=R.at(reopened,'reed-20');
 F.layout(reopened,{'reed-20':free},{purchase:true});
 assert.deepEqual(R.at(reopened,'reed-20'),{...existing,...free});
 assert.equal(F.Sunlight.balance(reopened),F.Sunlight.balance(s));
 F.valid(reopened);
});

test('normal and admin unlock seed the same shoreline, and summer fill uses those actual stems',()=>{
 const s=lakeshore(),automatic=F.create(0,18);
 automatic.worldTick=F.World.LAKE.season;
 F.World.lakeStep(automatic);
 assert.deepEqual(R.all(s),R.all(automatic));
 assert.equal(R.all(s).length,4);
 assert.ok(R.mature(s).every(q=>R.art(q.id)));
 s.worldTick=3600;
 F.World.fillLake(s);
 const nymph=s.world.lake.life.find(o=>o.kind==='nymph');
 assert.ok(nymph&&R.host(s,nymph));
 F.valid(s);
});

test('the ordinary placement band and size-based spacing include each native reed site',()=>{
 const s=lakeshore();
 for(const {id,x,y} of [...R.all(s)]){
  const old={x,y};
  const target=R.candidates(s,{x:2.42,y:.99})[0];
  F.layout(s,{[id]:target},{purchase:true});
  F.layout(s,{[id]:old},{purchase:true});
  assert.deepEqual(R.at(s,id),{id,...old,age:3600});
 }
 assert.ok(R.candidates(s,{x:3,y:.23}).some(p=>F.World.waterD(p.x,p.y)>1.10));
 assert.throws(()=>F.validateLayout(s,{'reed-1':{x:3.22,y:.25}}),/얕은 물가/);
 assert.equal(F.Sunlight.balance(s),100);
 F.valid(s);
});

test('the placement guide samples the same shore and spacing rules as layout',()=>{
 const s=lakeshore(),p=plant(s);
 const midpoint=({x,y,width,height})=>({x:x+width/2,y:y+height/2});
 const before=R.guide(s,'reed-2'),moving=R.guide(s,p.id);
 assert.ok(before.length>0);
 for(const row of before)F.validateLayout(s,{'reed-2':midpoint(row)});
 for(const row of moving)F.validateLayout(s,{[p.id]:midpoint(row)});
 const covers=(row,q)=>q.x>row.x&&q.x<row.x+row.width&&q.y>row.y&&q.y<row.y+row.height;
 assert.equal(before.some(row=>covers(row,p)),false);
 assert.equal(moving.some(row=>covers(row,p)),true);
 s.worldTick=10800+F.World.ICE.freeze+1;
 assert.deepEqual(R.guide(s,'reed-2'),[]);
});

test('a frog swims to a mature clump, hides, peeks, and resumes after a saved visit',()=>{
 const s=lakeshore(),host=R.at(s,'reed-9');
 s.worldTick=3600;
 Object.assign(s.world.lake,{nextLife:999999,nextLily:999999,
  life:[{id:'life3',kind:'frog',x:host.x-.17,y:host.y+.04,born:3500}]});
 const frog=s.world.lake.life[0],rng=s.rng.lake;
 F.World.lakeStep(s);
 assert.equal(frog.reedVisit.id,host.id);
 assert.equal(R.frogPose(s,frog,s.worldTick),null);
 for(let i=0;i<60&&frog.reedVisit.at===undefined;i++){
  s.worldTick++;F.World.lakeStep(s);
 }
 assert.ok(Number.isSafeInteger(frog.reedVisit.at));
 assert.equal(s.rng.lake,rng);
 const at=s.worldTick;
 const pose=time=>R.frogPose(s,frog,at+time);
 assert.ok(Math.abs(pose(.85).brush)>.1);
 assert.equal(pose(2).alpha,0);
 assert.equal(pose(2).x,host.x);
 assert.ok(Math.abs(pose(5).x-host.x)>0);
 assert.equal(pose(5).alpha,1);
 assert.equal(pose(0).face,-pose(5).face);
 assert.equal(pose(8).x,frog.x);
 assert.equal(pose(8).step,0);
 s.settings.reducedMotion=true;
 assert.deepEqual(pose(2),pose(5));
 assert.equal(pose(2).brush,0);
 s.settings.reducedMotion=false;
 s.worldTick=at+3;
 assert.equal(F.World.sighting(s,'frog'),null);
 const reopened=F.migrate(JSON.parse(JSON.stringify(s))),saved=reopened.world.lake.life[0];
 assert.deepEqual(saved.reedVisit,frog.reedVisit);
 const next=R.candidates(s,{x:2.3,y:.91})[0];
 F.layout(s,{[host.id]:next});
 assert.equal(R.frogPose(s,frog,s.worldTick),null);
 F.World.lakeStep(s);
 assert.equal(frog.reedVisit,undefined);
 assert.equal(frog.x,saved.x);
 reopened.worldTick=saved.rest;
 reopened.weather.kind='rain';
 F.World.lakeStep(reopened);
 assert.equal(saved.reedVisit,undefined);
 F.valid(reopened);
});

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

test('only an actual takeoff leaves a shell, which stays with that site briefly across a reload',()=>{
 const s=lakeshore(),r=R.at(s,'reed-8'),t=4800;
 const nymph={id:'life40',kind:'nymph',x:r.x,y:r.y,born:t-900,reed:r.id};
 s.worldTick=t;s.world.lake.life=[nymph,{...nymph,id:'life41',kind:'dragonfly',born:t,x:2.6,y:.6,reed:undefined}];
 F.World.lakeStep(s);
 assert.equal(nymph.kind,'dragonfly');
 assert.equal(R.shell(s,r),0);
 s.worldTick=t+R.takeoff;
 Object.assign(s.weather,{kind:'rain',intensity:80});
 F.World.lakeStep(s);
 assert.equal(R.shell(s,r),0);
 s.worldTick++;
 Object.assign(s.weather,{kind:'sun',intensity:0});
 F.World.lakeStep(s);
 assert.equal(r.shellAt,s.worldTick);
 assert.equal(R.all(s).filter(p=>R.shell(s,p)).length,1);
 assert.match(Cards.model(s,r.id).status,/오늘 아침.*날아갔어요/);
 s.worldTick++;F.World.lakeStep(s);
 assert.equal(r.shellAt,s.worldTick-1);
 const reopened=F.migrate(s),kept=R.at(reopened,r.id);
 assert.equal(kept.shellAt,r.shellAt);
 const relocated=R.candidates(s,{x:2.6,y:.99})[0];
 F.layout(s,{[r.id]:relocated});
 assert.equal(R.shell(s,R.at(s,r.id)),0);
 reopened.worldTick=kept.shellAt+108;
 assert.equal(R.shell(reopened,kept),.5);
 reopened.worldTick=kept.shellAt+120;
 R.grow(reopened);
 assert.equal(kept.shellAt,undefined);
 assert.doesNotMatch(Cards.model(reopened,r.id).status,/날아갔어요/);
 F.valid(reopened);
});

test('mature reeds add a bird route while shallow dipping and tree perches remain available',()=>{
 const s=lakeshore();
 const initial=Bird.site(s,0),r=plant(s);
 assert.deepEqual(Bird.site(s,0),initial);
 r.age=3600;
 const route=Bird.site(s,0);
 assert.ok(R.mature(s).some(q=>F.World.waterDistance2(route,q)<.215**2));
 assert.ok(!F.World.inWater(s,route)&&F.World.inWater(s,route.bill));
 s.world.trees=[{id:'willow-1',x:1.43,y:.67}];
 assert.equal(Bird.site(s,0).branch?.tree.id,'willow-1');
 assert.equal(Bird.site(s,1).branch?.tree.id,'willow-1');
});
