'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {createCanvas,loadImage}=require('@napi-rs/canvas');
const fs=require('node:fs'),vm=require('node:vm');
const web=__dirname+'/../../app/src/main/assets/web/';
const F=globalThis.Forest=require(web+'engine');
const W=require(web+'tree-wind'),B=F.BambooGrove;
const dir=web+'assets/forest/regions/bamboo-grove/sprites/';
const sprite=loadImage(dir+'bamboo-light.webp');
const source=fs.readFileSync(web+'scene.js','utf8')+'\nForestScene';
async function setup(makeCanvas=()=>assert.fail('unexpected grove buffer')){
 const feet=[],calls=[];
 const Scene=vm.runInNewContext(source,{Forest:F,ForestTreeWind:W,ForestEffects:{canvas:createCanvas},
  ForestRegionalArt:{bamboo:{rootShadow(c,w,h,o){feet.push([o.x*w,o.y*h]);}}},
  ForestBambooPlacement:{ground:[],shoots:[]},
  document:{createElement:makeCanvas}});
 const s=F.create(0,410);s.world.lowerScrollPreview=true;
 Object.assign(s.weather,{wind:48,wind_dir:.3,kind:'sun',intensity:0});
 const o=B.stems(s).find(p=>p.a==='bamboo-light.webp'&&p.x>.2&&p.x<1.1&&p.y>-.72&&p.y<-.48);
 assert.ok(o);
 const canvas=createCanvas(640,610),ctx=canvas.getContext('2d'),art=await sprite;
 const sc=Object.assign(Object.create(Scene.prototype),{camera:{z:1},phase:1,canvas,ctx,w:360,h:576,
  vw:640,vh:610,assets:{['bambooArt_'+o.a]:art},cal:()=>({id:'summer'}),preview:{},drawBambooLife(){},scenery(){}});
 ctx.translate(0,695);
 const paint=ctx.drawImage.bind(ctx);
 ctx.drawImage=(image,...args)=>{calls.push({image,m:ctx.getTransform(),args});paint(image,...args);};
 const draw=(row=o,view=null,covered=null)=>{
  const layers=[],before=ctx.getTransform();
  sc.drawingPicks=[];calls.length=feet.length=0;
  sc.drawBambooGrove(ctx,360,576,s,view,layers,[row],covered);
  for(const layer of layers)layer.paintMeadow();
  assert.deepEqual(ctx.getTransform(),before);
  assert.equal(ctx.globalAlpha,1);
  return layers;
 };
 return {s,o,draw,sc,feet,calls,art};
}

test('bamboo follows the same travelling wind as a tree at the same position across consecutive frames',async()=>{
 const {sc,s,o}=await setup();
 for(const wind of [0,6,7,20,35,48,70])for(const bearing of [0,.3,Math.PI,Math.PI/2]){
  Object.assign(s.weather,{wind,wind_dir:bearing});
  for(let n=0;n<12;n++){
   sc.phase=n/12;
   const expected=W.band(wind)?-W.breezeShear({wind,bearing,phase:sc.phase,x:o.x*360,y:o.y*576,facing:1}):0;
   for(const z of [.5,1,3]){
    sc.camera.z=z;
    assert.equal(sc.bambooSway(sc.bambooBreeze(s),o),expected);
   }
  }
 }
});

test('one original image per visible culm, with the same rooted shadow and touch mask when mirrored',async()=>{
 const {s,o,draw,sc,feet,calls,art}=await setup(),saved=JSON.stringify(s);
 const angles=new Set();
 for(const phase of [1,2,3]){
  sc.phase=phase;
  for(const f of [0,1]){
   const layers=draw({...o,f});
   assert.deepEqual(layers.map(row=>row.at),[o.y]);
   assert.deepEqual(feet,[[o.x*360,o.y*576]]);
   assert.equal(calls.length,1);assert.equal(calls[0].image,art);
   const {m}=calls[0];angles.add(m.c);
   assert.equal(m.a,f?-1:1);
   assert.ok(Math.abs(m.e-o.x*360)<.001&&Math.abs(m.f-695-o.y*576)<.001);
   assert.equal(sc.drawingPicks.length,1);
   assert.deepEqual([...sc.drawingPicks[0].m],[m.a,m.b,m.c,m.d,m.e,m.f]);
  }
 }
 assert.equal(angles.size,3);
 assert.equal(JSON.stringify(s),saved);
});

test('shared ground supplies its own shadow, preview and winter use the fixed foot',async()=>{
 const {sc,draw,feet,calls}=await setup();
 sc.rootWash={};draw();assert.equal(feet.length,0);
 sc.editing=true;draw();assert.equal(feet.length,1);assert.ok(calls[0].m.c===0);
 sc.editing=false;sc.cal=()=>({id:'winter'});draw();assert.equal(feet.length,1);
});

test('moved and growing culms keep their real size and do not leave foliage or shadows at hidden sites',async()=>{
 const {draw,o,feet,calls,sc}=await setup();
 const moved=Object.freeze({...o,x:.52,y:-.69,growthScale:.89});
 draw(moved);
 assert.deepEqual(feet,[[.52*360,-.69*576]]);
 assert.equal(calls[0].args[2],o.w*.89*360);
 for(const layers of [()=>draw(moved,null,p=>p.id===o.id),()=>draw(moved,{x0:2,x1:3,y0:-1,y1:0})]){
  assert.equal(layers().length,0);
  assert.equal(feet.length+calls.length+sc.drawingPicks.length,0);
 }
});

test('season, rain and repeated zoom never substitute another image or add passes to a standing culm',async()=>{
 const {draw,s,sc,calls,art}=await setup();
 for(const id of ['spring','summer','autumn','winter']){
  sc.cal=()=>({id});
  for(const z of [3,.5,1,3]){
   sc.camera.z=z;sc.phase+=.12;s.weather.kind=z===3?'rain':'sun';
   draw();assert.equal(calls.length,1);assert.equal(calls[0].image,art);
  }
 }
});

test('only actual fern sites are queued under the bamboo and covered sites stay hidden',async()=>{
 let made=0;
 const {sc,s}=await setup(()=>{made++;return createCanvas(1,1)});
 s.started=true;s.environment.tutorialDone=true;s.sunlight.balance=450;
 s.world.lowerScrollPreview=false;s.world.bambooTrailFound=true;F.unlockArea(s,'lower');
 sc.assets.bambooUnderstory=await loadImage(dir+'north-bamboo-understory.webp');
 const saved=JSON.stringify(s),sites=F.World.BambooFerns.drafts(s,sc.preview).filter(p=>!p.stored&&!p.dormant);
 assert.ok(sites.length>0);
 const queue=[];
 sc.drawBambooUnderstory(sc.ctx,360,576,s,null,queue);
 assert.deepEqual(queue.map(l=>l.at),sites.map(p=>p.y));
 const hidden=[];
 sc.drawBambooUnderstory(sc.ctx,360,576,s,null,hidden,()=>true);
 assert.equal(hidden.length,0);assert.equal(made,1,'one shared fern atlas');
 assert.equal(JSON.stringify(s),saved);
});
