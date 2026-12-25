'use strict';
// 작은 생물 톡 치기 검수. 실제 앱을 휴대폰 크기 Chromium에 띄우고 1배속으로 한 장씩(초당 30장) 넘기며 진짜 터치를 보낸다.
//   node tools/creature-taps-review.cjs <출력 폴더> [장면…] [--spots]
// 장면마다 저장은 관리자 기능과 엔진으로 만든다. 화면에 더하는 것은 손가락 자리를 알리는 동그라미뿐이다.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),{execFileSync}=require('node:child_process');
const {chromium}=require('playwright');
const web=path.resolve(process.env.WEB||path.join(__dirname,'../app/src/main/assets/web'));
const F=require(path.join(web,'engine.js')),admin=require(path.join(web,'admin.js'));
const args=process.argv.slice(2),out=path.resolve(args[0]||'build/taps'),onlySpots=args.includes('--spots');
const run=(s,...a)=>admin.run(F,s,...a),E=F.Environment,W=F.World;
const FPS=30,STEP=1000/FPS+.01;
function base(season=1,time='noon',weather='sun'){
 const s=F.create(1782530000000,17);s.started=true;s.environment.tutorialDone=true;
 s.deviceId='a1c582df-44d0-4225-96c2-1f557ca5ab69';
 for(const area of W.ADMIN_AREAS)if(!W.areaOpen(s,area))run(s,'area',area,true);
 run(s,'season',season);run(s,'time',time);run(s,'weather',weather);
 s.weather.wind=s.environment.windFrom=s.environment.windTarget=6;
 return s;
}
const day=(s,n)=>{s.worldTick+=n*1200;return s;};
const at=(s,t)=>{const d=t-E.dayTime(s);s.worldTick+=d;s.environment.calendar.start+=d;return s;};
const life=(s,kind)=>s.world.lake.life.filter(o=>o.kind===kind);
const lake=()=>{
 const s=day(base(1),1);at(s,300);run(s,'fillLake');
 if(!life(s,'tadpole').length)s.world.lake.life.push({id:'life'+ ++s.world.lake.nextLifeId,kind:'tadpole',x:1.62,y:.62,born:s.worldTick,n:4});
 return s;
};
// 친구 하나가 바람들판을 걷고 있어야 멧새와 도마뱀이 나온다.
const walker=(s,x,y0,y1)=>{
 s.sunlight.balance=500;F.placeStreamCrossing(s,{x:1.58,y:2.43});
 const p=s.individuals[0];F.relocate(s,p.id,F.Space.placement(s,p.id,{x,y:y0},true,{meadow:true}));
 Object.assign(p,{action:'wander',target:null,objectTask:null,nextObjectChoice:s.worldTick+400,B:50,nutrition:50});
 p.stroll={x,y:y1,since:s.worldTick,deadline:s.worldTick+220,linger:20};return s;
};
const steps=(s,n)=>{for(let i=0;i<n;i++)F.step(s,{visible:true});return s;};
const until=(s,fn,n=2400)=>{for(let i=0;i<n&&!fn(s);i++)F.step(s,{visible:true});return s;};
const pest=(kind,season=1)=>{const s=base(season);s.patches.find(z=>z.id==='litter').O=12;run(s,'creature',kind,s.individuals[0].id);return s;};
const LAKE={x:2.25,y:.56};
// kind: 누를 생물, look: 처음 카메라, z: 배율, off: 생물에서 얼마나 떨어져 누를지(세계 픽셀), sec: 누른 뒤 길이
const scenes={
 strider:{kind:'strider',make:lake,look:s=>life(s,'strider')[0],z:2.2,off:[-7,5],sec:4},
 frog:{kind:'frog',make:lake,wait:'frog',look:s=>life(s,'frog')[0],z:2.2,off:[2,-2],sec:4.6},
 carp:{kind:'carp',make:lake,look:()=>LAKE,z:1.55,off:[58,26],sec:5.4},
 catfish:{kind:'catfish',make:()=>at(lake(),700),look:()=>LAKE,z:1.7,off:[-10,8],sec:5},
 tadpole:{kind:'tadpole',make:lake,look:s=>life(s,'tadpole')[0],z:2.4,off:[0,0],sec:2.8},
 beetle:{kind:'beetle',make:lake,look:s=>life(s,'beetle')[0],z:2.4,off:[-4,3],sec:4},
 dragonfly:{kind:'dragonfly',make:lake,look:s=>life(s,'dragonfly')[0],z:2.1,off:[-4,3],sec:3.4},
 snail:{kind:'snail',make:lake,look:s=>life(s,'snail')[0],z:2.6,off:[3,2],sec:4.2},
 larva:{kind:'larva',make:lake,look:s=>life(s,'larva')[0],z:2.6,off:[4,2],sec:3.8},
 firefly:{kind:null,make:()=>{const s=base(1);run(s,'fireflies');return s;},look:()=>({x:1.75,y:.36}),z:1,tap:{x:1.75,y:.36},sec:4},
 shorebird:{kind:'shore-bird',make:()=>{const s=lake();return at(s,60);},wait:'shore-bird',look:()=>LAKE,z:2.2,off:[3,0],sec:2.6},
 nest:{kind:'ant-nest',make:()=>pest('ant'),look:s=>s.objects.creatures.groups.find(g=>g.kind==='ant').nest,z:2.4,off:[0,0],sec:5.4},
 springtail:{kind:'springtail',make:()=>{const s=base(1);for(let i=0;i<4&&!F.Litter.piles(s).length;i++)run(s,'floorLeaves');run(s,'creature','spring',s.individuals[0].id);return s;},
  look:s=>F.Litter.pile(s,s.objects.creatures.groups.find(g=>g.kind==='springtail').pile),z:2.6,off:[0,0],sec:2.9},
 pillbug:{kind:'pillbug',make:()=>{const s=base(1);s.neighbor={...s.neighbor,stage:'visiting'};const p=s.individuals[0];F.relocate(s,p.id,F.Space.placement(s,p.id,{x:.2,y:.95},true));p.nextObjectChoice=s.worldTick+60;return s;},look:s=>W.pillbugPoint(s)||{x:.5,y:.5},z:2.6,off:[-5,0],sec:6.3},
 rove:{kind:'rove',make:()=>{const s=pest('soilmite');const g=s.objects.creatures.groups.find(g=>g.kind==='soilmite');g.kind='rove';g.hide='litter';return s;},look:s=>s.patches.find(z=>z.id==='litter'),z:2.6,off:[-3,0],sec:3.3,phase:[14,.4]},
 hedgehog:{kind:'hedgehog',make:()=>until(at(day(base(2),1),545),s=>E.dayTime(s)>=566),wait:'hedgehog',look:()=>({x:1.1,y:1.8}),z:2.2,off:[-5,0],sec:4.4},
 squirrel:{kind:'squirrel',make:()=>at(day(base(2),0),58),wait:'squirrel',look:()=>({x:1.1,y:1.9}),z:2.2,off:[-5,0],sec:2.6},
 butterfly:{kind:'butterfly',make:()=>at(day(base(1),1),303),wait:'butterfly',look:()=>({x:.55,y:1.76}),z:2.2,off:[-4,2],sec:2.4},
 grasshopper:{kind:'grasshopper',make:()=>at(day(base(1),2),240),wait:'grasshopper',look:()=>({x:.55,y:1.76}),z:2.2,off:[0,0],sec:1.6},
 gobi:{kind:'gobi',make:()=>{const s=steps(at(day(base(1),1),300),2);for(const [i,a] of s.world.meadowGobi.actors.entries())if(i<3){a.x=1.5+i*.09;a.y=4.33+i%2*.03;a.mode='roam';a.from=null;a.goal=null;a.until=s.worldTick+30;}return s;},pick:2,look:()=>({x:1.62,y:4.34}),z:2.2,off:[0,-4],sec:4},
 bunting:{kind:'bunting',make:()=>walker(at(day(base(2),1),200),1.58,3.2,4.75),wait:'bunting',stop:true,look:()=>({x:1.58,y:3.7}),z:1.35,off:[0,0],sec:3.4},
 lizard:{kind:'lizard',make:()=>walker(at(day(base(1),1),200),.86,3.3,4.2),wait:'lizard',stop:true,prep:"const m=Q.sc.windMeadowLizard;if(m){m.sites=(m.sites||[]).filter(s=>s.wall);if(m.visit&&!m.visit.site.wall)delete m.visit;m.next=Math.min(m.next,Q.s.worldTick);if(m.visit){const p=Q.s.individuals[0];delete p.stroll;delete p.walkPlan;p.nextObjectChoice=Q.s.worldTick+90;p.motion=null;}}",ready:"Q.sc.windMeadowLizard?.visit?.action?.phase==='bask'",look:()=>({x:.5,y:3.46}),z:1.9,off:[0,0],sec:2.4},
 dudeogi:{kind:'dudeogi',make:()=>until(at(day(base(1),1),60),s=>{const d=s.world.bambooLife?.dudeogi;return d&&['idle','sniff'].includes(d.mode)&&Math.abs(d.x-F.BambooGrove.trailX(d.y))<.07;},700),look:s=>s.world.bambooLife?.dudeogi||{x:1.5,y:-1.5},z:1.7,off:[4,-8],sec:2.8},
 mouse:{kind:'mouse',make:()=>until(at(day(base(1),1),700),s=>s.world.bambooLife?.mouse?.length),look:s=>s.world.bambooLife?.mouse?.[0]||{x:1.5,y:-1.5},z:2,off:[0,0],sec:2.6},
 stick:{kind:'stick',make:()=>{const s=until(at(day(base(1),1),300),s=>s.world.bambooLife?.stick?.length);run(s,'time','noon');run(s,'weather','sun');return s;},look:s=>s.world.bambooLife?.stick?.[0]||{x:1.5,y:-1.5},z:2.4,off:[0,0],sec:3.8},
 landsnail:{kind:'land-snail',make:()=>{const s=at(day(base(1),1),420);s.weather.lastRainEnd=s.worldTick-92;return s;},wait:'land-snail',look:()=>({x:.6,y:1.8}),z:2.4,off:[3,-2],sec:4.5},
 riversnail:{kind:'creek-river-snail',make:()=>{const s=at(day(base(1),1),420);s.weather.lastRainEnd=s.worldTick-40;return s;},wait:'creek-river-snail',look:()=>({x:1.5,y:2.4}),z:2.4,off:[3,-2],sec:4.3},
 minnow:{kind:'creek-minnow',make:()=>at(day(base(1),1),300),look:()=>({x:1.46,y:2.45}),z:1.9,off:[4,3],sec:3},
 crayfish:{kind:'creek-crayfish',make:()=>at(day(base(1),1),555),wait:'creek-crayfish',look:()=>({x:1.6,y:2.4}),z:2.1,off:[4,-3],sec:3.2},
 kingfisher:{kind:'creek-kingfisher',make:()=>at(day(base(1),1),40),wait:'creek-kingfisher',look:()=>({x:1.2,y:2.3}),z:2.1,off:[3,0],sec:2.4}
};
const names=args.slice(1).filter(a=>!a.startsWith('--'));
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
async function film(browser,name){
 const sc=scenes[name],save=sc.make();
 F.valid(save);
 const page=await browser.newPage({viewport:{width:393,height:700},isMobile:true,hasTouch:true,deviceScaleFactor:2});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(s=>{
  s.savedAt=Date.now();localStorage.setItem('forest-of-space-v1',JSON.stringify(s));
  // 앱의 화면 루프를 그대로 쓰되, 준비가 끝나면 시계를 손으로 넘긴다.
  const raf=window.requestAnimationFrame.bind(window);let queue=[];
  window.requestAnimationFrame=fn=>window.__manual?queue.push(fn):raf(t=>window.__manual?queue.push(fn):(window.__t=t,fn(t)));
  window.__step=dt=>{window.__t+=dt;const now=queue;queue=[];for(const fn of now)fn(window.__t);};
 },save);
 await page.goto('http://127.0.0.1:'+server.address().port+'/',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.Q?.sc.ready,null,{timeout:60000});
 await page.locator('#enter').click();
 await page.waitForFunction(()=>document.getElementById('welcome').hidden,null,{timeout:60000});
 const look=sc.look(save);
 await page.evaluate(({look,z})=>{
  window.__manual=true;
  const cam=Q.sc.camera;cam.setOverview?.(false);
  window.__aim=(x,y,k)=>{Object.assign(cam,{cx:x,cy:y,z:k,overview:false});cam.clamp();Q.sc.cameraChanged();};
  __aim(look.x,look.y,z);
 },{look,z:sc.z});
 await page.waitForTimeout(60);
 const spotsOf=()=>page.evaluate(()=>(Q.sc.creatureTaps?.spots||[]).map(q=>({kind:q.kind,id:q.id,x:q.x/Q.sc.w,y:q.y/Q.sc.h})));
 const step=n=>page.evaluate(({n,dt})=>{for(let i=0;i<n;i++)__step(dt);},{n,dt:STEP});
 await step(8);
 let spots=await spotsOf(),spot=spots.find(q=>q.kind===sc.kind&&(sc.pick==null||q.id===sc.pick));
 for(let i=0;i<(sc.wait?90:12)&&sc.kind&&!spot;i++){
  if(sc.wait==='frog')await page.evaluate(z=>{const o=Q.s.world.lake.life.filter(o=>o.kind==='frog').find(o=>o.tx==null)||Q.s.world.lake.life[0];__aim(o.x,o.y,z);},sc.z);
  if(sc.prep)await page.evaluate(sc.prep);
  await step(20);spots=await spotsOf();spot=spots.find(q=>q.kind===sc.kind);}
 if(onlySpots||sc.kind&&!spot){
  if(process.env.PROBE)console.log(await page.evaluate(process.env.PROBE));
  console.log(name,spot?'ok':'MISSING',[...new Set(spots.map(q=>q.kind))].join(','),errors.slice(0,2).join('|'),await page.evaluate(()=>Forest.Environment.dayTime(Q.s)+' '+Forest.Environment.calendar(Q.s).id+' '+Q.s.weather.kind));
  if(!onlySpots||!spot)await page.screenshot({path:path.join(out,name+'-missing.png')});
  await page.close();return;
 }
 await page.addStyleTag({content:'#select-card,#hint,#overlap-picker,.toast{display:none!important}#tap-dot{position:fixed;z-index:9999;width:46px;height:46px;margin:-23px;border-radius:50%;pointer-events:none;background:rgba(40,46,36,.26);border:2px solid rgba(255,253,244,.9);box-sizing:border-box;opacity:0}'});
 await page.evaluate(()=>{const d=document.createElement('div');d.id='tap-dot';document.body.append(d);});
 if(sc.phase)for(let i=0;i<14;i++){const p=await page.evaluate(()=>Q.sc.phase);if((p+1.7)%sc.phase[0]<1.2)break;await step(30);}
 if(sc.ready)for(let i=0;i<40&&!await page.evaluate(sc.ready);i++)await step(12);
 if(sc.stop)await page.evaluate(()=>{const p=Q.s.individuals[0];delete p.stroll;delete p.walkPlan;p.nextObjectChoice=Q.s.worldTick+60;p.motion=null;});
 const point=sc.tap||spot;
 await page.evaluate(({x,y,z})=>__aim(x,y,z),{...point,z:sc.z});
 await step(sc.stop?8:24);
 const dir=path.join(out,name);fs.rmSync(dir,{recursive:true,force:true});fs.mkdirSync(dir,{recursive:true});
 let frame=0;
 const shoot=async()=>{await step(1);await page.screenshot({path:path.join(dir,String(frame++).padStart(4,'0')+'.jpg'),type:'jpeg',quality:92});};
 const find=async()=>{const all=(await spotsOf()).filter(q=>q.kind===sc.kind);return all.find(q=>q.id===spot?.id)||all[0]||spot||point;};
 if(sc.kind){const q=await find();await page.evaluate(({x,y,z})=>__aim(x,y,z),{x:q.x,y:q.y,z:sc.z});await step(2);}
 for(let i=0;i<(sc.stop?12:20);i++)await shoot();
 let screen;
 const aimDot=async()=>{screen=await page.evaluate(({x,y,off})=>{
  const sc=Q.sc,p=sc.camera.screen({x:x+off[0]/sc.w,y:y+off[1]/sc.h}),r=sc.canvas.getBoundingClientRect(),d=document.getElementById('tap-dot');
  const q={x:p.x+r.left,y:p.y+r.top};d.style.left=q.x+'px';d.style.top=q.y+'px';return q;
 },{...sc.kind?await find():point,off:sc.off||[0,0]});};
 const dot=(o,k)=>page.evaluate(({o,k})=>{const d=document.getElementById('tap-dot');d.style.opacity=o;d.style.transform='scale('+k+')';},{o,k});
 for(let i=0;i<7;i++){await aimDot();await dot(i/6,1.5-.5*i/6);await shoot();}
 await aimDot();
 await page.touchscreen.tap(screen.x,screen.y);
 const active=await page.evaluate(()=>[...(Q.sc.creatureTaps?.active.keys()||[])]);
 for(let i=0;i<sc.sec*FPS;i++){if(i<9)await dot(1-i/8,1+.35*i/8);await shoot();}
 console.log(name,'tapped',active.join(' ')||'-',frame+'f',errors.join('|')||'no errors');
 await page.close();
 execFileSync('ffmpeg',['-y','-loglevel','error','-framerate',String(FPS),'-i',path.join(dir,'%04d.jpg'),'-c:v','libx264','-crf','18','-pix_fmt','yuv420p',path.join(out,name+'.mp4')]);
}
(async()=>{
 fs.mkdirSync(out,{recursive:true});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch(),todo=(names.length?names:Object.keys(scenes)).slice();
 try{await Promise.all(Array.from({length:Number(process.env.JOBS||4)},async()=>{for(let n;n=todo.shift();)try{await film(browser,n);}catch(e){console.log(n,'ERROR',e.message.split('\n')[0]);}}));}
 finally{await browser.close();server.close();}
})();
