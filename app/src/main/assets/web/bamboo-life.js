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
const Decor=()=>typeof module==='object'?require('./bamboo-decor.js'):globalThis.ForestBambooDecor;
const clamp=(x,lo=0,hi=1)=>Math.max(lo,Math.min(hi,x));
const distance=(a,b)=>Math.hypot(a.x-b.x,1.6*(a.y-b.y));
const smooth=t=>t*t*(3-2*t);
const lerp=(a,b,t)=>a+(b-a)*t;

const STICK=Object.freeze({
 MAX:3,GAP:.35,TRY:60,CHANCE:.25,
 NEAR:.12,FREEZE:8,WIND:60,CLIMB:30,
 // 1.3.202: 예전 기록의 대벌레는 이 거리 안의 실제 대로 옮겨 붙는다. SIZE 는 그림 한 칸의 키(세계 y 단위)다
 REACH:.30,SIZE:.042
});
/* 1.3.202 대벌레가 붙는 대. 줄기 그림마다 잎에 가리지 않는 대 하나를 골라,
   아래·위 두 점(그림 폭·높이에 대한 비율)과 대의 굵기(그림 폭에 대한 비율)를 적어 둔다.
   마른 줄기 그림에는 붙지 않는다 (곧 쓰러진다). */
const PERCH=Object.freeze({
 ...Bamboo.VARIANTS,
 'bamboo-single.webp':Object.freeze({low:[.500,.80],high:[.497,.50],width:.025}),
 'bamboo-light.webp':Object.freeze({low:[.422,.80],high:[.492,.50],width:.029}),
 'bamboo-dense.webp':Object.freeze({low:[.444,.80],high:[.429,.50],width:.047}),
 'bamboo-mixed.webp':Object.freeze({low:[.706,.80],high:[.697,.50],width:.035})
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
const DUDEOGI=Object.freeze({STEP:.068,NEAR:.29,REACH:.69,
 SCAN:3,RUB:5,STARTLE:3,REST:9,ALERT:2,WAKE:2,RETRY:12,SNAP:.27,
 WIND:60,RAIN:.45,SNOW:.45,
 HUNGRY:.60,THIRSTY:.64,SATED:.27,SIP:.11,SHOOT_BITE:.065,FERN_BITE:.056,SHOOT_RESERVE:.34});
const DUDEOGI_GRID=.14,DUDEOGI_ROUTE_LIMIT=80;
const DUDEOGI_NEIGHBORS=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]];
const DUDEOGI_ART=Object.freeze({a:'dudeogi-motion.webp',sleepAsset:'dudeogi-sleep.webp',fw:176,fh:150,cols:3,w:.238,
 idle:0,walk:[1,2],sniff:3,rub:4,startle:5,anchorX:99,anchorY:136});
