// 1.3.201 멀리서 볼 때의 배경 버퍼 (user: "줌 아웃했을 때는 렉 걸릴 수 밖에 없는 구조인가")
const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const web=path.join(__dirname,'../../app/src/main/assets/web/');
const Far=require(web+'far-cache.js');

// 호출을 적어 두는 가짜 그림판. 변환은 진짜 캔버스와 같은 식으로 곱한다.
class Ink{
 constructor(canvas,log,name){this.canvas=canvas;this.log=log;this.name=name;this.m=[1,0,0,1,0,0];this.stack=[];this.globalAlpha=1;this.fillStyle='#000000';}
 note(kind,...args){this.log.push({on:this.name,kind,args});}
 save(){this.stack.push([this.m.slice(),this.globalAlpha,this.fillStyle]);this.note('save');}
 restore(){const q=this.stack.pop();if(q){this.m=q[0];this.globalAlpha=q[1];this.fillStyle=q[2];}this.note('restore');}
 transform(a2,b2,c2,d2,e2,f2){const [A,B,C,D,E,F]=this.m;this.m=[A*a2+C*b2,B*a2+D*b2,A*c2+C*d2,B*c2+D*d2,A*e2+C*f2+E,B*e2+D*f2+F];}
 translate(x,y){this.transform(1,0,0,1,x,y);}
 scale(x,y){this.transform(x,0,0,y,0,0);}
 rotate(t){this.transform(Math.cos(t),Math.sin(t),-Math.sin(t),Math.cos(t),0,0);}
 setTransform(a2,b2,c2,d2,e2,f2){this.m=typeof a2==='object'?[a2.a,a2.b,a2.c,a2.d,a2.e,a2.f]:[a2,b2,c2,d2,e2,f2];}
 getTransform(){const [A,B,C,D,E,F]=this.m;return {a:A,b:B,c:C,d:D,e:E,f:F};}
 beginPath(){}rect(){}clip(){this.note('clip');}
 clearRect(...q){this.note('clearRect',...q);}
 drawImage(...q){this.note('drawImage',...q);}
 fillRect(...q){this.note('fillRect',...q);}
 fill(){this.note('fill');}
 createLinearGradient(){return {addColorStop(){}};}
 measureText(text){return {width:text.length*6};}
}

test('1.3.201: the blank context keeps the same transform and state as a real one and paints nothing',()=>{
 const log=[],real=new Ink({width:10,height:10},log,'real'),blank=Far.blank(real);
 const script=c=>{
  c.setTransform(2,0,0,2,5,7);c.save();c.translate(10,20);c.scale(-1,.5);c.rotate(.3);c.transform(1,0,-.2,1,3,4);
  c.globalAlpha*=.5;c.save();c.globalAlpha=.1;c.fillStyle='#fff';c.restore();
  c.drawImage({},1,2,3,4);c.fillRect(0,0,5,5);c.beginPath();c.rect(0,0,1,1);c.fill();
  const g=c.createLinearGradient(0,0,1,1);g.addColorStop(0,'#000');
  return {m:c.getTransform(),alpha:c.globalAlpha,style:c.fillStyle};
 };
 const want=script(real),painted=log.length;
 const got=script(blank);
 for(const k of 'abcdef')a.ok(Math.abs(got.m[k]-want.m[k])<1e-9,k);
 a.equal(got.alpha,want.alpha);a.equal(got.style,want.style);
 a.equal(log.length,painted,'아무것도 그리지 않는 그림판은 진짜 그림판을 부르지 않는다');
 blank.restore();
 const back=blank.getTransform();
 a.deepEqual([back.a,back.d,back.e,back.f],[2,2,5,7]);
 a.equal(blank.globalAlpha,1);
 blank.restore();blank.restore();                     // 더 꺼낼 것이 없어도 조용하다
 blank.reset();a.equal(blank.getTransform().a,1);
 a.equal(blank.measureText('가나다').width,18);
 a.equal(blank.getImageData(0,0,2,3).data.length,24);
 a.equal(blank.canvas,real.canvas);
 // 메서드 목록을 읽을 수 없는 그림판(검사용 Proxy)에서 만들어도 그리는 메서드가 빠지지 않는다
 const proxy=new Proxy({},{get:(_,k)=>k==='getTransform'?()=>({a:1,b:0,c:0,d:1,e:0,f:0}):()=>{}});
 const bare=Far.blank(proxy);
 for(const name of ['drawImage','fill','stroke','ellipse','arc','clip','fillRect','quadraticCurveTo','bezierCurveTo','closePath','fillText'])a.equal(typeof bare[name],'function',name);
 bare.save();bare.translate(2,3);bare.drawImage({},0,0);bare.restore();
 a.equal(bare.getTransform().e,0);
});

