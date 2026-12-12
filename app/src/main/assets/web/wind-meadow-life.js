(function(root,factory){
 const api=typeof module==='object'?factory(require('./world.js'),require('./environment.js'),require('./trees.js')):
  factory(root.ForestWorld,root.ForestEnvironment,root.ForestTrees);
 if(typeof module==='object')module.exports=api;else root.ForestWindMeadowLife=api;
})(globalThis,function(World,Env,Trees){
'use strict';

const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=x=>{const t=clamp(x);return t*t*(3-2*t);};
const distance=(a,b)=>Math.hypot(a.x-b.x,1.6*(a.y-b.y));
const lerp=(a,b,t)=>a+(b-a)*t;
const Ruins=typeof module==='object'?require('./fortress-ruins.js'):globalThis.ForestFortressRuins;
const START=3.12,WAIT=14,FLIGHT=1.9;

function seed(id,tick){
 let value=tick|0;
 for(const ch of String(id))value=Math.imul(value^ch.charCodeAt(0),16777619);
 return value>>>0;
}
function pick(list,key){return list[Math.floor(((Math.imul(key^key>>>16,0x45d9f3b)>>>0)/0x100000000)*list.length)];}

function update(memory,s,tufts,season,end,held){
 if(!World.areaOpen(s,'meadow')||s.mode!=='game'||season!=='autumn'||Env.dayTime(s)>=520||
    !['sun','cloud'].includes(s.weather.kind)||s.weather.wind>=42||
    Env.precipitation(s,'rain')+Env.precipitation(s,'snow')>.06)return null;
 const tick=s.worldTick;
 if(memory?.device!==s.deviceId||memory.tick>tick)memory={device:s.deviceId,next:tick};
 if(memory.tick===tick)return memory;
 memory.tick=tick;
 const movers=s.individuals.filter(p=>p.active&&!p.mounted&&p.id!==held&&p.stroll?.windMeadow&&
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

function lizardSites(s){
 const ruin=World.meadowRuin(s),rock=World.WIND_MEADOW.restRock,sites=[];
 const Space=typeof module==='object'?require('./spatial.js'):globalThis.ForestSpace;
 const add=(host,edge,side,key)=>{
  const den={x:host.x+side*(edge-.085),y:host.y-.013};
  const bask={x:host.x+side*(edge+.116),y:host.y+.008};
  if(bask.x<World.MAP_SIDES.x0+.12||bask.x>World.MAP_SIDES.x1-.12)return;
  if(ruin&&host===rock&&World.inside(s,bask,World.meadowRuinFootprint(ruin)))return;
  if(key.startsWith('fortress-')&&!Space.walkable(s,bask))return;
  const steps=host.id===Ruins.STEPS;
  sites.push({key,side,den,bask,depth:steps?Ruins.top(host).y-.001:host.y-.001});
 };
 for(const side of [-1,1])add(rock,.088,side,'rock:'+side);
 if(ruin)for(const side of [-1,1]){
  const left=(side<0)!==!!ruin.flip;
  add(ruin,left?.415:.292,side,`ruin:${ruin.x}:${ruin.y}:${Boolean(ruin.flip)}:${side}`);
 }
 for(const host of Ruins.placed(s))for(const side of [-1,1])add(host,host.rx,side,`${host.id}:${host.x}:${host.y}:${Boolean(host.flip)}:${side}`);
 return sites;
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
 const walkers=s.individuals.filter(p=>p.active&&!p.mounted&&p.id!==held&&p.y>=START&&p.motion?.distance>.002);
 const visit=memory.visit;
 if(visit){
  if(visit.alert===undefined&&tick>=visit.start+BASK_AT&&tick<visit.start+RETREAT_AT&&
   walkers.some(p=>distance(p,visit.site.bask)<.25))visit.alert=tick;
  if(tick>=(visit.alert??visit.start+RETREAT_AT)+RETREAT_TIME)delete memory.visit;
 }else if(tick>=memory.next&&walkers.length){
  const candidates=memory.sites.filter(site=>walkers.some(p=>{
   const separation=distance(p,site.bask);
   return separation>.28&&separation<.73;
  })&&Trees.effects(s,site.bask).shade<.12);
  const key=seed(s.deviceId,tick)^0x602cdad9;
  const fortress=candidates.filter(site=>site.key.startsWith('fortress-')||site.key.startsWith('ruin:'));
  const site=pick(fortress.length?fortress:candidates,key);
  if(site){memory.visit={site,start:tick};memory.next=tick+65+(key>>>0)%51;}
 }
 return memory;
}

function lizard(visit,time,still){
 if(!visit||time<visit.start)return null;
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

function paintLizard(c,atlas,rig,pose,w,h){
 const width=.112*w,scale=width/rig.width;
 c.save();c.translate(pose.x*w,pose.y*h);
 c.fillStyle='rgba(68,60,47,.17)';
 c.beginPath();c.ellipse(0,0,width*.27*pose.squash,width*.054,0,0,Math.PI*2);c.fill();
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

return {update,birds,gust,paint,lizardSites,updateLizard,lizard,paintLizard};
});
