'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const {createCanvas,loadImage}=require('@napi-rs/canvas');
const web=__dirname+'/../../app/src/main/assets/web/';
const F=globalThis.Forest=require(web+'engine');
const art=require(web+'regional-art').bamboo;
const Scene=vm.runInNewContext(fs.readFileSync(web+'scene.js','utf8')+'\nForestScene',
 {Forest:F,ForestEffects:{canvas:createCanvas},devicePixelRatio:2});

test('two static grove passes settle independently, refresh with light, layout and camera, bypass previews',()=>{
 const canvas=createCanvas(150,100),c=canvas.getContext('2d');
 const sc=Object.assign(Object.create(Scene.prototype),{canvas,ctx:c,farLive:true,regionalLite:false});
 const floor={},leaves={},ticks=[0,0];
 let epoch={},foot='1,42,100';
 function paint(){
  sc.soilPair(c,floor,.7,()=>ticks[0]++,epoch,'ground');
  sc.soilPair(c,leaves,true,()=>ticks[1]++,foot,'litter');
 }
 for(let i=0;i<6;i++)paint();
 assert.deepEqual(ticks,[3,3]);
 epoch={};paint();paint();assert.deepEqual(ticks,[4,3]);
 foot='1,45,101';paint();paint();assert.deepEqual(ticks,[4,4]);
 c.translate(1,0);paint();paint();paint();paint();assert.deepEqual(ticks,[7,7]);
 sc.editing=true;paint();sc.editing=false;
 sc.facilityPreview={};paint();sc.facilityPreview=null;
 sc.farLive=false;paint();assert.deepEqual(ticks,[10,10]);
});

test('visible source crop preserves reflected and sheared artwork, omits offscreen blits',()=>{
 const a=createCanvas(90,120),g=a.getContext('2d');
 g.fillStyle='#3e785d';g.fillRect(0,0,90,120);g.clearRect(30,25,20,90);
 const draw=crop=>{
  const c=createCanvas(120,100).getContext('2d');
  c.setTransform(-3,0,-.5,2,240,41);
  if(crop)art.crop(c,a,-5,-45,90,120);
  else c.drawImage(a,-5,-45,90,120);
  return c.getImageData(0,0,120,100).data;
 };
 const old=draw(false),now=draw(true);
 assert.ok(old.some(Boolean));
 assert.ok(old.every((v,i)=>Math.abs(v-now[i])<=2));
 let calls=0;
 art.crop({canvas:a,drawImage(){calls++}},a,200,200,90,120,90,120,[1,0,0,1,0,0]);
 assert.equal(calls,0);
});

