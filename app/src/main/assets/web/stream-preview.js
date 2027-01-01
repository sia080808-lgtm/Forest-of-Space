'use strict';
(() => {
 const W=ForestWaterway;
 const track={x:-1.48,y:.38,x1:4.54,y1:4.17};
 const RESOLUTION=1.2, TEXTURE_LENGTH=760;
 // The painted banks sit around 36% and 64% of the source image.
 const BANK_SPREAD=1/.28;
 const clamp=(v,lo,hi)=>Math.max(lo,Math.min(v,hi));

 function paintedWaterway(g){
  const main=g.main;
  const extend=(a,b,dx,r)=>({x:a.x+dx,y:a.y+dx*(a.y-b.y)/(a.x-b.x),r:a.r*r});
  const first=main[0],second=main[1],last=main.at(-1),before=main.at(-2);
  return W.bankGeometry([extend(first,second,-.59,.045),extend(first,second,-.26,.90),...main,
   extend(last,before,.26,.90),extend(last,before,.59,.045)]);
 }

 function shape(ctx,polygon,w,h){
  for(const [i,p] of polygon.entries()){
   const x=(p.x-track.x)*w,y=(p.y-track.y)*h;
   if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);
  }
  ctx.closePath();
 }

 function paperBlend(image){
  const tile=ForestEffects.canvas(image.width,image.height),c=tile.getContext('2d',{willReadFrequently:true});
  c.drawImage(image,0,0);
  const pixels=c.getImageData(0,0,tile.width,tile.height),rgba=pixels.data;
  for(let y=0;y<tile.height;y++){
   const shoulder=clamp((Math.abs(y/tile.height-.5)-.105)/.085,0,1);
   if(!shoulder)continue;
   const end=(y+1)*tile.width*4;
   for(let i=y*tile.width*4;i<end;i+=4){
    if(rgba[i+3]===0)continue;
    const light=Math.min(rgba[i],rgba[i+1],rgba[i+2]);
    // Let the original ground show through the pale paper around the painted sand and plants.
    rgba[i+3]*=1-shoulder*clamp((light-199)/32,0,1)*.99;
   }
  }
  c.putImageData(pixels,0,0);
  return tile;
 }

 function winterPigments(source){
  const tile=ForestEffects.canvas(source.width,source.height),c=tile.getContext('2d',{willReadFrequently:true});
  c.drawImage(source,0,0);
  const pixels=c.getImageData(0,0,tile.width,tile.height),rgba=pixels.data;
  for(let y=0;y<tile.height;y++){
   const bank=clamp((Math.abs(y/tile.height-.5)-.108)/.09,0,1);
   for(let i=y*tile.width*4,end=i+tile.width*4;i<end;i+=4){
    if(!rgba[i+3])continue;
    const r=rgba[i],g=rgba[i+1],b=rgba[i+2],light=.22*r+.58*g+.20*b;
    // Convert the sand and reeds to snow pigments while retaining the watercolor grain and stones below the ice.
    const snow=bank*clamp((r-b+3)/21,0,1);
    const depth=(light-178)*.91;
    rgba[i]=151+depth+snow*39;
    rgba[i+1]=178+depth*.83+snow*25;
    rgba[i+2]=185+depth*.75+snow*19;
    if(bank)rgba[i+3]*=1-bank*clamp((light-211)/42,0,.92);
   }
  }
  c.putImageData(pixels,0,0);
  return tile;
 }

 function paintedSections(polygon,w,h){
  const sections=[];
  for(let i=0;i<polygon.length/2;i++){
   const a=polygon[polygon.length-1-i],b=polygon[i];
   const x=((a.x+b.x)/2-track.x)*w,y=((a.y+b.y)/2-track.y)*h;
   const nx=(b.x-a.x)*w*BANK_SPREAD/2,ny=(b.y-a.y)*h*BANK_SPREAD/2;
   sections.push({x,y,nx,ny});
  }
  return sections;
 }

 function triangle(c,art,origin,along,across,u0,u1,v0,v1){
  const ux=(along.x-origin.x)/(u1-u0),uy=(along.y-origin.y)/(u1-u0);
  const vx=(across.x-origin.x)/(v1-v0),vy=(across.y-origin.y)/(v1-v0);
  const corners=[origin,along,across];
  c.save();c.beginPath();
  // Offset each clip edge outward by a pixel. Radial padding leaves thin gaps
  // along the nearly parallel edges of these long, narrow triangles.
  for(const [i,p] of corners.entries()){
   const before=corners[(i+2)%3],after=corners[(i+1)%3];
   const a=Math.hypot(p.x-before.x,p.y-before.y),b=Math.hypot(after.x-p.x,after.y-p.y);
   const ax=(p.y-before.y)/a,ay=(before.x-p.x)/a;
   const bx=(after.y-p.y)/b,by=(p.x-after.x)/b;
   const factor=.9/Math.max(.045,1+ax*bx+ay*by);
   c.lineTo(p.x+(ax+bx)*factor,p.y+(ay+by)*factor);
  }
  c.closePath();c.clip();
  c.transform(ux,uy,vx,vy,origin.x-ux*u0-vx*v0,origin.y-uy*u0-vy*v0);
  const left=Math.max(0,Math.min(u0,u1)-5),right=Math.min(art.width,Math.max(u0,u1)+5);
  c.drawImage(art,left,0,right-left,art.height,left,0,right-left,art.height);
  c.restore();
 }

 const pointOnBank=(p,side)=>({x:p.x+p.nx*side,y:p.y+p.ny*side});
 const area=(a,b,d)=>(b.x-a.x)*(d.y-a.y)-(b.y-a.y)*(d.x-a.x);

 function paintStrip(c,art,sections,polygon,w,h){
  let phase=0,reverse=false;
  const segments=[];
  let folded=false;
  const blend=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,nx:a.nx+(b.nx-a.nx)*t,ny:a.ny+(b.ny-a.ny)*t});
  for(let i=1;i<sections.length;i++){
   const a=sections[i-1],b=sections[i],length=Math.hypot(b.x-a.x,b.y-a.y);
   for(let step=0;step<length;){
    const end=Math.min(length,step+TEXTURE_LENGTH-phase),span=end-step;
    if(span<1e-5)break;
    const left=blend(a,b,step/length),right=blend(a,b,end/length);
    const u0=art.width*(reverse?1-phase/TEXTURE_LENGTH:phase/TEXTURE_LENGTH);
    phase+=span;
    const u1=art.width*(reverse?1-phase/TEXTURE_LENGTH:phase/TEXTURE_LENGTH);
    const lt=pointOnBank(left,-1),lb=pointOnBank(left,1);
    const rt=pointOnBank(right,-1),rb=pointOnBank(right,1);
    const upper=area(lt,rt,lb)>0,lower=area(rb,lb,rt)>0;
    folded||=!upper||!lower;
    segments.push({lt,lb,rt,rb,u0,u1,upper,lower});
    if(phase>=TEXTURE_LENGTH-1e-5){phase=0;reverse=!reverse;}
    step=end;
   }
  }
  // Very tight player bends can fold the outer art. Cover only the walk-blocking
  // outline first, then place the correctly oriented artwork over its water.
  if(folded){
   c.fillStyle='rgba(194,203,183,.92)';c.beginPath();shape(c,polygon,w,h);c.fill('evenodd');
  }
  for(const {lt,lb,rt,rb,u0,u1,upper,lower} of segments){
   if(upper)triangle(c,art,lt,rt,lb,u0,u1,0,art.height);
   if(lower)triangle(c,art,rb,lb,rt,u1,u0,art.height,0);
  }
 }

 function makeSurface(art,polygon,sections,w,h){
  const x=Math.floor(Math.min(...sections.map(p=>p.x-Math.abs(p.nx))))-4;
  const y=Math.floor(Math.min(...sections.map(p=>p.y-Math.abs(p.ny))))-4;
  const right=Math.ceil(Math.max(...sections.map(p=>p.x+Math.abs(p.nx))))+4;
  const bottom=Math.ceil(Math.max(...sections.map(p=>p.y+Math.abs(p.ny))))+4;
  const image=ForestEffects.canvas(Math.ceil((right-x)*RESOLUTION),Math.ceil((bottom-y)*RESOLUTION)),c=image.getContext('2d');
  c.scale(RESOLUTION,RESOLUTION);c.translate(-x,-y);c.imageSmoothingQuality='high';
  paintStrip(c,art,sections,polygon,w,h);
  return {image,x,y};
 }

 // The released draft, comparison and live channel share the same painted bed.
 function riverBed(scene,tile,polygon,motion,w,h,g,season){
  const surface=makeSurface(tile,polygon,motion.stations,w,h);
  const ink=surface.image.getContext('2d');
  if(season!=='winter')paintPools(ink,motion);
  ink.save();ink.translate(-track.x*w,-track.y*h);
  globalThis.ForestRegionalArt?.creek?.bank?.(scene,ink,w,h,g,season);
  ink.restore();
  surface.bankSeason=season;surface.bankFixtures=g.fixtures;
  return surface;
 }

 function blitSurface(c,surface,originX,originY,view,w,h){
  const {image,x,y,resolution=RESOLUTION}=surface;
  const left=originX+x,top=originY+y,width=image.width/resolution,height=image.height/resolution;
  const sample=ForestEffects.staticTexture(c,image,width,height);
  if(!view){c.drawImage(sample,left,top,width,height);return;}
  // Leave room for the image filter so a pan cannot expose the source crop edge.
  const sx=sample.width/width,sy=sample.height/height;
  const x0=Math.max(0,Math.floor((view.x0*w-left)*sx)-4);
  const y0=Math.max(0,Math.floor((view.y0*h-top)*sy)-4);
  const x1=Math.min(sample.width,Math.ceil((view.x1*w-left)*sx)+4);
  const y1=Math.min(sample.height,Math.ceil((view.y1*h-top)*sy)+4);
  const sw=x1-x0,sh=y1-y0;
  if(sw<=0||sh<=0)return;
  c.drawImage(sample,x0,y0,sw,sh,left+x0/sx,top+y0/sy,sw/sx,sh/sy);
 }

 // A still, broken ribbon of deeper pigment follows the channel, leaving a
 // pale shelf at its edges. Paint it once with the existing paper. Curves,
 // narrowed reaches and rebuilt player paths all use the live bank normals.
 function paintPools(c,motion){
  const {stations,length}=motion;
  if(length<42)return;
  c.save();c.clip(motion.mask,'evenodd');
  const alpha=c.globalAlpha;
  const wash=col=>{
   const g=c.createRadialGradient(0,0,0,0,0,1);
   g.addColorStop(0,col);g.addColorStop(.5,col+'85');g.addColorStop(1,col+'00');
   return g;
  };
  const blue=wash('#145567'),sand=wash('#edda9d'),moss=wash('#28564b');
  // Each dab tapers into the next with no seam at a segment boundary.
  const dab=(u,v,w,h,pigment,strength)=>{
   c.save();c.translate(u,v);c.scale(w,h);c.globalAlpha=alpha*strength;
   c.fillStyle=pigment;c.fillRect(-1,-1,2,2);c.restore();
  };
  for(let d=31;d<length-15;d+=23){
   const far=currentPoint(stations,d,-1),near=currentPoint(stations,d,1);
   const rx=(near.x-far.x)*.5,ry=(near.y-far.y)*.5;
   const breadth=Math.hypot(rx,ry);
   if(breadth<6)continue;
   const x=far.x+rx,y=far.y+ry;
   const wave=Math.sin(d/62)*.53+.47*Math.sin(.4+d/43);
   const bend=.20*wave-.12,ink=.17+.15*clamp((breadth-15)/20,0,1)+.045*wave;
   c.save();c.translate(x,y);c.rotate(Math.atan2(-rx,ry));c.scale(1,breadth);
   dab(0,bend,52,.87,blue,ink);
   dab(4,.75+wave*.08,37,.21,sand,.16+.09*wave);
   if(wave>.12)dab(-5,-.76,36,.32,moss,.16+.18*wave);
   c.restore();
  }
  c.restore();
 }

 const grain=n=>{const v=Math.sin(n*127.1+17.3)*43758.5453;return v-Math.floor(v);};

 function bedGeometry(polygon,sections,w,h){
  const mask=new Path2D();
  shape(mask,polygon,w,h);
  let length=0;
  const stations=sections.map((p,i)=>{
   const before=sections[i-1];
   if(before)length+=Math.hypot(p.x-before.x,p.y-before.y);
   return {...p,d:length};
  });
  return {mask,stations,length};
 }

 function makeMotion(polygon,sections,w,h){
  const {mask,stations,length}=bedGeometry(polygon,sections,w,h);
  const streaks=[];
  for(const [lane,side,speed,spacing] of [[0,-.49,15,55],[1,-.05,22,48],[2,.43,17,61]]){
   for(let start=8+lane*17;start<length;start+=spacing){
    const seed=start+lane*713;
    streaks.push({
     start:start+grain(seed)*21,speed,side:side+(grain(seed+1)-.5)*.21,
     span:8+grain(seed+2)*15,opacity:.28+grain(seed+3)*.25,seed
    });
   }
  }
  const drops=[];
  for(let start=15;start<length;start+=41){
   const seed=start+493,period=1.15+grain(seed)*1.5;
   drops.push({start,seed,period,delay:grain(seed+1)*period,density:grain(seed+2)});
  }
  const leaves=[];
  for(let start=33;start<length;start+=93){
   const seed=start+219;
   leaves.push({start:start+grain(seed)*44,seed,side:(grain(seed+1)-.5)*1.23,speed:12+grain(seed+2)*7});
  }
  return {mask,stations,length,streaks,drops,leaves,clock:0};
 }

 function currentPoint(stations,distance,side){
  let lo=0,hi=stations.length-1;
  while(hi-lo>1){
   const mid=(lo+hi)>>1;
   if(stations[mid].d<=distance)lo=mid;else hi=mid;
  }
  const a=stations[lo],b=stations[hi],t=clamp((distance-a.d)/(b.d-a.d||1),0,1);
  const offset=side/BANK_SPREAD;
  return {
   x:a.x+(b.x-a.x)*t+(a.nx+(b.nx-a.nx)*t)*offset,
   y:a.y+(b.y-a.y)*t+(a.ny+(b.ny-a.ny)*t)*offset
  };
 }

 function channelBand(path,stations,a,b){
  const point=(p,side)=>path.lineTo(p.x+p.nx*side/BANK_SPREAD,p.y+p.ny*side/BANK_SPREAD);
  const first=stations[0];
  path.moveTo(first.x+first.nx*a/BANK_SPREAD,first.y+first.ny*a/BANK_SPREAD);
  for(const p of stations)point(p,a);
  for(let i=stations.length-1;i>=0;i--)point(stations[i],b);
  path.closePath();
 }

 function weatherPaths(motion,spread,ice){
  const freeze=Math.round(ice*20)/20;
  const key=spread+':'+freeze;
  if(motion.weather?.key===key)return motion.weather;
  const {stations}=motion,width=1+.20*spread,water=spread?new Path2D():motion.mask;
  let fringe,frozen,liquid=water;
  if(spread){
   channelBand(water,stations,-width,width);
   fringe=new Path2D();
   channelBand(fringe,stations,-width-.06*spread,width+.06*spread);
  }
  if(freeze){
   frozen=new Path2D();
   if(freeze===1){
    channelBand(frozen,stations,-width,width);
    liquid=null;
   }
   else{
    const middle=width*(1-freeze);
    channelBand(frozen,stations,-width,-middle);
    channelBand(frozen,stations,middle,width);
    liquid=new Path2D();
    channelBand(liquid,stations,-middle,middle);
   }

  }
  return motion.weather={key,water,fringe,frozen,liquid,width,freeze};
 }


 function iceBends(motion){
  const {stations,length}=motion;
  // Pick a bend from each stretch so the fine details stay sparse on both long and edited creeks.
  return [.29,.53,.75].map((portion,index)=>{
   let best={distance:portion*length,side:index===1?-1:1},strength=-1;
   for(const p of stations){
    if(Math.abs(p.d-portion*length)>.085*length)continue;
    const a=currentPoint(stations,p.d-20,0),b=currentPoint(stations,p.d+20,0);
    const ax=p.x-a.x,ay=p.y-a.y,bx=b.x-p.x,by=b.y-p.y;
    const turn=(ax*by-ay*bx)/(Math.hypot(ax,ay)*Math.hypot(bx,by)||1);
    const score=Math.hypot(p.nx,p.ny)*(.1+Math.abs(turn));
    if(score>strength){strength=score;best={distance:p.d,side:turn<0?-1:1};}
   }
   return best;
  });
 }


 function iceDetails(motion,width){
  const {stations}=motion;
  const bends=motion.iceBends??=iceBends(motion);
  const hairlines=new Path2D(),tips=new Path2D(),dust=[];
  for(const [i,{distance,side}] of bends.entries()){
   if(i!==1){
    const bank=currentPoint(stations,distance,side*width*.97);
    const inner=currentPoint(stations,distance,side*width*.21);
    const r=clamp(Math.hypot(bank.x-inner.x,bank.y-inner.y)*1.35,5,15);
    dust.push({x:bank.x-r,y:bank.y-r,size:r*2});
   }
   const trace=(path,points)=>{
    for(const [j,[along,across]] of points.entries()){
     const q=currentPoint(stations,distance+along,side*width*across);
     if(j)path.lineTo(q.x,q.y);else path.moveTo(q.x,q.y);
    }
   };
   trace(hairlines,[[-8,.86],[-6,.75],[-7,.67],[-3.5,.54],[-2,.42],[1,.30],[.5,.21],[5,.05]]);
   trace(tips,[[5,.05],[6,-.04],[8,-.13]]);
   trace(tips,[[-3.5,.54],[-.5,.60],[1,.60],[3,.66]]);
  }
  return {width,hairlines,tips,dust};
 }

 function frostBands(stations,width,count){
  const rims=[-1,1].map(side=>stations.map(p=>({
   x:p.x+p.nx*side*width/BANK_SPREAD,y:p.y+p.ny*side*width/BANK_SPREAD,
   dx:p.nx*side*width/BANK_SPREAD,dy:p.ny*side*width/BANK_SPREAD,
    spread:1+.28*Math.sin(p.d*.041+side*2.4)+.17*Math.sin(p.d*.106-side*.8)
  })));
  return Array.from({length:count},(_,i)=>{
   const t=i/count,reach=.37*(1-t),path=new Path2D();
   for(const rim of rims){
    const first=rim[0];path.moveTo(first.x,first.y);
    for(const p of rim)path.lineTo(p.x,p.y);
    for(let j=rim.length-1;j>=0;j--){
     const p=rim[j],fade=reach*p.spread;
     path.lineTo(p.x-p.dx*fade,p.y-p.dy*fade);
    }
    path.closePath();
   }
   const opacity=(.16+.30*t)/count;
   return {path,color:'rgba(242,247,244,'+opacity+')'};
  });
 }

 // Cross-section from the shadow on the ice to the shoulder that fades into the snow on land.
 const snowRidgeInk=[
  [-.43,.36,'rgba(102,133,147,.11)'],[-.29,.22,'rgba(102,133,147,.13)'],
  [-.14,1.14,'rgba(195,216,223,.22)'],[-.13,.94,'rgba(224,237,240,.39)'],
  [-.10,.75,'rgba(240,247,246,.53)'],[-.055,.60,'rgba(247,251,248,.58)'],
  [.025,.44,'rgba(252,253,249,.73)']
 ];

 function snowRidge(motion,width,cover,w,h){
  const {stations,length}=motion,{groundSnowAt}=ForestEffects;
  const originX=track.x*w,originY=track.y*h;
  const rims=[];
  for(const side of [-1,1]){
   const raw=[];
   const samples=Math.ceil(length/4);
   for(let i=0;i<=samples;i++){
    const d=i*length/samples;
    const center=currentPoint(stations,d,0),shore=currentPoint(stations,d,side*width);
    const halfWidth=Math.hypot(shore.x-center.x,shore.y-center.y);
    const nx=(shore.x-center.x)/(halfWidth||1),ny=(shore.y-center.y)/(halfWidth||1);
    const snow=groundSnowAt(cover,{x:(originX+shore.x+nx*10)/w,y:(originY+shore.y+ny*10)/h});
    raw.push({x:shore.x,y:shore.y,nx,ny,halfWidth,snow,d});
   }
   const rim=raw.map(({x,y,nx,ny,halfWidth,d},i)=>{
    // Read past the fine grains in the ground mask so small drifts rise and sink smoothly.
    const sample=k=>raw[clamp(i+k,0,samples)].snow;
    const snow=(sample(-4)+2*sample(-2)+3*sample(0)+2*sample(2)+sample(4))/9;
    const depth=clamp((snow-.15)/.75,0,1),taper=clamp(halfWidth/8,0,1);
    const drift=1+.37*Math.sin(d*.040+side*2.5)+.14*Math.sin(d*.096+side*.8);
    const shape=taper*depth*drift;
    return {x,y,nx,ny,land:(side<0?24:18)*shape,ice:Math.min(22,halfWidth*.70)*shape};
   });
   if(rim.some(p=>p.land>.01))rims.push(rim);
  }
  if(!rims.length)return null;
  const points=rims.flat(),pad=52,resolution=.44;
  const x=Math.floor(Math.min(...points.map(p=>p.x))-pad);
  const y=Math.floor(Math.min(...points.map(p=>p.y))-pad);
  const right=Math.ceil(Math.max(...points.map(p=>p.x))+pad);
  const bottom=Math.ceil(Math.max(...points.map(p=>p.y))+pad);
  const sw=Math.ceil((right-x)*resolution),sh=Math.ceil((bottom-y)*resolution);
  const ink=ForestEffects.canvas(sw,sh),c=ink.getContext('2d');
  c.setTransform(resolution,0,0,resolution,-x*resolution,-y*resolution);
  for(const [near,far,fill] of snowRidgeInk){
   const path=new Path2D();
   // An inward reach scaled by the channel width always leaves the midstream ice exposed.
   const edge=(p,u)=>u*(u<0?p.ice:p.land);
   const point=(p,u,first)=>{
    const d=edge(p,u);
    if(first)path.moveTo(p.x+p.nx*d,p.y+p.ny*d);
    else path.lineTo(p.x+p.nx*d,p.y+p.ny*d);
   };
   for(const rim of rims){
    for(const [i,p] of rim.entries())point(p,near,i===0);
    for(let i=rim.length-1;i>=0;i--)point(rim[i],far,false);
    path.closePath();
   }
   c.fillStyle=fill;c.fill(path,'evenodd');
  }
  const image=ForestEffects.canvas(sw,sh),wash=image.getContext('2d');
  wash.filter='blur(1px)';wash.drawImage(ink,0,0);
  return {image,x,y,resolution};
 }

 function bankPowder(){
  const tile=ForestEffects.canvas(32,32),c=tile.getContext('2d');
  const dust=c.createRadialGradient(16,16,0,16,16,16);
  dust.addColorStop(0,'rgba(247,248,241,.78)');
  dust.addColorStop(.42,'rgba(242,245,240,.35)');
  dust.addColorStop(1,'rgba(239,244,241,0)');
  c.fillStyle=dust;c.fillRect(0,0,32,32);
  return tile;
 }

 function coverWater(c,paths,rise,ice,motion,{originX,originY,paint,powder,close,w,h,view}){
  if(!paths.fringe&&!paths.frozen)return;
  c.save();c.translate(originX,originY);
  const opacity=c.globalAlpha;
  if(paths.fringe){
   c.fillStyle='#b0c7bb';c.globalAlpha=opacity*.17*rise;c.fill(paths.fringe,'evenodd');
   c.fillStyle='#96b5aa';c.globalAlpha=opacity*.24*rise;c.fill(paths.water,'evenodd');
  }
  if(paths.frozen){
   if(paths.liquid||paths.fringe){
    c.fillStyle='#9ab8c1';c.globalAlpha=opacity*(.55+.45*ice);c.fill(paths.frozen,'evenodd');
   }
   c.save();
   // Keep the painted banks while an open channel is still visible.
   if(paths.liquid)c.clip(paths.frozen,'evenodd');
   c.globalAlpha=opacity;
   c.translate(-originX,-originY);
   blitSurface(c,paint,originX,originY,view,w,h);
   c.restore();
   c.save();c.clip(paths.frozen,'evenodd');
   // Frost geometry depends only on the bank width.
   const detail=motion.iceDetails?.width===paths.width?motion.iceDetails:
    (motion.iceDetails=iceDetails(motion,paths.width));
   c.globalAlpha=opacity;
   if(paths.liquid||paths.fringe){
    // Fully frozen banks already have a painted snow edge.
    const frost=close?(detail.closeFrost??=frostBands(motion.stations,paths.width,16)):
     (detail.wideFrost??=frostBands(motion.stations,paths.width,5));
    for(const {path,color} of frost){c.fillStyle=color;c.fill(path,'evenodd');}
   }
   if(paths.freeze>=.75){
    for(const {x,y,size} of detail.dust)c.drawImage(powder,x,y,size,size);
    c.lineCap='round';c.lineJoin='round';c.lineWidth=.65;
    c.strokeStyle='rgba(70,110,126,.42)';c.stroke(detail.hairlines);
    c.translate(0,.24);
    c.lineWidth=.36;c.strokeStyle='rgba(246,250,247,.65)';c.stroke(detail.hairlines);
    c.lineWidth=.24;c.strokeStyle='rgba(246,250,247,.44)';c.stroke(detail.tips);
   }
   c.restore();
  }
  c.restore();
 }

 const leafArt={
  spring:['cherry-1','cherry-2'],
  summer:['lake-green-leaf'],
  autumn:['maple-1','ginkgo-1','maple-2','ginkgo-2'],
  winter:['maple-2']
 };

 function driftingLeaves(c,motion,assets,season,paths,offscreen,still,eddies){
  const art=leafArt[season];
  if(!art||paths.freeze>=1)return;
  const {stations,length,clock}=motion;
  for(const [i,{start,seed,side,speed}] of motion.leaves.entries()){
   if(season==='summer'&&i%3!==0||season==='spring'&&i%2!==0||season==='winter'&&i%5!==0)continue;
   const spr=assets['prop_'+art[i%art.length]];
   if(!spr)continue;
   const d=(start+(still?0:clock*speed))%length;
   const eddy=!still&&season==='autumn'?eddies.find(k=>Math.abs(k-d)<24):undefined;
   const whirl=eddy===undefined?0:1-Math.abs(eddy-d)/24;
   const phase=clock*2.1+seed;
   const available=paths.width*(1-paths.freeze);
   const offset=side+(still?0:(.08+.26*whirl)*Math.sin(phase));
   const p=currentPoint(stations,d+whirl*3*Math.sin(phase+.7),offset*available);
   if(offscreen(p))continue;
   const size=(season==='spring'?10:season==='summer'?13:15)*(.75+.25*grain(seed+1));
   const k=size/Math.max(spr.width,spr.height);
   c.save();c.translate(p.x,p.y);c.rotate((grain(seed+2)-.5)*2+(still?0:.24*Math.sin(phase)));
   c.globalAlpha=(1-paths.freeze*.68)*Math.min(1,d/22,(length-d)/22)*.87;
   c.drawImage(spr,-spr.width*k/2,-spr.height*k*.37,spr.width*k,spr.height*k*.74);c.restore();
  }
 }

 function waterMotion(c,motion,paths,view,w,h,time,rain,assets,season,still,eddies,sun){
  if(paths.freeze>=1)return;
  const {stations,length,clock}=motion,originX=track.x*w,originY=track.y*h;
  const visible=view?{x0:view.x0*w-originX-26,y0:view.y0*h-originY-26,
   x1:view.x1*w-originX+26,y1:view.y1*h-originY+26}:null;
  const offscreen=p=>visible&&(p.x<visible.x0||p.x>visible.x1||p.y<visible.y0||p.y>visible.y1);
  c.save();c.translate(originX,originY);c.clip(paths.liquid,'evenodd');
  // Use the live liquid clip and world-space bends. The brightest stretch
  // follows the sun across the stream even when the camera is moving.
  if(sun&&sun.direct+sun.warmth>.008){
   const axis=(1.53-1.14*sun.cast)*w-originX;
   const wet=paths.width*(1-paths.freeze);
   let next=35;
   for(const p of stations){
    if(p.d<next)continue;
    const n=grain(p.d);
    next=p.d+54+56*n;
    if(visible&&(p.x<visible.x0-24||p.x>visible.x1+24||p.y<visible.y0-16||p.y>visible.y1+16))continue;
    const r=Math.hypot(p.nx,p.ny)/BANK_SPREAD*wet;
    const falloff=(p.x-axis)/(.51*w);
    const pulse=still?1:.90+.10*Math.cos(1.8*time+n*17);
    ForestEffects.waterSun(c,p.x,p.y,Math.min(57,r*2.5),r*1.07,sun,
     (.22+1.76/(1+falloff*falloff))*pulse*(.76+.24*n));
   }
  }
  if(!still)drawCurrent(c,motion,paths,offscreen,time,rain);
  driftingLeaves(c,motion,assets,season,paths,offscreen,still,eddies);
  c.restore();
 }

 function drawCurrent(c,motion,paths,offscreen,time,rain){
  const {stations,length,clock}=motion,wetWidth=paths.width*(1-paths.freeze);
  c.strokeStyle='#f0f5e7';c.lineCap='round';c.lineWidth=1.2;
  for(const {start,speed,side,span,opacity,seed} of motion.streaks){
   const d=(start+clock*speed)%length;
   if(d<span)continue;
   const across=wetWidth*(side+.09*Math.sin(time*.9+seed));
   const head=currentPoint(stations,d,across);
   if(offscreen(head))continue;
   const middle=currentPoint(stations,d-span*.58,across-.055);
   const tail=currentPoint(stations,d-span,across);
   const fade=Math.min(1,(d-span)/14,(length-d)/14);
   c.globalAlpha=fade*opacity*(.86+.14*Math.sin(time*1.35+seed));
   c.beginPath();c.moveTo(tail.x,tail.y);c.quadraticCurveTo(middle.x,middle.y,head.x,head.y);c.stroke();
  }
  if(rain>.005){
   c.strokeStyle='#edf4e9';c.lineWidth=1;
   for(const {start,seed,period,delay,density} of motion.drops){
    const strength=clamp((rain-density*.88)/.23,0,1);
    if(!strength)continue;
    const clock=(time+delay)/period,impact=seed+Math.floor(clock)*79.1;
    const age=(clock%1)*period;
    if(age>.9)continue;
    const d=start+29*grain(impact);
    if(d>=length)continue;
    const p=currentPoint(stations,d,(grain(impact+1)-.5)*1.6*wetWidth);
    if(offscreen(p))continue;
    const ease=age/.9,spread=1.4+8*ease;
    c.globalAlpha=strength*.68*(1-ease)**1.5;
    c.beginPath();c.ellipse(p.x,p.y,spread,spread*.59,0,0,Math.PI*2);c.stroke();
    if(age>.16&&rain>.38){
     const echo=1.3+8*(age-.16)/.9;
     c.globalAlpha*=.48;c.beginPath();c.ellipse(p.x,p.y,echo,echo*.59,0,0,Math.PI*2);c.stroke();
    }
   }
  }
  c.globalAlpha=1;
 }

 const stoneTiles=new WeakMap();
 function stone(c,art,x,y,size,flip=false,cluster=false,depth=0,capOnly=false){
  let tiles=stoneTiles.get(art);
  if(!tiles){tiles=[];stoneTiles.set(art,tiles);}
  const index=Number(cluster);
  if(!tiles[index]){
   const sw=art.width/3,sh=art.height/2,tile=ForestEffects.canvas(128,128),ctx=tile.getContext('2d');
   ctx.imageSmoothingQuality='high';
   ctx.drawImage(art,0,cluster?sh:0,sw,sh,0,0,tile.width,tile.height);
   tiles[index]=tile;
  }
  c.save();c.translate(x,y);if(flip)c.scale(-1,1);
  if(!capOnly)c.drawImage(tiles[index],-size/2,-size*.51,size,size);
  if(depth)ForestEffects.surfaceSnow(c,tiles[index],depth,[-size/2,-size*.51,size,size]);
  c.restore();
 }

 let frozenFallTile;
 function frozenFall(){
  if(frozenFallTile)return frozenFallTile;
  const tile=ForestEffects.canvas(168,108),c=tile.getContext('2d');
  c.setTransform(2,0,0,2,84,78);
  const apron=c.createRadialGradient(1,4,1,1,4,16);
  apron.addColorStop(0,'rgba(220,236,235,.9)');
  apron.addColorStop(.48,'rgba(174,204,213,.67)');
  apron.addColorStop(1,'rgba(169,201,211,0)');
  c.save();c.translate(1,4);c.scale(1,.46);c.translate(-1,-4);
  c.fillStyle=apron;c.fillRect(-15,-12,32,32);c.restore();
  c.fillStyle='rgba(190,218,224,.48)';c.beginPath();
  c.moveTo(-9,3);c.lineTo(-5,1);c.lineTo(2,1);c.lineTo(9,3);c.lineTo(14,6);
  c.lineTo(6,8);c.lineTo(1,7);c.lineTo(-4,8);c.closePath();c.fill();
  c.strokeStyle='rgba(235,244,242,.59)';c.lineWidth=.55;c.beginPath();
  c.moveTo(-7,5);c.lineTo(-4,7);c.lineTo(1,6.5);
  c.moveTo(5,7);c.lineTo(12,5.8);c.stroke();
  const ice=c.createLinearGradient(-10,-15,10,-7);
  ice.addColorStop(0,'#b1c8cc');
  ice.addColorStop(.26,'#e3eeee');
  ice.addColorStop(.59,'#8caeb9');
  ice.addColorStop(.83,'#c7dee0');
  ice.addColorStop(1,'rgba(192,215,218,.66)');
  c.fillStyle=ice;c.beginPath();
  c.moveTo(-12,-14);c.bezierCurveTo(-9,-17,-4,-16,0,-13);
  c.bezierCurveTo(4,-10,3,-5,7,-1);c.quadraticCurveTo(9,1,12,2);
  c.lineTo(6,4);c.lineTo(3,2.5);c.lineTo(1,6.5);c.lineTo(-1,4);
  c.lineTo(-3,4.5);c.lineTo(-4,1);c.bezierCurveTo(-9,-2,-6,-10,-12,-14);
  c.closePath();c.fill();
  c.fillStyle='rgba(234,245,243,.44)';c.beginPath();
  c.moveTo(-8,-14.5);c.lineTo(-3,-12);c.lineTo(-2,-6);c.lineTo(1,-1);c.lineTo(1,4.5);
  c.lineTo(-2,1);c.lineTo(-4,-5);c.lineTo(-5,-10);c.closePath();c.fill();
  c.lineJoin='round';c.lineWidth=.56;c.strokeStyle='rgba(249,251,246,.73)';
  c.beginPath();c.moveTo(-9,-14);c.lineTo(-6,-12.5);c.lineTo(-4,-9);
  c.moveTo(-3,-6.5);c.lineTo(-2,-2);c.lineTo(0,1);
  c.moveTo(2,-8);c.lineTo(2.5,-4);c.lineTo(5.5,-.5);c.stroke();
  c.strokeStyle='rgba(83,129,148,.46)';c.beginPath();
  c.moveTo(-6,-8);c.lineTo(-3.5,-7);c.lineTo(-1.5,-8);c.lineTo(1,-7);
  c.moveTo(-3.5,-7);c.lineTo(-3.7,-5.8);c.stroke();
  return frozenFallTile=tile;
 }

 function waterfall(c,art,x,y,t,still,ice,flip=false,depth=0){
  c.save();
  if(flip){c.translate(2*x,0);c.scale(-1,1);}
  stone(c,art,x-13,y-12,51,false,true,depth);
  stone(c,art,x+14,y-12,39,true,false,depth);
  const frozen=clamp((ice-.59)/.39,0,1),alpha=c.globalAlpha;
  if(frozen<1){
   c.globalAlpha=alpha*(1-frozen);
   flowingFall(c,x,y,t,still);
  }
  if(frozen){
   c.globalAlpha=alpha*frozen;
   c.drawImage(frozenFall(),x-42,y-39,84,54);
  }
  c.restore();
 }

 function flowingFall(c,x,y,t,still){
  const mist=c.createLinearGradient(x-5,y-14,x+4,y+4);
  mist.addColorStop(0,'rgba(184,207,196,.58)');
  mist.addColorStop(.3,'rgba(239,244,229,.80)');
  mist.addColorStop(.74,'rgba(214,232,220,.50)');
  mist.addColorStop(1,'rgba(234,240,224,0)');
  c.fillStyle=mist;c.beginPath();c.moveTo(x-10,y-14);
  c.bezierCurveTo(x-5,y-13,x-6,y-5,x-2,y+1);
  c.quadraticCurveTo(x+3,y+3,x+8,y+3);
  c.bezierCurveTo(x+2,y-2,x+4,y-10,x-4,y-14);
  c.closePath();c.fill();
  c.lineCap='round';c.lineWidth=.75;c.strokeStyle='rgba(250,248,234,.60)';
  const flicker=still?0:Math.sin(t*3.4)*1.2;
  c.beginPath();c.moveTo(x-7,y-12+flicker);
  c.bezierCurveTo(x-3,y-10,x-4,y-6,x-1,y-1+flicker);c.stroke();
  c.strokeStyle='rgba(244,247,230,.35)';c.beginPath();c.moveTo(x-3,y-11);
  c.quadraticCurveTo(x+1,y-7,x+1,y-4+flicker);c.stroke();
  const circles=still?[.42]:[t*.45%1,(t*.45+.5)%1];
  for(const p of circles){
   c.strokeStyle=`rgba(244,246,234,${.42*(1-p)})`;c.lineWidth=.7;
   c.beginPath();c.ellipse(x+4+p*2,y+2+p*3,3+p*9,1+p*3,.08,.12,Math.PI*1.26);c.stroke();
  }
 }

 function submergedStone(crossing,i,rise){
  const depth=1-Math.abs(2*i/(crossing.stones.length-1)-1);
  return clamp((rise-(.69-.25*depth))/.32,0,1);
 }
 function crossingStones(c,art,crossing,w,h,rise){
  c.save();
  const alpha=c.globalAlpha;
  for(const [i,p] of crossing.stones.entries()){
   const underwater=submergedStone(crossing,i,rise);
   c.globalAlpha=alpha*(1-underwater*.88);
   stone(c,art,p.x*w,p.y*h,p.size,(i%2===1)!==!!crossing.flip);
  }
  c.restore();
 }

 const crossingPaint=new WeakMap();
 function crossingLayer(prop,art,flip,w,h,rise){
  let cached=crossingPaint.get(prop);
  if(!cached||cached.art!==art||cached.flip!==flip||cached.w!==w||cached.h!==h){
   const left=Math.floor(Math.min(...prop.stones.map(p=>p.x*w-p.size/2)))-1;
   const top=Math.floor(Math.min(...prop.stones.map(p=>p.y*h-p.size*.51)))-1;
   const right=Math.ceil(Math.max(...prop.stones.map(p=>p.x*w+p.size/2)))+1;
   const bottom=Math.ceil(Math.max(...prop.stones.map(p=>p.y*h+p.size*.49)))+1;
   cached={art,flip,w,h,box:[left,top,right-left,bottom-top],rise:-1};
   crossingPaint.set(prop,cached);
  }
  const [x,y,width,height]=cached.box;
  const render=(image,level)=>{
   image??=ForestEffects.canvas(width*2,height*2);
   const context=image.getContext('2d');context.setTransform(2,0,0,2,-x*2,-y*2);
   context.clearRect(x,y,width,height);
   crossingStones(context,art,{...prop,flip},w,h,level);
   return image;
  };
  cached.dry??=render(null,0);
  if(rise>.25&&cached.rise!==rise){
   cached.wet=render(cached.wet,rise);
   cached.rise=rise;
  }
  return {image:rise>.25?cached.wet:cached.dry,dry:cached.dry,box:cached.box};
 }

 class StreamPreview{
  constructor(scene,{checkPath,savePath,openPresets,savePlacement,checkPlacement,storePlacement}){
   Object.assign(this,{scene,checkPath,savePath,openPresets,savePlacement,checkPlacement,storePlacement});
  }

  get saved(){return Forest.World.streamLayout(this.scene.state())||W.defaultLayout;}
  get active(){return !!this.mode;}
  get bankDraft(){return this.target?.kind==='bank'?this.previewProp:null;}
  get silvergrassDraft(){
   return this.target?.kind==='silvergrass'?(this.previewProp??(!this.requestedPoint?this.target.pose:null)):null;
  }
  get meadowPuddleDraft(){
   return this.target?.kind==='meadow-puddle'?(this.previewProp??(!this.requestedPoint?this.target.pose:null)):null;
  }
  get fortressDraft(){return this.target?.kind==='fortress-ruin'?this.previewProp:null;}
  get meadowRuinDraft(){return this.target?.kind==='meadow-ruin'?this.previewProp:null;}
  hidesProp(id){return this.target?.id===id&&!!this.previewProp;}

  frontStone(c,bridge,i){
   const sc=this.scene,s=sc.state(),p=bridge.stones[i],flip=ForestCreekNeighbors.flipped(s,bridge.id);
   c.save();c.globalAlpha*=1-submergedStone(bridge,i,Forest.World.streamWater(s).rise)*.88;
   const snow=(sc.objectSnowAt?.(p)||0)*(1-submergedStone(bridge,i,Forest.World.streamWater(s).rise));
   stone(c,sc.sa('terrain'),p.x*sc.w,p.y*sc.h,p.size,(i%2===1)!==!!flip,false,snow);
   c.restore();
  }

  drawCrossing(c,art,prop,w,h,rise){
   const flip=ForestCreekNeighbors.flipped(this.scene.state(),prop.id);
   const {image,dry,box}=crossingLayer(prop,art,flip,w,h,rise);
   // Shade on the water follows each exposed stone. Never bake the
   // current light into the reusable crossing or its touch target.
   const sun=Forest.Environment.solar(this.scene.state());
   for(const [i,p] of prop.stones.entries()){
    const exposed=1-submergedStone(prop,i,rise);
    if(exposed<.01)continue;
    c.save();c.globalAlpha*=exposed;
    globalThis.ForestSeasonalLight?.lowStone(c,sun,p.x*w,p.y*h+p.size*.17,p.size,p.size);
    c.restore();
   }
   c.drawImage(image,...box);
   if(this.scene.groundSnowLayer?.art)for(const [i,p] of prop.stones.entries()){
    const depth=this.scene.objectSnowAt(p)*(1-submergedStone(prop,i,rise));
    if(depth)stone(c,art,p.x*w,p.y*h,p.size,(i%2===1)!==!!flip,false,depth,true);
   }
   this.scene.rememberSprite(c,'stream-crossing',prop.id,dry,box);
  }

  drawPathDraft(c,w,h,art,watercolor,view,season){
   const guide=this.guide;
   if(!guide)return;
   const polygon=this.draftPaint?.guide===guide?this.draftPaint.polygon:paintedWaterway(guide).outlines[0],originX=track.x*w,originY=track.y*h;
   if(this.draftPaint?.guide!==guide){
    const water=new Path2D();shape(water,polygon,w,h);
    this.draftPaint={guide,polygon,water};
   }
   const still=!this.drag?.moved;
   if(still&&(this.draftSurface?.guide!==guide||this.draftSurface.season!==season)){
    this.paintTile??=paperBlend(watercolor);
    const motion=bedGeometry(polygon,paintedSections(polygon,w,h),w,h);
    this.draftSurface={guide,season,paint:riverBed(this.scene,this.paintTile,polygon,motion,w,h,guide,season)};
   }
   if(still&&this.draftSurface){
    blitSurface(c,this.draftSurface.paint,originX,originY,view,w,h);
   }
   c.save();c.translate(originX,originY);
   const water=this.draftPaint.water;
   if(!still){c.fillStyle='rgba(123,166,167,.47)';c.fill(water);}
   c.lineWidth=1.5;c.strokeStyle=this.pathError?'#9a4a3a':'#567367';c.setLineDash([5,5]);c.stroke(water);c.restore();
   this.drawPathFixtures(c,guide,art,w,h);
   return this.draftPaint.water;
  }

  drawPathFixtures(c,guide,art,w,h){
   for(const p of guide.fixtures){
    const flip=ForestCreekNeighbors.flipped(this.scene.state(),p.id);
    if(p.kind==='waterfall')waterfall(c,art,p.x*w,p.y*h,0,true,0,flip);
    else crossingStones(c,art,{...p,flip},w,h,0);
   }
  }

  clipToBanks(c,w,h,bounds,water){
   const x=track.x*w,y=track.y*h;
   const landMasks=this.landMasks??=new WeakMap();
   let cached=landMasks.get(bounds);
   if(cached?.water!==water){
    const path=new Path2D(water);
    path.rect(bounds.x0*w-x,bounds.y0*h-y,(bounds.x1-bounds.x0)*w,(bounds.y1-bounds.y0)*h);
    cached={water,path};
    landMasks.set(bounds,cached);
   }
   c.translate(x,y);c.clip(cached.path,'evenodd');c.translate(-x,-y);
  }

  clipFrameToBanks(c,w,h,view,water){
   const b=this.frameClipBounds;
   // Include the painted creek extensions and keep the clip stable when the camera pans.
   if(!b||view.x0<b.x0||view.y0<b.y0||view.x1>b.x1||view.y1>b.y1){
    this.frameClipBounds={
     x0:Math.min(track.x,view.x0)-1,y0:Math.min(track.y,view.y0)-1,
     x1:Math.max(track.x1,view.x1)+1,y1:Math.max(track.y1,view.y1)+1
    };
   }
   this.clipToBanks(c,w,h,this.frameClipBounds,water);
  }

  drawSnowBanks(c,w,h,cover,water,amount,view){
   const motion=this.motion,paths=motion?.weather;
   if(!paths||paths.water!==water||paths.liquid||this.mode==='path'||this.comparing)return;
   if(!cover.art||!amount){motion.snowRidge=null;return;}
   const source=[paths.width,cover.layout,cover.key].join(':');
   if(motion.snowRidge?.source!==source){
    // Tiny changes in snow on the ground need no new bank painting.
    const depth=cover.state.patches.map(p=>p.exposure>0?Math.round(clamp((p.snowWater||0)/(12*p.exposure),0,1)*8):0);
    const key=[paths.width,cover.layout,cover.thaw,...depth].join(':');
    if(motion.snowRidge?.key!==key)motion.snowRidge={key,paint:snowRidge(motion,paths.width,cover,w,h)};
    motion.snowRidge.source=source;
   }
   if(!motion.snowRidge.paint)return;
   c.save();c.globalAlpha*=amount;
   blitSurface(c,motion.snowRidge.paint,track.x*w,track.y*h,view,w,h);
   c.restore();
  }

  draw(c,w,h,s,view,creekWater=[]){
   const scene=this.scene,watercolor=scene.assets.southernWatercolor,art=scene.sa('terrain');
   const layout=Forest.World.streamLayout(s),g=Forest.World.streamGeometry(s);
   if(!watercolor||!art||!g)return;
   const cal=Forest.Environment.calendar(s),seasonArt=cal.blend<.5?cal.prev:cal.id;
   if(this.mode==='path'&&!this.comparing)return this.drawPathDraft(c,w,h,art,watercolor,view,seasonArt);
   if(this.surfacePoints!==layout.points){
    if(!this.paintGeometry||!W.samePoints(layout,{points:this.surfacePoints})){
     this.paintGeometry=paintedWaterway(g);
     this.surface=null;
     this.winterSurface=null;
     this.motion=null;
    }
    this.surfacePoints=layout.points;
   }
   const {box,outlines}=this.paintGeometry;
   if(view&&(view.y1<box.y0-.16||view.y0>box.y1+.16||view.x1<box.x0-.22||view.x0>box.x1+.22))return;
   const polygon=outlines[0];
   this.motion??=makeMotion(polygon,paintedSections(polygon,w,h),w,h);
   const motion=this.motion;
   const world=Forest.World,ice=world.streamIce(s);
   // Reuse the live bed. Camera motion and changes in water level must
   // never allocate a second texture or trigger another bank painting.
   const bank=globalThis.ForestRegionalArt?.creek?.bank;
   if((this.comparing||ice<1)&&(!this.surface||bank&&
     (this.surface.bankSeason!==seasonArt||this.surface.bankFixtures!==g.fixtures))){
    this.paintTile??=paperBlend(watercolor);
    this.surface=riverBed(scene,this.paintTile,polygon,motion,w,h,g,seasonArt);
   }
   c.save();
   c.beginPath();c.rect(track.x*w,track.y*h,(track.x1-track.x)*w,(track.y1-track.y)*h);c.clip();
   if(this.comparing){
    blitSurface(c,this.surface,track.x*w,track.y*h,view,w,h);
    this.drawPathFixtures(c,g,art,w,h);
    c.restore();return this.motion.mask;
   }
   const rise=world.streamWater(s).rise,time=scene.phase||0,still=s.settings.reducedMotion;
   if(motion.crossings!==g.crossings){
    motion.crossings=g.crossings;
    motion.eddies=g.crossings.map(q=>{
     const x=(q.x-track.x)*w,y=(q.y-track.y)*h;
     let nearest=motion.stations[0],distance=Infinity;
     for(const p of motion.stations){
      const d=(p.x-x)**2+(p.y-y)**2;
      if(d<distance){nearest=p;distance=d;}
     }
     return nearest.d;
    });
   }
   const delta=clamp(time-(motion.last??time),0,.14);
   if(!still&&ice<.975)motion.clock+=delta*(1+.7*rise)*(1-.78*ice);
   motion.last=time;
   const paths=weatherPaths(motion,world.streamSpread(s),ice),originX=track.x*w,originY=track.y*h;
   // When the last liquid channel closes, let the frost cover the painted sand and reeds.
   if(ice<1){
    const opacity=c.globalAlpha;
    c.globalAlpha*=Math.min(1,(1-ice)/.025);
    blitSurface(c,this.surface,originX,originY,view,w,h);
    c.globalAlpha=opacity;
   }
   if(paths.frozen&&!this.winterSurface){
    const pigments=winterPigments(this.paintTile??paperBlend(watercolor));
    this.winterSurface=makeSurface(pigments,polygon,motion.stations,w,h);
    this.icePowder??=bankPowder();
   }
   // Only the freeze/thaw transition needs both large painted surfaces.
   if(ice===1){this.surface=null;this.paintTile=null;this.draftSurface=null;}
   if(!paths.frozen)this.winterSurface=null;
   if(paths.liquid)motion.snowRidge=null;
   coverWater(c,paths,rise,ice,motion,{
    originX,originY,paint:this.winterSurface,powder:this.icePowder,close:scene.camera?.z>1.3,w,h,view
   });
   if(paths.liquid&&creekWater.length){
    const pickClip=scene.pickClip;
    c.save();c.translate(originX,originY);scene.clipForPick(c,paths.liquid);c.translate(-originX,-originY);
    for(const pose of creekWater)scene.paintCreek(c,pose,w,h);
    scene.pickClip=pickClip;
    c.restore();
   }
   for(const prop of g.fixtures){
    const {x,y}=prop;
    if(this.hidesProp(prop.id))continue;
    if(view&&(x+.22<view.x0||x-.22>view.x1||y+.18<view.y0||y-.18>view.y1))continue;
    if(prop.kind==='stepping-stones'&&rise>.5)this.drawCrossing(c,art,prop,w,h,rise);
   }
   const environment=Forest.Environment;
   const rain=environment.precipitation(s,'rain'),season=environment.calendar(s).id;
   const sun=!scene.editing&&!this.active&&paths.liquid&&environment.solar(s);
   waterMotion(c,motion,paths,view,w,h,time,rain,scene.assets,season,still,motion.eddies,sun);
   for(const prop of g.fixtures){
    const {x,y}=prop;
    if(this.hidesProp(prop.id))continue;
    if(view&&(x+.22<view.x0||x-.22>view.x1||y+.18<view.y0||y-.18>view.y1))continue;
    if(prop.kind==='waterfall'){
     const px=x*w,py=y*h,flip=ForestCreekNeighbors.flipped(s,prop.id);
     const side=flip?-1:1,light=environment.solar(s);
     globalThis.ForestSeasonalLight?.lowStone(c,light,px-13*side,py-4,51,51);
     globalThis.ForestSeasonalLight?.lowStone(c,light,px+14*side,py-5,39,39);
     waterfall(c,art,px,py,time,still,ice,flip,scene.objectSnowAt?.(prop));
     scene.rememberPick(c,'creek-prop',prop.id,[px-42,py-39,84,54],
      target=>waterfall(target,art,px,py,time,still,ice,flip));
    }
    else if(rise<=.5)this.drawCrossing(c,art,prop,w,h,rise);
   }
   if(this.previewProp&&(this.target.kind==='fall'||this.target.kind==='crossing')){
    c.save();c.globalAlpha=.75;
    const p=this.previewProp;
    if(this.target.kind==='fall')waterfall(c,art,p.x*w,p.y*h,time,still,ice,p.flip);
    else crossingStones(c,art,p,w,h,0);
    c.restore();
   }
   c.restore();
   return paths.water;
  }

  beginPath(){
   if(!Forest.World.areaOpen(this.scene.state(),'creek'))return;
   this.mode='path';this.draft=W.normalise(this.saved);this.pathHistory=[];this.comparing=false;
   this.scene.syncWorld(Forest.World.bounds(this.scene.state()));
   const camera=this.scene.camera;
   this.previousOcclusion=camera.bottom;
   this.updatePathGuide();
   camera.setOverview(false);
   const width=camera.bounds.x1-camera.bounds.x0;
   camera.zoom((camera.vw-12)/(camera.width*camera.fit*width));
   const bends=this.draft.points.slice(W.bendIndex(0),-1);
   const ys=bends.map(point=>point.y);
   camera.follow({x:(camera.bounds.x0+camera.bounds.x1)/2,y:(Math.min(...ys)+Math.max(...ys))/2});
   this.scene.cameraChanged();
   this.cancelButton.focus({preventScroll:true});
  }

  beginPlacement(point,target,onClose){
   if(!Forest.World.areaOpen(this.scene.state(),'creek'))return;
   const flip=target.flip??ForestCreekNeighbors.flipped(this.scene.state(),target.id);
   this.mode='prop';this.target={...target,flip};this.propPoint=point;
   this.onClose=onClose;
   this.previousOcclusion=this.scene.camera.bottom;
   this.original=target.id&&!target.stored&&!target.purchase?{x:point.x,y:point.y,flip:this.target.flip}:null;
   if(this.original)this.sync();
   else this.updatePlacement(point);
   this.cancelButton.focus({preventScroll:true});
  }

  cancel(restoreEditor=true){
   if(!this.active)return false;
   const onClose=this.onClose;
   this.scene.camera.setBottomOcclusion(this.previousOcclusion);
   this.mode=null;this.draft=null;this.guide=null;this.guideLayout=null;this.guideDragging=false;this.drag=null;this.target=null;this.pathHistory=null;this.comparing=false;
   this.onClose=null;this.previousOcclusion=null;
   this.scene.syncWorld(Forest.World.bounds(this.scene.state()));
   this.draftSurface=null;this.draftPaint=null;this.pathError='';this.pathConflict=null;this.pathChecking=false;this.propChecking=false;
   this.original=null;this.propPoint=null;this.requestedPoint=null;this.previewProp=null;this.propError='';
   this.sync();
   if(restoreEditor)onClose?.();
   return true;
  }

  snapshotPath(){return this.draft.points.map(point=>({...point}));}

  loadPreset(preset){
   if(this.mode!=='path'||this.drag)return;
   const before=this.snapshotPath();
   this.comparing=false;
   this.draft.points=W.presetShape(preset.points,this.saved.bank).points;
   this.finishPathChange(before);
  }

  finishPathChange(before){
   if(!W.samePoints({points:before},this.draft)){
    this.pathHistory.push(before);
    if(this.pathHistory.length>30)this.pathHistory.shift();
   }
   this.updatePathGuide();
  }

  updatePathGuide(validate=true){
   const saved=this.saved;
   this.pathError='';this.pathConflict=null;
   let layout=W.withPoints(saved,this.draft.points);
   const changed=!W.samePoints(saved,layout);
   this.pathChecking=changed&&!validate;
   if(changed&&validate){
    try{layout=this.checkPath(this.draft);}
    catch(error){this.pathError=error.message;this.pathConflict=error.point??null;}
   }
   const dragging=!validate;
   if(!this.guide||this.guideDragging!==dragging||!W.samePoints(layout,this.guideLayout)||
    layout.objects.some((p,i)=>p.x!==this.guideLayout.objects[i]?.x||p.y!==this.guideLayout.objects[i]?.y)){
    const fixtures=this.guide?.fixtures??[];
    this.guideLayout=layout;this.guideDragging=dragging;
    this.guide=W.geometry(dragging?{...layout,objects:[]}:layout);
    if(dragging)this.guide.fixtures=fixtures;
   }
   this.sync();
  }

  updatePlacement(point,dragging=false){
   const target=this.target;
   point={x:point.x,y:point.y,flip:target.flip};
   this.propPoint=point;this.requestedPoint=point;this.previewProp=null;this.propError='';
   this.propChecking=dragging;
   try{
    if(dragging&&['bank','meadow-ruin','fortress-ruin','meadow-puddle','silvergrass'].includes(target.kind)){
     const pose=this.drag?.pose;
     if(pose)this.previewProp={...pose,x:point.x,y:point.y,depth:point.y};
    }else if(dragging){
     const s=this.scene.state(),geometry=Forest.World.streamGeometry(s),anchor=W.projection(geometry.main,point);
     if(anchor?.d<=.14){
      this.previewProp=target.kind==='fall'?anchor:W.crossingAt(geometry,anchor,target.id??Forest.World.nextStreamCrossing(s));
     }
    }else this.previewProp=this.checkPlacement(point,target);
    if(this.previewProp){
     this.previewProp={...this.previewProp,flip:target.flip};
     this.propPoint={x:this.previewProp.x,y:this.previewProp.y};
    }
   }catch(error){this.propError=error.message;}
   this.sync();
  }

  queueDrag(mode){
   const drag=this.drag;
   if(drag.frame)return;
   drag.frame=requestAnimationFrame(()=>{
    drag.frame=0;
    if(this.drag!==drag||this.mode!==mode)return;
    if(mode==='path')this.updatePathGuide(false);
    else this.updatePlacement(drag.point,true);
   });
  }

  mount(parent){
   const ui=this.ui=document.createElement('div');ui.className='stream-controls';
   const heading=document.createElement('div');heading.className='stream-heading';
   this.title=document.createElement('h2');this.status=document.createElement('span');
   heading.append(this.title,this.status);
   this.note=document.createElement('div');this.note.className='stream-note';this.note.setAttribute('role','status');
   this.pathTools=document.createElement('div');this.pathTools.className='stream-path-tools';
   const actions=document.createElement('div');actions.className='stream-actions';
   ui.append(heading,this.note,this.pathTools,actions);
   let handledTouch=null;
   parent.addEventListener('pointerdown',()=>{handledTouch=null;},true);
   parent.addEventListener('click',e=>{
    if(!handledTouch||!e.detail||e.timeStamp-handledTouch.at>400||
     Math.hypot(e.clientX-handledTouch.x,e.clientY-handledTouch.y)>12)return;
    handledTouch=null;e.preventDefault();e.stopImmediatePropagation();
   },true);
   const button=(label,act,group=actions)=>{
    const b=document.createElement('button');b.type='button';b.textContent=label;
    let touch=null;
    b.onpointerdown=e=>{
     if(e.pointerType==='touch'&&e.isPrimary&&!b.disabled)
      touch={id:e.pointerId,x:e.clientX,y:e.clientY};
    };
    b.onpointercancel=()=>{touch=null;};
    b.onpointerup=e=>{
     const press=touch;touch=null;
     if(!press||press.id!==e.pointerId||b.disabled||
      Math.hypot(press.x-e.clientX,press.y-e.clientY)>9)return;
     // The compatibility click may reach the restored editor after this control is hidden.
     handledTouch={at:e.timeStamp,x:e.clientX,y:e.clientY};
     e.preventDefault();act();
    };
    b.onclick=()=>{if(!b.disabled)act();};
    group.append(b);return b;
   };
   const countControl=document.createElement('label');countControl.className='stream-bend-count';
   countControl.append('굽이점 개수');
   this.bendSelect=document.createElement('select');this.bendSelect.setAttribute('aria-label','굽이점 개수');
   for(let count=W.minBends;count<=W.maxBends;count++){
    const option=document.createElement('option');
    option.value=String(count);option.textContent=count+'개';this.bendSelect.append(option);
   }
   this.bendSelect.onchange=()=>{
    if(this.mode!=='path'||this.drag||this.comparing)return;
    const before=this.snapshotPath();
    this.draft.points=W.resizeBends(this.draft.points,Number(this.bendSelect.value));
    this.finishPathChange(before);
   };
   countControl.append(this.bendSelect);this.pathTools.append(countControl);
   this.undoButton=button('되돌리기',()=>{
    const points=this.pathHistory.pop();
    if(points){this.draft.points=points;this.updatePathGuide();}
   },this.pathTools);
   this.compareButton=button('원래 물길 보기',()=>{this.comparing=!this.comparing;this.sync();},this.pathTools);
   this.presetButton=button('배치안',()=>this.openPresets(),this.pathTools);
   this.conflictButton=button('겹치는 자리',()=>{
    if(!this.pathConflict)return;
    const camera=this.scene.camera;
    camera.zoom(Math.max(.8,camera.z));camera.follow(this.pathConflict);this.scene.cameraChanged();
   },this.pathTools);
   this.cancelButton=button('취소',()=>this.cancel());
   this.resetButton=button('기본 굴곡',()=>{
    const before=this.snapshotPath();
    this.draft=W.normalise({bank:this.saved.bank});this.finishPathChange(before);
   });
   this.storeButton=button('보관하기',()=>{if(this.storePlacement(this.target))this.cancel();});
   this.mirrorButton=button('좌우 뒤집기',()=>{
    this.target.flip=!this.target.flip;
    this.updatePlacement(this.requestedPoint??this.propPoint);
   });
   this.mirrorButton.className='stream-mirror';
   this.saveButton=button('물길 저장',()=>{
    if(this.saveButton.disabled)return;
    const saved=this.mode==='path'?this.savePath(this.draft):this.savePlacement(this.requestedPoint,this.target);
    if(saved)this.cancel();
   });
   this.saveButton.className='stream-confirm';
   const handleFor=(label,point,move,mode)=>{
    const handle=document.createElement('button');handle.type='button';handle.className='stream-point';
    if(mode==='prop')handle.classList.add('stream-prop-point');
    handle.setAttribute('aria-label',label);handle.title=label;
    handle.onpointerdown=e=>{
     if(this.mode!==mode||this.drag||this.comparing||e.isPrimary===false)return;
     const pointer=this.scene.point(e);
     if(mode==='path'){
      const nearest=this.handles.reduce((best,q)=>{
       if(q.mode!=='path'||q.handle.hidden)return best;
       const p=q.point(),d=Math.hypot(p.x-pointer.x,(p.y-pointer.y)*1.6);
       return !best||d<best.d?{handle:q.handle,d}:best;
      },null);
      if(nearest&&nearest.handle!==handle){e.preventDefault();nearest.handle.focus({preventScroll:true});nearest.handle.onpointerdown(e);return;}
     }
     const start=(mode==='prop'?this.requestedPoint:null)??point();
     this.drag={handle,id:e.pointerId,start:{...start},pointer,point:start,pose:mode==='prop'?(this.previewProp??this.target?.pose):null,pathBefore:mode==='path'?this.snapshotPath():null};
     handle.setPointerCapture(e.pointerId);e.stopPropagation();
    };
    const position=e=>{
     const p=this.scene.point(e),{start,pointer}=this.drag;
     return mode==='path'?{x:start.x+(p.x-pointer.x),y:start.y+(p.y-pointer.y)}:p;
    };
    handle.onpointermove=e=>{
     if(this.drag?.handle!==handle||this.drag.id!==e.pointerId)return;
     this.drag.moved=true;
     this.saveButton.disabled=true;
     this.resetButton.disabled=true;
     this.undoButton.disabled=this.compareButton.disabled=this.conflictButton.disabled=true;
     this.presetButton.disabled=this.bendSelect.disabled=true;
     if(this.status.textContent!=='배치 확인 중')this.status.textContent='배치 확인 중';
     move(position(e),this.drag.start);e.stopPropagation();
    };
    handle.onpointerup=e=>{
     if(this.drag?.handle!==handle||this.drag.id!==e.pointerId)return;
     const {moved,start,pathBefore}=this.drag,p=moved&&position(e);
     this.drag=null;
     if(moved)move(p,start,pathBefore);
    };
    handle.onpointercancel=e=>{
     if(this.drag?.handle!==handle||this.drag.id!==e.pointerId)return;
     const {start,pathBefore}=this.drag;this.drag=null;
     if(mode==='path'){this.draft.points=pathBefore;this.updatePathGuide();}
     else move(start,start);
    };
    handle.onlostpointercapture=handle.onpointercancel;
    handle.onkeydown=e=>{
     const delta={ArrowUp:[0,-.025],ArrowDown:[0,.025],ArrowLeft:[-.04,0],ArrowRight:[.04,0]}[e.key];
     if(!delta||this.mode!==mode||this.drag||this.comparing)return;
     e.preventDefault();
     const p=(mode==='prop'?this.requestedPoint:null)??point();
     move({x:p.x+delta[0],y:p.y+delta[1]});
    };
    parent.append(handle);return {point,handle,mode};
   };
   this.handles=Array.from({length:W.maxBends},(_,k)=>{
    const i=W.bendIndex(k);
    const entry=handleFor(`물길 굴곡 ${k+1}`,()=>i<this.draft.points.length-1?this.draft.points[i]:null,(p,start,before)=>{
     p.x=clamp(p.x,...W.limits(i,this.draft.points,start?.x));
     p.y=clamp(p.y,W.editMinY,W.editMaxY);
     if(this.drag){this.draft.points[i]={...this.draft.points[i],...p};this.queueDrag('path');}
     else{
      const previous=before??this.snapshotPath();
      Object.assign(this.draft.points[i],p);this.finishPathChange(previous);
     }
    },'path');
    entry.handle.dataset.bend=String(k);
    return entry;
   });
   this.handles.push(handleFor('시냇가 사물 위치',()=>this.propPoint,p=>{
    if(this.drag){this.drag.point=p;this.queueDrag('prop');}
    else this.updatePlacement(p);
   },'prop'));
   parent.append(ui);this.sync();
  }

  sync(){
   if(!this.ui)return;
   const path=this.mode==='path',prop=this.mode==='prop',camera=this.scene.camera;
   this.ui.hidden=!this.active;
   this.ui.classList.toggle('stream-placement',this.active);
   this.title.parentElement.hidden=!this.active;
   this.pathTools.hidden=!path;
   const changed=path&&!W.samePoints(this.draft,this.saved),busy=!!this.drag?.moved;
   this.undoButton.disabled=!this.pathHistory?.length||busy||this.comparing;
   this.compareButton.disabled=!changed||busy;
   this.compareButton.textContent=this.comparing?'편집한 물길 보기':'원래 물길 보기';
   this.compareButton.setAttribute('aria-pressed',String(this.comparing));
   this.presetButton.disabled=this.bendSelect.disabled=busy||this.comparing;
   if(path)this.bendSelect.value=String(W.bendCount(this.draft.points));
   this.conflictButton.hidden=!path||!this.pathConflict||this.comparing;
   this.conflictButton.disabled=busy;
   this.resetButton.hidden=!path;
   this.resetButton.disabled=busy||this.comparing;
   this.storeButton.hidden=!prop||this.target.stored||this.target.purchase||!(this.target.storable||this.target.kind==='crossing'&&this.target.id);
   this.storeButton.disabled=!!this.drag;
   this.mirrorButton.hidden=!prop||['meadow-puddle','silvergrass'].includes(this.target?.kind);
   this.mirrorButton.disabled=!!this.drag;
   this.mirrorButton.setAttribute('aria-pressed',String(!!this.target?.flip));
   const hasKit=path&&Forest.World.streamKits(this.scene.state())>0;
   this.saveButton.textContent=path?(hasKit?'저장 · 키트 1개':'키트 필요'):this.target?.stored?'꺼내 놓기':this.target?.id&&!this.target.purchase?'배치 저장':
    this.target?.recipe?'놓기 · '+this.target.price+'숲':
    (this.target?.planting?'심기':'놓기')+' · 햇볕 '+(this.target?.price??Forest.Sunlight.prices['stream-crossing']);
   const unchanged=this.original&&this.previewProp&&
    this.original.flip===this.previewProp.flip&&Math.hypot(this.original.x-this.previewProp.x,(this.original.y-this.previewProp.y)*1.6)<.0005;
   const checking=busy||(path?this.pathChecking:this.propChecking);
   const valid=!checking&&(path?!this.comparing&&!this.pathError&&changed:!!this.previewProp&&!unchanged);
   const invalid=Boolean(path?!this.comparing&&this.pathError:this.propError);
   this.saveButton.disabled=!valid||path&&!hasKit;
   const surface=['meadow-ruin','fortress-ruin','meadow-puddle','silvergrass'].includes(this.target?.kind)?'바람 들판':this.target?.water?'얕은 물':this.target?.kind==='bank'?'마른 둑':'물길 위';
   const note=path?(this.comparing?'저장된 물길을 보고 있어요.':this.pathError||'초록색 표시를 상하좌우로 끌어 물길의 굽이를 바꿔요.'):
    prop?(this.propError||surface+'에서 놓을 자리를 누르거나 표시를 끌어요.'):'';
   if(this.note.textContent!==note)this.note.textContent=note;
   if(this.active){
    this.title.textContent=path?'물길 바꾸기':this.target.name+(this.target.stored?' 꺼내기':this.target.id&&!this.target.purchase?' 옮기기':this.target.planting?' 심기':' 놓기');
    this.status.textContent=this.comparing?'비교 중':checking?'배치 확인 중':invalid?'배치 불가':valid?'배치 가능':'위치 선택';
    this.ui.dataset.invalid=String(invalid);
    const bottom=Math.min(Math.max(0,this.scene.vh-48),Math.max(this.previousOcclusion,this.ui.offsetHeight+18));
    if(camera.bottom!==bottom){
     camera.setBottomOcclusion(bottom);
     if(path&&camera.overview){camera.z=camera.zMin;camera.clamp();}
    }
   }
   for(const {point,handle,mode} of this.handles){
    if(mode!==this.mode||this.comparing){handle.hidden=true;continue;}
    if(mode==='path'){
     const index=Number(handle.dataset.bend);
     handle.dataset.edge=index===0?'left':index===W.bendCount(this.draft.points)-1?'right':'';
    }
    if(mode==='prop')handle.setAttribute('aria-label',this.target.name+' 위치');
    const position=point();
    if(!position){handle.hidden=true;continue;}
    const p=camera.screen(position),captured=this.drag?.handle===handle;
    const limit=camera.visibleHeight;
    handle.dataset.invalid=String(invalid);
    const margin=mode==='path'?0:14;
    handle.hidden=!captured&&(p.x<margin||p.x>this.scene.vw-margin||p.y<margin||p.y>limit-margin);
    handle.style.left=`${clamp(p.x,14,this.scene.vw-14)}px`;
    handle.style.top=`${clamp(p.y,14,limit-14)}px`;
   }
  }
 }

 globalThis.ForestStreamPreview=StreamPreview;
})();
