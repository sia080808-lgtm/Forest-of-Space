const T=require('../../app/src/main/assets/web/traits.js'),{test}=require('node:test'),a=require('node:assert/strict'),F=require('../../app/src/main/assets/web/engine.js'),W=F.Weather,N=require('../../app/src/main/assets/web/neolbi.js'),Q=require('../../app/src/main/assets/web/stage2-fixtures.js');
const near=(x,y)=>a.ok(Math.abs(x-y)<1e-7,`${x} != ${y}`);
function fixed(){const s=F.create(0,19);s.started=true;s.worldTick=601;const p=s.individuals[0];Object.assign(p,{x:.5,y:.4,B:60,Q:16});return [s,p];}
function sheltered(){const s=Q.make('WX01');F.advance(s,5);a.equal(s.social.sessions[0]?.phase,'rest');return s;}
test('WX-AC02 exact root boundaries, sixty-second grace and residual burden',()=>{// v2.28: the over-wet build-up (+2/min) scales by the species trait (리들리 1.3); recovery (-4/min) does not
 for(const [r,seconds,expected]of [[80,120,2*T.of('ridley').wet],[79.99,120,0],[60,60,0],[59.99,60,-4]]){const[s,p]=fixed();p.B=40;p.Q=r/5;p.burden=10;for(let i=0;i<seconds;i++)W.physiology(s,p);near(p.burden,10+expected);}const[s,p]=fixed();p.B=40;for(let i=0;i<60;i++)W.physiology(s,p);near(p.burden,0);p.Q=15.99;W.physiology(s,p);a.equal(p.wetSeconds,0);});
