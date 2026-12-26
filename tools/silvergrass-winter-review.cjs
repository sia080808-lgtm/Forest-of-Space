#!/usr/bin/env node
'use strict';
/* 겨울 억새(docs/silvergrass-winter) 측정. 같은 시드·기후·친구 구성으로 가을 첫날부터 봄 첫날까지 돌리고
   겨울 동안의 끼니를 센다. 화면을 그리지 않는 계산이라 실제 기기·브라우저 확인을 대신하지 않는다.

   node tools/silvergrass-winter-review.cjs [climate=C02] [seed=7] [friends=8] [residents=3]
   HUNGRY=on  겨울 첫 틱에 모든 친구의 영양을 경고선 바로 위로 두고 들판 집 친구를 들판에 둔다(한 철은 사흘이라, 50에서 시작하면 겨울 내내 아무도 먹지 않는다)
   SILVER=off  억새 낙하만 끈다(그 밖의 난수·규칙은 같다)   LATE=on  겨울 첫날에야 바람들판을 연다
   residents: 집을 바람들판으로 두고 거기서 시작하는 친구 수 */
const path=require('node:path'),web=path.join(__dirname,'../app/src/main/assets/web');
const F=require(path.join(web,'engine.js')),A=require(path.join(web,'admin.js'));
const E=F.Environment,O=F.Objects,L=F.Litter,V=require(path.join(web,'vitals.js')),G=require(path.join(web,'meadow-gobi.js')),W=F.World;
const [climate='C02',seed='7',friends='8',residents='3']=process.argv.slice(2);
const off=process.env.SILVER==='off',late=process.env.LATE==='on',hungry=process.env.HUNGRY==='on';
const s=F.create(0,+seed);
s.started=true;s.environment.tutorialDone=true;s.recruitment.nextAttempt=1e9;s.sunlight.balance=500;
for(const id of W.ADMIN_AREAS)if(!(late&&id==='meadow'))A.run(F,s,'area',id,true);
if(!late)F.placeStreamCrossing(s,{x:1.58,y:2.44});
A.run(F,s,'climate',climate);A.run(F,s,'season',2);
for(const sp of ['bonbon','neolbi','bosong','jureong','duri','superbum','dico'].slice(0,+friends-1))A.run(F,s,'welcome',sp);
A.run(F,s,'level','all',F.LEVELS.length);
const SPOTS=[[1.56,3.48],[1.63,4.49],[.95,3.68],[2.20,3.55]];
const settle=()=>s.individuals.slice(0,+residents).forEach((p,i)=>{p.homeArea='meadow';[p.x,p.y]=SPOTS[i%SPOTS.length];});
if(!late)settle();
const home=new Set(s.individuals.slice(0,+residents).map(p=>p.id));
const row=()=>({ticks:0,warn:0,low:0,inMeadow:0,ate:{silver:0,gobi:0,meadowOther:0,away:0},trips:0});
const stat=new Map(s.individuals.map(p=>[p.id,row()]));
const out={landed:0,piles:new Set(),gobi:new Map(),firstMeal:null,firstPile:null,firstU:null,soil:0,maxLoose:0,blockedNeed:0};
const prevN=new Map(),lastObj=new Map();
let winterStart=null,prevLanded=0,prevDay=-1,lastTask=new Map(),soil0=null;
const total=3600*2+1200;
for(let t=0;t<total;t++){
 if(late&&t===3600){A.run(F,s,'area','meadow',true);F.placeStreamCrossing(s,{x:1.58,y:2.44});settle();}
 F.step(s);
 if(off)delete s.objects.litter.silver;
 const v=s.objects.litter.silver;
 if(v){if(v.day!==prevDay){prevDay=v.day;prevLanded=0;}if(v.landed>prevLanded){out.landed+=v.landed-prevLanded;prevLanded=v.landed;}}
 for(const p of L.piles(s))if(p.kind==='silvergrass'){if(!out.piles.has(p.id)){out.piles.add(p.id);out.firstPile??=s.worldTick;}if(p.U>=1.5)out.firstU??=s.worldTick;}
 for(const m of G.piles(s))if(!out.gobi.has(m.id))out.gobi.set(m.id,m.U);
 out.maxLoose=Math.max(out.maxLoose,L.leaves(s).filter(l=>l.kind==='silvergrass').length);
 const cal=E.calendar(s);
 if(cal.id!=='winter')continue;
 if(winterStart===null&&hungry)for(const p of s.individuals){p.nutrition=V.band(p).warnLo+1;if(home.has(p.id)){const i=[...home].indexOf(p.id);[p.x,p.y]=SPOTS[i%SPOTS.length];}}
 winterStart??=s.worldTick;soil0??=s.objects.ledger.soil||0;
 out.soil=(s.objects.ledger.soil||0)-soil0;
 for(const p of s.individuals){
  if(!p.active)continue;
  const r=stat.get(p.id)??stat.set(p.id,row()).get(p.id),b=V.band(p),here=O.lifeArea(s,p)==='meadow';
  r.ticks++;if(p.nutrition<b.warnLo)r.warn++;if(p.nutrition<b.lo)r.low++;if(here)r.inMeadow++;
  // 그 틱에 오른 영양(기본 소모를 뺀 순증가)을 먹은 양으로 센다.
  const before=prevN.get(p.id)??p.nutrition,n=Math.max(0,p.nutrition-before),id=p.objectTask?.object??lastObj.get(p.id);prevN.set(p.id,p.nutrition);if(p.objectTask)lastObj.set(p.id,p.objectTask.object);
  if(n>0){
   const pile=id&&O.isPile(id)?L.pile(s,id):null;
   const key=!here?'away':pile?.kind==='silvergrass'?'silver':G.isPile(id)?'gobi':'meadowOther';
   r.ate[key]+=n;
   if(here&&home.has(p.id))out.firstMeal??=s.worldTick-winterStart;
  }
  // 먹으러 들판을 벗어난 횟수: 들판에서 시작한 끼니 걸음의 목적지가 들판 밖.
  const t2=p.objectTask,key=t2?.kind==='nutrition'?t2.object:null;
  if(key&&lastTask.get(p.id)!==key&&here){const z=O.patch(s,key);if(z&&O.lifeArea(s,z)!=='meadow')r.trips++;}
  lastTask.set(p.id,key);
 }
}
F.valid(s);
const pct=(a,b)=>b?(100*a/b).toFixed(1)+'%':'-',f=n=>n.toFixed(2);
const group=ids=>{const rows=[...stat].filter(([id])=>ids(id)).map(([,r])=>r);if(!rows.length)return '없음';
 const sum=k=>rows.reduce((v,r)=>v+k(r),0),worst=rows.reduce((a,r)=>r.warn/r.ticks>a.warn/a.ticks?r:a);
 return `경고 이하 ${pct(sum(r=>r.warn),sum(r=>r.ticks))} (가장 나쁜 친구 ${pct(worst.warn,worst.ticks)}) · 적정 밖 ${pct(sum(r=>r.low),sum(r=>r.ticks))} · 들판에 있음 ${pct(sum(r=>r.inMeadow),sum(r=>r.ticks))} · 먹은 양 억새 ${f(sum(r=>r.ate.silver))} 더피 ${f(sum(r=>r.ate.gobi))} 들판 그 밖 ${f(sum(r=>r.ate.meadowOther))} 들판 밖 ${f(sum(r=>r.ate.away))} · 먹으러 들판을 떠남 ${sum(r=>r.trips)}회`;};
