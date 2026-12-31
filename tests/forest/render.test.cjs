const {test}=require('node:test'),a=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const F=require('../../app/src/main/assets/web/engine.js');
const Wind=require('../../app/src/main/assets/web/tree-wind.js');
function scene(){const calls=[],ctx=new Proxy({},{get:(_,k)=>k==='getTransform'?()=>({a:1,b:0,c:0,d:1,e:0,f:0}):k.startsWith('create')?()=>({addColorStop(){}}):(...args)=>calls.push({k,args}),set:()=>true}),sandbox={Forest:F,MadiRig:require('../../app/src/main/assets/web/madi-rig.js'),MadiMotion:require('../../app/src/main/assets/web/madi-motion.js'),ForestFriendship:require('../../app/src/main/assets/web/friendship.js'),ForestRig:require('../../app/src/main/assets/web/rig.js'),ForestSurfaces:require('../../app/src/main/assets/web/surfaces.js'),ForestCamera:require('../../app/src/main/assets/web/camera.js'),ResizeObserver:class{observe(){}},devicePixelRatio:1,document:{querySelector:()=>null,createElement:()=>({width:0,height:0,getContext:()=>new Proxy({},{get:(_,k)=>k==='getTransform'?()=>({a:1,b:0,c:0,d:1,e:0,f:0}):k.startsWith('create')?()=>({addColorStop(){}}):()=>{},set:()=>true})})},requestAnimationFrame:()=>{}};
vm.createContext(sandbox);vm.runInContext(fs.readFileSync(__dirname+'/../../app/src/main/assets/web/scene.js','utf8')+'\nthis.Scene=ForestScene;',sandbox);const s=F.create(),canvas={getContext:()=>ctx,getBoundingClientRect:()=>({width:420,height:690}),addEventListener(){}};const scene=new sandbox.Scene(canvas,()=>s);scene.assets={...Object.fromEntries(Object.keys(require('../../app/src/main/assets/web/neolbi.js').files).map(k=>[k,{name:k,width:1280,height:1280}])),rigBody:{name:'body'},rigLeaves:{name:'leaves'},rigLegLeft:{name:'left-leg'},rigLegRight:{name:'right-leg'},rigPalm:{name:'palm'},ridley:{width:1254,height:1254},terrain:{width:1200,height:800}};return {scene,s,calls,sandbox};}
test('sleep preserves body proportions',()=>{const {scene,s,calls}=sceneFixture();Object.assign(s.individuals[0],{B:50,nutrition:50});scene.pet(s.individuals[0],{x:.5,y:.5},'rest',2,false);for(const x of calls.filter(x=>x.k==='scale'&&Math.abs(x.args[0])===1))a.equal(x.args[1],1);});
function sceneFixture(){return scene();}

test('only sitting triggers the silvergrass brush and roots strictly below the feet are in front',()=>{
 const {scene,s,calls}=sceneFixture(),p=s.individuals[0],w=360,h=576;
 const x=.57,y=3.90,view={x0:.15,y0:3.6,x1:.9,y1:4.25};
 Object.assign(p,{x,y,active:true,mounted:false,
  stroll:{x,y,windbreak:'silvergrass',arrivedAt:s.worldTick},
  motion:{tick:s.worldTick,kind:'walk',distance:.10,path:[{x:.47,y},{x,y}]}});
 a.equal(scene.grassShelterFriends(s,s.worldTick+.50,view,true).length,0);
 s.worldTick++;
 p.motion={tick:s.worldTick,kind:'idle',distance:0};
 a.equal(scene.grassShelterFriends(s,s.worldTick+.50,view,true).length,0);
 p.motion.kind='rest';
 const root={x:.61,y:y+.02,opacity:.9,style:{opacity:1}},left={...root,x:.53};
 const before=JSON.stringify(s),sitting=scene.grassShelterFriends(s,s.worldTick+.32,view,true);
 const rightBrush=scene.grassShelterContact(root,94,63,sitting,w,h);
 const leftBrush=scene.grassShelterContact(left,94,63,sitting,w,h);
 a.ok(rightBrush.bend>0&&leftBrush.bend<0);
 a.equal(JSON.stringify(s),before);
 const seated=scene.grassShelterFriends(s,s.worldTick+.85,view,true),[friend]=seated;
 const contact=scene.grassShelterContact(root,94,63,seated,w,h);
 a.ok(contact.foreground&&contact.calm<.6);
 a.equal(Math.abs(contact.bend),0);
 for(const dy of [-.001,0,.001]){
  a.equal(scene.grassShelterContact({...root,y:y+dy},94,63,seated,w,h).foreground,dy>0);
 }
 s.settings.reducedMotion=true;
 const [still]=scene.grassShelterFriends(s,s.worldTick,view,true);
 a.equal(still.settle,1);a.equal(still.brush,0);
 scene.carry={id:p.id};
 a.equal(scene.grassShelterFriends(s,s.worldTick,view,true).length,0);
 a.equal(scene.grassShelterFriends(s,s.worldTick,view,false).length,0);
});

test('wall and stair snow stays on the upper stone faces and recedes into smaller patches',async()=>{
 const {createCanvas,loadImage}=require('@napi-rs/canvas');
 const path=require('node:path'),web=path.resolve(__dirname,'../../app/src/main/assets/web');
 const sandbox={document:{createElement:()=>createCanvas(1,1)}};
 vm.runInNewContext(fs.readFileSync(path.join(web,'fortress-vines.js'),'utf8'),sandbox);
 const draw=sandbox.ForestFortressVines.drawSnow;
 for(const [id,faces] of [
  ['fortress-wall',[[100,105],[204,129],[371,42]]],
  ['fortress-steps',[[292,28],[251,103],[182,163],[165,239]]]
 ]){
  const art=await loadImage(path.join(web,'assets/forest',id+'.webp'));
  const {width,height}=art,canvas=createCanvas(width,height),c=canvas.getContext('2d');
  const pixels=()=>c.getImageData(0,0,width,height).data;
  c.drawImage(art,0,0);const silhouette=pixels();
  const render=(amount,flip=false)=>{
   c.clearRect(0,0,width,height);c.save();
   if(flip){c.translate(width,0);c.scale(-1,1);}
   draw(c,id,amount,[0,0,width,height],art);c.restore();
   return pixels();
  };
  const full=render(1),thaw=render(.44),empty=render(.02),mirrored=render(1,true);
  let winterArea=0,springArea=0;
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
   const at=(y*width+x)*4+3;
   if(full[at]>40){winterArea++;a.ok(silhouette[at]>30,'snow cannot float off '+id);}
   if(thaw[at]>40)springArea++;
   a.equal(empty[at],0);
   a.equal(full[at],mirrored[(y*width+width-x-1)*4+3]);
  }
  a.ok(winterArea>1000&&springArea>50&&springArea<winterArea*.65);
  for(const [x,y] of faces)a.ok(full[(y*width+x)*4+3]>65,'snow at '+id+' '+x+','+y);
  a.equal(full[(173*width+380)*4+3],0,'vertical face keeps its stone colour');
 }
});

test('unlocking land expands the widest view in stages without shortening panning or hiding path handles',()=>{
 const {scene,s,sandbox}=sceneFixture(),W=F.World,cam=scene.camera;
 const admin=require('../../app/src/main/assets/web/admin.js');
 sandbox.ForestWaterway=require('../../app/src/main/assets/web/waterway.js');
 const near=(x,y)=>a.ok(Math.abs(x-y)<1e-8,x+' != '+y);
 const sides=()=>[cam.bounds.x0,cam.bounds.x1];
 const fixed=[W.MAP_SIDES.x0,W.MAP_SIDES.x1];
 cam.resize(378,656);
 scene.syncWorld();
 a.deepEqual(sides(),[W.MAP_SIDES.x0,W.REGIONS.forest.x1]);
 cam.setOverview(true);
 near(cam.span,1.5);
 const check=width=>{
  scene.syncWorld();
  a.deepEqual(sides(),fixed);
  near(cam.span,width);
  cam.pan(10000,0);
  near(cam.world(0,0).x,fixed[0]);
  cam.pan(-10000,0);
  near(cam.world(cam.vw,0).x,fixed[1]);
 };
 admin.run(F,s,'area','lakeshore',true);
 check(2);
 cam.follow({x:W.LAKE.cx,y:W.LAKE.cy});
 near(cam.cx,W.LAKE.cx);
 cam.setOverview(false);
 near(cam.z,1);
 cam.zoom(0);
 near(cam.span,2);
 admin.run(F,s,'area','south',true);
 check(2);
 admin.run(F,s,'area','creek',true);
 scene.syncWorld();
 near(cam.span,2); // newly available zoom should not move a manually framed shot
 cam.setOverview(true);
 check(2.6);
 a.equal(cam.bounds.y1,W.SOUTH_STREAM.end);
 scene.streamPreview={mode:'path'};
 scene.syncWorld();
 a.deepEqual(sides(),[W.SOUTH_STREAM.x,W.SOUTH_STREAM.x+W.SOUTH_STREAM.width]);
 a.equal(cam.fitWidth,false);
 a.ok(cam.span>=W.SOUTH_STREAM.width-1e-8);
 scene.streamPreview.mode=null;
 check(2.6);
 admin.run(F,s,'area','meadow',true);
 check(3.55);
 a.equal(cam.bounds.y1,W.SOUTH_SCROLL_END);
 cam.pan(0,-10000);
 a.ok(cam.cy>W.SOUTH_STREAM.end);
 admin.run(F,s,'area','lower',true);
 check(3.55);
 admin.run(F,s,'area','lower',false);
 admin.run(F,s,'area','meadow',false);
 check(2.6);
 admin.run(F,s,'area','creek',false);
 check(2);
 admin.run(F,s,'area','lakeshore',false);
 scene.syncWorld();
 near(cam.span,1.5);
});

test('old full-width lake saves are clamped on first draw while closer framing survives',()=>{
 for(const z of [.25,1.4]){
  const {scene,s}=sceneFixture(),cam=scene.camera;
  F.World.openLake(s);
  cam.resize(378,656);
  scene.initialCamera={cx:2.25,cy:.5,z};
  scene.syncWorld();
  a.equal(cam.z,z===.25?cam.zMin:z);
  a.ok(Math.abs(cam.cx-2.25)<1e-9);
  a.ok(cam.span<=2+1e-9);
 }
});

test('the south scroll preview draws independent scenery and reclamps the camera when closed',()=>{
 const {scene,s,calls,sandbox}=sceneFixture(),W=F.World;
 sandbox.ForestEffects={canvas:()=>sandbox.document.createElement('canvas')};
 const admin=require('../../app/src/main/assets/web/admin.js');
 admin.run(F,s,'openCreek');
 const cam=scene.camera,world=W.bounds(s);
 scene.syncWorld(world);
 a.equal(cam.bounds.y1,W.SOUTH_STREAM.end);
 admin.run(F,s,'southScrollPreview',true);
 scene.syncWorld(world);
 a.equal(cam.bounds.y1,W.SOUTH_SCROLL_END);
 cam.pan(0,-10000);
 a.ok(cam.cy>world.y1);
 const view={x0:1,y0:3.4,x1:2.3,y1:5},cal={id:'summer',blend:1};
 const tall={width:640,height:421},low={width:640,height:199},arch={width:1000,height:356};
 Object.assign(scene.assets,{windMeadowGrass:tall,windMeadowGrassLow:low,windMeadowArch:arch});
 calls.length=0;
 const before=JSON.stringify(s),layers=[];
 scene.drawSouthScrollPreview(scene.ctx,scene.w,scene.h,s,cal,view,layers);
 a.equal(calls.filter(x=>x.k==='drawImage').length,0);
 for(const layer of layers)layer.paintMeadow();
 const draws=calls.filter(x=>x.k==='drawImage').map(x=>x.args[0]);
 const gateArt=scene.fortressStoneArt.get(arch);
 a.equal(draws.filter(image=>image===gateArt).length,1);
 a.ok(!draws.includes(scene.assets.terrain),'no separate terrain rock is drawn in the meadow');
 a.ok(layers.some(layer=>layer.at===W.WIND_MEADOW.arch.y));
 a.ok(draws.includes(scene.silvergrassArt(tall))&&draws.includes(scene.silvergrassArt(low)));
 a.equal(JSON.stringify(s),before);

 admin.run(F,s,'southScrollPreview',false);
 scene.syncWorld(world);
 a.equal(cam.bounds.y1,W.SOUTH_STREAM.end);
 a.ok(cam.cy<world.y1);
 calls.length=0;
 scene.drawSouthScrollPreview(scene.ctx,scene.w,scene.h,s,cal,view);
 a.equal(calls.length,0);
});

test('wind meadow tufts stay around shelters but do not grow inside their openings',()=>{
 const {scene,s,calls,sandbox}=sceneFixture(),W=F.World;
 sandbox.ForestEffects={canvas:()=>sandbox.document.createElement('canvas')};
 const admin=require('../../app/src/main/assets/web/admin.js');
 for(const id of W.ADMIN_AREAS)admin.run(F,s,'area',id,true);
 s.sunlight.balance=500;
 F.placeStreamCrossing(s,{x:1.58,y:2.44});
 const tall={width:640,height:421},low={width:640,height:199};
 Object.assign(scene.assets,{windMeadowGrass:tall,windMeadowGrassLow:low,windMeadowArch:{width:1000,height:356}});
 const view={x0:.64,y0:2.4,x1:2.98,y1:3.33},cal={id:'summer',blend:1};
 const roots=()=>{
  calls.length=0;
  scene.drawSouthScrollPreview(scene.ctx,scene.w,scene.h,s,cal,view);
  const drawn=new Set();
  let at;
  for(const {k,args} of calls){
   if(k==='transform')at=[(args[4]/scene.w).toFixed(4),(args[5]/scene.h).toFixed(4)].join(',');
   if(k==='drawImage'&&(args[0]===scene.silvergrassArt(tall)||args[0]===scene.silvergrassArt(low)))drawn.add(at);
  }
  return drawn;
 };
 const open=roots();
 F.Shelter.build(s,'shelter-1','move',{x:2.15,y:2.80,flip:false});
 s.weather.wind=65;
 const before=JSON.stringify(s),saved=roots();
 const covered=[...open].filter(key=>!saved.has(key));
 a.ok(open.has('2.2343,2.7228')&&!saved.has('2.2343,2.7228'),'tuft rooted inside the rock shelter mouth');
 a.ok(saved.has('2.0879,2.7820'),'tuft against the side of the shelter');
 a.ok(saved.has('2.1563,2.8004'),'foreground tuft overlaps the shelter art');
 a.equal(JSON.stringify(s),before);
 s.settings.reducedMotion=true;
 a.deepEqual(roots(),saved);

 const target={...F.Shelter.facility(s,'shelter-1'),x:1.02,y:2.80,flip:true};
 scene.facilityPreview=target;
 const moved=roots();
 a.ok(covered.some(key=>moved.has(key)));
 a.ok([...saved].some(key=>!moved.has(key)));
 scene.facilityPreview={...target,id:'new-preview'};
 const added=roots();
 a.ok(added.size>0&&added.size<saved.size);
 a.ok([...covered].every(key=>!added.has(key)));
});

