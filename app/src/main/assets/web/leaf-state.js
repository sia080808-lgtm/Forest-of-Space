(function(root,factory){const api=factory();if(typeof module==='object')module.exports=api;else root.ForestLeafState=api;})(globalThis,function(){
'use strict';
const V=()=>typeof module==='object'?require('./vitals.js'):globalThis.ForestVitals;
const DRY=1,PALE=2,TORN=4,RICH=8,WET=16;
const DAMAGE_ON=5,DAMAGE_OFF=4;
const richSpecies=new Set(['ridley','bonbon','neolbi','bosong','jureong','duri','superbum','maria','dico','madi']);

function flags(p){
 const fit=V().band(p),damage=p.damage||0;
 return (p.B<fit.lo?DRY:p.B>fit.hi?WET:0)|(p.nutrition<fit.lo?PALE:0)|
  (damage>=DAMAGE_ON||p.tornLeaves&&damage>=DAMAGE_OFF?TORN:0)|
  (richSpecies.has(p.species)&&p.nutrition>fit.hi?RICH:0);
}
function update(p){
 if((p.damage||0)>=DAMAGE_ON)p.tornLeaves=true;
 else if((p.damage||0)<DAMAGE_OFF)delete p.tornLeaves;
}

// A small raster is painted once per leaf layer and condition, then reused by the animated rig.
const cache=new WeakMap(),tearPoints=new WeakMap(),MAX_SIDE=256;
const make=(w,h)=>{
 const cv=typeof document==='undefined'?require('@napi-rs/canvas').createCanvas(w,h):document.createElement('canvas');
 cv.width=w;cv.height=h;return cv;
};
// Use a darker faded pigment where the bright leaves would blend into the garden paper.
const earthyPale=new Set(['dico','dicoYoung','madiLeaf','madiBakedLeaf']);
function layerPixels(canvas,full,recolor,split,topLeaf,preserveWater,paleBase){
 const c=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
 const src=c.getImageData(0,0,w,h),leaf=split?make(w,h):canvas,lc=leaf.getContext('2d');
 const art=split?lc.createImageData(w,h):src;
 for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i+=4){
  const r=src.data[i],g=src.data[i+1],b=src.data[i+2],a=src.data[i+3];
  // Maria's olive leaves can overlap the face along a curve. Use the
  // source palette through that whole curve instead of rectangular exclusions.
  const isLeaf=a>0&&(!full||y/h<topLeaf||(g>=96&&2*g-r-b>=14));
  if(!isLeaf)continue;
  if(split){
   art.data[i]=r;art.data[i+1]=g;art.data[i+2]=b;art.data[i+3]=a;
   src.data[i+3]=0;
  }
  if(recolor){
   const light=Math.min(1,(r+g+b)/720),tone=paleBase+Math.round(light*41);
   // The wet crown combines teal water and olive foliage in one image.
   // Leave the water and its highlights out of the bleach.
   const amount=preserveWater?smooth((g-b-47)/12):1;
   art.data[i]=r+(Math.min(255,tone+12)-r)*amount;art.data[i+1]=g+(tone+5-g)*amount;art.data[i+2]=b+(tone-17-b)*amount;
  }
 }
 if(split)c.putImageData(src,0,0);
 lc.putImageData(art,0,0);
 return leaf;
}
function tear(canvas,side,at,depth){
 const c=canvas.getContext('2d'),w=canvas.width,h=canvas.height,d=c.getImageData(0,0,w,h).data;
 let x0=w,y0=h,x1=-1,y1=-1;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(d[(y*w+x)*4+3]>175){
  x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);
 }
 if(x1<x0||y1<y0)return;
 const width=x1-x0+1,height=y1-y0+1,y=Math.round(y0+height*at);
 const from=side>0?x1:x0,to=side>0?x0:x1;
 let x=from;
 while(d[(y*w+x)*4+3]<175&&x!==to)x-=side;
 if(d[(y*w+x)*4+3]<175)return;
 // The cut starts beyond the entire outline and tapers toward the vein, so it
 // always opens at the leaf edge and can never become a hole in the head.
 const outer=from+side*5,reach=Math.min(width*depth,Math.abs(from-to)*.48),gap=Math.max(4,height*.115);
 c.save();c.globalCompositeOperation='destination-out';c.beginPath();
 c.moveTo(outer,y-gap*2);
 c.lineTo(x+side*gap,y-gap);
 c.quadraticCurveTo(x-side*reach*.28,y-gap*.75,x-side*reach,y+gap*.52);
 c.quadraticCurveTo(x-side*reach*.44,y+gap*.37,x-side*reach*.32,y+gap*.92);
 c.quadraticCurveTo(x+side*gap*.4,y+gap*1.22,outer,y+gap*2.3);
 c.closePath();c.fill();c.restore();
 return [[x-side*reach*.32,y-gap*.55],[x-side*reach*.25,y+gap*1.08]];
}
// Normalized coordinates in each source layer. The middle range stays on the
// head. Only free edges and the portion above a stem's hinge can bend.
const wiltShapes={
 madiLeaf:{base:[.36,.64],tips:[.07,.92],drop:[.45,.50],dryPad:.25},
 ridley:{base:[.33,.59],tips:[.20,.80],drop:[.16,.25],stem:[.45,.24,.085]},
 neolbiFront:{base:[.45,.70],tips:[.12,.89],drop:[.18,.24]},
 neolbiRear:{base:[.40,.73],tips:[.06,.79],drop:[.21,.03],stem:[.32,.14,-.037]},
 neolbiOpen:{base:[.45,.69],tips:[.08,.91],drop:[.16,.18]},
 jureong:{base:[.34,.55],tips:[.03,.98],drop:[.27,.29],sag:[.44,.17,.12]},
 superbumCrown:{base:[.35,.65],tips:[.04,.95],drop:[.22,.24],stem:[.49,.23,.025]},
 'skirt-left':{base:[.25,.37],tips:[.08,.36],drop:[.24,0],sag:[.57,.13,.07]},
 'skirt-right':{base:[.63,.74],tips:[.63,.93],drop:[0,.24],sag:[.57,.13,.07]},
 bosong:{base:[.38,.57],tips:[.06,.95],drop:[.18,.20],stem:[.49,.24,-.125]},
 willinckiiFronds:{base:[.40,.73],tips:[.12,.92],drop:[.13,.07]},
 maria:{base:[.44,.59],tips:[.06,.96],drop:[.25,.20],stem:[.46,.20,.04],sag:[.45,.15,.15],topLeaf:.37},
 dico:{base:[.37,.62],tips:[.19,.89],drop:[.19,.23],stem:[.86,.18,.073]},
 dicoYoung:{base:[.36,.62],tips:[.20,.79],drop:[.14,.18],stem:[.84,.20,.095]}
};
const smooth=x=>{const u=Math.max(0,Math.min(1,x));return u*u*(3-2*u);};
const curlShapes={
 // Rotate Ridley's hooked fork about the brush contact in its 1254px rig.
 ridley:[[.284,.273,.119,.096,1.24,-1],[.492,.246,.100,.088,-1.18,1],[965/1254,445/1254,.070,.054,.65,1]],
 bosong:[[.135,.252,.095,.072,.92,-1],[.312,.270,.078,.059,-.95,1],[.649,.073,.112,.079,1.13,-1],[.887,.069,.109,.071,-.94,1]],
 jureong:[[.713,.812,.085,.119,-.75,1],[.902,.861,.086,.109,.84,1]],
 willinckiiFronds:[[.16,.80,.08,.10,.66,-1],[.87,.69,.07,.08,-.62,1]],
 dicoYoung:[[.636,.113,.126,.109,-.77,1]],
 madiLeaf:[[.827,.817,.151,.157,.89,1]],
 madiTuckedLeaf:[[.813,.822,.137,.117,.92,1]],
 madiBackLeaf:[[.835,.835,.118,.100,.72,1]],
 ridleyBack:[[.402,.692,.053,.055,1.05,-1],[.525,.686,.053,.056,-1.05,1]],
 bonbonBack:[[.458,.549,.085,.080,.75,-1]],
 bosongBack:[[.409,.654,.055,.048,.57,-1],[.569,.596,.059,.063,.89,1]],
 jureongBack:[[.320,.897,.070,.081,-.90,-1],[.757,.897,.078,.076,.85,1]],
 superbumBack:[[.135,.466,.089,.103,.73,-1],[.815,.470,.097,.096,-.72,1]],
 mariaBack:[[.392,.627,.062,.079,.72,-1],[.560,.632,.067,.077,-.74,1]],
 dicoBack:[[.499,.629,.069,.073,.85,-1]],
 dicoYoungBack:[[.483,.644,.072,.072,-.88,1]]
};
const tintedRearTips={neolbiRear:[.112,.431,.097,.086,-1],neolbiBack:[.231,.598,.112,.099,-1]};
const raisedLips={
 madiLeaf:{hinge:.49,start:.65,width:.24,amount:.177},
 madiTuckedLeaf:{hinge:.59,start:.65,width:.24,amount:.145}
};
const ellisiiEdge=[[1,.64,.13,.047,.052,.082,.206,.06]];
const upturnedEdges={
 ellisiiFronds:ellisiiEdge,
 ellisiiFrondLeft:ellisiiEdge,
 neolbiFront:[[1,.74,.16,.195,.16,.17]],
 superbumCrown:[[-1,.82,.18,.086,.20,.18],[1,.82,.16,.104,.20,.18]],
 superbumWetCrown:[[-1,.83,.17,.062,.17,.13],[1,.83,.17,.072,.17,.13]],
 maria:[[-1,.67,.13,.045,.12,.09,.40,.12],[1,.67,.13,.052,.12,.09,.40,.12]],
 dico:[[-1,.50,.22,.041,.02,.066,.34,.16],[1,.73,.20,.051,.20,.094,.63,.18]]
};
// The broad pigment follows each frond into the curved tip. The underlying
// grain and veins remain visible through the colour.
const lens=(u,v,x,y,rx,ry)=>smooth(1-((u-x)/rx)**2-((v-y)/ry)**2);
const wings=(u,v,top,depth)=>smooth((Math.abs(u-.5)-.11)/.29)*smooth((top-v)/depth);
const ellisiiInk=(u,v)=>smooth((.44-.34*u-v)/.17);
const dryCrownInk=(u,v)=>wings(u,v,.51,.20);
const wetCrownInk=(u,v)=>wings(u,v,.34,.15);
const dicoInk=(u,v)=>{
 const tall=smooth((.64-v)/.58),short=smooth((.76-v)/.44);
 const side=smooth((u-.49)/.26);
 return tall*(1-side)+short*side;
};
const olive=(r,g,b)=>smooth((g-b-38)/12)*smooth((g-87)/26);
const richPigment={
 ridley:[[.23,.08,.18],(u,v)=>smooth((.39-v)/.16)],
 ellisiiFronds: [[.29,.27,.39],ellisiiInk],
 ellisiiFrondLeft: [[.29,.27,.39],ellisiiInk],
 neolbiFront: [[.38,.36,.59],(u,v)=>.34+.30*smooth((u-.22)/.68)+.36*smooth((u-.75)/.15)],
 neolbiOpen: [[.27,.25,.40],(u,v)=>.45+.55*smooth((u-.17)/.76)],
 neolbiRear: [[.13,.12,.21],(u,v)=>.25+.75*lens(u,v,.16,.41,.45,.40)],
 bosong: [[.31,.21,.40],(u,v)=>smooth((.41-v)/.29)],
 jureong: [[.37,.34,.61],(u,v)=>smooth(1-((u-.425-.34*v)/.26)**2)*smooth((.94-v)/.30)],
 jureongBack: [[.29,.26,.46],(u,v)=>lens(u,v,.51,.69,.49,.43)],
 willinckiiFronds: [[.30,.33,.43],(u,v)=>Math.max(lens(u,v,.16,.76,.33,.47),lens(u,v,.88,.64,.32,.46))],
 willinckiiCurl: [[.27,.29,.39],(u,v)=>lens(u,v,.87,.87,.32,.32)],
 duriBack: [[.25,.28,.40],(u,v)=>Math.max(lens(u,v,.19,.72,.36,.39),lens(u,v,.82,.66,.35,.40))],
 superbumCrown: [[.27,.24,.44],dryCrownInk],
 superbumWetCrown: [[.27,.24,.44],wetCrownInk],
 superbumBack: [[.24,.21,.37],(u,v)=>wings(u,v,.61,.22)],
 maria: [[.21,.25,.46],(u,v)=>(.32+.68*smooth(Math.abs(u-.50)/.22))*smooth((.38-v)/.22)],
 mariaBack: [[.18,.22,.37],(u,v)=>lens(u,v,.50,.62,.23,.22)],
 dico: [[.23,.32,.47],dicoInk],
 dicoYoung: [[.22,.29,.36],(u,v)=>lens(u,v,.51,.17,.38,.37)],
 dicoBack: [[.20,.27,.40],(u,v)=>lens(u,v,.50,.62,.14,.16)],
 dicoYoungBack: [[.18,.23,.31],(u,v)=>lens(u,v,.50,.65,.15,.15)],
 madiLeaf: [[.34,.31,.52],(u)=>.65+.35*smooth((u-.36)/.55)],
 madiTuckedLeaf: [[.34,.31,.52],(u,v,r,g,b)=>(.65+.35*smooth((u-.36)/.55))*
  smooth((v-.42)/.14)*smooth((.91-v)/.09)*olive(r,g,b)],
 madiBackLeaf: [[.24,.21,.39],(u,v,r,g,b)=>lens(u,v,.52,.69,.61,.31)*olive(r,g,b)]
};
function tintFronds(canvas,[strength,mask]){
 const {width:w,height:h}=canvas,c=canvas.getContext('2d'),image=c.getImageData(0,0,w,h);
 const pixels=image.data;
 for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i+=4){
  if(!pixels[i+3])continue;
  const coverage=mask((x+.5)/w,(y+.5)/h,pixels[i],pixels[i+1],pixels[i+2]);
  for(let k=0;k<3;k++)pixels[i+k]*=1-strength[k]*coverage;
 }
 c.putImageData(image,0,0);
}
function curlPoint(x,y,tips,reversed){
 for(const [cx,cy,rx,ry,turn,side] of tips){
  const dx=(x-cx)/rx,dy=(y-cy)/ry,radius=Math.hypot(dx,dy);
  if(radius>=1)continue;
  const falloff=smooth((1-radius)*2.8),angle=turn*falloff*(reversed?-1:1);
  const u=dx*Math.cos(angle)-dy*Math.sin(angle),v=dx*Math.sin(angle)+dy*Math.cos(angle);
  return [cx+u*rx,cy+v*ry,side*u,radius];
 }
 return null;
}
// Shade the turned underside and leave a restrained highlight along the fold.
function foldInk(pixels,i,edge,radius,ridley=false){
 const taper=smooth((1-radius)*4);
 if(ridley){
  const olive=smooth((edge+.30)/.86)*taper;
  pixels[i]*=1-.41*olive;pixels[i+1]*=1-.25*olive;pixels[i+2]*=1-.35*olive;
  return;
 }
 const underside=smooth((edge-.04)/.56)*taper;
 const ridge=(smooth((edge+.34)/.26)-smooth((edge+.05)/.32))*taper;
 for(let channel=0;channel<3;channel++){
  const value=pixels[i+channel];
  pixels[i+channel]=value*(1-.16*underside)+(255-value)*.14*ridge;
 }
}
function curl(canvas,tips,points,ridley){
 const {width:w,height:h}=canvas,c=canvas.getContext('2d'),image=c.getImageData(0,0,w,h),dst=image.data,src=dst.slice();
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const tip=curlPoint((x+.5)/w,(y+.5)/h,tips,true);
  if(!tip)continue;
  const [u,v,edge,radius]=tip,i=(y*w+x)*4;
  dst[i+3]=0;
  interpolate(src,dst,w,h,u*w-.5,v*h-.5,i);
  if(dst[i+3])foldInk(dst,i,edge,radius,ridley);
 }
 c.putImageData(image,0,0);
 return points?.map(([x,y])=>{
  const tip=curlPoint(x/w,y/h,tips,false);
  return tip?[tip[0]*w,tip[1]*h]:[x,y];
 });
}
function tintRearTip(canvas,[cx,cy,rx,ry,side]){
 const {width:w,height:h}=canvas,c=canvas.getContext('2d'),image=c.getImageData(0,0,w,h);
 const pixels=image.data;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=(y*w+x)*4;
  if(!pixels[i+3])continue;
  const dx=((x+.5)/w-cx)/rx,dy=((y+.5)/h-cy)/ry,radius=Math.hypot(dx,dy);
  if(radius<1)foldInk(pixels,i,side*dx+dy*.38,radius);
 }
 c.putImageData(image,0,0);
}
function turnUpEdges(canvas,edges,points){
 const {width:w,height:h}=canvas,c=canvas.getContext('2d'),image=c.getImageData(0,0,w,h);
 const dst=image.data,src=dst.slice();
 for(const [side,start,span,height,base,blend,end=2,falloff=1] of edges){
  const foldAt=v=>smooth((v-base)/blend)*smooth((end-v)/falloff);
  for(let x=0;x<w;x++){
   const u=(x+.5)/w,tip=smooth(((side>0?u:1-u)-start)/span);
   if(!tip)continue;
   for(let y=Math.ceil(base*h-.5);y<h;y++){
    const v=(y+.5)/h,fold=foldAt(v),i=(y*w+x)*4;
    if(!fold)continue;
    dst[i+3]=0;
    interpolate(src,dst,w,h,x,y+h*height*tip*fold,i);
    if(dst[i+3]){
     const shadow=tip*fold;
     dst[i]*=1-.25*shadow;dst[i+1]*=1-.24*shadow;dst[i+2]*=1-.31*shadow;
    }
   }
  }
  // A tear stitches to the same point on the turned leaf.
  points=points?.map(([x,y])=>{
   const u=x/w,shift=height*smooth(((side>0?u:1-u)-start)/span),original=y/h;
   let lo=original-shift,hi=original;
   for(let i=0;i<10;i++){
    const v=(lo+hi)/2;
    if(v+shift*foldAt(v)<original)lo=v;
    else hi=v;
   }
   return [x,h*(lo+hi)/2];
  });
 }
 c.putImageData(image,0,0);
 return points;
}
function liftLips(canvas,{hinge,start,width,amount},points){
 const {width:w,height:h}=canvas,c=canvas.getContext('2d'),image=c.getImageData(0,0,w,h);
 const dst=image.data,src=dst.slice(),span=1-hinge;
 // The free right edge rises about its attachment, leaving the eye arch intact.
 const lift=x=>amount*smooth((x-start)/width);
 for(let x=0;x<w;x++){
  const shift=lift((x+.5)/w);
  if(!shift)continue;
  for(let y=Math.ceil(hinge*h-.5);y<h;y++){
   const dy=(y+.5)/h-hinge,i=(y*w+x)*4;
   dst[i+3]=0;
   if(dy>=span-shift)continue;
   // Invert dy = span*t - shift*t² so the new contour never leaves a gap in the leaf.
   const t=2*dy/(span+Math.sqrt(span*span-4*shift*dy));
   interpolate(src,dst,w,h,x,(hinge+t*span)*h-.5,i);
  }
 }
 c.putImageData(image,0,0);
 return points?.map(([x,y])=>[x,y-h*lift(x/w)*Math.pow(Math.max(0,y/h-hinge)/span,2)]);
}
function wilt(canvas,leaf,shape,points){
 const w=leaf.width,h=leaf.height,c=canvas.getContext('2d');
 const src=leaf.getContext('2d').getImageData(0,0,w,h).data,out=c.createImageData(w,h);
 const [hinge,fold,lean]=shape.stem||[0,0,0], [start,fall,pinch]=shape.sag||[1,0,0];
 const yAt=y=>y+(y<hinge?fold*(hinge-y)**2/hinge:0)+(y>start?fall*(y-start)*(1-y):0);
 const top=yAt(0);
 // Invert the stem and lower-leaf bend once per row. The sideways tip drop
 // samples between these rows, avoiding the gaps of separately drawn strips.
 const rows=Array.from({length:h+1},(_,i)=>{
  const target=i/h;let lo=0,hi=1;
  if(target<=top)return 0;
  if(!fold&&!fall)return target;
  for(let j=0;j<14;j++){const y=(lo+hi)/2;if(yAt(y)<target)lo=y;else hi=y;}
  return (lo+hi)/2;
 });
 const [left,right]=shape.base,[lTip,rTip]=shape.tips,[lDrop,rDrop]=shape.drop;
 const dropAt=u=>u<left?lDrop*smooth((left-u)/(left-lTip||1)):rDrop*smooth((u-right)/(rTip-right||1));
 for(let x=0;x<w;x++){
  const u=(x+.5)/w,drop=dropAt(u);
  for(let y=0;y<h;y++){
   const target=((y+.5)/h-drop)/(1-drop);
   if(target<top)continue;
   const row=target*h,inRow=Math.floor(row),blend=row-inRow;
   const sy=rows[inRow]*(1-blend)+rows[inRow+1]*blend;
   const shift=lean*smooth((hinge-sy)/(hinge||1)),inset=pinch*smooth((sy-start)/(1-start||1));
   const sx=(u-shift-inset)/(1-2*inset);
   interpolate(src,out.data,w,h,sx*w-.5,sy*h-.5,(y*w+x)*4);
  }
 }
 // The output is an independently warped leaf overlay. The original body
 // pixels of a flat sprite remain beneath it.
 const bent=make(w,h);bent.getContext('2d').putImageData(out,0,0);c.drawImage(bent,0,0);
 return points?.map(([x,y])=>{
  const v=y/h,inset=pinch*smooth((v-start)/(1-start||1));
  const u=x/w*(1-2*inset)+lean*smooth((hinge-v)/(hinge||1))+inset;
  const drop=dropAt(u);
  return [u*w,(yAt(v)*(1-drop)+drop)*h];
 });
}
function interpolate(src,dst,w,h,x,y,to){
 const x0=Math.floor(x),y0=Math.floor(y),rx=x-x0,ry=y-y0;
 let red=0,green=0,blue=0,alpha=0;
 for(let dy=0;dy<=1;dy++)for(let dx=0;dx<=1;dx++){
  const px=x0+dx,py=y0+dy;
  if(px<0||px>=w||py<0||py>=h)continue;
  const from=(py*w+px)*4,weight=(dx?rx:1-rx)*(dy?ry:1-ry)*src[from+3];
  alpha+=weight;red+=weight*src[from];green+=weight*src[from+1];blue+=weight*src[from+2];
 }
 if(alpha){dst[to]=red/alpha;dst[to+1]=green/alpha;dst[to+2]=blue/alpha;dst[to+3]=alpha;}
}
// Each nick starts at the actual edge nearest its anchor. The inward angle is
// in screen degrees; depth and opening are fractions of the shorter texture side.
const ellisiiDamage={
 cuts:[[.24,.18,45,.064,.045],[.30,.105,62,.070,.048],[.42,.06,72,.043,.033]],
 patch:[.62,.128,-18,.145]
};
const damageArt={
 ridley:{
  cuts:[[.25,.22,53,.047,.039],[.382,.145,96,.038,.032],[.566,.214,148,.051,.040]],
  patch:[.349,.537,-17,.105]
 },
 ellisiiFronds:ellisiiDamage,
 ellisiiFrondLeft:ellisiiDamage,
 neolbiFront:{cuts:[[.668,.227,69,.048,.042],[.594,.235,112,.029,.027]],patch:[.315,.533,15,.112]},
 neolbiOpen:{cuts:[[.668,.132,71,.044,.037],[.607,.142,108,.027,.023]],patch:[.380,.467,10,.095]},
 bosong:{
  cuts:[[.967,.039,151,.062,.048],[.514,.082,35,.050,.038],[.079,.230,53,.044,.034]],
  patch:[.609,.572,-9,.142]
 },
 jureong:{
  cuts:[[.439,.031,74,.078,.058],[.504,.073,112,.069,.044],[.595,.211,153,.054,.042]],
  patch:[.535,.299,10,.111]
 },
 willinckiiFronds:{
  cuts:[[.442,.101,73,.046,.042],[.49,.091,98,.059,.045],[.63,.081,104,.051,.040]],
  patch:[.625,.215,12,.112]
 },
 superbumCrown:{
  cuts:[[.166,.171,39,.099,.061],[.201,.123,62,.056,.040],[.641,.091,112,.060,.035],[.878,.324,146,.097,.063]],
  patch:[.753,.285,3,.126]
 },
 superbumWetCrown:{
  cuts:[[.171,.157,39,.081,.049],[.201,.109,64,.055,.036],[.653,.074,109,.057,.033],[.881,.257,145,.080,.047]],
  patch:[.752,.226,3,.118]
 },
 dico:{
  cuts:[[.255,.155,38,.108,.084],[.168,.446,8,.068,.055],[.819,.324,152,.103,.074]],
  patch:[.689,.555,10,.134]
 },
 dicoYoung:{
  cuts:[[.638,.035,108,.081,.057],[.320,.178,27,.065,.049]],
  patch:[.556,.472,-6,.135]
 },
 maria:{
  cuts:[[.877,.710,168,.043,.048],[.915,.748,163,.036,.041]],
  patch:[.808,.707,-6,.077],
  scuff:[[.823,.767],[.832,.760],[.840,.756]]
 }
};
const madiDamage={
 madiLeaf:{edge:[1,.48,.27],cuts:[],patch:[.76,.68,12,.29]},
 madiBackLeaf:{edge:[-1,.66,.17],cuts:[],patch:[.22,.71,-12,.20]}
};
const unchangedWhenTorn=new Set(['neolbiRear','ellisiiFrondRight','ellisiiLeaf','skirt-left','skirt-right']);
function clothOutline(c,left,top,w,h){
 const right=left+w,bottom=top+h,r=h*.27;
 c.beginPath();c.moveTo(left+r,top);c.lineTo(right-r,top);
 c.quadraticCurveTo(right,top,right,top+r);c.lineTo(right,bottom-r);
 c.quadraticCurveTo(right,bottom,right-r,bottom);c.lineTo(left+r,bottom);
 c.quadraticCurveTo(left,bottom,left,bottom-r);c.lineTo(left,top+r);
 c.quadraticCurveTo(left,top,left+r,top);c.closePath();
}
function paintDamage(canvas,art,artHeight=canvas.height){
 const {width:w,height:h}=canvas,c=canvas.getContext('2d'),unit=Math.min(w,artHeight);
 const pixels=c.getImageData(0,0,w,h).data;
 const alpha=(x,y)=>{
  const ix=Math.round(x),iy=Math.round(y);
  return ix<0||iy<0||ix>=w||iy>=h?0:pixels[(iy*w+ix)*4+3];
 };
 let points;
 for(const [u,v,angle,length,opening] of art.cuts){
  const x=u*w,y=v*artHeight,a=angle*Math.PI/180,dx=Math.cos(a),dy=Math.sin(a);
  const width=opening*unit,depth=length*unit;
  const radius=Math.ceil(unit*.1);
  // Probe across the contour in the intended cutting direction. Do not create
  // an interior hole if the edge is absent in this canopy pose.
  let best=null;
  for(let i=-radius;i<=radius;i++){
   if(alpha(x+i*dx,y+i*dy)<115&&alpha(x+(i+2)*dx,y+(i+2)*dy)>175&&
    (best===null||Math.abs(i)<Math.abs(best)))best=i;
  }
  if(best===null)continue;
  const px=x+best*dx,py=y+best*dy;
  const to=(along,across)=>[px+dx*along-dy*across,py+dy*along+dx*across];
  if(alpha(...to(depth,.08*width))<175)continue;
  const top=[-.57*width,-.54*width],base=[-.57*width,.48*width];
  c.save();c.translate(px,py);c.rotate(a);
  c.globalCompositeOperation='destination-out';
  c.beginPath();c.moveTo(...top);c.lineTo(width*.14,-width*.34);
  c.lineTo(depth*.45,-width*.23);c.lineTo(depth*.60,-width*.28);c.lineTo(depth,width*.08);
  c.quadraticCurveTo(depth*.64,width*.22,width*.20,width*.28);
  c.lineTo(...base);c.closePath();c.fill();
  c.globalCompositeOperation='source-atop';
  c.strokeStyle='rgba(243,221,166,.58)';c.lineWidth=Math.max(.65,unit*.004);
  c.lineCap='round';c.beginPath();c.moveTo(width*.12,-width*.39);
  c.lineTo(depth*.46,-width*.29);c.lineTo(depth*.61,-width*.33);c.stroke();c.restore();
  points??=[to(depth*.45,-width*.26),to(depth*.45,width*.29)];
 }
 if(art.scuff){
  c.save();c.globalCompositeOperation='source-atop';c.strokeStyle='rgba(118,82,68,.82)';
  c.lineWidth=Math.max(.65,unit*.004);c.lineCap='round';c.beginPath();
  for(const [i,[u,v]] of art.scuff.entries()){
   if(i===0)c.moveTo(u*w,v*artHeight);else c.lineTo(u*w,v*artHeight);
  }
  c.stroke();c.restore();
 }
 const [u,v,angle,extent]=art.patch,x=u*w,y=v*artHeight;
 if(alpha(x,y)>215){
  const length=unit*extent,width=length*.36;
  c.save();c.translate(x,y);c.rotate(angle*Math.PI/180);
  c.globalCompositeOperation='source-atop';c.lineWidth=Math.max(.55,unit*.003);
  for(const [turn,color] of [[-.76,'#cdbb98'],[.79,'#eee0bc']]){
   c.save();c.rotate(turn);
   c.fillStyle='rgba(86,63,42,.26)';
   clothOutline(c,-length*.51,-width*.44,length*1.02,width*1.07);c.fill();
   c.fillStyle=color;c.strokeStyle='#a39674';
   clothOutline(c,-length/2,-width/2,length,width);c.fill();c.stroke();
   c.fillStyle='rgba(255,246,222,.65)';c.fillRect(-length*.14,-width*.34,length*.28,width*.68);
   c.strokeStyle='rgba(112,75,46,.68)';c.lineWidth=Math.max(.75,width*.075);
   for(const sign of [-1,1]){
    c.beginPath();c.moveTo(length*sign*.34,-width*.2);c.lineTo(length*sign*.34,width*.2);c.stroke();
   }
   c.restore();
  }
  c.restore();
 }
 return points;
}
function wash(leaf,state,basin){
 const ctx=leaf.getContext('2d'),image=ctx.getImageData(0,0,leaf.width,leaf.height),px=image.data;
 const wet=!!(state&WET);
 for(let i=0;i<px.length;i+=4){
  if(!px[i+3])continue;
  const r=px[i],g=px[i+1],b=px[i+2],coverage=basin?smooth((g-b-40)/14):1;
  if(!coverage)continue;
  // Vary the wash from root to tip. Multiplicative shadows retain the veins.
  const y=Math.floor(i/4/leaf.width)/leaf.height;
  const alpha=coverage*(.36+.64*smooth((.84-y)/.69));
  if(wet){
   px[i]=r*(1-.30*alpha);px[i+1]=g*(1-.095*alpha);
   px[i+2]=b+(g-b)*alpha*.91;
  }else{
   px[i]=r+(245-r)*alpha*.32;px[i+1]=g*(1-alpha*.14);px[i+2]=b*(1-alpha*.19);
  }
 }
 ctx.putImageData(image,0,0);
}
function texture(src,key,state,rect){
 if(unchangedWhenTorn.has(key))state&=~TORN;
 if(!curlShapes[key]&&!upturnedEdges[key]&&!tintedRearTips[key]&&!richPigment[key])state&=~RICH;
 if(!src||!state)return src;
 const id=key+'|'+state+(rect?'|'+rect.join(','):'');
 let entries=cache.get(src);if(!entries){entries=new Map();cache.set(src,entries);}
 if(entries.has(id))return entries.get(id);
 const r=rect||[0,0,src.width,src.height],k=Math.min(1,MAX_SIDE/Math.max(r[2],r[3]));
 const wetCrown=key==='superbumWetCrown',leafKey=wetCrown?'superbumCrown':key;
 const shape=wiltShapes[leafKey],full=shape?.topLeaf!=null,dry=!!(state&DRY)&&!!shape;
 const w=Math.max(1,Math.round(r[2]*k)),artHeight=Math.max(1,Math.round(r[3]*k));
 // A low frond needs transparent room below it to bend without moving its attachment.
 const padding=dry?Math.round(artHeight*(shape.dryPad||0)):0;
 const h=artHeight+padding,canvas=make(w,h),c=canvas.getContext('2d');
 c.drawImage(src,...r,0,0,w,artHeight);
 const apart=full||dry;
 const paleBase=key==='maria'?180:earthyPale.has(key)?171:168;
 const leaf=apart||state&PALE?layerPixels(canvas,full,!!(state&PALE),apart,dry?shape.topLeaf:0,wetCrown,paleBase):canvas;
 let points=null;
 if(state&RICH&&richPigment[key])tintFronds(leaf,richPigment[key]);
 // Only tint isolated foliage. Keep the painted body and the water in the
 // Superbum basin intact. The cached texture follows each moving frond.
 if(state&(DRY|WET)&&!key.endsWith('Back')&&(!key.startsWith('madi')||key==='madiLeaf')){
  wash(leaf,state,wetCrown);
 }
 if(state&TORN){
  if(damageArt[key])points=paintDamage(leaf,damageArt[key],artHeight);
  else if(madiDamage[leafKey]){
   const art=madiDamage[leafKey];
   points=tear(leaf,...art.edge);
   paintDamage(leaf,art,artHeight);
  }
 }
 if(state&RICH){
  if(curlShapes[key])points=curl(leaf,curlShapes[key],points,key==='ridley'||key==='ridleyBack');
  if(upturnedEdges[key])points=turnUpEdges(leaf,upturnedEdges[key],points);
  if(tintedRearTips[key])tintRearTip(leaf,tintedRearTips[key]);
  if(raisedLips[key])points=liftLips(leaf,raisedLips[key],points);
 }
 if(apart){
  if(dry)points=wilt(canvas,leaf,shape,points);
  else c.drawImage(leaf,0,0);
 }
 if(points)tearPoints.set(canvas,points.map(([x,y])=>[x/w,y/h]));
 entries.set(id,canvas);
 // Canopy sheets share an image across 21 frames; keep the small cache bounded even with all combinations.
 if(entries.size>48)entries.delete(entries.keys().next().value);
 return canvas;
}
function markTear(c,im,x,y,w,h){
 const points=c.onLeafTear&&tearPoints.get(im);
 if(points)c.onLeafTear(points.map(([u,v])=>[x+u*w,y+v*h]));
}
function draw(c,src,key,state,x,y,w=src?.width,h=src?.height,snow=0){
 if(!src)return;
 const im=texture(src,key,state),pad=wiltShapes[key]?.dryPad;
 const artHeight=pad&&(state&DRY)?Math.max(1,Math.round(src.height*Math.min(1,MAX_SIDE/Math.max(src.width,src.height)))):im.height;
 const drawHeight=h*im.height/artHeight;
 c.drawImage(im,x,y,w,drawHeight);
 if(snow>0)(typeof module==='object'?require('./world-effects.js'):globalThis.ForestEffects).leafSnow(c,im,snow,x,y,w,drawHeight);
 markTear(c,im,x,y,w,drawHeight);
}
return Object.freeze({DRY,PALE,TORN,RICH,WET,DAMAGE_ON,DAMAGE_OFF,flags,update,texture,markTear,draw});
});
