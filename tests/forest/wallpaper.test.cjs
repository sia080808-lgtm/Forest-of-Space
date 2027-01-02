const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'../..'),web=path.join(root,'app/src/main/assets/web'),java=path.join(root,'app/src/main/java/com/ridleydesk/mobile');
const scripts=html=>[...html.matchAll(/<script src="([^"]+)"/g)].map(m=>m[1]);

test('1.3.175 바탕화면 페이지는 앱의 그리기 스크립트를 그대로 쓰고, 앱 화면·저장 스크립트는 싣지 않는다',()=>{
 const app=scripts(fs.readFileSync(path.join(web,'index.html'),'utf8')),wall=scripts(fs.readFileSync(path.join(web,'wallpaper.html'),'utf8'));
 a.deepEqual(wall,[...app.slice(0,app.indexOf('scene.js')+1),'stream-preview.js','wallpaper.js']);   // index.html에 스크립트가 늘면 여기도 따라 늘어야 한다
 for(const f of wall)a.ok(fs.existsSync(path.join(web,f)),f);
 const csp=html=>html.match(/<meta http-equiv="Content-Security-Policy"[^>]*>/)?.[0];
 a.ok(csp(fs.readFileSync(path.join(web,'index.html'),'utf8')));
 a.equal(csp(fs.readFileSync(path.join(web,'wallpaper.html'),'utf8')),csp(fs.readFileSync(path.join(web,'index.html'),'utf8')),'앱과 같은 콘텐츠 보안 정책');
 for(const f of ['forest-app.js','audio.js','moment-storage.js','moments.js','photo-album.js','carry.js'])a.ok(!wall.includes(f),f+' 는 바탕화면에 없다');
 const src=fs.readFileSync(path.join(web,'wallpaper.js'),'utf8').replace(/\/\*[\s\S]*?\*\//g,'').replace(/\/\/.*$/gm,'');
 for(const banned of ['setItem','indexedDB','.save(','.archive(','saveInBackground','savePhoto'])a.ok(!src.includes(banned),'쓰는 길이 없어야 한다: '+banned);
});

test('1.3.175 월페이퍼 서비스는 세대 확인을 거치는 진행 전송만 허용하고, 매니페스트에 시스템 전용으로 등록된다',()=>{
 const service=fs.readFileSync(path.join(java,'ForestWallpaperService.java'),'utf8');
 const bridged=[...service.matchAll(/@JavascriptInterface public \w+ (\w+)\(/g)].map(m=>m[1]).sort();
 a.deepEqual(bridged,['frameReady','publish','read','stamp','view']);
 const manifest=fs.readFileSync(path.join(root,'app/src/main/AndroidManifest.xml'),'utf8');
 a.match(manifest,/<service android:name="\.ForestWallpaperService"[^>]*android:permission="android\.permission\.BIND_WALLPAPER"/);
 a.match(manifest,/android\.service\.wallpaper\.WallpaperService/);
 a.match(manifest,/android:resource="@xml\/forest_wallpaper"/);
 a.ok(fs.existsSync(path.join(root,'app/src/main/res/xml/forest_wallpaper.xml')));
 a.ok(!manifest.includes('uses-permission'));
 const main=fs.readFileSync(path.join(java,'MainActivity.java'),'utf8');
 a.match(main,/static String readSavedForWallpaper\(android\.content\.Context context\) \{\s*synchronized \(SAVE_QUEUE\)/);   // 앱이 쓰는 도중에 읽지 않는다
});

// 바탕화면 스크립트를 가짜 화면과 실제 엔진으로 돌린다. 시계와 타이머는 손으로 넘긴다.
function boot(save,{stamp='1',view='',worker=false,loadFailures=0}={}){
 const heard={},page={hash:'',reloads:0,reload(){page.reloads++;}};
 const calls=[];let now=1000,interval=null;const frames=[],timeouts=[];
 const native=new Proxy({read(){calls.push('read');return native.__save;},stamp(){calls.push('stamp');return native.__stamp;},view(){calls.push('view');return native.__view||'';}},
  {get(t,k){if((k in t)||k==='__save'||k==='__stamp'||k==='__view')return t[k];calls.push('other:'+String(k));return undefined;},set(t,k,v){t[k]=v;return true;}});
 native.__save=save;native.__stamp=stamp;native.__view=view;
 globalThis.RidleyNative=native;                         // world.js가 시냇가를 여는 열쇠라 엔진을 읽기 전에 둔다
 const F=require(path.join(web,'engine.js')),Camera=require(path.join(web,'camera.js'));
 class Scene{constructor(canvas,getState){this.state=getState;this.camera=new Camera();this.camera.resize(393,851);this.ready=false;this.paused=false;this.display={};this.initialCamera={z:2,cx:9,cy:9};this.moved=0;}
  load(){
   this.attempts=(this.attempts||0)+1;
   this.ready=this.attempts>loadFailures;
   return {then:(ok,fail)=>this.ready?ok():fail(Error('image'))};
  }
  syncWorld(){const b=F.World.viewBounds(this.state());this.camera.setWorld({x0:F.World.MAP_SIDES.x0,y0:b.y0,x1:F.World.MAP_SIDES.x1,y1:b.y1},true);}
  cameraChanged(){this.moved++;}}
 let made=null;
 class FakeWorker{constructor(p){this.path=p;this.sent=[];this.dead=false;made=this;}postMessage(m){if(this.dead)throw Error('dead');this.sent.push(m);}terminate(){this.dead=true;}}
 const box={Forest:F,ForestScene:Scene,RidleyNative:native,location:page,document:{getElementById:()=>({addEventListener:(k,fn)=>{heard[k]=fn;}}),scripts:worker?['world.js','engine.js','scene.js','wallpaper.js'].map(src=>({getAttribute:()=>src})):[]},...(worker?{Worker:FakeWorker}:{}),
  performance:{now:()=>now},setInterval:fn=>{interval=fn;return 1;},clearInterval:()=>{interval=null;},requestAnimationFrame:fn=>{frames.push(fn);return fn;},cancelAnimationFrame:fn=>{const i=frames.indexOf(fn);if(i>=0)frames.splice(i,1);},
  setTimeout:(fn,ms)=>{const t={fn,at:now+ms};timeouts.push(t);return t;},clearTimeout:t=>{const i=timeouts.indexOf(t);if(i>=0)timeouts.splice(i,1);},localStorage:{getItem:()=>{calls.push('localStorage');return null;}}};
 box.globalThis=box;
 vm.runInNewContext(fs.readFileSync(path.join(web,'wallpaper.js'),'utf8'),box);
 return {heard,page,F,calls,get worker(){return made;},api:box.ForestWallpaper,pass(ms){now+=ms;interval?.();},running:()=>!!interval,native,
  glide(ms){now+=ms;const run=frames.splice(0);for(const fn of run)fn(now);return run.length;},clock:()=>now,
  // 예약해 둔 일(setTimeout) 가운데 때가 된 것을 돌린다
  due(){const run=timeouts.filter(t=>t.at<=now);for(const t of run){timeouts.splice(timeouts.indexOf(t),1);t.fn();}return run.length;},waiting:()=>timeouts.length};
}
function saved(F){const s=F.firstGarden(Date.now(),{starterVisit:false});s.started=true;for(let i=0;i<30;i++)F.step(s,{visible:true});F.pause(s,Date.now());return s;}

test('바탕화면 첫 그림이 한 번 누락되면 같은 숲에서 다시 열고, 준비되기 전에는 계산·저장하지 않는다',()=>{
 const s=saved(require(path.join(web,'engine.js')));
 const w=boot(JSON.stringify(s),{stamp:'live:1',loadFailures:1});
 const writes=[];
 w.native.publish=(stamp,text)=>{writes.push([stamp,JSON.parse(text).worldTick]);return true;};
 a.equal(w.api.scene.paused,true);a.equal(w.running(),false);
 w.api.show(true);w.api.show(true);
 a.equal(w.waiting(),1);a.equal(w.api.scene.attempts,1);
 w.pass(15000);a.deepEqual(writes,[]);
 a.equal(w.due(),1);a.equal(w.api.scene.attempts,2);
 a.equal(w.api.scene.paused,false);a.ok(w.api.view());a.ok(w.running());
 a.equal(w.api.state().worldTick,s.worldTick);
 w.pass(1000);a.deepEqual(writes,[['live:1',s.worldTick+1]]);
 a.equal(w.waiting(),0);
});

// 1.3.218: 세 번 실패한 뒤 멈추던 것을, 보이는 동안 15초마다 느리게 다시 불러오게 바꿨다(멈추면 종이색 화면으로 남았다).
test('바탕화면 그림 재시도는 세 번 뒤 느려지고 가려질 때 취소된다. 새로 보일 때는 새 저장 권한을 따른다',()=>{
 const s=saved(require(path.join(web,'engine.js')));
 const w=boot(JSON.stringify(s),{stamp:'live:1',loadFailures:4});
 w.api.show(false);w.pass(60000);
 a.equal(w.due(),0);a.equal(w.api.scene.attempts,1);
 w.api.show(true);
 for(let i=0;i<5;i++){w.pass(3000);w.due();w.api.show(true);}
 a.equal(w.waiting(),1,'느린 재시도 하나가 기다린다');a.equal(w.api.scene.attempts,4);a.equal(w.running(),false);
 w.api.show(false);a.equal(w.waiting(),0,'가려지면 취소한다');w.native.__stamp='preview:2';w.api.show(true);
 a.equal(w.api.scene.attempts,5);a.equal(w.api.scene.paused,false);
 w.pass(1000);a.equal(w.api.state().worldTick,s.worldTick+1);
 a.ok(!w.calls.includes('other:publish'));
});

test('1.3.218 세 번 실패한 뒤에도 보이는 동안에는 다시 불러와 숲이 돌아온다',()=>{
 const s=saved(require(path.join(web,'engine.js')));
 const w=boot(JSON.stringify(s),{loadFailures:5});
 w.api.show(true);
 for(let i=0;i<4;i++){w.pass(3000);w.due();}
 a.equal(w.api.scene.ready,false);a.equal(w.api.pulse(),0);
 for(let i=0;i<6&&!w.api.scene.ready;i++){w.pass(15000);w.due();}
 a.equal(w.api.scene.ready,true);a.equal(w.api.scene.paused,false);a.equal(w.api.pulse(),1);
 w.api.scene.last=w.api.scene.lastDrawn=5;a.equal(w.api.pulse(),2);
});

test('바탕화면은 이번에 보인 뒤 끝까지 그린 새 프레임만 정상으로 보고한다',()=>{
 const {api}=boot(''),scene=api.scene;
 const box={requestAnimationFrame:()=>{}};
 vm.runInNewContext(fs.readFileSync(path.join(web,'scene.js'),'utf8')+'\nthis.frame=ForestScene.prototype.frame;',box);
 const frame=t=>box.frame.call(scene,t);
 Object.assign(scene,{w:393,draw(){}});
 frame(100);
 a.equal(api.pulse(),2);
 a.equal(api.pulse(),1,'같은 그림을 또 보고하지 않는다');
 frame(200);
 api.show(false);api.show(true);a.equal(api.pulse(),1,'가려지기 전 그림');
 scene.draw=()=>{throw Error('failed draw');};
 a.throws(()=>frame(300),/failed draw/);
 a.equal(scene.last,300);a.equal(scene.lastDrawn,200);a.equal(api.pulse(),1);
 scene.draw=()=>{};scene.ctx={isContextLost:()=>true};
 frame(400);a.equal(api.pulse(),1);
 scene.ctx.isContextLost=()=>false;
 frame(500);a.equal(api.pulse(),2);
});

test('다른 앱에서 돌아오면 중단된 그리기와 카메라를 한 번씩만 다시 예약한다',()=>{
 const w=boot(''),{api}=w,scene=api.scene;
 let draws=0;
 scene.frame=t=>{draws++;scene.lastDrawn=scene.last=t;};
 for(let i=0;i<6;i++){
  api.show(false);
  a.equal(w.glide(30000),0);
  api.show(true);api.show(true);
  a.equal(api.pulse(),1);
  a.equal(w.glide(50),2);
  a.equal(draws,i+1);
  a.equal(api.pulse(),2);
 }
 w.heard.contextlost();
 api.show(false);api.show(true);w.glide(50);
 a.equal(api.pulse(),1,'캔버스가 손상되면 그리기가 끝나도 정상으로 보고하지 않는다');
});

test('1.3.218 그림판이 그래픽 메모리를 잃으면 페이지를 다시 불러온다: 보일 때만, 1분에 한 번만, 저장은 쓰지 않는다',()=>{
 const s=saved(require(path.join(web,'engine.js')));
 const w=boot(JSON.stringify(s));
 a.equal(typeof w.heard.contextlost,'function');
 // 가려져 있을 때 잃으면 기다렸다가 다음에 보일 때 한다
 w.api.show(false);w.heard.contextlost();w.pass(5000);w.due();a.equal(w.page.reloads,0);
 w.api.show(true);w.pass(1000);w.due();a.equal(w.page.reloads,1);a.match(w.page.hash,/^h\d+$/);
 // 곧바로 또 잃어도 맴돌지 않는다
 w.heard.contextlost();w.pass(3000);w.due();a.equal(w.page.reloads,1);
 w.pass(61000);w.due();a.equal(w.page.reloads,1,'시계가 실제로 1분 지나야 한다(주소 꼬리표의 시각)');
 w.page.hash='h'+(Date.now()-61000);w.pass(61000);w.due();a.equal(w.page.reloads,2);
 a.ok(!w.calls.includes('other:publish'));
});

test('1.3.218 앱이 앞에 있는 동안 바탕화면의 숲을 내려놓고, 다시 만든 숲은 그린 뒤에 붙인다',()=>{
 const service=fs.readFileSync(path.join(java,'ForestWallpaperService.java'),'utf8');
 // 사용자("게임에서 바탕화면 나가면 맨날 화면 멈춰있고", "지금도 홈 화면 백화 생겨"): 설치한 바탕화면의 숲은 앱이 앞에 있는 동안
 // 내려놓지 않고 재운다. 나올 때마다 처음부터 다시 만들던 것이 멈춤과 백화의 경로였다. 내려놓는 것은 미리보기와 메모리 압박뿐이다.
 a.match(service,/private boolean keepAsleep\(\) \{ return loaded && inUse\(\) && \(owner == null \|\| !owner\.isPreview\(\)\); \}/);
 a.match(service,/Runnable rest[\s\S]*?if \(!keepAsleep\(\)\) release\(\);/);
 a.match(service,/Runnable letGo[\s\S]*?if \(\(appFront \|\| gameCoveringWallpaper\) && !keepAsleep\(\)\) release\(\);\s*else \{ try \{ web\.onPause\(\); \}/);
 a.match(service,/public void onTrimMemory\(int level\)[\s\S]*?TRIM_MEMORY_RUNNING_LOW \|\| level == TRIM_MEMORY_RUNNING_CRITICAL \|\| level >= TRIM_MEMORY_BACKGROUND;[\s\S]*?release\(\);/);
 // 내려놓기 직전에 평소 구도로 한 장을 그려 둔다(들어갈 때 다가가 멈춘 장면이 홈 화면에 남지 않게).
 a.match(service,/Runnable rest[\s\S]*?ForestWallpaper\.settle\?ForestWallpaper\.settle\(\):false[\s\S]*?ui\.postDelayed\(ForestWallpaperService\.this\.letGo, SETTLE\);/);
 a.doesNotMatch(service,/->/);
 a.match(service,/static void appForeground\(boolean on\)[\s\S]*?if \(on\) s\.ui\.postDelayed\(s\.rest, s\.restAfter\(\)\);\s*else s\.choose\(null, true\);/);
 a.match(service,/createVirtualDisplay\("forest-wallpaper", w, h, dpi, hold \? null : holder\.getSurface\(\), 0\);/);
 a.match(service,/catch \(Throwable t\) \{ if \(!hold\) throw t; release\(\); build\(holder, e\.w, e\.h, false\); \}/);   // 붙이지 않고 만들 수 없는 기기에서는 예전처럼
 a.match(service,/ForestWallpaper\.pulse\?ForestWallpaper\.pulse\(\):0/);
 a.match(service,/if \(n != 2 && run\.idleReady < 3\) return;[\s\S]*?display\.setSurface\(/);
 a.match(service,/run\.expired\(SystemClock\.uptimeMillis\(\)\)[\s\S]*?restart\([\s\S]*?if \(loaded && !run\.pending\)/);
 a.match(service,/if \(watch != run \|\| !shown\) return;/);
 a.match(service,/PixelCopy\.request\(owner\.getSurfaceHolder\(\)\.getSurface\(\)[\s\S]*?if \(run != watch \|\| !shown\) return;[\s\S]*?run\.blankAgain\(blank\)\) restart\(/);
 a.match(service,/w = 0; h = 0; painted = false;/);
});

test('1.3.175 바탕화면은 저장을 읽기만 하고, 보일 때만 흐르며, 앱이 새로 저장하면 그 기록에서 다시 시작한다',()=>{
 globalThis.RidleyNative={};const F0=require(path.join(web,'engine.js'));
 const s=saved(F0),text=JSON.stringify(s),w=boot(text);
 const first=w.api.state();
 a.equal(first.worldTick,s.worldTick);a.ok(!first.offline,'쉬던 기록을 메모리에서 깨운다');
 a.ok(w.running());
 for(let i=0;i<40;i++)w.pass(250);                        // 10초
 const after=w.api.state().worldTick;
 a.ok(after>=first.worldTick+9&&after<=first.worldTick+10,'1초에 한 틱: '+(after-first.worldTick));
 // 가려지면 멈춘다
 w.api.show(false);a.ok(!w.running());a.equal(w.api.scene.paused,true);
 // 오래 가려졌다 돌아와도 따라잡지 않는다
 w.api.show(true);w.pass(60000);a.equal(w.api.state().worldTick,after);
 w.pass(1000);a.equal(w.api.state().worldTick,after+1);
 // 저장 시각이 그대로면 다시 읽지 않는다
 const reads=w.calls.filter(c=>c==='read').length;
 w.api.show(false);w.api.show(true);a.equal(w.calls.filter(c=>c==='read').length,reads);
 // 앱이 새로 저장하면 그 기록에서 다시 시작한다: 여기서 흐른 시간은 남지 않는다
 w.native.__stamp='2';w.api.show(false);w.api.show(true);
 a.equal(w.calls.filter(c=>c==='read').length,reads+1);a.equal(w.api.state().worldTick,s.worldTick);
 // 읽기(저장·저장 시각·고른 구도) 말고는 다리를 부르지 않는다. 넘겨받은 저장 문자열도 그대로다.
 a.deepEqual([...new Set(w.calls)].sort(),['read','stamp','view']);a.equal(w.native.__save,text);
 // 앱의 마지막 구도를 덮어쓰지 않도록 카메라 저장이 꺼져 있고, 햇볕 연출도 꺼져 있다
 a.equal(w.api.scene.temporaryCamera,true);a.equal(w.api.scene.initialCamera,undefined);a.equal(w.api.scene.frameGap,33);a.equal(w.api.scene.pixelCap,1.5);a.equal(w.api.threaded(),false);
 a.equal(w.api.scene.presentSunlight(),undefined);
});

test('1.3.175 읽을 수 없는 저장이나 시작 전의 숲에서는 첫 정원을 보여 주고, 읽다 만 저장은 지금 숲을 지킨다',()=>{
 const w=boot('');
 a.ok(w.api.state().started);a.ok(w.api.state().individuals.length>=1);
 const tick=w.api.state().worldTick;
 w.native.__save='{"schema":1,"app":"Fo';w.native.__stamp='9';w.api.show(false);w.api.show(true);   // 쓰는 도중에 읽힌 반쪽 저장
 a.equal(w.api.state().worldTick,tick,'지금 숲을 그대로 둔다');
 a.deepEqual([...new Set(w.calls)].sort(),['read','stamp','view']);
});

test('1.3.175 친구가 화면 밖에 모여 있으면 천천히 그쪽으로 옮기고, 곁에 친구가 있으면 머문다',()=>{
 globalThis.RidleyNative={};const F0=require(path.join(web,'engine.js'));
 const s=saved(F0);
 const w=boot(JSON.stringify(s)),cam=w.api.scene.camera,live=w.api.state().individuals[0];
 // 처음에는 친구가 있는 곳을 바로 비춘다
 a.ok(Math.abs(cam.cx-live.x)<.4&&Math.abs(cam.cy-live.y)<.55,'친구가 화면 안에 있다');
 const still={x:cam.cx,y:cam.cy};
 w.glide(30000);for(let i=0;i<8;i++)w.pass(250);
 a.ok(Math.hypot(cam.cx-still.x,cam.cy-still.y)<.25,'곁에 친구가 있으면 구도를 지킨다');
 // 두 손가락을 벌리면 다가가고, 떼면 돌아온다
 const z=cam.z;w.api.pinch(1.3);w.glide(33);a.ok(Math.abs(cam.z-z*1.3)<1e-9);w.api.pinch(9);w.glide(33);a.ok(cam.z<=z*1.35+1e-9);w.api.pinchEnd();a.equal(cam.z,z);
 // 친구가 화면 밖 먼 곳에 가 있으면(다른 땅으로 떠난 것처럼) 한 번에 뛰지 않고 여러 초에 걸쳐 옮겨 간다
 const friend=w.api.state().individuals[0],from={x:cam.cx,y:cam.cy};
 friend.x=cam.cx<.5?1.1:-.1;friend.y=cam.cy<.5?1.1:-.1;delete friend.objectTask;delete friend.stroll;delete friend.walkPlan;
 w.glide(30000);w.pass(250);w.pass(250);                  // 머무는 시간이 지난 뒤 다음 확인에서 출발한다
 a.equal(cam.cx,from.x);a.equal(cam.cy,from.y);
 a.ok(w.glide(1000)>=1,'옮기기 시작한다');
 const early=Math.hypot(cam.cx-from.x,cam.cy-from.y);
 a.ok(early>0&&early<.15,'처음 1초에는 조금만 움직인다: '+early);
 for(let i=0;i<40&&w.glide(600);i++);
 const there=w.api.state().individuals[0];
 a.ok(Math.abs(cam.cx-there.x)<.37&&Math.abs(cam.cy-there.y)<.5,'친구가 다시 화면 안에 있다');
});

test('1.3.177 가로 폭으로 적은 구도는 모양이 다른 화면에서도 같은 자리와 같은 너비를 비춘다',()=>{
 const Camera=require(path.join(web,'camera.js'));
 const app=new Camera(),wall=new Camera();app.resize(393,800);wall.resize(393,851);
 for(const cam of [app,wall]){cam.setSpan(.42);cam.cx=.7;cam.cy=.6;cam.clamp();}
 a.ok(Math.abs(app.span-.42)<1e-9&&Math.abs(wall.span-.42)<1e-9);
 a.notEqual(app.z,wall.z,'같은 너비라도 배율 숫자는 화면마다 다르다');
 a.ok(Math.abs(app.screen({x:.7,y:.6}).x-wall.screen({x:.7,y:.6}).x)<1e-9,'가운데가 같다');
 a.ok(Math.abs(app.world(0,400).x-wall.world(0,425.5).x)<1e-9,'왼쪽 끝에 보이는 땅이 같다');
 wall.setSpan(-1);a.ok(Math.abs(wall.span-.42)<1e-9,'잘못된 값은 무시한다');
});

test('1.3.177 앱에서 고른 자리와 크기를 그대로 비추고, 한 친구를 고르면 그 친구를 따라간다',()=>{
 globalThis.RidleyNative={};const F0=require(path.join(web,'engine.js'));
 const s=saved(F0),text=JSON.stringify(s);
 const w=boot(text,{view:JSON.stringify({mode:'spot',cx:.8,cy:.62,span:.4})}),cam=w.api.scene.camera;
 a.ok(Math.abs(cam.cx-.8)<1e-9&&Math.abs(cam.cy-.62)<1e-9&&Math.abs(cam.span-.4)<1e-9,'고른 자리와 크기');
 for(let i=0;i<60;i++){w.pass(250);w.glide(100);}          // 친구들이 어디에 있든 자리를 지킨다
 a.ok(Math.abs(cam.cx-.8)<1e-9&&Math.abs(cam.cy-.62)<1e-9&&Math.abs(cam.span-.4)<1e-9);
 // 앱에서 구도를 바꾸면 홈 화면으로 돌아올 때 따라 바꾼다: 한 친구 따라가기(크기는 그대로)
 const friend=w.api.state().individuals[0];
 w.native.__view=JSON.stringify({mode:'friend',friend:friend.id,span:.4,cx:.8,cy:.62});
 w.api.show(false);w.api.show(true);
 const at=()=>w.api.state().individuals.find(p=>p.id===friend.id);
 a.ok(Math.hypot(cam.cx-at().x,cam.cy-at().y)<.02,'돌아오면 그 친구를 비춘다');a.ok(Math.abs(cam.span-.4)<1e-9);
 const moved=at();moved.x+=.12;delete moved.objectTask;delete moved.stroll;delete moved.walkPlan;
 w.glide(100);const lag=Math.hypot(cam.cx-moved.x,cam.cy-moved.y);
 a.ok(lag>.08&&lag<.12,'한 번에 뛰지 않고 따라간다: '+lag);
 for(let i=0;i<80;i++)w.glide(100);
 a.ok(Math.abs(cam.cx-at().x)<.02,'곧 따라잡는다');
 // 그 친구가 정원에 없으면 친구들이 모인 곳을 따라가는 기본 구도로 돌아간다
 w.native.__view=JSON.stringify({mode:'friend',friend:'nobody',span:.4});w.api.show(false);w.api.show(true);
 a.equal(w.api.config().mode,'friend');a.ok(Math.abs(cam.cx-at().x)<.4&&Math.abs(cam.cy-at().y)<.55,'친구가 화면 안에 있다');
 // 읽을 수 없는 구도는 기본 구도로 본다. 범위를 벗어난 크기는 버린다
 for(const bad of ['{"mode":"spot","cx":"a"}','not json','{"mode":"spot","cx":1,"cy":1,"span":9999}','[1,2]']){
  w.native.__view=bad;w.api.show(false);w.api.show(true);
  a.ok(!('span' in w.api.config())||w.api.config().span<20,bad);a.ok(['auto','spot'].includes(w.api.config().mode));
 }
 w.native.__view='{"mode":"spot","cx":"a"}';w.api.show(false);w.api.show(true);a.deepEqual({...w.api.config()},{mode:'auto'});
 a.equal(w.native.__save,text);a.deepEqual([...new Set(w.calls)].sort(),['read','stamp','view']);
});

test('1.3.177 톡 치면 파장과 돌아봄, 홈 화면을 넘기면 살짝 따라 움직임, 앱을 열 때 지금 구도를 넘겨준다',()=>{
 globalThis.RidleyNative={};const F0=require(path.join(web,'engine.js'));
 const s=saved(F0),tick0=s.worldTick;
 const w=boot(JSON.stringify(s),{view:JSON.stringify({mode:'spot',cx:.5,cy:.5,span:.5})}),cam=w.api.scene.camera,sc=w.api.scene;
 // 톡 치기: 친 자리에 표식, 곁의 친구는 그쪽을 본다. 숲의 기록은 바뀌지 않는다
 const before=JSON.stringify(w.api.state());
 const px=cam.screen({x:.6,y:.5});w.api.tap(px.x,px.y);
 a.ok(Math.abs(sc.destinationMark.point.x-.6)<1e-9&&Math.abs(sc.destinationMark.point.y-.5)<1e-9);
 w.glide(400);
 const left=sc.extraLook({id:'a'},{x:.45,y:.5}),right=sc.extraLook({id:'b'},{x:.75,y:.5});
 a.equal(left.side,1);a.equal(right.side,-1);a.ok(left.amount>0&&left.amount<=.5);
 a.equal(sc.extraLook({id:'c'},{x:1.4,y:.5}),null,'먼 친구는 돌아보지 않는다');
 a.equal(JSON.stringify(w.api.state()),before,'숲은 그대로다');
 w.glide(3000);a.equal(sc.extraLook({id:'a'},{x:.45,y:.5}),null,'잠깐 뒤 원래대로');
 // 홈 화면 넘김: 처음 알려 온 쪽이 기준이라 그 화면에서는 고른 자리 그대로다
 w.api.drift(.5,.25);a.ok(Math.abs(cam.cx-.5)<1e-9);
 w.api.drift(.75,.25);a.ok(Math.abs(cam.cx-(.5+.25*.12*.5))<1e-9,'넘긴 만큼 조금: '+cam.cx);
 w.api.drift(.25,.25);a.ok(Math.abs(cam.cx-(.5-.25*.12*.5))<1e-9);
 w.api.drift(.9,0);w.api.drift(NaN,.25);a.ok(Math.abs(cam.cx-(.5-.25*.12*.5))<1e-9,'한 장짜리 홈 화면이나 이상한 값은 무시한다');
 w.api.drift(.5,.25);
 // 벌리는 동안 다가가고, 그때의 구도(가운데·벌리기 전 너비·벌린 정도)를 넘겨준다
 w.api.pinch(1.5);
 w.glide(33);
 a.ok(Math.abs(cam.span-.5/1.35)<1e-9);
 const v=w.api.view();
 a.deepEqual(Object.keys(v).sort(),['cx','cy','k','span']);a.equal(v.cx,.5);a.equal(v.cy,.5);a.equal(v.span,.5);a.equal(v.k,1.35);
 a.match(JSON.stringify(v),/^\{[0-9a-z":,.\-]+\}$/,'서비스가 통과시키는 글자만 쓴다');
 w.api.pinchEnd();a.ok(Math.abs(cam.span-.5)<1e-9);
 // 절전 모드에서는 절반만 그린다
 w.api.show(true,true);a.equal(sc.frameGap,66);w.api.show(true,false);a.equal(sc.frameGap,33);
 a.ok(w.api.state().worldTick>=tick0);
});

test('1.3.177 구도 설정과 진입 구도는 셸의 작은 설정으로 오가고, 앱은 바탕화면이 비추던 자리에서 열린다',()=>{
 const main=fs.readFileSync(path.join(java,'MainActivity.java'),'utf8'),service=fs.readFileSync(path.join(java,'ForestWallpaperService.java'),'utf8');
 const app=fs.readFileSync(path.join(web,'forest-app.js'),'utf8'),html=fs.readFileSync(path.join(web,'index.html'),'utf8');
 for(const method of ['wallpaperView','setWallpaperView','entryView'])a.match(main,new RegExp('@JavascriptInterface public \\w+ '+method+'\\('),method);
 a.match(main,/json\.length\(\) > 400\) return false/);                         // 구도 설정은 짧은 글 하나다
 a.match(main,/elapsedRealtime\(\) - entryAt < ENTRY_FRESH_MS/);a.match(main,/ENTRY_FRESH_MS = 5000/);   // 넘겨받은 구도는 몇 초 뒤 버린다
 a.match(service,/if \(framing\(value\)\) MainActivity\.offerEntryView\(value\);\s*launch\(\);/);
 a.match(service,/COMMAND_TAP\.equals\(action\)/);a.match(service,/onOffsetsChanged/);a.match(service,/isPowerSaveMode/);
 // 저장 파일에는 넣지 않는다(기기 설정)
 a.ok(!/commit\([^)]*wall/i.test(app));a.match(app,/native\.setWallpaperView\(raw\)/);
 // 켤 때와 돌아올 때 모두 진입 구도를 확인하고, 하던 일이 있으면 건드리지 않는다
 a.match(app,/if\(!enterFromWallpaper\(\)&&!\$\('welcome'\)\.hidden\)\{welcomeStart\(\);startPrime\(\);\}/);
 a.match(app,/update\(\);enterFromWallpaper\(\);\s*if\(!\$\('welcome'\)\.hidden&&\$\('welcome'\)\.classList\.contains\('w-launch'\)\)startPrime\(\);\s*\}/);
 a.match(app,/if\(!v\|\|!ready\|\|!state\?\.started\|\|storageFailed\|\|storySession\|\|inspector\|\|editor\|\|seasonShot\|\|wallFrame\|\|rec\|\|carry\.session/);
 a.match(html,/<div id="wall-frame"[^>]*hidden>/);
 for(const action of ['wall-frame-cancel','wall-frame-size','wall-frame-save'])a.ok(html.includes('data-action="'+action+'"')&&app.includes("'"+action+"'"),action);
});


// 1.3.179: 바탕화면으로 설정할 때의 렉과 끊김.
const plain=x=>JSON.parse(JSON.stringify(x));
const wake=(F,text)=>{const n=F.migrate(JSON.parse(text));F.resume(n);F.valid(n);return n;};   // vm 안에서 만든 객체는 원형이 달라 그대로는 비교되지 않는다
test('1.3.179 숲 계산은 워커가 맡고, 워커가 없거나 깨지면 예전처럼 같은 실에서 흐른다',()=>{
 globalThis.RidleyNative={};const F0=require(path.join(web,'engine.js'));
 const s=saved(F0),text=JSON.stringify(s);
 // 워커 쪽: 진짜 엔진을 받아 1초에 한 틱씩 돌리고 새 상태를 돌려준다. 다리도 저장도 모른다.
 const simSrc=fs.readFileSync(path.join(web,'wallpaper-sim.js'),'utf8');
 a.ok(!/RidleyNative|localStorage|indexedDB|fetch\(|XMLHttpRequest/.test(simSrc),'워커는 저장에 닿지 않는다');
 let now=0,tick=null;const out=[],loaded=[];
 const self={Forest:null,postMessage:m=>out.push(m),performance:{now:()=>now},setInterval:fn=>{tick=fn;return 1;},clearInterval:()=>{tick=null;},
  importScripts:(...list)=>{loaded.push(...list);self.Forest=F0;}};
 self.self=self;vm.runInNewContext(simSrc,self);
 self.onmessage({data:{t:'boot',scripts:['world.js','../evil.js','http://x/y.js','engine.js']}});
 a.deepEqual(plain(loaded),['world.js','engine.js'],'같은 폴더의 스크립트 이름만 받는다');
 a.deepEqual(plain(out.pop()),{t:'ready'});
 const start=wake(F0,text);
 self.onmessage({data:{t:'state',state:start,gen:3,writable:true}});
 self.onmessage({data:{t:'show',on:true}});a.ok(tick);
 for(let i=0;i<8;i++){now+=250;tick();}
 a.equal(out.length,2);a.equal(out[1].t,'state');a.equal(out[1].gen,3);a.ok(!('state' in out[1]),'저장하는 틱에는 같은 숲을 두 번 보내지 않는다');
 a.equal(wake(F0,out[1].text).worldTick,start.worldTick+2);
 a.doesNotThrow(()=>F0.valid(JSON.parse(out[1].text)),'돌려주는 상태는 저장 검사를 통과하는 온전한 숲이다');
 now+=60000;tick();a.equal(out.length,2,'오래 멈췄다 돌아와도 따라잡지 않는다');
 self.onmessage({data:{t:'show',on:false}});a.equal(tick,null);
 // 엔진을 싣지 못하면 못 한다고 알린다
 const bad={postMessage:m=>bad.out.push(m),out:[],performance:{now:()=>0},setInterval(){},clearInterval(){},importScripts(){throw Error('x');}};bad.self=bad;
 vm.runInNewContext(simSrc,bad);bad.onmessage({data:{t:'boot',scripts:['engine.js']}});a.deepEqual(plain(bad.out),[{t:'broken'}]);

 // 페이지 쪽: 워커가 준비되면 자기 타이머를 끄고 받은 상태를 그리기만 한다
 const w=boot(text,{worker:true});
 a.equal(w.worker.path,'wallpaper-sim.js');
 a.deepEqual(plain(w.worker.sent[0]),{t:'boot',scripts:['world.js','engine.js']});
 a.ok(w.running(),'준비되기 전에는 예전처럼 직접 흐른다');
 w.worker.onmessage({data:{t:'ready'}});
 a.equal(w.api.threaded(),true);a.ok(!w.running());
 const pushed=w.worker.sent.find(m=>m.t==='state');a.equal(pushed.state.worldTick,s.worldTick);
 a.deepEqual(plain(w.worker.sent.at(-1)),{t:'show',on:true});
 const next=wake(F0,text);F0.step(next,{visible:true});
 w.worker.onmessage({data:{t:'state',state:next,gen:pushed.gen}});a.equal(w.api.state().worldTick,s.worldTick+1);
 // 저장이 바뀌어 다시 읽은 뒤에 도착한 옛 상태는 버린다
 w.native.__stamp='2';w.api.show(false);w.api.show(true);
 const again=w.worker.sent.filter(m=>m.t==='state').at(-1);a.equal(again.gen,pushed.gen+1);
 const stale=wake(F0,text);for(let i=0;i<5;i++)F0.step(stale,{visible:true});
 w.worker.onmessage({data:{t:'state',state:stale,gen:pushed.gen}});a.equal(w.api.state().worldTick,s.worldTick);
 // 가려지면 워커도 쉰다
 w.api.show(false);a.deepEqual(plain(w.worker.sent.at(-1)),{t:'show',on:false});
 w.api.show(true);
 // 워커가 깨지면 같은 실에서 이어 간다
 w.worker.onerror();a.equal(w.api.threaded(),false);a.equal(w.worker.dead,true);a.ok(w.running());
 const t0=w.api.state().worldTick;for(let i=0;i<8;i++)w.pass(250);a.equal(w.api.state().worldTick,t0+2);
 a.deepEqual([...new Set(w.calls)].sort(),['read','stamp','view']);
});

test('1.3.179 바탕화면은 앱과 같은 박자로 그리되 화면 전체라 조금 낮은 해상도로 그리고, 선명하게는 고를 수 있다',()=>{
 const scene=fs.readFileSync(path.join(web,'scene.js'),'utf8'),page=fs.readFileSync(path.join(web,'wallpaper.js'),'utf8'),app=fs.readFileSync(path.join(web,'forest-app.js'),'utf8');
 a.match(scene,/Math\.min\(devicePixelRatio\|\|1,this\.pixelCap\|\|2\)/);         // 앱은 pixelCap이 없어 예전 그대로 2
 a.ok(!/pixelCap\s*=/.test(app),'앱 본체의 해상도는 건드리지 않는다');
 a.match(page,/FRAME_MS=33,SAVER_MS=66,LIGHT=1\.5,SHARP=2/);
 const w=boot('');a.equal(w.api.scene.pixelCap,1.5);
 const sharp=boot('',{view:JSON.stringify({mode:'auto',sharp:true})});a.equal(sharp.api.scene.pixelCap,2);
 // 켜 둔 채로 설정이 바뀌면 다음에 보일 때 따라간다
 sharp.native.__view=JSON.stringify({mode:'auto'});sharp.api.show(false);sharp.api.show(true);a.equal(sharp.api.scene.pixelCap,1.5);
 a.match(app,/data-action="wall-sharp"/);a.match(app,/if\(a==='wall-sharp'\)\{wallSharp\(\);return;\}/);
});

test('1.3.179 미리보기와 실제 바탕화면은 숲 하나를 같이 쓰고, 그리는 쪽만 바꾼다',()=>{
 const service=fs.readFileSync(path.join(java,'ForestWallpaperService.java'),'utf8'),main=fs.readFileSync(path.join(java,'MainActivity.java'),'utf8');
 a.equal((service.match(/new WebView\(/g)||[]).length,1,'숲은 서비스에 하나뿐이다');
 a.ok(service.indexOf('new WebView(')<service.indexOf('class ForestEngine'),'엔진이 아니라 서비스가 숲을 든다');
 a.match(service,/display\.setSurface\(/);                                          // 엔진이 바뀌면 출력만 옮긴다
 a.match(service,/FLAG_HARDWARE_ACCELERATED/);
 a.match(service,/onRenderProcessGone/);a.match(main,/onRenderProcessGone/);         // 렌더러가 회수돼도 앱이 죽지 않는다
 a.equal((service.match(/addJavascriptInterface\(/g)||[]).length,1);
 a.ok(!/->|::/.test(service.replace(/\/\/.*$/gm,'').replace(/\/\*[\s\S]*?\*\//g,'')),'셸 소스에 람다를 쓰지 않는다');
});

test('렌더러 복구를 세 번 빠르게 시도하고 보이는 동안에는 1분 간격으로 이어간다',()=>{
 const service=fs.readFileSync(path.join(java,'ForestWallpaperService.java'),'utf8');
 a.match(service,/onRenderProcessGone[\s\S]*?if \(v != web\) return true;\s*release\(\);\s*rebuildSoon\(\);/);
 a.match(service,/if \(owner == null \|\| !owner\.ready\(\)\) return;\s*ui\.postDelayed\(recover, retries < RETRIES \? 500L << \(2 \* retries\) : 60000L\);\s*if \(retries < RETRIES\) retries\+\+;/);
 a.match(service,/RETRIES = 3/);
 a.match(service,/Runnable recover[\s\S]*?if \(web != null\) return;[\s\S]*?if \(e\.ready\(\)\) \{ choose\(null\); return; \}/);
 a.match(service,/if \(next == null\) \{\s*ui\.removeCallbacks\(recover\);\s*retries = 0;/);
 a.match(service,/void onDestroy\(\) \{\s*ui\.removeCallbacks\(recover\)/);
 a.match(service,/onSurfaceRedrawNeeded[\s\S]*?web\.postInvalidateOnAnimation\(\)/);
});


// 1.3.182: 바탕화면에서 벌려 들어갈 때 중간에 아무것도 끼지 않고, 보던 그 화면이 더 다가가며 게임이 된다.
test('1.3.182 앱을 열 때 바탕화면은 더 다가가 그 구도에서 멈춰 서고, 앱이 끝내 뜨지 않으면 풀린다',()=>{
 globalThis.RidleyNative={};const F0=require(path.join(web,'engine.js'));
 const s=saved(F0);
 const w=boot(JSON.stringify(s),{view:JSON.stringify({mode:'spot',cx:.5,cy:.5,span:.6})}),cam=w.api.scene.camera,sc=w.api.scene;
 a.equal(w.api.diving(),false);
 w.api.pinch(1.5);                                         // 손가락은 1.35까지만 데려간다
 const v=w.api.dive();
 a.deepEqual(Object.keys(v).sort(),['cx','cy','h','k','span','w']);
 a.equal(v.span,.6,'벌리기 전의 폭');a.equal(v.k,1.6,'멈춰 설 때까지 다가가는 정도');a.equal(v.w,393);a.equal(v.h,851);a.equal(v.cx,.5);a.equal(v.cy,.5);
 a.match(JSON.stringify(v),/^\{[0-9a-z":,.\-]+\}$/,'서비스가 통과시키는 글자만 쓴다');a.ok(JSON.stringify(v).length<=160);
 a.ok(Math.abs(cam.span-.6/1.35)<1e-9,'알려 주느라 화면이 튀지 않는다');
 a.deepEqual(plain(w.api.dive()),plain(v),'두 번 물어도 같은 구도');
 // 다가가는 동안 손가락과 다시 보이라는 말은 듣지 않는다
 w.glide(40);w.glide(130);
 a.ok(cam.span<.6/1.35&&cam.span>.6/1.6,'다가가는 중: '+cam.span);
 w.api.pinch(1.1);w.api.pinchEnd();w.api.show(true,false);
 a.ok(cam.span<.6/1.35,'손을 떼도 물러나지 않는다');a.equal(w.api.diving(),true);
 w.glide(200);a.ok(Math.abs(cam.span-.6/1.6)<1e-9,'알려 준 구도에 선다: '+cam.span);
 a.equal(sc.paused,false,'멈춰 선 장면을 그릴 틈을 준다');
 const before=JSON.stringify(w.api.state());
 w.glide(200);
 a.equal(sc.paused,true,'그리기를 멈춘다');a.equal(w.running(),false,'숲 계산도 멈춘다');
 for(let i=0;i<20;i++){w.pass(250);w.glide(0);}
 a.equal(JSON.stringify(w.api.state()),before,'멈춰 선 동안 숲은 흐르지 않는다');
 // 앱이 화면을 덮으면(가려지면) 풀리고, 다음에 보일 때는 원래 구도다
 w.api.show(false);a.equal(w.api.diving(),false);
 w.api.show(true,false);
 a.ok(Math.abs(cam.span-.6)<1e-9);a.equal(sc.paused,false);a.ok(w.running());
 // 앱이 끝내 뜨지 않으면 곧 스스로 풀린다
 w.api.pinch(1.4);w.api.dive();w.glide(40);w.glide(300);w.glide(200);
 a.equal(sc.paused,true);a.equal(w.due(),0,'아직은 기다린다');
 w.glide(600);a.equal(w.due(),1);
 a.equal(w.api.diving(),false);a.ok(Math.abs(cam.span-.6)<1e-9,'원래 구도로');a.equal(sc.paused,false);a.ok(w.running());
 // 가려진 동안이나 준비 전에는 열 구도가 없다
 w.api.show(false);a.equal(w.api.dive(),null);
 // 좁게 잡은 구도에서는 앱의 월드가 따라올 수 있는 데까지만 다가간다(월드는 화면 폭에 숲 3분의 1까지 다가갈 수 있다)
 const tight=boot(JSON.stringify(s),{view:JSON.stringify({mode:'spot',cx:.5,cy:.5,span:.45})});
 const t=tight.api.dive();
 a.equal(t.span,.45);a.equal(t.k,1.35);a.ok(t.span/t.k>=1/3-1e-9);
 tight.api.show(false);tight.api.show(true,false);tight.api.pinch(1.5);
 tight.glide(33);
 a.ok(Math.abs(tight.api.scene.camera.span-.45/1.35)<1e-9,'벌릴 때도 같은 한도 안이다');
 const close=boot(JSON.stringify(s),{view:JSON.stringify({mode:'spot',cx:.5,cy:.5,span:.36})});
 close.api.pinch(1.5);
 close.glide(33);
 a.ok(Math.abs(close.api.scene.camera.span-1/3)<1e-9,'앱이 놓을 수 있는 데까지만 벌어진다: '+close.api.scene.camera.span);
 const c=close.api.dive();a.equal(c.k,1.08);a.ok(c.span/c.k>=1/3-1e-3);
 const tiny=boot(JSON.stringify(s),{view:JSON.stringify({mode:'spot',cx:.5,cy:.5,span:.3})});
 tiny.api.pinch(1.5);a.equal(tiny.api.dive().k,1,'이미 그보다 가까운 구도에서는 다가가지 않는다');
});

test('1.3.182 움직임 줄이기에서는 더 다가가지 않고 벌린 그대로 멈춰 선다',()=>{
 globalThis.RidleyNative={};const F0=require(path.join(web,'engine.js'));
 const s=saved(F0);s.settings.reducedMotion=true;
 const w=boot(JSON.stringify(s),{view:JSON.stringify({mode:'spot',cx:.5,cy:.5,span:.5})}),cam=w.api.scene.camera;
 w.api.pinch(1.2);
 const v=w.api.dive();
 a.equal(v.k,1.2);a.equal(v.span,.5);
 w.glide(40);w.glide(40);a.ok(Math.abs(cam.span-.5/1.2)<1e-9);
});

test('핀치는 한 프레임에 한 번만 적용하고 홈으로 돌아오면 진입 대기를 즉시 해제한다',()=>{
 const w=boot('',{view:JSON.stringify({mode:'spot',cx:.5,cy:.5,span:.6})}),sc=w.api.scene;
 const moves=sc.moved;
 for(let i=1;i<=8;i++)w.api.pinch(1+i*.03);
 a.equal(sc.moved,moves);
 w.glide(33);
 a.equal(sc.moved,moves+1);
 a.equal(w.api.view().k,1.24);
 w.api.pinch(1.35);
 a.equal(w.api.dive().k,1.6);
 a.equal(w.api.view().k,1.35,'아직 그리지 않은 손가락 위치에서 진입을 시작한다');
 for(const ms of [33,300,200])w.glide(ms);
 a.equal(sc.paused,true);
 w.api.show(true,false,true);
 a.equal(w.api.diving(),false);
 a.equal(sc.paused,false);
 a.ok(w.running());
 a.ok(Math.abs(sc.camera.span-.6)<1e-9);
 a.equal(w.waiting(),0);
});

test('화면을 다시 켜면 진행 중이던 제스처와 앱 진입을 버리고 설정 구도부터 그린다',()=>{
 const w=boot('',{view:JSON.stringify({mode:'spot',cx:.5,cy:.5,span:.6})}),sc=w.api.scene;
 w.api.pinch(1.3);w.glide(33);
 a.equal(w.api.view().k,1.3);
 w.api.show(false,false,true);
 a.ok(Math.abs(sc.camera.span-.6)<1e-9,'화면이 꺼질 때 카메라를 되돌린다');
 w.api.pinch(1.3);
 w.api.show(true,false,true);w.glide(33);
 a.equal(w.api.view().k,1);
 w.api.dive();w.api.confirmEntry();
 for(const ms of [33,300,200,700])w.glide(ms);
 a.equal(w.due(),0,'비쳐 보이는 실제 앱 창에는 준비할 시간을 더 준다');
 a.equal(sc.paused,true);
 w.api.show(true,false,true);
 a.equal(w.api.diving(),false);a.equal(w.waiting(),0);
 a.equal(sc.paused,false);a.equal(w.api.view().k,1);
});

test('화면 전원과 처음 배경화면을 지정하고 돌아오는 길은 가시성 콜백에만 의존하지 않는다',()=>{
 const service=fs.readFileSync(path.join(java,'ForestWallpaperService.java'),'utf8'),main=fs.readFileSync(path.join(java,'MainActivity.java'),'utf8');
 a.match(service,/screenOn = !Intent\.ACTION_SCREEN_OFF\.equals\(intent\.getAction\(\)\);\s*if \(!screenOn\) MainActivity\.discardEntryView\(\);\s*choose\(null, true\);/);
 a.match(service,/filter\.addAction\(Intent\.ACTION_USER_PRESENT\);/);
 a.match(service,/return screenOn && \(!gameCoveringWallpaper \|\| locked\(\)\);/);
 a.match(service,/currentGesture != gesture \|\| !shown \|\| !screenOn \|\| locked\(\)\) return;/);
 a.match(service,/showPage\(on, becameVisible \|\| force\)/);
 a.match(main,/gameCoversWallpaper\(foreground && hasWindowFocus\(\) && !showingWallpaper\)/);
 a.match(main,/onWindowFocusChanged\(boolean hasFocus\) \{\s*super\.onWindowFocusChanged\(hasFocus\);\s*updateWallpaperCoverage\(\);/);
 a.match(main,/showingWallpaper = seeThrough;\s*updateWallpaperCoverage\(\);/);
});

test('다시 불러온 바탕화면은 새 그림을 완성한 뒤 한 번만 연결을 알린다',()=>{
 const w=boot(''),sc=w.api.scene;
 let attached=0;
 w.native.frameReady=()=>{attached++;};
 sc.lastDrawn=1000;
 w.api.show(true,false,true,true);
 w.glide(33);
 a.equal(attached,0,'돌아오기 전에 그린 프레임은 재사용하지 않는다');
 sc.lastDrawn=1033;
 w.glide(33);w.glide(33);
 a.equal(attached,1);
 w.api.show(false,false,false,true);
 sc.lastDrawn=1100;
 w.glide(33);
 a.equal(attached,1);
});

test('1.3.182 앱의 월드는 바탕화면과 같은 숲을 같은 화면 자리에 겹쳐 놓고, 거기서 한가운데를 붙든 채 더 다가간다',()=>{
 const Camera=require(path.join(web,'camera.js'));
 const world={x0:-.25,y0:-.25,x1:3.3,y1:5.02};
 const wall=new Camera(null,world,true);wall.resize(393,851);wall.setSpan(.6/1.6);wall.cx=.9;wall.cy=1.4;wall.clamp();
 // 앱의 월드 캔버스: 상태 표시줄 28px 아래에서 시작하는 화면의, 머리글 96px 아래. 높이도 다르다.
 const app=new Camera(null,world,true);app.resize(393,612);
 const behind={cx:wall.cx,cy:wall.cy,w:393,h:851,left:0,top:28+96};
 app.overlay(behind,wall.span);
 const same=(what)=>{for(const p of [{x:.9,y:1.4},{x:.8,y:1.25},{x:1.02,y:1.6},{x:.75,y:1.1}]){
  const on=wall.screen(p),inApp=app.screen(p);
  a.ok(Math.abs(on.x-(inApp.x+behind.left))<1e-6&&Math.abs(on.y-(inApp.y+behind.top))<1e-6,what+': '+JSON.stringify([p,on,inApp]));}};
 same('같은 숲이 같은 픽셀에');
 a.ok(Math.abs(app.scale-wall.scale)<1e-9,'배율도 같다');
 // 더 다가갈 때는 바탕화면의 한가운데에 있던 점이 화면에서 제자리에 있다
 const centre=wall.screen({x:wall.cx,y:wall.cy});
 app.overlay(behind,.6/1.9);
 const held=app.screen({x:wall.cx,y:wall.cy});
 a.ok(Math.abs(held.x+behind.left-centre.x)<1e-6&&Math.abs(held.y+behind.top-centre.y)<1e-6);
 a.ok(app.span<wall.span,'더 다가간 화면');
 // 폭이 다른 화면(옆에 시스템 막대가 있는 가로 화면)에서도 배율은 같다
 const side=new Camera(null,world,true);side.resize(345,612);
 side.overlay({...behind,left:48},wall.span);
 a.ok(Math.abs(side.scale-wall.scale)<1e-9);
 const q=wall.screen({x:.9,y:1.4}),r=side.screen({x:.9,y:1.4});a.ok(Math.abs(q.x-(r.x+48))<1e-6);
 // 화면 크기를 모르는 옛 셸에서는 가운데와 폭만 맞춘다(1.3.177의 동작)
 const old=new Camera(null,world,true);old.resize(393,612);old.overlay({cx:.9,cy:1.4},.4);
 a.ok(Math.abs(old.cx-.9)<1e-9&&Math.abs(old.cy-1.4)<1e-9&&Math.abs(old.span-.4)<1e-9);
 const kept=[old.cx,old.cy,old.z];old.overlay(null,.3);old.overlay({cx:NaN,cy:1},.3);old.overlay({cx:1,cy:1},0);
 a.deepEqual([old.cx,old.cy,old.z],kept,'이상한 값은 무시한다');
});

test('1.3.182 벌려 들어가는 길에는 시작 창도 앱의 지난 화면도 끼지 않는다: 진입 액티비티, 비쳐 보이는 창, 드러내기',()=>{
 const main=fs.readFileSync(path.join(java,'MainActivity.java'),'utf8'),service=fs.readFileSync(path.join(java,'ForestWallpaperService.java'),'utf8');
 const entry=fs.readFileSync(path.join(java,'EntryActivity.java'),'utf8'),app=fs.readFileSync(path.join(web,'forest-app.js'),'utf8');
 const manifest=fs.readFileSync(path.join(root,'app/src/main/AndroidManifest.xml'),'utf8'),styles=fs.readFileSync(path.join(root,'app/src/main/res/values/styles.xml'),'utf8');
 // 서비스는 진입 액티비티로 연다. 그 액티비티는 바깥에서 부를 수 없고, 바탕화면을 비치며 시작 창을 청하지 않는다
 a.match(service,/new Intent\(ForestWallpaperService\.this, EntryActivity\.class\);\s*enter\.addFlags\(Intent\.FLAG_ACTIVITY_NEW_TASK\);/);
 a.ok(!/enter\.addFlags\([^)]*RESET_TASK_IF_NEEDED/.test(service),'태스크 위에 얹혀야 한다');
 a.match(service,/ForestWallpaper\.dive\?ForestWallpaper\.dive\(\):ForestWallpaper\.view\(\)/);
 a.match(manifest,/<activity android:name="\.EntryActivity" android:exported="false" android:theme="@style\/EntryTheme"/);
 const theme=styles.slice(styles.indexOf('name="EntryTheme"'));
 for(const item of ['android:windowShowWallpaper">true','android:windowDisablePreview">true','android:windowBackground">@android:color/transparent'])a.ok(theme.includes(item),item);
 a.ok(!/windowIsTranslucent/.test(styles),'비쳐 보이는 액티비티로 두면 앱의 지난 화면이 그 아래로 드러난다');
 // 진입 액티비티는 런처와 같은 인텐트로 같은 태스크의 MainActivity를 앞으로 올리고 사라진다(둘이 되지 않게)
 a.match(entry,/getLaunchIntentForPackage\(getPackageName\(\)\)/);
 a.match(entry,/setFlags\(Intent\.FLAG_ACTIVITY_REORDER_TO_FRONT \| Intent\.FLAG_ACTIVITY_NO_ANIMATION\)/);
 a.match(entry,/startActivity\(main\);[\s\S]*finish\(\);\s*overridePendingTransition\(0, 0\);/);
 // 앱의 창: 진입을 기다리는 동안만 비쳐 보이고, 반드시 걷힌다(알림·시한·화면을 떠날 때)
 a.match(main,/if \(entryPending\(\)\) veil\(\);\s*long wait = settleWait\(\);[^\n]*\n\s*if \(wait > 0\) ui\.postDelayed\(openPage, wait\); else web\.loadUrl\(ORIGIN\);/);
 a.match(main,/protected void onStart\(\) \{ super\.onStart\(\); ui\.removeCallbacks\(idleClose\); if \(entryPending\(\)\) veil\(\); ForestWallpaperService\.appForeground\(true\); \}/);
 a.match(main,/protected void onStop\(\) \{ unveil\(false\); ForestWallpaperService\.appForeground\(false\); ui\.removeCallbacks\(idleClose\); ui\.postDelayed\(idleClose, IDLE_CLOSE\); super\.onStop\(\); \}/);
 a.match(main,/Runnable idleClose[\s\S]*?if \(!foreground && !isFinishing\(\) && ForestWallpaperService\.inUse\(\)\) finish\(\);/);   // 1.3.218: 바탕화면을 쓰는 동안 뒤에 둔 앱은 5분 뒤 닫는다
 a.match(main,/ui\.postDelayed\(unveilLate, loaded \? VEIL_WARM_MS : VEIL_COLD_MS\)/);
 a.match(main,/FLAG_SHOW_WALLPAPER/);a.match(main,/web\.setAlpha\(0f\)/);
 a.match(main,/@JavascriptInterface public void entryShown\(\)/);
 a.match(main,/RidleyApp\.entryRevealed && RidleyApp\.entryRevealed\(\)/);
 a.match(main,/\\"top\\":" \+ insetTop \+ ",\\"left\\":" \+ insetLeft/);
 // 앱 쪽: 구도를 놓은 뒤에 알리고, 드러난 뒤에 더 다가간다. 들어갈 수 없을 때도 창은 걷힌다
 a.match(app,/const WALL_FINAL=1\.9,WALL_LEAN_MS=800;/);
 a.match(app,/cam\.overlay\(behind,span\)/);
 a.match(app,/try\{if\(native\?\.entryShown\)\{native\.entryShown\(\);asked=true;\}\}catch\{\}/);
 a.match(app,/checkpointFinished,entryRevealed\}/);
 a.match(app,/\{if\(!entryBusy\)entryReady\(\);return false;\}/);
 a.match(app,/saveFailure\(\);entryReady\(\);return;/);a.match(app,/\}catch\(e\)\{entryReady\(\);\$\('welcome'\)\.hidden=true;/);
 for(const f of [main,service,entry])a.ok(!/->/.test(f.replace(/\/\/.*$/gm,'').replace(/\/\*[\s\S]*?\*\//g,'')),'람다 없음');
});

test('설치한 바탕화면의 실제 진행만 넘기며, 앱 복귀와 미리보기 전환 뒤 옛 틱은 버린다',()=>{
 const F=require(path.join(web,'engine.js')),s=saved(F),text=JSON.stringify(s);
 const w=boot(text,{stamp:'live:1'}),sent=[];
 w.native.publish=(token,json)=>{
  if(token!==w.native.__stamp)return false;
  sent.push(wake(F,json).worldTick);w.native.__save=json;return true;
 };
 for(let i=0;i<7;i++)w.pass(1000);
 a.deepEqual(sent,Array.from({length:7},(_,i)=>s.worldTick+1+i));
 const home=w.api.state();
 a.equal(wake(F,w.native.__save).sunlight.balance,home.sunlight.balance);
 w.api.show(false);w.pass(60000);a.equal(sent.length,7);
 w.native.__stamp='preview:2';w.api.show(true);w.pass(2000);a.equal(sent.length,7);
 w.native.__stamp='live:3';w.api.show(true);w.pass(1000);a.equal(sent.at(-1),s.worldTick+8);
 w.native.__stamp='busy:4';w.pass(1000);a.equal(sent.length,8);
 w.native.__save=text;w.native.__stamp='live:5';w.pass(1000);w.pass(1000);
 a.equal(sent.at(-1),s.worldTick+1,'앱이 복원한 숲에서 이어진다');
 for(const raw of ['', 'bad json',JSON.stringify({...s,started:false})]){
  const demo=boot(raw,{stamp:'live:7'});let writes=0;
  demo.native.publish=()=>{writes++;return true;};demo.pass(2000);a.equal(writes,0);
 }
});

test('앱이 숲을 맡는 동안 계산을 멈추고 권한을 넘겨받은 뒤에만 다시 계산한다',()=>{
 const s=saved(require(path.join(web,'engine.js'))),w=boot(JSON.stringify(s),{stamp:'busy:1',worker:true});
 w.worker.onmessage({data:{t:'ready'}});
 a.equal(w.worker.sent.at(-1).on,false);
 w.pass(2000);a.equal(w.api.state().worldTick,s.worldTick);
 w.native.__stamp='live:2';w.pass(250);
 a.equal(w.worker.sent.at(-1).on,true);
 const msg=w.worker.sent.filter(m=>m.t==='state').at(-1);
 const next=wake(w.F,w.native.__save);w.F.step(next,{visible:false});
 let raw;
 w.native.publish=(token,text)=>{a.equal(token,'live:2');raw=text;return true;};
 w.worker.onmessage({data:{t:'state',gen:msg.gen,text:JSON.stringify(next)}});
 a.equal(JSON.parse(raw).worldTick,s.worldTick+1);
 a.equal(w.api.state().worldTick,s.worldTick+1);
 w.api.show(false);a.equal(w.running(),false);
});

test('친구가 멈춰도 바탕화면 전체의 갱신 간격을 유지하고 절전 모드만 감속한다',()=>{
 const w=boot('',{view:JSON.stringify({mode:'spot',cx:.5,cy:.5,span:.7})});
 a.equal(w.api.scene.liveWallpaper,true);
 w.glide(12500);a.equal(w.api.scene.frameGap,33);
 w.api.tap(190,450);a.equal(w.api.scene.frameGap,33);
 w.glide(13000);a.equal(w.api.scene.frameGap,33);
 w.api.pinch(1.2);a.equal(w.api.scene.frameGap,33);
 w.api.show(true,true);w.api.tap(190,450);a.equal(w.api.scene.frameGap,66);
});

test('워커 오류와 앱 복귀가 겹쳐도 다음 인계에서 멈추지 않는다',()=>{
 const s=saved(require(path.join(web,'engine.js'))),w=boot(JSON.stringify(s),{stamp:'live:7',worker:true});
 w.worker.onmessage({data:{t:'ready'}});
 const input=w.worker.sent.find(m=>m.t==='state');
 w.native.__stamp='busy:8';
 w.worker.onmessage({data:{t:'fail',gen:input.gen}});
 a.equal(w.worker.sent.at(-1).on,false);a.equal(w.running(),true);
 w.native.__stamp='live:9';w.pass(250);
 a.equal(w.worker.sent.at(-1).on,true);a.equal(w.running(),false);
});

test('바탕화면 워커의 웅덩이 물장구와 친구의 답은 그 틱의 화면에만 이어지고 진행 저장에는 섞이지 않는다',()=>{
 globalThis.RidleyNative={};
 const F=require(path.join(web,'engine')),R=require(path.join(web,'after-rain'));
 const s=F.create(0,16);s.started=true;s.worldTick=8650;s.environment.tutorialDone=true;s.recruitment.nextAttempt=1e9;
 Object.assign(s.weather,{kind:'rain',remaining:25,wind:12,intensity:62,transition:0,rainEpoch:1});
 F.advance(s,33,{visible:false});
 const pool=R.rainPool(s,F.Objects.patch(s,'rock')),p=s.individuals[0];
 F.Objects.release(s,p,'interrupt');delete p.stroll;delete p.sleepHere;p.wetRecovery=false;
 const other={...F.clone(p),id:'rain-friend',name:'봉봉',species:'bonbon'};s.individuals.push(other);
 for(const [q,dx] of [[p,-.112],[other,.126]]){
  Object.assign(q,{x:pool.point.x+dx,y:pool.point.y+.017,B:56,nutrition:67,energy:83,mood:82,
   nextObjectChoice:s.worldTick+25,action:'wander',target:null,drinkCycle:false,shelter:{phase:'outside',since:s.worldTick}});
  delete q.objectNeeds;
 }
 F.pause(s,Date.now());
 for(const stamp of ['live:1','preview:1']){
  const w=boot(JSON.stringify(s),{stamp,worker:true});
  let now=0,tick,frame,published=null,reply=null;
  w.native.publish=(st,text)=>{published=text;return true;};
  const self={Forest:F,ForestAfterRain:R,importScripts(){},performance:{now:()=>now},postMessage:m=>{frame=structuredClone(m);},
   setInterval:fn=>{tick=fn;return 1;},clearInterval(){}};
  self.self=self;vm.runInNewContext(fs.readFileSync(path.join(web,'wallpaper-sim.js'),'utf8'),self);
  const send=data=>self.onmessage({data:structuredClone(data)});
  send(w.worker.sent[0]);w.worker.onmessage({data:frame});
  send(w.worker.sent[1]);send(w.worker.sent[2]);
  for(let i=0;i<9;i++){
   now+=1000;tick();a.equal(frame.t,'state');
   w.worker.onmessage({data:frame});
   const current=w.api.state(),play=w.api.scene.wallpaperRain(current);
   a.equal(current.worldTick,s.worldTick+i+1);
   a.equal(published,stamp.startsWith('live:')?frame.text:null);
   a.equal('rain' in current,false);a.equal(R.live(current),null);
   if(!frame.rain){a.equal(play,null);continue;}
   a.equal(play.pet,current.individuals.find(q=>q.id===frame.rain.pet));
   a.equal(play.companion,current.individuals.find(q=>q.id===frame.rain.companion));
   a.equal(play.pool.point.x,pool.point.x);
   a.equal(w.api.scene.wallpaperRain({...current}),null);
   if(play.replyAt===current.worldTick)reply=frame;
  }
  a.ok(reply,stamp);
  w.worker.onmessage({data:reply});
  a.equal(w.api.scene.wallpaperRain(w.api.state()),null,'늦게 온 답이 끝난 장면을 되살리지 않는다');
 }
});

test('숲 바탕화면 끄기는 시스템 선택기를 열고 홈이나 잠금 배경을 임의로 지우지 않는다',()=>{
 const main=fs.readFileSync(path.join(java,'MainActivity.java'),'utf8');
 const bridge=main.match(/@JavascriptInterface public void wallpaperPicker\(\) \{([\s\S]+?)\n        \}/)?.[1];
 a.ok(bridge);
 a.match(bridge,/runOnUiThread/);
 a.match(bridge,/new Intent\(Intent\.ACTION_SET_WALLPAPER\)/);
 a.match(bridge,/Settings\.ACTION_SETTINGS/);
 a.doesNotMatch(bridge,/\.clear\(|\.setBitmap\(|SAVE_QUEUE|leaveForest\(|publishWallpaper\(/);
});

test('바탕화면 재시도 중 정상 그림과 로딩 중인 그림은 다시 요청하지 않는다',async()=>{
 const requests=[],next=[];
 class Image{set src(url){requests.push({image:this,url});}}
 const Scene=vm.runInNewContext(fs.readFileSync(path.join(web,'scene.js'),'utf8')+'\nForestScene',{
  Forest:require(path.join(web,'engine.js')),ForestEffects:require(path.join(web,'world-effects.js')),
  ForestRig:{files:{}},Image,requestAnimationFrame:fn=>next.push(fn)
 });
 const sc=Object.assign(Object.create(Scene.prototype),{assets:{},prepareLitter(){}});
 const first=sc.load(),count=requests.length;
 a.ok(count>100);
 const last=requests[count-1];
 requests[0].image.onerror();
 for(const {image} of requests.slice(1,-1))image.onload();
 await a.rejects(first,/정원 그림/);
 const retry=sc.load();
 a.equal(requests.length,count+1);
 a.equal(requests[count].url,requests[0].url);
 a.equal(next.length,0);
 last.image.onload();requests[count].image.onload();
 await retry;
 a.equal(next.length,1);
 a.equal(sc.pendingImages.size,0);
 a.equal(Object.keys(sc.assets).length,count);
});

test('1.3.198 저장 검사를 못 넘는 1초는 보여 주기만 하고 넘기지 않으며, 다음 초부터 다시 넘긴다',()=>{
 // 고치기 전에는 그 1초에서 기록을 다시 읽어 1초 전으로 돌아갔고, 같은 초가 또 걸려 그 자리에서 맴돌았다.
 const F=require(path.join(web,'engine.js')),s=saved(F),text=JSON.stringify(s),valid=F.valid;
 try{
  const w=boot(text,{stamp:'live:1'}),sent=[];
  w.native.publish=(token,json)=>{sent.push(wake(F,json).worldTick);w.native.__save=json;return true;};
  F.valid=x=>{if(x.worldTick===s.worldTick+3||x.worldTick===s.worldTick+4)throw Error('그 초만 걸린다');return valid(x);};
  for(let i=0;i<7;i++)w.pass(1000);
  a.deepEqual(sent,[1,2,5,6,7].map(n=>s.worldTick+n));
  a.equal(w.api.state().worldTick,s.worldTick+7,'화면의 숲은 멈추지 않는다');
  a.equal(w.calls.filter(c=>c==='read').length,1,'기록을 다시 읽지 않는다');
 }finally{F.valid=valid;}
 // 워커도 같은 초를 hold로 돌려준다.
 const simSrc=fs.readFileSync(path.join(web,'wallpaper-sim.js'),'utf8');
 a.match(simSrc,/try\{F\.valid\(state\);\}catch\{sound=false;\}/);
 a.match(simSrc,/const frame=text\?\{t:'state',gen,text\}:\{t:'state',gen,state,\.\.\.\(writable\?\{hold:true\}:\{\}\)\};/);
 a.match(fs.readFileSync(path.join(web,'wallpaper.js'),'utf8'),/accept\(next,m\.text,m\.rain,m\.hold===true\)/);
});

test('바탕화면 구도를 처음 고를 때는 저장 전까지 추적을 유지하고 크기 조절은 위치를 덮어쓰지 않는다',()=>{
 const src=fs.readFileSync(path.join(web,'forest-app.js'),'utf8');
 const nodes=new Map(),$=id=>{
  if(!nodes.has(id))nodes.set(id,{classList:{add(){},remove(){}},focus(){},querySelector:$});
  return nodes.get(id);
 };
 let cfg={mode:'friend',friend:'f',sharp:true};
 const camera={cx:1.5,cy:.4,z:1,span:1,clamp(){},setOverview(){},setSpan(n){this.span=n},
  snapshot(){return {cx:this.cx,cy:this.cy,z:this.z};}};
 const context={$,state:{started:true,individuals:[{id:'f',active:true}]},
  scene:{camera,ready:true,measure(){},syncWorld(){},cameraChanged(){}},
  storySession:null,inspector:null,rec:null,wallFrame:null,openSettings(){},renderPage(){},
  switchTab(){},closeCard(){},notice(){},native:{wallpaperView:()=>JSON.stringify(cfg),
   setWallpaperView(raw){cfg=JSON.parse(raw);return true;}}};
 vm.runInNewContext(src.slice(src.indexOf('const WALL_KEY='),src.indexOf('/* 1.3.177 (user:',src.indexOf('function saveWallFrame('))),context);
 context.wallMode('spot');
 a.equal(cfg.mode,'friend');a.equal($('wall-frame-size').hidden,true);
 a.ok(Number.isFinite(camera.cx)&&Number.isFinite(camera.cy));
 context.closeWallFrame();
 a.deepEqual(cfg,{mode:'friend',friend:'f',sharp:true});
 context.wallMode('spot');camera.cx=2.15;camera.cy=.61;context.saveWallFrame(false);
 a.equal(cfg.mode,'spot');a.equal(cfg.cx,2.15);a.equal(cfg.cy,.61);
 context.wallMode('friend');context.beginWallFrame();
 a.equal($('wall-frame-size').hidden,false);a.equal($('[data-action=wall-frame-save]').hidden,true);
 camera.span=.72;camera.cx=1.9;context.saveWallFrame(true);
 a.deepEqual(cfg,{mode:'friend',friend:'f',sharp:true,cx:2.15,cy:.61,span:.72});
});

test('앱이 가린 뒤 settle은 다가가 멈춘 구도를 풀고 평소 구도로 한 장을 그린다',()=>{
 const src=fs.readFileSync(path.join(web,'wallpaper.js'),'utf8');
 const body=src.match(/function settle\(\)\{[\s\S]*?\n\}/)?.[0];
 a.ok(body,'settle exists');
 a.match(body,/if\(visible\)return false;/);                  // 보이는 동안에는 건드리지 않는다
 a.match(body,/dive=null;[\s\S]*pinchK=1;[\s\S]*apply\(\);[\s\S]*scene\.draw\(0\)/);
 a.doesNotMatch(body,/resizeBacking|LIGHT|SHARP|quality\(/);    // 해상도·화질은 바꾸지 않는다
 a.match(src,/globalThis\.ForestWallpaper=\{show,settle,/);
});