const left=L.piles(s).filter(p=>p.kind==='silvergrass');
console.log(`${climate} seed ${seed} 친구 ${s.individuals.length} (들판 집 ${residents}) 억새 ${off?'끔':'켬'}${late?' · 겨울 첫날 개방':''}${hungry?' · 겨울 첫 틱에 배고픔':''}`);
console.log(' 들판 집 :',group(id=>home.has(id)));
console.log(' 그 밖   :',group(id=>!home.has(id)));
console.log(` 억새    : 내려앉은 잎 ${out.landed} · 더미 ${out.piles.size}개 · 첫 더미 ${out.firstPile??'-'} · 거름 1.5 U 처음 ${out.firstU??'-'} · 한때 흩어진 낱잎 최대 ${out.maxLoose} · 끝에 남은 원료 ${f(left.reduce((v,p)=>v+p.O,0))} 거름 ${f(left.reduce((v,p)=>v+p.U,0))}`);
console.log(` 더피    : 더미 ${out.gobi.size}개, 처음 담긴 거름 합 ${f([...out.gobi.values()].reduce((a,b)=>a+b,0))} · 겨울 시작 뒤 들판 집 친구의 첫 들판 식사 ${out.firstMeal??'-'}초 · 겨울에 흙으로 스민 양 ${f(out.soil)}`);
