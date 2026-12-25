/* 호수 개구리의 자세. 화면에서만 쓴다: 저장·난수·이동 규칙은 world.js 그대로다.
   개구리가 딛고 있는 곳(연잎·뭍·물)을 보고 자세를 고른다.
   - 연잎이나 뭍에서는 앉아 있고, 자리를 옮길 때는 폴짝 뛰는 동안에만 움직인다.
   - 헤엄은 열린 물에서만 친다. 연잎 위나 모래 위에서는 헤엄 그림을 쓰지 않는다.
   - 쉬는 동안의 물놀이는 곁에 열린 물이 있을 때만: 폴짝 들어가 한 바퀴 돌고 폴짝 돌아온다. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object')module.exports=api;else root.ForestLakeFrogs=api;
})(globalThis,function(){
'use strict';
const TAU=Math.PI*2;
// 쉬는 동안의 한 바퀴(초): 앉기 → 폴짝 → 헤엄 → 폴짝 → 앉기
const LOOP=24,SIT=8,BACK=20.4,HOP=.42,GAP=.1;
// 물가: 이 값보다 안쪽이면 물, 바깥이면 뭍. 헤엄칠 자리는 조금 더 안쪽이어야 한다.
const EDGE=.985,WET=.96;
// 뭍에 앉은 개구리가 물까지 뛰어갈 수 있는 거리, 한 번에 뛰는 거리, 뛰기 전까지 모아 두는 거리(세계 픽셀)
const REACH=80,STRIDE=24,STEP=8;
// 물에서 도는 고리의 길이와 폭, 헤엄쳐 따라가는 빠르기(초당 픽셀)
const LONG=20,WIDE=6,SWIM=14;
const FLOAT=new Set(['leaf','bud','half','full']);
const clamp=(v,lo=0,hi=1)=>Math.max(lo,Math.min(hi,v)),ease=v=>{v=clamp(v);return v*v*(3-2*v);};
function hashOf(id){let h=0;for(const ch of id)h=(h*31+ch.charCodeAt(0))>>>0;return h;}

// 연잎 그림에서 잎이 차지하는 자리(세계 픽셀). scene.drawLilies와 같은 폭·뒤집기를 쓴다.
// 꽃이 달린 단계는 잎이 꽃 옆으로 밀려나 있다.
function padShape(l,stage,w,h){
 if(!FLOAT.has(stage))return null;
 const hash=hashOf(l.id),width=64*(.85+(hash%31)/100),flip=hash&1?-1:1,young=stage==='leaf';
 return {id:l.id,lx:l.x,ly:l.y,x:l.x*w+(young?.027:.14)*width*flip,y:l.y*h-(young?0:.012*width),
  rx:(young?.19:.28)*width,ry:(young?.088:.13)*width};
}
function pads(s,World,w,h){
 const out=[];
 for(const l of s.world?.lake?.lilies||[]){const p=padShape(l,World.lilyStage(s,l),w,h);if(p)out.push(p);}
 return out;
}
function padAt(list,x,y,grow=0){
 for(const p of list){const dx=(x-p.x)/(p.rx+grow),dy=(y-p.y)/(p.ry+grow);if(dx*dx+dy*dy<1)return p;}
 return null;
}
// 그 자리가 연잎인지 뭍인지 물인지
function ground(World,list,x,y,w,h){return padAt(list,x,y)?'pad':World.waterD(x/w,y/h)>=EDGE?'land':'water';}

// 쉬는 자리. 연잎에 오른 개구리는 잎 한가운데에 앉힌다.
function seat(World,list,o,X,Y){
 const pad=list.find(p=>!p.drift&&Math.hypot(p.lx-o.x,p.ly-o.y)<.02);
 if(pad)return {on:'pad',x:pad.x,y:pad.y-3,pad:pad.id};
 return {on:World.waterD(o.x,o.y)>=EDGE?'land':'water',x:X,y:Y};
}

/* 쉬는 자리에서 뛰어들 물. 고리 전체가 연잎에도 뭍에도 걸리지 않는 가장 가까운 곳을 고른다.
   없으면 null: 그 개구리는 앉아만 있는다. */
