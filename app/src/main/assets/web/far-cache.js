(function(root,factory){const api=factory();if(typeof module==='object')module.exports=api;else root.ForestFarCache=api;})(globalThis,function(){
'use strict';
// 1.3.201 멀리서 볼 때의 배경 버퍼 (user: "줌 아웃했을 때는 렉 걸릴 수 밖에 없는 구조인가").
// 가장 멀리 물러난 화면은 기본 배율보다 세계를 열두 배 넓게 보여 주고, 풀·억새·대나무·낙엽을 매 장 하나씩 다시
// 그렸다(한 장에 그리기 호출 7천~1만 번, 기본 배율의 두세 배). 화소 수는 같으므로 늘어난 것은 물건 수뿐이다.
//
// 그래서 멀리서 볼 때(카메라가 멈춰 있을 때)는 움직이지 않는 배경을 화면 크기 버퍼 한 장에 그려 두고 다시 쓴다.
//  · 배경 = 종이와 지형, 땅 위의 것들, 그리고 깊이 순서에 드는 식생 가운데 '가만한' 것(still).
//  · 버퍼는 몇 장에 걸쳐 조각조각 새로 그린다(지형 → 땅 위의 것 → 식생 몇 묶음). 한 바퀴 돌면 앞뒤 버퍼를 바꾼다.
//    그래서 배경은 한 바퀴(대여섯 장)에 한 번 움직이고, 어느 한 장이 유독 무거워지지 않는다.
//  · 친구와 동물, 날씨, 빛은 예전처럼 매 장 화면에 바로 그린다. 친구 앞에 선 식생은 그 친구 둘레만 다시 덧그린다.
// 그리는 코드는 그대로 돈다. 이번 장에 버퍼로 가지 않는 조각은 '아무것도 그리지 않는 그림판'(blank)으로 보내므로
// 판단·소리·터치 판정·관찰 기록은 매 장 그대로이고 캔버스 호출만 사라진다. 저장과 엔진은 건드리지 않는다.
const FAR_Z=.46;
// 배경을 나눠 그리는 조각: 0 바닥과 지형 · 1~3 남쪽 숲 고사리(세 묶음) · 4 나머지 지형 · 5 땅 위의 것들.
// 그 뒤로 식생 묶음이 이어진다.
const PARTS=6;
const STATE=['globalAlpha','globalCompositeOperation','fillStyle','strokeStyle','lineWidth','lineCap','lineJoin','miterLimit','lineDashOffset','font','textAlign','textBaseline','direction','shadowBlur','shadowColor','shadowOffsetX','shadowOffsetY','filter','imageSmoothingEnabled','imageSmoothingQuality'];
const DEFAULTS={globalAlpha:1,globalCompositeOperation:'source-over',fillStyle:'#000000',strokeStyle:'#000000',lineWidth:1,lineCap:'butt',lineJoin:'miter',miterLimit:10,lineDashOffset:0,font:'10px sans-serif',textAlign:'start',textBaseline:'alphabetic',direction:'ltr',shadowBlur:0,shadowColor:'rgba(0, 0, 0, 0)',shadowOffsetX:0,shadowOffsetY:0,filter:'none',imageSmoothingEnabled:true,imageSmoothingQuality:'low'};
const noop=()=>{};
// 그림판의 표준 메서드. 받은 그림판에서 목록을 읽을 수 없을 때(검사용 가짜 그림판)에도 빠지는 것이 없게 한다.
const METHODS=['arc','arcTo','beginPath','bezierCurveTo','clearRect','clip','closePath','drawFocusIfNeeded','drawImage','ellipse','fill','fillRect','fillText','isContextLost','lineTo','moveTo','putImageData','quadraticCurveTo','rect','roundRect','stroke','strokeRect','strokeText'];
const GRADIENT={addColorStop:noop},PATTERN={setTransform:noop};
function members(source){
 const out=new Map();
 for(let o=source;o&&o!==Object.prototype;o=Object.getPrototypeOf(o))for(const name of Object.getOwnPropertyNames(o)){
  if(name==='constructor'||out.has(name))continue;
  const d=Object.getOwnPropertyDescriptor(o,name);
  out.set(name,typeof d.value==='function'?'method':d.get||d.set?'accessor':'value');
 }
 return out;
}
// 아무것도 그리지 않는 그림판. 변환과 상태는 자바스크립트로 따라가서, 그리는 코드가 읽는 값(getTransform,
// globalAlpha)은 진짜 그림판과 같다. 캔버스로 넘어가는 호출은 하나도 없다.
function blank(source){
 const n={canvas:source?.canvas??null,_a:1,_b:0,_c:0,_d:1,_e:0,_f:0,_stack:[],_dash:[]};
 for(const name of METHODS)n[name]=noop;
 for(const [name,kind] of members(source))if(kind==='method')n[name]=noop;
 Object.assign(n,DEFAULTS);
 n.save=function(){
  const q=[this._a,this._b,this._c,this._d,this._e,this._f];
  for(let i=0;i<STATE.length;i++)q.push(this[STATE[i]]);
  this._stack.push(q);
 };
 n.restore=function(){
  const q=this._stack.pop();if(!q)return;
  this._a=q[0];this._b=q[1];this._c=q[2];this._d=q[3];this._e=q[4];this._f=q[5];
  for(let i=0;i<STATE.length;i++)this[STATE[i]]=q[6+i];
 };
 n.reset=function(){this._stack.length=0;this._dash=[];this._a=1;this._b=0;this._c=0;this._d=1;this._e=0;this._f=0;Object.assign(this,DEFAULTS);};
 n.translate=function(x,y){this._e+=this._a*x+this._c*y;this._f+=this._b*x+this._d*y;};
 n.scale=function(x,y){this._a*=x;this._b*=x;this._c*=y;this._d*=y;};
 n.transform=function(a,b,c,d,e,f){
  const A=this._a,B=this._b,C=this._c,D=this._d;
  this._a=A*a+C*b;this._b=B*a+D*b;this._c=A*c+C*d;this._d=B*c+D*d;this._e+=A*e+C*f;this._f+=B*e+D*f;
 };
 n.rotate=function(t){const k=Math.cos(t),s=Math.sin(t);this.transform(k,s,-s,k,0,0);};
 n.setTransform=function(a,b,c,d,e,f){
  if(a&&typeof a==='object'){const m=a;a=m.a;b=m.b;c=m.c;d=m.d;e=m.e;f=m.f;}
  else if(a===undefined){a=1;b=0;c=0;d=1;e=0;f=0;}
  this._a=a;this._b=b;this._c=c;this._d=d;this._e=e;this._f=f;
 };
 n.resetTransform=function(){this.setTransform(1,0,0,1,0,0);};
 n.getTransform=function(){
  const q=[this._a,this._b,this._c,this._d,this._e,this._f];
  return typeof DOMMatrix==='function'?new DOMMatrix(q):{a:q[0],b:q[1],c:q[2],d:q[3],e:q[4],f:q[5]};
 };
 n.createLinearGradient=n.createRadialGradient=n.createConicGradient=()=>GRADIENT;
 n.createPattern=()=>PATTERN;
 n.measureText=text=>source?.measureText?source.measureText(text):{width:0};
 n.setLineDash=function(list){this._dash=[...(list||[])];};
 n.getLineDash=function(){return [...this._dash];};
 n.isPointInPath=n.isPointInStroke=()=>false;
 n.getImageData=n.createImageData=(x,y,w,h)=>{
  const width=Math.max(1,Math.abs((h===undefined?x:w)|0)),height=Math.max(1,Math.abs((h===undefined?y:h)|0));
  return {width,height,data:new Uint8ClampedArray(4*width*height)};
 };
 n.getContextAttributes=()=>({});
 return n;
}
// 한 그림판처럼 쓰이면서 받는 쪽(t)을 바꿀 수 있는 그림판. 그리는 코드가 붙잡아 둔 `c`가 이것이면, 같은 코드가
// 화면에도, 버퍼에도, 아무것도 그리지 않는 그림판에도 그릴 수 있다.
function relay(source){
 const r={t:source};
 for(const [name,kind] of members(source)){
  if(kind==='method')r[name]=(...a)=>r.t[name](...a);
  else Object.defineProperty(r,name,{get(){return r.t[name];},set(v){r.t[name]=v;},enumerable:true,configurable:true});
 }
 // 가장 자주 불리는 것들은 인자를 펼치지 않는다
 r.save=()=>r.t.save();r.restore=()=>r.t.restore();r.beginPath=()=>r.t.beginPath();r.closePath=()=>r.t.closePath();
 r.translate=(x,y)=>r.t.translate(x,y);r.scale=(x,y)=>r.t.scale(x,y);r.rotate=a=>r.t.rotate(a);
 r.moveTo=(x,y)=>r.t.moveTo(x,y);r.lineTo=(x,y)=>r.t.lineTo(x,y);
 r.transform=(a,b,c,d,e,f)=>r.t.transform(a,b,c,d,e,f);
 r.drawImage=function(i,a,b,c,d,e,f,g,h){
  const n=arguments.length;
  return n===3?r.t.drawImage(i,a,b):n===5?r.t.drawImage(i,a,b,c,d):r.t.drawImage(i,a,b,c,d,e,f,g,h);
 };
 return r;
}
function canvasOf(width,height){
 const cv=typeof document!=='undefined'?document.createElement('canvas'):null;
 if(!cv)return null;
 cv.width=width;cv.height=height;return cv;
}
function sliceCount(n){return n<40?1:n<160?2:n<360?3:4;}
// Cache only consecutive plants in painter's order. World coordinates survive
// a pinch, unlike the full-screen buffers. No characters or contact animation
// go into the tiles. RepaintInFront still sees every original layer.
const TILE_PIXELS=3*1024*1024, MAX_TILES=64;
class Clusters{
 constructor(){this.tiles=new Map();this.pixels=0;this.frame=0;}
 begin(scene,s,cal){
  const {camera,assets}=scene;
  if(!camera||camera.z>=.54||!canBuffer(scene,s))return false;
  const k=camera.scale*scene.canvas.width/scene.vw;
  const stamp=[cal.id,s.layoutRevision,scene.regionalLite,s.settings.reducedMotion,
   s.weather.kind,Math.floor(cal.into/48),scene.w,scene.h].join('|');
  if(this.assets!==assets||this.world!==s.deviceId||this.stamp!==stamp){
   this.tiles.clear();this.pixels=0;this.assets=assets;this.world=s.deviceId;this.stamp=stamp;
  }
  this.frame++;this.hits=this.baked=0;
  // Keep individual strokes beside a friend. Never add an actor to a tile.
  this.near=[];
  for(const p of s.individuals)if(p.active){
   const q=scene.display?.[p.id]||p;
   if(q.y<.1||q.y>2.25)this.near.push(q);
  }
  this.time=scene.phase;this.w=scene.w;this.h=scene.h;
  this.scale=Math.min(1.25,Math.max(.625,Math.round(k*8)/8));
  this.close=camera.z>=.46;
  this.budget=540000;
  return true;
 }
 clearOfFriends(x,y){
  for(const p of this.near)if(Math.abs(x-p.x)<.22&&Math.abs(y-p.y)<.19)return false;
  return true;
 }
 row(list,start,end,c){
  const root=c.getTransform(),alpha=c.globalAlpha;
  try{
   for(let i=start;i<end;i++){
    c.globalAlpha=alpha;
    list[i].paintMeadow(c,root);
   }
  }finally{c.setTransform(root);c.globalAlpha=alpha;}
 }
 plant(c,t,x,y,dir,lean){
  c.setTransform(t.a*dir,t.b*dir,t.c-t.a*lean,t.d-t.b*lean,t.e+t.a*x+t.c*y,t.f+t.b*x+t.d*y);
 }
 // 'before' is the next actor's depth in the live pass or the exclusive
 // boundary of this slice in the background pass. Never reorder across it.
 paint(list,start,c,before=Infinity,exclusive=false){
  const first=list[start],step=this.close?36:8,band=Math.floor(first.at*step);
  let end=start,key='',wind=0,left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;
  for(;end<list.length&&end-start<(this.close?5:20);end++){
   const p=list[end];
   if(!p.cluster||!p.still||Math.floor(p.at*step)!==band||
      (exclusive?p.at>=before:p.at>before))break;
   const b=p.tileBox||p.box;
   left=Math.min(left,b[0]);top=Math.min(top,b[1]);right=Math.max(right,b[2]);bottom=Math.max(bottom,b[3]);
   wind+=p.sway;key+=p.cluster+';';
  }
  const count=end-start;
  if(count<2)return 0;
  // A short or sparse row still shares a single transform stack. No bitmap
  // allocation is needed in this path, including on a first, rapid pinch.
  const direct=()=>{
   this.row(list,start,end,c);
   for(let i=start;i<end;i++)list[i].onReuse?.();
   return count;
  };
  if(count<(this.close?3:7))return direct();
  wind/=count;
  let tile=this.tiles.get(key);
  const age=tile?this.time-tile.time:Infinity;
  if(!tile||tile.ink.isContextLost?.()||tile.scale<this.scale*.84||age<0||age>.85||Math.abs(wind-tile.wind)>.065){
   // Stagger refreshes. When over budget draw the originals for this frame.
   const k=this.scale,x=Math.floor(left*this.w*k)-2,y=Math.floor(top*this.h*k)-2;
   const w=Math.ceil(right*this.w*k)-x+2,h=Math.ceil(bottom*this.h*k)-y+2,n=w*h;
   if(n>this.budget||n>270000||n>count*15500||n<=0||this.baked>=6)return direct();
   if(tile){this.pixels-=tile.n;this.tiles.delete(key);}
   while(this.tiles.size>=MAX_TILES||this.pixels+n>TILE_PIXELS){
    const [id,old]=this.tiles.entries().next().value;
    // Do not churn a full cache while the same dense stand stays on screen.
    if(this.frame-old.used<=1)return direct();
    this.tiles.delete(id);this.pixels-=old.n;
   }
   const image=tile?.image.width===w&&tile.image.height===h?tile.image:canvasOf(w,h);
   const ink=image?.getContext('2d');
   if(!ink||ink.isContextLost?.())return direct();
   if(tile?.image===image){ink.setTransform(1,0,0,1,0,0);ink.clearRect(0,0,w,h);}
   ink.setTransform(k,0,0,k,-x,-y);
   ink.imageSmoothingQuality=c.imageSmoothingQuality;
   this.row(list,start,end,ink);
   tile={image,ink,n,scale:k,x:x/k,y:y/k,width:w/k,height:h/k,wind,time:this.time};
   this.pixels+=n;this.budget-=n;this.baked++;
  }else{this.tiles.delete(key);this.hits++;}
  this.tiles.set(key,tile);tile.used=this.frame;
  // Shear the group around its roots between refreshes, not around the screen.
  const delta=wind-tile.wind;
  if(delta){c.save();c.transform(1,0,-delta,1,delta*first.at*this.h,0);}
  c.drawImage(tile.image,tile.x,tile.y,tile.width,tile.height);
  if(delta)c.restore();
  for(let i=start;i<end;i++)list[i].onReuse?.();
  return count;
 }
}
function canBuffer(scene,state){
 return state?.mode==='game'&&!scene.paused&&!scene.inspector&&!scene.editing&&!scene.recording&&
  !scene.carry&&!scene.shopPreview&&!scene.restorePreview&&!scene.facilityPreview&&!scene.streamPreview?.active&&
  !scene.moduleBatch&&!scene.decorRestoreBatch&&!scene.objectExpansionPreview&&!scene.firstMorning;
}
class Far{
 constructor(){this.key='';this.complete=false;this.step=-1;this.cuts=[];this.frames=0;this.fulls=0;}
 // 이번 장에 버퍼를 쓸지 정한다. 쓰지 않으면 null(예전처럼 화면에 바로 그린다).
 begin(scene,main,state){
  const cam=scene.camera,cv=main?.canvas;
  const ok=cv&&cam&&cam.z<FAR_Z&&canBuffer(scene,state)&&
   typeof CanvasRenderingContext2D==='function'&&main instanceof CanvasRenderingContext2D;
  if(!ok){this.drop();return null;}
  const key=[cv.width,cv.height,scene.vw,scene.vh,cam.z,cam.cx,cam.cy,cam.bottom,cam.overview?1:0,scene.regionalLite?1:0].join('|');
  if(key!==this.key){
   // 카메라가 움직이는 동안에는 화면 기준 버퍼를 쓸 수 없다. 멈춘 첫 장에 통째로 새로 그린다.
   this.key=key;this.complete=false;this.step=-1;this.active=false;return null;
  }
  if(this.front?.width!==cv.width||this.front.height!==cv.height){
   this.front=canvasOf(cv.width,cv.height);this.back=canvasOf(cv.width,cv.height);this.complete=false;this.step=-1;
  }
  if(!this.front||!this.back)return null;
  if(this.main!==main){this.main=main;this.ctx=relay(main);this.nul=blank(main);}
  this.scale=cv.width/scene.vw;
  this.full=!this.complete;
  if(this.full){this.step=-1;this.fulls++;}
  else this.step++;
  this.frames++;
  this.ink=this.back.getContext('2d');
  this.ink.save();this.ink.setTransform(this.scale,0,0,this.scale,0,0);
  this.nul.reset();this.nul.setTransform(this.scale,0,0,this.scale,0,0);
  this.active=true;this.done=false;
  this.part(0);
  if(this.to===this.ink)this.ink.clearRect(0,0,scene.vw,scene.vh);
  return this;
 }
 // 이번 장에 버퍼로 갈 조각이면 버퍼로, 아니면 아무것도 그리지 않는 그림판으로.
 part(index){this.aim(this.full||this.step===index?this.ink:this.nul);}
 // 지형을 그리는 도중에 조각을 넘긴다. 열려 있던 세계 변환과 자르기를 닫고, 받는 쪽에서 다시 연다.
 split(index){
  const next=this.full||this.step===index?this.ink:this.nul;
  if(next===this.to||!this.reenter)return;
  this.ctx.restore();this.aim(next);this.reenter();
 }
 aim(target){this.to=target;this.ctx.t=target;}
 // 깊이 순서에 드는 식생 가운데 가만한 것들. 묶음은 깊이 값으로 나눠서, 한 바퀴 도는 사이 목록이 조금 바뀌어도
 // 같은 풀을 두 번 그리거나 빼먹지 않는다.
 layers(list,enter,paint,clusters){
  const c=this.ctx,still=list.filter(layer=>layer.still);
  if(this.full||this.step===0||!this.cuts){
   const n=sliceCount(still.length);this.cuts=[];
   for(let i=1;i<n;i++)this.cuts.push(still[Math.floor(still.length*i/n)]?.at??Infinity);
  }
  const window=this.step-PARTS,last=this.cuts.length;
  const inked=this.full||window>=0;
  this.aim(this.nul);enter();
  if(inked){this.aim(this.ink);enter();}
  for(let i=0;i<still.length;i++){
   const layer=still[i];
   let hit=this.full;
   if(!hit&&window>=0){
    let slot=0;while(slot<last&&layer.at>=this.cuts[slot])slot++;
    hit=slot===window;
   }
   // Only opt-in paint callbacks have no per-frame work such as hit masks or sightings.
   if(!hit&&clusters&&layer.onReuse){layer.onReuse();continue;}
   if(!hit&&layer.paintOnly)continue;
   if(hit&&clusters&&layer.cluster){
    const n=clusters.paint(still,i,this.ink,this.full?Infinity:this.cuts[window]??Infinity,true);
    if(n){i+=n-1;continue;}
   }
   this.aim(hit?this.ink:this.nul);
   paint(layer);
  }
  if(inked){this.aim(this.ink);c.restore();}
  this.aim(this.nul);c.restore();
  if(this.full||window>=last||!still.length&&this.step>=PARTS-1)this.done=true;
  return still;
 }
 // 버퍼를 화면에 옮기고, 이 뒤로는 화면에 바로 그린다
 present(){
  if(this.done){const old=this.front;this.front=this.back;this.back=old;this.complete=true;this.step=-1;}
  this.close();
  this.aim(this.main);
  this.main.save();this.main.setTransform(1,0,0,1,0,0);this.main.drawImage(this.front,0,0);this.main.restore();
 }
 close(){if(this.ink){this.ink.restore();this.ink=null;}}
 end(){this.close();if(this.ctx)this.ctx.t=this.main;this.active=false;}
 drop(){this.key='';this.complete=false;this.step=-1;this.active=false;this.front=this.back=null;this.main=null;this.ctx=this.nul=null;}
}
return {Clusters,FAR_Z,PARTS,STATE,blank,relay,sliceCount,Far,create:()=>new Far()};
});
