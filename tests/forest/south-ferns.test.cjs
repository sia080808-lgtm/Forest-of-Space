'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const F=require('../../app/src/main/assets/web/engine');
const S=F.SouthFerns,W=F.World,DAY=F.Environment.DAY_SECONDS;
const save=(s,fn)=>F.transaction(s,fn,()=>true);
const xy=p=>({x:p.x,y:p.y});
const site=key=>S.sites.find(p=>p.key===key);
const plant=(s,key)=>S.active(s).find(p=>p.id===site(key).id);
const point=key=>xy(site(key));
const move=(s,id,p)=>save(s,t=>F.layout(t,{[id]:p}));
function garden(){
 const s=F.create(0,410);
 s.started=true;s.environment.tutorialDone=true;s.recruitment.nextAttempt=1e9;
 s.worldTick=6*DAY;W.openLake(s);s.sunlight.balance=1900;
 return s;
}
function grove(){
 const s=garden();
 F.unlockArea(s,'south');
 return s;
}
function check(s){
 const plants=S.active(s),blocks=S.obstructions(s);
 assert.equal(plants.length,S.sites.length);
 assert.equal(new Set(plants.map(p=>p.id)).size,plants.length);
 assert.equal(new Set(plants.map(p=>p.x+','+p.y)).size,plants.length);
 for(const p of plants){
  assert.ok(W.inside(s,p,W.REGIONS.south));
  assert.notEqual(S.contact(p,blocks),'behind');
  assert.ok(!W.inStream(s,p)&&!W.inWater(s,p));
 }
 F.valid(s);
}

test('south unlock gives one full crown per site and a preview only hides covered roots',()=>{
 const s=garden();
 assert.deepEqual(S.active(s),[]);
 F.unlockArea(s,'south');
 check(s);
 assert.ok(S.active(s).every(p=>p.growth===1));
 const snapshot=JSON.stringify(s),draft={'stone-shelf':point(21)};
 const hidden=S.sites.filter(p=>S.contact(p,S.obstructions(s,draft))==='behind');
 assert.ok(hidden.length>=2);
 const preview=S.active(s,draft);
 assert.equal(preview.length+hidden.length,S.sites.length);
 assert.ok(hidden.every(p=>!preview.some(q=>q.id===p.id)));
 assert.equal(S.active(s).length,S.sites.length);
 assert.equal(JSON.stringify(s),snapshot);
});

test('a shelf moves exactly its covered roots once, without borrowing RNG or committing a failed save',()=>{
 const s=grove(),draft={'stone-shelf':point(21)},edit=t=>F.layout(t,draft);
 const covered=S.active(s).filter(p=>S.contact(p,S.obstructions(s,draft))==='behind');
 const before=JSON.stringify(s);
 assert.throws(()=>F.transaction(s,edit,()=>false),/저장/);
 assert.equal(JSON.stringify(s),before);
 const t=save(s,edit);
 check(t);
 assert.deepEqual(t.rng,s.rng);
 assert.deepEqual(Object.keys(t.world.southFerns).sort(),covered.map(q=>q.id).sort());
 for(const old of covered){
  const now=plant(t,old.key);
  assert.equal(now.growth,0);
  assert.notDeepEqual(xy(now),xy(old));
  assert.equal(S.contact(now,S.obstructions(t)),null);
  assert.ok(F.Space.distance(old,now)<.60);
 }
 t.worldTick+=DAY/3;
 const loaded=F.migrate(F.clone(t));
 const repeated=save(loaded,edit);
 assert.deepEqual(repeated.world.southFerns,t.world.southFerns);
 assert.equal(plant(repeated,21).growth,1/9);
 check(repeated);
});

test('a cherry or a rock leaves a shoot whose growth follows visible wallpaper and game time',()=>{
 for(const id of ['cherry-1','rock']){
  const s=move(grove(),id,point(21));
  const start=s.worldTick;
  assert.equal(plant(s,21).growth,0);
  F.stepWallpaper(s,true);
  assert.equal(plant(s,21).growth,1/(3*DAY));
  s.worldTick=start+DAY/2;
  const loaded=F.migrate(F.clone(s));
  assert.equal(plant(loaded,21).growth,1/6);
  F.step(loaded);
  assert.equal(plant(loaded,21).growth,(DAY/2+1)/(3*DAY));
  loaded.worldTick+=2*DAY;
  assert.equal(plant(loaded,21).growth,(DAY*2.5+1)/(3*DAY));
  check(loaded);
 }
});

