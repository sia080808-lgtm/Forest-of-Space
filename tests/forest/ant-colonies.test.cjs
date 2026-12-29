// 0.7.1 짐꾼개미 군락 (SRS v2.30): one colony per healthy 리들리, nests 0.5 apart, range 0.3, 3 per forest region, counted
// apart from the 8-group limit; they rest in the nest at night and in rain, snow and strong wind; they leave after a game
// day without their ridley or without food in range, and nothing settles near that nest for another day.
const {test}=require('node:test'),a=require('node:assert/strict'),F=require('../../app/src/main/assets/web/engine'),C=F.Creatures,L=F.Litter,O=F.Objects;
const game=(seed=6)=>{const s=F.create(0,seed);s.started=true;s.environment.tutorialDone=true;s.recruitment.nextAttempt=1e9;s.weather.kind='sun';s.weather.wind=10;s.climate.T=60;return s;};
const ridley=s=>{const r=s.individuals.find(p=>p.species==='ridley');r.B=Math.max(r.B,80);r.energy=Math.max(r.energy,80);return r;};
function addRidley(s,x,y,id){const r=JSON.parse(JSON.stringify(ridley(s)));r.id=id;r.name=id;r.x=x;r.y=y;r.B=80;r.energy=80;r.active=true;s.individuals.push(r);return r;}
function leavesAround(s,q,n=4){for(let i=0;i<n;i++)s.objects.litter.leaves.push({id:9000+s.objects.litter.leaves.length,sector:L.sectorOf(q),x:q.x+.03*(i-1.5),y:q.y+.04,rot:0});}
const colony=(s,host,x,y)=>{const g={id:'cr:'+s.objects.creatures.nextId++,kind:'ant',since:s.worldTick,bad:0,lastWork:s.worldTick,carry:null,nest:{x,y},host,away:0,hungry:0};s.objects.creatures.groups.push(g);return g;};

test('ants work only by day in dry, calm weather; at night, in rain, snow or strong wind they rest in the nest',()=>{
 const s=game();s.worldTick=100;a.equal(C.antActive(s),true);
 s.worldTick=700;a.equal(C.antActive(s),false,'night');s.worldTick=1300;a.equal(C.antActive(s),true);
 for(const k of ['rain','snow']){s.weather.kind=k;a.equal(C.antActive(s),false,k);}s.weather.kind='sun';
 s.weather.wind=60;a.equal(C.antActive(s),false,'wind');s.weather.wind=10;
 // a resting colony picks up no leaf
 const r=ridley(s);r.x=.3;r.y=.5;s.objects.litter.leaves=[];s.objects.litter.piles=[];leavesAround(s,r,2);leavesAround(s,{x:r.x+.2,y:r.y},3);const g=colony(s,r.id,r.x,r.y+.05);g.lastWork=-1e4;s.worldTick=700;C.step(s);a.equal(g.carry,null);
 s.worldTick=1300;C.step(s);a.ok(g.carry,'carries by day');F.valid(s);
});

test('a colony settles only near a healthy ridley on a warm dry day with 3 loose leaves around, one per ridley, nests 0.5 apart',()=>{
 const s=game();s.objects.litter.leaves=[];const r=ridley(s);r.x=.3;r.y=.5;r.B=80;r.energy=80;
 a.equal(C.antSites(s).length,0,'no leaves');leavesAround(s,r,3);a.deepEqual(C.antSites(s).map(p=>p.id),[r.id]);
 s.climate.T=30;a.equal(C.antOk(s),false,'cold');s.climate.T=60;r.B=20;a.equal(C.antSites(s).length,0,'unhappy ridley');r.B=80;
 const g=colony(s,r.id,r.x,r.y+.05);a.equal(C.antSites(s).length,0,'one per ridley');
 const near=addRidley(s,.6,.5,'r-near');leavesAround(s,near,4);a.equal(C.antSites(s).length,0,'0.3 from the nest: shares it');
 const far=addRidley(s,.9,.5,'r-far');leavesAround(s,far,4);a.deepEqual(C.antSites(s).map(p=>p.id),['r-far']);
 const q=C.nestSpot(s,far);a.ok(q&&Math.hypot(q.x-g.nest.x,q.y-g.nest.y)>=C.ANT.SPACING&&Math.hypot(q.x-far.x,q.y-far.y)<=.15);
});

test('scouting preserves the save and only a settled colony can be located',()=>{
 const s=game(),r=ridley(s);
 r.x=.3;r.y=.5;
 s.objects.litter.leaves=[];
 s.worldTick=1244;
 s.objects.creatures.ready.ant=C.STABLE;
 const memo={};
 a.equal(C.antScout(s,memo,s.worldTick+.4,false),null);
 leavesAround(s,r,3);
 s.worldTick++;
 const before=F.clone(s),scout=C.antScout(s,memo,s.worldTick+.4,false);
 a.ok(scout&&F.Space.walkable(s,scout));
 a.equal(F.World.sighting(s,'ant-nest'),null);
 a.deepEqual(s,before);
 const still=C.antScout(s,memo,s.worldTick+.4,true);
 a.deepEqual(C.antScout(s,memo,s.worldTick+.8,true),still);
 const g=colony(s,r.id,.37,.58);
 s.weather.kind='rain';
 a.equal(C.antScout(s,memo,s.worldTick+.8,false),null);
 a.deepEqual(F.World.sighting(s,'ant-nest'),{id:g.id,point:g.nest,region:'forest'});
 s.objects.creatures.groups=[];
 a.equal(F.World.sighting(s,'ant-nest'),null);
});

