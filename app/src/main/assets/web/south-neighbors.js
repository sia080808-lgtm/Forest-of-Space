(function(root,factory){
 const api=typeof module==='object'
  ?factory(require('./world'),require('./environment'),require('./spatial'),require('./shelter'),require('./trees'))
  :factory(root.ForestWorld,root.ForestEnvironment,root.ForestSpace,root.ForestShelter,root.ForestTrees);
 if(typeof module==='object')module.exports=api;else root.ForestSouthNeighbors=api;
})(globalThis,function(World,Env,Space,Shelter,Trees){
'use strict';

const SPECIES=Object.freeze({
 grasshopper:{name:'방아깨비',size:21,still:0,text:'남쪽 빈터의 풀줄기에 매달린 방아깨비를 만났어요.',
  guide:'늦여름과 따뜻한 초가을 낮에 빈터의 풀에 매달려요. 가까이 다가가면 옆 풀로 폴짝 옮겨 한동안 머물러요.'},
 'land-snail':{name:'육지달팽이',size:19,still:2,text:'비 갠 남쪽 숲길에서 육지달팽이를 만났어요.',
  guide:'비가 갠 뒤 이끼 낀 돌 곁에 나와요. 길게 더듬이를 내밀고 지나간 자리에 은빛 자국을 남겨요.'},
 hedgehog:{name:'고슴도치',size:36,still:1,text:'해 질 녘 남쪽 숲의 덤불에서 고슴도치를 만났어요.',
  guide:'잔잔한 저녁에 낙엽 덤불에서 코를 내밀어요. 잠깐 나와 낙엽을 킁킁거리다가 덤불로 돌아가요.'},
 squirrel:{name:'청설모',size:38,still:1,text:'남쪽 숲에서 씨앗을 쥔 청설모를 만났어요.',
  guide:'가을 아침에 낙엽 밑의 씨앗을 찾아 두 앞발로 쥐어요. 근처에 심어 둔 나무가 자라 있으면 줄기를 타고 올라가요.'},
 salamander:{name:'도롱뇽',size:24,still:1,text:'봄비 갠 남쪽 숲에서 도롱뇽을 만났어요.',
  guide:'봄비가 그치면 젖은 낙엽 아래에서 고개를 내밀어요. 꼬리를 살랑이며 이끼 사이를 지나 돌 틈에 숨어요.'}
});
const CLIMB_ART='assets/forest/south-neighbors/squirrel-climb.png';
const CLIMB_START=22,CLIMB_END=24.9;
// Timing, height along the climb, and the paw-registered sprite frame.
const CLIMB_STEPS=[
 [0,0,0],[.30,.03,1],[.61,.13,2],[.93,.22,3],[1.21,.34,2],
 [1.50,.48,1],[1.78,.58,2],[2.07,.70,4],[2.32,.84,5],[2.90,1,5]
];
// Offsets measured from each tree artwork's anchor, at fixed fractions of its height.
const TRUNK_HEIGHTS=[.15,.30,.44,.58,.74];
const TRUNK_EDGES={
 zelkova:[[-.033,-.035,-.028,-.017,.12],[-.034,-.044,-.031,-.002,.085]],
 cherry:[[-.028,-.038,-.020,.056,.245],[-.033,-.028,-.001,.10,.245]],
 willow:[[-.087,-.061,-.020,.053,.136],[-.025,.012,.081,.175,.326]]
};
const GROUND=Object.freeze({
 'land-snail':[[.47,1.776,.55,1.778],[.69,1.824,.77,1.826]],
 hedgehog:[[.615,1.805,.766,1.865],[.441,1.695,.314,1.755]],
 squirrel:[[.79,1.86,1.08,1.925],[1.31,2.16,1.59,2.20],[2.63,1.60,2.89,1.69]],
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

function trunkPoint(tree,height){
 const ratio=height/tree.shape.height,edges=TRUNK_EDGES[tree.kind][tree.stage-1];
 const next=TRUNK_HEIGHTS.findIndex(value=>value>ratio),i=next<0?edges.length-2:Math.max(0,next-1);
 const blend=clamp((ratio-TRUNK_HEIGHTS[i])/(TRUNK_HEIGHTS[i+1]-TRUNK_HEIGHTS[i]));
 const oppositeEdge=tree.face===tree.direction?0:.055*(1-.63*ratio);
 const offset=edges[i]+(edges[i+1]-edges[i])*blend+oppositeEdge;
 return point(tree.x+tree.direction*tree.shape.width*offset,tree.y-height);
}

function squirrelTree(s,at,usable){
 const candidates=Trees.active(s).filter(t=>Trees.stage(t)>=1&&World.regionAt(s,t)==='south')
  .sort((a,b)=>a.id.localeCompare(b.id));
 if(!candidates.length)return null;
 const first=(Math.floor(at/70)+Math.floor(at/Env.DAY_SECONDS))%candidates.length;
 for(let i=0;i<candidates.length;i++){
  const t=candidates[(i+first)%candidates.length];
  const shape=Trees.visual(t),direction=Trees.direction(t);
  for(const face of [direction,-direction])for(const front of [false,true]){
   const tree={id:t.id,x:t.x,y:t.y,kind:Trees.kind(t.id),stage:Trees.stage(t),
    shape,direction,face,gripHeight:Math.min(.061,shape.height*.30)};
   const grip=trunkPoint(tree,tree.gripHeight);
   const to=point(grip.x-face*.035,tree.y+(front ? .037:-.034));
   for(const dx of [.22,.16,.11]){
    const from=point(to.x-face*dx,to.y+(front ? .035:-.041));
    if(usable(from,to))return {from,to,tree,grip};
   }
  }
 }
 return null;
}

function habitat(s,kind,at){
 if(kind==='grasshopper')return null;
 const obstacles=Space.obstacles(s).filter(o=>['rock','crevice','spring','tree','shade'].includes(o.type));
 const shelves=World.stoneShelves(s).map(World.shelfBounds);
 const clear=q=>World.inside(s,q,World.REGIONS.south)&&!World.inWater(s,q)&&
  !Shelter.cover(s,q)&&!Space.onRock(s,q)&&Space.walkable(s,q,undefined,undefined,obstacles,.009)&&
  !shelves.some(b=>q.x>b.x0-.015&&q.x<b.x1+.015&&q.y>b.y0-.010&&q.y<b.y1+.010);
 const usable=(from,to)=>Space.segment(s,from,to,undefined,obstacles)&&
  [0,.2,.4,.6,.8,1].every(u=>clear(between(from,to,u)));
 if(kind==='squirrel'){
  const route=squirrelTree(s,at,usable);
  if(route)return route;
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

function climbPose(age,tree){
 const elapsed=age-CLIMB_START;
 const next=CLIMB_STEPS.findIndex(step=>step[0]>elapsed);
 if(next<1)return null;
 const [at,height,frame]=CLIMB_STEPS[next-1], [until,nextHeight]=CLIMB_STEPS[next];
 const progress=ease((elapsed-at)/(until-at));
 const lift=tree.gripHeight+(tree.shape.height*.74-tree.gripHeight)*(height+(nextHeight-height)*progress);
 const behindTree=elapsed>=2.32;
 return {...trunkPoint(tree,lift),depth:tree.y+(behindTree?-.001:.001),behindTree,
  face:tree.face,frame,climb:true,lift:0};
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
  const end=route.tree?CLIMB_START:CLIMB_END;
  if(age<end){
   if(route.tree&&age>=CLIMB_START-.42){
    const u=ease((age-CLIMB_START+.42)/.42),touch=point(route.grip.x-face*.032,route.grip.y+.027);
    return {...between(to,touch,u),depth:route.tree.y+.001,face,frame:3,lift:6*Math.sin(Math.PI*u)};
   }
   const walkEnd=route.tree?end-.42:end;
   return {...between(between(from,to,.10),to,ease((age-17)/(walkEnd-17))),face,frame:3,
    lift:4*Math.abs(Math.sin((age-17)*7))*ease((walkEnd-age)/.76)};
  }
  return climbPose(age,route.tree);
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
 const age=time-event.at;
 if(age<=0||age>=event.duration)return null;
 const key=[s.deviceId,s.createdAt,event.kind,event.at].join(':');
 let state=memo[event.kind];
 if(state?.key!==key||time<state?.last||event.kind!=='squirrel'&&state.layout!==s.layoutRevision){
  state=memo[event.kind]={key,layout:s.layoutRevision,route:habitat(s,event.kind,event.at)};
 }else if(state.layout!==s.layoutRevision){
  // A move or storage edit ends the current squirrel visit instead of moving it with the tree.
  state.layout=s.layoutRevision;
  state.route=null;
 }
 const tree=state.route?.tree;
 if(tree){
  const live=Trees.all(s).find(t=>t.id===tree.id);
  if(!live||live.stored||live.x!==tree.x||live.y!==tree.y||Trees.stage(live)!==tree.stage)state.route=null;
 }
 state.last=time;
 const fade=tree&&!still ? .24 : 2.6;
 const opacity=ease(age/.75)*ease((event.duration-age)/fade);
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

return Object.freeze({SPECIES,CLIMB_ART,visits,frame,paint,sightingId,imagePath});
});
