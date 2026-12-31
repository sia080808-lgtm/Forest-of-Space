const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {loadImage}=require('@napi-rs/canvas');
const F=require('../../app/src/main/assets/web/engine.js');
const Admin=require('../../app/src/main/assets/web/admin.js');
const {BambooDecor:D,World:W,Environment:E,Space}=F;

function meadow(){
 const s=F.create(0,25);
 for(const id of W.ADMIN_AREAS.slice(0,-1))Admin.run(F,s,'area',id,true);
 s.started=true;s.environment.tutorialDone=true;s.sunlight.balance=200;
 return s;
}
const fixture=(id,x=1.27,y=3.73,turn=0)=>({id,x,y,turn,flip:false});
const control=(s,p)=>F.transaction(s,q=>F.layout(q,{[p.id]:p},{purchase:true}),()=>true);

function extension(s,points,type,edge=1){
 const end=D.shape(points.at(-1)).ports[edge],target={x:end.x+end.dx,y:end.y+end.dy};
 const id=D.nextId(s,type,new Set(points.map(p=>p.id)));
 const result=D.extensions(id,end,target).find(({p})=>{
  try{F.planModulePlacement(s,[...points,p]);return true;}catch{return false;}
 });
 assert.ok(result,`${type} connects`);
 return result;
}

function archWalkFixture(){
 const original=meadow(),arch=W.meadowRuin(original);
 const across=fixture(D.GRAVEL+'-1',arch.x,arch.y,2),[north,south]=D.shape(across).ports;
 const bend=D.extensions(D.GRAVEL+'-bend-1',north,{x:north.x-.20,y:north.y-.16})
  .find(q=>q.end.x<north.x-.06);
 assert.ok(bend);
 const far=fixture(D.GRAVEL+'-2',south.x,south.y+.185/1.6,2);
 let s=F.transaction(original,q=>F.placeModules(q,[across,bend.p,far]),()=>true);
 const bench=D.STONE_BENCH+'-1',out=D.shape(far).ports[1];
 s=control(s,{id:bench,x:out.x+.153,y:out.y-.044,flip:true});
 s.worldTick=270;s.environment.climate='C02';s.recruitment.nextAttempt=1e9;
 Object.assign(s.weather,{kind:'sun',wind:10,remaining:240,intensity:0,transition:0});
 Object.assign(s.individuals[0],{x:bend.end.x-.026,y:bend.end.y-.026,action:'wander',target:null,
  B:49,nutrition:78,energy:93,mood:75,windMeadowAfter:1,areaWalkAfter:1e6,nextObjectChoice:0});
 return {s,bench,arch,bend,across};
}

test('opening the meadow stores one starter path, and its first arch placement is free and durable',()=>{
 let s=F.create(0,25);
 s.worldTick=2*E.SEASON_LEN+150;
 s.started=true;s.environment.tutorialDone=true;s.sunlight.balance=600;
 for(const region of ['lakeshore','south','creek'])F.unlockArea(s,region);
 s.world.creekActivityDays=[2,4];s.world.meadowRevisitDay=5;
 const cost=F.regionUnlock(s,'meadow').price,initial=s.sunlight.balance;
 assert.throws(()=>F.transaction(s,draft=>F.unlockArea(draft,'meadow'),()=>false),/저장하지 못했어요/);
 assert.equal(D.meadowStarter(s),undefined);
 s=F.transaction(s,draft=>F.unlockArea(draft,'meadow'),()=>true);
 const starter=D.meadowStarter(s);
 assert.ok(starter?.stored);
 assert.equal(s.sunlight.balance,initial-cost);
 assert.equal(F.unlockArea(s,'meadow'),false);
 const arch=W.meadowRuin(s);
 s=F.migrate(s);
 assert.deepEqual(D.meadowStarter(s),starter);
 const point=F.restoreSpot(s,starter.id);
 assert.deepEqual(point,{x:arch.x,y:arch.y+.22,turn:2});
 s=F.transaction(s,draft=>F.unstoreObject(draft,starter.id,point),()=>true);
 assert.equal(s.sunlight.balance,initial-cost);
 assert.ok(!D.meadowStarter(s));
 assert.equal(s.world.meadowDecor.firstTrail.done,true);
 assert.ok(s.events.some(e=>e.type==='trail'&&e.text.includes('첫 오솔길')));
 F.storeObject(s,starter.id);
 s=F.migrate(s);
 assert.ok(!D.meadowStarter(s));
 assert.equal(D.records(s,'meadow').filter(p=>D.typeOf(p.id)===D.GRAVEL).length,1);
});

