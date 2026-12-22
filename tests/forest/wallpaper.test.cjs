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
 a.deepEqual(bridged,['read','stamp']);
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
function boot(save,{stamp='1'}={}){
 const calls=[];let now=1000,interval=null;const frames=[];
 const native=new Proxy({read(){calls.push('read');return native.__save;},stamp(){calls.push('stamp');return native.__stamp;}},
  {get(t,k){if((k in t)||k==='__save'||k==='__stamp')return t[k];calls.push('other:'+String(k));return undefined;},set(t,k,v){t[k]=v;return true;}});
 native.__save=save;native.__stamp=stamp;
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
 // 읽기와 저장 시각 확인 말고는 다리를 부르지 않는다. 넘겨받은 저장 문자열도 그대로다.
 a.deepEqual([...new Set(w.calls)].sort(),['read','stamp']);a.equal(w.native.__save,text);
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
 a.deepEqual([...new Set(w.calls)].sort(),['read','stamp']);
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
