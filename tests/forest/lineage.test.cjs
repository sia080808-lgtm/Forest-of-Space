'use strict';
const test=require('node:test'),assert=require('node:assert');
const fs=require('node:fs'),path=require('node:path');
const F=require('../../app/src/main/assets/web/engine.js');
const T=require('../../app/src/main/assets/web/traits.js');
const O=require('../../app/src/main/assets/web/objects.js');
const V=require('../../app/src/main/assets/web/vitals.js');
const R=F.Recruitment;
const web=path.join(__dirname,'../../app/src/main/assets/web');

const AXES=['a','c','e'];
const start=(seed=7)=>{const s=F.create(0,seed);s.started=true;s.environment.tutorialDone=true;
 s.recruitment.nextAttempt=1e9;return s;};
// 한 부모가 포자를 거듭 맺어 자식을 여럿 본다. 저장이 세는 포자 번호가 올라가 자식 id가 달라진다.
const sprout=(s,parent,times)=>{const kids=[];
 for(let i=0;i<times;i++){parent.visualStage=3;parent.sporeStored=true;
  kids.push(R.germinate(s,parent.id,F.personality,F.event));}
 return kids;};
const moved=(parent,child)=>AXES.filter(k=>parent[k]!==child[k]);

test('LN-01 2세는 부모의 세 축을 받고 한 축만 한 칸 달라진다',()=>{
 const s=start(),parent=s.individuals[0];
 const kids=sprout(s,parent,12);
 assert.equal(kids.length,12);
 const seen=new Set();
 for(const child of kids){
  const keys=moved(parent.personality,child.personality);
  assert.equal(keys.length,1,child.id+' 는 '+keys.length+'개 축이 달라졌다');
  const k=keys[0];
  assert.equal(Math.abs(child.personality[k]-parent.personality[k]),1);
  for(const axis of AXES)assert.ok(child.personality[axis]>=-1&&child.personality[axis]<=1);
  assert.equal(child.personality.version,1);
  seen.add(k);
 }
 // 열두 자식이 한 축만 쓰지는 않는다. 어느 축이 움직일지는 자식 id가 정한다.
 assert.ok(seen.size>=2,'움직인 축이 '+[...seen].join(',')+' 뿐이다');
});

test('LN-02 끝에 닿은 축은 반대쪽으로 움직여 범위를 벗어나지 않는다',()=>{
 for(const edge of [1,-1]){
  const s=start(3),parent=s.individuals[0];
  parent.personality={version:1,a:edge,c:edge,e:edge};
  for(const child of sprout(s,parent,8)){
   const keys=moved(parent.personality,child.personality);
   assert.equal(keys.length,1);
   assert.equal(child.personality[keys[0]],0,'끝에서는 0으로만 움직인다');
   for(const axis of AXES)assert.ok(Math.abs(child.personality[axis])<=1);
  }
 }
});

test('LN-03 같은 정원은 같은 자식을 기른다',()=>{
 const run=()=>{const s=start(21),parent=s.individuals[0];
  return sprout(s,parent,4).map(c=>c.id+':'+AXES.map(k=>c.personality[k]).join(','));};
 assert.deepEqual(run(),run());
});

test('LN-04 부모가 없으면 예전처럼 id 해시로 정한다',()=>{
 for(const id of ['spore-1','spore-2','ridley-7']){
  const alone=F.personality(id),same=F.personality(id,undefined);
  assert.deepEqual(alone,same);
  for(const axis of AXES)assert.ok(alone[axis]>=-1&&alone[axis]<=1);
 }
 // 1세 친구의 성격은 이번 변경 전과 같다.
 assert.deepEqual(F.personality('spore-1'),{version:1,a:0,c:-1,e:-1});
});

test('LN-05 3세는 2세에게서 물려받고, 저장을 다시 열어도 그대로다',()=>{
 const s=start(5),parent=s.individuals[0];
 s.settings.adoptByHand=true;   // v2.40: 직접 맞이하기를 켜면 예전처럼 대기 목록에서 들인다
 const [child]=sprout(s,parent,1);
 assert.equal(moved(parent.personality,child.personality).length,1);
 F.roster(s,child.id,true);
 Object.assign(child,{xp:150,visualStage:3});
 const [grand]=sprout(s,child,1);
 assert.equal(grand.parentId,child.id);
 assert.equal(grand.generation,3);
 assert.equal(moved(child.personality,grand.personality).length,1,'3세는 2세를 따른다');
 const back=F.migrate(F.clone(s));
 F.valid(back);
 for(const p of s.individuals)
  assert.deepEqual(back.individuals.find(q=>q.id===p.id).personality,p.personality);
});

