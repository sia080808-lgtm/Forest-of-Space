// 0.8.1 계절 풍경 (SRS v2.31 SE-16~): the paper background stays, the objects take the season's ink-wash pictures, season
// props, winter snow cover and footprints, seasonal footsteps and music. Render/audio only: the state never changes.
const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const web=path.resolve(__dirname,'../../app/src/main/assets/web'),F=require(web+'/engine'),E=F.Environment,Au=require(web+'/audio');
const game=()=>{const s=F.create(0,6);s.started=true;s.environment.calendar={start:0};return s;};

test('SE-16 the paper background never changes with the season (no seasonal colour over the world)',()=>{
 const s=game(),grade=t=>{s.worldTick=t;return JSON.stringify(E.lighting(s));};
 // same time of day and weather in every season gives the same world grade
 for(const t of [600+3600,600+7200,600+10800])a.equal(grade(t),grade(600));
 for(const se of ['spring','summer','autumn','winter'])a.equal(E.SEASON_TINT[se][3],0);
});

test('SE-17 seasonal pictures for every object picture and the season props exist',()=>{
 const dir=path.join(web,'assets/forest/seasons');
 for(const n of ['frame','shade-plant','shade-ground','terrain','shelter-art',...[1,2,3,4,5,6].map(i=>'fern-'+i)])for(const se of ['spring','autumn','winter'])a.ok(fs.statSync(path.join(dir,n+'-'+se+'.png')).size>500,n+se);
 for(const se of ['spring','autumn','winter'])a.ok(fs.statSync(path.join(dir,'garden-dry-'+se+'.jpg')).size>1000);
 for(const n of ['sprout-1','sprout-2','sprout-3','blossom','maple-1','maple-2','ginkgo-1','ginkgo-2','snow-1','snow-2'])a.ok(fs.statSync(path.join(dir,'props',n+'.png')).size>200,n);
 const scene=fs.readFileSync(path.join(web,'scene.js'),'utf8');for(const k of ['seasonProps','classicWind','petalsFromBranch','snowCover','springSeason','footprint','drawPrints'])a.match(scene,new RegExp(k+'\\('));
});

test('SE-18 each season has its own music (summer keeps the original tracks), day and night, full mixes',()=>{
 const s=game(),pick=(t,night)=>{s.worldTick=t;return Au.musicFor(s,night);};
 a.equal(pick(600,false),'springDay');a.equal(pick(600,true),'springNight');a.equal(pick(4200,false),'day');a.equal(pick(4200,true),'night');
 a.equal(pick(7800,false),'autumnDay');a.equal(pick(11400,true),'winterNight');
 a.equal(pick(3600+30,false),'springDay','the first 60 s of a season still play the last season (crossfade from halfway)');
 for(const k of Au.MUSIC){a.ok(Au.FILES[k].endsWith('_FULL.ogg'),k);a.ok(fs.statSync(path.join(web,'assets/audio',Au.FILES[k])).size>100000,k);}
 const save={...game(),environment:undefined};a.equal(Au.musicFor(save,false),'day','no calendar: the original music');
});

test('winter ground follows stored patch snow through buildup and thaw without writing to the save',()=>{
 const fx=require(web+'/world-effects'),s=game(),ctx=fx.canvas(1,1).getContext('2d');
 const b=F.World.bounds(s),ground=state=>fx.groundSnow(ctx,state,b,360,576);
 const setSnow=(state,amount)=>{for(const p of state.patches)p.snowWater=p.exposure*12*amount;};
 s.worldTick=12100;
 for(const p of s.patches)p.roofSnow=p.exposure*12;
 const before=JSON.stringify(s);
 a.equal(ground(s).art,null,'a snowy roof does not cover dry ground');
 a.equal(JSON.stringify(s),before);
 const shallow=F.clone(s);setSnow(shallow,.43);
 const view=ground(shallow),partial=view.opacity;
 const art=view.art;
 a.ok(partial>.15&&partial<.65);
 a.equal(ground(shallow).art,art);
 const packed=F.clone(shallow);setSnow(packed,.96);
 Object.assign(packed.weather,{kind:'sun',intensity:0});
 a.ok(ground(packed).opacity>.94,'stored snow survives when the sky clears');
 const thaw=F.clone(packed);setSnow(thaw,0);
 const crevice=thaw.patches.find(p=>p.id==='crevice');
 crevice.snowWater=crevice.exposure*12*.62;
 a.ok(ground(thaw).opacity<partial,'only the remaining pocket is drawn');
 const moss=thaw.patches.find(p=>p.id==='moss');
 a.ok(fx.groundSnowAt(ground(thaw),crevice)>fx.groundSnowAt(ground(thaw),moss));
 ++thaw.worldTick;setSnow(thaw,0);
 a.equal(ground(thaw).art,null);
 a.equal(fx.groundSnowAt(ground(thaw),crevice),0);
});

