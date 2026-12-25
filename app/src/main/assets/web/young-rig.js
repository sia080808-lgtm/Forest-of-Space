(function(root,build){
 const api=build(typeof module==='object'?require('./leaf-state.js'):root.ForestLeafState);
 if(typeof module==='object')module.exports=api;else root.ForestYoung=api;
})(globalThis,function(Leaf){
'use strict';
// Local sole (128,250). Body, limb sockets and facial features are independent
// of the moving foliage. Heights are measured in the adult rig's coordinates.
const models={
 // width, height, foot offset, eye centre, spacing, stroke, length, arm offset
 ridley:[851,914,36,135,166,29,8,19,78],
 bonbon:[758,846,32,163,141,23,9,24,0],
 neolbi:[1210,1260,28,131,173,29,13,22,0],
 bosong:[755,1010,30,127,166,26,14,0,69],
 jureong:[998,882,35,126,167,39,11,21,0],
 duri:[1240,1060,40,131,147,30,9,18,0],
 superbum:[1800,1715,48,128,164,27,8,20,0],
 maria:[1130,1070,35,135,164,31,9,17,79],
 madi:[1500,1320,38,124,210,17,10,16,0]
};
const files=Object.fromEntries(Object.keys(models).map(s=>['bud_'+s,'assets/forest/species/'+s+'-young.webp']));
const has=(a,sp)=>!!models[sp]&&!!a?.['bud_'+sp];
const clamp=x=>Math.min(1,Math.max(0,x)),ease=x=>(x=clamp(x))*x*(3-2*x);
const fx=()=>typeof module==='object'?require('./world-effects.js'):globalThis.ForestEffects;
// Contact sites on each inset leaf, in the same 256-unit frame as the art.
// Keep them inside the painted edge for both facing directions.
const sites={
 ridley:[[95,42],[159,96]],bonbon:[[100,36],[154,73]],
 neolbi:[[51,105],[184,80]],bosong:[[114,74],[158,101]],
 jureong:[[39,133],[217,119]],duri:[[37,132],[235,146]],
 superbum:[[62,68],[195,66]],maria:[[75,66],[192,69]],madi:[[54,150],[199,162]]
};
const mix=(a,b,f)=>a+(b-a)*f;
const bound=(v,min,max)=>Math.max(min,Math.min(max,v));
function site(sp,i,stage=0){
 const [x,y]=sites[sp][i],m=models[sp],g=stage===1?1.055:1;
 return [(x-128)*m[0]*g/(256*1254),(y-110)*m[1]*g/(256*1254)-145*m[1]/(256*1254)];
}
function perches(sp,stage,factor){
 return [0,1].map(i=>site(sp,i,stage).map(v=>v*48/factor));
}
// Rotate the entire Ridley crown as one. Its painted curl stays at the
// same radius from the root regardless of the recipient's position.
function brushTip(o,angle){
 const [w,h]=models.ridley,g=o.stage===1?1.055:1;
 const x=76*g,y=-24*g,a=Math.cos(angle),b=Math.sin(angle);
 return [627+(x*a-y*b)*w/256,1065.9+(x*b+y*a-145)*h/256];
}
const strips=new WeakMap();
function part(sheet,n){
 let tiles=strips.get(sheet);
 if(!tiles){tiles=[];strips.set(sheet,tiles);}
 if(tiles[n])return tiles[n];
 const w=sheet.height,im=fx().canvas(w,w);
 im.getContext('2d').drawImage(sheet,n*w,0,w,w,0,0,w,w);
 return tiles[n]=im;
}
function pivot(c,x,y,a,sx=1,sy=1){
 c.translate(x,y);c.rotate(a);c.scale(sx,sy);c.translate(-x,-y);
}
function line(c,x,y,u,v,w){
 c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke();
}
function dot(c,x,y,r,h=r){c.beginPath();c.ellipse(x,y,r,h,0,0,7);c.fill();}
function face(c,s,m,t,expr,seed,still,ink){
 const [,,,cx,cy,sep,thick,len]=m;
 const closed=expr==='sleepy'||!still&&(t+seed*.83+1.1)%4.85<.11;
 c.save();c.lineCap='round';c.strokeStyle=c.fillStyle=ink||'#fff4da';
 c.translate(cx,cy);if(s==='bonbon')c.rotate(-.52);
 for(const d of [-1,1]){
  const x=d*sep,l=len*(expr==='surprised'?1.35:1)*.5;
  if(closed||expr==='happy'||expr==='sad'){
   c.lineWidth=thick*.66;c.beginPath();c.moveTo(x-9,0);
   c.quadraticCurveTo(x,closed?5:expr==='happy'?-13:9,x+9,0);c.stroke();
  }else if(!len)dot(c,x,0,expr==='surprised'?9:7);
  else if(s==='superbum')line(c,x-l,0,x+l,0,thick);
  else{
   const slant=expr==='focused'?d*2.1:0;
   line(c,x+slant,-l,x-slant,l,thick);
   if(s==='duri'||s==='maria')for(let j=0;j<3;j++)line(c,x,-l+j*2,x+d*(7+j*2),-l-7+j*4,1.8);
  }
 }
 if(['ridley','jureong','bosong','duri','maria'].includes(s)){
  if(expr==='surprised')dot(c,0,18,4.8,6);else line(c,-7,17,7,17,4.5);
 }
 c.restore();
}
// A short rolled frond opens outwards from its fixed root. Only the moving
// span is articulated. The surface, veins and edge follow the same sections.
const folds=new WeakMap();
function span(x){return clamp((x-68)/181);}
// Compress the rolled underside as the tip rises. The deformation is shared
// by the painted surface, its torn edge, the repair thread and the snow cap.
// Measured vertical sections of the rolled brim at x=152..248 (8 units
// apart). Open the outer half to a bowed lower edge with a rounded lip.
const brim=[
 [41,118,14,90],[44,115,13,86],[47,119,13,83],[51,131,14,80],
 [56,140,16,78],[61,147,19,77],[67,152,23,77],[73,156,28,78],
 [80,159,35,81],[88,159,44,86],[97,158,55,93],[107,155,69,102],[129,142,91,105]
];
function extent(x,q){
 const k=span(x);
 const open=ease((x-144)/16),u=bound((x-152)/8,0,brim.length-1),i=Math.min(brim.length-2,Math.floor(u));
 const section=j=>mix(brim[i][j],brim[i+1][j],u-i);
 const top=section(0),thin=(section(3)-section(2))/(section(1)-top);
 const lift=mix(-31*Math.sin(k*2.42),section(2)-top*thin,open);
 return [x+152*q*k,q*lift,mix(1,thin,open*q)];
}
function curl(c,q){
 if(q>=.92)return;
 c.save();c.globalCompositeOperation='source-atop';
 c.globalAlpha=.46*(1-ease(q/.92));c.strokeStyle='#838335';c.lineCap='round';
 const pt=(x,y)=>{const [a,b,h]=extent(x,q);return [a,b+y*h];};
 c.lineWidth=19*(1-.6*q);
 c.beginPath();c.moveTo(...pt(160,112));c.bezierCurveTo(...pt(217,82),...pt(252,105),...pt(246,139));
 c.bezierCurveTo(...pt(241,164),...pt(190,159),...pt(203,131));
 c.quadraticCurveTo(...pt(216,118),...pt(224,134));c.stroke();c.restore();
}
function unfold(src,step){
 let arr=folds.get(src);
 if(!arr){arr=[];folds.set(src,arr);}
 if(arr[step])return arr[step];
 const w=418,h=256;
 const out=fx().canvas(Math.round(w*.64),Math.round(h*.64)),c=out.getContext('2d');
 c.scale(out.width/w,out.height/h);
 const q=step/20;
 // Keep sampling the uncut source; one shared contour per painted frame.
 for(let x=0;x<256;x+=2){
  const [,dy,scale]=extent(x+1,q),dx=extent(x,q)[0],end=extent(x+2,q)[0];
  c.drawImage(src,x*src.width/256,0,2*src.width/256,src.height,
   dx,dy,end-dx+.55,256*scale);
 }
 curl(c,q);
 return arr[step]={out,w,h};
}
function openedHood(c,im,state,snow,amount){
 const step=Math.round(clamp(amount)*20);
 const src=Leaf.texture(im,'bud',state);
 const {out,w,h}=unfold(src,step);
 c.drawImage(out,0,0,w,h);
 if(snow>0)fx().leafSnow(c,out,snow,0,0,w,h);
 if(c.onLeafTear)Leaf.markTear({onLeafTear:points=>c.onLeafTear(points.map(([x,y])=>{
  const [u,v,h]=extent(x,step/20);return [u,v+y*h];
 }))},src,0,0,256,256);
}
function hood(c,im,o){
 const q=clamp(o.open);
 openedHood(c,im,o.leafState||0,o.snow||0,q);
 if(o.rain&&q>.15){
  const t=o.reduced?0:(o.time*.97)%1;
  c.save();c.fillStyle='#a3d4d2';c.globalAlpha*=.83*(1-t);
  const [x,y,h]=extent(244,q);dot(c,x,y+149*h+t*56,3.5,5);c.restore();
 }
}
function draw(c,a,o,{cover,reach,cast,nest,hoodPose,stride:marStep,stream}){
 const s=o.species,m=models[s],atlas=a['bud_'+s],body=part(atlas,0);
 const k=o.kind||'idle',still=!!o.reduced,t=still?0:o.phase||0,seed=o.seed||0;
 const rear=o.rear,sit=o.sit||0,rest=o.restBlend??(['sleep','rest','moss','nightrest'].includes(k)?1:0);
 const walk=['walk','slow','run','hurry','step','avoid','duck','carry','escort'].includes(k);
 const older=o.stage===1,grow=older?1.055:1;
 const beat=t*(k==='slow'?6:k==='hurry'?10:k==='run'?12:8);
 const step=still?0:Math.sin(beat);
 const stride=s==='maria'?marStep/.32:walk?step:0;
 const breath=still?0:Math.sin(t*1.5+seed),wave=still?0:Math.sin(5*t);
 const groom=k==='groom',brush=s==='ridley'&&k==='brush';
 const open=s==='neolbi'?clamp(hoodPose?.open??o.canopy??0):0;
 const head=still?0:(o.leafTilt||0)+(walk?Math.sin(beat-.47)*.035:0)+(groom?.09*Math.sin(t*10):0)+breath*.01;
 const seat=clamp(Math.max(sit,rest)),dry=(o.leafState||0)&Leaf.DRY;
 const shy=s==='madi'&&(k==='startle'||o.madiClip==='fold'||rest>.5);
 const bend=(o.droop||0)*.085+seat*.086;
 const bob=still||open||brush?0:Math.abs(stride)*3+breath*.85;
 const fold=s==='superbum'?clamp(o.huddle||0):0;
 const unitX=m[0]/256,unitY=m[1]/256;
 c.save();c.translate(627,1065.9);c.scale(unitX,unitY);c.translate(-128,-250);
 // Feet touch the original sole even while the chest settles to sit or sleep.
 const reveal=s!=='madi'||walk||cast?.reveal>.1||o.tap;
 if(reveal&&!rear)for(const d of [-1,1]){
  const x=128+m[2]*d,amount=(k==='held'?step:stride)*d;
  c.save();o.tap?.(c,d,x,250,212);
  c.translate(x,212-Math.max(0,amount)*10-(cast?20*(1-cast.reveal):0));c.rotate(amount*(k==='held'?.46:older?.21:.17));
  const fw=s==='neolbi'?29:s==='bonbon'?24:34;
  c.drawImage(body,4,1,40,47,-fw/2,-22,fw,62);c.restore();
 }
 const lean=nest?.tilt??cast?.tilt??(open?0:stride*.019+(k==='held'?.04*step:0));
 if(cast)c.translate(cast.bodyX*1254/48/unitX,cast.bodyY*1254/48/unitY);
 if(reach)c.translate(0,reach.reach*4);
 c.translate(128,250-bob);c.rotate(lean);
 c.scale(1+bend*.23,1-bend);c.translate(-128,-250);
 c.translate(0,-5+13*seat);
 const leaf=(i,angle=0,x=128,y=94,sx=1,sy=1)=>{
  c.save();if(fold)pivot(c,128,127,0,1-.16*fold,1-.17*fold);
  if(older){const f=mix(grow,1,open);pivot(c,128,110,0,f,f);}
  pivot(c,x,y,angle,sx,sy);
  Leaf.draw(c,part(atlas,i+1),'bud',o.leafState||0,0,0,256,256,o.snow||0);c.restore();
 };
 if(s==='neolbi')leaf(0,open?0:head*.54,126,72);
 if(s==='ridley'||s==='madi')leaf(0,brush?o.leafTilt:head*.54,128,110);
 if(s==='superbum')leaf(0,head*.54+(nest?.crown||0),128,90,nest?.crownScale||1,nest?.crownScale||1);
 if(s==='bonbon'||s==='bosong'){
  // The world already applies the full sniff nod and draws the mist.
  const pulse=o.mist==null||still?0:Math.sin(clamp(o.mist/4)*Math.PI);
  const fan=pulse*.028+(groom?.09:0)+(s==='bosong'&&k==='drink'?.032:0);
  leaf(0,head-fan,118,95);leaf(1,head+fan,140,91);
 }
 // Short limbs pivot under the torso. Hide the socket and never draw a
 // second stretched palm between it and a distant gameplay target.
 if(!rear&&m[8])for(const d of [-1,1]){
  const target=o.hands?.[d===1?1:0];
  const x=128+d*(m[8]-15),y=174;
  let angle=d*(-.48+stride*.13);
  if(groom&&d===1)angle-=1.48+wave*.16;
  else if(target)angle=-Math.atan2(128+target.x*1254/48/unitX-x,250+target.y*1254/48/unitY-y);
  else if(k==='splash')angle-=d*(.4+wave*.18);
  else if(o.antWatch?.side===d)angle-=d*o.antWatch.wave*.7;
  c.save();c.translate(x,y);c.rotate(angle);
  c.drawImage(body,52,0,40,48,-14,-14,28,49);c.restore();
 }
 if(cast?.reach>0&&!rear){
  // Push the stone on the adult's reach beat. The shoulder remains inside
  // the shell even at full extension and uses this individual's pigment.
  c.save();c.translate(82,223);c.rotate(.62-.49*cast.reach);
  c.translate(-44*cast.reach,0);c.drawImage(body,52,0,40,48,-18,-13,57,29);
  c.restore();
 }
 c.save();c.globalAlpha*=o.bodyAlpha??1;
 c.drawImage(body,0,48,192,144,0,64,256,192);
 c.restore();
 if(!rear&&!shy)face(c,s,m,t,rest>.45?'sleepy':o.ladyGuest?.smile?'happy':o.expression,seed,still,a.coatInk);
 cover?.();
 if(rear)pivot(c,128,98,0,1.015,1.085);
 const local=fn=>{
  c.save();c.translate(128,250);c.scale(1254/48/unitX,1254/48/unitY);fn(c);c.restore();
 };
 const tilt=head+(dry?.045:0);
 switch(s){
 case 'neolbi':{
  const im=part(atlas,2);
  if(!open)pivot(c,98,106,tilt+(k==='greet'||k==='hoodnod'?.09*(1+wave):rest*.09));
  if(!(open&&o.deferFront&&o.onHood?.(c.getTransform(),im)))
   hood(c,im,{...o,open,time:t});
  break;
 }
 case 'jureong':{
  // rig.draw supplies the same sole-centred sweep as the adult.
  c.save();pivot(c,128,96,tilt*.55);
  leaf(1);leaf(0);leaf(2);
  if(o.windLeaf)local(o.windLeaf);
  c.restore();break;
 }
 case 'ridley':
  c.save();pivot(c,128,110,brush?o.leafTilt:tilt);
  leaf(1);leaf(2);c.restore();break;
 case 'bonbon':{
  leaf(2,tilt+(o.ladyGuest?.tilt||0),115,96);
  if(o.ladyGuest)local(ctx=>o.ladyGuest.draw(ctx));
  break;
 }
 case 'bosong':
  leaf(2,tilt*.7);break;
 case 'duri':{
  leaf(0,head*.6);
  // Keep the curl's upper half under the veil while the grip turns.
  const grip=reach?.grip||0,angle=(reach?.turn||0)+head*.6;
  c.save();pivot(c,200,108,angle*.72,1+.09*grip,1);
  leaf(2);
  if(reach?.held&&a.willinckiiBundle){
   c.globalAlpha*=reach.held;c.translate(220,167-6*grip);c.rotate(.26*grip);
   c.drawImage(a.willinckiiBundle,-29,-17,74,46);
  }
  c.restore();leaf(1,tilt*.44);break;
 }
 case 'superbum':{
  const side=o.side||1,fill=clamp(o.water||0);
  if(o.rainGesture){
   c.save();c.translate(128,70+o.rainGesture.dip*.5);c.scale(.53,.53);c.translate(-238,-155);
   o.rainGesture.draw(c,c.getTransform());c.restore();
  }
  leaf(1,head*.36+(nest?.skirt[0]||0));leaf(2,head*.36+(nest?.skirt[1]||0));
  if(fill>.01||k==='collect'){
   c.save();if(fold)pivot(c,128,127,0,1-.16*fold,1-.17*fold);
   pivot(c,128,90,head*.54+(nest?.crown||0));
   c.fillStyle='rgba(138,197,191,.88)';dot(c,128,77,53+fill*16,6+8*fill);
   c.fillStyle='#e9f6dc';dot(c,110+wave*15,74,13,1.8);
   if(nest?.pour>.02){
    c.translate(128+side*(53+fill*16),77);c.scale(.78,.78);
    stream(c,0,0,side>0,nest.pour,t,still);
   }
   c.restore();
  }
  break;
 }
 case 'maria':{
  // Swimming already has a waterline, entry, stroke and exit in scene.js.
  const flutter=marStep*.112;
  c.save();pivot(c,132,102,tilt*.5+flutter);
  leaf(0);leaf(1);c.restore();
  leaf(2,tilt*.5);leaf(3,tilt*.5);
  break;
 }
 case 'madi':{
  const t0=o.madiAge??t;
  const peek=o.madiClip==='peek'&&!still?16*Math.sin(Math.PI*clamp(t0/1.9)):0;
  const lift=cast?(5.6*cast.reveal+1.55*cast.leaf)*1254/48/unitY:shy?-29:walk?6:peek;
  c.translate(0,-lift);leaf(1,tilt*.42-.13*(cast?.leaf||0),122,150);
  break;
 }
 }
 c.restore();
}
return Object.freeze({files,has,draw,hood,brushTip,perches});
});
