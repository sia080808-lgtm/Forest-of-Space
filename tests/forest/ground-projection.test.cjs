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

const broad={x0:-.25,y0:.85,x1:3.3,y1:2.55};
const hasInk=data=>data.some((v,i)=>i%4===3&&v>8);
const scene=()=>({assets:{},camera:{z:1},visibleShelters:()=>[],
 streamPreview:Object.create(scope.ForestStreamPreview.prototype)});
function terrain(sc,s,view=broad){
 const c=createCanvas(432,328).getContext('2d');
 c.scale(1/3,1/3);c.translate(90,-480);
 art.south.terrain(sc,c,360,576,s,F.Environment.calendar(s),view);
 return c;
}
const pixels=(c,x=0,y=0,w=c.canvas.width,h=c.canvas.height)=>Buffer.from(c.getImageData(x,y,w,h).data);

test('the south floor crosses the moss seam and stays put in edit, overview and low-cost views',()=>{
 const s=spring(),sc=scene(),saved=JSON.stringify(s);
 const c=terrain(sc,s),land=pixels(c);
 // The old 1.22 cull cut off the northern edge. Neither cherry root is visible here.
 const upper={x0:0,x1:1,y0:1.0625,y1:1.21875};
 const strip=ctx=>pixels(ctx,30,44,120,30);
 assert(hasInk(strip(c)));
 assert(strip(terrain(sc,s,upper)).equals(strip(c)));
 assert(hasInk(pixels(c,30,80,120,26)));
 assert(hasInk(pixels(c,180,140,220,46)));
 for(const mode of [{editing:true},{camera:{overview:true,z:.28}},{regionalLite:true}]){
  assert(pixels(terrain({...sc,...mode},s)).equals(land));
 }
 assert.equal(JSON.stringify(s),saved);
 const moved=F.clone(s);
 Object.assign(moved.world.trees.find(t=>t.id==='cherry-4'),{x:2.35,y:1.5});
 moved.layoutRevision++;
 assert(pixels(terrain(sc,moved)).equals(land));
 moved.world.trees=[];moved.settings.reducedMotion=true;
 assert(pixels(terrain(scene(),moved)).equals(land));
});

test('the unplanted lawn fills in gradually from the moss, without bare holes or dark islands',async()=>{
 const {loadImage}=require('@napi-rs/canvas');
 const s=spring(),sc=scene();
 s.world.trees=[];
 sc.assets.bambooUnderstory=await loadImage(web+'assets/forest/regions/bamboo-grove/sprites/north-bamboo-understory.webp');
 const data=pixels(terrain(sc,s));
 // Mean opacity of a small lawn sample, excluding shrubs and the water layer.
 function sample(x,y){
  let sum=0;
  for(let v=y;v<y+8;v++)for(let u=x;u<x+8;u++)sum+=data[(v*432+u)*4+3];
  return sum/64;
 }
 for(let x=16;x<408;x+=8){
  const moss=sample(x,42),slope=sample(x,90),lawn=sample(x,160);
  assert(moss<slope&&slope<lawn&&sample(x,310)<lawn);
  for(let y=136;y<214;y+=8){
   const a=sample(x,y);
   assert(a>65&&a<205);
   assert(Math.abs(a-sample(x+8,y))<28&&Math.abs(a-sample(x,y+8))<28);
  }
 }
});

test('south terrain is culled before allocation, reuses its brushes and disappears when locked',()=>{
 const s=spring(),sc=scene(),closed=F.clone(s);
 admin.run(F,closed,'area','lakeshore',false);
 assert(F.World.southOpen(closed)&&!F.World.areaOpen(closed,'south'));
 let made=0;
 globalThis.ForestEffects={...FX,canvas:(w,h)=>{made++;return FX.canvas(w,h);}};
 try{
  assert(!hasInk(pixels(terrain(sc,closed))));
  assert(!hasInk(pixels(terrain(sc,s,F.World.MEADOW_BAND))));
  assert.equal(made,0);
  assert(hasInk(pixels(terrain(sc,s))));
  const warm=made;
  assert(warm>0);
  for(let i=0;i<8;i++){s.worldTick++;terrain(sc,s);}
  assert.equal(made,warm);
  assert(!hasInk(pixels(terrain(sc,closed))));
 }finally{globalThis.ForestEffects=FX;}
});