test('at most 3 colonies in the forest, counted apart from the 8-group limit of the other small neighbours',()=>{
 const s=game();const spots=[[-.1,.0],[.6,.0],[1.1,.4],[.2,.8]];spots.forEach(([x,y],i)=>{const r=addRidley(s,x,y,'r'+i);leavesAround(s,r,4);});
 s.individuals=s.individuals.filter(p=>p.id.startsWith('r')&&p.id.length===2);
 for(let i=0;i<3;i++){const r=s.individuals[i];colony(s,r.id,r.x,r.y+.04);}a.equal(C.antSites(s).length,0,'forest full');
 // 8 other groups (mites and mealybugs on 4 friends each) still leave room for the colonies
 for(let i=0;i<4;i++){const p=addRidley(s,.1+i*.05,1.0,'f'+i);for(const kind of ['mite','mealy'])s.objects.creatures.groups.push({id:'cr:'+kind+i,kind,host:p.id,density:10,low:0,honey:0,since:0,bad:0,lastWork:0,carry:null});}
 C.validate(s);// 3 colonies + 8 other groups is a valid save
 s.objects.creatures.groups.push({id:'cr:a4',kind:'ant',since:0,bad:0,lastWork:0,carry:null,nest:{x:.2,y:.85},host:'r3',away:0,hungry:0});a.throws(()=>C.validate(s));
});

test('real engine with 3 ridleys: colonies settle, never more than 3, nests always 0.5 apart, every leaf conserved',()=>{
 const s=game();const base=O.storedLeaf(s);addRidley(s,-.05,.1,'r-west');addRidley(s,1.05,.9,'r-east');
 for(const p of s.individuals)p.B=55;
 for(let t=0;t<1200*6;t++){F.step(s);s.climate.T=Math.max(s.climate.T,45);const cs=C.colonies(s);a.ok(cs.length<=3);
  for(let i=0;i<cs.length;i++)for(let j=i+1;j<cs.length;j++)a.ok(Math.hypot(cs[i].nest.x-cs[j].nest.x,cs[i].nest.y-cs[j].nest.y)>=C.ANT.SPACING-1e-9);
  if(t%600===0)F.valid(s);}
 a.ok(s.objects.creatures.log.arrived>=1&&C.colonies(s).length>=1,'colonies '+C.colonies(s).length);
 a.ok(Math.abs(O.storedLeaf(s)+s.objects.ledger.absorbed+(s.objects.ledger.soil||0)-s.objects.ledger.leafInput-base)<1e-6);
});

test('a colony leaves after a game day without its ridley, or without food in range; nothing settles there for a day',()=>{
 const s=game();const r=ridley(s);r.x=.3;r.y=.5;s.objects.litter.leaves=[];leavesAround(s,r,4);const g=colony(s,r.id,r.x,r.y+.04);
 r.active=false;for(let t=0;t<C.ANT.ABSENT-1;t++){s.worldTick++;C.step(s);}a.ok(C.groups(s).includes(g));
 s.worldTick++;C.step(s);a.ok(!C.groups(s).includes(g));r.active=true;
 const pause=s.objects.creatures.antPause;a.equal(pause.length,1);a.equal(C.antSites(s).length,0,'not near the old nest for a day');
 s.worldTick=pause[0].until;C.step(s);a.equal(C.antSites(s).length,1);
 // hunger: no loose leaves in range and nothing to tend
 const g2=colony(s,r.id,r.x,r.y+.04);s.objects.litter.leaves=[];g2.hungry=C.ANT.HUNGRY-2;s.worldTick++;C.step(s);a.ok(C.groups(s).includes(g2));
 s.worldTick++;C.step(s);a.ok(!C.groups(s).includes(g2));
 // food in range resets hunger
 const g3=colony(s,r.id,r.x,r.y+.04);g3.hungry=500;leavesAround(s,r,2);s.worldTick++;C.step(s);a.equal(g3.hungry,0);
});