test('shelter floor snow does not thin the outdoor snow beside the entrance',()=>{
 const fx=require(web+'/world-effects'),s=game(),ctx=fx.canvas(1,1).getContext('2d');
 const hut=s.patches.find(p=>p.id==='shelter');
 const paint=(thaw=false)=>fx.groundSnow(ctx,s,F.World.bounds(s),360,576,thaw);
 const near={x:hut.x,y:hut.y+.12},open={x:hut.x+.3,y:hut.y+.12};
 s.worldTick=12940;
 for(const amount of [.52,.94]){
  for(const p of s.patches)p.snowWater=12*p.exposure*amount;
  ++s.worldTick;
  const equalDepth=fx.groundSnowAt(paint(),near);
  hut.roofSnow=12*hut.exposure*.88;
  hut.snowWater=12*hut.exposure*.12;
  ++s.worldTick;
  const layer=paint();
  a.equal(fx.groundSnowAt(layer,near),equalDepth,'the roofed tile does not change the outdoor interpolation');
  if(amount>.9){
   a.ok(Math.abs(fx.groundSnowAt(layer,near)-fx.groundSnowAt(layer,open))<.03);
   const earlyThaw=paint(true);
   a.ok(Math.abs(fx.groundSnowAt(earlyThaw,near)-fx.groundSnowAt(earlyThaw,open))<.03);
  }
 }
});

test('snow fades beyond the outer paper and crosses the southern join while thaw exposes open soil',()=>{
 const fx=require(web+'/world-effects'),s=game(),ctx=fx.canvas(1,1).getContext('2d');
 s.world.regions=['forest','lakeshore','south'];
 for(const p of s.patches)p.snowWater=p.exposure*12*.65;
 const b=F.World.bounds(s),paint=thaw=>fx.groundSnow(ctx,s,b,360,576,thaw);
 const winter=paint(false),sample=(l,x,y)=>fx.groundSnowAt(l,{x,y});
 a.ok(sample(winter,.55,b.y0-.05)>.45,'snow continues past the northern map rectangle');
 a.ok(sample(winter,.55,b.y1+.05)>.45,'snow continues past the south meadow');
 a.equal(sample(winter,.55,b.y1+.44),0,'the wash finishes before the edge of the padded canvas');
 const south=F.World.REGIONS.south.y0;
 a.ok(Math.abs(sample(winter,.55,south-.016)-sample(winter,.55,south+.016))<.13);
 const winterOpen=sample(winter,2.75,1.57),spring=paint(true);
 a.ok(sample(spring,2.75,1.57)<winterOpen-.13,'the same stored snow thaws into irregular patches first on open ground');
 a.equal(paint(false).thaw,false,'the cache refreshes if the season look changes on the same save tick');
});

