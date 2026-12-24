const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const web=path.join(__dirname,'../../app/src/main/assets/web');
const F=require(web+'/engine'),O=F.Objects,Admin=require(web+'/admin');

// 시냇가까지 연 숲. 이끼·바위·샘터는 모두 처음 숲에 있어서 시냇가 둘레에는 들를 사물이 없다.
function creekForest(seed){
 const s=F.create(0,seed);s.started=true;s.environment.tutorialDone=true;s.recruitment.nextAttempt=1e9;
 F.World.openLake(s);for(const id of ['south','creek'])Admin.run(F,s,'area',id,true);
 return s;
}
function creekSpot(s,p){
 for(let y=F.World.SOUTH_STREAM.y+.05;y<F.World.SOUTH_STREAM.y+1.2;y+=.03)for(let x=.3;x<1.6;x+=.05){
  const q={x,y};if(F.Space.walkable(s,q,p.id)&&O.lifeArea(s,q)==='creek')return q;
 }
 return null;
}
// 맑고 잔잔한 한낮, 아무것도 필요하지 않은 친구가 그 자리에서 다음 할 일을 고른다.
function choose(s,p,spot){
 s.worldTick=Math.floor(s.worldTick/1200)*1200+1500;
 Object.assign(s.weather,{kind:'sun',intensity:100,transition:0,remaining:200,wind:5,rain:0,snow:0});s.climate.T=60;
 for(const k of ['stroll','objectTask','objectWait','walkPlan','objectArrived','shelter','shelterRequest','skill','sleepHere','braceHere','motion'])delete p[k];
 Object.assign(p,{x:spot.x,y:spot.y,B:50,nutrition:50,energy:90,damage:0,action:'wander',target:null,actionSeconds:0,nextObjectChoice:0,visualStage:2,xp:40});
 for(const k of Object.keys(p))if(/After$/.test(k)&&typeof p[k]==='number')p[k]=s.worldTick+600;
 F.step(s);
}

test('1.3.197 둘레에 들를 곳이 없으면 자리를 기다리지 않고 산책을 간다',()=>{
 // 고치기 전에는 여든 번 가운데 서른 번쯤 '갈 곳 없음' 대기에 빠져, 필요한 것도 찬 자리도 없는데
 // 카드에 "자리가 나길 기다리며 주변을 거닐고 있어요"가 떴다(시냇가에서 낮 시간의 열에 하나).
 const s=creekForest(197),p=s.individuals[0],spot=creekSpot(s,p);
 a.ok(spot,'시냇가에 설 자리가 있다');
 let waits=0,strolls=0,grooms=0;
 for(let i=0;i<80;i++){
  choose(s,p,spot);
  const w=p.objectWait,why=O.reason(s,p)||'';
  if(w?.reason==='no_resource'&&w.object==null)waits++;
  a.ok(!/자리가 나길 기다리며|필요한 자원이 있는 자리/.test(why),'기다린다는 문구가 뜨지 않는다: '+why);
  if(p.stroll){strolls++;a.ok(!p.stroll.amble,'제자리 거닐기가 아니라 산책이다');}
  else if(p.action==='groom')grooms++;
 }
 a.equal(waits,0);
 a.ok(strolls>40,'대부분 산책을 떠난다: '+strolls);
 a.ok(grooms>0,'머리 정돈은 그대로 고른다');
 a.doesNotThrow(()=>F.valid(s));
});

test('1.3.197 처음 숲에서는 예전처럼 둘레의 사물에 들른다',()=>{
 const s=creekForest(198),p=s.individuals[0],moss=O.patch(s,'moss'),spot={x:moss.x+.12,y:moss.y+.1};
 let visits=0;
 for(let i=0;i<80;i++){choose(s,p,spot);if(p.objectTask?.free)visits++;a.ok(!p.objectWait,'기다리지 않는다');}
 a.ok(visits>10,'자유 방문이 이어진다: '+visits);
});

test('1.3.197 친구 카드의 오른쪽 열 이름표 칸에 네 글자(체감온도)가 들어간다',()=>{
 const css=fs.readFileSync(web+'/forest.css','utf8');
 // 12px 글씨의 네 글자는 약 41.5px이다. 2em(24px)이던 칸에서는 막대 밑으로 11px 들어가 '체감온'으로 읽혔다.
 a.match(css,/\.stats \.stat\.two\{grid-template-columns:3\.6em minmax\(0,1fr\) 56px\}/);
 // 좁은 화면에서는 수분·영양 막대를 줄이지 않고 체감온도 줄만 넓힌다.
 a.match(css,/@media\(max-width:350px\)\{\.stats \.stat\.two\{grid-template-columns:2em minmax\(0,1fr\) 56px\}\.stats \.stat\.two\.temperature\{grid-template-columns:3\.6em minmax\(0,1fr\) 56px\}\}/);
 const app=fs.readFileSync(web+'/forest-app.js','utf8');
 a.match(app,/rangeStat\('체감온도',temp\.value,V\.TEMPERATURE_BAND,tempReadout,tempReadout,'temperature'\)/);
});
