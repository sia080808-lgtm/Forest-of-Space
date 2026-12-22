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
 springMid:[1,1,'dusk',.74,1.65,-2.38],springWide:[1,1,'dusk',.315,1.59,-1.77],
 walkField:[1,1,'dusk',.82,1.58,4.18],walkGrove:[1,1,'dusk',.70,1.53,-2.14],
 summerField:[1,1,'dusk',.315,1.54,3.50],summerGrove:[1,1,'dusk',.315,1.59,-1.77],
 fieldPan:[1,1,'dusk',.65,1.88,4.12],grovePan:[1,1,'dusk',.65,1.63,-2.29],
 gate:[2,2,'dusk',.66,1.88,4.12],gateMoved:[2,2,'dusk',.66,1.88,4.12],gateStored:[2,2,'dusk',.66,1.88,4.12],
 seats:[1,1,'noon',.36,1.54,-1.75],seatsMoved:[1,1,'noon',.36,1.54,-1.75],seatsStored:[1,1,'noon',.36,1.54,-1.75],
 fieldMax:[1,2,'dusk',3,1.58,4.15],groveMax:[1,2,'noon',3,1.66,-2.32],
 creek:[1,1,'dusk',.48,1.58,2.42],creekIce:[3,3,'noon',.66,1.58,2.42],
 lake:[1,3,'dusk',.58,2.25,.56],lakeNight:[1,3,'night',.62,2.25,.56],
 south:[0,2,'noon',.54,1.34,1.65],southPreview:[0,2,'noon',.54,1.34,1.65],
 southPlaced:[0,2,'noon',.54,1.34,1.65],

 bamboo:[1,1,'noon',0,1.525,-10],meadow:[1,1,'noon',0,1.525,10],
 bambooMid:[1,1,'noon',.6,1.58,-2],meadowMid:[1,1,'noon',.6,1.58,4.1],
 bambooClose:[1,2,'morning',1.1,1.628,-2.17],meadowClose:[2,2,'dusk',1.04,1.55,4.19],
 bambooNight:[1,2,'night',0,1.525,-10],meadowDusk:[2,2,'dusk',0,1.525,10],
 bambooWinter:[3,3,'noon',0,1.525,-10],meadowWinter:[3,3,'noon',0,1.525,10],
 bambooOver:[1,1,'noon',0,1.525,-10],meadowOver:[1,1,'noon',0,1.525,10],
 bambooDetail:[1,1,'noon',1.6,1.628,-2.17],meadowDetail:[1,1,'noon',1.6,1.55,4.19],
 meadowNight:[1,2,'night',0,1.525,10],bambooRain:[1,2,'noon',0,1.525,-10,'rain'],meadowRain:[1,2,'noon',0,1.525,10,'rain']
};
// Same occupied sites, season, date and camera. Only the world clock changes.
const sites={field:[1,.79,1.81,4.14],grove:[1,.72,1.65,-2.38],garden:[1,.93,.435,.475],
 creek:[1,.69,1.135,2.49],lake:[1,.61,2.25,.53],south:[0,.71,1.56,1.66],
 fieldWide:[1,.315,1.54,3.50],groveWide:[1,.315,1.59,-1.77]};
