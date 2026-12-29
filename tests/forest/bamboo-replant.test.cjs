'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const F=require('../../app/src/main/assets/web/engine');
const B=F.BambooGrove,W=F.World;
const Ferns=W.BambooFerns,DAY=F.Environment.DAY_SECONDS;

function grove(){
 const s=F.create(0,341);
 s.started=true;
 s.environment.tutorialDone=true;
 s.sunlight.balance=200;
 s.world.bambooTrailFound=true;/* 1.3.233: 대숲은 바람들판 다음에 열린다. 검사는 샛길을 이미 찾은 숲에서 시작한다. */
 F.unlockArea(s,'lower');
 return s;
}

const at=q=>({x0:q.x-.006,x1:q.x+.006,y0:q.y-.006,y1:q.y+.006,id:'fixture'});
const root=(s,id)=>B.stems(s).find(q=>q.id===id);
const fern=(s,id)=>W.BambooFerns.all(s).find(q=>q.id===id);

test('a browsed fern keeps its root and returns as a sprout two days after the first bite',()=>{
 let s=grove();
 s.worldTick=390;
 let q=Ferns.all(s).find(p=>Ferns.stage(p)===2);
 const {id,x,y}=q;
 const delay=2*DAY;
 assert.equal(Ferns.takeLeaves(s,q,.15),.15);
 const at=q.regrowAt;
 assert.equal(at,s.worldTick+delay);
 s.worldTick+=4;
 Ferns.takeLeaves(s,q,.03);
 assert.equal(q.regrowAt,at);
 s=F.migrate(F.clone(s));q=fern(s,id);
 s.worldTick=at-1;
 Ferns.grow(s,()=>F.bambooFootprints(s));
 B.cycleStep(s,()=>F.bambooFootprints(s));
 assert.ok(Math.abs(Ferns.graze(s,q)-.18)<1e-9);
 assert.equal(Ferns.stage(q),2);
 s.worldTick++;
 B.cycleStep(s,()=>F.bambooFootprints(s));
 assert.deepEqual([q.x,q.y],[x,y]);
 assert.equal(Ferns.stage(q),0);
 assert.equal(Ferns.graze(s,q),0);
 assert.equal(q.regrowAt,undefined);
 assert.equal(Ferns.takeLeaves(s,q,.1),0);
 F.valid(s);
});

test('a new shoot restores only what Dudeogi ate and never revives a depleted stalk',()=>{
 let s=grove();
 s.worldTick=390;
 const [first,empty]=B.liveShoots(s);
 const {id,x,y}=first;
 B.forageShoot(s,first,.25);B.forageShoot(s,empty,.22);
 first.gnaw=.17;first.U-=first.gnaw;
 empty.U=0;
 s=F.migrate(F.clone(s));
 const at=s.world.bambooShoots.list.find(q=>q.id===id).foraged.at;
 s.worldTick=at-1;
 B.cycleStep(s,()=>F.bambooFootprints(s));
 assert.ok(Math.abs(B.shoot(s,id).U-(B.SHOOT_U-.25-.17))<1e-9);
 s.worldTick++;
 B.cycleStep(s,()=>F.bambooFootprints(s));
 const q=B.shoot(s,id);
 assert.deepEqual([q.x,q.y,q.gnaw],[x,y,.17]);
 assert.ok(Math.abs(q.U-(B.SHOOT_U-.17))<1e-9);
 assert.equal(B.shootGrowth(s,q),0);
 assert.equal(B.shoot(s,empty.id),null);
 s.worldTick+=DAY;
 assert.equal(B.shootGrowth(s,q),1);
 F.valid(s);
});

