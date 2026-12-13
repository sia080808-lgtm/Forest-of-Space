const {test}=require('node:test');
const assert=require('node:assert/strict');
const F=require('../../app/src/main/assets/web/engine');
const B=require('../../app/src/main/assets/web/meadow-butterfly');
const A=require('../../app/src/main/assets/web/admin');
const E=F.Environment;

function meadow(){
 const s=F.create(0,18);
 s.started=true;s.environment.tutorialDone=true;s.recruitment.nextAttempt=1e9;
 F.World.openLake(s);
 s.worldTick=7199;F.step(s,{visible:false});F.Shelter.discoverSouth(s);
 s.worldTick=5*E.SEASON_LEN+100;
 Object.assign(s.weather,{kind:'sun',wind:8,intensity:0,remaining:240,transition:0});
 while(B.interval(s,E.calendar(s))===null)s.worldTick++;
 return s;
}
const stem={x:.562,y:1.75,rootY:1.782};
const position={x:.60,y:1.785};

test('the butterfly visits the unlocked meadow in two calm spring and summer daylight windows',()=>{
 const s=meadow(),tick=s.worldTick;
 const start=B.interval(s,E.calendar(s));
 assert.equal(start,tick);
 assert.equal(E.calendar(s).id,'summer');
 Object.assign(s.weather,{kind:'rain',intensity:12});
 assert.equal(B.interval(s,E.calendar(s)),null);
 Object.assign(s.weather,{kind:'sun',wind:26,intensity:0});
 assert.equal(B.interval(s,E.calendar(s)),null);
 s.weather.wind=8;
 assert.equal(B.interval(s,{id:'autumn'}),null);
 assert.equal(B.interval(s,{id:'winter'}),null);
 assert.equal(B.interval(s,{id:'spring'}),null);
 const seen=new Set();
 const day=Math.floor(tick/E.DAY_SECONDS)*E.DAY_SECONDS;
 for(let i=0;i<E.DAY_SECONDS;i++){
  s.worldTick=day+i;
  const window=B.interval(s,E.calendar(s));
  if(window!==null){assert.ok(i<E.TIME_START.dusk);seen.add(window);}
 }
 assert.equal(seen.size,2);
 s.worldTick=tick;
 s.world.regions=s.world.regions.filter(r=>r!=='south');
 assert.equal(B.interval(s,E.calendar(s)),null);
});

test('spring leaf-out and snowmelt start one persistent brood',()=>{
 const s=meadow(),spring=E.YEAR*2;
 s.worldTick=spring+105;
 B.advance(s);
 assert.equal(s.environment.meadowBroodAt,undefined);
 s.worldTick=spring+430;
 const z=s.patches[0];z.snowWater=z.exposure*12*.55;
 F.step(s,{visible:false});
 assert.equal(s.environment.cherryThawTick,null);
 assert.equal(s.environment.meadowBroodAt,undefined);
 z.snowWater=0;
 F.step(s,{visible:false});
 const thaw=s.environment.cherryThawTick;
 s.worldTick=thaw+109;B.advance(s);
 assert.equal(s.environment.meadowBroodAt,undefined);
 s.worldTick++;B.advance(s);
 const brood=s.environment.meadowBroodAt;
 assert.equal(brood,s.worldTick);
 assert.equal(B.development(s,E.calendar(s)).kind,'larva');
 s.worldTick=brood+900;
 assert.equal(B.development(s,E.calendar(s)).kind,'chrysalis');
 const restored=F.migrate(F.clone(s),0);
 assert.deepEqual(B.development(restored,E.calendar(restored)),B.development(s,E.calendar(s)));
 const beforeStage=B.development(s,E.calendar(s));
 A.run(F,s,'time','noon');
 assert.equal(B.development(s,E.calendar(s)).kind,beforeStage.kind);
 assert.equal(s.worldTick-s.environment.meadowBroodAt,900);
});

