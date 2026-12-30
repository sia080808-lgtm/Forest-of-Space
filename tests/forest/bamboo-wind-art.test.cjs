'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {createCanvas,loadImage}=require('@napi-rs/canvas');
const fs=require('node:fs'),vm=require('node:vm');
const web=__dirname+'/../../app/src/main/assets/web/';
const F=globalThis.Forest=require(web+'engine');
const W=require(web+'tree-wind'),B=F.BambooGrove;
const A=require(web+'regional-art').bamboo;
const Scene=vm.runInNewContext(fs.readFileSync(web+'scene.js','utf8')+'\nForestScene',{Forest:F,ForestTreeWind:W,ForestEffects:{canvas:createCanvas}});
const asset=loadImage(web+'assets/forest/regions/bamboo-grove/sprites/north-bamboo-understory.webp');
async function setup(t){
 const old=globalThis.document;let count=0;
 globalThis.document={createElement(){count++;return createCanvas(1,1)}};
 t.after(()=>{if(old)globalThis.document=old;else delete globalThis.document;});
 const sc=Object.assign(Object.create(Scene.prototype),{camera:{z:1},phase:1,assets:{bambooUnderstory:await asset},cal:()=>({id:'summer'})});
 const s=F.create(0,410);s.world.lowerScrollPreview=true;
 Object.assign(s.weather,{wind:48,wind_dir:.3,kind:'sun',intensity:0});
 // Exercise a planted culm inside both test canvases, even after replanting.
 const o=B.stems(s).find(p=>p.a==='bamboo-light.webp'&&p.x>.2&&p.x<1.1&&p.y>-.72&&p.y<-.48);
 assert.ok(o,'a live entrance culm is visible in both frames');
 const draw=(rows,covered=()=>false)=>{
  const c=createCanvas(640,610).getContext('2d'),queue=[];
  c.translate(0,695);const m=c.getTransform();
  A.livingBank(sc,c,360,576,s,F.World.BAMBOO_BAND,queue,rows,covered,sc.bambooBreeze(s));
  for(const row of queue)row.paintMeadow();
  assert.deepEqual(c.getTransform(),m);
  assert.equal(c.globalAlpha,1);
  return {order:queue.map(q=>q.at),data:Buffer.from(c.getImageData(0,0,640,610).data.buffer)};
 };
 return {s,o,draw,sc,made:()=>count};
}
test('grove understory follows the actual foot, not a stored base or covered shoot',async t=>{
 const {s,o,draw}=await setup(t),saved=JSON.stringify(s);
 assert.deepEqual(draw([o]).order,[o.y]);
 const moved={...o,x:.52,y:-.69,growthScale:.89};
 assert.deepEqual(draw([moved]).order,[moved.y]);
 assert.deepEqual(draw([o],p=>p.id===o.id).order,[]);
 assert.deepEqual(draw([{...o,replantShoot:.88},{...o,growthScale:.23},{...o,a:'shelter-rock.webp'}]).order,[]);
 assert.equal(JSON.stringify(s),saved);
 s.world.bambooCycle={dry:[o.id],fallen:[],gone:[],young:[]};
 assert.deepEqual(draw([o]).order,[]);
});
test('bamboo leaf tips and ferns move together on the travelling wave, then rest without reallocating',async t=>{
 const {s,o,sc,draw,made}=await setup(t);
 const first=draw([o]).data,warm=made();sc.phase=3.67;
 assert(!first.equals(draw([o]).data));
 const delta=(o.x*Math.cos(.3)+o.y*1.6*Math.sin(.3))*360/700;
 assert(Math.abs(W.windPhase(sc.phase,.3,o.x*360,o.y*576).t-(sc.phase+delta))<1e-6);
 sc.editing=true;const paused=draw([o]).data;
 sc.editing=false;s.settings.reducedMotion=true;sc.phase=18;
 assert(paused.equals(draw([o]).data));
 assert.equal(made(),warm);
});
test('live nodes stop at the bamboo basin, and never leave a floating branch on a dry cane',async t=>{
 const {s,o,sc}=await setup(t);
 const c=createCanvas(500,550).getContext('2d');c.translate(0,480);
 const draw=(stem,basin)=>{
  c.clearRect(0,-480,500,550);
  A.sprayAtNode(sc,c,stem,360,576,sc.bambooBreeze(s),.03,basin);
  return c.getImageData(0,0,500,550).data.some(Boolean);
 };
 assert(draw(o));
 assert(!draw(o,{x:o.x,y:o.y-o.h*.55}));
 assert(!draw({...o,a:'bamboo-dry.webp'}));
});

