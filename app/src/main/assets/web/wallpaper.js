/* 1.3.181 설치한 바탕화면이 보일 때만 앱과 하나의 숲을 이어간다.
   미리보기와 아직 시작하지 않은 정원은 메모리에서만 움직인다. 저장 권한은 Android가 정한다.
   - 홈 화면이 보일 때만 그리고(앱과 같은 초당 30장, 절전 모드에서는 15장), 가려지면 멈춘다. 소리는 없다.
   1.3.177 (user: "바탕화면으로 설정할 위치를 맵에서 고를 수 있게 … 줌 정도로도", "줌 인 모션으로 게임으로 들어갈 때
   해당 배경위치로", "응용해서 개선 혹은 재미를 느낄 수 있는 부분은 업데이트 해"):
   - 구도는 앱에서 고른다(읽기만 한다): 친구들이 모인 곳을 따라가기 / 고른 자리 / 한 친구 따라가기, 그리고 크기(가로 폭).
   - 두 손가락을 벌려 앱을 열 때 지금 비추던 자리를 알려 준다(view). 앱은 그 자리에서 열린다.
   - 빈 곳을 톡 치면 먹빛 파장이 번지고 곁에서 쉬던 친구가 돌아본다. 홈 화면을 넘기면 숲이 살짝 따라 움직인다.
   1.3.179 (user: "렉 너무 걸리고 … 인게임 영상 너무 끊김"):
   - 초당 12장으로 묶어 둔 것을 앱과 같은 30장으로 풀었다. 대신 화면 전체를 그리는 만큼 해상도를 조금 낮춘다(배율 1.5,
     '선명하게'를 켜면 앱과 같은 2). 그리는 비용은 픽셀 수를 거의 그대로 따라간다.
   - 1초마다 도는 숲 계산은 다른 실(wallpaper-sim.js)에서 돈다. 그리는 쪽은 결과만 받는다. 워커를 쓸 수 없으면 예전처럼 여기서 돈다. */
