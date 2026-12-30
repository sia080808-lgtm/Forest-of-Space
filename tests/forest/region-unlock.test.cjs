'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const F=require('../../app/src/main/assets/web/engine');
const Creek=require('../../app/src/main/assets/web/creek-neighbors');
const Admin=require('../../app/src/main/assets/web/admin');
const W=F.World,E=F.Environment;
const buy=(s,id,save=()=>true)=>F.transaction(s,next=>F.unlockArea(next,id),save);

function garden(){
 const s=F.firstGarden(0,{starterVisit:true});
 s.started=true;s.environment.tutorialDone=true;s.recruitment.nextAttempt=1e9;
 s.worldTick=2*E.SEASON_LEN+150;
 Object.assign(s.weather,{kind:'sun',wind:8,remaining:240,intensity:0,transition:0});
 return s;
}

function visitMossLog(s){
 const [site]=Creek.sites(s),[p]=s.individuals;
 Object.assign(p,{x:site.x-.05,y:site.y,action:'wander',B:55,nutrition:65,energy:58,
  mood:58,moodSync:58,nextObjectChoice:1e9,stroll:null});
 delete p.creekRest;
 F.step(s);
 assert.equal(p.motion.creekLog,true);
}

test('region purchases gate each new area and charge exactly once through save transactions',()=>{
 let s=garden();
 s.sunlight.balance=39;
 assert.throws(()=>buy(s,'lakeshore'),/1 더 필요/);
 assert.throws(()=>buy(s,'south'),/앞쪽/);
 assert.equal(s.sunlight.balance,39);
 assert.equal(W.lakeOpen(s),false);
 s.sunlight.balance=560;
 assert.throws(()=>buy(s,'lakeshore',()=>false),/저장하지 못했어요/);
 assert.equal(s.sunlight.balance,560);
 assert.equal(W.lakeOpen(s),false);
 for(const [id,left] of [['lakeshore',520],['south',450],['creek',350]]){
  s=buy(s,id);
  assert.ok(W.areaOpen(s,id));
  assert.equal(W.viewBounds(s).y0,W.REGIONS.forest.y0,id);
  assert.equal(s.sunlight.balance,left);
  s=buy(s,id);
  assert.equal(s.sunlight.balance,left);
 }
 assert.equal(W.areaOpen(s,'north'),false);
 assert.equal(W.areaOpen(s,'meadow'),false);
 assert.throws(()=>buy(s,'meadow'),/0\/2일/);

 const [lead]=s.individuals,site=Creek.sites(s)[0];
 Object.assign(lead,{x:site.x-.05,y:site.y});
 F.step(s,{held:lead.id});
 assert.equal(s.world.creekActivityDays,undefined,'being carried to the creek is not an activity');
 visitMossLog(s);
 assert.deepEqual(s.world.creekActivityDays,[6]);
 F.advance(s,3);
 assert.deepEqual(s.world.creekActivityDays,[6]);
 s=F.migrate(F.clone(s));
 s.worldTick+=2*E.DAY_SECONDS;
 visitMossLog(s);
 assert.deepEqual(s.world.creekActivityDays,[6,8]);
 assert.throws(()=>buy(s,'meadow'),/다른 날/);
 assert.equal(F.revisitMeadowTrail(s),false);
 s.worldTick+=E.DAY_SECONDS;
 assert.throws(()=>buy(s,'meadow'),/단서를 확인/,'a new day alone does not count as a return');
 assert.equal(F.revisitMeadowTrail(s),true);
 s=F.migrate(F.clone(s));
 assert.equal(s.world.meadowRevisitDay,9);
 assert.ok(F.regionUnlock(s,'meadow').ready);
 const short=F.clone(s);
 short.sunlight.balance=149;
 assert.throws(()=>buy(short,'meadow'),/1 더 필요/);
 assert.equal(W.southScrollOpen(short),false);
 assert.equal(W.streamCrossings(short).length,0);
 s=buy(s,'meadow');
 assert.equal(s.sunlight.balance,200);
 assert.equal(W.streamCrossings(s).length,1,'one crossing is included in the meadow opening');
 assert.equal(W.viewBounds(s).y0,W.REGIONS.forest.y0);
 assert.ok(F.Space.route(s,W.WIND_MEADOW.northBank,W.WIND_MEADOW.approach,s.individuals[0].id));
 assert.ok(F.discoverBambooTrail(s));
 s=buy(s,'lower');
 assert.equal(s.sunlight.balance,0);
 assert.ok(W.areaOpen(s,'lower'));
 assert.ok(W.areaOpen(s,'north'));
 assert.equal(W.viewBounds(s).y0,W.BAMBOO_BAND.y0);
 assert.equal(F.nextRegionUnlock(s),null);
 F.valid(s);
});

