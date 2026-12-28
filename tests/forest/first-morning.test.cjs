const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const web=__dirname+'/../../app/src/main/assets/web/';
const F=require(web+'engine'),morning=require(web+'first-morning'),Camera=require(web+'camera');
const {createCanvas}=require('@napi-rs/canvas'),{Player}=require(web+'audio');
const fresh=()=>F.firstGarden(9,{starterVisit:true});

test('the first walk only frames an unopened new garden, with no change to the save',()=>{
 const s=fresh(),camera=new Camera();
 camera.resize(393,709);
 const sc={camera,firstMorning:morning.begin(s,camera)};
 a.ok(sc.firstMorning);
 const initial=JSON.stringify(s);
 morning.frame(sc,s,0);
 a.equal(JSON.stringify(s),initial);
 for(const p of [s.individuals[0],s.spring]){
  const pt=camera.screen(p);
  a.ok(pt.x>0&&pt.x<camera.vw&&pt.y>0&&pt.y<camera.vh);
 }
 s.started=true;
 a.equal(morning.begin(s,camera),null);
 for(let i=0;i<9;i++)F.step(s);
 morning.frame(sc,s,.1);
 a.ok(Math.abs(camera.cx-s.spring.x)<.12);
 sc.editing=true;const view=camera.snapshot();
 morning.frame(sc,s,.5);
 a.equal(sc.firstMorning,null);a.deepEqual(camera.snapshot(),view);
 const still=fresh();still.settings.reducedMotion=true;
 a.equal(morning.begin(still,camera),null);
 a.equal(morning.begin(F.create(),camera),null);
});

test('one real release opens, takes root and unfolds once. Stored spores never sprout',()=>{
 const scene=vm.runInNewContext(fs.readFileSync(web+'scene.js','utf8')+'\nForestScene.prototype',{Forest:F,ForestCoatArt:require(web+'coat-art')});
 const c=createCanvas(160,160).getContext('2d'),s=fresh(),cues=[];
 const sc={w:160,h:160,onMarker:(id,cue)=>cues.push(cue),paintSprout:scene.paintSprout};   // 첫 잎 그리기는 새싹과 같이 쓴다(SRS v2.40)
 for(const stored of [true,false]){
  c.clearRect(0,0,160,160);cues.length=0;
  const release={id:'event',site:{x:.62,y:.42},landing:{x:.5,y:.5},stored};
  sc.sporeReleases=new Map([['friend',release]]);
  for(const age of [.02,.06,1.92,2.03,3.23,3.32,4.78]){
   c.clearRect(0,0,160,160);release.age=age;scene.paintSporeReleases.call(sc,c,s);
  }
  a.deepEqual(cues,stored?['sporeOpen']:['sporeOpen','sporeLand','firstLeaf']);
  a.equal(c.getImageData(70,60,24,24).data.some(x=>x!==0),!stored);
 }
});

test('ten species and the spore cycle have distinct, cached, spatial effects',()=>{
 const p=new Player(()=>({cx:.5,cy:.5,width:1,height:1,vw:100,visibleHeight:100,
  screen:q=>({x:q.x*100,y:q.y*100})}));
 const effects={},position={x:.42,y:.5},sounds=new Set();
 p.active=true;p.groups={effects};p.settings.environment=0;
 p.ctx={state:'running',createBufferSource:()=>({connect(){},start(){}}),
  createGain:()=>({gain:{},connect:node=>a.equal(node,effects)}),
  createBuffer:(_,n,rate)=>{
   a.ok(n<=rate*1.03);const samples=new Float32Array(n);
   return {samples,getChannelData:()=>samples};
  }};
 for(const gesture of [...F.Recruitment.ids,'sporeOpen','sporeLand','firstLeaf']){
  const cue=F.Recruitment.ids.includes(gesture)?'friendGesture':gesture;
  a.ok(p.marker(gesture,cue,undefined,{gesture,position}));
  a.ok(!p.marker(gesture,cue,undefined,{gesture,position}));
  const sound=p.shots[0].source.buffer;
  a.ok(sound.samples.some(x=>x>.01)&&sound.samples.every(x=>Math.abs(x)<1));
  sounds.add(sound);p.shots[0].source.onended();
  a.ok(p.marker(gesture+2,cue,undefined,{gesture,position}));
  a.equal(p.shots[0].source.buffer,sound);p.shots[0].source.onended();
 }
 a.equal(sounds.size,13);p.settings.effects=0;
 a.ok(!p.marker('silent','firstLeaf',undefined,{position}));
});

test('the visible ripples share the moving waterline and the guest has one position',()=>{
 const api=vm.runInNewContext(fs.readFileSync(web+'first-morning.js','utf8')+'\nForestFirstMorning',{Forest:F});
 const s=fresh(),c=createCanvas(360,576).getContext('2d');
 const sc={w:360,h:576,phase:.2,tickAt:0,petSize:()=>31,display:{}};
 const v={id:'visit',species:'maria',pet:{},debut:{x:1.45,y:.415,seen:0}};
 const pos={x:1.44,y:.426},rings=[],previous=JSON.stringify(pos);
 let line,body;
 sc.clipForPick=(_,trace)=>trace({rect(x,y,w,h){line=y+h;}});
 c.ellipse=(x,y,rx,ry)=>{if(rx>ry)rings.push([x,y]);}; // Ignore vertical splash droplets.
 for(const seen of [1,2,3]){
  rings.length=0;v.debut.seen=seen;
  a.ok(api.regionalEntrance(sc,c,s,v,pos,q=>{body=q;}));
  a.equal(body,sc.display.visit);
  a.ok(rings.length>=2);
  for(const [x,y] of rings){
   a.ok(Math.abs(x-body.x*sc.w)<.001);
   a.ok(Math.abs(y-line)<.001);
  }
 }
 a.equal(JSON.stringify(pos),previous);
 s.settings.reducedMotion=true;
 a.equal(api.regionalEntrance(sc,c,s,v,pos,()=>a.fail()),false);
});

