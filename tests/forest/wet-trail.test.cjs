const {test}=require('node:test'),a=require('node:assert/strict'),{createCanvas}=require('@napi-rs/canvas');
const F=require('../../app/src/main/assets/web/engine'),Rain=require('../../app/src/main/assets/web/after-rain');
const {wetContact,wetWalk,wetGround}=require('../../app/src/main/assets/web/friend-nature');
const source=require('node:fs').readFileSync(require.resolve('../../app/src/main/assets/web/scene.js'),'utf8');
const {motionPlacement,onRock}=require('node:vm').runInNewContext(source+'\nForestScene.prototype',{Forest:F});

function fixture(source){
 const s=F.create(0,189),p=s.individuals[0],w=360,h=576;
 s.started=true;s.worldTick=100;
 const scene={w,h,ctx:createCanvas(w,h).getContext('2d'),state:()=>s,petSize:()=>39,motionPlacement,onRock};
 const patch=s.patches.find(z=>z.id==='crevice');patch.rainPocket=1.2;
 const g=F.Objects.scale(s,'spring'),pool=source==='puddle'?Rain.rainPool(s,patch):null;
 const spring=source==='spring'?{cx:s.spring.x*w+4*g,cy:s.spring.y*h+5*g,g,level:1}:null;
 const start=pool?.point||F.Objects.region(s,'spring','splash');
 Object.assign(p,{x:start.x,y:start.y,motion:{tick:s.worldTick,kind:'splash',distance:0}});
 return {scene,s,p,pool,spring,start};
}
function walk({s,p}){
 s.worldTick++;
 const step=F.Space.stepDirectly(s,p,{x:p.x,y:p.y+.04});
 a.equal(step?.kind,'walk');
 p.motion={...step,tick:s.worldTick};
}
function assertOutside(q,spring,scene){
 const dx=q.x*scene.w-spring.cx+(spring.flip?-7:7)*spring.g,dy=q.y*scene.h-spring.cy;
 a.ok(Math.hypot(dx/(66*spring.g),dy/(40*spring.g))>1,'no step hidden under the stone basin');
}
function leave(source,hz){
 const f=fixture(source),{scene,s,p,pool,spring,start}=f,before=JSON.stringify(s);
 for(const fraction of [.2,.25,.25,.5]){
  wetContact(scene,s,p,s.worldTick+fraction,pool,spring);
  wetWalk(scene,s,p,fraction);
 }
 a.equal(scene.wetSteps.marks.length,0);
 a.equal(JSON.stringify(s),before);
 for(let tick=0;tick<4;tick++){
  walk(f);
  const snapshot=JSON.stringify(s);
  for(let i=0;i<hz;i++){
   const fraction=i/hz;
   wetGround(scene,s,s.worldTick+fraction);
   wetWalk(scene,s,p,fraction);
   wetWalk(scene,s,p,fraction);
  }
  a.equal(JSON.stringify(s),snapshot);
 }
 const {marks,feet}=scene.wetSteps;
 a.equal(feet.size,0);
 a.deepEqual(marks.map(q=>q.side),[-1,1,-1,1,-1]);
 a.ok(marks[0].at>101.25,'first step still in water');
 if(spring)for(const q of marks)assertOutside(q,spring,scene);
 for(const [i,q] of marks.entries()){
  a.equal(Math.sign(q.x-start.x),-q.side);
  a.ok(!i||q.y>marks[i-1].y&&q.at>marks[i-1].at&&q.strength<marks[i-1].strength);
 }
 return f;
}
for(const source of ['spring','puddle'])test(source+' prints follow real route samples at both 4 and 60 fps, without duplicate steps',()=>{
 const low=leave(source,4),high=leave(source,60);
 a.deepEqual(low.scene.wetSteps.marks,high.scene.wetSteps.marks);
});
test('the last step depends on footfall time, even when a slow frame arrives after expiry',()=>{
 for(const source of ['spring','puddle'])for(const hz of [4,60])for(const beat of [.70,.74]){
  const f=fixture(source),{scene,s,p,pool,spring}=f;
  // Approach the outside of the full stone rim before the timed step.
  if(spring)p.y+=.04;
  wetContact(scene,s,p,100+beat,pool,spring);
  for(s.worldTick=101;s.worldTick<109;s.worldTick++)wetGround(scene,s,s.worldTick);
  walk(f);
  // The second foot lands at 110.72, first seen at 110.75 on the slow screen.
  for(let i=0;i<hz;i++){
   wetGround(scene,s,s.worldTick+i/hz);
   wetWalk(scene,s,p,i/hz);
  }
  const marks=scene.wetSteps?.marks||[];
  a.equal(marks.length,beat===.74?1:0,source+' '+hz+'fps '+beat);
  if(marks.length)a.ok(Math.abs(marks[0].at-110.72)<1e-8);
  s.worldTick++;wetGround(scene,s,s.worldTick);
  a.ok(!scene.wetSteps?.feet.size);
 }
});
test('the same splash beat cannot wet earlier steps or reset a partly used trail',()=>{
 const f=fixture('spring'),{scene,s,p,spring}=f;
 p.y+=.04;walk(f);
 wetContact(scene,s,p,101.8,null,spring);wetWalk(scene,s,p,.9);
 a.equal(scene.wetSteps.marks.length,0);
 walk(f);wetWalk(scene,s,p,.3);
 a.equal(scene.wetSteps.marks.length,1);
 wetContact(scene,s,p,101.8+1e-12,null,spring);wetWalk(scene,s,p,.3);
 a.equal(scene.wetSteps.marks.length,1);
});
test('wet prints fade on the canvas, expire, and leave the world and drawing context intact',()=>{
 const {scene,s}=leave('puddle',4),{ctx,w,h}=scene,before=JSON.stringify(s);
 ctx.globalAlpha=.75;
 const alpha=ctx.globalAlpha,matrix=ctx.getTransform().toString();
 function opacity(t){
  ctx.clearRect(0,0,w,h);
  wetGround(scene,s,s.worldTick+t);
  a.equal(ctx.getTransform().toString(),matrix);a.equal(ctx.globalAlpha,alpha);
  const rgba=ctx.getImageData(0,0,w,h).data;
  let total=0;for(let i=3;i<rgba.length;i+=4)total+=rgba[i];
  return total;
 }
 const fresh=opacity(1),faint=opacity(3);
 a.ok(fresh>faint&&faint>0);
 a.equal(opacity(6),0);a.equal(scene.wetSteps,null);
 a.equal(JSON.stringify(s),before);
});
test('an absent or frozen source cannot wet feet',()=>{
 const {scene,s,p,spring}=fixture('spring');
 wetContact(scene,s,p,100,null,null);
 wetContact(scene,s,p,100,null,{...spring,frozen:true});
 a.ok(!scene.wetSteps);
});
test('no prints without current walking motion on dry walkable ground',()=>{
 const guards={
  paused:f=>{f.scene.paused=true;},
  stale:f=>f.p.motion.tick--,stationary:f=>{f.p.motion.distance=0;},idle:f=>{f.p.motion.kind='idle';},
  carried:f=>{f.scene.carry={id:f.p.id};},mounted:f=>{f.p.mounted=true;},inactive:f=>{f.p.active=false;},
  perch:f=>{f.p.stroll={perch:true};},rock:f=>{f.scene.onRock=()=>true;},
  snow:f=>Object.assign(f.scene,{groundSnowLayer:true,snowPrintOpacity:()=>1}),
  expired:f=>{f.s.worldTick+=10;f.p.motion.tick=f.s.worldTick;}
 };
 for(const [label,guard] of Object.entries(guards)){
  const f=fixture('spring'),{scene,s,p,spring}=f;
  wetContact(scene,s,p,100,null,spring);
  p.y+=.04;walk(f);guard(f);
  wetGround(scene,s,s.worldTick+.9);wetWalk(scene,s,p,.9);
  a.equal(scene.wetSteps?.marks.length||0,0,label);
 }
});
test('quiet modes, a new layout, a different save or a time jump clear existing marks',()=>{
 for(const change of [
  f=>{f.s.settings.reducedMotion=true;},f=>{f.scene.inspector=true;},f=>{f.scene.editing=true;},
  f=>{f.s.offline=true;},f=>{f.scene.streamPreview={active:true};},f=>{f.s.previewTime=1;},
  f=>{f.s.layoutRevision++;},f=>{f.s.deviceId='other';},f=>{f.s.worldTick-=4;},f=>{f.s.worldTick+=12;}
 ]){
  const f=fixture('spring'),{scene,s,p,spring}=f;
  wetContact(scene,s,p,100,null,spring);walk(f);wetWalk(scene,s,p,.9);walk(f);wetWalk(scene,s,p,.9);
  a.ok(scene.wetSteps.marks.length);
  change(f);wetGround(scene,s,s.worldTick+.9);
  a.equal(scene.wetSteps,null,String(change));
 }
});

test('a low frame rate still catches the last footfall of a running tick',()=>{
 function run(hz){
  const {s,p,pool,scene}=fixture('puddle');
  wetContact(scene,s,p,100,pool,null);
  s.weather.wind=67;
  for(let i=0;i<3;i++){
   s.worldTick++;
   const step=F.Space.stepDirectly(s,p,{x:p.x,y:p.y+.10});
   a.equal(step.kind,'run');a.equal(step.duration,1);
   p.motion={...step,tick:s.worldTick};
   for(let n=0;n<hz;n++){
    wetGround(scene,s,s.worldTick+n/hz);wetWalk(scene,s,p,n/hz);
   }
  }
  return scene.wetSteps.marks;
 }
 const slow=run(4);
 a.ok(slow.some(q=>q.at===101.875));a.deepEqual(slow,run(60));
});
