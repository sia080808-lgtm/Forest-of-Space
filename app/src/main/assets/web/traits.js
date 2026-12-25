(function(root,factory){const api=factory();if(typeof module==='object')module.exports=api;else root.ForestTraits=api;})(globalThis,function(){
'use strict';
// SRS v2.34 육각형 종족값 (replaces the v2.28 per-rule table). Six stats of 1..5, every species totals 18 at level 1
// (user: "종족값 총합은 같아야"); at levels 3, 6 and 9 the lowest stat rises by one (ties: water, sun, leaf, pest, cold,
// nutrient), so every friend gains the same. The old multiplier names are derived from the six stats, so the rules that
// read them (water use, rain on the body, wind and pest leaf harm, pest arrival, cold) keep their call sites.
// Nothing here is saved: values come from the species key and the friend's level.
const KEYS=Object.freeze(['water','sun','leaf','pest','cold','nutr']);
const NAMES=Object.freeze({water:'물',sun:'햇빛',leaf:'잎',pest:'해충',cold:'추위',nutr:'영양'});
const HEX=Object.freeze({
 ridley:  {water:1,sun:4,leaf:3,pest:4,cold:2,nutr:4},
 bonbon:  {water:3,sun:3,leaf:3,pest:5,cold:2,nutr:2},
 neolbi:  {water:3,sun:5,leaf:5,pest:2,cold:1,nutr:2},
 bosong:  {water:1,sun:5,leaf:3,pest:3,cold:3,nutr:3},
 jureong: {water:5,sun:2,leaf:3,pest:2,cold:1,nutr:5},
 superbum:{water:5,sun:3,leaf:2,pest:1,cold:5,nutr:2},
 duri:    {water:3,sun:3,leaf:3,pest:3,cold:3,nutr:3},
 maria:   {water:5,sun:3,leaf:2,pest:3,cold:2,nutr:3},
 dico:    {water:2,sun:3,leaf:5,pest:2,cold:2,nutr:4},
 madi:    {water:2,sun:2,leaf:4,pest:2,cold:5,nutr:3}});
const WEAK=[1.4,1.2,1,.8,.6],GAIN=[.6,.8,1,1.2,1.4],COLD=[-2,-1.5,-1,-.5,0];
// favourite light (the sun stat): photosynthesis is best inside this band
const LIGHT=[[25,55],[30,60],[40,70],[45,80],[50,85]];
// rain liking stays apart from the six stats (likes rain = energy +/min while it rains on the friend)
const RAIN=Object.freeze({ridley:1,bonbon:.5,neolbi:0,bosong:-.5,jureong:1.5,superbum:1,duri:.5,maria:0});
const LEVELS=[0,3,8,15,25,40,60,85,115,150];
function level(xp){let n=1;LEVELS.forEach((x,i)=>{if((xp||0)>=x)n=i+1;});return n;}
function hex(species,lv=1){const h={...(HEX[species]||HEX.duri)};for(const at of [3,6,9])if(lv>=at){const k=KEYS.reduce((a,b)=>h[b]<h[a]?b:a,KEYS[0]);if(h[k]<5)h[k]++;}return h;}
// the old rule multipliers, derived from the six stats
function of(species,lv=1){const h=hex(species,lv),w=k=>WEAK[h[k]-1];
 return {hex:h,keep:w('water'),wet:w('water'),absorb:1,sun:w('sun'),leaf:w('leaf'),wind:w('leaf'),mite:w('pest'),miteGrow:w('pest'),mealy:w('pest'),
  cold:COLD[h.cold-1],rain:RAIN[species]??0,nutr:GAIN[h.nutr-1],nutrWeak:w('nutr'),light:LIGHT[h.sun-1],sunEnergy:0};}
function ofPet(p){return of(p?.species,level(p?.xp));}
/* SRS v2.40 HD-06 개체 취향. 숲에서 태어난 아이는 부모의 취향에서 한 항목이 한 칸 오르고 다른 항목이
   한 칸 내린다. 합계는 그대로이고, 항목마다 종족값에서 두 칸을 넘지 않는다. 취향은 지역을 고르는
   점수에만 쓴다 — 목마름·추위 피해·광합성 같은 생존 계산은 ofPet의 종족값을 그대로 쓴다(D3).
   해충 칸은 지역 점수에 닿는 곳이 없어 취향으로 움직이지 않는다. 난수 없이 아이 id의 해시로 정한다. */
const TASTE_KEYS=Object.freeze(['water','sun','leaf','cold','nutr']),TASTE_MAX=2;
const TASTE_TEXT=Object.freeze({water:'물가를 좋아하는 핏줄이에요',sun:'볕 드는 자리를 좋아하는 핏줄이에요',leaf:'바람 부는 곳을 좋아하는 핏줄이에요',
 cold:'서늘한 곳을 좋아하는 핏줄이에요',nutr:'먹이가 넉넉한 땅을 좋아하는 핏줄이에요'});
function tasteHash(str){let h=2166136261;for(const c of String(str))h=Math.imul(h^c.charCodeAt(0),16777619);h^=h<<13;h^=h>>>17;h^=h<<5;return h>>>0;}
function validTaste(species,taste){
 if(!taste||typeof taste!=='object'||Array.isArray(taste)||!HEX[species])return false;
 const rows=Object.entries(taste);
 return rows.length>0&&rows.every(([k,v])=>TASTE_KEYS.includes(k)&&Number.isInteger(v)&&v!==0&&Math.abs(v)<=TASTE_MAX&&
  HEX[species][k]+v>=1&&HEX[species][k]+v<=5)&&rows.reduce((sum,[,v])=>sum+v,0)===0;
}
function inheritTaste(id,species,parent){
 const base=HEX[species];
 if(!base)return null;
 const from=validTaste(species,parent)?parent:{},at=k=>from[k]??0;
 const moves=[];
 for(const up of TASTE_KEYS)for(const down of TASTE_KEYS){
  if(up===down||at(up)>=TASTE_MAX||at(down)<=-TASTE_MAX||base[up]+at(up)+1>5||base[down]+at(down)-1<1)continue;
  moves.push([up,down]);
 }
 const next={...from};
 if(moves.length){
  const [up,down]=moves[tasteHash(id+'\u0001taste')%moves.length];
  next[up]=at(up)+1;next[down]=at(down)-1;
 }
 for(const k of Object.keys(next))if(!next[k])delete next[k];
 return Object.keys(next).length?next:null;
}
// 지역을 고를 때만 쓰는 특성. 취향이 없는 친구는 ofPet과 같은 값을 돌려준다.
function preference(p){
 const base=ofPet(p);
 if(!validTaste(p?.species,p?.taste))return base;
 const h={...base.hex};
 for(const [k,v] of Object.entries(p.taste))h[k]=Math.min(5,Math.max(1,h[k]+v));
 return {...base,hex:h,light:LIGHT[h.sun-1],cold:COLD[h.cold-1],leaf:WEAK[h.leaf-1],tasteWater:p.taste.water??0,tasteFood:p.taste.nutr??0};
}
// 가장 크게 오른 항목 하나로 적는다. 오른 항목이 없으면(취향 없음) 적지 않는다.
function tasteText(p){
 if(!validTaste(p?.species,p?.taste))return '';
 const top=TASTE_KEYS.filter(k=>p.taste[k]>0).sort((a,b)=>p.taste[b]-p.taste[a])[0];
 return top?TASTE_TEXT[top]:'';
}
// 엘레판 the tank: while its open leaf shelters a friend (CANOPY session) its own energy rises 1/min up to 80
const TANK_MOOD=1,TANK_MOOD_MAX=80;
const TEXT={
 ridley:{good:['높은 나무 위 밝은 볕에 강해요','둥지잎에 개미가 살아 벌레를 쫓고 영양이 돼요','습한 공기를 좋아해요'],bad:['뿌리가 젖으면 금방 상해요(과습에 약함)','추위를 타요']},
 bonbon:{good:['매끈한 잎이라 벌레가 잘 안 붙어요'],bad:['마다가스카르 출신이라 추위에 약한 편이에요','거름을 천천히 빨아들여요']},
 neolbi:{good:['두껍고 큰 잎이라 볕과 바람에 강한 탱커예요','친구에게 그늘과 우산이 되어 줘요'],bad:['추위를 많이 타요','큰 잎이라 벌레가 붙을 자리가 많고 영양이 많이 들어요']},
 bosong:{good:['은빛 털이 강한 볕을 막아 줘요'],bad:['건조한 곳 출신이라 과습에 약해요 · 이끼에서 천천히 물을 마셔요']},
 jureong:{good:['물에 강하고 과습이 잘 안 와요','물과 거름을 아주 잘 빨아들여요'],bad:['추위에 가장 약해요','강한 볕과 벌레에 약해요']},
 superbum:{good:['둥지잎으로 빗물을 모아요 · 물에 강해요','추위에 강해요'],bad:['넓은 잎이 바람을 받아요','둥지잎 안쪽에 깍지벌레가 숨어요','몸이 커서 영양이 많이 들어요']},
 maria:{good:['물에 강하고 호숫가의 은은한 볕을 좋아해요','친구 한 명과 헤엄쳐 각자 적정 상한까지 수분을 채워요'],bad:['넓은 잎이 강풍에 약하고 추위를 타요']},
 dico:{good:['잎이 튼튼해서 바람에 강해요','거름을 빠르게 빨아들여요','작은 거미와 함께 친구의 찢어진 잎을 수선해요'],bad:['젖은 뿌리와 추위, 해충에 약해요']},
 madi:{good:['둥지잎 아래 웅크리고 추위를 잘 견뎌요','낯선 친구를 빼꼼 살피고, 춥거나 더운 친구에게 먼저 다가가요'],bad:['초반에는 강한 볕과 해충, 과습에 약해요']},
 duri:{good:['무난하고 튼튼해요'],bad:['특별히 약한 곳은 없어요']}};
function text(species){return TEXT[species]||{good:[],bad:[]};}
/* 1.3.141: the three personality axes have been saved on every friend since the first build
   (engine.js personality()) but almost nothing read them. They now tilt where a friend likes to
   live, how early it takes cover and how close it keeps to others. Species stats still decide far
   more than personality does, so a thirsty friend never walks past water because of its character. */
const PERSONA=Object.freeze({
 a:Object.freeze({name:'활발함',
  low:{join:'가까운 데서 지내고',end:'가까운 데서 지내요'},
  high:{join:'멀리까지 돌아다니고',end:'멀리까지 돌아다녀요'}}),
 c:Object.freeze({name:'조심성',
  low:{join:'날씨가 나빠져야 자리를 옮기고',end:'날씨가 나빠져야 자리를 옮겨요'},
  high:{join:'비가 거세지기 전에 자리를 잡고',end:'비가 거세지기 전에 자리를 잡아요'}}),
 e:Object.freeze({name:'붙임성',
  low:{join:'혼자 있는 걸 좋아하고',end:'혼자 있는 걸 좋아해요'},
  high:{join:'친구 곁을 찾고',end:'친구 곁을 찾아요'}})});
const PERSONA_KEYS=Object.freeze(['a','c','e']);
const axis=v=>[-1,0,1].includes(v)?v:0;
// Older saves and test fixtures may hold no personality at all; such a friend reads as all-zero.
function persona(p){const o=p&&p.personality;return {a:axis(o&&o.a),c:axis(o&&o.c),e:axis(o&&o.e)};}
/* 1.3.142: 가계도는 긴 문장 대신 세 축을 나란히 읽는다. 한 세대에 한 축만 움직이므로
   부모와 견주면 무엇이 바뀌었는지 한눈에 보인다. */
const PERSONA_LEVELS=Object.freeze({'-1':'낮음','0':'보통','1':'높음'});
function personaAxes(p){
 const v=persona(p);
 return PERSONA_KEYS.map(k=>({key:k,name:PERSONA[k].name,value:v[k],level:PERSONA_LEVELS[String(v[k])]}));
}
function personaText(p){
 const v=persona(p),on=PERSONA_KEYS.filter(k=>v[k]!==0);
 if(!on.length)return '모난 데 없이 느긋해요';
 return on.map((k,i)=>{const side=v[k]>0?PERSONA[k].high:PERSONA[k].low;return i===on.length-1?side.end:side.join;}).join(', ');
}
// Ordinary strolls use the time already reserved at the destination.
// The last eight completed walks belong to this individual, not its species.
function walkStyle(p){
 const {a,c,e}=persona(p);
 if(a<0)return 'sit';
 return a>0||e>c?'look':'sniff';
}
const WALK_PHASES=Object.freeze({morning:'아침',noon:'한낮',dusk:'노을 무렵',night:'밤',deep:'깊은 밤',dawn:'새벽'});
const WALK_LIMIT=8;
function walkSummary(p,friends=[]){
 const walks=p.recentWalks;
 if(!walks?.length)return '';
 const phases=new Map();
 let long=0,stay=0,outings=0,teacherId;
 for(const row of walks){
  phases.set(row.phase,(phases.get(row.phase)||0)+1);
  if(row.distance>=.6)long++;
  stay+=row.stay;
  if(row.walkMate)outings++;
  if(row.learnedFrom)teacherId=row.learnedFrom;
 }
 const n=walks.length;
 const peak=[...phases].find(([,count])=>count>n/2);
 const timing=!peak?'최근 '+n+'번은 출발 시간이 다양했어요. ':
  (n===1?'지난번엔 ':peak[1]===n?'최근 '+n+'번은 모두 ':'최근 '+n+'번 중 '+peak[1]+'번은 ')+WALK_PHASES[peak[0]]+'에 나섰어요. ';
 const range=long===n/2?'짧은 산책과 긴 산책이 반반이었고, ':
  (n===1?'':'주로 ')+(long>n/2?'길게':'짧게')+' 걷고 ';
 const teacher=teacherId&&friends.find(q=>q.id===teacherId);
 const company=outings?' 그중 '+outings+'번은 친구와 함께 걸었어요.':'';
 const learned=teacher?' '+teacher.name+'의 산책 버릇도 조금씩 닮아 가요.':'';
 return timing+range+(n===1?'':'평균 ')+Math.round(stay/n)+'초 머물렀어요.'+company+learned;
}
return Object.freeze({KEYS,NAMES,HEX,WEAK,GAIN,COLD,LIGHT,RAIN,LEVELS,level,hex,of,ofPet,TASTE_KEYS,TASTE_MAX,TASTE_TEXT,validTaste,inheritTaste,preference,tasteText,TANK_MOOD,TANK_MOOD_MAX,TEXT,text,PERSONA,PERSONA_KEYS,persona,personaText,personaAxes,walkStyle,walkSummary,WALK_LIMIT,WALK_PHASES});
});
