const {test}=require('node:test');
const a=require('node:assert/strict');
const F=require('../../app/src/main/assets/web/engine');
const Fx=require('../../app/src/main/assets/web/world-effects');
const A=require('../../app/src/main/assets/web/admin');

const earlyForest=()=>{
 const s=F.create(0,20);
 s.weather.wind=40;
 s.weather.wind_dir=.19;
 return s;
};
const landscape=()=>{
 const s=earlyForest();
 for(const id of F.World.ADMIN_AREAS)A.run(F,s,'area',id,true);
 return s;
};
const season=id=>({id,prev:id,blend:1});
const kinds=(frame,region)=>new Set(frame.filter(p=>p.region===region).map(p=>p.kind));

test('spring wind keeps green leaves until cherries bloom, and summer has green leaves',()=>{
 const s=earlyForest();
 a.equal(F.Trees.active(s).some(F.Trees.blossoms),false);
 const state=F.clone(s);
 const spring=Fx.windParticles(s,null,21.5,F.Environment.calendar(s));
 a.ok(spring.length>0&&spring.every(p=>p.region==='moss'&&p.kind==='moss-green'));
 const summer=Fx.windParticles(s,null,21.5,season('summer'));
 a.ok(summer.length>0&&summer.every(p=>p.kind==='moss-green'));
 a.deepEqual(s,state);
 s.worldTick=1750;
 const tree={id:'cherry-1',x:.42,y:.30,growthAge:0};
 s.world.trees=[tree];
 const frame=()=>Fx.windParticles(s,null,21.5,F.Environment.calendar(s));
 a.deepEqual(kinds(frame(),'moss'),new Set(['moss-green']));
 tree.growthAge=F.Trees.MATURE_AGE;
 a.ok(kinds(frame(),'moss').has('petal'));
 tree.stored=true;
 a.deepEqual(kinds(frame(),'moss'),new Set(['moss-green']));
});

test('windblown petals from a blooming cherry wait until the ground thaws and petals can fall',()=>{
 const s=earlyForest();
 s.worldTick=1750;
 s.world.trees=[{id:'cherry-1',x:.42,y:.30,growthAge:F.Trees.MATURE_AGE}];
 const patch=s.patches.find(p=>p.exposure>0);
 patch.snowWater=patch.exposure*12*.54;
 const frame=()=>Fx.windParticles(s,null,21.5,F.Environment.calendar(s));
 a.deepEqual(kinds(frame(),'moss'),new Set(['moss-green']));
 patch.snowWater=0;
 s.environment.cherryThawTick=++s.worldTick;
 s.worldTick+=110;
 a.deepEqual(kinds(frame(),'moss'),new Set(['moss-green']));
 s.worldTick+=170;
 a.ok(kinds(frame(),'moss').has('petal'));
});

test('autumn and winter wind contain the corresponding moss, bamboo and silvergrass motifs',()=>{
 const s=landscape(),autumn=Fx.windParticles(s,null,21.5,season('autumn'));
 a.deepEqual(kinds(autumn,'moss'),new Set(['moss-autumn','moss-dry']));
 a.deepEqual(kinds(autumn,'bamboo'),new Set(['bamboo-ochre','bamboo-green']));
 a.deepEqual(kinds(autumn,'meadow'),new Set(['grass-fluff','grass-dry']));
 const winter=Fx.windParticles(s,null,21.5,season('winter'));
 a.deepEqual(kinds(winter,'bamboo'),new Set(['bamboo-dry']));
 a.deepEqual(kinds(winter,'meadow'),new Set(['grass-winter-fluff','grass-dry']));
 for(const frame of [autumn,winter]){
  const meadow=frame.filter(p=>p.region==='meadow');
  a.ok(meadow.filter(p=>p.kind.endsWith('-fluff')).length>meadow.length*.7);
 }
 const changing=Fx.windParticles(s,null,21.5,{id:'autumn',prev:'summer',blend:.42});
 a.ok(changing.some(p=>p.region==='meadow'&&p.kind==='grass-fluff'&&p.previous.startsWith('grass-')&&p.mix===.42));
 for(const region of ['moss','meadow','bamboo']){
  a.ok(autumn.some(p=>p.region===region&&p.front));
  a.ok(autumn.some(p=>p.region===region&&!p.front));
 }
 s.settings.reducedMotion=true;
 a.deepEqual(Fx.windParticles(s,null,21.5,season('autumn')),[]);
});

