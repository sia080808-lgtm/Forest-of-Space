/* 1.3.179 바탕화면의 숲 계산(워커).
   그리는 실은 1초마다 한 틱을 계산하느라 멈칫했다. 그 계산만 이리로 옮긴다. 여기서도 숲은 메모리 안에서만 흐른다:
   저장을 읽지도 쓰지도 않고, 바탕화면 페이지가 넘겨준 기록을 흘려서 한 틱이 끝날 때마다 돌려줄 뿐이다.
   엔진 스크립트 목록은 바탕화면 페이지가 자기 것(engine.js까지)을 그대로 알려 준다. 목록을 따로 두지 않는다. */
'use strict';
const TICK_MS=250;
let writable=false,F=null,state=null,gen=0,visible=false,last=0,acc=0,timer=null;
function step(){
 if(!visible||!state||!F)return;
 const now=performance.now(),elapsed=(now-last)/1000;last=now;
 if(elapsed>5){acc=0;return;}        // 오래 가려졌다 돌아오면 따라잡지 않는다
 acc=Math.min(3,acc+elapsed);
 let n=0;
 while(acc>=1&&n<2){
  acc--;n++;
  try{const next=F.Space.copyForTick(state,F.copyForTick(state));F.stepWallpaper(next,writable);state=next;}
  catch{state=null;postMessage({t:'fail',gen});return;}   // 바탕화면 페이지가 기록을 다시 읽어 넘겨준다
 }
 if(n){
  try{
   let text;
   if(writable){
    // 1.3.198: a second that does not pass the record check is still shown; it is only not handed on (hold).
    let sound=true;
    try{F.valid(state);}catch{sound=false;}
    if(sound){state.savedAt=Math.max(state.savedAt,Date.now());text=JSON.stringify(state);}
   }
   // The live page also needs the JSON for Android. Send it once, without a second deep clone.
   const frame=text?{t:'state',gen,text}:{t:'state',gen,state,...(writable?{hold:true}:{})};
   // The puddle scene lives in a WeakMap, not in the save or structured clone.
   const rain=self.ForestAfterRain?.live(state);
   if(rain)frame.rain={...rain,pet:rain.pet.id,companion:rain.companion?.id??null};
   postMessage(frame);
  }catch{state=null;postMessage({t:'broken'});}
 }
}
function show(on){
 visible=!!on;
 if(timer){clearInterval(timer);timer=null;}
 if(visible){last=performance.now();acc=0;timer=setInterval(step,TICK_MS);}
}
self.onmessage=e=>{
 const m=e.data||{};
 if(m.t==='boot'){
  try{
   const list=Array.isArray(m.scripts)?m.scripts.filter(s=>typeof s==='string'&&/^[a-z0-9-]+\.js$/.test(s)):[];
   self.ForestWallpaperWorker=true;
   importScripts(...list);
   F=self.Forest;
   if(!F?.step||!F.Space?.copyForTick||!F.copyForTick)throw Error('engine');
   postMessage({t:'ready'});
  }catch{postMessage({t:'broken'});}
 }else if(m.t==='state'){writable=!!m.writable;state=m.state||null;gen=m.gen|0;last=performance.now();acc=0;}
 else if(m.t==='show')show(m.on);
};
