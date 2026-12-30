const {test}=require('node:test');
const a=require('node:assert/strict');
const fs=require('node:fs');
const web=__dirname+'/../../app/src/main/assets/web/';
require(web+'compact-regions');
const F=require(web+'engine'),A=require(web+'admin'),G=require(web+'silvergrass'),D=require(web+'bamboo-decor');
const W=F.World,B=F.BambooGrove,L=F.Litter;
function opened(season=2){
 const s=F.create(333,18);
 s.started=true;s.environment.tutorialDone=true;s.worldTick=14475;s.sunlight.balance=521;
 for(const id of W.ADMIN_AREAS)A.run(F,s,'area',id,true);
 A.run(F,s,'season',season);
 F.valid(s);
 return s;
}
test('game and wallpaper load the compact map before constructing the world',()=>{
 for(const file of ['index.html','wallpaper.html']){
  const html=fs.readFileSync(web+file,'utf8');
  a.match(html,/src="compact-regions.js".*src="world.js"/s);
 }
 const s=opened();
 a.equal(s.world.compactRegions,1);
 a.equal(W.viewBounds(s).y0,-1.71);
 a.equal(W.viewBounds(s).y1,4.30);
 a.equal(B.trunks(s).length,32);
 a.equal(new Set(B.trunks(s).map(q=>q.i)).size,32);
 a.ok(B.trunks(s).every(q=>B.inside(q.o)));
 a.ok(B.shootList().every(q=>W.inside(s,q,W.accessTravel(s))));
 a.ok(B.benchSites(s).every(q=>B.inside(q)&&!q.stored));
 const grass=F.WildPlants.list(s,'grass');
 a.equal(grass.filter(p=>p.y>W.SOUTH_STREAM.end).length,105);
 a.equal(grass.filter(p=>p.y<=W.SOUTH_STREAM.end).length,14);
 a.ok(G.meadowAnchors(false).every(q=>q.y<W.SOUTH_SCROLL_END));
 for(const p of [W.meadowRuin(s),...Object.values(s.world.fortressRuins)])a.ok(W.inside(s,p,W.MEADOW_BAND));
});
test('thinning keeps all six aging culms and a transplanted root across repeated loads',()=>{
 let s=opened();
 a.equal(B.trunks(s).filter(q=>q.o.a==='bamboo-single.webp').length,6);
 a.ok(!B.trunks(s).some(q=>q.i===44));
 s.version='1.3.275';
 const moved={x:.45,y:-1.45,age:B.CYCLE.GROW};
 s.world.bambooRegrowth={44:{...moved}};
 for(let i=0;i<2;i++){
  s=F.migrate(JSON.parse(JSON.stringify(s)));
  F.valid(s);
  a.deepEqual(s.world.bambooRegrowth[44],moved);
  a.equal(B.trunks(s).length,33);
  a.deepEqual(B.stems(s).filter(o=>o.id===44).map(o=>[o.x,o.y]),[[moved.x,moved.y]]);
  a.equal(F.WildPlants.list(s,'bamboo').filter(q=>q.id==='44').length,1);
 }
});
test('stick insects randomly choose exposed green culms, including sparse sites, then stay through reload',()=>{
 const L=F.BambooLife,base=opened(),open=L.stickOpen(base,()=>F.bambooFootprints(base));
 const seen=new Set();
 function spawn(seed){
  const s=structuredClone(base);
  s.seed=seed;
  s.worldTick=Math.ceil(s.worldTick/L.STICK.TRY)*L.STICK.TRY;
  L.step(s,()=>F.bambooFootprints(s),()=>{},()=>F.bambooFootprints(s));
  return s;
 }
 for(let seed=1;seed<=96;seed++){
  const s=spawn(seed),q=L.sticks(s)[0];
  if(!q)continue;
  a.ok(open.some(o=>o.id===q.stem));
  a.equal(L.sticks(spawn(seed))[0].stem,q.stem);
  seen.add(q.stem);
  const saved=F.migrate(JSON.parse(JSON.stringify(s)));
  saved.worldTick+=L.STICK.TRY;
  L.step(saved,()=>F.bambooFootprints(saved),()=>{},()=>F.bambooFootprints(saved));
  a.equal(L.sticks(saved).find(r=>r.id===q.id)?.stem,q.stem);
  F.valid(saved);
 }
 a.ok(seen.size>=4);
 a.ok(open.some(o=>seen.has(o.id)&&B.density(o.x,o.y)<.5));
 a.ok(open.some(o=>seen.has(o.id)&&o.y>B.ENTRY_END));
});
test('upgrade keeps player plant IDs, grass, stored decor, visits, and the waterway across two loads',()=>{
 const s=opened(),w=s.world;
 delete w.compactRegions;s.version='1.3.272';
 const channel=structuredClone(w.waterway);
 s.wornGrass=[[500,-5040,1,1],[1500,7600,2,1]];
 s.wornGrassTick=s.worldTick;
 Object.assign(s.shelters.facilities[0],{x:2.76,y:-3.11});
 w.bambooRegrowth={409:{x:.45,y:-3.11,age:70}};
 w.bambooBenches[1].y=-2.81;
 w.bambooFerns[0].y=-3.24;
 w.silvergrassPlants=[{id:'silvergrass-1',x:.62,y:4.9,growthStart:12}];
 w.fortressRuins['fortress-steps'].y=4.57;
 const d=D.state(s,'meadow');
 d.items.push({id:D.GRAVEL+'-1',x:.75,y:4.68,turn:0,flip:false,stored:true});
 s.individuals[0].stroll={x:1.60,y:4.49,windMeadow:1,since:14475,deadline:14600,linger:12};
 const migrated=F.migrate(s);
 F.valid(migrated);
 const m=migrated.world;
 a.equal(m.compactRegions,1);
 a.equal(migrated.shelters.facilities[0].y,-1.48);
 a.equal(migrated.wornGrass[0][1],Math.round(W.layout.mapY(-3.15)*1600));
 a.equal(migrated.wornGrass[1][1],Math.round(W.layout.mapY(4.75)*1600));
 a.equal(m.bambooRegrowth[409].age,70);
 a.ok(B.trunks(migrated).some(q=>q.i===409&&B.inside(q.o)));
 a.equal(m.bambooBenches[1].y,W.layout.mapY(-2.81));
 a.equal(m.fortressRuins['fortress-steps'].y,4.085);
 a.ok(W.inside(migrated,m.silvergrassPlants[0],W.MEADOW_BAND));
 a.ok(W.inside(migrated,m.meadowDecor.items.at(-1),W.MEADOW_BAND));
 a.deepEqual(m.waterway.points,channel.points);
 a.equal(m.waterway.objects.length,channel.objects.length);
 for(const [i,q] of channel.objects.entries()){
  const point=m.waterway.objects[i];
  a.equal(point.id,q.id);a.ok(Math.hypot(q.x-point.x,q.y-point.y)<1e-9);
 }
 a.equal(w.bambooRegrowth[409].y,-3.11);
 const again=F.migrate(migrated);
 a.deepEqual(again.world.bambooRegrowth,m.bambooRegrowth);
 a.deepEqual(again.world.meadowDecor,m.meadowDecor);
});
test('compressed litter cells round trip, and bamboo still produces compost',()=>{
 const s=opened();
 for(const y of [-1.52,-1.3,-.82,-.55,3.14,3.81,4.13]){
  const p={x:1.36,y},i=L.sectorOf(p,s);
  a.ok(W.inside(s,p,L.bounds(i,s)));
 }
 s.weather.wind=32;s.weather.wind_dir=0;s.objects.arrivedToday=s.objects.dayQuota;
 let pile;
 for(let i=0;i<1050&&!pile;i++){
  s.worldTick++;L.step(s);
  pile=L.piles(s).find(q=>q.kind==='bamboo');
 }
 a.ok(pile);a.equal(pile.O,5);
 s.worldTick=pile.born+45;L.step(s);
 a.ok(pile.U>0);
});
test('seasonal simulation survives a save/reload at both new boundaries',()=>{
 for(let season=0;season<4;season++){
  const s=opened(season);
  for(let i=0;i<35;i++)F.step(s);
  F.valid(s);F.valid(F.migrate(s));
 }
});
test('the 32 compact roots use twelve paintings, and all new perches follow real pixels',async()=>{
 const C=require('@napi-rs/canvas'),s=opened(),roots=B.trunks(s);
 const distinct=()=>[...new Set(B.trunks(s).map(({o})=>o.a))].sort();
 a.equal(roots.length,32);a.equal(distinct().length,12);
 const after=F.migrate(F.clone(s));
 a.deepEqual(B.trunks(after).map(q=>[q.i,q.o.a]),roots.map(q=>[q.i,q.o.a]));
 for(const [name,v] of Object.entries(B.VARIANTS)){
  a.equal(roots.filter(q=>q.o.a===name).length,2);
  const image=await C.loadImage(web+'assets/forest/regions/bamboo-grove/sprites/'+name);
  const ctx=C.createCanvas(image.width,image.height).getContext('2d');ctx.drawImage(image,0,0);
  a.equal(image.width/image.height,v.ratio);
  for(let i=0;i<=30;i++){
   const q=F.BambooLife.stickPoint({x:.5,y:1,w:1,h:1,a:name},i/30);
   const patch=ctx.getImageData(Math.round(q.x*image.width)-1,Math.round(q.y*image.height)-1,3,3).data;
   a.ok(patch.some((n,k)=>k%4===3&&n>140),name+' step '+i);
  }
 }
});
test('fallen bamboo offers on-site material, then decays without creating stored items',()=>{
 const cards=require(web+'object-cards'),s=opened(),cycle=B.cycleOf(s);
 const stem=B.trunks(s).find(q=>q.o.a==='bamboo-single.webp');
 cycle.dry.push(stem.i);B.fallDryCulm(s,stem.i);
 const id='bamboo-log-'+stem.i;
 a.equal(F.signUsable(s,id),true);
 a.match(cards.render(s,id),/마른 대 더미 최대 2개/);
 a.doesNotMatch(cards.render(s,id),/move-leaf-pile/);
 a.throws(()=>F.moveNatural(s,id,{x:.81,y:.5}));
 a.throws(()=>L.movePile(s,id,{x:.81,y:.5}));
 a.throws(()=>F.FieldCraft.store(s,id));
 const total=F.FieldCraft.items(s).length;
 const used=F.clone(s);F.FieldCraft.useSites(used,[id]);
 a.match(cards.render(used,id),/이미 조합/);
 s.worldTick+=B.CYCLE.ROT/2;
 a.equal(F.signUsable(s,id),false);
 a.match(cards.render(s,id),/시기가 지났/);
 s.worldTick+=B.CYCLE.ROT/2;B.cycleStep(s,()=>F.bambooFootprints(s));
 a.equal(B.log(s,id),null);a.equal(F.FieldCraft.items(s).length,total);F.valid(s);
});

