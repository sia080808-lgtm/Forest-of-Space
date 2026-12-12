(function(root,factory){
 const api=typeof module==='object'
  ?factory(require('./world'),require('./environment'),require('./spatial'),require('./shelter'),require('./lake-leaves'))
  :factory(root.ForestWorld,root.ForestEnvironment,root.ForestSpace,root.ForestShelter,root.ForestLakeLeaves);
 if(typeof module==='object')module.exports=api;else root.ForestMeadowSeasons=api;
})(globalThis,function(World,Env,Space,Shelter,Leaves){
'use strict';
const clamp=n=>Math.max(0,Math.min(1,n));
const ease=n=>{const u=clamp(n);return u*u*(3-2*u);};
const dayOf=s=>Math.floor(s.worldTick/Env.DAY_SECONDS);
const keyFor=(s,event)=>[s.deviceId,s.createdAt,s.layoutRevision,event].join(':');
const meadowPlants=Object.freeze([
 [.36,1.704,0,48,.48],[.48,1.748,1,34,.53],[.575,1.782,0,50,.61],[.675,1.839,1,25,.23],
 [2.747,1.429,0,45,.49],[2.915,1.487,1,33,.64]
]);
const CRICKET_HOP_AT=1.02,CRICKET_HOP_TIME=.28;
const CRICKET_TURN_AT=2.19,CRICKET_WALK_AT=2.45,CRICKET_WALK_TIME=1.02,CRICKET_END=3.68;

function cricketTime(s,cal){
 if(cal?.id!=='autumn'||!World.southOpen(s)||s.mode!=='game'||
  s.environment.storm||s.weather.wind>=24||!['sun','cloud'].includes(s.weather.kind)||
  Env.precipitation(s,'rain')+Env.precipitation(s,'snow')>=.03)return null;
 const day=dayOf(s),at=Env.dayTime(s),offset=(day*19)%11;
 const slot=[548,575,678,806,974].find(t=>at>=t+offset&&at<t+offset+Math.ceil(CRICKET_END));
 return slot==null?null:day*Env.DAY_SECONDS+slot+offset;
}

function cricketFrame(memo,s,cal,time,site,listener,start=cricketTime(s,cal)){
 const last=memo.last;
 memo.last=time;
 if(start==null||time<start){memo.heardAt=null;return null;}
 const key=keyFor(s,start);
 if(memo.key!==key||time<last){
  const distance=site&&listener?Space.distance(site,listener):Infinity;
  const timely=last<start&&last>=start-1.25&&time-start<=.32;
  memo.key=key;
  memo.heardAt=timely&&distance<.46?time:null;
  if(memo.heardAt!=null)return {id:'meadow-cricket:'+key,level:.74*(1-ease(distance/.46)),pan:clamp(.5+(site.x-listener.x)/.6)*2-1};
 }
 return null;
}

function cricketLook(memo,s,p,point,site,time){
 if(memo.heardAt==null||!site||!Leaves.free(p)||p.stroll?.firstSouth||p.carriedLeaf||p.drinkCycle||
  p.burden>=35||p.shelter?.phase!=='outside'||s.world?.lake?.boat?.rider===p.id)return null;
 const dx=site.x-point.x,age=time-memo.heardAt;
 const amount=.55*ease((age-.12)/.31)*ease((1.65-age)/.53)*ease(Math.abs(dx)/.065);
 if(amount<=.01||Space.distance(point,{x:site.x,y:site.rootY})>.125)return null;
 return {kind:'cricket',side:Math.sign(dx),amount};
}

function cricketLane(s,from,to,hide){
 const obstacles=Space.obstacles(s).filter(o=>['rock','crevice','spring','tree'].includes(o.type));
 const shelves=World.stoneShelves(s).map(World.shelfBounds);
 const clear=q=>!World.inWater(s,q)&&!Shelter.cover(s,q)&&!Space.onRock(s,q)&&
  Space.walkable(s,q,undefined,undefined,obstacles,.006)&&
  !shelves.some(b=>q.x>=b.x0&&q.x<=b.x1&&q.y>=b.y0&&q.y<=b.y1);
 if(!clear(from))return null;
 const pass=(a,b)=>clear(b)&&clear({x:(a.x+b.x)/2,y:(a.y+b.y)/2})&&Space.segment(s,a,b,undefined,obstacles);
 const landing=pass(from,to)?to:null;
 return {from,to:landing,hide:landing&&hide&&pass(landing,hide)?hide:null};
}

function cricketPose(start,time,site,still=false){
 if(start==null||!site)return null;
 const age=time-start;
 const hide=!still&&site.to?site.hide:null;
 const walk=hide?clamp((age-CRICKET_WALK_AT)/CRICKET_WALK_TIME):0;
 const opacity=ease(age/.16)*ease((CRICKET_END-age)/.38)*(1-.8*ease((walk-.67)/.33));
 if(!opacity)return null;
 const hop=still||!site.to?0:clamp((age-CRICKET_HOP_AT)/CRICKET_HOP_TIME);
 const reach=hop*(2-hop),lift=4*hop*(1-hop);
 const from=site.from,to=site.to??from;
 const steps=ease(walk/.13)*ease((1-walk)/.20);
 const gait=steps*Math.sin(walk*4*Math.PI);
 const turn=hide?ease((age-CRICKET_TURN_AT)/(CRICKET_WALK_AT-CRICKET_TURN_AT)):0;
 const direction=1-2*turn;
 const stride=ease(walk)+.022*gait;
 const crouch=hop===0?ease((age-.82)/.20):ease((hop-.8)/.2)*ease((1.51-age)/.20);
 return {
  x:from.x+(to.x-from.x)*reach+(hide?hide.x-to.x:0)*stride,
  y:from.y+(to.y-from.y)*reach+(hide?hide.y-to.y:0)*stride,
  opacity,lift,gait,direction,
  crouch:still||!site.to?0:crouch,dip:(hop===0&&site.to&&!still?-.15*crouch:.39*(1-2*hop)*lift)+.10*gait,
  antenna:still?0:.34*Math.sin(age*13)+.31*lift
 };
}

function paintCricket(c,q,w,h,art){
 if(!art)return;
 const x=q.x*w,y=q.y*h;
 c.save();c.globalAlpha*=q.opacity;
 c.fillStyle='rgba(97,83,56,.20)';
 c.beginPath();c.ellipse(x,y+.5,3.65-.8*q.lift,1.3,0,0,2*Math.PI);c.fill();
 c.translate(x,y+.7-7*q.lift+1.05*q.crouch-.66*Math.abs(q.gait));c.rotate(q.dip);
 c.scale(q.direction<0?-1:1,1);
 const width=13.5*Math.max(.32,Math.abs(q.direction))*(1+.06*q.lift),height=width*art.height/art.width/Math.max(.55,Math.abs(q.direction));
 c.translate(-width*.53,-height);c.scale(width/art.width,height/art.height);
 const antennaW=Math.round(art.width*.30),antennaH=Math.round(art.height*.42),feet=Math.round(art.height*.75);
 c.drawImage(art,antennaW,0,art.width-antennaW,antennaH,antennaW,0,art.width-antennaW,antennaH);
 c.drawImage(art,0,antennaH,art.width,feet-antennaH,0,antennaH,art.width,feet-antennaH);
 c.save();c.translate(antennaW,antennaH);c.rotate(q.antenna*.24);
 c.drawImage(art,0,0,antennaW,antennaH,-antennaW,-antennaH,antennaW,antennaH);c.restore();
 const middle=Math.round(art.width*.56),shift=q.gait*6;
 c.drawImage(art,0,feet,middle,art.height-feet,shift,feet,middle,art.height-feet);
 c.drawImage(art,middle,feet,art.width-middle,art.height-feet,middle-shift,feet,art.width-middle,art.height-feet);
 c.restore();
}

// The longer marks are the paired hind paws. Shorter forepaws land off the centre line.
const HOPS=[
 [.781,1.949,.14],[.827,1.951,-.03],[.879,1.939,-.23],[.939,1.924,-.49],
 [.984,1.901,-.61],[1.039,1.880,-.42],[1.089,1.879,-.10]
];
function winterTime(s,cal){
 if(cal?.id!=='winter'||s.mode!=='game'||!World.southOpen(s))return null;
 const day=dayOf(s),start=70+(day*23)%45,age=Env.dayTime(s)-start;
 return age>=0&&age<85?{at:day*Env.DAY_SECONDS+start,age}:null;
}

function winterFrame(memo,s,cal,snowfall){
 const time=winterTime(s,cal);
 if(!time)return null;
 const key=keyFor(s,time.at);
 if(memo.key!==key||time.age<memo.age){
  const obstacles=Space.obstacles(s).filter(o=>['rock','crevice','spring','tree'].includes(o.type));
  const shelves=World.stoneShelves(s);
  memo.key=key;memo.snowAt=snowfall;
  memo.hops=HOPS.map(([x,y,angle])=>({x,y,angle})).filter(q=>
   !World.inWater(s,q)&&!Shelter.cover(s,q)&&!Space.onRock(s,q)&&
   !shelves.some(shelf=>Math.abs(shelf.x-q.x)<.12&&Math.abs(shelf.y-q.y)<.052)&&
   Space.walkable(s,q,undefined,undefined,obstacles,.018));
 }
 memo.age=time.age;
 const fill=Math.max(0,snowfall-memo.snowAt);
 const amount=ease((85-time.age)/58)*(1-ease(fill/7));
 return amount>.01&&memo.hops.length>=4?{hops:memo.hops,amount,fill}:null;
}

function paintTracks(c,frame,w,h,depth,view){
 for(const [i,q] of frame.hops.entries()){
  if(view&&(q.x<view.x0-.03||q.x>view.x1+.03||q.y<view.y0-.02||q.y>view.y1+.02))continue;
  const amount=ease((depth(q)-.34)/.32)*frame.amount*(.85+(i*7%4)*.05);
  if(amount<.015)continue;
  const size=.88+(i%3)*.055,shrink=1-.29*ease(frame.fill/7);
  c.save();c.translate(q.x*w,q.y*h);c.rotate(q.angle);
  c.scale(size*shrink,size*shrink);
  c.globalAlpha*=amount;
  for(const [x,y,rx,ry] of [[3.1,-2,2.9,1.25],[3.8,1.55,2.45,1.1],[-3.05,-.4,1.45,.81],[-5.8,1.05,1.25,.72]]){
   c.fillStyle='rgba(141,160,167,.22)';
   c.beginPath();c.ellipse(x,y,rx*1.2,ry*1.25,0,0,2*Math.PI);c.fill();
   c.fillStyle='rgba(129,151,160,.39)';
   c.beginPath();c.ellipse(x,y-.22,rx,ry,0,0,2*Math.PI);c.fill();
   c.fillStyle='rgba(254,253,248,.59)';
   c.beginPath();c.ellipse(x+.23,y+ry*.72,rx*.83,ry*.4,0,0,2*Math.PI);c.fill();
  }
  c.restore();
 }
}

return {meadowPlants,cricketTime,cricketFrame,cricketLook,cricketLane,cricketPose,paintCricket,winterTime,winterFrame,paintTracks};
});
