(function(root,factory){
 const E=typeof module==='object'?require('./environment.js'):root.ForestEnvironment;
 const art=factory(E);
 if(typeof module==='object')module.exports=art;else root.ForestSeasonArt=art;
})(globalThis,function(E){
'use strict';

const clamp=x=>Math.max(0,Math.min(1,x));
const ease=x=>{const n=clamp(x);return n*n*(3-2*n);};
const mix=(a,b,t)=>a+(b-a)*t;
const progress=cal=>clamp((cal.into-E.SEASON_BLEND)/(E.SEASON_LEN-E.SEASON_BLEND));
const shade={
 spring:[[0,.29],[.40,.77],[.82,.91],[1,.93]],
 summer:[[0,.93],[.43,1],[1,.86]],
 autumn:[[0,.86],[.46,.67],[.82,.33],[1,.15]],
 winter:[[0,.15],[1,.15]]
};
const ground={
 spring:{green:[[0,.15],[.50,.70],[1,.79]],
  growth:[[0,.20],[.39,.94],[1,.79]],petals:[[0,0],[.20,.03],[.47,.44],[.77,.98],[1,.20]],
  flying:[[0,0],[.30,.20],[.60,1],[.89,.32],[1,0]]},
 summer:{green:[[0,.79],[.40,.90],[1,.60]],growth:[[0,.79],[.53,1],[1,.62]]},
 autumn:{leaves:[[0,.06],[.48,.54],[.80,.95],[1,.85]],
  flying:[[0,.10],[.45,1],[.73,.66],[1,.12]]},
 winter:{}
};
const keys={
 spring:[[0,'early',0],[.42,'main',0],[.80,'late',0],[1,'late',0]],
 summer:[[0,'early',1],[.41,'main',1],[.83,'late',1],[1,'late',1]],
 autumn:[[0,'early',2],[.45,'main',2],[.81,'late',2],[1,'late',2]]
};

function between(points,p){
 for(let i=1;i<points.length;i++){
  const [a,...from]=points[i-1],[b,...into]=points[i];
  if(p<=b)return [from,into,ease((p-a)/(b-a))];
 }
 const last=points[points.length-1].slice(1);
 return [last,last,1];
}
function amount(points,p){
 if(!points)return 0;
 const [[a],[b],t]=between(points,p);
 return mix(a,b,t);
}
function field(season,key,at){
 return amount(key==='shade'?shade[season]:ground[season]?.[key],at);
}
function style(cal,key){
 if(!Number.isFinite(cal?.into))return 0;
 const current=field(cal.id,key,progress(cal));
 return cal.blend<1?mix(field(cal.prev,key,1),current,ease(cal.blend)):current;
}
// The quieter shoreline is specific to the melt at the beginning of spring.
function thawLandscape(cal){
 if(cal?.id!=='spring'||!Number.isFinite(cal.into))return 0;
 return ease(cal.blend)*(1-ease((cal.into-400)/990));
}
function seed(id,salt=0){
 let hash=2166136261;
 for(let i=0;i<id.length;i++)hash=Math.imul(hash^id.charCodeAt(i),16777619);
 hash=Math.imul(hash^salt,2246822519);
 return ((hash^(hash>>>16))>>>0)/4294967296;
}
const snowReadings=new WeakMap();
function snowReading(s){
 const patches=s.patches??[];
 const stored=snowReadings.get(s);
 if(stored?.tick===s.worldTick&&stored.patches===patches)return stored;
 let ground=0,roof=0,area=0,maxDepth=0;
 for(const p of patches){
  const capacity=Math.max(0,p.exposure||0)*12,amount=p.snowWater||0;
  ground+=amount;roof+=p.roofSnow||0;area+=capacity;
  if(capacity)maxDepth=Math.max(maxDepth,amount/capacity);
 }
 const cover=area?clamp((roof*.45+ground*.55)/area):0;
 // The snow layer starts at four rounded 1/64 steps. Keep blooms dormant at that depth.
 const bloom=1-ease((maxDepth-.020)/(E.VISIBLE_GROUND_SNOW-.020));
 const result={tick:s.worldTick,patches,cover,bloom};
 snowReadings.set(s,result);
 return result;
}
const snow=s=>snowReading(s).cover;
const justThawed=(s,delay,duration)=>{
 const tick=s.environment?.cherryThawTick;
 if(tick===null)return 0;
 return Number.isFinite(tick)?ease((s.worldTick-tick-delay)/duration):1;
};
const springBloom=s=>snowReading(s).bloom*justThawed(s,0,110);
const springPetals=s=>snowReading(s).bloom*justThawed(s,125,140);
function treePair(season,at,cover){
 return season==='winter'?[['early',3],['main',3],ease((cover-.04)/.63)]:between(keys[season],at);
}
function treeFrames(cal,id,cover,bloom=1){
 if(!Number.isFinite(cal?.into))return null;
 const at=progress(cal);
 // Individual trees get ahead or lag behind while the shared season boundaries stay continuous.
 const treeTime=clamp(at+(seed(id,17)-.5)*.20*Math.sin(Math.PI*at));
 const [from,to,alpha]=treePair(cal.id,treeTime,cover);
 const b=ease(cal.blend),cherrySpring=cal.id==='spring'&&id.startsWith('cherry-');
 const open=cherrySpring?b*bloom:b;
 if(open<1){
  const [lastA,lastB,winterSnow]=treePair(cal.prev,1,cover);
  const layers=cal.prev==='winter'?[[lastA,(1-b)*(1-winterSnow)],[lastB,(1-b)*winterSnow]]:[[lastB,1-b]];
  if(cherrySpring){
   // These two tiles carry closed buds on the same dry and snow-covered branches.
   const bud=b-open;
   layers.push([['budding',3],bud*(1-winterSnow)],[['budding',2],bud*winterSnow]);
  }
  // Combine matching tiles so their solid trunk is drawn just once.
  for(const [tile,weight] of [[from,open*(1-alpha)],[to,open*alpha]]){
   const same=layers.find(([[phase,index]])=>phase===tile[0]&&index===tile[1]);
   if(same)same[1]+=weight;else layers.push([tile,weight]);
  }
  return layers.filter(([,weight])=>weight>0);
 }
 if(alpha<=0||from[0]===to[0]&&from[1]===to[1])return [[from,1]];
 if(alpha>=1)return [[to,1]];
 return [[from,1-alpha],[to,alpha]];
}
// Different seasonal paintings have different branch outlines. Blend ink only within one outline.
const treeOutline=([phase,cell])=>phase==='budding'||cell===3||cell===0||cell===2&&phase==='late'?3:cell;
function treeInk(layers,outline=treeOutline){
 const totals=new Map();
 for(const [tile,weight] of layers){
  const shape=outline(tile);
  totals.set(shape,(totals.get(shape)||0)+weight);
 }
 let selected,weight=0;
 for(const [shape,total] of totals)if(total>=weight){selected=shape;weight=total;}
 return layers.filter(([tile])=>outline(tile)===selected).map(([tile,alpha])=>[tile,alpha/weight]);
}
function groundSites(tree,kind){
 const id=tree.id,n=kind==='willow'?8:14;
 return Array.from({length:n},(_,i)=>{
  const heading=seed(id,i+27)*Math.PI*2;
  const distance=.18+seed(id,i+53)**1.6;
  const size=.012+seed(id,i+73)*.022;
  return {x:tree.x+Math.cos(heading)*distance*.15+distance*.041,
   y:tree.y+Math.sin(heading)*distance*.044+.027,size,rank:seed(id,i+88),
   v:i%4,rot:heading,flat:kind==='willow'?.44:.66};
 });
}
return {style,thawLandscape,seed,snow,springBloom,springPetals,treeFrames,treeOutline,treeInk,groundSites,ease};
});