test('shop lists the three unlocked saplings, charges once on planting and keeps grasses out',()=>{
 const src=fs.readFileSync(web+'forest-app.js','utf8'),chunk=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)));
 const s=opened(1);
 const shop=require('node:vm').runInNewContext([
  chunk('const EDIT_REGIONS=', 'function layoutRegion('),
  chunk('function streamCrossingCount(', 'function shopRow('),
  '({shopProducts,shopPrice,shopAvailability})'
 ].join('\n'),{F,state:s,storySession:false,guestKit:false,fieldUI:{sale:()=>false},
  ForestCreekNeighbors:require(web+'creek-neighbors'),ForestWaterway:require(web+'waterway')});
 const products=shop.shopProducts();
 a.ok(!products.some(p=>['silvergrass','bamboo-fern','bamboo-decor-young-bamboo'].includes(p.type)));
 for(const [type,price] of [['zelkova',16],['cherry',18],['willow',20]]){
  const p=products.find(q=>q.type===type);
  a.ok(p?.id,type);a.equal(shop.shopAvailability(p),'');a.equal(shop.shopPrice(p),price);
  const balance=F.Sunlight.balance(s),point=F.Trees.candidates(s,type).find(t=>{
   try{F.validateLayout(s,{[p.id]:t});return true;}catch{return false;}
  });
  a.ok(point,type);a.equal(F.Sunlight.balance(s),balance);
  const v=F.migrate(F.transaction(s,n=>F.layout(n,{[p.id]:point},{purchase:true}),()=>true));
  a.equal(F.Sunlight.balance(v),balance-price);
  a.equal(F.Trees.active(v).find(t=>t.id===p.id).growthAge,0);
  a.equal(F.Trees.count(v,type),p.count+1);
 }
 const initial=F.firstGarden(0,{discovery:true});
 a.ok(!F.Trees.shop(initial).some(q=>q.type==='willow'));
});

