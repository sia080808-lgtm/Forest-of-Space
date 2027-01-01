(function(root,factory){const api=factory();if(typeof module==='object')module.exports=api;else root.ForestVitals=api;})(globalThis,function(){
'use strict';
// SRS v2.34 능력치: 수분(B) · 영양(nutrition) · 기운(energy), photosynthesis growth, the sun rock's stored sun.
// Saved fields stay the same names so old saves and every rule that reads them keep working:
//  - 수분 = B (0..100, two-sided: dry / fit / over-wet). Rain now lands on the body (engine), root water Q drains into it.
//  - 영양 = nutrition (0..100, two-sided: lacking / fit / too rich).
//  - 기운 = energy, kept as a percentage of the friend's own 피통 (max grows with level: 60 at Lv1 .. 100 at Lv10), so
//    every existing threshold still reads a share of the pool; point changes are scaled by 100/max, so a bigger friend
//    feels the same knock less. The old mood is folded in: any mood change since the last tick becomes 기운 and mood then
//    mirrors 기운. Leaf damage still heals as before, but every new point of damage is taken from 기운.
const dep=name=>typeof module==='object'?require('./'+name+'.js'):({traits:globalThis.ForestTraits,environment:globalThis.ForestEnvironment,shelter:globalThis.ForestShelter,world:globalThis.ForestWorld,social:globalThis.ForestSocial})[name];
const Warm=typeof module==='object'?require('./warm-stone.js'):globalThis.ForestWarmStone;
const clamp=(v,a=0,b=100)=>Math.max(a,Math.min(b,v));
const NUTRITION_USE=.12/60,COMPOST_FEED=1.5/60;
const T=()=>dep('traits');
/* 적정 구간은 종마다 다르다. d 는 종족값에서 3을 뺀 칸 수(레벨이 올린 종족값도 따른다).
   수분 band(p): 물 칸이 3보다 높으면 35-2d ~ 65+4d, 아니면 35~65
   영양 band(p,'n'): 영양 칸이 3보다 높으면 35-2d ~ 65+3d, 아니면 35~65
   체감온도 tempBand(p): 하한은 추위 칸(35-3d), 상한은 햇빛 칸(65+2d)
   물·영양은 강한 종만 넓어지고 약한 종은 좁아지지 않는다. 좁히는 쪽을 넣어 보니 닿는 곳이 넓었다:
   하한을 올리면 물을 찾으러 가는 시점이 당겨져 광합성할 틈이 줄고(첫 친구 리들리가 첫 이끼를 살 때까지
   141초 → 215~537초), 상한을 내리면 약한 비에도 쉼터로 들어간다(objects.js rainRefuge 의 1.3.141 주석이
   경고한 바로 그 일). 물·영양에 약한 것은 이미 소모 속도와 피해 배율에 들어 있다.
   레벨이 넓혀 주는 폭(레벨 10에서 양쪽 10)은 수분·영양에 그대로 더한다.
   개체 취향은 여기서 읽지 않는다 — 생존 계산은 종족값 그대로(SRS v2.40 D3). */
const FIT=new Map();
const span=(d,up)=>d>0?[35-2*d,65+up*d]:[35,65];
function fit(p){
 const tr=T(),L=tr.level(p?.xp),key=(p?.species||'')+'|'+L;
 let f=FIT.get(key);
 if(!f){
  const h=tr.hex(p?.species,L),k=(L-1)*10/9,max=60+Math.round((L-1)*40/9);
  const care=([lo,hi])=>{lo=Math.round(lo-k);hi=Math.round(hi+k);return Object.freeze({L,lo,hi,warnLo:lo+5,warnHi:hi-5,mid:50,max});};
  f={water:care(span(h.water-3,4)),nutr:care(span(h.nutr-3,3)),temp:Object.freeze({lo:35-3*(h.cold-3),hi:65+2*(h.sun-3)})};
  FIT.set(key,f);
 }
 return f;
}
function band(p,kind){const f=fit(p);return kind==='n'?f.nutr:f.water;}
function tempBand(p){return p?.species?fit(p).temp:TEMPERATURE_BAND;}
function zone(v,b){return v<=15?'dangerLow':v<b.lo?'low':v<=b.hi?'ok':v<=85?'high':'dangerHigh';}
const bad=z=>z==='low'||z==='high',danger=z=>z==='dangerLow'||z==='dangerHigh';
function photoStatus(p,b=band(p)){
 const water=zone(p.B,b),nutrition=zone(p.nutrition,band(p,'n')),damage=p.damage||0;
 if(danger(water))return {halted:true,cause:water==='dangerLow'?'수분 부족':'과습'};
 if(danger(nutrition))return {halted:true,cause:nutrition==='dangerLow'?'영양 부족':'영양 과잉'};
 if(p.wetRecovery)return {halted:true,cause:'뿌리 과습 회복 중'};
 if(p.leafRecovery||damage>=30)return {halted:true,cause:'잎 손상 회복 중'};
 if(water!=='ok')return {halted:false,cause:water==='low'?'수분 부족':'과습'};
 if(nutrition!=='ok')return {halted:false,cause:nutrition==='low'?'영양 부족':'영양 과잉'};
 if(damage>=5)return {halted:false,cause:'잎 손상'};
 return {halted:false,cause:null};
}
const rooted=p=>p.perchTree!==undefined&&(p.rootedXp??0)>=ROOT_XP;
/* 1.3.144: 레벨 10(XP 150)에 닿은 뒤의 광합성은 버리지 않고 rootedXp에 쌓인다. 레벨 표시는 10
   그대로다. 쌓인 양이 ROOT_XP에 닿고 착생한 나무가 있으면 '숲에 자리 잡은 친구'가 되고,
   그 나무에 올라 있는 동안 광합성이 조금 더 잘 된다. */
function awardPhotoGrowth(p,xp){
 if(p.xp>=150){p.rootedXp=Math.min(ROOT_XP,(p.rootedXp??0)+xp);return;}
 p.growthSeconds+=360*xp;
 while(p.growthSeconds>=360&&p.xp<150){p.growthSeconds-=360;p.xp=Math.min(150,p.xp+1);}
 if(p.xp>=150)p.growthSeconds=Math.min(p.growthSeconds,359);
}
function loseConditionEnergy(p,status){
 if(!status.cause)return;
 const b=band(p),tr=T().ofPet(p);
 const intensity=(value,fit)=>{const z=zone(value,fit);return danger(z)?2:bad(z)?1:0;};
 const rate=Math.max(status.halted?3:2,intensity(p.B,b)*tr.wet+intensity(p.nutrition,band(p,'n'))*tr.nutrWeak);
 energyPts(p,-rate/60);
}
function restNutrition(s,p){
 const excess=p.nutrition-band(p,'n').hi;
 if(excess>0&&!compostAt(s,p))p.nutrition-=Math.min(excess,1/60-NUTRITION_USE);
}
function compostAt(s,p){
 return [...Obj().patchesOf(s,'litter'),...(s.objects?.litter?.piles||[])].find(z=>z&&z.U>1&&Math.hypot(z.x-p.x,(z.y-p.y)*1.6)<.1);
}
// 기운 in points (scaled to the friend's pool)
function energyPts(p,pts){p.energy=clamp(p.energy+pts*100/band(p).max);}
function shown(p){const m=band(p).max;return {now:Math.round(p.energy*m/100),max:m};}
const dayTime=s=>((s.worldTick%1200)+1200)%1200;
const isDay=s=>{const t=dayTime(s);return t<620||t>=1150;};
// SRS v2.34 ST34-09: deep night 750..1050 for everyone; dusk 620..750 only when 기운 is under half; the shade lovers
// (엘리시·코로나) wake at 1050, the others at 1100
function sleepTime(s,p){const t=dayTime(s);if(t>=750&&t<1050)return true;if(!p)return t>=620&&t<1150;if(t>=620&&t<750)return p.energy<50;if(t>=1050&&t<1150)return !['bonbon','jureong'].includes(p.species)&&t<1100;return false;}
// the sun rock stores sun on bright days (0..100) and a friend resting on it draws it
// 1.0.1 (user: "맑은 날은 분당 5, 흐린 날은 분당 2"): the rock fills faster so it still holds some sun in a cloudy winter
const SUN=Object.freeze({clear:5/60,cloud:2/60,use:2/60}),ROCK_BOOST=1.5,ROOT_XP=75,ROOT_BOOST=1.15;
const Obj=()=>typeof module==='object'?require('./objects.js'):globalThis.ForestObjects;
const Weather=()=>typeof module==='object'?require('./weather-care.js'):globalThis.ForestWeatherCare;
function rockSun(s,id='rock'){const r=Obj().patch(s,id);return r&&Number.isFinite(r.sun)?r.sun:0;}   // read only (cards and the screen call it)
function sunStep(s,light){
 for(const r of Obj().patchesOf(s,'rock')){
  if(!Number.isFinite(r.sun))r.sun=0;
  if(!isDay(s))continue;
  if(s.weather.kind==='sun'&&light(s,r)>=60)r.sun=Math.min(100,r.sun+SUN.clear);
  else if(s.weather.kind==='cloud')r.sun=Math.min(100,r.sun+SUN.cloud);
 }
}
// 1.0.1 물가 시원함 (user: "여름 구간에는 물가 가면 기온이 좀 더 낮아질 수 있다"): on a summer day, a friend at the open
// (unfrozen) lake's edge dries half as fast (engine body water use, like the leaf shade) and feels the sun one step softer
// (light −15 for photosynthesis), so a hot dry summer is easier by the water. Pure read; nothing is saved.
const COOL=Object.freeze({reach:1.2,light:15});
function nearOpenLake(s,p){
 if(p.x<=1.15)return false;
 const W=dep('world');
 return W.liquidLake(s)&&W.waterD(p.x,p.y)<COOL.reach;
}
function coolAt(s,p){return isDay(s)&&dep('environment').season(s)==='summer'&&nearOpenLake(s,p);}
const SNOW_EAT=3/60;
// 1.0.1 겨울의 따뜻한 자리 (user: "따듯하게 해주는 오브젝트"): on a cold day (temperature under 35 or snow) the cold costs
// nothing on the sun rock while it still holds stored sun (and the stored sun gives 기운, see step), half beside a litter
// pile or the litter spot rich in compost (rotting leaves are warm), and nothing in the shelter (engine; shelter rest is faster).
const TEMPERATURE_BAND=Object.freeze({lo:35,hi:65});
const HEAT_RELIEF=Object.freeze({lake:5,shadeScale:25,shadeMax:8,max:10});
const SUMMER_HEAT_RELIEF=Object.freeze({lake:8,shadeScale:36,shadeMax:12,max:16});
const HEAT_WATER=Object.freeze({perPoint:.03,maxExtra:.45});
const isCold=(s,p)=>s.weather.kind==='snow'||Weather().feltAir(s,p)<tempBand(p).lo;
function chill(s,p){if(restingAt(p,'rock')&&rockSun(s,p.objectTask?.object)>0)return 0;const warm=[...Obj().patchesOf(s,'litter'),...(s.objects?.litter?.piles||[])].some(z=>z&&z.U>=5&&Math.hypot(z.x-p.x,(z.y-p.y)*1.6)<.1);return warm?.5:1;}
// Apply local relief before skill targeting and display. Daytime shade softens heat
// in proportion to the same cover used for light. Lake cooling also works at night.
function temperatureValue(s,p,exposure,shadeFactor){
 const {lo,hi}=tempBand(p),ambient=clamp(Weather().feltAir(s,p)),cold=ambient<lo||s.weather.kind==='snow';
 let value=cold?Math.min(ambient,lo-1):ambient;
 if(cold&&p?.active){
  exposure??=p.mounted||dep('shelter').inside(s,p)?0:chill(s,p);
  value=exposure===0?(lo+hi)/2:lo+(value-lo)*exposure;
 }else if(p?.active&&value>hi){
  const {lake,shadeScale,shadeMax,max}=dep('environment').season(s)==='summer'?SUMMER_HEAT_RELIEF:HEAT_RELIEF;
  const shore=nearOpenLake(s,p)?lake:0;
  const shade=isDay(s)?Math.min(shadeMax,Math.round((shadeFactor??dep('social').shadeFactor(s,p))*shadeScale)):0;
  value=Math.max(hi,value-Math.min(max,shore+shade));
 }
 return value;
}
function careActive(s,p,mode){const care=p?.madiCare;return care?.mode===mode&&care.until>s.worldTick;}
function windCooling(s,p,local){return local>tempBand(p).hi&&careActive(s,p,'wind')?p.madiCare.amount:0;}
const MOSS_HEAT=4;
const Decor=typeof module==='object'?require('./bamboo-decor.js'):globalThis.ForestBambooDecor;
function warmth(s,p){
 if(!p?.active||p.mounted)return 0;
 // Water affects drinking only. A dry moss bed still insulates its occupant.
 const moss=restingAt(p,'moss')&&Obj().patch(s,p.objectTask.object)?MOSS_HEAT:0;
 const lamp=s.world?.bambooDecor?.items?.length?Decor.lampWarmth(s,p,dep('environment')):0;
 const old=careActive(s,p,'warmth')?p.madiCare.amount:0;
 return Math.max(moss,lamp,old,Warm.at(s,p)?.amount||0);
}
function warmEnough(s,p){const heat=warmth(s,p);return heat>0&&temperatureValue(s,p)+heat>=tempBand(p).lo;}
function temperature(s,p){
 const {lo,hi}=tempBand(p),raw=temperatureValue(s,p);
 const value=raw<lo?Math.min(lo,raw+warmth(s,p)):raw>hi?Math.max(hi,raw-windCooling(s,p,raw)):raw;
 return {value,label:value<lo?'추움':value>hi?'더움':'적정'};
}
function coldExposure(s,p){
 const exposure=chill(s,p),heat=warmth(s,p);
 const W=Weather();
 if(W.meadowExposure(s,p)){
  const lo=tempBand(p).lo,open=W.feltAir(s,p,W.outdoorWind(s,p));
  return clamp((lo-temperatureValue(s,p,exposure)-heat)/Math.max(1,lo-open),0,1);
 }
 if(!exposure||!heat)return exposure;
 const left=tempBand(p).lo-temperatureValue(s,p,exposure);
 return left>0?exposure*Math.max(0,left-heat)/left:exposure;
}
const restingAt=(p,id)=>p.objectArrived&&Obj().kindOf(p.objectTask?.object)===id&&['rest','moss'].includes(p.objectTask.kind);
function migrate(p){if(p.vit===2)return false;const q=Math.max(0,p.Q||0),room=100-p.B,to=Math.min(q,room);p.B+=to;p.Q=q-to;
 p.energy=clamp(((p.energy??70)+(p.mood??p.energy??70))/2-(p.damage||0)*.5);p.mood=p.energy;p.moodSync=p.mood;p.damageSync=p.damage||0;p.vit=2;return true;}
// 1.0.3: how well a friend photosynthesises right now ('good'/'near'/'strong'/'dark', or null at night, inside, in the
// crevice or during a severe condition). The scene uses the same decision for the 광합성 pose.
function photoGrade(s,p,light,inside,status){if(!isDay(s)||inside||restingAt(p,'crevice')||(status??photoStatus(p)).halted)return null;
 const [a,c]=T().ofPet(p).light,L=restingAt(p,'rock')&&rockSun(s,p.objectTask?.object)>0?(a+c)/2:coolAt(s,p)?light-COOL.light:light;
 return L>=a&&L<=c?'good':L<a?(L>=a-15?'near':'dark'):(L<=c+15?'near':'strong');}
const PHOTO_WATER={good:.3,near:.2,strong:.6,dark:0};
function baseWaterUse(s,p,tr=T().ofPet(p)){
 const hi=tempBand(p).hi,shade=dep('social').shadeFactor(s,p);
 const local=s.climate.T>hi||Weather().meadowExposure(s,p)?temperatureValue(s,p,undefined,shade):hi;
 const wind=windCooling(s,p,local);
 const extra=clamp((local-wind-hi)*HEAT_WATER.perPoint,0,HEAT_WATER.maxExtra);
 const cool=shade>0||coolAt(s,p)||wind>0;
 return .8*tr.keep*(cool?.5:1)*(1+extra)/60;
}
function photoWaterUse(s,p,light,inside,grade=photoGrade(s,p,light,inside),tr=T().ofPet(p)){
 return (PHOTO_WATER[grade]||0)*tr.sun/60;
}
// Calculates potential growth before the engine settles the tick's care changes.
function step(s,p,{light,inside,moving,held,ledger}){const b=band(p),tr=T().ofPet(p),E=dep('environment');migrate(p);
 // fold old mood changes and new leaf damage into 기운
 const dm=p.mood-(p.moodSync??p.mood),dd=(p.damage||0)-(p.damageSync??p.damage??0);if(dm)p.energy=clamp(p.energy+dm);if(dd>0)energyPts(p,-dd);
 const out={grade:'none',xp:0,water:0};
 if(!p.mounted&&!held){
  const status=photoStatus(p,b);
  if(!status.cause)energyPts(p,.3/60);
  // photosynthesis (ST34-08): uses water, gives 기운 and growth
  const onRock=restingAt(p,'rock')&&rockSun(s,p.objectTask?.object)>0;
  const g=photoGrade(s,p,light,inside,status);
  if(g){
   const R=[...{good:[.6,1/210],near:[.3,1/420],strong:[.2,1/420],dark:[0,0]}[g]];out.grade=g;
   // 1.0.3 슈퍼 광합성 (user): on the sun rock it uses the same water but gives 1.5x the 기운 and growth
   if(onRock){R[0]*=ROCK_BOOST;R[1]*=ROCK_BOOST;}
   if(rooted(p)&&p.stroll?.perch===p.perchTree){R[0]*=ROOT_BOOST;R[1]*=ROOT_BOOST;}
   if(R[0]&&p.B<=b.hi)energyPts(p,R[0]/60);
   if(g==='strong'&&p.B<b.lo)energyPts(p,-1/60);
   const w=Math.min(p.B,photoWaterUse(s,p,light,inside,g,tr));p.B-=w;ledger.physiology+=w;out.water=w;
   if(R[1]){const en=p.energy>=70?1.2:p.energy<30?.5:1,season={spring:1.25,winter:.75}[E?.season?.(s)]??1;
    out.xp=R[1]*en*season;}
   if(onRock){const r=Obj().patch(s,p.objectTask.object);r.sun=Math.max(0,r.sun-SUN.use);}}
  // 1.0.1 눈 먹기 (user: "혹독한 겨울에도 눈 오지 않나? 눈 먹으면 되잖아"): snow lying on a friend's own leaves melts into
  // its body at any temperature while it is below the middle of its band (3 a minute), so a cold winter with a frozen
  // lake and an unmelted spring still has water. Water only moves from the leaf snow to the body (no new water).
  if(p.snowWater>0&&p.B<b.mid){const n=Math.min(p.snowWater,SNOW_EAT,b.mid-p.B);p.snowWater-=n;p.B+=n;out.snow=n;}
  // over-wet friends dry out on the sun rock (while it holds sun or the sky is clear), in the shelter, or in the crevice
  // the sun rock's stored sun warms a resting friend on a cold day (at night too): 기운 +2/min, drawing the store
  if(onRock&&isCold(s,p)&&rockSun(s,p.objectTask.object)>0){energyPts(p,2/60);if(!g){const r=Obj().patch(s,p.objectTask.object);r.sun=Math.max(0,r.sun-SUN.use);}}
  // Wet recovery only clears below 60. The normal upper band can reach
  // 75, so a recovering friend needs the same drying rate past that band.
  if(p.B>b.hi||p.wetRecovery&&p.B>=60){const rate=restingAt(p,'rock')&&(rockSun(s,p.objectTask?.object)>0||s.weather.kind==='sun')?2:inside?1.5:restingAt(p,'crevice')?1:0;if(rate){const w=Math.min(p.B-b.mid,rate/60);p.B-=w;ledger.evaporation+=w;}}
  // 영양 from compost: resting still beside rich compost for 5 minutes soaks it up by the roots (a cause of 과잉)
  const compost=!moving&&compostAt(s,p);
  if(compost){p.compostSeconds=(p.compostSeconds||0)+1;if(p.compostSeconds>300){const n=Math.min(compost.U,.5/60*tr.nutr,100-p.nutrition);compost.U-=n;p.nutrition+=n;if(s.objects?.ledger)s.objects.ledger.absorbed+=n;}}else p.compostSeconds=0;}
 p.energy=clamp(p.energy);p.mood=p.energy;p.moodSync=p.mood;p.damageSync=p.damage||0;return out;}
// the drink / feed / rest targets the behaviour layer uses
function targets(p){const b=band(p),nb=band(p,'n');return {water:{start:b.warnLo,end:b.mid},nutrition:{start:nb.warnLo,end:nb.mid},energy:{start:40,end:80},band:b,nutritionBand:nb};}
function validate(s){for(const p of s.individuals){if(p.vit!==undefined&&p.vit!==2)throw Error('능력치 기록을 확인해 주세요.');for(const k of ['moodSync','damageSync','compostSeconds'])if(p[k]!==undefined&&!(Number.isFinite(p[k])&&p[k]>=0&&p[k]<=1e9))throw Error('능력치 기록을 확인해 주세요.');}
 if(Obj().patchesOf(s,'rock').some(r=>r.sun!==undefined&&!(Number.isFinite(r.sun)&&r.sun>=0&&r.sun<=100)))throw Error('햇살 바위 기록을 확인해 주세요.');}
return Object.freeze({MOSS_HEAT,warmEnough,tempBand,ROCK_BOOST,ROOT_XP,ROOT_BOOST,rooted,NUTRITION_USE,COMPOST_FEED,baseWaterUse,photoWaterUse,photoGrade,photoStatus,awardPhotoGrowth,loseConditionEnergy,restNutrition,restingAt,band,zone,energyPts,shown,sleepTime,isDay,coolAt,COOL,isCold,chill,coldExposure,careActive,TEMPERATURE_BAND,temperature,temperatureValue,rockSun,sunStep,migrate,step,targets,validate,SUN});
});
