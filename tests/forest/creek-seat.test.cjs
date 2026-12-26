'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const F=require('../../app/src/main/assets/web/engine.js');
const Creek=require('../../app/src/main/assets/web/creek-neighbors.js');
const Waterway=require('../../app/src/main/assets/web/waterway.js');
const Today=require('../../app/src/main/assets/web/today.js');
const {World,Environment,Trees,Objects,Space}=F;

const shortBank={pin:{x:1.309,y:2.370},start:{x:1.344,y:2.296}};
const farBank={pin:{x:1.251,y:2.546},start:{x:1.276,y:2.622}};
const sunnyPin={x:1.568,y:2.361};
const location=p=>({x:p.x,y:p.y});
const load=s=>F.migrate(JSON.parse(JSON.stringify(s)));

function garden({hot=false,bank=shortBank}={}){
 const s=F.create(0,26);
 s.started=true;
 Object.assign(s.environment,{tutorialDone:true,climateMode:'fixed',climate:hot?'C04':'C01'});
 s.environment.calendar.start=0;
 s.worldTick=hot?Environment.SEASON_LEN+330:2*Environment.SEASON_LEN+58;
 Object.assign(s.climate,{T:hot?90:61,H:hot?30:63,L:80});
 Object.assign(s.weather,{kind:'sun',wind:8,intensity:0,remaining:240,transition:0,lastRainEnd:-1000});
 s.recruitment.nextAttempt=1e9;
 assert.ok(World.openLake(s));
 assert.ok(F.Shelter.discoverSouth(s,undefined,{skipTime:hot}));
 if(!World.areaOpen(s,'creek'))assert.ok(World.openCreek(s));
 s.sunlight.balance=500;
 const id=Creek.nextId(s,Creek.SEAT);
 F.moveCreekProp(s,bank.pin,id);
 const [p]=s.individuals;
 Object.assign(p,{...bank.start,action:'wander',target:null,B:51,nutrition:70,energy:91,mood:65,moodSync:65,
  areaWalkAfter:1e9,nextObjectChoice:0,visualStage:3,xp:150});
 return {s,p,id,seat:Creek.at(s,id)};
}

function sit({s,p,id,seat}){
 for(let i=0;i<16&&p.stroll?.arrivedAt==null;i++)F.step(s);
 assert.equal(p.stroll?.creek,id);
 assert.ok(p.stroll.arrivedAt!=null);
 assert.deepEqual(location(p),location(seat));
 assert.equal(Objects.strollPose(s,p)?.pose,'sit');
}

test('a placed creek seat is bought once, reserved by a walker, and restored as the same item',()=>{
 const gardenState=garden(),{s,p,id,seat}=gardenState;
 const balance=s.sunlight.balance;
 assert.equal(balance,500-F.Sunlight.prices[Creek.SEAT]);
 sit(gardenState);
 assert.equal(Creek.seatFree(s,{...p,id:'another-friend'},seat),false);
 const saved=load(s);
 assert.deepEqual(saved.individuals[0].stroll,p.stroll);
 F.step(s);
 assert.match(Today.collect(s).now?.text,/물가 앉음돌/);
 for(let i=1;i<12;i++)F.step(s);
 assert.ok(!Creek.isSeat(p.stroll?.creek));
 assert.equal(p.motion.decorStepOff,Creek.SEAT_LIFT);
 assert.ok(!Today.collect(s).now?.id.startsWith('creek-seat:'));
 F.storeCreekProp(s,id);
 assert.ok(!Creek.at(s,id));
 const stored=load(s);
 F.moveCreekProp(stored,{...sunnyPin,flip:true},id);
 assert.equal(stored.sunlight.balance,balance);
 assert.ok(Creek.flipped(stored,id));
 assert.ok(Creek.at(stored,id).x>seat.x+.20);
 F.valid(stored);
});

test('rising rainwater interrupts a creek sit and the dry-bank exit persists on either side',()=>{
 for(const bank of [shortBank,farBank]){
  const gardenState=garden({bank}),{s,p,seat}=gardenState;
  sit(gardenState);
  s.world.streamWater={rise:.711,closed:false};
  Object.assign(s.weather,{kind:'rain',wind:10,intensity:64});
  F.step(s);
  assert.ok(Creek.seatWet(s,seat));
  assert.ok(p.motion.creekBankExit);
  assert.equal(p.motion.decorStepOff,Creek.SEAT_LIFT);
  assert.ok(p.motion.distance>0);
  const saved=load(s),[friend]=saved.individuals;
  for(let i=0;i<8&&friend.stroll?.creekBankExit;i++)F.step(saved);
  assert.ok(!friend.stroll?.creekBankExit);
  assert.ok(!Waterway.contains(World.streamWaterline(saved),friend));
  const bankProgress=(friend.x-seat.x)*seat.bankX+(friend.y-seat.y)*Space.ASPECT*seat.bankY;
  assert.ok(bankProgress>.12);
 }
});

test('in the heat a shaded creek seat wins over the nearer exposed one',()=>{
 const {s,p,id,seat}=garden({hot:true});
 const sunny=Creek.nextId(s,Creek.SEAT);
 F.moveCreekProp(s,sunnyPin,sunny);
 const willow=Trees.nextId(s,'willow');
 F.layout(s,{[willow]:{x:1.148,y:2.335}},{purchase:true});
 Trees.all(s).find(tree=>tree.id===willow).growthAge=Trees.MATURE_AGE;
 Object.assign(p,{x:1.579,y:2.257});
 assert.ok(Space.distance(p,Creek.at(s,sunny))<Space.distance(p,seat));
 assert.ok(Trees.effects(s,seat).willow&&!Trees.effects(s,Creek.at(s,sunny)).willow);
 assert.equal(Creek.seatDestination(s,p).creek,id);
 const cool=load(s);
 cool.climate.T=59;
 assert.equal(Creek.seatDestination(cool,cool.individuals[0]).creek,sunny);
 sit({s,p,id,seat});
});

test('a creek sitter turns only for a nearby moving kingfisher',()=>{
 const gardenState=garden(),{s,p}=gardenState;
 sit(gardenState);
 const glance=(second,fraction,reducedMotion=false)=>{
  const frame={...s,worldTick:second,settings:{...s.settings,reducedMotion}};
  return Creek.kingfisherGlance(p,Creek.frame(frame,Environment.calendar(frame),fraction).neighbors);
 };
 assert.equal(glance(7264,0),null);
 assert.ok(glance(7266,.45)?.amount>.35);
 assert.equal(glance(7269,.25),null);
 assert.equal(glance(7266,.45,true),null);
});

test('waterfront seat card reads the seated visitor, never the empty catalog fields',()=>{
 const cards=require('../../app/src/main/assets/web/object-cards.js');
 const setup=garden(),{s,id,p}=setup;
 assert.equal(cards.model(s,id).metrics[0].value,'없음');
 sit(setup);
 assert.equal(cards.model(s,id).metrics[0].value,p.name);
 assert.doesNotMatch(cards.render(s,id),/undefined|NaN/);
});