test('honeydew is tended by the nearest colony; an old single ant group is kept and linked to the nearest ridley',()=>{
 const s=game();const r=ridley(s);r.x=.3;r.y=.5;const far=addRidley(s,1.1,.5,'r-far');
 const g1=colony(s,r.id,.3,.55),g2=colony(s,far.id,1.1,.55);
 s.objects.creatures.groups.push({id:'cr:m1',kind:'mealy',host:far.id,density:60,honey:50,low:0,since:0,bad:0,lastWork:0,carry:null});
 for(let t=0;t<40;t++){s.worldTick++;C.step(s);}a.equal(g2.tend,far.id);a.equal(g1.tend??null,null);a.equal(C.tendedBy(s,far.id),true);
 // migration
 const old=F.create(0,6);old.started=true;const rr=ridley(old);rr.x=.7;rr.y=.6;old.objects.creatures.groups.push({id:'cr:o1',kind:'ant',since:0,bad:0,lastWork:0,carry:null,nest:{x:.72,y:.62}});
 const back=F.migrate(JSON.parse(JSON.stringify(old)));const og=C.colonies(back)[0];a.equal(og.id,'cr:o1');a.equal(og.host,rr.id);a.equal(og.away,0);a.equal(og.hungry,0);F.valid(back);
});

test('natural litter supports dry nests and carrying along the expanded shores and trails',()=>{
 for(const [label,x,y] of [['east shore',3.10,.65],['southern meadow',.64,1.77],['north path',.78,-.48],
  ['central south',2.00,1.78],
  // 1.3.255~258에서 북쪽 숲길 낙엽이 여섯 자리에 9/83만 떨어지게 바뀌어, 가운데(1.85,-.38)는 둥지가 설 만큼 쌓이지 않는다.
  ['north path east',.97,-.33]]){
  const s=game(31);
  F.World.openLake(s);s.worldTick=7199;F.step(s,{visible:false});F.Shelter.discoverSouth(s);delete s.world.southWalk;
  // The northern trail now opens with the bamboo grove.
  if(y<F.World.NORTH_PATH.y1)require('../../app/src/main/assets/web/admin').run(F,s,'area','lower',true);
  Object.assign(s.weather,{kind:'sun',wind:9,intensity:0,transition:0});s.climate.T=59;
  const r=ridley(s);
  Object.assign(r,{x,y,B:70,energy:76});
  delete r.stroll;delete r.walkPlan;
  const sector=L.sectorOf(r,s),start=O.storedLeaf(s),ledger={...s.objects.ledger};
  a.ok(L.extended(sector)&&L.open(s,sector));
  let nest=null,carried=false,loaded=false,piled=false;
  for(let tick=1200;tick<6000;tick++){
   if(tick%1200===0)s.objects.arrivedToday=0;
   s.worldTick=tick;
   L.step(s);C.step(s);
   const g=C.colonies(s)[0];
   if(g?.host===r.id)nest??=g.nest;
   piled||=L.piles(s).some(p=>L.extended(p.sector)&&Math.hypot(p.x-x,p.y-y)<.40);
   if(g?.carry){
    carried=true;
    const from={x:g.carry.fromX,y:g.carry.fromY};
    for(const q of [g.nest,from,g.carry.to])a.equal(F.World.inWater(s,q),false);
    a.ok(F.Space.segment(s,g.nest,from)&&F.Space.segment(s,from,g.carry.to));
    a.ok(L.sectorRaw(s,g.carry.fromSector)>=1,'the displaced leaf keeps room at the source');
    if(!loaded){
     const copy=F.migrate(JSON.parse(JSON.stringify(s)),0);
     a.deepEqual(C.colonies(copy)[0].carry,g.carry);
     a.equal(L.floor(copy),L.floor(s));
     F.valid(copy);loaded=true;
    }
   }
   if(tick%600===0){
    F.valid(s);
    a.ok(L.floor(s)<=L.cap(s)+1e-8);
    a.ok(s.objects.arrivedToday<=s.objects.dayQuota);
   }
  }
  a.ok(nest&&Math.hypot(nest.x-x,nest.y-y)<=.15,label+' nest');
  a.ok(carried&&s.objects.creatures.log.carried>0,label+' carry');
  a.ok(piled,label+' local litter pile');
  const now=s.objects.ledger;
  a.ok(Math.abs(O.storedLeaf(s)-start+now.absorbed-ledger.absorbed+(now.soil||0)-(ledger.soil||0)-now.leafInput+ledger.leafInput)<1e-6);
 }
});

test('opening additional leaf sectors preserves the exact legacy edges and old saves',()=>{
 const s=game(31);
 const before=F.clone(s),edge=F.World.walk(s);
 for(const p of [{x:edge.x1,y:.4},{x:.5,y:edge.y1},{x:edge.x1,y:edge.y1}]){
  const cell=L.sectorOf(p);
  a.ok(cell<L.COLS*L.ROWS&&L.open(s,cell));
 }
 a.equal(L.open(s,L.sectorOf({x:3.1,y:.65})),false);
 a.equal(L.spot(s,L.sectorOf({x:3.1,y:.65})),null);
 F.World.openLake(s);
 a.equal(L.open(s,L.sectorOf({x:3.1,y:.65})),true);
 a.equal(L.open(s,L.sectorOf({x:.64,y:1.77})),false);
 a.deepEqual(L.leaves(F.migrate(before,0)),L.leaves(before));
 F.valid(F.migrate(s,0));
});
