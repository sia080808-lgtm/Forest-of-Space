const {test}=require('node:test');
const a=require('node:assert/strict');
const {createCanvas}=require('@napi-rs/canvas');
const F=require('../../app/src/main/assets/web/engine.js');
const FX=require('../../app/src/main/assets/web/world-effects.js');
const Today=require('../../app/src/main/assets/web/today.js');
const W=F.World;
function garden(tick){
 const s=F.create(0,4);
 s.started=true;s.environment.tutorialDone=true;s.environment.calendar.start=0;
 W.openLake(s);s.worldTick=tick;
 Object.assign(s.weather,{kind:'sun',transition:0,wind:5,remaining:230,intensity:0});
 return s;
}
test('a rainbow needs real rain and daylight, ends at sunset, and no reflection appears on ice',()=>{
 const s=garden(510);
 a.equal(W.lakeSky(s),null);
 Object.assign(s.weather,{lastRainEnd:500,lastRainEpoch:1,rainEpoch:1});
 a.equal(W.lakeSky(s).kind,'rainbow');
 s.worldTick=540;a.equal(W.lakeSky(s),null);
 s.worldTick=510;s.weather.transition=2;a.equal(W.lakeSky(s),null);
 s.weather.transition=0;s.weather.kind='rain';a.equal(W.lakeSky(s),null);
 const ice=garden(10800+870);ice.environment.climate='C03';
 a.ok(W.iceState(ice).amount>0);a.equal(W.lakeSky(ice),null);
 a.equal(W.lakeSky(F.create()),null);
});
test('clear water events are sparse, deterministic and cannot alter the world or grant rewards',()=>{
 const s=garden(0),events=[];
 for(let d=0;d<6;d++){
  for(const moment of [880,1160]){
   s.worldTick=d*1200+moment;
   const before=JSON.stringify(s),sky=W.lakeSky(s);
   if(sky)events.push(sky.kind);
   a.equal(JSON.stringify(s),before);
   a.deepEqual(W.lakeSky(F.migrate(F.clone(s))),sky);
  }
 }
 a.deepEqual(events,['meteor','mist','mist','meteor','mist']);
 s.worldTick=880;s.weather.wind=50;a.equal(W.lakeSky(s),null);
 s.weather.wind=5;s.weather.kind='cloud';a.equal(W.lakeSky(s),null);
});
test('wallpaper and foreground share one sight and one history entry with a real water target',()=>{
 let s=garden(1139);
 for(let i=0;i<16;i++)F.stepWallpaper(s,true);
 const sky=W.lakeSky(s);
 a.equal(sky.kind,'mist');a.ok(W.waterD(sky.point.x,sky.point.y)<1);
 const masked=F.clone(s);
 masked.world.adminClosedAreas=['lakeshore'];
 a.equal(W.lakeSky(masked),null);
 a.notEqual(Today.collect(masked).now?.id,sky.id);
 a.ok(!Today.collect(masked).history.some(r=>r.text===sky.history));
 const news=Today.collect(s);
 a.equal(news.now.id,sky.id);a.deepEqual(news.now.target.point,sky.point);
 a.ok(!news.history.some(r=>r.text===sky.history));
 s=F.migrate(F.clone(s));F.advance(s,26);
 a.equal(s.events.filter(e=>e.lakeSky===sky.id).length,1);
 a.deepEqual(Today.collect(s).history.find(r=>r.text===sky.history).target.point,sky.point);
 const closed=F.clone(s);
 closed.world.regions=closed.world.regions.filter(r=>r!=='lakeshore');
 a.ok(!Today.collect(closed).history.some(r=>r.text===sky.history));
 s.worldTick=1200;a.ok(!Today.collect(s).history.some(r=>r.text===sky.history));
});
test('lake washes do not depend on frame rate, and reduced motion holds the same image',()=>{
 const render=(sky,still,fraction)=>{
  const c=createCanvas(640,480).getContext('2d');
  c.translate(-490,-20);FX.lakeSky(c,sky,360,576,fraction,still);
  a.equal(c.globalAlpha,1);
  return c.getImageData(0,0,640,480).data;
 };
 const rain=garden(150);Object.assign(rain.weather,{lastRainEnd:115,lastRainEpoch:1});
 for(const s of [rain,garden(895),garden(1164)]){
  const sky=W.lakeSky(s),first=render(sky,true,0);
  a.ok(first.some(v=>v>0));
  a.deepEqual(render({...sky,age:sky.age+2},true,.9),first);
  if(sky.kind!=='rainbow')a.notDeepEqual(render(sky,false,0),render(sky,false,.75));
 }
});