test('1.3.201: the relay sends the same drawing code to whichever context is aimed',()=>{
 const log=[],one=new Ink({width:4},log,'one'),two=new Ink({width:8},log,'two'),r=Far.relay(one);
 const paint=()=>{r.save();r.translate(3,4);r.drawImage({},0,0);r.drawImage({},0,0,2,2);r.drawImage({},0,0,1,1,5,5,2,2);r.restore();};
 paint();r.t=two;paint();
 a.deepEqual(log.filter(q=>q.kind==='drawImage').map(q=>[q.on,q.args.length]),[['one',3],['one',5],['one',9],['two',3],['two',5],['two',9]]);
 r.globalAlpha=.25;a.equal(two.globalAlpha,.25);a.equal(one.globalAlpha,1);
 a.equal(r.canvas.width,8);
 r.onLeafTear=()=>1;a.equal(r.onLeafTear(),1);         // 그리는 코드가 붙여 두는 값도 그대로 따라간다
 r.t=Far.blank(one);const before=log.length;paint();a.equal(log.length,before);
 a.equal(r.getTransform().a,1);
});

// 장면이 부르는 차례 그대로 한 장을 흉내 낸다
function world(){
 const log=[],canvases=[];
 globalThis.CanvasRenderingContext2D=Ink;
 globalThis.document={createElement(){const cv={width:0,height:0,id:'buffer'+canvases.length};cv.ctx=new Ink(cv,log,cv.id);cv.getContext=()=>cv.ctx;canvases.push(cv);return cv;}};
 const screen={width:200,height:400,id:'screen'},main=new Ink(screen,log,'screen');
 const scene={camera:{z:.3,cx:1,cy:1,bottom:0,overview:true},vw:100,vh:200,paused:false};
 const state={mode:'game'};
 const far=Far.create();
 const layers=Array.from({length:50},(_,i)=>({at:i/10,still:i%5!==0,name:'plant'+i,box:[0,0,1,1]}));
 const frame=()=>{
  log.length=0;
  const live=far.begin(scene,main,state);
  if(!live){main.drawImage('direct');return {live:false,log:[...log]};}
  const c=live.ctx,enter=()=>{c.save();c.translate(1,1);c.beginPath();c.rect(0,0,1,1);c.clip();};
  live.reenter=enter;
  enter();c.drawImage('land-a');
  for(const i of [1,2,3]){live.split(i);c.drawImage('ferns-'+i);}
  live.split(4);c.drawImage('land-b');c.restore();
  live.part(5);enter();c.drawImage('ground');c.restore();
  const still=live.layers(layers,enter,layer=>c.drawImage(layer.name));
  live.present();
  enter();c.drawImage('friend');c.restore();
  live.end();
  return {live:true,still,log:[...log]};
 };
 return {far,frame,scene,main,layers,canvases,log,state};
}
const GROUND=['land-a','ferns-1','ferns-2','ferns-3','land-b','ground'];
const drawn=(log,on)=>log.filter(q=>q.kind==='drawImage'&&(!on||on(q.on))).map(q=>typeof q.args[0]==='string'?q.args[0]:'<buffer>');