test('covered foraged roots stay dormant until due and then grow beside solid and low decorations',()=>{
 for(const [plantType,decor] of [['fern','bamboo-decor-moss-stone'],['shoot',F.BambooDecor.PEBBLES]]){
  let s=grove();
  s.worldTick=390;s.sunlight.balance=20;
  const isFern=plantType==='fern',rows=state=>isFern?Ferns.all(state):state.world.bambooShoots.list;
  const item=decor+'-1';
  const plant=rows(s).find(p=>{
   if(isFern&&Ferns.stage(p)!==2)return false;
   try{F.validateLayout(s,{[item]:p});return true;}catch{return false;}
  });
  assert.ok(plant);
  const {id,x,y}=plant;
  if(isFern)Ferns.takeLeaves(s,plant,.22);else B.forageShoot(s,plant,.22);
  const due=plant.regrowAt??plant.foraged.at;
  s=F.transaction(s,next=>F.layout(next,{[item]:{x,y}},{purchase:true}),()=>true);
  s=F.migrate(F.clone(s));
  const q=rows(s).find(p=>p.id===id);
  assert.equal(q.dormant,true);
  assert.deepEqual([q.x,q.y],[x,y]);
  s.worldTick=due-1;
  B.cycleStep(s,()=>F.bambooFootprints(s));
  assert.equal(q.dormant,true);
  s.worldTick++;
  B.cycleStep(s,()=>F.bambooFootprints(s));
  assert.equal(q.dormant,undefined);
  assert.ok(F.BambooDecor.distance(plant,q)<.55);
  assert.ok(![...F.bambooFootprints(s),...F.BambooDecor.forageGround(s)].some(box=>W.inside(s,q,box)));
  assert.equal(isFern?Ferns.stage(q):B.shootGrowth(s,q),0);
  const moved=[q.x,q.y];
  s=F.transaction(s,next=>F.storeObject(next,item),()=>true);
  assert.deepEqual([rows(s).find(p=>p.id===id).x,rows(s).find(p=>p.id===id).y],moved);
  assert.equal(rows(s).filter(p=>p.id===id).length,1);
  F.valid(s);
 }
});

test('structure roots become one young plant elsewhere with matching identities',()=>{
 const s=grove(),initial=B.stems(s);
 const parent=initial.find(q=>q.a==='bamboo-dense.webp'&&q.y>B.Y1-.57);
 const donor=W.BambooFerns.all(s).find(q=>q.y<B.Y1-.17);
 const origin={x:donor.x,y:donor.y};
 const before=F.clone(s),footprints=[at(parent),at(origin)];
 B.replant(s,footprints);
 B.replant(before,footprints);
 assert.deepEqual(s.world.bambooRegrowth,before.world.bambooRegrowth);
 assert.deepEqual(W.BambooFerns.all(s),W.BambooFerns.all(before));
 const replacement=root(s,parent.id);
 const spore=fern(s,donor.id);
 assert.equal(B.stems(s).length,initial.length);
 assert.equal(B.trunks(s).length,B.trunks().length);
 assert.equal(W.BambooFerns.all(s).length,26);
 assert.equal(replacement.a,parent.a);
 assert.equal(replacement.growthScale,.22);
 assert.equal(spore.growthAge,0);
 for(const point of [replacement,spore]){
  assert.ok(B.inside(point));
  assert.ok(Math.abs(point.x-B.trailX(point.y))>.25);
  assert.ok(!footprints.some(box=>W.inside(s,point,box)));
 }
 assert.notDeepEqual({x:replacement.x,y:replacement.y},{x:parent.x,y:parent.y});
 assert.notDeepEqual({x:spore.x,y:spore.y},origin);
 assert.ok(Math.hypot(replacement.x-spore.x,(replacement.y-spore.y)*1.6)>=.09);
 B.validateReplants(s);
 const saved=F.migrate(F.clone(s));
 assert.deepEqual(root(saved,parent.id),replacement);
 assert.deepEqual(fern(saved,donor.id),spore);
 saved.world.bambooRegrowth[parent.id].age=B.CYCLE.GROW-1;
 B.cycleStep(saved);
 assert.equal(root(saved,parent.id).growthScale,1);
});

test('a blocked grove keeps dormant plant identities until there is clear ground',()=>{
 const s=grove(),stem=B.trunks(s)[0].o,donor=W.BambooFerns.all(s)[0];
 const footprint={x0:-.25,x1:3.3,y0:B.Y0,y1:0,id:'fixture'};
 B.replant(s,[footprint]);
 assert.equal(B.hasPending(s),true);
 assert.equal(root(s,stem.id),undefined);
 assert.equal(donor.dormant,true);
 assert.equal(B.trunks(s).length,0);
 assert.equal(W.BambooFerns.all(s).length,26);
 B.validateReplants(s);
 const saved=F.migrate(F.clone(s));
 assert.equal(B.hasPending(saved),true);
 assert.equal(root(saved,stem.id),undefined);
 B.replant(saved,[]);
 assert.ok(root(saved,stem.id));
 assert.ok(!fern(saved,donor.id).dormant);
 assert.equal(B.trunks(saved).length+Object.values(saved.world.bambooRegrowth).filter(q=>q.dormant).length,B.trunks().length);
 assert.equal(W.BambooFerns.all(saved).length,26);
 assert.ok(F.valid(saved));
});

