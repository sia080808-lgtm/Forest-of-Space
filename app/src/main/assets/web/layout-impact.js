(function(root,factory){
 const api=factory();
 if(typeof module==='object')module.exports=api;
 else root.ForestLayoutImpact=api;
})(globalThis,function(){
'use strict';
// The leaf-shade contribution uses the same circle as Social.shadeFactor, in world coordinates.
const SHADE_RADIUS=.16;
const baseElephan=new WeakMap();
const point=q=>({x:q.x,y:q.y});
const usable=q=>q&&Number.isFinite(q.x)&&Number.isFinite(q.y);
const owns=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const shadeCircle=z=>({...point(z),radius:SHADE_RADIUS});
function checkedError(validate){
 try{validate();return '';}catch(error){return error.message;}
}
function shadeLayout(F,s,positions,stored){
 const {patches,springs}=F.objectDrafts(s,positions);
 return {...s,
  patches:stored?[...patches,stored]:patches,
  spring:springs[0],
  objects:{...s.objects,springCopies:springs.slice(1)},
  world:{...s.world,trees:F.Trees.drafts(s,positions)},
  layoutRevision:s.layoutRevision+1
 };
}
function elephanImpact(F,s,next){
 if(s.recruitment?.waiting?.species!=='neolbi')return undefined;
 const pair=state=>F.Recruitment.elephanHabitat(state,F.Space,F.Social);
 const stamp=[F,s.worldTick,s.layoutRevision,s.climate.L];
 let cached=baseElephan.get(s);
 if(!cached||stamp.some((value,i)=>cached.stamp[i]!==value)){
  cached={stamp,pair:pair(s)};
  baseElephan.set(s,cached);
 }
 const after=next===s?cached.pair:pair(next);
 const result={before:!!cached.pair,after:!!after};
 if(after){
  const sun=F.Space.socket(next,after.sun.id),shade=F.Space.socket(next,after.shade.id);
  const route=F.Space.route(next,sun,shade);
  if(route)result.path=[sun,...route].map(point);
 }
 return result;
}
function shadePreview(F,s,request){
 const {id,positions={},restore}=request,O=F.Objects;
 if(O.kindOf(id)!=='shade')return null;
 const location=restore??positions[id]??O.patch(s,id);
 if(!usable(location))return null;
 const error=owns(request,'error')?request.error:
  checkedError(()=>restore?F.validateRestore(s,id,restore):F.validateLayout(s,positions));
 const coverage=shadeCircle(location);
 const result={kind:'shade',id,point:point(location),valid:!error,coverage,overlap:[]};
 if(error){result.error=error;return result;}
 const item=restore&&s.objects.stored?.find(z=>z.id===id);
 if(restore&&!item)return {...result,valid:false,error:'보관함에 없는 자리예요.'};
 const next=restore||Object.keys(positions).length?shadeLayout(F,s,positions,item&&{...item,...point(location)}):s;
 result.overlap=O.patchesOf(next,'shade').filter(z=>z.id!==id&&
  Math.hypot(z.x-location.x,z.y-location.y)<2*SHADE_RADIUS).map(z=>({id:z.id,...shadeCircle(z)}));
 const elephan=elephanImpact(F,s,next);
 if(elephan)result.elephan=elephan;
 return result;
}
const replaces=action=>['move','flip','expand'].includes(action);
function fallbackFacility(F,s,id,action,draft){
 const Sh=F.Shelter;
 const source=Sh.storedFor(s,action,id)??(action==='add'?null:Sh.facility(s,id));
 if(!source&&action!=='add')return null;
 const f={...(source??{id:'shelter-'+s.shelters.nextId,level:1,x:.45,y:.70,base:false,revision:0})};
 if(action==='copy')Object.assign(f,{id:'shelter-'+s.shelters.nextId,base:false,revision:0});
 if(action==='expand')f.level=Math.min(3,f.level+1);
 if(action!=='flip'&&usable(draft))Object.assign(f,point(draft));
 if(draft&&owns(draft,'flip'))f.flip=!!draft.flip;
 return f;
}
function blockingTrace(Space,s,start,end){
 const obstacles=Space.obstacles(s);
 if(!Space.walkable(s,start,undefined,undefined,obstacles))return {blockedPoint:point(start)};
 if(!Space.walkable(s,end,undefined,undefined,obstacles))return {blockedPoint:point(end)};
 const count=Math.max(1,Math.min(280,Math.ceil(Space.distance(start,end)/.012)));
 const prefix=[point(start)];
 for(let i=1;i<=count;i++){
  const q={x:start.x+(end.x-start.x)*i/count,y:start.y+(end.y-start.y)*i/count};
  if(!Space.walkable(s,q,undefined,undefined,obstacles)||!Space.segment(s,prefix.at(-1),q,undefined,obstacles)){
   return {blockedPoint:q,...(prefix.length>1?{blockedPath:prefix}:{})};
  }
  prefix.push(q);
 }
 return {};
}
function shelterPreview(F,s,request){
 const {id,facility}=request,{action,draft,preview}=facility??{},Sh=F.Shelter,Space=F.Space;
 if(!action||action==='store')return null;
 let proposal=facility.proposal,error=facility.error;
 if(!owns(facility,'proposal')&&!owns(facility,'error')){
  try{proposal=Sh.plan(s,id,action,draft);error='';}catch(problem){error=problem.message;}
 }
 const f=proposal??preview??fallbackFacility(F,s,id,action,draft);
 if(!usable(f))return null;
 const facilities=s.shelters.facilities.filter(q=>!replaces(action)||q.id!==id).concat(f);
 const next={...s,shelters:{...s.shelters,facilities},layoutRevision:s.layoutRevision+1};
 const entrance=Sh.entry(f),approach=Space.socket(next,'spring');
 if(!usable(entrance)||!usable(approach))return null;
 const result={kind:'shelter',id:f.id,point:point(f),valid:!error,entrance:point(entrance),approach:point(approach)};
 if(error)result.error=error;
 // The edited entrance is the destination of this preview. Invalid drafts may also cut off another shelter.
 const selectedRoute=Space.route(next,approach,entrance);
 const blocked=!selectedRoute?f:error&&facilities.find(q=>q!==f&&!Space.route(next,approach,Sh.entry(q)));
 if(blocked){
  const blockedEntrance=Sh.entry(blocked);
  return {...result,status:'blocked',blockedShelterId:blocked.id,blockedEntrance:point(blockedEntrance),
   ...blockingTrace(Space,next,approach,blockedEntrance)};
 }
 return {...result,status:'open',path:[approach,...selectedRoute].map(point)};
}
function preview(F,s,request){
 if(request?.kind==='shade')return shadePreview(F,s,request);
 if(request?.kind==='shelter')return shelterPreview(F,s,request);
 return null;
}
return {preview};
});