test('the selected silvergrass paints over every bunting at rest and the flight rises without a layer flip',()=>{
 const {scene,s,sandbox}=sceneFixture(),W=F.World;
 sandbox.ForestEffects={canvas:()=>sandbox.document.createElement('canvas')};
 const Life=require('../../app/src/main/assets/web/wind-meadow-life.js');
 const admin=require('../../app/src/main/assets/web/admin.js');
 for(const id of W.ADMIN_AREAS.slice(0,-1))admin.run(F,s,'area',id,true);
 const from={x:1.26,y:3.32,width:.29,seed:1,opacity:1},to={x:.84,y:3.46,width:.32,seed:2,opacity:1};
 const visit={from,to,start:5,flushed:8,count:4};
 scene.windMeadowTufts=new Map([[W.SOUTH_SCROLL_END,[from,to]]]);
 Object.assign(scene.assets,{windMeadowGrass:{width:640,height:421},windMeadowGrassLow:{width:640,height:199},
  windMeadowArch:{width:1000,height:356},windMeadowBunting:{width:352,height:312}});
 const painted=[];
 sandbox.ForestWindMeadowLife={...Life,update:()=>({visit}),paint:(_c,_art,bird)=>painted.push(bird)};
 const depths=tick=>{
  s.worldTick=tick;
  const layers=[],view={x0:.45,y0:2.8,x1:1.7,y1:3.8};
  scene.drawSouthScrollPreview(scene.ctx,scene.w,scene.h,s,{id:'autumn',blend:1},view,layers);
  return layers.filter(layer=>{
   const n=painted.length;
   layer.paintMeadow();
   return painted.length>n;
  }).map(layer=>layer.at);
 };
 a.deepEqual(depths(7),Array(4).fill(from.y-.001));
 a.ok(depths(9).every(y=>y>=from.y-.001&&y<to.y));
 a.ok(painted.some(bird=>bird.flying&&bird.lift>80));
 a.deepEqual(depths(11),Array(4).fill(to.y-.001));
});

test('a meadow seat leaves one snow impression that fills in and cannot guide a footstep',()=>{
 const {scene,s,calls,sandbox}=sceneFixture(),p=s.individuals[0],point={x:1.54,y:1.86};
 sandbox.ForestEffects={groundSnowAt:layer=>layer.depth};
 scene.phase=10;
 scene.footprint('seat',point,p,undefined,true);
 a.equal(scene._prints,undefined);
 scene.groundSnowLayer={depth:.17};
 scene.footprint('seat',point,p,undefined,true);
 a.equal(scene._prints,undefined);
 scene.groundSnowLayer.depth=.9;
 scene.footprint('seat',point,p,undefined,true);
 scene.footprint('seat',point,p,undefined,true);
 a.equal(scene._prints.length,1);
 a.equal(scene._prints[0].tread,undefined);
 a.equal(scene.findSnowTrail(s,{id:'visitor'},[point,point]),null);
 scene.phase=14;
 scene.drawPrints(scene.ctx,360,576);
 a.ok(calls.some(c=>c.k==='fill'));
 scene.snowPrintfall=23;
 calls.length=0;
 scene.drawPrints(scene.ctx,360,576);
 a.equal(calls.some(c=>c.k==='fill'),false);
 scene.phase=71;
 scene.drawPrints(scene.ctx,360,576);
 a.equal(scene._prints.length,0);
});

test('stone shelf turns after visible arrival and rises before stepping to the ground',()=>{
 const {scene,s}=sceneFixture(),p=s.individuals[0];
 s.started=true;s.recruitment.nextAttempt=1e9;s.worldTick=7199;
 s.environment.tutorialDone=true;F.World.openLake(s);F.step(s);F.Shelter.discoverSouth(s);
 s.worldTick=7380;
 Object.assign(s.weather,{kind:'sun',remaining:180,wind:3,intensity:0,transition:0});
 const id='stone-shelf-2';
 F.layout(s,{[id]:{x:2.03,y:1.54,flip:true}});
 const shelf=F.World.stoneShelf(s,id),seat=F.World.shelfSeat(shelf,1),start={x:seat.x-.035,y:seat.y};
 Object.assign(p,{...seat,active:true,species:'superbum',visualStage:3,xp:123,
  stroll:{...seat,shelf:1,shelfId:id,arrivedAt:7380,linger:28},
  motion:{tick:7380,kind:'walk',path:[start,seat],distance:F.Space.distance(start,seat),duration:.65}});
 a.equal(scene.friendPlacement(s,p,.2).seatMotion,null);
 a.equal(scene.friendPlacement(s,p,.75).seatMotion.sit,0);
 s.worldTick++;
 const turn=scene.friendPlacement(s,p,.17);
 a.equal(turn.seatMotion.rear,true);
 a.ok(turn.seatMotion.width<.6&&turn.seatMotion.sit<.1);
 const settled=scene.friendPlacement(s,p,.6);
 a.equal(settled.seatMotion.sit,1);
 a.equal(settled.pos.y,seat.y-shelf.rise/scene.h);

 const partner={...F.clone(p),id:'second-on-shelf',species:'bonbon'};
 const secondSeat=F.World.shelfSeat(shelf,2);
 Object.assign(partner,secondSeat,{stroll:{...p.stroll,...secondSeat,shelf:2}});
 s.individuals.push(partner);
 const [first,second]=[p,partner].map(q=>scene.friendPlacement(s,q,.9).pos);
 a.ok(first.x>seat.x&&second.x<secondSeat.x,'spread towards the correct edges of the flipped shelf');
 a.ok(first.x-seat.x>secondSeat.x-second.x,'the wider sitter gets more of the extra space');
 s.settings.reducedMotion=true;
 a.equal(scene.friendPlacement(s,p,0).seatMotion.width,1);
 a.equal(scene.friendPlacement(s,p,0).seatMotion.leafSway,0);
 s.settings.reducedMotion=false;

 s.worldTick=7382;
 delete p.stroll;
 p.shelfAfter=s.worldTick+180;
 p.motion={tick:s.worldTick,kind:'idle',path:[seat],distance:0};
 a.equal(scene.friendPlacement(s,p,0).seatMotion.sit,1,'an interrupted visit starts from the visible seated pose');
 a.equal(scene.friendPlacement(s,p,.7).seatMotion.sit,0);
 a.equal(scene.friendPlacement(s,p,.7).pos.y,settled.pos.y);
 p.motion={tick:s.worldTick,kind:'slow',path:[seat,start],distance:F.Space.distance(seat,start),duration:1};
 Object.assign(p,start);
 a.equal(scene.friendPlacement(s,p,.9).seatMotion.sit,0);
 // Repeat the exit from its first frame, with a visible seated frame on the preceding tick.
 s.worldTick=7381;
 delete p.shelfAfter;
 Object.assign(p,seat,{stroll:{...partner.stroll,...seat,shelf:1}});
 scene.friendPlacement(s,p,.9);
 s.worldTick++;
 delete p.stroll;
 p.shelfAfter=s.worldTick+180;
 Object.assign(p,start);
 const rain=scene.friendPlacement(s,p,0);
 a.equal(rain.seatMotion.rear,true,'a friend that immediately seeks cover still rises and turns');
 a.equal(rain.pos.y,settled.pos.y);
 a.ok(scene.friendPlacement(s,p,.18).seatMotion.width<.7);
 a.equal(scene.friendPlacement(s,p,.55).pose,null,'gait resumes during the same tick');
 s.worldTick++;
 p.motion={tick:s.worldTick,kind:'walk',path:[seat,start],distance:F.Space.distance(seat,start),duration:.65};
 Object.assign(p,start);
 a.equal(scene.friendPlacement(s,p,0).pos.y,settled.pos.y,'start the next walk with feet still on the slab');
 a.equal(scene.friendPlacement(s,p,.6).pos.y,seat.y,'the feet reach the ground during the walk');
 p.motion.kind='land';
 a.equal(scene.friendPlacement(s,p,0).pos.y,seat.y,'manual landings ignore a recent shelf cooldown');
});

test('spring litter play paints cherry petals through both the shared rig and Madi',()=>{
 const {scene,s,calls}=sceneFixture(),p=s.individuals[0],M=require('../../app/src/main/assets/web/madi-rig');
 const petal1=scene.assets['prop_cherry-1']={name:'pink-1',width:31,height:38};
 const petal2=scene.assets['prop_cherry-2']={name:'pink-2',width:29,height:32};
 for(const key of Object.keys(M.files))scene.assets[key]={name:key};
 Object.assign(p,{B:55,energy:65,nutrition:55});
 const petals=(species,calendar,reduced=false)=>{
  p.species=species;s.settings.reducedMotion=reduced;
  scene.cal=()=>calendar;scene.phase=1.44;scene.tickAt=1;
  calls.length=0;scene.pet(p,{x:.5,y:.5},'litter',1.44,false);
  return calls.filter(({k,args})=>k==='drawImage'&&[petal1,petal2].includes(args[0]));
 };
 const spring={id:'spring',prev:'winter',blend:1},summer={id:'summer',prev:'spring',blend:1};
 for(const species of ['ridley','madi']){
  a.equal(petals(species,spring).length,5);
  a.equal(petals(species,spring,true).length,5);
  a.equal(petals(species,summer).length,0);
  a.equal(petals(species,{...summer,blend:.5}).length,5);
 }
});

test('raw leaves in the litter bed and on the ground get different summer and autumn tints over their full shapes',()=>{
 const {scene,s,sandbox,calls}=sceneFixture(),paint=[],tints=[];
 const document=sandbox.document;
 document.createElement=()=>{
  const g={
   globalCompositeOperation:'source-over',
   save(){},restore(){},scale(){},translate(){},clip(){},drawImage(){},
   beginPath(){},moveTo(){},lineTo(){},closePath(){},fill(){},
   fillRect(x,y,w,h){if(this.globalCompositeOperation!=='source-over')paint.push([this.globalCompositeOperation,this.fillStyle,x,y,w,h]);}
  };
  return {width:0,height:0,getContext:()=>g};
 };
 const raw=F.Objects.patch(s,'litter');
 for(const [id,prev,method] of [['summer','spring','color'],['autumn','summer','multiply']]){
  scene.cal=()=>({id,prev,blend:1});
  scene.drawFallenLeaf(100,150,0,50,1);
  scene.drawLitter(raw,72,0,2,0);
  a.equal(paint.length,3);
  a.ok(paint.every(([op,,,,w,h])=>op===method&&w>0&&h>0));
  const floor=paint.shift();
  const xs=scene.leafShapes[1].map(([x])=>x);
  a.ok(floor[2]<Math.min(...xs)&&floor[2]+floor[4]>Math.max(...xs),'covers the actual baked leaf, including x above 576');
  tints.push(floor[1]);paint.length=0;
 }
 a.notEqual(tints[0],tints[1]);
 const spring={id:'spring',prev:'winter',blend:1};
 scene.cal=()=>spring;
 for(const k of ['prop_cherry-1','prop_cherry-2'])scene.assets[k]={name:k,width:30,height:40};
 calls.length=0;
 scene.drawLitter(raw,72,0,2,0);
 a.deepEqual(paint,[]);
 a.equal(calls.filter(q=>q.k==='drawImage'&&q.args[0]?.name?.startsWith('prop_cherry-')).length,2);
});

test('season transitions use the zoomed-in original tree art and only prepare the incoming season',()=>{
 const {scene,s,calls,sandbox}=sceneFixture(),poses=[];
 sandbox.ForestTreeWind={...Wind,create:()=>({draw(c,atlas,pose){poses.push(pose);return false;}}),distantShear:()=>0};
 const atlas=scene.assets.zelkovaSeasons={width:1152,height:664};
 const tree={id:'zelkova-1',x:.5,y:.6},cal={id:'autumn',prev:'summer',blend:.4};
 s.weather.wind=55;
 scene.camera.z=1;
 scene.drawTreeArt(scene.ctx,tree,360,576,cal);
 const modes=()=>poses.map(({cell,compact,prepare,nativeOnly})=>[cell,compact,prepare,nativeOnly]);
 a.deepEqual(modes(),[[1,false,false,true],[2,false,true,true]]);
 a.deepEqual(calls.filter(x=>x.k==='drawImage'&&x.args[0]===atlas).map(x=>x.args.slice(1,5)),[[576,0,576,332],[0,332,576,332]]);
 poses.length=0;
 scene.camera.setOverview(true);
 scene.drawTreeArt(scene.ctx,tree,360,576,cal);
 a.deepEqual(modes(),[[1,true,true,false],[2,true,true,false]]);
});
test('trees start to sway at wind seven in both camera views and respect reduced motion',()=>{
 const {scene,s,calls,sandbox}=sceneFixture();
 sandbox.ForestTreeWind=Wind;
 scene.assets.zelkovaSeasons={width:1152,height:664};
 const tree={id:'zelkova-1',x:.5,y:.6};
 const shear=(wind,phase)=>{
  calls.length=0;
  s.weather.wind=wind;scene.phase=phase;
  scene.drawTreeArt(scene.ctx,tree,360,576);
  return calls.filter(call=>call.k==='transform').reduce((sum,call)=>sum+call.args[2],0);
 };
 for(const overview of [false,true]){
  scene.camera.setOverview(overview);
  a.equal(shear(6,1.2),0);
  a.ok(shear(7,1.2)*shear(7,3.2)<0);
 }
 s.settings.reducedMotion=true;
 a.equal(shear(27,1.2),0);
});
test('damp soil without standing water draws no oval pools',()=>{const {scene,s,calls}=sceneFixture();const p=s.patches.find(x=>x.id==='moss');p.S=p.cap;p.W=0;p.film=1;s.weather.kind='rain';scene.terrain(p);a.equal(calls.filter(x=>x.k==='ellipse').length,0);a.ok(calls.some(x=>x.k==='quadraticCurveTo'));});
test('sleep recovery gives no remote water or drink contact; actual spring drinking emits one',()=>{const {scene,s}=sceneFixture();s.started=true;const p=s.individuals[0];Object.assign(p,F.Shelter.seat(s,s.shelters.facilities[0],p));F.Shelter.rebuild(s);p.B=50;p.Q=0;p.action='rest';p.target='shelter';p.drinkCycle=false;p.actionSeconds=30;const start=p.B;F.step(s);a.ok(p.B<start);a.equal(p.motion.kind,'rest');a.equal(scene.drinkContact(p),false);F.Shelter.release(p,s.worldTick);Object.assign(p,F.Space.socket(s,'spring'));F.Objects.release(s,p);p.B=30;p.drinkCycle=true;F.step(s);a.equal(scene.drinkContact(p),true);});

