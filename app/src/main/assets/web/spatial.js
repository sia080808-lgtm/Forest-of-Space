(function(root,factory){const api=factory();if(typeof module==='object')module.exports=api;else root.ForestSpace=api;})(globalThis,function(){
'use strict';
const World=typeof module==='object'?require('./world.js'):globalThis.ForestWorld;
const Ruins=typeof module==='object'?require('./fortress-ruins.js'):globalThis.ForestFortressRuins;
const Trees=typeof module==='object'?require('./trees.js'):globalThis.ForestTrees;
const Shelter=typeof module==='object'?require('./shelter.js'):globalThis.ForestShelter;
const Neolbi=typeof module==='object'?require('./neolbi.js'):globalThis.ForestNeolbi;
const Waterway=typeof module==='object'?require('./waterway.js'):globalThis.ForestWaterway;
// One adult body diameter, in a fixed world coordinate system, independent of DPI.
const GU=.10*2/3, ASPECT=1.6, distance=(a,b)=>Math.hypot(a.x-b.x,(a.y-b.y)*ASPECT);
const diameter=p=>GU*(p?.species==='neolbi'?Neolbi.SIZE:p?.species==='superbum'?1.7:1);
const Obj=()=>typeof module==='object'?require('./objects.js'):globalThis.ForestObjects;
const activeStream=s=>World.areaOpen(s,'creek')&&!World.streamIceEntry(s)?World.streamRouteGeometry(s):null;
function obstacles(s){
 const O=Obj(),g=O.scale(s,'spring');
 const springs=O.springs(s).filter(z=>World.areaContains(s,z)).map(z=>({...z,id:O.objectId(z),type:'spring',rx:.12*g,ry:.065*g}));
 const terrain=s.patches.flatMap(p=>{
  const type=O.kindOf(p.id);
  if(!World.areaContains(s,p)||!['rock','crevice','shade'].includes(type))return [];
  const t=STONE[type],direction=p.flip?-1:1;
  const shape=t?(LEGACY?{rx:.09,ry:.042}:{x:p.x+t.dx*direction,y:p.y+t.dy,rx:t.rx,ry:t.ry}):{x:p.x-.034*direction,y:p.y+.004,rx:.024,ry:.012};
  return [{...p,...shape,type,baseX:t?p.x+t.dx*direction:shape.x,baseY:p.y,...(type==='rock'?{top:rockSurface(p)}:{})}];
 });
 return [...s.individuals.filter(p=>p.active&&p.species==='neolbi'&&p.canopyProgress>0).map(Neolbi.barrier),...springs,...terrain,...Trees.active(s).filter(t=>World.areaContains(s,t)).map(Trees.trunk),...World.Reeds.roots(s).filter(p=>World.areaContains(s,p)),...World.meadowRuinWalls(World.meadowRuin(s)),...Ruins.obstacles(s),
  ...(typeof module==='object'?require('./bamboo-grove.js'):globalThis.ForestBambooGrove).benchWalls(s),
  ...(typeof module==='object'?require('./bamboo-decor.js'):globalThis.ForestBambooDecor).walls(s)];
}
// Stone footprints follow the drawn art, which sits above the patch anchor (terrain cell drawn at -0.75..+0.25 of its size).
// Routes try these first. If no route exists, the pre-0.6.15 footprint (centred on the anchor) is used so that saved
// layouts, shelter entrances and paths valid before stay valid; nothing becomes stuck or unloadable.
const STONE={rock:{span:.116,dx:.01,dy:-.028,rx:.10,ry:.032},crevice:{span:.104,dx:.003,dy:-.026,rx:.095,ry:.03}};
let LEGACY=false;
const DETOUR=.3,NEAR_FRIENDS=10,REACH=1;
const ROUTE_SAMPLE=.012;
// Sun-rock resting happens on the rock's upper face; only a route that starts or ends there may climb over the rock body.
function rockTop(s,id='rock'){const r=Obj().patch(s,id);return r?id===Ruins.STEPS?Ruins.top(r):rockSurface(r):null;}
const rockSurface=r=>({x:r.x+(r.flip?-.01:.01),y:r.y-.04,rx:.075,ry:.016});
function onRock(s,p){return !!p&&Obj().patchesOf(s,'rock').some(r=>onRockTop(r.id===Ruins.STEPS?Ruins.top(r):rockSurface(r),p));}
const onRaised=(z,p)=>onRockTop(z.top,p)||z.steps?.some(q=>distance(p,q)<.058);
function onRockTop(t,p){return ((p.x-t.x)/t.rx)**2+((p.y-t.y)/t.ry)**2<=1+1e-9;}
function inside(z,p){return Math.hypot((p.x-z.x)/z.rx,(p.y-z.y)/z.ry)<1;}
// 0.6.29: a friend is not a point. Against the sun rock and the crevice stones the footprint grows by half the friend's
// body width (and a little in depth), so the body never sinks into the side of the stone art.
const STONES=['rock','crevice','tree','meadow-wall'];
function pad(s,id){const p=id&&s.individuals?.find(x=>x.id===id);return p?diameter(p)*.55:0;}
// A foot can clear an oval while half of the visible body is still behind
// the object. Cross the depth line beyond the solid base plus the wider
// shoulder. Soft foliage, grass and ground mats stay traversable.
function shoulder(p){
 if(!p)return 0;
 const b=Shelter.bounds(p,{x:0,y:0});
 return Math.max(diameter(p)*.57,-b.left,b.right)+.008;
}
function stoneClearance(type,p){
 const t=STONE[type];
 return Math.abs(t.dx)+t.span+shoulder(p);
}
function baseSpan(z){
 switch(z.type){
 case 'crevice':case 'rock':return z.steps?0:STONE[z.type].span;
 // The two arch supports flank a walkable doorway. Its existing foot
 // clearance is intentional, even for Superbum's broad crown.
 case 'meadow-wall':return z.id==='wind-meadow-wall-left'||z.id==='wind-meadow-wall-right'?0:z.rx;
 case 'tree':case 'shade':case 'spring':
 case 'bamboo-fence':case 'decor-roof-post':return z.rx;
 default:return 0;
 }
}
function crossesBase(a,b,x,y,half){
 if((a.y<y)===(b.y<y))return false;
 const at=a.x+(b.x-a.x)*((y-a.y)/(b.y-a.y));
 return Math.abs(at-x)<half;
}
function roomBases(s,friend){
 if(!friend)return [];
 const assigned=friend.shelter;
 return (s.shelters?.facilities||[]).flatMap(f=>{
  if(!World.areaContains(s,f)||assigned?.facilityId===f.id&&assigned.phase!=='moving')return [];
  const t=Shelter.transform(f),width=220+t.extra;
  return [{x:(t.x+width/2)/360,y:f.y,half:(width/2-8)/360}];
 });
}
function solid(z,p,w){return w&&STONES.includes(z.type||z.id)?Math.hypot((p.x-z.x)/(z.rx+w),(p.y-z.y)/(z.ry+w*.2))<1:inside(z,p);}
function obstacleBlocks(z,p,w){
 return solid(z,p,w)&&!(z.top&&onRaised(z,p))&&!(z.type==='spring'&&p.y>=z.y+.008&&Math.abs(p.x-z.x)<z.rx/3);
}
function context(s,p){if(World.areaOpen(s,'creek')&&World.streamStep(s,p))return 'step';const z=s.patches.find(z=>Obj().kindOf(z.id)==='shade'&&distance(z,p)<.145);if(z)return 'duck';if(s.patches.some(z=>['moss','litter'].includes(Obj().kindOf(z.id))&&distance(z,p)<.13))return 'step';if(obstacles(s).some(z=>distance(z,p)<.18))return 'avoid';return null;}
function socket(s,id,individual){const p=Obj().patch(s,id),type=Obj().kindOf(id);if(!p)return null;if(id==='shelter'&&s.shelters)return Shelter.entry(s.shelters.facilities[0]);const q={x:p.x,y:p.y+(type==='moss'?-.025:type==='litter'?-.033:type==='shelter'?.07:type==='shade'?.09:type==='spring'?.017:['rock','crevice'].includes(type)?.085:0)};
 if(!individual)return q;
 const active=s.individuals.filter(p=>p.active).sort((a,b)=>a.id.localeCompare(b.id));if(active.length<2)return q;const i=active.findIndex(p=>p.id===individual),offset=[0,-1,1,-2,2][Math.max(0,i)];
 const candidate={x:q.x+offset*GU*.92,y:q.y+(Math.abs(offset)>1?.035:0)};return walkable(s,candidate)?candidate:q;
}
function iceAccess(s,id){
 const {stage}=World.iceState(s);
 return stage==='frozen'||stage==='leaving'&&!!id&&s.individuals.some(p=>p.id===id&&World.inWater(s,p));
}
function walkable(s,p,id,skip,obs,w=pad(s,id),walls=true,search){
 if(walls&&(search?search.walls.blocked(p):Shelter.blocked(s,p,id)))return false;
 if(!Number.isFinite(p.x)||!Number.isFinite(p.y)||!World.inside(s,p,search?.box??World.accessTravel(s))||
    !World.travelSite(s,p)||World.inWater(s,p)&&!(search?.ice??iceAccess(s,id)))return false;
 const stream=search?search.stream:activeStream(s);
 if(stream&&Waterway.contains(stream,p)&&((search?.closed??World.streamClosed(s))||!Waterway.onStep(stream,p)))return false;
 return !(obs||obstacles(s)).some(z=>!skip?.has(z.id)&&obstacleBlocks(z,p,w));
}
function closestFootprintPoint(z,a,dx,dy,rx,ry,left,right,top,bottom){
 const margin=1e-9;
 if(z.x+rx+margin<left||z.x-rx-margin>right||z.y+ry+margin<top||z.y-ry-margin>bottom)return -1;
 const x=(a.x-z.x)/rx,y=(a.y-z.y)/ry,vx=dx/rx,vy=dy/ry;
 const t=Math.max(0,Math.min(1,-(x*vx+y*vy)/(vx*vx+vy*vy)));
 const closest=Number.isNaN(t)?0:t;
 return Math.hypot(x+vx*closest,y+vy*closest)<1+margin?closest:-1;
}
function segment(s,a,b,id,obs=obstacles(s),search){
 // Climbing on/off the sun rock ignores its body. A start already inside a stone (old save, drop) may walk out of it,
 // but once outside the segment must not enter it again.
 // Obstacles are built once per segment (not per sample point): 0.6.15 rebuilt them for every sample.
 const dx=b.x-a.x,dy=b.y-a.y,n=Math.ceil(distance(a,b)/ROUTE_SAMPLE);
 if(!n)return true;
 const w=search?.pad??pad(s,id),left=Math.min(a.x,b.x),right=Math.max(a.x,b.x),top=Math.min(a.y,b.y),bottom=Math.max(a.y,b.y);
 const friend=!search&&id&&s.individuals?.find(p=>p.id===id);
 const width=search?.width??shoulder(friend);
 if(width&&dy)for(const room of search?.rooms??roomBases(s,friend)){
  if(crossesBase(a,b,room.x,room.y,room.half+width))return false;
 }
 const blockers=[],escape=[];
 for(let i=0;i<obs.length;i++){
  const z=obs[i],extra=search?0:(w&&STONES.includes(z.type||z.id)?w:0);
  const rx=search?search.footprints[i].rx:z.rx+extra,ry=search?search.footprints[i].ry:z.ry+extra*.2;
  const y=z.baseY??z.y;
  if(width&&top<y&&bottom>=y){
   const span=search?search.footprints[i].span:baseSpan(z);
   if(span&&crossesBase(a,b,z.baseX??z.x,y,span+width)&&!(z.top&&(onRaised(z,a)||onRaised(z,b))))return false;
  }
  const t=closestFootprintPoint(z,a,dx,dy,rx,ry,left,right,top,bottom);
  if(t<0)continue;
  if(z.top&&(onRaised(z,a)||onRaised(z,b)))continue;
  if(solid(z,a,w)){escape.push(z);continue;}
  if(z.type==='reed'||z.type==='gobi-ruin'){
   if(inside(z,{x:a.x+dx*t,y:a.y+dy*t}))return false;
   continue;
  }
  // Distance to the ellipse centre in normalized coordinates is quadratic along the line.
  // Only the two samples bracketing its minimum can be the closest. Test those with
  // the same footprint and interpolation as before.
  const lo=Math.max(1,Math.floor(t*n)),hi=Math.min(n,lo+1);
  if(!solid(z,{x:a.x+dx*lo/n,y:a.y+dy*lo/n},w)&&!solid(z,{x:a.x+dx*hi/n,y:a.y+dy*hi/n},w))continue;
  if(!z.top&&z.type!=='spring')return false;
  blockers.push(z);
 }
 const box=search?.box??World.accessTravel(s),edgeTolerance=1e-9;
 const checkBounds=left<=box.x0+edgeTolerance||right>=box.x1-edgeTolerance||top<=box.y0+edgeTolerance||bottom>=box.y1-edgeTolerance;
 const north=Math.max(top,World.NORTH_PATH.y1);
 const checkNorthCorner=bottom>=north&&!World.travelSite(s,{x:right,y:north});
 const checkWater=World.mayCrossWater(s,left,top,right,bottom)&&!(search?.ice??iceAccess(s,id));
 const stream=search?search.stream:activeStream(s);
 const checkStream=stream&&Waterway.overlaps(stream,left,top,right,bottom)&&((search?.closed??World.streamClosed(s))||!Waterway.stepLink(stream,a,b));
 const checkShelter=search?search.walls.overlaps(left,top,right,bottom):Shelter.overlapsPathBounds(s,left,top,right,bottom);
 if(!blockers.length&&!escape.length&&!checkBounds&&!checkNorthCorner&&!checkWater&&!checkStream&&!checkShelter)return true;
 // 0.8.3: the same for a start inside the shelter's walls (a friend dropped or left there): walk out, never back in.
 const out=escape.map(()=>false);let walls=checkShelter&&(search?search.walls.blocked(a):Shelter.blocked(s,a,id));
 for(let i=1;i<=n;i++){
  const q={x:a.x+dx*i/n,y:a.y+dy*i/n};
  if(checkShelter){
   const blocked=search?search.walls.blocked(q):Shelter.blocked(s,q,id);
   if(blocked&&!walls)return false;
   walls=blocked;
  }
  if(checkBounds&&!World.inside(s,q,box)||checkNorthCorner&&!World.travelSite(s,q)||checkWater&&World.inWater(s,q))return false;
  if(checkStream&&Waterway.contains(stream,q))return false;
  for(const z of blockers)if(obstacleBlocks(z,q,w))return false;
  for(let k=0;k<escape.length;k++){const inz=solid(escape[k],q,w);if(inz&&out[k])return false;if(!inz)out[k]=true;}}
 return true;}
function clearFriends(s,p,a,b){
 const dx=b.x-a.x,dy=(b.y-a.y)*ASPECT,len=dx*dx+dy*dy;
 return !s.individuals.some(z=>{if(!z.active||z.id===p.id)return false;const r=.4*(diameter(p)+diameter(z)),start=distance(z,a);
  // Old saves or held drops may begin too close. Allow only a continuous escape,
  // never a step through the other character to the far side.
  if(start<r-1e-8)return (a.x-z.x)*dx+(a.y-z.y)*ASPECT*dy<-1e-10||distance(z,b)<start-1e-8;
  const t=len?Math.max(0,Math.min(1,((z.x-a.x)*dx+(z.y-a.y)*ASPECT*dy)/len)):0;
  return distance(z,{x:a.x+t*dx,y:a.y+t*dy/ASPECT})<r-1e-8;
 });
}
// 1.1.4: "can it get there" checks (choosing what to do, the shelter queue) ask the same question again and again
// while a friend stands still. A route that ignores friends depends only on the layout, the friend's size and its
// shelter, and the two points, so the same question gets the same answer from a small cache (no change in behaviour).
const routeMemo=new WeakMap(),passingMemo=new WeakMap(),edgeMemo=new WeakMap();
const streamPartitions=new WeakMap();
function floodRouteBank(s,start,end,includeWithoutCrossing=false){
 const closed=World.streamClosed(s);
 if(!start||!end||!closed&&!includeWithoutCrossing)return;
 const stream=activeStream(s),box=World.accessTravel(s);
 if(!stream||!closed&&stream.crossings.length)return;
 if(!World.inside(s,start,box)||!World.inside(s,end,box)||Waterway.contains(stream,start))return;
 const banks=streamBanks(stream,box);
 if(!banks.side)return;
 const side=banks.side(start);
 if(side!==banks.side(end))return false;
 // Open water with no crossing can rule out an impossible trip too.
 // Preserve the ordinary graph for same-bank trips and edited waterways.
 if(closed)return point=>banks.side(point)===side;
}
function streamBanks(stream,box){
 let banks=streamPartitions.get(stream);
 if(!banks||banks.x0!==box.x0||banks.x1!==box.x1||banks.y1!==box.y1){
  banks={x0:box.x0,x1:box.x1,y1:box.y1,side:Waterway.partition(stream,box,ROUTE_SAMPLE)};
  streamPartitions.set(stream,banks);
 }
 return banks;
}
// 1.3.183: 징검다리마다 다른 친구가 그 위나 어귀를 막고 선 동안에는 건너편 둑으로 가는 길이 없다. 친구를 피해 가는 길찾기는
// 그 사실을 알아내려고 그래프를 끝까지 뒤졌다(한 번에 60~170ms, 못 찾으면 옛 발자국으로 한 번 더). 비가 막 오기 시작해
// 건너편 친구들이 한꺼번에 쉼터 자리마다 길을 물으면 한 틱에 170번을 그렇게 실패했다(틱 하나가 5.9초).
// 시냇물이 걷는 땅을 둘로 가르는지는 물이 불었을 때 쓰는 판정을 그대로 쓴다. 답은 끝까지 뒤졌을 때와 같다(길 없음).
function stonesTaken(s,start,end,id){
 const stream=activeStream(s);
 if(!stream?.crossings.length||!start||!end)return false;
 const actor=s.individuals.find(p=>p.id===id);
 if(!actor)return false;
 const size=diameter(actor);
 // 이미 맞닿아 선 친구에게서는 물러나는 걸음이 따로 허용된다. 그 친구는 세지 않고 원래 길찾기에 맡긴다.
 const blocks=c=>s.individuals.some(z=>{
  if(!z.active||z.id===id)return false;
  const r=.4*(size+diameter(z));
  return distance(z,start)>r&&Waterway.stepsTaken(stream,c,z,r);
 });
 if(!stream.crossings.every(blocks))return false;
 const box=World.accessTravel(s);
 if(!World.inside(s,start,box)||!World.inside(s,end,box)||Waterway.contains(stream,start)||Waterway.contains(stream,end))return false;
 const side=streamBanks(stream,box).side;
 return !!side&&side(start)!==side(end);
}
function copyForTick(from,to){
 const memo=routeMemo.get(from),passing=passingMemo.get(from),edges=edgeMemo.get(from);
 if(memo)routeMemo.set(to,memo);
 if(passing)passingMemo.set(to,passing);
 if(edges)edgeMemo.set(to,edges);
 return to;
}
function shapeKey(z){const t=z.top;return [z.id,z.type,z.x,z.y,z.rx,z.ry,z.baseX,z.baseY,t?.x,t?.y,t?.rx,t?.ry].join(',');}
function layoutKey(s,obs=obstacles(s)){
 const {x0,y0,x1,y1}=World.accessTravel(s);
 let k=obs.map(shapeKey).join(';')+'|'+(s.world?.regions||[]).join(',')+'|'+World.iceState(s).stage+'|'+[x0,y0,x1,y1].join(',');
 if(Array.isArray(s.world?.adminClosedAreas)&&s.world.adminClosedAreas.length)k+='|'+s.world.adminClosedAreas.join(',');
 if(World.streamPreviewOpen(s))k+='|'+s.layoutRevision+':'+(World.streamClosed(s)?World.streamSpread(s):World.streamIceEntry(s)?'ice':'open');
 for(const f of s.shelters?.facilities||[])k+='|'+f.id+','+f.kind+','+f.level+','+f.x+','+f.y+','+!!f.flip;
 return k;
}
const EDGE_POINTS=4096,EDGE_LIMIT=36000;
// Fixed waypoints meet the same obstacles on later routes. The crowd and caller's temporary bounds
// are still checked for every candidate; a link can differ by direction when a friend can walk out.
function edgeChecks(s,obs,search,assigned,nodes,stableEnd){
 if(stableEnd<40)return null;
 let saved=edgeMemo.get(s);
 if(!saved){saved=[];edgeMemo.set(s,saved);}
 const {x0,y0,x1,y1}=search.box;
 const pass=LEGACY?1:0,layout=layoutKey(s,obs)+'|'+[x0,y0,x1,y1].join(',');
 let cache=saved[pass];
 if(!cache||cache.layout!==layout||cache.stream!==search.stream||cache.closed!==search.closed||cache.points.size+stableEnd>=EDGE_POINTS){
  cache={layout,stream:search.stream,closed:search.closed,points:new Map(),profiles:new Map(),edges:new Map()};
  saved[pass]=cache;
 }
 const actor=[search.pad,search.width,search.ice,assigned?.facilityId,assigned?.phase==='moving'].join(':');
 if(!cache.profiles.has(actor))cache.profiles.set(actor,cache.profiles.size);
 const base=cache.profiles.get(actor)*EDGE_POINTS*EDGE_POINTS;
 const points=[];
 for(let i=2;i<stableEnd;i++){
  const q=nodes[i],key=q.x+','+q.y;
  if(!cache.points.has(key))cache.points.set(key,cache.points.size);
  points[i]=cache.points.get(key);
 }
 return {edges:cache.edges,base,points};
}
function inBounds(q,b){return q.x>b.left&&q.x<b.right&&q.y>b.top&&q.y<b.bottom;}
function avoidsBounds(a,b,bounds){
 return !bounds?.some(box=>{
  if(inBounds(a,box))return inBounds(b,box); // A loaded or moved friend can walk out of the art.
  const span=(start,end,lo,hi)=>{
   if(start===end)return start>lo&&start<hi?[-Infinity,Infinity]:[Infinity,-Infinity];
   const u=(lo-start)/(end-start),v=(hi-start)/(end-start);
   return [Math.min(u,v),Math.max(u,v)];
  };
  const [l,r]=span(a.x,b.x,box.left,box.right),[t,d]=span(a.y,b.y,box.top,box.bottom);
  return Math.max(l,t,0)<Math.min(r,d,1);
 });
}
function route(s,start,end,id,avoidFriends=false,bounds){
 const bank=floodRouteBank(s,start,end,true);
 if(bank===false||avoidFriends&&stonesTaken(s,start,end,id))return null;
 let memo=null,key=null;if(!bounds&&!avoidFriends&&start&&end&&s&&typeof s==='object'){const p=id&&s.individuals?.find(x=>x.id===id);key=(LEGACY?'L':'P')+'|'+(p?diameter(p)+'|'+shoulder(p)+'|'+(p.shelter?.facilityId||'')+'|'+(p.shelter?.phase==='moving'):'-')+'|'+iceAccess(s,id)+'|'+start.x+','+start.y+'|'+end.x+','+end.y;
  const lk=layoutKey(s);memo=routeMemo.get(s);if(!memo||memo.lk!==lk){memo={lk,map:new Map()};routeMemo.set(s,memo);}if(memo.map.has(key)){const r=memo.map.get(key);return r&&r.map(q=>({...q}));}}
 let out=routeOnce(s,start,end,id,avoidFriends,bounds,bank);if(!out&&!LEGACY){LEGACY=true;try{out=routeOnce(s,start,end,id,avoidFriends,bounds,bank);}finally{LEGACY=false;}}
 if(memo){if(memo.map.size>4000)memo.map.clear();memo.map.set(key,out&&out.map(q=>({x:q.x,y:q.y})));}return out;
}
function routeOnce(s,start,end,id,avoidFriends,bounds,bank){
 if(!end||bounds?.some(box=>inBounds(end,box)))return null;
 const obs=obstacles(s),friend=s.individuals.find(p=>p.id===id),actor=avoidFriends&&friend;
 // No detour can enter another friend's footprint. Still let a friend that starts
 // in contact with them use the same overlap escape checks as every other route.
 if(actor&&s.individuals.some(p=>{
  if(!p.active||p.id===id)return false;
  const r=.4*(diameter(actor)+diameter(p));
  return distance(p,end)<r-2e-8&&distance(p,start)>r;
 }))return null;
 const stream=activeStream(s);
 const size=friend?diameter(friend)*.55:0,width=shoulder(friend);
 const footprints=obs.map(z=>{const extra=size&&STONES.includes(z.type||z.id)?size:0;return {rx:z.rx+extra,ry:z.ry+extra*.2,span:baseSpan(z)};});
 const search={pad:size,width,rooms:roomBases(s,friend),footprints,box:World.accessTravel(s),ice:iceAccess(s,id),stream,closed:!!stream&&World.streamClosed(s),walls:Shelter.pathWalls(s,friend?.shelter)};
 const walk=q=>walkable(s,q,id,null,obs,search.pad,true,search);
 const clearDynamic=(a,b)=>avoidsBounds(a,b,bounds)&&(!actor||clearFriends(s,actor,a,b));
 const clear=(a,b)=>clearDynamic(a,b)&&segment(s,a,b,id,obs,search);
 if(!walk(end))return null;if(clear(start,end))return [end];
 const nodes=[{x:start.x,y:start.y},{x:end.x,y:end.y}];
 // A walk onto a sun rock is a destination, never a shortcut across it.
 const tops=width?obs.filter(z=>z.top&&!z.steps):[];
 const usable=q=>(!bank||bank(q))&&walk(q)&&!tops.some(z=>onRaised(z,q));
 const roundSide=(x,y,span,slim=false)=>{
  for(const side of [-1,1]){
   const edge=x+side*(span+width+(slim?.002:.009));
   for(const dy of slim?[0]:[-.017,.014]){
    const q={x:edge,y:y+dy};
    if(usable(q))nodes.push(q);
   }
  }
 };
 if(World.areaOpen(s,'lower')&&Math.min(start.y,end.y)<World.NORTH_PATH.y1){
  for(const q of [[1.10,.07],[null,.33],[null,.71]].map(([x,fraction])=>{
   const y=World.bambooPathY(fraction);
   return {x:x??World.bambooConnectorX(y),y};
  })){
   if(usable(q))nodes.push(q);
  }
 }
 if(stream&&Math.max(start.y,end.y)>=stream.box.y0){
  if(!search.closed)for(const crossing of stream.crossings)for(const q of crossing.nodes)if(usable(q))nodes.push(q);
  // A bend can hide a dry approach from the crossing. Keep a few guide points along its banks.
  for(const polygon of stream.outlines)for(let i=4;i<polygon.length-4;i+=12){
   const p=polygon[i],a=polygon[i-1],b=polygon[i+1],length=Math.max(.001,distance(a,b));
   for(const side of [-1,1]){
    const q={x:p.x-side*(b.y-a.y)*.024/length,y:p.y+side*(b.x-a.x)*.024/length};
    if(usable(q))nodes.push(q);
   }
  }
 }
 // Give the visibility graph corners around open water for trips to and from the far bank.
 const lake=World.LAKE;
 if(Math.max(start.x,end.x)>lake.cx&&World.lakeOpen(s)&&!search.ice){
  for(let k=0;k<16;k++){
   const angle=k*Math.PI/8;
   const q={x:lake.cx+Math.cos(angle)*lake.ru*1.19,y:lake.cy+Math.sin(angle)*lake.rv*1.19};
   if(usable(q))nodes.push(q);
  }
 }
 // Expanded corners around fixed footprints form a small deterministic visibility graph.
 // 1.3.147: once several areas are open the forest holds far more obstacles, and a corner was kept around every one
 // of them. A detour never leaves the way by more than the gap it has to clear, so obstacles further than REACH from
 // the line between start and end are skipped. Routes stay the same; the graph the A* has to ask about gets smaller.
 const toWay=z=>{const dx=end.x-start.x,dy=(end.y-start.y)*ASPECT,len=dx*dx+dy*dy,
  u=len?Math.max(0,Math.min(1,((z.x-start.x)*dx+(z.y-start.y)*ASPECT*dy)/len)):0;
  return distance(z,{x:start.x+u*dx,y:start.y+u*dy/ASPECT});};
 for(const z of obs){
  if(z.type==='reed'&&Math.max(start.x,end.x)<1.25)continue;
  if(toWay(z)>REACH+Math.max(z.rx,z.ry))continue;
  const span=width&&baseSpan(z);
  if(span)roundSide(z.baseX??z.x,z.baseY??z.y,span,z.rx<.08);
  const rx=z.rx+.018,ry=z.ry+(z.type==='reed'?.009:.018);
  const corners=[[-rx,-ry],[rx,-ry],[-rx,ry],[rx,ry]];
  if(z.type!=='reed')corners.push([0,-ry],[0,ry],[-rx,0],[rx,0]);
  for(const [dx,dy]of corners){const p={x:z.x+dx,y:z.y+dy};if(usable(p))nodes.push(p);}
 }
 for(const f of s.shelters?.facilities||[]){const t=Shelter.transform(f);for(const [x,y]of [[15,10],[210+t.extra,10],[15,190],[210+t.extra,190]]){const q={x:(t.x+x)/360,y:(t.y+y)/576};if(usable(q))nodes.push(q);}}
 for(const room of search.rooms)roundSide(room.x,room.y,room.half);
 const fixedEdges=edgeChecks(s,obs,search,friend?.shelter,nodes,nodes.length);
 for(const b of bounds||[])for(const x of [b.left-.012,b.right+.012])for(const y of [b.top-.01,b.bottom+.01]){
  const q={x,y};
  if(usable(q)&&!bounds.some(box=>inBounds(q,box)))nodes.push(q);
 }
 // 0.7.0 (many friends): only friends near the way between start and end get detour points. A friend outside this
 // ellipse cannot block the straight way or any short detour; with dozens of friends this keeps the graph small.
 const near=z=>distance(z,start)+distance(z,end)<=distance(start,end)+DETOUR;
 // and at most the NEAR_FRIENDS closest to the way (a crowd around a busy spot otherwise means hundreds of detour points)
 const toLine=z=>{const dx=end.x-start.x,dy=(end.y-start.y)*ASPECT,len=dx*dx+dy*dy,u=len?Math.max(0,Math.min(1,((z.x-start.x)*dx+(z.y-start.y)*ASPECT*dy)/len)):0;return distance(z,{x:start.x+u*dx,y:start.y+u*dy/ASPECT});};
 const crowd=actor?s.individuals.filter(p=>p.active&&p.id!==id&&near(p)).map(z=>[toLine(z),z]).sort((a,b)=>a[0]-b[0]||a[1].id.localeCompare(b[1].id)).slice(0,NEAR_FRIENDS).map(x=>x[1]).sort((a,b)=>a.id.localeCompare(b.id)):[];
 if(actor)for(const z of crowd){const r=.4*(diameter(actor)+diameter(z))+.014;for(let k=0;k<12;k++){const angle=k*Math.PI/6,q={x:z.x+Math.cos(angle)*r,y:z.y+Math.sin(angle)*r/ASPECT};if(usable(q))nodes.push(q);}}
 function canLink(i,j){
  const a=nodes[i],b=nodes[j],from=fixedEdges?.points[i],to=fixedEdges?.points[j];
  if(from===undefined||to===undefined)return clear(a,b);
  // 1.3.191: 고정 지형에 막힌 줄 이미 아는 선은 친구를 피하는지(더 비싼 쪽)를 재지 않는다. 답은 같다.
  const {edges,base}=fixedEdges,key=base+from*EDGE_POINTS+to;
  const known=edges.get(key);
  if(known===false||!clearDynamic(a,b))return false;
  if(known!==undefined)return known;
  const ok=segment(s,a,b,id,obs,search);
  if(edges.size>=EDGE_LIMIT)edges.clear();
  edges.set(key,ok);
  return ok;
 }
 return shortestWay(nodes,end,canLink);
}
// 0.7.0 (many friends): A* instead of plain Dijkstra. The heuristic is the straight distance to the end (never more than
// the true remaining cost), so the shortest path is the same; far fewer nodes are opened, so far fewer segment checks.
// 1.3.193: 한 점을 펼칠 때마다 남은 모든 점으로 가는 선을 그 자리에서 다 쟀다(긴 길 하나에 4천~9천 번, 한 번에 40~100ms).
// 그 답의 대부분은 쓰이지 않는다. 이제 선은 '후보'로만 적어 두고, 그 점이 다음에 펼칠 차례가 될 때 값이 작은 후보부터 잰다.
// 도착점으로 가는 선만은 예전처럼 바로 잰다(가지치기 기준 cost[1]이 예전과 같은 때에 같은 값이어야 해서).
// 펼치는 순서와 고르는 부모가 예전과 같으므로 나오는 길은 같다(값이 같을 때의 차례까지). canLink는 순서와 무관한 판정이다.
function shortestWay(nodes,end,canLink){
 const n=nodes.length,h=nodes.map(q=>distance(q,end)),cost=new Array(n).fill(Infinity),prev=[],done=new Uint8Array(n);
 // 아직 재지 않은 후보: 점마다 (값, 부모)를 펼친 차례대로. 잰 값 cost[j]보다 작은 것만 남는다.
 // low[j]·at[j]는 그중 가장 작은 값과 그 자리(값이 같으면 먼저 펼친 쪽).
 const pendC=nodes.map(()=>[]),pendI=nodes.map(()=>[]),low=new Array(n).fill(Infinity),at=new Int32Array(n);
 cost[0]=0;
 for(;;){
  let i=-1,best=Infinity,pending=false;
  for(let j=0;j<n;j++){
   if(done[j])continue;
   const wait=low[j]<cost[j],b=wait?low[j]:cost[j];
   if(b===Infinity)continue;
   const f=b+h[j];
   if(i<0||f<best){i=j;best=f;pending=wait;}
  }
  if(i<0)return null;
  if(pending){
   const cs=pendC[i],is=pendI[i],k=at[i],c=cs[k],from=is[k];
   if(canLink(from,i)){cost[i]=c;prev[i]=from;cs.length=0;is.length=0;low[i]=Infinity;}
   else{
    cs.splice(k,1);is.splice(k,1);
    let m=Infinity,w=0;for(let q=0;q<cs.length;q++)if(cs[q]<m){m=cs[q];w=q;}
    low[i]=m;at[i]=w;
   }
   continue;
  }
  if(i===1){const path=[];for(let k=1;k!==0;k=prev[k])path.unshift(nodes[k]);return path;}
  done[i]=1;
  if(n>1){const c=cost[i]+distance(nodes[i],nodes[1]);if(c<cost[1]&&c+h[1]<=cost[1]+1e-9&&canLink(i,1)){cost[1]=c;prev[1]=i;}}
  for(let j=2;j<n;j++)if(!done[j]){
   const c=cost[i]+distance(nodes[i],nodes[j]);
   if(c<cost[j]&&c+h[j]<=cost[1]+1e-9){const cs=pendC[j];cs.push(c);pendI[j].push(i);if(c<low[j]){low[j]=c;at[j]=cs.length-1;}}
  }
 }
}
function placement(s,id,p,correct=true,{meadow=false}={}){
 const pet=s.individuals.find(x=>x.id===id);if(!pet||!pet.active||pet.mounted)return {ok:false,message:'지금은 옮길 수 없어요.'};
 if(!Number.isFinite(p.x)||!Number.isFinite(p.y))return {ok:false,message:'정원 안의 자리를 골라주세요.'};
 const box=meadow?World.accessTravel(s):World.accessWalk(s);
 const facilities=s.shelters?.facilities||[];
 const doors=World.areaContains(s,facilities[0])?[socket(s,'shelter')]:facilities.filter(f=>World.areaContains(s,f)).map(f=>Shelter.entry(f));
 const usable=q=>{
  if(!World.inside(s,q,box)||World.inWater(s,q)&&!World.iceEntry(s))return false;
  const f=Shelter.cover(s,q);let world=s;
  if(f){
   if(!Shelter.fits(f,pet,q)||Shelter.ledger(s,f,id).free<Shelter.units(pet))return false;
   if(s.individuals.some(z=>z.id!==id&&z.active&&(Shelter.overlap(pet,q,z)||z.shelter?.facilityId===f.id&&Shelter.overlap(pet,q,z,z.shelter))))return false;
   world={...s,individuals:s.individuals.map(z=>z.id===id?{...z,shelter:{...z.shelter,facilityId:f.id,phase:'entering'}}:z)};
  }
  if(!walkable(world,q,id)||s.individuals.some(x=>x.active&&x.id!==id&&distance(x,q)<(diameter(pet)+diameter(x))/2))return false;
  // A move within the meadow can use the same ground the friend is already on.
  if(q.y>World.SOUTH_STREAM.end&&pet.y>World.SOUTH_STREAM.end&&route(world,q,pet,id))return true;
  const spring=socket(world,'spring');
  if(q.y>World.SOUTH_STREAM.end&&floodRouteBank(world,q,spring,true)===false)return false;
  return route(world,q,spring,id)&&(!doors.length||doors.some(door=>route(world,q,door,id)));
 };
 if(usable(p))return {ok:true,x:p.x,y:p.y,corrected:false};
 if(correct){for(let r=GU/4;r<=GU+1e-9;r+=GU/4)for(let k=0;k<16;k++){const a=k*Math.PI/8,q={x:p.x+Math.cos(a)*r,y:p.y+Math.sin(a)*r/ASPECT};if(usable(q))return {ok:true,...q,corrected:true};}}
 if(!World.inside(s,p,box))return {ok:false,message:'숲 안쪽의 빈자리를 골라주세요.'};
 if(World.areaOpen(s,'creek')&&World.inStream(s,p)||World.inWater(s,p)&&!World.iceEntry(s))return {ok:false,message:'물 위에는 놓을 수 없어요. 가까운 땅을 골라주세요.'};
 return {ok:false,message:'바위나 친구를 피해 걸어갈 수 있는 자리를 골라주세요.'};
}
function criticalCareDestination(p,destination){
 if(!destination)return false;
 // Use the same threshold as the resource chooser, and only for the actual trip it assigned.
 const task=p.objectTask;
 if(destination===task&&!task.arrived&&!task.complete){
  return task.reason==='water'&&p.B<20||task.kind==='nutrition'&&p.nutrition<20;
 }
 const stroll=p.stroll;
 return destination===stroll&&stroll.arrivedAt==null&&p.B<20&&(stroll.lake==='drink'||!!stroll.puddle);
}
function gait(p,s,destination){
 if(s.weather.wind>=60)return {kind:p.energy<40?'walk':'run',speed:GU*(p.energy<40?1:1.6)};
 if(p.Q>=16)p.wetSlow=true;
 else if(p.Q<12)p.wetSlow=false;
 // 1.1.5 기운: below 15% the friend trudges slower still (0.45), at 80% and over its plain walk is a little brisker (1.15)
 if(p.wetSlow||p.energy<40||p.action==='rest')return {kind:'slow',speed:GU*(p.energy<15?.45:.6)};
 if(criticalCareDestination(p,destination))return {kind:'run',speed:GU*1.6};
 if(p.drinkCycle)return {kind:'hurry',speed:GU*1.3};
 return {kind:'walk',speed:GU*(p.energy>=80?1.15:1)};
}
// 1.1.4 (user: "렉이 조금씩 걸리는데" → "1,2번 ㄱㄱ"): a walking friend used to search its whole way again every second
// (route was ~75% of the engine and one tick could take 0.3 s). The way is now kept on the friend (saved, so a reloaded
// game walks the same) and reused while the destination is the same and the next stretch is still clear; it is searched
// again when that stretch is blocked, the destination changes, the way runs out, or every REPLAN seconds (so a shorter
// way that opened up is still found). A straight clear line to the destination always wins over the kept way.
const REPLAN=8,NOWAY=3;   // a failed search (the slowest kind) is not repeated for NOWAY seconds
function keptPlan(s,p,destination,bounds,ice){const wp=p.walkPlan;if(!wp||!wp.pts||wp.layout!==s.layoutRevision||!!wp.ice!==ice||!!wp.creekIce!==World.streamIceEntry(s)||s.worldTick-wp.at>=REPLAN)return null;
 /* 1.2.19 (user: "우산문제도 pr"): a target that drifts a little every second (the spot next to a friend standing under 엘레판's leaf
    umbrella by the shelter door) missed this cache each time, so the slowest kind of search — one that finds no way — ran every
    second (~60 ms a tick for one friend). A failed search now also covers targets within 0.03 of the one that failed. */
 if(!wp.pts.length)return s.worldTick-wp.at<NOWAY&&Math.abs(wp.fx-p.x)<1e-9&&Math.abs(wp.fy-p.y)<1e-9&&Math.hypot(wp.tx-destination.x,wp.ty-destination.y)<.03?false:null;
 if(wp.shoulder!==shoulder(p))return null;
 if(Math.abs(wp.tx-destination.x)>1e-9||Math.abs(wp.ty-destination.y)>1e-9)return null;
 while(wp.pts.length>1&&distance(p,wp.pts[0])<1e-6)wp.pts.shift();
 const was=LEGACY;LEGACY=!!wp.legacy;try{const obs=obstacles(s),ok=q=>avoidsBounds(p,q,bounds)&&segment(s,p,q,p.id,obs)&&clearFriends(s,p,p,q);
  if(wp.pts.length>1&&ok(destination))return [destination];
   // travel consumes reached waypoints in the stored plan. Iterate a separate path.
   return ok(wp.pts[0])&&(!bounds||wp.pts.every((q,i)=>!i||avoidsBounds(wp.pts[i-1],q,bounds)))?wp.pts.slice():null;}finally{LEGACY=was;}}
function planFor(s,p,destination,replanAfter,bounds){const ice=iceAccess(s,p.id),kept=keptPlan(s,p,destination,bounds,ice);if(kept)return kept;if(kept===false)return null;
 const old=p.walkPlan;
 if(replanAfter&&(!old?.pts?.length||old.shoulder===shoulder(p))&&old?.tx===destination.x&&old.ty===destination.y&&old.layout===s.layoutRevision&&!!old.ice===ice&&!!old.creekIce===World.streamIceEntry(s)&&s.worldTick-old.at<replanAfter)return null;
 const bank=floodRouteBank(s,p,destination,true);let legacy=false,plan=null;
 if(bank!==false&&!stonesTaken(s,p,destination,p.id)){
  plan=routeOnce(s,p,destination,p.id,true,bounds,bank);
  if(!plan&&!LEGACY){LEGACY=true;try{plan=routeOnce(s,p,destination,p.id,true,bounds,bank);legacy=!!plan;}finally{LEGACY=false;}}
 }
 p.walkPlan=plan?{tx:destination.x,ty:destination.y,at:s.worldTick,shoulder:shoulder(p),legacy,pts:plan.map(q=>({x:q.x,y:q.y}))}:{tx:destination.x,ty:destination.y,at:s.worldTick,legacy:false,pts:[],fx:p.x,fy:p.y};
 if(bank===false&&World.streamClosed(s))p.walkPlan.floodBlocked=true;
 p.walkPlan.layout=s.layoutRevision;if(ice)p.walkPlan.ice=true;if(World.streamIceEntry(s))p.walkPlan.creekIce=true;return plan;}
function travel(s,p,destination,replanAfter=0,bounds,pace=1,waypoints){
 if(p.species==='neolbi'&&(p.canopyProgress||0)>0){p.canopyClosing=true;p.canopy=false;return {kind:'idle',path:[{x:p.x,y:p.y}],distance:0,arrived:false};}
 delete p.canopyClosing;
 const plan=waypoints?[...waypoints,destination]:planFor(s,p,destination,replanAfter,bounds);
 const g=gait(p,s,destination),path=[{x:p.x,y:p.y}],speed=g.speed*pace;
 let left=speed;
 if(!plan)return {kind:'idle',path,distance:0,arrived:false,...(World.streamClosed(s)&&p.walkPlan?.floodBlocked?{floodBlocked:true}:{})};
 /* 1.2.9 (user: "길을 막고 있으면 그 자리에서 두세 번 서성이다가 지나가더라"): a corner of the kept way that the friend had already
 walked through was kept as its next point, so the next second it turned back to it and paced to and fro until the way was
 searched again (up to 8 s). A corner it reaches is now dropped from the kept way */
 const wp=waypoints??p.walkPlan?.pts;
 let moved=0;
 for(const q of plan){
  const d=distance(p,q),n=Math.min(d,left);
  if(d){
   const nx=p.x+(q.x-p.x)*n/d,ny=p.y+(q.y-p.y)*n/d,next={x:nx,y:ny};
   if(waypoints&&!segment(s,p,next,p.id)||!clearFriends(s,p,p,next))break;
   p.x=nx;p.y=ny;
  }
  moved+=n;left-=n;path.push({x:p.x,y:p.y});
  if(n>=d-1e-12&&wp&&wp.length>(waypoints?0:1)&&Math.abs(wp[0].x-q.x)<1e-9&&Math.abs(wp[0].y-q.y)<1e-9)wp.shift();
  if(left<=1e-9)break;
 }
 return {kind:moved>1e-8?(pace<1?'slow':g.kind):'idle',path,distance:moved,duration:moved/speed,
  arrived:!waypoints?.length&&distance(p,destination)<.001,destination:{x:destination.x,y:destination.y}};
}
const floodSeparates=(s,from,to)=>floodRouteBank(s,from,to)===false;
// Give one outdoor walker room to step aside before normal pathfinding takes over.
const PASS_SECONDS=4,PASS_COOLDOWN=9;
function leisureGoal(s,p){
 const t=p.stroll,previous=p.lastObject;
 const comingOut=previous?.tick===s.worldTick&&previous.kind==='rest'&&Obj().kindOf(previous.object)==='crevice';

 if(!t||comingOut||p.action!=='wander'||p.objectTask||p.shelterRequest||p.shelter?.phase!=='outside'||p.guideTo||
    p.drinkCycle||p.wetRecovery||p.leafRecovery||p.burden>=40||p.damage>=10||
    t.arrivedAt!=null||t.heat||t.lake||t.puddle||t.perch||t.shelf||t.ice||t.board||
    Object.values(Obj().needs(p,{...p.objectNeeds})).some(Boolean))return null;
 return World.strollGoal(s,t);
}
function travelGoal(s,p){
 if(Shelter.waitingAtDoor(s,p))return null;
 const a=p.shelter,f=Shelter.facility(s,a?.facilityId);
 if(f)return Shelter.doorGoal(f,a,s.worldTick);
 const t=p.objectTask;
 if(t)return t.object!=='shelter'&&!t.arrived?t:null;
 const r=p.stroll;
 return r?.arrivedAt==null&&!r?.board?(r?.windMeadow||r?.bambooVia||r?.archWalk?World.strollGoal(s,r):r):null;
}
function approach(from,to){
 const length=to?distance(from,to):0;
 return length>.002?{x:(to.x-from.x)/length,y:(to.y-from.y)*ASPECT/length,length}:null;
}
function along(from,to,heading){
 return (to.x-from.x)*heading.x+(to.y-from.y)*ASPECT*heading.y;
}
function advanceAlong(from,heading,n){
 return {x:from.x+heading.x*n,y:from.y+heading.y*n/ASPECT};
}
function atPassage(s,p,q){
 const O=Obj();
 return s.patches.some(z=>{
  if(O.kindOf(z.id)!=='crevice')return false;
  const front=O.region(s,z.id),near=a=>Math.abs(a.x-front.x)<.17&&a.y>front.y-.025&&a.y<front.y+.11;
  return near(p)&&near(q);
 })||s.shelters.facilities.some(f=>{
  const door=Shelter.entry(f);
  const near=a=>Math.abs(a.x-door.x)<.24&&a.y>door.y-.085&&a.y<door.y+.145;
  return near(p)&&near(q);
 });
}
function canOpenLane(s,waiter,passer,side,way,clearance){
 const step=approach(waiter,side);
 if(!step)return true;
 const asideSpeed=gait({...waiter},s).speed,passSpeed=gait({...passer},s).speed;
 const relative=t=>{
  const a=advanceAlong(waiter,step,Math.min(step.length,t*asideSpeed));
  const b=advanceAlong(passer,way,Math.min(way.length,t*passSpeed));
  return {x:a.x-b.x,y:a.y-b.y};
 };
 let start=relative(0);
 if(distance(waiter,passer)<clearance)return false;
 // Both sprites animate through the tick. Check the closest approach before and after the first one stops.
 const stops=[Math.min(1,step.length/asideSpeed),Math.min(1,way.length/passSpeed)].sort((a,b)=>a-b);
 for(const time of [...stops,1]){
  const end=relative(time),heading=approach(start,end);
  const t=heading?Math.max(0,Math.min(heading.length,along(start,{x:0,y:0},heading))):0;
  const point=heading?advanceAlong(start,heading,t):start;
  if(distance(point,{x:0,y:0})<clearance+.001)return false;
  start=end;
 }
 return true;
}
function sidePoint(s,waiter,passer,way,clearance,span,obs){
 const stop=Math.min(way.length,span.length+clearance*1.4);
 const laneEnd=advanceAlong(passer,way,stop),canWait=!!leisureGoal(s,passer);
 let afterWait=null;
 for(const side of [1,-1]){
  const sideWay={x:-way.y*side,y:way.x*side};
  for(const step of [clearance+.014,clearance+.040]){
   const q=advanceAlong(waiter,sideWay,step);
   if(distance(q,advanceAlong(passer,way,Math.min(stop,Math.max(0,along(passer,q,way)))))<clearance+.008||
      !walkable(s,q,waiter.id,null,obs)||Shelter.cover(s,q)||onRock(s,q)||
      !segment(s,waiter,q,waiter.id,obs)||!clearFriends(s,waiter,waiter,q))continue;
   if(canOpenLane(s,waiter,passer,q,way,clearance))return {point:q};
   if(canWait&&!afterWait){
    // Two ordinary walkers that meet late can give the moving friend the first beat.
    const oneStep=advanceAlong(waiter,sideWay,Math.min(step,gait({...waiter},s).speed));
    const onLane=Math.min(stop,Math.max(0,along(passer,oneStep,way)));
    if(distance(oneStep,advanceAlong(passer,way,onLane))>=clearance+.008&&
       segment(s,passer,laneEnd,passer.id,obs))afterWait={point:q,waitAt:s.worldTick};
   }
  }
 }
 return afterWait;
}
function preparePassing(s,actors,held,busy){
 // Parked friends may hold for a beat, but the lease cannot survive changed goals, weather or a layout edit.
 const prior=passingMemo.get(s);
 if(actors.length<2||s.weather.wind>=50||s.environment?.storm||!['sun','cloud'].includes(s.weather.kind)){
  if(prior)passingMemo.delete(s);
  return;
 }
 const lake=s.world?.lake;
 const allowed=p=>p.id!==held&&!busy.has(p.id)&&p.id!==lake?.boat?.rider&&!lake?.swim?.ids.includes(p.id)&&
  !p.mounted&&!p.skill&&!p.skillHold&&!p.warmVisit&&!p.hangout?.visit&&
  !(p.firstLife?.phase==='pending'&&!(p.firstLife.retryAt>s.worldTick))&&
  !p.canopyProgress&&!(p.settleUntil>=s.worldTick);
 const candidates=actors.filter(allowed);
 const leisure=candidates.filter(p=>leisureGoal(s,p));
 const recent=new Map([...(prior?.recent||[])].filter(([,until])=>until>s.worldTick));
 if(!leisure.length){
  if(recent.size)passingMemo.set(s,{leases:new Map(),recent});else if(prior)passingMemo.delete(s);
  return;
 }
 const goals=new Map(candidates.map(p=>[p.id,travelGoal(s,p)]));
 const same=(a,b)=>a&&b&&a.x===b.x&&a.y===b.y;
 const leases=new Map(),claimed=new Set();
 for(const [id,r] of prior?.leases||[]){
  const waiter=leisure.find(p=>p.id===id),passer=candidates.find(p=>p.id===r.other);
  if(!waiter||!passer||s.worldTick>=r.until||s.layoutRevision!==r.layout||
     !same(goals.get(id),r.goal)||!same(goals.get(r.other),r.otherGoal)||
     along(r.origin,passer,r.way)>=r.clearance*.35||distance(passer,r.origin)>.25)continue;
  leases.set(id,r);claimed.add(id);claimed.add(r.other);
 }
 let obs;
 const inOrder=leisure.slice().sort((a,b)=>a.id.localeCompare(b.id));
 for(const waiter of inOrder){
  if(claimed.has(waiter.id)||recent.has(waiter.id))continue;
  const goal=goals.get(waiter.id),heading=approach(waiter,goal);
  if(!heading)continue;
  for(const passer of candidates){
   const id=passer.id;
   if(id===waiter.id||claimed.has(id)||recent.has(id))continue;
   const otherGoal=goals.get(id),way=approach(passer,otherGoal),span=approach(passer,waiter);
   const clearance=.4*(diameter(waiter)+diameter(passer));
   if(!way||!span||span.length>clearance+2*GU||way.x*heading.x+way.y*heading.y>-.64)continue;
   const meet=along(passer,waiter,way),back=along(waiter,passer,heading);
   if(meet<=0||back<=0||way.length<meet-clearance*.25||heading.length<back-clearance*.25||
      distance(waiter,advanceAlong(passer,way,meet))>clearance*.94||
      distance(passer,advanceAlong(waiter,heading,back))>clearance*.94||!atPassage(s,waiter,passer))continue;
   obs??=obstacles(s);
   // Walls already separating the two paths leave nothing for the side step to solve.
   if(!segment(s,passer,advanceAlong(passer,way,Math.min(meet,way.length)),passer.id,obs)||
      !segment(s,waiter,advanceAlong(waiter,heading,Math.min(back,heading.length)),waiter.id,obs))continue;
   const side=sidePoint(s,waiter,passer,way,clearance,span,obs);
   if(!side)continue;
   leases.set(waiter.id,{other:id,side:side.point,waitAt:side.waitAt,origin:{x:waiter.x,y:waiter.y},way,goal,otherGoal,clearance,
    until:s.worldTick+PASS_SECONDS,layout:s.layoutRevision});
   claimed.add(waiter.id);claimed.add(id);
   recent.set(waiter.id,s.worldTick+PASS_COOLDOWN);recent.set(id,s.worldTick+PASS_COOLDOWN);
   break;
  }
 }
 if(leases.size||recent.size)passingMemo.set(s,{leases,recent});
 else if(prior)passingMemo.delete(s);
 // Clear the lane before the passer tries its normal step, even on a rotated engine tick.
 for(const [id,r] of leases){
  const index=actors.findIndex(p=>p.id===id),ahead=actors.findIndex(p=>p.id===r.other);
  if(index>ahead)actors.splice(ahead,0,actors.splice(index,1)[0]);
 }
}
function passageStep(s,p,goal){
 const leases=passingMemo.get(s)?.leases;
 if(!leases?.size||!leisureGoal(s,p))return null;
 const r=leases.get(p.id);
 if(r&&r.goal.x===goal.x&&r.goal.y===goal.y){
  if(distance(p,r.side)<.001)return {kind:'idle',distance:0,arrived:false,passageYield:true};
  const move=stepDirectly(s,p,r.side);
  return move&&{...move,kind:'avoid',arrived:false,passageYield:true};
 }
 for(const [id,lease] of leases){
  if(lease.other!==p.id||lease.waitAt!==s.worldTick||lease.otherGoal.x!==goal.x||lease.otherGoal.y!==goal.y)continue;
  const friend=s.individuals.find(q=>q.id===id);
  if(friend?.motion?.tick===s.worldTick&&friend.motion.passageYield&&friend.motion.distance>0)
   return {kind:'idle',distance:0,arrived:false,passageWait:true};
 }
 return null;
}
function canStepDirectly(s,p,to){
 return walkable(s,to,p.id)&&segment(s,p,to,p.id)&&clearFriends(s,p,p,to);
}
function stepDirectly(s,p,to){
 if(!canStepDirectly(s,p,to))return null;
 const from={x:p.x,y:p.y},d=distance(from,to),g=gait(p,s),moved=Math.min(d,g.speed);
 if(!moved)return null;
 p.x+=(to.x-p.x)*moved/d;p.y+=(to.y-p.y)*moved/d;
 return {kind:g.kind,path:[from,{x:p.x,y:p.y}],distance:moved,duration:moved/g.speed,arrived:moved===d};
}
return {diameter,shoulder,stoneClearance,obstacles,context,GU,ASPECT,distance,socket,walkable,segment,route,shortestWay,copyForTick,placement,gait,travel,floodSeparates,preparePassing,passageStep,canStepDirectly,stepDirectly,rockTop,onRock};
});
