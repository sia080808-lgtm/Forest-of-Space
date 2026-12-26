/* 철 나기 2단계(SRS v2.41 SR-09~11): 바람이 선 친구가 철 거처를 정하고, 머물고, 돌아온다. */
const {test}=require('node:test');
const a=require('node:assert/strict');
const path=require('node:path');
const web=path.join(__dirname,'../../app/src/main/assets/web');
const F=require(web+'/engine'),A=require(web+'/admin');
const O=F.Objects,{World,MeadowPuddles,MeadowGobi}=F,R=O.SEASON_RANGE;

// 여섯 지역이 열리고 징검다리가 놓인 여름 한낮의 숲. 첫 친구는 다 자랐고 이끼숲에 산다.
function world({meadow=true}={}){
 const s=F.create(0,7);
 s.started=true;s.environment.tutorialDone=true;s.recruitment.nextAttempt=1e9;s.sunlight.balance=500;
 for(const id of World.ADMIN_AREAS)A.run(F,s,'area',id,true);
 F.placeStreamCrossing(s,{x:1.58,y:2.44});
 A.run(F,s,'season',1);A.run(F,s,'time','noon');A.run(F,s,'weather','sun');A.run(F,s,'wind',5);
 s.weather.remaining=240;
 MeadowGobi.step(s);
 const g=s.world.meadowGobi;
 g.mounds.length=0;
 if(meadow)g.mounds.push({id:'gobi-soil-'+g.nextMound++,x:1.23,y:3.47,U:1.5,W:0,born:s.worldTick,until:s.worldTick+500});
 s.world.meadowPuddles=MeadowPuddles.active(s).map(z=>({...z,water:meadow?z.capacity:0}));
 // 대숲의 물은 대나무 물받이에 고인 빗물이다. 새 숲의 물받이는 비어 있어 채워 둔다.
 s.world.bambooSpring={water:2,cup:0,pouredAt:null};
 const p=s.individuals[0];
 delete p.taste;
 Object.assign(p,{x:.77,y:.87,B:58,nutrition:63,energy:77,xp:F.LEVELS.at(-1),visualStage:3,homeArea:'forest',personality:{a:0,c:0,e:0}});
 F.valid(s);
 return s;
}
// 관리자 명령은 친구 객체를 새로 만들 수 있다. 명령 뒤에는 first(s)로 다시 집는다.
const first=s=>s.individuals[0];
const wish=(s,p,side)=>p.seasonLean={v:side==='north'?3:-3,norm:0,wish:side,since:s.worldTick};
const guest=(s,id,over={})=>{const q={...F.clone(s.individuals[0]),id,name:id,x:.5,y:.6,...over};delete q.seasonLean;s.individuals.push(q);return q;};

test('SR-AC08 한 칸은 기후대 한 칸이다: 가운데에서 대숲·억새숲으로, 끝 땅에서는 가운데로만',()=>{
 const s=world(),p=s.individuals[0];
 const to=(home,side)=>{p.homeArea=home;wish(s,p,side);return O.seasonTarget(s,p);};
 a.equal(to('forest','north'),'lower');
 a.equal(to('forest','south'),'meadow');
 for(const home of ['lakeshore','south','creek']){a.equal(to(home,'north'),'lower');a.equal(to(home,'south'),'meadow');}
 a.equal(to('lower','south'),'forest');
 a.equal(to('meadow','north'),'forest');
 a.equal(to('lower','north'),null);
 a.equal(to('meadow','south'),null);
 // 분가한 집이 homeArea보다 먼저다.
 p.homeArea='forest';p.independent={at:0,to:'lower',arrived:true};wish(s,p,'north');
 a.equal(O.seasonTarget(s,p),null);
});

