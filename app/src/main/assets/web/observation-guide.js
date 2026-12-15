(function(root,factory){
 const api=typeof module==='object'
  ?factory(require('./creek-neighbors'),require('./lake-fish'),require('./shore-bird'),require('./meadow-seasons'),require('./meadow-butterfly'),require('./south-neighbors'),require('./wind-meadow-life'),require('./meadow-gobi'),require('./bamboo-grove'))
  :factory(root.ForestCreekNeighbors,root.ForestLakeFish,root.ForestShoreBird,root.ForestMeadowSeasons,root.ForestMeadowButterfly,root.ForestSouthNeighbors,root.ForestWindMeadowLife,root.ForestMeadowGobi,root.ForestBambooGrove);
 if(typeof module==='object')module.exports=api;else root.ForestObservationGuide=api;
})(globalThis,function(Creek,Fish,Bird,Meadow,Butterfly,South,Wind,Gobi,Bamboo){
'use strict';

const lakeStages={eggs:'frog',tadpole:'frog',nymph:'dragonfly',pupa:'larva'};
const leafKinds={mite:'spidermite',keeper:'predatory-mite',mealy:'mealybug',lady:'ladybird'};
const soilKinds={gnat:'root-gnat',soilmite:'soil-mite'};
const soilHabitats={
 pillbug:'crevice','ant-body':'litter','springtail-rest':'litter','root-gnat':'litter',
 'soil-mite':'litter','rove-beetle':'crevice'
};
const {meadowPlants}=Meadow;
const [meadowX,meadowY]=meadowPlants[2];
const point=({x,y})=>({x,y});
const WIND_CATALOG={...Gobi.CATALOG,...Wind.CATALOG};
// 억새밭 한가운데. 어느 한 자리에 매이지 않는 멧새는 지역을 보여 준다.
const MEADOW_VIEW=Object.freeze({x:1.58,y:3.88});

// 바람들판 이웃은 '친구가 거기 있어야 나오는' 손님이라, 저장만 보고 되살릴 수 있는 것은 더피뿐이다.
// 멧새와 도마뱀은 장면이 들고 있는 방문 기억이 있어야 해서, 지금 보이는지 여기서 알 수 없다.
function windGuide(s,F,kind){
 const entry=WIND_CATALOG[kind];
 if(!entry)return null;
 if(kind==='wind-lizard'){
  const site=Wind.lizardSites(s)[0];
  return site?{text:entry.absent,point:point(site.bask),action:'주로 나타나는 자리 보기'}:{text:entry.noRuins};
 }
 if(kind==='wind-gobi')return {text:entry.absent,point:point(Gobi.HOMES[0]),action:'주로 나타나는 자리 보기'};
 return {text:entry.absent,point:point(MEADOW_VIEW),action:'주로 나타나는 지역 보기'};
}

function meadowLive(s,F,cal,add,memo){
 const [x,y,,size]=meadowPlants[2];
 const root={x,y},time=s.worldTick+.5;
 const clear=!F.World.inWater(s,root)&&!F.Shelter.cover(s,root);
 if(clear){
  const local=(u,v)=>({x:x+(u/128-.5)*size/360,y:y+(v-104)/128*size/576});
  const perch={...local(48.5,58),rootY:y};
  const host={blade:{lower:local(92,87),upper:local(108,73)},pupa:local(82.5,80.4),depth:y};
  const brood=Butterfly.development(s,cal);
  const young=Butterfly.youngPose(s,brood,host,time);
  const adult=Butterfly.frame(memo.butterfly??={},s,Butterfly.interval(s,cal),perch,time,false,()=>null,brood,host);
  const thawing=cal.id==='spring'&&s.patches.some(p=>p.exposure>0&&p.snowWater>.75*p.exposure);
  if(!thawing&&(young||adult?.opacity>.4))add('meadow-butterfly',young?.point??adult);
  const chirp=Meadow.cricketTime(s,cal);
  if(chirp!==null){
   const lane=Meadow.cricketLane(s,{x:x+.26*size/360,y:y+.04*size/576,rootY:y},
    {x:x-.23*size/360,y:y-.16*size/576},{x:x+.012*size/360,y:y-.12*size/576});
   const pose=Meadow.cricketPose(chirp,time,lane,s.settings.reducedMotion);
   if(pose?.opacity>.4)add('meadow-cricket',pose);
  }
 }

 const visits=South.visits(s,cal);
 if(!visits.length)return;
 const perches=[];
 for(let i=0;i<2;i++){
  const [x,y,,width]=meadowPlants[i],root={x,y};
  if(!F.World.inWater(s,root)&&!F.Shelter.cover(s,root))
   perches[i]={x:x+([74,69][i]/128-.5)*width/360,y:y-25/128*width/576,depth:y};
 }
 for(const visit of visits){
  const pose=South.frame(memo.south??={},s,visit,time,perches,s.settings.reducedMotion);
  if(pose?.opacity>.45&&!pose.behindTree)add(South.sightingId(visit.kind),pose);
 }
}

// The encyclopedia reads wildlife while the scene is paused. Only the live scene records a sighting.
function live(s,F,memo={}){
 const W=F.World,C=F.Creatures,cal=F.Environment.calendar(s),now=s.worldTick;
 const sightings=new Map();
 const add=(id,p,detail,action)=>{
  const region=W.regionAt(s,p);
  if(region&&!sightings.has(id))sightings.set(id,{point:point(p),place:id.startsWith('creek-')?'시냇가':W.REGION_NAMES[region],detail,action});
 };
 add('pillbug',W.pillbugPoint(s));
 const nest=W.sighting(s,'ant-nest');
 if(nest)add('ant-body',nest.point,C.antActive(s)?'둥지 곁에서 활동해요.':'둥지에서 쉬고 있어요.','둥지 보러 가기');
 else{
  const scout=C.antScout(s,memo.scout??={},now,s.settings.reducedMotion);
  if(scout?.alpha>.4)add('ant-body',scout);
 }
 for(const p of s.individuals){
  if(!p.active||p.mounted||F.Shelter.inside(s,p))continue;
  const neighbors=C.onLeaf(s,p.id);
  for(const [kind,id] of Object.entries(leafKinds))if(neighbors[kind])add(id,p);
  if(p.skill?.k==='mend'&&p.skill.phase==='do')add('mending-spider',p);
 }
 for(const g of C.groups(s)){
  if(g.kind==='springtail')add('springtail-rest',F.Litter.pile(s,g.pile));
  if(g.kind==='rove')add('rove-beetle',C.site(s,g.site),'젖은 낙엽 근처에서 살아요.','서식 자리 보기');
  else if(soilKinds[g.kind]&&(g.kind!=='gnat'||g.eggs>=2||g.larvae>0||g.adults>0))
   add(soilKinds[g.kind],C.site(s,g.site));
 }
 if(W.lakeOpen(s)){
  const storm=s.weather.wind>=60||s.weather.kind==='rain'&&s.weather.intensity>=.4;
  if(!W.frozen(s)){
   for(const o of s.world.lake.life??[]){
    if(o.kind==='frog'||o.kind==='dragonfly'||o.kind==='strider'&&storm)continue;
    if(o.kind==='mosquito'){
     const pose=W.mosquitoesVisible(s)&&W.mosquitoFlight(o,now+.5);
     if(pose?.alpha>.4)add('larva',pose);
    }else add(lakeStages[o.kind]??o.kind,o);
   }
   for(const id of ['frog','dragonfly'])add(id,W.sighting(s,id)?.point);
  }
  if(W.fireflies(s))add('lake-fireflies',{x:W.LAKE.cx-W.LAKE.ru,y:W.LAKE.cy});
  const fish=Fish.frame(s,now);
  if(fish?.carp.alpha>.30)add('lake-carp',fish.carp);
  if(fish?.catfish.alpha>.30)add('lake-catfish',fish.catfish);
  const start=Bird.start(s);
  if(start!==null){
   const key=[s.layoutRevision,start].join('|');
   if(memo.bird?.key!==key)memo.bird={key,site:Bird.site(s)};
   const pose=Bird.visit(s,now,memo.bird.site,start);
   if(pose?.alpha>.4)add('shore-bird',pose);
  }
 }
 if(W.southOpen(s))meadowLive(s,F,cal,add,memo);
 if(W.areaOpen(s,'meadow')){
  const gobi=Gobi.poses(s,now+.5,s.settings.reducedMotion).find(g=>g.depth<Gobi.VISIBLE_DEPTH);
  if(gobi)add('wind-gobi',gobi,'억새밭에서 흙을 파고 있어요.','더피 보러 가기');
 }
 if(memo.bamboo&&W.areaOpen(s,'lower'))for(const pose of Bamboo.neighbors(memo.bamboo,s,cal,now+.5)){
  if(pose.opacity>.52)add(pose.id,pose);
 }
 if(W.streamPreviewOpen(s)){
  const frame=Creek.frame(s,cal);
  for(const p of [...frame.sites,...frame.flora,...frame.neighbors])
   if(p.opacity>.52&&p.discoverable!==false&&W.creekRegionPoint(s,p))add(Creek.artKey(p.id),p);
 }
 return sightings;
}

function guide(s,F,kind,region,sightings){
 const W=F.World,found=sightings.get(kind);
 if(found)return {text:found.detail??'지금 '+found.place+'에 있어요.',point:found.point,action:found.action??'지금 보러 가기',live:true};
 const locked=region==='lakeshore'&&!W.lakeOpen(s)?'첫 봄이 지나 호수가 열리면 관찰할 수 있어요.':
  region==='south'&&!W.southOpen(s)?'첫 여름이 지나 남쪽 숲이 열리면 관찰할 수 있어요.':
  region==='creek'&&!W.streamPreviewOpen(s)?W.creekDiscoverable(s)?'남쪽 숲에서 물소리를 따라가 시냇가를 발견해 주세요.':'남쪽 숲이 열리면 시냇가로 가는 길이 생겨요.':
  region==='meadow'&&!W.areaOpen(s,'meadow')?'시냇가를 지나 바람들판이 열리면 관찰할 수 있어요.':
  region==='lower'&&!W.areaOpen(s,'lower')?'바람들판 남쪽에서 대숲으로 이어지는 샛길을 찾아보세요.':null;
 if(locked)return {text:locked};
 if(region==='meadow')return windGuide(s,F,kind)??{text:'지금은 모습을 볼 수 없어요.'};
 if(region==='lower')return {text:Bamboo.CATALOG[kind]?.guide??'대숲에서 관찰할 수 있어요.',
  point:Bamboo.viewPoint,action:'주로 나타나는 지역 보기'};
 if(region==='lakeshore'&&W.frozen(s))return {text:'호수가 녹으면 물가에서 다시 관찰할 수 있어요.'};
 /* 1.3.101 (user: "오브젝트는 옮길 수 있거든"): 사물에 기대는 이웃은 그 사물을 보관하면 아예 오지 않는다.
    성벽 도마뱀의 noRuins와 같은 방식으로, 그때는 사물을 다시 놓아 달라고 말한다. */
 const host=Creek.SPECIES[kind]?.host;
 if(host&&Creek.storedBanks(s).some(bank=>bank.id===host))
  return {text:(Creek.CATALOG[host]?.name??'그 자리')+'를 시냇가에 다시 놓아 주면 거기서 만날 수 있어요.'};
 const habitat=soilHabitats[kind]&&F.Objects.patch(s,soilHabitats[kind])||
  sightings.get(Creek.SPECIES[kind]?.host)?.point;
 const place=habitat||(region==='lakeshore'?{x:W.LAKE.cx-W.LAKE.ru,y:W.LAKE.cy}:
  region==='south'?{x:meadowX,y:meadowY}:region==='creek'?{x:1.46,y:2.43}:null);
 return {text:'지금은 모습을 볼 수 없어요.',point:W.regionAt(s,place)?point(place):null,
  action:habitat?'주로 나타나는 자리 보기':'주로 나타나는 지역 보기'};
}

return {live,guide};
});
