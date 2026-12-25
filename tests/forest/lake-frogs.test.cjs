const {test}=require('node:test');
const a=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const {createCanvas}=require('@napi-rs/canvas');
const web='../../app/src/main/assets/web/',F=require(web+'engine'),G=require(web+'lake-frogs'),T=require(web+'creature-taps');
const read=f=>fs.readFileSync(__dirname+'/'+web+f,'utf8');
const World=F.World,W=360,H=576;
function lake(lilies=[]){
 const s=F.create(0,18);s.started=true;s.environment.tutorialDone=true;World.openLake(s);s.worldTick=3900;   // 여름 첫날 아침
 Object.assign(s.weather,{kind:'sun',wind:8,intensity:0,remaining:240,transition:0});
 // 활짝 핀 연잎(나이 1,500틱)
 s.world.lake.lilies=lilies.map((l,i)=>({id:'lily'+(i+1),born:s.worldTick-1500,...l}));
 s.world.lake.life=[];
 return s;
}
const shore=(y,lo=1.07,hi=1.11)=>{for(let x=1.3;x<2.2;x+=.002){const d=World.waterD(x,y);if(d>lo&&d<hi)return {x,y};}};
// 한 바퀴를 잘게 넘기며 자세를 모은다.
function loop(st,d,step=.02){const out=[];for(let u=0;u<G.LOOP;u+=step)out.push({u,...G.rest(u,st,d,1,u,7)});return out;}

test('a frog on a lily pad sits on the leaf and swims only in open water beside it',()=>{
 const s=lake([{x:2.25,y:.56},{x:2.25+40/W,y:.56}]),pads=G.pads(s,World,W,H);
 a.equal(pads.length,2);
 const o={id:'frog',kind:'frog',x:2.25,y:.56},st=G.seat(World,pads,o,o.x*W,o.y*H);
 a.equal(st.on,'pad');
 // 잎 한가운데(꽃 옆으로 밀려난 잎 그림의 가운데)에 앉는다.
 a.equal(G.padAt(pads,st.x,st.y+3)?.id,'lily1');
 a.ok(Math.abs(st.x-o.x*W)>5,'the seat follows the drawn leaf, not the lily origin');
 const d=G.dip(World,pads,st,7,W,H);
 a.ok(d&&d.hops===1);
 const poses=loop(st,d);
 const swims=poses.filter(p=>p.kind==='frogswim');
 a.ok(swims.length>400);
 for(const p of swims){
  a.equal(G.ground(World,pads,p.x,p.y,W,H),'water','swimming at u='+p.u.toFixed(2));
  a.ok(p.under,'a swimming frog is painted under the leaves');
 }
 // 앉은 칸은 자리에서 움직이지 않고, 움직이는 동안에는 앉은 칸을 쓰지 않는다.
 const seated=poses.filter(p=>p.kind==='frog'&&p.frame===0);
 a.ok(seated.length>500);
 for(const p of seated)a.deepEqual([p.x,p.y],[st.x,st.y]);
 for(const p of poses)if(p.kind==='frog'&&(p.x!==st.x||p.y!==st.y))a.ok(p.frame>=1&&p.frame<=4,'leap frame at u='+p.u.toFixed(2));
 // 한 번 폴짝 뛴 자리가 헤엄의 시작이고, 돌아와 같은 자리에 앉는다.
 const last=poses.at(-1);a.ok(last.seated);
 a.ok(Math.hypot(swims[0].x-(st.x+d.x),swims[0].y-(st.y+d.y))<1);
});