test('a late melt keeps the same brood through summer and unfolds the adult in its first scheduled visit',()=>{
 const s=meadow(),spring=E.YEAR*2;
 s.worldTick=spring+3300;
 s.environment.cherryThawTick=s.worldTick-110;
 B.advance(s);
 const started=s.environment.meadowBroodAt;
 let cal=E.calendar(s);
 assert.equal(B.development(s,cal).kind,'larva');
 s.worldTick=started+960;
 delete s.environment.cherryThawTick;
 cal=E.calendar(s);
 assert.equal(cal.id,'summer');
 B.advance(s);
 assert.equal(s.environment.meadowBroodAt,started);
 const chrysalis=B.development(s,cal);
 assert.equal(chrysalis.kind,'chrysalis');
 assert.equal(B.interval(s,cal),null);
 s.worldTick=chrysalis.matureAt;
 while(B.interval(s,E.calendar(s))===null)s.worldTick++;
 const first=s.worldTick,adult=B.development(s,E.calendar(s));
 const host={pupa:{x:.60,y:1.77}},memo={};
 assert.equal(adult.kind,'adult');
 const emerging=B.frame(memo,s,first,stem,first+.7,true,()=>null,adult,host);
 const perched=B.frame(memo,s,first,stem,first+3.0,true,()=>null,adult,host);
 assert.equal(emerging.x,host.pupa.x);
 assert.equal(perched.x,stem.x);
 s.worldTick=spring+2*E.SEASON_LEN;B.advance(s);
 assert.equal(s.environment.meadowBroodAt,undefined);
});

test('the larva stays on its blade and a suspended chrysalis only sways around its attachment',()=>{
 const s=meadow();
 s.worldTick=Math.floor(s.worldTick/E.DAY_SECONDS)*E.DAY_SECONDS+250;
 const host={blade:{lower:{x:.61,y:1.77},upper:{x:.63,y:1.75},angle:-.7},pupa:{x:.6,y:1.76},depth:1.782};
 const time=s.worldTick,larva={kind:'larva'};
 const crawl=B.youngPose(s,larva,host,time);
 assert.equal(crawl.kind,'larva');
 assert.notDeepEqual(B.youngPose(s,larva,host,time+1.2).point,crawl.point);
 const still=B.youngPose(s,larva,host,time,true);
 assert.deepEqual(B.youngPose(s,larva,host,time+2,true),still);
 const pupa={kind:'chrysalis'};
 assert.equal(B.youngPose(s,pupa,host,time).point,host.pupa);
 s.settings.reducedMotion=true;
 assert.equal(B.youngPose(s,pupa,host,time).sway,0);
 s.environment.cherryThawTick=null;
 assert.equal(B.youngPose(s,pupa,host,time),null);
});

test('a real passing leisure walk makes one brief lift and a local glance without changing the save',()=>{
 const s=meadow(),p=s.individuals[0],memo={};
 const start=B.interval(s,E.calendar(s)),t=start+4;
 Object.assign(p,position,{B:59,nutrition:65,energy:74,burden:0,action:'wander',drinkCycle:false,
  shelter:{phase:'outside'},stroll:{x:.7,y:1.9},motion:{kind:'walk',distance:.032,tick:s.worldTick}});
 delete p.objectTask;
 const original=JSON.stringify(s);
 const far=B.frame(memo,s,start,stem,t,true,()=>({x:.62,y:1.9}));
 assert.equal(far.air,0);
 const from=B.frame(memo,s,start,stem,t+.2,true,()=>position);
 const flight=B.frame(memo,s,start,stem,t+.85,true,()=>position);
 assert.ok(flight.y<from.y-.02);
 assert.ok(flight.air>.5);
 assert.equal(flight.watch,p.id);
 assert.equal(B.glance(p,position,flight)?.kind,'butterfly');
 assert.equal(B.glance({id:'other'},position,flight),null);
 const landed=B.frame(memo,s,start,stem,t+2.2,true,()=>position);
 const stillThere=B.frame(memo,s,start,stem,t+2.8,true,()=>position);
 assert.equal(landed.air,0);
 assert.equal(stillThere.watch,undefined);
 assert.equal(landed.y,stem.y);
 assert.equal(JSON.stringify(s),original);
});

test('a watering task, reduced motion and a concealed seed head suppress lift and attention',()=>{
 const s=meadow(),p=s.individuals[0];
 const start=B.interval(s,E.calendar(s)),t=start+4;
 Object.assign(p,position,{B:59,nutrition:65,energy:74,burden:0,action:'wander',drinkCycle:false,
  shelter:{phase:'outside'},stroll:{x:.7,y:1.9},motion:{kind:'walk',distance:.032,tick:s.worldTick},
  objectTask:{reason:'water'}});
 assert.equal(B.frame({},s,start,stem,t,true,()=>position).watch,undefined);
 delete p.objectTask;
 s.settings.reducedMotion=true;
 const first=B.frame({},s,start,stem,t,true,()=>position);
 const later=B.frame({},s,start,stem,t+.6,true,()=>position);
 assert.deepEqual(later,first);
 assert.equal(first.air,0);
 assert.equal(B.frame({},s,start,null,t,true,()=>position),null);
});