test('species dispatch uses original species art, with no virtual arms on Elephan, Jureong or Ellisii',async()=>{const {loadImage}=require('@napi-rs/canvas');for(const species of ['ridley','bonbon','neolbi','bosong','jureong','duri','superbum']){const {scene,s,calls}=sceneFixture();for(const [key,file]of Object.entries(require('../../app/src/main/assets/web/rig.js').files))scene.assets[key]=await loadImage(require('path').resolve(__dirname,'../../app/src/main/assets/web',file));Object.assign(s.individuals[0],{species,visualStage:3,B:50,nutrition:50});scene.pet(s.individuals[0],{x:.5,y:.5},'groom',1.4,false);const draws=calls.filter(x=>x.k==='drawImage');if(['neolbi','jureong'].includes(species)){a.equal(draws.filter(x=>x.args[0]===scene.assets.rigBody).length,0);a.equal(draws.filter(x=>x.args[0]===scene.assets.rigPalm).length,0);}if(['bosong','jureong'].includes(species))a.ok(draws.some(x=>x.args[0]===scene.assets['species_'+species]));if(species==='bonbon'){a.ok(draws.some(x=>x.args[0]===scene.assets.ellisiiBody));a.ok(draws.some(x=>[scene.assets.ellisiiFronds,scene.assets.ellisiiFrondLeft].includes(x.args[0])),'fronds (one layer, or the two frond layers while grooming)');a.equal(draws.filter(x=>x.args[0]===scene.assets.rigPalm).length,0);a.equal(draws.filter(x=>x.args[0]===scene.assets.species_bonbon).length,0,'Ellisii uses the approved target art, not the old Bonbon atlas');}if(species==='superbum'){for(const k of ['body','crown','foot-left','foot-right'])a.ok(draws.some(x=>x.args[0]===scene.assets['superbum_dry_'+k]),k);/* 1.1.6: a gently swaying side leaf is drawn from a bent copy baked from its layer */for(const k of ['skirt-left','skirt-right'])a.ok(draws.some(x=>x.args[0]===scene.assets['superbum_dry_'+k])||draws.some(x=>x.args[0]&&typeof x.args[0].getContext==='function'),k);a.equal(draws.filter(x=>x.args[0]===scene.assets.rigPalm).length,0,'no arms');a.equal(draws.filter(x=>x.args[0]===scene.assets.rigBody).length,0);}if(species==='ridley'){a.equal(draws.filter(x=>x.args[0]===scene.assets.rigBody).length,1);a.equal(draws.filter(x=>x.args[0]===scene.assets.rigPalm).length,2);}}});

// A queued reservation must never paint the shelter source-paper over the pet.
test('shelter foreground does not paint outside, approaching or waiting characters',()=>{const {scene,s,calls}=sceneFixture(),p=s.individuals[0],f=s.shelters.facilities[0];scene.assets.garden={name:'garden'};for(const phase of ['moving','waitingOutside','outside','entering','exiting']){p.shelter={phase,facilityId:f.id};const n=calls.filter(x=>x.k==='drawImage').length;scene.shelterFront(p,require('../../app/src/main/assets/web/shelter.js').entry(f));a.equal(calls.filter(x=>x.k==='drawImage').length,n,phase);}p.shelter={phase:'restingInside',facilityId:f.id};const q=F.Shelter.seat(s,f,p);a.ok(q);scene.shelterFront(p,q);a.ok(calls.some(x=>x.k==='drawImage'));a.ok(calls.filter(x=>x.k==='clip').length>=2);});

test('the winter shelter mouth reveals ground snow while its recessed floor and roof keep their ink',async()=>{
 const {scene,sandbox}=sceneFixture(),{createCanvas,loadImage}=require('@napi-rs/canvas');
 sandbox.ForestEffects=require('../../app/src/main/assets/web/world-effects.js');
 const picture=await loadImage(__dirname+'/../../app/src/main/assets/web/assets/forest/seasons/shelter-art-winter.png');
 const tile=scene.shelterThresholdArt(picture,true);
 a.equal(scene.shelterThresholdArt(picture,true),tile,'shared cached art for repeated draws');
 const canvas=createCanvas(500,330),c=canvas.getContext('2d');
 const pixel=(x,y)=>Array.from(c.getImageData(x,y,1,1).data);
 const ground=(color,art)=>{
  c.fillStyle=color;c.fillRect(0,0,500,330);c.drawImage(art,0,0);
  return {lip:pixel(291,242),back:pixel(275,131),roof:pixel(242,76)};
 };
 const before=ground('#d2cabb',picture),dry=ground('#d2cabb',tile),snow=ground('#f5f7f6',tile);
 a.ok(dry.lip[2]+12<before.lip[2],'dry soil reads through the former white strip');
 a.ok(snow.lip[2]>=dry.lip[2]+30,'the same sprite reveals the live snow under the mouth');
 a.deepEqual(snow.back,dry.back);
 a.deepEqual(dry.back,before.back);
 a.deepEqual(dry.roof,before.roof);
});

test('lily motion uses every species rig through boarding, paddling, dew, shaking and landing',async()=>{
 const {createCanvas,loadImage}=require('@napi-rs/canvas');
 const {scene,s}=sceneFixture(),p=s.individuals[0];
 for(const [key,file] of Object.entries(require('../../app/src/main/assets/web/rig.js').files))
  scene.assets[key]=await loadImage(require('path').resolve(__dirname,'../../app/src/main/assets/web',file));
 const canvas=createCanvas(240,240);scene.ctx=canvas.getContext('2d');scene.w=240;scene.h=240;
 F.World.openLake(s);s.world.lake.boat={rider:p.id,start:100,duration:30};
 for(const species of ['ridley','bonbon','neolbi','bosong','jureong','duri','superbum']){
  p.species=species;
  for(const age of [.8,2,6,10.5,13.3,29.5]){
   s.worldTick=100+Math.floor(age);scene.tickAt=s.worldTick;scene.phase=100+age;
   const pose=scene.lilyRidePose(p);
   if(age===.8||age===29.5)a.ok(pose.hop>0);
   if(age===6)a.ok(pose.paddle>0);
   scene.ctx.clearRect(0,0,240,240);scene.pet(p,{x:.5,y:.6},'rest',scene.phase,false);
   a.ok(scene.ctx.getImageData(0,0,240,240).data.some((v,i)=>i%4===3&&v>200),species);
  }
 }
 s.settings.reducedMotion=true;a.equal(scene.lilyRidePose(p).hop,0);
 delete s.world.lake.boat.rider;p.species='duri';
 for(const kind of ['sniff','drink'])scene.pet(p,{x:.5,y:.6},kind,scene.phase,false);
});

test('the rock shelter uses padded high-resolution seasonal art without changing its world footprint',async()=>{
 const {createCanvas,loadImage}=require('@napi-rs/canvas');
 const {scene,calls}=sceneFixture();
 const path=require('node:path');
 const file=path.resolve(__dirname,'../../app/src/main/assets/web/assets/forest/seasons/rock-shelter-seasons.webp');
 const art=scene.assets.rockShelterSeasons=await loadImage(file);
 a.deepEqual([art.width,art.height],[2400,1520]);
 const width=art.width/2,height=art.height/2;
 const ctx=createCanvas(width,height).getContext('2d');
 const shelter={kind:'stone',x:.73,y:1.62,level:1};
 const t=F.Shelter.transform(shelter);
 const positions={spring:[0,0],summer:[width,0],autumn:[0,height],winter:[width,height]};
 for(const [id,[x,y]] of Object.entries(positions)){
  ctx.clearRect(0,0,width,height);
  ctx.drawImage(art,x,y,width,height,0,0,width,height);
  for(const edge of [[0,0,width,2],[0,height-2,width,2],[0,0,2,height],[width-2,0,2,height]]){
   const data=ctx.getImageData(...edge).data;
   a.ok(data.every((value,index)=>index%4!==3||value===0),id+' has a transparent border');
  }
  calls.length=0;
  scene.cal=()=>({id,blend:1});
  scene.shelterArt(shelter);
  const draws=calls.filter(call=>call.k==='drawImage');
  a.equal(draws.length,1);
  a.deepEqual(draws[0].args.slice(0,5),[art,x,y,width,height]);
  a.deepEqual(draws[0].args.slice(5),[t.x-22,t.y-11,264,380*t.sy]);
 }
 calls.length=0;
 scene.cal=()=>({id:'winter',prev:'autumn',blend:.5});
 scene.shelterArt({...shelter,flip:true,level:2});
 a.deepEqual(calls.filter(call=>call.k==='drawImage').map(call=>call.args.slice(1,3)),[[0,height],[width,height]]);
 a.ok(calls.some(call=>call.k==='scale'&&call.args[0]===-1));
 calls.length=0;
 scene.cal=()=>null;
 scene.shelterArt(shelter);
 a.deepEqual(calls.find(call=>call.k==='drawImage').args.slice(0,5),[art,width,0,width,height]);
});

test('each of the seven friends uses its own rear sprite on the south shelf',async()=>{
 const {loadImage}=require('@napi-rs/canvas'),path=require('node:path');
 const {scene,s,calls}=sceneFixture();
 const art=scene.assets.shelfBacks=await loadImage(path.resolve(__dirname,'../../app/src/main/assets/web/assets/forest/shelf-backs.webp'));
 a.deepEqual([art.width,art.height],[640,320]);
 for(const [slot,species] of ['ridley','bonbon','neolbi','bosong','jureong','duri','superbum'].entries()){
  calls.length=0;
  const p={...s.individuals[0],species};
  a.equal(scene.shelfBack(p,{x:2.63,y:1.43}),true);
  const draw=calls.find(call=>call.k==='drawImage');
  a.deepEqual(draw.args.slice(0,5),[art,slot%4*160,Math.floor(slot/4)*160,160,160]);
 }
});

test('Ellisii rear sizing follows the life stage and keeps the sitting anchor',async()=>{
 const {loadImage}=require('@napi-rs/canvas');
 const {scene,s,calls}=sceneFixture();
 scene.assets.shelfBacks=await loadImage(__dirname+'/../../app/src/main/assets/web/assets/forest/shelf-backs.webp');
 const seat={x:2.63,y:1.43},actor={...s.individuals[0],species:'bonbon'};
 const measurements=[];
 for(let stage=0;stage<4;stage++){
  calls.length=0;
  actor.visualStage=stage;
  a.equal(scene.shelfBack(actor,seat),true);
  const [,sx,sy,sw,sh,x,y,w,h]=calls.find(c=>c.k==='drawImage').args;
  a.deepEqual([sx,sy,sw,sh],[160,0,160,160]);
  a.ok(Math.abs(x+w/2-seat.x*scene.w)<1e-8);
  a.ok(Math.abs(y+h-seat.y*scene.h)<1e-8);
  measurements.push(h);
 }
 a.ok(measurements.every((h,i)=>i===0||h>measurements[i-1]));
 a.ok(measurements[3]>55&&measurements[3]<65,'adult has the calibrated shelf scale rather than the original 90px box');
});

test('Dico growth stages and Maria use their back sprites on the south shelf',async()=>{
 const {createCanvas,loadImage}=require('@napi-rs/canvas'),path=require('node:path');
 const {scene,s,calls}=sceneFixture();
 const art=scene.assets.shelfDicoMariaBacks=await loadImage(path.resolve(__dirname,'../../app/src/main/assets/web/assets/forest/shelf-backs-dico-maria.webp'));
 a.deepEqual([art.width,art.height],[480,160]);
 const canvas=createCanvas(160,160),c=canvas.getContext('2d');
 for(const [species,visualStage,sprite] of [['dico',1,1],['dico',3,0],['maria',3,2]]){
  calls.length=0;
  const p={...s.individuals[0],species,visualStage};
  a.equal(scene.shelfBack(p,{x:2.63,y:1.43}),true);
  a.deepEqual(calls.find(call=>call.k==='drawImage').args.slice(0,5),[art,sprite*160,0,160,160]);
  c.clearRect(0,0,160,160);
  c.drawImage(art,sprite*160,0,160,160,0,0,160,160);
  a.ok(c.getImageData(32,88,96,72).data.some((value,i)=>i%4===3&&value>200));
 }
});

test('stone shelf uses four seasonal tiles at a shared seat position and falls back to its base art',async()=>{
 const {loadImage}=require('@napi-rs/canvas'),path=require('node:path');
 const {scene,s,calls}=sceneFixture();
 F.World.openLake(s);
 s.started=true;s.worldTick=7199;F.step(s);F.Shelter.discoverSouth(s);
 const shelf=F.World.stoneShelf(s);
 a.ok(shelf);
 const file=path.resolve(__dirname,'../../app/src/main/assets/web/assets/forest/seasons/stone-shelf-seasons.webp');
 const atlas=scene.assets.stoneShelfSeasons=await loadImage(file);
 a.deepEqual([atlas.width,atlas.height],[1500,590]);
 const positions={spring:[0,0],summer:[750,0],autumn:[0,295],winter:[750,295]};
 let destination;
 for(const [id,[x,y]] of Object.entries(positions)){
  calls.length=0;scene.cal=()=>({id,blend:1});
  scene.drawStoneShelf(scene.ctx,s,360,576);
  const draws=calls.filter(call=>call.k==='drawImage');
  a.equal(draws.length,1);
  a.deepEqual(draws[0].args.slice(0,5),[atlas,x,y,750,295]);
  destination??=draws[0].args.slice(5);
  a.deepEqual(draws[0].args.slice(5),destination);
 }
 calls.length=0;scene.cal=()=>({id:'winter',prev:'autumn',blend:.4});
 scene.drawStoneShelf(scene.ctx,s,360,576);
 a.deepEqual(calls.filter(call=>call.k==='drawImage').map(call=>call.args.slice(1,3)),[[0,295],[750,295]]);
 const base=scene.assets.stoneShelf={name:'base'};
 calls.length=0;delete scene.assets.stoneShelfSeasons;
 scene.drawStoneShelf(scene.ctx,s,360,576);
 a.deepEqual(calls.find(call=>call.k==='drawImage').args,[base,...destination]);
});

test('the flipped shelf preview mirrors around its moved seat anchor',()=>{
 const {scene,s,calls}=sceneFixture();
 F.World.openLake(s);
 s.started=true;s.worldTick=7199;F.step(s);F.Shelter.discoverSouth(s);
 const before=F.World.stoneShelf(s),art=scene.assets.stoneShelf={name:'base'};
 scene.preview['stone-shelf']={x:before.x-.2,y:before.y+.04,flip:true};
 const {x,y}=scene.preview['stone-shelf'];
 scene.drawStoneShelf(scene.ctx,s,360,576);
 a.deepEqual(calls.find(call=>call.k==='translate').args,[2*x*360,0]);
 a.deepEqual(calls.find(call=>call.k==='scale').args,[-1,1]);
 const sx=180/570,sy=63/185;
 a.deepEqual(calls.find(call=>call.k==='drawImage').args,[art,x*360-105-90*sx,y*576-27-55*sy,750*sx,295*sy]);
 a.equal(F.World.stoneShelf(s),before);
});

