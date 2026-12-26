'use strict';
// 겨울 억새(docs/silvergrass-winter): 늦가을·겨울에 바람들판의 억새 잎이 떨어져 한 자리에 모이고 기존 낙엽더미로 삭는다.
const {test}=require('node:test');
const a=require('node:assert/strict');
const F=require('../../app/src/main/assets/web/engine');
const A=require('../../app/src/main/assets/web/admin');
const {Litter:L,World:W,Objects:O,Environment:E}=F;

const first=s=>s.individuals[0];
const silver=s=>s.objects.litter.silver;
const heaps=s=>L.piles(s).filter(p=>p.kind==='silvergrass');
const blades=s=>L.leaves(s).filter(l=>l.kind==='silvergrass');
// season: 0 봄 … 3 겨울, into: 그 철에 들어선 뒤의 초.
function world({season=3,into=0,meadow=true}={}){
 const s=F.create(0,7);
 s.started=true;s.environment.tutorialDone=true;s.recruitment.nextAttempt=1e9;s.sunlight.balance=500;
 for(const id of W.ADMIN_AREAS)if(meadow||id!=='meadow')A.run(F,s,'area',id,true);
 if(meadow)F.placeStreamCrossing(s,{x:1.58,y:2.44});
 at(s,season,into);
 return s;
}
function at(s,season,into){s.environment.calendar.start=s.worldTick-(season*E.SEASON_LEN+into);}
function run(s,n){for(let i=0;i<n;i++){Object.assign(s.weather,{kind:'cloud',wind:12,remaining:240,transition:0});F.step(s,{visible:false});}}

test('SG-01 바람들판은 제 구역을 갖고, 기존 구역 번호는 그대로다',()=>{
 // 예전에는 들판의 모든 좌표가 남쪽 숲 마지막 행(같은 구역)으로 몰렸다.
 const left=L.sectorOf({x:.5,y:3.3}),right=L.sectorOf({x:2.8,y:4.2}),mid=L.sectorOf({x:1.5,y:3.6});
 a.equal(new Set([left,right,mid]).size,3);
 for(const i of [left,right,mid])a.ok(L.meadowSector(i));
 // 숲·시냇가 쪽 번호는 바뀌지 않는다(저장된 낙엽·더미의 구역).
 a.equal(L.sectorOf({x:1.5,y:2.5}),215);
 a.equal(L.sectorOf({x:1.5,y:W.MEADOW_BAND.y0-.001}),215);
 a.equal(L.sectorOf({x:.5,y:.5}),L.sectorOf({x:.5,y:.5},null));
 a.ok(!L.meadowSector(215));
 // 숲 구역과 들판 구역은 이웃하지 않는다: 강풍과 개미가 낙엽을 넘기지 않는다.
 for(const i of [left,right,mid])for(const j of L.adjacent(i))a.ok(L.meadowSector(j));
 for(const j of L.adjacent(215))a.ok(!L.meadowSector(j));
 // 들판이 닫혀 있으면 그 구역도 닫혀 있다.
 const closed=world({meadow:false});
 a.equal(L.open(closed,mid),false);
 a.equal(L.open(world(),mid),true);
});

test('SG-02 늦가을에 한 묶음(다섯 장)이 한 자리에 내려앉아 억새 잎더미가 된다. 가을 앞 ⅔에는 떨어지지 않는다',()=>{
 const early=world({season:2,into:600});
 run(early,400);
 a.equal(silver(early),undefined);
 a.equal(blades(early).length+heaps(early).length,0);

 const s=world({season:2,into:2400});
 const input=s.objects.ledger.leafInput,quota=s.objects.arrivedToday;
 const twin=F.clone(s);
 let most=0;
 for(let i=0;i<420;i++){run(s,1);most=Math.max(most,blades(s).length);if(i%60===0)F.valid(s);}
 a.equal(most,4,'다섯 번째 잎이 닿기 전까지 낱잎으로 놓인다');
 a.equal(heaps(s).length,1);
 const p=heaps(s)[0];
 a.ok(O.lifeArea(s,p)==='meadow'&&L.meadowSector(p.sector));
 a.equal(p.put,5);
 a.ok(Math.abs(p.O+p.U+(s.objects.ledger.soil||0)-(twin.objects.ledger.soil||0)-5)<.6,'잎 다섯 장이 원료와 거름으로 남는다');
 a.equal(blades(s).length,0);
 // 잎은 내려앉을 때 한 번만 유입으로 적히고, 숲의 하루 낙엽 몫을 쓰지 않는다.
 const off=F.clone(twin);
 for(let i=0;i<420;i++){run(off,1);delete off.objects.litter.silver;}
 a.equal(s.objects.ledger.leafInput-input,off.objects.ledger.leafInput-input+5);
 a.equal(s.objects.arrivedToday,off.objects.arrivedToday);
 a.equal(s.rng.litter,off.rng.litter,'숲 낙엽의 난수 순서는 그대로다');
 a.equal(s.rng.behavior,off.rng.behavior);
 // 숲 바닥이 가득 차 있어도 들판의 억새는 떨어진다(억새는 숲 바닥 한도에 들지 않는다).
 a.equal(L.floor(s),L.floor(off));
 // 그해 가을에는 더 만들지 않는다.
 run(s,600);
 a.equal(heaps(s).reduce((v,z)=>v+z.put,0),5);
 a.equal(quota<=s.objects.dayQuota,true);
});