test('the wind meadow snow uses settled cover, fades in past the creek and clears with thaw',()=>{
 const fx=require(web+'/world-effects'),s=game(),ctx=fx.canvas(1,1).getContext('2d');
 const bounds={...F.World.MAP_SIDES,y0:2.62,y1:F.World.SOUTH_SCROLL_END};
 const layer=()=>fx.meadowSnow(ctx,bounds,360,576,fx.groundSnow(ctx,s,F.World.bounds(s),360,576).settled);
 Object.assign(s.weather,{kind:'snow',intensity:100});
 a.equal(layer(),null,'falling flakes alone do not cover the meadow');
 for(const p of s.patches)p.snowWater=p.exposure*12*.90;
 ++s.worldTick;
 Object.assign(s.weather,{kind:'sun',intensity:0});
 const meadow=layer(),nearGate={x:1.58,y:4.18};
 a.ok(fx.groundSnowAt(meadow,nearGate)>.55,'the gate has snow after the sky clears');
 a.ok(fx.groundSnowAt(meadow,{x:1.58,y:2.66})<.1,'no hard white edge at the northern join');
 a.equal(layer().art,meadow.art);
 for(const p of s.patches)p.snowWater=0;
 ++s.worldTick;
 a.equal(layer(),null);
});

test('the ruin winter overlay remains on ledges and leaves the passage clear, including when mirrored',()=>{
 const fx=require(web+'/world-effects'),width=300,height=110,ctx=fx.canvas(width,height).getContext('2d');
 const alpha=(x,y)=>ctx.getImageData(x,y,1,1).data[3];
 fx.ruinSnow(ctx,0,0,0,width,height);
 a.equal(alpha(176,8),0);
 fx.ruinSnow(ctx,.96,0,0,width,height);
 a.ok(alpha(176,8)>210);
 a.equal(alpha(176,62),0,'no white panel in the opening');
 ctx.clearRect(0,0,width,height);
 ctx.translate(width,0);ctx.scale(-1,1);
 fx.ruinSnow(ctx,.96,0,0,width,height);
 a.ok(alpha(width-176,8)>210);
 a.equal(alpha(width-176,62),0);
});

test('the snowy viewport follows widespread packed ground, not falling snow or a single snowy patch',()=>{
 const fx=require(web+'/world-effects'),s=game(),ctx=fx.canvas(1,1).getContext('2d');
 const paint=(spring=false)=>fx.groundSnow(ctx,s,F.World.bounds(s),360,576,spring);
 s.weather.kind='snow';s.weather.intensity=100;
 a.equal(paint().blanket,0);
 s.patches[0].snowWater=12*s.patches[0].exposure;++s.worldTick;
 a.equal(paint().blanket,0);
 for(const p of s.patches)p.snowWater=12*p.exposure*.88;
 ++s.worldTick;a.equal(paint().blanket,1);a.equal(paint(true).blanket,1);
 for(const p of s.patches)p.snowWater=12*p.exposure*.41;
 ++s.worldTick;a.equal(paint(true).blanket,0);
});

test('the spring thaw painting fades in after winter and returns to the usual shore by the second preview',()=>{
 const art=require(web+'/season-art'),Admin=require(web+'/admin'),s=game();
 const shade=tick=>{s.worldTick=tick;return art.thawLandscape(E.calendar(s));};
 a.equal(shade(14400),0);
 a.ok(shade(14460)>0 && shade(14460)<shade(14520));
 a.equal(shade(14520),1);
 a.ok(shade(15300)>0 && shade(15300)<1);
 for(const day of [2,3,4])a.equal(art.thawLandscape(E.calendar(Admin.seasonPreview(F,s,0,day).state)),0);
 for(const season of [1,2,3])a.equal(art.thawLandscape(E.calendar(Admin.seasonPreview(F,s,season,1).state)),0);
});

test('tree paintings and shadow density progress within each season and survive calendar boundaries',()=>{
 const art=require(web+'/season-art'),s=game(),id='cherry-2';
 const layers=tick=>{s.worldTick=tick;return art.treeFrames(E.calendar(s),id,art.snow(s));};
 const weights=list=>Object.fromEntries(list.map(([tile,alpha])=>[tile.join(':'),alpha]));
 const checkSeam=(a,b)=>{
  const one=weights(layers(a)),two=weights(layers(b));
  for(const name of new Set([...Object.keys(one),...Object.keys(two)])){
   const delta=Math.abs((one[name]||0)-(two[name]||0));
   if(delta>=.002)throw new Error(name+' jumps at '+b+' by '+delta);
  }
 };
 for(const boundary of [3600,7200,10800,14400]){
  checkSeam(boundary-1,boundary);
  checkSeam(boundary+119,boundary+120);
 }
 a.deepEqual(layers(11400),[[['early',3],1]],'winter clock alone does not paint snow on trees');
 for(const p of s.patches)p.snowWater=p.exposure*12;
 a.ok(weights(layers(11401))['main:3']>.85,'winter crown follows stored snow');
 s.worldTick=300;const early=art.style(E.calendar(s),'shade');
 s.worldTick=2000;a.ok(art.style(E.calendar(s),'shade')>early);
 a.notDeepEqual(art.treeFrames(E.calendar(s),'cherry-1',0),art.treeFrames(E.calendar(s),'cherry-2',0));
 const tree={id,x:.5,y:.6};
 a.deepEqual(art.groundSites(tree,'cherry'),art.groundSites({...tree},'cherry'));
});

