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
test('south fern cover follows the current wind and projection and leaves faces clear',async()=>{
 const {sc,s,p}=setup();
 sc.assets={bambooUnderstory:await loadImage(web+'assets/forest/regions/bamboo-grove/sprites/north-bamboo-understory.webp')};
 Object.assign(s.weather,{wind:55,wind_dir:0,kind:'sun',transition:0});
 const save=JSON.stringify(s);
 function draw(){
  const c=createCanvas(224,224).getContext('2d');
  c.setTransform(2.5,0,0,2.5,112-w*p.x*2.5,174-h*p.y*2.5);
  const world=c.getTransform();
  south.ferns(sc,c,w,h,s,{id:'summer',blend:1},F.World.REGIONS.south,sc.captureSouthFerns(s,w,h));
  const pixels=()=>c.getImageData(0,0,224,224).data,ground=pixels();
  c.save();c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,224,224);c.restore();
  sc.paintSouthFernTips(c,p,p);
  assert.deepEqual(c.getTransform(),world);
  const tips=pixels(),size=sc.petSize(p)*2.5;
  let count=0;
  for(let i=3;i<tips.length;i+=4)if(tips[i]>5){
   const x=(i>>2)%224,y=Math.floor(i/4/224);
   assert(y>174-size*.22&&y<174+size*.13&&Math.abs(x-112)<size*.36);
   assert(ground[i]>0,'every foreground leaf occupies an existing fan');
   count++;
  }
  assert(count>80);
  return tips;
 }
 const first=draw(),tile=sc.fernFootTile;
 sc.phase=3.2;
 assert.notDeepEqual(draw(),first);
 assert.equal(sc.fernFootTile,tile);
 assert.equal(JSON.stringify(s),save);
});
test('a single root fades at the feet and cannot draw over a rock or a distant walker',()=>{
 const {sc,s,p}=setup();
 const c=createCanvas(100,100).getContext('2d');
 c.translate(50-w*p.x,60-h*p.y);
 const leaf=createCanvas(100,100);leaf.getContext('2d').fillRect(0,0,100,100);
 const capture=sc.captureSouthFerns(s,w,h);
 capture({x:3,y:1.7,size:80},leaf,c,1,0,0,100,100);
 assert.equal(sc.southFernFans.length,0);
 const root={x:p.x,y:p.y,size:80};
 capture(root,leaf,c,1,w*p.x-50,h*p.y-60,100,100);
 function opacity(depth){
  root.y=p.y+depth*sc.petSize(p)/h;
  c.clearRect(w*p.x-50,h*p.y-60,100,100);
  sc.paintSouthFernTips(c,p,p);
  return c.getImageData(50,58,1,1).data[3];
 }
 assert.equal(opacity(-.14),0);
 const behind=opacity(-.03),crossing=opacity(0),front=opacity(.03);
 assert(behind>0&&behind<crossing&&crossing<front&&front<opacity(.15));
 sc.onRock=()=>true;
 assert.equal(opacity(.15),0);
});
