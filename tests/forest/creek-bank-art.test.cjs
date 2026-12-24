'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {createCanvas,loadImage,Path2D}=require('@napi-rs/canvas');
const web=__dirname+'/../../app/src/main/assets/web/';
const F=globalThis.Forest=require(web+'engine.js');
const Water=globalThis.ForestWaterway=require(web+'waterway.js');
globalThis.ForestEffects=require(web+'world-effects.js');
globalThis.ForestTreeWind=require(web+'tree-wind.js');
const art=globalThis.ForestRegionalArt=require(web+'regional-art.js');
globalThis.Path2D=Path2D;
require(web+'stream-preview.js');
function setup(){
 const s=F.create(0,410);
 s.worldTick=7200;F.World.openLake(s);s.sunlight.balance=1900;
 F.unlockArea(s,'south');F.unlockArea(s,'creek');F.buyWaterwayKit(s);
 const draft=F.clone(s.world.waterway);
 for(const i of [5,6,7])draft.points[i].y+=.18;
 const guideLayout=F.previewWaterway(s,draft);
 return {s,draft,guideLayout,guide:Water.geometry(guideLayout)};
}

test('dry tufts move with the bend and give way to a moving bank object without changing the save',async()=>{
 const {s,draft,guideLayout,guide}=setup(),saved=JSON.stringify(s);
 const c=createCanvas(1260,1000).getContext('2d');c.translate(80,-850);
 const sc={assets:{bambooUnderstory:await loadImage(web+'assets/forest/regions/bamboo-grove/sprites/north-bamboo-understory.webp')}};
 function roots(streamPreview){
  const seen=new Map();
  art.south.ferns({...sc,streamPreview},c,360,576,s,{id:'summer',blend:1},null,p=>{
   if(p.shore)seen.set(p.key,p);
  });
  return seen;
 }
 const original=roots(),moved=roots({mode:'path',draft,guide,guideLayout});
 assert(moved.size>15);
 assert([...moved.values()].some(p=>p.y-original.get(p.key)?.y>.1));
 for(const p of moved.values()){
  assert(!Water.contains(guide,p));
  for(const q of guide.fixtures)assert(Math.hypot(p.x-q.x,(p.y-q.y)*1.6)>=.19);
 }
 assert([...moved.values()].some(p=>!p.rush));
 const target=[...original.values()].find(p=>p.rush);
 assert(target);
 const preview=roots({bankDraft:{id:'creek-moss-log',x:target.x,y:target.y}});
 assert(!preview.has(target.key));
 assert.deepEqual(roots(),original);
 assert.equal(JSON.stringify(s),saved);
});

test('released preview paints the same bed as the saved bend and drag skips texture building',async()=>{
 const {s,draft,guide,guideLayout}=setup();
 const assets={};
 for(const [id,path] of Object.entries({southernWatercolor:'southern-watercolor.webp',bank_pebble:'forage/pebble.png','bank_mossy-stone':'forage/mossy-stone.png'})){
  assets[id]=await loadImage(web+'assets/forest/'+path);
 }
 const preview=Object.assign(Object.create(globalThis.ForestStreamPreview.prototype),{
  scene:{assets,sa:()=>assets.southernWatercolor},mode:'path',guide,guideLayout,drag:{moved:true},drawPathFixtures(){}
 });
 const c=createCanvas(1260,1000).getContext('2d');c.translate(80,-850);
 const draw=()=>preview.draw(c,360,576,s,null);
 draw();assert(!preview.draftSurface);
 preview.drag=null;draw();
 const initial=preview.draftSurface.paint;
 draw();assert.equal(preview.draftSurface.paint,initial);
 F.setWaterway(s,draft);preview.comparing=true;draw();
 const pixels=surface=>surface.image.getContext('2d').getImageData(0,0,surface.image.width,surface.image.height).data;
 assert(Buffer.from(pixels(initial)).equals(Buffer.from(pixels(preview.surface))));
 const cached=preview.surface;
 draw();assert.equal(preview.surface,cached);
 s.environment.calendar.start=s.worldTick-3*3600-430;
 preview.comparing=false;draw();
 assert.equal(preview.draftSurface.paint.bankSeason,'winter');
 assert.notEqual(preview.draftSurface.paint,initial);
});
