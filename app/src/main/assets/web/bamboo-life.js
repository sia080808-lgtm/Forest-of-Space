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
const smooth=t=>t*t*(3-2*t);
const lerp=(a,b,t)=>a+(b-a)*t;

const STICK=Object.freeze({
 MAX:3,GAP:.35,DENSE:.5,TRY:60,CHANCE:.25,
 NEAR:.12,FREEZE:8,WIND:60,CLIMB:30
});
const MOUSE=Object.freeze({
 MAX:2,TRY:45,CHANCE:.35,DAY_CHANCE:.15,
 NEAR:.18,HIDE:90,AWAY:.40,
 WALK:3,REST_MIN:4,REST_SPAN:6,STEP_MIN:.10,STEP_SPAN:.10,
 SHOOT_REACH:.25,BITE:.06,GNAW:.03/60,GNAW_CAP:.45,
 FEED_FOOT_Y:.004,TURN_SECONDS:.21,
 DAY_MIN:60,DAY_SPAN:60
});
const TRACK=Object.freeze({STEP:.031,LIFE:36,WET_SOIL:105,MAX:36});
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
const mouseBounds=()=>({...bounds(),y1:Bamboo.Y1-.022});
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

// The solid bottoms of the watercolor sprites, measured separately from their overhanging leaves.
const ROOT_BOUNDS={
 'bamboo-single.webp':[.46,.54,.072], 'bamboo-single-dry.webp':[.45,.56,.074],
 'bamboo-light.webp':[.24,.49,.068], 'bamboo-dense.webp':[.36,.75,.072],
 'bamboo-mixed.webp':[.52,.83,.071], 'bamboo-dry.webp':[.28,.60,.071],
 'bamboo-young.webp':[.43,.59,.085], 'shelter-rock.webp':[.16,.82,.62]
};
const MOUSE_PAD_X=.016,MOUSE_PAD_Y=.006;
const pointInBox=(p,b)=>p.x>=b.x0&&p.x<=b.x1&&p.y>=b.y0&&p.y<=b.y1;
const roomForMouse=b=>({x0:b.x0-MOUSE_PAD_X,x1:b.x1+MOUSE_PAD_X,y0:b.y0-MOUSE_PAD_Y,y1:b.y1+MOUSE_PAD_Y});
function rootFootprint(row,art=row.a){
 const [left,right,depth]=ROOT_BOUNDS[art];
 const width=row.w*(row.growthScale??1),height=row.h*(row.growthScale??1);
 const x0=row.f ? .5-right : left-.5,x1=row.f ? .5-left : right-.5;
 return roomForMouse({x0:row.x+x0*width,x1:row.x+x1*width,y0:row.y-height*depth,y1:row.y});
}

function mouseObstacles(s,placed){
 const life=Bamboo.culmState(s),boxes=placed.map(roomForMouse);
 for(const row of Bamboo.stems(s)){
  const rock=row.a==='shelter-rock.webp';
  if(life.gone.has(row.id)||life.fallen.has(row.id)||!rock&&placed.some(b=>pointInBox(row,b)))continue;
  const art=life.dry.has(row.id)?'bamboo-single-dry.webp':row.a;
  if(ROOT_BOUNDS[art])boxes.push(rootFootprint(row,art));
 }
 for(const q of life.young){
  const row={...q,w:.34*q.size*1.6*250/376,h:.34*q.size,a:'bamboo-young.webp'};
  if(!placed.some(b=>pointInBox(row,b)))boxes.push(rootFootprint(row));
 }
 return boxes;
}

function crossesBox(a,b,box){
 if(Math.max(a.x,b.x)<box.x0||Math.min(a.x,b.x)>box.x1||
    Math.max(a.y,b.y)<box.y0||Math.min(a.y,b.y)>box.y1)return false;
 const dx=b.x-a.x,dy=b.y-a.y;
 const x0=dx?(box.x0-a.x)/dx:0,x1=dx?(box.x1-a.x)/dx:1;
 const y0=dy?(box.y0-a.y)/dy:0,y1=dy?(box.y1-a.y)/dy:1;
 return Math.max(0,Math.min(x0,x1),Math.min(y0,y1))<=Math.min(1,Math.max(x0,x1),Math.max(y0,y1));
}

function mouseCanTravel(a,b,boxes){
 return !boxes.some(box=>{
  if(!crossesBox(a,b,box))return false;
  if(pointInBox(b,box)||!pointInBox(a,box))return true;
  // Let an existing save or a mouse under newly placed decor walk out, heading away from its center.
  const x=a.x-(box.x0+box.x1)/2,y=a.y-(box.y0+box.y1)/2;
  return x*(b.x-a.x)+y*(b.y-a.y)*1.6**2<0;
 });
}

