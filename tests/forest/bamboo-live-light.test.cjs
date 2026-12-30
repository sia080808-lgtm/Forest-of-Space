'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const {createCanvas,loadImage}=require('@napi-rs/canvas');
const web=__dirname+'/../../app/src/main/assets/web/';
const F=globalThis.Forest=require(web+'engine');
const art=require(web+'regional-art').bamboo;
const Scene=vm.runInNewContext(fs.readFileSync(web+'scene.js','utf8')+'\nForestScene',
 {Forest:F,ForestEffects:{canvas:createCanvas},devicePixelRatio:2,requestAnimationFrame(){}});

test('shared ground refreshes with lighting and camera changes and bypasses previews',()=>{
 const canvas=createCanvas(150,100),c=canvas.getContext('2d');
 const sc=Object.assign(Object.create(Scene.prototype),{canvas,ctx:c,farLive:true});
 const floor={};
 let ticks=0,epoch={};
 const paint=()=>sc.soilPair(c,floor,.7,()=>ticks++,epoch,'ground');
 for(let i=0;i<6;i++)paint();
 assert.equal(ticks,3);
 epoch={};paint();paint();assert.equal(ticks,4);
 c.translate(1,0);paint();paint();paint();paint();assert.equal(ticks,7);
 sc.editing=true;paint();sc.editing=false;
 sc.facilityPreview={};paint();sc.facilityPreview=null;
 sc.farLive=false;paint();assert.equal(ticks,10);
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

function liveScene(){
 const s=F.create(0,52);s.world.lowerScrollPreview=true;
 const Camera=require(web+'camera'),camera=new Camera(),canvas=createCanvas(720,1096);
 camera.resize(360,548);camera.setWorld({x0:-.25,x1:3.3,y0:-1.71,y1:4.3},true,2);
 const sc=Object.assign(Object.create(Scene.prototype),{state:()=>s,camera,canvas,w:360,h:576,
  vw:360,vh:548,last:0,ready:true,draw(){}});
 sc.resizeBacking();
 return sc;
}

test('slow close-up, minimum zoom, garden, south and re-entry all keep the original resolution',()=>{
 const sc=liveScene(),{camera,canvas}=sc;
 let draws=0;
 sc.draw=()=>{draws++;assert.equal(canvas.width,720);assert.equal(canvas.height,1096);};
 for(const [x,y,z] of [[.2,-1,3],[.2,-1,camera.zMin],[.5,.6,1],[.7,2.1,.5],[.2,-1,3]]){
  camera.zoom(z);camera.follow({x,y});
  const saved=camera.snapshot();
  for(const ms of [34,95,95,95,95,95,95,3200,34])sc.frame(sc.last+ms);
  assert.deepEqual(camera.snapshot(),saved);
 }
 assert.equal(draws,45);
});

test('persistent stalls in ordinary play never shrink the drawing surface or reset the canvas',()=>{
 const sc=liveScene(),c=sc.canvas.getContext('2d');
 c.fillRect(0,0,1,1);
 for(let n=0;n<100;n++)sc.frame(sc.last+100);
 assert.equal(sc.canvas.width,720);assert.equal(sc.canvas.height,1096);
 assert.equal(c.getImageData(0,0,1,1).data[3],255);
});

test('actual viewport changes and explicit wallpaper size still resize the canvas',()=>{
 const sc=liveScene(),{canvas}=sc;
 canvas.getBoundingClientRect=()=>({width:412,height:780});
 sc.measure();
 assert.equal(canvas.width,824);assert.equal(canvas.height,1560);
 sc.liveWallpaper=true;sc.pixelCap=1.25;sc.resizeBacking();
 sc.frame(95);assert.equal(canvas.width,515);assert.equal(canvas.height,975);
});

test('leaving the grove and returning uses the same source without allocating stem buffers',()=>{
 const sc=liveScene(),canvas=sc.canvas,c=canvas.getContext('2d'),sprite=createCanvas(48,64);
 sprite.getContext('2d').fillRect(5,7,30,55);
 const stem={a:'bamboo-single.webp',id:21,x:.16,y:.25,w:.25,h:.22};
 const originalDraw=c.drawImage.bind(c);
 let count=0;
 c.drawImage=(source,...args)=>{assert.equal(source,sprite);count++;originalDraw(source,...args);};
 let visible=true;
 sc.draw=()=>{c.clearRect(0,0,720,1096);if(visible)sc.paintBambooStem(c,360,576,stem,sprite);};
 sc.frame(100);
 const original=canvas.toBuffer('image/png');
 visible=false;sc.frame(1700);sc.frame(3850);
 assert.notDeepEqual(canvas.toBuffer('image/png'),original);
 visible=true;sc.frame(3900);
 assert.equal(count,2);assert.deepEqual(canvas.toBuffer('image/png'),original);
});
