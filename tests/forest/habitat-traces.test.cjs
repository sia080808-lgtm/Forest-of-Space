const {test}=require('node:test'),assert=require('node:assert/strict');
const F=require('../../app/src/main/assets/web/engine');
const Traces=require('../../app/src/main/assets/web/habitat-traces');
const Bird=require('../../app/src/main/assets/web/shore-bird');

test('only completed continuously observed activity produces temporary traces, without changing the save',()=>{
 const s=F.create(0,18);F.World.openLake(s);s.worldTick=7201;F.Shelter.discoverSouth(s);
 const before=F.clone(s),traces=Traces.create();
 const cue={kind:'hedgehog-leaf-rest',episode:11,point:{x:1.7,y:1.92},tracePoint:{x:1.66,y:1.94},completesAt:15};
 traces.observe(s,12,[cue]);traces.observe(s,13,[]);
 assert.deepEqual(traces.list(s,13),[],'an early interruption leaves nothing');
 traces.observe(s,14,[cue]);
 assert.deepEqual(traces.list(s,14),[],'the mark cannot appear under an ongoing action');
 traces.observe(s,15,[]);
 assert.deepEqual(traces.list(s,15),[],'give the animal time to move off the impression');
 const mark=traces.list(s,20)[0];
 assert.deepEqual(mark?.points,[cue.tracePoint]);
 assert.equal(traces.list(s,mark.end-2)[0].alpha,.2);
 assert.deepEqual(traces.list(s,mark.end),[]);
 assert.deepEqual(s,before);
 traces.observe(s,75,[{...cue,episode:70,completesAt:76}]);traces.pause();traces.observe(s,76,[]);
 assert.deepEqual(traces.list(s,76),[],'a visibility gap cannot be mistaken for completion');
});

test('wet shoreline tracks use dry ground and ant scraps follow real legs independently',()=>{
 const s=F.create(0,18);F.World.openLake(s);s.worldTick=6000;s.weather.wind=5;s.climate.T=60;
 const site=Bird.site(s);assert.ok(site?.bath);
 const q=x=>({x,y:.53});
 const wet={kind:'shore-bird-bath',episode:1,point:site.bath,tracePoint:site,face:site.face,completesAt:2};
 const load=(episode,x,completesAt)=>({kind:'ant-leaf-carry',episode,point:q(x),completesAt});
 const traces=Traces.create();
 traces.observe(s,1,[wet,load(1,.30,4),load(2,.19,5)]);
 traces.observe(s,2,[load(1,.325,4),load(2,.215,5)]);
 traces.observe(s,3,[load(1,.350,4),load(2,.237,5)]);
 traces.observe(s,4,[load(2,.259,5)]);
 traces.observe(s,5,[]);
 const [foot,first,second]=traces.list(s,6);
 assert.equal(foot.kind,'shore-bird-bath');assert.ok(foot.points.length>=2);
 assert.ok(foot.points.every(p=>!F.World.inWater(s,p)));
 assert.deepEqual(first.points,[q(.30),q(.325),q(.350)]);
 assert.deepEqual(second.points,[q(.215),q(.237),q(.259)]);
 s.layoutRevision++;assert.deepEqual(traces.list(s,6),[]);
});
