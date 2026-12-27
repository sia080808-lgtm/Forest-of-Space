(function(root,factory){
 const api=typeof module==='object'?factory(require('./world.js'),require('./waterway.js')):
  factory(root.ForestWorld,root.ForestWaterway);
 if(typeof module==='object')module.exports=api;else root.ForestTrees=api;
})(globalThis,function(World,Waterway){
'use strict';
const TYPES=Object.freeze({
 zelkova:Object.freeze({name:'느티나무',limit:20,shade:.28,rain:.30,wind:.25,rx:.23,ry:.11,width:1.02,height:.38,anchor:.51}),
 willow:Object.freeze({name:'수양버들',limit:20,shade:.22,rain:.55,wind:0,rx:.19,ry:.095,width:.38,height:.25,anchor:.16}),
 cherry:Object.freeze({name:'산벚나무',limit:20,shade:.23,rain:0,wind:0,rx:.205,ry:.10,width:.45,height:.217,anchor:.445})
});
const ABSORPTION=1.25;
const YOUNG_AGE=1200,MATURE_AGE=3600;
const STAGE_NAMES=['묘목','어린나무','성목'];
// Width, height and trunk anchor in the same world units as the mature sprites.
const GROWTH_ART={
 cherry:[{width:.135,height:.084,anchor:.40},{width:.285,height:.151,anchor:.39}],
 zelkova:[{width:.155,height:.119,anchor:.48},{width:.460,height:.235,anchor:.48}],
 willow:[{width:.147,height:.098,anchor:.25},{width:.264,height:.177,anchor:.25}]
};
const ROOM={cherry:[.104,.047],zelkova:[.167,.061],willow:[.098,.046]};
const COVER_SCALE=[.35,.67,1];
const GROWTH_LIMITS=new WeakMap();
const IDS=Object.create(null);
for(const [type,{limit}] of Object.entries(TYPES))for(let i=1;i<=limit;i++)IDS[type+'-'+i]=type;
Object.freeze(IDS);
const LEAVES={spring:.8,summer:1,autumn:.65,winter:.12};
const NO_COVER=Object.freeze({shade:0,rain:0,wind:0,willow:false});
const kind=id=>IDS[id];
const data=t=>TYPES[kind(t.id)];
// The five old cherries arrive mature, without a growth clock. Each has a
// permanent silhouette, even after storage, moving or changing the season.
// A newly planted sapling can reuse an ID but keeps its own growth drawing.
// Sweep and rise measure the crown's reach and branch angle in sprite units.
function cherry(width,height,sweep,rise,reverse=false){
 return Object.freeze({width,height,anchor:TYPES.cherry.anchor,sweep,rise,reverse});
}
const oldCherries=Object.freeze({
 'cherry-1':cherry(.455,.259,.060,-.124),
 'cherry-2':cherry(.326,.171,-.118,.135,true),
 'cherry-3':cherry(.775,.301,.039,-.076),
 'cherry-4':cherry(.376,.194,-.162,.048),
 'cherry-5':cherry(.507,.245,.056,.122,true)
});
const oldCherry=t=>t.growthAge===undefined&&oldCherries[t.id];
const stage=t=>t.growthAge===undefined||t.growthAge>=MATURE_AGE?2:t.growthAge>=YOUNG_AGE?1:0;
function stageSize(t,current){
 if(current===2)return 1;
 if(current===0)return .78+.22*t.growthAge/YOUNG_AGE;
 return .82+.18*(t.growthAge-YOUNG_AGE)/(MATURE_AGE-YOUNG_AGE);
}
function visual(t){
 const current=stage(t),shape=GROWTH_ART[kind(t.id)]?.[current];
 if(!shape)return oldCherry(t)||data(t);
 const scale=stageSize(t,current);
 return {width:shape.width*scale,height:shape.height*scale,anchor:shape.anchor};
}
function coverScale(t){
 const current=stage(t);
 return COVER_SCALE[current]*stageSize(t,current);
}
const blossoms=t=>kind(t.id)==='cherry'?[0,.35,1][stage(t)]:0;
const all=s=>s.world?.trees||[];
const active=s=>all(s).filter(t=>!t.stored);
const stored=s=>all(s).filter(t=>t.stored);
const number=id=>Number(id.slice(id.lastIndexOf('-')+1));
const name=id=>TYPES[kind(id)].name+' '+number(id);
const bambooApproachTree=(s,type)=>(type==='cherry'||type==='zelkova')&&World.areaOpen(s,'lower');
function regionalUnlockReason(s,type){
 if(type==='willow'&&!World.lakeOpen(s))return '동쪽 호수 발견 후';
 if(World.guidedRegions(s)){
  if(type==='cherry'&&!World.southOpen(s))return '남쪽 숲 발견 후';
  if(type==='zelkova'&&!World.streamPreviewOpen(s))return '시냇가 발견 후';
 }
 return '';
}
const unlockReason=(s,type)=>bambooApproachTree(s,type)?'':regionalUnlockReason(s,type);
const unlocked=(s,type)=>Object.hasOwn(TYPES,type)&&!unlockReason(s,type);
const REGIONAL_TREES={
 lakeshore:['willow',[[1.4907,.265],[2.20,.004],[2.849,.974]]],
 south:['cherry',[[.08,1.49],[.39,1.65],[1.29,1.52],[1.94,1.66],[2.99,1.54]]],
 creek:['zelkova',[[2.37,2.31]]]
};
function seedRegion(s,region){
 if(!World.guidedRegions(s))return;
 const [type,points]=REGIONAL_TREES[region];
 s.world.trees??=[];
 for(const [x,y] of points){
  s.world.trees.push({id:nextId(s,type),x,y});
 }
 s.layoutRevision++;
}
const count=(s,type,positions={})=>new Set([...all(s).map(t=>t.id),...Object.keys(positions)].filter(id=>kind(id)===type)).size;
const nextId=(s,type,positions={})=>Object.keys(IDS).find(id=>kind(id)===type&&!Object.hasOwn(positions,id)&&!all(s).some(t=>t.id===id));
function drafts(s,positions={},seedlings=true){
 const records=all(s).map(t=>{
  if(t.stored||!Object.hasOwn(positions,t.id))return t;
  const {x,y,flip}=positions[t.id];
  return {...t,x,y,...(flip===undefined?{}:{flip})};
 });
 for(const [id,p] of Object.entries(positions))if(kind(id)&&!records.some(t=>t.id===id)){
  const tree={id,x:p.x,y:p.y};
  if(p.flip!==undefined)tree.flip=p.flip;
  if(seedlings)tree.growthAge=0;
  records.push(tree);
 }
 return records;
}
function restoreDrafts(s,id,point){
 const {x,y,flip}=point;
 return all(s).map(t=>t.id===id&&t.stored?{...t,x,y,...(flip===undefined?{}:{flip}),stored:false}:t);
}
const direction=t=>(t.flip??(kind(t.id)==='willow'?t.x>World.LAKE.cx:oldCherry(t)?.reverse))?-1:1;
// The root flare on all registered cherry sheets is at v=.954. Keep it
// fixed as the crown leans. u and v are offsets from the bottom anchor.
function artPoint(t,u,v,d=visual(t),face=direction(t)){
 return {x:t.x+face*d.width*(u-(d.sweep||0)*(v+.046)),y:t.y+d.height*(v+(d.rise||0)*u)};
}
function canopy(t){
 const type=kind(t.id),d=TYPES[type];
 const m=coverScale(t);
 return {x:t.x+(type==='willow'?direction(t)*.047*m:0),y:t.y+.043*m,rx:d.rx*m,ry:d.ry*m};
}
const inside=(ellipse,p)=>Math.hypot((p.x-ellipse.x)/ellipse.rx,(p.y-ellipse.y)/ellipse.ry)<1;
const trunk=t=>({id:t.id,type:'tree',x:t.x,y:t.y,rx:kind(t.id)==='zelkova'?.05:.035,ry:.022});
const box=(t,rx,ry)=>({x0:t.x-rx,x1:t.x+rx,y0:t.y-ry,y1:t.y+ry});
const extent=t=>{const k=trunk(t);return box(t,k.rx,k.ry);};
// Path clearance is stable as the art grows. Planting near another tree uses the smaller planting footprint.
function plantingOverlap(t,q){
 const mature=stage(t)===2&&stage(q)===2;
 const footprint=mature?extent:b=>box(b,.022,.014);
 return World.boxesOverlap(footprint(t),footprint(q));
}
function growthRoom(t,nextStage){
 const type=kind(t.id),[rx,ry]=ROOM[type],m=nextStage===1?.55:1;
 return {x:t.x+(type==='willow'?direction(t)*.069*m:0),y:t.y-.014*m,rx:rx*m,ry:ry*m};
}
function roomOverlap(a,b){
 return ((a.x-b.x)/(a.rx+b.rx))**2+((a.y-b.y)/(a.ry+b.ry))**2<1;
}
function reservation(t,nextStage){
 return {id:t.id,x:t.x,y:t.y,room:growthRoom(t,nextStage)};
}
function growthLimits(records){
 const planted=records.filter(t=>!t.stored);
 const reserved=planted.filter(t=>stage(t)===2).map(t=>reservation(t,2));
 const limits=new Map();
 // The record order is the planting order. Mature trees and earlier eligible trees get the available space.
 for(const t of planted){
  const now=stage(t);
  if(now===2)continue;
  const full=reservation(t,2),young=reservation(t,1);
  const blockers=reserved.filter(q=>roomOverlap(full.room,q.room));
  const limit=blockers.length===0?2:now===1||!reserved.some(q=>roomOverlap(young.room,q.room))?1:0;
  limits.set(t.id,{limit,room:full.room,blockers});
  if(limit>0)reserved.push(limit===2?full:young);
 }
 return limits;
}
function currentLimits(s){
 const records=all(s),cached=GROWTH_LIMITS.get(s.world);
 if(cached?.records===records&&cached.layout===s.layoutRevision)return cached.limits;
 const limits=growthLimits(records);
 GROWTH_LIMITS.set(s.world,{records,layout:s.layoutRevision,limits});
 return limits;
}
function copyForTick(from,to){
 const cached=GROWTH_LIMITS.get(from.world);
 if(cached&&cached.records===from.world.trees&&cached.layout===from.layoutRevision)
  GROWTH_LIMITS.set(to.world,{...cached,records:to.world.trees});
 return to;
}
// 나무 베기(docs/forest-signs/REGROWTH.md). 직접 심어 다 자란 나무만 벤다. 처음부터 있던 나무(growthAge 없음)와
// 청설모가 심은 나무는 보호한다. 밑동 기록은 하나뿐이고(felled), 그루터기에서는 다시 벨 것이 없다.
const STUMP_REST=2400,FELL_YIELD=Object.freeze({log:1,twig:2});
const stump=t=>!!t.felled&&t.felled.sprouted===undefined;
const resprout=t=>!!t.felled&&t.felled.sprouted!==undefined&&stage(t)<2;
function fellReason(s,id){
 const t=active(s).find(q=>q.id===id);
 if(!t)return '숲에 놓인 나무가 아니에요.';
 if(t.felled)return stump(t)?'그루터기에서 움싹이 돋기를 기다려요.':'다시 다 자란 뒤에 벨 수 있어요.';
 if(t.growthAge===undefined||t.origin)return '숲이 키운 나무는 베지 않아요.';
 if(stage(t)<2)return '다 자란 나무만 벨 수 있어요.';
 return '';
}
function fell(s,id){
 const reason=fellReason(s,id);
 if(reason)throw Error(reason);
 const t=active(s).find(q=>q.id===id);
 t.growthAge=0;t.felled={at:s.worldTick};
 delete t.youngAt;delete t.matureAt;
 return t;
}
function grow(s,tick){
 const records=s.world?.trees;
 if(!records?.some(t=>!t.stored&&stage(t)<2))return;
 const limits=currentLimits(s);
 for(const t of records){
  if(t.stored||stage(t)===2)continue;
  // 그루터기는 게임 이틀을 쉰 뒤 제자리에서 움싹이 돋고, 그때부터 여느 묘목처럼 자란다.
  if(t.felled&&t.felled.sprouted===undefined){
   if(s.worldTick<t.felled.at+STUMP_REST)continue;
   t.felled={at:t.felled.at,sprouted:s.worldTick};
  }
  const next=[0,YOUNG_AGE,MATURE_AGE][limits.get(t.id).limit];
  if(t.growthAge>=next)continue;
  t.growthAge++;
  if(tick!==undefined){
   if(t.growthAge===YOUNG_AGE)t.youngAt=tick;
   if(t.growthAge===MATURE_AGE)t.matureAt=tick;
  }
  if(t.growthAge===MATURE_AGE)delete t.felled;
 }
}
function stageStatus(t,limit){
 const current=stage(t),age=t.growthAge??MATURE_AGE;
 return {stage:current,name:STAGE_NAMES[current],canMature:limit===2,paused:current<2&&limit<=current,
  seconds:Math.max(0,(current===0?YOUNG_AGE:MATURE_AGE)-age)};
}
function growthStatus(s,id,positions){
 const records=positions?drafts(s,positions):all(s),t=records.find(q=>q.id===id&&!q.stored);
 if(!t)return null;
 const limit=stage(t)===2?2:(positions?growthLimits(records):currentLimits(s)).get(id).limit;
 return stageStatus(t,limit);
}
function growthGuide(s,id,positions,restorePoint){
 const records=restorePoint?restoreDrafts(s,id,restorePoint):positions?drafts(s,positions):all(s);
 const tree=records.find(t=>t.id===id&&!t.stored);
 if(!tree||stage(tree)===2)return null;
 const {limit,room,blockers}=(positions||restorePoint?growthLimits(records):currentLimits(s)).get(id);
 return {...stageStatus(tree,limit),room,blockers};
}
const promotedNow=s=>all(s).some(t=>t.youngAt===s.worldTick||t.matureAt===s.worldTick);
function creekBank(s,t){
 if(t.y<World.REGIONS.south.y0)return null;
 const g=World.streamGeometry(s);
 if(!g)return null;
 const anchor=Waterway.projection(g.main,t);
 if(!anchor||anchor.d<anchor.r*1.6+.034||anchor.d>anchor.r*1.6+.23||World.inStream(s,t))return null;
 const {normal}=anchor;
 const side=(t.x-anchor.x)*normal.x+(t.y-anchor.y)*1.6*normal.y>=0?1:-1;
 return {normal,side};
}
function spotError(s,t,established=false){
 const type=kind(t.id),r=World.walk(s);
 if(!type)return '나무 종류를 확인해 주세요.';
 if(t.flip!==undefined&&typeof t.flip!=='boolean')return '나무 방향을 확인해 주세요.';
 const owned=established?World.withOwnedAreas(s):s;
 if(bambooApproachTree(owned,type)&&(World.regionAt(owned,t)==='north'||
   established&&t.y<World.NORTH_PATH.y1&&World.inside(owned,t,World.NORTH_PATH))){
  const sides=World.NORTH_PATH;
  if(t.x<sides.x0+.18||t.x>sides.x1-.18)return '나무를 숲 가장자리 안쪽에 심어주세요.';
  if(!established&&!t.stored){
   if(Math.abs(t.x-World.bambooConnectorX(t.y))<trunk(t).rx+.10)
    return '대숲으로 이어지는 샛길 가운데를 비워주세요.';
   if(!World.travelSite(owned,perchEntry(t,owned)))
    return '친구가 나무에 다가설 수 있는 땅에 심어주세요.';
  }
  return null;
 }
 const reason=regionalUnlockReason(s,type);
 if(reason)return bambooApproachTree(s,type)?'대숲 앞 북쪽 샛길에 심어주세요.':
  type==='willow'?'호수가 열리면 수양버들을 심을 수 있어요.':reason+' 심을 수 있어요.';
 if(type==='zelkova'&&World.southScrollOpen(s)&&World.inside(s,t,World.meadowTreeBounds)){
  if(established||World.meadowTreeSite(s,t))return null;
  return '고원에서는 시냇가에서 넘어오는 길목이나 고성 잔해 뒤편에 느티나무를 심어주세요.';
 }
 if(!Number.isFinite(t.x)||!Number.isFinite(t.y)||t.x<r.x0+.10||t.x>r.x1-.10||t.y<r.y0+.055||t.y>r.y1-.08)return '나무를 숲 가장자리 안쪽에 심어주세요.';
 if(t.stored)return null;
 if(World.inStream(s,t))return '시냇물 밖에 나무를 심어주세요.';
 if(type!=='willow'){
  const inForest=World.inside(s,t,World.REGIONS.forest);
  const inSouth=World.southOpen(s)&&t.y>=World.REGIONS.south.y0+.025;
  const inNorth=World.southOpen(s)&&World.inside(s,t,World.NORTH_PATH);
  return inForest||inSouth||inNorth?null:TYPES[type].name+'는 이끼 숲이나 남쪽 숲, 북쪽 숲길에 심어주세요.';
 }
 if(creekBank(s,t))return null;
 const d=World.waterD(t.x,t.y);
 if(d>=World.LAKE.edge+.07&&d<=World.LAKE.edge+.32)return null;
 return World.streamPreviewOpen(s)?'수양버들은 호숫가나 시냇가의 마른 둑에 심어주세요.':'수양버들은 호숫가의 땅에 심어주세요.';
}
function candidates(s,type,view){
 if(!unlocked(s,type))return [];
 if(type!=='willow'){
  const forest=[];
  for(const y of [.77,.60,.94,.43,.26,.10])for(const x of [.64,.86,.42,.20,1.04,.02])forest.push({x,y});
  const bambooOpen=bambooApproachTree(s,type),southOpen=World.southOpen(s);
  const region=World.regionAt(s,view);
  const nearNorth=region==='north'||bambooOpen&&region==='lower';
  const north=[];
  if(bambooOpen){
   for(const y of [.19,.40,.64,.86].map(World.bambooPathY))for(const dx of [-.35,.35,-.59,.59,-.83,.83])
    north.push({x:World.bambooConnectorX(y)+dx,y});
   if(view)north.sort((a,b)=>Math.hypot(a.x-view.x,1.6*(a.y-view.y))-Math.hypot(b.x-view.x,1.6*(b.y-view.y)));
   if(regionalUnlockReason(s,type))return north;
  }else if(southOpen){
   for(const [i,x] of [.14,.66,1.24,1.84,2.51,2.94].entries())north.push({x,y:i%2?-.54:-.42});
  }
  if(!southOpen)return nearNorth?[...north,...forest]:[...forest,...north];
  const preferred=type==='zelkova'
   ?[[.63,1.55],[1.65,1.58],[2.70,1.48],[.18,1.76],[1.18,1.77],[2.22,1.75],[2.96,1.76]]
   :[[1.65,1.58]];
  const south=preferred.map(([x,y])=>({x,y}));
  for(const y of [1.44,1.72,1.56,1.34,1.78])for(const x of [.05,.36,.67,.98,1.29,1.60,1.91,2.22,2.53,2.84,3.12])south.push({x,y});
  const meadow=[.21,.74,1.36,1.94,2.56,3.01].map((x,i)=>({x,y:i%2?2.17:2.29}));
  const highland=[];
  if(type==='zelkova'&&World.areaOpen(s,'meadow')){
   const Ruins=typeof module==='object'?require('./fortress-ruins.js'):globalThis.ForestFortressRuins;
   for(const ruin of Ruins.treeSites(s))for(const dy of [-.15,-.23,-.29])for(const dx of [-.23,.23,0,-.34,.34])
    highland.push({x:ruin.x+dx,y:ruin.y+dy});
   for(const y of [3.14,3.31,3.44])for(const dx of [-.33,.33,-.58,.58])
    highland.push({x:World.WIND_MEADOW.bank.x+dx,y});
   if(view)highland.sort((a,b)=>Math.hypot(a.x-view.x,1.6*(a.y-view.y))-Math.hypot(b.x-view.x,1.6*(b.y-view.y)));
  }
  if(nearNorth)return [...north,...forest,...south,...meadow,...highland];
  if(view?.y>=3.03)return [...highland,...meadow,...south,...forest,...north];
  if(view?.y>2)return [...meadow,...south,...forest,...north,...highland];
  return region==='forest'?[...forest,...south,...north,...meadow,...highland]:[...south,...forest,...north,...meadow,...highland];
 }
 const {cx,cy,ru,rv}=World.LAKE,points=[];
 for(const r of [1.21,1.31])for(const degrees of [126,48,170,14,90,212,320,267,148,32,242,296,0,180,68,108]){
  const a=degrees*Math.PI/180;points.push({x:cx+ru*r*Math.cos(a),y:cy+rv*r*Math.sin(a)});
 }
 // Fill gaps along the bank once the original, widely spaced sites are used.
 for(const r of [1.16,1.27,1.34])for(let i=0;i<24;i++){
  const a=(i+.5)*Math.PI/12;points.push({x:cx+ru*r*Math.cos(a),y:cy+rv*r*Math.sin(a)});
 }
 const creek=World.streamGeometry(s),banks=[];
 if(creek)for(const [i,p] of creek.main.entries()){
  if(i%6!==0||p.x<0||p.x>3.05||p.y<1.58)continue;
  const {normal}=Waterway.projection(creek.main,p);
  for(const side of [-1,1]){
   const offset=(p.r*1.6+.11)*side;
   const bank={x:p.x+normal.x*offset,y:p.y+normal.y*offset/1.6};
   if(!spotError(s,{...bank,id:'willow-1'}))banks.push(bank);
  }
 }
 if(view&&World.regionAt(s,view)==='south'){
  banks.sort((a,b)=>Math.hypot(a.x-view.x,1.6*(a.y-view.y))-Math.hypot(b.x-view.x,1.6*(b.y-view.y)));
  return [...banks,...points];
 }
 return [...points,...banks];
}
function season(s){const Env=typeof module==='object'?require('./environment.js'):globalThis.ForestEnvironment;return Env?.calendar(s).id||'spring';}
const leafiness=id=>LEAVES[id]??1;
function seasonalCover(s,cover){
 const leaves=leafiness(season(s));
 return {shade:cover.shade*leaves,rain:cover.rain*leaves,wind:cover.wind*(.55+.45*leaves)};
}
function protection(s,t){
 const cover=seasonalCover(s,data(t)),m=coverScale(t);
 return {shade:cover.shade*m,rain:cover.rain*m,wind:cover.wind*m};
}
function effects(s,p){
 const trees=all(s);
 if(!trees.length||p.mounted||World.inWater(s,p))return NO_COVER;
 let cover=null;
 for(const t of trees){
  if(t.stored||t.felled)continue;
  const type=kind(t.id),d=TYPES[type],m=coverScale(t);
  const dy=p.y-(t.y+.043*m),ry=d.ry*m;
  if(Math.abs(dy)>=ry)continue;
  const dx=p.x-(t.x+(type==='willow'?direction(t)*.047*m:0)),rx=d.rx*m;
  if(Math.abs(dx)>=rx||Math.hypot(dx/rx,dy/ry)>=1)continue;
  cover??={shade:0,rain:0,wind:0,willow:false};
  cover.shade=Math.max(cover.shade,d.shade*m);
  cover.rain=Math.max(cover.rain,d.rain*m);
  cover.wind=Math.max(cover.wind,d.wind*m);
  cover.willow||=type==='willow'&&stage(t)===2&&(creekBank(s,t)?World.streamIce(s)<.98:!World.frozen(s));
 }
 if(!cover)return NO_COVER;
 return Object.assign(cover,seasonalCover(s,cover));
}
const absorption=(s,p,onMoss)=>onMoss||effects(s,p).willow?ABSORPTION:1;
// The friend's physical position stays at the accessible foot of the tree during a visit.
const PERCH_RETURN=240;
function perchEntry(t,s){
 if(kind(t.id)!=='willow')return {x:t.x,y:t.y+.065};
 const bank=s&&creekBank(s,t);
 if(bank)return {x:t.x+bank.normal.x*.067*bank.side,y:t.y+bank.normal.y*.067*bank.side/1.6};
 const {cx,cy,ru,rv}=World.LAKE;
 const dx=(t.x-cx)/ru**2,dy=(t.y-cy)/rv**2,length=Math.hypot(dx,dy);
 // Approach the trunk from the landward side, including when there is ice.
 return length?{x:t.x+.099*dx/length,y:t.y+.048*dy/length}:{x:t.x,y:t.y+.065};
}
const perchOwner=(s,id)=>s.individuals.find(p=>p.perchTree===id);
const largePerch=p=>p.species==='neolbi'||p.species==='superbum';
function fitsPerch(id,p){
 switch(kind(id)){
  case 'cherry':return !largePerch(p);
  case 'zelkova':return true;
  case 'willow':{
   const traits=typeof module==='object'?require('./traits.js'):globalThis.ForestTraits;
   return traits.HEX[p.species]?.water===5;
  }
  default:return false;
 }
}
// 포자는 착생한 나무 위에서 여물기 때문에 착생도 포자낭과 같은 단계부터 연다(1.3.155).
// 나무로 가는 산책은 여무는 포자가 있을 때만 생기므로, 포자가 없는 친구는 자리를 받아도 나무에 오르지 않는다.
const sporeStage=()=>(typeof module==='object'?require('./recruitment.js'):globalThis.ForestRecruitment).SPORE_STAGE;
const canAssign=(p,id)=>p.active&&!p.mounted&&p.visualStage>=sporeStage()&&!p.perchTree&&fitsPerch(id,p);
const CHERRY_SEATS={ridley:.012,bonbon:-.011,bosong:.024,duri:.007,jureong:.033};
function perchSeat(t,p){
 const type=kind(t.id),dir=direction(t);
 if(type==='zelkova'){
  if(p.species==='superbum')return {x:t.x-.096*dir,y:t.y-.046};
  if(p.species==='neolbi')return {x:t.x+.062*dir,y:t.y-.072};
  return {x:t.x-.086*dir,y:t.y-.114};
 }
 if(type==='willow'){
  const large=largePerch(p);
  return {x:t.x+dir*(large?.015:.043),y:t.y-(large?.019:.079)};
 }
 const dx=CHERRY_SEATS[p.species]??.012,dy=p.species==='jureong'?-.068:-.075;
 if(oldCherry(t))return artPoint(t,dx/TYPES.cherry.width,dy/TYPES.cherry.height);
 return {x:t.x+dir*dx,y:t.y+dy};
}
function leavePerch(s,p){
 if(!p.stroll?.perch)return;
 delete p.stroll;delete p.walkPlan;
 p.perchAfter=s.worldTick+PERCH_RETURN;p.nextObjectChoice=s.worldTick;
}
function assignPerch(s,id,friend){
 const t=active(s).find(t=>t.id===id);
 if(!t)throw Error('숲에 심은 나무를 골라주세요.');
 const owner=perchOwner(s,id);
 if(friend==null){
  if(owner){leavePerch(s,owner);delete owner.perchTree;}
  return;
 }
 const p=s.individuals.find(p=>p.id===friend);
 if(stage(t)<2)throw Error('성목이 되면 친구가 착생할 수 있어요.');
 if(owner||!p||!canAssign(p,id))throw Error('이 나무에 맞는 자란 친구 중 착생 자리가 없는 친구를 골라주세요.');
 p.perchTree=id;
}
function migratePerches(s){
 // The first version let large adults claim cherry trees. Detach them on load
 // without moving the friend or discarding the spores they have already grown.
 for(const p of s.individuals)if(kind(p.perchTree)==='cherry'&&!fitsPerch(p.perchTree,p)){
  leavePerch(s,p);delete p.perchTree;
 }
}
function validatePerches(s){
 const used=new Set();
 for(const p of s.individuals){
  if(p.perchAfter!==undefined&&(!Number.isSafeInteger(p.perchAfter)||p.perchAfter<0))throw Error('착생 휴식 시간을 확인해 주세요.');
  if(p.perchTree===undefined&&!p.stroll?.perch)continue;
  const t=all(s).find(t=>t.id===p.perchTree&&!t.stored&&stage(t)===2&&fitsPerch(t.id,p));
  if(!t||used.has(t.id))throw Error('착생 나무 기록을 확인해 주세요.');
  used.add(t.id);
  if(p.stroll?.perch){
   const q=perchEntry(t,s),v=p.stroll;
   if(v.perch!==t.id||v.x!==q.x||v.y!==q.y||!p.active||p.mounted||p.objectTask||v.arrivedAt!=null&&Math.hypot(p.x-q.x,p.y-q.y)>.004)throw Error('착생 자리 기록을 확인해 주세요.');
  }
 }
}
function validate(s){
 validatePerches(s);
 const records=s.world.trees;
 if(records===undefined)return;
 if(!Array.isArray(records)||records.length>Object.keys(IDS).length)throw Error('나무 기록을 확인해 주세요.');
 const ids=new Set();
 for(const t of records){
  if(!t||!kind(t.id)||ids.has(t.id)||t.stored!==undefined&&typeof t.stored!=='boolean'||spotError(s,t,true))throw Error('나무 기록을 확인해 주세요.');
  if(t.origin!==undefined&&t.origin!=='squirrel')throw Error('나무 씨앗 기록을 확인해 주세요.');
  if(t.growthAge!==undefined&&(!Number.isInteger(t.growthAge)||t.growthAge<0||t.growthAge>MATURE_AGE))
   throw Error('나무 성장 기록을 확인해 주세요.');
  const validTick=tick=>Number.isSafeInteger(tick)&&tick>0&&tick<=s.worldTick;
  const f=t.felled;
  if(f!==undefined&&(!f||t.origin!==undefined||t.growthAge===undefined||!Number.isSafeInteger(f.at)||f.at<0||f.at>s.worldTick||
   (f.sprouted===undefined?t.growthAge!==0:!Number.isSafeInteger(f.sprouted)||f.sprouted<f.at+STUMP_REST||f.sprouted>s.worldTick)))
   throw Error('그루터기 기록을 확인해 주세요.');
  const story=t.seedHistory;
  if(story!==undefined&&(t.origin!=='squirrel'||!story||!validTick(story.buriedAt)||
   !validTick(story.emergedAt)||story.emergedAt<story.buriedAt||!Number.isFinite(story.x)||!Number.isFinite(story.y)||
   !World.inside(s,story)))throw Error('나무가 싹튼 자리 기록을 확인해 주세요.');
  if(t.youngAt!==undefined&&(!validTick(t.youngAt)||stage(t)<1)||
     t.matureAt!==undefined&&(!validTick(t.matureAt)||stage(t)<2||t.youngAt>=t.matureAt))
   throw Error('나무 성장 시점을 확인해 주세요.');
  ids.add(t.id);
 }
}
return Object.freeze({STUMP_REST,FELL_YIELD,stump,resprout,fellReason,fell,YOUNG_AGE,MATURE_AGE,PERCH_RETURN,perchEntry,perchSeat,perchOwner,canAssign,fitsPerch,leavePerch,assignPerch,migratePerches,TYPES,ABSORPTION,kind,data,stage,visual,artPoint,coverScale,blossoms,grow,growthStatus,growthGuide,promotedNow,copyForTick,all,active,stored,number,name,unlocked,unlockReason,seedRegion,count,nextId,drafts,restoreDrafts,direction,canopy,inside,trunk,extent,plantingOverlap,spotError,candidates,season,leafiness,protection,effects,absorption,validate});
});
