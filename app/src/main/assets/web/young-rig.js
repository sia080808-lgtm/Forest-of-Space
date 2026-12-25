(function(root,build){
 const node=typeof module==='object';
 const api=build(node?require('./leaf-state.js'):root.ForestLeafState,node?require('./young-rig-data.js'):root.ForestYoungData);
 if(node)module.exports=api;else root.ForestYoung=api;
})(globalThis,function(Leaf,Data){
'use strict';
// The nine young friends, drawn from the approved paintings (tools/art/young).
// tools/rig-young.py cuts each painting into a torso, feet, a face and one tile per
// leaf; every tile keeps the painting's frame, so at rest the tiles add up to the
// painting. Movement comes from the adult rigs: the same gait, the same skill poses
// and clocks, turned about joints that sit on this body.
//
// Numbers below are pixels of the source painting unless a line says otherwise.
//  tall  : the painting's height in the 1254 rig frame (an adult Ridley is 1000)
//  leaves: [layer, pivot x, pivot y, share of the head's tilt]
//  eyes  : hand-placed where the painted eye carries lashes
//  sites : where a leaf guest sits (two leaves)
const SPEC={
 ridley:{tall:700,leaves:[['sprout',144,104,1.25],['front',150,165,1],['curl',150,165,1]],
  tip:[262,126],sites:[[140,40],[120,140]]},
 bonbon:{tall:800,leaves:[['left',183,134,1.2],['right',216,132,1.2],['cap',160,215,.5]],sites:[[110,60],[120,230]]},
 neolbi:{tall:1150,leaves:[['rear',520,340,.42]],sites:[[250,300],[560,120]]},
 bosong:{tall:980,leaves:[['left',205,338,1],['right',212,338,1],['wrap',215,440,.6]],sites:[[130,170],[150,480]]},
 jureong:{tall:640,leaves:[['inner',255,190,.55],['arch',255,190,.55],['band',255,190,.55],['archR',255,190,.55],['curlR',255,190,.55],['curlL',255,190,.55]],
  rolls:{curlL:[72,246],curlR:[432,245]},sites:[[250,40],[250,165]]},
 duri:{tall:640,mop:[172,150,.6],leaves:[['right',245,112,.7],['left',108,122,.7],['middle',172,105,.5]],
  eyes:[[146,160.5,-1],[213.5,160.5,1]],lash:[24,8.6],sites:[[70,90],[170,70]]},
 superbum:{tall:880,leaves:[['crown',163,150,1],['left',64,192,1],['right',262,192,1],['brim',163,150,1]],sites:[[110,50],[160,120]]},
 maria:{tall:640,leaves:[['fanL',176,96,1],['fanR',176,96,1],['frontL',172,108,.3],['frontR',180,108,.3]],
  eyes:[[130.5,188.5,-1],[214,188.5,1]],lash:[27,9.4],sites:[[110,55],[100,150]]},
 madi:{tall:560,leaves:[['rear',300,250,.42],['front',290,330,.42]],sites:[[200,230],[400,240]]}
};
// A tear and its patch show on two leaves of a friend, as on the adults; the other layers stay whole.
const TORN={ridley:['front','sprout'],bonbon:['left','cap'],neolbi:['rear','front'],bosong:['left','wrap'],jureong:['arch','band'],
 duri:['left','middle'],superbum:['crown','left'],maria:['fanL','frontR'],madi:['rear','front']};
const names=Object.keys(SPEC);
const files=Object.fromEntries(names.map(s=>['bud_'+s,'assets/forest/species/'+s+'-young.webp']));
const has=(a,sp)=>!!SPEC[sp]&&!!a?.['bud_'+sp];
const clamp=x=>Math.min(1,Math.max(0,x)),ease=x=>(x=clamp(x))*x*(3-2*x),mix=(a,b,f)=>a+(b-a)*f;
const fx=()=>typeof module==='object'?require('./world-effects.js'):globalThis.ForestEffects;
const REST=['rest','sleep','moss','nightrest','repose'];
// Everything a species needs at draw time, in tile pixels.
const models={};
function model(sp){
 if(models[sp])return models[sp];
 const d=Data[sp],q=SPEC[sp],k=d.scale,[x0,y0,,y1]=d.box;
 const at=(x,y)=>[x0+x*k,y0+y*k];
 const feet=d.joints.footL?[d.joints.footL,d.joints.footR]:[];
 const cx=feet.length?(feet[0][0]+feet[1][0])/2:(d.box[0]+d.box[2])/2;
 const marks=d.face||[];
 const eyes=q.eyes?q.eyes.map(([x,y,side])=>({c:at(x,y),len:q.lash[0]*k,wid:q.lash[1]*k,ang:Math.PI/2,side})):
  (marks.length===3?[marks[0],marks[2]]:marks).map(m=>({c:m.c,len:m.len,wid:m.wid,ang:m.ang}));
 const mouth=marks.length===3?marks[1]:null;
 const m={sp,d,q,k,n:d.size,cx,ground:y1,unit:q.tall/(y1-y0),f:(y1-y0)/300,at,feet,eyes,mouth,
  arms:d.joints.armL?[d.joints.armL,d.joints.armR]:null,
  leaves:q.leaves.map(([name,x,y,gain])=>({name,i:d.tiles.indexOf(name),p:at(x,y),gain})),
  index:Object.fromEntries(d.tiles.map((t,i)=>[t,i]))};
 return models[sp]=m;
}
// tiles of one sheet, cut once
const strips=new WeakMap();
function part(sheet,n,i){
 let tiles=strips.get(sheet);
 if(!tiles){tiles=[];strips.set(sheet,tiles);}
 if(tiles[i])return tiles[i];
 const im=fx().canvas(n,n),k=sheet.height/n;
 im.getContext('2d').drawImage(sheet,i*n*k,0,n*k,n*k,0,0,n,n);
 return tiles[i]=im;
}
// One foot or arm on its own: the connected paint around its joint in the limbs tile.
function limb(sheet,m,which,i){
 const tiles=strips.get(sheet)||(part(sheet,m.n,0),strips.get(sheet)),key=which+i;
 if(tiles[key])return tiles[key];
 const n=m.n,src=part(sheet,n,m.index.limbs),px=src.getContext('2d').getImageData(0,0,n,n),a=px.data;
 const [jx,jy]=(which==='foot'?m.feet:m.arms)[i].map(Math.round),seen=new Uint8Array(n*n),stack=[];
 for(let r=0;r<n*.2&&!stack.length;r++)for(let y=jy-r;y<=jy+r&&!stack.length;y++)for(let x=jx-r;x<=jx+r;x++)
  if(x>=0&&y>=0&&x<n&&y<n&&a[(y*n+x)*4+3]>40){stack.push(y*n+x);seen[y*n+x]=1;break;}
 let x0=n,y0=n,x1=0,y1=0;
 while(stack.length){
  const q=stack.pop(),x=q%n,y=(q-x)/n;
  if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;
  for(const d of [-1,1,-n,n]){const k=q+d;if(k<0||k>=n*n||seen[k]||(d===1&&x===n-1)||(d===-1&&!x)||!(a[k*4+3]>8))continue;seen[k]=1;stack.push(k);}
 }
 for(let k=0;k<n*n;k++)if(!seen[k])a[k*4+3]=0;
 const im=fx().canvas(n,n);im.getContext('2d').putImageData(px,0,0);
 return tiles[key]={im,box:[x0,y0,x1-x0+1,y1-y0+1]};
}
function pivot(c,x,y,a,sx=1,sy=1){c.translate(x,y);if(a)c.rotate(a);if(sx!==1||sy!==1)c.scale(sx,sy);c.translate(-x,-y);}
// A point of the painting in the 1254 rig frame (feet at 627, 1065.9).
function rigPoint(m,x,y){return [627+(x-m.cx)*m.unit,1065.9+(y-m.ground)*m.unit];}
function perches(sp,stage,factor){
 const m=model(sp);
 return m.q.sites.map(([x,y])=>{const p=m.at(x,y);return [(p[0]-m.cx)*m.unit*48/1254/factor,(p[1]-m.ground)*m.unit*48/1254/factor];});
}
// Ridley taps a friend with the curled end of its front leaf, as the adult does.
function brushTip(o,angle){
 const m=model('ridley'),p=m.at(...m.q.tip),[px,py]=m.leaves[1].p,c=Math.cos(angle),s=Math.sin(angle),x=p[0]-px,y=p[1]-py;
 return rigPoint(m,px+x*c-y*s,py+x*s+y*c);
}
// ----- face ------------------------------------------------------------------------------------------------------
// At rest the painted face is used as it is. Any other look is drawn with strokes of the painted eye's own length,
// width and slant, on a torso that never had a face painted into it.
function face(c,m,e,closed,look,ink){
 c.save();c.lineCap='round';c.strokeStyle=c.fillStyle=ink||m.d.ink||'#f3e5d4';
 for(const [i,eye] of m.eyes.entries()){
  const [x,y]=eye.c,w=eye.wid,round=eye.len<w*1.35,flat=Math.abs(Math.cos(eye.ang))>.8;
  const half=Math.max(0,(eye.len-w)/2),slant=flat?0:eye.ang-Math.PI/2;
  c.save();c.translate(x+look*w*.35,y);c.rotate(slant);c.lineWidth=w;c.beginPath();
  const span=Math.max(half,w*.9);
  if(closed||e==='sleepy'){c.lineWidth=w*.72;c.moveTo(-span,0);c.quadraticCurveTo(0,span*.7,span,0);c.stroke();}
  else if(e==='happy'){c.lineWidth=w*.72;c.moveTo(-span,span*.25);c.quadraticCurveTo(0,-span*.85,span,span*.25);c.stroke();}
  else if(e==='sad'){c.lineWidth=w*.8;const s=span*.28*(i?-1:1);c.moveTo(-span,-s);c.lineTo(span,s);c.stroke();}
  else if(round){c.arc(0,0,w/2*(e==='surprised'?1.3:1),0,7);c.fill();}
  else if(flat){const l=half*(e==='surprised'?.7:1);c.lineWidth=w*(e==='surprised'?1.5:1);c.moveTo(-l,0);c.lineTo(l,0);c.stroke();}
  else{const l=half*(e==='surprised'?1.28:e==='focused'?.86:1);c.moveTo(0,-l);c.lineTo(0,l);c.stroke();}
  if(eye.side){
   // lashes stay with the eye, open or closed (Willinckii, Maria)
   const shut=closed||e==='sleepy'||e==='happy',ex=shut?eye.side*span*.75:eye.side*w*.3,ey=shut?0:-half*.55;
   c.lineWidth=w*.42;c.beginPath();
   for(let j=0;j<3;j++){const a=-.95+j*.62;c.moveTo(ex,ey+j*w*.28);c.lineTo(ex+eye.side*Math.cos(a)*w*1.45,ey+j*w*.28+Math.sin(a)*w*1.45);}
   c.stroke();
  }
  c.restore();
 }
 if(m.mouth&&e!=='sleepy'){
  const [x,y]=m.mouth.c,l=(m.mouth.len-m.mouth.wid)/2,w=m.mouth.wid;
  c.lineWidth=w;c.beginPath();
  if(e==='surprised'){c.ellipse(x,y,w*1.25,w*1.6,0,0,7);c.fill();}
  else{c.moveTo(x-l,y);if(e==='happy')c.quadraticCurveTo(x,y+l*.9,x+l,y);else if(e==='sad')c.quadraticCurveTo(x,y-l*.6,x+l,y);else c.lineTo(x+l,y);c.stroke();}
 }
 c.restore();
}
// ----- Elephan's leaf umbrella -----------------------------------------------------------------------------------
// The painted front leaf ends in a roll, held in the hook of the blade. Opening it is three things at once, all the
// same leaf: the hook lifts on the blade, the roll pays its length out along the leaf's line, turning and shrinking
// as it does, and the leaf it leaves behind stays where it was laid. `open` is the adult's own canopy progress
// (0..1); folding runs the same frames backwards and ends as the painted roll.
// Opening is the adult's: the same progress value lays the leaf out along the same roof line. The young leaf has one
// thing the adult's has not, the roll at its end: it lets go in the first third and the leaf runs on with a plain
// rounded tip; coming back, the leaf draws in and its end rolls up again into the painted roll.
// The line is laid so that its underside sits on the adult's shelter roof (neolbi.js `roof`), which is what the
// rain test uses. Numbers are tile pixels.
const HOOD={steps:20,rest:.5,box:[236,0,434,300],pivot:[60,225],lift:-.22,home:[326,216],radius:50,cut:[294,152,.55,20],
 line:[[256,122],[300,108],[354,97],[410,96],[465,113],[521,146],[576,181],[602,204]]};
const turned=([x,y],a)=>{const [px,py]=HOOD.pivot,c=Math.cos(a),s=Math.sin(a);return [px+(x-px)*c-(y-py)*s,py+(x-px)*s+(y-py)*c];};
function hoodPath(m){
 if(m.path)return m.path;
 const half=m.d.tongue[3]*.5,pts=HOOD.line,fine=[];
 for(let i=0;i<pts.length-1;i++){
  const p0=pts[Math.max(0,i-1)],p1=pts[i],p2=pts[i+1],p3=pts[Math.min(pts.length-1,i+2)];
  for(let j=0;j<16;j++){const t=j/16,t2=t*t,t3=t2*t;
   fine.push([.5*(2*p1[0]+(p2[0]-p0[0])*t+(2*p0[0]-5*p1[0]+4*p2[0]-p3[0])*t2+(3*p1[0]-p0[0]-3*p2[0]+p3[0])*t3),
              .5*(2*p1[1]+(p2[1]-p0[1])*t+(2*p0[1]-5*p1[1]+4*p2[1]-p3[1])*t2+(3*p1[1]-p0[1]-3*p2[1]+p3[1])*t3)]);}
 }
 fine.push(pts.at(-1));
 const len=[0];for(let i=1;i<fine.length;i++)len.push(len[i-1]+Math.hypot(fine[i][0]-fine[i-1][0],fine[i][1]-fine[i-1][1]));
 const total=len.at(-1);
 const pointAt=s=>{s=Math.max(0,Math.min(total,s));let i=1;while(i<len.length-1&&len[i]<s)i++;
  const f=(s-len[i-1])/Math.max(1e-6,len[i]-len[i-1]),a=fine[i-1],b=fine[i];
  return [a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f,Math.atan2(b[1]-a[1],b[0]-a[0])];};
 // the roof the shelter test expects, in tile pixels, for the tests and the review sheet
 const roof=[[175,84],[200,78],[225,79],[250,87],[275,102],[300,117],[308,126]].map(([x,y])=>
  [m.cx+(x-127)*7.0538/m.unit,m.ground-(192-y)*7.0538/m.unit]);
 return m.path={total,pointAt,roof,half};
}
// The blade in two: the dome that stays, and the hook that holds the roll. The hook is the first of the rolled
// length, so it goes as the roll leaves it; the cut is soft and lies under the laid leaf.
const hoodParts=new WeakMap();
function hoodBlade(m,sheet,state){
 let all=hoodParts.get(sheet);
 if(!all){all=new Map();hoodParts.set(sheet,all);}
 if(all.has(state))return all.get(state);
 const n=m.n,front=Leaf.texture(part(sheet,n,m.index.front),'bud:neolbi:front',state),k=front.width/n;
 const [x,y,a,soft]=HOOD.cut,dx=Math.cos(a),dy=Math.sin(a);
 const make=op=>{
  const im=fx().canvas(front.width,front.height),c=im.getContext('2d');
  c.drawImage(front,0,0);c.scale(k,k);c.globalCompositeOperation=op;
  const g=c.createLinearGradient(x,y,x+dx*soft,y+dy*soft);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,'#000');
  c.fillStyle=g;c.fillRect(0,0,n,front.height/k);return im;
 };
 const parts={dome:make('destination-out'),hook:make('destination-in'),h:front.height/k};
 all.set(state,parts);if(all.size>4)all.delete(all.keys().next().value);
 return parts;
}
const hoodFrames=new WeakMap();
function hoodFrame(m,sheet,state,step){
 const key=state+':'+step;
 let frames=hoodFrames.get(sheet);
 if(!frames){frames=new Map();hoodFrames.set(sheet,frames);}
 if(frames.has(key))return frames.get(key);
 const q=step/HOOD.steps,[bx,by,bw,bh]=HOOD.box;
 const out=fx().canvas(bw,bh),c=out.getContext('2d');
 c.translate(-bx,-by);
 const tex=name=>Leaf.texture(part(sheet,m.n,m.index[name]),'bud:neolbi:'+name,state&~Leaf.TORN);
 const path=hoodPath(m),[tx,ty,tl,th]=m.d.tongue,n=m.n;
 // The leaf already reaches the roll: unrolling goes on from there and its end never draws back.
 const reach0=.25*Math.min(1,q/.1),raise=ease(q/.3),laid=path.total*(reach0+(1-reach0)*ease((q-.02)/.98));
 // The roll is what has not been paid out yet: it is on the leaf's end until the end, and gets smaller as a roll
 // does (its radius goes with the root of the length left in it). It does not spin: it stays tangent to the leaf.
 const curl=tex('curl'),tongue=tex('tongue'),kx=tongue.width/n,left=clamp(1-(laid/path.total-.25)/.75),size=q>=1?0:Math.sqrt(left);
 const r=HOOD.radius*size,[ex,ey,ea]=path.pointAt(laid);
 // until the blade is up, the leaf it has paid out rises with the blade
 const at0=[HOOD.cut[0],HOOD.cut[1]],now=turned(at0,HOOD.lift*raise),full=turned(at0,HOOD.lift),dx=now[0]-full[0],dy=now[1]-full[1];
 c.save();c.translate(dx,dy);
 // the laid leaf, in thin slices along its line; it comes out of the blade at the blade's width and narrows to its tip
 const ds=1.5,stretch=tl/path.total,tipLength=30;
 for(let s=0;s<laid;s+=ds){
  // its end is a leaf's rounded tip; while the roll is still on it, the roll is the end
  const [x,y,a]=path.pointAt(s+ds/2),f=s/path.total,back=(laid-s)/tipLength,round=back<1?Math.sqrt(1-(1-back)*(1-back)):1;
  // one blade: as wide as the dome where it leaves it, narrowing evenly to the tip
  // one blade: it leaves the dome as broad as the dome's own side and narrows evenly to the tip. It widens upward,
  // so its underside stays on the roof line.
  const base=th*(1.06-.44*ease(f)),full=th*(1.4-.78*ease(f*1.15)),wide=full*round,up=(full-base)/2;
  c.save();c.translate(x,y);c.rotate(a);c.translate(0,-up);c.globalAlpha=clamp((s+2)/44);
  c.drawImage(tongue,(tx+s*stretch)*kx,(ty+th*.25)*kx,Math.max(1,(ds+2)*stretch)*kx,th*.5*kx,-ds/2-1,-wide/2,ds+2.5,wide);
  c.restore();
 }
 c.restore();
 // The roll leaves the hook and rides under the leading end of the leaf it is paying out.
 const endWide=th*(1.06-.44*ease(laid/path.total)),under=r-endWide*.32;
 const ride=[ex+dx-Math.sin(ea)*under-Math.cos(ea)*r*.8,ey+dy+Math.cos(ea)*under-Math.sin(ea)*r*.8],held=turned(HOOD.home,HOOD.lift*raise),go=ease(q/.28);
 const px=mix(held[0],ride[0],go),py=mix(held[1],ride[1],go);
 if(size>.06){c.save();c.translate(px,py);c.rotate((ea-HOOD.rest)*go);c.scale(size,size);c.translate(-HOOD.home[0],-HOOD.home[1]);
  c.globalAlpha=clamp((size-.06)/.12);c.drawImage(curl,0,0,n,n);c.restore();}
 const frame={out,x:bx,y:by,w:bw,h:bh,tip:[px+r*.2,py+r]};
 frames.set(key,frame);
 if(frames.size>44)frames.delete(frames.keys().next().value);
 return frame;
}
// Draws the whole front leaf (blade, laid length and roll). ctx is in tile pixels.
function hood(c,bud,o){
 if(bud.sheet){const own={};for(const k in o)if(o[k]!==undefined)own[k]=o[k];o={...bud,...own};}
 const m=model('neolbi'),sheet=bud.sheet||bud,state=o.leafState||0,open=clamp(o.open),n=m.n;
 const step=Math.round(open*HOOD.steps),front=part(sheet,n,m.index.front);
 if(!step){
  Leaf.draw(c,part(sheet,n,m.index.curl),'bud:neolbi:curl',state&~Leaf.TORN,0,0,n,n,o.snow||0);
  Leaf.draw(c,front,'bud:neolbi:front',state,0,0,n,n,o.snow||0);
  return;
 }
 const f=hoodFrame(m,sheet,state,step);
 const q=step/HOOD.steps,blade=hoodBlade(m,sheet,state),gone=ease(q/.24);
 c.save();pivot(c,HOOD.pivot[0],HOOD.pivot[1],HOOD.lift*ease(q/.3));
 c.drawImage(blade.dome,0,0,n,blade.h);
 if(gone<1){c.globalAlpha*=1-gone;c.drawImage(blade.hook,0,0,n,blade.h);}
 c.restore();
 if(o.snow>0)fx().leafSnow(c,blade.dome,o.snow,0,0,n,blade.h);
 // the laid leaf is the same blade going on: it lies over the dome and fades into it at its root
 c.drawImage(f.out,f.x,f.y,f.w,f.h);
 if(o.snow>0)fx().leafSnow(c,f.out,o.snow,f.x,f.y,f.w,f.h);
 if(o.rain&&open>.15){
  // rain runs off the lowest point, the end of the leaf
  const t=o.reduced?0:((o.time||0)*.97)%1;
  c.save();c.fillStyle='#a3d4d2';c.globalAlpha*=.83*(1-t);
  c.beginPath();c.ellipse(f.tip[0],f.tip[1]+t*26,1.7,2.5,0,0,7);c.fill();c.restore();
 }
}
// ----- one friend ------------------------------------------------------------------------------------------------
function draw(c,a,o,h){
 const s=o.species,m=model(s),sheet=a['bud_'+s],n=m.n,T=name=>part(sheet,n,m.index[name]);
 const k=o.kind||'idle',still=!!o.reduced,t=still?0:o.phase||0,seed=o.seed||0,rear=!!o.rear;
 const g=h.gait||{left:0,right:0,bob:0,reach:0,stroke:0,swing:0};
 const rest=o.restBlend??(REST.includes(k)?1:0),sit=o.sit||0,droop=o.droop||0,u=m.unit,f=m.f;
 const state0=o.leafState||0,snow=o.snow||0,whole=state0&~Leaf.TORN;
 const st=name=>TORN[s].includes(name)?state0:whole,state=state0;
 const nest=s==='superbum'?h.nest:null,hp=s==='neolbi'?h.hoodPose:null,cast=s==='madi'?h.cast:null,reach=h.reach;
 // adult units -> tile pixels
 // A young body is about six tenths of the adult's, so the adult's offsets shrink with it.
 const NK=4.4756/u*.62,HK=7.0538/u*.6,MK=26.125/u*.7;
 let stride=g.left/.32,bob=g.bob/u,lean=0,settle=(sit*45+droop*20)/u,squash=1;
 let feet=[0,1].map(i=>{const v=(i?g.right:g.left)/.32;return {dx:v*5*f,dy:-Math.max(0,v)*8*f,rot:v*.16};});
 let e=o.expression||(rest>.5?'sleepy':k==='groom'||k==='drink'?'focused':k==='held'?'surprised':'neutral'),look=0;
 let blink=!still&&((t+seed)%4.7)<.16;
 if(k==='held'&&!still){const w=Math.sin(t*9);feet=[0,1].map(i=>({dx:0,dy:2*f,rot:(i?-1:1)*w*.3}));lean=.03*Math.sin(t*6);}
 if(nest){
  bob=(nest.bob+nest.sink)*NK;lean=nest.tilt;squash=nest.squash;settle=(sit*10+droop*6)*NK;
  feet=nest.feet.map(q=>({dx:q.dx*NK,dy:q.dy*NK,rot:q.rot*.5}));e=nest.eyes;look=nest.look||0;
  blink=!still&&e==='neutral'&&(t+seed)%5.3<.13;
 }
 if(hp){
  bob=(hp.bob+hp.sink)*HK;lean=hp.body;settle=(sit+droop*.6)*16*HK;
  feet=[hp.left,hp.right].map(v=>({dx:v/.2*4*f,dy:-Math.max(0,v/.2)*6*f,rot:v*.5}));e=hp.eyes;look=hp.look||0;
  blink=!still&&t%4.7<.12;
 }
 if(cast){bob=cast.bodyY*MK;lean=cast.tilt;}
 if(reach)bob+=reach.reach*6*f;
 c.save();c.translate(627,1065.9);c.scale(u,u);c.translate(-m.cx,-m.ground);
 const paintFeet=()=>{
  if(rear||!m.feet.length)return;
  for(const [i,[x,y]] of m.feet.entries()){
   const q=feet[i],L=limb(sheet,m,'foot',i);
   c.save();o.tap?.(c,i?1:-1,x,m.ground,y);
   c.translate(q.dx,q.dy);pivot(c,x,y,q.rot);
   c.drawImage(L.im,...L.box,...L.box);
   c.restore();
  }
 };
 const base=c.getTransform();
 const torso=()=>{c.save();c.globalAlpha*=o.bodyAlpha??1;c.drawImage(T('torso'),0,0,n,n);c.restore();};
 // body: everything above the soles settles, leans and breathes together
 // A settling body rests on the ground and does not sink through it: what would go below the soles is taken up
 // by the body itself, which sits a little lower and wider. Only a rise leaves the ground.
 const down=Math.max(0,bob+settle),press=1-Math.min(.2,down/(m.ground*.62));
 c.translate(cast?cast.bodyX*MK:0,Math.min(0,bob+settle));
 if(press<1){c.translate(m.cx,m.ground);c.scale(1/Math.sqrt(press),press);c.translate(-m.cx,-m.ground);}
 if(lean||squash!==1){c.translate(m.cx,m.ground);c.rotate(lean);c.scale(1/Math.sqrt(squash),squash);c.translate(-m.cx,-m.ground);}
 const tilt=(o.leafTilt||0)+rest*.04+droop*.07+(still?0:Math.sin(t*1.4+seed)*.008);
 const sag=(rest*5+droop*14)*f*.5;
 const mop=m.q.mop&&m.at(m.q.mop[0],m.q.mop[1]);
 const leaf=(name,extra=0,dx=0,dy=0)=>{
  const L=m.leaves.find(l=>l.name===name);
  c.save();c.translate(dx,dy+sag*L.gain);
  // A mop of interlocked curls (Willinckii) nods as one about the crown; only a leaf's own gesture turns it alone.
  if(mop)pivot(c,mop[0],mop[1],tilt*m.q.mop[2]+extra,1+droop*.04,1-droop*.05);
  else pivot(c,L.p[0],L.p[1],tilt*L.gain+extra,1+droop*.04,1-droop*.05);
  Leaf.draw(c,T(name),'bud:'+s+':'+name,st(name),0,0,n,n,snow);
  c.restore();
 };
 const local=fn=>{c.save();c.translate(m.cx,m.ground);c.scale(1254/48/u,1254/48/u);fn(c);c.restore();};
 const sway=still?0:Math.sin(t*1.4+seed-.7)*.01;
 const groom=k==='groom'&&!still?g.reach:0,wave=still?0:Math.sin(t*10);
 const mist=s==='bonbon'&&o.mist!=null&&!still?Math.sin(clamp(o.mist/4)*Math.PI):0;
 // Only a leaf the painting was cut to show behind the body is drawn before it (young-rig-data `behind`). Every other
 // leaf goes over the body in the order it was cut, so the hidden part of the body never shows through a leaf.
 const paintBehind=()=>{
  if(s==='neolbi'){const L=m.leaves[0];c.save();pivot(c,L.p[0],L.p[1],(hp?hp.rear:0)+(o.leafTilt||0)*.42);Leaf.draw(c,T('rear'),'bud:neolbi:rear',state,0,0,n,n,snow);c.restore();}
  if(s==='madi'){const L=m.leaves[0];c.save();pivot(c,L.p[0],L.p[1],tilt*L.gain+sway*.6+(cast?-.05*cast.leaf:0));Leaf.draw(c,T('rear'),'bud:madi:rear',state,0,0,n,n,snow);c.restore();}
 };
 if(s==='madi'){
  // Madi lives under its front leaf: the leaf lifts and the body shows.
  const shy=k==='startle'||o.madiClip==='fold'||rest>.5;
  const t0=o.madiAge??t,peek=o.madiClip==='peek'&&!still?Math.sin(Math.PI*clamp(t0/1.9)):0;
  const moving=Math.abs(stride)>.02||k==='walk';
  // 바람: the leaf presses down, then flaps up once (cast.leaf +.16 -> -.61). 온기: the leaf is held up and the body
  // leans out to nudge the warm stone (cast.reveal, cast.reach). Both clocks are the adult's.
  const lift=(cast?34*cast.reveal-(cast.leaf>0?12:30)*cast.leaf:shy?-24:moving?7:16*peek)*m.k,flap=cast?.07*cast.leaf:0;
  const nudge=cast?cast.reach*10*m.k*((o.side||1)>0?1:-1):0;
  // The rear dome never shows through the front leaf's arch: it ends behind the arch, however far the leaf is lifted.
  c.save();c.translate(0,-lift*.3);c.beginPath();c.rect(-n,-n,n*3,n+m.at(0,272)[1]-Math.max(0,lift)*.7);c.clip();paintBehind();c.restore();
  // under a lifted leaf the body goes on up to the leaf: the same body, drawn once more behind itself
  if(lift>0){c.save();c.translate(nudge,-lift);torso();c.restore();}
  c.save();c.translate(nudge,0);torso();
  if(!rear&&!shy)paintFace(c,m,a,T,e,blink,look);
  c.restore();
  h.cover?.();
  const L=m.leaves[1];
  c.save();c.translate(0,-lift);pivot(c,L.p[0],L.p[1],tilt*L.gain+flap);
  Leaf.draw(c,T('front'),'bud:madi:front',st('front'),0,0,n,n,snow);c.restore();
  c.restore();return;
 }
 paintBehind();
 // arms are bumps on the trunk; they turn at the shoulder and never stretch
 if(!rear&&m.arms){
  for(const [i,[x,y]] of m.arms.entries()){
   const d=i?1:-1,target=o.hands?.[i];let angle=-d*stride*.12;
   if(groom&&i)angle-=d*(1.15*groom+.1*wave*groom);
   else if(target){
    const tx=m.cx+target.x*1254/48/u,ty=m.ground+target.y*1254/48/u;
    angle=Math.max(-1.5,Math.min(1.5,-Math.atan2(tx-x,ty-y)))*.9;
   }
   else if(k==='splash'&&!still)angle-=d*(.5+Math.sin(t*7)*.25*d);
   else if(k==='litter')angle-=d*1.3*(o.litterUp||0);
   else if(k==='drink'&&!i)angle+=.5;
   else if(o.antWatch?.side===d)angle-=d*o.antWatch.wave*.8;
   angle+=d*droop*.2;
   const L=limb(sheet,m,'arm',i);
   c.save();pivot(c,x,y,angle);c.drawImage(L.im,...L.box,...L.box);c.restore();
  }
 }
 torso();
 // The feet are bumps painted over the trunk's lower edge. Undo the body's own motion for them: a planted foot stays.
 c.save();
 if(lean||squash!==1){c.translate(m.cx,m.ground);c.scale(Math.sqrt(squash),1/squash);c.rotate(-lean);c.translate(-m.cx,-m.ground);}
 c.translate(0,-Math.min(0,bob+settle)*.85);paintFeet();c.restore();
 if(!rear)paintFace(c,m,a,T,e,blink,look);
 h.cover?.();
 switch(s){
 case 'ridley':{
  const preen=groom*(.09+.03*wave);
  leaf('sprout',sway+groom*.05*wave);leaf('front',preen);
  // the curled end is the same leaf: it follows, and gives a little at the cut
  const L=m.leaves[1],[jx,jy]=m.at(228,104);
  c.save();c.translate(0,sag);pivot(c,L.p[0],L.p[1],tilt+preen,1+droop*.04,1-droop*.05);pivot(c,jx,jy,(tilt+preen)*.35+sway);
  Leaf.draw(c,T('curl'),'bud:ridley:curl',whole,0,0,n,n,snow);c.restore();
  break;}
 case 'bonbon':{
  const fan=mist*.03+groom*.07*(.5+.5*wave);leaf('left',sway-fan);leaf('right',-sway*.6+fan);
  leaf('cap',o.ladyGuest?.tilt||0);
  if(o.ladyGuest)local(ctx=>o.ladyGuest.draw(ctx));
  break;}
 case 'bosong':{
  const fan=groom*.06*(.5+.5*wave)+(k==='drink'&&!still?.03:0);leaf('left',sway-fan);leaf('right',sway*.7+fan);
  leaf('wrap',groom*.05);break;}
 case 'neolbi':{
  const open=clamp(hp?hp.open:o.canopy||0),[px,py]=m.at(300,300);
  c.save();c.translate(0,sag);pivot(c,px,py,(hp?hp.front*.7:0)+(o.leafTilt||0));
  // the deferred pass (scene: over the sheltered friend) draws the same leaf from what the bud carries
  const bud={sheet,leafState:state,snow,rain:o.rain||hp?.rain,time:t,reduced:still};
  if(!(open>0&&o.deferFront&&o.onHood?.(c.getTransform(),bud)))hood(c,bud,{open});
  c.restore();break;}
 case 'jureong':{
  // The body sweeps over the feet as the adult's does (rig.draw). The two rolled ends are heavy: they trail the
  // sweep and roll a little on their own centres, loosening as they brush the ground.
  const raking=o.rake!=null,rake=!raking||still?0:Math.sin((o.phase||0)*4.2-.55);
  const roll=name=>{
   const [x,y]=m.at(...m.q.rolls[name]),L=m.leaves.find(l=>l.name===name),side=name==='curlL'?-1:1;
   const turn=rake*.3+stride*.07*side+sway*2,open=1+.035*Math.max(0,rake*side);
   c.save();c.translate(0,sag*L.gain);pivot(c,L.p[0],L.p[1],tilt*L.gain,1+droop*.04,1-droop*.05);pivot(c,x,y,turn,open,open);
   Leaf.draw(c,T(name),'bud:jureong:'+name,whole,0,0,n,n,snow);c.restore();
  };
  leaf('inner');leaf('arch');leaf('band');leaf('archR');roll('curlR');roll('curlL');
  if(o.windLeaf)local(o.windLeaf);
  break;}
 case 'duri':{
  // The mop is one head of interlocked curls. Its locks are separate layers for the coat only; they never move
  // against each other, so no seam between them can open. Gathering and carrying nod the whole mop toward the bundle.
  const grip=reach?.grip||0,turn=reach?.turn||0,nod=turn*.16;
  leaf('right',nod);
  if(reach?.held&&a.willinckiiBundle){
   // the bundle is held in the fold of the right lock and rides with the mop
   const [bx,by]=m.at(292,190);
   c.save();pivot(c,mop[0],mop[1],tilt*m.q.mop[2]+nod);
   c.globalAlpha*=reach.held;c.translate(bx,by-3*grip*f);c.rotate(.26*grip);
   const w=250/u;c.drawImage(a.willinckiiBundle,-w*.5,-w*.2,w,w*.625);c.restore();
  }
  leaf('left',nod);leaf('middle',nod);
  break;}
 case 'superbum':{
  {
   const L=m.leaves[0];
   c.save();c.translate(0,(nest?.crownLift||0)*NK*.5);pivot(c,L.p[0],L.p[1],(nest?.crown||0)*.7+(o.leafTilt||0)*.5,nest?.crownScale||1,nest?.crownScale||1);
   Leaf.draw(c,T('crown'),'bud:superbum:crown',state,0,0,n,n,snow);
   if(o.rainGesture){
    const [x,y]=m.at(163,70);
    c.save();c.translate(x,y+o.rainGesture.dip*NK*.5);c.scale(NK*.9,NK*.9);c.translate(-238,-155);
    o.rainGesture.draw(c,c.getTransform());c.restore();
   }
   water(c,m,o,nest,t,still,h.stream,.7*m.k,(nest?.crown||0)*.7+(o.leafTilt||0)*.5);
   c.restore();
  }
  const sk=nest?.skirt||[0,0],up=nest?.skirtLift||[0,0];
  leaf('left',sk[0],0,-up[0]*40*NK);leaf('right',sk[1],0,-up[1]*40*NK);
  const L=m.leaves[3];
  c.save();c.translate(0,(nest?.crownLift||0)*NK*.5);pivot(c,L.p[0],L.p[1],(nest?.crown||0)*.7+(o.leafTilt||0)*.5,nest?.crownScale||1,nest?.crownScale||1);
  Leaf.draw(c,T('brim'),'bud:superbum:brim',whole,0,0,n,n,snow);c.restore();
  break;}
 case 'maria':{
  // Adult Maria shears her wrap with each step (stride*.112). The two fans turn on their shared stem.
  const flutter=g.left*.112*.48;
  leaf('fanL',flutter);leaf('fanR',flutter);
  leaf('frontL',stride*.03);leaf('frontR',stride*.03);
  break;}
 }
 c.restore();
}
function paintFace(c,m,a,T,e,blink,look){
 if(e==='neutral'&&!blink&&!look)c.drawImage(T('face'),0,0,m.n,m.n);
 else face(c,m,e,blink,look,a.coatInk);
}
// Superbum's rain bowl. The water lies behind the pale dome and in front of the crown lobes, so the dome hides its
// near edge and only the far side of the pool shows over the top: held water, not a disc laid on the leaf. The
// surface stays level when the crown tips, and leans to the pouring side. Level, shimmer and the stream follow the
// adult's pose.
function water(c,m,o,nest,t,still,stream,NK,turn){
 const fill=clamp(o.water||0),pour=nest?.pour||0;
 if(!(fill>.03)&&!(pour>.02))return;
 const side=(o.side||1)>0?1:-1,L=m.leaves[0];
 const [x,y]=m.at(163+side*pour*16,101-9*fill),rx=(60+16*fill)*m.k,ry=(12+7*fill)*m.k;
 c.save();pivot(c,L.p[0],L.p[1],-turn);
 c.beginPath();c.ellipse(x,y,rx,ry,0,0,7);c.clip();
 const g=c.createLinearGradient(0,y-ry,0,y+ry);
 g.addColorStop(0,'rgba(120,160,150,.9)');g.addColorStop(.35,'rgba(150,196,190,.88)');g.addColorStop(1,'rgba(176,214,204,.88)');
 c.fillStyle=g;c.fillRect(x-rx,y-ry,rx*2,ry*2);
 // the lobes behind lean over the pool and darken its far edge
 c.strokeStyle='rgba(82,104,70,.4)';c.lineWidth=3*m.k;c.beginPath();c.ellipse(x,y+1.5*m.k,rx,ry,0,Math.PI,Math.PI*2);c.stroke();
 c.strokeStyle='rgba(244,251,242,.6)';c.lineWidth=1.3*m.k;c.lineCap='round';
 const sx=x+(still?0:Math.sin(t*.8)*rx*.25),lift=still||!nest?.shimmer?0:Math.sin(t*2.1)*.8*m.k;
 c.beginPath();c.moveTo(sx-rx*.5,y-ry*.42+lift);c.quadraticCurveTo(sx-rx*.2,y-ry*.62+lift,sx+rx*.08,y-ry*.5+lift);c.stroke();
 c.beginPath();c.moveTo(sx+rx*.3,y-ry*.4-lift);c.lineTo(sx+rx*.46,y-ry*.33-lift);c.stroke();
 c.restore();
 if(pour>.02&&stream){
  // the stream leaves from the low end of the tipped brim
  const [px,py]=m.at(side>0?296:30,166);
  c.save();c.translate(px,py);c.scale(NK,NK);stream(c,0,0,side>0?1:0,pour,t,still);c.restore();
 }
}
function tiles(sp){const d=Data[sp];return d?d.tiles.map((name,i)=>({name,role:d.roles[i]})):null;}
return Object.freeze({files,has,draw,hood,brushTip,perches,tiles,model,rigPoint,names,hoodPath:()=>hoodPath(model('neolbi'))});
});
