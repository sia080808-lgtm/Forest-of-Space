'use strict';
// The wild-plant editor uses the same roots, growth clocks and collision
// checks as the world. Enumerate plants only while selecting or committing.
(function(root,factory){
 if(typeof module==='object')module.exports=factory;else root.ForestWildPlants=factory;
})(globalThis,function({Trees,Friendship,World:W,Space,Env:E,Obj,Silvergrass:G,SouthFerns:S,BambooGrove:B,
 BambooDecor:D,CreekNeighbors:C,FieldCraft,MeadowPuddles:P,layout,previewSilvergrass,
 previewCreekProp,moveCreekProp,bambooFootprints,Rec,event,storeObject,discardStored,Litter}){
const retired=new Set(['silvergrass','silvergrass-ear','reed','bamboo-fern',C.BALSAM,C.MILFOIL,
 'meadow-decor-sparse-grass','meadow-decor-dense-grass','meadow-decor-loose-leaves',
 'meadow-decor-asters','meadow-decor-dry-grass','bamboo-decor-fern','bamboo-decor-bracken','bamboo-decor-young-bamboo','bamboo-decor-wildflowers']);
const isRetired=type=>retired.has(type);
// A recipe ingredient may be a living plant. Classify by the thing being
// moved, not by its purchase route, its artwork, or words in its name.
function plantGroup(type){
 if(!type)return null;
 if(type==='small-moss'||type==='mosslet'||Obj.kindOf(type)==='moss')return 'moss';
 if(type==='tree'||Trees.kind(type)||Object.hasOwn(Trees.TYPES,type))return 'tree';
 if(['bamboo','shoot','lower-bamboo','bamboo-decor-young-bamboo'].includes(type)||D.typeOf(type)==='bamboo-decor-young-bamboo')return 'bamboo';
 if(['wood','south','herb','fern','reed','flower','waterleaf','lily','duck','grass','silvergrass','bamboo-fern'].includes(type)||
   W.BambooFerns.is(type)||W.Reeds.is(type)||C.isPlant(type)||type.startsWith('silvergrass-')&&type!=='silvergrass-ear')return 'leaf';
 const decor=D.typeOf(type);
 if(decor&&(D.spec(decor).group==='plant'||
   ['bamboo-decor-fern','bamboo-decor-bracken','bamboo-decor-wildflowers'].includes(decor)))return 'leaf';
 return null;
}
const duckBeds=[
 [[1.62,.69,0,13],[1.66,.70,1,11],[1.69,.68,2,16],[1.68,.73,3,12],[1.72,.72,4,10]],
 [[2.88,.45,5,15],[2.90,.48,0,10],[2.86,.49,1,13],[2.92,.52,2,11],[2.86,.53,4,14]],
 [[2.56,.91,3,12],[2.61,.92,2,10],[2.61,.87,4,14],[2.67,.88,5,11],[2.64,.89,0,16]]
];
const defaults=duckBeds.flat().map(([x,y,tile,size],i)=>({id:'duck-'+i,x,y,tile,size,phase:duckBeds[Math.floor(i/5)][0][0]}));
const duckweed=s=>s.world.wildPlants?.duck??defaults;
const data=s=>s.world.wildPlants??={version:1};
const fail=message=>{throw Error(message);};
const gap=Space.distance;
function migrate(s){
 const w=s.world;
 if(!w||w.wildPlants?.version===1)return;
 // Retiring an item from the shop must not remove an existing planting or
 // break its references (perches, seedlings, reed visits and stored plants).
 // Meadow floor decorations and the shelter ingredient now share one record.
 for(const item of w.meadowDecor?.items??[])if(D.typeOf(item.id)==='meadow-decor-dry-grass'){
  const b=w.naturals??={seq:0,items:[]};
  b.items.push({id:'nat-'+(++b.seq),type:'dry-grass',x:item.x,y:item.y,
   ...(item.flip?{flip:true}:{}),...(item.stored?{stored:true}:{})});
 }
 if(w.meadowDecor?.items)w.meadowDecor.items=w.meadowDecor.items.filter(q=>D.typeOf(q.id)!=='meadow-decor-dry-grass');
 const b=w.naturals;
 if(b?.passed){
  b.passed=b.passed.filter(k=>!k.startsWith('meadow-thatch-shelter:'));
  if(!b.passed.length)delete b.passed;
 }
 w.wildPlants={version:1};s.layoutRevision=(s.layoutRevision??0)+1;
}
// Small ground plants use the same seasonal art as the forest ferns.
const FOOTPATH_GRASS=[
 [.12,.54,4,16], [.26,.56,2,13], [.36,.57,2,18], [.48,.54,2,14], [.54,.58,3,12],
 [.88,.50,4,18], [.95,.57,3,13], [.38,.711,4,15], [.46,.704,2,14], [.55,.716,3,20],
 [.64,.699,3,15], [.93,.712,2,17], [.31,.87,2,17], [.37,.93,4,15], [.71,.93,4,16],
 [.78,1.01,3,13], [.48,1.36,4,17], [.88,1.44,2,18], [1.49,1.39,4,16], [2.51,1.51,4,17],
 [.40,-.26,2,13], [.56,1.75,4,14]
];
// World x/y, atlas cell, size in world pixels, and how far it stands above surface snow.
const SHORE_PLANTS=[
 [1.392,.384,0,27,.30],[1.423,.445,1,21,.22],[1.49,.46,1,19,.20],
 [2.921,.226,0,29,.36],[3.01,.275,1,20,.23]
];
function herbPoint(s,id,[x,y]){
 const change=s.world.wildPlants?.herbs?.[id];
 return change??{x,y};
}
function sprigs(s,blocks,edit){
  const plants=[],bounds=W.travelBounds(s);
  const art=typeof module==='object'?require('./season-art.js'):globalThis.ForestSeasonArt;
  const guide=edit?.mode==='path'&&!edit.comparing&&edit.guide;
  for(const b of blocks){
   const kind=Obj.kindOf(b.id);
   if(!['rock','crevice','shade','spring','moss'].includes(kind))continue;
   const wet=kind==='spring',size=(b.x1-b.x0)/(wet?.24:.20);
   const seed=art.seed(b.id,114);
   const main=seed<.5?1:-1;
   for(const side of [main,-main]){
    const small=side!==main&&plants[plants.length-1]?.owner===b.id;
    const x=(side<0?b.x0:b.x1)+side*(wet?.055:.026)*size;
    const y=b.y1-(small?.014:wet?.049:.033)*size;
    const q={x,y};
    if(!W.inside(s,q,bounds)||W.inWater(s,q)||
       (guide?globalThis.ForestWaterway.contains(guide,q):W.inStream(s,q)))continue;
    const bamboo=W.areaOpen(s,'lower')&&W.inside(s,q,W.BAMBOO_BAND);
    const south=W.areaOpen(s,'south')&&y>=W.REGIONS.south.y0&&y<W.SOUTH_STREAM.end;
    if(!bamboo&&!south&&!W.inside(s,q,W.REGIONS.forest))continue;

    if(blocks.some(o=>o!==b&&x>o.x0-.046&&x<o.x1+.046&&y>o.y0-.024&&y<o.y1+.024))continue;
    const cell=small?2:bamboo?3:wet?1:south?4:0;
    const width=(small?.104:bamboo?.224:south?.194:.17)*Math.sqrt(size)*(.95+.16*seed);
    plants.push({id:`edge-${b.id}-${side<0?0:1}`,owner:b.id,x,y,cell,width,side,small,seed});
    if(kind==='moss'||kind==='shade')break;
   }
  }
  // A moved sprig no longer follows its old rock, even if the rock is put away.
  const changes=s.world.wildPlants?.herbs;
  if(!changes)return plants;
  const roots=plants.filter(p=>changes[p.id]===undefined);
  for(const [id,p] of Object.entries(changes))if(p&&id.startsWith('edge-')&&W.areaContains(s,p)&&
   !W.inWater(s,p)&&!W.inStream(s,p)&&S.contact(p,blocks)!=='behind')roots.push({...p,id,seed:art.seed(id,114)});
  return roots;
 }
let understory;
function groveHerbs(s,stems,draw){
  understory??=B.stems().flatMap(o=>{
   const salt=B.hash(o.id*1.73+4);
   if(!o.a.startsWith('bamboo-')||o.y>B.Y1-.12||salt>(o.id>=1000?.72:.39))return [];
   const dx=(B.hash(o.id*.81+1)-.5)*.19,dy=(B.hash(o.id*4.1+2)-.38)*.10;
   const x=o.x+dx,y=o.y+dy;
   const width=.12+B.hash(o.id*3.28+19)*.11;
   if(x-width*.32<W.MAP_SIDES.x0||x+width*.32>W.MAP_SIDES.x1||
    y<B.Y0||y>B.Y1)return [];
   const clearing=B.CLEARING;
   if(Math.hypot((x-clearing.x)/(clearing.rx+.05),(y-clearing.y)/(clearing.ry+.03))<1)return [];
   return [{id:o.id,x:o.x,y:o.y,fern:[Math.floor(B.hash(o.id*5.9+12)*6),x,y,width,dx<0]}];
  });
  const standing=new Map((stems??B.stems(s)).map(q=>[q.id,q]));
  const life=B.culmState(s);
  for(const site of understory){
   const id='grove-'+site.id,change=s.world.wildPlants?.herbs?.[id];
   if(change===false)continue;
   if(change){
    const [cell,,,width,flip]=site.fern;
    draw([cell,change.x,change.y,width,flip],id);continue;
   }
   if(life.gone.has(site.id)||life.fallen.has(site.id)||s.world.bambooRegrowth?.[site.id]?.dormant)continue;
   const stem=standing.get(site.id);
   if(!stem||stem.replantShoot!==undefined)continue;
   if(stem.growthAge===undefined){draw(site.fern,id);continue;}
   const [cell,x,y,width,flip]=site.fern;
   draw([cell,x+stem.x-site.x,y+stem.y-site.y,width,flip],id);
  }
}

function groundBlocks(s,blocks,region,preview,restorePreview,moduleBatch,decorRestoreBatch){
  // A narrow path can be occupied even when its render layer is flat.
  const decor=D.sites(s,preview,restorePreview);
  for(const batch of [moduleBatch,decorRestoreBatch])if(batch){
   for(const point of batch.points)decor.push(D.pose(point));
  }
  for(const site of decor)if(site?.region==='lower'){
   const bases=D.footprints(site);
   if(!bases.length&&D.family(site.id)==='dirt'){
    const path=D.shape({...site,turn:site.turn??0});
    if(path)for(let i=0;i<=8;i++){
     const {x,y}=path.at(i/8);
     bases.push({id:site.id,x0:x-.059,x1:x+.059,y0:y-.037,y1:y+.037});
    }
   }
   for(const b of bases)if(W.boxesOverlap(b,region))blocks.push(b);
  }
  for(const site of B.benchSites(s,preview,restorePreview)){
   const b=B.benchFootprint(site);
   if(W.boxesOverlap(b,region))blocks.push(b);
  }
 return blocks;
}
const leafSpecies=['fern','sedge','clover','young-bamboo','fern','broadleaf'];
const leafNames=['고사리','사초','세잎클로버','어린 대나무','고사리','넓은잎풀'];
function herbRoots(s,add){
 const bounds=W.travelBounds(s),blocks=groundBlocks(s,S.obstructions(s,{},null,null,bounds),bounds);
 const Sh=typeof module==='object'?require('./shelter'):globalThis.ForestShelter;
 const field=typeof module==='object'?require('./meadow-seasons'):globalThis.ForestMeadowSeasons;
 for(const [group,plants,area] of [['path',FOOTPATH_GRASS],['shore',SHORE_PLANTS,'lakeshore'],['field',field.meadowPlants,'south']]){
  if(area&&!W.areaOpen(s,area))continue;
  plants.forEach((plant,i)=>{
   const id=group+'-'+i,p=herbPoint(s,id,plant);
   if(!p||!W.inside(s,p,bounds)||W.inWater(s,p))return;
   if(area?Sh.cover(s,p):S.contact(p,blocks)==='behind')return;
   add('herb',id,p,false,{name:area?'물가 들풀':'길가 풀',species:area?'shore':'path'});
  });
 }
 for(const p of sprigs(s,blocks))add('herb',p.id,p,false,{name:leafNames[p.cell],species:leafSpecies[p.cell],cell:p.cell,width:p.width,side:p.side,small:p.small});
 if(W.areaOpen(s,'lower')){
  const boxes=bambooFootprints(s);
  groveHerbs(s,B.stems(s),([cell,x,y],id)=>{
   const p={x,y};
   if(S.contact(p,blocks)!=='behind'&&!boxes.some(b=>W.inside(s,p,b)))
    add('herb',id,p,false,{name:leafNames[cell],species:leafSpecies[cell],tip:groveTip});
  });
 }
}
function validate(s){
 const d=s.world.wildPlants;
 if(d===undefined)return;
 const invalid=()=>fail('야생 식물의 자리와 생장 기록을 확인해 주세요.');
 const array=(a,n,valid)=>a===undefined||Array.isArray(a)&&a.length<=n&&new Set(a.map(q=>q?.id)).size===a.length&&a.every(q=>q&&valid(q));
 if(d?.version!==1||!array(d.ferns,24,q=>/^sf-div-([1-9]|1\d|2[0-4])$/.test(q.id)&&S.site(q.from)&&s.world.southFerns?.[q.id])||
  !array(d.duck,32,q=>/^duck-\d+$/.test(q.id)&&Number.isFinite(q.x)&&Number.isFinite(q.y)&&W.waterD(q.x,q.y)<1&&
   Number.isInteger(q.tile)&&q.tile>=0&&q.tile<6&&q.size>0&&q.size<=16))invalid();
 if(d.herbs!==undefined){
  if(!d.herbs||Array.isArray(d.herbs)||typeof d.herbs!=='object'||Object.keys(d.herbs).length>1024)invalid();
  for(const [id,p] of Object.entries(d.herbs)){
   if(!/^(?:path-(?:[0-9]|1[0-9]|2[01])|shore-[0-4]|field-[0-5]|grove-\d{1,6}|edge-[a-z0-9-]{1,64}-[01])$/.test(id))invalid();
   if(p===false)continue;
   if(!Number.isFinite(p?.x)||!Number.isFinite(p?.y)||!W.inside(s,p,W.viewBounds(W.withOwnedAreas(s))))invalid();
   if(id.startsWith('edge-')&&(!Number.isInteger(p.cell)||p.cell<0||p.cell>5||!(p.width>0&&p.width<1)||
    ![1,-1].includes(p.side)||typeof p.small!=='boolean'))invalid();
  }
 }
 if(d.cleared!==undefined){
  const keys=d.cleared;
  if(!keys||typeof keys!=='object'||Array.isArray(keys)||
    Object.entries(keys).some(([id,value])=>value!==true||(W.Reeds.art(id)?
     [...W.Reeds.all(s),...W.Reeds.stored(s)].some(q=>q.id===id):
     !S.site(id)||s.world.southFerns?.[id])))invalid();
 }
 // Wild grass has hundreds of independent seeds. Only newly planted clumps use numbered slots.
 for(const [name,pattern,limit] of [['grass',/^\d+$/,4096],['creek',/^(flower-[0-3]-[01]|waterleaf-[0-3])$/,12],
  ['recover',/^[\w-]{1,64}$/,512]]){
  if(d[name]===undefined)continue;
  if(!d[name]||typeof d[name]!=='object'||Array.isArray(d[name])||Object.keys(d[name]).length>limit||
    Object.entries(d[name]).some(([id,v])=>!pattern.test(id)||(name==='recover'?(!Number.isSafeInteger(v)||v<0):v!==true)))invalid();
 }
}
const names={herb:'들풀',wood:'이끼숲 고사리',tree:'나무',moss:'이끼 자리',south:'남쪽 숲 고사리',reed:'갈대 군락',flower:'물봉선',waterleaf:'물수세미',
 lily:'수련',duck:'개구리밥',grass:'은빛 억새',fern:'대숲 고사리',shoot:'죽순',bamboo:'대나무'};
const groveTip='대숲과 이끼숲이 만나는 길옆이나 대숲의 빈 땅';
const fernTip='호숫가를 포함한 열린 숲의 마른 땅';
const tips={herb:'숲의 마른 땅',wood:fernTip,tree:'다른 나무와 떨어진 빈 땅',moss:'이끼 자리를 옮길 마른 땅',south:'남쪽 숲과 시냇가, 바람들판 초입의 마른 땅',reed:'호숫가나 시냇가의 얕은 물',
 flower:'시냇물 옆의 마른 둑',waterleaf:'징검다리에서 떨어진 얕은 시냇물',lily:'호숫가 안쪽의 얕은 물',
 duck:'호숫가의 잔잔한 물',grass:'시냇물 건너편과 바람들판의 마른 땅',fern:fernTip,shoot:groveTip,bamboo:groveTip};
function list(s,filter){
 const cal=E.calendar(s),out=[],d=s.world.wildPlants;
 function add(kind,id,q,mature,extra){
  if(filter&&kind!==filter)return;
  const key=kind+'-'+id;
  const reason=kind==='herb'||kind==='decor'?'옮겨 심을 수 있지만 포기는 나눌 수 없어요.':kind==='tree'||kind==='shoot'||kind==='moss'?'옮겨 심을 수 있어요.':cal.id==='winter'?'겨울에는 포기를 나눌 수 없어요.':
   extra?.stage===3?'시든 잎은 두면 양분이 되고, 거두면 낙엽 한 장이 돼요.':extra?.stage===4?'뿌리에서 새순이 돋을 준비를 해요.':
   !mature?'다 자라면 나눌 수 있어요.':d?.recover?.[key]>s.worldTick?'포기를 나눈 뒤 회복하고 있어요.':'';
  out.push({key,id,kind,x:q.x,y:q.y,name:names[kind],reason,tip:tips[kind],...extra});
 }
 const want=k=>!filter||filter===k;
 if(want('herb'))herbRoots(s,add);
 if(want('decor'))for(const p of D.sites(s))if(plantGroup(p.id))
  add('decor',p.id,p,false,{name:p.name,tip:p.region==='lower'?'대숲의 빈 땅':'바람들판의 마른 땅'});
 if(want('tree'))for(const t of Trees.active(s))if(W.areaContains(s,t))add('tree',t.id,t,false,{name:Trees.name(t.id)});
 if(want('mosslet'))for(const p of FieldCraft.placed(s))if(p.type==='small-moss'&&W.areaContains(s,p))
  add('mosslet',p.id,p,false,{name:'작은 이끼',tip:'열린 숲의 마른 땅',reason:'다섯 포기를 가까이 심으면 이끼 자리를 만들 수 있어요.'});
 if(want('moss'))for(const p of Obj.patchesOf(s,'moss'))if(W.areaContains(s,p))add('moss',p.id,p,false);
 if(want('wood'))for(const p of S.mossPlants(s))add('wood',p.id,p,p.stage===2,{from:p.from,age:p.age,stage:p.stage});
 if(want('south'))for(const p of S.selectable(s))add('south',p.id,p,p.stage===2,
  {age:p.age,stage:p.stage,name:S.plantName(p),species:S.species(p),tip:S.species(p)==='fern'?fernTip:tips.south});
 if(want('reed'))for(const p of W.Reeds.all(s))if(W.areaContains(s,p))add('reed',p.id,p,W.Reeds.stage(p)===2);
 if(W.areaOpen(s,'lakeshore')&&W.liquidLake(s)&&cal.id!=='winter'){
  if(want('lily'))for(const p of s.world.lake.lilies??[]){
   const stage=W.lilyStage(s,p);
   if(stage&&!['sink','wither'].includes(stage))add('lily',p.id,p,stage==='full');
  }
  if(want('duck')&&(cal.id!=='spring'||cal.into>550))for(const p of duckweed(s))if(W.waterD(p.x,p.y)<.98)add('duck',p.id,p,true);
 }
 if((want('flower')||want('waterleaf'))&&W.areaOpen(s,'creek')){
  for(const p of C.vegetation(s,W.streamGeometry(s),C.sites(s),cal,0,true)){
   const q=C.records(s).find(q=>q.id===p.id);
   add(p.submerged?'waterleaf':'flower',p.root??p.id,p,!p.phase||p.phase.stage===2,{wild:!!p.root,record:q?.id});
  }
 }
 if(want('grass')&&W.areaOpen(s,'meadow')){
  const end=W.SOUTH_SCROLL_END,pools=P.active(s),arch=W.meadowRuin(s),blocks=G.obstructions(s,pools,arch);
  const roots=G.withReplanted(G.layout(G.meadowAnchors(false),cal.year,s.world.silvergrassWind,end),s,cal);
  const tufts=G.partForTrail(s,G.renderedTufts(roots,cal,pools,blocks,G.active(s),end,undefined,d?.grass),blocks,arch);
  const Sh=typeof module==='object'?require('./shelter'):globalThis.ForestShelter;
  const openings=s.shelters.facilities.filter(f=>W.areaContains(s,f)).map(Sh.entrancePolygon);
  for(const p of tufts){
   if(!G.visibleRoot(s,p,openings))continue;
   add('grass',p.id??String(p.rootId??p.seed),p,p.style.stage===3,{wild:!p.planted,
    start:p.growthStart??(p.born?(p.born-1)*7200:-7200)});
  }
 }
 if(W.areaOpen(s,'lower')){
  if(want('fern'))for(const p of W.BambooFerns.all(s))if(!p.stored&&!p.dormant&&p.regrowAt==null)add('fern',p.id,p,W.BambooFerns.stage(p)===2,{stage:W.BambooFerns.stage(p)});
  if(want('shoot'))for(const p of B.liveShoots(s))add('shoot',p.id,p,false);
  if(want('bamboo')){
   const life=B.culmState(s);
   for(const [i,t] of (s.world.bambooCycle?.young??[]).entries())if(!t.dormant)
    add('bamboo','young-'+i,{x:t.x,y:t.y+B.YOUNG_ROOT_OFFSET},B.cycleClock(s)-t.at>=B.CYCLE.GROW);
   for(const {o,i} of B.trunks(s))if(!life.gone.has(i)&&!life.dry.has(i)&&!life.fallen.has(i)&&
     W.inside(s,o,W.travelBounds(s)))add('bamboo',String(i),o,(o.growthAge??B.CYCLE.GROW)>=B.CYCLE.GROW);
  }
 }
 return out;
}
// Every individual transplant is eligible. A storage bucket is not a species:
// clover and sedge each have both scenery roots and growing southern roots.
function standKind(q){
 if(!q?.kind)return null;
 if(q.kind==='tree')return 'tree/'+Trees.kind(q.id);
 if(q.kind==='decor')return 'decor/'+D.typeOf(q.id);
 if(q.species==='clover'||q.species==='sedge')return q.species;
 return q.species?q.kind+'/'+q.species:q.kind;
}
const groupable=q=>!!standKind(q);
const samePlant=(a,b)=>groupable(a)&&standKind(a)===standKind(b);
const canCutStand=q=>['grass','bamboo','shoot','fern'].includes(q?.kind);
function stand(rows,first,radius){
 if(!groupable(first))return [];
 return [first,...rows.filter(q=>samePlant(q,first)&&q.key!==first.key&&gap(q,first)<=radius)];
}
function standRoots(s,selection){
 const first=selection?.[0];
 if(!groupable(first)||selection.length<2||new Set(selection.map(q=>q.key)).size!==selection.length)
  fail('같은 종류의 식물을 두 포기 이상 골라 주세요.');
 const byKind=new Map(),roots=selection.map(old=>{
  if(!byKind.has(old.kind))byKind.set(old.kind,new Map(list(s,old.kind).map(q=>[q.key,q])));
  const q=byKind.get(old.kind).get(old.key);
  if(!q||!samePlant(old,q)||old.x!==q.x||old.y!==q.y)fail('군락이 달라졌어요. 다시 골라 주세요.');
  return q;
 });
 if(roots.some(q=>!samePlant(q,roots[0])))fail('같은 종류의 식물만 함께 옮길 수 있어요.');
 return roots;
}
// Only the planting tool extends beyond the grove. Keep wild shoots and
// automatic replacements in their native band, even when the border is open.
function bambooSoil(s,p,blocks){
 if(!W.areaOpen(s,'lower')||!W.inside(s,p,W.accessTravel(s))||W.inWater(s,p)||!Space.walkable(s,p))return false;
 if(!B.inside(p)){
  if(!W.inside(s,p,W.MOSS_EDGE)||onConnector(p))return false;
  const region=W.MOSS_EDGE;
  const bases=groundBlocks(s,S.obstructions(s,{},null,null,region),region);
  if(S.contact(p,bases)==='behind'||S.mossRoots(s).some(q=>gap(q,p)<S.MOSS_GAP))return false;
 }
 return !blocks.some(b=>p.x>=b.x0-.018&&p.x<=b.x1+.018&&p.y>=b.y0-.014&&p.y<=b.y1+.014);
}
function onConnector(p){
 return p.y>=B.Y1&&p.y<=W.BAMBOO_TRAIL.y&&Math.abs(p.x-W.bambooConnectorX(p.y))<.075;
}
function checkFernGround(s,targets,kind){
 const region=W.travelBounds(s),blocks=groundBlocks(s,S.obstructions(s,{},null,null,region),region);
 const other=[];
 if(kind!=='wood')other.push(...S.mossRoots(s));
 if(kind!=='south'&&W.areaOpen(s,'south'))other.push(...S.selectable(s));
 if(kind!=='fern'&&W.areaOpen(s,'lower'))other.push(...W.BambooFerns.all(s).filter(q=>!q.stored&&!q.dormant));
 const meadow=targets.some(p=>p.y>=W.SOUTH_STREAM.end-.2)?G.obstructions(s):[];
 if(targets.some(p=>p.y>=W.REGIONS.south.y0&&p.y<=W.MEADOW_EDGE.y1))other.push(...G.plants(s));
 if(W.areaOpen(s,'lower')&&targets.some(p=>W.inside(s,p,W.MOSS_EDGE))){
  other.push(...B.trunks(s).map(q=>q.o),...B.liveShoots(s));
  for(const q of s.world.bambooCycle?.young??[])if(!q.dormant)other.push({x:q.x,y:q.y+B.YOUNG_ROOT_OFFSET});
 }
 for(const p of targets){
  if(!W.fernGround(s,p)||W.inStream(s,p)||W.streamFlooded(s,p)||!Space.walkable(s,p)||
   W.inside(s,p,W.REGIONS.south)&&S.path(p)||W.areaOpen(s,'lower')&&onConnector(p)||S.contact(p,blocks)==='behind'||
   p.y>=W.REGIONS.south.y0&&G.onTrail(s,p)||G.contact(p,meadow))
   fail('물과 길, 사물 밑동을 피해 열린 숲의 마른 땅을 골라 주세요.');
  if(other.some(q=>gap(p,q)<S.MOSS_GAP))fail('다른 식물과 조금 떨어뜨려 주세요.');
 }
}
function moveStand(s,selection,point){
 const roots=standRoots(s,selection),first=roots[0];
 const dx=point?.x-first.x,dy=point?.y-first.y;
 if(!Number.isFinite(dx+dy)||gap(point,first)<.025)fail('원래 자리에서 조금 떨어진 곳을 골라 주세요.');
 const targets=roots.map(q=>({x:q.x+dx,y:q.y+dy}));
 const ids=new Set(roots.map(q=>q.id)),w=s.world;
 if(targets.some(p=>!W.areaContains(s,p)))fail('군락 전체가 열린 숲 안에 들어와야 해요.');
 if(first.kind==='grass'){
  const other=G.plants(s).filter(p=>!ids.has(p.id));
  // Keep natural spacing within the selected clump, even across its former footprint.
  const check={...s,world:{...w,silvergrassPlants:other}};
  for(const p of targets)previewSilvergrass(check,p,undefined,true);
  const d=data(s);
  roots.forEach((q,i)=>{
   G.place(s,{...targets[i],id:q.wild?undefined:q.id},E.calendar(s),q.wild?q:null);
   if(!q.wild)return;
   const child=G.plants(s).at(-1);
   (d.grass??={})[q.id]=true;
   if(d.recover?.[q.key])d.recover['grass-'+child.id]=d.recover[q.key];
  });
 }else if(['fern','tree','decor','moss','reed'].includes(first.kind)){
  if(first.kind==='fern')checkFernGround(s,targets,'fern');
  layout(s,Object.fromEntries(roots.map((q,i)=>[q.id,targets[i]])));
 }else if(first.kind==='bamboo'||first.kind==='shoot'){
  const blocks=bambooFootprints(s),cycle=B.cycleOf(s);
  const other=[...B.trunks(s).filter(t=>!ids.has(String(t.i))&&!cycle.gone.includes(t.i)).map(t=>t.o),
   ...B.liveShoots(s).filter(t=>!ids.has(t.id)),...cycle.young.flatMap((q,i)=>q.dormant||ids.has('young-'+i)?[]:
    [{x:q.x,y:q.y+B.YOUNG_ROOT_OFFSET}])];
  for(const p of targets){
   if(!bambooSoil(s,p,blocks))
    fail('길과 사물을 피해 군락이 들어갈 자리를 골라 주세요.');
   if(other.some(t=>gap(t,p)<.065))fail('다른 대나무와 겹쳐요. 조금 옆으로 옮겨 보세요.');
  }
  roots.forEach((q,i)=>moveCulm(s,q,targets[i]));
  s.layoutRevision++;
 }else{
  // All roots vacate their old positions together. Keep the single transplant
  // terrain checks, growth clocks and save format on the transaction draft.
  const moving=new Set(roots.map(q=>q.key));
  const herbs=roots.some(q=>q.kind==='herb')?list(s,'herb'):null;
  const creek=first.kind==='flower'||first.kind==='waterleaf'
   ?C.fixedSites(s,false).filter(p=>!ids.has(p.id)):null;
  roots.forEach((q,i)=>{
   targets[i]=placeRoot(s,q,targets[i],false,herbs,{moving,creek});
   if(creek)creek.push({...targets[i],id:q.id,source:q});
  });
  s.layoutRevision++;
 }
 event(s,'layout',first.name+' '+roots.length+'포기를 함께 옮겼어요.');
 return targets;
}
function moveCulm(s,q,p){
 if(q.kind==='shoot'){Object.assign(B.shoot(s,q.id),p,{transplanted:true});return;}
 if(q.id.startsWith('young-')){
  const child=B.cycleOf(s).young[Number(q.id.slice(6))];
  Object.assign(child,{form:B.shootForm(child),x:p.x,y:p.y-B.YOUNG_ROOT_OFFSET});
  return;
 }
 const rows=s.world.bambooRegrowth??={};
 rows[q.id]={...p,age:rows[q.id]?.age??B.CYCLE.GROW};
}
function place(s,key,point,divide=false){
 const roots=list(s,key.split('-')[0]),q=roots.find(p=>p.key===key);
 if(!q)fail('식물이 자리를 옮겼어요. 다시 골라 주세요.');
 return placeRoot(s,q,point,divide,roots);
}
function placeRoot(s,q,point,divide,roots,{moving,creek}={}){
 const {key}=q;
 const other=t=>divide||t.id!==q.id&&!moving?.has(q.kind+'-'+t.id);
 if(divide&&q.reason)fail(q.reason);
 if(!Number.isFinite(point?.x)||!Number.isFinite(point?.y)||!W.areaContains(s,point))fail('열린 숲 안에서 자리를 골라 주세요.');
 const p={x:point.x,y:point.y},w=s.world,d=data(s),cal=E.calendar(s),id=q.id;
 const far=()=>fail('심을 곳을 다시 골라 주세요. '+q.tip+'에 심을 수 있어요.');
 if(gap(q,p)<.025)fail('원래 자리에서 조금 떨어진 곳을 골라 주세요.');
 const full=()=>fail('이곳에 더 심을 자리가 없어요. 다른 포기를 옮겨 보세요.');
 const crowded=()=>fail('다른 식물과 조금 떨어뜨려 주세요.');
 const initial=s.layoutRevision;
 // Both halves retain leaves. Resume the existing weather and growth clocks at half maturity.
 const half=W.BambooFerns.matureAge/2;
 let child=null,result=p;
 switch(q.kind){
 case 'herb':{
  if(!Space.walkable(s,p)||W.inWater(s,p)||W.inStream(s,p)||
   S.contact(p,groundBlocks(s,S.obstructions(s,{},null,null,W.travelBounds(s)),W.travelBounds(s)))==='behind')far();
  if(id.startsWith('grove-')&&!bambooSoil(s,p,bambooFootprints(s)))far();
  if(roots.some(t=>other(t)&&gap(t,p)<.042))crowded();
  const changes=d.herbs??={};
  changes[id]=id.startsWith('edge-')?{...p,cell:q.cell,width:q.width,side:q.side,small:q.small}:p;
  break;
 }
 case 'mosslet':FieldCraft.move(s,id,p);break;
 case 'decor':case 'tree':case 'moss':
  layout(s,{[id]:p});break;
 case 'wood':{
  checkFernGround(s,[p],q.kind);
  if(S.mossRoots(s).some(t=>other(t)&&gap(p,t)<S.MOSS_GAP))crowded();
  const rows=d.mossFerns??={};
  child=id;
  if(divide){
   let i=S.mossSites.length;
   while(rows['mf-'+i])i++;
   if(i>=S.mossSites.length+24)full();
   child='mf-'+i;
   rows[id]={...S.record(s,q,half),from:q.from};
  }
  rows[child]={...S.record(s,p,divide?half:q.age),from:q.from};
  break;
 }
 case 'south':{
  if(q.species==='fern'||W.areaOpen(s,'meadow')&&W.inside(s,p,W.MEADOW_EDGE))checkFernGround(s,[p],q.kind);
  else if(!S.soil(s,p))far();
  else if(G.plants(s).some(z=>gap(p,z)<S.MOSS_GAP))crowded();
  const plants=S.selectable(s);
  if(plants.some(z=>other(z)&&gap(p,z)<(z.form===5?.032:.092)))crowded();
  const records=w.southFerns??={};
  let target=id;
  if(divide){
   const extra=d.ferns??=[];
   if(extra.length>=24)full();
   let slot=1;while(extra.some(q=>q.id==='sf-div-'+slot))slot++;
   target='sf-div-'+slot;
   extra.push({id:target,from:extra.find(z=>z.id===id)?.from??id});
   if(id.startsWith('sf-bank-')&&!records[id]){
    const {start,wet,hot,age}=S.record(s,q,half);
    (d.bankGrowth??={})[id]={start,wet,hot,age};
   }else records[id]=S.record(s,q,half);
  }else if(d.bankGrowth)delete d.bankGrowth[id];
  records[target]=S.record(s,p,divide?half:q.age);
  child=target;break;
 }
 case 'grass':{
  if(roots.some(t=>(divide||t.key!==q.key)&&gap(t,p)<.060))crowded();
  const dest=divide||q.wild?undefined:id;
  const movingWild=q.wild&&!divide;
  const pose=previewSilvergrass(s,p,dest,movingWild);
  G.place(s,pose,cal,movingWild?q:null);
  if(!dest){
   const root=G.plants(s).at(-1);child=root.id;
   if(divide)root.divided=true;
   else (d.grass??={})[id]=true;
  }
  break;
 }
 case 'fern':case 'reed':{
  const f=q.kind==='fern',model=f?W.BambooFerns:W.Reeds;
  const taken=new Set([...model.all(s),...(f?[]:model.stored(s))].map(a=>a.id));
  const target=divide?model.ids.find(k=>!taken.has(k)):id;
  if(!target)full();
  if(f)checkFernGround(s,[p],q.kind);
  layout(s,{[target]:p});child=target;
  if(f&&divide)for(const fern of model.all(s))if(fern.id===id||fern.id===target)fern.growthAge=half;
  break;
 }
 case 'flower':case 'waterleaf':{
  const type=q.kind==='flower'?C.BALSAM:C.MILFOIL;
  const target=divide||q.wild?C.nextId(s,type):id;
  if(!target)full();
  const next=previewCreekProp(s,p,target,creek&&{neighbors:creek,source:q});
  if(divide&&gap(next.pose,q)<.075)crowded();
  result={x:next.pose.x,y:next.pose.y};
  if(next.purchase){
   w.creekDecor=next.decor;
   if(!divide){
    (d.creek??={})[id]=true;
    if(type===C.BALSAM)w.creekDecor.at(-1).plantedAt=Math.max(0,s.worldTick-1800);
   }
  }else if(creek)w.creekDecor=next.decor;
  else moveCreekProp(s,p,target);
  child=target;break;
 }
 case 'lily':case 'duck':{
  const lake=w.lake,lily=q.kind==='lily',depth=W.waterD(p.x,p.y);
  if(!W.inWater(s,p)||depth<(lily?.55:.58)||depth>(lily?.94:.95))far();
  const rows=lily?lake.lilies:(d.duck??=defaults.map(a=>({...a})));
  if(rows.some(a=>other(a)&&Math.hypot(a.x-p.x,(a.y-p.y)*.62)<(lily?W.LILY.gap:.021)))crowded();
  if(!divide)Object.assign(rows.find(a=>a.id===id),p);
  else if(lily){
   if(rows.length>=W.LILY.max)full();
   child='lily'+(lake.nextId=(lake.nextId||0)+1);rows.push({...p,id:child,born:s.worldTick});
  }else{
   if(rows.length>=32)full();
   let slot=0;while(rows.some(q=>q.id==='duck-'+slot))slot++;
   child='duck-'+slot;rows.push({...rows.find(a=>a.id===id),...p,id:child,size:10});
  }
  break;
 }
 case 'shoot':case 'bamboo':{
  if(!bambooSoil(s,p,bambooFootprints(s)))far();
  const cycle=B.cycleOf(s);
  if(B.trunks(s).some(o=>(divide||q.kind!=='bamboo'||String(o.i)!==id)&&gap(o.o,p)<.065)||
    B.liveShoots(s).some(o=>(divide||o.id!==id)&&gap(o,p)<.075)||cycle.young.some(o=>gap({x:o.x,y:o.y+B.YOUNG_ROOT_OFFSET},p)<.08))crowded();
  if(q.kind==='shoot')Object.assign(B.shoot(s,id),p,{transplanted:true});
  else if(divide){
   if(cycle.young.length>=B.CYCLE.YOUNG_MAX)full();
   cycle.young.push({x:p.x,y:p.y-B.YOUNG_ROOT_OFFSET,at:B.cycleClock(s)});
  }else{
   moveCulm(s,q,p);
  }
  break;
 }
 default:fail('옮길 식물을 다시 골라 주세요.');
 }
 if(divide){
  const recovery=d.recover??={};
  for(const k in recovery)if(recovery[k]<=s.worldTick)delete recovery[k];
  recovery[key]=s.worldTick+E.DAY_SECONDS;
  if(child)recovery[q.kind+'-'+child]=s.worldTick+E.DAY_SECONDS;
 }else if(q.wild&&child&&d.recover?.[key])d.recover[q.kind+'-'+child]=d.recover[key];
 if(!moving&&s.layoutRevision===initial)s.layoutRevision++;
 return result;
}
// Recheck the exact root after confirmation. Young bamboo uses array indices
// and an old selection must never cut a neighbour that inherited an index.
function cutReason(s,q){
 if(q.kind==='mosslet')return '작은 이끼는 옮겨 심거나 보관할 수 있어요.';
 if(q.kind==='moss'&&!Obj.isCopy(q.id))return '기본 이끼 자리는 옮기거나 보관할 수 있어요.';
 if(q.kind==='tree'&&(Rec.sproutsAt(s,q.id).length||Trees.perchOwner(s,q.id)))
  return '새싹이나 친구가 머무는 나무는 베어낼 수 없어요.';
 if(q.kind==='wood'&&S.mossRoots(s).length<=1||q.kind==='south'&&S.selectable(s).length<=1||q.kind==='fern'&&W.BambooFerns.all(s).length<=1||
    q.kind==='reed'&&W.Reeds.all(s).length+W.Reeds.stored(s).length<=1||
    q.kind==='duck'&&duckweed(s).length<=1)
  return '다시 포기를 나눌 수 있도록 마지막 한 포기는 남겨 주세요.';
 if(q.kind==='bamboo'&&!q.id.startsWith('young-')&&s.world.bambooCycle?.gone.length>=B.CYCLE.GONE_MAX)
  return '새 대나무가 자랄 때까지 기다려 주세요.';
 return '';
}
function trim(s,selected){
 const q=list(s,selected.kind).find(p=>p.key===selected.key);
 if(!q||q.x!==selected.x||q.y!==selected.y||!['fern','south','wood'].includes(q.kind)||
    q.stage!==3||E.calendar(s).id==='winter')fail('시든 잎이 있는 포기를 다시 골라 주세요.');
 Litter.dropFrond(s,q);
 if(q.kind==='wood'){
  (data(s).mossFerns??={})[q.id]={...S.record(s,q,-E.DAY_SECONDS),from:q.from};
 }else if(q.kind==='south'){
  if(data(s).bankGrowth)delete data(s).bankGrowth[q.id];
  (s.world.southFerns??={})[q.id]=S.record(s,q,-E.DAY_SECONDS);
 }else{
  const fern=W.BambooFerns.all(s).find(p=>p.id===q.id);
  W.BambooFerns.resprout(fern);fern.rest=E.DAY_SECONDS;
 }
 s.layoutRevision++;
 event(s,'layout','시든 잎 한 장을 뿌리 곁에 내려놓았어요.');
}
function cut(s,selected){
 const q=list(s,selected.kind).find(p=>p.key===selected.key);
 if(!q||q.x!==selected.x||q.y!==selected.y)fail('식물의 자리가 바뀌었어요. 다시 골라 주세요.');
 removeRoot(s,q);
 s.layoutRevision++;
 event(s,'layout',q.name+' 한 곳을 정리했어요.');
}
function cutStand(s,selection){
 const roots=standRoots(s,selection);
 if(!canCutStand(roots[0]))fail('이 식물은 한 포기씩 정리해 주세요.');
 // Cutting a young culm removes an array slot. Consume those slots from the end.
 const slot=q=>q.id.startsWith('young-')?Number(q.id.slice(6)):-1;
 for(const q of roots.sort((a,b)=>slot(b)-slot(a)))removeRoot(s,q);
 s.layoutRevision++;
 event(s,'layout',roots[0].name+' '+roots.length+'포기를 정리했어요.');
}
function removeRoot(s,q){
 const reason=cutReason(s,q);
 if(reason)fail(reason);
 const {id,key,kind}=q,w=s.world,d=data(s);
 const without=rows=>rows.filter(p=>p.id!==id);
 switch(kind){
 case 'herb':(d.herbs??={})[id]=false;break;
 case 'decor':storeObject(s,id);discardStored(s,id);break;
 case 'wood':{
  const roots=d.mossFerns??={};
  if(Number(id.slice(3))>=S.mossSites.length)delete roots[id];else roots[id]=false;
  break;
 }
 case 'south':
  if(id.startsWith('sf-div-'))d.ferns=without(d.ferns);
  else (d.cleared??={})[id]=true;
  if(d.bankGrowth)delete d.bankGrowth[id];
  if(w.southFerns)delete w.southFerns[id];
  break;
 case 'tree':
  Friendship.cancel(s);w.trees=without(w.trees);break;
 case 'moss':
  storeObject(s,id);discardStored(s,id);break;
 case 'reed':
  if(W.Reeds.art(id))(d.cleared??={})[id]=true;
  w.reeds=without(w.reeds);break;
 case 'fern':w.bambooFerns=without(w.bambooFerns);break;
 case 'grass':
  if(q.wild)(d.grass??={})[id]=true;
  else w.silvergrassPlants=without(w.silvergrassPlants);
  break;
 case 'flower':case 'waterleaf':
  if(q.wild)(d.creek??={})[id]=true;
  else{
   w.creekDecor=without(w.creekDecor);
   if(w.creekFlips)delete w.creekFlips[id];
  }
  break;
 case 'duck':d.duck=without(duckweed(s));break;
 case 'lily':w.lake.lilies=without(w.lake.lilies);break;
 case 'shoot':w.bambooShoots.list=without(w.bambooShoots.list);break;
 case 'bamboo':{
  const cycle=B.cycleOf(s);
  if(id.startsWith('young-')){
   const slot=Number(id.slice(6));
   cycle.young.splice(slot,1);
   if(d.recover)for(let i=slot;i<cycle.young.length;i++){
    const from='bamboo-young-'+(i+1),to='bamboo-young-'+i;
    if(d.recover[from])d.recover[to]=d.recover[from];else delete d.recover[to];
   }
   if(d.recover)delete d.recover['bamboo-young-'+cycle.young.length];
  }else cycle.gone.push(Number(id));
  break;
 }
 default:fail('식물을 다시 골라 주세요.');
 }
 if(d.recover&&!key.startsWith('bamboo-young-'))delete d.recover[key];
}
return {plantGroup,groundBlocks,FOOTPATH_GRASS,SHORE_PLANTS,herbPoint,sprigs,groveHerbs,standKind,samePlant,groupable,canCutStand,stand,moveStand,cutStand,list,place,trim,cut,cutReason,validate,migrate,isRetired,duckweed};
});
