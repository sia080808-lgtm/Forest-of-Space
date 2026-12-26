// 적정 구간 점검: 10종 한 명씩(xp 8)을 두고, 수분·영양·체감온도가 각자의 적정 구간 밖에 머문 시간(%)과 기운·손상 평균을 잰다.
// Usage: node tools/fit-band-review.cjs [climate C01..C04] [seed] [years] [web dir]   (다른 판과 견주려면 web dir 에 그 판의 복사본)
const path=require('path'),[clim,seed,days,dir]=[process.argv[2]||'C01',+process.argv[3]||1,+process.argv[4]||2,process.argv[5]||path.resolve(__dirname,'../app/src/main/assets/web')];
const F=require(path.resolve(dir,'engine')),V=require(path.resolve(dir,'vitals')),E=require(path.resolve(dir,'environment'));
const s=F.create(0,seed);s.started=true;s.environment.tutorialDone=true;s.recruitment.nextAttempt=1e9;s.environment.climate=clim;
const SP=['ridley','bonbon','neolbi','bosong','jureong','superbum','duri','maria','dico','madi'];
const base=F.clone(s.individuals[0]);s.individuals.length=0;
SP.forEach((sp,i)=>s.individuals.push({...F.clone(base),id:'p-'+sp,species:sp,x:.25+.06*i,y:.4+.04*(i%5),active:true,B:50,nutrition:50,xp:8}));
const R={};const DAY=14400; // 한 해(네 철)
const t0=Date.now();
for(let t=0;t<Math.min(DAY*days,+process.env.TICKS||1e9);t++){F.step(s);if(t%20)continue;
 for(const p of s.individuals){if(!p.active)continue;const r=R[p.species]??={n:0,w:{},f:{},t:{},e:0,d:0};r.n++;
  const wb=V.band(p),nb=V.tempBand?V.band(p,'n'):wb,tb=V.tempBand?V.tempBand(p):V.TEMPERATURE_BAND,T=V.temperature(s,p).value;
  const z=(v,b)=>v<b.lo?'lo':v>b.hi?'hi':'ok';
  r.w[z(p.B,wb)]=(r.w[z(p.B,wb)]||0)+1;r.f[z(p.nutrition,nb)]=(r.f[z(p.nutrition,nb)]||0)+1;r.t[z(T,tb)]=(r.t[z(T,tb)]||0)+1;r.e+=p.energy;r.d+=p.damage||0;}}
try{F.valid(s);}catch(e){console.error('INVALID',e.message);}
const out={};for(const sp of SP){const r=R[sp];if(!r){out[sp]=null;continue;}const pc=(o,k)=>+(100*(o[k]||0)/r.n).toFixed(1);
 out[sp]={wlo:pc(r.w,'lo'),whi:pc(r.w,'hi'),flo:pc(r.f,'lo'),fhi:pc(r.f,'hi'),tlo:pc(r.t,'lo'),thi:pc(r.t,'hi'),energy:+(r.e/r.n).toFixed(1),damage:+(r.d/r.n).toFixed(1)};}
console.log(JSON.stringify({dir:path.basename(dir),clim,seed,days,ms:Date.now()-t0,season:E.season?.(s),out}));
