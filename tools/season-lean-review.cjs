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
const SEASONS=E.SEASONS,rows=new Map();
const row=p=>rows.get(p.id)??rows.set(p.id,{p,by:Object.fromEntries(SEASONS.map(k=>[k,{n:0,sum:0,abs:0,north:0,south:0}])),first:{}}).get(p.id);
const air=Object.fromEntries(SEASONS.map(k=>[k,{n:0,sum:0}]));
let last=null,began=0;
for(let t=0;t<1200*DAYS;t++){
 F.step(s);
 const season=E.calendar(s).id;
 if(season!==last){last=season;began=t;}
 if(s.worldTick%O.SEASON_LEAN.every||t<1200*SKIP)continue;
 air[season].n++;air[season].sum+=s.climate.T;
 for(const p of s.individuals){
  if(!p.active||!p.seasonLean)continue;
  const r=row(p),c=r.by[season],lean=p.seasonLean;
  c.n++;c.sum+=O.seasonLeanOf(p);c.abs+=lean.v;if(lean.wish)c[lean.wish]++;
  if(lean.wish)r.first[season+':'+lean.wish]??=t-began;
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
