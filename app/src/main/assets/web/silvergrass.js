(function(root,factory){
 const dependency=(name,global)=>typeof module==='object'?require('./'+name+'.js'):root[global];
 const api=factory(dependency('world','ForestWorld'),dependency('meadow-puddles','ForestMeadowPuddles'));
 if(typeof module==='object')module.exports=api;else root.ForestSilvergrass=api;
})(globalThis,function(World,Puddles){
'use strict';
const SEASON=3600, GROWTH=SEASON*2;
const ROTATION=10, SAMPLE=60, MAX_SLOTS=60, LIMIT=30, NAME='은빛 억새';
const GOBI_SITE_LIMIT=12, GOBI_SPROUT_LIMIT=2;
const STAGES=Object.freeze([
 Object.freeze({stage:1,width:.42,height:.37}),
 Object.freeze({stage:2,width:.70,height:.65}),
 Object.freeze({stage:3,width:1,height:1}),
]);
const clamp=value=>Math.max(0,Math.min(1,value));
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
  Math.abs(p.x-Puddles.trailX(p.y-.04))>.14+padding&&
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
 return {...shape,opacity:1-fade};
}

const plants=s=>s.world.silvergrassPlants??[];
const active=s=>World.areaOpen(s,'meadow')?plants(s):[];
const label=id=>id?NAME+' '+id.slice('silvergrass-'.length):NAME;
const footprint=p=>({x0:p.x-.115,x1:p.x+.115,y0:p.y-.032,y1:p.y+.032});
function preview(s,p,id){
 if(!World.areaOpen(s,'meadow'))throw Error('바람 들판을 먼저 열어주세요.');
 const old=id&&plants(s).find(q=>q.id===id);
 if(id&&!old)throw Error('옮길 억새를 찾지 못했어요.');
 if(!id&&plants(s).length>=LIMIT)throw Error('억새 군락은 서른 개까지 함께해요.');
 if(!Number.isFinite(p.x)||!Number.isFinite(p.y)||!dryGround(p,World.SOUTH_SCROLL_END,.12))
  throw Error('들판 안의 마른 땅에 놓고 흙길과 돌 주변을 비워주세요.');
 const box=footprint(p),ruin=World.meadowRuin(s);
 if(Puddles.active(s).some(q=>World.boxesOverlap(box,Puddles.footprint(q,1.18))))
  throw Error('웅덩이 물가를 비워주세요.');
 if(ruin&&World.boxesOverlap(box,World.meadowRuinFootprint(ruin)))
  throw Error('고성 아치에서 조금 떨어뜨려 주세요.');
 if(active(s).some(q=>q.id!==id&&World.boxesOverlap(box,footprint(q))))
  throw Error('다른 억새 군락과 조금 떨어뜨려 주세요.');
 return {x:p.x,y:p.y,id:old?.id,growthStart:old?.growthStart};
}
function place(s,pose,cal){
 const list=s.world.silvergrassPlants??=[];
 const existing=list.find(p=>p.id===pose.id);
 if(existing)Object.assign(existing,{x:pose.x,y:pose.y});
 else list.push({x:pose.x,y:pose.y,id:'silvergrass-'+(list.length+1),growthStart:growthClock(cal)});
 s.layoutRevision++;
}

const inBox=(p,b)=>p.x>=b.x0&&p.x<=b.x1&&p.y>=b.y0&&p.y<=b.y1;
function contact(p,blocks){
 let front=false;
 for(const b of blocks){
  if(!inBox(p,b))continue;
  if(p.y<=(b.y0+b.y1)/2)return 'behind';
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
     blocks.some(b=>inBox(candidate,b))||
     owned.some(p=>Math.hypot(candidate.x-p.x,1.6*(candidate.y-p.y))<.14)||
     [...tufts,...bank].some(p=>Math.hypot(candidate.x-p.x,1.6*(candidate.y-p.y))<.072))continue;
    const born=candidate.y>World.SOUTH_STREAM.end+.12?birthYear(seed,year):0;
    bank.push({...candidate,width,seed,born,opacity:.88,low:i>=2});
   }
   if(bank.length>best.length)best=bank;
   if(best.length===BANK_PLANTS.length)break;
  }
  tufts.push(...best);
 }
 return tufts;
}
function withReplanted(base,s,cal){
 const records=s.world.silvergrassReplanted;
 return records?base.map(p=>{
  const q=records[p.seed];
  return q&&q.born===p.born?{...p,x:q.x,y:q.y,growthStart:q.growthStart}:p;
 }).sort((a,b)=>a.y-b.y):base;
}