test('legacy shelf tiles and fern roots leave transparent borders',async()=>{
 const {createCanvas,loadImage}=require('@napi-rs/canvas'),path=require('node:path');
 const root=path.resolve(__dirname,'../../app/src/main/assets/web/assets/forest');
 const shelf=await loadImage(path.join(root,'seasons/stone-shelf-seasons.webp'));
 const fallback=await loadImage(path.join(root,'stone-shelf.webp'));
 const canvas=createCanvas(750,295),c=canvas.getContext('2d');
 function checkEdge(x,y,w,h){
  const alpha=c.getImageData(x,y,w,h).data;
  for(let i=3;i<alpha.length;i+=4)a.equal(alpha[i],0,'an edge pixel still covers the world');
 }
 for(const [art,x,y] of [[shelf,0,0],[shelf,750,0],[shelf,0,295],[shelf,750,295],[fallback,0,0]]){
  c.clearRect(0,0,750,295);
  c.drawImage(art,x,y,750,295,0,0,750,295);
  for(const rect of [[0,0,750,1],[0,294,750,1],[0,0,1,295],[749,0,1,295]])checkEdge(...rect);
  a.ok(c.getImageData(372,113,1,1).data[3]>=200,'the seat retains its painted weight');
  a.ok(c.getImageData(140,185,1,1).data[3]>220,'the support stone stays opaque');
 }
 for(const name of ['ferns/fern-5.png',...['spring','autumn','winter'].map(season=>'seasons/fern-5-'+season+'.png')]){
  const fern=await loadImage(path.join(root,name));
  c.clearRect(0,0,750,295);c.drawImage(fern,0,0);
  checkEdge(0,fern.height-1,fern.width,1);
  a.ok(c.getImageData(0,fern.height-23,fern.width,1).data.some((v,i)=>i%4===3&&v>128),name);
 }
});

test('the cherry cocoon sits over the body and feet, under front foliage layers',()=>{
 const {scene,s,calls}=sceneFixture(),p=s.individuals[0];
 const Rig=require('../../app/src/main/assets/web/rig');
 for(const key of Object.keys(Rig.files))scene.assets[key]={name:key,width:1280,height:1280};
 Object.assign(p,{visualStage:3,B:50,nutrition:50});
 const moss=scene.assets.cherrySphagnum={name:'cocoon'};
 const species=[
  ['ridley','rigBody','rigLeaves'],
  ['bonbon','ellisiiBody','ellisiiFronds','ellisiiLeaf'],
  ['bosong','species_bosong','species_bosong'],
  ['duri','willinckiiBody','willinckiiFronds','willinckiiCurl'],
  ['jureong','species_jureong','species_jureong'],
  ['neolbi','neolbiBody','neolbiFront'],
  ['superbum','superbum_dry_body','superbum_dry_skirt-left','superbum_dry_crown']
 ];
 for(const [id,body,...leaves] of species){
  p.species=id;
  calls.length=0;
  scene.pet(p,{x:.5,y:.5},'rest',2,false);
  a.equal(calls.some(c=>c.k==='drawImage'&&c.args[0]===moss),false,id);
  calls.length=0;
  scene.pet(p,{x:.5,y:.5},'rest',2,false,false,1);
  const layers=calls.filter(c=>c.k==='drawImage').map(c=>c.args[0]?.name);
  const cover=layers.indexOf('cocoon');
  a.equal(layers.filter(n=>n==='cocoon').length,1,id);
  a.ok(layers.indexOf(body)>=0&&layers.indexOf(body)<cover,id+' body');
  for(const leaf of leaves)a.ok(layers.lastIndexOf(leaf)>cover,id+' '+leaf);
 }
});

test('only young Dico mirrors the left-facing base rig while walking right',async()=>{
 const {loadImage}=require('@napi-rs/canvas'),path=require('node:path');
 const {scene,s,calls}=sceneFixture(),R=require('../../app/src/main/assets/web/rig.js');
 const web=path.resolve(__dirname,'../../app/src/main/assets/web');
 for(const key of ['dico','dicoYoung'])scene.assets[key]=await loadImage(path.join(web,R.files[key]));
 s.settings.reducedMotion=true;
 const p=s.individuals[0];Object.assign(p,{species:'dico',B:55,energy:65,nutrition:55});
 for(const stage of [0,1,2,3]){
  p.visualStage=stage;
  const layers=[];
  for(const [kind,direction,swimming] of [['walk',-1,false],['walk',1,false],['walk',0,false],['idle',1,false],['rest',1,false],['walk',1,true]]){
   calls.length=0;scene.facing={[p.id]:direction};
   scene.pet(p,{x:.5,y:.5},kind,.2,false,false,0,swimming);
   const mirrored=calls.filter(q=>q.k==='scale'&&q.args[0]===-1&&q.args[1]===1);
   a.equal(mirrored.length,stage<2&&kind==='walk'&&direction===1&&!swimming?1:0,JSON.stringify({stage,kind,direction,swimming}));
   if(kind==='walk'&&direction!==0&&!swimming)layers.push(calls.filter(q=>['drawImage','moveTo','lineTo'].includes(q.k)));
  }
  a.deepEqual(layers[0],layers[1],'both directions use the same face, feet and body');
 }
});

test('Madi mirrors the left-facing art for rightward walks, keeps facing at rest and reaches toward the recipient',()=>{
 const {scene,s,calls}=sceneFixture(),M=require('../../app/src/main/assets/web/madi-rig');
 for(const key of Object.keys(M.files))scene.assets[key]={name:key};
 const p=s.individuals[0];
 Object.assign(p,{species:'madi',B:55,energy:65,nutrition:55});
 for(const facing of [-1,1]){
  scene.facing={[p.id]:facing};
  for(const kind of ['walk','idle','rest']){
   calls.length=0;
   scene.pet(p,{x:.5,y:.5},kind,1,false);
   a.equal(calls.find(q=>q.k==='scale'&&Math.abs(q.args[0])===1&&q.args[1]===1).args[0],-facing,kind+' '+facing);
  }
 }
 calls.length=0;
 scene.facing[p.id]=1;
 p.skill={k:'climate',phase:'do',mode:'warmth',at:s.worldTick-1};
 scene.pet(p,{x:.5,y:.5},'warmth',1,false);
 const arm=calls.findIndex(q=>q.k==='drawImage'&&q.args[0]===scene.assets.madiArm);
 a.ok(arm>0);
 const sign=[1];
 for(const q of calls.slice(0,arm)){
  if(q.k==='save')sign.push(sign.at(-1));
  if(q.k==='restore')sign.pop();
  if(q.k==='scale')sign[sign.length-1]*=Math.sign(q.args[0]);
 }
 a.equal(sign.at(-1),1,'the arm points right when the face points right');
});

test('leaving a copied crevice clears its own stone before following a sideways path',()=>{
 const {scene,s}=sceneFixture(),p=s.individuals[0];
 const copy={...F.Objects.patch(s,'crevice'),id:'crevice-2',x:.8,y:.59};
 s.patches.push(copy);
 const ground={x:.803,y:.62},destination={x:.736,y:.617};
 const rest={...ground,object:copy.id,kind:'rest',arrived:true};
 const approach={x:ground.x,y:ground.y+.025};
 Object.assign(p,ground,{objectTask:rest,motion:{tick:s.worldTick,kind:'rest',distance:F.Space.distance(approach,ground),
  duration:.7,path:[approach,ground]}});
 const arriving=scene.friendPlacement(s,p,.4);
 a.equal(arriving.nook,null);
 a.equal(arriving.pose,'slow');
 a.ok(arriving.pos.y>ground.y);
 delete p.motion;
 for(let i=0;i<=20;i++){
  scene.phase=i/10;
  scene.friendPlacement(s,p,1);
 }
 const seated=scene.friendPlacement(s,p,1);
 a.equal(seated.nook,copy.id);
 a.ok(seated.pos.y<copy.y&&seated.pos.y<ground.y,'the feet settle behind the small stone');
 p.visualStage=2;
 a.deepEqual(scene.friendPlacement(s,p,1).pos,seated.pos,'growth does not move a friend out of its seat');
 delete p.objectTask;
 s.worldTick++;
 Object.assign(p,destination,{motion:{tick:s.worldTick,kind:'walk',distance:F.Space.distance(ground,destination),
  duration:1,path:[ground,destination]}});
 const start=scene.friendPlacement(s,p,0);
 const leaving=scene.friendPlacement(s,p,.2);
 a.deepEqual(start.pos,seated.pos);
 a.equal(leaving.nook,copy.id);
 a.equal(leaving.pose,'slow');
 a.equal(leaving.routeFraction,0);
 a.ok(leaving.pos.y>start.pos.y&&leaving.pos.y<ground.y);
 const walking=scene.friendPlacement(s,p,.85);
 a.equal(walking.nook,null);
 a.ok(walking.pos.x<ground.x&&walking.pos.x>destination.x);
 const end=scene.friendPlacement(s,p,1);
 a.ok(F.Space.distance(end.pos,destination)<1e-9);
});

test('only the small stone masks a friend resting between the rocks',()=>{
 const {scene}=sceneFixture(),{createCanvas}=require('@napi-rs/canvas');
 const c=createCanvas(512,512).getContext('2d');
 scene.ctx=c;scene.creviceGeom=()=>(x,y)=>({x,y});
 scene.nookClip('crevice',1);c.fillRect(0,0,512,512);c.restore();
 const alpha=(x,y)=>c.getImageData(x,y,1,1).data[3];
 a.equal(alpha(160,288),255,'the large stone stays behind the friend');
 a.equal(alpha(240,210),255,'the crown keeps its full silhouette');
 a.equal(alpha(350,293),0,'the small stone covers the overlapping side');
 a.equal(alpha(320,400),255,'the mask ends at the small stone’s base');
});

test('the crevice exit yields to reduced motion and layout edits',()=>{
 for(const interrupted of ['reduced','layout','carry']){
  const {scene,s}=sceneFixture(),p=s.individuals[0];
  const z=F.Objects.patch(s,'crevice'),ground={x:z.x+.003,y:z.y+.03};
  Object.assign(p,ground,{objectTask:{...ground,object:z.id,kind:'rest',arrived:true}});
  for(let i=0;i<=20;i++){
   scene.phase=i/10;
   scene.friendPlacement(s,p,1);
  }
  const seated=scene.friendPlacement(s,p,1);
  a.equal(seated.nook,z.id);
  delete p.objectTask;
  s.worldTick++;
  if(interrupted==='reduced')s.settings.reducedMotion=true;
  if(interrupted==='layout'){z.x+=.3;s.layoutRevision++;}
  if(interrupted==='carry')scene.carry={id:p.id,mode:'drag'};
  const out=scene.friendPlacement(s,p,0);
  a.equal(out.nook,null,interrupted);
  a.equal(F.Space.distance(out.pos,ground),0,interrupted);
 }
});

test('footpath fern roots keep their position and only close steps bend the fronds',()=>{
 const {scene,s,calls}=sceneFixture(),p=s.individuals[0],first={x:.50,y:.716},last={x:.566,y:.716};
 s.worldTick=20;s.weather.wind=0;
 scene.phase=0;scene.tickAt=0;
 for(let i=2;i<=4;i++)scene.assets['fern'+i]={width:100,height:100};
 p.motion={kind:'walk',tick:20,path:[first,last],distance:.066,duration:1};
 const view={x0:.50,y0:.69,x1:.57,y1:.73};
 const transforms=()=>{
  calls.length=0;scene.drawFootpathGrass(scene.ctx,s,view);
  let at;
  return calls.flatMap(({k,args})=>{if(k==='translate')at=args;if(k==='transform')return [{at,values:args}];return [];});
 };
 const before=transforms();
 const state=JSON.stringify(s);
 scene.phase=.86;
 const during=transforms();
 const at=({at})=>Math.abs(at[0]-.55*scene.w)<1e-8&&Math.abs(at[1]-.716*scene.h)<1e-8;
 a.ok(during.find(at).values[2]<-.3);
 a.ok(during.find(at).values[3]<.88);
 for(const item of during.filter(row=>!at(row)))a.equal(item.values[2],-0);
 a.deepEqual(during.map(row=>row.at),before.map(row=>row.at));
 p.motion={kind:'idle',tick:21,path:[last],distance:0};s.worldTick++;scene.tickAt=1;scene.phase=1.1;
 a.ok(transforms().find(at).values[2]<-.1,'the frond does not snap upright on the next tick');
 scene.phase=1.94;
 a.equal(transforms().find(at).values[2],-0);
 s.settings.reducedMotion=true;
 scene.phase=.86;scene.tickAt=0;s.worldTick=20;p.motion={kind:'walk',tick:20,path:[first,last],distance:.066,duration:1};
 a.equal(transforms().find(at).values[2],-0);
 s.settings.reducedMotion=false;
 a.equal(JSON.stringify(s),state,'drawing the plant has no effect on the saved model');
});

test('a walking foot slides one loose leaf, then leaves it visually settled without changing the save',()=>{
 const {scene,s}=sceneFixture(),p=s.individuals[0];
 const [brushed,beside]=s.objects.litter.leaves;
 Object.assign(s,{mode:'game',worldTick:20});
 Object.assign(brushed,{x:.49,y:.60});Object.assign(beside,{x:.49,y:.66});
 const start={x:.42,y:.60},stop={x:.60,y:.60};
 p.motion={kind:'walk',tick:20,path:[start,stop],distance:.18,duration:1};
 scene.tickAt=0;
 const painted=new Map(),frame=phase=>{scene.phase=phase;scene.drawFallen();return painted.get(brushed.id);};
 scene.drawFallenLeaf=(x,y,rot,_size,id)=>painted.set(id,{x,y,rot});
 const saved=JSON.stringify(s);
 const before=frame(.2),other=painted.get(beside.id);
 const moving=frame(.58),settled=frame(.91);
 a.ok(Math.abs(moving.y-before.y)>1);
 a.ok(Math.abs(settled.y-before.y)>Math.abs(moving.y-before.y));
 a.ok(Math.abs(settled.y-before.y)<8);
 a.deepEqual(painted.get(beside.id),other);
 a.equal(JSON.stringify(s),saved);
 s.worldTick++;scene.tickAt=1;p.motion={kind:'idle',tick:21,path:[stop],distance:0};
 a.deepEqual(frame(1.2),settled);
 Object.assign(brushed,{x:.47,moved:21});
 a.equal(frame(1.3).x,.47*scene.w,'a real wind relocation takes priority over any footprint');
 s.settings.reducedMotion=true;
 a.deepEqual(frame(1.4),{x:brushed.x*scene.w,y:brushed.y*scene.h,rot:brushed.rot});
});