test('storing and restoring the same object keeps the old sprout and rehomes only newly covered roots',()=>{
 const s=move(grove(),'moss',point(21));
 s.worldTick+=300;
 const stored=save(s,t=>F.storeObject(t,'moss'));
 const before=JSON.stringify(stored);
 assert.ok(!S.active(stored,{},null,{id:'moss',...point(39)}).some(p=>p.id===site(39).id));
 assert.equal(JSON.stringify(stored),before);
 const restored=save(stored,t=>F.unstoreObject(t,'moss',point(39)));
 const loaded=F.migrate(F.clone(restored));
 assert.deepEqual(plant(loaded,21),plant(s,21));
 assert.equal(plant(loaded,39).growth,0);
 assert.equal(plant(loaded,21).growth,1/12);
 check(loaded);
});

test('an old save relocates blocked roots on load and does not restart them when loading again',()=>{
 const old=grove();
 F.layout(old,{rock:point(21)});
 delete old.world.southFerns;
 const before=JSON.stringify(old),s=F.migrate(old);
 assert.equal(JSON.stringify(old),before);
 check(s);
 assert.notDeepEqual(xy(plant(s,21)),point(21));
 s.worldTick+=100;
 const reopened=F.migrate(F.clone(s));
 assert.deepEqual(reopened.world.southFerns,s.world.southFerns);
 assert.equal(plant(reopened,21).growth,100/(3*DAY));
});

test('a full ground waits rather than duplicating or dropping roots, then restores one sprout at a time',()=>{
 const s=grove();
 S.replant(s,[W.REGIONS.south]);
 assert.equal(S.active(s).length,0);
 assert.equal(Object.keys(s.world.southFerns).length,S.sites.length);
 assert.ok(Object.values(s.world.southFerns).every(row=>row.dormant));
 F.valid(s);
 s.worldTick+=DAY;
 S.replant(s);
 check(s);
 assert.ok(S.active(s).every(p=>p.growth===0));
});

test('unrecognised IDs, off-map coordinates, bad clocks and duplicate roots are rejected before migration',()=>{
 const s=grove(),row={x:.31,y:1.73,start:s.worldTick};
 for(const records of [[],null,{bad:row},{'sf-1':{...row,x:9}},{'sf-1':{...row,start:s.worldTick+1}},
    {'sf-1':{...row,dormant:true}},{'sf-1':row,'sf-2':row},{'sf-1':{...point(2),start:0}}]){
  const copy=F.clone(s);
  copy.world.southFerns=records;
  assert.throws(()=>F.migrate(copy),/고사리/);
 }
});

test('a low fringe stays in front of the shelf and flipping it only moves newly covered roots',()=>{
 const pose={x:2.12,y:1.59};
 const moved=move(grove(),'stone-shelf',pose),low=plant(moved,45);
 assert.equal(low.front,true);
 assert.deepEqual(xy(low),point(45));
 moved.worldTick+=100;
 const flipped=move(moved,'stone-shelf',{...pose,flip:true});
 assert.equal(plant(flipped,45).front,true);
 assert.deepEqual(xy(plant(flipped,45)),point(45));
 assert.equal(plant(flipped,37).growth,100/(3*DAY));
 assert.equal(plant(flipped,49).growth,0);
 check(flipped);
});

test('a shelter preview reveals the footprint without spending a root or blocking the doorway',()=>{
 const s=grove(),rock=s.shelters.facilities.find(F.Shelter.isRock),pose={x:.4,y:1.5};
 const draft={...rock,...pose},covered=p=>W.inside(s,p,F.Shelter.setupBounds(draft));
 const saved=JSON.stringify(s);
 assert.ok(S.active(s).some(covered));
 assert.ok(!S.active(s,{},draft).some(covered));
 assert.equal(JSON.stringify(s),saved);
 const moved=save(s,t=>F.purchaseShelter(t,rock.id,'move',pose));
 check(moved);
 assert.ok(!S.active(moved).some(covered));
 assert.ok(S.active(moved).filter(p=>p.growth===0).every(p=>F.Space.distance(p,F.Shelter.entry(draft))>.10));
});

test('a permanent bend replants submerged crowns and reloading the flooded garden preserves them',()=>{
 const s=grove();
 F.unlockArea(s,'creek');
 F.buyWaterwayKit(s);
 const draft=F.clone(s.world.waterway);
 draft.points[2].y=1.57;draft.points[3].y=1.77;draft.points[4].y=1.86;
 const t=save(s,trial=>F.setWaterway(trial,draft));
 const submerged=S.sites.filter(p=>W.inStream(t,p));
 assert.ok(submerged.length>0);
 for(const p of submerged){
  const newRoot=plant(t,p.key);
  assert.equal(newRoot.growth,0);
  assert.ok(!W.streamCovers(t,{x0:newRoot.x-.048,x1:newRoot.x+.048,y0:newRoot.y-.028,y1:newRoot.y+.028}));
 }
 check(t);
 for(let i=0;i<40;i++)W.updateStreamWater(t,1);
 assert.ok(W.streamClosed(t));
 const loaded=F.migrate(t);
 assert.deepEqual(loaded.world.southFerns,t.world.southFerns);
 check(loaded);
});
