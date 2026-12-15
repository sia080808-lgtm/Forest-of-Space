/* 1.3.107 대숲: 바람들판 남단(y 5.02)에서 아래로 세 화면. 위는 억새가 섞인 성긴 초입,
   가운데는 줄기가 빽빽한 밀생 구간과 그 아래 작은 공터, 끝자락은 다시 성글어지며 시야가 열린다.
   배치는 좌표만으로 정해지는 결정적 값이라 저장에 남기지 않는다. */
(function(root,factory){
 const dependency=(name,global)=>typeof module==='object'?require('./'+name+'.js'):root[global];
 const api=factory(dependency('world','ForestWorld'),dependency('meadow-puddles','ForestMeadowPuddles'),
  dependency('bamboo-placement','ForestBambooPlacement'));
 if(typeof module==='object')module.exports=api;else root.ForestBambooGrove=api;
})(globalThis,function(World,Puddles,Place){
'use strict';
const Env=()=>typeof module==='object'?require('./environment.js'):globalThis.ForestEnvironment;
const Decay=()=>typeof module==='object'?require('./bamboo-decay.js'):globalThis.ForestBambooDecay;
const Y0=World.SOUTH_SCROLL_END, Y1=World.LOWER_SCROLL_END;      // 5.02 ~ 8.02
const ENTRY_END=Y0+1.0, DENSE_END=Y0+2.0;                        // 초입 / 밀생+공터 / 끝자락
const CLEARING=Object.freeze({x:1.60,y:Y0+1.74,rx:.42,ry:.26});  // 가운데 화면의 공터
// 반그늘 쉼터는 공터 한가운데보다 조금 위에 둔다. 아래쪽에 두면 앞 줄기에 가리고 하단 안내 바와 겹친다.
const REST=Object.freeze({x:CLEARING.x-CLEARING.rx*.62,y:CLEARING.y-CLEARING.ry*.12});
const REST_CLEAR=Object.freeze({rx:.17,ry:.085});
const SIDES=World.MAP_SIDES;

const hash=n=>{const x=Math.sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x);};
const smooth=t=>t*t*(3-2*t);
const clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v;

/* 그 자리의 대나무 밀도 0~1. 초입은 성글고 가운데가 가장 빽빽하며 끝자락은 열린다.
   공터와 쉼터 자리, 샛길은 비워 둔다. 공터 바로 바깥은 오히려 빽빽하게 해서 '방'의 벽을 만든다. */
function density(x,y){
 if(y<Y0||y>Y1)return 0;
 const t=(y-Y0)/(Y1-Y0);
 let d=t<.30?.24+smooth(t/.30)*.34:t<.66?.58+smooth((t-.30)/.36)*.42
  :Math.pow(1-(t-.66)/.34,2)*.88+.12;
 const c=Math.hypot((x-CLEARING.x)/CLEARING.rx,(y-CLEARING.y)/CLEARING.ry);
 if(c<.88)d*=smooth(clamp((c-.30)/.58));
 else if(c<1.9)d*=1+.42*smooth(clamp((1.9-c)/1.02));   // 공터를 둘러싼 벽
 const r=Math.hypot((x-REST.x)/REST_CLEAR.rx,(y-REST.y)/REST_CLEAR.ry);
 if(r<1.3)d*=smooth(clamp((r-.55)/.75));
 // 샛길은 친구가 지나갈 만큼 넓게 비운다 (엘레판 100px까지 통과)
 const trail=Math.abs(x-Puddles.trailX(y));
 if(trail<.18)d*=smooth(clamp((trail-.095)/.085));
 return clamp(d);
}

/* 줄기 목록. 밑동 y가 깊이를 정해 아래쪽일수록 굵고 진하다.
   키는 한 화면을 넘지 않게 잘라, 밀생 구간의 줄기가 초입 화면까지 올라와 덮는 것을 막는다. */
function layout(){
 const culms=[];
 const stepX=.115, stepY=.072;
 let n=0;
 for(let y=Y0-.04;y<=Y1+.04;y+=stepY){
  for(let x=SIDES.x0;x<=SIDES.x1;x+=stepX){
   n++;
   const jx=x+(hash(n*1.7)-.5)*stepX*1.6, jy=y+(hash(n*2.3)-.5)*stepY*1.5;
   const d=density(jx,jy);
   if(d<=0||hash(n*3.1)>d*.72)continue;
   const near=clamp((jy-Y0)/(Y1-Y0)*.26+hash(n*5.9)*.74);
   culms.push({
    x:jx,y:jy,seed:n,
    depth:near,
    height:(.50+hash(n*4.7)*.42)*(.72+near*.52),
    lean:(hash(n*6.3)-.5)*.5,
    sway:hash(n*7.1)*6.28
   });
  }
 }
 return culms.sort((a,b)=>a.y-b.y);
}

let cached=null;
const culms=()=>cached??=layout();

// 죽순: 봄~초여름에만. 보이는 x 범위 안에서 화면마다 둘씩, 서로 떨어뜨려 둔다.
function shoots(){
 const out=[];
 for(const band of [[Y0,Y0+1],[Y0+1,Y0+2],[Y0+2,Y1]]){
  let put=0;
  for(const g of culms()){
   if(put>=2)break;
   if(g.y<band[0]||g.y>=band[1]||g.x<1.12||g.x>2.14)continue;
   const d=density(g.x+.03,g.y+.02);
   if(d<.1||d>.8)continue;
   const at={x:g.x+.035,y:g.y+.025,seed:g.seed,size:.62+hash(g.seed*9.1)*.3};
   if(out.some(q=>Math.abs(q.y-at.y)<.22))continue;
   out.push(at);put++;
  }
 }
 return out;
}
let shootCache=null;
const shootList=()=>shootCache??=shoots();

/* 죽순은 봄과 초여름에만 땅에서 올라온다. 소량의 양분 먹이이고, 친구가 먹은 만큼 줄어
   다 먹으면 사라진다. 더피 양분더미와 같은 모양이라 기존 섭식 흐름을 그대로 탄다.
   해가 바뀌면 그 해의 죽순이 새로 난다. */
const SHOOT_U=1.4;
const isShoot=id=>typeof id==='string'&&/^bamboo-shoot-[1-9]\d*$/.test(id);
function shootSeason(cal){return cal.id==='spring'||cal.id==='summer'&&cal.day<=2;}
function liveShoots(s){
 if(!s?.world||!World.areaOpen(s,'lower'))return [];
 const cal=Env().calendar(s);
 if(!shootSeason(cal))return [];
 let st=s.world.bambooShoots;
 if(!st||st.year!==cal.year){
  st=s.world.bambooShoots={year:cal.year,list:shootList().map(q=>({
   id:'bamboo-shoot-'+q.seed,x:q.x,y:q.y,U:SHOOT_U,W:0,size:q.size}))};
 }
 return st.list.filter(q=>q.U>1e-6);
}
const shoot=(s,id)=>liveShoots(s).find(q=>q.id===id)||null;
function validateShoots(s){
 const st=s?.world?.bambooShoots;
 if(st===undefined)return;
 if(!st||!Number.isSafeInteger(st.year)||st.year<1||!Array.isArray(st.list)||st.list.length>12||
  st.list.some(q=>!q||!isShoot(q.id)||!Number.isFinite(q.x)||!Number.isFinite(q.y)||
   !Number.isFinite(q.U)||q.U<0||q.U>SHOOT_U+1e-9||q.W!==0||!Number.isFinite(q.size)||
   q.gnaw!==undefined&&(!Number.isFinite(q.gnaw)||q.gnaw<0||q.gnaw>.5)))
  throw Error('대숲 죽순 기록을 확인해 주세요.');
}


/* 1.3.107 대숲의 한살이. 해마다 한 그루가 늙어 잎이 누렇게 변하고, 강풍이 부는 날 쓰러져
   두 계절에 걸쳐 삭아 사라진다. 봄 죽순 가운데 친구도 등줄쥐도 끝내 먹지 않고 가장 많이 남은
   하나가 그 자리에서 어린 줄기로 서서, 두 해에 걸쳐 굵어진다. 그래서 숲의 그루 수는 유지되고
   배치는 해가 갈수록 조금씩 달라진다. 배치 자체는 그대로 두고 어느 그루가 어떤 단계인지만 저장한다. */
const SEASON=3600, FULL_YEAR=SEASON*4;
const clock=cal=>(cal.year-1)*FULL_YEAR+Math.min(FULL_YEAR,cal.index*SEASON+cal.into);
const CYCLE=Object.freeze({
 ROT:SEASON*2,          // 쓰러진 뒤 삭아 사라지기까지
 GROW:FULL_YEAR*2,      // 어린 줄기가 다 굵어지기까지
 WIND:60,               // 이만큼 부는 날 마른 줄기가 쓰러진다
 DRY_MAX:3, GONE_MAX:24, YOUNG_MAX:12,
 YOUNG_MIN:.34          // 갓 선 어린 줄기의 크기
});
/* 쓰러진 줄기는 삭으면서 밑동에 거름을 내놓는다. 친구와 등줄쥐가 먹고, 남은 것은 흙으로 돌아간다.
   줄기 위에는 둘까지 걸터앉아 쉴 수 있다. 대숲에서 봄 죽순 말고 먹을 것이 생기는 자리다. */
/* 쓰러진 줄기는 네 단계를 거쳐 삭는다(PR #336 그림): 쓰러진 직후 → 마르는 중 → 삭는 중 → 거름.
   그루터기는 네 단계 모두 원래 자리에 남는다(그림 안에 있다). 거름은 마지막 단계에서
   한 줄기에 한 곳만 생기고, 그 한 곳에서 친구가 영양을 얻는다. */
const STAGE=Object.freeze(['fallen','drying','leaf-litter','compost']);
const LOG=Object.freeze({U:3,SEAT:2,
 COMPOST:.75,    // 이 진행률부터 거름이 모인다(마지막 단계)
 W:2.2,          // 쓰러진 직후~마르는 중, 끊어진 마디에 고이는 물의 상한
 CATCH:.022,     // 비 1.0에 1초당 받는 양
 EVAP:1/36/60,   // 습지 웅덩이와 같은 느린 증발 (1초당)
 WET:.5});       // 이 진행률을 넘기면 마디가 삭아 물이 고이지 않는다
const isLog=id=>typeof id==='string'&&/^bamboo-log-[0-9]+$/.test(id);
const EMPTY=Object.freeze({gone:new Set(),dry:new Set(),fallen:new Map(),young:[]});
let trunkCache=null;
// 배치 가운데 대나무 줄기만. 쉼터 돌은 늙지 않는다.
function trunks(){
 if(trunkCache)return trunkCache;
 const list=Place?.objects;
 if(!list)return [];
 return trunkCache=list.map((o,i)=>({o,i})).filter(q=>q.o.a.startsWith('bamboo-'));
}
const cycleOf=s=>!s?.world||!World.areaOpen(s,'lower')?null
 :(s.world.bambooCycle??={year:0,gone:[],dry:[],fallen:[],young:[]});

function ageOne(st){
 if(st.dry.length>=CYCLE.DRY_MAX)return;
 const standing=trunks().filter(q=>q.o.x>0&&q.o.x<3.05&&!st.gone.includes(q.i)&&
  !st.dry.includes(q.i)&&!st.fallen.some(f=>f.i===q.i));
 if(!standing.length)return;
 st.dry.push(standing[Math.floor(hash(st.year*13.7+7.3)*standing.length)].i);
}
// 계절이 끝나면 남은 죽순을 거둔다. 가장 많이 남은 하나만 줄기가 되고 나머지는 땅으로 돌아간다.
function sprout(s,st,cal,now){
 const sh=s.world.bambooShoots;
 if(!sh||shootSeason(cal))return;
 const best=sh.list.filter(q=>q.U>1e-6).sort((a,b)=>b.U-a.U)[0];
 if(best){
  // 목록이 가득 차면 가장 먼저 선 줄기는 숲에 녹아든 것으로 보고, 가장 오래 비어 있던 자리가 다시 찬다.
  if(st.young.length>=CYCLE.YOUNG_MAX){st.young.shift();if(st.gone.length)st.gone.shift();}
  st.young.push({x:best.x,y:best.y,at:now});
 }
 delete s.world.bambooShoots;
}
function cycleStep(s){
 const st=cycleOf(s);
 if(!st)return;
 const cal=Env().calendar(s),now=clock(cal);
 if(st.year!==cal.year){
  const first=!st.year;
  st.year=cal.year;
  if(!first)ageOne(st);          // 처음 들어온 해에는 아직 아무도 늙지 않는다
 }
 if((s.weather?.wind??0)>=CYCLE.WIND&&st.dry.length){
  const i=st.dry.shift(),o=trunks().find(q=>q.i===i)?.o;
  st.fallen.push({i,at:now,x:o?.x??0,y:o?.y??Y0,U:0,W:0,water:0,seep:0});
 }
 const E=Env(),rain=E.precipitation(s,'rain'),wet=rain>0||['rain','fog','snow'].includes(s.weather?.kind);
 for(const q of st.fallen){
  // 삭는 동안 밑동에 거름이 배어 나온다. 이미 배어 나온 양(seep)과 남은 양(U)을 따로 센다.
  if(q.x===undefined){const o=trunks().find(z=>z.i===q.i)?.o;q.x=o?.x??0;q.y=o?.y??Y0;}
  q.U??=0;q.W=0;q.water??=0;q.seep??=0;
  const run=clamp((now-q.at)/CYCLE.ROT);
  // 거름은 마지막 단계에서만 모인다. 한 줄기에 한 곳이고, 그 자리가 곧 친구가 먹는 자리다.
  const want=run<=LOG.COMPOST?0:LOG.U*clamp((run-LOG.COMPOST)/(1-LOG.COMPOST));
  if(want>q.seep+1e-9){q.U=Math.min(LOG.U,q.U+(want-q.seep));q.seep=want;}
  // 끊어진 마디가 그릇이 된다. 비에 고이고 맑은 날 마른다. 삭아 내리면 그릇이 사라진다.
  if(run>LOG.WET){
   if(q.water>0){s.ledger.outflow=(s.ledger.outflow||0)+q.water;q.water=0;}
  }else if(rain>0){
   const n=Math.min(LOG.CATCH*rain,LOG.W-q.water);
   if(n>0){q.water+=n;s.ledger.rain+=n;}
  }else if(!wet&&q.water>0){
   // 마디 안은 좁고 그늘져 잘 마르지 않는다. 습지 웅덩이와 같은 느린 속도를 쓴다.
   const n=Math.min(LOG.EVAP,q.water);
   if(n>0){q.water-=n;s.ledger.evaporation+=n;}
  }
 }
 for(let i=st.fallen.length-1;i>=0;i--)if(now-st.fallen[i].at>=CYCLE.ROT){
  const rest=st.fallen[i].water||0;
  if(rest>0)s.ledger.outflow=(s.ledger.outflow||0)+rest;
  st.gone.push(st.fallen[i].i);
  st.fallen.splice(i,1);
 }
 while(st.gone.length>CYCLE.GONE_MAX)st.gone.shift();
 sprout(s,st,cal,now);
}
/* 렌더가 읽는 지금의 단계. fallen 값은 삭아 가며 옅어지는 불투명도다. */
/* 지금 누워 있는 줄기들. 저장된 항목을 그대로 돌려주므로 먹으면 그만큼 줄어든다. */
/* 지금 누워 있는 줄기들. 저장된 항목을 그대로 돌려주므로 먹으면 그만큼 줄어든다.
   run 은 삭아 가는 진행률(0~1), stage 는 그릴 단계, flip 은 줄기가 누운 쪽이다.
   그루터기는 늘 (x,y) 자리에 있고, 거름도 그 줄기 하나에 한 곳뿐이다. */
function logs(s){
 const st=s?.world?.bambooCycle;
 if(!st||!World.areaOpen(s,'lower'))return [];
 const now=clock(Env().calendar(s));
 return st.fallen.filter(q=>Number.isFinite(q.x)&&Number.isFinite(q.y)).map(q=>{
  const run=clamp((now-q.at)/CYCLE.ROT);
  return Object.assign(q,{id:'bamboo-log-'+q.i,run,
   stage:STAGE[Math.min(STAGE.length-1,Math.floor(run*STAGE.length))],
   flip:q.x>1.55});   // 맵 오른쪽에 선 줄기는 왼쪽으로 눕는다
 });
}
// 거름에 다가서는 자리. 그루터기에서 줄기가 누운 쪽으로 떨어져 있다.
function compostSpot(q){
 const c=Decay().contact;
 return {x:q.x+(q.flip?-c.x:c.x),y:q.y+c.y};
}
const log=(s,id)=>logs(s).find(q=>q.id===id)||null;
// 물 수지에 더해지는 양. 줄기가 삭아 사라질 때 남은 물은 흙으로 돌아간다.
const water=s=>logs(s).reduce((n,q)=>n+(q.water||0),0);
function culmState(s){
 const st=s?.world?.bambooCycle;
 if(!st||!World.areaOpen(s,'lower'))return EMPTY;
 const now=clock(Env().calendar(s));
 return {
  gone:new Set(st.gone),
  dry:new Set(st.dry),
  // 쓰러진 줄기: 삭아 가는 진행률과 그릴 단계, 누운 쪽, 쓰러진 뒤 흐른 시간
  fallen:new Map(st.fallen.map(q=>{
   const run=clamp((now-q.at)/CYCLE.ROT);
   return [q.i,{run,since:now-q.at,flip:q.x>1.55,
    stage:Math.min(STAGE.length-1,Math.floor(run*STAGE.length)),
    U:q.U??0,x:q.x,y:q.y}];
  })),
  // 죽순 자리보다 반 뼘 앞으로 내어 세운다. 어린 줄기는 빛이 드는 쪽으로 돋고,
  // 그래야 뒤에 선 굵은 줄기에 묻히지 않는다.
  young:st.young.map(q=>({x:q.x,y:q.y+.035,
   size:CYCLE.YOUNG_MIN+(1-CYCLE.YOUNG_MIN)*clamp((now-q.at)/CYCLE.GROW)}))
 };
}
function validateCycle(s){
 const st=s?.world?.bambooCycle;
 if(st===undefined)return;
 const idx=v=>Number.isSafeInteger(v)&&v>=0&&v<4096;
 const when=v=>Number.isFinite(v)&&v>=0&&v<1e9;
 if(!st||typeof st!=='object'||!Number.isSafeInteger(st.year)||st.year<0||
  !Array.isArray(st.gone)||st.gone.length>CYCLE.GONE_MAX||!st.gone.every(idx)||
  !Array.isArray(st.dry)||st.dry.length>8||!st.dry.every(idx)||
  !Array.isArray(st.fallen)||st.fallen.length>8||
  !st.fallen.every(q=>q&&typeof q==='object'&&idx(q.i)&&when(q.at)&&
   (q.x===undefined||Number.isFinite(q.x)&&Number.isFinite(q.y))&&
   (q.U===undefined||Number.isFinite(q.U)&&q.U>=0&&q.U<=LOG.U+1e-9)&&
   (q.W===undefined||q.W===0)&&
   (q.water===undefined||Number.isFinite(q.water)&&q.water>=0&&q.water<=LOG.W+1e-9)&&
   (q.seep===undefined||Number.isFinite(q.seep)&&q.seep>=0&&q.seep<=LOG.U+1e-9))||
  !Array.isArray(st.young)||st.young.length>CYCLE.YOUNG_MAX||
  !st.young.every(q=>q&&typeof q==='object'&&Number.isFinite(q.x)&&Number.isFinite(q.y)&&when(q.at)))
  throw Error('대숲 줄기 기록을 확인해 주세요.');
}

/* 바람 차폐: 밀생은 트인 곳 풍속의 35~50%, 성긴 가장자리는 65~85%가 되게 한다.
   국소 풍속에 한 번만 곱해지며, 위도 보정에는 영향을 주지 않는다. */
/* 1.3.107 반그늘: 줄기가 빽빽할수록 그늘이 짙다. 공터 가운데는 하늘이 열려 그늘이 거의 없지만,
   공터를 둘러싼 높은 벽이 북쪽 가장자리의 쉼 자리에는 하루 내내 그늘을 드리운다. */
const SHADE_MAX=.56;
function shade(s,p){
 if(!p||!World.areaOpen(s,'lower')||p.y<Y0-.02||p.y>Y1+.02)return 0;
 let v=Math.pow(density(p.x,p.y),.8)*SHADE_MAX;
 const r=Math.hypot((p.x-REST.x)/(REST_CLEAR.rx*1.25),(p.y-REST.y)/(REST_CLEAR.ry*1.25));
 if(r<1)v=Math.max(v,.42*(1-r*r*.30));
 return clamp(v,0,SHADE_MAX);
}
const restSpot=s=>World.areaOpen(s,'lower')?{x:REST.x,y:REST.y}:null;
function windCover(s,p){
 if(!p||!World.areaOpen(s,'lower'))return 0;
 const d=density(p.x,p.y);
 if(d<=0)return 0;
 return clamp(Math.pow(d,.7)*.62,0,.62);
}

const inside=p=>!!p&&p.y>=Y0&&p.y<=Y1;
const clearing=()=>CLEARING;

return {Y0,Y1,ENTRY_END,DENSE_END,CLEARING,REST,REST_CLEAR,SHOOT_U,density,culms,shootList,
 liveShoots,shoot,isShoot,shootSeason,validateShoots,windCover,shade,restSpot,SHADE_MAX,inside,clearing,hash,
 CYCLE,LOG,cycleStep,culmState,validateCycle,trunks,logs,log,water,isLog,compostSpot,STAGE};
});
