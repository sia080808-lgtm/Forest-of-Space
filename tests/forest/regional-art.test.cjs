const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),web=__dirname+'/../../app/src/main/assets/web/';
const A=require(web+'regional-art.js');
const WW=globalThis.ForestWaterway=require(web+'waterway.js');
const F=globalThis.Forest=require(web+'engine.js');
globalThis.ForestEffects=require(web+'world-effects.js');
const admin=require(web+'admin.js');

test('regional art is available before the world starts',()=>{
 const html=fs.readFileSync(web+'index.html','utf8');
 assert.match(html,/regional-art\.js[\s\S]*src="scene\.js"/);
 for(const k of ['meadow','bamboo','creek','lake','south'])assert.equal(typeof A[k].ground,'function');
});

test('missed frames reduce decorative work only after sustained load, then recover',()=>{
 const sc={};
 const frames=(count,seconds)=>{for(let i=0;i<count;i++)A.sample(sc,seconds);};
 frames(100,1);
 frames(1,.15);frames(35,.034);
 assert(!sc.regionalLite);
 frames(36,.060);assert.equal(sc.regionalLite,true);
 frames(36,.034);assert.equal(sc.regionalLite,true);
 frames(36,.034);assert.equal(sc.regionalLite,false);
});

test('real dusk boat and quiet shore visitors keep the existing day and weather rules',()=>{
 const s=F.create(10000,17);
 admin.run(F,s,'area','lakeshore',true);
 const summer=admin.seasonPreview(F,s,1,3,{timeKey:'dusk',weatherKey:'sun'}).state;
 summer.worldTick+=26;
 const pos=F.World.LAKE,point={x:pos.cx,y:pos.cy};
 const p={...summer.individuals[0],active:true,mounted:false};
 const sc={phase:1.4,tickAt:1,vw:393,vh:709,camera:{scale:1,screen:()=>({x:150,y:290})}};
 const opt={},json=JSON.stringify(summer);
 assert(F.Boat.calm(summer));
 assert(A.lake.visit(sc,summer,p,point,'idle',opt,{age:6}));
 assert.equal(opt.expression,'happy');
 assert.equal(JSON.stringify(summer),json);
 summer.settings.reducedMotion=true;
 assert.equal(A.lake.visit(sc,summer,p,point,'idle',{},{age:6}),undefined);
 summer.settings.reducedMotion=false;
 summer.worldTick+=4;
 assert.equal(F.Boat.calm(summer),false);
 assert(!A.lake.visit(sc,summer,p,point,'idle',{},null));
});

test('a shoot moves only on its own bite and a hedgehog attracts only local glances',()=>{
 const s={worldTick:24,settings:{},world:{bambooLife:{dudeogi:{shoot:'a',heading:1,used:{tick:24,kind:'shoot'}}}}};
 const changes=[],c={translate(){},rotate(a){changes.push(a);}};
 const draw=id=>A.bamboo.shoot({},c,s,{id},2,3,40,50,.25);
 draw('b');assert.equal(changes.length,0);
 draw('a');assert.equal(changes.length,1);assert(Number.isFinite(changes[0]));
 s.settings.reducedMotion=true;draw('a');
 s.settings.reducedMotion=false;s.worldTick++;draw('a');
 assert.equal(changes.length,1);
 const q={x:.6,y:1.8,opacity:1};
 assert.equal(A.south.look({x:.6,y:1.1},q,5.6),null);
 assert.equal(A.south.look({x:.7,y:1.8},q,9),null);
 assert(A.south.look({x:.7,y:1.8},q,5.6).amount>0);
});