test('select dry grass above the meadow boundary and divide without shifting the other tufts',()=>{
 const s=opened(1),P=F.WildPlants,before=P.list(s,'grass');
 const parent=before.find(q=>q.y<W.SOUTH_STREAM.end&&!q.reason);
 a.ok(parent);a.ok(!W.inStream(s,parent));
 const cal=F.Environment.calendar(s),end=W.SOUTH_SCROLL_END,pools=F.MeadowPuddles.active(s);
 const blocks=G.obstructions(s),arch=W.meadowRuin(s);
 const roots=G.withReplanted(G.layout(G.meadowAnchors(false),cal.year,s.world.silvergrassWind,end),s,cal);
 const rendered=G.partForTrail(s,G.renderedTufts(roots,cal,pools,blocks,G.active(s),end),blocks,arch);
 const visible=rendered.filter(p=>p.style.opacity>0&&!(p.y<W.SOUTH_STREAM.end&&W.inStream(s,p)));
 a.equal(before.length,visible.length);
 for(const p of visible)a.ok(before.some(q=>p.x===q.x&&p.y===q.y));
 const point={x:.1,y:3.3};
 const v=F.migrate(F.transaction(s,n=>P.place(n,parent.key,point,true),()=>true));
 const after=P.list(v,'grass');
 a.equal(after.length,before.length+1);
 for(const p of before)a.ok(after.some(q=>p.key===q.key&&p.x===q.x&&p.y===q.y));
 const child=after.find(q=>q.x===point.x&&q.y===point.y);
 a.ok(child&&!child.wild);
 const cut=F.transaction(v,n=>P.cut(n,child),()=>true);
 a.equal(P.list(cut,'grass').length,before.length);
});

