// Light stays in world coordinates. The projection never changes the paper grade,
// the simulation's shade/water model, silhouette picking, or a friend's rig.
(function(root,factory){
 const api=factory();
 if(typeof module==='object')module.exports=api;else root.ForestSeasonalLight=api;
})(globalThis,function(){
'use strict';
const frames=new WeakMap(),brushes=new Map(),crowns=new WeakMap();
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
  shade:(.20*spring+.39*summer+.28*autumn+.22*winter)*sun+.085*night*clear,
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
  radial.addColorStop(0,color);radial.addColorStop(.40,color+'ae');
  radial.addColorStop(.74,color+'38');radial.addColorStop(1,color+'00');
  g.fillStyle=radial;g.fillRect(0,0,80,80);brushes.set(color,brush);
 }
 c.save();c.translate(x,y);if(angle)c.rotate(angle);
 c.globalAlpha*=clamp(a);c.drawImage(brush,-rx,-ry,rx*2,ry*2);c.restore();
}
// Downsample the actual foliage before inking. This softens tiny twigs without
// filtering, reading back, or copying the world canvas on every frame.
const ink=['#726076','#385855','#766066','#53647c'];
function shadow(atlas,cell,rootContact){
 let slots=crowns.get(atlas);
 if(!slots){slots=[];crowns.set(atlas,slots);}
 const key=cell+(rootContact?4:0);
 if(slots[key])return slots[key];
 const tile=ForestEffects.canvas(120,88),g=tile.getContext('2d');
 const w=atlas.width/2,h=atlas.height/2;
 // Reuse a soft bleed under the actual twigs. The fading tip is away
 // from the root. Cutting the lower quarter would detach the shadow.
 const x=cell%2*w,y=Math.floor(cell/2)*h;
 g.filter='blur(1.7px)';g.globalAlpha=.74;
 g.drawImage(atlas,x,y,w,h,0,0,120,88);
 g.filter='none';g.globalAlpha=.52;
 g.drawImage(atlas,x,y,w,h,0,0,120,88);
 g.globalAlpha=1;g.globalCompositeOperation='source-in';g.fillStyle=ink[cell];g.fillRect(0,0,120,88);
 const fade=g.createLinearGradient(0,0,0,88);
 fade.addColorStop(0,'#fff0');fade.addColorStop(.19,'#ffffff8c');
 fade.addColorStop(.57,'#ffffffcd');
 // The flare is already against the ground. Fade it out of the cast
 // silhouette so it does not appear again, turned over, in front of the roots.
 fade.addColorStop(rootContact?.91:.98,'#fff');
 fade.addColorStop(rootContact?.974:1,'#fff0');
 g.globalCompositeOperation='destination-in';g.fillStyle=fade;g.fillRect(0,0,120,88);
 slots[key]=tile;return tile;
}
// The mature atlases share a registered root across their seasonal cells.
// These are the points where the painted trunks widen into the root flare.
const rootMarks={zelkova:[.53,.95,.13],cherry:[.445,.954,.13],willow:[.155,.953,.105]};
function treeFoot(type,x,y,width,height,anchor,facing,stage=2,cal){
 const [trunk,base,spread]=rootMarks[type];
 // The young willow shifts its trunk as the growth atlas blends into winter.
 const blend=cal?.blend??1;
 const cold=(cal?.id==='winter'?blend:0)+(cal?.prev==='winter'?1-blend:0);
 const young=type==='willow'&&stage===1?.193+.045*cold:anchor;
 const u=stage===2?trunk:young,v=stage===2?base:.956;
 return {x:x+(u-anchor)*facing*width,y:y+(v-1)*height,u,v,spread};
}
const rootMasks=new WeakMap();
const rootCrop={left:.28,right:.78,top:.86};
function rootMask(atlas,cell){
 let masks=rootMasks.get(atlas);
 if(!masks){masks=[];rootMasks.set(atlas,masks);}
 if(masks[cell])return masks[cell];
 const w=atlas.width/2,h=atlas.height/2;
 const tile=ForestEffects.canvas(160,40),g=tile.getContext('2d');
 const {left,right,top}=rootCrop;
 const x=(cell%2+left)*w,y=(Math.floor(cell/2)+top)*h;
 // Ink the actual root forks with a little bleed and room below each tip.
 g.filter='blur(2px)';
 g.drawImage(atlas,x,y,(right-left)*w,(1-top)*h,0,0,160,36);
 g.filter='none';
 g.globalCompositeOperation='source-in';g.fillStyle='#605449';g.fillRect(0,0,160,40);
 const fade=g.createLinearGradient(0,0,0,40);
 fade.addColorStop(0,'#fff0');fade.addColorStop(.30,'#fff');fade.addColorStop(.88,'#fff');fade.addColorStop(1,'#fff0');
 g.globalCompositeOperation='destination-in';g.fillStyle=fade;g.fillRect(0,0,160,40);
 return (masks[cell]=tile);
}
function treeContact(c,foot,width,height,contrast,zelkovaAtlas,facing,cal){
 const rx=width*foot.spread,ry=height*.074;
 if(!zelkovaAtlas){
  wash(c,'#665a50',foot.x,foot.y+ry*.32,rx,ry,.15+.24*contrast);
  return;
 }
 wash(c,'#665a50',foot.x,foot.y+ry*.27,rx,ry*.82,.08+.11*contrast);
 const blend=cal?.blend??1,{left,right,top}=rootCrop;
 const paint=(season,weight)=>{
  if(weight<.005)return;
  const cell=Forest.Environment.SEASONS.indexOf(season??'spring');
  if(cell<0)return;
  c.save();c.translate(foot.x,foot.y);c.scale(facing,1);
  c.globalAlpha*=weight*(.29+.30*contrast);
  c.drawImage(rootMask(zelkovaAtlas,cell),(left-foot.u)*width,(top-foot.v+.009)*height,
   (right-left)*width,(1-top)*height*40/36);
  c.restore();
 };
 paint(cal?.id,blend);
 if(blend<1)paint(cal.prev,1-blend);
}
function project(sc,c,m,cal,type,x,y,width,height,anchor,facing,s,opacity,foot){
 const atlas=sc.assets[type+'Seasons'];
 if(!atlas||opacity<.006)return;
 const wind=globalThis.ForestTreeWind;
 const pose=wind?.band(m.wind)?{x,y,wind:m.wind,bearing:s.weather.wind_dir||0,
  phase:m.time,facing,type,width,height}:null;
 const willow=type==='willow',reach=willow?.57:.74;
 // Rebase the projection onto the painted roots rather than the sprite box.
 const root=foot??treeFoot(type,x,y,width,height,anchor,facing);
 const breadth=willow?width*.83:width;
 const rootContact=type==='zelkova'&&!!foot;
 const draw=(season,weight)=>{
  if(weight*opacity<.005)return;
  const cell=Forest.Environment.SEASONS.indexOf(season);
  if(cell<0)return;
  const lean=pose?wind.breezeShear(pose)+wind.distantShear({...pose,cell}):0;
  c.save();c.globalAlpha*=opacity*weight;
  // Project the moving tip, keeping the base fixed at its trunk.
  c.transform(facing,0,facing*lean-m.cast*reach,-m.length,root.x,root.y);
  c.drawImage(shadow(atlas,cell,rootContact),-root.u*breadth,-root.v*height,breadth,height);
  c.restore();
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
 stop.addColorStop(.16,'#fff');stop.addColorStop(.84,'#fff');
 stop.addColorStop(.99,'#fff0');stop.addColorStop(1,'#fff0');
 return stop;
}
function ambient(sc,c,w,h,m){
 let slot=ambientSheets.get(sc);
 if(!slot){
  const image=ForestEffects.canvas(180,288);
  const g=image.getContext('2d');
  slot={image,g,sides:edgeFade(g,180,0),ends:edgeFade(g,0,288)};
  ambientSheets.set(sc,slot);
 }
 const old=slot.light;
 if(!old||old.warmth!==m.warmth||old.sun!==m.sun||old.cast!==m.cast||old.night!==m.night||
    old.spring!==m.spring||old.summer!==m.summer||old.autumn!==m.autumn||old.winter!==m.winter){
  const g=slot.g;
  g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,180,288);
  g.setTransform(120/w,0,0,192/h,30,48);
  paintAmbient(g,w,h,m);
  g.save();g.setTransform(1,0,0,1,0,0);g.globalCompositeOperation='destination-in';
  g.fillStyle=slot.sides;g.fillRect(0,0,180,288);
  g.fillStyle=slot.ends;g.fillRect(0,0,180,288);g.restore();
  slot.light=m;
 }
 c.drawImage(slot.image,-w*.25,-h*.25,w*1.5,h*1.5);
 return slot;
}
function paintAmbient(c,w,h,m){
 const evening=m.evening*m.sun,night=m.night;
 // A break in the canopy. Keep the centre open, with shorter moss-green shade
 // in summer and low slanting light in autumn. All edges feather inside the garden.
 wash(c,'#fff4c9',w*(.46-.09*m.cast),h*.44,105,288,m.warmth,-.53*m.cast);
 wash(c,'#eea451',w*(.5-m.cast*.23),h*.32,180,218,evening*.48+m.autumn*m.sun*.24,-.68);
 wash(c,'#badfed',w*.48,h*.56,124,232,.52*night+.25*m.winter*m.sun,.26);
 wash(c,'#20544b',w*.93,h*.69,109,224,m.summer*(.18+.36*m.sun),.18);
 wash(c,'#723937',w*.88,h*.72,128,210,m.autumn*(.12+.22*m.sun),-.18);
 wash(c,'#315578',w*.88,h*.68,129,270,.67*night+.39*m.winter*m.sun,.21);
 wash(c,'#548367',w*.08,h*.42,111,242,.27*m.summer+.08*m.spring,.22);
 wash(c,'#587090',w*.12,h*.4,121,253,.39*night+.19*m.winter*m.sun,.14);
 wash(c,'#356f57',w*.52,h*1.02,222,111,.32*m.summer+.12*m.spring,.05);
 wash(c,'#344c77',w*.49,h*1.02,228,114,.66*night+.24*m.winter*m.sun);
 wash(c,'#7c4132',w*.5,h*1.01,221,100,.23*m.autumn);
}
// The two off-map crowns share a small reusable strip. Mask their wind and
// sun projection here, never a rectangle cut from the live ground or lake.
function canopy(sc,c,w,h,s,cal,m,slot){
 const strip=slot.strip??=ForestEffects.canvas(180,112);
 const g=strip.getContext('2d');
 g.save();g.clearRect(0,0,180,112);
 g.setTransform(120/w,0,0,192/h,30,-34);
 project(sc,g,m,cal,'zelkova',1.03*w,.52*h,355,252,.51,-1,s,m.shade);
 project(sc,g,m,cal,'cherry',-.085*w,.23*h,321,285,.445,1,s,m.shade*.81);
 g.restore();g.save();
 g.globalCompositeOperation='destination-in';g.fillStyle=slot.sides;g.fillRect(0,0,180,112);
 g.restore();
 c.drawImage(strip,-w*.25,h*34/192,w*1.5,h*112/192);
}
function ground(sc,c,w,h,s,cal,view,trees){
 frames.delete(sc);
 if(!cal||sc.editing||sc.camera?.overview||!visible(view,.5,.5,.75,.75))return;
 const t=clamp(((sc.camera?.z??1)-.32)/.36);
 if(!t)return;
 const m=profile(s,cal,sc.phase||0);
 m.detail=t*t*(3-2*t);
 m.lite=!!sc.regionalLite;
 frames.set(sc,m);
 c.save();c.globalAlpha*=m.detail;
 const slot=ambient(sc,c,w,h,m);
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
 if(m.shade>=.01&&visible(view,.5,.47,.75,.30))canopy(sc,c,w,h,s,cal,m,slot);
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
 'bamboo-decor-platform':[.826,.12],'bamboo-decor-log-seat':[.826,.124],
 'meadow-decor-stone-bench':[.802,-.34],'meadow-decor-wood-platform':[.818,-.22],
 'meadow-decor-thatch-shelter':[.862,.032,[
  [.169,.879,.081,.041,.82],[.665,.945,.077,.033,.52],[.848,.741,.072,.041,.66],
  [.349,.847,.078,.034,.69],[.574,.878,.079,.032,.72],[.664,.953,.046,.016,.42],[.46,.816,.261,.069,.25]
 ]],
 'meadow-decor-wind-pennant':[.955,0],'meadow-decor-star-lantern':[.935,0],
 'meadow-decor-cairn':[.909,0],decor:[.874,0]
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
 if(kind==='shelter'||kind==='meadow-decor-thatch-shelter'){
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
function foot(c,light,x,y,size){
 // A low, cool reflection on the paper, broken by a narrow dark contact
 // at the toes. Both are behind the actor, never around its outline.
 const moon=light.night*light.clear;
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
function entrance(sc,c,f){
 const m=frames.get(sc);
 if(!m||!garden(f)||Forest.Shelter.isRock(f))return;
 const t=Forest.Shelter.transform(f),x=t.x+Forest.Shelter.sourceX(258,f),y=t.y+192*t.sy;
 const k=1+t.extra/220,warm=m.detail*(m.night+.15*m.evening);
 if(m.night>.01)(m.windows??=[]).push({x,y,k});
 if(warm<.01)return;
 const pulse=.96+.04*Math.sin(m.time*1.8);
 wash(c,'#ffaf57',x,y,72*k,47*k,warm*(.62+.15*m.winter));
 wash(c,'#ffdf96',x,y+9*k,50*k,22*k,.68*warm*pulse);
 wash(c,'#ffca77',x+13*k,y+38*k,90*k,23*k,warm*(.41+.17*m.winter),.15);
}
// Only the emitted light survives the night grade. Reproject the saved entrance
// anchors through the same camera as the world, before fog and UI.
function over(sc,c){
 const m=frames.get(sc);
 if(!m?.windows)return;
 for(const a of m.windows){
  const {x,y}=sc.camera.screen({x:a.x/sc.w,y:a.y/sc.h});
  const k=a.k*sc.camera.scale,night=m.detail*m.night;
  wash(c,'#ffaf65',x,y,62*k,40*k,night*.37);
  wash(c,'#ffe5a7',x-4*k,y+6*k,47*k,22*k,night*.54);
  wash(c,'#fff6d8',x+5*k,y+14*k,36*k,7*k,night*.42,-.08);
  if(m.lite)continue;
  for(let i=0;i<6;i++){
   const u=(m.time*.098+i*.381)%1;
   wash(c,'#fff5c7',x+Math.sin(i*5+u)*28*k,y+(9-u*40)*k,1.7*k,2.2*k,night*Math.sin(u*Math.PI));
  }
 }
}
function backlight(sc){
 if(sc.editing||sc.camera?.overview||sc.camera?.z<.62||sc.inspector)return;
 const sun=Forest.Environment.solar(sc.state());
 // Keep the tiny silhouette pass only in close nocturnal views on a
 // slow frame budget. Distant friends still get the two foot stamps.
 if(sc.regionalLite&&(sc.camera?.z<1.15||sun.night*sun.clear<.4))return;
 if(sun.warmth+.33*sun.direct+.30*sun.night*sun.clear<.07)return;
 return sun;
}
// This works in screen coordinates. The side that receives light is
// independent of the rig's mirror, and the edge follows the current pose.
const trims=new WeakMap();
function rim(g,w,h,sun,lite=false){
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
 if(!lite&&moon>.03){
  k.drawImage(g.canvas,0,0,w,h,0,0,w,h);
  k.globalCompositeOperation='lighter';k.globalAlpha=.39*moon;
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
 c.save();ForestSurfaces.basin(c,x,y,1);c.clip();ForestSurfaces.basin(c,x,y,water);c.clip();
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
return {profile,object,grounded,lowStone,foot,treeFoot,treeContact,project,ground,entrance,over,backlight,rim,surfaceState,reflection,air};
});