test('all four stage previews use a single seasonal branch outline at full ink',()=>{
 const art=require(web+'/season-art'),Admin=require(web+'/admin'),s=game();
 for(let season=0;season<4;season++)for(let day=1;day<=4;day++){
  const sample=Admin.seasonPreview(F,s,season,day).state,cal=E.calendar(sample);
  for(const id of ['cherry-1','zelkova-1','willow-1']){
   const layers=art.treeFrames(cal,id,art.snow(sample),art.springBloom(sample));
   const ink=art.treeInk(layers);
   assertSingleOutline(ink);
   if(day===4) a.equal(ink[0][0][1],season,'the last preview belongs to its own season');
  }
 }
 function assertSingleOutline(ink){
  a.ok(ink.length>0);
  a.ok(ink.every(([tile])=>art.treeOutline(tile)===art.treeOutline(ink[0][0])));
  a.ok(Math.abs(ink.reduce((total,[,opacity])=>total+opacity,0)-1)<1e-6);
 }
});

test('spring keeps all its paint weights at the old abrupt crown changes',()=>{
 const art=require(web+'/season-art'),s=game();
 for(const [species,point] of [['zelkova',768],['cherry',906],['willow',1102]]){
  let before;
  for(const time of [point-1,point]){
   const cal={id:'spring',prev:'winter',into:time,blend:1};
   const layers=art.treeFrames(cal,species+'-1',0);
   const ink=art.treeInk(layers);
   a.equal(ink.length,2,'both spring stages keep their weight');
   a.deepEqual(ink.map(([tile])=>art.treeOutline(tile)),[3,3]);
   if(before)for(const [i,[,weight]] of ink.entries())a.ok(Math.abs(before[i][1]-weight)<.002);
   before=ink;
  }
 }
});

test('mature spring ink does not erase the bare branches and accumulating snow keeps the winter outline',async()=>{
 const {createCanvas,loadImage}=require('@napi-rs/canvas');
 for(const species of ['zelkova','cherry','willow']){
  const sheets=await Promise.all(['early','aligned','late'].map(phase=>loadImage(web+'/assets/forest/seasons/'+species+'-seasons-'+phase+'.webp')));
  const w=sheets[0].width/2,h=sheets[0].height/2;
  const c=createCanvas(w,h).getContext('2d');
  const pixels=(sheet,cell)=>{
   c.clearRect(0,0,w,h);
   c.drawImage(sheet,(cell%2)*w,Math.floor(cell/2)*h,w,h,0,0,w,h);
   return c.getImageData(0,0,w,h).data;
  };
  const bare=pixels(sheets[0],3),snow=pixels(sheets[1],3);
  let tint=0,unsupported=0,brightUnsupported=0;
  for(let i=0;i<bare.length;i+=4){
   a.equal(snow[i+3],bare[i+3],'snow sits on the existing painted branch');
   if(bare[i+3]>100&&snow[i]>bare[i]+14)tint++;
   const below=i+4*w*Math.round(h*.016);
   if(species==='zelkova'&&below<bare.length&&bare[i+3]>100&&bare[below+3]<55){
    unsupported++;
    if(snow[i]>bare[i]+18)brightUnsupported++;
   }
  }
  a.ok(tint>60,'light snow edges are visible on branches');
  if(species==='zelkova')a.ok(brightUnsupported<unsupported*.035,'fine twigs without supporting wood keep their ink');
  for(const atlas of sheets){
   const spring=pixels(atlas,0);
   for(let i=3;i<bare.length;i+=4)a.ok(spring[i]>=bare[i],'foliage leaves the branch ink intact');
  }
 }
});

