'use strict';
const test=require('node:test'),assert=require('node:assert');
const F=require('../../app/src/main/assets/web/engine.js');
const O=require('../../app/src/main/assets/web/objects.js');
const A=require('../../app/src/main/assets/web/admin.js');

const start=(seed=11)=>{const s=F.create(0,seed);s.started=true;s.environment.tutorialDone=true;
 s.recruitment.nextAttempt=1e9;return s;};
const openAll=s=>{for(const id of ['lakeshore','south','creek','meadow','lower'])A.run(F,s,'area',id,true);};
const pet=(s,species)=>{
 let p=s.individuals.find(q=>q.active&&q.species===species);
 if(!p){try{A.run(F,s,'welcome',species);}catch(e){}
  p=s.individuals.find(q=>q.active&&q.species===species);}
 return p;
};

test('SV-01 열 종 모두 자기 나들이가 있고 지역과 문구를 갖췄다', () => {
 const kinds=Object.keys(O.SPECIES_VISITS);
 assert.equal(kinds.length,10);
 const areas=new Set(['forest','lakeshore','south','creek','meadow','lower']);
 for(const [sp,row] of Object.entries(O.SPECIES_VISITS)){
  assert.ok(areas.has(row.area),sp+'의 지역이 생활권에 있어야 한다');
  for(const k of ['label','going','there','past'])assert.ok(row[k]&&row[k].length>1,sp+'의 '+k+' 문구');
  assert.notEqual(row.going,row.there);
 }
 // 종 이름은 엔진이 아는 것이어야 한다
 const species=new Set(F.SPECIES.map(r=>r[0]));
 for(const sp of kinds)assert.ok(species.has(sp),sp+'는 실제 종이어야 한다');
});

test('SV-02 지역이 닫혀 있으면 나들이를 떠나지 않는다', () => {
 const s=start();
 const p=pet(s,'ridley');
 // 대숲을 열지 않은 상태
 assert.equal(O.speciesOuting(s,p),null);
 assert.equal(p.speciesVisitDay,undefined,'떠나지 못하면 하루 표시도 남기지 않는다');
});

test('SV-03 같은 날 두 번 떠나지 않는다', () => {
 const s=start();openAll(s);
 const p=pet(s,'ridley');
 p.speciesVisitDay='9-9-9';
 const before=p.speciesVisitDay;
 // 오늘 표시가 다르면 떠날 수 있고, 같으면 못 떠난다
 const E=require('../../app/src/main/assets/web/environment.js');
 const cal=E.calendar(s),today=cal.year+'-'+cal.index+'-'+Math.floor(cal.into/E.DAY_SECONDS);
 p.speciesVisitDay=today;
 assert.equal(O.speciesOuting(s,p),null,'오늘 이미 다녀왔으면 떠나지 않는다');
 assert.equal(p.speciesVisitDay,today);
 assert.notEqual(before,today);
});

test('SV-04 나들이 기록은 자기 종과 열린 지역만 담는다', () => {
 const s=start();openAll(s);
 const p=pet(s,'ridley');
 // 기록은 친구가 실제로 있는 구역을 담아야 다른 검증도 통과한다.
 const here=O.lifeArea(s,p);
 p.stroll={x:p.x,y:p.y,species:'ridley',speciesDay:'1-0-0',areaVisit:here,layout:s.layoutRevision,since:0,deadline:999,linger:16};
 assert.doesNotThrow(()=>O.validate(s));
 p.stroll.species='maria';
 assert.throws(()=>O.validate(s),/친구별 나들이/,'남의 종을 담으면 거절한다');
 p.stroll.species='ridley';
 delete p.stroll.speciesDay;
 assert.throws(()=>O.validate(s),/친구별 나들이/,'다녀온 날을 적지 않으면 거절한다');
 p.stroll.speciesDay='1-0-0';
 p.speciesVisitDay=7;
 assert.throws(()=>O.validate(s),/친구별 나들이/,'하루 표시는 글자여야 한다');
});

test('SV-05 카드 문구가 가는 중과 도착을 구분한다', () => {
 const s=start();openAll(s);
 const p=pet(s,'jureong');
 p.stroll={x:p.x+.2,y:p.y,species:'jureong',speciesDay:'1-0-0',areaVisit:O.lifeArea(s,p),layout:s.layoutRevision,since:0,deadline:999,linger:16};
 const going=O.reason(s,p);
 p.stroll.arrivedAt=1;
 const there=O.reason(s,p);
 assert.notEqual(going,there);
 assert.equal(going,O.SPECIES_VISITS.jureong.going);
 assert.equal(there,O.SPECIES_VISITS.jureong.there);
 assert.equal(O.regionalLabel(p),O.SPECIES_VISITS.jureong.label);
});

test('SV-06 도중에 끊긴 나들이는 하루를 쓰지 않는다', () => {
 const s=start();openAll(s);
 const p=pet(s,'ridley');
 const E=require('../../app/src/main/assets/web/environment.js');
 const cal=E.calendar(s),today=cal.year+'-'+cal.index+'-'+Math.floor(cal.into/E.DAY_SECONDS);
 // 첫 일상이나 돌봄이 끼어들면 산책이 지워진다. 떠날 때 하루를 쓰면 그날은 영영 못 간다.
 const first=O.speciesOuting(s,p);
 assert.ok(first,'떠날 자리가 있어야 이 검사가 뜻이 있다');
 assert.equal(p.speciesVisitDay,undefined,'떠날 때에는 다녀온 날을 적지 않는다');
 assert.equal(first.speciesDay,today,'그 대신 산책이 오늘을 들고 간다');
 delete p.stroll;
 // 재시도 쉼이 지나기 전에는 바로 다시 떠나지 않는다
 assert.equal(O.speciesOuting(s,p),null,'끊긴 직후에는 잠시 쉰다');
 s.worldTick+=200;
 assert.ok(O.speciesOuting(s,p),'쉰 뒤에는 다시 떠날 수 있다');
 // 도착하면 그날은 끝이다
 p.speciesVisitDay=today;
 assert.equal(O.speciesOuting(s,p),null);
});