test('all four seasons keep the slope and blend its ink across the calendar boundary',()=>{
 const s=spring(),sc=scene(),E=F.Environment;
 // Change only the calendar. The weather, sun and snow sample are identical.
 const render=offset=>{
  s.environment.calendar.start=s.worldTick-E.YEAR-offset;
  const data=pixels(terrain(sc,s),24,60,378,190);
  assert(hasInk(data),'missing terrain at '+offset);
  return data;
 };
 // Compare premultiplied ink so quantization of nearly transparent RGB cannot cause a jump.
 function distance(a,b){
  let d=0;
  for(let i=0;i<a.length;i+=4)for(let k=0;k<3;k++)
   d+=Math.abs(a[i+k]*a[i+3]-b[i+k]*b[i+3]);
  return d;
 }
 for(let n=1;n<=4;n++){
  const start=n*E.SEASON_LEN,mid=start+E.SEASON_BLEND/2,end=start+E.SEASON_BLEND;
  const before=render(start-1),first=render(start),left=render(mid-1),right=render(mid);
  const last=render(end-1),after=render(end),delta=distance(before,after);
  assert(delta>0);
  assert(distance(before,first)<delta*.1);
  assert(distance(left,right)<delta*.1);
  assert(distance(last,after)<delta*.1);
 }
});

test('moving a cherry takes its local spring detail, never the distant creek bank',()=>{
 const s=spring(),sc=scene(),cal=F.Environment.calendar(s);
 const pair=F.Trees.all(s).filter(t=>['cherry-3','cherry-4'].includes(t.id));
 const moved=[pair[0],{...pair[1],x:2.35,y:1.50}];
 function paint(trees,view=broad,water){
  const c=createCanvas(960,480).getContext('2d');
  c.translate(0,-top);
  art.south.ground(sc,c,360,576,s,cal,view,trees,water);
  return c;
 }
 const full=paint(pair),root=c=>pixels(c,680,220,38,35);
 assert(hasInk(root(full)));
 assert(!hasInk(root(paint(moved))));
 assert(!hasInk(root(paint([]))));
 sc.editing=true;
 assert(hasInk(root(paint(pair))));
 sc.editing=false;sc.camera.overview=true;
 assert(hasInk(root(paint(pair))));
 sc.camera.overview=false;
 // The former pair-driven hill was drawn near (650,1144) even without a root there.
 assert(!hasInk(pixels(full,590,390,120,70)));
 // Crop a visible fringe with both roots just outside the viewport.
 const edge=c=>pixels(c,642,220,46,32);
 const narrow={x0:642/360,x1:688/360,y0:(top+220)/576,y1:(top+252)/576};
 assert(hasInk(edge(full)));
 assert(edge(paint(pair,narrow)).equals(edge(full)));
 const river=new Path2D();
 river.rect(640+1.48*360,top+216-.38*576,80,44);
 const clipped=paint(pair,broad,river);
 assert(!hasInk(root(clipped)));
 assert(!hasInk(edge(clipped)));
 clipped.fillRect(693,top+228,4,4);
 assert.equal(alpha(clipped,695,230),255);
});

test('the world lays the southern terrain below the live stream and seasonal snow',()=>{
 const s=spring(),order=[],water=new Path2D();
 admin.run(F,s,'area','creek',true);
 const noop=()=>{},sc={
  drawFloor:noop,drawOuterLand(c,w,h,s,cal,view,details){if(!details)order.push('base');},
  drawWindMeadowGround:noop,drawMeadowPuddles:noop,drawSouthScrollPreview:noop,
  drawMeadowPlants:noop,drawBambooBenches:noop,drawReeds:noop,drawThawGround:noop,
  drawGroundSprigs(){order.push('sprigs');},
  streamInView:()=>true,streamPreview:{draw(){order.push('water');return water;}},
  seasonProps(c,w,h,view,trees,path){assert.equal(path,water);order.push('snow');}
 };
 scope.ForestRegionalArt={south:{terrain(){order.push('south');}}};
 try{
  Scene.prototype.drawLandscape.call(sc,{},360,576,s,[],F.Environment.calendar(s),broad);
  assert.deepEqual(order,['base','south','water','snow','sprigs']);
 }finally{delete scope.ForestRegionalArt;}
});