test('an existing meadow without a path receives a starter while an existing laid path keeps its identity',()=>{
 const empty=meadow(),upgraded=F.migrate(empty);
 assert.ok(D.meadowStarter(upgraded)?.stored);
 assert.deepEqual(D.records(F.migrate(upgraded),'meadow'),D.records(upgraded,'meadow'));
 const path=fixture(D.GRAVEL+'-1'),built=control(empty,path);
 const loaded=F.migrate(built);
 assert.ok(!D.meadowStarter(loaded));
 assert.deepEqual(D.records(loaded,'meadow'),[path]);
});

test('a local stroll follows the placed bend through the arch and can sit on its stone bench after reloading',()=>{
 const {s,bench,arch,bend}=archWalkFixture(),pet=s.individuals[0];
 F.Objects.choose(s,pet,()=>.30);
 assert.ok(pet.stroll.archWalk.rest);
 const route=pet.stroll.archWalk.via;
 assert.ok(route.some(q=>Space.distance(q,D.shape(bend.p).at(.5))<.002));
 assert.ok(route.some(q=>Space.distance(q,arch)<.002));
 const restored=F.migrate(s),p=restored.individuals[0];
 assert.deepEqual(p.stroll.archWalk.via,route);
 let crossed=false,rested=false;
 for(let i=0;i<65;i++){
  F.step(restored);
  crossed||=p.motion.path?.some(q=>Space.distance(q,arch)<.002)??false;
  if(p.stroll?.decorSeat!==bench||p.motion.kind!=='rest')continue;
  const seat=D.meadowSeats(restored).find(q=>q.id===bench);
  assert.ok(crossed);
  assert.ok(Space.distance(p,seat)<.002);
  assert.equal(p.stroll.linger,10);
  assert.equal(F.Objects.strollPose(restored,p).pose,'sit');
  rested=true;
  break;
 }
 assert.ok(rested);
 const finished=F.migrate(F.clone(restored)),walker=finished.individuals[0],seatY=walker.y;
 const standAt=walker.stroll.arrivedAt+walker.stroll.linger;
 while(finished.worldTick<standAt)F.step(finished);
 assert.equal(walker.stroll?.decorSeat,undefined);
 assert.ok(walker.motion.decorStepOff>0&&walker.y>seatY+.030);
 p.B=12;p.nextObjectChoice=0;
 F.Objects.choose(restored,p,()=>.30);
 assert.equal(p.stroll?.decorSeat,undefined);
 assert.ok(F.valid(restored));
});

test('an edited arch stroll drops its old route, and a stored arch is never used for a new one',()=>{
 const {s,across}=archWalkFixture(),pet=s.individuals[0];
 F.Objects.choose(s,pet,()=>.30);
 assert.ok(pet.stroll.archWalk);
 F.storeObject(s,across.id);
 assert.equal(F.Objects.stroll(s,pet),null);
 assert.equal(pet.stroll,undefined);
 F.storeMeadowRuin(s);
 pet.nextObjectChoice=0;delete pet.meadowArchAfter;
 F.Objects.choose(s,pet,()=>.30);
 assert.equal(pet.stroll?.archWalk,undefined);
 assert.ok(F.valid(s));
});

test('meadow unlock offers 17 of 20 transparent decorations and candidate positions stay in their selling region',async()=>{
 const s=meadow(),catalog=Object.values(D.meadowCatalog);
 assert.equal(catalog.length,20);
 assert.equal(catalog.filter(d=>!D.locked(s,d.type)).length,17);
 assert.equal(catalog.filter(d=>!D.locked(F.create(0,44),d.type)).length,0);
 const atlases=new Map();
 for(const d of catalog){
  if(!atlases.has(d.art))atlases.set(d.art,await loadImage(fs.readFileSync('app/src/main/assets/web/'+d.art)));
  const art=atlases.get(d.art),[x,y,w,h]=d.frame;
  assert.ok(x>=0&&y>=0&&x+w<=art.width&&y+h<=art.height);
  if(d.goal)continue;
  const id=D.nextId(s,d.type),q=D.candidates(s,{x:1.3,y:-.85},id)[0];
  assert.equal(W.regionAt(s,q),'meadow');
  assert.throws(()=>F.validateLayout(s,{[id]:{x:.5,y:.5}}),/바람들판/);
  const placed=control(s,{id,...q});
  assert.equal(D.records(placed,'meadow')[0].id,id);
  assert.equal(D.records(placed,'lower').length,0);
 }
});