test('the existing fall lifecycle uses a replanted root and keeps stored log resources in place',()=>{
 const s=grove(),parent=B.trunks(s).find(q=>q.o.a==='bamboo-single.webp').o;
 B.replant(s,[at(parent)]);
 const replacement=root(s,parent.id);
 s.world.bambooCycle={year:F.Environment.calendar(s).year,gone:[],dry:[parent.id],fallen:[],young:[]};
 s.weather.wind=B.CYCLE.WIND;
 B.cycleStep(s);
 const [log]=B.logs(s);
 assert.deepEqual([log.x,log.y],[replacement.x,replacement.y]);
 log.water=1;
 B.replant(s,[at(log)]);
 assert.equal(B.hasPending(s),true);
 const [covered]=B.logs(s);
 assert.deepEqual([covered.x,covered.y,covered.water],[log.x,log.y,1]);
});

test('shoots avoid fixed objects, and moved shoots retain stock while ending the old feeding task',()=>{
 const s=grove(),original=B.shootList()[0],box=at(original);
 const id='bamboo-shoot-'+original.seed;
 delete s.world.bambooShoots;
 B.cycleStep(s,()=>[box]);
 const q=B.liveShoots(s).find(z=>z.id===id);
 assert.ok(q);
 assert.ok(!W.inside(s,q,box));
 assert.equal(B.liveShoots(s).length,B.shootList().length);
 q.U=.68;q.gnaw=.31;
 const friend=s.individuals[0];
 friend.objectTask={object:id,kind:'nutrition'};
 const move=at(q);
 B.replant(s,[box,move]);
 assert.ok(!W.inside(s,q,move));
 assert.deepEqual([q.U,q.gnaw,q.W],[.68,.31,0]);
 assert.equal(friend.objectTask,undefined);
 assert.ok(F.valid(s));
});

test('a fully blocked shoot keeps its amount while dormant across the season and reload',()=>{
 const s=grove(),cal=F.Environment.calendar(s);
 B.cycleStep(s);
 const shoot=B.liveShoots(s)[0],id=shoot.id;
 shoot.U=.64;shoot.gnaw=.22;
 const fixture={x0:-.25,x1:3.3,y0:B.Y0,y1:0,id:'fixture'};
 B.replant(s,[fixture]);
 assert.equal(B.shoot(s,id),null);
 assert.equal(B.hasPending(s),true);
 assert.equal(shoot.dormant,true);
 const loaded=F.migrate(F.clone(s));
 loaded.environment.calendar.start-=F.Environment.SEASON_LEN*2-cal.into;
 B.cycleStep(loaded,()=>[fixture]);
 assert.equal(B.liveShoots(loaded).length,0);
 assert.equal(loaded.world.bambooShoots.list.find(q=>q.id===id).U,.64);
 loaded.environment.calendar.start-=F.Environment.SEASON_LEN*2;
 B.cycleStep(loaded,()=>[fixture]);
 assert.equal(B.liveShoots(loaded).length,0);
 B.replant(loaded,[]);
 const revived=B.shoot(loaded,id);
 assert.ok(revived);
 assert.deepEqual([revived.U,revived.gnaw,revived.W],[.64,.22,0]);
 assert.equal(B.liveShoots(loaded).length,B.shootList().length);
 F.valid(loaded);
});

test('a natural culm checks its actual raised root and is replanted as a young shoot',()=>{
 const s=grove();
 B.cycleStep(s);
 const winner=B.liveShoots(s)[0];
 for(const q of B.liveShoots(s))if(q!==winner)q.U=.05;
 const cal=F.Environment.calendar(s),box=at({x:winner.x,y:winner.y+.035});
 s.environment.calendar.start-=F.Environment.SEASON_LEN*2-cal.into;
 B.cycleStep(s,()=>[box]);
 const [young]=B.culmState(s).young;
 assert.ok(young);
 assert.ok(!W.inside(s,young,box));
 assert.equal(young.size,B.CYCLE.YOUNG_MIN);
 assert.equal(s.world.bambooCycle.young.length,1);
 const oldPoint=at(young);
 B.replant(s,[oldPoint]);
 assert.ok(!W.inside(s,B.culmState(s).young[0],oldPoint));
 assert.equal(s.world.bambooCycle.young.length,1);
 assert.ok(F.valid(s));
});
