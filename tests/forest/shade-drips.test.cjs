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

function wetTouch(){
 const s=rain();
 Admin.run(F,s,'weather','cloud');
 F.advance(s,11);
 const clock={},active=t=>D.frame(clock,s,{...shape,t,interactive:true});
 const frame=active(1),tip=frame.tips[1];
 assert.ok(tip,'a visible wet leaf keeps a bead after the sky clears');
 const walker={id:'walker',x:tip.from.x,y:tip.from.y+2,rx:4,ry:4,feet:tip.from.y+24,walk:1};
 return {s,clock,active,frame,tip,walker};
}

test('a resting crown cannot release a bead; a brushing walker releases it and the swept path touches the second crown',()=>{
 const {s,clock,active,frame,tip,walker}=wetTouch(),snapshot=F.clone(s);
 const still=D.brush(clock,frame,[{...walker,walk:0}]);
 assert.ok(still.air.some(q=>q.bead));
 assert.ok(!still.air.some(q=>q.from));
 const flight=flying(D.brush(clock,frame,[walker]));
 assert.ok(flight);
 const receiver={id:'friend',x:flight.from.x+2,y:flight.from.y+(flight.end.y-flight.from.y)*.32,
  rx:5,ry:4,feet:flight.end.y+3,walk:0};
 const hit=D.brush(clock,active(1.44),[walker,receiver]);
 assert.ok(hit.air.some(q=>q.burst),'the segment finds the crown between displayed frames');
 assert.equal(hit.contacts.length,0);
 assert.equal(D.reaction(clock,walker.id,walker.x),null);
 assert.equal(D.reaction(clock,receiver.id,receiver.x).blink,true);
 assert.equal(active(1.8).tips.some(q=>q.key===tip.key),false);
 assert.deepEqual(s,snapshot);
});

test('a released bead that misses a crown makes a real ground contact and clears on reduced motion',()=>{
 const {s,clock,active,frame,walker}=wetTouch();
 const flight=flying(D.brush(clock,frame,[walker]));
 assert.ok(flight);
 const friend={id:'away',x:flight.end.x+25,y:flight.end.y-9,rx:5,ry:5,feet:flight.end.y+10,walk:0};
 const impact=D.brush(clock,active(1.52),[friend]);
 assert.equal(impact.contacts.length,1);
 assert.equal(impact.contacts[0].kind,flight.end.kind);
 assert.equal(D.reaction(clock,friend.id,friend.x),null);
 s.settings.reducedMotion=true;
 const reduced=active(1.55);
 assert.equal(reduced.tips,undefined);
 assert.deepEqual(D.brush(clock,reduced,[walker]),{air:[],contacts:[]});
});

test('a wet shade naturally releases a few drops in a live calm spell after rain',()=>{
 const s=rain(80,125),memory={},released=new Map();
 Admin.run(F,s,'weather','cloud');

 for(let second=0;second<58;second++){
  if(second>0)F.step(s);
  const before=F.clone(s);
  for(let frame=0;frame<15;frame++){
   const offscreen=second>=24&&second<26;
   const view=offscreen?{x0:1.1,x1:1.4,y0:0,y1:1}:shape.view;
   const shade=D.frame(memory,s,{...shape,view,t:second+frame/15});
   if(second>=10&&flying(shade))released.set(flying(shade).from,second);
   if(second>=53)assert.equal(shade.air.length,0);
  }
  assert.deepEqual(s,before);
 }
 assert.ok(released.size>=1&&released.size<=3);
 assert.ok([...released.values()].every(age=>age>=10&&age<53));
});