async function cherryAssets(){
 const {loadImage}=require('@napi-rs/canvas');
 const assets={};
 for(const phase of ['aligned','early','late']){
  const name=phase==='aligned'?'cherrySeasons':'cherrySeasons_'+phase;
  assets[name]=await loadImage(web+'assets/forest/seasons/cherry-seasons-'+phase+'.webp');
 }
 return assets;
}

test('a mature cherry develops leaves through summer without switching the entire crown at 60s',async()=>{
 const assets=await cherryAssets();
 const s=spring(),saved=JSON.stringify(s),tree=F.Trees.all(s).find(t=>t.id==='cherry-3');
 const sc=Object.assign(Object.create(Scene.prototype),{assets,state:()=>s,camera:{z:1}});
 const c=createCanvas(220,160).getContext('2d');
 scope.ForestSeasonArt=globalThis.ForestSeasonArt;
 scope.ForestEffects=FX;
 try{
  function frame(into){
   c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,220,160);
   c.translate(96-tree.x*360,135-tree.y*576);
   const cal={id:'summer',prev:'spring',blend:into/F.Environment.SEASON_BLEND,into};
   sc.paintTreeArt(c,tree,360,576,cal,false);
   return pixels(c,0,0,220,100);
  }
  const diff=(a,b)=>a.reduce((sum,v,i)=>i%4===3?sum+Math.abs(v-b[i]):sum,0);
  const start=frame(0),before=frame(59),half=frame(60),end=frame(120);
  const total=diff(start,end);
  assert(total>1000);
  assert(diff(before,half)<.05*total);
  assert(diff(start,half)>.35*total&&diff(half,end)>.35*total);
  assert.equal(JSON.stringify(s),saved);
 }finally{delete scope.ForestSeasonArt;delete scope.ForestEffects;}
});

async function winterScene(){
 const s=admin.seasonPreview(F,base,3,3,{timeKey:'noon',weatherKey:'sun'}).state;
 admin.run(F,s,'area','creek',true);
 const {loadImage}=require('@napi-rs/canvas');
 const [meadowPlants,terrain_winter]=await Promise.all(['meadow-plants.webp','seasons/terrain-winter.png']
  .map(name=>loadImage(web+'assets/forest/'+name)));
 const sc=Object.assign(Object.create(Scene.prototype),scene(),{
  assets:{meadowPlants,terrain_winter},state:()=>s
 });
 return {sc,s};
}

test('the southern snow relief requires real accumulation, respects locked areas and reuses its ink',async()=>{
 const {sc,s}=await winterScene(),saved=JSON.stringify(s);
 const closed=F.clone(s);
 admin.run(F,closed,'area','south',false);
 const dry=F.clone(s);
 for(const p of dry.patches)p.snowWater=0;
 const c=createCanvas(432,328).getContext('2d');
 const snow=state=>FX.groundSnow(c,state,F.World.bounds(state),360,576,false);
 const empty=snow(dry);
 assert(!empty.art);
 const paint=(state,cover,view=broad)=>{
  c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,432,328);
  c.scale(1/3,1/3);c.translate(90,-480);
  art.south.snow(sc,c,360,576,state,view,cover);
  return pixels(c);
 };
 assert(!hasInk(paint(dry,empty)));
 const cover=snow(s);
 assert(cover.art&&cover.settled>.6);
 let made=0;
 globalThis.ForestEffects={...FX,canvas:(w,h)=>{made++;return FX.canvas(w,h);}};
 try{
  assert(!hasInk(paint(closed,cover)));
  assert(!hasInk(paint(s,cover,F.World.MEADOW_BAND)));
  assert.equal(made,0);
  const first=paint(s,cover),warm=made;
  assert(hasInk(first));
  for(let i=0;i<5;i++)assert(first.equals(paint(s,cover)));
  assert.equal(made,warm);
  assert(!hasInk(paint(closed,cover)));
  assert.equal(JSON.stringify(s),saved);
 }finally{globalThis.ForestEffects=FX;}
});