test('SR-AC09 다 자란 친구만, 낮의 좋은 날씨에, 살 수 있는 열린 땅으로 철 거처를 정한다',()=>{
 const s=world(),p=s.individuals[0];
 wish(s,p,'north');
 O.seasonRangeStep(s);
 a.deepEqual({to:p.seasonLean.to,from:p.seasonLean.from,dir:p.seasonLean.dir},{to:'lower',from:'forest',dir:'north'});
 a.equal(p.seasonLean.at,s.worldTick);
 a.equal(O.homeLandOf(p),'lower');
 F.valid(s);
 // 어린 친구는 바람이 서도 움직이지 않는다.
 const young=world(),q=young.individuals[0];q.visualStage=R.stage-1;wish(young,q,'north');
 O.seasonRangeStep(young);
 a.equal(q.seasonLean.to,undefined);a.equal(q.seasonLean.blocked,undefined);
 // 밤에는 판단하지 않는다.
 const night=world();A.run(F,night,'time','night');const n=first(night);wish(night,n,'north');
 O.seasonRangeStep(night);
 a.equal(n.seasonLean.to,undefined);a.equal(n.seasonLean.at,undefined);
 // 닫힌 땅으로는 가지 않고 이유를 적는다.
 const closed=world();A.run(F,closed,'area','lower',false);const c=first(closed);wish(closed,c,'north');
 O.seasonRangeStep(closed);
 a.equal(c.seasonLean.to,undefined);a.equal(c.seasonLean.blocked,'closed');
 F.valid(closed);
 // 바람이 없으면 아무 일도 없다.
 const calm=world(),k=calm.individuals[0];k.seasonLean={v:.2,norm:0};
 O.seasonRangeStep(calm);
 a.deepEqual(k.seasonLean,{v:.2,norm:0});
});

test('SR-AC10 살림이 없는 남쪽으로는 내려가지 않고(D1), 물과 먹이가 놓이면 내려간다',()=>{
 const bare=world({meadow:false}),p=bare.individuals[0];
 wish(bare,p,'south');
 O.seasonRangeStep(bare);
 a.equal(p.seasonLean.to,undefined);
 a.ok(['water','food'].includes(p.seasonLean.blocked),p.seasonLean.blocked);
 // 막힌 뒤에는 retry 틱 동안 다시 재지 않는다.
 const at=p.seasonLean.at;bare.worldTick+=R.retry-1;O.seasonRangeStep(bare);a.equal(p.seasonLean.at,at);
 F.valid(bare);
 const kept=world(),q=kept.individuals[0];
 wish(kept,q,'south');
 O.seasonRangeStep(kept);
 a.equal(q.seasonLean.to,'meadow');a.equal(q.seasonLean.blocked,undefined);
 F.valid(kept);
});

test('SR-AC11 개체값: 물을 많이 쓰는 친구는 물이 넉넉해야, 바람에 약한 친구는 잔잔해야 억새숲으로 간다',()=>{
 const T=require(web+'/traits');
 // 종족값은 레벨에 따라 오른다. 이 검사는 값이 갈리는 레벨 1의 수치로 본다.
 const as=(p,species)=>{Object.assign(p,{species,xp:0});delete p.taste;return T.preference(p).hex;};
 const s=world(),p=first(s),rows=()=>O.family(s).areas;
 // 물이 조금만 남은 억새숲: 보통 친구는 가고 물 5인 친구는 안 간다.
 s.world.meadowPuddles=MeadowPuddles.active(s).map((z,i)=>({...z,water:i?0:.7}));
 const water=O.areaConditions(s,p).meadow.water;
 a.ok(water>=.5&&water<R.water,'억새숲 물 '+water);
 a.equal(as(p,'duri').water,3);
 a.equal(O.seasonBlocked(s,p,'meadow',rows()),null);
 a.equal(as(p,'jureong').water,5);a.ok(5>=R.thirsty);
 a.equal(O.seasonBlocked(s,p,'meadow',rows()),'water');
 // 바람 18부터: 잎 2인 슈퍼범은 미루고 잎 3인 윌링키는 간다.
 const w=world();A.run(F,w,'wind',R.wind);
 const q=first(w);
 a.equal(as(q,'duri').leaf,3);
 a.equal(O.seasonBlocked(w,q,'meadow',O.family(w).areas),null);
 a.equal(as(q,'superbum').leaf,2);
 a.equal(O.seasonBlocked(w,q,'meadow',O.family(w).areas),'wind');
 a.equal(O.seasonBlocked(w,q,'lower',O.family(w).areas),null,'대숲은 바람을 따지지 않는다');
});