test('WX-AC03 recovery is latched through boundary changes and ends only after drying',()=>{const[s,p]=fixed();p.B=40;p.burden=40;W.physiology(s,p);a.equal(p.wetRecovery,true);p.burden=29;p.Q=12;W.physiology(s,p);a.equal(p.wetRecovery,true);p.Q=11.99;W.physiology(s,p);a.equal(p.wetRecovery,false);});
test('WX-AC05 wind has ten-second grace and exact rate, safe rest has no new injury',()=>{const[s,p]=fixed();s.weather.wind=75;p.Q=0;for(let i=0;i<10;i++)W.physiology(s,p);near(p.damage,0);for(let i=0;i<60;i++)W.physiology(s,p);near(p.damage,9*T.of('ridley').leaf);s.weather.wind=55;W.physiology(s,p);a.equal(p.gustExposure,10);s.weather.wind=49;W.physiology(s,p);a.equal(p.gustExposure,8);s.weather.wind=75;const before=p.damage;for(let i=0;i<30;i++)W.physiology(s,p,{safeCare:true});near(p.damage,before);});
test('WX-AC07 actual canopy has one reserved guest and uses approved geometry at every age',()=>{for(const xp of [0,8,40,115]){const s=Q.make('WX01');s.individuals.forEach(p=>p.xp=xp);F.advance(s,8);const h=s.individuals[1],r=s.individuals[0];a.ok(W.host(s,r));a.ok(N.canFit(h,r,r));const third=Q.pet(s,'third','ridley',.62,.43);s.individuals.push(third);F.advance(s,5);a.equal(s.social.sessions.filter(x=>x.type==='CANOPY').length,1);a.equal(third.protectedBy,undefined);F.valid(s);}});
test('WX-AC08 bracing reduces directional wind, never stacks, exits at seventy',()=>{const s=sheltered(),p=s.individuals[0],h=s.individuals[1];s.weather.wind=65;s.weather.wind_dir=0;F.step(s);near(p.weatherExposure.wind,39);near(p.weatherExposure.rain,.3);s.weather.wind_dir=Math.PI;near(W.wind(s,p),65);s.weather.wind_dir=0;s.weather.wind=70;F.step(s);a.equal(s.social.sessions.length,0);a.equal(h.canopyProgress,0);a.equal(p.target,'shelter');a.equal(W.host(s,p),null);});
test('WX-AC08 bracing cannot reset on a brief lull and cannot start a new session in high wind',()=>{const s=sheltered(),h=s.individuals[1];s.weather.wind=65;F.advance(s,4);a.equal(h.braceSeconds,4);s.weather.wind=59;F.step(s);a.equal(h.braceSeconds,4);s.weather.wind=65;F.advance(s,6);a.equal(h.braceSeconds,10);a.equal(s.social.sessions.length,0);const n=Q.make('WX01');n.weather.wind=65;F.advance(n,5);a.equal(n.social.sessions.length,0);});
test('WX-AC01 protection partitions actual rainfall and never creates water',()=>{const s=sheltered(),initial=F.totalWater(s),ledger=F.clone(s.ledger);for(let i=0;i<240;i++){F.step(s);F.valid(s);}const diff=k=>s.ledger[k]-ledger[k];near(F.totalWater(s),initial+diff('rain')+diff('spring')-diff('outflow')-diff('evaporation')-diff('physiology'));a.ok(W.rainFraction(s,s.patches[0])<=.5);});
test('sustained exposed rain raises body uptake while retaining shelter protection and the finite rainfall cap',()=>{
 const [s,p]=fixed();
 Object.assign(p,{x:.55,y:.79,B:60,wetFilm:0});
 const d=q=>Math.hypot(q.x-p.x,q.y-p.y);
 const patch=()=>s.patches.reduce((closer,q)=>d(closer)<=d(q)?closer:q);
 const uptake=rain=>W.rainReceipts(s,patch(),1,rain)[0][1];
 a.equal(W.rainCover(s,p),0);
 const light=uptake(.20),steady=uptake(.35),heavy=uptake(.60);
 p.wetFilm=.85;
 near(uptake(.20),light);
 a.ok(uptake(.35)>steady);
 near(uptake(.60),heavy*3);

 const second={...F.clone(p),id:'rain-buddy',B:99.98};
 s.individuals.push(second);
 const supply=.075, receipts=W.rainReceipts(s,patch(),supply,.60);
 near(receipts.reduce((total,[,water])=>total+water,0),supply);
 a.ok(receipts.every(([friend,water])=>friend.B+water<=100));

 const home=s.shelters.facilities[0],seat=F.Shelter.seat(s,home,p);
 Object.assign(p,seat,{shelter:{phase:'restingInside',facilityId:home.id,...seat}});
 const underRoof=uptake(.80);
 near(W.rainCover(s,p),.90);
 p.wetFilm=0;
 near(uptake(.80),underRoof);
 a.ok(underRoof<heavy);
});
test('WX-AC03 wet roots under an umbrella still require drainage, not instant cure',()=>{const s=sheltered(),r=s.individuals[0];r.Q=18;r.burden=40;r.wetSeconds=100;F.step(s);a.ok(r.Q>17);a.ok(r.burden>=40);a.equal(r.wetRecovery,true);a.equal(s.social.sessions.length,0);a.equal(r.target,'shelter');});
test('WX-AC06 save migration preserves physiology, nickname and cooldowns, cancels reservations',()=>{const s=sheltered(),r=s.individuals[0],h=s.individuals[1];r.gustExposure=8;h.braceSeconds=4;h.name='나만의 넓이';h.customName=true;const before=F.totalWater(s),next=F.migrate(s);near(F.totalWater(next),before);a.equal(next.individuals[0].gustExposure,8);a.equal(next.individuals[1].braceSeconds,4);a.equal(next.individuals[1].name,'나만의 넓이');a.equal(next.social.sessions.length,0);a.equal(W.host(next,next.individuals[0]),null);const old=F.clone(s);old.rules='SRS-2.9-stage2';old.individuals[1].name='넓이';delete old.individuals[1].customName;for(const p of old.individuals)for(const k of ['gustExposure','braceSeconds','windCalmSeconds','wet85Seconds','wetFilm','wetRecovery','leafRecovery'])delete p[k];delete old.weather.wind_dir;const migrated=F.migrate(old);a.equal(migrated.individuals[1].name,'엘레판');a.equal(migrated.individuals[1].braceSeconds,0);near(F.totalWater(migrated),before);});
test('WX-AC06 closing app applies only safe elapsed-time recovery and rejected writes are atomic',()=>{const s=sheltered(),p=s.individuals[0];p.gustExposure=10;p.braceSeconds=8;p.damage=25;const before=F.clone(s);a.throws(()=>F.transaction(s,n=>n.individuals[0].damage=0,()=>false));a.deepEqual(s,before);F.pause(s,1000);F.resume(s,2000);a.equal(p.gustExposure,10);a.equal(p.braceSeconds,8);a.equal(p.damage,25);F.pause(s,2000);F.resume(s,22000);a.equal(p.braceSeconds,8);});
test('WX-AC09 cancellation and unoccupied space leave no protection',()=>{const s=sheltered(),h=s.individuals[1];F.Social.cancel(s,h.id);a.equal(h.canopyProgress,0);a.equal(W.host(s,s.individuals[0]),null);a.equal(W.rainCover(s,{x:.489475,y:.411328125}),0);});
test('WX-AC10 canopy keeps its logical state at animation loop boundaries',()=>{for(const t of [0,5.99,6,12,99])near(N.Motion.pose('umbrella',t,{canopy:1,rain:true}).open,1);});
test('rain canopy replaces an old walk on both cards and releases both friends at bedtime',()=>{
 const s=Q.make('WX01'),[guest,host]=s.individuals;
 guest.species='bosong';guest.name='베이치';
 for(const p of [host,guest])p.stroll={x:.8,y:.5,since:s.worldTick,deadline:s.worldTick+90,linger:15};
 F.advance(s,6);a.ok(W.host(s,guest));
 for(const p of [host,guest])a.equal(p.stroll,undefined);
 a.match(F.Social.canopyReason(s,host),/비를 막아/);a.match(F.Social.canopyReason(s,guest),/잎 아래에서 쉬고/);
 // Stale strolls can also be present in a game already running the previous version.
 for(const p of [host,guest])Object.assign(p,{action:'wander',actionSeconds:0,stroll:{x:.8,y:.5,since:745,deadline:835,linger:12}});
 s.worldTick=749;F.step(s);
 a.ok(!s.social.sessions.some(a=>a.type==='CANOPY'));
 for(let i=0;i<75;i++)F.step(s);
 for(const p of [host,guest]){a.equal(p.stroll,undefined);a.equal(p.objectTask?.reason,'sleep');}
 F.valid(s);
});

