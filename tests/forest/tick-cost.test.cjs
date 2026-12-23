const {test}=require('node:test'),a=require('node:assert/strict');
const WEB='../../app/src/main/assets/web/';
const F=require(WEB+'engine.js'),W=require(WEB+'weather-care.js'),Social=require(WEB+'social.js'),Space=require(WEB+'spatial.js'),Q=require(WEB+'stage2-fixtures.js');
// 1.3.191: 틱 시간을 줄이되 답은 그대로여야 하는 곳들. 각 검사는 고치기 전의 계산을 그대로 옮겨 적은 기준과 견준다.
const json=x=>JSON.parse(JSON.stringify(x));

test('1.3.191 틱 복제는 JSON 왕복과 같은 상태를 만든다',()=>{
 class Kept{constructor(){this.a=1;this.b=undefined;}}
 const odd={a:1,b:undefined,c:()=>1,d:Symbol('x'),e:NaN,f:Infinity,g:-Infinity,h:-0,i:[undefined,()=>1,NaN,-0,,3],j:{k:null,l:'s',m:true,n:false},
  o:new Date(0),p:new Map([[1,2]]),q:new Kept(),r:[[],[{}]],2:'two',1:'one'};
 for(const value of [odd,[],{},null,3,'s',true,[1,[2,[3,{a:[4]}]]]]){
  const want=json(value),got=F.tickClone(value);
  a.deepEqual(got,want);
  if(want&&typeof want==='object')a.equal(JSON.stringify(got),JSON.stringify(want));   // 키 차례까지
 }
 a.ok(Object.is(F.tickClone({h:-0}).h,0));
 const proto=JSON.parse('{"__proto__":{"x":1},"a":2}'),copied=F.tickClone(proto);
 a.equal(Object.getPrototypeOf(copied),Object.prototype);a.deepEqual(Object.keys(copied),['__proto__','a']);
 // 진짜 숲: 여러 틱을 지난 상태에서 틱용 복제가 JSON 복제와 글자까지 같고, 원본과 아무것도 나눠 갖지 않는다
 let s=Q.make('WX01');F.advance(s,40);
 const next=F.copyForTick(s);
 a.equal(JSON.stringify(next),JSON.stringify(json(s)));
 a.notEqual(next.individuals[0],s.individuals[0]);a.notEqual(next.patches,s.patches);
 next.individuals[0].x+=1;next.patches[0].W+=1;a.notEqual(next.individuals[0].x,s.individuals[0].x);a.notEqual(next.patches[0].W,s.patches[0].W);
});

test('1.3.191 비도 눈도 없는 틱은 구역의 비 가림을 재지 않고, 내리는 틱은 잰다',()=>{
 const real=W.rainFraction;let calls=0;W.rainFraction=(...args)=>{calls++;return real(...args);};
 try{
  const dry=F.create(0,31);dry.started=true;dry.weather.kind='sun';dry.weather.intensity=0;dry.weather.transition=0;dry.weather.remaining=200;
  a.equal(F.Environment.precipitation(dry,'rain'),0);a.equal(F.Environment.precipitation(dry,'snow'),0);
  F.step(dry);a.equal(calls,0);
  for(const kind of ['rain','snow']){
   const wet=F.create(0,31);wet.started=true;wet.weather.kind=kind;wet.weather.intensity=70;wet.weather.transition=0;wet.weather.remaining=200;
   calls=0;F.step(wet);a.equal(calls,wet.patches.length,kind);
  }
 }finally{W.rainFraction=real;}
});

test('1.3.191 구역의 비 가림 비율은 점마다 rainCover를 잰 평균과 같다',()=>{
 const s=Q.make('WX01');F.advance(s,8);   // 엘레판이 잎 우산을 편 비 오는 숲: 쉼터 지붕·잎 그늘·엘레판 잎이 다 걸린다
 a.ok(s.individuals.some(h=>h.species==='neolbi'&&W.live(s,h)));
 const host=s.individuals.find(h=>h.species==='neolbi'),g=require(WEB+'neolbi.js').geometry(host);
 const check=state=>{const seen={};for(const patch of state.patches){
  let sum=0;const n=12;
  for(let j=0;j<n;j++)for(let i=0;i<n;i++)sum+=W.rainCover(state,{x:patch.x+((i+.5)/n-.5)*.18,y:patch.y+((j+.5)/n-.5)*.18/1.6});
  const want=sum/(n*n);a.equal(W.rainFraction(state,patch),want,patch.id);seen[patch.id]=want;
 }return seen;};
 const first=check(F.clone(s));
 a.equal(first.shade,.5);a.ok(first.shelter>.5&&first.shelter<.9);a.equal(first.rock,0);
 // 이끼 자리를 엘레판의 펼친 잎 아래로 옮기면 잎이 막는 몫이 잡힌다
 const under=F.clone(s),moss=under.patches.find(z=>z.id==='moss');moss.x=g.cx;moss.y=g.cy;
 const second=check(under);a.ok(second.moss>0&&second.moss<.9,'잎 아래 '+second.moss);
});

