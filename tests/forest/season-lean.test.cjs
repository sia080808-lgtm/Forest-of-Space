/* 철 나기 1단계(SRS v2.41 SR-04~08): 더위·추위가 개체마다 쌓이고 적힌다.
   그 기록을 읽어 행동을 바꾸는 것은 2단계(seasonRangeStep, season-range.test.cjs) 하나뿐이다.
   이 파일은 "누적 자체는 적기만 한다"를 지킨다. */
const {test}=require('node:test');
const a=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const web=path.join(__dirname,'../../app/src/main/assets/web');
const F=require(web+'/engine'),A=require(web+'/admin'),W=require(web+'/weather-care'),T=require(web+'/traits');
const O=F.Objects,L=O.SEASON_LEAN;
const MEADOW=F.World.SOUTH_SCROLL_END,NORTH=F.World.BAMBOO_BAND.y0;

function world(seed=25){
 const s=F.create(0,seed);
 s.started=true;s.environment.tutorialDone=true;s.recruitment.nextAttempt=1e9;
 for(const id of F.World.ADMIN_AREAS)A.run(F,s,'area',id,true);
 A.run(F,s,'weather','sun');A.run(F,s,'wind',10);
 return s;
}
// 엔진을 돌리지 않고 누적만 n번 돌린다(공기와 자리는 시험이 정한다).
function soak(s,p,n,T0){
 for(let i=0;i<n;i++){s.worldTick+=L.every-(s.worldTick%L.every);if(T0!==undefined)s.climate.T=T0;O.seasonStep(s,p);}
}
const fresh=(s,over={})=>{const p=s.individuals[0];delete p.seasonLean;delete p.homeArea;delete p.lineageAdapt;Object.assign(p,{x:.5,y:.5,personality:{a:0,c:0,e:0}},over);return p;};

test('SR-AC01 누적은 적기만 한다 — 철 거처(2단계)를 끄면 숲의 다른 어떤 값도 바뀌지 않는다',()=>{
 // 겨울에서 여름으로 넘겨 남쪽·북쪽 바람이 모두 서게 하고, 중간에 저장했다 연다.
 const run=on=>{
  let s=world(11);
  s.deviceId='season-lean-test'; // 기기 id가 모색을 정하므로 두 실행을 같게 맞춘다
  for(const sp of ['bonbon','neolbi','jureong','superbum'])A.run(F,s,'welcome',sp);
  A.run(F,s,'climate','C02');A.run(F,s,'season',3);
  const real=O.seasonStep,range=O.seasonRangeStep,seen=new Set();
  // Objects는 얼리지 않은 객체라 엔진이 부르는 자리만 잠깐 비운다. 기록을 읽는 2단계는 두 쪽 모두 끈다.
  O.seasonRangeStep=()=>{};
  if(!on)O.seasonStep=()=>{};
  try{
   for(let i=0;i<2400;i++){
    if(i===900){A.run(F,s,'climate','C04');A.run(F,s,'season',1);}
    if(i===1200)s=F.migrate(JSON.parse(JSON.stringify(s)),0);
    F.step(s);
    for(const p of s.individuals)if(p.seasonLean?.wish)seen.add(p.seasonLean.wish);
   }
  }finally{O.seasonStep=real;O.seasonRangeStep=range;}
  return {s,seen};
 };
 const on=run(true),off=run(false);
 a.deepEqual([...on.seen].sort(),['north','south'],'켠 쪽은 두 방향이 모두 서야 한다');
 a.equal(off.seen.size,0);
 a.ok(off.s.individuals.every(p=>!p.seasonLean));
 for(const p of on.s.individuals)delete p.seasonLean;
 a.deepEqual(JSON.parse(JSON.stringify(on.s)),JSON.parse(JSON.stringify(off.s)));
});

