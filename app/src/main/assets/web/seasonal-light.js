// Light stays in world coordinates. The projection never changes the paper grade,
// the simulation's shade/water model, silhouette picking, or a friend's rig.
(function(root,factory){
 const api=factory();
 if(typeof module==='object')module.exports=api;else root.ForestSeasonalLight=api;
})(globalThis,function(){
'use strict';
const lamps=new WeakMap(),frames=new WeakMap(),brushes=new Map(),crowns=new WeakMap();
const clamp=x=>Math.min(1,Math.max(0,x));
const visible=(v,x,y,rx,ry)=>!v||x+rx>=v.x0&&x-rx<=v.x1&&y+ry>=v.y0&&y-ry<=v.y1;
function garden(p){
 const r=Forest.World.REGIONS.forest;
 return p.x>=r.x0&&p.x<r.x1&&p.y>=r.y0&&p.y<r.y1;
}
function profile(s,cal,phase){
 const light=Forest.Environment.solar(s);
 const blend=cal.blend??1;
 const amount=key=>cal.id===key?blend:cal.prev===key?1-blend:0;
 const spring=amount('spring'),summer=amount('summer'),autumn=amount('autumn'),winter=amount('winter');
 const {morning,evening,night,clear,direct:sun,cast,elevation}=light;
 const wind=s.settings.reducedMotion?0:s.weather.wind;
 return {spring,summer,autumn,winter,night,evening,morning,clear,sun,cast,wind,
  time:s.settings.reducedMotion?0:phase,
  length:.19+.21*(1-elevation)+.04*autumn,
  warmth:(.14+.08*autumn)*sun+.57*light.warmth};
}
// Small feathered watercolor stamps shared across seasons. Colors are a fixed
// palette. Alpha and placement, never cache keys, follow the clock.
function wash(c,color,x,y,rx,ry,a,angle=0){
 if(a<.005)return;
 let brush=brushes.get(color);
 if(!brush){
  brush=ForestEffects.canvas(80,80);
  const g=brush.getContext('2d'),radial=g.createRadialGradient(40,40,0,40,40,40);
  radial.addColorStop(0,color);
  if(color===leafGlow){
   // Roll the bright core off into a longer, faint edge on the cached brush.
   radial.addColorStop(.36,color+'9c');radial.addColorStop(.69,color+'2b');
   radial.addColorStop(.9,color+'05');
  }else{
   radial.addColorStop(.40,color+'ae');radial.addColorStop(.74,color+'38');
  }
  radial.addColorStop(1,color+'00');
  g.fillStyle=radial;g.fillRect(0,0,80,80);brushes.set(color,brush);
 }
 c.save();c.translate(x,y);if(angle)c.rotate(angle);
 c.globalAlpha*=clamp(a);c.drawImage(brush,-rx,-ry,rx*2,ry*2);c.restore();
}
// Downsample the actual foliage before inking. This softens tiny twigs without
// filtering, reading back, or copying the world canvas on every frame.
const ink=['#726076','#385855','#766066','#53647c'];
// Flecks are pigment inside the existing shadow, never a second pool on the
// ground. Bake them in crown coordinates so the same projection, flip and
// breeze move both. Shared brushes use no simulation RNG or pixel reads.
// Keep headroom for bright flecks by thinning only the cached shade. Its
// opacity is restored when drawing the combined tile, without a second pass.
const shadeInk=.5;
// A high cloud crosses the world from east to west. Use the same soft
// edge for the ground, a friend's leaf highlights, tree ink and the lake.
// The night clock owns the motion. A quality change never starts a cloud.
const cloudPasses=[619,724,826,957,1061],cloudTop=-4,cloudSpan=8;
const clouds=new WeakMap();
let cloudPaper;
function cloudAxis(y){
 return .26*Math.sin(2.9*y-.39)+.06*Math.sin(7*y+.05)+.04*Math.cos(10.3*y+.65);
}
function cloudWeight(u,y){
 const extent=.77+.074*Math.cos(4*y)+.052*Math.sin(8.8*y+.2);
 const distance=Math.abs(u-cloudAxis(y))/extent;
 const k=clamp((1-distance)/.675);
 return k*k*(3-2*k)*(.93+.05*Math.cos(5.2*y+3*u)+.02*Math.sin(16*y-9*u));
}
function cloudFrame(sc,s,fraction,view){
 const band=clouds.get(sc);
 if(band)band.depth=0;
 if(s.settings.reducedMotion||sc.inspector||sc.editing||s.previewTime)return;
 const t=Forest.Environment.dayTime(s)+fraction;
 if(t<619||t>1128)return;
 const day=Math.floor(s.worldTick/Forest.Environment.DAY_SECONDS);
 for(let i=0;i<cloudPasses.length;i++){
  const age=t-cloudPasses[i]-(day*7+i*3)%11;
  if(age<0)return;
  if(age>61)continue;
  const center=4.65-age*(i%2?.116:.131);
  if(view&&(center+1.25<view.x0||center-1.25>view.x1))return;
  const moon=globalThis.ForestEffects?.lakeLightProfile?.(s);
  if(!moon?.moon||!moon.sun.clear)return;
  const depth=Math.sqrt(moon.moon*moon.sun.clear)*(.91+.09*Math.cos(i*3.1));
  if(depth<.005)return;
  if(band){band.center=center;band.depth=depth;}
  else clouds.set(sc,{center,depth});
  return;
 }
}
function moonAt(sc,x,y){
 const band=clouds.get(sc);
 return band?.depth?1-.78*band.depth*cloudWeight(x-band.center,y):1;
}
function cloudShadow(sc,c,w,h,view){
 const band=clouds.get(sc);
 if(!band?.depth)return;
 const left=band.center-1.25,top=cloudTop;
 const x0=Math.max(left,view.x0),y0=Math.max(top,view.y0);
 const dx=Math.min(left+2.5,view.x1)-x0,dy=Math.min(top+cloudSpan,view.y1)-y0;
 if(dx<=0||dy<=0)return;
 if(!cloudPaper){
  const width=96,height=288;
  cloudPaper=ForestEffects.canvas(width,height);
  const g=cloudPaper.getContext('2d'),im=g.createImageData(width,height);
  for(let row=0,i=0;row<height;row++){
   const y=cloudTop+(row+.5)*cloudSpan/height;
   for(let col=0;col<width;col++){
    const u=((col+.5)/width-.5)*2.5;
    im.data[i++]=22;im.data[i++]=34;im.data[i++]=57;
    im.data[i++]=Math.round(255*cloudWeight(u,y));
   }
  }
  g.putImageData(im,0,0);
 }
 const alpha=c.globalAlpha;
 c.globalAlpha=alpha*.205*band.depth;
 const sx=cloudPaper.width/2.5,sy=cloudPaper.height/cloudSpan;
 c.drawImage(cloudPaper,(x0-left)*sx,(y0-top)*sy,dx*sx,dy*sy,x0*w,y0*h,dx*w,dy*h);
 c.globalAlpha=alpha;
}
// Compute the ground light once per visible stand. The water keeps its
// brighter crescent. The overhead canopy admits less of that faint light.
const canopyTransmission=[0,.38,.66,.85,1,.85,.66,.38];
function treeProfile(s,cal,time){
 const m=profile(s,cal,time);
 if(!m.sun&&m.night>0&&globalThis.ForestEffects?.lakeLightProfile){
  const {moon,phase}=ForestEffects.lakeLightProfile(s);
  if(moon>0&&m.clear>0){
   m.lunar=true;
   m.sun=.25*moon*m.clear*canopyTransmission[phase];
   m.cast=.38;
   m.length=.29;
  }
 }
 return m;
}
// Moon shadows retain more pigment under the night wash. The broad,
// open zelkova crown needs more depth than a weeping willow curtain.
const moonDensity={cherry:3.75,zelkova:3.96,willow:2.85};
const moonDepth={cherry:1.18,zelkova:1.08,willow:1.02};
const leafGlow='#ffffed',moonInk='#192b42';
const fleckGain={cherry:.90,zelkova:.85,willow:1};
const openings=new WeakMap();
let fleckSheet;
function canopyLight(target,type,seed,gain,young=false,projected=!young,lunar=false){
 const willow=type==='willow',broad=type==='zelkova';
 // Scale both the steady wash and the moving openings, leaving root ink alone.
 // Growth sprites already use a dedicated low gain of .58.
 if(!young&&!lunar)gain*=fleckGain[type]??1;
 let state=173+seed*997+(willow?7:broad?71:0);
 const rand=()=>((state=(Math.imul(1664525,state)+1013904223)>>>0)/4294967296);
 // A single scratch surface, shared even between growth stages. Clip the
 // light against the actual soft canopy, keeping root ink and gaps clear.
 const tile=fleckSheet??=ForestEffects.canvas(120,88),g=tile.getContext('2d');
 g.clearRect(0,0,120,88);
 // Leave a stretch of uninterrupted shade. Small satellites belong to a
 // branch, rather than occupying evenly spaced slots across the tree.
 const centers=willow?[[38,36],[87,30],[70,24]]:broad?[[29,27],[82,31],[48,18]]:[[30,32],[77,25],[93,34]];
 const drift=rand()*8-4;
 const cluster=(ctx,x,y,size,n,strength)=>{
  wash(ctx,lunar?moonInk:'#ffedac',x,y,(willow?6:broad?10:12)*size,16*size,.52*strength);
  for(let j=0;j<n;j++){
   const r=size*(.43+.85*rand()),px=x+(rand()-.5)*(willow?7:16),py=y+20*(rand()-.5);
   const rx=(willow?1.55:broad?1.87:2.3)*r,ry=(willow?12:6.8)*r;
   wash(ctx,lunar?moonInk:leafGlow,px,py,rx*(lunar?1.87:1.10),ry*(lunar?1.45:1.10),strength,.28*(rand()-.5));
  }
 };
 // Only the two outer openings breathe. Each occupies its own half of
 // one small sheet, clipped before the shadow itself receives any light.
 const gaps=ForestEffects.canvas(120,64),p=gaps.getContext('2d');
 if(broad&&!young){
  // A wide, open crown leaves narrow slivers of sun at different depths.
  // Leave the trunk and the middle of the projected forks in shadow.
  for(const [x,y,size,n,a] of [[14,36,.70,4,.65],[26,27,.85,6,.91],[34,42,.62,4,.62],
   [43,20,.64,4,.73],[54,32,.57,3,.49],[72,19,.75,5,.8],[83,39,.7,4,.63],
   [90,27,.86,6,.84],[105,38,.62,4,.65]]){
   cluster(g,x+drift,y,size,n,a);
  }
  cluster(p,31+drift,30,.86,7,.95);
  cluster(p,45+drift,23,.64,4,.79);
  cluster(p,79+drift,26,.81,7,.91);
  cluster(p,94+drift,33,.66,4,.74);
 }else{
  for(let i=0;i<centers.length;i++){
   const x=centers[i][0]+drift,y=centers[i][1]+rand()*8-4;
   const size=i===2?.81:1.08;
   cluster(g,x,y,size,willow?5:broad?10:8,i===2?.63:.88);
   if(i===2)continue;
   const side=i?-1:1;
   cluster(g,x-9*side,y+7,.84,willow?3:6,.65);
   if(broad)cluster(g,x-16*side,y-3,.81,7,.71);
   cluster(p,x+8*side,y+4,1.18,willow?8:12,1);
   cluster(p,x-3*side,y-7,.91,5,.86);
  }
  if(!willow)cluster(g,58+drift,33,.7,4,.53);
 }
 if(lunar){
  // Leave the actual paper, moss and sand visible through the canopy.
  // Cut both sets of openings only in the cached silhouette. The moving
  // layer restores a little of the same ink as the crown swings back.
  target.save();target.globalCompositeOperation='destination-out';
  target.globalAlpha=gain;target.drawImage(tile,0,0);
  p.globalCompositeOperation='destination-in';p.drawImage(target.canvas,0,0);
  target.drawImage(gaps,0,0);
  target.restore();
  openings.set(target.canvas,{gaps,gain,lunar});
  return;
 }
 p.globalCompositeOperation='destination-in';
 p.drawImage(target.canvas,0,0,120,88);
 openings.set(target.canvas,{gaps,gain,lunar});
 g.save();g.globalCompositeOperation='destination-in';
 g.drawImage(target.canvas,0,0,120,88);g.restore();
 target.save();
 if(projected){
  target.globalCompositeOperation='destination-in';
  target.fillStyle='#fff';target.globalAlpha=shadeInk;target.fillRect(0,0,120,88);
 }
 target.globalCompositeOperation='source-over';target.globalAlpha=gain;
 target.drawImage(tile,0,0,target.canvas.width,target.canvas.height);
 if(projected)target.drawImage(tile,0,0,120,88);
 target.restore();
}
// Share the projection and the wind front with the crown. No per-frame
// paths, masking, filters or canvas allocation. Fade out detail on zoom-out.
function drawShade(c,tile,x,y,w,h,camera,pose,seed){
 c.drawImage(tile,x,y,w,h);
 if(!pose||camera?.overview||camera?.z<=.55)return;
 const layer=openings.get(tile);
 if(!layer)return;
 const detail=clamp(((camera?.z??1)-.55)/(layer.lunar?.25:.35));
 const strength=clamp((pose.wind-5)/26);
 const time=ForestTreeWind.windPhase(pose.phase,pose.bearing,pose.x,pose.y).t;
 const phase=time*Math.PI/2+seed*.73;
 const alpha=c.globalAlpha,peak=alpha*layer.gain*detail*strength;
 for(let i=0;i<2;i++){
  const t=phase+i*2.28;
  const gap=.5+.37*Math.sin(t)+.13*Math.sin(2*t+.8*i);
  c.globalAlpha=peak*(layer.lunar?.87*(1-gap):.06+.88*gap*gap);
  c.drawImage(layer.gaps,i*60,0,60,64,x+i*w*.5,y,w*.5,h*64/88);
 }
 c.globalAlpha=alpha;
}
// Growth art is a 6x6 sheet. Use its actual planted silhouette, keyed by
// row and season only. No per-tree copies or animation-time cache keys.
function shadow(atlas,cell,rootContact,type,crownSeed,row,lunar=false){
 const growing=row!=null;
 let slots=crowns.get(atlas);
 if(!slots){slots=[];crowns.set(atlas,slots);}
 // Six rows of four seasons per palette, independent of moon phase.
 const key=(lunar?24:0)+(growing?row*4+cell:cell+(rootContact?4:0));
 if(slots[key])return slots[key];
 const tile=ForestEffects.canvas(120,88),g=tile.getContext('2d');
 const grid=growing?6:2,w=atlas.width/grid,h=atlas.height/grid;
 // Reuse a soft bleed under the actual twigs. The fading tip is away
 // from the root. Cutting the lower quarter would detach the shadow.
 const x=(growing?cell:cell%2)*w,y=(row??Math.floor(cell/2))*h;
 // Keep the fine root contact separate from the soft penumbra of high branches.
 const high=rootContact&&cell!==3,wide=type==='cherry'&&!!crownSeed;
 const blur=lunar?(high?2.35:wide?1.85:1.45):(high?3.6:wide?2.6:1.7);
 g.filter='blur('+blur+'px)';g.globalAlpha=high?.91:wide?.88:.74;
 g.drawImage(atlas,x,y,w,h,0,0,120,88);
 g.filter='none';g.globalAlpha=lunar?.62:high?.18:wide?.34:.52;
 g.drawImage(atlas,x,y,w,h,0,0,120,88);
 g.globalAlpha=1;g.globalCompositeOperation='source-in';g.fillStyle=lunar?moonInk:high&&cell===1?'#4b6148':ink[cell];g.fillRect(0,0,120,88);
 const fade=g.createLinearGradient(0,0,0,88);
 fade.addColorStop(0,'#fff0');fade.addColorStop(.19,lunar?'#ffffffae':'#ffffff8c');
 fade.addColorStop(.57,'#ffffffcd');
 // The flare is already against the ground. Fade it out of the cast
 // silhouette so it does not appear again, turned over, in front of the roots.
 fade.addColorStop(rootContact?.91:.98,'#fff');
 fade.addColorStop(rootContact?.974:1,'#fff0');
 g.globalCompositeOperation='destination-in';g.fillStyle=fade;g.fillRect(0,0,120,88);
 if(cell!==3)canopyLight(g,type,crownSeed,(growing?.58:1)*(cell===2?.62:cell===0?.86:1),growing,true,lunar);
 slots[key]=tile;return tile;
}
// The mature atlases share a registered root across their seasonal cells.
// These are the points where the painted trunks widen into the root flare.
const growthRow={cherry:0,zelkova:2,willow:4};
const rootMarks={zelkova:[.53,.95,.158],cherry:[.445,.954,.134],willow:[.155,.953,.124]};
function treeFoot(type,x,y,width,height,anchor,facing,stage=2,cal){
 const [trunk,base,spread]=rootMarks[type];
 // The young willow shifts its trunk as the growth atlas blends into winter.
 const blend=cal?.blend??1;
 const cold=(cal?.id==='winter'?blend:0)+(cal?.prev==='winter'?1-blend:0);
 const young=type==='willow'&&stage===1?.18+.055*cold:anchor;
 const u=stage===2?trunk:young,v=stage===2?base:.956;
 return {x:x+(u-anchor)*facing*width,y:y+(v-1)*height,u,v,spread:stage===2?spread:stage===1?.136:.12,row:stage<2?growthRow[type]+stage:null};
}
const rootMasks=new WeakMap();
const rootTop=.86,rootDepth=.008;
function rootMask(atlas,cell,foot){
 let masks=rootMasks.get(atlas);
 if(!masks){masks=[];rootMasks.set(atlas,masks);}
 const {row}=foot,grid=row==null?2:6,key=(row??0)*4+cell;
 if(masks[key])return masks[key];
 const w=atlas.width/grid,h=atlas.height/grid;
 const tile=ForestEffects.canvas(160,40),g=tile.getContext('2d');
 const {u,v,spread}=foot,top=rootTop,left=Math.max(0,u-.25);
 const x=((row==null?cell%2:cell)+left)*w,y=((row??Math.floor(cell/2))+top)*h;
 // Ink the actual root forks with a little bleed and room below each tip.
 const stamp=()=>g.drawImage(atlas,x,y,.5*w,(1-top)*h,0,0,160,36);
 g.filter='blur(2.6px)';g.globalAlpha=.83;stamp();
 g.filter='blur(.75px)';g.globalAlpha=.76;stamp();
 g.globalAlpha=1;
 g.filter='none';
 g.globalCompositeOperation='source-in';g.fillStyle='#605449';g.fillRect(0,0,160,40);
 const fade=g.createLinearGradient(0,0,0,40);
 fade.addColorStop(0,'#fff0');fade.addColorStop(.30,'#fff');fade.addColorStop(.93,'#fff');fade.addColorStop(1,'#fff0');
 g.globalCompositeOperation='destination-in';g.fillStyle=fade;g.fillRect(0,0,160,40);
 // Bake the short soil wash behind the forks so each contact costs one draw.
 g.globalCompositeOperation='destination-over';
 const center=row===5?(cell===3?.235:.18):u;
 // Occlusion fills the soil enclosed by the outer roots. Keep its core
 // continuous across the open forks and feather only the exposed rim.
 g.save();
 const cx=(center-left)*320,cy=(v-top-rootDepth)*36/(1-top),radius=spread*320;
 g.translate(cx,cy);
 // The rear edge climbs up under the flare. The front follows the
 // longer central roots, leaving the area beyond the tips unpainted.
 g.filter='blur(2.7px)';
 g.fillStyle='#514d42cc';
 g.beginPath();
 g.moveTo(-radius,2);
 g.quadraticCurveTo(-radius*.30,-8,0,-9);
 g.quadraticCurveTo(radius*.42,-7,radius,1);
 g.bezierCurveTo(radius*.6,9,radius*.14,11,-radius*.12,10);
 g.quadraticCurveTo(-radius*.55,10,-radius,2);
 g.fill();g.restore();
 return (masks[key]=tile);
}
function treeContact(c,foot,width,height,contrast,atlas,facing,cal,shape){
 if(!atlas){
  const rx=width*foot.spread,ry=height*.074;
  wash(c,'#665a50',foot.x,foot.y+ry*.32,rx,ry,.15+.24*contrast);
  return;
 }
 // Ground contact follows the painted forks, never the solar shear.
 const {u,v}=foot,blend=cal?.blend??1,top=rootTop,left=Math.max(0,u-.25);
 c.save();
 c.transform(facing,(shape?.rise||0)*height/width,-facing*(shape?.sweep||0)*width/height,1,foot.x,foot.y);
 const alpha=c.globalAlpha;
 const paint=(season,weight)=>{
  if(weight<.005)return;
  const cell=Forest.Environment.SEASONS.indexOf(season??'spring');
  if(cell<0)return;
  c.globalAlpha=alpha*weight*(.33+.32*contrast);
  c.drawImage(rootMask(atlas,cell,foot),(left-u)*width,(top-v+rootDepth)*height,
   .5*width,(1-top)*height*40/36);
 };
 paint(cal?.id,blend);
 if(blend<1)paint(cal.prev,1-blend);
 c.restore();
}
// The billboard projection collapses a round trunk to a line at low angles.
// Project the measured first fork, then restore the missing transverse width
// on the ground. The taper dissolves where the cast branches take over.
const forkMarks={cherry:[.455,.672,.046],zelkova:[.524,.708,.074],willow:[.228,.649,.068]};
const growthForks=[
 [.491,.48,.035],[.493,.52,.054], // cherry
 [.484,.52,.033],[.493,.58,.054], // zelkova
 [.36,.52,.035],[.267,.64,.052]   // willow
];
let trunkBrush;
function trunkPenumbra(){
 if(trunkBrush)return trunkBrush;
 const tile=ForestEffects.canvas(96,64),g=tile.getContext('2d');
 g.fillStyle='#465344';
 const taper=()=>{
  g.beginPath();g.moveTo(9,13);g.bezierCurveTo(36,15,65,19,93,24);
  g.lineTo(93,40);g.bezierCurveTo(65,45,36,49,9,51);
  g.quadraticCurveTo(-2,32,9,13);g.fill();
 };
 g.filter='blur(5px)';taper();g.filter='blur(2px)';g.globalAlpha=.5;taper();
 g.filter='none';g.globalAlpha=1;
 const ramp=g.createLinearGradient(0,0,96,0);
 ramp.addColorStop(0,'#fff0');ramp.addColorStop(.16,'#fff');
 ramp.addColorStop(.5,'#ffffffc4');ramp.addColorStop(.78,'#ffffff68');ramp.addColorStop(.98,'#fff0');
 g.globalCompositeOperation='destination-in';g.fillStyle=ramp;g.fillRect(0,0,96,64);
 return trunkBrush=tile;
}
function trunkShade(c,root,type,breadth,height,shape,facing,slant,depth,opacity){
 const [u,v,diameter]=growthForks[root.row]??forkMarks[type],du=u-root.u,dv=v-root.v;
 const tx=(du-(shape?.sweep||0)*dv)*breadth,ty=(dv+(shape?.rise||0)*du)*height;
 const dx=facing*tx+slant*ty,dy=-depth*ty;
 const length=Math.hypot(dx,dy),d=diameter*breadth;
 if(length<1)return;
 // Use the component perpendicular to the projected stem. At noon the
 // original projection already carries most of the trunk diameter.
 const sideways=Math.abs(dx)/length;
 const across=d*(.87+.075*sideways)/length;
 c.save();c.globalAlpha*=opacity*(type==='cherry'?.625:.46)*(.32+.68*sideways);
 c.transform(dx,dy,-dy*across,dx*across,root.x,root.y);
 c.drawImage(trunkPenumbra(),-.14,-1,2.08,2);c.restore();
}
function project(sc,c,m,cal,type,x,y,width,height,anchor,facing,s,opacity,foot,shape,crown,seed=0){
 const growing=foot?.row!=null;
 // The moon mask is solid ink with transparent holes, without the half-
 // strength underpainting used for sunlight. Compensate for the night wash.
 if(m.lunar)opacity*=(growing?3.2:moonDensity[type])*moonAt(sc,x/sc.w,y/sc.h);
 const atlas=growing?sc.assets.treeGrowth:sc.assets[type+'Seasons'];
 if(!atlas||opacity<.006)return;
 const wind=globalThis.ForestTreeWind;
 const moving=growing?m.wind>5&&wind&&!sc.editing&&!sc.preview?.[type+'-'+seed]:wind?.band(m.wind);
 const pose=moving?{x,y,wind:m.wind,bearing:s.weather.wind_dir||0,
  phase:m.time,facing,type,width,height,stage:growing?foot.row%2:2,seed}:null;
 const willow=type==='willow',reach=willow?.57:.74;
 // Rebase the projection onto the painted roots rather than the sprite box.
 const root=foot??treeFoot(type,x,y,width,height,anchor,facing);
 const breadth=willow&&!growing?width*.83:width;
 const rootContact=!growing&&type==='zelkova'&&!!foot,depth=m.length*(m.lunar&&!growing?moonDepth[type]:1.18);
 const detail=foot&&!sc.camera?.overview?clamp(((sc.camera?.z??1)-.55)/.28):0;
 const draw=(season,weight)=>{
  if(weight*opacity<.005)return;
  const cell=Forest.Environment.SEASONS.indexOf(season);
  if(cell<0)return;
  // Mirror the growing tip bend around the fixed root, including the
  // opposite sign because source y is negative above the ground.
  const lean=!pose?0:growing?-wind.growingTip(pose)/height:wind.breezeShear(pose)+wind.distantShear({...pose,cell});
  // The long thin stem of a broad cherry otherwise reads as a hard
  // double line across the sunlit clearing at a shallow solar angle.
  const density=m.lunar?(shape?.sweep?.90:1):(shape?.sweep?.64:1)/(cell===3?1:shadeInk);
  c.save();c.globalAlpha*=clamp(opacity*weight*density);
  // Project the moving tip, keeping the base fixed at its trunk.
  const slant=facing*lean-m.cast*reach;
  c.transform(facing,0,slant,-depth,root.x,root.y);
  if(shape?.sweep)c.transform(1,shape.rise*height/width,-shape.sweep*width/height,1,0,0);
  const tile=shadow(crown?.(cell)??atlas,cell,rootContact,type,shape?.sweep?seed:0,root.row,m.lunar);
  drawShade(c,tile,-root.u*breadth,-root.v*height,breadth,height,sc.camera,pose,seed);
  c.restore();
  if(detail)
   trunkShade(c,root,type,breadth,height,shape,facing,slant,depth,opacity*weight*detail);
 };
 draw(cal.id,cal.blend??1);
 if(cal.blend<1)draw(cal.prev,1-cal.blend);
}
// The stationary washes depend on the game clock, not animation time. Composite
// them on a small, independent sheet whenever the light changes (at most once
// per game tick). No capture or copy of the live scene.
const ambientSheets=new WeakMap();
// Work in sheet pixels. Leave a transparent rim even with bilinear sampling.
function edgeFade(g,w,h){
 const stop=g.createLinearGradient(0,0,w,h);
 stop.addColorStop(0,'#fff0');stop.addColorStop(.01,'#fff0');
 // Ease the blurred sheet into bare paper without a straight inner seam.
 for(let i=1;i<=12;i++){
  const t=i/12,at=.01+.25*t,color='rgba(255,255,255,'+t*t*(3-2*t)+')';
  stop.addColorStop(at,color);stop.addColorStop(1-at,color);
 }
 stop.addColorStop(.99,'#fff0');stop.addColorStop(1,'#fff0');
 return stop;
}
function ambient(sc,c,w,h,m){
 let slot=ambientSheets.get(sc);
 if(!slot){
  const image=ForestEffects.canvas(90,144),raw=ForestEffects.canvas(90,144);
  const g=image.getContext('2d'),ink=raw.getContext('2d');
  slot={image,g,ink,across:edgeFade(g,90,0),ends:edgeFade(g,0,144)};
  ambientSheets.set(sc,slot);
 }
 const old=slot.light;
 if(!old||old.warmth!==m.warmth||old.sun!==m.sun||old.cast!==m.cast||old.night!==m.night||
    old.spring!==m.spring||old.summer!==m.summer||old.autumn!==m.autumn||old.winter!==m.winter){
  const {g,ink}=slot;
  ink.setTransform(1,0,0,1,0,0);ink.clearRect(0,0,90,144);
  ink.setTransform(60/w,0,0,96/h,15,24);
  paintAmbient(ink,w,h,m);
  // Diffuse only the small cached pigment layer, before clipping to the
  // garden. Never filter the scene, the moving canopy or the spring.
  g.clearRect(0,0,90,144);
  g.save();g.filter='blur(18px)';g.drawImage(ink.canvas,0,0);g.restore();
  g.save();g.globalCompositeOperation='destination-in';
  g.fillStyle=slot.across;g.fillRect(0,0,90,144);
  g.fillStyle=slot.ends;g.fillRect(0,0,90,144);g.restore();
  slot.light=m;
 }
 // The sky already grades the whole world. Soften the finished sheet once
 // so overlapping seasonal and moon washes cannot build up a second night.
 // Apply cloud cover here: the cached pigments need not change as rain lifts.
 c.save();
 c.globalAlpha*=.18+.12*m.clear+.10*m.sun;
 c.drawImage(slot.image,-w*.25,-h*.25,w*1.5,h*1.5);
 c.restore();
}
function paintAmbient(c,w,h,m){
 const evening=m.evening*m.sun,night=m.night;
 // A break in the canopy. Keep the centre open, with shorter moss-green shade
 // in summer and low slanting light in autumn. All edges feather inside the garden.
 wash(c,'#fff4c9',w*(.46-.09*m.cast),h*.44,105,288,m.warmth,-.53*m.cast);
 wash(c,'#eea451',w*(.5-m.cast*.23),h*.32,180,218,evening*.48+m.autumn*m.sun*.24,-.68);
 wash(c,'#badfed',w*.48,h*.56,166,265,.52*night+.25*m.winter*m.sun,.26);
 wash(c,'#20544b',w*.93,h*.69,164,254,m.summer*(.18+.36*m.sun),.18);
 wash(c,'#723937',w*.88,h*.72,174,246,m.autumn*(.12+.22*m.sun),-.18);
 wash(c,'#315578',w*.88,h*.68,184,296,.67*night+.39*m.winter*m.sun,.21);
 wash(c,'#548367',w*.08,h*.42,158,268,.27*m.summer+.08*m.spring,.22);
 wash(c,'#587090',w*.12,h*.4,172,285,.39*night+.19*m.winter*m.sun,.14);
 wash(c,'#356f57',w*.52,h*1.02,248,158,.32*m.summer+.12*m.spring,.05);
 wash(c,'#344c77',w*.49,h*1.02,254,166,.66*night+.24*m.winter*m.sun);
 wash(c,'#7c4132',w*.5,h*1.01,245,150,.23*m.autumn);
}
// Count settled guests, never a reservation or a friend passing the doorway.
// Animation belongs to the scene, keyed by the placed instance (not its art).
const occupancy=new WeakMap(),levels=[0,.35,.65,1,1.10];
function guestLights(sc,s){
 const now=sc.phase||0;
 let current=occupancy.get(sc);
 const reset=!current||now<current.time||s.worldTick<current.tick;
 if(reset){
  current={sites:new Map()};
  occupancy.set(sc,current);
 }
 current.time=now;
 current.tick=s.worldTick;
 const sites=current.sites;
 for(const lamp of sites.values()){
  lamp.count=lamp.sleepers=0;
  lamp.members.clear();
 }
 for(const p of s.individuals||[]){
  if(!p.active||p.mounted)continue;
  let id,reason;
  if(p.shelter?.phase==='restingInside'&&Forest.Shelter.inside(s,p)){
   id=p.shelter.facilityId;reason=p.objectTask?.reason;
  }else if(p.stroll?.arrivedAt!=null){
   if(p.stroll.bambooBench){
    id=Forest.BambooGrove.seatedBench(s,p)?.id;reason=p.stroll.benchRefuge;
   }else if(p.stroll.decorSeat){
    id=Forest.BambooDecor.meadowRoof(s,p)?.id;reason=p.stroll.decorReason;
   }
  }
  if(!id)continue;
  let lamp=sites.get(id);
  if(!lamp){
   lamp={members:new Map(),count:0,sleepers:0,from:levels[0],to:levels[0],start:now};
   sites.set(id,lamp);
  }
  lamp.members.set(p,reason);
  lamp.count++;
  if(reason==='sleep')lamp.sleepers++;
 }
 for(const [id,lamp] of sites){
  // Resting poses also cover rain and cold. Only a sleep task dims the lamp.
  const asleep=lamp.count>0&&lamp.sleepers===lamp.count;
  const target=levels[Math.min(lamp.count,4)]*(asleep ? .60 : 1);
  const t=clamp((now-lamp.start)/2.5);
  lamp.value=t===1?lamp.to:lamp.from+(lamp.to-lamp.from)*t*t*(3-2*t);
  if(reset||s.settings.reducedMotion){
   lamp.value=lamp.from=lamp.to=target;
  }else if(lamp.to!==target){
   // A second arrival can interrupt an unfinished fade without a jump.
   lamp.from=lamp.value;lamp.to=target;lamp.start=now;
  }
  if(!lamp.count&&lamp.value===levels[0])sites.delete(id);
 }
 return sites;
}
// Only the guests already checked by guestLights can share a pose. Their
// simulated feet, sleep tasks, choices and energy never depend on the drawing.
function shelterPose(sc,p,seed=0){
 const m=lamps.get(sc);
 if(!m||m.still||m.far||sc.inspector||p.skill||p.skillHold||p.mounted)return;
 const id=p.shelter?.facilityId||p.stroll?.bambooBench||p.stroll?.decorSeat;
 const room=m.guests.get(id);
 if(!room?.members.has(p))return;
 let nearest,dist=Infinity;
 for(const other of room.members.keys()){
  if(other===p)continue;
  const dx=(other.x-p.x)*sc.w,dy=(other.y-p.y)*sc.h;
  const gap=dx*dx+dy*dy;
  if(gap<dist){dist=gap;nearest=other;}
 }
 // A pair inclines inward. Crowded seats need less tilt to keep leaves apart.
 const dx=nearest?(nearest.x-p.x)*sc.w:0;
 const side=Math.sign(dx)||(Math.sin(seed*11)<0?-1:1);
 const space=nearest?clamp(Math.abs(dx)/(sc.petSize?.(p)||48)):0;
 const asleep=room.members.get(p)==='sleep';
 const offset=seed*8.37+p.x*7+p.y*3,clock=m.time+offset;
 const cycle=10.8+1.6*Math.sin(offset),u=(clock%cycle+cycle)%cycle;
 const nod=asleep?0:Math.sin(Math.PI*clamp(u/2.7))**2;
 const breath=.5+.5*Math.sin(clock*1.41);
 const settle=asleep ? .82+.18*breath : nod;
 const amount=clamp(m.warm*1.6);
 const pair=nearest ? .108*space*(.5+.5*Math.cos(m.time*.69+(p.x+nearest.x)*5)) : 0;
 return {angle:amount*side*(pair+(.048+.025*space)*settle),leaf:amount*side*(.14*settle+.022*breath),
   dip:amount*(.036*settle+.009*breath),closed:asleep||nod>.26};
}
// A local summer accent. Never roll or report the lake discovery here.
function summerFlight(s,cal){
 if(cal.id!=='summer'||s.environment?.storm||!['sun','cloud'].includes(s.weather.kind)||s.weather.wind>=30)return 0;
 const time=Forest.Environment.dayTime(s);
 return clamp((time-620)/24)*clamp((1150-time)/24)*clamp((30-s.weather.wind)/7)*(cal.blend??1);
}
// Ease only the illumination when frame pressure changes. The cheaper
// pass still takes over completely, even if the simulation is paused.
const quality=new WeakMap();
function ground(sc,c,w,h,s,cal,view,trees){
 const goal=sc.regionalLite?0:1,previous=quality.get(sc)??goal;
 const step=Math.max(0,Math.min(.1,sc.dt??1/30))/.85;
 quality.set(sc,previous<goal?Math.min(goal,previous+step):Math.max(goal,previous-step));
 frames.delete(sc);
 lamps.delete(sc);
 if(cal&&!sc.editing&&!sc.shopPreview&&!sc.restorePreview){
  const {night,evening}=Forest.Environment.solar(s);
  const warm=night+.28*evening*(1-night);
  if(warm>.005)lamps.set(sc,{warm,flight:summerFlight(s,cal),view,people:s.individuals||[],sources:[],guests:guestLights(sc,s),still:s.settings.reducedMotion,
   rain:Forest.Environment.precipitation(s,'rain'),snow:Forest.Environment.precipitation(s,'snow'),
   fog:Forest.Environment.precipitation(s,'fog'),wind:s.settings.reducedMotion?0:clamp((s.weather.wind-20)/55),
   time:s.settings.reducedMotion?0:sc.phase||0,far:sc.camera.overview||sc.camera.z<.54});
 }
 if(!lamps.has(sc))occupancy.delete(sc);
 if(!cal||sc.editing||sc.camera?.overview||!visible(view,.5,.5,.75,.75))return;
 const t=clamp(((sc.camera?.z??1)-.32)/.36);
 if(!t)return;
 const m=profile(s,cal,sc.phase||0);
 m.detail=t*t*(3-2*t);
 m.lite=!!sc.regionalLite;
 frames.set(sc,m);
 c.save();c.globalAlpha*=m.detail;
 ambient(sc,c,w,h,m);
 if(m.lite){c.restore();return;}
 // Damp earth fades away from the live rim and the moss. Follow preview
 // locations rather than painting another fixed garden onto the paper.
 const damp=(p,pool)=>{
  if(!garden(p)||!visible(view,p.x,p.y,.45,.18))return;
  const r=Forest.World.REGIONS.forest;
  const size=pool?1:sc.objectExpansionPreview?.id===p.id?sc.objectExpansionPreview.scale:Forest.Objects.scale(s,p.id);
  // Fit the full brush and both ferns inside the margin for a moved object.
  // Reserve its 7px lateral offset, the 9px pool offset and the atlas inset.
  const k=Math.min(size,(w*Math.min(p.x-r.x0,r.x1-p.x)-7)/91,
   (h*Math.min(p.y-r.y0,r.y1-p.y)-9)/46);
  if(k<=0)return;
  const edge=clamp(k*2);
  // The moss sprite's bottom is above its placement point in the terrain atlas.
  const x=p.x*w,y=p.y*h+(pool?9:-w*.031*k);
  const side=p.flip?-1:1,green=1-m.winter;
  wash(c,pool?'#4f7963':'#74743b',x-7*side,y,91*k,30*k,green*.29*edge,-.12*side);
  wash(c,'#474633',x+5*side,y+4,62*k,13*k,.19*edge,-.05*side);
  const fern=sc.assets[pool?'fern3':'fern2'];
  if(!fern||green<.02)return;
  c.save();c.translate(x,y);c.scale(side*k,k);c.globalAlpha*=.76*green*edge;
  const fh=59*fern.height/fern.width;
  c.drawImage(fern,pool?-80:9,-fh*.55,59,fh);
  c.scale(-1,1);c.drawImage(fern,pool?-67:-9,8-fh*.4,42,fh*.71);
  c.restore();
 };
 const draft=sc.preview&&Forest.objectDrafts(s,sc.preview);
 for(const p of draft?.springs||Forest.Objects.springs(s))damp(p,true);
 for(const p of draft?.patches||s.patches)if(Forest.Objects.kindOf(p.id)==='moss')damp(p,false);
 // Rooted trees use the common pass in drawTreeGround, including in the garden.
 c.restore();
}
// Silhouettes stay attached to the feet. A small washed mask is cached per
// sprite or atlas cell. Only the transform and opacity depend on the sun.
const silhouettes=new WeakMap();
function mask(src,rect){
 let cells=silhouettes.get(src);
 if(!cells){cells=new Map();silhouettes.set(src,cells);}
 const id=rect?rect.join(','):'full';
 let image=cells.get(id);
 if(image)return image;
 image=ForestEffects.canvas(108,72);
 const g=image.getContext('2d');
 // Paint just once at thumbnail size, with a soft edge in the mask.
 g.filter='blur(1px)';
 g.drawImage(src,...(rect||[0,0,src.width,src.height]),0,0,108,72);
 g.filter='none';
 g.globalCompositeOperation='source-in';
 const fade=g.createLinearGradient(0,0,0,72);
 fade.addColorStop(0,'#62584599');fade.addColorStop(.45,'#584b3ecf');fade.addColorStop(1,'#423d35');
 g.fillStyle=fade;g.fillRect(0,0,108,72);
 cells.set(id,image);
 return image;
}
function object(c,light,src,x,y,w,h,anchor,flip,amount,rect,base=1,slope=0){
 if(!src||light.direct*amount<.008)return;
 const reach=.83*light.cast,depth=.13+.20*(1-light.elevation);
 c.save();c.globalAlpha*=light.direct*amount;
 // A point on the sloped baseline stays fixed. Only height above
 // that line casts away from the sun, including on a flipped item.
 const rise=slope*h/w;
 c.transform((flip?-1:1)+reach*rise,(1+depth)*rise,-reach,-depth,x,y);
 c.drawImage(mask(src,rect),-w*anchor,-h*base,w,h);c.restore();
}
// (base, slope) describe the line through the supports in the unmirrored
// painting, in fractions of the sprite height. The rectangles used to draw
// the art include transparent margins, and need not end at ground level.
// Each extra dab is [u,v,rx,ry,opacity] in that same local frame.
const supports={
 shelter:[.775,-.235,[[.21,.85,.23,.075,.42],[.84,.698,.18,.064,.43],[.48,.675,.355,.159,.22,-.10]]],
 rockShelter:[.775,-.025,[[.23,.795,.19,.075,.42],[.73,.778,.22,.071,.43]]],
 arch:[.954,0,[[.401,.959,.13,.048,.58],[.732,.954,.11,.047,.58]]],
 'fortress-wall':[.813,-.46,[[.31,.955,.27,.075,.37],[.74,.72,.15,.063,.29]]],
 'fortress-steps':[.88,-.25,[[.36,.965,.32,.083,.37]]],
 'bamboo-rock-bench':[.926,.055,[[.251,.938,.053,.033,.6],[.719,.981,.072,.035,.59],
  [.46,.855,.38,.143,.35],[.356,.883,.067,.028,.77],[.617,.919,.06,.028,.78]]],
 'bamboo-leaf-eaves':[.895,.17,[
  [.125,.857,.072,.041,.87],[.75,.985,.083,.046,.92],[.225,.789,.06,.04,.72],[.884,.854,.06,.04,.62],
  [.319,.801,.049,.031,.87],[.635,.871,.047,.033,.9],[.353,.898,.124,.041,.68],[.494,.956,.101,.038,.66],
  [.491,.783,.427,.165,.36,.116]
 ]],
 bambooSpring:[.76,-.57,[[.795,.538,.193,.095,.45],[.26,.926,.289,.119,.51],[.55,.736,.16,.117,.36]]],
 spring:[.83,0,[[.5,.80,.48,.132,.34]]],
 shelf:[.71,-.16,[[.32,.728,.32,.146,.3]]],
 rock:[.69,0],crevice:[.67,0],moss:[.674,0],
 // Support marks use the actual feet. The optional last number is the
 // soft spread beneath an open seat, in fractions of the painted height.
 'bamboo-decor-platform':[.808,.14,[[.106,.75,.085,.084,.61],[.756,.884,.095,.08,.63],[.901,.60,.08,.074,.48]],.22],
 'bamboo-decor-log-seat':[.792,.17,[[.216,.737,.132,.079,.49],[.788,.84,.13,.083,.56]],.184],
 'bamboo-decor-leaf-canopy':[.87,.082,[[.118,.84,.066,.054,.66],[.737,.91,.067,.054,.71],[.885,.80,.056,.045,.48]],.116],
 'meadow-decor-stone-bench':[.775,-.44,[[.25,.867,.205,.088,.54],[.76,.637,.187,.082,.52]],.185],
 'meadow-decor-wood-platform':[.834,.20,[[.14,.81,.084,.064,.61],[.55,.91,.101,.07,.64],[.874,.506,.072,.058,.46]],.229],
 'meadow-decor-thatch-shelter':[.862,.032,[
  [.169,.879,.081,.041,.82],[.665,.945,.077,.033,.52],[.848,.741,.072,.041,.66],
  [.349,.847,.078,.034,.69],[.574,.878,.079,.032,.72],[.664,.953,.046,.016,.42],[.46,.816,.261,.069,.25]
 ]],
 'meadow-decor-wind-pennant':[.956,0,[[.202,.962,.12,.03,.53]]],
 'meadow-decor-star-lantern':[.924,0,[[.492,.919,.344,.067,.55]],.105],
 'meadow-decor-cairn':[.882,0,[[.506,.873,.41,.083,.56]],.138],decor:[.874,0]
};
const contacts=new WeakMap();
function contactMask(src,cell,kind,line){
 let slots=contacts.get(src);
 if(!slots){slots=new Map();contacts.set(src,slots);}
 const key=cell?kind+':'+cell.join(','):kind;
 if(slots.has(key))return slots.get(key);
 // One padded ink stamp per immutable sprite cell. Avoid pixel readback,
 // and never cache a position, orientation, camera scale or solar phase.
 const [base,slope,dabs]=line,tile=ForestEffects.canvas(176,112),g=tile.getContext('2d');
 g.translate(8,8);
 g.filter='blur(1.8px)';
 g.drawImage(src,...(cell||[0,0,src.width,src.height]),0,.82,160,96);
 g.filter='none';
 // Only the lower rim touches the ground. Keep roof edges and the open
 // centre of the stone gate clear even in moonlight.
 g.globalCompositeOperation='source-in';
 const low=kind==='shelf'||kind==='bambooSpring'||kind.startsWith('fortress-');
 const fade=g.createLinearGradient(0,96*(base-(low?.36:.21)),0,96*(base-.023));
 // A painted floor must not stamp a second hard edge across the entrance.
 const floor=kind==='shelter'||kind==='bamboo-rock-bench'||kind==='bamboo-leaf-eaves'||kind==='meadow-decor-thatch-shelter';
 fade.addColorStop(0,'#473a2e00');fade.addColorStop(1,floor?'#493f3140':'#493f31b3');
 g.save();g.transform(1,slope*96/160,0,1,0,-slope*48);
 g.fillStyle=fade;g.fillRect(-8,-50,176,200);g.restore();
 g.globalCompositeOperation='source-over';
 if(dabs)for(const [u,v,rx,ry,a,angle] of dabs)wash(g,'#42382a',160*u,96*v,160*rx,96*ry,a,angle);
 slots.set(key,tile);return tile;
}
// Low stones share a soft brush. In water the caller scales the whole
// pass with submersion, keeping the dry picking mask unchanged.
function lowStone(c,light,x,y,w,h){
 wash(c,'#403d33',x,y,w*.386,h*.082,.36);
 const dx=light.cast*h*.21;
 if(light.direct>.008)wash(c,'#434137',x+dx,y+h*.045,w*.40,h*.103,.23*light.direct);
}
function grounded(c,light,src,bounds,flip,kind,amount=0,cell=null,anchor=.5){
 if(!src)return;
 const [x,y,w,h]=bounds,line=supports[kind]??supports.decor;
 const [base,slope]=line,face=flip?-1:1;
 const cx=x+w*(anchor+face*(.5-anchor)),cy=y+h*base;
 // A roof is open underneath. Compressing the entire painted interior
 // projects a sharp grey bar. Use a soft penumbra behind the post marks.
 if(line[3]){
  const depth=(1-light.elevation)*h*.086;
  wash(c,'#514638',cx+light.cast*h*.21,cy+depth-h*.069,
   w*.48,h*line[3]+depth*.54,light.direct*amount*.89,Math.atan(face*slope*h/w));
 }else if(kind==='shelter'||kind==='meadow-decor-thatch-shelter'){
  const hut=kind==='shelter',reach=light.cast*h*(hut?.31:.36);
  const depth=(1-light.elevation)*h*.105;
  wash(c,'#514638',cx+reach,cy+depth-h*(hut?.08:.032),
   w*.465,h*(hut?.149:.117)+depth*.42,light.direct*amount*(hut?1.17:.59),Math.atan(face*slope*h/w));
 }else object(c,light,src,cx,cy,w,h,.5,flip,amount,cell,base,slope);
 c.save();
 c.translate(cx,y);c.scale(face,1);
 const delicate=kind==='spring'||kind==='moss'||kind==='rock'||kind==='crevice'||kind==='shelf';
 c.globalAlpha*=(delicate?.42:.62)+.12*light.direct;
 c.drawImage(contactMask(src,cell,kind,line),-w*.55,-h/12,1.1*w,h*7/6);
 c.restore();
}
// A contact wash remains at the feet through the night. This softer shadow
// belongs only to a grounded friend and never changes its rig or touch mask.
function foot(c,light,x,y,size,sc){
 // A low, cool reflection on the paper, broken by a narrow dark contact
 // at the toes. Both are behind the actor, never around its outline.
 const moon=light.night*light.clear*(sc&&light.night?moonAt(sc,x/sc.w,y/sc.h):1);
 if(moon>.03){
  wash(c,'#c9e4e5',x-size*.14,y-size*.043,size*.67,size*.153,.49*moon,-.12);
  wash(c,'#2c3742',x+size*.09,y+size*.03,size*.31,size*.072,.61*moon);
 }
 if(light.direct<.04)return;
 const dx=light.cast*size*.48,dy=size*(.08+.11*(1-light.elevation));
 const a=Math.atan2(dy,dx);
 wash(c,'#47434b',x+dx*.52,y+dy*.52,Math.hypot(dx,dy)*.75+size*.07,size*.122,light.direct*.52,a);
 wash(c,'#423b36',x+dx*.08,y+dy*.08,size*.19,size*.052,light.direct*.32);
}
// UVs refer to the painted opening, plank and ground, in the unmirrored art.
// Use the very same destination rectangle as the sprite, including old upgrades.
const porches={
 shelter:{u:.574,v:.413,seat:.72,floor:.86,reach:.33},
 rockShelter:{u:.366,v:.56,seat:.675,floor:.776,reach:.245},
 'bamboo-leaf-eaves':{u:.683,v:.532,seat:.718,floor:.888,reach:.29,cord:.407,tips:[[340,211],[377,214],[414,221],[430,226]],artW:640,artH:471},
 'bamboo-rock-bench':{u:.666,v:.644,seat:.798,floor:.925,reach:.245,cord:.542,tips:[[485,312],[521,294],[491,343]],artW:640,artH:402},
 'meadow-decor-thatch-shelter':{u:.766,v:.816,seat:.779,floor:.892,reach:.31,stone:true,tips:[[273,164],[303,172],[332,155],[415,136]],artW:484,artH:311}
};
function entrance(sc,c,f){
 if(!lamps.has(sc))return;
 const t=Forest.Shelter.transform(f),w=220+t.extra,rock=Forest.Shelter.isRock(f);
 const rect=rock?[t.x-w*.1,t.y-20*t.sy,w*1.2,380*t.sy]:[t.x,t.y,w,330*t.sy];
 porch(sc,c,rock?'rockShelter':'shelter',rect,f,t.x+w/2);
}
function porch(sc,c,kind,rect,site,pivot=site.x*sc.w){
 const m=lamps.get(sc),d=porches[kind];
 if(!m||!d)return;
 const [left,top,w,h]=rect,sign=site.flip?-1:1;
 const cx=site.flip?2*pivot-left-w/2:left+w/2;
 const seat=top+h*d.seat,floor=top+h*d.floor;
 if(!visible(m.view,cx/sc.w,seat/sc.h,w*.52/sc.w,h*.55/sc.h))return;
 const room=m.guests.get(site.id),level=room?.value??levels[0];
 if(!level)return;
 // The first guest gets a compact pool. Preserve the former full-house radius.
 const spread=.54+.60*Math.max(level,levels[1]);
 const fixture=m.warm*clamp(level/levels[1]);
 const k=Math.min(w/220,h/160);
 const gust=!m.far?m.wind*(.70*Math.sin(m.time*2.1+cx*.037)+.30*Math.sin(m.time*3.6+seat*.05)):0;
 // Rotate only the hanging fixtures, keeping their suspension point fixed.
 const swing=d.cord?gust*.14:0,drop=d.cord?(d.v-d.cord)*h+3*k:0;
 const x=cx+sign*(d.u-.5)*w-drop*Math.sin(swing);
 const y=top+h*d.v+drop*(Math.cos(swing)-1);
 const sill=cx+(x-cx)*(d.stone?.68:.34);
 let exposed=1,open=1;
 if(!m.far)for(const p of m.people){
  if(p.mounted||!p.active)continue;
  const pos=sc.display?.[p.id]||p,size=sc.petSize?.(p)||48;
  const px=pos.x*sc.w,py=pos.y*sc.h;
  const u=(px-x)/size,v=(py-y)/size-.48;
  exposed=Math.min(exposed,clamp((u*u+v*v*.61-.042)*9));
  if(p.shelter?.phase==='restingInside'||p.stroll?.arrivedAt!=null)continue;
  // A passing silhouette interrupts the pool outside, never the room itself.
  const dx=(px-sill)/(size*.68),dy=(py-floor-size*.14)/(size*.55);
  open=Math.min(open,clamp(dx*dx+dy*dy));
 }
 const pulse=m.still?1:1+.027*Math.sin(m.time*1.57+cx*.051)+.015*Math.sin(m.time*2.35+seat*.044)+.077*gust;
 const power=m.warm*level*pulse,r=w*d.reach*spread;
 const spill=power*(.20+.80*open);
 m.sources.push({x,y,cx,seat,r,power,k,d,exposed,spread,level,floor,sign,sill,spill,
  flight:room.count?m.flight*clamp(level/.55):0});
 // Warm reflected light belongs behind the occupants, including on the floor.
 wash(c,'#fb9a40',cx+(x-cx)*.46,y+h*(d.stone?-.087:.066),r*1.14,h*.297,.65*power);
 wash(c,'#ffcf72',x,y,r*.63,h*.183,.76*power);
 wash(c,'#ffdf8f',cx+(x-cx)*.37,seat,r*.92,h*.071,.66*power,sign*(d.cord?.086:-.045));
 if(m.far)return;
 wash(c,'#faba63',cx+(x-cx)*.35,top+h*d.floor,r*1.18,h*.108*spread,.47*spill,sign*-.035);
 if(!sc.regionalLite){
  // Overlap soft strokes instead of drawing a hard-edged cone on the paper.
  wash(c,'#f6b95c',sill,(seat+floor)/2,r*.72,(floor-seat)*.99,.33*spill,sign*.12);
  wash(c,'#ffc363',sill,floor+7*k,r*.91,21*k*spread,.39*spill,-sign*.065);
  wash(c,'#ffda87',sill-sign*9*k,floor+18*k,r*.59,13*k*spread,.35*spill,sign*.055);
  if(d.tips)for(const [u,v] of d.tips){
   const tx=cx+sign*(u/d.artW-.5)*w,ty=top+v/d.artH*h;
   wash(c,'#ffd580',tx,ty,10*k,2*k,spill*.71,-sign*.77);
  }
 }
 if(d.stone)wash(c,'#553826',x,y+11*k,13*k,3.4*k,fixture*.72);
 if(d.cord||d.stone){
  c.save();c.translate(x,y);if(swing)c.rotate(swing);c.scale(k,k);c.globalAlpha*=fixture;
  c.fillStyle='#71472c';
  if(d.cord){
   const length=drop/k;
   c.fillRect(-.48,-length,.96,length);
   c.fillRect(-.55,5,1.1,4);c.fillRect(-1.1,8,2.2,2);
  }
  else{
   c.fillStyle='#736347';c.fillRect(-4,4,8,5);
   c.beginPath();c.moveTo(-8,10);c.lineTo(-5,7);c.lineTo(5,7);
   c.lineTo(8,10);c.quadraticCurveTo(0,12,-8,10);c.fill();
  }
  c.fillStyle='#ffdb7a';c.beginPath();c.ellipse(0,0,4.6,6,0,0,Math.PI*2);c.fill();
  c.fillStyle=d.stone?'#594d38':'#703f21';
  c.fillRect(-4.4,4,8.8,1.9);c.fillRect(-4.6,-6,9.2,2.2);
  c.fillRect(-3.8,-4,.65,8);c.fillRect(3.2,-4,.65,8);
  if(d.stone){
   c.beginPath();c.moveTo(-8,-4);c.quadraticCurveTo(-4,-5,-2,-8);
   c.lineTo(2,-8);c.quadraticCurveTo(3,-6,8,-4);c.quadraticCurveTo(0,-3,-8,-4);c.fill();
   c.beginPath();c.arc(0,-8,1.6,0,Math.PI*2);c.fill();
  }
  c.restore();
 }
}
// Draw in the plant's own sheared coordinates. The small shared mask confines
// the gold to painted fringes, without reading pixels or tinting empty gaps.
let fringe;
function leafLight(sc,c,art,x,y,w,h,rootX,rootY,sway,dir){
 const m=lamps.get(sc);
 if(!m||m.far||sc.regionalLite||!m.sources.length)return;
 for(const a of m.sources){
  const r=a.r*1.58,dy=a.floor-rootY;
  if(dy+r<y||dy-r>y+h||Math.abs(a.sill-rootX)>r+w+Math.abs(sway*y))continue;
  const dx=(a.sill-rootX+sway*dy)*dir;
  if(dx+r<x||dx-r>x+w)continue;
  if(!fringe){
   const tile=ForestEffects.canvas(128,128),g=tile.getContext('2d');
   const ink=g.createRadialGradient(64,64,0,64,64,64);
   ink.addColorStop(0,'#ffe691');ink.addColorStop(.58,'#ffc04da8');ink.addColorStop(1,'#ffc04d00');
   fringe={tile,g,ink};
  }
  const {tile,g,ink}=fringe,scale=64/r;
  const left=64+(x-dx)*scale,top=64+(y-dy)*scale;
  g.clearRect(0,0,128,128);
  g.globalCompositeOperation='source-over';
  g.drawImage(art,left,top,w*scale,h*scale);
  g.globalCompositeOperation='destination-out';
  g.drawImage(art,left,top+2,w*scale,h*scale);
  g.globalCompositeOperation='source-in';g.fillStyle=ink;g.fillRect(0,0,128,128);
  c.save();c.globalAlpha*=clamp(.90*a.spill);c.drawImage(tile,dx-r,dy-r,2*r,2*r);c.restore();
 }
}
// Only the small luminous centers and their soft bloom survive the night grade.
// At distance, merge detail into one point of light with a screen-space minimum.
function over(sc,c){
 const m=lamps.get(sc);
 if(!m)return;
 for(const a of m.sources){
  const {x,y}=sc.camera.screen({x:a.x/sc.w,y:a.y/sc.h});
  const z=sc.camera.scale,k=a.k*z,p=a.power,core=p*a.exposed;
  const far=clamp((.83-k)/.6),r=Math.max(9*a.spread,a.r*z*.81);
  wash(c,'#ff9c43',x,y,r,r*.79,(.42*p+.58*core)*(.33+.43*far));
  wash(c,'#ffda77',x,y,Math.max(5,18*k),Math.max(4,16*k),core*(.40+.50*far));
  const built=a.d.cord||a.d.stone;
  // Keep overlapping washes from whitening a dim flame. At map scale,
  // preserve the small center while leaving its surroundings subdued.
  const focus=1-.55*(1-clamp(a.level))*(1-far);
  wash(c,'#fff6cc',x,y,Math.max(2.7,(built?5.5:3.4)*k),Math.max(2.6,(built?6.6:4.2)*k),core*1.26*focus);
  if(m.far)continue;
  // Reflect the light on the threshold and seat, below the face.
  const foot=x+(a.cx-a.x)*z*(a.d.stone?.16:.51);
  wash(c,'#ffbd67',foot,y+(a.floor-a.y)*z,r*1.19,18*k*a.spread,a.spill*(a.d.stone?.25:.135),-a.sign*.035);
  if(a.d.cord)wash(c,'#ffdb87',foot,y+(a.seat-a.y)*z,r*.78,6*k,core*.13,a.sign*.09);
  const sx=x+(a.sill-a.x)*z,sy=y+(a.floor-a.y)*z,light=a.spill;
  wash(c,'#ffc46a',sx,sy+12*k,r,21*k*a.spread,.24*light,-a.sign*.06);
  if(m.fog)wash(c,'#ffce86',x,y,r*1.64,r*1.21,.32*m.fog*p);
  if(m.snow)wash(c,'#fff1bc',sx,sy+15*k,r*1.26,30*k*a.spread,.40*m.snow*light);
  if(m.rain){
   // Stable horizontal breaks in the wet reflection move only in brightness.
   const wet=m.rain*light;
   wash(c,'#ffb656',sx,sy+21*k,r*.55,26*k,.42*wet);
   for(let i=0;i<11;i+=sc.regionalLite?3:1){
    const offset=Math.sin(i*13.65+1.2)*r*(.13+.12*Math.cos(i*2.1));
    const glint=m.still?1:1+.23*Math.sin(m.time*3.7+i*2);
    const width=r*(.095+.05*Math.cos(i*3.9));
    wash(c,'#ffdf93',sx+offset,sy+(7+i*2.74+1.7*Math.sin(i*4))*k,width,.86*k,.56*wet*glint);
   }
  }
  if(!a.flight||sc.regionalLite||m.still)continue;
  // Two staggered arcs flank the entrance. A third stays low by the sill.
  // The paths are rooted in the painted porch and never reset while visible.
  const origin=x+(a.cx-a.x)*z,seed=a.cx*.073+a.seat*.031;
  for(let i=0;i<3;i++){
   const t=m.time*(.76+.12*i)+seed+2.14*i;
   const pulse=clamp(.44+.56*Math.sin(t*1.61+i*.42));
   const alpha=a.flight*pulse*(.68+.32*pulse);
   if(alpha<.035)continue;
   const dx=(i===0 ? -.278 : i===1 ? .313 : -.07)+.064*Math.sin(t)+.027*Math.cos(t*1.9);
   const dy=(i===2?9:-12)+10*Math.sin(t*.83+1.7)+3*Math.sin(2.27*t);
   const fx=origin+a.sign*dx*220*k,fy=sy+dy*k;
   const radius=(1.23+.52*pulse)*k;
   wash(c,'#bedf70',fx,fy,radius*5.3,radius*5.3,alpha*.39);
   wash(c,'#faffad',fx,fy,radius,radius*1.14,alpha);
  }
 }
}
function backlight(sc,pos){
 if(sc.editing||sc.camera?.overview||sc.camera?.z<.62||sc.inspector)return;
 const sun=Forest.Environment.solar(sc.state());
 const m=lamps.get(sc);
 if(pos&&m&&(!sc.regionalLite||sc.camera.z>=1.15)){
  let fire=0,side=0;
  for(const a of m.sources){
   const dx=pos.x*sc.w-a.x;
   const u=(pos.x*sc.w-a.cx)/(a.r*1.25),v=(pos.y*sc.h-a.seat)/(a.r*.88);
   const strength=a.power*clamp(1-u*u-v*v);
   if(strength>fire){fire=strength;side=Math.tanh(dx/(a.r*.25));}
  }
  if(fire>.001)return {...sun,fire,side};
 }
 // Keep the tiny silhouette pass only in close nocturnal views on a
 // slow frame budget. Distant friends still get the two foot stamps.
 const moon=sun.night*sun.clear;
 if(sc.regionalLite&&(!moon||!quality.get(sc))&&(sc.camera?.z<1.15||moon<.4))return;
 if(moon>.004&&(!sc.regionalLite||!sun.direct)){
  const transmission=pos?moonAt(sc,pos.x,pos.y):1;
  return transmission<1?{...sun,clear:sun.clear*transmission}:sun;
 }
 if(sun.warmth+.33*sun.direct+.30*sun.night*sun.clear<.07)return;
 return sun;
}
// Fade both passes inside their existing zoom and buffer limits. At
// steady low quality a distant friend never allocates an isolated pose.
function moonRim(sc,sun,w,h){
 const z=sc.camera?.z??1,extent=Math.max(w,h);
 const near=clamp((Math.min(w,h)-28)/10);
 const q=quality.get(sc)??(sc.regionalLite?0:1);
 const full=q*clamp((z-.62)/.18)*clamp((384-extent)/48);
 const low=(1-q)*clamp((z-1.15)/.18)*clamp((224-extent)/32)*clamp((sun.night*sun.clear-.4)/.16);
 const edge=near*(full+low);
 if(edge*sun.night*sun.clear<.004)return;
 return {...sun,clear:sun.clear*edge,body:near*full*sun.night*sun.clear};
}
// This works in screen coordinates. The side that receives light is
// independent of the rig's mirror, and the edge follows the current pose.
const trims=new WeakMap();
function rim(g,w,h,sun,lite=false){
 // A nearby lamp uses one directional glaze on the isolated pose. This avoids
 // copying a high-resolution friend between canvases at close zoom.
 if(sun.fire){
  const side=sun.side||0,amount=clamp(sun.fire);
  // Fade the ordinary moon rim out as the friend reaches the light pool.
  if(amount<.4&&Math.max(w,h)<=(lite?224:384)){
   const keep=1-amount/.4;
   rim(g,w,h,{...sun,fire:0,clear:sun.clear*keep,direct:sun.direct*keep,warmth:sun.warmth*keep},lite);
  }
  const glow=g.createLinearGradient(w*(.5-side*.20),h*.51,w*(.5+side*.20),h*.69);
  glow.addColorStop(0,'#ffedb7ee');
  glow.addColorStop(.25,'#ffdd9796');
  glow.addColorStop(.54,'#ffbd6d46');
  glow.addColorStop(1,'#ffac510e');
  g.save();g.globalCompositeOperation='source-atop';g.globalAlpha=amount;
  g.fillStyle=glow;g.fillRect(0,0,w,h);g.restore();
  return;
 }
 let sheet=trims.get(g);
 if(!sheet){
  sheet=ForestEffects.canvas(384,384);trims.set(g,sheet);
 }
 const k=sheet.getContext('2d'),cold=clamp(sun.night);
 k.globalCompositeOperation='source-over';k.clearRect(0,0,w,h);
 // The sun's cast is zero at night. A separate, higher light catches the
 // upper left edge of the actual leaves as well as the side of the face.
 const size=Math.min(w,h),moon=cold*sun.clear;
 const dx=(sun.cast*.012+moon*.009)*size,dy=size*(.007+.009*sun.elevation+.002*moon);
 // Lift the painted highlights with the rig's own pigment. Keep the eyes
 // and leaf veins distinct through the night wash, with no filter on the
 // world and no change to the actor's alpha or picking silhouette.
 const body=sun.body??(lite?0:moon);
 if(body>.004){
  k.drawImage(g.canvas,0,0,w,h,0,0,w,h);
  k.globalCompositeOperation='lighter';k.globalAlpha=.39*body;
  k.drawImage(g.canvas,0,0,w,h,0,0,w,h);
  g.globalCompositeOperation='source-atop';g.globalAlpha=1;
  g.drawImage(sheet,0,0,w,h,0,0,w,h);
  k.globalCompositeOperation='source-over';k.globalAlpha=1;k.clearRect(0,0,w,h);
 }
 k.drawImage(g.canvas,0,0,w,h,dx,dy,w,h);
 // Reserve the opaque interior of the silhouette, then tint the narrow
 // exposed edge. Source-atop leaves the exact original alpha untouched.
 k.globalCompositeOperation='source-out';
 // Feet are near 88% of the padded rig. Fade out just above them.
 const tone=k.createLinearGradient(0,h*.28,0,h*(.80+.09*cold));
 tone.addColorStop(0,`rgb(${255-13*cold},${242+11*cold},${170+65*cold})`);
 tone.addColorStop(.59,`rgba(${255-27*cold},${228+21*cold},${155+80*cold},.88)`);
 tone.addColorStop(1,'#fff0');
 k.fillStyle=tone;k.fillRect(0,0,w,h);
 g.globalCompositeOperation='source-atop';
 g.globalAlpha=clamp(.85*moon+.36*sun.warmth+.21*sun.direct);
 g.drawImage(sheet,0,0,w,h,0,0,w,h);
 g.globalAlpha=1;g.globalCompositeOperation='source-over';
}
// Match the original ice sheet's calendar blend. A frozen surface must not
// animate inflow or drinking rings underneath the cracks.
function surfaceState(sc,s){
 const m=frames.get(sc);
 if(!m||m.winter<.98||s.settings.reducedMotion||!garden(s.spring))return s;
 return {...s,settings:{...s.settings,reducedMotion:true}};
}
function reflection(sc,c,s,x,y){
 const m=frames.get(sc),p=s.spring;
 if(!m||!garden(p)||!(p.water>0))return;
 const water=clamp(p.water/(p.capacity||60));
 c.save();ForestSurfaces.basinClip(c,x,y,1);ForestSurfaces.basinClip(c,x,y,water);
 const level=y+3+(1-water)*5;
 c.globalAlpha*=Math.sqrt(water)*m.detail;
 wash(c,'#35bcb8',x+3,level,37,16,.46*m.summer);
 wash(c,'#cf843c',x+3,level,39,15,.42*m.autumn);
 wash(c,'#386585',x+3,level,42,17,.67*m.night+.58*m.winter);
 if(m.winter<.98){
  const shine=(1-m.winter)*(m.sun+.33*m.night*m.clear);
  const px=x+5+(p.flip?1:-1)*m.cast*12;
  wash(c,'#ffefae',px,level,13,10,.4*shine);
  if(!m.lite){
   c.fillStyle=m.night>.6?'#e7f8ff':'#fff8ce';
   const opacity=c.globalAlpha;
   for(let i=0;i<9;i++){
    const t=m.time*1.7+i*4.27;
    const dx=Math.sin(i*7.17)*8+Math.sin(t*.6)*2;
    c.globalAlpha=opacity*shine*(.52+.4*Math.sin(t));
    c.beginPath();c.ellipse(px+dx,level-7+i*1.66,1.25+.74*Math.cos(t),.41,0,0,2*Math.PI);c.fill();
   }
  }
 }
 c.restore();
}
function air(sc,c,w,h,s,cal,view){
 const m=frames.get(sc);
 if(!m||m.lite||!visible(view,.5,.5,.6,.66))return;
 const angle=-m.cast*.89;
 if(m.warmth>.05){
  const dx=5*Math.sin(m.time*.68)*clamp(m.wind/30);
  wash(c,'#fff1b4',w*.44+dx,h*.35,14,204,.27*m.warmth*m.detail,angle);
  wash(c,'#fff5c8',w*.56+dx,h*.39,34,242,.28*m.warmth*m.detail,angle);
 }
 if(s.settings.reducedMotion||m.clear<.3)return;
 const leaves=m.autumn*(globalThis.ForestSeasonArt?.style(cal,'flying')??1);
 const petals=m.spring?ForestEffects.airbornePetals(s,cal):0;
 const pollen=m.night*(1-m.winter)*.83+m.warmth*.45;
 if(leaves+petals+pollen<.02)return;
 for(let i=0;i<9;i++){
  const u=(m.time/(9+i*.9)+i*.38197)%1;
  const x=(.1+i*.102)*w+Math.sin(u*5+i)*12-Math.cos(s.weather.wind_dir||0)*m.wind*(u-.5);
  const y=(.03+u*.94)*h,alpha=Math.sin(u*Math.PI)*m.clear*m.detail;
  const im=i%2===0&&(petals>.01?sc.assets[i%4?'prop_cherry-1':'prop_cherry-2']:
   leaves>.01&&sc.assets[i%4?'prop_maple-1':'prop_ginkgo-1']);
  if(im){
   const turn=m.time*1.8+i;
   c.save();c.translate(x,y);c.rotate(turn*.73);c.globalAlpha*=alpha*(leaves+petals)*.82;
   const k=(petals>.01?5:8)/Math.max(im.width,im.height);
   c.scale(k,k*(.13+.87*Math.abs(Math.sin(turn))));c.drawImage(im,-im.width/2,-im.height/2);c.restore();
  }else{
   const shine=alpha*pollen*(.64+.36*Math.sin(m.time*1.3+i));
   wash(c,'#ffdd77',x,y,9,9,.46*shine);wash(c,'#fff7b9',x,y,2.5,2.5,shine);
  }
 }
}
return {profile,treeProfile,cloudFrame,cloudShadow,moonAt,moonRim,object,grounded,lowStone,foot,treeFoot,treeContact,canopyLight,drawShade,project,ground,entrance,porch,shelterPose,leafLight,over,backlight,rim,surfaceState,reflection,air};
});
