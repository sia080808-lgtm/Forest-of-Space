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

test('visible feet use one fixed brush independent of density, wind and zoom',t=>{
 const old=globalThis.document,canvas=createCanvas(360,576);
 let made=0;
 globalThis.document={createElement(){made++;return createCanvas(1,1)}};
 t.after(()=>{if(old===undefined)delete globalThis.document;else globalThis.document=old;});
 const c=canvas.getContext('2d'),view={x0:0,x1:1,y0:0,y1:1};
 const root={x:.40,y:.5,w:.23,h:.55};
 const stamp=o=>art.rootShadow(c,360,576,o,view);
 const alpha=(x,y)=>c.getImageData(Math.round(x*360),Math.round(y*576),1,1).data[3];
 stamp({...root,x:2});assert.equal(made,0);
 stamp(root);
 const first=alpha(root.x,root.y);
 assert.ok(first>0&&first<90);
 assert.equal(alpha(root.x,.45),0);
 for(let n=0;n<16;n++)stamp({...root,x:.57+n*.012});
 assert.equal(alpha(root.x,root.y),first);
 stamp(root);assert.ok(alpha(root.x,root.y)>first);
 c.clearRect(0,0,360,576);
 stamp({...root,x:.7});
 assert.equal(alpha(root.x,root.y),0);
 assert.equal(alpha(.7,root.y),first);
 c.scale(3,3);stamp({...root,x:.18,y:.15});
 assert.ok(alpha(.54,.45)>0);
 assert.equal(made,1);
 assert.equal(c.globalAlpha,1);
});

test('the ground never projects crowns or allocates light buffers, including photos and previews',async t=>{
 const dir=web+'assets/forest/regions/bamboo-grove/sprites/';
 const assets={bambooUnderstory:await loadImage(dir+'north-bamboo-understory.webp'),
  'bambooArt_bamboo-dense.webp':await loadImage(dir+'bamboo-dense.webp')};
 const old=globalThis.document;
 let made=0;
 globalThis.document={createElement(){made++;return createCanvas(1,1)}};
 t.after(()=>{if(old===undefined)delete globalThis.document;else globalThis.document=old;});
 const s=F.create(15000,17);s.worldTick=90;s.weather.kind='sun';s.world.bambooBenches=[];
 const saved=JSON.stringify(s),b=F.World.BAMBOO_BAND;
 const canvas=createCanvas(560,620),c=canvas.getContext('2d');
 const leaf=createCanvas(84,29);
 const unexpected=()=>assert.fail('ground pass walked the living canopy');
 const sc={bambooLeafArt:()=>({ochre:leaf,dry:leaf,green:leaf}),assets,canvas,ctx:c,camera:{z:1},phase:1,
  bambooPose:unexpected,bambooBreeze:unexpected,bambooSway:unexpected};
 const w=canvas.width/(b.x1-b.x0),h=1.6*w;
 c.translate(-b.x0*w,-b.y0*h);
 const view={...b,y1:b.y0+canvas.height/h};
 function render(){
  const m=c.getTransform();
  c.fillStyle='#e5d4ab';c.fillRect(b.x0*w,b.y0*h,canvas.width,canvas.height);
  art.ground(sc,c,w,h,s,{id:'summer'},view);
  assert.deepEqual(c.getTransform(),m);
  return c.getImageData(0,0,canvas.width,canvas.height).data;
 }
 const image=render(),count=made;
 for(const mode of ['farLive','recording','inspector']){
  sc[mode]=true;sc.phase++;
  assert.deepEqual(render(),image);sc[mode]=false;
 }
 sc.editing=true;render();
 assert.equal(made,count);
 for(const name of ['shafts','receive','friendShade','over'])assert.equal(art[name],undefined);
 assert.equal(JSON.stringify(s),saved);
});

