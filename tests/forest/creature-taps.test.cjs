const {test}=require('node:test');
const a=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const {createCanvas}=require('@napi-rs/canvas');
const web='../../app/src/main/assets/web/',F=require(web+'engine'),T=require(web+'creature-taps');
const read=f=>fs.readFileSync(__dirname+'/'+web+f,'utf8');
const Scene=vm.runInNewContext(read('scene.js')+'\nForestScene',{
 Forest:F,ForestEffects:require(web+'world-effects'),ForestSeasonArt:require(web+'season-art'),
 ForestMeadowButterfly:require(web+'meadow-butterfly'),ForestCreatureTaps:T,ForestLakeFrogs:require(web+'lake-frogs')
});
const W=360,H=576,lake={x:2.25,y:.56};
function game(life=[]){
 const s=F.create(0,18);s.started=true;s.environment.tutorialDone=true;F.World.openLake(s);s.worldTick=3750;
 Object.assign(s.weather,{kind:'sun',wind:8,intensity:0,remaining:240,transition:0});
 s.world.lake.life=life.map((o,i)=>({id:'life'+i,born:3600,rest:9999,...o}));
 const art=()=>createCanvas(960,160),markers=[];
 const assets=Object.fromEntries(['strider','frog','frogswim','tadpole','beetle','snail','larva','dragonfly'].map(k=>['life_'+k,art()]));
 const sc=Object.assign(Object.create(Scene.prototype),{state:()=>s,w:W,h:H,phase:2,tickAt:2,onSelect(){},assets,
  camera:{scale:1,overview:false},onMarker:(id,cue)=>markers.push(cue)});
 const drawn=[],c=createCanvas(1300,600).getContext('2d'),paint=c.drawImage.bind(c);
 c.drawImage=(im,...r)=>{const m=c.getTransform();drawn.push({kind:Object.keys(assets).find(k=>assets[k]===im),x:m.e+r[4]+r[6]/2,y:m.f+r[5]+r[7]/2,alpha:c.globalAlpha});paint(im,...r);};
 const frame=(phase=sc.phase)=>{sc.phase=phase;drawn.length=0;sc.updateNatureTaps(s);sc.beginCreatureTaps(s);sc.drawLakeLife(c,W,H,null,null);return drawn.slice();};
 return {s,sc,frame,markers};
}
test('every reaction starts and ends where the creature already is',()=>{
 for(const [kind,seconds] of Object.entries(T.SECONDS))for(const side of [-1,1])for(const age of [0,seconds-1e-6]){
  const m=T.move({kind,age,side,dx:side,dy:.2,seed:3,data:{}});
  a.ok(Math.hypot(m.x,m.y)<.5&&Math.abs(m.alpha-1)<.05&&Math.abs(m.stretch-1)<.05&&Math.abs(m.angle)<.06,kind+' at '+age);
 }
 const seat={kind:'frog',age:T.SECONDS.frog-1e-6},end=T.frog(seat,50,60,{x:30,y:4},1);
 a.deepEqual([end.x,end.y,end.alpha],[50,60,1]);
});
test('a tap on the lake moves the creatures its ring reaches, each in its own way, and nothing in the save',()=>{
 const {s,sc,frame}=game([{kind:'strider',...lake},{kind:'beetle',x:lake.x+.06,y:lake.y},{kind:'strider',x:lake.x+.5,y:lake.y}]);
 const before=JSON.stringify(s),rest=frame();
 sc.selectAt({x:lake.x-.01,y:lake.y},null);
 a.deepEqual([...sc.creatureTaps.active.keys()].sort(),['beetle:life1','strider:life0']);
 const moved=frame(2.9),far=moved.filter(q=>q.kind==='life_strider');
 const home=rest.filter(q=>q.kind==='life_strider');
 a.ok(Math.hypot(far[0].x-home[0].x,far[0].y-home[0].y)>18);
 a.ok(Math.hypot(far[1].x-home[1].x,far[1].y-home[1].y)<4);
 a.ok(!(moved.find(q=>q.kind==='life_beetle')?.alpha>.2));
 for(let t=3;t<7;t+=.1)frame(t);
 a.equal(sc.creatureTaps.active.size,0);
 a.ok(frame(7).find(q=>q.kind==='life_beetle').alpha>.8);
 a.equal(JSON.stringify(s),before);
});
test('a shore frog leaps into the water, then resumes the pause it was in',()=>{
 let spot;
 for(let x=1.35;x<1.7&&!spot;x+=.005){const d=F.World.waterD(x,.6);if(d>1.06&&d<1.12)spot={x,y:.6};}
 const {sc,frame,markers}=game([{kind:'frog',...spot}]);
 let t=2;
 while(!sc.creatureTaps?.spots.some(q=>q.kind==='frog'))frame(t+=.5);
 const seat=frame(t).find(q=>q.kind==='life_frog');
 sc.selectAt(spot,null);a.ok(markers.includes('creekDip'));
 frame(t+.05);
 const splash=sc.lakeFrogs(sc.state(),W,H,null).get('life0').dip;
 a.ok(F.World.waterD(splash.x/W,splash.y/H)<1);
 a.equal(frame(t+2).some(q=>q.kind==='life_frog'),false);
 for(let k=2;k<T.SECONDS.frog;k+=.1)frame(t+k);
 const back=frame(t+T.SECONDS.frog+.01).find(q=>q.kind==='life_frog');
 a.ok(Math.hypot(back.x-seat.x,back.y-seat.y)<.5);
});
test('the carp comes to the ring while the catfish sinks away',()=>{
 const p={x:.5,y:.5,heading:0,depth:.1,alpha:.8,shadow:0,lift:0},q={kind:'carp',x:240,y:288,fromX:180,fromY:288,dx:-1,dy:0,side:-1};
 const near=T.carp(p,{...q,age:2.2},W,H),home=T.carp(p,{...q,age:T.SECONDS.carp},W,H);
 a.ok(near.x*W>210&&near.x*W<230);a.ok(Math.abs(home.x-p.x)<1e-9&&Math.abs(home.heading)<1e-9);
 a.ok(T.catfish(p,{...q,kind:'catfish',age:1.5}).alpha<.05);
});
test('friends keep their taps, and still or distant scenes keep creatures calm',()=>{
 const {s,sc,frame}=game([{kind:'strider',...lake}]);
 frame();sc.selectAt(lake,{kind:'pet',id:s.individuals[0].id});a.equal(sc.creatureTaps.active.size,0);
 for(const off of [()=>s.settings.reducedMotion=true,()=>{s.settings.reducedMotion=false;sc.farFrame={};},()=>{sc.farFrame=null;sc.camera.overview=true;}]){
  off();frame(sc.phase+.5);a.equal(sc.creatureTaps,null);sc.selectAt(lake,null);
 }
});
test('a startled lizard retreats through its own route, and both pages load the module before the scene',()=>{
 const L=require(web+'wind-meadow-life'),visit={start:100,site:{side:1,den:{x:1,y:4},bask:{x:1.2,y:4},depth:4}};
 L.startle(visit,105.5);a.equal(L.lizard(visit,105.8,false).phase,'retreat');a.equal(L.lizard(visit,107,false),null);
 for(const page of ['index.html','wallpaper.html']){
  const html=read(page);a.ok(html.indexOf('creature-taps.js')>0&&html.indexOf('creature-taps.js')<html.indexOf('"scene.js"'),page);
 }
});
test('돌돌이 rolls exactly one turn before it opens, and a snail peeks out before it walks on',()=>{
 const pill=age=>T.move({kind:'pillbug',age,side:1,dx:1,dy:0,data:{}}),snail=age=>T.move({kind:'snail',age,side:1,dx:1,dy:0,data:{}}).tuck;
 a.equal(pill(.7).spin,0);a.ok(pill(.7).curl);a.equal(pill(2.59).spin,1);a.ok(pill(2.59).curl&&!pill(2.61).curl);a.equal(pill(3.4).spin,1);a.equal(pill(5.85).spin,0);
 a.equal(snail(0),0);a.ok(snail(1)>.99);a.ok(Math.abs(snail(2.5)-.4)<.05);a.ok(snail(T.SECONDS.snail)<1e-9);
});