test('SR-AC12 철 손님은 그 땅의 자리 수까지만 든다',()=>{
 const s=world(),p=s.individuals[0],seats=O.family(s).areas.lower.seats;
 a.ok(seats>=1);
 for(let i=0;i<seats;i++)guest(s,'guest-'+i).seasonLean={v:3,norm:0,wish:'north',since:0,to:'lower',from:'forest',dir:'north',at:0};
 wish(s,p,'north');
 a.equal(O.seasonBlocked(s,p,'lower',O.family(s).areas),'seats');
 // 돌아가는 길인 손님은 세지 않는다.
 Object.assign(s.individuals.at(-1).seasonLean,{to:'forest',from:'forest',back:true});delete s.individuals.at(-1).seasonLean.dir;
 a.equal(O.seasonBlocked(s,p,'lower',O.family(s).areas),null);
 F.valid(s);
});

test('SR-AC13 한 틱에 한 친구만 정한다',()=>{
 const s=world(),p=s.individuals[0],q=guest(s,'second');
 wish(s,p,'north');wish(s,q,'north');
 O.seasonRangeStep(s);
 a.equal([p,q].filter(z=>z.seasonLean.to).length,1);
 s.worldTick++;O.seasonRangeStep(s);
 a.equal([p,q].filter(z=>z.seasonLean.to).length,2);
});

