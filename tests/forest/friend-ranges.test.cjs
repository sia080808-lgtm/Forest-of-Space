const {test}=require('node:test');
const assert=require('node:assert/strict');
const F=require('../../app/src/main/assets/web/engine');
const Admin=require('../../app/src/main/assets/web/admin');
const {World,Objects,Space,MeadowGobi,MeadowPuddles}=F;

function forest({wet=true,bridge=true,point={x:1.87,y:2.74}}={}){
 const s=F.create(0,7);
 s.started=true;s.environment.tutorialDone=true;s.recruitment.nextAttempt=1e9;s.sunlight.balance=500;
 for(const id of World.ADMIN_AREAS.slice(0,-1))Admin.run(F,s,'area',id,true);
 if(bridge)F.placeStreamCrossing(s,{x:1.58,y:2.44});
 Admin.run(F,s,'season',1);Admin.run(F,s,'time','morning');Admin.run(F,s,'weather','sun');Admin.run(F,s,'wind',5);
 s.weather.remaining=240;
 MeadowGobi.step(s);
 const g=s.world.meadowGobi;
 if(wet)g.mounds.push({id:'gobi-soil-'+g.nextMound++,x:1.23,y:3.47,U:1.5,W:0,born:s.worldTick,until:s.worldTick+500});
 s.world.meadowPuddles=MeadowPuddles.active(s).map(z=>({...z,water:wet?z.capacity:0}));
 Object.assign(s.individuals[0],{...point,B:58,nutrition:63,energy:77,windMeadowAfter:0});
 F.valid(s);
 return s;
}
const choose=(s,p)=>Objects.choose(s,p,()=>.65);

test('a friend crosses on foot, stays for available water and food, then leaves the dry meadow',()=>{
 const s=forest({point:{x:1.76,y:2.05}}),p=s.individuals[0],id=p.id;
 choose(s,p);
 assert.equal(p.stroll?.areaVisit,'meadow');
 F.step(s);
 const loaded=F.migrate(JSON.parse(JSON.stringify(s)),0),walker=loaded.individuals[0];
 assert.equal(walker.id,id);
 assert.deepEqual(walker.stroll,p.stroll);
 let visits=0,usedCrossing=false;
 for(let i=0;i<180;i++){
  F.step(loaded);
  usedCrossing||=!!World.streamStep(loaded,walker);
  if(walker.y>=World.SOUTH_STREAM.end)visits++;
 }
 assert.ok(usedCrossing);
 assert.ok(visits>=135,'the same friend stays after arriving and wrapping up the stroll');
 assert.ok(Number.isSafeInteger(walker.areaMemories?.meadow));
 for(const pool of MeadowPuddles.active(loaded))pool.water=0;
 loaded.world.meadowGobi.mounds.length=0;
 let returned=false;
 for(let i=0;i<240&&!returned;i++){
  F.step(loaded);
  returned=walker.y<2.20;
 }
 assert.ok(returned,'when local care disappears the same friend goes elsewhere');
 F.valid(loaded);
});

test('a familiar available companion changes the next outing without a preset area',()=>{
 const base=forest({wet:false}),p=base.individuals[0];
 const buddy={...F.clone(p),id:'buddy',name:'친구',x:1.84,y:3.54};
 base.individuals.push(buddy);
 const bonded=F.clone(base),[walker,friend]=bonded.individuals;
 bonded.objects.friendships={[Objects.pairKey(walker,friend)]:{
  ids:[walker.id,friend.id].sort(),points:8,last:bonded.worldTick,today:1,day:Math.floor(bonded.worldTick/1200)
 }};
 choose(base,p);
 assert.notEqual(p.stroll?.areaVisit,'meadow');
 choose(bonded,walker);
 assert.equal(walker.stroll?.areaVisit,'meadow');
 assert.ok(Space.distance(walker.stroll,friend)<.31&&Space.distance(walker.stroll,friend)>.14);
 F.valid(bonded);
});

test('regional trips respect the real creek crossing and give way to an urgent drink',()=>{
 const point={x:1.76,y:2.05};
 const noBridge=forest({point,bridge:false}),blocked=noBridge.individuals[0];
 choose(noBridge,blocked);
 assert.notEqual(blocked.stroll?.areaVisit,'meadow');
 const s=forest({point}),p=s.individuals[0];
 choose(s,p);
 assert.equal(p.stroll?.areaVisit,'meadow');
 p.B=17;
 F.step(s);
 assert.equal(p.stroll?.areaVisit,undefined);
 assert.equal(p.action,'drink');
 F.valid(s);
});
