// 만남 조건 조사: 조건물을 놓은 뒤 '발견' 이벤트까지 걸리는 틱(1일=1200틱).
// 쓰는 법: node tools/meet-survey.cjs <jureong|neolbi|bosong|superbum|duri>
const web=process.env.WEB||require('node:path').join(__dirname,'../app/src/main/assets/web');
const F=require(web+'/engine'),A=require(web+'/admin'),L=require(web+'/litter');
const id=process.argv[2],CAP=+(process.env.CAP||3600);
const sites={
 jureong:[[1.15,1.68],[.6,1.9],[1.6,1.55],[.35,1.45]],
 neolbi:[[1.75,-1.85],[1.6,-2.0],[1.55,-1.75],[1.9,-1.8],[2.1,-1.95]],
 bosong:[[1.1,3.72],[2.2,3.3],[.8,4.4],[2.6,4.2]],
 superbum:[[1.58,2.40],[.9,2.4],[2.3,2.42]],
 duri:[[0,0]]
}[id];
const out=[];
for(const [x,y] of sites)for(const [season,hour] of [[1,.3],[1,.6],[2,.3],[3,.4],[1,.85]]){
 const s=F.firstGarden(0,{discovery:true});s.started=true;s.sunlight.balance=9000;
 for(const a of F.World.ADMIN_AREAS)try{A.run(F,s,'area',a,true);}catch(e){}
 for(const sp of ['bonbon','dico','madi'])try{A.run(F,s,'welcome',sp);}catch(e){}
 try{A.run(F,s,'unlockObjects');}catch(e){}
 A.run(F,s,'season',season);s.worldTick+=Math.round(1200*hour)-(s.worldTick%1200)+1200;
 let err='';
 try{F.discoverBambooTrail(s);}catch(e){}try{F.unlockArea(s,'lower');}catch(e){}
 if(id!=='superbum')try{F.placeStreamCrossing(s,{x:1.58,y:2.40});}catch(e){}
 try{
  if(id==='jureong'){F.layout(s,{rock:{x,y}},{purchase:true});const leaf={x:x+.5,y:y-.02};}
  if(id==='neolbi')F.layout(s,{'bamboo-decor-leaf-canopy-1':{x,y}},{purchase:true});
  if(id==='bosong')F.placeSilvergrass(s,{x,y});
  if(id==='superbum')F.placeStreamCrossing(s,{x,y});
 }catch(e){err=e.message.slice(0,60);}
 if(err){out.push({x,y,season,hour,err});continue;}
 const R=require(web+'/recruitment');
 const t0=s.worldTick;let at=null,rows=0,going=0,sun=0,pairAt=null,near=0,rest=0;const site=()=>id==='neolbi'?s.world.bambooDecor?.items?.[0]:id==='jureong'?F.Objects.patchesOf(s,'rock').find(p=>Math.abs(p.x-x)<.01):null;
 for(let i=0;i<CAP;i++){F.step(s);const d=s.firstDay?.trail?.discovery;
  if(pairAt==null&&i%10===0&&R.pairs&&R.pairs(s,id).length)pairAt=i;
  {const z=site();if(z)for(const p of s.individuals){if(Math.hypot(p.x-z.x,(p.y-z.y))<.16){near++;if(p.motion?.photosynthesizing||['rest','moss','sleep'].includes(p.motion?.kind)&&!p.motion.distance)rest++;}}}
  if(s.individuals.some(p=>p.stroll?.discovery))going++;
  if(d?.found?.[id]||s.recruitment.visitor?.species===id||d?.lunch?.foundAt&&id==='duri'||s.individuals.some(p=>p.species===id)){at=s.worldTick-t0;break;}}
 out.push({x,y,season,hour,at,pairAt,after:at!=null&&pairAt!=null?at-pairAt:null,going,near,rest});
}
const ok=out.filter(o=>o.at!=null).map(o=>o.at).sort((a,b)=>a-b);
console.log(id,'found',ok.length+'/'+out.length,'median',ok[Math.floor(ok.length/2)],'min',ok[0],'max',ok.at(-1));
for(const o of out)console.log(' ',JSON.stringify(o));
