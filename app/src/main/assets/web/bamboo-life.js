/* 1.3.107 대숲의 두 이웃. 대벌레는 줄기에 붙어 멈추는 쪽, 등줄쥐는 바닥을 달려 사라지는 쪽이다.
   친구가 대숲을 지나가면 한쪽은 굳고 한쪽은 낙엽 밑으로 숨는다.
   등줄쥐는 죽순 껍질을 실제로 갉아 양을 줄이고 그 자리에 자국을 남긴다. */
(function(root,factory){
 const dependency=(name,global)=>typeof module==='object'?require('./'+name+'.js'):root[global];
 const api=factory(dependency('world','ForestWorld'),dependency('bamboo-grove','ForestBambooGrove'));
 if(typeof module==='object')module.exports=api;else root.ForestBambooLife=api;
})(globalThis,function(World,Bamboo){
'use strict';
const Env=()=>typeof module==='object'?require('./environment.js'):globalThis.ForestEnvironment;
const clamp=(x,lo=0,hi=1)=>Math.max(lo,Math.min(hi,x));
const distance=(a,b)=>Math.hypot(a.x-b.x,1.6*(a.y-b.y));

const STICK=Object.freeze({
 MAX:3,GAP:.35,DENSE:.5,TRY:60,CHANCE:.25,
 NEAR:.12,FREEZE:8,WIND:60,CLIMB:30
});
const MOUSE=Object.freeze({
 MAX:2,TRY:45,CHANCE:.35,DAY_CHANCE:.15,
 NEAR:.18,HIDE:90,AWAY:.40,
 WALK:3,REST_MIN:4,REST_SPAN:6,STEP_MIN:.10,STEP_SPAN:.10,
 SHOOT_REACH:.25,BITE:.06,GNAW:.03/60,GNAW_CAP:.45,
 DAY_MIN:60,DAY_SPAN:60
});
const CATALOG=Object.freeze({
 'lower-stick-insect':Object.freeze({
  name:'대벌레',classification:'Ramulus 계열 · 대벌레목 대벌레과',art:'assets/forest/regions/bamboo-grove/sprites/stick-insect.webp',
  text:'대숲 줄기에 붙어 바람인 척 흔들리는 대벌레를 만났어요.',
  guide:'봄부터 가을까지 줄기가 빽빽한 곳에 붙어 지내요. 바람 따라 몸을 천천히 흔들다가 친구가 가까이 오면 그대로 굳어 버리고, 깊은 밤에만 줄기를 오르내리며 잎을 갉아요.',
  absent:'줄기가 빽빽한 대숲 가운데를 천천히 살펴보세요.'
 }),
 'lower-field-mouse':Object.freeze({
  name:'등줄쥐',classification:'Apodemus agrarius · 쥐목 쥣과',art:'assets/forest/regions/bamboo-grove/sprites/striped-field-mouse.webp',
  text:'대숲 바닥을 종종거리며 죽순을 갉는 등줄쥐를 만났어요.',
  guide:'해가 기운 뒤부터 새벽까지 대숲 바닥을 종종거려요. 죽순이 돋으면 그 둘레에 모여 껍질을 갉고, 친구가 다가오면 낙엽 밑으로 사라져 한동안 나오지 않아요.',
  absent:'해 질 녘 뒤 대숲 바닥을 멀찍이서 지켜보세요.'
 })
});

function roll(g){
 let n=g.seed;
 n^=n<<13;n^=n>>>17;n^=n<<5;
 g.seed=n>>>0;
 return g.seed/4294967296;
}
const bounds=()=>({x0:World.MAP_SIDES.x0+.10,x1:World.MAP_SIDES.x1-.10,y0:Bamboo.Y0+.06,y1:Bamboo.Y1-.06});
function initialize(s){return {seed:(s.seed??1)*2654435761>>>0||1,stick:[],mouse:[],hides:[],next:1};}
const season=s=>Env().season(s);
const clock=s=>Env().dayTime(s);
const nightly=s=>clock(s)>=Env().TIME_START.dusk;
const wet=s=>{const E=Env();return E.precipitation(s,'rain')>=.12||E.precipitation(s,'snow')>=.12;};

/* 대벌레는 줄기에 붙는다. 밀생 구간의 빽빽한 자리만 고르고, 서로 떨어져 앉는다. */
function stickSpot(s,g){
 const b=bounds();
 for(let i=0;i<24;i++){
  const q={x:b.x0+roll(g)*(b.x1-b.x0),y:b.y0+roll(g)*(b.y1-b.y0)};
  if(Bamboo.density(q.x,q.y)<STICK.DENSE)continue;
  if(g.stick.some(a=>distance(a,q)<STICK.GAP))continue;
  return q;
 }
 return null;
}
function stepStick(s,g,t){
 const live=season(s)!=='winter'&&World.areaOpen(s,'lower');
 if(!live){g.stick.length=0;return;}
 g.stick=g.stick.filter(a=>Bamboo.density(a.x,a.y)>=STICK.DENSE*.8);
 if(g.stick.length<STICK.MAX&&t%STICK.TRY===0&&roll(g)<STICK.CHANCE){
  const q=stickSpot(s,g);
  if(q)g.stick.push({id:'bamboo-stick-'+g.next++,x:q.x,y:q.y,up:roll(g)*.5,climb:0,freeze:0});
 }
 const deep=clock(s)>=Env().TIME_START.deep&&clock(s)<Env().TIME_START.dawn;
 for(const a of g.stick){
  const near=s.individuals.some(p=>p.active&&distance(p,a)<STICK.NEAR);
  if(near)a.freeze=t+STICK.FREEZE;
  const still=a.freeze>t||s.weather.wind>=STICK.WIND;
  if(still){a.climb=0;continue;}
  // 깊은 밤에만 줄기를 느리게 오르내리며 잎을 갉는다.
  if(!deep){a.climb=0;continue;}
  if(a.climb<=0){a.climb=STICK.CLIMB;a.dir=a.up>.6?-1:a.up<.2?1:roll(g)<.5?-1:1;}
  a.climb--;
  a.up=clamp(a.up+a.dir*(.25/STICK.CLIMB));
 }
}

/* 등줄쥐는 바닥을 쓴다. 공터 한가운데와 샛길처럼 트인 곳은 피한다. */
function openGround(x,y){
 const d=Bamboo.density(x,y);
 return d>=.12&&d<=.78;
}
function mouseSpot(s,g,near){
 const b=bounds();
 for(let i=0;i<20;i++){
  const q=near
   ?{x:near.x+(roll(g)-.5)*.34,y:near.y+(roll(g)-.5)*.20}
   :{x:b.x0+roll(g)*(b.x1-b.x0),y:b.y0+roll(g)*(b.y1-b.y0)};
  if(q.x<b.x0||q.x>b.x1||q.y<b.y0||q.y>b.y1)continue;
  if(!openGround(q.x,q.y))continue;
  if(g.hides.some(h=>h.until>s.worldTick&&distance(h,q)<MOUSE.AWAY))continue;
  return q;
 }
 return null;
}
function mouseTarget(s,g,a,shoots){
 const food=shoots.filter(z=>z.U>1e-6&&(z.gnaw??0)<MOUSE.GNAW_CAP&&distance(a,z)<MOUSE.SHOOT_REACH)
  .sort((x,y)=>distance(a,x)-distance(a,y))[0];
 if(food){
  const b=bounds();
  a.shoot=food.id;
  return {x:clamp(food.x+(roll(g)-.5)*.05,b.x0,b.x1),y:clamp(food.y,b.y0,b.y1)};
 }
 delete a.shoot;
 return mouseSpot(s,g,a);
}
function stepMouse(s,g,t){
 const live=World.areaOpen(s,'lower')&&!wet(s);
 g.hides=g.hides.filter(h=>h.until>t);
 if(!live){g.mouse.length=0;return;}
 const shoots=Bamboo.liveShoots(s);
 // 친구가 다가오면 낙엽 밑으로 사라지고, 그 자리는 한동안 비워 둔다.
 g.mouse=g.mouse.filter(a=>{
  if(!s.individuals.some(p=>p.active&&distance(p,a)<MOUSE.NEAR))return true;
  g.hides.push({x:a.x,y:a.y,until:t+MOUSE.HIDE});
  return false;
 });
 // 밤에 나온 쥐는 해가 뜨면 들어가고, 낮에 나온 쥐는 짧게 머물다 사라진다.
 const dark=nightly(s);
 g.mouse=g.mouse.filter(a=>a.until?a.until>t:dark);
 if(g.mouse.length<MOUSE.MAX&&t%MOUSE.TRY===0&&roll(g)<(dark?MOUSE.CHANCE:MOUSE.DAY_CHANCE)){
  const q=mouseSpot(s,g,shoots.length&&roll(g)<.6?shoots[Math.floor(roll(g)*shoots.length)]:null);
  if(q)g.mouse.push({id:'bamboo-mouse-'+g.next++,x:q.x,y:q.y,tx:q.x,ty:q.y,rest:MOUSE.REST_MIN,walk:0,
   ...(dark?{}:{until:t+MOUSE.DAY_MIN+Math.floor(roll(g)*MOUSE.DAY_SPAN)})});
 }
 for(const a of g.mouse){
  const shoot=a.shoot?shoots.find(z=>z.id===a.shoot):null;
  if(shoot&&distance(a,shoot)<MOUSE.BITE){
   // 껍질만 갉는다: 죽순마다 갉히는 양에 상한이 있고, 그만큼 실제로 줄어든다.
   const room=MOUSE.GNAW_CAP-(shoot.gnaw??0),bite=Math.min(MOUSE.GNAW,room,shoot.U);
   if(bite>1e-9){shoot.gnaw=(shoot.gnaw??0)+bite;shoot.U=Math.max(0,shoot.U-bite);a.rest=Math.max(a.rest,2);}
   else delete a.shoot;
  }
  if(a.walk>0){
   a.walk--;
   const left=a.walk+1;
   a.x+=(a.tx-a.x)/left;a.y+=(a.ty-a.y)/left;
   continue;
  }
  if(a.rest>0){a.rest--;continue;}
  const q=mouseTarget(s,g,a,shoots);
  if(!q){a.rest=MOUSE.REST_MIN;continue;}
  a.tx=q.x;a.ty=q.y;a.walk=MOUSE.WALK;
  a.rest=MOUSE.REST_MIN+Math.floor(roll(g)*MOUSE.REST_SPAN);
 }
}

function step(s){
 if(!World.areaOpen(s,'lower')){if(s.world?.bambooLife)delete s.world.bambooLife;return;}
 const g=s.world.bambooLife??=initialize(s),t=s.worldTick;
 stepStick(s,g,t);
 stepMouse(s,g,t);
}
const sticks=s=>s.world?.bambooLife?.stick??[];
const mice=s=>s.world?.bambooLife?.mouse??[];
const frozen=(s,a)=>a.freeze>s.worldTick||s.weather.wind>=STICK.WIND;

function validate(s){
 const g=s.world?.bambooLife;
 if(g===undefined)return true;
 const b=bounds(),t=s.worldTick;
 const num=n=>Number.isFinite(n);
 const tick=n=>Number.isSafeInteger(n)&&n>=0;
 const inside=q=>num(q.x)&&num(q.y)&&q.x>=b.x0-.02&&q.x<=b.x1+.02&&q.y>=b.y0-.02&&q.y<=b.y1+.02;
 const ok=!!g&&tick(g.seed)&&tick(g.next)&&Array.isArray(g.stick)&&Array.isArray(g.mouse)&&Array.isArray(g.hides)&&
  g.stick.length<=STICK.MAX&&g.mouse.length<=MOUSE.MAX&&
  g.stick.every(a=>typeof a.id==='string'&&inside(a)&&num(a.up)&&a.up>=0&&a.up<=1&&tick(a.freeze)&&
   Number.isInteger(a.climb)&&a.climb>=0&&a.climb<=STICK.CLIMB)&&
  g.mouse.every(a=>typeof a.id==='string'&&inside(a)&&num(a.tx)&&num(a.ty)&&
   Number.isInteger(a.walk)&&a.walk>=0&&a.walk<=MOUSE.WALK&&
   Number.isInteger(a.rest)&&a.rest>=0&&a.rest<=MOUSE.REST_MIN+MOUSE.REST_SPAN&&
   (a.shoot===undefined||typeof a.shoot==='string')&&
   (a.until===undefined||tick(a.until)&&a.until<=t+MOUSE.DAY_MIN+MOUSE.DAY_SPAN))&&
  g.hides.every(h=>inside(h)&&tick(h.until)&&h.until<=t+MOUSE.HIDE);
 if(!ok)throw Error('대숲 이웃 기록을 확인해 주세요.');
 return true;
}

return {STICK,MOUSE,CATALOG,step,sticks,mice,frozen,validate,openGround};
});
