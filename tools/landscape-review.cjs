'use strict';
// Run outside the app. The loopback server exposes the scene only to this test browser.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const web=path.resolve(process.env.WEB||path.join(__dirname,'../app/src/main/assets/web'));
const out=path.resolve(process.argv[2]||'build/landscape');
const engine=process.env.SOURCE?path.resolve(process.env.SOURCE):web;
const F=require(path.join(engine,'engine.js')),admin=require(path.join(engine,'admin.js'));
const seed=F.create(1782530000000,17);
seed.started=true;
seed.deviceId='a1c582df-44d0-4225-96c2-1f557ca5ab69';
for(const area of F.World.ADMIN_AREAS)if(!F.World.areaOpen(seed,area))admin.run(F,seed,'area',area,true);
const src=require('./landscape-fixture.cjs')(F,seed);
// Season, day, time, zoom, center X/Y, weather. Out-of-bounds values request the real camera limits.
const shots={
 bamboo:[1,1,'noon',0,1.525,-10],meadow:[1,1,'noon',0,1.525,10],
 bambooMid:[1,1,'noon',.6,1.58,-2],meadowMid:[1,1,'noon',.6,1.58,4.1],
 bambooClose:[1,2,'morning',1.1,1.628,-2.17],meadowClose:[2,2,'dusk',1.04,1.55,4.19],
 bambooNight:[1,2,'night',0,1.525,-10],meadowDusk:[2,2,'dusk',0,1.525,10],
 bambooWinter:[3,3,'noon',0,1.525,-10],meadowWinter:[3,3,'noon',0,1.525,10],
 bambooOver:[1,1,'noon',0,1.525,-10],meadowOver:[1,1,'noon',0,1.525,10],
 bambooDetail:[1,1,'noon',1.6,1.628,-2.17],meadowDetail:[1,1,'noon',1.6,1.55,4.19],
 meadowNight:[1,2,'night',0,1.525,10],bambooRain:[1,2,'noon',0,1.525,-10,'rain'],meadowRain:[1,2,'noon',0,1.525,10,'rain']
};
const live=process.argv.includes('--live');
const names=process.argv.slice(3).filter(v=>v!=='--live');
const cases=names.length?names:live?['meadow','bamboo']:Object.keys(shots);
for(const name of cases)assert.ok(Object.hasOwn(shots,name),'Unknown view '+name);

const app=fs.readFileSync(path.join(web,'forest-app.js'),'utf8');
const boot='async function boot(){',loop='function tick(now){requestAnimationFrame(tick);';
assert.ok(app.includes(boot)&&app.includes(loop),'Check the app entry points before taking captures.');
const exposed=app.replace(boot,'window.Q={sc:scene,get s(){return state},set s(v){state=v},update};'+boot);
const server=http.createServer((req,res)=>{
 const f=req.url.slice(1).split('?')[0]||'index.html',file=path.resolve(web,f);
 if(!file.startsWith(web+path.sep)||!fs.statSync(file,{throwIfNoEntry:false})?.isFile()){
  res.writeHead(404);res.end();return;
 }
 const types={js:'text/javascript',css:'text/css',html:'text/html',mp3:'audio/mpeg',wav:'audio/wav',ogg:'audio/ogg',
  jpg:'image/jpeg',png:'image/png',webp:'image/webp',woff2:'font/woff2'};
 const t=types[file.split('.').at(-1)]||'application/octet-stream';
 res.setHeader('Content-type',t+(t.startsWith('text')?';charset=utf-8':''));
 if(f==='forest-app.js'){res.end(live?exposed:exposed.replace(loop,loop+'if(window.Q?.freeze)return;'));return;}
 fs.createReadStream(file).pipe(res);
});
async function sample(page){
 // Real loop, 1x, no inspector, no image capture within the timed interval.
 await page.waitForTimeout(1600);
 const stats=await page.evaluate(async()=>{
  const scene=Q.sc,draw=scene.draw,start=Q.s.worldTick,times=[],costs=[];
  if(scene.paused||scene.inspector)throw Error('Expected regular play');
  scene.draw=function(...args){
   const t=performance.now(),ret=draw.apply(this,args);
   times.push(t);costs.push(performance.now()-t);return ret;
  };
  await new Promise(r=>setTimeout(r,15000));
  scene.draw=draw;
  if(times.length<2)throw Error('No frames');
  const gaps=times.slice(1).map((v,i)=>v-times[i]);
  function summary(values){
   const sorted=[...values].sort((a,b)=>a-b);
   return [.5,.95,1].map(q=>+sorted[Math.ceil(q*sorted.length)-1].toFixed(2));
  }
  return {ticks:Q.s.worldTick-start,fps:+(gaps.length*1000/(times.at(-1)-times[0])).toFixed(2),
   drawMs:summary(costs),intervalMs:summary(gaps),over100:gaps.filter(n=>n>100).length,
   lite:!!scene.regionalLite,x:scene.camera.cx,y:scene.camera.cy,z:scene.camera.z};
 });
 assert.ok(stats.ticks>0,'Simulation did not advance');
 return stats;
}
async function run(browser,shot){
 const [season,day,timeKey,z,cx,cy,weatherKey='sun']=shots[shot];
 const save=admin.seasonPreview(F,src,season,day,{timeKey,weatherKey}).state;
 if(day===1)save.worldTick+=30;
 F.valid(save);
 const page=await browser.newPage({viewport:{width:386,height:752},isMobile:true,hasTouch:true,deviceScaleFactor:709/386});
 const errors=[];
 page.on('pageerror',e=>{if(!errors.length)console.error(e);errors.push(e.message)});
 await page.addInitScript(s=>{s.savedAt=Date.now();localStorage.setItem('forest-of-space-v1',JSON.stringify(s));},save);
 await page.goto('http://127.0.0.1:'+server.address().port+'/',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.Q?.sc.ready);
 await page.locator('#enter').click();
 await page.evaluate(()=>document.fonts.ready);
 const camera=await page.evaluate(({save,z,cx,cy,shot,live})=>{
  const sc=Q.sc,cam=sc.camera;
  if(!live){Q.freeze=true;sc.paused=true;Q.s=save;sc.syncWorld();}
  Object.assign(cam,{z,cx,cy,overview:false});cam.clamp();
  if(shot.endsWith('Over'))cam.setOverview(true);
  Q.update();sc.cameraChanged();
  if(!live){
   sc.phase=6.65;sc.tickAt=sc.phase-.25;sc.tick=save.worldTick;sc.dt=1/30;
   sc.draw(sc.dt);sc.draw(sc.dt);
  }
  return {width:cam.vw,height:cam.vh,x:cam.cx,y:cam.cy,z:cam.z,season:sc.cal().id,blend:sc.cal().blend};
 },{save,z,cx,cy,shot,live});
 assert.deepEqual([camera.width,camera.height],[386,588]);
 const stats=live?await sample(page):null;
 if(live)for(const k of ['x','y','z'])assert.ok(Math.abs(camera[k]-stats[k])<.001,'Camera moved');
 console.log(shot,JSON.stringify(stats||camera));
 await page.screenshot({path:path.join(out,shot+'.png'),animations:'disabled'});
 assert.deepEqual(errors,[]);
 await page.close();
 return {shot,camera,stats};
}
(async()=>{
 fs.mkdirSync(out,{recursive:true});
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
 try{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const results=[];
  for(const shot of cases)results.push(await run(browser,shot));
  fs.writeFileSync(path.join(out,'review.json'),JSON.stringify({live,browser:browser.version(),results},null,2)+'\n');
 }finally{await browser.close();server.close()}
})();
