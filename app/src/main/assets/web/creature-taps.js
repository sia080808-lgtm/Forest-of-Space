/* 작은 생물 톡 치기. 호수를 톡 치면 송사리 떼가 흩어지듯, 다른 생물도 제 습성대로 반응한다.
   화면에서만 일어난다: 저장·난수·먹이·관찰 기록·보상은 건드리지 않고, 그림도 이미 있는 것만 움직인다.
   장면은 생물을 그릴 때마다 mark로 자리를 알리고, 진행 중인 반응이 있으면 돌려받아 자세에 얹는다. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object')module.exports=api;else root.ForestCreatureTaps=api;
})(globalThis,function(){
'use strict';
const TAU=2*Math.PI;
const clamp=x=>Math.max(0,Math.min(1,x));
const ease=x=>{const u=clamp(x);return u*u*(3-2*u);};
const dash=x=>1-(1-clamp(x))**3;
const hop=x=>{const u=clamp(x);return 4*u*(1-u);};
// 0에서 올라 머물렀다 0으로 돌아온다. 모든 반응은 제자리에서 시작해 제자리에서 끝난다.
const pulse=(t,a,b,c,d)=>ease((t-a)/(b-a))*(1-ease((t-c)/(d-c)));
const mix=(a,b,u)=>a+(b-a)*u;

// 반응이 이어지는 시간(초). 여기 없는 종류는 반응하지 않는다.
const SECONDS=Object.freeze({
 strider:3.4,tadpole:1.9,beetle:3.4,snail:3.7,dragonfly:2.8,mosquito:1.9,nymph:2.4,eggs:1.6,larva:3.2,pupa:3.2,
 frog:4.3,carp:4.8,catfish:4.6,'shore-bird':1.7,
 ant:1.7,'ant-nest':4.9,springtail:2.4,gnat:2.3,soilmite:2.5,rove:2.8,pillbug:5.9,
 hedgehog:3.8,squirrel:1.9,'land-snail':4,salamander:2.2,grasshopper:.75,
 butterfly:1.4,'flower-butterfly':1.6,caterpillar:2.3,chrysalis:2.2,cricket:.5,
 mouse:1.9,dudeogi:1.9,stick:3.4,gobi:3.3,bunting:2,lizard:1.4,
 'creek-kingfisher':1.3,'creek-minnow':1.7,'creek-crayfish':2.7,'creek-river-snail':3.8
});
// 달팽이: 껍데기 속으로 쏙 들어갔다가, 빼꼼 내다보고 천천히 나온다. 1이면 껍데기만 남는다.
const tuck=(t,life)=>ease(t/.42)*(1-.6*ease((t-life*.52)/.4))*(1-ease((t-life*.72)/(life*.27)));
// 이미 있는 효과음만 가까이에서 작게 쓴다.
const CUES=Object.freeze({
 frog:['creekDip',.62],beetle:['creekDip',.26],springtail:['leaf',.24],hedgehog:['hedgehogSniff',.7],
 'shore-bird':['buntingFlight',.4],'creek-kingfisher':['buntingFlight',.4],bunting:['buntingFlight',.68],
 gobi:['soil',.4],pillbug:['soil',.22],dudeogi:['leaf',.34],squirrel:['leaf',.3],mouse:['leaf',.2],
 'creek-crayfish':['creekDip',.3]
});
const RING_REACH=42,RING_PACE=.0032;

class Taps{
 constructor(){this.spots=[];this.active=new Map();this.phase=0;this.last=null;this.key=null;}
 begin(phase,key){
  if(this.key!==key||phase<this.phase){this.active.clear();this.last=null;this.key=key;}
  this.phase=phase;this.spots=[];
  for(const [id,q] of this.active)if(phase-q.at>=SECONDS[q.kind])this.active.delete(id);
  if(this.last&&phase-this.last.at>4)this.last=null;
 }
 get(kind,id){
  const q=this.active.get(kind+':'+id);
  if(!q)return null;
  q.age=this.phase-q.at;
  return q.age>=0?q:null;
 }
 // x·y는 세계 픽셀. water면 가까운 물결에도 반응하고, reach는 그 물결이 닿는 거리다.
 mark(kind,id,x,y,r=9,{water=false,reach=RING_REACH}={}){
  this.spots.push({kind,id,x,y,r,water,reach});
  return this.get(kind,id);
 }
 start(spot,x,y,delay=0){
  const key=spot.kind+':'+spot.id;
  if(!SECONDS[spot.kind]||this.active.has(key))return false;
  let seed=0;
  for(const ch of key)seed=(seed*31+ch.charCodeAt(0))>>>0;
  let dx=spot.x-x,dy=spot.y-y,d=Math.hypot(dx,dy);
  // 한가운데를 누르면 달아날 쪽을 생물마다 정해 둔다.
  if(d<3){const a=seed%628/100;dx=Math.cos(a);dy=Math.sin(a)*.5;d=Math.hypot(dx,dy);}
  this.active.set(key,{kind:spot.kind,id:spot.id,at:this.phase+delay,age:-delay,x,y,fromX:spot.x,fromY:spot.y,
   dx:dx/d,dy:dy/d,side:dx<0?-1:1,seed,data:{}});
  return true;
 }
 // 누른 자리에서 가장 가까운 생물 하나와, 물을 눌렀다면 물결이 닿는 생물들.
 touch(x,y,scale,water){
  const hit=[];let nearest=null,best=1;
  for(const spot of this.spots){
   const d=Math.hypot(spot.x-x,spot.y-y)/Math.max(spot.r,17/scale);
   if(d<best){best=d;nearest=spot;}
  }
  if(nearest&&this.start(nearest,x,y))hit.push(nearest);
  if(water)for(const spot of this.spots){
   const d=Math.hypot(spot.x-x,spot.y-y);
   if(spot!==nearest&&spot.water&&d<spot.reach&&this.start(spot,x,y,d*RING_PACE))hit.push(spot);
  }
  this.last={x,y,at:this.phase};
  return hit;
 }
}

/* 자세에 얹을 값. x·y는 옮길 거리(세계 픽셀), face가 있으면 그쪽을 본다. */
const still=()=>({x:0,y:0,face:0,angle:0,alpha:1,stretch:1,rate:1});
const MOVES={
 // 소금쟁이: 물 위를 세 번 끊어 미끄러졌다가 천천히 돌아온다.
 strider(q,m){
  const t=q.age,back=1-ease((t-2)/1.35);
  let far=0,slide=0;
  for(const [i,at] of [0,.36,.74].entries()){const u=dash((t-at)/.3);far+=15*u;slide+=(i%2?-7:5)*u;}
  m.x=(q.dx*far-q.dy*slide)*back;m.y=(q.dy*far*.7+q.dx*slide*.6)*back;
  m.face=(t<2?1:-1)*q.side;
 },
 tadpole(q,m){m.spread=4.2*ease(q.age/.22)*(1-ease((q.age-.5)/1.35));m.rate=2.4;},
 // 물방개: 거품을 남기고 잠수한다.
 beetle(q,m){
  const d=pulse(q.age,0,.5,2.2,3.3);
  m.x=q.dx*13*d;m.y=q.dy*6*d+3*d;m.alpha=1-.93*d;m.stretch=1-.3*d;m.rate=2;
 },
 // 물달팽이: 껍데기 속으로 쏙.
 snail(q,m){
  m.tuck=tuck(q.age,SECONDS.snail);m.hold=true;
 },
 // 잠자리: 직각으로 홱홱 꺾어 난 뒤 잠깐 멈췄다 돌아온다.
 dragonfly(q,m){
  const path=[[0,0,0],[.2,30,-9],[.45,14,-31],[.75,40,-24],[1.35,40,-25],[2.81,0,0]];
  const i=Math.max(1,path.findIndex(p=>p[0]>q.age)),a=path[i-1],b=path[i],u=ease((q.age-a[0])/(b[0]-a[0]));
  m.x=q.side*mix(a[1],b[1],u);m.y=mix(a[2],b[2],u);
 },
 mosquito(q,m){
  const e=pulse(q.age,0,.15,.9,1.85);
  m.x=q.side*(16+8*Math.sin(q.age*17))*e;m.y=(-13+7*Math.sin(q.age*23))*e;
 },
 nymph(q,m){m.y=6*pulse(q.age,0,.3,1.4,2.3);},
 eggs(q,m){m.stretch=1+.17*Math.sin(q.age*17)*Math.exp(-2.5*q.age);},
 // 장구벌레와 번데기: 몸을 접었다 펴며 가라앉는다.
 larva(q,m){
  const d=pulse(q.age,0,.6,2,3.1);
  m.y=8*d;m.alpha=1-.8*d;m.angle=1.05*Math.sin(q.age*19)*ease(q.age/.08)*(1-ease((q.age-.5)/.6));m.rate=3;
 },
 pupa(q,m){MOVES.larva(q,m);},
 // 일개미: 우뚝 섰다가 뱅글뱅글 헤맨다.
 ant(q,m){
  const u=clamp((q.age-.25)/1.35),a=u*TAU*2,e=Math.sin(Math.PI*u);
  m.x=q.side*9*Math.sin(a)*e;m.y=-4*(1-Math.cos(a))*e;
  m.face=u>0&&u<1?q.side*(Math.cos(a)<0?-1:1):0;m.rate=u>0?2:0;
 },
 // 뿌리날파리: 맴돌며 솟아오른다.
 gnat(q,m){
  const e=pulse(q.age,0,.35,1.2,2.25);
  m.x=11*Math.sin(q.age*8.5)*e;m.y=-17*e+3*Math.cos(q.age*13)*e;
 },
 soilmite(q,m){const d=pulse(q.age,0,.35,1.5,2.4);m.alpha=1-d;m.y=2.6*d;},
 // 쏙쏙이: 꽁무니를 번쩍 들어 겁주고는 잽싸게 물러난다.
 rove(q,m){
  m.raise=pulse(q.age,0,.24,.95,1.2);
  const e=ease((q.age-1.15)/.32)*(1-ease((q.age-1.75)/1));
  m.x=q.dx*21*e+.35*Math.sin(q.age*44)*m.raise;m.y=q.dy*7*e;m.face=q.age>1.12?(q.age<1.75?q.side:-q.side):0;m.rate=2.2;
 },
 // 돌돌이: 공처럼 말려 데구루루 구른다.
 pillbug(q,m){
  // 다 말린 다음 딱 한 바퀴 구르고, 그 자리에서 풀려 제 발로 돌아온다. 거리는 공의 둘레라 미끄러지지 않는다.
  m.curl=q.age<2.6;m.spin=q.side*dash((q.age-.74)/1.35)*(1-ease((q.age-3.4)/2.4));
  if(q.age>3.3)m.face=-q.side;
 },
 // 대벌레: 바람에 흔들리는 잔가지인 척한다.
 stick(q,m){m.angle=.34*Math.sin(q.age*6.2)*ease(q.age/.25)*Math.exp(-.9*q.age)*(1-ease((q.age-2.6)/.8));m.hold=true;},
 mouse(q,m){
  const e=ease((q.age-.42)/.35)*(1-ease((q.age-1.05)/.8));
  m.lift=11*hop(q.age/.38);m.x=q.side*21*e;m.run=q.age>.42&&(q.age<.8||q.age>1.05);
  m.face=q.age>.36?(q.age<1?q.side:-q.side):0;
 }
};
function move(q){
 const m=still();
 if(q)MOVES[q.kind]?.(q,m);
 return m;
}

