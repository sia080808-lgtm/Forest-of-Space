/* 1.3.216 호수 밖 이웃의 자세와 이동이 어긋나지 않는다.
   서 있거나 웅크린 칸으로 미끄러지지 않고, 달리는 칸에서는 폴짝 뛰며, 걷기 전에 제자리걸음을 하지 않는다. */
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const web=path.resolve(__dirname,'../../app/src/main/assets/web');
const F=require(web+'/engine');
const A=require(web+'/admin');
const South=require(web+'/south-neighbors');
const Bird=require(web+'/shore-bird');
const L=require(web+'/bamboo-life');
const W=F.World,E=F.Environment;

function garden(tick){
 const s=F.create(0,18);s.started=true;s.environment.tutorialDone=true;
 s.worldTick=Math.max(7201,tick);W.openLake(s);F.Shelter.discoverSouth(s);
 s.worldTick=tick;s.environment.calendar.start=0;s.climate.T=58;
 Object.assign(s.weather,{kind:'sun',wind:8,intensity:0,transition:0});
 return s;
}
const visit=(s,kind)=>South.visits(s,E.calendar(s)).find(q=>q.kind===kind);
const same=(p,q)=>Math.abs(p.x-q.x)<1e-9&&Math.abs(p.y-q.y)<1e-9;
const px=(p,q)=>Math.hypot((p.x-q.x)*360,(p.y-q.y)*576);

test('고슴도치는 엎드린 칸과 웅크린 칸으로 미끄러지지 않는다',()=>{
 const s=garden(16159),hedge=visit(s,'hedgehog');
 assert.ok(hedge);
 const at=age=>South.frame({},s,hedge,hedge.at+age,[],false);
 const start=at(.05);
 for(const age of [.3,.8,1.4]){
  const q=at(age);
  assert.equal(q.frame,0);
  assert.ok(same(q,start),`lying frame slid ${px(q,start).toFixed(1)}px at ${age}s`);
 }
 const walking=at(3.2);
 assert.ok([2,3].includes(walking.frame)&&px(walking,start)>2);
 const curled=at(25.05);
 for(const age of [25.4,26,26.8]){
  const q=at(age);
  if(!q)continue;
  assert.equal(q.frame,5);
  assert.ok(same(q,curled),`curled frame slid ${px(q,curled).toFixed(1)}px at ${age}s`);
 }
 assert.ok(px(curled,start)<.01,'the hedgehog curls up back where it came out');
});

test('청설모는 낙엽더미로 달릴 때 폴짝 뛰고, 선 칸으로는 나아가지 않는다',()=>{
 const s=garden(7276),event=visit(s,'squirrel'),pileAt={x:1.73,y:1.92};
 for(let i=0;i<5;i++)F.Litter.land(s,F.Litter.sectorOf(pileAt),pileAt);
 s.world.trees=[];
 const at=age=>South.frame({},s,event,event.at+age,[],false);
 const start=at(.05);
 assert.equal(at(.6).frame,0);
 assert.ok(same(at(.6),start),'the standing frame must not slide');
 let out=0,back=0;
 for(let age=1;age<5.2;age+=.05){const q=at(age);assert.equal(q.frame,3);out=Math.max(out,q.lift);}
 for(let age=17.1;age<22;age+=.05){const q=at(age);assert.equal(q.frame,3);back=Math.max(back,q.lift);}
 assert.ok(out>3&&back>3,`running frames need a hop (${out.toFixed(1)}, ${back.toFixed(1)})`);
 assert.equal(at(5.3).lift,0);
 const home=at(22.05);
 assert.equal(home.frame,4);
 assert.ok(same(at(22.6),home),'the squirrel has stopped before it sits up');
});

test('물가의 새는 선 칸으로 물에 미끄러져 들어가지 않고 날갯짓하며 건너간다',()=>{
 const s=F.create(0,18);
 s.started=true;W.openLake(s);
 Object.assign(s.weather,{kind:'sun',wind:9,transition:0});
 const base=1200+76+17;
 s.worldTick=base;s.climate.T=60;
 const route=Bird.site(s);
 assert.ok(route.bath);
 let hops=0,lift=0,last=null;
 for(let age=5.5;age<10;age+=.02){
  const q=Bird.visit(s,base+age,route,base);
  if(!q){last=null;continue;}
  const moved=last?px(q,last):0;
  if(q.cell===0)assert.ok(moved<.05,`the standing frame slid ${moved.toFixed(2)}px at ${age.toFixed(2)}s`);
  if(moved>.05){hops++;assert.ok([4,5].includes(q.cell));lift=Math.max(lift,q.lift);}
  last=q;
 }
 assert.ok(hops>20&&lift>5);
 s.settings.reducedMotion=true;
 for(let age=5.5;age<10;age+=.1){
  const q=Bird.visit(s,base+age,route,base);
  if(q)assert.ok([0,6].includes(q.cell)&&q.lift===0);
 }
});

test('두덕이는 발을 떼기 전에 제자리걸음을 하지 않고, 마지막 걸음은 가던 쪽을 본다',()=>{
 let s=F.create(11);
 s.started=true;s.environment.tutorialDone=true;s.recruitment.nextAttempt=1e9;
 for(const id of W.ADMIN_AREAS)A.run(F,s,'area',id,true);
 const t=s.worldTick,art=L.DUDEOGI_ART;
 const waiting={mode:'walk',since:t,at:t-20,x:1.4,y:-2.6,from:{x:1.4,y:-2.6},movedAt:t-1,heading:1};
 const still=L.dudeogiPose(s,waiting,.4);
 assert.equal(still.frame,art.idle);
 assert.equal(still.bob,0);
 const striding={...waiting,x:1.41,from:{x:1.4,y:-2.6},movedAt:t};
 for(const f of [.1,.5,.97]){
  const q=L.dudeogiPose(s,striding,f);
  assert.ok(art.walk.includes(q.frame),'a walking tick keeps its stride to the end');
 }
 const arriving={...striding,mode:'sniff',heading:-1};
 assert.equal(L.dudeogiPose(s,arriving,.4).heading,1,'the last step still faces the way it walks');
 assert.equal(L.dudeogiPose(s,arriving,.97).heading,-1,'the arrival heading applies once the step is done');
 assert.equal(L.dudeogiPose(s,{...arriving,movedAt:t-1},.4).heading,-1);
});

test('남쪽 숲 방문 동물도 발보다 앞에 뿌리내린 고사리 뒤에 선다(장면 배선)',()=>{
 const scene=require('node:fs').readFileSync(web+'/scene.js','utf8');
 assert.match(scene,/const southPoses=this\.southPoseNear=\[\]/);
 assert.match(scene,/\(this\.southPoseNear\?\?\[\]\)\.some\(/);
 assert.match(scene,/this\.paintSouthFernTips\(c,null,\{x:pose\.x,y:pose\.y\},south\.SPECIES\[pose\.kind\]\.size,\.85\)/);
});
