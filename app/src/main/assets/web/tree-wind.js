(function(root,factory){
 const api=factory(typeof module==='object'?require('./tree-wind-lean'):root.ForestTreeWindLean);
 if(typeof module==='object')module.exports=api;else root.ForestTreeWind=api;
})(globalThis,function(Lean){
'use strict';
const FPS=12,PERIOD=4,MAX_BYTES=80*1024*1024,FRONT_SPEED=700,LIGHT_WIND_BAND=15;
const COMPACT_WIDTH={willow:144,zelkova:224,cherry:160};
const CYCLE={fps:FPS,count:PERIOD*FPS,start:4};
const wrap=(n,period)=>(n%period+period)%period;
function band(wind){
 if(wind<7)return 0;
 if(wind<28)return LIGHT_WIND_BAND;
 if(wind<48)return 40;
 return wind<64?55:70;
}
function windPhase(phase,bearing,x,y){
 const dx=-Math.cos(bearing),dy=-Math.sin(bearing);
 return {direction:(Math.abs(dx)<.12?dy:dx)<0?-1:1,t:phase-(x*dx+y*dy)/FRONT_SPEED};
}
function windFrame(phase,bearing,x,y){
 const {direction,t}=windPhase(phase,bearing,x,y);
 return {direction,index:Math.floor(wrap(t,PERIOD)*FPS)};
}
function frameSpec(){return CYCLE;}
function breezeShear({wind,bearing,phase,x,y,facing}){
 const {direction,t}=windPhase(phase,bearing,x,y);
 // A small full-crown motion remains visible in overview while the base stays fixed.
 const amplitude=.033+.014*Math.min(1,(wind-7)/33);
 return -direction*facing*amplitude*Math.sin((t-.23)*2*Math.PI/PERIOD);
}
function growingTip({wind,bearing,phase,x,y,height,facing,stage,seed}){
 if(wind<=5)return 0;
 const {direction,t}=windPhase(phase,bearing,x,y);
 const strength=Math.min(1,(wind-5)/68);
 const swing=Math.sin(t*1.53+seed*.47)*.62+Math.sin(t*2.73+seed*.81)*.23+.15;
 return direction*facing*height*(stage===0?.11:.081)*strength*swing;
}
function rock(time,lag,returnGain){
 const bend=Math.sin((time-CYCLE.start-.15-lag)*2*Math.PI/PERIOD);
 // The return can be softer while its speed still joins the next bend at the center.
 return bend/(1+(1/returnGain-1)*Math.max(0,-bend));
}
function distantShear({type,cell,wind,bearing,phase,x,y,facing,width,height}){
 const strength=band(wind);
 if(!strength||!height)return 0;
 const {direction,t}=windPhase(phase,bearing,x,y);
 const samples=Lean?.[type]?.[cell]?.[strength]?.[direction*facing<0?0:1];
 if(!samples)return 0;
 const cycle=wrap(t,PERIOD)*FPS;
 const step=Math.floor(cycle);
 const next=samples[(step+1)%CYCLE.count];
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
   try{worker.postMessage({key,type,cell,strength,direction,maxWidth,asset,...frameSpec()},[asset]);}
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
 function draw(c,atlas,{type,cell,stage='main',wind,bearing,phase,x,y,width,height,anchor,facing,compact,prepare=true,nativeOnly=false}){
  const strength=band(wind);
  if(disabled||strength<=LIGHT_WIND_BAND||!available())return false;
  const {direction,index}=windFrame(phase,bearing,x,y);
  const side=direction*facing,profile=type+':'+cell+':'+strength+':'+side+(stage==='main'?'':':'+stage);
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
  const {frames,sourceW,sourceH}=entry;
  const {bitmap,left,top}=frames[index];
  const scaleX=width/sourceW,scaleY=height/sourceH;
  c.drawImage(bitmap,-anchor*width+left*scaleX,-height+top*scaleY,
   bitmap.width*scaleX,bitmap.height*scaleY);
  return true;
 }
 return {draw};
}
return {create,band,windPhase,windFrame,frameSpec,rock,breezeShear,growingTip,distantShear};
});
