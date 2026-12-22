const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const {createCanvas,loadImage}=require('@napi-rs/canvas');
const web=__dirname+'/../../app/src/main/assets/web/',F=require(web+'engine.js'),rig=require(web+'rig.js');
const assets={};
test.before(async()=>{
 for(const [key,file] of Object.entries(rig.files)){
  if(/^(willinckii|maria|neolbi|madi|species_bosong|species_jureong|rig)/.test(key))assets[key]=await loadImage(web+file);
 }
 assets['prop_maple-1']=await loadImage(web+'assets/forest/seasons/props/maple-1.png');
});
function fixture(species){
 const s=F.create(),p=s.individuals[0],canvas=createCanvas(420,690),markers=[],poses=[];
 Object.assign(p,{species,visualStage:3,active:true,x:.5,y:.5});
 canvas.getBoundingClientRect=()=>({width:420,height:690});canvas.addEventListener=()=>{};
 const env=vm.createContext({Forest:F,ForestSurfaces:require(web+'surfaces'),ForestCamera:require(web+'camera'),
  ForestFriendship:require(web+'friendship'),ForestNeolbi:require(web+'neolbi'),ForestWarmStone:require(web+'warm-stone'),
  MadiRig:require(web+'madi-rig'),MadiMotion:require(web+'madi-motion'),ForestShoreSwim:require(web+'shore-swim'),
  ForestRig:{...rig,draw(c,a,opt){poses.push(opt);rig.draw(c,a,opt);}},
  ResizeObserver:class{observe(){}},devicePixelRatio:1,requestAnimationFrame(){},
  document:{querySelector:()=>null,createElement:()=>createCanvas(1,1)}});
 for(const name of ['friend-scenes-three.js','scene.js'])vm.runInContext(fs.readFileSync(web+name,'utf8'),env);
 const Scene=vm.runInContext('ForestScene',env),sc=new Scene(canvas,()=>s);
 Object.assign(sc,{assets,facing:{},onMarker:(...args)=>markers.push(args)});
 function at(age,kind='idle'){
  sc.phase=age;sc.tickAt=s.worldTick=Math.floor(age);
  if(p.motion?.bundle)p.motion.tick=s.worldTick;
  const before=JSON.stringify(s);
  if(kind==='swim')sc.swimPet(p,F.Swim.pose(s,p.id,age-sc.tickAt),age,false);
  else sc.pet(p,p,kind,age,false);
  assert.equal(JSON.stringify(s),before,'the scene never changes the save');
  return poses.at(-1);
 }
 function heard(){
  const signal=markers.find(m=>m[1]==='friendGesture');
  assert.equal(signal?.[3].gesture,species);
  assert.ok(Number.isFinite(signal[3].position.x)&&Number.isFinite(signal[3].position.y));
 }
 return {s,p,sc,at,heard};
}
test('엘레판 opens for a nearby bank bird, not a distant, bathing or absent bird',()=>{
 const {p,sc,at,heard}=fixture('neolbi');
 assert.equal(at(1).canopy,0);
 sc.bankArrival=0;sc.bankVisitor={x:.81,y:.51,lift:0,alpha:1};
 assert.equal(at(1.7).canopy,0);
 sc.bankVisitor.x=.59;sc.bankVisitor.bathing=true;
 assert.equal(at(1.75).canopy,0);
 sc.bankVisitor.bathing=false;
 assert.ok(at(1.93).canopy>.9);heard();
 assert.equal(at(2.6).expression,'happy');assert.ok(!p.canopy);
 assert.equal(at(7.45).canopy,0);
 p.stroll={view:true};assert.ok(at(2.24,'rest').canopy>.9);
});
test('베이치 reaches the new water with one palm and raises both arms before the next tick',()=>{
 const {p,s,at,heard}=fixture('bosong');
 s.skills={puddles:[{x:p.x,y:p.y,by:p.id,id:'pd:2',W:4,born:0}]};
 const touch=at(.3);assert.ok(touch.hands[0].y>-2.5);heard();
 const yay=at(.67);assert.ok(yay.hands.every(h=>h.y< -13));assert.equal(yay.expression,'happy');
 assert.equal(at(1.3).hands,undefined);
 s.settings.reducedMotion=true;assert.equal(at(.3).hands,undefined);
});
test('코로나 catches a leaf on the rake frond, preserving the real litter state',()=>{
 const {p,s,at,heard}=fixture('jureong');
 p.skill={k:'rake',phase:'rake',at:0};
 const contact=at(.98,'rake');assert.equal(typeof contact.windLeaf,'function');heard();
 const hug=at(1.53,'rake');assert.ok(hug.leafTilt>.10);assert.equal(hug.expression,'happy');
 s.settings.reducedMotion=true;assert.equal(at(.98,'rake').windLeaf,undefined);
});
test('윌링키 celebrates after closing the real parcel during a shelter trip, never during carry',()=>{
 const {p,s,sc,at,heard}=fixture('duri');
 p.shelter={facilityId:'test',phase:'moving'};p.motion={bundle:{phase:'wrap',at:0,x:.55,y:.5}};
 assert.equal(at(.75).bundle.cheer,0);
 sc.drawBundleMeals(sc.ctx,sc.w,sc.h,.75,s);
 const up=at(1.68);assert.ok(up.bundle.cheer>.97);assert.equal(up.expression,'happy');heard();
 p.motion.bundle.phase='carry';assert.equal(at(2.3).bundle.cheer,undefined);
});
test('마리아 jumps at the first entry, splashes and turns toward the actual delayed swimmer',()=>{
 const {p,s,sc,at,heard}=fixture('maria');
 F.World.openLake(s);
 const lane={bank:{x:1.54,y:.57},water:{x:1.67,y:.57},nx:1,ny:0,tx:0,ty:1,delay:0};
 s.world.lake.swim={started:0,ids:[p.id,'buddy'],lanes:[lane,{...lane,delay:1}]};
 const jump=at(1.37,'swim');assert.ok(jump.leafTilt<-.16);
 at(1.87,'swim');heard();
 const smile=at(2.9,'swim');assert.equal(smile.expression,'happy');
 assert.equal(sc.facing[p.id],-1);
});
test('마디 rolls its actual stone before smiling, and warmth never replaces the wind skill',()=>{
 const {p,at,heard}=fixture('madi');
 p.skill={k:'climate',phase:'do',mode:'warmth',at:0};
 const push=at(1.29,'warmth');assert.ok(push.leafTilt>.1);assert.notEqual(push.expression,'happy');
 p.skill.applied=true;assert.equal(at(2.10,'warmth').expression,'happy');heard();
 p.skill.mode='wind';assert.notEqual(at(2.10,'wind').expression,'happy');
});
