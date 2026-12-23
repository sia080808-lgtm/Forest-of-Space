const {test}=require('node:test'),a=require('node:assert/strict'),F=require('../../app/src/main/assets/web/engine'),A=require('../../app/src/main/assets/web/admin.js');
// 1.2.0 관리자 모드 패널: the new admin actions change the real save through a transaction and keep it valid
const world=()=>{let s=F.create(5,3);s.started=true;for(let i=0;i<300;i++)F.step(s);return s;};
const run=(s,...args)=>{let msg;const next=F.transaction(s,x=>{msg=A.run(F,x,...args);},()=>true);return [next,msg];};
test('season previews vary light and exact weather independently of calendar days and the saved garden',()=>{
 const E=F.Environment,s=world();
 F.World.openLake(s);
 s.environment.climate='C03';
 s.previewTime='dawn';
 const before=JSON.stringify(s),first=A.seasonPreview(F,s,3,1).state;
 a.equal(E.dayTime(first),E.TIME_START.noon+120);
 a.equal(first.weather.kind,'sun');
 a.equal(first.weather.wind,8);
 const theme={timeKey:'night',weatherKey:'fog'},into=[70,E.DAY_SECONDS+260,2*E.DAY_SECONDS+260,E.SEASON_LEN-1];
 for(let day=1;day<=4;day++){
  const preview=A.seasonPreview(F,s,3,day,theme),sample=preview.state;
  a.deepEqual(preview.conditions,theme);
  a.equal(sample.previewTime,undefined);
  a.equal(E.calendar(sample).id,'winter');
  a.equal(E.calendar(sample).into,into[day-1]);
  a.equal(E.timeKey(sample),'deep');
  a.equal(E.dayTime(sample),A.TIMES.night[0]);
  a.equal(E.weatherKey(sample),'fog');
  a.equal(E.precipitation(sample,'fog'),.50);
 }
 const rain=A.seasonPreview(F,s,3,1,{weatherKey:'rain'}).state;
 a.equal(E.precipitation(rain,'rain'),.80,'explicit rain stays rain in a snowy climate');
 const liveWeather=F.clone(rain);
 A.run(F,liveWeather,'weather','rain');
 a.equal(liveWeather.weather.kind,'snow','the separate live weather command keeps seasonal snow');
 const snow=A.seasonPreview(F,s,3,1,{weatherKey:'snow'}).state;
 a.equal(E.precipitation(snow,'snow'),.60);
 a.deepEqual(snow.patches.map(p=>[p.snowWater,p.roofSnow]),first.patches.map(p=>[p.snowWater,p.roofSnow]));
 a.equal(JSON.stringify(s),before);
 a.throws(()=>A.seasonPreview(F,s,3,1,{timeKey:'toString'}),/시간대와 날씨/);
});

test('after-rain previews run real glances, shelter exits, taps and affinity for every selectable friend',()=>{
 const rain=require('../../app/src/main/assets/web/after-rain');
 for(const [species] of F.SPECIES){
  if(F.Recruitment.retired.includes(species))continue;
  for(const kind of Object.keys(A.RAIN_MOTIONS)){
   const v=A.motionPreview(F,kind,species,true),s=v.state,[lead,friend]=s.individuals;
   a.equal(lead.species,species);
   a.equal(s.settings.reducedMotion,true);
   F.valid(s);
   let glanced=false,shook=false,taps=0,replies=0,paired=false;
   for(let i=0;i<12;i++){
    v.update(1);
    glanced||=rain.glance(s,lead)!=null;
    if(rain.shake(s,lead)===s.worldTick){
     shook=true;
     a.equal(lead.shelter.phase,'outside');
     a.ok(lead.motion.distance>0);
    }
    if(lead.motion.kind==='splash')taps++;
    paired||=!!rain.outing(s)?.paired;
    if(rain.live(s)?.replyAt===s.worldTick)replies++;
   }
   const events=s.events.filter(e=>e.type==='after-rain');
   const plays=kind==='rainSolo'||kind==='rainPair';
   a.equal(events.length,plays?1:0,species+' '+kind);
   a.equal(taps,kind==='rainPair'?3:plays?4:0);
   a.equal(replies,kind==='rainPair'?1:0);
   if(kind==='rainPair'){
    a.ok(paired);
    a.equal(events[0].companion,friend.id);
    a.equal(F.Objects.affinity(s,lead,friend),1);
    a.match(v.status(),/친밀도 \+1/);
   }
   if(kind==='rainLook')a.ok(glanced);
   if(kind==='rainShake')a.ok(shook);
   const tick=s.worldTick;v.update(30);
   a.equal(s.worldTick,tick,'the demo stops advancing when its scene ends');
   F.valid(s);
  }
 }
});
test('ADM-01 sliders set water (booked in the ledger), nutrition, energy and level for one friend',()=>{let s=world();const id=s.individuals[0].id,w0=F.totalWater?F.totalWater(s):null;
 [s]=run(s,'set',id,'B',80);[s]=run(s,'set',id,'nutrition',20);[s]=run(s,'set',id,'energy',30);[s]=run(s,'set',id,'level',5);const p=s.individuals.find(q=>q.id===id);
 a.equal(p.B,80);a.equal(p.nutrition,20);a.equal(p.energy,30);a.equal(F.level(p),5);a.throws(()=>run(s,'set',id,'xp',3));a.throws(()=>run(s,'set',id,'level',99));
 for(let i=0;i<60;i++)F.step(s);a.doesNotThrow(()=>F.valid(s));});
