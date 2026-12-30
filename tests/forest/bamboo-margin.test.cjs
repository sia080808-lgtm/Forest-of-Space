'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {createCanvas,loadImage}=require('@napi-rs/canvas');
const web=__dirname+'/../../app/src/main/assets/web/';
const F=globalThis.Forest=require(web+'engine');
const grove=require(web+'regional-art').bamboo;

test('grove edge fades into the garden on both banks, reuses one sheet and keeps the gap open',async t=>{
 const old=globalThis.document;
 let made=0;
 globalThis.document={createElement(){made++;return createCanvas(1,1)}};
 t.after(()=>{if(old===undefined)delete globalThis.document;else globalThis.document=old;});
 const s=F.create(15000,11);
 s.world.lowerScrollPreview=true;s.worldTick=1000;s.weather.kind='sun';
 const saved=JSON.stringify(s),dir=web+'assets/forest/regions/bamboo-grove/sprites/';
 const assets={bambooUnderstory:await loadImage(dir+'north-bamboo-understory.webp'),
  terrain_autumn:await loadImage(web+'assets/forest/seasons/terrain-autumn.png')};
 const cal={id:'autumn'},sc={assets,camera:{z:1},cal:()=>cal,bambooPose:o=>({o,lean:0,bank:0}),
  bambooBreeze:()=>null,bambooSway:()=>0};
 const roots=F.BambooGrove.stems(s);
 const box={x0:-.25,y0:-805/576,x1:3.30,y1:73/576};
 const blits=[],c={globalAlpha:1,save(){},restore(){},drawImage(...args){blits.push(args)}};
 const paint=view=>grove.livingBank(sc,c,360,576,s,view,[],roots,()=>true,null);
 paint(box);
 assert.equal(blits.length,1);
 const paper=blits[0][0],cold=made;
 sc.groveTiming={quiet:true};sc.farLive=true;sc.camera.z=3;
 paint({x0:.7,x1:1.1,y0:-.34,y1:.05});
 assert.equal(made,cold);assert.equal(blits.length,2);
 assert.equal(blits[1][0],paper);
 assert.equal(blits[1].length,9,'close view crops the same cached sheet');
 const g=paper.getContext('2d');
 function alpha(x,y){
  const data=g.getImageData(90+x*360,805+y*576,28,12).data;
  let n=0;
  for(let i=3;i<data.length;i+=4)n+=data[i];
  return n/(data.length/4);
 }
 const gap=alpha(1.17,-.20);
 assert.ok(alpha(.84,-.20)>gap+60&&alpha(1.62,-.20)>gap+60);
 assert.ok(alpha(1.30,.01)>alpha(1.62,.01)+30,'one bank extends into the garden');
 assert.ok(alpha(.84,.1)<10&&alpha(1.30,.1)<10,'no hard cut at the edge of the sheet');
 // The upper viewport edge can cross the last crown while zooming.
 // It must not change the night exposure on the same patch of earth.
 assets['bambooArt_bamboo-dense.webp']=await loadImage(dir+'bamboo-dense.webp');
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
