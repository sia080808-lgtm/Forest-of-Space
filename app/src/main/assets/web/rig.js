(function(root,factory){const api=factory();if(typeof module==='object')module.exports=api;else root.ForestRig=api;})(globalThis,function(){
'use strict';
const Leaf=typeof module==='object'?require('./leaf-state.js'):globalThis.ForestLeafState;
const Neolbi=typeof module==='object'?require('./neolbi.js'):globalThis.ForestNeolbi;
const Superbum=typeof module==='object'?require('./superbum.js'):globalThis.ForestSuperbum;
const MadiRig=typeof module==='object'?require('./madi-rig.js'):globalThis.MadiRig;
const MadiMotion=typeof module==='object'?require('./madi-motion.js'):globalThis.MadiMotion;
const Species=typeof module==='object'?require('./species-rig.js'):globalThis.ForestSpeciesRig;
const Art=typeof module==='object'?require('./creature-art.js'):globalThis.ForestCreatureArt;
const effects=()=>typeof module==='object'?require('./world-effects.js'):globalThis.ForestEffects;
const Young=typeof module==='object'?require('./young-rig.js'):globalThis.ForestYoung;
const files=Object.freeze({...Young?.files,editionLeaves:'assets/forest/edition-leaves.webp',maria:'assets/forest/species/maria.webp',dico:'assets/forest/species/dico.webp',dicoYoung:'assets/forest/species/dico-young.webp',sporeCapsules:'assets/forest/spore-capsules.webp',...Species.files,...MadiRig.files,...Neolbi.files,...Superbum.files,...(Art?.ANT_FILES||{}),rigBody:'assets/forest/rig/body.png',rigLeaves:'assets/forest/rig/leaves.png',rigLegLeft:'assets/forest/rig/leg-left.png',rigLegRight:'assets/forest/rig/leg-right.png',rigPalm:'assets/forest/rig/palm.png',rigFace:'assets/forest/rig/face.png'});
// Species share the intact-body invariant; armless Neolbi uses its dedicated leaf/foot rig.
// Species-specific art may replace these independent layers without replacing the motion renderer.
const definition=Object.freeze({width:1254,height:1254,body:'rigBody',leaves:'rigLeaves',legs:Object.freeze(['rigLegLeft','rigLegRight']),palm:'rigPalm'});
const WALKING_KINDS=['walk','slow','hurry','run','duck','step','avoid'];
function pose(kind,t,reduced=false,wiggle=0){
 if(reduced)return {left:0,right:0,bob:0,reach:0,stroke:0,swing:0};
 const moving=WALKING_KINDS.includes(kind),speed=kind==='run'?12:kind==='hurry'?10:kind==='slow'?6:8,wave=moving?Math.sin(t*speed):0;
 const cycle=((t%4)+4)%4,reach=kind==='groom'?(cycle<.8?Math.sin(cycle/.8*Math.PI/2):cycle<2.8?1:cycle<3.6?Math.cos((cycle-2.8)/.8*Math.PI/2):0):0;
 return {left:wave*.32+wiggle*.12,right:-wave*.32-wiggle*.12,bob:-Math.abs(wave)*13,reach,stroke:reach===1?Math.sin(cycle*9)*8:0,swing:wave*.08};
}
// Replace only the boxes that contain baked facial marks, matching each row
// to its untouched skin at either side. All poses reuse the same clean face.
function eraseFace(data,boxes,top=0){
 const {width,data:pixels}=data;
 for(const [x0,y0,x1,y1] of boxes){
  for(let y=y0;y<y1;y++){
   const row=(y-top)*width;
   for(let k=0;k<3;k++){
    let left=0,right=0;
    for(let n=2;n<=4;n++){
     left+=pixels[(row+x0-n)*4+k];
     right+=pixels[(row+x1+n)*4+k];
    }
    for(let x=x0;x<x1;x++){
     const u=(x-x0+1)/(x1-x0+1);
     pixels[(row+x)*4+k]=(left*(1-u)+right*u)/3;
    }
   }
  }
 }
}
const mariaSkin=new WeakMap();
const mariaSnowCaps=new WeakMap();
function mariaSnowCap(c,leaf,image,snow,join){
 if(!(snow>0))return;
 let cap=mariaSnowCaps.get(leaf);
 if(!cap){
  const h=Math.ceil(leaf.height*join/image.height);
  cap=effects().canvas(leaf.width,h);cap.getContext('2d').drawImage(leaf,0,0,leaf.width,h,0,0,leaf.width,h);
  mariaSnowCaps.set(leaf,cap);
 }
 effects().leafSnow(c,cap,snow,0,0,image.width,join);
}
function mariaWithoutFace(image){
 const cached=mariaSkin.get(image);
 if(cached)return cached;
 const canvas=effects().canvas(image.width,image.height),c=canvas.getContext('2d');
 c.drawImage(image,0,0);
 const data=c.getImageData(0,0,canvas.width,canvas.height);
 eraseFace(data,[[321,360,352,419],[416,359,444,418],[377,413,400,427]]);
 c.putImageData(data,0,0);
 if(image.coatSource)canvas.coatSource=image.coatSource;
 mariaSkin.set(image,canvas);return canvas;
}
function drawMaria(c,image,{ink,kind,phase,reduced,expression,cover,sit,droop,snow,wetFilm,leafState,leafTilt,tap,sporeSprout}){
 // Coordinates are in the same 1254-unit rig as the other friends; the visible
 // body is 594 units across, and the extra width belongs to the dangling leaves.
 const stride=pose(kind,phase,reduced).left;
 const shift=reduced?0:Math.sin(phase*2)*5;
 const flutter=stride*.112;
 const blink=!reduced&&phase%4.9>4.75;
 const newFace=['sleepy','happy','sad','focused','surprised'].includes(expression)||blink;
 const k=594/309,leaf=Leaf.texture(newFace?mariaWithoutFace(image):image,'maria',leafState);
 const sx=leaf.width/image.width,sy=leaf.height/image.height;
 const paintLeaf=(x,y,w,h)=>c.drawImage(leaf,x*sx,y*sy,w*sx,h*sy,x,y,w,h);
 const paint=(x,y,w,h,dx=x,dy=y)=>c.drawImage(image,x,y,w,h,dx,dy,w,h);
 c.save();c.translate(627,1065.9);c.scale(k,k);c.translate(-345.5,-581);
 for(const [i,x,w] of [[-1,235,73],[1,380,73]]){c.save();tap?.(c,i,x+w/2,581,548);paint(x,537,w,48,x+stride*i*8,537-Math.max(0,stride*i)*24);c.restore();}
 c.translate(0,sit*20+droop*15-Math.abs(stride)*10);
 // Tilt at the centre of the head wrap, never at the corner of the texture.
 c.translate(362,403);c.rotate((expression==='focused'?.052:0)+shift*.0015+stride*.048);c.translate(-362,-403);
 leafTilt=(leafTilt||0)+flutter;
 const join=326;
 // Only the feet move separately below row 554. Keep both outer leaf
 // tips intact in the same draw, avoiding a seam at fractional scales.
 const lowerLeaves=top=>{
  c.save();c.beginPath();
  c.rect(0,top,656,554-top);c.rect(0,554,190,46);c.rect(510,554,146,46);
  c.clip();paintLeaf(0,top,656,600-top);c.restore();
 };
 if(leafTilt){
  // The shear is zero at the join. Overlap by two source pixels so
  // fractional walking scales cannot expose a line of background.
  const bend=leafTilt*.48;
  c.save();c.transform(1,0,-bend,1,bend*join,0);
  paintLeaf(0,0,656,join+2);mariaSnowCap(c,leaf,image,snow,join);c.restore();
  lowerLeaves(join);
 }else {lowerLeaves(0);mariaSnowCap(c,leaf,image,snow,join);}
 sporeSprout?.(c,{x:355.4+(leafTilt||0)*.48*(join-223.1),y:223.1,scale:k});
 Leaf.markTear(c,leaf,0,0,image.width,image.height);
 if(cover){
  cover();paintLeaf(302,354,145,55);
 }
 if(newFace){
  c.strokeStyle=c.fillStyle=ink||'#ecdfc5';c.lineWidth=5.5;c.lineCap='round';
  for(const [side,x] of [[-1,345],[1,423]]){
   const y=expression==='focused'&&side<0?392:388;
   c.beginPath();
   if(expression==='sleepy'||expression==='happy'||blink){
    c.moveTo(x-8,y);c.quadraticCurveTo(x,y+(expression==='happy'?-7:6),x+8,y);
   }else{c.moveTo(x,y-9);c.lineTo(x+1,y+(expression==='surprised'?14:8));}
   c.stroke();
   const closed=expression==='sleepy'||expression==='happy'||blink;
   const edge=x+(closed?side*6:0),lid=y-(closed?0:7);
   c.lineWidth=2.35;c.beginPath();
   for(let j=0;j<3;j++){
    c.moveTo(edge,lid+2*j);c.quadraticCurveTo(edge+side*(4+j*2),lid+j*2,edge+side*(6+3*j),lid-8+4*j);
   }
   c.stroke();c.lineWidth=5.5;
  }
  c.beginPath();c.ellipse(387,417,expression==='surprised'?5:7,expression==='surprised'?6:2,0,0,Math.PI*2);c.fill();
 }
 if(wetFilm){
  c.globalAlpha=Math.min(.72,wetFilm*.75);c.fillStyle='#c7dbd0';
  for(const [x,y,r] of [[210,94,11],[275,51,8],[448,88,9],[510,124,5]]){
   c.beginPath();c.ellipse(x,y,r,r*.56,-.3,0,Math.PI*2);c.fill();
  }
 }
 c.restore();
}
const DICO={
 adult:{
  key:'dico',leafHeight:286,face:[[122,344,139,389],[197,344,215,389],[155,383,184,396]],
  eyes:[[129.5,366.5],[206,366.5]],mouth:[169,389],stroke:8,eyeHeight:30,
  feet:[[84,487,132,498],[200,498,248,486]],rootOverlap:13
 },
 young:{
  key:'dicoYoung',leafHeight:193,face:[[59,256,73,287],[110,255,123,287],[77,284,102,296]],
  eyes:[[65.9,272],[116,272]],mouth:[89.4,289.6],stroke:5.5,eyeHeight:18,
  feet:[[38,352,76,364],[119,364,157,351]],rootOverlap:9
 }
};
const dicoLayers=new WeakMap();
function dicoFoot(E,image,[x,y0,end,y1],overlap){
 const w=end-x+1,py=(y0+y1)*.5-overlap*.4,y=Math.min(y0,y1)-overlap,h=image.height-y;
 const canvas=E.canvas(w,h),c=canvas.getContext('2d');
 c.beginPath();c.moveTo(0,overlap);c.quadraticCurveTo(w*.5,-overlap,w,overlap);
 c.lineTo(w,h);c.lineTo(0,h);c.closePath();c.clip();
 c.drawImage(image,-x,-y);
 return {canvas,x,y,px:x+w*.5,py};
}
// All paths use the original artwork coordinates, independent of coat colour.
// The whole dome and the hands use uninterrupted skin from the same baked
// coat, including the parts hidden by the two locks. Never sample the leaf rim.
const dicoShape={
 young:{
  body:'M15 302 C15 257 54 213 105 213 C157 213 180 251 180 299 C180 352 151 364 94 364 C39 364 15 351 15 302Z',
  skin:[78,244,66,99,14,212,167,153],grain:[99,306,47,45],
  hands:[[0,295,36,39,3,309,11,15],[165,302,35,37,184,313,10,17]],
  rear:'M0 0 H229 V182 H143 C141 196 141 209 133 216 C123 226 96 228 83 217 Q72 210 72 182 H0Z',
  root:[73,182,68,3,45],
  front:[
   [27,180,127,92,'M57 226 C59 207 65 197 82 194 Q93 193 102 186 Q106 183 113 190 Q116 195 128 196 C143 196 150 209 148 228 Q131 217 109 219 C80 224 85 238 74 242 C62 262 54 270 42 264 Q27 258 33 241Z'],
   [118,210,111,116,'M131 222 Q144 222 155 227 C187 228 193 253 229 271 V306 L192 305 L185 299 C182 318 171 325 160 320 Q144 314 155 291 C173 255 158 236 131 222Z']
  ]
 },
 adult:{
  body:'M52 424 C38 344 92 295 168 297 C246 298 293 344 282 424 C278 485 249 498 168 498 C88 498 55 478 52 424Z',
  skin:[86,347,162,130,40,294,254,205],grain:[168,404,82,84],
  hands:[[26,420,54,46,36,440,12,15],[256,413,50,50,282,432,10,20]],
  rear:'M0 0 H345 V291 H237 C240 308 246 324 222 334 Q164 353 112 330 C87 319 89 306 88 291 H0Z',
  root:[90,291,145,4,54],
  front:[
   [0,289,185,156,'M0 299 L84 305 C106 296 135 294 173 299 C120 299 112 355 75 339 Q52 372 70 404 C85 441 52 448 43 420 L0 435Z'],
   [219,304,126,173,'M236 315 C256 316 270 317 295 339 L345 373 V476 H293 L294 420 L287 417 C277 446 245 444 257 414 C292 366 262 331 236 315Z']
  ]
 }
};
function dicoCut(E,source,Path,[x,y,w,h,path]){
 const canvas=E.canvas(w,h),c=canvas.getContext('2d');
 c.translate(-x,-y);c.clip(new Path(path));c.drawImage(source,0,0);
 return {canvas,x,y};
}
function splitDico(image,spec){
 const cached=dicoLayers.get(image);
 if(cached)return cached;
 const Path=typeof module==='object'?require('@napi-rs/canvas').Path2D:globalThis.Path2D;
 const E=effects(),w=image.width,h=image.height,shape=spec===DICO.young?dicoShape.young:dicoShape.adult;
 const [x,y,width,rows,depth]=shape.root;
 const fronds=E.canvas(w,y+depth),rear=fronds.getContext('2d');
 rear.clip(new Path(shape.rear));
 rear.drawImage(image,0,0,w,y,0,0,w,y);
 // Continue each vein on its own axis all the way into the rounded root.
 rear.drawImage(image,x,y,width,rows,x,y,width,depth);
 rear.drawImage(image,x,y,1,rows,x-12,y,12,depth);
 rear.drawImage(image,x+width-1,y,1,rows,x+width,y,12,depth);
 const front=shape.front.map(part=>dicoCut(E,image,Path,part));
 const clean=E.canvas(w,h),ctx=clean.getContext('2d');
 ctx.drawImage(image,0,0);
 const data=ctx.getImageData(0,0,w,h);
 eraseFace(data,spec.face);
 const feet=spec.feet.map(curve=>dicoFoot(E,image,curve,spec.rootOverlap));
 ctx.putImageData(data,0,0);
 const body=E.canvas(w,h),c=body.getContext('2d');
 c.clip(new Path(shape.body));c.drawImage(clean,...shape.skin);
 // Keep the unscaled, hand-painted face and belly. Feather into the same
 // pigment beneath the locks without copying any edge or baked eye into it.
 const [gx,gy,rx,ry]=shape.grain;
 ctx.save();ctx.translate(gx,gy);ctx.scale(rx,ry);
 const mask=ctx.createRadialGradient(0,0,.70,0,0,1);
 mask.addColorStop(0,'white');mask.addColorStop(1,'transparent');
 ctx.globalCompositeOperation='destination-in';ctx.fillStyle=mask;ctx.fillRect(-3,-3,6,6);ctx.restore();
 c.drawImage(clean,0,0);
 const hands=shape.hands.map(([x,y,w,h,sx,sy,sw,sh])=>{
  const canvas=E.canvas(w,h),g=canvas.getContext('2d');
  g.beginPath();g.ellipse(w/2,h/2,w/2,h/2,0,0,Math.PI*2);g.clip();
  g.drawImage(image,sx,sy,sw,sh,0,0,w,h);
  return {canvas,x,y};
 });
 const layers={body,fronds,front,feet,hands};
 dicoLayers.set(image,layers);return layers;
}
function dicoFace(c,spec,closed,gesture,expression,ink){
 const e=gesture?.focus!=null?'neutral':expression,u=spec.stroke;
 c.save();c.strokeStyle=c.fillStyle=ink||'#f4e7ca';c.lineCap='round';
 c.translate(u*(gesture?.lookX||0),u*(gesture?.lookY||0));
 for(const [i,[x,y]] of spec.eyes.entries()){
  c.lineWidth=u*.82;c.beginPath();
  if(closed||e==='happy'){
   c.moveTo(x-u*1.58,y);c.quadraticCurveTo(x,y+u*(closed?1.5:-2.4),x+u*1.58,y);
  }else if(e==='surprised'){
   c.ellipse(x,y-u*.24,u*.91,u*1.3,0,0,Math.PI*2);c.fill();continue;
  }else if(e==='sad'){
   const slope=i?.74:-.74;
   c.moveTo(x-u*1.35,y-u*slope);c.lineTo(x+u*1.35,y+u*slope);
  }else if(e==='focused'){
   c.moveTo(x-u*.38,y-u*.78);c.lineTo(x+u*.64,y+u*.78);
  }else{
   c.lineWidth=u;c.moveTo(x,y-spec.eyeHeight*.5);c.lineTo(x,y+spec.eyeHeight*.5);
  }
  c.stroke();
 }
 if(!closed&&e!=='happy'){
  const [x,y]=spec.mouth;
  c.lineWidth=u*.65;c.beginPath();
  if(e==='surprised'){
   c.ellipse(x,y,u*.78,u*.88,0,0,Math.PI*2);c.fill();
  }else{
   const curve=e==='sad'?-1.1:gesture?.smile||0;
   c.moveTo(x-u*.93,y);c.quadraticCurveTo(x,y+u*curve,x+u*.93,y);c.stroke();
  }
 }
 c.restore();
}
function drawDico(c,image,opt){
 const {kind,phase,reduced,expression,cover,sit,leafState,young}=opt,spec=young?DICO.young:DICO.adult;
 // A double step followed by a curious look. Only the pose pauses:
 // the world owns the actual path and arrival time.
 const yoyo=reduced?null:opt.dicoYoyo,curious=kind==='walk'&&!reduced&&!yoyo;
 const cycle=curious?mod(phase,3.25):0;
 const peek=curious?ease((cycle-1.76)/.38)*(1-ease((cycle-2.54)/.56)):0;
 const pace=curious?phase+.055*Math.sin(phase*5):phase;
 const leafTilt=(opt.leafTilt||0)+(yoyo?.leaf||0)+peek*.118+(curious?.044*Math.sin(pace*8):0);
 const {body,fronds,front,feet,hands}=splitDico(image,spec),w=image.width,h=image.height,cx=w*.5,rigScale=1.79*520/h;
 const stride=pose(kind,pace,reduced).left,sway=reduced?0:Math.sin(phase*1.6)*.018+peek*.053;
 const resting=kind==='rest'||kind==='sleep'||kind==='repose'||kind==='moss';
 const closed=yoyo?!yoyo.focus:(resting&&expression!=='focused')||expression==='sleepy'||!reduced&&mod(phase,4.8)>4.66;
 c.save();
 c.translate(627,1065.9);c.scale(rigScale,rigScale);c.translate(-cx,-h*.96);
 for(const [i,foot] of feet.entries()){
  const step=stride*(i===0?-1:1);
  c.save();opt.tap?.(c,i?1:-1,foot.px,h*.96,foot.py);c.translate(foot.px+step*6*h/520,foot.py-Math.max(0,step)*16*h/520);
  c.rotate(step*.32);c.drawImage(foot.canvas,foot.x-foot.px,foot.y-foot.py);c.restore();
 }
 // Separate the feet from the glance to avoid rotating the planted foot.
 c.translate(0,((sit||resting?10:0)-Math.abs(stride)*6-peek*3)*h/520);
 c.translate(cx,h*.78);c.rotate(sway);c.translate(-cx,-h*.78);
 opt.beforeFronds?.(c,young);
 if(leafTilt){c.save();c.translate(cx,spec.leafHeight);c.rotate(leafTilt);c.translate(-cx,-spec.leafHeight);}
 yoyo?.draw(c,young,h,!!(leafState&Leaf.DRY));
 Leaf.draw(c,fronds,spec.key,leafState,0,0,w,fronds.height,opt.snow);
 const sporePose=opt.sporeSprout&&leafTilt&&c.getTransform();
 if(leafTilt)c.restore();
 for(const part of hands)c.drawImage(part.canvas,part.x,part.y);
 c.drawImage(body,0,0);
 cover?.();
 for(const part of front)c.drawImage(part.canvas,part.x,part.y);
 // The capsule stays above the fringe, anchored to the rotating rear leaf.
 if(sporePose){c.save();c.setTransform(sporePose);}
 opt.sporeSprout?.(c,{x:cx,y:spec.leafHeight+14,scale:rigScale});
 if(sporePose)c.restore();
 dicoFace(c,spec,closed,yoyo||(peek?{lookX:peek*.9,lookY:-peek*.6}:null),expression,opt.ink);
 c.restore();
}
function drawCore(c,assets,opt={}){
 const {kind='idle',phase=0,reduced=false,wiggle=0,bodyAlpha=1,expression,species='ridley',personality,clip,hasProp=false,canopy=0,wind=0,rain=false,deferFront=false,onHood,beforeFronds,dicoYoyo,seed=0,snow=0,restBlend=kind==='rest'?1:0,water=0,side=1,litterUp=0,huddle=0,sit=0,droop=0,leafTilt=0,bodyCover,crownSprout,sporeLayer,sporeSprout,wetFilm,leafState=0,young=false,tap,bundle}=opt;
 if(sporeLayer)return sporeLayer(c,()=>drawCore(c,assets,{...opt,sporeLayer:undefined}));
 const origin=bodyCover&&c.getTransform();
 const cover=bodyCover&&(()=>{
  c.save();c.setTransform(origin);bodyCover(c);c.restore();
 });
 if(young&&Young?.has(assets,species)){
  const reach=species==='duri'&&bundle?Species.willBundlePose(bundle):null;
  const t=opt.phase||0,k=opt.kind||'idle',clip=opt.madiClip||k;
  const cast=species==='madi'&&(clip==='wind'||clip==='warmth')?
   MadiRig.poseAt(clip,opt.madiAge??t,reduced):null;
  // The young rig takes its timing from the adult's own pose functions.
  const nest=species==='superbum'?Superbum.pose(k,t,opt):null;
  const hoodKind=species==='neolbi'?(opt.clip||(k==='idle'&&!(canopy>0)&&(t%18)<5?'hoodpeek':k)):null;
  const hoodPose=hoodKind?Neolbi.Motion.pose(hoodKind,t,opt):null;
  const gait=pose(opt.swimming||k==='swim'?'walk':k,t,reduced,wiggle);
  Young.draw(c,assets,opt,{cover,reach,cast,nest,hoodPose,gait,stream:Superbum.stream});
  return;
 }
 if(species==='maria'&&assets.maria)return drawMaria(c,assets.maria,{ink:assets.coatInk,kind,phase,reduced,expression,cover,sit,droop,snow,wetFilm,leafState,leafTilt,tap,sporeSprout});
 if(species==='dico'&&assets.dico)return drawDico(c,young&&assets.dicoYoung||assets.dico,{ink:assets.coatInk,kind,phase,reduced,expression,cover,sit,leafState,leafTilt,snow,beforeFronds,dicoYoyo,young:young&&!!assets.dicoYoung,tap,sporeSprout});
 if(species==='superbum')return Superbum.draw(c,assets,{distant:opt.distant,rainGesture:opt.rainGesture,kind,phase,reduced,expression,seed,snow,restBlend,water,side,huddle,sit,droop,cover,crownSprout,leafState,leafTilt,tap,sporeSprout});
 if(species==='neolbi')return Neolbi.draw(c,assets,{kind,phase,reduced,wiggle,expression,canopy,wind,rain,deferFront,onHood,personality,clip,hasProp,snow,sit,droop,cover,leafState,leafTilt,tap,sporeSprout});
 if(Species.draw(c,assets,{hands:opt.hands,windLeaf:opt.windLeaf,ladyGuest:opt.ladyGuest,kind,phase,reduced,wiggle,expression,species,snow,litterUp,sit,droop,cover,crownSprout,leafState,leafTilt,tap,bundle,seed}))return;
 const p=pose(kind,phase,reduced,wiggle);c.save();if(assets.coatShadow)c.imageSmoothingQuality='medium';c.translate(0,p.bob);
 for(const [i,x]of [515,795].entries()){c.save();tap?.(c,i?1:-1,x,1066,935);c.translate(x,930);c.rotate(i?p.right:p.left);c.drawImage(assets[definition.legs[i]],-49,-45,98,202.385);c.restore();}
 // 0.8.7 sit (stroll rest): the legs stay on the ground, everything above settles over them like 엘리시
 c.translate(0,sit*70+droop*30);
 c.save();c.globalAlpha*=bodyAlpha;c.drawImage(assets[definition.body],0,0,1254,1254);c.restore();
 const paintHands=()=>{
 const hands=kind==='splash'?[[420,935+Math.sin(phase*7)*16,.2],[930,935-Math.sin(phase*7)*16,-.2]]:kind==='drink'?[[500,870,.2],[930,935,-.2]]:kind==='litter'?litterHands(phase,reduced):kind==='brush'?brushHands(phase,reduced):null;
 for(const [x,y,angle]of (hands||[[391,906+restBlend*10+droop*34,['walk','slow','hurry','run','duck','step','avoid'].includes(kind)?p.swing:.2],[968-210*p.reach,898-232*p.reach+p.stroke+droop*34,-.2-.5*p.reach]])){c.save();const wave=opt.antWatch&&(x<627?-1:1)===opt.antWatch.side?opt.antWatch.wave:0;c.translate(x,y-109*wave);c.rotate(angle+wave*.42);c.drawImage(assets[definition.palm],-43,-52,86,104);c.restore();}
 };
 if(cover)paintHands();
 if(bodyAlpha===1){
  const e=expression|| (kind==='rest'?'sleepy':kind==='groom'||kind==='drink'?'focused':kind==='held'?'surprised':'neutral');
  const blink=!reduced&&((phase+seed)%4.7)<.16;
  if(e==='neutral'&&!blink&&assets.rigFace)c.drawImage(assets.rigFace,0,0,1254,1254);
  else {c.save();c.strokeStyle=c.fillStyle=assets.coatInk||'#efe4c7';c.lineWidth=9;c.lineCap='round';
   for(const x of [592,762]){c.beginPath();if(e==='sleepy'||blink){c.moveTo(x-17,793);c.quadraticCurveTo(x,809,x+17,793);}else if(e==='happy'){c.moveTo(x-16,796);c.quadraticCurveTo(x,775,x+16,796);}else if(e==='sad'){c.moveTo(x-15,796);c.lineTo(x+15,803);}else {c.moveTo(x,775);c.lineTo(x,812);}c.stroke();}
   if(e==='surprised'){c.beginPath();c.ellipse(678,849,13,17,0,0,Math.PI*2);c.fill();}else if(e!=='sleepy'){c.beginPath();c.moveTo(664,849);if(opt.antWatch&&e==='happy')c.quadraticCurveTo(677,865,690,849);else c.lineTo(690,849);c.stroke();}c.restore();}
  cover?.();
  c.save();c.translate(640,690);c.rotate(leafTilt+restBlend*.04+droop*.07+(reduced?0:Math.sin(phase*1.4+seed)*.008));c.scale(1+droop*.05,1-droop*.06);c.translate(-640,-690);if(assets.coatShadow)c.drawImage(assets.coatShadow,0,restBlend*12+droop*34,1254,1254);Leaf.draw(c,assets[definition.leaves],'ridley',leafState,0,restBlend*12+droop*34,1254,1254,snow);c.restore();
 }
 if(!cover)paintHands();
 c.restore();
}
// ----- 0.6.33 shared clips: 낙엽 놀이 (scoop and fling leaves over the head) and 머리 정돈 -----------------------------
// All in the 1254-px rig frame with the feet's ground centre at FEET. Heights are each friend's drawn height there.
const FEET=[627,1065.9],H={ridley:1000,bonbon:860,neolbi:1250,bosong:1050,jureong:720,superbum:1700,duri:1000};
const PLAY=3.2,GROOM=4,ease=x=>(x=Math.max(0,Math.min(1,x)),x*x*(3-2*x));
const mod=(t,n)=>((t%n)+n)%n;
// body motion of the leaf-play clip: crouch and scoop, hop while flinging, land and bounce happily
function playBody(t){const u=mod(t,PLAY);if(u<.8){const e=ease(u/.8);return {dy:34*e,sq:1-.07*e};}
 if(u<1.15){const k=(u-.8)/.35;return {dy:34-150*Math.sin(k*Math.PI/2),sq:1+.05};}
 if(u<1.55){const k=(u-1.15)/.4;return {dy:-116*(1-k*k),sq:1+.05*(1-k)};}
 const k=u-1.55;return {dy:-Math.abs(Math.sin(k*5))*16*Math.max(0,1-k/1.2),sq:1};}
// 리들리's hands: down by the feet while scooping, raised beside the body (a little cheer) while flinging, back down
function litterUp(t){const u=mod(t,PLAY);return u<.8?0:u<1.1?ease((u-.8)/.3):u<1.6?1:1-ease((u-1.6)/.5);}
function litterHands(t,reduced){if(reduced)return [[420,960,.2],[860,960,-.2]];const up=litterUp(t);
 return [[420-70*up,960-200*up,.2-.6*up],[860+70*up,960-200*up,-.2+.6*up]];}
// 1.2.7 리들리 잎 털어 주기 (user: "공중에서 손 두기 왔다 갔다 거리는 거 짜침" → 시안 E "머리 잎 끝으로 톡톡"): the hands stay by the body; 리들리 leans
// toward the friend and taps its leaves three times with the curled, hand-like tip of its front leaf, then rests (1.6 s). Each tap knocks a mite off.
const TAP=1.6;function brushHands(){return [[400,920,.25],[930,925,-.1]];}
function tapAmount(t,reduced){if(reduced)return 0;const u=mod(t,TAP);return u<.9?Math.max(0,Math.sin(u/.3*Math.PI)):0;}
// where the curled leaf tip (leaves.png about (965,445)) is when the leaves tilt by lr around (640,690)
function leafTip(lr){const x=325,y=-245,c=Math.cos(lr),s=Math.sin(lr);return [640+x*c-y*s,690+x*s+y*c];}
function tapFx(c,t,reduced,tip){if(reduced)return;const u=mod(t,TAP);if(u>=.9)return;const k=(u%.3)/.3,tap=tapAmount(t,false),p=tip||leafTip(.14+.1*tap);
 if(tap>.8){c.save();c.strokeStyle='rgba(224,178,79,.9)';c.lineWidth=7;c.lineCap='round';for(let i=0;i<4;i++){const a=-1.5+i*.55;c.beginPath();c.moveTo(p[0]+Math.cos(a)*50,p[1]+Math.sin(a)*50);c.lineTo(p[0]+Math.cos(a)*85,p[1]+Math.sin(a)*85);c.stroke();}c.restore();}
 if(k>.45){const q=(k-.45)/.55,x=p[0]+40+q*150,y=p[1]-70*Math.sin(q*Math.PI)+q*90;c.save();c.globalAlpha=1-q;c.fillStyle='#fff6e2';c.beginPath();c.arc(x,y,15,0,Math.PI*2);c.fill();c.fillStyle='#8a5a2c';c.beginPath();c.ellipse(x,y,9,7,q*4,0,Math.PI*2);c.fill();c.restore();}}
// shiver (0.6.34: the common motion of a friend with spider mites on its leaves; 0.6.33 used it for grooming): crouch, a quick shiver that fades, then a satisfied tilt
function shake(t){const u=mod(t,GROOM);if(u<.35)return {rot:0,dx:0,sq:1-.06*ease(u/.35)};if(u<1.35){const k=(u-.35)/1;return {rot:.085*Math.sin(k*2*Math.PI*8)*(1-k),dx:10*Math.sin(k*2*Math.PI*8)*(1-k),sq:.97+.03*k};}
 const k=u-1.35;return {rot:.035*Math.sin(Math.min(1,k/2.4)*Math.PI*2)*(1-Math.min(1,k/2.65)),dx:0,sq:1};}
const LITTER_COLORS={
 spring:[['#edc3c8','#c28491'],['#f2d1d1','#cc929c'],['#e7b3bf','#b67c8d'],['#efc8c4','#c78f8e']],
 summer:[['#839655','#546840'],['#97a769','#68784b'],['#75945d','#4b6b4b'],['#a3a66b','#747648']],
 autumn:[['#c98154','#8f5034'],['#d7aa57','#9b692f'],['#b76d47','#7e472f'],['#c39557','#8f6238']],
 winter:[['#d9d4c4','#918776'],['#e1dfd2','#9d9581'],['#c7c3b6','#837b6b'],['#dbd5c6','#94876f']]
};
function litterColors(season,index){
 const colors=LITTER_COLORS[season]??LITTER_COLORS.autumn;
 return colors[index%colors.length];
}
function leafShape(c,size,col){c.fillStyle=col[0];c.beginPath();c.moveTo(-size,0);c.quadraticCurveTo(-size*.2,-size*.62,size,0);c.quadraticCurveTo(-size*.2,size*.62,-size,0);c.fill();c.strokeStyle=col[1];c.lineWidth=size*.1;c.beginPath();c.moveTo(-size*.9,0);c.lineTo(size*.95,0);c.stroke();}
function tossArt(c,assets,season,index,size,alpha){
 if(alpha<=0)return;
 const petal=season==='spring'&&assets[index%2?'prop_cherry-1':'prop_cherry-2'];
 c.save();c.globalAlpha*=alpha;
 if(petal){
  const scale=size*1.43/Math.max(petal.width,petal.height),w=petal.width*scale,h=petal.height*scale;
  c.drawImage(petal,-w/2,-h/2,w,h);
 }else leafShape(c,season==='spring'?size*.7:size,litterColors(season,index));
 c.restore();
}
// the flung leaves: lie in a little heap by the feet, fly up over the head when flung, then flutter down around the friend
// 0.6.33: the leaves come off the ground. They lie scattered on the ground in front of the friend, are scooped into a
// little heap at its feet while it crouches, flung up over its head as it hops, flutter down and come to rest on the
// ground again, where the next scoop picks them up (no leaf appears from or fades into the air).
function litterClock(species,elapsed){return species==='madi'?elapsed*PLAY/MadiMotion.catalog.litter[0]:elapsed;}
function leafToss(c,assets,t,height,calendar,passPetal=false){
 const u=mod(t,PLAY),size=Math.max(62,height*.1),season=calendar?.id??'autumn',blend=calendar?.blend??1;
 c.save();c.translate(FEET[0],FEET[1]);
 for(let i=0;i<5;i++){if(passPetal&&i===2)continue;const r=(i*37%11)/11,side=(i%2?1:-1),peak=height*(1.08+.28*((i*53%7)/7));
  const heap={x:height*.1*(i-2)/2,y:18+6*(i%3)},ground={x:side*height*(.3+.28*r)+(i===2?height*.12:0),y:10+34*((i*29%5)/5)},rest=i*1.3+(i%2?.4:-.4);
  let x,y,rot,lift;
  if(u<.8){const k=ease(u/.8);x=ground.x+(heap.x-ground.x)*k;y=ground.y+(heap.y-ground.y)*k;rot=rest+k*.5;lift=0;}
  else if(u<.95){x=heap.x;y=heap.y;rot=rest+.5;lift=0;}
  else{const τ=u-.95;if(τ<.45){const k=τ/.45,e=1-(1-k)*(1-k);x=heap.x+(ground.x-heap.x)*.45*k;y=heap.y-peak*e;rot=rest+.5+k*6*side;lift=Math.min(1,k*3);}
   else{const k=Math.min(1,(τ-.45)/1.55),sw=Math.sin((τ-.45)*5+i)*height*.08*(1-k);x=heap.x+(ground.x-heap.x)*(.45+.55*k)+sw;y=heap.y-peak*(1-k)+(ground.y-heap.y)*k;rot=k<1?rest+Math.sin((τ-.45)*6+i)*1.1*(1-k):rest;lift=Math.min(1,(1-k)*4);}}
  c.save();c.translate(x,y);c.scale(1,.7+.3*lift);c.rotate(rot);
  if(blend<1)tossArt(c,assets,calendar.prev,i,size,1-blend);
  tossArt(c,assets,season,i,size,blend);c.restore();}
 c.restore();}
// specks shaken off while grooming
function specks(c,t,height){const u=mod(t,GROOM);if(u<.4||u>1.6)return;const k=(u-.4)/1.2;c.save();c.translate(FEET[0],FEET[1]-height*.6);c.fillStyle='rgba(150,124,92,'+(.55*(1-k))+')';
 for(let i=0;i<6;i++){const a=i/6*Math.PI*2+.4,r=height*(.32+.35*k);c.beginPath();c.arc(Math.cos(a)*r,Math.sin(a)*r*.6+height*.25*k*k,height*.012,0,7);c.fill();}c.restore();}
// ----- 1.0.3 광합성 (photo) and 볕 쬐기 (bask), render only ---------------------------------------------------------------
// 광합성: standing in good light, the friend stretches a little taller toward the sun (top left, like the world light),
// breathes slowly with its eyes closed happily, and small light motes drift up off its leaves.
// 볕 쬐기 (on the sun rock): it sits low and spreads out, eyes sleepily closed, breathing deep and slow, wrapped in a warm
// glow with a faint heat shimmer rising (only on a cold day: the rock warming it). 슈퍼 광합성 on the rock (opt.photo)
// draws the light motes 1.8x bigger than on the ground, in either pose (user).
const PHOTO=5,BASK=6;
function motes(c,t,height,reduced,big=1,distant=false){c.save();c.translate(FEET[0],FEET[1]);
 // Feather both sides of the ray, including when the rig turns to face the light.
 c.save();c.translate(-height*.21,-height*1.04);c.rotate(-.34);c.scale(height*.65,height*1.22);
 const beam=c.createRadialGradient(0,0,0,0,0,1);
 beam.addColorStop(0,'rgba(255,246,200,.32)');beam.addColorStop(.42,'rgba(255,246,200,.19)');
 beam.addColorStop(1,'rgba(255,246,200,0)');c.fillStyle=beam;c.fillRect(-1,-1,2,2);c.restore();
 for(let i=0;i<9;i++){const u=reduced?.3+i*.07:mod(t*.45+i/9,1),x=height*(-.4+.8*((i*37%11)/11))+Math.sin(t*1.3+i)*height*.03,y=-height*(.5+.8*u),a=Math.sin(u*Math.PI),r=height*(.024+.012*(i%3))*big;
  const g=c.createRadialGradient(x,y,0,x,y,r*3);g.addColorStop(0,'rgba(255,252,214,'+a+')');g.addColorStop(.3,'rgba(236,240,150,'+a*.7+')');g.addColorStop(1,'rgba(228,236,150,0)');c.fillStyle=g;
  // The last stop is transparent, so the corners of the bounding square add no ink.
  if(distant&&c.globalCompositeOperation==='source-over')c.fillRect(x-r*3,y-r*3,r*6,r*6);
  else{c.beginPath();c.arc(x,y,r*3,0,7);c.fill();}}
 c.restore();}
function warmth(c,t,height,reduced,over){c.save();c.translate(FEET[0],FEET[1]);
 if(!over){const g=c.createRadialGradient(0,-height*.25,height*.1,0,-height*.25,height*.85);g.addColorStop(0,'rgba(255,180,96,.45)');g.addColorStop(1,'rgba(255,190,110,0)');c.fillStyle=g;c.beginPath();c.ellipse(0,-height*.25,height*.85,height*.62,0,0,7);c.fill();c.restore();return;}
 c.strokeStyle='rgba(236,170,96,.75)';c.lineWidth=height*.014;c.lineCap='round';
 for(let i=0;i<3;i++){const u=reduced?.5:mod(t*.35+i/3,1),x0=height*(-.22+.22*i),y0=-height*(.78+.4*u);c.globalAlpha=Math.sin(u*Math.PI);c.beginPath();
  for(let k=0;k<=8;k++){const yy=y0-k*height*.035,xx=x0+Math.sin(k*1.1+t*3+i)*height*.025;k?c.lineTo(xx,yy):c.moveTo(xx,yy);}c.stroke();}
 c.restore();}
function photoBody(t,reduced){if(reduced)return {sy:1.05,rot:-.06};const b=Math.sin(mod(t,PHOTO)/PHOTO*Math.PI*2);return {sy:1.05+.02*b,rot:-.06-.012*b};}
function baskBody(t,reduced){if(reduced)return {sx:1.08,sy:.93};const b=Math.sin(mod(t,BASK)/BASK*Math.PI*2);return {sx:1.08+.015*b,sy:.93+.02*b};}
// ----- 1.1.5 기운 높음·낮음 (opt.vigor: 'high' 80% 이상 · 'low' 40% 아래 · 'faint' 15% 아래), render only -------------
// high: bouncy steps and a little hop in place every 3 s, happy eyes, three sparkles drifting up.
// low: the friend's own leaves/hood/arms sag (rig option droop), sad eyes, grey gloom lines over the head; standing, it
// breathes in (straightens a little) and sighs out every 4 s with a curl of breath. faint: sags most, sways, a sweat drop.
const VIGOR_KINDS=['idle','walk','slow','hurry'],SIGH=4;
// Sparkle origin as a fraction of the drawn height.
const VTOP={ridley:.82,bonbon:1.12,neolbi:1.08,bosong:.86,jureong:1.22,superbum:.84,duri:.82};
// 1.3.227: 별 모양은 늘 같다. 한 번 만들어 두고 자리와 크기만 옮겨 그린다(반짝임 하나에 호출 열네 번 → 여섯 번)
let sparkleStar;
function sparkle(c,x,y,r,a){
 if(typeof Path2D==='function'&&typeof Path2D.prototype?.lineTo==='function'){
  if(!sparkleStar){sparkleStar=new Path2D();for(let i=0;i<8;i++){const q=i*Math.PI/4,rr=i%2?.35:1;sparkleStar.lineTo(Math.cos(q)*rr,Math.sin(q)*rr);}sparkleStar.closePath();}
  c.save();c.globalAlpha=a;c.fillStyle='#ffe9a0';c.strokeStyle='rgba(214,170,70,.8)';c.lineWidth=.15;c.transform(r,0,0,r,x,y);c.fill(sparkleStar);c.stroke(sparkleStar);c.restore();return;
 }
 c.save();c.globalAlpha=a;c.fillStyle='#ffe9a0';c.strokeStyle='rgba(214,170,70,.8)';c.lineWidth=r*.15;c.beginPath();for(let i=0;i<8;i++){const q=i*Math.PI/4,rr=i%2?r*.35:r;c.lineTo(x+Math.cos(q)*rr,y+Math.sin(q)*rr);}c.closePath();c.fill();c.stroke();c.restore();}
// Crown height and exhale origin in each rig's local height units. The
// larger crowns extend past the default bounds, especially Madi and Duri.
const fatigue={
 ridley:[.84,.22,.32],bonbon:[1.04,.23,.36],neolbi:[1.04,.25,.28],
 bosong:[1.02,.17,.26],jureong:[1.18,.20,.27],duri:[1.22,.24,.38],
 superbum:[1.05,.18,.26],maria:[1.10,.20,.33],dico:[.95,.15,.24],madi:[1.15,.12,.13]
};
function gloom(c,x,y,h,faint,t){
 c.save();c.translate(x,y);c.scale(h,h);c.lineCap='round';
 c.globalAlpha*=faint?.98:.93;
 const count=faint?3:2;
 for(let i=0;i<count;i++){
  const phase=t*1.8+i*1.7,dx=(i-(count-1)/2)*.092;
  const end=(faint?.142:.105)+.024*Math.sin(phase),bend=.041+.008*Math.cos(phase);
  c.beginPath();c.moveTo(dx-.012,-end);
  c.bezierCurveTo(dx+bend,-end*.76,dx-bend,-.056,dx,0);
  c.strokeStyle='rgba(255,248,228,.67)';c.lineWidth=.046;c.stroke();
  c.strokeStyle=faint?'#4b4b69':'#58627c';c.lineWidth=faint?.028:.025;c.stroke();
 }
 c.restore();
}
function sigh(c,x,y,h,a,k){
 c.save();c.globalAlpha*=a;c.translate(x,y);c.scale(k*h,k*h);
 c.fillStyle='rgba(255,255,248,.89)';c.strokeStyle='rgba(126,145,151,.8)';c.lineWidth=.011;
 c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(.07,-.02,.11,-.049);
 c.bezierCurveTo(.15,-.086,.21,-.066,.215,-.016);
 c.bezierCurveTo(.292,-.002,.267,.104,.20,.089);
 c.bezierCurveTo(.166,.142,.101,.105,.109,.052);
 c.quadraticCurveTo(.092,.021,0,0);c.fill();c.stroke();
 c.strokeStyle='rgba(133,162,177,.64)';c.lineCap='round';c.beginPath();c.moveTo(.105,.013);
 c.bezierCurveTo(.17,-.014,.21,.04,.172,.055);c.stroke();c.restore();
}
function sweat(c,x,y,r){
 c.save();c.translate(x,y);c.scale(r,r);c.rotate(-.31);
 c.fillStyle='#a5ceda';c.strokeStyle='#4b7689';c.lineWidth=.17;
 c.beginPath();c.moveTo(0,-1.3);c.bezierCurveTo(.15,-.83,.78,-.34,.72,.12);
 c.bezierCurveTo(.62,1.11,-.77,.99,-.73,.07);
 c.quadraticCurveTo(-.69,-.52,0,-1.3);c.closePath();c.fill();c.stroke();
 c.fillStyle='#f8fcff';c.beginPath();c.ellipse(-.27,-.16,.15,.25,.3,0,7);c.fill();c.restore();
}
function vigor(c,assets,opt,kind,sp,t,h){const v=opt.vigor,red=opt.reduced,walk=kind!=='idle',top=FEET[1]-h*(VTOP[sp]||.82);
 let dy=0,sq=1,rot=0,expr=opt.expression,u=mod(t+(opt.seed||0)*1.3,SIGH)/SIGH,br=0;
 if(v==='high'){if(!expr||expr==='neutral')expr='happy';if(!red){if(walk){const b=Math.abs(Math.sin(t*Math.PI*2.4));dy=-b*h*.1;sq=b<.15?.94:1.03;}else{const q=mod(t+(opt.seed||0),3);if(q<.7){const b=Math.sin(q/.7*Math.PI);dy=-b*h*.1;sq=1+.04*b;}}}}
 else{if(!expr||['neutral','happy'].includes(expr))expr='sad';
  if(v==='low'){br=walk||red?0:u<.45?Math.sin(u/.45*Math.PI/2):Math.cos((u-.45)/.55*Math.PI/2);sq=walk?.98:.98+.02*br;}
  else {
   const sway=red?0:Math.sin(t*1.4);
   sq=.915+.014*sway;rot=.036+sway*(walk?.027:.048);
  }}
 c.save();c.translate(FEET[0],FEET[1]);c.rotate(rot);c.scale(1/Math.sqrt(sq),sq);c.translate(0,dy);c.translate(-FEET[0],-FEET[1]);
 // Bring the shoulders and fronds into the same breath as the body.
 const sag=v==='low'?.49-.19*br:v==='faint'?.83:0;
 draw(c,assets,{...opt,vigorDone:true,expression:expr,droop:Math.max(opt.droop||0,sag*(walk?.55:1))});c.restore();
 if(v==='high'){if(!red)for(let i=0;i<3;i++){const q=mod(t*.8+i/3,1);sparkle(c,FEET[0]+h*(-.35+.35*i),top-h*.1-q*h*.25+dy,h*.05,Math.sin(q*Math.PI));}return;}
 const [crown,mx,my]=fatigue[sp]||fatigue.ridley;
 const faint=v==='faint',unit=Math.max(920,Math.min(1330,h));
 const gt=FEET[1]-crown*h*sq-unit*.075;
 const ink=opt.fatigueScale||1;
 gloom(c,FEET[0]+rot*h*.8,gt,unit*ink,faint,red?0:t);
 if(!faint&&!walk&&!red&&u>.45&&u<.9){
  const q=(u-.45)/.45;
  sigh(c,FEET[0]+h*mx+q*unit*.09,FEET[1]-h*my-q*unit*.08,unit,Math.sin(q*Math.PI),.68+.41*q);
 }
 if(faint){
  const fall=red?.35:mod(t*.54+(opt.seed||0),1);
  const x=FEET[0]+h*(mx+.08+rot*.65),y=gt+h*(.32+.115*fall*fall);
  c.save();c.globalAlpha*=red?1:1-ease((fall-.8)*5);
  sweat(c,x+(ink-1)*unit*.056,y,unit*Math.sqrt(ink)*(.068+.015*fall));c.restore();
 }}
// 0.6.34: friends with arms (리들리·베이치) keep their hand-on-head grooming; 엘레판·슈퍼범 their own leaf moves
const ITCH=7,NO_ITCH=['held','rest','sleep','nightrest','moss','land','bask'];
const OWN_GROOM=['neolbi','superbum','ridley','bosong','bonbon','jureong','duri'];
function drawMadi(c,assets,opt){
 const art=MadiRig.artFor(assets);if(!art)return false;
 const raw=opt.madiClip||opt.kind||'idle',kind=MadiMotion.catalog[raw]?raw:'idle';
 const elapsed=opt.madiAge??opt.phase??0;
 c.save();c.translate(FEET[0],FEET[1]);c.scale(1254/48,1254/48);
 const bodyCover=opt.bodyCover&&((ctx,reveal)=>{
  ctx.save();ctx.scale(48/1254,48/1254);ctx.translate(-FEET[0],-FEET[1]);
  opt.bodyCover(ctx,reveal);ctx.restore();
 });
 MadiMotion.draw(c,art,kind,elapsed,{reduced:opt.reduced,expression:opt.expression,
  progress:opt.sit,leafState:opt.leafState,leafTilt:opt.leafTilt,snow:opt.snow,bodyCover,tap:opt.tap,tapReveal:opt.tapReveal});
 c.restore();
 if(kind==='photo')motes(c,elapsed,1000,opt.reduced,opt.photo?1.8:1);
 if(kind==='bask'&&opt.baskGlow!==false)warmth(c,elapsed,1000,opt.reduced,true);
 if(kind==='litter'){
  const tossPhase=opt.reduced?0:litterClock('madi',elapsed);
  leafToss(c,assets,tossPhase,1000,opt.litterCalendar,opt.passPetal&&tossPhase<PLAY);
 }
 return true;
}
function draw(c,assets,opt={}){const kind=opt.kind||'idle',sp=opt.species||'ridley',t=opt.phase||0,h=H[sp]||1000;
 if(sp==='madi'&&!opt.vigorDone&&(opt.tiredWalk||(!opt.madiClip&&VIGOR_KINDS.includes(kind)&&['low','faint'].includes(opt.vigor))))return vigor(c,assets,opt,kind,sp,t,h);
 if(sp==='madi'&&!(opt.young&&Young?.has(assets,sp))&&drawMadi(c,assets,opt))return;
 if(opt.vigor&&!opt.vigorDone&&VIGOR_KINDS.includes(kind))return vigor(c,assets,opt,kind,sp,t,h);
 if(kind==='litter'){
  if(opt.reduced){drawCore(c,assets,{...opt,kind:['ridley','bosong'].includes(sp)?'litter':'idle'});leafToss(c,assets,0,h,opt.litterCalendar);return;}
  const b=playBody(t);c.save();c.translate(FEET[0],FEET[1]);c.scale(1/Math.sqrt(b.sq),b.sq);c.translate(0,b.dy);c.translate(-FEET[0],-FEET[1]);
  drawCore(c,assets,{...opt,kind:['ridley','superbum','bosong'].includes(sp)?'litter':'idle',litterUp:litterUp(t),expression:opt.expression==='focused'?'happy':opt.expression});c.restore();leafToss(c,assets,t,h,opt.litterCalendar,opt.passPetal&&t<PLAY);return;}
 // SRS v2.36 코로나 긁어모으기: the body sweeps side to side over the feet (its long leaves sweep the ground)
 if(kind==='rake'){const u=opt.reduced?0:Math.sin(t*4.2);c.save();c.translate(FEET[0],FEET[1]);c.rotate(.09*u);c.translate(-FEET[0]+u*24,-FEET[1]);drawCore(c,assets,{...opt,kind:'idle',rake:u,expression:opt.expression||'focused'});c.restore();return;}
 if(kind==='photo'){const b=photoBody(t,opt.reduced);c.save();c.translate(FEET[0],FEET[1]);c.rotate(b.rot);c.scale(1/Math.sqrt(b.sy),b.sy);c.translate(-FEET[0],-FEET[1]);
  drawCore(c,assets,{...opt,kind:'idle',expression:opt.expression||'happy'});c.restore();motes(c,t,h,opt.reduced,opt.photo?1.8:1,opt.distant);return;}
 if(kind==='bask'){const b=baskBody(t,opt.reduced);if(opt.baskGlow!==false)warmth(c,t,h,opt.reduced,false);c.save();c.translate(FEET[0],FEET[1]);c.scale(b.sx,b.sy);c.translate(-FEET[0],-FEET[1]);
  drawCore(c,assets,{...opt,kind:'idle',sit:.5,expression:opt.expression||'sleepy'});c.restore();if(opt.baskGlow!==false)warmth(c,t,h,opt.reduced,true);if(opt.photo)motes(c,t,h,opt.reduced,1.8);return;}
 if(kind==='inspect-frond'&&sp==='dico'){
  const nod=opt.reduced?.7:.65+.35*Math.sin(t*2.5);
  c.save();c.translate(FEET[0],FEET[1]);c.rotate(.045*nod);c.translate(-FEET[0],-FEET[1]);
  drawCore(c,assets,{...opt,kind:'idle',leafTilt:.12*nod,expression:'focused'});
  c.restore();return;
 }
 if(kind==='groom'&&!OWN_GROOM.includes(sp)&&!opt.reduced){const m=shake(t);c.save();c.translate(FEET[0]+m.dx,FEET[1]);c.rotate(m.rot);c.scale(1/Math.sqrt(m.sq),m.sq);c.translate(-FEET[0],-FEET[1]);
  drawCore(c,assets,{...opt,kind:'idle'});c.restore();specks(c,t,h);return;}
 // 0.6.34: a friend whose leaves carry spider mites (the leaf-damaging pest) shivers now and then, every species alike:
 // every ITCH seconds a short crouch-and-shiver plays over whatever it is doing (not while held, resting or asleep).
 if(kind==='brush'&&sp==='ridley'){
  const tilt=.14+.1*tapAmount(t,opt.reduced);
  c.save();c.translate(...FEET);c.rotate(.07);c.translate(-FEET[0],-FEET[1]);
  drawCore(c,assets,{...opt,leafTilt:tilt,expression:opt.expression||'focused'});
  if(opt.young&&Young?.has(assets,sp)){
   c.translate(...Young.brushTip(opt,tilt));c.scale(.72,.72);tapFx(c,t,opt.reduced,[0,0]);
  }else tapFx(c,t,opt.reduced);
  c.restore();return;
 }
 if(opt.itch&&!opt.reduced&&!NO_ITCH.includes(kind)){const u=mod(t+(opt.seed||0)*1.7,ITCH);if(u<1.35){const m=shake(u);c.save();c.translate(FEET[0]+m.dx,FEET[1]);c.rotate(m.rot);c.scale(1/Math.sqrt(m.sq),m.sq);c.translate(-FEET[0],-FEET[1]);drawCore(c,assets,opt);c.restore();specks(c,u,h);return;}}
 // 0.6.34: while 베이치 scratches the back of its head (hand hidden behind it, fingertips at the crown) it leans its head into the hand
 if(kind==='groom'&&sp==='bosong'&&!opt.reduced){const u=mod(t,8),q=ease(u/.9)*(1-ease((u-6.7)/1.3));c.save();c.translate(FEET[0],FEET[1]);c.rotate(.07*q);c.translate(-FEET[0],-FEET[1]);drawCore(c,assets,opt);c.restore();return;}
 return drawCore(c,assets,opt);}
return Object.freeze({files,definition,pose,draw,litterColors,litterClock,PLAY,GROOM,ITCH,PHOTO,BASK});
});
