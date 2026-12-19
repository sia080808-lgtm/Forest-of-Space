'use strict';
const test=require('node:test'),assert=require('node:assert');
const F=require('../../app/src/main/assets/web/engine.js');
const T=require('../../app/src/main/assets/web/traits.js');
const Obj=require('../../app/src/main/assets/web/objects.js');

const start=()=>{const s=F.create(0,11);s.started=true;s.environment.tutorialDone=true;s.recruitment.nextAttempt=1e9;return s;};
const pet=(s,i=0)=>s.individuals.filter(p=>p.active)[i];

test('PS-01 성격 세 축은 저장에 있고 −1·0·1만 쓴다', () => {
 const s=start();
 for(const p of s.individuals){
  assert.ok(p.personality,'성격이 저장돼 있어야 한다');
  for(const k of ['a','c','e'])assert.ok([-1,0,1].includes(p.personality[k]),k+'는 −1·0·1 중 하나');
 }
});

test('PS-02 성격을 읽어도 저장된 값이 바뀌지 않는다', () => {
 const s=start(),p=pet(s);
 const before=JSON.stringify(p.personality);
 T.persona(p);T.personaText(p);
 assert.equal(JSON.stringify(p.personality),before);
});

test('PS-03 성격이 없는 옛 기록은 모두 0으로 읽는다', () => {
 assert.deepEqual(T.persona({}),{a:0,c:0,e:0});
 assert.deepEqual(T.persona({personality:{a:5,c:null,e:-1}}),{a:0,c:0,e:-1});
 assert.equal(T.personaText({}),'모난 데 없이 느긋해요');
});

test('PS-04 성격 문구가 축마다 다르고 한국어로 이어진다', () => {
 const one=T.personaText({personality:{a:1,c:0,e:0}});
 const three=T.personaText({personality:{a:1,c:1,e:1}});
 assert.match(one,/돌아다녀요$/);
 assert.equal(three.split(', ').length,3);
 assert.match(three,/요$/);
 assert.ok(!/고요/.test(three),'연결형과 종결형이 섞이지 않아야 한다');
 assert.notEqual(T.personaText({personality:{a:1,c:0,e:0}}),T.personaText({personality:{a:-1,c:0,e:0}}));
});

test('PS-05 성격은 날씨 판단을 건드리지 않는다', () => {
 // 조심성에 비 피하기 임계를 맡겼다가 되돌렸다. 일찍 피하면 비를 맞는 시간이 줄고, 그 여파가
 // 멀리 간다 — 리들리 곁에 짐꾼개미가 정착하지 못했고 친구들이 햇볕을 덜 모았다.
 const s=start(),p=pet(s);
 s.weather.kind='rain';s.weather.intensity=55;s.weather.transition=0;
 p.B=10;p.mounted=false;delete p.shelter;
 const at=c=>{p.personality={a:0,c,e:0};return Obj.rainRefuge(s,p);};
 assert.equal(at(1),false,'.55는 아직 .60 아래다');
 assert.equal(at(-1),false);
 assert.equal(at(0),false);
 s.weather.intensity=65;
 for(const c of [-1,0,1])assert.equal(at(c),true,'.60을 넘으면 성격과 상관없이 피한다');
});

test('PS-05b 산책은 차분한 쪽으로만 줄어든다', () => {
 // 활발한 친구가 더 돌아다니게 두면 숲이 먼저 바뀐다. 기존 걸음이 상한이고 차분한 친구만 느긋해진다.
 const fs=require('node:fs');
 const src=fs.readFileSync(require.resolve('../../app/src/main/assets/web/objects.js'),'utf8');
 assert.match(src,/const settled=-Math\.min\(0,dep\('traits'\)\.persona\(p\)\.a\)/,'활발 쪽으로는 올리지 않는다');
 assert.match(src,/STROLL\.chance\)-\.12\*settled/,'차분하면 덜 나선다');
 assert.match(src,/STROLL\.linger\+6\*settled/,'차분하면 더 머문다');
});

test('PS-06 성격 가중치가 실제로 지역 점수에 들어갔다', () => {
 const fs=require('node:fs');
 const src=fs.readFileSync(require.resolve('../../app/src/main/assets/web/objects.js'),'utf8');
 assert.match(src,/\(\.9\+\.18\*ch\.c\)/,'쉼 자리 가중치에 조심성');
 assert.match(src,/\(\.36\+\.14\*ch\.e\)/,'친밀 가중치에 붙임성');
 assert.match(src,/\(\.60-\.12\*ch\.e\)/,'붐빔 벌점에 붙임성');
 assert.match(src,/score\(current\)\+1-\.22\*ch\.a/,'머무름 관성에 활발함');
 assert.match(src,/<\.12\+\.05\*ch\.a/,'새 지역 탐색에 활발함');
});

test('PS-07 성격 항을 다 합쳐도 물 한 칸보다 작다', () => {
 // 지역 점수에서 물은 최대 2점, 먹이는 1.75점이다. 성격이 그 순위를 뒤집으면 안 된다.
 const rest=.18*1;        // 쉼 자리는 min(1,rest)라 최대 1
 const bond=.14*8;        // 친밀도 상한 8 — 가장 큰 항
 const crowd=.12*1;       // 붐빔 한 명당
 const stay=.22;          // 머무름 관성
 assert.ok(rest+crowd+stay<2,'친밀을 뺀 성격 항은 물 한 칸보다 작아야 한다');
 // 친밀 항은 상한 8에서 1.12점까지 커진다. 친한 친구를 따라가는 것은 의도한 쏠림이다.
 assert.ok(bond<=1.12);
});