test('only repeated misses inside the grove lower pixel cost, without changing camera or photo scale',()=>{
 const s=F.create(77,11);s.world.lowerScrollPreview=true;
 const canvas=createCanvas(720,1096);
 let top=-1.48;
 const camera={z:1,world:(x,y)=>({x:x/360,y:top+y/548})};
 const sc=Object.assign(Object.create(Scene.prototype),{state:()=>s,canvas,vw:360,vh:548,camera});
 const sample=(dt,n=1)=>{for(let i=0;i<n;i++)sc.resizeBacking(sc.grovePixelCap(dt));};
 sample(.033);sample(.120);sample(.033,3);sample(.040,8);
 assert.equal(sc.groveTiming.cap,2);
 sample(2);sample(.3,2);sample(.033,2);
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

test('a second close-up remembers sustained slow grove frames across a short launcher visit',()=>{
 const s=F.create(0,27);s.world.lowerScrollPreview=true;
 const canvas=createCanvas(720,1096);
 let top=-1.34;
 const camera={z:2.1,world:(x,y)=>({x:x/(360*camera.z),y:top+y/(548*camera.z)})};
 const sc=Object.assign(Object.create(Scene.prototype),{state:()=>s,canvas,vw:360,vh:548,camera,last:0});
 const frame=ms=>{sc.last+=ms;sc.resizeBacking(sc.grovePixelCap(ms/1000));return canvas.width;};
 assert.equal(frame(34),720);
 assert.equal(frame(105),720);
 assert.equal(frame(34),720);
 assert.equal(frame(34),720);
 assert.equal(frame(34),720);
 assert.equal(frame(94),720);
 assert.equal(frame(91),360);
 camera.z=.51;assert.equal(frame(34),720);
 camera.z=1;assert.equal(frame(3200),720);
 camera.z=2.1;assert.equal(frame(34),360);
 for(const key of ['recording','editing','inspector','liveWallpaper']){
  sc[key]=true;assert.equal(frame(34),720);sc[key]=false;
  assert.equal(frame(34),360);
 }
 top=.2;assert.equal(frame(34),720);
 top=-1.34;assert.equal(frame(46000),720);
 assert.equal(frame(34),720);
 assert.equal(camera.z,2.1);
});

test('ordinary play backs off after persistent stalls only, then recovers without a relaunch',()=>{
 const s=F.create(0,42),canvas=createCanvas(720,1096);
 const camera={z:1,world:(x,y)=>({x:x/360,y:y/548})};
 const sc=Object.assign(Object.create(Scene.prototype),{state:()=>s,canvas,vw:360,vh:548,camera,last:0});
 const sample=(dt,n=1)=>{for(let i=0;i<n;i++)sc.resizeBacking(sc.worldPixelCap(dt));return canvas.width;};
 assert.equal(sample(.09,6),720);
 assert.equal(sample(2),720,'resume clears the earlier window');
 assert.equal(sample(.033,9),720);
 assert.equal(sample(.15),720);
 assert.equal(sample(.09,10),540);
 assert.equal(sample(.034,170),540);
 assert.equal(sample(.034,10),720);
 for(const key of ['editing','paused','recording','inspector','liveWallpaper','firstMorning']){
  sc[key]=true;assert.equal(sample(.12,12),720);sc[key]=false;
 }
 camera.overview=true;assert.equal(sample(.12,12),720);
});

test('slow close-up → pinch to minimum zoom → another region keeps the pixel cap until stable',()=>{
 const s=F.create(0,52);s.world.lowerScrollPreview=true;
 const Camera=require(web+'camera'),camera=new Camera(),canvas=createCanvas(720,1096);
 camera.resize(360,548);camera.setWorld({x0:-.25,x1:3.3,y0:-1.71,y1:4.3},true,2);
 const sc=Object.assign(Object.create(Scene.prototype),{state:()=>s,camera,canvas,vw:360,vh:548,last:0});
 const frame=(ms,n=1)=>{
  for(let i=0;i<n;i++){sc.last+=ms;sc.resizeBacking(sc.worldPixelCap(ms/1000));}
  return canvas.width;
 };
 camera.zoom(3);camera.follow({x:.2,y:-1});
 assert.equal(frame(34),720);
 assert.equal(frame(95,2),360);
 camera.zoom(camera.zMin);
 assert.equal(camera.z,.5);
 assert.equal(frame(34),360);
 camera.zoom(.56);assert.equal(frame(34),360);
 camera.zoom(.5);camera.follow({x:.7,y:2.1});
 const saved=camera.snapshot();
 assert.equal(frame(95,20),360);
 assert.equal(sc.groveTiming,null);
 assert.equal(frame(34,59),360);
 assert.equal(frame(34),540);
 assert.equal(frame(34,180),720);
 assert.deepEqual(camera.snapshot(),saved);
 assert.equal(frame(93,20),360,'ordinary wide play can also respond to sustained stalls');
 camera.setOverview(true);assert.equal(frame(93,20),720);
 camera.setOverview(false);assert.equal(frame(34),720);
});

test('leaving the grove releases only idle grove canvases and rebuilds identical crowns on return',()=>{
 const env={Forest:F,ForestEffects:{canvas:createCanvas},devicePixelRatio:2,
  document:{createElement:()=>createCanvas(1,1)},requestAnimationFrame(){}};
 const Live=vm.runInNewContext(fs.readFileSync(web+'scene.js','utf8')+'\nForestScene',env);
 const canvas=createCanvas(120,160),c=canvas.getContext('2d'),art=createCanvas(48,64);
 art.getContext('2d').fillRect(5,7,30,55);
 const sc=Object.assign(Object.create(Live.prototype),{canvas,ctx:c,w:360,vw:60,vh:80,ready:true,last:0,
  cal:()=>({id:'autumn'}),camera:{scale:1,z:2},soilLayer:{},groveTufts:{},groveLitter:{}});
 const soil=sc.soilLayer,stem={a:'bamboo-single.webp',id:21,x:.16,y:.25,w:.25,h:.22};
 let visible=true;
 sc.draw=()=>{c.clearRect(0,0,120,160);if(visible)sc.paintBambooStem(c,360,576,stem,art);};
 sc.frame(100);
 const original=canvas.toBuffer('image/png'),bank=sc.groveStems;
 assert.ok(bank.has(art));
 visible=false;sc.frame(1700);assert.equal(sc.groveStems,bank);
 visible=true;sc.frame(1800);assert.equal(sc.groveStems,bank);
 visible=false;sc.frame(3700);assert.equal(sc.groveStems,bank);
 sc.frame(3850);
 for(const key of ['groveStems','groveTufts','groveLitter'])assert.equal(sc[key],null);
 assert.equal(sc.soilLayer,soil);
 visible=true;sc.frame(3900);
 assert.notEqual(sc.groveStems,bank);
 assert.deepEqual(canvas.toBuffer('image/png'),original);
});

test('stone lamp has two bright windows and a low ground reflection that follows the sprite',()=>{
 const s=F.create(15000,17),D=F.BambooDecor;
 const sc=Object.assign(Object.create(Scene.prototype),{assets:{bambooDecor:createCanvas(1536,1024)},objectSnowAt:()=>0});
 const tile=sc.makeLampLight(),g=tile.getContext('2d');
 const alpha=(x,y)=>g.getImageData(x,y,1,1).data[3];
 assert(alpha(54,197)>alpha(69,197));
 assert(alpha(83,197)>alpha(69,197));
 assert(alpha(71,64)>alpha(128,7));
 const p={id:D.LAMP+'-1',x:1.53,y:-.7,flip:false};
 const view={x0:1,y0:-1.2,x1:2,y1:-.2};
 require(web+'admin').run(F,s,'area','lower',true);sc.restorePreview=p;
 function render(tick){
  s.worldTick=tick;
  const c=createCanvas(360,576).getContext('2d'),layers=[];
  c.translate(-view.x0*360,-view.y0*576);
  const ground=sc.drawRegionalDecor(c,360,576,s,view,layers,'lower');
  for(const paint of ground)paint();
  for(const layer of layers)layer.paintMeadow();
  return c.getImageData(0,0,360,576).data;
 }
 assert(!render(F.Environment.TIME_START.noon).some(Boolean));
 assert(!sc.lampLight);
 const lit=render(F.Environment.TIME_START.night),cached=sc.lampLight;
 assert(lit.some(Boolean));
 p.flip=true;assert.notDeepEqual(render(F.Environment.TIME_START.night),lit);
 assert.equal(sc.lampLight,cached);
 sc.restorePreview=null;
 assert(!render(F.Environment.TIME_START.night).some(Boolean));
});
