'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {createCanvas,loadImage}=require('@napi-rs/canvas');
const web=__dirname+'/../../app/src/main/assets/web/';
const F=globalThis.Forest=require(web+'engine.js');
const FX=globalThis.ForestEffects=require(web+'world-effects.js');
const Wind=globalThis.ForestTreeWind=require(web+'tree-wind.js');
const art=require(web+'regional-art.js').south;
const atlas=loadImage(web+'assets/forest/regions/bamboo-grove/sprites/north-bamboo-understory.webp');
const summer={id:'summer',prev:'spring',blend:1},bounds=F.World.REGIONS.south;
async function setup(){
 const s=F.create(0,410);
 s.worldTick=7200;F.World.openLake(s);s.sunlight.balance=1900;F.unlockArea(s,'south');
 Object.assign(s.weather,{wind:53,wind_dir:0,kind:'sun',transition:0});
 const sc={assets:{bambooUnderstory:await atlas},camera:{z:1},phase:.95};
 const draw=(opt={},view=bounds,season=summer)=>{
  const c=createCanvas(1278,532).getContext('2d');
  c.translate(90,-574);
  const before=c.getTransform();
  art.ferns({...sc,...opt},c,360,576,s,season,view);
  assert.deepEqual(c.getTransform(),before);
  assert.equal(c.globalAlpha,1);
  return Buffer.from(c.getImageData(0,0,1278,532).data.buffer);
 };
 return {s,sc,draw};
}
test('south ferns sample the same moving front as the cherry crowns and stop in reduced motion and placement',async()=>{
 const {s,draw}=await setup(),save=JSON.stringify(s),a=draw(),b=draw({phase:2.81});
 assert(!a.equals(b));
 assert(draw({editing:true}).equals(draw({editing:true,phase:10})));
 assert.equal(JSON.stringify(s),save);
 assert.equal(Wind.windPhase(1,0,0,0).t,Wind.windPhase(1.5,0,-350,0).t);
 s.settings.reducedMotion=true;
 assert(draw().equals(draw({phase:6.02})));
 s.settings.reducedMotion=false;
 assert(!draw({camera:{z:.32,overview:true}}).equals(draw({camera:{z:.32,overview:true},phase:2.9})));
});
test('heavy rain lowers frond tips at fixed roots, without changing the saved positions',async()=>{
 const {s,draw}=await setup(),roots=F.SouthFerns.active(s).map(p=>[p.id,p.x,p.y]);
 s.settings.reducedMotion=true;
 const dry=draw();
 Object.assign(s.weather,{kind:'rain',intensity:100});
 const rain=draw();
 const first=p=>{for(let i=3;i<p.length;i+=4)if(p[i]>40)return Math.floor(i/4/1278);};
 assert(first(rain)>first(dry));
 assert.deepEqual(F.SouthFerns.active(s).map(p=>[p.id,p.x,p.y]),roots);
});
test('the live layer does not rebuild for camera movement, and a draft cancellation restores the same ink',async()=>{
 const {s,draw}=await setup(),save=JSON.stringify(s);
 let count=0;
 globalThis.ForestEffects={...FX,canvas:(...args)=>{count++;return FX.canvas(...args);}};
 try{
  assert(!draw({},F.World.MEADOW_BAND).some(Boolean));
  assert.equal(count,0);
  const before=draw(),warm=count;
  const d=draw({preview:{rock:{x:.96,y:1.78}}});
  assert(!d.equals(before));
  assert(draw().equals(before));
  const box={x0:.63,y0:1.33,x1:1.22,y1:1.8},part=draw({},box);
  for(let y=193;y<=462;y++){
   const offset=(y*1278+317)*4;
   assert(part.subarray(offset,offset+840).equals(before.subarray(offset,offset+840)));
  }
  assert.equal(count,warm);
  assert.equal(JSON.stringify(s),save);
 }finally{globalThis.ForestEffects=FX;}
});
test('winter, summer and a growing replacement all have distinct ink, with continuous season endpoints',async()=>{
 const {s,draw}=await setup();
 const start=draw(),winter=draw({},bounds,{id:'winter',blend:1});
 assert(!start.equals(winter));
 assert(draw({},bounds,{id:'autumn',prev:'summer',blend:0}).equals(start));
 s.world.southFerns={'sf-3':{x:1.43,y:1.77,start:s.worldTick}};
 s.layoutRevision++;
 const sprout=draw();
 s.worldTick+=600;const young=draw();
 s.worldTick+=600;const grown=draw();
 assert(!young.equals(sprout)&&!young.equals(grown)&&!grown.equals(start));
});

