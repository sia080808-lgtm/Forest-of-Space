const test=require('node:test');
const assert=require('node:assert/strict');
const F=require('../../app/src/main/assets/web/engine.js');
const V=require('../../app/src/main/assets/web/visit-sites.js');

function guest(species){
 const s=F.create(1);
 s.started=true;
 if(species==='maria')F.World.openLake(s);
 const v=F.Recruitment.arrive(s,species,F.personality,F.event);
 v.journey.sites={};
 return {s,v};
}
const options=(s,v,task)=>V.options(s,v,task,F);
function arrive(v,task,option){
 Object.assign(v.pet,option.point);
 v.journey.sites[task]=option.site;
}
function assertLand(s,point){
 assert.ok(F.World.inside(s,point));
 assert.equal(F.World.inWater(s,point),false);
 assert.ok(F.Space.walkable(s,point));
}

test('base garden has a physically reachable chain for all eight visitors without mutating the world',()=>{
 const steps={
  ridley:['entry','restSafe'],bonbon:['moss','leafNook','rest'],neolbi:['sun','shade'],
  bosong:['dry','water'],superbum:['spring','sky'],maria:['shoreFirst','shoreSecond'],
  dico:['leafNook','repairSpot'],madi:['shelter','restCalm']
 };
 for(const [species,tasks] of Object.entries(steps)){
  const {s,v}=guest(species);
  for(const task of tasks){
   const snapshot=JSON.stringify(s);
   const found=options(s,v,task);
   assert.ok(found.length,species+':'+task);
   assert.equal(JSON.stringify(s),snapshot);
   assert.equal(new Set(found.map(q=>q.id)).size,found.length);
   for(const option of found){
    assertLand(s,option.point);
    assert.ok(F.Space.route(s,v.pet,option.point));
   }
   arrive(v,task,found[0]);
   if(task==='shoreFirst')v.journey.firstShore=found[0].point;
  }
 }
});

test('Ellisii checks the reachable crevice paired with the moss, including the real water boundary',()=>{
 const {s,v}=guest('bonbon');
 const moss=options(s,v,'moss')[0],crevice=F.Objects.patch(s,'crevice');
 assert.equal(moss.site,'moss');
 arrive(v,'moss',moss);
 assert.equal(options(s,v,'leafNook')[0].site,'crevice');
 crevice.W=5;
 assert.equal(options(s,v,'leafNook').length,0);
 assert.equal(options(s,v,'moss').length,0);
 crevice.W=4.999;
 assert.equal(options(s,v,'leafNook')[0].site,'crevice');
});

test('Elephan uses the actual fitting leaf shade and avoids fully reserved shade',()=>{
 const {s,v}=guest('neolbi');
 const sun=options(s,v,'sun')[0];
 arrive(v,'sun',sun);
 const shade=options(s,v,'shade')[0];
 assert.equal(shade.site,'shade');
 assert.ok(F.Objects.fits(s,v.pet,shade.site,shade.point,'rest'));
 assert.ok(F.Social.shadeFactor(s,shade.point)-F.Social.shadeFactor(s,sun.point)>=.15);
 s.individuals[0].objectTask={object:'shade',...shade.point};
 for(let i=1;i<=8;i++){
  s.individuals.push({...s.individuals[0],id:'testing-shade-'+i});
 }
 assert.equal(options(s,v,'shade').length,0);
});

test('Veitchii uses a real wet spare spring and Superbum observes reachable open sky on a dry day',()=>{
 const {s,v}=guest('bosong');
 F.layout(s,{'spring-2':{x:.98,y:.55}});
 s.spring.water=0;
 F.Objects.patch(s,'rock').W=2;
 assert.equal(options(s,v,'water').length,0);
 const extra=F.Objects.patch(s,'spring-2');
 extra.water=3;
 assert.ok(options(s,v,'dry').length);
 assert.deepEqual(options(s,v,'water').map(q=>q.site),['spring-2']);

 const other=guest('superbum');
 const spring=options(other.s,other.v,'spring')[0];
 arrive(other.v,'spring',spring);
 assert.equal(F.Environment.precipitation(other.s,'rain'),0);
 for(const {point} of options(other.s,other.v,'sky')){
  assert.ok(!F.Shelter.cover(other.s,point));
  assert.ok(F.Social.shadeFactor(other.s,point)<.2);
 }
 assert.ok(options(other.s,other.v,'sky').length);
});

test('Maria uses two distinct banks with a deterministic nearby alternative, and never crosses to the first bank',()=>{
 const {s,v}=guest('maria');
 const a=options(s,v,'shoreFirst')[0];
 assert.equal(a.id,'shore-a');
 assert.deepEqual(a.point,{x:1.4747,y:.3846});
 arrive(v,'shoreFirst',a);
 v.journey.firstShore=a.point;
 const b=options(s,v,'shoreSecond')[0];
 assert.equal(b.id,'shore-b');
 assert.deepEqual(b.point,{x:1.6718,y:.2006});
 Object.assign(s.individuals[0],b.point);
 const alternate=options(s,v,'shoreSecond')[0];
 assert.ok(alternate);
 assert.equal(alternate.id,'shore-b');
 assert.notDeepEqual(alternate.point,b.point);
 assert.ok(Math.hypot(alternate.point.x-b.point.x,alternate.point.y-b.point.y)<=.10);
 assert.ok(Math.hypot(alternate.point.x-a.point.x,alternate.point.y-a.point.y)>=.15);
 assert.equal(F.World.regionAt(s,alternate.point),'lakeshore');
 assertLand(s,alternate.point);
 assert.deepEqual(options(s,v,'shoreSecond')[0],alternate);

 const blocked={
  ...F,Space:{...F.Space,walkable:(state,p,...args)=>
   Math.hypot(p.x-b.point.x,p.y-b.point.y)>.10&&F.Space.walkable(state,p,...args)}
 };
 assert.equal(V.options(s,v,'shoreSecond',blocked).length,0);
 s.weather.wind=30;
 assert.equal(options(s,v,'shoreSecond').length,0);
 s.weather.wind=15;s.weather.kind='rain';s.weather.intensity=100;s.weather.transition=0;
 assert.equal(options(s,v,'shoreSecond').length,0);
});

test('copies of a map object have distinguishable labels using their actual copy number',()=>{
 const {s,v}=guest('dico');
 F.layout(s,{'crevice-2':{x:.98,y:.55}});
 const optionsById=new Map(options(s,v,'leafNook').map(choice=>[choice.id,choice.label]));
 assert.equal(optionsById.get('crevice'),'바위틈');
 assert.equal(optionsById.get('crevice-2'),'바위틈 2');
});

test('an ongoing Ellisii visit tolerates a minor edit while natural habitat keeps its radius',()=>{
 const {s,v}=guest('bonbon');
 const moss=F.Objects.patch(s,'moss'),x=moss.x+.044;
 F.layout(s,{moss:{x,y:moss.y}});
 assert.equal(F.Recruitment.conditions(s,'bonbon',F.Space,F.Social).habitat,false);
 const place=options(s,v,'moss')[0];
 assert.equal(place.site,'moss');
 assert.ok(Math.abs(place.point.x-x)<.001);
 arrive(v,'moss',place);
 assert.equal(options(s,v,'leafNook')[0].site,'crevice');
});
