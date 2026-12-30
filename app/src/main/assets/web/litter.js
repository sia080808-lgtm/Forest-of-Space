(function(root,factory){const api=factory();if(typeof module==='object')module.exports=api;else root.ForestLitter=api;})(globalThis,function(){
'use strict';
const World=typeof module==='object'?require('./world.js'):globalThis.ForestWorld;
const Bamboo=()=>typeof module==='object'?require('./bamboo-grove.js'):globalThis.ForestBambooGrove;
// ECO24-L01~L06 / N01~N05 step 1 (0.6.20): natural leaf fall into 12 fixed world sectors, loose leaves, piles,
// pile decomposition, and the one-time move of an old save's raw leaves into real piles. No creatures yet.
const dep=n=>typeof module==='object'?require('./'+n+'.js'):globalThis[{spatial:'ForestSpace',environment:'ForestEnvironment',objects:'ForestObjects',creatures:'ForestCreatures',skills:'ForestSkills',trees:'ForestTrees',shelter:'ForestShelter',vitals:'ForestVitals',traits:'ForestTraits','compost-bundle':'ForestCompostBundle',silvergrass:'ForestSilvergrass','meadow-gobi':'ForestMeadowGobi','meadow-puddles':'ForestMeadowPuddles'}[n]];
// 0.7.0 넓은 숲: 6x5 sectors over the forest's walkable ground (cells about as big as the old 4x3 garden cells); the floor
// leaf cap grows with the area (40 -> 90). Old saves are re-sectored once on load (grid 2), see regrid().
const WB=World.walk(null),COLS=6,ROWS=5,LCAP=90,SECTOR=12,PILE=5,eps=1e-8,GRID=2,AREA_MAX=6,DRY_WAIT=1200;
// 1.3.145: 바닥 상한도 생활권 하나였을 때의 값이라, 하루 낙엽을 늘려도 90장에서 막혔다.
// 열린 생활권 수에 맞춰 늘린다. 저장 검증은 지역을 닫아도 열리도록 최대치로 본다.
const cap=s=>Math.round(LCAP*(Obj().leafScale?.(s)??1));
const RAIN_COMPOST=Object.freeze({window:150,dwell:12,rich:22,reserve:4,rootReach:.12,visitReach:.65,uptake:28,overfit:3});
const BASE=COLS*ROWS,DX=(WB.x1-WB.x0)/COLS,DY=(WB.y1-WB.y0)/ROWS;
const MIN_ROW=Math.floor((World.NORTH_PATH.y0-WB.y0)/DY);
const BAMBOO_MIN_ROW=Math.floor((World.NORTH_PATH.y0-3-WB.y0)/DY);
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
/* 겨울 억새(docs/silvergrass-winter): 바람들판은 남쪽 숲 끝보다 아래라, 그 좌표가 모두 남쪽 마지막 행으로
   몰렸다(멀리 떨어진 두 군락이 한 구역). 바람들판 구역을 맨 뒤에 붙인다 — 이미 저장된 구역 번호는 그대로다.
   숲 쪽 구역과는 이웃하지 않는다: 강풍·개미가 낙엽을 들판으로 넘기지 않고, 억새 잎도 숲으로 가지 않는다. */
const MEADOW_BASE=sectors.length;
const MEADOW_ROW0=Math.floor((World.MEADOW_BAND.y0-WB.y0)/DY),MEADOW_ROW1=Math.ceil((5.02-WB.y0)/DY)-1;
for(let row=MEADOW_ROW0;row<=MEADOW_ROW1;row++)for(let col=0;col<=MAX_COL;col++)addSector(col,row);
const meadowSector=i=>i>=MEADOW_BASE;
const original=Array.from({length:BASE},(_,i)=>i);
const extended=i=>i>=BASE;
const MIGRATE_PILES=3;
function rnd(s){let x=s.rng.litter>>>0;x^=x<<13;x^=x>>>17;x^=x<<5;s.rng.litter=x>>>0;return (x>>>0)/4294967296;}
// Sector IDs belong to the original grid. Project its bounds and invert only lookups.
const mapY=World.layout?.mapY??(y=>y),sourceY=World.layout?.sourceY??(y=>y);
function sectorOf(q,s){
 if(q.y>=World.MEADOW_BAND.y0)return byCell.get(Math.max(0,Math.min(MAX_COL,Math.floor((q.x-WB.x0)/DX)))+':'+
  Math.max(MEADOW_ROW0,Math.min(MEADOW_ROW1,Math.floor((sourceY(q.y)-WB.y0)/DY))));
 const y=s?.world?.lowerScrollPreview?World.legacyBambooY(sourceY(q.y)):sourceY(q.y);
 const c=Math.max(0,Math.min(q.x<=WB.x1?COLS-1:MAX_COL,Math.floor((q.x-WB.x0)/DX)));
 const r=Math.max(BAMBOO_MIN_ROW,Math.min(y<=WB.y1?ROWS-1:MAX_ROW,Math.floor((y-WB.y0)/DY)));
 return byCell.get(c+':'+r);
}
// Stored sector IDs use the original grid. Only its northern geometry moves with the grove.
const remap=f=>sectors.map(b=>{
 const y0=mapY(f(b.y0)),y1=mapY(f(b.y1));
 return {...b,y0,y1,cy:(y0+y1)/2};
});
const groveSectors=remap(World.bambooY),baseSectors=World.layout?remap(y=>y):sectors;
const bounds=(i,s)=>s?.world?.lowerScrollPreview?groveSectors[i]:baseSectors[i];
function neighbor(i,dc,dr){
 const b=bounds(i);
 const j=b?byCell.get((b.col+dc)+':'+(b.row+dr)):undefined;
 return j!==undefined&&meadowSector(j)!==meadowSector(i)?undefined:j;
}
function adjacent(i){
 return [neighbor(i,-1,0),neighbor(i,1,0),neighbor(i,0,-1),neighbor(i,0,1)]
  .filter(i=>i!==undefined).sort((a,b)=>a-b);
}
function open(s,i){
 const b=bounds(i,s);
 if(!b)return false;
 if(meadowSector(i))return World.areaOpen(s,'meadow');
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
// 억새 잎과 억새 더미는 세지 않는다: 숲 바닥이 가득 차도(가을 C03 에서 314/315) 들판의 억새는 떨어지고,
// 억새가 숲의 낙엽 몫을 줄이지도 않는다. 억새는 제 한도(하루 장수, 자리 둘, 구역당 SECTOR)로 묶인다.
function floor(s,withSpot=false){return leaves(s).filter(l=>l.kind!==SILVER.kind).length+piles(s).reduce((v,p)=>v+(p.kind===SILVER.kind?0:p.O),0)+carried(s)+antCarry(s)+(withSpot?beds(s).reduce((v,z)=>v+z.O,0):0);}
// leaves an ant is carrying right now (each L=1, between two sectors)
function antCarry(s){return (s.objects?.creatures?dep('creatures').carried(s):0)+(dep('skills')?.carried?.(s)||0);}   // + leaves 코로나 is carrying (SRS v2.36 SK-04)
// 억새 거름은 숲의 거름 한도에 들지 않는다(아래 decompose 참고).
function compost(s){return [...piles(s),...beds(s)].reduce((v,p)=>v+(p.kind===SILVER.kind?0:p.U),dep('compost-bundle').stored(s));}
// The nutrient stain is edible but must not reserve a loose-leaf landing
// or make a wind-blown leaf target a nonexistent heap.
const leafPile=(s,i)=>piles(s).find(p=>p.sector===i&&(!p.fernHumus||p.O>eps));
function sectorRaw(s,i){
 const p=piles(s).find(p=>p.sector===i);
 // A new shoreline carry may have to return its leaf if the destination changes.
 const reserved=s.objects.creatures?.groups?.filter(g=>g.carry?.reserve&&g.carry.fromSector===i).length??0;
 return leaves(s).filter(l=>l.sector===i).length+(p?p.O+carried(s,p.id):0)+reserved;
}
function ucap(s){const O=dep('objects');return O.litterCap(s);}
function blocked(s,q,pad=.035,ignore=null){
 const Space=dep('spatial');if(!Space.walkable(s,q))return true;
 if(Obj().springs(s).some(z=>Math.hypot(q.x-z.x,(q.y-z.y)*1.6)<.16))return true;
 if(s.patches.some(z=>z.id!=='shelter'&&Math.hypot(q.x-z.x,(q.y-z.y)*1.6)<.11))return true;
 return piles(s).some(p=>p!==ignore&&(!p.fernHumus||p.O>eps)&&Math.hypot(q.x-p.x,(q.y-p.y)*1.6)<pad*2);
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
/* 겨울 억새 — 늦가을과 겨울에 바람들판의 다 자란 억새에서 마른 잎이 떨어져 한 자리에 모이고, 기존 낙엽더미로 삭는다.
   수치의 근거와 측정은 docs/silvergrass-winter/silvergrass.md. 날·자리·보충 기준만 여기서 정하고 분해·식사·운반은 기존 규칙이다. */
const SILVER=Object.freeze({kind:'silvergrass',day:5,autumn:5,sites:2,need:1.5,check:60,first:15,gap:45,windy:30,calm:60,lateAutumn:2/3});
// 상태 없는 난수: 같은 저장이면 같은 값. 낙엽 난수(s.rng.litter)는 건드리지 않는다.
function chance(s,salt){let x=(Math.imul(s.worldTick+1,2654435761)^Math.imul(salt+7,40503)^(state(s).nextLeaf<<7))>>>0;x^=x<<13;x>>>=0;x^=x>>>17;x^=x<<5;return (x>>>0)/4294967296;}
const pileKind=list=>list.some(l=>l.kind==='bamboo')?'bamboo':list.some(l=>l.kind===SILVER.kind)?SILVER.kind:undefined;
function newPile(s,i,O,at,kind){
 const st=state(s),p={id:'pile:'+st.nextPile++,sector:i,x:at.x,y:at.y,O,U:0,S:50,cap:100,W:0,playBoostUntil:0,born:s.worldTick};
 if(kind)p.kind=kind;
 // 억새 더미는 들어온 잎의 누계를 적는다. 그림 단계는 (put-O)/put 로 정한다 — 먹어서 준 거름으로 따지면 먹을 때마다 새 잎으로 보인다.
 if(kind===SILVER.kind){p.put=O;p.look=st.nextPile%3;}
 st.piles.push(p);return p;
}
// One uncut frond supplies the same compost as one fully decayed leaf.
// Pool nearby nutrients so a large patch of ferns does not spawn a pile per root.
// Do not roll the litter RNG, consume the fall quota or add a craftable leaf.
function compostFrond(s,root){
 const o=s.objects,room=Math.max(0,ucap(s)-compost(s)),amount=Math.min(1,room);
 let target=null;
 if(amount>eps){
  const sector=sectorOf(root,s);
  let best=.31;
  for(const p of piles(s)){
   if(!p.fernHumus||p.kind===SILVER.kind||!World.areaContains(s,p))continue;
   const d=Math.hypot(root.x-p.x,1.6*(root.y-p.y));
   if(d<best){target=p;best=d;}
  }
  if(!target){
   // One pile per sector. Search outwards from the root on the dry bank.
   for(let k=0;k<25;k++){
    const r=k===0?0:k<=8?.075:k<=16?.145:.21,t=k*2.39996323;
    const q={x:root.x+r*Math.cos(t),y:root.y+r*Math.sin(t)/1.6};
    const i=k?sectorOf(q,s):sector;
    if(!open(s,i)||meadowSector(i)||!World.inside(s,q,World.accessTravel(s))||World.inWater(s,q)||
       World.inStream(s,q)||World.streamFlooded(s,q)||blocked(s,q))continue;
    const existing=piles(s).find(p=>p.sector===i);
    if(existing){if(!existing.fernHumus)continue;target=existing;break;}
    target=newPile(s,i,0,q);target.fernHumus=true;
    break;
   }
  }
 }
 if(target){
  target.U+=amount;
  delete target.dry;
 }
 o.decomposedTotal++;
 o.ledger.leafInput++;
 o.ledger.soil=(o.ledger.soil||0)+(target?1-amount:1);
}
// Cut fronds become one ordinary fallen leaf. Respect the same local and
// global budgets as a natural fall, including bamboo leaves already in flight.
function dropFrond(s,plant){
 const flights=state(s).bambooFlights??[];
 if(floor(s)+flights.length+1>cap(s)+eps)throw Error('먼저 숲에 쌓인 낙엽을 조금 정리해 주세요.');
 const accepts=q=>{
  const i=sectorOf(q,s);
  return open(s,i)&&!meadowSector(i)&&!World.inStream(s,q)&&!World.streamFlooded(s,q)&&
   sectorRaw(s,i)+flights.filter(f=>sectorOf(f.to,s)===i).length+1<=SECTOR+eps;
 };
 const spot=nearbySpot(s,plant,.085,accepts)??nearbySpot(s,plant,.23,accepts);
 if(!spot)throw Error('근처에 낙엽을 놓을 마른 땅이 필요해요.');
 land(s,sectorOf(spot,s),spot);
 s.objects.ledger.leafInput++;
}
// Lay one raw leaf (L=1) in sector i at point q. Five loose leaves in a sector become a pile on the fifth landing.
function land(s,i,q,kind){
 const st=state(s),p=piles(s).find(p=>p.sector===i);
 // A fern's humus alone must not turn the first loose leaf into a heap.
 if(p&&(!p.fernHumus||p.O>eps)){p.O+=1;if(p.put!==undefined)p.put+=1;return 'pile';}
 // 억새 잎은 낙엽 난수를 쓰지 않는다(다른 지역의 난수 순서를 바꾸지 않는다).
 const leaf={id:st.nextLeaf++,sector:i,x:q.x,y:q.y,rot:kind===SILVER.kind?Math.round(chance(s,st.nextLeaf)*628)/100:Math.round(rnd(s)*628)/100,moved:0};
 if(kind)leaf.kind=kind;
 st.leaves.push(leaf);
 const here=st.leaves.filter(l=>l.sector===i);
 if(p&&here.length>=PILE){
  st.leaves=st.leaves.filter(l=>l.sector!==i);
  p.O+=here.length;p.born=s.worldTick;
  if(pileKind(here)==='bamboo')p.kind='bamboo';
  return 'formed';
 }
 if(here.length>=PILE){const c={x:here.reduce((v,l)=>v+l.x,0)/here.length,y:here.reduce((v,l)=>v+l.y,0)/here.length};const at=(extended(i)&&World.inWater(s,c)||blocked(s,c,.0))?{x:here.at(-1).x,y:here.at(-1).y}:c;st.leaves=st.leaves.filter(l=>l.sector!==i);newPile(s,i,here.length,at,pileKind(here));return 'formed';}
 return 'loose';
}
// SRS v2.36 SK-04 코로나 긁어모으기: these loose leaves of one sector become one pile at `at` (or join the sector's pile)
function gather(s,i,ids,at){const st=state(s),take=st.leaves.filter(l=>l.sector===i&&ids.includes(l.id));if(!take.length)return 0;st.leaves=st.leaves.filter(l=>!take.includes(l));
 const p=piles(s).find(p=>p.sector===i);if(p){p.O+=take.length;if(p.put!==undefined)p.put+=take.length;}else{const q=blocked(s,at,.0)?{x:take[0].x,y:take[0].y}:at;newPile(s,i,take.length,q,pileKind(take));}return take.length;}
function pick(s){
 const down=new Set(downwind(s)),open=[...Array(COLS*ROWS).keys()].filter(i=>sectorRaw(s,i)+1<=SECTOR+eps);if(!open.length)return null;
 const w=open.map(i=>down.has(i)?2:1),total=w.reduce((a,b)=>a+b,0);let r=rnd(s)*total;for(let k=0;k<open.length;k++){r-=w[k];if(r<0)return open[k];}return open.at(-1);
}
// The original garden stays self-sufficient until a neighbouring habitat
// opens. After that, share the same leaf budget among small, uneven drifts.
// A drift is a loose centre, not a new sector or a saved resource.
const mossDrifts=[
 [-.07,.08],[.13,.01],[.64,.035],[1.13,.18],
 [-.04,.53],[1.04,.77],[.17,.98],[.76,1.05],
 [.90,.34],[.22,.45]
];
const ROCK_SITE=8,TREE_SITE=9;
const clearing=q=>((q.x-.5)/.275)**2+((q.y-.54)/.19)**2<1;
// Reserve two of the ten sites for cover. A moved or planted tree changes
// future landings only. No live heap, meal or ant destination is displaced.
function mossPoint(s,index){
 const [x,y]=mossDrifts[index];
 if(index<ROCK_SITE)return {x,y};
 const inGrove=p=>World.inside(s,p,WB);
 const trees=dep('trees');
 const tree=index===TREE_SITE&&trees.active(s).find(t=>inGrove(t)&&trees.stage(t)>=1);
 const cover=tree||Obj().patchesOf(s,index===ROCK_SITE?'rock':'crevice').find(inGrove);
 if(cover){
  const side=cover.x<.5?-1:1;
  for(const dir of [side,-side]){
   const q={x:cover.x+dir*(tree ? .125 : .16),y:cover.y+.024};
   if(inGrove(q)&&!clearing(q))return q;
  }
 }
 return {x,y};
}
const shoreDrifts=[[1.40,.46],[1.61,.99],[2.41,1.15],[3.10,.59],[3.09,.75],[2.97,.13]];
const northDrifts=[[.06,-.31],[.75,-.39],[.97,-.31],[1.86,-.37],[2.29,-.30],[2.95,-.39]];
const groveEdge=[[.72,-.55],[1.95,-.69]];
// South sites use a fraction of the available ground, measured from the
// forest edge to the actual creek, then from the far bank to the tall grass.
const southDrifts=[
 [-.07,.18],[.11,.34],[.38,.14],[.69,.48],[.94,.19],[1.37,.27],
 [1.66,.12],[1.92,.43],[2.30,.18],[2.68,.31],[3.04,.12],
 [.06,.71],[.38,.84],[.55,.60],[.83,.76],[1.20,.60],[1.46,.82],
 [1.95,.79],[2.23,.59],[2.59,.74],[2.82,.54],[3.13,.82]
];
const farDrifts=[[-.06,.21],[.28,.41],[.53,.19],[.89,.24],[1.13,.72],
 [1.55,.32],[1.95,.16],[2.23,.41],[2.55,.68],[2.88,.23]];
function bankY(line,x){
 let lo=0,hi=line.length-1;
 while(hi-lo>1){
  const mid=(lo+hi)>>1;
  if(line[mid].x<x)lo=mid;else hi=mid;
 }
 const a=line[lo],b=line[hi];
 return a.y+(b.y-a.y)*(x-a.x)/Math.max(1e-6,b.x-a.x);
}
function driftPoint(s,group,x,y,line){
 if(group!==southDrifts&&group!==farDrifts)return {x,y};
 const edge=World.REGIONS.south.y0;
 if(!line)return {x,y:edge+y*(World.accessTravel(s).y1-edge)};
 const bank=bankY(line,x);
 return {x,y:group===farDrifts?bank+(World.MEADOW_BAND.y0-bank)*y:edge+(bank-edge)*y};
}
function clearDrift(s,q,group,line){
 if(!World.inside(s,q,World.accessTravel(s))||!World.areaContains(s,q)||!World.travelSite(s,q)||World.inWater(s,q))return false;
 if(group===mossDrifts&&clearing(q))return false;
 if(group===northDrifts&&q.y>=World.NORTH_PATH.y1||group===groveEdge&&q.y>=World.BAMBOO_BAND.y1)return false;
 if(group===southDrifts||group===farDrifts){
  if(q.y<=World.REGIONS.south.y0||q.y>=World.MEADOW_BAND.y0)return false;
  if(line){
   if((group===farDrifts?1:-1)*(q.y-bankY(line,q.x))<.07||World.streamFlooded(s,q))return false;
   const b=World.creekClue(s);
   if(b?.opened!=null&&!b.stored){
    const stone=World.brookStone(s),mouth=World.brookMouth(s,stone);
    if(q.y>=stone.y-.04&&q.y<=mouth.y&&Math.abs(q.x-World.brookX(q.y,mouth,stone))<.085)return false;
   }
  }
 }
 return true;
}
function driftGroups(s){
 const lake=World.areaOpen(s,'lakeshore'),north=World.areaOpen(s,'north');
 if(!lake&&!north)return {groups:[[mossDrifts,22]],line:null};
 const line=World.areaOpen(s,'creek')?World.streamGeometry(s)?.main:null;
 const groups=[[mossDrifts,22]];
 if(lake)groups.push([shoreDrifts,8]);
 if(World.areaOpen(s,'south'))groups.push([southDrifts,42]);
 if(line)groups.push([farDrifts,17]);
 if(north)groups.push([northDrifts,9],[groveEdge,2]);
 return {groups,line};
}
// Use the same pockets on load and when a new leaf falls. Offsets depend on
// the garden, not the clock. Planted trees and relocated props participate.
function pocketZone(s,q,line){
 switch(World.regionAt(s,q)){
  case 'forest':return mossDrifts;
  case 'lakeshore':return shoreDrifts;
  case 'north':return northDrifts;
  case 'lower':return groveEdge;
  case 'south':return line&&q.y>bankY(line,q.x)?farDrifts:southDrifts;
 }
}
function pockets(s,sites,line){
 const cover=[],wild=[],gap=[];
 let seed=(s.createdAt^0x6f31a7)>>>0;
 const noise=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)-.5;
 function add(list,x,y,spread=.046){
  const q={x:x+noise()*spread,y:y+noise()*spread*.66};
  if(pocketZone(s,q,line)===sites)list.push(q);
 }
 function around(p,offsets){
  for(const [x,y] of offsets)add(cover,p.x+x,p.y+y);
 }
 if(sites!==groveEdge){
  for(const t of dep('trees').active(s)){
   if(pocketZone(s,t,line)!==sites)continue;
   const d=(t.x<.22||t.x<2.7&&noise()>0)?1:-1;
   around(t,[[d*.128,.033],[d*.224,-.036],[-d*.137,.067]]);
  }
  for(const f of s.shelters?.facilities||[]){
   const d=f.flip?-1:1;
   around(f,[[-d*(.23+.04*(f.level-1)),.012],[-d*.13,.074]]);
  }
  for(const p of Obj().springs(s))around(p,[[-.188,-.051],[-.103,.105]]);
  for(const [type,offsets] of [
   ['rock',[[.143,.04],[.239,-.028]]],
   ['crevice',[[-.097,-.083],[-.171,.023]]],
   ['shade',[[.133,.012],[-.152,.06]]],
   ['moss',[[-.133,.034],[.116,.057]]]
  ])for(const p of Obj().patchesOf(s,type))around(p,offsets);
 }
 if(sites===mossDrifts){
  for(const [x,y] of [[.319,1.093],[1.052,.172],[.944,.934],[-.107,.93],[1.112,.65],[.41,1.088]])add(wild,x,y,.098);
  add(gap,.627,.071,.09);add(gap,.55,.934,.13);
 }else{
  if(sites===shoreDrifts){
   const {cx,cy,ru,rv}=World.LAKE;
   for(const angle of [3.72,2.29,.52,5.52,2.99,1.38,4.45,.17,2.58,5.31,1.15,3.48]){
    const r=1.14+noise()*.105;
    add(cover,cx+Math.cos(angle)*ru*r,cy+Math.sin(angle)*rv*r);
   }
  }
  sites.forEach(([x,y],i)=>{
   const q=driftPoint(s,sites,x,y,line);
   add(i%5===3?gap:wild,q.x,q.y,.136);
  });
 }
 return [cover,wild,gap];
}
// Reposition existing groups inside their own habitat and bank. Retain
// every record and use only sectors freed by this group or previously empty.
function settle(s,zones,line,occupied,held){
 for(const z of zones){
  const sites=z.sites,items=z.items;
  if(!items.length||sites===groveEdge)continue;
  const lists=pockets(s,sites,line),used=new Set(),near=[];
  const safe=q=>pocketZone(s,q,line)===sites&&clearDrift(s,q,sites,line)&&!blocked(s,q,0);
  const target=Math.round(items.length*.7);
  
  // First fill sites in their own bookkeeping cells, then open cells.
  const remaining=new Set(items);
  function place(q,group){
   const sector=sectorOf(q,s),old=group.items[0].sector;
   if(used.has(sector)||held.has(sector)||sector!==old&&occupied.has(sector)||!open(s,sector))return false;
   // Keep distant pairs from extending a conspicuous row or column.
   if(near.filter(p=>Math.abs(p.x-q.x)<.078).length>=2||
      near.filter(p=>Math.abs(p.y-q.y)<.043).length>=2)return false;
   if(near.some(p=>Math.hypot(p.x-q.x,1.6*(p.y-q.y))<.128)||!safe(q))return false;
   if(stillBusy.some(p=>Math.hypot(p.x-q.x,1.6*(p.y-q.y))<.11))return false;
   occupied.delete(old);occupied.add(sector);used.add(sector);near.push(q);
   group.items.forEach((p,k)=>{
    const t={x:q.x+.043*Math.cos(k*2.4),y:q.y+.029*Math.sin(k*2.4)};
    const at=k&&sectorOf(t,s)===sector&&safe(t)?t:q;
    p.x=at.x;p.y=at.y;p.sector=sector;delete p.drift;
   });
   remaining.delete(group);return true;
  }
  const stillBusy=piles(s).filter(p=>held.has(p.sector)||p.kind);
  function fill(list,limit){
   let n=0;
   for(const q of list){
    if(!remaining.size||n>=limit)break;
    const sector=sectorOf(q,s);
    const group=occupied.has(sector)?items.find(a=>remaining.has(a)&&a.items[0].sector===sector):remaining.values().next().value;
    if(group&&place(q,group))n++;
   }
   return n;
  }
  const anchored=fill(lists[0],target);
  fill(lists[1],Math.ceil(items.length*.2)+target-anchored);
  fill(lists[2],1);
  fill(lists.flat(),remaining.size);
 }
}
// 1.3.257: move existing records, never replay land() or consume the world's RNG.
// An occupied sector stays together so a return trip, loose-leaf limit or
// compost ledger cannot be invalidated by the move.
function redistributeOnce(s){
 const st=state(s);
 if(!st||st.pocketsPlaced&&st.driftsPlaced)return;
 const distribute=!st.driftsPlaced;
 st.pocketsPlaced=true;
 st.driftsPlaced=true;
 const {groups,line}=driftGroups(s);
 if(!s.started&&groups.length===1)return;
 const zones=groups.map(([sites,weight])=>({sites,weight,stock:0,items:[],spots:[]}));
 const zone=q=>pocketZone(s,q,line);
 const occupied=new Set(),held=new Set(),busy=new Set(),cells=new Map();
 busy.add(s.world?.squirrelVisit?.pile);
 for(const g of s.objects.creatures?.groups||[]){
  held.add(g.stockpile?.sector);held.add(g.carry?.fromSector);held.add(g.carry?.to?.sector);
  busy.add(g.pile);
 }
 for(const p of s.individuals){
  if(p.skill?.k==='rake'&&!p.skill.brook){
   held.add(p.skill.sector);
   for(const l of st.leaves)if(p.skill.ids?.includes(l.id)||p.skill.anchor===l.id)held.add(l.sector);
  }
  busy.add(p.rainCompostExposure?.id);
 }
 for(const q of [...st.piles,...st.leaves]){
  occupied.add(q.sector);
  if(q.kind||inUse(s,q.id)||busy.has(q.id)||!World.areaContains(s,q))held.add(q.sector);
  if(!cells.has(q.sector))cells.set(q.sector,[]);
  cells.get(q.sector).push(q);
 }
 for(const [i,items] of cells){
  const z=zones.find(z=>z.sites===zone(items[0]));
  if(!z||items.some(q=>q.kind||zone(q)!==z.sites))continue;
  const amount=items.reduce((v,q)=>v+(q.O===undefined?1:q.O+q.U),0);
  z.stock+=amount;
  if(!held.has(i)&&amount>eps)z.items.push({items,amount});
 }
 const total=zones.reduce((n,z)=>n+z.stock,0),weights=zones.reduce((n,z)=>n+z.weight,0);
 if(!total)return;
 if(!distribute||groups.length===1)return settle(s,zones,line,occupied,held);
 for(const z of zones){
  z.need=total*z.weight/weights-z.stock;
  z.donor=z.need<0;
  if(z.need<=0)continue;
  const sites=z.sites;
  // Sample each centre before looking nearby. A blocked site costs no leaves.
  for(const [dx,dy] of [[0,0],[.115,.055],[-.115,-.055],[.065,-.10],[-.065,.10]]){
   sites.forEach(([x,y],index)=>{
    const c=sites===mossDrifts?mossPoint(s,index):driftPoint(s,sites,x,y,line);
    const q={x:c.x+dx,y:c.y+dy},i=sectorOf(q,s);
    if(occupied.has(i)||held.has(i)||!open(s,i)||zone(q)!==sites||!clearDrift(s,q,sites,line)||blocked(s,q))return;
    z.spots.push({...q,sector:i});
   });
  }
 }
 for(const src of zones){
  if(!src.donor)continue;
  // Clear the middle first, then fit whole piles to the remaining deficit.
  src.items.sort((a,b)=>(src.sites===mossDrifts&&Number(clearing(b.items[0]))-Number(clearing(a.items[0])))||b.amount-a.amount);
  for(const {items,amount} of src.items){
   if(amount>-2*src.need||src.sites===mossDrifts&&src.stock-amount<eps)continue;
   let dest;
   for(const z of zones){
    if(z.need<amount/2||dest&&z.need<=dest.need)continue;
    while(z.spots.length&&(occupied.has(z.spots[0].sector)||blocked(s,z.spots[0])))z.spots.shift();
    if(z.spots.length)dest=z;
   }
   if(!dest)continue;
   const spot=dest.spots.shift();
   occupied.delete(items[0].sector);occupied.add(spot.sector);
   items.forEach((q,k)=>{
    const offset={x:spot.x+.026*Math.cos(k*2.4),y:spot.y+.017*Math.sin(k*2.4)};
    const spread=k&&sectorOf(offset,s)===spot.sector&&zone(offset)===dest.sites&&clearDrift(s,offset,dest.sites,line)&&!blocked(s,offset,0);
    Object.assign(q,spot,spread?offset:null);
    delete q.drift;
   });
   src.stock-=amount;src.need+=amount;dest.need-=amount;
  }
 }
 for(const z of zones)z.items=[];
 for(const [i,items] of cells){
  if(held.has(i))continue;
  const z=zones.find(z=>z.sites===zone(items[0]));
  if(z&&items.every(p=>zone(p)===z.sites))z.items.push({items});
 }
 settle(s,zones,line,occupied,held);
}

function driftFall(s){
 const {groups,line}=driftGroups(s);

 // Start with a weighted region, then try its neighbouring sites before
 // overflowing elsewhere. A closed, flooded or full patch costs no leaves.
 let roll=rnd(s)*groups.reduce((v,g)=>v+g[1],0),first=0;
 while(first<groups.length-1&&(roll-=groups[first][1])>=0)first++;
 for(let n=0;n<groups.length;n++){
  const sites=groups[(first+n)%groups.length][0];
  const bins=pockets(s,sites,line),roll=rnd(s),top=roll<.7?0:roll<.9?1:2;
  const list=bins[top].length?bins[top]:bins[1],start=Math.floor(rnd(s)*list.length);
  for(let j=0;j<list.length;j++){
   const center=list[(start+j)%list.length],i=sectorOf(center,s);
   if(!open(s,i)||sectorRaw(s,i)+1>SECTOR+eps)continue;
   const p=leafPile(s,i);
   if(p){
    if(p.kind===undefined&&pocketZone(s,p,line)===sites&&clearDrift(s,p,sites,line))return p;
    continue;
   }
   const loose=leaves(s).find(p=>p.sector===i);
   if(loose&&(loose.kind||pocketZone(s,loose,line)!==sites||!clearDrift(s,loose,sites,line)))continue;
   const q={x:center.x+(rnd(s)-.5)*.085,y:center.y+(rnd(s)-.5)*.052};
   if(sectorOf(q,s)===i&&pocketZone(s,q,line)===sites&&clearDrift(s,q,sites,line)&&!blocked(s,q))return q;
  }
  const fallback=Math.floor(rnd(s)*sites.length);
  for(let j=0;j<sites.length;j++){
   const index=(fallback+j)%sites.length,[x,y]=sites[index];
   const center=sites===mossDrifts?mossPoint(s,index):driftPoint(s,sites,x,y,line);
   const i=sectorOf(center,s);
   if(!open(s,i)||sectorRaw(s,i)+1>SECTOR+eps)continue;
   const p=leafPile(s,i);
   if(p){
    if(p.kind!==undefined||!clearDrift(s,p,sites,line))continue;
    // A few windblown singles beyond the core keep ant routes supplied
    // without making another row of piles or increasing the daily quota.
    if(sites!==mossDrifts&&sites!==groveEdge&&rnd(s)<.17){
     const a=(s.weather.wind_dir||0)+3*(rnd(s)-.5);
     const q={x:p.x+.17*Math.cos(a),y:p.y+.106*Math.sin(a)},next=sectorOf(q,s);
     if(next!==i&&open(s,next)&&!leafPile(s,next)&&sectorRaw(s,next)<2&&
        clearDrift(s,q,sites,line)&&!blocked(s,q))return q;
    }
    return p;
   }
   // Stay on the same side even where the last saved row spans both banks.
   const near=leaves(s).find(l=>l.sector===i);
   if(near&&!clearDrift(s,near,sites,line))continue;
   for(let k=0;k<4;k++){
    const angle=2*Math.PI*rnd(s),r=(sites===mossDrifts&&index>=ROCK_SITE ? .065 : .118)*Math.sqrt(rnd(s));
    const q={x:center.x+r*Math.cos(angle),y:center.y+r*Math.sin(angle)/1.6};
    if(sectorOf(q,s)===i&&clearDrift(s,q,sites,line)&&!blocked(s,q))return q;
   }
  }
 }
 return null;
}
function fall(s){
 const o=s.objects,st=state(s);if(o.arrivedToday+1>o.dayQuota+eps||floor(s)+1>cap(s)+eps)return;
 const chance=1-Math.exp(-o.dayQuota*factor(s)/1200);if(rnd(s)>=chance)return;
 // Migrated piles may retain their position in a neighbouring bookkeeping sector.
 const drift=driftFall(s),i=drift?(drift.sector??sectorOf(drift,s)):pick(s);
 const q=drift||(i===null?null:(leafPile(s,i)||spot(s,i)));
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
   const i=sectorOf(p,s),pile=leafPile(s,i);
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
  if(!st.leaves.includes(l)||s.worldTick-l.moved<30||l.kind===SILVER.kind)continue;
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
  const q=target?.q??(leafPile(s,i)||spot(s,i,4));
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
 /* 겨울 억새: 숲의 거름이 한도까지 차 있으면(2년째 C03 겨울) 억새 더미는 삭는 족족 흙으로 스며 거름이 0에 머물렀다 —
    더미는 줄어드는데 먹을 것은 생기지 않았다. 억새 더미는 숲의 한도와 따로 센다. 제 몫은 떨어진 잎 수로 이미 묶여 있다. */
 const go=q=>{const n=Math.min(q.O,rates(s,q).perMinute/60);if(n<=0)return;const own=q.kind===SILVER.kind,keep=own?n:Math.min(n,room);q.O-=n;q.U+=keep;if(!own)room-=keep;o.decomposedTotal+=n;o.ledger.soil=(o.ledger.soil||0)+n-keep;};
 const wetRain=s.weather.kind==='rain'&&s.weather.rainEpoch>0&&dep('environment').precipitation(s,'rain')>=.15;
 for(const p of [...piles(s)].sort((a,b)=>a.id.localeCompare(b.id))){
  soak(s,p);
  if(wetRain&&!dep('shelter').cover(s,p))p.rainEpoch=s.weather.rainEpoch;
  // Keep the fifth leaf intact long enough to choose the manual craft.
  if(p.kind!==SILVER.kind&&p.O===PILE&&s.worldTick-p.born<45)continue;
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
  // 억새 거름은 먼 숲의 낙엽 자리로 옮겨 가지 않고 그 자리 흙으로 스민다(숲의 한도 밖에서 생긴 거름이다).
  if(near&&p.kind!==SILVER.kind)near.U+=n;else o.ledger.soil=(o.ledger.soil||0)+n;
 }
}
const inUse=(s,id)=>s.individuals.some(q=>q.objectTask?.object===id||q.carriedLeaf?.pile===id||q.bundleTrip?.source===id);
function tidy(s){const st=state(s);st.piles=st.piles.filter(p=>p.O>eps||p.U>eps||inUse(s,p.id));}
// Wait for a real landing before a leaf enters the stock that friends and ants can collect.
const BAMBOO_CATCHMENTS=Object.freeze([{x:1.13,depth:.60},{x:2.05,depth:.85},{x:1.10,depth:1.59},{x:2.03,depth:1.99}]
  .map(({x,depth})=>({x,y:mapY(World.BAMBOO_BAND.y1-depth)})));
function bambooFall(s){
 if(!World.areaOpen(s,'lower'))return;
 const st=state(s),pending=st.bambooFlights??=[];
 for(const flight of pending.filter(q=>q.at+q.span<=s.worldTick)){
  const i=sectorOf(flight.to,s),p=leafPile(s,i);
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
 // Pick a live crown only when a leaf is due. The four old catchments
 // distribute visits but cannot shed leaves after a stand is moved.
 const angle=weather.wind_dir??0,dx=Math.cos(angle),dy=Math.sin(angle),cycle=B.culmState(s);
 const limits=World.travelBounds(s);
 let branch=null,best=Infinity;
 for(const {o} of B.trunks(s)){
  if(o.replantShoot!==undefined||o.growthScale<.65||o.a==='bamboo-dry.webp'||
     cycle.dry.has(o.id)||cycle.gone.has(o.id)||cycle.fallen.has(o.id))continue;
  const x=o.x-center.x,y=(o.y-center.y)*1.6;
  const distance=x*x+y*y;
  if(distance>=best||o.y-o.h*.62<limits.y0||!B.inside(o))continue;
  best=distance;branch=o;
 }
 if(!branch)return;
 // Keep the normal landing area and leaf supply schedule when its grove
 // is still present. A moved stand takes its landing area along with it.
 const drift=best<=.45*.45?center:{x:branch.x+dx*.067,y:branch.y+dy*.042};
 const sector=sectorOf(drift,s),existing=leafPile(s,sector);
 const reserved=st.bambooFlights.filter(q=>sectorOf(q.to,s)===sector).length;
 if(!open(s,sector)||sectorRaw(s,sector)+reserved+1>SECTOR+eps)return;
 const accepts=q=>B.inside(q)&&sectorOf(q,s)===sector;
 const target=existing??nearbySpot(s,drift,.10,accepts)??nearbySpot(s,branch,.072,accepts);
 if(!target)return;
 const from={x:branch.x,y:branch.y-branch.h*.62};
 if(!World.inside(s,from,World.travelBounds(s)))return;
 st.bambooFlights.push({from,to:{x:target.x,y:target.y},at:s.worldTick,span:3+Math.floor(rnd(s)*2)});
}
const silverPhase=s=>{const c=dep('environment').calendar(s);return c.id==='winter'?'winter':c.id==='autumn'&&c.into>=dep('environment').SEASON_LEN*SILVER.lateAutumn?'autumn':null;};
const inMeadow=q=>q.y>=World.MEADOW_BAND.y0;
// 친구가 바람들판에서 먹을 수 있는 거름과, 삭으면 거름이 될 억새 원료.
function meadowStock(s){
 let U=0,raw=0;
 for(const p of piles(s))if(inMeadow(p)){U+=p.U;raw+=p.O;}
 for(const m of dep('meadow-gobi').piles(s))U+=m.U;
 return {U,raw,loose:leaves(s).filter(l=>l.kind===SILVER.kind).length};
}
function silverGround(s,q){
 const P=dep('meadow-puddles'),W=World.WIND_MEADOW;
 if(q.y<World.MEADOW_BAND.y0+.06||!World.inside(s,q,World.travelBounds(s))||World.inWater(s,q)||blocked(s,q))return false;
 if(P.active(s).some(z=>Math.hypot((q.x-z.x)/(z.rx+.05),(q.y-z.y)/(z.ry+.05))<1))return false;
 if(Math.abs(q.x-W.arch.x)<.16&&Math.abs(q.y-W.arch.y)<.24)return false;
 if(dep('meadow-gobi').piles(s).some(m=>Math.hypot(q.x-m.x,(q.y-m.y)*1.6)<.16))return false;
 if(dep('meadow-gobi').poses(s).some(m=>Math.hypot(q.x-m.x,(q.y-m.y)*1.6)<.14))return false;
 return true;
}
// 다음 묶음이 내려앉을 자리. 낱잎이 흩어진 자리가 있으면 그곳부터 채운다. 자리는 동시에 둘까지.
function silverSite(s){
 const mine=leaves(s).filter(l=>l.kind===SILVER.kind&&meadowSector(l.sector)&&!piles(s).some(p=>p.sector===l.sector));
 if(mine.length){
  const first=mine.reduce((a,b)=>a.id<b.id?a:b),here=mine.filter(l=>l.sector===first.sector);
  return {sector:first.sector,x:first.x,y:first.y,left:Math.max(1,PILE-here.length)};
 }
 const heaps=piles(s).filter(p=>p.kind===SILVER.kind&&meadowSector(p.sector)&&(p.O>eps||p.U>eps));
 if(heaps.length>=SILVER.sites){
  const p=heaps.reduce((a,b)=>a.O+a.U<=b.O+b.U?a:b);
  return sectorRaw(s,p.sector)+PILE<=SECTOR+eps?{sector:p.sector,x:p.x,y:p.y,left:PILE}:null;
 }
 const tufts=dep('silvergrass').oldLeafSites(s,World.WIND_MEADOW.rest,9),Space=dep('spatial');
 if(!tufts.length)return null;
 const a=s.weather.wind_dir||0,dx=Math.cos(a),dy=Math.sin(a);
 for(let k=0;k<40;k++){
  const t=tufts[Math.floor(chance(s,k*3)*tufts.length)],r=.07+.07*chance(s,k*3+1),side=(chance(s,k*3+2)-.5)*.10;
  // 군락의 바람 아래쪽, 조금 앞.
  const q={x:t.x+dx*r-dy*side,y:t.y+.045+Math.max(0,dy)*r*.6+dx*side*.4},i=sectorOf(q,s);
  // 더미는 바닥에 그려진다. 앞쪽 포기의 잎에 가려지는 자리는 고르지 않는다(화면에 보이고 친구가 설 수 있는 맨땅).
  if(tufts.some(u=>u.y>q.y+.004&&u.y<q.y+.25&&Math.abs(u.x-q.x)<.17))continue;
  if(!meadowSector(i)||piles(s).some(p=>p.sector===i)||heaps.some(p=>Math.hypot(p.x-q.x,p.y-q.y)<.5)||!silverGround(s,q))continue;
  if(!Space.route(s,World.WIND_MEADOW.rest,q)&&!Space.route(s,World.WIND_MEADOW.approach,q))continue;
  return {sector:i,x:q.x,y:q.y,left:PILE,tuft:{x:t.x,y:t.y}};
 }
 return null;
}
function silverFall(s){
 const st=state(s);let v=st.silver;
 if(!World.areaOpen(s,'meadow')){if(v){v.flights=[];delete v.batch;}return;}   // 닫히면 아직 내려앉지 않은 예약만 푼다.
 const phase=silverPhase(s);
 if(!v&&!phase)return;
 const day=Math.floor(s.worldTick/1200);
 v=st.silver??={flights:[],landed:0,day,check:s.worldTick,next:0};
 if(v.day!==day){v.day=day;v.landed=0;}
 for(const f of v.flights.filter(q=>q.at+q.span<=s.worldTick)){
  const i=f.sector,p=piles(s).find(q=>q.sector===i),target=p??f.to;
  if(open(s,i)&&sectorRaw(s,i)+1<=SECTOR+eps&&(p||silverGround(s,target))){
   land(s,i,target,SILVER.kind);s.objects.ledger.leafInput+=1;v.landed++;
  }
 }
 v.flights=v.flights.filter(q=>q.at+q.span>s.worldTick);
 if(!phase){
  // 봄: 새 잎은 없다. 흩어진 낱잎은 그 자리에서 작은 더미로 모아 삭게 둔다(더하지 않는다).
  delete v.batch;
  if(v.flights.length)return;
  for(const i of new Set(leaves(s).filter(l=>l.kind===SILVER.kind).map(l=>l.sector))){
   const here=leaves(s).filter(l=>l.sector===i&&l.kind===SILVER.kind);
   gather(s,i,here.map(l=>l.id),{x:here[0].x,y:here[0].y});
  }
  delete st.silver;return;
 }
 const year=dep('environment').calendar(s).year;
 if(!v.batch&&s.worldTick>=v.check){
  v.check=s.worldTick+SILVER.check;
  const stock=meadowStock(s),busy=v.flights.length>0;
  // 늦가을: 한 해에 한 묶음을 미리. 겨울: 먹을 거름과 삭고 있는 원료를 합쳐도 모자랄 때만.
  const want=phase==='autumn'?v.autumn!==year:!busy&&v.landed<SILVER.day&&stock.U+stock.raw<SILVER.need;
  const site=want?silverSite(s):null;
  if(site){
   v.batch={sector:site.sector,x:site.x,y:site.y,left:Math.min(site.left,phase==='autumn'?SILVER.autumn:SILVER.day-v.landed)};
   if(site.tuft)v.batch.tuft=site.tuft;
   v.next=s.worldTick+1+Math.floor(chance(s,91)*SILVER.first);
   if(phase==='autumn')v.autumn=year;
  }
 }
 const b=v.batch;
 if(!b||s.worldTick<v.next)return;
 if(phase==='winter'&&v.landed+v.flights.length>=SILVER.day){v.next=s.worldTick+SILVER.check;return;}   // 오늘 몫은 끝. 남은 장은 내일 몫에서.
 if(sectorRaw(s,b.sector)+v.flights.filter(q=>q.sector===b.sector).length+1>SECTOR+eps){v.next=s.worldTick+SILVER.check;return;}
 const wind=s.weather.wind??0,a=s.weather.wind_dir||0,n=b.left;
 const to={x:b.x+(chance(s,n*5)-.5)*.05,y:b.y+(chance(s,n*5+1)-.5)*.026};
 const from=b.tuft?{x:b.tuft.x+(chance(s,n*5+2)-.5)*.05,y:b.tuft.y-.11-.05*chance(s,n*5+3)}:{x:b.x-Math.cos(a)*.12,y:b.y-.16};
 v.flights.push({from,to:silverGround(s,to)?to:{x:b.x,y:b.y},sector:b.sector,at:s.worldTick,span:2+Math.floor(chance(s,n*5+4)*2)});
 b.left--;
 v.next=s.worldTick+(wind>=34?SILVER.windy:wind<10?SILVER.calm:SILVER.gap);
 if(b.left<=0)delete v.batch;
}
const silverFlights=s=>World.areaOpen(s,'meadow')?state(s)?.silver?.flights??[]:[];
// 그림 단계: 0 잎더미 · 1 삭아 가는 더미 · 2 거름. ratio 는 들어온 잎 가운데 삭은 몫.
function silverStage(p){const put=Math.max(p.put??0,p.O),ratio=put>eps?Math.max(0,Math.min(1,(put-p.O)/put)):1;return {ratio,stage:p.O<=eps||ratio>=.8?2:ratio>=.25?1:0};}
function step(s){fall(s);bambooFall(s);silverFall(s);blow(s);decompose(s);tidy(s);}
// Move the same raw pile. Its soil, age, visitors and one-use crafting ID stay attached.
function movablePile(s,id){
 const p=pile(s,id);
 if(!p||p.fernHumus||!World.areaContains(s,p))return null;
 if(p.kind===SILVER.kind)return p.O>eps&&silverStage(p).stage===0&&!s.world.naturals?.used?.includes(id)?p:null;
 return p.O>=PILE?p:null;
}
function pileMoveIssue(s,id,q){
 const p=movablePile(s,id);
 if(!p)return '조합할 수 있는 잎더미를 다시 골라 주세요.';
 if(!q||!Number.isFinite(q.x)||!Number.isFinite(q.y)||!World.areaContains(s,q)||!World.travelSite(s,q)||
    World.inWater(s,q)||World.inStream(s,q)||World.streamFlooded(s,q))return '열린 숲의 마른 땅을 골라 주세요.';
 const i=sectorOf(q,s);
 if(!Number.isInteger(i)||!open(s,i)||meadowSector(i)!==(p.kind===SILVER.kind))
  return p.kind===SILVER.kind?'억새 잎더미는 바람들판 안에서 옮겨 주세요.':'바람들판 밖의 마른 땅을 골라 주세요.';
 if(p.x===q.x&&p.y===q.y)return '잎더미를 옮길 자리를 골라 주세요.';
 if(blocked(s,q,.035,p)||piles(s).some(z=>z!==p&&z.sector===i))return '다른 잎더미나 시설에서 조금 떨어진 곳을 골라 주세요.';
 if(i!==p.sector&&(leaves(s).filter(l=>l.sector===p.sector).length>=PILE||
    sectorRaw(s,i)+p.O+carried(s,id)>SECTOR+eps))return '낙엽이 적은 빈 곳을 골라 주세요.';
 return '';
}
function movePile(s,id,q){
 const reason=pileMoveIssue(s,id,q);
 if(reason)throw Error(reason);
 const p=pile(s,id);
 p.x=q.x;p.y=q.y;p.sector=sectorOf(q,s);
 return p;
}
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
 o.litter={version:1,grid:GRID,driftsPlaced:true,pocketsPlaced:true,nextLeaf:1,nextPile:1,leaves:[],piles:[],fallen:0,missed:0,moves:0,migration:null};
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
 const recordOpen=i=>open(s,i)||World.layout&&sectors[i]?.row<MIN_ROW&&World.areaOpen(owned,'lower')&&World.boxesOverlap(groveSectors[i],bounds)||i>=BASE&&(meadowSector(i)||sectors[i]?.y0<World.NORTH_PATH.y1)&&open(owned,i);
 if(st.nextBambooFall!==undefined&&(!Number.isSafeInteger(st.nextBambooFall)||st.nextBambooFall<0)||
  st.bambooDrift!==undefined&&(!Number.isSafeInteger(st.bambooDrift)||st.bambooDrift<0||st.bambooDrift>=BAMBOO_CATCHMENTS.length*3)||
  st.bambooFlights!==undefined&&(!Array.isArray(st.bambooFlights)||st.bambooFlights.length>4||
   st.bambooFlights.some(q=>!q||!Number.isSafeInteger(q.at)||q.at<0||q.at>s.worldTick||![3,4].includes(q.span)||
    !World.inside(owned,q.from,bounds)||!World.inside(owned,q.to,bounds))))
  throw Error('대숲에서 날아오는 낙엽 기록을 확인해 주세요.');
 const v=st.silver,point=q=>q&&Number.isFinite(q.x)&&Number.isFinite(q.y)&&World.inside(owned,q,bounds),count=(n,max)=>Number.isSafeInteger(n)&&n>=0&&n<=max;
 if(v!==undefined&&(!v||!Array.isArray(v.flights)||v.flights.length>SILVER.day+SILVER.autumn||!count(v.landed,SECTOR)||!count(v.day,1e12)||!count(v.check,1e15)||!count(v.next,1e15)||
  v.autumn!==undefined&&!count(v.autumn,1e9)||
  v.flights.some(q=>!q||!count(q.at,s.worldTick)||![2,3].includes(q.span)||!meadowSector(q.sector)||!sectors[q.sector]||!point(q.from)||!point(q.to))||
  v.batch!==undefined&&(!v.batch||!meadowSector(v.batch.sector)||!sectors[v.batch.sector]||!point(v.batch)||!count(v.batch.left,PILE)||v.batch.left<1||v.batch.tuft!==undefined&&!point(v.batch.tuft))))
  throw Error('억새 잎이 떨어지는 기록을 확인해 주세요.');
 const seen=new Set();
 for(const l of st.leaves){if(!Number.isInteger(l.sector)||!recordOpen(l.sector)||!World.inside(owned,l,bounds)||l.kind!==undefined&&l.kind!=='bamboo'&&l.kind!==SILVER.kind||!Number.isFinite(l.rot)||seen.has('l'+l.id)||l.drift&&(!Number.isSafeInteger(l.moved)||l.moved>s.worldTick||!Number.isFinite(l.drift.x)||!Number.isFinite(l.drift.y)||!World.inside(owned,l.drift,bounds)))throw Error('낙엽 구역 기록을 확인해 주세요.');seen.add('l'+l.id);}
 for(const p of st.piles){if(p.fernHumus!==undefined&&p.fernHumus!==true||typeof p.id!=='string'||!p.id.startsWith('pile:')||seen.has(p.id)||!Number.isInteger(p.sector)||!recordOpen(p.sector)||!World.inside(owned,p,bounds)||p.kind!==undefined&&p.kind!=='bamboo'&&p.kind!==SILVER.kind||p.put!==undefined&&(p.kind!==SILVER.kind||!f(p.put)||![0,1,2].includes(p.look))||!f(p.O,SECTOR)||!f(p.U)||!f(p.S,100)||!f(p.W)||!f(p.playBoostUntil)||p.dry!==undefined&&(!Number.isSafeInteger(p.dry)||p.dry<0))throw Error('낙엽더미 기록을 확인해 주세요.');seen.add(p.id);}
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
return {movablePile,pileMoveIssue,movePile,leafPile,compostFrond,dropFrond,tidy,redistributeOnce,SILVER,silverFlights,silverStage,silverPhase,meadowStock,meadowSector,gather,land,bambooFlights,spot,nearbySpot,adjacent,open,extended,antCarry,COLS,ROWS,LCAP,cap,SECTOR,PILE,init,step,relocate,validate,floor,compost,sectorOf,bounds,downwind,factor,rates,pile,piles,leaves,sectorRaw,rainCompostReady,rainCompostVisits,canFinishRainCompost,absorbRainCompost};
});
