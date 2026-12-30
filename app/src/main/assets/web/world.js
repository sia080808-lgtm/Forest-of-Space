(function(root,factory){const api=factory();if(typeof module==='object')module.exports=api;else root.ForestWorld=api;})(globalThis,function(){
'use strict';
const Waterway=typeof module==='object'?require('./waterway.js'):globalThis.ForestWaterway;
// 0.7.0 넓은 숲 (SRS v2.29). The world is the union of the open regions. The original garden keeps its 0..1 coordinates
// (one unit = 360 x 576 world px, as before), so no saved position and no distance rule changes; the forest region adds a
// ring of 0.25 around it (1.5x per side). Later regions (lake to the east, sea to the south, mountain to the west, snow
// field to the north) are added as more rectangles in s.world.regions when they are unlocked.
const REGION_NAMES=Object.freeze({south:'남쪽 숲',lakeshore:'동쪽 호수',forest:'이끼의 숲',north:'북쪽 숲길',meadow:'바람들판',lower:'그늘 대숲'});
const SIGHTING_KINDS=Object.freeze(['dragonfly','pillbug','frog']);
const FIRST_PHOTO='first-ridley-photo',FIRST_PHOTO_END=180;
const HABITAT_SIGHTINGS=Object.freeze({
 [FIRST_PHOTO]:Object.freeze({region:'forest',text:'리들리와 처음 숲을 둘러봤어요.'}),
 'hedgehog-leaf-rest':Object.freeze({region:'south',text:'고슴도치가 낙엽더미 옆에서 몸을 말고 쉬었어요.',hint:'바람이 잔잔한 해질녘, 남쪽 숲에 쌓인 낙엽을 살펴봐요.'}),
 'ant-leaf-carry':Object.freeze({region:null,text:'개미가 낙엽 한 장을 옮기는 모습을 봤어요.',hint:'개미 둥지 근처에 낙엽이 모인 곳을 살펴봐요.'}),
 'shore-bird-bath':Object.freeze({region:'lakeshore',text:'작은 새가 얕은 물가에서 날개를 적셨어요.',hint:'따뜻하고 바람이 약한 아침, 동쪽 호수의 얕은 물가에 가끔 찾아와요.'})
});
// The existing forest and lake define the scrolling map's lateral edges.
// The lake remains a separate unlock within those edges.
const MAP_SIDES=Object.freeze({x0:-.25,x1:3.3});
const REGIONS=Object.freeze({
 forest:Object.freeze({x0:MAP_SIDES.x0,y0:-.25,x1:1.25,y1:1.25}),
 lakeshore:Object.freeze({x0:1.25,y0:-.25,x1:MAP_SIDES.x1,y1:1.25}),
 south:Object.freeze({...MAP_SIDES,y0:1.25,y1:2.53})
});
// Keep the original coordinates for old placements and records along the northern path.
const NORTH_PATH=Object.freeze({...MAP_SIDES,y0:-.83,y1:-.25});
const layout=globalThis.ForestRegionLayout;
const BAMBOO_DEPTH=layout?.depth??3,BAMBOO_ADVANCE=.40;
const BAMBOO_BAND=Object.freeze({...MAP_SIDES,y0:layout?-1.71:-3.43,y1:-.43});
const OLD_BAMBOO_TOP=NORTH_PATH.y0-BAMBOO_DEPTH;
const connectorDepth=NORTH_PATH.y1-BAMBOO_BAND.y1;
const oldConnectorDepth=NORTH_PATH.y1-NORTH_PATH.y0;
function bambooY(y){
 if(y<=NORTH_PATH.y0)return BAMBOO_BAND.y1+(y-NORTH_PATH.y0);
 if(y>=NORTH_PATH.y1)return y;
 return NORTH_PATH.y1+(y-NORTH_PATH.y1)*connectorDepth/oldConnectorDepth;
}
function legacyBambooY(y){
 if(y<=BAMBOO_BAND.y1)return NORTH_PATH.y0+(y-BAMBOO_BAND.y1);
 if(y>=NORTH_PATH.y1)return y;
 return NORTH_PATH.y1+(y-NORTH_PATH.y1)*oldConnectorDepth/connectorDepth;
}
const bambooPathY=fraction=>NORTH_PATH.y1-connectorDepth*fraction;
const BAMBOO_TRAIL=Object.freeze({x:.63,y:-.16});
const BAMBOO_ENTRY=Object.freeze({x:1.53,y:-.70});
function bambooConnectorX(y){
 const t=Math.max(0,Math.min(1,(NORTH_PATH.y1-y)/connectorDepth));
 return BAMBOO_TRAIL.x+(1.585-BAMBOO_TRAIL.x)*t*t*(3-2*t);
}
// The browser preview keeps a separate save. Android enables the same creek after the southern forest opens.
const STREAM_PREVIEW=!globalThis.RidleyNative&&new URLSearchParams(globalThis.location?.search).get('preview')==='southern-stream';
const STREAM_ENABLED=!!globalThis.RidleyNative||!!globalThis.ForestWallpaperWorker||STREAM_PREVIEW;
// Source bounds for the creek paint and its editing handles.
const SOUTH_STREAM=Object.freeze({x:-.72,y:1.91,width:4.50,end:3.02});
const SOUTH_SCROLL_END=SOUTH_STREAM.end+(layout?.depth??2);
const LOWER_SCROLL_END=8.02;
// 바람들판은 시냇물 끝에서 억새밭 끝까지의 띠다. bounds(s)는 걷기·배치·저장 검증이 달려 있어 그대로 두고,
// regionAt에만 띠를 더해 이 구간의 관찰 기록·사진·장면이 '바람들판'으로 잡히게 한다(시냇가와 같은 방식).
const MEADOW_BAND=Object.freeze({...MAP_SIDES,y0:SOUTH_STREAM.end,y1:SOUTH_SCROLL_END});
// Shared edges are for hand planting only. The original bands still govern
// unlocks, region names, seed dispersal and natural stand regeneration.
const MEADOW_EDGE=Object.freeze({...MEADOW_BAND,y1:SOUTH_STREAM.end+.20});
const MOSS_EDGE=Object.freeze({...REGIONS.forest,y0:BAMBOO_BAND.y1,y1:REGIONS.forest.y0+.30});
const ADMIN_AREAS=Object.freeze(['lakeshore','south','creek','meadow','lower']);
const SOUTH_CREEK_BOUNDS=Object.freeze({...REGIONS.south,y1:SOUTH_STREAM.end});
const WIND_MEADOW=Object.freeze({
 approach:Object.freeze({x:1.58,y:layout?3.49:3.88}),
 arch:Object.freeze({x:1.58,y:layout?3.73:4.18}),
 rest:Object.freeze({x:1.60,y:layout?3.992:4.49}),
 lower:Object.freeze({x:1.58,y:5.48}),
 bank:Object.freeze({x:1.58,y:2.79}),
 northBank:Object.freeze({x:1.58,y:2.06}),
 walls:Object.freeze([
  Object.freeze({id:'wind-meadow-wall-left',type:'meadow-wall',x:1.313,y:layout?3.73:4.18,rx:.187,ry:.043}),
  Object.freeze({id:'wind-meadow-wall-right',type:'meadow-wall',x:1.778,y:layout?3.73:4.18,rx:.118,ry:.043})
 ])
});
const MEADOW_RUIN=Object.freeze({id:'wind-meadow-ruin',name:'고성 아치',...WIND_MEADOW.arch});
const MEADOW_RUIN_BOUNDS=Object.freeze({x0:.37,x1:2.78,y0:3.34,y1:layout?4.18:4.74});
const meadowRuinRecord=s=>s.world?.meadowRuin??MEADOW_RUIN;
function meadowRuin(s){
 const ruin=meadowRuinRecord(s);
 return areaOpen(s,'meadow')&&!ruin.stored?ruin:null;
}
function meadowRuinWalls(ruin){
 if(!ruin)return [];
 if(ruin===MEADOW_RUIN)return WIND_MEADOW.walls;
 return WIND_MEADOW.walls.map(w=>({...w,x:ruin.x+(ruin.flip?-1:1)*(w.x-MEADOW_RUIN.x),y:ruin.y}));
}
const meadowRuinFootprint=ruin=>({x0:ruin.x-(ruin.flip?.30:.45),x1:ruin.x+(ruin.flip?.45:.30),y0:ruin.y-.060,y1:ruin.y+.052});
const Fortress=()=>typeof module==='object'?require('./fortress-ruins.js'):globalThis.ForestFortressRuins;
const meadowTreeBounds=Object.freeze({x0:MAP_SIDES.x0+.21,x1:MAP_SIDES.x1-.21,y0:3.03,y1:MEADOW_RUIN_BOUNDS.y1-.10});
function meadowTreeSite(s,p){
 if(!areaOpen(s,'meadow')||!inside(s,p,meadowTreeBounds))return false;
 const dx=Math.abs(p.x-WIND_MEADOW.bank.x),ruins=Fortress();
 return p.y<=3.47&&dx>=.23&&dx<=.69||ruins.treeSites(s).some(host=>ruins.behind(p,host));
}
// Historical coordinates survive temporarily closed or rolled-back regions.
const HISTORY_BOUNDS=Object.freeze({...MAP_SIDES,y0:BAMBOO_BAND.y0,y1:SOUTH_SCROLL_END});
const MEADOW_TRAVEL_BOUNDS=Object.freeze({...MAP_SIDES,y0:NORTH_PATH.y0,y1:SOUTH_SCROLL_END});
const MEADOW_TRAVEL=Object.freeze({x0:MAP_SIDES.x0+.08,x1:MAP_SIDES.x1-.08,y0:NORTH_PATH.y0+.15,y1:SOUTH_SCROLL_END-.09});
const meadowLegs=Object.freeze([WIND_MEADOW.approach,WIND_MEADOW.arch,WIND_MEADOW.rest,WIND_MEADOW.arch,
 WIND_MEADOW.northBank,WIND_MEADOW.lower,WIND_MEADOW.rest]);
const strollGoal=(s,t)=>t?.windMeadow===3&&t.grassStop?.layout===s.layoutRevision?t.grassStop:
 t?.windMeadow===2?meadowRuin(s)??WIND_MEADOW.rest:
 t?.windMeadow===4?meadowRuin(s)??WIND_MEADOW.approach:
 t?.windMeadow?meadowLegs[t.windMeadow-1]:t?.shore??t?.bambooVia??t?.archWalk?.via?.[0]??t;
// 0.9.5 (user: "호수는 확장시켜 놓자"): the shore region now holds the whole lake and the land around it (north, south and
// east shores are walkable), so friends can walk round the water; saves that opened the 0.9.0 shore get the wider area.
// the lake's shape (tools/build-lake-floor.py draws the same formula): water where waterD < 1; walking stops a little
// short of the soft painted edge
const LAKE=Object.freeze({cx:2.25,cy:.56,ru:.74,rv:.46,edge:1.04,east:1.08,scents:3,friends:3,season:3600});
function waterD(x,y){return Math.hypot((x-LAKE.cx)/LAKE.ru,(y-LAKE.cy)/LAKE.rv)+.045*Math.sin(y*11+1.3)+.03*Math.sin(y*23+.4)+.02*Math.sin(x*19+2.1);}
const lakeOpen=s=>!!s?.world?.regions?.includes('lakeshore');
const southOpen=s=>!!s?.world?.regions?.includes('south');
const guidedRegions=s=>s.world?.creekDiscovered!==undefined;
const streamPreviewOpen=s=>southOpen(s)&&(guidedRegions(s)?s.world.creekDiscovered:STREAM_ENABLED);
const southScrollOpen=s=>streamPreviewOpen(s)&&s.world.southScrollPreview===true;
// The administrator mask is separate from discoveries and ownership. Parent areas must be available
// to reach their children. Reopening a parent restores any child that was already open.
function areaOpen(s,id){
 const index=ADMIN_AREAS.indexOf(id);
 if(id==='forest')return true;
 if(id==='north')return areaOpen(s,'lower');
 if(index<0)return false;
 const closed=s.world?.adminClosedAreas;
 if(Array.isArray(closed)&&closed.includes(id)||!areaReady(s,id))return false;
 if(id==='lakeshore')return lakeOpen(s);
 if(id==='south')return southOpen(s);
 if(id==='creek')return streamPreviewOpen(s);
 if(id==='meadow')return southScrollOpen(s);
 return s.world?.lowerScrollPreview===true;
}
function areaReady(s,id){
 if(id==='lower')return true;
 const index=ADMIN_AREAS.indexOf(id);
 return index===0||index>0&&areaOpen(s,ADMIN_AREAS[index-1]);
}
const SOUTH_BEFORE_CREEK_EDGE=1.86;
// The clue stays above the old southern camera limit until the banks open.
const WET_STONE=Object.freeze({x:1.696,y:1.646});
const creekClue=s=>s.firstDay?.trail?.discovery?.brook;
const CREEK_TRAIL=Object.freeze({x:1.76,y:1.71});
const SOUTH_TRAIL=Object.freeze({x:1.36,y:1.44});
const creekDiscoverable=s=>areaOpen(s,'south')&&!s.world?.adminClosedAreas?.includes?.('creek')&&!streamPreviewOpen(s);
const regionTrees=()=>typeof module==='object'?require('./trees.js'):globalThis.ForestTrees;
function openCreek(s){
 if(!creekDiscoverable(s))return false;
 s.world.creekDiscovered=true;
 cache.delete(s.world);
 regionTrees().seedRegion(s,'creek');
 return true;
}
const creekRegionPoint=(s,point)=>southOpen(s)&&s.world.creekDiscovered!==false&&inside(s,point,SOUTH_CREEK_BOUNDS);
const streamKits=s=>s?.world?.streamKits??0;
const streamLayout=s=>streamPreviewOpen(s)?(Array.isArray(s.world.waterway?.points)?s.world.waterway:Waterway.defaultLayout):null;
const streamCrossings=s=>streamLayout(s)?.objects.filter(p=>p.kind==='stepping-stones')??[];
const storedStreamCrossings=s=>s.world?.storedCrossings??[];
function nextStreamCrossing(s){
 const owned=[...streamCrossings(s),...storedStreamCrossings(s)];
 return Waterway.crossingIds.find(id=>!owned.some(p=>p.id===id));
}
const STREAM_WATER=Object.freeze({close:.72,reopen:.46,base:Object.freeze({rise:0,closed:false})});
const STREAM_PASSAGE_LIMIT=4;
const streamWater=s=>s.world?.streamWater??STREAM_WATER.base;
const streamClosed=s=>streamPreviewOpen(s)&&streamWater(s).closed;
function recordStreamPassage(s,crossing){
 if(!crossing)return;
 const passage={tick:s.worldTick,closed:streamClosed(s),point:{x:crossing.x,y:crossing.y}};
 s.world.streamPassages=[...(s.world.streamPassages??[]),passage].slice(-STREAM_PASSAGE_LIMIT);
}
function streamDryState(s){
 return streamClosed(s)?{...s,world:{...s.world,streamWater:STREAM_WATER.base}}:s;
}
function updateStreamWater(s,rain){
 if(!streamPreviewOpen(s))return false;
 const {rise,closed}=streamWater(s);
 const runoff=(rain-.46)/.54;
 const delta=runoff>0&&streamIce(s)<.98?runoff/32:-(1-Math.min(.8,rain))*.018;
 const next=Math.max(0,Math.min(1,rise+delta));
 const blocked=next>=(closed?STREAM_WATER.reopen:STREAM_WATER.close);
 if(next!==rise||blocked!==closed)s.world.streamWater={rise:next,closed:blocked};
 return blocked!==closed;
}
const streamCache=new WeakMap();
function streamGeometry(s){
 const layout=streamLayout(s);if(!layout)return null;
 if(!streamCache.has(layout))streamCache.set(layout,Waterway.geometry(layout));
 return streamCache.get(layout);
}
// Only the first encounter is anchored. In a settled garden a single movable
// stone feeds a purely visual tributary. It never changes the crossing graph.
const BROOK_ID='wet-stone';
const brookBounds=p=>({x0:p.x-.08,y0:p.y-.042,x1:p.x+.08,y1:p.y+.042});
const brookStone=s=>creekClue(s)?.stone??WET_STONE;
const brookOwned=s=>creekClue(s)?.opened!=null&&areaOpen(s,'creek');
const brookMovable=s=>brookOwned(s)&&!creekClue(s).stored;
function storedBrook(s){
 if(!brookOwned(s)||!creekClue(s).stored)return null;
 const {x,y}=brookStone(s);
 return {id:BROOK_ID,name:'젖은 돌',x,y};
}
const validStone=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.x>=.18&&p.x<=2.94&&p.y>=1.33&&p.y<=2.38;
const brookWater=b=>b?.opened!=null?(b.moisture??1):b?.flow!=null?1:0;
// Bends are points *on* the water. Store their position along and across
// the straight route so a moved source retains the shape, even after storage.
const BROOK_SHAPES=Object.freeze({
 natural:Object.freeze({u:.26,v:.68,a:.114,b:-.142}),
 winding:Object.freeze({u:.25,v:.71,a:.224,b:-.248}),
 bow:Object.freeze({u:.32,v:.68,a:-.232,b:-.232}),
 line:Object.freeze({u:.3,v:.7,a:0,b:0})
});
const brookCurve=s=>creekClue(s)?.curve??BROOK_SHAPES.natural;
const bounded=(v,min,max)=>Math.min(max,Math.max(min,v));
function validBrookCurve(c){
 return !!c&&[c.u,c.v,c.a,c.b,c.dx??.24].every(Number.isFinite)&&
  c.u>=.15&&c.u<=.46&&c.v>=.54&&c.v<=.82&&c.v-c.u>=.175&&
  Math.abs(c.a)<=.34&&Math.abs(c.b)<=.34&&(c.dx===undefined||Number.isFinite(c.dx)&&Math.abs(c.dx)<=.44);
}
const defaultMouth=Object.freeze({x:1.936,y:2.407,r:.0415,slope:-.09,curve:BROOK_SHAPES.natural});
const mouths=new WeakMap();
function brookMouth(s,q=brookStone(s),curve=brookCurve(s)){
 const g=streamGeometry(s);
 if(!g?.main.length)return defaultMouth;
 const old=mouths.get(g);
 if(old?.x===q.x&&old.y===q.y&&old.point.curve===curve)return old.point;
 // Existing gardens keep the outlet that was valid at placement.
 const drift=.24+.11*Math.sin((q.x-WET_STONE.x)*3+(q.y-WET_STONE.y)*4);
 const x=bounded(q.x+(curve.dx??drift),.04,3.14);
 const line=g.main;
 let lo=0,hi=line.length-1;
 while(hi-lo>1){const mid=(lo+hi)>>1;if(line[mid].x<x)lo=mid;else hi=mid;}
 const a=line[lo],b=line[hi],u=bounded((x-a.x)/Math.max(.0001,b.x-a.x),0,1);
 const point={x:a.x+u*(b.x-a.x),y:a.y+u*(b.y-a.y),r:a.r+u*(b.r-a.r),
  slope:bounded((b.y-a.y)/Math.max(.0001,b.x-a.x),-.5,.5),curve};
 mouths.set(g,{x:q.x,y:q.y,point});
 return point;
}
const brookSpan=(q,m)=>bounded((m.y-q.y)*1.6,.24,1.38);
function dragBrook(s,q,c,index,p){
 if(index===2){
  const next={...c,dx:bounded(p.x-q.x,Math.max(-.44,.04-q.x),Math.min(.44,3.14-q.x))};
  return brookMouth(s,q,next).y>=q.y+.16?next:c;
 }
 const m=brookMouth(s,q,c),t=(p.y-q.y)/(m.y-q.y);
 const u=index===0?bounded(t,.15,Math.min(.46,c.v-.18)):bounded(t,Math.max(.54,c.u+.18),.82);
 const offset=(p.x-q.x-(m.x-q.x)*u)/brookSpan(q,m);
 const bend=Math.abs(offset)<.013?0:bounded(offset,-.34,.34);
 return index===0?{...c,u,a:bend}:{...c,v:u,b:bend};
}
// Natural cubic spline through both handles. Each span is a cubic Bézier
// with matching derivatives at the shared knots. Ease only the submerged
// tip into the tangent of the receiving stream.
function brookPath(m,q){
 const {u,v,a,b}=m.curve??BROOK_SHAPES.natural,L=brookSpan(q,m),dx=m.x-q.x;
 const t=[0,u,v,1],x=[q.x,bounded(q.x+dx*u+a*L,-.1,3.18),bounded(q.x+dx*v+b*L,-.1,3.18),m.x];
 const h=[u,v-u,1-v],s=h.map((d,i)=>(x[i+1]-x[i])/d);
 const A=2*v,B=v-u,C=2*(1-u),r=6*(s[1]-s[0]),k=6*(s[2]-s[1]);
 const d2=[0,(C*r-B*k)/(A*C-B*B),(A*k-B*r)/(A*C-B*B),0];
 const slopes=h.map((h,i)=>s[i]-h*(2*d2[i]+d2[i+1])/6);
 slopes.push(s[2]+h[2]*(d2[2]+2*d2[3])/6);
 const gap=m.y-q.y,tip=Math.min(.14,Math.max(.06,m.r*1.65/Math.max(.16,gap)));
 const at=t0=>{
  const i=t0<u?0:t0<v?1:2,f=(t0-t[i])/h[i],g=1-f;
  return x[i]*g+x[i+1]*f+f*g*((slopes[i]-s[i])*g+(s[i]-slopes[i+1])*f)*h[i];
 };
 const end=1-tip,start=at(end),rate=(start-at(end-.00001))/.00001*tip;
 const tail=tip*L*.76;
 return t0=>{
  if(t0<=0)return q;
  if(t0>=1)return m;
  if(t0<end)return {x:bounded(at(t0),-.17,3.24),y:q.y+gap*t0};
  const f=(t0-end)/tip,g=1-f,e=f*f*(3-2*f);
  return {x:start+(m.x-start)*e+f*g*(rate*g-tail*f),
   y:m.y-gap*tip*g*g*(1+f)-(m.slope??0)*tail*f*f*g};
 };
}
function brookPoint(t,mouth=defaultMouth,q=WET_STONE){return brookPath(mouth,q)(t);}
function brookX(y,mouth=defaultMouth,q=WET_STONE){
 if(y<=q.y)return q.x;
 if(y>=mouth.y)return mouth.x;
 const at=brookPath(mouth,q),v=(y-q.y)/(mouth.y-q.y);
 if(v<.86)return at(v).x;
 let lo=.86,hi=1;
 for(let i=0;i<12;i++){
  const mid=(lo+hi)*.5;
  if(at(mid).y<y)lo=mid;else hi=mid;
 }
 return at((lo+hi)*.5).x;
}
function inStream(s,p){const g=streamGeometry(s);return !!g&&Waterway.contains(g,p);}
const streamBanks=new WeakMap();
const streamSpread=s=>Math.round(streamWater(s).rise*16)/16;
function streamFloodGeometry(g,spread){
 let levels=streamBanks.get(g);
 if(!levels)streamBanks.set(g,levels=new Map());
 if(!levels.has(spread))levels.set(spread,{...g,...Waterway.bankGeometry(g.main,1+.20*spread)});
 return levels.get(spread);
}
function southBank(s,q){
 const g=streamGeometry(s);
 if(!g)return q.y>=MEADOW_BAND.y0;
 if(q.y>g.box.y1)return true;
 const bank=g.outlines[0];
 // Outermost intersection, including bends that double back.
 for(let i=0;i<bank.length;i++){
  const a=bank[i],b=bank[(i+1)%bank.length];
  if((a.x>q.x)!==(b.x>q.x)&&q.y<=a.y+(q.x-a.x)*(b.y-a.y)/(b.x-a.x))return false;
 }
 return true;
}
function streamWaterline(s){
 const g=streamGeometry(s),spread=streamSpread(s);
 return g&&spread?streamFloodGeometry(g,spread):g;
}
function streamRouteGeometry(s){return streamClosed(s)?streamWaterline(s):streamGeometry(s);}
function streamFlooded(s,p){
 const g=streamRouteGeometry(s);
 return !!g&&Waterway.contains(g,p);
}
function streamStep(s,p){const g=streamGeometry(s);return !streamClosed(s)&&!!g&&Waterway.onStep(g,p);}
function streamCovers(s,box){const g=streamGeometry(s);return !!g&&Waterway.covers(g,box);}
const SHELF_IDS=Object.freeze(['stone-shelf','stone-shelf-2','stone-shelf-3']);
const STONE_SHELF=Object.freeze({x:2.63,y:1.38,rise:10});
function stoneShelf(s,id=SHELF_IDS[0]){
 if(!southOpen(s))return null;
 const original=id===SHELF_IDS[0];
 if(!original&&!SHELF_IDS.includes(id))return null;
 const saved=original?s.world.shelf:s.world.shelfCopies?.[id];
 return saved?{x:saved.x,y:saved.y,rise:STONE_SHELF.rise,flip:saved.flip}:original?STONE_SHELF:null;
}
function stoneShelves(s){
 return SHELF_IDS.flatMap(id=>{const shelf=stoneShelf(s,id);return shelf?[{...shelf,id}]:[];});
}
function shelfDrafts(s,positions={}){
 if(!southOpen(s))return [];
 return SHELF_IDS.flatMap(id=>{
  const old=stoneShelf(s,id),draft=positions[id];
  return old||draft?[{rise:STONE_SHELF.rise,...old,...draft,id}]:[];
 });
}
function shelfSeat(shelf,slot){
 return {x:shelf.x+(slot===1?-.117:.117)*(shelf.flip?-1:1),y:shelf.y};
}
// The slab and steps extend farther on one side of the two-seat anchor.
function shelfBounds(shelf){
 return {x0:shelf.x-(shelf.flip?.21:.285),x1:shelf.x+(shelf.flip?.285:.21),y0:shelf.y-.057,y1:shelf.y+.04};
}
const boxesOverlap=(a,b)=>a.x0<b.x1&&b.x0<a.x1&&a.y0<b.y1&&b.y0<a.y1;
function shelfOnLand(s,shelf){
 const box=shelfBounds(shelf);
 if(!inside(s,{x:box.x0,y:box.y0})||!inside(s,{x:box.x1,y:box.y1}))return false;
 if(streamCovers(s,box))return false;
 for(let x=0;x<=10;x++)for(let y=0;y<=3;y++){
  const p={x:box.x0+(box.x1-box.x0)*x/10,y:box.y0+(box.y1-box.y0)*y/3};
  if(inWater(s,p))return false;
 }
 return true;
}

const southReady=s=>areaOpen(s,'lakeshore')&&!southOpen(s)&&s.worldTick-(s.environment?.calendar?.start??0)>=2*LAKE.season;
// The three shoreline waves can only reduce the ellipse distance by 0.095.
const WATER_BOUND=LAKE.edge+.096;
function mayCrossWater(s,left,top,right,bottom){
 const margin=1e-9,x=LAKE.ru*WATER_BOUND+margin,y=LAKE.rv*WATER_BOUND+margin;
 return right>=LAKE.cx-x&&left<=LAKE.cx+x&&bottom>=LAKE.cy-y&&top<=LAKE.cy+y&&lakeOpen(s);
}
function inWater(s,p){
 return p.x>1.25&&Math.abs(p.x-LAKE.cx)<LAKE.ru*WATER_BOUND&&Math.abs(p.y-LAKE.cy)<LAKE.rv*WATER_BOUND&&lakeOpen(s)&&waterD(p.x,p.y)<LAKE.edge;
}
const GARDEN=Object.freeze({x0:0,y0:0,x1:1,y1:1});
function init(s){if(!s)return s;s.world??={version:1,regions:['forest']};if(!Array.isArray(s.world.regions)||!s.world.regions.length)s.world.regions=['forest'];initShoreReeds(s);return s;}
// bounding box of every open region (a missing world record means a save from before 0.7.0: the forest is open)
// cached per world record (not saved: a WeakMap); a changed region list rebuilds it
const cache=new WeakMap();
function bounds(s){const w=s?.world,c=w&&cache.get(w);if(c&&c.ids===w.regions&&c.n===w.regions.length)return c.b;const b=boundsSlow(s);if(w&&Array.isArray(w.regions))cache.set(w,{ids:w.regions,n:w.regions.length,b,walk:null});return b;}
function boundsSlow(s){
 const ids=s?.world?.regions?.length?s.world.regions:['forest'];
 let b=null;
 for(const id of ids){
  const r=REGIONS[id];if(!r)continue;
  b=b?{x0:Math.min(b.x0,r.x0),y0:Math.min(b.y0,r.y0),x1:Math.max(b.x1,r.x1),y1:Math.max(b.y1,r.y1)}:{...r};
 }
 if(b){b.x0=Math.max(b.x0,MAP_SIDES.x0);b.x1=Math.min(b.x1,MAP_SIDES.x1);}
 if(southOpen(s))b.y0=NORTH_PATH.y0;
 if(streamPreviewOpen(s))b.y1=SOUTH_STREAM.end;
 else if(southOpen(s)&&s.world.creekDiscovered===false)b.y1=SOUTH_BEFORE_CREEK_EDGE;
 return b||{...REGIONS.forest};
}
// the world rectangle shrunk by the same margins the 0..1 garden used to have against its own edges (l, t, r, b)
function inner(s,l,t,r,bm){const b=bounds(s);return {x0:b.x0+l,y0:b.y0+t,x1:b.x1-r,y1:b.y1-bm};}
// walkable ground: 0.08 from the sides, 0.15 from the top and 0.09 from the bottom (the garden's old .08~.92 / .15~.91)
const walk=s=>{const c=s?.world&&cache.get(s.world);if(c&&c.ids===s.world.regions&&c.n===s.world.regions.length&&c.walk)return c.walk;const r=inner(s,.08,.15,.08,.09);const c2=s?.world&&cache.get(s.world);if(c2)c2.walk=r;return r;};
// Travel has a wider envelope than the editable garden. Owned-area bounds also validate saves while masked.
const bambooBounds=(base,margin=0)=>({...base,x1:BAMBOO_BAND.x1-margin,y0:BAMBOO_BAND.y0+(margin ? .15 : 0)});
function decorBounds(s,point){
 const base=bounds(s);
 return s.world?.lowerScrollPreview&&point?.y<NORTH_PATH.y1?bambooBounds(base):base;
}
function decorInner(s,point,left,top,right,bottom){
 const b=decorBounds(s,point);
 return {x0:b.x0+left,y0:b.y0+top,x1:b.x1-right,y1:b.y1-bottom};
}
const travelBounds=s=>{
 const base=southScrollOpen(s)?MEADOW_TRAVEL_BOUNDS:bounds(s);
 return s.world?.lowerScrollPreview===true?bambooBounds(base):base;
};
const travel=s=>{
 const base=southScrollOpen(s)?MEADOW_TRAVEL:walk(s);
 return s.world?.lowerScrollPreview===true?bambooBounds(base,.08):base;
};
const LAKE_ACCESS=Object.freeze({...REGIONS.forest,x1:MAP_SIDES.x1});
const SOUTH_ACCESS=Object.freeze({...MAP_SIDES,y0:NORTH_PATH.y0,y1:SOUTH_BEFORE_CREEK_EDGE});
const CREEK_ACCESS=Object.freeze({...SOUTH_CREEK_BOUNDS,y0:NORTH_PATH.y0});
const trimAccess=b=>Object.freeze({x0:b.x0+.08,x1:b.x1-.08,y0:b.y0+.15,y1:b.y1-.09});
const WALK_ACCESS=new Map([REGIONS.forest,LAKE_ACCESS,SOUTH_ACCESS,CREEK_ACCESS].map(b=>[b,trimAccess(b)]));
const areaMasked=s=>Array.isArray(s.world?.adminClosedAreas)&&s.world.adminClosedAreas.length>0;
const withOwnedAreas=s=>areaMasked(s)?{...s,world:{...s.world,adminClosedAreas:undefined}}:s;
function ownedGroundAccess(s){
 if(!areaMasked(s))return bounds(s);
 if(areaOpen(s,'creek'))return CREEK_ACCESS;
 if(areaOpen(s,'south'))return SOUTH_ACCESS;
 if(areaOpen(s,'lakeshore'))return LAKE_ACCESS;
 return REGIONS.forest;
}
// Store and validate existing north-side placements in the owned bounds, but only
// expose the northern path to the camera and navigation when the grove is open.
const northLimits=new WeakMap();
function limitNorth(s,box,edge){
 if(box.y0>=edge||areaOpen(s,'north'))return box;
 let limited=northLimits.get(box);
 if(!limited){limited={...box,y0:edge};northLimits.set(box,limited);}
 return limited;
}
const northEdge=NORTH_PATH.y1,northWalkEdge=REGIONS.forest.y0+.15;
const accessGroundBounds=s=>limitNorth(s,ownedGroundAccess(s),northEdge);
const accessTravelBounds=s=>{
 if(!areaMasked(s))return limitNorth(s,travelBounds(s),northEdge);
 const base=areaOpen(s,'meadow')?MEADOW_TRAVEL_BOUNDS:ownedGroundAccess(s);
 return areaOpen(s,'lower')?bambooBounds(base):limitNorth(s,base,northEdge);
};
const accessWalk=s=>limitNorth(s,areaMasked(s)?WALK_ACCESS.get(ownedGroundAccess(s)):walk(s),northWalkEdge);
const accessTravel=s=>{
 if(!areaMasked(s))return limitNorth(s,travel(s),northWalkEdge);
 const base=areaOpen(s,'meadow')?MEADOW_TRAVEL:accessWalk(s);
 return areaOpen(s,'lower')?bambooBounds(base,.08):limitNorth(s,base,northWalkEdge);
};
// The north expansion widens the camera envelope without opening the lake to the east.
const travelSite=(s,p)=>!areaOpen(s,'lower')||p.y<NORTH_PATH.y1||areaOpen(s,'lakeshore')||
  p.x<=REGIONS.forest.x1-.08||p.y>=REGIONS.south.y0&&areaOpen(s,'south');
const viewBounds=accessTravelBounds;
function areaContains(s,p){
 if(!p)return true;
 if(p.y<northEdge&&!areaOpen(s,'north'))return false;
 if(!areaMasked(s))return true;
 const owned=travelBounds(s),open=accessTravelBounds(s);
 const hiddenLake=areaOpen(s,'lower')&&lakeOpen(s)&&!areaOpen(s,'lakeshore')&&
  p.y>=NORTH_PATH.y1&&p.y<REGIONS.south.y0&&p.x>REGIONS.forest.x1;
 return !hiddenLake&&(open.x1>=owned.x1||p.x<=open.x1)&&(open.y1>=owned.y1||p.y<=open.y1)&&(open.y0<=owned.y0||p.y>=open.y0);
}
function inside(s,p,box=walk(s)){return Number.isFinite(p?.x)&&Number.isFinite(p?.y)&&p.x>=box.x0&&p.x<=box.x1&&p.y>=box.y0&&p.y<=box.y1;}
function regionAt(s,point){
 if(s.world?.creekDiscovered===false&&point?.y>SOUTH_BEFORE_CREEK_EDGE)return;
 if(s.world?.lowerScrollPreview===true&&inside(s,point,BAMBOO_BAND))return 'lower';
 if((southOpen(s)||s.world?.lowerScrollPreview===true)&&point?.y<NORTH_PATH.y1&&inside(s,point,NORTH_PATH))return 'north';
 if(streamPreviewOpen(s)&&point?.y>REGIONS.south.y1&&inside(s,point,bounds(s)))return 'south';
 if(southScrollOpen(s)&&inside(s,point,MEADOW_BAND))return 'meadow';
 return Object.keys(REGIONS).reverse().find(id=>s?.world?.regions?.includes(id)&&inside(s,point,REGIONS[id]));
}
// Fern roots are passable. Their spent fronds feed the local compost supply.
const BAMBOO_FERN_IDS=Object.freeze(Array.from({length:64},(_,i)=>'bamboo-fern-'+(i+1)));
const FERN_YOUNG=1200,FERN_MATURE=3600;
const FERN_DAY=1200,FERN_SPACING=.064,FERN_TRAIL_CLEARANCE=.25;
const FERN_STAGE_NAMES=Object.freeze(['새순','어린 포기','다 자란 포기','시드는 포기','뿌리 회복 중','겨울눈']);
const bambooFernId=id=>BAMBOO_FERN_IDS.includes(id);
const fernSlot=id=>Number(id.slice('bamboo-fern-'.length));
// Both woods use game seconds. The ID staggers each crown without touching RNG.
const dryAt=key=>FERN_MATURE+5*FERN_DAY+key*997%(2*FERN_DAY+1);
const drySpan=key=>FERN_DAY+((key-1)*647%(FERN_DAY+1));
const fernDryAge=p=>dryAt(fernSlot(p.id));
const fernDrySpan=p=>drySpan(fernSlot(p.id));
function fernWeather(s){
 const E=typeof module==='object'?require('./environment.js'):globalThis.ForestEnvironment;
 const rain=E.precipitation(s,'rain')>.05;
 const dry=!rain&&s.environment.dryActiveSeconds>=480&&s.weather.kind==='sun'&&s.climate.H<50;
 return {wet:rain&&s.worldTick%2===0,hot:dry&&s.worldTick%3===0};
}
function fernLife(key,age,winter=false){
 const end=dryAt(key),span=drySpan(key);
 if(age>=end+span)age=(age+FERN_DAY)%(end+span+FERN_DAY)-FERN_DAY;
 const stage=winter?5:age<0?4:age<FERN_YOUNG?0:age<FERN_MATURE?1:age<end?2:3;
 return {age,stage,untilRest:end+span-age,growth:winter?0:Math.max(0,Math.min(1,age/FERN_MATURE)),
  dry:winter?1:stage===3?(age-end)/span:0};
}
const fernAge=p=>p.growthAge??FERN_MATURE;
const fernStage=p=>{
 if(p.winterRest)return 5;
 if(p.rest)return 4;
 const age=fernAge(p);
 return age>=fernDryAge(p)?3:age>=FERN_MATURE?2:age>=FERN_YOUNG?1:0;
};
const fernDryProgress=p=>Math.max(0,Math.min(1,(fernAge(p)-fernDryAge(p))/fernDrySpan(p)));
const FERN_GRAZE_MAX=.36,FERN_GRAZE_RECOVERY=480,FERN_FORAGE_DELAY=2*FERN_DAY;
const fernGraze=(s,p)=>p.regrowAt!==undefined?p.grazed:
 Math.max(0,(p.grazed??0)-Math.max(0,s.worldTick-(p.grazedAt??s.worldTick))/FERN_GRAZE_RECOVERY);
function fernResprout(p){
 delete p.rest;delete p.winterRest;
 p.growthAge=0;
 delete p.grazed;delete p.grazedAt;delete p.regrowAt;
}
function takeFernLeaves(s,p,amount){
 if(!p||p.stored||p.dormant||fernStage(p)!==2)return 0;
 const previous=fernGraze(s,p),bite=Math.max(0,Math.min(amount,FERN_GRAZE_MAX-previous));
 if(bite>0){
  p.grazed=previous+bite;p.grazedAt=s.worldTick;
  p.regrowAt??=s.worldTick+FERN_FORAGE_DELAY;
 }
 return bite;
}
const bambooFerns=s=>s.world?.bambooFerns??[];
function bambooFernGrowth(s,getFootprints,weather=fernWeather(s),onWilt){
 if(!areaOpen(s,'lower'))return;
 const records=bambooFerns(s);
 const winter=seasonAt(s).i===3;
 let footprints;
 for(const fern of records){
  if(fern.stored||fern.dormant||fern.regrowAt!==undefined)continue;
  if(winter){
   if(fernStage(fern)===3)onWilt?.(s,fern);
   fern.winterRest=true;continue;
  }
  if(fern.winterRest){
   fernResprout(fern);
   fern.rest=1+fernSlot(fern.id)*137%480;
  }
  if(fern.rest){
   fern.rest-=weather.wet?2:1;
   if(fern.rest<=0)delete fern.rest;
   continue;
  }
  const current=fernAge(fern);
  const age=current+1+Number(current<FERN_MATURE?weather.wet:weather.hot);
  if(age<fernDryAge(fern)+fernDrySpan(fern))fern.growthAge=age;
  else {
   onWilt?.(s,fern);
   // Only wild, untouched crowns disperse spores to a neighbouring site.
   if(!fern.planted){
    footprints??=getFootprints?.()??[];
    Object.assign(fern,fernSporeLanding(s,fern,records,footprints));
   }
   fernResprout(fern);
   fern.rest=FERN_DAY;
  }
 }
}
const bambooFernName=id=>'고사리 '+fernSlot(id);
// Manual transplants can cross habitats. Keep candidate generation and spores local.
const fernGround=(s,p)=>inside(s,p,accessTravel(s))&&areaContains(s,p)&&travelSite(s,p)&&!inWater(s,p);
const bambooFernSite=(s,p)=>areaOpen(s,'lower')&&inside(s,p,accessTravel(s))&&travelSite(s,p)&&
 (p.y<NORTH_PATH.y1||p.y<=.08&&p.x<=REGIONS.forest.x1-.08)&&!inWater(s,p);
const bambooFernCrowded=(point,id,records)=>records.some(p=>p.id!==id&&!p.stored&&!p.dormant&&
 Math.hypot(p.x-point.x,1.6*(p.y-point.y))<FERN_SPACING);
function fernSporeLanding(s,fern,records,footprints){
 const grove=typeof module==='object'?require('./bamboo-grove.js'):globalThis.ForestBambooGrove;
 const heading=fernSlot(fern.id)*2.399963+(fern.x+fern.y)*7;
 for(const distance of [.12,.20]){
  for(let i=0;i<8;i++){
   const angle=heading+i*Math.PI/4;
   const point={x:fern.x+distance*Math.cos(angle),y:fern.y+distance/1.6*Math.sin(angle)};
   const trailX=point.y<BAMBOO_BAND.y1?grove.trailX(point.y):bambooConnectorX(point.y);
   if((point.y<BAMBOO_BAND.y1||Math.abs(point.x-trailX)>=FERN_TRAIL_CLEARANCE)&&bambooFernSite(s,point)&&
      !footprints.some(b=>inside(s,point,b))&&
      !bambooFernCrowded(point,fern.id,records))return point;
  }
 }
 // Retain the same planted slot when no neighboring site accepts a spore.
 return {x:fern.x,y:fern.y};
}
function bambooFernDrafts(s,positions={}){
 const all=bambooFerns(s),records=all.map(fern=>{
  const point=positions[fern.id];
  return !point||fern.stored||fern.dormant?fern:{...fern,x:point.x,y:point.y,flip:point.flip??fern.flip};
 });
 for(const [id,point] of Object.entries(positions)){
  if(bambooFernId(id)&&!all.some(fern=>fern.id===id))
   records.push({id,x:point.x,y:point.y,flip:point.flip??false,growthAge:0});
 }
 return records;
}
function checkBambooFern(s,point,id,records=bambooFerns(s)){
 if(!areaOpen(s,'lower'))throw Error('그늘 대숲을 먼저 열어 주세요.');
 if(!fernGround(s,point)||inStream(s,point)||streamFlooded(s,point))throw Error('열린 숲의 마른 땅에 고사리를 놓아주세요.');
 if(point.flip!==undefined&&typeof point.flip!=='boolean')throw Error('고사리 방향을 확인해 주세요.');
 if(bambooFernCrowded(point,id,records))
  throw Error('고사리 밑동이 겹쳐요. 조금 떨어뜨려 주세요.');
}
function bambooFernPlan(s,positions){
 const ids=Object.keys(positions).filter(bambooFernId);
 if(!ids.length)return bambooFerns(s);
 const records=bambooFernDrafts(s,positions);
 for(const id of ids){
  const fern=records.find(p=>p.id===id);
  if(fern.stored)throw Error('보관함에서 고사리를 먼저 꺼내 주세요.');
  if(fern.dormant)throw Error('새순이 돋은 뒤 고사리를 옮길 수 있어요.');
  checkBambooFern(s,fern,id,records);
  const old=bambooFerns(s).find(r=>r.id===id);
  if(!old||old.x!==fern.x||old.y!==fern.y)fern.planted=true;
 }
 return records;
}
function bambooFernCandidates(s,view){
 if(!areaOpen(s,'lower'))return [];
 const center=bambooFernSite(s,view??{})?view:{x:1.36,y:-.66};
 const points=[{x:center.x,y:center.y}];
 for(let n=1;n<=6;n++)for(let i=0;i<12;i++){
  const a=i*Math.PI/6;
  points.push({x:center.x+Math.cos(a)*n*.105,y:center.y+Math.sin(a)*n*.066});
 }
 return points.filter(p=>bambooFernSite(s,p));
}
function validateBambooFerns(s){
 const records=s.world?.bambooFerns;
 if(records===undefined)return;
 const owned=withOwnedAreas(s);
 if(!Array.isArray(records)||records.length>BAMBOO_FERN_IDS.length||
  new Set(records.map(p=>p?.id)).size!==records.length||records.some(p=>
   !p||!bambooFernId(p.id)||!(p.planted?areaOpen(owned,'lower')&&fernGround(owned,p):bambooFernSite(owned,p))||typeof p.flip!=='boolean'||
   p.growthAge!==undefined&&(!Number.isSafeInteger(p.growthAge)||p.growthAge<0||p.growthAge>=fernDryAge(p)+fernDrySpan(p))||
   p.planted!==undefined&&typeof p.planted!=='boolean'||p.winterRest!==undefined&&p.winterRest!==true||
   p.rest!==undefined&&(!Number.isSafeInteger(p.rest)||p.rest<=0||p.rest>FERN_DAY||p.growthAge!==0)||
   (p.grazed===undefined)!==(p.grazedAt===undefined)||
   p.grazed!==undefined&&(!Number.isFinite(p.grazed)||p.grazed<0||p.grazed>FERN_GRAZE_MAX+1e-9||
    !Number.isSafeInteger(p.grazedAt)||p.grazedAt<0||p.grazedAt>s.worldTick)||
   p.regrowAt!==undefined&&(!Number.isSafeInteger(p.regrowAt)||p.regrowAt<0||
    p.regrowAt>s.worldTick+FERN_FORAGE_DELAY||!(p.grazed>0)||fernStage(p)!==2)||
   p.dormant!==undefined&&(p.dormant!==true||p.stored)||
   p.stored!==undefined&&p.stored!==true))throw Error('고사리 배치 기록을 확인해 주세요.');
}
// Graduated density from the moss forest toward the grove, on both sides of the trail.
const BAMBOO_FERN_PLANTING=[
 [0.40644,-0.47906,false,FERN_YOUNG],
 [2.42166,-0.52851,true,0],
 [0.34993,-0.59645,true,FERN_YOUNG],
 [2.62015,-0.72465,true,0],
 [0.62873,-0.65294,true,FERN_MATURE],
 [2.56759,-0.55494,false,0],
 [0.69204,-0.82358,true,FERN_YOUNG],
 [2.82812,-0.83625,false,0],
 [0.47757,-0.91501,true,FERN_YOUNG],
 [2.37368,-0.94777,false,FERN_MATURE],
 [0.3863,-0.82919,true,FERN_YOUNG],
 [2.67323,-1.00042,false,FERN_MATURE],
 [1.07717,-1.12325,false,0],
 [2.6749,-1.15311,false,FERN_MATURE],
 [0.20175,-1.26442,false,FERN_YOUNG],
 [2.1934,-1.08295,false,FERN_YOUNG],
 [0.8639,-1.22167,false,FERN_MATURE],
 [2.95521,-1.13989,false,FERN_YOUNG],
 [0.81222,-1.09654,false,FERN_MATURE],
 [2.21208,-1.23362,true,0]
];
function nativeFernPlots(){
 return BAMBOO_FERN_PLANTING.map(([x,y,flip,growthAge],i)=>{
  const t=Math.max(0,Math.min(1,(y-NORTH_PATH.y0)/oldConnectorDepth));
  const edgeX=i===2?-.028:i===3?.025:0;
  return {id:BAMBOO_FERN_IDS[44+i],x:x+edgeX,y:y+BAMBOO_ADVANCE*(1-t*t*(3-2*t)),flip,growthAge};
 });
}
// Old saves lack an explicit transplant marker. Preserve purchased plots
// and any root already away from its seed position on the first load.
function restoreFernPlots(s){
 if(!bambooFerns(s).length||s.world.fernClimate)return;
 const plots=nativeFernPlots();
 for(const fern of bambooFerns(s)){
  const origin=plots[fernSlot(fern.id)-45];
  if(fern.planted===undefined)fern.planted=!origin||origin.x!==fern.x||origin.y!==fern.y;
 }
}
function seedBambooFerns(s){
 const owned=withOwnedAreas(s);
 if(!areaOpen(owned,'lower'))return;
 const fresh=!s.world.bambooFernsSeeded&&!bambooFerns(s).length;
 if(!fresh&&s.world.groveInfill)return;
 const records=fresh?nativeFernPlots().map(p=>({...p,planted:false})):bambooFerns(s);
 // Older forests may already have a purchased or divided plant in one of these slots.
 const plots=layout?[[1.80,-.72],[1.37,-1.04],[1.46,-1.24],[1.74,-1.36],[1.24,-1.491],[1.64,-1.528]]:
  [[1.62,-.98],[1.42,-1.24],[1.8,-1.57],[1.67,-1.85],[1.52,-2.59],[1.48,-2.96]];
 plots.forEach(([x,y],i)=>{
  const id=BAMBOO_FERN_IDS[38+i],p={id,x,y,flip:!!(i%2),growthAge:i%3?FERN_MATURE:FERN_YOUNG,planted:false};
  if(!records.some(r=>r.id===id)&&!bambooFernCrowded(p,id,records))records.push(p);
 });
 if(fresh)for(const record of records)checkBambooFern(owned,record,record.id,records);
 s.world.bambooFernsSeeded=true;s.world.groveInfill=true;
 s.world.bambooFerns=records;
}
const BambooFerns=Object.freeze({ids:BAMBOO_FERN_IDS,slot:fernSlot,is:bambooFernId,name:bambooFernName,all:bambooFerns,
 seed:seedBambooFerns,restorePlots:restoreFernPlots,drafts:bambooFernDrafts,plan:bambooFernPlan,check:checkBambooFern,candidates:bambooFernCandidates,
 life:fernLife,weather:fernWeather,stage:fernStage,stageNames:FERN_STAGE_NAMES,grow:bambooFernGrowth,dryAge:fernDryAge,dryProgress:fernDryProgress,
 graze:fernGraze,takeLeaves:takeFernLeaves,resprout:fernResprout,grazeMax:FERN_GRAZE_MAX,forageDelay:FERN_FORAGE_DELAY,
 youngAge:FERN_YOUNG,matureAge:FERN_MATURE,dryDuration:FERN_DAY,drySpan:fernDrySpan});
function rememberObservation(rows,id,tick,point,context){
 const current={tick,point:{x:point.x,y:point.y},...context};
 const previous=rows[id];
 /* 1.3.101: 관리자 시계 되돌리기처럼 시간이 뒤로 가면 '첫 관찰'이 '마지막 관찰'보다 늦어져 저장 검사에 걸렸다.
    둘 중 이른 쪽을 첫 관찰로 둔다. */
 const kept=previous?previous.first??previous:current;
 const first=kept.tick<=tick?kept:current;
 rows[id]={...current,first};
}
function validObservation(row,tick,Env,validPoint){
 const valid=(entry,limit)=>entry&&validPoint(entry.point)&&Number.isSafeInteger(entry.tick)&&entry.tick>=0&&entry.tick<=limit&&
  Object.hasOwn(Env.SEASON_NAMES,entry.season)&&Object.hasOwn(Env.TIME_START,entry.phase)&&Object.hasOwn(Env.NAMES,entry.weather)&&
  Number.isSafeInteger(entry.year)&&entry.year>=1&&[1,2,3].includes(entry.day);
 return valid(row,tick)&&(row.first===undefined||valid(row.first,row.tick));
}
function pillbugCrevice(s){return s.patches.find(p=>p.id===(s.neighbor?.site??'crevice'));}
function pillbugPoint(s){
 if(s.neighbor?.stage!=='visiting')return null;
 const crevice=pillbugCrevice(s);
 return crevice?{x:crevice.x+(crevice.flip?-.04:.04),y:crevice.y+.02}:null;
}
// Visitors still arrive at the established entrance when the southern meadow opens.
function entrance(s){const b=bounds(s);return {x:(b.x0+b.x1)/2,y:(southOpen(s)?REGIONS.lakeshore.y1:b.y1)-.10};}
// 호수 해금 (user: "3번"): once the forest has grown (3 friends in the garden, a whole season since the calendar began)
// the east edge 'smells of water'; each walk that ends near the east edge (x >= 1.08) counts a scent, and after 3 the
// shore opens. The record lives in s.world.lake (absent in older saves: nothing ready yet).
function lakeReady(s){const st=s?.world?.lake;return !!st?.ready&&!lakeOpen(s);}
// 0.9.1 수련 (LK-04, user: "연꽃봉오리들이 서서히 피어나는 구조", "호수에서 랜덤으로 생성", "물 위에 피지 않음?"):
// from the last day of spring through summer a lily may appear every 90 s (30%, at most 7) on open water away from the
// shore and from other lilies; each one grows leaf -> bud -> half open -> full -> sinking -> withered by its own age, so
// lilies at every stage mix. In autumn the ones still flowering sink and wither (staggered); winter's ice clears them.
// Own RNG stream rng.lake; positions and ages are saved.
const LILY=Object.freeze({check:90,chance:.3,max:12,gap:.08,len:3600,stages:Object.freeze([['leaf',400],['bud',900],['half',1300],['full',2500],['sink',2900],['wither',3300]]),fall:Object.freeze([400,800])});
const ORDER=['leaf','bud','half','full','sink','wither'];
function lrnd(s){s.rng.lake??=((s.rng.weather^0x6a09e667)>>>0)||1;let x=s.rng.lake>>>0;x^=x<<13;x^=x>>>17;x^=x<<5;s.rng.lake=x>>>0;return (x>>>0)/4294967296;}
function seasonAt(s){const el=Math.max(0,s.worldTick-(s.environment?.calendar?.start??0)),n=Math.floor(el/LILY.len);return {i:n%4,into:el-n*LILY.len,year:Math.floor(n/4)};}
function lilyStage(s,l){const a=s.worldTick-l.born;let st=null;for(const [n,end] of LILY.stages)if(a<end){st=n;break;}if(!st)return null;
 if(l.fall!=null&&s.worldTick>=l.fall&&ORDER.indexOf(st)<4){const f=s.worldTick-l.fall;return f<LILY.fall[0]?'sink':f<LILY.fall[1]?'wither':null;}return st;}
function lilyStep(s){const st=s.world.lake??={ready:true,scents:LAKE.scents};st.lilies??=[];const c=seasonAt(s);
 if(c.i===3){if(st.lilies.length)st.lilies=[];return;}
 if(c.i===2)for(const l of st.lilies)if(l.fall==null)l.fall=s.worldTick+Math.floor(lrnd(s)*600);
 st.lilies=st.lilies.filter(l=>lilyStage(s,l));
 if(!(c.i===0&&c.into>=2400||c.i===1&&c.into<3000)||s.worldTick<(st.nextLily??0))return;st.nextLily=s.worldTick+LILY.check;
 if(st.lilies.length>=LILY.max||lrnd(s)>=LILY.chance)return;
 for(let k=0;k<10;k++){const x=lakeX(s),y=-.15+lrnd(s)*1.3,d=waterD(x,y);if(d<=.55||d>=.94||st.lilies.some(l=>Math.hypot(l.x-x,(l.y-y)*.62)<LILY.gap))continue;
  st.nextId=(st.nextId||0)+1;st.lilies.push({id:'lily'+st.nextId,x:Math.round(x*1e4)/1e4,y:Math.round(y*1e4)/1e4,born:s.worldTick});return;}}
// 0.9.2 물가 이웃 (LK-05, user: "물가 이웃 ㄱㄱ", "게임에 넣어줘"): checked every 60 s on the open shore, own RNG rng.lake.
//  spring: frog eggs near the shore -> tadpoles (600 s) -> frogs (1,800 s) that sit on lily leaves or the shore;
//  late spring-autumn: water striders, pond snails (a snail eats a withered lily it reaches);
//  summer: medaka schools, a diving beetle (eats tadpoles now and then), dragonfly nymphs on the reeds -> dragonflies (900 s),
//  mosquito larvae share the warm shallows with fish and frogs. A few pupate and fly off; dragonflies hunt them in the air.
//  a friend standing near larvae is bothered (mood -0.5/min). Autumn thins them out; winter's ice clears everything.
const LIFE=Object.freeze({check:60,cap:Object.freeze({eggs:2,tadpole:2,frog:3,strider:3,snail:2,medaka:3,beetle:1,nymph:2,dragonfly:3,larva:8,pupa:2,mosquito:1}),hatch:600,grow:1800,emerge:900,bother:.5/60,near:.12});
const LARVA_NURSERIES=[[1.70,.77],[2.85,.37]];
const LARVA_OFFSETS=[[-.018,-.018],[.016,-.015],[-.012,.019],[.021,.021]];
const MOSQUITO=Object.freeze({pupate:360,emerge:120,flight:27,approach:3,settle:2,range:.24,pause:120});
const SCHOOL_SIZE=5,SCHOOL_RESERVE=3,SCHOOL_RECOVERY=480,BENTHOS_CAPACITY=4;
function schoolSize(school){return Math.max(1,Math.min(SCHOOL_SIZE,school.n??SCHOOL_SIZE));}
function waterDistance2(a,b){return (a.x-b.x)**2+((a.y-b.y)*.62)**2;}
function livePad(s,l){const stage=lilyStage(s,l);return stage!==null&&stage!=='wither';}
function schoolCover(s,school){return (s.world.lake.lilies||[]).some(l=>waterDistance2(l,school)<.095**2&&livePad(s,l));}
const LIFE_KINDS=Object.keys(LIFE.cap);
// a random x over the open shore region (the lake art and water reach x 3.3)
function lakeX(s){const x1=Math.min(bounds(s).x1,REGIONS.lakeshore.x1);return 1.3+lrnd(s)*(x1-1.35);}
// points just outside the water all round the lake (fixed shape), for the nearest shore
const RING=(()=>{const r=[];for(let k=0;k<144;k++){const a=k/144*Math.PI*2;let d=.3;while(d<2&&waterD(LAKE.cx+Math.cos(a)*LAKE.ru*d,LAKE.cy+Math.sin(a)*LAKE.rv*d)<1.07)d+=.005;r.push({x:Math.round((LAKE.cx+Math.cos(a)*LAKE.ru*d)*1e4)/1e4,y:Math.round((LAKE.cy+Math.sin(a)*LAKE.rv*d)*1e4)/1e4});}return Object.freeze(r);})();
function nearShore(s,p,usable){const b=bounds(s);let best=null,bd=1e9;for(const q of RING){if(q.x<1.25||q.x>b.x1-.03||q.y<b.y0+.03||q.y>b.y1-.03)continue;const d=Math.hypot(q.x-p.x,q.y-p.y);if(d<bd&&(!usable||usable(q))){bd=d;best=q;}}return best;}
const REED_YOUNG=1200,REED_MATURE=3600,REED_TAKEOFF=6,REED_SHELL_LIFE=120;
const SHORE_REEDS=Object.freeze({
 'reed-7':Object.freeze({x:1.45,y:.415,cell:2,width:63,snowHeight:.75}),
 'reed-8':Object.freeze({x:1.505,y:.358,cell:3,width:43,snowHeight:.65}),
 'reed-9':Object.freeze({x:2.88,y:.202,cell:2,width:73,snowHeight:.81}),
 'reed-10':Object.freeze({x:2.955,y:.248,cell:3,width:40,snowHeight:.53})
});
const REED_LIMIT=20;
const REED_IDS=Object.freeze(Array.from({length:REED_LIMIT},(_,i)=>'reed-'+(i+1))
 .filter(id=>!Object.hasOwn(SHORE_REEDS,id)));
const reedArt=id=>Object.hasOwn(SHORE_REEDS,id)?SHORE_REEDS[id]:undefined;
const reedId=id=>REED_IDS.includes(id)||Object.hasOwn(SHORE_REEDS,id);
const reeds=s=>s.world?.reeds??[];
const storedReeds=s=>s.world?.storedReeds??[];
const reedStage=r=>r.age>=REED_MATURE?2:r.age>=REED_YOUNG?1:0;
const reedName=id=>'갈대 군락 '+id.slice(5);
const reedAt=(s,id)=>reeds(s).find(r=>r.id===id);
const matureReeds=s=>reeds(s).filter(r=>reedStage(r)===2&&lakeReedSpot(s,r));
const sameReedSpot=(a,b)=>!!b&&a.x===b.x&&a.y===b.y;
const originalReedSpot=r=>sameReedSpot(r,reedArt(r.id));
function initShoreReeds(s){
 if(!lakeOpen(s)||s.world.reeds!==undefined&&!Array.isArray(s.world.reeds)||s.world.storedReeds!==undefined&&!Array.isArray(s.world.storedReeds))return;
 const placements=s.world.reeds??=[];
 for(const [id,{x,y}] of Object.entries(SHORE_REEDS))if(!s.world.wildPlants?.cleared?.[id]&&![...placements,...storedReeds(s)].some(r=>r?.id===id))placements.push({id,x,y,age:REED_MATURE});
}
function lakeReedSpot(s,p){
 if(!p||!Number.isFinite(p.x)||!Number.isFinite(p.y)||regionAt(s,p)!=='lakeshore')return false;
 const d=waterD(p.x,p.y);
 return p.x>1.29&&p.x<REGIONS.lakeshore.x1-.06&&p.y>REGIONS.lakeshore.y0+.045&&p.y<REGIONS.lakeshore.y1-.045&&d>=.89&&d<=1.16;
}
const creekReedArea=p=>!!p&&p.y>=REGIONS.south.y0;
function creekReedSpot(s,p){
 const g=streamGeometry(s);
 if(!g||!creekReedArea(p)||!inside(s,p)||!Waterway.contains(g,p))return false;
 const anchor=Waterway.projection(g.main,p);
 const fraction=anchor?.d/(anchor?.r*1.6);
 if(!(fraction>=.56&&fraction<=.90))return false;
 return !g.crossings.some(bridge=>bridge.nodes.some(node=>
  Math.hypot(node.x-p.x,(node.y-p.y)*1.6)<.095));
}
const reedSpot=(s,p)=>creekReedArea(p)?creekReedSpot(s,p):lakeReedSpot(s,p);
const creekReedReady=s=>streamPreviewOpen(s)&&!streamClosed(s)&&streamIce(s)<=.25;
const lakeReedReady=(s,id)=>liquidLake(s)||(id!==undefined&&lakeOpen(s)&&!frozen(s)&&!!reedAt(s,id));
const reedReady=(s,id)=>lakeReedReady(s,id)||creekReedReady(s);
const reedReadyAt=(s,p)=>creekReedArea(p)?creekReedReady(s):liquidLake(s);
// Keep the roots distinct while the blades above them can form one continuous reed bed.
const REED_ROOT_DEPTH=.010;
const reedRadius=r=>{const art=reedArt(r.id);return art?art.width*.13/360:.025;};
const reedGap=(a,b)=>((a.x-b.x)/(reedRadius(a)+reedRadius(b)))**2+((a.y-b.y)/(2*REED_ROOT_DEPTH))**2<1;
const reedFootprints=new WeakMap();
function reedRoots(s){
 const planted=s.world?.reeds;
 if(!Array.isArray(planted)||!planted.length)return [];
 let cached=reedFootprints.get(planted);
 if(!cached||cached.count!==planted.length){
  // Creek stems stand in water, clear of every stepping-stone approach.
  const roots=planted.filter(r=>r&&!creekReedArea(r)&&reedId(r.id)&&Number.isFinite(r.x)&&Number.isFinite(r.y))
   .map(r=>({id:r.id,x:r.x,y:r.y,rx:reedRadius(r),ry:REED_ROOT_DEPTH,type:'reed'}));
  cached={count:planted.length,roots};
  reedFootprints.set(planted,cached);
 }
 return cached.roots;
}
function reedFree(p,id,placed){
 const candidate={id,x:p.x,y:p.y};
 return !placed.some(r=>r.id!==id&&reedGap(candidate,r));
}
function reedDrafts(s,positions={},restore){
 const before=reeds(s),next=before.map(r=>{
  const p=positions[r.id];
  if(!p)return r;
  const facing=p.flip===undefined?{}:{flip:p.flip};
  if(sameReedSpot(r,p))return p.flip===undefined?r:{...r,...facing};
  const {shellAt,...record}=r;
  return {...record,x:p.x,y:p.y,...facing};
 });
 for(const [id,p] of Object.entries(positions))if((REED_IDS.includes(id)||restore?.id===id)&&!before.some(r=>r.id===id)&&
  (restore?.id===id||!storedReeds(s).some(r=>r.id===id)))
  next.push({id,x:p.x,y:p.y,age:restore?.id===id?restore.age:0,
   ...(p.flip!==undefined?{flip:p.flip}:restore?.id===id&&restore.flip!==undefined?{flip:restore.flip}:{})});
 return next;
}
function reedPlan(s,positions,restore){
 const next=reedDrafts(s,positions,restore);
 const ids=Object.keys(positions).filter(reedId);
 if(ids.some(id=>!next.some(r=>r.id===id)))throw Error('물가에 있는 갈대 군락을 골라주세요.');
 const edited=next.filter(r=>ids.includes(r.id)&&!sameReedSpot(r,reedAt(s,r.id)));
 if(next.some(r=>r.flip!==undefined&&typeof r.flip!=='boolean'))throw Error('갈대 방향을 확인해 주세요.');
 if(edited.some(r=>creekReedArea(r)&&!creekReedReady(s)))
  throw Error('시냇물이 얼거나 불어나면 갈대를 놓을 수 없어요.');
 if(lakeOpen(s)&&edited.some(r=>!creekReedArea(r)&&!lakeReedReady(s,r.id)))
  throw Error('호수가 녹으면 갈대 군락을 놓을 수 있어요.');
 const misplaced=next.find(r=>!reedSpot(s,r));
 if(misplaced)throw Object.assign(Error(streamPreviewOpen(s)
  ?'호숫가나 시냇가의 얕은 물에 갈대를 심어주세요. 징검다리 양끝을 비워주세요.'
  :'동쪽 호수의 얕은 물가에 갈대를 심어주세요.'),{point:{x:misplaced.x,y:misplaced.y}});
 // Older saves can already have a planted reed beside a painted stand. Check spacing when a stand actually moves.
 const moved=r=>!sameReedSpot(r,reedAt(s,r.id));
 if(next.some((r,i)=>next.slice(i+1).some(q=>reedGap(r,q)&&(moved(r)||moved(q)))))throw Error('갈대 군락 사이에 조금 더 간격을 두세요.');
 return next;
}
const REED_GUIDE_STEP=.008,creekReedBands=new WeakMap();
function creekReedBand(s){
 if(!creekReedReady(s))return [];
 const g=streamGeometry(s),prior=creekReedBands.get(g);
 if(prior)return prior;
 const spots=[];
 for(let i=1;i<g.main.length;i++){
  const a=g.main[i-1],b=g.main[i],dx=b.x-a.x,dy=(b.y-a.y)*1.6,len=Math.hypot(dx,dy);
  if(!len)continue;
  const steps=Math.ceil(len/.010);
  for(let j=0;j<steps;j++){
   const t=j/steps,x=a.x+dx*t,y=a.y+(b.y-a.y)*t,r=(a.r+(b.r-a.r)*t)*1.6;
   for(const lane of [-.84,-.66,.66,.84]){
    const p={x:x-dy/len*r*lane,y:y+dx/len*r*lane/1.6};
    if(creekReedSpot(s,p))spots.push(p);
   }
  }
 }
 creekReedBands.set(g,spots);
 return spots;
}
function reedCandidates(s,point){
 const lake=liquidLake(s)?[.962,1.02,1.077].flatMap(k=>RING.map(q=>({x:LAKE.cx+(q.x-LAKE.cx)*k,y:LAKE.cy+(q.y-LAKE.cy)*k})))
  .filter(p=>lakeReedSpot(s,p)):[];
 const existing=reeds(s);
 return [...lake,...creekReedBand(s)].filter(p=>reedFree(p,undefined,existing))
  .sort((a,b)=>waterDistance2(a,point)-waterDistance2(b,point));
}
let reedBand;
function reedGuide(s,id,placed=reeds(s)){
 const step=REED_GUIDE_STEP,area=REGIONS.lakeshore;
 const ranges=[];
 if(lakeReedReady(s,id)){
  reedBand??=Array.from({length:Math.ceil((area.y1-area.y0)/step)},(_,row)=>{
   const y=area.y0+row*step;
   return Array.from({length:Math.ceil((area.x1-area.x0)/step)},(_,col)=>({x:area.x0+col*step,y,col})).filter(p=>lakeReedSpot(s,p));
  });
  for(const row of reedBand){
   let range,last=-2;
   for(const p of row){
    if(!reedFree(p,id,placed))continue;
    if(p.col!==last+1){range={x:p.x-step/2,y:p.y-step/2,width:0,height:step};ranges.push(range);}
    range.width+=step;last=p.col;
   }
  }
 }
 for(const p of creekReedBand(s))if(reedFree(p,id,placed))
  ranges.push({x:p.x-step/2,y:p.y-step/2,width:step,height:step});
 return ranges;
}
function reedGrow(s){
 const plants=reeds(s);
 if(!plants.length)return;
 const summerGrowth=seasonAt(s).i!==3,lakeGrowth=summerGrowth&&!frozen(s),creekGrowth=summerGrowth&&creekReedReady(s);
 for(const r of plants){
  if((creekReedArea(r)?creekGrowth:lakeGrowth)&&r.age<REED_MATURE)r.age++;
  if(r.shellAt!==undefined&&s.worldTick-r.shellAt>=REED_SHELL_LIFE)delete r.shellAt;
 }
}
function reedStatus(s,r){
 const stage=reedStage(r),name=['새순','어린 갈대','다 자란 갈대'][stage];
 return {stage,name,seconds:Math.max(0,(stage===0?REED_YOUNG:REED_MATURE)-r.age),winter:(creekReedArea(r)?streamIce(s)>.25:frozen(s))||seasonAt(s).i===3};
}
function reedHost(s,o){
 const r=o.reed&&reedAt(s,o.reed);
 return r&&lakeReedSpot(s,r)&&reedStage(r)===2&&sameReedSpot(o,r)?r:null;
}
function reedShell(s,r){
 const age=s.worldTick-r.shellAt;
 return age>=0&&age<REED_SHELL_LIFE?Math.min(1,(REED_SHELL_LIFE-age)/24):0;
}
function leaveReedShells(s,life){
 const t=s.worldTick,time=dayTime(s);
 if(s.environment?.storm||time>=620&&time<1150)return;
 for(const o of life){
  const ready=o.born+REED_TAKEOFF;
  if(o.kind!=='dragonfly'||t<ready||o.rest!==ready||o.tx!=null)continue;
  const host=reedHost(s,o);
  if(host&&dragonfliesVisible(s))host.shellAt=t;
 }
}
const availableReeds=(s,life)=>matureReeds(s).filter(r=>!life.some(o=>o.kind==='nymph'&&waterDistance2(o,r)<.078**2));
function nymphReed(s,life){const roll=lrnd(s),sites=availableReeds(s,life);return sites[Math.floor(roll*sites.length)];}
const FROG_REED_HIDE=Object.freeze({enter:1.4,peek:4.2,leave:6.5,end:8});
const frogUsingReed=(o,t)=>o.reedVisit&&(o.reedVisit.at===undefined||t-o.reedVisit.at<FROG_REED_HIDE.end);
function frogReedHost(s,o){
 const visit=o.reedVisit,r=visit&&reedAt(s,visit.id);
 return r&&lakeReedSpot(s,r)&&reedStage(r)===2&&sameReedSpot(r,visit)?r:null;
}
function frogReedPose(s,o,time,rippleAt){
 const age=time-(o.reedVisit?.at??Infinity),timing=FROG_REED_HIDE;
 if(age<0)return null;
 const r=frogReedHost(s,o);
 if(!r)return null;
 const side=Math.sign(o.x-r.x)||1;
 if(s.settings.reducedMotion||age>=timing.end)return {id:r.id,x:o.x,y:o.y,face:side,alpha:1,brush:0,step:0};
 const ease=x=>x*x*(3-2*x);
 let extend=0,alpha=0,brush=0;
 if(age<timing.enter){
  extend=1-ease(age/timing.enter);alpha=Math.min(1,extend*2.5);
  const t=Math.max(0,(age-.55)/(timing.enter-.55));brush=side*Math.sin(t*Math.PI*2)*(1-t);
 }else if(age>=timing.peek&&age<timing.leave){
  const t=Math.min(1,(age-timing.peek)/.55);extend=.63*ease(t);alpha=Math.min(1,t*1.8);
 }else if(age>=timing.leave){
  const t=(age-timing.leave)/(timing.end-timing.leave);extend=.63+.37*ease(t);alpha=1;
  brush=-side*Math.sin(t*Math.PI*2)*(1-t)*.58;
 }
 const entering=age<timing.enter,step=entering?age:Math.max(0,age-timing.leave);
 const arrival=rippleAt-o.reedVisit.at,pulse=time-rippleAt;
 if(arrival>=timing.enter&&arrival<timing.peek&&pulse>=0&&pulse<1.65){
  const peek=ease(Math.min(1,pulse/.42))*ease(Math.min(1,(1.65-pulse)/.47));
  extend=Math.max(extend,.64*peek);alpha=Math.max(alpha,peek);
 }
 return {id:r.id,x:r.x+(o.x-r.x)*extend,y:r.y+(o.y-r.y)*extend,face:entering?-side:side,alpha,brush,step:Math.floor(step*6)};
}
function validateReeds(s){
 const records=s.world.reeds,stored=s.world.storedReeds;
 if(stored!==undefined&&(!Array.isArray(stored)||!lakeOpen(s)||stored.length>REED_LIMIT||
  (Array.isArray(records)&&records.length+stored.length>REED_LIMIT)||
  new Set(stored.map(r=>r?.id)).size!==stored.length||
  stored.some(r=>!r||!reedId(r.id)||!Number.isSafeInteger(r.age)||r.age<0||r.age>REED_MATURE||
   reedArt(r.id)&&r.age!==REED_MATURE||r.flip!==undefined&&typeof r.flip!=='boolean'||
   !regionAt(s,r)||Array.isArray(records)&&records.some(p=>p?.id===r.id))))
  throw Error('보관한 갈대 군락 기록을 확인해 주세요.');
 if(records!==undefined&&(!Array.isArray(records)||records.length>REED_LIMIT||
  records.some((r,i)=>!r||!reedId(r.id)||!Number.isSafeInteger(r.age)||r.age<0||r.age>REED_MATURE||
   r.flip!==undefined&&typeof r.flip!=='boolean'||
   (reedArt(r.id)&&r.age!==REED_MATURE)||!reedSpot(s,r)||
   r.shellAt!==undefined&&(!Number.isSafeInteger(r.shellAt)||r.shellAt<0||r.shellAt>s.worldTick||reedStage(r)!==2)||
   records.slice(i+1).some(q=>q&&(r.id===q.id||
    !originalReedSpot(r)&&!originalReedSpot(q)&&reedGap(r,q))))))throw Error('갈대 군락 기록을 확인해 주세요.');
 const tagged=s.world?.lake?.life;
 if(Array.isArray(tagged)&&tagged.some(o=>o?.reed!==undefined&&(!reedId(o.reed)||!['nymph','dragonfly'].includes(o.kind))))
  throw Error('갈대의 잠자리 기록을 확인해 주세요.');
 if(Array.isArray(tagged)&&tagged.some(o=>{
  const v=o?.reedVisit;
  return v!==undefined&&(!v||o.kind!=='frog'||!reedId(v.id)||!lakeReedSpot(s,v)||
   (v.at===undefined?o.tx==null:(!Number.isSafeInteger(v.at)||v.at<0||v.at>s.worldTick||o.tx!=null)));
 }))throw Error('갈대의 개구리 기록을 확인해 주세요.');
}
const Reeds=Object.freeze({ids:REED_IDS,limit:REED_LIMIT,is:reedId,art:reedArt,all:reeds,stored:storedReeds,at:reedAt,name:reedName,stage:reedStage,
 mature:matureReeds,ready:reedReady,readyAt:reedReadyAt,creekArea:creekReedArea,drafts:reedDrafts,plan:reedPlan,candidates:reedCandidates,guide:reedGuide,roots:reedRoots,grow:reedGrow,status:reedStatus,
 host:reedHost,shell:reedShell,takeoff:REED_TAKEOFF,frogPose:frogReedPose});
function freeLanding(s,p,free){
 const distance=q=>(q.x-p.x)**2+(q.y-p.y)**2;
 return RING.slice().sort((a,b)=>distance(a)-distance(b)).find(free);
}
function dryLanding(s,p,space){
 const usable=q=>space.walkable(s,q,p.id);
 return freeLanding(s,p,q=>usable(q)&&!s.individuals.some(a=>a!==p&&a.active&&
  space.distance(q,a)<(space.diameter(p)+space.diameter(a))/2))||freeLanding(s,p,usable);
}
function waterSpot(s,lo,hi,away=.06){const L=s.world.lake.life;for(let k=0;k<20;k++){const x=lakeX(s),y=-.15+lrnd(s)*1.3,d=waterD(x,y);if(d>lo&&d<hi&&!L.some(o=>Math.hypot(o.x-x,(o.y-y)*.62)<away))return {x:Math.round(x*1e4)/1e4,y:Math.round(y*1e4)/1e4};}return null;}
function shoreSpot(s){for(let k=0;k<12;k++){const x=lakeX(s),y=-.1+lrnd(s)*1.2,d=waterD(x,y);if(d>1.06&&d<1.14&&x<bounds(s).x1-.05)return {x:Math.round(x*1e4)/1e4,y:Math.round(y*1e4)/1e4};}return null;}
// 1.1.2 (user: "현재 호수 생물들 이동 반경 어케댐" → "2번 ㄱㄱ"): lake life used to stay where it was born and only circled
// a few pixels on screen. Now each one swims (or flies) to a new spot near it, rests a while, and goes again — striders
// and medaka roam the open water, beetles the middle, tadpoles and mosquito larvae the shallows, snails creep along the
// edge (and to a withered lily close by), dragonflies patrol over the shore, frogs now and then swim to another lily pad
// or a bit of shore. Eggs and the nymph on its reed stay put. The choice uses a hash of the creature id and its move
// count, not rng.lake, so the lake's arrivals stay the same as before. Positions are saved (tx/ty/rest/mv).
const SWIM=Object.freeze({strider:{v:.004,r:.5,lo:.4,hi:.95,rest:[4,20]},medaka:{v:.003,r:.45,lo:.3,hi:.92,rest:[2,10]},beetle:{v:.002,r:.3,lo:.3,hi:.85,rest:[6,30]},
 tadpole:{v:.0012,r:.15,lo:.8,hi:.98,rest:[3,15]},larva:{v:.0004,r:.032,lo:.8,hi:.98,rest:[24,65]},snail:{v:.001,r:.08,lo:.9,hi:.995,rest:[30,90],seek:.3},
 dragonfly:{v:.012,r:.6,lo:.75,hi:1.25,rest:[3,12],air:true},frog:{v:.005,r:.35,rest:[90,300]}});
function hrnd(id,k){let h=2166136261;for(const ch of id+'#'+k)h=Math.imul(h^ch.charCodeAt(0),16777619)>>>0;h^=h>>>15;h=Math.imul(h,2246822507)>>>0;h^=h>>>13;return (h>>>0)/4294967296;}
function swimOk(B,m,a,b){const x1=Math.min(B.x1,REGIONS.lakeshore.x1)-.04;for(let i=1;i<=6;i++){const u=i/6,x=a.x+(b.x-a.x)*u,y=a.y+(b.y-a.y)*u,d=waterD(x,y);if(x<1.28||x>x1||y<B.y0+.03||y>B.y1-.03||d>m.hi||(u===1&&d<m.lo))return false;}return true;}
const FROG_REED_WATER={lo:.83,hi:1.17};
function frogReedTarget(s,o,m,limits){
 if(!clearCalm(s)||s.environment?.storm||dayTime(s)>=620||s.worldTick-(o.dive??-Infinity)<24||hrnd(o.id,o.mv+.25)>=.34)return null;
 const frogs=s.world.lake.life.filter(f=>f!==o&&f.kind==='frog');
 let best=null,nearest=m.r**2;
 for(const r of matureReeds(s)){
  if(frogs.some(f=>f.reedVisit?.id===r.id))continue;
  const offset=(reedArt(r.id)?.width??0)>=60?.061:.047;
  for(const side of [-1,1]){
   const q={x:r.x+side*offset,y:r.y},distance=(o.x-q.x)**2+(o.y-q.y)**2;
   if(distance<.022**2||distance>=nearest||!swimOk(limits,FROG_REED_WATER,o,q)||
    frogs.some(f=>waterDistance2(f,q)<.046**2))continue;
   nearest=distance;best={...q,reedVisit:{id:r.id,x:r.x,y:r.y}};
  }
 }
 return best;
}
function swimTarget(s,o,m,limits){const st=s.world.lake,k=o.mv=(o.mv||0)+1;
 if(o.kind==='frog'){
  const reed=frogReedTarget(s,o,m,limits);
  if(reed)return reed;
  const pads=(st.lilies||[]).filter(l=>Math.hypot(l.x-o.x,l.y-o.y)<m.r&&Math.hypot(l.x-o.x,l.y-o.y)>.02&&!st.life.some(f=>f!==o&&f.kind==='frog'&&Math.hypot(f.x-l.x,f.y-l.y)<.02));
  if(pads.length&&hrnd(o.id,k)<.7){const l=pads[Math.floor(hrnd(o.id,k+.5)*pads.length)];return {x:l.x,y:l.y};}
  for(let j=0;j<8;j++){const a=hrnd(o.id,k*9+j)*6.283,r=.05+hrnd(o.id,k*9+j+.3)*m.r,q={x:o.x+Math.cos(a)*r,y:o.y+Math.sin(a)*r*.7},d=waterD(q.x,q.y);if(d>1.06&&d<1.14&&swimOk(limits,{lo:0,hi:1.15},o,q))return q;}return null;}
 if(o.kind==='medaka'&&hrnd(o.id,k+.8)<.28){
  const pad=(st.lilies||[]).find(l=>waterDistance2(o,l)<m.r*m.r&&livePad(s,l)&&swimOk(limits,m,o,l));
  if(pad)return pad;
 }
 for(let j=0;j<8;j++){const a=hrnd(o.id,k*9+j)*6.283,r=m.r*(.25+.75*hrnd(o.id,k*9+j+.3)),q={x:o.x+Math.cos(a)*r,y:o.y+Math.sin(a)*r*.7};if(swimOk(limits,m,o,q))return q;}return null;}
function swim(s){const st=s.world.lake,t=s.worldTick,w=s.weather,night=dayTime(s)>=620&&dayTime(s)<1150,storm=w.kind==='rain'&&w.intensity>=.4||w.wind>=60;
 const hunt=st.mosquitoHunt,intercepting=hunt&&t<hunt.at+MOSQUITO.approach+MOSQUITO.settle?hunt.hunter:null;
 let limits;
 for(const o of st.life){const m=SWIM[o.kind];if(!m)continue;
  if(o.id===intercepting)continue;
  if(o.kind==='dragonfly'&&(night||storm)||o.kind==='strider'&&storm)continue;   // hidden (resting) then
  if(o.reedVisit&&!frogReedHost(s,o)){
   if(o.reedVisit.at===undefined){delete o.tx;delete o.ty;o.rest=t+6;}
   delete o.reedVisit;
  }
  if(o.tx==null){
   if(t<(o.rest??0))continue;
   delete o.reedVisit;
   const q=swimTarget(s,o,m,limits??=bounds(s)),k=o.mv||0;
   o.rest=t+Math.round(m.rest[0]+hrnd(o.id,k+.7)*(m.rest[1]-m.rest[0]));
   if(q){
    o.tx=Math.round(q.x*1e4)/1e4;o.ty=Math.round(q.y*1e4)/1e4;
    if(q.reedVisit)o.reedVisit=q.reedVisit;
   }
   continue;
  }
  const dx=o.tx-o.x,dy=o.ty-o.y,d=Math.hypot(dx,dy);
  if(d<=m.v){o.x=o.tx;o.y=o.ty;delete o.tx;delete o.ty;const k=o.mv||0;o.rest=t+Math.round(m.rest[0]+hrnd(o.id,k+.9)*(m.rest[1]-m.rest[0]));
   if(o.reedVisit)o.reedVisit={...o.reedVisit,at:t};}
  else{o.x=Math.round((o.x+dx/d*m.v)*1e5)/1e5;o.y=Math.round((o.y+dy/d*m.v)*1e5)/1e5;}}}
function larvaBatch(s,life,add,cap){
 const count=[0,0];
 for(const o of life)if(o.kind==='larva')count[o.x<LAKE.cx?0:1]++;
 const slot=count[0]===count[1]?Math.floor(lrnd(s)*2):count[0]<count[1]?0:1;
 const [x,y]=LARVA_NURSERIES[slot],missing=cap-count[0]-count[1];
 let left=Math.min(missing,4-count[slot],2+(lrnd(s)<.5?1:0));
 for(const [dx,dy] of LARVA_OFFSETS){
  if(left<=0)break;
  const q={x:x+dx,y:y+dy};
  if(waterD(q.x,q.y)>=.98||life.some(o=>o.kind==='larva'&&waterDistance2(o,q)<.018**2))continue;
  add('larva',q);left--;
 }
}
function mosquitoesVisible(s){
 return seasonAt(s).i===1&&!s.environment?.storm&&clearCalm(s)&&dragonfliesVisible(s);
}
function mosquitoFlight(o,time){
 const age=Math.max(0,Math.min(MOSQUITO.flight,time-o.born)),face=o.x<LAKE.cx?1:-1;
 const takeoff=Math.max(0,Math.min(1,age/2));
 return {x:o.x+face*(age*.004+Math.sin(age*.95)*.008*takeoff),
  y:o.y+Math.sin(age*.72)*.028*takeoff,lift:takeoff,face,
  alpha:Math.min(1,(MOSQUITO.flight-age)/3)};
}
function mosquitoChase(s,time){
 const hunt=s.world?.lake?.mosquitoHunt,age=time-(hunt?.at??-Infinity);
 if(age<0||age>=MOSQUITO.approach+MOSQUITO.settle||!mosquitoesVisible(s))return null;
 const progress=Math.min(1,age/MOSQUITO.approach),ease=progress*progress*(3-2*progress);
 const settle=Math.max(0,(age-MOSQUITO.approach)/MOSQUITO.settle);
 return {hunter:hunt.hunter,prey:hunt.prey,progress,settle,dx:hunt.toX-hunt.x,dy:hunt.toY-hunt.y,
  x:hunt.x+(hunt.toX-hunt.x)*ease,y:hunt.y+(hunt.toY-hunt.y)*ease-Math.sin(Math.PI*progress)*.025};
}
function stepMosquitoFlight(s,life,event){
 const st=s.world.lake,t=s.worldTick,hunt=st.mosquitoHunt;
 const prey=life.find(o=>o.kind==='mosquito');
 const intercepting=hunt&&t<=hunt.at+MOSQUITO.approach+MOSQUITO.settle;
 if(!prey&&!intercepting)return;
 if(!mosquitoesVisible(s)){
  if(prey)life.splice(life.indexOf(prey),1);
  if(intercepting)delete st.mosquitoHunt;
  return;
 }
 if(intercepting){
  const hunter=life.find(o=>o.id===hunt.hunter&&o.kind==='dragonfly');
  if(t===hunt.at+MOSQUITO.approach&&hunter&&prey?.id===hunt.prey){
   hunter.x=hunt.toX;hunter.y=hunt.toY;delete hunter.tx;delete hunter.ty;
   hunter.rest=t+MOSQUITO.settle;
   life.splice(life.indexOf(prey),1);
   event?.(s,'lake-feeding','잠자리가 물 위로 날아오른 모기를 낚아챘어요.',{viewPoint:{x:hunter.x,y:hunter.y}});
  }
  return;
 }
 if(!prey)return;
 const age=t-prey.born;
 if(age>=MOSQUITO.flight){life.splice(life.indexOf(prey),1);return;}
 if(age<4||age>MOSQUITO.flight-MOSQUITO.approach-3||t-(hunt?.at??-Infinity)<MOSQUITO.pause)return;
 const target=mosquitoFlight(prey,t+MOSQUITO.approach);
 let hunter=null,nearest=MOSQUITO.range**2;
 for(const o of life){
  if(o.kind!=='dragonfly'||reedHost(s,o)&&t-o.born<REED_TAKEOFF)continue;
  const d=waterDistance2(o,target);
  if(d<nearest){hunter=o;nearest=d;}
 }
 if(hunter)st.mosquitoHunt={at:t,hunter:hunter.id,prey:prey.id,x:hunter.x,y:hunter.y,toX:target.x,toY:target.y};
}
function naturalFeeding(s,life,counts,remove){
 const t=s.worldTick,round=Math.floor(t/LIFE.check);
 let eaten=0;
 const predators=life.filter(o=>['medaka','frog','nymph','beetle'].includes(o.kind));
 for(const hunter of predators){
  if(hunter.kind==='beetle'&&hrnd(hunter.id,round)<.24){
   const group=life.find(o=>o.kind==='tadpole'&&(o.n??4)>2&&waterDistance2(hunter,o)<.19**2);
   if(group)group.n=(group.n??4)-1;
   continue;
  }
  if(eaten>=2||(counts.larva??0)<=2||hunter.kind==='beetle'||hrnd(hunter.id,round)>=.55)continue;
  const prey=life.find(o=>o.kind==='larva'&&t-o.born>=30&&waterDistance2(hunter,o)<.21**2);
  if(prey){remove(prey);eaten++;}
 }
}
function lifeStep(s,event){
 const st=s.world.lake,t=s.worldTick,c=seasonAt(s),L=st.life??=[];
 if(c.i===3||frozen(s)){
  if(L.length)st.life=[];
  delete st.mosquitoHunt;
  return;
 }
 // One nuisance per friend, irrespective of how many larvae share a patch.
 if(L.some(o=>o.kind==='larva'))for(const p of s.individuals){
  if(p.active&&!p.mounted&&L.some(o=>o.kind==='larva'&&waterDistance2(o,p)<LIFE.near**2))p.mood=Math.max(0,p.mood-LIFE.bother);
 }
 leaveReedShells(s,L);
 stepMosquitoFlight(s,L,event);
 swim(s);
 if(t<(st.nextLife??0))return;
 st.nextLife=t+LIFE.check;
 const counts=Object.create(null);
 for(const o of L)counts[o.kind]=(counts[o.kind]??0)+1;
 const count=k=>counts[k]??0;
 const change=(o,kind)=>{counts[o.kind]--;o.kind=kind;counts[kind]=count(kind)+1;o.born=t;};
 const remove=o=>{L.splice(L.indexOf(o),1);counts[o.kind]--;};
 const add=(kind,q,extra={})=>{
  if(!q||count(kind)>=LIFE.cap[kind]||L.length>=30)return;
  st.nextLifeId=(st.nextLifeId||0)+1;L.push({id:'life'+st.nextLifeId,kind,x:q.x,y:q.y,born:t,...extra});counts[kind]=count(kind)+1;
 };
 // Growing cohorts wait for a slot. A predator cannot remove the last tadpoles in a school.
 for(const o of L){
  const age=t-o.born;
  if(o.kind==='eggs'&&age>=LIFE.hatch&&count('tadpole')<LIFE.cap.tadpole){change(o,'tadpole');o.n=4;}
  else if(o.kind==='tadpole'&&age>=LIFE.grow&&count('frog')<LIFE.cap.frog){
   const pad=(st.lilies||[]).find(l=>!L.some(f=>f.kind==='frog'&&waterDistance2(f,l)<.01**2));
   const p=pad||shoreSpot(s);
   if(p){change(o,'frog');o.x=p.x;o.y=p.y;delete o.tx;delete o.ty;delete o.n;event?.(s,'world','올챙이가 개구리가 되었어요.');}
  }else if(o.kind==='nymph'&&age>=LIFE.emerge&&dayTime(s)<FX.morning&&count('dragonfly')<LIFE.cap.dragonfly){
   const host=reedHost(s,o);
   if(host&&(s.environment?.storm||!clearCalm(s)||s.weather.wind>=35))continue;
   change(o,'dragonfly');
   if(host)o.rest=t+REED_TAKEOFF;
   event?.(s,'world',host?'갈대 줄기에서 잠자리가 날개를 펴고 있어요.':'잠자리가 날개를 말리고 날아올랐어요.',{viewPoint:{x:o.x,y:o.y}});
   st.fx??={};st.fx.react??={};
   if(watchers(s,o.x,o.y,FX.watchMood))found(s,event,'lake-dragonfly','잠자리 날개돋이를 지켜보았어요.');
  }else if(o.kind==='medaka'&&o.regrowAt!=null&&t>=o.regrowAt&&c.i===1){
   o.n=Math.min(SCHOOL_SIZE,schoolSize(o)+1);
   if(o.n===SCHOOL_SIZE)delete o.regrowAt;
   else o.regrowAt=t+SCHOOL_RECOVERY;
  }
 }
 for(const o of L)if(o.kind==='snail'){
  const pad=(st.lilies||[]).find(l=>lilyStage(s,l)==='wither'&&waterDistance2(o,l)<SWIM.snail.seek**2);
  if(!pad)continue;
  if(waterDistance2(o,pad)<.02**2)st.lilies.splice(st.lilies.indexOf(pad),1);
  else{o.tx=pad.x;o.ty=pad.y;o.rest=t;}
 }
 naturalFeeding(s,L,counts,remove);
 if(c.i!==1)for(let i=L.length-1;i>=0;i--)if(L[i].kind==='pupa')remove(L[i]);
 const retiring=['medaka','dragonfly','larva','nymph','beetle','eggs','tadpole'];
 if(c.i===2&&c.into>=1200)for(let i=L.length-1;i>=0;i--){
  const o=L[i];if(retiring.includes(o.kind)&&lrnd(s)<.3)remove(o);
 }
 const calm=!s.environment?.storm&&clearCalm(s);
 if(c.i===0&&c.into<2400&&count('eggs')<LIFE.cap.eggs&&lrnd(s)<.25)add('eggs',waterSpot(s,.86,.98));
 if((c.i===0&&c.into>=1200||c.i===1||c.i===2&&c.into<2400)&&count('strider')<LIFE.cap.strider&&lrnd(s)<.3)add('strider',waterSpot(s,.4,.95));
 if((c.i===0&&c.into>=1200||c.i===1||c.i===2)&&count('snail')<LIFE.cap.snail&&lrnd(s)<.15)add('snail',waterSpot(s,.9,1.0));
 if((c.i===0&&c.into>=2400||c.i===1)&&count('medaka')<(c.i===1?LIFE.cap.medaka:2)&&lrnd(s)<.23)add('medaka',waterSpot(s,.3,.92,.08));
 if(c.i===1){
  if(calm&&s.climate.T>=50){
   if(count('mosquito')<LIFE.cap.mosquito&&mosquitoesVisible(s)){
    const pupa=L.find(o=>o.kind==='pupa'&&t-o.born>=MOSQUITO.emerge);
    if(pupa)change(pupa,'mosquito');
   }
   if(count('pupa')<LIFE.cap.pupa&&count('larva')>=6){
    const larva=L.find(o=>o.kind==='larva'&&t-o.born>=MOSQUITO.pupate);
    if(larva){change(larva,'pupa');delete larva.tx;delete larva.ty;delete larva.rest;delete larva.mv;}
   }
  }
  if(count('beetle')<LIFE.cap.beetle&&lrnd(s)<.08)add('beetle',waterSpot(s,.3,.8));
  if(c.into<2400&&count('nymph')<LIFE.cap.nymph&&lrnd(s)<.15){
   const reed=nymphReed(s,L);
   if(reed)add('nymph',reed,{reed:reed.id});
  }
  const cap=calm&&s.climate.T>=50?LIFE.cap.larva:4;
  if(count('larva')>cap)remove(L.find(o=>o.kind==='larva'));
  else if(calm&&count('larva')<cap&&(count('larva')<3||lrnd(s)<.70))larvaBatch(s,L,add,cap);
 }
 st.seen??={};for(const o of L)st.seen[o.kind]??=t;
}
// 1.1.1 관리자 '호수 생명 채우기' (user: "2번"): the season jump leaves the lake as empty as the first minute of that
// season (in play lilies and lake life come slowly, from late spring). This admin-only button fills the lake with what
// that season would hold by now: lilies at mixed ages (spring's last day, summer, autumn) and the season's neighbours up
// to their caps. Nothing changes in normal play. Returns how many were added.
function fillLake(s){if(!lakeOpen(s))return null;const st=s.world.lake;st.lilies??=[];st.life??=[];const c=seasonAt(s),t=s.worldTick;if(c.i===3||frozen(s))return 0;let n=0;
 if(c.i===1||c.i===2||c.i===0&&c.into>=2400)for(let k=0;k<40&&st.lilies.length<8;k++){const x=lakeX(s),y=-.15+lrnd(s)*1.3,d=waterD(x,y);if(d<=.55||d>=.94||st.lilies.some(l=>Math.hypot(l.x-x,(l.y-y)*.62)<LILY.gap))continue;
  st.nextId=(st.nextId||0)+1;const l={id:'lily'+st.nextId,x:Math.round(x*1e4)/1e4,y:Math.round(y*1e4)/1e4,born:t-Math.floor(lrnd(s)*2800)};if(c.i===2)l.fall=t+Math.floor(lrnd(s)*600);st.lilies.push(l);n++;}
 const L=st.life,count=k=>L.filter(o=>o.kind===k).length,add=(kind,q,extra={})=>{if(!q||L.length>=30||count(kind)>=LIFE.cap[kind])return;st.nextLifeId=(st.nextLifeId||0)+1;L.push({id:'life'+st.nextLifeId,kind,x:q.x,y:q.y,born:t,...extra});n++;};
 const want=c.i===0?[['eggs',2],['strider',c.into>=1200?2:0],['snail',c.into>=1200?1:0],['medaka',c.into>=2400?1:0]]
  :c.i===1?[['tadpole',1],['frog',2],['strider',3],['snail',2],['medaka',3],['beetle',1],['nymph',1],['dragonfly',2]]
  :[['frog',2],['strider',c.into<2400?2:0],['snail',2]];
 for(const [kind,k] of want)for(let i=0;i<k;i++){if(kind==='nymph'){const reed=nymphReed(s,L);if(reed)add('nymph',reed,{reed:reed.id});}
  else if(kind==='frog')add('frog',shoreSpot(s));else if(kind==='tadpole')add('tadpole',waterSpot(s,.86,.98),{n:4});else if(kind==='eggs')add('eggs',waterSpot(s,.86,.98));
  else add(kind,waterSpot(s,{strider:.4,snail:.9,medaka:.3,beetle:.3,dragonfly:.6}[kind],{strider:.95,snail:1,medaka:.92,beetle:.8,dragonfly:1}[kind]));}
 if(c.i===1){larvaBatch(s,L,add,LIFE.cap.larva);larvaBatch(s,L,add,LIFE.cap.larva);}
 st.seen??={};for(const o of L)st.seen[o.kind]??=t;return n;}
// 0.9.3 호수 이벤트 (SRS v2.33 LK-07, user "4개 다 넣어줘"): frog surprise, dragonfly emergence watched, summer-night
// fireflies, winter ice play. All friends take part; how each one reacts is drawn per species (scene.js, render only).
const FX=Object.freeze({frogNear:.12,watchNear:.3,watchMood:4,fireMood:3,fireChance:.5,iceMood:.5/60,iceCap:80,morning:400});
function dayTime(s){return ((s.worldTick%1200)+1200)%1200;}
// 1.0.1: the lake freezes only in a cold winter (climate base + winter change under 45: 촉촉한·온화한·서늘한 숲). The dry forest's
// winter stays warm (50), so its lake stays open and a thirsty friend can still drink at the shore (user: "마른 숲에는 호수 안 얼게")
const ICE=Object.freeze({temperature:45,freeze:90,leave:60,thaw:180,depth:20});
const OPEN_LAKE=Object.freeze({stage:'water',amount:0});
function freezingClimate(s){
 const E=typeof module==='object'?require('./environment.js'):globalThis.ForestEnvironment;
 const c=s.environment?.climate||'C01',k=E?.CLIMATES?.[c],fx=E?.SEASON_FX?.[c]?.winter;
 return !k||!fx||k.T+fx.T<ICE.temperature;
}
/* 1.3.165 (user: "바람들판 웅덩이는 안 언다고 해야하나? 위도가 내려갈 수록 따듯해지니까?"):
   얼음의 두께는 그 자리의 겨울 공기를 따른다. 전에는 기후 하나로 얼음의 유무만 정해서, 겨울 기온이
   38인 촉촉한 숲과 20인 서늘한 숲이 똑같이 꽉 얼었다. 바람들판 웅덩이는 제 자리가 네 도 가까이
   따뜻한데도 시냇가 얼음을 그대로 복사했다. 이제 기준(45)에서 얼마나 떨어졌는지로 두께를 정한다.
   기준에 가까운 자리는 얇게 얼고, 닿으면 아예 얼지 않는다. 좌표가 없으면 위도를 보지 않으므로
   호수와 시냇가처럼 보정이 0인 물은 전과 같다. */
function iceDepth(s,p){
 const E=typeof module==='object'?require('./environment.js'):globalThis.ForestEnvironment;
 const c=s.environment?.climate||'C01',k=E?.CLIMATES?.[c],fx=E?.SEASON_FX?.[c]?.winter;
 if(!k||!fx)return 0;
 let lat=0;
 if(p){const W=typeof module==='object'?require('./weather-care.js'):globalThis.ForestWeatherCare;lat=W?.latitudeBase?.(s,p)||0;}
 return Math.max(0,Math.min(1,(ICE.temperature-(k.T+fx.T+lat))/ICE.depth));
}
function validIce(ice){return ice&&Number.isSafeInteger(ice.year)&&ice.year>=0&&
 (ice.start===null||Number.isSafeInteger(ice.start)&&ice.start>=-ICE.freeze&&ice.start<LILY.len);}
function iceState(s){
 if(!lakeOpen(s))return OPEN_LAKE;
 const {i,into,year}=seasonAt(s),saved=s.world.lake?.ice;
 if(i===3){
  const start=saved?.year===year?saved.start:freezingClimate(s)?0:null;
  if(start===null||start>into)return OPEN_LAKE;
  const amount=Math.min(1,(into-start)/ICE.freeze);
  return {stage:amount===1?'frozen':'forming',amount};
 }
 if(i===0&&into<ICE.thaw&&saved?.year===year-1&&saved.start!==null){
  const peak=Math.min(1,(LILY.len-1-saved.start)/ICE.freeze);
  const leave=peak===1?ICE.leave:0;
  if(into<leave)return {stage:'leaving',amount:1};
  return {stage:'thawing',amount:peak*(1-(into-leave)/(ICE.thaw-leave))};
 }
 return OPEN_LAKE;
}
function streamIce(s){
 if(!streamPreviewOpen(s))return 0;
 // The creek follows the lake in cold climates. The shallow creek
 // has its own winter cover even in the dry forest, whose lake stays open.
 if(lakeOpen(s)&&freezingClimate(s))return iceState(s).amount**1.35;
 const {i,into,year}=seasonAt(s);
 if(i===3)return Math.min(1,into/ICE.freeze)**1.35;
 if(i===0&&year>0)return into<ICE.leave?1:Math.max(0,1-(into-ICE.leave)/(ICE.thaw-ICE.leave))**1.35;
 return 0;
}
// The shallow creek can freeze even where the lake stays open. Reserve
// the spring grace period for leaving the surface, never for new trips.
function streamIceEntry(s){
 return seasonAt(s).i===3&&areaOpen(s,'creek')&&!streamClosed(s)&&streamIce(s)===1;
}
// The clue shower is scripted. Only an established tributary shares
// the creek's freeze and thaw (including its still-water threshold).
function brookIce(s,b=creekClue(s)){
 if(b?.opened==null)return 0;
 const ice=streamIce(s);
 return ice>=.975?1:ice;
}
function updateIce(s,legacy=false){
 if(!lakeOpen(s))return;
 const {i,into,year}=seasonAt(s);
 if(i!==3)return;
 const lake=s.world.lake??={ready:true,scents:0},saved=lake.ice;
 if(saved!==undefined&&!validIce(saved))return;
 const cold=freezingClimate(s);
 if(saved?.year!==year||saved.start>into){
  const occupied=legacy&&cold&&s.individuals.some(p=>p.active&&!p.mounted&&p.id!==lake.boat?.rider&&inWater(s,p));
  lake.ice={year,start:!cold?null:occupied?-ICE.freeze:0};
 }else if(saved.start===null&&cold){
  saved.start=into;
 }else if(saved.start!==null&&!cold&&into-saved.start<ICE.freeze){
  saved.start=null;
 }
}
const iceEntry=s=>iceState(s).stage==='frozen';
const liquidLake=s=>lakeOpen(s)&&iceState(s).stage==='water';
function frozen(s){const {stage}=iceState(s);return stage==='frozen'||stage==='leaving';}
function dragonfliesVisible(s){
 const E=typeof module==='object'?require('./environment.js'):globalThis.ForestEnvironment;
 const w=s.weather,time=E.timeKey(s);
 return time!=='night'&&time!=='deep'&&w.wind<60&&!(w.kind==='rain'&&w.intensity>=.4);
}
function sighting(s,kind){
 if(kind==='ant-nest'){
  for(const g of s.objects?.creatures?.groups??[]){
   if(g.kind!=='ant'||!g.nest)continue;
   const region=regionAt(s,g.nest);
   if(region)return {id:g.id,point:{x:g.nest.x,y:g.nest.y},region};
  }
  return null;
 }
 if(kind==='pillbug'){
  const point=pillbugPoint(s),region=point&&regionAt(s,point);
  return region?{id:'pillbug:'+s.neighbor.visits,point,region}:null;
 }
 if((kind!=='frog'&&kind!=='dragonfly')||!lakeOpen(s)||frozen(s)||kind==='dragonfly'&&!dragonfliesVisible(s))return null;
 const animal=s.world.lake?.life?.find(o=>o.kind===kind&&inside(s,o,REGIONS.lakeshore)&&frogReedPose(s,o,s.worldTick)?.alpha!==0);
 return animal?{id:animal.id,point:{x:animal.x,y:animal.y},region:'lakeshore'}:null;
}
function onIce(s,p){return frozen(s)&&p.x>1.25&&waterD(p.x,p.y)<LAKE.edge;}
// The lake's opening tick offsets the windows for each forest. Never consume weather or behaviour RNG.
// One still dawn per two days, one meteor window per three nights and a short sun shower aftermath.
const SKY={
 mist:['동쪽 호수에 새벽 물안개가 피어올라요.','새벽에 동쪽 호수 위로 물안개가 피어올랐어요.'],
 meteor:['동쪽 호수에 별똥별이 비치고 있어요.','동쪽 호수에 별똥별이 비쳤어요.'],
 rainbow:['비가 그친 동쪽 호수에 무지개가 떴어요.','비가 그친 뒤 동쪽 호수에 무지개가 떴어요.']
};
function lakeSky(s){
 if(!areaOpen(s,'lakeshore')||s.previewTime||s.weather.transition>0||iceState(s).amount>0)return null;
 const w=s.weather,tt=dayTime(s),day=Math.floor(s.worldTick/1200),offset=s.world.lake?.openedAt||0;
 let kind,age,duration,meteorId;
 if(tt>=1140&&tt<1180&&clearCalm(s)&&w.wind<21&&(day+offset)%2===0){
  kind='mist';age=tt-1140;duration=40;
 }else if(w.kind==='sun'&&w.wind<36){
  // The main pass is during deep sleep. A pair of earlier reflections lets awake
  // walkers see the same event without waking anyone or duplicating the journal.
  const start=850+(offset%90),early=628+(offset%45);
  const after=s.worldTick-w.lastRainEnd;
  if((day+offset)%3===0&&((tt>=early&&tt<early+12)||(tt>=start&&tt<start+66))){
   kind='meteor';meteorId=day*1200+start;age=tt-(tt<start?early:start);duration=tt<start?12:66;
  }else if(tt>=50&&tt<540&&w.lastRainEnd>=0&&w.lastRainEpoch>0&&after>=10&&after<86){
   kind='rainbow';age=Math.min(tt-50,after-10);duration=age+Math.min(540-tt,86-after);
  }
 }
 if(!kind)return null;
 return {kind,id:kind+':'+(meteorId??s.worldTick-age),age,duration,point:{x:LAKE.cx,y:LAKE.cy-.08},
  text:SKY[kind][0],history:SKY[kind][1]};
}
function clearCalm(s){return (s.weather.kind==='sun'||s.weather.kind==='cloud')&&s.weather.wind<30;}
// 1.1.1 (user: 반딧불이 금방 사라짐): once they have come out (calm night), they stay the whole night unless rain, snow or a gale
function fireflies(s){const f=s.world?.lake?.fx?.fire,tt=dayTime(s);return !!f&&f.on&&tt>=620&&tt<1150&&f.night===Math.floor((s.worldTick-620)/1200)&&seasonAt(s).i===1&&(f.seen?!['rain','snow'].includes(s.weather.kind)&&s.weather.wind<60:clearCalm(s));}
// the reaction a friend is showing (render reads it): {kind:'startle'|'watch', age} for a few seconds after the event
function reaction(s,p){const r=s.world?.lake?.fx?.react?.[p.id];if(!r)return null;const age=s.worldTick-r.at;return age>=0&&age<8?{kind:r.k,age}:null;}
function found(s,event,id,text){s.discoveries??={};if(s.discoveries[id])return;s.discoveries[id]={tick:s.worldTick,text,layout:s.layoutRevision};event?.(s,'discovery',text,{discovery:id});}
function watchers(s,x,y,mood){const fx=s.world.lake.fx;let n=0;for(const p of s.individuals)if(p.active&&!p.mounted&&Math.hypot(p.x-x,(p.y-y)*.62)<FX.watchNear){p.mood=Math.min(100,p.mood+mood);fx.react[p.id]={k:'watch',at:s.worldTick};n++;}return n;}
function fxStep(s,event){const st=s.world.lake,fx=st.fx??={},t=s.worldTick,c=seasonAt(s),day=Math.floor(t/1200),tt=dayTime(s),friends=s.individuals.filter(p=>p.active&&!p.mounted);fx.react??={};
 for(const id of Object.keys(fx.react))if(t-fx.react[id].at>30||!friends.some(p=>p.id===id))delete fx.react[id];
 // Recover an interrupted or skipped thaw. Ordinary spring exits use the walking path in the engine.
 if(!frozen(s))for(const p of friends)if(p.id!==st.boat?.rider&&inWater(s,p)){
  const space=typeof module==='object'?require('./spatial.js'):globalThis.ForestSpace;
  const q=space&&dryLanding(s,p,space)||nearShore(s,p);
  if(q){p.x=q.x;p.y=q.y;delete p.walkPlan;
   if(p.stroll?.ice||inWater(s,p.stroll??p))delete p.stroll;
   p.motion={kind:'idle',path:[{...q}],distance:0,water:0,tick:t};}
 }
 // 개구리 깜짝: a frog close to a friend plops into the water; the friend jumps (once a day for each friend)
 if(c.i===1){fx.frog??={};for(const id of Object.keys(fx.frog))if(fx.frog[id]!==day)delete fx.frog[id];
  for(const o of st.life||[])if(o.kind==='frog'&&!frogUsingReed(o,t)&&!(t-(o.dive??-1e9)<24))for(const p of friends)if(fx.frog[p.id]!==day&&Math.hypot(p.x-o.x,(p.y-o.y)*.62)<FX.frogNear){fx.frog[p.id]=day;delete o.reedVisit;o.dive=t;fx.react[p.id]={k:'startle',at:t};event?.(s,'world',p.name+' · 개구리가 퐁 뛰어들어 깜짝 놀랐어요.',{viewPoint:{x:o.x,y:o.y}});break;}}
 else delete fx.frog;
 // 여름밤 반딧불: on about half the clear, calm summer nights; friends near the water look up once (mood)
 if(c.i===1&&tt>=620&&tt<1150){const n=Math.floor((t-620)/1200);if(!fx.fire||fx.fire.night!==n)fx.fire={night:n,on:lrnd(s)<FX.fireChance,seen:false};
  if(fx.fire.on&&!fx.fire.seen&&clearCalm(s)){fx.fire.seen=true;for(const p of friends)if(p.x>1.0){p.mood=Math.min(100,p.mood+FX.fireMood);fx.react[p.id]={k:'watch',at:t};}event?.(s,'world','물가에 반딧불이 떠올랐어요.',{viewPoint:{x:LAKE.cx-LAKE.ru,y:LAKE.cy}});found(s,event,'lake-fireflies','여름밤 물가의 반딧불을 보았어요.');}}
 else if(c.i!==1)delete fx.fire;
 const sky=lakeSky(s);
 if(sky&&!s.events.some(e=>e.lakeSky===sky.id))
  event?.(s,'world',sky.history,{lakeSky:sky.id,region:'lakeshore',viewPoint:sky.point});
 // 겨울 얼음 놀이: walking on the frozen lake is a little treat
 if(iceEntry(s))for(const p of friends)if(onIce(s,p)&&p.mood<FX.iceCap)p.mood=Math.min(FX.iceCap,p.mood+FX.iceMood);}
// 0.9.4 물가에서 물 마시기: the shore point nearest a friend (just outside the water, walkable is checked by the caller);
// none while the lake is closed or frozen.
// 1.2.5 (user: "호수 가는 길에서 멈추는 버그"): two thirsty friends picked the same nearest shore spot; the second could find no
// way into a spot the first was standing on and stood still on the way until it left (2+ minutes). A spot another friend
// stands on or is already walking to is now skipped for the next nearest free one.
const SHORE_GAP=.08;
function shorePoint(s,p,usable){
 if(!lakeOpen(s)||frozen(s))return null;
 const taken=(s.individuals||[]).filter(z=>z.active&&z.id!==p.id).flatMap(z=>[{x:z.x,y:z.y},...(z.stroll?.lake?[{x:z.stroll.x,y:z.stroll.y}]:[])]);
 const best=nearShore(s,p,q=>(!usable||usable(q))&&!taken.some(t=>Math.hypot(t.x-q.x,t.y-q.y)<SHORE_GAP))??nearShore(s,p,usable);
 return best&&{x:best.x,y:best.y};
}
/* 1.2.18 (user: "왜 친구들이 호수가로 산책을 안 가냐" → "왜 동쪽 끝까지 안가?" → "ㄱㄱ"): a free shore spot anywhere around the lake, picked with the behaviour stream — for the occasional long walk to the far shore */
function shoreAnywhere(s,p,r,eastOnly=false){
 if(!lakeOpen(s)||frozen(s))return null;
 const b=bounds(s),left=eastOnly?LAKE.cx+LAKE.ru/3:1.25;
 const free=RING.filter(q=>q.x>=left&&q.x<=b.x1-.03&&q.y>=b.y0+.03&&q.y<=b.y1-.03&&Math.hypot(q.x-p.x,q.y-p.y)>.6);
 return free.length?{...free[Math.min(free.length-1,Math.floor(r*free.length))]}:null;
}
const TRAIL_LIGHT=620;
function lightAt(s){
 const t=s.firstDay?.trail;
 return t?.discovery?(t.discovery.light??Math.max(660,(t.joined??0)+100)):TRAIL_LIGHT;
}
const trailReady=s=>(!s.firstDay?.trail?.discovery||s.recruitment.settled.length>=2)&&s.worldTick>=lightAt(s);
function lakeStep(s,event){if(!s.world)return;if(lakeOpen(s)){lilyStep(s);lifeStep(s,event);fxStep(s,event);return;}s.world.lake??={ready:false,scents:0};
 if(s.firstDay?.trail){
  if(!s.world.lake.ready&&trailReady(s)){
   if(s.firstDay.trail.discovery)s.firstDay.trail.discovery.light=s.worldTick;
   s.world.lake.ready=true;
  }
  if(s.world.lake.ready&&s.worldTick===lightAt(s)+8){
   event?.(s,'world','동쪽에서 물소리가 들려요.',{guide:'lake-light'});
  }
  return;
 }
 if(s.world.lake.ready||s.worldTick-(s.environment?.calendar?.start??0)<LAKE.season)return;
 s.world.lake.ready=true;
 event?.(s,'world','봄이 지나고 숲 동쪽으로 이어지는 길이 드러났어요.',{viewPoint:{x:1.15,y:LAKE.cy}});}
// 관리자: open the shore at once, skipping the growth conditions and the three walks (settings > 개발 검수; user: "관리자 권한으로 해금 조건 푸는 설정")
function openLake(s){if(!s.world||lakeOpen(s))return false;const st=s.world.lake??={ready:false,scents:0};st.ready=true;st.scents=Math.max(st.scents||0,LAKE.scents);st.openedAt=s.worldTick;s.world.regions=[...s.world.regions,'lakeshore'];initShoreReeds(s);regionTrees().seedRegion(s,'lakeshore');return true;}
function validate(s){if(s.world===undefined)return;
 const closed=s.world.adminClosedAreas,lower=s.world.lowerScrollPreview;
 if(closed!==undefined&&(!Array.isArray(closed)||closed.some(id=>!ADMIN_AREAS.includes(id))||new Set(closed).size!==closed.length)||
  lower!==undefined&&typeof lower!=='boolean'||s.world.bambooTrailFound!==undefined&&s.world.bambooTrailFound!==true)
  throw Error('관리자 구역 설정을 확인해 주세요.');
 if(guidedRegions(s)&&(typeof s.world.creekDiscovered!=='boolean'||s.world.creekDiscovered&&!southOpen(s)))
  throw Error('시냇가 발견 기록을 확인해 주세요.');
 const southScroll=s.world?.southScrollPreview;
 if(southScroll!==undefined&&(typeof southScroll!=='boolean'||southScroll&&(!southOpen(s)||s.world.creekDiscovered===false)))
  throw Error('남쪽 숲길 검수 설정을 확인해 주세요.');
 const ruin=s.world.meadowRuin;
 if(ruin!==undefined&&(!southScrollOpen(s)||ruin?.id!==MEADOW_RUIN.id||!inside(s,ruin,MEADOW_RUIN_BOUNDS)||
  ruin.stored!==undefined&&typeof ruin.stored!=='boolean'||ruin.flip!==undefined&&typeof ruin.flip!=='boolean'))
  throw Error('고성 아치 배치 기록을 확인해 주세요.');
 if(streamPreviewOpen(s)&&s.world.waterway!==undefined){
  const layout=s.world.waterway;
  if(!Array.isArray(layout?.points)||!Array.isArray(layout.objects)||
   JSON.stringify(layout)!==JSON.stringify(Waterway.normalise(layout))||streamGeometry(s).fixtures.length!==layout.objects.filter(p=>!p.stored).length)
   throw Error('물길 배치 기록을 확인해 주세요.');
 }
 const stored=s.world.storedCrossings;
 if(stored!==undefined&&(!southOpen(s)||!Array.isArray(stored)||stored.length>Waterway.crossingIds.length||
  new Set(stored.map(p=>p?.id)).size!==stored.length||stored.some(p=>!p||!Waterway.crossingIds.includes(p.id)||
   !Number.isFinite(p.x)||p.x<Waterway.minX||p.x>Waterway.maxX||!Number.isFinite(p.y)||p.y<Waterway.minY||p.y>Waterway.maxY||
   Array.isArray(s.world.waterway?.objects)&&s.world.waterway.objects.some(q=>q?.id===p.id))))
  throw Error('보관한 징검다리 기록을 확인해 주세요.');
 const pins=s.world.creekBanks;
 if(pins!==undefined&&JSON.stringify(pins)!==JSON.stringify(Waterway.bankPins(pins)))
  throw Error('시냇가 둑 배치 기록을 확인해 주세요.');
 const water=s.world.streamWater;
 if(water!==undefined&&(!water||!Number.isFinite(water.rise)||water.rise<0||water.rise>1||
  typeof water.closed!=='boolean'||water.rise>=STREAM_WATER.close&&!water.closed||water.rise<STREAM_WATER.reopen&&water.closed))
  throw Error('남쪽 시냇물 수위 기록을 확인해 주세요.');
 const passages=s.world.streamPassages;
 if(passages!==undefined&&(!southOpen(s)||!Array.isArray(passages)||passages.length>STREAM_PASSAGE_LIMIT||
  passages.some((p,i)=>!p||!Number.isSafeInteger(p.tick)||p.tick<0||p.tick>s.worldTick||i>0&&p.tick<=passages[i-1]?.tick||
   typeof p.closed!=='boolean'||!creekRegionPoint(s,p.point))))
  throw Error('징검다리 통행 기록을 확인해 주세요.');
 if(s.world.streamKits!==undefined&&(!Number.isSafeInteger(s.world.streamKits)||s.world.streamKits<0))
  throw Error('물길 커스텀 키트 기록을 확인해 주세요.');
 const presets=s.world.waterwayPresets;
 if(presets!==undefined&&(!southOpen(s)||!presets||typeof presets!=='object'||Array.isArray(presets)||
  Object.entries(presets).some(([slot,shape])=>!Waterway.presetSlots.includes(slot)||!shape||
   JSON.stringify(shape)!==JSON.stringify(Waterway.presetShape(shape.points,shape.bank)))))
  throw Error('물길 배치안 기록을 확인해 주세요.');
 if(s.world){validateReeds(s);validateBambooFerns(s);}
 const southWalk=s.world?.southWalk;
 if(southWalk!==undefined&&(!southWalk||!southOpen(s)||!Number.isSafeInteger(southWalk.until)||
  !Number.isSafeInteger(southWalk.after)||southWalk.after<0||southWalk.until<=0))throw Error('남쪽 숲 산책 기록을 확인해 주세요.');
 const ice=s.world?.lake?.ice;
 if(ice!==undefined&&!validIce(ice))throw Error('호수 결빙 기록을 확인해 주세요.');
 const jump=s.world?.lake?.carpJumpAt;
 if(jump!==undefined&&(!lakeOpen(s)||!Number.isSafeInteger(jump)||jump<0||jump>s.worldTick))throw Error('잉어 기록을 확인해 주세요.');
 const lake=s.world?.lake,benthos=lake?.benthos;
 const wave=lake?.carpReedWave;
 if(wave!==undefined&&(!wave||jump===undefined||!reedId(wave.id)||!lakeReedSpot(s,wave)))throw Error('잉어의 갈대 물결 기록을 확인해 주세요.');
 const moon=lake?.catfishMoonPass,refuge=moon?.refuge;
 if(moon!==undefined&&(!moon||!lakeOpen(s)||!Number.isSafeInteger(moon.at)||moon.at<0||moon.at>s.worldTick||
  refuge!==undefined&&(!refuge||typeof refuge.school!=='string'||typeof refuge.pad!=='string')))
  throw Error('메기의 달빛 통과 기록을 확인해 주세요.');
 const hunt=lake?.mosquitoHunt;
 if(hunt!==undefined&&(!hunt||!Number.isSafeInteger(hunt.at)||hunt.at<0||hunt.at>s.worldTick||
  typeof hunt.hunter!=='string'||typeof hunt.prey!=='string'||![hunt.x,hunt.y,hunt.toX,hunt.toY].every(Number.isFinite)))throw Error('물가 곤충 기록을 확인해 주세요.');
 if(benthos!==undefined&&(!Array.isArray(benthos)||benthos.length!==2||benthos.some(n=>!Number.isInteger(n)||n<0||n>BENTHOS_CAPACITY)))throw Error('호수 먹이 기록을 확인해 주세요.');
 for(const name of ['carpMeal','catfishMeal']){
  const meal=lake?.[name];
  if(meal!==undefined&&(!meal||!Number.isSafeInteger(meal.tick)||meal.tick<0||!Number.isFinite(meal.x)||!Number.isFinite(meal.y)||waterD(meal.x,meal.y)>=1||name==='catfishMeal'&&typeof meal.school!=='string'))throw Error('호수 먹이 기록을 확인해 주세요.');
 }
 const copies=s.world?.shelfCopies;
 if(copies!==undefined&&(!copies||typeof copies!=='object'||Array.isArray(copies)||
  Object.keys(copies).some(id=>!SHELF_IDS.slice(1).includes(id))))throw Error('돌 선반 복사 기록을 확인해 주세요.');
 const placements=[s.world?.shelf,...Object.values(copies||{})].filter(shelf=>shelf!==undefined);
 if(placements.some(shelf=>!Array.isArray(s.world.regions)||!southOpen(s)||!shelf||!Number.isFinite(shelf.x)||
  !Number.isFinite(shelf.y)||typeof shelf.flip!=='boolean'||!shelfOnLand(s,shelf)))throw Error('돌 선반 배치 기록을 확인해 주세요.');
 if(placements.length>1||copies){
  const boxes=stoneShelves(s).map(shelfBounds);
  if(boxes.some((box,i)=>boxes.slice(i+1).some(other=>boxesOverlap(box,other))))throw Error('돌 선반끼리 겹쳐 있어요.');
 }
 {const l=s.world?.lake;if(l!==undefined&&(!l||typeof l.ready!=='boolean'||!Number.isSafeInteger(l.scents)||l.scents<0||l.scents>99||l.openedAt!=null&&!Number.isSafeInteger(l.openedAt)||l.nextLily!=null&&!Number.isSafeInteger(l.nextLily)||l.nextId!=null&&!Number.isSafeInteger(l.nextId)||l.nextLife!=null&&!Number.isSafeInteger(l.nextLife)||l.nextLifeId!=null&&!Number.isSafeInteger(l.nextLifeId)||l.life!=null&&(!Array.isArray(l.life)||l.life.length>30||l.life.some(q=>!q||typeof q.id!=='string'||!LIFE_KINDS.includes(q.kind)||!Number.isFinite(q.x)||!Number.isFinite(q.y)||!Number.isSafeInteger(q.born)||q.n!=null&&!Number.isSafeInteger(q.n)))||l.fx!=null&&(typeof l.fx!=='object'||Array.isArray(l.fx)||l.fx.react!=null&&(typeof l.fx.react!=='object'||Object.values(l.fx.react).some(r=>!r||!['startle','watch'].includes(r.k)||!Number.isSafeInteger(r.at)))||l.fx.fire!=null&&(!Number.isSafeInteger(l.fx.fire.night)||typeof l.fx.fire.on!=='boolean'))||l.life!=null&&l.life.some(q=>q?.dive!=null&&!Number.isSafeInteger(q.dive)||q?.regrowAt!=null&&(!Number.isSafeInteger(q.regrowAt)||q.regrowAt<0))||l.life!=null&&l.life.some(q=>q&&((q.tx!=null||q.ty!=null)&&!(Number.isFinite(q.tx)&&Number.isFinite(q.ty))||q.rest!=null&&!Number.isSafeInteger(q.rest)||q.mv!=null&&!Number.isSafeInteger(q.mv)))||l.seen!=null&&(typeof l.seen!=='object'||Array.isArray(l.seen)||Object.entries(l.seen).some(([k,v])=>!LIFE_KINDS.includes(k)||!Number.isSafeInteger(v)))||l.lilies!=null&&(!Array.isArray(l.lilies)||l.lilies.length>LILY.max||l.lilies.some(q=>!q||typeof q.id!=='string'||!Number.isFinite(q.x)||!Number.isFinite(q.y)||!Number.isSafeInteger(q.born)||q.fall!=null&&!Number.isSafeInteger(q.fall)))))throw Error('호수 기록을 확인해 주세요.');}if(!s.world||s.world.version!==1||!Array.isArray(s.world.regions)||!s.world.regions.length||s.world.regions.some(id=>!REGIONS[id])||new Set(s.world.regions).size!==s.world.regions.length||southOpen(s)&&!lakeOpen(s))throw Error('숲 지역 기록을 확인해 주세요.');}
return Object.freeze({southBank,MEADOW_EDGE,MOSS_EDGE,fernGround,layout,TRAIL_LIGHT,lightAt,trailReady,HISTORY_BOUNDS,lakeSky,BambooFerns,decorBounds,decorInner,guidedRegions,openCreek,creekDiscoverable,creekClue,WET_STONE,BROOK_ID,storedBrook,brookMovable,brookBounds,brookStone,validStone,brookWater,brookIce,brookMouth,brookX,brookPoint,BROOK_SHAPES,brookCurve,validBrookCurve,dragBrook,brookPath,CREEK_TRAIL,SOUTH_TRAIL,Reeds,nearShore,freeLanding,dryLanding,fillLake,MAP_SIDES,REGIONS,NORTH_PATH,BAMBOO_BAND,BAMBOO_ADVANCE,OLD_BAMBOO_TOP,BAMBOO_TRAIL,BAMBOO_ENTRY,bambooY,legacyBambooY,bambooPathY,bambooConnectorX,REGION_NAMES,SIGHTING_KINDS,HABITAT_SIGHTINGS,FIRST_PHOTO,FIRST_PHOTO_END,regionAt,rememberObservation,validObservation,pillbugCrevice,pillbugPoint,dragonfliesVisible,sighting,GARDEN,LAKE,init,bounds,travelBounds,inner,walk,travel,accessGroundBounds,accessWalk,accessTravel,accessTravelBounds,travelSite,viewBounds,areaOpen,areaReady,areaContains,withOwnedAreas,ADMIN_AREAS,LOWER_SCROLL_END,inside,entrance,validate,waterD,inWater,mayCrossWater,lakeOpen,lakeReady,lakeStep,southOpen,southReady,STREAM_PREVIEW,STREAM_ENABLED,SOUTH_STREAM,streamPreviewOpen,SOUTH_SCROLL_END,southScrollOpen,MEADOW_BAND,WIND_MEADOW,MEADOW_RUIN,MEADOW_RUIN_BOUNDS,meadowRuinRecord,meadowRuin,meadowRuinWalls,meadowRuinFootprint,meadowTreeBounds,meadowTreeSite,strollGoal,creekRegionPoint,streamKits,streamLayout,streamCrossings,storedStreamCrossings,nextStreamCrossing,streamGeometry,streamRouteGeometry,streamWaterline,streamSpread,streamWater,streamClosed,streamDryState,updateStreamWater,recordStreamPassage,streamIce,streamIceEntry,inStream,streamFlooded,streamStep,streamCovers,SHELF_IDS,stoneShelf,stoneShelves,shelfDrafts,shelfSeat,shelfBounds,shelfOnLand,boxesOverlap,lilyStage,LILY,openLake,LIFE,schoolSize,schoolCover,SCHOOL_RESERVE,SCHOOL_RECOVERY,BENTHOS_CAPACITY,waterDistance2,SWIM,FX,ICE,iceDepth,iceState,updateIce,iceEntry,liquidLake,frozen,onIce,fireflies,reaction,shorePoint,shoreAnywhere,mosquitoesVisible,mosquitoFlight,mosquitoChase});
});
