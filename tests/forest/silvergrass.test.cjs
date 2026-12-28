const {test}=require('node:test');
const assert=require('node:assert/strict');
const F=require('../../app/src/main/assets/web/engine.js');
const Admin=require('../../app/src/main/assets/web/admin.js');
const fs=require('node:fs');
const vm=require('node:vm');
const {Silvergrass:G,World:W,Environment:E}=F;

function meadow(){
 const s=F.create(0,25);
 for(const id of W.ADMIN_AREAS.slice(0,-1))Admin.run(F,s,'area',id,true);
 s.started=true;
 s.sunlight.balance=30;
 return s;
}
const at=(id,index,year,into)=>({id,index,year,into});
const bySeed=rows=>new Map(rows.map(p=>[p.seed,p]));
const coordinates=p=>[p.x,p.y];

function wetGrassRenderer(){
 const marks={clips:0,mud:0};
 const source=fs.readFileSync(require.resolve('../../app/src/main/assets/web/scene.js'),'utf8');
 const helpers=vm.runInNewContext(source+'\n({ForestScene,wetGrassAmount,meadowLiquidLanding})',{
  Forest:F,ForestSurfaces:{outline(){marks.clips++;},wash(){marks.mud++;}}
 });
 return {...helpers,marks};
}

test('post-rain silvergrass reacts once to a real walk and dries earlier in sunlight',()=>{
 const {ForestScene,wetGrassAmount}=wetGrassRenderer(),s=meadow(),p=s.individuals[0];
 Admin.run(F,s,'time','morning');Admin.run(F,s,'weather','sun');
 s.weather.lastRainEnd=s.worldTick-6;s.weather.transition=0;
 const scene=Object.assign(Object.create(ForestScene.prototype),{phase:10,tickAt:10});
 const sites=[{i:117,x:1.138,y:3.960},{i:118,x:1.129,y:3.974}];
 Object.assign(p,{x:1.103,y:3.963,motion:{kind:'walk',tick:s.worldTick,distance:.104,path:[{x:1.207,y:3.963},{x:1.103,y:3.963}]}});
 const initial=JSON.stringify(s),events=scene.wetMeadowContacts(s,sites,null,true);
 assert.equal(events.size,1);
 const [first]=events.values();
 assert.equal(first.id,p.id);assert.ok(first.start>=10&&first.start<=11&&first.side===-1);
 assert.equal(JSON.stringify(s),initial);
 assert.equal(scene.wetMeadowContacts(s,sites,null,true),events);
 s.worldTick++;p.motion.tick=s.worldTick;scene.phase=13;scene.tickAt=13;
 assert.equal(scene.wetMeadowContacts(s,sites,null,true).size,0);
 s.worldTick=s.weather.lastRainEnd+68;
 assert.equal(wetGrassAmount(s),0);
 s.weather.kind='cloud';
 assert.ok(wetGrassAmount(s)>0);
 s.settings.reducedMotion=true;
 assert.equal(scene.wetMeadowContacts(s,sites,null,true),null);
});

test('a silvergrass drop ripples only on the painted liquid even if the same basin dries mid-fall',()=>{
 const {ForestScene,meadowLiquidLanding,marks}=wetGrassRenderer();
 const p={x:.83,y:3.93,rx:.265,ry:.062,capacity:8.4,water:8.4,seed:4.7};
 const plant={x:1.138,y:3.963},scene=Object.assign(Object.create(ForestScene.prototype),{phase:.76});
 const ctx={globalAlpha:1,save(){},restore(){},clip(){},beginPath(){},ellipse(){},stroke(){},fill(){}};
 const makeTouch=()=>({side:-1,start:0,amount:1,strength:.64});
 const touch=makeTouch();
 scene.paintWetMeadowGrass(ctx,360,576,plant,40,78,touch,[p]);
 const landing=touch.drops[0].landing;
 assert.ok(meadowLiquidLanding(landing,[p]));
 assert.ok(marks.clips>0);
 marks.clips=0;p.water=.4;
 assert.equal(meadowLiquidLanding(landing,[p]),null);
 scene.paintWetMeadowGrass(ctx,360,576,plant,40,78,touch,[p]);
 assert.equal(marks.clips,0);
 assert.equal(touch.drops[0].landing,landing);
 p.water=0;
 const before=marks.mud;
 scene.paintWetMeadowGrass(ctx,360,576,plant,40,78,makeTouch(),[p]);
 assert.equal(marks.clips,0);
 assert.ok(marks.mud>before);
});

