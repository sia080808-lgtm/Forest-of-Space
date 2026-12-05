(function(root,factory){
 const api=typeof module==='object'
  ?factory(require('./world.js'),require('./environment.js'),require('./spatial.js'),require('./shelter.js'))
  :factory(root.ForestWorld,root.ForestEnvironment,root.ForestSpace,root.ForestShelter);
 if(typeof module==='object')module.exports=api;else root.ForestShoreBird=api;
})(globalThis,function(World,Env,Space,Shelter){
'use strict';

const WIDTH=360,HEIGHT=576,CELL_W=176,CELL_H=156,SCALE=.4;
const TOE={x:88,y:100},BILL={x:136,y:106};
const VISIT=8.8,LAND=1.14,LEAVE=7.40,SIPS=[2.72,4.48];
const BOW=[0,6,7,8,9,1];
const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=x=>{const u=clamp(x);return u*u*(3-2*u);};

function contactAt(x,y){
 return {x:x+(BILL.x-TOE.x)*SCALE/WIDTH,y:y+(BILL.y-TOE.y)*SCALE/HEIGHT};
}

// The stone's upper face stays on the bank. The lowest bill is beyond its edge in open water.
const PERCHES=[.735,.660,.830].map(y=>{
 for(let x=1.39;x<1.67;x+=.002){
  const bill=contactAt(x,y);
  if(World.waterD(x,y)>=1.044&&World.waterD(bill.x,bill.y)<=.998) return {x,y,bill};
 }
 return null;
}).filter(Boolean);

function site(s){
 if(!World.lakeOpen(s))return null;
 const obstacles=Space.obstacles(s).filter(o=>['rock','crevice','shade','spring','tree'].includes(o.type));
 const shelves=World.stoneShelves(s).map(World.shelfBounds);
 return PERCHES.find(p=>!World.inWater(s,p)&&World.inWater(s,p.bill)&&!Shelter.cover(s,p)&&
  !Space.onRock(s,p)&&Space.walkable(s,p,undefined,undefined,obstacles,.014)&&
  !shelves.some(b=>World.boxesOverlap(b,{x0:p.x-.042,x1:p.x+.042,y0:p.y-.018,y1:p.y+.018})))??null;
}

function start(s){
 if(s.mode!=='game'||!World.liquidLake(s)||Env.timeKey(s)!=='morning'||s.environment?.storm||
  !['sun','cloud'].includes(s.weather.kind)||s.weather.wind>=27||
  Env.precipitation(s,'rain')+Env.precipitation(s,'snow')>=.04)return null;
 const day=Math.floor(s.worldTick/Env.DAY_SECONDS);
 const at=day*Env.DAY_SECONDS+76+(day*17)%28;
 return s.worldTick>=at&&s.worldTick<at+VISIT?at:null;
}

function perched(t){
 for(const sip of SIPS){
  const age=t-sip;
  if(age>=-.45&&age<0)return {cell:BOW[Math.min(4,Math.floor(smooth((age+.45)/.45)*6))],tilt:0,squash:1};
  if(age>=0&&age<.16)return {cell:1,tilt:0,squash:1};
  if(age>=.16&&age<.55)return {cell:BOW[5-Math.round(5*smooth((age-.16)/.39))],tilt:0,squash:1};
  if(age>=.55&&age<.90)return {cell:2,tilt:.03*smooth((age-.55)/.12),squash:1};
 }
 const looking=(t>=1.48&&t<2.15)||(t>=5.55&&t<7.14);
 return {cell:looking?3:0,tilt:looking?.029*Math.sin(t*3):0,
  squash:1-.06*Math.exp(-11*(t-LAND))+.011*Math.sin(t*4.9)};
}

function visit(s,time,perch){
 const at=perch?start(s):null;
 if(at==null||time<at||time>=at+VISIT)return null;
 const t=time-at;
 const {x,y,bill}=perch;
 if(s.settings.reducedMotion)return {x,y,bill,cell:0,face:1,lift:0,tilt:0,squash:1,alpha:1,rings:[]};
 const arriving=t<LAND,departing=t>=LEAVE;
 if(arriving||departing){
  const u=arriving?t/LAND:(t-LEAVE)/(VISIT-LEAVE);
  const away=arriving?1-u:u, travel=arriving?away**1.33:smooth(away);
  const feather=Math.floor(t*(arriving?13:15))%2;
  return {x:x-.305*travel,y:y-.064*away,bill,cell:arriving&&u>.94?0:4+feather,
   face:arriving?1:-1,lift:(arriving?37:51)*away**(arriving?1.48:.75),
   tilt:arriving?.20*(1-u)-.12:-.09-.17*away,squash:1,
   alpha:smooth((arriving?u:1-u)/.22),rings:[]};
 }
 const pose=perched(t);
 return {x,y,bill,...pose,face:t>7.14?-1:1,lift:0,alpha:1,
  rings:SIPS.map(at=>t-at).filter(age=>age>=0&&age<.81)};
}

function stone(c,image,perch,w,h){
 if(!image)return;
 const width=27,height=width*image.height/image.width;
 c.drawImage(image,perch.x*w-width*.53,perch.y*h-height*.40,width,height);
}

function water(c,pose,w,h){
 if(!pose?.rings.length)return;
 const x=pose.bill.x*w,y=pose.bill.y*h;
 c.save();
 for(const age of pose.rings){
  for(let i=0;i<2;i++){
   const u=(age-i*.12)/.67;
   if(u<0||u>=1)continue;
   const r=1.2+u*6.5,alpha=(1-u)*(i===0?.74:.50);
   c.beginPath();c.ellipse(x,y+.6,r,r*.42,-.08,0,Math.PI*2);
   c.lineWidth=.85;c.strokeStyle=`rgba(112,145,136,${alpha*.55})`;c.stroke();
   c.beginPath();c.ellipse(x,y,r,r*.42,-.08,.16,5.84);
   c.lineWidth=.80;c.strokeStyle=`rgba(255,249,226,${alpha})`;c.stroke();
  }
 }
 c.restore();
}

function paint(c,atlas,pose,w,h){
 if(!atlas)return;
 const x=pose.x*w,y=pose.y*h;
 const left=(pose.cell%3)*CELL_W,top=Math.floor(pose.cell/3)*CELL_H;
 c.save();c.globalAlpha*=pose.alpha;
 c.fillStyle=`rgba(76,75,59,${.19*Math.max(0,1-pose.lift/50)})`;
 c.beginPath();c.ellipse(x-1,y+2,8+pose.lift*.045,2.0+pose.lift*.025,0,0,Math.PI*2);c.fill();
 c.translate(x,y-pose.lift);c.scale(pose.face,pose.squash);c.rotate(pose.tilt);
 c.drawImage(atlas,left,top,CELL_W,CELL_H,-TOE.x*SCALE,-TOE.y*SCALE,CELL_W*SCALE,CELL_H*SCALE);
 c.restore();
}

return {site,start,visit,stone,water,paint};
});