test('SR-AC14 하루는 머물고, 바람이 풀리거나 방향이 바뀌거나 살림이 사라지면 돌아온다',()=>{
 const start=()=>{const s=world(),p=s.individuals[0];wish(s,p,'north');O.seasonRangeStep(s);Object.assign(p,{x:O.LIFE_AREAS.lower.spots[0][0],y:O.LIFE_AREAS.lower.spots[0][1]});a.equal(O.lifeArea(s,p),'lower');return {s,p};};
 // 하루가 안 됐으면 바람이 풀려도 머문다.
 {const {s,p}=start();delete p.seasonLean.wish;delete p.seasonLean.since;
  s.worldTick+=R.stay-1;O.seasonRangeStep(s);a.equal(p.seasonLean.to,'lower');
  s.worldTick+=1;O.seasonRangeStep(s);
  a.deepEqual({to:p.seasonLean.to,back:p.seasonLean.back,dir:p.seasonLean.dir},{to:'forest',back:true,dir:undefined});
  a.equal(O.homeLandOf(p),'forest','돌아가는 길에는 원래 집이 집이다');
  F.valid(s);
  // 집에 닿으면 기록이 지워지고, 하루는 다시 떠나지 않는다.
  Object.assign(p,{x:.77,y:.87});s.worldTick++;O.seasonRangeStep(s);
  a.equal(p.seasonLean.to,undefined);a.equal(p.seasonLean.from,undefined);a.equal(p.seasonLean.back,undefined);
  const home=p.seasonLean.at;a.equal(home,s.worldTick);
  Object.assign(p.seasonLean,{v:3,wish:'north',since:s.worldTick});
  s.worldTick+=R.rest-1;O.seasonRangeStep(s);a.equal(p.seasonLean.at,home,'쉬는 하루 동안은 다시 재지 않는다');
  // 하루가 지나면 다시 잰다(시계를 건너뛴 숲이라 결과는 가거나, 죽순이 진 대숲의 먹이 부족으로 막히거나다).
  s.worldTick+=1;O.seasonRangeStep(s);a.equal(p.seasonLean.at,s.worldTick);
  a.ok(p.seasonLean.to==='lower'||p.seasonLean.blocked==='food',JSON.stringify(p.seasonLean));}
 // 바람이 그대로면 하루가 지나도 머문다.
 {const {s,p}=start();s.worldTick+=R.stay*3+1;O.seasonRangeStep(s);a.equal(p.seasonLean.to,'lower');a.equal(p.seasonLean.back,undefined);}
 // 바람이 반대로 서면 돌아온다.
 {const {s,p}=start();s.worldTick+=R.stay+1;p.seasonLean.wish='south';O.seasonRangeStep(s);a.equal(p.seasonLean.back,true,'#1 '+JSON.stringify(p.seasonLean)+' '+O.lifeArea(s,p));}
 // 땅이 닫히면 하루가 안 됐어도 철 거처를 접는다(닫을 때 친구가 그 땅 밖으로 옮겨져 이미 집에 있다).
 {const {s}=start();A.run(F,s,'area','lower',false);const p=first(s);s.worldTick+=10;O.seasonRangeStep(s);
  a.notEqual(O.lifeArea(s,p),'lower');a.notEqual(O.homeLandOf(p),'lower');
  a.ok(p.seasonLean.to===undefined||p.seasonLean.back===true&&p.seasonLean.to==='forest',JSON.stringify(p.seasonLean));F.valid(s);}
 // 억새숲의 물이 사라지면(겨울에 어는 웅덩이) 다음 점검 때 돌아온다.
 {const s=world(),p=s.individuals[0];wish(s,p,'south');O.seasonRangeStep(s);a.equal(p.seasonLean.to,'meadow');
  s.world.meadowPuddles=MeadowPuddles.active(s).map(z=>({...z,water:0}));
  s.worldTick+=R.retry-1;O.seasonRangeStep(s);a.equal(p.seasonLean.back,undefined);
  // 아직 집(이끼숲)을 떠나지 않았으니 돌아갈 길 없이 바로 접는다.
  s.worldTick+=1;O.seasonRangeStep(s);a.equal(p.seasonLean.to,undefined);a.equal(p.seasonLean.back,undefined);
  // 이미 억새숲에 가 있었다면 돌아가는 길에 오른다.
  wish(s,p,'south');Object.assign(p.seasonLean,{to:'meadow',from:'forest',dir:'south',at:s.worldTick});
  Object.assign(p,{x:O.LIFE_AREAS.meadow.spots[0][0],y:O.LIFE_AREAS.meadow.spots[0][1]});a.equal(O.lifeArea(s,p),'meadow');
  s.worldTick+=R.retry;O.seasonRangeStep(s);a.equal(p.seasonLean.back,true,'#3 '+JSON.stringify(p.seasonLean)+' '+O.lifeArea(s,p));a.equal(p.seasonLean.to,'forest');F.valid(s);}
});

test('SR-AC15 철 거처로 실제로 걸어가 머물고, 그동안 집과 적응은 바뀌지 않는다',()=>{
 const s=world(),p=s.individuals[0];
 p.lineageAdapt=0;
 wish(s,p,'north');
 let there=0,day=0,reached=null;
 for(let i=0;i<2400;i++){
  // 바람과 날씨를 붙잡아 둔다(이 검사는 걷기와 머물기만 본다).
  Object.assign(p.seasonLean,{v:3,norm:0,wish:'north'});p.seasonLean.since??=s.worldTick;
  Object.assign(s.weather,{kind:'sun',wind:5,remaining:240,transition:0});
  F.step(s);
  if(O.lifeArea(s,p)==='lower'){reached??=i;if(reached!==null)there++;}
  if(reached!==null)day++;
 }
 a.equal(p.seasonLean.to,'lower');
 a.ok(reached!==null&&reached<1200,'대숲에 닿은 틱 '+reached);
 a.ok(there/day>.35,'닿은 뒤 대숲에 있던 비율 '+(there/day).toFixed(2));
 a.equal(p.homeArea,'forest','철 거처에 하루를 머물러도 집은 그대로다');
 a.equal(p.lineageAdapt,0);
 F.valid(s);
 const loaded=F.migrate(JSON.parse(JSON.stringify(s)),0);
 a.deepEqual(loaded.individuals[0].seasonLean,p.seasonLean);
});

