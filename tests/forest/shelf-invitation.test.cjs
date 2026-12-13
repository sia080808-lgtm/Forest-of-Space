const {test}=require('node:test');
const assert=require('node:assert/strict');
const F=require('../../app/src/main/assets/web/engine');
const Quiet=require('../../app/src/main/assets/web/quiet-social');
const O=F.Objects;
const id='stone-shelf-2',ordinaryGoal={x:2.42,y:1.665};

function scene({care=false,points=3}={}){
 const s=F.create(0,18),host=s.individuals[0];
 const guest={...F.clone(host),id:'ellisii-18',name:'엘리시',species:'bonbon',personality:F.personality('ellisii-18')};
 s.individuals.push(guest);
 s.started=true;s.environment.tutorialDone=true;s.recruitment.nextAttempt=1e9;
 s.worldTick=7199;F.World.openLake(s);F.step(s);F.Shelter.discoverSouth(s);s.worldTick=7380;
 Object.assign(s.environment,{climate:'C01',climateMode:'fixed'});
 delete s.environment.climateBlend;delete s.environment.climateFrom;s.climate.T=60;
 Object.assign(s.weather,{kind:'sun',wind:8,intensity:0,remaining:240,transition:0});
 F.layout(s,{[id]:{x:2.03,y:1.54,flip:true}});
 s.objects.friendships={[O.pairKey(host,guest)]:{ids:[host.id,guest.id].sort(),points,day:6,today:1,last:7250}};
 for(const p of s.individuals){
  delete p.motion;delete p.walkPlan;delete p.objectTask;delete p.objectWait;delete p.shelfAfter;
  Object.assign(p,{B:60,nutrition:65,energy:66,mood:85,action:'wander',target:null,actionSeconds:0,
   nextObjectChoice:7440,socialUntil:7440,shelter:{phase:'outside',since:7356}});
 }
 const first=F.World.shelfSeat(F.World.stoneShelf(s,id),1);
 Object.assign(host,{...first,stroll:{...first,shelf:1,shelfId:id,far:true,since:7372,arrivedAt:7377,deadline:7470,linger:28}});
 Object.assign(guest,{x:1.63,y:1.665,stroll:{...ordinaryGoal,since:7376,deadline:7465,linger:21}});
 if(care)Object.assign(guest,{B:26,x:2.03,nextObjectChoice:0});
 return F.valid(s);
}

const step=(s,options)=>F.step(F.copyForTick(s),options);

test('a seated friend gestures before a familiar passer takes exactly the spare seat',()=>{
 let s=scene(),control=F.clone(s);
 for(let i=0;i<8&&!s.individuals[1].stroll.invitedBy;i++){
  s=step(s);control=step(control,{shelfInviteOnScreen:null});
 }
 const [host,guest]=s.individuals;
 assert.equal(host.motion.quietLook?.kind,'shelf-invite');
 assert.equal(guest.motion.quietLook?.kind,'shelf-answer');
 assert.equal(guest.stroll.invitedBy,host.id);
 assert.deepEqual([guest.stroll.shelfId,guest.stroll.shelf],[id,2]);
 assert.match(O.reason(s,host),/옆자리를 권했어요/);
 assert.equal(host.stroll.arrivedAt,7377);
 assert.equal(host.stroll.linger,28);
 assert.deepEqual(guest.motion.path,control.individuals[1].motion.path);
 assert.equal(control.individuals[1].stroll.x,ordinaryGoal.x);
 assert.ok(Quiet.glance(s,host,host,.21,false,()=>true)?.amount>.9);
 assert.ok(Quiet.glance(s,host,host,.71,false,()=>true)?.amount>.9);
 assert.equal(Quiet.glance(s,host,host,.71,true,()=>true)?.amount,0);
 assert.equal(O.affinity(s,host,guest),3);
 F.valid(s);
 s=F.migrate(JSON.parse(JSON.stringify(s)));
 for(let i=0;i<12&&!O.shelfPose(s,s.individuals[1]);i++)s=step(s);
 assert.ok(s.individuals.every(p=>O.shelfPose(s,p)?.back));
 assert.equal(s.individuals[1].stroll.invitedBy,undefined);
 assert.equal(s.individuals[0].motion.quietLook?.kind,'shelf');
 assert.equal(O.affinity(s,...s.individuals),3);
 F.valid(s);
});

test('a passer drinking or unfamiliar keeps the original route',()=>{
 for(const options of [{care:true},{points:2}]){
  let s=scene(options),control=F.clone(s);
  for(let i=0;i<14;i++){
   s=step(s);control=step(control,{shelfInviteOnScreen:null});
   assert.deepEqual(s,control);
  }
 }
});

test('a departing inviter frees the reserved seat before the passer sits',()=>{
 let s=scene();
 for(let i=0;i<8&&!s.individuals[1].stroll.invitedBy;i++)s=step(s);
 assert.ok(s.individuals[1].stroll.invitedBy);
 s.individuals[0].B=32;
 s=step(s);
 assert.equal(s.individuals[0].stroll?.shelf,undefined);
 assert.equal(s.individuals[1].stroll?.shelf,undefined);
 assert.equal(O.affinity(s,...s.individuals),3);
 F.valid(s);
});

test('an already reserved seat or nearly finished rest leaves the passing friend alone',()=>{
 for(const occupied of [true,false]){
  let s=scene();
  const [host,guest]=s.individuals;
  if(occupied){
   const other={...F.clone(guest),id:'other-walker',x:1.73,y:1.84};
   const second=F.World.shelfSeat(F.World.stoneShelf(s,id),2);
   other.stroll={...second,shelf:2,shelfId:id,far:true,since:7379,deadline:7470,linger:28};
   s.individuals.push(other);
  }else host.stroll.arrivedAt=s.worldTick-23;
  let control=F.clone(s);
  for(let i=0;i<8;i++){
   s=step(s);control=step(control,{shelfInviteOnScreen:null});
   assert.deepEqual(s,control);
  }
 }
});
