const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),web=__dirname+'/../../app/src/main/assets/web/';
const L=require(web+'seasonal-light.js');
const F=globalThis.Forest=require(web+'engine.js');
const E=globalThis.ForestEffects=require(web+'world-effects.js');
globalThis.ForestTreeWind=require(web+'tree-wind.js');
globalThis.ForestSurfaces=require(web+'surfaces.js');
globalThis.ForestSeasonArt=require(web+'season-art.js');
const admin=require(web+'admin.js');
function garden(index=1,timeKey='noon'){
 const s=admin.seasonPreview(F,F.create(0,138),index,3,{timeKey}).state;
 s.weather.wind=30;
 return s;
}
const view={x0:0,y0:0,x1:1,y1:1};
const point={id:'cherry-1',x:.23,y:.45};
function scene(){
 const tile=E.canvas(128,128),ctx=tile.getContext('2d');
 ctx.fillStyle='green';ctx.fillRect(0,0,128,128);
 return {w:360,h:576,phase:0,camera:{scale:1,z:1,screen:p=>({x:360*p.x,y:576*p.y})},
  assets:{cherrySeasons:tile,zelkovaSeasons:tile}};
}
function render(sc,s,phase,window=view){
 const canvas=E.canvas(360,576),c=canvas.getContext('2d'),cal=F.Environment.calendar(s);
 sc.phase=phase;
 L.ground(sc,c,360,576,s,cal,window,[point]);
 L.entrance(sc,c,s.shelters.facilities[0]);
 L.reflection(sc,c,s,s.spring.x*360+4,s.spring.y*576+5);
 L.air(sc,c,360,576,s,cal,window);
 L.over(sc,c);
 assert.equal(c.globalAlpha,1);
 return Buffer.from(c.getImageData(0,0,360,576).data);
}

test('seasonal light is hooked into the world, independent of weather grading',()=>{
 assert.match(fs.readFileSync(web+'index.html','utf8'),/seasonal-light\.js[\s\S]*src="scene\.js"/);
 const scene=fs.readFileSync(web+'scene.js','utf8');
 for(const key of ['ground','air','entrance','backlight','over'])assert(scene.includes('ForestSeasonalLight?.'+key+'('));
 assert(scene.includes('light?.surfaceState(this,s)'));
 assert(scene.includes('light?.reflection(this,c,s'));
});

test('summer has dense shade, low autumn sun casts longer shadows, cloud and storm soften light',()=>{
 const profile=s=>L.profile(s,F.Environment.calendar(s),1);
 const summer=garden(),autumn=garden(2);
 assert(profile(summer).shade>profile(garden(0)).shade);
 assert(profile(garden(2,'dusk')).length>profile(autumn).length);
 assert(profile(garden(0,'morning')).cast>0);
 assert(profile(garden(3,'night')).night>.8);
 const clear=profile(summer).sun;
 summer.weather.kind='cloud';assert(profile(summer).sun<clear);
 summer.environment.storm={};assert.equal(profile(summer).sun,0);
 const p=L.profile(autumn,{id:'autumn',prev:'summer',blend:.4},0);
 assert.equal(p.autumn,.4);assert.equal(p.summer,.6);
});

test('garden shadows move in wind, then hold still without changing the save',()=>{
 const sc=scene(),s=garden(),before=JSON.stringify(s);
 const a=render(sc,s,.22),b=render(sc,s,1.4);
 assert(!a.equals(b));
 assert.equal(JSON.stringify(s),before);
 s.settings.reducedMotion=true;
 assert(render(sc,s,.22).equals(render(sc,s,1.4)));
});

test('leaving the garden clears all passes and overview does no additional painting',()=>{
 const sc=scene(),s=garden(3,'night');
 assert(render(sc,s,0).some(x=>x!==0));
 assert(!render(sc,s,0,{x0:1.4,y0:0,x1:2.4,y1:1}).some(x=>x!==0));
 sc.camera.overview=true;
 assert(!render(sc,s,0).some(x=>x!==0));
});

test('frozen water holds still and reflections never leave a depleted basin',()=>{
 const sc=scene(),s=garden(3,'night');
 render(sc,s,0);
 assert.equal(L.surfaceState(sc,s).settings.reducedMotion,true);
 assert(!s.settings.reducedMotion);
 const summer=garden();render(sc,summer,0);
 assert.equal(L.surfaceState(sc,summer),summer);
 const canvas=E.canvas(96,64),c=canvas.getContext('2d');
 const pixels=()=>c.getImageData(0,0,96,64).data;
 summer.spring.water=0;L.reflection(sc,c,summer,48,32);
 assert(!pixels().some(x=>x!==0));
 summer.spring.water=8;L.reflection(sc,c,summer,48,32);
 assert(pixels().some(x=>x!==0));
 c.globalCompositeOperation='destination-out';c.fillStyle='#fff';
 globalThis.ForestSurfaces.basin(c,48,32,8/(summer.spring.capacity||60));c.fill();
 // Only partially-covered pixels along the original anti-aliased edge can remain.
 assert(Math.max(...pixels().filter((_,i)=>i%4===3))<64);
});

test('a low, long shadow stays on the forest side when the camera crosses the lake',()=>{
 const sc=scene(),s=garden(0,'morning'),cal=F.Environment.calendar(s);
 const canvas=E.canvas(260,444),c=canvas.getContext('2d');
 const boundary=F.World.REGIONS.forest.x1*360;
 c.translate(130-boundary,0);
 L.ground(sc,c,360,576,s,cal,{x0:.91,x1:1.61,y0:0,y1:.80},[{id:'zelkova-1',x:1.19,y:.25}]);
 assert(c.getImageData(0,0,120,444).data.some(x=>x!==0));
 assert(!c.getImageData(132,0,128,444).data.some(x=>x!==0));
});