test('an older opened or administratively hidden region retains ownership and sunlight',()=>{
 const old=garden();
 old.sunlight.balance=17;
 for(const id of W.ADMIN_AREAS)Admin.run(F,old,'area',id,true);
 Admin.run(F,old,'area','meadow',false);
 const s=F.migrate(F.clone(old));
 assert.equal(W.areaOpen(s,'meadow'),false);
 assert.equal(W.areaOpen(W.withOwnedAreas(s),'lower'),true);
 for(const id of W.ADMIN_AREAS){
  assert.equal(F.regionUnlock(s,id).owned,true);
  assert.equal(F.unlockArea(s,id),false);
 }
 assert.equal(s.sunlight.balance,17);
 assert.equal(s.world.creekActivityDays,undefined);
 Admin.run(F,s,'area','meadow',true);
 assert.ok(W.areaOpen(s,'lower'));
 F.valid(s);
});

// 1.3.233 (사용자: "처음부터 시작하자마자 위쪽 대숲 열기 뭐 이런 버튼이 있단 말이야"): 대숲은 바람들판 다음, 맨 끝이다.
test('the bamboo trail is not offered before the meadow; a trail found earlier still opens for 200 sunlight',()=>{
 let s=garden();
 s.sunlight.balance=200;
 assert.equal(F.regionUnlock(s,'lower').available,false);
 assert.equal(F.discoverBambooTrail(s),false);
 assert.equal(s.world.bambooTrailFound,undefined);
 assert.throws(()=>buy(s,'lower'));
 assert.notEqual(F.nextRegionUnlock(s)?.id,'lower');
 s.world.bambooTrailFound=true;   // 전에 샛길을 찾아 둔 숲
 assert.equal(F.regionUnlock(s,'lower').available,true);
 s=F.migrate(F.clone(s));
 assert.equal(F.regionUnlock(s,'lower').ready,true);
 s=buy(s,'lower');
 assert.equal(s.sunlight.balance,0);
 assert.deepEqual(s.world.regions,['forest']);
 const p=s.individuals[0];
 assert.equal(W.regionAt(s,W.BAMBOO_ENTRY),'lower');
 assert.equal(F.Space.walkable(s,{x:2.9,y:.2}),false);
 const corner={x:3.05,y:-.4};
 for(const stop of [W.BAMBOO_ENTRY,F.BambooGrove.REST,corner]){
  assert.ok(F.Space.route(s,p,stop,p.id));
  assert.ok(F.Space.route(s,stop,p,p.id));
 }
 F.valid(F.migrate(F.clone(s)));
});

test('opening the bamboo approach allows both trees along the trail before southern discoveries',()=>{
 let s=garden();
 s.sunlight.balance=240;
 const T=F.Trees,y=W.bambooPathY(.59),center=W.bambooConnectorX(y);
 const trees={'zelkova-1':{x:center-.42,y},'cherry-1':{x:center+.42,y}};
 s.world.bambooTrailFound=true;
 assert.throws(()=>F.validateLayout(s,trees),/북쪽 샛길/);
 s=buy(s,'lower');

 for(const [type,id] of [['zelkova','zelkova-1'],['cherry','cherry-1']]){
  assert.equal(T.unlockReason(s,type),'');
  assert.ok(T.candidates(s,type,{x:center,y}).every(p=>W.regionAt(s,p)==='north'));
  assert.throws(()=>F.validateLayout(s,{[id]:{x:center,y}}),/샛길 가운데/);
  assert.throws(()=>F.validateLayout(s,{[id]:{x:.62,y:.67}}),/북쪽 샛길/);
 }
 F.layout(s,trees,{purchase:true});
 assert.equal(s.sunlight.balance,40-F.Sunlight.prices.zelkova-F.Sunlight.prices.cherry);
 assert.deepEqual(s.world.regions,['forest']);
 for(const tree of T.active(s)){
  assert.deepEqual(trees[tree.id],{x:tree.x,y:tree.y});
  assert.equal(tree.growthAge,0);
 }
 const restored=F.migrate(F.clone(s));
 const friend=restored.individuals[0];
 assert.ok(F.Space.route(restored,friend,W.BAMBOO_ENTRY,friend.id));
 F.storeObject(restored,'cherry-1');
 assert.deepEqual(F.unstoreObject(restored,'cherry-1'),trees['cherry-1']);
 Admin.run(F,restored,'area','lower',false);
 assert.equal(W.areaOpen(restored,'lower'),false);
 assert.equal(T.active(F.migrate(F.clone(restored))).length,2);
 Admin.run(F,restored,'area','lower',true);
 assert.ok(F.valid(restored));
});

