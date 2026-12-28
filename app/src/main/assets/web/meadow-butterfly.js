(function(root,factory){
 const api=typeof module==='object'
  ?factory(require('./world'),require('./environment'),require('./lake-leaves'))
  :factory(root.ForestWorld,root.ForestEnvironment,root.ForestLakeLeaves);
 if(typeof module==='object')module.exports=api;else root.ForestMeadowButterfly=api;
})(globalThis,function(World,Env,Leaves){
'use strict';
const WINDOW=65,FLIGHT=1.8;
const LEAF_OUT=425,THAW_SETTLE=110,LARVA_TIME=900,PUPA_TIME=1050,UNFOLD=2.8;
const ease=u=>{const k=Math.max(0,Math.min(1,u));return k*k*(3-2*k);};

function broodStart(s,cal){
 const stored=s.environment.meadowBroodAt;
 const spring=s.worldTick-cal.into-(cal.id==='summer'?Env.SEASON_LEN:0);
 return Number.isSafeInteger(stored)&&stored>=spring+LEAF_OUT&&stored<spring+Env.SEASON_LEN&&stored<=s.worldTick?stored:null;
}

// Retain the spring start through summer so a delayed thaw can finish the same cycle.
function advance(s){
 if(!World.southOpen(s))return;
 const cal=Env.calendar(s),e=s.environment;
 if(cal.id==='summer')return;
 if(cal.id!=='spring'){delete e.meadowBroodAt;return;}
 if(broodStart(s,cal)!=null)return;
 delete e.meadowBroodAt;
 if(cal.into<LEAF_OUT||e.cherryThawTick===null||
  Number.isFinite(e.cherryThawTick)&&s.worldTick-e.cherryThawTick<THAW_SETTLE||
  Env.precipitation(s,'snow')>=.03)return;
 e.meadowBroodAt=Math.max(s.worldTick-cal.into+LEAF_OUT,(e.cherryThawTick??-THAW_SETTLE)+THAW_SETTLE);
}

function development(s,cal){
 if(s.mode!=='game'||!World.southOpen(s)||!['spring','summer'].includes(cal?.id))return null;
 const start=broodStart(s,cal);
 if(start==null)return null;
 const age=s.worldTick-start,matureAt=start+LARVA_TIME+PUPA_TIME;
 return {kind:age<LARVA_TIME?'larva':s.worldTick<matureAt?'chrysalis':'adult',start,matureAt};
}

function visits(day){
 const offset=(day*53+Math.floor(day/3)*17)%42,base=day*Env.DAY_SECONDS;
 return [base+96+offset,base+298+offset];
}

function firstVisit(matureAt){
 const day=Math.floor(matureAt/Env.DAY_SECONDS);
 return visits(day).find(t=>t>=matureAt)??visits(day+1)[0];
}

function interval(s,cal){
 if(!World.southOpen(s)||!['spring','summer'].includes(cal?.id)||s.mode!=='game'||
  s.environment.storm||s.weather.wind>=24||!['sun','cloud'].includes(s.weather.kind)||
  Env.precipitation(s,'rain')+Env.precipitation(s,'snow')>=.03)return null;
 const stage=development(s,cal);
 if(stage&&stage.kind!=='adult'||cal.id==='spring'&&(!stage||s.environment.cherryThawTick===null))return null;
 const day=Math.floor(s.worldTick/Env.DAY_SECONDS);
 return visits(day).find(t=>s.worldTick>=t&&s.worldTick<t+WINDOW&&(!stage||t>=stage.matureAt))??null;
}

function passing(s,p){
 const m=p.motion;
 return Leaves.strolling(p)&&!p.stroll.firstSouth&&m?.tick===s.worldTick&&m.distance>0&&
  ['walk','slow'].includes(m.kind)&&!p.carriedLeaf&&!p.drinkCycle&&p.burden<35&&
  p.shelter?.phase==='outside'&&!m.firstLife&&!m.hangout&&!m.rainPair&&!m.lakeWatch&&
  !m.passageYield&&!m.passageWait&&s.world?.lake?.boat?.rider!==p.id;
}

// Per scene only. The butterfly reads the interpolated walker and never owns a game task.
function frame(memo,s,start,site,time,canReact,position,brood,host){
 const key=start===null?null:[s.deviceId,s.createdAt,s.layoutRevision,start].join(':');
 if(memo.key!==key||time<memo.last){
  memo.key=key;memo.takeoff=null;
  // 앉는 방향은 방문마다 다르다. 날아오르면 가는 쪽을 보고, 돌아와 앉은 방향을 그대로 둔다.
  memo.face=start!==null&&Math.floor(start)%2?-1:1;
 }
 memo.last=time;
 if(key===null||!site)return null;
 const still=s.settings.reducedMotion||!canReact;
 const opacity=Math.min(ease((time-start)/.9),ease((start+WINDOW-time)/1.4));
 const left=start+WINDOW-time;
 const emerging=brood?.kind==='adult'&&host&&start===firstVisit(brood.matureAt);
 if(!s.settings.reducedMotion&&emerging&&time-start<UNFOLD){
  const age=time-start,unfold=ease((age-.18)/1.34),climb=ease((age-1.55)/1.25);
  const feet=host.pupa;
  return {x:feet.x+(site.x-feet.x)*climb,y:feet.y+.012+(site.y-feet.y-.012)*climb,
   depth:site.rootY,opacity,air:0,fold:.17+.50*unfold-.22*climb,tilt:-.70+.33*climb};
 }
 if(!still&&!memo.takeoff&&opacity>.55&&left>FLIGHT+1.4){
  const walker=s.individuals.find(p=>{
   if(Math.abs(p.x-site.x)>.19||Math.abs(p.y-site.rootY)>.13||!passing(s,p))return false;
   const q=position(p);
   return !!q&&Math.hypot(q.x-site.x,(q.y-site.rootY)*1.6)<.083;
  });
  if(walker)memo.takeoff={id:walker.id,at:time,side:walker.x<site.x?1:-1};
 }
 const lift=memo.takeoff,age=lift?time-lift.at:Infinity;
 if(still||age>=FLIGHT)return {...site,depth:site.rootY,fold:still ? .48 : .38+.14*ease((Math.cos(time*2.8)+1)/2),
  tilt:-.37,opacity,air:0,face:memo.face};
 const u=age/FLIGHT,arc=Math.sin(u*Math.PI);
 const x=site.x+lift.side*.071*arc;
 const depth=site.rootY-.024*Math.sin(2*Math.PI*u)*arc;
 const y=site.y+(depth-site.rootY)-.037*arc**.82;
 const face=memo.face=u<.5?-lift.side:lift.side;
 return {x,y,depth,opacity,air:arc,face,tilt:-.37+face*lift.side*.62*arc*Math.cos(Math.PI*u),
  fold:.48+.52*(.5+.5*Math.cos(age*2*Math.PI*7.5)),watch:lift.id,age};
}

function glance(p,point,pose){
 if(pose?.watch!==p.id)return null;
 const dx=pose.x-point.x,amount=.75*ease(pose.age/.25)*ease((FLIGHT-pose.age)/.42)*ease(Math.abs(dx)/.035);
 return amount>.01?{kind:'butterfly',side:Math.sign(dx),amount}:null;
}

function youngPose(s,stage,host,time,still=false){
 if(!stage||!host||s.environment.cherryThawTick===null||
  Env.precipitation(s,'snow')>=.03)return null;
 const kind=stage.kind==='adult'&&time<firstVisit(stage.matureAt)?'chrysalis':stage.kind;
 if(kind==='adult')return null;
 const fixed=still||s.settings.reducedMotion;
 if(kind==='chrysalis'){
  const sway=fixed?0:(.027+Math.min(26,s.weather.wind)*.003)*Math.sin(time*2);
  return {kind,point:host.pupa,sway,depth:host.depth};
 }
 if(Env.dayTime(s)>=Env.TIME_START.dusk||s.environment.storm||Env.precipitation(s,'rain')>.25)return null;
 const {lower,upper}=host.blade;
 const walk=time*.64,progress=fixed?.52:.14+.72*ease(.5-.5*Math.cos(walk));
 return {kind,point:{x:lower.x+(upper.x-lower.x)*progress,y:lower.y+(upper.y-lower.y)*progress},
  angle:host.blade.angle,direction:fixed||Math.sin(walk)>=0?1:-1,
  compress:fixed?0:Math.sin(time*5.4)*.57,depth:host.depth};
}

function paintHost(c,host,w,h){
 const {lower,upper}=host.blade;
 const x=lower.x*w,y=lower.y*h,dx=upper.x*w-x,dy=upper.y*h-y;
 c.save();c.globalAlpha*=.86;c.translate(x,y);c.rotate(Math.atan2(dy,dx));
 const length=Math.hypot(dx,dy)+4;
 c.fillStyle='#919772';
 c.beginPath();c.moveTo(-2,.8);c.bezierCurveTo(length*.19,-4.3,length*.65,-4.1,length-2,-1);
 c.quadraticCurveTo(length*.70,2.28,-2,.8);c.fill();
 c.fillStyle='rgba(182,185,137,.70)';
 c.beginPath();c.moveTo(-1.7,.65);c.quadraticCurveTo(length*.44,-3.95,length-2,-1);
 c.quadraticCurveTo(length*.34,-1.85,-1.7,.65);c.fill();
 c.strokeStyle='rgba(224,217,168,.65)';c.lineWidth=.57;
 c.beginPath();c.moveTo(-1.3,.78);c.quadraticCurveTo(length*.58,-.73,length-2,-1);c.stroke();
 c.restore();
}

function paintYoung(c,pose,w,h,art){
 if(!art)return;
 const {x,y}=pose.point;
 c.save();c.translate(x*w,y*h);
 if(pose.kind==='chrysalis'){
  c.rotate(-.23+pose.sway);
  c.drawImage(art,-2.1,-.4,4.2,9.3);
 }else{
  c.rotate(pose.angle);
  c.translate(0,1.4);c.scale(pose.direction,1);
  const width=10.5-.7*pose.compress,height=width*art.height/art.width;
  c.drawImage(art,-width/2,-height*.64-.4*pose.compress,width,height);
 }
 c.restore();
}

function paint(c,pose,w,h,art){
 if(!art)return;
 c.save();c.globalAlpha*=pose.opacity;
 if(pose.air){
  c.fillStyle=`rgba(110,86,48,${.09*pose.air})`;
  c.beginPath();c.ellipse(pose.x*w,pose.depth*h,6,2,0,0,2*Math.PI);c.fill();
 }
 // 원화는 머리가 왼쪽이다. face -1이면 오른쪽을 본다(기울기도 함께 뒤집힌다).
 c.translate(pose.x*w,pose.y*h);if(pose.face===-1)c.scale(-1,1);c.rotate(pose.tilt);
 const frame=Math.max(0,Math.min(5,Math.round((1-pose.fold)*6)));
 const side=art.height;
 // Keep the thorax on the seed head while the wings close.
 c.drawImage(art,frame*side,0,side,side,-8.1,-13.3,22,22);
 c.restore();
}

return {advance,development,interval,frame,glance,youngPose,paintHost,paintYoung,paint};
});
