(function(root,factory){
 const api=typeof module==='object'
  ?factory(require('./world'),require('./environment'),require('./spatial'),require('./shelter'))
  :factory(root.ForestWorld,root.ForestEnvironment,root.ForestSpace,root.ForestShelter);
 if(typeof module==='object')module.exports=api;else root.ForestSouthNeighbors=api;
})(globalThis,function(World,Env,Space,Shelter){
'use strict';

const SPECIES=Object.freeze({
 grasshopper:{name:'방아깨비',size:21,still:0,text:'남쪽 빈터의 풀줄기에 매달린 방아깨비를 만났어요.',
  guide:'늦여름과 따뜻한 초가을 낮에 빈터의 풀에 매달려요. 가까이 다가가면 옆 풀로 폴짝 옮겨 한동안 머물러요.'},
 'land-snail':{name:'육지달팽이',size:19,still:2,text:'비 갠 남쪽 숲길에서 육지달팽이를 만났어요.',
  guide:'비가 갠 뒤 이끼 낀 돌 곁에 나와요. 길게 더듬이를 내밀고 지나간 자리에 은빛 자국을 남겨요.'},
 hedgehog:{name:'고슴도치',size:36,still:1,text:'해 질 녘 남쪽 숲의 덤불에서 고슴도치를 만났어요.',
  guide:'잔잔한 저녁에 낙엽 덤불에서 코를 내밀어요. 잠깐 나와 낙엽을 킁킁거리다가 덤불로 돌아가요.'},
 squirrel:{name:'청설모',size:38,still:1,text:'남쪽 숲에서 씨앗을 쥔 청설모를 만났어요.',
  guide:'가을 아침에 낙엽 밑의 씨앗을 찾아 두 앞발로 쥐어요. 한참 살펴보다 폴짝 뛰어 나무줄기를 타고 올라가요.'},
 salamander:{name:'도롱뇽',size:24,still:1,text:'봄비 갠 남쪽 숲에서 도롱뇽을 만났어요.',
  guide:'봄비가 그치면 젖은 낙엽 아래에서 고개를 내밀어요. 꼬리를 살랑이며 이끼 사이를 지나 돌 틈에 숨어요.'}
});
// The tree is painted at the edge of the scenery, beyond the walking area.
const EDGE_TREE=Object.freeze({id:'zelkova-5',x:1.06,y:2.46,growthAge:1800});
const CLIMB_ART='assets/forest/south-neighbors/squirrel-climb.png';
const CLIMB_START=22,CLIMB_END=24.9;
// The coordinates follow the painted bark from the left of the roots to the fork.
// Each drawing is registered to the forepaw so it can hold a grip as the body changes.
const CLIMB_STEPS=[
 [0,-.013,-.061,0],[.30,-.013,-.064,1],[.61,-.013,-.073,2],
 [.93,-.012,-.081,3],[1.21,-.010,-.092,2],[1.50,-.006,-.104,1],
 [1.78,-.005,-.113,2],[2.07,-.003,-.124,4],[2.32,.014,-.137,5],
 [2.90,.049,-.151,5]
];
const GROUND=Object.freeze({
 'land-snail':[[.47,1.776,.55,1.778],[.69,1.824,.77,1.826]],
 hedgehog:[[.615,1.805,.766,1.865],[.441,1.695,.314,1.755]],
 salamander:[[.37,1.733,.265,1.706],[2.73,1.552,2.82,1.515]]
});
const DURATIONS={grasshopper:46,'land-snail':76,hedgehog:27,squirrel:CLIMB_END,salamander:35};
const clamp=u=>Math.max(0,Math.min(1,u));
const ease=u=>{const k=clamp(u);return k*k*(3-2*k);};
const point=(x,y)=>({x,y});
const between=(a,b,u)=>point(a.x+(b.x-a.x)*u,a.y+(b.y-a.y)*u);
const includes=(v,a,b)=>v>=a&&v<b;
const imagePath=kind=>'assets/forest/south-neighbors/'+kind+'.png';
const sightingId=kind=>'south-'+kind;

function visits(s,cal){
 if(!World.southOpen(s)||s.mode!=='game'||!cal||cal.id==='winter'||s.environment.storm||
  s.weather.wind>=44||Env.precipitation(s,'rain')+Env.precipitation(s,'snow')>=.03)return [];
 const day=Math.floor(s.worldTick/Env.DAY_SECONDS),base=day*Env.DAY_SECONDS,t=Env.dayTime(s);
 const visit=[];
 const add=(kind,at)=>{
  if(includes(s.worldTick,at,at+DURATIONS[kind]))visit.push({kind,at,duration:DURATIONS[kind]});
 };
 const fair=['sun','cloud'].includes(s.weather.kind);
 if(fair&&s.weather.wind<29&&(cal.id==='summer'&&cal.day>=2||cal.id==='autumn'&&cal.day===1&&s.climate.T>=48)){
  for(const start of [235,415])add('grasshopper',base+start+(day*13)%18);
 }
 const rainEnd=s.weather.lastRainEnd;
 if(Number.isSafeInteger(rainEnd)&&t<Env.TIME_START.night&&s.weather.wind<35){
  add('land-snail',rainEnd+74);
  if(cal.id==='spring')add('salamander',rainEnd+14);
 }
 if(fair&&s.weather.wind<40){
  add('hedgehog',base+551+(day*7)%14);
  if(cal.id==='autumn'&&s.weather.wind<34){
   for(const start of [55,134])add('squirrel',base+start+(day*11)%12);
  }
 }
 return visit;
}

function habitat(s,kind){
 if(kind==='grasshopper')return null;
 const obstacles=Space.obstacles(s).filter(o=>['rock','crevice','spring','tree','shade'].includes(o.type));
 const shelves=World.stoneShelves(s).map(World.shelfBounds);
 const clear=q=>World.inside(s,q,World.REGIONS.south)&&!World.inWater(s,q)&&
  !Shelter.cover(s,q)&&!Space.onRock(s,q)&&Space.walkable(s,q,undefined,undefined,obstacles,.009)&&
  !shelves.some(b=>q.x>b.x0-.015&&q.x<b.x1+.015&&q.y>b.y0-.010&&q.y<b.y1+.010);
 const usable=(from,to)=>Space.segment(s,from,to,undefined,obstacles)&&
  [0,.2,.4,.6,.8,1].every(u=>clear(between(from,to,u)));
 if(kind==='squirrel'){
  const to=point(EDGE_TREE.x-.050,EDGE_TREE.y-.034);
  for(const dx of [-.26,-.20,-.14]){
   const from=point(EDGE_TREE.x+dx,EDGE_TREE.y-.075);
   if(usable(from,to))return {from,to};
  }
  return null;
 }
 for(const [ax,ay,bx,by] of GROUND[kind]){
  const from=point(ax,ay),to=point(bx,by);
  if(usable(from,to))return {from,to};
 }
 return null;
}

function grasshopper(s,memo,event,time,perches,still){
 const first=perches[0],second=perches[1];
 if(!first&&!second)return null;
 const from=first??second;
 if(!first||!second||still)return {...from,frame:0,face:1,lift:0,origin:106};
 if(memo.hopAt==null&&time-event.at>=5&&time-event.at<16&&
  s.individuals.some(p=>p.active&&!p.mounted&&Math.hypot(p.x-from.x,(p.y-from.depth)*1.6)<.095)){
  memo.hopAt=time;
 }
 const hopAt=memo.hopAt??event.at+16,age=time-hopAt;
 const u=clamp(age/.64),q=between(from,second,u),depth=from.depth+(second.depth-from.depth)*u;
 let frame=Math.floor(time*1.7)%2;
 if(includes(age,-.27,0))frame=2;
 else if(includes(age,0,.20))frame=3;
 else if(includes(age,.20,.54))frame=4;
 else if(includes(age,.54,.80))frame=5;
 return {...q,frame,depth,face:1,lift:9*4*u*(1-u),origin:106};
}

function climbPose(age){
 const elapsed=age-CLIMB_START;
 const next=CLIMB_STEPS.findIndex(step=>step[0]>elapsed);
 if(next<1)return null;
 const [at,x,y,frame]=CLIMB_STEPS[next-1], [until,toX,toY]=CLIMB_STEPS[next];
 const progress=ease((elapsed-at)/(until-at));
 const behindTree=elapsed>=2.32;
 return {x:EDGE_TREE.x+x+(toX-x)*progress,y:EDGE_TREE.y+y+(toY-y)*progress,
  depth:EDGE_TREE.y+(behindTree?-.001:.001),behindTree,face:1,frame,climb:true,lift:0};
}

function groundPose(kind,route,age,still){
 const {from,to}=route,face=Math.sign(to.x-from.x)||1;
 if(still)return {...between(from,to,.34),face,frame:SPECIES[kind].still,lift:0};
 if(kind==='hedgehog'){
  if(age<5)return {...between(from,to,ease(age/5)),face,frame:age<1.5?0:2+Math.floor(age*3)%2,lift:0};
  if(age<19)return {...to,face,frame:Math.floor(age*1.2)%4===0?1:4,lift:0};
  return {...between(to,from,ease((age-19)/8)),face:-face,frame:age>25?5:2+Math.floor(age*3)%2,lift:0};
 }
 if(kind==='squirrel'){
  if(age<17)return {...between(from,to,.10*ease(age/2)),face,frame:age<3?0:age<7?1:1+Math.floor(age*1.6)%2,lift:0};
  if(age<CLIMB_START)return {...between(between(from,to,.10),to,ease((age-17)/5)),face,frame:3,
   lift:4*Math.abs(Math.sin((age-17)*7))*ease((CLIMB_START-age)/.76)};
  return climbPose(age);
 }
 if(kind==='land-snail'){
  const progress=ease((age-4)/68);
  return {...between(from,to,progress),face,frame:age<2?0:age<5?1:age<9?2:3+Math.floor(age*1.65)%3,lift:0,
   trail:progress>0?between(from,to,Math.max(0,progress-.27)):null};
 }
 const progress=ease((age-4)/31);
 return {...between(from,to,progress),face,frame:age<2?0:age<4?1:age<28?2+Math.floor(age*2.8)%2:age<32?4:5,lift:0};
}

function frame(memo,s,event,time,perches,still){
 const age=time-event.at,fade=event.kind==='squirrel'&&!still ? .24 : 2.6;
 const opacity=ease(age/.75)*ease((event.duration-age)/fade);
 if(!opacity)return null;
 const key=[s.deviceId,s.createdAt,s.layoutRevision,event.kind,event.at].join(':');
 let state=memo[event.kind];
 if(state?.key!==key||time<state?.last)state=memo[event.kind]={key,route:habitat(s,event.kind)};
 state.last=time;
 const q=event.kind==='grasshopper'?grasshopper(s,state,event,time,perches,still):
  state.route&&groundPose(event.kind,state.route,age,still);
 return q?{...q,kind:event.kind,opacity}:null;
}

function paint(c,q,w,h,art){
 if(!art)return;
 const x=q.x*w,y=q.y*h-q.lift,n=art.width/6,px=SPECIES[q.kind].size;
 const anchorX=(q.climb?134:80)/160*px,anchorY=(q.climb?55:q.origin??122)/160*px;
 c.save();
 if(q.trail){
  c.globalAlpha*=q.opacity*.34;c.strokeStyle='#e4e8d4';c.lineWidth=.62;c.lineCap='round';
  c.beginPath();c.moveTo(q.trail.x*w,q.trail.y*h);
  c.quadraticCurveTo((q.trail.x*w+x)/2,y+1,x-q.face*2,y-.2);c.stroke();
  c.restore();c.save();
 }
 c.globalAlpha*=q.opacity;c.translate(x,y);c.scale(q.face,1);
 c.drawImage(art,q.frame*n,0,n,art.height,-anchorX,-anchorY,px,px);
 c.restore();
}

return Object.freeze({SPECIES,EDGE_TREE,CLIMB_ART,visits,frame,paint,sightingId,imagePath});
});
