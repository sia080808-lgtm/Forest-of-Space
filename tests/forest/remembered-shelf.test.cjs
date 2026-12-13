const {test}=require('node:test');
const assert=require('node:assert/strict');
const F=require('../../app/src/main/assets/web/engine');
const O=F.Objects;
const learnedShelf='stone-shelf-2';
const alternateShelf='stone-shelf-3';

function start(){
 const s=F.create(0,18);
 const friend=F.clone(s.individuals[0]);
 s.individuals.push({...friend,id:'ellisii-18',species:'bonbon',name:'엘리시',personality:F.personality('ellisii-18')});
 s.started=true;s.environment.tutorialDone=true;s.recruitment.nextAttempt=1e9;
 s.worldTick=7199;F.World.openLake(s);F.step(s);F.Shelter.discoverSouth(s);
 Object.assign(s.environment,{climate:'C01',climateMode:'fixed'});
 delete s.environment.climateBlend;delete s.environment.climateFrom;
 s.climate.T=60;
 F.layout(s,{[learnedShelf]:{x:2.03,y:1.54,flip:true},[alternateShelf]:{x:1.45,y:1.58,flip:false}});
 return s;
}

function prepare(s,tick){
 s.worldTick=tick;
 Object.assign(s.weather,{kind:'sun',wind:8,intensity:0,remaining:240,transition:0});
 for(const p of s.individuals){
  delete p.motion;delete p.walkPlan;delete p.objectTask;delete p.objectArrived;delete p.objectWait;
  Object.assign(p,{B:58,nutrition:65,energy:66,mood:85,action:'wander',target:null,actionSeconds:0,stroll:null,
   objectNeeds:{water:false,energy:false,nutrition:false,mood:false},shelter:{phase:'outside',since:tick-30},
   nextObjectChoice:tick+45,socialUntil:tick+45});
 }
}

function seatVisit(s,id,slot){
 const tick=s.worldTick;
 return {...F.World.shelfSeat(F.World.stoneShelf(s,id),slot),shelf:slot,shelfId:id,far:true,
  since:tick-6,deadline:tick+110,linger:28};
}

function completeRest(s,tick){
 prepare(s,tick);
 const [host,guest]=s.individuals;
 const first=seatVisit(s,learnedShelf,1),second=seatVisit(s,learnedShelf,2);
 Object.assign(host,{x:first.x,y:first.y,stroll:{...first,arrivedAt:tick-3}});
 Object.assign(guest,{x:second.x-.12,y:second.y+.19,stroll:second});
 for(let i=0;i<37;i++){
  s=F.step(F.copyForTick(s));
  if(s.individuals.every(p=>!p.stroll?.shelf))return s;
 }
 assert.fail('Both friends should finish their shared rest');
}

function reunion(){
 const first=completeRest(start(),7380);
 const second=completeRest(first,7602);
 const s=F.migrate(JSON.parse(JSON.stringify(second)));
 const [host,guest]=s.individuals;
 assert.deepEqual(s.objects.friendships[O.pairKey(host,guest)].shelfRests,{[learnedShelf]:{count:2,last:7627}});
 prepare(s,8602);
 const firstSeat=seatVisit(s,learnedShelf,1);
 Object.assign(host,{x:firstSeat.x,y:firstSeat.y,stroll:{...firstSeat,arrivedAt:s.worldTick-3}});
 Object.assign(guest,{x:1.72,y:1.71,nextObjectChoice:s.worldTick});
 s.rng.behavior=147926525;
 F.valid(s);
 return s;
}

test('normal play can reunite the same pair at the exact shelf after saving and loading',()=>{
 let remembered=reunion(),ordinary=F.clone(remembered);
 const key=O.pairKey(...remembered.individuals);
 delete ordinary.objects.friendships[key].shelfRests;
 remembered=F.step(F.copyForTick(remembered));
 ordinary=F.step(F.copyForTick(ordinary));
 const walk=remembered.individuals[1].stroll;
 assert.deepEqual([walk?.shelfId,walk?.shelf,walk?.rememberedShelf],[learnedShelf,2,true]);
 assert.match(O.reason(remembered,remembered.individuals[1]),/친구와 쉬었던 돌 선반/);
 assert.equal(ordinary.individuals[1].stroll?.shelf,undefined);
 for(let i=0;i<4;i++)remembered=F.step(F.copyForTick(remembered));
 assert.ok(remembered.individuals.every(p=>O.shelfPose(remembered,p)?.back));
 assert.equal(remembered.objects.friendships[key].points,ordinary.objects.friendships[key].points);
 assert.equal(remembered.objects.friendships[key].shelfRests[learnedShelf].count,2);
 while(remembered.worldTick<8636)remembered=F.step(F.copyForTick(remembered));
 while(ordinary.worldTick<8636)ordinary=F.step(F.copyForTick(ordinary));
 assert.equal(remembered.objects.friendships[key].points,3);
 assert.equal(remembered.objects.friendships[key].shelfRests[learnedShelf].count,3);
 assert.ok(remembered.individuals.every(p=>!O.shelfPose(remembered,p)));
 assert.equal(ordinary.objects.friendships[key].points,2);
 F.valid(remembered);
});

test('a different shelf or an immediate need does not recall the shared rest',()=>{
 const different=reunion(),[host,guest]=different.individuals;
 const other=seatVisit(different,alternateShelf,1);
 Object.assign(host,{x:other.x,y:other.y,stroll:{...other,arrivedAt:different.worldTick-3}});
 assert.equal(O.shelfTarget(different,guest,()=>.84),null);

 const thirsty=reunion();
 thirsty.individuals[1].B=15;
 const after=F.step(F.copyForTick(thirsty)).individuals[1];
 assert.ok(!after.stroll?.shelf);
 assert.ok(after.objectNeeds.water);
});

test('a seated friend about to leave to drink does not trigger a reunion in the same tick',()=>{
 const s=reunion(),[host,guest]=s.individuals;
 host.B=38;
 assert.equal(O.shelfTarget(s,guest,()=>.84),null);
 assert.equal(host.objectNeeds.water,false);
 const [drinker,walker]=F.step(F.copyForTick(s)).individuals;
 assert.ok(!walker.stroll?.rememberedShelf);
 assert.ok(!drinker.stroll?.shelf);
 assert.ok(drinker.objectNeeds.water);
});
