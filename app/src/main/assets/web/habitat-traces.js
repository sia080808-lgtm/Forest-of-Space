(function(root,factory){
 const api=typeof module==='object'?factory(require('./world')):factory(root.ForestWorld);
 if(typeof module==='object')module.exports=api;else root.ForestHabitatTraces=api;
})(globalThis,function(World){
'use strict';
const TYPES={
 'shore-bird-bath':{life:34,settle:3.2,text:'물가에 남은 작은 새의 젖은 발자국이에요.'},
 'hedgehog-leaf-rest':{life:54,settle:4.3,text:'고슴도치가 몸을 말고 쉰 자리에 낙엽이 눌렸어요.'},
 'ant-leaf-carry':{life:42,settle:.35,text:'짐꾼개미가 낙엽을 옮기던 길에 작은 잎 조각이 남았어요.'},
 'meadow-bunting-fluff':{life:27,settle:.3,text:'멧새가 날아오른 억새 아래에 흰 솜털이 내려앉았어요.'},
 'creek-kingfisher-dive':{life:5,settle:0,text:'물총새가 뛰어든 자리에 작은 물결이 번지고 있어요.'}
};
const LIMIT=8,FADE=10;
const keyFor=s=>[s.deviceId,s.createdAt,s.layoutRevision].join(':');
const dry=(s,p)=>!!World.regionAt(s,p)&&!World.inWater(s,p)&&!World.onIce(s,p);
function traceSite(s,kind,p){
 if(kind==='creek-kingfisher-dive')return World.areaOpen(s,'creek')&&World.streamIce(s)<.25&&World.inStream(s,p);
 if(kind==='meadow-bunting-fluff'&&(!World.areaOpen(s,'meadow')||p.y<World.SOUTH_STREAM.end||World.inStream(s,p)))return false;
 return dry(s,p);
}
function marks(s,cue){
 const {kind,face,points,point:p}=cue;
 if(!p)return [];
 if(kind==='shore-bird-bath')return [
  {x:p.x-face*.009,y:p.y+.005,face},
  {x:p.x-face*.024,y:p.y-.002,face},
  {x:p.x-face*.040,y:p.y+.007,face}
 ].filter(q=>dry(s,q));
 if(kind==='hedgehog-leaf-rest'||kind==='creek-kingfisher-dive')return [p].filter(q=>traceSite(s,kind,q));
 if(kind==='meadow-bunting-fluff')return [[0,.008],[.018,.017],[-.016,.012]]
  .map(([dx,dy])=>({x:p.x+face*dx,y:p.y+dy})).filter(q=>traceSite(s,kind,q));
 const path=points.slice();
 if(path.length){
  const end=path.at(-1);
  if(Math.hypot(p.x-end.x,p.y-end.y)>.011)path.push(p);
  else path[path.length-1]=p;
 }
 return path.slice(-3).filter(q=>dry(s,q));
}
function create(){
 let world=null,last=-Infinity,active=new Map();
 const traces=new Map();
 function observe(s,at,frames){
  const key=keyFor(s);
  if(key!==world||at<last){world=key;active.clear();traces.clear();}
  const continuous=at-last<=2;
  last=at;
  for(const [id,trace] of traces)if(at>=trace.end)traces.delete(id);
  if(!frames){active.clear();return;}
  if(!continuous)active.clear();
  const next=new Map();
  for(const frame of frames){
   if(!Object.hasOwn(TYPES,frame.kind)||!Number.isFinite(frame.completesAt)||at>=frame.completesAt)continue;
   const p=frame.tracePoint??frame.point;
   if(!p||!traceSite(s,frame.kind,p))continue;
   const id=frame.kind+':'+frame.episode,old=active.get(id),point={x:p.x,y:p.y};
   const points=old?.points.slice()??[];
   if(frame.kind==='ant-leaf-carry'){
    const end=points.at(-1);
    if(!end||Math.hypot(point.x-end.x,point.y-end.y)>=.018){points.push(point);if(points.length>3)points.shift();}
   }
   next.set(id,{kind:frame.kind,completesAt:frame.completesAt,face:frame.face<0?-1:1,pile:frame.pile,point,points});
  }
  for(const [id,previous] of active){
   if(next.has(id)||traces.has(id)||at<previous.completesAt)continue;
   const points=marks(s,previous),type=TYPES[previous.kind];
   const start=previous.completesAt+type.settle;
   if(points.length)traces.set(id,{id,kind:previous.kind,points,pile:previous.pile,start,end:start+type.life});
  }
  active=next;
  while(traces.size>LIMIT)traces.delete(traces.keys().next().value);
 }
 function list(s,at){
  if(world!==keyFor(s)||at<last-1)return [];
  return [...traces.values()].filter(t=>t.start<=at&&t.end>at&&traceSite(s,t.kind,t.points[0])).map(t=>({...t,
   alpha:s.settings.reducedMotion?1:Math.min(1,(t.end-at)/Math.min(FADE,TYPES[t.kind].life))}));
 }
 return {observe,list,pause:()=>active.clear()};
}
return {create,text:kind=>TYPES[kind]?.text};
});
