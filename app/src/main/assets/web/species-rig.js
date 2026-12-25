(function(root,factory){const api=factory();if(typeof module==='object')module.exports=api;else root.ForestSpeciesRig=api;})(globalThis,function(){
'use strict';
const Leaf=typeof module==='object'?require('./leaf-state.js'):globalThis.ForestLeafState;
let A={},armBuffer;const clamp=x=>Math.max(0,Math.min(1,x)),ease=x=>(x=clamp(x))*x*(3-2*x),lerp=(a,b,t)=>a+(b-a)*t;
const createCanvas=(w,h)=>{const c=typeof document!=='undefined'?document.createElement('canvas'):require('@napi-rs/canvas').createCanvas(w,h);c.width=w;c.height=h;return c;};
function ellipse(c,x,y,rx,ry,color){c.fillStyle=color;c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fill();}
const data={
bonbon:{file:'exec-943eda32-df30-471b-a1df-31dea1a2b879.png',body:[60,140,520,492],leaf:[650,40,580,660],arms:[[98,840,209,350],[326,840,195,350]],legs:[[725,911,170,230],[957,910,172,231]],w:17,h:16.1,fol:[-13,-33,22,25.1],tempo:.72,eyes:[[.67,.37],[.83,.29]]},
neolbi:{file:'exec-61298b59-50e2-4855-8d96-66ee5a637739.png',body:[65,185,529,350],leaf:[619,150,615,338],legs:[[750,893,132,90],[985,893,133,91]],w:32,h:21.2,fol:[-23,-32,46,25.3],tempo:.62,eyes:[[.49,.47],[.68,.47]]},
bosong:{file:'exec-fca40df4-cab5-4d71-9958-52906ecf61a3.png',body:[173,65,330,563],leaf:[770,29,342,617],arms:[[131,835,156,351],[346,835,154,351]],legs:[[748,895,145,269],[952,895,147,269]],w:15.55,h:23.9,fol:[-9.2,-40.3,20,30.6],tempo:.8,eyes:[[.44,.37],[.74,.37]]},
jureong:{file:'exec-934c2ffe-237d-42c0-9c88-f18cd5ea9a42.png',body:[52,246,541,258],leaf:[626,169,615,367],legs:[[752,906,150,104],[963,904,149,105]],w:38,h:18.1,fol:[-27,-33,54,32.2],tempo:.93,eyes:[[.34,.53],[.57,.53]]}
};
// Reconstructed from the approved Willinckii sprite. Every moving part is a
// separately painted layer, with its shoulder, ankle or frond root hidden
// behind the unbroken torso or the overlapping foliage.
const WILL={x:78,y:116,scale:1254/111,width:152,height:128};
const WILL_FEET=[['willinckiiFootLeft',61,-1],['willinckiiFootRight',90,1]];
const MOVING=new Set(['walk','slow','hurry','run','duck','step','avoid']);
// All four rigs receive the same motion vocabulary from the world, including
// a thirsty friend's hurry before the tired walk takes over.
function stridePhase(mode,t,d,reduced){
 if(reduced||!MOVING.has(mode))return 0;
 const rate=mode==='run'?12:mode==='hurry'?10:mode==='slow'?6:8;
 return t*(d===data.bosong?1.16:d===data.jureong?.76:d.tempo)*rate;
}
function willBundlePose(bundle){
 const t=clamp(bundle?.progress||0);
 if(bundle?.phase==='carry')return {turn:-.61,grip:1,reach:0,held:1};
 if(bundle?.phase==='gather'){
  const reach=ease(t/.47),grip=ease((t-.51)/.46);
  return {turn:lerp(.23*reach,-.61,grip),grip,reach:reach*(1-grip),held:ease((t-.51)/.22)};
 }
 if(bundle?.phase==='drop'){
  const lower=ease(t/.55),release=ease((t-.55)/.23),back=ease((t-.76)/.24);
  return {turn:lerp(-.61,.24,lower)*(1-back),grip:1-release,reach:lower*(1-back),held:1-release};
 }
 return {turn:0,grip:0,reach:0,held:0};
}
function willFace(c,assets,p,t){
 let e=p.expression;
 if(e==='neutral'&&!p.reduced&&((t+(p.seed||0))%4.7)<.13)e='sleepy';
 if((e==='neutral'||!e)&&assets.willinckiiFace){c.drawImage(assets.willinckiiFace,0,0,WILL.width,WILL.height);return;}
 c.save();c.fillStyle=c.strokeStyle=assets.coatInk||'#efe3cc';c.lineWidth=1.6;c.lineCap='round';
 for(const [x,side] of [[74,-1],[92,1]]){
  c.beginPath();
  if(e==='happy'){c.moveTo(x-2.4,65);c.quadraticCurveTo(x,61.3,x+2.4,65);}
  else if(e==='sleepy'){c.moveTo(x-2.5,65);c.quadraticCurveTo(x,67.3,x+2.5,65);}
  else if(e==='sad'){c.moveTo(x-2.4,64+side*.9);c.lineTo(x+2.4,64-side*.9);}
  else if(e==='surprised'){c.ellipse(x,64,1.1,2.4,0,0,Math.PI*2);c.fill();}
  else{c.moveTo(x,62.2);c.lineTo(x,66.8);}
  if(e!=='surprised')c.stroke();
  // Keep the two small lash tips visible when the painted face blinks.
  const lid=e==='sleepy'||e==='happy'||e==='sad',outer=x+side*(lid?2.1:.35),top=lid?65:62.7;
  c.lineWidth=.69;c.beginPath();
  for(const [dx,dy] of [[2.1,-1.2],[1.4,-2.2]]){
   c.moveTo(outer,top);c.quadraticCurveTo(outer+side*1.2,top-.3,outer+side*dx,top+dy);
  }
  c.stroke();c.lineWidth=1.6;
 }
 c.beginPath();
 if(e==='surprised'){c.ellipse(83,71,1.4,1.6,0,0,Math.PI*2);c.fill();}
 else if(e!=='sleepy'){c.moveTo(81.1,71);c.lineTo(84.9,71);c.stroke();}
 c.restore();
}
function willinckii(c,assets,p){
 if(!assets.willinckiiBody)return false;
 const mode=p.kind,walk=MOVING.has(mode),t=p.reduced?0:p.phase;
 const stride=t*(mode==='run'?12:mode==='slow'?6:mode==='hurry'?10:9);
 const step=walk&&!p.reduced?Math.sin(stride):0;
 const dangle=mode==='held'&&!p.reduced?Math.sin(t*8):0;
 const cheer=p.reduced?0:p.bundle?.cheer||0;
 const seated=p.sit||0,dry=!!(p.leafState&Leaf.DRY),m=willBundlePose(p.bundle);
 const reach=mode==='groom'&&!p.reduced?ease((t%4)/.75)*(1-ease(((t%4)-2.4)/1.15)):0;
 const leafState=p.leafState||0;
 const paint=name=>{if(assets[name])c.drawImage(assets[name],0,0,WILL.width,WILL.height);};
 c.save();c.translate(627,1065.9);c.scale(WILL.scale,WILL.scale);c.translate(-WILL.x,-WILL.y);
 for(const [name,x,side] of WILL_FEET){
  const footStep=step*side;
  c.save();p.tap?.(c,side,x,WILL.y,102);
  c.translate(x+footStep*1.4,102-Math.max(0,footStep)*1.9+seated*1.7);
  c.rotate(footStep*.23+dangle*side*.15);c.translate(-x,-102);paint(name);c.restore();
 }
 c.translate(0,-Math.abs(step)*1.45+seated*4.1+m.reach*2.2-2.3*cheer);
 function arm(side){
  if(!assets.willinckiiArm)return;
  c.save();c.translate(side<0?55:97,87);
  const armRaise=(side>0?reach*(1.38+.23*Math.sin(t*9)):0)+cheer*1.50;
  c.rotate(-side*(.49+step*side*.13+dangle*.10+armRaise));
  c.drawImage(assets.willinckiiArm,-7,-4,14,22);c.restore();
 }
 arm(-1);
 if(!reach)arm(1);
 paint('willinckiiBody');
 willFace(c,assets,p,t);
 p.cover?.();
 // The veil follows the step first, the free curl settles last. A bundle
 // owns its grip and release, so its attachment stays at the original point.
 const follow=walk&&!p.reduced&&!p.bundle;
 c.save();c.translate(80,47);
 c.rotate(follow?.025*Math.sin(stride-.48):reach*(.062+.022*Math.sin(t*9-.6)));
 c.translate(-80,-47);
 Leaf.draw(c,assets.willinckiiFronds,'willinckiiFronds',leafState,0,0,WILL.width,WILL.height,p.snow);
 c.restore();
 // The grooming hand reaches out from under the veil at the curl.
 if(reach)arm(1);
 c.save();c.translate(111,92);
 const tilt=(p.reduced?0:(follow?.132*Math.sin(stride-1.04):step*.065)+(p.leafTilt||0)*.6+reach*(.18+.08*Math.sin(t*9)))+(dry?.1:0);
 c.rotate(m.turn+tilt-cheer*.39);c.scale(1+.21*m.grip,1);c.translate(-111,-92);
 Leaf.draw(c,assets.willinckiiCurl,'willinckiiCurl',leafState&(Leaf.PALE|Leaf.RICH|Leaf.DRY|Leaf.WET),0,0,WILL.width,WILL.height,p.snow);
 if(m.held>0&&assets.willinckiiBundle){
  c.globalAlpha*=m.held;c.translate(128+1.3*m.grip,107-6*m.grip);c.rotate(.26*m.grip);
  c.drawImage(assets.willinckiiBundle,-10,-8,32,20);
 }
 c.restore();c.restore();return true;
}
function crownSnow(c,d,x,y,w,h){
 const E=typeof module==='object'?require('./world-effects.js'):globalThis.ForestEffects;
 if(d.snowLeafSrc!==d.im){
  const r=d.leaf;d.snowLeaf=createCanvas(r[2],r[3]);d.snowLeaf.getContext('2d').drawImage(d.im,...r,0,0,r[2],r[3]);d.snowLeafSrc=d.im;
 }
 E.leafSnow(c,d.snowLeaf,d.snow,x,y,w,h);
}
function img(c,d,r,x,y,w,h){c.drawImage(d.im,...r,x,y,w,h);if(r===d.leaf&&d.snow>0)crownSnow(c,d,x,y,w,h);}
function hatLayer(c,d,t,p,inside){const held=p.mode==='held',amp=held?.055:.012,phase=0,angle=(p.leafAngle||0)+Math.sin(t*5+phase)*amp;c.save();c.translate(0,-d.h*.83);c.rotate(angle);c.translate(0,d.h*.83);if(inside)c.drawImage(d.hat,243,876,865,338,-14,-22.5,29,12);else c.drawImage(d.hat,85,40,1090,645,-23,-35.5,46,27.2);c.restore();}
function movingLeafLayer(c,d,t,p){
 if(!p.windTilt&&!p.windLeaf&&!p.stem&&!p.trail)return leafLayer(c,d,t,p);
 const pivot=-d.h*.78;
 c.save();c.translate(0,pivot);c.rotate((p.windTilt||0)+(p.stem||0));
 if(p.trail)c.transform(1,0,p.trail,1,0,0);
 c.translate(0,-pivot);
 leafLayer(c,d,t,p);p.windLeaf?.(c);c.restore();
}
function leafLayer(c,d,t,p){
 const grooming=d===data.jureong&&p.mode==='groom'&&!p.reduced;
 if(p.leafState&&(!grooming||(p.leafState&(Leaf.DRY|Leaf.PALE|Leaf.TORN|Leaf.WET)))){
  const k=d===data.bosong?'bosong':'jureong',f=d.fol,im=Leaf.texture(d.im,k,p.leafState,d.leaf);
  c.save();c.translate(0,-d.h*.78);c.rotate((p.leafAngle||0)+Math.sin(t*d.tempo*1.5)*.012);c.translate(0,d.h*.78);
  const shade=im===d.im?null:im;
  if(shade){c.drawImage(shade,...f);Leaf.markTear(c,shade,...f);}else img(c,d,d.leaf,...f);
  if(shade&&d.snow>0)(typeof module==='object'?require('./world-effects.js'):globalThis.ForestEffects).leafSnow(c,shade,d.snow,...f);
  c.restore();return;
 }
 const dr=p.droop||0;if(dr&&p.mode!=='groom'){const J=d===data.jureong;c.save();c.translate(0,-d.h*.78);c.rotate(dr*(J?0:.1));c.scale(1+dr*(J?.12:.05),1-dr*(J?.1:.15));c.translate(0,d.h*.78+dr*(J?.8:.9));leafLayer(c,d,t,{...p,droop:0});c.restore();return;}if(d===data.bosong){img(c,d,d.leaf,...d.fol);return;}if(d.hat){hatLayer(c,d,t,p,false);return;}
 // 0.6.34: 코로나 grooms by nodding its many drooping fronds: the leaf is drawn in vertical strips, the outer ends bob quickly,
 // left and right side in turn, while the crown over the head stays put.
 if(grooming){
  const image=Leaf.texture(d.im,'jureong',p.leafState,d.leaf);
  const r=image===d.im?d.leaf:[0,0,image.width,image.height];
  const f=d.fol,N=72,w=f[2]/N,sw=r[2]/N,env=Math.min(1,(t%6)/.4)*Math.min(1,Math.max(0,(5.6-t%6)/.4));
  for(let i=0;i<N;i++){const u=(i+.5)/N*2-1,side=u<0?0:Math.PI,k=Math.pow(Math.abs(u),1.6),dy=env*k*3.4*Math.max(0,Math.sin(t*10+side)),rot=0;
   c.save();c.translate(f[0]+i*w+w/2,f[1]);c.rotate(rot);c.drawImage(image,r[0]+i*sw,r[1],Math.min(sw*1.25,r[2]-i*sw),r[3],-w/2,dy,w*Math.min(1.25,(r[2]-i*sw)/sw),f[3]);c.restore();}
  if(d.snow>0){c.save();c.beginPath();c.rect(f[0]+f[2]*.26,f[1],f[2]*.48,f[3]*.53);c.clip();crownSnow(c,d,...f);c.restore();}
  return;}
 const f=d.fol,held=p.mode==='held',safe=d===data.bosong?.018:.045,ang=(p.leafAngle||0)+Math.sin(t*(held?5:d.tempo*1.5))*(held?safe:.012);c.save();c.translate(0,-d.h*.78);c.rotate(ang);c.translate(0,d.h*.78);img(c,d,d.leaf,...f);c.restore();}
// Ellisii (legacy key 'bonbon') is drawn from layers cut out of the user-approved target art (01_APPROVED_Ellisii_TARGET):
// back fertile fronds (gentle sway) + one body layer (smooth head and eyes; moving nest leaf and feet on separate layers). No arms, as in the target.
const ELLI={rect:[-10.23,-33,24.63,33],frondRect:[-10.23,-34.574,26.202,34.574],pivot:{x:3.33,y:-21.35},leafPivot:{x:3.59,y:-21.35},feet:[{x:-4.28},{x:3.49}],eyes:[[3.84,-13.54],[6.61,-14.9]],eyeR:[1.15,1.8],patch:[238,450,50,70]};
function ellisiiEyes(c,body,face){
 c.save();c.strokeStyle=c.fillStyle=A.coatInk||'#fff2d6';c.lineCap='round';c.lineWidth=.52;
 for(const [i,[x,y]] of ELLI.eyes.entries()){
  c.save();c.beginPath();c.ellipse(x,y,ELLI.eyeR[0]+.25,ELLI.eyeR[1]+.25,0,0,7);c.clip();
  c.drawImage(body,...ELLI.patch,x-1.8,y-2.5,3.6,5);c.restore();
  c.save();c.translate(x,y);c.rotate(-.43);c.beginPath();
  if(face==='surprised'){
   c.ellipse(0,-.06,.63,.82,0,0,Math.PI*2);c.fill();
  }else{
   if(face==='focused'){
    c.moveTo(-.47,i?.22:-.24);c.lineTo(.56,i?-.24:.22);
   }else if(face==='sad'){
    c.moveTo(-.68,i?-.32:.34);c.quadraticCurveTo(0,.12,.68,i?.34:-.32);
   }else{
    const smile=face==='happy';
    c.moveTo(-.77,.2);c.quadraticCurveTo(0,smile?-1.05:1.02,.77,.2);
   }
   c.stroke();
  }
  c.restore();
 }
 c.restore();
}
function ellisiiActor(c,x,y,t,p){const d=data.bonbon,g=p.growth??.65,m=p.mode||'idle',walk=MOVING.has(m)&&!p.reduced,run=m==='run'||m==='hurry',step=stridePhase(m,t,d,p.reduced),beat=Math.sin(step),rest=Math.max(p.rest??(['sleep','rest','moss'].includes(m)?1:0),(p.droop||0)*.8),bob=walk?-(run?1.12:.87)*beat*beat:m==='held'?Math.sin(t*7)*.22:Math.sin(t*1.4)*.09,r=ELLI.rect,still=p.reduced;
 // Snow settles on the exposed upper edges of the fronds and the nest leaf (same mask as other species' leaves).
 const layer=n=>A['ellisii'+n],draw=(im,snowy,rr=r)=>{if(!im)return;c.drawImage(im,...rr);if(snowy&&A.snow>0){const E=typeof module==='object'?require('./world-effects.js'):globalThis.ForestEffects;E.leafSnow(c,im,A.snow,...rr);}};
 c.save();if(A.coatShadow)c.imageSmoothingQuality='medium';c.translate(x,y);c.scale(g,g);c.translate(0,-(p.lift||0));
 // Feet stay on the ground while walking: each foot lifts in turn and steps forward a little; when held they dangle.
 const footPose=i=>{if(m==='held')return {dx:0,dy:0,rot:Math.sin(t*9+i*Math.PI)*.35};if(walk&&!still){const ph=Math.sin(step+i*Math.PI);return {dx:ph*.58,dy:-Math.max(0,ph)*(run?1.54:1.2),rot:ph*.11};}return {dx:0,dy:0,rot:0};};
 const bodyY=bob+rest*.7,tilt=(p.tilt||0)+(m==='held'?Math.sin(t*5)*.075:walk?beat*.047:0);
 const drawFrond=name=>{
  const image=Leaf.texture(layer(name),'ellisii'+name,p.leafState&Leaf.TORN);
  draw(image,true,ELLI.frondRect);Leaf.markTear(c,image,...ELLI.frondRect);
 };
 for(const [i,n] of [[0,'FootLeft'],[1,'FootRight']]){const f=footPose(i),fx=ELLI.feet[i].x;c.save();p.tap?.(c,i?1:-1,fx,0,-3.6);c.translate(fx+f.dx,(m==='held'?bodyY:0)+f.dy-1.2);c.rotate(f.rot);c.translate(-fx,1.2);draw(layer(n));c.restore();}
 c.translate(0,bodyY);c.rotate(tilt);const squash=walk?1+.029*beat*beat-.028*(1-Math.abs(beat)):rest?.985:1;c.scale(1/Math.sqrt(squash),squash);
 const fronds=()=>{
 const wilt=p.leafState&Leaf.DRY,dr=p.droop||0;if(layer('FrondLeft')&&(m==='groom'&&!still||dr>0||wilt)){for(const [i,n,pv] of [[0,'FrondLeft',[3.66,-20.7]],[1,'FrondRight',[5.49,-20.1]]]){
   // 0.6.34: grooming, 엘리시 nods its two fertile fronds (separate layers since 0.6.34) quickly, one after the other
   const droop=wilt?.46:.26*dr,groom=m==='groom'&&!still?.22*Math.max(0,Math.sin(t*10+i*Math.PI)):0;const a=(i?1:-1)*(droop+groom)+(p.windTilt||0);c.save();c.translate(pv[0],pv[1]);c.rotate(a);c.translate(-pv[0],-pv[1]);drawFrond(n);c.restore();}}
 else if(layer('Fronds')){const sway=still?0:Math.sin(t*d.tempo*1.5)*(m==='held'?.06:.025)+(walk?.078*Math.sin(step-.86):0);c.save();c.translate(ELLI.pivot.x,ELLI.pivot.y);c.rotate(sway+(p.windTilt||0));c.translate(-ELLI.pivot.x,-ELLI.pivot.y);drawFrond('Fronds');c.restore();}
 };
 if(!p.cover)fronds();
 const body=layer('Body');draw(body);
 // Keep the unpainted mouth area and the slant of the original eye line.
 const face=p.ladyGuest?.smile?'happy':['sleep','rest','moss'].includes(m)?'sleepy':p.expr;
 if(body&&face&&face!=='neutral')ellisiiEyes(c,body,face);
 if(p.cover){p.cover();fronds();}
 // Nest leaf hinges at its top-right attachment: it bounces with each step, flutters when held and settles when resting.
 if(layer('Leaf')){const lift=still?(rest?-.01:0):walk?Math.abs(Math.sin(step-.46))*(run?.085:.065):m==='held'?Math.sin(t*6)*.06:rest?-.012+Math.sin(t*1.1)*.006:Math.sin(t*1.2)*.012;c.save();c.translate(ELLI.leafPivot.x,ELLI.leafPivot.y);c.rotate(lift+(p.windTilt||0)*.27+(p.ladyGuest?.tilt||0));c.translate(-ELLI.leafPivot.x,-ELLI.leafPivot.y);draw(A.coatShadow);draw(layer('Leaf'),true);p.ladyGuest?.draw(c);c.restore();}
 c.restore();const toWorld=h=>({x:x+h.x*g,y:y+(h.y+bodyY-(p.lift||0))*g}),tip=toWorld({x:r[0]+3,y:-8});return{hands:[],tip,face:{x,y:y-16*g*.55},width:20.5*g,height:33*g};}
// 베이치·코로나 faces (user: "둘다 얼굴 귀엽게"): the same cute face as 리들리 (rig.js) — short upright cream eyes and a tiny
// mouth, with 리들리's expressions (happy arcs, sad slants, surprised 'o', sleepy lids) — sized to each friend's face.
// The painted eyes (and 코로나's painted mouth) are covered with the body texture just below them. 베이치's face sits lower
// on its body, clear of the head leaf (user: "베이치 얼굴을 여기다 이렇게 배치"). (베이치 redraws its body over its hands, so
// this runs after that.)
const FACE={bosong:{eyes:[[.353,.625],[.667,.625]],mouth:[.51,.701],paint:{w:52,h:22},scale:1.58},jureong:{eyes:[[.342,.523],[.567,.523]],mouth:[.457,.6],paint:{w:53,h:21},paintMouth:[.46,.58,34,16]}};
// 코로나: the painted face (thick cream crescents, faint dash mouth) is the base; other expressions are redrawn in the same strokes
function coronaFace(c,d,e,E,M){const u=d.w/d.body[2];c.save();c.lineCap='round';c.strokeStyle=A.coatInk||'#f1e6cd';c.lineWidth=7*u;
 for(const q of E){const x=q.x,y=q.y,sd=q===E[0]?-1:1;c.beginPath();
  if(e==='neutral'){c.lineWidth=10*u;c.moveTo(x,y-10*u);c.lineTo(x,y+10*u);c.stroke();c.lineWidth=7*u;}   // 기본 얼굴: 짧은 세로 눈 (사용자 지정)
  else if(e==='happy'){c.moveTo(x-20*u,y+4*u);c.quadraticCurveTo(x,y-6*u,x+20*u,y+4*u);c.stroke();}
  else if(e==='sad'){c.moveTo(x-22*u,y);c.lineTo(x+22*u,y);c.stroke();}
  else if(e==='surprised'){c.fillStyle=A.coatInk||'#f1e6cd';c.ellipse(x,y,10*u,12*u,0,0,7);c.fill();}
  else if(e==='focused'){c.moveTo(x-20*u,y);c.quadraticCurveTo(x,y+8*u,x+20*u,y);c.stroke();}
  else if(e==='sleepy'){c.lineWidth=5*u;c.moveTo(x-20*u,y+4*u);c.quadraticCurveTo(x,y+12*u,x+20*u,y+4*u);c.stroke();c.lineWidth=7*u;}}
 c.strokeStyle=A.coatInk||'rgba(190,170,150,.75)';c.fillStyle=c.strokeStyle;c.lineWidth=5*u;c.beginPath();
 if(e==='surprised'){c.ellipse(M.x,M.y+2*u,6*u,7*u,0,0,7);c.fill();}
 else if(e==='sad'){c.moveTo(M.x-12*u,M.y+2*u);c.lineTo(M.x+12*u,M.y+2*u);c.stroke();}
 else if(e==='focused'||e==='neutral'){c.moveTo(M.x-10*u,M.y);c.lineTo(M.x+10*u,M.y);c.stroke();}
 c.restore();}
function cover(c,d,cx,cy,rx,ry,tx,ty,tw,th){c.save();c.beginPath();c.ellipse(cx,cy,rx,ry,0,0,7);c.clip();img(c,d,[tx-tw*.8,ty+th*1.1,tw*1.6,th*2],cx-rx*1.1,cy-ry*1.1,rx*2.2,ry*2.2);c.restore();}
function faceExpr(c,d,k,p,m,t=0){const F=FACE[k];if(!F)return;const ex0=p.expr||(['sleep','rest','moss'].includes(m)?'sleepy':['held','startle','slip'].includes(m)?'surprised':m==='splash'?'happy':m==='thirsty'?'sad':'neutral');
 const e0=ex0;
 const P=(e)=>({x:-d.w/2+e[0]*d.w,y:-d.h-1.5+e[1]*d.h});
 // cover what is painted
 const rw=F.paint.w/d.body[2]*d.w/2,rh=F.paint.h/d.body[3]*d.h/2;
 for(const e of d.eyes){const q=P(e);cover(c,d,q.x,q.y,rw*1.4,rh*1.9,d.body[0]+e[0]*d.body[2],d.body[1]+e[1]*d.body[3],F.paint.w,F.paint.h);}
 if(F.paintMouth){const [mx,my,mw,mh]=F.paintMouth,q=P([mx,my]);cover(c,d,q.x,q.y,mw/d.body[2]*d.w*.8,mh/d.body[3]*d.h*.9,d.body[0]+mx*d.body[2],d.body[1]+my*d.body[3],mw,mh);}
 if(k==='jureong'){coronaFace(c,d,e0,d.eyes.map(P),P([.457,.6]));return;}
 // 리들리's face, measured from rig.js: eyes 170 apart, 37 tall, line 9, mouth 26 wide 56 below the eye line
 const E=F.eyes.map(P),S=Math.hypot(E[1].x-E[0].x,E[1].y-E[0].y)*F.scale/170,M=P(F.mouth),blink=!p.reduced&&(t%4.7)<.16;
 c.save();c.strokeStyle=c.fillStyle=A.coatInk||'#efe4c7';c.lineWidth=10.8*S;c.lineCap='round';
 const e=blink&&ex0==='neutral'?'sleepy':ex0;
 for(const q of E){const x=q.x,y=q.y;c.beginPath();
  if(e==='sleepy'){c.moveTo(x-17*S,y);c.quadraticCurveTo(x,y+16*S,x+17*S,y);}
  else if(e==='happy'){c.moveTo(x-16*S,y+3*S);c.quadraticCurveTo(x,y-18*S,x+16*S,y+3*S);}
  else if(e==='sad'&&k!=='bosong'){const sd=q===E[0]?-1:1;c.moveTo(x-15*S,y+(sd<0?-4:4)*S);c.lineTo(x+15*S,y+(sd<0?4:-4)*S);}
  else if(k==='bosong'&&e==='sad'){c.moveTo(x-15*S,y);c.lineTo(x+15*S,y);}   // 베이치 -_- (사용자 "화 났을 때 -_-")
  else if(k==='bosong'){c.stroke();c.beginPath();c.arc(x,y,(e==='surprised'?19:e==='focused'?10.5:14.4)*S,0,7);c.fillStyle=A.coatInk||'#f7f2e8';c.fill();c.fillStyle=A.coatInk||'#efe4c7';continue;}   // 베이치: round white eyes, as the user drew them ("눈 땡그랗게")
  else {c.moveTo(x,y-(e==='surprised'?22:18)*S);c.lineTo(x,y+(e==='surprised'?20:18)*S);}
  c.stroke();}
 c.beginPath();
 if(e==='surprised'){c.ellipse(M.x,M.y,13*S,17*S,0,0,7);c.fill();}
 else if(e==='sad'&&k==='bosong'){c.moveTo(M.x-12*S,M.y);c.lineTo(M.x+12*S,M.y);c.stroke();}
 else if(e==='sad'){c.moveTo(M.x-12*S,M.y+5*S);c.quadraticCurveTo(M.x,M.y-6*S,M.x+12*S,M.y+5*S);c.stroke();}
 // 웃을 때는 입 없음 (사용자 "웃을 땐 입 없애")
 else if(e!=='sleepy'&&e!=='happy'){c.moveTo(M.x-13*S,M.y);c.lineTo(M.x+13*S,M.y);c.stroke();}
 c.restore();}
function actor(c,k,x,y,t,p={}){if(k==='bonbon')return ellisiiActor(c,x,y,t,p);const d=data[k],g=p.growth??.65,m=p.mode||'idle',walk=MOVING.has(m)&&!p.reduced,step=stridePhase(m,t,d,p.reduced),beat=Math.sin(step),rest=p.rest??(['sleep','rest','moss'].includes(m)?1:0),bob=walk?-Math.abs(beat)*(k==='bosong'?.75:.40):m==='held'?Math.sin(t*7)*.22:Math.sin(t*1.4)*.09;
// Narrow upright Veitchii takes short, quick steps. Corona carries a
// lower centre of mass and trails its long leaves behind each weight shift.
const quick=k==='bosong';
const dr=p.droop||0,sit=p.sit||0,sd=k==='bosong'?1.3:1.4,sink=sit*(rest*.7+sd)+dr*1.1;c.save();c.translate(x,y);c.scale(g,g);c.translate(0,bob+rest*.7+sit*sd+dr*1.1-(p.lift||0));c.rotate((p.tilt||0)+(m==='held'?Math.sin(t*5)*.075:0));if(d.hat)hatLayer(c,d,t,p,true);
if(walk){
 // Rotate at the stem, not the foot. A small shear lets the dangling
 // ends follow the turn without slicing the painted wash into strips.
 p={...p,stem:quick?.048*Math.sin(step-.54):.068*Math.sin(step-.94),
    trail:quick?0:.09*Math.sin(step-1.42)};
}
// Counter the torso rise under the planted foot. A rotation alone makes
// both feet leave the ground together, especially on the short Corona legs.
for(let i=0;i<2;i++){
 const side=i?1:-1,foot=side*beat,root=side*d.w*.25;
 const travel=walk?foot*(quick?.44:.82):0,lift=walk?Math.max(0,foot)*(m==='hurry'?1.65:quick?1.13:1.38):0;
 c.save();p.tap?.(c,side,root,0,-4.6);
 c.translate(root+travel,-3-sink-(walk?bob:0)-lift);
 c.rotate(walk?foot*.22:m==='held'?side*Math.sin(t*10+i)*.62:m==='splash'?side*Math.sin(t*7)*.25:0);
 img(c,d,d.legs[i],-1.9,-2.2,3.8,5.7);c.restore();
}
if(k==='bosong'){c.save();c.beginPath();c.ellipse(0,-d.h/2-1.5,d.w/2,d.h/2,0,0,Math.PI*2);c.clip();img(c,d,d.body,-d.w/2,-d.h-1.5,d.w,d.h);c.restore();}else img(c,d,d.body,-d.w/2,-d.h-1.5,d.w,d.h);
// Texture eyelids are a separate animation overlay. The body texture never changes.
if(m==='sleep'||m==='rest'||m==='moss')for(const e of d.eyes){const ex=-d.w/2+e[0]*d.w,ey=-d.h-1.5+e[1]*d.h;if(k==='bonbon'||k==='neolbi'){c.save();c.beginPath();c.ellipse(ex,ey,1.6,2.2,0,0,7);c.clip();img(c,d,k==='bonbon'?[d.body[0]+d.body[2]*.30,d.body[1]+d.body[3]*.30,70,80]:[d.body[0]+d.body[2]*.42,d.body[1]+d.body[3]*.72,70,80],ex-1.7,ey-2.3,3.4,4.6);c.restore();c.strokeStyle='#f6ebd3';c.lineWidth=.42;c.lineCap='round';c.beginPath();c.moveTo(ex-.65,ey);c.quadraticCurveTo(ex,ey+.6,ex+.65,ey);c.stroke();}}

if(k==='jureong'){
 faceExpr(c,d,k,p,m,t);
 if(p.crownSprout){
  // Root inside the painted body crown, before the draping leaf is drawn.
  c.save();c.translate(0,-d.h-.65);p.crownSprout(c);c.restore();
 }
}
const hands=[];
// Front arms are composited after the body and head foliage.
// 1.1.6: the 640 px arm buffer was cleared and composited every frame for every species here (about 1.6 ms a friend, even
// for armless 코로나); 베이치's arms go behind its body, so they are drawn straight onto the canvas before the body is drawn
// again over them, and a species without arms skips the buffer altogether
const bodyContext=c,direct=k==='bosong'||!d.arms;let armCanvas=null;if(!direct){armCanvas=armBuffer||(armBuffer=createCanvas(640,640));const armCtx=armCanvas.getContext('2d');armCtx.setTransform(1,0,0,1,0,0);armCtx.clearRect(0,0,640,640);armCtx.translate(320,320);armCtx.scale(10,10);c=armCtx;}
if(d.arms)for(let i=0;i<2;i++){const s=i?1:-1,root={x:s*d.w*.31,y:-d.h*.46};let h={x:s*d.w*.47,y:-d.h*.22};if(walk){h.y+=s*beat*1.06;h.x-=Math.sin(step-.35)*.72;}if(m==='held'){h.x=s*d.w*.44;h.y=-d.h*.30+Math.sin(t*9+i*Math.PI)*1.8;}if(m==='splash'){h.x=s*d.w*.49;h.y=-d.h*.35+Math.sin(t*7+i*Math.PI)*1.8;}if(m==='startle')h={x:s*d.w*.52,y:-d.h*.98+Math.sin(t*14+i)*.25};if(m==='slip')h={x:s*d.w*.74,y:-d.h*.6+s*1.4+Math.sin(t*9+i*Math.PI)*.6};if(m==='groom'&&i===1){const q=ease(t%8/.9)*(1-ease(((t%8)-6.7)/1.3));h=k==='bosong'?{x:lerp(h.x,d.w*.42+Math.sin(t*18)*.12,q),y:lerp(h.y,-d.h*.86+Math.sin(t*18+1)*.3,q)}:{x:lerp(h.x,d.w*.30+Math.sin(t*5)*.5,q),y:lerp(h.y,-d.h*.86+Math.cos(t*5)*.45,q)};}if(dr&&!['groom','litter','startle','slip','held','splash'].includes(m)){h.y+=dr*1.4;h.x-=s*dr*.5;}if(m==='carry'||m==='pass'){h.y=-d.h*.48;h.x=s*d.w*.5;}if(m==='litter'){const u=p.litterUp||0;h={x:s*d.w*lerp(.36,.62,u),y:lerp(-d.h*.08,-d.h*.9,u)};}if(p.hands?.[i])h=p.hands[i];
 // 0.6.34: 베이치's arms keep their length (they used to stretch when raised); its arms stay behind the body, so grooming is a scratch at the back of the head
 if(k==='bosong'){const L=Math.hypot(h.x-root.x,h.y-root.y),M=p.hands||['groom','startle','slip'].includes(m)?10:7.2;if(L>M)h={x:root.x+(h.x-root.x)*M/L,y:root.y+(h.y-root.y)*M/L};}
 if(k==='bonbon'){h.x=s*(d.w*.46+.15*Math.cos(t*7+i));h.y=-d.h*.40+(m==='held'?Math.sin(t*9+i*Math.PI)*1.8:walk?s*beat*.7:0);c.save();c.beginPath();c.arc(h.x,h.y,1.65,0,Math.PI*2);c.clip();img(c,d,[d.body[0]+180,d.body[1]+300,100,100],h.x-1.65,h.y-1.65,3.3,3.3);c.restore();c.strokeStyle='#62513f60';c.lineWidth=.12;c.beginPath();c.arc(h.x,h.y,1.65,0,Math.PI*2);c.stroke();hands.push(h);continue;}const dx=h.x-root.x,dy=h.y-root.y,len=Math.hypot(dx,dy),width=Math.min(3,d.w*.18);c.save();c.translate(root.x,root.y);c.rotate(Math.atan2(dy,dx)-Math.PI/2);img(c,d,d.arms[i],-width/2,-width*.8,width,len+width*1.3);c.restore();hands.push(h);}
c=bodyContext;
if(k==='bosong'){
 c.save();c.beginPath();c.ellipse(0,-d.h/2-1.5,d.w/2,d.h/2,0,0,Math.PI*2);c.clip();img(c,d,d.body,-d.w/2,-d.h-1.5,d.w,d.h);c.restore();
 faceExpr(c,d,k,p,m,t);
 p.cover?.();
 movingLeafLayer(c,d,t,p);
}else{p.cover?.();movingLeafLayer(c,d,t,p);if(armCanvas)c.drawImage(armCanvas,-32,-32,64,64);}
// Armless species use the physical leaf-tip contact point, never virtual hands.
const f=d.fol,tip=k==='jureong'?{x:f[0]+2,y:f[1]+f[3]-3}:{x:f[0]+5,y:f[1]+f[3]-2};
const la=(p.leafAngle||0)+Math.sin(t*d.tempo*1.5)*.012, pivot=-d.h*.78, tx=tip.x,ty=tip.y-pivot;tip.x=tx*Math.cos(la)-ty*Math.sin(la);tip.y=pivot+tx*Math.sin(la)+ty*Math.cos(la);
c.restore();const toWorld=h=>({x:x+h.x*g,y:y+(h.y+bob+rest*.7-(p.lift||0))*g});return{hands:hands.map(toWorld),tip:toWorld(tip),face:{x,y:y-d.h*g*.55},width:d.w*g,height:d.h*g};}

const files={ellisiiBody:'assets/forest/species/ellisii-body.png',ellisiiFronds:'assets/forest/species/ellisii-fronds.png',ellisiiFrondLeft:'assets/forest/species/ellisii-frond-left.png',ellisiiFrondRight:'assets/forest/species/ellisii-frond-right.png',ellisiiLeaf:'assets/forest/species/ellisii-leaf.png',ellisiiFootLeft:'assets/forest/species/ellisii-foot-left.png',ellisiiFootRight:'assets/forest/species/ellisii-foot-right.png'};for(const k of ['bonbon','bosong','jureong'])files['species_'+k]='assets/forest/species/'+k+'.png';
for(const part of ['Body','Face','Fronds','Curl','FootLeft','FootRight','Arm','Bundle','Meal','Back']){
 const name=part.replace(/([a-z])([A-Z])/g,'$1-$2').toLowerCase();
 files['willinckii'+part]='assets/forest/species/willinckii/'+name+'.png';
}
function draw(c,assets,opt){const k=opt.species;if(k==='duri')return willinckii(c,assets,opt);if(!['bonbon','bosong','jureong'].includes(k))return false;for(const name of Object.keys(data)){data[name].im=assets['species_'+name];data[name].snow=opt.snow||0;}A={coatShadow:assets.coatShadow,coatInk:assets.coatInk,snow:opt.snow||0,ellisiiBody:assets.ellisiiBody,ellisiiFronds:Leaf.texture(assets.ellisiiFronds,'ellisiiFronds',opt.leafState&~Leaf.DRY),ellisiiFrondLeft:Leaf.texture(assets.ellisiiFrondLeft,'ellisiiFrondLeft',opt.leafState),ellisiiFrondRight:Leaf.texture(assets.ellisiiFrondRight,'ellisiiFrondRight',opt.leafState),ellisiiLeaf:Leaf.texture(assets.ellisiiLeaf,'ellisiiLeaf',opt.leafState&~Leaf.DRY),ellisiiFootLeft:assets.ellisiiFootLeft,ellisiiFootRight:assets.ellisiiFootRight,body:assets.rigBody,palm:assets.rigPalm,'leg-left':assets.rigLegLeft,'leg-right':assets.rigLegRight};c.save();c.translate(627,1065.9);c.scale(1254/48,1254/48);actor(c,k,0,0,opt.reduced?1:opt.phase,{mode:opt.kind,growth:1,expr:opt.expression,noShadow:true,reduced:opt.reduced,litterUp:opt.litterUp||0,sit:opt.sit||0,droop:opt.droop||0,cover:opt.cover,crownSprout:opt.crownSprout,leafState:opt.leafState,windTilt:opt.leafTilt||0,ladyGuest:opt.ladyGuest,hands:opt.hands,windLeaf:opt.windLeaf,tap:opt.tap,...(k==='bonbon'&&opt.sit!=null?{rest:opt.sit}:{})});c.restore();return true;}
return {files,draw,willBundlePose};
});
