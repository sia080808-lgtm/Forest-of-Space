(function(root,factory){
 const api=typeof module==='object'
  ?factory(require('./world.js'),require('./environment.js'),require('./spatial.js'),require('./shelter.js'),require('./trees.js'))
  :factory(root.ForestWorld,root.ForestEnvironment,root.ForestSpace,root.ForestShelter,root.ForestTrees);
 if(typeof module==='object')module.exports=api;else root.ForestShoreBird=api;
})(globalThis,function(World,Env,Space,Shelter,Trees){
'use strict';

const WIDTH=360,HEIGHT=576,CELL_W=176,CELL_H=156,SCALE=.4;
const TOE={x:88,y:100},BILL={x:136,y:106};
const BANK_VISIT=8.8,LAND=1.14,LEAVE=7.40,SIPS=[2.72,4.48];
const BRANCH_LAND=8.95,BRANCH_LEAVE=13.3,VISIT=14.8,SONG=[9.9,10.62,11.7],CALL_LENGTH=.22;
// Contact points on the thick branches of the aligned mature art, measured within a tile.
const BRANCH={willow:[.58,.297],zelkova:[.68,.528],cherry:[.68,.477]};
const BOW=[0,6,7,8,9,1];
const BATH_START=5.84,BATH_WET_END=8.41,BATH_END=10.0,BATH_EXTRA=3.8,BATH_BEATS=[7.08,7.82];
const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=x=>{const u=clamp(x);return u*u*(3-2*u);};

function contactAt(x,y,face){
 return {x:x+face*(BILL.x-TOE.x)*SCALE/WIDTH,y:y+(BILL.y-TOE.y)*SCALE/HEIGHT};
}

// Sample the static outline once. Each landing faces water with dry toes and a submerged bill tip.
const BANKS=[];
for(let i=0;i<=28;i++){
 const y=.12+i*.032;
 for(const face of [1,-1]){
  let dry=World.LAKE.cx-face*.96,wet=World.LAKE.cx;
  if(World.waterD(wet,y)>1)continue;
  for(let n=0;n<12;n++){
   const x=(dry+wet)/2;
   if(World.waterD(x,y)>=1.046)dry=x;
   else wet=x;
  }
  const bill=contactAt(dry,y,face);
  if(World.waterD(bill.x,bill.y)<=.998)BANKS.push({x:dry,y,face,bill});
 }
}

function branchSeat(tree){
 const shape=Trees.visual(tree),[u,v]=BRANCH[Trees.kind(tree.id)];
 return {tree,...Trees.artPoint(tree,u-shape.anchor,v-1,shape),depth:tree.y+.001};
}

function treeCovers(bank,tree){
 if(tree.y<=bank.y)return false;
 const shape=Trees.visual(tree);
 const height=(tree.y-bank.y+.034)/shape.height;
 if(height<=0||height>.95)return false;
 const x=(bank.x-bank.face*.026-tree.x)*Trees.direction(tree)/shape.width+shape.anchor;
 return height<.28?Math.abs(x-shape.anchor)<.17:x>.11&&x<.92;
}

function site(s,day=Math.floor(s.worldTick/Env.DAY_SECONDS)){
 if(!World.liquidLake(s))return null;
 const obstacles=Space.obstacles(s).filter(o=>['rock','crevice','shade','spring','tree'].includes(o.type));
 const shelves=World.stoneShelves(s).map(World.shelfBounds);
 const trees=Trees.active(s);
 const occupied=new Set(s.individuals.map(p=>p.perchTree));
 const branches=trees.filter(tree=>Trees.stage(tree)===2&&!occupied.has(tree.id)).map(branchSeat);
 const free=BANKS.filter(p=>!Shelter.cover(s,p)&&!Space.onRock(s,p)&&Space.walkable(s,p,undefined,undefined,obstacles,.021)&&
  !trees.some(tree=>treeCovers(p,tree))&&
  !shelves.some(b=>World.boxesOverlap(b,{x0:p.x-.047,x1:p.x+.047,y0:p.y-.019,y1:p.y+.019})));
 if(!free.length)return null;
 const routes=free.map(bank=>{
  let branch=null,nearest=.67;
  for(const seat of branches){
   const distance=Space.distance(bank,seat);
   if(distance<nearest){branch=seat;nearest=distance;}
  }
  return {...bank,branch};
 });
 const byTree=routes.filter(route=>route.branch),reeds=World.Reeds.mature(s);
 const byReeds=reeds.length?routes.filter(route=>reeds.some(reed=>World.waterDistance2(reed,route)<.215**2)):[];
 const reedPerches=byReeds.filter(route=>route.branch);
 const choices=day%2===0&&byReeds.length?(reedPerches.length?reedPerches:byReeds):byTree.length?byTree:routes;
 let salt=0;
 for(const char of String(s.deviceId??'forest'))salt=(Math.imul(salt,31)+char.charCodeAt(0))>>>0;
 const daily=(day*.61803398875+salt/0x100000000)%1;
 const bank=choices[Math.floor(daily*choices.length)];
 const bathPoint={x:bank.bill.x+bank.face*.006,y:bank.bill.y+.002};
 const depth=World.waterD(bathPoint.x,bathPoint.y);
 const bath=(day+Math.floor(day/12))%4===1&&s.climate.T>=44&&s.weather.wind<19&&World.inWater(s,bathPoint)&&depth>=.91&&depth<.997?bathPoint:null;
 return {...bank,bath,calls:day%2===0?2:3};
}

function start(s){
 const day=Math.floor(s.worldTick/Env.DAY_SECONDS);
 const at=day*Env.DAY_SECONDS+76+(day*17)%28;
 if(s.worldTick<at||s.worldTick>=at+VISIT+BATH_EXTRA)return null;
 if(s.mode!=='game'||!World.liquidLake(s)||Env.timeKey(s)!=='morning'||s.environment?.storm||
  !['sun','cloud'].includes(s.weather.kind)||s.weather.wind>=27||
  Env.precipitation(s,'rain')+Env.precipitation(s,'snow')>=.04)return null;
 return at;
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

function bathPose(elapsed,rest,point,reduced){
 const enter=smooth((elapsed-BATH_START)/.87),leave=smooth((elapsed-8.37)/1.0);
 const wet=elapsed>=6.78&&elapsed<BATH_WET_END;
 const shallow=reduced?Number(wet):enter*(1-leave);
 const ages=BATH_BEATS.map(hit=>elapsed-hit).filter(age=>age>=0&&age<.80);
 const flap=wet&&BATH_BEATS.some(hit=>Math.abs(elapsed-hit)<.24);
 const shake=elapsed>=9.30&&elapsed<9.67?Math.sin((elapsed-9.30)*41)*.065:0;
 const tap=BATH_BEATS.findIndex(hit=>elapsed>=hit&&elapsed<hit+.40);
 const hop=enter>0&&enter<1||leave>0&&leave<1;
 return {...rest,x:rest.x+(point.x-rest.x)*shallow,y:rest.y+(point.y-rest.y)*shallow,
  // 물로 들고 날 때는 선 칸으로 미끄러지지 않고 날갯짓하며 폴짝 건너간다.
  cell:reduced?(wet?6:0):flap||hop?4+Math.floor(elapsed*13)%2:wet?6:0,
  lift:reduced?0:7*(Math.sin(Math.PI*enter)+Math.sin(Math.PI*leave)),
  castShadow:!wet,tilt:reduced?0:shake,squash:wet?.79:1,
  waterDepth:wet?2.7:0,bathing:wet,waterPoint:point,rings:reduced?[]:ages,bathCall:tap};
}

function visit(s,time,perch,at=start(s),branchShift=0){
 if(!perch||at==null||time<at)return null;
 const elapsed=time-at;
 const bath=perch.bath;
 if(time>=at+(perch.branch?VISIT:BANK_VISIT)+(bath?BATH_EXTRA:0))return null;
 const t=bath&&elapsed>=BATH_END?elapsed-BATH_EXTRA:elapsed;
 const {x,y,bill,face,branch,calls}=perch;
 const reduced=s.settings.reducedMotion;
 const rest={x,y,bill,cell:0,face,lift:0,tilt:0,squash:1,alpha:1,rings:[]};
 if(bath&&elapsed>=BATH_START&&elapsed<BATH_END)return bathPose(elapsed,rest,bath,reduced);
 if(branch&&t>=LEAVE){
  const target=branch.x+branchShift;
  const turn=Math.sign(target-x)||face;
  if(!reduced&&t<BRANCH_LAND){
   const u=(t-LEAVE)/(BRANCH_LAND-LEAVE),travel=smooth(u);
   return {...rest,x:x+(target-x)*travel,y:y+(branch.y-y)*travel,face:turn,
    cell:u>.94?0:4+Math.floor(t*14)%2,lift:16*Math.sin(Math.PI*u),tilt:-.18*(1-u),castShadow:false,
    depth:u>.55?branch.depth:Math.max(y,branch.depth)};
  }
  if(!reduced&&t>=BRANCH_LEAVE){
   const u=(t-BRANCH_LEAVE)/(VISIT-BRANCH_LEAVE),travel=smooth(u);
   return {...rest,x:target+turn*.31*travel,y:branch.y-.055*travel,face:turn,
    cell:4+Math.floor(t*14)%2,lift:32*u,tilt:-.16*u,alpha:smooth((1-u)/.23),castShadow:false,depth:branch.depth};
  }
  const song=SONG.slice(0,calls).findIndex(note=>t>=note&&t<note+CALL_LENGTH);
  const settle=Math.max(0,1-(t-BRANCH_LAND)/.28);
  return {...rest,x:target,y:branch.y,face:turn,cell:reduced?0:song>=0?2:0,
   squash:reduced?1:1-.07*settle,castShadow:false,depth:branch.depth,song};
 }
 if(reduced)return rest;
 const arriving=t<LAND,departing=t>=LEAVE;
 if(arriving||departing){
  const u=arriving?t/LAND:(t-LEAVE)/(BANK_VISIT-LEAVE);
  const away=arriving?1-u:u, travel=arriving?away**1.33:smooth(away);
  const feather=Math.floor(t*(arriving?13:15))%2;
  return {x:x-face*.305*travel,y:y-.064*away,bill,cell:arriving&&u>.94?0:4+feather,
   face:arriving?face:-face,lift:(arriving?37:51)*away**(arriving?1.48:.75),
   tilt:arriving?.20*(1-u)-.12:-.09-.17*away,squash:1,
   alpha:smooth((arriving?u:1-u)/.22),rings:[]};
 }
 const pose=perched(t);
 return {x,y,bill,...pose,face:!branch&&t>7.14?-face:face,lift:0,alpha:1,
  rings:SIPS.map(at=>t-at).filter(age=>age>=0&&age<.81)};
}

function soundCue(pose,ears,at){
 if(!pose||!ears)return null;
 const bath=pose.bathCall>=0,note=bath?pose.bathCall:pose.song;
 if(!(note>=0))return null;
 const dx=pose.x-ears.x,distance=Space.distance(pose,ears);
 const level=(bath?.29:.36)*Math.max(0,1-distance/.48);
 return level>.025?{id:`shore-bird:${at}:${bath?'bath':'song'}:${note}`,level,
  cue:bath?'shoreBirdBath':'shoreBirdSong',pan:.78*(clamp(dx*2.1+.5)*2-1)}:null;
}
function songCue(pose,ears,at){return pose?.song>=0?soundCue(pose,ears,at):null;}

function wetArc(c,x,y,r,ratio,from,to,w,h){
 let wet=false;
 c.beginPath();
 for(let i=0;i<=24;i++){
  const angle=from+(to-from)*i/24,px=x+r*Math.cos(angle),py=y+r*ratio*Math.sin(angle);
  const inside=World.waterD(px/w,py/h)<1;
  if(inside){if(wet)c.lineTo(px,py);else c.moveTo(px,py);}
  wet=inside;
 }
 c.stroke();
}

function water(c,pose,w,h){
 if(!pose?.rings.length)return;
 const point=pose.waterPoint??pose.bill,x=point.x*w,y=point.y*h;
 c.save();
 for(const age of pose.rings){
  for(let i=0;i<2;i++){
   const u=(age-i*.12)/.67;
   if(u<0||u>=1)continue;
   const r=1.2+u*(pose.waterPoint?10.2:6.5),alpha=(1-u)*(i===0?.74:.50);
   c.lineWidth=.85;c.strokeStyle=`rgba(112,145,136,${alpha*.55})`;
   wetArc(c,x,y+.6,r,.42,0,Math.PI*2,w,h);
   c.lineWidth=.80;c.strokeStyle=`rgba(255,249,226,${alpha})`;
   wetArc(c,x,y,r,.42,.16,5.84,w,h);
  }
 }
 c.restore();
}

function paint(c,atlas,pose,w,h){
 if(!atlas)return;
 const x=pose.x*w,y=pose.y*h;
 const left=(pose.cell%3)*CELL_W,top=Math.floor(pose.cell/3)*CELL_H;
 c.save();c.globalAlpha*=pose.alpha;
 if(pose.castShadow!==false){
  c.fillStyle=`rgba(76,75,59,${.19*Math.max(0,1-pose.lift/50)})`;
  c.beginPath();c.ellipse(x-1,y+2,8+pose.lift*.045,2.0+pose.lift*.025,0,0,Math.PI*2);c.fill();
 }
 if(pose.waterDepth){
  c.beginPath();c.rect(x-44,y-55,88,55);c.clip();
 }
 c.translate(x,y-pose.lift+(pose.waterDepth||0));c.scale(pose.face,pose.squash);c.rotate(pose.tilt);
 c.drawImage(atlas,left,top,CELL_W,CELL_H,-TOE.x*SCALE,-TOE.y*SCALE,CELL_W*SCALE,CELL_H*SCALE);
 c.restore();
}

return {site,start,visit,songCue,soundCue,water,paint,BATH_WET_END};
});