// SR-17: 추위를 철 거처로 가는 걸음으로 푸는 자리(seasonLean 1)와 억새 지붕 쉼터를 덥히는 자리로 치는 두 곳(homeLandOf 2).
const OBJECTS_COUNT={homeLandOf:12,seasonLean:51,thermalCost:3,seasonThreshold:3,seasonLeanOf:2,seasonStep:2,seasonTarget:3,seasonBlocked:3,seasonRangeStep:2};
test('SR-AC02 이 기록을 읽는 곳은 objects.js 안뿐이고, 수분·영양·기운 계산은 읽지 않는다',()=>{
 const words=/seasonLean\w*|seasonThreshold|thermalCost|seasonStep|seasonRangeStep|homeLandOf|seasonTarget|seasonBlocked/g;
 const count=file=>{
  const out={};
  for(const w of fs.readFileSync(path.join(web,file),'utf8').match(words)||[])out[w]=(out[w]||0)+1;
  return out;
 };
 for(const file of fs.readdirSync(web).filter(f=>f.endsWith('.js'))){
  if(file==='objects.js')continue;
  // engine.js: 틱마다 부르는 두 줄과, 엘레판을 첫 친구에서 베껴 만들 때 지우는 한 줄.
  a.deepEqual(count(file),file==='engine.js'?{seasonRangeStep:1,seasonStep:1,seasonLean:1}:{},file+'은 철 나기 기록을 읽지 않는다');
 }
 // objects.js 안에서 읽는 곳이 늘면 여기서 걸린다. 늘릴 때는 그 자리가 무엇을 바꾸는지 SRS에 적고 숫자를 고친다.
 a.deepEqual(count('objects.js'),OBJECTS_COUNT);
 // 날씨 궁합 점수와 땅의 살림 계산은 기록을 읽지 않는다(철 거처는 homeLandOf로만 닿는다).
 const src=fs.readFileSync(path.join(web,'objects.js'),'utf8');
 for(const [from,to] of [['function weatherPreference(','function regionalSeasonStep('],['function areaConditions(','function weatherPreference(']]){
  const i=src.indexOf(from),j=src.indexOf(to,i);
  a.ok(i>0&&j>i,from);
  a.equal(/seasonLean|homeLandOf/.test(src.slice(i,j)),false,from);
 }
});

test('SR-AC03 더위는 북쪽, 추위는 남쪽 바람으로 쌓이고, 익숙해진 날씨에서는 0이다',()=>{
 const s=world(),p=fresh(s);
 soak(s,p,1,55);
 a.equal(O.seasonLeanOf(p),0,'처음 잴 때는 기울기가 없다');
 a.ok(Object.is(p.seasonLean.v,0)&&Object.is(p.seasonLean.norm,0),'-0은 저장을 거치면 0이 되므로 처음부터 0으로 적는다');
 a.deepEqual(F.clone(s),s);
 soak(s,p,200,55);
 a.equal(p.seasonLean.wish,undefined,'쾌적한 공기에서는 바라는 곳이 없다');
 soak(s,p,120,20);
 a.ok(O.seasonLeanOf(p)<-O.seasonThreshold(p));
 a.equal(p.seasonLean.wish,'south');
 a.ok(Number.isSafeInteger(p.seasonLean.since));
 const q=fresh(s);
 soak(s,q,1,55);soak(s,q,120,85);
 a.equal(q.seasonLean.wish,'north');
 // 같은 추위가 오래가면 그 날씨에 익숙해져 바람이 풀린다.
 const r=fresh(s);
 soak(s,r,1,55);soak(s,r,120,30);
 a.equal(r.seasonLean.wish,'south');
 soak(s,r,L.year/L.every*4,30);
 a.equal(r.seasonLean.wish,undefined);
 a.ok(Math.abs(O.seasonLeanOf(r))<.2);
 F.valid(s);
});

test('SR-AC04 같은 날씨라도 위도가 다르면 다르게 쌓인다',()=>{
 const at=(y,T0)=>{
  const s=world();A.run(F,s,'time','noon');
  const p=fresh(s,{x:1.56,y});
  s.climate.T=T0;
  return {cost:O.thermalCost(s,p),felt:W.feltAir(s,p)};
 };
 const coldForest=at(.5,30),coldMeadow=at(MEADOW,30);
 a.ok(coldMeadow.felt>coldForest.felt);
 a.ok(coldMeadow.cost>coldForest.cost,'남쪽 끝에서는 추위가 덜 쌓인다');
 const hotForest=at(.5,72),hotGrove=at(NORTH,72);
 a.ok(hotGrove.felt<hotForest.felt);
 a.ok(hotGrove.cost<hotForest.cost,'북쪽 끝에서는 더위가 덜 쌓인다');
});

