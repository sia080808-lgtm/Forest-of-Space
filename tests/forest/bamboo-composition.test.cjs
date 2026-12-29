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
 // One untransformed terrain wash, plus the actual seats. The small
 // projected leaf shadows rotate around fixed canopy openings.
 const blits=[],angles=[],stack=[];
 const probe={globalAlpha:1,rotated:false,
  save(){stack.push([this.globalAlpha,this.rotated])},restore(){[this.globalAlpha,this.rotated]=stack.pop()},
  translate(){},rotate(angle){angles.push(angle);this.rotated=true},
  drawImage(im,...args){if(!this.rotated)blits.push(args)}};
 const bare=F.clone(s);
 bare.world.bambooBenches=[];
 art.ground(sc,probe,200,320,bare,summer,band);
 assert.equal(blits.length,1);
 assert.ok(angles.length>1);
 const [left,top,w,h]=blits[0];
 assert.ok(Math.abs(left-band.x0*200)<.01&&Math.abs(top-band.y0*320)<.01);
 assert.ok(Math.abs(w-710)<.01&&Math.abs(h-960)<.01);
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
 const dawn=clearing(1199,'sun'),rise=clearing(0,'sun');
 assert.ok(dawn.every((v,i)=>Math.abs(v-rise[i])<10),'no flash when the dawn clock wraps');
 const projections=(tick,pass)=>{
  angles.length=0;
  art[pass](sc,probe,200,320,{...bare,worldTick:tick,settings:{reducedMotion:true}},summer,band);
  return [...angles];
 };
 const am=projections(90,'ground'),pm=projections(570,'ground');
 assert.deepEqual(am,projections(90,'over'),'light and shade share the same projections');
 assert.ok(am.length>0&&pm.length===am.length&&am.every((angle,i)=>Math.cos(angle)>.5&&Math.cos(pm[i])<-.5));
 assert.deepEqual(projections(750,'ground'),[],'no projected sun shadows during the night');
 // Undo the shadow rotation and make sure each brush starts at a live root.
 const roots=state=>{
  const points=[];
  let anchor,angle;
  const brush={globalAlpha:1,save(){},restore(){this.globalAlpha=1;angle=undefined},
   translate(x,y){anchor=[x,y]},rotate(a){angle=a},
   drawImage(tile,left){
    if(angle===undefined)return;
    points.push({x:(anchor[0]+left*Math.cos(angle))/200,y:(anchor[1]+left*Math.sin(angle))/320});
   }};
  art.ground(sc,brush,200,320,state,summer,band);
  return points;
 };
 const sunny={...bare,worldTick:90},stems=F.BambooGrove.stems(sunny);
 const same=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y)<1e-6;
 const projected=roots(sunny);
 assert.ok(projected.length>6&&projected.every(p=>stems.some(q=>same(p,q))),'shadows attach to stems');
 const held=stems.find(q=>same(projected[0],q));
 sunny.world.bambooRegrowth={[held.id]:{dormant:true}};
 sunny.layoutRevision=(sunny.layoutRevision??0)+1;
 assert.equal(roots(sunny).some(p=>same(p,held)),false,'a covered stem no longer casts a shadow');
 // Moving or storing the eaves must never leave a dark mark under the old seat.
 const state=F.clone(s),id=F.BambooGrove.EAVES;
 // 1.3.243부터 북쪽 숲길과 대숲은 따로 열린다. 닫힌 지역에 놓인 처마는 그려지지 않으므로 대숲을 연다.
 require(web+'admin').run(F,state,'area','lower',true);
 state.world.bambooBenches=[{id,x:1.18,y:-.94,flip:false}];
 const under=x=>{
  c.fillStyle='#e5d4ab';c.fillRect(band.x0*200,band.y0*320,710,960);
  art.ground(sc,c,200,320,state,summer,band);
  return c.getImageData(Math.round((x-band.x0)*200),Math.round((-.94-band.y0)*320)-3,1,1).data[0];
 };
 const occupied=under(1.18),empty=under(1.78),withContact=allocations;
 assert.equal(withContact,built+1);
 sc.preview={[id]:{x:1.78,y:-.94}};
 const cleared=under(1.18);
 assert.ok(cleared>occupied+14&&under(1.78)<empty-14,'contact shadow follows the preview');
 sc.preview={};state.world.bambooBenches[0].stored=true;
 assert.equal(under(1.18),cleared,'the stored seat leaves no shadow');
 // A legal seat on the central map must not lose its shadow on zoom in.
 state.world.bambooBenches=[{id:F.BambooGrove.ROCK_BENCH,x:1.30,y:.10,flip:false}];
 sc.preview={};
 blits.length=0;
 art.ground(sc,probe,200,320,state,summer,{x0:1,x1:1.6,y0:0,y1:.4});
 assert.equal(blits.length,1);
 const seat=F.BambooGrove.benchSites(state)[0];
 assert.equal(blits[0][2],seat.width*200*1.6,'only the moved seat shadow');
 const shadow=blits[0];
 blits.length=0;
 art.ground(sc,probe,200,320,state,summer,{x0:0,x1:2,y0:-1,y1:1});
 assert.deepEqual(blits.at(-1),shadow);
 assert.equal(allocations,withContact,'camera, furniture and season changes reuse the same brushes');
 const bench=F.BambooGrove.ROCK_BENCH;
 assets[bench]=await loadImage(dir+bench+'.webp');
 const cast=(tick,flip)=>{
  let transform;
  probe.transform=(...args)=>{transform=args};
  state.worldTick=tick;sc.preview={[bench]:{flip}};
  art.ground(sc,probe,200,320,state,summer,{x0:1,x1:1.6,y0:0,y1:.4});
  assert.deepEqual(blits.at(-1),shadow,'the foot stays anchored when the shadow moves');
  return transform;
 };
 const east=cast(90,false),west=cast(570,false),noon=cast(300,false);
 assert.ok(east[2]<0&&west[2]>0&&Math.abs(noon[2])<.001);
 assert.ok(Math.abs(noon[3])<Math.abs(west[3]),'the roof shadow shortens at noon');
 assert.deepEqual(cast(90,true).slice(1),east.slice(1),'flipping the seat cannot flip the sun');
 assert.equal(cast(750,true),undefined);
 assert.equal(allocations,withContact+1,'one cached roof silhouette for all weather, times and orientations');
 assert.equal(JSON.stringify(s),before);
 assert.equal(c.globalAlpha,1);
 assert.equal(c.globalCompositeOperation,'source-over');
});