test('wind particles are anchored through camera pan and fade by position at both regional edges',()=>{
 const s=landscape();
 const all=Fx.windParticles(s,null,13.2,season('autumn'));
 const [moss,bamboo,meadow]=Fx.windRegions(s);
 for(const p of all){
  const zone=[moss,bamboo,meadow].find(z=>z.id===p.region);
  a.ok(Fx.windWeight(zone,p.x,p.y)>0);
 }
 a.equal(Fx.windWeight(moss,1.9,.12),0,'moss leaf art stops at the lake');
 a.equal(Fx.windWeight(moss,F.World.REGIONS.forest.x1+.01,.12),0);
 a.equal(Fx.windWeight(moss,.72,F.World.BAMBOO_BAND.y1-.02),0);
 const join=F.World.BAMBOO_BAND.y1+.10;
 a.ok(Fx.windWeight(moss,.72,join)>0&&Fx.windWeight(bamboo,.72,join)>0);
 a.ok(Fx.windWeight(bamboo,.72,join-.10)>Fx.windWeight(bamboo,.72,join+.10));
 a.ok(Fx.windWeight(moss,.72,join+.10)>Fx.windWeight(moss,.72,join-.10));
 a.equal(Fx.windWeight(meadow,1.5,2.60),0);
 a.ok(Fx.windWeight(meadow,1.5,2.9)<Fx.windWeight(meadow,1.5,3.35));
 const before=Fx.windParticles(s,{x0:-.08,x1:1.02,y0:-1.0,y1:.40},13.2,season('autumn'));
 const after=Fx.windParticles(s,{x0:-.08,x1:1.02,y0:-1.3,y1:.10},13.2,season('autumn'));
 const shared=after.filter(p=>before.some(q=>q.index===p.index));
 a.ok(shared.some(p=>p.region==='moss')&&shared.some(p=>p.region==='bamboo'));
 for(const p of shared)a.deepEqual(p,before.find(q=>q.index===p.index));
});

test('a westward gust crosses the heading seam without a jump in the existing tumble',()=>{
 const s=landscape(),cal=season('autumn');
 const above=Fx.windParticles(s,null,23.6,cal,{headingX:-1,headingY:.001});
 const below=Fx.windParticles(s,null,23.6,cal,{headingX:-1,headingY:-.001});
 const compare=above.filter(p=>p.region!=='moss'&&below.some(q=>q.index===p.index));
 a.ok(compare.length>20);
 for(const p of compare){
  const q=below.find(q=>q.index===p.index);
  a.ok(Math.cos(q.angle-p.angle)>.9999);
  a.ok(Math.abs(q.y-p.y)<.003);
 }
});

test('wind carries and turns each region’s particles at the old screen-crossing pace',()=>{
 const s=landscape(),cal=season('autumn'),time=13.2,interval=.35;
 const first=Fx.windParticles(s,null,time,cal,{headingX:1,headingY:0});
 const next=new Map(Fx.windParticles(s,null,time+interval,cal,{headingX:1,headingY:0}).map(p=>[p.index,p]));
 for(const region of ['moss','bamboo','meadow']){
  const tracks=first.filter(p=>p.region===region&&p.opacity>.15&&next.get(p.index)?.opacity>.15)
   .map(p=>({dx:(next.get(p.index).x-p.x)*360/interval,turn:next.get(p.index).angle-p.angle}));
  a.ok(tracks.length>=4);
  const speeds=tracks.map(q=>q.dx).sort((a,b)=>a-b);
  const median=speeds[Math.floor(speeds.length/2)];
  a.ok(median>75&&median<150,region);
  a.ok(tracks.some(q=>q.turn>.25)&&tracks.some(q=>q.turn<-.25),region);
 }
});

test('cherries flowering outside the moss wind field do not fill it with petals',()=>{
 const s=landscape();
 s.worldTick=1750;
 s.world.trees=[{id:'cherry-1',x:.6,y:1.9,growthAge:F.Trees.MATURE_AGE}];
 const frame=()=>Fx.windParticles(s,null,21.5,F.Environment.calendar(s));
 a.ok(F.Trees.active(s).some(F.Trees.blossoms));
 a.deepEqual(kinds(frame(),'moss'),new Set(['moss-green']));
 s.world.trees[0].y=.47;
 a.ok(kinds(frame(),'moss').has('petal'));
});
