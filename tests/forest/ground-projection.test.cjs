const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const {createCanvas,Path2D}=require('@napi-rs/canvas');
const web=__dirname+'/../../app/src/main/assets/web/';
const F=globalThis.Forest=require(web+'engine.js');
const FX=globalThis.ForestEffects=require(web+'world-effects.js');
globalThis.ForestSeasonArt=require(web+'season-art.js');
globalThis.Path2D=Path2D;
const art=require(web+'regional-art.js'),admin=require(web+'admin.js');
const scope={Forest:F,ForestWaterway:require(web+'waterway.js'),Path2D};
const Scene=vm.runInNewContext(fs.readFileSync(web+'scene.js','utf8')+'\nForestScene',scope);
vm.runInNewContext(fs.readFileSync(web+'stream-preview.js','utf8'),scope);
const base=F.create(10000,17);
for(const area of ['lakeshore','south'])admin.run(F,base,'area',area,true);
const spring=()=>admin.seasonPreview(F,base,0,2,{timeKey:'noon',weatherKey:'sun'}).state;
const top=F.World.REGIONS.south.y0*576;
function groundPoint(rock){
 const t=F.Shelter.transform(rock);
 return {x:Math.round(t.x+110+t.extra/2),y:Math.round(t.y+262*t.sy-45-top)};
}

function garden(s,preview,water){
 const sc=Object.assign(Object.create(Scene.prototype),{assets:{},facilityPreview:preview,
  streamPreview:Object.create(scope.ForestStreamPreview.prototype)});
 const c=createCanvas(960,420).getContext('2d');
 c.translate(0,-top);
 art.south.ground(sc,c,360,576,s,F.Environment.calendar(s),F.World.REGIONS.south,[],water);
 return c;
}
const alpha=(c,x,y)=>c.getImageData(x,y,1,1).data[3];

test('spring shelter ground follows its move preview and cancellation without changing the save',()=>{
 const s=spring(),saved=JSON.stringify(s),rock=s.shelters.facilities.find(F.Shelter.isRock);
 const moved={...rock,x:rock.x+1};
 const original=garden(s),drag=garden(s,moved),cancel=garden(s);
 const {x,y}=groundPoint(rock);
 assert.ok(alpha(original,x,y)>0);
 assert.equal(alpha(drag,x,y),0);
 assert.equal(alpha(drag,x+360,y),alpha(original,x,y));
 assert.equal(alpha(cancel,x+360,y),0);
 assert.equal(alpha(cancel,x,y),alpha(original,x,y));
 assert.equal(JSON.stringify(s),saved);
});

test('spring ground stops at the current creek bank and its clip cannot hide later actors',()=>{
 const s=spring(),rock=s.shelters.facilities.find(F.Shelter.isRock);
 const {x,y}=groundPoint(rock);
 // Synthetic water crossing the wash, in the stream renderer’s local coordinates.
 const water=new Path2D();
 water.rect(x-12+1.48*360,y-10+top-.38*576,24,20);
 const c=garden(s,null,water);
 assert.ok(alpha(c,x-25,y)>0);
 assert.equal(alpha(c,x,y),0);
 c.fillRect(x-1,y+top-1,3,3);
 assert.equal(alpha(c,x,y),255);
});

test('panning below the moon keeps visible glints until the last ripple leaves the frame',()=>{
 const s=admin.seasonPreview(F,base,1,3,{timeKey:'night',weatherKey:'sun'}).state;
 const m=FX.moonReflection(F.World.LAKE,576);
 const render=offset=>{
  const sc={vw:200,vh:48,phase:1,camera:{z:1,scale:1,screen:()=>({x:100,y:-offset})}};
  const c=createCanvas(sc.vw,sc.vh).getContext('2d');
  c.translate(100-m.x*360,-offset-m.y*576);
  art.lake.ground(sc,c,360,576,s,F.Environment.calendar(s),null,true);
  return c.getImageData(0,0,sc.vw,sc.vh).data;
 };
 assert.ok(render(151).some(x=>x>0));
 assert.ok(!render(180).some(x=>x>0));
});

test('spring ground drifts follow the two live cherry roots and disappear after removal',()=>{
 const s=spring(),cal=F.Environment.calendar(s),sc={assets:{},visibleShelters:()=>[]};
 const pair=[{id:'cherry-3',x:1.29,y:1.52},{id:'cherry-4',x:1.94,y:1.66}];
 function middle(trees){
  const c=createCanvas(960,420).getContext('2d');
  c.translate(0,-top);
  art.south.ground(sc,c,360,576,s,cal,F.World.REGIONS.south,trees);
  return c.getImageData(560,Math.round(1.59*576-top)-15,42,60).data.reduce((n,v,i)=>i%4===3?n+v:n,0);
 }
 assert(middle(pair)>middle([pair[0]])+400);
 assert.equal(middle([]),0);
 assert.equal(middle(pair.map(t=>({...t,y:t.y+.51}))),0);
});

test('the lower cherry bank respects the current creek path, edit and overview modes',()=>{
 const s=spring(),cal=F.Environment.calendar(s);
 const pair=[{id:'cherry-3',x:1.29,y:1.52},{id:'cherry-4',x:1.94,y:1.66}];
 const sc={assets:{},visibleShelters:()=>[],streamPreview:Object.create(scope.ForestStreamPreview.prototype)};
 // The sample is well below the trunk sprites. A player-drawn bend runs
 // through it, so ground detail must stop at its live waterline.
 const x=650,y=1144;
 const paint=(water,view=F.World.REGIONS.south)=>{
  const c=createCanvas(240,120).getContext('2d');
  c.translate(120-x,60-y);
  art.south.ground(sc,c,360,576,s,cal,view,pair,water);
  return c.getImageData(60,25,120,70).data;
 };
 const hasInk=data=>data.some((v,i)=>i%4===3&&v>8);
 const full=paint();
 assert(hasInk(full));
 // Neither root is in the narrow frame. Its visible crop must still
 // match the same pixels from the full viewport.
 const narrow={x0:(x-120)/360,x1:(x+120)/360,y0:(y-60)/576,y1:(y+60)/576};
 assert.deepEqual(paint(null,narrow),full);
 const river=new Path2D();
 river.rect(x-80+1.48*360,y-50-.38*576,160,100);
 assert(!hasInk(paint(river)));
 sc.editing=true;assert(!hasInk(paint()));
 sc.editing=false;sc.camera={overview:true};assert(!hasInk(paint()));
});
