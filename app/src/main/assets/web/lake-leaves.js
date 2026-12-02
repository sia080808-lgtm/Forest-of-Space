(function(root,factory){
 const api=factory(typeof module==='object'?require('./world.js'):root.ForestWorld,
  typeof module==='object'?require('./environment.js'):root.ForestEnvironment,
  typeof module==='object'?require('./spatial.js'):root.ForestSpace);
 if(typeof module==='object')module.exports=api;else root.ForestLakeLeaves=api;
})(globalThis,function(W,E,Space){
'use strict';
const lanes=[
 {angle:-.56,radius:.89,cycle:18,offset:.37,size:18,sprite:'maple-1'},
 {angle:-.18,radius:.88,cycle:20,offset:.72,size:18,sprite:'ginkgo-1'},
 {angle:.21,radius:.93,cycle:21,offset:.48,size:19,sprite:'maple-2'},
 {angle:.76,radius:.89,cycle:23,offset:.56,size:18,sprite:'ginkgo-2'},
 {angle:1.17,radius:.87,cycle:22,offset:.32,size:17,sprite:'maple-1'}
];
const seasonalArt={
 spring:{sprites:['cherry-1','cherry-2'],size:.68,wake:.48},
 summer:{sprites:['lake-green-leaf'],size:.92,wake:.8},
 autumn:{size:1,wake:1}
};
const clamp=value=>Math.max(0,Math.min(1,value));
function points(s,time){
 const art=seasonalArt[E.calendar(s).id];
 if(!art||!W.lakeOpen(s)||W.frozen(s))return [];
 const {cx,cy,ru,rv}=W.LAKE;
 const still=s.settings.reducedMotion;
 return lanes.map(({angle,radius,cycle,offset,size,sprite},i)=>{
  const u=still?offset:((time/cycle+offset)%1+1)%1;
  const alpha=still?1:clamp(Math.min(u,1-u)/.14);
  const a=angle+u*.37;
  let r=radius+.013*Math.sin(u*2*Math.PI),x=cx-ru*r*Math.cos(a),y=cy+rv*r*Math.sin(a);
  // Follow the painted shore even where the contour bends inward.
  while(W.waterD(x,y)>.96){
   r-=.02;x=cx-ru*r*Math.cos(a);y=cy+rv*r*Math.sin(a);
  }
  return {x,y,alpha,size:size*art.size,sprite:art.sprites?.[i%art.sprites.length]??sprite,
   wake:art.wake,rotation:a*.9+u*.42,heading:Math.atan2(rv*Math.cos(a)*1.6,ru*Math.sin(a))};
 }).filter(leaf=>leaf.alpha>.02);
}
function glance(leaves,position,reduced){
 let closest=null,distance=.25;
 for(const leaf of leaves){
  if(leaf.alpha<.32)continue;
  const d=Space.distance(leaf,position);
  if(d<distance){closest=leaf;distance=d;}
 }
 if(!closest)return null;
 const amount=clamp((.25-distance)/.085)*clamp((closest.alpha-.32)/.35);
 return {side:reduced?0:Math.sign(closest.x-position.x),amount:reduced?0:amount};
}
return {points,glance};
});
