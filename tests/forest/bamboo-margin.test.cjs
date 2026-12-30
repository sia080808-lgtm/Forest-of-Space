'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {createCanvas,loadImage}=require('@napi-rs/canvas');
const web=__dirname+'/../../app/src/main/assets/web/';
const F=globalThis.Forest=require(web+'engine');
const grove=require(web+'regional-art').bamboo;

test('the grove shares the world floor at all zooms and keeps night exposure across its edge',async t=>{
 const old=globalThis.document;
 let made=0;
 globalThis.document={createElement(){made++;return createCanvas(1,1)}};
 t.after(()=>{if(old===undefined)delete globalThis.document;else globalThis.document=old;});
 const s=F.create(15000,11);
 s.world.lowerScrollPreview=true;s.worldTick=1000;s.weather.kind='sun';
 s.world.bambooBenches=[];
 const saved=JSON.stringify(s),dir=web+'assets/forest/regions/bamboo-grove/sprites/';
 const assets={bambooUnderstory:await loadImage(dir+'north-bamboo-understory.webp'),
  'bambooArt_bamboo-dense.webp':await loadImage(dir+'bamboo-dense.webp')};
 const cal={id:'autumn'},sc={assets,camera:{z:1},cal:()=>cal};
 const soil=globalThis.ForestPlantSoil;
 globalThis.ForestPlantSoil={};
 try{
  const c={globalAlpha:1,save(){},restore(){},drawImage(){assert.fail('duplicate grove floor')}};
  for(const z of [.5,1,3,.5]){
   sc.camera.z=z;
   grove.ground(sc,c,360,576,s,cal,F.World.BAMBOO_BAND);
   assert.equal(made,0);
  }
 }finally{
  if(soil===undefined)delete globalThis.ForestPlantSoil;else globalThis.ForestPlantSoil=soil;
 }
 const leaf=createCanvas(84,29);sc.bambooLeafArt=()=>({ochre:leaf,dry:leaf,green:leaf});
 const dest=createCanvas(200,320).getContext('2d');
 const floorAlpha=y0=>{
  let opacity;
  grove.ground(sc,dest,200,320,s,cal,{x0:.8,x1:1.2,y0,y1:0},ctx=>{opacity=ctx.globalAlpha;});
  return opacity;
 };
 const y=F.World.BAMBOO_BAND.y1;
 const inside=floorAlpha(y-.001);
 assert.ok(inside<.5);
 assert.equal(floorAlpha(y+.001),inside);
 assert.equal(JSON.stringify(s),saved);
});
