const {test}=require('node:test'),a=require('node:assert/strict'),F=require('../../app/src/main/assets/web/engine');
test('Korean particles follow the last syllable: 두리가, 엘리시가, 리들리가, 바위 틈을',()=>{const j=F.Recruitment.josa;a.equal(j('두리','이','가'),'두리가');a.equal(j('엘리시','이','가'),'엘리시가');a.equal(j('엘레판','이','가'),'엘레판이');a.equal(j('바위 틈','을','를'),'바위 틈을');a.equal(j('공간','을','를'),'공간을');});
test('Ellisii recruitment shows each habitat requirement with its live value and blocks on the failing one',()=>{const s=F.create(0,5),R=F.Recruitment,moss=s.patches.find(p=>p.id==='moss');
 let c=R.conditions(s,'bonbon',F.Space,F.Social);a.ok(c.checks.every(k=>k.ok));a.equal(c.ok,true);
 a.equal(c.checks.length,5);
 // A full moss (it holds only 5 water, so rain fills it) is still a fit nook; dry moss or heavy rain is not.
 moss.S=moss.cap;c=R.conditions(s,'bonbon',F.Space,F.Social);a.equal(c.ok,true);
 moss.S=moss.cap*.3;c=R.conditions(s,'bonbon',F.Space,F.Social);a.equal(c.ok,false);a.match(c.checks[0].label,/30%/);a.equal(c.checks[0].ok,false);a.match(c.reason,/바위 틈을 마련해 주세요/);
 moss.S=moss.cap;Object.assign(s.weather,{kind:'rain',intensity:100,transition:0});c=R.conditions(s,'bonbon',F.Space,F.Social);if(F.Environment.precipitation(s,'rain')>=.6){a.equal(c.ok,false);a.equal(c.checks[1].ok,false);}
 const before=JSON.stringify(s);R.conditions(s,'bonbon',F.Space,F.Social);a.equal(JSON.stringify(s),before);});
test('Ellisii can actually arrive: with Ridley and Elephan settled and other visitors met, she visits within one game hour in most worlds',()=>{let arrived=0;
 for(const seed of [1,2,3,4]){const s=F.create(0,seed);s.started=true;s.environment.tutorialDone=true;F.welcomeNeolbi(s);s.recruitment.target='bonbon';
  for(let t=0;t<3600;t++){F.step(s);const v=s.recruitment.visitor;if(v){if(v.species==='bonbon'){arrived++;break;}s.recruitment.visitor=null;s.recruitment.settled.push(v.id);}}}
 a.ok(arrived>=3,'arrived in '+arrived+'/4');});
test('Willinckii keeps the legacy Duri ID, without displacing the first guest or reviving incomplete visitor records',()=>{const R=F.Recruitment;a.ok(!R.retired.includes('duri'));
 for(const seed of [1,2,3,4]){const s=F.create(0,seed);s.started=true;s.environment.tutorialDone=true;let first=null;for(let t=0;t<600&&!first;t++){F.step(s);if(s.recruitment.visitor)first=s.recruitment.visitor.species;}a.equal(first,'bonbon');}
 const s=F.create(0,9);s.started=true;s.environment.tutorialDone=true;for(let t=0;t<200;t++)F.step(s);s.recruitment.serial=1;s.recruitment.target='duri';
 s.recruitment.visitor={id:'visit-1-duri',species:'duri',pet:{},seconds:5,open:false,ready:false,water:20,leaves:3,phase:'adapt',x:.5,y:.77,companion:null};
 const m=F.migrate(JSON.parse(JSON.stringify(s)));a.equal(m.recruitment.visitor,null);a.deepEqual(m.recruitment.pending,['bonbon']);a.equal(m.recruitment.target,null);
 const moss=m.patches.find(p=>p.id==='moss');moss.S=moss.cap;
 Object.assign(m.weather,{kind:'sun',remaining:120,intensity:35,wind:20,transition:0});
 F.step(m);a.equal(m.recruitment.visitor,null);a.ok(m.recruitment.pending.includes('bonbon'));
 Object.assign(m.weather,{kind:'fog',remaining:120,intensity:75,wind:20,transition:0});
 F.step(m);a.equal(m.recruitment.visitor.species,'bonbon');
 const q=F.create(0,10);q.recruitment.pending=['duri'];R.init(q);a.deepEqual(q.recruitment.pending,['duri']);
 const o=F.create(0,11);o.individuals.push({...o.individuals[0],id:'duri-1',species:'duri',name:'두리'});
 o.individuals.push({...o.individuals[0],id:'duri-2',species:'duri',name:'여울이',customName:true});
 const om=F.migrate(JSON.parse(JSON.stringify(o)));
 a.equal(om.individuals.find(p=>p.id==='duri-1').name,'윌링키');
 a.equal(om.individuals.find(p=>p.id==='duri-2').name,'여울이');
 for(let t=0;t<2000;t++){F.step(om);const v=om.recruitment.visitor;if(v){a.notEqual(v.species,'duri');om.recruitment.visitor=null;}}});
