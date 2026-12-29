const {test}=require('node:test'),a=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const F=require('../../app/src/main/assets/web/engine.js');
const WEB=__dirname+'/../../app/src/main/assets/web/';
// scene.js의 진짜 primeStep을, 시계와 그림판을 손에 쥔 채로 돌린다
function fixture(){
 let now=0;
 const quiet=()=>new Proxy({},{get:(_,k)=>k==='getTransform'?()=>({a:1,b:0,c:0,d:1,e:0,f:0}):k.startsWith('create')?()=>({addColorStop(){}}):()=>{},set:()=>true});
 const sandbox={Forest:F,MadiRig:require(WEB+'madi-rig.js'),MadiMotion:require(WEB+'madi-motion.js'),ForestFriendship:require(WEB+'friendship.js'),ForestRig:require(WEB+'rig.js'),
  ForestSurfaces:require(WEB+'surfaces.js'),ForestCamera:require(WEB+'camera.js'),ResizeObserver:class{observe(){}},devicePixelRatio:1,
  document:{querySelector:()=>null,createElement:()=>({width:0,height:0,getContext:quiet})},requestAnimationFrame:()=>{},performance:{now:()=>now}};
 vm.createContext(sandbox);vm.runInContext(fs.readFileSync(WEB+'scene.js','utf8')+'\nthis.Scene=ForestScene;',sandbox);
 // 화면 캔버스: 실제로 그린 그림과 되돌린 횟수를 적는다
 const painted=[],proto={drawImage(image){painted.push(image.name);now+=image.cost||0;},reset(){ctx.resets++;}},ctx=Object.create(proto);ctx.resets=0;
 const canvas={width:100,height:100,getContext:()=>ctx,getBoundingClientRect:()=>({width:420,height:690}),addEventListener(){}};
 const scene=new sandbox.Scene(canvas,()=>F.create());
 scene.ready=true;scene.resizeBacking=()=>{};
 return {scene,ctx,proto,painted,clock:{get now(){return now;},add(ms){now+=ms;}},Scene:sandbox.Scene};
}
const art=(name,cost)=>({name,cost});

test('1.3.189 the first picture of the forest is painted behind the title screen a slice at a time, each baked picture once, and then entering is free',()=>{
 const {scene,ctx,proto,painted,clock}=fixture();
 const pictures=[art('바닥',30),art('지형',5),art('그림자',5),art('쉼터',40),art('친구',2)];
 const heard=[];scene.onMarker=id=>heard.push(id);scene.onConversation=()=>heard.push('talk');
 let whole=0;
 scene.draw=function(){
  this.onMarker('발소리');this.onConversation();
  this.ctx.save?.();
  for(const p of pictures)this.ctx.drawImage(p,0,0);
  whole++;
 };
 // 첫 조각: 바닥(30ms)이 몫 12ms를 넘겨 거기서 멈춘다
 a.equal(scene.primeStep(1000,12),false);
 a.deepEqual(painted,['바닥']);a.equal(whole,0);
 a.equal(ctx.resets,1,'그만둔 장은 그림판 상태를 통째로 되돌린다');
 a.equal(Object.hasOwn(ctx,'drawImage'),false,'가로챈 그리기는 조각이 끝나면 걷는다');a.equal(ctx.drawImage,proto.drawImage);
 a.deepEqual(heard,[],'미리 그리는 동안 소리와 대화 알림은 나가지 않는다');
 scene.onMarker('진짜');a.deepEqual(heard,['진짜'],'조각이 끝나면 알림은 제자리로 돌아온다');
 // 둘째 조각: 바닥은 건너뛰고 지형·그림자(합 10ms)를 지나 쉼터(40ms)에서 멈춘다
 clock.add(16);
 a.equal(scene.primeStep(1016,12),false);
 a.deepEqual(painted,['바닥','지형','그림자','쉼터']);
 // 셋째 조각: 남은 것은 친구뿐. 끝까지 그려져 준비가 끝난다
 clock.add(16);
 a.equal(scene.primeStep(1032,12),true);
 a.deepEqual(painted,['바닥','지형','그림자','쉼터','친구'],'그림마다 한 번씩만 실제로 그린다');
 a.equal(whole,1);a.equal(scene.primed,true);a.equal(scene.primeSlices,3);
 // 준비가 끝난 뒤에는 아무것도 하지 않는다
 const count=painted.length;a.equal(scene.primeStep(1048,12),true);a.equal(painted.length,count);
 a.equal(scene.phase,1.032);
});

