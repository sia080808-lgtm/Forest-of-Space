// 쓰는 법: ROUTE=grove|meadow|home NODE_PATH=$(npm root -g) node tools/canvas-memory-survey.cjs app/src/main/assets/web  (지역을 줌·이동하며 남는 캔버스 메모리를 잰다)
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path');
const web=path.resolve(process.argv[2]);
const F=require(web+'/engine.js'),A=require(web+'/admin.js');
let s=F.create(0,341);s.started=true;s.environment.tutorialDone=true;s.sunlight.balance=900;
for(const id of ['lakeshore','south','creek','meadow','lower'])A.run(F,s,'area',id,true);
A.run(F,s,'season',1);for(const sp of ['bonbon','dico','madi'])try{A.run(F,s,'welcome',sp);}catch(e){}
F.valid(s);F.pause(s,s.savedAt);
const srv=http.createServer((q,r)=>{const u=decodeURIComponent(q.url.split('?')[0]),f=path.join(web,u);fs.readFile(f,(e,d)=>{if(e){r.statusCode=404;return r.end();}
 if(u==='/forest-app.js')d=Buffer.from(d.toString().replace('boot();','window.__qa={scene,getState:()=>state};boot();'));
 r.setHeader('content-type',f.endsWith('.js')?'text/javascript':f.endsWith('.html')?'text/html':f.endsWith('.css')?'text/css':'application/octet-stream');r.end(d);});}).listen(0,async()=>{
 const b=await chromium.launch(),ctx=await b.newContext({viewport:{width:412,height:892},deviceScaleFactor:3,hasTouch:true,isMobile:true});
 const page=await ctx.newPage();
 await page.addInitScript(text=>{let saved=text;window.RidleyNative=new Proxy({read:()=>saved,save:t=>{saved=t;return true;},archive:()=>true},{get:(o,k)=>o[k]??(()=>true)});
  // 살아 있는 캔버스 추적
  const live=new Set(),reg=new FinalizationRegistry(()=>{}),orig=Document.prototype.createElement;window.__cv=[];
  Document.prototype.createElement=function(t,...a){const e=orig.call(this,t,...a);if(String(t).toLowerCase()==='canvas')window.__cv.push(new WeakRef(e));return e;};
  window.__mem=()=>{let n=0,px=0;window.__cv=window.__cv.filter(w=>{const c=w.deref();if(!c)return false;n++;px+=c.width*c.height;return true;});return {n,mb:Math.round(px*4/1048576)};};
 },JSON.stringify(s));
 page.on('pageerror',e=>console.log('ERR',e.message));
 await page.goto('http://127.0.0.1:'+srv.address().port+'/index.html');
 await page.waitForTimeout(3000);await page.getByText('숲에 들어가기').click();await page.waitForTimeout(5000);
 const cdp=await ctx.newCDPSession(page);await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});await cdp.send('HeapProfiler.enable');
 const go=async(cx,cy,span,wait=7000)=>{const set=()=>page.evaluate(([cx,cy,span])=>{const c=window.__qa.scene.camera;c.setSpan(span);c.follow({x:cx,y:cy});},[cx,cy,span]);await set();await page.waitForTimeout(wait);await set();await page.waitForTimeout(1500);};
 const meas=async label=>{await cdp.send('HeapProfiler.collectGarbage');
  const r=await page.evaluate(()=>new Promise(res=>{const t=[];let last=performance.now(),t0=last;const f=n=>{t.push(n-last);last=n;if(n-t0<5000)requestAnimationFrame(f);else{t.shift();t.sort((a,b)=>a-b);res({n:t.length,med:t[t.length>>1]||0,max:t.at(-1)||0,mem:window.__mem(),heap:Math.round(performance.memory.usedJSHeapSize/1048576),lite:!!window.__qa.scene.regionalLite});}};requestAnimationFrame(f);}));
  console.log(label.padEnd(26),'med',r.med.toFixed(0).padStart(5),'max',r.max.toFixed(0).padStart(5),'canvases',String(r.mem.n).padStart(4),r.mem.mb+'MB','heap',r.heap+'MB','lite',r.lite);};
 const mem=async l=>{await cdp.send('HeapProfiler.collectGarbage');const m=await page.evaluate(()=>{const r=window.__mem();const big=[];for(const w of window.__cv){const c=w.deref();if(c&&c.width*c.height>600000)big.push(c.width+'x'+c.height);}const cnt={};big.forEach(b=>cnt[b]=(cnt[b]||0)+1);return {...r,heap:Math.round(performance.memory.usedJSHeapSize/1048576),big:Object.entries(cnt).sort((a,b)=>b[1]-a[1]).slice(0,8).map(e=>e[0]+'*'+e[1]).join(' ')};});console.log(l.padEnd(16),'canvases',m.n,m.mb+'MB','heap',m.heap+'MB','| big:',m.big);};
 await go(.5,.5,.5,4000);await mem('home');
 const R=process.env.ROUTE||'grove',y0=R==='grove'?-1.6:R==='meadow'?3.8:.5;
 let k=0;for(let round=0;round<4;round++){for(let i=0;i<8;i++){k++;const x=.5+((k*37)%20)/10,y=y0+(((k*53)%10)-5)/8,z=[.3,.36,.45,.6,.9][k%5];await go(x,y,z,1200);}await mem(R+' x'+k);}
 await go(.5,.5,.5,4000);await mem('home again');
 await b.close();srv.close();
});