test('a foot brushes one visible leaf at the pile edge and the soil and other pile stay still',()=>{
 const {scene,s}=sceneFixture(),p=s.individuals[0],painted=[],soil=[];
 Object.assign(s,{mode:'game',worldTick:20});
 s.objects.litter.leaves=[];
 for(const q of [{x:.53,y:.586},{x:.53,y:.70}]){
  for(let i=0;i<8;i++)F.Litter.land(s,F.Litter.sectorOf(q),q);
 }
 s.objects.litter.piles[0].U=.4;
 scene.cal=()=>({id:'autumn',prev:'summer',blend:1});
 scene.drawFallenLeaf=(x,y,rot,_size,art)=>painted.push({x,y,rot,art});
 scene.compostStain=(...args)=>soil.push(args);
 const frame=(phase,footfalls=true)=>{
  painted.length=soil.length=0;scene.phase=phase;scene.drawFallen(footfalls);
  return {paint:[...painted],soil:[...soil]};
 };
 const walk=(tick,x,y,to)=>{
  s.worldTick=tick;p.motion={kind:'walk',tick,path:[{x,y},{x:to,y}],distance:to-x,duration:1};
 };
 walk(20,.42,.60,.64);
 scene.tickAt=0;
 const save=JSON.stringify(s),before=frame(.1),after=frame(1.12);
 const changed=after.paint.filter((leaf,i)=>leaf.x!==before.paint[i].x||leaf.y!==before.paint[i].y);
 a.deepEqual(changed.map(l=>l.art),[6]);
 a.deepEqual(after.soil,before.soil);
 a.deepEqual(frame(.95,false),before);
 a.equal(JSON.stringify(s),save);
 walk(22,.567,.58,.60);
 scene.tickAt=2;
 const second=frame(2.99);
 a.deepEqual(second.paint.filter((leaf,i)=>leaf.x!==after.paint[i].x||leaf.y!==after.paint[i].y).map(l=>l.art),[8]);
 s.settings.reducedMotion=true;
 a.deepEqual(frame(3),before);
});

test('a leaf brush emits a single short sound from the first live, visible sliding frame',()=>{
 const {scene}=sceneFixture(),marks=[],view={x0:0,x1:1,y0:0,y1:1};
 scene.cal=()=>({id:'summer',prev:'spring',blend:1});
 scene.drawFallenLeaf=()=>{};
 scene.paused=false;
 scene.onMarker=(id,cue,emitter,options)=>marks.push([id,cue,emitter,{...options}]);
 const hit={key:'pile:1:5',actor:'ridley-1',start:4,tick:20,dx:.011,dy:.01,rot:.1};
 const frame=(phase,result=hit,area=view)=>{
  scene.phase=phase;
  scene.drawBrushedLeaf(.5*scene.w,.6*scene.h,0,40,6,1,result,area);
 };
 frame(3.99);frame(4);
 a.deepEqual(marks,[]);
 frame(4.08);frame(4.10);frame(4.7);
 a.deepEqual(marks,[['leaf-brush:ridley-1:20:pile:1:5','groom','ridley-1',{level:.32,duration:.43}]]);
 const offscreen={...hit,key:2,heard:false};
 frame(4.03,offscreen,{...view,x1:.3});frame(4.08,offscreen);
 scene.silentTick=20;
 frame(4.03,{...hit,key:3,heard:false});
 a.equal(marks.length,1,'panning back and replaying a saved tick do not add sound');
});

test('a resting friend tracks the same drawn medaka, then drops the gaze without leaving the bank',()=>{
 const {scene,s}=sceneFixture(),p=s.individuals[0],position={x:2.25,y:.0954},w=scene.w,h=scene.h;
 F.World.openLake(s);
 const school={id:'medaka1',kind:'medaka',x:2.205,y:.18367,tx:2.31,ty:.18367,born:10};
 s.world.lake.life=[school];
 p.stroll={...position,arrivedAt:18,view:true};
 scene.assets.life_medaka={name:'medaka',width:120,height:20};
 const frame=(phase,occupied=false)=>{
  scene.phase=phase;scene.shoreFish=[];
  scene.drawLakeLife(scene.ctx,w,h,{x0:2.1,y0:0,x1:2.5,y1:.3});
  return scene.fishGlance(p,position,true,occupied);
 };
 a.equal(frame(0),null);
 a.equal(scene.shoreFish.length,5);
 a.equal(frame(.7)?.side,-1);
 const {school:watched,index}=scene.fishLooks.get(p.id);
 school.x=2.295;
 frame(1.2);
 a.equal(frame(1.8)?.side,1);
 a.equal(scene.fishLooks.get(p.id).school,watched);
 a.equal(scene.fishLooks.get(p.id).index,index);
 const saved=JSON.stringify(s);
 a.equal(frame(2.21,true),null,'an established gesture takes priority');
 a.equal(frame(2.24),null);
 a.equal(frame(3.1),null,'one glance per shore stop');
 a.equal(JSON.stringify(s),saved);
});

test('a quiet winter walk presses two consecutive foreign prints and returns to the original stride',()=>{
 const {scene,s}=sceneFixture(),p=s.individuals[0],friend={...p,id:'previous-walker'};
 s.worldTick=11038;
 scene.phase=20;scene.resetSnowTrail(s,true);
 const from={x:.40,y:.618},to={x:.464,y:.618};
 p.motion={kind:'walk',tick:s.worldTick,path:[from,to],distance:.064,duration:1};
 const first={x:.416,y:.612},second={x:.448,y:.612};
 scene.footprint('first',first,friend,22070);
 scene.footprint('second',second,friend,22071);
 const snapshot=JSON.stringify(s);
 scene.winterTread(s,p,from,0,true);
 const contact=scene.winterTread(s,p,{x:first.x,y:from.y},.25,true);
 a.ok(F.Space.distance(contact.pos,first)<1e-10);
 a.equal(scene._prints[0].pressed,20);
 const middle={x:.432,y:.618};
 a.ok(F.Space.distance(scene.winterTread(s,p,middle,.5,true).pos,middle)<1e-10);
 scene.phase=20.5;
 a.ok(F.Space.distance(scene.winterTread(s,p,{x:second.x,y:from.y},.75,true).pos,second)<1e-10);
 a.equal(scene._prints[1].pressed,20.5);
 a.equal(scene._prints.length,2,'the matched feet reuse the original impressions');
 a.ok(F.Space.distance(scene.winterTread(s,p,to,1,true).pos,to)<1e-10);
 a.equal(JSON.stringify(s),snapshot,'the drawing never changes the real route or friends');
 s.layoutRevision++;
 scene.resetSnowTrail(s,true);
 a.equal(scene._prints.length,0);
});

test('both real snow contacts record the matching walk and enable replay without live trail state',()=>{
 const {scene,s,calls}=sceneFixture(),p=s.individuals[0],friend={...p,id:'previous-walker',x:.57,y:.612};
 const Moments=require('../../app/src/main/assets/web/moments'),recorder=Moments.create();
 const cues=[];
 s.started=true;s.worldTick=11038;s.individuals.push(friend);
 const [from,to]=[{x:.40,y:.618},{x:.464,y:.618}];
 p.motion={kind:'walk',tick:s.worldTick,path:[from,to],distance:.064,duration:1};
 scene.phase=20;scene.resetSnowTrail(s,true);
 scene.onSnowTrail=hit=>{cues.push(hit);recorder.snowTrail(s,hit);};
 scene.footprint('left',{x:.416,y:.612},friend,22070);
 scene.footprint('right',{x:.448,y:.612},friend,22071);
 scene.winterTread(s,p,from,0,true);
 scene.winterTread(s,p,{x:.416,y:.618},.25,true);
 a.equal(cues.length,0,'one step does not request a trail replay');
 scene.winterTread(s,p,{x:.448,y:.618},.75,true);
 scene.winterTread(s,p,to,1,true);
 a.equal(cues.length,1,'both contacts emit a single cue');
 const firstTick=s.worldTick;
 let next=s;
 for(let i=0;i<3;i++){
  next=F.step(F.copyForTick(next));
  recorder.sample(next,null,null,true);
 }
 const [clip]=recorder.list(next);
 a.equal(clip.kind,'snow-trail');
 a.equal(clip.tick,firstTick);
 a.equal(clip.frames.length,4);
 a.equal(clip.snowTrail.leader,friend.id);
 const player=Moments.player(clip,false);
 scene.inspector=player;scene._prints=[];
 player.update(.75);
 const pose=scene.snowTreadPose(player.state.individuals[0],{x:.448,y:.618},.75,clip.snowTrail.contacts,clip.snowTrail.marks,1);
 a.ok(F.Space.distance(pose.pos,clip.snowTrail.marks[1])<1e-10);
 calls.length=0;scene.drawPrints(scene.ctx,scene.w,scene.h);
 a.ok(calls.filter(c=>c.k==='ellipse').length>=2);
 a.deepEqual(scene._prints,[]);
});

test('Beichi lifts its gaze only for an actual nearby sip at its own dug puddle',()=>{
 const {scene,s}=sceneFixture(),maker=s.individuals[0];
 Object.assign(maker,{species:'bosong',x:.70,y:.54});
 const guest={...maker,id:'drinker',species:'ridley',x:.64,y:.495,
  motion:{kind:'drink',water:1/6,tick:312,distance:0},stroll:{puddle:'pd:1',arrivedAt:311}};
 s.worldTick=312;s.individuals.push(guest);
 s.skills={puddles:[{id:'pd:1',by:maker.id,x:.64,y:.495,W:4}]};
 const before=JSON.stringify(s);
 const look=scene.puddleGuestLook(s,maker,maker,312.45);
 a.equal(look.kind,'puddle-guest');a.equal(look.side,-1);a.ok(look.amount>.5);
 a.equal(JSON.stringify(s),before);
 s.skills.puddles[0].by='another-friend';
 a.equal(scene.puddleGuestLook(s,maker,maker,312.45),null);
 s.skills.puddles[0].by=maker.id;guest.motion.water=0;
 a.equal(scene.puddleGuestLook(s,maker,maker,312.45),null);
});

test('backwards, disconnected and own snowprints are not a followable trail',()=>{
 const {scene,s}=sceneFixture(),p=s.individuals[0],friend={...p,id:'previous-walker'};
 s.worldTick=11038;scene.phase=20;
 const a0={x:.416,y:.612},a1={x:.448,y:.612};
 for(const [owner,marks,step] of [[p,[a0,a1],1],[friend,[a1,a0],1],[friend,[a0,a1],2]]){
  scene._prints=[];
  scene.footprint('first:'+owner.id+':'+step+':'+marks[0].x,marks[0],owner,22070);
  scene.footprint('second:'+owner.id+':'+step+':'+marks[0].x,marks[1],owner,22070+step);
  a.equal(scene.findSnowTrail(s,p,[a0,a1]),null);
 }
});

test('new snow buries impressions by accumulated snowfall while the same prints remain usable for a trail',()=>{
 const {scene,s}=sceneFixture(),p=s.individuals[0],friend={...p,id:'leader'};
 const contacts=[{x:.416,y:.612},{x:.448,y:.612}];
 s.worldTick=11038;
 const inspect=(intensity)=>{
  Object.assign(s.weather,{kind:intensity?'snow':'sun',intensity,transition:0});
  scene.phase=0;scene.resetSnowTrail(s,false);scene.resetSnowTrail(s,true);
  contacts.forEach((pos,i)=>scene.footprint('mark:'+i,pos,friend,22070+i));
  for(let n=1;n<=100;n++){
   scene.phase=n/10;scene.resetSnowTrail(s,true);
   if(n===80)a.equal(scene.findSnowTrail(s,p,contacts)?.length,2);
  }
  const marks=[],c={globalAlpha:1,save(){this.savedAlpha=this.globalAlpha;},restore(){this.globalAlpha=this.savedAlpha;},
   beginPath(){},fill(){},ellipse(_x,_y,w){marks.push([this.globalAlpha,w]);}};
  scene.drawPrints(c,scene.w,scene.h);
  const faded=marks[0];
  Object.assign(s.weather,{kind:'sun',intensity:0});scene.resetSnowTrail(s,true);
  marks.length=0;scene.drawPrints(c,scene.w,scene.h);
  a.deepEqual(marks[0],faded,'once filled, marks do not reappear when the sky clears');
  return faded;
 };
 const clear=inspect(0),weak=inspect(35),heavy=inspect(100);
 a.ok(clear[0]>weak[0]&&weak[0]>heavy[0]);
 a.ok(clear[1]>weak[1]&&weak[1]>heavy[1]);
});

test('ice skating pushes at the opening of each leg and brakes during the actual arrival tick',()=>{
 const {scene,s}=sceneFixture(),p=s.individuals[0];
 s.worldTick=12024;F.World.openLake(s);
 const start={x:2.0,y:.55},end={x:2.05,y:.55};
 p.stroll={ice:true,gliding:true,glideLeg:1,deadline:s.worldTick+F.Objects.STROLL.deadline};
 p.motion={kind:'walk',tick:s.worldTick,path:[start,end],distance:.05,duration:1};
 const before=JSON.stringify(s),push=scene.iceGlidePose(s,p,start,.28);
 a.ok(push.push>.9&&push.brake===0&&push.side===1);
 a.equal(JSON.stringify(s),before);
 p.motion.tick=++s.worldTick;
 const glide=scene.iceGlidePose(s,p,start,.4);
 a.equal(glide.push,0);a.equal(glide.brake,0);
 p.stroll.arrivedAt=s.worldTick;p.motion.duration=.06;
 const brake=scene.iceGlidePose(s,p,end,.13);
 a.ok(brake.brake>.8&&brake.push===0,'braking remains visible after the short movement finishes');
 const settled=scene.iceGlidePose(s,p,end,.8);
 a.ok(settled&&settled.glide===0&&settled.brake===0&&settled.push===0,'rest of the arrival tick keeps the feet idle');
 a.equal(scene.iceGlidePose(s,p,{x:.5,y:.5},.13),null);
 s.settings.reducedMotion=true;
 a.equal(scene.iceGlidePose(s,p,end,.13),null);
});

test('grooming makes snow fall at the audio cue only after real snow leaves the friend',()=>{
 const {scene,s}=sceneFixture(),p=s.individuals[0],patch=s.patches.find(q=>q.id==='moss');
 Object.assign(p,{x:patch.x,y:patch.y,action:'groom',snowWater:1});
 s.worldTick=11040;s.climate.T=20;
 patch.snowWater=12*patch.exposure;
 F.Environment.water(s,patch,0);
 a.equal(p.snowWater,1);
 a.notEqual(p.snowShedTick,s.worldTick,'a full snow patch does not accept snow or emit a cue');
 patch.snowWater=0;
 F.Environment.water(s,patch,0);
 a.equal(p.snowShedTick,s.worldTick);
 a.ok(p.snowWater<1&&patch.snowWater>0);
 a.ok(Math.abs(p.snowWater+patch.snowWater-1)<1e-9);
 const dots=[],c={globalAlpha:1,save(){},restore(){},beginPath(){},fill(){},moveTo(){},quadraticCurveTo(){},closePath(){},ellipse(...args){dots.push(args);}};
 scene.ctx=c;
 const render=fraction=>{dots.length=0;scene.shakeSnow(s,p,p,fraction);return dots.slice();};
 const before=JSON.stringify(s);
 a.deepEqual(render(.499),[]);
 const leaf=render(.50),air=render(.72),dust=render(.86);
 a.ok(leaf.length>0&&air[0][1]>leaf[0][1],'release starts at the leaf and falls');
 a.ok(dust.some(d=>Math.abs(d[1]-p.y*scene.h)<3),'snow scatters near the feet');
 a.deepEqual(render(1),[]);
 a.equal(JSON.stringify(s),before);
 s.settings.reducedMotion=true;
 a.deepEqual(render(.5),render(.9),'reduced motion only shows stationary snow at the feet');
 s.worldTick++;
 a.deepEqual(render(.6),[]);
});

