const {test}=require('node:test'),a=require('node:assert/strict'),F=require('../../app/src/main/assets/web/engine'),L=require('../../app/src/main/assets/web/litter.js'),O=F.Objects;
const game=(seed=24)=>{const s=F.create(0,seed);s.started=true;s.environment.tutorialDone=true;s.recruitment.nextAttempt=1e9;return s;};
const near=(x,y,t=1e-6)=>a.ok(Math.abs(x-y)<t,`${x} != ${y}`);
function legacy(seed){const s=game(seed);for(let i=0;i<50;i++)F.step(s);delete s.objects.litter;delete s.rng.litter;const z=O.patch(s,'litter');z.O=70;z.U=30;return F.migrate(JSON.parse(JSON.stringify(s)));}
const balance=(s,base)=>O.storedLeaf(s)+s.objects.ledger.absorbed+(s.objects.ledger.soil||0)-s.objects.ledger.leafInput-base;

test('ECO24-N03 new game: three real loose leaves on the ground, compost 10 on the old spot, no pile yet',()=>{const s=game();a.equal(L.leaves(s).length,3);a.equal(L.piles(s).length,0);a.equal(O.patch(s,'litter').O,0);a.equal(O.patch(s,'litter').U,10);a.equal(L.floor(s),3);F.valid(s);});

test('ECO24-L01/L03/L05 over three game days leaves fall one at a time, five in a sector become one pile, conservation holds',()=>{
 for(const seed of [1,2,3]){const s=game(seed),base=O.storedLeaf(s);let first=null;
  for(let t=0;t<3600;t++){F.step(s);if(first===null&&L.piles(s).length)first=s.worldTick;if(t%600===0)F.valid(s);}
  near(balance(s,base),0);a.ok(s.objects.litter.fallen>=55&&s.objects.litter.fallen<=81,'fallen '+s.objects.litter.fallen);// 0.8.0: spring, 27 a day (45 x0.6)
  a.ok(first!==null&&first<2400,'first pile '+first);
  for(let i=0;i<L.COLS*L.ROWS;i++){a.ok(L.piles(s).filter(p=>p.sector===i).length<=1);if(!L.piles(s).some(p=>p.sector===i))a.ok(L.leaves(s).filter(l=>l.sector===i).length<5);}
  for(const l of L.leaves(s))a.equal(L.sectorOf(l),l.sector);F.valid(s);}
});

test('ECO24-N01/P0-1 loose leaves never decompose; piles and the old spot do, and compost above the cap soaks into the soil',()=>{
 const s=game();s.objects.arrivedToday=s.objects.dayQuota;s.objects.litter.piles.push({id:'pile:50',sector:6,x:.5,y:.55,O:12,U:0,S:50,cap:100,W:0,playBoostUntil:0,born:0});
 const loose=L.leaves(s).map(l=>({...l})),base=O.storedLeaf(s);for(let t=0;t<600;t++){s.worldTick++;O.resources(s);}
 a.deepEqual(L.leaves(s),loose);const p=L.pile(s,'pile:50');a.ok(p.O<12&&p.U>0);near(p.O+p.U,12);near(balance(s,base),0);
 const t=game();t.objects.arrivedToday=t.objects.dayQuota;O.patch(t,'litter').U=100;t.objects.litter.piles.push({id:'pile:51',sector:6,x:.5,y:.55,O:12,U:0,S:50,cap:100,W:0,playBoostUntil:0,born:0});
 const tb=O.storedLeaf(t);for(let k=0;k<600;k++){t.worldTick++;O.resources(t);}a.ok(L.pile(t,'pile:51').O<12,'decomposition continues with full compost');a.ok(L.compost(t)<=O.capacity(t,'litter')+1e-9);a.ok(t.objects.ledger.soil>0);near(balance(t,tb),0);F.valid(t);
});

