'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const web=__dirname+'/../../app/src/main/assets/web/';
const Forest=globalThis.Forest=require(web+'engine.js');
const E=Forest.Environment,L=require(web+'seasonal-light.js');
const FX=globalThis.ForestEffects=require(web+'world-effects.js');

function clearDay(){
 const s=Forest.create(0,17);
 Object.assign(s.weather,{kind:'sun',transition:0,wind:0});
 return s;
}
function sample(s,t){s.worldTick=t;return E.solar(s);}
test('shared sun follows the 1200-second cycle and is continuous at dawn, noon and sunset',()=>{
 const s=clearDay();let prev=sample(s,1199);
 for(let t=0;t<=1200;t++){
  const now=sample(s,t);
  assert.equal(E.solar(s),now);
  for(const key of ['cast','direct','elevation','warmth','morning','evening','night']){
   assert.ok(Number.isFinite(now[key])&&Math.abs(now[key])<=1,key+' at '+t);
   assert.ok(Math.abs(now[key]-prev[key])<.055,key+' changed too fast at '+t);
  }
  if(t>=600&&t<1140)assert.equal(now.direct,0);
  prev=now;
 }
 const am=sample(s,60),noon=sample(s,300),pm=sample(s,540);
 assert.ok(am.cast>.9&&pm.cast<-.9&&Math.abs(noon.cast)<.001);
 assert.ok(noon.direct>am.direct&&noon.elevation>pm.elevation);
 assert.deepEqual(sample(s,0),sample(s,1200));
 s.previewTime='dusk';assert.ok(E.solar(s).cast<-.9);
 s.previewTime='deep';assert.equal(E.solar(s).direct,0);
});

test('weather and preview changes in the same tick invalidate lighting without mutating state',()=>{
 const s=clearDay();s.worldTick=300;
 const a=JSON.stringify(s);
 assert.equal(E.solar(s).direct,1);L.profile(s,E.calendar(s),1);
 assert.equal(JSON.stringify(s),a);
 for(const [kind,wind] of [['sun',70],['sun',0],['cloud',15],['fog',20],['rain',10],['snow',20]]){
  Object.assign(s.weather,{transition:0,kind,wind});
  const original=E.solar(s).direct;
  s.environment.visualFrom=E.weatherProfile(s);
  Object.assign(s.weather,{transition:10,kind:'rain'});
  assert.ok(Math.abs(E.solar(s).direct-original)<.001,kind+' transition starts at the current light');
  s.weather.transition=5;assert.ok(Math.abs(E.solar(s).direct-original*.5)<.001);
  s.weather.transition=0;assert.equal(E.solar(s).direct,0);
 }
 s.weather.kind='sun';s.environment.storm={};assert.equal(E.solar(s).direct,0);
});

test('moving and mirroring an object keeps its foot and sun direction, with one shared mask',()=>{
 const s=clearDay(),src=FX.canvas(100,100),k=src.getContext('2d');
 k.fillStyle='#444';k.fillRect(35,0,30,100);
 const c=FX.canvas(420,180).getContext('2d');
 const draw=c.drawImage.bind(c),tiles=new Set();
 c.drawImage=(im,...rest)=>{tiles.add(im);draw(im,...rest)};
 function center(t,x,flip){
  c.clearRect(0,0,420,180);
  const light=sample(s,t);
  L.object(c,light,src,x,40,100,100,.5,flip,.6);
  let n=0,dx=0,dy=0;const p=c.getImageData(0,0,420,180).data;
  for(let i=0;i<p.length/4;i++){
   const a=p[i*4+3];n+=a;dx+=a*(i%420+.5-x);dy+=a*(Math.floor(i/420)+.5-40);
  }
  if(!n)return null;
  assert.equal(c.globalAlpha,1);
  assert.ok(p[(41*420+x)*4+3]>0);
  return [dx/n,dy/n];
 }
 const a=center(60,110,false),b=center(60,260,true),m=center(300,260,true),d=center(553,260,true);
 assert.ok(a[0]>23&&Math.abs(b[0]-a[0])<1&&d[0]<-23&&Math.abs(m[0])<1);
 assert.ok(a[1]>m[1]*1.8&&d[1]>m[1]*1.8);
 assert.equal(center(750,110,false),null);assert.equal(tiles.size,1);
});

test('one stable soil layer keeps screen resolution and invalidates on pan, zoom, season and light',()=>{
 const fs=require('node:fs'),vm=require('node:vm');
 const Scene=vm.runInNewContext(fs.readFileSync(web+'scene.js','utf8')+'\nForestScene',{Forest,ForestEffects:FX});
 const canvas=FX.canvas(140,110),c=canvas.getContext('2d');
 const sc=Object.assign(Object.create(Scene.prototype),{ctx:c,canvas,regionalLite:true});
 const source={},other={};let paintCount=0;
 function render(scene=source,alpha=.75,x=25,z=2,winter=0){
  c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,140,110);
  c.setTransform(z,0,0,z,x,20);
  sc.soilPair(c,scene,alpha,k=>{
   paintCount++;
   k.fillStyle=scene===source?'#6a9758':'#4c4331';
   k.fillRect(0,0,12,20);k.save();k.globalAlpha*=alpha;k.fillStyle='#eacc89';
   k.fillRect(3,2,5,8);k.restore();
  },winter);
  assert.equal(c.getTransform().e,x);
  return Buffer.from(c.getImageData(0,0,140,110).data);
 }
 const before=render();
 for(let i=0;i<8;i++)assert.deepEqual(render(),before);
 assert.equal(paintCount,3);
 const buffer=sc.soilLayer.image;
 assert.equal(buffer.width,140);assert.equal(buffer.height,110);
 const pan=render(source,.75,50);
 assert.notDeepEqual(before,pan);
 assert.equal(pan[4*(140*24+27)+3],0);
 assert.notDeepEqual(render(source,.75,50,1),pan);
 assert.notDeepEqual(render(source,.15),before);
 for(let i=0;i<6;i++)assert.notDeepEqual(render(other),before);
 assert.equal(sc.soilLayer.image,buffer);
 const stable=paintCount;
 render(other,.75,25,2,1);
 assert.equal(paintCount,stable+1);
 const count=paintCount;
 sc.editing=true;render(other);render(other);
 assert.equal(paintCount,count+2);
});