test('a nearby ice walker pauses briefly for an ordinary slip and keeps the motion endpoints',()=>{
 const {scene,s}=sceneFixture(),actor=s.individuals[0],watcher={...actor,id:'ice-observer',species:'bonbon'};
 F.World.openLake(s);s.worldTick=12020;s.environment.climate='C03';
 s.individuals.push(watcher);
 for(const [p,x,y] of [[actor,1.86,.59],[watcher,2.01,.57]]){
  Object.assign(p,{x:x+.05,y,action:'wander',motion:{kind:'walk',tick:s.worldTick,distance:.05,duration:.9,path:[{x,y},{x:x+.05,y}]}});
 }
 for(let frame=0;frame<800;frame++){
  scene.phase=frame/100;
  const age=scene.iceSlipAge(s,actor,actor,scene.phase);
  if(age!==null&&age<=.55&&scene.iceSlipAge(s,watcher,watcher,scene.phase)===null&&
     scene.iceSlipAge(s,watcher,watcher,scene.phase+1.05)===null)break;
 }
 const view={x0:1.5,y0:.3,x1:2.6,y1:.9};
 const snapshot=JSON.stringify(s);
 const places=new Map(s.individuals.map(p=>[p.id,scene.motionPlacement(s,p,.2)]));
 const cue=scene.iceWatch(s,[watcher,actor],places,view,.2);
 a.equal(cue?.observer,watcher.id);a.equal(cue?.actor,actor.id);
 a.equal(cue.side,-1);
 const at=fraction=>scene.motionPlacement(s,watcher,scene.iceWatchFraction(cue,s.worldTick,fraction)).pos;
 a.deepEqual(at(.2),at(.3),'the observer is planted for the look');
 a.ok(at(.65).x>at(.3).x);
 a.deepEqual(at(.9),scene.motionPlacement(s,watcher,.9).pos);
 a.equal(scene.iceWatchFraction(cue,s.worldTick+1,.5),.5);
 a.equal(JSON.stringify(s),snapshot);
 watcher.drinkCycle=true;
 scene.phase+=.25;
 a.equal(scene.iceWatch(s,[actor,watcher],places,view,.45),null);
 watcher.drinkCycle=false;
 actor.stroll={ice:true,gliding:true};
 scene.iceWitnessAfter=0;
 a.equal(scene.iceWatch(s,[actor,watcher],places,view,.45),null);
});

test('a single remaining spring snow pocket stays on land after the season blend',()=>{
 const {scene,s,sandbox,calls}=sceneFixture();
 const effects=require('../../app/src/main/assets/web/world-effects.js');
 sandbox.ForestEffects=effects;
 sandbox.ForestSeasonArt=require('../../app/src/main/assets/web/season-art.js');
 scene.cal=()=>F.Environment.calendar(s);
 F.World.openLake(s);
 s.environment.calendar.start=0;
 s.worldTick=14521;
 const pocket=s.patches.find(p=>p.id==='shelter');
 pocket.snowWater=pocket.exposure*12*.65;
 const oldSave=JSON.stringify(s);
 scene.seasonProps(scene.ctx,360,576);
 a.ok(scene.groundSnowLayer.art);
 a.ok(effects.groundSnowAt(scene.groundSnowLayer,pocket)>.30);
 a.ok(calls.some(q=>q.k==='clip'&&q.args[0]==='evenodd'),'open water is cut out of the snow layer');
 a.equal(JSON.stringify(s),oldSave);
});

test('snow covers painted earth and leaves but does not hide raised walkable grove decorations',()=>{
 const {scene,s,calls,sandbox}=sceneFixture(),D=F.BambooDecor;
 const {createCanvas}=require('@napi-rs/canvas');
 sandbox.ForestEffects={canvas:createCanvas};
 s.sunlight.balance=400;s.world.bambooTrailFound=true;F.unlockArea(s,'lower');
 const buried=['straight-path','curved-path','fallen-leaves'];
 const raised=['slab-path','pebble-path','twig-pile'];
 const kinds=[...buried,...raised,'fence'];
 const id=kind=>'bamboo-decor-'+kind+'-1';
 D.state(s).items=kinds.map((kind,i)=>({id:id(kind),x:1.05+i*.12,y:-1,flip:false}));
 scene.assets.bambooDecor={name:'grove decorations'};
 scene.assets.bambooPebbles={name:'stepping stones'};
 const pathCount=[],drawGroundPaths=scene.drawGroundPaths.bind(scene);
 scene.drawGroundPaths=(c,w,h,region,paths)=>{
  pathCount.push(paths.length);
  drawGroundPaths(c,w,h,region,paths);
 };
 scene.editing=true;
 const picks=[];
 scene.rememberPick=(_,type,id)=>picks.push([type,id]);
 scene.rememberSprite=scene.rememberPick;
 for(const method of ['drawFloor','drawOuterLand','drawBambooTerrain','drawWindMeadowGround','drawMeadowPuddles',
  'drawSouthScrollPreview','drawMeadowPlants','drawBambooUnderstory','drawBambooGrove','drawBambooSpring','drawBambooBenches','drawThawGround'])
  scene[method]=()=>{};
 scene.seasonProps=()=>calls.push({k:'snow'});
 const layers=[],before=JSON.stringify(s);
 scene.drawLandscape(scene.ctx,360,576,s,[],{id:'winter'},undefined,null,[],[],layers);
 const order=()=>calls.filter(q=>q.k==='snow'||q.k==='drawImage').map(q=>{
  if(q.k==='snow')return 'snow';
  if(q.args[0]===scene.groundPathLayers.lower.image)return 'paths';
  if(q.args[0]===scene.assets.bambooPebbles)return 'pebble-path';
  return kinds.find(kind=>D.spec(id(kind)).frame[0]===q.args[1]&&D.spec(id(kind)).frame[1]===q.args[2]);
 });
 a.deepEqual(pathCount,[2],'both dirt pieces are painted on the shared layer');
 const groundOrder=['paths','fallen-leaves','snow',...raised];
 a.deepEqual(order(),groundOrder);
 a.equal(layers.length,1,'upright decorations stay in the regular depth-sorted pass');
 layers[0].paintMeadow();
 a.deepEqual(order(),[...groundOrder,'fence']);
 a.deepEqual(picks,kinds.map(kind=>['patch',id(kind)]));
 scene.editing=false;scene.drawingPicks=[];picks.length=0;
 const worldLayers=[];
 scene.drawLandscape(scene.ctx,360,576,s,[],{id:'winter'},undefined,null,[],[],worldLayers);
 worldLayers.forEach(layer=>layer.paintMeadow());
 a.deepEqual(picks,kinds.map(kind=>['patch',id(kind)]),'normal world keeps the same path, fence and prop targets');
 for(const kind of [...buried,...raised])a.equal(D.footprint({id:id(kind),x:1.5,y:-1}),null);
 a.equal(JSON.stringify(s),before);
});

test('spring sprouts stay on open soil beside moved and copied objects and use leafy art',()=>{
 const {scene,s,sandbox}=sceneFixture();
 const art=require('../../app/src/main/assets/web/season-art.js');
 sandbox.ForestSeasonArt=art;
 const moss=s.patches.find(p=>p.id==='moss');
 s.patches=[moss];
 const old=JSON.stringify(s);
 const plantsNear=(point,spots)=>spots.filter(q=>Math.abs(q.x-point.x)<.225&&Math.abs(q.y-point.y)<.026);
 const originals=plantsNear(moss,scene.bloomSpots(s));
 a.ok(originals.length);
 a.ok(originals.every(q=>Math.abs(q.x-moss.x)>=.142));
 const moved={x:.31,y:.66},copy={x:.31,y:.93};
 scene.preview={moss:moved,'moss-2':copy};
 const drafts=scene.bloomSpots(s);
 a.equal(plantsNear(moss,drafts).length,0);
 a.ok(plantsNear(moved,drafts).length);
 a.ok(plantsNear(copy,drafts).length);
 const paint=[];
 scene.snowCover=()=>{};
 scene.drawSeasonSoil=()=>{};
 scene.seasonProp=(c,w,h,q,name,alpha)=>{if(alpha>0)paint.push(name);};
 scene.cal=()=>({id:'spring',prev:'winter',into:260,blend:1});
 scene.seasonProps(scene.ctx,360,576);
 a.ok(paint.includes('sprout-1'));
 a.ok(!paint.includes('sprout-3'));
 a.equal(JSON.stringify(s),old);
 F.World.openLake(s);
 const lake=F.World.LAKE,water={x:lake.cx,y:lake.cy};
 scene.preview={moss:water};
 a.equal(plantsNear(water,scene.bloomSpots(s)).length,0);
});

test('spring object petals follow real cherry fall, with exact cutout alpha and refreshed source identity',async()=>{
 const {scene,s,sandbox}=sceneFixture(),{loadImage}=require('@napi-rs/canvas');
 const path=require('node:path'),base=path.resolve(__dirname,'../../app/src/main/assets/web/assets/forest/seasons');
 const fx=sandbox.ForestEffects=require('../../app/src/main/assets/web/world-effects.js');
 sandbox.ForestSeasonArt=require('../../app/src/main/assets/web/season-art.js');
 scene.cal=()=>F.Environment.calendar(s);
 const alpha=(im,x,y)=>{const c=fx.canvas(im.width,im.height).getContext('2d');c.drawImage(im,0,0);return c.getImageData(x,y,1,1).data[3];};
 for(const [name,stem] of [['terrain','terrain'],['shadePlant','shade-plant'],['springArt','spring-art'],['shelterArt','shelter-art']]){
  const bare=scene.assets[name+'_springBase']=await loadImage(path.join(base,stem+'-spring-base.webp'));
  const full=scene.assets[name+'_spring']=await loadImage(path.join(base,stem+'-spring.png'));
  a.equal(bare.width,full.width);a.equal(bare.height,full.height);
 }
 s.world.trees=[{id:'cherry-1',x:.4,y:.45}];
 s.worldTick=16800;
 s.environment.cherryThawTick=null;
 const bare=scene.assets.shelterArt_springBase,full=scene.assets.shelterArt_spring;
 a.equal(scene.sa('shelterArt'),bare,'the same spring shelter stays petal-free while waiting for thaw');
 s.environment.cherryThawTick=s.worldTick-150;
 const first=scene.sa('shelterArt');
 a.notEqual(first,bare);
 a.equal(scene.sa('shelterArt'),first);
 s.worldTick+=90;
 const next=scene.sa('shelterArt');
 a.notEqual(first,next,'a new step must invalidate cached wet art and thresholds by source identity');
 a.equal(alpha(next,275,240),alpha(full,275,240));
 s.world.trees[0].growthAge=0;++s.worldTick;
 a.equal(scene.sa('shelterArt'),bare,'saplings do not put petals on nearby objects');
});

test('spring ground cover hides sprouts locally under deep snow and restores them on exposed soil',()=>{
 const {scene,s,sandbox}=sceneFixture();
 sandbox.ForestSeasonArt=require('../../app/src/main/assets/web/season-art.js');
 sandbox.ForestEffects={groundSnowAt:(_layer,q)=>q.x<.5?.86:0};
 scene.cal=()=>({id:'spring',prev:'winter',into:260,blend:1});
 scene.snowCover=()=>{};
 scene.drawSeasonSoil=()=>{};
 scene.bloomSpots=()=>[{x:.35,y:.4,leaf:1,v:1},{x:.63,y:.4,leaf:1,v:1}];
 const painted=[];
 scene.seasonProp=(_c,_w,_h,q,name,alpha)=>{if(alpha>0)painted.push([q.x,name]);};
 scene.seasonProps(scene.ctx,360,576);
 a.deepEqual(painted,[[.63,'sprout-1']]);
});

test('the spring shelter feathers the white cutout without changing the recessed wall',async()=>{
 const {scene,sandbox}=sceneFixture(),{loadImage}=require('@napi-rs/canvas');
 sandbox.ForestEffects=require('../../app/src/main/assets/web/world-effects.js');
 const picture=await loadImage(__dirname+'/../../app/src/main/assets/web/assets/forest/seasons/shelter-art-spring.png');
 const {canvas}=sandbox.ForestEffects,paper=canvas(500,330),c=paper.getContext('2d');
 c.drawImage(picture,0,0);
 const a0=(x,y)=>Array.from(c.getImageData(x,y,1,1).data);
 const result=scene.shelterThresholdArt(picture,false).getContext('2d');
 const a1=(x,y)=>Array.from(result.getImageData(x,y,1,1).data);
 a.ok(a0(275,240)[3]>200);
 a.ok(a1(275,240)[3]<36);
 a.deepEqual(a1(275,130),a0(275,130));
});

test('trees and shades use the same ground line at every growth stage',()=>{
 const {scene}=sceneFixture(),shade={id:'shade',x:.78,y:.73};
 const visible={x0:0,x1:1.3,y0:0,y1:1.3};
 scene.assets.treeGrowth={};
 const ordered=(tree,restore)=>Array.from(scene.vegetationLayers(tree?[tree]:[],[shade],visible,restore),layer=>layer.p.id);
 for(const growthAge of [0,1199,1200,3599,3600,undefined]){
  const tree={id:'zelkova-1',x:shade.x,y:.80,growthAge};
  a.deepEqual(ordered(tree),['shade',tree.id]);
  a.deepEqual(ordered({...tree,y:.748}),['shade',tree.id],'leaves use the stem as their ground line');
  a.deepEqual(ordered(null,{...tree,stored:true}),['shade',tree.id]);
 }
 const tall={id:'zelkova-1',x:.78,y:.97,growthAge:3600};
 const sapling={...tall,growthAge:0};
 a.deepEqual(ordered(tall),['shade',tall.id]);
 a.deepEqual(ordered(sapling),['shade',sapling.id],'a short sapling keeps its ground line');
});

test('shade copies and restoration previews keep one foliage pass in perspective order',()=>{
 const {scene}=sceneFixture(),back={id:'shade',x:.64,y:.72},front={id:'shade-2',x:.78,y:.775};
 const tree={id:'zelkova-1',x:.78,y:.835,growthAge:3600};
 const layers=scene.vegetationLayers([tree],[front],{x0:0,x1:1.3,y0:0,y1:1.3},back);
 a.deepEqual(Array.from(layers,l=>[l.p.id,l.ghost]),[[back.id,true],[back.id,true],[front.id,false],[tree.id,false]]);
 const rendered=[];
 scene.canopy=(p,part)=>rendered.push([p.id,part]);
 scene.drawTreeArt=(c,p)=>rendered.push([p.id,'tree']);
 for(const layer of layers)scene.paintVegetation(scene.ctx,layer,360,576);
 a.deepEqual(rendered,[[back.id,'base'],[back.id,'leaves'],[front.id,'leaves'],[tree.id,'tree']]);
});

