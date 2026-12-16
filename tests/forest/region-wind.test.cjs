const {test}=require('node:test');
const a=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const vm=require('node:vm');
const F=require('../../app/src/main/assets/web/engine');
const Fx=require('../../app/src/main/assets/web/world-effects');
const A=require('../../app/src/main/assets/web/admin');

const sceneSource=readFileSync(require.resolve('../../app/src/main/assets/web/scene.js'),'utf8');
const season=id=>({id,prev:id,blend:1});
const sample={i:0,x:120,y:230,variant:.3,size:.5,angle:.8,squash:.6};
function fixture(){
 const s=F.create(0,20);
 for(const id of F.World.ADMIN_AREAS)A.run(F,s,'area',id,true);
 s.weather.wind=64;
 const painted=[];
 let world={x:.65,y:.36},particles=[sample];
 const context={
  Forest:F,ForestEffects:{...Fx,classicGustFrame:()=>particles},ForestEnvironment:F.Environment,
  ForestRegionWindArt:{paint(_ctx,_assets,kind,x,y,size,angle,squash,opacity){
   painted.push({kind,x,y,size,angle,squash,opacity});
  }}
 };
 const draw=vm.runInNewContext(sceneSource+'\nForestScene.prototype.classicWind;',context);
 const renderer={vw:440,phase:2,camera:{world:()=>world,visibleHeight:690},assets:{}};
 for(const kind of ['cherry-1','cherry-2','maple-1','ginkgo-1','maple-2','ginkgo-2'])
  renderer.assets['prop_'+kind]={kind,width:100,height:100};
 const c={
  globalAlpha:1,save(){},restore(){this.globalAlpha=1;},setTransform(){},
  translate(){},rotate(){},scale(){},drawImage(im){painted.push({kind:im.kind,opacity:this.globalAlpha});}
 };
 return {
  s,position(x,y){world={x,y};},particles(values){particles=values;},
  atlas(){renderer.assets.terrain={kind:'atlas'};},
  paint(cal){painted.length=0;draw.call(renderer,c,{},360,576,s,cal);return [...painted];}
 };
}

test('classic gust keeps the early screen-space travel and rotation',()=>{
 const first=Fx.classicGustFrame(440,690,2,.5,64);
 const second=Fx.classicGustFrame(440,690,2.1,.5,64);
 a.ok(first.length>0&&first.length<=22);
 a.deepEqual(Fx.classicGustFrame(440,690,2,.5,64),first);
 for(const p of first){
  a.ok(p.x>=-30&&p.x<470&&p.y>=-30&&p.y<720);
  a.ok(p.squash>=.3&&p.squash<=1);
 }
 const retained=first.filter(p=>second.some(q=>q.i===p.i&&q.variant===p.variant));
 a.ok(retained.some(p=>second.find(q=>q.i===p.i).angle>p.angle));
 a.ok(retained.some(p=>second.find(q=>q.i===p.i).angle<p.angle));
 a.deepEqual(Fx.classicGustFrame(440,690,2,0,25),[]);
});

test('bamboo and moss overlap at the northern transition and reduced motion stops the gust',()=>{
 const f=fixture(),autumn=season('autumn');
 a.ok(f.paint(autumn).every(p=>/maple|ginkgo/.test(p.kind)));
 a.equal(f.paint(autumn).length,1);
 f.position(.65,(F.World.BAMBOO_BAND.y1+F.World.REGIONS.forest.y0)/2);
 const edge=f.paint(autumn);
 a.equal(edge.length,2);
 a.ok(edge.some(p=>/maple|ginkgo/.test(p.kind)&&p.opacity<.9));
 a.ok(edge.some(p=>p.kind==='bamboo-ochre'&&p.opacity<.9));
 f.position(.65,F.World.BAMBOO_BAND.y1-.4);
 a.deepEqual(f.paint(autumn).map(p=>p.kind),['bamboo-ochre']);
 f.s.settings.reducedMotion=true;
 a.deepEqual(f.paint(autumn),[]);
});

test('fall and winter meadow gusts draw loose silk and two sizes of clump on the same path',()=>{
 const f=fixture();
 f.position(1.5,4);
 f.particles([.3,.7,.95].map(variant=>({...sample,variant})));
 for(const [id,prefix] of [['autumn','grass-'],['winter','grass-winter-']]){
  const drawn=f.paint(season(id));
  a.deepEqual(drawn.map(p=>p.kind),[prefix+'silk',prefix+'fluff',prefix+'fluff']);
  a.deepEqual(drawn.map(p=>p.size),[11,11,15.5]);
  for(const p of drawn)a.deepEqual([p.x,p.y,p.angle],[sample.x,sample.y,sample.angle]);
 }
 a.deepEqual(f.paint(season('summer')).map(p=>p.kind),['grass-green-fiber','grass-green','grass-green']);
});

