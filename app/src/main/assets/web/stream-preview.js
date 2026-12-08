'use strict';
(() => {
 const W=ForestWaterway;
 const track={x:-1.48,y:.38,x1:4.54,y1:4.17};
 // The approved channel is baked at the same 1.2 texture scale, with its filter padding.
 const TILE_SIZE=240,TILE_PIXELS=288,ATLAS_STRIDE=312,ATLAS_PAD=12,ATLAS_COLUMNS=5;
 const bankTiles=[
  [0,0],[0,240],[240,240],[0,480],[240,480],[240,720],[480,720],
  [240,960],[480,960],[720,720],[720,960],[480,1200],[720,1200],
  [960,960],[960,1200],[1200,960],[1200,1200],[1440,960],[1440,1200],
  [1680,1200],[1440,1440],[1680,1440],[1920,1440],[1680,1680],[1920,1680],[1920,1920]
 ];
 const bankRight=Math.max(...bankTiles.map(([x])=>x))+TILE_SIZE;
 const bankBottom=Math.max(...bankTiles.map(([,y])=>y))+TILE_SIZE;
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

 function drawBanks(c,image,originX,originY,view,w,h){
  const left=view?view.x0*w-originX:-Infinity,right=view?view.x1*w-originX:Infinity;
  const top=view?view.y0*h-originY:-Infinity,bottom=view?view.y1*h-originY:Infinity;
  for(const [index,[x,y]] of bankTiles.entries()){
   if(x+TILE_SIZE<left||x>right||y+TILE_SIZE<top||y>bottom)continue;
   const u=(index%ATLAS_COLUMNS)*ATLAS_STRIDE+ATLAS_PAD;
   const v=Math.floor(index/ATLAS_COLUMNS)*ATLAS_STRIDE+ATLAS_PAD;
   c.drawImage(image,u,v,TILE_PIXELS,TILE_PIXELS,originX+x,originY+y,TILE_SIZE,TILE_SIZE);
  }
 }

 const grain=n=>{const v=Math.sin(n*127.1+17.3)*43758.5453;return v-Math.floor(v);};

 function makeMotion(polygon,sections,w,h){
  const mask=new Path2D();
  shape(mask,polygon,w,h);
  let length=0;
  const stations=sections.map((p,i)=>{
   const before=sections[i-1];
   if(before)length+=Math.hypot(p.x-before.x,p.y-before.y);
   return {...p,d:length};
  });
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
  const freeze=ice===1?1:Math.min(.95,Math.round(ice*20)/20);
  const key=spread+':'+freeze;
  if(motion.weather?.key===key)return motion.weather;
  const {stations}=motion,width=1+.20*spread,water=spread?new Path2D():motion.mask;
  let fringe,frozen,liquid=water,cracks;
  if(spread){
   channelBand(water,stations,-width,width);
   fringe=new Path2D();
   channelBand(fringe,stations,-width-.06*spread,width+.06*spread);
  }
  if(freeze){
   frozen=new Path2D();
   liquid=new Path2D();
   if(freeze===1)channelBand(frozen,stations,-width,width);
   else{
    const middle=width*(1-freeze);
    channelBand(frozen,stations,-width,-middle);
    channelBand(frozen,stations,middle,width);
    channelBand(liquid,stations,-middle,middle);
   }
   cracks=new Path2D();
   for(let pos=30;pos<motion.length-30;pos+=43){
    const side=(grain(pos)-.5)*1.8;
    const a=currentPoint(stations,pos-9,side+.27),b=currentPoint(stations,pos,side),d=currentPoint(stations,pos+12,side-.36);
    cracks.moveTo(a.x,a.y);cracks.lineTo(b.x,b.y);cracks.lineTo(d.x,d.y);
    cracks.moveTo(b.x,b.y);cracks.lineTo(b.x+4,b.y+3);
   }
  }
  return motion.weather={key,water,fringe,frozen,liquid,cracks,width,freeze};
 }

 function icePattern(c,art){
  if(!art)return null;
  const tile=ForestEffects.canvas(221,193),ctx=tile.getContext('2d');
  ctx.drawImage(art,art.width*.33,art.height*.33,art.width*.31,art.height*.31,0,0,tile.width,tile.height);
  return c.createPattern(tile,'repeat');
 }

 function coverWater(c,paths,originX,originY,rise,ice,pattern,w,h){
  if(!paths.fringe&&!paths.frozen)return;
  c.save();c.translate(originX,originY);
  if(paths.fringe){
   c.fillStyle='#b0c7bb';c.globalAlpha=.17*rise;c.fill(paths.fringe,'evenodd');
   c.fillStyle='#96b5aa';c.globalAlpha=.24*rise;c.fill(paths.water,'evenodd');
  }
  if(paths.frozen){
   c.save();c.clip(paths.frozen,'evenodd');
   c.fillStyle='#dfe9e8';c.globalAlpha=.65+.31*ice;
   c.fillRect(0,0,(track.x1-track.x)*w,(track.y1-track.y)*h);
   if(pattern){
    c.fillStyle=pattern;c.globalAlpha=.56+.21*ice;
    c.fillRect(0,0,(track.x1-track.x)*w,(track.y1-track.y)*h);
   }
   c.strokeStyle='#f5f9f8';c.lineWidth=.9;c.globalAlpha=.43*ice;c.stroke(paths.cracks);
   c.restore();
   c.strokeStyle='#ebf4f2';c.lineWidth=.85;c.globalAlpha=.40*ice;c.stroke(paths.frozen);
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

 function waterMotion(c,motion,paths,view,w,h,time,rain,assets,season,still,eddies){
  if(paths.freeze>=1)return;
  const {stations,length,clock}=motion,originX=track.x*w,originY=track.y*h;
  const visible=view?{x0:view.x0*w-originX-26,y0:view.y0*h-originY-26,
   x1:view.x1*w-originX+26,y1:view.y1*h-originY+26}:null;
  const offscreen=p=>visible&&(p.x<visible.x0||p.x>visible.x1||p.y<visible.y0||p.y>visible.y1);
  c.save();c.translate(originX,originY);c.clip(paths.liquid,'evenodd');
  if(!still)drawCurrent(c,motion,paths,offscreen,time,rain);
  driftingLeaves(c,motion,assets,season,paths,offscreen,still,eddies);
  c.restore();
 }

 function drawCurrent(c,motion,paths,offscreen,time,rain){
  const {stations,length,clock}=motion,wetWidth=paths.width*(1-paths.freeze);
  // Keep a few ink densities and batch the paths so wide views do not stroke each ripple separately.
  const alphas=[.07,.16,.25,.36,.49,.62],streaks=alphas.map(()=>[]),rings=alphas.map(()=>[]);
  const band=alpha=>clamp(Math.round((alpha-.05)*8.7),0,alphas.length-1);
  for(const {start,speed,side,span,opacity,seed} of motion.streaks){
   const d=(start+clock*speed)%length;
   if(d<span)continue;
   const across=wetWidth*(side+.09*Math.sin(time*.9+seed));
   const head=currentPoint(stations,d,across);
   if(offscreen(head))continue;
   const fade=Math.min(1,(d-span)/14,(length-d)/14),alpha=fade*opacity*(.86+.14*Math.sin(time*1.35+seed));
   if(alpha<.035)continue;
   const middle=currentPoint(stations,d-span*.58,across-.055);
   const tail=currentPoint(stations,d-span,across);
   streaks[band(alpha)].push({tail,middle,head});
  }
  c.strokeStyle='#f0f5e7';c.lineCap='round';c.lineWidth=1.2;
  for(const [i,lines] of streaks.entries()){
   if(!lines.length)continue;
   c.globalAlpha=alphas[i];c.beginPath();
   for(const {tail,middle,head} of lines){
    c.moveTo(tail.x,tail.y);c.quadraticCurveTo(middle.x,middle.y,head.x,head.y);
   }
   c.stroke();
  }
  if(rain>.005){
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
    const ease=age/.9,spread=1.4+8*ease,alpha=strength*.68*(1-ease)**1.5;
    if(alpha<.035)continue;
    rings[band(alpha)].push({...p,spread});
    if(age>.16&&rain>.38&&alpha*.48>=.035)
     rings[band(alpha*.48)].push({...p,spread:1.3+8*(age-.16)/.9});
   }
   c.strokeStyle='#edf4e9';c.lineWidth=1;
   for(const [i,drops] of rings.entries()){
    if(!drops.length)continue;
    c.globalAlpha=alphas[i];c.beginPath();
    for(const {x,y,spread} of drops){
     c.moveTo(x+spread,y);c.ellipse(x,y,spread,spread*.59,0,0,Math.PI*2);
    }
    c.stroke();
   }
  }
  c.globalAlpha=1;
 }

 const stoneTiles=new WeakMap();
 function stone(c,art,x,y,size,flip=false,cluster=false){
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
  c.drawImage(tiles[index],-size/2,-size*.51,size,size);c.restore();
 }

 function waterfall(c,art,x,y,t,still,ice,flip=false){
  c.save();
  if(flip){c.translate(2*x,0);c.scale(-1,1);}
  stone(c,art,x-13,y-12,51,false,true);
  stone(c,art,x+14,y-12,39,true);
  if(ice===1){
   c.strokeStyle='#e6f0ed';c.lineWidth=1.4;c.lineCap='round';
   c.beginPath();c.moveTo(x-6,y-13);c.quadraticCurveTo(x-2,y-9,x+1,y+1);
   c.moveTo(x+1,y-11);c.quadraticCurveTo(x+4,y-7,x+4,y-3);c.stroke();
   c.restore();return;
  }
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
  const flicker=still?0:Math.sin(t*3.4)*1.2*(1-ice);
  c.beginPath();c.moveTo(x-7,y-12+flicker);
  c.bezierCurveTo(x-3,y-10,x-4,y-6,x-1,y-1+flicker);c.stroke();
  c.strokeStyle='rgba(244,247,230,.35)';c.beginPath();c.moveTo(x-3,y-11);
  c.quadraticCurveTo(x+1,y-7,x+1,y-4+flicker);c.stroke();
  const circles=still?[.42]:[t*.45%1,(t*.45+.5)%1];
  for(const p of circles){
   c.strokeStyle=`rgba(244,246,234,${.42*(1-p)*(1-ice)})`;c.lineWidth=.7;
   c.beginPath();c.ellipse(x+4+p*2,y+2+p*3,3+p*9,1+p*3,.08,.12,Math.PI*1.26);c.stroke();
  }
  c.restore();
 }

 function crossingStones(c,art,crossing,w,h,rise){
  c.save();
  const alpha=c.globalAlpha;
  for(const [i,p] of crossing.stones.entries()){
   const depth=1-Math.abs(2*i/(crossing.stones.length-1)-1);
   const underwater=clamp((rise-(.69-.25*depth))/.32,0,1);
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
  constructor(scene,{savePlacement,checkPlacement,storePlacement}){
   Object.assign(this,{scene,savePlacement,checkPlacement,storePlacement});
  }

  get active(){return !!this.mode;}
  get bankDraft(){return this.target?.kind==='bank'?this.previewProp:null;}
  hidesProp(id){return this.target?.id===id&&!!this.previewProp;}

  drawCrossing(c,art,prop,w,h,rise){
   const flip=ForestCreekNeighbors.flipped(this.scene.state(),prop.id);
   const {image,dry,box}=crossingLayer(prop,art,flip,w,h,rise);
   c.drawImage(image,...box);
   this.scene.rememberSprite(c,'stream-crossing',prop.id,dry,box);
  }

  drawBankPaper(c,image,originX,originY,view,w,h){
   if(c!==this.scene.ctx||!view){drawBanks(c,image,originX,originY,view,w,h);return;}
   const {a,d,e,f}=c.getTransform(),canvas=c.canvas;
   const key=[a,d,e,f,w,h,canvas.width,canvas.height].join(':');
   const last=this.bankPaper;
   if(last?.key!==key||last.image!==image){
    this.bankPaper={key,image};
    drawBanks(c,image,originX,originY,view,w,h);
    return;
   }
   if(!last.layer){
    const x=Math.max(0,Math.floor(originX*a+e));
    const y=Math.max(0,Math.floor(originY*d+f));
    const right=Math.min(canvas.width,Math.ceil((originX+bankRight)*a+e));
    const bottom=Math.min(canvas.height,Math.ceil((originY+bankBottom)*d+f));
    if(right<=x||bottom<=y)return;
    const layer=ForestEffects.canvas(right-x,bottom-y),ink=layer.getContext('2d');
    ink.setTransform(a,0,0,d,e-x,f-y);
    ink.imageSmoothingQuality=c.imageSmoothingQuality;
    drawBanks(ink,image,originX,originY,view,w,h);
    Object.assign(last,{layer,x,y});
   }
   c.save();c.setTransform(1,0,0,1,0,0);c.drawImage(last.layer,last.x,last.y);c.restore();
  }

  draw(c,w,h,s,view,creekWater=[]){
   const scene=this.scene,banks=scene.assets.southernWatercolor,art=scene.sa('terrain');
   const g=Forest.World.streamGeometry(s);
   if(!banks||!art||!g)return;
   this.paintGeometry??=paintedWaterway(W.geometry(W.defaultLayout));
   const {box,outlines}=this.paintGeometry;
   if(view&&(view.y1<box.y0-.16||view.y0>box.y1+.16||view.x1<box.x0-.22||view.x0>box.x1+.22))return;
   c.save();
   c.beginPath();c.rect(track.x*w,track.y*h,(track.x1-track.x)*w,(track.y1-track.y)*h);c.clip();
   const world=Forest.World,rise=world.streamWater(s).rise,ice=world.streamIce(s),time=scene.phase||0;
   const spread=world.streamSpread(s),still=s.settings.reducedMotion;
   const bakedIce=ice===1&&spread===0&&scene.assets.streamIceBanks;
   const originX=track.x*w,originY=track.y*h;
   let paths;
   this.drawBankPaper(c,bakedIce||banks,originX,originY,view,w,h);
   if(!bakedIce){
    if(!this.motion){
     const polygon=outlines[0];
     this.motion=makeMotion(polygon,paintedSections(polygon,w,h),w,h);
    }
    const motion=this.motion;
    if(motion.crossings!==g.crossings&&ice<1){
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
    if(!still)motion.clock+=delta*(1+.7*rise)*(1-.78*ice);
    motion.last=time;
    paths=weatherPaths(motion,spread,ice);
    if(ice>0&&!this.icePaint)this.icePaint=icePattern(c,scene.assets.lakeIce);
    coverWater(c,paths,originX,originY,rise,ice,this.icePaint,w,h);
   }
   if(creekWater.length&&paths&&paths.freeze<1){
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
   if(paths&&paths.freeze<1){
    const environment=Forest.Environment,motion=this.motion;
    const rain=environment.precipitation(s,'rain'),season=environment.calendar(s).id;
    waterMotion(c,motion,paths,view,w,h,time,rain,scene.assets,season,still,motion.eddies);
   }
   for(const prop of g.fixtures){
    const {x,y}=prop;
    if(this.hidesProp(prop.id))continue;
    if(view&&(x+.22<view.x0||x-.22>view.x1||y+.18<view.y0||y-.18>view.y1))continue;
    if(prop.kind==='waterfall'){
     const px=x*w,py=y*h,flip=ForestCreekNeighbors.flipped(s,prop.id);
     waterfall(c,art,px,py,time,still,ice,flip);
     scene.rememberPick(c,'creek-prop',prop.id,[px-42,py-39,84,54],
      target=>waterfall(target,art,px,py,time,still,ice,flip));
    }
    else if(rise<=.5)this.drawCrossing(c,art,prop,w,h,rise);
   }
   if(this.previewProp&&this.target.kind!=='bank'){
    c.save();c.globalAlpha=.75;
    const p=this.previewProp;
    if(this.target.kind==='fall')waterfall(c,art,p.x*w,p.y*h,time,still,ice,p.flip);
    else crossingStones(c,art,p,w,h,0);
    c.restore();
   }
   c.restore();
  }

  beginPlacement(point,target,onClose){
   if(!Forest.World.streamPreviewOpen(this.scene.state()))return;
   this.mode='prop';this.target={...target,flip:ForestCreekNeighbors.flipped(this.scene.state(),target.id)};this.propPoint=point;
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
   if(this.drag?.frame)cancelAnimationFrame(this.drag.frame);
   this.mode=null;this.drag=null;this.target=null;this.onClose=null;this.previousOcclusion=null;
   this.propChecking=false;this.original=null;this.propPoint=null;this.requestedPoint=null;this.previewProp=null;this.propError='';
   this.sync();
   if(restoreEditor)onClose?.();
   return true;
  }

  updatePlacement(point,dragging=false){
   const target=this.target;
   point={x:point.x,y:point.y,flip:target.flip};
   this.propPoint=point;this.requestedPoint=point;this.previewProp=null;this.propError='';
   this.propChecking=dragging;
   try{
    if(dragging&&target.kind==='bank'){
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

  queueDrag(){
   const drag=this.drag;
   if(drag.frame)return;
   drag.frame=requestAnimationFrame(()=>{
    drag.frame=0;
    if(this.drag===drag&&this.active)this.updatePlacement(drag.point,true);
   });
  }

  mount(parent){
   const ui=this.ui=document.createElement('div');ui.className='stream-controls';
   const heading=document.createElement('div');heading.className='stream-heading';
   this.title=document.createElement('h2');this.status=document.createElement('span');
   heading.append(this.title,this.status);
   this.note=document.createElement('div');this.note.className='stream-note';this.note.setAttribute('role','status');
   const actions=document.createElement('div');actions.className='stream-actions';
   ui.append(heading,this.note,actions);
   let handledTouch=null;
   parent.addEventListener('pointerdown',()=>{handledTouch=null;},true);
   parent.addEventListener('click',e=>{
    if(!handledTouch||!e.detail||e.timeStamp-handledTouch.at>400||
     Math.hypot(e.clientX-handledTouch.x,e.clientY-handledTouch.y)>12)return;
    handledTouch=null;e.preventDefault();e.stopImmediatePropagation();
   },true);
   const button=(label,act)=>{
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
    actions.append(b);return b;
   };
   this.cancelButton=button('취소',()=>this.cancel());
   this.storeButton=button('보관하기',()=>{if(this.storePlacement(this.target))this.cancel();});
   this.mirrorButton=button('좌우 뒤집기',()=>{
    this.target.flip=!this.target.flip;
    this.updatePlacement(this.requestedPoint??this.propPoint);
   });
   this.mirrorButton.className='stream-mirror';
   this.saveButton=button('배치 저장',()=>{
    if(!this.saveButton.disabled&&this.savePlacement(this.requestedPoint,this.target))this.cancel();
   });
   this.saveButton.className='stream-confirm';
   const handle=document.createElement('button');
   handle.type='button';handle.className='stream-point stream-prop-point';
   handle.title='시냇가 사물 위치';
   handle.onpointerdown=e=>{
    if(!this.active||this.drag||e.isPrimary===false)return;
    const start=this.requestedPoint??this.propPoint;
    this.drag={handle,id:e.pointerId,start:{...start},point:start,pose:this.previewProp??this.target?.pose};
    handle.setPointerCapture(e.pointerId);e.stopPropagation();
   };
   handle.onpointermove=e=>{
    if(this.drag?.id!==e.pointerId)return;
    this.drag.moved=true;this.saveButton.disabled=true;
    if(this.status.textContent!=='배치 확인 중')this.status.textContent='배치 확인 중';
    this.drag.point=this.scene.point(e);this.queueDrag();e.stopPropagation();
   };
   handle.onpointerup=e=>{
    if(this.drag?.id!==e.pointerId)return;
    const {moved,frame}=this.drag;this.drag=null;
    if(frame)cancelAnimationFrame(frame);
    if(moved)this.updatePlacement(this.scene.point(e));
   };
   handle.onpointercancel=e=>{
    if(this.drag?.id!==e.pointerId)return;
    const {start,frame}=this.drag;this.drag=null;
    if(frame)cancelAnimationFrame(frame);
    this.updatePlacement(start);
   };
   handle.onlostpointercapture=handle.onpointercancel;
   handle.onkeydown=e=>{
    const delta={ArrowUp:[0,-.025],ArrowDown:[0,.025],ArrowLeft:[-.04,0],ArrowRight:[.04,0]}[e.key];
    if(!delta||!this.active||this.drag)return;
    e.preventDefault();
    const p=this.requestedPoint??this.propPoint;
    this.updatePlacement({x:p.x+delta[0],y:p.y+delta[1]});
   };
   parent.append(handle);
   this.handles=[{handle,point:()=>this.propPoint,mode:'prop'}];
   parent.append(ui);this.sync();
  }

  sync(){
   if(!this.ui)return;
   const camera=this.scene.camera,handle=this.handles[0].handle;
   this.ui.hidden=!this.active;handle.hidden=!this.active;
   this.ui.classList.toggle('stream-placement',this.active);
   if(!this.active)return;
   const target=this.target;
   this.storeButton.hidden=target.stored||target.purchase||!(target.storable||target.kind==='crossing'&&target.id);
   this.storeButton.disabled=!!this.drag;
   this.mirrorButton.disabled=!!this.drag;
   this.mirrorButton.setAttribute('aria-pressed',String(!!target.flip));
   this.saveButton.textContent=target.stored?'꺼내 놓기':target.id&&!target.purchase?'배치 저장':
    (target.planting?'심기':'놓기')+' · 햇볕 '+(target.price??Forest.Sunlight.prices['stream-crossing']);
   const unchanged=this.original&&this.previewProp&&
    this.original.flip===this.previewProp.flip&&Math.hypot(this.original.x-this.previewProp.x,(this.original.y-this.previewProp.y)*1.6)<.0005;
   const checking=!!this.drag?.moved||this.propChecking;
   const valid=!checking&&!!this.previewProp&&!unchanged,invalid=Boolean(this.propError);
   this.saveButton.disabled=!valid;
   const surface=target.water?'얕은 물':target.kind==='bank'?'마른 둑':'물길 위';
   const note=this.propError||'표시를 끌어 '+surface+'에 놓을 자리를 골라요.';
   if(this.note.textContent!==note)this.note.textContent=note;
   this.title.textContent=target.name+(target.stored?' 꺼내기':target.id&&!target.purchase?' 옮기기':target.planting?' 심기':' 놓기');
   this.status.textContent=checking?'배치 확인 중':invalid?'배치 불가':valid?'배치 가능':'위치 선택';
   this.ui.dataset.invalid=String(invalid);
   const bottom=Math.min(Math.max(0,this.scene.vh-48),Math.max(this.previousOcclusion,this.ui.offsetHeight+18));
   if(camera.bottom!==bottom)camera.setBottomOcclusion(bottom);
   handle.setAttribute('aria-label',target.name+' 위치');
   if(!this.propPoint){handle.hidden=true;return;}
   const p=camera.screen(this.propPoint),limit=camera.visibleHeight,captured=this.drag?.handle===handle;
   handle.dataset.invalid=String(invalid);
   handle.hidden=!captured&&(p.x<14||p.x>this.scene.vw-14||p.y<14||p.y>limit-14);
   handle.style.left=`${clamp(p.x,14,this.scene.vw-14)}px`;
   handle.style.top=`${clamp(p.y,14,limit-14)}px`;
  }
 }

 globalThis.ForestStreamPreview=StreamPreview;
})();
