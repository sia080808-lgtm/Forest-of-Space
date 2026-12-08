const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {createContext,runInContext}=require('node:vm');
const {webcrypto}=require('node:crypto');

const web=join(__dirname,'../../app/src/main/assets/web');
const view={scale:.7,worldWidth:360,worldHeight:576,width:384,visibleHeight:584,
 tx:8,ty:5,dialogueBottom:530,gestures:true,shelfInvite:true,neolbiSize:1.65,superbumSize:1.7};
const options={visible:true,shelterCarry:true,allowSquirrelSeeds:true,neighborSightings:new Set(),
 habitatSightings:new Map(),journalSightings:[]};

function runtime(){
 const context=createContext({location:{search:'?android=1'},URLSearchParams,performance,crypto:webcrypto});
 context.self=context;
 const load=file=>runInContext(readFileSync(join(web,file),'utf8'),context,{filename:file});
 context.importScripts=(...files)=>files.forEach(load);
 load('world-tick-worker.js');
 return context;
}

test('worker advances the same Android world and resumes from the last completed tick',()=>{
 const direct=runtime(),worker=runtime();
 const {Forest:F,ForestWorldTick:T}=direct;
 let local=F.create(1767628800000,18);
 F.World.openLake(local);
 F.Shelter.discoverSouth(local);
 local.started=true;
 local.worldTick=30000;
 local=F.migrate(local);
 assert.equal(F.World.STREAM_ENABLED,true);

 let result;
 worker.postMessage=value=>{result=structuredClone(value);};
 for(let id=1;id<=4;id++){
  local.savedAt+=1000;
  const waterway=local.world.waterway;
  const message={id,resume:id===1?null:id-1,state:id===1?local:null,savedAt:local.savedAt,view,options};
  worker.onmessage({data:structuredClone(message)});
  local=T.step(F,local,view,options);
  assert.ifError(result.error);
  assert.equal(result.id,id);
  assert.equal(result.sameWaterway,local.world.waterway===waterway);
  assert.deepEqual(result.next,structuredClone(local));
 }

 worker.onmessage({data:{id:5,resume:2,state:null,savedAt:local.savedAt,view,options}});
 assert.match(result.error,/Missing starting world/);
 worker.onmessage({data:structuredClone({id:6,resume:null,state:local,savedAt:local.savedAt,view,options})});
 assert.ifError(result.error);
 assert.deepEqual(result.next,structuredClone(T.step(F,local,view,options)));
});