function dip(World,list,st,hash,w,h){
 if(st.on==='water')return null;
 const open=(x,y,grow)=>World.waterD(x/w,y/h)<WET&&!padAt(list,x,y,grow);
 let best=null;
 const ray=(angle,from,to,step,land)=>{
  const ax=Math.cos(angle),ay=Math.sin(angle),px=-ay,py=ax;
  for(let r=from;r<=to;r+=step){
   if(best&&r>=best.r)return;
   const x=st.x+ax*r,y=st.y+ay*r;
   if(!open(x,y,7))continue;
   let clear=true;
   for(let i=1;i<8&&clear;i++){
    const a=i/8*TAU,along=LONG*(1-Math.cos(a))/2,across=WIDE*Math.sin(a);
    clear=open(x+ax*along+px*across,y+ay*along+py*across,3);
   }
   if(clear){best={r,x:ax*r,y:ay*r,ax,ay,hops:land?clamp(Math.ceil(r/STRIDE),1,4):1};return;}
  }
 };
 if(st.on==='pad'){
  const p=list.find(q=>q.id===st.pad),from=(p?.ry??8)+5;
  for(let i=0;i<12;i++)ray((hash%12+i)/12*TAU,from,34,3,false);
 }else{
  const L=World.LAKE,base=Math.atan2(L.cy*h-st.y,L.cx*w-st.x);
  for(const turn of [0,.35,-.35,.7,-.7])ray(base+turn,10,REACH,4,true);
 }
 return best;
}

// 물에 떠 있기. 딛을 것이 없는 물 위에서는 앉은 그림을 쓰지 않는다.
function afloat(x,y,face,t,hash){
 return {kind:'frogswim',x,y:y+Math.sin(t*1.1+hash)*.5,gy:y,dx:0,dy:0,face,frame:0,under:true,afloat:true};
}
// 폴짝 뛰는 칸: 웅크리기 → 뛰어오르기 → 뻗기 → 내려앉기. 앉은 칸(0)은 움직이는 동안 쓰지 않는다.
const LEAP=[1,2,2,3,3,4];
const sitting=(x,y,face)=>({kind:'frog',x,y,gy:y,frame:0,face});
// from에서 to까지 한 번 폴짝. v는 0~1.
function leapPose(fx,fy,tx,ty,v,face,high){
 const e=ease(v),x=fx+(tx-fx)*e,y=fy+(ty-fy)*e;
 return {kind:'frog',x,y:y-high*Math.sin(Math.PI*clamp(v)),gy:y,frame:LEAP[Math.min(5,Math.floor(clamp(v)*6))],face};
}

/* 쉬는 동안의 자세. u는 0~LOOP 사이의 시각이다.
   앉은 자세(seated)는 자리에서 한 픽셀도 움직이지 않는다. */
function rest(u,st,d,face,t,hash){
 if(st.on==='water')return afloat(st.x,st.y,face,t,hash);
 const side=d&&Math.abs(d.x)>2?Math.sign(d.x):face,sit={...sitting(st.x,st.y,side),seated:true};
 if(!d)return sit;
 const n=d.hops,span=n*HOP+(n-1)*GAP,ex=st.x+d.x,ey=st.y+d.y;
 const leap=(k,out)=>{
  const i=Math.min(n-1,Math.floor(k/(HOP+GAP))),v=clamp((k-i*(HOP+GAP))/HOP);
  const a=out?i/n:1-i/n,b=out?(i+1)/n:1-(i+1)/n,last=out?i===n-1:i===0;
  return leapPose(st.x+d.x*a,st.y+d.y*a,st.x+d.x*b,st.y+d.y*b,v,out?side:-side,last?12:9);
 };
 if(u<SIT)return sit;
 if(u<SIT+span)return leap(u-SIT,true);
 if(u<BACK){
  const k=u-SIT-span,a=k/(BACK-SIT-span)*TAU,px=-d.ay,py=d.ax;
  const along=LONG*(1-Math.cos(a))/2,across=WIDE*Math.sin(a);
  const dx=d.ax*LONG*Math.sin(a)/2+px*WIDE*Math.cos(a),dy=d.ay*LONG*Math.sin(a)/2+py*WIDE*Math.cos(a);
  const x=ex+d.ax*along+px*across,y=ey+d.ay*along+py*across;
  const pose={kind:'frogswim',x,y,gy:y,dx,dy,face:dx>=0?1:-1,frame:Math.floor(t*5+hash),under:true};
  if(k<1.05)pose.splash={x:ex,y:ey+1,age:k/1.05};
  return pose;
 }
 if(u<BACK+span)return leap(u-BACK,false);
 return sit;
}

