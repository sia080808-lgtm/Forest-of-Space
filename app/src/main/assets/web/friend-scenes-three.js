// Small reactions follow the existing visit, skill and swim clocks. No timers or save state.
(function(root,factory){
 const api=factory();
 if(typeof module==='object')module.exports=api;else root.ForestFriendScenesThree=api;
})(globalThis,function(){
'use strict';
const clamp=t=>Math.min(1,Math.max(0,t));
function ease(t){t=clamp(t);return t*t*(3-2*t);}
const pulse=(t,a,b,c,d)=>ease((t-a)/(b-a))*(1-ease((t-c)/(d-c)));
const time=(sc,s)=>s.worldTick+clamp(sc.phase-(sc.tickAt??sc.phase));
const live=(sc,s)=>s.mode==='game'&&!s.settings.reducedMotion&&!sc.paused&&!sc.inspector&&!sc.editing&&!sc.camera?.overview;
function mark(sc,s,p,point,episode,age){
 if(s.worldTick>(sc.silentTick??-1)&&age>=0&&age<.23)sc.onMarker?.('gesture:'+p.id+':'+p.species+':'+episode,'friendGesture',undefined,
  {position:{x:point.x,y:point.y},level:.68,gesture:p.species});
}
// Effects at a hand, the stone and the swimmer all use local art units.
function droplets(c,t,rise,spread,count){
 if(t<0||t>1.16)return;
 c.save();
 for(let i=0;i<count;i++){
  const u=t-(i%3)*.08;
  if(u<0||u>=1)continue;
  const side=i%2?-1:1,arc=4*u*(1-u);
  const x=side*spread*(.45+.55*i/count)*u,y=-rise*(1-.17*(i%3))*arc;
  c.fillStyle='rgba(118,169,169,.72)';
  c.beginPath();c.ellipse(x,y,.72,.94+.53*arc,side*.37,0,7);c.fill();
  c.fillStyle='#f0f8eb';c.beginPath();c.arc(x-.17,y-.32,.44,0,7);c.fill();
 }
 c.restore();
}
function local(c,paint){
 c.save();c.translate(627,1065.9);c.scale(1254/48,1254/48);paint(c);c.restore();
}
function lean(c,angle){
 c.translate(627,1065.9);c.rotate(angle);c.translate(-627,-1065.9);
}

// 엘레판 opens the painted canopy only within reach of the actual bank visitor.
// A functional social canopy retains its own orientation and foreground pass.
function shelter(sc,s,p,pos,opt,mirror,growth){
 const bird=sc.bankVisitor;
 if(!bird||opt.clip||p.canopyClosing||bird.bathing||bird.castShadow===false||bird.lift>10||bird.alpha<.4)return;
 const x=(bird.x-pos.x)*sc.w*mirror/growth,y=(bird.y-pos.y)*sc.h/growth;
 if(Math.abs(x)<17||Math.abs(x)>49||y< -5||y>20||x<0&&opt.deferFront)return;
 const age=time(sc,s)-sc.bankArrival,open=pulse(age,.56,1.97,6.33,7.39);
 if(!open)return;
 if(x<0){
  sc.ctx.translate(627,0);sc.ctx.scale(-1,1);sc.ctx.translate(-627,0);
 }
 opt.canopy=Math.max(opt.canopy||0,open);
 opt.expression=age<1.76?'focused':age<2.31?'sleepy':'happy';
 opt.itch=false;opt.vigor=null;
 const amount=open*ease((49-Math.abs(x))/5);
 local(sc.ctx,c=>{
  // Thin overlapping ink washes under the toes. No offscreen bitmap or blur.
  c.fillStyle='#5b6440';
  for(let i=0;i<3;i++){
   c.save();c.globalAlpha*=amount*.09;
   c.beginPath();c.ellipse(Math.abs(x),y+.7,12+i*3,3.4+i*1.25,-.04,0,7);c.fill();c.restore();
  }
 });
 mark(sc,s,p,pos,sc.bankArrival,age-1.81);
}

// 베이치 bends over the edge of its new puddle, taps it, then raises both arms.
function puddle(sc,s,p,pos,opt,mirror,growth){
 const now=time(sc,s);
 const water=s.skills?.puddles?.find(q=>q.by===p.id&&q.W>0&&now>=q.born&&now-q.born<1);
 if(!water)return;
 const dx=(water.x-pos.x)*sc.w*mirror/growth,dy=(water.y-pos.y)*sc.h/growth;
 if(Math.abs(dx)>16||Math.abs(dy)>5)return;
 // Dig only guarantees one idle tick before the owner may leave.
 const age=Math.min(2,(now-water.born)*2),side=Math.sign(dx)||-1;
 const bend=pulse(age,0,.55,.69,1.04),open=pulse(age,.74,1.18,1.57,1.99);
 opt.hands=[-1,1].map(sign=>{
  const reach=side===sign?bend:0;
  const angle=1.2-1.83*open-(side===sign?.06:.53)*bend,length=7.1+2.75*reach+1.15*open;
  return {x:sign*(4.34+length*Math.cos(angle)),y:-11+length*Math.sin(angle)};
 });
 opt.expression=age<.53?'focused':age<.76?'surprised':'happy';
 opt.vigor=null;opt.itch=false;opt.leafTilt=-side*(.08*bend+.10*open);
 local(sc.ctx,c=>{
  c.translate(side*8.6,-.15);
  const u=(age-.54)/.83;
  if(u>=0&&u<1){
   c.strokeStyle='rgba(229,248,236,'+(.94*(1-u))+')';c.lineWidth=.64;
   c.beginPath();c.ellipse(0,0,1.2+u*6,.51+u*2.6,0,0,7);c.stroke();
   droplets(c,u*1.74,6.7,5.2,4);
  }
 });
 lean(sc.ctx,side*(.225*bend-.035*open));
 mark(sc,s,p,water,water.id,age-.54);
}

// 코로나 has no arms. Draw the traveller inside the real frond transform so the
// tip keeps hold of the leaf even during the original side-to-side rake stroke.
function catchLeaf(sc,s,p,pos,opt){
 const t=p.skill;
 if(t?.brook)return; // The stone interaction owns the gaze and the fronds.
 const raking=t?.k==='rake' &&t.phase==='rake';
 if(!raking&&(opt.kind!=='idle'||p.skill||s.weather.wind<4||sc.cal().id!=='autumn'))return;
 const now=time(sc,s),start=raking?t.at:Math.floor((now+opt.seed)/31)*31-opt.seed;
 const age=now-start;
 if(age<0||age>=2)return;
 const art=sc.assets['prop_maple-1']||sc.assets['prop_ginkgo-1'];
 if(!art)return;
 const fall=ease(age/.91),fold=ease((age-.92)/.68),lift=pulse(age,.82,1.38,1.63,2);
 opt.leafTilt=.145*lift-.073*pulse(age,.46,.78,.89,1.10);
 opt.itch=false;opt.vigor=null;opt.expression=age<.88?'focused':age<1.19?'sleepy':'happy';
 opt.windLeaf=c=>{
  const width=10.5,height=width*art.height/art.width;
  c.save();c.translate(-25-14*(1-fall)+5*Math.sin(2*Math.PI*fall)+6*fold,-4.5-37*(1-fall)-1.8*fold);
  c.rotate(-.47+1.28*Math.sin(2*Math.PI*fall)-.57*fold);
  c.globalAlpha*=pulse(age,0,.13,1.57,2);
  c.drawImage(art,-width*.5,-height*.5,width,height);c.restore();
 };
 mark(sc,s,p,pos,start,age-.92);
}

// 윌링키 closes the two sides in turn before the existing pickup crossfade.
function wrap(c,closed,open,x,y,width,height,amount){
 const left=ease(amount/.68),right=ease((amount-.31)/.69);
 c.save();c.translate(x,y+1);
 c.save();c.globalAlpha*=ease(amount/.4);
 c.drawImage(closed,-width*.5,-height,width,height);c.restore();
 for(const sign of [-1,1]){
  const u=sign<0?left:right;
  if(u===1)continue;
  const half=open.width*.5;
  c.save();c.scale(sign,1);c.rotate(-u*.31);c.scale(1-u,1);
  if(sign<0){c.translate(width*.5,0);c.scale(-1,1);}
  c.drawImage(open,sign<0?0:half,0,half,open.height,0,-height,width*.5,height);
  c.restore();
 }
 c.restore();
}
function lunch(sc,s,p,pos,opt){
 const b=opt.bundle,q=b.progress;
 b.cheer=pulse(q,.65,.84,.89,1);
 opt.expression=q<.67?'focused':q<.73?'surprised':'happy';
 opt.itch=false;opt.vigor=null;
 mark(sc,s,p,pos,p.motion.bundle.at,time(sc,s)-p.motion.bundle.at-1.51);
}

// 마리아 pushes off during the first entry, ahead of the existing two water taps.
// Keep the swimmer's lane, waterline clip, and trailing companion unchanged.
function swim(sc,s,p,pose){
 const trip=s.world?.lake?.swim;
 if(p.species!=='maria'||pose.i!==0||trip?.ids?.[0]!==p.id||trip.started==null||trip.ids.length<2||!live(sc,s))return;
 const now=time(sc,s),age=now-trip.started-1-trip.lanes[0].delay;
 if(age<0||age>2.7)return;
 const t=clamp((age-.1)/.68);
 const other=pose.glance&&globalThis.ForestShoreSwim?.pose(s,trip.ids[1],now-s.worldTick);
 return {jump:4*t*(1-t),face:other&&Math.abs(other.x-pose.x)>.005?Math.sign(other.x-pose.x):pose.face};
}
function splash(sc,s,p,pose,size){
 const first=pose.entrySplashes?.find(q=>q.beat===0);
 if(!first)return;
 const {point,age,key}=first,c=sc.ctx;
 c.save();c.translate(point.x*sc.w,point.y*sc.h);c.scale(size/48,size/48);
 for(const side of [-1,1]){
  c.save();c.translate(side*14,0);droplets(c,age/.59,12,10,4);c.restore();
 }
 c.restore();
 mark(sc,s,p,point,key,age);
}

// 마디's stone already rolls to its exact landing spot. Heat wavers there and
// the recipient relaxes only after actually reaching one of its seats.
function steam(sc,s,stone,x,y,age){
 if(age<0||age>2.6||!live(sc,s))return;
 const c=sc.ctx;
 c.save();c.translate(x,y);c.scale(stone.scale,stone.scale);
 c.lineCap='round';c.lineWidth=.89;
 for(let i=0;i<3;i++){
  const t=(age-i*.28)/1.9;
  if(t<0||t>1)continue;
  const u=(i-1)*3,v=-6-10*t,drift=1.7*Math.sin(t*6+i);
  c.strokeStyle='rgba(244,179,103,'+(.84*Math.sin(Math.PI*t))+')';
  c.beginPath();c.moveTo(u,v);c.bezierCurveTo(u+drift,v-2,u-drift,v-3,u,v-5);c.stroke();
 }
 c.restore();
}
function react(sc,s,p,pos,opt,mirror,growth,stoneBask,swimming){
 if(!live(sc,s)||p.mounted||p.shelter?.facilityId&&!opt.bundle||p.stroll?.perch||p.stroll?.shelf)return;
 if(stoneBask&&p.warmVisit){
  const stone=s.skills?.stones?.find(q=>q.id===p.warmVisit.stone);
  if(stone){
   const age=time(sc,s)-stone.born;
   if(age>.65&&age<6){opt.expression='happy';opt.leafTilt=mirror*Math.sign(stone.x-pos.x)*.08*pulse(age,.7,1.8,4,6);}
  }
  return;
 }
 if(swimming){
  const trip=s.world?.lake?.swim;
  if(p.species==='maria'&&trip?.ids[0]===p.id&&trip.ids.length>1&&trip.started!=null){
   const t=time(sc,s)-trip.started-1-trip.lanes[0].delay;
   if(t>=0&&t<=2.7){
    opt.leafTilt=-.21*pulse(t,0,.37,.45,.8)+.16*pulse(t,.77,1.1,1.3,1.81);
    opt.expression=t<.78?'surprised':t<1.15?'sleepy':t<1.64?'focused':'happy';
   }
  }
  return;
 }
 if(p.species==='madi'&&p.skill?.mode==='warmth'&&p.skill.phase==='do'){
  const age=time(sc,s)-p.skill.at;
  opt.leafTilt=.13*pulse(age,.56,1.13,1.53,2.18)-.08*pulse(age,2.18,2.61,2.85,3.53);
  if(p.skill.applied){
   opt.expression='happy';
   mark(sc,s,p,pos,p.skill.at,age-2);
  }
 }else if(p.species==='duri'&&opt.bundle?.phase==='gather')lunch(sc,s,p,pos,opt);
 else if(p.species==='bosong'&&['idle','photo'].includes(opt.kind))puddle(sc,s,p,pos,opt,mirror,growth);
 else if(p.species==='jureong'&&(opt.kind==='idle'||p.skill?.phase==='rake'))catchLeaf(sc,s,p,pos,opt);
 else if(p.species==='neolbi'&&(['idle','photo','shade'].includes(opt.kind)||
    opt.kind==='rest'&&(p.stroll?.view||p.stroll?.cool)))shelter(sc,s,p,pos,opt,mirror,growth);
}
return {react,swim,splash,steam,wrap};
});