// 1.3.227: 대숲 풀과 잎 뭉치는 변환을 직접 곱해 잎 한 장을 호출 두 번으로 그린다. 예전 순서(저장·옮기기·기울이기·돌리기)와 같은 그림이다.
test('grove tufts and leaf sprays fold their transforms: far fewer calls, the same picture as the step-by-step path',async t=>{
 const {s,sc}=await setup(t),saved=JSON.stringify(s);
 const rows=B.stems(s).filter(p=>p.a.startsWith('bamboo-')).slice(0,60);
 const paint=old=>{
  const c=createCanvas(900,700).getContext('2d'),queue=[];let calls=0;
  for(const k of ['drawImage','save','restore','translate','rotate','transform','scale','setTransform']){const f=c[k].bind(c);c[k]=(...a)=>{calls++;return f(...a);};}
  if(old)c.getTransform=undefined;                                // 변환을 읽을 수 없는 그림판은 예전 길로 간다
  c.setTransform(1.3,0,0,1.3,-60,1150);calls=0;
  A.livingBank(sc,c,360,576,s,F.World.BAMBOO_BAND,queue,rows,()=>false,sc.bambooBreeze(s));
  for(const row of queue)row.paintMeadow();
  for(const o of rows)A.sprayAtNode(sc,c,o,360,576,sc.bambooBreeze(s),.04,null);
  assert.equal(c.globalAlpha,1);
  return {calls,rows:queue.length,data:c.getImageData(0,0,900,700).data};
 };
 const before=paint(true),after=paint(false);
 assert(after.rows>8,'tufts in view: '+after.rows);
 assert(after.calls<before.calls*.5,`folded ${after.calls} / step by step ${before.calls}`);
 let inked=0,off=0;
 for(let i=3;i<before.data.length;i+=4){
  if(before.data[i]>8)inked++;
  if(Math.abs(before.data[i]-after.data[i])>6||Math.abs(before.data[i-2]-after.data[i-2])>10)off++;
 }
 assert(inked>20000,'painted pixels: '+inked);
 assert(off<inked*.002,`differing ${off} of ${inked}`);
 assert.equal(JSON.stringify(s),saved);
});

test('zoom leaves individual bamboo wind unchanged across consecutive frames',()=>{
 const sc=Object.create(Scene.prototype),s=F.create(10000,18);
 s.settings.reducedMotion=false;s.weather.wind=40;s.weather.wind_dir=.35;
 const motion=z=>{
  sc.camera={z};
  return Array.from({length:12},(_,i)=>{
   sc.phase=i/30;
   return sc.bambooSway(sc.bambooBreeze(s),{x:.6,y:-.8});
  });
 };
 const near=motion(1);
 assert.equal(new Set(near).size,12);
 for(const z of [.26,.32,.42,.54,.75])assert.deepEqual(motion(z),near);
 s.settings.reducedMotion=true;
 assert.equal(sc.bambooBreeze(s),null);
});

test('distant understory keeps every root and preserves the full detail beside a friend',async t=>{
 const {sc,draw,s}=await setup(t),rows=B.stems(s);
 sc.camera.z=.28;
 const full=draw(rows);
 sc.clusterFrame={clearOfFriends:()=>false};
 const near=draw(rows);
 assert.deepEqual(near.order,full.order);
 assert.ok(near.data.equals(full.data));
 sc.clusterFrame.clearOfFriends=()=>true;
 const far=draw(rows);
 assert.deepEqual(far.order,full.order);
 assert(!far.data.equals(full.data));
});

test('seasonal bamboo leaf strokes share one ground draw per tuft without touching nutrient stock',async t=>{
 const {s,sc,made}=await setup(t),rows=B.stems(s),before=JSON.stringify(s);
 const c=createCanvas(32,32).getContext('2d');
 const frame=()=>{
  let calls=0;
  c.drawImage=()=>calls++;
  const queue=[];
  A.livingBank(sc,c,360,576,s,F.World.BAMBOO_BAND,queue,rows,()=>false,null);
  assert.ok(queue.length>60);
  assert.equal(calls,queue.length+1,'one cached entrance and one wash per visible tuft');
 };
 for(const id of ['autumn','winter','spring','summer']){
  sc.cal=()=>({id});
  frame();const count=made();
  frame();assert.equal(made(),count);
 }
 assert.equal(JSON.stringify(s),before);
});