test('small clumps can be moved and cleared without a duplicate on reload',()=>{
 const s=opened(1),P=F.WildPlants,all=P.list(s,'herb');
 a.equal(new Set(all.map(p=>p.key)).size,all.length);
 for(const prefix of ['path','field','shore','edge','grove']){
  const q=all.find(p=>p.id.startsWith(prefix+'-'));a.ok(q,prefix);
  const pos=prefix==='grove'?{x:.70873,y:-.547}:{x:.16,y:1.285};
  const v=F.migrate(F.transaction(s,n=>P.place(n,q.key,pos),()=>true));
  const matches=P.list(v,'herb').filter(p=>p.key===q.key);
  a.equal(matches.length,1);a.equal(matches[0].x,pos.x);a.equal(matches[0].y,pos.y);
  const cut=F.migrate(F.transaction(v,n=>P.cut(n,matches[0]),()=>true));
  a.ok(!P.list(cut,'herb').some(p=>p.key===q.key));
 }
});

test('silvergrass can be divided at the left edge and replanted beside the stream with live obstacles enforced',()=>{
 const s=opened(1),P=F.WildPlants;
 const parent=P.list(s,'grass').find(p=>!p.reason),edge={x:-.17,y:3.5},bank={x:.5,y:2.95};
 const split=F.migrate(F.transaction(s,n=>P.place(n,parent.key,edge,true),()=>true));
 const child=P.list(split,'grass').find(p=>!p.wild&&p.x===edge.x&&p.y===edge.y);
 a.ok(child);
 const moved=F.migrate(F.transaction(split,n=>P.place(n,child.key,bank),()=>true));
 a.ok(P.list(moved,'grass').some(q=>q.key===child.key&&q.x===bank.x&&q.y===bank.y));
 a.throws(()=>F.previewSilvergrass(s,{x:-.4,y:3.5}),/들판/);
 a.throws(()=>F.previewSilvergrass(s,W.meadowRuin(s)),/고성/);
 a.throws(()=>F.previewSilvergrass(s,F.MeadowPuddles.active(s)[0]),/웅덩이/);
 s.world.meadowRuin={...W.MEADOW_RUIN,stored:true};
 a.doesNotThrow(()=>G.preview(s,W.MEADOW_RUIN));
});

