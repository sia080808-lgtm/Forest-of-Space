const {test}=require('node:test');
const assert=require('node:assert/strict');
const F=require('../../app/src/main/assets/web/engine.js');
const Admin=require('../../app/src/main/assets/web/admin.js');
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
 const cal=E.calendar(s),rows=G.withReplanted(old,s,cal);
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
