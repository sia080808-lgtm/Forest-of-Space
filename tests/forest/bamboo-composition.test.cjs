const {test}=require('node:test');
const assert=require('node:assert/strict');
const {createCanvas,loadImage}=require('@napi-rs/canvas');
const web=__dirname+'/../../app/src/main/assets/web/';
const F=globalThis.Forest=require(web+'engine.js');
const art=require(web+'regional-art.js').bamboo;
const band=F.World.BAMBOO_BAND,summer={id:'summer'};

test('the bamboo wash follows both sides of the real trail without a rectangular inset',async t=>{
 const dir=web+'assets/forest/regions/bamboo-grove/sprites/';
 const assets={bambooUnderstory:await loadImage(dir+'north-bamboo-understory.webp')};
 for(const name of ['dense','mixed','light','single']){
  const file='bamboo-'+name+'.webp';
  assets['bambooArt_'+file]=await loadImage(dir+file);
 }
 const leaf=createCanvas(84,29),sc={assets,camera:{},phase:2,
  bambooLeafArt:()=>({ochre:leaf,dry:leaf,green:leaf})};
 let allocations=0;
 const original=globalThis.document;
 globalThis.document={createElement(){allocations++;return createCanvas(1,1)}};
 t.after(()=>{if(original===undefined)delete globalThis.document;else globalThis.document=original});
 const s=F.create(15000,17);
 s.worldTick=340;s.weather.kind='sun';
 const before=JSON.stringify(s),c=createCanvas(710,960).getContext('2d');
 c.translate(-band.x0*200,-band.y0*320);
 c.fillStyle='#e5d4ab';c.fillRect(band.x0*200,band.y0*320,710,960);
 const draw=(view,cal=summer)=>art.ground(sc,c,200,320,s,cal,view);
 draw({x0:0,x1:1,y0:0,y1:1});
 assert.equal(allocations,0,'skip areas outside the grove');
 sc.camera.overview=true;draw(band);
 const built=allocations;
 assert.ok(built>0,'the vertical map shares the same bamboo ink');
 sc.camera.overview=false;
 c.fillStyle='#e5d4ab';c.fillRect(band.x0*200,band.y0*320,710,960);
 draw(band);
 assert.equal(allocations,built,'the play view reuses the vertical map');
 const {data}=c.getImageData(0,0,710,960);
 const tone=(x,y,i=0)=>data[4*(Math.floor((y-band.y0)*320)*710+Math.floor((x-band.x0)*200))+i];
 // Sample the old clearing, both approaches and the outer culms beyond its former edges.
 for(const y of [-2.92,-2.16,-1.31]){
  const x=F.BambooGrove.trailX(y);
  for(const side of [x-1.09,x+1.09]){
   assert.ok(tone(x,y)>tone(side,y)+50,'the winding path stays light at '+y);
   assert.ok(tone(side,y,1)>tone(side,y),'cool green banks at '+y);
  }
 }
 // A bright centre alone can still produce a broad straight strip. Average
 // small swatches near each bend so a single leaf tip cannot satisfy the test.
 function trailLight(y,offset){
  let sum=0;
  for(let j=-4;j<=4;j++){
   const row=y+j*.01,mid=F.BambooGrove.trailX(row)+offset;
   for(let k=-4;k<=4;k++)sum+=tone(mid+k*.01,row);
  }
  return sum/81;
 }
 for(const [y,side] of [[-2.99,-1],[-1.96,1],[-1.55,-1],[-1.29,1]]){
  const light=trailLight(y,0);
  assert.ok(light>150,'the bend remains readable at '+y);
  assert.ok(light-trailLight(y,side*.35)>60,'the near bamboo bank frames the bend at '+y);
 }
 // The previous local card faded from full shade to paper in a straight horizontal stripe.
 for(const y of [-2.76,-1.58]){
  let step=0;
  for(let j=0;j<80;j++){
   const x=1.21+j*.01;
   step+=Math.abs(tone(x,y-.06)-tone(x,y+.06));
  }
  assert.ok(step/80<38,'no abrupt full-width light change at '+y);
 }
 for(const z of [.28,.6,1.6]){
  sc.camera.z=z;
  draw(band,{id:'autumn',prev:'summer',blend:.3});
  art.over(sc,c,200,320,s,summer,band);
 }
 // The shafts and the little flecks of reflected sunlight share one weather gate.
 const clearing=(tick,kind)=>{
  c.fillStyle='#343b34';c.fillRect(band.x0*200,band.y0*320,710,960);
  art.over(sc,c,200,320,{...s,worldTick:tick,weather:{...s.weather,kind}},summer,band);
  return c.getImageData(338,333,80,110).data;
 };
 const wet=clearing(340,'rain'),dry=clearing(340,'sun');
 assert.deepEqual(wet,clearing(850,'sun'),'rain and night retain only the canopy');
 assert.ok(dry.some((v,i)=>i%4===0&&v>wet[i]+20),'light gets through on a clear day');
 // Moving or storing the eaves must never leave a dark mark under the old seat.
 const state=F.clone(s),id=F.BambooGrove.EAVES;
 state.world.bambooBenches=[{id,x:1.18,y:-.94,flip:false}];
 const under=x=>{
  c.fillStyle='#e5d4ab';c.fillRect(band.x0*200,band.y0*320,710,960);
  art.ground(sc,c,200,320,state,summer,band);
  return c.getImageData(Math.round((x-band.x0)*200),Math.round((-.94-band.y0)*320)-3,1,1).data[0];
 };
 const occupied=under(1.18),empty=under(1.78);
 sc.preview={[id]:{x:1.78,y:-.94}};
 const cleared=under(1.18);
 assert.ok(cleared>occupied+14&&under(1.78)<empty-14,'contact shadow follows the preview');
 sc.preview={};state.world.bambooBenches[0].stored=true;
 assert.equal(under(1.18),cleared,'the stored seat leaves no shadow');
 assert.equal(allocations,built,'camera, furniture and season changes reuse the same brushes');
 assert.equal(JSON.stringify(s),before);
 assert.equal(c.globalAlpha,1);
 assert.equal(c.globalCompositeOperation,'source-over');
});
