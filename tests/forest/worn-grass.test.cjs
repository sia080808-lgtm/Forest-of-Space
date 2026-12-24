'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const F=require('../../app/src/main/assets/web/engine.js');
const Admin=require('../../app/src/main/assets/web/admin.js');
const {createCanvas}=require('@napi-rs/canvas');
const vm=require('node:vm'),fs=require('node:fs');
const {PlaceMemories:M,World:W,Environment:E,BambooDecor:D}=F;
function garden(){
 const s=F.create(0,45);
 s.started=true;s.environment.tutorialDone=true;s.recruitment.nextAttempt=1e9;s.worldTick=210;
 Object.assign(s.individuals[0],{B:60,energy:82,nutrition:75,x:.1,y:.43});
 return s;
}
function crossing(s,tick,x=.18,y=.59,kind='walk',held=null){
 const p=s.individuals[0];s.worldTick=tick;
 p.motion={tick,kind,distance:.06,path:[{x:x-.03,y},{x:x+.03,y}]};
 M.capture(s,held,false);
}
test('겹친 발길은 풀을 살짝 밝히고 고사리에 누런 흙빛을 남기지 않는다',()=>{
 const web=__dirname+'/../../app/src/main/assets/web/';
 const Scene=vm.runInNewContext(fs.readFileSync(web+'scene.js','utf8')+'\nForestScene',
  {Forest:F,ForestEffects:require(web+'world-effects.js')});
 const s=garden();
 s.worldTick=E.YEAR+360;
 W.openLake(s);s.sunlight.balance=1900;F.unlockArea(s,'south');
 const sc=Object.assign(Object.create(Scene.prototype),{grassSites:()=>[{x:.405,y:1.28,i:0}]});
 const base=[199,199,175],cal=E.calendar(s);
 function paint(count){
  s.wornGrassTick=s.worldTick;
  s.wornGrass=Array.from({length:14},(_,i)=>[405,1772+i*48,count,s.worldTick]);
  const before=JSON.stringify(s);
  const c=createCanvas(360,900).getContext('2d');
  c.fillStyle='rgb('+base.join(',')+')';c.fillRect(0,0,360,900);
  sc.drawWornGrass(c,360,576,s,null,cal);
  assert.equal(JSON.stringify(s),before);
  assert.equal(c.globalAlpha,1);
  const pixels=c.getImageData(141,666,10,116).data;
  return base.map((_,channel)=>{
   let sum=0;
   for(let i=channel;i<pixels.length;i+=4)sum+=pixels[i];
   return sum/(pixels.length/4);
  });
 }
 assert.deepEqual(paint(1),base);
 const [r,g,b]=paint(6);
 assert.ok(g>r&&g>base[1]&&g<base[1]+14&&b>=base[2],JSON.stringify({r,g,b}));
 assert.ok(sc.wearFrame.flatten.get(0)>.9);
 assert.ok(sc.wearFrame.flowers.length>0);
 assert.deepEqual(sc.wearFrame.flowers,M.pathFlowers(s));
 sc.editing=true;
 assert.deepEqual(paint(6),base);
 assert.equal(sc.wearFrame,null);
});
test('같은 길을 여러 번 걸은 뒤에만 흔적이 남고 배경화면과 게임, 저장과 재진입에서 이어진다',()=>{
 const s=garden(),p=s.individuals[0];
 const course=[{x:.1,y:.43},{x:.32,y:.585},{x:.54,y:.57},{x:.86,y:.42}];
 for(let lap=0;lap<6;lap++){
  const steps=lap%2?[...course].reverse():course;
  const tick=()=>lap%2?F.step(s):F.stepWallpaper(s,true);
  for(const point of steps.slice(1)){
   Object.assign(p,{action:'wander',nextObjectChoice:s.worldTick+60,
    stroll:{...point,since:s.worldTick,deadline:s.worldTick+30,linger:12}});
   for(let i=0;i<24&&F.Space.distance(p,point)>.001;i++)tick();
   assert.ok(F.Space.distance(p,point)<.002);
  }
  for(let i=0;i<9;i++)tick();
  if(!lap)assert.deepEqual(M.wornSpots(s),[]);
 }
 F.valid(s);
 const spots=M.wornSpots(s);
 assert.ok(spots.length>=12&&spots.every(p=>p.strength>.8));
 const revived=F.migrate(JSON.parse(JSON.stringify(s)));
 assert.deepEqual(M.wornSpots(revived),spots);
 const copy=F.copyForTick(s);
 copy.wornGrass[0][2]=1;
 assert.notDeepEqual(copy.wornGrass,s.wornGrass);
 const before=JSON.stringify(s);M.wornSpots(s);
 assert.equal(JSON.stringify(s),before);
 s.worldTick+=E.DAY_SECONDS;
 assert.ok(M.wornSpots(s)[0].strength<spots[0].strength);
 s.worldTick+=E.DAY_SECONDS*3;
 s.worldTick+=60-s.worldTick%60;M.capture(s,null,true);
 assert.equal(s.wornGrass,undefined);
});
test('들어 옮기기, 잠깐의 제자리걸음, 눈과 물, 배치한 길에 풀길을 내지 않는다',()=>{
 const s=garden(),p=s.individuals[0];
 crossing(s,220,.2,.6,'land');crossing(s,221,.2,.6,'walk',p.id);
 s.weather.kind='snow';crossing(s,222);
 s.weather.kind='sun';crossing(s,223,s.spring.x,s.spring.y);
 assert.equal(s.wornGrass,undefined);
 for(let t=224;t<=230;t++)crossing(s,t);
 assert.equal(s.wornGrass.length,1);
 assert.deepEqual(M.wornSpots(s),[]);
 for(const id of W.ADMIN_AREAS.slice(0,-1))Admin.run(F,s,'area',id,true);
 delete s.wornGrass;
 crossing(s,231,W.LAKE.cx,W.LAKE.cy);
 const pool=F.MeadowPuddles.active(s)[0];crossing(s,232,pool.x,pool.y);
 const stream=W.streamGeometry(s).main;
 const q=stream[Math.floor(stream.length/2)];crossing(s,233,q.x,q.y);
 assert.equal(s.wornGrass,undefined);
 const at=()=>M.wornSpots(s);
 for(let t=240;t<=300;t+=15)crossing(s,t,1.27,3.73);
 assert.ok(at().length);
 const gravel={id:D.GRAVEL+'-1',x:1.27,y:3.73,turn:0,flip:false};
 D.state(s,'meadow').items.push(gravel);
 assert.deepEqual(at(),[]);
 delete s.wornGrass;crossing(s,320,1.27,3.73);assert.equal(s.wornGrass,undefined);
});
test('풀길은 제한된 수의 발 디딘 위치만 저장하며 이전 저장을 그대로 읽는다',()=>{
 const s=garden();F.valid(F.migrate(F.clone(s)));
 for(let i=0;i<700;i++)crossing(s,210+i,-.1+i%25*.05,-.09+Math.floor(i/25)*.045);
 assert.equal(s.wornGrass.length,384);
 assert.ok(JSON.stringify(s.wornGrass).length<10000);
 M.validate(s);
 for(const row of [[0,0,-1,1],[0,0,7,1],[0,0,1,1e6],[1e9,0,1,1],[0,.5,1,1],{},null]){
  assert.throws(()=>F.valid({...s,wornGrass:[row]}),/풀길/);
 }
 assert.throws(()=>F.valid({...s,wornGrass:s.wornGrass.concat([s.wornGrass[0]])}),/풀길/);
});
test('눈이 쌓이거나 구역을 잠그면 그 아래 길을 감추고, 복귀와 재개방 때까지 보존한다',()=>{
 let s=garden();
 for(const id of W.ADMIN_AREAS.slice(0,-1))Admin.run(F,s,'area',id,true);
 for(let t=240;t<=300;t+=15)crossing(s,t,1.27,3.73);
 const before=M.wornSpots(s);assert.ok(before.length);
 s.weather.kind='snow';assert.deepEqual(M.wornSpots(s),[]);
 s.weather.kind='sun';s.patches[0].snowWater=1;assert.deepEqual(M.wornSpots(s),[]);
 s.patches[0].snowWater=0;
 Admin.run(F,s,'area','meadow',false);
 assert.deepEqual(M.wornSpots(s),[]);
 s=F.migrate(F.clone(s));
 Admin.run(F,s,'area','meadow',true);
 assert.deepEqual(M.wornSpots(s),before);
 delete s.world.southScrollPreview;
 assert.deepEqual(M.wornSpots(s),[]);
 M.validate(s);
});
test('시계를 이전 시점으로 되돌리면 미래의 풀길은 보이지 않고 이전 숲으로 저장할 수 있다',()=>{
 const s=garden();
 for(const tick of [220,240,260])crossing(s,tick);
 assert.ok(M.wornSpots(s).length);
 s.worldTick=100;
 assert.deepEqual(M.wornSpots(s),[]);
 const restored=F.migrate(JSON.parse(JSON.stringify(s)));
 M.capture(restored,null,true);
 assert.equal(restored.wornGrass,undefined);
 assert.equal(restored.wornGrassTick,undefined);
 F.valid(restored);
 assert.throws(()=>F.valid({...s,wornGrassTick:180}),/풀길/);
});