function ringAt(c,x,y,age,power=1,size=11,life=.85){
 const u=age/life;
 if(u<=0||u>=1)return;
 c.save();c.globalAlpha*=(1-u)**1.4*power;
 for(const [ink,width,drop] of [['rgba(64,108,119,.5)',1.1,.7],['rgba(253,253,234,.95)',.75,0]]){
  c.strokeStyle=ink;c.lineWidth=width;
  c.beginPath();c.ellipse(x,y+drop,1.4+size*dash(u),(1.4+size*dash(u))*.4,0,0,TAU);c.stroke();
 }
 c.restore();
}
function bubbles(c,x,y,age,count,spread=7){
 for(let i=0;i<count;i++){
  const u=(age-i*.21)/1.05;
  if(u<=0||u>=1)continue;
  const r=(1+(i*7%3)*.42)*(.6+.5*u),px=x+Math.sin(i*2.7)*spread+Math.sin(u*5+i)*1.3,py=y-11*u;
  c.save();c.globalAlpha*=ease(u/.2)*ease((1-u)/.25);
  c.lineWidth=.72;c.strokeStyle='rgba(64,111,116,.6)';c.beginPath();c.arc(px+.25,py+.4,r,0,TAU);c.stroke();
  c.strokeStyle='rgba(249,250,232,.95)';c.beginPath();c.arc(px,py,r,Math.PI*.95,Math.PI*1.9);c.stroke();
  c.restore();
 }
}
function dust(c,x,y,age,ink='142,116,78',size=1,life=.75){
 const u=age/life;
 if(u<=0||u>=1)return;
 c.save();c.fillStyle=`rgba(${ink},1)`;
 for(let i=0;i<7;i++){
  const a=i/6*Math.PI,r=(5+i%3*3)*size*dash(u);
  c.globalAlpha=(1-u)*.5;c.beginPath();
  c.ellipse(x+Math.cos(a)*r*1.3,y-Math.sin(a)*r*.6,(1.5+i%2)*size*(1-.4*u),(1.1+i%2*.6)*size*(1-.4*u),0,0,TAU);c.fill();
 }
 c.restore();
}

