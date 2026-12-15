/* 1.3.107 대숲: 바람들판 남단(y 5.02)에서 아래로 세 화면. 위는 억새가 섞인 성긴 초입,
   가운데는 줄기가 빽빽한 밀생 구간과 그 아래 작은 공터, 끝자락은 다시 성글어지며 시야가 열린다.
   배치는 좌표만으로 정해지는 결정적 값이라 저장에 남기지 않는다. */
(function(root,factory){
 const dependency=(name,global)=>typeof module==='object'?require('./'+name+'.js'):root[global];
 const api=factory(dependency('world','ForestWorld'),dependency('meadow-puddles','ForestMeadowPuddles'));
 if(typeof module==='object')module.exports=api;else root.ForestBambooGrove=api;
})(globalThis,function(World,Puddles){
'use strict';
const Env=()=>typeof module==='object'?require('./environment.js'):globalThis.ForestEnvironment;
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
 if(!shootSeason(cal)){if(s.world.bambooShoots)delete s.world.bambooShoots;return [];}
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
 liveShoots,shoot,isShoot,shootSeason,validateShoots,windCover,shade,restSpot,SHADE_MAX,inside,clearing,hash};
});
