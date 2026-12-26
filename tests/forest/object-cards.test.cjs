const {test}=require('node:test'),a=require('node:assert/strict'),F=require('../../app/src/main/assets/web/engine'),C=require('../../app/src/main/assets/web/object-cards');
const metric=(m,id)=>m.metrics.find(x=>x.id===id).value;
test('each spring shows its own inflow and the actual drinking limit',()=>{
 const s=F.create(0,18),O=F.Objects;
 s.started=true;
 F.layout(s,{'spring-2':{x:.98,y:.55}});
 const extra=O.patch(s,'spring-2');
 s.spring.inflow=.15;extra.inflow=.025;extra.water=30;
 const first=C.model(s,'spring'),second=C.model(s,'spring-2');
 a.equal(metric(first,'flow'),'9 / 분');
 a.equal(metric(second,'flow'),'1.5 / 분');
 a.equal(second.metrics.find(x=>x.id==='drink').note,'몸 수분 50까지');
 const p=s.individuals[0],point=O.region(s,'spring-2','drink');
 Object.assign(p,point,{B:49.9,motion:{kind:'idle'},objectTask:{...point,object:'spring-2',kind:'drink',reason:'water'}});
 const requests=[];
 a.ok(O.at(s,p));
 O.receive(s,p,requests);O.grant(requests);
 a.equal(p.B,50);a.equal(p.objectTask.complete,true);
 s.offline={};
 a.equal(metric(C.model(s,'spring-2'),'flow'),'0 / 분');
});
test('a spring with just snow offers hydration even without liquid water',()=>{
 const s=F.create(0,2),O=F.Objects,p=s.individuals[0];
 s.spring.water=0;s.spring.snowWater=10;s.climate.T=25;
 const point=O.region(s,'spring','drink'),requests=[];
 Object.assign(p,point,{B:49.9,motion:{kind:'idle'},objectTask:{...point,object:'spring',kind:'drink'}});
 O.receive(s,p,requests);O.grant(requests);
 a.equal(p.B,50);
 a.ok(s.spring.snowWater<10);
 a.equal(p.motion.springSnow,true);
 const card=C.model(s,'spring');
 a.match(card.status,/남아 있는 눈으로 수분을 보충/);
 a.equal(metric(card,'splash'),'물 부족');
 s.spring.snowWater=0;
 a.match(C.model(s,'spring').status,/샘터가 비었어요/);
});
test('a trickle of snowmelt is allowed to collect instead of triggering continuous water sips',()=>{
 const s=F.create(0,2),O=F.Objects,p=s.individuals[0];
 Object.assign(s.spring,{water:0,snowWater:10});
 // 1.3.166: 샘터 눈이 녹기 시작하는 기온이 30에서 10으로 내려가, 분당 0.87(한 모금보다 적은 유입)이 되는
 // 기온은 32에서 13이 됐다. 이 검사가 보는 것은 그 속도에서의 동작이므로 기온만 옮긴다.
 Object.assign(s.climate,{T:13,L:0});
 Object.assign(s.weather,{kind:'clear',wind:10,intensity:0,transition:0});
 const point=O.region(s,'spring','edgeDrink');
 Object.assign(p,point,{B:35,motion:{kind:'idle'},objectTask:{...point,object:'spring',kind:'edgeDrink',reason:'water'}});
 const before=F.totalWater(s),evap=s.ledger.evaporation;
 for(let i=0;i<12;i++){
  ++s.worldTick;O.resources(s);
  const requests=[];
  p.motion={kind:'idle'};O.receive(s,p,requests);O.grant(requests);
  a.equal(p.motion.springSnow,true);
  a.equal(p.motion.water,O.SPRING_USE.drinkRate/60);
 }
 a.ok(Math.abs(s.spring.inflow*60-.87)<1e-8);
 a.ok(s.spring.water>0&&s.spring.water<O.SPRING_USE.drinkRate/60);
 a.ok(Math.abs(F.totalWater(s)-(before-(s.ledger.evaporation-evap)))<1e-8);

 s.spring.snowWater=0;
 p.motion={kind:'idle'};const requests=[];
 O.receive(s,p,requests);O.grant(requests);
 a.equal(requests.length,0);
 a.equal(O.option(s,p,'spring','edgeDrink','water').fail,'empty_water');
 a.match(C.model(s,'spring').status,/물이 조금씩 모이고/);
});
test('shelter summary matches the normal and cold rest recovery rates',()=>{
 const s=F.create(0,2),p=s.individuals[0],f=s.shelters.facilities[0];
 const seat=F.Shelter.seat(s,f,p);
 Object.assign(p,seat,{shelter:{...seat,phase:'restingInside',facilityId:f.id},objectTask:{object:'shelter',kind:'rest'},motion:{kind:'idle'}});
 for(const [temperature,rate] of [[60,3],[30,5]]){
  s.climate.T=temperature;p.energy=50;
  a.ok(F.Objects.receive(s,p,[]));
  a.ok(Math.abs((p.energy-50)*60-rate)<1e-8);
  a.equal(metric(C.model(s,f.id),'recovery'),'+'+rate+'%p / 분');
 }
});
test('litter spot and piles separate raw leaves, compost, carried quantity and the floor-leaf budget',()=>{const s=F.create(),z=F.Objects.patch(s,'litter');z.O=12;z.U=23;const L=F.Litter;s.objects.litter.piles.push({id:'pile:9',sector:5,x:.5,y:.5,O:6,U:2,S:50,cap:100,W:0,playBoostUntil:0,born:0});s.individuals[0].carriedLeaf={amount:.5,pile:'pile:9',key:'leaf:test'};const floor=L.leaves(s).length+6.5,before=JSON.stringify(s),m=C.model(s,'litter');a.equal(metric(m,'raw'),'12');a.equal(metric(m,'compost'),'23');a.equal(metric(m,'free'),String(Number((F.Litter.LCAP-floor).toFixed(1))));a.equal(m.gauge.parts[2].value,.5);const pm=C.model(s,'pile:9');a.equal(pm.name,'낙엽더미');a.equal(metric(pm,'raw'),'6');a.match(C.render(s,'pile:9'),/data-metric/);a.equal(JSON.stringify(s),before);});
test('capacity and small positive quantities use actual state, not a hard coded 60',()=>{const s=F.create();s.objects.upgrades.spring.level=3;F.Objects.init(s);s.spring.water=.04;const m=C.model(s,'spring');a.equal(metric(m,'water'),'0.1 미만 / 120');a.equal(metric(m,'splash'),'물 부족');a.notEqual(m.status,'샘터가 비었어요. 비가 와야 다시 물이 모여요.');s.spring.water=0;a.match(C.model(s,'spring').status,/비었어요/);});
test('moss has gradual recovery even when water is zero, reservations are not actual use',()=>{const s=F.create(),p=s.individuals[0];F.Objects.patch(s,'moss').S=0;p.objectTask={object:'moss',kind:'moss',...F.Objects.region(s,'moss'),remaining:20};let m=C.model(s,'moss');a.equal(metric(m,'energy'),'+2 / 분');a.equal(metric(m,'water2'),'+3 / 분');   /* 1.0: 기분 folded into 기운; moss gives water like sphagnum */a.equal(metric(m,'space'),'0 / 2');a.match(m.status,/회복은 가능/);Object.assign(p,F.Objects.region(s,'moss'));m=C.model(s,'moss');a.equal(metric(m,'space'),'0.5 / 2');});
test('shelter counts quarter spaces separately from occupants and respects Elephan size',()=>{const s=F.create(),p=s.individuals[0],f=s.shelters.facilities[0];Object.assign(p,{species:'neolbi',xp:115,visualStage:3});const q=F.Shelter.seat(s,f,p);Object.assign(p,q);p.shelter={phase:'restingInside',facilityId:f.id,...q,units:8,since:0,revision:0};let m=C.model(s,f.id);a.equal(metric(m,'used'),'2공간');a.equal(metric(m,'free'),'1공간');a.match(m.status,/쉬는 친구 1명/);p.shelter.phase='moving';m=C.model(s,f.id);a.equal(metric(m,'used'),'0공간');a.equal(metric(m,'reserved'),'2공간');a.match(m.status,/쉬는 친구 0명/);});
test('shade, rock and crevice expose their own effects and directional wind, not common filler',()=>{const s=F.create();a.equal(metric(C.model(s,'shade'),'shade'),'35%');a.equal(metric(C.model(s,'shade'),'rain'),'50%');a.equal(metric(C.model(s,'rock'),'drain'),'최대 6 / 분');s.weather.wind=40;s.weather.wind_dir=Math.PI;let m=C.model(s,'crevice');a.equal(metric(m,'wind'),'20 / 100');a.equal(metric(m,'reduction'),'50%');s.weather.wind_dir=0;a.equal(metric(C.model(s,'crevice'),'reduction'),'0%');});
test('litter status follows the same decomposition calculation and shared budget as the engine',()=>{const s=F.create(),z=F.Objects.patch(s,'litter');z.O=70;z.S=z.cap*.5;s.worldTick=10;s.objects.playBoostUntil=130;let m=C.model(s,'litter');a.equal(m.rows.find(x=>x[0]==='거름이 되는 속도')[1],'1.5 / 분');z.O=0;m=C.model(s,'litter');a.equal(m.rows.find(x=>x[0]==='거름이 되는 속도')[1],'0 / 분');a.match(m.status,/거름은 흡수/);});
test('rendering all seven cards does not alter RNG, resources or task state; names are escaped',()=>{const s=F.create();s.patches.find(x=>x.id==='moss').name='<script>test</script>';const before=JSON.stringify(s);for(const id of ['litter','moss','spring','shade','rock','crevice','shelter-0'])a.match(C.render(s,id),/data-metric/);a.equal(JSON.stringify(s),before);a.ok(!C.render(s,'moss').includes('<script>test</script>'));a.equal(C.model(s,'missing'),null);});

