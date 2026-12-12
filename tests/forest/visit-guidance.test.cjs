const test=require('node:test');
const assert=require('node:assert/strict');
const F=require('../../app/src/main/assets/web/engine.js');
const {hint,availability}=require('../../app/src/main/assets/web/visit-guidance.js');
const condition=(s,id)=>F.Recruitment.conditions(s,id,F.Space,F.Social);
const spot=(s,id)=>F.Objects.patch(s,id);
const point=({x,y})=>({x,y});

test('every eligible species gets its own read-only, in-world clue; retired and resident species are excluded',()=>{
 const s=F.create(1);
 assert.equal(hint(s,'ridley',F),null);
 assert.match(hint(s,'duri',F).text,/윌링키/);
 assert.equal(hint(s,'unknown',F),null);
 s.individuals=[];
 F.World.openLake(s);
 const before=JSON.stringify(s);
 const candidates=F.Recruitment.ids.filter(id=>!F.Recruitment.retired.includes(id));
 const hints=candidates.map(id=>hint(s,id,F));
 assert.equal(hints.length,10);
 assert.equal(new Set(hints.map(x=>x.text)).size,10);
 for(const [i,entry] of hints.entries()){
  assert.ok(condition(s,candidates[i]).ok,candidates[i]);
  assert.ok(F.World.inside(s,entry.point,F.World.bounds(s)));
  assert.deepEqual(availability(s,candidates[i],F).location?.point,entry.point);
 }
 assert.equal(JSON.stringify(s),before);
});

test('Ellisii uses the real moisture boundary, then shows only the next unmet clue',()=>{
 const s=F.create(1),moss=spot(s,'moss'),crevice=spot(s,'crevice');
 moss.S=moss.cap*.399;
 crevice.W=5;
 assert.equal(condition(s,'bonbon').checks[0].ok,false);
 assert.match(condition(s,'bonbon').checks[0].label,/40% 미만/);
 assert.deepEqual(hint(s,'bonbon',F),{text:'이끼에 물기가 더 필요해요. 비가 지나면 살펴보세요.',point:point(moss)});
 moss.S=moss.cap*.4;
 assert.match(hint(s,'bonbon',F).text,/고인 물이 빠지면/);
 assert.deepEqual(hint(s,'bonbon',F).point,point(crevice));
 crevice.W=4.999;
 assert.equal(condition(s,'bonbon').checks[2].ok,true);
 assert.match(condition(s,'bonbon').checks[2].label,/5 미만/);
 assert.equal(condition(s,'bonbon').ok,true);
});

test('Veitchii ignores isolated standing water and finds a reachable stocked extra spring',()=>{
 const s=F.create(1);
 s.spring.water=0;
 spot(s,'rock').W=1;
 assert.equal(condition(s,'bosong').cause,'waterMissing');
 assert.deepEqual(hint(s,'bosong',F).point,point(s.spring));
 F.layout(s,{'spring-2':{x:.98,y:.55}});
 const extra=spot(s,'spring-2');
 extra.water=2;
 assert.equal(condition(s,'bosong').ok,true);
 assert.deepEqual(hint(s,'bosong',F).point,point(extra));
 assert.equal(condition(s,'superbum').cause,'springAmount','a different spring does not replace Superbum’s current main spring requirement');
 assert.match(hint(s,'superbum',F).text,/30%/);
});

test('Corona needs a real leaf and a reachable dry delivery sector; moisture changes invalidate cached readiness',()=>{
 const s=F.create(1),l=F.Litter;
 s.objects.litter.leaves=[];
 s.objects.litter.piles=[];
 spot(s,'litter').O=0;
 assert.equal(condition(s,'jureong').cause,'leavesMissing');
 const from=spot(s,'litter');
 l.land(s,l.sectorOf(from),point(from));
 for(const patch of s.patches)patch.S=patch.cap;
 from.S=0;
 assert.equal(condition(s,'jureong').cause,'leafDelivery','a dry pickup sector alone cannot accept the same leaf');
 assert.match(hint(s,'jureong',F).text,/내려놓을 빈 마른 자리/);
 spot(s,'moss').S=0;
 assert.equal(condition(s,'jureong').ok,true);
 assert.notEqual(l.sectorOf(hint(s,'jureong',F).point),l.sectorOf(from));
 spot(s,'moss').W=1;
 assert.equal(condition(s,'jureong').cause,'leafDelivery');
});

test('a closed lake, frozen water, and quiet wind give distinct clues without false camera targets',()=>{
 const s=F.create(1);
 assert.equal(condition(s,'maria').cause,'lakeClosed');
 assert.equal(hint(s,'maria',F).point,undefined);
 assert.match(hint(s,'maria',F).text,/첫 봄/);
 F.World.openLake(s);
 s.environment.climate='C01';
 s.worldTick=s.environment.calendar.start+F.Environment.SEASON_LEN*3;
 assert.equal(F.World.iceState(s).stage,'forming');
 assert.equal(condition(s,'maria').cause,'lakeFrozen');
 s.worldTick+=F.World.ICE.freeze;
 assert.equal(F.World.frozen(s),true);
 assert.equal(condition(s,'maria').cause,'lakeFrozen');
 assert.match(hint(s,'maria',F).text,/얼음이 녹으면/);
 s.weather.wind=35;
 assert.equal(condition(s,'madi').cause,'quietWind');
 assert.match(hint(s,'madi',F).text,/바람이 잦아들면/);
 assert.deepEqual(hint(s,'madi',F).point,F.Space.socket(s,'shelter'));
 s.weather.wind=60;
 assert.equal(condition(s,'madi').cause,'weather');
 assert.equal(hint(s,'madi',F).point,undefined);
});

