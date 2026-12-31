const {test}=require('node:test');
const a=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const {createCanvas,Path2D}=require('@napi-rs/canvas');
const web='../../app/src/main/assets/web/',F=require(web+'engine');
const Scene=vm.runInNewContext(fs.readFileSync(__dirname+'/'+web+'scene.js','utf8')+'\nForestScene',{
 Forest:F,ForestSurfaces:{pathType:()=>Path2D},ForestEffects:require(web+'world-effects'),ForestSeasonArt:require(web+'season-art'),
 ForestCreatureTaps:require(web+'creature-taps'),ForestMeadowButterfly:require(web+'meadow-butterfly')
});
function game(){
 const s=F.create(0,18);s.started=true;s.environment.tutorialDone=true;F.World.openLake(s);s.worldTick=3750;
 Object.assign(s.weather,{kind:'sun',wind:8,intensity:0,remaining:240,transition:0});
 const sc=Object.assign(Object.create(Scene.prototype),{state:()=>s,w:360,h:576,phase:2,onSelect(){},
  assets:{fern2:true,meadowButterfly:createCanvas(32,24)}});
 return {s,sc};
}
const lake={x:2.25,y:.56},plant={x:.26,y:.56};
test('water taps while following keep the ordinary tap and scatter only the school near the ring',()=>{
 const {s,sc}=game();
 const points=[],school={id:'fish',kind:'medaka',n:5,born:3600,rest:9999,...lake};
 s.world.lake.life=[school];
 const before=JSON.stringify(s);
 sc.followFrame=()=>{};sc.onGroundTap=q=>{points.push(q);return true;};
 sc.onSelect=()=>a.fail('follow mode was interrupted');
 function spread(pos){
  let distance=0;
  sc.drawMedaka(s,school,{...pos,hash:18},2.5,s.worldTick,360,576,null,(_,x,y)=>{
   distance+=Math.hypot(x-pos.x*360,y-pos.y*576);
  });
  return distance;
 }
 const base=spread(lake),far={...lake,x:2.6};
 sc.selectAt(lake,null);sc.selectAt(lake,null);
 a.equal(points.length,2);a.equal(sc.natureTaps.length,1);
 sc.phase+=.5;
 a.ok(spread(lake)>base*1.2);
 a.ok(Math.abs(spread(far)-base)<.001);
 a.equal(sc.natureLook({x:2.05,y:.56}).side,1);
 a.equal(sc.natureLook({x:1,y:.56}),undefined);
 const c=createCanvas(1200,576).getContext('2d');
 sc.paintTapRings(c,360,576);
 a.ok(c.getImageData(765,300,90,45).data.some(v=>v));
 sc.phase+=1.5;sc.updateNatureTaps(s);
 a.equal(sc.natureTaps,null);a.equal(spread(lake),base);
 a.equal(JSON.stringify(s),before);
});
test('butterflies lift from actual grass in calm daylight, never as a journal or reward event',()=>{
 const {s,sc}=game(),before=JSON.stringify(s);
 sc.selectAt({x:.49,y:.4},null);a.equal(sc.natureTaps,undefined);
 sc.selectAt(plant,null);a.equal(sc.natureTaps[0].kind,'flutter');
 sc.phase+=.7;sc.selectAt(plant,null);
 a.equal(sc.natureTaps.length,1);
 sc.paintTapAir(createCanvas(360,576).getContext('2d'),360,576);
 a.equal(JSON.stringify(s),before);
 sc.phase+=2;sc.updateNatureTaps(s);
 s.worldTick=4350;sc.selectAt(plant,null);a.equal(sc.natureTaps,null);
 s.worldTick=3800;s.weather.kind='rain';sc.selectAt(plant,null);a.equal(sc.natureTaps,null);
});
test('tapping wet branches preserves selection, dry trunks stay still and snowy branches shed powder',()=>{
 const {s,sc}=game(),selected=[];
 const tree={x:.64,y:.77,id:'zelkova-1'},point={x:.64,y:.55},hit={kind:'patch',id:tree.id};
 s.world.trees=[tree];sc.onSelect=(kind,id)=>selected.push([kind,id]);
 sc.selectAt(point,hit);a.equal(sc.natureTaps,undefined);
 s.weather.lastRainEnd=s.worldTick-10;
 sc.selectAt(tree,hit);a.equal(sc.natureTaps,undefined);
 sc.selectAt(point,hit);a.equal(sc.natureTaps[0].kind,'drops');
 const c=createCanvas(360,576).getContext('2d');
 sc.phase+=.55;sc.paintTapAir(c,360,576);
 a.ok(c.getImageData(208,300,50,120).data.some(v=>v));
 sc.phase+=1;sc.updateNatureTaps(s);
 s.worldTick=11130;s.patches.forEach(p=>p.snowWater=10*p.exposure);
 sc.selectAt(point,hit);a.equal(sc.natureTaps[0].kind,'powder');
 a.deepEqual(selected,Array.from({length:4},()=>[hit.kind,hit.id]));
});
test('frozen or hidden scenes, accepted overlap choices and reduced motion suppress nature taps',()=>{
 const {s,sc}=game();
 for(const key of ['editing','inspector','carry','paused','inputLocked']){
  sc[key]=true;sc.selectAt(lake,null);a.equal(sc.natureTaps,undefined);sc[key]=false;
 }
 sc.onOverlap=()=>true;sc.selectAt(lake,null,[{},{}]);a.equal(sc.natureTaps,undefined);
 sc.selectAt(lake,{kind:'pet',id:s.individuals[0].id});a.equal(sc.natureTaps,undefined);
 sc.selectAt(lake,null);a.ok(sc.natureTaps);
 s.settings.reducedMotion=true;sc.updateNatureTaps(s);a.equal(sc.natureTaps,null);
 sc.selectAt(lake,null);sc.selectAt(plant,null);a.equal(sc.natureTaps,null);
 s.settings.reducedMotion=false;
 s.worldTick=10800+870;s.environment.climate='C03';a.ok(!F.World.liquidLake(s));
 sc.selectAt(lake,null);a.equal(sc.natureTaps,null);
});
test('forest view keeps the ripple and nearby creature response without opening a card',()=>{
 const {s,sc}=game(),before=JSON.stringify(s);
 sc.dialogueEnabled=()=>false;
 sc.onSelect=()=>a.fail('unexpected selection');
 sc.camera={scale:1};
 sc.touchNature(lake,null);a.equal(sc.natureTaps,undefined);
 sc.forestView=true;
 sc.beginCreatureTaps(s);
 sc.critter('frog','near',lake.x*sc.w,lake.y*sc.h,8,{water:true});
 sc.critter('frog','far',lake.x*sc.w+95,lake.y*sc.h,8,{water:true});
 sc.touchNature(lake,null);
 a.equal(sc.natureTaps[0].kind,'ring');
 a.ok(sc.creatureTaps.get('frog','near'));a.equal(sc.creatureTaps.get('frog','far'),null);
 sc.phase+=.35;
 const ink=createCanvas(1200,580).getContext('2d');
 sc.paintTapRings(ink,360,576);
 const clip=sc.rippleClip.path;
 sc.paintTapRings(ink,360,576);a.equal(sc.rippleClip.path,clip);
 sc.paintTapRings(ink,345,552);a.notEqual(sc.rippleClip.path,clip);
 sc.phase+=2;sc.updateNatureTaps(s);
 a.equal(sc.natureTaps,null);
 a.equal(JSON.stringify(s),before);
});
test('one transient greeting follows the stroke, settles and respects reduced motion',()=>{
 const {s,sc}=game(),before=JSON.stringify(s),id=s.individuals[0].id;
 sc.forestView=true;
 sc.greetFriend(id);sc.phase+=.2;sc.updateGreeting(s);
 a.ok(sc.viewGreeting.amount>0);
 sc.greetFriend(id,.6);sc.phase+=.16;sc.updateGreeting(s);
 const q=sc.viewGreeting;
 a.ok(q.lean>0);sc.greetFriend(id,-.6);sc.phase+=.16;sc.updateGreeting(s);
 a.equal(q,sc.viewGreeting);a.ok(q.lean<0);
 sc.phase+=.55;sc.updateGreeting(s);a.equal(sc.viewGreeting,null);
 a.equal(JSON.stringify(s),before);
 s.settings.reducedMotion=true;sc.greetFriend(id);sc.touchNature(lake,null);
 a.equal(sc.viewGreeting,null);a.equal(sc.natureTaps,undefined);
});
