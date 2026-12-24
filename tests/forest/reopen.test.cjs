const {test}=require('node:test'),a=require('node:assert/strict'),path=require('node:path');
const web=path.join(__dirname,'../../app/src/main/assets/web');
const F=require(web+'/engine'),O=F.Objects,Admin=require(web+'/admin'),Ruins=require(web+'/fortress-ruins'),Bamboo=require(web+'/bamboo-grove');

// 굴러가던 숲을 그 초에 적었다가 다시 연다(바탕화면에서 벌려 들어올 때, 앱이 자동 저장 직후 꺼졌을 때).
function forest(seed,areas){
 const s=F.create(0,seed);s.started=true;s.environment.tutorialDone=true;s.recruitment.nextAttempt=1e9;
 F.World.openLake(s);for(const id of areas)Admin.run(F,s,'area',id,true);
 s.worldTick=Math.floor(s.worldTick/1200)*1200+1500;Admin.run(F,s,'weather','sun');s.weather.remaining=200;
 return s;
}
const reopen=s=>{const copy=JSON.parse(JSON.stringify(s));copy.savedAt=Date.now();return F.migrate(copy,copy.savedAt);};
const friend=(s,first,id,name,species,at)=>{const p={...F.clone(first),id,name,species,...at};s.individuals.push(p);return p;};

test('1.3.198 고성 계단에 걸쳐 선 친구가 있어도 숲이 열리고, 친구는 스스로 걸어 나온다',()=>{
 // 고치기 전에는 "기존 위치를 안전하게 복구하지 못했어요"로 정원 전체를 열지 못했다(바람들판에서는 빈자리를 못 찾았다).
 const s=forest(197,['south','creek','meadow']),p=s.individuals[0],steps=O.patch(s,Ruins.STEPS);
 a.ok(steps,'바람들판에 고성 계단이 있다');
 let spot=null;
 for(let dy=-.12;dy<=.12&&!spot;dy+=.01)for(let dx=-.12;dx<=.12;dx+=.01){
  const q={x:steps.x+dx,y:steps.y+dy};
  if(!F.Space.walkable(s,q,p.id)&&!F.Space.onRock(s,q)&&!F.World.inWater(s,q)){spot=q;break;}
 }
 a.ok(spot,'계단 발자국 안에 걸을 수 없는 자리가 있다');
 Object.assign(p,{x:spot.x,y:spot.y,B:50,nutrition:50,energy:90,action:'wander',target:null});
 a.doesNotThrow(()=>F.valid(s),'그 초의 숲은 저장 검사를 통과한다');
 let m;a.doesNotThrow(()=>{m=reopen(s);});
 const q=m.individuals[0];
 for(let i=0;i<30&&!F.Space.walkable(m,q,q.id);i++)F.step(m);
 a.ok(F.Space.walkable(m,m.individuals[0],m.individuals[0].id),'걸을 수 있는 땅으로 나온다');
 a.doesNotThrow(()=>F.valid(m));
});

test('1.3.198 레벨이 오른 슈퍼범의 물 나눔 도중과 잎 우산 셋이 펴진 순간도 저장 검사를 통과한다',()=>{
 const s=forest(198,[]),first=s.individuals[0];
 Object.assign(first,{x:.4,y:.6,B:50,nutrition:50,energy:80});
 const giver=friend(s,first,'sb','슈퍼범','superbum',{x:.5,y:.6,xp:150}),taker=friend(s,first,'tk','친구','ridley',{x:.55,y:.6});
 const session=(type,ids,n,more)=>({id:'social-'+n,type,ids,key:type+':'+[...ids].sort().join(':'),phase:'rest',elapsed:1,started:s.worldTick-5,layout:s.layoutRevision,steps:0,total:0,rain:0,lastTick:s.worldTick,...more});
 // 물 나눔: 1.1.3부터 한 번에 16까지(2씩 여덟 걸음) 나눈다. 검사는 10·다섯 걸음에서 멈춰 있었다.
 s.social.serial=9;
 s.social.sessions=[session('A04',[giver.id,taker.id],1,{phase:'transfer',steps:7,total:14,rain:14})];
 a.doesNotThrow(()=>F.Social.validate(s));
 s.social.sessions[0].steps=8;s.social.sessions[0].total=16;s.social.sessions[0].rain=16;
 a.doesNotThrow(()=>F.Social.validate(s));
 s.social.sessions[0].total=18;
 a.throws(()=>F.Social.validate(s),/교감·물 출처/,'표의 가장 큰 값을 넘으면 여전히 막는다');
 s.social.sessions[0].total=16;s.social.sessions[0].steps=9;
 a.throws(()=>F.Social.validate(s),/교감·물 출처/);
 // 잎 우산: 친구 수 제한이 풀린 뒤로 엘레판 셋이 우산 셋을 동시에 펼 수 있다. 검사는 두 개까지만 받았다.
 const pairs=[1,2,3].map(i=>[friend(s,first,'el'+i,'엘레판'+i,'neolbi',{x:.2+i*.15,y:.3}).id,friend(s,first,'gu'+i,'손님'+i,'ridley',{x:.24+i*.15,y:.32}).id]);
 s.social.sessions=pairs.map((ids,i)=>session('CANOPY',ids,i+2,{steps:20}));
 a.doesNotThrow(()=>F.Social.validate(s));
 s.social.sessions.push(session('CANOPY',pairs[0],8,{}));
 a.throws(()=>F.Social.validate(s),/교감·물 출처/,'한 친구가 두 세션에 들 수는 없다');
});

