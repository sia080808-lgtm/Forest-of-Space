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
 const seeds=cleared?sites.filter(p=>!cleared[p.id]):sites;
 return extra?.length?seeds.concat(extra.map(({id,from})=>({...sites.find(p=>p.id===from),id}))):seeds;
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
 const roots=[],waiting=[],displaced=[],end=southEnd(s);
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
  if(!ids.has(id)&&!s.world.wildPlants?.ferns?.some(q=>q.id===id)||!p||typeof p!=='object'||Array.isArray(p))fail();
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
return Object.freeze({sites,path,soil,active,obstructions,contact,replant,validate});
});