test('Elephan waits for daylight before a layout clue, and finds the same path when light improves',()=>{
 const s=F.create(1),shade=spot(s,'shade');
 s.climate.L=49.9;
 assert.equal(condition(s,'neolbi').cause,'lightLow');
 assert.match(hint(s,'neolbi',F).text,/볕이 다시 들면/);
 assert.equal(hint(s,'neolbi',F).point,undefined);
 s.climate.L=80;
 assert.equal(condition(s,'neolbi').ok,true);
 assert.deepEqual(hint(s,'neolbi',F).point,point(shade));
});


test('a shelter alone cannot be Veitchii’s dry activity and the card shows what is missing',()=>{
 const s=F.firstGarden(0,{starterVisit:true});
 s.started=true;
 s.firstDay.starter={species:'dico',complete:true};
 const before=JSON.stringify(s);
 assert.equal(condition(s,'bosong').cause,'dryMissing');
 const card=availability(s,'bosong',F);
 assert.equal(card.badge,'부족함');
 assert.equal(card.checks.find(c=>c.label==='쉼터 밖의 마른 자리').ok,false);
 assert.equal(card.checks.find(c=>c.label==='물이 있는 샘터').ok,true);
 assert.equal(JSON.stringify(s),before);
 F.Recruitment.startWaiting(s,'bosong');
 F.advance(s,61);
 assert.equal(s.recruitment.visitor,null);
 assert.equal(F.Recruitment.waitingStatus(s).seconds,0);
 s.sunlight.balance=12;
 F.layout(s,{rock:{x:.73,y:.32}},{purchase:true});
 assert.equal(availability(s,'bosong',F).badge,'준비됨');
 F.advance(s,60);
 assert.equal(s.recruitment.visitor?.species,'bosong');
 F.Recruitment.open(s);
 F.Recruitment.greet(s);
 for(let i=0;i<160&&!s.recruitment.visitor.ready;i++)F.step(s,{guestEngaged:true});
 assert.equal(F.settleVisit(s).species,'bosong');
});

test('region locks stay visible in bad weather, and an open lake still needs calm weather',()=>{
 const s=F.firstGarden(0,{starterVisit:true});
 Object.assign(s.weather,{kind:'rain',wind:50,intensity:45,transition:0});
 assert.equal(availability(s,'maria',F).badge,'지역 잠김');
 assert.equal(availability(s,'superbum',F).badge,'지역 잠김');
 F.World.openLake(s);
 const card=availability(s,'maria',F);
 assert.equal(card.badge,'부족함');
 assert.ok(card.checks.some(c=>/잔잔한 호숫가/.test(c.label)&&!c.ok));
});


test('visit links reflect the current blocker and never invite or change the garden',()=>{
 const s=F.create(1),moss=spot(s,'moss');
 F.World.openLake(s);
 s.recruitment.serial=1;
 assert.match(availability(s,'bonbon',F).guidance,/자리 준비 완료.*안개/);
 assert.equal(availability(s,'bonbon',F).location,null);
 Object.assign(s.weather,{kind:'rain',wind:10,intensity:10,transition:0});
 const maria=availability(s,'maria',F);
 assert.equal(F.Recruitment.waitingEligibility(s,'maria').cause,'shoreWeather');
 assert.equal(maria.location,null);
 assert.match(maria.guidance,/날씨/);
 Object.assign(s.weather,{kind:'sun',intensity:0});
 assert.deepEqual(availability(s,'maria',F).location.point,hint(s,'maria',F).point);
 Object.assign(moss,{x:.53,y:.29});
 const before=JSON.stringify(s);
 const mossLink=availability(s,'bonbon',F).location;
 assert.deepEqual(mossLink.point,point(moss));
 assert.equal(mossLink.editId,'moss');
 assert.equal(JSON.stringify(s),before);
 moss.S=0;
 assert.equal(availability(s,'bonbon',F).location.editId,null,'dry moss can be inspected without moving it');
 assert.equal(availability(s,'ridley',F).location,null,'resident');
 assert.ok(availability(s,'duri',F).location,'reachable shelter');
 s.weather.wind=35;
 assert.equal(availability(s,'duri',F).location,null,'wait for calm wind');
 assert.match(availability(s,'duri',F).guidance,/윌링키/);
 s.recruitment.records.neolbi={};
 assert.equal(availability(s,'neolbi',F).location,null,'recorded guest');
});

test('the Superbum card points to the creek discovery marker once that trail is available',()=>{
 const s=F.firstGarden(1,{starterVisit:true}),W=F.World;
 s.firstDay.starter={species:'bonbon',complete:true};
 s.worldTick=2*W.LAKE.season;
 assert.equal(availability(s,'superbum',F).location,null);
 assert.equal(availability(s,'jureong',F).location,null);
 assert.equal(W.openLake(s),true);
 assert.equal(F.Shelter.discoverSouth(s),true);
 const card=availability(s,'superbum',F);
 assert.equal(card.badge,'지역 잠김');
 assert.deepEqual(card.location?.point,W.CREEK_TRAIL);
});
