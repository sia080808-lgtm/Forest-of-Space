(function(root,factory){
 const api=factory(typeof module==='object'?require('./world.js'):root.ForestWorld,
  typeof module==='object'?require('./environment.js'):root.ForestEnvironment,
  typeof module==='object'?require('./spatial.js'):root.ForestSpace);
 if(typeof module==='object')module.exports=api;else root.ForestLakeLeaves=api;
})(globalThis,function(W,E,Space){
'use strict';
// Quadratic paths in lake-radius units. Two follow the banks and three cross at different depths.
const routes=[
 {from:[-.76,-.36],via:[-.86,.01],to:[-.77,.38],cycle:24,offset:.37,size:18,sprite:'maple-1'},
 {from:[-.73,-.45],via:[-.06,-.93],to:[.74,-.41],cycle:43,offset:.29,size:18,sprite:'ginkgo-1'},
 {from:[.85,.12],via:[.06,-.33],to:[-.85,.17],cycle:47,offset:.49,size:19,sprite:'maple-2'},
 {from:[-.57,.57],via:[.06,1.03],to:[.60,.56],cycle:41,offset:.68,size:18,sprite:'ginkgo-2'},
 {from:[.72,.38],via:[.88,.05],to:[.77,-.33],cycle:28,offset:.63,size:17,sprite:'maple-1'}
];
const seasonalArt={
 spring:{sprites:['cherry-1','cherry-2'],size:.68,wake:.48},
 summer:{sprites:['lake-green-leaf'],size:.92,wake:.8},
 autumn:{size:1,wake:1}
};
const clamp=value=>Math.max(0,Math.min(1,value));
function breeze(s){
 const bearing=s.weather.wind_dir||0,strength=clamp(s.weather.wind/100)*.055;
 return {x:Math.cos(bearing)*strength,y:Math.sin(bearing)*strength};
}
function points(s,time,wind){
 const season=E.calendar(s).id,art=seasonalArt[season];
 if(!art||!W.lakeOpen(s)||W.frozen(s))return [];
 const {cx,cy,ru,rv}=W.LAKE;
 const still=s.settings.reducedMotion;
 const {x:wx,y:wy}=still?{x:0,y:0}:wind??breeze(s);
 return routes.map(({from,via,to,cycle,offset,size,sprite},i)=>{
  const progress=still?offset:time/cycle+offset,lap=Math.floor(progress),u=progress-lap;
  const alpha=still?1:clamp(Math.min(u,1-u)/.14);
  const v=1-u,wave=2*Math.PI*u,sway=Math.sin(wave),swayRate=2*Math.PI*Math.cos(wave);
  const x=cx+ru*(v*v*from[0]+2*u*v*via[0]+u*u*to[0]+wx*sway);
  const y=cy+rv*(v*v*from[1]+2*u*v*via[1]+u*u*to[1]+wy*sway);
  const dx=ru*(2*(v*(via[0]-from[0])+u*(to[0]-via[0]))+wx*swayRate);
  const dy=rv*(2*(v*(via[1]-from[1])+u*(to[1]-via[1]))+wy*swayRate);
  return {x,y,alpha,key:season+':'+i+':'+lap,size:size*art.size,sprite:art.sprites?.[i%art.sprites.length]??sprite,
   wake:art.wake,rotation:(i-2)*.58+.26*Math.sin(wave+.9*i),heading:Math.atan2(dy*1.6,dx)};
 }).filter(leaf=>leaf.alpha>.02);
}
function interest(leaves,position,preferred){
 let closest=null,distance=.25;
 for(const leaf of leaves){
  if(leaf.alpha<.32)continue;
  const d=Space.distance(leaf,position);
  if(preferred===leaf.key&&preferred&&d<.25)return {leaf,distance:d};
  if(d<distance){closest=leaf;distance=d;}
 }
 return closest?{leaf:closest,distance}:null;
}
function glanceAt(target,position,reduced){
 if(!target)return null;
 const {leaf,distance}=target;
 const amount=clamp((.25-distance)/.085)*clamp((leaf.alpha-.32)/.35);
 return {side:reduced?0:Math.sign(leaf.x-position.x),amount:reduced?0:amount};
}
function glance(leaves,position,reduced){
 return glanceAt(interest(leaves,position),position,reduced);
}
return {points,glance,breeze,interest,glanceAt};
});