test('1.3.198 펴진 잎 우산이 쉼터 입구를 가려도 배치 검사에 걸리지 않는다',()=>{
 // 우산은 접히면 사라지는 장애물이다. 배치(샘터와 쉼터를 잇는 길)는 우산 없이 본다.
 const s=forest(199,[]),first=s.individuals[0],door=F.Space.socket(s,'shelter');
 Object.assign(first,{x:.7,y:.8});
 const el=friend(s,first,'el','엘레판','neolbi',{x:door.x,y:door.y,visualStage:3,xp:150,canopy:true,canopyProgress:1});
 let covered=false;
 for(let dy=0;dy<=.2&&!covered;dy+=.01)for(let dx=-.1;dx<=.1&&!covered;dx+=.01){
  el.x=door.x+dx;el.y=door.y+dy;
  covered=F.Space.obstacles(s).some(o=>o.id==='canopy:el')&&!F.Space.route(s,door,door);
 }
 a.ok(covered,'우산이 입구를 덮는 자리가 있다');
 a.doesNotThrow(()=>F.valid(s));
 el.canopyProgress=0;el.canopy=false;
 a.doesNotThrow(()=>F.valid(s));
});

test('1.3.198 죽순을 다 먹은 그 틱의 숲도 다시 열린다',()=>{
 // 다 먹힌 죽순은 사라지는데 하던 일은 다음 틱까지 그 죽순을 가리킨다("이동 목적지가 올바르지 않아요").
 const s=forest(197,['south','creek','meadow','lower']),p=s.individuals[0],shoot=s.world.bambooShoots.list[0];
 a.ok(shoot,'대숲에 죽순이 있다');
 Object.assign(p,{x:shoot.x+.06,y:shoot.y+.04,B:50,nutrition:12,energy:90,action:'wander',target:null,nextObjectChoice:0,visualStage:2,xp:40});
 let eating=false;
 for(let i=0;i<120&&!eating;i++){s.weather.remaining=200;F.step(s);eating=Bamboo.isShoot(p.objectTask?.object)&&p.target===p.objectTask.object;}
 a.ok(eating,'죽순을 먹으러 간다');
 const id=p.target;
 s.world.bambooShoots.list=s.world.bambooShoots.list.filter(z=>z.id!==id);
 a.doesNotThrow(()=>F.valid(s));
 let m;a.doesNotThrow(()=>{m=reopen(s);});
 F.step(m);
 a.notEqual(m.individuals[0].target,id,'다음 틱에 그 일을 내려놓는다');
 a.doesNotThrow(()=>F.valid(m));
 // 죽순도 통나무도 아닌 없는 목적지는 여전히 막는다.
 m.individuals[0].target='rock:99';
 a.throws(()=>F.valid(m),/이동 목적지/);
});

test('1.3.198 굴러가는 숲은 어느 초에 적어도 다시 열린다',()=>{
 // 친구 여섯이 사는 숲을 15게임분 돌리며 매 틱 저장 검사를, 5틱마다 적었다 다시 열기를 한다.
 const s0=forest(200,['south','creek','meadow','lower']),first=s0.individuals[0];
 Object.assign(first,{x:.45,y:.62,visualStage:2,xp:100,B:50,nutrition:50,energy:70,action:'wander',nextObjectChoice:0});
 [['엘리시','bonbon'],['베이치','bosong'],['코로나','jureong'],['엘레판','neolbi'],['슈퍼범','superbum']]
  .forEach(([name,species],i)=>friend(s0,first,'f'+(i+1),name,species,{x:.35+((i+1)%3)*.18,y:.50+Math.floor((i+1)/3)*.16}));
 let s=s0,opened=0;
 for(let i=0;i<900;i++){
  const next=F.Space.copyForTick(s,F.copyForTick(s));F.step(next);s=next;
  a.doesNotThrow(()=>F.valid(s),'틱 '+s.worldTick);
  if(i%5===0){a.doesNotThrow(()=>reopen(s),'틱 '+s.worldTick);opened++;}
 }
 a.equal(opened,180);
});
