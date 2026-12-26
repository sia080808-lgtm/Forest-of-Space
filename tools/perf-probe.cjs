'use strict';
// 렉을 재는 도구 (docs/LAG_HUNTING.md). 실제 앱을 헤드리스 Chromium에 띄워 결정적인 수를 센다.
//   node tools/perf-probe.cjs calls [저장.json]   한 장의 캔버스 호출 수: 기본 배율·전체 보기 × 멈춤·끄는 중, 호출 위치별
//   node tools/perf-probe.cjs entry [저장.json]   켠 뒤 20초: 구간별 자바스크립트 시간(캔버스 네이티브 제외)과 새로 만든 캔버스 수
//   node tools/perf-probe.cjs tick  [저장.json]   90초 동안의 틱 시간 분포(CPU 4배 늦춤)
// 저장을 주지 않으면 시드 17 검수 숲에 친구들을 들이고 2,400틱 돌린 숲을 쓴다. 이 환경의 그리기 시간(ms)은 믿지 않는다.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),web=path.join(root,'app/src/main/assets/web');
const F=require(path.join(web,'engine.js')),admin=require(path.join(web,'admin.js'));
const mode=process.argv[2]||'calls',given=process.argv[3];
function forest(){
 if(given){const s=JSON.parse(fs.readFileSync(given,'utf8'));s.savedAt=Date.now();return s;}
 const seed=F.create(1782530000000,17);seed.started=true;seed.deviceId='a1c582df-44d0-4225-96c2-1f557ca5ab69';
 for(const area of F.World.ADMIN_AREAS)if(!F.World.areaOpen(seed,area))admin.run(F,seed,'area',area,true);
 const s=require(path.join(root,'tools/landscape-fixture.cjs'))(F,seed);
 for(const id of F.Recruitment.ids){try{admin.run(F,s,'welcome',id);}catch{}}
 for(let i=0;i<2400;i++)F.step(s,{visible:true});
 s.savedAt=Date.now();F.valid(s);return s;
}
// 내줄 파일은 미리 훑어 둔 목록에서만 고른다
const files=new Map();
(function walk(dir,rel){for(const e of fs.readdirSync(dir,{withFileTypes:true})){const p=path.join(dir,e.name),r=rel?rel+'/'+e.name:e.name;if(e.isDirectory())walk(p,r);else files.set('/'+r,p);}})(web,'');
const types={js:'text/javascript',css:'text/css',html:'text/html',wav:'audio/wav',ogg:'audio/ogg',jpg:'image/jpeg',png:'image/png',webp:'image/webp',json:'application/json',svg:'image/svg+xml'};
const server=http.createServer((req,res)=>{
 const file=files.get(req.url.split('?')[0].split('#')[0]==='/'?'/index.html':req.url.split('?')[0].split('#')[0]);
 if(!file){res.writeHead(404);res.end();return;}
 res.setHeader('Content-type',types[file.split('.').at(-1)]||'application/octet-stream');fs.createReadStream(file).pipe(res);
});
const NATIVE=/^(drawImage|restore|save|fill|stroke|clip|fillRect|setTransform|transform|translate|rotate|scale|clearRect|beginPath|closePath|lineTo|moveTo|quadraticCurveTo|bezierCurveTo|arc|ellipse|createRadialGradient|createLinearGradient|addColorStop|getTransform|\(program\)|\(idle\)|\(garbage collector\))$/;
(async()=>{
 const save=JSON.stringify(forest());
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port+'/';
 const browser=await chromium.launch();
 const ctx=await browser.newContext({viewport:{width:393,height:800},deviceScaleFactor:2.75,hasTouch:true,isMobile:true});
 await ctx.addInitScript(([k,v])=>{try{localStorage.setItem(k,v);}catch{}},['forest-of-space-v1',save]);
 await ctx.addInitScript(()=>{globalThis.__made=[];const mk=document.createElement.bind(document);document.createElement=function(t,...a){const e=mk(t,...a);if(String(t).toLowerCase()==='canvas')__made.push(performance.now());return e;};
  addEventListener('load',()=>{const P=ForestScene.prototype,d=P.draw;globalThis.__frames=[];globalThis.__calls=0;P.draw=function(...a){globalThis.__sc=this;const b=__calls;const r=d.apply(this,a);__frames.push(__calls-b);return r;};});});
 const page=await ctx.newPage();const errors=[];page.on('pageerror',e=>errors.push(String(e)));
 const cdp=await ctx.newCDPSession(page);
 const enter=async()=>{await page.click('text=숲에 들어가기');await page.waitForFunction(()=>globalThis.__sc&&!document.getElementById('welcome')?.offsetParent,null,{timeout:120000}).catch(()=>{});};
 if(mode==='entry'){
  await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
  await cdp.send('Profiler.enable');await cdp.send('Profiler.setSamplingInterval',{interval:400});await cdp.send('Profiler.start');
  const t0=Date.now();await page.goto(base+'index.html');await page.waitForTimeout(3000);
  const tap=Date.now()-t0;await enter();const shown=Date.now()-t0;await page.waitForTimeout(20000);
  const {profile}=await cdp.send('Profiler.stop'),made=await page.evaluate(()=>__made);
  const nodes=new Map(profile.nodes.map(n=>[n.id,n]));let t=0;
  const phases=[['켜서 누르기까지',0,tap],['누른 뒤 월드가 보이기까지',tap,shown],['월드 0~5초',shown,shown+5000],['월드 5~20초',shown+5000,1e12]].map(([name,f,u])=>({name,f:f*1000,u:u*1000,by:new Map(),js:0}));
  profile.samples.forEach((id,k)=>{t+=profile.timeDeltas[k];const ph=phases.find(p=>t>=p.f&&t<p.u);if(!ph)return;const f=nodes.get(id).callFrame,name=f.functionName||'(anon)';if(NATIVE.test(name))return;
   const key=name+' '+f.url.split('/').pop()+':'+f.lineNumber;ph.by.set(key,(ph.by.get(key)||0)+profile.timeDeltas[k]);ph.js+=profile.timeDeltas[k];});
  for(const ph of phases){console.log('== '+ph.name+' · 자바스크립트 '+Math.round(ph.js/1000)+'ms (CPU 4배 늦춤) · 새 캔버스 '+made.filter(m=>m*1000>=ph.f&&m*1000<ph.u).length+'장');
   console.log([...ph.by].sort((a,b)=>b[1]-a[1]).slice(0,10).map(([k,v])=>String(Math.round(v/1000)).padStart(6)+'ms  '+k).join('\n'));}
 }else{
  await page.goto(base+'index.html');await page.waitForTimeout(6000);await enter();await page.waitForTimeout(8000);
  if(mode==='tick'){
   await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
   await page.evaluate(()=>{globalThis.__t=[];const st=Forest.step;Forest.step=function(...a){const t=performance.now();try{return st.apply(this,a);}finally{__t.push(performance.now()-t);}};});
   await page.waitForTimeout(90000);
   console.log(await page.evaluate(()=>{const a=[...__t].sort((x,y)=>x-y),q=p=>+a[Math.min(a.length-1,Math.floor(a.length*p))].toFixed(1);return JSON.stringify({ticks:a.length,avg:+(a.reduce((s,x)=>s+x,0)/a.length).toFixed(1),p90:q(.9),max:q(1),friends:__sc.state().individuals.filter(p=>p.active).length});}));
  }else{
   await page.evaluate(()=>{Error.stackTraceLimit=12;const C=CanvasRenderingContext2D.prototype;globalThis.__by=new Map();
    for(const k of ['drawImage','fill','stroke','fillRect','clip','save','restore','setTransform','translate','rotate','scale','transform','beginPath','arc','ellipse','lineTo','moveTo','bezierCurveTo','quadraticCurveTo','clearRect','fillText']){const f=C[k];C[k]=function(...a){__calls++;if(__calls%13===0){const st=new Error().stack.split('\n').slice(2,8).map(l=>l.trim().replace(/^at /,'').replace(/ ?\(?https?:\/\/[^/]+\//,' ').replace(/\)$/,'').replace(/:\d+$/,'')).filter(l=>!/eval at|far-cache|<anonymous>/.test(l)).slice(0,3).join(' ← ');__by.set(st,(__by.get(st)||0)+13);}return f.apply(this,a);};}});
   const take=async(name,act)=>{await page.evaluate(()=>{__frames.length=0;__by.clear();});if(act)await act();else await page.waitForTimeout(5000);
    const r=await page.evaluate(()=>({f:__frames.length,n:__frames.reduce((s,x)=>s+x,0),by:[...__by].sort((a,b)=>b[1]-a[1]).slice(0,10)}));
    console.log('== '+name+': 한 장 '+Math.round(r.n/r.f)+'번 ('+r.f+'장)');console.log(r.by.map(([k,v])=>String(Math.round(v/r.f)).padStart(6)+'  '+k).join('\n'));};
   const drag=async()=>{for(let i=0;i<3;i++){await page.mouse.move(200,560);await page.mouse.down();await page.mouse.move(200,260,{steps:20});await page.mouse.up();await page.mouse.move(200,260);await page.mouse.down();await page.mouse.move(200,560,{steps:20});await page.mouse.up();}};
   await take('기본 배율 · 멈춤');await take('기본 배율 · 끄는 중',drag);
   await page.click('#overview');await page.waitForTimeout(4000);
   await take('전체 보기 · 멈춤');await take('전체 보기 · 끄는 중',drag);
  }
 }
 if(errors.length)console.log('page errors',errors.slice(0,3));
 await browser.close();server.close();
})();