test('the meadow guest leaves the back of the planted grass and ends at the real landing depth',()=>{
 const sc={phase:0,tickAt:0},z={x:1.1,y:3.72,seen:0},pos={x:1.24,y:3.87};
 let last=morning.meadowFoot(sc,z,pos);
 a.ok(last.y<z.y);
 for(let i=1;i<=7;i++){
  z.seen=i;
  const next=morning.meadowFoot(sc,z,pos);
  a.ok(next.y>=last.y&&next.y<=pos.y);
  last=next;
 }
 a.deepEqual(last,pos);
});

test('region silhouettes flatten all coat colors and never ask the rig for a lunch bundle',()=>{
 let color='magenta';
 const api=vm.runInNewContext(fs.readFileSync(web+'first-morning.js','utf8')+'\nForestFirstMorning',{
  Forest:{World:{areaOpen:()=>true}},ForestEffects:{canvas:createCanvas},
  ForestRig:{draw(c,assets,opt){
   a.equal(opt.bundle,undefined);
   c.fillStyle=color;c.fillRect(320,300,700,730);
  }}
 });
 const sc={phase:2.6,w:360,h:576,regionWelcome:{start:0,id:'lower',point:{x:.50,y:.5},pet:{species:'duri'}}};
 const render=()=>{
  const c=createCanvas(360,576).getContext('2d');
  api.welcome(sc,c,{settings:{}});
  return c.getImageData(0,0,360,576).data;
 };
 const before=render(),alpha=before.filter((_,i)=>i%4===3);
 const peak=alpha.reduce((m,x)=>Math.max(m,x),0);
 a.ok(peak>85&&peak<155,'ink remains visible but translucent');
 a.ok(alpha.some(v=>v>0&&v<peak/4),'a faint edge surrounds the core');
 color='yellow';a.deepEqual(render(),before);
 sc.phase=7; a.ok(!render().some(Boolean));a.equal(sc.regionWelcome,null);
});

test('the first lake shadow peeks through the water and swims with a wake, without a leap or a visit',()=>{
 const api=vm.runInNewContext(fs.readFileSync(web+'first-morning.js','utf8')+'\nForestFirstMorning',{
  Forest:{World:{areaOpen:()=>true}},ForestEffects:{canvas:createCanvas},
  ForestRig:{draw(c){c.fillRect(315,280,600,780);}}
 });
 const s={settings:{},recruitment:{visitor:null}},initial=JSON.stringify(s);
 const show={start:0,id:'lakeshore',point:{x:.42,y:.5},pet:{species:'maria'}};
 const sc={phase:0,w:360,h:576,regionWelcome:show};
 let x,clipY,lastX,firstX,wake;
 const c={
  globalAlpha:1,save(){},restore(){},beginPath(){},clip(){},stroke(){},rotate(){},scale(){},drawImage(){},
  translate(px,py){x=px;a.ok(py>=clipY,'the feet stay below the surface');},
  rect(l,t,w,h){clipY=t+h;},
  ellipse(...args){wake=args;}
 };
 for(let i=15;i<158;i++){
  sc.phase=i/24;x=clipY=wake=undefined;
  api.welcome(sc,c,s);
  a.ok(Math.abs(clipY-api.welcomeFoot(sc,show)*sc.h)<1e-6);
  a.ok(Math.abs(wake[0]-x)<.01&&Math.abs(wake[1]-clipY)<1);
  if(lastX!==undefined)a.ok(x>=lastX&&x-lastX<1.5);
  firstX??=x;lastX=x;
 }
 a.ok(lastX-firstX>70);
 a.equal(JSON.stringify(s),initial);
 s.settings.reducedMotion=true;sc.phase=2;x=undefined;api.welcome(sc,c,s);
 a.equal(sc.regionWelcome,null);a.equal(x,undefined);
});

test('Elephantotis drops under the existing canopy without a second roof sprite, mirrored or upright',()=>{
 const api=vm.runInNewContext(fs.readFileSync(web+'first-morning.js','utf8')+'\nForestFirstMorning',{Forest:F});
 for(const flip of [false,true]){
  const site={id:'bamboo-decor-leaf-canopy-1',x:1.55,y:-1.04,flip};
  const s={settings:{},world:{bambooDecor:{items:[site]}}};
  const v={id:'guest',species:'neolbi',pet:{},debut:{...site,seen:1}};
  const c=createCanvas(360,576).getContext('2d'),sc={w:360,h:576,phase:.5,tickAt:0,display:{},
   petSize:()=>40,clipForPick(ctx,path){ctx.beginPath();path(ctx);ctx.clip();}};
  const pos={x:site.x,y:site.y+.04};
  const draw=()=>api.regionalEntrance(sc,c,s,v,pos,()=>{});
  draw();const start=sc.display.guest.y;
  v.debut.seen=2;draw();
  a.ok(start<site.y-.03&&sc.display.guest.y>=site.y-.01);
  v.debut.seen=6;draw();
  a.ok(F.Space.distance(sc.display.guest,pos)<.001);
 }
});
