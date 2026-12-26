const {test}=require('node:test');
const assert=require('node:assert/strict');
const {createCanvas,loadImage}=require('@napi-rs/canvas');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const web=path.resolve(__dirname,'../../app/src/main/assets/web');
const F=require(web+'/engine.js');
const FX=require(web+'/world-effects.js');
const Admin=require(web+'/admin.js');

function state(t){
 const s=F.create(0,4);
 s.worldTick=t;
 s.environment.calendar.start=0;
 Object.assign(s.weather,{kind:'sun',wind:0,intensity:0,transition:0});
 return s;
}

test('thin ice grows inward from the painted shore and spring thaw leaves ice in the middle',async()=>{
 const art=await loadImage(path.join(web,'assets/forest/lake/lake-ice.png'));
 const sample=(amount,thawing)=>{
  const bitmap=FX.partialLakeIce(art,amount,thawing);
  const ctx=bitmap.getContext('2d');
  const {data}=ctx.getImageData(0,0,bitmap.width,bitmap.height);
  let covered=0;for(let i=3;i<data.length;i+=4)covered+=data[i];
  return {center:data[(Math.floor(bitmap.height*.54)*bitmap.width+Math.floor(bitmap.width*.533))*4+3],covered};
 };
 const thin=sample(.22,false),growing=sample(.52,false),thaw=sample(.52,true);
 assert.ok(thin.covered>0&&thin.covered<growing.covered);
 assert.ok(thin.center<15&&growing.center<50);
 assert.ok(thaw.center>200,'the last ice stays in the center');
 assert.ok(sample(.18,true).covered<thaw.covered);
});

test('lake illumination fades around the existing morning, dusk and night clock boundaries',()=>{
 const light=t=>FX.lakeLightProfile(state(t));
 assert.equal(light(0).morning,0);assert.equal(light(90).morning,1);
 assert.ok(light(178).morning>light(182).morning);
 assert.equal(light(360).morning,0);assert.equal(light(360).wash,0);assert.equal(light(360).moon,0);
 assert.ok(light(538).wash<light(542).wash);
 assert.equal(light(570).wash,1);assert.equal(light(570).dusk,1);
 assert.ok(light(597).wash>light(602).wash);
 assert.ok(light(620).moon<light(670).moon);
 assert.ok(light(1138).moon>light(1142).moon);
 assert.equal(light(1150).moon,0);
});

test('one moon per night, eight-night cycle, and saves keep the same phase with a shifted calendar',()=>{
 assert.deepEqual(Array.from({length:9},(_,i)=>FX.lakeLightProfile(state(750+1200*i)).phase),[1,2,3,4,5,6,7,0,1]);
 assert.equal(FX.lakeLightProfile(state(9150)).moon,0);
 const s=state(2000);s.environment.calendar.start=1000;
 const first=FX.lakeLightProfile(s).phase;
 s.worldTick=2280;
 assert.equal(FX.lakeLightProfile(s).phase,first);
 assert.equal(FX.lakeLightProfile(F.migrate(JSON.parse(JSON.stringify(s)))).phase,first);
 s.worldTick+=1200;
 assert.equal(FX.lakeLightProfile(s).phase,(first+1)%8);
});

test('visual weather transitions suppress glints, reduced motion is still, and the sunset image preserves shore colors',async()=>{
 const s=state(570),quiet=FX.lakeLightProfile(s);
 s.weather.kind='cloud';
 const cloud=FX.lakeLightProfile(s);
 assert.ok(cloud.dusk>0&&cloud.dusk<quiet.dusk);
 s.weather.kind='rain';s.weather.intensity=100;
 assert.ok(FX.lakeLightProfile(s).wash<cloud.wash);assert.equal(FX.lakeLightProfile(s).dusk,0);
 Object.assign(s.weather,{kind:'sun',wind:60,intensity:0});
 assert.ok(FX.lakeLightProfile(s).dusk<quiet.dusk);
 const lake=F.World.LAKE,assets=await Promise.all(['lake-floor.png','lake-dusk.webp'].map(f=>loadImage(web+'/assets/forest/lake/'+f)));
 const view=createCanvas(405,432),c=view.getContext('2d');
 s.weather.wind=0;s.settings.reducedMotion=true;
 function render(t){
  c.clearRect(0,0,405,432);c.save();c.translate(-189,72);
  FX.lakeLight(c,s,lake,180,288,t,...assets);c.restore();
  return c.getImageData(0,0,405,432).data;
 }
 const before=JSON.stringify(s),still=render(0);
 const unlit=createCanvas(405,432),base=unlit.getContext('2d');
 base.drawImage(assets[0],0,0,405,432);
 for(const offset of [(32*405+83)*4,(32*405+323)*4]){
  const reference=base.getImageData(0,0,405,432).data;
  assert.ok(still.slice(offset,offset+3).every((v,i)=>Math.abs(v-reference[offset+i])<13));
 }
 assert.ok(still[((233*405+216)*4)+3]>0);
 assert.deepEqual(still,render(3.2));
 assert.equal(JSON.stringify(s),before);
 s.settings.reducedMotion=false;
 assert.notDeepEqual(render(0),render(3.2));
});