test('ADM-02 skill rest clears and the friend chooses again',()=>{let s=world();const id=s.individuals[0].id;s.individuals[0].skillRest={brush:s.worldTick+500};[s]=run(s,'skillReady',id);a.deepEqual(s.individuals[0].skillRest,{});});
test('ADM-03 small neighbours called on purpose stay valid; at most two pest kinds',()=>{let s=world();const id=s.individuals[0].id;
 for(const k of ['mite','mealy','keeper','lady','soilmite','ant'])[s]=run(s,'creature',k,id);const kinds=s.objects.creatures.groups.map(g=>g.kind);for(const k of ['mite','mealy','keeper','lady','soilmite','ant'])a.ok(kinds.includes(k),k);
 a.throws(()=>run(s,'creature','gnat',''),/두 종류/);a.throws(()=>run(s,'creature','mite',id),/이미/);for(let i=0;i<120;i++)F.step(s);a.doesNotThrow(()=>F.valid(s));});
test('ADM-04 sun rock, climate back to every season, fireflies need the lake',()=>{let s=world();[s]=run(s,'rockSun',true);a.equal(s.patches.find(p=>p.id==='rock').sun,100);
 [s]=run(s,'climate','C04');a.equal(s.environment.climateMode,'fixed');[s]=run(s,'climateAuto');a.equal(s.environment.climateMode,undefined);a.throws(()=>run(s,'fireflies'),/호수/);
 F.World.openLake(s);[s]=run(s,'fireflies');a.equal(F.Environment.season(s),'summer');a.equal(F.World.fireflies(s),true);});