test('a squirrel-grown cherry keeps its recorded place and actual growth dates through a move',()=>{
 const s=F.create(0,2);
 s.worldTick=15000;
 F.World.openLake(s);F.Shelter.discoverSouth(s);
 s.world.trees=[{id:'cherry-1',x:1.92,y:1.83,origin:'squirrel',growthAge:3600,youngAt:10900,matureAt:13300,
  seedHistory:{x:1.92,y:1.83,buriedAt:7400,emergedAt:9700}}];
 const old=C.treeHistory(s,'cherry-1');
 a.equal(old.place,'남쪽 숲');
 a.equal(old.frames[0].stamp,'가을 3일째');
 a.equal(old.frames[1].stamp,'겨울 3일째');
 F.layout(s,{'cherry-1':{x:1.92,y:1.89}});
 a.deepEqual(C.treeHistory(F.migrate(F.clone(s),0),'cherry-1'),old);
 a.match(C.render(s,'cherry-1'),/성장 사진 저장/);
 F.storeObject(s,'cherry-1');
 a.equal(C.treeHistory(s,'cherry-1'),null);
});

test('ground sprouts follow their tree, show actual progress and retire when they walk out',()=>{
 const s=F.create(0,2),R=F.Recruitment,parent=s.individuals[0];
 F.World.openLake(s);F.Shelter.discoverSouth(s);
 s.worldTick=R.SPROUT_TICKS/2;
 s.world.trees=[{id:'cherry-1',x:1.92,y:1.83}];
 parent.name='<친구>';
 const child={...parent,id:'spore-8',name:'리들리',active:false,generation:2,parentId:parent.id,sprout:{at:0,tree:'cherry-1'}};
 s.individuals.push(child);
 const id='sprout:'+child.id,before=JSON.stringify(s),html=C.render(s,id);
 a.match(html,/산벚나무 1 밑동 · 2세/);
 a.match(html,/&lt;친구&gt;/);
 a.match(html,/aria-valuenow="50"/);
 a.match(html,/약 20분/);
 a.doesNotMatch(html,/move-pet|roster|object-expand|tree-assign/);
 a.equal(JSON.stringify(s),before);
 s.world.trees=[];s.worldTick=R.SPROUT_TICKS+1;
 a.equal(C.model(s,id).progress,100);
 a.doesNotMatch(C.render(s,id),/밑동|약 0분/);
 child.active=true;delete child.sprout;
 a.equal(C.render(s,id),'');
});

