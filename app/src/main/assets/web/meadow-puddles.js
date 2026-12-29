(function(root,factory){
 const api=factory(typeof module==='object'?require('./world.js'):root.ForestWorld);
 if(typeof module==='object')module.exports=api;else root.ForestMeadowPuddles=api;
})(globalThis,function(World){
'use strict';
/* 1.3.165: 얼음 문턱을 .30에서 .55로. 두께가 .33이면 살얼음이라 화면에는 거의 물로 보이는데
   마실 수 없다고 판정해 어긋났다. 절반쯤 얼어야 못 마신다. 포근한 겨울(촉촉한 숲)의 바람들판은
   두께가 .33을 넘지 않으므로 다섯 웅덩이가 모두 물로 남고, 온화한 겨울부터는 전부 언다. */
/* 1.3.222 (user: "억새숲 물웅덩이 물량 늘리고(지금의 3배)", "다섯 웅덩이 다 안얼게. 그래야 의미 있을 거 같음. 애들이 물 찾으러
   내려올 거 아냐."): 물량을 세 배로(6 → 18) 늘리고, 바람들판의 웅덩이는 얼지 않는다. 근거는 샘솟는 물이다 — 땅속 물은 한 해 내내
   10~15도 안팎이라 바닥에서 물이 스며 나오는 웅덩이는 한겨울에도 열려 있고, 겨울에 짐승이 모이는 물자리가 그런 곳이다.
   FREEZE_LIMIT 와 iceDepth 를 읽던 판정(1.3.165)은 쓰지 않는다. */
/* (user: "증발은 예전 양으로 두고 용량만 3배로 해"): 그릇만 커진다. 비로 차는 양·증발·눈이 쌓이고 녹는 양은 예전(6배 때) 그대로다.
   그래서 가득 찬 웅덩이는 가뭄에 세 배 오래 가고, 빈 웅덩이가 가득 차는 데도 세 배 걸린다. FLOW_SCALE 이 그 예전 양이다. */
const NAME='빗물 웅덩이', VOLUME_SCALE=18, FLOW_SCALE=6, OLD_SCALES=Object.freeze([1,6]);
const WETLAND_EVAPORATION=1/36;
/* (user: "억새 숲 전체가 지하수 개념으로 조금씩 찬다는 개념도 넣음이 좋을 거 같음. 다만, 증발량이 차는 속도보다 높으면 마르는 거고.
   물론 바싹 마를 경우는 거의 없을 거 같긴 하지만"): 다섯 웅덩이 모두 땅속 물이 조금씩 스며든다. 속도는 증발식과 같은 단위의
   계수 하나(SEEP)다. 증발 계수는 축축하고 서늘하고 잔잔하면 .005, 건조·더위·바람이 겹치면 .05 가까이 오른다. 수면이 낮으면 증발이
   55 % 까지 줄므로, 계수가 .016/.55 ≈ .029 를 넘는 날이 이어질 때만 바닥까지 마른다. 그 아래에서는 어느 높이에서 멈춘다.
   들어온 물은 대숲 샘물과 같은 원장 칸(spring)에 적는다. 가득 차면 더 스미지 않는다(넘쳐 흐르지 않는다). */
const SEEP=.016;
const clamp=n=>Math.max(0,Math.min(1,n));
const bounds=Object.freeze({x0:World.MAP_SIDES.x0+.20,x1:World.MAP_SIDES.x1-.20,y0:World.SOUTH_STREAM.end,y1:World.SOUTH_SCROLL_END-.09});
const defaults=Object.freeze([
 [.78,3.20,.152,.040,.68],
 [2.33,3.55,.183,.047,.92],
 [.83,3.93,.265,.062,1.40],
 [2.04,4.42,.122,.034,.55],
 [.89,4.66,.200,.052,1.02]
].map(([x,y,rx,ry,capacity],i)=>Object.freeze({id:'meadow-puddle-'+(i+1),x,y:World.layout?.mapY(y)??y,rx,ry,capacity:Math.round(capacity*VOLUME_SCALE*100)/100,seed:i*1.9+.7,water:0})));
const label=id=>NAME+' '+id.at(-1);
const records=s=>s.world?.meadowPuddles??defaults;
const active=s=>World.areaOpen(s,'meadow')?records(s):[];
const find=(s,id)=>active(s).find(p=>p.id===id);
const isId=id=>typeof id==='string'&&id.startsWith('meadow-puddle-');
/* 1.3.165 (user: "바람들판 웅덩이는 안 언다고 해야하나? 위도가 내려갈 수록 따듯해지니까?"):
   웅덩이는 시냇가 얼음을 그대로 복사했다. 제 자리가 네 도 가까이 따뜻한 남쪽 웅덩이도 시냇가가
   얼면 같이 얼었다. 이제 겨울 진행도(시냇가 얼음)에 그 자리의 두께를 곱한다. 포근한 겨울에는
   남쪽 웅덩이가 물로 남고, 서늘한 겨울에는 바람들판도 예외 없이 언다. 자리를 넘기지 않으면
   위도를 보지 않으므로 전과 같다. */
const frozen=()=>false;
const liquid=(s,id)=>{const p=find(s,id);return p?.water>0&&!frozen(s,p)?p:null;};
/* SRS v2.41 SR-14 (user: "쌓인 눈을 겨울 물로 쳐"): 웅덩이 자리에는 눈도 쌓인다. 물이 얼었거나 말랐어도
   쌓인 눈이 있으면 친구가 그 눈을 먹는다. 샘터의 snowWater와 같은 결이다: 내릴 때 원장에 적고,
   따뜻해지면 녹아 웅덩이 물이 된다. 눈이 없던 저장에는 snow 칸이 없다(0과 같다). */
const SNOW=Object.freeze({share:12/60,least:.35,melt:.2});
// 지금 마실(먹을) 수 있는 것: 얼지 않은 물이 먼저, 없으면 쌓인 눈. 고를 때는 least 이상이어야 한다.
// 땅속 물이 늘 조금은 스미므로, 고를 만큼(least) 고인 물이 먼저고 그다음이 쌓인 눈, 마지막이 바닥에 남은 물이다.
const key=(s,p)=>p.water>=SNOW.least?'water':(p.snow||0)>0?'snow':p.water>0?'water':null;
const usable=(s,id)=>{const p=find(s,id);return p&&key(s,p)?p:null;};
// 물이 한두 모금(.35)만 고여도 찾아가면 3틱 만에 비우고 다음 웅덩이로 옮겨 다니며 들판을 맴돈다(사용자 제보).
// 마시러 걸어갈 자리는 worth로 고른다(WORTH만큼 고였을 때). 눈과 지역 물 사정(offered)은 예전 기준 그대로.
const WORTH=2;
const offered=(s,p)=>p.water>=SNOW.least&&!frozen(s,p)?p.water:(p.snow||0)>=SNOW.least?p.snow:0;
const worth=(s,p)=>p.water>=WORTH&&!frozen(s,p)||(p.snow||0)>=SNOW.least;
const total=s=>s.world?.meadowPuddles?.reduce((sum,p)=>sum+p.water+(p.snow||0),0)??0;

function trailX(y){
 const {x,y:base}=World.WIND_MEADOW.arch,dy=y-base;
 const t=clamp((Math.abs(dy)-.17)/.34);
 return x+.14*Math.sin(dy*3.7)*t*t*(3-2*t);
}
const footprint=(p,pad=1)=>({x0:p.x-p.rx*pad,x1:p.x+p.rx*pad,y0:p.y-p.ry*pad,y1:p.y+p.ry*pad});
const fits=b=>b.x0>=bounds.x0&&b.x1<=bounds.x1&&b.y0>=bounds.y0&&b.y1<=bounds.y1;

function preview(s,point,id){
 const old=active(s).find(p=>p.id===id);
 if(!old)throw Error('바람 들판의 웅덩이를 확인해 주세요.');
 const next={...old,x:point.x,y:point.y},box=footprint(next,1.12);
 if(!Number.isFinite(next.x)||!Number.isFinite(next.y)||!fits(box))throw Error('웅덩이는 바람 들판 안에 놓아주세요.');
 if(World.streamCovers(s,box))throw Error('시냇물에서 조금 떨어뜨려 주세요.');
 const ruin=World.meadowRuin(s);
 if(ruin&&World.boxesOverlap(box,World.meadowRuinFootprint(ruin)))
  throw Error('고성 아치에서 조금 떨어뜨려 주세요.');
 if(records(s).some(p=>p.id!==id&&World.boxesOverlap(box,footprint(p,1.12))))
  throw Error('다른 웅덩이와 겹치지 않게 놓아주세요.');
 return next;
}

function move(s,pose){
 s.world.meadowPuddles=records(s).map(p=>p.id===pose.id?pose:{...p});
 s.layoutRevision++;
}

function step(s,rain,_ice,cover,exposure,snowfall=0){
 const ice=0;   // 1.3.222: 얼지 않는다. 호출하는 쪽의 인자 자리는 그대로 둔다.
 if(!World.areaOpen(s,'meadow'))return;   // 땅속 물이 스미므로 비가 오지 않아도 웅덩이 기록이 생긴다
 const pools=s.world.meadowPuddles??=defaults.map(p=>({...p}));
 const dryness=clamp((65-s.climate.H)/65),heat=clamp(s.climate.T/100),wind=clamp(s.weather.wind/100);
 for(const p of pools){
  const size=p.capacity/VOLUME_SCALE;   // 웅덩이의 크기(배율을 뺀 값). 흐름은 이 크기와 FLOW_SCALE 로 센다.
  const input=rain>0?FLOW_SCALE*rain*exposure*(1-cover(s,p))*(.77+size*.26)*(1-ice):0;
  const seep=Math.min(Math.max(0,p.capacity-p.water),SEEP*WETLAND_EVAPORATION*FLOW_SCALE/Math.sqrt(size));
  const raw=p.water+seep+input,stored=Math.min(raw,p.capacity);
  const exposedSurface=.55+.45*Math.min(1,stored/(size*FLOW_SCALE));   // 예전 그릇이 가득일 때의 수면을 넘지 않는다
  const dryLoss=(.005+.023*dryness+.010*heat+.013*wind)*WETLAND_EVAPORATION*exposedSurface;
  const loss=Math.min(stored,(input>0?.005:dryLoss)*FLOW_SCALE*(1-ice)*(1-ice)/Math.sqrt(size));
  p.water=stored-loss;
  s.ledger.rain+=input;s.ledger.spring=(s.ledger.spring||0)+seep;s.ledger.evaporation+=loss;s.ledger.outflow+=raw-stored;
  if(snowfall>0){
   const fall=FLOW_SCALE*SNOW.share*snowfall*exposure*(1-cover(s,p))*(.77+size*.26);
   const kept=Math.min(fall,p.capacity-(p.snow||0));
   p.snow=(p.snow||0)+kept;s.ledger.snow+=fall;s.ledger.outflow+=fall-kept;
  }
  if(p.snow>0&&s.climate.T>10&&ice<1){
   // 얼음이 낀 동안은 녹지 않는다(눈이 내린다고 액체 물이 생기지 않는다는 기존 약속 그대로).
   const melt=Math.min(p.snow,(1-ice)*size*FLOW_SCALE*SNOW.melt*(.2+1.8*clamp((s.climate.T-10)/60))/60),room=p.capacity-p.water;
   p.snow-=melt;p.water+=Math.min(melt,room);s.ledger.outflow+=Math.max(0,melt-room);
  }
  if(p.snow!==undefined&&p.snow<=1e-9){s.ledger.outflow+=p.snow;delete p.snow;}
 }
}

function migrate(s){
 for(const p of s.world?.meadowPuddles??[]){
  const d=defaults.find(c=>c.id===p.id);
  // 예전 판의 용량(1배, 6배)을 지금 용량으로 올린다. 담긴 물은 그대로 둔다(비가 오면 찬다).
  if(d&&OLD_SCALES.some(k=>p.capacity===Math.round(d.capacity/VOLUME_SCALE*k*100)/100))p.capacity=d.capacity;
 }
}
function validate(s){
 const pools=s.world?.meadowPuddles;
 if(pools===undefined)return;
 if(!Array.isArray(pools)||pools.length!==defaults.length||pools.some((p,i)=>{
  const d=defaults[i];
  return !p||p.id!==d.id||p.rx!==d.rx||p.ry!==d.ry||p.seed!==d.seed||p.capacity!==d.capacity||
   !Number.isFinite(p.x)||!Number.isFinite(p.y)||!fits(footprint(p,1.12))||!Number.isFinite(p.water)||p.water<0||p.water>d.capacity||
   p.snow!==undefined&&!(Number.isFinite(p.snow)&&p.snow>=0&&p.snow<=d.capacity+1e-9);
 }))throw Error('바람 들판의 웅덩이 기록을 확인해 주세요.');
}
return {SEEP,label,active,find,isId,frozen,liquid,SNOW,key,usable,offered,worth,total,trailX,footprint,preview,move,step,migrate,validate};
});