test('moss windblown petals require a mature, local blooming cherry and thawed ground',()=>{
 const f=fixture(),s=f.s;
 s.worldTick=1750;
 const tree={id:'cherry-1',x:.42,y:.30,growthAge:0};
 s.world.trees=[tree];
 const paint=()=>f.paint(F.Environment.calendar(s));
 a.ok(paint().every(p=>p.kind==='moss-green'));
 tree.growthAge=F.Trees.MATURE_AGE;
 a.ok(paint().length>0&&paint().every(p=>p.kind.startsWith('cherry-')));
 tree.y=1.9;
 a.ok(paint().every(p=>p.kind==='moss-green'));
 tree.y=.30;
 const patch=s.patches.find(p=>p.exposure>0);
 patch.snowWater=patch.exposure*12*.54;
 ++s.worldTick;
 a.ok(paint().every(p=>p.kind==='moss-green'));
 patch.snowWater=0;
 s.environment.cherryThawTick=++s.worldTick;
 s.worldTick+=110;
 a.ok(paint().every(p=>p.kind==='moss-green'));
 s.worldTick+=170;
 a.ok(paint().length>0&&paint().every(p=>p.kind.startsWith('cherry-')));
});

test('autumn gust stays visible through the lakeshore boundary and over open water',()=>{
 const f=fixture(),cal=season('autumn'),{cx,cy}=F.World.LAKE;
 const forest=f.paint(cal);
 a.equal(forest.length,1);
 for(const x of [1.24,1.25,1.26,cx]){
  f.position(x,cy);
  a.deepEqual(f.paint(cal),forest);
 }
 f.s.world.regions=f.s.world.regions.filter(id=>id!=='lakeshore');
 a.deepEqual(f.paint(cal),[]);
});

test('summer and winter forest leaves use the classic gust instead of atlas-only motion',()=>{
 const f=fixture(),{cx,cy}=F.World.LAKE;
 f.atlas();
 f.position(cx,cy);
 for(const [id,kind] of [['summer','moss-green'],['winter','moss-dry'],['spring','moss-green']]){
  const [leaf,...other]=f.paint(season(id));
  a.equal(leaf.kind,kind);
  a.deepEqual([leaf.x,leaf.y,leaf.angle,leaf.squash],[sample.x,sample.y,sample.angle,sample.squash]);
  a.equal(other.length,0);
 }
 const blend=f.paint({id:'winter',prev:'autumn',blend:.5});
 a.ok(blend.some(p=>p.kind==='moss-dry')&&blend.some(p=>/maple|ginkgo/.test(p.kind)));
 f.s.settings.reducedMotion=true;
 a.deepEqual(f.paint(season('summer')),[]);
});

test('summer grass silhouettes stay in the meadow and bamboo stays in the grove',()=>{
 const f=fixture(),cal=season('summer');
 f.position(1.5,F.World.BAMBOO_BAND.y1-.4);
 a.deepEqual(f.paint(cal).map(p=>p.kind),['bamboo-green']);
 f.position(1.5,F.World.SOUTH_STREAM.end);
 const overlap=f.paint(cal);
 a.deepEqual(overlap.map(p=>p.kind),['moss-green','grass-green-fiber']);
 for(const art of overlap)a.deepEqual([art.x,art.y,art.angle],[sample.x,sample.y,sample.angle]);
 f.position(1.5,4);
 a.deepEqual(f.paint(cal).map(p=>p.kind),['grass-green-fiber']);
});

test('classic moss wind continues across the southern approach and actual creek water',()=>{
 const f=fixture(),cal=season('autumn');
 const full=f.paint(cal);
 a.equal(full.length,1);
 const inCreek={x:1.65,y:2.44};
 a.ok(F.World.inStream(f.s,inCreek));
 for(const point of [{x:1.65,y:1.50},inCreek]){
  f.position(point.x,point.y);
  a.deepEqual(f.paint(cal),full);
 }
 f.atlas();
 a.deepEqual(f.paint(season('summer')).map(p=>p.kind),['moss-green']);
 A.run(F,f.s,'area','meadow',false);
 a.deepEqual(f.paint(cal).filter(p=>p.kind!=='atlas'),full);
 f.position(inCreek.x,F.World.SOUTH_STREAM.end+.12);
 a.deepEqual(f.paint(cal),[]);
});

test('the same gust crossfades continuously between forest leaves and silvergrass',()=>{
 const f=fixture(),cal=season('autumn'),x=1.60;
 const band=Fx.windRegions(f.s).find(z=>z.id==='meadow');
 let previous=0;
 for(const fraction of [.15,.35,.55,.75]){
  f.position(x,band.y0+band.north*fraction);
  const [moss,grass]=f.paint(cal);
  a.ok(/maple|ginkgo/.test(moss.kind));
  a.equal(grass.kind,'grass-silk');
  a.deepEqual([grass.x,grass.y,grass.angle],[sample.x,sample.y,sample.angle]);
  a.ok(grass.opacity>previous);
  a.ok(Math.abs(moss.opacity/.9+grass.opacity/1.08-1)<1e-10);
  previous=grass.opacity;
 }
 f.position(x,band.y0+band.north+.22);
 a.deepEqual(f.paint(cal).map(p=>p.kind),['grass-silk']);
});