test('every grove and meadow decoration has a read-only card for the placed instance',()=>{
 const Admin=require('../../app/src/main/assets/web/admin'),D=F.BambooDecor,s=F.create(0,25);
 for(const area of F.World.ADMIN_AREAS)Admin.run(F,s,'area',area,true);
 for(const d of [...Object.values(D.catalog),...Object.values(D.meadowCatalog)]){
  const id=d.type+'-1',p={id,x:1.27,y:d.region==='meadow'?3.73:-1,flip:false};
  if(d.type===D.BASIN)p.water=2.5;
  const items=D.state(s,d.region).items;
  items.push(p);
  const before=JSON.stringify(s),html=C.render(s,id);
  a.ok(html.includes(d.name),id);
  a.doesNotMatch(html,/undefined|NaN|null/);
  if(d.type===D.BASIN)a.match(html,/2.5 \/ 8/);
  if(d.type===D.ROOF)a.match(html,/0 \/ 2명/);
  a.equal(JSON.stringify(s),before);
  p.stored=true;
  a.equal(C.render(s,id),'');
  items.pop();
 }
 a.match(C.render(s,F.World.MEADOW_RUIN.id),/고성 아치/);
 s.world.silvergrassPlants=[{x:1,y:3.75,id:'silvergrass-1',growthStart:F.Silvergrass.growthClock(F.Environment.calendar(s))}];
 a.match(C.render(s,'silvergrass-1'),/새순/);
 const fern=F.World.BambooFerns.all(s)[0];
 a.match(C.render(s,fern.id),/성장 단계/);
 F.BambooGrove.spawnShoots(s);
 const shoot=F.BambooGrove.liveShoots(s)[0];
 a.match(C.render(s,shoot.id),/남은 양분/);
 a.doesNotMatch(C.render(s,shoot.id),/낙엽|NaN/);
});
