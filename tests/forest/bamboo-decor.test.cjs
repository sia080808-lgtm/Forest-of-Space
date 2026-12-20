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
 const atlases=new Map();
 for(const {art,frame:[x,y,w,h]} of catalog){
  if(!atlases.has(art))atlases.set(art,await loadImage(fs.readFileSync('app/src/main/assets/web/'+art)));
  const atlas=atlases.get(art);
  a.ok(w>0&&h>0&&x+w<=atlas.width&&y+h<=atlas.height);
 }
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

test('six stored pebble sets restore at once, preserve individual poses and roll back as a group',()=>{
 const s=grove(),eaves=F.BambooGrove.benchSites(s).find(p=>p.id===F.BambooGrove.EAVES);
 const points=Array.from({length:10},(_,i)=>{
  const id=D.nextId(s,D.PEBBLES);
  F.layout(s,{[id]:{...first(s,id),flip:i%2===0}},{purchase:true});
  F.storeObject(s,id);
  return {id,x:eaves.x-.225+.1*i,y:eaves.y+.09+.042*i,flip:i%2===0};
 }).slice(0,6);
 const previous=JSON.stringify(s),balance=F.Sunlight.balance(s),revision=s.layoutRevision;
 a.equal(F.planPebbleRestore(s,points).length,6);
 a.equal(JSON.stringify(s),previous);
 a.throws(()=>F.planPebbleRestore(s,[points[0],points[0]]),/징검돌/);
 a.throws(()=>F.planPebbleRestore(s,[points[0],{...points[0],id:points[1].id}]),/떨어뜨려/);
 a.throws(()=>F.transaction(s,next=>F.restorePebbles(next,points),()=>false),/저장/);
 a.equal(JSON.stringify(s),previous);
 let writes=0;
 const placed=F.transaction(s,next=>F.restorePebbles(next,points),()=>{writes++;return true;});
 a.equal(writes,1);
 a.equal(placed.layoutRevision,revision+1);
 a.equal(F.Sunlight.balance(placed),balance);
 a.equal(D.records(placed).filter(p=>p.stored).length,4);
 const reopened=D.records(F.migrate(placed)).filter(p=>!p.stored);
 a.deepEqual(reopened,points);
 const poses=reopened.map(D.pose),[atlasWidth]=D.spec(D.PEBBLES).atlas;
 a.equal(new Set(poses.map(p=>p.frame[0])).size,6);
 a.ok(poses.every(p=>p.frame[0]+p.frame[2]<=atlasWidth&&p.width<.16&&p.aboveSnow));
 a.throws(()=>F.planPebbleRestore(placed,points),/보유한 사물/);
});

test('straight and bent dirt modules snap at their ends and buy or restore together',()=>{
 const s=grove(),road={id:name('straight-path'),x:1.50,y:-1.45,turn:0,flip:false};
 const port=D.shape(road).ports[1];
 const {p:bend}=D.extensions(name('curved-path'),port,{x:port.x+.16,y:port.y-.10})[0];
 const snapped=D.snap({...bend,x:bend.x+.026},[road]);
 a.ok(D.distance(snapped,bend)<1e-9);
 const draft=[road,bend],before=JSON.stringify(s),cost=F.planModulePlacement(s,draft).cost;
 a.equal(cost,6);
 a.throws(()=>F.transaction(s,q=>F.placeModules(q,draft),()=>false),/저장/);
 a.equal(JSON.stringify(s),before);
 let writes=0;
 const placed=F.transaction(s,q=>F.placeModules(q,draft),()=>{writes++;return true;});
 a.equal(writes,1);
 a.equal(F.Sunlight.balance(placed),F.Sunlight.balance(s)-6);
 a.deepEqual(D.records(F.migrate(placed)),draft);
 F.storeObject(placed,road.id);
 a.equal(F.planModulePlacement(placed,[road]).cost,0);
 F.placeModules(placed,[road]);
 a.deepEqual(D.records(F.migrate(placed)),draft);
 a.equal(F.Sunlight.balance(placed),F.Sunlight.balance(s)-6);
 a.equal(F.Space.walkable(placed,road),F.Space.walkable(s,road));
});