test('zoom crops transparent margins without cutting the moving tips or fern blades',async t=>{
 const {s,sc,o}=await setup(t);
 const stems=Array.from({length:12},(_,i)=>({...o,x:.42+.21*(i%4),y:-.67+.12*Math.floor(i/4),id:8+i}));
 sc.camera.z=3;
 const sprites=new Set();
 function paint(trim){
  const c=createCanvas(480,580).getContext('2d'),queue=[];
  sc.canvas=c.canvas;sc.ctx=c;sc.groveCrop=trim?A.crop:null;
  c.setTransform(3,0,0,3,-510,1140);
  const start=c.getTransform(),wind=sc.bambooBreeze(s);
  const draw=c.drawImage.bind(c);
  c.drawImage=(im,...args)=>{
   if(args.length===8&&(im.width===192||im.width===304))sprites.add(im);
   draw(im,...args);
  };
  A.livingBank(sc,c,360,576,s,F.World.BAMBOO_BAND,queue,stems,()=>false,wind);
  for(const row of queue)row.paintMeadow();
  for(const stem of stems)A.sprayAtNode(sc,c,stem,360,576,wind,sc.bambooSway(wind,stem),null);
  assert.deepEqual(c.getTransform(),start);
  assert.equal(c.globalAlpha,1);
  return c.getImageData(0,0,480,580).data;
 }
 for(const phase of [1,3.7]){
  sc.phase=phase;
  const full=paint(false),trim=paint(true);
  assert.ok(full.some(Boolean));
  let error=0;
  for(let i=0;i<full.length;i++)error+=Math.abs(full[i]-trim[i]);
  assert.ok(error/full.length<.02);
 }
 assert.ok([...sprites].some(im=>im.width===304));
 assert.ok([...sprites].some(im=>im.width===192));
 // Check the entire padded source rectangles as well as the visible crop.
 for(const im of sprites){
  const {width:w,height:h}=im;
  const c=createCanvas(w,h).getContext('2d');
  A.crop(c,im,0,0,w,h);
  assert.deepEqual(c.getImageData(0,0,w,h).data,im.getContext('2d').getImageData(0,0,w,h).data);
 }
});
test('slow live frames can drop overlapping accents while keeping the rooted fan in motion',async t=>{
 const {o,sc,draw}=await setup(t);
 const full=draw([o]).data;
 sc.farLive=true;sc.groveTiming={cap:1};
 assert.ok(full.equals(draw([o]).data));
 sc.rootWash={accents:[{}]};
 const light=draw([o]);
 assert.deepEqual(light.order,[o.y]);
 assert.ok(!full.equals(light.data));
 sc.phase+=2;
 assert.ok(!light.data.equals(draw([o]).data));
 sc.phase=1;sc.groveTiming.cap=2;
 assert.ok(full.equals(draw([o]).data));
});
test('live bamboo batches retain depth, wind and contact without rebuilding on pan or rain',async t=>{
 const {s,o,sc,made}=await setup(t);
 const canvas=createCanvas(420,510),c=canvas.getContext('2d'),native=c.drawImage.bind(c);
 let calls=0;
 c.drawImage=(...args)=>{calls++;native(...args);};
 Object.assign(sc,{canvas,ctx:c,farLive:true,groveCrop:A.crop});
 const root={...o,id:17,x:.52,y:-.53,growthScale:1};
 const draw=(pan=0)=>{
  c.resetTransform();c.clearRect(0,0,420,510);c.setTransform(2,0,0,2,-160+pan,920);
  const m=c.getTransform(),layers=[];
  A.livingBank(sc,c,360,576,s,F.World.BAMBOO_BAND,layers,[root],()=>false,sc.bambooBreeze(s));
  assert.deepEqual(layers.map(p=>p.at),[root.y]);
  calls=0;layers[0].paintMeadow();
  assert.deepEqual(c.getTransform(),m);assert.equal(c.globalAlpha,1);
  return Buffer.from(c.getImageData(0,0,420,510).data.buffer);
 };
 const live=draw(),warm=made(),batched=calls;
 assert.ok(batched>=2&&batched<=3);
 sc.farLive=false;const direct=draw();
 assert.equal(calls-batched,4);
 let difference=0,weight=0;
 for(let i=3;i<live.length;i+=4){
  difference+=Math.abs(live[i]-direct[i]);weight+=direct[i];
 }
 assert.ok(difference/weight<.15,'relative coverage difference '+difference/weight);
 sc.farLive=true;sc.phase+=2;assert.ok(!live.equals(draw()));
 Object.assign(s.weather,{kind:'rain',intensity:65});draw(8);
 s.settings.reducedMotion=true;const rest=draw(10);sc.phase+=3;
 assert.ok(rest.equals(draw(10)));assert.equal(made(),warm);
 sc.cal=()=>({id:'autumn'});assert.ok(!rest.equals(draw(10)));
});
test('dense old stands stop allocating tiles once the live view is warm',async t=>{
 const {s,sc,made}=await setup(t);
 const rows=B.stems(s),canvas=createCanvas(480,720),c=canvas.getContext('2d');
 Object.assign(sc,{canvas,ctx:c,farLive:true,camera:{z:.6}});
 c.translate(0,480);c.scale(.38,.38);
 function paint(){
  const queue=[];
  A.livingBank(sc,c,360,576,s,F.World.BAMBOO_BAND,queue,rows,()=>false,sc.bambooBreeze(s));
  for(const layer of queue)layer.paintMeadow();
  sc.phase+=.11;
  assert.ok(queue.length>30);
 }
 for(let i=0;i<16;i++)paint();
 const count=made();
 for(let i=0;i<6;i++)paint();
 assert.equal(made(),count);
});