test('SG-03 겨울에는 들판의 거름과 삭고 있는 원료가 모자랄 때만, 하루 다섯 장까지 보탠다',()=>{
 const s=world({season:3,into:10});
 run(s,400);
 a.equal(heaps(s).length,1,'겨울에 처음 열려 있어도 시작한다');
 a.equal(silver(s).landed,5);
 // 원료가 남아 있는 동안에는 새 묶음을 시작하지 않는다.
 const p=heaps(s)[0];
 a.ok(p.O+p.U>=L.SILVER.need);
 run(s,200);
 a.equal(silver(s).batch,undefined);
 a.equal(heaps(s).reduce((v,z)=>v+z.put,0),5);
 // 같은 날 다 비워도 오늘 몫은 끝났다.
 p.O=0;p.U=0;p.put=5;
 run(s,300);
 a.equal(silver(s).landed,5);
 a.equal(blades(s).length,0);
 // 날이 바뀌고 모자라면 다시 떨어진다. 밀린 양을 몰아 주지 않는다.
 const day=Math.floor(s.worldTick/1200);
 while(Math.floor(s.worldTick/1200)===day)run(s,1);
 for(const z of heaps(s)){z.O=0;z.U=0;}
 run(s,420);
 a.equal(silver(s).landed,5);
 F.valid(s);
 // 더피 더미에 거름이 넉넉하면 억새는 색만 바뀌고 잎은 떨어지지 않는다.
 const fed=world({season:3,into:10});
 const stock=L.meadowStock;
 const full=F.clone(fed);
 full.objects.litter.piles.push({id:'pile:900',sector:L.sectorOf({x:1.6,y:3.6}),x:1.6,y:3.6,O:0,U:3,S:50,cap:100,W:0,playBoostUntil:0,born:0});
 a.ok(stock(full).U>=L.SILVER.need);
 run(full,300);
 a.equal(blades(full).length+heaps(full).length,0);
});

test('SG-04 배고픈 친구가 들판의 억새 거름을 스스로 찾아가 먹는다 — 더피도 코로나도 윌링키도 없이',()=>{
 const s=world({season:3,into:10});
 run(s,400);
 const p=heaps(s)[0];
 p.O=1;p.U=4;                     // 다 삭기 전이라도 삭은 만큼은 먹을 수 있다.
 const q=first(s);
 Object.assign(q,{x:p.x+.35,y:p.y+.08,nutrition:12,B:60,energy:80,homeArea:'meadow'});
 a.ok(O.areaConditions(s,q).meadow.food>0,'들판의 먹이로 센다');
 const before=p.U;
 let ate=false;
 for(let i=0;i<200;i++){run(s,1);if(first(s).objectTask?.object===p.id&&first(s).objectTask.arrived)ate=true;if(i%50===0)F.valid(s);}
 a.ok(ate,'억새 더미에 가서 먹었다');
 a.ok(first(s).nutrition>13);
 a.ok(heaps(s)[0].U<before+1,'먹은 만큼 같은 재고에서 줄었다');
 Object.assign(heaps(s)[0],{O:5,put:5});
 a.equal(O.nameOf(p.id,s),'억새 잎더미');
 heaps(s)[0].O=0;
 a.equal(O.nameOf(p.id,s),'억새 거름');
 a.equal(O.nameOf(p.id),'낙엽더미');
});