test('gravel bends and caps snap, spend once and survive storage without blocking the path',()=>{
 const s=meadow(),root=fixture(D.GRAVEL+'-1',1.27,3.73);
 const bend=extension(s,[root],D.GRAVEL+'-bend');
 const cap=extension(s,[root,bend.p],D.GRAVEL+'-end',bend.end===null?0:D.shape(bend.p).ports.findIndex(p=>D.distance(p,bend.end)<1e-8));
 assert.equal(cap.end,null);
 const points=[root,bend.p,cap.p],cost=F.planModulePlacement(s,points).cost,before=JSON.stringify(s);
 assert.throws(()=>F.transaction(s,q=>F.placeModules(q,points),()=>false),/저장/);
 assert.equal(JSON.stringify(s),before);
 let writes=0;
 let next=F.transaction(s,q=>F.placeModules(q,points),()=>{writes++;return true;});
 assert.equal(writes,1);
 assert.equal(F.Sunlight.balance(next),F.Sunlight.balance(s)-cost);
 assert.deepEqual(D.records(F.migrate(next),'meadow'),points);
 assert.equal(Space.walkable(next,root),Space.walkable(s,root));
 F.storeObject(next,bend.p.id);
 assert.equal(F.planModulePlacement(next,[bend.p]).cost,0);
 next=F.transaction(next,q=>F.placeModules(q,[bend.p]),()=>true);
 assert.equal(F.Sunlight.balance(next),F.Sunlight.balance(s)-cost);
 assert.deepEqual(D.records(F.migrate(next),'meadow'),points);
});

test('a connected stone gate has a real passage for large friends and nearby walls block movement',()=>{
 const s=meadow(),wall=fixture(D.WALL+'-1',.81,3.72),opening=extension(s,[wall],D.WALL+'-gap');
 const next=F.transaction(s,q=>F.placeModules(q,[wall,opening.p]),()=>true),shape=D.shape(opening.p);
 const center=shape.at(.5),edge=shape.at(.18),a=shape.ports[0],b=shape.ports[1];
 const angle=Math.atan2((b.y-a.y)*1.6,b.x-a.x),nx=-Math.sin(angle)*.13,ny=Math.cos(angle)*.13/1.6;
 const p=next.individuals[0];p.species='superbum';
 assert.equal(Space.segment(next,{x:center.x+nx,y:center.y+ny},{x:center.x-nx,y:center.y-ny},p.id),true);
 assert.equal(Space.walkable(next,edge,p.id),false);
 assert.equal(Space.walkable(next,wall,p.id),false);
 assert.ok(D.meadowWindCover({...next,weather:{...next.weather,wind_dir:Math.PI/2}},{x:wall.x,y:wall.y+.06})>.1);
});

test('meadow rewards need a live regional observation, are granted once and have three separate conditions',()=>{
 const s=meadow(),point={x:1.27,y:3.73},p=s.individuals[0];
 Admin.run(F,s,'time','night');
 Object.assign(s.weather,{kind:'sun',wind:65,transition:0});
 const observe=(at,shown)=>D.observe(s,at,shown,E,F.BambooLife,F.event);
 observe({x:1.52,y:2.2},()=>true);
 assert.equal(D.records(s,'meadow').length,0);
 observe(point,()=>true);
 assert.ok(D.unlocked(s,D.FLAG));assert.equal(D.unlocked(s,D.LANTERN),false);
 s.weather.wind=3;
 observe(point,()=>true);assert.ok(D.unlocked(s,D.LANTERN));
 Object.assign(p,point,{motion:{tick:s.worldTick,kind:'rest'}});
 observe(point,()=>false);assert.equal(D.unlocked(s,D.SUN_ROCK),false);
 observe(point,()=>true);assert.ok(D.unlocked(s,D.SUN_ROCK));
 for(let i=0;i<5;i++)observe(point,()=>true);
 assert.equal(D.records(s,'meadow').length,3);
 assert.ok(D.records(s,'meadow').every(item=>item.stored));
 assert.equal(s.events.filter(e=>e.type==='meadow-decor-reward').length,3);
 assert.equal(D.records(F.migrate(s),'meadow').filter(item=>D.spec(item.id).goal).length,3);
});

