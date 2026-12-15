(function(root,factory){
 const api=typeof module==='object'?factory(require('./world.js')):factory(root.ForestWorld);
 if(typeof module==='object')module.exports=api;else root.ForestBambooGrove=api;
})(globalThis,function(World){
'use strict';
const ROOT='assets/forest/regions/bamboo-grove/';
const AREA=World.BAMBOO_GROVE;
const CATALOG=Object.freeze({
 'bamboo-stick-insect':Object.freeze({name:'대벌레',classification:'대벌레목',art:ROOT+'sprites/stick-insect.png',
  text:'대나무 줄기에서 슬그머니 움직이는 대벌레를 봤어요.',
  guide:'대나무 줄기를 감싸고 가만히 붙어 있어요. 천천히 기어오를 때 실루엣이 보여요.'}),
 'bamboo-field-mouse':Object.freeze({name:'등줄쥐',classification:'설치목 쥐과',art:ROOT+'sprites/striped-field-mouse.png',
  text:'대숲 낙엽 사이로 종종걸음치는 등줄쥐를 만났어요.',
  guide:'죽순과 낙엽 가장자리를 살펴봐요. 잠깐 달리다가 멈춰 주변을 살피고 대숲 속으로 들어가요.'})
});
const clamp=(x,min=0,max=1)=>Math.max(min,Math.min(max,x));
const smooth=x=>{const t=clamp(x);return t*t*(3-2*t);};
const mix=(a,b,t)=>a+(b-a)*t;
function hash(key){
 let n=2166136261;
 for(const ch of String(key))n=Math.imul(n^ch.charCodeAt(0),16777619);
 n=Math.imul(n^n>>>16,0x7feb352d);
 return ((n^n>>>15)>>>0)/4294967296;
}
const shelter=World.BAMBOO_REST;
const viewPoint=World.bambooPoint(1950,2800);
function contains(s,p){return World.areaOpen(s,'lower')&&World.inside(s,p,AREA);}
function shelterShade(s,p){
 if(!contains(s,p))return 0;
 return .34*(1-smooth(Math.hypot((p.x-shelter.x)/.20,(p.y-shelter.y)/.050)));
}
// Same 16 samples as the painted trail, used by the simulation without loading images.
const TRAIL=[1985,1881,1829,1856,1947,2055,2124,2117,2038,1929,1846,1833,1897,2004,2098,2131]
 .map((x,i)=>World.bambooPoint(x,Math.round(i*AREA.panelHeight/5)));
const clearing=World.bambooPoint(2001,1731+1281);
const TRUNK_CENTER={dense:.49,light:.33,mixed:.70,dry:.47};
function trailX(y){
 const section=clamp((y-AREA.y0)/(AREA.y1-AREA.y0))*15;
 const i=Math.min(14,Math.floor(section));
 const t=section-i,a=TRAIL[i].x,b=TRAIL[i+1].x;
 const m=(b-TRAIL[Math.max(i-1,0)].x)/(i===0?1:2);
 const n=(TRAIL[Math.min(i+2,15)].x-a)/(i===14?1:2);
 return a+(m+((3*(b-a)-2*m-n)+(2*(a-b)+m+n)*t)*t)*t;
}
function windCover(s,p){
 if(!contains(s,p))return 0;
 const side=Math.abs(p.x-trailX(p.y));
 const clearingDistance=Math.hypot((p.x-clearing.x)/.42,(p.y-clearing.y)/.10);
 const bank=smooth((side-.15)/.12)*smooth((clearingDistance-.78)/.28);
 const interior=smooth((side-.32)/.38)*smooth((p.y-AREA.y0)/.15)*(1-smooth((p.y-(AREA.y1-.25))/.25));
 return Math.max(bank*mix(.24,.59,interior),shelterShade(s,p));
}
function layout(source){
 const {panelWidth,panelHeight}=source.coordinateSystem;
 const artScale=(AREA.x1-AREA.x0)/panelWidth;
 const feature=item=>({...item,...World.bambooPoint(item.x,item.y),width:item.width*artScale,height:item.height*artScale});
 const objects=source.objects.map(feature);
 const trunks=objects.filter(o=>/\/bamboo-(?:light|mixed|dense|dry)\.png$/.test(o.sprite));
 const candidates=trunks.filter(o=>{
  const distance=Math.abs(o.x-trailX(o.y));
  return distance>.20&&distance<.54&&o.y>AREA.y0+.15&&o.y<AREA.y1-.16;
 });
 const nearPath=candidates.filter(host=>{
  const x=host.x+trunkOffset(host),y=host.y-host.height*.34/1.6;
  return !trunks.some(front=>front.y>host.y&&front.y-front.height*.81/1.6<y&&Math.abs(front.x-x)<front.width*.27);
 });
 const colonies=source.shoots.map(o=>({...o,...World.bambooPoint(o.x,(o.panel-1)*panelHeight+o.y)}));
 return {
  panels:source.panels.map(panel=>({y:World.bambooPoint(0,panel.offsetY).y,
   bottom:World.bambooPoint(0,panel.offsetY+panelHeight).y,sprite:panel.terrain.replace(/\.png$/,'-runtime.webp')})),
  overlays:source.groundOverlays.map(feature),objects,insectHosts:nearPath.length?nearPath:candidates,shoots:colonies,artScale,
  insect:source.neighbors.stickInsect,mouse:source.neighbors.stripedFieldMouse
 };
}
function trunkAngle(tree,s,time){
 if(s.settings.reducedMotion)return tree.angleRadians??0;
 const wind=s.weather.wind*(1-windCover(s,tree));
 return (tree.angleRadians??0)+Math.cos(s.weather.wind_dir??0)*wind*.00065*(.55+.45*Math.sin(time*1.65+tree.x*11));
}
function shootsVisible(cal){return cal.id==='spring'||cal.id==='summer'&&cal.day===1;}
function trunkOffset(host){
 const form=host.sprite.split('-').at(-1).split('.')[0];
 return (TRUNK_CENTER[form]-.5)*host.width*(host.flipX?-1:1);
}
function insectPose(grove,s,time,reduced){
 if(!grove.insectHosts.length)return null;
 const window=26,cycle=Math.floor(time/window),elapsed=time-cycle*window;
 if(elapsed>=22)return null;
 const index=Math.floor(hash(s.deviceId+'|stick|'+cycle)*grove.insectHosts.length);
 const host=grove.insectHosts[index],clip=smooth((elapsed-5)/4)+smooth((elapsed-14)/4);
 const angle=trunkAngle(host,s,time),x=trunkOffset(host);
 const lift=host.height*(.27+(reduced?0:clip*.10));
 const y=-lift,cos=Math.cos(angle),sin=Math.sin(angle);
 return {id:'bamboo-stick-insect',x:host.x+x*cos-y*sin,y:host.y+(x*sin+y*cos)/1.6,depth:host.y+.00001,
  angle,opacity:(.64+.27*(reduced?0:Math.sin(Math.PI*(clip%1))))*smooth(elapsed/.55)*smooth((22-elapsed)/.55),
  definition:grove.insect,center:true};
}
function mousePose(grove,s,time,reduced){
 const {mouse,shoots}=grove,{movement,atlas}=mouse;
 const period=42,cycle=Math.floor(time/period),age=time-cycle*period;
 const seed=s.deviceId+'|mouse|'+cycle,site=shoots[Math.floor(hash(seed)*shoots.length)];
 const outward=Math.sign(site.x-trailX(site.y))||1;
 let elapsed=0,x=site.x-outward*.14;
 for(let leg=0;leg<3;leg++){
  const [min,max]=movement.distanceWorldUnits,distance=mix(min,max,hash(seed+'|leg|'+leg));
  let face=leg===0?-outward:outward;
  if(x+distance*face<AREA.x0+.20||x+distance*face>AREA.x1-.20)face*=-1;
  const [first,last]=movement.idleSeconds,idle=first+Math.floor(hash(seed+'|idle|'+leg)*(last-first+1));
  const end=elapsed+movement.walkSeconds+idle;
  if(age<end){
   const step=age-elapsed,walking=step<movement.walkSeconds;
   const progress=reduced?Number(!walking):clamp(step/movement.walkSeconds);
   const cell=walking&&!reduced?atlas.walkFrames[Math.floor(step*atlas.walkFramesPerSecond)%atlas.walkFrames.length]:atlas.idleFrame;
   return {id:'bamboo-field-mouse',x:x+distance*face*progress,y:site.y,depth:site.y,
    face,cell,definition:mouse,opacity:smooth(age/.35)*(leg===2?smooth((end-age)/.65):1)};
  }
  elapsed=end;
  x+=distance*face;
 }
 return null;
}
function neighbors(grove,s,cal,time){
 if(!World.areaOpen(s,'lower')||s.weather.kind==='snow'||s.weather.kind==='rain'&&s.weather.intensity>=60||s.weather.wind>=60)return [];
 const reduced=s.settings.reducedMotion;
 return [cal.id==='winter'?null:insectPose(grove,s,time,reduced),mousePose(grove,s,time,reduced)].filter(Boolean);
}
return Object.freeze({ROOT,CATALOG,contains,layout,neighbors,shootsVisible,shelterShade,windCover,trunkAngle,viewPoint});
});
