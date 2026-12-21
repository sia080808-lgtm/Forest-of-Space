// Garden light is painted in garden coordinates. It never changes the paper grade,
// the simulation's shade/water model, silhouette picking, or a friend's rig.
(function(root,factory){
 const api=factory();
 if(typeof module==='object')module.exports=api;else root.ForestSeasonalLight=api;
})(globalThis,function(){
'use strict';
const frames=new WeakMap(),brushes=new Map(),crowns=new WeakMap();
const clamp=x=>Math.min(1,Math.max(0,x));
const ease=x=>{const t=clamp(x);return t*t*(3-2*t);};
const times={morning:90,noon:360,dusk:570,night:750,deep:1020,dawn:1170};
const visible=(v,x,y,rx,ry)=>!v||x+rx>=v.x0&&x-rx<=v.x1&&y+ry>=v.y0&&y-ry<=v.y1;
function garden(p){
 const r=Forest.World.REGIONS.forest;
 return p.x>=r.x0&&p.x<r.x1&&p.y>=r.y0&&p.y<r.y1;
}
function profile(s,cal,phase){
 const t=times[s.previewTime]??Forest.Environment.dayTime(s);
 const blend=cal.blend??1;
 const amount=key=>cal.id===key?blend:cal.prev===key?1-blend:0;
 const spring=amount('spring'),summer=amount('summer'),autumn=amount('autumn'),winter=amount('winter');
 const evening=ease((t-440)/140)*(1-ease((t-580)/100));
 const night=ease((t-535)/140)*(1-ease((t-1090)/110));
 const dawn=ease((t-1110)/90);
 const morning=t<300?1-ease((t-90)/190):dawn;
 let clear=s.environment?.storm?0:s.weather.kind==='sun'?1:s.weather.kind==='cloud'?.44:.14;
 // Follow the same ten-second transition as the environment's weather wash.
 if(s.weather.transition>0&&s.environment?.visualFrom&&!s.environment.storm){
  const from=clamp(1-s.environment.visualFrom.alpha*7.1);
  clear+=(from-clear)*clamp(s.weather.transition/10);
 }
 const sun=clear*(1-night)*(.55+.45*(1-morning));
 const cast=(morning-evening)*.72;
 const wind=s.settings.reducedMotion?0:s.weather.wind;
 return {spring,summer,autumn,winter,night,evening,morning,clear,sun,cast,wind,
  time:s.settings.reducedMotion?0:phase,
  length:.34+.14*morning+.34*evening+.13*autumn,
  shade:(.20*spring+.39*summer+.28*autumn+.22*winter)*sun+.085*night*clear,
  warmth:(.18+.37*morning+.33*evening+.14*autumn)*sun};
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
const ink=['#695f46','#285445','#754434','#506982'];
function shadow(atlas,cell){
 let slots=crowns.get(atlas);
 if(!slots){slots=[];crowns.set(atlas,slots);}
 if(slots[cell])return slots[cell];
 const tile=ForestEffects.canvas(72,48),g=tile.getContext('2d');
 const w=atlas.width/2,h=atlas.height/2;
 g.drawImage(atlas,cell%2*w,Math.floor(cell/2)*h,w,h,0,0,72,48);
 g.globalCompositeOperation='source-in';g.fillStyle=ink[cell];g.fillRect(0,0,72,48);
 const fade=g.createLinearGradient(0,0,0,48);
 fade.addColorStop(0,'#fff0');fade.addColorStop(.40,'#ffffffcb');
 fade.addColorStop(.58,'#fff');fade.addColorStop(.92,'#fff4');fade.addColorStop(1,'#fff0');
 g.globalCompositeOperation='destination-in';g.fillStyle=fade;g.fillRect(0,0,72,48);
 slots[cell]=tile;return tile;
}
function project(sc,c,m,cal,type,x,y,width,height,anchor,facing,s,opacity){
 const atlas=sc.assets[type+'Seasons'];
 if(!atlas||opacity<.006)return;
 const wind=globalThis.ForestTreeWind;
 const pose=wind?.band(m.wind)?{x,y,wind:m.wind,bearing:s.weather.wind_dir||0,
  phase:m.time,facing,type,width,height}:null;
 const draw=(season,weight)=>{
  if(weight*opacity<.005)return;
  const cell=Forest.Environment.SEASONS.indexOf(season);
  if(cell<0)return;
  const lean=pose?wind.breezeShear(pose)+wind.distantShear({...pose,cell}):0;
  c.save();c.globalAlpha*=opacity*weight;
  // Project the moving tip, keeping the base fixed at its trunk.
  c.transform(facing,0,facing*lean-m.cast*.67,-m.length,x,y);
  c.drawImage(shadow(atlas,cell),-anchor*width,-height,width,height);
  c.restore();
 };
 draw(cal.id,cal.blend??1);
 if(cal.blend<1)draw(cal.prev,1-cal.blend);
}
// The stationary washes depend on the game clock, not animation time. Composite
// them on a small, independent sheet whenever the light changes (at most once
// per game tick). No capture or copy of the live scene.
const ambientSheets=new WeakMap();
function ambient(sc,c,w,h,m){
 let slot=ambientSheets.get(sc);
 if(!slot){
  const image=ForestEffects.canvas(180,288);
  slot={image,g:image.getContext('2d')};ambientSheets.set(sc,slot);
 }
 const old=slot.light;
 if(!old||old.warmth!==m.warmth||old.sun!==m.sun||old.cast!==m.cast||old.night!==m.night||
    old.spring!==m.spring||old.summer!==m.summer||old.autumn!==m.autumn||old.winter!==m.winter){
  const g=slot.g;
  g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,180,288);
  g.setTransform(120/w,0,0,192/h,30,48);
  paintAmbient(g,w,h,m);
  slot.light=m;
 }
 c.drawImage(slot.image,-w*.25,-h*.25,w*1.5,h*1.5);
}
function paintAmbient(c,w,h,m){
 const evening=m.evening*m.sun,night=m.night;
 // A break in the canopy. Keep the centre open, with shorter moss-green shade
 // in summer and low slanting light in autumn. All edges feather inside the garden.
 wash(c,'#fff4c9',w*(.46+.09*m.cast),h*.44,105,288,m.warmth,-.53*m.cast);
 wash(c,'#eea451',w*.39,h*.32,180,218,evening*.48+m.autumn*m.sun*.24,-.68);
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
function ground(sc,c,w,h,s,cal,view,trees){
 frames.delete(sc);
 if(!cal||sc.editing||sc.camera?.overview||sc.camera?.z<.58||
    !visible(view,.5,.5,.75,.75))return;
 const m=profile(s,cal,sc.phase||0);
 m.lite=!!sc.regionalLite;
 frames.set(sc,m);
 ambient(sc,c,w,h,m);
 if(m.lite||m.shade<.01)return;
 // Low sun can project past a map edge. Limit it to the forest even while
 // the camera straddles the lake or the path into the south.
 const region=Forest.World.REGIONS.forest;
 c.save();c.beginPath();
 c.rect(region.x0*w,region.y0*h,(region.x1-region.x0)*w,(region.y1-region.y0)*h);c.clip();
 // Two crowns beyond the frame and the actual planted trees use identical wind.
 if(visible(view,.98,.68,.44,.40))
  project(sc,c,m,cal,'zelkova',1.03*w,.52*h,355,252,.51,-1,s,m.shade);
 if(visible(view,.08,.42,.42,.34))
  project(sc,c,m,cal,'cherry',-.085*w,.23*h,321,285,.445,1,s,m.shade*.81);
 let budget=10;
 const T=Forest.Trees;
 for(const tree of trees){
  if(!garden(tree)||!visible(view,tree.x,tree.y,.7,.36))continue;
  const d=T.visual(tree);
  project(sc,c,m,cal,T.kind(tree.id),tree.x*w,tree.y*h,d.width*w,d.height*h,
    d.anchor,T.direction(tree),s,m.shade*.57*T.coverScale(tree));
  if(!--budget)break;
 }
 c.restore();
}
function entrance(sc,c,f){
 const m=frames.get(sc);
 if(!m||!garden(f)||Forest.Shelter.isRock(f))return;
 const t=Forest.Shelter.transform(f),x=t.x+Forest.Shelter.sourceX(267,f),y=t.y+240*t.sy;
 const k=1+t.extra/220,warm=m.night+.21*m.evening;
 if(m.night>.01)(m.windows??=[]).push({x,y,k});
 if(warm<.01)return;
 const pulse=.96+.04*Math.sin(m.time*1.8);
 wash(c,'#ffb35a',x,y+12,108*k,78*k,warm*(.73+.19*m.winter));
 wash(c,'#ffdf96',x,y,58*k,42*k,.82*warm*pulse);
 wash(c,'#fff3c9',x,y+5,30*k,14*k,.92*warm*pulse);
 wash(c,'#ffca77',x+13,y+40,86*k,24*k,warm*(.35+.27*m.winter),.20);
}
// Only the emitted light survives the night grade. Reproject the saved entrance
// anchors through the same camera as the world, before fog and UI.
function over(sc,c){
 const m=frames.get(sc);
 if(!m?.windows)return;
 for(const a of m.windows){
  const {x,y}=sc.camera.screen({x:a.x/sc.w,y:a.y/sc.h});
  const k=a.k*sc.camera.scale;
  wash(c,'#ffaf65',x,y,69*k,60*k,m.night*.45);
  wash(c,'#ffe5a7',x,y,44*k,37*k,m.night*.67);
  wash(c,'#fff6d8',x,y+4*k,23*k,14*k,m.night*.86);
  if(m.lite)continue;
  for(let i=0;i<6;i++){
   const u=(m.time*.098+i*.381)%1;
   wash(c,'#fff5c7',x+Math.sin(i*5+u)*28*k,y+(9-u*40)*k,1.7*k,2.2*k,m.night*Math.sin(u*Math.PI));
  }
 }
}
function backlight(sc,c,pos,direction){
 const m=frames.get(sc);
 if(!m||m.lite||!garden(pos))return;
 // Behind the moving crest in rig coordinates. The real leaf silhouette cuts
 // the light, so no copied outline lags behind a tilt or a blink.
 const x=627-direction*m.cast*270;
 wash(c,'#fff3b1',x,330,690,507,m.warmth*.62+.12*m.sun);
 wash(c,'#ccecff',x,315,672,494,m.night*.46);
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
 c.globalAlpha*=Math.sqrt(water);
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
 const angle=m.cast*.89;
 if(m.warmth>.05){
  const dx=5*Math.sin(m.time*.68)*clamp(m.wind/30);
  wash(c,'#fff1b4',w*.44+dx,h*.35,14,204,.27*m.warmth,angle);
  wash(c,'#fff5c8',w*.56+dx,h*.39,34,242,.28*m.warmth,angle);
 }
 if(s.settings.reducedMotion||m.clear<.3)return;
 const leaves=m.autumn*(globalThis.ForestSeasonArt?.style(cal,'flying')??1);
 const petals=m.spring?ForestEffects.airbornePetals(s,cal):0;
 const pollen=m.night*(1-m.winter)*.83+m.warmth*.45;
 if(leaves+petals+pollen<.02)return;
 for(let i=0;i<9;i++){
  const u=(m.time/(9+i*.9)+i*.38197)%1;
  const x=(.1+i*.102)*w+Math.sin(u*5+i)*12-Math.cos(s.weather.wind_dir||0)*m.wind*(u-.5);
  const y=(.03+u*.94)*h,alpha=Math.sin(u*Math.PI)*m.clear;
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
return {profile,ground,entrance,over,backlight,surfaceState,reflection,air};
});
