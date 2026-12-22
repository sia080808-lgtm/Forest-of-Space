const {test}=require('node:test');
const assert=require('node:assert/strict');
const {createCanvas,loadImage}=require('@napi-rs/canvas');
const web=__dirname+'/../../app/src/main/assets/web/';
const F=globalThis.Forest=require(web+'engine.js'),admin=require(web+'admin.js');
globalThis.ForestSurfaces=require(web+'surfaces.js');
const art=require(web+'regional-art.js').meadow;
const band=F.World.MEADOW_BAND,summer={id:'summer'};

test('the wide meadow tracks the trail and movable gate while keeping interactive plants live',async t=>{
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
 for(const y of [3.15,3.35,3.75,4.55,4.75]){
  const x=F.MeadowPuddles.trailX(y);
  for(const dx of [-.23,.23])assert.ok(tone(x,y)>tone(x+dx,y)+9,'clear path at '+y);
 }
 const old=F.World.meadowRuin(s),moved=F.clone(s);
 F.moveMeadowRuin(moved,{x:2.33,y:4.12});
 const gate=F.World.meadowRuin(moved),movedBefore=JSON.stringify(moved);
 const foot=p=>tone(p.x-.26,p.y),oldShade=foot(old),newPaper=foot(gate);
 const terrain=allocations;
 draw(moved);
 assert.ok(foot(old)>oldShade+20&&foot(gate)<newPaper-20,'gate shade moves with the stone');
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
 assert.ok(middle.width<side.width*.65&&middle.opacity<side.opacity*.45,
  'short tufts by the trail leave a sightline through the two banks');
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
 draw();
 assert.equal(print(edge).h,near.h);
 assert.equal(allocations,baked,'contact and layout changes reuse the baked contours');
 assert.equal(c.globalAlpha,1);
 assert.equal(c.globalCompositeOperation,'source-over');
});

test('a cairn on the distant bank keeps its footing and clears the sunset',async t=>{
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
 s.worldTick=559;s.weather.kind='sun';s.settings.reducedMotion=true;
 const gate=F.World.meadowRuin(s),w=362/.77,h=1.6*w;
 const c=createCanvas(613,855).getContext('2d');
 const draw=()=>{
  c.fillStyle='#f5ebd6';c.fillRect(0,0,613,855);
  c.save();c.translate(333-gate.x*w,373-gate.y*h);
  art.ground(sc,c,w,h,s,{id:'autumn',blend:1},band);
  c.restore();
  const light=x=>c.getImageData(x,186,1,1).data[2];
  return {left:light(227),right:light(386),ground:c.getImageData(244,245,1,1).data[1]};
 };
 const originalSky=draw();
 const ground=()=>c.getImageData(110,345,394,330).data;
 const pathBefore=ground();
 assert.ok(originalSky.left>originalSky.right+40);
 F.layout(s,{'meadow-decor-cairn-1':{x:1.39,y:4.002}},{purchase:true});
 const before=JSON.stringify(s),newSky=draw();
 assert.ok(newSky.right>newSky.left+40);
 assert.ok(newSky.ground<originalSky.ground);
 assert.deepEqual(ground(),pathBefore,'a change in the sky must not mirror the path through the gate');
 sc.phase+=5;assert.deepEqual(draw(),newSky);
 assert.equal(JSON.stringify(s),before);
});