test('stream paint follows the real course and respects previews, wet friends and map ends',()=>{
 const fs=require('node:fs'),vm=require('node:vm'),admin=require(web+'admin.js');
 const Scene=vm.runInNewContext(fs.readFileSync(web+'scene.js','utf8')+'\nForestScene',{Forest,ForestEffects:FX});
 const sc=Object.create(Scene.prototype),s=clearDay();
 for(const id of Forest.World.ADMIN_AREAS)if(!Forest.World.areaOpen(s,id))admin.run(Forest,s,'area',id,true);
 const far={x0:1.1,x1:2.65,y0:3.35,y1:4.89};
 assert.equal(sc.streamInView(s,far,[]),false);
 assert.equal(sc.streamInView(s,far,[{}]),true);
 assert.equal(sc.streamInView(s,null),true);
 assert.equal(sc.streamInView(s,{...far,x1:3.45}),true);
 sc.editing=true;assert.equal(sc.streamInView(s,far),true);sc.editing=false;
 sc.streamPreview={active:true};assert.equal(sc.streamInView(s,far),true);
 sc.streamPreview=null;
 for(const p of Forest.World.streamGeometry(s).main){
  assert.ok(sc.streamInView(s,{x0:p.x-.01,x1:p.x+.01,y0:p.y+.11,y1:p.y+.2}));
 }
});

test('afterglow recedes with the last direct shadows',()=>{
 const s=clearDay(),sunset=sample(s,553),late=sample(s,593),after=sample(s,600);
 assert.ok(sunset.direct>.7&&sunset.warmth>.8);
 assert.ok(late.direct>0&&late.warmth<.3);
 assert.equal(after.direct,0);assert.ok(after.warmth<.12);
});

test('cached fern frame retains the seasonal blend, position, world clip and toggle',()=>{
 const fs=require('node:fs'),vm=require('node:vm');
 const s=clearDay(),cal={id:'summer',prev:'spring',blend:.65};
 const sandbox={Forest,ForestEffects:FX,ForestEnvironment:{calendar:()=>cal}};
 const Scene=vm.runInNewContext(fs.readFileSync(web+'scene.js','utf8')+'\nForestScene',sandbox);
 const canvas=FX.canvas(360,576),ctx=canvas.getContext('2d');
 const tile=(ink,x)=>{
  const image=FX.canvas(360,576),g=image.getContext('2d');
  g.fillStyle=ink;g.fillRect(x,4,95,205);return image;
 };
 const sc=Object.assign(Object.create(Scene.prototype),{
  canvas,ctx,assets:{frame:tile('#634f2b',5),frame_spring:tile('#56744a',22)},state:()=>s,
  camera:{fit:1,visibleHeight:576},vw:360,vh:576
 });
 function paint(lite){
  sc.regionalLite=lite;
  ctx.clearRect(0,0,360,576);ctx.save();ctx.beginPath();ctx.rect(20,0,340,576);ctx.clip();
  sc.drawFrame(ctx,ctx.getTransform());ctx.restore();
  return Buffer.from(ctx.getImageData(0,0,360,576).data);
 }
 assert.deepEqual(paint(true),paint(false));
 const layer=sc.borderLayer.tile;
 cal.blend=1;
 const summer=paint(true);
 assert.deepEqual(summer,paint(false));assert.equal(layer,sc.borderLayer.tile);
 sc.camera.visibleHeight=500;
 assert.notDeepEqual(paint(true),summer);assert.deepEqual(paint(true),paint(false));
 s.settings.showFrame=false;assert.ok(paint(true).every(x=>x===0));
});

test('a tree at the last ink step uses the original seasonal cell without an extra tile',()=>{
 const fs=require('node:fs'),vm=require('node:vm'),s=clearDay();
 let weight=.99;
 const art={snow:()=>0,treeInk:x=>x,treeOutline:()=>1,
  treeFrames:()=>[[['late',0],1-weight],[['early',1],weight]]};
 const Scene=vm.runInNewContext(fs.readFileSync(web+'scene.js','utf8')+'\nForestScene',
  {Forest,ForestSeasonArt:art,ForestEffects:FX});
 const a=FX.canvas(48,36),b=FX.canvas(48,36),atlas=FX.canvas(48,36);
 const sc=Object.assign(Object.create(Scene.prototype),{camera:{z:1},state:()=>s,
  assets:{zelkovaSeasons:atlas,zelkovaSeasons_late:a,zelkovaSeasons_early:b}});
 const c=FX.canvas(100,100).getContext('2d'),calls=[];
 c.drawImage=(...args)=>calls.push(args);
 const paint=()=>sc.paintTreeArt(c,{id:'zelkova-1',x:.5,y:.7},360,576,{id:'summer',prev:'spring',blend:.97},false);
 paint();assert.deepEqual(calls[0].slice(0,5),[b,24,0,24,18]);assert.equal(sc.treeSeasonTiles,undefined);
 weight=.94;paint();assert.equal(sc.treeSeasonTiles.size,1);
 weight=.99;sc.camera.z=.44;paint();assert.equal(sc.treeSeasonTiles.size,2);
});
