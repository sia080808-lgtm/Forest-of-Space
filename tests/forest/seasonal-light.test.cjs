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

test('garden light feathers before the lake and south even with a relocated moss patch',async()=>{
 const {loadImage}=require('@napi-rs/canvas');
 const sc=scene(),s=garden(),cal=F.Environment.calendar(s);
 sc.assets.zelkovaSeasons=await loadImage(web+'assets/forest/seasons/zelkova-seasons-aligned.webp');
 sc.assets.fern2=await loadImage(web+'assets/forest/ferns/fern-2.png');
 const moss=s.patches.find(p=>p.id==='moss');
 const {x1,y1}=F.World.REGIONS.forest;
 const east=x1*sc.w,south=y1*sc.h;
 const boundary={x0:0,y0:0,x1:x1+.25,y1:y1+.25};
 for(const [x,y] of [[x1-.1,.58],[.42,y1-.04]]){
  Object.assign(moss,{x,y});
  const c=E.canvas(east+90,south+144).getContext('2d');
  L.ground(sc,c,sc.w,sc.h,s,cal,boundary,[]);
  function peak(x,y,w,h){
   const data=c.getImageData(x,y,w,h).data;
   let highest=0;
   for(let i=3;i<data.length;i+=4)highest=Math.max(highest,data[i]);
   return highest;
  }
  assert(peak(east-110,0,50,south)>50,'summer still shades the garden');
  assert(peak(east-10,0,10,south)<16,'the last strip fades before the border');
  assert.equal(peak(east-1,0,91,south),0);
  assert.equal(peak(0,south-1,east,145),0);
 }
});

test('garden shade changes continuously across the old 0.58 zoom cutoff',()=>{
 const sc=scene(),s=garden(),cal=F.Environment.calendar(s);
 function sample(z){
  sc.camera.z=z;
  const c=E.canvas(360,576).getContext('2d');
  L.ground(sc,c,sc.w,sc.h,s,cal,view,[]);
  assert.equal(c.globalAlpha,1);
  return c.getImageData(0,0,360,576).data;
 }
 for(const lite of [false,true]){
  sc.regionalLite=lite;
  const a=sample(.579),b=sample(.581);
  let peak=0,delta=0;
  for(let i=3;i<a.length;i+=4){
   peak=Math.max(peak,a[i]);
   delta=Math.max(delta,Math.abs(a[i]-b[i]));
  }
  assert(peak>40,'the wash is already present below the old cutoff');
  assert(delta<=4,'the two samples must differ by at most four alpha levels');
 }
});

test('friend rim follows the light and cannot spill onto the paper or tint the interior',()=>{
 const c=E.canvas(120,120).getContext('2d');
 const rgb=x=>Array.from(c.getImageData(x,40,1,1).data);
 for(const cast of [1,-1]){
  c.fillStyle='#334437';c.fillRect(20,10,80,86);
  const body=rgb(50);
  L.rim(c,120,120,{cast,elevation:.1,direct:1,warmth:.8,night:0,clear:1});
  assert.equal(rgb(19)[3],0);
  assert.equal(rgb(100)[3],0);
  assert.deepEqual(rgb(50),body);
  assert.deepEqual(rgb(cast>0?99:20),body);
  assert(rgb(cast>0?20:99)[0]>body[0]+35);
 }
});

test('moonlight lifts a real leaf edge without adding pixels around the friend',()=>{
 const night={cast:0,elevation:0,direct:0,warmth:0,night:1,clear:1};
 for(const lite of [false,true]){
  const g=E.canvas(120,120).getContext('2d');
  const pixel=x=>Array.from(g.getImageData(x,63,1,1).data);
  g.fillStyle='#4a5328';g.fillRect(22,29,71,62);
  g.clearRect(47,31,7,35);
  const before=pixel(37);
  L.rim(g,120,120,night,lite);
  assert.equal(pixel(21)[3],0);
  assert.equal(pixel(53)[3],0,'the gap between the leaves stays open');
  assert.equal(pixel(93)[3],0);
  assert(pixel(22)[2]>pixel(37)[2]+35);
  assert(pixel(54)[2]>pixel(70)[2]+35);
  if(lite)assert.deepEqual(pixel(37),before);
  else assert(pixel(37)[1]>before[1]);
  assert.equal(g.globalAlpha,1);
  assert.equal(g.globalCompositeOperation,'source-over');
 }
 const c=E.canvas(120,120).getContext('2d');
 const at=(x,y)=>c.getImageData(x,y,1,1).data[3];
 L.foot(c,{...night,clear:0},60,85,48);
 assert.equal(at(60,85),0,'cloud cover hides the moon');
 L.foot(c,night,60,85,48);
 assert(at(60,85)>40);
 assert.equal(at(60,70),0,'no halo around the face');
});