function mouseDetour(a,b,boxes){
 if(mouseCanTravel(a,b,boxes))return b;
 if(boxes.some(box=>pointInBox(b,box)))return null;
 const dx=b.x-a.x,dy=(b.y-a.y)*1.6,length=Math.hypot(dx,dy),bounds=mouseBounds();
 if(length<.015)return null;
 for(const side of [.06,-.06,.105,-.105]){
  const mid={x:(a.x+b.x)/2-dy/length*side,y:(a.y+b.y)/2+dx/length*side/1.6};
  if(pointInBox(mid,bounds)&&mouseCanTravel(a,mid,boxes)&&mouseCanTravel(mid,b,boxes))return {...b,via:mid};
 }
 return null;
}

function mouseSpot(s,g,near,boxes,from){
 const b=bounds();
 for(let i=0;i<20;i++){
  const q=near
   ?{x:near.x+(roll(g)-.5)*.34,y:near.y+(roll(g)-.5)*.20}
   :{x:b.x0+roll(g)*(b.x1-b.x0),y:b.y0+roll(g)*(b.y1-b.y0)};
  if(q.x<b.x0||q.x>b.x1||q.y<b.y0||q.y>b.y1)continue;
  if(!openGround(q.x,q.y))continue;
  if(g.hides.some(h=>h.until>s.worldTick&&distance(h,q)<MOUSE.AWAY))continue;
  if(from?!mouseCanTravel(from,q,boxes):boxes.some(box=>pointInBox(q,box)))continue;
  return q;
 }
 return null;
}
function mouseTarget(s,g,a,shoots,boxes){
 const foods=shoots.filter(z=>z.U>1e-6&&(z.gnaw??0)<MOUSE.GNAW_CAP&&distance(a,z)<MOUSE.SHOOT_REACH)
  .sort((x,y)=>distance(a,x)-distance(a,y));
 for(const food of foods){
  const b=mouseBounds();
  const preferred=Math.abs(a.x-food.x)>.008?Math.sign(a.x-food.x):-(a.heading??1);
  // Leave room for the muzzle beside the lower peel. The feet stand just in front of the shoot base.
  const offset=.038+.008*(food.size??.8)*(.62+.38*food.U/Bamboo.SHOOT_U)+(roll(g)-.5)*.002;
  for(const side of [preferred,-preferred]){
   const target={x:food.x+side*offset,y:food.y+MOUSE.FEED_FOOT_Y,heading:-side,shoot:food.id};
   if(!pointInBox(target,b))continue;
   const route=mouseDetour(a,target,boxes);
   if(route)return route;
  }
 }
 return mouseSpot(s,g,a,boxes,a);
}

function mouseLegPosition(a,fraction){
 // An older save can finish its current linear segment; new segments ease continuously across ticks.
 const from=a.leg??a;
 const p=a.leg?smooth((MOUSE.WALK-a.walk+fraction)/MOUSE.WALK):fraction/a.walk;
 return {x:lerp(from.x,a.tx,p),y:lerp(from.y,a.ty,p)};
}

function mouseFeeding(a,shoots){
 if(a.walk>0||a.goal||!a.shoot)return null;
 const shoot=shoots.find(z=>z.id===a.shoot);
 return shoot&&shoot.U>1e-6&&(shoot.gnaw??0)<MOUSE.GNAW_CAP&&distance(a,shoot)<MOUSE.BITE&&
  Math.abs(a.x-shoot.x)>=.036&&Math.abs(a.y-shoot.y-MOUSE.FEED_FOOT_Y)<.008?shoot:null;
}

function mousePose(a,fraction=0,still=false){
 const heading=a.heading??(a.tx<a.x?-1:1);
 if(still||a.walk<=0)return {x:a.x,y:a.y,heading,turnWidth:1,gait:null};
 const elapsed=MOUSE.WALK-a.walk+clamp(fraction),remaining=MOUSE.WALK-elapsed;
 const position=mouseLegPosition(a,clamp(fraction));
 const leg=a.leg;
 const travel=leg?.travel??heading;
 const finalTurn=remaining<MOUSE.TURN_SECONDS;
 const before=finalTurn?travel:(leg?.heading??travel);
 const after=finalTurn?heading:travel;
 const turn=before===after?1:clamp((finalTurn?MOUSE.TURN_SECONDS-remaining:elapsed)/MOUSE.TURN_SECONDS);
 const length=leg?distance(leg,{x:a.tx,y:a.ty}):distance(a,{x:a.tx,y:a.ty})*MOUSE.WALK/a.walk;
 const pace=clamp(length/.15,.58,1.24);
 const gait=elapsed>.12&&remaining>.12?MOUSE.WALK*smooth(elapsed/MOUSE.WALK)*pace:null;
 return {...position,heading:turn<.5?before:after,turnWidth:.62+.38*Math.abs(Math.cos(Math.PI*turn)),gait};
}