test('a nearby thatched shelter is chosen and grants cover and recovery only at an occupied seat',()=>{
 const original=meadow(),id=D.ROOF+'-1',point={x:1.27,y:3.73};
 const s=control(original,{id,...point}),p=s.individuals[0];
 Admin.run(F,s,'time','noon');Admin.run(F,s,'weather','sun');
 Object.assign(s.weather,{kind:'sun',wind:68,wind_dir:0,transition:0});
 Object.assign(p,{x:point.x-.35,y:point.y+.14,energy:43,nutrition:70,B:60,nextObjectChoice:0});
 assert.ok(F.Weather.rainCover(s,p)<.86);
 F.Objects.choose(s,p,()=>.5);
 assert.equal(p.stroll?.decorSeat,id);
 const seat=D.meadowSeats(s).find(q=>q.id===id&&q.slot===p.stroll.decorSlot);
 Object.assign(p,{x:seat.x,y:seat.y});p.stroll.arrivedAt=s.worldTick;
 const energy=p.energy;
 assert.equal(F.Objects.stroll(s,p).kind,'rest');
 assert.ok(p.energy>energy);
 assert.ok(F.Weather.rainCover(s,p)>=.86);
 assert.ok(F.Weather.wind(s,p)<F.Weather.outdoorWind(s,p)*.42);
 Object.assign(p,{B:58,nutrition:55});
 const beforeTick=p.energy;F.step(s);
 assert.equal(p.motion.kind,'rest');assert.ok(p.energy>beforeTick);
 F.storeObject(s,id);
 assert.equal(F.Objects.stroll(s,p),null);
 assert.ok(F.Weather.rainCover(s,p)<.86);
});

test('the painted dirt and gravel joins keep a continuous tread and softly round free ends',()=>{
 const {createCanvas}=require('@napi-rs/canvas'),vm=require('node:vm');
 const code=fs.readFileSync(require.resolve('../../app/src/main/assets/web/scene.js'),'utf8');
 const Scene=vm.runInNewContext(code+'\nForestScene',{Forest:F,ForestEffects:{canvas:createCanvas}});
 const w=360,h=576,canvas=createCanvas(w,h),ctx=canvas.getContext('2d');
 const scene=Object.create(Scene.prototype);
 const alpha=(x,y)=>ctx.getImageData(Math.round(x*w),Math.round(y*h),1,1).data[3];
 for(const [region,type] of [['meadow',D.GRAVEL],['lower',D.ROAD]]){
  ctx.clearRect(0,0,w,h);
  const first=D.shape(fixture(type+'-1',.50,.50)),second=D.shape(fixture(type+'-2',.87,.50));
  scene.drawGroundPaths(ctx,w,h,region,[{line:first,taper:false},{line:second,taper:false}]);
  const middle=alpha(.53,.50),boundary=alpha(.685,.50);
  assert.ok(middle>(region==='meadow'?54:95),'the tread is visible at a distance');
  assert.ok(Math.abs(middle-boundary)<28,'the shared end has no double-dark line or white seam');
  assert.ok(alpha(.53,.537)<middle,'the verge fades to the paper');
  assert.ok(alpha(.302,.50)>0,'a free end feathers beyond the straight section');
  // 억새숲 마사토길은 예전 가운데 길만큼 넓어서(1.3.256) 모서리까지 옅은 물감이 닿는다.
  assert.ok(alpha(.302,.542)<=(region==='meadow'?middle*.5:24),'only the translucent edge reaches the corner');
 }
});

test('the dry-stone wall keeps visible volume through all eight turns with a clear gate opening',async()=>{
 const {createCanvas}=require('@napi-rs/canvas'),vm=require('node:vm');
 const code=fs.readFileSync(require.resolve('../../app/src/main/assets/web/scene.js'),'utf8');
 const surfaces=require('../../app/src/main/assets/web/surfaces.js');
 const Scene=vm.runInNewContext(code+'\nForestScene',{Forest:F,ForestSurfaces:surfaces});
 const canvas=createCanvas(360,576),ctx=canvas.getContext('2d'),scene=Object.create(Scene.prototype);
 const file='app/src/main/assets/web/assets/forest/regions/wind-meadow/decor/dry-stones.webp';
 scene.assets={meadowWallStones:await loadImage(fs.readFileSync(file))};
 function paint(p){
  ctx.clearRect(0,0,360,576);
  const layers=[];
  scene.queueMeadowWall(ctx,360,576,p,D.shape(p),layers,false);
  for(const q of layers.sort((a,b)=>a.at-b.at))q.paintMeadow();
 }
 const density=()=>{
  const data=ctx.getImageData(161,264,38,35).data;
  let solid=0;
  for(let i=3;i<data.length;i+=4)if(data[i]>137)solid++;
  return solid;
 };
 for(let turn=0;turn<8;turn++){
  paint(fixture(D.WALL+'-1',.5,.5,turn));
  assert.ok(density()>280,`wall volume at heading ${turn}`);
 }
 paint(fixture(D.WALL+'-gap-1',.5,.5));
 assert.equal(ctx.getImageData(180,280,1,1).data[3],0,'standing stone does not fill the center opening');
});