test('SR-AC17 철 거처에 머문 시간은 집을 정하는 합계에 들지 않아, 돌아온 뒤에도 집이 바뀌지 않는다',()=>{
 const s=world(),p=first(s);
 wish(s,p,'north');O.seasonRangeStep(s);
 Object.assign(p,{x:O.LIFE_AREAS.lower.spots[0][0],y:O.LIFE_AREAS.lower.spots[0][1]});
 delete p.areaDay;
 for(let i=0;i<700;i++){s.worldTick++;O.homeStep(s,p);}
 a.equal(p.areaDay,undefined,'머무는 동안은 세지 않는다');
 // 바람이 풀려 돌아와 기록이 지워진 뒤 같은 날 집에서 보낸 시간만 남는다.
 Object.assign(p,{x:.77,y:.87});delete p.seasonLean.wish;delete p.seasonLean.since;
 s.worldTick+=R.stay;O.seasonRangeStep(s);
 a.equal(p.seasonLean.to,undefined);
 for(let i=0;i<2400;i++){s.worldTick++;O.homeStep(s,p);}
 a.equal(p.homeArea,'forest');
});

test('SR-AC18 앞 순서 친구가 밤에 바람이 서 있어도 뒤 순서 친구의 귀가 처리는 밀리지 않는다',()=>{
 const s=world();
 guest(s,'second');
 A.run(F,s,'time','night');
 const p=first(s),back=s.individuals.find(z=>z.id==='second');
 wish(s,p,'north');
 back.seasonLean={v:0,norm:0,to:'forest',from:'forest',back:true,at:0};
 a.equal(O.lifeArea(s,back),'forest');
 O.seasonRangeStep(s);
 a.equal(p.seasonLean.to,undefined,'밤에는 새로 정하지 않는다');
 a.equal(back.seasonLean.to,undefined,'이미 집에 닿은 친구는 바로 접는다');
});

test('SR-AC19 돌아갈 집이 닫히거나 길이 끊기면 철 거처를 접고 묶여 있지 않는다',()=>{
 // 돌아가는 길인데 그 땅이 닫혔다.
 const s=world(),p0=first(s);
 p0.homeArea='creek';wish(s,p0,'north');O.seasonRangeStep(s);
 a.deepEqual([p0.seasonLean.to,p0.seasonLean.from],['lower','creek']);
 A.run(F,s,'area','creek',false);
 const p=first(s);
 Object.assign(p,{x:O.LIFE_AREAS.lower.spots[0][0],y:O.LIFE_AREAS.lower.spots[0][1]});
 delete p.seasonLean.wish;delete p.seasonLean.since;
 s.worldTick+=R.stay+1;O.seasonRangeStep(s);s.worldTick++;O.seasonRangeStep(s);
 a.equal(p.seasonLean.to,undefined,JSON.stringify(p.seasonLean));
 a.equal(O.homeLandOf(p),undefined);
 // 닫힌 땅을 집으로 적어 둔 친구는 지금 있는 땅을 사는 곳으로 본다.
 wish(s,p,'south');
 a.equal(O.seasonTarget(s,p),'forest');
 // 아직 닿지 못했는데 길이 끊겼다: 다음 점검 때 접는다.
 const w=world(),q=first(w);
 wish(w,q,'south');O.seasonRangeStep(w);a.equal(q.seasonLean.to,'meadow');
 const Space=require(web+'/spatial'),route=Space.route;
 Space.route=()=>null;
 try{w.worldTick+=R.retry;O.seasonRangeStep(w);}finally{Space.route=route;}
 a.equal(q.seasonLean.to,undefined,JSON.stringify(q.seasonLean));
});