test('LN-06 핏줄 화면이 성격 세 축을 읽을 수 있다',()=>{
 const rows=T.personaAxes({personality:{version:1,a:1,c:0,e:-1}});
 assert.deepEqual(rows.map(r=>r.key),AXES);
 assert.deepEqual(rows.map(r=>r.level),['높음','보통','낮음']);
 for(const row of rows)assert.ok(row.name&&row.name.length);
 // 성격 기록이 없는 예전 저장도 보통으로 읽힌다.
 assert.deepEqual(T.personaAxes({}).map(r=>r.level),['보통','보통','보통']);
});

test('LN-07 친구 탭에서 가계도와 세대별 기록을 함께 연다',()=>{
 const src=fs.readFileSync(path.join(web,'forest-app.js'),'utf8');
 assert.match(src,/data-kin="/);
 assert.match(src,/if\(b\.dataset\.kin\)\{kin=b\.dataset\.kin;renderPage\(\);return;\}/);
 assert.match(src,/\['kin','가계도'\]/);
 assert.match(src,/if\(kin==='kin'\)\{[^\n]*journal\.family\(kinHtml\(\)\)/);
 const journal=fs.readFileSync(path.join(web,'forest-journal.js'),'utf8');
 assert.match(journal,/lineage\(all,p\)/);
 assert.match(journal,/<summary>세대별 모색과 성격 기록<\/summary>'\+legacy/);
 assert.match(src,/function kinBranch\(p,byParent,depth,seen\)/);
 // 세대가 깊어지면 들여쓴다.
 assert.match(src,/padding-left:'\+Math\.min\(depth,6\)\*16\+'px/);
 // 자세히 보기의 '착생과 세대' 칸이 부모와 나란히 보여 준다.
 assert.match(src,/부모 · '\+escape\(parent\.name\)\+'<\/p><p class="sub">'\+personaLine\(p,parent\)/);
 assert.match(fs.readFileSync(path.join(web,'forest.css'),'utf8'),/\.kin-row\{/);
});

/* 4단계 · 적응과 자리 잡기 (SRS v2.39 LC-07·08·09) */

test('LN-08 하루에 가장 오래 머문 땅이 집이 된다',()=>{
 const s=start(),p=s.individuals[0];
 p.areaDay={day:0,at:{forest:700,lakeshore:200}};
 s.worldTick=1200;
 O.homeStep(s,p);
 assert.equal(p.homeArea,'forest');
 // 어느 땅에도 하루의 네 몫 가운데 하나를 채우지 못한 날은 집을 바꾸지 않는다
 p.areaDay={day:1,at:{lakeshore:120,south:90}};
 s.worldTick=2400;
 O.homeStep(s,p);
 assert.equal(p.homeArea,'forest');
 // 그날의 집계는 지금 있는 땅부터 다시 센다
 assert.equal(p.areaDay.day,2);
 // 시계를 되돌려도(관리자 시간 이동) 저장은 열리고, 다음 틱에 집계를 다시 센다
 p.areaDay={day:9,at:{forest:1800}};
 s.worldTick=1200;
 assert.doesNotThrow(()=>F.valid(s));
 O.homeStep(s,p);
 assert.equal(p.areaDay.day,1);
});

test('LN-09 연속한 세대가 같은 땅에 살면 적응이 한 단계씩 오른다',()=>{
 const s=start(),first=s.individuals[0];
 O.settleHome(s,first,'forest');
 assert.equal(first.lineageAdapt,0,'창시자는 물려받을 데가 없어 쌓지 않는다');
 const [second]=sprout(s,first,1);
 O.settleHome(s,second,'forest');
 assert.equal(second.lineageAdapt,1);
 const [third]=sprout(s,second,1);
 O.settleHome(s,third,'forest');
 assert.equal(third.lineageAdapt,2);
 // 상한은 두 단계다
 const [fourth]=sprout(s,third,1);
 O.settleHome(s,fourth,'forest');
 assert.equal(fourth.lineageAdapt,2);
 assert.equal(O.ADAPT_MAX,2);
});

test('LN-10 땅을 옮기면 한 단계 내려가고, 같은 땅을 다시 적어도 오르지 않는다',()=>{
 const s=start(),first=s.individuals[0];
 O.settleHome(s,first,'forest');
 const [child]=sprout(s,first,1);
 O.settleHome(s,child,'forest');
 assert.equal(child.lineageAdapt,1);
 O.settleHome(s,child,'lakeshore');
 assert.equal(child.lineageAdapt,0);
 O.settleHome(s,child,'forest');
 assert.equal(child.lineageAdapt,1);
 O.settleHome(s,child,'forest');
 assert.equal(child.lineageAdapt,1,'집이 그대로인 날에는 움직이지 않는다');
 // 집이 없으면 적응도 세지 않는다
 const [other]=sprout(s,first,1);
 assert.equal(O.adaptLevel(other),0);
});

test('LN-11 적응은 지역 점수에만 더하고 수분·영양·기운은 건드리지 않는다',()=>{
 const s=start(),p=s.individuals[0];
 const before={B:p.B,Q:p.Q,nutrition:p.nutrition,energy:p.energy,mood:p.mood,xp:p.xp};
 p.homeArea='forest';p.lineageAdapt=2;
 O.homeStep(s,p);
 O.settleHome(s,p,'lakeshore');
 assert.deepEqual({B:p.B,Q:p.Q,nutrition:p.nutrition,energy:p.energy,mood:p.mood,xp:p.xp},before);
 const src=fs.readFileSync(path.join(web,'objects.js'),'utf8');
 // 둘째는 철 나기 1단계(SRS v2.41)의 문턱이다. 적기만 하고 점수·수분·영양·기운은 건드리지 않는다.
 assert.equal((src.match(/adaptLevel\(p\)/g)||[]).length,2,'적응을 읽는 곳은 지역 점수와 철 나기 문턱뿐이다');
// 철 나기 2단계(SRS v2.41 SR-09)에서 집 끌림이 철 거처에도 닿게 식을 둘로 나눴다. 분가한 집은 homeArea와 같아 값이 같다.
 assert.match(src,/\(id===p\.homeArea\?\.30\*adapt:0\)\+\(homeLandOf\(p\)===id\?INDEPENDENT_PULL:0\)/);
});

test('LN-12 레벨 10 위 광합성이 쌓이고, 착생한 나무가 있어야 자리 잡는다',()=>{
 const s=start(),p=s.individuals[0];
 p.xp=150;p.growthSeconds=0;delete p.rootedXp;
 V.awardPhotoGrowth(p,10);
 assert.equal(p.xp,150,'레벨 표시는 10 그대로다');
 assert.equal(F.level(p),10);
 assert.equal(p.rootedXp,10);
 assert.equal(V.rooted(p),false,'나무가 없으면 아직 자리 잡지 않았다');
 p.rootedXp=V.ROOT_XP-1;p.perchTree='willow-1';
 assert.equal(V.rooted(p),false);
 p.rootedXp=V.ROOT_XP;
 assert.equal(V.rooted(p),true);
 V.awardPhotoGrowth(p,50);
 assert.equal(p.rootedXp,V.ROOT_XP,'상한을 넘지 않는다');
 // 레벨 10 아래에서는 예전처럼 XP로 간다
 const young={xp:100,growthSeconds:0};
 V.awardPhotoGrowth(young,1);
 assert.equal(young.xp,101);
 assert.equal(young.rootedXp,undefined);
 // 저장 검사를 지난다 (실제로 심은 나무가 없으니 착생 기록은 지우고 본다)
 delete p.perchTree;
 assert.doesNotThrow(()=>F.valid(s));
 p.rootedXp=V.ROOT_XP+1;
 assert.throws(()=>F.valid(s),/성장 또는 성격/);
});

test('LN-13 화면이 집·적응과 자리 잡기를 보여 준다',()=>{
 const src=fs.readFileSync(path.join(web,'forest-app.js'),'utf8');
 assert.match(src,/function homeLine\(p\)/);
 assert.match(src,/O\.adaptLevel\(p\)/);
 assert.match(src,/window\.ForestVitals\.rooted\(p\)/);
 assert.match(src,/숲에 자리 잡음/);
 assert.match(src,/const home=homeLine\(p\);/);
 assert.match(src,/function adaptedKin\(area\)/);
 assert.match(src,/이 땅에 적응한 핏줄/);
 assert.match(src,/숲에 자리 잡았어요/);
});

test('LN-14 1.3.155 포자낭은 2단계부터 맺히고 어린 친구는 그대로 제외된다',()=>{
 assert.equal(R.SPORE_STAGE,2);
 // 단계만 바꿔 같은 쌍을 8점까지 올린다. 1단계는 맺히지 않고 2·3단계는 맺힌다.
 for(const [stage,xp,sacs] of [[1,10,0],[2,45,1],[3,120,1]]){
  const s=start(18),a=s.individuals[0],b={...F.clone(a),id:'other',name:'엘리시'};
  s.individuals.push(b);
  for(const p of s.individuals){p.visualStage=stage;p.xp=xp;delete p.sporeSac;delete p.sporeStored;}
  s.worldTick=100;
  // 포자가 한 번 나가면 points가 0으로 돌아가 다시 쌓이므로, 처음 맺히는 순간에 멈춘다.
  for(let i=0;i<40&&!s.individuals.some(p=>p.sporeSac);i++){s.worldTick+=1300;O.awardAffinity(s,a,b);}
  assert.equal(s.individuals.filter(p=>p.sporeSac).length,sacs,stage+'단계');
  F.valid(s);
 }
});

test('LN-15 1.3.155 2단계 친구가 나무에 착생해 포자를 여물리고 2세를 본다',()=>{
 const Trees=F.Trees,id='cherry-1';
 const s=start(18);
 F.World.openLake(s);s.worldTick=7199;F.step(s);F.Shelter.discoverSouth(s);s.worldTick=7400;
 Object.assign(s.weather,{kind:'sun',wind:8,intensity:0,remaining:240,transition:0});
 F.layout(s,{[id]:{x:1.65,y:1.58}});
 const p=s.individuals[0];
 Object.assign(p,{x:1.51,y:1.67,visualStage:2,xp:45,B:50,nutrition:50,energy:70,action:'wander',nextObjectChoice:0});
 s.environment.windTarget=8;
 Trees.assignPerch(s,id,p.id);            // 2단계도 착생 자리를 받는다
 assert.equal(p.perchTree,id);
 const partner={...F.clone(p),id:'pouch-partner',active:false,perchTree:undefined,stroll:undefined};
 s.individuals.push(partner);p.sporeSac=partner.id;
 F.step(s);
 assert.equal(p.stroll?.perch,id);        // 포자를 든 2단계 친구가 나무로 간다
 for(let i=0;i<14&&p.stroll?.arrivedAt==null;i++)F.step(s);
 assert.ok(p.stroll?.arrivedAt!=null);
 for(let i=0;i<300&&!p.sporeSeconds;i++)F.step(s);
 assert.ok(p.sporeSeconds>0);             // 나무 위에서 포자가 여물기 시작한다
 F.valid(s);
 p.sporeSeconds=R.SPORE_SECONDS;
 const before=s.individuals.length;
 R.collectSpore(s,p.id);
 const kid=R.germinate(s,p.id,F.personality,F.event);
 assert.equal(s.individuals.length,before+1);
 assert.equal(kid.parentId,p.id);
 assert.equal(kid.generation,2);
 F.valid(s);
});

test('LN-16 1.3.155 포자가 없는 2단계 친구는 착생 자리를 받아도 나무에 오르지 않는다',()=>{
 const Trees=F.Trees,id='cherry-1';
 const s=start(18);
 F.World.openLake(s);s.worldTick=7199;F.step(s);F.Shelter.discoverSouth(s);s.worldTick=7400;
 Object.assign(s.weather,{kind:'sun',wind:8,intensity:0,remaining:240,transition:0});
 F.layout(s,{[id]:{x:1.65,y:1.58}});
 const p=s.individuals[0];
 Object.assign(p,{x:1.51,y:1.67,visualStage:2,xp:45,B:50,nutrition:50,energy:70,action:'wander',nextObjectChoice:0});
 s.environment.windTarget=8;
 Trees.assignPerch(s,id,p.id);
 for(let i=0;i<20;i++)F.step(s);
 assert.equal(p.stroll?.perch,undefined);
 F.valid(s);
});

test('LN-17 1.3.158 포자낭이 맺히면 스스로 나무에 올라 포자를 여물리고 2세가 생긴다(v2.40부터 밑동의 새싹으로)',()=>{
 const Trees=F.Trees,id='cherry-1';
 const s=start(18);
 F.World.openLake(s);s.worldTick=7199;F.step(s);F.Shelter.discoverSouth(s);s.worldTick=7400;
 Object.assign(s.weather,{kind:'sun',wind:8,intensity:0,remaining:240,transition:0});
 F.layout(s,{[id]:{x:1.65,y:1.58}});            // 사람이 하는 일은 나무를 심는 것뿐
 const p=s.individuals[0];
 Object.assign(p,{x:1.51,y:1.67,visualStage:2,xp:45,B:50,nutrition:50,energy:70,action:'wander',nextObjectChoice:0});
 s.environment.windTarget=8;
 const partner={...F.clone(p),id:'pouch-partner',active:false,perchTree:undefined,stroll:undefined};
 s.individuals.push(partner);p.sporeSac=partner.id;
 assert.equal(p.perchTree,undefined);
 F.step(s);
 assert.equal(p.perchTree,id);                   // 착생을 스스로 잡는다
 F.valid(s);
 p.sporeSeconds=R.SPORE_SECONDS;                 // 다 여문 순간
 const before=s.individuals.length;
 F.step(s);
 assert.equal(s.individuals.length,before+1);    // 채집·발아도 사람 손 없이
 const kid=s.individuals[s.individuals.length-1];
 assert.equal(kid.parentId,p.id);
 assert.equal(kid.generation,2);
 assert.equal(kid.active,false);                 // 새싹으로 자라는 동안은 아직 식구가 아니다
 assert.equal(kid.sprout.tree,id);
 assert.equal(R.hasSporeSac(p),false);
 assert.equal(p.sporeStored,undefined);
 F.valid(s);
});

test('LN-18 1.3.158 맞는 나무가 없으면 포자낭을 그대로 들고 기다린다',()=>{
 const s=start(18);
 F.World.openLake(s);s.worldTick=7199;F.step(s);F.Shelter.discoverSouth(s);s.worldTick=7400;
 const p=s.individuals[0];
 Object.assign(p,{visualStage:2,xp:45,B:50,nutrition:50,energy:70});
 const partner={...F.clone(p),id:'pouch-partner',active:false,perchTree:undefined,stroll:undefined};
 s.individuals.push(partner);p.sporeSac=partner.id;
 for(let i=0;i<40;i++)F.step(s);
 assert.equal(p.perchTree,undefined);
 assert.equal(R.hasSporeSac(p),true);            // 잃어버리지 않는다
 assert.equal(s.individuals.filter(q=>q.generation>1).length,0);
 F.valid(s);
});

test('LN-19 1.3.158 친구 기록이 가득하면 포자를 보관한 채 기다린다',()=>{
 const s=start(18);
 const p=s.individuals[0];
 Object.assign(p,{visualStage:2,xp:45});
 while(s.individuals.length<50)
  s.individuals.push({...F.clone(p),id:'pad-'+s.individuals.length,active:false,
   sporeSac:undefined,sporeSeconds:undefined,perchTree:undefined,stroll:undefined});
 p.sporeStored=true;
 F.step(s);
 assert.equal(p.sporeStored,true);               // 사라지지 않는다
 assert.equal(s.individuals.length,50);
 assert.equal(F.migrate(F.clone(s)).individuals[0].sporeStored,true);  // 저장을 다시 열어도 보관한 포자가 남는다
 F.valid(s);
});

test('LN-20 1.3.162 포자를 다 쓴 친구는 기다리는 친구에게 나무 자리를 내준다',()=>{
 const Trees=F.Trees,id='cherry-1';
 const s=start(18);
 F.World.openLake(s);s.worldTick=7199;F.step(s);F.Shelter.discoverSouth(s);s.worldTick=7400;
 Object.assign(s.weather,{kind:'sun',wind:8,intensity:0,remaining:240,transition:0});
 F.layout(s,{[id]:{x:1.65,y:1.58}});
 const p=s.individuals[0];
 Object.assign(p,{x:1.51,y:1.67,visualStage:2,xp:45,B:50,nutrition:50,energy:70,action:'wander',nextObjectChoice:0});
 s.environment.windTarget=8;
 // 두 번째 친구도 다 자랐고 포자낭을 들고 있다 — 나무는 하나뿐이다.
 const mate={...F.clone(p),id:'mate',x:1.48,y:1.70,perchTree:undefined,stroll:undefined,sporeSac:undefined};
 const partnerA={...F.clone(p),id:'pouch-a',active:false,perchTree:undefined,stroll:undefined};
 const partnerB={...F.clone(p),id:'pouch-b',active:false,perchTree:undefined,stroll:undefined};
 s.individuals.push(mate,partnerA,partnerB);
 p.sporeSac=partnerA.id;mate.sporeSac=partnerB.id;
 F.step(s);
 assert.equal(p.perchTree,id);                   // 먼저 온 친구가 자리를 잡는다
 assert.equal(mate.perchTree,undefined);         // 나무가 하나라 둘째는 기다린다
 p.sporeSeconds=R.SPORE_SECONDS;                 // 첫 친구의 포자가 다 여문다
 F.step(s);
 assert.equal(R.hasSporeSac(p),false);
 assert.equal(p.perchTree,undefined);            // 자리를 내준다
 assert.equal(mate.perchTree,id);                // 기다리던 친구가 같은 틱에 올라간다
 F.valid(s);
 // 아무도 기다리지 않으면 자리를 그대로 쥔다 — 다음 포자를 자기가 쓴다.
 mate.sporeSeconds=R.SPORE_SECONDS;
 F.step(s);
 assert.equal(R.hasSporeSac(mate),false);
 assert.equal(mate.perchTree,id);
 F.valid(s);
});