test('moon ripples keep the disk continuous and reuse animation frames',()=>{
 const s=state(4350),view=createCanvas(360,576),c=view.getContext('2d'),lake=F.World.LAKE;
 let reflection,draws;
 const draw=c.drawImage.bind(c);
 c.drawImage=(art,...args)=>{draws++;reflection=art;draw(art,...args);};
 const render=t=>{
  draws=0;c.clearRect(0,0,360,576);c.save();c.translate(-540,0);
  FX.lakeLight(c,s,lake,360,576,t,view);c.restore();
  assert.equal(draws,1);
  return reflection;
 };
 const first=render(0),next=render(1);
 assert.notEqual(next,first);
 assert.equal(render(5),first);
 const center=first.getContext('2d').getImageData(48,30,1,36).data;
 for(let i=3;i<center.length;i+=4)assert.ok(center[i]>90);
 s.settings.reducedMotion=true;
 assert.equal(render(3),first);
});

test('meadow moon uses the liquid footprint and isolates real sip ripples to their basin',()=>{
 const s=state(4350),calls=[];
 const surfaces=require(web+'/surfaces.js');
 const source=fs.readFileSync(web+'/scene.js','utf8');
 const scope={Forest:F,ForestSurfaces:surfaces,ForestEffects:{...FX,puddleMoon(c,shape,light,time,wind,rings){
  calls.push({shape,light,time,wind,rings});
  FX.puddleMoon(c,shape,light,time,wind,rings);
 }}};
 const Scene=vm.runInNewContext(source+'\nForestScene',scope);
 const scene=Object.assign(Object.create(Scene.prototype),{phase:10.25,tickAt:10,rememberPick(){}});
 const pools=[
  {id:'meadow-puddle-1',x:.27,y:.19,rx:.23,ry:.057,capacity:8.4,water:8.4,seed:.7},
  {id:'meadow-puddle-2',x:.81,y:.19,rx:.23,ry:.057,capacity:8.4,water:1.4,seed:2.6},
  {id:'meadow-puddle-3',x:.55,y:.39,rx:.24,ry:.056,capacity:8.4,water:0,seed:4.5},
 ];
 s.weather.wind=25;
 const p=s.individuals[0];
 Object.assign(p,{x:.41,y:.24,motion:{tick:s.worldTick,kind:'drink',rainSip:'drink',water:.16,meadowSip:pools[0].id}});
 const other={...p,motion:{tick:s.worldTick,kind:'drink',rainSip:'drink',water:.2,sipX:pools[1].x}};
 s.individuals.push(other);
 const image=createCanvas(420,320),c=image.getContext('2d');
 const draw=()=>{
  calls.length=0;c.clearRect(0,0,420,320);
  scene.drawMeadowPuddles(c,360,576,s,null,pools);
  return c.getImageData(0,0,420,320).data;
 };
 const original=JSON.stringify(s),night=draw();
 assert.equal(JSON.stringify(s),original);
 assert.equal(calls.length,2);
 assert.equal(calls[0].light.phase,4);
 assert.ok(calls[0].shape.rx>calls[1].shape.rx&&calls[0].wind>0);
 assert.deepEqual(calls.map(v=>v.rings.length),[1,0]);
 assert.equal(calls[0].rings[0].age,.25);
 s.weather.kind='cloud';
 const cloud=draw();
 assert.equal(calls.length,0);
 let changed=0;
 for(let i=0;i<night.length;i+=4){
  if(night[i]===cloud[i]&&night[i+1]===cloud[i+1]&&night[i+2]===cloud[i+2]&&night[i+3]===cloud[i+3])continue;
  const x=i/4%420,y=Math.floor(i/(4*420));
  assert.ok(y<150&&((x>20&&x<175)||(x>257&&x<324)));
  changed++;
 }
 assert.ok(changed>40);
 s.weather.kind='sun';s.settings.reducedMotion=true;
 const still=draw();
 assert.ok(calls.every(v=>v.wind===0&&v.rings.length===0));
 scene.phase+=.37;
 assert.deepEqual(draw(),still);
 s.settings.reducedMotion=false;s.worldTick+=2;
 draw();assert.ok(calls.every(v=>v.rings.length===0));
 s.individuals.pop();
 for(const area of F.World.ADMIN_AREAS.slice(0,-1))Admin.run(F,s,'area',area,true);
 s.environment.climate='C03';
 s.environment.calendar.start=s.worldTick-3*F.Environment.SEASON_LEN-700;
 F.World.updateIce(s);
 // 1.3.222: 바람들판 웅덩이는 한겨울에도 얼지 않는다. 달빛도 그대로 비친다.
 assert.ok(!F.MeadowPuddles.frozen(s,F.MeadowPuddles.active(s)[0]));
 draw();assert.ok(calls.length>0);
 delete s.world.lake.ice;s.worldTick=360;s.environment.calendar.start=0;
 draw();assert.equal(calls.length,0);
});

test('a water-only sunset overlay leaves the new bank visible even at full dusk',()=>{
 const s=state(570),view=createCanvas(405,432),scene=view.getContext('2d');
 const bank=createCanvas(405,432),water=createCanvas(405,432);
 bank.getContext('2d').fillStyle='#ddd3ad';
 bank.getContext('2d').fillRect(0,0,405,432);
 water.getContext('2d').fillStyle='#d4947d';
 water.getContext('2d').fillRect(120,120,150,200);
 assert.equal(FX.lakeLightProfile(s).wash,1);
 scene.translate(-189,72);
 assert.equal(FX.lakeLight(scene,s,F.World.LAKE,180,288,0,bank,()=>water,true),true);
 assert.deepEqual([...scene.getImageData(30,35,1,1).data],[221,211,173,255]);
 assert.ok(scene.getImageData(136,130,1,1).data[1]<180);
});
