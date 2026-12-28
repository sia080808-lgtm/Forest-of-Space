// Short-lived responses to actual weather, visits and foot contacts. Nothing
// in this module is written to a friend, the water ledger or a saved world.
(function(root,build){
 if(typeof module==='object')module.exports=build(require('./engine.js'),require('./surfaces.js'),require('./weather-care.js'));
 else root.ForestFriendNature=build(root.Forest,root.ForestSurfaces,root.ForestWeatherCare);
})(globalThis,function(F,S,Weather){
'use strict';
const unit=n=>Math.max(0,Math.min(1,n));
const ease=n=>{const v=unit(n);return v*v*(3-2*v);};
const mix=(a,b,t)=>a+(b-a)*t;
const quiet=(scene,s)=>s.mode!=='game'||s.settings.reducedMotion||s.offline||scene.editing||scene.inspector||scene.streamPreview?.active||s.previewTime;
const identity=s=>s.deviceId+':'+s.createdAt+':'+s.layoutRevision;
const PRINT_SECONDS=5.8;

function wetContact(scene,s,p,time,pool,spring){
 if(quiet(scene,s)||scene.paused||(!pool&&!spring)||spring?.frozen)return;
 const key=identity(s);
 if(scene.wetSteps?.key!==key)scene.wetSteps={key,time,feet:new Map(),marks:[]};
 // Several frames can show the same beat. Only a later beat rewets the feet.
 const previous=scene.wetSteps.feet.get(p.id);
 if(previous&&time<=previous.since+1e-6)return;
 // Ground paints underneath the entire stone rim. Start counting only
 // outside the spring-art silhouette, including enlarged and mirrored basins.
 const shore=spring?{x:spring.cx+(spring.flip?7:-7)*spring.g,y:spring.cy,
  rx:66*spring.g,ry:40*spring.g}:null;
 scene.wetSteps.feet.set(p.id,{since:time,until:time+10,pool,shore,used:0,step:-1});
}
function dryGround(scene,s,p,q,state){
 const {w,h}=scene,x=q.x*w,y=q.y*h,W=F.World;
 if(state.shore){
  const a=state.shore;
  if(((x-a.x)/(a.rx+2))**2+((y-a.y)/(a.ry+2))**2<1)return false;
 }
 if(state.pool){
  const {wide,high}=S.rainPoolSize(state.pool,w),m=state.pool.point;
  if(((x-m.x*w)/(wide*1.12+2))**2+((y-m.y*h)/(high*1.12+2))**2<1)return false;
 }
 return !W.inWater(s,q)&&!W.onIce(s,q)&&!W.inStream(s,q)&&!scene.onRock(q)&&
  (!scene.groundSnowLayer||scene.snowPrintOpacity(q)<.12)&&F.Space.walkable(s,q,p.id);
}
// Sample the route at the same instants on slow and fast screens. Marks sit
// alternately either side of the tangent, even on a vertical or curved walk.
function wetWalk(scene,s,p,fraction){
 const trail=scene.wetSteps,feet=trail?.feet.get(p.id);
 if(!feet||scene.paused||quiet(scene,s))return;
 const motion=p.motion;
 if(!p.active||p.mounted||scene.carry?.id===p.id||
  p.stroll?.board||p.stroll?.perch||p.stroll?.ice||p.stroll?.shelf||F.Shelter.inside(s,p)){
  trail.feet.delete(p.id);return;
 }
 // The final contact can fall between the last frame and the next tick.
 if(feet.pending&&feet.pending.tick!==s.worldTick){
  if(feet.pending.tick===s.worldTick-1)wetRoute(scene,s,p,feet,feet.pending,1);
  feet.pending=null;
  if(!trail.feet.has(p.id))return;
 }
 if(s.worldTick>feet.until){trail.feet.delete(p.id);return;}
 if(motion?.tick!==s.worldTick||!motion.distance||motion.path?.length<2||
    !['walk','slow','run','hurry','step','avoid'].includes(motion.kind))return;
 wetRoute(scene,s,p,feet,motion,fraction);
}
function wetRoute(scene,s,p,feet,motion,fraction){
 const {tick}=motion,trail=scene.wetSteps;
 const n=motion.kind==='run'?4:2,duration=motion.duration||1;
 feet.pending=fraction<duration*(n-.5)/n?motion:null;
 for(let i=0;i<n;i++){
  const at=duration*(i+.5)/n,id=tick*4+i;
  if(id<=feet.step||at>fraction)continue;
  if(tick+at>feet.until){trail.feet.delete(p.id);break;}
  feet.step=id;
  if(tick+at<feet.since)continue;
  const {pos,travel}=scene.motionPlacement({worldTick:tick},{motion},at);
  if(!travel)continue;
  const dx=travel.dx*scene.w,dy=travel.dy*scene.h,len=Math.hypot(dx,dy);
  if(!len)continue;
  const k=Math.min(1.38,Math.max(.82,scene.petSize(p)/39)),side=feet.used%2?1:-1;
  const q={x:pos.x-2.8*k*side*dy/len/scene.w,y:pos.y+(1+2.8*k*side*dx/len)/scene.h};
  if(!dryGround(scene,s,p,q,feet)||feet.last&&F.Space.distance(q,feet.last)*scene.w<4*k)continue;
  feet.last=q;
  trail.marks.push({...q,at:tick+at,angle:Math.atan2(dy,dx),strength:1-.127*feet.used,k,side});
  if(trail.marks.length>48)trail.marks.shift();
  if(++feet.used===5){trail.feet.delete(p.id);break;}
 }
}
function wetGround(scene,s,time){
 const trail=scene.wetSteps;
 if(!trail)return;
 if(quiet(scene,s)||trail.key!==identity(s)||time<trail.time||time-trail.time>10){
  scene.wetSteps=null;return;
 }
 trail.time=time;
 // Let wetWalk process any valid steps in this tick before expiring the feet.
 for(const [id,f] of trail.feet)if(f.until<s.worldTick&&f.pending?.tick!==s.worldTick-1||scene.carry?.id===id)trail.feet.delete(id);
 while(trail.marks.length&&time-trail.marks[0].at>=PRINT_SECONDS)trail.marks.shift();
 if(!trail.marks.length&&!trail.feet.size){scene.wetSteps=null;return;}
 const c=scene.ctx;
 for(const q of trail.marks){
  const age=time-q.at,left=unit(1-age/PRINT_SECONDS);
  if(age<0||!left)continue;
  const k=q.k*(.76+.24*left),arrival=ease(age/.15);
  c.save();c.translate(q.x*scene.w,q.y*scene.h);
  c.globalAlpha*=q.strength*left**1.4;
  c.save();c.rotate(q.angle);c.scale(k,k);
  S.wash(c,0,0,4.8,2.8,'73,102,99',.33,q.side);
  S.wash(c,.1,0,3.06,1.73,'64,87,84',.55,q.side);
  S.wash(c,-3.9,1.7*q.side,1.1,.77,'71,111,109',.66*arrival,1);
  c.restore();
  if(age<.85){
   c.globalAlpha*=1-ease(age/.85);c.fillStyle='#f8ffff';
   c.beginPath();c.ellipse(-.68*k,-.37*k,1.35*k,.32*k,-.14,0,2*Math.PI);c.fill();
   if(age<.15)S.bead(c,-2.8*q.side,-4.2*(1-arrival),.74*k,.1*q.side,1.32);
  }
  c.restore();
 }
}
// Crown, collecting hollow, curved edge and low tip in the unmirrored
// 1254-unit rig, relative to the feet. Neolbi paints its own wet canopy.
const leaves={
 ridley:[.158,-.598, .022,-.48, -.37,-.40, -.25,-.162],
 bonbon:[.08,-.67, -.01,-.404, -.22,-.40, -.18,-.20],
 bosong:[.095,-.81, .054,-.46, -.18,-.34, -.15,-.24],
 jureong:[-.04,-.65, -.13,-.39, -.37,-.42, -.38,-.065],
 duri:[-.05,-.93, .16,-.72, .38,-.68, .42,-.42],
 superbum:[-.12,-1.29, .03,-.864, .34,-.85, .47,-.626],
 maria:[-.07,-.85, -.03,-.52, -.34,-.38, -.36,-.095],
 dico:[-.05,-.67, -.04,-.27, -.14,-.28, -.22,-.14],
 madi:[.19,-.79, -.13,-.47, -.56,-.37, -.49,-.10],
 neolbi:[.08,-.985]
};
// Project the rig back into world coordinates. Released beads stay detached
// when a friend walks away, even if the camera pans or zooms.
function leafPoint(c,world,x,y){
 const m=c.getTransform(),d=world.a*world.d-world.b*world.c;
 if(Math.abs(d)<1e-9)return null;
 const dx=m.a*x+m.c*y+m.e-world.e,dy=m.b*x+m.d*y+m.f-world.f;
 return {x:(world.d*dx-world.c*dy)/d,y:(world.a*dy-world.b*dx)/d};
}
function leafSpace(c,rig,sit){
 c.translate(627,1065.9);c.scale(1254,1254);
 c.translate(.01,-.30+(sit||0)*.056);
 c.rotate((rig.leafTilt||0)+(rig.restBlend||0)*.04);c.translate(-.01,.30);
}
function dripPose(species,t,moving){
 const [,,x,y,cx,cy,tx,ty]=leaves[species];
 const roll=ease((t-1.44)/.82),u=roll+(moving?.09:0)*Math.sin(Math.PI*roll);
 const arc=(a,b,d)=>mix(mix(a,b,u),mix(b,d,u),u);
 return {x:arc(x,cx,tx),y:arc(y,cy,ty)+.014*ease((t-2.23)/.23),
  radius:.013+.020*ease(t/1.65),stretch:.87+.63*ease((t-2.19)/.29)};
}
function rainBeads(scene,s,p,world,v,rig,sit,moving,size){
 const c=scene.ctx,leaf=leaves[p.species];
 if(!leaf||leaf.length<8||rig.snow>.02||scene.inspector||scene.editing)return;
 const rain=F.Environment.precipitation(s,'rain');
 // A roof test includes trees and benches. Reuse it between simulation ticks.
 const raining=!quiet(scene,s)&&rain>.025;
 if(raining&&(v.rainTick!==s.worldTick||v.rainLayout!==s.layoutRevision||v.rainOwner!==s.deviceId)){
  v.rainTick=s.worldTick;v.rainLayout=s.layoutRevision;v.rainOwner=s.deviceId;
  v.exposed=Weather.rainCover(s,p)<.75;
 }
 const live=raining&&v.exposed;
 const time=scene.phase+rig.seed,cycle=Math.floor(time/2.86),t=live?time-cycle*2.86:.82;
 const alpha=unit(p.wetFilm*6)*(live?1:.56);
 const bead=dripPose(p.species,t,moving);
 c.save();leafSpace(c,rig,sit);
 c.globalAlpha*=alpha;
 S.bead(c,leaf[2]-.054,leaf[3]+.033,.011+.004*ease(t/2),-.4,1.1);
 if(t<2.48){
  S.bead(c,bead.x,bead.y,bead.radius,0,bead.stretch);
  v.drop=null;
 }else{
  if(v.drop?.cycle!==cycle){
   const point=leafPoint(c,world,bead.x,bead.y);
   v.drop=point&&{...point,cycle};
  }
  if(v.drop){
   const u=(t-2.48)/.38;
   c.setTransform(world);c.globalAlpha*=1-ease((u-.62)/.38);
   S.bead(c,v.drop.x+size*leaf[6]*.18*u,v.drop.y+size*(.05*u+.51*u*u),
    size*.029,0,1.43-.46*u);
  }
 }
 c.restore();
}

// One existing flower visitor can take a short detour. Hold its choice until
// it is back at the same flower, including a departure interrupted by a walk.
function available(scene,s,p,q){
 const m=p.motion;
 return leaves[p.species]&&p.active&&!p.mounted&&!p.canopy&&!p.objectTask&&!p.skill&&!p.skillHold&&
  !p.drinkCycle&&!p.shelterRequest&&!p.carriedLeaf&&!p.wetRecovery&&!p.leafRecovery&&
  !m?.distance&&!m?.firstLife&&!m?.hangout&&!m?.rainPair&&!m?.rainSip&&
  scene.carry?.id!==p.id&&!p.stroll?.perch&&!p.stroll?.board&&!p.stroll?.shelf&&
  ['idle','rest','photo','moss'].includes(m?.kind??'idle')&&!F.Shelter.inside(s,p)&&
  !F.World.inWater(s,p)&&F.Space.distance(p,q)<.15;
}
function pathVisit(scene,s,visit,t,base){
 if(quiet(scene,s)||!scene.assets.meadowButterfly||scene.pathWing||t<4.35||t>=12)return false;
 const q=visit.site,key=identity(s)+':'+q.seed+':'+(s.worldTick-visit.age);
 let flight=scene.flowerFlight;
 // Another flower may be visited first in the draw order on the next tick.
 if(flight&&flight.key!==key)return false;
 if(!flight){
  if(t>6||scene.carry)return false;
  const host=s.individuals.filter(p=>available(scene,s,p,q))
   .sort((a,b)=>F.Space.distance(a,q)-F.Space.distance(b,q))[0];
  if(!host)return false;
  scene.flowerFlight=flight={key,id:host.id,side:Math.sign(q.x-host.x)||1,start:t};
 }
 const p=s.individuals.find(p=>p.id===flight.id);
 if(!p||!available(scene,s,p,q))flight.leave??=t;
 const end=Math.min(12,(flight.leave??12)+1);
 if(t>=end)return false;
 const at=flight.leave??t;
 const u=ease((at-flight.start)/2.16)*(1-ease((at-9.06)/2.94))*(1-ease(t-at));
 const look=flight.leave==null?{kind:'flower-guest',side:flight.side,lift:u,
  amount:ease((t-flight.start)/.49)*ease((end-t)/.65)}:null;
 scene.pathWing={flight,look,t,u,base};
 return true;
}
function perchPoint(wing,c,world,rig,sit){
 const [x,y]=leaves[rig.species];
 c.save();leafSpace(c,rig,sit);
 wing.flight.tip=leafPoint(c,world,x,y);
 c.restore();
}
function visitPose(wing,w,h){
 const {base,t,u,flight:{tip,side,leave}}=wing;
 if(!tip||u<=0)return base;
 const air=u===1?0:Math.sin(Math.PI*u),returning=(leave??t)>=9.06;
 const x=mix(base.x,tip.x/w,u)+air*side*(.01*Math.cos(t*4)+(returning?-.014:.009));
 const y=mix(base.y,(tip.y-3.4)/h,u)-air*(.033+.007*Math.sin(t*6));
 return {...base,x,y,air,depth:mix(base.depth,tip.y/h+.04,u),
  fold:mix(base.fold,.41+.13*Math.cos(t*4.1),u)+air*.32*Math.sin(t*32),
  tilt:mix(base.tilt,(base.face??1)*side*.19,u)+(base.face??1)*side*air*(returning?.6:-.5)};
}
function paintVisit(scene,art){
 if(scene.pathWing)art.paint(scene.ctx,visitPose(scene.pathWing,scene.w,scene.h),scene.w,scene.h,scene.assets.meadowButterfly);
}

// Follow the two real, already scheduled foot taps. An approaching guest or
// a passer-by is not a target. Never reserve another turn or spend water.
const CROSSING=.385;
function exchange(scene,s,rain,time,gesture,contact){
 if(!rain?.paired||rain.passing||!rain.pool||rain.started==null||scene.carry||scene.editing||
    scene.streamPreview?.active||s.settings.reducedMotion||s.offline||s.previewTime||
    scene.inspector&&!scene.inspector.momentFrame)return null;
 const {pet,companion,replyAt}=rain;
 if(!pet?.active||!companion?.active||pet.mounted||companion.mounted||
    pet.motion?.distance||companion.motion?.distance||F.Space.distance(pet,companion)>.245)return null;
 const known=F.Objects.affinityTotal(s,pet,companion)>=F.Objects.AFFINITY.familiar;
 const reply=known&&replyAt!=null&&time>=replyAt+gesture(companion).tap;
 const from=reply?companion:pet,to=reply?pet:companion;
 const age=time-(reply?replyAt:rain.started)-gesture(from).tap;
 if(age<0||age>CROSSING+.52)return null;
 const side=Math.sign(to.x-from.x),bank=reply?rain.replySide:rain.leadBank;
 if(!side||bank!==-side)return null;
 const start=contact(from,scene.petSize(from),side,rain.pool,bank,scene.w,scene.h,false,null);
 const size=scene.petSize(to),end={x:to.x*scene.w-side*size*.154,y:to.y*scene.h-size*.286};
 const dt=age-CROSSING;
 const hit=dt<0?null:{id:to.id,side,blink:dt<.14,
  amount:ease(dt/.096)*(1-ease((dt-.10)/.42))*(known?1:.65)};
 return {start,end,side,age,hit,known,reply};
}
const spray=[[0,0,1.11,0],[.042,3,.78,-2.4],[.062,-3,.62,1.8],[.102,-1,.56,3.6],[.12,2.5,.42,1]];
function paintSpray(c,{start,end,age,side,known}){
 const rise=Math.min(12,5+Math.abs(end.x-start.x)*.24);
 for(let i=0;i<(known?spray.length:2);i++){
  const [delay,lift,r,offset]=spray[i],u=(age-delay)/CROSSING;
  if(u<0||u>1.52)continue;
  const x=end.x+offset*side,y=end.y+offset*.64;
  c.save();
  if(u<1){
   const arc=4*u*(1-u),slope=y-start.y-4*(rise+lift)*(1-2*u);
   const tilt=Math.atan2(x-start.x,-slope);
   c.globalAlpha*=ease(u/.12);
   S.bead(c,mix(start.x,x,u),mix(start.y,y,u)-(rise+lift)*arc,r,tilt,1.38-.32*arc);
  }else{
   const a=(u-1)/.52;
   c.globalAlpha*=1-ease(a);
   S.bead(c,x+side*(4+offset)*a,y-(5+lift)*a+9*a*a,r*.85,0,1.1);
   if(i===0)S.bead(c,x-side*5*a,y-8*a+10*a*a,.62,-.4,1.2);
  }
  c.restore();
 }
}

return {wetContact,wetWalk,wetGround,rainBeads,dripPose,pathVisit,perchPoint,paintVisit,visitPose,exchange,paintSpray};
});