test('a frog on the bank hops to the water before it swims, and one with no open water nearby just sits',()=>{
 const s=lake(),pads=G.pads(s,World,W,H),spot=shore(.6);
 const o={id:'frog',kind:'frog',...spot},st=G.seat(World,pads,o,o.x*W,o.y*H);
 a.equal(st.on,'land');
 const d=G.dip(World,pads,st,3,W,H);
 a.ok(d&&d.hops>=2,'the water is more than one hop away');
 a.ok(World.waterD((st.x+d.x)/W,(st.y+d.y)/H)<G.WET);
 const poses=loop(st,d);
 for(const p of poses){
  const at=G.ground(World,pads,p.x,p.gy,W,H);
  if(p.kind==='frogswim')a.equal(at,'water','swims in the water only (u='+p.u.toFixed(2)+')');
  if(p.kind==='frog'&&p.frame===0&&at==='land'){
   // 뭍에서 앉아 있는 칸: 쉬는 자리이거나 폴짝과 폴짝 사이의 디딘 자리다. 그 칸에서는 움직이지 않는다.
   const next=G.rest(p.u+.01,st,d,1,p.u,7);
   if(next.kind==='frog'&&next.frame===0)a.ok(Math.hypot(next.x-p.x,next.y-p.y)<1e-9);
  }
 }
 a.ok(poses.some(p=>p.kind==='frog'&&p.frame===2&&p.gy-p.y>5),'the hop leaves the ground');
 a.ok(poses.find(p=>p.kind==='frogswim').splash,'the dive makes a ring');
 // 물이 먼 뭍: 앉아만 있는다.
 const inland={on:'land',x:(World.LAKE.cx-World.LAKE.ru*1.6)*W,y:World.LAKE.cy*H};
 a.equal(G.dip(World,pads,inland,3,W,H),null);
 for(const p of loop(inland,null,.5))a.deepEqual([p.kind,p.frame,p.x,p.y,p.seated],['frog',0,inland.x,inland.y,true]);
 // 잎이 가라앉아 딛을 것이 없으면 물에 떠 있는다(앉은 그림을 쓰지 않는다).
 const open={id:'frog',kind:'frog',x:2.25,y:.56},float=G.rest(3,G.seat(World,pads,open,open.x*W,open.y*H),null,1,3,7);
 a.deepEqual([float.kind,float.under,float.afloat],['frogswim',true,true]);
});

test('a frog crossing the lake swims in the water and hops over leaves and sand, never the other way round',()=>{
 const s=lake([{x:2.25,y:.56}]),pads=G.pads(s,World,W,H),start=shore(.56,1.05,1.08);
 const at=(x,y)=>G.ground(World,pads,x,y,W,H);
 // 엔진처럼 직선으로 조금씩 옮긴다: 서쪽 물가에서 연잎을 지나 그 너머 물까지.
 const from={x:start.x*W,y:start.y*H},to={x:2.25*W+60,y:.56*H},speed=6,fps=30;
 const show={x:from.x,y:from.y,at:0};
 let prev=null,hops=0,swam=0,sat=0,overPad=0;
 for(let i=1;i<=fps*80;i++){
  const now=i/fps,k=Math.min(1,now*speed/Math.hypot(to.x-from.x,to.y-from.y));
  const X=from.x+(to.x-from.x)*k,Y=from.y+(to.y-from.y)*k;
  const p=G.chase(show,X,Y,now,now,7,at,{hx:to.x-X,hy:to.y-Y});
  const ground=at(p.x,p.gy);
  if(p.kind==='frogswim'){swam++;a.equal(ground,'water','frame '+i);a.ok(p.under);}
  else{
   a.ok(!p.under);
   if(ground==='pad')overPad++;
   if(p.frame===0){sat++;if(prev?.kind==='frog'&&prev.frame===0)a.ok(Math.hypot(p.x-prev.x,p.y-prev.y)<1e-9,'a sitting frog does not slide (frame '+i+')');}
   else if(prev?.frame===0||prev?.kind==='frogswim')hops++;
  }
  prev=p;
 }
 a.ok(swam>200&&sat>100&&hops>=6&&overPad>20,JSON.stringify({swam,sat,hops,overPad}));
 a.ok(Math.hypot(show.x-to.x,show.y-to.y)<3,'it arrives');
 // 도착하면 쉬는 자리까지 마저 가서 앉는다.
 const seat={x:to.x+9,y:to.y-2};let settled=null;
 for(let i=1;i<200&&settled===null;i++){const p=G.chase(show,seat.x,seat.y,80+i/fps,0,7,at,{near:1.5});if(!p)settled=i;}
 a.ok(settled!==null&&Math.hypot(show.x-seat.x,show.y-seat.y)<1.5);
});

