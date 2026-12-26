(function(root,factory){const api=factory();if(typeof module==='object')module.exports=api;else root.ForestLitter=api;})(globalThis,function(){
'use strict';
const World=typeof module==='object'?require('./world.js'):globalThis.ForestWorld;
const Bamboo=()=>typeof module==='object'?require('./bamboo-grove.js'):globalThis.ForestBambooGrove;
// ECO24-L01~L06 / N01~N05 step 1 (0.6.20): natural leaf fall into 12 fixed world sectors, loose leaves, piles,
// pile decomposition, and the one-time move of an old save's raw leaves into real piles. No creatures yet.
const dep=n=>typeof module==='object'?require('./'+n+'.js'):globalThis[{spatial:'ForestSpace',environment:'ForestEnvironment',objects:'ForestObjects',creatures:'ForestCreatures',skills:'ForestSkills',trees:'ForestTrees',shelter:'ForestShelter',vitals:'ForestVitals',traits:'ForestTraits','compost-bundle':'ForestCompostBundle'}[n]];
// 0.7.0 넓은 숲: 6x5 sectors over the forest's walkable ground (cells about as big as the old 4x3 garden cells); the floor
// leaf cap grows with the area (40 -> 90). Old saves are re-sectored once on load (grid 2), see regrid().
const WB=World.walk(null),COLS=6,ROWS=5,LCAP=90,SECTOR=12,PILE=5,eps=1e-8,GRID=2,AREA_MAX=6,DRY_WAIT=1200;
// 1.3.145: 바닥 상한도 생활권 하나였을 때의 값이라, 하루 낙엽을 늘려도 90장에서 막혔다.
// 열린 생활권 수에 맞춰 늘린다. 저장 검증은 지역을 닫아도 열리도록 최대치로 본다.
const cap=s=>Math.round(LCAP*(Obj().leafScale?.(s)??1));
const RAIN_COMPOST=Object.freeze({window:150,dwell:12,rich:22,reserve:4,rootReach:.12,visitReach:.65,uptake:28,overfit:3});
const BASE=COLS*ROWS,DX=(WB.x1-WB.x0)/COLS,DY=(WB.y1-WB.y0)/ROWS;
const MIN_ROW=Math.floor((World.NORTH_PATH.y0-WB.y0)/DY);
const BAMBOO_MIN_ROW=Math.floor((World.OLD_BAMBOO_TOP-WB.y0)/DY);
const MAX_ROW=Math.ceil((World.REGIONS.south.y1-WB.y0)/DY)-1;
const MAX_COL=Math.ceil((World.REGIONS.lakeshore.x1-WB.x0)/DX)-1;
const sectors=[],byCell=new Map();
function addSector(col,row){
 const x0=WB.x0+col*DX,y0=WB.y0+row*DY;
 byCell.set(col+':'+row,sectors.length);
 sectors.push({col,row,x0,y0,x1:x0+DX,y1:y0+DY,cx:x0+DX/2,cy:y0+DY/2});
}
// Keep every original sector ID. New sectors extend the grid without moving saved leaves or piles.
for(let row=0;row<ROWS;row++)for(let col=0;col<COLS;col++)addSector(col,row);
for(let row=MIN_ROW;row<=MAX_ROW;row++)for(let col=0;col<=MAX_COL;col++){
 if(row<0||row>=ROWS||col>=COLS)addSector(col,row);
}
// Append only: sector IDs already present in older saves keep their original coordinates.
for(let row=BAMBOO_MIN_ROW;row<MIN_ROW;row++)for(let col=0;col<=MAX_COL;col++)addSector(col,row);
const original=Array.from({length:BASE},(_,i)=>i);
const extended=i=>i>=BASE;
const MIGRATE_PILES=3;
function rnd(s){let x=s.rng.litter>>>0;x^=x<<13;x^=x>>>17;x^=x<<5;s.rng.litter=x>>>0;return (x>>>0)/4294967296;}
function sectorOf(q,s){
 const y=s?.world?.lowerScrollPreview?World.legacyBambooY(q.y):q.y;
 const c=Math.max(0,Math.min(q.x<=WB.x1?COLS-1:MAX_COL,Math.floor((q.x-WB.x0)/DX)));
 const r=Math.max(BAMBOO_MIN_ROW,Math.min(y<=WB.y1?ROWS-1:MAX_ROW,Math.floor((y-WB.y0)/DY)));
 return byCell.get(c+':'+r);
}
// Stored sector IDs use the original grid. Only its northern geometry moves with the grove.
const groveSectors=sectors.map(b=>{
 const y0=World.bambooY(b.y0),y1=World.bambooY(b.y1);
 return {...b,y0,y1,cy:(y0+y1)/2};
});
const bounds=(i,s)=>s?.world?.lowerScrollPreview?groveSectors[i]:sectors[i];
function neighbor(i,dc,dr){
 const b=bounds(i);
 return b?byCell.get((b.col+dc)+':'+(b.row+dr)):undefined;
}
function adjacent(i){
 return [neighbor(i,-1,0),neighbor(i,1,0),neighbor(i,0,-1),neighbor(i,0,1)]
  .filter(i=>i!==undefined).sort((a,b)=>a-b);
}
function open(s,i){
 const b=bounds(i,s);
 if(!b)return false;
 if(b.y0<World.NORTH_PATH.y1&&World.areaOpen(s,'lower'))
  return World.boxesOverlap(b,World.accessTravel(s));
 return !extended(i)||World.lakeOpen(s)&&World.boxesOverlap(b,World.walk(s));
}
const Obj=()=>typeof module==='object'?require('./objects.js'):globalThis.ForestObjects;
const beds=s=>Obj().patchesOf(s,'litter');
const state=s=>s.objects.litter;
const piles=s=>state(s)?.piles||[];
const leaves=s=>state(s)?.leaves||[];
const bambooFlights=s=>World.areaOpen(s,'lower')?state(s)?.bambooFlights??[]:[];
function pile(s,id){return piles(s).find(p=>p.id===id)||null;}
function carried(s,from){return s.individuals.reduce((v,p)=>v+(p.carriedLeaf&&(from?p.carriedLeaf.pile===from:dep('objects').isPile(p.carriedLeaf.pile))?p.carriedLeaf.amount:0),0);}
// Floor leaves that gate the natural fall: loose leaves, piles and pieces carried from them. The old litter spot is the
// legacy compost heap and does not gate the fall; withSpot adds its raw leaves for "any leaves at all" checks.
function floor(s,withSpot=false){return leaves(s).length+piles(s).reduce((v,p)=>v+p.O,0)+carried(s)+antCarry(s)+(withSpot?beds(s).reduce((v,z)=>v+z.O,0):0);}
// leaves an ant is carrying right now (each L=1, between two sectors)
function antCarry(s){return (s.objects?.creatures?dep('creatures').carried(s):0)+(dep('skills')?.carried?.(s)||0);}   // + leaves 코로나 is carrying (SRS v2.36 SK-04)
function compost(s){return [...piles(s),...beds(s)].reduce((v,p)=>v+p.U,dep('compost-bundle').stored(s));}
function sectorRaw(s,i){
 const p=piles(s).find(p=>p.sector===i);
 // A new shoreline carry may have to return its leaf if the destination changes.
 const reserved=s.objects.creatures?.groups?.filter(g=>g.carry?.reserve&&g.carry.fromSector===i).length??0;
 return leaves(s).filter(l=>l.sector===i).length+(p?p.O+carried(s,p.id):0)+reserved;
}
function ucap(s){const O=dep('objects');return O.litterCap(s);}
function blocked(s,q,pad=.035){
 const Space=dep('spatial');if(!Space.walkable(s,q))return true;
 if(Obj().springs(s).some(z=>Math.hypot(q.x-z.x,(q.y-z.y)*1.6)<.16))return true;
 if(s.patches.some(z=>z.id!=='shelter'&&Math.hypot(q.x-z.x,(q.y-z.y)*1.6)<.11))return true;
 return piles(s).some(p=>Math.hypot(q.x-p.x,(q.y-p.y)*1.6)<pad*2);
}
function spot(s,i,tries=8){
 if(!open(s,i))return null;
 const b=bounds(i,s);
 for(let k=0;k<tries;k++){
  const margin=Math.min(.02,(b.y1-b.y0)/4);
  const q={x:b.x0+.02+(b.x1-b.x0-.04)*rnd(s),y:b.y0+margin+(b.y1-b.y0-2*margin)*rnd(s)};
  if((!extended(i)||!World.inWater(s,q))&&!blocked(s,q))return q;
 }
 return null;
}
function nearbySpot(s,center,radius,accept){
 for(let k=0;k<18;k++){
  const angle=2*Math.PI*rnd(s),r=radius*Math.sqrt(rnd(s));
  const q={x:center.x+Math.cos(angle)*r,y:center.y+Math.sin(angle)*r};
  if(!World.inWater(s,q)&&!blocked(s,q)&&accept(q))return q;
 }
 return null;
}
// Wind blows toward (cos, sin) of wind_dir (same convention as rain drift). The three sectors furthest downwind weigh 2.
function downwind(s){const a=s.weather.wind_dir||0,dx=Math.cos(a),dy=Math.sin(a);return [...Array(COLS*ROWS).keys()].map(i=>{const b=bounds(i);return {i,d:(b.cx-.5)*dx+(b.cy-.53)*dy};}).sort((p,q)=>q.d-p.d||p.i-q.i).slice(0,3).map(x=>x.i);}
function factor(s){
 const E=dep('environment'),w=s.weather,rain=E.precipitation(s,'rain'),snow=E.precipitation(s,'snow');
 const sky=snow>.05?.6:rain>=.6?1.2:rain>.05?1.1:w.kind==='fog'?.85:1,wind=w.wind>=60?2:w.wind>=45?1.5:1;
 return Math.min(2,Math.max(sky,wind));
}
function newPile(s,i,O,at,kind){
 const st=state(s),p={id:'pile:'+st.nextPile++,sector:i,x:at.x,y:at.y,O,U:0,S:50,cap:100,W:0,playBoostUntil:0,born:s.worldTick};
 if(kind==='bamboo')p.kind=kind;
 st.piles.push(p);return p;
}
// Lay one raw leaf (L=1) in sector i at point q. Five loose leaves in a sector become a pile on the fifth landing.
function land(s,i,q,kind){
 const st=state(s),p=piles(s).find(p=>p.sector===i);
 if(p){p.O+=1;return 'pile';}
 const leaf={id:st.nextLeaf++,sector:i,x:q.x,y:q.y,rot:Math.round(rnd(s)*628)/100,moved:0};
 if(kind==='bamboo')leaf.kind=kind;
 st.leaves.push(leaf);
 const here=st.leaves.filter(l=>l.sector===i);
 if(here.length>=PILE){const c={x:here.reduce((v,l)=>v+l.x,0)/here.length,y:here.reduce((v,l)=>v+l.y,0)/here.length};const at=(extended(i)&&World.inWater(s,c)||blocked(s,c,.0))?{x:here.at(-1).x,y:here.at(-1).y}:c;st.leaves=st.leaves.filter(l=>l.sector!==i);newPile(s,i,here.length,at,here.some(l=>l.kind==='bamboo')?'bamboo':undefined);return 'formed';}
 return 'loose';
}
// SRS v2.36 SK-04 코로나 긁어모으기: these loose leaves of one sector become one pile at `at` (or join the sector's pile)
function gather(s,i,ids,at){const st=state(s),take=st.leaves.filter(l=>l.sector===i&&ids.includes(l.id));if(!take.length)return 0;st.leaves=st.leaves.filter(l=>!take.includes(l));
 const p=piles(s).find(p=>p.sector===i);if(p)p.O+=take.length;else{const q=blocked(s,at,.0)?{x:take[0].x,y:take[0].y}:at;newPile(s,i,take.length,q,take.some(l=>l.kind==='bamboo')?'bamboo':undefined);}return take.length;}
function pick(s){
 const down=new Set(downwind(s)),open=[...Array(COLS*ROWS).keys()].filter(i=>sectorRaw(s,i)+1<=SECTOR+eps);if(!open.length)return null;
 const w=open.map(i=>down.has(i)?2:1),total=w.reduce((a,b)=>a+b,0);let r=rnd(s)*total;for(let k=0;k<open.length;k++){r-=w[k];if(r<0)return open[k];}return open.at(-1);
}
// Leaves settle in several places along the banks, the northern trail and the southern meadow.
const SHORE_FALL=[{x:1.43,y:.46},{x:3.10,y:.65}];
const OPEN_FOREST_FALL=[
 ...SHORE_FALL,{x:.78,y:-.48},{x:1.85,y:-.38},{x:.64,y:1.77},{x:2.00,y:1.78}
];
function outerFall(s){
 const count=state(s).fallen;
 if(!World.lakeOpen(s)||(count+1)%3)return null;
 const places=World.southOpen(s)?OPEN_FOREST_FALL:SHORE_FALL;
 // Two outer falls visit each patch before the next turn, so nearby leaves can form piles.
 const outerTurn=Math.floor(count/3),first=Math.floor(outerTurn/2)%places.length;
 for(let i=0;i<places.length;i++){
  const center=places[(first+i)%places.length];
  const leaf=nearbySpot(s,center,.19,q=>{
   const sector=sectorOf(q,s);
   return extended(sector)&&!piles(s).some(p=>p.sector===sector)&&sectorRaw(s,sector)+1<=SECTOR;
  });
  if(leaf)return leaf;
 }
 return null;
}
function fall(s){
 const o=s.objects,st=state(s);if(o.arrivedToday+1>o.dayQuota+eps||floor(s)+1>cap(s)+eps)return;
 const chance=1-Math.exp(-o.dayQuota*factor(s)/1200);if(rnd(s)>=chance)return;
 const outer=outerFall(s),i=outer?sectorOf(outer,s):pick(s);
 const q=outer||(i===null?null:(piles(s).find(p=>p.sector===i)||spot(s,i)));
 if(!q){st.missed++;return;}
 const bed=beds(s).find(z=>z.id!=='litter'&&z.O+1<=SECTOR&&Math.hypot(q.x-z.x,(q.y-z.y)*1.6)<.24);
 if(bed)bed.O+=1;else land(s,i,q);
 o.arrivedToday+=1;o.ledger.leafInput+=1;st.fallen++;
}
// Loose leaves lose momentum on the sheltered side of real tree and rock footprints.
function windBreaks(s,obstacles,angle){
 const dx=Math.cos(angle),dy=Math.sin(angle),aspect=dep('spatial').ASPECT;
 // Ornamental crown variations never change wind shelter for fallen leaves.
 const T=dep('trees'),sizes=new Map(T.active(s).filter(t=>T.stage(t)>=1)
  .map(t=>[t.id,(T.stage(t)===2?T.data(t):T.visual(t)).width]));
 return obstacles.flatMap(o=>{
  if(o.type!=='rock'&&!sizes.has(o.id))return [];
  const face=Math.hypot(o.rx*dx,o.ry*aspect*dy);
  const width=o.type==='rock'?.115:Math.max(.072,Math.min(.16,sizes.get(o.id)*.24));
  return [{x:o.x,y:o.y,dx,dy,aspect,face,width}];
 });
}
function leeVector(p,q){
 const x=p.x-q.x,y=(p.y-q.y)*q.aspect;
 return {forward:x*q.dx+y*q.dy,side:y*q.dx-x*q.dy};
}
function leeDestination(s,leaf,breaks,obstacles){
 const S=dep('spatial');
 let best=null,reach=.23;
 for(const q of breaks){
  const {forward,side}=leeVector(leaf,q);
  if(forward<-.09||forward>q.face+.28||Math.abs(side)>q.width+.12)continue;
  const sideSign=Math.sign(side)||(leaf.id%2?1:-1);
  for(const edge of [.60,.34]){
   const lateral=sideSign*q.width*edge;
   const ahead=q.face+.067+(leaf.id%3)*.012;
   const p={x:q.x+q.dx*ahead-q.dy*lateral,y:q.y+(q.dy*ahead+q.dx*lateral)/q.aspect};
   const i=sectorOf(p,s),pile=piles(s).find(p=>p.sector===i);
   const goal=pile??p,gap=S.distance(leaf,goal);
   const target=leeVector(goal,q);
   if(target.forward<forward-.009||target.forward>q.face+.22||Math.abs(target.side)>q.width||gap<.018||gap>=reach||!open(s,i)||sectorRaw(s,i)+(i===leaf.sector?0:1)>SECTOR+eps||
    World.inWater(s,goal)||(!pile&&blocked(s,goal))||!S.segment(s,leaf,goal,undefined,obstacles))continue;
   reach=gap;best={i,q:goal};
  }
 }
 return best;
}
// Leaf movement keeps the existing per-sector limit and respects the windbreak.
function blow(s){
 const st=state(s),w=s.weather;
 if(w.wind<34||s.worldTick%10)return;
 const autumn=dep('environment').calendar(s).id==='autumn';
 if(w.wind<60&&(!autumn||w.kind==='snow'))return;
 const a=w.wind_dir||0,dx=Math.cos(a),dy=Math.sin(a),dc=Math.abs(dx)>=Math.abs(dy)?Math.sign(dx):0,dr=dc?0:Math.sign(dy);
 const obstacles=autumn?dep('spatial').obstacles(s):[],breaks=autumn?windBreaks(s,obstacles,a):[];
 if(w.wind<60&&!breaks.length)return;
 const chance=w.wind>=70?.30:w.wind>=60?.18:.14;
 for(const l of [...st.leaves].sort((p,q)=>p.id-q.id)){
  if(!st.leaves.includes(l)||s.worldTick-l.moved<30)continue;
  const covered=breaks.some(q=>{
   const v=leeVector(l,q);
   return v.forward>=q.face+.013&&v.forward<q.face+.21&&Math.abs(v.side)<q.width;
  });
  const roll=rnd(s);
  if(roll>=chance*(covered ? .18 : 1))continue;
  const target=leeDestination(s,l,breaks,obstacles);
  if(!target&&w.wind<60)continue;
  const i=target?.i??neighbor(l.sector,dc,dr);
  if(!open(s,i)||sectorRaw(s,i)+(i===l.sector?0:1)>SECTOR+eps)continue;
  const q=target?.q??(piles(s).find(p=>p.sector===i)||spot(s,i,4));
  if(!q)continue;
  st.leaves=st.leaves.filter(x=>x!==l);
  const kind=land(s,i,q,l.kind),moved=kind==='loose'?st.leaves.at(-1):null;
  if(moved){
   moved.id=l.id;moved.rot=l.rot;moved.moved=s.worldTick;
   if(target)moved.drift={x:l.x,y:l.y};
  }
  st.moves++;
 }
}
// Pile moisture follows the forest-floor litter soil (the old litter spot's M and standing water W). 0.6.25: the nearest
// terrain patch (rock, shade, crevice…) gave only 0% or 100% and starved decomposition; the litter soil moves with rain.
function soak(s,p){const local=beds(s);const z=local.reduce((nearest,z)=>!nearest||Math.hypot(z.x-p.x,z.y-p.y)<Math.hypot(nearest.x-p.x,nearest.y-p.y)?z:nearest,null)||s.patches.filter(z=>z.id!=='shelter').sort((a,b)=>Math.hypot(a.x-p.x,a.y-p.y)-Math.hypot(b.x-p.x,b.y-p.y)||a.id.localeCompare(b.id))[0];if(!z)return;p.S=z.cap?100*z.S/z.cap:0;p.cap=100;p.W=z.W;}
function rainCompostEpoch(s){
 const w=s.weather,E=dep('environment');
 if(!(w.lastRainEpoch>0)||w.lastRainEnd<0||s.worldTick-w.lastRainEnd<=0||
    s.worldTick-w.lastRainEnd>RAIN_COMPOST.window||w.kind==='rain'||w.kind==='snow'||
    s.environment.storm||E.precipitation(s,'rain')>0||E.precipitation(s,'snow')>0)return 0;
 return w.lastRainEpoch;
}
function rainCompostReady(s,z,epoch=rainCompostEpoch(s)){
 return !!(epoch&&z&&z.rainEpoch===epoch&&z.rainFedEpoch!==epoch&&z.U>=RAIN_COMPOST.rich&&z.W<=1&&!dep('shelter').cover(s,z));
}
function rainCompostNear(s,p,reach,epoch){
 const distance=z=>Math.hypot(z.x-p.x,(z.y-p.y)*1.6);
 return [...beds(s),...piles(s)].filter(z=>distance(z)<=reach&&rainCompostReady(s,z,epoch)).sort((a,b)=>distance(a)-distance(b));
}
function rainCompostVisits(s,p){
 const epoch=rainCompostEpoch(s),V=dep('vitals');
 if(!epoch||p.rainCompostEpoch===epoch||p.nutrition>V.band(p,'n').hi||p.damage>=10||p.wetRecovery||p.leafRecovery)return [];
 return rainCompostNear(s,p,RAIN_COMPOST.visitReach,epoch).slice(0,2).map(Obj().objectId);
}
function canFinishRainCompost(s,travelSeconds){
 return s.worldTick-s.weather.lastRainEnd+Math.ceil(travelSeconds)+RAIN_COMPOST.dwell<RAIN_COMPOST.window;
}
// Settle after ordinary meals. The short pulse can only use compost still left in its source.
function absorbRainCompost(s,p,unavailable){
 const epoch=rainCompostEpoch(s);
 const still=!unavailable&&p.motion?.distance===0&&['idle','rest','moss','groom','sleep'].includes(p.motion.kind);
 const hi=dep('vitals').band(p,'n').hi;
 const ready=epoch&&still&&p.rainCompostEpoch!==epoch&&p.nutrition<=hi&&
  p.shelter?.phase==='outside'&&!p.stroll?.perch;
 const source=ready?rainCompostNear(s,p,RAIN_COMPOST.rootReach,epoch)[0]:null;
 if(!source){delete p.rainCompostExposure;return 0;}
 const id=Obj().objectId(source),prior=p.rainCompostExposure;
 const seconds=prior?.id===id&&prior.epoch===epoch&&prior.tick===s.worldTick-1?prior.seconds+1:1;
 if(seconds<RAIN_COMPOST.dwell){p.rainCompostExposure={id,epoch,seconds,tick:s.worldTick};return 0;}
 const amount=Math.min(source.U-RAIN_COMPOST.reserve,RAIN_COMPOST.uptake*dep('traits').ofPet(p).nutr,hi+RAIN_COMPOST.overfit-p.nutrition);
 source.U-=amount;
 s.objects.ledger.absorbed+=amount;
 source.rainFedEpoch=p.rainCompostEpoch=epoch;
 p.nutrition+=amount;
 delete p.rainCompostExposure;
 return amount;
}
function rates(s,z){const M=z.cap?100*z.S/z.cap:0,factor=z.W>1||M>85?.2:M<20?.2:M<35?.5:M<=70?1:.5,until=z.id==='litter'?s.objects.playBoostUntil:z.playBoostUntil,boost=until>0&&until>=s.worldTick?3:1;const spring=s.objects?.creatures?dep('creatures').decomposeBoost(s,z.id):1,mult=Math.min(3.75,boost*spring);return {factor,boost,spring,perMinute:.5*factor*mult};}
function decompose(s){
 // N01/P0-1: only piles and the old litter spot decompose; loose leaves do not. Compost above the level's capacity
 // soaks into the soil (recorded outflow), so a full compost store never stops leaves from breaking down and falling.
 const o=s.objects;let room=Math.max(0,ucap(s)-compost(s));
 const go=q=>{const n=Math.min(q.O,rates(s,q).perMinute/60);if(n<=0)return;const keep=Math.min(n,room);q.O-=n;q.U+=keep;room-=keep;o.decomposedTotal+=n;o.ledger.soil=(o.ledger.soil||0)+n-keep;};
 const wetRain=s.weather.kind==='rain'&&s.weather.rainEpoch>0&&dep('environment').precipitation(s,'rain')>=.15;
 for(const p of [...piles(s)].sort((a,b)=>a.id.localeCompare(b.id))){
  soak(s,p);
  if(wetRain&&!dep('shelter').cover(s,p))p.rainEpoch=s.weather.rainEpoch;
  go(p);
 }
 for(const bed of beds(s))go(bed);
 drain(s);
}
/* 1.3.163: 낱잎이 다 삭은 더미는 거름만 들고 영영 남았다 — tidy는 낱잎과 거름이 둘 다 0일 때만
   치운다. 그래서 30게임일에 더미가 66개까지 쌓이고, 숲의 거름이 평균 1.5씩 흩어져 어느 더미도
   한 끼가 되지 못했다(가장 큰 더미도 8.8). 다 삭은 더미의 거름은 가까운 낙엽 자리에 모이고,
   비워진 더미는 tidy가 치운다. 낙엽 자리가 모두 보관 중이면 흙으로 스며든다.
   낙엽이 삭자마자 거름이 흘러가지는 않으므로 하루(DRY_WAIT)를 기다린다. 그동안 윌링키는
   그 더미에서 도시락을 쌀 수 있고, 친구도 먹으러 올 수 있다. 반나절로 잡았을 때는 아직 쓸 수 있는
   거름까지 너무 빨리 쓸어 담아 30게임일 측정에서 물 적정 밖 5.1%·밥 6.7%였고, 하루로 늘리자
   3.0%·2.5%가 됐다. */
function drain(s){
 const o=s.objects,bedList=beds(s);
 for(const p of piles(s)){
  if(p.O>eps){if(p.dry!==undefined)delete p.dry;continue;}
  p.dry??=s.worldTick;
  if(p.U<=eps||s.worldTick-p.dry<DRY_WAIT||inUse(s,p.id))continue;
  const n=Math.min(p.U,rates(s,p).perMinute/60);
  if(n<=0)continue;
  let near=null,best=Infinity;
  for(const b of bedList){const d=Math.hypot(b.x-p.x,(b.y-p.y)*1.6);if(d<best){best=d;near=b;}}
  p.U-=n;
  if(near)near.U+=n;else o.ledger.soil=(o.ledger.soil||0)+n;
 }
}
const inUse=(s,id)=>s.individuals.some(q=>q.objectTask?.object===id||q.carriedLeaf?.pile===id||q.bundleTrip?.source===id);
function tidy(s){const st=state(s);st.piles=st.piles.filter(p=>p.O>eps||p.U>eps||inUse(s,p.id));}
// Wait for a real landing before a leaf enters the stock that friends and ants can collect.
const BAMBOO_CATCHMENTS=Object.freeze([{x:1.13,depth:.60},{x:2.05,depth:.85},{x:1.10,depth:1.59},{x:2.03,depth:1.99}]
  .map(({x,depth})=>({x,y:World.BAMBOO_BAND.y1-depth})));
function bambooFall(s){
 if(!World.areaOpen(s,'lower'))return;
 const st=state(s),pending=st.bambooFlights??=[];
 for(const flight of pending.filter(q=>q.at+q.span<=s.worldTick)){
  const i=sectorOf(flight.to,s),p=piles(s).find(q=>q.sector===i);
  const target=p??flight.to;
  if(floor(s)+1<=cap(s)+eps&&open(s,i)&&sectorRaw(s,i)+1<=SECTOR+eps&&!World.inWater(s,target)&&(p||!blocked(s,target))){
   land(s,i,target,'bamboo');
   s.objects.ledger.leafInput+=1;
  }
 }
 st.bambooFlights=pending.filter(q=>q.at+q.span>s.worldTick);
 if((st.nextBambooFall??0)>s.worldTick||floor(s)+st.bambooFlights.length+1>cap(s)+eps)return;
 const E=dep('environment'),B=Bamboo(),weather=s.weather;
 const wind=weather.wind??0,season=E.calendar(s).id;
 st.nextBambooFall=s.worldTick+(wind>=22?26:55)+Math.floor(rnd(s)*13)+(season==='winter'?20:0);
 const cursor=st.bambooDrift??0;
 const center=BAMBOO_CATCHMENTS[Math.floor(cursor/3)%BAMBOO_CATCHMENTS.length];
 st.bambooDrift=(cursor+1)%(BAMBOO_CATCHMENTS.length*3);
 const sector=sectorOf(center,s),existing=piles(s).find(p=>p.sector===sector);
 const reserved=st.bambooFlights.filter(q=>sectorOf(q.to,s)===sector).length;
 if(!open(s,sector)||sectorRaw(s,sector)+reserved+1>SECTOR+eps)return;
 const target=existing??nearbySpot(s,center,.10,q=>sectorOf(q,s)===sector);
 if(!target)return;
 const angle=weather.wind_dir??0,dx=Math.cos(angle),dy=Math.sin(angle),cycle=B.culmState(s);
 let branch=null,best=.74;
 for(const {o} of B.trunks(s)){
  if(cycle.gone.has(o.id)||cycle.fallen.has(o.id))continue;
  const x=target.x-o.x,y=target.y-o.y,d=Math.hypot(x,y*1.6);
  if(d<.045||d>best||x*dx+y*dy<.012)continue;
  best=d;branch=o;
 }
 const from=branch?{x:branch.x,y:branch.y-branch.h*.62}:{x:target.x-dx*.12,y:target.y-.17-dy*.04};
 if(!World.inside(s,from,World.travelBounds(s)))return;
 st.bambooFlights.push({from,to:{x:target.x,y:target.y},at:s.worldTick,span:3+Math.floor(rnd(s)*2)});
}
function step(s){fall(s);bambooFall(s);blow(s);decompose(s);tidy(s);}
// Layout changes may cover a leaf or pile with a stone or the spring: move it to the nearest open spot in its sector.
function relocate(s){
 for(const l of leaves(s))delete l.drift;
 for(const l of leaves(s))if(blocked(s,l,0)){const q=spot(s,l.sector,12);if(q){l.x=q.x;l.y=q.y;}}
 for(const p of piles(s)){const others=piles(s).filter(x=>x!==p);const stuck=!dep('spatial').walkable(s,p)||Obj().springs(s).some(z=>Math.hypot(p.x-z.x,(p.y-z.y)*1.6)<.16)||s.patches.some(z=>z.id!=='shelter'&&Math.hypot(p.x-z.x,(p.y-z.y)*1.6)<.11);if(stuck){const st=state(s);st.piles=others;const q=spot(s,p.sector,12);st.piles.push(p);if(q){p.x=q.x;p.y=q.y;}}}
}
// 0.7.0: an old save's leaves and piles get their sector numbers on the new 6x5 grid from where they lie. Two piles that
// fall into one new sector: the second keeps its place and takes the nearest free sector number (a pile's sector is its
// bookkeeping cell). A sector left with 5+ loose leaves and no pile forms a pile, as a fifth landing would. Nothing is
// created, lost or moved on the ground.
function regrid(s){const st=state(s);
 const oldSector=q=>sectorOf({x:Math.max(WB.x0,Math.min(WB.x1-eps,q.x)),
  y:Math.max(WB.y0,Math.min(WB.y1-eps,q.y))});
 for(const l of st.leaves)l.sector=oldSector(l);
 const used=new Set();for(const p of [...st.piles].sort((a,b)=>b.O-a.O||a.id.localeCompare(b.id))){let i=oldSector(p);
  if(used.has(i)){const free=original.filter(k=>!used.has(k)).sort((a,b)=>{const A=bounds(a),B=bounds(b);return Math.hypot(A.cx-p.x,A.cy-p.y)-Math.hypot(B.cx-p.x,B.cy-p.y)||a-b;});i=free[0];}
  p.sector=i;used.add(i);}
 for(const i of original){const here=st.leaves.filter(l=>l.sector===i);if(here.length>=PILE&&!used.has(i)){const c={x:here.reduce((v,l)=>v+l.x,0)/here.length,y:here.reduce((v,l)=>v+l.y,0)/here.length};st.leaves=st.leaves.filter(l=>l.sector!==i);newPile(s,i,here.length,c);used.add(i);}}
 for(const g of s.objects?.creatures?.groups||[])if(g.carry?.to)g.carry.to.sector=oldSector(g.carry.to);
 st.grid=GRID;}
function init(s){
 const o=s.objects;if(o.litter){if(o.litter.grid!==GRID)regrid(s);return s;}
 s.rng.litter??=((s.rng.weather^0x6c8e9cf5)>>>0)||1;
 o.litter={version:1,grid:GRID,nextLeaf:1,nextPile:1,leaves:[],piles:[],fallen:0,missed:0,moves:0,migration:null};
 const z=s.patches.find(p=>p.id==='litter');
 if(z&&z.O>eps){
  // An old save's raw leaves become real piles (max 5 x 12) in the sectors nearest the old litter spot. The rest
  // stays on the old spot with its compost. Nothing is created or discarded.
  const order=[...Array(COLS*ROWS).keys()].sort((a,b)=>{const p=bounds(a),q=bounds(b);return Math.hypot(p.cx-z.x,p.cy-z.y)-Math.hypot(q.cx-z.x,q.cy-z.y)||a-b;});
  let moved=0;const from=z.O;
  for(const i of order){if(o.litter.piles.length>=MIGRATE_PILES||z.O<PILE-eps)break;const q=spot(s,i,16);if(!q)continue;const n=Math.min(SECTOR,Math.floor(z.O));z.O-=n;moved+=n;newPile(s,i,n,q);}
  o.litter.migration={tick:s.worldTick,from,moved,kept:z.O,piles:o.litter.piles.length};
 }else if(s.worldTick===0&&z){
  // New game: three real loose leaves (two in a downwind sector, one elsewhere) and compost on the old spot.
  const [a]=downwind(s);for(const i of [a,a]){const q=spot(s,i,16);if(q)land(s,i,q);}
  const other=[...Array(COLS*ROWS).keys()].find(i=>i!==a&&spot(s,i,1));if(other!==undefined){const q=spot(s,other,16);if(q)land(s,other,q);}
 }
 return s;
}
function validate(s){
 const st=state(s),f=(v,max=1e15)=>Number.isFinite(v)&&v>=-eps&&v<=max;if(!st)return;
 if(st.version!==1||(st.grid!==undefined&&st.grid!==GRID)||!Array.isArray(st.leaves)||!Array.isArray(st.piles)||!Number.isSafeInteger(st.nextLeaf)||!Number.isSafeInteger(st.nextPile)||!Number.isInteger(s.rng.litter))throw Error('낙엽 구역 기록을 확인해 주세요.');
 const owned=World.withOwnedAreas(s),bounds=World.travelBounds(owned);
 const recordOpen=i=>open(s,i)||i>=BASE&&sectors[i]?.y0<World.NORTH_PATH.y1&&open(owned,i);
 if(st.nextBambooFall!==undefined&&(!Number.isSafeInteger(st.nextBambooFall)||st.nextBambooFall<0)||
  st.bambooDrift!==undefined&&(!Number.isSafeInteger(st.bambooDrift)||st.bambooDrift<0||st.bambooDrift>=BAMBOO_CATCHMENTS.length*3)||
  st.bambooFlights!==undefined&&(!Array.isArray(st.bambooFlights)||st.bambooFlights.length>4||
   st.bambooFlights.some(q=>!q||!Number.isSafeInteger(q.at)||q.at<0||q.at>s.worldTick||![3,4].includes(q.span)||
    !World.inside(owned,q.from,bounds)||!World.inside(owned,q.to,bounds))))
  throw Error('대숲에서 날아오는 낙엽 기록을 확인해 주세요.');
 const seen=new Set();
 for(const l of st.leaves){if(!Number.isInteger(l.sector)||!recordOpen(l.sector)||!World.inside(owned,l,bounds)||l.kind!==undefined&&l.kind!=='bamboo'||!Number.isFinite(l.rot)||seen.has('l'+l.id)||l.drift&&(!Number.isSafeInteger(l.moved)||l.moved>s.worldTick||!Number.isFinite(l.drift.x)||!Number.isFinite(l.drift.y)||!World.inside(owned,l.drift,bounds)))throw Error('낙엽 구역 기록을 확인해 주세요.');seen.add('l'+l.id);}
 for(const p of st.piles){if(typeof p.id!=='string'||!p.id.startsWith('pile:')||seen.has(p.id)||!Number.isInteger(p.sector)||!recordOpen(p.sector)||!World.inside(owned,p,bounds)||p.kind!==undefined&&p.kind!=='bamboo'||!f(p.O,SECTOR)||!f(p.U)||!f(p.S,100)||!f(p.W)||!f(p.playBoostUntil)||p.dry!==undefined&&(!Number.isSafeInteger(p.dry)||p.dry<0))throw Error('낙엽더미 기록을 확인해 주세요.');seen.add(p.id);}
 const validEpoch=k=>Number.isSafeInteger(k)&&k>0&&k<=(s.weather.rainEpoch||0);
 for(const z of [...beds(s),...st.piles]){
  if(z.rainFedEpoch!==undefined&&!validEpoch(z.rainFedEpoch))throw Error('비 맞은 거름 기록을 확인해 주세요.');
 }
 for(const p of s.individuals){
  const exposure=p.rainCompostExposure;
  const invalidEpoch=p.rainCompostEpoch!==undefined&&!validEpoch(p.rainCompostEpoch);
  const invalidExposure=exposure!==undefined&&(!exposure||typeof exposure.id!=='string'||!validEpoch(exposure.epoch)||
   !Number.isSafeInteger(exposure.tick)||exposure.tick<0||exposure.tick>s.worldTick||
   !Number.isSafeInteger(exposure.seconds)||exposure.seconds<1||exposure.seconds>=RAIN_COMPOST.dwell);
  if(invalidEpoch||invalidExposure)
   throw Error('비 맞은 거름의 영양 흡수 기록을 확인해 주세요.');
 }
 const occupied=new Set();
 for(const p of st.piles){
  if(occupied.has(p.sector))throw Error('낙엽더미 기록을 확인해 주세요.');
  occupied.add(p.sector);
 }
 const counts=new Map();
 for(const l of st.leaves)if(!occupied.has(l.sector)){
  const n=(counts.get(l.sector)||0)+1;
  if(n>=PILE)throw Error('낙엽더미 기록을 확인해 주세요.');
  counts.set(l.sector,n);
 }
 const legacy=st.migration?st.migration.moved:0;
 if(floor(s)>Math.max(LCAP*AREA_MAX,legacy)+1e-6)throw Error('바닥 낙엽이 상한을 넘었어요.');
 if(compost(s)>ucap(s)+(s.objects.overflow||0)+1e-6)throw Error('부식층 영양이 상한을 넘었어요.');
}
return {gather,land,bambooFlights,spot,nearbySpot,adjacent,open,extended,antCarry,COLS,ROWS,LCAP,cap,SECTOR,PILE,init,step,relocate,validate,floor,compost,sectorOf,bounds,downwind,factor,rates,pile,piles,leaves,sectorRaw,rainCompostReady,rainCompostVisits,canFinishRainCompost,absorbRainCompost};
});
