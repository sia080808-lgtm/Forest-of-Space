// 지역 도감 카드 그림: 게임 월드를 그 지역에 맞춰 찍는다(그림을 새로 그리지 않는다).
// 사용: node tools/bake-region-art.cjs  — 검수용 저장은 tools 밖 scratch에서 만든다.
const http=require('http'),fs=require('fs'),path=require('path');
const {chromium}=require('playwright');
const ROOT=path.join(__dirname,'..','app/src/main/assets/web');
const OUT=path.join(ROOT,'assets/forest/regions');
const SCRATCH=process.argv[2]||'/tmp/claude-0/s/064319938289/scratchpad/bunting';
const T={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp',
 '.jpg':'image/jpeg','.json':'application/json','.mp3':'audio/mpeg','.svg':'image/svg+xml'};
const SHOTS=[
 ['forest',{z:.95,cx:.45,cy:.58}],['lakeshore',{z:.85,cx:1.85,cy:.70}],
 ['south',{z:1.00,cx:2.45,cy:1.42}],['creek',{z:1.15,cx:1.58,cy:2.45}],
 ['meadow',{z:.95,cx:1.58,cy:4.12}]];
(async()=>{
 // 검수용 로컬 서버. 내줄 파일을 미리 훑어 두고 그 목록에 있는 것만 보낸다(요청으로 경로를 만들지 않는다).
 const files=new Map();
 (function walk(dir,prefix){for(const e of fs.readdirSync(dir,{withFileTypes:true})){
  if(e.name.startsWith('.'))continue;
  const full=path.join(dir,e.name),url=prefix+'/'+e.name;
  if(e.isDirectory())walk(full,url);else files.set(url,full);}})(ROOT,'');
 const server=http.createServer((q,r)=>{const hit=files.get(decodeURIComponent(q.url.split('?')[0]));
  if(!hit)return r.writeHead(404).end();
  fs.readFile(hit,(e,d)=>e?r.writeHead(404).end():r.writeHead(200,{'Content-Type':T[path.extname(hit)]||'application/octet-stream'}).end(d));});
 await new Promise(r=>server.listen(0,r));
 const port=server.address().port;
 fs.mkdirSync(OUT,{recursive:true});
 const b=await chromium.launch({args:['--no-sandbox']});
 const shoot=async(save,jobs)=>{
  const page=await b.newPage({viewport:{width:393,height:800},deviceScaleFactor:2});
  await page.addInitScript(({save})=>localStorage.setItem('forest-of-space-v1',save),{save});
  await page.goto(`http://127.0.0.1:${port}/index.html`);
  await page.waitForTimeout(3200);
  await page.click('#enter').catch(()=>{});
  await page.waitForTimeout(1500);
  await page.evaluate(()=>{const d=ForestScene.prototype.draw;
   ForestScene.prototype.draw=function(...a){globalThis.__sc=this;this.dialogueEnabled=()=>false;return d.apply(this,a);};});
  await page.waitForTimeout(400);
  const out=[];
  for(const [name,cam,box] of jobs){
   for(let i=0;i<6;i++){await page.evaluate(c=>{const k=globalThis.__sc?.camera;if(k)Object.assign(k,c);},cam);await page.waitForTimeout(240);}
   const el=await page.$('#garden');
   out.push([name,await el.screenshot(),box]);
  }
  await page.close();
  return out;
 };
 const {createCanvas,loadImage}=require('@napi-rs/canvas');
 const save=fs.readFileSync(path.join(SCRATCH,'dexsave.json'),'utf8');
 for(const [name,buf] of await shoot(save,SHOTS)){
  const im=await loadImage(buf),bh=Math.round(im.width*300/720),top=Math.max(0,Math.round((im.height-bh)/2));
  const cv=createCanvas(720,300);
  cv.getContext('2d').drawImage(im,0,top,im.width,bh,0,0,720,300);
  fs.writeFileSync(path.join(OUT,name+'.webp'),cv.toBuffer('image/webp',{quality:88}));
  console.log('regions/'+name+'.webp');
 }
 await b.close();server.close();
})();