test('manual wind takes effect during a weather transition without changing precipitation',()=>{
 let s=world();
 [s]=run(s,'weather','drizzle');
 const {kind,intensity,remaining}=s.weather;
 Object.assign(s.weather,{transition:6,strongSeconds:89});
 Object.assign(s.environment,{windFrom:15,windTarget:25,precipFrom:{rain:0}});
 const rain=F.Environment.precipitation(s,'rain');

 [s]=run(s,'wind',100);
 a.equal(s.weather.wind,100);
 a.equal(s.weather.strongSeconds,0);
 a.equal(s.weather.transition,6);
 a.deepEqual([s.weather.kind,s.weather.intensity,s.weather.remaining],[kind,intensity,remaining]);
 a.equal(F.Environment.precipitation(s,'rain'),rain);
 F.step(s);
 a.equal(s.weather.wind,100,'the weather transition does not restore the previous wind');
 a.ok(F.Environment.precipitation(s,'rain')>rain,'the rain transition continues');

 [s]=run(s,'wind',0);
 F.step(s);
 a.equal(s.weather.wind,0);
 for(const invalid of [-1,101,NaN,10.5])a.throws(()=>run(s,'wind',invalid),/바람 세기/);
});
test('admin rain, snow and fog intensity take effect immediately without changing wind',()=>{
 let s=world();
 for(const [preset,kind] of [['rain','rain'],['snow','snow'],['fog','fog']]){
  [s]=run(s,'weather',preset);
  const wind=s.weather.wind;
  s.weather.transition=6;
  const outgoing=kind==='snow'?'rain':'snow';
  s.environment.precipFrom={[kind]:0,[outgoing]:.5};
  const before=F.Environment.precipitation(s,outgoing);
  [s]=run(s,'intensity',100);
  a.equal(F.Environment.precipitation(s,kind),1);
  a.equal(F.Environment.precipitation(s,outgoing),before);
  a.equal(s.weather.wind,wind);
  F.step(s);
  a.equal(F.Environment.precipitation(s,kind),1);
  [s]=run(s,'intensity',0);
  a.equal(F.Environment.precipitation(s,kind),0);
  a.equal(s.weather.kind,kind);
  a.throws(()=>run(s,'intensity',101));
 }
 [s]=run(s,'weather','sun');
 a.throws(()=>run(s,'intensity',20),/날씨를 먼저/);
});
// 1.2.3 (user: "톡토기 누르니까 작은이웃 기록을 확인해주세요"): the springtail button made a group of kind 'spring' that the save check rejects
test('ADM-05 calling a springtail makes a valid springtail on a leaf pile; at most two',()=>{let s=world();const L=F.Litter,pile=(id,x)=>({id,sector:L.sectorOf({x,y:.5}),x,y:.5,O:12,U:0,S:55,cap:100,W:0,playBoostUntil:0,born:0});
 s.objects.litter.piles=s.objects.litter.piles.filter(p=>![.1,.6,1.1].some(x=>p.sector===L.sectorOf({x,y:.5})));s.objects.litter.leaves=s.objects.litter.leaves.filter(l=>![.1,.6,1.1].some(x=>l.sector===L.sectorOf({x,y:.5})));s.objects.litter.piles.push(pile('pile:90',.1),pile('pile:91',.6),pile('pile:92',1.1));s.objects.creatures.groups=s.objects.creatures.groups.filter(g=>g.kind!=='springtail');
 [s]=run(s,'creature','spring','');[s]=run(s,'creature','spring','');const sp=s.objects.creatures.groups.filter(g=>g.kind==='springtail');a.equal(sp.length,2);a.notEqual(sp[0].pile,sp[1].pile);a.ok(s.objects.creatures.seen.springtail);
 a.throws(()=>run(s,'creature','spring',''),/두 무리/);for(let i=0;i<60;i++)F.step(s);a.doesNotThrow(()=>F.valid(s));});