test('first meeting leads to world exploration after greeting and reports status read-only',()=>{
 const s=F.firstGarden(0),R=F.Recruitment;s.started=true;F.advance(s,180);
 const guest=s.recruitment.visitor;
 a.equal(guest.species,'bonbon');
 R.open(s);const tick=s.worldTick;
 F.advance(s,5);a.equal(s.worldTick,tick+5);a.equal(guest.journey.index,0);
 a.match(R.status(guest),/첫인사/);
 const before=JSON.stringify(s);R.status(guest);a.equal(JSON.stringify(s),before);
 R.greet(s);a.equal(guest.open,false);
 for(let i=0;i<120&&!guest.ready;i++)F.step(s);
 a.equal(guest.ready,true);a.match(R.status(guest),/머물고 싶어/);
});

test('new saves require the chosen first guest’s habitat and charge no 햇볕 for one starter set',()=>{
 const R=F.Recruitment,crevice={x:.37,y:.48},moss={x:.64,y:.52};
 for(const [species,gift] of [['bonbon',{crevice,moss}],['dico',{crevice}]]){
  const s=F.firstGarden(0,{starterVisit:true});
  s.started=true;
  a.deepEqual(s.patches.map(p=>p.id),['shelter']);
  a.ok(s.spring);
  a.deepEqual(s.individuals.map(p=>p.species),['ridley']);
  a.throws(()=>F.layout(s,{crevice},{purchase:true}),/첫 손님을 먼저/);
  a.throws(()=>R.startWaiting(s,'madi'),/골라주세요/);
  F.advance(s,190);
  a.equal(s.recruitment.visitor,null);
  Object.assign(s.weather,{kind:'sun',remaining:120,intensity:35,wind:20,transition:0});
  R.startWaiting(s,species);
  F.advance(s,15);
  a.equal(R.waitingStatus(s).seconds,0);
  a.equal(F.layoutCost(s,gift),0);
  const balance=F.Sunlight.balance(s),water=F.totalWater(s);
  F.layout(s,gift,{purchase:true});
  a.equal(F.Sunlight.balance(s),balance);
  a.equal(F.totalWater(s)-water,s.ledger.starterWater??0);
  a.ok(F.layoutCost(s,{[F.Objects.nextCopyId(s,'crevice')]:crevice})>0);
  const restored=F.migrate(F.clone(s));
  a.equal(restored.firstDay.starter.species,species);
  a.equal(R.waitingStatus(restored).remaining,20);
  F.advance(restored,19);
  a.equal(restored.recruitment.visitor,null);
  a.equal(R.waitingStatus(restored).remaining,1);
  F.step(restored);
  a.equal(restored.recruitment.visitor.species,species);
  F.advance(restored,95);
  a.equal(restored.recruitment.visitor.species,species);
  R.open(restored);
  R.greet(restored);
  for(let i=0;i<160&&!restored.recruitment.visitor.ready;i++)F.step(restored,{guestEngaged:true});
  a.ok(restored.recruitment.visitor.ready);
  F.settleVisit(restored);
  a.equal(R.pendingStarter(restored),null);
  const recruit=seconds=>{
   for(let i=0;i<seconds;i++)
    R.tick(restored,{Space:F.Space,Social:F.Social,rng:()=>0,event:F.event,personality:F.personality});
  };
  restored.weather.wind=10;
  recruit(600);
  a.equal(restored.recruitment.visitor,null,'suitable habitat alone cannot trigger an unselected visitor');
  restored.firstDay.starter.shelterRested=true;
  a.equal(R.startWaiting(restored,'madi').species,'madi');
  restored.weather.wind=50;
  recruit(65);
  a.equal(R.waitingStatus(restored).remaining,60);
  restored.weather.wind=10;
  recruit(30);
  a.equal(R.waitingStatus(restored).remaining,30);
  restored.weather.wind=50;
  recruit(1);
  a.equal(R.waitingStatus(restored).remaining,60);
  restored.weather.wind=10;
  recruit(59);
  a.equal(restored.recruitment.visitor,null);
  recruit(1);
  a.equal(restored.recruitment.visitor.species,'madi');
  R.startWaiting(restored,'bosong');
  Object.assign(F.Objects.patch(restored,'crevice'),{W:0,S:0});
  restored.spring.water=restored.spring.capacity;
  recruit(65);
  a.equal(R.waitingStatus(restored).remaining,60,'an occupied visit slot cannot build a wait');
  R.defer(restored);
  recruit(15);
  a.equal(R.waitingStatus(restored).remaining,45);
  R.requestReturn(restored,'madi');
  recruit(1);
  a.equal(restored.recruitment.visitor.species,'madi');
  a.equal(R.waitingStatus(restored).remaining,60,'a returning guest resets the wait');
  restored.recruitment.visitor.unattended=R.UNATTENDED_SECONDS-1;
  F.step(restored);
  a.equal(restored.recruitment.visitor,null);
  a.equal(R.waitingStatus(restored).remaining,60,'the second in which a guest leaves is still occupied');
  F.valid(restored);
 }
});

test('a v1.3.53 garden preserves its old layout and first-visitor rules on import',()=>{
 const old=F.firstGarden(0);
 old.version='1.3.53';
 old.started=true;
 const imported=F.migrate(F.clone(old));
 a.deepEqual(imported.patches.map(p=>p.id),old.patches.map(p=>p.id));
 a.equal(imported.firstDay.starter,undefined);
 F.advance(imported,180);
 a.equal(imported.recruitment.visitor.species,'bonbon');
});