function beginMouseLeg(s,a,q){
 const previous=a.heading??1,travel=Math.abs(q.x-a.x)>.009?Math.sign(q.x-a.x):previous;
 a.leg={x:a.x,y:a.y,heading:previous,travel,layout:s.layoutRevision??0};
 a.heading=q.heading??travel;
 a.tx=q.x;a.ty=q.y;a.walk=MOUSE.WALK;
}

function trackMouse(s,g,a,q,t,boxes){
 const length=distance(a,q);
 if(length<1e-8)return;
 const angle=Math.atan2((q.y-a.y)*1.6,q.x-a.x);
 let next=a.trackNext??TRACK.STEP/2;
 const tracks=g.tracks??=[];
 for(;next<=length;next+=TRACK.STEP){
  const fraction=next/length,point={x:lerp(a.x,q.x,fraction),y:lerp(a.y,q.y,fraction)};
  if(!boxes.some(box=>pointInBox(point,box))&&!World.inWater(s,point)&&!World.streamFlooded(s,point))
   tracks.push({...point,angle,at:t});
 }
 a.trackNext=Math.min(TRACK.STEP,next-length);
 if(tracks.length>TRACK.MAX)tracks.splice(0,tracks.length-TRACK.MAX);
}

function stepMouse(s,g,t,placed,event){
 const live=World.areaOpen(s,'lower')&&!wet(s);
 const rainEnd=s.weather.lastRainEnd;
 const damp=live&&rainEnd>=0&&t>=rainEnd&&t-rainEnd<TRACK.WET_SOIL&&
  !['rain','snow','storm'].includes(s.weather.kind);
 if(!damp)delete g.tracks;
 else if(g.tracks)g.tracks=g.tracks.filter(mark=>t-mark.at<TRACK.LIFE);
 g.hides=g.hides.filter(h=>h.until>t);
 if(!live){g.mouse.length=0;return;}
 const shoots=Bamboo.liveShoots(s);
 let obstacles,footprints;
 const props=()=>footprints??=placed?.()??[];
 const blocks=()=>obstacles??=mouseObstacles(s,props());
 const visibleShoot=q=>!props().some(box=>pointInBox(q,box));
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
  const q=mouseSpot(s,g,shoots.length&&roll(g)<.6?shoots[Math.floor(roll(g)*shoots.length)]:null,blocks());
  if(q)g.mouse.push({id:'bamboo-mouse-'+g.next++,x:q.x,y:q.y,tx:q.x,ty:q.y,rest:MOUSE.REST_MIN,walk:0,
   ...(dark?{}:{until:t+MOUSE.DAY_MIN+Math.floor(roll(g)*MOUSE.DAY_SPAN)})});
 }
 for(const a of g.mouse){
  const shoot=mouseFeeding(a,shoots);
  if(shoot&&visibleShoot(shoot)&&!blocks().some(box=>pointInBox(a,box))){
   // 껍질만 갉는다: 죽순마다 갉히는 양에 상한이 있고, 그만큼 실제로 줄어든다.
   const room=MOUSE.GNAW_CAP-(shoot.gnaw??0),bite=Math.min(MOUSE.GNAW,room,shoot.U);
   if(bite>1e-9){
    if(!shoot.gnaw)event?.(s,'world','등줄쥐가 '+World.REGION_NAMES.lower+'의 죽순 밑동을 갉았어요.',
     {region:'lower',viewPoint:{x:shoot.x,y:shoot.y}});
    shoot.gnaw=(shoot.gnaw??0)+bite;
    shoot.U=Math.max(0,shoot.U-bite);
    a.rest=Math.max(a.rest,2);
   }
   else delete a.shoot;
  }
  if(a.walk>0){
   if(!mouseCanTravel(a,{x:a.tx,y:a.ty},blocks())){
    delete a.leg;delete a.goal;a.walk=0;a.rest=0;
    continue;
   }
   if(a.leg)a.leg.layout=s.layoutRevision??0;
   const q=mouseLegPosition(a,1);
   if(damp)trackMouse(s,g,a,q,t,blocks());else delete a.trackNext;
   a.heading??=a.tx<a.x?-1:1;
   a.x=q.x;a.y=q.y;
   if(--a.walk===0)delete a.leg;
   continue;
  }
  if(a.goal){
   const q=a.goal;delete a.goal;
   if(mouseCanTravel(a,q,blocks())){beginMouseLeg(s,a,q);continue;}
   a.rest=0;
  }
  if(a.rest>0){a.rest--;continue;}
  const q=mouseTarget(s,g,a,shoots.filter(visibleShoot),blocks());
  if(q?.shoot)a.shoot=q.shoot;else delete a.shoot;
  if(!q){a.rest=MOUSE.REST_MIN;continue;}
  a.rest=MOUSE.REST_MIN+Math.floor(roll(g)*MOUSE.REST_SPAN);
  if(distance(a,q)<.007&&(!a.shoot||shoot))continue;
  if(q.via)a.goal={x:q.x,y:q.y,heading:q.heading};
  beginMouseLeg(s,a,q.via??q);
 }
}