test('visible carryover snow keeps cherry trees dormant until the ground clears',()=>{
 const art=require(web+'/season-art'),s=game(),patch=s.patches.find(p=>p.id==='shelter');
 s.worldTick=15100;const cal=E.calendar(s);
 patch.snowWater=patch.exposure*12*.055;
 a.equal(art.springBloom(s),0);
 const draw=(id,calendar=cal)=>art.treeFrames(calendar,id,art.snow(s),art.springBloom(s));
 const halfway={...cal,into:60,blend:.5};
 a.deepEqual(draw('cherry-1',halfway),[[['early',3],.5],[['budding',3],.5]]);
 a.deepEqual(draw('cherry-1'),[[['budding',3],1]],'isolated snow on the ground does not snow-cap the buds');
 for(const p of s.patches)p.snowWater=p.roofSnow=p.exposure*12;
 ++s.worldTick;
 a.deepEqual(draw('cherry-1'),[[['budding',2],1]],'heavier ground cover reveals the snowy dormant tile');
 a.ok(draw('zelkova-1').some(([[,cell]])=>cell===0));
 ++s.worldTick;for(const p of s.patches)p.snowWater=p.roofSnow=0;
 a.equal(art.springBloom(s),1);
 a.ok(draw('cherry-1').some(([[,cell]])=>cell===0));
});

test('flowers come out before petals fall after a late snowmelt',()=>{
 const art=require(web+'/season-art'),s=game();
 s.worldTick=15900;s.weather.remaining=30;
 const patch=s.patches.find(p=>p.id==='shelter');
 patch.snowWater=patch.exposure*12*.54;
 E.step(s,()=>.5);
 a.equal(s.environment.cherryThawTick,null);
 a.equal(art.springBloom(s),0);
 patch.snowWater=0;++s.worldTick;
 a.equal(art.springBloom(s),0,'melt during the tick does not cause an early flash');
 a.equal(art.springPetals(s),0);
 ++s.worldTick;E.step(s,()=>.5);
 a.equal(s.environment.cherryThawTick,s.worldTick);
 a.equal(art.springBloom(s),0);
 s.worldTick+=110;
 a.equal(art.springBloom(s),1);
 a.equal(art.springPetals(s),0);
 s.worldTick+=170;
 a.equal(art.springPetals(s),1);
});


test('the shelter entrance follows measured snow accumulation instead of the season switch',async()=>{
 const vm=require('node:vm'),fx=require(web+'/world-effects'),{loadImage}=require('@napi-rs/canvas');
 const context={Forest:F,ForestEffects:fx,ForestEnvironment:E};
 vm.runInNewContext(fs.readFileSync(web+'/scene.js','utf8')+'\nthis.Scene=ForestScene;',context);
 const autumn=await loadImage(web+'/assets/forest/seasons/shelter-art-autumn.png');
 const winter=await loadImage(web+'/assets/forest/seasons/shelter-art-winter.png');
 const s=game(),f=s.shelters.facilities[0],ctx=fx.canvas(1,1).getContext('2d');
 const scene=Object.assign(Object.create(context.Scene.prototype),{state:()=>s,assets:{shelterArt_autumn:autumn,shelterArt_winter:winter}});
 const ground=(tick,depth)=>{
  s.worldTick=tick;
  for(const p of s.patches){p.snowWater=12*p.exposure*depth;p.roofSnow=12*p.exposure;}
  scene.groundSnowLayer=fx.groundSnow(ctx,s,F.World.bounds(s),360,576);
  return scene.baseShelterPicture(f);
 };
 const dry=ground(10859,0);
 a.equal(ground(10860,0),dry,'the calendar and a snowy roof do not whiten the surrounding soil');
 const dust=ground(10861,.46);
 a.notEqual(dust,dry);
 a.ok(scene.baseShelterBlends.get(f.id).step>0&&scene.baseShelterBlends.get(f.id).step<24);
 a.equal(scene.baseShelterPicture(f),dust,'a stable snow amount reuses the same frame');
 a.notEqual(scene.baseShelterPicture({...f,id:'shelter-1'}),dust,'each hut caches its own paint');
 a.equal(ground(10930,1),scene.shelterThresholdArt(winter,true));
});