const rootDistance=(p,q)=>Math.hypot(p.x-q.x,1.6*(p.y-q.y));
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
 if(!changed.some(b=>b.y1>World.SOUTH_STREAM.end))return;
 const lower=World.areaOpen(s,'lower'),end=lower?World.LOWER_SCROLL_END:World.SOUTH_SCROLL_END;
 const roots=withReplanted(layout(meadowAnchors(lower),cal.year,s.world.silvergrassWind,end),s,cal);
 for(const p of roots){
  if(contact(p,changed)!=='behind')continue;
  for(let i=0;i<48;i++){
   const salt=p.seed*407+cal.year*4871+i*151;
   const angle=unit(salt)*Math.PI*2,distance=.45+.89*unit(salt+17);
   const site={x:p.x+Math.cos(angle)*distance,y:p.y+Math.sin(angle)*distance*.77};
   if(!dryGround(site,end,.12)||contact(site,blocks)||roots.some(q=>Math.hypot(site.x-q.x,1.6*(site.y-q.y))<.062))continue;
   const replanted=s.world.silvergrassReplanted??={};
   replanted[p.seed]={...site,born:p.born,growthStart:growthClock(cal)};
   p.x=site.x;p.y=site.y;
   break;
  }
 }
}
function validate(s){
 const list=s.world.silvergrassPlants;
 if(list!==undefined&&(!Array.isArray(list)||list.length>LIMIT||list.some((p,i)=>!p||p.id!=='silvergrass-'+(i+1)||
  !Number.isFinite(p.x)||!Number.isFinite(p.y)||!dryGround(p,World.SOUTH_SCROLL_END,.12)||
  !Number.isSafeInteger(p.growthStart)||p.growthStart<0)))
  throw Error('억새 배치 기록을 확인해 주세요.');
 const winds=s.world.silvergrassWind;
 if(winds!==undefined&&(!winds||typeof winds!=='object'||Array.isArray(winds)||Object.entries(winds).length>ROTATION+1||
  Object.entries(winds).some(([key,p])=>!(/^\d+$/.test(key))||!Number.isSafeInteger(Number(key))||Number(key)<2||
   !p||!Number.isFinite(p.x)||!Number.isFinite(p.y)||Math.hypot(p.x,p.y)>MAX_SLOTS+.001||
   !Number.isInteger(p.slot)||p.slot<0||p.slot>=MAX_SLOTS)))
  throw Error('억새 씨앗의 바람 기록을 확인해 주세요.');
 const replanted=s.world.silvergrassReplanted;
 if(replanted!==undefined&&(!replanted||typeof replanted!=='object'||Array.isArray(replanted)||
  Object.entries(replanted).some(([key,p])=>!/^\d+$/.test(key)||Number(key)<1||Number(key)>512||
   !p||!Number.isFinite(p.x)||!Number.isFinite(p.y)||!dryGround(p,World.LOWER_SCROLL_END,.12)||
   !Number.isSafeInteger(p.born)||p.born<0||!Number.isSafeInteger(p.growthStart)||p.growthStart<0)))
  throw Error('새 억새 군락 기록을 확인해 주세요.');
 const seedbed=s.world.silvergrassGobiSites;
 if(seedbed!==undefined&&(!seedbed||!Number.isSafeInteger(seedbed.year)||seedbed.year<2||
  !Array.isArray(seedbed.sites)||seedbed.sites.length>GOBI_SITE_LIMIT||seedbed.sites.some(p=>!p||
  !Number.isFinite(p.x)||!Number.isFinite(p.y)||!dryGround(p,World.SOUTH_SCROLL_END,.06))))
  throw Error('고비가 파헤친 흙의 기록을 확인해 주세요.');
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
function anchors(lower){
 const end=lower?World.LOWER_SCROLL_END:World.SOUTH_SCROLL_END;
 const tufts=[];
 let seed=0;
 const beds=lower?[...WIND_MEADOW_BEDS,...WIND_MEADOW_TAIL]:WIND_MEADOW_BEDS;
 for(const [cx,cy,rx,ry,count,size] of beds)for(let i=0;i<count;i++){
  seed++;
  const a=i*2.39996+cy*9.57,r=Math.sqrt((i+.4)/count);
  const x=cx+Math.cos(a)*rx*r+.043*Math.sin(seed*1.83);
  const y=cy+Math.sin(a)*ry*r+.028*Math.cos(seed*2.57);
  const variation=.5+.5*Math.cos(seed*1.81),width=size*(.69+.57*variation);
  if(y>=end||Math.abs(x-Puddles.trailX(y-.045))<.047+width*.34)continue;
  tufts.push({x,y,width,seed,opacity:.77+.23*variation,low:seed%4===0||(cy<2.61||cy>5.27)&&seed%3!==0});
 }
 return tufts.sort((a,b)=>a.y-b.y);
}

const beds=new Map();
function meadowAnchors(lower){
 if(!beds.has(lower))beds.set(lower,anchors(lower));
 return beds.get(lower);
}
return {LIMIT,birthYear,observeAutumn,layout,appearance,growthClock,plants,active,label,footprint,preview,place,validate,
 meadowAnchors,contact,nearBank,bankTufts,withReplanted,replant,rememberGobiSoil,growGobiShoots};
});
