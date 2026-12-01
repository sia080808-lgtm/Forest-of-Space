const test=require('node:test');
const assert=require('node:assert/strict');
const F=require('../../app/src/main/assets/web/engine');
const Admin=require('../../app/src/main/assets/web/admin');
const R=require('../../app/src/main/assets/web/after-rain');
const D=require('../../app/src/main/assets/web/shade-drips');
const shape={w:360,h:576,view:{x0:0,x1:1,y0:0,y1:1}};

function rain(strength=55,ticks=59){
 const s=F.create(0,2045);
 s.started=true;s.worldTick=306;s.recruitment.nextAttempt=100000;
 Admin.run(F,s,'weather','rain');
 s.weather.intensity=strength;s.weather.wind=24;s.environment.windTarget=24;
 F.advance(s,ticks);
 F.valid(s);return s;
}
function frames(s,duration=8){
 const state={},result=[];
 for(let i=0;i<=duration*60;i++)result.push(D.frame(state,s,{...shape,t:i/60}));
 return result;
}
const flying=d=>d.air.find(q=>q.from);

test('rain darkens soil and rings only where a real puddle exists, with no game state changes',()=>{
 const moderate=rain(),heavy=rain(80,125);
 for(const [s,surfaces] of [[moderate,['soil']],[heavy,['soil','water']]]){
  const before=F.clone(s);
  const shade=F.Objects.patch(s,'shade');
  assert.equal(!!R.rainPool(s,shade),s===heavy);
  const samples=frames(s);
  assert.ok(samples.some(f=>f.air.some(q=>q.bead)));
  assert.ok(samples.some(f=>flying(f)));
  assert.deepEqual([...new Set(samples.flatMap(f=>f.contacts.map(c=>c.kind)))].sort(),surfaces);
  assert.deepEqual(s,before);
 }
});

test('a detached drop keeps its path when the leaf sways and finishing rain leaves only the wet soil',()=>{
 const s=rain(),memory={};
 let index=0,drop;
 while(!drop&&index<120){
  const f=D.frame(memory,s,{...shape,t:index++/60});
  drop=flying(f);
 }
 assert.ok(drop,'a drop is already in flight');
 Admin.run(F,s,'weather','cloud');
 const next=D.frame(memory,s,{...shape,t:index++/60});
 assert.deepEqual(flying(next).from,drop.from);
 assert.deepEqual(flying(next).end,drop.end);
 let contacted=false;
 for(let j=0;j<150;j++){
  const f=D.frame(memory,s,{...shape,t:index++/60});
  assert.ok(!f.air.some(q=>q.bead));
  contacted||=f.contacts.length>0;
 }
 assert.ok(contacted,'the detached drop finishes');
 const dried=D.frame(memory,s,{...shape,t:index/60});
 assert.deepEqual(dried.air,[]);
 assert.deepEqual(dried.contacts,[]);
 assert.ok(dried.stains.length>0,'the existing film has not dried yet');
 F.advance(s,180);
 const later=D.frame(memory,s,{...shape,t:index/60+3});
 assert.ok(later.stains.length===0||later.stains[0].wet<dried.stains[0].wet);
});

test('moving or previewing a shade, reopening the view and reduced motion discard old drops',()=>{
 const s=rain(),memory={};
 let index=0;
 for(;index<120;index++){
  if(flying(D.frame(memory,s,{...shape,t:index/60})))break;
 }
 assert.ok(index<120);
 index++;
 const original=F.Objects.patch(s,'shade');
 const oldX=original.x;
 const draft=D.frame(memory,s,{...shape,t:index++/60,editing:true});
 assert.deepEqual(draft,{air:[],stains:[],contacts:[]});
 F.layout(s,{shade:{x:.87,y:.72}});
 assert.notEqual(F.Objects.patch(s,'shade').x,oldX);
 const moved=D.frame(memory,s,{...shape,t:index++/60});
 assert.deepEqual(moved.air,[]);
 assert.deepEqual(moved.contacts,[]);
 assert.ok(moved.stains.length);
 const resumed=D.frame(memory,s,{...shape,t:200});
 assert.deepEqual(resumed.air,[]);
 assert.deepEqual(resumed.contacts,[]);
 s.settings.reducedMotion=true;
 const staticFrame=D.frame(memory,s,{...shape,t:200.5});
 assert.deepEqual(staticFrame.air,[]);
 assert.deepEqual(staticFrame.contacts,[]);
 assert.deepEqual(staticFrame.stains,resumed.stains);
 Admin.run(F,s,'weather','snow');
 assert.deepEqual(D.frame(memory,s,{...shape,t:201}),{air:[],stains:[],contacts:[]});
});

test('stronger rain emits drops more often while keeping one airborne drop per shade',()=>{
 function releases(s){
  const seen=new Set();
  for(const f of frames(s,12)){
   const inAir=f.air.filter(q=>q.from);
   assert.ok(inAir.length<=1);
   for(const {from} of inAir)seen.add(from);
  }
  return seen.size;
 }
 assert.ok(releases(rain(80,125))>releases(rain(35,100)));
});
