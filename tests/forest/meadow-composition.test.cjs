const {test}=require('node:test');
const assert=require('node:assert/strict');
const {createCanvas,loadImage}=require('@napi-rs/canvas');
const web=__dirname+'/../../app/src/main/assets/web/';
const F=globalThis.Forest=require(web+'engine.js'),admin=require(web+'admin.js');
globalThis.ForestSurfaces=require(web+'surfaces.js');
const art=require(web+'regional-art.js').meadow;
const band=F.World.MEADOW_BAND,summer={id:'summer'};

test('the wide meadow has no bare middle trail, tracks its movable gate while keeping interactive plants live',async t=>{
 const dir=web+'assets/forest/';
 const assets={windMeadowGrass:await loadImage(dir+'wind-meadow-silvergrass.webp'),
  windMeadowGrassLow:await loadImage(dir+'wind-meadow-silvergrass-low.webp')};
 const sc={assets,camera:{z:.28,overview:false},phase:2};
 let allocations=0;
 const original=globalThis.document;
 globalThis.document={createElement(){allocations++;return createCanvas(1,1)}};
 t.after(()=>{if(original===undefined)delete globalThis.document;else globalThis.document=original});
 const locked=F.create(15000,17),s=F.clone(locked);
 for(const id of F.World.ADMIN_AREAS.slice(0,-1))admin.run(F,s,'area',id,true);
 s.worldTick=340;s.weather.kind='sun';
 const before=JSON.stringify(s),c=createCanvas(710,640).getContext('2d');
 c.translate(-band.x0*200,-band.y0*320);
 const draw=(save=s,view=band,cal=summer)=>{
  c.fillStyle='#f5ebd6';c.fillRect(band.x0*200,band.y0*320,710,640);
  art.ground(sc,c,200,320,save,cal,view);
 };
 const outside={x0:0,x1:1,y0:0,y1:1};
 draw(locked);draw(s,outside);
 assert.equal(allocations,0,'the locked meadow and offscreen views skip the field');
 draw();
 assert.ok(allocations>0,'minimum pinch zoom still paints the terrain');
 // Average a small patch of red to distinguish pale straw from the shaded banks
 // without pinning individual grain marks or anti-aliased edges.
 const tone=(x,y)=>{
  const {data}=c.getImageData(Math.round((x-band.x0)*200)-4,Math.round((y-band.y0)*320)-4,9,9);
  let total=0;
  for(let i=0;i<data.length;i+=4)total+=data[i];
  return total/81;
 };
 const gaps=[];
 for(const y of [3.15,3.35,3.75,4.55,4.75]){
  const x=F.MeadowPuddles.trailX(y);
  for(const dx of [-.23,.23])gaps.push(tone(x,y)-tone(x+dx,y));
 }
 // 1.3.256: 가운데 기본 길을 없앴다. 예전 길 자리가 양옆보다 한결같이 밝게 비어 있지 않아야 한다.
 assert.ok(gaps.filter(gap=>gap>9).length<=gaps.length*.7&&gaps.some(gap=>gap<-9),'the old trail is no longer a bare strip');
 const old=F.World.meadowRuin(s),moved=F.clone(s);
 F.moveMeadowRuin(moved,{x:2.33,y:4.12});
 const gate=F.World.meadowRuin(moved),movedBefore=JSON.stringify(moved);
 const field=()=>c.getImageData(0,0,710,640).data;
 const originalField=field();
 const terrain=allocations;
 draw(moved);
 assert.deepEqual(field(),originalField,'only the stone renderer owns its contact shadow');
 assert.equal(allocations,terrain,'moving the gate reuses the field');
 assert.equal(JSON.stringify(moved),movedBefore);
 draw();
 const plant={x:1.03,y:3.64,seed:14,opacity:1,style:{heads:true,opacity:1}};
 const reed=(options={})=>art.reed(sc,c,{...plant,...options},assets.windMeadowGrass,62,42,.03,200,320);
 for(const p of [{planted:true},{front:true},{style:{heads:false,opacity:1}}])assert.equal(reed(p),false);
 assert.equal(allocations,terrain);
 assert.equal(reed(),true);
 const built=allocations;
 assert.ok(built>terrain);
 sc.phase+=.3;
 draw(s,band,{id:'autumn',prev:'summer',blend:.3});
 assert.equal(reed(),true);
 assert.equal(allocations,built,'the same field and reed brushes survive seasonal blending');
 draw(s,outside);assert.equal(reed(),false,'offscreen frames clear active brushes');
 draw();sc.camera.overview=true;draw();assert.equal(reed(),true);
 assert.equal(allocations,built,'the vertical map reuses terrain and clumps');
 sc.camera.overview=false;draw();draw(locked);assert.equal(reed(),false);
 assert.equal(JSON.stringify(s),before);
 const drawCount=low=>{
  const captures=[],probe={globalAlpha:1,save(){},restore(){},transform(){},
    drawImage(tile,x,y,width,height){captures.push({width,opacity:this.globalAlpha});}};
  const y=3.68,axis=F.MeadowPuddles.trailX(y);
  for(const x of [axis-.10,axis-.48]){
   probe.globalAlpha=1;
   art.reed(sc,probe,{...plant,low,x,y},low?assets.windMeadowGrassLow:assets.windMeadowGrass,62,42,0,200,320);
  }
  return captures;
 };
 draw();
 const [middle,side]=drawCount(true);
 // 1.3.256: 가운데 기본 길이 없어져 길 옆이라고 억새가 낮거나 옅어지지 않는다.
 assert.ok(middle.width>side.width*.65&&middle.opacity>side.opacity*.45,
  'tufts on the old trail grow like the rest of the field');
 // A single stamp is submitted per live daytime tuft, including contact.
 // Check the actual contours rather than counting tone or scale changes.
 const stamps=new Set();
 sc.camera.z=.8;
 draw();
 const print=(p,contact=false)=>{
  let draw;
  const probe={globalAlpha:1,save(){},restore(){},transform(){},
   drawImage(tile,x,y,w,h){
    assert.equal(draw,undefined);
    draw={tile,h};
   }};
  art.reed(sc,probe,p,p.low?assets.windMeadowGrassLow:assets.windMeadowGrass,62,42,0,200,320,contact);
  return draw;
 };
 const samples=Array.from({length:96},(_,seed)=>({...plant,seed,low:seed>=48}));
 for(const p of samples)stamps.add(print(p).tile);
 const outlines=new Map();
 for(const tile of stamps){
  const {width:w,height:h}=tile;
  const {data}=tile.getContext('2d').getImageData(0,0,w,h);
  const top=[];
  for(let x=0;x<w;x++){
   let y=0;
   while(y<h&&data[(y*w+x)*4+3]<40)y++;
   assert.ok(y>1&&(x>1&&x<w-2||y===h),'no cut seed head at a tile edge');
   if(x%8===0)top.push(y);
  }
  if(!outlines.has(h))outlines.set(h,new Set());
  outlines.get(h).add(top.join(','));
 }
 assert.deepEqual([...outlines].sort(([a],[b])=>a-b).map(([,v])=>v.size),[3,4]);
 for(const p of samples)assert.ok(stamps.has(print(p,true).tile));
 const edge={...plant,x:old.x-.16,y:old.y+.06};
 const near=print(edge),baked=allocations;
 assert.equal(print(edge,true).h,near.h);
 draw(moved);
 assert.ok(print(edge).h>near.h*1.2,'moving the arch releases the nearby wild grasses');
 sc.streamPreview={meadowRuinDraft:gate};
 draw();
 assert.ok(print(edge).h>near.h*1.2,'preview releases the old footprint');
 sc.streamPreview=null;
 draw();
 assert.equal(print(edge).h,near.h);
 assert.equal(allocations,baked,'contact and layout changes reuse the baked contours');
 const dusk=F.clone(s);dusk.worldTick=559;
 const day=print(edge).tile;
 draw(dusk);
 const golden=print(edge).tile;
 assert.notEqual(golden,day);
 const coverage=tile=>{
  const pixels=tile.getContext('2d').getImageData(0,0,tile.width,tile.height).data;
  let sum=0;
  for(let i=3;i<pixels.length;i+=4)sum+=pixels[i];
  return sum/(tile.width*tile.height);
 };
 assert.ok(Math.abs(coverage(golden)-coverage(day))<.01,'warm colour must preserve alpha');
 sc.regionalLite=true;
 assert.equal(print(edge,true).tile,golden);
 sc.camera.z=.459;
 const small=print(edge).tile;
 assert.ok(Math.abs(coverage(small)-coverage(golden))<1,'zoom must not double-stamp panicles');
 sc.camera.z=.461;
 assert.equal(print(edge).tile,golden);
 const warmCache=allocations;
 dusk.worldTick=535;draw(dusk);assert.equal(print(edge).tile,golden);
 assert.equal(allocations,warmCache,'lighting updates reuse the same tile');
 // Reuse a lower resolution only if it covers the whole rendered sheaf.
 // A camera move must also bring back the same front and rear stamp.
 Object.assign(sc,{canvas:c.canvas,ctx:c,vw:c.canvas.width});
 sc.camera.scale=.65;
 draw(dusk);
 assert.equal(print(edge).tile,small);
 assert.equal(print(edge,true).tile,small);
 draw(dusk,{...band,x0:edge.x+.95});
 assert.equal(print(edge),undefined);
 const night=F.clone(s);night.worldTick=750;
 draw(night);
 const silver=print(edge).tile;
 assert.equal(silver,print(edge,true).tile);
 assert.ok(Math.abs(coverage(silver)-coverage(golden))<1,'silver edges preserve the original silhouette');
 const toneOf=im=>{
  const {width:w,height:h}=im;
  const rgba=im.getContext('2d').getImageData(0,0,w,h).data;
  let blue=0;
  for(let i=0;i<rgba.length;i+=4)blue+=rgba[i+3]*(rgba[i+2]-rgba[i]);
  return blue;
 };
 assert.ok(toneOf(silver)>toneOf(day),'moonlight cools the ink on the actual sheaf');
 sc.camera.scale=3;
 draw(dusk);
 assert.equal(print(edge).tile,golden);
 assert.equal(print(edge,true).tile,golden);
 assert.equal(c.globalAlpha,1);
 assert.equal(c.globalCompositeOperation,'source-over');
});

