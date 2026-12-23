const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const web=__dirname+'/../../app/src/main/assets/web/',F=require(web+'engine.js');
const Art=require(web+'creature-art.js'),Condition=require(web+'friend-condition.js');
const {createCanvas}=require('@napi-rs/canvas');

function fixture(){
 const s=F.create(),p=s.individuals[0],canvas=createCanvas(420,690),marks=[];
 Object.assign(p,{species:'ridley',visualStage:2,active:true,x:.5,y:.5});
 canvas.getBoundingClientRect=()=>({width:420,height:690});canvas.addEventListener=()=>{};
 function mark(c,k,{x=0,y=0,size,honey}){const pt=c.getTransform().transformPoint({x,y});marks.push({k,x:pt.x,y:pt.y,size,honey});}
 const env=vm.createContext({Forest:F,ForestSurfaces:require(web+'surfaces.js'),ForestCamera:require(web+'camera.js'),
  ForestFriendship:require(web+'friendship.js'),ForestRig:{draw(){}},
  ForestFriendCondition:Condition,MadiMotion:require(web+'madi-motion.js'),
  ForestNeolbi:require(web+'neolbi.js'),ForestSuperbum:require(web+'superbum.js'),
  ForestCreatureArt:{puff(c,k,opt){mark(c,k,opt);Art.puff(c,k,opt);},leafMite(c,a,opt){mark(c,opt.kind,opt);},neighbour(c,a,k,opt){mark(c,k,opt);},
   silk(){marks.push({k:'silk'});},honeydew(){marks.push({k:'honeydew'});}},
  ResizeObserver:class{observe(){}},devicePixelRatio:1,requestAnimationFrame(){},
  document:{querySelector:()=>null,createElement:()=>createCanvas(1,1)}});
 const Scene=vm.runInContext(fs.readFileSync(web+'scene.js','utf8')+'\nForestScene',env);
 const sc=new Scene(canvas,()=>s);
 const frame=(phase,side=1)=>{
  marks.length=0;sc.phase=phase;sc.facing={[p.id]:side};
  sc.pet(p,p,'idle',phase,false);
  sc.leafNeighbours(p,p,phase);
  return marks.slice();
 };
 const add=(kind,density,honey=0)=>s.objects.creatures.groups.push({kind,host:p.id,density,honey});
 return {s,p,sc,frame,add,marks};
}
test('Leaf guests follow the facing of the host and hold their pose with reduced motion',()=>{
 const {s,p,sc,frame,add}=fixture();
 s.settings.reducedMotion=true;
 add('mite',58);add('mealy',58,22);
 const before=JSON.stringify(s),right=frame(1),left=frame(1,-1);
 assert.deepEqual(right,frame(3));
 assert.equal(JSON.stringify(s),before);
 for(const k of ['mite','mealy']){
  const a=right.find(q=>q.k===k),b=left.find(q=>q.k===k);
  assert.ok(Math.abs(a.x+b.x-2*p.x*sc.w)<.01,k+' follows the leaf');
  assert.ok(Math.abs(a.y-b.y)<.01,k+' keeps its height');
 }
});
test('Each colony has one face at every density and the cotton puff carries only its own honeydew',()=>{
 const {s,frame,add}=fixture();
 assert.deepEqual(frame(1),[]);
 add('mite',9);add('mealy',9,9);
 const low=frame(1);
 for(const density of [20,40,58,96]){
  for(const g of s.objects.creatures.groups){g.density=density;if(g.kind==='mealy')g.honey=17;}
  const current=frame(1);
  assert.deepEqual(current.map(m=>m.k),['mite','mealy']);
  assert.ok(current.every((m,i)=>m.size>low[i].size&&m.size<10));
  assert.ok(current[0].honey<10&&current[1].honey===17);
  assert.ok(Math.hypot(current[1].x-current[0].x,current[1].y-current[0].y)>current[0].size);
 }
});

test('Soft guests are distinct, animated, stationary in reduced motion, and restore their paint state',()=>{
 const frames=new Set();
 function draw(kind,phase,still,honey=0){
  const c=createCanvas(96,96).getContext('2d');
  c.translate(48,53);c.globalAlpha=.75;
  const before=c.getTransform().toString();
  Art.puff(c,kind,{size:60,phase,still,honey});
  assert.equal(c.getTransform().toString(),before);
  assert.ok(Math.abs(c.globalAlpha-.75)<.01);
  const pixels=Buffer.from(c.getImageData(0,0,96,96).data);
  assert.ok(pixels.some((a,i)=>i%4===3&&a>130));
  return pixels;
 }
 for(const kind of ['mite','mealy','gnat','bud']){
  const still=draw(kind,1,true);
  assert.ok(still.equals(draw(kind,9,true)));
  assert.ok(!draw(kind,.4,false).equals(draw(kind,3,false)));
  for(const earlier of frames)assert.ok(!earlier.equals(still));
  frames.add(still);
 }
 assert.ok(!draw('mealy',1,true,9).equals(draw('mealy',1,true,10)));
});

