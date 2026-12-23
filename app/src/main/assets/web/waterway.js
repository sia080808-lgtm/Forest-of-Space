(function(root,factory){const api=factory();if(typeof module==='object')module.exports=api;else root.ForestWaterway=api;})(globalThis,function(){
'use strict';
// Narrow x-bins keep visibility searches from scanning unrelated sections of a bend.
const ASPECT=1.6, STEP_MARGIN=.008, BIN=.04;
const previousChannel=[
 [-.72,1.30,.033],[-.52,1.55,.037],[-.37,1.83,.028],[-.10,2.10,.044],
 [.30,2.32,.064],[.77,2.42,.035],[1.20,2.43,.046],[1.65,2.42,.032],
 [2.05,2.45,.046],[2.46,2.54,.041],[2.82,2.66,.033],[3.14,2.81,.042],
 [3.42,2.99,.033],[3.78,3.31,.034]
].map(([x,y,r])=>Object.freeze({x,y,r}));
const bendHeights=[1.30,1.51,1.67,1.98,2.21,2.37,2.47,2.44,2.39,2.44,2.57,2.74,2.98,3.31];
const channel=previousChannel.map((p,i)=>Object.freeze({...p,y:bendHeights[i]}));
// Keep legacy decorations on the original bank if the usual channel would cover them.
const outerBank=[1.87,2.28,2.68,2.72,2.70,2.69,2.71,2.70,2.72,2.73,2.76,2.82,2.99,3.31];
const previousWaterfall=Object.freeze({id:'stream-fall',kind:'waterfall',x:.30,y:2.31});
const waterfall=Object.freeze({...previousWaterfall,y:2.20});
const bankPropIds=Object.freeze(['creek-moss-log','creek-riffle-stone']);
const crossingIds=Object.freeze(['stream-stones','stream-ford','stream-stones-3']);
const defaultLayout=Object.freeze({points:Object.freeze(channel),objects:Object.freeze([waterfall])});
const defaults=()=>normalise();
const previousDefaults=()=>normalise({points:previousChannel,objects:[previousWaterfall]});
const legacyDefaults=()=>normalise({points:previousChannel,objects:[previousWaterfall,
 {id:crossingIds[0],x:1.59,y:2.42},
 {id:crossingIds[1],x:2.77,y:2.64}
]});
const minY=1.65,maxY=2.86,minX=-.12,maxX=3.13;
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(v,hi));
const EDIT_LEFT=-.61,EDIT_RIGHT=3.60,EDIT_GAP=.15;
const editMinY=1.45,editMaxY=3.10,minBends=3,maxBends=17;
const FIRST_BEND=1,FIXED_POINTS=2;
const bendCount=points=>points.length-FIXED_POINTS;
const bendIndex=index=>FIRST_BEND+index;
const selectablePoints=points=>Array.isArray(points)&&bendCount(points)>=minBends&&bendCount(points)<=maxBends&&
 points.every(p=>Number.isFinite(p?.x)&&Number.isFinite(p?.y));
// Old layouts could place two neighbouring handles just .044 apart. Preserve those positions on load.
const SAVE_GAP=.04;
function limits(i,points=channel,x=points[i].x){
 return [Math.min(x,Math.max(EDIT_LEFT,points[i-1].x+EDIT_GAP)),
  Math.max(x,Math.min(EDIT_RIGHT,points[i+1].x-EDIT_GAP))];
}
const distance=(a,b)=>Math.hypot(a.x-b.x,(a.y-b.y)*ASPECT);
const mid=(a,b)=>({x:(a.x+b.x)*.5,y:(a.y+b.y)*.5,r:(a.r+b.r)*.5});
const offset=(p,n,amount)=>({x:p.x+n.x*amount,y:p.y+n.y*amount/ASPECT});
function unit(a,b){const len=distance(a,b)||1;return {x:-(b.y-a.y)*ASPECT/len,y:(b.x-a.x)/len};}

function bankPins(input){
 const pins={};
 for(const id of bankPropIds){
  const pin=input?.[id];
  if(Number.isFinite(pin?.x)&&(pin.side===-1||pin.side===1))
   pins[id]={x:clamp(pin.x,minX,maxX),side:pin.side};
 }
 return pins;
}

function normalise(input){
 const outer=input?.bank==='outer';
 const defaults=channel.map((p,i)=>({...p,y:outer?outerBank[i]:p.y}));
 const raw=selectablePoints(input?.points)?input.points:defaults;
 const points=defaults.slice(0,FIRST_BEND);
 for(let i=FIRST_BEND;i<raw.length-1;i++){
  const p=raw[i],left=Math.max(EDIT_LEFT,points.at(-1).x+SAVE_GAP),right=EDIT_RIGHT-(raw.length-2-i)*SAVE_GAP;
  const x=clamp(p.x,left,right),y=clamp(p.y,editMinY,editMaxY);
  const r=Number.isFinite(p.r)?clamp(p.r,.028,.064):projection(defaults,{x,y})?.r??.04;
  points.push({x,y,r});
 }
 points.push(defaults.at(-1));
 const layout={points,objects:[{...waterfall,y:outer?outerBank[4]:waterfall.y}]};
 if(outer)layout.bank='outer';
 if(Array.isArray(input?.objects))for(const id of [waterfall.id,...crossingIds]){
  const q=input.objects.find(p=>p?.id===id);
  if(!Number.isFinite(q?.x)||!Number.isFinite(q?.y))continue;
  const position={x:clamp(q.x,minX,maxX),y:clamp(q.y,minY,maxY)};
  if(id===waterfall.id){
   Object.assign(layout.objects[0],position);
   if(q.stored===true)layout.objects[0].stored=true;
  }else layout.objects.push({id,kind:'stepping-stones',...position});
 }
 return layout;
}

// Sample one shared bank outline for both the painted water and the walkable ground.
function smooth(points){
 const line=[points[0]];
 for(let i=1;i<points.length-1;i++){
  const a=line.at(-1),b=points[i],c=mid(b,points[i+1]);
  const steps=Math.max(2,Math.ceil((distance(a,b)+distance(b,c))/.042));
  for(let k=1;k<=steps;k++){
   const t=k/steps,u=1-t;
   line.push({x:u*u*a.x+2*u*t*b.x+t*t*c.x,y:u*u*a.y+2*u*t*b.y+t*t*c.y,r:u*u*a.r+2*u*t*b.r+t*t*c.r});
  }
 }
 line.push(points.at(-1));return line;
}

function projection(line,p){
 let best=null;
 for(let i=1;i<line.length;i++){
  const a=line[i-1],b=line[i],dx=b.x-a.x,dy=(b.y-a.y)*ASPECT,len=dx*dx+dy*dy;
  if(!len)continue;
  const t=clamp(((p.x-a.x)*dx+(p.y-a.y)*ASPECT*dy)/len,0,1);
  const q={x:a.x+dx*t,y:a.y+(b.y-a.y)*t,r:a.r+(b.r-a.r)*t};
  const d=distance(p,q);
  if(!best||d<best.d)best={...q,d,normal:unit(a,b)};
 }
 return best;
}

function outline(line,spread){
 const sides=[[],[]];
 for(const [i,p] of line.entries()){
  const n=unit(line[Math.max(0,i-1)],line[Math.min(line.length-1,i+1)]);
  const width=(p.r+.0015*Math.sin(p.x*35+p.y*29))*ASPECT*spread;
  sides[0].push(offset(p,n,width));sides[1].push(offset(p,n,-width));
 }
 return [...sides[0],...sides[1].reverse()];
}

function bankGeometry(main,spread=1){
 const outlines=[outline(main,spread)],bins=[];
 for(const [index,polygon] of outlines.entries()){
  for(let i=0;i<polygon.length;i++){
   const a=polygon[i],b=polygon[(i+1)%polygon.length];
   const left=Math.min(a.x,b.x),right=Math.max(a.x,b.x);
   for(let k=Math.floor((left+1)/BIN);k<=Math.floor((right+1)/BIN);k++)(bins[k]??=[]).push({a,b,index,left,right});
  }
 }
 const box=outlines.flat().reduce((v,p)=>({x0:Math.min(v.x0,p.x),x1:Math.max(v.x1,p.x),y0:Math.min(v.y0,p.y),y1:Math.max(v.y1,p.y)}),{x0:Infinity,x1:-Infinity,y0:Infinity,y1:-Infinity});
 return {main,outlines,bins,box};
}

function geometry(layout){
 const g={...bankGeometry(smooth(layout.points)),crossings:[],fixtures:[]};
 for(const p of layout.objects){
  if(p.stored)continue;
  const anchor=projection(g.main,p);
  if(anchor.d>.17)continue;
  if(p.kind==='waterfall'){g.fixtures.push({...p,x:anchor.x,y:anchor.y,normal:anchor.normal});continue;}
  const crossing=makeCrossing(g,p,anchor);
  if(crossing){g.crossings.push(crossing);g.fixtures.push(crossing);}
 }
 return g;
}

function contains(g,p){
 if(p.x<g.box.x0||p.x>g.box.x1||p.y<g.box.y0||p.y>g.box.y1)return false;
 let parity=0;
 for(const {a,b,index,left,right} of g.bins[Math.floor((p.x+1)/BIN)]||[]){
  if(p.x>=left&&p.x<right&&p.y<a.y+(p.x-a.x)*(b.y-a.y)/(b.x-a.x))parity^=1<<index;
 }
 return parity!==0;
}

function shortestCrossing(g,anchor){
 const polygon=g.outlines[0],half=polygon.length/2,reach=.27,edges=[];
 for(const [i,a] of polygon.entries()){
  const b=polygon[(i+1)%polygon.length],dx=a.x-anchor.x,ex=b.x-anchor.x;
  const dy=(a.y-anchor.y)*ASPECT,ey=(b.y-anchor.y)*ASPECT;
  if(Math.min(dx,ex)>reach||Math.max(dx,ex)<-reach||Math.min(dy,ey)>reach||Math.max(dy,ey)<-reach)continue;
  const side=i===half-1||i===polygon.length-1?-1:i<half?0:1;
  edges.push({dx,dy,sx:ex-dx,sy:ey-dy,side});
 }
 let best=null;
 function tryAngle(degrees){
  const angle=degrees*Math.PI/180,co=Math.cos(angle),si=Math.sin(angle),base=anchor.normal;
  const n={x:base.x*co-base.y*si,y:base.x*si+base.y*co};
  let lo=-Infinity,hi=Infinity,left=-1,right=-1;
  for(const {dx,dy,sx,sy,side} of edges){
   const den=n.x*sy-n.y*sx;
   if(Math.abs(den)<1e-10)continue;
   const u=(dx*n.y-dy*n.x)/den;
   if(u<0||u>1)continue;
   const t=(dx*sy-dy*sx)/den;
   if(t<0&&t>lo){lo=t;left=side;}
   if(t>0&&t<hi){hi=t;right=side;}
  }
  const width=hi-lo;
  if(left<0||right<0||left===right||width<.034||width>.198)return;
  if(best&&width>=best.width-1e-7)return;
  const ends=[offset(anchor,n,lo-.033),offset(anchor,n,hi+.033)];
  if(ends.some(p=>contains(g,p)||p.x<-.15||p.x>3.20||p.y<1.47||p.y>2.89))return;
  best={degrees,n,lo,width,ends};
 }
 // Find a short chord through the placement point that meets opposite banks.
 tryAngle(0);
 for(let degrees=-90;degrees<90;degrees+=7.5)tryAngle(degrees);
 if(!best)return null;
 const coarse=best.degrees;
 for(let degrees=coarse-7;degrees<=coarse+7;degrees++)tryAngle(degrees);
 const fine=best.degrees;
 for(let degrees=fine-1;degrees<=fine+1;degrees+=.125)tryAngle(degrees);
 return best;
}

function makeCrossing(g,prop,anchor){
 const path=shortestCrossing(g,anchor);
 if(!path)return null;
 const {width,n,lo,ends}=path,count=width>.116?5:4;
 const stones=Array.from({length:count},(_,i)=>({
  ...offset(anchor,n,lo+width*i/(count-1)),size:[31,27,33,28,26][i]
 }));
 return {...prop,x:anchor.x,y:anchor.y,stones,nodes:[ends[0],...stones,ends[1]]};
}
const crossingAt=(g,anchor,id)=>id&&makeCrossing(g,{id,kind:'stepping-stones'},anchor);

function onLink(p,a,b){
 const dx=b.x-a.x,dy=(b.y-a.y)*ASPECT,len=dx*dx+dy*dy;
 const t=len?clamp(((p.x-a.x)*dx+(p.y-a.y)*ASPECT*dy)/len,0,1):0;
 return Math.hypot(p.x-a.x-dx*t,(p.y-a.y)*ASPECT-dy*t)<=STEP_MARGIN;
}

function onStep(g,p){return g.crossings.some(c=>c.nodes.some((b,i)=>i>0&&onLink(p,c.nodes[i-1],b)));}
// 1.3.183: 징검다리 곁이나 위에 선 친구가 그 다리를 통째로 막는지. 물 위에서는 돌을 잇는 선에서 STEP_MARGIN 안으로만
// 다닐 수 있다. 그 좁은 길의 한 단면이 통째로 물 위이고 친구와의 간격 r 안에 들면, 건너려는 걸음은 그 단면을 지날 수 없다.
const stepSections=new WeakMap();
function waterSections(g,crossing){
 let out=stepSections.get(crossing);
 if(out)return out;
 out=[];
 for(let i=1;i<crossing.nodes.length;i++){
  const a=crossing.nodes[i-1],b=crossing.nodes[i],dx=b.x-a.x,dy=(b.y-a.y)*ASPECT,len=Math.hypot(dx,dy);
  if(!len)continue;
  const nx=-dy/len*STEP_MARGIN,ny=dx/len*STEP_MARGIN/ASPECT,n=Math.max(1,Math.ceil(len/(STEP_MARGIN/2)));
  for(let k=0;k<=n;k++){
   const q={x:a.x+(b.x-a.x)*k/n,y:a.y+(b.y-a.y)*k/n};
   if(contains(g,q)&&contains(g,{x:q.x+nx,y:q.y+ny})&&contains(g,{x:q.x-nx,y:q.y-ny}))out.push(q);
  }
 }
 stepSections.set(crossing,out);
 return out;
}
function stepsTaken(g,crossing,p,r){
 const reach=r-STEP_MARGIN-1e-6;
 return reach>0&&waterSections(g,crossing).some(q=>Math.hypot(p.x-q.x,(p.y-q.y)*ASPECT)<reach);
}
function stepLink(g,a,b){return g.crossings.some(c=>c.nodes.some((q,i)=>i>0&&onLink(a,c.nodes[i-1],q)&&onLink(b,c.nodes[i-1],q)));}
function overlaps(g,left,top,right,bottom){return right>=g.box.x0&&left<=g.box.x1&&bottom>=g.box.y0&&top<=g.box.y1;}

function crossedBank(g){
 const turn=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
 return g.bins.some(edges=>edges.some(({a,b},i)=>{
  for(let j=i+1;j<edges.length;j++){
   const {a:c,b:d}=edges[j];
   if(a===c||a===d||b===c||b===d)continue;
   if(turn(a,b,c)*turn(a,b,d)<0&&turn(c,d,a)*turn(c,d,b)<0)return true;
  }
  return false;
 }));
}

function coversFootprint(g,{x,y,rx,ry}){
 const left=x-rx,right=x+rx,top=y-ry,bottom=y+ry;
 if(!overlaps(g,left,top,right,bottom))return false;
 if(contains(g,{x,y}))return true;
 for(let bin=Math.floor((left+1)/BIN);bin<=Math.floor((right+1)/BIN);bin++){
  for(const {a,b,left:minX,right:maxX} of g.bins[bin]||[]){
   if(maxX<left||minX>right||Math.max(a.y,b.y)<top||Math.min(a.y,b.y)>bottom)continue;
   const ax=(a.x-x)/rx,ay=(a.y-y)/ry,dx=(b.x-a.x)/rx,dy=(b.y-a.y)/ry;
   const t=clamp(-(ax*dx+ay*dy)/(dx*dx+dy*dy||1),0,1);
   if((ax+t*dx)**2+(ay+t*dy)**2<1)return true;
  }
 }
 return false;
}

// A closed creek separates its banks if the centre line spans the whole walking area
// and has enough water around it that a walking sample cannot jump across it.
function partition(g,box,stride){
 const line=g.main;
 if(line[0].x>=box.x0||line.at(-1).x<=box.x1||line.some((p,i)=>i&&p.x<=line[i-1].x))return null;
 for(let i=1;i<line.length;i++){
  const a=line[i-1],b=line[i],start=Math.max(box.x0,a.x),end=Math.min(box.x1,b.x);
  if(start>end)continue;
  const slope=(b.y-a.y)/(b.x-a.x),y=x=>a.y+(x-a.x)*slope;
  const left=start-stride,right=end+stride,mid=(start+end)/2;
  const top=Math.min(y(start),y(end))-stride/ASPECT,bottom=Math.max(y(start),y(end))+stride/ASPECT;
  if(!contains(g,{x:mid,y:y(mid)}))return null;
  // Compare the straight banks against this section's expanded centre line.
  const allowance=stride/ASPECT+Math.abs(slope)*stride;
  for(let k=Math.floor((left+1)/BIN);k<=Math.floor((right+1)/BIN);k++){
   for(const edge of g.bins[k]||[]){
    if(edge.right<left||edge.left>right)continue;
    if(Math.max(edge.a.y,edge.b.y)<top||Math.min(edge.a.y,edge.b.y)>bottom)continue;
    if(edge.left===edge.right)return null;
    const x0=Math.max(edge.left,left),x1=Math.min(edge.right,right);
    const gap=x=>edge.a.y+(edge.b.y-edge.a.y)*(x-edge.a.x)/(edge.b.x-edge.a.x)-y(x);
    const v0=gap(x0),v1=gap(x1);
    if(Math.min(v0,v1)<=allowance&&Math.max(v0,v1)>=-allowance)return null;
   }
  }
 }
 return p=>{
  let lo=0,hi=line.length-1;
  while(hi-lo>1){const mid=(lo+hi)>>1;if(line[mid].x<=p.x)lo=mid;else hi=mid;}
  const a=line[lo],b=line[hi];
  return Math.sign((p.y-a.y)*(b.x-a.x)-(p.x-a.x)*(b.y-a.y));
 };
}

function covers(g,box){
 if(!overlaps(g,box.x0,box.y0,box.x1,box.y1))return false;
 if(contains(g,{x:box.x0,y:box.y0}))return true;
 for(const polygon of g.outlines)for(let i=0;i<polygon.length;i++){
  const a=polygon[i],b=polygon[(i+1)%polygon.length];
  if(a.x>=box.x0&&a.x<=box.x1&&a.y>=box.y0&&a.y<=box.y1)return true;
  for(const x of [box.x0,box.x1])if(x>Math.min(a.x,b.x)&&x<=Math.max(a.x,b.x)){
   const y=a.y+(x-a.x)*(b.y-a.y)/(b.x-a.x);
   if(y>=box.y0&&y<=box.y1)return true;
  }
  for(const y of [box.y0,box.y1])if(y>Math.min(a.y,b.y)&&y<=Math.max(a.y,b.y)){
   const x=a.x+(y-a.y)*(b.x-a.x)/(b.y-a.y);
   if(x>=box.x0&&x<=box.x1)return true;
  }
 }
 return false;
}

function snap(layout,g=geometry(layout)){
 if(g.fixtures.length!==layout.objects.filter(p=>!p.stored).length)return null;
 if(g.fixtures.some(p=>p.x<minX||p.x>maxX||p.y<minY||p.y>maxY))return null;
 if(g.fixtures.some((p,i)=>g.fixtures.slice(0,i).some(q=>distance(p,q)<.20)))return null;
 return {...layout,objects:layout.objects.map(p=>{
  if(p.stored)return p;
  const q=g.fixtures.find(q=>q.id===p.id);
  return {...p,x:q.x,y:q.y};
 })};
}

function samePoints(a,b){
 return a.points.length===b.points?.length&&a.points.every((p,i)=>p.x===b.points[i].x&&p.y===b.points[i].y&&p.r===b.points[i].r);
}

function resizeBends(points,count){
 const resized=points.slice();
 if(!selectablePoints(points)||!Number.isInteger(count)||count<minBends||count>maxBends)return resized;
 while(bendCount(resized)<count){
  let split=FIRST_BEND+1,span=0;
  for(let i=FIRST_BEND+1;i<resized.length-1;i++){
   const gap=resized[i].x-resized[i-1].x;
   if(gap>span){span=gap;split=i;}
  }
  resized.splice(split,0,mid(resized[split-1],resized[split]));
 }
 while(bendCount(resized)>count){
  let remove=FIRST_BEND+1,impact=Infinity;
  for(let i=FIRST_BEND+1;i<resized.length-2;i++){
   const a=resized[i-1],p=resized[i],b=resized[i+1];
   const offset=projection([a,b],p).d*(b.x-a.x);
   if(offset<impact){impact=offset;remove=i;}
  }
  resized.splice(remove,1);
 }
 return resized;
}

const presetSlots=Object.freeze(['1','2','3']);
function presetShape(points,bank){
 const layout=normalise({points,bank});
 return {points:layout.points,...(layout.bank?{bank:layout.bank}:{})};
}
function withPoints(saved,points){
 const layout=normalise({...saved,points});
 if(samePoints(saved,layout))return layout;
 const line=smooth(layout.points);
 for(const p of layout.objects){
  if(p.stored)continue;
  const i=line.findIndex(q=>q.x>=p.x),a=line[i-1],b=line[i];
  p.y=a.y+(b.y-a.y)*(p.x-a.x)/(b.x-a.x);
 }
 return layout;
}

return Object.freeze({defaultLayout,defaults,previousDefaults,legacyDefaults,crossingIds,bankPropIds,bankPins,bendCount,bendIndex,selectablePoints,resizeBends,minBends,maxBends,limits,minX,maxX,minY,maxY,editMinY,editMaxY,normalise,geometry,bankGeometry,contains,onStep,stepLink,stepsTaken,overlaps,partition,covers,coversFootprint,crossedBank,crossingAt,projection,snap,samePoints,withPoints,presetShape,presetSlots});
});