test('ECO24-N03/P0-2 old save: raw leaves move into three real piles (no leaf created or lost), the rest stays on the old spot, and leaves fall again within two minutes',()=>{
 for(const seed of [1,2,3,4]){const s=legacy(seed),m=s.objects.litter.migration;a.equal(m.from,70);a.equal(m.moved,36);a.equal(m.kept,34);a.equal(L.piles(s).length,3);for(const p of L.piles(s)){a.equal(p.O,12);a.equal(p.U,0);}
  a.equal(O.patch(s,'litter').O,34);a.equal(O.patch(s,'litter').U,30);near(O.storedLeaf(s),100);
  const l=s.objects.ledger,base=l.absorbed+(l.soil||0)-l.leafInput;let fall=null;for(let t=0;t<240;t++){F.step(s);if(fall===null&&s.objects.litter.fallen)fall=t+1;}
  a.ok(fall!==null&&fall<=120,'first fall '+fall);near(O.storedLeaf(s)+l.absorbed+(l.soil||0)-l.leafInput-base,100);F.valid(s);
  a.deepEqual(F.migrate(JSON.parse(JSON.stringify(s))).objects.litter,s.objects.litter,'migration runs once');}
});

test('ECO24-A01 friends play with and eat from real piles; carried leaves return to the same pile',()=>{
 const s=game(),p=s.individuals[0];s.objects.litter.piles.push({id:'pile:60',sector:5,x:.42,y:.5,O:8,U:4,S:50,cap:100,W:0,playBoostUntil:0,born:0});F.valid(s);
 a.deepEqual(O.litterSpots(s,'U',p),['pile:60','litter']);const o=O.option(s,p,'pile:60','nutrition','nutrition');a.ok(!o.fail,o.fail);
 const q=O.region(s,'pile:60','litterPlay');Object.assign(p,{x:q.x,y:q.y,mood:40});p.objectTask={object:'pile:60',kind:'litterPlay',reason:'mood',...q,serial:s.objects.nextSession++,since:s.worldTick,remaining:30,grade:2};p.objectNeeds=O.needs(p);p.motion={distance:0,kind:'idle',water:0};p.target='pile:60';
 const before=O.storedLeaf(s);a.ok(O.receive(s,p,[])===false);a.equal(p.carriedLeaf.pile,'pile:60');near(L.pile(s,'pile:60').O,7.5);near(O.storedLeaf(s),before);a.ok(L.pile(s,'pile:60').playBoostUntil>s.worldTick);F.valid(s);
 O.release(s,p);near(L.pile(s,'pile:60').O,8);near(O.storedLeaf(s),before);a.equal(O.reason(s,{...p,motion:{tick:s.worldTick,distance:.02},objectTask:{object:'pile:60',kind:'nutrition',x:0,y:0}}),'낙엽더미로 가고 있어요');
});

test('ECO24-L06 strong wind moves loose leaves only inside the map, piles stay; no leaf is lost',()=>{
 const s=game();s.objects.arrivedToday=s.objects.dayQuota;s.weather.wind=80;s.weather.wind_dir=0;const n=L.leaves(s).length,base=O.storedLeaf(s);
 for(let t=0;t<300;t++){s.worldTick++;s.weather.wind=80;O.resources(s);}a.ok(s.objects.litter.moves>0);a.equal(L.leaves(s).length+L.piles(s).reduce((v,p)=>v+p.O+p.U,0),n);near(balance(s,base),0);F.valid(s);
});

test('saved litter records are validated: a pile above 12 leaves, a duplicate pile in a sector or five loose leaves without a pile are rejected',()=>{
 for(const bad of [s=>s.objects.litter.piles.push({id:'pile:70',sector:1,x:.3,y:.3,O:13,U:0,S:0,cap:100,W:0,playBoostUntil:0,born:0}),
  s=>{for(const id of [71,72])s.objects.litter.piles.push({id:'pile:'+id,sector:2,x:.5,y:.3,O:5,U:0,S:0,cap:100,W:0,playBoostUntil:0,born:0});},
  s=>{for(let i=0;i<5;i++)s.objects.litter.leaves.push({id:100+i,sector:7,x:.88,y:.45,rot:0,moved:0});}]){const s=game();bad(s);a.throws(()=>F.valid(s));}
});

