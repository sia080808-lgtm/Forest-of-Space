// Small responses to real encounters. All timing belongs to the renderer, never to the save.
(function(root){
'use strict';
const ease=x=>(x=Math.min(1,Math.max(0,x)),x*x*(3-2*x));
const pulse=(t,a,b,d)=>ease((t-a)/(b-a))*ease((d-t)/(d-b));
function sound(sc,s,p,{x,y},v){
 if(s.worldTick<=(sc.silentTick??-1)||sc.phase-(v.lastFriendCue??-Infinity)<8)return;
 v.lastFriendCue=sc.phase;
 sc.onMarker?.('friend:'+p.id+':'+s.worldTick,'friendGesture',undefined,{position:{x,y},level:.68,gesture:p.species});
}
// Re-entering the view starts with an approach, never with an impact.
function elapsed(v,phase){
 if(!(phase>=v.guestSeen&&phase-v.guestSeen<.5))v.guestStart=phase;
 v.guestSeen=phase;
 return phase-v.guestStart;
}
function pose(sc,s,p,pos,v,opt,glance,gesture,yoyo,mirror,guest){
 if(opt.reduced||sc.paused||sc.editing||sc.inspector||sc.camera?.overview||s.mode!=='game'||
    !p.active||p.mounted||p.skill||p.skillHold||p.shelter?.facilityId)return;
 const c=sc.ctx;
 if(p.species==='ridley'&&glance?.kind==='ant-carrier'&&glance.age!=null){
  // The leaf lags the head. Feet stay planted as the palm lifts in farewell.
  const t=glance.age,side=glance.side*mirror;
  const dip=pulse(t,.12,.66,1.14),wave=pulse(t,.77,1.09,1.48);
  opt.antWatch={side,wave};
  opt.expression=t<.32?'surprised':t<.94?'focused':'happy';
  opt.leafTilt=(opt.leafTilt||0)+side*(.113*pulse(t,.22,.76,1.21)-.061*wave);
  c.translate(627,1065.9);c.rotate(side*(.064*dip-.035*wave));
  c.scale(1+.025*dip,1-.09*dip+.024*wave);c.translate(-627,-1065.9);
  if(t>=.52&&t<.82)sound(sc,s,p,pos,v);
 }else if(p.species==='dico'&&yoyo){
  const t=gesture.yoyo,catching=pulse(t,.96,1.16,1.42),pull=pulse(t,1.22,1.49,1.84);
  const sway=pulse(t,1.78,2.19,2.62);
  yoyo.leaf+=.067*catching-.053*pull+.046*sway;
  yoyo.lookX+=.7*sway;yoyo.lookY+=.53*catching;yoyo.smile+=.85*pulse(t,2.5,2.85,3.28);
  yoyo.glint=silkGlint;
  c.translate(627,1065.9);c.scale(1+.02*catching,1-.061*catching+.042*pull);c.translate(-627,-1065.9);
  if(t>=1.12&&t<1.39)sound(sc,s,p,pos,v);
 }else if(p.species==='bonbon'&&guest?.stage==='adult'&&(opt.kind==='idle'||opt.kind==='photo')&&!glance&&!gesture){
  if(!root.ForestCreatureArt||!sc.assets.ladybird||!sc.assets.ellisiiLeaf||!sc.socialGestureOnScreen?.(p,pos))return;
  const t=elapsed(v,sc.phase)%18;
  if(t>=3.6)return;
  const approach=ease(t/1.1),leave=ease((t-2.68)/.92),rest=approach-leave;
  const nod=pulse(t,1.02,1.25,1.62);
  opt.ladyGuest={
   tilt:.19*rest-.17*nod,smile:t>1.84&&t<2.82,
   draw(ctx){
    // Draw at the actual nest leaf pivot, following wind, mirroring, bob and growth.
    const on=root.Forest.Creatures.onLeaf(s,p.id);
    const crowded=on.keeper||on.mite&&on.mealy;
    const x=crowded?-7.2:2,y=crowded?-29.8:-23.8;
    const walk=ease((t-1.23)/1.23),arc=Math.sin(Math.PI*rest);
    root.ForestCreatureArt.neighbour(ctx,sc.assets,'ladybird',{
     x:x*(1-rest)+(x-1.6*walk)*rest-arc*4,y:y*(1-rest)+(y+2.6-.43*walk)*rest,
     lift:arc*(leave?6:12),size:6,phase:opt.phase,dir:leave?-1:1,still:nod>.35
    });
    v.ladyPainted=sc.phase;
   }
  };
  opt.leafTilt=(opt.leafTilt||0)+.092*rest-.105*nod;
  if(t>1.06&&t<1.35)opt.expression='sleepy';
  if(t>=1.10&&t<1.36)sound(sc,s,p,pos,v);
 }else if(p.species==='superbum'&&opt.kind==='collect'&&opt.rain&&p.harvestTick>0&&
          !glance&&!gesture&&sc.socialGestureOnScreen?.(p,pos)){
  const age=elapsed(v,sc.phase),t=age%4.8;
  if(t>=2.62)return;
  const side=Math.floor(age/4.8)%2?-1:1;
  opt.rainGesture={t,side,dip:11*pulse(t,.72,.86,1.14)-4*pulse(t,1,1.19,1.58),draw:rain};
  opt.leafTilt=(opt.leafTilt||0)+side*.034*pulse(t,.63,.91,1.31);
  if(t>.28&&t<2.42)opt.expression=t<.69?'surprised':t<1.03?'sleepy':t<1.38?'focused':'happy';
  if(t>=.74&&t<1.02)sound(sc,s,p,pos,v);
 }
}
function silkGlint(c,t,a,b,span,tension){
 if(tension<.85||t<.98||t>1.67)return;
 const u=ease((t-.98)/.69),x=a[0]+(b[0]-a[0])*u,y=a[1]+(b[1]-a[1])*u;
 c.save();c.globalAlpha*=Math.sin(Math.PI*u);
 c.fillStyle='#fff9da';c.strokeStyle='#a3a07a';c.lineWidth=.26;
 c.beginPath();c.ellipse(x,y,span*.024,span*.034,0,0,7);c.fill();c.stroke();c.restore();
}
// A drop, a small recoil and a widening ring in the crown's local coordinates.
// The painted pool itself still cross-fades exclusively with real water reserves.
function rain(c,M){
 const {t,side}=this,x=238+side*22,y=155;
 c.save();c.setTransform(M);
 const bead=(dx,dy,r)=>{
  c.fillStyle='#a5d1d0';c.strokeStyle='#719fa1';c.lineWidth=1.2;
  c.beginPath();c.ellipse(dx,dy,r,r*1.23,0,0,7);c.fill();c.stroke();
  c.fillStyle='#fffcee';c.beginPath();c.arc(dx-r*.27,dy-r*.39,r*.36,0,7);c.fill();
 };
 if(t<.74){
  const u=t/.74;c.globalAlpha*=ease(u*4);
  bead(x+side*28*(1-u),y-219*(1-u*u),9.8);
 }else{
  const u=t-.74,r=ease(u/1.28);
  c.globalAlpha*=1-r;c.lineWidth=2.7;c.strokeStyle='#fffbd6';
  c.beginPath();c.ellipse(x,y,9+66*r,2+10*r,0,0,7);c.stroke();
  c.fillStyle='#fffce2';c.beginPath();c.arc(x,y,9*(1-r),0,7);c.fill();
  for(let i=0;i<5;i++){
   const q=u/(.58+i*.071);
   if(q<1)bead(x+(i%2?1:-1)*(42+i*10)*q,y-(51+i*7)*4*q*(1-q),(4+i*.72)*(1-q*q));
  }
 }
 c.restore();
}
const api={pose};
if(typeof module==='object')module.exports=api;else root.ForestFriendScenesTwo=api;
})(globalThis);
