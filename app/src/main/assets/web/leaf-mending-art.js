// Draw in world-size pixels using the rig's current transform for the leaf and hand anchors.
const ForestMendingArt=(()=>{
 const anchors={
  adult:[[237,207],[264,207],[295,198],[294,440]],
  young:[[128,145],[154,145],[184,137],[190,326]]
 };
 const ease=t=>{const n=Math.max(0,Math.min(1,t));return n*n*(3-2*n);};
 const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
 const at=(a,b,t,start,end)=>mix(a,b,ease((t-start)/(end-start)));
 function project(c,scale,points){
  const m=c.getTransform();
  return points.map(([x,y])=>[(m.a*x+m.c*y+m.e)/scale,(m.b*x+m.d*y+m.f)/scale]);
 }
 function silk(c,points,tension=0,bow=0){
  c.strokeStyle='#827354';c.lineWidth=.37;c.lineCap='round';c.lineJoin='round';
  c.beginPath();c.moveTo(...points[0]);
  for(let i=1;i<points.length;i++){
   const [x,y]=points[i],a=points[i-1];
   c.quadraticCurveTo((a[0]+x)/2+bow,(a[1]+y)/2+Math.min(2,Math.hypot(x-a[0],y-a[1])*.045)*(1-tension),x,y);
  }
  c.stroke();c.strokeStyle='#fff3d3';c.lineWidth=.14;c.stroke();
 }
 function spider(c,[x,y],from,t,size,reduced,roll=0){
  c.save();c.translate(x,y);c.rotate(Math.atan2(y-from[1],x-from[0])+Math.PI/2+roll);c.scale(size,size);
  c.strokeStyle='#574433';c.fillStyle='#574433';c.lineWidth=.42;c.lineCap='round';
  for(const side of [-1,1])for(let i=0;i<4;i++){
   const step=reduced?0:Math.sin(t*34+i*Math.PI/2+side)*.33,y=i*.55-.85;
   c.beginPath();c.moveTo(side*.48,y);c.lineTo(side*(1.53+step),y-.65+i*.26);
   c.lineTo(side*(2.24+step),y-.47+i*.42);c.stroke();
  }
  c.beginPath();c.ellipse(0,.39,1.08,1.26,0,0,Math.PI*2);c.ellipse(0,-.77,.67,.67,0,0,Math.PI*2);c.fill();c.restore();
 }
 function behind(c,fx,young){
  const [root,edge,exit,hand]=project(c,fx.scale,anchors[young?'young':'adult']);
  Object.assign(fx,{root,edge,exit,hand,spiderSize:young?.63:.80});
  const t=fx.age;
  if(t<.08||t>=.33&&t<2.83)return;
  const q=t<.33?at(root,edge,t,.08,.33):at(edge,root,t,2.83,3);
  c.save();c.setTransform(fx.scale,0,0,fx.scale,0,0);c.globalAlpha*=.83;
  silk(c,[root,q]);spider(c,q,t<.33?root:edge,t,fx.spiderSize,fx.reduced);c.restore();
 }
 function front(c,fx){
  const {edge,exit,hand,tear,age:t,spiderSize,scale}=fx;
  if(!edge||!tear||t<.33||t>=2.83)return;
  const [a,b]=tear,len=Math.hypot(b[0]-a[0],b[1]-a[1])||1;
  const dx=(b[1]-a[1])/len*1.1,dy=(a[0]-b[0])/len*1.1;
  const stitches=[[a[0]+dx,a[1]+dy],[b[0]+dx,b[1]+dy],[b[0]-dx,b[1]-dy],[a[0]-dx,a[1]-dy]];
  const path=[[.33,edge],[.52,exit],[1.04,stitches[0]],[1.28,stitches[1]],
   [1.54,stitches[2]],[1.81,stitches[3]],[2.08,stitches[3]],[2.45,exit],[2.83,edge]];
  const i=path.findIndex(([time])=>t<time),[start,from]=path[i-1],[end,to]=path[i];
  const q=at(from,to,t,start,end);
  const grip=ease((t-1.62)/.36)*(1-ease((t-2.15)/.30));
  const pull=mix(mix(edge,stitches[0],.48),hand,grip),line=[edge];
  if(t>=1.04&&t<2.45)line.push(pull,...stitches.slice(0,Math.min(4,i-2)));
  c.save();c.setTransform(scale,0,0,scale,0,0);c.globalAlpha*=.83;
  if(t>=2.45){
   c.save();c.globalAlpha*=1-ease((t-2.45)/.38);silk(c,stitches,1);c.restore();
  }
  silk(c,[...line,q],grip>.8?1:0);spider(c,q,from===to?edge:from,t,spiderSize,fx.reduced);c.restore();
 }
 function tilt(t){return .055*Math.sin(Math.PI*ease((t-1.76)/.57))-.026*Math.sin(Math.PI*ease((t-.02)/.33));}
 const YOYO_END=3.54;
 // These points follow the normal and wilted frond rasters of each age.
 const yoyoAnchors={
  adult:{fresh:[[277,104],[237,139]],wilted:[[293,156],[247,157]]},
  young:{fresh:[[157,54],[126,74]],wilted:[[173,90],[139,84]]}
 };
 // Each pull starts in Dico's fronds a moment before the spider responds.
 const pulse=(t,start,peak,end)=>ease((t-start)/(peak-start))*(1-ease((t-peak)/(end-peak)));
 function yoyoPose(t,scale){
  const reach=pulse(t,0,.46,1.10),catching=pulse(t,.90,1.12,1.44);
  const pull=pulse(t,1.20,1.43,1.86),flick=pulse(t,1.69,1.94,2.28);
  const rewind=pulse(t,2.10,2.43,2.86),settle=pulse(t,2.70,2.98,3.49);
  const focus=t>=.15&&t<3.29;
  const track=ease((t-.12)/.46)*(1-ease((t-2.63)/.35));
  const down=track*(pulse(t,.49,1.13,1.78)+.65*pulse(t,1.80,2.18,2.63));
  const gesture={
   leaf:.18*reach+.13*catching-.15*pull+.14*flick-.18*rewind+.045*settle,
   lean:.053*reach+.041*down-.049*pull+.031*flick-.050*rewind+.026*settle,
   lookX:1.55*track,lookY:1.2*down,smile:1.1*settle,focus,
   draw:(ctx,young,height,dry)=>drawYoyo(ctx,scale,t,young,height,dry,gesture.glint)
  };
  return gesture;
 }
 function drawYoyo(c,scale,t,young,height,dry,glint){
  if(t>=3.1)return;
  const points=yoyoAnchors[young?'young':'adult'];
  const [tip,hide]=dry?points.wilted:points.fresh;
  const [grip,root,right]=project(c,scale,[tip,hide,[tip[0]+height,tip[1]]]);
  const span=Math.hypot(right[0]-grip[0],right[1]-grip[1]);
  const offset=(x,y)=>[grip[0]+x*span,grip[1]+y*span];
  const lowX=young?.33:.23,lowY=(young?.85:.75)-(dry?.10:0);
  const launch=offset(.10,.025),low=offset(lowX,lowY),lift=offset(.14,.13);
  const swing=offset(.35,.46),caught=offset(.073,.035);
  let q,tension=0,roll=0;
  if(t<.46){
   q=at(root,launch,t,0,.46);
  }else if(t<1.12){
   const u=(t-.46)/.66;
   q=mix(launch,low,u*u);tension=u;
  }else if(t<1.35){
   const u=(t-1.12)/.23;
   const bounce=Math.sin(Math.PI*u);
   q=offset(lowX+bounce*.015,lowY+bounce*.017);
   tension=1;roll=.24*Math.sin(Math.PI*u*2);
  }else if(t<1.80){
   const u=(t-1.35)/.45;
   q=mix(low,lift,1-(1-u)**2);tension=1;roll=-.18*Math.sin(Math.PI*u);
  }else if(t<2.20){
   const u=(t-1.80)/.40;
   q=mix(lift,swing,u*u);tension=1-.36*Math.sin(Math.PI*u);roll=.30*Math.sin(Math.PI*u);
  }else if(t<2.73){
   const u=(t-2.20)/.53;
   q=mix(swing,caught,1-(1-u)**2);tension=1;roll=-.23*Math.sin(Math.PI*u);
  }else{
   q=at(caught,root,t,2.73,3.10);
  }
  c.save();c.setTransform(scale,0,0,scale,0,0);
  c.globalAlpha*=ease(t/.15)*(1-ease((t-2.87)/.23));
  const slack=Math.min(span*.065,Math.hypot(q[0]-grip[0],q[1]-grip[1])*.24);
  silk(c,[grip,q],tension,slack*(1-tension));
  glint?.(c,t,grip,q,span,tension);
  spider(c,q,grip,t,span*.035,false,roll);
  c.restore();
 }
 return {project,behind,front,tilt,yoyoPose,YOYO_END};
})();
