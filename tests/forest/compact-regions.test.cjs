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
 a.equal(F.WildPlants.list(s,'grass').length,105);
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
