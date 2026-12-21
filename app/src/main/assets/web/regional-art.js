/* Five regional ink layers, shared by the world, camera and photo views.
   World positions use garden units. Never freeze the complete live canvas:
   only backgrounds and reusable brush strokes may be kept between frames. */
(function(root,factory){
 const layers=factory();
 if(typeof module==='object')module.exports=layers;
 else root.ForestRegionalArt=layers;
})(globalThis,function(){
'use strict';
// A pause or a single slow frame must not switch quality. Sustained misses
// reduce only decorative passes. Keep the backing store, hit tests, animation
// clock, visits and simulation unchanged. Require two good windows to restore.
function sample(scene,elapsed){
 if(!Number.isFinite(elapsed)||elapsed<=0||elapsed>.25)return;
 const q=scene.regionalTiming??={count:0,slow:0,healthy:0};
 if(elapsed>.046)q.slow++;
 if(++q.count<36)return;
 if(q.slow>=12){scene.regionalLite=true;q.healthy=0;}
 else if(q.slow<=3){
  if(++q.healthy>=2)scene.regionalLite=false;
 }else q.healthy=0;
 q.count=q.slow=0;
}
return Object.freeze({
 sample,
 meadow: (function(){
  // A single, feathered landscape in ruin-local space. Only the painted field is cached.
  // The stone, path edits, foliage layers, collectibles and visiting animals stay live.
  const sin=Math.sin,cos=Math.cos,clamp=x=>Math.max(0,Math.min(1,x));
  const ease=x=>(x=clamp(x))*x*(3-2*x),ramp=(x,a,b)=>ease((x-a)/(b-a));
  const seed=n=>{const x=sin(n*197.795+77.23)*3752.757;return x-Math.floor(x)};
  const W=613,H=855,anchorX=333,anchorY=373;
  const pathX=y=>220-41*sin((y-307)*.0128)-7*sin((y-307)*.0281)-112*ease((y-564)/177);
  const radius=y=>18+Math.max(0,y-244)*.168;
  const contexts=new WeakMap();
  const canvas=(w,h)=>{const v=document.createElement('canvas');v.width=w;v.height=h;return v;};
  function dot(c,x,y,rx,ry,color,alpha,rot=0){
   c.save();c.globalAlpha*=alpha;c.fillStyle=color;c.beginPath();c.ellipse(x,y,rx,ry,rot,0,Math.PI*2);c.fill();c.restore();
  }
  function make(sc){
   const base=canvas(W,H),b=base.getContext('2d');
   const moonX=227,moonY=186;
   const washes=new Map();
   function wash(ctx,x,y,rx,ry,col,alpha,tilt=0){
     let stamp=washes.get(col);
     if(!stamp){
       stamp=canvas(64,64);const ink=stamp.getContext('2d'),g=ink.createRadialGradient(32,32,0,32,32,32);
       for(const [a,tint] of [[0,'ff'],[.34,'bf'],[.69,'40'],[1,'00']])g.addColorStop(a,col+tint);
       ink.fillStyle=g;ink.fillRect(0,0,64,64);washes.set(col,stamp);
     }
     ctx.save();ctx.globalAlpha*=alpha;ctx.translate(x,y);ctx.rotate(tilt);ctx.drawImage(stamp,-rx,-ry,rx*2,ry*2);ctx.restore();
   }
   const path=(ctx,p,ink,size)=>{
     ctx.beginPath();ctx.moveTo(...p[0]);for(let i=1;i<p.length;i++)ctx.lineTo(...p[i]);
     ctx.strokeStyle=ink;ctx.lineWidth=size;ctx.stroke();
   };
   const fill=(ctx,from,to,colors)=>{
     let q=ctx.createLinearGradient(0,from,0,to);
     for(const [k,v] of colors)q.addColorStop(k,v);
     return q;
   };
   const texture=(ctx,op)=>{
     ctx.save();ctx.globalCompositeOperation='multiply';ctx.globalAlpha=op;
     sc.drawPaper(ctx,W,H,{id:'autumn',prev:'summer',blend:1});ctx.restore();
   };
   b.fillStyle=fill(b,59,H,[[0,'#966e83'],[.104,'#fa9369'],[.252,'#ffbd65'],[.40,'#ffe8b9'],[.49,'#f7dba3'],[.7,'#d5bc75'],[1,'#996c47']]);
   b.fillRect(0,0,W,H);
   wash(b,moonX,moonY,190,157,'#fff1ae',.92);
   for(let i=0;i<70;i++){
      let v=seed(i*5+2.8),x=-38+666*seed(i+.433),y=82+150*v,sz=seed(i+1.775);
      wash(b,x,y,20+124*sz,1.4+4.2*sz,i%3?'#fff1d2':'#d9775f',.17+sz*.14,-.046+.031*sin(i));
   }
   dot(b,moonX,moonY,25.8,25.8,'#ffefb0',.49);
   dot(b,moonX,moonY,23.9,23.9,'#fff9d8',.98);
   wash(b,moonX,moonY,82,68,'#fff6bf',.55);
   function ridge(Y,amp,n,col,opacity){
     const line=[];
     for(let i=-5;i<W+6;i++){
      const y=Y+59+amp*(.55*sin((i-110)*.018+n)+.18*sin((i-110)*.044+n*3.1)+.07*sin(i*.085+17*n)+.035*sin(i*.177)+.015*sin(i*.45)+.041*(seed(10*n+i)-.5));
      line.push([i,y]);
     }
     b.save();b.beginPath();b.moveTo(-5,Y+152);for(let pt of line)b.lineTo(...pt);b.lineTo(W+6,Y+152);b.closePath();
     b.globalAlpha=opacity;b.fillStyle=fill(b,Y+59-amp,Y+120,[[0,col],[.52,col+'ad'],[1,col+'00']]);b.fill();
     b.clip();
     for(let i=0;i<85;i++){
      const x=seed(i+n*11.9)*410;
      wash(b,x,line[Math.floor(x)%W][1]+3,2+seed(i*.71)*13,18+seed(i)*37,col,.19,.61);
     }
     b.restore();
   }
   ridge(169,33,-.84,'#ae6462',.78);
   ridge(190,47,4.2,'#8c5964',.79);
   ridge(210,42,5.5,'#59495c',.83);
   wash(b,moonX,243,128,78,'#ffe998',.83);
   for(let i=0;i<22;i++){
     let x=-80+710*seed(i+6.11),y=258+52*seed(i*6+1);
     wash(b,x,y,11+37*seed(i),3+13*seed(i+8.3),i%4?'#fdd799':'#fff6da',.35,.03);
   }
   for(let i=0;i<420;i++){
    const y=302+533*seed(i*.49),x=seed(i*2.8)*W;
    wash(b,x,y,4+48*seed(i+.3),1.5+15*seed(i+7.2),['#ac6a39','#aea04c','#825839','#d5a64f'][i%4],.12+.29*seed(i*.93),.095*sin(i));
   }
   for(let y=290;y<830;y+=3){
    const x=110+pathX(y-59),r=radius(y-59);
    wash(b,x,y,1.32*r,18,'#ffdfab',.32+.1*sin(y*.28));
    for(let side of [-1,1]){
     let a=x+side*r*(.92+seed(y*19+side)*.27);
     wash(b,a,y,12,7,'#9b733d',.22);
    }
   }
   for(let i=0;i<800;i++){
     let y=301+496*seed(i*.645),x=110+pathX(y-59)+(seed(i*.35)-.5)*2*radius(y);
     let q=.25+1.28*seed(11.31*i),k=(y-190)/471;
     dot(b,x,y,q*1.9*k,q*.74*k,i%3?'#82613c':'#fff2cf',.065+.16*seed(i),sin(i*3.85)*.69);
   }
   if(sc.assets.garden)texture(b,.63);
   for(let j=0;j<320;j++){
    let i=seed(j*14.9),x=i*655-18;
    const y=268+12*sin(9.9*i)+16*sin(i*3.7-1.36),sz=2+18*seed(j+.388);
    b.save();b.translate(x,y);b.globalAlpha=.08+.25*seed(j+42.36);
    path(b,[[0,0],[.06*sz,-.72*sz]],'#514143',.48);
    for(let m=0;m<4;m++){
     dot(b,sz*(seed(j*m-41.1)-.5)*.31,-sz*(.4+.28*seed(j*m+3.5)),.7+sz*.13,sz*.315,'#5a504c',.7);
    }
    b.restore();
   }
   wash(b,271,269,184,37,'#fff5ad',.53);
   for(let i=0;i<220;i++){
    const x=seed(17.553*i)*640,y=279+48*seed(i*17.2);
    dot(b,x,y,8+19*seed(i*82),.6+3*seed(i*44),i%2?'#c68d45':'#f6b963',.17,-.08);
   }
   wash(b,moonX,moonY,102,110,'#ffe785',.61);
   dot(b,moonX,moonY,24,24,'#fffbe9',1);
   // Fade through to the existing paper at every edge, including the upstream bank.
   b.globalCompositeOperation='destination-in';
   for(const axis of [0,1]){
     const grad=b.createLinearGradient(0,0,axis?0:W,axis?H:0);
     const stop=axis?.13:.22;
     grad.addColorStop(0,'#0000');grad.addColorStop(stop,'#000');grad.addColorStop(1-stop,'#000');grad.addColorStop(1,'#0000');
     b.fillStyle=grad;b.fillRect(0,0,W,H);
   }
   const reeds=[sc.assets.windMeadowGrass,sc.assets.windMeadowGrassLow].map(im=>{
     const tile=canvas(220,Math.round(220*im.height/im.width)),ink=tile.getContext('2d');
     ink.drawImage(im,0,0,220,tile.height);ink.globalCompositeOperation='source-atop';
     ink.fillStyle=fill(ink,0,tile.height,[[0,'#fffce4bd'],[.36,'#ffe6ad8d'],[.68,'#ce793778'],[1,'#614c36cb']]);
     ink.fillRect(0,0,220,tile.height);return tile;
   });
   const beds=[];
   for(let row=0;row<19;row++){
     const y=265+row*25,sz=52+row*5.4;
     const n=Math.max(4,Math.round(665/sz));
     for(let j=0;j<n;j++){
       const i=1+row*31+j,x=440*(j+.33+.27*seed(i))/n-25;
       const size=sz*(.68+.55*seed(i+3.1)),low=seed(i+2)<(y<355?.94:.30);
       if(Math.abs(x-pathX(y))<radius(y)+size*.146)continue;
       const im=reeds[+low],height=size*im.height/im.width;
       beds.push({im,x:x+110,y:y+59+sz*.3*(seed(i+8)-.5),size,height,flip:seed(i+6.04)<.21?-1:1,
         alpha:(.69+.24*seed(i+7.1))*ramp(y,236,322)*(1-ramp(y,639,742)),phase:i*.67});
     }
   }
   // Batch the most distant stands; only the foreground needs to bend stem by stem.
   const distant=canvas(W,560),q=distant.getContext('2d'),close=[];
   for(const bed of beds){
    if(bed.y>518){close.push(bed);continue;}
    q.save();q.globalAlpha=bed.alpha;q.translate(bed.x,bed.y);q.scale(bed.flip,1);
    q.drawImage(bed.im,-bed.size*.53,-bed.height,bed.size,bed.height);q.restore();
   }
   return {base,beds:close,reeds,distant};
  }
  function ground(sc,c,w,h,s,cal,view){
   let m=contexts.get(sc);
   if(m)m.active=false;
   if(typeof document==='undefined'||!sc.assets?.windMeadowGrassLow||!sc.assets.windMeadowGrass||sc.editing||sc.streamPreview?.active||sc.camera?.overview)return;
   const gate=Forest.World.meadowRuin(s);
   if(!gate||!Forest.World.areaOpen(s,'meadow'))return;
   const k=.77*w/362,left=gate.x*w-anchorX*k,top=gate.y*h-anchorY*k;
   const x0=view?view.x0*w:0,x1=view?view.x1*w:Infinity,y0=view?view.y0*h:0,y1=view?view.y1*h:Infinity;
   if(x1<left||x0>left+W*k||y1<top||y0>top+H*k)return;
   const daylight=s.previewTime?(s.previewTime==='dusk'?570:s.previewTime==='noon'?360:0):Forest.Environment.dayTime(s);
   const dusk=ramp(daylight,477,552)*(1-ramp(daylight,580,609));
   const season=id=>cal.id===id?(cal.blend??1):cal.prev===id?1-(cal.blend??1):0;
   const autumn=season('autumn'),thaw=1-season('winter');
   const weather=s.weather||{},clear=weather.kind==='sun'?1:weather.kind==='cloud'?.26:weather.kind==='fog'?.08:0;
   const golden=dusk*clear*(.56*thaw+.44*autumn);
   const cover=thaw*(.23+.6*autumn)*(.72+.28*clear);
   if(Math.max(golden,cover)<.01)return;
   if(!m){m=make(sc);contexts.set(sc,m);}
   const wind=clamp((weather.wind||0)/42),still=s.settings?.reducedMotion;
   const t=still?0:(sc.phase||0),dir=cos(weather.wind_dir||0);
   Object.assign(m,{active:true,t,wind:still?0:wind,dir,golden,cover,gate});
   const a=(x0-left)/k,b=(y0-top)/k,d=(x1-left)/k,e=(y1-top)/k;
   c.save();c.translate(left,top);c.scale(k,k);
   if(golden>.004){c.save();c.globalAlpha*=golden;c.drawImage(m.base,0,0);c.restore();}
   if(b<520){
    c.save();c.globalAlpha*=Math.max(cover,golden);
    const lean=m.wind*(.015*dir+.012*sin(t*1.3));
    c.transform(1,0,-lean,1,lean*490,0);c.drawImage(m.distant,0,0);c.restore();
   }
   for(const bed of m.beds){
     const {x,y,size,height,im,phase}=bed;
     if(x+size<a||x-size>d||y<b||y-height>e)continue;
     const wave=t*2.12-x*.014-y*.008;
     const gust=.5+.5*cos(t*.85-x*.009-y*.006);
     const sway=m.wind*(.09*dir+.119*sin(wave)+.037*cos(wave*1.72+phase)+.12*dir*gust**6);
     c.save();c.globalAlpha*=bed.alpha*Math.max(cover,golden);
     c.transform(bed.flip,0,-sway,1,x,y);
     c.drawImage(im,-size*.53,-height,size,height);c.restore();
   }
   c.restore();
  }
  // Only the existing, naturally seeded stands receive a second warm pass.
  // Contact, planted actors and their picking masks retain the native paint path.
  function reed(sc,c,p,art,width,height,sway,w,h,contact){
   const m=contexts.get(sc);
   if(!m?.active||contact||p.planted||!p.style.heads)return false;
   const dx=p.x-m.gate.x,dy=p.y-m.gate.y;
   const edge=(1-ramp(Math.abs(dx),.35,.57))*(1-ramp(Math.abs(dy),.35,.55));
   if(edge<=.001)return false;
   const haze=m.golden*edge*(1-ramp(dy,-.127,-.052));
   const shift=.042*m.wind*sin(m.t*2.18-p.x*5.7-p.y*4.8)*edge;
   c.save();c.globalAlpha*=1-.95*haze;
   sc.paintSilvergrass(c,p,art,width,height,sway+shift,w,h);
   if(!sc.regionalLite&&m.golden>.03&&haze<.55){
     c.globalAlpha*=m.golden*edge*.8;
     sc.paintSilvergrass(c,p,m.reeds[+!!p.low],width,height,sway+shift,w,h);
   }
   c.restore();return true;
  }
  function flight(sc,bird){
   // Preserve the visit, wing cycle, depth and feet of the actual bunting.
   if(!bird.flying||sc.editing)return bird;
   return {...bird,scale:bird.scale*(1+.16*ramp(bird.lift,31,78))};
  }
  return {ground,reed,flight};
 })(),
 bamboo: (function(){
  // Atmospheric grove art is drawn in garden units under the live depth-sorted plants.
  // The only retained bitmaps are a feathered clearing and one reusable band of sunlight.
  const clip=x=>Math.max(0,Math.min(1,x));
  const seed=i=>{const n=Math.sin(i*173.3+631.33)*99999;return n-Math.floor(n);};
  const rgba=(a,q)=>'rgba('+a+','+q+')';
  function wash(c,x,y,w,h,color,opacity,angle=0){
   c.save();c.translate(x,y);c.rotate(angle);c.scale(w,h);c.globalAlpha*=opacity;
   const g=c.createRadialGradient(0,0,0,0,0,1);
   g.addColorStop(0,color);g.addColorStop(.34,color+'bf');g.addColorStop(.69,color+'40');g.addColorStop(1,color+'00');
   c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore();
  }
  function art(c,im,x,y,width,opacity,angle,flip,sy){
   const height=width*im.height/im.width*sy;
   c.save();c.globalAlpha*=opacity;c.translate(x,y);c.rotate(angle);c.scale(flip,1);
   c.drawImage(im,-width*.5,-height*.5,width,height);c.restore();
  }
  const tones=['#275f59','#0c413c'];
  function cn(w,h){const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;return canvas;}
  function tint(im,color){
   const out=cn(Math.ceil(im.width*.65),Math.ceil(im.height*.65)),c=out.getContext('2d');
   c.drawImage(im,0,0,out.width,out.height);c.globalCompositeOperation='source-atop';
   c.globalAlpha=color===tones[0]?.34:.48;c.fillStyle=color;c.fillRect(0,0,out.width,out.height);return out;
  }
  function feather(layer){
   const w=layer.width,h=layer.height,c=layer.getContext('2d');
   c.save();c.resetTransform();c.globalCompositeOperation='destination-in';
   for(const g of [c.createLinearGradient(0,0,w,0),c.createLinearGradient(0,0,0,h)]){
    g.addColorStop(0,'#0000');g.addColorStop(.105,'#000');g.addColorStop(.895,'#000');g.addColorStop(1,'#0000');
    c.fillStyle=g;c.fillRect(0,0,w,h);
   }
   c.restore();return layer;
  }
  function build(sc){
   const G=sc.assets,artwork=k=>G['bambooArt_'+k+'.webp'];
   if(!G.bambooUnderstory?.width||!['dense','mixed','light','single'].every(k=>artwork('bamboo-'+k)?.width))return null;
   function layer(paint){
    const canvas=cn(482,870),c=canvas.getContext('2d');c.scale(482/393,870/709);paint(c);return canvas;
   }
   const [D,M,L,B]=['dense','mixed','light','single'].map(k=>artwork('bamboo-'+k));
   const grove=[D,M,L,B].map(im=>tint(im,tones[0])),front=[D,M,L,B].map(im=>tint(im,tones[1]));
   const fern=[0,3,4].map(n=>{const f=cn(320,320);f.getContext('2d').drawImage(G.bambooUnderstory,n%3*320,Math.floor(n/3)*320,320,320,0,0,320,320);return tint(f,tones[1])});
   const leaf=sc.bambooLeafArt();
   const stroke=(c,im,x,y,H,W,op=1,r=0,flip=1)=>{
    c.save();c.globalAlpha*=op;c.translate(x,y);c.rotate(r);c.scale(flip,1);c.drawImage(im,-W/2,-H,W,H);c.restore()
   };
   const floor=layer(c=>{
    const fade=c.createLinearGradient(0,0,0,710);
    [[0,'#4d7665eb'],[.25,'#95a98adb'],[.48,'#d3cd9755'],[.66,'#e8dcad12'],[1,'#547c63a8']].forEach(([i,p])=>fade.addColorStop(i,p));
    c.fillStyle=fade;c.fillRect(0,0,393,709);
    wash(c,298,100,186,281,'#fff2bd',.85);
    wash(c,24,276,180,290,'#10493f',.46);
    wash(c,390,284,106,220,'#235045',.42);
    // Distant culms through morning mist.
    for(let j=0;j<21;j++){
     const x=seed(j)*473-40,y=95+seed(j+100)*95;
     stroke(c,grove[j%4],x,y,257+seed(j+43)*112,85+seed(j+60)*88,.17+seed(j+300)*.30,(seed(j+18)-.5)*.16,j%2?1:-1);
    }
    wash(c,197,175,246,147,'#f6ebc8',.79);
    for(const [i,x,y,H,W,a,r,f] of [
    [1,-18,237,386,243,.85,.07,1],[3,123,211,359,215,.6,-.06,-1],[2,162,184,306,173,.6,.01,1],
    [2,281,209,358,196,.51,-.04,1],[1,370,234,364,173,.73,.07,-1],[0,51,255,378,208,.69,-.06,1],
    [2,82,317,455,243,.7,-.19,1],[3,112,284,401,222,.89,.018,-1],
    [1,381,309,484,250,.88,-.07,1]]){
     wash(c,x,y,W*.37,15,'#2e5232',.21);
     stroke(c,grove[i],x,y,H,W,a,r,f);
    }
    wash(c,211,247,135,81,'#f5edc6',.57);
    // Repeating leaf litter breaks up the flat ground, thinned along the trail.
    for(let j=0;j<220;j++){
     let x=seed(j+83)*401,y=189+seed(j+414)*548;
     if(x>118&&x<272&&seed(j+122)<.67)continue;
     const b=seed(j+27);
     art(c,b<.38?leaf.ochre:b<.75?leaf.dry:leaf.green,x,y,8+seed(j+199)*14,.22+seed(j*5+110)*.36,seed(j+51)*6.2,j%2?1:-1,.46+seed(j+23)*.3);
    }
    for(const [x,y,H,W] of [[35,343,135,105],[84,252,59,78],[319,254,93,126],[349,315,126,152],[120,313,47,63],[397,576,124,132],[339,564,85,72],[26,622,157,166]]){
     wash(c,x,y,W*.56,H*.32,'#475e3b',.19);
     stroke(c,fern[(x+y)%3],x,y,H,W,.83,.12);
    }
   });
   const canopy=cn(398,369);
   {
    const c=canopy.getContext('2d');
    c.drawImage(D,0,0,536,379,0,0,398,369);
    c.globalCompositeOperation='source-in';c.fillStyle='#285747';c.fillRect(0,0,398,369);
    const grad=c.createLinearGradient(0,0,0,350);grad.addColorStop(0,'#000');grad.addColorStop(.68,'#000d');grad.addColorStop(1,'#0000');
    c.globalCompositeOperation='destination-in';c.fillStyle=grad;c.fillRect(0,0,398,369);
   }
   const veil=layer(c=>{
    for(const [x,y,w,opacity] of [[315,610,334,.165],[81,527,280,.12],[99,336,192,.082],[311,300,165,.115]]){
     c.save();c.translate(x,y);
     c.transform(1,-.23,-.38,.39,0,0);c.globalAlpha=opacity;
     c.drawImage(canopy,-w/2,-w/2,w,w);c.restore()
    }
    wash(c,220,530,210,177,'#fff3d4',.12,-.2);
    wash(c,-27,318,200,720,'#154337',.51);
    wash(c,448,368,172,628,'#254f44',.49);
    wash(c,179,731,366,206,'#114039',.63);
    wash(c,111,9,246,205,'#19433a',.5);
    wash(c,241,382,127,285,'#fff4d4',.21,.36);
    for(let j=0;j<58;j++){
     const y=197+seed(j+443)*484,x=344-y*.37+(seed(j+38)-.5)*181;
     wash(c,x,y,8+seed(j)*27,3+seed(j+145)*8,'#ffe8a1',.16+.27*seed(j+244),-.22);
    }
   });
   const light=layer(c=>{
    // Broken sunlight, directed through openings in the crown.
    for(const [x,width,angle,opacity,depth] of [[326,80,.32,.24,635],[362,14,.31,.48,591],[315,13,.35,.32,468],[291,24,.37,.24,552],[202,12,.4,.18,567],[369,43,.26,.19,716],[411,9,.23,.21,535]]){
     c.save();c.translate(x,-44);c.rotate(angle);
     const ramp=c.createLinearGradient(-width,0,width,0);
     for(const [u,a] of [[0,0],[.2,.12],[.39,.75],[.48,1],[.68,.8],[.81,.14],[1,0]])ramp.addColorStop(u,rgba('255,239,177',a*opacity));
     c.fillStyle=ramp;c.fillRect(-width,0,width*2,depth);c.restore()
    }
    const g=c.createLinearGradient(0,0,0,650);g.addColorStop(0,'#000');g.addColorStop(.46,'#000b');g.addColorStop(.85,'#0000');
    c.globalCompositeOperation='destination-in';c.fillStyle=g;c.fillRect(0,0,393,709);c.globalCompositeOperation='source-over';
    wash(c,296,44,152,164,'#ffe8a0',.52);wash(c,208,168,178,153,'#ffebbc',.20);
   });
   const edges=layer(c=>{
    c.drawImage(veil,0,0,393,709);
    for(const [i,x,y,H,W,a,r,f] of [[0,-39,316,563,317,.93,.108,1],[3,57,347,486,318,.89,-.056,1],[3,336,307,455,321,.79,-.08,-1],[0,461,347,530,371,.92,-.09,-1]]){
     wash(c,x,y,W*.23,14,'#2c4635',.20);stroke(c,front[i],x,y,H,W,a,r,f)
    }
    wash(c,0,729,203,201,'#223d2e',.57);wash(c,376,715,176,201,'#1f3b31',.62);
    for(const [i,x,y,H,W,a,r,f] of [[0,6,736,225,240,.93,.21,1],[1,119,741,139,115,.77,-.04,-1],[2,344,746,188,207,.99,-.2,1],[1,410,706,245,201,.98,-.35,1],[0,277,776,148,172,.8,-.34,1]]){
     stroke(c,fern[i],x,y,H,W,a,r,f);
    }
   });

   const c=floor.getContext('2d');c.drawImage(edges,0,0,393,709);
   return {floor:feather(floor),light:feather(light)};
  }
  // One shared, camera-independent pair. Only build it on the first visible grove frame.
  let cached;
  const palette={spring:.76,summer:.94,autumn:.47,winter:.22};
  const glades=[
   {x:1.628,y:-2.17,width:1.045,height:1.18,power:1},
   {x:1.46,y:-.99,width:.86,height:.8,power:.69},
   {x:1.61,y:-3.04,width:.82,height:.74,power:.76}
  ];
  function visible(view,g){
   return !view||!(view.x1<g.x-g.width*.51||view.x0>g.x+g.width*.51||
    view.y1<g.y-g.height*.51||view.y0>g.y+g.height*.51);
  }
  function active(sc,view){
   return typeof document!=='undefined'&&!sc.camera?.overview&&
    (!view||view.y0<-.43&&view.y1> -3.43&&view.x0<2.2&&view.x1>.98);
  }
  function strength(cal){
   const now=palette[cal?.id]??.75,prior=palette[cal?.prev]??now;
   return prior+(now-prior)*(cal?.blend??1);
  }
  function drawPatch(c,im,g,w,h,dx=0){
   c.drawImage(im,(g.x-g.width*.5+dx)*w,(g.y-g.height*.5)*h,g.width*w,g.height*h);
  }
  function ground(sc,c,w,h,s,cal,view){
   if(!active(sc,view)||!visible(view,glades[0]))return;
   const layer=cached??=build(sc);
   if(!layer)return;
   c.save();c.globalAlpha*=strength(cal)*(sc.editing?.49:1);
   drawPatch(c,layer.floor,glades[0],w,h);
   c.restore();
  }
  function over(sc,c,w,h,s,cal,view){
   if(!active(sc,view)||sc.editing||sc.shopPreview||sc.restorePreview||sc.facilityPreview||
      s.environment?.storm||s.weather.kind!=='sun')return;
   const t=((s.worldTick%1200)+1200)%1200;
   if(t>=600)return;
   // The morning shafts soften towards noon. Dusk and precipitation keep the game's lighting.
   const strengthAtTime=clip((t+9)/58)*clip((600-t)/98)*(1-.62*clip((t-154)/183));
   const sunlight=strengthAtTime*(.35+.65*strength(cal));
   const still=s.settings?.reducedMotion,time=still?0:sc.phase;
   for(const g of glades){
    if(!visible(view,g))continue;
    const layer=cached??=build(sc);
    if(!layer)return;
    c.save();
    const alpha=sunlight*g.power;
    c.globalCompositeOperation='screen';
    c.globalAlpha*=alpha*(.87+.07*Math.sin(time*1.44));
    drawPatch(c,layer.light,g,w,h,.005*Math.sin(time*.78));
    if(!still){
     c.fillStyle='#fff3c1';
     for(let j=0;j<(sc.regionalLite?6:19);j++){
      const a=seed(j+172),b=seed(j+58),pulse=Math.sin(time*1.63+61*j);
      const dy=b*.56+.135+.025*Math.sin(time*.42+j),dx=.8-.4*dy+(a-.5)*.54+.016*Math.sin(time*.76+9*j);
      const x=g.x+(dx-.5)*g.width,y=g.y+(dy-.5)*g.height;
      if(view&&(x<view.x0||x>view.x1||y<view.y0||y>view.y1))continue;
      c.globalAlpha=alpha*(.39+.3*pulse);c.beginPath();
      c.arc(x*w,y*h,w*(.0012+.00135*seed(j+76)),0,Math.PI*2);c.fill();
     }
    }
    c.restore();
   }
  }
  // Only touch the per-frame renderer pose, never the world record or its route.
  function dudeogi(sc,c,s,npc,pose,fraction,x,y,width,height){
   if(sc.editing||sc.camera?.overview||s.settings?.reducedMotion||!pose.alpha)return;
   c.save();
   const age=s.worldTick+fraction-npc.since;
   const walking=npc.movedAt===s.worldTick&&fraction<.93;
   if(walking&&s.weather.kind==='sun'&&npc.mode!=='leave'){
    const f=(fraction*2)%1;
    c.globalAlpha=.32*pose.alpha*Math.sin(f*Math.PI);c.fillStyle='#aa8a59';
    for(let i=0;i<3;i++){
     const px=x-width*(.33+f*(.035+i*.022))*pose.heading;
     c.beginPath();c.arc(px,y-height*(.008+f*(.044+.025*i)),width*(.005+i*.0017),0,Math.PI*2);c.fill();
    }
   }else if(npc.mode==='sniff'&&age>=0&&age<3&&!walking){
    // A small head movement follows the tip of the leaf while the existing scan lasts.
    const f=age/3,envelope=Math.sin(Math.PI*f);
    pose.glance+=envelope*(.032*Math.sin(age*Math.PI*4)-.048*Math.cos(Math.PI*f));
    if(s.weather.kind==='sun'&&s.weather.wind<45){
     const leaf=sc.bambooLeafArt().ochre,size=width*.19;
     c.globalAlpha=pose.alpha*.82*Math.min(1,envelope*3);
     c.translate(x+pose.heading*width*(.51+.17*Math.sin(10*f)),y-height*(1.07-.97*f));
     c.rotate(-1.16+.86*Math.sin(11*f));c.scale(1,.33+.64*Math.abs(Math.cos(13*f)));
     c.drawImage(leaf,-size/2,-size*.16,size,size*.32);
    }
   }else if(npc.mode==='eat'&&npc.used?.tick===s.worldTick){
    pose.glance+=.019*Math.sin(fraction*Math.PI*6);
   }
   c.restore();
  }
  // A contacted shoot flexes only on ticks where the simulation really consumed it.
  function shoot(sc,c,s,z,x,y,dw,dh,fraction){
   const npc=s.world?.bambooLife?.dudeogi,used=npc?.used;
   if(!npc||npc.shoot!==z.id||used?.kind!=='shoot'||used.tick!==s.worldTick||
     sc.editing||s.settings?.reducedMotion)return;
   const amount=Math.sin(fraction*Math.PI*6)*Math.sin(fraction*Math.PI)*.11*npc.heading;
   c.translate(x,y);c.rotate(amount);c.translate(-x,-y);
  }
  return {ground,over,dudeogi,shoot};
 })(),
 south: (function(){
  // Artwork is in garden pixels. Never attach visual state to a tree, shelter or save.
  const sheets=new WeakMap();
  const clamp=x=>Math.min(1,Math.max(0,x));
  const ease=x=>{const u=clamp(x);return u*u*(3-2*u);};
  const windowAt=(x,a,b,c,d)=>ease((x-a)/(b-a))*(1-ease((x-c)/(d-c)));
  const visible=(p,v,rx,ry)=>p.x+rx>=v.x0&&p.x-rx<=v.x1&&p.y+ry>=v.y0&&p.y-ry<=v.y1;
  const south=p=>p.y>=Forest.World.REGIONS.south.y0&&p.y<=Forest.World.REGIONS.south.y1;
  const canvas=(w,h)=>ForestEffects.canvas(w,h);
  function stamp(c,im,x,y,width,alpha=1,angle=0,sy=1){
   if(!im||alpha<.004)return;
   const height=width*im.height/im.width*sy;
   c.save();c.translate(x,y);c.rotate(angle);c.globalAlpha*=clamp(alpha);
   c.drawImage(im,-width/2,-height/2,width,height);c.restore();
  }
  function prepare(G){
   let data=sheets.get(G);
   if(data)return data;
   const seed=i=>ForestSeasonArt.seed('south',i);
   const wash=canvas(128,128),b=wash.getContext('2d');
   const radial=b.createRadialGradient(64,64,0,64,64,64);
   radial.addColorStop(0,'#ffffffff');radial.addColorStop(.45,'#ffffffac');radial.addColorStop(1,'#ffffff00');
   b.fillStyle=radial;b.fillRect(0,0,128,128);
   function tint(im,color){
    const tile=canvas(im.width,im.height),g=tile.getContext('2d');
    g.drawImage(im,0,0);g.globalCompositeOperation='source-atop';g.fillStyle=color;g.fillRect(0,0,tile.width,tile.height);
    return tile;
   }
   const light=tint(wash,'#ffeca9'),rose=tint(wash,'#ee9388'),sage=tint(wash,'#849157'),shade=tint(wash,'#5c5053');
   const petal=[G['prop_cherry-1'],G['prop_cherry-2']].map((p,i)=>p&&tint(p,i?'#e456796c':'#fff6d468'));
   const bloom=canvas(320,224),a=bloom.getContext('2d');
   if(G.southCherryBloom){
    a.drawImage(G.southCherryBloom,0,0,320,224,0,0,320,224);
    a.globalCompositeOperation='source-atop';a.fillStyle='#d93e6935';a.fillRect(0,0,320,224);
    const fade=a.createLinearGradient(0,83,0,146);
    fade.addColorStop(0,'#fff');fade.addColorStop(1,'#fff0');a.globalCompositeOperation='destination-in';
    a.fillStyle=fade;a.fillRect(0,0,320,224);
   }
   // Shared once per loaded asset pack, regardless of the number of planted trees.
   const scatter=canvas(468,208),p=scatter.getContext('2d');
   for(let i=0;i<96;i++){
    const dx=(seed(i*6)-.5)*399,dy=(seed(6*i+1)-.5)*147;
    stamp(p,i%15?petal[i%2]:G.prop_blossom,234+dx,104+dy,4.5+seed(6*i+2)*8,
     .9*ease(1.6-Math.abs(dx)/135)*ease(1.7-Math.abs(dy)/48),seed(6*i+3)*3,.57);
   }
   const bed=canvas(768,600),g=bed.getContext('2d');g.scale(2,2);g.translate(32,39);
   // Low banks of foliage frame the two corners of the rock. The entrance stays clear.
   const garden=canvas(288,140),gc=garden.getContext('2d');gc.scale(2,2);
   stamp(gc,sage,72,40,146,.68,0,.36);
   for(let i=0;i<18;i++){
    const x=32+seed(i+301)*80,y=26+seed(i+101)*21;
    const im=G['fern'+(i%6+1)+'_spring']||G['fern'+(i%6+1)];
    stamp(gc,im,x,y,39+seed(i+451)*26,.91,(seed(i+40)-.5)*.77);
    if(i%4===1)stamp(gc,G['prop_bloom-'+(i%3+1)],x-5,y-3,15+seed(i)*8,.98);
   }
   for(const dir of [-1,1]){
    stamp(g,garden,160+111*dir,154,117,.95,.32*dir);
    stamp(g,garden,160+87*dir,73,104,.94,-.27*dir);
   }
   for(const side of [-1,1]){
    stamp(g,sage,160+103*side,143,103,.57,.24*side,.85);
    stamp(g,shade,160+89*side,155,102,.36,-.12*side,.19);
    for(let i=0;i<11;i++){
     const k=i+(side+1)*6,x=160+side*(69+seed(k+41)*60),y=133+seed(k+81)*41;
     const fern=G['fern'+(k%6+1)+'_spring']||G['fern'+(k%6+1)];
     stamp(g,fern,x,y,27+seed(k+22)*34,.89,(seed(k+27)-.5)*.58);
     if(i%3===0)stamp(g,G['prop_bloom-'+(1+k%3)],x+5,y,18,.95);
    }
   }
   const drifts=Array.from({length:25},(_,i)=>({start:seed(i+808),speed:4.75+seed(i+918)*3.6,dx:seed(i+422)-.5,size:3.2+seed(i+711)*4.25}));
   data={light,rose,sage,shade,petal,bloom,scatter,bed,garden,drifts};sheets.set(G,data);return data;
  }
  function spring(s,cal){
   if(cal?.id!=='spring'||!Forest.World.areaOpen(s,'south'))return 0;
   const span=Forest.Environment.SEASON_LEN;
   return ease(cal.blend??1)*ease((span-cal.into)/430)*ForestSeasonArt.springBloom(s);
  }
  function ground(sc,c,w,h,s,cal,view,trees){
   if(view.y1<1.22||view.y0>2.75||cal?.id!=='spring'||sc.editing)return;
   const open=spring(s,cal);if(!(open>.005))return;
   const G=sc.assets,env=Forest.Environment,sky=s.weather.kind==='sun'&&!s.environment.storm;
   const warmth=sky?windowAt(env.dayTime(s),401,540,565,600):0;
   const sun=sky?ease((env.lighting(s).brightness-.72)/.27):0;
   for(const f of s.shelters.facilities){
    if(!Forest.Shelter.isRock(f)||!south(f)||!visible(f,view,.75,.56))continue;
    const {light,rose,sage,bed}=prepare(G);
    const t=Forest.Shelter.transform(f),k=1+t.extra/220,y=t.y+262*t.sy,x=t.x+110*k;
    stamp(c,sage,x,y-45*k,332*k,.28*open,0,.66);
    stamp(c,bed,x,y-48*k,384*k,.96*open);
    stamp(c,rose,x-32*k,y-133*k,316*k,.66*warmth*open,0,.84);
    stamp(c,light,x-25*k,y-145*k,160*k,(.31*sun+.46*warmth)*open,.12,1.32);
    stamp(c,light,x-33*k,y-145*k,75*k,.54*warmth*open,.24,1.82);
    stamp(c,light,x-47*k,y+29*k,162*k,.45*sun*open,-.22,.31);
   }
   const fallen=ForestSeasonArt.style(cal,'petals')*ForestSeasonArt.springPetals(s);
   for(const t of trees){
    if(!south(t)||!visible(t,view,.46,.43))continue;
    const flowers=Forest.Trees.blossoms(t);if(!flowers)continue;
    const {shade,rose,scatter,sage,garden}=prepare(G),x=t.x*w,y=t.y*h,span=Forest.Trees.visual(t).width*w;
    stamp(c,sage,x,y,span,.45*open,0,.44);
    stamp(c,garden,x-span*.14,y+6,span*.62,.96*open,.13);
    stamp(c,garden,x+span*.21,y+12,span*.34,.85*open,-.31);
    stamp(c,shade,x+span*.18,y+8,span*1.28,.24*sun*open,.17,.28);
    stamp(c,rose,x,y-span*.48,span*1.63,.32*flowers*open,0,.86);
    stamp(c,scatter,x,y+10,span*1.46,Math.sqrt(fallen)*flowers*open,ForestSeasonArt.seed(t.id,4)*.6-.3);
   }
  }
  function crown(sc,c,s,t,cal,d,width,height,breeze){
   if(cal?.id!=='spring'||!south(t)||sc.editing)return;
   const alpha=spring(s,cal)*windowAt(cal.into,90,940,2110,3140);
   if(!(alpha>.01))return;
   c.save();c.transform(1,0,breeze,1,0,0);c.globalAlpha*=alpha*.91;
   c.drawImage(prepare(sc.assets).bloom,-d.anchor*width,-height,width,height);c.restore();
  }
  function air(sc,c,w,h,s,cal,view,trees){
   if(cal?.id!=='spring'||sc.editing||s.settings.reducedMotion||sc.camera.overview||s.environment.storm||view.y1<1.10||view.y0>2.8)return;
   const strength=ForestEffects.airbornePetals(s,cal)*(1-Forest.Environment.precipitation(s,'rain'))*spring(s,cal);
   if(!(strength>.008))return;
   const time=sc.phase,wind=Math.min(55,s.weather.wind),dir=Math.cos(s.weather.wind_dir||0);
   let budget=sc.regionalLite?22:70;
   for(const t of trees){
    if(!south(t)||!visible(t,view,.62,.41))continue;
    const amount=Forest.Trees.blossoms(t);if(!amount)continue;
    const size=Forest.Trees.visual(t),{drifts,petal}=prepare(sc.assets);
    const offset=ForestSeasonArt.seed(t.id,51),count=Math.ceil(amount*drifts.length);
    for(let i=0;i<count;i++){
     if(--budget<0)return;
     const p=drifts[i],u=(time/p.speed+p.start+offset)%1,j=time*1.77+i;
     const x=(t.x+p.dx*size.width*.9)*w+(33+wind*1.58)*u*dir+Math.sin(j)*8;
     const y=(t.y-.81*size.height)*h+size.height*h*(.49*u+.81*u*u)+4*Math.sin(j*.73);
     stamp(c,petal[i%2],x,y,p.size,.88*strength*windowAt(u,0,.1,.82,1),.9*Math.sin(j)+u*4,.29+.71*Math.abs(Math.cos(j)));
    }
   }
  }
  function visitor(sc,c,s,cal,w,h,animals,q,age,trees){
   if(s.settings.reducedMotion||sc.editing||sc.inspector||!south(q)||!sc.assets['south-hedgehog'])return false;
   const sniff=windowAt(age,5,5.2,7.4,7.8)*Math.max(0,Math.sin((age-5)*5.2));
   const x=q.x*w,y=q.y*h;
   c.save();c.translate(x,y);c.scale(1.17,1.17);c.translate(-x,-y);
   animals.paint(c,sniff&&!q.sniff?{...q,sniff,shake:sniff*.45}:q,w,h,sc.assets['south-hedgehog']);c.restore();
   if(age<2||age>9||!(spring(s,cal)>.01))return true;
   // The route is owned by the existing visit, including its stop and any cancellation.
   const goal=sc.southVisitMemo?.hedgehog?.route?.to;
   if(!goal)return true;
   const tree=trees.find(t=>south(t)&&Forest.Trees.blossoms(t)&&Math.hypot((goal.x-t.x)*w,(goal.y-t.y)*h)<206);
   if(!tree)return true;
   const u=ease((age-2)/3.15),at=Forest.Trees.visual(tree),x0=tree.x*w,y0=(tree.y-at.height*.75)*h;
   const px=x0+(goal.x*w+q.face*17-x0)*u+Math.sin(age*4)*13*Math.sin(Math.PI*u);
   const py=y0+(goal.y*h-y0)*u;
   stamp(c,sc.assets.prop_blossom,px,py,9,windowAt(age,2,2.4,8.2,9)*q.opacity*ForestEffects.airbornePetals(s,cal),u*6,.97-u*.31);
   return true;
  }
  function look(pos,q,age){
   if(q.opacity<.55||age<4.3||age>8.2||Math.hypot((pos.x-q.x)*360,(pos.y-q.y)*576)>104)return null;
   const amount=windowAt(age,4.3,5.14,6.9,8.2)*(.37+.21*Math.max(0,Math.sin((age-5.12)*5.2)));
   return {kind:'hedgehog',amount,side:Math.sign(q.x-pos.x)};
  }
  return {ground,crown,air,visitor,look};
 })(),
 lake: (function(){
  // The lake keeps its fish, routes, growth, weather, ice transitions and pick masks.
  // Allocate the small shared ink layers only when the corresponding feature is seen.
  const {sin,cos,PI}=Math
  const step=(t,a,b)=>{const u=Math.min(1,Math.max(0,(t-a)/(b-a)));return u*u*(3-2*u)}
  const pulse=(t,a,b,c,d)=>step(t,a,b)-step(t,c,d)
  const seed=i=>{const v=sin(i*173.3+631.33)*99999;return v-Math.floor(v)}
  const sheet=(w,h,f,scale=2)=>{
   const tex=ForestEffects.canvas(w*scale,h*scale),c=tex.getContext('2d')
   c.scale(scale,scale);f(c);return tex
  }
  function wash(c,x,y,w,h,col,a){
   c.save();c.translate(x,y);c.scale(w,h);c.globalAlpha*=a
   const g=c.createRadialGradient(0,0,0,0,0,1)
   g.addColorStop(0,col);g.addColorStop(.34,col+'bf');g.addColorStop(.69,col+'40');g.addColorStop(1,col+'00')
   c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore()
  }
  function dot(c,x,y,w,h,col,a=1){
   c.save();c.fillStyle=col;c.globalAlpha*=a;c.beginPath();c.ellipse(x,y,w,h,0,0,PI*2);c.fill();c.restore()
  }
  function art(c,img,x,y,w,opacity){
   if(opacity<=.001)return
   const h=w*img.height/img.width
   c.save();c.globalAlpha*=opacity;c.drawImage(img,x-w*.5,y-h*.5,w,h);c.restore()
  }
  function visible(scene,p,margin=0){
   const v=scene.camera.screen(p)
   return v.x>=-margin&&v.y>=-margin&&v.x<scene.vw+margin&&v.y<scene.vh+margin
  }
  function frame(sc,s){
   return s.worldTick+Math.min(1,Math.max(0,(sc.phase||0)-(sc.tickAt??sc.phase??0)))
  }
  function summer(cal){return (cal?.id==='summer'?cal.blend??1:cal?.prev==='summer'?1-cal.blend:0)}
  function marker(sc,s,key,cue,position,level){
   if(sc.paused||sc.inspector||sc.editing||sc.shopPreview||sc.replay||sc.camera.overview||s.mode!=='game'||s.settings.reducedMotion||!visible(sc,position))return
   sc.onMarker?.(key,cue,undefined,{position:{x:position.x,y:position.y},level})
  }
  let glintArt,moon,moonPhase=-1,light,ember,water,shadow,oar,fronds,grasses
  function fire(){
   return ember??=sheet(90,90,q=>{wash(q,45,45,45,45,'#ffcb4e',.56);wash(q,45,45,19,19,'#ffef83',.92);dot(q,45,45,4,4,'#fff8ba');dot(q,45,45,2,2,'#fffef5')})
  }
  function halo(){
   return light??=sheet(140,110,q=>wash(q,70,55,70,55,'#fff9c0',.56))
  }
  function disk(phase){
   if(moon&&moonPhase===phase)return moon
   moonPhase=phase;return moon=sheet(100,84,q=>{
     const side=phase<=4?1:-1,limb=cos(phase*PI/4)*38*side*4/3
     q.beginPath()
     if(side===1)q.ellipse(50,42,38,32,0,-PI/2,PI/2)
     else q.ellipse(50,42,38,32,0,PI/2,PI*1.5)
     q.bezierCurveTo(50+limb,42+side*32,50+limb,42-side*32,50,42-side*32)
     q.closePath();q.fillStyle='#fffce3';q.fill()
     q.clip()
     for(let i=0;i<31;++i)wash(q,13+seed(i)*74,8+seed(i*27)*68,3+seed(i+2)*17,3+seed(i-7)*17,'#a0beb1',.24)
     for(let i=0;i<560;++i)dot(q,11+seed(i)*78,10+seed(i*41)*66,.4,.3,'#bb8e60',.2*seed(i-22))
   })
  }
  function glints(){
   return glintArt??=Array.from({length:8},(_,layer)=>{
     const paths=[new Path2D(),new Path2D(),new Path2D()]
     for(let i=layer;i<114;i+=8){
      const sample=seed(i),y=8+sample*sample*266,d=seed(i*17)*2-1
      const x=105+d*(54+sample*25),rx=2+seed(i+17)*14,ry=.34+.8*seed(i-13)
      const b=paths[Math.floor(sample*3)];b.moveTo(x+rx,y);b.ellipse(x,y,rx,ry,0,0,2*PI)
     }
     return paths
   })
  }
  function bank(){
   return grasses??=sheet(235,186,q=>{
     const tuft=(x,w,k)=>{
       for(let j=0;j<21;j++){
        const u=j/21,r=seed(j+k),l=(156-57*u)*(1-seed(j*k+2)*.65),dx=24+65*r,X=x+w*u
        q.save();q.translate(X,193);q.rotate(-.48+u*.85-.3*seed(j+11))
        const g=q.createLinearGradient(0,0,0,-l)
        g.addColorStop(0,'#0c2534');g.addColorStop(.72,r>.52?'#234b4c':'#173e44');g.addColorStop(1,r>.32?'#578067':'#456752')
        q.fillStyle=g;q.beginPath();q.moveTo(-5,0);q.quadraticCurveTo(-1,-.79*l,dx,-l);q.quadraticCurveTo(9,-l*.83,3,0);q.fill()
        q.beginPath();q.moveTo(0,-3);q.quadraticCurveTo(2,-.78*l,dx,-l);q.strokeStyle='#a1d6a74f';q.lineWidth=.88;q.stroke();q.restore()
       }
     }
     tuft(7,83,16);tuft(9,111,55)
   })
  }
  function paddle(){
   return oar??=sheet(83,36,q=>{
     q.translate(81,18)
     q.fillStyle='#6b482a';q.beginPath();q.moveTo(-5,-1);q.lineTo(-60,-1.4);q.lineTo(-61,1.6);q.lineTo(-1,1.2);q.fill()
     q.fillStyle='#edc983';q.fillRect(-59,-1.3,52,1.3)
     q.beginPath();q.moveTo(-48,0);q.bezierCurveTo(-56,-8,-70,-6,-80,-1);q.bezierCurveTo(-71,6,-61,10,-48,0)
     const g=q.createLinearGradient(-55,-4,-56,6);g.addColorStop(0,'#c4c981');g.addColorStop(.45,'#acb66a');g.addColorStop(1,'#576239');q.fillStyle=g;q.fill()
     q.beginPath();q.moveTo(-41,0);q.lineTo(-75,-1);q.strokeStyle='#ffeda6';q.lineWidth=.75;q.stroke()
   })
  }
  function willowArt(){
   if(fronds)return fronds
   const twigs=[]
   function willow(x,length,lean,opacity,k){
     const tex=sheet(91,length+31,q=>{
      const at=u=>45+lean*u+6*sin(5*u+k)
      q.lineWidth=1;q.strokeStyle='#1c4146';q.beginPath()
      for(let j=0;j<=45;j++)q.lineTo(at(j/45),length*j/45)
      q.stroke()
      for(let j=0;j<length-3;j+=6+seed(j)*4){
       const u=j/length,dir=seed(j+2*k)>.5?1:-1,v=seed(j*.28),l=18+v*14-u*7
       q.save();q.translate(at(u),j);q.scale(dir,1);q.rotate(-.04-.57*seed(j+k))
       const fill=q.createLinearGradient(0,0,0,l)
       fill.addColorStop(0,'#183d42');fill.addColorStop(.72,v>.47?'#52775b':'#315e51');fill.addColorStop(1,v>.75?'#b9bd75':'#88a260')
       q.fillStyle=fill;q.beginPath();q.moveTo(0,0);q.bezierCurveTo(13,l*.22,7,l*.68,5,l);q.bezierCurveTo(5,l*.75,1,l*.39,0,0);q.fill()
       q.strokeStyle='#cdd99b66';q.lineWidth=.6;q.beginPath();q.moveTo(2,4);q.quadraticCurveTo(7,l*.44,5,l*.97);q.stroke();q.restore()
      }
     },1)
     twigs.push({tex,x,opacity,k})
   }
   willow(0,155,4,.94,1);willow(0,205,-5,1,6);return fronds=twigs
  }
  // Feather the glaze before the bank. The same waterD used by the simulation
  // follows the uneven shoreline, without scanning pixels during rendering.
  function glaze(L){
   if(water)return water
   return water=sheet(356,356,c=>{
    c.fillStyle='#031f49';c.fillRect(0,0,356,356)
    wash(c,158,154,124,190,'#008783',.92)
    wash(c,151,148,54,89,'#86d4bb',.48)
    for(let i=0;i<65;i++)wash(c,seed(i)*356,seed(9*i)*356,10+seed(i-4)*50,1+seed(i)*3,'#e0eedf',.09)
    const edge=sheet(178,178,q=>{
     q.fillStyle='#000';q.globalAlpha=.24
     for(let ring=0;ring<12;ring++){
      const radius=1.012-ring*.012
      q.beginPath()
      for(let j=0;j<128;j++){
       const a=j*PI/64,x=cos(a),y=sin(a)
       let k=radius
       for(let n=0;n<2;n++)k+=radius-Forest.World.waterD(L.cx+L.ru*x*k,L.cy+L.rv*y*k)
       q.lineTo(89+77.5*x*k,89+77.5*y*k)
      }
      q.closePath();q.fill()
     }
    },1)
    c.globalCompositeOperation='destination-in';c.drawImage(edge,0,0,356,356)
   },1)
  }
  const afloat=s=>Forest.World.liquidLake(s)&&Forest.Environment.season(s)!=='winter'
  function reflect(s){
   if(!afloat(s))return false
   const p=ForestEffects.lakeLightProfile(s)
   return p.moon>.001&&p.wash<.055
  }
  function twilight(s,cal){
   const t=Forest.Environment.dayTime(s)
   return (s.previewTime||s.weather.kind!=='sun'&&s.weather.kind!=='cloud'||s.weather.wind>=30)?0:summer(cal)*pulse(t,570,599,606,648)
  }
  function paintGlaze(c,L,w,h,opacity){
   c.save()
   c.globalAlpha*=opacity
   const rw=L.ru*w/155,rh=L.rv*h/155
   c.drawImage(glaze(L),L.cx*w-178*rw,L.cy*h-178*rh,356*rw,356*rh)
   c.restore()
  }
  // Only one steady colour at a time. Leave dawn, dusk and thaw to the live
  // compositor, including the original morning highlights and dusk painting.
  let bed
  function paper(sc,s,floor){
   if(!floor||!afloat(s))return null
   const t=Forest.Environment.dayTime(s)
   const deep=s.previewTime?['deep','night'].includes(s.previewTime):t>=654&&t<=1100
   const day=s.previewTime?s.previewTime==='noon':t>=191&&t<=523
   if(!deep&&!day)return null
   const image=sc.featherTerrain(floor,true,true)
   if(bed?.source===image&&bed.deep===deep)return bed.image
   const tile=ForestEffects.canvas(image.width,image.height),q=tile.getContext('2d')
   q.drawImage(image,0,0)
   const w=image.width/2.25,h=image.height/1.5
   q.translate(-1.05*w,.25*h)
   paintGlaze(q,Forest.World.LAKE,w,h,deep?.86:.065*.85)
   bed={source:image,deep,image:tile}
   return tile
  }
  function ground(sc,c,w,h,s,cal,view,painted){
   sc.lakeHalo=null
   const L=Forest.World.LAKE
   if(view&&(view.x1<L.cx-L.ru*1.16||view.x0>L.cx+L.ru*1.16||view.y1<L.cy-L.rv*1.16||view.y0>L.cy+L.rv*1.16)||!afloat(s))return
   const p=ForestEffects.lakeLightProfile(s),m=ForestEffects.moonReflection(L,h)
   const t=Forest.Environment.dayTime(s),eve=twilight(s,cal)
   const night=s.previewTime?Number(['deep','night'].includes(s.previewTime)):pulse(t,590,654,1100,1150)
   const opacity=.065+.96*night+.93*eve
   const strength=p.phase?Math.max(Math.min(1,p.moon**.61*1.12),eve*.73):0
   if(!painted)paintGlaze(c,L,w,h,Math.min(.86,opacity*.85))
   if(strength<=.001||!visible(sc,m,145*sc.camera.scale))return
   sc.lakeHalo={m,strength,tick:s.worldTick,at:sc.phase}
   const time=s.settings.reducedMotion?0:sc.phase||0
   c.save();c.translate(m.x*w,m.y*h);c.scale(.77,.77)
   const base=c.globalAlpha*strength*(p.wash>=.055?1-p.moon:1)
   art(c,halo(),0,0,235,.63*strength)
   const diskArt=disk(p.phase),low=sc.regionalLite||sc.camera.overview||sc.camera.z<.58||s.settings.reducedMotion
   c.globalAlpha=base
   if(low)c.drawImage(diskArt,-50,-42,100,84)
   else for(let i=0;i<21;i++){
    const shift=(.4+2.3*seed(i+2))*sin(i*.94+time*2)
    c.drawImage(diskArt,0,i*8,200,8,-50+shift,-42+i*4,100,4.2)
   }
   const paths=glints()
   for(let i=0;i<(low?3:8);i++){
    const a=base*(.46+.4*sin(time*1.76+i*PI*.46))
    c.save();c.translate(-105+5*sin(i*4+time*1.7),-51+1.4*cos(i+time*1.82));c.fillStyle=i?'#fffcd9':'#609991'
    for(let j=0;j<3;j++){c.globalAlpha=a*(.93-.14*j);c.fill(paths[i][j])}
    c.restore()
   }
   c.restore()
  }
  function over(sc,c,s){
   const mark=sc.lakeHalo
   if(!mark||mark.tick!==s.worldTick||mark.at!==sc.phase||!afloat(s))return
   const q=sc.camera.screen(mark.m)
   c.save();c.globalCompositeOperation='lighter'
   art(c,halo(),q.x,q.y,143*sc.camera.scale,.34*mark.strength)
   c.restore()
  }
  // Mature stems only. Keep the same bend and depth as the actual scenery.
  function branches(sc,c,s,cal,w,h,anchor,tree){
   const weight=summer(cal)
   if(!weight||sc.editing||!afloat(s)||Forest.World.waterD(tree.x,tree.y)>1.45)return
   const wind=s.settings.reducedMotion?0:Math.min(1,s.weather.wind/24+.14)
   const ink=willowArt()
   c.save();c.translate(-w*anchor,-h);c.globalAlpha*=weight*.79
   for(let i=0;i<6;i++){
    const x=w*[.36,.44,.53,.64,.75,.87][i],y=h*[.29,.23,.17,.16,.23,.29][i]
    const branch=ink[i%2].tex
    c.save();c.translate(x,y);c.rotate(wind*.068*sin((sc.phase||0)*1.5+i*.67))
    c.drawImage(branch,-w*.093,0,w*.186,h*(i%2?.51:.42));c.restore()
   }
   c.restore()
  }
  function reed(sc,c,s,cal,height,p){
   const weight=summer(cal)
   if(!weight||sc.camera.overview||sc.camera.z<.68||sc.editing||!afloat(s))return
   c.save();c.globalAlpha*=weight*.63
   c.drawImage(bank(),-height*.47,-height*.66,height*.84,height*.67);c.restore()
  }
  function pad(sc,c,s,l,t,hash,w){
   if(sc.camera.overview||sc.camera.z<.62||!visible(sc,l,w*sc.camera.scale*.53)||!afloat(s))return
   if(!s.settings.reducedMotion)c.rotate(.025*sin(1.53*t+hash))
   shadow??=sheet(124,48,q=>wash(q,62,24,62,24,'#164250',.82))
   art(c,shadow,0,3,w*.84,.46)
  }
  function ripple(c,x,y,r,a){
   if(a<=0||a>=1)return
   c.save();c.globalAlpha*=.88*(1-a)**1.55;c.strokeStyle='#e3fff5'
   c.lineWidth=.73-.35*a;c.beginPath();c.ellipse(x,y,r,.28*r,0,.12,2.95);c.stroke()
   c.lineWidth=.39;c.beginPath();c.ellipse(x,y,r,.28*r,0,3.43,5.94);c.stroke();c.restore()
  }
  function wake(sc,c,s,pos,pose,p){
   if(sc.camera.overview||!visible(sc,pos,82*sc.camera.scale)||s.settings.reducedMotion)return
   const x=pos.x*sc.w,y=pos.y*sc.h,face=pose.direction||sc.facing?.[p.id]||1
   const r=p.species==='superbum'||p.species==='neolbi'?38:31
   for(let j=0;j<2;j++){
    const u=(pose.age*.56+j*.5)%1
    ripple(c,x-face*6*u,y+1,r+17*u,u)
    const beat=6+j*2,v=(pose.age-beat)/1.43
    if(v<0||v>1)continue
    const b=s.world.lake.boat,at=Forest.Boat.ridePoint(b,beat)
    const dx=sc.petSize(p)*.78*face,px=at.x*sc.w+dx,py=at.y*sc.h+4
    if(v<.16)marker(sc,s,'lake-oar:'+p.id+':'+b.start+':'+j,'lakeOar',at,.67)
    ripple(c,px,py,2+21*v,v);ripple(c,px,py,1+17*v,v-.16)
    if(v<.36){
     const u=v/.36
     for(let i=0;i<4;i++)dot(c,px+(i-1.5)*6*u,py-(5+i)*4*u*(1-u),.55,.93,'#e1fff8',1-u)
    }
   }
  }
  function visit(sc,s,p,pos,kind,opt,ride){
   if(sc.inspector||sc.editing||sc.camera.overview||!p.active||p.mounted||s.settings.reducedMotion||!pos||
      pos.x<1.2||pos.x>3.25||pos.y<-.05||pos.y>1.19||!afloat(s)||Forest.World.waterD(pos.x,pos.y)>1.27||
      !ride&&(!['idle','rest','sniff'].includes(kind)||p.sleepHere||p.shelter?.facilityId||p.objectTask||p.skill)||!visible(sc,pos,sc.camera.scale*53))return
   // Use the actual flight window at night. A single early explorer can reach
   // an occupied boat in the last thirty calm seconds before nightfall.
   const amount=ride?twilight(s,Forest.Environment.calendar(s)):Number(Forest.World.fireflies(s))
   if(!amount)return
   const clock=frame(sc,s),u=clock%16
   if(u>8.5)return
   const cycle=Math.floor(clock/16)
   if(sc.lakeEncounter?.id!==p.id&&sc.lakeEncounter?.cycle===cycle&&sc.lakeEncounter?.world===s.deviceId)return
   if(sc.lakeEncounter?.cycle!==cycle||sc.lakeEncounter?.world!==s.deviceId)
     sc.lakeEncounter={cycle,id:p.id,world:s.deviceId}
   const smile=pulse(u,4.12,4.39,5.67,6.03),look=pulse(u,2.6,3.8,4.3,4.56)
   if(smile>.44)opt.expression='happy'
   else if(look>.5)opt.expression='surprised'
   opt.leafTilt=(opt.leafTilt||0)+.065*look-.048*smile
   if(u>=4.3&&u<4.51)marker(sc,s,'lake-firefly:'+p.id+':'+cycle,'lakeGlow',pos,.44)
   return {u,smile,amount}
  }
  function rider(sc,c,s,p,ride,visitor,side){
   if(sc.camera.overview)return
   if(ride&&!s.settings.reducedMotion&&ride.age>=3.4&&ride.age<10.8){
    const alpha=pulse(ride.age,3.4,4.2,9.85,10.8),down=step(ride.age,8.68,9.77)
    c.save();c.translate(627,1065.9);c.scale(-side*12,12);c.globalAlpha*=alpha
    c.translate(-14+27*down,-14+24*down);c.rotate(-.035-.28*ride.paddle+.1*down)
    c.drawImage(paddle(),-72+13*down,-16,74,32)
    if(down<1)dot(c,-5,0,3.6,3.05,'#86644a',1-down)
    c.restore()
   }
   if(!visitor)return
   const [cx,cy]=ForestFriendDialogue.crown(p.species)
   const {u,amount,smile}=visitor
   const far=1-step(u,.09,4.3),away=step(u,5.64,8.5)
   const x=627+1254*(cx+far*(1.9+.12*sin(u*3.8))-2.38*away)
   const y=1065.9+1254*(cy-.03-.62*far-1.37*away+.35*far*sin(u*4.5)+.16*sin(away*7))
   const opacity=amount*pulse(u,.05,.72,7.34,8.47)
   c.save();c.globalCompositeOperation='screen'
   art(c,halo(),x,y+28,870,.25*smile*opacity)
   art(c,fire(),x,y,820+105*sin(5*u),opacity)
   c.restore()
  }
  return {paper,ground,over,reflect,branches,reed,pad,wake,visit,rider}
 })(),
 creek: (function(){
  // All offsets are relative to the current waterway. Keep only transient scene data.
  const paths=new WeakMap(),visits=new WeakMap(),washTiles=new Map();
  const ease=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
  const fade=(x,a,b)=>ease((x-a)/(b-a));
  const beat=(x,a,b,c,d)=>fade(x,a,b)*(1-fade(x,c,d));
  const noise=n=>{const x=Math.sin(n*37.48+9.11)*2367.54;return x-Math.floor(x);};
  const dist=(a,b)=>Math.hypot(a.x-b.x,(a.y-b.y)*1.6);
  const seen=(v,p,d=0)=>!v||p.x+d>=v.x0&&p.x-d<=v.x1&&p.y+d>=v.y0&&p.y-d<=v.y1;
  const editing=sc=>sc.editing||sc.streamPreview?.active||sc.streamPreview?.mode==='path'||sc.streamPreview?.comparing;
  function path(g){
   let nodes=paths.get(g);
   if(nodes)return nodes;
   nodes=[];
   const line=g.main;
   for(let i=0;i<line.length;i++){
    const p=line[i],a=line[Math.max(0,i-1)],b=line[Math.min(line.length-1,i+1)],l=dist(a,b)||1;
    const ux=(b.x-a.x)/l,uy=(b.y-a.y)*1.6/l;
    const d=i?nodes[i-1].d+dist(p,line[i-1]):0;
    nodes.push({x:p.x,y:p.y,r:p.r*1.6,d,ux,uy});
   }
   paths.set(g,nodes);return nodes;
  }
  function nearest(nodes,p){
   let best=0,score=Infinity;
   for(let i=0;i<nodes.length;i++){
    const q=nodes[i],d=(q.x-p.x)**2+2.56*(q.y-p.y)**2;
    if(d<score){score=d;best=i;}
   }
   return nodes[best].d;
  }
  function sample(nodes,d,side=0){
   let l=0,r=nodes.length-1;
   while(r-l>1){const k=(r+l)>>1;if(nodes[k].d<=d)l=k;else r=k;}
   const p=nodes[l],q=nodes[r],u=Math.max(0,Math.min(1,(d-p.d)/(q.d-p.d||1)));
   const ux=p.ux+u*(q.ux-p.ux),uy=p.uy+u*(q.uy-p.uy),radius=p.r+u*(q.r-p.r);
   return {x:p.x+u*(q.x-p.x)-uy*side*radius,y:p.y+u*(q.y-p.y)+ux*side*radius/1.6,ux,uy,r:radius};
  }
  function wash(c,x,y,r,col,a){
   let tile=washTiles.get(col);
   if(!tile){
    tile=ForestEffects.canvas(96,96);
    const ctx=tile.getContext('2d'),g=ctx.createRadialGradient(48,48,0,48,48,48);
    g.addColorStop(0,col);g.addColorStop(.46,col+'91');g.addColorStop(1,col+'00');
    ctx.fillStyle=g;ctx.fillRect(0,0,96,96);washTiles.set(col,tile);
   }
   c.globalAlpha=a;c.drawImage(tile,x-r,y-r,2*r,2*r);
  }
  function prepare(sc,s,cal,view,frame){
   const g=frame&&!editing(sc)&&s.mode==='game'&&Forest.World.streamGeometry(s);
   if(!g||cal?.id==='winter'||view.y0>g.box.y1+.28||view.y1<g.box.y0-.28||
      view.x0>g.box.x1+.25||view.x1<g.box.x0-.25){visits.delete(sc);return;}
   // Only the temporary natural plant poses change size. Purchased plants keep their footprint.
   for(const p of frame.flora)if(p.id==='creek-touch-me-not')p.width*=1.37;
   const eligible=cal?.id==='summer'&&!s.settings.reducedMotion&&!sc.inspector&&!sc.paused&&
    !sc.camera.overview&&sc.assets.life_dragonfly&&Forest.World.streamIce(s)===0&&
    !frame.neighbors.some(p=>p.id==='creek-kingfisher');
   if(!eligible){visits.delete(sc);return;}
   let show=visits.get(sc);
   if(show?.g!==g){show=null;visits.delete(sc);}
   if(!show||sc.phase-show.start>=28||sc.phase<show.start){
    const center={x:(view.x0+view.x1)/2,y:(view.y0+view.y1)/2};
    let fish,best=Infinity;
    for(const p of frame.neighbors)if(p.id==='creek-minnow'&&seen(view,p)&&dist(p,center)<best){
     fish=p;best=dist(p,center);
    }
    if(!fish){visits.delete(sc);return;}
    const nodes=path(g),d=nearest(nodes,fish);
    // Give the stepping stones and waterfall their own space.
    const clear=q=>g.fixtures.every(f=>dist(q,f)>.085)&&ForestWaterway.contains(g,q);
    const contacts=[];
    for(const shift of [-.052,.054,-.139,.142,-.216,.218]){
     const q=sample(nodes,d+shift,contacts.length?.15:-.16);
     if(clear(q)&&(!contacts.length||dist(q,contacts[0])>.061))contacts.push(q);
     if(contacts.length===2)break;
    }
    if(contacts.length<2){visits.delete(sc);return;}
    contacts.sort((a,b)=>a.x-b.x);
    show={g,start:sc.phase,id:s.worldTick,contacts,sent:0};
    visits.set(sc,show);
   }
   const t=show.t=sc.phase-show.start;
   show.guest=null;show.nearest=.39;
   if(t>8)return;
   const [a,b]=show.contacts;
   const mix=fade(t,2.77,4.43),approach=1-fade(t,.12,2.62),leave=fade(t,4.58,6.38);
   const high=1-beat(t,1.99,2.70,2.72,3.28)-beat(t,3.84,4.5,4.52,5.03);
   show.x=a.x+(b.x-a.x)*mix+.24*approach-.12*leave+.039*high*Math.sin(t*3.1);
   show.y=a.y+(b.y-a.y)*mix-.087*approach-.054*leave+.013*high*Math.sin(t*4.2);
   show.high=high;
   // Scatter the existing school only. No extra animals or changes to discovery and save state.
   let slot=0;
   for(const p of frame.neighbors)if(p.id==='creek-minnow'){
    const i=slot++%3;
    for(let k=0;k<2;k++){
     const q=show.contacts[k],age=t-(k?4.50:2.70)-.023*i;
     const amt=beat(age,0,.38,.55,1.76)*(1-fade(dist(p,q),.14,.33));
     if(amt<=0)continue;
     const sign=(p.x-q.x)*q.ux+(p.y-q.y)*1.6*q.uy>0?1:-1;
     const dx=amt*(sign*.055*q.ux-(i-1)*q.r*.31*q.uy);
     const dy=amt*(sign*.055*q.uy+(i-1)*q.r*.31*q.ux)/1.6;
     for(let f=1;f>=.125;f*=.5){
      const dest={x:p.x+dx*f,y:p.y+dy*f};
      if(ForestWaterway.contains(g,dest)){
       p.x=dest.x;p.y=p.depth=dest.y;
       if(amt>.3&&p.face!==sign){p.angle=-p.angle;p.face=sign;}
       break;
      }
     }
    }
   }
  }
  const fronds=new WeakMap();
  function fern(im){
   if(!im)return null;
   let out=fronds.get(im);
   if(!out){
    out=ForestEffects.canvas(128,Math.round(128*im.height/im.width));
    const c=out.getContext('2d');
    c.drawImage(im,0,0,out.width,out.height);
    c.globalCompositeOperation='source-atop';c.fillStyle='rgba(44,93,52,.51)';c.fillRect(0,0,out.width,out.height);
    const fade=c.createLinearGradient(0,out.height*.72,0,out.height);
    fade.addColorStop(0,'#000');fade.addColorStop(1,'#0000');
    c.globalCompositeOperation='destination-in';c.fillStyle=fade;c.fillRect(0,0,out.width,out.height);
    fronds.set(im,out);
   }
   return out;
  }
  // Paint directly onto the existing watercolour beneath the current, wildlife,
  // crossings and flood. These marks are fixed to the normal shoreline.
  function bank(sc,c,w,h,g,season){
   if(season==='winter')return;
   const G=sc.assets,nodes=path(g),summer=season==='summer',fall=season==='autumn';
   const shades=fall?'#a3925d':summer?'#667f51':'#90a563';
   const stones=[G.bank_pebble,G['bank_river-stone'],G['bank_mossy-stone']];
   const ferns=[sc.sa('fern1'),sc.sa('fern2'),sc.sa('fern4'),sc.sa('fern5')];
   c.save();
   const alpha=c.globalAlpha;
   for(let i=2;i<nodes.length-2;i++){
    const p=nodes[i];
    const x=p.x*w,y=p.y*h,r=p.r*w;
    if(g.fixtures.some(q=>dist(q,p)<.072))continue;
    if(i%2===0)wash(c,x,y,1.21*r,summer?'#228b88':'#417f79',alpha*(summer?.29:.15));
    const side=i%2?1:-1,n=noise(i),a=noise(i+67);
    if(i%3!==0){
     const off=side*(r*1.48+n*31);
     const px=x-p.uy*off,py=y+p.ux*off;
     wash(c,px,py,53+24*a,shades,alpha*(.16+.18*n));
     if((i%5===1||i%5===2||i%5===4)&&!ForestWaterway.contains(g,{x:px/w,y:py/h})){
      for(let j=0;j<5;j++){
       const raw=ferns[(i+j)%ferns.length],im=summer?fern(raw):raw;if(!im)continue;
       const span=(.61+.66*noise(i+j*7))*(25+21*n),height=span*im.height/im.width;
       c.globalAlpha=alpha*(.4+.41*noise(i+j));
       c.drawImage(im,px-span*.5+32*(noise(i+j*11)-.5),py-height*.79+11*(noise(i+j*17)-.5),span,height);
      }
     }
    }
    const reach=side*(r+2+noise(i*6)*13);
    if(a>.09){
     const im=stones[i%3];
     const d=2.7+10*n*n;
     c.globalAlpha=alpha*(.42+.4*a);
     if(im){
      const sx=x-p.uy*reach,sy=y+p.ux*reach;
      c.drawImage(im,sx-d*.5,sy-d*.38,d,d*im.height/im.width);
      if(n>.5)c.drawImage(im,sx+.44*d,sy+.21*d,d*.52,d*.52*im.height/im.width);
     }
    }
   }
   c.restore();
  }
  function ground(sc,c,w,h,s,cal,view){
   const W=Forest.World;
   if(editing(sc)||s.mode!=='game'||cal?.id==='winter'||W.streamIce(s)>0)return;
   const g=W.streamGeometry(s);
   if(!g)return;
   const nodes=path(g),compact=sc.camera.overview||sc.camera.z<.63;
   const rise=W.streamWater(s).rise;
   const time=s.settings.reducedMotion?0:sc.phase;
   c.save();
   const alpha=c.globalAlpha;
   if(!compact)for(let i=4;i<nodes.length-2;i+=sc.regionalLite?6:3){
     const p=nodes[i];
     if(!seen(view,p,.17)||g.fixtures.some(q=>dist(q,p)<.072))continue;
     const x=p.x*w,y=p.y*h,r=p.r*w,n=noise(i),a=noise(i+67);
     const light=alpha*(1-rise)*(.15+.47*fade(Math.sin(time*3.1+7*i),-.4,1));
     const across=(a-.5)*r*1.33,flow=Math.sin(time*1.75+n*17)*4;
     c.globalAlpha=light;c.fillStyle='#fffde1';c.beginPath();
     c.ellipse(x-p.uy*across+p.ux*flow,y+p.ux*across+p.uy*flow,1+2.9*n,.48,.07,0,2*Math.PI);c.fill();
   }
   c.restore();
   const show=visits.get(sc);
   if(!show||show.t>6.7)return;
   for(let k=0;k<2;k++){
    const q=show.contacts[k],age=show.t-(k?4.50:2.70);
    if(age<0||age>2.1||!seen(view,q,.12))continue;
    const x=q.x*w,y=q.y*h;
    c.save();
    for(let j=0;j<3;j++){
     const u=(age-.19*j)/(1.48+.12*j);
     if(u<=0||u>=1)continue;
     const X=x+q.ux*u*13,Y=y+q.uy*u*13;
     const r=1.4+Math.min(21,q.r*w*.9)*(1-(1-u)**2);
     c.globalAlpha=alpha*.85*(1-u)*ease(u/.075);
     c.beginPath();c.ellipse(X,Y,r,r*.57,-.08,0,6.25);c.strokeStyle='#497f76';c.lineWidth=.91;c.stroke();
     c.beginPath();c.ellipse(X,Y-.6,r,r*.57,-.08,.34,5.96);c.strokeStyle='#ffffe6';c.lineWidth=.72;c.stroke();
    }
    for(let j=0;j<5;j++){
     const u=age/(.32+.11*noise(j));if(u>=1)continue;
     c.globalAlpha=alpha*(1-u*.7);c.fillStyle='#fffce1';c.beginPath();
     c.ellipse(x+u*(noise(33+j)-.5)*30,y+u*2-4*u*(1-u)*(5+noise(j+1)*5),.76,1,0,0,2*Math.PI);c.fill();
    }
    c.restore();
   }
  }
  function look(sc,p,pos){
   const show=visits.get(sc);
   if(!show||show.t>7.4||dist(show,pos)>.41)return null;
   const amount=.69*beat(show.t,.67,1.44,5.74,6.29);
   return amount?{side:Math.sign(show.x-pos.x)||1,amount}:null;
  }
  function perch(sc,p,pos,glance){
   const show=visits.get(sc);
   if(!show||show.t<5.33||show.t>7.97)return;
   const d=dist(show.contacts[1],pos);
   if(d>=show.nearest||p.carriedLeaf||p.skill||p.drinkCycle||p.mounted)return;
   const [cx,cy]=ForestFriendDialogue.crown(p.species),size=48*Forest.Shelter.growth(p);
   const face=glance?.side||sc.facing[p.id]||1;
   show.nearest=d;
   show.guest={x:pos.x*sc.w+cx*size*face,y:pos.y*sc.h+cy*size};
  }
  function over(sc,c,w,h,s,view){
   const show=visits.get(sc);
   if(!show||show.t>8)return;
   const {t,high,guest}=show;
   for(let k=0;k<2;k++){
    const age=t-(k?4.5:2.7),q=show.contacts[k];
    if(age<0||show.sent&(1<<k))continue;
    show.sent|=1<<k;
    if(age<.19&&seen(view,q)&&!sc.paused&&!sc.editing&&!sc.inspector&&!sc.camera.overview&&!s.settings.reducedMotion){
     sc.onMarker?.('creek-dip:'+show.id+'-'+k,'creekDip',undefined,{position:{x:q.x,y:q.y},level:.78});
    }
   }
   const land=guest?beat(t,5.34,6.36,7.27,7.97):0;
   let x=show.x*w,y=show.y*h-8.3-high*(12+4*Math.sin(t*4));
   if(guest){x+=(guest.x-x)*land;y+=(guest.y-2.2-y)*land;}
   if(!seen(view,{x:x/w,y:y/h},.08))return;
   const a=beat(t,0,.48,7.45,8),theta=high*(-1.2+.45*Math.sin(t*4.1)+1.83*fade(t,4.65,5.63))*(1-land)+land*.95;
   const frame=land>.94?1:Math.floor(t*18)%6;
   const fly=sc.assets.life_dragonfly,size=fly.height,d=27+high*3;
   c.save();c.globalAlpha*=a;c.translate(x,y);c.rotate(theta);
   c.drawImage(fly,size*frame,0,size,size,-d/2,-d/2,d,d);c.restore();
  }
  return {prepare,bank,ground,look,perch,over};
 })()
});
});
