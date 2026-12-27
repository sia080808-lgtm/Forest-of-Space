const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const web=path.resolve(__dirname,'../../app/src/main/assets/web');
const F=require(web+'/engine'),A=require(web+'/admin'),R=require(web+'/after-rain'),UI=require(web+'/forest-signs');
function area(){
 const s=F.create(0,341);s.started=true;s.environment.tutorialDone=true;s.sunlight.balance=300;
 for(const id of ['lakeshore','south','creek','meadow','lower'])A.run(F,s,'area',id,true);
 F.BambooGrove.cycleStep(s,()=>F.bambooFootprints(s));
 return s;
}
test('locked areas stay hidden, no data is reserved for a missing site',()=>{
 const s=F.create(0,341);const v=UI.collect(F,s,R);
 a.deepEqual(v.areas.map(r=>r.id),['forest']);a.deepEqual(v.rows,[]);
});
test('signs count one valid entity once, and a closing region cannot leak into filters',()=>{
 const areas=[{id:'south'},{id:'forest'}],q={area:'south',id:'x',point:{x:1,y:2},kind:'wood'};
 const view={areas,rows:[q,q,{...q,id:'bad',point:{}},{...q,id:'hidden',area:'lower'}]};
 a.deepEqual(UI.group(view).map(r=>r.items.length),[1,0]);
 a.deepEqual(UI.group(view,'water').map(r=>r.items.length),[0,0]);
});
test('one culm, four real stages, correct mirrored landmark, no snapshot mutations',()=>{
 const s=area(),b=F.BambooGrove,stem=b.stems(s).find(o=>o.a==='bamboo-single.webp');
 s.world.bambooCycle.dry=[stem.id];const q=b.fallDryCulm(s,stem.id);
 const base=s.worldTick;
 for(const [i,stage] of ['막 쓰러짐','마르는 중','삭는 중','거름으로 돌아가는 중'].entries()){
  s.worldTick=base+i*1800;const before=JSON.stringify(s);
  const snap=UI.collect(F,s,R),wood=snap.rows.filter(r=>r.kind==='wood');
  a.equal(wood.length,1);a.equal(wood[0].stage,stage);a.equal(wood[0].area,'lower');
  a.deepEqual(wood[0].point,b.compostSpot({...q,flip:q.x>1.55}));
  for(const x of [...snap.areas,...snap.rows])a.ok(fs.existsSync(path.join(web,x.image)),x.image);
  a.equal(JSON.stringify(s),before);
 }
 s.worldTick=base+7200;b.cycleStep(s,()=>F.bambooFootprints(s));
 a.equal(UI.collect(F,s,R).rows.some(q=>q.kind==='wood'),false);
});
test('real rain pockets and meadow basins update and disappear when dry',()=>{
 const s=area();s.world.groundPuddles={'shore-west':{rainPocket:.48,rainEpoch:1}};
 s.weather.kind='rain';const b=F.MeadowPuddles.active(s);s.world.meadowPuddles=b.map(p=>({...p,water:.3}));
 let rows=UI.collect(F,s,R).rows;
 a.equal(rows.find(r=>r.id==='rain-shore-west').stage,'빗물이 고임');
 a.equal(rows.filter(r=>r.area==='meadow'&&r.kind==='water').length,5);
 s.weather.kind='sun';a.equal(UI.collect(F,s,R).rows.find(r=>r.id==='rain-shore-west').stage,'마르는 중');
 delete s.world.groundPuddles;s.world.meadowPuddles.forEach(p=>p.water=0);
 a.equal(UI.collect(F,s,R).rows.some(q=>q.kind==='water'),false);
});
test('silvergrass piles are classified by their original litter data',()=>{
 const s=area(),pile={kind:'silvergrass',id:'pile:23131',x:.65,y:3.54,O:5,put:5};
 F.Litter.piles(s).push(pile);
 for(const [O,stage] of [[5,'마른 잎'],[3,'삭는 중'],[0,'거름이 됨']]){
  pile.O=O;const row=UI.collect(F,s,R).rows.find(q=>q.id===pile.id);
  a.equal(row.stage,stage);a.ok(fs.existsSync(path.join(web,row.image)));
 }
});