test('player-placed bamboo ferns keep their position and storage across old saves',()=>{
 let s=garden();
 s.sunlight.balance=230;
 const id='bamboo-fern-1',approach={x:.56,y:W.bambooPathY(.65)},grove={x:1.16,y:-1.12,flip:true};
 assert.deepEqual(W.BambooFerns.all(s),[]);
 assert.throws(()=>F.layout(s,{[id]:approach},{purchase:true}),/대숲/);
 s.world.bambooTrailFound=true;
 s=buy(s,'lower');
 assert.equal(W.BambooFerns.all(s).length,26);
 const old=F.migrate(F.clone(s));
 F.layout(old,{[id]:approach},{purchase:true});
 const paid=30-F.Sunlight.prices['bamboo-fern'];
 assert.equal(old.sunlight.balance,paid);
 assert.throws(()=>F.validateLayout(old,{'bamboo-fern-2':approach}),/밑동/);
 F.layout(old,{[id]:grove},{purchase:true});
 assert.equal(old.sunlight.balance,paid);
 assert.equal(F.Space.walkable(old,grove),true);
 F.storeObject(old,id);
 const restored=F.migrate(F.clone(old));
 assert.equal(W.BambooFerns.all(restored).find(q=>q.id===id).stored,true);
 Admin.run(F,restored,'area','lower',false);
 assert.throws(()=>F.unstoreObject(restored,id,approach),/닫힌 구역|대숲/);
 assert.throws(()=>F.validateLayout(restored,{'bamboo-fern-2':{x:.48,y:0}}),/대숲/);
 Admin.run(F,restored,'area','lower',true);
 F.unstoreObject(restored,id);
 assert.deepEqual(W.BambooFerns.all(restored).find(q=>q.id===id),{id,...grove,growthAge:0,planted:true});
 assert.equal(restored.sunlight.balance,paid);
 const shore={x:3.02,y:-.09};
 Admin.run(F,restored,'area','lakeshore',false);
 assert.throws(()=>F.validateLayout(restored,{[id]:shore}));
 Admin.run(F,restored,'area','lakeshore',true);
 assert.throws(()=>F.validateLayout(restored,{[id]:{x:W.LAKE.cx,y:W.LAKE.cy}}),/마른 땅/);
 F.layout(restored,{[id]:shore});
 const moved=W.BambooFerns.all(F.migrate(F.clone(restored))).find(q=>q.id===id);
 assert.equal(moved.x,shore.x);assert.equal(moved.y,shore.y);
 assert.equal(restored.sunlight.balance,paid);
 assert.ok(F.valid(restored));
});

test('bamboo fern growth follows active ticks and survives storage, mirroring, and legacy saves',()=>{
 const s=garden(),ferns=W.BambooFerns,id='bamboo-fern-1',point={x:.56,y:W.bambooPathY(.65)};
 const placed=state=>ferns.all(state).find(q=>q.id===id);
 Admin.run(F,s,'area','lower',true);
 s.sunlight.balance=30;
 F.layout(s,{[id]:point},{purchase:true});
 assert.equal(ferns.stage(placed(s)),0);
 placed(s).growthAge=ferns.youngAge-1;
 F.step(s);
 assert.equal(ferns.stage(placed(s)),1);
 placed(s).growthAge=ferns.matureAge-1;
 F.storeObject(s,id);
 F.step(s);
 assert.equal(placed(s).growthAge,ferns.matureAge-1);
 assert.equal(ferns.stage(placed(s)),1);
 const restored=F.migrate(F.clone(s));
 F.unstoreObject(restored,id,{...point,flip:true});
 assert.deepEqual(placed(restored),{id,...point,flip:true,planted:true,growthAge:ferns.matureAge-1});
 F.step(restored);
 assert.equal(ferns.stage(placed(restored)),2);
 F.step(restored);
 assert.equal(placed(restored).growthAge,ferns.matureAge+1);
 delete placed(restored).growthAge;
 const legacy=F.migrate(F.clone(restored));
 assert.equal(ferns.stage(placed(legacy)),2);
 F.step(legacy);
 assert.deepEqual(placed(legacy),{id,...point,flip:true,planted:true,growthAge:ferns.matureAge+1});
 assert.equal(ferns.stage(placed(legacy)),2);
 F.valid(legacy);
});