test('drizzle defers drinking only if it can restore the friend within two minutes; downpours keep the shelter priority',()=>{
 for(const [species,B,roof,intensity,remaining,expected] of [
  ['ridley',33,false,35,180,null],
  ['ridley',33,false,35,20,'water'],
  ['ridley',30,false,35,180,'water'],
  // two points under her own lower limit, as 33 was under the shared 35
  ['maria',require('../../app/src/main/assets/web/vitals').band({species:'maria',xp:0}).lo-2,false,35,180,'water'],
  ['ridley',30,true,35,180,'water'],
  ['ridley',30,false,60,180,'shelterRain'],
 ]){
  const s=F.create(0,7),p=s.individuals[0],rock=F.Objects.patch(s,'rock');
  s.started=true;s.worldTick=1250;s.environment.tutorialDone=true;s.recruitment.nextAttempt=1e9;
  Object.assign(s.climate,{L:30,T:60});
  Object.assign(s.weather,{kind:'rain',intensity,wind:20,remaining,transition:0});
  Object.assign(p,{species,B,x:rock.x,y:rock.y});
  if(roof){
   const home=s.shelters.facilities[0],seat=F.Shelter.seat(s,home,p);
   Object.assign(p,{x:seat.x,y:seat.y,shelter:{phase:'restingInside',facilityId:home.id,x:seat.x,y:seat.y,units:F.Shelter.units(p)}});
  }
  // Capture the decision before the short rain case reaches its next weather period.
  F.advance(s,15,{visible:false});
  a.equal(p.objectTask?.reason??null,expected,[species,B,roof,intensity,remaining].join(' '));
  if(roof)a.ok(!F.Shelter.inside(s,p),'a dry friend leaves the shelter for water');
 }
});