test('natural meadow changes only the small renewal cohort and opening the lower meadow leaves upper roots stable',()=>{
 const base=G.meadowAnchors(false),winds={2:{x:13,y:8,slot:24}};
 const plots=year=>bySeed(G.layout(base,year,winds,W.SOUTH_SCROLL_END));
 for(const year of [2,3,11,12,17]){
  const prev=plots(year-1),next=plots(year);
  const changes=[...next.values()].filter(p=>p.x!==prev.get(p.seed).x||p.y!==prev.get(p.seed).y);
  assert.ok(changes.length>=18&&changes.length<=.12*base.length);
  assert.ok(changes.every(p=>p.born===year&&p.y<W.SOUTH_SCROLL_END));
  const enlarged=bySeed(G.layout(G.meadowAnchors(true),year,winds,W.LOWER_SCROLL_END));
  for(const [seed,p] of next)assert.deepEqual(coordinates(p),coordinates(enlarged.get(seed)));
  assert.deepEqual(next,plots(year));
 }
});

test('the same mature plume stays all year and new plants take three shapes before old roots retire',()=>{
 const spring=at('spring',0,2,400),large={seed:6,born:0,y:3.6},young={...large,born:2};
 const summer=at('summer',1,2,350),fall=at('autumn',2,2,850),winter=at('winter',3,2,3500);
 assert.equal(G.appearance(large,spring).width,1);
 for(const time of [summer,fall,winter])assert.deepEqual(G.appearance(large,time),G.appearance(large,spring));
 assert.deepEqual([spring,summer,fall,winter].map(time=>G.appearance(young,time).stage),[1,2,3,3]);
 assert.ok(G.appearance(young,spring).width<.55);
 const old={...large,seed:0};
 assert.equal(G.appearance(old,at('winter',3,1,1000)).opacity,1);
 assert.ok(G.appearance(old,at('winter',3,1,3400)).opacity<.25);
 assert.equal(G.appearance({...old,planted:true},at('winter',3,1,3400)).opacity,1);
 const s=meadow();
 s.weather.wind=27;s.weather.wind_dir=Math.PI/8;
 G.observeAutumn(s,at('autumn',2,1,60));
 const before=F.clone(s.world.silvergrassWind);
 G.observeAutumn(s,at('autumn',2,1,60));
 assert.deepEqual(s.world.silvergrassWind,before);
 assert.ok(before[2].x>0&&before[2].y>0);
 F.valid(s);
});

test('Gobi soil redirects at most two existing spring renewals and may use the old middle trail',()=>{
 const s=meadow(),cal=at('spring',0,2,0);
 const sites=[[.30,3.20],[.90,3.45],[.45,3.66],[2.4,3.65],[2.1,4.14],[2.55,4.42]];
 const trail={x:F.MeadowPuddles.trailX(3.5-.04),y:3.5,year:1};
 // 1.3.256: 가운데 기본 길이 없어져 예전 길 자리의 흙도 다른 들판처럼 기억한다.
 G.rememberGobiSoil(s,trail);
 assert.equal(s.world.silvergrassGobiSites.sites.length,1);
 delete s.world.silvergrassGobiSites;
 for(const [x,y] of sites)G.rememberGobiSoil(s,{x,y,year:1});
 G.rememberGobiSoil(s,{x:.32,y:3.20,year:1});
 assert.equal(s.world.silvergrassGobiSites.sites.length,sites.length);
 G.growGobiShoots(s,at('winter',3,1,3300),()=>F.meadowObstructions(s),[]);
 assert.equal(s.world.silvergrassReplanted,undefined);
 G.growGobiShoots(s,cal,()=>F.meadowObstructions(s),[]);
 const base=G.layout(G.meadowAnchors(false),cal.year,undefined,W.SOUTH_SCROLL_END);
 const roots=G.withReplanted(base,s,cal);
 assert.equal(roots.length,base.length);
 const replacements=Object.entries(s.world.silvergrassReplanted);
 assert.equal(replacements.length,2);
 assert.ok(replacements.every(([seed,p])=>base.find(q=>q.seed===Number(seed)).born===cal.year&&p.born===cal.year));
 assert.equal(s.world.silvergrassGobiSites,undefined);
 F.valid(s);
});