test('the dipping foot shares the ripple contact and keeps its root in place',()=>{
 const {scene,calls,sandbox}=sceneFixture();
 const play=vm.runInContext('({rainStep,rainContact,positionRainFoot})',sandbox);
 const pos={x:.31,y:.78},pool={point:{x:.33,y:.78},radius:.04,amount:.8,cap:1};
 const {x,y}=play.rainContact(pos,42,1,pool,-1,scene.w,scene.h,false);
 scene.rainSplash(pos,42,.50,false,[[.52,1]],pool,-1);
 a.equal(calls.some(call=>call.k==='ellipse'),false);
 scene.rainSplash(pos,42,.52,false,[[.52,1]],pool,-1);
 a.ok(calls.some(call=>call.k==='ellipse'&&call.args[0]===x&&call.args[1]===y));
 const stroke=play.rainStep(.52,[[.52,1]],1);
 a.equal(stroke.lift,0);a.equal(stroke.reach,1);
 a.ok(play.rainStep(.35,[[.52,1]],1).lift>.5);
 a.equal(play.rainStep(1.1,[[.52,1]],1),null);
 calls.length=0;
 play.positionRainFoot(scene.ctx,1,1,9,14,4,{x:15,y:17},1);
 const {args:[a1,b,c,d,e,f]}=calls.find(call=>call.k==='transform');
 a.ok(Math.abs(a1*9+c*14+e-15)<1e-9);a.ok(Math.abs(b*9+d*14+f-17)<1e-9);
 a.ok(Math.abs(a1*9+c*4+e-9)<1e-9);a.ok(Math.abs(b*9+d*4+f-4)<1e-9);
});

for(const site of ['샘터','반전 샘터','빗물 웅덩이'])test(site+' 물장구는 발을 디딘 뒤에만 튀고 잔물결은 물 안에서 사라진다',()=>{
 const {scene,s,sandbox}=sceneFixture(),{createCanvas}=require('@napi-rs/canvas');
 const S=sandbox.ForestSurfaces,pos={x:.5,y:.5},x=pos.x*scene.w,y=pos.y*scene.h;
 const flip=site==='반전 샘터',dir=flip?-1:1;
 const pool=site==='빗물 웅덩이'?{point:pos,radius:.0375,amount:1.2,cap:1.6,style:'crevice'}:null;
 const spring=pool?null:{cx:x+4*dir,cy:y-5,g:1,level:.38,flip};
 const beats=[[.52,-dir]],before=JSON.stringify([s,pos,beats,pool,spring]);
 const canvas=createCanvas(192,144),c=canvas.getContext('2d');
 scene.canvas=canvas;scene.ctx=c;
 c.setTransform(2,0,0,2,96-2*x,72-2*y);
 c.globalAlpha=.75;c.lineWidth=3;
 const state=()=>[c.globalAlpha,c.lineWidth,c.lineCap,c.getTransform().toString()];
 const saved=state(),pixels=()=>c.getImageData(0,0,canvas.width,canvas.height).data;
 const frame=(elapsed,layers,reduced=false)=>{
  c.clearRect(x-48,y-36,96,72);
  for(const layer of Array.isArray(layers)?layers:[layers])
   scene.rainSplash(pos,42,beats[0][0]+elapsed,reduced,beats,pool,0,false,spring,undefined,layer);
  a.deepEqual(state(),saved);
  return pixels();
 };
 const visible=rgba=>rgba.some((v,i)=>i%4===3&&v>8);
 const same=(left,right)=>left.every((v,i)=>v===right[i]);
 a.ok(!visible(frame(-.03)));
 const spray=frame(.19,'spray');
 a.ok(visible(spray.subarray(0,canvas.width*4*60)),'발보다 높이 튀어 오른 물방울');
 const surface=frame(.19,'surface');
 a.ok(visible(surface),'물방울 아래의 수면 반응');
 a.ok(same(frame(.19,['surface','spray']),frame(.19)),'뒤쪽 파문과 앞쪽 물보라를 따로 그려도 같은 장면');
 a.ok(!visible(frame(.82,'spray')),'물방울이 내려앉은 뒤');
 const tail=frame(.82,'surface');
 a.ok(visible(tail),'물방울이 사라진 뒤에도 남는 잔물결');
 a.ok(!visible(frame(2)));
 a.ok(same(frame(.19,'spray'),spray),'같은 순간을 다시 그리면 같은 위치에 물이 튄다');
 a.ok(same(frame(.19,undefined,true),frame(.82,undefined,true)),'동작 줄이기에서는 정적인 수면');
 a.ok(!visible(frame(.19,'spray',true)));
 a.equal(JSON.stringify([s,pos,beats,pool,spring]),before);

 // Give the antialiased edge one world pixel of tolerance on either side.
 c.clearRect(x-48,y-36,96,72);c.save();
 if(pool){
  const {wide,high}=S.rainPoolPaint(pool,scene.w,1);
  S.outline(c,x,y,wide,high,pos.x*7+pos.y*3);
 }else{
  c.translate(x,y-5);c.scale(dir,1);
  S.basin(c,4,0,1);c.clip();
  S.basin(c,4,0,spring.level);
 }
 c.globalAlpha=1;c.fillStyle=c.strokeStyle='#fff';c.lineWidth=2;c.fill();c.stroke();c.restore();
 const water=pixels();
 for(let i=3;i<water.length;i+=4)if(surface[i]>8||tail[i]>8)a.ok(water[i]>0,'물 밖으로 새는 잔물결');
 if(pool)pool.amount=0;
 else{
  spring.frozen=true;
  a.ok(!visible(frame(.19)),'언 샘터에는 물이 튀지 않는다');
  spring.frozen=false;spring.level=0;
 }
 a.ok(!visible(frame(.19)),'물이 마르면 물장구도 사라진다');
});

test('world picking follows visible pixels and paint order, with a small nearest-edge margin',()=>{
 const {scene,sandbox}=sceneFixture();
 const {createCanvas}=require('@napi-rs/canvas');
 const canvas=createCanvas(420,690);
 const ctx=canvas.getContext('2d');
 sandbox.document.createElement=()=>createCanvas(15,15);
 scene.ctx=ctx;scene.canvas=canvas;
 scene.drawingPicks=[];
 const filled=(x,y,w,h)=>probe=>probe.fillRect(x,y,w,h);
 scene.rememberPick(ctx,'pet','behind',[92,90,25,28],filled(92,90,25,28));
 scene.rememberPick(ctx,'patch','rock',[100,98,38,32],filled(100,98,35,29));
 const icon=createCanvas(42,44),ink=icon.getContext('2d');
 ink.fillRect(9,12,16,18);
 scene.rememberSprite(ctx,'pet','front',icon,[97,87,42,44]);
 scene.pickFrame=scene.drawingPicks;scene.drawingPicks=null;
 const tap=(x,y,editor=false)=>scene.pickAt(scene.camera.world(x,y),editor)?.id;
 a.equal(tap(110,103),'front','opaque pet in front of rock');
 a.equal(tap(132,110),'rock','a transparent corner of the pet cannot steal the rock');
 a.equal(tap(97,104),'behind','only the visible part of the rear character is picked');
 a.equal(tap(140,112),'rock','a near miss under seven CSS pixels is forgiven');
 a.equal(tap(146,112),undefined,'bare ground never selects a remote centre');
 a.equal(tap(110,103,true),'rock','layout mode only targets scenery');
 const choicesAt=(x,y)=>{
  const choices=[];scene.pickAt(scene.camera.world(x,y),false,choices);
  return Array.from(choices,hit=>hit.id);
 };
 a.deepEqual(choicesAt(106,103),['front','rock','behind'],'the visibly exposed edge is a genuine alternative');
 a.deepEqual(choicesAt(113,107),['front'],'the rear object cannot be offered through an opaque center');
 a.deepEqual(choicesAt(140,112),[],'the forgiving edge does not create a choice');
 scene.drawingPicks=scene.pickFrame;
 scene.clipForPick(ctx,p=>p.rect(108,90,30,11));
 scene.rememberPick(ctx,'pet','partly-submerged',[105,90,28,40],filled(105,90,28,40));
 a.equal(tap(115,96),'partly-submerged','an exposed pixel remains selectable');
 a.equal(tap(124,111),'rock','a clipped-out pixel cannot steal a visible object');
});


test('rain rings keep identical positions when the camera moves or the render clock rewinds',()=>{
 const {scene,calls}=sceneFixture(),fresh=sceneFixture();
 const view={x0:1.46,x1:2.13,y0:.23,y1:.94};
 const draw=(current,log,time,wet,viewport)=>{
  log.length=0;current.drawLakeRain(current.ctx,360,576,viewport,wet,time);
  return log.filter(call=>call.k==='ellipse').map(call=>call.args);
 };
 for(const [time,wet,v] of [[.01,.82,view],[.03,.82,null],[.065,.82,view],[1.5,.13,view],[1.57,.72,null],[.03,.82,view]]){
  fresh.scene.lakeRainDrops=null;
  a.deepEqual(draw(scene,calls,time,wet,v),draw(fresh.scene,fresh.calls,time,wet,v));
 }
 a.ok(scene.lakeRainDrops.length>200);
});

test('a nearby trace remains selectable if the current paint frame has just been invalidated',()=>{
 const {scene}=sceneFixture(),point={x:-.1,y:-.1};
 scene.camera.z=1.8;scene.camera.clamp();
 scene.tracePicks=[];
 scene.liveHabitatEnabled=()=>true;
 scene.habitatTraceList=()=>[{kind:'ant-leaf-carry',alpha:1,points:[point]}];
 scene.pickFrame=null;
 a.equal(scene.targetAt(point)?.kind,'trace');
 a.equal(scene.targetAt(point)?.id,'ant-leaf-carry');
 scene.camera.z=1;
 a.equal(scene.targetAt(point),null,'the distant trace has no touch target');
});

test('only one resting friend follows Ridley to the same loaded ant without changing the save',()=>{
 const {scene,s}=sceneFixture();
 F.welcomeNeolbi(s);
 const [ridley,friend]=s.individuals;
 Object.assign(ridley,{x:.40,y:.50});
 Object.assign(friend,{active:true,x:.52,y:.50,motion:{kind:'rest',tick:s.worldTick,distance:0}});
 const other={...F.clone(friend),id:'other',x:.54};
 s.individuals.push(other);
 const snapshot=F.clone(s);
 scene.socialGestureOnScreen=()=>true;
 scene.antCarriers=[{key:'loaded-1',x:.46,y:.51}];
 scene.activeAntLooks=new Set();
 a.equal(scene.antCarrierLook(s,ridley,ridley,0,true),null);
 a.equal(scene.antCarrierLook(s,ridley,ridley,.5,true).side,1);
 scene.priorAntLooks=scene.activeAntLooks;
 scene.activeAntLooks=new Set();
 a.equal(scene.antCarrierLook(s,friend,friend,.5,true).side,-1);
 a.equal(scene.antCarrierLook(s,other,other,.5,true),null);
 a.equal(scene.antCarrierLook(s,friend,friend,.5,false),null);
 scene.antCarriers=[{key:'loaded-2',x:.46,y:.51}];
 a.equal(scene.antCarrierLook(s,friend,friend,.5,true),null);
 a.deepEqual(s,snapshot);
});

test('winter frost takes footprints before settled snow, and only visible marks are painted',()=>{
 const {scene,s,calls,sandbox}=sceneFixture(),p=s.individuals[0],point={x:.47,y:.63};
 sandbox.ForestEffects={groundSnowAt:()=>0};
 scene.groundSnowLayer={};
 scene.phase=4;
 scene.footprint('bare',point,p,1);
 a.equal(scene._prints,undefined);
 scene.snowPrintFrost=.48;
 scene.footprint('frost-step',point,p,1);
 scene.footprint('frost-seat',point,p,undefined,true);
 a.equal(scene._prints.length,1);
 scene.drawPrints(scene.ctx,360,576,1,{x0:0,x1:.1,y0:0,y1:.1});
 a.equal(calls.filter(c=>c.k==='ellipse').length,0);
 scene.drawPrints(scene.ctx,360,576,1,{x0:.2,x1:.7,y0:.3,y1:.9});
 a.equal(calls.filter(c=>c.k==='ellipse').length,1);
});

test('world frames keep the same backing resolution through zoom, rain and decoration',()=>{
 const {scene,s,sandbox}=sceneFixture();
 sandbox.devicePixelRatio=2;
 scene.ready=true;
 scene.draw=()=>{};
 const size=()=>[scene.canvas.width,scene.canvas.height];
 const expected=[scene.vw*2,scene.vh*2];
 let time=100;
 const frame=()=>{
  scene.frame(time);
  time+=40;
  a.deepEqual(size(),expected);
 };
 frame();
 scene.camera.zoom(.65);
 frame();
 scene.camera.setOverview(true);
 frame();
 Object.assign(s.weather,{kind:'rain',intensity:90,transition:0});
 frame();
 scene.editing=true;
 frame();
 scene.editing=false;
 scene.streamPreview={active:true};
 frame();
 scene.streamPreview.active=false;
 scene.inputLocked=true;
 frame();
});

test('overview reuses static texture samples without using them at a closer zoom',()=>{
 const {createCanvas}=require('@napi-rs/canvas');
 const FX=require('../../app/src/main/assets/web/world-effects.js');
 const source=createCanvas(1024,512);
 const ink=source.getContext('2d');
 ink.fillStyle='#405040';ink.fillRect(0,0,512,512);
 const c=createCanvas(786,1330).getContext('2d');
 c.setTransform(.5,0,0,.5,0,0);
 const wide=FX.staticTexture(c,source,640,320);
 a.deepEqual([wide.width,wide.height],[512,256]);
 a.equal(FX.staticTexture(c,source,642,324),wide);
 a.equal(wide.getContext('2d').getImageData(32,32,1,1).data[3],255);
 a.equal(wide.getContext('2d').getImageData(400,32,1,1).data[3],0);
 c.setTransform(2,0,0,2,0,0);
 a.equal(FX.staticTexture(c,source,640,320),source);
 c.setTransform(.5,0,0,.5,0,0);
 a.equal(FX.staticTexture(c,source,640,320),wide);
});

test('bamboo sway leaves the root fixed and mirroring does not reverse the wind',()=>{
 const {scene,s,calls}=sceneFixture(),w=360,h=576;
 const stem={x:1.12,y:-1.38,w:.28,h:.33},art={};
 s.weather.wind=35;s.weather.wind_dir=.2;
 scene.phase=1.17;
 const breeze=scene.bambooBreeze(s),sway=scene.bambooSway(breeze,stem);
 a.notEqual(sway,0);
 scene.phase=2.31;
 a.notEqual(scene.bambooSway(scene.bambooBreeze(s),stem),sway);
 for(const f of [0,1]){
  calls.length=0;
  scene.paintBambooStem(scene.ctx,w,h,{...stem,f},art,sway);
  const matrix=calls.find(c=>c.k==='transform').args;
  a.deepEqual(matrix,[f?-1:1,0,-sway,1,stem.x*w,stem.y*h]);
  a.equal(calls.filter(c=>c.k==='drawImage').length,1);
 }
 s.settings.reducedMotion=true;
 a.equal(scene.bambooSway(scene.bambooBreeze(s),stem),0);
 s.settings.reducedMotion=false;s.weather.wind=0;
 a.equal(scene.bambooSway(scene.bambooBreeze(s),stem),0);
});