// 물 위에 남는 자국. x·y는 지금 그리는 자리다.
function under(c,q,x,y){
 if(!q)return;
 const {kind,age,data}=q;
 if(kind==='strider'){
  data.prints??=[];
  for(const [i,at] of [0,.36,.74].entries())if(age>=at&&!data.prints[i])data.prints[i]={x,y,at};
  for(const p of data.prints)if(p)ringAt(c,p.x,p.y+1,age-p.at,.9,9);
 }else if(kind==='beetle'){
  ringAt(c,q.fromX,q.fromY,age-.12,.8,10);
  bubbles(c,q.fromX+q.dx*8,q.fromY+1,age-.5,6,6);
 }else if(kind==='larva'||kind==='pupa')ringAt(c,q.fromX,q.fromY-1,age-.1,.55,5);
}

/* 잉어는 달아나지 않는다. 먹이가 떨어진 줄 알고 물결로 다가와 뻐끔거린다. 메기는 흙탕을 일으키고 가라앉는다. */
const MOUTH=[1.75,2.2,2.65];
function carp(p,q,w,h){
 if(!q)return p;
 const {age}=q,px=p.x*w,py=p.y*h,dx=q.x-px,dy=q.y-py,d=Math.hypot(dx,dy)||1,reach=Math.max(0,1-21/d);
 const pull=ease(age/1.6)*(1-ease((age-3)/1.75))*reach;
 const heading=(target,weight)=>{const turn=target-p.heading;return Math.atan2(Math.sin(turn),Math.cos(turn))*weight;};
 const toward=Math.atan2(dy,dx),out={...p,x:p.x+dx*pull/w,y:p.y+dy*pull/h};
 out.heading=p.heading+heading(toward,ease(age/.55)*(1-ease((age-2.95)/.6)))+
  heading(toward+Math.PI,ease((age-2.95)/.6)*(1-ease((age-3.9)/.85))*Math.min(1,d*pull/14));
 const near=ease(age/1.2)*(1-ease((age-3.4)/1.2));
 out.depth=mix(p.depth,0,near);out.alpha=mix(p.alpha,.95,near);out.shadow=mix(p.shadow,0,near);
 return out;
}
function catfish(p,q){
 if(!q)return p;
 const {age}=q,d=pulse(age,.1,.75,2.8,4.5),depth=mix(p.depth,1,d);
 return {...p,x:p.x+q.dx*.045*d,y:p.y+q.dy*.028*d,depth,moonGlow:(p.moonGlow||0)*(1-d),alpha:p.alpha*(1-d),
  shadow:.45*ease((depth-.09)/.38)*ease((1-depth)/.34),heading:p.heading+.34*Math.sin(age*26)*Math.exp(-6*age)};
}
function fishWater(c,q){
 if(!q)return;
 if(q.kind==='carp')for(const at of MOUTH)ringAt(c,q.x,q.y,q.age-at,.95,8,.8);
 else{dust(c,q.fromX,q.fromY+3,q.age-.08,'104,103,76',2.1,1.5);bubbles(c,q.fromX,q.fromY,q.age-.55,7,11);}
}

