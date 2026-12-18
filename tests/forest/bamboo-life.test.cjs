/* 1.3.107 대숲 이웃: 대벌레는 줄기에서 굳고, 등줄쥐는 바닥을 달리다 숨는다.
   등줄쥐는 죽순 껍질을 실제로 갉아 양을 줄이고 자국을 남긴다. */
const {test}=require('node:test');
const a=require('node:assert/strict');
const F=require('../../app/src/main/assets/web/engine');
const A=require('../../app/src/main/assets/web/admin');
const E=require('../../app/src/main/assets/web/environment');
const B=require('../../app/src/main/assets/web/bamboo-grove');
const L=require('../../app/src/main/assets/web/bamboo-life');

function grove(seed=11,season=0){
 let s=F.create(seed);
 s.started=true;s.environment.tutorialDone=true;s.recruitment.nextAttempt=1e9;
 for(const id of F.World.ADMIN_AREAS)A.run(F,s,'area',id,true);
 A.run(F,s,'season',season);A.run(F,s,'climate','C02');A.run(F,s,'weather','sun');A.run(F,s,'wind',18);
 for(let i=0;i<150;i++)s=F.step(s);
 return s;
}
const run=(s,n)=>{for(let i=0;i<n;i++)s=F.step(s);return s;};
const sum=s=>B.liveShoots(s).reduce((n,z)=>n+z.U,0);

test('stick insects cling to the dense culms only, at most three, and none in winter',()=>{
 let s=run(grove(),900);
 const sticks=L.sticks(s);
 a.ok(sticks.length>0&&sticks.length<=L.STICK.MAX,'최대 세 마리: '+sticks.length);
 for(const q of sticks)a.ok(B.density(q.x,q.y)>=L.STICK.DENSE*.8,'빽빽한 자리에 붙는다');
 for(let i=0;i<sticks.length;i++)for(let j=i+1;j<sticks.length;j++)
  a.ok(Math.hypot(sticks[i].x-sticks[j].x,1.6*(sticks[i].y-sticks[j].y))>=L.STICK.GAP*.9,'서로 떨어져 앉는다');
 A.run(F,s,'season',3);
 s=run(s,3);
 a.equal(L.sticks(s).length,0,'겨울에는 없다');
 F.valid(s);
});

test('a stick insect climbs only in the deep night and holds still in a gale',()=>{
 let s=run(grove(),900);
 a.ok(L.sticks(s).length>0);
 const climbed=key=>{
  const now=((s.worldTick%1200)+1200)%1200;let d=E.TIME_START[key]+30-now;if(d<0)d+=1200;
  s.worldTick+=d;if(s.environment?.calendar)s.environment.calendar.start+=d;
  let moved=0;
  for(let i=0;i<120;i++){const before=L.sticks(s).map(q=>q.up);s=F.step(s);
   L.sticks(s).forEach((q,n)=>{if(before[n]!==undefined&&Math.abs(q.up-before[n])>1e-9)moved++;});}
  return moved;
 };
 a.ok(climbed('deep')>0,'깊은 밤에는 줄기를 오르내린다');
 a.equal(climbed('noon'),0,'낮에는 붙어만 있다');
 A.run(F,s,'wind',L.STICK.WIND+5);
 a.ok(L.sticks(s).every(q=>L.frozen(s,q)),'강풍에는 움직이지 않는다');
 F.valid(s);
});

test('a friend walking close freezes a stick insect for eight seconds',()=>{
 let s=run(grove(),900);
 const insect=L.sticks(s)[0];
 a.ok(insect);
 const p=s.individuals.find(q=>q.active);
 Object.assign(p,{x:insect.x+.05,y:insect.y,B:55,nutrition:55,energy:70});
 delete p.objectTask;delete p.stroll;delete p.walkPlan;
 s=F.step(s);
 const still=L.sticks(s).find(q=>q.id===insect.id);
 a.equal(still.freeze-s.worldTick,L.STICK.FREEZE);
 a.equal(L.frozen(s,still),true);
 F.valid(s);
});

test('field mice keep to the night, come out briefly by day and stay in when it rains',()=>{
 let s=grove();
 let night=0,day=0;
 for(let i=0;i<2400;i++){
  s=F.step(s);
  if(L.mice(s).length)(E.dayTime(s)>=E.TIME_START.dusk?night++:day++);
 }
 a.ok(night>day*1.5,'밤이 훨씬 많다: 밤 '+night+' 낮 '+day);
 a.ok(day>0&&day<night,'낮에도 가끔 짧게 나온다: '+day);
 A.run(F,s,'weather','rain');
 s=run(s,3);
 a.equal(L.mice(s).length,0,'비가 오면 나오지 않는다');
 F.valid(s);
});