(function(){
'use strict';
const F=globalThis.Forest,native=globalThis.RidleyNative;
const FRAME_MS=33,SAVER_MS=66,LIGHT=1.5,SHARP=2,TICK_MS=250,KEY='forest-of-space-v1',VIEW_KEY='forest-wallpaper-view';
const REST_MS=20000;   // 한 구도에 적어도 20초 머문다. 옮길 때는 거리에 따라 5~20초에 걸쳐 천천히 간다
const PINCH_MAX=1.35,DRIFT=.12,TAP_SECONDS=2.6,TAP_REACH=150;
const canvas=document.getElementById('garden');
let state=null,stamp='',visible=true,last=0,acc=0,timer=null,held=false,glide=null,restUntil=0;
let cfg={mode:'auto'},center=null,pinchK=1,drift=0,driftOrigin=null,tapped=null,looping=false,ranAt=0;
let writable=false;
let sim=null,simReady=false,gen=0;
const scene=new ForestScene(canvas,()=>state);
scene.paused=true;
scene.temporaryCamera=true;          // 여기서 움직인 카메라는 앱의 구도로 남기지 않는다
delete scene.initialCamera;scene.camera.reset();   // 앱에서 보던 구도가 아니라, 바탕화면용으로 고른 구도를 쓴다
scene.frameGap=FRAME_MS;
scene.presentSunlight=()=>{};        // 구경만 하는 숲이라 햇볕을 얻는 연출은 보이지 않는다(여기서는 쌓이지 않으니까)
scene.dialogueEnabled=()=>visible&&!!state;
if(globalThis.ForestStreamPreview)scene.streamPreview=new ForestStreamPreview(scene,{
 checkPath:()=>null,savePath:()=>false,openPresets:()=>{},savePlacement:()=>false,checkPlacement:()=>null,storePlacement:()=>false});

function readStamp(){try{return native?.stamp?String(native.stamp()):'';}catch{return '';}}
function readSave(){
 let raw='';
 try{raw=native?native.read():(localStorage.getItem(KEY)||'');}catch{return null;}
 if(!raw)return null;
 try{
  const parsed=JSON.parse(raw);
  if(!parsed||parsed.storageError)return null;
  // Let the app archive and migrate old formats before the wallpaper may write them.
  const current=parsed.app==='ForestOfSpace'&&parsed.rules===F.RULES&&parsed.mode==='game';
  const next=F.migrate(parsed);
  for(const p of next.individuals)if(p.mounted)p.mounted=false;
  if(next.mode==='landscape')next.mode='game';
  if(!next.started)return null;
  if(!next.offline)F.pause(next,next.savedAt);
  F.resume(next);
  F.Recruitment.close(next);
  F.valid(next);
  for(const p of next.individuals)delete p.motion;
  writable=current&&stamp.startsWith('live:');
  return next;
 }catch{return null;}
}
// 아직 시작하지 않은 숲(또는 읽을 수 없는 기록)에서는 첫 정원을 보여 준다. 이것도 메모리에만 있다.
function firstGarden(){const s=F.firstGarden(Date.now(),{starterVisit:false});s.started=true;if(s.offline)F.resume(s);return s;}
function load(force){
 const now=readStamp();
 if(!force&&state&&now===stamp)return;
 writable=false;
 stamp=now;
 let next=readSave();
 if(!next&&!state){try{next=firstGarden();}catch{next=null;}}
 if(!next){stamp='';return;}
 state=next;
 scene.tick=null;scene.display={};scene.silentTick=state.worldTick;
 last=performance.now();acc=0;restUntil=0;
 gen++;pushState();
}

/* 구도 설정은 앱이 적어 둔 것을 읽기만 한다. 값이 이상하면 친구들을 따라가는 기본 구도로 본다. */
function readView(){
 let raw='';
 try{raw=native?(native.view?String(native.view()||''):''):(localStorage.getItem(VIEW_KEY)||'');}catch{}
 let v=null;try{v=raw?JSON.parse(raw):null;}catch{}
 const out={mode:'auto'};
 if(v&&typeof v==='object'){
  if(Number.isFinite(v.span)&&v.span>.05&&v.span<20)out.span=v.span;
  if(v.mode==='spot'&&Number.isFinite(v.cx)&&Number.isFinite(v.cy)){out.mode='spot';out.cx=v.cx;out.cy=v.cy;}
  else if(v.mode==='friend'&&typeof v.friend==='string'&&v.friend&&v.friend.length<80){out.mode='friend';out.friend=v.friend;}
  if(v.sharp===true)out.sharp=true;
 }
 return out;
}
const reduced=()=>!!state?.settings?.reducedMotion;
// 화면에 올리는 구도 = 바탕 자리(center) + 홈 화면 넘김(drift) + 벌리는 손가락(pinchK). 크기는 가로 폭으로 맞춘다.
function apply(){
 const cam=scene.camera;if(!center)return;
 if(cfg.span)cam.setSpan(cfg.span/pinchK);else{cam.z=cam.normalZoom*pinchK;cam.clamp();}
 cam.cx=center.x+(reduced()?0:drift)*cam.span*pinchK;cam.cy=center.y;cam.clamp();scene.cameraChanged();
}
// 따라가기로 고른 친구. 정원에 없으면(보관·떠남) 친구들이 모인 곳을 따라가는 기본 구도로 돌아간다.
function followed(){
 if(cfg.mode!=='friend'||!state)return null;
 const p=state.individuals.find(q=>q.id===cfg.friend&&q.active!==false&&Number.isFinite(q.x)&&Number.isFinite(q.y));
 if(!p)return null;
 const d=scene.display?.[p.id];
 return d&&Number.isFinite(d.x)&&Number.isFinite(d.y)?d:p;
}

/* 친구들을 따라가는 구도: 고정된 카메라는 친구들이 다른 땅에 가 있으면 빈 정원만 비춘다. 그래서 친구가 가장 많이 모인 곳을
   찾아 천천히 옮겨 간다. 지금 구도에 그만큼의 친구가 있으면 움직이지 않는다. 한 번 옮기면 한동안 머문다. */
function friendPoints(){return state.individuals.filter(p=>p.active!==false&&Number.isFinite(p.x)&&Number.isFinite(p.y)).map(p=>({x:p.x,y:p.y}));}
function viewHalf(){const cam=scene.camera;return {hx:cam.vw/(2*cam.width*cam.scale)*.8,hy:cam.visibleHeight/(2*cam.height*cam.scale)*.8};}
function inView(points,c,h){return points.filter(p=>Math.abs(p.x-c.x)<h.hx&&Math.abs(p.y-c.y)<h.hy);}
function bestView(points,h,from){
 let best=null;
 for(const p of points){
  const near=inView(points,p,h);
  const c={x:near.reduce((t,q)=>t+q.x,0)/near.length,y:near.reduce((t,q)=>t+q.y,0)/near.length};
  const n=inView(points,c,h).length,d=Math.hypot(c.x-from.x,c.y-from.y);
  if(!best||n>best.n||n===best.n&&d<best.d)best={...c,n,d};
 }
 return best;
}
function aim(instant){
 if(!state||held||!scene.ready)return;
 center??={x:scene.camera.cx,y:scene.camera.cy};
 if(cfg.mode==='spot'){glide=null;center={x:cfg.cx,y:cfg.cy};if(instant)apply();return;}
 const f=followed();
 if(f){glide=null;if(instant){center={x:f.x,y:f.y};apply();}return;}   // 따라가는 걸음은 run이 맡는다
 if(glide)return;
 const now=performance.now();
 if(!instant&&now<restUntil)return;
 const points=friendPoints();if(!points.length){if(instant)apply();return;}
 const h=viewHalf(),from={...center},here=inView(points,from,h).length,best=bestView(points,h,from);
 if(!best||here>0&&best.n<here+2||best.d<.02){restUntil=now+REST_MS/4;if(instant)apply();return;}   // 곁에 친구가 있으면 훨씬 많이 모인 곳이 아닌 한 머문다
 if(instant||reduced()){center={x:best.x,y:best.y};apply();restUntil=now+REST_MS;return;}
 glide={from,to:{x:best.x,y:best.y},at:now,ms:Math.max(5000,Math.min(20000,5000+9000*best.d))};
}
// 구도가 움직이는 동안의 걸음(옮겨 가기, 친구 따라가기). 그리는 박자에 맞춰 돈다.
function run(t){
 if(!visible||!state){looping=false;return;}
 requestAnimationFrame(run);
 if(t-ranAt<(scene.frameGap||FRAME_MS)-12)return;ranAt=t;
 if(held||!center||!scene.ready)return;
 if(glide){
  const k=Math.min(1,(t-glide.at)/glide.ms),e=k<.5?2*k*k:1-Math.pow(-2*k+2,2)/2;
  center={x:glide.from.x+(glide.to.x-glide.from.x)*e,y:glide.from.y+(glide.to.y-glide.from.y)*e};apply();
  if(k>=1){glide=null;restUntil=performance.now()+REST_MS;}
  return;
 }
 const f=followed();
 if(f){
  const dx=f.x-center.x,dy=f.y-center.y;
  if(Math.abs(dx)+Math.abs(dy)>.0004){center={x:center.x+dx*.08,y:center.y+dy*.08};apply();}
 }
}
/* 숲 계산은 워커에서 돈다. 그리는 실이 1초마다 계산 때문에 멈칫하지 않게 하려는 것이다. 워커는 넘겨받은 기록을 흘리고
   한 틱이 끝날 때마다 결과를 돌려준다. 워커를 쓸 수 없거나 도중에 탈이 나면 아래 step이 예전처럼 이 실에서 돈다. */
function pushState(){if(simReady&&state){try{sim.postMessage({t:'state',state,gen,writable});}catch{stopSim();}}}
function stopSim(){
 try{sim?.terminate();}catch{}
 sim=null;simReady=false;
 if(visible&&!timer){last=performance.now();acc=0;timer=setInterval(step,TICK_MS);}
}
function startSim(){
 if(sim||typeof Worker!=='function'||typeof document==='undefined')return;
 try{
  const list=[...document.scripts].map(s=>s.getAttribute('src')).filter(Boolean),end=list.indexOf('engine.js');
  if(end<0)return;
  sim=new Worker('wallpaper-sim.js');
  sim.onmessage=e=>{
   const m=e.data||{};
   if(m.t==='ready'){simReady=true;if(timer){clearInterval(timer);timer=null;}pushState();if(simReady)sim.postMessage({t:'show',on:visible});}
   else if(m.t==='state'&&m.gen===gen&&visible&&m.state){accept(m.state,m.text);aim(false);}
   else if(m.t==='fail'&&m.gen===gen)load(true);
   else if(m.t==='broken')stopSim();
  };
  sim.onerror=()=>stopSim();
  sim.postMessage({t:'boot',scripts:list.slice(0,end+1)});
 }catch{sim=null;simReady=false;}
}
function quality(){
 const cap=cfg.sharp?SHARP:LIGHT;
 if(scene.pixelCap===cap)return;
 scene.pixelCap=cap;scene.resizeBacking?.();scene.cameraChanged?.();
}
// Never promote a preview, a fallback garden or a result computed before an app handoff.
function accept(next,text){
 if(!visible||!state||next.worldTick<=state.worldTick)return;
 if(stamp.startsWith('busy:')){
  if(readStamp()!==stamp)load(true);
  return;
 }
 if(writable){
  try{
   if(!text){
    F.valid(next);
    next.savedAt=Math.max(next.savedAt,Date.now());
    text=JSON.stringify(next);
   }
   if(!native.publish(stamp,text)){load(true);return;}
  }catch{load(true);return;}
 }
 state=next;
}
function step(){
 if(!visible||!state||simReady)return;
 const now=performance.now(),elapsed=(now-last)/1000;last=now;
 if(elapsed>5){acc=0;return;}        // 오래 가려졌다 돌아오면 따라잡지 않는다
 acc=Math.min(3,acc+elapsed);
 let n=0;
 let next=state;
 while(acc>=1&&n<2){
  acc--;n++;
  try{next=F.Space.copyForTick(next,F.copyForTick(next));F.step(next,{visible:false,shelterCarry:true});}
  catch{load(true);return;}
 }
 if(n)accept(next);
 aim(false);
}
function show(on,saver){
 visible=!!on;
 if(timer){clearInterval(timer);timer=null;}
 held=false;pinchK=1;
 scene.frameGap=saver?SAVER_MS:FRAME_MS;      // 절전 모드에서는 절반만 그린다
 if(visible){
  load(false);last=performance.now();acc=0;if(!simReady)timer=setInterval(step,TICK_MS);
  // 앱에서 구도를 바꿨으면 홈 화면으로 돌아오는 이때 따라 바꾼다
  const next=readView();
  if(JSON.stringify(next)!==JSON.stringify(cfg)){cfg=next;glide=null;restUntil=0;}
  quality();
  if(scene.ready){aim(true);apply();}
  if(!looping){looping=true;requestAnimationFrame(run);}
 }
 if(simReady){try{sim.postMessage({t:'show',on:visible});}catch{stopSim();}}
 scene.paused=!visible||!state||!scene.ready;
}
// 두 손가락을 벌리는 동안 숲으로 살짝 다가간다. 손을 떼면 원래 구도로 돌아온다.
function pinch(k){
 if(!Number.isFinite(k)||!center)return;
 held=true;pinchK=Math.max(1,Math.min(PINCH_MAX,k));apply();
}
function pinchEnd(){if(!held&&pinchK===1)return;held=false;pinchK=1;apply();}
// 앱을 열 때 넘겨주는 지금 구도: 화면 가운데와, 벌리기 전의 가로 폭, 벌린 정도.
function view(){
 const cam=scene.camera;if(!scene.ready||!center)return null;
 return {cx:+cam.cx.toFixed(4),cy:+cam.cy.toFixed(4),span:+(cam.span*pinchK).toFixed(4),k:+pinchK.toFixed(2)};
}
// 홈 화면을 옆으로 넘기면 숲이 살짝 따라 움직인다. 처음 알려 온 쪽을 기준으로 삼아, 고른 자리는 그 화면에서 그대로 보인다.
function driftTo(x,stepX){
 if(!Number.isFinite(x)||!(stepX>0&&stepX<1))return;   // 한 장짜리 홈 화면이나, 넘김을 알리지 않는 런처
 driftOrigin??=x;
 const d=Math.max(-1,Math.min(1,x-driftOrigin))*DRIFT;
 if(Math.abs(d-drift)<.0005)return;
 drift=d;if(!held&&scene.ready&&visible)apply();
}
// 빈 곳을 톡 치면 그 자리에 먹빛 파장이 번지고, 곁에서 쉬던 친구가 그쪽을 돌아본다(숲은 바뀌지 않는다).
function tap(px,py){
 if(!state||!scene.ready||!visible||held)return;
 const point=scene.camera.world(px,py);
 if(!Number.isFinite(point.x)||!Number.isFinite(point.y))return;
 scene.destinationMark={point};
 tapped=reduced()?null:{point,at:performance.now()};
}
scene.extraLook=(p,pos)=>{
 if(!tapped)return null;
 const age=(performance.now()-tapped.at)/1000;
 if(age>=TAP_SECONDS){tapped=null;return null;}
 const d=Math.hypot((pos.x-tapped.point.x)*360,(pos.y-tapped.point.y)*576);
 if(d>TAP_REACH||d<8)return null;
 return {kind:'tap',side:Math.sign(tapped.point.x-pos.x)||1,amount:.5*Math.min(1,age/.3)*Math.min(1,(TAP_SECONDS-age)/.6)};
};
globalThis.ForestWallpaper={show,pinch,pinchEnd,view,drift:driftTo,tap,aim,reload:()=>load(true),scene,state:()=>state,config:()=>cfg,threaded:()=>simReady};
load(true);cfg=readView();quality();startSim();
scene.load().then(()=>{try{scene.syncWorld();}catch{}center={x:scene.camera.cx,y:scene.camera.cy};show(visible);},()=>{});
})();
