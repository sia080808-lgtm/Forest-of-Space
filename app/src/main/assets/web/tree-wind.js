(function(root,factory){
 const api=factory();
 if(typeof module==='object')module.exports=api;else root.ForestTreeWind=api;
})(globalThis,function(){
'use strict';
const FPS=12,MAX_BYTES=42*1024*1024,WAVE_PERIOD=5.7,FRONT_SPEED=700;
const BREEZE={fps:FPS,count:4*FPS,start:4.0};
const GUST={fps:FPS,count:Math.ceil(4.2*FPS),start:3.95};
const wrap=(n,period)=>(n%period+period)%period;
function band(wind){
 if(wind<7)return 0;
 if(wind<28)return 15;
 if(wind<48)return 40;
 return wind<64?55:70;
}
function windFrame(phase,strength,bearing,x,y){
 const dx=-Math.cos(bearing),dy=-Math.sin(bearing);
 const direction=(Math.abs(dx)<.12?dy:dx)<0?-1:1;
 const t=phase-(x*dx+y*dy)/FRONT_SPEED;
 if(strength<55)return {direction,index:Math.floor(wrap(t,4)*FPS)};
 const cycle=wrap(t,WAVE_PERIOD),index=Math.floor(cycle*FPS);
 return {direction,index:index<GUST.count?index:-1};
}
function create(){
 let worker=null,active=null,disabled=false,bytes=0;
 const ready=new Map(),pending=new Map(),failed=new Set();
 const available=()=>typeof Worker==='function'&&typeof createImageBitmap==='function';
 function stop(){
  disabled=true;active=null;pending.clear();
  if(worker)worker.terminate();
  worker=null;
  for(const {bitmap} of ready.values())bitmap.close();
  ready.clear();bytes=0;
 }
 function accept({data}){
  if(data.key!==active?.key){data.bitmap?.close();return;}
  const {key}=active;active=null;
  if(data.failed)failed.add(key);
  else{
   const size=data.bitmap.width*data.bitmap.height*4;
   while(bytes+size>MAX_BYTES&&ready.size){
    const [old,entry]=ready.entries().next().value;
    ready.delete(old);bytes-=entry.size;entry.bitmap.close();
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
   const {type,cell,strength,direction}=job;
   try{worker.postMessage({key,type,cell,strength,direction,asset,...(strength<55?BREEZE:GUST)},[asset]);}
   catch{asset.close();stop();}
  }).catch(stop);
 }
 function request(key,atlas,type,cell,strength,direction){
  if(failed.has(key)||active?.key===key)return;
  const queued=pending.get(key),touched=performance.now();
  if(queued)queued.touched=touched;
  else pending.set(key,{key,atlas,type,cell,strength,direction,touched});
  fill();
 }
 function draw(c,atlas,{type,cell,wind,bearing,phase,x,y,width,height,anchor,facing}){
  const strength=band(wind);
  if(disabled||!strength||!available())return false;
  const {direction,index}=windFrame(phase,strength,bearing,x,y);
  const side=direction*facing,key=type+':'+cell+':'+strength+':'+side;
  const entry=ready.get(key);
  if(!entry){request(key,atlas,type,cell,strength,side);return false;}
  ready.delete(key);ready.set(key,entry);
  if(index<0)return false;
  const {bitmap,tileW,tileH,cols,sourceW,sourceH,padX,padY}=entry;
  const overX=width*padX/sourceW,overY=height*padY/sourceH;
  c.drawImage(bitmap,(index%cols)*tileW,Math.floor(index/cols)*tileH,tileW,tileH,
   -anchor*width-overX,-height-overY,width+2*overX,height+2*overY);
  return true;
 }
 return {draw};
}
return {create,band,windFrame};
});