test('lite reserves the friend silhouette pass for close views on clear nights',()=>{
 const sc=scene(),night=garden(1,'night'),noon=garden(1,'noon');
 sc.state=()=>night;sc.regionalLite=true;
 assert.equal(L.backlight(sc),undefined);
 sc.camera.z=1.6;
 assert.equal(L.backlight(sc),F.Environment.solar(night));
 sc.camera.overview=true;
 assert.equal(L.backlight(sc),undefined);
 sc.camera.overview=false;sc.state=()=>noon;
 assert.equal(L.backlight(sc),undefined);
});

test('tree shadows connect to the painted roots across species, growth stages and facing',async()=>{
 const {loadImage}=require('@napi-rs/canvas'),vm=require('node:vm');
 const Scene=vm.runInNewContext(fs.readFileSync(web+'scene.js','utf8')+'\nForestScene',{
  Forest:F,ForestSeasonalLight:L,ForestSeasonArt,ForestSurfaces,
  document:{createElement:()=>E.canvas(1,1)}
 });
 const sc=Object.assign(Object.create(Scene.prototype),scene());
 const w=360,h=576;
 // Measure the root flares in the shipped sprite cells, independently of the renderer.
 for(const [type,rootU,rootV] of [['zelkova',.53,.95],['cherry',.445,.954],['willow',.155,.953]]){
  sc.assets[type+'Seasons']=await loadImage(web+'assets/forest/seasons/'+type+'-seasons-aligned.webp');
  for(const face of [1,-1])for(const time of ['morning','noon','dusk','night']){
   const s=garden(0,time),cal=F.Environment.calendar(s),before=JSON.stringify(s);
   for(const growthAge of [0,1600,3800]){
    const t={id:type+'-1',x:.50,y:.73,flip:face<0,growthAge};
    const {width,height,anchor}=F.Trees.visual(t);
    const paintedU=growthAge===3800?rootU:type==='willow'&&growthAge===1600?.193:anchor;
    const rootX=(t.x+(paintedU-anchor)*face*width)*w;
    const rootY=(t.y+((growthAge===3800?rootV:.956)-1)*height)*h;
    const c=E.canvas(w,h).getContext('2d');
    sc.drawTreeGround(c,s,[t],w,h,cal,view);
    const r=Math.max(2,Math.round(height*h*.023));
    const rows=c.getImageData(Math.floor(rootX)-3,Math.floor(rootY),7,r).data;
    const minimum=time==='night'?14:growthAge===0?22:31;
    for(let y=0;y<r;y++){
     const sample=rows.slice(y*28,(y+1)*28);
     assert(sample.some((v,i)=>i%4===3&&v>=minimum),type+'/'+growthAge+'/'+time+'/'+face+' row '+y);
    }
    if(type==='zelkova'&&growthAge===3800&&time==='night'){
     // No projected sunlight. Both outward roots still cast contact ink
     // at the positions measured in the spring cell, also after a flip.
     for(const [u,v] of [[.386,.952],[.672,.94]]){
      const px=(t.x+(u-anchor)*face*width)*w;
      const py=(t.y+(v-1+.009)*height)*h;
      const fork=c.getImageData(Math.floor(px)-2,Math.floor(py)-2,5,5).data;
      assert(fork.some((alpha,i)=>i%4===3&&alpha>=12),'unshaded root fork '+u+'/'+face);
     }
    }
    assert.equal(c.globalAlpha,1);
   }
   assert.equal(JSON.stringify(s),before);
  }
 }
});
