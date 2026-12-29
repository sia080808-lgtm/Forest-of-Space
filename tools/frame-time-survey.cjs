// 쓰는 법: NODE_PATH=$(npm root -g) node tools/frame-time-survey.cjs app/src/main/assets/web "1.3,-1.6,0.5;0.5,0.5,0.5"  → frame ms (4x CPU throttle)
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path');
const web=path.resolve(process.argv[2]),views=process.argv[3].split(';').map(v=>v.split(',').map(Number));
const F=require(web+'/engine.js'),A=require(web+'/admin.js');
let s=F.create(0,341);s.started=true;s.environment.tutorialDone=true;s.sunlight.balance=900;
for(const id of ['lakeshore','south','creek','meadow','lower'])A.run(F,s,'area',id,true);
A.run(F,s,'season',+(process.env.SEASON||1));
for(const sp of ['bonbon','dico','madi'])try{A.run(F,s,'welcome',sp);}catch(e){}
F.valid(s);F.pause(s,s.savedAt);
const srv=http.createServer((q,r)=>{const u=decodeURIComponent(q.url.split('?')[0]),f=path.join(web,u);fs.readFile(f,(e,d)=>{if(e){r.statusCode=404;return r.end();}
 if(u==='/forest-app.js')d=Buffer.from(d.toString().replace('boot();','window.__qa={scene,getState:()=>state};boot();'));
 r.setHeader('content-type',f.endsWith('.js')?'text/javascript':f.endsWith('.html')?'text/html':f.endsWith('.css')?'text/css':'application/octet-stream');r.end(d);});}).listen(0,async()=>{
 const b=await chromium.launch(),ctx=await b.newContext({viewport:{width:412,height:892},deviceScaleFactor:2.6,hasTouch:true,isMobile:true});
 const page=await ctx.newPage();
 await page.addInitScript(text=>{let saved=text;window.RidleyNative=new Proxy({read:()=>saved,save:t=>{saved=t;return true;},archive:()=>true},{get:(o,k)=>o[k]??(()=>true)});},JSON.stringify(s));
 page.on('pageerror',e=>console.log('ERR',e.message));
 await page.goto('http://127.0.0.1:'+srv.address().port+'/index.html');
 await page.waitForTimeout(3000);await page.getByText('숲에 들어가기').click();await page.waitForTimeout(5000);
 const cdp=await ctx.newCDPSession(page);await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
 for(const [cx,cy,span] of views){
  const set=()=>page.evaluate(([cx,cy,span])=>{const c=window.__qa.scene.camera;c.setSpan(span);c.follow({x:cx,y:cy});},[cx,cy,span]);
  await set();await page.waitForTimeout(6000);await set();await page.waitForTimeout(2000);
  if(process.env.LITE)await page.evaluate(()=>{window.__qa.scene.regionalLite=true;});
  if(process.env.OFF)await page.evaluate(o=>{globalThis.__off=o},process.env.OFF);await page.evaluate(()=>{globalThis.__n=0});
  if(process.env.PROFILE){await cdp.send('Profiler.enable');await cdp.send('Profiler.start');}
  const r=await page.evaluate(()=>new Promise(res=>{const t=[];let last=performance.now(),t0=last;const f=n=>{t.push(n-last);last=n;if(n-t0<6000)requestAnimationFrame(f);else{t.shift();t.sort((a,b)=>a-b);res({n:t.length,med:t[t.length>>1],p90:t[Math.floor(t.length*.9)],max:t.at(-1)});}};requestAnimationFrame(f);}));
  console.log([cx,cy,span].join(','),'frames',r.n,'fps',(r.n/6).toFixed(1),'med',r.med.toFixed(1),'p90',r.p90.toFixed(1),'max',r.max.toFixed(0),'calls/frame',Math.round(await page.evaluate(()=>globalThis.__n||0)/(r.n+1)));
  if(process.env.PROFILE){const {profile}=await cdp.send('Profiler.stop');const self={},dt=profile.timeDeltas,by={};profile.nodes.forEach(n=>by[n.id]=n);
   const par={};profile.nodes.forEach(n=>(n.children||[]).forEach(c=>par[c]=n));profile.samples.forEach((id,i)=>{let n=by[id];const nat=!n.callFrame.url&&par[id]?.callFrame.url?n.callFrame.functionName+' < ':'';if(nat)n=par[id];const k=nat+n.callFrame.functionName+' '+n.callFrame.url.split('/').pop()+':'+n.callFrame.lineNumber;self[k]=(self[k]||0)+dt[i];});
   const tot=Object.values(self).reduce((a,b)=>a+b,0);console.log(Object.entries(self).sort((a,b)=>b[1]-a[1]).slice(0,+process.env.PROFILE).map(e=>(100*e[1]/tot).toFixed(1)+'% '+e[0]).join('\n'));}
 }
 await b.close();srv.close();
});