test('southern relief shares the live snow clip and leaves later prints and actors unclipped',async()=>{
 const {sc,s}=await winterScene();
 const c=createCanvas(1080,660).getContext('2d');
 c.translate(0,-top);
 const draw=water=>{
  c.clearRect(0,top,1080,660);
  sc.snowCover(c,360,576,s,1,false,water,broad);
  return pixels(c,80,80,920,500);
 };
 scope.ForestEffects=FX;
 try{
  const flat=draw(null);
  scope.ForestRegionalArt=art;
  const raised=draw(null);
  assert(!flat.equals(raised),'snow relief must survive the ground snow pass');
  // Put the same sampled area inside the stream mask in local stream coordinates.
  const channel=new Path2D();
  channel.rect(72+1.48*360,top+72-.38*576,936,516);
  assert(!hasInk(draw(channel)));
  assert(alpha(c,35,100)>0,'snow continues on the bank');
  c.fillRect(298,top+98,5,5);
  assert.equal(alpha(c,300,100),255);
 }finally{delete scope.ForestEffects;delete scope.ForestRegionalArt;}
});

test('a mature cherry gains depth from its current southern position without altering placement',async()=>{
 const s=admin.seasonPreview(F,base,1,2,{timeKey:'noon',weatherKey:'sun'}).state;
 const tree=F.Trees.all(s).find(t=>t.id==='cherry-3'),saved=JSON.stringify(s);
 const assets=await cherryAssets();
 const picks=[];
 const sc=Object.assign(Object.create(Scene.prototype),{assets,state:()=>s,camera:{z:1},
  drawingPicks:true,rememberSprite(ctx,kind,id,img,box,crop){picks.push([kind,id,ctx.globalAlpha,...box,...crop]);}
 });
 const c=createCanvas(220,160).getContext('2d');
 scope.ForestSeasonArt=globalThis.ForestSeasonArt;
 scope.ForestEffects=FX;scope.ForestRegionalArt=art;
 try{
  // Cancel world translation. The same tree and frame always occupy the same pixels.
  const ink=y=>{
   c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,220,160);
   c.translate(96-tree.x*360,135-y*576);
   sc.paintTreeArt(c,{...tree,y},360,576,F.Environment.calendar(s),false);
   const data=pixels(c);
   let total=0;
   for(let i=0;i<data.length;i+=4)total+=data[i+3]*(765-data[i]-data[i+1]-data[i+2]);
   return total;
  };
  const back=ink(1.49),front=ink(1.66),outside=ink(2.75);
  assert(back>0&&front>back*1.01);
  assert(Math.abs(ink(3.75)-outside)<outside*.001);
  assert.equal(ink(1.49),back);
  assert.equal(picks.length,5);
  for(const pick of picks)assert.deepEqual(pick,picks[0],'depth must leave the pick mask unchanged');
  assert.equal(JSON.stringify(s),saved);
 }finally{delete scope.ForestSeasonArt;delete scope.ForestEffects;delete scope.ForestRegionalArt;}
});

test('the southern snow wash never changes depth samples used for tracks and picks',async()=>{
 const {s}=await winterScene(),bounds=F.World.bounds(s);
 // Keep the same bounds, clock and patch readings while hiding the southern art.
 const masked=F.clone(s);
 masked.world.adminClosedAreas=['south'];
 const ctx=createCanvas(1,1).getContext('2d');
 const paint=state=>FX.groundSnow(ctx,state,bounds,360,576);
 const plain=paint(masked),painted=paint(s);
 assert.equal(plain.opacity,painted.opacity);
 assert.equal(plain.settled,painted.settled);
 const {art,extent}=painted;
 const before=pixels(plain.art.getContext('2d')),after=pixels(art.getContext('2d'));
 let changed=0;
 for(let j=0;j<art.height;j++){
  const y=extent.y0+(j+.5)/art.height*(extent.y1-extent.y0);
  for(let i=0;i<art.width;i++){
   const pos={x:extent.x0+(i+.5)/art.width*(extent.x1-extent.x0),y};
   const offset=(j*art.width+i)*4+3;
   assert.equal(FX.groundSnowAt(painted,pos),before[offset]/255);
   if(before[offset]===after[offset])continue;
   assert(y>=F.World.REGIONS.south.y0&&y<=F.World.REGIONS.south.y1);
   changed++;
  }
 }
 assert(changed>0);
 assert(pixels(paint(masked).art.getContext('2d')).equals(before));
});

