(function(root,factory){const api=factory(typeof module==='object'?require('./neolbi.js'):root.ForestNeolbi);if(typeof module==='object')module.exports=api;else root.ForestWeatherCare=api;})(globalThis,function(N){
'use strict';
const Trees=typeof module==='object'?require('./trees.js'):globalThis.ForestTrees;
const Sh=typeof module==='object'?require('./shelter.js'):globalThis.ForestShelter;
const Ruins=typeof module==='object'?require('./fortress-ruins.js'):globalThis.ForestFortressRuins;
const Grass=typeof module==='object'?require('./silvergrass.js'):globalThis.ForestSilvergrass;
const Bamboo=typeof module==='object'?require('./bamboo-grove.js'):globalThis.ForestBambooGrove;
const Decor=typeof module==='object'?require('./bamboo-decor.js'):globalThis.ForestBambooDecor;
const World=typeof module==='object'?require('./world.js'):globalThis.ForestWorld;
const Obj=()=>typeof module==='object'?require('./objects.js'):globalThis.ForestObjects;
const clamp=(v,a=0,b=100)=>Math.max(a,Math.min(b,v));
const Leaf=typeof module==='object'?require('./leaf-state.js'):globalThis.ForestLeafState;
const Env=()=>typeof module==='object'?require('./environment.js'):globalThis.ForestEnvironment;
const trait=p=>(typeof module==='object'?require('./traits.js'):globalThis.ForestTraits).ofPet(p);
// 1.1.3: 엘레판's umbrella numbers grow with its level (skills.js LEVEL.umbrella); Lv1 = 50% rain, 40% wind, wind 70
const U=h=>(typeof module==='object'?require('./skills.js'):globalThis.ForestSkills)?.umbrella?.(h)||{rain:.5,wind:.4,limit:70};
const fields={gustExposure:0,braceSeconds:0,windCalmSeconds:0,wet85Seconds:0,wetFilm:0,wetRecovery:false,leafRecovery:false};
function init(s){s.weather.wind_dir??=0;for(const p of s.individuals)for(const[k,v]of Object.entries(fields))p[k]??=v;return s;}
function healthy(p){return p&&p.active&&!p.mounted&&p.B>=35&&p.energy>=40&&p.nutrition>=40&&p.burden<40&&p.damage<30&&!p.wetRecovery&&!p.leafRecovery;}
// 1.2.1: under 엘레판's leaf in rain, low 수분 is no reason to refuse the umbrella — the rain itself waters the friend
function leafFit(s,p){return healthy(p)||!!p&&['rain','snow'].includes(s.weather.kind)&&healthy({...p,B:Math.max(p.B,35)});}
function live(s,h){return healthy(h)&&h.canopy&&!h.canopyClosing&&(h.canopyProgress??1)>=.95&&s.weather.wind<U(h).limit&&(s.weather.wind<U(h).limit-10||h.braceSeconds<=10)&&(!h.motion||!h.motion.distance);}
function covered(s,q){return s.individuals.filter(h=>h.species==='neolbi'&&live(s,h)&&N.covers(h,q));}
function host(s,p){const a=s.social?.sessions.find(a=>a.type==='CANOPY'&&a.phase==='rest'&&a.ids[1]===p.id);const h=a&&s.individuals.find(h=>h.id===a.ids[0]);return h&&live(s,h)&&N.canFit(h,p,p)?h:null;}
function rainCover(s,q){
 if(q.species?Sh.inside(s,q):Sh.cover(s,q))return .9;
 const roof=q.species?Bamboo.seatedBench(s,q):null;
 return Math.max(roof?.rainCover??0,q.species&&Decor.meadowRoof(s,q)?.type===Decor.ROOF?.86:0,covered(s,q).reduce((v,h)=>Math.max(v,U(h).rain),0),
  Obj().patchesOf(s,'shade').some(z=>Math.hypot(z.x-q.x,z.y-q.y)<.16)?.5:0,Trees.effects(s,q).rain);
}
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const rainPatch=(s,p)=>s.patches.reduce((a,b)=>distance(a,p)<=distance(b,p)?a:b);
function bodyRainRate(s,p,rain){
 const exposed=rain*(1-rainCover(s,p));
 const steadyRain=clamp((exposed-.23)/.27,0,1);
 const wetLeaves=clamp(((p.wetFilm||0)-.20)/.40,0,1);
 // Leaves that stay exposed in strong rain intercept more of the patch's finite rainfall.
 return (6+12*steadyRain*wetLeaves)/60*exposed*trait(p).wet;
}
function rainReceipts(s,patch,receiving,rain){
 if(receiving<=0)return [];
 const receipts=s.individuals.filter(p=>p.active&&!p.mounted&&p.B<100&&rainPatch(s,p)===patch)
  .map(p=>[p,Math.min(100-p.B,bodyRainRate(s,p,rain))]);
 const total=receipts.reduce((sum,[,water])=>sum+water,0);
 const fraction=total>receiving?receiving/total:1;
 return receipts.map(([p,water])=>[p,water*fraction]);
}
const patchRain=(patch,rain)=>12/60*rain*patch.exposure;
// Use the same finite patch supply as the water tick. A shelter and other friends may take most of it.
function rainRestoresWater(s,p,rain){
 if(rain<.25||p.B<20)return false;
 const V=typeof module==='object'?require('./vitals.js'):globalThis.ForestVitals;
 const Social=typeof module==='object'?require('./social.js'):globalThis.ForestSocial;
 const patch=rainPatch(s,p),receiving=patchRain(patch,rain)*(1-rainFraction(s,patch));
 const water=rainReceipts(s,patch,receiving,rain).find(([q])=>q===p)?.[1]||0;
 const loss=V.baseWaterUse(s,p)+V.photoWaterUse(s,p,s.climate.L*(1-Social.shadeFactor(s,p)),Sh.inside(s,p));
 const net=water-loss,horizon=Math.min(120,s.weather.remaining);
 return net>0&&p.B+net*horizon>=V.band(p).lo;
}
function meadowExposure(s,p){
 if(!p||p.y<=World.SOUTH_STREAM.end||!World.areaOpen(s,'meadow'))return 0;
 const t=clamp((p.y-World.SOUTH_STREAM.end)/.33,0,1);
 return t*t*(3-2*t);
}
function outdoorWind(s,p){
 const wind=s.weather.wind;
 return clamp(wind+meadowExposure(s,p)*Math.min(7,wind*.17));
}
/* 1.3.107 (user: "내려갈 수록 덥다"): 위도와 바람을 나눈다. 전에는 계절 공기 보정이 노출도(field)에
   곱해져 있어서, 바람이 안 통하는 땅은 더위도 같이 사라졌고 여름 한낮에는 공기 상승분을 바람 냉각이
   정확히 상쇄했다. 이제 위도 보정은 남북 좌표와 시간대만 보고(바람·노출·차폐와 무관), 바람 냉각은
   차폐까지 반영된 국소 풍속으로 따로 계산한다. 바람들판은 남쪽으로 갈수록 따뜻하고,
   대숲은 북쪽으로 갈수록 서늘하다. 밤에는 차이가 절반으로 줄어든다. */
const LATITUDE=Object.freeze({meadow:5,bamboo:-5});
/* 1.3.165 (user: "위도가 내려갈 수록 따듯해지니까"): 낮 기준 위도 보정만 따로 뗐다. latitudeShift는
   해가 지면 이 값의 절반으로 내려가지만, 물이 어는 것은 하루가 아니라 계절 단위로 일어나므로
   얼음 두께는 이 값을 쓴다. */
function latitudeBase(s,p){
 if(!p)return 0;
 const a=World.SOUTH_STREAM.end,b=World.SOUTH_SCROLL_END,g=World.BAMBOO_BAND;
 return p.y<g.y1&&World.areaOpen(s,'lower')?LATITUDE.bamboo*clamp((g.y1-p.y)/(g.y1-g.y0),0,1):
  p.y>a&&World.areaOpen(s,'meadow')?LATITUDE.meadow*clamp((p.y-a)/(b-a),0,1):0;
}
function latitudeShift(s,p){
 const day=latitudeBase(s,p);
 if(!day)return 0;
 const E=Env(),clock=E.dayTime(s);
 // 복사냉각: 해가 높을수록 낮 값에 가깝고, 해가 지면 그 절반으로 내려간다.
 const light=clock<E.TIME_START.night?Math.sin(Math.PI*clock/E.TIME_START.night):0;
 return day*(.5+.5*light);
}
function feltAir(s,p,localWind){
 const base=s.climate.T,lat=latitudeShift(s,p);
 if(!lat)return base;
 const ambient=base+lat,cal=Env().calendar(s);
 const cold=clamp((48-ambient)/16,0,1);
 const heat=clamp((ambient-56)/14,0,1)*(cal.id==='summer'?1:.58);
 // breeze already carries the open-field bonus and every shelter's cover; the 0.33 ramp only eases the
 // cooling in at the meadow's near edge so the felt temperature does not jump across the boundary.
 const breeze=localWind??wind(s,p);
 return clamp(ambient-meadowExposure(s,p)*Math.min(6.8,breeze*.12)*Math.max(cold,heat));
}
function wind(s,p){
 const inside=p.mounted||Sh.inside(s,p),outside=outdoorWind(s,p);
 let exposure=inside?s.weather.wind*.2:outside;
 const h=host(s,p);
 if(h){
  const g=N.geometry(h),dir=s.weather.wind_dir||0,dx=p.x-h.x,dy=(p.y-h.y)*1.6;
  if(dx*Math.cos(dir)+dy*Math.sin(dir)>0&&N.covers(h,p)&&g.rx>0)exposure*=1-U(h).wind;
 }
 if(inside||!exposure)return clamp(exposure);
 if(s.objects&&Math.cos(s.weather.wind_dir||0)<-.5){
  const O=Obj();
  if(O.patchesOf(s,'crevice').some(z=>O.fits(s,p,z.id,p,'rest')))exposure*=.5;
 }
 const roof=Bamboo.seatedBench(s,p);
 const cover=Math.max(Trees.effects(s,p).wind,Ruins.windCover(s,p),Grass.windCover(s,p),Bamboo.windCover(s,p),Decor.meadowWindCover(s,p),roof?.windCover??0);
 return clamp(Math.min(exposure,outside*(1-cover)));
}
// Midpoint quadrature over each fixed logical patch footprint, independent of camera/FPS.
const coverCache=new WeakMap();
function rainFraction(s,patch){const hosts=s.individuals.filter(h=>h.species==='neolbi'&&live(s,h));const key=[...(Trees.all(s).length?[s.layoutRevision,Trees.season(s)]:[]),...(s.shelters?.facilities||[]).flatMap(f=>[f.id,f.level,f.x,f.y]),...hosts.flatMap(h=>[h.id,h.x,h.y,h.xp]),...s.patches.flatMap(z=>[z.x,z.y])].join(':');let cache=coverCache.get(s);if(!cache||cache.key!==key){cache={key,values:{}};coverCache.set(s,cache);}if(cache.values[patch.id]!==undefined)return cache.values[patch.id];let sum=0;const n=12,shades=Obj().patchesOf(s,'shade');
 /* 1.3.191: 점 144개마다 친구 전체에서 잎을 편 엘레판을 다시 고르고 잎 그늘 목록을 다시 만들던 것을 한 번만 한다.
    재는 값은 rainCover가 종 없는 점에 내는 값과 같다(쉼터 지붕 .9, 아니면 엘레판 잎·잎 그늘 .5·나무 가운데 큰 것). */
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){const q={x:patch.x+((i+.5)/n-.5)*.18,y:patch.y+((j+.5)/n-.5)*.18/1.6};
  sum+=Sh.cover(s,q)?.9:Math.max(0,hosts.reduce((v,h)=>N.covers(h,q)?Math.max(v,U(h).rain):v,0),shades.some(z=>Math.hypot(z.x-q.x,z.y-q.y)<.16)?.5:0,Trees.effects(s,q).rain);}
 return cache.values[patch.id]=sum/(n*n);}
function counters(s,p,a){const before=p.gustExposure;p.gustExposure=a>=60?Math.min(10,before+1):a<50?Math.max(0,before-2):before;p.windCalmSeconds=s.weather.wind<50?Math.min(20,p.windCalmSeconds+1):0;if(p.windCalmSeconds>=20)p.braceSeconds=0;return before;}
function physiology(s,p,{safeCare=false,rootPressure=false}={}){const r=Math.max(p.Q*5,p.B),   /* SRS v2.34: 수분 includes root wetness */wet=p.wetSeconds||0;
 p.wetSeconds=r>=80?wet+1:0;p.wet85Seconds=r>=85?p.wet85Seconds+1:0;
 if(r<60&&!rootPressure)p.burden=clamp(p.burden-4/60);else if(!safeCare&&r>=80&&wet>=60)p.burden=clamp(p.burden+2/60*trait(p).wet);
 if(p.burden>=40||p.wet85Seconds>=30)p.wetRecovery=true;
 if(p.wetRecovery&&p.burden<30&&r<60)p.wetRecovery=false;
 if(p.damage>=30)p.leafRecovery=true;if(p.leafRecovery&&p.damage<20)p.leafRecovery=false;
 const a=wind(s,p),before=counters(s,p,a);let damage=0;
 if(!safeCare&&s.worldTick>600&&a>=60&&before>=10){damage=Math.min(9,4+(a-60)/3)/60*trait(p).leaf;p.damage=clamp(p.damage+damage);}
 Leaf.update(p);
 const rain=Env().precipitation(s,'rain')>0?s.weather.intensity/100*(1-rainCover(s,p)):0;
 p.wetFilm=clamp(p.wetFilm+(rain>0?.012*rain:-.003),0,1);
 p.weatherExposure={wind:a,rain,damage,protectedBy:host(s,p)?.id||null};
 return damage;
}
function offline(p){p.gustExposure=Math.max(0,p.gustExposure-2);p.windCalmSeconds=Math.min(20,p.windCalmSeconds+1);if(p.windCalmSeconds>=20)p.braceSeconds=0;if(p.Q<16)p.wetSeconds=0;if(p.Q<17)p.wet85Seconds=0;if(p.Q<12&&p.burden<30)p.wetRecovery=false;if(p.damage<20)p.leafRecovery=false;p.wetFilm=Math.max(0,p.wetFilm-.003);delete p.weatherExposure;}
function validate(s){if(!Number.isFinite(s.weather.wind_dir)||Math.abs(s.weather.wind_dir)>Math.PI*2)throw Error('바람 방향 기록을 확인해 주세요.');for(const p of s.individuals){for(const k of ['gustExposure','braceSeconds','windCalmSeconds','wet85Seconds','wetFilm'])if(!Number.isFinite(p[k])||p[k]<0||p[k]>(k==='gustExposure'||k==='braceSeconds'?10:k==='windCalmSeconds'?20:k==='wetFilm'?1:1e15))throw Error('날씨 노출 기록을 확인해 주세요.');for(const k of ['wetRecovery','leafRecovery'])if(typeof p[k]!=='boolean')throw Error('회복 기록을 확인해 주세요.');}}
const limit=h=>U(h).limit;
return {limit,init,healthy,leafFit,live,host,covered,rainCover,rainFraction,patchRain,rainReceipts,rainRestoresWater,wind,
 outdoorWind,feltAir,latitudeShift,latitudeBase,LATITUDE,meadowExposure,physiology,offline,validate};
});