test('SR-AC20 철 거처에 머무는 동안은 그 땅의 물·먹이를 걸어서 30초 몫만큼 먼저 고른다',()=>{
 const s=world(),p=first(s);
 Object.assign(p,{B:20,nutrition:20});
 const score=(id,kind,reason)=>{const o=O.option(s,p,id,kind,reason);a.equal(o.fail,undefined,id+' '+o.fail);return o.score;};
 const plain={water:score('spring','drink','water'),food:score('litter','nutrition','nutrition')};
 // 대숲에 사는 친구가 추워서 이끼숲을 철 거처로 삼았다.
 p.homeArea='lower';wish(s,p,'south');O.seasonRangeStep(s);
 a.equal(p.seasonLean.to,'forest');
 a.ok(Math.abs(score('spring','drink','water')-plain.water-60)<1e-9);
 a.ok(Math.abs(score('litter','nutrition','nutrition')-plain.food-60)<1e-9);
 // 돌아가는 길에는 먼저 고르지 않는다.
 Object.assign(p.seasonLean,{back:true});delete p.seasonLean.dir;
 a.equal(score('spring','drink','water'),plain.water);
 // 분가한 집은 예전 그대로다(잠자리·쉼만 먼저).
 delete p.seasonLean;p.independent={at:0,to:'forest',arrived:true};
 a.equal(score('spring','drink','water'),plain.water);
 a.equal(score('litter','nutrition','nutrition'),plain.food);
});

test('SR-AC21 철 거처에 머무는 친구의 산책은 그 땅 안에서 돌고, 밖에 있으면 그 땅으로 돌아간다',()=>{
 const s=world(),p=first(s),rng=()=>.37;
 const plain=O.strollTarget(s,p,rng);
 wish(s,p,'north');O.seasonRangeStep(s);a.equal(p.seasonLean.to,'lower');
 // 아직 이끼숲에 있다: 산책 목적지가 대숲이다.
 const home=O.strollTarget(s,p,rng);
 a.equal(O.lifeArea(s,home),'lower');a.equal(home.far,true);
 // 대숲에 닿은 뒤에도 대숲 안에서 돈다.
 Object.assign(p,{x:O.LIFE_AREAS.lower.spots[0][0],y:O.LIFE_AREAS.lower.spots[0][1]});
 for(const r of [.05,.37,.61,.93]){const q=O.strollTarget(s,p,()=>r);a.equal(O.lifeArea(s,q),'lower');a.equal(q.far,false);}
 // 돌아가는 길과 철 거처가 없는 친구는 예전 산책 그대로다.
 Object.assign(p,{x:.77,y:.87});
 Object.assign(p.seasonLean,{to:'forest',from:'forest',back:true});delete p.seasonLean.dir;
 a.deepEqual(O.strollTarget(s,p,rng),plain);
 delete p.seasonLean;
 a.deepEqual(O.strollTarget(s,p,rng),plain);
});