test('winter ground snow avoids the painted creek during partial and full ice but still covers its bank',async()=>{
 const vm=require('node:vm'),fx=require(web+'/world-effects');
 const {Path2D,loadImage}=require('@napi-rs/canvas');
 const context={Forest:F,ForestEffects:fx,ForestEnvironment:E,ForestWaterway:require(web+'/waterway'),
  ForestCreekNeighbors:require(web+'/creek-neighbors'),Path2D};
 vm.runInNewContext(fs.readFileSync(web+'/scene.js','utf8')+'\nthis.Scene=ForestScene;',context);
 vm.runInNewContext(fs.readFileSync(web+'/stream-preview.js','utf8'),context);
 const s=F.firstGarden(0,{starterVisit:true});
 s.started=true;s.worldTick=10845;s.environment.climate='C04';
 F.World.openLake(s);a.ok(F.Shelter.discoverSouth(s));F.discoverCreek(s);a.ok(F.World.streamPreviewOpen(s));
 for(const p of s.patches)p.snowWater=12*p.exposure;
 const files=['southern-watercolor.webp','terrain.png','lake/lake-ice.png'];
 const [southernWatercolor,terrain,lakeIce]=await Promise.all(files.map(file=>loadImage(web+'/assets/forest/'+file)));
 const scene=Object.assign(Object.create(context.Scene.prototype),{
  state:()=>s,assets:{southernWatercolor,terrain,lakeIce},phase:0,rememberPick(){},rememberSprite(){}
 });
 const preview=scene.streamPreview=new context.ForestStreamPreview(scene,{});
 const line=F.World.streamGeometry(s).main,water=line.reduce((best,p)=>Math.abs(p.x-1.6)<Math.abs(best.x-1.6)?p:best);
 const bank={x:water.x,y:water.y-.22},w=360,h=576;
 const ctx=fx.canvas(1300,1740).getContext('2d');
 const sample=({x,y})=>Array.from(ctx.getImageData(Math.round(x*w),Math.round(y*h),1,1).data);
 for(const tick of [10800,10845,10950]){
  s.worldTick=tick;
  ctx.fillStyle='#807166';ctx.fillRect(0,0,1300,1740);
  const mask=preview.draw(ctx,w,h,s);
  a.ok(mask);
  const beforeWater=sample(water),beforeBank=sample(bank);
  scene.snowCover(ctx,w,h,s,1,false,mask);
  a.deepEqual(sample(water),beforeWater,'water and ice are untouched at tick '+tick);
  a.ok(sample(bank)[0]>beforeBank[0]+40,'snow still paints the nearby bank');
 }
});

test('snow on bamboo and silvergrass follows each root through accumulation and thaw',()=>{
 const fx=require(web+'/world-effects'),{createCanvas}=require('@napi-rs/canvas');
 const source=createCanvas(80,100),c=source.getContext('2d');
 c.fillStyle='#937238';c.fillRect(18,16,44,84);
 const layer={extent:{x0:0,y0:0,x1:1,y1:1},art:{width:3,height:1},
  map:{pixels:{data:new Uint8ClampedArray([0,0,0,0,0,0,0,110,0,0,0,235])}}};
 const load=x=>fx.snowLoad(layer,{x,y:.5});
 a.equal(load(.1),0);a.ok(load(.5)>0&&load(.5)<.5);a.equal(load(.9),1);
 a.equal(fx.snowLoad(null,{x:0,y:0}),0);
 const art=x=>fx.snowHead(source,load(x));
 a.equal(art(.1),source);a.equal(art(.5),art(.5));a.notEqual(art(.5),art(.9));
 const sample=(x,y)=>art(x).getContext('2d').getImageData(35,y,1,1).data[2];
 a.ok(sample(.9,18)>sample(.5,18)&&sample(.5,18)>sample(.1,18));
 a.ok(sample(.9,18)>sample(.9,94));
 a.equal(art(.9).getContext('2d').getImageData(1,1,1,1).data[3],0);
 layer.map.pixels.data[11]=0;
 a.equal(art(.9),source);
});

