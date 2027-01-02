'use strict';
const {test}=require('node:test'),a=require('node:assert/strict');
const F=require('../../app/src/main/assets/web/engine');
const A=require('../../app/src/main/assets/web/admin');
const {Objects:O,World:W,MeadowGobi:G}=F;
function meadow(species,stock=.001){
 const s=F.create(0,25);s.started=true;s.sunlight.balance=500;
 for(const area of W.ADMIN_AREAS)A.run(F,s,'area',area,true);
 A.run(F,s,'season',2);A.run(F,s,'time','morning');A.run(F,s,'weather','sun');A.run(F,s,'wind',5);
 F.placeStreamCrossing(s,{x:1.58,y:2.44});
 const p=s.individuals[0];
 Object.assign(p,{species,x:1.56,y:W.SOUTH_SCROLL_END-.1,B:55,nutrition:16,energy:80});
 G.step(s);
 const g=s.world.meadowGobi;
 const mound={id:'gobi-soil-'+g.nextMound++,x:.93,y:3.70,U:stock,W:0,born:s.worldTick,until:s.worldTick+500};
 g.mounds.push(mound);
 return {s,p,mound};
}
test('every species walks past trace meadow food for stocked compost and does not turn back',()=>{
 for(const [species] of F.SPECIES){
  const {s,p}=meadow(species);
  for(let t=0;t<12;t++){F.step(s);a.equal(p.objectTask?.object,'litter',species+' '+t);}
 }
});
test('30 seconds without net gain prompts a different meal and does not pull the friend back',()=>{
 for(const [species] of F.SPECIES){
  const {s,p,mound}=meadow(species,4);
  const q=O.option(s,p,mound.id,'nutrition','nutrition');a.ok(!q.fail,species);
  Object.assign(p,{x:q.x,y:q.y,action:'feed',target:q.object});
  p.objectTask={...q,arrived:true,grade:1,since:s.worldTick,serial:s.objects.nextSession++,remaining:25,deadline:s.worldTick+60};
  p.motion={tick:s.worldTick};const requests=[];
  O.receive(s,p,requests);O.grant(requests);a.ok(p.motion.nutrition>0);
  p.nutrition=15.99;
  const save=F.clone(s);s.worldTick+=29;
  O.choose(s,p,()=>.5);a.equal(p.target,mound.id,species);
  s.worldTick++;O.choose(s,p,()=>.5);a.equal(p.target,'litter',species);
  s.worldTick+=5;O.choose(s,p,()=>.5);a.equal(p.target,'litter',species);
  const fed=save.individuals[0];fed.nutrition+=.4;save.worldTick+=30;
  O.choose(save,fed,()=>.5);a.equal(fed.target,mound.id,species);
 }
});

test('wet silvergrass with no alternative keeps its real debit, then switches on the next review',()=>{
 const {s,p,mound}=meadow('superbum');
 const bed=O.patch(s,'litter');bed.U=0;bed.O=0;
 s.world.meadowGobi.mounds=[];
 const pile={id:'pile:60',kind:'silvergrass',sector:F.Litter.sectorOf(mound),
  x:mound.x,y:mound.y,O:5,put:5,U:0,S:90,cap:100,W:0,playBoostUntil:0,born:0,look:0};
 F.Litter.piles(s).push(pile);
 const perTick=F.Litter.rates(s,pile).perMinute/60;
 a.ok(perTick<F.Vitals.NUTRITION_USE);
 pile.U=perTick;
 const q=O.option(s,p,pile.id,'nutrition','nutrition');a.ok(!q.fail,q.fail);
 Object.assign(p,{x:q.x,y:q.y,action:'feed',target:q.object});
 p.objectTask={...q,grade:1,since:s.worldTick,serial:s.objects.nextSession++,remaining:25,deadline:s.worldTick+60};
 const start=s.worldTick,initial=p.nutrition;
 for(let i=0;i<=30;i++){
  s.worldTick=start+i;pile.U=perTick;pile.O-=perTick;
  p.motion={tick:s.worldTick};O.choose(s,p,()=>.5);
  a.equal(p.target,pile.id);a.doesNotMatch(O.reason(s,p),/양분을 얻고/);
  p.nutrition-=F.Vitals.NUTRITION_USE;
  const requests=[];O.receive(s,p,requests);O.grant(requests);
  a.equal(pile.U,0);a.match(O.reason(s,p),/양분을 얻고/);
 }
 a.ok(p.nutrition<initial);
 bed.U=8;
 for(let i=31;i<=60;i++){
  s.worldTick=start+i;pile.U=perTick;
  O.choose(s,p,()=>.5);
  a.equal(p.target,i<60?pile.id:bed.id,i+' seconds');
 }
});