test('live light groups preserve depth, move with wind, clear between frames and bypass photo and edit modes',async t=>{
 const dir=web+'assets/forest/regions/bamboo-grove/sprites/';
 const assets={bambooUnderstory:await loadImage(dir+'north-bamboo-understory.webp')};
 for(const name of ['dense','mixed','light','single','pair','arc','dry']){
  const file='bamboo-'+name+'.webp';
  assets['bambooArt_'+file]=await loadImage(dir+file);
 }
 const old=globalThis.document;
 globalThis.document={createElement:()=>createCanvas(1,1)};
 t.after(()=>{if(old===undefined)delete globalThis.document;else globalThis.document=old;});
 const s=F.create(15000,17);s.worldTick=90;s.weather.kind='sun';s.world.bambooBenches=[];
 const saved=JSON.stringify(s),b=F.World.BAMBOO_BAND;
 const canvas=createCanvas(560,620),c=canvas.getContext('2d');
 const leaf=createCanvas(84,29);
 const sc={bambooLeafArt:()=>({ochre:leaf,dry:leaf,green:leaf}),assets,canvas,ctx:c,camera:{z:1},phase:1,farLive:true,
  bambooPose:o=>({o,lean:0,bank:0}),bambooBreeze:()=>({time:sc.phase,strength:1}),
  bambooSway:()=>.035*Math.sin(sc.phase)};
 const w=canvas.width/(b.x1-b.x0),h=1.6*w;
 c.translate(-b.x0*w,-b.y0*h);
 const view={...b,y1:b.y0+canvas.height/h};
 function render(){
  const m=c.getTransform();
  c.fillStyle='#e5d4ab';c.fillRect(b.x0*w,b.y0*h,canvas.width,canvas.height);
  art.ground(sc,c,w,h,s,{id:'summer'},view);
  const layers=[];
  art.shafts(sc,c,w,h,s,view,layers);
  for(const layer of layers)layer.paintMeadow();
  assert.deepEqual(c.getTransform(),m);
  return {depth:layers.map(l=>l.at),data:c.getImageData(0,0,canvas.width,canvas.height).data};
 }
 const a=render(),rays=sc.groveRays,shade=sc.groveShade;
 assert.ok(rays&&shade&&a.depth.length);
 sc.phase=4;const changed=render();
 assert.ok(a.data.some((v,i)=>v!==changed.data[i]));
 sc.phase=1;const back=render();
 assert.equal(sc.groveRays,rays);assert.equal(sc.groveShade,shade);
 assert.deepEqual(back.data,a.data);
 delete sc.groveRays;delete sc.groveShade;
 sc.groveTiming={quiet:true};
 const calm=render();
 assert.equal(calm.depth.length,0);
 assert.ok(!sc.groveRays&&!sc.groveShade);
 assert.ok(calm.data.some((v,i)=>v!==a.data[i]));
 sc.farLive=false;
 const direct=render();
 assert.deepEqual([...new Set(direct.depth)],[...new Set(a.depth)]);
 assert.ok(direct.depth.length>a.depth.length);
 assert.ok(direct.data.reduce((n,v,i)=>n+Math.abs(v-a.data[i]),0)/a.data.length<2);
 sc.farLive=true;sc.recording=true;assert.deepEqual(render().depth,direct.depth);
 sc.recording=false;sc.editing=true;assert.equal(render().depth.length,0);
 assert.ok(!sc.groveRays&&!sc.groveShade);
 assert.equal(JSON.stringify(s),saved);
});

test('only repeated misses inside the grove shed effects, then pixels, without changing camera or photo scale',()=>{
 const s=F.create(77,11);s.world.lowerScrollPreview=true;
 const canvas=createCanvas(720,1096);
 let top=-1.48;
 const camera={z:1,world:(x,y)=>({x:x/360,y:top+y/548})};
 const sc=Object.assign(Object.create(Scene.prototype),{state:()=>s,canvas,vw:360,vh:548,camera});
 const sample=(dt,n=1)=>{for(let i=0;i<n;i++)sc.resizeBacking(sc.grovePixelCap(dt));};
 sample(.033);sample(.120);sample(.033,3);sample(.040,8);
 assert.equal(sc.groveTiming.quiet,false);
 sample(2);sample(.3,4);
 assert.equal(sc.groveTiming.quiet,true);
 assert.equal(canvas.width,720);
 sample(.033,8);assert.equal(canvas.width,720);
 sample(.055,4);assert.equal(canvas.width,450);
 sample(.1,4);assert.equal(canvas.width,360);
 sample(.033,12);assert.equal(canvas.width,360);
 assert.equal(camera.z,1);
 sc.resizeBacking();assert.equal(canvas.width,720);
 sample(.033);assert.equal(canvas.width,360);
 top=-.70;sample(.040);assert.equal(canvas.width,360);
 top=.10;sample(.090,12);assert.equal(canvas.width,720);
 assert.equal(sc.groveTiming,null);
 top=-1.48;
 for(const key of ['editing','recording','paused','inspector','liveWallpaper','firstMorning']){
  sc[key]=true;sample(.120,12);assert.equal(sc.groveTiming,null);sc[key]=false;
 }
 camera.overview=true;sample(.1,12);assert.equal(sc.groveTiming,null);
 camera.overview=false;s.world.lowerScrollPreview=false;sample(.1,12);
 assert.equal(sc.groveTiming,null);assert.equal(canvas.width,720);
});