test('covering a natural grass root replants one seed elsewhere without copying it back when a puddle moves away',()=>{
 let s=meadow();
 Admin.run(F,s,'season',1);
 const id='meadow-puddle-1',point={x:1.01,y:3.32};
 const old=G.layout(G.meadowAnchors(false),E.calendar(s).year,undefined,W.SOUTH_SCROLL_END);
 assert.throws(()=>F.transaction(s,t=>F.moveMeadowPuddle(t,point,id),()=>false),/저장하지 못했어요/);
 assert.equal(s.world.silvergrassReplanted,undefined);
 s=F.transaction(s,t=>F.moveMeadowPuddle(t,point,id),()=>true);
 const hits=Object.entries(s.world.silvergrassReplanted);
 assert.ok(hits.length>0);
 const movedPool=F.meadowObstructions(s).find(box=>box.id===id);
 assert.deepEqual(hits.map(([seed])=>Number(seed)).sort((a,b)=>a-b),
  old.filter(root=>G.contact(root,[movedPool])==='behind').map(root=>root.seed).sort((a,b)=>a-b));
 // 밀린 포기는 빈자리를 남기고 하루 뒤부터 5분 간격으로 돋는다(docs/forest-signs/REGROWTH.md).
 const cal=E.calendar(s),dues=hits.map(([,p])=>p.due).sort((a,b)=>a-b);
 assert.equal(dues[0],s.worldTick+G.REGROW_DELAY);
 assert.ok(dues.every((due,i)=>due===dues[0]+i*G.REGROW_GAP));
 assert.equal(G.waitingCount(s),hits.length);
 assert.equal(G.withReplanted(old,s,cal).filter(r=>hits.some(([seed])=>r.seed===Number(seed))).length,0);
 assert.equal(G.withReplanted(old,{...s,worldTick:dues[0]},cal).filter(r=>hits.some(([seed])=>r.seed===Number(seed))).length,1);
 const rows=G.withReplanted(old,{...s,worldTick:dues.at(-1)},cal);
 for(const [seed,p] of hits){
  assert.equal(rows.filter(r=>r.seed===Number(seed)).length,1);
  const root=old.find(q=>q.seed===Number(seed));
  assert.equal(G.contact(root,F.meadowObstructions(s)),'behind');
  const current=rows.find(q=>q.seed===Number(seed));
  assert.ok(Math.hypot(p.x-root.x,p.y-root.y)>.25);
  assert.ok(G.appearance(current,cal).width<.50);
 }
 s=F.transaction(s,t=>F.moveMeadowPuddle(t,{x:.78,y:3.20},id),()=>true);
 const reloaded=F.migrate(s,0);
 for(const [seed,p] of hits)assert.deepEqual(reloaded.world.silvergrassReplanted[seed],p);
});

test('pond-bank tufts form staggered clusters outside the water and follow their basin',()=>{
 const s=meadow(),P=F.MeadowPuddles,end=W.SOUTH_SCROLL_END;
 const banks=()=>G.bankTufts(P.active(s),F.meadowObstructions(s),G.active(s),end,1);
 const before=banks(),near=(pool,rows)=>rows.filter(p=>Math.abs(p.x-pool.x)<.60&&Math.abs(p.y-pool.y)<.15);
 assert.deepEqual(banks(),before);
 for(const pool of P.active(s)){
  const group=near(pool,before);
  assert.ok(group.length>=3);
  assert.ok(group.some(p=>p.y<pool.y-.05)&&group.some(p=>p.y>pool.y));
  assert.ok(new Set(group.map(p=>Math.round(p.y*100))).size>=3);
  assert.ok(group.every(p=>Math.hypot((p.x-pool.x)/pool.rx,(p.y-pool.y)/pool.ry)>1));
 }
 const original=P.active(s)[0],root=near(original,before)[0];
 F.moveMeadowPuddle(s,{x:1.01,y:3.32},original.id);
 const shifted=P.find(s,original.id),after=banks();
 assert.ok(near(shifted,after).length>=3);
 assert.notDeepEqual(after.find(p=>p.seed===root.seed),root);
 assert.deepEqual(near(P.active(s)[2],after),near(P.active(s)[2],before));
});

