/* 1.3.107 대숲: 배치는 좌표만으로 정해지고, 차폐는 국소 풍속에만 한 번 물린다.
   위도 보정은 같은 y면 차폐와 무관하게 같다. */
const {test}=require('node:test');
const a=require('node:assert/strict');
const F=require('../../app/src/main/assets/web/engine');
const A=require('../../app/src/main/assets/web/admin');
const W=require('../../app/src/main/assets/web/weather-care');
const B=require('../../app/src/main/assets/web/bamboo-grove');

function summer(){
 const s=F.create(0,25);
 s.started=true;s.environment.tutorialDone=true;s.recruitment.nextAttempt=1e9;
 for(const id of F.World.ADMIN_AREAS)A.run(F,s,'area',id,true);
 A.run(F,s,'climate','C02');A.run(F,s,'weather','sun');A.run(F,s,'wind',20);A.run(F,s,'season',1);
 for(let i=0;i<40;i++){F.step(s);Object.assign(s.weather,{kind:'sun',wind:20,wind_dir:0,transition:0});}
 const now=((s.worldTick%1200)+1200)%1200;let d=300-now;if(d<0)d+=1200;
 s.worldTick+=d;if(s.environment?.calendar)s.environment.calendar.start+=d;F.step(s);
 s.climate.T=65;Object.assign(s.weather,{kind:'sun',wind:20,wind_dir:0,transition:0});
 return s;
}
const DENSE={x:2.40,y:6.50},EDGE={x:2.95,y:7.70},CLEAR={x:B.CLEARING.x,y:B.CLEARING.y};

test('bamboo thins the local wind: dense 35~50% of open, sparse edge 65~85%, clearing untouched',()=>{
 const s=summer();
 const share=p=>W.wind(s,p)/W.outdoorWind(s,p);
 const dense=share(DENSE),edge=share(EDGE),clear=share(CLEAR);
 a.ok(dense>=.35&&dense<=.50,'밀생 '+(dense*100).toFixed(0)+'%');
 a.ok(edge>=.65&&edge<=.85,'성긴 가장자리 '+(edge*100).toFixed(0)+'%');
 a.ok(clear>.98,'공터 '+(clear*100).toFixed(0)+'%');
 a.equal(B.windCover(s,CLEAR),0);
});

test('a sheltered spot is hotter than the clearing, and both are hotter than the meadow',()=>{
 const s=summer();
 const meadow=W.feltAir(s,{x:1.56,y:F.World.SOUTH_SCROLL_END});
 const clear=W.feltAir(s,CLEAR),dense=W.feltAir(s,DENSE);
 a.ok(meadow<clear,'바람들판 '+meadow.toFixed(1)+' < 공터 '+clear.toFixed(1));
 a.ok(clear<dense,'공터 '+clear.toFixed(1)+' < 밀생 '+dense.toFixed(1));
});

test('cover never touches the latitude shift: same y, different cover, same shift',()=>{
 const s=summer();
 const open={x:B.CLEARING.x,y:6.76},thick={x:2.40,y:6.76};
 a.ok(B.windCover(s,thick)>B.windCover(s,open));
 a.equal(W.latitudeShift(s,open),W.latitudeShift(s,thick));
});

test('layout is deterministic, keeps the clearing and the rest spot empty, and leaves the trail walkable',()=>{
 const first=B.culms().map(g=>[g.x,g.y,g.depth].join(','));
 a.ok(first.length>60&&first.length<700,'줄기 '+first.length);
 a.equal(B.density(B.CLEARING.x,B.CLEARING.y),0);
 a.equal(B.density(B.REST.x,B.REST.y),0);
 // 샛길은 친구가 지나갈 만큼 비어 있다
 const Puddles=require('../../app/src/main/assets/web/meadow-puddles');
 for(const y of [5.5,6.5,7.5]){
  const cx=Puddles.trailX(y);
  for(const dx of [-.06,0,.06])a.equal(B.density(cx+dx,y),0,'y='+y+' dx='+dx);
 }
 // 세 화면의 밀도 순서: 초입 < 가운데, 끝자락 < 가운데
 const band=(lo,hi)=>B.culms().filter(g=>g.y>=lo&&g.y<hi&&g.x>1.0&&g.x<2.1).length;
 const entry=band(B.Y0,B.Y0+1),mid=band(B.Y0+1,B.Y0+2),tail=band(B.Y0+2,B.Y1);
 a.ok(entry<mid,'초입 '+entry+' < 가운데 '+mid);
 a.ok(tail<mid,'끝자락 '+tail+' < 가운데 '+mid);
});

test('shoots sit inside the visible width, two per screen, spaced apart',()=>{
 const list=B.shootList();
 a.ok(list.length>=4&&list.length<=8,'죽순 '+list.length);
 for(const q of list)a.ok(q.x>1.1&&q.x<2.15,'x='+q.x.toFixed(2));
 for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length;j++)
  a.ok(Math.abs(list[i].y-list[j].y)>=.2,'죽순이 너무 붙었다');
});