test('local snow caps stay on the selected atlas cell and respect tint, flip and thaw',()=>{
 const fx=require(web+'/world-effects'),im=fx.canvas(200,80),src=im.getContext('2d');
 src.fillRect(0,0,100,80);src.fillRect(112,10,45,66);
 const rect=[0,0,100,80],frame=[100,0,100,80],out=fx.canvas(100,80),ctx=out.getContext('2d');
 const at=(x,y)=>ctx.getImageData(x,y,1,1).data[3];
 ctx.globalAlpha=.8;const original=ctx.globalAlpha;
 fx.surfaceSnow(ctx,im,0,rect,frame);a.equal(at(23,12),0);
 fx.surfaceSnow(ctx,im,.2,rect,frame);const dust=at(23,12);a.ok(dust>0);
 a.equal(at(3,12),0);a.equal(at(23,61),0);a.equal(ctx.globalAlpha,original);
 ctx.clearRect(...rect);ctx.translate(100,0);ctx.scale(-1,1);
 fx.surfaceSnow(ctx,im,1,rect,frame);a.ok(at(76,12)>dust);a.equal(at(23,12),0);
 ctx.clearRect(...rect);fx.surfaceSnow(ctx,im,0,rect,frame);a.equal(at(76,12),0);
});
test('snow stays on shelter roofs, leaving the doorway and bench free',async()=>{
 const fx=require(web+'/world-effects'),{loadImage}=require('@napi-rs/canvas');
 const folder=web+'/assets/forest/regions/bamboo-grove/sprites/';
 for(const [file,profile,ridge,seat] of [
  ['bamboo-leaf-eaves','eaves',[248,93],[264,323]],['bamboo-rock-bench','bench',[284,150],[286,310]]]){
  const art=await loadImage(folder+file+'.webp');
  const c=fx.canvas(art.width,art.height).getContext('2d');
  fx.surfaceSnow(c,art,.8,[0,0,art.width,art.height],null,profile);
  a.ok(c.getImageData(...ridge,1,1).data[3]>70);
  a.equal(c.getImageData(...seat,1,1).data[3],0);
  a.equal(c.getImageData(4,4,1,1).data[3],0);
 }
});
test('wind chime keeps snow on its fixed top and the swinging strip stays free',async()=>{
 const fx=require(web+'/world-effects'),{loadImage}=require('@napi-rs/canvas');
 const art=await loadImage(web+'/'+F.BambooDecor.ART);
 const frame=F.BambooDecor.spec(F.BambooDecor.CHIME).frame,[,,w,h]=frame;
 const c=fx.canvas(w,h).getContext('2d');
 fx.surfaceSnow(c,art,1,[0,0,w,h],frame,'chime');
 const ink=(y,n)=>c.getImageData(0,y,w,n).data.some((v,i)=>i%4===3&&v>8);
 a.ok(ink(0,Math.floor(h*.18)));
 a.ok(!ink(Math.ceil(h*.18),Math.floor(h*.82)));
});

