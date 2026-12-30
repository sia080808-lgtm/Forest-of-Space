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
const mossSites=[[-.17,.06,1,.5,0],[1.15,.22,2,.55,1],[-.15,.55,3,.6,0],[1.17,.62,6,.7,1],[.18,-.13,5,.5,0],[.78,-.15,4,.55,1],[.25,1.17,2,.5,1],[.88,1.15,3,.55,0],[-.12,1.05,6,.6,1],[1.12,1.02,1,.45,0],[.5,-.17,6,.55,0]];
// About 22 world pixels at the normal scale, enough for overlapping fronds with distinct roots.
const MOSS_GAP=.06;
function mossRoots(s,blocks=obstructions(s,{},null,null,World.travelBounds(s)),fitAt){
 const W=World,rows=s.world.wildPlants?.mossFerns??{};
 fitAt??=p=>!blocks.some(b=>W.inside(s,p,b));
 const ferns=[];
 function add(id,from){
  if(rows[id]===false||rows[id]&&!W.areaContains(s,rows[id]))return;
  const [x,y,fern,scale,flip]=mossSites[from],p=rows[id]??{x,y};
  const slot=Number(id.slice(3));
  // Distinct hand-painted fronds for divisions. Never reroll when moving a root.
  const variant=slot<mossSites.length?fern:1+(fern+slot%5)%6;
  ferns.push({id,key:300+slot,from,fern:variant,scale,flip:slot<mossSites.length?flip:slot%2,x:p.x,y:p.y,fit:fitAt(p)});
 }
 mossSites.forEach((_,i)=>add('mf-'+i,i));
 for(const [id,row] of Object.entries(rows))if(row&&Number(id.slice(3))>=mossSites.length)add(id,row.from);
  for(const p of ferns){
   if(p.fit)continue;
   const box=blocks.find(b=>W.inside(s,p,b));
   if(!box)continue;
   // Try the nearest side first. Stay in the moss forest and leave room
   // for every other root, even if that fern is outside the current view.
   const sides=[box.x0-.052,box.x1+.052];
   if(p.x>(box.x0+box.x1)/2)sides.reverse();
   search:for(const dy of [0,.045,-.045,.09,-.09])for(const x of sides){
    const y=p.y+dy,q={x,y};
    if(!W.inside(s,q,W.REGIONS.forest)||W.inWater(s,q)||W.inStream(s,q)||
       Math.hypot(x-p.x,1.6*dy)>.41||
       blocks.some(b=>x>b.x0-.028&&x<b.x1+.028&&y>b.y0-.018&&y<b.y1+.018)||
       ferns.some(r=>r.fit&&Math.hypot(x-r.x,1.6*(y-r.y))<MOSS_GAP))continue;
    const fit=fitAt(q);
    if(fit){Object.assign(p,q,{fit});break search;}
   }
  }

 return ferns.filter(p=>p.fit);
}
function mossPlants(s){
 const clock=season(s),rows=s.world.wildPlants?.mossFerns;
 return mossRoots(s).map(p=>({...p,...life(s,p,rows?.[p.id],clock)}));
}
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
// One clock per forest, not a save record or a traversal per wild tuft.
// An edited root snapshots the weather counters at the time it was moved.
function step(s,weather,onWilt){
 const c=Env.calendar(s),w=s.world;
 const spring=s.worldTick-c.index*Env.SEASON_LEN-c.into;
 if(!w.fernClimate||w.fernClimate.spring!==spring||w.fernClimate.open>s.worldTick||w.fernClimate.wet+w.fernClimate.hot>s.worldTick)w.fernClimate={spring,wet:0,hot:0};
 const a=w.fernClimate;
 if(World.areaOpen(s,'south')&&a.open==null)a.open=s.worldTick;
 if(c.id!=='winter'){
  if(weather.wet)a.wet++;
  if(weather.hot)a.hot++;
 }
 if(onWilt&&(c.id!=='winter'||c.into===0))settleFronds(s,c,a,weather,onWilt);
}
function season(s){
 const c=Env.calendar(s),spring=s.worldTick-c.index*Env.SEASON_LEN-c.into;
 const a=s.world.fernClimate;
 return {spring,first:c.year===1,winter:c.id==='winter',wet:0,hot:0,...(a?.spring===spring?a:null)};
}
function record(s,p,age=0){
 const {wet,hot}=season(s);
 return {x:p.x,y:p.y,start:s.worldTick,age,wet,hot};
}
function life(s,p,row,clock=season(s),bank=false,now=s.worldTick){
 // An undisturbed bank still follows the stream after a division. Only its clock is saved.
 row??=s.world.wildPlants?.bankGrowth?.[p.id];
 const day=Env.DAY_SECONDS,base=p.key;
 const key=p.id?.startsWith('sf-div-')?210+Number(p.id.slice(7)):base;
 // A pre-patch transplanted root reached its full size in one day.
 const prior=row&&(row.start>=clock.spring||clock.first);
 let age,wet=clock.wet,hot=clock.hot;
 if(prior){
  const elapsed=now-row.start;
  age=elapsed+(row.age??0);
  if(row.age==null)age+=Math.min(day,elapsed)*2;
  wet=Math.max(0,wet-(row.wet??0));hot=Math.max(0,hot-(row.hot??0));
 }else if(clock.first){
  age=3*day+key*853%(5*day)+now-(p.id?.startsWith('mf-')?clock.spring:clock.open??s.worldTick);
  wet=0;
 }else{
  // New leaves return progressively after winter.
  age=now-clock.spring-key*137%480;
 }
 const initial=prior?row.age??0:clock.first?3*day:0;
 const boost=Math.min(wet,Math.max(0,Math.floor((3*day-initial)/3)));
 age+=boost;
 const mature=Math.max(0,age-Math.max(3*day,initial));
 // Soil beside the water holds moisture longer than the open forest.
 if(bank)age-=Math.floor(mature/6);
 else age+=Math.min(hot,Math.floor(mature/3));
 return World.BambooFerns.life(key,age,clock.winter);
}
// Only the crossing from a dry crown to rest produces compost. The previous
// tick is reconstructed from the same clock on reload, without a harvest log.
// Schedule a recheck at the earliest possible crossing (at most 2 age ticks
// per second once mature). All plants are checked at the start of winter.
const checks=new WeakMap();
// The WebView advances a draft. Share the pending timetable until either
// branch consumes a batch. A discarded tick cannot consume the live batch.
function copyForTick(s,next){
 const plan=checks.get(s);
 if(plan&&plan.clock===s.world.fernClimate&&plan.tick===s.worldTick){
  plan.shared=true;
  checks.set(next,{...plan,clock:next.world.fernClimate});
 }
}
function settleFronds(s,c,a,weather,onWilt){
 const now=s.worldTick,w=s.world,winter=c.id==='winter';
 const southOpen=World.areaOpen(s,'south'),creekOpen=World.areaOpen(s,'creek');
 let plan=checks.get(s);
 if(plan?.clock===a&&plan.tick===now)return;
 const reset=!plan||plan.clock!==a||plan.tick!==now-1||plan.revision!==s.layoutRevision||
  plan.southOpen!==southOpen||plan.creekOpen!==creekOpen||winter;
 if(reset){
  plan={clock:a,revision:s.layoutRevision,southOpen,creekOpen,due:new Map()};
  checks.set(s,plan);
 }
 plan.tick=now;
 const batch=reset?[...mossPlants(s),...selectable(s)]:plan.due.get(now);
 if(!batch)return;
 if(plan.shared){plan.due=new Map(plan.due);plan.shared=false;}
 plan.due.delete(now);
 const clock={...a,first:c.year===1,winter};
 const prev={...clock,winter:false,wet:a.wet-Number(!winter&&weather.wet),hot:a.hot-Number(!winter&&weather.hot)};
 for(const p of batch){
  const wood=p.id.startsWith('mf-');
  const row=wood?w.wildPlants?.mossFerns?.[p.id]:w.southFerns?.[p.id];
  const bank=!wood&&(!row&&bankSites.has(p.id)||nearBank(s,p));
  const q=reset?p:life(s,p,row,clock,bank);
  if((winter||q.stage===4)&&row?.start!==now&&life(s,p,row,prev,bank,now-1).stage===3)onWilt(s,p);
  const next=now+Math.ceil(q.untilRest/2);
  if(!winter&&next<a.spring+3*Env.SEASON_LEN){
   plan.due.set(next,[...(plan.due.get(next)??[]),p]);
  }
 }
}
function nearBank(s,p){
 if(!World.areaOpen(s,'creek')||p.y<1.56)return false;
 const g=World.streamGeometry(s);
 const Water=typeof module==='object'?require('./waterway.js'):globalThis.ForestWaterway;
 const q=g&&Water.projection(g.main,p);
 return !!q&&q.d<=q.r*1.6+.18;
}
function bankRoots(s,blocks,bank=bankLayout(s)){
 if(!bank)return [];
 blocks??=obstructions(s);
 const cleared=s.world.wildPlants?.cleared,placed=s.world.southFerns;
 const clock=season(s);
 return bank.tufts.filter(p=>(!s.world.openPlanting||p.rush||p.bloom||p.key%3===1)&&!placed?.[p.id]&&!cleared?.[p.id]&&!contact(p,blocks))
  .map(p=>({...p,...life(s,p,null,clock,true)}));
}
// Use the dominant painted plant, independent of its age, size or temporary blooms.
function species(p){
 if(p.rush||p.form===5&&!p.shore&&p.key%3===1)return 'sedge';
 if(p.form===4||p.form===5)return 'clover';
 return 'fern';
}
function plantName(p){
 const kind=species(p);
 if(kind==='clover')return '세잎클로버';
 if(kind==='sedge')return '사초';
 return p.id.startsWith('mf-')?'이끼숲 고사리':'남쪽 숲 고사리';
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
const openFans=new Set([1,2,3,9,10,12,13,16,18,20,21,22,25,26,28,29,36,37,38,41,43,45,48,52,53,54,57,61,62,65,66,68]);
function crowns(s){
 const extra=s.world.wildPlants?.ferns;
 const cleared=s.world.wildPlants?.cleared;
 // Only a transplanted bank tuft graduates to a permanent root. Moving
 // the channel still moves every untouched tuft, including in previews.
 const moved=Object.keys(s.world.southFerns??{}).filter(id=>bankSites.has(id));
 const original=s.world.openPlanting?sites.filter(p=>openFans.has(p.key)||s.world.southFerns?.[p.id]):sites;
 const seeds=cleared?original.filter(p=>!cleared[p.id]):original;
 const rooted=moved.length?seeds.concat(moved.map(id=>bankSites.get(id))):seeds;
 return extra?.length?rooted.concat(extra.map(({id,from})=>({...site(from),id}))):rooted;
}
function fernLocation(s,p,end,origin){
 return within(p,end)||origin&&World.fernGround(s,p)&&
  (species(origin)==='fern'||World.areaOpen(s,'meadow')&&World.inside(s,p,World.MEADOW_EDGE));
}
function active(s,positions={},facility,restore){
 if(!World.areaOpen(s,'south'))return [];
 const draft=facility||restore||Object.keys(positions).length;
 const cached=!draft&&seen.get(s);
 if(cached&&cached.tick===s.worldTick&&cached.layout===s.layoutRevision&&cached.world===s.world)return cached.list;
 const blocks=obstructions(s,positions,facility,restore),list=[],end=southEnd(s),clock=season(s);
 for(const site of crowns(s)){
  const row=s.world.southFerns?.[site.id];
  if(row?.dormant)continue;
  const plant=location(site,row),hit=contact(plant,blocks);
  if(!fernLocation(s,plant,end,row&&site)||hit==='behind'||World.inStream(s,plant))continue;
  const bank=nearBank(s,plant);
  list.push({...plant,...life(s,plant,row,clock,bank),front:hit==='front'});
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
  records[plant.id]=point?record(s,point):{dormant:true};
  if(point)roots.push({...plant,...point});
 }
}
function validate(s){
 const a=s.world?.fernClimate;
 const count=n=>Number.isSafeInteger(n)&&n>=0&&n<=s.worldTick;
 if(a!==undefined&&(!a||!count(a.wet)||!count(a.hot)||!Number.isSafeInteger(a.spring)||a.spring>s.worldTick||
    a.open!==undefined&&!count(a.open)))throw Error('고사리의 계절 기록을 확인해 주세요.');
 const moss=s.world.wildPlants?.mossFerns;
 if(moss!==undefined&&(!moss||typeof moss!=='object'||Array.isArray(moss)||Object.entries(moss).some(([id,r])=>{
  if(!/^mf-(0|[1-9]|[12]\d|3[0-4])$/.test(id))return true;
  const i=Number(id.slice(3));
  if(r===false)return i>=mossSites.length;
  return !r||!Number.isInteger(r.from)||!mossSites[r.from]||i<mossSites.length&&r.from!==i||
   !Number.isFinite(r.x)||!Number.isFinite(r.y)||(!World.inside(s,r,World.REGIONS.forest)&&!World.fernGround(World.withOwnedAreas(s),r))||
   !count(r.start)||!count(r.wet)||!count(r.hot)||!Number.isSafeInteger(r.age)||r.age< -Env.DAY_SECONDS||r.age>=12*Env.DAY_SECONDS;
 })))throw Error('이끼숲 고사리 기록을 확인해 주세요.');
 const growth=s.world.wildPlants?.bankGrowth;
 if(growth!==undefined&&(!growth||typeof growth!=='object'||Array.isArray(growth)||
  Object.entries(growth).some(([id,r])=>!bankSites.has(id)||!r||!count(r.start)||!count(r.wet)||!count(r.hot)||
    r.age!==World.BambooFerns.matureAge/2||s.world.southFerns?.[id]||s.world.wildPlants.cleared?.[id])))
  throw Error('시냇가 포기의 생장 기록을 확인해 주세요.');
 const records=s.world?.southFerns;
 if(records===undefined)return;
 const fail=()=>{throw Error('남쪽 숲 고사리의 위치와 생장 기록을 확인해 주세요.');};
 if(!World.southOpen(s)||!records||typeof records!=='object'||Array.isArray(records))fail();
 // Validation follows permanent ownership even while a region is hidden.
 const end=World.streamPreviewOpen(s)?World.SOUTH_STREAM.end:south.y1;
 for(const [id,p] of Object.entries(records)){
  if(!ids.has(id)&&!bankSites.has(id)&&!s.world.wildPlants?.ferns?.some(q=>q.id===id)||!p||typeof p!=='object'||Array.isArray(p))fail();
  if(p.dormant===true&&Object.keys(p).length===1)continue;
  const origin=site(s.world.wildPlants?.ferns?.find(q=>q.id===id)?.from??id);
  if(!fernLocation(World.withOwnedAreas(s),p,end,origin)||!Number.isSafeInteger(p.start)||p.start< -Env.DAY_SECONDS||p.start>s.worldTick||
     (p.age===undefined?Object.keys(p).length!==3:Object.keys(p).length!==6||
      !Number.isSafeInteger(p.age)||p.age< -Env.DAY_SECONDS||p.age>=12*Env.DAY_SECONDS||
      !count(p.wet)||!count(p.hot)))fail();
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
return Object.freeze({MOSS_GAP,species,plantName,mossSites,mossRoots,mossPlants,step,copyForTick,season,life,record,sites,site,bankLayout,bankRoots,selectable,path,soil,active,obstructions,contact,replant,validate});
});