// 물새·물총새는 폴짝 날아올랐다 같은 자리에 앉아 두리번거린다.
function shoreBird(p,q){
 if(!q||p.lift||p.bathing||p.alpha<.9)return p;
 const {age}=q;
 return age<.95?{...p,cell:4+Math.floor(age*15)%2,lift:21*Math.sin(Math.PI*age/.95),tilt:-.14*(1-age/.95),castShadow:true}:
  {...p,cell:3,tilt:.03*Math.sin(age*9)};
}

/* 개구리: 가까운 물로 두 번 폴짝 뛰어 퐁 들어갔다가, 조금 뒤 고개를 내밀고 제자리로 돌아온다.
   way는 물까지의 길 {x,y}(세계 픽셀)이다. 연잎에 앉은 개구리는 바로 곁의 물로 뛴다. */
function frog(q,x,y,way,face){
 const {age}=q,side=Math.sign(way.x)||face,DIP=1,RISE=2.75;
 const at=(u,lift,f,frame,alpha=1)=>({kind:'frog',x:x+way.x*u,y:y+way.y*u-lift,frame,face:f,alpha});
 const leap=(t,from,to,high,f)=>{const u=clamp(t);return at(mix(from,to,u),high*hop(u),f,Math.min(5,Math.floor(u*6)));};
 let p;
 if(age<.12)p=at(0,0,side,0);
 else if(age<.52)p=leap((age-.12)/.4,0,.48,12,side);
 else if(age<.6)p=at(.48,0,side,0);
 else if(age<DIP)p=leap((age-.6)/.4,.48,1,16,side);
 else if(age<RISE)p=at(1,-3*ease((age-DIP)/.2),side,5,1-ease((age-DIP)/.16));
 else if(age<3.25)p=at(1,-2.5*(1-ease((age-RISE)/.35)),-side,0,ease((age-RISE)/.3));
 else if(age<3.65)p=leap((age-3.25)/.4,1,.5,12,-side);
 else if(age<4.05)p=leap((age-3.65)/.4,.5,0,11,-side);
 else p=at(0,0,-side,0);
 p.dip={x:x+way.x,y:y+way.y,age:age-DIP,rise:age-RISE-.45};
 return p;
}
function frogWater(c,dip){
 for(const at of [0,.17])ringAt(c,dip.x,dip.y+1,dip.age-at,1,15,1.05);
 ringAt(c,dip.x,dip.y+1,dip.rise,.7,9);
 bubbles(c,dip.x,dip.y+1,dip.age-.45,5,5);
 const u=dip.age/.4;
 if(u>0&&u<1){
  c.save();c.fillStyle='#f7f6e4';
  for(let i=0;i<7;i++){const a=(i-3)*3.6;c.globalAlpha=(1-u)*.95;c.beginPath();
   c.ellipse(dip.x+a*u*1.2,dip.y-(17-Math.abs(i-3)*3)*u*(1-u)*4*.8,.95,1.25,0,0,TAU);c.fill();}
  c.restore();
 }
}

