(function(root,factory){
 const api=factory();
 if(typeof module==='object')module.exports=api;else root.ForestSouthFerns=api;
})(globalThis,function(){
'use strict';
const World=typeof module==='object'?require('./world.js'):globalThis.ForestWorld;
const Trees=typeof module==='object'?require('./trees.js'):globalThis.ForestTrees;
const Shelter=typeof module==='object'?require('./shelter.js'):globalThis.ForestShelter;
const Objects=typeof module==='object'?require('./objects.js'):globalThis.ForestObjects;
const Creek=typeof module==='object'?require('./creek-neighbors.js'):globalThis.ForestCreekNeighbors;
const Env=typeof module==='object'?require('./environment.js'):globalThis.ForestEnvironment;
const {sites}=typeof module==='object'?require('./south-fern-sites.js'):globalThis.ForestSouthFernSites;
const ids=new Set(sites.map(p=>p.id)),south=World.REGIONS.south;
const distance=(p,q)=>Math.hypot(p.x-q.x,1.6*(p.y-q.y));
const box=(p,rx,ry)=>({id:p.id,x0:p.x-rx,x1:p.x+rx,y0:p.y-ry,y1:p.y+ry});
const seen=new WeakMap();
// Low ground cover follows the two bends leading to the water. Keep the
// route from the stone shelter and the ford open between the spurs.
// x, home y, span, slope and vigour of the waterside tufts
const spurs=[
 [.24,1.882,93,.31,.98],[.325,1.908,58,.41,.71],
 [.82,1.914,83,-.18,.84],[.91,1.975,57,.37,.71],
 [1.055,2.167,77,.39,.94],[1.20,2.207,51,.16,.68],
 [1.78,1.868,92,-.41,.97],[1.69,1.952,73,.09,.87],
 [2.82,1.948,102,-.48,1],[2.75,2.033,72,-.56,.84],
 [3.175,2.223,69,-.28,.81]
];
// Channel x, bank side, span, setback and height of the rushes.
// Low shelves between the taller fans leave sightlines to the water.
const shoreBeds=[
 [-.04,-1,81,.07,0],[.12,1,102,.055,1],[.41,1,62,.04,0],[.72,-1,83,.056,.77],
 [.84,1,122,.092,1.12],[1.26,1,76,.022,0],[1.55,-1,75,.039,.73],
 [1.72,1,78,.051,0],[2.07,-1,78,.046,0],[2.39,1,96,.115,.74],
 [2.72,-1,107,.045,1.09],[2.86,1,93,.035,0],[3.16,-1,83,.07,1]
];
// Follow the upper edge of the same smoothed channel used for gameplay.
// The saved, preview and comparison views all use the same drawing path.
// A stable ID belongs to a brush position in a bed, never the current
// order of the visible leaves. A new ford may temporarily hide a neighbour.
const bankSites=new Map(),bankLayouts=new WeakMap();
function define(key,size,side,detail){
 const p={id:'sf-bank-'+key,key,size,side,form:5,...detail};
 bankSites.set(p.id,p);
 return p;
}
const spurShapes=spurs.map(([,,size,,power],i)=>[-.29,.015,.29].map((u,j)=>({
 u,shape:define(81+i*3+j,size*(j===1?.84:.61)*power,(i+j)%2?1:-1)
})));
const shoreShapes=shoreBeds.map(([,side,width,,height],k)=>[-.54,-.27,.04,.26,.57].map((along,i)=>({
 along,shape:define(140+k*5+i,width*(1-Math.abs(along))*(.85+.14*Math.cos(i*7+k*4)),i%2?side:-side,
  {shore:true,rush:i===2?height:i===(k%2?1:3)?height*.72:0,bloom:i===3&&k%3===1})
})));
const clamp=x=>Math.min(1,Math.max(0,x));
const ease=x=>{const u=clamp(x);return u*u*(3-2*u);};
let originalChannel;
function upperEdge(g,x){
 let y=Infinity;
 for(const poly of g.outlines){
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
   const a=poly[j],b=poly[i];
   if((a.x>x)===(b.x>x))continue;
   y=Math.min(y,a.y+(b.y-a.y)*(x-a.x)/(b.x-a.x));
  }
 }
 return y;
}
function bankLayout(s,guide){
 if(!World.areaOpen(s,'creek'))return null;
 const g=guide??World.streamGeometry(s);
 if(!g)return null;
 if(bankLayouts.has(g))return bankLayouts.get(g);
 const Water=typeof module==='object'?require('./waterway.js'):globalThis.ForestWaterway;
 originalChannel??=Water.geometry(Water.defaultLayout);
 const tufts=[];
 for(const [i,[x,home,size,a]] of spurs.entries()){
  const normal=upperEdge(originalChannel,x),edge=upperEdge(g,x);
  if(!Number.isFinite(edge))continue;
  // The highest foliage is rooted on the ridge. The rest responds more
  // strongly towards the water, even when the number of bends changes.
  const follow=clamp((home-1.67)/(normal-1.67))**.65;
  const y=Math.min(edge-.061,home+(edge-normal)*follow);
  const scale=.53+.47*ease((edge-1.55)/.48);
  const clearance=g.fixtures.reduce((k,q)=>Math.min(k,
   ease((Math.hypot(x-q.x,(y-q.y)*1.6)-.09)/.14)),1);
  const weight=clearance*ease((y-1.36)/.22);
  if(weight<.01)continue;
  for(const [j,{u,shape}] of spurShapes[i].entries()){
   const d=size*scale,tx=x+u*d/360,ty=y+(u*Math.sin(a)+.04*Math.cos(i*13+j*5))*d/576;
   if(ty>upperEdge(g,tx)-.012)continue;
   tufts.push({...shape,x:tx,y:ty,size:shape.size*scale,growth:1,weight});
  }
 }
 // Upright sedges and lower leaves share the wind and the occlusion
 // pass with the forest. The feet follow the dry edge of either bank.
 for(const [k,[x,side,width,reach,height]] of shoreBeds.entries()){
  const p=g.main.findIndex(q=>q.x>=x);
  if(p<1)continue;
  const a=g.main[p-1],b=g.main[p],dx=b.x-a.x,dy=1.6*(b.y-a.y);
  if(dx<=0)continue;
  const slope=Math.hypot(dx,dy),nx=-dy/slope,ny=dx/slope;
  const t=(x-a.x)/dx,y=a.y+t*(b.y-a.y),r=(a.r+t*(b.r-a.r))*1.6;
  for(const [i,{along,shape}] of shoreShapes[k].entries()){
   const offset=side*(r+reach+.028+.024*Math.sin(k*5+i*4));
   const u=along*width/360,tx=x+ny*u+nx*offset,ty=y+(ny*offset-nx*u)/1.6;
   const root={x:tx,y:ty};
   if(ty>2.99||Water.contains(g,root)||g.fixtures.some(q=>
    Math.hypot(tx-q.x,(ty-q.y)*1.6)<.19||q.nodes?.some(n=>Math.hypot(tx-n.x,(ty-n.y)*1.6)<.11)))continue;
   tufts.push({...shape,...root,growth:1,weight:ease((3-ty)/.10)*(height?1:.82)});
  }
 }
 const result={tufts,water:g};
 bankLayouts.set(g,result);return result;
}

const site=id=>bankSites.get(id)??sites.find(p=>p.id===id);
function bankRoots(s,blocks,bank=bankLayout(s)){
 if(!bank)return [];
 blocks??=obstructions(s);
 const cleared=s.world.wildPlants?.cleared,placed=s.world.southFerns;
 return bank.tufts.filter(p=>!placed?.[p.id]&&!cleared?.[p.id]&&!contact(p,blocks));
}
function selectable(s){
 return active(s).concat(bankRoots(s));
}
// A fern can root on either dry bank, up to the beginning of the meadow.
// A temporary area mask hides the crown without invalidating the saved root.
function southEnd(s){
 return Math.min(World.accessGroundBounds(s).y1,World.SOUTH_STREAM.end);
}
function within(p,end){
 return Number.isFinite(p?.x)&&p.x>=south.x0&&p.x<=south.x1&&
  Number.isFinite(p.y)&&p.y>=south.y0&&p.y<=end&&p.y<World.SOUTH_STREAM.end;
}
function soil(s,p){
 return World.areaOpen(s,'south')&&within(p,southEnd(s))&&!path(p)&&
  !World.inWater(s,p)&&!World.inStream(s,p)&&!World.streamFlooded(s,p)&&
  contact(p,obstructions(s))!=='behind';
}

// Draw and settlement share the same footprint. An object owns the ground
// under its base. Leaves rising just in front are shorter, not uprooted.
function obstructions(s,positions={},facility,restore,region=south,expansion){
 const extent=region===south&&World.streamPreviewOpen(s)?{...south,y1:World.SOUTH_STREAM.end}:region;
 const blocks=[],overrides=restore?{...positions,[restore.id]:restore}:positions;
 function add(b){
  if(World.boxesOverlap(b,extent))blocks.push(b);
 }
 const patches=new Map();
 for(const item of [...s.patches,...Objects.springs(s)])patches.set(Objects.objectId(item),item);
 for(const [id,p] of Object.entries(overrides))patches.set(id,p);
 for(const [id,p] of patches){
  const kind=Objects.kindOf(id);
  if(!['rock','crevice','shade','litter','moss','spring'].includes(kind))continue;
  const k=expansion?.id===id?expansion.scale:Objects.scale(s,id),pool=kind==='spring';
  add(box({id,x:p.x,y:p.y-(kind==='rock'?.023:0)},(pool?.12:.10)*k,(pool?.055:.045)*k));
 }
 for(const t of Trees.drafts(s,overrides)){
  if(t.stored&&restore?.id!==t.id)continue;
  const trunk=Trees.trunk(t.stored?restore:t);
  add(box(trunk,trunk.rx+.012,trunk.ry+.007));
 }
 for(const shelf of World.shelfDrafts(s,overrides))add({id:shelf.id,...World.shelfBounds(shelf)});
 for(const f of s.shelters.facilities){
  if(f.id!==facility?.id)add({id:f.id,...Shelter.setupBounds(f)});
 }
 if(facility)add({id:facility.id,...Shelter.setupBounds(facility)});
 if(region.y1>=south.y0&&World.streamPreviewOpen(s)){
  for(const p of World.Reeds.drafts(s,overrides,World.Reeds.is(restore?.id)?restore:null))add(box(p,.057,.032));
  for(const p of Creek.fixedSites(s))add(box(p,.10,.045));
 }
 return blocks;
}
function contact(p,blocks){
 let front=false;
 for(const b of blocks){
  if(p.x<b.x0||p.x>b.x1||p.y<b.y0)continue;
  if(p.y<=b.y1)return 'behind';
  if(p.y-b.y1<.044)front=true;
 }
 return front?'front':null;
}
const location=(site,row)=>row?{...site,x:row.x,y:row.y}:site;

// World ticks also advance in the wallpaper. Reading the plants never writes
// to the save, even on a drag preview, camera move or seasonal change.
function crowns(s){
 const extra=s.world.wildPlants?.ferns;
 const cleared=s.world.wildPlants?.cleared;
 // Only a transplanted bank tuft graduates to a permanent root. Moving
 // the channel still moves every untouched tuft, including in previews.
 const moved=Object.keys(s.world.southFerns??{}).filter(id=>bankSites.has(id));
 const seeds=cleared?sites.filter(p=>!cleared[p.id]):sites;
 const rooted=moved.length?seeds.concat(moved.map(id=>bankSites.get(id))):seeds;
 return extra?.length?rooted.concat(extra.map(({id,from})=>({...site(from),id}))):rooted;
}
function active(s,positions={},facility,restore){
 if(!World.areaOpen(s,'south'))return [];
 const draft=facility||restore||Object.keys(positions).length;
 const cached=!draft&&seen.get(s);
 if(cached&&cached.tick===s.worldTick&&cached.layout===s.layoutRevision&&cached.world===s.world)return cached.list;
 const blocks=obstructions(s,positions,facility,restore),list=[],end=southEnd(s);
 for(const site of crowns(s)){
  const row=s.world.southFerns?.[site.id];
  if(row?.dormant)continue;
  const plant=location(site,row),hit=contact(plant,blocks);
  if(!within(plant,end)||hit==='behind'||World.inStream(s,plant))continue;
  const growth=row?Math.min(1,Math.max(0,(s.worldTick-row.start)/Env.DAY_SECONDS)):1;
  list.push({...plant,growth,front:hit==='front'});
 }
 list.sort((a,b)=>a.y-b.y);
 if(!draft)seen.set(s,{tick:s.worldTick,layout:s.layoutRevision,world:s.world,list});
 return list;
}

function path(p){
 // Do not extrapolate the upper forest footpaths across the creek.
 if(p.y>=World.SOUTH_STREAM.y)return false;
 // Keep the light between the two groves, the path from the first stone
 // shelter, and both regional gates clear as the canopy fills back in.
 return Math.abs(p.x-(1.46+.18*Math.sin(p.y*10)))<.104||
  p.y>1.54&&Math.abs(p.x-(.76-.48*(p.y-1.61)))<.12||
  distance(p,World.SOUTH_TRAIL)<.15||distance(p,World.CREEK_TRAIL)<.12;
}
function replacement(s,plant,blocks,roots){
 const lastY=southEnd(s)-.03;
 const fits=p=>p.x>south.x0+.06&&p.x<south.x1-.06&&p.y>=south.y0+.035&&p.y<=lastY&&
  !path(p)&&!World.inWater(s,p)&&!World.streamCovers(s,box(p,.048,.028))&&
  !blocks.some(b=>p.x>=b.x0-.034&&p.x<=b.x1+.034&&p.y>=b.y0-.028&&p.y<=b.y1+.05)&&
  !roots.some(q=>distance(p,q)<Math.max(.073,(plant.size+q.size)/2000));
 // Search outwards from the old root without consuming the game's RNG.
 // The golden angle avoids radiating lines of new plants round a large rock.
 for(let i=0;i<96;i++){
  const angle=(plant.key+i)*2.39996323,r=.115+.055*Math.sqrt(i);
  const p={x:plant.x+r*Math.cos(angle),y:plant.y+r*Math.sin(angle)/1.6};
  if(fits(p))return p;
 }
 let best,min=Infinity;
 for(let y=1.30;y<=lastY;y+=.048)for(let x=south.x0+.08;x<south.x1-.06;x+=.078){
  const p={x,y},d=distance(plant,p);
  if(d<min&&fits(p)){best=p;min=d;}
 }
 return best;
}

function replant(s,blocks){
 if(!World.areaOpen(s,'south'))return;
 seen.delete(s);
 blocks??=obstructions(s);
 const roots=bankRoots(s,blocks),waiting=[],displaced=[],end=southEnd(s);
 for(const site of crowns(s)){
  const row=s.world.southFerns?.[site.id];
  if(row?.dormant){waiting.push(site);continue;}
  const plant=location(site,row);
  // Temporary floods or a character crossing a fern must never move it.
  if(within(plant,end)&&(contact(plant,blocks)==='behind'||World.inStream(s,plant)))displaced.push(plant);
  else roots.push(plant);
 }
 // When an edit frees a small patch, older dormant roots get first choice.
 for(const plant of waiting.concat(displaced)){
  const point=replacement(s,plant,blocks,roots);
  const records=s.world.southFerns??={};
  records[plant.id]=point?{...point,start:s.worldTick}:{dormant:true};
  if(point)roots.push({...plant,...point});
 }
}
function validate(s){
 const records=s.world?.southFerns;
 if(records===undefined)return;
 const fail=()=>{throw Error('남쪽 숲 고사리의 위치와 생장 기록을 확인해 주세요.');};
 if(!World.southOpen(s)||!records||typeof records!=='object'||Array.isArray(records))fail();
 // Validation follows permanent ownership even while a region is hidden.
 const end=World.streamPreviewOpen(s)?World.SOUTH_STREAM.end:south.y1;
 for(const [id,p] of Object.entries(records)){
  if(!ids.has(id)&&!bankSites.has(id)&&!s.world.wildPlants?.ferns?.some(q=>q.id===id)||!p||typeof p!=='object'||Array.isArray(p))fail();
  if(p.dormant===true&&Object.keys(p).length===1)continue;
  if(!within(p,end)||!Number.isSafeInteger(p.start)||p.start< -Env.DAY_SECONDS||p.start>s.worldTick||
     Object.keys(p).length!==3)fail();
 }
 const occupied=new Set();
 for(const site of crowns(s)){
  const p=records[site.id]??site;
  if(p.dormant)continue;
  const key=p.x+','+p.y;
  if(occupied.has(key))fail();
  occupied.add(key);
 }
}
return Object.freeze({sites,site,bankLayout,bankRoots,selectable,path,soil,active,obstructions,contact,replant,validate});
});