// 1.2.6 (user: "관리자모드에서 검수실 기능 삭제 · 친구 항목에서 해당 케릭터의 스킬 연출 볼 수 있게 스킬 사용 키"): '스킬 보기' starts each friend's
// real skill on the garden (or walks 엘리시 to the moss), and the save check still passes
test('1.2.6 스킬 보기 runs every friend\'s skill',()=>{const F=require('../../app/src/main/assets/web/engine'),A=require('../../app/src/main/assets/web/admin.js'),S=require('../../app/src/main/assets/web/skills.js'),assert=require('node:assert/strict');
 const s=F.create(5,4);s.started=true;s.environment.tutorialDone=true;s.recruitment.nextAttempt=1e9;for(const [sp,x,y] of [['bonbon',.6,.55],['neolbi',.3,.6],['bosong',.42,.5],['jureong',.5,.7],['superbum',.7,.4]])s.individuals.push({...F.clone(s.individuals[0]),id:'p-'+sp,species:sp,name:sp,x,y,active:true});
 F.valid(s);for(let i=0;i<600;i++)F.step(s);A.run(F,s,'time','morning');A.run(F,s,'weather','sun');for(let i=0;i<5;i++)F.step(s);
 // 1.2.9: start every friend healthy (who happens to be thirsty or resting in the shelter after 600 s depends on its walks)
 for(const p of s.individuals)Object.assign(p,{B:50,nutrition:50,energy:Math.max(p.energy,60)});
 const want={ridley:'brush:do',bosong:'dig:sniff',jureong:'rake:rake',neolbi:'soc:CANOPY',superbum:'soc:A04',bonbon:'mist'};
 for(const p of s.individuals){const t=F.clone(s),me=()=>t.individuals.find(z=>z.id===p.id);for(let k=0;k<300&&(F.Shelter.inside(t,me())||me().shelter?.facilityId);k++)F.step(t);if(p.species==='neolbi'){
   const h=me(),guest=t.individuals.find(z=>z.species==='bonbon');
   for(const plant of t.individuals)plant.active=plant===h||plant===guest;
   for(const patch of t.patches)patch.S=patch.W=0;
   for(const [friend,x,y] of [[h,.62,.63],[guest,.51,.65]]){
    F.Objects.release(t,friend,'interrupt');F.Shelter.release(friend,t.worldTick);
    delete friend.shelterRequest;delete friend.stroll;delete friend.skill;delete friend.skillHold;
    Object.assign(friend,{x,y,B:60,nutrition:60,energy:75});
   }
   F.valid(t);
   const wet=F.clone(t);
   const seat=F.Social.restPoint(wet,[wet.individuals.find(z=>z.id===h.id)],wet.individuals.find(z=>z.id===guest.id));
   assert.ok(seat);
   const moss=F.Objects.patch(wet,'moss');
   Object.assign(moss,seat,{S:moss.cap*.6});
   assert.throws(()=>A.run(F,wet,'skillShow',p.id),/젖은 이끼/);
  }
  if(['ridley','superbum'].includes(p.species)){
   // Set up a nearby partner for the brush and nest-water previews.
   const guest=t.individuals.find(z=>z.species==='bonbon');
   for(const [friend,x,y] of [[me(),.47,.38],[guest,.56,.40]]){
    Object.assign(friend,{x,y,shelter:{phase:'outside',since:t.worldTick}});
    delete friend.shelterRequest;delete friend.walkPlan;
   }
  }
  if(p.species==='bosong'){
   // 1.3.186: whoever rests on the moss after 600 s sits on the very spot 베이치 digs at, and it cannot walk into a friend.
   // The preview starts with the moss free (which friend ends up there depends on every walk before).
   const aside=[[.47,.38],[.36,.42],[.30,.75]];
   for(const friend of t.individuals)if(friend!==me()&&friend.objectTask?.object==='moss'){
    const [x,y]=aside.shift();F.Objects.release(t,friend,'interrupt');delete friend.stroll;delete friend.walkPlan;
    Object.assign(friend,{x,y,nextObjectChoice:t.worldTick+200});
   }
  }
  if(me().shelter?.phase==='rerouting'&&!F.Shelter.inside(t,me())){
   // A shelter reroute can outlast its reservation. The preview starts outdoors.
   F.Objects.release(t,me(),'interrupt');F.Shelter.release(me(),t.worldTick);
   delete me().shelterRequest;
  }
  A.run(F,t,'skillShow',p.id);F.valid(t);const q=t.individuals.find(z=>z.id===p.id),seen=new Set();
  for(let i=0;i<90;i++){F.step(t);if(q.skill)seen.add(q.skill.k+':'+q.skill.phase);const a=t.social.sessions.find(a=>a.ids[0]===q.id);if(a)seen.add('soc:'+a.type);if(S.misters(t).some(e=>e.id===q.id))seen.add('mist');}
  F.valid(t);assert.ok(seen.has(want[p.species]),p.species+' '+[...seen]);}});
// 1.2.11 (user: 강풍이 90초 뒤 45로 약해지는 규칙 — 보통 게임은 그대로, 관리자 '날씨 고정'은 고정): the locked wind keeps blowing
test('1.2.11 admin weather lock keeps a gale blowing; without the lock it fades to 45 after 90 s',()=>{const A=require('../../app/src/main/assets/web/admin'),fs=require('node:fs'),path=require('node:path');
 const src=fs.readFileSync(path.join(__dirname,'../../app/src/main/assets/web/forest-app.js'),'utf8');a.match(src,/adminOn&&adminLock\)\{[^}]*strongSeconds=0/,'the app tick resets the fade timer while locked');
 const s=F.create(0,3);s.started=true;s.environment.tutorialDone=true;A.run(F,s,'weather','gale');
 for(const lock of [false,true]){const t=F.clone(s);let min=999;for(let i=0;i<300;i++){if(lock){t.weather.remaining=Math.max(t.weather.remaining||0,30);t.weather.strongSeconds=0;}F.step(t);if(i>20)min=Math.min(min,t.weather.wind);}
  if(lock)a.ok(min>=60,'locked gale stays strong: '+min);else a.ok(min<=45,'unlocked gale fades: '+min);}});
