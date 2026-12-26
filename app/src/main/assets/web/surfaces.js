(function(root,factory){const api=factory();if(typeof module==='object')module.exports=api;else root.ForestSurfaces=api;})(globalThis,function(){
'use strict';
// Presentation only. No simulation RNG, resource writes or persistent visual state.
const clamp=v=>Math.max(0,Math.min(1,v));
function traceOutline(c,x,y,rx,ry,seed){
 const pts=[];for(let i=0;i<18;i++){const a=i*Math.PI/9,r=1+.12*Math.sin(a*3+seed)+.07*Math.cos(a*5-seed);pts.push([x+Math.cos(a)*rx*r,y+Math.sin(a)*ry*r]);}
 c.moveTo((pts[17][0]+pts[0][0])/2,(pts[17][1]+pts[0][1])/2);
 for(let i=0;i<18;i++){const p=pts[i],q=pts[(i+1)%18];c.quadraticCurveTo(p[0],p[1],(p[0]+q[0])/2,(p[1]+q[1])/2);}c.closePath();
}
function outline(c,x,y,rx,ry,seed=0){c.beginPath();traceOutline(c,x,y,rx,ry,seed);}
// 1.3.221: 번짐과 샘터의 윤곽은 늘 같은 모양인데 매 장 곡선 스무 개를 다시 그었다(평소 화면 한 장의 호출 넷 중 하나).
// 모양을 한 번 만들어 두고(Path2D) 채우거나 오려 낼 때 그대로 쓴다. 그려지는 것은 같다. Path2D가 없으면 예전처럼 긋는다.
let reuse=true;
const PathType=()=>reuse&&typeof Path2D==='function'&&typeof Path2D.prototype?.quadraticCurveTo==='function'?Path2D:null;
const pathReuse=on=>{reuse=!!on;};       // 검수용: 끄면 예전처럼 매번 긋는다
const unitPaths=new Map(),basinPaths=new Map();
function kept(map,key,limit,make){
 let path=map.get(key);
 if(!path){path=make();map.set(key,path);if(map.size>limit)map.delete(map.keys().next().value);}
 return path;
}
function unitPath(seed){const P=PathType();return P?kept(unitPaths,seed,400,()=>{const path=new P();traceOutline(path,0,0,1,1,seed);return path;}):null;}
function wash(c,x,y,rx,ry,color,alpha,seed=0){
 if(alpha<=0)return;c.save();c.translate(x,y);c.scale(rx,ry);const shape=unitPath(seed);if(!shape)outline(c,0,0,1,1,seed);
 const g=c.createRadialGradient(-.12,-.12,0,0,0,1.18);g.addColorStop(0,`rgba(${color},${alpha})`);g.addColorStop(.45,`rgba(${color},${alpha*.62})`);g.addColorStop(.8,`rgba(${color},${alpha*.17})`);g.addColorStop(1,`rgba(${color},0)`);c.fillStyle=g;if(shape)c.fill(shape);else c.fill();c.restore();
}
function ground(c,p,x,y,size,wet){
 const seed={rock:1.1,moss:2.8,shade:4.2,crevice:5.6,litter:7.1}[p.id]||0;
 const base=y-size*.035;
 // A thin, warm wash stays inside the wet object’s immediate footprint.
 if(wet>.04)wash(c,x+size*.035,base,size*.27,size*.048,'125,111,85',wet*.10,seed);
 if(p.id==='shade'){
  // Two dappled leaf footprints, not a uniform disk around the plant.
  wash(c,x-size*.12,base-size*.06,size*.26,size*.105,'72,83,49',.12,seed);
  wash(c,x+size*.17,base-size*.015,size*.28,size*.11,'72,83,49',.10,seed+2);
  wash(c,x+size*.02,base,size*.095,size*.025,'66,61,39',.15,seed);
 }else{
  const spread=p.id==='litter'?.27:p.id==='moss'?.30:.245;
  wash(c,x,base,size*spread,size*.028,'94,84,66',.13,seed);
 }
}
// Match the exposed inner stone boundary in garden-dry.png (not an ellipse).
const rim=[[151,1127],[156,1110],[169,1100],[188,1095],[209,1093],[231,1093],[253,1097],[273,1103],[291,1111],[305,1118],[310,1126],[304,1138],[284,1145],[267,1151],[251,1157],[232,1152],[209,1151],[190,1153],[176,1156],[169,1143],[157,1132]];
function waterShape(amount){const a=clamp(amount),sx=.55+.45*Math.sqrt(a),sy=.35+.65*a;return {sx,sy,drop:(1-a)*12};}
function basin(c,x,y,amount=1){c.beginPath();traceBasin(c,x,y,amount);}
function traceBasin(c,x,y,amount){
 const {sx,sy,drop}=waterShape(amount);
 const points=rim.map(([u,v])=>[x+(230+(u-230)*sx-216.17778)*.3515625,y+(1134+(v-1134)*sy+drop-1119.25333)*.375]);
 const last=points.at(-1),first=points[0];c.moveTo((last[0]+first[0])/2,(last[1]+first[1])/2);for(let i=0;i<points.length;i++){const p=points[i],q=points[(i+1)%points.length];c.quadraticCurveTo(p[0],p[1],(p[0]+q[0])/2,(p[1]+q[1])/2);}c.closePath();
}
// 샘터 물의 윤곽으로 오려 낸다(basin(...) 다음 clip()과 같다).
function basinClip(c,x,y,amount=1){
 const P=PathType();
 if(!P){basin(c,x,y,amount);c.clip();return;}
 c.clip(kept(basinPaths,x+'|'+y+'|'+amount,48,()=>{const path=new P();traceBasin(path,x,y,amount);return path;}));
}
const hash=n=>{const v=Math.sin(n*127.1+311.7)*43758.5453;return v-Math.floor(v);};
function drops(s,w,h,t){const count=s.settings.reducedMotion?8:Math.round(28+s.weather.intensity*.5),wind=s.weather.wind;return Array.from({length:count},(_,i)=>{const speed=135+hash(i+2)*180,period=(h+40)/speed,cycle=Math.floor(t/period+hash(i+90)),age=((t/period+hash(i+90))%1+1)%1;return {x:(hash(i*19+cycle*137)*w+(wind-25)*age*.35+w)%w,y:age*(h+40)-20,len:5+hash(i+30)*12,slant:-1-wind*.08-hash(i+55)*3,alpha:.13+hash(i+71)*.32,width:.4+hash(i+23)*.6};});}
function rain(c,s,w,h,t,night){c.save();c.fillStyle='#859ba20d';c.fillRect(0,0,w,h);for(const d of drops(s,w,h,s.settings.reducedMotion?0:t)){const covered=s.patches.some(p=>['shade','shelter'].includes(p.id)&&Math.abs(d.x/w-p.x)<.10&&d.y/h>p.y-.10&&d.y/h<p.y+.02);const leafCovered=s.individuals.some(p=>p.active&&p.species==='neolbi'&&p.canopyProgress>=.95&&s.weather.wind<70&&(()=>{const N=typeof module==='object'?require('./neolbi.js'):globalThis.ForestNeolbi,g=N.geometry(p),x=d.x/w,y=d.y/h;return Math.abs(x-g.cx)<g.rx&&y>p.y-90*g.k/1.6&&y<g.cy+g.ry;})());if(covered||leafCovered)continue;c.strokeStyle=night?'#d4e5e7':'#8aabb2';c.globalAlpha=d.alpha;c.lineWidth=d.width;c.beginPath();c.moveTo(d.x,d.y);c.lineTo(d.x+d.slant,d.y+d.len);c.stroke();}c.restore();}
function glints(c,x,y,rx,ry,phase,alpha){
 c.lineCap='round';
 for(let i=0;i<3;i++){const yy=y+(i-1)*ry*.49,xx=x+Math.sin(i*4.1)*rx*.22,drift=Math.sin(phase*.65+i)*rx*.04;c.strokeStyle=`rgba(235,239,213,${alpha*(.6+.18*Math.sin(phase+i))})`;c.lineWidth=.45;c.beginPath();c.moveTo(xx-rx*.25+drift,yy);c.bezierCurveTo(xx-rx*.12,yy-ry*.09,xx+rx*.13,yy+ry*.08,xx+rx*.34+drift,yy-ry*.02);c.stroke();}
}
function rings(c,x,y,phase,rx=13,ry=4,alpha=.3){
 for(let i=0;i<2;i++){
  const age=(phase*.9+i*.5)%1,k=1-(1-age)**1.6;
  waveStroke(c,x,y,1+rx*k,.5+ry*k,.74-.28*age,alpha*(1-age),.12,phase*3.5+i*2);
 }
}
function spring(c,s,x,y,phase){
 const water=clamp(s.spring.water/(s.spring.capacity||60)),reduced=s.settings.reducedMotion,t=reduced?0:phase;
 const flowing=s.started&&s.mode==='game'&&!s.offline&&(s.spring.inflow||0)>0;
 if(water>0){
  c.save();basinClip(c,x,y,1);basinClip(c,x,y,water);
  // Translucent depth keeps the painted basin texture visible under the surface.
  const g=c.createLinearGradient(x,y-11,x+6,y+16);g.addColorStop(0,`rgba(60,91,77,${.43+.25*water})`);g.addColorStop(.32,`rgba(97,132,113,${.34+.25*water})`);g.addColorStop(.67,'rgba(140,163,136,.43)');g.addColorStop(1,'rgba(162,170,135,.28)');c.fillStyle=g;c.fillRect(x-40,y-18,80,38);
  c.globalAlpha=.25+.75*Math.sqrt(water);
  wash(c,x-9,y+4,23,6,'213,216,166',.18,2.3);
  if(!reduced){for(let i=0;i<5;i++){const yy=y-8+i*3.6;c.strokeStyle='rgba(198,221,193,.15)';c.lineWidth=1;c.beginPath();c.moveTo(x-32,yy);c.bezierCurveTo(x-15,yy+Math.sin(t*.8+i)*2,x+13,yy-Math.cos(t*.6+i)*1.5,x+32,yy);c.stroke();}}
  glints(c,x+2,y+1,25,9,t,.37);
  if(!reduced){
   if(flowing)rings(c,x-2,y+2+(1-water)*7,t,11,3.5,.36);
   const springId=s.spring.id??'spring';
   const drinking=s.individuals.some(p=>p.motion?.kind==='drink'&&p.target===springId&&p.motion.water>0&&!p.motion.springSnow);
   if(drinking)rings(c,x+12,y+5,t+1.3,7,2.3,.23);
   if(s.weather.kind==='rain')for(let i=0;i<2;i++)rings(c,x-12+i*20,y+1+i*2,t+i*.37,7,2.4,.22);
  }
  c.restore();
 }
 const snow=clamp((s.spring.snowWater||0)/36);
 if(snow>0){
  const drift=Math.sqrt(snow);
  c.save();basinClip(c,x,y,1);
  wash(c,x-15,y+7,6+12*drift,2+4*drift,'232,238,233',Math.min(1,drift*2),.7);
  wash(c,x+9,y+3,4+10*drift,2+3*drift,'242,245,235',Math.min(.93,drift*1.8),1.7);
  c.restore();
 }
 // Sparse droplets descend from the rear stone. Ripples at impact show the inflow.
 if(flowing&&!reduced){
  const strength=Math.min(1,(s.spring.inflow||0)/(10/60)),impact=y+2+(1-water)*7;
  c.save();c.fillStyle='#dbe9df';
  for(let i=0;i<(strength>.65?2:1);i++){
   const age=(t*(.86+.60*strength)+i*.43)%1;
   if(age<.23||age>.89)continue;
   const fall=((age-.23)/.66)**2;
   c.globalAlpha=(.32+.22*strength)*Math.sin(Math.PI*(age-.23)/.66);
   c.beginPath();c.ellipse(x-6+4*fall,y-19+(impact-y+19)*fall,.52,.85+fall*.52,0,0,Math.PI*2);c.fill();
  }
  c.restore();
 }
}
function puddle(c,p,x,y,size,phase,reduced,raining){
 if(!(p.W>.01))return;const amount=clamp(p.W/Math.max(1,p.pool)),rx=size*(.12+.12*amount),ry=size*(.035+.025*amount);
 c.save();outline(c,x+size*.13,y,rx,ry,3.8);c.clip();
 const g=c.createLinearGradient(x,y-ry,x,y+ry);g.addColorStop(0,'rgba(94,116,91,.07)');g.addColorStop(.7,'rgba(134,155,130,.12)');g.addColorStop(1,'rgba(170,178,143,.025)');c.fillStyle=g;c.fillRect(x-rx,y-ry*1.4,rx*3,ry*3);
 glints(c,x+size*.13,y,rx,ry,reduced?0:phase,.22);if(raining&&!reduced)rings(c,x+size*.13,y,phase,rx*.7,ry*.6,.22);c.restore();
}
const shadeSway=(t,wind)=>Math.sin(t*2.25)*(wind>=60?13:wind>=40?7:2)*Math.PI/180;
function rainPoolSize(pool,w){
 const r=pool.radius*w,level=Math.min(1,pool.amount/pool.cap);
 const stone=pool.style==='rock'||pool.style==='crevice';
 return {r,level,stone,wide:r*(.58+.82*level),high:r*(.22+.23*level)*(stone?1:.77)};
}
// Keep a soft damp rim after the last visible water. The pool's gameplay footprint
// and the water available to drink remain independent of these paint values.
function rainPoolPaint(pool,w,amountDrying){
 const {wide,high,level}=rainPoolSize(pool,w);
 const smooth=(lo,hi)=>{const k=Math.max(0,Math.min(1,(pool.amount-lo)/(hi-lo)));return k*k*(3-2*k);};
 const residual=smooth(.025,.16);
 const water=(1-amountDrying)*residual+amountDrying*smooth(.06,.30);
 const edge=(1-amountDrying)*residual+amountDrying*smooth(.025,.22);
 const scale=.62+.38*Math.sqrt(water);
 return {wide:wide*scale,high:high*scale,water,edge,level};
}
const RAIN_POOL_PAINT_MIN=.025;
// Fade individual crests before the hard clip at the water's edge.
// The puddle harmonics follow outline(), softened by its quadratic joins.
function waveShore(x,y,wide,high,seed){
 return (px,py)=>{
  const a=(px-x)/wide,b=(py-y)/high;
  let d=a*a+b*b;
  if(d<.32)return 1;
  if(seed!=null){
   const angle=Math.atan2(b,a);
   d/=(1+.10*Math.sin(3*angle+seed)+.05*Math.cos(5*angle-seed))**2;
  }
  const k=clamp((1-d)*1.85);
  return k*k*(3-2*k);
 };
}
function springShore(s){
 const {sx,sy,drop}=waterShape(s.level);
 return waveShore(s.cx+(s.flip?-1:1)*4.86*s.g,s.cy+(5.53+drop*.375)*s.g,27.6*sx*s.g,11.8*sy*s.g);
}
// Short tapered reflections ride a travelling crest. Each catches the light
// separately, so that even overlapping waves leave the underlying wash visible.
function waveStroke(c,x,y,r,ry,width,alpha,sway,phase=0,shore){
 if(alpha<=0||r<=0||ry<=0)return;
 c.save();
 const opacity=c.globalAlpha*alpha;
 const roll=Math.sin(phase),drift=Math.cos(phase*.73),tilt=sway*.38;
 function brush(angle,half,weight,light){
  half*=1.22;
  const u=Math.cos(angle),v=Math.sin(angle),a=Math.cos(half),b=Math.sin(half);
  const px=x+r*u,py=y+ry*(v+tilt*u);
  const fade=shore?shore(px,py):1;
  if(fade<.015)return;
  const glimmer=Math.sin(phase+angle*3);
  const broad=width*weight*(.44+.22*clamp(r/10))*(.76+.24*glimmer)*(.38+.62*fade);
  const dx=r*v*b,dy=ry*(u-tilt*v)*b;
  const ax=x+r*u*a,ay=y+ry*(v+tilt*u)*a;
  const bend=1/a+.049*glimmer;
  const mx=x+r*u*bend,my=y+ry*(v+tilt*u)*bend;
  const nx=u*broad*1.17,ny=v*broad;
  c.globalAlpha=opacity*fade*light;
  // A soft blue-green underside below the narrow moving sky reflection.
  if(weight>.8){
   c.fillStyle='#416f7351';c.beginPath();c.moveTo(ax+dx,ay-dy);
   c.quadraticCurveTo(mx-nx,my-ny,ax-dx,ay+dy);
   c.quadraticCurveTo(mx+nx*2.04,my+ny*2.04,ax+dx,ay-dy);c.fill();
  }
  c.fillStyle='#fafff3';c.beginPath();c.moveTo(ax+dx,ay-dy);
  c.quadraticCurveTo(mx+nx*.45,my+ny*.45,ax-dx,ay+dy);
  c.quadraticCurveTo(mx-nx*1.62,my-ny*1.62,ax+dx,ay-dy);c.fill();
 }
 brush(.48+.17*drift,.32+.08*roll,.89,.65);
 brush(1.46+.24*drift,.50+.10*roll,1.12,.98);
 brush(2.49+.13*roll,.40-.06*drift,.94,.76);
 brush(3.58-.14*drift,.33+.09*roll,.77,.62);
 brush(4.65-.18*drift,.51-.10*roll,.94,.73);
 brush(5.72+.15*roll,.29+.07*drift,.68,.55);
 c.restore();
}
// The short-lived sheet folds outwards, thins and collapses at the toes.
// Only the airborne part can rise above the shoreline.
function splashFan(c,x,y,side,t,k,seed){
 const age=t/.34;
 if(age<=0||age>=1)return;
 const rise=4*age*(1-age),lift=rise*(1.34-.78*age)*(.95+.18*hash(seed));
 c.save();c.translate(x,y);c.scale(side*k*(.56+.67*age),k*lift);
 c.transform(1,0,(.34-age)*.37,1,0,0);
 c.globalAlpha*=Math.min(1,rise*1.8)*(1-age*.56);
 const g=c.createLinearGradient(0,-7,0,1.3);
 g.addColorStop(0,'#f9fffa');g.addColorStop(.40,'#ceefecdc');
 g.addColorStop(.76,'#85bec4be');g.addColorStop(1,'#79a8a24d');
 c.beginPath();c.moveTo(-4,.2);
 c.bezierCurveTo(-1.8,-.33,-3,-2.4,-2.6,-3.2);
 c.bezierCurveTo(-2.2,-3.85,-1.1,-1.1,.12,-1.6);
 c.bezierCurveTo(1.42,-2.1,.48,-5,1.7,-5.23);
 c.bezierCurveTo(2.46,-5.4,2.1,-3.18,3.25,-3.27);
 c.bezierCurveTo(5.37,-3.51,5.68,-7.96,7.02,-7.66);
 c.bezierCurveTo(8.26,-7.32,5.14,-3.35,6.48,-3.28);
 c.bezierCurveTo(7.46,-3.24,10.55,-5.69,10.68,-4.92);
 c.bezierCurveTo(10.95,-3.87,7.62,-3.58,7.9,-1.72);
 c.quadraticCurveTo(8.14,-.35,11.25,.35);
 c.bezierCurveTo(6.66,1.66,-1,1.8,-4,.2);
 c.fillStyle=g;c.fill();
 c.strokeStyle='#f4ffff96';c.lineWidth=.29;c.stroke();
 c.fillStyle='#ffffffd9';c.beginPath();
 c.moveTo(.1,.08);c.quadraticCurveTo(3.3,-.2,6.39,-5.95);
 c.quadraticCurveTo(4.41,-.25,.1,.08);
 c.moveTo(4,.13);c.quadraticCurveTo(6.45,-1.98,8.42,-2.91);
 c.quadraticCurveTo(6.02,-1.19,4,.13);c.fill();
 c.restore();
}
// Release time, horizontal throw, depth on the surface, time in flight, radius.
// One trajectory determines both the last visible bead and its landing ripple.
const sprayPaths=[
 [0,18,1.3,.44,1.23],[.025,10,-.9,.50,.84],[.055,15,-.55,.31,.77],
 [.012,5,2.8,.30,.74],[.066,15,2.45,.37,.52],[.04,22,.8,.48,.48],
 [.02,-5,1.7,.26,.64],[.095,11,-2.2,.28,.43]
];
function bead(c,x,y,r,tilt,stretch){
 c.save();c.translate(x,y);c.rotate(tilt);c.scale(r,r*stretch);
 c.fillStyle='#539397a4';c.beginPath();c.ellipse(0,0,.94,1,0,0,Math.PI*2);c.fill();
 c.fillStyle='#cdecebbe';c.beginPath();c.ellipse(-.05,-.15,.79,.85,0,0,Math.PI*2);c.fill();
 // Keep the reflection of the sky on the lit side as a drop turns.
 const dx=-.52*Math.cos(tilt-.87),dy=.52*Math.sin(tilt-.87);
 c.fillStyle='#fffff8';c.beginPath();c.ellipse(dx,dy,.32,.31,0,0,Math.PI*2);c.fill();
 c.restore();
}
function splashBeat(c,at,side,t,volume,spread,reach,seed,passing,front,shore){
 const {x,y}=at;
 const u=t/1.28,decay=(1-u)**2;
 if(!front){
  const phase=seed+u*6.3;
  const r=spread*(2.1+25*(1-(1-u)**1.63)),ry=r*(.32+.023*Math.sin(phase));
  const sway=.16*Math.sin(phase*.78);
  wash(c,x,y,r*1.08,ry*1.45,'45,108,109',.38*decay,seed);
  // Small slivers of reflected sky trail the leading edge.
  c.save();c.fillStyle='#e7faf1';
  for(let j=0;j<3;j++){
   const angle=phase+j*2.4;
   const px=x+r*((j-1)*.49+.11*Math.sin(angle));
   const py=y+ry*(j===1?-.58:.62)+ry*.14*Math.cos(angle);
   const span=(.09*r+.82)*(.9+.38*Math.cos(angle*.85));
   c.beginPath();c.moveTo(px-span,py);
   c.quadraticCurveTo(px-.23,py-.27,px+span,py+.05);
   c.quadraticCurveTo(px+.18,py+.30,px-span,py);
   c.save();c.globalAlpha*=.52*(1-u)*(shore?shore(px,py):1);c.fill();c.restore();
  }
  c.restore();
  waveStroke(c,x,y,r,ry,.52+.48*decay,.96*(1-u),sway,phase,shore);
  // The slower wake starts at the foot and falls further behind as it spreads.
  if(t>.135){
   const v=(t-.135)/1.145,inner=spread*(1.8+16*(1-(1-v)**1.48));
   waveStroke(c,x+side*v,y+.22,inner,inner*.31,.44+.29*(1-v),
    .76*(1-v)*Math.min(1,v*9),-sway,phase+2.73,shore);
  }
  if(t<.19){
   c.save();c.globalAlpha*=.76*(1-t/.19);
   c.fillStyle='#e9ffff';c.beginPath();c.ellipse(x,y,2.6+18*t,.85,0,0,Math.PI*2);c.fill();c.restore();
  }
 }else if(!passing)splashFan(c,x,y,side,t,volume,seed);
 if(t>1.04||front&&t>.64)return;
 const count=passing?3:sprayPaths.length;
 for(let i=0;i<count;i++){
  const [delay,dx,dy,seconds,radius]=sprayPaths[i];
  const age=t-delay;
  if(age<0)continue;
  const flight=seconds*Math.sqrt(volume)*(.94+.14*hash(seed+i));
  const stride=radius>=.7?reach:volume*1.07;
  const travel=dx*stride*(.88+.18*hash(seed+i+24)),z=dy*volume;
  if(age>=flight){
   if(front||radius<.7)continue;
   const v=(age-flight)/.46;
   if(v<1){
    const r=(.94+5.8*v)*volume;
    waveStroke(c,x+side*travel,y+z,r,r*.33,.51,.83*(1-v),.06*side,seed+i*2.3+v*4,shore);
   }
   continue;
  }
  const v=age/flight,px=x+side*(travel*v+1.8*volume*(1-v)),py=y+z*v;
  const altitude=205*age*(flight-age);
  if(front){
   if(age===0)continue;
   const lean=Math.atan2(side*travel/flight,205*(flight-2*age));
   bead(c,px,py-altitude,radius*volume*.95*Math.min(1,age/.045),lean,1.02+.48*Math.abs(1-2*v));
  }else if(radius>.7){
   c.save();c.globalAlpha*=.32*(1-.6*v);c.fillStyle='#e5fbf9';c.beginPath();
   c.ellipse(px,py+altitude*.34,radius*1.17,radius*.55,0,0,Math.PI*2);c.fill();c.restore();
  }
 }
}
return {bead,splashBeat,waveStroke,waveShore,springShore,outline,wash,ground,basin,basinClip,pathType:PathType,pathReuse,spring,puddle,rain,drops,rainPoolSize,rainPoolPaint,RAIN_POOL_PAINT_MIN,shadeSway};
});
