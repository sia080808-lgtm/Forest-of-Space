(function(root,factory){
 const api=typeof module==='object'?factory(require('./world.js'),require('./environment.js'),require('./trees.js')):
  factory(root.ForestWorld,root.ForestEnvironment,root.ForestTrees);
 if(typeof module==='object')module.exports=api;else root.ForestWindMeadowLife=api;
})(globalThis,function(World,Env,Trees){
'use strict';

// 도감 항목. 두 종 다 '친구가 거기 있어야 나오고, 너무 가까이 가면 사라지는' 손님이다.
const CATALOG=Object.freeze({
 'wind-bunting':Object.freeze({
  name:'멧새',classification:'Emberiza 계열 · 참새목 멧샛과',art:'assets/forest/dex/wind-bunting.png',
  text:'가을 억새 이삭에 내려앉아 씨앗을 쪼는 멧새를 만났어요.',
  guide:'가을 아침과 낮, 억새밭을 걷는 친구가 있으면 다 자란 이삭에 셋씩 넷씩 내려앉아 씨앗을 쪼아요. 가까이 가면 차례로 날아올라 조금 떨어진 억새로 옮겨 앉아요. 비가 오거나 바람이 거센 날에는 오지 않아요.',
  absent:'가을 아침과 낮, 친구가 억새밭을 걸을 때 내려앉아요.'
 }),
 'wind-lizard':Object.freeze({
  name:'성벽 도마뱀',classification:'Takydromus 계열 · 뱀목 장지뱀과',art:'assets/forest/wind-meadow-lizard.webp',
  text:'고성 돌틈에서 볕을 쬐러 나온 성벽 도마뱀을 만났어요.',
  guide:'맑고 따뜻한 아침과 낮, 고성 돌틈에서 나와 볕을 쬐어요. 해가 기우는 쪽을 따라 돌 위를 옮겨 다니다가, 친구가 가까이 오면 긴 꼬리를 끌며 돌틈으로 돌아가요.',
  absent:'맑고 따뜻한 낮, 볕이 드는 고성 돌 곁에서 기다려 보세요.',
  noRuins:'고성 아치나 성벽, 계단이 들판에 있어야 돌틈에서 나와요.'
 })
});
const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=x=>{const t=clamp(x);return t*t*(3-2*t);};
const distance=(a,b)=>Math.hypot(a.x-b.x,1.6*(a.y-b.y));
const lerp=(a,b,t)=>a+(b-a)*t;
const Ruins=typeof module==='object'?require('./fortress-ruins.js'):globalThis.ForestFortressRuins;
const START=3.12,WAIT=14,FLIGHT=1.9,DAY_END=540,WIND_LIMIT=50;

function seed(id,tick){
 let value=tick|0;
 for(const ch of String(id))value=Math.imul(value^ch.charCodeAt(0),16777619);
 return value>>>0;
}
function pick(list,key){return list[Math.floor(((Math.imul(key^key>>>16,0x45d9f3b)>>>0)/0x100000000)*list.length)];}

/* 1.3.100 (user: "멧새 출현 조건 좀 더 느슨하게 할 수 있나"): the flock used to need `stroll.windMeadow`, the one-off
   sightseeing walk each friend takes once in a save and never again (objects.js keeps `windMeadowAfter` set for good), so
   after everyone's first trip the buntings were gone for the rest of the game — 1 visit in two measured years. Any friend
   walking the meadow now counts, and the weather window takes fog and a little more wind. */
function update(memory,s,tufts,season,end,held){
 if(!World.areaOpen(s,'meadow')||s.mode!=='game'||season!=='autumn'||Env.dayTime(s)>=DAY_END||
    !['sun','cloud','fog'].includes(s.weather.kind)||s.weather.wind>=WIND_LIMIT||
    Env.precipitation(s,'rain')+Env.precipitation(s,'snow')>.06)return null;
 const tick=s.worldTick;
 if(memory?.device!==s.deviceId||memory.tick>tick)memory={device:s.deviceId,next:tick};
 if(memory.tick===tick)return memory;
 memory.tick=tick;
 const movers=s.individuals.filter(p=>p.active&&!p.mounted&&p.id!==held&&
  p.y>=START&&p.y<=end&&p.motion?.distance>.002);
 const visit=memory.visit;
 if(visit){
  if(visit.flushed===undefined&&tick>=visit.start+2&&movers.some(p=>distance(p,visit.from)<.31))visit.flushed=tick;
  const done=visit.flushed===undefined?visit.start+WAIT:visit.flushed+FLIGHT+6;
  if(tick>=done)delete memory.visit;
  return memory;
 }
 if(tick<memory.next||!movers.length)return memory;
 const ruin=World.meadowRuin(s),key=seed(s.deviceId,tick),walker=pick(movers,key);
 const beds=tufts.filter(p=>!p.low&&p.width>=.20&&p.y>=START&&p.y<=end-.10&&
  p.x>=World.MAP_SIDES.x0+.23&&p.x<=World.MAP_SIDES.x1-.23&&
  (!ruin||Math.abs(p.x-ruin.x)>.36||Math.abs(p.y-ruin.y)>.19));
 const southbound=(walker.motion.destination?.y??walker.y+.10)>=walker.y?1:-1;
 const nearby=beds.filter(p=>{
  const ahead=(p.y-walker.y)*southbound,d=distance(p,walker);
  return ahead>.07&&ahead<.25&&d>.20&&d<.44;
 });
 const from=pick(nearby,key^0x7abf7ec1);
 if(!from)return memory;
 const side=Math.sign(from.x-walker.x)||1;
 const landing=beds.filter(p=>{
  const dx=(p.x-from.x)*side,dy=Math.abs(p.y-from.y);
  return dx>.27&&dx<.66&&dy<.28;
 });
 const to=pick(landing,key^0xc8590f45);
 if(!to)return memory;
 memory.visit={start:tick,from,to,count:3+(key%3===0?1:0)};
 memory.next=tick+84+key%47;
 return memory;
}

function birds(visit,time,reduced){
 if(!visit||time<visit.start)return [];
 const {from,to,flushed,count}=visit,elapsed=time-visit.start,side=Math.sign(to.x-from.x);
 return Array.from({length:count},(_,i)=>{
  const hop=flushed===undefined?-1:time-flushed-i*.17;
  const flying=hop>=0&&hop<FLIGHT;
  if(reduced&&flying)return null;
  const u=clamp(hop/FLIGHT),progress=smooth(u);
  const width=lerp(from.width,to.width,progress),grassDepth=lerp(from.y,to.y,progress);
  const dx=width*[0,-.19,.21,-.27][i],dy=[0,.014,-.018,-.024][i];
  const flightHeight=(61+i*7)*Math.sin(Math.PI*u)**.82;
  const face=flying?side:i%2?-side:side;
  const peck=reduced?0:.22*smooth((Math.sin(elapsed*3.5+i*2.4)-.42)/.55);
  const stroke=.5+.5*Math.sin(hop*12*Math.PI+i*.76);
  return {x:lerp(from.x,to.x,progress)+dx,y:grassDepth+dy,grassDepth,
   lift:width*87+flightHeight,face,stroke,
   angle:flying?-.22*Math.cos(Math.PI*u):peck,alpha:smooth(elapsed/.6)*
    (hop<FLIGHT+4?1:1-smooth((hop-FLIGHT-4)/1.5)),flying,scale:[.208,.188,.198,.176][i]};
 }).filter(Boolean);
}

function gust(plant,time,direction,wind){
 if(wind<7||plant.y<2.75)return 0;
 const across=Math.cos(direction),along=Math.abs(Math.sin(direction));
 const front=(plant.x-1.58)*across*.48+(plant.y-2.75)*(.8+.14*along);
 const t=(time%27+27)%27-2.5-front/.73;
 const pulse=smooth(t/.63)*(1-smooth((t-.62)/1.32));
 return pulse*Math.min(.34,.19+wind*.0037)*(Math.abs(across)>.24?Math.sign(across):.6);
}

const BIRD_CELL_W=176,BIRD_CELL_H=156;
function drawCell(c,atlas,cell,scale,anchorX,anchorY){
 c.drawImage(atlas,cell%2*BIRD_CELL_W,Math.floor(cell/2)*BIRD_CELL_H,BIRD_CELL_W,BIRD_CELL_H,
  -anchorX*scale,-anchorY*scale,BIRD_CELL_W*scale,BIRD_CELL_H*scale);
}

function paint(c,atlas,bird,w,h){
 const {scale,lift,face,angle,alpha,flying,stroke}=bird;
 c.save();c.globalAlpha*=alpha;
 c.translate(bird.x*w,bird.y*h-lift);c.scale(face,1);c.rotate(angle);
 if(flying){
  // Two wing roots sit inside the torso. Each stays at its shoulder through the stroke.
  c.save();c.translate(10*scale,-43*scale);c.rotate(.37-1.26*stroke);
  drawCell(c,atlas,3,scale,118,104);c.restore();
  drawCell(c,atlas,1,scale,88,100);
  c.save();c.translate(3*scale,-35*scale);c.rotate(.12-1.52*stroke);
  drawCell(c,atlas,2,scale,118,104);c.restore();
 }else drawCell(c,atlas,0,scale,88,100);
 c.restore();
}

const BASK_AT=3.25,RETREAT_AT=10,RETREAT_TIME=1.15;
const WALL_DEN=3,WALL_PERCHES=[1,4,7],WALL_VISIT=47;
// Measured along the walkable crown of the 492 × 256 wall painting.
const WALL_TOP=[[118,116],[143,127],[174,133],[209,123],[245,110],[282,93],[321,73],[357,53],[389,41]];

function wallSite(host){
 const mirror=host.flip?-1:1;
 const track=WALL_TOP.map(([x,y])=>({
  x:host.x+mirror*(x/492-.5)*host.width,
  y:host.y+5/576-(256-y)/492*host.width*360/576,
 }));
 return {key:`${host.id}:${host.x}:${host.y}:${!!host.flip}`,wall:true,mirror,track,
  den:track[WALL_DEN],bask:{x:host.x,y:host.y},depth:host.y+.001};
}

function lizardSites(s){
 const ruin=World.meadowRuin(s),sites=[];
 const Space=typeof module==='object'?require('./spatial.js'):globalThis.ForestSpace;
 const add=(host,edge,side,key)=>{
  const den={x:host.x+side*(edge-.085),y:host.y-.013};
  const bask={x:host.x+side*(edge+.116),y:host.y+.008};
  if(bask.x<World.MAP_SIDES.x0+.12||bask.x>World.MAP_SIDES.x1-.12)return;
  if(key.startsWith('fortress-')&&!Space.walkable(s,bask))return;
  const steps=host.id===Ruins.STEPS;
  sites.push({key,side,den,bask,depth:steps?Ruins.top(host).y-.001:host.y-.001});
 };
 if(ruin)for(const side of [-1,1]){
  const left=(side<0)!==!!ruin.flip;
  add(ruin,left?.415:.292,side,`ruin:${ruin.x}:${ruin.y}:${Boolean(ruin.flip)}:${side}`);
 }
 for(const host of Ruins.placed(s)){
  if(host.id==='fortress-wall')sites.push(wallSite(host));
  else for(const side of [-1,1])add(host,host.rx,side,`${host.id}:${host.x}:${host.y}:${Boolean(host.flip)}:${side}`);
 }
 return sites;
}

function wallPerch(s,site){
 const daylight=Env.dayTime(s)/Env.TIME_START.night;
 const cast=(1-2*daylight)*.032*Math.sin(Math.PI*daylight);
 const preferred=lerp(WALL_PERCHES[0],WALL_PERCHES.at(-1),clamp(.5+.90*(2*daylight-1)*site.mirror));
 let best=null,score=Infinity;
 for(const index of WALL_PERCHES){
  const p=site.track[index],shade=Trees.effects(s,{x:p.x-cast,y:p.y+.01}).shade;
  const cost=Math.abs(index-preferred)*.13+shade*2;
  if(shade<.22&&cost<score){best=index;score=cost;}
 }
 return best;
}

function wallPosition(action,time){
 return lerp(action.from,action.to,smooth((time-action.start)/(action.until-action.start)));
}

function wallPoint(site,place){
 const a=site.track[Math.floor(place)],b=site.track[Math.ceil(place)],fraction=place%1;
 return {x:lerp(a.x,b.x,fraction),y:lerp(a.y,b.y,fraction)};
}

function wallAction(visit,phase,tick,from,to,duration){
 const face=Math.sign(to-from)*visit.site.mirror||visit.action?.face||-visit.site.mirror;
 visit.action={phase,start:tick,until:tick+duration,from,to,face};
}

function updateWall(visit,s,nearby){
 const t=s.worldTick,{site,action}=visit,{phase,to,until}=action;
 const place=wallPosition(action,t),point=wallPoint(site,place);
 const ground={x:point.x,y:site.bask.y+.03};
 const startled=nearby.some(p=>distance(p,ground)<.16);
 const occupied=nearby.some(p=>distance(p,ground)<.23);
 if(phase==='retreat'){
  if(t<until)return true;
  if(visit.leaving)return false;
  wallAction(visit,'hide',t,WALL_DEN,WALL_DEN,1);
  delete visit.quietSince;
  return true;
 }
 if(t>=visit.expires){
  if(phase==='hide'||phase==='peek')return false;
  visit.leaving=true;
  wallAction(visit,'retreat',t,place,WALL_DEN,Math.max(.8,Math.abs(place-WALL_DEN)*.35));
  return true;
 }
 if(phase==='hide'){
  if(occupied)delete visit.quietSince;
  else if(t-(visit.quietSince??=t)>=3&&wallPerch(s,site)!==null)
   wallAction(visit,'peek',t,WALL_DEN,WALL_DEN,2);
  return true;
 }
 if(phase==='peek'&&occupied){
  wallAction(visit,'hide',t,WALL_DEN,WALL_DEN,1);delete visit.quietSince;
  return true;
 }
 if(startled){
  wallAction(visit,'retreat',t,place,WALL_DEN,Math.max(.8,Math.abs(place-WALL_DEN)*.35));
  return true;
 }
 if(t<until)return true;
 if(phase==='walk'){
  wallAction(visit,'bask',t,to,to,4);
  return true;
 }
 const perch=wallPerch(s,site);
 if(perch===null){
  wallAction(visit,phase==='peek'?'hide':'retreat',t,place,WALL_DEN,1.6);
 }else if(phase==='peek'||perch!==to){
  wallAction(visit,'walk',t,place,perch,1+Math.abs(place-perch)*.37);
 }else wallAction(visit,'bask',t,to,to,4);
 return true;
}

function updateLizard(memory,s,snowy,held){
 if(!World.areaOpen(s,'meadow')||s.mode!=='game'||snowy||s.weather.kind!=='sun'||
    s.climate.T<40||Env.dayTime(s)>=Env.TIME_START.dusk||s.weather.wind>=35||
    Env.precipitation(s,'rain')+Env.precipitation(s,'snow')>.025)return null;
 const tick=s.worldTick;
 if(memory?.device!==s.deviceId||memory.tick>tick)memory={device:s.deviceId,next:tick};
 if(memory.layout!==s.layoutRevision){
  memory.sites=lizardSites(s);
  memory.layout=s.layoutRevision;
  if(memory.visit&&!memory.sites.some(site=>site.key===memory.visit.site.key))delete memory.visit;
 }
 if(memory.tick===tick)return memory;
 memory.tick=tick;
 const nearby=s.individuals.filter(p=>p.active&&!p.mounted&&p.id!==held&&p.y>=START);
 const walkers=nearby.filter(p=>p.motion?.distance>.002);
 const visit=memory.visit;
 if(visit){
  if(visit.site.wall){
   if(!updateWall(visit,s,nearby))delete memory.visit;
   return memory;
  }
  if(visit.alert===undefined&&tick>=visit.start+BASK_AT&&tick<visit.start+RETREAT_AT&&
   walkers.some(p=>distance(p,visit.site.bask)<.25))visit.alert=tick;
  if(tick>=(visit.alert??visit.start+RETREAT_AT)+RETREAT_TIME)delete memory.visit;
 }else if(tick>=memory.next&&walkers.length){
  const candidates=memory.sites.filter(site=>walkers.some(p=>{
   const separation=distance(p,site.bask);
   return separation>.28&&separation<.73;
  })&&(site.wall?wallPerch(s,site)!==null:Trees.effects(s,site.bask).shade<.12));
  const key=seed(s.deviceId,tick)^0x602cdad9;
  const site=pick(candidates,key);
  if(site){
   memory.visit={site,start:tick};
   if(site.wall){
    memory.visit.expires=tick+WALL_VISIT;
    wallAction(memory.visit,'peek',tick,WALL_DEN,WALL_DEN,2);
   }
   memory.next=tick+65+(key>>>0)%51;
  }
 }
 return memory;
}

function wallLizard(visit,time,still){
 const {site,action}=visit,{from,start,until,face}=action;
 const phase=action.phase==='walk'&&time>=until?'bask':action.phase;
 if(phase==='hide'||time>=until&&phase==='retreat'||still&&(phase==='walk'||phase==='retreat'))return null;
 const age=time-start,place=wallPosition(action,time),point=wallPoint(site,place);
 if(phase==='peek'){
  const face=-site.mirror,emerge=still?1:smooth(age/.84)*smooth((until-time)/.28);
  return {...point,x:point.x-face*lerp(.052,.029,emerge),y:point.y+.009,depth:site.depth,
   face,squash:1,stroke:0,tail:0,low:1,phase,lip:{x:point.x,side:face}};
 }
 const moving=phase==='walk'||phase==='retreat',returning=phase==='retreat';
 const contact=wallPoint(site,Math.min(site.track.length-1,place+.16)),previous=wallPoint(site,Math.max(0,place-.16));
 const slope=Math.atan2((contact.y-previous.y)*576,Math.abs(contact.x-previous.x)*360)*site.mirror;
 const gait=moving?(returning?.25:.18):0,step=age*(returning?7.4:4.2)*Math.PI*2;
 const remaining=(until-time)/(until-start);
 const alpha=returning?smooth(remaining/.29):moving&&from===WALL_DEN?smooth(age/.39):1;
 return {...point,depth:site.depth,face,angle:slope*.66,alpha,squash:1,
  stroke:moving?gait*Math.sin(step):0,tail:still?0:.021*Math.sin((time-visit.start)*2.5)-gait*.54*Math.cos(step),
  low:returning?.86:1,phase};
}

function lizard(visit,time,still){
 if(!visit||time<visit.start)return null;
 if(visit.site.wall)return wallLizard(visit,time,still);
 const {site,start,alert}=visit,age=time-start,retreat=(alert??start+RETREAT_AT)-start;
 const dash=age-retreat,returnTime=alert===undefined?RETREAT_TIME:.92;
 if(dash>=returnTime||still&&(age<BASK_AT||dash>=0))return null;
 const peeking=age<1.12,walking=!peeking&&age<BASK_AT,returning=dash>=0;
 const turn=returning?smooth(dash/.18):0;
 // The first pause leaves only the head near the lip of the rock.
 const progress=returning?1-smooth((dash-.13)/(returnTime-.13)):
  peeking?.26*smooth(age/.63):.26+.74*smooth((age-1.12)/(BASK_AT-1.12));
 const gait=walking?.19:returning?.27:0;
 const step=(returning?dash*8:age*3.1)*Math.PI*2;
 return {x:lerp(site.den.x,site.bask.x,progress),y:lerp(site.den.y,site.bask.y,progress),depth:site.depth,
  face:turn<.5?site.side:-site.side,squash:returning?.30+.70*Math.abs(2*turn-1):1,
  stroke:gait*Math.sin(step),tail:still?0:.023*Math.sin(age*2.5)-gait*.58*Math.cos(step),
  low:returning?.88:1,phase:returning?'retreat':peeking?'peek':walking?'walk':'bask'};
}

// 톡 치면 돌틈으로 내뺀다. 방문 기억은 장면이 들고 있는 것이라 저장에는 남지 않는다.
function startle(visit,time){
 if(visit.site.wall){
  const {phase}=visit.action;
  if(phase==='retreat'||phase==='hide')return;
  if(phase==='peek'){wallAction(visit,'hide',time,WALL_DEN,WALL_DEN,1);delete visit.quietSince;return;}
  const place=wallPosition(visit.action,time);
  wallAction(visit,'retreat',time,place,WALL_DEN,Math.max(.8,Math.abs(place-WALL_DEN)*.35));
 }else if(visit.alert===undefined&&time<visit.start+RETREAT_AT)visit.alert=Math.max(time,visit.start+1.2);
}

function paintLizard(c,atlas,rig,pose,w,h){
 const width=.112*w,scale=width/rig.width;
 c.save();
 if(pose.alpha!==undefined)c.globalAlpha*=pose.alpha;
 if(pose.lip){
  const side=pose.lip.side;
  c.beginPath();c.rect(pose.lip.x*w+(side<0?-width:0),pose.y*h-width,width,width*2);c.clip();
 }
 c.translate(pose.x*w,pose.y*h);
 if(!pose.lip){
  c.fillStyle='rgba(68,60,47,.17)';
  c.beginPath();c.ellipse(0,0,width*.27*pose.squash,width*.054,0,0,Math.PI*2);c.fill();
 }
 if(pose.angle)c.rotate(pose.angle);
 c.scale(scale*pose.face*pose.squash,scale*pose.low);
 c.translate(-rig.width*.56,-rig.height*.76);
 for(const part of rig.parts){
  const angle=part.name==='tail'?pose.tail:part.name==='body'?0:
   (part.name==='farHind'||part.name==='nearFore'?1:-1)*pose.stroke;
  c.save();c.translate(part.px,part.py);c.rotate(angle);
  c.drawImage(atlas,part.sx,part.sy,part.w,part.h,part.x-part.px,part.y-part.py,part.w,part.h);
  c.restore();
 }
 c.restore();
}

return {update,birds,gust,paint,lizardSites,updateLizard,lizard,startle,paintLizard,CATALOG};
});
