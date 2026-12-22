const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const {createCanvas,Path2D}=require('@napi-rs/canvas');
const web=__dirname+'/../../app/src/main/assets/web/';
const F=require(web+'engine.js'),FX=require(web+'world-effects.js');
function at(t,kind='sun'){
 const s=F.create(0,17);
 s.worldTick=t;s.settings.reducedMotion=true;
 Object.assign(s.weather,{kind,wind:0,intensity:0,transition:0});
 return s;
}
function centroid(c){
 const {width,height}=c.canvas,pixels=c.getImageData(0,0,width,height).data;
 let mass=0,moment=0;
 for(let i=3;i<pixels.length;i+=4){
  mass+=pixels[i];moment+=((i-3)/4%width)*pixels[i];
 }
 return mass?moment/mass:null;
}

test('lake reflection follows the sun across the liquid surface and keeps the saved state intact',()=>{
 const lake=F.World.LAKE,view=createCanvas(600,600),c=view.getContext('2d');
 function render(t){
  const s=at(t),before=JSON.stringify(s);
  c.clearRect(0,0,600,600);c.save();c.translate(300-lake.cx*360,300-lake.cy*576);
  FX.lakeLight(c,s,lake,360,576,12,view);c.restore();
  assert.equal(JSON.stringify(s),before);
  assert.equal(c.getImageData(34,300,1,1).data[3],0);
  return centroid(c);
 }
 assert.ok(render(90)<230);
 assert.ok(Math.abs(render(300)-300)<12);
 assert.ok(render(570)>370);
});

test('the sunset painting preserves a cool basin and the original open-water alpha',()=>{
 const view=createCanvas(405,432),c=view.getContext('2d');
 const wet=createCanvas(405,432),art=wet.getContext('2d');
 art.fillStyle='#dcaf8b';art.fillRect(118,105,210,260);
 art.globalAlpha=.5;art.fillRect(98,105,20,260);
 const s=at(570);
 c.translate(-189,72);
 FX.lakeLight(c,s,F.World.LAKE,180,288,0,view,()=>wet,false);
 const sample=x=>c.getImageData(x,233,1,1).data;
 const deep=sample(144),sun=sample(271);
 assert.ok(deep[2]>deep[0]+20);
 assert.ok(sun[0]>sun[2]+30);
 assert.equal(sample(78)[3],0);
 assert.ok(Math.abs(sample(108)[3]*2-deep[3])<4);
});

test('lake banks reuse the same paper until the seasonal plants change',()=>{
 const scope={Forest:F,ForestEffects:FX};
 vm.runInNewContext(fs.readFileSync(web+'regional-art.js','utf8'),scope);
 const lake=scope.ForestRegionalArt.lake,admin=require(web+'admin.js'),state=at(300);
 admin.run(F,state,'area','lakeshore',true);
 const s=admin.seasonPreview(F,state,1,3,{timeKey:'noon',weatherKey:'sun'}).state;
 const floor=createCanvas(405,432),assets={lakeFloor:floor,fern1:createCanvas(8,7)};
 const scene={assets,featherTerrain:image=>image};
 const first=lake.paper(scene,s,floor);
 assert.ok(first);
 assert.equal(first,lake.paper(scene,s,floor));
 // A transparent source isolates the bank and the gentle water glaze.
 const ctx=first.getContext('2d');
 assert.equal(ctx.getImageData(0,0,20,20).data.some(Boolean),false);
 assert.ok(ctx.getImageData(216,233,1,1).data[3]<80);
 assets.fern1=createCanvas(8,7);
 assert.notEqual(first,lake.paper(scene,s,floor));
 const L=F.World.LAKE;
 const ctx2=createCanvas(300,300).getContext('2d');
 let draws=0;
 ctx2.drawImage=()=>draws++;
 const shoreAt=d=>{
  draws=0;
  const x=L.cx-d*L.ru;
  lake.ground(scene,ctx2,360,576,s,F.Environment.calendar(s),{x1:x,x0:x-.01,y0:L.cy-.5,y1:L.cy+.5},false);
  return draws;
 };
 assert.ok(shoreAt(1.24)>0,'keep the live outer plants at the edge of a pan');
 assert.equal(shoreAt(1.41),0,'the full brush has left the viewport');
});

test('the creek bed follows the edited channel, with cool depth and a shallow shelf',()=>{
 const scope={ForestWaterway:require(web+'waterway.js')};
 vm.runInNewContext(fs.readFileSync(web+'stream-preview.js','utf8')
  .replace('globalThis.ForestStreamPreview=StreamPreview;','globalThis.paint=paintPools;'),scope);
 const c=createCanvas(256,100).getContext('2d'),mask=new Path2D();
 mask.rect(0,30,256,40);
 const stations=[0,256].map(x=>({x,y:50,nx:0,ny:72,d:x}));
 scope.paint(c,{stations,length:256,mask});
 const sample=y=>c.getImageData(98,y,1,1).data;
 const deep=sample(50),bank=sample(65);
 assert.ok(deep[2]>deep[0]&&bank[0]>bank[2]);
 assert.ok(deep[3]>bank[3]&&bank[3]>0);
 assert.equal(c.getImageData(0,0,256,30).data.some(Boolean),false);
 assert.equal(c.getImageData(0,70,256,30).data.some(Boolean),false);
});

test('a single water brush is reused across hours and surfaces and switches off in rain or darkness',()=>{
 const c=createCanvas(160,80).getContext('2d'),draws=[];
 c.globalAlpha=.52;const base=c.globalAlpha;
 c.drawImage=(image,x)=>draws.push({image,x});
 for(const s of [at(90),at(300),at(570),at(750),at(300,'rain')]){
  FX.waterSun(c,80,40,52,14,F.Environment.solar(s),1);
  assert.equal(c.globalAlpha,base);
 }
 assert.equal(draws.length,3);
 assert.equal(new Set(draws.map(r=>r.image)).size,1);
 assert.ok(draws[0].x<draws[1].x&&draws[1].x<draws[2].x);
});

test('stream highlights follow the moving water mask, skip ice, and stay still with reduced motion',()=>{
 const scope={ForestWaterway:require(web+'waterway.js'),ForestEffects:FX};
 const code=fs.readFileSync(web+'stream-preview.js','utf8');
 vm.runInNewContext(code.replace('globalThis.ForestStreamPreview=StreamPreview;',
  'globalThis.render=waterMotion;globalThis.origin=track;'),scope);
 const c=createCanvas(256,100).getContext('2d');
 const station={x:128,y:50,nx:0,ny:90,d:120};
 const motion={stations:[station],clock:0,length:240,leaves:[]};
 function frame(t,offset,freeze=0,time=1){
  const liquid=new Path2D();liquid.rect(0,offset,256,8);
  c.clearRect(0,0,256,100);c.save();c.translate(-scope.origin.x*360,-scope.origin.y*576);
  scope.render(c,motion,{freeze,liquid,width:1},null,360,576,time,0,{},'summer',true,[],F.Environment.solar(at(t)));
  c.restore();
  return c.getImageData(0,0,256,100).data;
 }
 const morning=frame(90,42);
 assert.ok(centroid(c)<128);
 assert.deepEqual(morning,frame(90,42,0,9));
 assert.equal(c.getImageData(0,50,256,50).data.some(Boolean),false);
 frame(570,50,.25);
 assert.ok(centroid(c)>128);
 assert.equal(c.getImageData(0,0,256,50).data.some(Boolean),false);
 assert.equal(frame(300,42,1).some(Boolean),false);
 assert.equal(frame(750,42).some(Boolean),false);
});