test('SR-AC22 억새숲 웅덩이 자리에 쌓인 눈은 겨울 물이다: 살림으로 세고, 친구가 먹고, 녹으면 물이 된다',()=>{
 const P=MeadowPuddles,s=world({meadow:false}),p=first(s);
 a.equal(O.areaConditions(s,p).meadow.water,0);
 // 눈이 쌓이면 그 땅의 물로 센다(얼었든 말랐든).
 for(const z of s.world.meadowPuddles)z.snow=z.capacity*.5;
 F.valid(s);
 a.ok(O.areaConditions(s,p).meadow.water>=1);
 a.equal(P.key(s,s.world.meadowPuddles[0]),'snow');
 a.equal(P.offered(s,{...s.world.meadowPuddles[0],snow:P.SNOW.least/2}),0,'조금 남은 눈은 고르지 않는다');
 // 얼지 않은 물이 있으면 물이 먼저다.
 a.equal(P.key(s,{...s.world.meadowPuddles[0],water:1}),'water');
 // 눈이 내리면 쌓이고 원장에 적힌다. 따뜻해지면 녹아 물이 된다(합계는 그대로).
 const w=world({meadow:false}),cover=()=>0,before=w.ledger.snow;
 w.climate.T=0;
 P.step(w,0,1,cover,.3,1);
 const lying=w.world.meadowPuddles.reduce((n,z)=>n+(z.snow||0),0);
 a.ok(lying>0);a.ok(Math.abs(w.ledger.snow-before-lying)<1e-9);
 // 1.3.222: 바람들판 웅덩이는 얼지 않는다. 따뜻해지면 눈이 녹아 물이 된다. 녹는 것은 눈에서 물로 옮기는 것이라 합계가 같다(넘친 몫만 빠진다).
 w.climate.T=40;
 const total=P.total(w),out=w.ledger.outflow,gone=w.ledger.evaporation,seep=w.ledger.spring,snow=lying;
 P.step(w,0,1,cover,.3,0);
 a.ok(w.world.meadowPuddles.reduce((n,z)=>n+(z.snow||0),0)<snow,'눈이 녹았다');
 a.ok(w.world.meadowPuddles.some(z=>z.water>0));
 // 땅속에서 스민 물(spring)을 빼면 합계가 같다.
 a.ok(Math.abs(total+(w.ledger.spring-seep)-P.total(w)-(w.ledger.outflow-out)-(w.ledger.evaporation-gone))<1e-9);
 // 겨울, 물은 없고 눈만 있는 억새숲에서 목마른 친구가 눈을 먹는다.
 A.run(F,s,'season',3);
 const q=first(s);
 for(const z of s.world.meadowPuddles){z.water=0;z.snow=z.capacity*.5;}
 const pool=s.world.meadowPuddles[2];
 Object.assign(q,{x:pool.x,y:pool.y+pool.ry+.12,B:15,nutrition:70,energy:80});
const thirst=q.B;
 for(let i=0;i<120;i++){Object.assign(s.weather,{kind:'cloud',wind:5,remaining:240,transition:0});s.climate.T=0;F.step(s);}
 a.ok(s.world.meadowPuddles.some(z=>(z.snow||0)<z.capacity*.5-1e-6),'눈이 줄었다');
 a.ok(q.B>thirst+5,'눈을 먹어 수분이 올랐다 '+q.B);
 F.valid(s);
});

test('SR-AC16 잘못된 철 거처 기록은 거절한다',()=>{
 const s=world(),ok={v:3,norm:0,wish:'north',since:0,to:'lower',from:'forest',dir:'north',at:0};
 const set=row=>{const x=F.clone(s);x.individuals[0].seasonLean=row;return x;};
 F.valid(set(ok));
 F.valid(set({v:0,norm:0,to:'forest',from:'forest',back:true,at:5}));
 F.valid(set({v:-3,norm:0,wish:'south',since:0,blocked:'water',at:3}));
 for(const bad of [{...ok,to:'moon'},{...ok,from:undefined},{...ok,dir:undefined},{...ok,dir:'east'},{...ok,at:undefined},{...ok,at:-1},
  {...ok,back:true},{...ok,back:false},{...ok,blocked:'water'},{v:0,norm:0,blocked:'tired'},{v:0,norm:0,back:true},{v:0,norm:0,dir:'north'}]){
  const row=Object.fromEntries(Object.entries(bad).filter(([,v])=>v!==undefined));
  a.throws(()=>F.valid(set(row)),/철을 나는 기록/,JSON.stringify(row));
 }
});