test('dragonfly touches the actual channel twice and never moves a saved actor',()=>{
 const prev=globalThis.Forest;
 try{
  let geometry;

  globalThis.Forest={World:{streamGeometry:()=>geometry,streamIce:s=>s.ice}};
  const art=A.creek;
  const summer={id:'summer'},view={x0:.75,y0:1.25,x1:2.25,y1:3.6},markers=[];
  const ctx={save(){},restore(){},rotate(){},translate(){},drawImage(){},globalAlpha:1};
  function fixture(){
   const sc={phase:0,camera:{overview:false},assets:{life_dragonfly:{height:160}},onMarker:(...m)=>markers.push(m)};
   const s={worldTick:1234,mode:'game',settings:{reducedMotion:false},ice:0};
   const p=geometry.main.find(q=>q.x>1.36);
   const pose={id:'creek-minnow',x:p.x,y:p.y,face:1,angle:0};
   const frame={flora:[],neighbors:[pose]};
   return {s,sc,frame};
  }
  function run(change,expect){
   markers.length=0;
   const {sc,s,frame}=fixture();

   const cal=change?.(sc,s,frame)??summer;
   const snap=JSON.stringify(s);
   let last,swum=0,backwards=0;
   for(let i=0;i<=8*24;i++){
     sc.phase=i/24;
     const f={...frame,neighbors:frame.neighbors.map(p=>({...p}))};
     art.prepare(sc,s,cal,view,f);art.over(sc,ctx,360,576,s,view);
     assert(WW.contains(geometry,f.neighbors[0]));
     // 1.3.216: 흩어질 때도 돌아올 때도 헤엄치는 쪽을 본다.
     const fish=f.neighbors[0],vx=last===undefined?0:(fish.x-last)*360*24;
     if(Math.abs(vx)>4){swum++;if(Math.sign(vx)!==fish.face)backwards++;}
     last=fish.x;
   }
   if(expect)assert.ok(swum>20&&backwards<=swum*.12,`a scattered minnow swam tail-first for ${backwards} of ${swum} frames`);
   assert.equal(JSON.stringify(s),snap);
   assert.equal(markers.length,expect);
   for(const m of markers){
    assert.equal(m[1],'creekDip');
    assert(WW.contains(geometry,m[3].position));
   }
   if(expect)assert.notEqual(markers[0][0],markers[1][0]);
  }
  for(const input of [null,{points:[{x:-.72,y:1.3},{x:.62,y:2.35},{x:1.19,y:2},{x:1.54,y:2.72},{x:2.41,y:2.42},{x:3.78,y:3.31}]}]){
   geometry=WW.geometry(WW.normalise(input));
   run(null,2);
   run((sc,s)=>{sc.paused=true},0);
   run((sc,s)=>{sc.editing=true},0);
   run((sc,s)=>{sc.inspector={}},0);
   run((sc,s)=>{sc.camera.overview=true},0);
   run((sc,s)=>{s.settings.reducedMotion=true},0);
   run((sc,s)=>{s.ice=.11},0);
   run((sc,s)=>({id:'winter'}),0);
   run((sc,s,f)=>{f.neighbors.push({id:'creek-kingfisher'})},0);
  }
 }finally{globalThis.Forest=prev;}
});

test('the nighttime lake glaze fades through shallow water before reaching land',()=>{
 const s=F.create(10000,18);
 admin.run(F,s,'area','lakeshore',true);
 const night=admin.seasonPreview(F,s,1,3,{timeKey:'night',weatherKey:'sun'}).state;
 const empty=globalThis.ForestEffects.canvas(405,432);
 const bed=A.lake.paper({featherTerrain:image=>image},night,empty).getContext('2d');
 const opacity=x=>bed.getImageData(x,233,1,1).data[3];
 assert.ok(opacity(216)>opacity(312)&&opacity(312)>opacity(325));
 assert.ok(opacity(325)>opacity(335)&&opacity(335)<20);
 assert.equal(opacity(355),0);
});

test('the summer bank grass has transparent edges and fades into the reed roots',()=>{
 const s=F.create(10000,18);
 admin.run(F,s,'area','lakeshore',true);
 const summer=admin.seasonPreview(F,s,1,3,{timeKey:'noon',weatherKey:'sun'}).state;
 const camera={z:2,overview:false},draws=[];
 const c={globalAlpha:1,save(){},restore(){},drawImage(image){draws.push(image);}};
 const draw=editing=>A.lake.reed({camera,editing},c,summer,{id:'summer'},63);
 draw(false);draw(true);draw(false);
 assert.equal(draws.length,2);
 assert.equal(draws[0],draws[1]);

 const {width,height}=draws[0],ink=draws[0].getContext('2d');
 const peak=(x,y,w,h)=>ink.getImageData(x,y,w,h).data.reduce((max,v,i)=>i%4===3?Math.max(max,v):max,0);
 assert.equal(peak(0,0,1,height),0);
 assert.equal(peak(width-1,0,1,height),0);
 assert.equal(peak(0,0,width,1),0);
 assert.equal(peak(0,height-1,width,1),0);
 const leaf=peak(0,Math.floor(height*.60),width,1);
 const root=peak(0,Math.floor(height*.87),width,1);
 const edge=peak(0,Math.floor(height*.93),width,1);
 assert.ok(leaf>220&&leaf>root&&root>edge&&edge>0);
});

