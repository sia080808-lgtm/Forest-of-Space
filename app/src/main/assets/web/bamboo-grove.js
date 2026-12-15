/* 1.3.107 대숲: 바람들판 남단(y 5.02)에서 아래로 세 화면. 위는 억새가 섞인 성긴 초입,
   가운데는 줄기가 빽빽한 밀생 구간과 그 아래 작은 공터, 끝자락은 다시 성글어지며 시야가 열린다.
   배치는 좌표만으로 정해지는 결정적 값이라 저장에 남기지 않는다. */
(function(root,factory){
 const dependency=(name,global)=>typeof module==='object'?require('./'+name+'.js'):root[global];
 const api=factory(dependency('world','ForestWorld'),dependency('meadow-puddles','ForestMeadowPuddles'));
 if(typeof module==='object')module.exports=api;else root.ForestBambooGrove=api;
})(globalThis,function(World,Puddles){
'use strict';
const Y0=World.SOUTH_SCROLL_END, Y1=World.LOWER_SCROLL_END;      // 5.02 ~ 8.02
const ENTRY_END=Y0+1.0, DENSE_END=Y0+2.0;                        // 초입 / 밀생+공터 / 끝자락
const CLEARING=Object.freeze({x:1.62,y:Y0+1.74,rx:.66,ry:.30});  // 가운데 화면 아래쪽의 공터
const SIDES=World.MAP_SIDES;

const hash=n=>{const x=Math.sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x);};
const smooth=t=>t*t*(3-2*t);
const clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v;

// 그 자리의 대나무 밀도 0~1. 초입은 성글고, 가운데가 가장 빽빽하며, 공터와 샛길은 비어 있다.
function density(x,y){
 if(y<Y0||y>Y1)return 0;
 const t=(y-Y0)/(Y1-Y0);
 let d=t<.33?smooth(t/.33)*.66:t<.70?.66+smooth((t-.33)/.37)*.34:1-smooth((t-.70)/.30)*.84;
 const c=Math.hypot((x-CLEARING.x)/CLEARING.rx,(y-CLEARING.y)/CLEARING.ry);
 if(c<1.3)d*=smooth(clamp((c-.62)/.68));
 const trail=Math.abs(x-Puddles.trailX(y));
 if(trail<.105)d*=smooth(clamp((trail-.03)/.075));
 return clamp(d);
}

/* 줄기 목록. 격자를 훑으며 밀도에 따라 세운다. 밑동 y가 깊이를 정해 아래쪽일수록 굵고 진하다. */
function layout(){
 const culms=[];
 const stepX=.168, stepY=.115;
 let n=0;
 for(let y=Y0-.04;y<=Y1+.04;y+=stepY){
  for(let x=SIDES.x0;x<=SIDES.x1;x+=stepX){
   n++;
   const jx=x+(hash(n*1.7)-.5)*stepX*1.6, jy=y+(hash(n*2.3)-.5)*stepY*1.5;
   const d=density(jx,jy);
   if(d<=0||hash(n*3.1)>d*.95)continue;
   const near=clamp((jy-Y0)/(Y1-Y0)*.55+hash(n*5.9)*.45);
   culms.push({
    x:jx,y:jy,seed:n,
    depth:near,
    height:(.62+hash(n*4.7)*.78)*(.7+near*.7),
    lean:(hash(n*6.3)-.5)*.5,
    sway:hash(n*7.1)*6.28
   });
  }
 }
 return culms.sort((a,b)=>a.y-b.y);
}

let cached=null;
const culms=()=>cached??=layout();

// 죽순: 봄~초여름에만, 밀도가 어중간한 가장자리에 드문드문
function shoots(){
 const out=[];
 for(const g of culms())if(g.seed%11===0){
  const d=density(g.x+.03,g.y+.02);
  if(d>.2&&d<.75)out.push({x:g.x+.03,y:g.y+.02,seed:g.seed,size:.8+hash(g.seed*9.1)*.5});
 }
 return out;
}
let shootCache=null;
const shootList=()=>shootCache??=shoots();

/* 바람 차폐: 밀생은 트인 곳 풍속의 35~50%, 성긴 가장자리는 65~85%가 되게 한다.
   국소 풍속에 한 번만 곱해지며, 위도 보정에는 영향을 주지 않는다. */
function windCover(s,p){
 if(!p||!World.areaOpen(s,'lower'))return 0;
 const d=density(p.x,p.y);
 if(d<=0)return 0;
 return clamp(Math.pow(d,.7)*.62,0,.62);
}

const inside=p=>!!p&&p.y>=Y0&&p.y<=Y1;
const clearing=()=>CLEARING;
// 반그늘 쉼터: 공터 서쪽 가장자리의 쓰러진 대나무와 그 옆 돌
const REST=Object.freeze({x:CLEARING.x-CLEARING.rx*.72,y:CLEARING.y+CLEARING.ry*.30});

return {Y0,Y1,ENTRY_END,DENSE_END,CLEARING,REST,density,culms,shootList,windCover,inside,clearing,hash};
});
