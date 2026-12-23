'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {createCanvas,loadImage}=require('@napi-rs/canvas');
const web=__dirname+'/../../app/src/main/assets/web/';
const F=globalThis.Forest=require(web+'engine.js');
const FX=globalThis.ForestEffects=require(web+'world-effects.js');
const Wind=globalThis.ForestTreeWind=require(web+'tree-wind.js');
const art=require(web+'regional-art.js').south;
const atlas=loadImage(web+'assets/forest/regions/bamboo-grove/sprites/north-bamboo-understory.webp');
const summer={id:'summer',prev:'spring',blend:1},bounds=F.World.REGIONS.south;
async function setup(){
 const s=F.create(0,410);
 s.worldTick=7200;F.World.openLake(s);s.sunlight.balance=1900;F.unlockArea(s,'south');
 Object.assign(s.weather,{wind:53,wind_dir:0,kind:'sun',transition:0});
 const sc={assets:{bambooUnderstory:await atlas},camera:{z:1},phase:.95};
 const draw=(opt={},view=bounds,season=summer)=>{
  const c=createCanvas(1278,532).getContext('2d');
  c.translate(90,-574);
  const before=c.getTransform();
  art.ferns({...sc,...opt},c,360,576,s,season,view);
  assert.deepEqual(c.getTransform(),before);
  assert.equal(c.globalAlpha,1);
  return Buffer.from(c.getImageData(0,0,1278,532).data.buffer);
 };
 return {s,sc,draw};
}
test('south ferns sample the same moving front as the cherry crowns and stop in reduced motion and placement',async()=>{
 const {s,draw}=await setup(),save=JSON.stringify(s),a=draw(),b=draw({phase:2.81});
 assert(!a.equals(b));
 assert(draw({editing:true}).equals(draw({editing:true,phase:10})));
 assert.equal(JSON.stringify(s),save);
 assert.equal(Wind.windPhase(1,0,0,0).t,Wind.windPhase(1.5,0,-350,0).t);
 s.settings.reducedMotion=true;
 assert(draw().equals(draw({phase:6.02})));
 s.settings.reducedMotion=false;
 assert(!draw({camera:{z:.32,overview:true}}).equals(draw({camera:{z:.32,overview:true},phase:2.9})));
});
test('heavy rain lowers frond tips at fixed roots, without changing the saved positions',async()=>{
 const {s,draw}=await setup(),roots=F.SouthFerns.active(s).map(p=>[p.id,p.x,p.y]);
 s.settings.reducedMotion=true;
 const dry=draw();
 Object.assign(s.weather,{kind:'rain',intensity:100});
 const rain=draw();
 const first=p=>{for(let i=3;i<p.length;i+=4)if(p[i]>40)return Math.floor(i/4/1278);};
 assert(first(rain)>first(dry));
 assert.deepEqual(F.SouthFerns.active(s).map(p=>[p.id,p.x,p.y]),roots);
});
test('the live layer does not rebuild for camera movement, and a draft cancellation restores the same ink',async()=>{
 const {s,draw}=await setup(),save=JSON.stringify(s);
 let count=0;
 globalThis.ForestEffects={...FX,canvas:(...args)=>{count++;return FX.canvas(...args);}};
 try{
  assert(!draw({},F.World.MEADOW_BAND).some(Boolean));
  assert.equal(count,0);
  const before=draw(),warm=count;
  const d=draw({preview:{rock:{x:.96,y:1.78}}});
  assert(!d.equals(before));
  assert(draw().equals(before));
  const box={x0:.63,y0:1.33,x1:1.22,y1:1.8},part=draw({},box);
  for(let y=193;y<=462;y++){
   const offset=(y*1278+317)*4;
   assert(part.subarray(offset,offset+840).equals(before.subarray(offset,offset+840)));
  }
  assert.equal(count,warm);
  assert.equal(JSON.stringify(s),save);
 }finally{globalThis.ForestEffects=FX;}
});
test('winter, summer and a growing replacement all have distinct ink, with continuous season endpoints',async()=>{
 const {s,draw}=await setup();
 const start=draw(),winter=draw({},bounds,{id:'winter',blend:1});
 assert(!start.equals(winter));
 assert(draw({},bounds,{id:'autumn',prev:'summer',blend:0}).equals(start));
 s.world.southFerns={'sf-3':{x:1.43,y:1.77,start:s.worldTick}};
 s.layoutRevision++;
 const sprout=draw();
 s.worldTick+=600;const young=draw();
 s.worldTick+=600;const grown=draw();
 assert(!young.equals(sprout)&&!young.equals(grown)&&!grown.equals(start));
});
