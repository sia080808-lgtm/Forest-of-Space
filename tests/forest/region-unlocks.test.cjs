const {test}=require('node:test');
const assert=require('node:assert/strict');
const F=require('../../app/src/main/assets/web/engine.js');
const {Recruitment:R,World:W,Trees:T,Litter:L}=F;

function garden(){
 const s=F.firstGarden(1000,{starterVisit:true});
 s.started=true;
 s.worldTick=2*W.LAKE.season;
 s.firstDay.starter={species:'bonbon',complete:true};
 Object.assign(s.weather,{kind:'sun',wind:10,intensity:0,transition:0});
 return s;
}
function assertLayout(s){
 F.valid(s);
 F.validateLayout(s,{});
}
function discoverSouth(s){
 assert.equal(W.openLake(s),true);
 assert.equal(F.Shelter.discoverSouth(s),true);
}
function waitForVisit(s,species){
 R.startWaiting(s,species);
 for(let i=0;i<R.WAIT_SECONDS;i++)
  R.tick(s,{Space:F.Space,Social:F.Social,event:F.event,personality:F.personality});
 const visitor=s.recruitment.visitor;
 assert.equal(visitor?.species,species);
 R.open(s);
 R.greet(s);
 for(let i=0;i<220&&!visitor.ready;i++)F.step(s,{guestEngaged:true});
 assert.ok(visitor.ready);
 return visitor;
}

test('the lake, southern grove and creek open separately with exactly three, five and one mature trees',()=>{
 let s=garden();
 const kinds=()=>['willow','cherry','zelkova'].map(type=>T.count(s,type));
 assert.deepEqual(kinds(),[0,0,0]);
 assert.equal(W.openCreek(s),false);
 assert.equal(W.openLake(s),true);
 assert.deepEqual(kinds(),[3,0,0]);
 assert.equal(T.unlocked(s,'willow'),true);
 assert.equal(T.unlocked(s,'cherry'),false);
 assertLayout(s);
 assert.equal(F.Shelter.discoverSouth(s),true);
 assert.deepEqual(kinds(),[3,5,0]);
 assert.equal(T.unlocked(s,'cherry'),true);
 assert.equal(T.unlocked(s,'zelkova'),false);
 assert.equal(W.streamGeometry(s),null);
 assertLayout(s);
 s=F.migrate(s);
 assert.equal(W.creekDiscoverable(s),true);
 const before=W.bounds(s);
 assert.throws(()=>F.transaction(s,F.discoverCreek,()=>false),/저장하지 못했어요/);
 assert.deepEqual(kinds(),[3,5,0]);
 assert.equal(W.streamGeometry(s),null);
 F.discoverCreek(s);
 assert.deepEqual(kinds(),[3,5,1]);
 assert.ok(W.bounds(s).y1>before.y1);
 assert.ok(W.streamGeometry(s));
 assert.equal(T.unlocked(s,'zelkova'),true);
 assert.equal(W.openCreek(s),false);
 for(const tree of T.all(s)){
  assert.equal(T.stage(tree),2);
  assert.ok([-.12,.12].some(dx=>F.Space.walkable(s,{x:tree.x+dx,y:tree.y})));
 }
 assertLayout(s);
 s=F.migrate(s);
 assert.deepEqual(kinds(),[3,5,1]);
 assert.equal(W.creekDiscoverable(s),false);
});

test('Corona needs southern leaves and a dry route, then can settle from an extended litter sector',()=>{
 const s=garden();
 assert.equal(R.conditions(s,'jureong',F.Space,F.Social).cause,'southClosed');
 discoverSouth(s);
 s.sunlight.balance=50;
 F.layout(s,{rock:{x:1.15,y:1.68}},{purchase:true});
 const gardenLeaf={x:.65,y:.70};
 L.land(s,L.sectorOf(gardenLeaf),gardenLeaf);
 assert.equal(R.conditions(s,'jureong',F.Space,F.Social).cause,'leavesMissing');
 const southLeaf={x:1.85,y:1.66};
 L.land(s,L.sectorOf(southLeaf),southLeaf);
 const visitor=waitForVisit(s,'jureong');
 assert.equal(W.regionAt(s,visitor.journey.firstLeaf.point),'south');
 assert.equal(F.migrate(s).recruitment.visitor.ready,true);
 assert.equal(F.settleVisit(s).species,'jureong');
 F.valid(s);
});

test('Superbum uses the creek bank and open sky instead of the starter spring',()=>{
 const s=garden();
 discoverSouth(s);
 assert.equal(R.conditions(s,'superbum',F.Space,F.Social).cause,'creekClosed');
 F.discoverCreek(s);
 s.spring.water=0;
 const visitor=waitForVisit(s,'superbum');
 assert.ok(visitor.journey.sites.spring.startsWith('creek-'));
 assert.ok(visitor.journey.sites.sky.startsWith('creek-'));
 assert.equal(F.settleVisit(s).species,'superbum');
 F.valid(s);
});

test('legacy gardens keep their existing regional and tree progress on import',()=>{
 const s=F.firstGarden(1000);
 s.worldTick=2*W.LAKE.season;
 discoverSouth(s);
 const loaded=F.migrate(s);
 assert.equal(W.guidedRegions(loaded),false);
 assert.equal(W.southOpen(loaded),true);
 assert.equal(T.unlocked(loaded,'zelkova'),true);
 assert.deepEqual(T.all(loaded),[]);
});
