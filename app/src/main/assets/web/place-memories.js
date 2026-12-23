(function(root,factory){
 const api=typeof module==='object'
  ?factory(require('./world'),require('./trees'),require('./shelter'),require('./environment'),require('./recruitment'),require('./objects'),require('./bamboo-decor'),require('./meadow-puddles'),require('./waterway'))
  :factory(root.ForestWorld,root.ForestTrees,root.ForestShelter,root.ForestEnvironment,root.ForestRecruitment,root.ForestObjects,root.ForestBambooDecor,root.ForestMeadowPuddles,root.ForestWaterway);
 if(typeof module==='object')module.exports=api;else root.ForestPlaceMemories=api;
})(globalThis,function(World,Trees,Shelter,Env,Recruitment,Objects,Decor,Puddles,Waterway){
'use strict';
const Creek=()=>typeof module==='object'?require('./creek-neighbors'):globalThis.ForestCreekNeighbors;
const TREE_KINDS=new Set(['perch','chat','fish']);
const DAY=Env.DAY_SECONDS,SETTLED=3;
// Compact samples along actual foot travel, never destinations, map cells or pathfinding nodes.
// Each row is [x*1000, y*1600, passes, last tick]. A slow stride cannot count as several visits.
const LIMIT=384,RECOVER=DAY/2,MAX_PASSES=6;
const FOOTFALL=new Set(['walk','slow','run','hurry','duck','avoid','step']);
const pressure=(row,now)=>row[2]-(now-row[3])/RECOVER;
const groundPoint=row=>({x:row[0]/1000,y:row[1]/1600});
function grassGround(s){
 const bounds=World.accessTravelBounds(s),lake=World.lakeOpen(s);
 const shelves=World.stoneShelves(s).map(World.shelfBounds);
 const stones=s.patches.filter(q=>['rock','crevice'].includes(Objects.kindOf(q.id)));
 const pools=Puddles.active(s),springs=Objects.springs(s),stream=World.streamWaterline(s);
 const flat=Decor.sites(s).filter(p=>p.flat).flatMap(p=>{
  const road=Decor.shape({...p,turn:p.turn??0});
  return road?Array.from({length:11},(_,i)=>({...road.at(i/10),rx:.089,ry:.056})):
   [{...p,rx:p.width*.5+.03,ry:p.height*.5+.02}];
 });
 const touches=(p,q,rx,ry)=>Math.abs(p.x-q.x)<rx&&Math.abs(p.y-q.y)<ry;
 return p=>{
  if(!World.inside(s,p,bounds)||!World.travelSite(s,p)||
   lake&&p.x>1.25&&World.waterD(p.x,p.y)<World.LAKE.edge+.105||
   stream&&Waterway.coversFootprint(stream,{...p,rx:.07,ry:.044})||
   pools.some(q=>touches(p,q,q.rx+.06,q.ry+.04))||springs.some(q=>touches(p,q,.155,.085))||
   shelves.some(box=>World.inside(s,p,box))||Shelter.cover(s,p)||
   stones.some(q=>touches(p,q,.105,.052)))return false;
  return !flat.some(q=>touches(p,q,q.rx,q.ry));
 };
}
function tread(s,ground,x,y){
 const now=s.worldTick,rows=s.wornGrass??[];
 let nearest=-1,d2=43**2,weakest=-1,min=Infinity;
 for(let i=0;i<rows.length;i++){
  const r=rows[i],d=(x-r[0])**2+(y-r[1])**2;
  if(d<d2){d2=d;nearest=i;}
  if(rows.length===LIMIT){
   const left=pressure(r,now);
   if(left<min){weakest=i;min=left;}
  }
 }
 const prior=rows[nearest];
 if(prior&&now-prior[3]<8)return;
 if(!prior&&weakest>=0&&min>1)return;
 const spot=prior??[x,y,1,now];
 if(!ground(groundPoint(spot)))return;
 if(prior){
  prior[2]=Math.min(MAX_PASSES,Math.max(0,Math.round(pressure(prior,now)))+1);
  prior[3]=now;
 }else if(weakest>=0)rows[weakest]=spot;
 else (s.wornGrass??=[]).push(spot);
 s.wornGrassTick=now;
}
function underSnow(s){
 return s.weather.kind==='snow'||Env.season(s)==='winter'||
  s.patches.some(p=>p.exposure>0&&p.snowWater>=12*p.exposure*Env.VISIBLE_GROUND_SNOW);
}
function captureGrass(s,held){
 const t=s.worldTick;
 // An earlier clock can be restored over a newer simulation in previews.
 // Keep this optional paint layer separate from the validity of the living forest.
 if(s.previewTime)return;
 if(t<s.wornGrassTick){delete s.wornGrass;delete s.wornGrassTick;}
 if(s.wornGrass&&t%60===0){
  s.wornGrass=s.wornGrass.filter(row=>pressure(row,t)>0);
  if(!s.wornGrass.length){delete s.wornGrass;delete s.wornGrassTick;}
 }
 if(underSnow(s))return;
 const lake=s.world?.lake;
 let ground;
 for(const p of s.individuals){
  const m=p.motion;
  if(!p.active||p.mounted||p.id===held||p.id===lake?.boat?.rider||lake?.swim?.ids.includes(p.id)||
   m?.tick!==t||!FOOTFALL.has(m.kind)||!(m.distance>0&&m.distance<.25)||!(m.path?.length>1))continue;
  ground??=grassGround(s);
  for(let j=1;j<m.path.length;j++){
   const a=m.path[j-1],b=m.path[j],dx=(b.x-a.x)*1000,dy=(b.y-a.y)*1600;
   const n=Math.ceil(Math.hypot(dx,dy)/32);
   if(n>8)continue;
   for(let k=0;k<n;k++){
    const u=(k+.5)/n;
    tread(s,ground,Math.round(a.x*1000+dx*u),Math.round(a.y*1600+dy*u));
   }
  }
 }
}
// Recheck the current terrain after moving a stream, a shelter or a player-laid path.
// A single trip leaves no visible trail. Pressure recedes with game time, even under snow.
function wornSpots(s){
 if(!s.wornGrass?.length||s.worldTick<s.wornGrassTick||s.previewTime||underSnow(s))return [];
 const ground=grassGround(s),spots=[];
 for(const row of s.wornGrass){
  const strength=Math.max(0,(pressure(row,s.worldTick)-1)/(MAX_PASSES-1));
  if(strength<=0)continue;
  const p=groundPoint(row);
  if(ground(p))spots.push({...p,strength});
 }
 return spots;
}
function validateGrass(s){
 const rows=s.wornGrass,stamp=s.wornGrassTick;
 if(stamp!==undefined&&(!Number.isSafeInteger(stamp)||stamp<0))throw Error('풀길의 기록 시각을 확인해 주세요.');
 if(rows===undefined)return;
 if(!Array.isArray(rows)||rows.length>LIMIT||rows.some(row=>
  !Array.isArray(row)||row.length!==4||!row.every(Number.isSafeInteger)||
  row[2]<1||row[2]>MAX_PASSES||row[3]<0||row[3]>(stamp??s.worldTick)||
  !World.inside(s,groundPoint(row),World.HISTORY_BOUNDS)))throw Error('친구들의 풀길 기록을 확인해 주세요.');
}
const WALK_NOTES={
 'first-south':'처음으로 호숫가를 돌아 남쪽 빈터에 닿았어요.',
 fern:'북쪽 숲길에서 고사리 냄새를 맡았어요.',
 shore:'호숫가에 멈춰 물결을 바라봤어요.',
 meadow:'남쪽 빈터에 앉아 잠시 쉬었어요.',
 creek:'시냇가에 머물며 잠시 쉬었어요.'
};
function rememberWalk(s,p){
 if(p.motion?.tick!==s.worldTick||!['idle','rest'].includes(p.motion.kind)||p.motion.distance||
  p.motion.quietSeat||p.motion.hangout||p.stroll?.regional)return;
 const place=Objects.strollPlace(s,p);
 if(!Object.hasOwn(WALK_NOTES,place))return;
 const age=s.worldTick-p.stroll.arrivedAt;
 if(age<SETTLED||age>=p.stroll.linger-1)return;
 if(place==='meadow'&&!Objects.strollPose(s,p)?.meadow)return;
 const saved=s.trailMemories?.[place];
 if(saved&&(place==='first-south'||Math.floor(saved.tick/DAY)===Math.floor(s.worldTick/DAY)))return;
 (s.trailMemories??={})[place]={tick:s.worldTick,point:{x:p.x,y:p.y},individual:p.id,name:p.name};
}
function trailStories(s){
 const day=Math.floor(s.worldTick/DAY);
 return Object.entries(s.trailMemories??{}).filter(([,m])=>Math.floor(m.tick/DAY)===day)
  .map(([place,m])=>({id:'trail:'+place+':'+m.tick,type:'trail',tick:m.tick,individual:m.individual,
   viewPoint:m.point,text:Recruitment.josa(m.name,'이','가')+' '+WALK_NOTES[place]}));
}
function group(s,id){
 if(World.SHELF_IDS.includes(id)&&World.stoneShelf(s,id))return 'shelf';
 if(Trees.kind(id)&&Trees.all(s).some(tree=>tree.id===id))return 'tree';
 if(Shelter.facility(s,id)||s.shelters?.stored?.some(f=>f.id===id))return 'shelter';
 if(Creek().favoriteId(s,id))return 'creek';
 return '';
}
function remember(s,id,kind,friends,arrival){
 const memory={kind,tick:s.worldTick,people:friends.map(p=>({id:p.id,name:p.name}))};
 if(arrival!==undefined)memory.arrival=arrival;
 (s.placeMemories??={})[id]=memory;
}
function creekMeeting(s,id,a,b){
 remember(s,id,'creek',[a,b]);
 return latest(s,id).text;
}
function meeting(s,activity,a,b,place,arrival){
 if(!place)return;
 if(activity==='shelf'&&World.SHELF_IDS.includes(place)||
    (activity==='chat'||activity==='fish')&&Trees.kind(place)){
  remember(s,place,activity,[a,b],activity==='shelf'?arrival:undefined);
 }
}
function capture(s,held,visible){
 captureGrass(s,held);
 const shelters=new Set();
 for(const p of s.individuals){
  if(!p.active||p.mounted||p.id===held)continue;
  if(visible)rememberWalk(s,p);
  const visit=p.stroll;
  if(visit?.perch&&visit.arrivedAt===s.worldTick-SETTLED&&p.motion?.kind==='rest'&&
     p.perchTree===visit.perch&&Trees.active(s).some(t=>t.id===visit.perch&&Trees.stage(t)===2)){
   remember(s,visit.perch,'perch',[p]);
  }
  const seat=p.shelter,id=seat?.facilityId;
  if(seat?.entered!==s.worldTick-SETTLED||shelters.has(id)||!Shelter.inside(s,p))continue;
  const other=s.individuals.find(q=>q!==p&&q.id!==held&&q.shelter?.facilityId===id&&
   q.shelter.entered<=s.worldTick-SETTLED&&Shelter.inside(s,q));
  remember(s,id,'shelter',other?[p,other]:[p]);
  shelters.add(id);
 }
}
function earlierShelf(s,id){
 let latest=null;
 for(const pair of Object.values(s.objects.friendships??{})){
  const stamp=pair.shelfRests?.[id]?.last;
  if(!Number.isSafeInteger(stamp)||stamp>s.worldTick||stamp<=(latest?.tick??-1))continue;
  const people=pair.ids.map(friend=>s.individuals.find(p=>p.id===friend)).filter(Boolean);
  if(people.length===2)latest={kind:'shelf',tick:stamp,people};
 }
 return latest;
}
const verbs={
 perch:'이 나무에 자리 잡고 쉬었어요.',
 chat:'그늘에서 수다를 떨었어요.',
 fish:'물가에서 같이 송사리를 봤어요.',
 shelf:'돌선반에 나란히 앉아 쉬었어요.',
 shelter:'쉼터에서 쉬었어요.',
 creek:'같은 단골 물가에서 잠깐 나란히 쉬었어요.'
};
function latest(s,id){
 const type=group(s,id),stored=s.placeMemories?.[id];
 let row=stored?.tick<=s.worldTick?stored:null;
 if(type==='tree'){
  const t=Trees.all(s).find(tree=>tree.id===id&&!tree.stored);
  if(!t)return null;
  const tick=t.matureAt??t.youngAt;
  if(tick!==undefined&&tick<=s.worldTick&&tick>=(row?.tick??-1))
   row={kind:'growth',tick,text:t.matureAt!==undefined?'성목으로 자랐어요.':'어린나무로 자랐어요.'};
 }
 if(!row&&type==='shelf')row=earlierShelf(s,id);
 if(!row)return null;
 if(!row.text){
  const [a,b]=row.people;
  const subject=b?Recruitment.josa(a.name,'과','와')+' '+Recruitment.josa(b.name,'이','가'):Recruitment.josa(a.name,'이','가');
  row={...row,text:subject+' '+verbs[row.kind]};
 }
 const days=Math.floor(s.worldTick/DAY)-Math.floor(row.tick/DAY);
 const label=days>1?days+'일 전':days?'어제':s.worldTick-row.tick<60?'조금 전':'오늘';
 return {...row,label};
}
function validate(s){
 validateGrass(s);
 const trail=s.trailMemories;
 if(trail!==undefined&&(!trail||typeof trail!=='object'||Array.isArray(trail)||
  Object.entries(trail).some(([place,m])=>!Object.hasOwn(WALK_NOTES,place)||!m||
   !Number.isSafeInteger(m.tick)||m.tick<0||m.tick>s.worldTick||
   typeof m.individual!=='string'||!/^[-A-Za-z0-9_]{1,100}$/.test(m.individual)||
   typeof m.name!=='string'||m.name.length>40||
   !World.inside(s,m.point,World.bounds(s)))))throw Error('산책의 기억을 확인해 주세요.');
 const all=s.placeMemories;
 if(all===undefined)return;
 const invalid=()=>{throw Error('장소의 기억을 확인해 주세요.');};
 if(!all||typeof all!=='object'||Array.isArray(all))invalid();
 for(const [id,m] of Object.entries(all)){
  const type=group(s,id),validKind=type==='tree'?TREE_KINDS.has(m?.kind):!!type&&type===m?.kind;
  if(!validKind||!Number.isSafeInteger(m.tick)||m.tick<0||m.tick>s.worldTick||!Array.isArray(m.people)||
     m.people.length<1||m.people.length>2||m.people.some(p=>typeof p?.id!=='string'||!/^[-A-Za-z0-9_]{1,100}$/.test(p.id)||
      typeof p.name!=='string'||p.name.length>40)||new Set(m.people.map(p=>p.id)).size!==m.people.length||
     (m.kind==='shelf'||m.kind==='chat'||m.kind==='fish'||m.kind==='creek')&&m.people.length!==2||
     m.arrival!==undefined&&(m.kind!=='shelf'||!Number.isSafeInteger(m.arrival)||m.arrival<0||m.arrival>m.tick))invalid();
 }
}
const updated=s=>Object.values(s.placeMemories??{}).some(m=>m.tick===s.worldTick)||
 Object.values(s.trailMemories??{}).some(m=>m.tick===s.worldTick);
return {meeting,creekMeeting,capture,latest,validate,updated,trailStories,wornSpots};
});