test('남쪽 숲 수풀은 산벚이 없는 저장에서도 길 양옆을 채우고 시야 이동과 편집 중 같은 자리에 남는다',async()=>{
 const {loadImage}=require('@napi-rs/canvas');
 const s=spring(),sc=scene();
 s.world.trees=[];
 const saved=JSON.stringify(s),plain=pixels(terrain(sc,s));
 const artFiles={
  zelkovaSeasons:'seasons/zelkova-seasons-aligned.webp',
  cherrySeasons:'seasons/cherry-seasons-aligned.webp',
  terrain_spring:'seasons/terrain-spring.png',
  bambooUnderstory:'regions/bamboo-grove/sprites/north-bamboo-understory.webp'
 };
 sc.assets={};
 for(const [key,name] of Object.entries(artFiles))sc.assets[key]=await loadImage(web+'assets/forest/'+name);
 const frame=pixels(terrain(sc,s));
 function coverage(x0,x1){
  let count=0;
  for(let y=86;y<153;y++)for(let x=x0;x<x1;x++){
   const i=4*(y*432+x)+3;
   if(frame[i]-plain[i]>48)count++;
  }
  return count/((x1-x0)*67);
 }
 const west=coverage(30,154),path=coverage(196,213),east=coverage(246,388);
 assert.ok(west>.15&&east>.15&&path<Math.min(west,east)*.5,JSON.stringify({west,path,east}));
 sc.editing=true;sc.camera={z:.28,overview:true};
 assert.ok(pixels(terrain(sc,s,{x0:.3,y0:1.27,x1:.8,y1:1.81})).equals(frame));
 assert.equal(JSON.stringify(s),saved);
});

test('southern tree undergrowth follows open ground, growth, preview and storage without changing the save',async()=>{
 const {loadImage}=require('@napi-rs/canvas');
 const sc=scene(),s=admin.seasonPreview(F,base,1,2,{timeKey:'noon',weatherKey:'sun'}).state;
 sc.assets.bambooUnderstory=await loadImage(web+'assets/forest/regions/bamboo-grove/sprites/north-bamboo-understory.webp');
 const cal=F.Environment.calendar(s),before=JSON.stringify(s);
 const a={id:'cherry-1',x:1.26,y:1.77},b={...a,x:.70,y:1.98},free=[];
 // Keep the root at the same canvas pixel while moving it between patches.
 function paint(t,blocks=free,trees=[t]){
  const c=createCanvas(400,224).getContext('2d');
  c.translate(200-t.x*1080,122-t.y*1728);
  art.south.ground(sc,c,1080,1728,s,cal,broad,trees,null,blocks);
  return pixels(c);
 }
 const first=paint(a),next=paint(b);
 assert.ok(hasInk(first)&&hasInk(next));
 assert.ok(!first.equals(next));
 assert.ok(first.equals(paint(a)));
 sc.editing=true;
 assert.ok(next.equals(paint(b)));
 sc.restorePreview=b;
 assert.ok(next.equals(paint(b,free,[])));
 sc.restorePreview=null;sc.editing=false;
 assert.ok(!hasInk(paint(a,free,[])));
 const blocked=[{id:'rock',x0:a.x-.2,x1:a.x+.2,y0:a.y-.06,y1:a.y+.06}];
 assert.ok(!hasInk(paint(a,blocked)));
 const count=data=>data.reduce((n,v,i)=>n+Number(i%4===3&&v>12),0);
 const tiny=count(paint({...a,growthAge:1})),young=count(paint({...a,growthAge:1500}));
 assert.ok(tiny>0&&tiny<young&&young<count(first));
 for(const id of ['zelkova-1','willow-1'])assert.ok(hasInk(paint({...a,id})));
 assert.ok(!hasInk(paint({...a,y:.75})));
 assert.equal(JSON.stringify(s),before);
});
