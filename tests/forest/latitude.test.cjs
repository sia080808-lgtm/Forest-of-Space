/* 1.3.107 위도 보정: 남북 좌표와 시간대만 보고, 바람·노출·차폐와는 무관하다.
   기준은 시냇가 남단이고 낮에 바람들판 남단 +5, 대숲 북단 -5, 밤은 그 절반이다. */
const {test}=require('node:test');
const a=require('node:assert/strict');
const F=require('../../app/src/main/assets/web/engine');
const A=require('../../app/src/main/assets/web/admin');
const W=require('../../app/src/main/assets/web/weather-care');
const E=require('../../app/src/main/assets/web/environment');

const CREEK=F.World.SOUTH_STREAM.end,MEADOW=F.World.SOUTH_SCROLL_END,NORTH=F.World.BAMBOO_BAND.y0,ENTRY=F.World.BAMBOO_BAND.y1;

function world(){
 const s=F.create(0,25);
 for(const id of F.World.ADMIN_AREAS)A.run(F,s,'area',id,true);
 A.run(F,s,'weather','sun');A.run(F,s,'wind',20);
 return s;
}
function at(s,clock){
 const now=((s.worldTick%1200)+1200)%1200;let d=clock-now;if(d<0)d+=1200;
 s.worldTick+=d;if(s.environment?.calendar)s.environment.calendar.start+=d;F.step(s);
}
const lat=(s,y,x=1.56)=>W.latitudeShift(s,{x,y});

test('latitude warms toward the meadow, cools into the grove and halves at night',()=>{
 const s=world();
 at(s,300); // 한낮, light=1
 a.equal(lat(s,CREEK),0);
 a.equal(lat(s,CREEK-.5),0);
 a.ok(Math.abs(lat(s,MEADOW)-5)<1e-9);
 a.ok(Math.abs(lat(s,NORTH)+5)<1e-9);
 a.ok(Math.abs(lat(s,NORTH-1)+5)<1e-9); // 북단 위로는 더 내리지 않는다
 // 0.33 전환 구간에서 포화하지 않고 새 지역까지 이어진다
 a.ok(Math.abs(lat(s,CREEK+.33)-5*.33/(MEADOW-CREEK))<1e-9);
 a.ok(lat(s,4.02)>lat(s,CREEK+.33)&&lat(s,4.02)<lat(s,MEADOW));
 a.ok(lat(s,(ENTRY+NORTH)/2)<0&&lat(s,(ENTRY+NORTH)/2)>lat(s,NORTH));

 const noonMeadow=lat(s,MEADOW),noonLower=lat(s,NORTH);
 at(s,1000); // 깊은 밤, light=0
 a.ok(Math.abs(lat(s,MEADOW)-noonMeadow/2)<1e-9);
 a.ok(Math.abs(lat(s,NORTH)-noonLower/2)<1e-9);
 a.ok(Math.abs(lat(s,MEADOW)-2.5)<1e-9);
 a.ok(Math.abs(lat(s,NORTH)+2.5)<1e-9);

 // 바람·강풍·날씨가 위도 보정을 바꾸지 않는다
 at(s,300);
 const before=lat(s,NORTH);
 A.run(F,s,'wind',75);a.equal(lat(s,NORTH),before);
 A.run(F,s,'weather','rain');a.equal(lat(s,NORTH),before);
 A.run(F,s,'weather','sun');A.run(F,s,'wind',20);
 // 같은 y면 차폐된 곳과 트인 곳의 위도가 같다
 a.equal(lat(s,4.2,1.0),lat(s,4.2,2.6));
});

test('each season keeps the same latitude shift; only the base climate moves',()=>{
 const s=world();
 const seen=[];
 for(const i of [0,1,2,3]){A.run(F,s,'season',i);at(s,300);seen.push(lat(s,MEADOW));}
 for(const v of seen)a.ok(Math.abs(v-seen[0])<1e-9);
});

test('existing regions keep their felt temperature, and the meadow edge does not jump',()=>{
 const s=world();
 at(s,300);
 for(const y of [.5,1.5,2.4,CREEK]){
  const p={x:1.56,y};
  a.equal(W.feltAir(s,p),s.climate.T);
 }
 // 경계 바로 아래/위에서 체감온도가 튀지 않는다
 let prev=W.feltAir(s,{x:1.56,y:CREEK-.01});
 for(let y=CREEK;y<=MEADOW;y+=.01){
  const v=W.feltAir(s,{x:1.56,y});
  a.ok(Math.abs(v-prev)<.4,'y='+y.toFixed(2)+' 에서 '+(v-prev).toFixed(3)+' 만큼 튐');
  prev=v;
 }
 // 낮에서 밤으로 넘어가는 경계도 이어진다
 at(s,E.TIME_START.night-2);
 let last=W.feltAir(s,{x:1.56,y:NORTH});
 for(let k=0;k<4;k++){
  at(s,E.TIME_START.night-1+k);
  const v=W.feltAir(s,{x:1.56,y:NORTH});
  a.ok(Math.abs(v-last)<.2);
  last=v;
 }
});

test('the grove stays cooler and the meadow stays warmer than the forest in high summer',()=>{
 const s=world();
 A.run(F,s,'season',1);at(s,300);
 Object.assign(s.climate,{T:65});
 Object.assign(s.weather,{kind:'sun',wind:20,wind_dir:0,transition:0});
 const forest={x:1.56,y:.5},meadow={x:1.56,y:MEADOW},lower={x:1.56,y:NORTH};
 const f=W.feltAir(s,forest),m=W.feltAir(s,meadow),l=W.feltAir(s,lower);
 a.ok(f<m,'숲 '+f.toFixed(1)+' < 바람들판 '+m.toFixed(1));
 a.ok(l<f,'대숲 '+l.toFixed(1)+' < 숲 '+f.toFixed(1));
 a.ok(m-f>1,'바람들판에 위도 상승분이 남아야 한다: '+(m-f).toFixed(2));
});