const Scene=vm.runInNewContext(read('scene.js')+'\nForestScene',{
 Forest:F,ForestEffects:require(web+'world-effects'),ForestSeasonArt:require(web+'season-art'),
 ForestMeadowButterfly:require(web+'meadow-butterfly'),ForestCreatureTaps:T,ForestLakeFrogs:G
});
function game(s){
 const art=()=>createCanvas(960,160);
 const assets=Object.fromEntries(['strider','frog','frogswim','tadpole','beetle','snail','larva','dragonfly','medaka','eggs','nymph'].map(k=>['life_'+k,art()]));
 const sc=Object.assign(Object.create(Scene.prototype),{state:()=>s,w:W,h:H,phase:2,tickAt:2,onSelect(){},assets,camera:{scale:1,overview:false}});
 const drawn=[],c=createCanvas(1300,600).getContext('2d'),paint=c.drawImage.bind(c);
 c.drawImage=(im,...r)=>{drawn.push(Object.keys(assets).find(k=>assets[k]===im));paint(im,...r);};
 const frame=(phase,layer)=>{sc.phase=phase;drawn.length=0;sc.beginCreatureTaps?.(s);sc.drawLakeLife(c,W,H,null,null,undefined,undefined,layer);return [...new Set(drawn)].sort();};
 return {sc,frame};
}
test('the lake paints swimmers under the lily leaves and what stands on them above',()=>{
 const s=lake([{x:2.25,y:.56}]),spot=shore(.6),life=s.world.lake.life;
 const add=(kind,x,y,more)=>life.push({id:kind+life.length,kind,born:3600,rest:99999,x,y,...more});
 add('medaka',2.26,.565);add('tadpole',2.2,.5,{n:4});add('beetle',2.3,.6);add('strider',2.4,.5);add('larva',2.1,.6);add('eggs',2.0,.6);
 add('dragonfly',2.3,.4);add('snail',2.5,.6);add('frog',2.25,.56);add('frog',spot.x,spot.y);
 // 자리를 옮기는 개구리: 물 한가운데를 헤엄쳐 간다.
 add('frog',2.25,.7,{tx:2.4,ty:.7});
 const {sc,frame}=game(s);
 sc.lakeFrogs(s,W,H,null);
 // 개구리는 쉬는 한 바퀴 동안 앉기도 헤엄치기도 하니 한 바퀴를 통틀어 본다.
 const under=new Set(),over=new Set();
 for(let t=2;t<2+G.LOOP;t+=.25){
  for(const k of frame(t,'under'))under.add(k);
  for(const k of frame(t,'over'))over.add(k);
  a.deepEqual(frame(t),[...new Set([...frame(t,'under'),...frame(t,'over')])].sort(),'both layers together at '+t);
 }
 a.deepEqual([...under].sort(),['life_beetle','life_eggs','life_frogswim','life_larva','life_medaka','life_strider','life_tadpole']);
 a.deepEqual([...over].sort(),['life_dragonfly','life_frog','life_snail']);
 // 장면은 물속 층을 연잎보다 먼저, 수면 위 층을 연잎 뒤에 그린다.
 const src=read('scene.js'),below=src.indexOf(",frogs,refuge,'under');"),lilies=src.indexOf('this.drawLilies(c,w,h);if(!ice)'),above=src.indexOf(",frogs,refuge,'over');");
 a.ok(below>0&&below<lilies&&lilies<above);
 // 쉬는 개구리는 연잎과 뭍에서 앉은 그림으로, 제자리에 있다.
 const poses=[1,2,3].map(k=>[...sc.lakeFrogs(s,W,H,null)].map(([id,p])=>({id,...p})));
 const pads=G.pads(s,World,W,H);
 for(const p of poses.flat()){
  const ground=G.ground(World,pads,p.x,p.gy??p.y,W,H);
  if(p.kind==='frogswim')a.equal(ground,'water',p.id);
 }
 for(const page of ['index.html','wallpaper.html']){
  const html=read(page);a.ok(html.indexOf('lake-frogs.js')>0&&html.indexOf('lake-frogs.js')<html.indexOf('"scene.js"'),page);
 }
});