function plantingGarden(){
 const s=F.create(0,341);
 s.worldTick=4800;s.started=true;s.environment.tutorialDone=true;s.sunlight.balance=2000;
 for(const id of W.ADMIN_AREAS)A.run(F,s,'area',id,true);
 return s;
}
const plantEdit=(s,fn)=>F.transaction(s,fn,()=>true);
test('all three fern origins transplant and divide on lake soil, never in the lake',()=>{
 const s=plantingGarden(),P=F.WildPlants;
 for(const [kind,point] of [['wood',{x:2.25,y:-.06}],['south',{x:3.14,y:.60}],['fern',{x:2.25,y:1.15}]]){
  const q=P.list(s,kind).find(p=>!p.reason&&p.name.includes('고사리'));
  for(const divide of [true,false]){
   a.throws(()=>plantEdit(s,n=>P.place(n,q.key,{x:W.LAKE.cx,y:W.LAKE.cy},divide)));
   const v=F.migrate(plantEdit(s,n=>P.place(n,q.key,point,divide)));F.valid(v);
   const r=P.list(v,kind).find(t=>F.Space.distance(t,point)===0);
   a.equal(r.name,q.name);a.equal(r.stage,divide?1:q.stage);
   a.equal(r.key===q.key,!divide);
  }
 }
 const other=P.list(s,'south').find(q=>q.name==='세잎클로버');
 a.throws(()=>plantEdit(s,n=>P.place(n,other.key,{x:3.14,y:.60})));
 A.run(F,s,'area','lakeshore',false);
 a.throws(()=>plantEdit(s,n=>P.place(n,P.list(n,'wood')[0].key,{x:3.14,y:.60})));
});
test('120 occupied slots allow wild and mixed stand moves while limiting actual new grass',()=>{
 const s=plantingGarden(),P=F.WildPlants,cal=F.Environment.calendar(s);
 a.equal(G.LIMIT,120);
 for(let i=0;i<120;i++)G.place(s,{x:1.9+i%12*.10,y:3.16+Math.floor(i/12)*.10},cal);
 const q=P.list(s,'grass').find(t=>t.wild&&!t.reason),p={x:.35,y:3.75};
 a.throws(()=>plantEdit(s,n=>P.place(n,q.key,p,true)),/120포기/);
 const t=plantEdit(s,n=>P.place(n,q.key,p));
 const moved=P.list(t,'grass').find(r=>F.Space.distance(r,p)===0);
 a.equal(moved.start,q.start);a.ok(!P.list(t,'grass').some(r=>r.key===q.key));
 const u=F.migrate(plantEdit(t,n=>P.place(n,moved.key,{x:.1,y:3.75})));
 const roots=P.list(u,'grass'),first=roots.find(r=>r.key===moved.key),wild=roots.find(r=>r.id==='1377');
 const v=F.migrate(plantEdit(u,n=>P.moveStand(n,[first,wild],{x:.6,y:3.85})));F.valid(v);
 a.equal(G.plants(v).length,122);
 a.equal(G.plants(v).find(r=>r.id===moved.id).x,.6);
 a.equal(G.plants(v).at(-1).growthStart,wild.start);
 a.throws(()=>F.previewSilvergrass(v,p),/120포기/);
 a.equal(s.sunlight.balance,v.sunlight.balance);
});
test('moving a thatched shelter lowers the front clump and regrows the rear one once after reload',()=>{
 const s=plantingGarden(),id=D.ROOF+'-1',P=F.WildPlants,x=.35,y=3.75;
 let u=plantEdit(s,n=>F.layout(n,{[id]:{x:2.35,y:3.53}},{purchase:true}));
 for(const site of [{x:x-.08,y:y+.025},{x:x+.08,y:y-.025}]){
  const q=P.list(u,'grass').find(q=>q.wild&&!q.reason);
  u=plantEdit(u,n=>P.place(n,q.key,site));
 }
 const before=F.clone(u);
 a.throws(()=>F.transaction(u,n=>F.layout(n,{[id]:{x,y}}),()=>false),/저장/);
 a.deepEqual(u,before);
 const v=F.migrate(plantEdit(u,n=>F.layout(n,{[id]:{x,y}})));F.valid(v);
 const [front,rear]=G.plants(v),blocks=G.obstructions(v);
 a.deepEqual(front,G.plants(u)[0]);
 const tuft=G.renderedTufts([],F.Environment.calendar(v),[],blocks,G.active(v),W.SOUTH_SCROLL_END).find(t=>t.id===front.id);
 a.ok(tuft.front&&tuft.low&&tuft.style.height<1);
 a.ok(rear.due>=v.worldTick+G.REGROW_DELAY);
 a.equal(G.contact(rear,blocks),null);
 a.ok(!P.list(v,'grass').some(q=>q.id===rear.id));
 v.worldTick=rear.due;
 const again=F.migrate(v);F.valid(again);
 a.equal(P.list(again,'grass').filter(q=>q.id===rear.id).length,1);
 a.equal(G.plants(again).length,2);
});