test('gate and cairn edits cannot bring a second landscape into the walkable field',async t=>{
 const dir=web+'assets/forest/';
 const assets={windMeadowGrass:await loadImage(dir+'wind-meadow-silvergrass.webp'),
  windMeadowGrassLow:await loadImage(dir+'wind-meadow-silvergrass-low.webp')};
 const sc={assets,camera:{z:1.04},phase:2};
 const original=globalThis.document;
 globalThis.document={createElement(){return createCanvas(1,1)}};
 t.after(()=>{if(original===undefined)delete globalThis.document;else globalThis.document=original});
 const s=F.create(1782530000000,17);
 s.started=true;
 for(const id of F.World.ADMIN_AREAS)if(!F.World.areaOpen(s,id))admin.run(F,s,'area',id,true);
 s.sunlight.balance=1000;
 s.worldTick=559;s.weather.kind='sun';
 const gate=F.World.meadowRuin(s);
 const draw=(state,cal)=>{
  // Compare the same world rectangle, independently of camera position.
  const c=createCanvas(480,440).getContext('2d');
  c.translate(240-gate.x*240,220-gate.y*384);
  art.ground(sc,c,240,384,state,cal,band);
  return Buffer.from(c.getImageData(0,0,480,440).data);
 };
 const cairn=F.clone(s);
 F.layout(cairn,{'meadow-decor-cairn-1':{x:1.39,y:4.002}},{purchase:true});
 const moved=F.clone(cairn),stored=F.clone(cairn);
 F.moveMeadowRuin(moved,{x:2.33,y:4.12});
 F.storeMeadowRuin(stored);
 for(const cal of [summer,{id:'autumn',blend:1}]){
  const before=JSON.stringify(cairn),base=draw(s,cal);
  for(const variant of [cairn,moved,stored]){
   assert.ok(base.equals(draw(variant,cal)),'a layout change repainted the ground');
  }
  for(const z of [.28,.315,.65,1.04,3]){
   sc.camera.z=z;
   assert.ok(base.equals(draw(cairn,cal)),'dusk terrain changed with zoom '+z);
  }
  sc.camera.z=1.04;
  assert.equal(JSON.stringify(cairn),before);
 }
});

