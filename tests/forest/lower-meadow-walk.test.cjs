const {test}=require('node:test');
const a=require('node:assert/strict');
const F=require('../../app/src/main/assets/web/engine');
const A=require('../../app/src/main/assets/web/admin');
const {World:W,Space}=F;
const stone={x:1.58,y:2.44};

function summerMorning(withBridge=true,withLower=true){
 const s=F.create(0,25);
 s.started=true;
 s.environment.tutorialDone=true;
 s.recruitment.nextAttempt=1e9;
 s.sunlight.balance=500;
 for(const id of W.ADMIN_AREAS){
  if(withLower||id!=='lower')A.run(F,s,'area',id,true);
 }
 if(withBridge)F.placeStreamCrossing(s,stone);
 A.run(F,s,'season',1);
 A.run(F,s,'time','morning');
 A.run(F,s,'weather','sun');
 return s;
}

test('moving, mirroring and storing the meadow ruin update the doorway and keep an old save playable',()=>{
 let s=summerMorning(),ruin=W.meadowRuin(s);
 a.equal(s.world.meadowRuin,undefined);
 a.equal(ruin,W.MEADOW_RUIN);
 a.ok(Space.obstacles(s).some(o=>o.id===W.WIND_MEADOW.walls[0].id));
 const moved={x:2.30,y:4.25,flip:true},balance=s.sunlight.balance;
 a.throws(()=>F.moveMeadowRuin(s,{x:1.58,y:2.44}),/바람 들판 안쪽/);
 const preview=F.previewMeadowRuin(s,moved);
 a.equal(W.meadowRuin(s),ruin);
 F.moveMeadowRuin(s,moved);
 a.equal(s.sunlight.balance,balance);
 a.deepEqual(W.strollGoal(s,{windMeadow:2}),preview);
 a.ok(W.meadowRuinWalls(preview)[0].x>moved.x,'the long left wall mirrored to the right of the opening');
 a.equal(Space.walkable(s,W.WIND_MEADOW.walls[0]),true);
 a.equal(Space.walkable(s,W.meadowRuinWalls(preview)[0]),false);
 a.equal(Space.walkable(s,moved),true);
 a.ok(Space.route(s,W.WIND_MEADOW.approach,moved));
 let reached=false;
 for(let i=0;i<360&&!reached;i++){
  const p=s.individuals[0],before=p.stroll?.windMeadow;
  F.step(s);
  if(before===2&&p.stroll?.windMeadow===3)reached=Space.distance(p,moved)<.001;
 }
 a.ok(reached,'the ordinary meadow walk visits the relocated doorway');

 const beforeStorage=s.sunlight.balance;
 F.storeMeadowRuin(s);
 a.equal(W.meadowRuin(s),null);
 a.equal(W.strollGoal(s,{windMeadow:4}),W.WIND_MEADOW.approach);
 a.equal(Space.walkable(s,W.meadowRuinWalls(preview)[0]),true);
 s=F.migrate(JSON.parse(JSON.stringify(s)),0);
 a.equal(W.meadowRuinRecord(s).stored,true);
 A.run(F,s,'area','meadow',false);
 a.throws(()=>F.moveMeadowRuin(s,moved),/바람 들판을 먼저/);
 A.run(F,s,'area','meadow',true);
 a.equal(W.meadowRuin(s),null);
 F.moveMeadowRuin(s,W.meadowRuinRecord(s));
 a.deepEqual(W.meadowRuin(s),preview);
 a.equal(s.sunlight.balance,beforeStorage,'storing and restoring the ruin need no sunlight');
 F.valid(s);
});

test('zelkova planting follows the moved ruin while established trees keep their positions',()=>{
 let s=summerMorning();
 const tree=()=>F.Trees.nextId(s,'zelkova');
 const transition={x:1.25,y:3.14},oldBack={x:1.84,y:4.03},newBack={x:2.47,y:4.04};
 a.throws(()=>F.validateLayout(s,{[tree()]:newBack}),/고성 잔해 뒤편/);
 a.throws(()=>F.validateLayout(s,{[F.Trees.nextId(s,'cherry')]:oldBack}),/숲 가장자리/);
 F.layout(s,{[tree()]:transition},{purchase:true});
 const originalTree=tree();
 F.layout(s,{[originalTree]:oldBack},{purchase:true});
 a.throws(()=>F.moveMeadowRuin(s,oldBack),/나무 줄기/);
 F.moveMeadowRuin(s,{x:2.34,y:4.22});
 a.ok(W.meadowTreeSite(s,F.Trees.candidates(s,'zelkova',newBack)[0]));
 F.layout(s,{[tree()]:newBack},{purchase:true});
 a.throws(()=>F.layout(s,{[originalTree]:{x:1.91,y:3.97}}),/고성 잔해 뒤편/);
 F.storeMeadowRuin(s);
 A.run(F,s,'southScrollPreview',false);
 a.equal(W.areaOpen(s,'meadow'),false);
 F.valid(s);
 A.run(F,s,'southScrollPreview',true);
 F.validateLayout(s,{});
 s=F.migrate(JSON.parse(JSON.stringify(s)),0);
 a.ok(F.Trees.active(s).some(t=>t.id===originalTree&&Space.distance(t,oldBack)===0));
 a.ok(F.Trees.active(s).some(t=>Space.distance(t,newBack)===0));
 a.throws(()=>F.validateLayout(s,{[tree()]:{x:2.27,y:4.01}}),/고성 잔해 뒤편/);
 F.storeObject(s,originalTree);
 a.throws(()=>F.unstoreObject(s,originalTree,oldBack),/고성 잔해 뒤편/);
 F.unstoreObject(s,originalTree,{x:1.92,y:3.19});
 F.valid(s);
});

