(function(root,factory){
 const api=factory(typeof module==='object'?require('./tree-wind-lean'):root.ForestTreeWindLean);
 if(typeof module==='object')module.exports=api;else root.ForestTreeWind=api;
})(globalThis,function(Lean){
'use strict';
const FPS=12,MAX_BYTES=80*1024*1024,WAVE_PERIOD=5.7,FRONT_SPEED=700;
const COMPACT_WIDTH={willow:144,zelkova:224,cherry:160};
const BREEZE={fps:FPS,count:4*FPS,start:4.0};
const GUST={fps:FPS,count:Math.ceil(4.2*FPS),start:3.95};
const wrap=(n,period)=>(n%period+period)%period;
function band(wind){
 if(wind<7)return 0;
 if(wind<28)return 15;
 if(wind<48)return 40;
 return wind<64?55:70;
}
function windPhase(phase,bearing,x,y){
 const dx=-Math.cos(bearing),dy=-Math.sin(bearing);
 return {direction:(Math.abs(dx)<.12?dy:dx)<0?-1:1,t:phase-(x*dx+y*dy)/FRONT_SPEED};
}
function windFrame(phase,strength,bearing,x,y){
 const {direction,t}=windPhase(phase,bearing,x,y);
 if(strength<55)return {direction,index:Math.floor(wrap(t,4)*FPS)};
 const cycle=wrap(t,WAVE_PERIOD),index=Math.floor(cycle*FPS);
 return {direction,index:index<GUST.count?index:-1};
}
function frameSpec(strength){return strength<55?BREEZE:GUST;}
function distantShear({type,cell,wind,bearing,phase,x,y,facing,width,height}){
 const strength=band(wind);
 if(!strength||!height)return 0;
 const {direction,t}=windPhase(phase,bearing,x,y);
 const samples=Lean?.[type]?.[cell]?.[strength]?.[direction*facing<0?0:1];
 if(!samples)return 0;
 const cycle=wrap(t,strength<55?4:WAVE_PERIOD)*FPS;
 const step=Math.floor(cycle);
 if(step>=samples.length)return 0;
 const next=samples[step+1]??(strength<55?samples[0]:0);
 const value=samples[step]+(next-samples[step])*(cycle-step);
 return value*width/(height*4096);
}
function create(){
 let worker=null,active=null,disabled=false,bytes=0;
 const ready=new Map(),pending=new Map(),failed=new Set();
 const close=entry=>entry.frames?.forEach(({bitmap})=>bitmap.close());
 const available=()=>typeof Worker==='function'&&typeof createImageBitmap==='function';
 function stop(){
  disabled=true;active=null;pending.clear();
  if(worker)worker.terminate();
  worker=null;
  for(const entry of ready.values())close(entry);
  ready.clear();bytes=0;
 }
 function accept({data}){
  if(data.key!==active?.key){close(data);return;}
  const {key}=active;active=null;
  if(data.failed)failed.add(key);
  else{
   const size=data.frames.reduce((sum,{bitmap})=>sum+bitmap.width*bitmap.height*4,0);
   while(bytes+size>MAX_BYTES&&ready.size){
    const [old,entry]=ready.entries().next().value;
    ready.delete(old);bytes-=entry.size;close(entry);
   }
   ready.set(key,{...data,size});bytes+=size;
  }
  fill();
 }
 function fill(){
  if(active||disabled)return;
  const now=performance.now();
  for(const [key,job] of pending)if(now-job.touched>500)pending.delete(key);
  const next=pending.entries().next().value;
  if(!next)return;
  const [key,job]=next;
  pending.delete(key);active=job;
  if(!worker){
   try{worker=new Worker('tree-wind-worker.js');}
   catch{stop();return;}
   worker.onmessage=accept;worker.onerror=stop;
  }
  createImageBitmap(job.atlas).then(asset=>{
   if(!worker||active!==job){asset.close();return;}
   const {type,cell,strength,direction,maxWidth}=job;
   try{worker.postMessage({key,type,cell,strength,direction,maxWidth,asset,...frameSpec(strength)},[asset]);}
   catch{asset.close();stop();}
  }).catch(stop);
 }
 function request(key,atlas,type,cell,strength,direction,maxWidth){
  if(failed.has(key)||active?.key===key)return;
  const queued=pending.get(key),touched=performance.now();
  if(queued)queued.touched=touched;
  else pending.set(key,{key,atlas,type,cell,strength,direction,maxWidth,touched});
  fill();
 }
 function draw(c,atlas,{type,cell,wind,bearing,phase,x,y,width,height,anchor,facing,compact,prepare=true,nativeOnly=false}){
  const strength=band(wind);
  if(disabled||!strength||!available())return false;
  const {direction,index}=windFrame(phase,strength,bearing,x,y);
  const side=direction*facing,profile=type+':'+cell+':'+strength+':'+side;
  const small=profile+':compact';
  let key=compact?small:profile;
  if(!ready.has(key)){
   if(prepare)request(key,atlas,type,cell,strength,side,compact?COMPACT_WIDTH[type]:undefined);
   if(nativeOnly)return false;
   // Keep the same pose at the other resolution while the worker prepares this one.
   key=compact?profile:small;
  }
  const entry=ready.get(key);
  if(!entry)return false;
  ready.delete(key);ready.set(key,entry);
  if(index<0)return false;
  const {frames,sourceW,sourceH}=entry;
  const {bitmap,left,top}=frames[index];
  const scaleX=width/sourceW,scaleY=height/sourceH;
  c.drawImage(bitmap,-anchor*width+left*scaleX,-height+top*scaleY,
   bitmap.width*scaleX,bitmap.height*scaleY);
  return true;
 }
 return {draw};
}
return {create,band,windFrame,frameSpec,distantShear};
});
