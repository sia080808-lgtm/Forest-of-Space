(function(root,factory){
 const api=typeof module==='object'
  ?factory(require('./environment'),require('./objects'),require('./world'),require('./shelter'),require('./after-rain'),require('./surfaces'))
  :factory(root.ForestEnvironment,root.ForestObjects,root.ForestWorld,root.ForestShelter,root.ForestAfterRain,root.ForestSurfaces);
 if(typeof module==='object')module.exports=api;else root.ForestShadeDrips=api;
})(globalThis,function(Env,Objects,World,Shelter,AfterRain,Surfaces){
'use strict';
// Source coordinates in the 512 px original and seasonal shade sprites.
const tips=[{x:41,y:307,ground:.075},{x:426,y:349,ground:.184}];
const FORM=.27,FALL=.31,IMPACT=.40;
const unit=n=>Math.max(0,Math.min(1,n));
function leafTip(p,tip,t,wind,w,h,size){
 const a=Surfaces.shadeSway(t,wind),cos=Math.cos(a),sin=Math.sin(a),u=tip.x-204,v=tip.y-395;
 return {x:p.x*w-size/2+(204+u*cos-v*sin)*size/512,y:p.y*h-size*.75+(395+u*sin+v*cos)*size/512};
}
function surface(s,pools,x,y,w,h){
 const q={x:x/w,y:y/h};
 if(!World.inside(s,q)||World.inWater(s,q)||Shelter.cover(s,q))return {kind:'hidden'};
 const pool=pools.find(pool=>((x-pool.x)/pool.wide)**2+((y-pool.y)/pool.high)**2<.83);
 if(pool)return {kind:'water',pool};
 const kind=Objects.kindOf(Objects.groundAt(s,q)?.id);
 return {kind:['rock','crevice','moss','litter'].includes(kind)?kind:'soil'};
}
function emitter(p,t,wind,w,h,size,clock,rain,mayForm){
 if(clock.flight&&t-clock.flight.at>=FALL+IMPACT)clock.flight=null;
 if(!mayForm)clock.due=null;
 else{
  clock.due??=t+FORM+.16+clock.offset*.43;
  if(t>=clock.due){
   const tip=clock.tip,lateness=t-clock.due;
   if(lateness<FALL){
    clock.flight={at:clock.due,tip,from:leafTip(p,tips[tip],clock.due,wind,w,h,size),end:null};
   }
   clock.tip=1-tip;
   clock.due=t+(5.3-2.65*rain)/2;
  }
 }
 const due=clock.due;
 return {flight:clock.flight,
  bead:due!==null&&due-t<=FORM?{...leafTip(p,tips[clock.tip],t,wind,w,h,size),progress:unit(1-(due-t)/FORM)}:null};
}
// The clock belongs to the scene. A paused or replaced scene starts fresh and
// never tallies missed drops; nothing is written to the garden or its RNG.
function frame(memory,s,{t,w,h,view,groundPools=[],editing=false}){
 const out={stains:[],contacts:[],air:[]};
 const staticOnly=s.settings.reducedMotion;
 const hidden=editing||s.weather.kind==='snow';
 const emitters=memory.emitters??=new Map();
 if(memory.layout!==s.layoutRevision||memory.device!==s.deviceId||t<memory.t||t-memory.t>.75||
    staticOnly||hidden)emitters.clear();
 Object.assign(memory,{layout:s.layoutRevision,device:s.deviceId,t});
 if(hidden)return out;

 const rain=unit(Env.precipitation(s,'rain')),size=.34*w,wind=s.weather.wind;
 const shades=Objects.patchesOf(s,'shade').filter(p=>(p.film||0)>.025&&
  (!view||p.x+.23>=view.x0&&p.x-.23<=view.x1&&p.y+.075>=view.y0&&p.y-.20<=view.y1));
 if(!shades.length){emitters.clear();return out;}
 const pools=groundPools.concat(s.patches.flatMap(p=>{
  const pool=AfterRain.rainPool(s,p);
  return pool?[pool]:[];
 })).map(pool=>({...Surfaces.rainPoolSize(pool,w),x:pool.point.x*w,y:pool.point.y*h,seed:pool.point.x*7+pool.point.y*3}));
 const visible=new Set();
 for(const p of shades){
  visible.add(p.id);
  const wet=unit(((p.film||0)-.04)/.73);
  const landing=tips.map(tip=>{
   const x=p.x*w-size/2+tip.x*size/512;
   const y=p.y*h+size*tip.ground;
   return {x,y,kind:surface(s,pools,x,y,w,h).kind,wet};
  });
  for(const q of landing)if(q.kind==='soil'&&wet>0)out.stains.push(q);
  if(staticOnly)continue;
  let clock=emitters.get(p.id);
  if(!clock){
   if(rain<=.12)continue;
   const offset=(p.x*.23+p.y*.19)%1;
   clock={tip:offset<.4?0:1,offset,due:null,flight:null};
   emitters.set(p.id,clock);
  }
  const {flight,bead}=emitter(p,t,wind,w,h,size,clock,rain,rain>.12);
  if(bead)out.air.push({bead});
  if(!flight)continue;
  flight.end??=landing[flight.tip];
  const end=flight.end,age=t-flight.at;
  if(age<FALL){
   if(end.kind!=='hidden')out.air.push({from:flight.from,end,progress:unit(age/FALL)});
  }else{
   const hit=surface(s,pools,end.x,end.y,w,h);
   if(hit.kind!=='hidden')out.contacts.push({...end,...hit,age:age-FALL});
  }
 }
 for(const id of emitters.keys())if(!visible.has(id))emitters.delete(id);
 return out;
}
function stains(c,marks){
 for(const {x,y,wet} of marks){
  Surfaces.wash(c,x+.7,y+.9,9.6+wet*3,2.9+wet*1.15,'112,100,77',wet*.176,2.7);
  Surfaces.wash(c,x-3.9,y+.4,6.8,2.31,'115,105,81',wet*.069,4.2);
 }
}
function contacts(c,marks){
 for(const {x,y,age,kind,wet,pool} of marks){
  c.save();c.lineCap='round';
  if(kind==='water'){
   c.save();
   Surfaces.outline(c,pool.x,pool.y,pool.wide,pool.high,pool.seed);c.clip();
   const a=unit(age/.36);
   c.strokeStyle='rgba(219,227,210,'+(.63*(1-a))+')';c.lineWidth=.73;
   c.beginPath();c.ellipse(x,y,1.2+5.7*a,.50+1.7*a,-.05,.18,5.62);c.stroke();
   if(age>.09){
    const b=unit((age-.09)/.29);
    c.strokeStyle='rgba(228,231,211,'+(.33*(1-b))+')';
    c.beginPath();c.ellipse(x,y,1+4.2*b,.45+1.1*b,-.03,.30,4.75);c.stroke();
   }
   c.restore();
  }else if(kind==='soil'){
   const a=unit(age/.29);
   c.strokeStyle='rgba(112,115,95,'+(.39*(1-a))+')';c.lineWidth=.84;
   c.beginPath();c.ellipse(x,y,1.5+4.2*a,.45+1.15*a,-.09,.15,2.67);c.stroke();
   if(age<.14){
    c.fillStyle='rgba(94,103,89,'+(.35*(1-age/.14))+')';
    dot(c,x,y,1.7,1);
   }
  }
  if(age<.145){
   const a=age/.145,k=4*a*(1-a);
   c.fillStyle='rgba(209,221,209,'+(.66*(1-a))+')';
   dot(c,x+.8+a*3,y-1-k*2.8,.7,.85);
   if(kind==='water'||wet>.58)dot(c,x-.8-a*2.9,y-.8-k*2,.55,.66);
  }
  c.restore();
 }
}
function dot(c,x,y,rx,ry){
 c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fill();
}
function air(c,marks){
 for(const {bead,from,end,progress:u} of marks){
  c.save();
  if(bead){
   const k=bead.progress;
   c.fillStyle='rgba(171,196,179,'+(.42+k*.24)+')';
   dot(c,bead.x,bead.y+1.8,1+k*.47,1.1+k*1.57);
  }else{
   const x=from.x+(end.x-from.x)*u,y=from.y+(end.y-from.y)*u*u;
   c.fillStyle='rgba(144,168,158,.88)';dot(c,x,y,1.03,1.65+1.25*u);
   c.fillStyle='rgba(225,231,206,.59)';dot(c,x-.19,y-.49,.43,1.05);
  }
  c.restore();
 }
}
return {frame,stains,contacts,air};
});