test('all seven species can feed at a crowded compost edge, without distant feeding or full-body play',()=>{
 for(const [species] of F.SPECIES){
  let s=game(16),p=s.individuals[0];s.worldTick=200;s.weather.remaining=200;
  Object.assign(p,{species,x:.22,y:.65,xp:115,visualStage:3,B:55,nutrition:24,energy:80});
  O.patch(s,'litter').U=0;
  const pile={id:'pile:60',sector:6,x:.55,y:.55,O:5,U:9,W:0,S:0,cap:100,playBoostUntil:0,born:0};
  L.piles(s).push(pile);
  const neighbour={...F.clone(p),id:'at-center',species:'ridley',x:pile.x,y:pile.y,nutrition:65};
  s.individuals.push(neighbour);
  const step=()=>F.step(s,{held:neighbour.id});
  step();a.equal(p.objectTask?.object,pile.id,species);
  a.ok(p.motion.distance>0&&!O.at(s,p));a.equal(s.objects.ledger.absorbed,0);
  a.ok(!O.fits(s,p,pile.id,p.objectTask,'litterPlay'));
  const serial=p.objectTask.serial;
  s=F.migrate(JSON.parse(JSON.stringify(s)));p=s.individuals[0];
  for(let i=0;i<39;i++)step();
  a.ok(O.at(s,p),species);a.equal(p.objectTask.serial,serial,species);a.match(O.reason(s,p),/영양을 얻고/);
  a.ok(p.nutrition>24&&s.objects.ledger.absorbed>0,species);
  a.ok(F.Space.distance(p,neighbour)>=.4*(F.Space.diameter(p)+F.Space.diameter(neighbour)));
  a.ok(!O.fits(s,p,pile.id,{x:pile.x+.3,y:pile.y},'nutrition'));F.valid(s);
 }
});

test('opened shores and trails get the same natural litter with or without Ridley',()=>{
 const s=F.create(0,31);
 s.started=true;F.World.openLake(s);s.worldTick=7199;F.step(s,{visible:false});F.Shelter.discoverSouth(s);
 delete s.world.southWalk;
 require('../../app/src/main/assets/web/admin').run(F,s,'area','lower',true);
 Object.assign(s.weather,{kind:'sun',wind:9,intensity:0,transition:0});
 const ridley=s.individuals[0];
 Object.assign(ridley,{x:3.10,y:.65});
 const northRidley=F.clone(s),without=F.clone(s);
 Object.assign(northRidley.individuals[0],{x:.78,y:-.48});
 Object.assign(without.individuals[0],{species:'maria',x:.43,y:.61});
 const variants=[s,northRidley,without];
 for(let t=7200;t<9600;t++){
  for(const x of variants){
   x.worldTick=t;
   if(t%1200===0)x.objects.arrivedToday=0;
   L.step(x);
  }
 }
 for(const x of variants.slice(1)){
  a.deepEqual(x.objects.litter,s.objects.litter);
  a.equal(x.objects.ledger.leafInput,s.objects.ledger.leafInput);
 }
 const outside=[...L.leaves(without),...L.piles(without)].filter(p=>L.extended(p.sector));
 a.ok(outside.length>0);
 a.ok(outside.every(p=>!F.World.inWater(without,p)));
 a.deepEqual(new Set(outside.map(p=>F.World.regionAt(without,p))),new Set(['lakeshore','north','south','lower']));
 const fallen=without.objects.litter.fallen;
 for(let t=0;t<1200*12;t++){
  if(t%1200===0)without.objects.arrivedToday=0;
  without.worldTick++;
  L.step(without);
 }
 a.ok(without.objects.litter.fallen>fallen+30,'decomposing piles keep room for later falls');
 a.ok(L.floor(without)<=L.cap(without)+1e-8);
});

