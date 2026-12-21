(function(root,factory){
 const api=factory(typeof module==='object'?require('./world.js'):root.ForestWorld);
 if(typeof module==='object')module.exports=api;else root.ForestMeadowPuddles=api;
})(globalThis,function(World){
'use strict';
/* 1.3.165: 얼음 문턱을 .30에서 .55로. 두께가 .33이면 살얼음이라 화면에는 거의 물로 보이는데
   마실 수 없다고 판정해 어긋났다. 절반쯤 얼어야 못 마신다. 포근한 겨울(촉촉한 숲)의 바람들판은
   두께가 .33을 넘지 않으므로 다섯 웅덩이가 모두 물로 남고, 온화한 겨울부터는 전부 언다. */
const NAME='빗물 웅덩이', VOLUME_SCALE=6, FREEZE_LIMIT=.55;
const WETLAND_EVAPORATION=1/36;
const clamp=n=>Math.max(0,Math.min(1,n));
const bounds=Object.freeze({x0:World.MAP_SIDES.x0+.20,x1:World.MAP_SIDES.x1-.20,y0:World.SOUTH_STREAM.end,y1:World.SOUTH_SCROLL_END-.09});
const defaults=Object.freeze([
 [.78,3.20,.152,.040,.68],
 [2.33,3.55,.183,.047,.92],
 [.83,3.93,.265,.062,1.40],
 [2.04,4.42,.122,.034,.55],
 [.89,4.66,.200,.052,1.02]
].map(([x,y,rx,ry,capacity],i)=>Object.freeze({id:'meadow-puddle-'+(i+1),x,y,rx,ry,capacity:Math.round(capacity*VOLUME_SCALE*100)/100,seed:i*1.9+.7,water:0})));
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
const frozen=(s,p)=>World.streamIce(s)*World.iceDepth(s,p)>=FREEZE_LIMIT;
const liquid=(s,id)=>{const p=find(s,id);return p?.water>0&&!frozen(s,p)?p:null;};
const total=s=>s.world?.meadowPuddles?.reduce((sum,p)=>sum+p.water,0)??0;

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
 const trail=[box.y0,next.y,box.y1].map(trailX);
 if(box.x0<Math.max(...trail)+.12&&box.x1>Math.min(...trail)-.12)
  throw Error('가운데 흙길을 비워주세요.');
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

function step(s,rain,ice,cover,exposure){
 if(!World.areaOpen(s,'meadow')||!s.world.meadowPuddles&&rain<=0)return;
 const pools=s.world.meadowPuddles??=defaults.map(p=>({...p}));
 const dryness=clamp((65-s.climate.H)/65),heat=clamp(s.climate.T/100),wind=clamp(s.weather.wind/100);
 for(const p of pools){
  const input=rain>0?VOLUME_SCALE*rain*exposure*(1-cover(s,p))*(.77+p.capacity/VOLUME_SCALE*.26)*(1-ice):0;
  const raw=p.water+input,stored=Math.min(raw,p.capacity);
  const exposedSurface=.55+.45*stored/p.capacity;
  const dryLoss=(.005+.023*dryness+.010*heat+.013*wind)*WETLAND_EVAPORATION*exposedSurface;
  const loss=Math.min(stored,(input>0?.005:dryLoss)*VOLUME_SCALE*(1-ice)*(1-ice)/Math.sqrt(p.capacity/VOLUME_SCALE));
  p.water=stored-loss;
  s.ledger.rain+=input;s.ledger.evaporation+=loss;s.ledger.outflow+=raw-stored;
 }
}

function migrate(s){
 for(const p of s.world?.meadowPuddles??[]){
  const d=defaults.find(c=>c.id===p.id);
  if(d&&p.capacity===Math.round(d.capacity/VOLUME_SCALE*100)/100)p.capacity=d.capacity;
 }
}
function validate(s){
 const pools=s.world?.meadowPuddles;
 if(pools===undefined)return;
 if(!Array.isArray(pools)||pools.length!==defaults.length||pools.some((p,i)=>{
  const d=defaults[i];
  return !p||p.id!==d.id||p.rx!==d.rx||p.ry!==d.ry||p.seed!==d.seed||p.capacity!==d.capacity||
   !Number.isFinite(p.x)||!Number.isFinite(p.y)||!fits(footprint(p,1.12))||!Number.isFinite(p.water)||p.water<0||p.water>d.capacity;
 }))throw Error('바람 들판의 웅덩이 기록을 확인해 주세요.');
}
return {label,active,find,isId,frozen,liquid,total,trailX,footprint,preview,move,step,migrate,validate};
});
