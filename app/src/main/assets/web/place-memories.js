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
// A few small patches between the footprints. Rebuild from the same trail samples
// on the home screen and in the app, without a seed stream or another save field.
function pathFlowers(s,spots){
 if(!s.wornGrass?.length||s.previewTime||underSnow(s))return [];
 spots??=wornSpots(s);
 if(!spots.some(q=>q.strength>.24))return [];
 const ground=grassGround(s),flowers=[],d2=(a,b)=>(a.x-b.x)**2+2.56*(a.y-b.y)**2;
 let tries=0;
 for(const q of spots){
  if(q.strength<=.24||flowers.some(f=>d2(f,q)<.17**2))continue;
  if(++tries>32)break;
  const seed=Math.abs(Math.round(q.x*17000+q.y*49600));
  for(let i=0;i<4;i++){
   const a=(seed%13)*.48+1.57*i,x=q.x+.073*Math.cos(a),y=q.y+.046*Math.sin(a);
   const point={x,y};
   if(spots.some(p=>d2(p,point)<.056**2)||flowers.some(f=>d2(f,point)<.18**2)||
     s.patches.some(p=>d2(p,point)<.129**2)||!ground(point))continue;
   flowers.push({x,y,seed,strength:Math.min(1,(q.strength-.24)*5)});
   break;
  }
  if(flowers.length>=6)break;
 }
 return flowers;
}
function flowerVisits(s,flowers){
 if(!s.wornGrass?.length||!['spring','summer'].includes(Env.season(s))||Env.dayTime(s)<60||
   Env.dayTime(s)>=Env.TIME_START.dusk||s.environment.storm||s.weather.wind>=24||
   !['sun','cloud'].includes(s.weather.kind)||Env.precipitation(s,'rain')+Env.precipitation(s,'snow')>.03)return [];
 const visits=[];
 for(const site of flowers??pathFlowers(s)){
  const age=(Env.dayTime(s)+site.seed)%120;
  if(age<18&&site.strength>=.28)visits.push({site,age});
 }
 return visits;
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
// Snow art uses the settled layer. It never owns a route, claims drinking
// water or consumes another random draw. Keep at most one scene per forest.
const apart=(a,b)=>Math.hypot(a.x-b.x,(a.y-b.y)*1.6);
function snowAt(s,q){
 let depth=0,weight=0;
 for(const z of s.patches){
  if(z.id==='shelter'||!(z.exposure>0))continue;
  const w=z.exposure/(.018+apart(q,z)**2);
  depth+=w*Math.min(1,(z.snowWater||0)/(12*z.exposure));weight+=w;
 }
 return weight?depth/weight:0;
}
function canPlay(s,p,held){
 const m=p?.motion;
 return p?.active&&!p.mounted&&p.id!==held&&p.action==='wander'&&!p.objectTask&&!p.guideTo&&!p.skill&&!p.skillHold&&
  !p.shelterRequest&&p.shelter?.phase==='outside'&&!p.carriedLeaf&&!p.wetRecovery&&!p.leafRecovery&&!p.warmVisit&&
  !p.drinkCycle&&!p.sleepHere&&!p.restSelf&&!p.braceHere&&p.energy>=45&&p.B>=35&&p.nutrition>=35&&p.damage<10&&p.burden<35&&
  !Object.values(p.objectNeeds||{}).some(Boolean)&&!Objects.coldCall(s,p)&&m?.tick===s.worldTick&&
  ['walk','slow','idle','rest'].includes(m.kind)&&!m.hangout&&!m.firstLife&&!m.quietSeat&&!m.passageWait&&!m.passageYield&&
  !p.stroll?.shelf&&!p.stroll?.board&&!p.stroll?.ice&&!p.stroll?.walkMate&&!p.stroll?.perch&&!p.stroll?.puddle&&
  !s.social.sessions.some(a=>a.ids.includes(p.id))&&!World.onIce(s,p)&&!World.inWater(s,p)&&
  !World.inStream(s,p)&&!Shelter.cover(s,p)&&snowAt(s,p)>=.16;
}
function winterPlay(s,held,event,busy,partner){
 const t=s.worldTick,r=s.snowPlay;
 if(r&&(t<r.start||r.layout!==s.layoutRevision||t-r.start>DAY)){delete s.snowPlay;return;}
 if(s.previewTime)return;
 if(r?.phase==='figure'){
  const thaw=Math.max(0,(s.climate.T-30)/12);
  r.life-=1+thaw*3+Env.precipitation(s,'rain')*12+(snowAt(s,r.point)<.08?16:0);
  if(r.life<=0||!['winter','spring'].includes(Env.season(s)))delete s.snowPlay;
  return;
 }
 if(r?.phase==='pause'){
  if(t-r.start>=45)delete s.snowPlay;
  return;
 }
 const free=(p,q)=>!busy?.has(p?.id)||!!q&&partner?.(s,p.id)===q.id;
 const ready=(p,q)=>canPlay(s,p,held)&&free(p,q);
 const clear=Env.season(s)==='winter'&&Env.dayTime(s)<Env.TIME_START.dusk&&s.weather.wind<32&&
  !s.environment.storm&&Env.precipitation(s,'snow')<.35&&Env.precipitation(s,'rain')<.03;
 if(r){
  const age=t-r.start,[p,q]=r.ids.map(id=>s.individuals.find(a=>a.id===id));
  if(t!==r.last+1||age>5||!clear||!ready(p,q)||r.ids.length===1&&(age>=3||!p.motion.distance)||
    r.ids.length===2&&(!ready(q,p)||apart(p,q)>.55||apart(p,r.point)>.39||apart(q,r.point)>.39)){
   r.phase='pause';return;
  }
  r.last=t;
  if(age===5&&q){
   r.phase='figure';r.life=620;
   event?.(s,'trail',Recruitment.josa(p.name,'과','와')+' '+Recruitment.josa(q.name,'이','가')+' 함께 작은 눈사람을 만들었어요.',
    {individual:p.id,companion:q.id,viewPoint:{...r.point},snowFigure:true});
  }
  return;
 }
 if(!clear||t%3||!s.patches.some(z=>z.exposure>0&&z.snowWater>=1.92*z.exposure))return;
 const people=s.individuals.filter(p=>canPlay(s,p,held));
 let solo,ground;
 for(const p of people){
  if(!(p.motion.distance>0))continue;
  if(free(p))solo??=p;
  for(const q of people){
   if(q===p||!free(p,q)||!free(q,p)||apart(p,q)<.13||apart(p,q)>.38)continue;
   const point={x:(p.x+q.x)/2,y:(p.y+q.y)/2+.032};
   ground??=grassGround(s);
   if(!ground(point)||s.patches.some(z=>apart(z,point)<.11)||snowAt(s,point)<.16)continue;
   s.snowPlay={start:t,last:t,phase:'pair',layout:s.layoutRevision,ids:[p.id,q.id],point};return;
  }
 }
 if(solo&&t%30===0)s.snowPlay={start:t,last:t,phase:'roll',layout:s.layoutRevision,ids:[solo.id],point:{x:solo.x,y:solo.y}};
}
function snowScene(s){
 const r=s.snowPlay;
 if(!r||s.previewTime||r.layout!==s.layoutRevision||s.worldTick<r.start||r.phase==='pause'||
    !World.areaContains(s,r.point))return null;
 if(r.phase==='figure')return ['winter','spring'].includes(Env.season(s))?r:null;
 return Env.season(s)==='winter'&&s.worldTick===r.last&&s.worldTick-r.start<5&&r.ids.every(id=>s.individuals.some(p=>p.id===id&&p.active&&!p.mounted))?r:null;
}
function validateWinter(s){
 const r=s.snowPlay;
 if(r===undefined)return;
 if(!r||!['pair','figure','roll','pause'].includes(r.phase)||!Number.isSafeInteger(r.start)||r.start<0||
    !Number.isSafeInteger(r.last)||r.last<r.start||r.last>r.start+5||
    !Number.isSafeInteger(r.layout)||r.layout<0||!World.inside(s,r.point,World.HISTORY_BOUNDS)||
    !Array.isArray(r.ids)||r.ids.length<1||r.ids.length>2||r.ids[0]===r.ids[1]||
    r.ids.some(id=>typeof id!=='string'||!/^[-A-Za-z0-9_]{1,100}$/.test(id))||
    (r.phase!=='pause'&&r.ids.length!==(r.phase==='roll'?1:2))||
    r.phase==='figure'&&!(Number.isFinite(r.life)&&r.life>0&&r.life<=620))throw Error('눈놀이 기록을 확인해 주세요.');
}

function capture(s,held,visible,event,busy,partner){
 if(s.snowPlay||Env.season(s)==='winter')winterPlay(s,held,event,busy,partner);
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
 validateGrass(s);validateWinter(s);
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
return {meeting,creekMeeting,capture,latest,validate,updated,trailStories,wornSpots,snowScene,pathFlowers,flowerVisits};
});
