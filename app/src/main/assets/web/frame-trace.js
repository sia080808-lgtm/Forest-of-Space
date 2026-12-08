(function(root,factory){
 const api=factory();
 if(typeof module==='object')module.exports=api;else root.ForestFrameTrace=api;
})(globalThis,function(){
'use strict';

const DURATION=60000,MAX_ROWS=16000;
const round=ms=>Math.round(ms*10)/10;

function start(now,details){
 const report={type:'forest-frame-trace',schema:1,...details,
  columns:{callbacks:['elapsedMs','gapMs'],draws:['elapsedMs','durationMs'],
   heartbeats:['elapsedMs','gapMs'],ticks:['elapsedMs','computeMs','worker'],
   markers:['elapsedMs','label'],contexts:['elapsedMs','tab','overview','editing','weather','intensity','speed']},
  callbacks:[],draws:[],heartbeats:[],ticks:[],markers:[],contexts:[]};
 let beforeFrame=now,beforeHeartbeat=now,contextKey='',finished=false;
 const add=(rows,time,...values)=>{
  if(!finished&&rows.length<MAX_ROWS)rows.push([round(time-now),...values]);
 };
 return {
  remaining(time){return Math.max(0,DURATION-(time-now));},
  frame(time){add(report.callbacks,time,round(time-beforeFrame));beforeFrame=time;},
  draw(time,duration){add(report.draws,time,round(duration));},
  heartbeat(time){add(report.heartbeats,time,round(time-beforeHeartbeat));beforeHeartbeat=time;},
  tick(time,duration,worker){add(report.ticks,time,round(duration),worker);},
  mark(time,label){add(report.markers,time,label);},
  context(time,...values){
   const key=values.join(':');
   if(key!==contextKey){add(report.contexts,time,...values);contextKey=key;}
  },
  finish(time,reason,android){
   if(finished)return null;
   finished=true;
   return {...report,durationMs:round(time-now),reason,android};
  }
 };
}
return {start};
});
