const {test}=require('node:test');
const a=require('node:assert/strict');
const fs=require('node:fs');
const {loadImage}=require('@napi-rs/canvas');
const F=require('../../app/src/main/assets/web/engine');
const D=F.BambooDecor,W=F.World;
const type=kind=>'bamboo-decor-'+kind;
const name=kind=>type(kind)+'-1';
const grove=()=>{
 const s=F.create(0,341);
 s.started=true;s.environment.tutorialDone=true;s.sunlight.balance=450;
 F.discoverBambooTrail(s);F.unlockArea(s,'lower');
 return s;
};
const buy=(s,id,point)=>F.transaction(s,q=>F.layout(q,{[id]:point},{purchase:true}),()=>true);
const first=(s,id,points=D.candidates(s))=>points.find(p=>{
 try{F.validateLayout(s,{[id]:p});return true;}catch{return false;}
});

test('opening the grove offers 17 art assets and retains three condition gates',async()=>{
 const initial=F.create(0,341),s=grove();
 const catalog=Object.values(D.catalog);
 a.equal(catalog.length,20);
 a.equal(catalog.filter(p=>D.locked(initial,p.type)).length,20);
 a.equal(catalog.filter(p=>!D.locked(s,p.type)).length,17);
 a.deepEqual(catalog.filter(p=>D.locked(s,p.type)).map(p=>p.type),['rain-basin','chime','lantern'].map(type));
 const atlas=await loadImage(fs.readFileSync('app/src/main/assets/web/'+D.ART));
 for(const {frame:[x,y,w,h]} of catalog)a.ok(w>0&&h>0&&x+w<=atlas.width&&y+h<=atlas.height);
 for(const {type:id} of catalog.filter(p=>!D.locked(s,p.type))){
  const slot=D.nextId(s,id),p=first(s,slot);
  a.ok(p,id);
  let placed=buy(s,slot,p);
  a.equal(placed.sunlight.balance,250-D.spec(id).price);
  a.equal(D.sites(placed).find(row=>row.id===slot).name,D.spec(id).name);
  placed=F.migrate(placed);
  a.equal(D.records(placed)[0].id,slot);
 }
});

test('three placed types award one wind chime; storage, reload and extra copies preserve the grant',()=>{
 let s=grove();
 for(const kind of ['straight-path','curved-path','pebble-path']){
  const id=name(kind),point=first(s,id);
  a.throws(()=>F.transaction(s,q=>F.layout(q,{[id]:point},{purchase:true}),()=>false),/저장/);
  s=buy(s,id,point);
 }
 a.equal(D.locked(s,type('chime')),'');
 a.equal(s.sunlight.balance,240);
 const id=name('chime'),stored=D.records(s).find(p=>p.id===id);
 a.equal(stored.stored,true);
 const spot=F.restoreSpot(s,id);
 s=F.transaction(s,q=>F.unstoreObject(q,id,{...spot,flip:true}),()=>true);
 a.equal(D.records(s).find(p=>p.id===id).flip,true);
 a.equal(D.records(s).find(p=>p.id===id).stored,undefined);
 s=F.transaction(s,q=>F.storeObject(q,id),()=>true);
 a.equal(D.records(F.migrate(s)).find(p=>p.id===id).stored,true);
 const second=D.nextId(s,type('chime'));
 a.notEqual(second,id);
 s=buy(s,second,first(s,second));
 a.equal(D.records(s).filter(p=>D.typeOf(p.id)===type('chime')).length,2);
 a.equal(s.events.filter(e=>e.type==='bamboo-decor-reward').length,1);
});

test('water and evening rewards require an observed grove and each gift is granted once',()=>{
 let s=grove();
 const E=F.Environment,point={x:1.1,y:-1.24};
 s.worldTick=E.TIME_START.noon+1;
 D.observe(s,point,()=>true,E,F.BambooLife,F.event);
 a.ok(D.locked(s,type('lantern')));
 s.worldTick=E.TIME_START.dusk+1;
 D.observe(s,{x:.4,y:.4},()=>false,E,F.BambooLife,F.event);
 a.ok(D.locked(s,type('lantern')));
 D.observe(s,point,()=>false,E,F.BambooLife,F.event);
 a.equal(D.locked(s,type('lantern')),'');
 const p=s.individuals[0],before={x:p.x,y:p.y};
 Object.assign(p,point,{motion:{kind:'drink',tick:s.worldTick,water:.1}});
 D.observe(s,point,()=>false,E,F.BambooLife,F.event);
 a.ok(D.locked(s,type('rain-basin')));
 D.observe(s,point,()=>true,E,F.BambooLife,F.event);
 D.observe(s,point,()=>true,E,F.BambooLife,F.event);
 a.equal(D.locked(s,type('rain-basin')),'');
 a.deepEqual(D.records(s).map(p=>p.id),[name('lantern'),name('rain-basin')]);
 a.ok(D.records(s).every(p=>p.stored));
 Object.assign(p,before);delete p.motion;
 s=F.migrate(s);
 a.equal(D.records(s).length,2);
});

test('a solid base replants covered native roots once while ground paths keep the same roots',()=>{
 const s=grove(),fern=W.BambooFerns.all(s).filter(p=>p.y<-.50);
 const id=name('platform'),p=first(s,id,fern);
 a.ok(p,'a native fern lies at an eligible base');
 const flat=buy(s,name('straight-path'),p);
 a.deepEqual(W.BambooFerns.all(flat),W.BambooFerns.all(s));
 const changed=buy(s,id,p);
 const displaced=W.BambooFerns.all(changed).find(q=>q.id===p.id);
 a.ok(displaced.dormant||displaced.x!==p.x||displaced.y!==p.y);
 a.equal(displaced.growthAge,0);
 a.equal(W.BambooFerns.all(changed).length,W.BambooFerns.all(s).length);
 const moved=F.transaction(changed,q=>F.layout(q,{[id]:{...p,flip:true}}),()=>true);
 a.deepEqual(W.BambooFerns.all(moved),W.BambooFerns.all(changed));
 const kept=F.transaction(moved,q=>F.storeObject(q,id),()=>true);
 a.deepEqual(W.BambooFerns.all(F.migrate(kept)),W.BambooFerns.all(kept));
});

test('mixed and multi-object previews keep planted ferns, fixed rock and separate path centers',()=>{
 let s=grove();
 const platform=name('platform'),spot=first(s,platform);
 const rock=F.BambooGrove.stems(s).find(p=>p.a==='shelter-rock.webp');
 a.ok(rock);
 a.throws(()=>F.validateLayout(s,{[platform]:rock}),/식물 밑동/);
 const mixed={[platform]:spot,'bamboo-fern-1':spot};
 a.throws(()=>F.validateLayout(s,mixed),/식물 밑동/);
 a.throws(()=>F.transaction(s,q=>F.layout(q,mixed,{purchase:true}),()=>true),/식물 밑동/);
 s=buy(s,platform,spot);
 a.throws(()=>F.validateLayout(s,{rock:spot}),/간격/);
 const one=name('straight-path'),two=type('straight-path')+'-2';
 s=buy(s,one,first(s,one));
 s=buy(s,two,first(s,two));
 const original=D.records(s).find(p=>p.id===one),other=D.records(s).find(p=>p.id===two);
 a.throws(()=>F.validateLayout(s,{[one]:original,[two]:original}),/조금 떨어뜨려/);
 a.doesNotThrow(()=>F.validateLayout(s,{[one]:other,[two]:original}));
});
