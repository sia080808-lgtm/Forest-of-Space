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
 const scene=vm.runInNewContext(fs.readFileSync(web+'scene.js','utf8')+'\nForestScene.prototype',{Forest:F});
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