test('meadow gravel reaches the dry stepping-stone approach, including storage and reload',()=>{
 const s=meadow(),g=W.streamGeometry(s);
 const center=g.main.reduce((a,b)=>Math.abs(a.x-1.58)<Math.abs(b.x-1.58)?a:b);
 const tip={...fixture(D.GRAVEL+'-1',center.x,center.y+.21,6)};
 assert.ok(tip.y<W.MEADOW_BAND.y0);
 for(const y of [center.y,center.y-.22]){
  assert.throws(()=>F.planModulePlacement(s,[{...tip,y}]),/시냇물/);
 }
 assert.throws(()=>F.planModulePlacement(s,[{...tip,id:D.WALL+'-1'}]),/바람들판/);
 assert.ok(D.candidates(s,tip,tip.id).some(p=>D.distance(p,tip)<.001));
 F.placeModules(s,[tip]);
 const loaded=F.migrate(JSON.parse(JSON.stringify(s)),0);
 assert.ok(D.sites(loaded).some(p=>p.id===tip.id&&D.distance(p,tip)<.001));
 F.storeObject(loaded,tip.id);
 assert.equal(F.planModulePlacement(loaded,[tip]).cost,0);
 F.placeModules(loaded,[tip]);
 F.valid(loaded);
});

test('gravel parts wild and planted silvergrass during preview and placement without moving saved roots',()=>{
 const s=meadow(),path=fixture(D.GRAVEL+'-1',1.41,3.75,6);
 const style={width:1,height:1,opacity:1,heads:true,stage:3};
 const roots=[{x:path.x,y:path.y,width:.23,seed:24,style},
  {x:path.x,y:3.68,width:.31,seed:521,style,planted:true,id:'silvergrass-1'}];
 const before=JSON.stringify(roots),part=(state,preview)=>F.Silvergrass.partForTrail(state,roots,[],null,preview);
 const showing=part(s,{[path.id]:path});
 assert.equal(showing.length,2);
 const line=D.meadowTread([{line:D.shape(path)}])[0].points;
 for(const p of showing){
  assert.ok(p.verge);
  assert.ok(line.every(q=>D.distance(p,q)>q.radius*.6+p.width*.28));
 }
 F.placeModules(s,[path]);
 assert.deepEqual(part(s),showing);
 const saved=F.migrate(JSON.parse(JSON.stringify(s)),0);
 assert.deepEqual(part(saved),showing);
 assert.deepEqual(part(saved,{[path.id]:{...path,x:2.15}}),roots);
 F.storeObject(saved,path.id);
 assert.deepEqual(part(saved),roots);
 assert.equal(JSON.stringify(roots),before);
});

