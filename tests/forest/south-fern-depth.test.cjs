'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const vm=require('node:vm'),fs=require('node:fs');
const {createCanvas,loadImage}=require('@napi-rs/canvas');
const web=__dirname+'/../../app/src/main/assets/web/';
const F=globalThis.Forest=require(web+'engine.js');
const FX=globalThis.ForestEffects=require(web+'world-effects.js');
globalThis.ForestTreeWind=require(web+'tree-wind.js');
const south=require(web+'regional-art.js').south;
const Scene=vm.runInNewContext(fs.readFileSync(web+'scene.js','utf8')+'\nForestScene',{Forest:F,ForestEffects:FX});
const w=360,h=576;
function setup(){
 const s=F.create(0,410);
 s.worldTick=7200;F.World.openLake(s);s.sunlight.balance=1900;F.unlockArea(s,'south');
 const p=s.individuals[0];
 Object.assign(p,{active:true,x:.096,y:1.745,visualStage:3});
 const sc=Object.assign(Object.create(Scene.prototype),{w,h,state:()=>s,camera:{z:1},phase:1});
 return {sc,s,p};
}
test('the complete wind-bent fern is deferred to its root, without a second foot overlay',async()=>{
 const {sc,s,p}=setup();
 sc.assets={bambooUnderstory:await loadImage(web+'assets/forest/regions/bamboo-grove/sprites/north-bamboo-understory.webp')};
 Object.assign(s.weather,{wind:55,wind_dir:0,kind:'sun',transition:0});
 const save=JSON.stringify(s);
 function draw(){
  const c=createCanvas(224,224).getContext('2d');
  c.setTransform(2.5,0,0,2.5,112-w*p.x*2.5,174-h*p.y*2.5);
  const world=c.getTransform(),layers=[],roots=[];
  south.ferns(sc,c,w,h,s,{id:'summer',blend:1},F.World.REGIONS.south,r=>roots.push(r),layers);
  const pixels=()=>c.getImageData(0,0,224,224).data;
  assert.ok(layers.length);
  assert.ok(!pixels().some(Boolean),'the landscape pass has not baked in an extra copy');
  for(const layer of layers){
   roots.length=0;
   layer.paintMeadow();
   assert.ok(roots.every(root=>root.y===layer.at));
   assert.deepEqual(c.getTransform(),world);
  }
  const all=pixels();
  assert.ok(all.slice(0,224*145*4).some(Boolean),'fronds extend above the old ankle mask');
  return all;
 }
 const first=draw();sc.phase=3.2;
 assert.notDeepEqual(draw(),first);
 assert.equal(JSON.stringify(s),save);
});
test('the wide camera draws a whole front plant over a walker only while the feet are behind its root',()=>{
 const {sc,p}=setup();
 const c=createCanvas(80,90).getContext('2d');
 c.translate(40-w*p.x,75-h*p.y);
 const plants=[{at:p.y,box:[p.x-.1,p.y-.12,p.x+.1,p.y+.01],paintMeadow(){
  c.fillStyle='#1aaf21';c.fillRect(w*p.x-20,h*p.y-55,40,55);
 }}];
 for(const [dy,color] of [[-.001,175],[0,0],[.001,0]]){
  c.fillStyle='#ff0000';c.fillRect(w*p.x-30,h*p.y-60,60,70);
  sc.repaintInFront(c,plants,p.y+dy,p.x-.08,p.y-.14,p.x+.08,p.y+.01,w,h);
  assert.equal(c.getImageData(40,30,1,1).data[1],color);
 }
});
test('Coronarium starts behind the rock, crosses its base, then reaches the landing without depth bobbing',()=>{
 const {s,sc}=setup();
 const api=vm.runInNewContext(fs.readFileSync(web+'first-morning.js','utf8')+'\nForestFirstMorning',{Forest:F});
 const rock=F.Objects.patch(s,'rock');Object.assign(rock,{x:1.15,y:1.68});
 const v={species:'jureong',pet:s.individuals[0],debut:{id:rock.id,x:rock.x,y:rock.y,seen:0}};
 const landing={x:1.15,y:1.765};
 sc.tickAt=0;sc.phase=0;
 let prev=-Infinity;
 for(let i=0;i<=144;i++){
  v.debut.seen=1+i/24;
  const {foot}=api.regionalEntrance(sc,null,s,v,landing);
  if(i<55)assert.ok(foot<rock.y);
  if(i>105)assert.ok(foot>rock.y);
  if(i>25)assert.ok(foot>=prev);
  prev=foot;
 }
 assert.ok(Math.abs(prev-landing.y)<1e-9);
});
test('Coronarium clears the outside edge before stepping in front of a sun rock facing either way',()=>{
 const {s,sc,p}=setup();
 const api=vm.runInNewContext(fs.readFileSync(web+'first-morning.js','utf8')+'\nForestFirstMorning',{Forest:F});
 const rock=F.Objects.patch(s,'rock');
 Object.assign(rock,{x:1.15,y:1.68});
 Object.assign(p,{species:'jureong',visualStage:0,xp:0});
 const v={species:p.species,id:p.id,pet:p,debut:{id:rock.id,x:rock.x,y:rock.y,seen:0}};
 sc.tickAt=0;sc.phase=0;sc.display={};
 for(const flip of [false,true]){
  rock.flip=flip;
  let crossed=false;
  for(let i=20;i<=144;i++){
   v.debut.seen=i/24;
   const {foot,draw}=api.regionalEntrance(sc,{save(){},restore(){}},s,v,{x:rock.x,y:rock.y+.085});
   if(foot<rock.y)continue;
   draw(pos=>assert.ok((pos.x-rock.x)*(flip?-1:1)>.126+F.Space.shoulder(p)));
   crossed=true;
   break;
  }
  assert.ok(crossed);
 }
});
