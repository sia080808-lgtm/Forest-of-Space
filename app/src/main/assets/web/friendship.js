(function(root,factory){
 const api=factory(n=>typeof module==='object'?require('./'+n+'.js'):root[{
  traits:'ForestTraits',objects:'ForestObjects',spatial:'ForestSpace',vitals:'ForestVitals',environment:'ForestEnvironment',world:'ForestWorld',trees:'ForestTrees',recruitment:'ForestRecruitment','creek-neighbors':'ForestCreekNeighbors','after-rain':'ForestAfterRain'
 }[n]]);
 if(typeof module==='object')module.exports=api;else root.ForestFriendship=api;
})(globalThis,function(dep){
'use strict';
// Meetings are transient. Save/load keeps earned pair points, never a half-finished reservation.
const states=new WeakMap();
const OTHER_FRIEND_WAIT=60,EARLY_CANCEL_WAIT=30;
const moments={
 shelf:['돌선반에 나란히 앉아 있어요.','돌선반에서 함께 쉬었어요.'],
 walk:['함께 산책하고 있어요.','함께 산책했어요.'],
 dance:['함께 빙글빙글 춤추고 있어요.','함께 춤췄어요.'],
 chat:['느티나무 그늘에서 수다를 떨고 있어요.','느티나무 그늘에서 수다를 떨었어요.'],
 fish:['수양버들 아래서 송사리를 바라보고 있어요.','수양버들 아래서 함께 송사리를 봤어요.'],
 watch:['나란히 물가를 바라보고 있어요.','함께 물가를 바라봤어요.'],
 'creek-watch':['여울에서 가재를 보고 있어요.','여울에서 함께 가재를 봤어요.'],
 'shelter-rain':['한 지붕 아래서 비를 피하고 있어요.','한 지붕 아래서 함께 비를 피했어요.'],
 'shelter-night':['쉼터에서 나란히 잠들어 있어요.','쉼터에서 나란히 밤을 보냈어요.'],
 shelter:['쉼터에서 나란히 쉬고 있어요.','쉼터에서 함께 쉬었어요.'],
 canopy:['잎 우산 아래 함께 있어요.','잎 우산 아래서 함께 비를 피했어요.']
};
const midpoint=(a,b)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2});
function momentText(type,a,b,complete=false){
 const {josa}=dep('recruitment');
 return josa(a.name,'과','와')+' '+josa(b.name,'이','가')+' '+moments[type][Number(complete)];
}
function scene(s,type){
 for(const a of states.get(s)?.sessions||[]){
  if(type&&a.type!==type)continue;
  if(a.last!==s.worldTick||s.worldTick-a.started<2||a.tree&&a.leg<a.paths[0].length)continue;
  const [first,second]=a.ids.map(id=>s.individuals.find(p=>p.id===id&&p.active&&!p.mounted));
  if(first&&second)return {id:'friends:'+a.started+':'+a.ids.join(':'),text:momentText(a.type,first,second),point:a.type==='creek-watch'?a.view:midpoint(first,second)};
 }
 if(type)return null;
 const O=dep('objects');
 for(const shelf of dep('world').stoneShelves(s)){
  const pair=O.shelfVisitors(s,shelf.id).filter(p=>O.shelfPose(s,p));
  if(pair.length===2){
   const [a,b]=pair;
   return {id:'shelf:'+shelf.id+':'+a.stroll.arrivedAt+':'+b.stroll.arrivedAt,text:momentText('shelf',a,b),point:shelf};
  }
 }
 const roof=O.roofScene(s);
 if(roof)return {id:'roof:'+roof.since+':'+O.pairKey(roof.a,roof.b),text:momentText(roof.kind,roof.a,roof.b),point:midpoint(roof.a,roof.b)};
 return null;
}
function dances(s){
 const out=[];
 for(const a of states.get(s)?.sessions||[]){
  if(a.type!=='dance'||a.last!==s.worldTick||s.worldTick-a.started<2)continue;
  const people=a.ids.map(id=>s.individuals.find(p=>p.id===id&&p.active&&!p.mounted));
  if(people.every(Boolean))out.push({started:a.started,people,point:midpoint(...people)});
 }
 return out;
}
function state(s){
 let value=states.get(s);
 if(!value){value={sessions:[],after:{},pairAfter:new Map(),next:0};states.set(s,value);}
 return value;
}
function copyForTick(from,to){
 const live=states.get(from);
 if(live)states.set(to,{...live,after:{...live.after},pairAfter:new Map(live.pairAfter),
  sessions:live.sessions.map(meeting=>({...meeting}))});
 return to;
}
// 1.3.147: a friend on a light errand (just dropping by, nothing the body needs) was counted as busy, so at any moment
// fewer than one of eight friends could meet anyone. Water, food, shelter and sleep still come first.
const LIGHT=new Set(['free']);
function busy(s,id){return states.get(s)?.sessions.some(a=>a.ids.includes(id))||false;}
function ready(s,p,held){
 const V=dep('vitals'),E=dep('environment'),W=dep('world');
 return p&&p.active&&!p.mounted&&p.id!==held&&!V.sleepTime(s,p)&&V.isDay(s)&&
  !['rain','snow'].includes(s.weather.kind)&&E.precipitation(s,'rain')+E.precipitation(s,'snow')<.05&&s.weather.wind<30&&
  !W.onIce(s,p)&&!W.inWater(s,p)&&p.id!==s.world?.lake?.boat?.rider&&!s.world?.lake?.swim?.ids.includes(p.id)&&
  p.B>=V.band(p).lo&&p.nutrition>=V.band(p).lo&&p.energy>=50&&p.burden<40&&p.damage<30&&
  !p.wetRecovery&&!p.leafRecovery&&!p.skill&&!p.skillHold&&!p.warmVisit&&!p.shelterRequest&&!p.shelter?.facilityId&&
  (!p.shelter?.phase||p.shelter.phase==='outside')&&!(p.objectTask&&!LIGHT.has(p.objectTask.reason))&&!p.sleepHere&&!p.restSelf&&
  !p.braceHere&&!(p.settleUntil>=s.worldTick)&&!p.canopyProgress&&
  !s.social.sessions.some(a=>a.ids.includes(p.id));
}
// Pointing at the ground while following is an invitation. A look is ephemeral.
// Only a short straight walk can replace an ordinary stroll. Never count it in walk habits.
function pointResponse(s,p,q){
 const W=dep('world'),Space=dep('spatial'),O=dep('objects');
 // A voluntary pause on moss, stone or under a leaf can spare a glance, never its seat.
 const resting=p?.action==='rest'&&p.objectTask?.arrived&&p.objectTask.reason==='free'&&
    ['moss','rest'].includes(p.objectTask.kind)&&['moss','rest'].includes(p.motion?.kind);
 if(!ready(s,p)||busy(s,p.id)||s.environment.storm||!resting&&(p.action!=='wander'||p.objectTask)||
    p.guideTo||p.drinkCycle||p.carriedLeaf||p.bundleTrip||p.hangout?.visit||p.firstLife&&p.firstLife.phase!=='complete'||
    p.motion?.sky||p.stroll?.board||p.stroll?.walkMate||p.stroll?.learnedFrom||
    p.motion?.quietSeat||p.motion?.passageYield||p.motion?.passageWait||O.crossingActive(s,p.id)||
    O.coldCall(s,p)||Object.values(O.needs(p,{...p.objectNeeds})).some(Boolean))return null;
 const d=Space.distance(p,q);
 if(!(d>=.04&&d<=.6)||!W.areaContains(s,q)||W.inWater(s,q)||W.inStream(s,q)||
    !Space.walkable(s,q,p.id)||Space.onRock(s,q))return null;
 const {a,c,e}=dep('traits').persona(p);
 const reach=(a>0||e>0||c<0) ? .42 : .24;
 if(resting||a<0||c>0||e<0||d>reach||p.stroll&&p.stroll.ordinaryDistance===undefined||
    !Space.canStepDirectly(s,p,q))return 'look';
 return 'walk';
}
function visitPoint(s,p,{x,y}){
 delete p.walkPlan;
 p.stroll={x,y,since:s.worldTick,deadline:s.worldTick+10,linger:3};
 p.nextObjectChoice=s.worldTick;
}
function finish(s,a,completed,recordMeeting){
 const st=state(s),O=dep('objects'),tookPlace=completed||a.departed;
 st.sessions=st.sessions.filter(q=>q!==a);
 if(tookPlace)st.pairAfter.set(a.key,s.worldTick+O.AFFINITY.interval);
 if(a.type==='creek-watch'){
  for(const id of a.ids)st.after[id]=s.worldTick+(completed?OTHER_FRIEND_WAIT:EARLY_CANCEL_WAIT);
  if(completed){
   const [first,second]=a.ids.map(id=>s.individuals.find(p=>p.id===id));
   if(O.awardAffinity(s,first,second,{firstActivity:a.type})){
    s.objects.friendships[a.key].creekWatchDay=Math.floor(s.worldTick/dep('environment').DAY_SECONDS);
    recordMeeting?.(a.type,first,second,a.view);
   }
  }
  return;
 }
 for(const id of a.ids){
  st.after[id]=s.worldTick+(tookPlace?OTHER_FRIEND_WAIT:EARLY_CANCEL_WAIT);
  const p=s.individuals.find(q=>q.id===id);
  if(!p)continue;
  delete p.walkPlan;p.nextObjectChoice=s.worldTick;
  p.action='wander';p.target=null;p.actionSeconds=0;
 }
 if(completed&&!a.shelfExit){
  const [first,second]=a.ids.map(id=>s.individuals.find(p=>p.id===id));
  O.awardAffinity(s,first,second,{firstActivity:a.type});
  recordMeeting?.(a.type,first,second,midpoint(first,second),a.tree);
 }
}
function cancel(s,id){for(const a of [...(states.get(s)?.sessions||[])])if(!id||a.ids.includes(id))finish(s,a,false);}
function validPath(s,ps,paths){
 const S=dep('spatial'),W=dep('world');
 return paths.every((path,i)=>path.every(q=>S.walkable(s,q,ps[i].id)&&!W.inWater(s,q)&&!W.onIce(s,q)&&
  !s.individuals.some(other=>other.active&&!ps.includes(other)&&S.distance(q,other)<.5*(S.diameter(ps[i])+S.diameter(other)))))&&
  paths[0].every((q,i)=>S.distance(q,paths[1][i])>=.5*(S.diameter(ps[0])+S.diameter(ps[1])));
}
function plan(s,ps,type){
 const S=dep('spatial');
 if(type==='watch')return [[],[]];
 if(type==='dance'){
  const center={x:(ps[0].x+ps[1].x)/2,y:(ps[0].y+ps[1].y)/2};
  const radius=S.distance(...ps)/2;
  const angle=Math.atan2((ps[0].y-center.y)*S.ASPECT,ps[0].x-center.x);
  const paths=ps.map((p,i)=>Array.from({length:33},(_,k)=>{
   const a=angle+i*Math.PI+k*Math.PI/16;
   return {x:center.x+radius*Math.cos(a),y:center.y+radius*Math.sin(a)/S.ASPECT};
  }));
  return validPath(s,ps,paths)?paths.map(path=>path.filter((_,k)=>k%4===0).slice(1)):null;
 }
 // Short shared outing with two reachable destinations per friend, including a change of leader.
 for(const direction of [1,-1]){
  const paths=ps.map(p=>[{x:p.x+direction*.12,y:p.y},{x:p.x+direction*.18,y:p.y-.07}]);
  if(validPath(s,ps,paths)&&paths.every((path,i)=>path.every(q=>S.route(s,ps[i],q,ps[i].id))))return paths;
 }
 return null;
}
function nearbyFish(s,t){
 const S=dep('spatial'),W=dep('world');
 if(W.frozen(s))return null;
 return (s.world.lake?.life||[]).find(q=>q.kind==='medaka'&&S.distance(q,t)<.53)||null;
}
function treeMeeting(s,ps,sessions){
 const S=dep('spatial'),W=dep('world'),T=dep('trees');
 for(const tree of T.active(s)){
  const type=T.kind(tree.id);
  if(type!=='zelkova'&&type!=='willow')continue;
  const shade=T.canopy(tree);
  if(sessions.some(a=>a.tree===tree.id)||ps.some(p=>S.distance(p,shade)>.44))continue;
  const willow=type==='willow',fish=willow?nearbyFish(s,tree):null;
  if(willow&&!fish)continue;
  for(const y of [shade.y+.01,shade.y-.017,shade.y+.033]){
   const x=shade.x,gap=Math.max(.13,(S.diameter(ps[0])+S.diameter(ps[1]))*.56);
   const seats=[{x:x-gap/2,y},{x:x+gap/2,y}];
   if(ps[0].x>ps[1].x)seats.reverse();
   const paths=seats.map((q,i)=>S.route(s,ps[i],q,ps[i].id));
   if(paths.every(Boolean)&&validPath(s,ps,seats.map(q=>[q]))&&
     paths.every(path=>path.every(q=>!W.inWater(s,q))))
    return {tree:tree.id,type:willow?'fish':'chat',paths:seats.map(q=>[q]),view:fish};
  }
 }
 return null;
}
function candidates(s,free,pairAfter){
 if(free.length<2)return [];
 const O=dep('objects'),S=dep('spatial'),records=s.objects?.friendships??{};
 const connected=new Set();
 for(const record of Object.values(records)){
  if(record.points||record.sporeHost)for(const id of record.ids)connected.add(id);
 }
 const pairs=[];
 for(let i=0;i<free.length;i++){
  const a=free[i];
  for(let j=i+1;j<free.length;j++){
   const b=free[j];
   const distance=S.distance(a,b);
   if(distance>=.42)continue;
   const key=O.pairKey(a,b),record=records[key];
   if(pairAfter.get(key)>s.worldTick||record&&record.last+O.AFFINITY.interval>s.worldTick)continue;
   const points=record?.points??0;
   const newcomers=Number(!connected.has(a.id))+Number(!connected.has(b.id));
   pairs.push({a,b,key,points,distance,newcomers,familiar:points>=O.AFFINITY.familiar});
  }
 }
 return pairs.sort((a,b)=>b.newcomers-a.newcomers||Number(b.familiar)-Number(a.familiar)||a.distance-b.distance);
}
function creekWatchFits(s,p,stone){
 const S=dep('spatial'),W=dep('world');
 if(!p||S.distance(p,stone)>.20||p.action!=='wander'||p.guideTo||p.stroll?.firstSouth||
  p.stroll?.shelf||p.stroll?.perch||p.stroll?.heat||p.stroll?.puddle||p.stroll?.lake||
  p.carriedLeaf||p.firstLife?.phase==='pending'||p.hangout?.visit||W.streamFlooded(s,p)||
  dep('after-rain').reserved(s,p.id))return false;
 const needs=dep('objects').needs(p,{...p.objectNeeds});
 return !needs.water&&!needs.nutrition&&!needs.energy&&S.segment(s,p,stone,p.id);
}
function offerCreekWatch(s,st,pairs){
 if(!pairs.length||!dep('world').streamPreviewOpen(s)||
  !pairs.some(({a,b})=>a.y>=1.8&&b.y>=1.8))return;
 const target=dep('creek-neighbors').watchTarget(s);
 if(!target)return;
 const O=dep('objects'),day=Math.floor(s.worldTick/dep('environment').DAY_SECONDS);
 for(const {a,b,key} of pairs){
  const memory=s.objects?.friendships?.[key];
  if(memory?.points>=O.AFFINITY.close||memory?.creekWatchDay===day||memory?.day===day&&memory.today>=O.AFFINITY.daily||
   !creekWatchFits(s,a,target.stone)||!creekWatchFits(s,b,target.stone))continue;
  st.sessions.push({ids:[a.id,b.id],key,type:'creek-watch',started:s.worldTick,last:s.worldTick-1,
   layout:s.layoutRevision,view:target.crayfish});
  return;
 }
}
function prepare(s,held,rng){
 const st=state(s),O=dep('objects'),S=dep('spatial'),W=dep('world'),T=dep('trees');
 for(const a of [...st.sessions]){
  if(a.type==='fish'){const tree=T.active(s).find(t=>t.id===a.tree);a.view=tree?nearbyFish(s,tree):null;}
  if(a.type==='creek-watch'){
   const target=dep('creek-neighbors').watchTarget(s);
   a.view=target&&a.ids.every(id=>creekWatchFits(s,s.individuals.find(p=>p.id===id),target.stone))?target.crayfish:null;
  }
  if((a.type==='fish'||a.type==='creek-watch')&&!a.view||a.last!==s.worldTick-1||a.layout!==s.layoutRevision||s.worldTick-a.started>40||
   a.ids.some(id=>!ready(s,s.individuals.find(p=>p.id===id),held)))finish(s,a,false);
 }
 if(s.worldTick>=st.next){
  st.next=s.worldTick+10;
  for(const [key,until] of st.pairAfter)if(until<=s.worldTick)st.pairAfter.delete(key);
  const free=s.individuals.filter(p=>!(p.socialUntil>s.worldTick)&&ready(s,p,held)&&!busy(s,p.id)&&!(st.after[p.id]>s.worldTick)&&!O.crossingActive(s,p.id)&&
   (p.action==='wander'||LIGHT.has(p.objectTask?.reason))&&!p.stroll?.firstSouth&&!p.stroll?.perch&&!p.stroll?.shelf&&!p.stroll?.board&&!p.stroll?.lake&&!p.stroll?.puddle)
   .sort((a,b)=>a.id.localeCompare(b.id));
  // Keep the previous upper bound on route planning per scan.
  let plansLeft=free.length-1;
  const pairs=candidates(s,free,st.pairAfter);
  offerCreekWatch(s,st,pairs);
  for(const {a,b,key,points,familiar} of pairs){
   if(plansLeft<=0)break;
   if(busy(s,a.id)||busy(s,b.id))continue;
   const watching=familiar&&[a,b].some(p=>W.reaction(s,p)?.kind==='startle');
   // 1.3.147: a pair that had met once came together again only one time in four, so every pair in the forest
   // earned its first point and no pair ever reached the eight that make a pouch (friends eight, ten game days:
   // all seventeen pairs sat at one point). The more often two have met, the easier they meet again.
   if(points>0&&!watching&&rng(s,'behavior')>=.25+points*.08)continue;
   plansLeft--;
   const meeting=familiar&&!watching?treeMeeting(s,[a,b],st.sessions):null;
   const type=meeting?.type??(watching?'watch':familiar&&O.learnedDance(s,a,b)&&rng(s,'behavior')<.35?'dance':'walk');
   const paths=meeting?.paths??plan(s,[a,b],type);if(!paths)continue;
   for(const p of [a,b]){delete p.stroll;delete p.walkPlan;delete p.objectTask;p.action='wander';p.target=null;p.actionSeconds=0;}
   st.sessions.push({ids:[a.id,b.id],key,type,paths,leg:0,started:s.worldTick,last:s.worldTick-1,
    layout:s.layoutRevision,stalled:0,rest:0,tree:meeting?.tree,
    view:meeting?.view??(type==='watch'?(s.world?.lake?.life||[]).filter(q=>q.kind==='frog').sort((x,y)=>S.distance(a,x)-S.distance(a,y))[0]:null)});
  }
 }
 return new Set(st.sessions.flatMap(a=>a.ids));
}
function offerShelfWalks(s,held,busy,recordMeeting){
 const O=dep('objects'),S=dep('spatial'),W=dep('world'),st=state(s);
 const ids=[];
 for(const {friends,shelf} of O.shelfWalkPairs(s)){
  if(friends.some(p=>busy.has(p.id)||!ready(s,p,held)))continue;
  let paths;
  const side=shelf.flip?-1:1;
  // Try the ground in front first. Both lanes must have room and lead away from the seat.
  for(const [dx,dy] of [[0,.146],[side*.126,.105],[-side*.126,.105],[side*.154,.05]]){
   const legs=friends.map(p=>[{x:p.x+dx,y:p.y+dy}]);
   if(legs.every(([q],i)=>!W.inWater(s,q)&&S.canStepDirectly(s,friends[i],q))){
    paths=legs;break;
   }
  }
  if(!paths)continue;
  for(const p of friends)O.finishShelfVisit(s,p,recordMeeting);
  const pair=friends.map(p=>p.id);
  ids.push(...pair);
  st.sessions.push({ids:pair,key:O.pairKey(...friends),type:'walk',paths,leg:0,started:s.worldTick,last:s.worldTick-1,
   layout:s.layoutRevision,stalled:0,rest:0,shelfExit:true});
 }
 return ids;
}
function tick(s,held,recordMeeting){
 const S=dep('spatial');
 for(const a of [...state(s).sessions]){
  if(a.last===s.worldTick)continue;
  const ps=a.ids.map(id=>s.individuals.find(p=>p.id===id));
  if(ps.some(p=>!ready(s,p,held))){finish(s,a,false);continue;}
  a.last=s.worldTick;
  const age=s.worldTick-a.started;
  if(a.type==='creek-watch'){
   for(const p of ps){
    p.motion.creekWatch=true;
    if(p.stroll?.arrivedAt!=null)p.stroll.arrivedAt++;
    else if(p.stroll)p.stroll.deadline++;
   }
   if(age>=5)finish(s,a,true,recordMeeting);
   continue;
  }
  if(a.type==='watch'){
   if(age>=2)a.departed=true;
   if(age>=6)finish(s,a,true,recordMeeting);
   continue;
  }
  const firstStep=a.shelfExit?1:2;
  if(age<firstStep)continue;
  if(a.leg>=a.paths[0].length){
   a.departed=true;
   if(a.tree)for(const p of ps)p.motion.kind='rest';
   if(++a.rest>=(a.type==='chat'?15:a.type==='fish'?8:2))finish(s,a,true,recordMeeting);
   continue;
  }
  if(a.shelfExit&&(age>9||ps.some((p,i)=>!S.canStepDirectly(s,p,a.paths[i][a.leg])))){
   finish(s,a,false);continue;
  }
  const before=ps.map(p=>({x:p.x,y:p.y}));
  const motions=ps.map((p,i)=>{
   // The second friend answers one beat later. At the turn it takes the lead.
   const wait=a.type==='walk'&&(a.leg===0&&i===1&&age===firstStep||a.leg===1&&i===0&&!a.turnAnswered);
   return wait?{kind:'idle',distance:0,arrived:false}:S.travel(s,p,a.paths[i][a.leg],0,undefined,a.shelfExit?.78:1);
  });
  a.turnAnswered=a.leg===1;
  const overlap=S.distance(...ps)<.45*(S.diameter(ps[0])+S.diameter(ps[1]));
  if(overlap){
   ps.forEach((p,i)=>{Object.assign(p,before[i]);delete p.walkPlan;});
   finish(s,a,false);continue;
  }
  const moving=motions.some(m=>m.distance>0);
  if(moving)a.departed=true;
  ps.forEach((p,i)=>{Object.assign(p.motion,motions[i]);if(motions[i].distance>0)p.energy=Math.max(0,p.energy-1/60);});
  if(motions.every(m=>m.arrived)){a.leg++;a.stalled=0;}
  else if(moving)a.stalled=0;
  else if(++a.stalled>=3)finish(s,a,false);
 }
}
function pose(s,p){
 const a=states.get(s)?.sessions.find(a=>a.ids.includes(p.id));
 if(!a)return null;
 const other=s.individuals.find(q=>q.id!==p.id&&a.ids.includes(q.id));
 const age=s.worldTick-a.started;
 if(a.type==='creek-watch')return {type:'watch',face:a.view?(a.view.x<p.x?-1:1):0,
  text:'여울 바위 곁에서 친구와 가재를 바라봐요'};
 const face=other&&other.x<p.x?-1:1;
 const lookingBack=age<2&&(!a.shelfExit||!p.motion?.distance);
 const look=a.type==='watch'?age>=1&&age<4:lookingBack||a.leg>=a.paths[0].length;
 const shared=kind=>a.last===s.worldTick?{kind,key:a.key+':'+a.started+':'+kind}:null;
 if(a.tree){
  const seated=a.leg>=a.paths[0].length;
  if(a.type==='chat')return {type:seated?'chat':'walk',face:seated?face:0,
   conversation:seated&&a.rest>0?shared('shade'):null,text:seated?'느티나무 그늘에서 친구와 수다를 떨어요':'친구와 느티나무 그늘에 가고 있어요'};
  return {type:seated?'watch':'walk',face:seated&&a.view?(a.view.x<p.x?-1:1):0,text:seated?'수양버들 아래서 함께 송사리를 바라봐요':'함께 송사리를 보러 가고 있어요'};
 }
 const viewFace=a.type==='watch'&&a.view?(a.view.x<p.x?-1:1):0;
 return {type:a.type,face:look?face:viewFace,conversation:a.type==='walk'&&a.departed&&a.leg<a.paths[0].length?shared('walk'):null,text:a.type==='watch'?'놀란 친구를 돌아보고 함께 물가를 보고 있어요':
  a.type==='dance'?'친한 친구와 빙글빙글 춤추고 있어요':'친구를 기다리며 함께 산책하고 있어요'};
}
return {pointResponse,visitPoint,offerShelfWalks,prepare,tick,cancel,busy,pose,copyForTick,scene,momentText,dances};
});