test('autumn wind deposits a loose leaf in a real rock wake while preserving the leaf budget',()=>{
 const s=game(),point={x:.78691,y:1.66363};
 s.worldTick=7290;
 F.World.openLake(s);F.Shelter.discoverSouth(s);
 F.layout(s,{rock:{x:.69027,y:1.71372}});
 s.objects.litter.leaves=[];s.objects.litter.piles=[];
 L.land(s,L.sectorOf(point),point);
 const [leaf]=L.leaves(s);
 leaf.id=833;s.objects.litter.nextLeaf=834;s.objects.arrivedToday=s.objects.dayQuota;
 Object.assign(s.weather,{kind:'sun',wind:45,wind_dir:3*Math.PI/2,transition:0});
 s.rng.litter=1;
 const bare=F.clone(s);F.storeObject(bare,'rock');
 const before=O.storedLeaf(s),quota=s.objects.arrivedToday;
 L.step(s);L.step(bare);
 const [carried]=L.leaves(s);
 a.equal(carried.id,leaf.id);
 a.ok(carried.y<point.y&&F.Space.distance(carried,point)<.23);
 a.ok(F.Space.walkable(s,carried));
 a.deepEqual(carried.drift,point);
 a.deepEqual({x:L.leaves(bare)[0].x,y:L.leaves(bare)[0].y},point);
 near(O.storedLeaf(s),before);
 a.equal(s.objects.arrivedToday,quota);
 F.valid(s);
 F.layout(s,{rock:{x:.72,y:1.76}});
 a.equal(L.leaves(s)[0].drift,undefined);
});

test('1.3.163 다 삭은 더미는 하루 뒤 거름을 낙엽 자리로 보내고 사라진다; 그릇은 열린 땅만큼 넓어진다',()=>{
 const s=game(11);const bed=O.patch(s,'litter');
 // 숲 전체가 담는 낙엽·거름은 열린 땅 수를 따른다(낙엽 자리 하나의 용량은 그대로).
 a.equal(O.litterCap(s),O.capacity(s,'litter')*O.leafScale(s));
 // 낱잎이 다 삭고 거름만 남은 더미.
 const q={x:.41,y:.411};
 s.objects.litter.piles.push({id:'pile:90',sector:L.sectorOf(q),...q,born:0,O:0,U:6,S:50,cap:100,W:0,playBoostUntil:0});
 s.objects.litter.nextPile=91;
 const base=O.storedLeaf(s),bedStart=bed.U;
 F.valid(s);
 let peak=bedStart;
 const run=n=>{for(let i=0;i<n&&L.pile(s,'pile:90');i++){s.objects.arrivedToday=s.objects.dayQuota;F.step(s);peak=Math.max(peak,bed.U);}};
 // 반나절 동안은 그대로 둔다 — 그 사이 윌링키가 도시락을 싸고 친구도 먹으러 올 수 있다.
 run(1100);
 const held=L.pile(s,'pile:90');
 a.ok(held&&held.U>5.9,'하루가 지나기 전에는 거름이 그대로다: '+held?.U);
 // 그 뒤로는 거름이 가까운 낙엽 자리로 흘러가고, 비워진 더미는 사라진다.
 run(5000);
 a.ok(!L.pile(s,'pile:90'),'비워진 더미는 사라진다');
 a.ok(peak>bedStart+2,'낙엽 자리에 거름이 모인다: '+peak+' <- '+bedStart);
 near(balance(s,base),0);
 F.valid(s);
});

