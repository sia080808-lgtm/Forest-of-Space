(function(root,factory){
 const api=typeof module==='object'
  ?factory(require('./environment'),require('./objects'),require('./world'),require('./shelter'),require('./after-rain'),require('./surfaces'))
  :factory(root.ForestEnvironment,root.ForestObjects,root.ForestWorld,root.ForestShelter,root.ForestAfterRain,root.ForestSurfaces);
 if(typeof module==='object')module.exports=api;else root.ForestShadeDrips=api;
})(globalThis,function(Env,Objects,World,Shelter,AfterRain,Surfaces){
'use strict';
// Source coordinates in the 512 px original and seasonal shade sprites.
const tips=[{x:41,y:307,ground:.075},{x:426,y:349,ground:.184}];
const FORM=.27,FALL=.31,IMPACT=.40,TOUCH_FALL=.39,FLINCH=.63;
const unit=n=>Math.max(0,Math.min(1,n));
function leafTip(p,tip,t,wind,w,h,size){
 const a=Surfaces.shadeSway(t,wind),cos=Math.cos(a),sin=Math.sin(a),u=tip.x-204,v=tip.y-395;
 const dx=((204+u*cos-v*sin)/512-.5)*size;
 return {x:p.x*w+(p.flip?-dx:dx),y:p.y*h-size*.75+(395+u*sin+v*cos)*size/512};
}
function surface(s,pools,x,y,w,h){
 const q={x:x/w,y:y/h};
 if(!World.inside(s,q)||World.inWater(s,q)||Shelter.cover(s,q))return {kind:'hidden'};
 const pool=pools.find(pool=>((x-pool.x)/pool.wide)**2+((y-pool.y)/pool.high)**2<.83);
 if(pool)return {kind:'water',pool};
 const kind=Objects.kindOf(Objects.groundAt(s,q)?.id);
 return {kind:['rock','crevice','moss','litter'].includes(kind)?kind:'soil'};
}
function emitter(p,t,wind,w,h,size,clock,gap,mayForm){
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
   clock.due=t+gap;
  }
 }
 const due=clock.due;
 return {flight:clock.flight,
  bead:due!==null&&due-t<=FORM?{...leafTip(p,tips[clock.tip],t,wind,w,h,size),progress:unit(1-(due-t)/FORM)}:null};
}
// The clock belongs to the scene. A paused or replaced scene starts fresh and
// never tallies missed drops; nothing is written to the garden or its RNG.
function frame(memory,s,{t,w,h,view,groundPools=[],editing=false,interactive=false}){
 const out={stains:[],contacts:[],air:[]};
 const staticOnly=s.settings.reducedMotion;
 const hidden=editing||s.weather.kind==='snow';
 const emitters=memory.emitters??=new Map();
 const moved=memory.layout!==s.layoutRevision||memory.device!==s.deviceId||memory.created!==s.createdAt;
 const resumed=t<memory.t||t-memory.t>.75||s.worldTick<memory.tick;
 if(moved||resumed||staticOnly||hidden)emitters.clear();
 const rain=unit(Env.precipitation(s,'rain')),size=.34*w,wind=s.weather.wind;
 const lastRain=s.weather.lastRainEnd,age=s.worldTick-lastRain,rainChanged=memory.lastRain!==lastRain;
 const draining=!hidden&&s.weather.kind!=='rain'&&lastRain>=0&&age>=7&&age<52&&rain<=.12&&wind<50&&!s.environment.storm;
 if(moved||rainChanged||s.worldTick<memory.tick){memory.touched=null;memory.drained=null;}
 const drained=draining?(memory.drained??=new Map()):null;
 Object.assign(memory,{layout:s.layoutRevision,device:s.deviceId,created:s.createdAt,t,tick:s.worldTick,lastRain});
 const touch=interactive&&!hidden&&!staticOnly&&s.weather.kind!=='rain'&&rain<.05&&lastRain>=0&&age>=0&&age<=85&&wind<50&&!s.environment.storm;
 if(!touch||resumed){
  if(memory.touched){memory.touched.drops.clear();memory.touched.reactions.clear();}
 }
 if(touch){
  memory.touched??={used:new Set(),drops:new Map(),reactions:new Map()};
  out.tips=[];
 }
 if(hidden)return out;

 const shades=Objects.patchesOf(s,'shade').filter(p=>(p.film||0)>.025&&
  (!view||p.x+.23>=view.x0&&p.x-.23<=view.x1&&p.y+.075>=view.y0&&p.y-.20<=view.y1));
 if(!shades.length){emitters.clear();return out;}
 const pools=groundPools.concat(s.patches.flatMap(p=>{
  const pool=AfterRain.rainPool(s,p);
  return pool?[pool]:[];
 })).map(pool=>({...Surfaces.rainPoolSize(pool,w),x:pool.point.x*w,y:pool.point.y*h,seed:pool.point.x*7+pool.point.y*3}));
 if(touch)out.ground={s,pools,w,h};
 const visible=new Set();
 for(const p of shades){
  visible.add(p.id);
  const wet=unit(((p.film||0)-.04)/.73);
  const landing=tips.map(tip=>{
   const dx=(tip.x/512-.5)*size,x=p.x*w+(p.flip?-dx:dx);
   const y=p.y*h+size*tip.ground;
   return {x,y,...surface(s,pools,x,y,w,h),wet};
  });
  for(const q of landing)if(q.kind==='soil'&&wet>0)out.stains.push(q);
  let clock=emitters.get(p.id);
  const liveRain=rain>.12,canDrain=draining&&wet>.13;
  if(!staticOnly&&(clock||liveRain||canDrain)){
   const offset=(p.x*.23+p.y*.19)%1;
   clock??={tip:offset<.4?0:1,offset,due:null,flight:null};
   const count=drained?.get(p.id)??0;
   const quiet=canDrain&&count<2+(offset>.31?1:0);
   if(quiet&&clock.due===null)clock.due=t+FORM+1.4+offset*5.5;
   const prior=clock.flight;
   const gap=liveRain?(5.3-2.65*rain)/2:8+offset*5+(1-wet)*5;
   const next=emitter(p,t,wind,w,h,size,clock,gap,liveRain||quiet);
   emitters.set(p.id,clock);
   if(quiet&&next.flight&&next.flight!==prior)drained.set(p.id,count+1);
   if(next.bead&&landing[clock.tip].kind!=='hidden')out.air.push({bead:next.bead,shade:p.id});
   if(next.flight){
    const flight=next.flight;
    flight.end??=landing[flight.tip];
    const end=flight.end,age=t-flight.at;
    if(age<FALL){
     if(end.kind!=='hidden')out.air.push({from:flight.from,end,progress:unit(age/FALL),shade:p.id});
    }else{
     const hit=surface(s,pools,end.x,end.y,w,h);
     if(hit.kind!=='hidden')out.contacts.push({...end,...hit,age:age-FALL});
    }
   }
  }
  if(touch&&wet>.10&&!memory.touched.drops.has(p.id)){
   for(let i=0;i<tips.length;i++){
    const key=p.id+':'+i;
    if(memory.touched.used.has(key)||landing[i].kind==='hidden'||clock?.flight?.tip===i||
       clock?.due!=null&&clock.tip===i&&clock.due-t<=FORM)continue;
    const from=leafTip(p,tips[i],t,wind,w,h,size);
    if(!view||from.x>=view.x0*w&&from.x<=view.x1*w&&from.y>=view.y0*h&&from.y<=view.y1*h){
     out.tips.push({key,shade:p.id,from,end:landing[i]});
    }
   }
  }
 }
 for(const id of emitters.keys())if(!visible.has(id))emitters.delete(id);
 return out;
}
function along(a,b,u){return {x:a.x+(b.x-a.x)*u,y:a.y+(b.y-a.y)*u*u};}
function entry(head,a,b){
 const x=(a.x-head.x)/head.rx,y=(a.y-head.y)/head.ry;
 const dx=(b.x-a.x)/head.rx,dy=(b.y-a.y)/head.ry;
 const k=x*x+y*y-1;
 if(k<=0)return 0;
 const d=dx*dx+dy*dy,dot=x*dx+y*dy,gap=dot*dot-d*k;
 if(!d||gap<0)return Infinity;
 const u=(-dot-Math.sqrt(gap))/d;
 return u>=0&&u<=1?u:Infinity;
}
function brush(memory,weatherFrame,people){
 const out={air:[],contacts:[]},state=memory.touched;
 if(!weatherFrame.tips||!state)return out;
 const t=memory.t;
 for(const [id,drop] of state.drops){
  if(drop.hit){
   const age=t-drop.hit.at;
   if(age<.21)out.air.push({burst:drop.hit,progress:age/.21});
   if(age>=IMPACT)state.drops.delete(id);
   continue;
  }
  const age=t-drop.at,u=unit(age/TOUCH_FALL),point=along(drop.from,drop.end,u);
  if(age<TOUCH_FALL+IMPACT){
   if(!drop.landed&&age>=.045){
    let hit=null,first=Infinity;
    for(const p of people){
     if(p.id===drop.by||p.feet<=Math.min(point.y,drop.last.y))continue;
     const v=entry(p,drop.last,point);
     if(v<first){first=v;hit=p;}
    }
    if(hit){
     const x=drop.last.x+(point.x-drop.last.x)*first,y=drop.last.y+(point.y-drop.last.y)*first;
     drop.hit={x,y,at:t};
     state.reactions.set(hit.id,{x,y,at:t});
     out.air.push({burst:drop.hit,progress:0});
     continue;
    }
   }
   if(age<TOUCH_FALL)out.air.push({from:drop.from,end:drop.end,progress:u});
   else{drop.landed=true;out.contacts.push({...drop.end,age:age-TOUCH_FALL});}
   drop.last=point;
  }else state.drops.delete(id);
 }
 for(const tip of weatherFrame.tips){
  const {key,shade,from}=tip,point={x:from.x,y:from.y+2};
  const walker=!state.drops.has(shade)&&people.find(p=>p.walk&&p.feet>point.y&&entry(p,point,point)===0);
  if(!walker){
   if(!state.used.has(key))out.air.push({bead:{...from,progress:.86},shade});
   continue;
  }
  const {s,pools,w,h}=weatherFrame.ground;
  const x=tip.end.x+Math.sign(walker.walk)*w*.012,y=tip.end.y,ground=surface(s,pools,x,y,w,h);
  const end=ground.kind==='hidden'?tip.end:{...tip.end,...ground,x,y};
  state.used.add(key);
  state.drops.set(shade,{at:t,by:walker.id,from:point,end,last:point,hit:null});
  out.air.push({from:point,end,progress:0});
 }
 for(const [id,r] of state.reactions)if(t-r.at>=FLINCH)state.reactions.delete(id);
 return out;
}
function reaction(memory,id,x){
 const hit=memory.touched?.reactions.get(id);
 if(!hit)return null;
 const age=memory.t-hit.at;
 if(age<0||age>=FLINCH)return null;
 const wobble=Math.sin(Math.PI*age/FLINCH)*Math.sin(age*30);
 return {blink:age<.24,tilt:wobble*.19*(hit.x<x?-1:1)};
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
 for(const {bead,from,end,burst,progress:u} of marks){
  c.save();
  if(burst){
   c.fillStyle='rgba(142,174,167,'+(.74*(1-u))+')';
   const rise=Math.sin(Math.PI*u)*3;
   dot(c,burst.x-1-u*4,burst.y-rise,.72,.75);
   dot(c,burst.x+1+u*3,burst.y-rise*.73,.62,.73);
  }else if(bead){
   const k=bead.progress;
   c.fillStyle='rgba(171,196,179,'+(.42+k*.24)+')';
   dot(c,bead.x,bead.y+1.8,1+k*.47,1.1+k*1.57);
  }else{
   const {x,y}=along(from,end,u);
   c.fillStyle='rgba(144,168,158,.88)';dot(c,x,y,1.03,1.65+1.25*u);
   c.fillStyle='rgba(225,231,206,.59)';dot(c,x-.19,y-.49,.43,1.05);
  }
  c.restore();
 }
}
return {frame,brush,reaction,stains,contacts,air};
});
