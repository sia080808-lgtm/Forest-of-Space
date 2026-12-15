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
  assert.equal(s.sunlight.balance,left);
  s=buy(s,id);
  assert.equal(s.sunlight.balance,left);
 }
 assert.ok(W.areaOpen(s,'north'));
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
 assert.throws(()=>buy(s,'meadow'),/다른 날/,'a new day alone does not count as a return');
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
 assert.ok(F.Space.route(s,W.WIND_MEADOW.northBank,W.WIND_MEADOW.approach,s.individuals[0].id));
 assert.throws(()=>buy(s,'lower'),/샛길을 찾아보세요/);
 assert.equal(F.discoverBambooTrail(s),true);
 assert.equal(F.discoverBambooTrail(s),false);
 assert.equal(F.migrate(F.clone(s)).world.bambooTrailFound,true);
 s=buy(s,'lower');
 assert.equal(s.sunlight.balance,0);
 assert.ok(W.areaOpen(s,'lower'));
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
