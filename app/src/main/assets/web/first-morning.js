(function(root,factory){
 const api=factory();
 if(typeof module==='object')module.exports=api;else root.ForestFirstMorning=api;
})(globalThis,function(){
'use strict';
function smooth(n){
 const t=Math.max(0,Math.min(1,n));
 return t*t*(3-2*t);
}
const mix=(a,b,t)=>a+(b-a)*t;
function begin(s,camera){
 const p=s.individuals.find(q=>q.active&&q.species==='ridley');
 if(!p||s.started||s.worldTick!==0||s.firstDay?.starter?.species!==null||
    s.settings.reducedMotion||camera.overview)return null;
 return {id:p.id,start:{x:p.x,y:p.y},spring:{x:s.spring.x,y:s.spring.y}};
}
// Frame the path first, then ease back from the spring. Never write to the save.
function frame(sc,s,fraction){
 const intro=sc.firstMorning,cam=sc.camera,t=s.worldTick+fraction;
 if(!intro)return;
 if(sc.editing||sc.inspector||sc.followFrame||sc.carry||cam.overview||s.settings.reducedMotion||
    s.firstDay?.starter?.species!==null||t>=19){
  sc.firstMorning=null;return;
 }
 const pan=smooth((t-.65)/7.8),open=smooth((t-11)/7.8);
 const z=Math.min(1.8,cam.vw/(cam.fit*cam.width*.5));
 cam.z=mix(Math.max(1.3,z),1.15,open);
 cam.cx=mix(mix(intro.start.x-.036,intro.spring.x+.06,pan),.5,open);
 cam.cy=mix(mix(intro.start.y+.112,intro.spring.y-.03,pan),.5,open);
 cam.clamp();
 intro.time=t;
}
function foreground(sc,c,s){
 const f=sc.firstMorning,t=f?.time;
 if(!f||!(t<11))return;
 const fade=1-smooth((t-6)/5),w=sc.vw,h=sc.vh;
 c.save();
 // Existing fern washes drift a little faster than the ground behind them.
 const tree=sc.assets.cherrySeasons;
 if(tree?.width&&s.settings.showFrame){
  const size=w*.93,pan=smooth((t-.3)/7.7);
  c.globalAlpha=.47*fade;
  c.drawImage(tree,0,0,tree.width/2,tree.height/2,w*(.64+.25*pan),-size*(.19+.22*pan),size,size*.7);
 }
 const fern=sc.sa('fern2');
 if(fern?.width&&s.settings.showFrame){
  const width=w*.43,height=width*fern.height/fern.width;
  c.globalAlpha=.68*fade;
  c.drawImage(fern,w*.65+t*2,h-height*.88+t*1.3,width,height);
 }
 const pos=sc.display[f.id];
 if(pos&&t<3.6&&!s.settings.showName&&!s.settings.showLevel){
  const p=sc.camera.screen(pos);
  c.globalAlpha=smooth(t/.35)*(1-smooth((t-2.35)/1.25));
  c.fillStyle='#453e2f';c.strokeStyle='rgba(255,251,235,.8)';c.lineWidth=3;
  c.font='600 13px serif';c.textAlign='center';
  c.strokeText('리들리',p.x,p.y+19);c.fillText('리들리',p.x,p.y+19);
 }
 c.restore();
}
// Use the same world-space mouth and foreground as a resting friend.
function entrance(sc,c,s,v,pos,t,paint){
 if(t>=6.7||s.settings.reducedMotion||sc.editing||sc.inspector)return false;
 const id=v.species,kind=Forest.Objects.kindOf(v.origin),rock=kind==='crevice',moss=kind==='moss',door=id==='madi';
 const Sh=Forest.Shelter,site=door?Sh.facility(s,v.origin):Forest.Objects.patch(s,v.origin);
 if(id!=='duri'&&(!site||Forest.Space.distance(door?Sh.entry(site):site,pos)>.36))return false;
 const side=site?.flip?-1:1,peek=smooth((t-.42)/1.05),step=smooth((t-3.1)/3.43);
 const w=sc.w,h=sc.h,ex=pos.x*w,ey=pos.y*h,prior=sc.pickClip;
 const sway=Math.sin(t*3.1)*peek*(1-step);
 let px=ex,py=ey,scale=1,cover,mask,foot,alpha=1;
 if(door){
  const arch=Sh.transform(site),u=Sh.isRock(site)?263:275;
  const walk=smooth((t-1.8)/4.55);
  px=mix(arch.x+Sh.sourceX(u,site),ex,walk)+sway*2;
  py=mix(arch.y+186*arch.sy,ey,walk)-Math.abs(Math.sin(walk*Math.PI*6))*1.7;
  scale=.68+.32*walk;
  foot=mix(arch.y+186*arch.sy,ey,walk);
  if(walk<.78)mask=()=>sc.doorwayClip(site);
  alpha=smooth((t-.25)/1.18)*(.76+.24*walk);
 }else if(rock){
  const mouth=sc.creviceGeom(v.origin)(...sc.creviceSeat(v.pet));
  const out=smooth((t-2.17)/.58);
  const slide=1-smooth((t-2.97)/1.87),walk=smooth((t-4.76)/1.76);
  const gate={x:site.x-side*.092,y:site.y+.012};
  const q=sc.crevicePath(v.origin,gate,{x:mouth.x/w,y:mouth.y/h},slide);
  px=mix(q.x*w,ex,walk)+(side*(6*(1-peek)-3*peek)+sway*1.4)*slide;
  foot=mix(q.y*h,ey,walk);
  py=foot+2*(1-out)-6*Math.sin(Math.PI*out)-Math.abs(Math.sin(step*Math.PI*4))*2;
  scale=.18+.49*peek+.33*out;
  alpha=smooth((t-.28)/.38);
  if(slide>0)mask=()=>sc.nookClip(v.origin,1);
 }else if(moss){
  const rise=.52*peek+.48*smooth((t-1.96)/.8);
  px=mix(site.x*w,ex,step)+sway*1.4;
  const root=mix(site.y*h-11,ey,step);
  py=root+(1-rise)*sc.petSize(v.pet)*.76-4*Math.sin(Math.PI*rise);
  foot=root;
  if(step<.98)mask=()=>sc.clipForPick(c,ctx=>ctx.rect(px-65,root-90,130,91+step*11));
  cover=()=>sc.mossFront(v.pet,site,px,root+11*step,py+9);
 }else{
  // Approach along the path without a bundle or an extra doorway.
  const walk=smooth((t-.3)/4.8);
  px=ex-side*56*(1-walk);foot=ey-13*(1-walk);py=foot-Math.abs(Math.sin(walk*Math.PI*6))*2;
  alpha=smooth((t-.22)/.67);
 }
 const draw=paint=>{
  c.save();c.globalAlpha*=alpha;mask?.();
  const q={x:px/w,y:py/h};sc.display[v.id]=q;
  if(scale!==1){c.translate(px,py);c.scale(scale,scale);c.translate(-px,-py);}
  const walking=door?t>1.8:id==='duri'?t<5.1:step>0;
  paint(q,walking?'walk':moss?'moss':rock?'sniff':'peek',
   {kind:'flower-guest',amount:peek*(1-step),side,lift:peek*(1-step)});
  if(rock&&mask)c.restore();
  c.restore();sc.pickClip=prior;
  cover?.();
 };
 if(!paint)return {foot:foot/h,draw};
 draw(paint);return true;
}
function age(sc,z){return z.seen+Math.min(1,Math.max(0,sc.phase-sc.tickAt));}
function meadowFoot(sc,z,pos){
 const u=smooth((age(sc,z)-1.22)/5);
 return {x:mix(z.x,pos.x,u)+.034*Math.sin(Math.PI*u),y:mix(z.y-.014,pos.y,u)};
}
// Back and front halves share the exact same surface point as the wet body.
function ripples(c,x,y,t,front){
 c.save();c.strokeStyle='#fff5cf';c.lineWidth=.72;
 for(let i=0;i<7;i++){
  const u=(t-i*.65)/1.82;
  if(u<=0||u>=1)continue;
  c.globalAlpha=.84*Math.sin(u*Math.PI)*(1-smooth((t-4.2)/1.28));
  c.beginPath();c.ellipse(x,y,4+24*u,1.2+5.5*u,0,front?0:Math.PI,front?Math.PI:2*Math.PI);c.stroke();
 }
 if(front){
  c.fillStyle='#e6f9ee';
  for(let i=0;i<8;i++){
   const u=(t-1.16-(i%3)*.055-Math.floor(i/4)*1.37)/.83;
   if(u<=0||u>=1)continue;
   const dx=(i%2?1:-1)*(6+u*(12+i)),dy=(9+i%4*2)*4*u*(1-u);
   c.globalAlpha=.94*(1-u*u);c.beginPath();c.ellipse(x+dx,y-dy,1,1.65,dx*.035,0,2*Math.PI);c.fill();
  }
 }
 c.restore();
}
function regionalEntrance(sc,c,s,v,pos,paint){
 if(sc.editing||sc.inspector||s.settings.reducedMotion)return false;
 const z=v.debut,id=v.species,t=age(sc,z),w=sc.w,h=sc.h;
 if(id==='duri')return entrance(sc,c,s,v,pos,t,paint);
 const x=z.x*w,y=z.y*h,ex=pos.x*w,ey=pos.y*h;
 const step=smooth((t-3.45)/2.9),peek=smooth((t-.54)/1.31);
 const wobble=Math.sin(3*t)*peek*(1-step),size=sc.petSize(v.pet);
 let px,py,foot,mask,front,back,alpha=1,side=1,walking=step>0,air=false;
 if(id==='maria'){
  const toward=z.x<Forest.World.LAKE.cx?1:-1;
  const a=smooth((t-2.62)/3.71),dry=smooth((t-4.06)/1.41);
  px=mix(x+39*toward,ex,a);
  const contact=mix(y+13,ey,a)+wobble*.9;
  const dip=3*Math.sin((t-1.22)*4.6)*peek*(1-dry);
  foot=contact;
  py=contact+(size*(.92-.69*peek)+dip)*(1-dry);
  side=t<3.3?-toward:toward;
  if(dry<1){
   back=()=>ripples(c,px,contact,t,false);
   mask=()=>sc.clipForPick(c,ctx=>ctx.rect(px-70,contact-112,140,112+dry*3));
   front=()=>ripples(c,px,contact,t,true);
   air=true;
  }
 }else if(id==='superbum'){
  const bridge=Forest.World.streamGeometry(s)?.crossings?.find(p=>p.id===z.id);
  if(!bridge?.stones.length)return false;
  const stones=bridge.stones,i=Math.floor(stones.length/2),mid=stones[i],nodes=bridge.nodes;
  const k=i+1,end=Forest.Space.distance(pos,nodes[0])<Forest.Space.distance(pos,nodes.at(-1))?0:nodes.length-1;
  const u=Math.abs(k-end)*smooth((t-2.95)/2.5),n=Math.floor(u),b=u-n;
  const at=j=>nodes[k+Math.sign(end-k)*Math.min(j,Math.abs(k-end))];
  const a=at(n),next=at(n+1),exit=smooth((t-5.45)/1.01);
  const play=1-smooth(u),duck=smooth((t-1.68)/.35)-smooth((t-2.05)/.42);
  px=mix(mix(a.x,next.x,b)*w,ex,exit)+play*mid.size*.24*Math.sin(t*2.7);
  foot=mix(mix(a.y,next.y,b)*h,ey,exit);
  py=foot+play*(1+4*duck)-Math.sin(b*Math.PI)*10-5*Math.sin(exit*Math.PI);
  alpha=smooth((t-.36)/.54);
  side=t<1.65?1:-1;walking=u>0;
  if(play)front=()=>sc.streamPreview?.frontStone(c,bridge,i);
 }else if(id==='bosong'){
  if(!s.world.silvergrassPlants?.some(p=>p.id===z.id&&p.x===z.x&&p.y===z.y))return false;
  const path=meadowFoot(sc,z,pos);
  foot=path.y*h;px=path.x*w;py=foot-Math.abs(Math.sin(smooth((t-1.22)/5)*Math.PI*7))*1.8;
  walking=t>1.22;alpha=peek;
 }else if(id==='jureong'){
  const site=Forest.Objects.patch(s,z.id);
  if(!site||site.x!==z.x||site.y!==z.y)return false;
  const radius=(Forest.Objects.kindOf(z.id)==='rock'?.28:.23)*w*Forest.Objects.scale(s,z.id);
  side=site.flip?-1:1;
  const around=smooth((t-1.65)/2.05),turn=smooth((t-3.64)/1.28),walk=smooth((t-4.83)/1.65);
  // Clear the same edge as a walking friend before changing depth.
  const outside=Forest.Objects.kindOf(site.id)==='rock'?(Forest.Space.stoneClearance('rock',v.pet)+.009)*w:radius*.515;
  px=mix(x+side*mix(radius*.085,outside,around)+wobble,ex,walk);
  foot=mix(y-radius*(.28+.09*peek-.19*around-.32*turn),ey,walk);
  py=foot-Math.abs(Math.sin((around+turn+walk)*Math.PI*2))*1.6;
  alpha=peek;walking=around>0;
  if(Forest.Objects.kindOf(site.id)!=='rock'&&foot<y)front=()=>sc.terrain(site,true);
 }else{
  const site=s.world.bambooDecor?.items.find(p=>p.id===z.id&&!p.stored&&p.x===z.x&&p.y===z.y);
  if(!site)return false;
  const canopy=Forest.BambooDecor.pose(site);
  const height=canopy.height*h,width=canopy.width*w;
  // The placed canopy is already drawn by the furniture layer. Follow its
  // actual lower edge in the 270 × 184 atlas cell, without repainting leaves.
  const spec=Forest.BambooDecor.spec(site.id);
  const top=y-height*(spec.anchor??.92),edge=top+height*80/184;
  const drop=Math.min(1,Math.max(0,(t-1.54)/.53));
  const after=Math.max(0,t-2.07),bounce=7*Math.abs(Math.sin(after*8.5))*Math.exp(-after*3.7);
  px=mix(x+wobble*1.6,ex,step);
  foot=mix(y+5,ey,step);
  py=mix(mix(edge-2+peek*9,y+5,drop*drop)-bounce,ey,step)-Math.abs(Math.sin(step*Math.PI*3))*2;
  if(drop<1||py-edge<size){
   mask=()=>sc.clipForPick(c,ctx=>{
    const X=u=>x+(site.flip?-1:1)*(u/270-.5)*width;
    ctx.moveTo(X(0),y+height);
    for(const [u,v] of [[0,70],[60,76],[91,90],[116,82],[142,78],[153,83],[170,78],[190,85],[211,72],[270,67]])
     ctx.lineTo(X(u),top+height*v/184);
    ctx.lineTo(X(270),y+height);ctx.closePath();
   });
  }
  air=drop<1||bounce>1;
 }
 const draw=paint=>{
  const q={x:px/w,y:py/h},prior=sc.pickClip;
  sc.display[v.id]=q;back?.();c.save();
  mask?.();c.globalAlpha*=alpha;
  paint(q,walking?'walk':'peek',{kind:'flower-guest',amount:peek*(1-step),side,lift:peek*(1-step),air});
  c.restore();sc.pickClip=prior;
  front?.();
 };
 if(!paint)return {foot:foot/h,draw};
 draw(paint);return true;
}
function watching(sc,s,time){
 const u=time-Forest.World.lightAt(s);
 if(u<.55||u>5.2||!sc.trailAvailable?.())return null;
 const target=sc.camera.world(sc.vw*.74,sc.camera.visibleHeight*.45);
 let best=null,nearest=.46;
 for(const p of s.individuals){
  if(!p.active||p.mounted||p.skill||p.drinkCycle||Forest.Shelter.inside(s,p))continue;
  const screen=sc.camera.screen(p);
  if(screen.x<0||screen.x>sc.vw||screen.y<0||screen.y>sc.camera.visibleHeight)continue;
  const d=Forest.Space.distance(p,target);
  if(d<nearest){best=p;nearest=d;}
 }
 return best&&{id:best.id,kind:'lake-sky',side:best.x>target.x?-1:1,
  amount:smooth((u-.55)/.74)*smooth((5.2-u)/1.15),lift:smooth((u-.7)/1.1)};
}
function glimmer(sc,c,x,y,t,i,a,fly){
 const r=21+3*Math.sin(t*3+i);
 const g=c.createRadialGradient(x,y,0,x,y,r);
 g.addColorStop(0,'#fffed4');g.addColorStop(.095,'#ffed93');g.addColorStop(.29,'#f9d97178');
 g.addColorStop(.64,'#ffdf661f');g.addColorStop(1,'#f9dc6000');
 c.globalAlpha=a;c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
 const im=fly&&sc.assets.firefly;
 if(im?.height){
  const h=im.height;
  c.drawImage(im,h*(Math.floor(t*17+i)%6),0,h,h,x-8,y-7,12,12);
 }
 c.fillStyle='#fffdd7';c.beginPath();c.arc(x,y,1.9,0,Math.PI*2);c.fill();
}
// Spring's single invitation is independent of summer's collectible fireflies.
function trail(sc,c,s){
 sc.trailLights=null;
 if(!s.firstDay?.trail||sc.inspector||sc.editing||sc.recording||sc.carry)return;
 const slow=s.settings.reducedMotion,cam=sc.camera;
 const dt=sc.phase-sc.firstLakeAt,open=Forest.World.lakeOpen(s);
 if(open?!(dt>=0&&dt<12)||slow:!sc.trailAvailable?.())return;
 if(!open&&s.worldTick>=1200&&!['night','deep'].includes(Forest.Environment.timeKey(s)))return;
 const w=sc.vw,h=cam.visibleHeight,t=slow?6:s.worldTick-Forest.World.lightAt(s)+Math.min(1,sc.phase-sc.tickAt);
 if(!open&&sc.trailCue!==s.deviceId){
  sc.trailCue=s.deviceId;
  sc.onMarker?.('first-lake:water','creekDip',undefined,{position:cam.world(w*.84,h*.5),level:.55});
 }
 const storm=['rain','snow'].includes(s.weather.kind)||s.weather.wind>=60;
 c.save();
 if(!open)sc.trailLights=[];
 const bank=open&&sc.regionWelcome?.id==='lakeshore'&&sc.regionWelcome.point;
 const a=cam.screen(bank?{x:bank.x+.02,y:bank.y-.035}:{x:1.87,y:.54});
 for(let i=0;i<5;i++){
  const u=t-i*.73;
  if(u<0)continue;
  const drift=smooth(u/4.2);
  const f=open?smooth((dt-.45)/4.6):0;
  const x=mix(w*(.48+(.41-i*.068)*drift),a.x+42-i*23,f)+(slow?0:11*Math.sin(u*1.65+i*2.5));
  const y=mix(h*(.58-.16*drift+.072*Math.cos(i*1.6)),a.y-34+21*Math.sin(i*2),f)+(slow?0:9*Math.sin(u*1.9+i));
  const alpha=(.77+.23*Math.cos(3.3*u+i))*smooth(u*2)*(open?1-smooth((dt-5-i*.4)/3):1);
  glimmer(sc,c,x,y,t,i,alpha,!storm);
  if(!open)sc.trailLights.push({x,y});
 }
 if(open&&!s.firstDay.trail.discovery&&dt>3.7){
  c.strokeStyle='#ffefbf';c.lineWidth=1;
  for(let i=0;i<3;i++){
   const u=(dt-3.7-i*.54)/4.7;if(u<0||u>1)continue;
   c.globalAlpha=.62*Math.sin(Math.PI*u);c.beginPath();c.ellipse(a.x,a.y+9,5+68*u,1+13*u,0,0,Math.PI*2);c.stroke();
  }
 }
 c.restore();
}
// The first glimpse is visual only. It never reserves a visit or a seat.
function bambooLeaf(sc,c,s,d){
 if(sc.editing||sc.inspector||!Forest.World.areaOpen(s,'meadow'))return;
 const site=s.world.silvergrassPlants?.find(z=>z.id===d.leafSite);
 if(!site)return;
 const t=s.worldTick-d.grassRest+Math.min(1,Math.max(0,sc.phase-sc.tickAt));
 const fall=s.settings.reducedMotion?1:smooth(t/4.6),wind=1-fall;
 const x=site.x*sc.w+46+wind*(41+29*Math.cos(t*2.7)),y=site.y*sc.h+42-wind*(81+7*Math.sin(t*4.5));
 c.save();c.globalAlpha*=1-smooth((t-10)/1.9);
 ForestSurfaces.wash(c,x,site.y*sc.h+43,8,1.7,'58,62,28',.18*fall,1);
 c.translate(x,y);c.scale(.79,.79);c.rotate(-.48+wind*(2.1*Math.sin(2.4*t)+.9));
 c.fillStyle='#537547';c.beginPath();c.moveTo(-11,0);c.quadraticCurveTo(-1,-7,13,-1);
 c.quadraticCurveTo(2,4,-11,0);c.fill();
 c.strokeStyle='#e1e4a6';c.lineWidth=.6;c.beginPath();c.moveTo(-12,0);c.quadraticCurveTo(0,-1,10,-1);c.stroke();c.restore();
}
// One set of water coordinates for the silhouette, its contact line and the wake.
// The first glimpse stays afloat. The actual visitor still waits for a friend to drink.
function swim(t){
 const glide=smooth((t-1.85)/4.75);
 return {x:29+84*glide,y:14+35*glide+4*Math.sin(glide*Math.PI*2)};
}
function lakeGlimpse(c,x,y,t,guest){
 const pos=swim(t),px=x+pos.x,water=y+pos.y;
 const peek=smooth((t-.55)/1.27),paddle=smooth((t-1.85)/.9);
 // Each little wave remains where a stroke occurred, even while the swimmer drifts on.
 c.save();
 for(let i=0;i<9;i++){
  const when=i===0?.08:1.14+(i-1)*.66,age=(t-when)/2.1;
  if(age<=0||age>=1)continue;
  const q=swim(when);
  c.strokeStyle='rgba(230,241,220,'+(.53*Math.sin(Math.PI*Math.sqrt(age))*(1-age))+')';
  c.lineWidth=.78-.33*age;c.beginPath();
  c.ellipse(x+q.x,y+q.y,4+23*age,1+5.1*age,0,0,2*Math.PI);c.stroke();
 }
 const bob=Math.sin((t-1.5)*4.9);
 const depth=33-27*peek+paddle*1.6+peek*1.45*bob;
 c.save();c.beginPath();c.rect(px-35,water-56,70,56);c.clip();
 guest(px,water+depth,'peek',.96*peek,40,.11*Math.sin(3*t)+.13*paddle);
 c.restore();
 // A low bow ripple masks the cut at water level.
 c.globalAlpha*=peek;
 c.lineCap='round';c.lineWidth=.74;c.strokeStyle='rgba(236,244,219,.55)';
 c.beginPath();c.ellipse(px,water-.35,9.5+.82*bob,1.46,0,-.19,Math.PI+.21);c.stroke();
 c.restore();
}
// The same contact line drives compositing, independent of the height of a hop.
function welcomeFoot(sc,show){
 const t=sc.phase-show.start,u=smooth((t-1.1)/3.9),id=show.id;
 const dy=id==='creek'?32-63*u:id==='lakeshore'?swim(t).y:
  id==='south'?-5-6*Math.sin(u*Math.PI):id==='meadow'?9-21*u:0;
 return show.point.y+dy/sc.h;
}
function lunchOnPath(sc,c,site,lift=0,alpha=1){
 const art=sc.assets?.willinckiiBundle;
 if(!art||alpha<=0)return;
 const x=site.x*sc.w,y=site.y*sc.h;
 c.save();c.globalAlpha*=alpha;
 ForestSurfaces.wash(c,x,y,9,1.9,'63,55,28',.22*(1-lift),1);
 c.drawImage(art,x-11-3*lift,y-13-7*lift,22,14);
 c.restore();
}
function welcome(sc,c,s){
 const show=sc.regionWelcome;
 if(!show)return;
 const t=sc.phase-show.start,fade=smooth((t-.25)/.68)*(1-smooth((t-5.6)/1.15));
 if(t>6.8||sc.editing||sc.inspector||s.settings.reducedMotion||!Forest.World.areaOpen(s,show.id)){
  sc.regionWelcome=null;return;
 }
 if(!fade){
  const d=s.firstDay?.trail?.discovery;
  if(t>6&&show.id==='lower'&&show.pet&&d?.lunch&&!d.found?.duri)lunchOnPath(sc,c,d.lunch);
  return;
 }
 const {id,point,pet}=show,x=point.x*sc.w,y=point.y*sc.h;
 const u=smooth((t-1.1)/3.9),ground=welcomeFoot(sc,show)*sc.h;
 // Flatten the complete rig to one alpha mask before tinting. No coat, eyes or props.
 function guest(px,py,k,alpha,size=34,angle=0){
  if(!pet||alpha<=0)return;
  const tile=sc.glimpseTile??=ForestEffects.canvas(192,192),ink=tile.getContext('2d');
  ink.clearRect(0,0,192,192);ink.save();
  ink.translate(96,157);ink.scale(142/1254,142/1254);ink.translate(-627,-1065.9);
  ForestRig.draw(ink,sc.assets,{species:pet.species,young:true,stage:0,phase:t,kind:k,expression:'happy',personality:pet.personality});
  ink.restore();
  // Blur only the changing alpha mask, never the world. Two small reusable
  // canvases give a feathered core and a wider wash without a full-screen filter.
  const core=sc.glimpseCore??=ForestEffects.canvas(48,48);
  const mist=sc.glimpseMist??=ForestEffects.canvas(13,13);
  const brush=core.getContext('2d'),wash=mist.getContext('2d');
  brush.imageSmoothingQuality='medium';
  brush.globalCompositeOperation='copy';brush.drawImage(tile,0,0,core.width,core.height);
  brush.globalCompositeOperation='source-in';
  if(!sc.glimpseTint){
   const tint=brush.createLinearGradient(0,9,0,39);
   tint.addColorStop(0,'rgba(37,52,54,.78)');tint.addColorStop(.56,'#1f3032');
   tint.addColorStop(1,'rgba(51,66,68,.68)');sc.glimpseTint=tint;
  }
  brush.fillStyle=sc.glimpseTint;brush.fillRect(0,0,core.width,core.height);
  wash.globalCompositeOperation='copy';wash.imageSmoothingQuality='medium';wash.drawImage(core,0,0,13,13);
  c.save();c.translate(px,py);c.rotate(angle);c.scale(size/142,size/142);
  c.imageSmoothingEnabled=true;
  const opacity=c.globalAlpha*alpha;
  c.globalAlpha=opacity*.20;c.drawImage(mist,-96,-157,192,192);
  c.globalAlpha=opacity*.46;c.drawImage(core,-96,-157,192,192);c.restore();
 }
 c.save();c.globalAlpha*=fade;
 if(id==='lakeshore'){
  lakeGlimpse(c,x,y,t,guest);
 }else if(id==='lower'){
  const step=smooth((t-.55)/1.95),away=smooth((t-3.15)/2.24);
  const px=x-38+62*step+40*away;
  const lower=smooth((t-2.45)/.49)-smooth((t-2.94)/.38);
  guest(px,ground+lower*3-1.6*Math.abs(Math.sin((step+away)*Math.PI*5)),step===1&&!away?'peek':'walk',
   .92*(1-smooth((t-4.6)/.81)),39);
  const d=s.firstDay?.trail?.discovery;
  if(pet&&d?.lunch&&!d.found?.duri){
   c.restore();c.save(); // The lunch stays after the shadow fades.
   lunchOnPath(sc,c,d.lunch,1-smooth((t-2.39)/.61),smooth((t-2.12)/.39));
  }
 }else if(id==='creek'){
  const b=u*3,hop=Math.sin(Math.PI*(b%1)),px=x-49+98*u,py=ground;
  ForestSurfaces.wash(c,px,py,10-hop*3,2,'41,59,48',.42,1);
  guest(px,py-17*hop,'walk',.93*smooth((t-.7)/.67)*(1-smooth((t-4.55)/.64)),30);
  for(let i=1;i<=2;i++){
   const a=(b-i)*1.9;if(a<0||a>1)continue;
   c.strokeStyle='rgba(255,254,223,'+(1-a)+')';c.lineWidth=.88;
   c.beginPath();c.ellipse(x-49+98*i/3,y+32-63*i/3,4+16*a,1+4*a,0,0,2*Math.PI);c.stroke();
  }
 }else if(id==='meadow'){
  const hop=Math.abs(Math.sin(u*3*Math.PI));
  ForestSurfaces.wash(c,x-42+102*u,ground,8-hop*2,1.7,'60,51,25',.3,1);
  guest(x-42+102*u,ground-6*hop,'walk',.91*smooth((t-.85)/.72)*(1-smooth((t-4.22)/.86)),37);
  for(let i=0;i<11;i++){
   const a=(t*.19+i*.148)%1;
   c.strokeStyle='#fff4d4bd';c.lineWidth=1.22;c.beginPath();
   const px=x-138+276*a,py=y+29*Math.cos(t+i*3)-i*4;
   c.moveTo(px,py);c.quadraticCurveTo(px+3,py-2,px+8,py-1);c.stroke();
  }
 }else if(id==='south'){
  guest(x-12+u*31,ground,'peek',.9*smooth((t-1.36)/.8)*(1-smooth((t-3.6)/.86)));
  for(let i=0;i<17;i++){
   const a=(t-.31-i*.11)/3.8;if(a<=0||a>=1)continue;
   const rot=a*5+i,px=x-90+180*a+Math.sin(rot)*22,py=y+8+Math.cos(rot)*14-25*Math.sin(a*Math.PI);
   sc.drawFallenLeaf(px,py,rot,25+i%5*3,3+i,Math.sin(a*Math.PI));
  }
 }
 c.restore();
}
return {lunchOnPath,bambooLeaf,welcomeFoot,welcome,begin,frame,foreground,entrance,regionalEntrance,meadowFoot,watching,trail};
});
