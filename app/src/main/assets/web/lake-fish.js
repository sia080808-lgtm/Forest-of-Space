(function(root,factory){
 const api=typeof module==='object'
  ?factory(require('./world.js'),require('./environment.js'),require('./spatial.js'),require('./shelter.js'),require('./lake-leaves.js'))
  :factory(root.ForestWorld,root.ForestEnvironment,root.ForestSpace,root.ForestShelter,root.ForestLakeLeaves);
 if(typeof module==='object')module.exports=api;else root.ForestLakeFish=api;
})(globalThis,function(World,Env,Space,Shelter,Leaves){
'use strict';
const TAU=2*Math.PI, LAP=120, LAND=.88, END=10;
const clamp=x=>Math.max(0,Math.min(1,x));
const ease=x=>{const u=clamp(x);return u*u*(3-2*u);};
const {cx,cy,ru,rv}=World.LAKE;

function route(time,kind,jumpAt){
 const cat=kind==='catfish';
 const a=(time%(cat?154:LAP))/(cat?154:LAP)*TAU+(cat?2.12:Math.PI/2);
 if(cat)return {x:cx+ru*.62*Math.cos(a),y:cy+rv*(.22+.39*Math.sin(a)+.055*Math.sin(a*2))};
 const u=jumpAt==null?-1:time-jumpAt;
 const gain=u<LAND?.19*ease(u/LAND):.19*(1-ease((u-LAND)/(END-LAND)));
 const direction=a+gain,vertical=Math.sin(direction);
 const reach=vertical>0?.76+.125*vertical*vertical:.76;
 return {x:cx+ru*.75*Math.cos(direction),y:cy+rv*(reach*vertical+.037*Math.sin(direction*2))};
}

function calm(s){
 return s.mode==='game'&&World.liquidLake(s)&&!s.environment.storm&&s.weather.wind<30&&
  ['sun','cloud'].includes(s.weather.kind)&&Env.precipitation(s,'rain')+Env.precipitation(s,'snow')<.04;
}

function step(s){
 const lake=s.world?.lake;
 if(!lake||!World.lakeOpen(s))return;
 const at=lake.carpJumpAt, tick=s.worldTick;
 if(at!=null&&(tick<at||tick-at>=END||!World.liquidLake(s)))delete lake.carpJumpAt;
 // One circuit is 120 forest seconds. There is only one scheduled leap per forest day.
 const day=Math.floor(tick/Env.DAY_SECONDS);
 if(Env.dayTime(s)===(day%2?480:120)&&calm(s))lake.carpJumpAt=tick;
}

function landing(s){
 const at=s.world?.lake?.carpJumpAt;
 return at==null||s.worldTick<at||s.worldTick-at>=END||!World.liquidLake(s)?null:{...route(at+LAND,'carp',at),at:at+LAND};
}

function frame(s,time){
 if(s.mode!=='game'||!World.liquidLake(s))return null;
 const still=s.settings.reducedMotion;
 const at=s.world.lake?.carpJumpAt;
 const age=still||at==null?NaN:time-at;
 const active=age>=0&&age<END;
 const airborne=active&&time<at+LAND;
 const u=airborne?age/LAND:0;
 const lift=airborne?4*u*(1-u):0;
 const carpTime=still?14:time,catTime=still?88:time;
 const jumpAt=active?at:undefined;
 return {
  carp:pose(carpTime,'carp',jumpAt,still,lift,airborne?u:undefined),
  catfish:pose(catTime,'catfish',undefined,still,0),
  leap:active&&age<LAND+1.65?{age,from:route(at,'carp'),into:landing(s)}:null
 };
}

function pose(time,kind,jumpAt,still,lift,u){
 const p=route(time,kind,jumpAt),q=route(time-.032,kind,jumpAt),cat=kind==='catfish';
 return {...p,heading:Math.atan2((p.y-q.y)*1.6,p.x-q.x)+(u==null?0:(-.61+1.17*u)*Math.sign(p.x-q.x)),
  lift, frame:still?0:Math.floor(time*(cat?8:12))%12,
  alpha:cat?.64+.05*Math.sin(time*.12):lift>0?.92+lift*.08:jumpAt!=null?.86:.79};
}

function canWatch(s,p,point,q){
 return point&&Leaves.free(p)&&p.burden<35&&p.shelter?.phase==='outside'&&
  !p.stroll?.firstSouth&&!p.stroll?.perch&&!p.stroll?.shelf&&!p.carriedLeaf&&!p.drinkCycle&&
  s.world.lake.boat?.rider!==p.id&&!World.inWater(s,q)&&World.waterD(q.x,q.y)<1.24&&
  Space.distance(point,q)<.23&&!Shelter.cover(s,q);
}

function stopForSplash(s,p,point){
 return point&&s.worldTick===Math.ceil(point.at)&&!s.settings.reducedMotion&&Leaves.strolling(p)&&
  p.stroll.deadline>=s.worldTick&&canWatch(s,p,point,p);
}

function glance(s,p,point,q,time){
 if(s.settings.reducedMotion||!canWatch(s,p,point,q))return null;
 const age=time-point.at,dx=point.x-q.x;
 const amount=.84*ease(age/.24)*ease((1.72-age)/.54);
 if(amount<=.016)return null;
 return {kind:'carp',side:Math.sign(dx)||1,amount};
}

function cue(clock,s,time,listener){
 const last=clock.time;
 clock.time=time;
 const point=landing(s);
 if(!point||last==null||last>=point.at||time<point.at||time-point.at>.28||time-last>.65||!listener)return null;
 const key='carp-splash:'+s.deviceId+':'+s.createdAt+':'+point.at;
 if(clock.key===key)return null;
 clock.key=key;
 const d=Space.distance(listener,point);
 if(d>=.69)return null;
 return {id:key,level:.85*(1-ease(d/.69)),pan:clamp(.5+(point.x-listener.x)/.66)*2-1};
}

function paintBody(c,w,h,p,sheet,cat){
 if(!sheet)return;
 const {x,y,heading,lift}=p,sw=sheet.width/12,sh=sheet.height,d=cat?65:63;
 const px=x*w,py=y*h;
 c.save();c.translate(px,py+4);c.rotate(heading);
 c.fillStyle=cat?'rgba(68,90,82,.12)':'rgba(82,112,102,.11)';
 c.beginPath();c.ellipse(-2,0,19,5,0,0,TAU);c.fill();c.restore();
 c.save();c.translate(px,py-32*lift);c.rotate(heading);
 if(lift)c.scale(1,1-.12*lift);
 c.globalAlpha*=p.alpha;
 c.drawImage(sheet,p.frame*sw,0,sw,sh,-d/2,-d/2,d,d);
 c.restore();
}

function rings(c,x,y,age,power){
 if(age<0||age>1.58)return;
 c.save();
 for(let i=0;i<3;i++){
  const u=(age-i*.14)/1.42;
  if(u<0||u>1)continue;
  const r=2.8+24*u;
  c.strokeStyle=`rgba(249,248,229,${(1-u)*power*(.90-i*.16)})`;
  c.lineWidth=1.06-.42*u;
  c.beginPath();c.ellipse(x,y,r,r*.39,-.025,.12,TAU-.38);c.stroke();
  c.strokeStyle=`rgba(102,139,136,${(1-u)*power*.35})`;
  c.lineWidth=.68;
  c.beginPath();c.ellipse(x,y+1.25,r+.7,(r+.7)*.39,-.025,.7,3.9);c.stroke();
 }
 c.restore();
}

const DROPS=[[-17,18],[-11,22],[-5,16],[1,29],[6,23],[10,16],[15,19],[20,12]];
function spray(c,x,y,age,power){
 if(age<0||age>.42)return;
 const u=age/.42;
 c.save();c.fillStyle='#f6f5e1';
 for(const [dx,height] of DROPS){
  const q=u*(1+Math.abs(dx)*.017);
  if(q>=1)continue;
  c.globalAlpha=(1-q)*.92*power;
  c.beginPath();c.ellipse(x+dx*q*power,y-height*q*(1-q)*power,
   .67+.18*Math.abs(dx%3),.91+.17*(height%3),dx*.04,0,TAU);c.fill();
 }
 c.restore();
}

function paint(c,w,h,frames,assets,inView,surface){
 if(!frames)return;
 const {carp,catfish,leap}=frames;
 if(!surface){
  if(inView(catfish))paintBody(c,w,h,catfish,assets.catfish,true);
  if(!carp.lift&&inView(carp))paintBody(c,w,h,carp,assets.carp,false);
  return;
 }
 if(!leap)return;
 const {age,from,into}=leap;
 if(inView(from)){rings(c,from.x*w,from.y*h,age,.52);spray(c,from.x*w,from.y*h,age,.58);}
 if(inView(into)){rings(c,into.x*w,into.y*h,age-LAND,1);spray(c,into.x*w,into.y*h,age-LAND,1);}
 if(carp.lift&&inView(carp))paintBody(c,w,h,carp,assets.carp,false);
}

return {step,landing,frame,stopForSplash,glance,cue,paint};
});