/* 자리를 옮기는 동안의 자세. 엔진은 개구리를 직선으로 조금씩 옮기고, 화면의 개구리는 그 자리를 따라간다.
   물에서는 헤엄쳐 따라가고, 연잎과 뭍에서는 거리가 모이면 한 번 폴짝 뛴다(그 사이에는 앉아 있다).
   show는 지난 장에 그린 자리다. opt.near가 있으면 그 안에 닿았을 때 null을 돌려준다(쉬는 자리에 앉기).
   opt.hx·hy는 가는 방향이다. */
function chase(show,tx,ty,now,t,hash,at,opt={}){
 const dt=clamp(now-show.at,0,.1),near=opt.near;show.at=now;
 const splash=pose=>{
  if(show.splash){const age=(now-show.splash.at)/1.05;if(age<1)pose.splash={x:show.splash.x,y:show.splash.y+1,age};else show.splash=null;}
  return pose;
 };
 if(show.leap){
  const j=show.leap,v=(now-j.at)/HOP;
  if(v<1){const pose=leapPose(j.x,j.y,j.tx,j.ty,v,j.face,j.high);show.x=pose.x;show.y=pose.gy;return splash(pose);}
  show.x=j.tx;show.y=j.ty;show.leap=null;
  if(at(show.x,show.y)==='water')show.splash={x:show.x,y:show.y,at:now};
 }
 const dx=tx-show.x,dy=ty-show.y,gap=Math.hypot(dx,dy),here=at(show.x,show.y);
 const hx=opt.hx??dx,hy=opt.hy??dy;
 if(Math.abs(hx)>1)show.face=Math.sign(hx);
 const face=show.face||1;
 if(near!=null&&gap<near&&(here!=='water'||at(tx,ty)==='water'))return null;
 const jump=reach=>{
  const k=Math.min(1,reach/gap),jx=show.x+dx*k,jy=show.y+dy*k,side=Math.abs(dx)>1?Math.sign(dx):face;
  show.leap={x:show.x,y:show.y,tx:jx,ty:jy,at:now,face:side,high:4+Math.min(8,gap*k*.4)};
  return splash(leapPose(show.x,show.y,jx,jy,0,side,0));
 };
 if(here==='water'){
  const move=Math.min(gap,Math.max(gap*(1-Math.exp(-dt*5)),SWIM*dt*.02),SWIM*dt),k=gap>1e-6?move/gap:0;
  const nx=show.x+dx*k,ny=show.y+dy*k;
  if(at(nx,ny)==='water'){
   show.x=nx;show.y=ny;
   return splash({kind:'frogswim',x:nx,y:ny,gy:ny,dx:hx,dy:hy,face,frame:Math.floor(t*5+hash),under:true});
  }
  // 물가나 연잎 가장자리에 닿았다. 갈 곳이 조금 멀어지면 폴짝 올라선다.
  if(gap>=5)return jump(STRIDE);
  return splash(afloat(show.x,show.y,face,t,hash));
 }
 if(gap>=(near??STEP))return jump(STRIDE);
 return splash(sitting(show.x,show.y,face));
}

return {LOOP,SIT,BACK,HOP,GAP,EDGE,WET,STEP,STRIDE,hashOf,padShape,pads,padAt,ground,seat,dip,rest,chase,afloat};
});