const times={dawn:1170,morning:60,noon:300,dusk:553,night:750};
const standardShots=Object.keys(shots);
for(const [site,[season,z,x,y]] of Object.entries(sites)){
 for(const time of Object.keys(times))shots[site+'_'+time]=[season,2,time,z,x,y];
}
// The extra views put a real, touchable friend on each known walkable
// trail using the same relocation command as the traversal checks.
const portraits={gateFriend:[1,1.74,1.58,4.18,4.285],groveFriend:[1,1.54,1.53,-2.30,-2.19]};
const regularCycle=Object.keys(shots).slice(standardShots.length);
for(const [site,[season,z,x,y]] of Object.entries(portraits)){
 for(const time of Object.keys(times))shots[site+'_'+time]=[season,2,time,z,x,y];
}
const live=process.argv.includes('--live'),friends=process.argv.includes('--friends'),cycle=process.argv.includes('--cycle')||friends;
const names=process.argv.slice(3).filter(v=>v!=='--live'&&v!=='--cycle'&&v!=='--friends');
const cases=names.length?names:live?['meadow','bamboo']:friends?Object.keys(shots).filter(k=>Object.hasOwn(portraits,k.split('_')[0])):cycle?regularCycle:standardShots;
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
 const sampleMs=Number(process.env.SAMPLE_MS||15000);
 assert.ok(Number.isInteger(sampleMs)&&sampleMs>=10000&&sampleMs<=180000);
 const stats=await page.evaluate(async duration=>{
  const scene=Q.sc,draw=scene.draw,start=Q.s.worldTick,times=[],costs=[];
  if(scene.paused||scene.inspector)throw Error('Expected regular play');
  scene.draw=function(...args){
   const t=performance.now(),ret=draw.apply(this,args);
   times.push(t);costs.push(performance.now()-t);return ret;
  };
  await new Promise(r=>setTimeout(r,duration));
  scene.draw=draw;
  if(times.length<2)throw Error('No frames');
  const gaps=times.slice(1).map((v,i)=>v-times[i]);
  function summary(values){
   const sorted=[...values].sort((a,b)=>a-b);
   return [.5,.95,1].map(q=>+sorted[Math.ceil(q*sorted.length)-1].toFixed(2));
  }
  return {ticks:Q.s.worldTick-start,fps:+(gaps.length*1000/(times.at(-1)-times[0])).toFixed(2),
   drawMs:summary(costs),intervalMs:summary(gaps),over100:gaps.filter(n=>n>100).length,
   durationMs:Math.round(times.at(-1)-times[0]),intervals:gaps.length,drawOver100:costs.filter(n=>n>100).length,
   pixelWidth:scene.canvas.width,pixelHeight:scene.canvas.height,
   longGaps:gaps.flatMap((gap,i)=>gap>100?[{
    atMs:Math.round(times[i]-times[0]),gapMs:+gap.toFixed(1),drawMs:+costs[i].toFixed(1)
   }]:[]),
   late100:gaps.filter((n,i)=>n>100&&times[i+1]-times[0]>=10000).length,
   lite:!!scene.regionalLite,x:scene.camera.cx,y:scene.camera.cy,z:scene.camera.z};
 },sampleMs);
 assert.ok(stats.ticks>0,'Simulation did not advance');
 return stats;
}
let fixedPage;
async function run(browser,shot){
 const [season,day,timeKey,z,cx,cy,weatherKey='sun']=shots[shot];
 const solar=shot.includes('_');
 let save=admin.seasonPreview(F,src,season,day,{timeKey:solar?'morning':timeKey,weatherKey}).state;
 if(solar){
  const shift=times[timeKey]-F.Environment.dayTime(save);
  save.worldTick+=shift;save.environment.calendar.start+=shift;
 }
 if(day===1&&timeKey!=='dusk')save.worldTick+=30;
 // Use legal layout edits. Fixed framing lets us compare the same ground after lifting an item.
 const B=F.BambooGrove,tx=fn=>{save=F.transaction(save,fn,()=>true);};
 if(shot==='gateMoved')tx(t=>F.moveMeadowRuin(t,{x:2.33,y:4.12}));
 if(shot==='gateStored')tx(t=>F.storeMeadowRuin(t));
 if(shot==='seatsMoved')tx(t=>F.layout(t,{[B.ROCK_BENCH]:{x:1,y:-2.47,flip:true},[B.EAVES]:{x:1.91,y:-.90,flip:true}}));
 if(shot==='seatsStored')for(const seat of B.benchRecords(save))tx(t=>F.storeObject(t,seat.id));
 if(shot==='southPlaced')tx(t=>F.purchaseShelter(t,'shelter-1','move',{x:.73,y:1.62}));
 if(shot==='springMid'||shot==='springWide'||solar&&shot.startsWith('grove'))tx(t=>F.layout(t,{[B.SPRING.id]:{x:1.69,y:-2.41,flip:true}}));
 const close=portraits[shot.split('_')[0]];
 if(close)tx(t=>F.relocate(t,t.individuals[0].id,{x:close[2],y:close[4]}));
 const route=shot==='walkField'?[1.58,3.93,4.44]:shot==='walkGrove'?[1.53,-2.70,-1.58]:null;
 if(route)tx(t=>F.relocate(t,t.individuals[0].id,{x:route[0],y:route[1]}));
 F.valid(save);
 const previous=cycle&&!live&&solar&&fixedPage;
 const page=previous||await browser.newPage({viewport:{width:386,height:752},isMobile:true,hasTouch:true,deviceScaleFactor:709/386});
 const errors=page.captureErrors??=[];
 if(!previous){
  page.on('pageerror',e=>{if(!errors.length)console.error(e);errors.push(e.message)});
  await page.addInitScript(s=>{s.savedAt=Date.now();localStorage.setItem('forest-of-space-v1',JSON.stringify(s));},save);
  await page.goto('http://127.0.0.1:'+server.address().port+'/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.Q?.sc.ready);
  await page.locator('#enter').click();
  await page.evaluate(()=>document.fonts.ready);
  if(cycle&&!live&&solar)fixedPage=page;
 }
 const camera=await page.evaluate(({save,z,cx,cy,shot,live})=>{
  const sc=Q.sc,cam=sc.camera;
  if(!live){Q.freeze=true;sc.paused=true;Q.s=save;sc.syncWorld();}
  Object.assign(cam,{z,cx,cy,overview:false});cam.clamp();
  if(shot.endsWith('Over'))cam.setOverview(true);
  if(shot==='southPreview')sc.facilityPreview={...save.shelters.facilities.find(f=>f.id==='shelter-1'),x:.73,y:1.62};
  Q.update();sc.cameraChanged();
  if(!live){
   sc.phase=6.65;sc.tickAt=sc.phase-.25;sc.tick=save.worldTick;sc.dt=1/30;
   sc.draw(sc.dt);sc.draw(sc.dt);
  }
  return {time:Forest.Environment.dayTime(Q.s),width:cam.vw,height:cam.vh,x:cam.cx,y:cam.cy,z:cam.z,season:sc.cal().id,blend:sc.cal().blend};
 },{save,z,cx,cy,shot,live});
 assert.deepEqual([camera.width,camera.height],[386,588]);
 if(close&&!live){
  assert.ok(await page.evaluate(()=>Q.sc.pickFrame?.some(q=>q.kind==='pet'&&q.id===Q.s.individuals[0].id)),
   'Missing touch target in '+shot);
 }
 // A controlled traversal exercises every step and paint at both approaches.
 // It is distinct from the untimed route a friend chooses in a 1x play sample.
 if(route&&!live){
  const walk=await page.evaluate(([x,,y])=>{
   const sc=Q.sc,s=Q.s,p=s.individuals[0],steps=[];
   for(let i=0;i<60;i++){
    const move=Forest.Space.stepDirectly(s,p,{x,y});
    if(!move)throw Error('Walk blocked at '+p.y);
    p.motion={...move,tick:s.worldTick,water:0};
    sc.phase+=.45;sc.tickAt=sc.phase-.93;sc.draw(1/30);
    const drawn=sc.pickFrame.some(q=>q.kind==='pet'&&q.id===p.id);
    steps.push({y:p.y,drawn});
    if(move.arrived)break;
   }
   Forest.valid(s);
   return steps;
  },route);
  assert.ok(Math.abs(walk.at(-1).y-route[2])<.001&&walk.every(v=>v.drawn));
  console.log(shot,'traversal',walk.length);
 }
 const stats=live?await sample(page):null;
 if(live)for(const k of ['x','y','z'])assert.ok(Math.abs(camera[k]-stats[k])<.001,'Camera moved');
 console.log(shot,JSON.stringify(stats||camera));
 await page.screenshot({path:path.join(out,shot+'.png'),animations:'disabled'});
 assert.deepEqual(errors,[]);
 if(page!==fixedPage)await page.close();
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