test('1.3.189 a slice always gets somewhere, a draw that really fails ends the priming, and an ordinary frame counts as primed',()=>{
 {const {scene,painted}=fixture();
  // 그림 하나가 몫보다 훨씬 오래 걸려도 조각마다 하나씩은 나아간다
  const pictures=[art('가',500),art('나',500),art('다',500)];
  scene.draw=function(){for(const p of pictures)this.ctx.drawImage(p,0,0);};
  let slices=0;while(!scene.primeStep(slices*16,12)){slices++;a.ok(slices<10);}
  a.equal(slices,3);a.deepEqual(painted,['가','나','다']);}
 {const {scene,ctx}=fixture();
  scene.draw=()=>{throw Error('그리다 난 진짜 오류');};
  a.equal(scene.primeStep(0,12),true,'진짜 오류는 미리 그리기를 끝낸다(평소 프레임이 같은 자리에서 알린다)');
  a.equal(scene.primed,true);a.equal(Object.hasOwn(ctx,'drawImage'),false);}
 {const {scene}=fixture();
  // 아직 그림이 없거나 다시 보기 중이면 손대지 않는다
  scene.ready=false;a.equal(scene.primeStep(0,12),false);a.equal(scene.primeSlices,undefined);
  scene.ready=true;scene.inspector={};a.equal(scene.primeStep(0,12),false);scene.inspector=null;
  // 평소 프레임이 한 번 그려지면 준비된 것으로 친다(바탕화면에서 바로 들어온 뒤 첫 화면으로 돌아왔을 때)
  let drawn=0;scene.draw=()=>{drawn++;};scene.paused=false;scene.last=-1000;scene.w=360;
  scene.frame(5000);a.equal(drawn,1);a.equal(scene.primed,true);}
});

test('1.3.189 the app primes while the title is up and enters when the first picture is ready; the shell lets the wallpaper finish leaning in first',()=>{
 const app=fs.readFileSync(WEB+'forest-app.js','utf8'),shell=fs.readFileSync(__dirname+'/../../app/src/main/java/com/ridleydesk/mobile/MainActivity.java','utf8');
 a.match(app,/\$\('enter'\)\.onclick=e=>\{e\.stopPropagation\(\);requestEnter\(\);\};/);
 a.match(app,/function requestEnter\(\)\{\s*if\(entering\)return;\s*if\(ready&&!scene\.primed\)scene\.primeStep\(performance\.now\(\),PRIME_TAP\);\s*if\(ready&&scene\.primed\|\|storageFailed\)\{finishEnter\(\);return;\}/);
 // 1.3.191: 같은 판정이 두 줄로 나뉘었다(들어가기와, 준비된 뒤의 자리 후보 채우기)
 a.match(app,/const drawn=scene\.primed\|\|entering&&performance\.now\(\)-entering>PRIME_WAIT;\s*if\(drawn&&entering\)\{priming=false;finishEnter\(\);return;\}/,'미리 그리기가 길어지면 기다리지 않고 들어간다');
 a.match(app,/if\(!enterFromWallpaper\(\)&&!\$\('welcome'\)\.hidden\)\{welcomeStart\(\);startPrime\(\);\}/);
 a.match(app,/function enterForest\(\)\{if\(!commit\([^]*?\)\)return false;entering=0;/);
 // 셸: 바탕화면이 다가가기를 마칠 때까지 페이지 불러오기와 복귀 작업을 미룬다
 a.match(shell,/private static final long SETTLE_MS = 440;/);
 a.match(shell,/long wait = settleWait\(\);[^\n]*\n\s*if \(wait > 0\) ui\.postDelayed\(openPage, wait\); else web\.loadUrl\(ORIGIN\);/);
 a.match(shell,/ui\.removeCallbacks\(resumePage\);\s*long wait = settleWait\(\);\s*if \(wait > 0\) ui\.postDelayed\(resumePage, wait\); else resumePage\.run\(\);/);
 // onPause는 foreground를 내린 뒤 다른 호출(바탕화면 가림 갱신)보다 늦지 않게 resumePage 예약을 걷는다.
 a.match(shell,/protected void onPause\(\) \{\s*foreground = false;\s*(?:updateWallpaperCoverage\(\);\s*)?ui\.removeCallbacks\(resumePage\);/);
 const wall=fs.readFileSync(WEB+'wallpaper.js','utf8').match(/DIVE_MS=(\d+),DIVE_STILL_MS=(\d+)/);
 a.ok(440>=+wall[1]+ +wall[2],'셸의 기다림은 바탕화면이 다가가 멈춰 서는 시간보다 길다');
});
