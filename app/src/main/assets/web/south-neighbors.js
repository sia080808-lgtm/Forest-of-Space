(function(root,factory){
 const api=typeof module==='object'
  ?factory(require('./world'),require('./environment'),require('./spatial'),require('./shelter'),require('./trees'),require('./litter'),require('./objects'))
  :factory(root.ForestWorld,root.ForestEnvironment,root.ForestSpace,root.ForestShelter,root.ForestTrees,root.ForestLitter,root.ForestObjects);
 if(typeof module==='object')module.exports=api;else root.ForestSouthNeighbors=api;
})(globalThis,function(World,Env,Space,Shelter,Trees,Litter,Objects){
'use strict';

const SPECIES=Object.freeze({
 grasshopper:{name:'방아깨비',size:21,still:0,text:'남쪽 빈터의 풀줄기에 매달린 방아깨비를 만났어요.',
  guide:'늦여름과 따뜻한 초가을 낮에 빈터의 풀에 매달려요. 가까이 다가가면 옆 풀로 폴짝 옮겨 한동안 머물러요.'},
 'land-snail':{name:'육지달팽이',size:19,still:2,text:'비 갠 남쪽 숲길에서 육지달팽이를 만났어요.',
  guide:'비가 갠 뒤 촉촉한 이끼와 돌 가장자리를 찾아가요. 길게 더듬이를 내밀고 지나간 자리에 잠깐 은빛 자국을 남겨요.'},
 hedgehog:{name:'고슴도치',size:36,still:1,text:'해 질 녘 남쪽 숲의 덤불에서 고슴도치를 만났어요.',
  guide:'잔잔한 저녁, 남쪽 숲의 낙엽더미를 코로 밀고 둥글게 몸을 말아 쉬어요. 일어나면 등에 얹힌 잎을 털고 덤불로 돌아가요.'},
 squirrel:{name:'청설모',size:38,still:1,text:'남쪽 숲에서 씨앗을 쥔 청설모를 만났어요.',
  guide:'가을 아침에 자란 나무의 씨앗을 낙엽 아래 숨겨요. 다시 찾아 먹기도 하고, 남겨진 씨앗은 비가 지난 뒤 같은 나무의 묘목으로 자라요.'},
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
const HEDGE_REST_END=20.7;
const DURATIONS={grasshopper:46,'land-snail':76,hedgehog:33,squirrel:CLIMB_END,salamander:35};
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
 if(tree.shape.sweep)return Trees.artPoint(tree,offset,-ratio,tree.shape,tree.direction);
 return point(tree.x+tree.direction*tree.shape.width*offset,tree.y-height);
}

function squirrelTree(s,at,usable,caches,source,mature=false){
 const candidates=Trees.active(s).filter(t=>Trees.stage(t)>=(source||mature?2:1)&&World.regionAt(s,t)==='south'&&(!source||source===t.id))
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
   if(caches){
    const cache=caches.find(({to:stop})=>(to.x-stop.x)*face>.018&&Space.distance(stop,to)<.34&&usable(stop,to));
    if(cache)return {from:cache.from,stop:cache.to,to,tree,grip,site:cache.site};
    continue;
   }
   for(const dx of [.22,.16,.11]){
    const from=point(to.x-face*dx,to.y+(front ? .035:-.041));
    if(usable(from,to))return {from,to,tree,grip};
   }
  }
 }
 return null;
}

function margins(sites,at,usable,offsets,walk){
 const first=sites.length?Math.floor(at/70)%sites.length:0;
 const routes=[];
 for(let i=0;i<sites.length;i++){
  const site=sites[(first+i)%sites.length];
  for(const [dx,dy] of offsets){
   const to=point(site.x+dx,site.y+dy),face=Math.sign(dx);
   const from=point(to.x+face*walk,to.y+.013);
   if(usable(from,to))routes.push({from,to,site});
  }
 }
 return routes;
}

function habitat(s,kind,at,plan){
 if(kind==='grasshopper')return null;
 const obstacles=Space.obstacles(s).filter(o=>['rock','crevice','spring','tree','shade'].includes(o.type));
 const shelves=World.stoneShelves(s).map(World.shelfBounds);
 const clear=q=>World.inside(s,q,World.REGIONS.south)&&!World.inWater(s,q)&&
  !Shelter.cover(s,q)&&!Space.onRock(s,q)&&Space.walkable(s,q,undefined,undefined,obstacles,.009)&&
  !shelves.some(b=>q.x>b.x0-.015&&q.x<b.x1+.015&&q.y>b.y0-.010&&q.y<b.y1+.010);
 const usable=(from,to)=>Space.segment(s,from,to,undefined,obstacles)&&
  [0,.2,.4,.6,.8,1].every(u=>clear(between(from,to,u)));
 if(plan?.reclaim){
  const seed=plan.point;
  const route=margins([{...seed,kind:'seed'}],at,usable,[[-.047,.019],[.047,.019],[-.046,-.015],[.046,-.015]],.13)[0];
  return route?{...route,stop:route.to,seedHome:seed,reclaim:true}:null;
 }
 if(kind==='hedgehog'||kind==='squirrel'){
  const sites=Litter.piles(s).filter(p=>p.O>=1&&World.regionAt(s,p)==='south'&&(!plan?.pile||plan.pile===p.id))
   .map(p=>({id:p.id,x:p.x,y:p.y,kind:'pile'}));
  const routes=margins(sites,at,usable,[[-.050,.019],[.050,.019],[-.044,-.016],[.044,-.016]],.12);
  if(kind==='hedgehog'&&routes.length)return routes[0];
  if(kind==='squirrel'){
   const linked=routes.length&&squirrelTree(s,at,usable,routes,plan?.tree,plan?.mature);
   if(plan?.mature)return linked||null;
   if(plan)return linked?{...linked,from:linked.to,seedHome:plan.point,carryingSeed:true}:null;
   if(linked)return linked;
   // On the first morning visit the squirrel can cache and retreat. On the
   // second it can still climb a tree that is beyond reach of the leaf pile.
   if(routes.length&&at%Env.DAY_SECONDS<110)return {...routes[0],stop:routes[0].to};
   const treeRoute=squirrelTree(s,at,usable);
   if(treeRoute)return treeRoute;
   if(routes.length)return {...routes[0],stop:routes[0].to};
  }
 }
 if(kind==='land-snail'){
  const sites=[...Objects.patchesOf(s,'moss'),...Objects.patchesOf(s,'rock')]
   .filter(z=>World.regionAt(s,z)==='south'&&(z.W>0||z.S>=z.cap*.18))
   .map(z=>({id:z.id,x:z.x,y:z.y,kind:Objects.kindOf(z.id)}));
  for(const kind of ['moss','rock']){
   const dy=kind==='moss' ? .009 : .029;
   const routes=margins(sites.filter(q=>q.kind===kind),at,usable,[[-.054,dy],[.054,dy],[-.035,dy+.017],[.035,dy+.017]],.092);
   if(routes.length)return routes[0];
  }
 }
 for(const [ax,ay,bx,by] of GROUND[kind]){
  const from=point(ax,ay),to=point(bx,by);
  if(usable(from,to))return {from,to};
 }
 return null;
}

const SEED_DAY=Env.DAY_SECONDS;
const SEED_READY=2*SEED_DAY,SEED_EXPIRES=10*SEED_DAY,BURY_AT=14;
const squirrelYoung=s=>Trees.all(s).some(t=>t.origin==='squirrel'&&Trees.stage(t)===0);
function seedStep(s,plantable,plant,event){
 if(!World.southOpen(s)||s.mode!=='game')return;
 const w=s.world,t=s.worldTick,cal=Env.calendar(s);
 const seed=w.squirrelSeed,visit=w.squirrelVisit;
 if(visit&&(t>=visit.at+CLIMB_END||visit.revision!==s.layoutRevision))delete w.squirrelVisit;
 if(seed){
  const age=t-seed.buriedAt;
  if(age>=SEED_EXPIRES)delete w.squirrelSeed;
  else if(!seed.reclaim&&age>=SEED_READY&&cal.id!=='winter'&&!squirrelYoung(s)&&
   t%20===seed.buriedAt%20&&s.weather.lastRainEnd>seed.buriedAt&&Env.precipitation(s,'rain')<.03){
   // A temporary obstruction may clear. Recheck after the layout changes, or on the next game day.
   const tried=seed.checked;
   if(!tried||tried.revision!==s.layoutRevision||tried.day!==Math.floor(t/SEED_DAY)){
    seed.checked={revision:s.layoutRevision,day:Math.floor(t/SEED_DAY)};
    const id=Trees.nextId(s,seed.type);
    if(id&&plant(id,seed)){
     delete w.squirrelSeed;
     event?.(s,'world','청설모가 묻은 씨앗에서 '+Trees.TYPES[seed.type].name+' 묘목이 싹텄어요.',{viewPoint:{x:seed.x,y:seed.y}});
    }
   }
  }
 }
 const time=Env.dayTime(s);
 if(cal.id!=='autumn'||time<55||time>=160)return;
 const morning=visits(s,cal).find(q=>q.kind==='squirrel');
 if(!morning)return;
 if(w.squirrelVisit?.at===morning.at&&t===morning.at+BURY_AT){
  const plan=w.squirrelVisit,route=habitat(s,'squirrel',plan.at,plan);
  if(!route)return;
  if(plan.reclaim){
   const home=w.squirrelSeed;
   if(home){
    delete w.squirrelSeed;
    event?.(s,'world','청설모가 전에 숨긴 씨앗을 다시 찾아 먹었어요.',{viewPoint:{x:home.x,y:home.y}});
   }
  }else if(!w.squirrelSeed){
   const type=Trees.kind(plan.tree);
   w.squirrelSeed={type,x:plan.point.x,y:plan.point.y,buriedAt:t,reclaim:cal.day===2};
   event?.(s,'world','청설모가 '+Trees.TYPES[type].name+' 씨앗을 낙엽 아래 묻었어요.',{viewPoint:plan.point});
  }
  return;
 }
 if(t!==morning.at)return;
 if(w.squirrelSeed?.reclaim&&t-w.squirrelSeed.buriedAt>=SEED_DAY*.8){
  const plan={at:t,revision:s.layoutRevision,reclaim:true,point:point(w.squirrelSeed.x,w.squirrelSeed.y)};
  if(habitat(s,'squirrel',t,plan))w.squirrelVisit=plan;
  return;
 }
 if(w.squirrelSeed||squirrelYoung(s))return;
 const route=habitat(s,'squirrel',t,{mature:true});
 if(!route)return;
 const tree=route.tree,site=route.site,id=Trees.nextId(s,tree.kind);
 if(!id)return;
 for(const [dx,dy] of [[0,.035],[0,-.035],[-.041,.032],[.041,.032],[-.055,0],[.055,0]]){
  const candidate=point(site.x+dx,site.y+dy);
  if(World.regionAt(s,candidate)!=='south'||!plantable(id,candidate))continue;
  w.squirrelVisit={at:t,revision:s.layoutRevision,pile:site.id,tree:tree.id,point:candidate};
  return;
 }
}
function validateSeeds(s){
 const {squirrelSeed:seed,squirrelVisit:visit}=s.world;
 const tick=t=>Number.isSafeInteger(t)&&t>=0&&t<=s.worldTick;
 const legal=q=>Number.isFinite(q?.x)&&Number.isFinite(q?.y)&&World.regionAt(s,q)==='south'&&!World.inWater(s,q);
 if(seed!==undefined&&(!legal(seed)||!Object.hasOwn(Trees.TYPES,seed.type)||!tick(seed.buriedAt)||typeof seed.reclaim!=='boolean'||
  seed.checked!==undefined&&(!Number.isSafeInteger(seed.checked?.day)||seed.checked.day<0||seed.checked.day>Math.floor(s.worldTick/SEED_DAY)||
   !Number.isSafeInteger(seed.checked.revision)||seed.checked.revision<0||seed.checked.revision>s.layoutRevision)))throw Error('청설모 씨앗 기록을 확인해 주세요.');
 if(visit!==undefined&&(!visit||!tick(visit.at)||!Number.isSafeInteger(visit.revision)||visit.revision<0||visit.revision>s.layoutRevision||
  !legal(visit.point)||(visit.reclaim!==true&&(!Trees.kind(visit.tree)||typeof visit.pile!=='string'||!visit.pile.startsWith('pile:')))))
  throw Error('청설모 방문 기록을 확인해 주세요.');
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
 const {from,to,stop,site}=route,first=stop??to,face=Math.sign(first.x-from.x)||1;
 const habitat=site?.kind,habitatId=site?.id,seedHome=route.seedHome??site;
 const workFace=stop?Math.sign(seedHome.x-stop.x)||face:face;
 if(kind==='hedgehog'&&site){
  const tucked=between(to,site,.21),rest=includes(age,12.4,HEDGE_REST_END);
  const at=age<5?between(from,to,ease(age/5)):age<10?to:
   age<12.4?between(to,tucked,ease((age-10)/2.4)):age<22.1?tucked:
   age<24?between(tucked,to,ease((age-22.1)/1.9)):between(to,from,ease((age-24)/9));
  const curl=ease((age-11.1)/1.3)*(1-ease((age-20.7)/1.45));
  const stable=age<5||age>=24?from:rest?tucked:to;
  return {...(still?stable:at),habitat,habitatId,face:age<24?face:-face,
   frame:still?(rest?5:1):age<5||age>=24?2+Math.floor(age*3.2)%2:age<10?4:5,
   lift:0,curl:still?Number(rest):curl,resting:rest,restPoint:{x:site.x,y:site.y},leafAge:still?null:age,
   sniff:still?0:includes(age,5,9.9)?Math.max(0,Math.sin((age-5)*5.2)):0,
   breath:still?0:Math.sin(age*3.1)*curl,
   shake:still?0:Math.sin((age-22.1)*21)*ease((age-22.1)/.18)*(1-ease((age-22.52)/.64))};
 }
 if(still)return {...(site?first:between(from,to,.34)),habitat,habitatId,face:workFace,frame:SPECIES[kind].still,lift:0};
 if(kind==='hedgehog'){
  // 엎드린 칸(0)으로는 제자리에 있다가, 걷는 칸이 시작될 때 움직이기 시작한다.
  if(age<5)return {...between(from,to,ease((age-1.5)/3.5)),face,frame:age<1.5?0:2+Math.floor(age*3)%2,lift:0};
  if(age<19)return {...to,habitat,habitatId,face,frame:Math.floor(age*1.2)%4===0?1:4,lift:0,
   sniff:site?Math.max(0,Math.sin(age*4.2))*(1-ease((age-16)/3)):0};
  // 다 돌아간 뒤에 웅크린다(웅크린 칸 5로 미끄러지지 않게 25초에 걸음을 끝낸다).
  return {...between(to,from,ease((age-19)/6)),face:-face,frame:age>25?5:2+Math.floor(age*3)%2,lift:0};
 }
 if(kind==='squirrel'){
  if(age<17){
   if(!stop)return {...between(from,to,.10*ease(age/2)),face,frame:age<3?0:age<7?1:1+Math.floor(age*1.6)%2,lift:0};
   // 달리는 칸(3)일 때만 나아가고, 나무로 갈 때처럼 폴짝폴짝 뛴다.
   const at=ease((age-.9)/4.3),cacheAge=age-10;
   return {...between(from,stop,at),habitat,habitatId,face:age<5.2?face:workFace,frame:age<.9?0:age<5.2?3:age<10?1:age<14?2:1,
    lift:age>=.9&&age<5.2?4*Math.abs(Math.sin((age-.9)*7))*ease((5.2-age)/.76):0,
    seed:cacheAge>=0&&cacheAge<3.2?(route.reclaim?1-cacheAge/3.2:cacheAge/3.2):route.carryingSeed&&age<10?0:null,seedHome};
  }
  if(stop&&!route.tree)return {...between(stop,from,ease((age-17)/5)),face:-face,frame:age<22?3:4,
   lift:age<22?4*Math.abs(Math.sin((age-17)*7))*ease((22-age)/.76):0};
  const end=route.tree?CLIMB_START:CLIMB_END;
  if(age<end){
   if(route.tree&&age>=CLIMB_START-.42){
    const u=ease((age-CLIMB_START+.42)/.42),touch=point(route.grip.x-route.tree.face*.032,route.grip.y+.027);
    return {...between(to,touch,u),depth:route.tree.y+.001,face:route.tree.face,frame:3,lift:6*Math.sin(Math.PI*u)};
   }
   const walkEnd=route.tree?end-.42:end;
   return {...between(stop??between(from,to,.10),to,ease((age-17)/(walkEnd-17))),face:route.tree?.face??face,frame:3,
    lift:4*Math.abs(Math.sin((age-17)*7))*ease((walkEnd-age)/.76)};
  }
  return climbPose(age,route.tree);
 }
 if(kind==='land-snail'){
  const progress=ease((age-4)/68);
  const q=between(from,to,progress);
  const trail=between(from,to,Math.max(0,progress-.36));
  return {...q,habitat,habitatId,face,frame:age<2?0:age<5?1:age<9?2:3+Math.floor(age*1.65)%3,lift:0,
   trail:progress>.012?trail:null};
 }
 const progress=ease((age-4)/31);
 // 걷는 칸은 시간이 아니라 간 거리로 넘긴다(느린 걸음에 발만 바쁘지 않게).
 return {...between(from,to,progress),face,frame:age<2?0:age<4?1:age<28?2+Math.floor(progress*16)%2:age<32?4:5,lift:0};
}

function frame(memo,s,event,time,perches,still){
 const age=time-event.at;
 if(age<=0||age>=event.duration)return null;
 const planned=s.world.squirrelVisit;
 const plan=event.kind==='squirrel'&&planned?.at===event.at&&planned.revision===s.layoutRevision?planned:null;
 const key=[s.deviceId,s.createdAt,event.kind,event.at,plan?.reclaim??plan?.tree].join(':');
 let state=memo[event.kind];
 if(state?.key!==key||time<state?.last||event.kind!=='squirrel'&&state.layout!==s.layoutRevision){
  state=memo[event.kind]={key,layout:s.layoutRevision,route:habitat(s,event.kind,event.at,plan)};
 }else if(state.layout!==s.layoutRevision){
  // A move or storage edit ends the current squirrel visit instead of moving it with the tree.
  state.layout=s.layoutRevision;
  state.route=null;
 }
 const site=state.route?.site;
 if(site?.kind==='pile'){
  const p=Litter.pile(s,site.id);
  if(!p||p.O<1||p.x!==site.x||p.y!==site.y)state.route=null;
 }
 const tree=state.route?.tree;
 if(tree){
  const live=Trees.all(s).find(t=>t.id===tree.id);
  if(!live||live.stored||live.x!==tree.x||live.y!==tree.y||Trees.stage(live)!==tree.stage)state.route=null;
 }
 state.last=time;
 const end=event.kind==='hedgehog'&&!site?27:event.duration;
 if(age>=end)return null;
 const fade=tree&&!still ? .24 : 2.6;
 const opacity=ease(age/.75)*ease((end-age)/fade);
 const q=event.kind==='grasshopper'?grasshopper(s,state,event,time,perches,still):
  state.route&&groundPose(event.kind,state.route,age,still);
 return q?{...q,kind:event.kind,opacity}:null;
}

function paintBuriedSeed(c,seed,w,h){
 const x=seed.x*w,y=seed.y*h;
 c.save();c.globalAlpha*=.62;
 c.fillStyle='#9a8062';c.beginPath();c.ellipse(x,y,5.1,1.65,-.1,0,Math.PI*2);c.fill();
 c.fillStyle='#bfaa71';c.beginPath();c.ellipse(x-2.5,y-1.6,3.2,1.25,-.42,0,Math.PI*2);c.fill();
 c.fillStyle='#ac8851';c.beginPath();c.ellipse(x+2.1,y-1.1,2.4,1.05,.43,0,Math.PI*2);c.fill();
 c.restore();
}
function paint(c,q,w,h,art,tuckArt){
 if(!art)return;
 if(q.tuck>0&&tuckArt)art=tuckArt;
 const x=q.x*w,y=q.y*h-q.lift,n=q.tuck>0&&tuckArt?art.height:art.width/6,px=SPECIES[q.kind].size;
 const anchorX=(q.climb?134:80)/160*px,anchorY=(q.climb?55:q.origin??122)/160*px;
 c.save();
 if(q.trail){
  const tx=q.trail.x*w,ty=q.trail.y*h,tip=x-q.face*2;
  const gleam=c.createLinearGradient(tx,ty,tip,y);
  gleam.addColorStop(0,'rgba(235,242,230,0)');gleam.addColorStop(.55,'rgba(235,242,230,.44)');gleam.addColorStop(1,'rgba(246,246,232,.78)');
  c.globalAlpha*=q.opacity;c.lineCap='round';
  c.beginPath();c.moveTo(tx,ty);
  c.quadraticCurveTo((tx+x)/2,(ty+y)/2+1.5,tip,y-.25);
  c.strokeStyle='rgba(102,118,105,.12)';c.lineWidth=1.55;c.stroke();
  c.strokeStyle=gleam;c.lineWidth=.82;c.stroke();
  c.restore();c.save();
 }
 c.globalAlpha*=q.opacity;c.translate(x,y+(q.sniff||0)*.45);c.scale(q.face,1);
 if(q.kind==='hedgehog'){
  c.fillStyle='rgba(71,52,39,.15)';c.beginPath();c.ellipse(0,.5,7.2-(q.curl||0)*1.5,1.2,0,0,2*Math.PI);c.fill();
 }
 if(q.seed!=null){
  const u=ease(q.seed),destX=(q.seedHome.x-q.x)*w*q.face,destY=(q.seedHome.y-q.y)*h;
  const sx=px*.20+(destX-px*.20)*u,sy=-px*.23+(destY+px*.23)*u;
  c.save();c.globalAlpha*=ease((1-q.seed)/.22);c.fillStyle='#86633c';
  c.beginPath();c.ellipse(sx,sy,1.9,1.25,-.38,0,Math.PI*2);c.fill();c.restore();
 }
 if(q.curl){
  const fur=q.curl,alpha=c.globalAlpha;
  c.save();
  c.rotate((q.shake||0)*.04);
  c.scale(1-.16*fur,1-.04*fur+(q.breath||0)*.013);
  c.globalAlpha=alpha*(1-fur);
  c.drawImage(art,q.frame*n,0,n,art.height,-anchorX,-anchorY,px,px);
  c.globalAlpha=alpha*fur;
  // Wrap the existing painted spine coat around the curled silhouette. The eye and feet are tucked inside.
  const k=px/160;
  c.translate(-3*k,0);c.scale(k,k);
  c.beginPath();c.moveTo(-54,-10);c.bezierCurveTo(-65,-34,-60,-65,-40,-76);
  c.bezierCurveTo(-23,-91,12,-88,31,-69);c.bezierCurveTo(51,-53,54,-26,39,-10);
  c.bezierCurveTo(23,3,-33,5,-54,-10);c.closePath();c.clip();
  c.fillStyle='#78604d';c.fillRect(-65,-91,120,97);
  c.drawImage(art,5*n+37,58,59,49,-65,-91,120,97);
  const shade=c.createLinearGradient(0,-76,0,1);
  shade.addColorStop(0,'rgba(232,206,168,.15)');shade.addColorStop(.56,'rgba(121,91,67,0)');
  shade.addColorStop(1,'rgba(59,42,29,.42)');c.fillStyle=shade;c.fillRect(-65,-91,120,97);
  // Turn the same cheek and ear inward. Cover the open eye with adjoining cheek
  // texture and add the single closed lid from the resting angle.
  c.save();c.translate(18,-16);c.rotate(-.25);c.scale(-1,1);
  c.drawImage(art,5*n+89,89,42,34,-20,-16,41,33);
  c.save();c.beginPath();c.ellipse(3,4,6,5,0,0,2*Math.PI);c.clip();
  c.drawImage(art,5*n+102,101,7,6,-3,-1,12,10);c.restore();
  c.strokeStyle='#654c3c';c.lineWidth=1.7;c.lineCap='round';
  c.beginPath();c.moveTo(-.4,3.1);c.quadraticCurveTo(3,5.7,6.8,2.9);c.stroke();
  c.restore();c.restore();
 }else{
  if(q.shake)c.rotate(q.shake*.055);
  c.drawImage(art,(q.tuck>0&&tuckArt?Math.round(q.tuck*7):q.frame)*n,0,n,art.height,-anchorX,-anchorY,px,px);
 }
 c.restore();
}

return Object.freeze({SPECIES,CLIMB_ART,HEDGE_REST_END,visits,frame,paint,sightingId,imagePath,seedStep,validateSeeds,paintBuriedSeed});
});