// 남쪽 숲 손님. 반응하는 동안은 자리에 머물고, 끝나면 가던 길로 부드럽게 이어진다.
function south(p,q,w,h){
 if(!q||p.climb)return p;
 const {age,kind}=q,life=SECONDS[kind];
 const wait=kind==='grasshopper'?0:1-ease((age-(life-1.2))/1.2);
 const out={...p,x:mix(p.x,q.fromX/w,wait),y:mix(p.y,(q.fromY+(q.data.lift??0))/h,wait)};
 if(kind==='hedgehog'){
  out.curl=Math.max(p.curl||0,pulse(age,0,.32,2.5,3.35));out.lift=5*hop(age/.26);
  out.shake=1.5*Math.sin(age*31)*(Math.exp(-6*age)+pulse(age,2.3,2.5,2.9,3.2)*.7);out.breath=Math.sin(age*3.4)*out.curl;out.seed=null;
 }else if(kind==='squirrel'){
  out.lift=(p.lift||0)+16*hop(age/.42)+6*hop((age-.42)/.26);out.frame=age<.68?3:age<1.35?1:p.frame;out.face=age<1.2?-q.side:p.face;
 }else if(kind==='land-snail'){
  out.tuck=tuck(age,life);out.frame=2;out.trail=p.trail;
 }else if(kind==='salamander'){
  const e=ease(age/.3)*(1-ease((age-.9)/1.2));
  out.x+=q.side*20*e/w;out.y+=2.5*Math.sin(age*17)*e/h;out.face=age<.9?q.side:p.face;out.frame=2+Math.floor(age*13)%2;
 }else if(kind==='grasshopper'){
  out.lift=(p.lift||0)+34*hop(age/.7);out.frame=age<.18?3:age<.6?4:5;
 }
 return out;
}

