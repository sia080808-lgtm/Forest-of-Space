const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const web=__dirname+'/../../app/src/main/assets/web/',read=name=>fs.readFileSync(web+name,'utf8');
const F=require(web+'engine.js'),{createCanvas,loadImage}=require('@napi-rs/canvas');
const rig=require(web+'rig.js'),art=require(web+'creature-art.js');
const assets={};
test.before(async()=>{
 assets.mendingBody=await loadImage(web+'assets/forest/creatures/mending-spider.png');
 for(const [name,file] of Object.entries(rig.files)){
  if(/^(rig|dico|ellisii|ladybird|superbum)/.test(name))assets[name]=await loadImage(web+file);
 }
});
function fixture(species){
 const s=F.create(),p=s.individuals[0],canvas=createCanvas(420,690),markers=[],guests=[],poses=[];
 Object.assign(p,{species,visualStage:2,active:true,x:.5,y:.5});
 canvas.getBoundingClientRect=()=>({width:420,height:690});canvas.addEventListener=()=>{};
 const env=vm.createContext({Forest:F,ForestSurfaces:require(web+'surfaces.js'),ForestCamera:require(web+'camera.js'),
  ForestSuperbum:require(web+'superbum.js'),ForestFriendship:require(web+'friendship.js'),
  ForestRig:{...rig,draw(c,a,opt){poses.push(opt);rig.draw(c,a,opt);}},
  ForestCreatureArt:{...art,neighbour(c,a,k,opt){guests.push({k,opt});art.neighbour(c,a,k,opt);}},
  ResizeObserver:class{observe(){}},devicePixelRatio:1,requestAnimationFrame(){},
  document:{querySelector:()=>null,createElement:()=>createCanvas(1,1)}});
 for(const f of ['leaf-mending-art.js','friend-scenes-two.js','scene.js'])vm.runInContext(read(f),env);
 const Scene=vm.runInContext('ForestScene',env),sc=new Scene(canvas,()=>s);
 Object.assign(sc,{assets,socialGestureOnScreen:()=>true,onMarker:(...args)=>markers.push(args)});
 const frame=(t,kind='idle',glance=null,gesture=null)=>{
  sc.phase=t;sc.pet(p,p,kind,t,false,false,0,false,null,null,glance,gesture);
  sc.leafNeighbours(p,p,t);
  return poses.at(-1);
 };
 return {s,p,sc,frame,markers,guests};
}
test('Ridley follows only a real loaded carrier, raises the matching palm and produces one spatial cue',()=>{
 const {s,p,sc,frame,markers}=fixture('ridley'),before=JSON.stringify(s);
 assert.equal(frame(0).antWatch,undefined);
 sc.antCarriers=[{key:'ant',x:.54,y:.51}];sc.activeAntLooks=new Set();
 assert.equal(sc.antCarrierLook(s,p,p,0,true),null);
 for(const t of [.2,.56,.64,1.09]){
  const opt=frame(t,'idle',sc.antCarrierLook(s,p,p,t,true));
  assert.equal(opt.expression,t<.32?'surprised':t<.94?'focused':'happy');
  if(t===1.09)assert.ok(opt.antWatch.wave>.98);
 }
 assert.equal(markers.length,1);assert.equal(markers[0][1],'friendGesture');
 assert.equal(markers[0][3].position.x,p.x);assert.equal(markers[0][3].gesture,'ridley');
 assert.equal(JSON.stringify(s),before);
});
test('Ellisii offers the nest leaf to one adult on its own leaf only, leaving larvae and reduced motion alone',()=>{
 const {s,p,sc,frame,guests,markers}=fixture('bonbon');
 const lady={kind:'lady',host:'other',stage:'adult',id:'a',since:0};
 s.objects.creatures.groups.push(lady);
 assert.equal(frame(0).ladyGuest,undefined);assert.equal(guests.length,0);
 lady.host=p.id;lady.stage='larva';
 assert.equal(frame(.1).ladyGuest,undefined);assert.equal(guests.at(-1).k,'ladybirdLarva');
 lady.stage='adult';const before=JSON.stringify(s);
 for(let i=0;i<=22;i++){
  const prev=guests.length,opt=frame(1+i/10,i<20?'idle':'photo');
  assert.equal(guests.length,prev+1);
  assert.equal(guests.at(-1).k,'ladybird');
  if(i===11)assert.ok(guests.at(-1).opt.y<-20&&opt.ladyGuest.tilt>0);
  if(i===22)assert.ok(opt.ladyGuest.smile);
 }
 assert.equal(markers.length,1);assert.equal(JSON.stringify(s),before);
 sc.socialGestureOnScreen=()=>false;assert.equal(frame(3.4).ladyGuest,undefined);
 s.settings.reducedMotion=true;sc.socialGestureOnScreen=()=>true;
 assert.equal(frame(3.6).ladyGuest,undefined);
});
test('Dico catches the silk on the existing spider beat, including the young rig',()=>{
 const {s,p,frame,markers}=fixture('dico');
 assert.equal(frame(.1,'rest').dicoYoyo,null);
 for(const stage of [0,2]){
  p.visualStage=stage;const before=JSON.stringify(s);
  const opt=frame(1.18,'rest',null,{yoyo:1.18});
  assert.ok(opt.dicoYoyo.lookY>1.3);assert.equal(typeof opt.dicoYoyo.glint,'function');
  assert.equal(JSON.stringify(s),before);
 }
 assert.equal(markers.length,1);
});
test('Superbum only catches actual rain and leaves the nest ledger unchanged across the dry/wet blend',()=>{
 const {s,p,sc,frame,markers}=fixture('superbum');
 s.weather.kind='rain';p.harvestTick=0;assert.equal(frame(0).rainGesture,undefined);
 p.harvestTick=.05;s.weather.kind='clear';assert.equal(frame(.1).rainGesture,undefined);
 s.weather.kind='rain';sc.paused=true;assert.equal(frame(.2).rainGesture,undefined);sc.paused=false;
 for(let i=0;i<=20;i++){
  p.V=F.Social.NEST*i/40;
  const before=JSON.stringify(s),opt=frame(1+i/10);
  if(i===9)assert.ok(opt.rainGesture.dip>9);
  if(i===20)assert.equal(opt.expression,'happy');
  assert.equal(JSON.stringify(s),before);
 }
 assert.equal(markers.length,1);
});
