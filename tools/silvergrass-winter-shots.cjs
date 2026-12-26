'use strict';
/* 겨울 억새 화면 검수. 실제 앱을 휴대폰 크기 Chromium에 띄워 찍는다(안드로이드 실기기가 아니다).
     node tools/silvergrass-winter-shots.cjs <출력 폴더> [장면…]
   장면 이름에 forced 가 붙은 것은 더미의 상태를 손으로 정해 놓은 것이고, natural 은 엔진을 그대로 돌려 생긴 것이다. */
const fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const web=path.resolve(path.join(__dirname,'../app/src/main/assets/web'));
const F=require(path.join(web,'engine.js')),admin=require(path.join(web,'admin.js'));
const out=path.resolve(process.argv[2]||'build/silvergrass'),only=process.argv.slice(3);
const run=(s,...a)=>admin.run(F,s,...a),E=F.Environment,W=F.World,L=F.Litter;
function base(season,into=300,weather='sun'){
 const s=F.create(1782530000000,17);s.started=true;s.environment.tutorialDone=true;s.recruitment.nextAttempt=1e9;
 s.deviceId='a1c582df-44d0-4225-96c2-1f557ca5ab69';s.sunlight.balance=500;
 for(const area of W.ADMIN_AREAS)if(!W.areaOpen(s,area))run(s,'area',area,true);
 F.placeStreamCrossing(s,{x:1.58,y:2.43});
 s.environment.calendar.start=s.worldTick-(season*E.SEASON_LEN+into);
 run(s,'weather',weather);s.weather.wind=s.environment.windFrom=s.environment.windTarget=10;
 return s;
}
const steps=(s,n)=>{for(let i=0;i<n;i++)F.step(s,{visible:true});return s;};
const until=(s,fn,n=3000)=>{for(let i=0;i<n&&!fn(s);i++)F.step(s,{visible:true});return s;};
const heaps=s=>L.piles(s).filter(p=>p.kind==='silvergrass');
const VIEW={x:1.56,y:3.62};
// 세 단계를 나란히: 엔진이 만든 더미 하나에, 같은 모양의 더미 둘을 손으로 더한다.
function stages(){
 const s=until(base(3,10,'cloud'),s=>heaps(s).length>0,1500),p=heaps(s)[0];
 const spots=[{x:p.x-.20,y:p.y+.05},{x:p.x+.20,y:p.y+.04}],sets=[{O:5,U:0,put:5},{O:2.5,U:2.5,put:5},{O:0,U:3,put:5}];
 Object.assign(p,sets[1]);
 for(const [k,q] of spots.entries()){
  const z={...p,...sets[k?2:0],id:'pile:9'+k,x:q.x,y:q.y,sector:L.sectorOf(q),look:(p.look+1+k)%3};
  if(!L.piles(s).some(o=>o.sector===z.sector))s.objects.litter.piles.push(z);
 }
 for(const q of s.individuals){q.x=.6;q.y=.6;}
 return {s,look:p};
}
const scenes={
 'forced-stages':{make:stages,z:2.6},
 'natural-leaves':{make:()=>{const s=until(base(3,10,'cloud'),s=>L.leaves(s).filter(l=>l.kind==='silvergrass').length>=3,1500);return {s,look:L.leaves(s).find(l=>l.kind==='silvergrass')};},z:2.6},
 'natural-heap':{make:()=>{const s=until(base(3,10,'cloud'),s=>heaps(s).length>0,1500);return {s,look:heaps(s)[0]};},z:2.6},
 'season-summer':{make:()=>({s:base(1,1800),look:VIEW}),z:1},
 'season-autumn-early':{make:()=>({s:base(2,1200),look:VIEW}),z:1},
 'season-autumn-late':{make:()=>({s:base(2,3000),look:VIEW}),z:1},
 'season-winter':{make:()=>({s:base(3,1800),look:VIEW}),z:1},
 'season-winter-snow':{make:()=>({s:steps(base(3,600,'snow'),500),look:VIEW}),z:1},
 'season-spring-early':{make:()=>({s:base(4,400),look:VIEW}),z:1},
 'season-spring':{make:()=>({s:base(4,2000),look:VIEW}),z:1},
 'winter-close':{make:()=>({s:base(3,1800),look:{x:1.2,y:3.75}}),z:2.2},
 'summer-close':{make:()=>({s:base(1,1800),look:{x:1.2,y:3.75}}),z:2.2}
};
const app=fs.readFileSync(path.join(web,'forest-app.js'),'utf8'),boot='async function boot(){';
const exposed=app.replace(boot,'window.Q={sc:scene,get s(){return state},set s(v){state=v},update};'+boot);
const files=new Map();
(function walk(dir,rel){for(const f of fs.readdirSync(dir,{withFileTypes:true})){const r=rel+f.name;f.isDirectory()?walk(path.join(dir,f.name),r+'/'):files.set('/'+r,path.join(dir,f.name));}})(web,'');
const types={js:'text/javascript;charset=utf-8',css:'text/css;charset=utf-8',html:'text/html;charset=utf-8',mp3:'audio/mpeg',wav:'audio/wav',ogg:'audio/ogg',jpg:'image/jpeg',png:'image/png',webp:'image/webp',woff2:'font/woff2'};
const server=http.createServer((req,res)=>{
 const url=req.url.split('?')[0],file=files.get(url==='/'?'/index.html':decodeURI(url));
 if(!file){res.writeHead(404);res.end();return;}
 res.setHeader('Content-type',types[file.split('.').at(-1)]||'application/octet-stream');
 if(url==='/forest-app.js')res.end(exposed);else fs.createReadStream(file).pipe(res);
});
async function shoot(browser,name){
 const sc=scenes[name],{s:save,look}=sc.make();
 F.valid(save);
 const page=await browser.newPage({viewport:{width:393,height:700},isMobile:true,hasTouch:true,deviceScaleFactor:2});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(s=>{
  s.savedAt=Date.now();localStorage.setItem('forest-of-space-v1',JSON.stringify(s));
  const raf=window.requestAnimationFrame.bind(window);let queue=[];
  window.requestAnimationFrame=fn=>window.__manual?queue.push(fn):raf(t=>window.__manual?queue.push(fn):(window.__t=t,fn(t)));
  window.__step=dt=>{window.__t+=dt;const now=queue;queue=[];for(const fn of now)fn(window.__t);};
 },save);
 await page.goto('http://127.0.0.1:'+server.address().port+'/',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.Q?.sc.ready,null,{timeout:60000});
 await page.locator('#enter').click();
 await page.waitForFunction(()=>document.getElementById('welcome').hidden,null,{timeout:60000});
 await page.evaluate(({look,z})=>{
  window.__manual=true;
  const cam=Q.sc.camera;cam.setOverview?.(false);
  Object.assign(cam,{cx:look.x,cy:look.y,z,overview:false});cam.clamp();Q.sc.cameraChanged();
 },{look,z:sc.z});
 await page.addStyleTag({content:'#select-card,#hint,#overlap-picker,.toast{display:none!important}'});
 const step=(n,dt=33.4)=>page.evaluate(({n,dt})=>{for(let i=0;i<n;i++)__step(dt);},{n,dt});
 await step(12);
 const frames=sc.frames||1;
 for(let i=0;i<frames;i++){
  await page.screenshot({path:path.join(out,name+(frames>1?'-'+String(i).padStart(3,'0'):'')+'.png')});
  if(frames>1)await step(sc.every||3);
 }
 const info=await page.evaluate(()=>({season:Forest.Environment.calendar(Q.s).id,into:Forest.Environment.calendar(Q.s).into,heaps:Forest.Litter.piles(Q.s).filter(p=>p.kind==='silvergrass').map(p=>[+p.O.toFixed(2),+p.U.toFixed(2),p.look]),
  blades:Forest.Litter.leaves(Q.s).filter(l=>l.kind==='silvergrass').length,flights:Forest.Litter.silverFlights(Q.s).length}));
 console.log(name,JSON.stringify(info),errors.length?'ERRORS '+errors.slice(0,3).join(' | '):'');
 await page.close();
}
(async()=>{
 fs.mkdirSync(out,{recursive:true});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch();
 for(const name of only.length?only:Object.keys(scenes))await shoot(browser,name);
 await browser.close();server.close();
})().catch(e=>{console.error(e);process.exit(1);});