test('grove wind reaches standing and young bamboo but leaves the rock and decay animation alone',()=>{
 const {scene,s,sandbox}=sceneFixture();
 s.world.lowerScrollPreview=true;
 s.world.bambooCycle={dry:[2],gone:[],fallen:[{i:3,x:1.2,y:-1.6,at:0}],young:[{x:2.4,y:-1.5,at:0}]};
 s.weather.wind=38;
 scene.phase=.85;
 const stem={x:1.2,y:-1.6,w:.28,h:.33};
 const objects=[
  {...stem,id:1,a:'bamboo-single.webp'},
  {...stem,id:2,a:'bamboo-light.webp',x:1.8,y:F.BambooGrove.Y1-.08,growthScale:.42},
  {...stem,id:3,a:'bamboo-single.webp'},{...stem,id:4,a:'shelter-rock.webp'}
 ];
 sandbox.ForestBambooPlacement={objects,ground:[],shoots:[]};
 scene.assets['bambooArt_bamboo-single.webp']={};
 scene.assets['bambooArt_bamboo-single-dry.webp']={};
 scene.assets['bambooArt_bamboo-young.webp']={width:128,height:192};
 scene.assets['bambooArt_shelter-rock.webp']={};
 const painted=[],fallen=[];
 scene.paintBambooStem=(c,w,h,p,art,sway)=>painted.push([p.id,sway,p.y,p.w]);
 scene.drawFallenCulm=(c,w,h,s,q)=>fallen.push(q);
 scene.drawBambooLife=()=>{};
 scene.scenery=()=>{};
 const draw=rootCovered=>{
  const layers=[];
  scene.drawBambooGrove(scene.ctx,360,576,s,null,layers,objects,rootCovered);
  for(const layer of layers)layer.paintMeadow();
 };
 draw();
 a.equal(fallen.length,1);
 a.deepEqual(painted.map(([id])=>id),[undefined,1,2,4]);
 a.ok(painted.slice(0,3).every(([,sway])=>Math.abs(sway)>0));
 a.equal(painted[3][1],0);
 a.equal(painted[1][2],stem.y,'interactive single culm stays at its original root');
 a.equal(painted[2][2],objects[1].y,'the renderer uses the current root without applying the entrance offset twice');
 a.equal(painted[2][3],stem.w*.42,'a transplanted culm is drawn at its growth size');
 s.settings.reducedMotion=true;painted.length=0;
 draw();
 a.ok(painted.every(([,sway])=>sway===0));
 painted.length=0;fallen.length=0;
 draw(p=>p.x===1.2);
 a.deepEqual(painted.map(([id])=>id),[undefined,2,4],'covered roots disappear, but the clearing stone stays');
 a.equal(fallen.length,0,'a covered fallen culm is hidden, without changing its simulation state');
});

test('visible bamboo foliage blocks picking through it while the editor handle stays accessible',()=>{
 const {scene,sandbox}=sceneFixture(),{createCanvas}=require('@napi-rs/canvas');
 const canvas=createCanvas(420,690),ctx=canvas.getContext('2d');
 sandbox.document.createElement=()=>createCanvas(15,15);
 scene.ctx=ctx;scene.canvas=canvas;scene.drawingPicks=[];
 const add=(kind,id,x,w)=>scene.rememberPick(ctx,kind,id,[x,100,w,30],probe=>probe.fillRect(x,100,w,30));
 add('facility','shelter-0',100,65);
 add('bamboo-foliage',null,108,12);
 scene.pickFrame=scene.drawingPicks;
 const covered=scene.camera.world(113,113),clear=scene.camera.world(139,113);
 scene.habitatTraceAt=()=>null;
 a.equal(scene.targetAt(covered,[]),null);
 a.equal(scene.targetAt(clear,[])?.id,'shelter-0');
 let selected;
 scene.onSelect=(kind,id)=>{selected=[kind,id];};
 scene.onMove=id=>{selected=['move',id];};
 scene.selectLayoutAt(covered);
 a.equal(selected,undefined,'a tap on non-editable foreground foliage does not move the shelter');
 add('patch','rock',111,8);
 scene.selectLayoutAt(covered);
 a.deepEqual(selected,['move','rock'],'controls painted above foliage still respond');
});

test('bamboo entrance warp draws one continuous seasonal floor at fractional camera positions',()=>{
 const {scene,calls,sandbox}=sceneFixture();
 const {canvas}=sandbox.ForestEffects=require('../../app/src/main/assets/web/world-effects.js');
 const ground=color=>{
  const image=canvas(128,224),ink=image.getContext('2d');
  ink.fillStyle=color;ink.fillRect(0,0,image.width,image.height);
  return image;
 };
 let season='spring';
 scene.cal=()=>({id:season});
 scene.assets.bambooFloor_spring=ground('#607053');
 scene.assets.bambooFloor_autumn=ground('#b75924');
 const w=360,h=576,view={x0:1,x1:2,y0:-1.56,y1:-.1};
 calls.length=0;
 scene.drawBambooTerrain(scene.ctx,w,h,view);
 a.equal(calls.filter(call=>call.k==='drawImage').length,1,'no strip edges on the viewport canvas');
 const first=scene.bambooFloorWarp.image;
 for(const [scale,offset] of [[.39,.13],[1.42,.37],[2.73,.78]]){
  const c=canvas(300,400).getContext('2d');
  c.setTransform(scale,0,0,scale,150-1.5*w*scale,200+1.55*h*scale+offset);
  scene.drawBambooTerrain(c,w,h,view);
  const pixels=c.getImageData(10,101,280,198).data;
  for(let i=3;i<pixels.length;i+=4)a.equal(pixels[i],255);
 }
 const groundInk=first.getContext('2d');
 const pigment=groundInk.getImageData(64,0,1,first.height).data;
 const alphaAt=y=>pigment[4*Math.round((y-sandbox.Forest.World.BAMBOO_BAND.y0)/(sandbox.Forest.World.BAMBOO_BAND.y0*-1+.29)*(first.height-1))+3];
 a.equal(alphaAt(-1.30),255);
 a.ok(alphaAt(-.44)>alphaAt(-.18)&&alphaAt(-.18)>alphaAt(.17)&&alphaAt(.17)<40);
 a.equal(scene.bambooFloorWarp.image,first);
 season='autumn';
 scene.drawBambooTerrain(scene.ctx,w,h,view);
 a.equal(scene.bambooFloorWarp.image,first,'reuse the backing canvas when seasons change');
 a.equal(scene.bambooFloorWarp.source,scene.assets.bambooFloor_autumn);
 a.deepEqual([...first.getContext('2d').getImageData(64,100,1,1).data],[183,89,36,255]);
});

test('first leaf uses the adult material from opening to sprout, not the discovery swatch',()=>{
 const {scene,sandbox,s}=sceneFixture();
 const E=require('../../app/src/main/assets/web/editions.js');
 sandbox.ForestCoatArt=require('../../app/src/main/assets/web/coat-art.js');
 // The scene composites one textured image. Inspect the actual pigment of
 // the two folded leaves, excluding the dew, shadow and exposed stem.
 let image;
 const ctx={save(){},restore(){},translate(){},globalAlpha:1,drawImage(src){image=src;}};
 const paint=pet=>{
  image=null;scene.paintSprout(ctx,0,0,1,1,1,1,pet);a.ok(image);
  const d=image.getContext('2d').getImageData(0,55,120,35).data,channels=[0,0,0];
  let n=0,gold=0,white=0;
  for(let i=0;i<d.length;i+=4)if(d[i+3]>210){
   n++;
   for(let j=0;j<3;j++)channels[j]+=d[i+j];
   if(d[i]>170&&d[i+1]>100&&d[i+2]<155)gold++;
   if(d[i]>220&&d[i+1]>210&&d[i+2]>180)white++;
  }
  a.ok(n>500);
  return {mean:channels.map(v=>v/n),gold,white};
 };
 const pet={id:'spore-27',species:'ridley',coat:{body:'mid',leaf:['silver','grass']}};
 for(const key of E.keys){
  // Mark only the still-hidden blade to expose the base of each edition.
  const {mean}=paint({...pet,birthEdition:key,blades:[0,0,100]});
  const [base,mark]=E.looks[key],colors=E.materials[base].slice(1).map(hex=>hex.match(/../g).map(q=>parseInt(q,16)));
  mean.forEach((v,j)=>a.ok(v>=colors[0][j]-18&&v<=colors[1][j]+18,key));
  if(mark==='gold'){
   const marked=paint({...pet,birthEdition:key,blades:[100,100,0]});
   a.ok(marked.gold>0,key);
  }
 }
 const silver=paint(pet);
 a.ok(silver.mean[2]>silver.mean[0]&&silver.mean[1]>silver.mean[0]);
 a.ok(paint({...pet,blades:[100,100,0],coat:{...pet.coat,vari:'speckle'}}).white>silver.white);
 const parent=s.individuals[0];
 const sprout={...pet,birthEdition:'geum',blades:[100,100,0],parentId:parent.id,active:false,sprout:{at:s.worldTick}};
 s.individuals.push(sprout);
 const ink=paint(sprout);a.ok(ink.mean[0]<90&&ink.gold>0);
 const rooted=image;image=null;
 scene.sporeReleases=new Map([['release',{age:4,petId:parent.id,landing:{x:.4,y:.5}}]]);
 scene.paintSporeReleases(ctx,s);
 a.equal(image,rooted);
});

test('ground sprout picks follow the painted landing and scale without grabbing a tree or a sibling',()=>{
 const {scene,s,sandbox}=sceneFixture(),{createCanvas}=require('@napi-rs/canvas');
 sandbox.ForestCoatArt=require('../../app/src/main/assets/web/coat-art.js');
 const canvas=createCanvas(420,690),ctx=canvas.getContext('2d');
 sandbox.document.createElement=()=>createCanvas(15,15);
 scene.ctx=ctx;scene.canvas=canvas;scene.drawingPicks=[];
 scene.habitatTraceAt=()=>null;
 const point=scene.camera.world(145,145);
 const p={id:'spore-1',species:'ridley',active:false,sprout:{at:0}};
 s.worldTick=F.Recruitment.SPROUT_TICKS/2;s.individuals.push(p);
 scene.sporeLanding=()=>({x:145/scene.w,y:154/scene.h});
 scene.rememberPick(ctx,'patch','cherry-1',[110,98,70,100],probe=>probe.fillRect(110,98,70,100));
 const planted=[];
 scene.paintSprouts(ctx,s,planted);
 a.equal(planted.length,1);
 a.equal(planted[0].at,154/scene.h);
 planted[0].paintMeadow();
 scene.pickFrame=scene.drawingPicks;
 const choices=[];
 a.equal(scene.targetAt(point,choices)?.id,'sprout:spore-1');
 a.deepEqual(choices.map(q=>q.kind),['sprout']);
 scene.paintSprout(ctx,150,152,1,1,1,1,{...p,id:'spore-2'});
 const siblings=[];
 scene.targetAt(point,siblings);
 a.deepEqual(siblings.map(q=>q.id),['sprout:spore-2','sprout:spore-1']);
 scene.editing=true;scene.drawingPicks=[];scene.paintSprouts(ctx,s);
 a.equal(scene.drawingPicks.length,0);
});

test('resting friends turn in from the open side of the crevice, including its mirror',()=>{
 for(const flip of [false,true]){
  const {scene,s}=sceneFixture(),p=s.individuals[0],z=F.Objects.patch(s,'crevice');
  z.flip=flip;
  const o=F.Objects.option(s,p,z.id,'rest','energy');
  a.ok(!o.fail,o.fail);
  const sign=flip?1:-1;
  a.ok((o.x-z.x)*sign>.06);
  Object.assign(p,{x:o.x,y:o.y,objectTask:{...o,arrived:true}});
  delete p.motion;
  let last=Infinity,center=false;
  for(let i=0;i<100;i++){
   scene.phase=i/24;
   const {pos,nookTuck}=scene.friendPlacement(s,p,1);
   const dx=(pos.x-z.x)*sign;
   a.ok(dx<=last+1e-6);
   if(Math.abs(dx)<.03){center=true;a.ok(pos.y<z.y,'already inside when crossing the center');}
   if(i===99)a.equal(nookTuck,1);
   last=dx;
  }
  a.ok(center);
 }
});

test('Corona clears the spring with a grounded whole-body rub, leaving the crown in its normal pose',()=>{
 const {scene,s,calls,sandbox}=sceneFixture(),q=F.World.WET_STONE,p=s.individuals[0];
 s.settings.reducedMotion=false;
 s.firstDay={trail:{discovery:{brook:{sweeps:1,visited:true}}}};
 Object.assign(p,{species:'jureong',B:65,energy:87,nutrition:70,y:q.y+.009,
  skill:{k:'rake',brook:true,cx:q.x,cy:q.y,at:s.worldTick-1,phase:'rake'}});
 scene.tickAt=0;scene.phase=.31;
 let pose;
 sandbox.ForestRig={...sandbox.ForestRig,draw(c,art,opt){pose=opt;}};
 for(const side of [-1,1])for(const stage of [0,1,2,3]){
  Object.assign(p,{x:q.x+.049*side,visualStage:stage});
  scene.facing={[p.id]:-side};calls.length=0;pose=null;
  scene.pet(p,p,'rake',scene.phase,false);
  a.equal(pose.kind,'idle');a.equal(pose.brookReach,undefined);a.ok(!pose.leafTilt);
  const shifts=calls.filter(q=>q.k==='translate'&&q.args[1]===1065.9);
  a.ok(shifts.some(q=>q.args[0]>627),'hip moves toward the leaves on either side');
  a.ok(calls.some(q=>q.k==='scale'&&q.args[0]>1&&q.args[1]>.85&&q.args[1]<1));
 }
});

test('automatic quality defaults on for old saves and disabling it clears the grove and world history',()=>{
 const {scene,s}=sceneFixture();
 delete s.settings.adaptiveQuality;
 scene.camera.z=1;
 for(let i=0;i<20;i++)scene.worldPixelCap(.1);
 a.equal(scene.worldPixelCap(.1),1);
 scene.regionalLite=true;scene.regionalTiming={count:22,slow:18};
 scene.groveTiming={cap:1};scene.groveReturn={cap:1};
 s.settings.adaptiveQuality=false;
 a.equal(scene.worldPixelCap(.1),Infinity);
 a.equal(scene.worldTiming,null);
 a.equal(scene.groveTiming,null);
 a.equal(scene.groveReturn,null);
 a.equal(scene.regionalLite,false);a.equal(scene.regionalTiming,null);
 s.settings.adaptiveQuality=true;
 a.equal(scene.worldPixelCap(.1),2);
});
