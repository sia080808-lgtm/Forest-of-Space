(function(root,factory){const api=factory();if(typeof module==='object')module.exports=api;else root.ForestCreatures=api;})(globalThis,function(){
'use strict';
// v2.24 patch 6a (0.6.25): carrier ants and springtails. Small neighbours, not characters: they use no roster slot.
// ECO24-B01 common arrival limit, B03 conditions, A01 real leaf carrying (one leaf, conserved), A02/N01 springtail
// decomposition help (x1.25 on its pile only, never stacked). Own RNG stream `rng.creatures`; render reads state only.
const dep=n=>typeof module==='object'?require('./'+n+'.js'):globalThis[{litter:'ForestLitter',spatial:'ForestSpace',shelter:'ForestShelter',neolbi:'ForestNeolbi',traits:'ForestTraits',world:'ForestWorld',environment:'ForestEnvironment',vitals:'ForestVitals',skills:'ForestSkills'}[n]];
// SRS v2.34: the pest stat (and level) sets arrival and harm; a friend fed too rich (영양 과잉) has soft leaves that draw
// spider mites and mealybugs x1.5
const Obj=()=>typeof module==='object'?require('./objects.js'):globalThis.ForestObjects;
const trait=p=>{const t=p?dep('traits').ofPet(p):dep('traits').of(undefined);if(p&&Number.isFinite(p.nutrition)&&p.nutrition>dep('vitals').band(p,'n').hi){t.mite*=1.5;t.mealy*=1.5;}return t;};
/* 1.3.145 지역별 생태: 숲이 여섯 생활권으로 늘었는데 유입 쿨다운과 종류별 상한은 생활권이 하나뿐이던
   v0.6~0.7 값 그대로여서, 600초에 도움 이웃 하나·해충 하나가 숲 전체에서 나왔다. 여섯 지역을 연 숲을
   7게임일 재어 보니 판정 43번 가운데 해충은 41번이 쿨다운에 막혔고, 여러 지역에 흩어진 낙엽더미 14곳과
   생태 자리 15곳이 거의 쓰이지 않았다(무리는 최대 3, 전체 상한 8에는 한 번도 닿지 않았다).
   이제 쿨다운과 종류별 상한을 생활권마다 따로 센다. 전체 상한은 성능 안전장치로만 남는다. */
const PER_AREA=3,AREA_MAX=6,SPRING_MAX=2,GNAT_MAX=2,ROVE_MAX=2;
const PROTECT=600,CHECK=180,COOLDOWN=600,STABLE=120,LEAVE=120,MAXG=PER_AREA*AREA_MAX,ANT_EVERY=90,CARRY_SECONDS=25,SPRING=1.25;
// 0.7.1 짐꾼개미 군락 (SRS v2.30): like the real ant fern P. ridleyi, each healthy 리들리 can host one colony. Colonies keep
// 0.5 apart (ridleys living close share one), work within 0.3 of their nest, and at most 3 live in the forest region. They
// are counted apart from the 8-group limit of the other small neighbours. They settle on a warm (T 40+), dry, calm day near
// a healthy ridley with 3+ loose leaves around; work only by day in dry, calm weather (they stay in the nest at night, in
// rain or snow and in strong wind); leave when their ridley is out of the garden, or there is nothing to carry or tend in
// their range, for a whole game day; and nothing settles near an abandoned nest for another day.
const ANT={COLONIES:3,SPACING:.5,RANGE:.3,LEAVES:3,T_MIN:40,ABSENT:1200,HUNGRY:1200,RETURN:1200,CHANCE:.2};
// 0.6.26 patch 6b: spider mite P02 (pest on a friend's leaves) and its predator 잎지기 (Phytoseiulus). SRS v2.22 S05.05·S05.09
// ECO-05/07/08/11/12/14 with the v2.24 user decision: they can also appear in the default climate on locally dry leaves.
const MITE={START:12,MAX:100,GROW:4,DECLINE:6,CLEAN:4,GONE:5,GONE_SECONDS:60,PAUSE:300,HURT:2,FIT_T:65,FIT_H:35,HOLD_H:55,DRY_FADE:600,DRY_MAX:240},
 KEEPER={MIN_PREY:8,H_MIN:45,H_MAX:80,EAT:8,READY:120,EVERY:60,CHANCE:.3,SURE:300};
// 0.6.27 patch 6c: root fly P01 (뿌리날파리) in wet decaying litter, its soil predator 흙지기 (Stratiolaelaps), mealybug P03
// (솜깍지) between leaves with honeydew, the conditional ant relation (X04) and its predator 점박이 (Cryptolaemus).
// SRS v2.22 S05.05·S05.06·S05.09 (ECO-05/07/08/11/12/14/15). A friend's pest harm is capped at 2/min in total.
const GNAT={START:12,MAX:100,BREED:4,DECLINE:6,EGG:90,LARVA:180,ADULT_LIFE:600,FIT_M:70,HOLD_M:50,ORGANIC:4,T_MIN:45,T_MAX:80,ARRIVAL_SECONDS:75,ARRIVAL_CHANCE:.38,HURT:2,NEAR:.12,LONG_EXPOSURE:120,LONG_MULTIPLIER:3,GONE:5,GONE_SECONDS:60,PAUSE:300},
 SOIL={MIN_PREY:5,M_MIN:35,M_MAX:65,W_MAX:10,EAT:8,U:1},
 MEALY={START:12,MAX:100,GROW:4,DECLINE:6,CLEAN:4,T_MIN:50,T_MAX:80,SAC:20,HONEY:8,HONEY_DECAY:.6,HONEY_MAX:100,HURT:2,GONE:5,GONE_SECONDS:60,PAUSE:300,GAP_FADE:600,GAP_MAX:240},
 LADY={MIN_PREY:20,NOTICE:120,EAT:8,TENDED:.625,HOP:.2},TEND={ON:10,ON_SECONDS:30,OFF:5,OFF_SECONDS:60},HARM_MAX=2,PEST_TYPES=2;
const PESTS=['mite','gnat','mealy'];
// 0.6.28: 쏙쏙이 (Dalotia coriaria, rove beetle) — a second root-zone predator. Needs real root-fly larvae/eggs (>= 5) at a
// site whose soil is moist but drained AND a hideout (바위틈 or 햇살 바위 within 0.3) for 120 s; ECO-07 arrival. Eats up to
// 8/min; at one site 흙지기 + 쏙쏙이 share 12/min (ECO-08 zone total). No substitute food (ECO-12): leaves after 120 s
// without prey. 돌돌이 (pillbug, a detritivore) helps decompose the litter near the crevice x1.1 while it visits.
const ROVE={MIN_PREY:5,EAT:8,HIDE:.3},ZONE_EAT=12,PILL={NEAR:.25,BOOST:1.1};
// 0.6.38 ECO-13: leaf pests (spider mite, mealybug) pass between two friends whose leaves touch (within .08, both out in the
// garden) for 30 s in a row. Then every 60 s a 20% check (x the new host's own trait), and after a move the same pair waits
// 120 s. A move takes up to 2 from the old group to a friend that has none of that pest yet; it never creates pests. A small
// new group (2) fades below 5 within 60 s unless the leaf suits it, so most moves only stick on dry/warm leaves.
const TOUCH={NEAR:.08,HOLD:30,EVERY:60,CHANCE:.2,MOVE:2,REST:120};
// 0.6.38 ECO-13 air: only root-fly adults fly (eggs and larvae never move). A site with at least 16 adults sends up to 2 of
// them to another wet-litter site within .45 that has suited them for 120 s and has no root flies yet: one 20% check every
// 300 s per source site, still at most 2 root-fly sites and 8 groups. The move takes adults away; it never creates any.
const FLY={MIN_ADULTS:16,MOVE:2,EVERY:300,CHANCE:.2,RANGE:.45};
function rnd(s){let x=s.rng.creatures>>>0;x^=x<<13;x^=x>>>17;x^=x<<5;s.rng.creatures=x>>>0;return (x>>>0)/4294967296;}
const state=s=>s.objects.creatures;
const groups=s=>state(s)?.groups||[];
function init(s){if(!s.objects)return s;s.rng.creatures??=((s.rng.weather^0x2b7e1516)>>>0)||1;
 s.objects.creatures??={version:1,nextId:1,groups:[],lastArrival:-1e9,ready:{ant:0},pileReady:{},log:{arrived:0,left:0,carried:0}};const st=s.objects.creatures;st.miteReady??={};st.keeperReady??={};st.pause??={};st.log.eaten??=0;st.log.cleared??=0;st.gnatReady??={};st.soilReady??={};st.mealyReady??={};st.ladyReady??={};st.honeyHigh??=0;st.honeyLow??=0;st.roveReady??={};st.seen??={};st.touch??={};st.touchRest??={};st.antPause??=[];
 // 0.7.1: an ant group from before is kept and linked to the nearest ridley
 for(const g of st.groups)if(g.kind==='ant'){if(g.host===undefined){const r=s.individuals.filter(p=>p.species==='ridley').sort((a,b)=>Math.hypot(a.x-g.nest.x,a.y-g.nest.y)-Math.hypot(b.x-g.nest.x,b.y-g.nest.y)||a.id.localeCompare(b.id))[0];g.host=r?r.id:null;}g.away??=0;g.hungry??=0;}
 return s;}

// ----- conditions -------------------------------------------------------------------------------------------------
const antHealthy=p=>p&&p.active&&!p.mounted&&p.species==='ridley'&&p.B>=35&&p.energy>=40;
function antHost(s){return s.individuals.find(antHealthy)||null;}
const colonies=s=>groups(s).filter(g=>g.kind==='ant');
const small=st=>st.groups.filter(g=>g.kind!=='ant').length;
// 무리와 후보가 어느 생활권에 있는지. 자리(낙엽더미·거름 자리)는 그 자리, 잎에 붙은 이웃은 그 친구,
// 개미는 둥지를 본다. 생활권 밖이면 처음 숲으로 센다.
const AREA_FALLBACK='forest';
const areaAt=(s,q)=>(q&&Obj().lifeArea(s,q))||AREA_FALLBACK;
function groupArea(s,g){
 if(g.nest)return areaAt(s,g.nest);
 if(g.host!==undefined)return areaAt(s,s.individuals.find(q=>q.id===g.host));
 const z=g.site??g.pile;
 return z===undefined?AREA_FALLBACK:areaAt(s,site(s,z));
}
function candArea(s,c){
 if(c.host!==undefined)return areaAt(s,s.individuals.find(q=>q.id===c.host));
 const z=c.site??c.pile;
 return z===undefined?AREA_FALLBACK:areaAt(s,site(s,z));
}
const areaSmall=(s,a)=>groups(s).filter(g=>g.kind!=='ant'&&groupArea(s,g)===a).length;
const areaKind=(s,a,kind)=>groups(s).filter(g=>g.kind===kind&&groupArea(s,g)===a).length;
const famKey=pest=>pest?'pest':'help';
// 기존 저장에는 숲 전체 쿨다운 하나만 있다. 생활권 기록이 없으면 그 값에서 이어받는다.
const lastArrivalAt=(st,area,pest)=>{const v=st.arrival?.[area]?.[famKey(pest)];
 return Number.isFinite(v)?v:(pest?(st.lastPest??-1e9):st.lastArrival);};
function markArrival(st,area,pest,tick){(st.arrival??={})[area]??={};st.arrival[area][famKey(pest)]=tick;
 if(pest)st.lastPest=tick;else st.lastArrival=tick;}
const antLastAt=(st,area)=>{const v=st.antArea?.[area];return Number.isFinite(v)?v:(st.antLast??-1e9);};
const markAnt=(st,area,tick)=>{(st.antArea??={})[area]=tick;st.antLast=tick;};
// ants are out only by day (the first half of each 1200 s game day, as the screen and sound use), dry and calm
function antActive(s){const k=s.weather.kind;return !winter(s)&&Math.floor(s.worldTick/600)%2===0&&k!=='rain'&&k!=='snow'&&s.weather.wind<60;}
const looseNear=(s,q,r=ANT.RANGE)=>dep('litter').leaves(s).filter(l=>Math.hypot(l.x-q.x,l.y-q.y)<r).length;
// a ridley that could host a new colony now (none of its own, far enough from every nest, not near an abandoned one)
function antSites(s){const st=state(s),W=dep('world');const cs=colonies(s);if(cs.length>=ANT.COLONIES*AREA_MAX)return [];
 return [...s.individuals].sort((a,b)=>a.id.localeCompare(b.id)).filter(p=>antHealthy(p)&&!cs.some(g=>g.host===p.id)&&cs.every(g=>Math.hypot(g.nest.x-p.x,g.nest.y-p.y)>=ANT.SPACING)&&!(st.antPause||[]).some(z=>z.until>s.worldTick&&Math.hypot(z.x-p.x,z.y-p.y)<ANT.SPACING)&&looseNear(s,p)>=ANT.LEAVES&&W.inside(s,p)&&cs.filter(g=>groupArea(s,g)===areaAt(s,p)).length<ANT.COLONIES);}
function antOk(s){return antActive(s)&&s.climate.T>=ANT.T_MIN&&antSites(s).length>0;}
function pileM(p){return p.cap?100*p.S/p.cap:0;}
// 0.8.0 사계절 (SRS v2.31 SE-06): in winter the ant colonies sleep in their nests (no work, no new colony, and the days
// without their ridley or food do not count), and no pest or natural enemy newly arrives. Some springtails are active on
// snow in winter: on a winter day (T 20+) a springtail fits a pile from T 20 and comes with 45%. On the first day of spring
// the helpers' 600 s arrival spacing is skipped once so the ants and springtails come back soon.
const SEASONAL={WINTER_SPRING_T:20,WINTER_SPRING_CHANCE:.45};
const seasonOf=s=>s.environment?dep('environment').season(s):null;
const winter=s=>seasonOf(s)==='winter';
// 1.0.2 (user: "겨울엔 벌레들도 안 나오지 않음?"): in winter leaf and soil pests rest whatever the temperature: no growth or
// breeding, density falls 2 a minute, and they do not spread by touch or fly; a warm dry winter (마른 숲 건기, 50) no longer
// lets mealybugs grow all winter
const WINTER_REST=2;
function springOk(s,p){const T=s.climate.T,M=pileM(p);return p.O>=3&&s.worldTick-p.born>=60&&M>=35&&M<=75&&p.W<=1&&T>=(winter(s)?SEASONAL.WINTER_SPRING_T:40)&&T<=75;}
function ellisiiNear(s,p){return s.individuals.some(q=>q.active&&!q.mounted&&q.species==='bonbon'&&q.B>=35&&q.energy>=40&&Math.hypot(q.x-p.x,q.y-p.y)<.2);}
// 엘레판's spread leaf is a real shade for the friends under it (same as the shade plant for leaf drying)
function canopy(s,p){const N=dep('neolbi');return s.individuals.some(q=>q!==p&&q.active&&!q.mounted&&q.species==='neolbi'&&q.canopyProgress>0&&(()=>{const g=N.geometry(q);return ((p.x-g.cx)/g.rx)**2+((p.y-g.cy)/g.ry)**2<=1;})());}
// leaf micro-climate of one friend: sun on bare ground and a hot sun rock dry the leaves; water, moss, shade and the
// shelter keep them moist. Wet weather never dries them. (Game model; not a pest-control prescription.)
function leaf(s,p){const Space=dep('spatial'),T=s.climate.T,H=s.climate.H,kind=s.weather.kind,wet=['rain','fog','snow'].includes(kind)||(s.weather.precipitation||0)>0;
 const near=(id,r)=>s.patches.some(z=>Obj().kindOf(z.id)===id&&Math.hypot(z.x-p.x,z.y-p.y)<r)||(id==='shade'&&canopy(s,p)),inside=!!dep('shelter').inside?.(s,p),rock=Space.onRock(s,p);
 const ds=Math.min(...Obj().springs(s).map(z=>Math.hypot(z.x-p.x,z.y-p.y))),dm=Math.min(...Obj().patchesOf(s,'moss').map(z=>Math.hypot(z.x-p.x,z.y-p.y)),9);
 let h=H,t=T;if(!wet&&kind==='sun'&&!near('shade',.145)&&!inside){h-=10;if(rock){h-=25;t+=6;}}if(!wet&&p.B<35)h-=10;
 if(ds<.2||dm<.13)h+=10;else if(!wet&&ds>.35&&dm>.3)h-=5;if(inside)h+=10;
 // SRS v2.36 SK-06 엘리시 촉촉한 잎 곁: beside moss a well 엘리시 keeps the leaves near it moist (+15)
 h+=dep('skills')?.moistLeaf?.(s,p)||0;
 return {T:t,H:Math.max(0,Math.min(100,h)),wet,inside,rock};}
const live=p=>p&&p.active&&!p.mounted;
function miteFit(s,p){const l=leaf(s,p);return live(p)&&!l.inside&&!l.wet&&l.T>=MITE.FIT_T&&l.H<=MITE.FIT_H;}
function keeperFit(s,p){const l=leaf(s,p);return live(p)&&l.H>=KEEPER.H_MIN&&l.H<=KEEPER.H_MAX;}
const miteOn=(s,host)=>groups(s).find(g=>g.kind==='mite'&&g.host===host)||null;
const springOn=(s,pileId)=>groups(s).some(g=>g.kind==='springtail'&&g.pile===pileId);
// Share the 2/min cap among the stresses the pests requested this second.
function applyHarm(p,requested){
 const total=Object.values(requested).reduce((sum,amount)=>sum+amount,0);
 const share=total>HARM_MAX/60?(HARM_MAX/60)/total:1;
 for(const [key,amount] of Object.entries(requested)){
  const signed=key==='nutrition'?-amount:amount;
  p[key]=Math.min(100,Math.max(0,p[key]+signed*share));
 }
 return total*share;
}
function harm(s,p,key,amount){
 const scaled=amount*(key==='damage'?trait(p).leaf:1);
 if(!(scaled>0))return 0;
 const pending=state(s)._harm;
 if(!pending)return applyHarm(p,{[key]:scaled});
 if(!pending.has(p))pending.set(p,{});
 const request=pending.get(p);
 request[key]=(request[key]||0)+scaled;
}
// 생활권 쿨다운 기록: 아는 생활권 이름과 유한한 시각만 담는다.
const AREA_IDS=['forest','lakeshore','south','creek','meadow','lower'];
// 1.3.145: 종류별 상한과 해충 종류 수는 생활권 안에서 센다(전체 상한은 위에서 따로 본다).
// PER_AREA는 새 무리를 들이지 않는 기준일 뿐이라 여기서 보지 않는다. 친구들이 한 생활권에 모이면
// 잎에 붙은 이웃이 그만큼 따라 들어오고, 그건 올바른 저장이다.
function overArea(s,st){
 const per=new Map();
 for(const g of st.groups){const a=groupArea(s,g),row=per.get(a)||{};row[g.kind]=(row[g.kind]||0)+1;per.set(a,row);}
 for(const row of per.values()){
  if((row.ant||0)>ANT.COLONIES||(row.springtail||0)>SPRING_MAX||(row.gnat||0)>GNAT_MAX||(row.rove||0)>ROVE_MAX)return true;
  // 1.3.198: how many kinds of pest an area holds is a rule for arrivals, not something a record can be held to —
  // 잎응애 and 솜깍지 ride their friend, and a friend that walks into an area with two kinds already there made
  // the record fail this check ("작은 이웃 기록을 확인해 주세요") until it walked out again.
 }
 return false;
}
function validCooldowns(rec,paired){
 if(!rec||typeof rec!=='object'||Array.isArray(rec))return false;
 return Object.entries(rec).every(([area,v])=>AREA_IDS.includes(area)&&(paired
  ?v&&typeof v==='object'&&!Array.isArray(v)&&Object.entries(v).every(([k,t])=>['help','pest'].includes(k)&&Number.isFinite(t))
  :Number.isFinite(v)));
}
const pestKinds=s=>new Set(groups(s).filter(g=>PESTS.includes(g.kind)).map(g=>g.kind));
// 한 친구가 받는 부담은 HARM_MAX로 따로 막혀 있다. 이 제한은 한 생활권에 동시에 도는 해충 종류 수다.
const pestKindsAt=(s,area)=>new Set(groups(s).filter(g=>PESTS.includes(g.kind)&&groupArea(s,g)===area).map(g=>g.kind));
const pestRoom=(s,kind,area)=>{const k=area===undefined?pestKinds(s):pestKindsAt(s,area);return k.has(kind)||k.size<PEST_TYPES;};
// root-fly sites: the old litter spot and leaf piles (wet decaying leaves). Moisture is the litter soil M/W (0.6.25).
function sites(s){return [...Obj().patchesOf(s,'litter'),...dep('litter').piles(s)];}
const site=(s,id)=>sites(s).find(z=>z.id===id)||null;
const siteM=z=>z.cap?100*z.S/z.cap:0;
function gnatFit(s,z){const T=s.climate.T;return siteM(z)>=GNAT.FIT_M&&(z.O||0)+(z.U||0)>=GNAT.ORGANIC&&T>=GNAT.T_MIN&&T<=GNAT.T_MAX&&s.weather.kind!=='snow';}
// SRS M 35~65: the litter soil saturates at 100 easily (like the moss fix in 0.6.22), so 'moist but drained' = M>=35, W<10
function soilFit(s,z){const M=siteM(z);return M>=SOIL.M_MIN&&z.W<SOIL.W_MAX;}
const gnatAt=(s,id)=>groups(s).find(g=>g.kind==='gnat'&&g.site===id)||null;
function hideout(s,z){return s.patches.filter(q=>['crevice','rock'].includes(Obj().kindOf(q.id))).sort((a,b)=>Math.hypot(a.x-z.x,a.y-z.y)-Math.hypot(b.x-z.x,b.y-z.y)).find(q=>Math.hypot(q.x-z.x,q.y-z.y)<ROVE.HIDE)||null;}
function roveFit(s,z){return soilFit(s,z)&&!!hideout(s,z);}
// ECO-08: predators at one site share one budget per second
function zoneBite(s,siteId,want){const st=state(s),used=(st._zone??={})[siteId]||0,a=Math.max(0,Math.min(want,ZONE_EAT/60-used));st._zone[siteId]=used+a;return a;}
const gnatTotal=g=>g.eggs+g.larvae+g.adults;
// mealybug: warm (T 50~80) and a 'between leaves' place — in a leaf shade or with leaves touching another friend
function leafGap(s,p){return s.patches.some(z=>Obj().kindOf(z.id)==='shade'&&Math.hypot(z.x-p.x,z.y-p.y)<.145)||s.individuals.some(q=>q!==p&&live(q)&&Math.hypot(q.x-p.x,q.y-p.y)<.08);}
function mealyFit(s,p){const T=s.climate.T;return live(p)&&!dep('shelter').inside?.(s,p)&&T>=MEALY.T_MIN&&T<=MEALY.T_MAX&&leafGap(s,p);}
const mealyOn=(s,host)=>groups(s).find(g=>g.kind==='mealy'&&g.host===host)||null;
// ----- arrival (B01: 600 s protection, a check every 180 s, at most one new group per 600 s, 8 groups max) ----------
function candidates(s){const st=state(s),out=[];
 for(const p of [...dep('litter').piles(s)].sort((a,b)=>a.id.localeCompare(b.id)))if(!springOn(s,p.id)&&(st.pileReady[p.id]||0)>=STABLE&&areaKind(s,areaAt(s,p),'springtail')<SPRING_MAX)out.push({kind:'springtail',pile:p.id,chance:winter(s)?SEASONAL.WINTER_SPRING_CHANCE:ellisiiNear(s,p)?.4:.3});
 for(const p of [...s.individuals].sort((a,b)=>a.id.localeCompare(b.id)))if(live(p)&&!miteOn(s,p.id)&&!(st.pause[p.id]>s.worldTick)&&(st.miteReady[p.id]||0)>=STABLE&&pestRoom(s,'mite',areaAt(s,p)))out.push({kind:'mite',host:p.id,chance:.2*trait(p).mite});
 for(const z of sites(s))if(!gnatAt(s,z.id)&&!(st.pause['site:'+z.id]>s.worldTick)&&(st.gnatReady[z.id]||0)>=GNAT.ARRIVAL_SECONDS&&areaKind(s,areaAt(s,z),'gnat')<GNAT_MAX&&pestRoom(s,'gnat',areaAt(s,z)))out.push({kind:'gnat',site:z.id,chance:GNAT.ARRIVAL_CHANCE});
 for(const p of [...s.individuals].sort((a,b)=>a.id.localeCompare(b.id)))if(live(p)&&!mealyOn(s,p.id)&&!(st.pause['mealy:'+p.id]>s.worldTick)&&(st.mealyReady[p.id]||0)>=STABLE&&pestRoom(s,'mealy',areaAt(s,p)))out.push({kind:'mealy',host:p.id,chance:.2*trait(p).mealy});
 return winter(s)?out.filter(c=>!PESTS.includes(c.kind)):out;}
// a nest spot near the host ridley (within 0.15), at least 0.5 from every other nest
function nestSpot(s,host){
 const L=dep('litter'),others=colonies(s),W=dep('world');
 const room=q=>others.every(g=>Math.hypot(g.nest.x-q.x,g.nest.y-q.y)>=ANT.SPACING);
 if(L.extended(L.sectorOf(host,s))){
  const Space=dep('spatial'),obstacles=Space.obstacles(s),shelves=W.stoneShelves(s).map(W.shelfBounds);
  if(W.inWater(s,host))return null;
  return L.nearbySpot(s,host,.15,q=>room(q)&&!shelves.some(b=>W.boxesOverlap(b,{x0:q.x-.025,x1:q.x+.025,y0:q.y-.015,y1:q.y+.015}))&&
   Space.segment(s,host,q,undefined,obstacles));
 }
 const ks=[...Array(L.COLS*L.ROWS).keys()].map(k=>{const b=L.bounds(k);return {k,d:Math.hypot(b.cx-host.x,b.cy-host.y)};}).sort((a,b)=>a.d-b.d||a.k-b.k).slice(0,4);
 for(const {k} of ks){const q=L.spot(s,k,10);if(q&&Math.hypot(q.x-host.x,q.y-host.y)<=.15&&room(q))return q;}
 return null;
}
// The scout visits the lead eligible host shortly before the normal colony check.
// Use the same transport pose for the painted worker and for a nearby friend's gaze.
function antCarryPose(group,time){
 const q=group.carry;
 if(!q)return null;
 const n=group.nest,u=Math.max(0,Math.min(1,(time-q.start)/Math.max(1,q.arrive-q.start)));
 const from={x:q.fromX,y:q.fromY},d1=Math.hypot(from.x-n.x,from.y-n.y),d2=Math.hypot(q.to.x-from.x,q.to.y-from.y);
 const split=d1/Math.max(1e-6,d1+d2),loaded=u>=split&&d2>1e-6;
 const a=loaded?from:n,b=loaded?q.to:from;
 const v=loaded?(u-split)/Math.max(1e-6,1-split):u/Math.max(1e-6,split);
 return {x:a.x+(b.x-a.x)*v,y:a.y+(b.y-a.y)*v,face:b.x>=a.x?1:-1,loaded,
  key:group.id+':'+q.start+':'+q.leafId,trip:q};
}

function antScout(s,memo,time,still){
 const t=s.worldTick,st=s.objects?.creatures;
 if(!st||s.mode!=='game'||!s.started||!antActive(s)||s.climate.T<ANT.T_MIN||st.ready.ant<STABLE-24)return null;
 const next=t+CHECK-t%CHECK,age=time-next+24;
 if(age<0||age>=24||next<PROTECT||next-(st.antLast??-1e9)<COOLDOWN)return null;
 const key=[s.deviceId,s.createdAt,s.layoutRevision,next].join(':');
 if(memo.key!==key||!memo.route&&memo.tick!==t){
  memo.key=key;memo.tick=t;memo.route=null;
  const host=antSites(s)[0];
  if(host){
   const L=dep('litter'),S=dep('spatial'),W=dep('world'),Sh=dep('shelter'),obstacles=S.obstacles(s);
   const dry=p=>!W.inWater(s,p)&&!Sh.cover(s,p)&&!S.onRock(s,p)&&S.walkable(s,p,undefined,undefined,obstacles);
   const leaves=L.leaves(s).filter(l=>Math.hypot(l.x-host.x,l.y-host.y)<ANT.RANGE&&W.regionAt(s,l)===W.regionAt(s,host))
    .sort((a,b)=>S.distance(host,a)-S.distance(host,b)||a.id-b.id);
   for(const leaf of leaves){
    const to={x:leaf.x,y:leaf.y+.013};
    if(!dry(to))continue;
    for(const dx of [-.065,.065,-.044,.044]){
     const from={x:to.x+dx,y:to.y+.026};
     if(dry(from)&&S.segment(s,from,to,undefined,obstacles)){
      memo.route={from,to,host:host.id};break;
     }
    }
    if(memo.route)break;
   }
  }
 }
 const route=memo.route;
 if(!route||!s.individuals.some(p=>p.id===route.host&&antHealthy(p))||colonies(s).some(g=>g.host===route.host))return null;
 const {from,to}=route,face=Math.sign(to.x-from.x);
 const progress=still ? .76 : age<8?age/8:age<16?1:1-(age-16)/8;
 const u=progress*progress*(3-2*progress);
 return {x:from.x+(to.x-from.x)*u,y:from.y+(to.y-from.y)*u,face:age<16||still?face:-face,
  alpha:still ? .95 : Math.min(1,age/1.1,(24-age)/1.1),still:still||age>=8&&age<16};
}
// colonies arrive on their own (apart from the 8-group limit): one check per 180 s after the 600 s protection, 20% for the
// first ridley that can host one, at most one new colony per 600 s
function antArrivals(s,event){const st=state(s);if(s.worldTick<PROTECT||s.worldTick%CHECK||st.ready.ant<STABLE||s.climate.T<ANT.T_MIN||!antActive(s))return;
 // 1.3.145: 쿨다운도 생활권마다. 한 판정에 한 군락만 늘어난다.
 for(const host of antSites(s)){
  const area=areaAt(s,host);
  if(s.worldTick-antLastAt(st,area)<COOLDOWN)continue;
  if(rnd(s)>=ANT.CHANCE)continue;
  const q=nestSpot(s,host);if(!q)continue;
  st.groups.push({id:'cr:'+st.nextId++,kind:'ant',since:s.worldTick,bad:0,lastWork:s.worldTick,carry:null,nest:q,host:host.id,away:0,hungry:0});markAnt(st,area,s.worldTick);st.seen.ant=1;st.log.arrived++;
  event?.(s,'creature',`짐꾼개미가 ${host.name} 곁에 둥지를 틀었어요.`);return;
 }}
function arrive(s,c,event){const st=state(s),g={id:'cr:'+st.nextId++,kind:c.kind,since:s.worldTick,bad:0,lastWork:s.worldTick,carry:null};
 if(c.kind==='gnat'){g.site=c.site;g.adults=GNAT.START;g.eggs=0;g.larvae=0;g.low=0;g.fit=0;event?.(s,'creature',c.site==='litter'?'젖은 거름 자리에 뿌리날파리가 날아들었어요.':'젖은 낙엽더미에 뿌리날파리가 날아들었어요.');}
 else if(c.kind==='mealy'){const p=s.individuals.find(q=>q.id===c.host);g.host=c.host;g.density=MEALY.START;g.honey=0;g.low=0;event?.(s,'creature',`${p.name}의 잎 사이에 솜깍지가 붙었어요.`);}
 else if(c.kind==='mite'){const p=s.individuals.find(q=>q.id===c.host);g.host=c.host;g.density=MITE.START;g.low=0;event?.(s,'creature',`${p.name}의 마른 잎에 잎응애가 자리를 잡았어요.`);}
 else{g.pile=c.pile;event?.(s,'creature','톡토기가 촉촉한 낙엽더미에 찾아왔어요.');}
 st.groups.push(g);st.seen[c.kind]=1;markArrival(st,candArea(s,c),PESTS.includes(c.kind),s.worldTick);st.log.arrived++;return true;}
// ----- ant work (A01): one real loose leaf per 90 s, toward a pile with room or a gathering of loose leaves -----------
function dryRoute(s,a,b,obstacles){
 const W=dep('world');
 return !W.inWater(s,a)&&!W.inWater(s,b)&&dep('spatial').segment(s,a,b,undefined,obstacles);
}
function antTarget(s,g,leaf,obstacles){
 const L=dep('litter'),nest=g.nest,outer=L.extended(leaf.sector)||L.extended(L.sectorOf(nest,s));
 const close=q=>Math.hypot(q.x-leaf.x,q.y-leaf.y)<=.36&&dryRoute(s,leaf,q,obstacles);
 if(outer&&!dryRoute(s,nest,leaf,obstacles))return null;
 const stock=g.stockpile;
 if(stock&&L.sectorRaw(s,stock.sector)+1<=L.SECTOR&&close(stock))
  return {i:stock.sector,q:stock};
 const opts=[],sourceCount=L.leaves(s).filter(l=>l.sector===leaf.sector).length;
 for(const i of L.adjacent(leaf.sector)){
  if(!L.open(s,i)||L.sectorRaw(s,i)+1>L.SECTOR)continue;
  const pile=L.piles(s).find(z=>z.sector===i),loose=L.leaves(s).filter(l=>l.sector===i);
  const expanded=outer||L.extended(i);
  if(expanded&&!outer&&!dryRoute(s,nest,leaf,obstacles))continue;
  const q=pile||(loose.length>=(expanded?sourceCount:2)?loose[0]:null);
  if(q&&(!expanded||close(q)))opts.push({i,score:pile?3:loose.length,q});
 }
 opts.sort((a,b)=>b.score-a.score||a.i-b.i);
 return opts[0]||null;
}
// On newly opened land there may be no pile or other leaves to walk toward yet.
function firstStockpile(s,g,leaves,obstacles){
 const L=dep('litter');
 for(const l of leaves){
  if(!dryRoute(s,g.nest,l,obstacles))continue;
  for(const i of L.adjacent(l.sector)){
   if(!L.open(s,i)||L.sectorRaw(s,i)+1>L.SECTOR||L.piles(s).some(p=>p.sector===i))continue;
   const q=L.spot(s,i,4);
   if(!q||Math.hypot(q.x-g.nest.x,q.y-g.nest.y)>ANT.RANGE||!dryRoute(s,l,q,obstacles))continue;
   g.stockpile={...q,sector:i};
   return {l,t:{i,q}};
  }
 }
 return null;
}
function antStep(s,g){const L=dep('litter'),st=state(s);
 if(g.carry){if(s.worldTick>=g.carry.arrive){
   const {to,fromSector,fromX:x,fromY:y}=g.carry,from={x,y};
   const expanded=L.extended(fromSector)||L.extended(to.sector)||L.extended(L.sectorOf(g.nest,s));
   const room=L.sectorRaw(s,to.sector)+1<=L.SECTOR&&(!expanded||dryRoute(s,from,to));
   const sec=room?to.sector:fromSector,q=room?to:from;
   g.carry=null;
   L.land(s,sec,expanded?q:{x:q.x+(rnd(s)-.5)*.02,y:q.y+(rnd(s)-.5)*.012});
   st.log.carried++;g.lastWork=s.worldTick;
  }return;}
 if(g.tend||!antActive(s)||s.worldTick-g.lastWork<ANT_EVERY)return;
 const Space=dep('spatial'),W=dep('world'),outer=L.extended(L.sectorOf(g.nest,s));
 const obstacles=W.lakeOpen(s)?Space.obstacles(s):undefined;
 if(g.stockpile&&(!Space.walkable(s,g.stockpile,undefined,undefined,obstacles)||
   W.inWater(s,g.stockpile)||Math.hypot(g.stockpile.x-g.nest.x,g.stockpile.y-g.nest.y)>ANT.RANGE))delete g.stockpile;
 const distance=p=>Math.hypot(p.x-g.nest.x,p.y-g.nest.y);
 const sources=L.leaves(s).filter(l=>distance(l)<ANT.RANGE&&l.sector!==g.stockpile?.sector&&
  !L.piles(s).some(p=>p.sector===l.sector)).sort((a,b)=>distance(a)-distance(b)||a.id-b.id);
 let pick=null;
 for(const l of sources){const t=antTarget(s,g,l,obstacles);if(t){pick={l,t};break;}}
 if(!pick&&outer&&!g.stockpile)pick=firstStockpile(s,g,sources,obstacles);
 if(!pick){g.lastWork=s.worldTick;return;}
 const {l,t}=pick;
 s.objects.litter.leaves=s.objects.litter.leaves.filter(leaf=>leaf!==l);
 g.carry={leafId:l.id,rot:l.rot,fromSector:l.sector,fromX:l.x,fromY:l.y,to:{sector:t.i,x:t.q.x,y:t.q.y},
  start:s.worldTick,arrive:s.worldTick+Math.max(CARRY_SECONDS,Math.round((distance(l)+Math.hypot(t.q.x-l.x,t.q.y-l.y))/.012))};
 if(outer||L.extended(l.sector)||L.extended(t.i))g.carry.reserve=true;
}
// ----- spider mite (P02): density 12 on arrival, +4/min on dry hot leaves, steady on mildly dry leaves, -6/min when the
// leaf is moist again; -4/min while the friend tidies its leaves or rests in the shelter (no growth there). Leaf burden
// 2/min x density/100 (ECO-14). Under 5 for 60 s = recovered; that friend gets 300 s before a new arrival.
function miteStep(s,g,event){const st=state(s),p=s.individuals.find(q=>q.id===g.host);if(!p||!live(p))return;const l=leaf(s,p);
 let d=g.density;if(winter(s))d-=WINTER_REST/60;else if(l.inside)d-=MITE.CLEAN/60;else if(!l.wet&&l.T>=MITE.FIT_T&&l.H<=MITE.FIT_H)d+=MITE.GROW/60*trait(p).miteGrow;else if(l.wet||l.H>MITE.HOLD_H)d-=MITE.DECLINE/60;
 if(p.action==='groom')d-=MITE.CLEAN/60;g.density=Math.max(0,Math.min(MITE.MAX,d));
 harm(s,p,'damage',Math.min(MITE.HURT,MITE.HURT*g.density/100)/60);
 g.low=g.density<MITE.GONE?g.low+1:0;if(g.low>=MITE.GONE_SECONDS){st.groups=st.groups.filter(x=>x!==g);st.pause[p.id]=s.worldTick+MITE.PAUSE;st.log.cleared++;event?.(s,'creature',`${p.name}의 잎이 다시 건강해졌어요. 잎응애가 거의 사라졌어요.`);}}
// ----- 잎지기 (ECO-07/08/12): needs real prey (mite density >= 8) on a reachable leaf with leaf humidity 45~80 for 120 s,
// then 30% every valid 60 s, sure at 300 s. Eats up to 8 density/min of the prey actually present (never below 0) and
// leaves after 120 s without prey or habitat. No substitute food is created.
function keeperStep(s,g,event){const st=state(s),p=s.individuals.find(q=>q.id===g.host),m=miteOn(s,g.host);
 if(!p){st.groups=st.groups.filter(x=>x!==g);return;}if(!live(p))return;const ok=keeperFit(s,p);
 if(ok&&m&&m.density>0){const bite=Math.min(m.density,KEEPER.EAT/60);m.density-=bite;g.eaten=(g.eaten||0)+bite;st.log.eaten+=bite;}
 g.bad=ok&&m&&m.density>=1?0:g.bad+1;if(g.bad>=LEAVE){st.groups=st.groups.filter(x=>x!==g);st.log.left++;event?.(s,'creature',m?'잎지기가 더 알맞은 잎을 찾아 떠났어요.':'잎지기가 먹이를 다 찾아 먹고 떠났어요.');}}
function keeperArrivals(s,event){const st=state(s);if(winter(s))return;
 for(const p of [...s.individuals].sort((a,b)=>a.id.localeCompare(b.id))){const m=miteOn(s,p.id),has=groups(s).some(g=>g.kind==='keeper'&&g.host===p.id);
  if(has||!m||m.density<KEEPER.MIN_PREY||!keeperFit(s,p)){if(!has)st.keeperReady[p.id]=0;continue;}
  const inc=assistStep(s,p),r=st.keeperReady[p.id]=(st.keeperReady[p.id]||0)+inc;if(small(st)>=MAXG||r<KEEPER.READY)continue;
  if(r>=KEEPER.SURE||(due(r,inc)&&rnd(s)<KEEPER.CHANCE)){st.groups.push({id:'cr:'+st.nextId++,kind:'keeper',host:p.id,since:s.worldTick,bad:0,eaten:0,lastWork:s.worldTick,carry:null});st.keeperReady[p.id]=0;st.log.arrived++;event?.(s,'creature',`잎지기가 ${p.name}의 잎에서 잎응애를 찾기 시작했어요.`);}}}
// ----- 뿌리날파리 P01 (ECO-11): adults arrive (12); after 120 s on a fitting site they lay eggs at +4/min (full rate from 4
// adults), eggs hatch over 90 s, larvae become adults over 180 s (density moves between stages, never copied), adults live ~600 s.
// Site moisture 50~70 = steady, under 50 or snow = -6/min across stages. Larvae burden the roots of friends at the site.
function gnatStep(s,g,event){const st=state(s),z=site(s,g.site);if(!z){st.groups=st.groups.filter(x=>x!==g);return;}
 const fit=gnatFit(s,z),M=siteM(z),down=!fit&&(M<GNAT.HOLD_M||s.weather.kind==='snow'||s.climate.T<GNAT.T_MIN||s.climate.T>GNAT.T_MAX);g.fit=fit?g.fit+1:0;
 if(fit&&g.fit>=STABLE&&!winter(s)){const room=Math.max(0,GNAT.MAX-gnatTotal(g));g.eggs+=Math.min(room,GNAT.BREED/60*Math.min(1,g.adults/4));}
 const e2l=g.eggs/GNAT.EGG,l2a=g.larvae/GNAT.LARVA;g.eggs-=e2l;g.larvae+=e2l-l2a;g.adults+=l2a-g.adults/GNAT.ADULT_LIFE;
 if(down||winter(s)){const tot=gnatTotal(g);if(tot>0){const k=Math.max(0,1-GNAT.DECLINE/60/tot);g.eggs*=k;g.larvae*=k;g.adults*=k;}}
 const exposure=Object.create(null),wet=M>=GNAT.FIT_M&&g.larvae>=3;
 for(const p of s.individuals){
  if(!live(p)||Math.hypot(p.x-z.x,p.y-z.y)>=GNAT.NEAR)continue;
  if(wet&&!dep('shelter').inside(s,p)){
   exposure[p.id]=Math.min(GNAT.LONG_EXPOSURE,(g.rootExposure?.[p.id]||0)+1);
  }
  const multiplier=exposure[p.id]>=GNAT.LONG_EXPOSURE?GNAT.LONG_MULTIPLIER:1;
  harm(s,p,'burden',GNAT.HURT*g.larvae*multiplier/6000);
 }
 g.rootExposure=exposure;
 // a group that flew in (0.6.38) gets one egg-to-adult cycle (270 s) before the 'almost gone' check counts
 g.low=gnatTotal(g)<GNAT.GONE&&!(g.from&&s.worldTick-g.since<GNAT.EGG+GNAT.LARVA)?g.low+1:0;if(g.low>=GNAT.GONE_SECONDS){st.groups=st.groups.filter(x=>x!==g);st.pause['site:'+g.site]=s.worldTick+GNAT.PAUSE;st.log.cleared++;event?.(s,'creature','낙엽 자리가 말라 뿌리날파리가 거의 사라졌어요.');}}
// ----- 흙지기 (ECO-07/08/12): root-fly larvae (or eggs) >= 5 at a site whose soil is moist but drained (M 35~65, W<10)
// for 120 s; 30% every 60 s, sure at 300 s. Eats up to 8/min of real larvae then eggs while the soil is drained; with no
// prey it may stay on leftover nutrient U (up to 1/min, moved to the soil ledger). Leaves after 120 s without either.
function soilStep(s,g,event){const st=state(s),z=site(s,g.site),f=z&&gnatAt(s,g.site);if(!z){st.groups=st.groups.filter(x=>x!==g);return;}
 let food=false;if(z.W<SOIL.W_MAX&&siteM(z)>=SOIL.M_MIN){let bite=f?zoneBite(s,g.site,SOIL.EAT/60):0;const prey=f&&f.larvae+f.eggs>0;if(f){const a=Math.min(f.larvae,bite);f.larvae-=a;bite-=a;const b=Math.min(f.eggs,bite);f.eggs-=b;const ate=a+b;if(ate>0){food=true;g.eaten=(g.eaten||0)+ate;st.log.eaten+=ate;}}
  if(!food&&!prey&&(z.U||0)>=SOIL.U/60){const u=SOIL.U/60;z.U-=u;s.objects.ledger.soil=(s.objects.ledger.soil||0)+u;food=true;}}
 g.bad=food?0:g.bad+1;if(g.bad>=LEAVE){st.groups=st.groups.filter(x=>x!==g);st.log.left++;event?.(s,'creature','흙지기가 먹이를 찾아 다른 흙으로 떠났어요.');}}
// ----- 솜깍지 P03: settles in a warm leaf gap (arrival); once settled +4/min while warm (50~80) and not wet, steady in wet
// weather, -6/min outside 50~80; tidying or the shelter -4/min and no
// growth there. Nutrition burden 2/min x density/100 (shared cap). Honeydew density/100 x 4/min, -2/min, max 100 (ECO-15).
// Egg sacs (density >= 20) let 점박이 come. Under 5 for 60 s = recovered, 300 s before a new arrival on that friend.
function mealyStep(s,g,event){const st=state(s),p=s.individuals.find(q=>q.id===g.host);if(!p||!live(p))return;const T=s.climate.T,inside=!!dep('shelter').inside?.(s,p);
 const wet=['rain','fog','snow'].includes(s.weather.kind);let d=g.density;if(winter(s))d-=WINTER_REST/60;else if(inside)d-=MEALY.CLEAN/60;else if(T<MEALY.T_MIN||T>MEALY.T_MAX)d-=MEALY.DECLINE/60;else if(!wet&&p.action!=='groom')d+=MEALY.GROW/60;
 if(p.action==='groom')d-=MEALY.CLEAN/60;g.density=Math.max(0,Math.min(MEALY.MAX,d));
 g.honey=Math.max(0,Math.min(MEALY.HONEY_MAX,g.honey+(MEALY.HONEY*g.density/100-MEALY.HONEY_DECAY)/60));
 harm(s,p,'nutrition',Math.min(MEALY.HURT,MEALY.HURT*g.density/100)/60);
 g.low=g.density<MEALY.GONE?g.low+1:0;if(g.low>=MEALY.GONE_SECONDS){st.groups=st.groups.filter(x=>x!==g);st.pause['mealy:'+p.id]=s.worldTick+MEALY.PAUSE;st.log.cleared++;event?.(s,'creature',`${p.name}의 잎 사이가 깨끗해졌어요. 솜깍지가 거의 사라졌어요.`);}}
// ----- 점박이 (Cryptolaemus): egg sacs (mealybug >= 20) on a reachable friend for 120 s, then 30%/60 s, sure at 300 s.
// The adult looks around for 120 s (notice), then the larval stage eats up to 8/min (5/min while ants tend the honeydew).
function ladyStep(s,g,event){const st=state(s),p=s.individuals.find(q=>q.id===g.host),m=mealyOn(s,g.host);if(!p){st.groups=st.groups.filter(x=>x!==g);return;}if(!live(p))return;
 if(g.stage==='adult'&&s.worldTick-g.since>=LADY.NOTICE){g.stage='larva';event?.(s,'creature','점박이 유충이 솜깍지를 먹기 시작했어요.');}
 if(g.stage==='larva'&&m&&m.density>0){const k=tendedBy(s,g.host)?LADY.TENDED:1,bite=Math.min(m.density,LADY.EAT*k/60);m.density-=bite;g.eaten=(g.eaten||0)+bite;st.log.eaten+=bite;}
 // 0.6.33: a larva that has eaten its friend's mealybugs crawls over to the nearest friend close by (HOP) whose leaves
 // still carry mealybugs and no 점박이 of its own, and keeps eating there; it leaves only when no such friend is near.
 if(g.stage==='larva'&&!(m&&m.density>=1)){const Sp=dep('spatial'),Sh=dep('shelter'),next=s.individuals.filter(q=>q.id!==g.host&&live(q)&&!Sh.inside?.(s,q)&&Sp.distance(p,q)<LADY.HOP&&(mealyOn(s,q.id)?.density||0)>=MEALY.GONE&&!groups(s).some(x=>x.kind==='lady'&&x.host===q.id)).sort((a,b)=>Sp.distance(p,a)-Sp.distance(p,b)||a.id.localeCompare(b.id))[0];
  if(next){event?.(s,'creature',`점박이 유충이 ${p.name}에게서 ${next.name}의 잎으로 옮겨 갔어요.`);g.host=next.id;g.hops=(g.hops||0)+1;g.bad=0;return;}}
 g.bad=m&&m.density>=1?0:g.bad+1;if(g.bad>=LEAVE){st.groups=st.groups.filter(x=>x!==g);st.log.left++;event?.(s,'creature','점박이가 먹이를 다 찾아 먹고 떠났어요.');}}
// SRS v2.36 SK-06: near a well 엘리시 beside moss natural enemies get ready twice as fast. The check moments are kept
// (first at READY, then every EVERY) whichever step the count takes.
const assistStep=(s,q)=>dep('skills')?.assist?.(s,q)?2:1;
const due=(r,inc)=>r>=KEEPER.SURE||Math.floor((r-KEEPER.READY)/KEEPER.EVERY)>Math.floor((r-inc-KEEPER.READY)/KEEPER.EVERY);
function predatorArrivals(s,event,kind,readyKey,prey,fit,make,msg){const st=state(s);if(winter(s))return;
 for(const p of [...s.individuals].sort((a,b)=>a.id.localeCompare(b.id))){const has=groups(s).some(g=>g.kind===kind&&g.host===p.id);if(has||!prey(p)||!fit(p)){if(!has)st[readyKey][p.id]=0;continue;}
  const inc=assistStep(s,p),r=st[readyKey][p.id]=(st[readyKey][p.id]||0)+inc;if(small(st)>=MAXG||r<KEEPER.READY)continue;
  if(r>=KEEPER.SURE||(due(r,inc)&&rnd(s)<KEEPER.CHANCE)){st.groups.push({id:'cr:'+st.nextId++,kind,host:p.id,since:s.worldTick,bad:0,eaten:0,lastWork:s.worldTick,carry:null,...make()});st[readyKey][p.id]=0;st.log.arrived++;event?.(s,'creature',msg(p));}}}
function soilArrivals(s,event){const st=state(s);if(winter(s))return;
 for(const z of sites(s)){const has=groups(s).some(g=>g.kind==='soilmite'&&g.site===z.id),f=gnatAt(s,z.id);if(has||!f||f.larvae+f.eggs<SOIL.MIN_PREY||!soilFit(s,z)){if(!has)st.soilReady[z.id]=0;continue;}
  const inc=assistStep(s,z),r=st.soilReady[z.id]=(st.soilReady[z.id]||0)+inc;if(small(st)>=MAXG||r<KEEPER.READY)continue;
  if(r>=KEEPER.SURE||(due(r,inc)&&rnd(s)<KEEPER.CHANCE)){st.groups.push({id:'cr:'+st.nextId++,kind:'soilmite',site:z.id,since:s.worldTick,bad:0,eaten:0,lastWork:s.worldTick,carry:null});st.soilReady[z.id]=0;st.log.arrived++;event?.(s,'creature','흙지기가 젖은 흙 속 뿌리날파리 유충을 찾기 시작했어요.');}}}
function roveStep(s,g,event){const st=state(s),z=site(s,g.site),f=z&&gnatAt(s,g.site);if(!z){st.groups=st.groups.filter(x=>x!==g);return;}
 let ate=0;if(f&&soilFit(s,z)){let bite=zoneBite(s,g.site,ROVE.EAT/60);const a=Math.min(f.larvae,bite);f.larvae-=a;bite-=a;const b=Math.min(f.eggs,bite);f.eggs-=b;ate=a+b;}
 if(ate>0){g.eaten=(g.eaten||0)+ate;st.log.eaten+=ate;}
 g.bad=ate>0||(f&&f.larvae+f.eggs>=1&&soilFit(s,z))?0:g.bad+1;if(g.bad>=LEAVE){st.groups=st.groups.filter(x=>x!==g);st.log.left++;event?.(s,'creature','쏙쏙이가 바위 뒤로 쏙 숨더니 다른 틈으로 떠났어요.');}}
function roveArrivals(s,event){const st=state(s);if(winter(s))return;
 for(const z of sites(s)){const has=groups(s).some(g=>g.kind==='rove'&&g.site===z.id),f=gnatAt(s,z.id);if(has||!f||f.larvae+f.eggs<ROVE.MIN_PREY||!roveFit(s,z)||groups(s).filter(g=>g.kind==='rove').length>=2){if(!has)st.roveReady[z.id]=0;continue;}
  const inc=assistStep(s,z),r=st.roveReady[z.id]=(st.roveReady[z.id]||0)+inc;if(small(st)>=MAXG||r<KEEPER.READY)continue;
  if(r>=KEEPER.SURE||(due(r,inc)&&rnd(s)<KEEPER.CHANCE)){const h=hideout(s,z);st.groups.push({id:'cr:'+st.nextId++,kind:'rove',site:z.id,hide:h.id,since:s.worldTick,bad:0,eaten:0,lastWork:s.worldTick,carry:null});st.roveReady[z.id]=0;st.log.arrived++;event?.(s,'creature',(h.id==='crevice'?'바위틈':'햇살 바위')+' 뒤에서 쏙쏙이가 나와 뿌리날파리 유충을 찾기 시작했어요.');}}}
// X04: ants tend mealybug honeydew (>= 20 for 30 s) and stop carrying; back to carrying after < 10 for 60 s or no mealybug.
function tendedBy(s,host){return groups(s).some(g=>g.kind==='ant'&&g.tend===host);}
// 0.7.1: the colony nearest to the friend with the honeydew tends it (one colony per friend); each colony stops on its own
function tendStep(s,event){const st=state(s),cs=colonies(s);if(!cs.length)return;
 for(const ant of cs)if(ant.tend){const m=mealyOn(s,ant.tend);ant.honeyLow=!m||m.honey<TEND.OFF?(ant.honeyLow||0)+1:0;if(ant.honeyLow>=TEND.OFF_SECONDS){ant.tend=null;ant.honeyLow=0;st.honeyHigh=0;ant.lastWork=s.worldTick;event?.(s,'creature','감로가 줄어 짐꾼개미가 다시 낙엽을 나르기 시작했어요.');}}
 const best=groups(s).filter(g=>g.kind==='mealy'&&!tendedBy(s,g.host)).sort((a,b)=>b.honey-a.honey||a.id.localeCompare(b.id))[0];
 st.honeyHigh=best&&best.honey>=TEND.ON?st.honeyHigh+1:0;if(st.honeyHigh<TEND.ON_SECONDS)return;
 const p=s.individuals.find(q=>q.id===best.host);if(!p)return;
 const ant=cs.filter(g=>!g.tend&&!g.carry).sort((a,b)=>Math.hypot(a.nest.x-p.x,a.nest.y-p.y)-Math.hypot(b.nest.x-p.x,b.nest.y-p.y)||a.id.localeCompare(b.id))[0];if(!ant)return;
 ant.tend=best.host;ant.honeyLow=0;st.honeyHigh=0;event?.(s,'creature','짐꾼개미가 솜깍지의 달콤한 감로 곁에 머물러요. 낙엽 운반을 잠시 쉬어요.');}
// 0.7.1 colony stays while its ridley lives in the garden and there is food in its range (loose leaves within 0.3, a leaf
// on the way, or honeydew it tends); a whole game day without either and it leaves; nothing settles there for a day
function colonyStay(s,g,event){const st=state(s),host=s.individuals.find(p=>p.id===g.host);
 if(winter(s))return;// asleep for the winter: the days without ridley or food do not count
 g.away=host&&host.active?0:g.away+1;g.hungry=g.carry||g.tend||looseNear(s,g.nest)>0?0:g.hungry+1;
 if(g.away<ANT.ABSENT&&g.hungry<ANT.HUNGRY)return;
 drop(s,g);st.groups=st.groups.filter(x=>x!==g);st.log.left++;st.antPause.push({x:g.nest.x,y:g.nest.y,until:s.worldTick+ANT.RETURN});
 event?.(s,'creature',g.away>=ANT.ABSENT?'함께 지내던 리들리가 보이지 않아 짐꾼개미가 둥지를 떠났어요.':'둥지 둘레에 나를 낙엽이 없어 짐꾼개미가 먹이를 찾아 떠났어요.');}
function drop(s,g){if(!g.carry)return;const L=dep('litter'),{fromSector,fromX,fromY}=g.carry;
 g.carry=null;L.land(s,fromSector,{x:fromX,y:fromY});}
// ----- step -------------------------------------------------------------------------------------------------------
const pairKey=(a,b)=>a.id<b.id?a.id+'|'+b.id:b.id+'|'+a.id;
function touching(s,a,b){const Sh=dep('shelter');return live(a)&&live(b)&&!Sh.inside?.(s,a)&&!Sh.inside?.(s,b)&&Math.hypot(a.x-b.x,a.y-b.y)<TOUCH.NEAR;}
function contactStep(s,event){if(winter(s))return;const st=state(s),ps=s.individuals.filter(live),keep={};
 for(let i=0;i<ps.length;i++)for(let j=i+1;j<ps.length;j++){const a=ps[i],b=ps[j];if(!touching(s,a,b))continue;const k=pairKey(a,b),n=(st.touch[k]||0)+1;keep[k]=n;
  if(n<TOUCH.HOLD||(n-TOUCH.HOLD)%TOUCH.EVERY||(st.touchRest[k]||0)>s.worldTick)continue;
  for(const kind of ['mite','mealy'])for(const [from,to] of [[a,b],[b,a]]){const src=groups(s).find(g=>g.kind===kind&&g.host===from.id);
   if(!src||src.density<TOUCH.MOVE||groups(s).some(g=>g.kind===kind&&g.host===to.id)||small(st)>=MAXG)continue;
   if((kind==='mite'?st.pause[to.id]:st.pause['mealy:'+to.id])>s.worldTick)continue;
   if(rnd(s)>=TOUCH.CHANCE*trait(to)[kind])continue;
   const moved=Math.min(TOUCH.MOVE,src.density);src.density-=moved;
   st.groups.push({id:'cr:'+st.nextId++,kind,since:s.worldTick,bad:0,lastWork:s.worldTick,carry:null,host:to.id,density:moved,low:0,...(kind==='mealy'?{honey:0}:{}),from:from.id});
   st.touchRest[k]=s.worldTick+TOUCH.REST;st.log.spread=(st.log.spread||0)+1;
   event?.(s,'creature',`${kind==='mite'?'잎응애':'솜깍지'}가 ${from.name}의 잎에서 맞닿은 ${to.name}의 잎으로 옮겨 붙었어요.`,{kind,from:from.id,to:to.id,amount:moved});}}
 st.touch=keep;for(const k of Object.keys(st.touchRest))if(st.touchRest[k]<=s.worldTick)delete st.touchRest[k];}
function flyStep(s,event){if(winter(s))return;const st=state(s);
 for(const g of groups(s).filter(g=>g.kind==='gnat')){g.flyAt??=g.since+FLY.EVERY;if(s.worldTick<g.flyAt)continue;g.flyAt=s.worldTick+FLY.EVERY;
  if(g.adults<FLY.MIN_ADULTS||groups(s).filter(x=>x.kind==='gnat').length>=2||small(st)>=MAXG)continue;const from=site(s,g.site);if(!from)continue;
  const to=sites(s).filter(z=>z.id!==g.site&&!gnatAt(s,z.id)&&!(st.pause['site:'+z.id]>s.worldTick)&&(st.gnatReady[z.id]||0)>=STABLE&&Math.hypot(z.x-from.x,z.y-from.y)<FLY.RANGE).sort((a,b)=>Math.hypot(a.x-from.x,a.y-from.y)-Math.hypot(b.x-from.x,b.y-from.y))[0];
  if(!to||rnd(s)>=FLY.CHANCE)continue;const moved=Math.min(FLY.MOVE,g.adults);g.adults-=moved;
  st.groups.push({id:'cr:'+st.nextId++,kind:'gnat',since:s.worldTick,bad:0,lastWork:s.worldTick,carry:null,site:to.id,adults:moved,eggs:0,larvae:0,low:0,fit:STABLE,from:g.site,flyAt:s.worldTick+FLY.EVERY});st.log.spread=(st.log.spread||0)+1;
  event?.(s,'creature','뿌리날파리 성충 몇 마리가 가까운 젖은 낙엽 자리로 날아갔어요.',{kind:'gnat',from:g.site,to:to.id,amount:moved});}}
function step(s,event){if(!s.objects)return;init(s);const st=state(s),L=dep('litter');
 // readiness grows on good days, holds through a night or a shower (the ants wait), and fades slowly (10x slower) while no
 // ridley can host (leaves drift in and out of range as friends walk)
 {const E=s.environment&&dep('environment');if(E){const c=E.calendar(s);if(c.id==='spring'&&c.into===0&&s.worldTick>(s.environment.calendar?.start??0))st.lastArrival=-1e9;}}
 st.ready.ant=s.climate.T>=ANT.T_MIN&&antSites(s).length?Math.min(600,st.ready.ant+(antActive(s)?1:0)):Math.max(0,st.ready.ant-.1);st.antPause=(st.antPause||[]).filter(z=>z.until>s.worldTick);
 const ids=new Set(L.piles(s).map(p=>p.id));for(const id of Object.keys(st.pileReady))if(!ids.has(id))delete st.pileReady[id];
 for(const p of L.piles(s))st.pileReady[p.id]=springOk(s,p)?(st.pileReady[p.id]||0)+1:0;
 for(const id of Object.keys(st.miteReady))if(!s.individuals.some(p=>p.id===id))delete st.miteReady[id];
 for(const p of s.individuals)if(live(p))st.miteReady[p.id]=miteFit(s,p)?Math.min(MITE.DRY_MAX,(st.miteReady[p.id]||0)+1):Math.max(0,(st.miteReady[p.id]||0)-1/MITE.DRY_FADE);
 st.groups=st.groups.filter(g=>!['mite','keeper','mealy','lady'].includes(g.kind)||s.individuals.some(p=>p.id===g.host));
 st._harm=new Map();st._zone={};
 for(const id of Object.keys(st.roveReady))if(!sites(s).some(z=>z.id===id))delete st.roveReady[id];
 const siteIds=new Set(sites(s).map(z=>z.id));for(const k of ['gnatReady','soilReady'])for(const id of Object.keys(st[k]))if(!siteIds.has(id))delete st[k][id];
 for(const z of sites(s))st.gnatReady[z.id]=gnatFit(s,z)?Math.min(600,(st.gnatReady[z.id]||0)+1):0;
 for(const id of Object.keys(st.mealyReady))if(!s.individuals.some(p=>p.id===id))delete st.mealyReady[id];
 for(const p of s.individuals)if(live(p))st.mealyReady[p.id]=mealyFit(s,p)?Math.min(MEALY.GAP_MAX,(st.mealyReady[p.id]||0)+1):Math.max(0,(st.mealyReady[p.id]||0)-1/MEALY.GAP_FADE);
 // stay or leave (no deletion on weather change alone: a group leaves after 120 s without its food or habitat)
 for(const g of [...st.groups]){if(g.kind==='mite'){miteStep(s,g,event);continue;}if(g.kind==='keeper'){keeperStep(s,g,event);continue;}if(g.kind==='gnat'){gnatStep(s,g,event);continue;}if(g.kind==='soilmite'){soilStep(s,g,event);continue;}if(g.kind==='rove'){roveStep(s,g,event);continue;}if(g.kind==='mealy'){mealyStep(s,g,event);continue;}if(g.kind==='lady'){ladyStep(s,g,event);continue;}if(g.kind==='ant'){colonyStay(s,g,event);continue;}const ok=!!L.pile(s,g.pile)&&springOk(s,L.pile(s,g.pile));g.bad=ok?0:g.bad+1;
  if(g.kind==='springtail'&&!L.pile(s,g.pile))g.bad=LEAVE;
  if(g.bad>=LEAVE){drop(s,g);st.groups=st.groups.filter(x=>x!==g);st.log.left++;event?.(s,'creature','톡토기가 더 촉촉한 곳을 찾아 떠났어요.');}}
 for(const [p,requested] of st._harm)applyHarm(p,requested);
 for(const g of st.groups)if(g.kind==='ant')antStep(s,g);
 contactStep(s,event);flyStep(s,event);
 keeperArrivals(s,event);soilArrivals(s,event);roveArrivals(s,event);tendStep(s,event);antArrivals(s,event);
 predatorArrivals(s,event,'lady','ladyReady',p=>(mealyOn(s,p.id)?.density||0)>=LADY.MIN_PREY,p=>live(p)&&!dep('shelter').inside?.(s,p),()=>({stage:'adult'}),p=>`점박이가 ${p.name}의 솜깍지 알주머니를 찾아왔어요.`);
 delete st._harm;delete st._zone;for(const g of st.groups)st.seen[g.kind]=1;
 if(s.worldTick<PROTECT||s.worldTick%CHECK||small(st)>=MAXG)return;
 // helpers (ant, springtail) and pests (mite, root fly, mealybug) each get one new group per 600 s, so pests never use up
 // the helpers' arrival slot (0.6.27; one shared slot before). Order and chances are unchanged inside each family.
 // 1.3.145: that pair of slots is now per 생활권, so a pile in the bamboo grove no longer waits behind one in the moss forest.
 const pest=c=>PESTS.includes(c.kind),byArea=new Map();
 for(const c of candidates(s)){const a=candArea(s,c);if(!byArea.has(a))byArea.set(a,[]);byArea.get(a).push(c);}
 for(const area of [...byArea.keys()].sort()){
  if(areaSmall(s,area)>=PER_AREA)continue;
  for(const fam of [false,true]){
   if(small(st)>=MAXG)break;
   if(areaSmall(s,area)>=PER_AREA||s.worldTick-lastArrivalAt(st,area,fam)<COOLDOWN)continue;
   for(const c of byArea.get(area).filter(c=>pest(c)===fam)){if(rnd(s)<c.chance&&arrive(s,c,event)){break;}}
  }
 }
}
function carried(s){return groups(s).filter(g=>g.carry).length;}
function pillNear(s,z){if(s.neighbor?.stage!=='visiting')return false;const c=dep('world').pillbugCrevice(s);return !!c&&!!z&&Math.hypot(c.x-z.x,c.y-z.y)<PILL.NEAR;}
function decomposeBoost(s,pileId){const z=site(s,pileId);return (springOn(s,pileId)?SPRING:1)*(pillNear(s,z)?PILL.BOOST:1);}
function relocate(s){
 const L=dep('litter'),Space=dep('spatial'),W=dep('world');
 for(const g of colonies(s)){
  const sector=L.sectorOf(g.nest,s);
  if(Space.walkable(s,g.nest)&&!W.inWater(s,g.nest))continue;
  const q=L.extended(sector)?L.nearbySpot(s,g.nest,.15,p=>
   colonies(s).every(other=>other===g||Math.hypot(other.nest.x-p.x,other.nest.y-p.y)>=ANT.SPACING)
  ):L.spot(s,sector,12);
  if(q)g.nest=q;
 }
}
function validate(s){const st=state(s);if(!st)return;const f=v=>Number.isFinite(v);
 for(const k of ['touch','touchRest'])if(st[k]!==undefined&&(typeof st[k]!=='object'||Array.isArray(st[k])||Object.values(st[k]).some(v=>!f(v)||v<0)))throw Error('작은 이웃 기록을 확인해 주세요.');
 if(st.version!==1||!Array.isArray(st.groups)||small(st)>MAXG||!Number.isSafeInteger(st.nextId)||!Number.isInteger(s.rng.creatures))throw Error('작은 이웃 기록을 확인해 주세요.');
 if(st.groups.filter(g=>g.kind==='ant').length>ANT.COLONIES*AREA_MAX||!Array.isArray(st.antPause??[])||st.groups.filter(g=>g.kind==='springtail').length>SPRING_MAX*AREA_MAX||['mite','keeper','mealy','lady'].some(k=>{const h=st.groups.filter(g=>g.kind===k).map(g=>g.host);return new Set(h).size!==h.length;})||['gnat','soilmite','rove'].some(k=>{const h=st.groups.filter(g=>g.kind===k).map(g=>g.site);return new Set(h).size!==h.length;})||st.groups.filter(g=>g.kind==='rove').length>ROVE_MAX*AREA_MAX||st.groups.filter(g=>g.kind==='gnat').length>GNAT_MAX*AREA_MAX||
  st.arrival!==undefined&&!validCooldowns(st.arrival,true)||st.antArea!==undefined&&!validCooldowns(st.antArea,false)||
  overArea(s,st))throw Error('작은 이웃 기록을 확인해 주세요.');
 for(const g of st.groups){if(!['ant','springtail','mite','keeper','gnat','soilmite','mealy','lady','rove'].includes(g.kind)||typeof g.id!=='string'||!f(g.since)||!f(g.bad))throw Error('작은 이웃 기록을 확인해 주세요.');
  if(g.kind==='ant'&&(!g.nest||!f(g.nest.x)||!f(g.nest.y)||
    g.stockpile&&(!f(g.stockpile.x)||!f(g.stockpile.y)||!dep('litter').open(s,g.stockpile.sector))))throw Error('개미 둥지 기록을 확인해 주세요.');
  if(g.carry&&(!f(g.carry.fromX)||!f(g.carry.to?.x)||!Number.isInteger(g.carry.to?.sector)))throw Error('개미가 옮기는 낙엽 기록을 확인해 주세요.');
  if(g.kind==='springtail'&&typeof g.pile!=='string')throw Error('톡토기 기록을 확인해 주세요.');
  if(['mite','keeper','mealy','lady'].includes(g.kind)&&typeof g.host!=='string')throw Error('잎 위 작은 이웃 기록을 확인해 주세요.');
  if(g.kind==='mite'&&(!f(g.density)||g.density<0||g.density>MITE.MAX||!f(g.low)))throw Error('잎응애 기록을 확인해 주세요.');
  if(['gnat','soilmite','rove'].includes(g.kind)&&typeof g.site!=='string')throw Error('흙 속 작은 이웃 기록을 확인해 주세요.');
  if(g.kind==='gnat'){
  if(['eggs','larvae','adults','low','fit'].some(k=>!f(g[k])||g[k]<0)||gnatTotal(g)>GNAT.MAX+1e-6)throw Error('뿌리날파리 기록을 확인해 주세요.');
  if(g.rootExposure!==undefined&&(!g.rootExposure||typeof g.rootExposure!=='object'||Array.isArray(g.rootExposure)||
   Object.values(g.rootExposure).some(n=>!Number.isInteger(n)||n<1||n>GNAT.LONG_EXPOSURE)))throw Error('뿌리날파리 노출 기록을 확인해 주세요.');
 }
  if(g.kind==='mealy'&&(!f(g.density)||g.density<0||g.density>MEALY.MAX||!f(g.honey)||g.honey<0||g.honey>MEALY.HONEY_MAX||!f(g.low)))throw Error('솜깍지 기록을 확인해 주세요.');
  if(g.kind==='lady'&&!['adult','larva'].includes(g.stage))throw Error('점박이 기록을 확인해 주세요.');
  if(g.flyAt!==undefined&&!f(g.flyAt))throw Error('뿌리날파리 기록을 확인해 주세요.');
  if(g.kind==='ant'&&(g.host!=null&&typeof g.host!=='string'||g.away!==undefined&&!f(g.away)||g.hungry!==undefined&&!f(g.hungry)))throw Error('개미 기록을 확인해 주세요.');
  if(g.kind==='ant'&&g.tend!=null&&typeof g.tend!=='string')throw Error('개미 기록을 확인해 주세요.');}}
function info(s,pileId){const g=groups(s),pl=pileId?dep('litter').pile(s,pileId):null,near=q=>colonies(s).sort((a,b)=>Math.hypot(a.nest.x-q.x,a.nest.y-q.y)-Math.hypot(b.nest.x-q.x,b.nest.y-q.y))[0]||null;return {ant:pl?near(pl):g.find(x=>x.kind==='ant')||null,ants:colonies(s),springtail:pileId?g.find(x=>x.kind==='springtail'&&x.pile===pileId)||null:null,count:g.length};}
// what pests a friend feels right now (for its own choices): leaf pests on it, root-fly larvae at sites it might use
function pressure(s,p){const g=groups(s);return {leaf:g.some(x=>(x.kind==='mite'||x.kind==='mealy')&&x.host===p.id&&x.density>=5),mite:g.some(x=>x.kind==='mite'&&x.host===p.id&&x.density>=5),gnatSites:g.filter(x=>x.kind==='gnat'&&x.larvae>=3).map(x=>x.site)};}
// SRS v2.36 SK-05 리들리 잎 털어 주기: takes up to n off the spider mites, the rest off the mealybugs (a group under the
// 'gone' line clears by its usual 60-second recovery rule). Returns how much came off.
function brush(s,host,n){let left=n;for(const g of [miteOn(s,host),mealyOn(s,host)]){if(!g||left<=0)continue;const k=Math.min(left,g.density);g.density-=k;left-=k;}return n-left;}
function onLeaf(s,host){const g=groups(s);return {mite:miteOn(s,host),keeper:g.find(x=>x.kind==='keeper'&&x.host===host)||null,mealy:mealyOn(s,host),lady:g.find(x=>x.kind==='lady'&&x.host===host)||null,ant:g.find(x=>x.kind==='ant'&&x.tend===host)||null};}
function inSoil(s,siteId){const g=groups(s);return {gnat:gnatAt(s,siteId),soilmite:g.find(x=>x.kind==='soilmite'&&x.site===siteId)||null,rove:g.find(x=>x.kind==='rove'&&x.site===siteId)||null};}
function rootPressure(s,p){return groups(s).some(g=>g.kind==='gnat'&&g.rootExposure?.[p.id]>=GNAT.LONG_EXPOSURE);}
function rootsNear(s,p){return sites(s).map(z=>({z,g:gnatAt(s,z.id)})).find(o=>o.g&&Math.hypot(p.x-o.z.x,p.y-o.z.y)<GNAT.NEAR)||null;}
return {arrive,brush,SEASONAL,winter,ANT,antActive,antCarryPose,antScout,antSites,colonies,nestSpot,candidates,harm,TOUCH,FLY,contactStep,flyStep,PROTECT,CHECK,COOLDOWN,STABLE,LEAVE,ANT_EVERY,PER_AREA,AREA_MAX,SPRING_MAX,GNAT_MAX,ROVE_MAX,MAXG,groupArea,candArea,areaSmall,areaKind,pestKindsAt,CARRY_SECONDS,SPRING,MITE,KEEPER,GNAT,SOIL,MEALY,LADY,TEND,HARM_MAX,PEST_TYPES,ROVE,ZONE_EAT,PILL,hideout,roveFit,pillNear,canopy,pressure,init,step,carried,decomposeBoost,relocate,validate,info,onLeaf,inSoil,rootsNear,rootPressure,groups,antOk,springOk,leaf,miteFit,keeperFit,gnatFit,soilFit,mealyFit,leafGap,sites,site,pestKinds,tendedBy};
});