test('1.3.191 물을 받는 자리는 열두 곳을 다 재고 고르던 자리와 같다',()=>{
 const old=(s,d,r)=>{const candidates=[];for(let k=0;k<12;k++){const angle=k*Math.PI/6,q={x:r.x+Math.cos(angle)*.075,y:r.y+Math.sin(angle)*.075/Space.ASPECT};
  if(Space.walkable(s,q)&&Space.route(s,d,q)&&!s.individuals.some(p=>p.active&&p.id!==d.id&&Space.distance(p,q)<.4*(Space.diameter(p)+Space.diameter(d))))candidates.push(q);}
  return candidates.sort((x,y)=>Space.distance(d,x)-Space.distance(d,y))[0]||null;};
 const s=F.create(0,77);s.started=true;const r=s.individuals[0];
 const d=Q.pet(s,'giver','superbum',.5,.5),crowd=Q.pet(s,'crowd','ridley',.5,.5);s.individuals.push(d,crowd);
 let picked=0,none=0,far=0;
 // 받는 친구를 바위·샘터·쉼터 곁과 빈 땅에 두고, 주는 친구는 여러 방향에서, 곁에 선 친구는 가까운 자리를 막기도 한다
 for(const [rx,ry]of [[.37,.52],[.50,.30],[.64,.56],[.23,.36],[.78,.70],[.52,.86],[.90,.40]])for(let k=0;k<8;k++){
  r.x=rx;r.y=ry;const angle=k*Math.PI/4+.3;
  d.x=rx+Math.cos(angle)*.24;d.y=ry+Math.sin(angle)*.24/Space.ASPECT;
  crowd.x=rx+Math.cos(angle)*.075;crowd.y=ry+Math.sin(angle)*.075/Space.ASPECT;   // 주는 친구 쪽 가장 가까운 자리에 선다
  crowd.active=k%2===0;
  const want=old(s,d,r),got=Social.receivePoint(s,d,r);
  a.deepEqual(got,want);
  if(!want)none++;else{picked++;const nearest=Math.min(...Array.from({length:12},(_,i)=>Space.distance(d,{x:r.x+Math.cos(i*Math.PI/6)*.075,y:r.y+Math.sin(i*Math.PI/6)*.075/Space.ASPECT})));if(Space.distance(d,want)>nearest+1e-9)far++;}
 }
 a.ok(picked>30,'고른 자리 '+picked);a.ok(far>5,'가장 가까운 자리가 막혀 다음 자리를 고른 경우 '+far);
});

test('1.3.191 쉼터 자리 후보는 틱 밖에서 한 조합씩 채워지고, 다 채우면 더 하지 않는다',()=>{
 const Sh=require(WEB+'shelter.js'),fs=require('node:fs');
 const s=F.create(0,91),base=s.shelters.facilities[0];
 base.x+=.0137;base.y+=.0071;   // 다른 검사가 채워 둔 적 없는 자리
 s.shelters.facilities.push({...base,id:'second',x:base.x+.4,y:base.y+.3});
 s.individuals.push(Q.pet(s,'a','neolbi',.5,.5),Q.pet(s,'b','superbum',.6,.5),Q.pet(s,'c','ridley',.4,.6));   // 리들리가 둘: 조합은 하나
 const kinds=new Set(s.individuals.map(p=>p.species+':'+Sh.stage(p))).size;
 a.equal(kinds,3);
 let slices=0;while(!Sh.warmSeats(s,0)){slices++;a.ok(slices<50);}
 a.equal(slices,kinds*s.shelters.facilities.length);   // 몫이 0이면 부를 때마다 조합 하나
 a.equal(Sh.warmSeats(s,0),true);a.equal(Sh.warmSeats(s,0),true);
 const before=JSON.stringify(s);Sh.warmSeats(s,50);a.equal(JSON.stringify(s),before);   // 숲의 기록은 건드리지 않는다
 for(const f of s.shelters.facilities)for(const p of s.individuals)a.ok(Sh.seat({...s,individuals:[p]},f,p),f.id+' '+p.species);
 // 넉넉한 몫이면 한 번에 끝난다
 const t=F.create(0,92);t.shelters.facilities[0].x+=.0213;a.equal(Sh.warmSeats(t,1e6),true);
 a.equal(Sh.warmSeats({},5),true);a.equal(Sh.warmSeats(null,5),true);
 // 앱: 입장 화면에서 첫 장면이 준비된 뒤와, 틱이 없는 프레임에서 부른다
 const app=fs.readFileSync(__dirname+'/'+WEB+'forest-app.js','utf8');
 a.match(app,/if\(drawn&&entering\)\{priming=false;finishEnter\(\);return;\}/);
 a.match(app,/if\(drawn&&\(document\.hidden\|\|F\.Shelter\.warmSeats\(state,8\)\)\)\{priming=false;return;\}/);
 a.match(app,/if\(!steps\)F\.Shelter\.warmSeats\(state,4\);/);
});