function step(s,placed,event){
 if(!World.areaOpen(s,'lower')){if(s.world?.bambooLife)delete s.world.bambooLife;return;}
 const g=s.world.bambooLife??=initialize(s),t=s.worldTick;
 stepStick(s,g,t);
 stepMouse(s,g,t,placed,event);
}
const sticks=s=>s.world?.bambooLife?.stick??[];
const mice=s=>s.world?.bambooLife?.mouse??[];
const tracks=s=>s.world?.bambooLife?.tracks??[];
const frozen=(s,a)=>a.freeze>s.worldTick||s.weather.wind>=STICK.WIND;

function validate(s){
 const g=s.world?.bambooLife;
 if(g===undefined)return true;
 const t=s.worldTick;
 const num=n=>Number.isFinite(n);
 const tick=n=>Number.isSafeInteger(n)&&n>=0;
 const heading=n=>n===-1||n===1;
 const inside=(q,b)=>num(q.x)&&num(q.y)&&q.x>=b.x0-.02&&q.x<=b.x1+.02&&q.y>=b.y0-.02&&q.y<=b.y1+.02;
 const stickyBounds=bounds(),mouseArea=mouseBounds();
 const ok=!!g&&tick(g.seed)&&tick(g.next)&&Array.isArray(g.stick)&&Array.isArray(g.mouse)&&Array.isArray(g.hides)&&
  g.stick.length<=STICK.MAX&&g.mouse.length<=MOUSE.MAX&&
  g.stick.every(a=>typeof a.id==='string'&&inside(a,stickyBounds)&&num(a.up)&&a.up>=0&&a.up<=1&&tick(a.freeze)&&
   Number.isInteger(a.climb)&&a.climb>=0&&a.climb<=STICK.CLIMB)&&
  g.mouse.every(a=>typeof a.id==='string'&&inside(a,mouseArea)&&num(a.tx)&&num(a.ty)&&
   Number.isInteger(a.walk)&&a.walk>=0&&a.walk<=MOUSE.WALK&&
   Number.isInteger(a.rest)&&a.rest>=0&&a.rest<=MOUSE.REST_MIN+MOUSE.REST_SPAN&&
   (a.heading===undefined||heading(a.heading))&&
   (a.leg===undefined||a.leg&&a.walk>0&&inside(a.leg,mouseArea)&&heading(a.leg.heading)&&heading(a.leg.travel)&&
    (a.leg.layout===undefined||tick(a.leg.layout)))&&
   (a.goal===undefined||a.goal&&inside(a.goal,mouseArea)&&heading(a.goal.heading))&&
   (a.shoot===undefined||typeof a.shoot==='string')&&
   (a.trackNext===undefined||num(a.trackNext)&&a.trackNext>=0&&a.trackNext<=TRACK.STEP)&&
   (a.until===undefined||tick(a.until)&&a.until<=t+MOUSE.DAY_MIN+MOUSE.DAY_SPAN))&&
  (g.tracks===undefined||Array.isArray(g.tracks)&&g.tracks.length<=TRACK.MAX&&
   g.tracks.every(mark=>mark&&inside(mark,mouseArea)&&tick(mark.at)&&mark.at<=t&&
    num(mark.angle)&&Math.abs(mark.angle)<=Math.PI))&&
  g.hides.every(h=>inside(h,mouseArea)&&tick(h.until)&&h.until<=t+MOUSE.HIDE);
 if(!ok)throw Error('대숲 이웃 기록을 확인해 주세요.');
 return true;
}

return {STICK,MOUSE,TRACK,CATALOG,step,sticks,mice,tracks,frozen,validate,openGround,mousePose,mouseFeeding};
});