test('ordinary drifts keep the moss clearing open and reach both banks without spending extra leaves',()=>{
 const s=game(11),W=F.World,A=require('../../app/src/main/assets/web/admin');
 for(const id of W.ADMIN_AREAS)A.run(F,s,'area',id,true);
 s.sunlight.balance=500;F.placeStreamCrossing(s,{x:1.58,y:2.44});
 const base=O.storedLeaf(s),ledger={...s.objects.ledger};
 let budget=s.objects.dayQuota;
 const line=W.streamGeometry(s).main;
 for(let tick=1;tick<=3600;tick++){
  s.worldTick=tick;
  Object.assign(s.weather,{kind:'cloud',wind:12,transition:0});
  O.resources(s);
  if(tick%1200===0)budget+=s.objects.dayQuota;
  a.ok(s.objects.arrivedToday<=s.objects.dayQuota);
 }
 const sites=L.piles(s).filter(p=>!p.kind);
 const far=p=>p.y>line.reduce((a,b)=>Math.abs(b.x-p.x)<Math.abs(a.x-p.x)?b:a).y;
 const moss=sites.filter(p=>W.regionAt(s,p)==='forest'),south=sites.filter(p=>W.regionAt(s,p)==='south');
 a.ok(moss.length>0&&moss.length<=10);
 a.ok(south.length>moss.length&&south.some(far)&&south.some(p=>!far(p)));
 a.ok(sites.every(p=>!W.inWater(s,p)&&!W.inStream(s,p)&&p.y<W.MEADOW_BAND.y0));
 const natural=[...sites,...L.leaves(s).filter(l=>!l.kind)];
 for(const region of ['lakeshore','north'])a.ok(natural.some(p=>W.regionAt(s,p)===region),region);
 a.ok(sites.every(p=>p.y>W.BAMBOO_BAND.y1-.46));
 const now=s.objects.ledger;
 near(O.storedLeaf(s)-base+now.absorbed-ledger.absorbed+(now.soil||0)-(ledger.soil||0),now.leafInput-ledger.leafInput);
 a.ok(s.objects.litter.fallen<=budget);
 L.validate(s);
});

test('masked habitats receive no new drifts and old ground records are preserved on load',()=>{
 const s=game(7),A=require('../../app/src/main/assets/web/admin');
 for(const id of F.World.ADMIN_AREAS)A.run(F,s,'area',id,true);
 for(const id of ['lower','creek'])A.run(F,s,'area',id,false);
 for(let t=1;t<=1700;t++){
  s.worldTick=t;Object.assign(s.weather,{kind:'sun',wind:9,transition:0});
  O.resources(s);
 }
 const points=[...L.leaves(s),...L.piles(s)];
 a.ok(points.some(p=>F.World.regionAt(s,p)==='south'));
 a.ok(points.every(p=>F.World.areaContains(s,p)&&F.World.inside(s,p,F.World.accessTravel(s))));
 const copy=F.migrate(JSON.parse(JSON.stringify(s)),0);
 a.deepEqual(copy.objects.litter,s.objects.litter);
});

test('a saved pile in an adjacent bookkeeping sector keeps its own capacity when topped up',()=>{
 const s=game(5);F.World.openLake(s);
 const st=s.objects.litter;
 st.leaves=[];st.grid=1;
 st.piles=[12,5].map((O,i)=>({id:'pile:'+st.nextPile++,sector:i,x:.035+i*.003,y:.02,O,U:0,S:50,cap:100,W:0,playBoostUntil:0,born:0}));
 L.init(s);
 a.deepEqual(st.piles.map(p=>p.sector),[0,1]);
 a.deepEqual(st.piles.map(p=>L.sectorOf(p,s)),[0,0]);
 // 1.3.255부터 낙엽은 지형 자리(drift)로 떨어져, 난수 11이 이 구역에 닿는다는 전제가 사라졌다.
 // 가득 찬 0번 더미 옆, 장부상 1번 구역에 잎을 직접 내려 같은 것을 확인한다.
 a.equal(L.land(s,1,{x:.04,y:.03}),'pile');
 a.ok(st.piles[0].O<=L.SECTOR&&st.piles[1].O>5);
 L.validate(s);
});

test('moss drifts sit near the planted tree and rock and keep the central path clear',()=>{
 const s=game(11),tree={x:.87,y:.94};
 F.layout(s,{[F.Trees.nextId(s,'zelkova')]:tree});
 F.World.openLake(s);
 for(let tick=1;tick<=3600;tick++){
  s.worldTick=tick;
  Object.assign(s.weather,{kind:'cloud',wind:12,transition:0});
  O.resources(s);
 }
 const at=[...L.piles(s),...L.leaves(s)].filter(p=>p.sector<L.COLS*L.ROWS);
 for(const cover of [tree,O.patch(s,'rock')]){
  a.ok(at.some(p=>Math.hypot(p.x-cover.x,(p.y-cover.y)*1.6)<.23));
 }
 a.ok(at.every(q=>((q.x-.5)/.275)**2+((q.y-.54)/.19)**2>=1));
 L.validate(s);
});