test('A gnat site shows a single sleepy seed until adults emerge, with no double beside an exposed friend',()=>{
 const {s,p,sc,marks}=fixture();
 Object.assign(s,{mode:'game',worldTick:1383,started:true});
 Object.assign(p,{B:55,nutrition:55,energy:80});
 const site=F.Creatures.sites(s)[0].id;
 F.Creatures.arrive(s,{kind:'gnat',site});
 const {gnat:g}=F.Creatures.inSoil(s,site);
 Object.assign(g,{eggs:12,larvae:40,adults:0});
 const render=()=>{
  s.worldTick++;marks.length=0;
  const before=JSON.stringify(s);
  sc.drawCreatures(null);
  assert.equal(JSON.stringify(s),before);
  return marks.map(q=>q.k);
 };
 assert.deepEqual(render(),['bud']);
 g.adults=40;
 assert.deepEqual(render(),['gnat']);
 g.rootExposure={[p.id]:F.Creatures.GNAT.LONG_EXPOSURE};
 assert.deepEqual(render(),[]);
 assert.ok(Condition.read(s,p).wings);
 g.adults=0;
 assert.deepEqual(render(),[]);
 assert.equal(Condition.read(s,p).wings,false);
 p.B=8;
 assert.deepEqual(render(),['bud']);
});

test('Leaf guests stay with a seated back when the camera moves after a turn',()=>{
 const {s,p,sc,frame,add,marks}=fixture();
 s.settings.reducedMotion=true;
 add('mite',10);
 sc.assets.shelfBacks=createCanvas(640,320);
 const before=frame(1).find(q=>q.k==='mite');
 assert.ok(before&&sc.visual[p.id].leafGuests);
 function rear(dx,dy){
  sc.ctx.setTransform(1,0,0,1,dx,dy);
  assert.ok(sc.shelfBack(p,p));
  marks.length=0;
  sc.leafNeighbours(p,p,1);
  return marks.find(q=>q.k==='mite');
 }
 const first=rear(0,0),next=rear(23,17);
 assert.ok(Math.abs(next.x-first.x-23)<.01);
 assert.ok(Math.abs(next.y-first.y-17)<.01);
});

test('Zooming moves the same leaf guest to the margin without doubling it or covering the host',()=>{
 const {s,p,sc,marks,add}=fixture();
 Object.assign(s,{worldTick:1383});s.settings.reducedMotion=true;
 Object.assign(p,{B:55,nutrition:55,energy:80});s.climate.T=50;
 add('mite',35);
 sc.visual={};let distance=0;
 for(const px of [50,47,44,41,38,35,32,25,18]){
  const v=sc.visual[p.id]??(sc.visual[p.id]={});
  const ctx=sc.ctx;
  v.mapGuest=Condition.draw(ctx,Condition.read(s,p),p,48,1,true,px/48,false,F.Creatures.onLeaf(s,p.id));
  marks.length=0;sc.leafNeighbours(p,p,1);
  assert.equal(marks.length,1);
  assert.equal(marks[0].k,'mite');
  const dx=Math.abs(marks[0].x-p.x*sc.w);
  assert.ok(dx>distance,'continuous outward move at '+px);distance=dx;
 }
});

test('A receding colony stays within one leaf of its original perch on every rig',()=>{
 const {s,p,frame,add,sc,marks}=fixture();
 s.settings.reducedMotion=true;
 add('mite',80);
 const ctx=sc.ctx,normal={cause:null,temp:'적정',roots:false,burden:false};
 for(const [species] of F.SPECIES){
  p.species=species;
  const saved=JSON.stringify(s);
  const indicator=Condition.draw(ctx,normal,p,48,1,true,.24,false,{mite:{density:80}});
  const base=frame(1)[0];
  sc.visual[p.id].mapGuest=indicator;
  marks.length=0;
  sc.leafNeighbours(p,p,1);
  assert.equal(marks.length,1);
  const small=marks[0];
  assert.equal(small.k,'mite');
  assert.ok(small.size>base.size&&small.size<12,species);
  assert.ok(Math.hypot(small.x-base.x,small.y-base.y)<base.size,species);
  assert.equal(JSON.stringify(s),saved);
 }
});

test('Hover on the ground in front of low fronds, clear other rigs laterally and freeze when reduced',()=>{
 const c=createCanvas(320,220).getContext('2d'),original=Art.puff;
 c.translate(160,110);
 const guest={roots:true,wings:true,temp:'적정'};
 let stamp;
 Art.puff=(_,kind,opt)=>stamp={kind,...opt};
 try{
  for(const [species] of F.SPECIES){
   const pet={species,energy:70};
   const frame=(t,frozen=false)=>{
    stamp=null;Condition.draw(c,guest,pet,48,t,frozen);
    assert.equal(stamp.kind,'gnat');
    return stamp;
   };
   assert.deepEqual(frame(1,true),frame(9,true));
   for(let i=0;i<40;i++){
    const {x,y,size}=frame(i/8);
    assert.ok(size<7&&size>4);
    if(['madi','superbum'].includes(species))assert.ok(y>6&&x<24,species);
    else if(['jureong','duri','maria'].includes(species))assert.ok(x>29.5,species);
    else assert.ok(y<0&&x>14,species);
   }
  }
 }finally{Art.puff=original;}
});