test('SR-AC05 개체값: 추위에 약한 친구가 먼저, 더 크게 남쪽을 바란다',()=>{
 const run=species=>{
  const s=world(),p=fresh(s,{species});
  delete p.taste;
  soak(s,p,1,55);
  let first=null;
  for(let i=1;i<=200;i++){soak(s,p,1,34);if(first===null&&p.seasonLean.wish==='south')first=i;}
  return {first,lean:O.seasonLeanOf(p)};
 };
 const weak=run('neolbi'),hardy=run('superbum'); // 추위 1 대 5
 a.equal(T.ofPet({species:'neolbi'}).hex.cold,1);a.equal(T.ofPet({species:'superbum'}).hex.cold,5);
 a.ok(weak.first!==null&&hardy.first!==null);
 a.ok(weak.first<hardy.first,'엘레판 '+weak.first+' < 슈퍼범 '+hardy.first);
 a.ok(weak.lean<hardy.lean);
 // 물려받은 취향(추위 +2)은 같은 종 안에서도 문턱 넘는 때를 늦춘다.
 const s=world(),kin=fresh(s,{species:'duri',taste:{cold:2,water:-2}}),plain={...F.clone(kin),id:'plain'};
 delete plain.taste;delete plain.seasonLean;
 a.ok(T.validTaste('duri',kin.taste));
 s.climate.T=34;
 a.ok(O.thermalCost(s,kin)>O.thermalCost(s,plain),'추위에 강한 핏줄은 덜 쌓인다');
});

test('SR-AC06 성격과 적응: 활동성·조심성은 문턱을 낮추고, 적응한 땅은 높인다',()=>{
 const s=world(),p=fresh(s);
 const base=O.seasonThreshold(p);
 a.equal(base,L.enter);
 p.personality={a:1,c:0,e:0};a.ok(O.seasonThreshold(p)<base);
 p.personality={a:0,c:1,e:0};a.ok(O.seasonThreshold(p)<base);
 p.personality={a:-1,c:-1,e:0};a.ok(O.seasonThreshold(p)>base);
 p.personality={a:0,c:0,e:1};a.equal(O.seasonThreshold(p),base,'붙임성은 문턱을 바꾸지 않는다(따라가기는 3단계)');
 p.personality={a:0,c:0,e:0};p.homeArea='forest';p.lineageAdapt=2;
 a.equal(O.seasonThreshold(p),base+2*L.adapt);
 // 같은 추위에서 문턱이 낮은 친구가 먼저 선다.
 const first=personality=>{
  const w=world(),q=fresh(w,{personality});
  soak(w,q,1,55);
  for(let i=1;i<=300;i++){soak(w,q,1,38);if(q.seasonLean.wish)return i;}
  return Infinity;
 };
 a.ok(first({a:1,c:1,e:0})<first({a:-1,c:-1,e:0}));
});

test('SR-AC07 문턱 언저리에서 오락가락하지 않고, 저장했다 열어도 그대로다',()=>{
 const s=world(),p=fresh(s);
 soak(s,p,1,55);soak(s,p,120,25);
 a.equal(p.seasonLean.wish,'south');
 const since=p.seasonLean.since;
 // 문턱 아래로 조금 내려와도 절반까지는 그대로다.
 p.seasonLean.v=p.seasonLean.norm-O.seasonThreshold(p)*.8;
 s.climate.T=55;const hold=O.thermalCost(s,p);
 a.equal(hold,0);
 s.worldTick+=L.every-(s.worldTick%L.every);O.seasonStep(s,p);
 a.equal(p.seasonLean.wish,'south');a.equal(p.seasonLean.since,since);
 soak(s,p,400,55);
 a.equal(p.seasonLean.wish,undefined);a.equal(p.seasonLean.since,undefined);
 soak(s,p,120,25);
 const loaded=F.migrate(JSON.parse(JSON.stringify(s)),0);
 a.deepEqual(loaded.individuals[0].seasonLean,p.seasonLean);
 F.valid(loaded);
 // 기록이 없는 예전 저장은 그대로 열리고, 첫 누적에서 기울기 0으로 시작한다.
 const old=JSON.parse(JSON.stringify(s));for(const q of old.individuals)delete q.seasonLean;
 const opened=F.migrate(old,0);F.valid(opened);
 a.equal(opened.individuals[0].seasonLean,undefined);
 for(const bad of [{v:1},{v:NaN,norm:0},{v:0,norm:L.max+1},{v:0,norm:0,wish:'east',since:1},{v:0,norm:0,wish:'south'},{v:0,norm:0,since:3},{v:0,norm:0,extra:1},[]]){
  const broken=F.clone(s);broken.individuals[0].seasonLean=bad;
  a.throws(()=>F.valid(broken),/철을 나는 기록/);
 }
});
