const {test}=require('node:test'),assert=require('node:assert/strict');
const web='../../app/src/main/assets/web';
const F=require(web+'/engine'),AfterRain=require(web+'/after-rain'),Today=require(web+'/today');

function clearingRain(){
 const s=F.create(0,17),p=s.individuals[0],soil=s.patches.find(z=>z.id==='crevice');
 s.worldTick=250;s.started=true;s.environment.tutorialDone=true;s.recruitment.nextAttempt=1e9;
 Object.assign(p,{x:.44,y:.52,B:52,energy:82,mood:82,nutrition:62});
 Object.assign(s.weather,{kind:'rain',remaining:200,wind:12,intensity:60,transition:0,rainEpoch:1});
 const initial=F.totalWater(s);
 F.advance(s,120);
 assert.ok(F.Shelter.inside(s,p));
 assert.equal(soil.W,0,'the soil is not saturated');
 assert.ok(soil.rainPocket>=.6&&soil.rainPocket<=AfterRain.POCKET_CAP);
 const l=s.ledger;
 assert.ok(Math.abs(F.totalWater(s)-(initial+l.rain+l.snow+l.condensation+l.spring-l.evaporation-l.outflow-l.physiology))<1e-6);
 Object.assign(s.weather,{kind:'cloud',remaining:160,wind:8,intensity:0,transition:10,lastRainEnd:s.worldTick,lastRainEpoch:1});
 Object.assign(s.environment,{precipFrom:{rain:.6},windFrom:12,windTarget:8});
 return s;
}

function waitForSplash(s){
 for(let i=0;i<45&&!AfterRain.live(s);i++)s=F.copyForTick(F.step(s));
 assert.ok(AfterRain.live(s),'a friend must walk out of the real shelter to the rainwater');
 return s;
}

test('after a real shelter exit, water from the rain yields one four-second splash and a Today entry',()=>{
 let s=clearingRain();
 for(let i=0;i<45&&!AfterRain.outing(s);i++)s=F.copyForTick(F.step(s));
 const walking=Today.collect(s).now;
 assert.match(walking.text,/걸어가고 있어요/);
 s=waitForSplash(s);
 const {started,point}=AfterRain.live(s);
 assert.equal(F.Environment.precipitation(s,'rain'),0);
 assert.deepEqual(Today.collect(s).now.target,walking.target);
 assert.equal(Today.collect(s).now.id,walking.id);
 assert.match(Today.collect(s).now.text,/물웅덩이에서 물장구/);
 for(let second=0;second<4;second++){
  assert.equal(s.worldTick-started,second);
  assert.equal(s.individuals[0].motion.kind,'splash');
  assert.equal(s.individuals[0].motion.water,0);
  s=F.copyForTick(F.step(s));
 }
 assert.equal(AfterRain.live(s),null);
 const [done]=s.events.filter(e=>e.type==='after-rain');
 assert.equal(done.tick-started,4);
 const finished=Today.collect(s).history.find(e=>e.text===done.text);
 assert.deepEqual(finished.target,{point});
 assert.equal(finished.liveId,walking.id);
 F.valid(s);
 const loaded=F.migrate(JSON.parse(JSON.stringify(s)));
 const p=loaded.individuals[0];
 assert.equal(loaded.weather.afterRainPlayedAt,loaded.weather.lastRainEnd);
 AfterRain.observeExit(loaded,p,loaded.shelters.facilities[0].id);
 F.advance(loaded,15);
 assert.equal(loaded.events.filter(e=>e.type==='after-rain').length,1);
});

test('no event is scheduled without standing water; renewed rain, picking up and needs stop play',()=>{
 const dry=clearingRain();
 for(const z of dry.patches){z.W=0;delete z.rainPocket;}
 dry.environment.precipFrom.rain=0;
 F.advance(dry,60);
 assert.equal(dry.weather.afterRainPlayedAt,undefined);
 assert.ok(!dry.events.some(e=>e.type==='after-rain'));
 for(const reason of ['rain','held','thirst','layout','dried']){
  const s=waitForSplash(clearingRain()),p=s.individuals[0];
  if(reason==='rain')Object.assign(s.weather,{kind:'rain',intensity:65});
  if(reason==='thirst')p.B=18;
  if(reason==='layout')s.layoutRevision++;
  if(reason==='dried'){const z=s.patches.find(z=>z.id==='crevice');z.W=0;delete z.rainPocket;}
  F.step(s,{held:reason==='held'?p.id:null});
  assert.equal(AfterRain.live(s),null,reason);
  assert.ok(!s.events.some(e=>e.type==='after-rain'),reason);
 }
});

test('standing rainwater survives saving and storage, and dries only while exposed',()=>{
 const s=F.migrate(JSON.parse(JSON.stringify(clearingRain()))),soil=s.patches.find(z=>z.id==='crevice');
 assert.ok(soil.rainPocket>.6);
 const water=F.totalWater(s),amount=soil.rainPocket;
 F.storeObject(s,'crevice');
 assert.equal(F.totalWater(s),water);
 F.advance(s,90);
 assert.equal(s.objects.stored.find(z=>z.id==='crevice').rainPocket,amount);
 F.unstoreObject(s,'crevice');F.advance(s,100);
 assert.ok((s.patches.find(z=>z.id==='crevice').rainPocket??0)<amount);
 F.valid(s);
});

test('opening a save mid-activity does not duplicate that rainfall’s splash',()=>{
 const s=waitForSplash(clearingRain());
 const saved=F.migrate(JSON.parse(JSON.stringify(s)));
 assert.equal(AfterRain.live(saved),null);
 assert.equal(saved.weather.afterRainPlayedAt,s.weather.lastRainEnd);
 AfterRain.observeExit(saved,saved.individuals[0],saved.shelters.facilities[0].id);
 F.advance(saved,40);
 assert.ok(!saved.events.some(e=>e.type==='after-rain'));
});
