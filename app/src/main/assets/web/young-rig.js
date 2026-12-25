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
function span(x,canopy){return canopy?clamp((x-68)/181):clamp((109-x)/108);}
function drop(k,canopy){return canopy?-44*Math.sin(k*2.2):50*k+45*Math.sin(1.8*k);}
function unfold(src,canopy,step){
 if(!step)return src;
 let arr=folds.get(src);
 if(!arr){arr=[];folds.set(src,arr);}
 if(arr[step])return arr[step];
 const w=canopy?418:344,h=canopy?256:282;
 const out=fx().canvas(Math.round(w*.64),Math.round(h*.64)),c=out.getContext('2d');
 c.scale(out.width/w,out.height/h);
 const q=step/20;
 // Keep sampling the uncut source; one shared contour per painted frame.
 const left=canopy?0:88;
 for(let x=0;x<256;x+=2){
  const f=u=>span(u,canopy);
  const at=u=>left+u+q*f(u)*(canopy?152:-80);
  const k=f(x+1),dy=q*drop(k,canopy);
  const dx=at(x),dw=at(x+2)-dx;
  c.drawImage(src,x*src.width/256,0,2*src.width/256,src.height,dx,dy,dw+.58,256);
 }
 return arr[step]={out,w,h,left};
}
function blade(c,im,state,snow,amount=0,canopy=false){
 const step=Math.round(clamp(amount)*20);
 if(!step){Leaf.draw(c,im,'bud',state,0,0,256,256,snow);return;}
 const src=Leaf.texture(im,'bud',state);
 const {out,w,h,left}=unfold(src,canopy,step);
 c.drawImage(out,-left,0,w,h);
 if(snow>0)fx().leafSnow(c,out,snow,-left,0,w,h);
 if(c.onLeafTear)Leaf.markTear({onLeafTear:points=>c.onLeafTear(points.map(([x,y])=>{
  const k=span(x,canopy),q=step/20;
  return [x+q*k*(canopy?152:-80),y+q*drop(k,canopy)];
 }))},src,0,0,256,256);
}
function hood(c,im,o){
 const q=clamp(o.open);
 blade(c,im,o.leafState||0,o.snow||0,q,true);
 if(o.rain&&q>.15){
  const t=o.reduced?0:(o.time*.97)%1;
  c.save();c.fillStyle='#a3d4d2';c.globalAlpha*=.83*(1-t);
  dot(c,232+141*q,151-36*q+t*56,3.5,5);c.restore();
 }
}
function draw(c,a,o,{cover,reach}){
 const s=o.species,m=models[s],atlas=a['bud_'+s],body=part(atlas,0);
 const k=o.kind||'idle',still=!!o.reduced,t=still?0:o.phase||0,seed=o.seed||0;
 const rear=o.rear,sit=o.sit||0,rest=o.restBlend??(['sleep','rest','moss','nightrest'].includes(k)?1:0);
 const walk=['walk','slow','run','hurry','step','avoid','duck','carry','escort'].includes(k);
 const step=still?0:Math.sin(t*(k==='slow'?6:k==='hurry'||k==='run'?11:8));
 const stride=walk?step:0,breath=still?0:Math.sin(t*2.6+seed);
 const wave=still?0:Math.sin(5*t),groom=k==='groom',rake=ease(o.rakeBlend??+(k==='rake')),swim=o.swimming||k==='swim';
 const scoop=still?.8:.55+.45*Math.sin(4*t);
 const share=ease(o.shareBlend??+(k==='share')),pour=share*(still?.75:.84+.13*wave);
 const wind=o.madiClip==='wind'||k==='wind',warm=o.madiClip==='warmth'||k==='warmth';
 const open=s==='neolbi'?clamp(o.canopy??(['umbrella','shade'].includes(k)?1:0)):0;
 const sniff=o.sniff||k==='sniff',dip=sniff?.75+.22*wave:k==='drink'||k==='feed'?.5+.14*wave:0;
 const head=still?0:(o.leafTilt||0)+stride*.036+(groom?.13*Math.sin(t*10):0)+breath*.018;
 const brush=ease(o.brushBlend??+(k==='brush')),pat=brush&&!still&&t%1.6<.9?Math.abs(Math.sin(t*Math.PI/.3)):0;
 const stretch=brush*(.32+pat*.11);
 const seat=clamp(Math.max(sit,rest)),dry=(o.leafState||0)&Leaf.DRY;
 const shy=s==='madi'&&(k==='startle'||o.madiClip==='fold'||rest>.5);
 const move=swim?wave:stride;
 const bend=(o.droop||0)*.085+dip*.14+rake*scoop*.061+seat*.086+(warm?.075:0);
 const bob=still||open?0:Math.abs(stride)*6+breath*1.25+(swim?wave*5:0);
 const fold=s==='superbum'?clamp(o.huddle||0):0;
 const unitX=m[0]/256,unitY=m[1]/256;
 c.save();c.translate(627,1065.9);c.scale(unitX,unitY);c.translate(-128,-250);
 // Feet touch the original sole even while the chest settles to sit or sleep.
 const reveal=s!=='madi'||walk||warm||wind||o.tap;
 if(reveal&&!rear)for(const d of [-1,1]){
  const x=128+m[2]*d,amount=(k==='held'?step:move)*d;
  c.save();o.tap?.(c,d,x,250,212);
  c.translate(x,212-Math.max(0,amount)*10);c.rotate(amount*(k==='held'?.46:.23));
  const fw=s==='neolbi'?29:s==='bonbon'?24:34;
  c.drawImage(body,4,1,40,47,-fw/2,-22,fw,62);c.restore();
 }
 c.translate(128,250-bob);
 c.rotate(open?0:stride*.029+dip*.09+(warm?-.10:0)+pour*.08*(o.side||1)+(k==='held'?.04*step:0));
 c.scale(1+bend*.23,1-bend);c.translate(-128,-250);
 c.translate(0,-5+13*seat);
 const leaf=(i,angle=0,x=128,y=94,sx=1,sy=1,amount=0)=>{
  c.save();if(fold)pivot(c,128,127,0,1-.16*fold,1-.17*fold);
  pivot(c,x,y,angle,sx,sy);
  blade(c,part(atlas,i+1),o.leafState||0,o.snow||0,amount);c.restore();
 };
 if(s==='neolbi')leaf(0,open?0:head*.54,126,72,1-.29*open,1-.04*open);
 if(['ridley','madi','superbum'].includes(s))leaf(0,head*.54+pour*.15*(o.side||1));
 if(s==='bonbon'||s==='bosong'){
  const mist=o.mist==null||still?0:Math.sin(Math.min(1,o.mist/4)*Math.PI);
  const fan=mist*.28+dip*.26+(groom?.11:0);
  leaf(0,head-fan,118,95);leaf(1,head+fan,140,91);
 }
 c.save();c.globalAlpha*=o.bodyAlpha??1;
 c.drawImage(body,0,48,192,144,0,64,256,192);
 c.restore();
 if(!rear&&m[8])for(const d of [-1,1]){
  const lift=groom&&d===1?65+wave*14:swim||k==='splash'?18+wave*d*22:
    brush&&d===1?brush*(92+pat*22):o.antWatch?.side===d?o.antWatch.wave*36:dip*19;
  const target=o.hands?.[d===1?1:0];
  const x=target?128+target.x*1254/48/unitX:128+d*m[8]+(d===1?brush*(28+12*pat):0);
  const y=target?250+target.y*1254/48/unitY:196-lift;
  c.save();
  if(target||lift>30||swim||k==='splash'){
   const dx=x-(128+d*(m[8]-14)),dy=y-176,length=Math.hypot(dx,dy);
   c.translate(x,y);c.rotate(-Math.atan2(dx,dy));
   c.drawImage(body,52,0,40,48,-10,-length-9,20,length+16);
  }else c.translate(x,y);
  c.rotate(d*(-.39+move*.33));
  c.drawImage(body,52,0,40,48,-12,-16,26,34);c.restore();
 }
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
 case 'jureong':
  leaf(1,head*.34);
  leaf(0,tilt*.46,129,89,1,1,rake*(.68+.32*scoop));
  leaf(2,head*.43,115,80);
  if(o.windLeaf)local(o.windLeaf);
  break;
 case 'ridley':
  leaf(1,tilt*.55);
  c.save();pivot(c,162,77,tilt+.62*stretch,1+stretch*1.65,1+stretch);
  leaf(2);
  if(pat>.8){c.fillStyle='#efcc77';dot(c,214,94,4);dot(c,224,86,2.7);}
  c.restore();break;
 case 'bonbon':
  leaf(2,tilt+(o.ladyGuest?.tilt||0));
  if(o.ladyGuest)local(ctx=>o.ladyGuest.draw(ctx));
  break;
 case 'bosong':
  leaf(2,tilt*.7+dip*.07);break;
 case 'duri':{
  leaf(0,head*.6);leaf(1,tilt*.44);
  c.save();pivot(c,177,92,head*.62+(reach?.turn||0),1,1+.68*(reach?.reach||0));
  leaf(2);
  if(reach?.held&&a.willinckiiBundle){
   c.globalAlpha*=reach.held;c.drawImage(a.willinckiiBundle,183,143,79,50);
  }
  c.restore();break;
 }
 case 'superbum':{
  const side=o.side||1,fill=clamp(o.water||0);
  if(o.rainGesture){
   c.save();c.translate(128,70+o.rainGesture.dip*.5);c.scale(.53,.53);c.translate(-238,-155);
   o.rainGesture.draw(c,c.getTransform());c.restore();
  }
  if(fill>.01||k==='collect'||share){
   c.save();if(fold)pivot(c,128,127,0,1-.16*fold,1-.17*fold);
   pivot(c,128,90,side*pour*.16);
   c.fillStyle='rgba(138,197,191,.88)';dot(c,128,77,53+fill*16,6+8*fill);
   c.fillStyle='#e9f6dc';dot(c,110+wave*15,74,13,1.8);
   if(pour){
    c.globalAlpha*=share;const x=128+side*64;c.lineCap='round';c.strokeStyle='#92ced0';
    c.beginPath();c.moveTo(x,77);c.quadraticCurveTo(x+side*72,62,x+side*82,148+wave*4);c.lineWidth=6;c.stroke();
    dot(c,x+side*83,158+wave*6,3,5);
   }
   c.restore();
  }
  leaf(1,head*.36+pour*.07*side);leaf(2,head*.36+pour*.07*side);
  break;
 }
 case 'maria':{
  const stroke=swim?.43+.32*wave:k==='splash'?.27+.18*wave:0;
  leaf(0,head*.54-stroke*.23);leaf(1,head*.54+stroke*.23);
  leaf(2,tilt*.5+stroke,123,102);leaf(3,tilt*.5-stroke,138,102);
  break;
 }
 case 'madi':{
  const t0=o.madiAge??t;
  const peek=o.madiClip==='peek'&&!still?16*Math.sin(Math.PI*clamp(t0/1.9)):0;
  const lift=wind?still?19:19+13*Math.sin(7*t0):warm?13:shy?-29:walk?6:peek;
  c.translate(0,-lift);leaf(1,tilt*.42+(wind&&!still?.083*Math.sin(7*t0):0),122,150);
  break;
 }
 }
 c.restore();
}
return Object.freeze({files,has,draw,hood});
});
