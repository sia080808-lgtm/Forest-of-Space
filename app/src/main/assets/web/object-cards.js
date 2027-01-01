(function(root,factory){const api=factory(typeof module==='object'?require('./engine.js'):root.Forest,typeof module==='object'?require('./creek-neighbors.js'):root.ForestCreekNeighbors);if(typeof module==='object')module.exports=api;else root.ForestObjectCards=api;})(globalThis,function(F,Creek){
'use strict';
const O=F.Objects,Sh=F.Shelter,escape=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const number=v=>Number(Math.max(0,v).toFixed(2)).toString(),amount=v=>v>0&&v<.1?'0.1 미만':Number(Math.max(0,v).toFixed(1)).toString();
const metric=(id,label,value,note='')=>({id,label,value,note});
function usage(s,id){const ps=s.individuals.filter(p=>p.active&&!p.mounted&&p.objectTask?.object===id),inside=ps.filter(p=>O.at(s,p));return {count:inside.length,moving:ps.length-inside.length,used:inside.reduce((n,p)=>n+Sh.units(p),0)/4,reserved:ps.filter(p=>!inside.includes(p)).reduce((n,p)=>n+Sh.units(p),0)/4};}
const absorptionLabel=F=>'+'+Math.round((F.Trees.ABSORPTION-1)*100)+'%';
const PERCH_HINT={
 cherry:'작은 성체 친구가 낮은 가지에 자리를 잡아요.',
 zelkova:'엘레판과 슈퍼범은 굵은 줄기에, 작은 성체 친구는 낮은 가지에 자리를 잡아요.',
 willow:'물을 좋아하는 코로나와 슈퍼범이 물가의 줄기에 자리를 잡아요.'
};
function treeHistory(s,id){
 const tree=F.Trees.active(s).find(t=>t.id===id);
 if(tree?.origin!=='squirrel')return null;
 const season=tick=>F.Environment.calendar({...s,worldTick:tick??s.worldTick});
 const stamp=tick=>tick!=null?season(tick).name+' '+season(tick).day+'일째':'';
 const type=F.Trees.kind(id),story=tree.seedHistory;
 const place=story?F.World.REGION_NAMES[F.World.regionAt(s,story)]:'';
 const first=story?.emergedAt;
 return {id,type,name:F.Trees.TYPES[type].name,place,
  frames:[{stage:0,title:'묘목',season:season(first).id,stamp:stamp(first)},
   ...(F.Trees.stage(tree)===2?[{stage:2,title:'성목',season:season(tree.matureAt).id,stamp:stamp(tree.matureAt)}]:[])]};
}
function treePerch(s,id,type,m){
 const growth=F.Trees.growthStatus(s,id);
 m.treeHistory=treeHistory(s,id);
 m.rows.unshift(['성장 단계',growth.name]);
 if(growth.stage<2){
  const next=growth.stage===0?'어린나무':'성목';
  m.status=growth.paused?'자라는 데 필요한 자리가 좁아요':(growth.stage===0?'묘목이':'어린나무가')+' 자라고 있어요';
  m.rows.push(['다음 단계',growth.paused?next+' · 간격 확보 후 성장':next+'까지 게임 시간 약 '+Math.ceil(growth.seconds/60)+'분']);
  m.effects=['성목이 되면 친구가 착생할 수 있어요.'];
  m.actions=[];
  return m;
 }
 const owner=F.Trees.perchOwner(s,id);
 m.rows.push(['착생 자리',owner?.name||'빈자리']);
 m.effects.push(PERCH_HINT[type],'포자낭이 맺힌 친구는 잔잔한 낮에 찾아와요. 쉬는 동안 기운은 분당 1.5씩, 최대 75까지 차요.');
 if(owner){
  m.rows.push(['포자',F.Recruitment.sporeStatus(owner)]);
  m.effects.push('착생 중 광합성을 하면 포자가 자라요.');
  m.actions=[{action:'tree-unassign',label:'착생 자리 해제'}];
 }else m.actions=s.individuals.filter(p=>F.Trees.canAssign(p,id)).map(p=>({action:'tree-assign',friend:p.id,label:p.name+' 자리 잡기'}));
 return m;
}
function creekModel(s,id){
 if(!F.World.streamPreviewOpen(s))return null;
 const name=Creek.caption(id),type=Creek.kind(id);
 if(!name)return null;
 const record=Creek.records(s).find(p=>p.id===id);
 if(Creek.isPurchasedId(id)&&(!record||record.stored))return null;
 if(id===Creek.FALL)return {id,name,description:'물보라가 가볍게 퍼지는 시냇가의 작은 폭포',
  status:F.World.streamIce(s)>=.25?'물이 얼어 쉬러 오지 않아요.':F.World.streamWater(s).rise>=.5?'물이 불어나 친구들이 가까이 오지 않아요.':'잔잔한 아침에 친구가 마른 둑으로 쉬러 와요.',
  rows:[['배치','물길 위 · 기본 1개'],['휴식','12초를 마치면 기운 최대 1 회복']],
  effects:['비가 내리거나 물이 불고 얼음이 생기면 산책을 멈춰요.'],metrics:[],actions:[],facility:true};
 if(Creek.isSeat(id)){
  const seat=Creek.at(s,id);
  if(!seat)return null;
  const friend=s.individuals.find(p=>p.active&&p.stroll?.creek===id&&p.stroll.arrivedAt!=null);
  return {id,name,description:'시냇가에서 잠시 쉬어 가는 자리예요.',
   status:Creek.seatWet(s,seat)?'물이 빠지면 다시 쉴 수 있어요.':friend?'친구가 쉬고 있어요.':'지금은 비어 있어요.',
   metrics:[metric('visitor','쉬는 친구',friend?.name||'없음')],rows:[],effects:[],actions:[]};
 }
 const def=Creek.CATALOG[type],plant=Creek.isPlant(id),phase=record&&type===Creek.BALSAM?Creek.growth(s,record):null;
 const stage=phase?['어린 싹','잎이 자라는 포기','성숙한 포기'][phase.stage]:null;
 const habitat=type===Creek.MILFOIL?'시냇가의 얕은 물':type===Creek.BALSAM?'시냇가의 마른 둑':'물가의 마른 둑';
 const effects=type===Creek.BALSAM?['꽃이 피면 친구가 가까이에서 살펴봐요.']:type===Creek.MILFOIL?
  ['버들치 떼가 잎 사이에 잠깐 숨었다 나와요.']:[def.guide];
 if(type==='creek-moss-log')effects.push('시냇가 통나무에서는 한 번에 한 친구가 쉬어요.');
 if(type==='creek-riffle-stone')effects.push('비가 그치고 물이 잦아들면 다슬기가 바위 위에 올라와요.');
 if(phase?.winter)return {id,name,description:'겨울이 되어 시냇가 물봉선의 잎이 졌어요.',
  status:'봄이 오면 이 자리에 다시 잎이 돋아요.',metrics:[metric('season','겨울 모습',phase.stage===2?'마른 줄기와 씨방':'마른 줄기')],
  actions:[],facility:true,rows:[['배치',habitat],['성장 단계',stage],['개화 시기','늦여름~가을']],effects};
 const status=phase?(phase.flower?'꽃이 피었어요.':phase.stage===2?'늦여름부터 가을 사이에 꽃이 피어요.':'물이 가까운 둑에서 자라고 있어요.'):
  plant?(record?'꾸미기에서 심은 포기예요.':'시냇가에 자연스럽게 자란 포기예요.'):'시냇가에서 친구와 작은 이웃이 쓰는 자리예요.';
 return {id,name,description:def.text,status,metrics:stage?[metric('growth','성장 단계',stage)]:[],actions:[],facility:true,
  rows:[['배치',habitat],...(phase?[[phase.remaining?'다음 성장 단계':'개화 시기',phase.remaining?'게임 시간 약 '+Math.ceil(phase.remaining/60)+'분 뒤':'늦여름~가을']]:[])],effects};
}
function sproutModel(s,id){
 const R=F.Recruitment,p=s.individuals.find(p=>'sprout:'+p.id===id&&R.isSprout(p));
 if(!p)return null;
 const site=R.sproutSite(s,F.Trees,p),left=R.sproutLeft(s,p);
 const species=F.SPECIES.find(row=>row[0]===p.species)?.[1]||p.name;
 const parent=s.individuals.find(q=>q.id===p.parentId);
 const place=site.tree?F.Trees.name(site.tree.id)+' 밑동':F.World.REGION_NAMES[F.World.regionAt(s,site)]||'숲 바닥';
 const percent=Math.floor(100*(R.SPROUT_TICKS-left)/R.SPROUT_TICKS);
 return {id,name:species+' 새싹',description:place+' · '+R.generation(p)+'세',progress:percent,
  status:left?'때가 되면 스스로 걸어 나와 식구가 돼요.':'다 자랐어요. 걸어 나올 자리를 기다리고 있어요.',
  metrics:[metric('remaining','걸어 나오기까지',left?'약 '+Math.ceil(left/60)+'분':'성장 완료',left?'게임 시간 기준':''),
   ...(parent?[metric('parent','포자를 맺은 친구',parent.name)]:[])],rows:[],actions:[],effects:[]};
}
function decorModel(s,id,d){
 const D=F.BambooDecor,W=F.World;
 const p=D.records(s,d.region).find(p=>p.id===id&&!p.stored);
 if(!p||!W.areaOpen(s,d.region))return null;
 const type=d.type,area=W.REGION_NAMES[d.region],module=D.family(id);
 const m={id,name:d.name,description:area+' · 꾸미기',metrics:[],rows:[],actions:[],effects:[],
  status:'꾸미기에서 자리를 옮기거나 보관할 수 있어요.'};
 if(type===D.BASIN){
  const water=p.water??0;
  m.metrics=[metric('water','모인 빗물',amount(water)+' / '+D.BASIN_CAPACITY)];
  m.status=water>0?'친구들이 돌확에 고인 물을 마실 수 있어요.':'비가 내리면 돌확에 물이 고여요.';
 }else if(type===D.CHIME){
  const wind=s.weather.wind;
  m.metrics=[metric('wind','현재 바람',number(wind)+' / 100')];
  m.status=wind>=14&&wind<55&&!s.environment.storm?'친구가 가까이 오면 풍경이 울려요.':'바람이 알맞게 불 때 소리가 나요.';
 }else if(type===D.LAMP){
  m.status=D.lampLit(s,F.Environment)?'돌등에 불이 켜져 주변에 온기가 퍼져요.':'해가 지면 불이 켜져요.';
  m.effects.push('노을과 밤에 켜지고 겨울이나 눈 오는 날에는 낮에도 켜져요.',
   '추운 친구가 돌등 곁에 있으면 체감 온도가 최대 '+D.LAMP_HEAT+' 올라요. 온기는 가장 강한 하나만 적용돼요.');
 }else if(type===D.LANTERN){
  m.status=['dusk','night','deep'].includes(F.Environment.timeKey(s))?'돌등에 불이 켜졌어요.':'해가 지면 돌등에 불이 들어와요.';
 }else if(type===D.FLAG){
  m.metrics=[metric('wind','현재 바람',number(s.weather.wind)+' / 100')];
  m.status='깃발이 펄럭이는 모습을 보면 바람의 방향을 알 수 있어요.';
 }else if(module){
  const group=D.records(s,d.region).filter(q=>!q.stored&&D.family(q.id)===module);
  m.metrics=[metric('count',D.moduleName(id)+' 조각',group.length+'개',area+'에 놓인 수량')];
  if(module==='stone-wall')m.effects.push('돌담 뒤에서는 물을 마실 때도 바람을 덜 맞아요.');
  m.status=d.variant==='gate'?'돌담 사이로 친구들이 지나다닐 수 있어요.':
   D.isBarrier(id)?'친구들은 막힌 곳을 돌아서 가요.':'꾸미기에서 길 조각을 이어 놓을 수 있어요.';
 }else{
  const seats=d.group==='shelter'?D.meadowSeats(s).filter(q=>q.id===id).length:0;
  if(seats){
   const visitors=s.individuals.filter(q=>q.active&&q.stroll?.decorSeat===id&&q.stroll.layout===s.layoutRevision);
   const resting=visitors.filter(q=>q.stroll.arrivedAt!=null);
   m.metrics=[metric('visitors','쉬는 친구',resting.length+' / '+seats+'명'),metric('moving','가는 중',visitors.length-resting.length+'명')];
   if(type===D.ROOF){
    const wall=D.thatchWindbreak(s,id);
    m.metrics.push(metric('wind','바람 차단',Math.round(100*(wall?1:D.THATCH_COVER))+'%'));
    m.effects.push('바람이 불어오는 쪽에 돌담을 세우면 두 자리 모두 바람을 완전히 막아 줘요.');
   }
   m.status=resting.length?resting.map(q=>q.name).join(' · ')+' 휴식 중':'아직 쉬고 있는 친구가 없어요.';
  }else{
   const count=D.records(s,d.region).filter(q=>!q.stored&&D.typeOf(q.id)===type).length;
   m.metrics=[metric('count','같은 장식',count+'개',area+'에 놓인 수량')];
  }
 }
 return m;
}
const fernNotes=['돌돌 말린 새순이 올라왔어요.','어린 잎이 조금씩 펴지고 있어요.','잎이 활짝 펼쳐졌어요.',
 '시든 잎은 그대로 두면 뿌리 곁에서 양분이 돼요. 거두면 낙엽 한 장을 얻어요.','뿌리가 쉬고 있어요. 곧 새순이 돋아요.','겨울에는 뿌리로 쉬다가 봄에 다시 돋아요.'];
function plantModel(s,id){
 const W=F.World,B=F.BambooGrove,G=F.Silvergrass,Fern=W.BambooFerns;
 const m={id,rows:[],actions:[],effects:[],metrics:[]};
 if(id==='squirrel-seed'){
  const seed=s.world.squirrelSeed;
  if(!seed)return null;
  return {...m,name:F.Trees.TYPES[seed.type].name+' 씨앗',description:'청설모가 땅에 묻어 둔 씨앗이에요.',
   status:'청설모가 다시 찾으러 오거나, 이 자리에서 묘목이 자랄 수 있어요.',
   metrics:[metric('age','묻힌 지',Math.floor((s.worldTick-seed.buriedAt)/F.Environment.DAY_SECONDS)+'일','게임 시간 기준')]};
 }
 if(Fern.is(id)){
  const p=Fern.all(s).find(q=>q.id===id&&!q.stored&&!q.dormant);
  if(!p||!W.areaOpen(s,'lower'))return null;
  const stage=Fern.stage(p);
  return {...m,name:Fern.name(id),description:W.REGION_NAMES[W.regionAt(s,p)]||'그늘 대숲',
   canTrim:stage===3&&p.regrowAt==null,
   status:p.regrowAt!=null?'새순이 다시 돋을 때까지 쉬고 있어요.':fernNotes[stage],
   metrics:[metric('stage','성장 단계',Fern.stageNames[stage])]};
 }
 if(id.startsWith('silvergrass-')){
  const p=G.active(s).find(q=>q.id===id);
  if(!p)return null;
  const look=G.appearance({...p,planted:true},F.Environment.calendar(s));
  return {...m,name:G.label(id),description:'바람들판에 심은 억새예요.',
   status:look.heads?'이삭이 바람에 흔들려요.':'아직 이삭이 나기 전이에요.',
   metrics:[metric('stage','성장 단계',['새순','어린 포기','다 자란 포기'][look.stage-1])]};
 }
 if(id.startsWith('bamboo-regrowth:')){
  const stem=B.stems(s).find(p=>'bamboo-regrowth:'+p.id===id&&p.replantShoot!=null);
  if(!stem)return null;
  return {...m,name:'어린 죽순',description:'그늘 대숲',status:'새 자리에 뿌리를 내리고 어린 대나무로 자라요.',
   progress:Math.floor(stem.replantShoot*100)};
 }
 const shoot=B.shoot(s,id);
 if(!shoot)return null;
 return {...m,name:'죽순',description:'그늘 대숲',status:'친구들이 죽순을 조금씩 갉아 먹어요.',
  metrics:[metric('nutrition','남은 양분',amount(shoot.U)+' / '+amount(B.SHOOT_U)),
   metric('stage','성장 단계',B.shootGrowth(s,shoot)<1?'자라는 중':'다 자람')]};
}
function model(s,id){
 if(typeof id!=='string')return null;
 if(id.startsWith('sprout:'))return sproutModel(s,id);
 if(['lower-bamboo','lower-clearing-rock','lakeshore-lily','lakeshore-duckweed','forest-ferns','wind-silvergrass'].includes(id)){
  const catalog=typeof module==='object'?require('./region-scenery.js'):globalThis.ForestRegionScenery;
  const entry=catalog.CATALOG[id];
  return {id,name:entry.name,description:'',status:entry.note,metrics:[],rows:[],effects:[],actions:[]};
 }
 if(id.startsWith('sf-')||id.startsWith('mf-')){
  const wood=id.startsWith('mf-');
  const plant=(wood?F.SouthFerns.mossPlants(s):F.SouthFerns.selectable(s)).find(q=>q.id===id);
  if(!plant)return null;
  const name=F.SouthFerns.plantName(plant);
  const status=plant.stage===0&&F.SouthFerns.species(plant)!=='fern'?'작은 잎이 돋기 시작했어요.':fernNotes[plant.stage];
  return {id,name,description:wood?'이끼의 숲':'남쪽 숲',status,canTrim:plant.stage===3,
   progress:plant.stage<3?Math.floor(plant.growth*100):undefined,
   metrics:[metric('stage','성장 단계',F.World.BambooFerns.stageNames[plant.stage])],rows:[],effects:[],actions:[]};
 }
 const decor=F.BambooDecor.spec(id);
 if(decor)return decorModel(s,id,decor);
 if(F.World.BambooFerns.is(id)||F.BambooGrove.isShoot(id)||id.startsWith('silvergrass-')||
    id.startsWith('bamboo-regrowth:')||id==='squirrel-seed')return plantModel(s,id);
 if(id===F.World.MEADOW_RUIN.id){
  if(!F.World.meadowRuin(s))return null;
  return {id,name:F.World.MEADOW_RUIN.name,description:'바람들판에 남은 오래된 돌문이에요.',
   status:'산책을 나온 친구들이 아치 곁에 머물러요.',metrics:[],rows:[],effects:[],actions:[]};
 }
 if(F.BambooGrove.isBench(id)){
  const bench=F.BambooGrove.benchSites(s).find(p=>p.id===id);
  if(!bench)return null;
  const seated=s.individuals.filter(p=>p.active&&p.stroll?.bambooBench===id&&p.stroll.arrivedAt!=null).length;
  return {id,name:bench.name,description:'친구 두 명이 나란히 앉을 수 있는 쉼터예요.',
   status:seated?'친구 '+seated+'명이 쉬고 있어요.':'지금은 비어 있어요.',metrics:[],rows:[],effects:[],
   actions:[{action:'edit-bamboo-bench',label:'옮기기'}]};
 }
 if(F.BambooGrove.isLog(id)){
  const log=F.BambooGrove.log(s,id);
  if(!log)return null;
  const descriptions={
   fallen:'강풍에 늙은 대나무가 꺾였어요.',
   drying:'쓰러진 줄기가 천천히 마르고 있어요.',
   'leaf-litter':'줄기가 삭고 있어요. 밑동에 거름이 모일 거예요.',
   compost:log.U>0?'밑동 한 곳에 거름이 모였어요.':'밑동을 중심으로 줄기가 흙에 섞이고 있어요.'
  };
  const stages={fallen:'쓰러짐',drying:'마름','leaf-litter':'삭음',compost:'거름'};
  const use=F.signUsable(s,id)?'곁에서 조합하면 한 번만 마른 대 더미 최대 '+F.FieldCraft.SITE_CREDIT+'개를 대신해요.':
   s.world.naturals?.used?.includes(id)?'이 자리의 대나무는 이미 조합에 썼어요.':'재료로 쓸 수 있는 시기가 지났어요.';
  return {id,name:'쓰러진 대나무',description:use,status:descriptions[log.stage],
   rows:[],effects:[],actions:[],
   metrics:[metric('stage','분해 단계',stages[log.stage]),
    ...(log.U>0?[metric('nutrition','남은 거름',amount(log.U))]:[]),
    ...(log.water>0?[metric('water','고인 빗물',amount(log.water))]:[])]};
 }
 if(F.BambooGrove.isSpring(id)){
  const site=F.BambooGrove.springSite(s);
  if(!site)return null;
  const water=F.BambooGrove.spring(s)?.water??0;
  return {id,name:site.name,description:'대나무 통에서 돌확으로 물이 떨어지는 자리예요.',
   status:water>=.5?'목마른 친구가 돌확 옆에서 물을 마셔요.':'대나무 통에 물이 차고 있어요.',
   metrics:[metric('water','담수량',amount(water)+' / '+amount(site.capacity))],rows:[],
   effects:['친구가 마신 만큼 물이 줄고, 대나무 통이 기울어 다시 채워져요.'],actions:[]};
 }
 if(F.MeadowGobi.isPile(id)){
  const pile=F.MeadowGobi.pile(s,id);
  if(!pile)return null;
  return {id,name:O.nameOf(id),description:'더피가 흙을 파고 나온 자리에 남긴 먹이예요.',
   status:'친구가 먹거나 시간이 지나면 양분이 줄어들어요.',
   metrics:[metric('nutrition','남은 양분',amount(pile.U))],rows:[],effects:[],actions:[]};
 }
 const pool=F.MeadowPuddles.find(s,id);
 if(pool){
  const ice=F.MeadowPuddles.frozen(s,pool);
  return {id,name:F.MeadowPuddles.label(id),description:'비가 내리면 물이 고이는 얕은 늪 웅덩이예요.',
   status:ice?'물 표면이 얼었어요.':pool.water>0?'친구가 가장자리에서 물을 마셔요.':'바닥이 말랐어요. 비가 오면 다시 물이 고여요.',
   metrics:[metric('water','담수량',amount(pool.water)+' / '+amount(pool.capacity))],rows:[],effects:['친구가 마시는 만큼 담수량이 줄어들어요.'],actions:[]};
 }
 const ruin=F.Ruins.active(s,id);
 if(ruin&&id!==F.Ruins.STEPS)return {id,name:ruin.name,description:'덩굴이 돌 틈을 타고 자라는 오래된 성벽이에요.',
  status:'바람이 부는 방향에 따라 뒤쪽 바람이 약해져요.',metrics:[],rows:[],
  effects:['뒤편에 느티나무를 심을 수 있어요. 맑고 따뜻한 날에는 돌 틈에서 도마뱀이 나와요.'],actions:[]};
 if(F.World.streamCrossings(s).some(p=>p.id===id)){
  const closed=F.World.streamClosed(s);
  return {id,name:'징검다리',description:'',passage:closed?'closed':'open',
   status:closed?'물에 잠김 · 통행 불가':'물 위로 드러남 · 통행 가능',
   passageNote:closed?'물이 빠지면 다시 건널 수 있어요.':'친구들이 징검다리를 건널 수 있어요.',
   rows:[],effects:[],metrics:[],actions:[]};
 }
 const creek=creekModel(s,id);
 if(creek)return creek;
 const reed=F.World.Reeds.at(s,id);
 if(reed){
  const status=F.World.Reeds.status(s,reed),ready=status.stage===2,creek=F.World.Reeds.creekArea(reed);
  const shell=F.World.Reeds.shell(s,reed)>0,E=F.Environment;
  const morning=shell&&Math.floor(reed.shellAt/E.DAY_SECONDS)===Math.floor(s.worldTick/E.DAY_SECONDS)&&reed.shellAt%E.DAY_SECONDS<E.TIME_START.noon;
  return {id,name:F.World.Reeds.name(id),description:(creek?'시냇가':'호숫가')+'의 얕은 물에 뿌리내린 갈대예요.',
   status:shell?(morning?'오늘 아침':'조금 전')+' 여기서 잠자리가 날아갔어요.':ready?(creek?'다 자랐어요':'물가 생물이 쉴 수 있어요'):status.winter?'추운 계절에는 성장이 쉬어가요':'따뜻한 계절에 자라요',
   rows:[['성장 단계',status.name],...(!ready?[['다음 단계까지','게임 시간 약 '+Math.ceil(status.seconds/60)+'분']]:[])],
   effects:creek?[]:['다 자란 갈대는 여름 아침 잠자리가 날개를 펴는 자리가 되고, 바람이 잔잔한 아침에는 작은 새가 곁을 찾을 수 있어요.'],metrics:[],actions:[],gauge:null};
 }
 if(F.World.SHELF_IDS.includes(id)){
  if(!F.World.stoneShelf(s,id))return null;
  const visitors=O.shelfVisitors(s,id),seated=visitors.filter(p=>O.shelfPose(s,p));
  return {id,name:'돌 선반',description:'두 친구가 나란히 앉아 쉬는 자리예요.',
   status:seated.length===2?'두 친구가 나란히 쉬고 있어요':seated.length?'한 친구가 선반에서 쉬고 있어요':'잔잔한 낮에 친구들이 찾아와요',
   metrics:[metric('visitors','쉬는 친구',seated.length+' / 2명'),metric('reserved','가는 중',visitors.length-seated.length+'명')],
   rows:[],effects:['28초 동안 전망을 즐기면 기운 +1 (기운 80까지).'],actions:[],gauge:null};
 }
 if(F.Trees.kind(id)){
  const tree=F.Trees.active(s).find(t=>t.id===id);if(!tree)return null;
  const type=F.Trees.kind(id),c=F.Trees.protection(s,tree);
  if(type==='cherry'){
   const season=F.Trees.season(s),looks={spring:'연분홍 꽃이 피었어요',summer:'초록 잎이 그늘을 드리워요',autumn:'잎이 붉게 물들어요',winter:'잎이 지고 가지에 눈이 내려요'};
   return treePerch(s,id,type,{id,name:F.Trees.name(id),description:'남쪽 숲에 계절의 변화를 보여주는 나무예요.',status:looks[season],
    metrics:[metric('shade','빛 줄임',Math.round(c.shade*100)+'%')],rows:[],
    effects:['잎과 꽃이 무성할수록 그늘이 짙어져요.'],gauge:null});
  }
  const willow=type==='willow';
  return treePerch(s,id,type,{id,name:F.Trees.name(id),description:willow?'물가를 덮는 부드러운 그늘이에요.':'남쪽 숲에서 친구들이 나란히 머물 수 있는 그늘이에요.',
   status:willow&&F.World.frozen(s)?'호수가 얼어 수분 흡수 보너스가 쉬고 있어요':'계절에 따라 그늘이 달라져요',
   metrics:[metric('shade','빛 줄임',Math.round(c.shade*100)+'%'),metric('rain','빗방울 줄임',Math.round(c.rain*100)+'%')],
   rows:[willow?['뿌리 수분 흡수',F.Trees.stage(tree)<2?'성목부터':F.World.frozen(s)?'휴식 중':absorptionLabel(F)]:['바람 줄임',Math.round(c.wind*100)+'%']],
   effects:[willow?'뿌리에 있는 물을 몸으로 더 빨리 옮겨요. 물가에 송사리가 보이면 친한 친구끼리 같이 봐요.':'강한 볕을 누그러뜨려 광합성에 알맞은 빛을 만들 수 있어요. 친한 친구끼리 함께 앉아 수다를 떨어요.'],gauge:null});
 }
 if(id==='lily-boat'){
 const b=s.world?.lake?.boat;if(!b)return null;
 const rider=s.individuals.find(p=>p.id===b.rider);
 return {id,name:'떠다니는 연잎',description:'물결 휴식 · 기운 ↑ 수분 ↑ 잎 해충 ↓',status:rider?F.Boat.reason(s,rider):F.World.frozen(s)?'호수가 얼어 쉬고 있어요':b.drift?'다른 물가로 떠가고 있어요':'물가에 떠 있어요',
 metrics:[metric('rider','탑승자',rider?.name||'없음'),metric('capacity','정원','1명')],rows:[['행선지',b.cross?F.Boat.destination(b):'출발한 물가로 돌아와요']],effects:['기운 최대 +3 · 이슬 수분 최대 +2 · 솜깍지와 잎응애 각각 최대 −2'],actions:[],gauge:null};}
 if(id==='shelter')id='shelter-0';const f=Sh.facility(s,id),type=O.kindOf(id),z=f||O.patch(s,id);if(!z)return null;
 const m={id,name:f?Sh.name(f):(type==='spring'?'샘터':z.name)+(O.isCopy(id)?' '+id.at(-1):''),description:'',status:'',metrics:[],rows:[],effects:[],actions:[],gauge:null,facility:!!f};
 const u=f?null:usage(s,id),meter=(label,value,max,tone='water')=>({label,max,parts:[{label,value,tone}],free:Math.max(0,max-value)});
 const sample=f?f:type==='spring'?z:O.region(s,id,'rest'),light=Math.round(F.light(s,sample)),probe={...s.individuals[0],...sample,mounted:false,shelter:{phase:'outside'}};
 const wind=Math.round(F.Weather.wind(s,probe)),weatherSafe=wind<60;
 if(f){const v=Sh.ledger(s,f),resting=s.individuals.filter(p=>p.active&&!p.mounted&&p.shelter?.facilityId===id&&Sh.inside(s,p)),actual=resting.length;
  m.description=Sh.isRock(f)?'이끼 덮인 바위 아래에서 몸과 잎을 쉬게 하는 자리예요.':'몸과 잎까지 안에 들어와 쉬는 자리예요.';m.status='쉬는 친구 '+actual+'명 · 전체 '+number(v.total/4)+'공간';
  m.metrics=[metric('used','사용 중',number(v.used/4)+'공간','퇴실 중인 공간 포함'),metric('reserved','예약 중',number(v.reserved/4)+'공간'),metric('free','빈 공간',number(v.free/4)+'공간'),metric('recovery','이용 시 기운','+'+O.shelterRestRate(s)+'%p / 분','최대 기운의 '+O.REST_ENERGY_LIMIT+'%까지')];
  m.gauge={label:'쉼터 공간',max:v.total/4,parts:[{label:'사용',value:v.used/4,tone:'moss'},{label:'예약',value:v.reserved/4,tone:'raw'}],free:v.free/4};
  m.rows=[['함께 쉬는 친구',v.seats+'명까지'],['성체 리들리','1공간'],['성체 엘레판','2공간'],['성체가 되면 필요한 공간',number(Sh.projectedNeed(s)/4)+'공간'],['빗방울 차단','90%'],['바람 줄임','80%']];
  m.rows.unshift(['사용 중인 공간','퇴실 중인 공간 포함']);
  if(actual)m.rows.unshift(['지금 쉬는 친구',resting.map(p=>p.name).join(' · ')]);
  if(f.compostMeal?.amount>0)m.rows.push(['윌링키가 챙긴 거름',f.compostMeal.eater?'친구가 먹는 중':'한 끼 있어요']);
  m.effects=['쉬거나 자는 동안 기운을 회복해요. 추운 날에는 더 빠르게 회복해요. 비·바람을 막고, 과습한 친구는 안에서 수분이 −1.5/분씩 말라요. 어두워서 광합성은 안 돼요.','빈 공간이 있어도 몸과 잎이 맞고 입구가 열려 있어야 들어갈 수 있어요.'];
 }else if(type==='litter'||O.isPile(id)){
  // v2.24 step 1: the floor-leaf budget (loose leaves + piles) gates the natural fall; compost has its own cap.
  const L=F.Litter,pile=O.isPile(id),floor=L.floor(s),lcap=L.LCAP,ucap=O.litterCap(s),compost=L.compost(s),carry=s.individuals.reduce((n,p)=>n+(p.carriedLeaf?.pile===id?p.carriedLeaf.amount:0),0),rates=O.litterRates(s,id),remaining=Math.max(0,s.objects.dayQuota-s.objects.arrivedToday),until=id==='litter'?s.objects.playBoostUntil:z.playBoostUntil;
  if(pile){m.name=z.O<1&&z.U>0?'낮은 부식층':'낙엽더미';m.description=z.fernHumus&&z.O<1?'시든 고사리 잎이 흙으로 돌아갔어요. 친구들이 여기서 양분을 흡수해요.':'한 구역에 낙엽이 다섯 장 모여 생긴 더미예요. 천천히 거름이 돼요.';}
  // 겨울 억새: 문구는 docs/silvergrass-winter/silvergrass.md 의 화면 문구.
  if(pile&&z.kind==='silvergrass'){const stage=L.silverStage(z).stage;m.name=stage===2?'억새 거름':'억새 잎더미';m.description=stage===2?'더피가 잠든 날에도 친구들이 여기서 양분을 얻을 수 있어요.':'마른 잎 아래로 흙빛이 조금씩 번져요.';}
  else if(!pile)m.description='오래 모인 거름 자리예요. 남은 낙엽으로 놀고, 거름에서 영양을 얻어요.';
  m.metrics=[metric('raw','놀이용 낙엽',amount(z.O),pile?'이 더미의 낙엽':'이 자리에 남은 낙엽'),metric('compost','흡수할 거름',amount(z.U),'영양으로 바뀌는 양'),metric('free','바닥 낙엽 여유',amount(Math.max(0,lcap-floor)),'숲 전체 '+amount(floor)+' / '+number(lcap)),metric('capacity','숲의 거름 용량',amount(compost)+' / '+number(ucap))];
  m.gauge={label:'숲 바닥 낙엽 '+amount(floor)+' / '+number(lcap),max:lcap,parts:[{label:'낱잎',value:L.leaves(s).length,tone:'raw'},{label:'더미',value:L.piles(s).reduce((v,p)=>v+p.O,0),tone:'compost'},{label:'운반',value:Math.max(0,floor-L.leaves(s).length-L.piles(s).reduce((v,p)=>v+p.O,0)),tone:'carry'}],free:Math.max(0,lcap-floor)};
  m.status=L.rainCompostReady(s,z)?'비가 그쳐 뿌리가 이 거름의 영양을 빠르게 흡수해요.':z.O<.5?(z.U>0?'놀이할 낙엽은 부족하지만 거름은 흡수할 수 있어요.':'새 낙엽이 모이길 기다려요.'):z.U<=0?'놀이할 낙엽이 있어요. 거름은 천천히 생겨요.':'낙엽 놀이와 영양 보충을 할 수 있어요.';
  m.rows=[['친구가 들고 있는 낙엽',amount(carry)],['거름이 되는 속도',number(Math.min(z.O*60,rates.perMinute))+' / 분'],['놀이 후 분해 촉진',rates.boost>1?number(Math.max(0,until-s.worldTick))+'초 남음':'없음'],['오늘 떨어진 낙엽',number(s.objects.arrivedToday)+' / '+number(s.objects.dayQuota)+'장'],['오늘 더 떨어질 수 있는 양',number(Math.max(0,Math.min(remaining,Math.floor(lcap-floor+1e-9))))+'장'],['숲의 낙엽더미',L.piles(s).length+'개 · 낱잎 '+L.leaves(s).length+'장'],['작은 이웃',(()=>{const I=F.Creatures.info(s,pile?id:null),bits=[];if(pile&&I.springtail)bits.push('톡토기가 분해를 돕는 중(×1.25)');if(I.ant)bits.push(I.ant.tend?'짐꾼개미가 솜깍지 감로 곁에서 쉬는 중':I.ant.carry?'짐꾼개미가 낙엽을 옮기는 중':F.Creatures.antActive&&!F.Creatures.antActive(s)?'짐꾼개미가 둥지 안에서 쉬는 중':'짐꾼개미 둥지가 있어요'+(I.ants&&I.ants.length>1?' (숲에 '+I.ants.length+'군락)':''));const S=F.Creatures.inSoil(s,id);if(S.gnat)bits.push(S.soilmite||S.rove?'젖은 낙엽에 뿌리날파리 유충, '+[S.soilmite&&'흙지기',S.rove&&'쏙쏙이'].filter(Boolean).join('·')+'가 줄이는 중':'젖은 낙엽에 뿌리날파리가 살아요. 말라야 줄어요');else if(S.soilmite)bits.push('흙지기가 남은 먹이를 찾는 중');if(F.Creatures.pillNear?.(s,z))bits.push('돌돌이가 낙엽 분해를 조금 돕는 중');return bits.join(' · ')||'아직 없어요';})()]];
  m.effects=['낙엽 놀이: 기운 +2/분. 거름 먹기: 영양 +1/분(50까지, 영양 종족값에 따라 빨라지거나 느려짐). 비가 그친 뒤 비옥한 거름 곁에 쉬면 뿌리가 영양을 많이 흡수해 과잉이 올 수 있어요.','낙엽은 평균 1분에 한 장씩 숲 곳곳에 떨어지고, 한 구역에 다섯 장이 모이면 더미가 돼요. 낱잎은 분해되지 않고 더미와 이 자리에서만 거름이 돼요.','바닥 낙엽이 '+number(lcap)+'장이면 새 낙엽은 잠시 멈춰요. 거름이 용량을 넘으면 흙으로 스며들어요.'];
 }else if(type==='moss'){
  m.description='포근한 이끼는 물이 말라도 쉬는 친구의 체감 온도를 최대 '+F.Vitals.MOSS_HEAT+' 높여요. 온기는 가장 강한 하나만 적용돼요.';
  m.metrics=[metric('water','저장된 물',amount(z.S)+' / '+O.capacity(s,id),'아주 적은 양만 머금어요'),metric('space','사용 / 전체 공간',number(u.used)+' / '+number(O.spaceCapacity(s,id)/4),'예약 '+number(u.reserved)+'공간'),metric('water2','쉬는 친구의 수분','+3 / 분','55까지 · 과습으로는 올리지 않아요'),metric('energy','이용 시 기운','+2 / 분','기운 80%까지')];
  m.gauge=meter('이끼가 머금은 물',z.S,O.capacity(s,id));m.status=!weatherSafe||F.Environment.precipitation(s,'rain')>=.6?'날씨가 거세면 안전한 곳에서 쉬어요.':z.S<=0?'물은 말랐어도 놀이와 회복은 가능해요.':'수분은 조금 나누고, 회복은 서서히 도와줘요.';
  m.rows=[['뿌리 수분 흡수',absorptionLabel(F)],['쉬는 친구에게 나누는 물','최대 3 / 분'],['현재 이용',u.count+'명'],['이동 중',u.moving+'명']];m.effects=['안전하게 자리에 머문 시간만큼 회복해요. 들어오는 순간 수치가 오르지는 않아요.','물이 부담스러운 친구(물 종족값 1~2)는 샘터보다 이끼를 먼저 찾아요. 물이 없어도 기운 회복은 유지돼요.'];
 }else if(type==='spring'){
  const cap=O.capacity(s,id),inflow=s.started&&s.mode==='game'&&!s.offline?(z.inflow||0)*60:0;
  const {drinkRate,splashRate,targetWater}=O.SPRING_USE;
  m.description='비가 모이면 친구들이 찾아와 마시고 놀아요.';
  m.metrics=[metric('water','마실 수 있는 물',amount(z.water)+' / '+number(cap)),metric('flow','현재 물 유입',number(inflow)+' / 분',inflow>0?'비나 녹은 눈이 들어와요. 가득 차면 넘쳐요.':'지금 들어오는 물은 없어요'),metric('drink','이용 시 음수','최대 '+drinkRate+' / 분','몸 수분 '+targetWater+'까지'),metric('splash','물장구',z.water>=cap*.2?'물 충분':'물 부족','물 '+number(cap*.2)+' 이상 필요')];
  m.gauge=meter('샘터 잔량',z.water,cap);
  if(z.water<=0&&!(z.snowWater>0))m.status='샘터가 비었어요. 비나 녹은 눈이 들어오면 다시 물이 모여요.';
  else if(!weatherSafe)m.status='바람이 잦아든 뒤 이용할 수 있어요.';
  else if(z.water<drinkRate/60)m.status=z.snowWater>0?'남아 있는 눈으로 수분을 보충할 수 있어요.':'물이 조금씩 모이고 있어요.';
  else m.status='물을 마시면 남아 있는 양이 줄어요.';
  m.rows=[['남아 있는 눈',amount(z.snowWater||0)],['현재 이용',u.count+'명'],['이동 중',u.moving+'명']];m.effects=['보충: 실제 비와 저장된 눈이 녹은 물. 시간만 지나서는 차지 않아요.','물장구: 수분 +'+splashRate+'/분('+targetWater+'까지). 마신 만큼 샘물이 줄어요. 물이 적거나 뿌리가 많이 젖으면 가장자리에서 마셔요.'];
 }else if(type==='shade'){
  m.description='넓은 잎 아래에서 햇빛과 빗방울을 덜 맞아요.';
  m.metrics=[metric('shade','빛 줄임','35%','이 잎이 만드는 그늘'),metric('rain','빗방울 차단','50%','잎에 가려진 범위'),metric('light','현재 그늘의 빛',light+' / 100'),metric('energy','이용 시 기운','+1.5 / 분','기운 80%까지')];
  m.status='이용 중 '+u.count+'명 · 이동 중 '+u.moving+'명';m.rows=[['잎 표면의 물기',Math.round((z.film||0)*100)+'%'],['현재 유효 바람',wind+' / 100']];m.effects=['잎 아래에서는 수분이 덜 마르고(기본 소모 절반) 비를 반쯤 막아요. 그늘을 좋아하는 친구(엘리시·코로나)의 볕 자리예요.','강풍이나 침수, 과습 상태에서는 다른 안전한 자리를 찾아요.'];
 }else if(id===F.Ruins.STEPS){
  m.description='친구가 세 단을 올라가 쉬는 고성 계단이에요.';
  m.metrics=[metric('sun','모아 둔 볕',Math.round(z.sun)+' / 100'),metric('light','현재 햇빛',light+' / 100')];
  m.status=O.dry(s,id)&&weatherSafe?'계단 위에 올라가 쉬기 좋아요.':'비나 강풍이 잦아든 뒤 이용해요.';
  m.rows=[['계단 위에서 쉬는 친구',u.count+'명'],['오르는 중인 친구',u.moving+'명']];
  m.effects=['햇살바위와 같은 자리예요. 볕을 모아 두었다가 광합성에 쓰고, 추운 날에는 몸을 녹여요.','돌계단 뒤에서 바람을 피하거나 느티나무를 심을 수 있어요.'];
 }else if(type==='rock'){
  m.description='맑은 날 볕을 모아 두는 바위예요. 위에 오른 친구는 모아 둔 볕으로 광합성하고 몸을 말려요.';
  m.metrics=[metric('wet','바위 표면의 젖음',Math.round(F.moisture(z))+'%'),metric('light','현재 햇빛',light+' / 100'),metric('drain','물 빠짐','최대 '+number(z.drain)+' / 분'),metric('energy','이용 시 기운','+1 / 분','기운 80%까지')];
  m.status=O.dry(s,id)&&wind<50?'표면이 마르고 바람이 잔잔해 쉬기 좋아요.':'표면과 바람이 잔잔해지길 기다려요.';m.rows=[['현재 이용',u.count+'명'],['이동 중',u.moving+'명'],['현재 유효 바람',wind+' / 100']];m.effects=['모아 둔 볕: '+Math.round(globalThis.ForestVitals?.rockSun?.(s,id)??0)+' / 100 (맑은 낮 +2/분, 흐린 낮 +0.5/분, 위의 친구 한 명당 −2/분). 볕이 남아 있으면 흐린 날에도 좋아하는 밝기로 광합성하고, 과습한 몸을 −2/분씩 말려요.'];
 }else if(type==='crevice'){
  m.description='강풍을 피하는 곳이에요. 강풍을 맞으면 잎이 다쳐 기운이 깎여요.';
  m.metrics=[metric('pool','틈에 고인 물',amount(z.W)+' / '+number(z.pool)),metric('wind','현재 유효 바람',wind+' / 100'),metric('reduction','바람 줄임',Math.cos(s.weather.wind_dir||0)<-.5?'50%':'0%','현재 바람 방향 기준'),metric('energy','이용 시 기운','+1 / 분','기운 80%까지')];
  m.gauge=meter('바위틈 고인 물',z.W,z.pool);m.status='이용 중 '+u.count+'명 · 이동 중 '+u.moving+'명';m.rows=[['틈이 머금은 물',amount(z.S)+' / '+number(z.cap)],['고인 물에서 나누는 양','최대 1 / 분']];m.effects=['바위가 막아 주는 방향일 때 바람이 줄어요. 바람 방향이 바뀌면 보호 효과도 달라져요.','남아 있는 물만 보충해요. 물이 많거나 날씨가 위험하면 다른 안전한 자리를 찾아요.'];
 }
 if(!f){const upgrade=O.upgradeStatus(s,id);if(upgrade){if(upgrade.level<3)m.rows.push(['확장까지 실제 이용',Math.floor(upgrade.stageUseSeconds)+' / '+upgrade.requiredSeconds+'초'],['공간·물량 부족 경험',upgrade.pressureEvidence?'충족':'아직 없음']);if(upgrade.level<3)m.actions.push({action:'object-expand',label:upgrade.ready?'넓어질 모습 보기':'확장 조건 확인',disabled:!upgrade.ready});else m.rows.push(['확장 단계','가장 넓은 자리']);}}
 return m;
}
function gaugeHtml(m){
 if(m.progress!=null){
  const n=m.progress;
  return '<div class="object-growth"><span>성장률</span><strong>'+n+'%</strong></div>'+
   '<div class="object-meter" role="progressbar" aria-label="성장률" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+n+'"><i class="tone-moss" style="width:'+n+'%"></i></div>';
 }
 const g=m.gauge;
 if(!g)return '';
 const bars=g.parts.map(p=>'<i class="tone-'+p.tone+'" style="width:'+Math.max(0,Math.min(100,p.value/g.max*100))+'%"></i>').join('');
 // Shelter values already have precise labels below the meter (including quarter spaces).
 const legend=m.facility||g.parts.length===1?'':'<div class="object-legend">'+g.parts.filter(p=>p.value>0).map(p=>'<span class="tone-'+p.tone+'">'+escape(p.label)+' '+escape(amount(p.value))+'</span>').join('')+'<span>여유 '+escape(amount(g.free))+'</span></div>';
 return '<div class="object-gauge"><div class="object-meter" role="img" aria-label="'+escape(g.label)+'">'+bars+'</div>'+legend+'</div>';
}
function render(s,id,closeIcon='×',memory=F.PlaceMemories.latest(s,id==='shelter'?'shelter-0':id),links=[]){
 const m=model(s,id);
 if(!m)return '';
 const shelter=m.facility&&m.gauge;
 const metrics=m.metrics.map(v=>'<div data-metric="'+v.id+'"><span>'+escape(v.label)+'</span><strong>'+escape(v.value)+'</strong>'+
  (v.note&&(!shelter||v.id==='recovery')?'<small>'+escape(v.note)+'</small>':'')+'</div>').join('');
 const facts=m.rows.map(([k,v])=>'<div><dt>'+escape(k)+'</dt><dd>'+escape(v)+'</dd></div>').join('');
 const effects=m.effects.map(t=>'<p class="sub">'+escape(t)+'</p>').join('');
 const memoryNote=memory?'<section class="object-memory" aria-label="이 자리의 기억"><div><small>이 자리의 기억 · '+escape(memory.label)+'</small>'
  +'<p>'+escape(memory.text)+'</p></div>'+(memory.clipId?'<button type="button" class="today-replay-play" data-action="place-replay" data-id="'
  +escape(memory.clipId)+'" aria-label="이 자리의 장면 재생">▶ 재생</button>':'')+'</section>':'';
 const history=m.treeHistory,treeRecord=history?'<section class="object-tree-history" aria-label="나무 성장 기록"><p>청설모가 '+(history.place?escape(history.place)+'에 ':'')+'묻은 씨앗에서 자랐어요.</p>'
  +'<img data-tree-history-image alt="묘목과 성목 성장 기록" hidden>'
  +(history.frames.length>1?'<button type="button" class="secondary" data-action="tree-history-photo" data-id="'+escape(id)+'">성장 사진 저장</button>':'')+'</section>':'';
 const status=m.passage?'<strong class="crossing-status" data-passage="'+m.passage+'">'+escape(m.status)+'</strong><br>'+escape(m.passageNote):escape(m.status);
 const moss=F.RockMoss.source(s,id);
 const pick=moss?.count&&F.RockMoss.canPick(s)?'<button class="secondary" data-action="pick-rock-moss" data-id="'+escape(id)+'">이끼 옮겨 심기 · '+moss.count+'포기</button>':'';
 const trim=m.canTrim?'<button class="secondary" data-action="trim-fern" data-id="'+escape(id)+'">시든 잎 거두기 · 낙엽 1장</button>':'';
 const transplant=/^(sf|mf)-/.test(id)?'<button class="secondary" data-action="move-south-fern" data-id="'+escape(id)+'">옮겨 심기</button>':'';
 const movePile=O.isPile(id)&&F.Litter.movablePile(s,id)?'<button class="secondary" data-action="move-leaf-pile" data-id="'+escape(id)+'">잎더미 옮기기</button>':'';
 const leaf=F.leafSource(s,id)?'<button class="secondary" data-action="make-broad-leaf" data-id="'+escape(id)+'">큰 잎으로 바꾸기 · 낙엽 5장</button><p class="fc-note">큰 잎은 숲에서 바로 써요. 한 계절이 지나면 사라져요.</p>':'';
 const growth=moss?'<p class="fc-note">이끼 '+moss.count+' / '+moss.max+'포기</p>'+pick:'';
 const actions=m.actions.map(a=>'<button class="secondary" data-action="'+a.action+'" data-id="'+escape(m.id)+'" '+(a.friend?'data-friend="'+escape(a.friend)+'" ':'')+(a.disabled?'disabled':'')+'>'+escape(a.label)+'</button>').join('');
 return '<div class="select-head object-head"><div class="object-thumb" aria-hidden="true"></div><div data-object-content="heading"><h2>'+escape(m.name)+'</h2>'+(m.description?'<p>'+escape(m.description)+'</p>':'')+'</div>'+
  '<button class="icon close" data-action="close-card" aria-label="선택 닫기">'+closeIcon+'</button></div>'+
  '<div class="object-summary'+(shelter?' shelter-summary':'')+'">'+
  '<p class="object-status" data-object-content="status"'+(m.passage?' role="status"':'')+'>'+status+'</p>'+
  '<div data-object-content="gauge">'+trim+transplant+leaf+movePile+growth+links.map(text=>'<p class="fc-note">'+escape(text)+'</p>').join('')+gaugeHtml(m)+'</div>'+
  '<div class="object-metrics" data-object-content="metrics">'+metrics+'</div></div>'+
  '<div class="object-memory-wrap" data-object-content="memory">'+memoryNote+'</div>'+
  '<div class="object-tree-history-wrap" data-object-content="treeHistory">'+treeRecord+'</div>'+
  '<details data-object-details="conditions"'+(m.passage||!(facts||effects||actions)?' hidden':'')+'><summary>'+(m.facility?'이용 안내':m.actions.some(a=>a.action==='object-expand')?'이용·보충·확장 조건':'자세히 보기')+'</summary>'+
  '<dl class="object-facts" data-object-content="facts">'+facts+'</dl><div data-object-content="effects">'+effects+'</div>'+
  '<div class="button-pair object-actions"'+(actions?'':' hidden')+'>'+actions+'</div></details>';
}
return {model,render,usage,number,amount,treeHistory};
});