test('a starter handles its ordinary needs, explores below the meadow on foot and walks back through the arch',()=>{
 const s=summerMorning(),p=s.individuals[0],start=s.worldTick;
 const {approach,arch,rest,lower,northBank}=W.WIND_MEADOW;
 a.deepEqual({x:p.x,y:p.y,B:p.B},{x:.47,y:.38,B:30});
 const visits=new Map();
 const stepDirections=new Set();
 let drank=false,pendingSave,lowerSave;
 for(let i=0;i<435&&!visits.has(5);i++){
  const before=p.stroll?.windMeadow,point={x:p.x,y:p.y};
  F.step(s);
  const now=p.stroll?.windMeadow;
  if(p.objectTask?.reason==='water')drank=true;
  if(now||before)a.ok(Space.distance(p,point)<.10,'the friend walks between consecutive ticks');
  if(now&&p.y!==point.y&&W.inStream(s,p)&&W.streamStep(s,p)){
   a.ok(Space.distance(p,stone)<.20);
   stepDirections.add(p.y>point.y?'south':'north');
  }
  if(before&&now!==before)visits.set(before,{x:p.x,y:p.y});
  if(now===1&&!pendingSave){
   a.ok(drank&&p.B>30,'ordinary drinking was chosen before the outing');
   a.equal(p.stroll.belowMeadow,true);
   pendingSave=F.clone(s);
  }
  if(now===6&&p.stroll.arrivedAt!=null&&!lowerSave){
   a.ok(s.worldTick-start<350);
   a.equal(W.inside(s,p,W.accessTravel(s)),true);
   a.equal(W.inside(s,p,W.accessWalk(s)),false);
   F.valid(s);
   lowerSave=F.migrate(JSON.parse(JSON.stringify(s)),0);
   a.deepEqual(lowerSave.individuals[0].stroll,p.stroll);
   a.deepEqual({x:lowerSave.individuals[0].x,y:lowerSave.individuals[0].y},lower);
  }
 }
 a.deepEqual([...visits.keys()],[1,2,3,6,7,4,5]);
 for(const [stage,point] of [[1,approach],[2,arch],[3,rest],[6,lower],[7,rest],[4,arch],[5,northBank]])
  a.ok(Space.distance(visits.get(stage),point)<.001);
 a.deepEqual([...stepDirections],['south','north']);
 a.ok(p.windMeadowAfter>s.worldTick+200);
 F.valid(s);

 A.run(F,pendingSave,'area','lower',false);
 const pending=pendingSave.individuals[0];
 a.equal(pending.stroll.windMeadow,1);
 a.equal(pending.stroll.belowMeadow,undefined);
 F.valid(F.migrate(JSON.parse(JSON.stringify(pendingSave)),0));

 const thirsty=F.clone(lowerSave);
 A.run(F,thirsty,'stats','all','thirsty');
 F.step(thirsty);
 a.equal(thirsty.individuals[0].stroll?.windMeadow,undefined);
 a.ok(thirsty.individuals[0].objectTask?.reason==='water'||thirsty.individuals[0].stroll?.lake==='drink');
 F.valid(thirsty);

 A.run(F,lowerSave,'area','lower',false);
 const returned=lowerSave.individuals[0];
 a.equal(returned.stroll,undefined);
 a.ok(Space.walkable(lowerSave,returned,returned.id));
 a.equal(W.areaOpen(lowerSave,'meadow'),true);
 a.equal(Space.walkable(lowerSave,lower),false);
 F.valid(F.migrate(JSON.parse(JSON.stringify(lowerSave)),0));
 A.run(F,lowerSave,'area','lower',true);
 a.equal(Space.walkable(lowerSave,lower),true);
 a.ok(Space.route(lowerSave,lower,northBank,returned.id));
 F.valid(lowerSave);
});

test('opening the meadow and its lower ground does not send a friend through a creek without a bridge',()=>{
 const s=summerMorning(false),p=s.individuals[0];
 a.equal(Space.route(s,p,W.WIND_MEADOW.approach,p.id),null);
 for(let i=0;i<350;i++){
  F.step(s);
  a.equal(p.stroll?.windMeadow,undefined);
  a.ok(p.y<W.WIND_MEADOW.bank.y);
 }
 F.valid(s);
});

test('carrying a friend uses the open meadow and preserves limits at the creek and locked lower ground',()=>{
 const s=summerMorning(true,false),p=s.individuals[0];
 const meadow={x:1.58,y:3.80},next={x:1.75,y:3.92};
 const drop=F.carryPlacement(s,p.id,meadow);
 a.deepEqual(drop,{...meadow,ok:true,corrected:false});
 F.relocate(s,p.id,drop);
 a.equal(p.y,meadow.y);
 a.equal(F.carryPlacement(s,p.id,W.WIND_MEADOW.lower).ok,false);
 s.world.streamWater={rise:.9,closed:true};
 const local=F.carryPlacement(s,p.id,next);
 a.deepEqual(local,{...next,ok:true,corrected:false});
 F.relocate(s,p.id,local);
 a.equal(p.y,next.y);
 F.valid(F.migrate(s,0));

 const isolated=summerMorning(false,false);
 a.equal(F.carryPlacement(isolated,isolated.individuals[0].id,meadow).ok,false);
});

test('the first lower-area unlock refreshes routes cached against the old walking bounds',()=>{
 const s=summerMorning(true,false),p=s.individuals[0],{rest,lower}=W.WIND_MEADOW;
 a.equal(s.world.adminClosedAreas,undefined);
 a.equal(Space.route(s,rest,lower,p.id),null);
 A.run(F,s,'area','lower',true);
 a.equal(s.world.adminClosedAreas,undefined);
 a.ok(Space.route(s,rest,lower,p.id));
});
