'use strict';
const {test}=require('node:test');
const a=require('node:assert/strict');
const path=require('node:path');
const {createCanvas,loadImage}=require('@napi-rs/canvas');
const web=path.resolve(__dirname,'../../app/src/main/assets/web');
const asset=file=>loadImage(path.join(web,'assets/forest',file));

function sample(image,left=0,top=0,width=image.width,height=image.height,flip=false){
 const c=createCanvas(width,height).getContext('2d');
 if(flip){c.translate(width,0);c.scale(-1,1);}
 c.drawImage(image,left,top,width,height,0,0,width,height);
 const p=c.getImageData(0,0,width,height).data;
 return (x,y)=>p[(y*width+x)*4+3];
}

test('the spring keeps its front stones but loses the paper underneath through all seasonal changes',async()=>{
 for(const file of [
  'spring-art.png','seasons/spring-art-spring-base.webp',
  ...['spring','autumn','winter'].map(s=>'seasons/spring-art-'+s+'.png')
 ]){
  const after=sample(await asset(file));
  for(const [x,y] of [[131,228],[202,232],[298,225]]){
   a.equal(after(x,y),0,file+' leaves the soil visible');
  }
  for(const [x,y] of [[210,150],[167,188],[225,213]]){
   a.ok(after(x,y)>230,file+' retains the basin and rim');
  }
  a.ok(after(209,227)>0&&after(209,227)<230,file+' has a soft contact');
 }
});

test('every shelf tile opens the overhang in both orientations while retaining the support and seat',async()=>{
 for(const [file,count] of [['stone-shelf.webp',1],['seasons/stone-shelf-seasons.webp',4]]){
  const tile=await asset(file);
  a.deepEqual([tile.width,tile.height],count===4?[1500,590]:[750,295]);
  for(let i=0;i<count;i++){
   const rect=[i%2*750,Math.floor(i/2)*295,750,295];
   const after=sample(tile,...rect),mirror=sample(tile,...rect,true);
   for(const [x,y] of [[432,165],[480,163],[510,154]]){
    a.equal(after(x,y),0);
    a.equal(mirror(749-x,y),0);
   }
   for(const [x,y] of [[140,185],[372,113],[230,122]]){
    a.ok(after(x,y)>200);
    a.equal(mirror(749-x,y),after(x,y));
   }
   if(i===3){
    a.ok(after(599,100)>215,'the snowy ledge is solid');
    a.ok(after(334,190)>215,'the support below snow is solid');
   }
  }
 }
});

test('rock shelter loses the paper above its sloping roof without erasing the arch or snow',async()=>{
 const art=await asset('seasons/rock-shelter-seasons.webp');
 a.deepEqual([art.width,art.height],[2400,1520]);
 const ink=createCanvas(art.width,art.height).getContext('2d');
 ink.drawImage(art,0,0);
 for(let i=0;i<4;i++){
  const x=i%2*1200,y=Math.floor(i/2)*760;
  const alpha=(ctx,u,v)=>ctx.getImageData(x+u,y+v,1,1).data[3];
  a(alpha(ink,594,539)<15);
  a(alpha(ink,865,296)<5);
  a(alpha(ink,595,314)>245);
  a(alpha(ink,221,461)>220);
  a.equal(alpha(ink,710,666),0);
  if(i===3){
   a(alpha(ink,424,165)>210);
   a(alpha(ink,268,564)>225);
  }
 }
});

test('clear the ground between the supports without damaging the legs or seats',async()=>{
 const field=sample(await asset('regions/wind-meadow/decor/field-objects.webp'));
 const grove=sample(await asset('regions/bamboo-grove/decor/placement-atlas.webp'));
 for(const [pixel,u,v,gap,legs] of [
  [field,592,218,[162,181],[[55,170],[219,195],[351,102]]],
  [field,1110,242,[178,147],[[73,161],[276,115]]],
  [grove,33,579,[139,86],[[58,73],[209,83]]],
  [grove,632,571,[126,94],[[29,89],[206,99],[246,69]]],
  [grove,1232,531,[94,148],[[34,148],[201,149],[235,133]]]
 ]){
  a.ok(pixel(u+gap[0],v+gap[1])<22,'soil between supports');
  for(const [x,y] of legs)a.ok(pixel(u+x,v+y)>165,'missing support at '+[u+x,v+y]);
 }
 const leaf=sample(await asset('regions/bamboo-grove/sprites/north-bamboo-understory.webp'));
 for(let y=508;y<527;y++)for(let x=294;x<=300;x++)a.equal(leaf(x,y),0);
});
