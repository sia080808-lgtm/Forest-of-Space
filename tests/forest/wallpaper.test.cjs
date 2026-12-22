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

test('1.3.175 월페이퍼 서비스는 읽기 전용 다리만 내놓고, 매니페스트에 시스템 전용으로 등록된다',()=>{
 const service=fs.readFileSync(path.join(java,'ForestWallpaperService.java'),'utf8');
 const bridged=[...service.matchAll(/@JavascriptInterface public \w+ (\w+)\(/g)].map(m=>m[1]).sort();
 a.deepEqual(bridged,['read','stamp','view']);   // 1.3.177: 앱에서 고른 구도도 읽기만 한다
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
function boot(save,{stamp='1',view=''}={}){
 const calls=[];let now=1000,interval=null;const frames=[];
 const native=new Proxy({read(){calls.push('read');return native.__save;},stamp(){calls.push('stamp');return native.__stamp;},view(){calls.push('view');return native.__view||'';}},
  {get(t,k){if((k in t)||k==='__save'||k==='__stamp'||k==='__view')return t[k];calls.push('other:'+String(k));return undefined;},set(t,k,v){t[k]=v;return true;}});
 native.__save=save;native.__stamp=stamp;native.__view=view;
 globalThis.RidleyNative=native;                         // world.js가 시냇가를 여는 열쇠라 엔진을 읽기 전에 둔다
 const F=require(path.join(web,'engine.js')),Camera=require(path.join(web,'camera.js'));
 class Scene{constructor(canvas,getState){this.state=getState;this.camera=new Camera();this.camera.resize(393,851);this.ready=false;this.paused=false;this.display={};this.initialCamera={z:2,cx:9,cy:9};this.moved=0;}
  load(){this.ready=true;return {then:(ok)=>{ok();}};}
  syncWorld(){const b=F.World.viewBounds(this.state());this.camera.setWorld({x0:F.World.MAP_SIDES.x0,y0:b.y0,x1:F.World.MAP_SIDES.x1,y1:b.y1},true);}
  cameraChanged(){this.moved++;}}
 const box={Forest:F,ForestScene:Scene,RidleyNative:native,document:{getElementById:()=>({})},
  performance:{now:()=>now},setInterval:fn=>{interval=fn;return 1;},clearInterval:()=>{interval=null;},requestAnimationFrame:fn=>{frames.push(fn);return frames.length;},localStorage:{getItem:()=>{calls.push('localStorage');return null;}}};
 box.globalThis=box;
 vm.runInNewContext(fs.readFileSync(path.join(web,'wallpaper.js'),'utf8'),box);
 return {F,calls,api:box.ForestWallpaper,pass(ms){now+=ms;interval?.();},running:()=>!!interval,native,
  glide(ms){now+=ms;const run=frames.splice(0);for(const fn of run)fn(now);return run.length;},clock:()=>now};
}
function saved(F){const s=F.firstGarden(Date.now(),{starterVisit:false});s.started=true;for(let i=0;i<30;i++)F.step(s,{visible:true});F.pause(s,Date.now());return s;}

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
 a.equal(w.api.scene.temporaryCamera,true);a.equal(w.api.scene.initialCamera,undefined);a.equal(w.api.scene.frameGap,80);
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
 const z=cam.z;w.api.pinch(1.3);a.ok(Math.abs(cam.z-z*1.3)<1e-9);w.api.pinch(9);a.ok(cam.z<=z*1.35+1e-9);w.api.pinchEnd();a.equal(cam.z,z);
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
 a.ok(Math.abs(cam.span-.5/1.35)<1e-9);
 const v=w.api.view();
 a.deepEqual(Object.keys(v).sort(),['cx','cy','k','span']);a.equal(v.cx,.5);a.equal(v.cy,.5);a.equal(v.span,.5);a.equal(v.k,1.35);
 a.match(JSON.stringify(v),/^\{[0-9a-z":,.\-]+\}$/,'서비스가 통과시키는 글자만 쓴다');
 w.api.pinchEnd();a.ok(Math.abs(cam.span-.5)<1e-9);
 // 절전 모드에서는 절반만 그린다
 w.api.show(true,true);a.equal(sc.frameGap,160);w.api.show(true,false);a.equal(sc.frameGap,80);
 a.ok(w.api.state().worldTick>=tick0);
});

test('1.3.177 구도 설정과 진입 구도는 셸의 작은 설정으로 오가고, 앱은 바탕화면이 비추던 자리에서 열린다',()=>{
 const main=fs.readFileSync(path.join(java,'MainActivity.java'),'utf8'),service=fs.readFileSync(path.join(java,'ForestWallpaperService.java'),'utf8');
 const app=fs.readFileSync(path.join(web,'forest-app.js'),'utf8'),html=fs.readFileSync(path.join(web,'index.html'),'utf8');
 for(const method of ['wallpaperView','setWallpaperView','entryView'])a.match(main,new RegExp('@JavascriptInterface public \\w+ '+method+'\\('),method);
 a.match(main,/json\.length\(\) > 400\) return false/);                         // 구도 설정은 짧은 글 하나다
 a.match(main,/elapsedRealtime\(\) - entryAt < 15000/);                           // 넘겨받은 구도는 몇 초 뒤 버린다
 a.match(service,/if \(framing\(value\)\) MainActivity\.offerEntryView\(value\);\s*launch\(\);/);
 a.match(service,/COMMAND_TAP\.equals\(action\)/);a.match(service,/onOffsetsChanged/);a.match(service,/isPowerSaveMode/);
 // 저장 파일에는 넣지 않는다(기기 설정)
 a.ok(!/commit\([^)]*wall/i.test(app));a.match(app,/native\.setWallpaperView\(raw\)/);
 // 켤 때와 돌아올 때 모두 진입 구도를 확인하고, 하던 일이 있으면 건드리지 않는다
 a.match(app,/if\(!enterFromWallpaper\(\)&&!\$\('welcome'\)\.hidden\)welcomeStart\(\);/);
 a.match(app,/update\(\);enterFromWallpaper\(\);\}/);
 a.match(app,/if\(!v\|\|!ready\|\|!state\?\.started\|\|storageFailed\|\|storySession\|\|inspector\|\|editor\|\|seasonShot\|\|wallFrame\|\|rec\|\|carry\.session/);
 a.match(html,/<div id="wall-frame"[^>]*hidden>/);
 for(const action of ['wall-frame-cancel','wall-frame-size','wall-frame-save'])a.ok(html.includes('data-action="'+action+'"')&&app.includes("'"+action+"'"),action);
});

