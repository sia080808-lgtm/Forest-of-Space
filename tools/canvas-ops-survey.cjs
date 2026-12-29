// 쓰는 법: NODE_PATH=$(npm root -g) node tools/canvas-ops-survey.cjs app/src/main/assets/web 1.3,-1.6,0.5 → canvas ops per caller in one frame
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path');
const web=path.resolve(process.argv[2]),[cx,cy,span]=process.argv[3].split(',').map(Number);
const F=require(web+'/engine.js'),A=require(web+'/admin.js');
let s=F.create(0,341);s.started=true;s.environment.tutorialDone=true;s.sunlight.balance=900;
for(const id of ['lakeshore','south','creek','meadow','lower'])A.run(F,s,'area',id,true);
A.run(F,s,'season',1);for(const sp of ['bonbon','dico','madi'])try{A.run(F,s,'welcome',sp);}catch(e){}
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
 const set=()=>page.evaluate(([cx,cy,span])=>{const c=window.__qa.scene.camera;c.setSpan(span);c.follow({x:cx,y:cy});},[cx,cy,span]);
 await set();await page.waitForTimeout(9000);await set();await page.waitForTimeout(4000);
 const r=await page.evaluate(()=>new Promise(res=>{
  const P=CanvasRenderingContext2D.prototype,orig={},stat={};let on=false;
  for(const k of ['drawImage','fill','fillRect','stroke','clip','putImageData','getImageData','save']){orig[k]=P[k];P[k]=function(...a){
   if(on){const st=new Error().stack.split('\n').slice(2,5).map(l=>l.trim().replace(/^at /,'').replace(/\(?http.*\/([^/]+:\d+):\d+\)?/,'$1')).join(' < ');
    let area=0;if(k==='drawImage'){const m=this.getTransform(),w=a.length>=9?a[7]:a.length>=5?a[3]:a[0].width,h=a.length>=9?a[8]:a.length>=5?a[4]:a[0].height;area=Math.abs(w*h*(m.a*m.d-m.b*m.c));}
    const main=this.canvas===document.querySelector('canvas')?'M ':'o ';const e=stat[main+k+' '+st]??={n:0,area:0};e.n++;e.area+=area;}
   return orig[k].apply(this,a);};}
  let f=0;const tick=()=>{f++;if(f===1){on=true;requestAnimationFrame(tick);}else if(f<4)requestAnimationFrame(tick);else{on=false;for(const k in orig)P[k]=orig[k];res(Object.entries(stat).map(([k,e])=>[k,Math.round(e.n/3),Math.round(e.area/3/1e4)/100]));}};requestAnimationFrame(tick);}));
 const tot=r.reduce((a,e)=>a+e[2],0),n=r.reduce((a,e)=>a+e[1],0);
 console.log('view',cx,cy,span,'ops/frame',n,'drawImage Mpx/frame',tot.toFixed(1));
 console.log('BY AREA');for(const e of r.sort((a,b)=>b[2]-a[2]).slice(0,12))console.log(String(e[2]).padStart(7),String(e[1]).padStart(5),e[0].slice(0,150));
 console.log('BY COUNT');for(const e of r.sort((a,b)=>b[1]-a[1]).slice(0,8))console.log(String(e[2]).padStart(7),String(e[1]).padStart(5),e[0].slice(0,150));
 await b.close();srv.close();
});
