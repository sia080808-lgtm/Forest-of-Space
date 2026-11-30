const {test}=require('node:test');
const assert=require('node:assert/strict');
const F=require('../../app/src/main/assets/web/engine');
const O=F.Objects;
const roll=()=>.05;

function garden(shade='shade'){
 const s=F.create(1,7);
 s.started=true;
 F.welcomeNeolbi(s);
 const [ridley,elephan]=s.individuals;
 Object.assign(elephan,{active:true,x:.90,y:1.05,B:60,nutrition:70,energy:85,welcomeShade:shade});
 if(shade==='shade-2')F.layout(s,{'shade-2':{x:.99,y:.68}});
 return {s,ridley,elephan};
}

test('Elephan actually walks back to the recorded shade once and a save preserves the approach',()=>{
 const {s,elephan}=garden();
 const before={x:elephan.x,y:elephan.y};
 F.step(s);
 assert.equal(elephan.objectTask?.reason,'welcomeShade');
 assert.equal(elephan.objectTask.object,'shade');
 assert.equal(elephan.welcomeShade,'shade');
 assert.ok(F.Space.distance(before,elephan)>0);
 assert.match(O.reason(s,elephan),/처음 살핀 잎 그늘로 돌아가고/);

 const restored=F.migrate(s),p=restored.individuals[1];
 for(let i=0;i<40&&!p.objectTask?.arrived;i++)F.step(restored);
 assert.equal(p.objectTask?.reason,'welcomeShade');
 assert.equal(p.objectTask.arrived,true);
 assert.equal(p.welcomeShade,undefined);
 assert.equal(p.welcomeShadeRetry,undefined);
 assert.match(O.reason(restored,p),/처음 살핀 잎 그늘에서 쉬고/);
 F.advance(restored,60);
 assert.notEqual(p.objectTask?.reason,'welcomeShade');
 F.valid(restored);
});

test('the exact copy is kept when its position changes or it goes into storage',()=>{
 const {s,elephan}=garden('shade-2');
 O.choose(s,elephan,roll);
 const original=elephan.objectTask?.x;
 assert.equal(elephan.objectTask.object,'shade-2');
 F.layout(s,{'shade-2':{x:1.10,y:.77}});
 O.choose(s,elephan,roll);
 assert.equal(elephan.objectTask?.object,'shade-2');
 assert.notEqual(elephan.objectTask?.x,original);
 assert.ok(O.fits(s,elephan,'shade-2',elephan.objectTask,'rest'));

 F.storeObject(s,'shade-2');
 O.choose(s,elephan,roll);
 assert.notEqual(elephan.objectTask?.reason,'welcomeShade');
 assert.equal(elephan.welcomeShade,'shade-2');
 F.unstoreObject(s,'shade-2',{x:.99,y:.62});
 O.release(s,elephan);
 O.choose(s,elephan,roll);
 assert.equal(elephan.objectTask?.object,'shade-2');
 F.valid(s);
});

test('already being at the shade does not consume or stage a return',()=>{
 const {s,elephan}=garden();
 const {x,y}=O.region(s,'shade');
 Object.assign(elephan,{x,y});
 O.choose(s,elephan,roll);
 assert.notEqual(elephan.objectTask?.reason,'welcomeShade');
 assert.equal(elephan.welcomeShadeRetry,undefined);
 assert.equal(elephan.welcomeShade,'shade');
});

test('a route towards the welcome shade yields to thirst and following a reservation',()=>{
 const {s,elephan}=garden();
 elephan.shelterRequest={since:0};
 O.choose(s,elephan,roll);
 assert.notEqual(elephan.objectTask?.reason,'welcomeShade');
 assert.equal(elephan.welcomeShadeRetry,undefined);
 delete elephan.shelterRequest;
 O.release(s,elephan);
 O.choose(s,elephan,roll);
 assert.equal(elephan.objectTask?.reason,'welcomeShade');

 elephan.B=15;
 O.choose(s,elephan,roll);
 assert.equal(elephan.objectTask?.reason,'water');
 assert.equal(elephan.welcomeShade,'shade');
});

test('a crowded shade has spaced retries, then leaves ordinary actions alone until the layout changes',()=>{
 const {s,ridley,elephan}=garden('shade-2');
 const shade=O.region(s,'shade-2');
 ridley.objectTask={object:'shade-2'};
 Object.assign(ridley,{x:shade.x,y:shade.y});
 for(const [tick,count] of [[1,1],[10,1],[46,2],[91,3],[136,3]]){
  s.worldTick=tick;
  O.release(s,elephan);
  O.choose(s,elephan,roll);
  assert.notEqual(elephan.objectTask?.reason,'welcomeShade');
  assert.equal(elephan.welcomeShadeRetry.attempts,count);
 }
 assert.equal(elephan.welcomeShade,'shade-2');
 F.layout(s,{'shade-2':{x:1.10,y:.77}});
 O.release(s,elephan);
 O.choose(s,elephan,roll);
 assert.equal(elephan.objectTask?.reason,'welcomeShade');
 assert.equal(elephan.objectTask?.object,'shade-2');
 assert.equal(elephan.welcomeShadeRetry.attempts,1);
});

test('unknown shade IDs and the wrong species cannot load a return marker',()=>{
 const {s,ridley,elephan}=garden();
 elephan.welcomeShade='rock';
 assert.throws(()=>F.valid(s),/처음 살핀 잎 그늘 기록/);
 delete elephan.welcomeShade;
 ridley.welcomeShade='shade';
 assert.throws(()=>F.valid(s),/처음 살핀 잎 그늘 기록/);
});