test('the starter hut uses its painted arch once even when stored roof snow survives into autumn',async()=>{
 const vm=require('node:vm'),fx=require(web+'/world-effects'),{loadImage}=require('@napi-rs/canvas');
 const context={Forest:F,ForestEffects:fx,ForestEnvironment:E};
 const Scene=vm.runInNewContext(fs.readFileSync(web+'/scene.js','utf8')+'\nForestScene',context);
 const s=game(),f=s.shelters.facilities[0],hut=s.patches.find(p=>p.id==='shelter');
 const assets={};
 for(const season of ['autumn','winter'])assets['shelterArt_'+season]=await loadImage(web+'/assets/forest/seasons/shelter-art-'+season+'.png');
 const ctx=fx.canvas(360,576).getContext('2d'),sc=Object.assign(Object.create(Scene.prototype),{state:()=>s,ctx,assets});
 const draw=stored=>{
  hut.roofSnow=12*hut.exposure*stored;
  ctx.clearRect(0,0,360,576);
  sc.shelterArt(f);
  a.equal(hut.roofSnow,12*hut.exposure*stored);
  return Buffer.from(ctx.getImageData(0,0,360,250).data.buffer);
 };
 s.worldTick=7500;
 a.equal(E.calendar(s).id,'autumn');
 const bare=draw(0);
 a.ok(bare.some(Boolean));
 a.ok(draw(.88).equals(bare),'a residual reservoir cannot paint a white band');
 s.worldTick=10930;
 sc.groundSnowLayer=fx.groundSnow(ctx,s,F.World.bounds(s),360,576);
 a.ok(draw(.88).equals(bare),'dry winter stays bare');
 for(const p of s.patches)p.snowWater=12*p.exposure;
 ++s.worldTick;
 sc.groundSnowLayer=fx.groundSnow(ctx,s,F.World.bounds(s),360,576);
 const winter=draw(0);
 a.ok(!winter.equals(bare));
 a.ok(draw(.88).equals(winter),'the painted roof never receives a second arch');
});

test('bed and small moss preserve their contours, blend seasons and retain snow through thaw',async()=>{
 const {createCanvas,loadImage}=require('@napi-rs/canvas');
 const sandbox={document:{createElement:()=>createCanvas(1,1)},ForestEffects:require(web+'/world-effects')};
 require('node:vm').runInNewContext(fs.readFileSync(web+'/rock-moss-art.js','utf8'),sandbox);
 const paint=sandbox.forestMossTile;
 const bed=await loadImage(web+'/assets/forest/terrain.png');
 const tiny=await loadImage(web+'/assets/forest/naturals/ground-forms.webp');
 const s=game(),initial=JSON.stringify(s);
 const autumnBed=await loadImage(web+'/assets/forest/seasons/terrain-autumn.png');
 const colours=tile=>{
  const data=tile.getContext('2d').getImageData(0,0,tile.width,tile.height).data;
  let r=0,g=0,b=0,n=0;
  for(let i=0;i<data.length;i+=4)if(data[i+3]>150){r+=data[i];g+=data[i+1];b+=data[i+2];n++;}
  a.ok(n>100);
  return [r/n,g/n,b/n,n];
 };
 for(const [im,frame] of [[bed,[bed.width/3,0,bed.width/3,bed.height/2]],[tiny,F.FieldCraft.appearance({type:'small-moss',id:'nat-1'}).frame]]){
  const draw=(id,depth=0,blend=1)=>paint(im,frame,{id,prev:'winter',blend},depth);
  const [spring,summer,autumn,winter]=['spring','summer','autumn','winter'].map(k=>colours(draw(k)));
  a.ok(spring[1]>summer[1]&&summer[1]-summer[0]>autumn[1]-autumn[0]);
  a.ok(winter[2]>autumn[2]);
  a.equal(spring[3],autumn[3]);
  const fall=paint(im===bed?autumnBed:im,frame,{id:'autumn',prev:'summer',blend:1});
  const rgba=fall.getContext('2d').getImageData(0,0,fall.width,fall.height).data;
  let green=0,gold=0;
  for(let i=0;i<rgba.length;i+=4)if(rgba[i+3]>150){
   if(rgba[i+1]>rgba[i]+2)green++;
   if(rgba[i]>rgba[i+1]+2)gold++;
  }
  a.ok(green>autumn[3]*.05&&gold>autumn[3]*.05,'autumn moss retains green and gold');
  a.deepEqual(colours(draw('spring',0,0)),winter);
  a.ok(colours(draw('winter',1))[2]>winter[2]+10);
  a.ok(colours(draw('spring',.55))[2]>spring[2]);
  a.equal(draw('winter',.81),draw('winter',.82));
  a.deepEqual(colours(draw('spring')),spring);
 }
 a.equal(JSON.stringify(s),initial);
});