test('old grass plots can add the 31st and 120th clumps, reuse gaps, and reject invalid IDs',()=>{
 const s=plantingGarden(),P=F.WildPlants,cal=F.Environment.calendar(s);
 const point=i=>({x:1.9+i%12*.10,y:3.16+Math.floor(i/12)*.10});
 for(let i=0;i<30;i++)G.place(s,point(i),cal);
 const old=F.migrate(F.clone(s)),first=P.list(old,'grass').find(q=>q.wild&&!q.reason);
 const t=F.migrate(plantEdit(old,n=>P.place(n,first.key,{x:.35,y:3.75},true)));
 a.equal(G.plants(t).at(-1).id,'silvergrass-31');
 for(let i=31;i<119;i++)G.place(t,point(i),cal);
 const other=P.list(t,'grass').find(q=>q.wild&&!q.reason);
 const v=F.migrate(plantEdit(t,n=>P.place(n,other.key,{x:.5,y:2.65},true)));
 a.equal(G.plants(v).at(-1).id,'silvergrass-120');
 a.deepEqual(G.plants(v).slice(0,30),G.plants(s));
 a.throws(()=>G.place(v,point(30),cal),/120포기/);
 for(const id of ['silvergrass-121','silvergrass-0','silvergrass-031']){
  const bad=F.clone(v);G.plants(bad).at(-1).id=id;
  a.throws(()=>G.validate(bad),/억새/);
 }
 const cut=P.list(v,'grass').find(q=>q.id==='silvergrass-31');
 const reused=plantEdit(v,n=>P.cut(n,cut));
 G.place(reused,point(30),cal);F.valid(reused);
 a.equal(G.plants(reused).at(-1).id,'silvergrass-31');
});
test('the mixed meadow follows the far bank and keeps water, the near bank and closed areas off limits',()=>{
 const s=plantingGarden(),P=F.WildPlants,bank={x:.75,y:2.56},near={x:.75,y:2.25},water={x:.75,y:2.36};
 a.ok(!W.inStream(s,near)&&W.inStream(s,water));
 a.throws(()=>F.previewSilvergrass(s,near),/건너/);
 a.throws(()=>F.previewSilvergrass(s,water),/시냇물/);
 const q=P.list(s,'grass').find(t=>!t.reason);
 const u=plantEdit(s,n=>P.place(n,q.key,bank,true));
 const t=F.migrate(u);
 a.ok(P.list(t,'grass').some(r=>F.Space.distance(r,bank)===0));
 const custom=F.clone(s);
 custom.world.waterway=require(web+'waterway').normalise({bank:'outer'});
 a.ok(!W.inStream(custom,bank));a.throws(()=>F.previewSilvergrass(custom,bank),/건너/);
 for(const name of ['세잎클로버','사초','남쪽 숲 고사리']){
  const plant=P.list(t,'south').find(q=>q.name===name&&!q.reason),p={x:2,y:3.13};
  a.throws(()=>plantEdit(t,n=>P.place(n,plant.key,bank)));
  for(const divide of [false,true]){
   const v=F.migrate(plantEdit(t,n=>P.place(n,plant.key,p,divide)));F.valid(v);
   a.ok(P.list(v,'south').some(q=>q.name===name&&F.Space.distance(q,p)===0));
   a.throws(()=>F.previewSilvergrass(v,p),/식물/);
  }
 }
 for(const type of ['cherry','zelkova']){
  const tree=P.list(t,'tree').find(q=>q.id.startsWith(type));
  const v=F.migrate(plantEdit(t,n=>P.place(n,tree.key,{x:2.25,y:3.13})));
  a.equal(P.list(v,'tree').find(r=>r.id===tree.id).y,3.13);
 }
 A.run(F,t,'area','meadow',false);
 a.throws(()=>F.previewSilvergrass(t,bank),/열어/);
 a.equal(G.active(t).length,0);
});
test('bamboo, shoots, grove herbs and moss ferns share the moss edge but keep the connector open',()=>{
 const s=plantingGarden(),P=F.WildPlants;B.spawnShoots(s);
 const edge={x:.36,y:-.24},path={x:W.bambooConnectorX(-.26),y:-.26};
 const fern=P.list(s,'wood').find(q=>!q.reason);
 const v=plantEdit(s,n=>P.place(n,fern.key,{x:.25,y:-.24}));
 for(const kind of ['bamboo','shoot','herb']){
  const q=P.list(v,kind).find(q=>kind==='herb'?q.id.startsWith('grove-'):kind==='shoot'||!q.reason);
  for(const divide of kind==='bamboo'?[false,true]:[false]){
   const t=F.migrate(plantEdit(v,n=>P.place(n,q.key,edge,divide)));F.valid(t);
   a.ok(P.list(t,kind).some(q=>F.Space.distance(q,edge)<1e-6));
   a.ok(P.list(t,'wood').some(q=>q.key===fern.key&&q.x===.25));
  }
  for(const p of [path,{x:.36,y:.32},{x:.25,y:-.24}])a.throws(()=>plantEdit(v,n=>P.place(n,q.key,p)));
 }
 a.ok(!B.inside(edge));
 A.run(F,v,'area','lower',false);
 a.equal(P.list(v,'bamboo').length,0);
});
test('both hand-planted edges accept whole stands and preserve their offsets across a reload',()=>{
 const s=plantingGarden(),P=F.WildPlants;
 for(const [kind,id,x,y] of [['grass','2',.58,2.56],['bamboo','361',.32,-.18]]){
  const roots=P.list(s,kind),first=roots.find(q=>q.id===id),group=P.stand(roots,first,.30);
  a.ok(group.length>=2);
  const v=F.migrate(plantEdit(s,n=>P.moveStand(n,group,{x,y})));F.valid(v);
  const rows=P.list(v,kind);
  for(const q of group)a.ok(rows.some(r=>F.Space.distance(r,{x:x+q.x-first.x,y:y+q.y-first.y})<1e-6));
 }
});
