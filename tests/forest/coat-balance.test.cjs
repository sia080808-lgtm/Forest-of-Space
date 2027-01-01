'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const web='../../app/src/main/assets/web/';
const E=require(web+'editions'),F=require(web+'engine'),Env=require(web+'environment');
const sum=o=>Object.values(o).reduce((n,v)=>n+v,0);
test('only four exact, unordered pairings can introduce a new crossed look',()=>{
 for(const x of E.keys)for(const y of E.keys){
  const family=[x,y],f=E.forecast({tree:'zelkova',season:'autumn',family,boost:true,rainbow:true,meteor:true});
  for(const [u,v,k] of E.crosses){
   const eligible=family.includes(u)&&family.includes(v);
   a.equal(f.direct[k]||0,eligible?35:0);
   if(!family.includes(k)&&!eligible)a.ok(!f.total[k]);
   a.ok(!f.rates[k]);
  }
  a.ok(sum(f.total)<=100);
 }
 a.equal(E.forecast({family:['geum'],season:'autumn',tree:'zelkova'}).total.geum,15.4);
 a.equal(E.forecast({family:['geum','geum']}).total.geum,40);
 a.equal(E.forecast({family:['geum','hong']}).total.geum,12.5);
});
test('matrix covers every look and no combination overflows or guarantees a roll',()=>{
 const seen=new Set();let max=0;
 for(const season of Env.SEASONS)for(const tree of ['', 'cherry','willow','zelkova'])for(let bits=0;bits<512;bits++){
  const flags=Object.fromEntries(['rain','snow','moon','north','vari','green','elder','carrier','boost'].map((k,i)=>[k,!!(bits&(1<<i))]));
  const f=E.forecast({season,tree,...flags,found:E.keys});
  for(const k in f.total)seen.add(k);
  max=Math.max(max,sum(f.rates));
  const worst=E.forecast({season,tree,...flags,found:E.keys,family:['geum','seol'],rainbow:true,meteor:true});
  a.ok(sum(worst.total)<100);
 }
 a.equal(max,90);
 a.deepEqual(seen,new Set(E.keys.slice(0,16)));
 a.equal(E.chances({season:'winter'}).frost,undefined);
 a.equal(E.chances({season:'summer',moon:true,north:true}).aurora,undefined);
 a.equal(E.chances({tree:'cherry'}).ruby,undefined);
 a.equal(E.chances({tree:'cherry',carrier:true}).ruby,8);
 a.equal(E.chances({vari:true}).bi,undefined);
 a.equal(E.chances({vari:true,moon:true}).half,5);
 a.equal(E.chances({moon:true}).half,undefined);
 a.equal(E.chances({found:E.keys.slice(0,6)}).yeobaek,undefined);
 a.equal(E.chances({found:E.keys.slice(0,7)}).yeobaek,5);
});
test('the actual mature tree remembers clear winter deep night and precipitation for one game day',()=>{
 const s=F.create(0,18);s.started=true;s.environment.tutorialDone=true;
 F.World.openLake(s);s.worldTick=7199;F.step(s);F.Shelter.discoverSouth(s);
 s.worldTick=3*Env.SEASON_LEN+940;
 const t={id:'cherry-1',x:1.24,y:-.42},junior={...t,growthAge:2},stored={...t,stored:true};
 a.equal(F.World.regionAt(s,t),'north');
 s.world.trees=[t,junior,stored];
 const watch=kind=>{Object.assign(s.weather,{kind,transition:0});E.rememberWeather(s,F.Trees,F.World)};
 s.previewTime='night';watch('sun');a.ok(!t.coatWeather);delete s.previewTime;
 watch('sun');a.equal(E.exposure(s,t,true).north,true);
 a.equal(E.exposure(s,t,false).north,false);
 a.ok(!junior.coatWeather&&!stored.coatWeather);
 watch('snow');s.worldTick+=300;watch('rain');
 const sky=E.exposure(s,t,true);
 a.equal(E.plan(s,'cherry',[],sky).rates.aurora,6);
 a.equal(E.plan(s,'cherry',[],sky).rates.frost,6);
 a.equal(E.plan(s,'cherry',[],sky).rates.bi,3);
 s.worldTick+=900;a.equal(E.exposure(s,t,true).moon,false);
 a.equal(E.exposure(s,t,true).rain,true);
 t.coatWeather.rain=s.worldTick+1;a.throws(()=>E.validate(s),/날씨/);
});
test('rainbow and meteor are single-use parent records, migration and replay are stable',()=>{
 const s=F.create(0,18),p=s.individuals[0];
 E.watchRainbow(p,'rainbow:10');E.watchMeteor(p,'meteor:12');
 const loaded=F.migrate(F.clone(s)),q=loaded.individuals[0];
 a.deepEqual(E.plan(loaded,'cherry',[q]).direct,{saekdong:20,galaxy:15});
 const kid={id:'child',species:'ridley'};
 E.birth(loaded,kid,q,null,'cherry');
 E.watchRainbow(q,'rainbow:10');E.watchMeteor(q,'meteor:12');
 a.deepEqual(E.plan(loaded,'cherry',[q]).direct,{});
 const adm={adminMade:true,birthEdition:'geum',rainbowReady:true,meteorReady:true};
 a.deepEqual(E.plan(s,'cherry',[adm,{birthEdition:'seol'}]).direct,{});
});
test('real germination uses the linked tree and the recorded partner, then survives reload',()=>{
 const s=F.create(0,18);s.started=true;s.environment.tutorialDone=true;
 F.World.openLake(s);s.worldTick=7199;F.step(s);F.Shelter.discoverSouth(s);s.worldTick=7400;
 F.layout(s,{'cherry-1':{x:1.65,y:1.58}});
 const p=s.individuals[0],q={...F.clone(p),id:'mate',active:false,birthEdition:'geum'};
 s.individuals.push(q);p.birthEdition='seol';s.editions={found:['seol','geum']};
 s.settings.adoptByHand=true;s.deviceId='garden-cross-tests';
 let crossed=0;
 for(let i=0;i<20;i++){
  p.sporeStored=true;p.sporeOrigin={tree:'cherry-1',mate:q.id};
  const child=F.Recruitment.germinate(s,p.id,F.personality,F.event,{Trees:F.Trees,Obj:F.Objects});
  if(child.birthEdition==='whiteGold')crossed++;
 }
 a.ok(crossed>0&&crossed<20);a.ok(E.known(s).includes('whiteGold'));
 F.valid(F.migrate(s));
});
test('a first-generation visitor keeps the coat rolled at the start of the visit',()=>{
 const s=F.create(0,18);s.deviceId='visit-check';
 const pet=F.Recruitment.arrive(s,'bonbon',F.personality,F.event).pet;
 const expected={id:pet.id,species:pet.species};E.welcome(expected,s.deviceId);
 a.deepEqual(pet.coat,expected.coat);
 const after=F.migrate(s).recruitment.visitor.pet;
 a.deepEqual(after.coat,pet.coat);a.deepEqual(after.blades,pet.blades);
});
test('autumn is kept by one tree through storage and winter, not consumed by its neighbour',()=>{
 let s=F.create(0,18);s.started=true;s.environment.tutorialDone=true;
 F.World.openLake(s);s.worldTick=7199;F.step(s);F.Shelter.discoverSouth(s);s.worldTick=7400;
 F.layout(s,{'zelkova-1':{x:1.65,y:1.58},'zelkova-2':{x:2.7,y:1.48}});
 const T=F.Trees,first='zelkova-1',second='zelkova-2';
 const tree=id=>T.active(s).find(t=>t.id===id);
 s.testForestCredits=E.shardPrice*2;
 const buy=(id,k)=>E.buyShard(s,T,F.Credits,id,k);
 a.throws(()=>buy('missing','autumn'),/성목/);
 a.throws(()=>F.transaction(s,q=>E.buyShard(q,T,F.Credits,first,'autumn'),()=>false));
 a.equal(s.testForestCredits,E.shardPrice*2);a.equal(tree(first).seasonMemory,undefined);
 buy(first,'autumn');a.equal(s.testForestCredits,E.shardPrice);
 a.equal(tree(first).seasonMemory,'autumn');
 F.storeObject(s,first);s=F.migrate(F.clone(s));
 a.equal(T.stored(s)[0].seasonMemory,'autumn');
 s.worldTick=11000;
 a.throws(()=>buy(first,'winter'),/성목/);
 a.equal(s.testForestCredits,E.shardPrice);
 s.world.trees=T.restoreDrafts(s,first,{x:1.65,y:1.58});
 s=F.migrate(F.clone(s));const p=s.individuals[0];s.settings.adoptByHand=true;
 const rates=id=>E.plan(s,'zelkova',[p],{},tree(id)).rates;
 a.equal(rates(first).geum,12);a.equal(rates(first).seol,undefined);
 a.equal(rates(second).seol,4);a.equal(rates(second).geum,undefined);
 const sprout=id=>{p.sporeStored=true;p.sporeOrigin={tree:id};
  return F.Recruitment.germinate(s,p.id,F.personality,F.event,{Trees:T,Obj:F.Objects});};
 sprout(second);a.equal(tree(first).seasonMemory,'autumn');
 buy(second,'winter');a.equal(rates(second).seol,8);
 a.equal(s.testForestCredits,0);
 sprout(first);a.equal(tree(first).seasonMemory,undefined);a.equal(rates(first).seol,4);
 a.equal(tree(second).seasonMemory,'winter');F.valid(F.migrate(s));
 tree(second).seasonMemory='made-up';a.throws(()=>E.validate(s),/계절/);
});
test('new gardens roll a single permanent starter and ignore extra wardrobe history',()=>{
 const combos=new Set();
 for(let i=0;i<60;i++){
  const s=F.firstGarden(i),p=s.individuals[0];
  combos.add(p.coat.body+'-'+p.coat.leaf[0]);a.ok(!p.birthEdition&&!p.coat.vari);
  a.deepEqual(F.migrate(s).individuals[0].coat,p.coat);
 }
 a.deepEqual(combos,new Set(['mid-grass','pale-deep','brown-red']));
});
test('rewind during a weather change drops future observations only, even in storage',()=>{
 const t={seasonMemory:'autumn',coatWeather:{rain:100,moon:900,north:930}},stored={...t,stored:true,coatWeather:{snow:700}};
 const s={worldTick:120,world:{trees:[t,stored]},weather:{transition:2}};
 E.rememberWeather(s,F.Trees,F.World);
 a.deepEqual(t.coatWeather,{rain:100});a.deepEqual(stored.coatWeather,{});
 a.equal(t.seasonMemory,'autumn');a.equal(stored.seasonMemory,'autumn');
});