// SR-17: 추위를 타는 친구가 남쪽 철 거처로 가는 길에 숲의 은신처에 묶이지 않고, 억새 지붕 쉼터에서 몸을 덥힌다.
function winterGuest({roof=true}={}){
 const s=world(),D=require(web+'/bamboo-decor');
 s.sunlight.balance=5000;
 if(roof)F.layout(s,{[D.nextId(s,D.ROOF)]:{x:1.2,y:3.6,flip:false}},{purchase:true});
 A.run(F,s,'season',3);A.run(F,s,'time','noon');A.run(F,s,'weather','cloud');A.run(F,s,'wind',5);
 const g=s.world.meadowGobi;
 g.mounds.length=0;g.mounds.push({id:'gobi-soil-'+g.nextMound++,x:1.23,y:3.47,U:1.5,W:0,born:s.worldTick,until:s.worldTick+500});
 s.world.meadowPuddles=MeadowPuddles.active(s).map(z=>({...z,water:z.capacity}));
 const p=first(s);
 Object.assign(p,{x:.77,y:.87,B:58,nutrition:63,energy:77});
 p.seasonLean={v:-3,norm:0,wish:'south',since:s.worldTick,to:'meadow',from:'forest',dir:'south',at:s.worldTick};
 F.valid(s);
 return {s,D};
}
const coldStep=s=>{Object.assign(s.weather,{kind:'cloud',wind:5,remaining:240,transition:0});s.climate.T=20;F.step(s);};

test('SR-AC23 추위를 타는 철 손님은 추워도 억새숲으로 걸어가 억새 지붕 쉼터에서 몸을 덥힌다',()=>{
 const {s,D}=winterGuest();
 a.ok(require(web+'/traits').ofPet(first(s)).cold<0,'첫 친구는 추위를 탄다');
 let under=0,shelter=0;
 for(let i=0;i<400;i++){
  coldStep(s);
  const p=first(s);
  if(p.objectTask?.object==='shelter'||p.shelter?.facilityId)shelter++;
  if(D.meadowRoof(s,p)){under++;a.equal(p.stroll.decorReason,'warm');}
 }
 a.equal(shelter,0,'숲의 은신처로 가지 않았다');
 a.ok(under>250,'지붕 밑에 머문 틱 '+under);
 a.equal(O.lifeArea(s,first(s)),'meadow');
 F.valid(s);
 F.valid(F.clone(s));
});

test('SR-AC24 억새 지붕 쉼터가 없거나, 철 거처가 없거나, 위험하면 예전처럼 은신처로 간다',()=>{
 const run=({s},n=200)=>{let shelter=0;for(let i=0;i<n;i++){coldStep(s);const p=first(s);if(p.objectTask?.object==='shelter'||p.shelter?.facilityId)shelter++;}F.valid(s);return shelter;};
 a.ok(run(winterGuest({roof:false}))>0,'지붕 쉼터가 없으면 은신처');
 const plain=winterGuest();
 delete first(plain.s).seasonLean;
 a.ok(run(plain)>0,'철 거처가 없으면 은신처');
 a.notEqual(O.lifeArea(plain.s,first(plain.s)),'meadow');
});

test('SR-AC25 억새숲에 놓은 쉼 자리는 쉴 곳으로 센다: 지붕 쉼터는 눈 오는 날에도, 지붕 없는 자리는 마른 날에만',()=>{
 const D=require(web+'/bamboo-decor');
 const rest=s=>O.areaConditions(s,first(s)).meadow.rest;
 const bare=world();
 A.run(F,bare,'season',3);A.run(F,bare,'weather','snow');
 const none=rest(bare);
 const {s}=winterGuest();
 A.run(F,s,'weather','snow');
 a.ok(rest(s)>=none+1.5-1e-9,'지붕 쉼터 두 자리 '+rest(s)+' / '+none);
 a.ok(rest(s)>=.65);
 const t=world();
 t.sunlight.balance=5000;
 F.layout(t,{[D.nextId(t,D.STONE_BENCH)]:{x:1.2,y:3.6,flip:false}},{purchase:true});
 A.run(F,t,'weather','sun');
 const dry=rest(t);
 A.run(F,t,'weather','snow');
 a.ok(dry>rest(t),'돌벤치는 눈 오는 날에는 세지 않는다');
 F.valid(s);F.valid(t);
});

