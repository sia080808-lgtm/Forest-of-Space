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
  // Terrain spans the region. The sunset and contact light follow the movable stone gate.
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
  // Shared terrain follows the whole scroll, including the part outside the gate vignette.
  // Keep it on the ground so that custom trails, water, furnishings and friends stay above it.
  const fieldTop=2.49;
  let terrain,shade;
  function landscape(brush){
   const {x0,x1,y1}=Forest.World.MEADOW_BAND;
   const image=canvas(768,Math.ceil(768*1.6*(y1-fieldTop)/(x1-x0)));
   const c=image.getContext('2d'),width=image.width,height=image.height;
   const X=x=>(x-x0)*width/(x1-x0),Y=y=>(y-fieldTop)*height/(y1-fieldTop);
   const edge=y=>X(Forest.MeadowPuddles.trailX(y));
   const stamps=new Map();
   function pool(x,y,a,b,col,alpha,angle=0){
    if(!stamps.has(col)){
     const tile=canvas(96,96),g=tile.getContext('2d');
     const tint=g.createRadialGradient(48,48,0,48,48,48);
     for(const [at,opacity] of [[0,'ff'],[.31,'bf'],[.7,'44'],[1,'00']])tint.addColorStop(at,col+opacity);
     g.fillStyle=tint;g.fillRect(0,0,96,96);stamps.set(col,tile);
    }
    c.save();c.translate(x,y);c.rotate(angle);c.globalAlpha=alpha;
    c.drawImage(stamps.get(col),-a,-b,2*a,2*b);c.restore();
   }
   // Cool river haze, pale straw in the middle distance and richer ink along the lower margin.
   const tint=c.createLinearGradient(0,0,0,height);
   for(const [v,col] of [[0,'#c8ca9900'],[.16,'#99ad8958'],[.31,'#b2b17699'],[.59,'#d6b678a2'],
     [.78,'#b69a62a5'],[1,'#514a38d2']])tint.addColorStop(v,col);
   c.fillStyle=tint;c.fillRect(0,0,width,height);
   for(const side of [-1,1]){
    const x=side<0?0:width;
    pool(x,Y(3.38),285,253,'#667557',.74);
    pool(x,Y(4.50),230,452,'#696442',.51);
    pool(x+side*7,Y(5.03),357,218,'#3c4536',.91);
    pool(x-side*185,Y(3.63),150,84,'#fff0ad',.57,-.32);
   }
   pool(edge(4.10),Y(4.10),323,238,'#ffc661',.62);
   const ink=['#7d8251','#b08145','#817147','#f6d786','#fff4cc'];
   for(let i=1;i<=470;i++){
    const x=width*seed(i),y=2.65+2.42*seed(i+121);
    const r=15+113*seed(i*.752),angle=-.1+.22*sin(y*11+x*.006);
    const col=ink[Math.floor(seed(i*8.6)*ink.length)];
    pool(x,Y(y),r,r*(.11+.31*seed(i*4.91)),col,.13+.37*seed(i*7.4),angle);
   }
   // Link the clumps into banks of straw. Keep the crossing and central dirt trail bare.
   for(let row=0;row<23;row++){
    for(const side of [-1,1]){
     const n=row+side*59,y=2.99+.093*row+.06*seed(n+99);
     const d=127+169*seed(n),x=edge(y)+side*d;
     const v=ramp(y,2.9,3.45),radius=Math.min(d-36,70+98*seed(n+1));
     const angle=-.21+.14*sin(n*13);
     pool(x,Y(y),radius,21+seed(n*8)*17,'#495334',.64*v,angle);
     pool(x-6,Y(y)-16,radius*.93,10+14*seed(n),'#ffda83',.62*v,angle);
     // Skip-lit seed tips over fine, dry strokes, anchored to the paper.
     for(let j=0;j<46;j++){
      const k=n*73+j,t=(seed(k+.07)-.5)*1.5;
      const px=x+t*radius,py=Y(y)+t*radius*angle+.24*t*t*radius-20*seed(k+3);
      const reach=3+seed(k+21)*11,ink=j%4?'#625833':'#fff4c0';
      c.beginPath();c.moveTo(px,py);c.quadraticCurveTo(px+reach*.3,py-reach*.61,px+reach,py-reach*.57);
      c.globalAlpha=(.09+.35*seed(k-21))*v;c.strokeStyle=ink;c.lineWidth=.35+.9*seed(k*.93);c.stroke();
      c.globalAlpha=1;
      if(j%3===0)dot(c,px+reach,py-reach*.57,reach*.27,.76,'#fff4ca',.64*v,-.23);
     }
    }
   }
   pool(edge(4.18),Y(4.18),155,95,'#ffdc88',.65,-.28);
   pool(edge(4.87),Y(5.18),540,191,'#483744',.83,-.09);
   // Break the banks into long overlapping runs. Each strip has a dark hollow
   // and a broken sunlit edge. Stop at the real trail, including on its bends.
   for(const side of [-1,1]){
    for(let j=0;j<22;j++){
     const n=j+31*side,y=2.83+.107*j+.069*seed(n+.73);
     const v=ramp(y,2.83,3.38),distance=81+seed(n+.22)*235;
     const cx=edge(y)+side*distance,r=98+113*seed(n+.67);
     const angle=-.24+.12*sin(j*2.15+side);
     const color=sin(n*1.53)>.2?'#394c41':'#654220';
     const head=Math.min(r,distance-35);
     pool(cx,Y(y),head*1.3,24+11*seed(n+83),color,.82*v,angle);
     pool(cx-13,Y(y)-21,head,15+8*seed(n+33),'#ffe2a2',.54*v,angle);
     for(let k=0;k<19;k++){
      const id=181*n+k,u=(k+seed(id))/19-.5;
      const dx=r*1.93*u,px=cx+dx;
      const py=Y(y)+dx*angle+u*u*49+8*sin(u*9+n)+20*(seed(id*1.37)-.5);
      const worldY=fieldTop+(y1-fieldTop)*py/height;
      const gap=side*(px-edge(worldY)),rim=34+9*sin(worldY*15+side*1.9);
      if(gap<rim||px<-21||px>width+29)continue;
      const scale=.68+.32*sin(n*2.78+u*3);
      const size=Math.min(25+(37+53*seed(id+.97))*scale,(gap-rim+24)*1.51);
      const h=size*(.21+.19*seed(id+16.52));
      c.save();c.translate(px,py);c.rotate(angle*.46+.10*cos(k+n));
      c.globalAlpha=v*(.50+.39*seed(id+21.82))*(1-u*u*2.45);
      c.drawImage(brush,-size*.54,-h,size,h);c.restore();
     }
    }
   }
   pool(155,Y(3.14),212,102,'#819581',.54,-.28);
   pool(545,Y(3.49),223,53,'#fff1b2',.37,-.39);
   pool(49,Y(4.83),339,91,'#55474a',.59,.12);
   pool(735,Y(4.05),215,56,'#fce29b',.43,-.26);
   // Broken banks of shade leave a light, tapering opening on the actual walkable axis.
   for(let i=0;i<145;i++){
    const y=2.65+i*.017,x=edge(y),a=ramp(y,2.65,3.20);
    const shoulder=45+10*sin(y*18)+9*sin(y*9.1)+11*ramp(y,4.24,4.9);
    for(const side of [-1,1]){
     const distance=shoulder+62*seed(i*1.2+side)+18*sin(y*21*side);
     pool(x+side*distance,Y(y),18+43*seed(i+side),15,'#895323',a*.14,-.18);
     pool(x+side*distance*1.29,Y(y)+8,24,4,'#fbe6aa',a*.29,-.1);
    }
    pool(x,Y(y),shoulder*1.47,18,'#feebc4',a*.37);
    pool(x+4*sin(y*14),Y(y),shoulder*.74,13,'#bf8151',a*.24);
   }
   for(let i=1;i<720;i++){
    const y=2.91+2.11*seed(i*1.28),x=edge(y)+(seed(i*.82)-.5)*76;
    dot(c,x,Y(y),.32+1.21*seed(i+.13),.23+seed(i)*.51,i%4?'#91623e':'#fff1c5',.09+seed(i*.37)*.24,.5*sin(i));
   }
   // Low raking light crosses the trail. Widening pools, rather than a
   // continuous border, leave a few shafts of pale paper between the banks.
   for(const [y,side,offset,span] of [[3.22,1,96,143],[3.46,-1,52,102],[3.74,1,82,168],
     [3.91,-1,62,104],[4.37,1,94,159],[4.69,-1,100,174],[4.86,1,103,176]]){
    const cx=edge(y)+side*offset,cy=Y(y),angle=-.39+.14*sin(y*14);
    pool(cx+17,cy+26,span*1.3,29,'#5d5341',.235,angle);
    pool(cx-19,cy-8,span,26,'#ffe7a2',.47,angle);
    for(let k=0;k<8;k++){
     const t=seed(81*y+k)-.5;
     pool(cx+t*span,cy+t*span*angle-9*seed(y+k),8+15*seed(71*y+k),3.3,'#ffeec3',.35,angle);
    }
   }
   // Dry brush speckles across the washes are fixed in world space, even on slow pans.
   for(let i=0;i<1900;i++){
    const x=seed(i*2.68)*width,y=seed(i*1.17)*height;
    const v=seed(i+.38);
    dot(c,x,y,1+6*v,.3+.77*seed(i*.23),i%4?'#fcf6c9':'#846433',(.04+.14*v)*ramp(y,39,135),-.21+.19*sin(y*.077));
   }
   return image;
  }
  // Draw into a reusable brush, in units of the original 256px sheaf. The
  // individual stems and broken tips are never stroked in the animation loop.
  function panicles(c,variant,low){
   const rand=i=>seed(variant*615.3+i);
   function taper(x,y,m,n,u,v,w,ink,alpha){
    const dx=u-x,dy=v-y,len=Math.hypot(dx,dy)||1;
    const a=w*dy/len,b=w*dx/len;
    c.beginPath();c.moveTo(x,y);
    c.quadraticCurveTo(m+a,n-b,u,v);
    c.quadraticCurveTo(m-a,n+b,x,y);
    c.fillStyle=ink;c.globalAlpha=alpha;c.fill();
   }
   // A tuft opens out from a tight, irregular foot. Pale edges turn over the dark blades.
   const leaves=['#535236','#887034','#aa8745','#586037','#c5a15a','#fff1a6'];
   for(let k=0;k<130;k++){
    const x=(rand(k)-.5)*(low?94:75),side=x+rand(k+16)*44-20<0?-1:1;
    const y=-rand(k+36)*9+2;
    const run=side*(15+rand(k+58)*69);
    const rise=19+rand(k+.04)*(low?24:74);
    const u=x+run,v=y-rise*(.08+.83*rand(k+26));
    const m=x+run*.32+8,n=y-rise;
    taper(x,y,m,n,u,v,1.4+4*rand(k+.93),leaves[k%6],.29+.49*rand(k*51));
    if(k%3===0)taper(x,y,m,n-2,u,v,.79,'#ffefbc',.74);
   }
   // Some stands point almost straight up, others arc in the prevailing wind.
   const count=low?5:variant===1?7:variant===2?8:5;
   for(let j=0;j<count;j++){
    const i=53*j+8,t=(j+rand(i)*.67)/count;
    const x=(t-.5)*(low?152:88),wind=variant===2?.72:variant===1?.26:.45;
    const lean=wind+(t-.5)*(variant===1?1.32:.65)+.26*(rand(i+9)-.5);
    const size=.63+.36*rand(i+2),reach=(low?49:107)*size;
    const dx=Math.min(125-x,lean*reach),dy=-(low?54:135)*size*(1-.39*Math.abs(lean));
    const mx=x+dx*.36,my=dy-(low?5:15);
    const px=q=>x+2*q*(1-q)*(mx-x)+q*q*dx;
    const py=q=>2*q*(1-q)*my+q*q*dy;
    c.beginPath();c.moveTo(x,0);c.quadraticCurveTo(mx,my,x+dx,dy);
    c.strokeStyle=j%2?'#b58335':'#fbe8ab';c.globalAlpha=.92;c.lineWidth=1.25;c.stroke();
    const q0=.32+.12*rand(i+5),sx=px(q0),sy=py(q0);
    const ex=Math.min(130,x+dx+(low?25:49)),ey=dy+(low?-1:-7);
    const cx=sx+(ex-sx)*.52,cy=dy-(low?15:36);
    const spread=(low?8.8:13.6)*size;
    taper(sx,sy,cx,cy,ex,ey,spread*1.35,'#ffedbd',.62);
    for(let a=0;a<73;a++){
     const f=a/86,r=1-f;
     const ax=r*r*sx+2*f*r*cx+f*f*ex,ay=r*r*sy+2*r*f*cy+f*f*ey;
     const k=i*42+a,sign=a%2?1:-1;
     const len=(.33+.47*rand(k+10))*(1-.58*f),barb=sign*spread*(.27+rand(k+.81))*sin((.16+.84*f)*Math.PI);
     const vx=(r*(cx-sx)+f*(ex-cx))*len,vy=(r*(cy-sy)+f*(ey-cy))*len;
     const ink=a%7===0?'#d3994c':a%3===0?'#ffedb4':'#fffdf5';
     taper(ax,ay,ax+vx*.48-vy*sign*.12,ay+vy*.4+barb*.82,ax+vx-vy*sign*.21,ay+vy+barb*.59,
       .77+rand(k+21)*1.37,ink,.34+.64*rand(k+81));
    }
    taper(sx,sy,cx,cy,ex,ey,1.5,'#fffef1',.93);
   }
   c.globalAlpha=1;
  }
  function contour(src,low,variant){
   const tw=256,th=Math.round(tw*src.height/src.width),pad=48,foot=22;
   const tile=canvas(tw+pad*2,th+foot),c=tile.getContext('2d');
   const x=pad+tw*.55;
   c.save();c.translate(x-13,th-6);c.rotate(-.04);c.scale(.9,low?.067:.12);
   const g=c.createRadialGradient(0,0,0,0,0,151);
   g.addColorStop(0,'#49301c9c');g.addColorStop(.47,'#654a2c27');g.addColorStop(1,'#76582e00');
   c.fillStyle=g;c.fillRect(-151,-151,302,302);c.restore();
   // Let dark blades show through fine white panicles. Lower the old silhouette
   // on the new brushes to retain the paper grain without a repeated skyline.
   c.save();c.translate(x,th);
   const back=variant===0?.97:variant===3?.80:.82;
   const height=variant===0?.99:variant===2?.69:.56;
   c.save();c.scale(variant===1?-.84:.95,low?height*.93:height);
   c.globalAlpha=back;c.drawImage(src,-tw*.58,-th,tw,th);c.restore();
   if(variant===0){
    c.scale(-.57,.68);c.globalAlpha=.61;c.drawImage(src,-tw*.55-48,-th,tw,th);
   }else panicles(c,variant,low);
   c.restore();
   if(low){
    // Dissolve both ends of the flat lower silhouette into the soil.
    c.globalCompositeOperation='destination-in';
    const fade=c.createLinearGradient(pad,0,pad+tw,0);
    for(const [u,a] of [[0,0],[.19,.58],[.36,1],[.68,1],[.89,.43],[1,0]]){
     fade.addColorStop(u,'rgba(0,0,0,'+a+')');
    }
    c.fillStyle=fade;c.fillRect(0,0,tile.width,tile.height);
    c.globalCompositeOperation='source-over';
   }
   // Dry tips, seeds and bent leaves soften the junction with the paper.
   for(let j=0;j<61;j++){
    const k=73*variant+j,u=(seed(k+.2)-.5)*1.82;
    const base=x+u*(low?78:67),y=th+3.4*sin(k*.75)-7*seed(k+22);
    const len=(4+seed(k+9)*22)*(u<0?-1:1);
    const ink=j%4?'#675032':'#fff4bb';
    c.beginPath();c.moveTo(base,y);
    c.quadraticCurveTo(base+len*.5,y-4,base+len,y+5*sin(k));
    c.strokeStyle=ink;c.lineWidth=.42+seed(k+.02)*1.4;
    c.globalAlpha=.25+.47*seed(k+4);c.stroke();
    if(j%3===0)dot(c,base+len,th+seed(k)*7,2.1,.7,ink,.53,-.15);
   }
   c.globalAlpha=1;
   return tile;
  }
  function sheaf(m,src,low,variant,index){
   // Generate the contours once even if the same stand appears in all
   // three lights. Only keep the tinted stamps after the third tint.
   const bases=m.bases??=[],key=+low*4+variant;
   const base=bases[key]??={art:contour(src,low,variant),uses:0};
   const tw=256,pad=48,th=base.art.height-22;
   const tile=++base.uses===3?base.art:canvas(base.art.width,base.art.height);
   const c=tile.getContext('2d'),x=pad+tw*.55;
   if(tile===base.art)bases[key]=null;
   else c.drawImage(base.art,0,0);
   c.globalCompositeOperation='source-atop';
   const shade=c.createLinearGradient(0,0,0,th+3);
   shade.addColorStop(0,['#fffbdec9','#fff0b884','#d4d2bc69'][index]);
   shade.addColorStop(low?.31:.40,['#ffe8aa3b','#fff5d055','#d2c59146'][index]);
   shade.addColorStop(.72,['#ae6e295f','#e6a23861','#65734385'][index]);
   shade.addColorStop(1,['#65452581','#803e1e9b','#303232ad'][index]);
   c.fillStyle=shade;c.fillRect(0,0,tile.width,tile.height);
   // Repeatedly minifying the largest brushes is expensive on software canvases.
   const small=canvas(132,Math.round(132*tile.height/tile.width));
   small.getContext('2d').drawImage(tile,0,0,small.width,small.height);
   return {tile,small,x:x/tw,w:tile.width/tw,h:tile.height/th};
  }
  // Local evening colour never falls on a friend's face, a puddle or a placed item.
  function eveningReed(brush,shadow){
   const name=shadow?'shade':'rim';
   if(brush[name])return brush[name];
   const src=brush.tile,image=canvas(src.width,src.height),ink=image.getContext('2d');
   ink.drawImage(src,0,0);ink.globalCompositeOperation='source-atop';
   const g=ink.createLinearGradient(0,0,0,src.height);
   for(const [y,light,dark] of [[0,'#fffcdc88','#967b708a'],[.34,'#ffcb6a49','#573b50be'],
     [.72,'#ae57248e','#382b41e2'],[1,'#663328c0','#302339d8']])g.addColorStop(y,shadow?dark:light);
   ink.fillStyle=g;ink.fillRect(0,0,src.width,src.height);
   return brush[name]=image;
  }
  function field(sc,c,w,h,s,cal,view,m,gate){
   const {x0,x1,y1}=Forest.World.MEADOW_BAND;
   if(view&&(view.y0>y1||view.y1<fieldTop||view.x1<x0||view.x0>x1))return false;
   const amount=id=>(cal.id===id?cal.blend??1:cal.prev===id?1-(cal.blend??1):0);
   const winter=amount('winter'),spring=amount('spring');
   const weather=s.weather||{},clock=Forest.Environment.dayTime(s);
   const day=1-ramp(clock,553,672)+ramp(clock,1090,1199);
   const warmth=weather.kind==='sun'?1:weather.kind==='cloud'?.78:.55;
   const weight=(1-.86*winter-.29*spring)*(.58+.42*day)*warmth;
   m.field=true;m.gate=gate;
   terrain??=landscape(sc.assets.windMeadowGrass);
   c.save();c.globalAlpha*=weight;
   c.drawImage(terrain,x0*w,fieldTop*h,(x1-x0)*w,(y1-fieldTop)*h);
   if(gate&&!sc.editing){
    if(!shade){
     shade=canvas(580,460);
     const ink=shade.getContext('2d');
     ink.scale(2,2);ink.translate(145,140);
     for(const side of [-1,1]){
      ForestSurfaces.wash(ink,side*52,1,79,11,'86,61,35',.71,side*.03);
      ForestSurfaces.wash(ink,side*52,-11,66,22,'98,67,31',.45,side*.01);
     }
     ForestSurfaces.wash(ink,0,-37,52,70,'255,242,180',.32,0);
     // A cast shadow starts at each stone pier, with a small gap across the path.
     for(const side of [-1,1]){
      ForestSurfaces.wash(ink,side*34-6,3,18,5,'65,43,37',.62,side*.71);
      ForestSurfaces.wash(ink,side*34-15,8,19,5,'96,61,41',.28,side*.38);
     }
     // The path seen through the stones narrows behind a pair of backlit banks.
     const leaves=sc.assets.windMeadowGrass;
     for(let row=0;row<5;row++){
      const drift=4*sin(row*1.38);
      for(const side of [-1,1]){
       const size=19+9*row,h=size*.46;
       const x=drift+side*(size*.52+3+row*1.4),y=-57+row*11;
       ink.save();ink.translate(x,y);ink.scale(side,1);
       ink.globalAlpha=.62+.08*row;
       ink.drawImage(leaves,-size*.53,-h,size,h);
       ink.restore();
      }
     }
     ForestSurfaces.wash(ink,-5,-41,38,30,'255,230,142',.26,.27);
     // Broken ochre strokes catch the light on either verge, leaving the
     // threshold and a tapered opening along the trail under the arch.
     for(const side of [-1,1]){
      for(let j=0;j<12;j++){
       const k=17*j+side,y=17+j*5.3,dx=46+13*sin(.09*y)+15*seed(k);
       const x=dx*side+4*sin(y*.08),size=21+38*seed(k+15);
       ForestSurfaces.wash(ink,x,y,size*.7,5,'125,89,37',.38,-.21);
       ink.save();ink.translate(x,y);ink.scale(-side,1);
       ink.globalAlpha=(.32+.28*seed(k+37))*(1-ramp(y,48,75));
       ink.drawImage(leaves,-size*.54,-size*.41,size,size*.41);
       ink.restore();
      }
     }
     for(let j=0;j<35;j++){
      const y=-54+seed(j*.33)*60,x=(seed(j+.82)-.5)*(9+(y+54)*.32);
      dot(ink,x,y,.45+seed(j+.12),.32,j%4?'#805736':'#fff0c8',.3);
     }
    }
    c.drawImage(shade,gate.x*w-145,gate.y*h-140,290,230);
   }
   c.restore();return true;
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
   if(sc.assets.garden)texture(b,.27);
   b.fillStyle=fill(b,485,772,[[0,'#7b433600'],[.6,'#73423868'],[.84,'#4c3449b8'],[1,'#3e3247ed']]);
   b.fillRect(0,475,W,H-475);
   // Raking shadows connect the foreground to the retreating gate. Paint
   // the two verges separately to keep the walking surface readable.
   wash(b,189,694,257,143,'#38233f',.71,.13);
   wash(b,519,615,174,131,'#513748',.58,-.54);
   wash(b,350,478,158,66,'#ffe497',.68,-.31);
   for(const side of [-1,1]){
    for(let k=0;k<24;k++){
     const y=383+12*k+9*seed(k),x=110+pathX(y-59),r=radius(y-59);
     const u=x+side*(r+23+15*seed(k+side*35));
     wash(b,u,y,59,13,k%3?'#703c28':'#f1ae5a',.28,-.17);
     for(let j=0;j<9;j++){
      const i=k*91+j*3.1+side,px=u+side*(32*seed(i)-25),py=y+16*(seed(i+11)-.5);
      const reach=side*(2+seed(i+.86)*11);
      path(b,[[px,py],[px+reach*.31,py-4],[px+reach,py-5]],j%3?'#ffedb686':'#753b1a88',.35+seed(i+46));
     }
    }
   }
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
   wash(b,moonX,moonY,85,85,'#fff092',.64);
   dot(b,moonX,moonY,24,24,'#fffef1',1);
   // Fade through to the existing paper at every edge, including the upstream bank.
   b.globalCompositeOperation='destination-in';
   for(const axis of [0,1]){
     const grad=b.createLinearGradient(0,0,axis?0:W,axis?H:0);
     const stop=axis?.058:.123;
     grad.addColorStop(0,'#0000');grad.addColorStop(stop,'#000');grad.addColorStop(1-stop,'#000');grad.addColorStop(1,'#0000');
     b.fillStyle=grad;b.fillRect(0,0,W,H);
   }
   const reeds=[sc.assets.windMeadowGrass,sc.assets.windMeadowGrassLow].map(im=>{
     const tile=canvas(220,Math.round(220*im.height/im.width)),ink=tile.getContext('2d');
     ink.drawImage(im,0,0,220,tile.height);ink.globalCompositeOperation='source-atop';
     ink.fillStyle=fill(ink,0,tile.height,[[0,'#fffce4bd'],[.36,'#ffe6ad8d'],[.68,'#ce793778'],[1,'#614c36cb']]);
     ink.fillRect(0,0,220,tile.height);return tile;
   });
   // The aperture looks onto smaller backlit plumes, leaving an opening through the gate.
   b.globalCompositeOperation='source-over';
   for(let j=0;j<7;j++){
    const h=285+j*12;
    const center=anchorX-9*sin(j*.96),gap=5+j*2;
    for(const side of [-1,1]){
     const size=27+j*4+seed(j+side)*22;
     const x=center+side*(gap+size*.42);
     b.save();b.translate(x,h);b.scale(side,1);b.globalAlpha=.58+j*.06;
     b.drawImage(reeds[0],-size*.5,-size*.43,size,size*.43);
     b.restore();
    }
   }
   const beds=[];
   for(let row=0;row<19;row++){
     const y=265+row*25,sz=52+row*5.5;
     const n=Math.max(4,Math.round(748/sz));
     for(let j=0;j<n;j++){
       const i=1+row*31+j,x=440*(j+.33+.27*seed(i))/n-25;
       const size=sz*(.68+.55*seed(i+3.1)),low=seed(i+2)<(y<355?.94:.30);
       if(Math.abs(x-pathX(y))<radius(y)+size*.146)continue;
       const im=reeds[+low],height=size*im.height/im.width*(.83+.32*seed(i+12.36));
       beds.push({im,x:x+110,y:y+59+sz*.3*(seed(i+8)-.5),size,height,flip:seed(i+6.04)<.21?-1:1,
         alpha:(.65+.27*seed(i+7.1))*ramp(y,236,322)*(1-ramp(y,639,742)),phase:i*.67});
     }
   }
   // Batch the most distant stands; only the foreground needs to bend stem by stem.
   const distant=canvas(W,560),q=distant.getContext('2d'),close=[];
   for(const bed of beds){
    if(bed.y>518){close.push(bed);continue;}
    q.save();q.globalAlpha=bed.alpha;q.translate(bed.x,bed.y);q.scale(bed.flip,1);
    q.drawImage(bed.im,-bed.size*.53,-bed.height,bed.size,bed.height);q.restore();
   }
   return {base,beds:close,distant,low:reeds[1]};
  }
  // The horizon is a painting in a walkable area. Match its near bank to the
  // user's saved footprints so a cairn or a bench never has open sky for ground.
  function skyline(m,s,gate){
   const key=[s.deviceId,s.layoutRevision,gate.x,gate.y].join(':');
   if(m.skyKey===key)return m.sky;
   const unit=362/.77,land=[];
   for(const box of Forest.meadowObstructions(s)){
    const x0=anchorX+(box.x0-gate.x)*unit,x1=anchorX+(box.x1-gate.x)*unit;
    const y=anchorY+(box.y0-gate.y)*unit*1.6;
    if(x1<123||x0>W-123||y>295||anchorY+(box.y1-gate.y)*unit*1.6<15)continue;
    land.push({x0,x1,y,boxBottom:box.y1});
   }
   m.skyKey=key;
   m.mirror=false;
   if(!land.length)return m.sky=null;
   const image=m.sky??=canvas(W,336),c=image.getContext('2d');
   c.clearRect(0,0,W,336);
   const occupied=x=>land.some(a=>x>=a.x0-43&&x<=a.x1+43&&a.y>142);
   m.mirror=occupied(227)&&!occupied(W-227);
   // Low, irregular grassy ridges join the distant field.
   c.save();
   // Mirror only the upper sky. The path, banks and gate must stay in world space.
   if(m.mirror){
    c.save();c.translate(W,0);c.scale(-1,1);c.drawImage(m.base,0,0);c.restore();
    c.globalCompositeOperation='destination-in';
    const horizon=c.createLinearGradient(0,245,0,285);
    horizon.addColorStop(0,'#000');horizon.addColorStop(1,'#0000');
    c.fillStyle=horizon;c.fillRect(0,0,W,336);c.globalCompositeOperation='source-over';
   }
   const bank=c.createLinearGradient(0,157,0,322);
   bank.addColorStop(0,'#996248');bank.addColorStop(.6,'#cc944f');bank.addColorStop(1,'#ffdf9800');
   for(const {x0,x1,y,boxBottom} of land){
    const cx=(x0+x1)/2,reach=(x1-x0)/2+142;
    const rise=x=>y-6+(336-y)*ramp(Math.abs(x-cx),(x1-x0)/2,reach)+3*sin(x*.12)+2*seed(x);
    c.beginPath();c.moveTo(cx-reach,336);
    for(let x=cx-reach;x<cx+reach;x+=3)c.lineTo(x,rise(x));
    c.lineTo(cx+reach,336);c.closePath();c.fillStyle=bank;c.fill();
    for(let x=cx-reach;x<cx+reach;x+=6){
     const edge=rise(x);
     if(edge>315)continue;
     const blade=m.low,size=14+seed(x+75)*36;
     c.globalAlpha=.72;
     c.drawImage(blade,x-size*.55,edge-size*.19,size,size*blade.height/blade.width);
     c.globalAlpha=1;
    }
    for(let i=1;i<49;i++){
     const x=cx+reach*(seed(i*2.3)-.5)*1.66,edge=rise(x);
     const yy=edge+7+(325-edge)*seed(i*4.7);
     if(yy>317||edge>306)continue;
     const size=18+seed(i*3.7)*48;
     c.globalAlpha=.23+.47*seed(i);
     c.drawImage(m.low,x-size*.5,yy-size*.19,size,size*m.low.height/m.low.width);
    }
    // Press a few strokes along the lip of the ridge, not across the face of
    // the stones. Break the silhouette into a backlit slope under each object.
    for(let i=0;i<77;i++){
     const n=i+cx,dx=(seed(n*2.71)-.5)*1.76*reach;
     const x=cx+dx,top=rise(x),y=top+seed(n)*51;
     if(y>308)continue;
     const size=20+seed(n+9)*42;
     c.globalAlpha=.32+.43*seed(n+36);
     c.drawImage(m.low,x-size*.64,y-size*.26,size,size*.29);
    }
    c.globalAlpha=1;
    const base=anchorY+(boxBottom-gate.y)*unit*1.6-4;
    if(base<306){
     const width=(x1-x0)*.65;
     ForestSurfaces.wash(c,cx,base,width*1.5,6,'85,49,40',.52,-.08);
     ForestSurfaces.wash(c,cx-13,base+6,width*1.9,9,'152,82,39',.43,-.12);
    }
   }
   c.globalCompositeOperation='destination-in';
   c.drawImage(m.base,0,0);
   c.restore();
   return image;
  }
  function ground(sc,c,w,h,s,cal,view){
   let m=contexts.get(sc);
   if(m){m.active=false;m.field=false;}
   if(typeof document==='undefined'||!sc.assets?.windMeadowGrassLow||!sc.assets.windMeadowGrass||!Forest.World.areaOpen(s,'meadow'))return;
   if(!m){m={};contexts.set(sc,m);}
   const gate=Forest.World.meadowRuin(s);
   if(!field(sc,c,w,h,s,cal,view,m,gate)||!gate||sc.editing||sc.streamPreview?.active||sc.camera?.overview)return;
   const k=.77*w/362,left=gate.x*w-anchorX*k,top=gate.y*h-anchorY*k;
   const x0=view?view.x0*w:0,x1=view?view.x1*w:Infinity,y0=view?view.y0*h:0,y1=view?view.y1*h:Infinity;
   if(x1<left||x0>left+W*k||y1<top||y0>top+H*k)return;
   const daylight=s.previewTime?(s.previewTime==='dusk'?570:s.previewTime==='noon'?360:0):Forest.Environment.dayTime(s);
   const dusk=ramp(daylight,477,552)*(1-ramp(daylight,580,609));
   const season=id=>cal.id===id?(cal.blend??1):cal.prev===id?1-(cal.blend??1):0;
   const autumn=season('autumn'),thaw=1-season('winter');
   const weather=s.weather||{},clear=weather.kind==='sun'?1:weather.kind==='cloud'?.26:weather.kind==='fog'?.08:0;
   const zoom=sc.camera?.z??1;
   const golden=ramp(dusk,0,.92)*clear*(.56*thaw+.44*autumn)*ramp(zoom,.31,1.03);
   const cover=thaw*(.085+.58*autumn)*(.72+.28*clear)*ramp(zoom,.31,1.08);
   if(Math.max(golden,cover)<.01)return;
   if(!m.base)Object.assign(m,make(sc));
   const wind=clamp((weather.wind||0)/42),still=s.settings?.reducedMotion;
   const t=still?0:(sc.phase||0),dir=cos(weather.wind_dir||0);
   Object.assign(m,{active:true,t,wind:still?0:wind,dir,golden,cover});
   const a=(x0-left)/k,b=(y0-top)/k,d=(x1-left)/k,e=(y1-top)/k;
   c.save();c.translate(left,top);c.scale(k,k);
   if(golden>.004){
    c.save();c.globalAlpha*=golden;
    const sky=skyline(m,s,gate);
    c.drawImage(m.base,0,0);
    if(sky)c.drawImage(sky,0,0);
    c.restore();
   }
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
  // Camera and time of day only change the ink and the wind. The same blade
  // geometry is reused when the front of a clump is redrawn over a friend's feet.
  const forms=new WeakMap();
  function form(p){
   let shape=forms.get(p);
   if(shape)return shape;
   const path=Forest.MeadowPuddles.trailX(p.y);
   const nearPath=ramp(Math.abs(p.x-path),.095,.32);
   const short=p.low;
   // Sample the slow swells independently of each stem's random seed. A bank
   // catches light together, while its fringe breaks into single, sparser heads.
   const wave=sin(p.x*5.1+p.y*10.6)+.52*sin(p.x*12.8+p.y*21.2);
   const v=seed(p.seed*9.7+3.5);
   const size=short?.48+.56*nearPath:.69+.38*nearPath;
   const width=size*(.88+.12*ramp(p.y,2.77,3.37))*(.87+.23*v);
   const flip=nearPath<.28?(p.x<path?-1:1):seed(p.seed*1.3)<.22?-1:1;
   const height=Math.min(1.46,width*(1.02+.25*wave+.38*seed(p.seed-7)));
   const density=(short?.21+.79*nearPath:1)*(.77+.23*ramp(wave,-1.46,.3));
   const bank=sin(p.x*4.8+p.y*7.4)+.53*sin(p.x*10+p.y*19)+.53*(seed(p.seed*4.37)-.5);
   const index=bank>.59||p.y>4.89?2:bank>-.29?1:0;
   const tilt=seed(p.seed*2.53+p.x*2.7+p.y*1.5);
   const variant=short?(tilt<.36?0:tilt<.69?1:2):tilt<.34?0:tilt<.57?1:tilt<.80?2:3;
   shape={width,height,flip,index,density,variant};
   forms.set(p,shape);
   return shape;
  }
  function reed(sc,c,p,art,width,height,sway,w,h,contact){
   const m=contexts.get(sc);
   if(!m?.field||p.planted||p.front||!p.style.heads||p.y<=2.77)return false;
   const shape=form(p),low=!!p.low,key=(+low*4+shape.variant)*3+shape.index;
   const tiles=m.tiles??=[];
   const brush=tiles[key]??=sheaf(m,art,low,shape.variant,shape.index);
   const dw=width*shape.width;
   // Lower only the wild fringe nearest the movable arch. The wind and
   // foreground contact pass must use exactly the same silhouette.
   const arch=m.gate;
   const foot=arch&&!low?(1-ramp(Math.abs(p.x-arch.x),.18,.46))*
    (1-ramp(Math.abs(p.y-arch.y-.064),.046,.17)):0;
   const dh=height*shape.height*(1-.225*foot);
   let opacity=p.opacity*p.style.opacity*shape.density,lit=0,shade=0;
   if(m.active&&!contact){
    const dx=p.x-m.gate.x,dy=p.y-m.gate.y;
    const edge=(1-ramp(Math.abs(dx),.35,.57))*(1-ramp(Math.abs(dy),.35,.55));
    const haze=(1-ramp(Math.abs(dx),.44,.63))*(1-ramp(-dy,.39,.505));
    opacity*=1-m.golden*haze*(1-ramp(dy,-.126,-.045));
    const sunset=m.golden*edge;
    lit=sunset*(1-ramp(dy,.21,.355));
    shade=m.golden*(1-ramp(Math.abs(dx),.36,.6))*ramp(dy,.166,.36)*(1-ramp(dy,.48,.61));
    sway+=.042*m.wind*sin(m.t*2.18-p.x*5.7-p.y*4.8)*edge;
   }
   c.save();c.globalAlpha*=opacity;
   c.transform(shape.flip,0,-sway,1,p.x*w,p.y*h);
   const miniature=sc.camera?.z<.46;
   const mix=miniature?0:Math.max(lit,shade);
   c.drawImage(miniature?brush.small:brush.tile,-dw*brush.x,-dh,dw*brush.w,dh*brush.h);
   if(mix>.025){
    c.globalAlpha*=mix;
    c.drawImage(eveningReed(brush,shade>lit),-dw*brush.x,-dh,dw*brush.w,dh*brush.h);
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
  function feather(layer,light=false){
   const w=layer.width,h=layer.height,c=layer.getContext('2d');
   c.save();c.resetTransform();c.globalCompositeOperation='destination-in';
   // A soft oval carries the close detail into the surrounding ink without four straight seams.
   c.translate(w/2,h/2);c.scale(w/2,h/2);
   if(!light)c.scale(1.34,1.32);
   const g=c.createRadialGradient(0,0,light?.31:.45,0,0,1);
   g.addColorStop(0,'#000');g.addColorStop(.28,'#000e');g.addColorStop(.63,'#0006');g.addColorStop(1,'#0000');
   c.fillStyle=g;c.fillRect(-1,-1,2,2);
   if(!light){
    // Retain pendulous leaves and corners without any abrupt field edge.
    c.resetTransform();
    for(const vertical of [false,true]){
     const fade=c.createLinearGradient(0,0,vertical?0:w,vertical?h:0);
     for(const [d,opacity] of [[0,0],[.06,.36],[.16,1],[.83,1],[.95,.24],[1,0]])
      fade.addColorStop(d,rgba('0,0,0',opacity));
     c.fillStyle=fade;c.fillRect(0,0,w,h);
    }
   }
   c.restore();return layer;
  }
  // The brush follows the bend of a twig. Ink pools at a node and thins towards
  // the tip of each leaf. The same strokes can be flattened into a cast shadow.
  function frond(c,x,y,span,lean,pigment,opacity,key,flatten=1){
   c.save();c.translate(x,y);c.scale(span/100,Math.abs(span)/100*flatten);c.rotate(lean);
   c.globalAlpha*=opacity;
   const bend=15+seed(key)*26,drop=8+seed(key+7)*18;
   const at=t=>2*(t-1)*bend*t+drop*t*t;
   c.fillStyle=pigment;
   c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(50,-bend,100,drop);
   c.quadraticCurveTo(52,3-bend,0,2.3);c.fill();
   for(let i=0;i<5;i++){
    const u=.14+i*.207,root=u*100+1.3,base=at(u),n=key+17*i;
    const len=21+seed(n+64)*32,tilt=.28+seed(n+18)*.58+.44*u;
    c.save();c.translate(root,base);c.rotate(tilt);
    for(let j=0;j<3;j++){
     const reach=len*(j===1?1.13:.55+.45*seed(n+j+29));
     const depth=.04+.17*seed(n+j+31),width=.047+.046*seed(n+42+j);
     c.save();c.rotate((j-1)*(.45+.55*seed(n+j+132)));c.scale(reach,reach);
     c.globalAlpha*=.59+.4*seed(n+5*j+54);
     c.beginPath();c.moveTo(0,0);
     c.bezierCurveTo(.29,-depth-width,.75,-.65*depth-width,1,.14);
     c.bezierCurveTo(.7,-.52*depth+width,.31,-depth+width,0,0);c.fill();
     if(flatten===1){
      c.globalAlpha*=.32;c.lineWidth=.014;c.strokeStyle='#d2d99e';
      c.beginPath();c.moveTo(.04,-depth*.08);c.quadraticCurveTo(.37,-depth,.78,-depth*.21);c.stroke();
     }
     c.restore();
    }
    c.restore();
   }
   c.restore();
  }
  // Cool pools under the real bamboo, open along the same bends used by the walking route.
  // Paint only shadows, fern undergrowth and loose leaves here. Live stems retain their own depth.
  function groveInk(canopy,fern,leaf,front){
   const {x0,x1,y0,y1}=Forest.World.BAMBOO_BAND;
   const w=710,h=960,trail=y=>(Forest.BambooGrove.trailX(y0+y/h*(y1-y0))-x0)*w/(x1-x0);
   const ink=cn(w,h),c=ink.getContext('2d');
   const shade=c.createLinearGradient(0,0,0,h);
   for(const [u,color] of [[0,'#678878'],[.24,'#2d625a'],[.50,'#193e3a'],[.69,'#214c43'],[1,'#acb48b']])shade.addColorStop(u,color);
   c.fillStyle=shade;c.fillRect(0,0,w,h);
   for(let i=0;i<79;i++){
    const x=seed(i+68)*w,y=seed(i+197)*h;
    wash(c,x,y,66+seed(i)*126,23+seed(i+71)*80,i%3?'#092f2c':'#a8b881',.56,-.63);
   }
   // The rim is deliberately broken. Smaller openings admit light on alternating banks.
   c.globalCompositeOperation='destination-out';
   for(let i=0;i<17;i++){
    const y=i*60,x=trail(y);
    const opening=.5+.5*Math.sin(i*1.59+2.4);
    wash(c,x+18*Math.sin(i*1.13),y,61+opening*70,102,'#ffffff',.63+.33*opening,.48);
    if(i%2)wash(c,x+(i%4===1?1:-1)*197,y,171,75,'#ffffff',.46,-.77);
   }
   // Sun reaches the eaves and rock clearings at different angles.
   const pools=[[252,105,115,.49],[435,21,129,.37],[761,-95,126,.49],[901,71,155,.23]];
   for(const [y,dx,r] of pools)wash(c,trail(y)+dx,y,r*1.6,r*.72,'#ffffff',.85,-.51);
   c.globalCompositeOperation='source-over';
   const air=cn(w/2,h/2);
   const mist=air.getContext('2d');
   mist.scale(.5,.5);
   mist.globalAlpha=.46;mist.drawImage(ink,0,0);mist.globalAlpha=1;
   // Separate lit and shaded stands on opposing banks. Broad brushwork subdues
   // the fine lattice of stems; a few larger boughs bring the near bank forward.
   for(const [x,y,rx,ry,color,alpha,angle] of [
    [77,98,222,102,'#d3dab0',.55,-.55],[148,325,255,91,'#bad2a7',.63,-.59],
    [18,500,201,303,'#052e2b',.85,.27],[567,413,254,185,'#072d25',.84,-.45],
    [693,194,171,229,'#19463a',.77,.49],[167,690,246,92,'#cad3a5',.57,-.64],
    [626,663,268,142,'#bbd1a9',.84,-.66],[643,810,168,170,'#174334',.76,-.41],
    [277,68,214,72,'#386358',.39,-.57],[276,522,232,91,'#22493e',.24,-.64]
   ]){
    wash(c,x,y,rx,ry,color,alpha*.86,angle);
    wash(mist,x,y,rx,ry,color,alpha,angle);
   }
   for(const [x,y,scale,angle,flip] of [[22,411,245,-.12,-1],[84,567,211,.12,1],
      [658,302,254,.14,1],[687,501,249,-.18,-1],[583,480,162,.18,-1],[34,834,178,.05,1]]){
    art(mist,front[0],x,y,scale,.82,angle,flip,1.54);
    art(mist,fern[0],x,y+scale*.75,scale*.74,.88,-angle,flip,.9);
   }
   mist.resetTransform();
   // Slanted bands of distant mist soften the far bank between clusters of leaves.
   for(const [x,y,r,alpha] of [[53,236,167,.36],[582,297,184,.47],[104,592,144,.28],[626,722,127,.33]]){
    wash(mist,x*.5,y*.5,r*.52,r*.18,'#f0e1ab',alpha,-.61);
    wash(mist,x*.5,y*.5+7,r*.66,r*.041,'#f6e5b1',alpha,-.65);
    wash(c,x,y,r,r*.55,'#d5c88f',alpha,-.62);
   }
   for(let i=0;i<13;i++){
    const y=i*80;
    wash(c,trail(y),y,46+seed(i+34)*56,105,'#fff1c6',.12+.25*seed(i+223),.44);
   }
   for(const [y,dx,r,alpha] of pools){
    const x=trail(y)+dx;
    wash(c,x,y,r*1.75,r*.56,'#fff0be',alpha,-.51);
    for(let i=0;i<23;i++){
     const d=seed(y+i)*2-1;
     wash(c,x+r*d,y-r*d*.5+r*(seed(y+i+35)-.5)*.7,15+seed(y+i+10)*41,3+seed(i+13)*8,'#ffefab',.29,-.42);
    }
   }
   for(let i=0;i<89;i++){
    const y=seed(i+713)*h,x=trail(y)+(i%2?1:-1)*(72+seed(i+32)*287);
    c.save();c.translate(x,y);c.transform(1,-.18,-.45,.48,0,0);
    art(c,canopy,0,0,72+104*seed(i+52),.26,-.18,1,1);c.restore();
    // Keep the walking corridor and both resting spots free of simulated ground plants.
    if(i%5===0||Math.abs(x-trail(y))<105||pools.some(([py,dx])=>Math.hypot(x-trail(py)-dx,y-py)<86))continue;
    const size=47+71*seed(i+211);
    wash(c,x,y,size*.53,size*.12,'#102e27',.46);
    art(c,fern[i%3],x,y-.2*size,size,.84,seed(i+35)*.6-.3,i%3?1:-1,.96);
   }
   for(let i=0;i<160;i++){
    const y=h*seed(i+84),x=trail(y)+(seed(i+521)-.5)*325;
    art(c,i%2?leaf.ochre:leaf.green,x,y,5+6*seed(i+98),.42,seed(i+219)*6,1,.6);
   }
   // Broad diagonal ambient openings leave the route in light and shadow
   // rather than a vertical gap. No moving objects are part of this paint.
   for(const [x,y,r] of [[346,132,157],[406,375,121],[328,628,176],[368,805,139]]){
    wash(c,x,y,r*1.43,r*.37,'#fff0b3',.61,-.52);
    wash(c,x+41,y-21,r*.61,12,'#fff9c5',.28,-.52);
    wash(mist,x/2,y/2,r*.59,r*.14,'#fff6ce',.38,-.52);
    for(let j=0;j<17;j++){
     const d=(seed(y+7*j)-.5)*r*1.7;
     wash(c,x+d,y-d*.57+29*(seed(x+j)-.5),8+21*seed(j+89),2+2*seed(j+33),'#fffbe2',.56,-.47);
    }
   }
   // Clumps of reflected light sit between bands of mist under the rock eaves.
   wash(c,366,212,150,89,'#e1dca5',.69,-.56);
   wash(mist,186,108,61,16,'#e8e4b7',.43,-.56);
   wash(c,338,575,151,77,'#bec594',.28,-.63);
   wash(c,486,536,98,52,'#304f3d',.49,-.61);
   // Alternating banks lean over the trail, leaving the bends open by the seats.
   for(const [y,side,size,angle] of [[95,-1,94,.24],[130,1,78,-.42],[182,-1,83,-.28],
    [518,1,89,.38],[602,-1,91,-.27],[676,1,78,-.18],[771,-1,86,.14],[856,1,111,.22]]){
    const x=trail(y)+side*(size+44);
    wash(c,x+side*19,y,size*2,size*1.14,'#113e35',.76,angle);
    wash(mist,x*.5,y*.5,size*.69,size*.58,'#073834',.62,angle);
    frond(c,x,y,-side*size,angle,'#234834',.36,y,.38);
    if(y<720){
     const anchor=x-side*43;
     frond(c,anchor,y,-side*size*.52,angle,'#1f4a34',.66,y);
     frond(c,anchor+side*7,y-6,-side*size*.49,angle-.3,'#36674a',.68,y+7);
     frond(mist,anchor*.5,y*.5,-side*size*.23,angle,'#123e31',.55,y);
    }
   }
   wash(c,335,600,126,86,'#416447',.44,-.63);
   // Let pale mist interrupt the dense culms on one bank while the opposite
   // bank sits in deeper ink. Keep the water basin and walking corridor clear.
   for(const [x,y,size] of [[182,293,168],[572,183,117],[503,567,127],[223,630,141]]){
    wash(mist,x*.5,y*.5,size*.74,size*.24,'#172f2f',.66,-.76);
    wash(mist,x*.5,y*.5+28,size*.63,size*.17,'#d6debe',.54,-.65);
    wash(mist,x*.5+10,y*.5+21,size*.55,size*.04,'#ece7b4',.25,-.68);
   }
   for(const [x,y,w] of [[131,770,183],[526,741,171],[485,838,101],[175,847,142]]){
    wash(c,x,y,w*.87,w*.35,'#294937',.67,-.42);
    art(c,fern[0],x,y-w*.18,w*.71,.87,-.03,x<355?1:-1,.69);
    art(c,fern[2],x+w*.32,y+w*.01,w*.43,.81,.24,-1,.7);
   }
   // Ease into the paper at the northern boundary and the forest entrance.
   for(const image of [ink,air]){
    const ctx=image.getContext('2d'),fade=ctx.createLinearGradient(0,0,0,image.height);
    for(const [u,a] of [[0,0],[.06,.67],[.17,1],[.62,1],[.78,.76],[.94,.16],[1,0]])fade.addColorStop(u,rgba('0,0,0',a));
    ctx.globalCompositeOperation='destination-in';ctx.fillStyle=fade;ctx.fillRect(0,0,image.width,image.height);
   }
   return {ink,air};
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
    wash(c,171,659,346,160,'#193f38',.47,.26);
    wash(c,68,57,221,214,'#123f38',.75);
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
    const g=c.createLinearGradient(0,0,0,753);g.addColorStop(0,'#000');g.addColorStop(.46,'#000b');g.addColorStop(.85,'#0000');
    c.globalCompositeOperation='destination-in';c.fillStyle=g;c.fillRect(0,0,393,709);c.globalCompositeOperation='source-over';
    wash(c,296,44,152,164,'#ffe8a0',.52);wash(c,208,168,178,153,'#ffebbc',.20);
    // Flecks of sunlight on the ground share the beam layer, so they vanish
    // during rain and night along with the shafts that cast them.
    for(const [x,y,r] of [[180,245,63],[168,331,56],[231,314,72],[151,395,40],[204,451,68]]){
     wash(c,x,y,r,15,'#ffe197',.25,-.31);
     for(let i=0;i<10;i++){
      const n=x+i*57,d=(seed(n)-.5)*r;
      wash(c,x+d,y-d*.34+(seed(n+8)-.5)*24,3+seed(n+19)*12,1+seed(n+23)*4,'#ffdc86',.45,-.18-seed(n+3)*.36);
     }
    }
   });
   const edges=layer(c=>{
    c.drawImage(veil,0,0,393,709);
    for(const [i,x,y,H,W,a,r,f] of [[0,-39,316,563,317,.93,.108,1],[3,85,336,407,300,1,-.045,1],[3,343,325,415,337,.93,.086,-1],[0,461,347,530,371,.92,-.09,-1]]){
     wash(c,x,y,W*.23,14,'#2c4635',.20);stroke(c,front[i],x,y,H,W,a,r,f)
    }
    wash(c,0,729,203,201,'#223d2e',.57);wash(c,376,715,176,201,'#1f3b31',.62);
    for(const [i,x,y,H,W,a,r,f] of [[0,77,643,197,211,.99,.21,1],[1,109,653,126,134,.98,-.04,-1],[0,311,652,149,188,.97,-.21,1],[1,323,630,197,180,.98,.16,1],[0,311,641,123,145,.98,-.34,1]]){
     stroke(c,fern[i],x,y,H,W,a,r,f);
    }
   });

   const c=floor.getContext('2d');c.drawImage(edges,0,0,393,709);
   wash(c,202,384,119,157,'#fff1b4',.45,-.38);
   // Mist wraps around the northern rock clearing, hiding the tops of the distant underpainting.
   wash(c,258,104,172,132,'#fff1c6',.53,-.48);
   // Layered eaves of dark leaves open onto the spring. The warm paper is
   // exposed in small pools rather than a continuous strip down the trail.
   wash(c,116,550,186,98,'#103c36',.93,.23);
   wash(c,57,143,119,212,'#0c4037',.82,-.39);
   wash(c,338,113,113,192,'#2a5339',.65,.32);
   wash(c,336,503,128,192,'#1c4937',.81,.49);
   wash(c,81,320,102,56,'#204933',.56,-.57);
   wash(c,191,455,180,31,'#687c4f',.39,-.33);
   wash(c,230,464,192,30,'#fff0b8',.66,-.35);
   for(const [x,y,w,a] of [[66,328,121,-.56],[327,519,-117,.41],[340,356,-94,.37],[52,477,94,-.78]]){
    frond(c,x,y,w,a,'#315b40',.21,y,.46);
    wash(c,x+w,y+w*a*.35,65,15,'#ffec9c',.34,-.31);
   }
   for(const [x,y,size,r,flip] of [[92,614,175,.24,1],[134,633,150,-.32,1],[290,617,157,-.48,-1]]){
    stroke(c,fern[0],x,y,size*.9,size,.93,r,flip);
   }
   for(const [x,y,w,a,color,opacity] of [
    [99,144,65,-.46,'#40664a',.71],[48,98,96,.47,'#113e31',.89],
    [58,74,93,.05,'#1b493a',.91],[350,68,-90,.51,'#385c38',.72],
    [341,101,-103,.15,'#284c39',.76],[349,127,-62,.56,'#335734',.72],
    [101,233,46,-.38,'#174838',.75],[67,534,80,-.18,'#1b4c37',.84],
    [354,511,-89,-.38,'#1e4c39',.89],[351,551,-107,.16,'#143e31',.88],
    [49,593,108,-.24,'#123932',.95]
   ])frond(c,x,y,w,a,color,opacity,x+y);
   // The feathered ground has no corresponding rigid edge where the shadow ends.
   // Seat contact travels with the movable furniture, not with the fixed washes.
   const contact=cn(192,76),k=contact.getContext('2d');
   wash(k,80,38,71,16,'#1c3529',.52,-.23);
   wash(k,96,37,58,8,'#292d20',.60);
   return {...groveInk(canopy,fern,leaf,front),contact,floor:feather(floor),light:feather(light,true)};
  }
  // One shared set, independent of camera zoom, weather, time of day and saved state.
  let cached;
  const palette={spring:.76,summer:.94,autumn:.47,winter:.22};
  const glades=[
   {x:1.628,y:-2.17,width:1.045,height:1.18,power:1},
   {x:1.32,y:-1.12,width:1.56,height:1.12,power:.82},
   {x:1.81,y:-2.96,width:1.69,height:.92,power:.88}
  ];
  function visible(view,g){
   return !view||!(view.x1<g.x-g.width*.51||view.x0>g.x+g.width*.51||
    view.y1<g.y-g.height*.51||view.y0>g.y+g.height*.51);
  }
  function active(sc,view){
   if(typeof document==='undefined')return false;
   const b=Forest.World.BAMBOO_BAND;
   return !view||view.y0<b.y1&&view.y1>b.y0&&view.x0<b.x1&&view.x1>b.x0;
  }
  function band(c,im,w,h){
   const b=Forest.World.BAMBOO_BAND;
   c.drawImage(im,b.x0*w,b.y0*h,(b.x1-b.x0)*w,(b.y1-b.y0)*h);
  }
  function strength(cal){
   const now=palette[cal?.id]??.75,prior=palette[cal?.prev]??now;
   return prior+(now-prior)*(cal?.blend??1);
  }
  function drawPatch(c,im,g,w,h,dx=0){
   c.drawImage(im,(g.x-g.width*.5+dx)*w,(g.y-g.height*.5)*h,g.width*w,g.height*h);
  }
  function ground(sc,c,w,h,s,cal,view){
   if(!active(sc,view))return;
   const layer=cached??=build(sc);
   if(!layer)return;
   c.save();c.globalAlpha*=strength(cal)*(sc.editing?.49:1);
   band(c,layer.ink,w,h);
   if(visible(view,glades[0]))drawPatch(c,layer.floor,glades[0],w,h);
   for(const site of Forest.BambooGrove.benchSites(s,sc.preview,sc.restorePreview)){
    if(view&&(site.y<view.y0-.03||site.y>view.y1+.13||site.x+site.width<view.x0||site.x-site.width>view.x1))continue;
    const r=site.width*w;
    c.drawImage(layer.contact,site.x*w-r*.8,site.y*h-r/3,r*1.6,r*76/120);
   }
   c.restore();
  }
  function over(sc,c,w,h,s,cal,view){
   if(!active(sc,view)||sc.editing||sc.shopPreview||sc.restorePreview||sc.facilityPreview)return;
   const layer=cached??=build(sc);
   if(!layer)return;
   c.save();c.globalAlpha*=.57*strength(cal);band(c,layer.air,w,h);c.restore();
   if(sc.camera?.overview||s.environment?.storm||s.weather.kind!=='sun')return;
   const t=((s.worldTick%1200)+1200)%1200;
   if(t>=600)return;
   // The morning shafts soften towards noon. Dusk and precipitation keep the game's lighting.
   const strengthAtTime=clip((t+37)/48)*clip((600-t)/98)*(1-.25*clip((t-154)/183));
   const sunlight=strengthAtTime*(.35+.65*strength(cal));
   const still=s.settings?.reducedMotion,time=still?0:sc.phase;
   for(const g of glades){
    if(!visible(view,g))continue;
    c.save();
    const alpha=sunlight*g.power;
    c.globalCompositeOperation='screen';
    c.globalAlpha*=alpha*(.92+.06*Math.sin(time*1.44));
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