test('a drying fern survives storage and reload, then produces one spore sprout',()=>{
 const s=garden(),ferns=W.BambooFerns,id='bamboo-fern-1';
 Admin.run(F,s,'area','lower',true);
 const parent={id,x:.53,y:-.52,flip:false};
 const dryStart=ferns.dryAge(parent);
 parent.growthAge=dryStart-1;
 s.world.bambooFerns=[parent];
 assert.equal(ferns.stage(parent),2);
 F.step(s);
 assert.equal(ferns.stage(parent),3);
 assert.equal(ferns.dryProgress(parent),0);
 parent.growthAge=dryStart+ferns.dryDuration-1;
 assert.ok(ferns.dryProgress(parent)>.99);
 F.storeObject(s,id);
 const loaded=F.migrate(F.clone(s));
 const stored=ferns.all(loaded)[0];
 F.step(loaded);
 assert.equal(stored.growthAge,parent.growthAge);
 assert.equal(ferns.stage(stored),3);
 assert.equal(ferns.all(loaded).length,1);
 F.unstoreObject(loaded,id);
 const twin=F.clone(loaded);
 ferns.grow(loaded);
 ferns.grow(twin);
 const [sprout]=ferns.all(loaded),distance=Math.hypot(sprout.x-parent.x,1.6*(sprout.y-parent.y));
 assert.deepEqual(ferns.all(loaded),ferns.all(twin));
 assert.equal(ferns.all(loaded).length,1);
 assert.equal(sprout.id,id);
 assert.equal(ferns.stage(sprout),4);
 for(let i=0;i<E.DAY_SECONDS;i++)ferns.grow(loaded);
 assert.equal(ferns.stage(sprout),0);
 assert.ok(distance>=.119&&distance<=.201);
 assert.ok(Math.abs(sprout.x-W.bambooConnectorX(sprout.y))>=.25);
 assert.doesNotThrow(()=>ferns.check(loaded,sprout,id));
 assert.ok(F.valid(loaded));
});

test('a spore renews its parent slot if the nearby ground is part of the trail',()=>{
 const s=garden(),ferns=W.BambooFerns;
 Admin.run(F,s,'area','lower',true);
 const parent={id:'bamboo-fern-1',...W.BAMBOO_TRAIL,flip:false};
 parent.growthAge=ferns.dryAge(parent)+ferns.dryDuration-1;
 s.world.bambooFerns=[parent];
 const original={...parent,growthAge:0,rest:E.DAY_SECONDS};
 ferns.grow(s);
 assert.deepEqual(ferns.all(s),[original]);
 assert.ok(F.valid(s));
});

test('a friend from a fresh moss-only map walks to the grove and stops there',()=>{
 const s=F.create(0,25),p=s.individuals[0];
 s.started=true;s.environment.tutorialDone=true;s.recruitment.nextAttempt=1e9;
 s.sunlight.balance=200;
 s.world.bambooTrailFound=true;F.unlockArea(s,'lower');
 Admin.run(F,s,'season',0);Admin.run(F,s,'weather','sun');
 for(let i=0;i<500;i++){
  F.step(s);
  if(p.stroll?.areaVisit==='lower'&&p.stroll.arrivedAt!=null)break;
 }
 assert.equal(p.stroll?.areaVisit,'lower');
 assert.ok(p.stroll.arrivedAt!=null);
 assert.equal(F.Objects.lifeArea(s,p),'lower');
 F.valid(s);
});

test('an experimental southern grove save moves its resident and shoots north',()=>{
 const s=garden(),B=F.BambooGrove;
 for(const id of W.ADMIN_AREAS)Admin.run(F,s,'area',id,true);
 Admin.run(F,s,'season',0);
 const [shoot]=B.liveShoots(s),expected={x:shoot.x,y:shoot.y};
 const oldY=y=>W.SOUTH_SCROLL_END+(W.BAMBOO_BAND.y1-y);
 shoot.U=.75;shoot.y=oldY(shoot.y);
 Object.assign(s.individuals[0],{x:W.BAMBOO_ENTRY.x,y:oldY(W.BAMBOO_ENTRY.y)});
 const loaded=F.migrate(s,0),after=loaded.individuals[0];
 assert.equal(W.regionAt(loaded,after),'lower');
 assert.ok(F.Space.distance(after,W.BAMBOO_ENTRY)<.001);
 const record=B.liveShoots(loaded).find(q=>q.id===shoot.id);
 assert.deepEqual({x:record.x,y:record.y,U:record.U},{...expected,U:.75});
 F.valid(loaded);
});
