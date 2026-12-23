'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {createCanvas,loadImage}=require('@napi-rs/canvas');
const web=__dirname+'/../../app/src/main/assets/web/';
const F=globalThis.Forest=require(web+'engine.js'),W=F.World;
const Waterway=globalThis.ForestWaterway=require(web+'waterway.js');
globalThis.ForestEffects=require(web+'world-effects.js');
globalThis.ForestTreeWind=require(web+'tree-wind.js');
const art=require(web+'regional-art.js').south;
const atlas=loadImage(web+'assets/forest/regions/bamboo-grove/sprites/north-bamboo-understory.webp');
const view={x0:.70,x1:1.34,y0:1.89,y1:2.74};
const width=Math.ceil((view.x1-view.x0)*360),height=Math.ceil((view.y1-view.y0)*576);
async function setup(){
 const s=F.create(0,410);
 s.worldTick=7200;W.openLake(s);s.sunlight.balance=1900;
 F.unlockArea(s,'south');F.unlockArea(s,'creek');F.buyWaterwayKit(s);
 Object.assign(s.weather,{wind:53,wind_dir:0,kind:'sun',transition:0});
 s.settings.reducedMotion=true;
 const draft=F.clone(s.world.waterway);
 for(const i of [5,6,7])draft.points[i].y+=.18;
 const sc={assets:{bambooUnderstory:await atlas},camera:{z:1},phase:.95};
 function draw(state,streamPreview){
  const c=createCanvas(width,height).getContext('2d');
  c.translate(-view.x0*360,-view.y0*576);
  art.ferns({...sc,streamPreview},c,360,576,state,{id:'summer',blend:1},view);
  return Buffer.from(c.getImageData(0,0,width,height).data.buffer);
 }
 return {s,sc,draft,draw};
}
// Measure the distribution of the actual painted leaves below the permanent
// crowns. Merely hiding some foliage at an edited waterline is insufficient.
function centre(ink){
 let sum=0,moment=0;
 for(let i=3;i<ink.length;i+=4){
  sum+=ink[i];moment+=ink[i]*Math.floor(i/4/width);
 }
 assert(sum>255*100);
 return moment/sum;
}
test('bank leaves follow the edited bend, compare with the original and survive reopening',async()=>{
 const {s,draft,draw}=await setup(),save=JSON.stringify(s);
 const guideLayout=F.previewWaterway(s,draft);
 const edit={mode:'path',comparing:false,draft,guideLayout,guide:Waterway.geometry(guideLayout)};
 const original=draw(s),preview=draw(s,edit);
 assert(centre(preview)>centre(original)+8);
 edit.comparing=true;
 assert(draw(s,edit).equals(original));
 assert(draw(s).equals(original));
 assert.equal(JSON.stringify(s),save);
 const moved=F.transaction(s,t=>F.setWaterway(t,draft),()=>true);
 assert(draw(moved).equals(preview));
 assert(draw(F.migrate(F.clone(moved))).equals(preview));
});
test('reduced motion and temporary high water preserve the custom bank and saved roots',async()=>{
 const {s,sc,draft,draw}=await setup();
 F.setWaterway(s,draft);
 const roots=F.clone(F.SouthFerns.active(s)),dry=draw(s);
 sc.phase+=3;
 assert(draw(s).equals(dry));
 for(let i=0;i<40;i++)W.updateStreamWater(s,1);
 assert(W.streamClosed(s));
 const flooded=JSON.stringify(s);
 // Floodwater is painted over the bank in a later pass. It must not move
 // the underlying fern layer outward and back with every change in level.
 assert(draw(s).equals(dry));
 assert.equal(JSON.stringify(s),flooded);
 assert.deepEqual(F.SouthFerns.active(s),roots);
 for(let i=0;i<60;i++)W.updateStreamWater(s,0);
 assert.equal(W.streamSpread(s),0);
 assert(draw(s).equals(dry));
});