test('connected fences share a post, keep their collision aligned, and clear it on storage',()=>{
 const s=grove(),one={id:name('fence'),x:1.6,y:-1.45,turn:0,flip:false};
 const port=D.shape(one).ports[1];
 const {p:two}=D.extensions(type('fence')+'-2',port,{x:port.x,y:port.y+.14},2)[0];
 const placed=F.transaction(s,q=>F.placeModules(q,[one,two]),()=>true);
 a.equal(D.records(placed).length,2);
 for(const p of [one,two])for(let i=0;i<=12;i++)a.equal(F.Space.walkable(placed,D.shape(p).at(i/12)),false);
 F.storeObject(placed,two.id);
 a.ok(D.walls(placed).every(box=>box.id!==two.id));
 const restored=F.transaction(placed,q=>F.unstoreObject(q,two.id,two),()=>true);
 a.deepEqual(D.records(F.migrate(restored)),[one,two]);
 a.throws(()=>F.planModulePlacement(s,[one,{...two,x:two.x+.4,y:W.BAMBOO_BAND.y1}]),/마른 땅/);
});

test('legacy decorations preserve their appearance on reload and resolve a new direction on edit',()=>{
 const s=grove(),id=name('straight-path'),before={id,x:1.50,y:-1.45,flip:true};
 F.layout(s,{[id]:before},{purchase:true});
 a.deepEqual(D.records(F.migrate(s)),[before]);
 a.equal(D.shape(before),null);
 a.throws(()=>F.validateLayout(s,{[id]:{...before,turn:8}}),/방향/);
 F.layout(s,{[id]:{...before,turn:2}});
 F.layout(s,{[id]:{x:before.x+.04,y:before.y}});
 a.equal(D.records(F.migrate(s))[0].turn,2);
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

test('grove placements save during active water sharing or leaf cover without changing water',()=>{
 const Q=require('../../app/src/main/assets/web/stage2-fixtures');
 const S=F.Social,t=type('chime'),gift=name('chime');
 let ready=grove();
 for(const kind of ['straight-path','curved-path','pebble-path']){
  const id=name(kind);
  ready=buy(ready,id,first(ready,id));
 }
 const putOut=s=>F.unstoreObject(s,gift,F.restoreSpot(s,gift));
 const putAway=s=>F.storeObject(s,gift);
 const cases=[
  ['purchase',()=>{},s=>{
   const id=D.nextId(s,t);
   F.layout(s,{[id]:first(s,id)},{purchase:true});
  },7],
  ['restore',()=>{},putOut,0],
  ['move and mirror',putOut,s=>{
   const item=D.records(s).find(p=>p.id===gift);
   F.layout(s,{[gift]:{...item,flip:!item.flip}});
  },0],
  ['store',putOut,putAway,0],
  ['move the original grove basin',()=>{},s=>F.layout(s,{[F.BambooGrove.SPRING.id]:{x:1.51,y:-1.7,flip:true}}),0],
  ['store the original grove basin',()=>{},s=>F.storeObject(s,F.BambooGrove.SPRING.id),0]
 ];
 for(const [action,setup,edit,cost] of cases)for(const mode of ['A04','CANOPY']){
  const s=F.clone(ready);setup(s);
  s.worldTick=300;Object.assign(s.weather,{kind:'sun',wind:10});s.climate.L=75;
  for(const z of s.patches)z.S=z.W=0;
  const canopy=mode==='CANOPY',p=s.individuals[0],other=Q.pet(s,'decor-test-friend',canopy?'neolbi':'superbum',.62,.63);
  Object.assign(p,{x:.51,y:.65,B:canopy?60:20,energy:75,nutrition:60});
  if(!canopy)S.credit(other,20,'rain');
  s.individuals.push(other);S.prepare(s);
  a.equal(s.social.sessions[0]?.type,mode);
  F.valid(s);
  const water=F.totalWater(s),saved=F.transaction(s,edit,()=>true);
  a.equal(saved.layoutRevision,s.layoutRevision+1,action);
  a.equal(saved.social.sessions.length,0,action);
  a.equal(F.totalWater(saved),water,action);
  a.deepEqual(saved.individuals.map(p=>p.sources),s.individuals.map(p=>p.sources),action);
  a.equal(saved.sunlight.balance,s.sunlight.balance-cost,action);
  F.valid(F.migrate(saved));
  a.equal(s.social.sessions[0]?.type,mode,'transaction leaves the previous state untouched');
 }
});