test('풀길 옆 들꽃은 실제 발길을 따라 피고 쇠퇴하며, 나비는 따뜻한 낮에만 잠시 찾아온다',()=>{
 const s=garden(),Today=require('../../app/src/main/assets/web/today');
 s.worldTick=1387;Object.assign(s.weather,{kind:'sun',wind:3,transition:0});
 s.wornGrassTick=1322;
 s.wornGrass=Array.from({length:11},(_,i)=>[230+i*49,855+Math.round(18*Math.sin(i*.8)),2,1322]);
 assert.deepEqual(M.pathFlowers(s),[]);
 for(const r of s.wornGrass)r[2]=5;
 const before=JSON.stringify(s),beds=M.pathFlowers(s);
 assert.ok(beds.length>0&&beds.length<=6);
 for(const q of beds)assert.ok(M.wornSpots(s).every(p=>Math.hypot(q.x-p.x,1.6*(q.y-p.y))>=.056));
 const [visit]=M.flowerVisits(s);
 assert.ok(visit&&beds.some(q=>q.x===visit.site.x));
 assert.equal(visit.site.x,Today.collect(s).now.target.point.x);
 assert.equal(JSON.stringify(s),before);
 assert.deepEqual(M.pathFlowers(F.migrate(JSON.parse(before))),beds);
 s.weather.wind=40;assert.deepEqual(M.flowerVisits(s),[]);s.weather.wind=4;
 s.weather.kind='snow';assert.deepEqual(M.pathFlowers(s),[]);s.weather.kind='sun';
 s.worldTick++;s.wornGrass.at(-1)[2]=2;
 assert.equal(M.flowerVisits(s)[0].site.seed,visit.site.seed);
 s.worldTick+=26;assert.deepEqual(M.flowerVisits(s),[]);
 s.worldTick+=E.DAY_SECONDS*2;assert.deepEqual(M.pathFlowers(s),[]);
});
