// First-guest guidance reads the same starter set, space and visit gates as the simulation.
(function(root,factory){
 if(typeof module==='object'&&module.exports)module.exports=factory();
 else root.ForestGuestTools=factory();
})(globalThis,function(){
 'use strict';
 function kit(s,F){
  const species=F.Recruitment.pendingStarter(s)?.species;
  const pieces=F.Recruitment.STARTER_SETS[species];
  if(!pieces||s.recruitment.visitor||s.recruitment.waiting?.species!==species)return null;
  const missing=pieces.filter(id=>!s.patches.some(p=>p.id===id));
  const stored=missing.filter(id=>s.objects.stored?.some(p=>p.id===id));
  return {species,pieces,missing,stored,canChange:!s.recruitment.serial&&!stored.length&&missing.length===pieces.length};
 }
 function rechoose(s,F){
  if(!kit(s,F)?.canChange)throw Error('첫 자리를 놓기 전에만 손님을 바꿀 수 있어요.');
  F.Recruitment.cancelWaiting(s);
  F.Recruitment.pendingStarter(s).species=null;
 }
 function guide(s,id,F){
  const d=s.firstDay?.trail?.discovery;
  if(d?.stones&&id==='moss'&&!F.Objects.patch(s,id)){
   const z=F.Objects.patch(s,'crevice');
   return z?{id:'crevice',x:z.x,y:z.y,radius:F.Recruitment.ELLISII_RADIUS}:null;
  }
  if(d&&id==='crevice'&&s.firstDay.starter.complete&&!F.Objects.patch(s,id)){
   const z=F.Objects.patch(s,'moss');
   return z?{id:'moss',x:z.x,y:z.y,radius:F.Recruitment.ELLISII_RADIUS}:null;
  }
  if(F.Recruitment.pendingStarter(s)?.species!=='bonbon'||!F.Recruitment.starterGift(s,id)||
     s.recruitment.visitor||s.recruitment.waiting?.species!=='bonbon')return null;
  const other=id==='moss'?'crevice':'moss';
  const anchor=s.patches.find(p=>p.id===other);
  if(!anchor)return null;
  return {x:anchor.x,y:anchor.y,id:other,radius:F.Recruitment.ELLISII_RADIUS};
 }
 function inside(anchor,point,F){
  return F.Space.distance(anchor,point)<anchor.radius;
 }
 // Try open ground on the side facing the garden first. Only run on an explicit placement,
 // never during a drag or a frame. The user still has to confirm the chosen point.
 function recommend(s,id,F){
  const anchor=guide(s,id,F);
  if(!anchor)return null;
  const side=anchor.x>=.5?-1:1;
  for(const d of [.24,.285,.19]){
   for(const n of [0,1,-1,2,-2,3,-3,4,-4,5,-5,6]){
    const angle=n*Math.PI/6;
    const q={x:anchor.x+side*d*Math.cos(angle),y:anchor.y+d*Math.sin(angle)/F.Space.ASPECT};
    if(!inside(anchor,q,F))continue;
    try{F.validateLayout(s,{[id]:q});return q;}catch{/* Another object or a path blocks this point. */}
   }
  }
  return null;
 }
 return {kit,rechoose,guide,inside,recommend};
});
