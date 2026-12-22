/* 1.3.175 바탕화면: 구경만 하는 숲.
   홈 화면 뒤에서 숲을 보여 주기만 한다. 저장은 읽기만 하고, 숲은 이 화면의 메모리 안에서만 흐른다.
   - 쓰는 길이 없다: 저장 파일, 오늘의 숲, 사진, 카메라 위치 어느 것도 건드리지 않는다.
   - 앱이 새로 저장하면(저장 시각이 바뀌면) 그 기록에서 다시 시작한다. 그래서 여기서 흐른 시간은 숲에 남지 않는다.
   - 홈 화면이 보일 때만 그리고(초당 12장쯤), 가려지면 멈춘다. 소리는 없다. */
(function(){
'use strict';
const F=globalThis.Forest,native=globalThis.RidleyNative;
const FRAME_MS=80,TICK_MS=250,KEY='forest-of-space-v1';
const REST_MS=20000;   // 한 구도에 적어도 20초 머문다. 옮길 때는 거리에 따라 5~20초에 걸쳐 천천히 간다
const canvas=document.getElementById('garden');
let state=null,stamp='',visible=true,last=0,acc=0,timer=null,held=null,glide=null,restUntil=0;
const scene=new ForestScene(canvas,()=>state);
scene.paused=true;
scene.temporaryCamera=true;          // 여기서 움직인 카메라는 앱의 구도로 남기지 않는다
delete scene.initialCamera;scene.camera.reset();   // 구도는 친구들이 있는 곳을 따라 스스로 잡는다(기본 배율)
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
  const next=F.migrate(parsed);
  for(const p of next.individuals)if(p.mounted)p.mounted=false;
  if(next.mode==='landscape')next.mode='game';
  if(!next.started)return null;
  if(!next.offline)F.pause(next,next.savedAt);
  F.resume(next);
  F.Recruitment.close(next);
  F.valid(next);
  for(const p of next.individuals)delete p.motion;
  return next;
 }catch{return null;}
}
// 아직 시작하지 않은 숲(또는 읽을 수 없는 기록)에서는 첫 정원을 보여 준다. 이것도 메모리에만 있다.
function firstGarden(){const s=F.firstGarden(Date.now(),{starterVisit:false});s.started=true;if(s.offline)F.resume(s);return s;}
function load(force){
 const now=readStamp();
 if(!force&&state&&now===stamp)return;
 let next=readSave();
 if(!next&&!state){try{next=firstGarden();}catch{next=null;}}
 if(!next)return;                    // 읽는 순간 앱이 쓰는 중이었으면 지금 숲을 그대로 두고 다음에 다시 읽는다
 stamp=now;state=next;
 scene.tick=null;scene.display={};scene.silentTick=state.worldTick;
 last=performance.now();acc=0;restUntil=0;
}

/* 구도: 고정된 카메라는 친구들이 다른 땅에 가 있으면 빈 정원만 비춘다. 그래서 친구가 가장 많이 모인 곳을 찾아
   천천히 옮겨 간다. 지금 구도에 그만큼의 친구가 있으면 움직이지 않는다. 한 번 옮기면 한동안 머문다. */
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
function place(x,y){const cam=scene.camera;cam.cx=x;cam.cy=y;cam.clamp();scene.cameraChanged();}
function glideStep(t){
 if(!glide)return;
 if(!visible||held){glide=null;return;}
 const k=Math.min(1,(t-glide.at)/glide.ms),e=k<.5?2*k*k:1-Math.pow(-2*k+2,2)/2;
 place(glide.from.x+(glide.to.x-glide.from.x)*e,glide.from.y+(glide.to.y-glide.from.y)*e);
 if(k<1)requestAnimationFrame(glideStep);else{glide=null;restUntil=performance.now()+REST_MS;}
}
function aim(instant){
 if(!state||held||glide||!scene.ready)return;
 const cam=scene.camera,now=performance.now();
 if(!instant&&now<restUntil)return;
 const points=friendPoints();if(!points.length)return;
 const h=viewHalf(),from={x:cam.cx,y:cam.cy},here=inView(points,from,h).length,best=bestView(points,h,from);
 if(!best||here>0&&best.n<here+2||best.d<.02){restUntil=now+REST_MS/4;return;}   // 곁에 친구가 있으면 훨씬 많이 모인 곳이 아닌 한 머문다
 if(instant||state.settings?.reducedMotion){place(best.x,best.y);restUntil=now+REST_MS;return;}
 glide={from,to:{x:best.x,y:best.y},at:now,ms:Math.max(5000,Math.min(20000,5000+9000*best.d))};requestAnimationFrame(glideStep);
}
function step(){
 if(!visible||!state)return;
 const now=performance.now(),elapsed=(now-last)/1000;last=now;
 if(elapsed>5){acc=0;return;}        // 오래 가려졌다 돌아오면 따라잡지 않는다
 acc=Math.min(3,acc+elapsed);
 let n=0;
 while(acc>=1&&n<2){
  acc--;n++;
  try{const next=F.Space.copyForTick(state,F.copyForTick(state));F.step(next,{visible:true,shelterCarry:true});state=next;}
  catch{load(true);return;}
 }
 aim(false);
}
function show(on){
 visible=!!on;
 if(timer){clearInterval(timer);timer=null;}
 if(visible){load(false);last=performance.now();acc=0;timer=setInterval(step,TICK_MS);}
 scene.paused=!visible||!state||!scene.ready;
}
// 두 손가락을 벌리는 동안 숲으로 살짝 다가간다. 손을 떼면 원래 구도로 돌아온다.
function pinch(k){
 const cam=scene.camera;if(!cam||!Number.isFinite(k))return;
 held??={z:cam.z,cx:cam.cx,cy:cam.cy,overview:!!cam.overview};
 if(held.overview)return;
 cam.z=held.z*Math.max(1,Math.min(1.35,k));cam.cx=held.cx;cam.cy=held.cy;cam.clamp();scene.cameraChanged();
}
function pinchEnd(){
 const cam=scene.camera;if(!held||!cam){held=null;return;}
 if(!held.overview){cam.z=held.z;cam.cx=held.cx;cam.cy=held.cy;cam.clamp();scene.cameraChanged();}
 held=null;
}
globalThis.ForestWallpaper={show,pinch,pinchEnd,aim,reload:()=>load(true),scene,state:()=>state};
load(true);
scene.load().then(()=>{try{scene.syncWorld();}catch{}show(visible);aim(true);},()=>{});
})();