test('1.3.201: a still camera paints the background once, then refreshes it in pieces over a few frames',()=>{
 const {far,frame,scene,layers,canvases}=world();
 try{
  a.equal(frame().live,false,'카메라가 막 자리 잡은 첫 장은 예전처럼 바로 그린다');
  const full=frame();
  a.equal(full.live,true);a.equal(far.fulls,1);
  const stillNames=layers.filter(q=>q.still).map(q=>q.name);
  a.deepEqual(drawn(full.log,on=>on.startsWith('buffer')),[...GROUND,...stillNames],'통째로 새로 그리는 장: 배경이 차례대로 버퍼에 들어간다');
  a.deepEqual(drawn(full.log,on=>on==='screen'),['<buffer>','friend'],'화면에는 버퍼 한 장과 친구만');
  a.equal(full.still.length,stillNames.length);
  // 한 바퀴: 조각마다 정확히 한 번씩 버퍼에 들어간다
  const cycle=Far.PARTS+Far.sliceCount(stillNames.length),seen=[];let peak=0;
  for(let i=0;i<cycle;i++){
   const f=frame(),inked=drawn(f.log,on=>on.startsWith('buffer'));
   a.deepEqual(drawn(f.log,on=>on==='screen'),['<buffer>','friend'],'매 장 화면에는 버퍼와 친구');
   seen.push(...inked);peak=Math.max(peak,inked.length);
   a.equal(far.complete,true);
  }
  a.deepEqual(seen,[...GROUND,...stillNames],'한 바퀴에 빠짐도 겹침도 없다');
  a.ok(peak<=Math.ceil(stillNames.length/Far.sliceCount(stillNames.length))+1,'어느 한 장에 몰리지 않는다');
  a.equal(far.fulls,1,'도는 동안 통째로 다시 그리지 않는다');
  const next=frame();
  a.deepEqual(drawn(next.log,on=>on.startsWith('buffer')),['land-a'],'다음 바퀴가 처음부터 이어진다');
  // 식생 목록이 도는 중에 바뀌어도 같은 풀을 두 번 그리거나 빼먹지 않는다
  const again=[];for(let i=1;i<Far.PARTS;i++)frame();    // 고사리 세 묶음, 나머지 지형, 땅 위의 것
  layers.splice(7,1);
  for(let i=0;i<Far.sliceCount(stillNames.length);i++)again.push(...drawn(frame().log,on=>on.startsWith('buffer')));
  a.deepEqual(again,layers.filter(q=>q.still).map(q=>q.name));
  // 카메라가 움직이면 그 장은 바로 그리고, 멈춘 다음 장에 통째로 새로 그린다
  scene.camera.cy=1.2;
  a.equal(frame().live,false);
  a.equal(frame().live,true);a.equal(far.fulls,2);
  // 가까이 보거나 꾸미는 중에는 쓰지 않는다
  scene.camera.z=1;a.equal(frame().live,false);a.equal(far.front,null,'버퍼를 내려놓는다');
  scene.camera.z=.3;scene.editing=true;a.equal(frame().live,false);
  scene.editing=false;frame();a.equal(frame().live,true);
  a.ok(canvases.every(cv=>cv.ctx.stack.length===0),'버퍼의 save와 restore가 짝이 맞는다');
 }finally{delete globalThis.CanvasRenderingContext2D;delete globalThis.document;}
});

