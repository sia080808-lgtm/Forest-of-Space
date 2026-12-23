const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const {createCanvas}=require('@napi-rs/canvas');
const web=__dirname+'/../../app/src/main/assets/web/';
const Forest=require(web+'engine.js');
const prototype=vm.runInNewContext(fs.readFileSync(web+'scene.js','utf8')+'\nForestScene.prototype',
 {Forest,ForestEffects:{canvas:createCanvas}});

test('the bamboo entrance fades into paper on both sides of the locked lake corner',()=>{
 const {x0,y0}=Forest.World.REGIONS.lakeshore;
 const garden=createCanvas(128,128),g=garden.getContext('2d');
 g.fillStyle='#eee6d4';g.fillRect(0,0,128,128);
 const sc=Object.assign(Object.create(prototype),{assets:{garden},vw:320,vh:480});
 const cal={id:'summer'};
 for(const span of [1,1.7,3.55]){
  const c=createCanvas(640,960).getContext('2d');
  c.scale(2,2);
  const base=c.getTransform();
  const view={x0:x0-span/2,x1:x0+span/2,y0:y0-span*.46875,y1:y0+span*.46875};
  sc.drawPaper(c,320,480,cal);
  // Keep the unopened quadrant clipped out, as in drawWorld.
  c.save();c.beginPath();c.rect(0,0,320,240);c.rect(0,240,160,240);c.clip();
  c.fillStyle='#455f3a';c.fillRect(0,0,320,480);
  sc.featherLakeCorner(c,base,cal,view);
  c.restore();
  const tone=(x,y)=>c.getImageData(x,y,1,1).data[0];
  assert.equal(tone(400,530),238,'the lake remains unpainted');
  assert.equal(tone(40,40),69,'the grove stays saturated');
  for(const [x,y] of [[317,540],[400,477],[317,477]]){
   assert.ok(Math.abs(tone(x,y)-238)<9,'no hard edge at '+[x,y,span]);
  }
  const halfway=tone(320-Math.round(640*.09/span),540);
  assert.ok(halfway>135&&halfway<170,'same transition width in world units');
 }
});
