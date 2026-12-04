const test=require('node:test');
const assert=require('node:assert/strict');
const F=require('../../app/src/main/assets/web/engine.js');
const {hint}=require('../../app/src/main/assets/web/visit-guidance.js');
const condition=(s,id)=>F.Recruitment.conditions(s,id,F.Space,F.Social);
const spot=(s,id)=>F.Objects.patch(s,id);
const point=({x,y})=>({x,y});

test('every eligible species gets its own read-only, in-world clue; retired and resident species are excluded',()=>{
 const s=F.create(1);
 assert.equal(hint(s,'ridley',F),null);
 assert.equal(hint(s,'duri',F),null);
 assert.equal(hint(s,'unknown',F),null);
 s.individuals=[];
 F.World.openLake(s);
 const before=JSON.stringify(s);
 const candidates=F.Recruitment.ids.filter(id=>!F.Recruitment.retired.includes(id));
 const hints=candidates.map(id=>hint(s,id,F));
 assert.equal(hints.length,9);
 assert.equal(new Set(hints.map(x=>x.text)).size,9);
 for(const [i,entry] of hints.entries()){
  assert.ok(condition(s,candidates[i]).ok,candidates[i]);
  assert.ok(F.World.inside(s,entry.point,F.World.bounds(s)));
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
