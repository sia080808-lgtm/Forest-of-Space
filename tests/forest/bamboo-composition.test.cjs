const {test}=require('node:test');
const assert=require('node:assert/strict');
const {createCanvas,loadImage}=require('@napi-rs/canvas');
const web=__dirname+'/../../app/src/main/assets/web/';
const F=globalThis.Forest=require(web+'engine.js');
const art=require(web+'regional-art.js').bamboo;
const band=F.World.BAMBOO_BAND,summer={id:'summer'};

test('a broken canopy replaces the bright trail without a rectangular inset',async t=>{
 const dir=web+'assets/forest/regions/bamboo-grove/sprites/';
 const assets={bambooUnderstory:await loadImage(dir+'north-bamboo-understory.webp')};
 for(const name of ['dense','mixed','light','single','pair','arc','dry']){
  const file='bamboo-'+name+'.webp';
  assets['bambooArt_'+file]=await loadImage(dir+file);
 }
 const leaf=createCanvas(84,29),sc={assets,camera:{},phase:2,
  bambooPose:o=>({o,lean:0,bank:0}),bambooBreeze:()=>null,bambooSway:()=>0,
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
 // All three full-band layers share bounds. Leaf projections are affine
 // transforms rooted on living stems, independent of the camera.
 const blits=[],casts=[],stack=[],washes=[];
 const probe={globalAlpha:1,
  save(){stack.push(this.globalAlpha)},restore(){this.globalAlpha=stack.pop()},
  beginPath(){},rect(){},clip(){},
  transform(a,b,k,d,x,y){casts.push({x:x/200,y:y/320,k,d,alpha:this.globalAlpha})},
  drawImage(im,...args){if(washes.length<3)washes.push(im);blits.push(args)}};
 const bare=F.clone(s);
 bare.world.bambooBenches=[];
 art.ground(sc,probe,200,320,bare,summer,band);
 assert.ok(blits.length>3);
 assert.deepEqual(blits[1],blits[0]);
 assert.deepEqual(blits[2],blits[0]);
 // Both the ambient wash and projected light must disappear before
 // the last row, including the open sky between isolated crowns.
 for(const image of washes.slice(1)){
  const {width,height}=image,ctx=image.getContext('2d');
  const alpha=y=>ctx.getImageData(0,y,width,1).data.filter((v,i)=>i%4===3);
  assert.ok(alpha(Math.floor(.84*height)).some(v=>v>10),'interior light remains active');
  assert.ok(alpha(height-1).every(v=>v===0),'no hard horizontal edge at the entrance');
 }
 const [left,top,w,h]=blits[0];
 assert.ok(Math.abs(left-band.x0*200)<.01&&Math.abs(top-band.y0*320)<.01);
 assert.ok(Math.abs(w-710)<.01&&Math.abs(h-960)<.01);
 const {data}=c.getImageData(0,0,710,960);
 const tone=(x,y,i=0)=>data[4*(Math.floor((y-band.y0)*320)*710+Math.floor((x-band.x0)*200))+i];
 // Sample the old clearing, both approaches and the outer culms beyond its former edges.
 for(const y of [-2.92,-2.16,-1.31]){
  const x=F.BambooGrove.trailX(y);
  for(const side of [x-1.09,x+1.09]){
   if(y===-2.16)assert.ok(tone(x,y)>tone(side,y),'the glade remains light');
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
 const light=[-2.99,-1.96,-1.82,-1.55,-1.29,-.85].map(y=>trailLight(y,0));
 assert.ok(light.every(t=>t>150&&t<210),'sparse bamboo keeps a light, filtered floor');
 assert.ok(Math.max(...light)-Math.min(...light)>12,'natural variation');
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
 // Rebuild the light for each state before checking the depth-sorted shafts.
 const project=state=>{
  casts.length=0;
  art.ground(sc,probe,200,320,state,summer,band);
  const layers=[];
  art.shafts(sc,c,200,320,state,band,layers);
  return {roots:casts.slice(),layers};
 };
 const at=(worldTick,kind='sun')=>project({...bare,worldTick,weather:{...bare.weather,kind}});
 const am=at(90),pm=at(570);
 assert.ok(am.roots.length>6&&am.roots.length===pm.roots.length);
 assert.ok(am.roots.every((p,i)=>p.k<0&&pm.roots[i].k>0));
 assert.ok(am.layers.length&&pm.layers.length);
 assert.equal(at(340,'rain').layers.length,0);
 assert.equal(at(750).layers.length,0);
 const dawn=tick=>{
  const sky=createCanvas(710,960).getContext('2d');sky.translate(-band.x0*200,-band.y0*320);
  const state={...bare,worldTick:tick},layers=[];
  art.ground(sc,sky,200,320,state,summer,band);art.shafts(sc,sky,200,320,state,band,layers);
  for(const layer of layers)layer.paintMeadow();
  return sky.getImageData(338,333,80,110).data;
 };
 const end=dawn(1199),start=dawn(0);
 assert.ok(end.every((v,i)=>Math.abs(v-start[i])<10),'no flash at dawn');
 const sunny={...bare,worldTick:90},stems=F.BambooGrove.stems(sunny);
 const same=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y)<1e-6;
 assert.ok(am.roots.every(p=>stems.some(q=>same(p,q))),'shadows attach to stems');
 for(const {at,box} of am.layers){
  assert.ok(stems.some(o=>Math.abs(o.y-at-.00001)<1e-6&&box[1]>=o.y-o.h-.00001&&box[1]<o.y));
  assert.ok(box[3]>box[1]);
 }
 const held=stems.find(q=>same(am.roots[0],q));
 sunny.world.bambooRegrowth={[held.id]:{dormant:true}};
 sunny.layoutRevision=(sunny.layoutRevision??0)+1;
 assert.equal(project(sunny).roots.some(p=>same(p,held)),false,'a covered stem no longer casts a shadow');
 // The same centre stem under 3, 5 and 16 crowns. An open side should
 // admit more light than a surrounded centre with the same stem count.
 const B=F.BambooGrove,trees=B.trunks().filter(q=>q.o.a==='bamboo-single.webp').slice(0,16);
 assert.equal(trees.length,16);
 const isolated=F.clone(bare);
 isolated.world.bambooRegrowth=Object.fromEntries(B.trunks().map(({i,o})=>[i,{x:o.x,y:o.y,age:0,dormant:true}]));
 const centre={x:.41,y:-2.21};
 function density(n,arc=1){
  trees.forEach(({i},j)=>{
   const angle=(j-1)*2*Math.PI*arc/(n-1),r=j?.19:0;
   isolated.world.bambooRegrowth[i]={x:centre.x+r*Math.cos(angle),y:centre.y+r*Math.sin(angle)/1.6,
    age:B.CYCLE.GROW,dormant:j>=n};
  });
  isolated.layoutRevision=(isolated.layoutRevision??0)+1;
  const {roots}=project(isolated);
  assert.equal(roots.length,n);
  return roots.find(p=>same(p,centre)).alpha;
 }
 const three=density(3),five=density(5),full=density(16);
 assert.ok(three<five&&five<.75*full&&density(16,.44)<full);
 assert.equal(density(3),three,'reopening the stand leaves no extra shade');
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
 // A live close-up reuses its masked shadow, never the state of a different layout.
 sc.farLive=true;sc.camera.z=2;sc.w=360;sc.preview=undefined;sc.state=()=>state;
 state.worldTick=300;state.weather.kind='sun';
 art.ground(sc,probe,200,320,state,summer,band);
 const hits=[];
 const receiver={drawImage(sheet){hits.push(sheet);}};
 const paint=o=>art.receive(sc,receiver,assets['bambooArt_'+o.a],o,0,[-180*o.w,-576*o.h,360*o.w,576*o.h]);
 const root=F.BambooGrove.stems(state).find(o=>{
  if(!assets['bambooArt_'+o.a])return false;
  paint(o);return hits.length;
 });
 assert.ok(root);
 const sheet=hits[0],ink=sheet.getContext('2d');
 let repaints=0;
 const clear=ink.clearRect.bind(ink);
 ink.clearRect=(...args)=>{repaints++;clear(...args);};
 paint(root);assert.equal(hits.length,2);assert.equal(repaints,0);
 state.layoutRevision=(state.layoutRevision||0)+1;
 art.ground(sc,probe,200,320,state,summer,band);paint(root);
 assert.equal(repaints,1);
 const farX=root.x>1.5?0:2.9;art.ground(sc,probe,200,320,state,summer,{...band,x0:farX,x1:farX+.2});

 const prior=hits.length;paint(root);assert.equal(hits.length,prior);
});