test('both thatch occupants settle on the painted plank, mirrored or not, without moving route endpoints',()=>{
 const Scene=require('node:vm').runInNewContext(fs.readFileSync(require.resolve('../../app/src/main/assets/web/scene.js'),'utf8')+'\nForestScene',{Forest:F});
 const id=D.ROOF+'-1';
 for(const flip of [false,true]){
  const house={id,x:1.27,y:3.73,flip},s=control(meadow(),house),sc=Object.create(Scene.prototype);
  const seats=D.meadowSeats(s).filter(p=>p.id===id),paint=[];
  assert.equal(seats.length,2);
  for(const q of seats){
   const p={id:'friend-'+q.slot,x:q.x,y:q.y,stroll:{...q,decorSeat:id,decorSlot:q.slot,arrivedAt:s.worldTick,layout:s.layoutRevision}};
   const old=JSON.stringify(p);
   let prev=sc.thatchSeat(s,p,p,0);
   assert.equal(prev.feet.y,q.y);
   for(let i=1;i<=20;i++){
    const next=sc.thatchSeat(s,p,p,i/20);
    assert.ok(D.distance(next.feet,prev.feet)<.012);
    prev=next;
   }
   const target=prev.feet,fx=242+(flip?-1:1)*(target.x-house.x)*484/.46,fy=311*.93+(target.y-house.y)*1.6*484/.46;
   assert.ok(fx>154&&fx<285&&fy>208&&fy<236);
   assert.ok(Math.abs(fx-321)>45);
   assert.ok(prev.depth>house.y-.027&&prev.depth<house.y-.012);
   assert.equal(JSON.stringify(p),old);paint.push(target);
   s.settings.reducedMotion=true;
   assert.equal(sc.thatchSeat(s,p,p,0).sit,1);
   delete p.stroll;assert.equal(sc.thatchSeat(s,p,p,.4),undefined);
   s.settings.reducedMotion=false;
  }
  assert.ok(paint[1].x-paint[0].x>.08);
 }
});

test('both thatch seats block 90% wind or 100% behind a solid wall, with unchanged rain cover',()=>{
 const id=D.ROOF+'-1',s=control(meadow(),{id,x:1.27,y:3.69,flip:false});
 const cards=require('../../app/src/main/assets/web/object-cards');
 Object.assign(s.weather,{wind:68,wind_dir:0,transition:0});
 const check=cover=>{
  const seats=D.meadowSeats(s).filter(q=>q.id===id);
  assert.equal(seats.length,2);
  for(const q of seats){
   const p={...s.individuals[0],x:q.x,y:q.y,stroll:{decorSeat:id,decorSlot:q.slot,layout:s.layoutRevision,arrivedAt:0}};
   assert.equal(F.Weather.rainCover(s,p),.86);
   assert.ok(Math.abs(F.Weather.wind(s,p)/F.Weather.outdoorWind(s,p)-(1-cover))<1e-8);
  }
  assert.equal(cards.model(s,id).metrics.find(m=>m.id==='wind').value,cover*100+'%');
  assert.equal(F.Synergy.list(s).some(r=>r.id===id&&r.kind==='wind-lee'),cover===1);
 };
 check(.9);
 const wall=fixture(D.WALL+'-1',.96,3.668,2);
 F.placeModules(s,[wall]);check(1);
 s.weather.wind_dir=Math.PI;check(.9);
 s.weather.wind_dir=0;F.storeObject(s,wall.id);check(.9);
 F.placeModules(s,[{...wall,id:D.WALL+'-gap-1'}]);check(.9);
});

test('changing a wall shape keeps its pose and charges only a positive difference, with atomic rejection',()=>{
 const s=meadow(),p=fixture(D.WALL+'-1',.81,3.72);
 F.placeModules(s,[p]);
 const balance=s.sunlight.balance;
 const snapshot=F.clone(s);
 assert.throws(()=>F.reshapeModule(s,p.id,D.GRAVEL));
 assert.deepEqual(s,snapshot);
 s.sunlight.balance=0;
 assert.throws(()=>F.reshapeModule(s,p.id,D.WALL+'-gap'));
 assert.deepEqual(s,{...snapshot,sunlight:{...snapshot.sunlight,balance:0}});
 s.sunlight.balance=balance;
 const id=F.reshapeModule(s,p.id,D.WALL+'-gap');
 assert.equal(s.sunlight.balance,balance-2);
 assert.deepEqual(D.records(s).find(q=>q.id===id),{...p,id});
 assert.ok(!D.records(s).some(q=>q.id===p.id));
 F.reshapeModule(s,id,D.WALL);
 assert.equal(s.sunlight.balance,balance-2);
 assert.ok(D.records(F.migrate(s)).some(q=>q.id===p.id));
});

test('a reshaped first trail stays completed after reload without another free module',()=>{
 const s=meadow();
 D.grantMeadowStarter(s,()=>{});
 const first=D.meadowStarter(s);
 F.unstoreObject(s,first.id,fixture(first.id));
 const next=F.reshapeModule(s,first.id,D.GRAVEL+'-bend');
 const saved=F.migrate(s);
 assert.deepEqual(saved.world.meadowDecor.firstTrail,{id:next,done:true});
 assert.equal(D.records(saved).filter(p=>D.family(p.id)==='gravel').length,1);
});
