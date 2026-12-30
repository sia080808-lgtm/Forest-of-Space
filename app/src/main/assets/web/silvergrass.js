(function(root,factory){
 const dependency=(name,global)=>typeof module==='object'?require('./'+name+'.js'):root[global];
 const api=factory(dependency('world','ForestWorld'),dependency('meadow-puddles','ForestMeadowPuddles'));
 if(typeof module==='object')module.exports=api;else root.ForestSilvergrass=api;
})(globalThis,function(World,Puddles){
'use strict';
const dep=name=>typeof module==='object'?require('./'+name+'.js'):globalThis[
 {environment:'ForestEnvironment','fortress-ruins':'ForestFortressRuins',objects:'ForestObjects',shelter:'ForestShelter',trees:'ForestTrees','bamboo-grove':'ForestBambooGrove'}[name]];
const SEASON=3600, GROWTH=SEASON*2;
const ROTATION=10, SAMPLE=60, MAX_SLOTS=60, LIMIT=120, NAME='은빛 억새';
const GOBI_SITE_LIMIT=12, GOBI_SPROUT_LIMIT=2;
const STAGES=Object.freeze([
 Object.freeze({stage:1,width:.42,height:.37}),
 Object.freeze({stage:2,width:.70,height:.65}),
 Object.freeze({stage:3,width:1,height:1}),
]);
const clamp=value=>Math.max(0,Math.min(1,value));
const ease=value=>{const t=clamp(value);return t*t*(3-2*t);};
function unit(value){
 let n=Math.imul(value^value>>>16,0x7feb352d);
 n=Math.imul(n^n>>>15,0x846ca68b);
 return ((n^n>>>16)>>>0)/4294967296;
}
const cohort=seed=>Math.floor(seed/3)%ROTATION;
function birthYear(seed,year){
 const first=2+cohort(seed);
 return year<first?0:year-(year-first)%ROTATION;
}

function observeAutumn(s,cal){
 if(cal.id!=='autumn'||cal.into%SAMPLE!==0||!World.areaOpen(s,'meadow'))return;
 const winds=s.world.silvergrassWind??={},year=cal.year+1,slot=cal.into/SAMPLE;
 const record=winds[year]??={x:0,y:0,slot:-1};
 if(slot<=record.slot)return;
 record.slot=slot;
 const strength=clamp(s.weather.wind/50),direction=s.weather.wind_dir??0;
 record.x+=Math.cos(direction)*strength;record.y+=Math.sin(direction)*strength;
 const keys=Object.keys(winds).map(Number).sort((a,b)=>a-b);
 for(const key of keys.slice(0,-ROTATION-1))delete winds[key];
}

function dryGround(p,end,padding=0){
 const {x0,x1}=World.MAP_SIDES,{arch}=World.WIND_MEADOW;
 return p.x>=x0+.10+padding&&p.x<=x1-.10-padding&&
  p.y>=World.SOUTH_STREAM.end+.09&&p.y<=end-.09&&
  (Math.abs(p.x-arch.x)>.42+padding||Math.abs(p.y-arch.y)>.10);
}

function layout(anchors,year,winds,end){
 const rows=anchors.map(p=>({...p,born:birthYear(p.seed,year)}));
 // Older, already established roots keep first claim on the soil.
 rows.sort((a,b)=>a.born-b.born||a.seed-b.seed);
 for(const p of rows){
  if(p.born&&p.y>World.SOUTH_STREAM.end+.12){
   const upper=p.y<World.SOUTH_SCROLL_END,sectionEnd=upper?World.SOUTH_SCROLL_END:end;
   const wind=winds?.[p.born],strength=wind&&Math.hypot(wind.x,wind.y);
   const angle=strength>.05?Math.atan2(wind.y,wind.x):unit(p.born*47879)*Math.PI*2;
   for(let i=0;i<10;i++){
    const n=p.seed*239+p.born*941+421*i;
    const bearing=angle+(unit(n)-.5)*2.6+(i>=5?Math.PI:0);
    const distance=.19+unit(n+1)*.29;
    const site={x:p.x+Math.cos(bearing)*distance,y:p.y+Math.sin(bearing)*distance*.55};
    if(!dryGround(site,sectionEnd,p.width*.21)||!upper&&site.y<World.SOUTH_SCROLL_END||
     anchors.some(q=>q.seed!==p.seed&&(q.y<World.SOUTH_SCROLL_END)===upper&&
     Math.hypot(site.x-q.x,1.6*(site.y-q.y))<.04))continue;
    p.x=site.x;p.y=site.y;break;
   }
  }else p.born=0;
 }
 return rows.sort((a,b)=>a.y-b.y);
}

function growthClock(cal){return (cal.year-1)*GROWTH+Math.min(GROWTH,cal.index*SEASON+cal.into);}
function appearance(p,cal){
 const start=p.growthStart??(p.born?(p.born-1)*GROWTH:-GROWTH);
 const age=growthClock(cal)-start;
 const shape=STAGES[age<GROWTH*.28?0:age<GROWTH*.70?1:2];
 const retiring=cal.id==='winter'&&!p.planted&&p.y>World.SOUTH_STREAM.end+.12&&birthYear(p.seed,cal.year+1)===cal.year+1;
 const fadeAt=.57+.13*unit(p.seed*409);
 const fade=retiring?clamp((cal.into/SEASON-fadeAt)/(1-fadeAt)):0;
 // Only this cohort grows its first visible heads with the turn into autumn.
 const newSeasonHeads=!p.planted&&!p.low&&(p.born===cal.year||cal.year===1&&p.seed%11===0);
 const heads=shape.stage>=2&&(!newSeasonHeads||cal.id==='winter'||cal.id==='autumn'&&cal.blend>=.5);
 return {...shape,opacity:1-fade,heads,newSeasonHeads};
}

const plants=s=>s.world.silvergrassPlants??[];
const waiting=(s,p)=>p.due>s.worldTick;
const active=s=>World.areaOpen(s,'meadow')?plants(s).filter(p=>!waiting(s,p)):[];
// Numeric IDs count towards the planting limit. A moved meadow root owns its seed.
const movedSeed=id=>/^silvergrass-wild-([1-9]\d{0,5})$/.exec(id)?.[1];
const plantingId=id=>/^silvergrass-[1-9]\d*$/.test(id)&&Number(id.slice('silvergrass-'.length))<=LIMIT;
const fullMessage='새로 심을 수 있는 억새 '+LIMIT+'포기를 모두 심었어요. 기존 억새는 옮길 수 있어요.';
const label=id=>id&&!movedSeed(id)?NAME+' '+id.slice('silvergrass-'.length):NAME;
const footprint=p=>({x0:p.x-.115,x1:p.x+.115,y0:p.y-.032,y1:p.y+.032});
// The original arch and its broad buffer only guide automatic seed placement.
// Hand planting needs room for the foot, including on the dry upper verge.
const plantingBounds={x0:World.MAP_SIDES.x0+.035,x1:World.MAP_SIDES.x1-.035,
 y0:World.REGIONS.south.y0,y1:World.SOUTH_SCROLL_END-.035};
function onTrail(s,p,strips=trailStrips(s)){return strips.some(strip=>strip.points.some(q=>rootDistance(p,q)<q.radius*.61));}
function preview(s,p,id,moving=false){
 if(!World.areaOpen(s,'meadow'))throw Error('바람 들판을 먼저 열어주세요.');
 const old=id&&plants(s).find(q=>q.id===id);
 if(id&&!old)throw Error('옮길 억새를 찾지 못했어요.');
 if(!id&&!moving&&plants(s).filter(q=>plantingId(q.id)).length>=LIMIT)throw Error(fullMessage);
 if(!World.inside(s,p,plantingBounds))throw Error('시냇물 건너편이나 바람들판 안쪽에 억새 밑동을 놓아 주세요.');
 if(World.inStream(s,p)||World.streamFlooded(s,p))throw Error('시냇물 밖의 마른 땅을 골라 주세요.');
 if(!World.southBank(s,p))throw Error('시냇물 건너 바람들판 쪽의 마른 땅을 골라 주세요.');
 if(onTrail(s,p))
  throw Error('마사토길에서 밑동을 조금 옆으로 옮겨 주세요.');
 const box=footprint(p),ruin=World.meadowRuin(s);
 if(Puddles.active(s).some(q=>World.boxesOverlap(box,Puddles.footprint(q,1.18))))
  throw Error('웅덩이 물가를 비워주세요.');
 if(ruin&&World.boxesOverlap(box,World.meadowRuinFootprint(ruin)))
  throw Error('고성 아치에서 조금 떨어뜨려 주세요.');
 if(plants(s).some(q=>q.id!==id&&rootDistance(p,q)<.075))
  throw Error('다른 억새 밑동과 조금 떨어뜨려 주세요.');
 return {x:p.x,y:p.y,id:old?.id,growthStart:old?.growthStart};
}
function place(s,pose,cal,source){
 const list=s.world.silvergrassPlants??=[];
 const existing=list.find(p=>p.id===pose.id);
 if(existing)Object.assign(existing,{x:pose.x,y:pose.y});
 else if(source){
  list.push({x:pose.x,y:pose.y,id:'silvergrass-wild-'+source.id,growthStart:source.start});
 }else{
  let slot=1;
  const used=new Set(list.map(p=>p.id));
  while(used.has('silvergrass-'+slot))slot++;
  if(slot>LIMIT)throw Error(fullMessage);
  list.push({x:pose.x,y:pose.y,id:'silvergrass-'+slot,growthStart:growthClock(cal)});
 }
 s.layoutRevision++;
}

const inBox=(p,b)=>p.x>=b.x0&&p.x<=b.x1&&p.y>=b.y0&&p.y<=b.y1;
function obstructions(s,puddles=Puddles.active(s),ruin=World.meadowRuin(s),benchPreview,restore){
 const R=dep('fortress-ruins'),T=dep('trees'),Sh=dep('shelter'),O=dep('objects');
 const box=(p,rx,ry)=>({id:p.id,x0:p.x-rx,x1:p.x+rx,y0:p.y-ry,y1:p.y+ry});
 const blocks=puddles.map(p=>({id:p.id,...Puddles.footprint(p,.92)}));
 if(ruin)blocks.push({id:ruin.id,...World.meadowRuinFootprint(ruin)});
 for(const p of R.placed(s))blocks.push({id:p.id,...R.footprint(p)});
 for(const tree of T.active(s))if(tree.y>World.SOUTH_STREAM.end-.2)blocks.push({id:tree.id,...T.extent(tree)});
 for(const f of s.shelters.facilities)if(f.y>World.SOUTH_STREAM.end-.2){
  const points=Sh.polygon(f),xs=points.map(p=>p.x),ys=points.map(p=>p.y);
  blocks.push({id:f.id,x0:Math.min(...xs),x1:Math.max(...xs),y0:Math.min(...ys),y1:Math.max(...ys)});
 }
 for(const p of s.patches)if(p.y>World.SOUTH_STREAM.end-.1)blocks.push(box(p,.095,.043));
 for(const p of O.springs(s))if(p.y>World.SOUTH_STREAM.end-.1)blocks.push(box({...p,id:O.objectId(p)},.10,.045));
 for(const p of World.stoneShelves(s))if(p.y>World.SOUTH_STREAM.end-.1)
  blocks.push({id:p.id,...World.shelfBounds(p)});
 const D=typeof module==='object'?require('./bamboo-decor.js'):globalThis.ForestBambooDecor;
 if(D)for(const p of D.sites(s,benchPreview,restore))if(p.region==='meadow'){
  const bases=D.footprints(p);
  if(D.typeOf(p.id)===D.ROOF)for(const b of bases){b.grassShelter=true;b.behindEdge=p.y-.012;}
  blocks.push(...bases);
 }
 const B=dep('bamboo-grove');
 for(const p of B.benchSites(s,benchPreview,restore))if(p.y>World.SOUTH_STREAM.end-.1){
  const b=B.benchFootprint(p);
  blocks.push({...b,y0:p.y-p.height*.88,behindEdge:p.y+.025});
 }
 return blocks;
}
function contact(p,blocks){
 let front=false;
 for(const b of blocks){
  if(!inBox(p,b))continue;
  if(p.y<=(b.behindEdge??(b.y0+b.y1)/2))return 'behind';
  front=true;
 }
 return front?'front':null;
}

const bankDistance=(root,pool,xMargin,yMargin)=>
 Math.hypot((root.x-pool.x)/(pool.rx+xMargin),(root.y-pool.y)/(pool.ry+yMargin));
const nearBank=(root,pool)=>bankDistance(root,pool,.11,.053)<1;
// Keep the broad plumes behind and to one side of the water. A smaller pair
// on the opposite side gives the near bank an open edge.
const BANK_PLANTS=[
 [.58,-1.12,.28],[1.12,-.69,.23],[1.57,-.28,.17],[-1.04,.44,.135],[-1.48,.75,.11],
];
function visibleRoot(s,p,openings){
 return p.style.opacity>.01&&!(p.y<World.SOUTH_STREAM.end&&World.inStream(s,p))&&
  !openings.some(poly=>dep('shelter').inPoly(p,poly));
}
function bankTufts(pools,blocks,owned,end,year){
 const tufts=[];
 for(const pool of pools){
  const salt=Math.round(pool.seed*10),side=salt%2?-1:1;
  let best=[];
  for(const direction of [side,-side]){
   const bank=[];
   for(const [i,[dx,dy,size]] of BANK_PLANTS.entries()){
    const seed=600+salt*17+i*3;
    const width=size*(.89+unit(seed+1)*.24);
    const candidate={
     x:pool.x+direction*(dx+(unit(seed+72)-.5)*.16)*(pool.rx+.046),
     y:pool.y+(dy+(unit(seed+15)-.5)*.23)*(pool.ry+.010),
    };
    if(!dryGround(candidate,end,width*.24)||
     pools.some(q=>bankDistance(candidate,q,.028,.013)<1)||
     blocks.some(b=>!b.grassShelter&&inBox(candidate,b))||
     [...tufts,...bank].some(p=>Math.hypot(candidate.x-p.x,1.6*(candidate.y-p.y))<.072))continue;
    const born=candidate.y>World.SOUTH_STREAM.end+.12?birthYear(seed,year):0;
    // A bank seed can overlap the 2000-series former path. Keep its art and rotation
    // seed, but never remove another root when this bank is transplanted.
    bank.push({...candidate,width,seed,rootId:seed>=2000&&seed<=2100?10000+seed:seed,born,opacity:.88,low:i>=2});
   }
   if(bank.length>best.length)best=bank;
   if(best.length===BANK_PLANTS.length)break;
  }
  tufts.push(...best);
 }
 // Choose the side once from terrain. A new root must never flip the whole bank.
 return tufts.filter(p=>!owned.some(q=>!q.divided&&rootDistance(p,q)<.14));
}
// Keep shoulders of the field in drifts with gaps between them. Bank
// plants and player transplants remain independent of the starting layout.
const openBeds=new Set([2,5,6,7,9,10,13,14,15,18,19,21,23,27,30,33,34,36,38,39,41,42,43,45,47,49,51,53,55,57,59,61,63,65,68,70,71,74,77,79,82,85,87,88,89,92,93,97,98,99,101,103]);
function withReplanted(base,s,cal){
 if(s.world.openPlanting)base=base.filter(p=>openBeds.has(p.seed)||s.world.silvergrassReplanted?.[p.seed]);
 const moved=s.world.wildPlants?.grass;
 if(moved)base=base.filter(p=>!moved[p.seed]);
 const records=s.world.silvergrassReplanted;
 return records?base.map(p=>{
  const q=records[p.seed];
  return q&&q.born===p.born?{...p,x:q.x,y:q.y,growthStart:q.growthStart,...(q.due>s.worldTick?{waiting:true}:{})}:p;
 }).filter(p=>!p.waiting||cal?.keepWaiting).sort((a,b)=>a.y-b.y):base;
}

const rootDistance=(p,q)=>Math.hypot(p.x-q.x,1.6*(p.y-q.y));
const REGROW_DELAY=1200,REGROW_GAP=300;
function waitingCount(s){
 let count=0;
 for(const p of plants(s))if(waiting(s,p))count++;
 for(const p of Object.values(s.world?.silvergrassReplanted??{}))if(waiting(s,p))count++;
 return count;
}
function archDepth(p,arch){return arch&&p.y-arch.y>=-.09&&p.y-arch.y<=.16;}
const archGap=(p,arch)=>archDepth(p,arch)&&Math.abs(p.x-arch.x)<.071;
function renderedTufts(roots,cal,pools,blocks,owned,end,draft,moved){
 const background=roots.filter(p=>!pools.some(q=>nearBank(p,q))&&!owned.some(q=>!q.divided&&rootDistance(p,q)<.12));
 const planted=owned.map((p,i)=>({...p,planted:true,seed:520+(Number(p.id?.split('-').at(-1))||i),
  width:.31,opacity:p===draft?.72:1,low:false,growthStart:p.growthStart??growthClock(cal)}));
 const rendered=[],roofs=blocks.filter(b=>b.grassShelter);
 for(const plant of [...background,...bankTufts(pools,blocks,owned,end,cal.year),...planted]){
  if(!plant.planted&&moved?.[plant.rootId??plant.seed])continue;
  const position=contact(plant,plant.planted?roofs:blocks);
  if(position==='behind')continue;
  const style=appearance(plant,cal),front=position==='front';
  // Use one height adjustment at the porch. A second, flattened sprite hides the plumes.
  const porch=front&&roofs.some(b=>inBox(plant,b));
  rendered.push({...plant,style:{...style,height:style.height*(front?.66:1)},front,porch,low:plant.low||front});
 }
 return rendered;
}

// Work on the seasonal display only: stored roots, age and IDs do not move.
// The ecology and renderer share these centres, including across tile seams.
function trailStrips(s,preview,restore){
 const D=typeof module==='object'?require('./bamboo-decor.js'):globalThis.ForestBambooDecor;
 const paths=D?.sites(s,preview,restore).filter(p=>D.family(p.id)==='gravel')
  .map(p=>({line:D.shape(p),taper:D.spec(p.id).variant==='end'}))||[];
 return D?.meadowTread(paths)||[];
}
function partForTrail(s,tufts,blocks,arch,preview,restore){
 const rows=new Map(),row=y=>Math.floor(y/.32);
 for(const strip of trailStrips(s,preview,restore))for(const pt of strip.points){
  const i=row(pt.y);
  if(!rows.has(i))rows.set(i,[]);
  rows.get(i).push(pt);
 }
 function closest(p){
  let d2=.48*.48,point;
  const i=row(p.y);
  for(let j=i-1;j<=i+1;j++){
   const bucket=rows.get(j);if(!bucket)continue;
   for(const a of bucket){
    const dx=p.x-a.x,dy=(p.y-a.y)*1.6,d=dx*dx+dy*dy;
    if(d<d2){d2=d;point=a;}
   }
  }
  return point&&{point,d:Math.sqrt(d2)};
 }
 const kept=[],shift=[];
 for(const p of tufts){
  if(p.divided){kept.push(p);continue;}
  const a=closest(p);
  const gate=arch&&Math.abs(p.y-arch.y)<.13?Math.abs(p.x-arch.x):Infinity;
  if(!p.planted&&gate<.069)continue;
  const width=p.width*p.style.width;
  const nearGate=!p.planted&&gate<.069+p.width*.47;
  if(!a||a.d>a.point.radius+width*.66+.02){
   kept.push(nearGate?{...p,low:true}:p);continue;
  }
  // Allow the soft tips to overhang the verge, never the walking line.
  const edge=a.point.radius*.61+width*(p.low?.32:.36);
  if(a.d>=edge){
   kept.push({...p,verge:true,low:p.low||nearGate});continue;
  }
  shift.push({p,a,edge,width});
 }
 if(!shift.length)return kept;
 shift.sort((a,b)=>Number(b.p.planted)-Number(a.p.planted)||b.width-a.width);
 for(const {p,a,edge,width} of shift){
  const q=a.point,side=(p.x-q.x)*q.nx+1.6*(p.y-q.y)*q.ny;
  const first=side<0?-1:1;
  let best=null;
  for(let i=0;i<(p.planted?12:6);i++){
   const along=(unit(p.seed+53*i)-.5)*(i<2?.065:.24);
   const across=(i%3===2?-first:first)*(edge+.008+.062*unit(p.seed+83*i)+(i>5?.065:0));
   const t={x:q.x+across*q.nx-along*q.ny,y:q.y+(across*q.ny+along*q.nx)/1.6};
   if(!World.inside(s,t,World.accessTravel(s))||!World.areaContains(s,t)||
      blocks.some(b=>inBox(t,b))||World.inStream(s,t)||World.streamFlooded(s,t))continue;
   const other=closest(t);
   if(other&&other.d<other.point.radius*.61+width*.29)continue;
   if(kept.some(v=>!v.divided&&(v.planted||i<5)&&Math.abs(t.y-v.y)<.1&&
      rootDistance(t,v)<Math.min(.124,.19*(width+v.width*v.style.width))))continue;
   best=t;break;
  }
  if(best)kept.push({...p,...best,verge:true,low:p.low||(!p.planted&&unit(p.seed+42)<.32)});
  else if(p.planted)kept.push({...p,verge:true,low:true});
 }
 return kept.sort((a,b)=>a.y-b.y);
}

const windBeds=new WeakMap(),WIND_CELL=.24;
function copyWindForTick(from,to){
 const index=windBeds.get(from);
 if(index)windBeds.set(to,index);
}
function windBed(s){
 const cal=dep('environment').calendar(s);
 const key=[s.layoutRevision,cal.year,cal.id,Math.floor(cal.into/48),s.world.silvergrassWind?.[cal.year]?.slot,
  s.world.silvergrassGobiSites?.year===cal.year].join(':');
 const cached=windBeds.get(s);
 if(cached?.key===key)return cached;
 const end=World.SOUTH_SCROLL_END,pools=Puddles.active(s),arch=World.meadowRuin(s);
 const roots=withReplanted(layout(meadowAnchors(false),cal.year,s.world.silvergrassWind,end),s,cal),cells=new Map(),mature=[],newHeads=[];
 const blocks=obstructions(s,pools,arch);
 const render=partForTrail(s,renderedTufts(roots,cal,pools,blocks,active(s),end,undefined,s.world.wildPlants?.grass),blocks,arch);
 for(const p of render){
  if(p.y<World.SOUTH_STREAM.end||archGap(p,arch))continue;
  if(p.style.stage===3&&p.style.opacity>.55)mature.push({x:p.x,y:p.y});
  if(p.style.heads&&p.style.newSeasonHeads&&p.style.opacity>.55)
   newHeads.push({x:p.x,y:p.y});
  const short=p.low||archDepth(p,arch)&&p.y>=arch.y&&Math.abs(p.x-arch.x)<.065+p.width*.36;
  const spread=p.width*p.style.width,screen=p.style.height*p.style.opacity*p.opacity*(short?.47:1);
  if(spread*screen<.025)continue;
  const x=Math.floor(p.x/WIND_CELL),y=Math.floor(p.y*1.6/WIND_CELL);
  const bucket=cells.get(x+':'+y)??[];
  bucket.push({x:p.x,y:p.y,spread,screen});cells.set(x+':'+y,bucket);
 }
 const bed={key,cells,pools,mature,newHeads};windBeds.set(s,bed);return bed;
}
function oldLeafSites(s,origin,reach){
 return windBed(s).mature.filter(q=>Math.hypot(q.x-origin.x,(q.y-origin.y)*1.6)<=reach);
}
function windCover(s,q){
 if(!World.areaOpen(s,'meadow')||q.y<World.SOUTH_STREAM.end+.06||World.streamFlooded(s,q))return 0;
 const {cells,pools}=windBed(s);
 if(pools.some(p=>bankDistance(q,p,.009,.004)<1))return 0;
 const direction=s.weather.wind_dir??0,dx=Math.cos(direction),dy=Math.sin(direction);
 const ix=Math.floor(q.x/WIND_CELL),iy=Math.floor(q.y*1.6/WIND_CELL);
 let density=0;
 for(let y=iy-2;y<=iy+2;y++)for(let x=ix-2;x<=ix+2;x++){
  const bucket=cells.get(x+':'+y);
  if(!bucket)continue;
  for(const p of bucket){
   const rx=q.x-p.x,ry=(q.y-p.y)*1.6,down=rx*dx+ry*dy,cross=Math.abs(rx*dy-ry*dx);
   const reach=.075+p.spread*.90,side=.034+p.spread*.47;
   if(down<-.022||down>=reach||cross>=side)continue;
   density+=p.screen*ease((down+.022)/.065)*(1-ease((down-reach*.23)/(reach*.77)))*(1-ease(cross/side));
  }
 }
 return .30*ease(density/1.18);
}
function rememberGobiSoil(s,soil){
 if(!dryGround(soil,World.SOUTH_SCROLL_END,.06))return;
 const year=soil.year+1;
 let seedbed=s.world.silvergrassGobiSites;
 if(seedbed?.year!==year)seedbed=s.world.silvergrassGobiSites={year,sites:[]};
 if(seedbed.sites.length<GOBI_SITE_LIMIT&&!seedbed.sites.some(p=>rootDistance(soil,p)<.24))
  seedbed.sites.push({x:soil.x,y:soil.y});
}

function growGobiShoots(s,cal,obstructions,mounds){
 const seedbed=s.world.silvergrassGobiSites;
 if(!seedbed||cal.year<seedbed.year)return;
 if(cal.year===seedbed.year&&cal.id==='spring'&&!World.areaOpen(s,'meadow'))return;
 delete s.world.silvergrassGobiSites;
 if(cal.year!==seedbed.year||cal.id!=='spring')return;
 const end=World.SOUTH_SCROLL_END,blocks=obstructions(),pools=Puddles.active(s),owned=active(s);
 const roots=withReplanted(layout(meadowAnchors(false),cal.year,s.world.silvergrassWind,end),s,cal);
 const replacements=roots.filter(p=>p.born===cal.year&&p.growthStart===undefined&&contact(p,blocks)!=='behind'&&
  !pools.some(b=>nearBank(p,b))&&!owned.some(q=>rootDistance(q,p)<.12));
 const growthStart=(cal.year-1)*GROWTH;
 let placed=0;
 for(const soil of seedbed.sites){
  if(blocks.some(b=>inBox(soil,b))||World.streamFlooded(s,soil))continue;
  const bearing=unit(Math.round(soil.x*1e5))*Math.PI*2;
  for(let i=0;i<24;i++){
   const angle=bearing+i*Math.PI/4+Math.floor(i/8)*Math.PI/16;
   const distance=.045+Math.floor(i/8)*.05;
   const site={x:soil.x+distance*Math.cos(angle),y:soil.y+distance*Math.sin(angle)/1.6};
   if(!dryGround(site,end,.12)||blocks.some(b=>inBox(site,b))||World.streamFlooded(s,site)||
      pools.some(b=>nearBank(site,b))||owned.some(p=>rootDistance(p,site)<.15)||
      mounds.some(p=>p.U>1e-8&&p.until>s.worldTick&&rootDistance(p,site)<.12))continue;
   const root=replacements.filter(p=>p.growthStart===undefined&&Math.abs(p.y-site.y)<.44&&rootDistance(p,site)<.82)
    .sort((a,b)=>rootDistance(a,site)-rootDistance(b,site)||a.seed-b.seed)[0];
   if(!root||roots.some(p=>p!==root&&rootDistance(p,site)<.115))continue;
   const records=s.world.silvergrassReplanted??={};
   records[root.seed]={...site,born:cal.year,growthStart};
   Object.assign(root,site,{growthStart});
   if(++placed===GOBI_SPROUT_LIMIT)return;
   break;
  }
 }
}

function replant(s,cal,changed,blocks){
 if(!changed.some(b=>b.y1>World.SOUTH_STREAM.end-.2))return;
 const end=World.SOUTH_SCROLL_END,pools=Puddles.active(s),roofs=changed.filter(b=>b.grassShelter);
 // Pool-edge roots are generated separately. Keep the bank on the same side
 // and reserve only the covered roots, using the same IDs as a manual move.
 if(roofs.length)for(const p of bankTufts(pools,blocks,plants(s),end,cal.year)){
  const id=String(p.rootId);
  if(s.world.wildPlants?.grass?.[id]||contact(p,roofs)!=='behind')continue;
  const d=s.world.wildPlants??={version:1};
  (d.grass??={})[id]=true;
  (s.world.silvergrassPlants??=[]).push({id:'silvergrass-wild-'+id,x:p.x,y:p.y,growthStart:growthClock(cal)});
 }
 const owned=plants(s),strips=trailStrips(s);
 // docs/forest-signs/REGROWTH.md: 꾸미기에 밀린 포기는 빈자리를 남기고 게임 하루 뒤 새 자리에 돋는다. 함께 밀린 포기는
 // 5분 간격이다. 자리는 지금 정해 두므로(다른 포기가 겹쳐 앉지 않게) 기다리는 동안은 어디에도 그려지지 않는다.
 const roots=withReplanted(layout(meadowAnchors(false),cal.year,s.world.silvergrassWind,end),s,{...cal,keepWaiting:true});
 let queued=waitingCount(s);
 const available=site=>dryGround(site,end,.12)&&!contact(site,blocks)&&!World.streamFlooded(s,site)&&!onTrail(s,site,strips)&&
  !pools.some(pool=>nearBank(site,pool))&&!owned.some(plant=>rootDistance(plant,site)<.12)&&
  !roots.some(root=>rootDistance(root,site)<.062);
 let fallback;
 for(const p of [...owned,...roots]){
  if(contact(p,p.id?roofs:changed)!=='behind')continue;
  const seed=p.seed??Number(p.id.split('-').at(-1));
  let site;
  for(let i=0;i<48;i++){
   const salt=seed*407+cal.year*4871+i*151;
   const angle=unit(salt)*Math.PI*2,distance=.45+.89*unit(salt+17);
   const candidate={x:p.x+Math.cos(angle)*distance,y:p.y+Math.sin(angle)*distance*.77};
   if(available(candidate)){site=candidate;break;}
  }
  if(!site){
   if(!fallback){
    fallback=[];
    for(let y=World.SOUTH_STREAM.end+.12;y<=end-.09;y+=.045){
     for(let x=World.MAP_SIDES.x0+.22;x<=World.MAP_SIDES.x1-.22;x+=.07){
      const q={x,y};
      if(dryGround(q,end,.12)&&!contact(q,blocks))fallback.push(q);
     }
    }
   }
   site=fallback.find(available);
  }
  if(p.id){
   if(!site)throw Error('가려질 억새가 다시 자랄 빈자리가 없어요.');
   const due=waiting(s,p)?p.due:s.worldTick+REGROW_DELAY+REGROW_GAP*queued++;
   Object.assign(p,site,{due,growthStart:growthClock(cal)});
   continue;
  }
  if(!site)continue;
  const replanted=s.world.silvergrassReplanted??={};
  replanted[p.seed]={...site,born:p.born,growthStart:growthClock(cal),due:replanted[p.seed]?.due>s.worldTick?replanted[p.seed].due:s.worldTick+REGROW_DELAY+REGROW_GAP*queued++};
  Object.assign(p,site);
 }
}
function validate(s){
 const list=s.world.silvergrassPlants;
 if(list!==undefined&&(!Array.isArray(list)||list.length>LIMIT+4096||new Set(list.map(p=>p?.id)).size!==list.length||
  list.some(p=>!p||(!plantingId(p.id)&&s.world.wildPlants?.grass?.[movedSeed(p.id)]!==true)||
  p.due!==undefined&&(!Number.isSafeInteger(p.due)||p.due<0)||
  !World.inside(s,p,plantingBounds)||
  p.divided!==undefined&&p.divided!==true||!Number.isSafeInteger(p.growthStart)||p.growthStart< -GROWTH)))
  throw Error('억새 배치 기록을 확인해 주세요.');
 const winds=s.world.silvergrassWind;
 if(winds!==undefined&&(!winds||typeof winds!=='object'||Array.isArray(winds)||Object.entries(winds).length>ROTATION+1||
  Object.entries(winds).some(([key,p])=>!(/^\d+$/.test(key))||!Number.isSafeInteger(Number(key))||Number(key)<2||
   !p||!Number.isFinite(p.x)||!Number.isFinite(p.y)||Math.hypot(p.x,p.y)>MAX_SLOTS+.001||
   !Number.isInteger(p.slot)||p.slot<0||p.slot>=MAX_SLOTS)))
  throw Error('억새 씨앗의 바람 기록을 확인해 주세요.');
 const replanted=s.world.silvergrassReplanted;
 if(replanted!==undefined&&(!replanted||typeof replanted!=='object'||Array.isArray(replanted)||
  Object.entries(replanted).some(([key,p])=>!/^\d+$/.test(key)||Number(key)<1||Number(key)>512&&!(Number(key)>2000&&Number(key)<=2100)||
   !p||!Number.isFinite(p.x)||!Number.isFinite(p.y)||!dryGround(p,World.LOWER_SCROLL_END,.12)||
   !Number.isSafeInteger(p.born)||p.born<0||!Number.isSafeInteger(p.growthStart)||p.growthStart<0||
   p.due!==undefined&&(!Number.isSafeInteger(p.due)||p.due<0))))
  throw Error('새 억새 군락 기록을 확인해 주세요.');
 const seedbed=s.world.silvergrassGobiSites;
 if(seedbed!==undefined&&(!seedbed||!Number.isSafeInteger(seedbed.year)||seedbed.year<2||
  !Array.isArray(seedbed.sites)||seedbed.sites.length>GOBI_SITE_LIMIT||seedbed.sites.some(p=>!p||
  !Number.isFinite(p.x)||!Number.isFinite(p.y)||!dryGround(p,World.SOUTH_SCROLL_END,.06))))
  throw Error('더피가 파헤친 흙의 기록을 확인해 주세요.');
}
// x, y, horizontal spread, depth spread, tuft count, typical width.
const WIND_MEADOW_BEDS=[
 [.78,2.50,.27,.09,8,.135],[1.26,2.57,.19,.09,7,.153],[1.92,2.61,.18,.075,7,.155],
 [2.27,2.77,.22,.10,8,.16],[.26,2.71,.35,.14,9,.17],[1.12,2.82,.30,.16,12,.21],
 [1.98,2.93,.22,.18,12,.22],[2.86,2.99,.39,.18,12,.22],[.38,3.08,.56,.23,15,.25],
 [1.22,3.23,.23,.24,15,.32],[2.13,3.30,.32,.28,19,.30],[2.92,3.47,.48,.29,15,.32],
 [.42,3.54,.61,.25,19,.32],[1.00,3.73,.37,.22,17,.32],[1.89,3.72,.28,.28,16,.35],
 [2.62,3.96,.59,.34,20,.31],[.47,4.12,.56,.25,19,.32],[1.20,4.20,.29,.21,17,.31],
 [1.96,4.31,.26,.21,17,.35],[2.89,4.49,.49,.35,18,.33],[.38,4.69,.62,.35,21,.34],
 [1.15,4.82,.42,.19,16,.34],[1.95,4.87,.35,.28,19,.35],[2.65,4.95,.52,.22,18,.32]
];
const WIND_MEADOW_TAIL=[
 [.94,5.10,.32,.13,9,.23],[1.96,5.12,.31,.13,9,.24],[2.70,5.14,.40,.16,8,.22],
 [1.23,5.30,.19,.11,6,.15],[2.02,5.36,.28,.10,5,.15],[.65,5.41,.28,.11,5,.13],
 [1.21,5.56,.16,.08,3,.12],[2.25,5.66,.14,.08,3,.10]
];
// 1.3.256: 가운데 흙길을 없앴다(길은 사용자가 마사토길로 놓는다). 예전 길 자리에도 다른 곳처럼 억새가 자란다.
// seed는 기존 포기(1~)·심은 포기(520~)·웅덩이 둑(600~)과 겹치지 않게 2000부터 쓴다.
const WIND_MEADOW_TRAIL=[2.86,3.10,3.36,3.62,3.88,4.44,4.70,4.96,5.22,5.46].map((y,i)=>
 [Puddles.trailX(y),y,.17,.10,y<3?4:6,y<3?.20:y>5.05?.20:.31]);
function anchors(lower){
 const end=lower?World.LOWER_SCROLL_END:World.SOUTH_SCROLL_END;
 const tufts=[];
 let seed=0;
 const beds=World.layout?.beds??(lower?[...WIND_MEADOW_BEDS,...WIND_MEADOW_TAIL]:WIND_MEADOW_BEDS);
 for(const [cx,cy,rx,ry,count,size] of beds)for(let i=0;i<count;i++){
  seed++;
  const a=i*2.39996+cy*9.57,r=Math.sqrt((i+.4)/count);
  const x=cx+Math.cos(a)*rx*r+.043*Math.sin(seed*1.83);
  const y=cy+Math.sin(a)*ry*r+.028*Math.cos(seed*2.57);
  const variation=.5+.5*Math.cos(seed*1.81),width=size*(.69+.57*variation);
  if(y>=end)continue;
  tufts.push({x,y,width,seed,opacity:.77+.23*variation,low:seed%4===0||(cy<2.61||cy>5.27)&&seed%3!==0});
 }
 seed=2000;
 for(const [cx,cy,rx,ry,count,size] of World.layout?[]:WIND_MEADOW_TRAIL)for(let i=0;i<count;i++){
  seed++;
  const a=i*2.39996+cy*9.57,r=Math.sqrt((i+.4)/count);
  const x=cx+Math.cos(a)*rx*r+.043*Math.sin(seed*1.83);
  const y=cy+Math.sin(a)*ry*r+.028*Math.cos(seed*2.57);
  const variation=.5+.5*Math.cos(seed*1.81),width=size*(.69+.57*variation);
  if(y>=end-.09)continue;
  tufts.push({x,y,width,seed,opacity:.77+.23*variation,low:seed%4===0});
 }
 return tufts.sort((a,b)=>a.y-b.y);
}

const beds=new Map();
function meadowAnchors(lower){
 if(!beds.has(lower))beds.set(lower,anchors(lower));
 return beds.get(lower);
}
return {visibleRoot,onTrail,LIMIT,REGROW_DELAY,REGROW_GAP,waitingCount,birthYear,observeAutumn,layout,appearance,growthClock,plants,active,label,footprint,preview,place,validate,
 meadowAnchors,contact,nearBank,bankTufts,withReplanted,replant,rememberGobiSoil,growGobiShoots,oldLeafSites,
 obstructions,partForTrail,renderedTufts,archGap,windCover,newHeads:s=>windBed(s).newHeads,copyWindForTick};
});