// 1.3.218: 멀리서 볼 때는 한 포기를 그림 한 장으로 구워 쓴다. 화면은 거의 같고 그리기 호출이 크게 준다.
test('only still far-view ferns use a cached sprite, wind keeps every leaf live',async()=>{
 const {s,sc}=await setup(),save=JSON.stringify(s);
 const draw=(opt)=>{
  const c=createCanvas(520,260).getContext('2d');let calls=0;
  c.fillStyle='#e9efd8';c.fillRect(0,0,520,260);
  for(const k of ['drawImage','save','restore','translate','rotate','transform','setTransform','scale']){const f=c[k].bind(c);c[k]=(...a)=>{calls++;return f(...a);};}
  c.scale(.6,.6);c.translate(190,-560);
  const before=c.getTransform();
  art.ferns({...sc,camera:{z:.3,overview:true},...opt},c,360,576,s,summer,bounds);
  assert.deepEqual(c.getTransform(),before);assert.equal(c.globalAlpha,1);
  return {calls,data:c.getImageData(0,0,520,260).data};
 };
 const differ=(a,b)=>{let soft=0,hard=0;for(let i=0;i<a.length;i+=4){const d=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]));if(d>12)soft++;if(d>48)hard++;}return {soft:soft/(a.length/4),hard:hard/(a.length/4)};};
 for(const wind of [0,53]){
  s.weather.wind=wind;
  const live=draw({fernBake:false}),first=draw({}),again=draw({});
  if(wind){
   assert.equal(again.calls,live.calls);
   const full=draw({camera:{z:1}});
   assert.deepEqual(again.data,full.data);
   for(const phase of [sc.phase,sc.phase+1/30,sc.phase+2/30]){
    const reference=draw({phase,farFrame:{split(){}}});
    const actual=draw({phase,regionalLite:true});
    assert(differ(actual.data,reference.data).soft<.001);
    assert(actual.calls<reference.calls*.6);
    if(phase!==sc.phase)assert.notDeepEqual(actual.data,again.data);
   }
   continue;
  }
  const pan=draw({farFrame:{pan:true,split(){}}});
  assert(pan.calls<again.calls);
  assert(differ(pan.data,again.data).soft<.001);
  assert(again.calls<live.calls*.4,`baked ${again.calls} / live ${live.calls}`);
  assert.equal(first.calls,again.calls);assert(Buffer.from(first.data.buffer).equals(Buffer.from(again.data.buffer)),'a reused sprite paints the same picture');
  const blank=draw({assets:{}}),inked=differ(live.data,blank.data),off=differ(live.data,again.data);
  assert(inked.soft>.05,'ferns are in view: '+inked.soft);
  assert(off.soft<.08&&off.hard<.01,`wind ${wind}: differing ${off.soft} / ${off.hard}`);
 }
 // up close nothing is baked
 const near=draw({camera:{z:1}}),nearLive=draw({camera:{z:1},fernBake:false});
 assert.equal(near.calls,nearLive.calls);
 s.weather.wind=53;
 assert.equal(JSON.stringify(s),save);
});

test('zooming out reuses the same fern drawings without moving their roots',async()=>{
 const {s,sc}=await setup(),original=JSON.stringify(s);
 const sample=k=>{
  const c=createCanvas(1300,600).getContext('2d'),fans=[];
  c.scale(k,k);c.translate(90,-574);
  art.ferns({...sc,camera:{z:k/2}},c,360,576,s,summer,bounds,(root,im,ink,alpha,x,y,w,h)=>{
   const m=ink.getTransform();
   fans.push({im,x,y,w,h,u:m.e/k,v:m.f/k});
  });
  return fans;
 };
 const sharp=sample(1),small=sample(.5);
 assert(sharp.length>10);assert.equal(sharp.length,small.length);
 small.forEach(({im,...box},i)=>{
  const {im:source,...before}=sharp[i];
  assert.equal(im,source);assert.deepEqual(box,before);
 });
 assert.equal(JSON.stringify(s),original);
});
