/* 철 나기 1단계 측정(SRS v2.41 SR-05). 행동은 그대로 두고, 쌓인 더위·추위(seasonLean)가
   기후·계절·개체마다 어떻게 나오는지 본다.
   node tools/season-lean-review.cjs [기후 C01~C04] [시드] [게임일=24] [앞에서 버릴 날=12]
   첫 해는 익숙해진 날씨(norm)가 자리 잡는 동안이라 기본으로 버리고 둘째 해만 센다. */
const F=require('../app/src/main/assets/web/engine'),A=require('../app/src/main/assets/web/admin');
const E=F.Environment,O=F.Objects,T=require('../app/src/main/assets/web/traits');
const climate=process.argv[2]||'C02',seed=+process.argv[3]||7,DAYS=+process.argv[4]||24,SKIP=+(process.argv[5]??12);
const s=F.create(0,seed);
s.started=true;s.environment.tutorialDone=true;s.recruitment.nextAttempt=1e9;s.sunlight.balance=5000;
for(const id of F.World.ADMIN_AREAS)A.run(F,s,'area',id,true);
F.placeStreamCrossing(s,{x:1.58,y:2.44});
A.run(F,s,'climate',climate);A.run(F,s,'season',0);
for(const sp of ['bonbon','neolbi','bosong','jureong','duri','superbum','dico'])A.run(F,s,'welcome',sp);
// 철 이동은 다 자란 친구만 한다(2단계). 기본은 다 자란 숲으로 잰다. 여섯째 인자가 young이면 그대로 둔다.
if(process.argv[6]!=='young')A.run(F,s,'level','all',F.LEVELS.length);
// FURNISH=on 이면 플레이어가 놓을 수 있는 살림(은신처·샘터·낙엽·이끼·억새 지붕 쉼터 등)을 대숲과 억새숲에 놓고 잰다.
if(process.env.FURNISH==='on')console.log('살림',JSON.stringify(require('./season-furnish.cjs')(s)));
const founders=new Set(s.individuals.map(p=>p.id));
// RANGE=off 이면 철 거처(2단계)를 끄고 누적만 돌린다. 켠 것과 견줄 때 쓴다.
if(process.env.RANGE==='off')O.seasonRangeStep=()=>{};
const SEASONS=E.SEASONS,rows=new Map();
const row=p=>rows.get(p.id)??rows.set(p.id,{p,by:Object.fromEntries(SEASONS.map(k=>[k,{n:0,sum:0,abs:0,north:0,south:0,lower:0,meadow:0,away:0,there:0,day:0,dayThere:0}])),blocks:{},trips:0,first:{}}).get(p.id);
const air=Object.fromEntries(SEASONS.map(k=>[k,{n:0,sum:0}]));
let last=null,began=0;
const dest={};
for(let t=0;t<1200*DAYS;t++){
 F.step(s);
 const season=E.calendar(s).id,day=require('../app/src/main/assets/web/vitals').isDay(s);
 if(season!==last){last=season;began=t;}
 if(s.worldTick%O.SEASON_LEAN.every||t<1200*SKIP)continue;
 air[season].n++;air[season].sum+=s.climate.T;
 for(const p of s.individuals){
  if(!p.active||!p.seasonLean)continue;
  const r=row(p),c=r.by[season],lean=p.seasonLean;
  c.n++;c.sum+=O.seasonLeanOf(p);c.abs+=lean.v;if(lean.wish)c[lean.wish]++;
  if(lean.wish)r.first[season+':'+lean.wish]??=t-began;
  const area=O.lifeArea(s,p);if(area==='lower')c.lower++;if(area==='meadow')c.meadow++;
  if(lean.to&&!lean.back){const g=dest[lean.to]??={n:0,there:0,night:0,nightThere:0};g.n++;if(area===lean.to)g.there++;if(!day){g.night++;if(area===lean.to)g.nightThere++;}
   c.away++;if(area===lean.to)c.there++;if(day){c.day++;if(area===lean.to)c.dayThere++;}if(r.last!==lean.to)r.trips++;}
  r.last=lean.to&&!lean.back?lean.to:null;
  if(lean.blocked)r.blocks[season+':'+lean.blocked]=(r.blocks[season+':'+lean.blocked]||0)+1;
 }
}
F.valid(s);
const pct=(a,b)=>b?String(Math.round(100*a/b)).padStart(3)+'%':'   -';
console.log(climate,E.CLIMATES[climate].name,'seed',seed,'days',DAYS,'| 평균 기준 공기',SEASONS.map(k=>k+' '+(air[k].n?(air[k].sum/air[k].n).toFixed(0):'-')).join(' '));
console.log('이름   추위/햇빛 성격(a,c,e) 문턱 | '+SEASONS.map(k=>k.padEnd(26)).join('| '));
console.log('                               | '+SEASONS.map(()=>'절대  기울기 북상 남하 첫틱').join('| '));
for(const {p,by,first} of rows.values()){
 const h=T.preference(p).hex,ch=T.persona(p);
 console.log(p.name.padEnd(5),(h.cold+'/'+h.sun).padEnd(6),('('+ch.a+','+ch.c+','+ch.e+')').padEnd(11),O.seasonThreshold(p).toFixed(2),'|',
  SEASONS.map(k=>{const c=by[k];const f=first[k+':north']??first[k+':south'];
   return (c.n?(c.abs/c.n).toFixed(1):'-').padStart(5)+' '+(c.n?(c.sum/c.n).toFixed(2):'-').padStart(6)+' '+pct(c.north,c.n)+' '+pct(c.south,c.n)+' '+String(f??'-').padStart(4);}).join('| '));
}
console.log('\n철 거처(2단계) — 계절마다: 대숲에 있던 시간 / 억새숲에 있던 시간 / 철 거처가 정해져 있던 시간 / 그중 실제로 그 땅에 있던 비율 / 낮만');
for(const {p,by,blocks,trips} of rows.values()){
 if(!founders.has(p.id))continue;
 console.log(p.name.padEnd(5),'|',SEASONS.map(k=>{const c=by[k];return ('대숲'+pct(c.lower,c.n)+' 억새'+pct(c.meadow,c.n)+' 거처'+pct(c.away,c.n)+' 그중'+pct(c.there,c.away)+' 낮'+pct(c.dayThere,c.day)).padEnd(40);}).join('| '),'| 떠난 횟수',trips,
  '| 막힘',Object.entries(blocks).map(([k,n])=>k+' '+n).join(', ')||'-');
}
const all=Object.fromEntries(SEASONS.map(k=>[k,{n:0,lower:0,meadow:0}]));
for(const {p,by} of rows.values())if(founders.has(p.id))for(const k of SEASONS){all[k].n+=by[k].n;all[k].lower+=by[k].lower;all[k].meadow+=by[k].meadow;}
console.log('전체   |',SEASONS.map(k=>('대숲'+pct(all[k].lower,all[k].n)+' 억새'+pct(all[k].meadow,all[k].n)).padEnd(26)).join('| '));
// 철 거처별: 그 땅이 철 거처였던 시간(친구·10틱 단위) 가운데 실제로 그 땅에 있던 비율, 밤만 따로.
console.log('철 거처별 |',Object.entries(dest).map(([k,g])=>k+' n='+g.n+' 있음'+pct(g.there,g.n)+' 밤'+pct(g.nightThere,g.night)).join(' | ')||'-');