test('meadow wind follows live silvergrass and changes body comfort without changing the forecast',()=>{
 const s=meadow(),V=require('../../app/src/main/assets/web/vitals.js'),Weather=F.Weather;
 const p=s.individuals[0],wet=F.MeadowPuddles.active(s)[2];
 Admin.run(F,s,'season',1);Admin.run(F,s,'time','noon');Admin.run(F,s,'weather','sun');
 Object.assign(s.weather,{kind:'sun',wind:32,wind_dir:0,transition:0});
 Object.assign(s.climate,{T:76,L:79});
 // A naturally exposed patch beside the old trail now that wind follows the visible grass.
 const field={...p,x:1.70,y:4.10},sheltered={...p,x:2.184,y:3.087},forest={...p,x:.50,y:.52};
 const drought=JSON.stringify(s);
 const withWestWind=G.windCover(s,sheltered);
 assert.ok(withWestWind>.24&&withWestWind<=.30);
 assert.equal(G.windCover(s,field),0);
 assert.equal(G.windCover(s,wet),0);
 assert.ok(Weather.outdoorWind(s,field)>s.weather.wind);
 assert.ok(Weather.wind(s,sheltered)<Weather.outdoorWind(s,sheltered));
 assert.equal(V.temperature(s,forest).value,V.temperature(s).value);
 assert.ok(V.temperature(s,field).value<V.temperature(s,forest).value);
 assert.equal(JSON.stringify(s),drought);
 s.weather.wind_dir=Math.PI;
 assert.ok(G.windCover(s,sheltered)<withWestWind-.07);
 assert.equal(G.windCover(F.copyForTick(s),sheltered),G.windCover(s,sheltered));

 Admin.run(F,s,'season',3);Admin.run(F,s,'time','noon');
 s.weather.wind_dir=0;s.climate.T=33;
 assert.ok(V.temperature(s,field).value<V.temperature(s,sheltered).value);
 assert.ok(V.coldExposure(s,sheltered)<V.coldExposure(s,field));
 Admin.run(F,s,'weather','sun');s.weather.wind=0;s.weather.transition=0;
 assert.equal(Weather.wind(s,field),0);
 assert.ok(Weather.feltAir(s,field)>s.climate.T);
 /* 1.3.107: 밤에도 숲보다 덥다. 복사냉각은 위도 보정을 낮의 절반으로 내릴 뿐이다 */
 const noonLat=Weather.latitudeShift(s,field);
 Admin.run(F,s,'time','night');
 assert.ok(Weather.feltAir(s,field)>s.climate.T);
 assert.ok(Weather.latitudeShift(s,field)<noonLat);
 Admin.run(F,s,'area','meadow',false);
 assert.equal(G.windCover(s,sheltered),0);
 assert.equal(Weather.feltAir(s,sheltered),s.climate.T);
});

test('bought grass grows in place, keeps its age when moved for free, and blocks overlapping purchases or puddles',()=>{
 let s=meadow();
 s.worldTick=2*E.YEAR+E.SEASON_LEN+300;
 const point={x:1.01,y:3.32};
 s=F.transaction(s,t=>F.placeSilvergrass(t,point),()=>true);
 const [p]=G.active(s);
 assert.equal(s.sunlight.balance,18);
 assert.equal(p.growthStart,G.growthClock(E.calendar(s)));
 assert.throws(()=>F.placeSilvergrass(s,point),/다른 억새/);
 assert.throws(()=>F.previewMeadowPuddle(s,point,'meadow-puddle-1'),/심은 억새/);
 s=F.transaction(s,t=>F.placeSilvergrass(t,{x:.4,y:3.6},p.id),()=>true);
 assert.equal(s.sunlight.balance,18);
 assert.equal(G.active(s)[0].growthStart,p.growthStart);
 assert.deepEqual(coordinates(G.active(s)[0]),[.4,3.6]);
 assert.equal(E.calendar(s).year,3);
 Admin.run(F,s,'season',2);
 assert.equal(E.calendar(s).year,3);
 assert.deepEqual(F.migrate(s,0).world.silvergrassPlants,s.world.silvergrassPlants);
});