test('wild reed shadows follow stand locations and the sun without a new sheet per frame',async t=>{
 const original=globalThis.document;
 let allocations=0;
 globalThis.document={createElement(){allocations++;return createCanvas(1,1)}};
 t.after(()=>{if(original===undefined)delete globalThis.document;else globalThis.document=original});
 const s=F.create(15000,17);
 for(const id of F.World.ADMIN_AREAS)if(!F.World.areaOpen(s,id))admin.run(F,s,'area',id,true);
 Object.assign(s.weather,{kind:'sun',transition:0});
 const src=await loadImage(web+'assets/forest/wind-meadow-silvergrass.webp');
 const sc={assets:{windMeadowGrass:src,windMeadowGrassLow:src}},c=createCanvas(400,170).getContext('2d');
 const p={x:1,y:4,seed:7,width:.48,opacity:1,style:{heads:true,width:1,height:1,opacity:1}};
 const one=[p];
 function center(tick,tufts=one,view=band){
  s.worldTick=tick;
  c.setTransform(1,0,0,1,0,0);art.ground(sc,c,200,320,s,summer,view);
  c.clearRect(0,0,400,170);c.translate(0,70-p.y*320);
  art.shade(sc,c,200,320,tufts,view,[]);
  const data=c.getImageData(0,0,400,170).data;
  let moment=0,mass=0;
  for(let i=3;i<data.length;i+=4){moment+=((i-3)/4%400)*data[i];mass+=data[i]}
  return mass?moment/mass:null;
 }
 const right=center(60),count=allocations;
 assert.ok(right>201);
 assert.equal(center(60),right);
 assert.ok(center(553)<200);
 assert.ok(center(60,[{...p,x:1.3}])>right+55);
 assert.equal(center(60,[{...p,planted:true}]),null);
 assert.equal(center(60,[{...p,style:{...p.style,heads:false}}]),null);
 assert.equal(center(750),null);
 assert.equal(center(60,one,{...band,y1:2}),null);
 assert.equal(allocations,count);
});