test('a field mouse gnaws real shoot, leaves a mark and stops at the cap',()=>{
 let s=grove();
 const before=sum(s);
 s=run(s,2400);
 const live=B.liveShoots(s),after=sum(s);
 const eaten=before-after;
 a.ok(eaten>.05&&eaten<before*.25,'껍질만 갉는다: '+eaten.toFixed(2)+' / '+before.toFixed(2));
 const marks=live.map(z=>z.gnaw||0);
 a.ok(marks.some(m=>m>0),'자국이 남는다: '+marks.map(m=>m.toFixed(2)).join(' '));
 a.ok(marks.every(m=>m<=L.MOUSE.GNAW_CAP+1e-9),'상한을 넘지 않는다');
 a.ok(Math.abs(eaten-marks.reduce((n,m)=>n+m,0))<1e-6,'갉힌 양과 자국이 같다');
 F.valid(s);
});

test('a field mouse steps to the soil beside the entrance shoot before gnawing',()=>{
 const s=grove();
 const shoot=B.liveShoots(s)[0],before=shoot.U;
 const mouse={id:'bamboo-mouse-1',x:shoot.x-.18,y:shoot.y-.018,rest:0,walk:0,heading:-1,until:s.worldTick+80};
 mouse.tx=mouse.x;mouse.ty=mouse.y;
 s.world.bambooLife={seed:374286,stick:[],mouse:[mouse],hides:[],next:2};
 F.step(s);
 a.equal(mouse.walk,L.MOUSE.WALK);
 const start=L.mousePose(mouse,0),middle=L.mousePose(mouse,.5),end=L.mousePose(mouse,1);
 a.ok(start.x<middle.x&&middle.x<end.x,'moves within one engine tick');
 a.equal(shoot.U,before,'the approach does not take a bite');
 F.step(s);
 a.equal(L.mousePose(mouse,0).x,end.x,'the next tick starts at the same point');
 run(s,L.MOUSE.WALK-1);
 a.equal(mouse.walk,0);
 a.equal(mouse.heading,1);
 a.ok(shoot.x-mouse.x>.036,'the mouse body is beside the shoot');
 a.equal(mouse.y,shoot.y+L.MOUSE.FEED_FOOT_Y,'visible feet are on the ground below the peel');
 a.equal(L.mouseFeeding(mouse,[shoot]),shoot);
 a.equal(shoot.U,before);
 F.step(s);
 a.ok(shoot.U<before,'gnawing now consumes the shoot');
 F.valid(s);
});

test('wet-soil footprints follow real mouse steps and fade after the mouse reaches a shoot',()=>{
 const s=grove(),shoot=B.liveShoots(s)[0];
 const mouse={id:'bamboo-mouse-1',x:shoot.x-.18,y:shoot.y-.018,rest:0,walk:0,heading:-1,until:s.worldTick+80};
 mouse.tx=mouse.x;mouse.ty=mouse.y;
 s.world.bambooLife={seed:374286,stick:[],mouse:[mouse],hides:[],next:2};
 const dry=F.clone(s);
 s.weather.lastRainEnd=s.worldTick-12;
 F.step(s);
 a.deepEqual(L.tracks(s),[]);
 for(let tick=0;tick<L.MOUSE.WALK;tick++){
  const start={x:mouse.x,y:mouse.y};
  F.step(s);
  const marks=L.tracks(s).filter(mark=>mark.at===s.worldTick);
  a.ok(marks.length>0);
  for(const mark of marks){
   const progress=(mark.x-start.x)/(mouse.x-start.x);
   a.ok(progress>0&&progress<=1);
   a.ok(Math.abs(mark.y-(start.y+(mouse.y-start.y)*progress))<1e-8);
  }
 }
 a.equal(shoot.gnaw??0,0);
 F.step(s);
 a.ok(shoot.gnaw>0);
 a.ok(Math.hypot(L.tracks(s).at(-1).x-shoot.x,L.tracks(s).at(-1).y-shoot.y)<.08);
 F.valid(s);
 const reloaded=F.migrate(F.clone(s));
 a.deepEqual(L.tracks(reloaded),L.tracks(s));
 const rainy=F.clone(s);
 A.run(F,rainy,'weather','rain');run(rainy,3);
 a.deepEqual(L.tracks(rainy),[]);
 run(dry,L.MOUSE.WALK+2);
 a.deepEqual(L.tracks(dry),[]);
 s.world.bambooLife.mouse=[];
 const last=L.tracks(s).at(-1).at;
 s.worldTick=last+L.TRACK.LIFE-1;
 F.step(s);
 a.deepEqual(L.tracks(s),[]);
});