test('the lake reuses one tinted bed while reflections, dawn, dusk and ice stay live',()=>{
 const s=F.create(10000,18);
 admin.run(F,s,'area','lakeshore',true);
 const season=(key,i=1)=>admin.seasonPreview(F,s,i,3,{timeKey:key,weatherKey:'sun'}).state;
 const original=globalThis.ForestEffects;
 let count=0;
 const ctx=new Proxy({globalAlpha:1,createRadialGradient:()=>({addColorStop(){}})},
  {get:(v,k)=>v[k]??(()=>{})});
 const canvas=(width,height)=>{count++;return {width,height,getContext:()=>ctx};};
 const sc={featherTerrain:image=>image},floor={width:1080,height:1152};
 try{
  globalThis.ForestEffects={...original,canvas};
  const night=season('night'),bed=A.lake.paper(sc,night,floor),made=count;
  assert(bed&&bed!==floor);
  for(let i=0;i<60;i++){
   night.worldTick++;
   assert.equal(A.lake.paper(sc,night,floor),bed);
  }
  assert.equal(count,made);
  for(const key of ['morning','dusk'])assert.equal(A.lake.paper(sc,season(key),floor),null);
  assert.equal(A.lake.paper(sc,season('night',3),floor),null);
  assert.notEqual(A.lake.paper(sc,season('noon'),floor),bed);
  assert.equal(count,made+1);
 }finally{globalThis.ForestEffects=original;}
});

test('thaw keeps the snowy bank and spring paper cached together without changing the save',()=>{
 const s=F.create(10000,18);
 admin.run(F,s,'area','lakeshore',true);
 const spring=admin.seasonPreview(F,s,0,3,{timeKey:'noon'}).state;
 const original=JSON.stringify(spring),canvas=ForestEffects.canvas;
 const floor=canvas(405,432),sc={assets:{lakeFloor:floor},featherTerrain:image=>image};
 const draws=[],ctx={save(){},restore(){},globalAlpha:1,drawImage:image=>draws.push(image)};
 const paper=A.lake.paper(sc,spring,floor);
 assert.ok(paper);
 for(let i=0;i<4;i++){
  A.lake.winterEdge(sc,ctx,360,576,.5);
  assert.equal(A.lake.paper(sc,spring,floor),paper);
  assert.equal(draws[i],draws[0]);
 }
 const edge=draws[0],c=edge.getContext('2d');
 const alpha=(x,y,w,h)=>c.getImageData(x,y,w,h).data.some((v,i)=>i%4===3&&v>0);
 assert.ok(alpha(0,0,edge.width,edge.height));
 assert.ok(!alpha(260,260,200,200),'no ice-bank paint in the middle of the lake');
 assert.ok(!alpha(0,0,edge.width,1)&&!alpha(0,0,1,edge.height),'outer edge is transparent');
 assert.equal(JSON.stringify(spring),original);
});

test('zooming before idle work finishes draws the complete lake in the original order',()=>{
 const s=F.create(10000,18);
 admin.run(F,s,'area','lakeshore',true);
 const spring=admin.seasonPreview(F,s,0,3,{timeKey:'noon'}).state;
 const source=JSON.stringify(spring),floor=ForestEffects.canvas(405,432);
 const scene=()=>({assets:{lakeFloor:floor},featherTerrain:image=>image});
 const paint=sc=>Buffer.from(A.lake.paper(sc,spring,floor).getContext('2d').getImageData(0,0,405,432).data);
 const direct=paint(scene()),partial=scene(),ready=scene();
 assert.equal(A.lake.warm(partial,spring,-1),false);
 assert(direct.equals(paint(partial)));
 assert.equal(A.lake.warm(ready,spring,Infinity),true);
 assert(direct.equals(paint(ready)));
 assert.equal(JSON.stringify(spring),source);
});
