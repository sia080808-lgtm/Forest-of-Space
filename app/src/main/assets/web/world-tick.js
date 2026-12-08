(function(root,factory){
 const api=factory();
 if(typeof module==='object')module.exports=api;else root.ForestWorldTick=api;
})(globalThis,function(){
'use strict';

function step(F,state,view,options){
 const next=F.Space.copyForTick(state,F.copyForTick(state));
 if(view.lockWeather){
  next.weather.remaining=Math.max(next.weather.remaining||0,30);
  next.weather.strongSeconds=0;
 }
 const {scale,worldWidth,worldHeight,tx,ty,width,visibleHeight,dialogueBottom}=view;
 const size=p=>48*F.Shelter.growth(p)*(p.species==='neolbi'?view.neolbiSize:p.species==='superbum'?view.superbumSize:1)*scale;
 const screen=p=>({x:tx+p.x*worldWidth*scale,y:ty+p.y*worldHeight*scale});
 const inside=(v,top)=>v.x>=0&&v.x<=width&&v.y>=top&&v.y<=visibleHeight;
 const canSeeGesture=(p,q=p)=>{
  const v=screen(q),height=size(p);
  return v.x>height*.5&&v.x<width-height*.5&&v.y>height&&v.y<dialogueBottom-12;
 };
 F.step(next,{...options,
  puddleOnScreen:(p,q)=>!view.editor&&inside(screen(p),size(p)*.60)&&inside(screen(q),0),
  playerGreetingOnScreen:view.gestures?canSeeGesture:null,
  shelfInviteOnScreen:view.shelfInvite?canSeeGesture:null});
 return next;
}
return {step};
});