function youngButterfly(p,q){
 if(!q)return p;
 return p.kind==='chrysalis'?{...p,sway:p.sway+.62*Math.sin(q.age*11)*Math.exp(-2*q.age)}:
  {...p,compress:p.compress+5.2*pulse(q.age,0,.2,1.2,2.2)};
}
const cricket=(p,q)=>q?{...p,lift:Math.max(p.lift,2.4*hop(q.age/.48))}:p;

// 더피: 폴짝 놀라 흙 속으로 쏙. 잎만 남아 살랑인다. 이미 묻혀 자는 더피는 잎만 흔든다.
function gobi(p,q,w,h){
 if(!q)return p;
 const {age}=q,down=pulse(age,.28,.72,2.25,3.2),wait=1-ease((age-2.2)/1.05);
 return {...p,x:mix(p.x,q.fromX/w,wait),y:mix(p.y,(q.fromY+6)/h,wait),depth:Math.max(p.depth,down),hop:p.depth>.5?0:Math.max(p.hop*(1-down),9*hop(age/.36)),
  flutter:p.flutter+.42*Math.sin(age*11)*pulse(age,p.depth>.5?0:.8,p.depth>.5?.2:1.1,1.6,2.3),
  scatter:Math.max(p.scatter,1.25*pulse(age,.26,.5,.6,1),.85*pulse(age,2.25,2.5,2.65,3.05))};
}
// 두덕이: 놀라 튀어 오른 뒤 고개를 갸웃한다. 자고 있으면 뒤척이기만 한다.
function dudeogi(p,q,art){
 if(!q)return p;
 const {age}=q;
 if(p.sleep>.5)return {...p,breathing:p.breathing+3.4*hop(age/.7)};
 return {...p,frame:age<.8?art.startle:age<1.6?art.rub:p.frame,hop:Math.max(p.hop,1.15*hop(age/.52)),bob:0,
  glance:p.glance+.13*Math.sin((age-.8)*6.5)*pulse(age,.75,.95,1.4,1.85),face:age<1.6?-q.side:0};
}