const DUDEOGI_POSES=new Set(['idle','walk','sniff','rub','startle','rest','drink','eat','leave','sleep','wake','alert']);
const CATALOG=Object.freeze({
 'lower-stick-insect':Object.freeze({
  name:'대벌레',classification:'Ramulus 계열 · 대벌레목 대벌레과',art:'assets/forest/regions/bamboo-grove/sprites/stick-insect.webp',
  text:'대숲 줄기에 붙어 바람인 척 흔들리는 대벌레를 만났어요.',
  guide:'봄부터 가을까지 푸른 대나무 줄기에 붙어 지내요. 바람 따라 몸을 천천히 흔들다가 친구가 가까이 오면 그대로 굳어 버리고, 깊은 밤에만 줄기를 오르내리며 잎을 갉아요.',
  absent:'대숲 입구부터 안쪽까지 푸른 줄기를 천천히 살펴보세요.'
 }),
 'lower-field-mouse':Object.freeze({
  name:'등줄쥐',classification:'Apodemus agrarius · 쥐목 쥣과',art:'assets/forest/regions/bamboo-grove/sprites/striped-field-mouse.webp',
  text:'대숲 바닥을 종종거리며 죽순을 갉는 등줄쥐를 만났어요.',
  guide:'해가 기운 뒤부터 새벽까지 대숲 바닥을 종종거려요. 죽순이 돋으면 그 둘레에 모여 껍질을 갉고, 친구가 다가오면 낙엽 밑으로 사라져 한동안 나오지 않아요.',
  absent:'해 질 녘 뒤 대숲 바닥을 멀찍이서 지켜보세요.'
 }),
 'lower-dudeogi':Object.freeze({
  name:'두덕이',classification:'그늘 대숲의 특별한 이웃',art:'assets/forest/regions/bamboo-grove/sprites/dudeogi.webp',
  text:'낙엽 사이에서 죽순을 찾는 두덕이를 만났어요.',
  guide:'그늘 대숲에 살아요. 목이 마르면 대나무 물받이에서 마시고, 배가 고프면 죽순이나 고사리 잎을 조금 먹어요. 겨울에도 대숲을 거닐고, 가까운 친구에겐 길을 내줘요. 깊은 밤이나 궂은 날에는 웅크려 잠들어요.',
  absent:'그늘 대숲을 열고 대나무 사이 바닥을 살펴보세요.'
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

/* 대벌레는 줄기에 붙는다. 밀도에 관계없이 가려지지 않은 푸른 대를 무작위로 고르고, 서로 떨어져 앉는다.
   1.3.202: 실제로 서 있는 푸른 대 가운데 하나에 붙는다 (예전에는 빈 자리에 떠 있었다). */
const stickPoint=(o,up)=>{
 const perch=PERCH[o.a],u=lerp(perch.low[0],perch.high[0],up),v=lerp(perch.low[1],perch.high[1],up);
 return {x:o.x+(u-.5)*o.w*(o.f?-1:1),y:o.y-(1-v)*o.h};
};
function stickStems(s,covers){
 const C=Bamboo.culmState(s),b=bounds(),boxes=covers?.()??[];
 // 놓인 사물 밑동에 가린 줄기는 화면에 그리지 않는다. 그런 대에는 붙지 않는다
 const standing=Bamboo.stems(s).filter(o=>o.a.startsWith('bamboo-')&&!C.gone.has(o.id)&&!C.fallen.has(o.id)&&o.replantShoot===undefined&&
  !boxes.some(box=>World.inside(s,o,box)));
 // 예전 넓은 맵에서만 초입의 풀섶이 줄기 아래를 덮는다.
 const end=World.layout?b.y1:Math.min(b.y1,Bamboo.ENTRY_END);
 const hosts=standing.filter(o=>PERCH[o.a]&&!C.dry.has(o.id)&&(o.growthScale??1)>=1&&
   o.x>=b.x0&&o.x<=b.x1&&o.y>=b.y0&&o.y<=end);
 return {standing,hosts};
}
// 더 앞에 선 줄기 그림이 붙는 자리를 덮지 않는 대만 고른다. 덮인 대에 붙으면 잎 뒤에서 영영 보이지 않는다
const stickClear=(o,standing)=>[0,.5,1].every(up=>{
 const q=stickPoint(o,up);
 // 앞 줄기 그림의 아래 3분의 1은 대만 서 있어 좁게, 그 위는 잎이 퍼져 넓게 가린다
 return !standing.some(p=>p!==o&&p.y>o.y&&q.y<p.y+.02&&q.y>p.y-p.h*1.15&&
  Math.abs(p.x-q.x)<p.w*(q.y>p.y-p.h*.36?.1:.25)+.012);
});
const stickApart=(g,o,self)=>!g.stick.some(a=>a!==self&&(a.stem===o.id||distance(a,o)<STICK.GAP));
const stickOpen=(s,covers)=>{const {standing,hosts}=stickStems(s,covers);return hosts.filter(o=>stickClear(o,standing));};
function stickSpot(s,g,covers){
 const {standing,hosts}=stickStems(s,covers);
 const open=hosts.filter(o=>stickApart(g,o)&&stickClear(o,standing));
 return open.length?open[Math.min(open.length-1,Math.floor(roll(g)*open.length))]:null;
}
/* 붙어 있던 대가 마르거나 쓰러지면 떠난다. 예전 기록(대가 적히지 않은 대벌레)은 가까운 대로 옮겨 붙는다. */
function settleSticks(s,g,covers){
 const {standing,hosts}=stickStems(s,covers),kept=[];
 for(const a of g.stick){
  const host=a.stem===undefined?hosts.filter(o=>distance(o,a)<STICK.REACH&&stickApart(g,o,a)&&stickClear(o,standing))
   .sort((p,q)=>distance(p,a)-distance(q,a))[0]:hosts.find(o=>o.id===a.stem);
  if(!host)continue;
  a.stem=host.id;a.x=host.x;a.y=host.y;
  kept.push(a);
 }
 g.stick=kept;
}
function stepStick(s,g,t,covers){
 const live=season(s)!=='winter'&&World.areaOpen(s,'lower');
 if(!live){g.stick.length=0;return;}
 if(g.stick.length&&(t%STICK.TRY===0||g.stick.some(a=>a.stem===undefined)))settleSticks(s,g,covers);
 if(g.stick.length<STICK.MAX&&t%STICK.TRY===0&&roll(g)<STICK.CHANCE){
  const q=stickSpot(s,g,covers);
  if(q)g.stick.push({id:'bamboo-stick-'+g.next++,stem:q.id,x:q.x,y:q.y,up:roll(g)*.5,climb:0,freeze:0});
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
 ...Object.fromEntries(Object.entries(Bamboo.VARIANTS).map(([a,v])=>[a,v.foot])),
 'bamboo-pair.webp':[.45,.55,.055], 'bamboo-arc.webp':[.47,.54,.05],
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

function stepMouse(s,g,t,props,blocks,event){
 const live=World.areaOpen(s,'lower')&&!wet(s);
 const rainEnd=s.weather.lastRainEnd;
 const damp=live&&rainEnd>=0&&t>=rainEnd&&t-rainEnd<TRACK.WET_SOIL&&
  !['rain','snow','storm'].includes(s.weather.kind);
 if(!damp)delete g.tracks;
 else if(g.tracks)g.tracks=g.tracks.filter(mark=>t-mark.at<TRACK.LIFE);
 g.hides=g.hides.filter(h=>h.until>t);
 if(!live){g.mouse.length=0;return;}
 const shoots=Bamboo.liveShoots(s);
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

const direction=(from,to,fallback=1)=>Math.abs(to.x-from.x)>.006?Math.sign(to.x-from.x):fallback;
const dudeogiRoll=(s,t,salt)=>Bamboo.hash(t*.817+(s.createdAt??0)%3203+salt);
const dudeogiBounds=()=>({...mouseBounds(),y0:Bamboo.Y0+.12,y1:Bamboo.Y1-.035});
const playerNear=(s,q,r=DUDEOGI.NEAR)=>s.individuals.some(p=>p.active&&distance(p,q)<r);
const dudeogiClear=(s,q,boxes)=>pointInBox(q,dudeogiBounds())&&!World.inWater(s,q)&&!World.streamFlooded(s,q)&&
 !boxes.some(box=>pointInBox(q,box));
function dudeogiScout(s,t,boxes,from,near){
 const area=dudeogiBounds();
 for(let i=0;i<18;i++){
  const fx=dudeogiRoll(s,t,33+i*3.01),fy=dudeogiRoll(s,t,51+i*8.71);
  const y=from?from.y+(fy-.5)*.40:near?near.y+(fy-.5)*.44:area.y0+fy*(area.y1-area.y0);
  const center=from?.x??near?.x??Bamboo.trailX(y);
  const q={x:center+(fx-.5)*(from?.x===undefined ? .78 : .51),y};
  if((from&&distance(from,q)<.10)||!dudeogiClear(s,q,boxes)||playerNear(s,q))continue;
  if(!from||mouseDetour(from,q,boxes))return q;
 }
 return null;
}
function dudeogiRoute(s,a,q,boxes){
 if(!dudeogiClear(s,q,boxes)||playerNear(s,q))return null;
 const path=mouseDetour(a,q,boxes);
 return path&&(!path.via||dudeogiClear(s,path.via,boxes))?path:null;
}
function startDudeogiWalk(s,a,q,mode,route,fields){
 a.mode='walk';a.since=s.worldTick;
 a.route=route;
 a.heading=direction(a,a.route[0],a.heading);
 a.destination={mode,heading:q.heading??a.heading,...fields};
 return true;
}
function dudeogiWalk(s,a,q,mode,boxes,fields={}){
 const path=dudeogiRoute(s,a,q,boxes);
 if(!path)return false;
 const stop={x:q.x,y:q.y};
 return startDudeogiWalk(s,a,q,mode,path.via?[path.via,stop]:[stop],fields);
}
function dudeogiContactY(plant,offset){
 const area=dudeogiBounds();
 return clamp(plant.y+offset,area.y0+.002,area.y1-.002);
}
function sniffForShoot(s,a,shoots,boxes){
 for(const q of [...shoots].sort((x,y)=>distance(a,x)-distance(a,y))){
  if(distance(a,q)>DUDEOGI.REACH||q.id===a.lastShoot)continue;
  const preferred=a.x<q.x?-1:1;
  for(const side of [preferred,-preferred]){
   const near={x:q.x+side*.154,y:dudeogiContactY(q,.015),heading:-side};
   if(dudeogiWalk(s,a,near,'sniff',boxes,{shoot:q.id}))return true;
  }
 }
 return false;
}
function dudeogiRouteToResource(s,a,targets,boxes){
 const clear=q=>dudeogiClear(s,q,boxes)&&!playerNear(s,q);
 const goals=targets.filter(clear);
 if(!goals.length)return null;
 const connect=(from,to)=>{
  if(!mouseCanTravel(from,to,boxes))return false;
  const count=Math.ceil(distance(from,to)/DUDEOGI.STEP);
  for(let k=1;k<count;k++){
   const f=k/count;
   if(!clear({x:lerp(from.x,to.x,f),y:lerp(from.y,to.y,f)}))return false;
  }
  return true;
 };
 for(const q of goals)if(connect(a,q))return {q,route:[{x:q.x,y:q.y}]};
 // Search a bounded grid only when the resident needs a resource and has no direct route.
 // Edges use the same trunks, decor, water and friend clearance as ordinary movement.
 const area=dudeogiBounds(),queue=[{x:a.x,y:a.y,i:0,j:0,prev:null}];
 const seen=new Set(['0,0']);
 for(let index=0;index<queue.length;index++){
  const node=queue[index];
  for(const q of goals){
   if(distance(node,q)>DUDEOGI_GRID*1.8||!connect(node,q))continue;
   const route=[{x:q.x,y:q.y}];
   for(let link=node;link.prev;link=link.prev)route.push({x:link.x,y:link.y});
   if(route.length<=DUDEOGI_ROUTE_LIMIT)return {q,route:route.reverse()};
  }
  for(const [di,dj] of DUDEOGI_NEIGHBORS){
   const i=node.i+di,j=node.j+dj,key=i+','+j;
   if(seen.has(key))continue;
   const q={x:a.x+i*DUDEOGI_GRID,y:a.y+j*DUDEOGI_GRID/1.6};
   if(!pointInBox(q,area))continue;
   if(!clear(q)){seen.add(key);continue;}
   if(!connect(node,q))continue;
   seen.add(key);
   queue.push({...q,i,j,prev:node});
  }
 }
 return null;
}
function dudeogiWaterContact(site){
 const side=site.flip?1:-1;
 return {x:site.x+side*.126,y:site.y-.024,side};
}
function seekDudeogiWater(s,a,boxes){
 if(a.bio.thirst<DUDEOGI.THIRSTY)return false;
 const D=Decor(),stops=D.basins(s).filter(p=>p.water>=.04&&distance(a,p)<.95)
  .flatMap(p=>D.banks(p,.118).map(q=>({...q,basin:p.id})));
 const basin=Bamboo.spring(s),site=basin?.water>=.04&&Bamboo.springSite(s);
 if(site){
  const {x,y,side}=dudeogiWaterContact(site);
  stops.push({x:x+side*.067,y:y+.009,heading:-side},{x:x+side*.082,y:y+.023,heading:-side});
 }
 stops.sort((p,q)=>distance(a,p)-distance(a,q));
 const plan=dudeogiRouteToResource(s,a,stops,boxes);
 return plan?startDudeogiWalk(s,a,plan.q,'drink',plan.route,plan.q.basin?{basin:plan.q.basin}:{}):false;
}
function edibleFern(s,q){
 const F=World.BambooFerns;
 return q&&!q.stored&&!q.dormant&&F.stage(q)===2&&F.graze(s,q)<F.grazeMax-.04;
}
function seekDudeogiFood(s,a,shoots,boxes,decor){
 const options=[
  ...shoots.filter(q=>q.U>DUDEOGI.SHOOT_RESERVE+.025&&Bamboo.shootGrowth(s,q)===1).map(plant=>({plant,shoot:plant.id,kind:'shoot'})),
  ...World.BambooFerns.all(s).filter(q=>edibleFern(s,q)&&!decor.some(b=>pointInBox(q,b)))
   .map(plant=>({plant,fern:plant.id,kind:'fern'}))
 ].sort((x,y)=>distance(a,x.plant)-distance(a,y.plant));
 const stops=options.flatMap(({plant,kind,...fields})=>{
  const side=plant.x<a.x?1:-1;
  const y=dudeogiContactY(plant,.01);
  return [side,-side].map(sign=>({x:plant.x+sign*.076,y,heading:-sign,kind,fields}));
 });
 // Alternate foods when both are reachable. A seasonal shortage leaves the other food available.
 const varied=stops.filter(q=>q.kind!==a.lastFood);
 const plan=(varied.length&&varied.length!==stops.length&&dudeogiRouteToResource(s,a,varied,boxes))||
  dudeogiRouteToResource(s,a,stops,boxes);
 return plan?startDudeogiWalk(s,a,plan.q,'eat',plan.route,plan.q.fields):false;
}
function useDudeogiResource(s,a,decor){
 if(s.worldTick-a.since>5)return false;
 if(a.mode==='drink'){
  if(a.bio.thirst<=DUDEOGI.SATED)return false;
  const D=Decor(),basin=a.basin?D.basin(s,a.basin):Bamboo.spring(s);
  const site=a.basin?basin:basin&&Bamboo.springSite(s);
  if(!site||basin.water<=1e-6)return false;
  const point=a.basin?D.basinMouth(site):dudeogiWaterContact(site);
  if(a.basin?!D.banks(site,.118).some(q=>distance(a,q)<.027):distance(a,point)>.12)return false;
  const amount=Math.min(basin.water,DUDEOGI.SIP);
  basin.water-=amount;
  s.ledger.physiology+=amount;
  a.bio.thirst=clamp(a.bio.thirst-amount);
  a.used={kind:'drink',tick:s.worldTick,x:point.x,y:point.y,...(a.basin?{basin:a.basin}:{})};
  return true;
 }
 if(a.bio.hunger<=DUDEOGI.SATED)return false;
 const fern=a.fern&&World.BambooFerns.all(s).find(q=>q.id===a.fern);
 const shoot=a.shoot&&Bamboo.shoot(s,a.shoot),food=fern||shoot;
 if(!food||distance(a,food)>.12||decor.some(b=>pointInBox(food,b)))return false;
 if(shoot&&Bamboo.shootGrowth(s,shoot)<1)return false;
 const amount=fern?World.BambooFerns.takeLeaves(s,fern,DUDEOGI.FERN_BITE):
  Math.max(0,Math.min(DUDEOGI.SHOOT_BITE,shoot.U-DUDEOGI.SHOOT_RESERVE));
 if(amount<=1e-6)return false;
 if(shoot)Bamboo.forageShoot(s,shoot,amount);
 a.bio.hunger=clamp(a.bio.hunger-amount*1.8);
 a.lastFood=fern?'fern':'shoot';
 a.used={kind:a.lastFood,tick:s.worldTick,x:food.x,y:food.y};
 return true;
}
function safeRub(s,a,trunk,decor){
 const side=trunk.x>1.55?1:-1;
 const end={x:trunk.x-side*.38,y:trunk.y+.018};
 if(distance(a,trunk)>.24||decor.some(box=>crossesBox(trunk,end,box)))return false;
 const left=Math.min(trunk.x,end.x),right=Math.max(trunk.x,end.x);
 return !s.individuals.some(p=>p.active&&distance(p,{x:clamp(p.x,left,right),y:end.y})<.21);
}
function seekDryCulm(s,a,boxes,decor){
 const choices=Bamboo.dryCulms(s).filter(({o})=>distance(a,o)<DUDEOGI.REACH&&pointInBox(o,dudeogiBounds()))
  .sort((u,v)=>distance(a,u.o)-distance(a,v.o));
 for(const {i,o} of choices){
  const side=o.x>1.55?1:-1;
  const near={x:o.x+side*.102,y:o.y+.042,heading:-side};
  if(safeRub(s,near,o,decor)&&dudeogiWalk(s,a,near,'rub',boxes,{culm:i}))return true;
 }
 return false;
}
function dudeogiCanStepPastFriends(s,a,next){
 return !s.individuals.some(p=>p.active&&distance(p,next)<DUDEOGI.NEAR&&
  distance(p,next)<=distance(p,a));
}
function yieldDudeogiPath(s,a,boxes){
 const friends=s.individuals.filter(p=>p.active&&distance(p,a)<DUDEOGI.NEAR);
 const away=friends.reduce((sum,p)=>{
  sum.x+=a.x-p.x;sum.y+=(a.y-p.y)*1.6;
  return sum;
 },{x:0,y:0});
 const angle=away.x||away.y?Math.atan2(away.y,away.x):(a.heading>0?0:Math.PI);
 for(const turn of [0,.55,-.55,1.05,-1.05,1.45,-1.45,Math.PI]){
  const theta=angle+turn,delta={x:Math.cos(theta),y:Math.sin(theta)/1.6};
  for(const length of [.32,.22,.13]){
   const q={x:a.x+delta.x*length,y:a.y+delta.y*length};
   const first={x:a.x+delta.x*DUDEOGI.STEP,y:a.y+delta.y*DUDEOGI.STEP};
   if(dudeogiClear(s,q,boxes)&&mouseCanTravel(a,q,boxes)&&dudeogiCanStepPastFriends(s,a,first)&&
    friends.every(p=>distance(p,q)>.10+distance(p,a)))
    return startDudeogiWalk(s,a,q,'idle',[q],{});
  }
 }
 return false;
}
function dudeogiMode(s,a,mode){
 a.mode=mode;a.since=s.worldTick;
 delete a.route;delete a.destination;delete a.shoot;delete a.fern;delete a.culm;delete a.used;delete a.basin;
}
function stepDudeogi(s,g,props,blocks,event){
 const t=s.worldTick;
 let a=g.dudeogi;
 delete g.dudeogiAfter;
 if(t<(g.dudeogiRetry??0))return;
 const env=Env(),time=clock(s);
 const sleeping=time>=env.TIME_START.night&&time<env.TIME_START.dawn;
 const active=!sleeping&&s.weather.wind<DUDEOGI.WIND&&!s.environment?.storm&&
  env.precipitation(s,'rain')<DUDEOGI.RAIN&&env.precipitation(s,'snow')<DUDEOGI.SNOW;
 if(a){
  const bio=a.bio??={thirst:.36,hunger:.34};
  bio.thirst=clamp(bio.thirst+(active ? .0017 : .0006));
  bio.hunger=clamp(bio.hunger+(active ? .0015 : .0006));
 }
 const resting=()=>dudeogiMode(s,a,'rest');
 const terrain=()=>blocks().map(q=>({x0:q.x0-.018,x1:q.x1+.018,y0:q.y0-.008,y1:q.y1+.008}));
 if(!a||a.layout!==s.layoutRevision){
  const boxes=terrain();
  const seed=Bamboo.liveShoots(s).filter(q=>!props().some(box=>pointInBox(q,box)));
  const near=seed[Math.floor(dudeogiRoll(s,t,65)*seed.length)];
  const spot=a&&dudeogiClear(s,a,boxes)?a:dudeogiScout(s,t,boxes,a,near)??dudeogiScout(s,t,boxes,null,near);
  if(!spot){if(a&&a.mode!=='rest')resting();g.dudeogiRetry=t+DUDEOGI.RETRY;return;}
  delete g.dudeogiRetry;
  if(!a){
   g.dudeogi={...spot,mode:active?'idle':'sleep',since:t,at:t,layout:s.layoutRevision,
    heading:dudeogiRoll(s,t,31)<.5?-1:1,scans:0,bio:{thirst:.36,hunger:.34}};
  }else{
   a.x=spot.x;a.y=spot.y;a.layout=s.layoutRevision;delete a.from;delete a.movedAt;
   dudeogiMode(s,a,active?'rest':'sleep');
  }
  return;
 }
 if(!active){
  if(a.mode!=='sleep')dudeogiMode(s,a,'sleep');
  return;
 }
 if(a.mode==='sleep'||a.mode==='leave'){
  dudeogiMode(s,a,'wake');
  return;
 }
 if(a.mode==='wake'){
  if(t-a.since>=DUDEOGI.WAKE){dudeogiMode(s,a,'idle');a.scans=0;}
  return;
 }
 const yielding=a.mode==='walk'&&a.destination?.mode==='idle';
 if(!yielding&&playerNear(s,a)){
  if(a.mode==='rub'){resting();return;}
  if(a.mode!=='alert'){dudeogiMode(s,a,'alert');return;}
  if(t-a.since>=DUDEOGI.ALERT&&!yieldDudeogiPath(s,a,terrain()))a.since=t;
  return;
 }
 if(a.mode==='alert'){dudeogiMode(s,a,'idle');a.scans=0;return;}
 if(a.mode==='rest'){
  if(t-a.since<DUDEOGI.REST)return;
  dudeogiMode(s,a,'idle');a.scans=0;
  return;
 }
 if(a.mode==='startle'){
  if(t-a.since>=DUDEOGI.STARTLE)resting();
  return;
 }
 const decor=props();
 if(a.mode==='drink'||a.mode==='eat'){
  if(!useDudeogiResource(s,a,decor))resting();
  return;
 }
 if(a.mode==='rub'){
  const trunk=Bamboo.dryCulms(s).find(q=>q.i===a.culm)?.o;
  if(!trunk||!safeRub(s,a,trunk,decor)){resting();return;}
  if(t-a.since<DUDEOGI.RUB)return;
  const fell=dudeogiRoll(s,a.since,109)<DUDEOGI.SNAP&&Bamboo.fallDryCulm(s,a.culm,event,'dudeogi');
  dudeogiMode(s,a,fell?'startle':'rest');return;
 }
 const boxes=terrain();
 if(a.mode==='walk'){
  const {basin}=a.destination;
  if(basin&&!(Decor().basin(s,basin)?.water>1e-6)){resting();return;}
  const q=a.route[0],d=distance(a,q),f=Math.min(1,DUDEOGI.STEP/Math.max(.0001,d));
  const next={x:lerp(a.x,q.x,f),y:lerp(a.y,q.y,f)};
  if(!dudeogiClear(s,next,boxes)||!mouseCanTravel(a,next,boxes)||
   (yielding?!dudeogiCanStepPastFriends(s,a,next):playerNear(s,next))){
   resting();return;
  }
  a.heading=direction(a,next,a.heading);
  a.from={x:a.x,y:a.y};a.movedAt=t;
  Object.assign(a,next);
  if(a.destination.mode==='sniff'&&a.bio.thirst<DUDEOGI.THIRSTY&&a.bio.hunger<DUDEOGI.HUNGRY)
   Decor().hearChime(s,a,a.from);
  if(f<1)return;
  a.route.shift();
  if(a.route.length)return;
  const target=a.destination;
  dudeogiMode(s,a,target.mode);
  Object.assign(a,target);
  if(yielding)a.scans=0;
  return;
 }
 const shoots=Bamboo.liveShoots(s).filter(q=>!decor.some(box=>pointInBox(q,box)));
 if(a.mode==='sniff'){
  if(a.shoot&&!shoots.some(q=>q.id===a.shoot))delete a.shoot;
  if(t-a.since<DUDEOGI.SCAN)return;
  a.scans++;
  if(a.shoot)a.lastShoot=a.shoot;else delete a.lastShoot;
 }else if(t-a.since<2)return;
 if(seekDudeogiWater(s,a,boxes))return;
 if(a.bio.hunger>=DUDEOGI.HUNGRY&&seekDudeogiFood(s,a,shoots,boxes,decor))return;
 if(a.mode==='sniff'){
  if(seekDryCulm(s,a,boxes,decor))return;
  if(a.scans>=2){resting();return;}
 }
 if(sniffForShoot(s,a,shoots,boxes))return;
 const q=dudeogiScout(s,t,boxes,a);
 if(!q||!dudeogiWalk(s,a,q,'sniff',boxes))resting();
}

function step(s,placed,event,covers){
 if(!World.areaOpen(s,'lower')){if(s.world?.bambooLife)delete s.world.bambooLife;return;}
 const g=s.world.bambooLife??=initialize(s),t=s.worldTick;
 let footprints,obstacles;
 const props=()=>footprints??=placed?.()??[];
 const blocks=()=>obstacles??=mouseObstacles(s,props());
 stepStick(s,g,t,covers);
 stepMouse(s,g,t,props,blocks,event);
 stepDudeogi(s,g,props,blocks,event);
}
const sticks=s=>s.world?.bambooLife?.stick??[];
const mice=s=>s.world?.bambooLife?.mouse??[];
const tracks=s=>s.world?.bambooLife?.tracks??[];
const dudeogi=s=>s.world?.bambooLife?.dudeogi??null;
function dudeogiPose(s,a,fraction=0,still=false){
 const art=DUDEOGI_ART,t=s.worldTick+fraction,age=t-a.since;
 const moving=a.movedAt===s.worldTick&&a.mode!=='leave';
 const q=moving&&!still?{x:lerp(a.from.x,a.x,fraction),y:lerp(a.from.y,a.y,fraction)}:a;
 // 걷기로 정했어도 아직 발을 떼지 않은 틱에는 제자리걸음을 하지 않는다.
 const action=moving&&(fraction<.93||a.mode==='walk')?'walk':a.mode==='walk'?'idle':a.mode,beat=Math.sin((t-a.at)*Math.PI*2);
 // 도착한 틱의 마지막 걸음은 가던 쪽을 보고 걷는다(도착 방향은 걸음이 끝난 뒤에).
 const step=moving?a.x-a.from.x:0;
 const heading=action==='walk'&&a.mode!=='walk'&&Math.abs(step)>.002?Math.sign(step):a.heading;
 const feeding=action==='drink'||action==='eat';
 const looking=action==='alert';
 const frame=action==='walk'&&!still?art.walk[Math.floor((t-a.at)*4)%2]:
  feeding?art.sniff:looking?art.rub:art[action]??art.idle;
 const rub=action==='rub'&&!still?(1-Math.cos(age*Math.PI*2*1.2))*.5:0;
 const hop=action==='startle'&&!still&&age<.68?Math.sin(Math.PI*age/.68):0;
 const sleep=action==='sleep'?(still?1:smooth(clamp(age/.7))):
  action==='wake'&&!still?1-smooth(clamp(age/.6)):0;
 const stretch=action==='wake'&&!still?Math.sin(Math.PI*clamp((age-.45)/1.25)):0;
 const breathing=still?0:sleep*(.5+.5*Math.sin(t*1.7));
 const sip=action==='drink'&&!still?(.5-.5*Math.cos(age*Math.PI*2))**2:0;
 const chew=action==='eat'&&!still?(.5-.5*Math.cos(age*Math.PI*6))**2:0;
 const chime=!still&&['walk','sniff','idle'].includes(action)&&Decor().chimeLook(s,a);
 const listen=chime?Math.sin(Math.PI*clamp((t-chime.tick)/1.8))*.12*Math.sign(chime.x-a.x)*heading:0;
 const glance=(looking&&!still?Math.sin(age*Math.PI)*.06:0)+listen;
 return {x:q.x,y:q.y,heading,frame,rub,hop,sleep,stretch,breathing,sip,chew,glance,
  bob:action==='walk'&&!still?Math.abs(beat)*.044:0,alpha:clamp((t-a.at+1)/2)};
}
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
 const d=g?.dudeogi,scoutArea=dudeogiBounds();
 const destination=q=>q&&heading(q.heading)&&
  (q.mode==='sniff'&&(q.shoot===undefined||Bamboo.isShoot(q.shoot))||
   q.mode==='rub'&&Number.isSafeInteger(q.culm)&&q.culm>=0&&q.culm<4096||
   q.mode==='drink'&&(q.basin===undefined||Decor().typeOf(q.basin)===Decor().BASIN)||q.mode==='idle'||
   q.mode==='eat'&&(Bamboo.isShoot(q.shoot)&&q.fern===undefined||q.shoot===undefined&&World.BambooFerns.is(q.fern)));
 const npcValid=d===undefined||d&&inside(d,scoutArea)&&DUDEOGI_POSES.has(d.mode)&&heading(d.heading)&&tick(d.at)&&tick(d.since)&&
  d.at<=d.since&&d.since<=t&&tick(d.layout)&&d.layout<=s.layoutRevision&&tick(d.scans)&&d.scans<=2&&
  (d.movedAt===undefined||tick(d.movedAt)&&d.movedAt<=t&&d.from&&inside(d.from,scoutArea))&&
  (d.lastShoot===undefined||Bamboo.isShoot(d.lastShoot))&&
  (d.lastFood===undefined||d.lastFood==='fern'||d.lastFood==='shoot')&&
  (d.mode==='walk'?destination(d.destination)&&Array.isArray(d.route)&&d.route.length>=1&&d.route.length<=DUDEOGI_ROUTE_LIMIT&&
   d.route.every(q=>q&&inside(q,scoutArea)):d.route===undefined&&d.destination===undefined)&&
  (!['sniff','rub','drink','eat'].includes(d.mode)||destination(d))&&
  (d.bio===undefined||d.bio&&[d.bio.thirst,d.bio.hunger].every(n=>num(n)&&n>=0&&n<=1))&&
  (d.used===undefined||d.used&&['shoot','fern','drink'].includes(d.used.kind)&&
   tick(d.used.tick)&&d.used.tick<=t&&inside(d.used,World.accessTravel(s)));
 const ok=!!g&&tick(g.seed)&&tick(g.next)&&Array.isArray(g.stick)&&Array.isArray(g.mouse)&&Array.isArray(g.hides)&&
  npcValid&&(g.dudeogiRetry===undefined||tick(g.dudeogiRetry)&&g.dudeogiRetry<=t+DUDEOGI.RETRY)&&
  g.stick.length<=STICK.MAX&&g.mouse.length<=MOUSE.MAX&&
  g.stick.every(a=>typeof a.id==='string'&&inside(a,stickyBounds)&&num(a.up)&&a.up>=0&&a.up<=1&&tick(a.freeze)&&
   (a.stem===undefined||tick(a.stem)&&a.stem<4096)&&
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

return {STICK,PERCH,stickPoint,stickOpen,MOUSE,TRACK,DUDEOGI,DUDEOGI_ART,CATALOG,step,sticks,mice,tracks,dudeogi,dudeogiPose,frozen,validate,openGround,mousePose,mouseFeeding};
});