test('SG-09 숲의 거름과 바닥 낙엽이 한도까지 차 있어도 억새 더미는 삭아서 먹을 거름이 된다',()=>{
 const s=world({season:3,into:10});
 // 숲의 낙엽 자리에 거름을 한도까지 채운다.
 const bed=s.patches.find(z=>z.id==='litter');
 bed.U=O.litterCap(s);
 a.ok(L.compost(s)>=O.litterCap(s)-1e-6);
 run(s,700);
 const p=heaps(s)[0];
 a.ok(p,'바닥·거름 한도와 무관하게 더미가 생긴다');
 a.ok(p.U>.2,'삭은 만큼 거름이 남는다 '+p.U);
 a.ok(Math.abs(p.O+p.U-5)<1e-6,'억새 잎은 흙으로 새지 않고 거름이 된다');
 a.ok(O.areaConditions(s,first(s)).meadow.food>0);
 F.valid(s);
 // 다 삭고 하루가 지나 흘러나가는 거름은 숲의 낙엽 자리가 아니라 그 자리 흙으로 간다(숲의 한도를 넘기지 않는다).
 run(s,600);
 p.O=0;p.dry=0;
 a.ok(s.worldTick>1200);
 const before=bed.U,soil=s.objects.ledger.soil||0,left=p.U;
 run(s,120);
 a.ok(bed.U<=before+1e-9);
 a.ok(heaps(s)[0].U<left);
 a.ok((s.objects.ledger.soil||0)>soil);
 F.valid(s);
});

test('SG-05 날고 있는 잎이 있는 채로 저장했다 불러와도 같은 잎이 두 번 내려앉지 않는다',()=>{
 const s=world({season:3,into:10});
 let guard=0;
 while(!(silver(s)?.flights.length)&&guard++<200)run(s,1);
 a.ok(silver(s).flights.length>0);
 F.valid(s);
 const saved=F.migrate(JSON.parse(JSON.stringify(s)),0);
 F.valid(saved);
 run(s,400);run(saved,400);
 a.equal(heaps(saved).reduce((v,z)=>v+z.put,0)+blades(saved).length,5);
 a.deepEqual(heaps(saved).map(z=>[z.sector,z.put]),heaps(s).map(z=>[z.sector,z.put]));
 // 잎더미가 없는 예전 저장도 그대로 열린다.
 const old=world({season:1});
 a.equal(silver(old),undefined);
 F.valid(F.migrate(JSON.parse(JSON.stringify(old)),0));
 // 잘못된 기록은 받지 않는다.
 const bad=F.clone(saved);bad.objects.litter.silver.flights.push({from:{x:1,y:3.5},to:{x:1,y:3.6},sector:215,at:1,span:2});
 a.throws(()=>F.valid(bad));
 const bad2=F.clone(saved);bad2.objects.litter.piles.find(z=>z.kind==='silvergrass').look=7;
 a.throws(()=>F.valid(bad2));
});

test('SG-06 들판이 닫히면 아직 내려앉지 않은 잎만 풀리고, 쌓인 것은 남는다',()=>{
 const s=world({season:3,into:10});
 let guard=0;
 while(blades(s).length<2&&guard++<300)run(s,1);
 a.ok(blades(s).length>=2);
 const lying=blades(s).length;
 A.run(F,s,'area','meadow',false);
 run(s,200);
 a.equal(silver(s).flights.length,0);
 a.equal(silver(s).batch,undefined);
 a.equal(s.objects.litter.leaves.filter(l=>l.kind==='silvergrass').length,lying);
 F.valid(s);
 // 다시 열면 흩어진 자리부터 채워 더미가 된다.
 A.run(F,s,'area','meadow',true);
 run(s,500);
 a.equal(heaps(s).length,1);
 a.equal(heaps(s)[0].put,5);
});

test('SG-07 봄에는 새 잎이 없고, 흩어진 낱잎은 그 자리에서 작은 더미로 모인다',()=>{
 const s=world({season:3,into:10});
 let guard=0;
 while(blades(s).length<3&&guard++<400)run(s,1);
 const n=blades(s).length;
 a.ok(n>=3&&n<5);
 at(s,0,10);
 run(s,10);
 a.equal(blades(s).length,0);
 a.equal(heaps(s).length,1);
 a.equal(heaps(s)[0].put,n,'있던 잎만 모인다. 다섯 장으로 채워 주지 않는다');
 a.equal(silver(s),undefined);
 run(s,600);
 a.equal(heaps(s).reduce((v,z)=>v+z.put,0),n);
 F.valid(s);
});

test('SG-08 그림 단계는 들어온 잎 가운데 삭은 몫으로 정한다 — 먹어서 준 거름으로는 되돌아가지 않는다',()=>{
 const stage=(O_,put,U=0)=>L.silverStage({O:O_,U,put}).stage;
 a.equal(stage(5,5),0);
 a.equal(stage(3.8,5),0);
 a.equal(stage(3.7,5),1);
 a.equal(stage(1.1,5),1);
 a.equal(stage(1,5),2);
 a.equal(stage(0,5),2);
 a.equal(stage(0,5,0),2,'다 먹어도 거름 그림이다');
 // 새 잎이 실제로 들어오면 put 과 O 가 함께 늘어 표면이 다시 밝아진다.
 a.equal(stage(1+5,5+5),1);
});