function crossingMouse(s,x,y,tx){
 const mouse={id:'bamboo-mouse-1',x,y,tx,ty:y,walk:L.MOUSE.WALK,rest:0,heading:1,
  leg:{x,y,heading:1,travel:1,layout:s.layoutRevision},until:s.worldTick+80};
 s.world.bambooLife={seed:374286,stick:[],mouse:[mouse],hides:[],next:2};
 return mouse;
}

test('the standing base blocks a mouse route and the same ground opens as the stem disappears',()=>{
 const s=grove(),stem=B.stems(s).find(q=>q.id===148);
 const left=stem.x-.052,right=stem.x+.052,y=stem.y-.007;
 const blocked=crossingMouse(s,left,y,right);
 F.step(s);
 a.equal(blocked.x,left);
 a.equal(blocked.walk,0);
 s.world.bambooCycle.gone.push(stem.id);
 const clear=crossingMouse(s,left,y,right);
 F.step(s);
 a.ok(clear.x>left,'the standing root is what blocked the first route');
 F.valid(s);
});

test('a placed rock interrupts a previously clear mouse route before its feet reach the rock',()=>{
 const s=grove(),rock={x:2.22,y:-1.40};
 const left=rock.x-.22,y=rock.y-.023;
 const mouse=crossingMouse(s,left,y,rock.x+.15);
 F.step(s);
 a.ok(mouse.x>left);
 const stoppedAt=mouse.x;
 F.layout(s,{rock});
 a.ok(F.bambooFootprints(s).some(box=>box.id==='rock'&&box.x0>stoppedAt));
 F.step(s);
 a.equal(mouse.x,stoppedAt);
 a.equal(mouse.walk,0);
 F.valid(s);
});

test('a shoot already gnawed to the cap is left alone and still feeds a friend',()=>{
 let s=grove();
 const target=B.liveShoots(s)[0];
 target.gnaw=L.MOUSE.GNAW_CAP;target.U=B.SHOOT_U-L.MOUSE.GNAW_CAP;
 const left=target.U;
 s=run(s,600);
 const now=B.liveShoots(s).find(z=>z.id===target.id);
 a.equal(now.gnaw,L.MOUSE.GNAW_CAP);
 a.equal(now.U,left,'상한에 닿은 죽순은 더 갉지 않는다');
 const p=s.individuals.find(q=>q.active);
 Object.assign(p,{x:now.x-.05,y:now.y,nutrition:20,B:55,energy:70});
 delete p.objectTask;delete p.stroll;delete p.walkPlan;
 let fed=0;
 for(let i=0;i<200;i++){s=F.step(s);if(p.motion?.tick===s.worldTick&&p.motion.nutrition>0)fed++;}
 a.ok(fed>20,'갉힌 죽순도 친구의 밥이 된다: '+fed);
 F.valid(s);
});

test('a field mouse bolts when a friend comes near and keeps that patch clear',()=>{
 let s=grove();
 const p=s.individuals.find(q=>q.active);
 Object.assign(p,{B:55,nutrition:55,energy:70});
 let fled=null;
 for(let i=0;i<900&&!fled;i++){
  s=F.step(s);
  const mice=L.mice(s);
  if(!mice.length)continue;
  const mouse=mice[0],count=mice.length;
  Object.assign(p,{x:mouse.x+.08,y:mouse.y});
  delete p.objectTask;delete p.stroll;delete p.walkPlan;
  s=F.step(s);
  if(L.mice(s).length<count)fled={mouse,hides:s.world.bambooLife.hides.slice()};
 }
 a.ok(fled,'친구가 다가오면 사라진다');
 a.equal(fled.hides.length,1);
 a.equal(fled.hides[0].until-s.worldTick,L.MOUSE.HIDE);
 a.ok(Math.hypot(fled.hides[0].x-fled.mouse.x,fled.hides[0].y-fled.mouse.y)<1e-9,'사라진 자리를 비워 둔다');
 F.valid(s);
});

test('the record survives a save round trip and a closed grove clears it',()=>{
 let s=run(grove(),900);
 a.ok(L.sticks(s).length+L.mice(s).length>0);
 const loaded=F.migrate(JSON.parse(JSON.stringify(s)),0);
 a.deepEqual(loaded.world.bambooLife,s.world.bambooLife);
 F.valid(loaded);
 const broken=JSON.parse(JSON.stringify(s));
 broken.world.bambooLife.stick.push({id:'bamboo-stick-9',x:9,y:9,up:0,climb:0,freeze:0});
 a.throws(()=>L.validate(broken),/대숲 이웃 기록/);
 A.run(F,s,'area','lower',false);
 s=run(s,2);
 a.equal(s.world.bambooLife,undefined,'대숲이 닫히면 기록도 비운다');
 F.valid(s);
});
