const {test}=require('node:test'),a=require('node:assert/strict'),F=require('../../app/src/main/assets/web/engine.js'),Sh=F.Shelter,Q=require('../../app/src/main/assets/web/stage2-fixtures.js');
const near=(x,y)=>a.ok(Math.abs(x-y)<1e-7,`${x} != ${y}`);
function solo(){return Q.make('SH01');}
function enter(s){for(let n=0;n<80&&!Sh.inside(s,s.individuals[0]);n++){F.step(s);F.valid(s);}a.ok(Sh.inside(s,s.individuals[0]));}
function seat(s,p,f=s.shelters.facilities[0]){const q=Sh.seat(s,f,p);a.ok(q);Object.assign(p,q);p.shelter={phase:'restingInside',facilityId:f.id,...q,units:Sh.units(p),since:s.worldTick,revision:f.revision};return p;}
test('SH-AC01 outside goal, threshold and moving frames never claim internal recovery',()=>{const s=solo(),p=s.individuals[0],f=s.shelters.facilities[0];Object.assign(p,Sh.entry(f));let entered=false;for(let n=0;n<60;n++){const old=p.energy;F.step(s);if(Sh.inside(s,p)){a.equal(p.motion.distance,0);a.equal(p.motion.kind,'rest');a.match(Sh.label(s,p),/안에서/);a.ok(p.energy>old);entered=true;break;}a.doesNotMatch(Sh.label(s,p),/안에서/);a.equal(p.motion.water,0);a.ok(p.energy<=old);a.notEqual(p.motion.kind,'rest');}a.ok(entered);});
test('SH-AC02 every age of both shipped rigs fits inside with no size reduction',()=>{for(const species of ['ridley','neolbi'])for(const st of [0,1,2,3]){const s=solo(),p=s.individuals[0];Object.assign(p,{species,xp:[0,8,40,115][st],visualStage:st});enter(s);a.equal(Sh.growth(p),[.65,.78,.9,1][st]);a.ok(Sh.outline(p).every(q=>Sh.inPoly(q,Sh.polygon(s.shelters.facilities[0]))));a.equal(Sh.fits(s.shelters.facilities[0],p,Sh.entry(s.shelters.facilities[0])),false);}});
test('SH-AC03 quarter units and physical geometry both constrain admission',()=>{const s=solo(),f=s.shelters.facilities[0];f.level=2;const p=s.individuals[0];seat(s,p);const r=Q.pet(s,'adult','ridley',.6,.6);Object.assign(r,{xp:115,visualStage:3});s.individuals.push(r);seat(s,r);a.deepEqual(Sh.ledger(s,f),{used:12,reserved:0,free:4,total:16,friends:2,seats:4});const e=Q.pet(s,'large','neolbi',.7,.6);Object.assign(e,{xp:115,visualStage:3});a.equal(Sh.seat(s,f,e),null);a.ok(Sh.seat(s,f,{...e,species:'ridley'}));for(let st=0;st<4;st++){a.equal(Sh.units({...e,visualStage:st}),[4,5,6,8][st]);a.equal(Sh.units({...r,visualStage:st}),[2,3,4,4][st]);}});
test('SH-AC04 deterministic simultaneous reservations cannot overbook',()=>{const s=Q.make('SH03');for(let i=0;i<120;i++){F.step(s);const v=Sh.ledger(s,s.shelters.facilities[0]);a.ok(v.used+v.reserved<=v.total);F.valid(s);}a.equal(s.individuals.filter(p=>Sh.inside(s,p)).length,2);const copy=F.clone(s);Sh.prepare(copy,null,F.Space);a.equal(new Set(copy.individuals.filter(p=>p.shelter.facilityId).map(p=>p.id)).size,2);});
test('SH-AC05 full shelter waits outside and supplies no phantom protection',()=>{const s=Q.make('SH02');s.worldTick-=600;   /* 0.8.3: daytime (at night a friend who finds the shelter full sleeps elsewhere) */
F.advance(s,60);const p=s.individuals.find(p=>!Sh.inside(s,p));a.ok(p);a.ok(p.shelter.phase==='waitingOutside'||p.objectTask?.object!=='shelter','1.2.10: waits outside or never picks the full shelter');a.equal(Sh.cover(s,p),null);a.doesNotMatch(Sh.label(s,p),/안에서/);s.weather.wind=75;near(F.Weather.wind(s,p),75);a.equal(p.motion.water,0);a.ok(s.shelters.unlocked);});
test('SH-AC06 growth defers oversized visual transition until actual exit',()=>{const s=solo(),p=s.individuals[0];p.xp=114;p.visualStage=2;seat(s,p);const other=Q.pet(s,'tiny','ridley',.6,.6);s.individuals.push(other);seat(s,other);p.xp=115;const before={x:p.x,y:p.y};Sh.prepare(s,null,F.Space);a.equal(p.visualStage,2);a.equal(p.shelter.phase,'restingInside','unsafe growth defers exit');Object.assign(p,{B:55,energy:75,nutrition:70,damage:0,burden:0,wetRecovery:false,leafRecovery:false});Sh.prepare(s,null,F.Space);a.equal(p.shelter.phase,'exiting');a.equal(p.x,before.x);for(let n=0;n<80&&p.visualStage!==3;n++)F.step(s);a.equal(p.xp,115);a.equal(p.visualStage,3);a.ok(!Sh.inside(s,p));});
test('SH-AC06 held space is reserved once, cancel restores, direct placement admits after settlement',()=>{const s=solo(),p=s.individuals[0],f=s.shelters.facilities[0];enter(s);F.step(s,{held:p.id});F.step(s,{held:p.id});a.deepEqual(Sh.ledger(s,f),{used:0,reserved:8,free:4,total:12,friends:1,seats:3});a.equal(p.motion.water,0);F.step(s);a.ok(Sh.inside(s,p));F.relocate(s,p.id,{x:.5,y:.65});a.equal(Sh.ledger(s,f).free,12);const q=Sh.seat(s,f,p);a.ok(F.Space.placement(s,p.id,q,false).ok);F.relocate(s,p.id,q);a.equal(Sh.inside(s,p),false);F.advance(s,3);a.ok(Sh.inside(s,p));});
test('SH-AC07 geometry has actual capacity for adult families',()=>{for(const species of ['ridley','neolbi'])for(const level of [1,2,3]){const s=solo(),base=F.clone(s.individuals[0]),f=s.shelters.facilities[0];f.level=level;s.individuals=[];const count=species==='neolbi'?level:Math.min(5,level*2);for(let i=0;i<count;i++){const p={...F.clone(base),id:'fit-'+i,species};s.individuals.push(p);seat(s,p);}a.equal(s.individuals.length,count);a.ok(Sh.ledger(s,f).free>=0);}});
test('SH-AC07 expansion is retired, and failed edits keep the previous shelter and balance',()=>{
 const s=solo(),f=s.shelters.facilities[0];
 Object.assign(s.individuals[0],{x:.6,y:.65});
 s.patches.find(p=>p.id==='rock').y=.40;
 s.sunlight.balance=100;
 s.shelters.unlocked=true;
 f.level=2;
 const before=F.clone(s);
 a.throws(()=>F.purchaseShelter(s,f.id,'expand'),/쉼터 배치/);
 a.throws(()=>F.transaction(s,n=>Sh.build(n,f.id,'flip',{flip:true}),()=>false));
 a.deepEqual(s,before);
 const next=F.transaction(s,n=>Sh.build(n,f.id,'flip',{flip:true}),()=>true);
 a.equal(next.shelters.facilities[0].flip,true);
 a.equal(Sh.capacity(next.shelters.facilities[0]),16);
 a.deepEqual(next.patches,s.patches);a.deepEqual(next.spring,s.spring);
 a.throws(()=>Sh.build(next,f.id,'move',{x:.5,y:.5}));
 a.throws(()=>Sh.build(next,null,'add',{x:.23,y:.29}));
});
test('flipping a shelter in place recomputes seats inside the mirrored opening',()=>{
 const s=F.create(0,17),f=s.shelters.facilities[0],p=s.individuals[0];
 for(const flip of [false,true,false]){
  f.flip=flip;
  const q=Sh.seat(s,f,p);
  a.ok(q&&Sh.fits(f,p,q));
  a.equal(Sh.seat(s,f,p,z=>!Sh.fits(f,p,z)),null);
 }
});
test('SH-AC08 world supply and water accounting never multiply with facility count',()=>{for(const count of [1,2,3]){const s=solo();s.individuals[0].active=false;s.shelters.facilities=Array.from({length:count},(_,i)=>({id:'shelter-'+i,level:1,x:i?.3:.23,y:i?.55+i*.1:.29,base:i===0,revision:0}));s.shelters.nextId=count;s.spring.water=0;s.patches.find(z=>z.id==='shelter').U=0;const water=F.totalWater(s),ledger=F.clone(s.ledger);F.advance(s,60);near(s.spring.water,0);near(s.patches.find(z=>z.id==='shelter').U,0);const diff=k=>s.ledger[k]-ledger[k];near(F.totalWater(s),water+diff('rain')+diff('spring')-diff('outflow')-diff('evaporation')-diff('physiology'));}});
test('SH-AC09 old external-rest migration retains name, biology and location, no fake admission',()=>{const s=solo(),p=s.individuals[0];s.rules='SRS-2.16-weather';s.version='0.6.3';p.name='내 친구';p.customName=true;delete s.shelters;delete p.shelter;delete p.visualStage;const n=F.migrate(s),z=n.individuals[0];for(const k of ['name','B','Q','V','xp','x','y','energy','burden','damage'])a.equal(z[k],p[k]);a.equal(Sh.inside(n,z),false);a.equal(Sh.ledger(n,n.shelters.facilities[0]).used,0);a.throws(()=>F.valid({...n,shelters:{...n.shelters,facilities:[{...n.shelters.facilities[0],level:9}]}}));});
test('SH-AC10 offline safety retains real outside position and mounted takes no facility space',()=>{const s=solo(),p=s.individuals[0],x=p.x,y=p.y,e=p.energy;F.pause(s,1000);F.resume(s,61000);a.equal(p.x,x);a.equal(p.y,y);a.ok(p.energy>e);a.equal(Sh.inside(s,p),false);p.mounted=true;F.step(s);a.equal(Sh.ledger(s,s.shelters.facilities[0]).used,0);a.match(Sh.label(s,p),/목부작/);});
test('SH-AC11 exit retains occupied budget until the complete silhouette is outside',()=>{const s=solo(),p=s.individuals[0],f=s.shelters.facilities[0];enter(s);p.energy=80;   /* 1.0: rest ends at 80% of 기운 */p.action='groom';p.target=null;p.actionSeconds=60;let exited=false;for(let i=0;i<50;i++){F.step(s);if(p.shelter.phase==='outside'){a.ok(Sh.outline(p).every(q=>!Sh.inPoly(q,Sh.polygon(f))));exited=true;break;}a.equal(Sh.ledger(s,f).used,8);a.equal(Sh.inside(s,p),false);}a.ok(exited);});
test('1.3.183 a grown friend resting inside mends torn leaves at its own comfortable water and food, even when worn out',()=>{
 const Vit=require('../../app/src/main/assets/web/vitals.js');
 const scene=(change)=>{const s=solo(),p=s.individuals[0];Object.assign(p,{xp:150,visualStage:3});seat(s,p);
  Object.assign(p,{B:45,nutrition:32,energy:20,damage:12,burden:0,...change});F.Leaf.update(p);return {s,p};};
 // Lv10의 적정 띠는 25~75다. 영양 32는 적정이지만 옛 기준(40)에는 못 미쳤다.
 {const {s,p}=scene({});const b=Vit.band(p);a.ok(b.lo<=25.5&&p.nutrition>=b.lo&&p.nutrition<40&&p.energy<40);
  let inside=0;for(let n=0;n<60;n++){F.step(s);if(Sh.inside(s,p)&&p.motion.kind==='rest')inside++;}
  a.ok(inside>=50,'stays resting inside: '+inside);
  a.ok(p.damage<12-inside*2/60+.05&&p.damage>12-2.1,'mends about two a minute inside: '+p.damage);}
 // 적정 띠 아래로 굶주렸으면 낫지 않는다
 {const {s,p}=scene({nutrition:20});const before=p.damage;F.step(s);a.ok(p.damage>=before);}
 // 뿌리 부담이 큰 동안에도 낫지 않는다
 {const {s,p}=scene({burden:45});const before=p.damage;F.step(s);a.ok(p.damage>=before);}
});