test('1.3.201: the scene routes the background through the buffer and skips what is off screen',()=>{
 const scene=fs.readFileSync(web+'scene.js','utf8');
 a.match(scene,/this\.farLive=true;\s*try\{this\.draw\(this\.dt\);\}finally\{this\.farLive=false;\}/,'평소 프레임에서만 쓴다(사진·녹화·미리 그리기는 예전대로)');
 a.match(scene,/const far=this\.farLive&&globalThis\.ForestFarCache\?\(this\.far\?\?=ForestFarCache\.create\(\)\)\.begin\(this,target,this\.state\(\)\):null;/);
 a.match(scene,/this\.ctx=target;this\.farFrame=null;far\?\.end\(\);target\.restore\(\);/);
 a.match(scene,/far\?\.part\(5\);\s*enter\(\);this\.drawFootpathGrass/);
 a.match(scene,/globalThis\.ForestRegionalArt\?\.south\?\.ferns[^\n]*\n\s*this\.farFrame\?\.split\(4\);/);
 a.match(fs.readFileSync(web+'regional-art.js','utf8'),/if\(far&&index%third===0\)far\.split\(1\+index\/third\);/);
 a.equal(Far.PARTS,6);
 a.match(scene,/stillLayers=far\.layers\(vegetation,enter,layer=>layer\.paintMeadow\(\),this\.clusterFrame\)\.filter\(layer=>layer\.box\);\s*far\.present\(\);\s*enter\(\);/);
 a.match(scene,/if\(stillLayers&&layer\.still\)continue;/);
 a.match(scene,/repaintInFront\(c,layers,depth,x0,y0,x1,y1,w,h\)\{/);
 a.match(scene,/const shown=carry\|\|overlapsView\(view,pos\.x-\.45,pos\.y-\.7,pos\.x\+\.45,pos\.y\+\.35\),screenInk=this\.ctx;\s*if\(!shown\)this\.ctx=this\.unseenInk\(c\);/);
 a.match(scene,/this\.ctx=screenInk;/);
 a.match(scene,/if\(!hit&&!overlapsView\(view,x-\.12,y-\.09,x\+\.12,y\+\.09\)\)continue;/,'화면 밖 낙엽');
 for(const page of ['index.html','wallpaper.html']){
  const html=fs.readFileSync(web+page,'utf8');
  a.ok(html.indexOf('far-cache.js')>0&&html.indexOf('far-cache.js')<html.indexOf('"scene.js"'),page);
 }
});

test('cached leaves skip only paint-only callbacks and keep per-frame hit registration',()=>{
 const {frame,layers}=world();
 try{
  let leaves=0,masks=0;
  Object.defineProperty(layers[1],'name',{get(){leaves++;return 'leaf';}});
  Object.defineProperty(layers[2],'name',{get(){masks++;return 'touch';}});
  layers[1].paintOnly=true;
  frame();frame();
  a.deepEqual([leaves,masks],[1,1]);
  const count=Far.PARTS+Far.sliceCount(layers.filter(l=>l.still).length);
  for(let i=0;i<count;i++)frame();
  a.deepEqual([leaves,masks],[2,count+1]);
 }finally{delete globalThis.CanvasRenderingContext2D;delete globalThis.document;}
});

test('individual brush strokes preserve hit order and split at actors and live layers',()=>{
 const {scene,main,canvases,log}=world();
 try{
  const groups=new Far.PlantRows(),state={mode:'game',settings:{},weather:{},individuals:[{active:true,x:.8,y:3}]};
  Object.assign(scene,{canvas:main.canvas,w:360,h:576,phase:1});
  scene.camera.scale=.32;
  const begin=()=>groups.begin(scene,state);
  const hits=[],plants=Array.from({length:10},(_,i)=>({
   at:i*.01,still:true,cluster:true,box:[.25,-.14,.55,.1],
   paintMeadow(c,t){groups.plant(c,t,10+i,20,1,.03);c.globalAlpha=.5;c.drawImage('leaf'+i,0,0);},
   onReuse(){hits.push(i);}
  }));
  a.ok(begin());
  a.equal(groups.clearOfFriends(.8,3.05),false);
  a.equal(groups.clearOfFriends(.3,3.05),true);
  a.equal(groups.paint(plants,0,main),10);
  a.equal(canvases.length,0);
  const order=plants.map((_,i)=>i);
  a.deepEqual(hits,order);
  hits.length=0;log.length=0;
  scene.camera.cy+=.1;scene.phase+=.05;main.translate(3,4);begin();
  a.equal(groups.paint(plants,0,main),10);
  a.deepEqual(drawn(log),order.map(i=>'leaf'+i));
  a.deepEqual(main.m,[1,0,0,1,3,4]);
  a.equal(main.globalAlpha,1);
  a.deepEqual(hits,order);
  a.equal(groups.paint(plants,0,main,.02),3);
  a.equal(groups.paint(plants,0,main,.02,true),2);
  plants[4].still=false;
  a.equal(groups.paint(plants,0,main),4);
  a.equal(canvases.length,0);
  scene.camera.z=1;a.equal(begin(),false);
  scene.camera.z=.3;scene.editing=true;a.equal(begin(),false);
 }finally{delete globalThis.CanvasRenderingContext2D;delete globalThis.document;}
});

test('adjacent stems follow opposite gusts around their own roots without cached sprites',()=>{
 const {scene,main,canvases}=world();
 try{
  const rows=new Far.PlantRows(),state={mode:'game',individuals:[]};
  main.translate(16,5);main.scale(.5,.5);
  let wind=.08;
  const poses=[],leaves=[1,-1].map((dir,i)=>({at:1+i*.002,still:true,cluster:true,
   paintMeadow(c,t){
    rows.plant(c,t,100+i*20,30,1,wind*dir);
    poses.push([c.m[2],c.m[4],c.m[5]]);
    c.drawImage('leaf',0,0);
   }}));
  for(const t of [0,.04,.9]){
   scene.phase=t;
   a.ok(rows.begin(scene,state));
   a.equal(rows.paint(leaves,0,main),2);
   wind=-wind;
  }
  a.deepEqual(poses,[[-.04,66,20],[.04,76,20],[.04,66,20],[-.04,76,20],[-.04,66,20],[.04,76,20]]);
  a.equal(canvases.length,0);
 }finally{delete globalThis.CanvasRenderingContext2D;delete globalThis.document;}
});

test('vertical panning scrolls only still foliage, clips new edges and resets on zoom or stop',()=>{
 const {scene,main,far,frame,canvases,layers}=world();
 try{
  const cam=Object.assign(scene.camera,{ty:0,height:200,scale:1});
  const move=y=>{cam.ty=y;cam.cy=1-y/200;return frame();};
  frame();frame();
  const start=move(-1);
  a.ok(far.pan&&!far.reuse);
  a.deepEqual(drawn(start.log,n=>n==='screen'),[...GROUND,'<buffer>','friend']);
  a.ok(drawn(start.log,n=>n.startsWith('buffer')).every(n=>n.startsWith('plant')));
  let picked=0;
  layers[1].box=[0,.3,1,.4];layers[1].onReuse=()=>picked++;
  const down=move(-7);
  a.ok(far.reuse);a.equal(far.shift,-12);a.equal(picked,1);
  const screen=drawn(down.log,n=>n==='screen');
  a.ok(!screen.includes('plant1')&&screen.includes('plant2'));
  a.equal(screen.at(-1),'friend');
  const up=move(4);
  a.equal(far.shift,10);a.ok(far.reuse);
  a.ok(!drawn(up.log,n=>n==='screen').includes('plant1'));
  move(70);a.equal(far.reuse,false);
  frame();a.ok(far.complete&&!far.pan);
  cam.z=.29;a.equal(frame().live,false);
  a.equal(far.anchor,null);a.equal(canvases.length,2);
  a.ok([main,...canvases.map(cv=>cv.ctx)].every(ctx=>ctx.stack.length===0));
 }finally{delete globalThis.CanvasRenderingContext2D;delete globalThis.document;}
});

test('wind and live wallpaper never replay sliced or shifted movement',()=>{
 const {state,scene,frame,far}=world();
 try{
  Object.assign(scene.camera,{ty:0,height:200,scale:1});
  state.weather={wind:0};state.settings={reducedMotion:false};
  frame();a.ok(frame().live);
  state.weather.wind=35;
  a.equal(frame().live,false);a.equal(far.front,null);
  for(let i=0;i<12;i++){
   scene.camera.cy+=.01;scene.camera.ty-=2;
   a.equal(frame().live,false);
  }
  state.weather.wind=0;scene.liveWallpaper=true;
  frame();a.equal(frame().live,false);
  state.settings.reducedMotion=true;
  frame();a.ok(frame().live);
 }finally{delete globalThis.CanvasRenderingContext2D;delete globalThis.document;}
});