test('a clear summer meadow reuses the same soil through the day while pool light travels',async t=>{
 const original=globalThis.document;
 globalThis.document={createElement(){return createCanvas(1,1)}};
 t.after(()=>{if(original===undefined)delete globalThis.document;else globalThis.document=original});
 const s=F.create(15000,17);
 for(const id of F.World.ADMIN_AREAS)if(!F.World.areaOpen(s,id))admin.run(F,s,'area',id,true);
 Object.assign(s.weather,{kind:'sun',transition:0});
 const src=await loadImage(web+'assets/forest/wind-meadow-silvergrass.webp');
 const hits=[],sc={assets:{windMeadowGrass:src,windMeadowGrassLow:src},
  soilPair(c,key,opacity,draw,winter){hits.push([key,opacity,winter]);draw(c);}};
 const c=createCanvas(380,360).getContext('2d');
 function paint(t,paper){
  s.worldTick=t;c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,380,360);
  c.translate(20,-470);
  art.ground(sc,c,100,160,s,summer,{...band,y0:3.02},()=>{},paper);
  art.gaps(sc,c,100,160,{...band,y0:3.02}); // Sun flecks now cross both ground and painted paths.
  return Buffer.from(c.getImageData(0,0,380,360).data);
 }
 const paper={};
 assert.notDeepEqual(paint(60,paper),paint(553,paper));
 assert.deepEqual(hits[0],hits[1]);assert.equal(hits[0][0],paper);
 paint(553,null);assert.notEqual(hits[2][0],paper);
 paint(750,paper);assert.deepEqual(hits[3],hits[0]);
 for(let tick=557;tick<=660;tick++){
  paint(tick,paper);assert.deepEqual(hits.at(-1),hits[0]);
 }
 s.weather.kind='rain';paint(750,paper);assert.notEqual(hits.at(-1)[1],hits[0][1]);
});