// 시냇가 이웃. inside는 시냇물 안인지 묻는 함수(세계 좌표)다.
function creek(p,q,w,h,inside){
 if(!q)return p;
 const {age,kind}=q;
 if(kind==='creek-kingfisher')return p.ring!==undefined||p.preen?p:
  {...p,lift:p.lift+17*Math.sin(Math.PI*clamp(age/.8)),angle:(p.angle||0)-.22*Math.sin(Math.PI*clamp(age/.8))+.10*Math.sin(age*30)*pulse(age,.8,.86,1,1.25)};
 if(kind==='creek-river-snail')return {...p,tuck:tuck(age,SECONDS[kind])};
 let dx,dy,extra={};
 if(kind==='creek-minnow'){
  const e=ease(age/.2)*(1-ease((age-.45)/1.2));
  // 달아날 때는 달아나는 쪽을, 제자리로 돌아올 때는 돌아오는 쪽을 본다(꼬리 쪽으로 헤엄치지 않게).
  dx=q.dx*33*e;dy=q.dy*15*e;extra=age<.6?{face:q.side,angle:(p.angle||0)*(p.face===q.side?1:-1)+.2*Math.sin(age*25)}:
   age<1.5&&Math.abs(q.dx)>.25?{face:-q.side,angle:(p.angle||0)*(p.face===-q.side?1:-1)}:{};
 }else{ // 가재: 꼬리를 세 번 튕겨 뒷걸음으로 달아난다.
  let far=0;for(const at of [0,.24,.48])far+=10*dash((age-at)/.2);
  const e=1-ease((age-1.2)/1.45);
  dx=-p.face*far*e;dy=0;extra={angle:(p.angle||0)+.2*p.face*Math.sin(age*26)*(1-ease((age-.4)/.4))};
 }
 let k=1;
 if(!inside(p.x+dx/w,p.y+dy/h)){let lo=0,hi=1;for(let i=0;i<6;i++){const m=(lo+hi)/2;if(inside(p.x+dx*m/w,p.y+dy*m/h))lo=m;else hi=m;}k=lo;}
 return {...p,...extra,x:p.x+dx*k/w,y:p.y+dy*k/h};
}

// 개미굴을 톡 치면 일개미가 우르르 나와 둘레를 살피고 다시 들어간다. 쉬는 때에는 둘만 내다본다.
function nestAnts(q,size,awake){
 if(!q)return [];
 return Array.from({length:awake?8:2},(_,i)=>{
  const t=q.age-i*.13,out=ease(t/.95)*(1-ease((t-2.35)/1.2));
  if(t<=0||out<.03)return null;
  const a=(i*.618+.12)*TAU+t*.5,far=size*(awake?.62+i%3*.10:.3)*out;
  const coming=t>2.35?-1:1;
  return {x:Math.cos(a)*far,y:Math.sin(a)*far*.40-size*.16*(1-out),dir:(Math.cos(a)<0?-1:1)*coming,alpha:ease(out/.2),phase:q.age+i*.31};
 }).filter(Boolean);
}
// 톡토기: 더미 위의 모두가 톡톡 튀어 오른다.
function pop(q,k){
 if(!q)return {x:0,y:0};
 const t=q.age-k*.075,out=ease(t/.5)*(1-ease((t-1.1)/1));
 return {x:(k%2?1:-1)*(7+k*2)*out,y:-(30-k*3)*hop(t/.52)-12*hop((t-.52)/.36)-5*hop((t-.88)/.24)};
}
// 반딧불이: 누른 자리에서 빛이 물결처럼 번지며 꺼져 있던 불까지 차례로 켜지고, 가까운 빛은 와르르 흩어졌다 모인다.
function glow(last,phase,x,y){
 if(!last)return null;
 const dx=x-last.x,dy=y-last.y,d=Math.hypot(dx,dy)||1;
 if(d>215)return null;
 const age=phase-last.at-d*.0048,light=(1-ease((d-130)/85))*pulse(age,0,.3,1.35,2.6);
 const push=(1-ease((d-30)/110))*pulse(age,0,.45,1,2.6);
 return light>.004?{x:dx/d*40*push,y:dy/d*28*push,light}:null;
}

return {Taps,SECONDS,CUES,create:()=>new Taps(),move,under,ringAt,bubbles,dust,carp,catfish,fishWater,shoreBird,south,
 youngButterfly,cricket,gobi,frog,frogWater,dudeogi,creek,nestAnts,pop,glow};
});
