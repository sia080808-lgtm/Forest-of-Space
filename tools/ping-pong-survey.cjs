// 왕복 조사: 친구의 상태 문구가 A→B→A→B로 짧게 되풀이되는 쌍을 센다.
// 쓰는 법: node tools/ping-pong-survey.cjs <계절 0~3> [일수=2]
const web=process.env.WEB||require('node:path').join(__dirname,'../app/src/main/assets/web');
const F=require(web+'/engine'),A=require(web+'/admin');
const season=+process.argv[2],DAYS=+(process.argv[3]||2);
const s=F.firstGarden(0,{discovery:true});s.started=true;s.sunlight.balance=9000;s.worldTick=8680;
for(const id of F.World.ADMIN_AREAS.slice(0,-1))try{A.run(F,s,'area',id,true);}catch(e){}
try{F.placeStreamCrossing(s,{x:1.58,y:2.40});}catch(e){}
for(const sp of ['bonbon','dico','madi','neolbi','jureong','duri','superbum','bosong'])try{A.run(F,s,'welcome',sp);}catch(e){}
try{A.run(F,s,'unlockShelter');A.run(F,s,'unlockObjects');}catch(e){}
A.run(F,s,'season',season);
const norm=t=>(t||'-').replace(/[0-9.]+/g,'#').slice(0,40);
const seq={};
for(let i=0;i<1200*DAYS;i++){F.step(s);for(const p of s.individuals){if(!p.active)continue;const r=norm(F.Objects.reason(s,p)),q=seq[p.id]??=[];if(!q.length||q.at(-1).r!==r)q.push({r,t:s.worldTick});}}
const pairs={};
for(const [id,q] of Object.entries(seq)){
 for(let i=0;i+3<q.length;i++){const a=q[i],b=q[i+1],c=q[i+2],d=q[i+3];
  if(a.r===c.r&&b.r===d.r&&a.r!==b.r&&d.t-a.t<240){const k=[a.r,b.r].sort().join('  <->  ');const e=pairs[k]??={n:0,who:new Set()};e.n++;e.who.add(id.split('-')[0]);}}
}
const rows=Object.entries(pairs).sort((a,b)=>b[1].n-a[1].n).slice(0,14);
console.log('SEASON',season,'friends',s.individuals.filter(p=>p.active).length,'changes/friend/day',Math.round(Object.values(seq).reduce((x,q)=>x+q.length,0)/Object.keys(seq).length/DAYS));
for(const [k,e] of rows)console.log(String(e.n).padStart(4),[...e.who].join(','),'|',k);
