'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {createCanvas,loadImage}=require('@napi-rs/canvas');
const fs=require('node:fs'),vm=require('node:vm');
const web=__dirname+'/../../app/src/main/assets/web/';
const F=globalThis.Forest=require(web+'engine');
const W=require(web+'tree-wind'),B=F.BambooGrove;
const A=require(web+'regional-art').bamboo;
const Scene=vm.runInNewContext(fs.readFileSync(web+'scene.js','utf8')+'\nForestScene',{Forest:F,ForestTreeWind:W});
const asset=loadImage(web+'assets/forest/regions/bamboo-grove/sprites/north-bamboo-understory.webp');
async function setup(t){
 const old=globalThis.document;let count=0;
 globalThis.document={createElement(){count++;return createCanvas(1,1)}};
 t.after(()=>{if(old)globalThis.document=old;else delete globalThis.document;});
 const sc=Object.assign(Object.create(Scene.prototype),{camera:{z:1},phase:1,assets:{bambooUnderstory:await asset},cal:()=>({id:'summer'})});
 const s=F.create(0,410);s.world.lowerScrollPreview=true;
 Object.assign(s.weather,{wind:48,wind_dir:.3,kind:'sun',intensity:0});
 const o=B.stems(s).find(p=>p.id===3);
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
 assert.deepEqual(draw([o]).order,[o.y+.006]);
 const moved={...o,x:.52,y:-.69,growthScale:.89};
 assert.deepEqual(draw([moved]).order,[moved.y+.006]);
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
