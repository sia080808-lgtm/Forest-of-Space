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
 // A deliberately slower wallpaper cadence is not a missed frame.
 if(elapsed>Math.max(.046,((scene.frameGap||0)+13)/1000))q.slow++;
 if(++q.count<36)return;
 if(q.slow>=12){scene.regionalLite=true;q.healthy=0;}
 else if(q.slow<=3){
  if(++q.healthy>=2)scene.regionalLite=false;
 }else q.healthy=0;
 q.count=q.slow=0;
}
// Build the existing static layers in small idle slices. If the camera reaches
// one early, finish that same iterator before exposing the canvas.
function advance(job,until){
 let part;
 do{part=job.next();}while(!part.done&&(!until||performance.now()<until));
 return part.done?part.value:null;
}
function warmMap(sc){
 if(typeof globalThis.requestIdleCallback!=='function')return;
 const jobs=[this.lake.warm,this.bamboo.warm,this.meadow.warm];
 const next=deadline=>{
  if(document.hidden||!sc.ready||sc.inspector)return;
  const budget=deadline.didTimeout?1:Math.min(2,deadline.timeRemaining()-.5);
  if(budget>0&&jobs[0](sc,sc.state(),performance.now()+budget))jobs.shift();
  if(jobs.length)globalThis.requestIdleCallback(next,{timeout:100});
 };
 globalThis.requestIdleCallback(next,{timeout:100});
}
return Object.freeze({
 sample,warmMap,
 meadow: (function(){
  // The trail and evening light belong to the ground. Only local contact
  // and nearby wild grass may respond to the position of the stone arch.
  const sin=Math.sin,cos=Math.cos,clamp=x=>Math.max(0,Math.min(1,x));
  const ease=x=>(x=clamp(x))*x*(3-2*x),ramp=(x,a,b)=>ease((x-a)/(b-a));
  const seed=n=>{const x=sin(n*197.795+77.23)*3752.757;return x-Math.floor(x)};
  const contexts=new WeakMap();
  const canvas=(w,h)=>{const v=document.createElement('canvas');v.width=w;v.height=h;return v;};
  function dot(c,x,y,rx,ry,color,alpha,rot=0){
   c.save();c.globalAlpha*=alpha;c.fillStyle=color;c.beginPath();c.ellipse(x,y,rx,ry,rot,0,Math.PI*2);c.fill();c.restore();
  }
  // Keep it on the ground so that custom trails, water, furnishings and friends stay above it.
  const fieldTop=2.49;
  let terrain,painting;
  function field(brush,until){
   if(!terrain){
    terrain=advance(painting??=landscape(brush),until);
    if(terrain)painting=null;
   }
   return terrain;
  }
  function warm(sc,s,until){
   const brush=sc.assets.windMeadowGrass;
   return !brush||!Forest.World.areaOpen(s,'meadow')||!!field(brush,until);
  }
  function* landscape(brush){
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
   for(const [v,col] of [[0,'#c8ca9900'],[.16,'#99ad8958'],[.31,'#a4af87a2'],[.59,'#d0bc8baa'],
     [.78,'#979369a5'],[1,'#514a38d2']])tint.addColorStop(v,col);
   c.fillStyle=tint;c.fillRect(0,0,width,height);
   for(const side of [-1,1]){
    const x=side<0?0:width;
    pool(x,Y(3.38),285,253,'#667557',.74);
    pool(x,Y(4.50),230,452,'#696442',.51);
    pool(x+side*7,Y(5.03),357,218,'#3c4536',.91);
    pool(x-side*185,Y(3.63),150,84,'#fff0ad',.57,-.32);
   }
   pool(edge(4.10),Y(4.10),323,238,'#86987c',.36);
   const ink=['#7d8251','#91815b','#616e5a','#e9d697','#fff4cc'];
   for(let i=1;i<=470;i++){
    if(i%32===0)yield;
    const x=width*seed(i),y=2.65+2.42*seed(i+121);
    const r=15+113*seed(i*.752),angle=-.1+.22*sin(y*11+x*.006);
    const col=ink[Math.floor(seed(i*8.6)*ink.length)];
    pool(x,Y(y),r,r*(.11+.31*seed(i*4.91)),col,.13+.37*seed(i*7.4),angle);
   }
   // Link the clumps into banks of straw. Keep the crossing and central dirt trail bare.
   for(let row=0;row<23;row++){
    yield;
    for(const side of [-1,1]){
     const n=row+side*59,y=2.99+.093*row+.06*seed(n+99);
     const d=127+169*seed(n),x=edge(y)+side*d;
     const v=ramp(y,2.9,3.45),radius=Math.min(d-36,70+98*seed(n+1));
     const angle=-.21+.14*sin(n*13);
     pool(x,Y(y),radius,21+seed(n*8)*17,'#425b4f',.64*v,angle);
     pool(x-6,Y(y)-16,radius*.93,10+14*seed(n),'#f9e8ba',.62*v,angle);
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
   pool(edge(4.18),Y(4.18),155,95,'#ffe2a6',.43,-.28);
   pool(edge(4.87),Y(5.18),540,191,'#483744',.83,-.09);
   // Break the banks into long overlapping runs. Each strip has a dark hollow
   // and a broken sunlit edge. Stop at the real trail, including on its bends.
   for(const side of [-1,1]){
    for(let j=0;j<22;j++){
    if(j%2===0)yield;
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
      if(px<-21||px>width+29)continue;
      const scale=.68+.32*sin(n*2.78+u*3);
      const size=25+(37+53*seed(id+.97))*scale;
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
   // 1.3.256: no bare central trail. The middle of the field carries the same straw banks as its sides.
   for(let i=0;i<34;i++){
    if(i%12===0)yield;
    const y=2.80+i*.071+.03*seed(i+.4),x=edge(y)+(seed(i*1.7)-.5)*150,a=ramp(y,2.75,3.25);
    const r=70+90*seed(i+.9),angle=-.2+.14*sin(i*2.3);
    pool(x,Y(y),r,20+12*seed(i*3.1),i%3?'#425b4f':'#654220',.52*a,angle);
    pool(x-8,Y(y)-17,r*.9,11+9*seed(i),'#f9e8ba',.50*a,angle);
   }
   // Wind-cut shoulders in the paper. Break each ridge into a few
   // drifts of straw, with clean ground left along the walkable bend.
   // Only pigment here: no static duplicate of the live seed heads.
   for(const side of [-1,1])for(let row=0;row<19;row++){
    if(row%2===0)yield;
    const n=side*59+row*4.7,y=3.06+row*.102+.043*seed(n+2);
    const len=36+65*seed(n+.3),bank=edge(y)+side*(54+21*seed(n+8));
    const tilt=.16*sin(n*2.7)-.16,scale=.40+.54*seed(n+.27);
    const moss=seed(n+9)<.52?'#495f54':'#715540';
    pool(bank+side*len*.3,Y(y),len*.82,9+8*seed(n+1),moss,.50*scale,tilt);
    pool(bank+side*len*.49,Y(y)-9,len*.68,6,'#fff3c4',.57*scale,tilt);
    for(let i=0;i<22;i++){
     const k=n*43+i,d=(seed(k)-.22)*len,px=bank+side*d;
     const py=Y(y)+side*d*tilt+8*sin(k*3)+2*seed(i+n);
     const stroke=3+15*seed(k+.48),tone=i%4?'#676345':'#feefbb';
     dot(c,px,py,stroke,.48+1.34*seed(k+.21),tone,.12+.27*scale,tilt-.08+.19*seed(k+4));
     if(i%4===0){
      c.beginPath();c.moveTo(px,py);
      c.quadraticCurveTo(px+stroke*.4,py-stroke*.8,px+stroke,py-stroke*.68);
      c.strokeStyle=i%8?'#fdf3cd':'#6d714c';c.lineWidth=.56+.63*seed(i*n);
      c.globalAlpha=.56*scale;c.stroke();c.globalAlpha=1;
     }
    }
   }
   // Dry brush speckles across the washes are fixed in world space, even on slow pans.
   for(let i=0;i<1900;i++){
    if(i%64===0)yield;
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
     const ink=a%7===0?'#b88044':a%3===0?'#ffe8af':'#fffef8';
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
   shade.addColorStop(0,['#fffff2de','#fff6d894','#e6e0c669'][index]);
   shade.addColorStop(low?.31:.40,['#ffe8aa3b','#fff5d055','#d2c59146'][index]);
   shade.addColorStop(.72,['#5d735366','#b8955366','#415e51a3'][index]);
   shade.addColorStop(1,['#263e3fcc','#4c5438b2','#203845cb'][index]);
   c.fillStyle=shade;c.fillRect(0,0,tile.width,tile.height);
   // Repeatedly minifying the largest brushes is expensive on software canvases.
   const small=canvas(132,Math.round(132*tile.height/tile.width));
   small.getContext('2d').drawImage(tile,0,0,small.width,small.height);
   return {tile,small,x:x/tw,w:tile.width/tw,h:tile.height/th};
  }
  // A warmer tip and a cooler root on the existing brush. Keep the same
  // silhouette and use the same stamp in the foreground contact pass.
  function reedStamp(brush,miniature,weight,side){
   const src=miniature?brush.small:brush.tile;
   if(!weight)return src;
   // The facing of a clump affects which side receives the warm rim. Reuse
   // at most two small variants per contour, independent of the clock.
   // Silver tips use a vertical wash. Both wind directions can share
   // that source, so a twilight tick only rewrites it once per brush.
   const slots=miniature?(brush.smallRims??=[]):(brush.rims??=[]),index=weight<0||side<0?0:1;
   let cache=slots[index];
   if(!cache){
    const image=canvas(src.width,src.height),ink=image.getContext('2d');
    const g=ink.createLinearGradient(src.width*(index?.23:.77),0,src.width*(index?.77:.23),src.height);
    for(const [y,color] of [[0,'#fffcdeff'],[.33,'#ffcf7f92'],[.63,'#af80502d'],[1,'#39394cad']])g.addColorStop(y,color);
    const silver=ink.createLinearGradient(0,0,0,src.height);
    for(const [y,color] of [[0,'#eaffffff'],[.28,'#bcdcfbdc'],[.50,'#8ba8bec4'],[.76,'#31476685'],[1,'#182d49a6']])silver.addColorStop(y,color);
    cache=slots[index]={image,ink,g,silver,weight:0};
   }
   if(cache.weight!==weight){
    const {ink}=cache;
    ink.globalAlpha=1;ink.globalCompositeOperation='source-over';
    ink.clearRect(0,0,src.width,src.height);ink.drawImage(src,0,0);
    ink.globalCompositeOperation='source-atop';ink.globalAlpha=Math.abs(weight);
    ink.fillStyle=weight<0?cache.silver:cache.g;
    ink.fillRect(0,0,src.width,src.height);
    cache.weight=weight;
   }
   return cache.image;
  }
  // Anchor each gap in the grass to its bend in the path. A single low
  // resolution brush casts a warm edge and a cooler strip of shade.
  let lightBrush;
  const gaps=[[3.22,.40,.69],[3.46,-.25,.59],[3.74,.29,.85],[3.91,-.37,.85],
    [4.37,.24,.86],[4.69,-.38,1.05],[4.86,.44,.66]];
  function gapsInReeds(c,w,h,sun,view){
   if(sun.direct<.01)return;
   if(!lightBrush){
    lightBrush=canvas(192,72);
    const ctx=lightBrush.getContext('2d');
    const dab=(x,y,rx,ry,col)=>{
     const g=ctx.createRadialGradient(0,0,0,0,0,1);
     g.addColorStop(0,col);g.addColorStop(1,col.slice(0,7)+'00');
     ctx.save();ctx.translate(x,y);ctx.scale(rx,ry);ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore();
    };
    dab(106,49,85,22,'#464454ae');dab(89,29,88,28,'#ffe398eb');
    for(let i=0;i<14;i++)dab(45+seed(i*33)*91,22+14*seed(i*8),5+12*seed(i+55),1.5+3*seed(i+7),'#fff5cc99');
   }
   const low=1-sun.elevation;
   for(const [y,d,r] of gaps){
    const x=Forest.MeadowPuddles.trailX(y)+d+sun.cast*r*.19;
    if(view&&(y+.5*r<view.y0||y-.5*r>view.y1||x+1.13*r<view.x0||x-1.13*r>view.x1))continue;
    c.save();c.globalAlpha*=sun.direct*(.24+.69*low);
    c.translate(x*w,y*h);c.rotate(.29*sun.cast+.13*sin(y*14));
    const a=r*w*(.62+.43*low);
    c.drawImage(lightBrush,-a,-a*.36,2*a,.72*a);c.restore();
   }
  }
  function ground(sc,c,w,h,s,cal,view,base,paper){
   let m=contexts.get(sc);
   if(m)m.field=false;
   if(typeof document==='undefined'||!sc.assets?.windMeadowGrassLow||!sc.assets.windMeadowGrass||!Forest.World.areaOpen(s,'meadow'))return base?.(c);
   const {x0,x1,y1}=Forest.World.MEADOW_BAND;
   if(view&&(view.y0>y1||view.y1<fieldTop||view.x1<x0||view.x0>x1))return base?.(c);
   if(!m){m={};contexts.set(sc,m);}
   const amount=id=>(cal.id===id?cal.blend??1:cal.prev===id?1-(cal.blend??1):0);
   // The sky already grades the ground from daylight to night. Adjusting
   // ground pigment for the same clock a second time both bleaches its
   // shadows and invalidates the native-resolution layer on every tick.
   // Round only season mixing, not the direction or intensity of the sun.
   const winter=Math.round(amount('winter')*128)/128;
   const spring=Math.round(amount('spring')*32)/32;
   const sun=Forest.Environment.solar(s);
   const weight=(1-.86*winter-.29*spring)*(.61+.39*sun.clear);
   m.field=true;
   // Use the smaller source only when both axes have a complete
   // device sample. Keep the same brush through quality transitions.
   m.screenScale=c===sc.ctx&&!sc.paused&&sc.camera?.scale&&sc.canvas?.width/sc.vw*sc.camera.scale;
   m.view=sc.canvas&&c===sc.ctx?view:null;
   m.gate=sc.streamPreview?.meadowRuinDraft??Forest.World.meadowRuin(s);
   m.sun=sun;m.cast=sun.cast;
   // Cool skylight picks up the pale heads after the last warm light.
   // Share the daylight masks, including when a friend parts a stand.
   const silver=.81*sun.clear*ramp(sun.night,.52,.98);
   m.tint=(sun.warmth*(.79+.19*amount('autumn'))-silver)*(1-winter);
   field(sc.assets.windMeadowGrass);
   const paint=ctx=>{
    base?.(ctx);ctx.save();ctx.globalAlpha*=weight*(Forest.World.layout?.52:1);
    ctx.drawImage(terrain,x0*w,fieldTop*h,(x1-x0)*w,(y1-fieldTop)*h);
    ctx.restore();
   };
   // Keep the sun out of the static cache key. On a clear day the terrain
   // is identical for hundreds of ticks. Moving light needs only a handful
   // of small stamps, even as the direction changes every second.
   if(base&&sc.soilPair&&view?.y0>2.77)sc.soilPair(c,paper||terrain,weight,paint,winter);
   else paint(c);
   m.gapWeight=weight;
  }
  // Camera and time of day only change the ink and the wind. The same blade
  // geometry is reused when the front of a clump is redrawn over a friend's feet.
  const forms=new WeakMap();
  function form(p){
   let shape=forms.get(p);
   if(shape)return shape;
   const path=Forest.MeadowPuddles.trailX(p.y);
   const nearPath=1;
   const short=p.low;
   // Sample the slow swells independently of each stem's random seed. A bank
   // catches light together, while its fringe breaks into single, sparser heads.
   const wave=sin(p.x*5.1+p.y*10.6)+.52*sin(p.x*12.8+p.y*21.2);
   const v=seed(p.seed*9.7+3.5);
   const size=short?.48+.56*nearPath:.69+.38*nearPath;
   const crest=ramp(wave,-1.28,.67);
   const width=size*(.80+.20*ramp(p.y,2.77,3.37))*(.78+.36*v)*(.81+.23*crest);
   const flip=nearPath<.28?(p.x<path?-1:1):seed(p.seed*1.3)<.22?-1:1;
   const height=Math.min(1.46,width*(1.02+.25*wave+.38*seed(p.seed-7)));
   const density=(short?.21+.79*nearPath:1)*(short?.50+.50*crest:.71+.29*crest);
   const bank=sin(p.x*4.8+p.y*7.4)+.53*sin(p.x*10+p.y*19)+.53*(seed(p.seed*4.37)-.5);
   const index=bank>.59||p.y>4.89?2:bank>-.29?1:0;
   const tilt=seed(p.seed*2.53+p.x*2.7+p.y*1.5);
   const variant=short?(tilt<.36?0:tilt<.69?1:2):tilt<.34?0:tilt<.57?1:tilt<.80?2:3;
   shape={width,height,flip,index,density,variant};
   forms.set(p,shape);
   return shape;
  }
  // A soft ground shadow for each stand, anchored to its real root. Project
  // a reduced silhouette into one field-sized wash. Wind, feet and moving
  // seed heads stay in the depth-sorted pass. No clock or camera atlas.
  function shade(sc,c,w,h,tufts,view,openings){
   const m=contexts.get(sc);
   if(!m?.field||m.sun.direct<.015||view?.y1<2.39||!tufts.length)return;
   const {x0,x1,y1}=Forest.World.MEADOW_BAND,top=2.36,bottom=y1+.17;
   const {cast,elevation,direct}=m.sun,dx=Math.round(cast*48),dy=Math.round((1-elevation)*38);
   const ratio=h/w,art=sc.assets.windMeadowGrass;
   const span=560/(x1-x0);
   const bank=m.bank??={image:canvas(560,Math.ceil((bottom-top)*span*ratio))};
   const {image}=bank;
   // The layout reference changes with the trail, furnishings and growth.
   const doors=openings.filter(poly=>poly.some(p=>p.y>top)).map(poly=>poly.map(p=>p.x+','+p.y).join('/')).join('|');
   if(bank.tufts!==tufts||bank.dx!==dx||bank.dy!==dy||bank.ratio!==ratio||bank.doors!==doors||bank.art!==art){
    if(bank.ratio!==ratio)image.height=Math.ceil((bottom-top)*span*ratio);
    const ink=image.getContext('2d'),sy=image.height/(bottom-top);
    if(!bank.mask||bank.art!==art){
     const mask=bank.mask=canvas(104,Math.ceil(104*art.height/art.width)),g=mask.getContext('2d');
     g.drawImage(art,0,0,mask.width,mask.height);
     // Unite the fragmented seed tips with the darker, denser foot.
     g.globalAlpha=.45;
     g.drawImage(art,mask.width*.09,mask.height*.25,mask.width*.81,mask.height*.75);
     g.globalAlpha=1;
     g.globalCompositeOperation='source-in';g.fillStyle='#3b4350';g.fillRect(0,0,mask.width,mask.height);
    }
    ink.setTransform(1,0,0,1,0,0);ink.clearRect(0,0,image.width,image.height);
    const foot=bank.foot??=canvas(72,28);
    if(!bank.hasFoot){
     const k=foot.getContext('2d');
     k.scale(36,14);
     const g=k.createRadialGradient(1,1,.05,1,1,1);
     g.addColorStop(0,'rgba(63,55,38,.89)');g.addColorStop(.57,'rgba(75,65,44,.46)');g.addColorStop(1,'rgba(75,65,44,0)');
     k.fillStyle=g;k.fillRect(0,0,2,2);bank.hasFoot=true;
    }
    for(const p of tufts){
     if((!p.verge&&(p.low||p.front||p.planted||!p.style.heads||p.y<=Forest.World.SOUTH_STREAM.end))||
        openings.some(poly=>Forest.Shelter.inPoly(p,poly)))continue;
     const shape=form(p),width=p.width*p.style.width*shape.width;
     const height=p.width*art.height/art.width*p.style.height*shape.height*archScale(p,m.gate);
     ink.globalAlpha=Math.min(1,p.opacity*p.style.opacity*shape.density*(p.verge?(p.low?.72:1.24):1));
     if(p.verge){
      const size=width*(p.low?.71:.86);
      ink.setTransform(span,0,0,sy/ratio,(p.x-x0)*span,(p.y-top)*sy);
      ink.drawImage(foot,-size,-size*.34,size*2,size*.75);
     }
     const stretch=p.verge?1.18:.83;
     ink.setTransform(span*shape.flip,0,-dx/48*stretch*span,-(.09+.23*dy/38)*sy/ratio,(p.x-x0)*span,(p.y-top)*sy);
     ink.drawImage(bank.mask,-width*.55,-height,width,height);
    }
    Object.assign(bank,{tufts,dx,dy,ratio,doors,art});
   }
   c.save();c.globalAlpha*=direct*(.13+.24*(1-elevation));
   c.drawImage(image,x0*w,top*h,(x1-x0)*w,(bottom-top)*h);c.restore();
  }
  function archScale(p,arch){
   const foot=arch?(1-ramp(Math.abs(p.x-arch.x),.18,.46))*
    (1-ramp(Math.abs(p.y-arch.y-.064),.046,.17)):0;
   return 1-.225*foot;
  }
  function reed(sc,c,p,art,width,height,sway,w,h,contact,root){
   const m=contexts.get(sc);
   if(!m?.field||p.planted||p.front||!p.style.heads||p.y<=2.77)return false;
   const shape=form(p),low=!!p.low,key=(+low*4+shape.variant)*3+shape.index;
   const tiles=m.tiles??=[];
   const brush=tiles[key]??=sheaf(m,art,low,shape.variant,shape.index);
   const dw=width*shape.width;
   // Lower only the wild fringe nearest the movable arch. The wind and
   // foreground contact pass must use exactly the same silhouette.
   const dh=height*shape.height*(low?1:archScale(p,m.gate));
   const x=-dw*brush.x,y=-dh,bw=dw*brush.w,bh=dh*brush.h;
   // Discard only a fully clipped sheaf. The front pass shares the same
   // sway and bearing, even when it is layered over a walking friend.
   const v=m.view;
   if(v&&!root){
    const l=p.x*w+(shape.flip>0?x:-x-bw),ty=p.y*h+y;
    const lean=Math.abs(sway)*Math.max(dh,bh-dh)+2;
    if(l+bw+lean<v.x0*w||l-lean>v.x1*w||ty+bh+2<v.y0*h||ty-2>v.y1*h)return true;
   }
   const miniature=sc.camera?.z<.46||m.screenScale>0&&bw*m.screenScale<=brush.small.width&&bh*m.screenScale<=brush.small.height;
   const opacity=p.opacity*p.style.opacity*shape.density;
   if(!root)c.save();
   c.globalAlpha*=opacity;
   if(root)sc.clusterFrame.plant(c,root,p.x*w,p.y*h,shape.flip,sway);
   else c.transform(shape.flip,0,-sway,1,p.x*w,p.y*h);
   // Offset the tint steps between contours so that a tick does not
   // rewrite every live brush at once. Contact uses the same contour.
   const tint=Math.sign(m.tint)*Math.floor(Math.abs(m.tint)*12+(brush.phase??=seed(key+38)))/12;
   c.drawImage(reedStamp(brush,miniature,tint,m.cast*shape.flip),x,y,bw,bh);
   globalThis.ForestSeasonalLight?.leafLight?.(sc,c,brush.tile,x,y,bw,bh,p.x*w,p.y*h,sway,shape.flip);
   if(!root)c.restore();
   return true;
  }
  function flight(sc,bird){
   // Preserve the visit, wing cycle, depth and feet of the actual bunting.
   if(!bird.flying||sc.editing)return bird;
   return {...bird,scale:bird.scale*(1+.16*ramp(bird.lift,31,78))};
  }
  function lightPatches(sc,c,w,h,view){
   const m=contexts.get(sc);if(!m?.field||m.sun.direct<=.01)return;
   c.save();c.globalAlpha*=m.gapWeight;gapsInReeds(c,w,h,m.sun,view);c.restore();
  }
  return {ground,reed,flight,shade,warm,gaps:lightPatches};
 })(),
 bamboo: (function(){
  // Atmospheric grove art is drawn in garden units under the live depth-sorted plants.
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
  function cn(w,h){const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;return canvas;}
  function tint(im){
   const out=cn(Math.ceil(im.width*.65),Math.ceil(im.height*.65)),c=out.getContext('2d');
   c.drawImage(im,0,0,out.width,out.height);c.globalCompositeOperation='source-atop';
   c.globalAlpha=.48;c.fillStyle='#0c413c';c.fillRect(0,0,out.width,out.height);return out;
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
      c.beginPath();c.moveTo(.04,-depth*.08);c.quadraticCurveTo(.37,-depth,.78,-depth*.123);c.stroke();
     }
     c.restore();
    }
    c.restore();
   }
   c.restore();
  }
  // Grove soil and understory.
  // Paint only shadows, fern undergrowth and loose leaves here. Live stems retain their own depth.
  function groveInk(fern,leaf){
   const {x0,x1,y0,y1}=Forest.World.BAMBOO_BAND;
   const w=710,h=960,trail=y=>(Forest.BambooGrove.trailX(y0+y/h*(y1-y0))-x0)*w/(x1-x0);
   const ink=cn(w,h),c=ink.getContext('2d');
   // Leaf litter and understory are materials, without baked lighting.
   c.fillStyle='#1e4d43';c.fillRect(0,0,w,h);
   // Neutral soil pigments. Subtle variations only in the ground material.
   for(let i=0;i<629;i++){
    const x=seed(i+68)*w,y=seed(i+197)*h;
    wash(c,x,y,15+seed(i)*81,9+seed(i+71)*45,i%2?'#0a312e':'#a3b779',.48,-.51);
   }

   const pools=[[252,105],[435,21],[761,-95],[901,71]];
   for(let i=0;i<89;i++){
    const y=seed(i+713)*h,x=trail(y)+(i%2?1:-1)*(72+seed(i+32)*287);

    // Keep both resting spots free of simulated ground plants.
    if(i%5===0||pools.some(([py,dx])=>Math.hypot(x-trail(py)-dx,y-py)<86))continue;
    const size=47+71*seed(i+211);
    wash(c,x,y,size*.53,size*.12,'#102e27',.46);
    art(c,fern[i%3],x,y-.2*size,size,.10,seed(i+35)*.6-.3,i%3?1:-1,.96);
   }
   for(let i=0;i<160;i++){
    const y=h*seed(i+84),x=trail(y)+(seed(i+521)-.5)*325;
    art(c,i%2?leaf.ochre:leaf.green,x,y,5+6*seed(i+98),.42,seed(i+219)*6,1,.6);
   }
   // Low broken shadows cross the soil at the bends. A few scattered
   // leaves give the eye a scale reference, also at the widest zoom.
   for(let j=0;j<22;j++){
    const y=70+38*j+seed(37*j)*24,side=j%2?1:-1;
    const x=trail(y)+side*(56+47*seed(j*31));
    for(let k=0;k<6;k++){
     const key=j*13+k,dx=seed(key+55)*64;
     const px=x-side*dx,py=y+(seed(key+103)-.5)*42;
     wash(c,px+1,py+1,5,1.5,'#4d4322',.22,0);
     art(c,k%2?leaf.ochre:leaf.dry,px,py,6+8*seed(key+82),.61,seed(key+53)*3,side,.68);
    }
   }
   for(const [x,y,w] of [[131,770,183],[526,741,171],[485,838,101],[175,847,142]]){
    wash(c,x,y,w*.87,w*.35,'#294937',.67,-.42);
    art(c,fern[0],x,y-w*.18,w*.71,.87,-.03,x<355?1:-1,.69);
    art(c,fern[2],x+w*.32,y+w*.01,w*.43,.81,.24,-1,.7);
   }
   // Feather the entrance into the open paper in unequal clusters. Keep
   // these low, unselectable ground marks off the path and bench pads.
   for(let i=0;i<24;i++){
    const t=seed(821+i),y=720+t*219;
    const dir=i%2?1:-1,x=trail(y)+dir*(91+202*seed(543+i));
    const scale=.48+.52*(1-t),r=(59+seed(445+i)*78)*scale;
    if(pools.some(([py,dx])=>Math.hypot(x-trail(py)-dx,y-py)<96))continue;
    wash(c,x,y,r,r*.48,'#516950',.55,-.26*dir);
    wash(c,x,y+1,r*.63,r*.11,'#324939',.64,.14*dir);
    art(c,fern[(i+1)%3],x,y-r*.14,r*.64,.83,dir*.21,-dir,.70);
    for(let j=0;j<5;j++){
     const k=i*7+j,px=x+r*(seed(391+k)-.5),py=y+seed(732+k)*r*.28;
     art(c,j%2?leaf.dry:leaf.ochre,px,py,5+seed(k)*6,.57,seed(k+200)*4,dir,.54);
    }
   }
   // Small, broken strokes of leaf litter keep the illuminated soil legible.
   for(let i=0;i<360;i++){
    const x=w*seed(i+951),y=h*seed(i+1270);
    for(let j=0;j<5;j++){
     const key=i*5+j,px=x+28*(seed(key+163)-.5),py=y+14*(seed(key+421)-.5);
     const r=2+5*seed(key+881),a=seed(531+key)*3.14;
     art(c,j%3?leaf.green:leaf.ochre,px,py,r,.16+.28*seed(key+50),a,j%2?1:-1,.67);
    }
   }
   // Ease into the paper at the northern boundary and the forest entrance.
   for(const image of [ink]){
    const ctx=image.getContext('2d'),fade=ctx.createLinearGradient(0,0,0,image.height);
    for(const [u,a] of [[0,0],[.06,.67],[.17,1],[.62,1],[.78,.85],[.91,.49],[.97,.14],[1,0]])fade.addColorStop(u,rgba('0,0,0',a));
    ctx.globalCompositeOperation='destination-in';ctx.fillStyle=fade;ctx.fillRect(0,0,image.width,image.height);
   }
   return {ink,lights:lightBrushes()};
  }
  // Screen-space-independent canopy projection. The wet ink underneath is neutral.
  // Model the broad shadow and penumbra on a small garden-space grid, then draw
  // the travelling, finer leaf gaps in the foreground. Never sample the screen.
  const stands=new WeakMap(),NX=213,NY=Math.round((globalThis.ForestRegionLayout?.depth??3)*96);
  const unit=x=>x<0?0:x>1?1:x;
  const fade=x=>{const t=unit(x);return t*t*(3-2*t)};
  // Store apertures in sprite space. A transparent pixel only qualifies
  // between leaf edges and under a crown. Blank atlas margins never emit.
  function apertures(alpha){
   const slots=[];
   const opaque=(x,y)=>alpha[4*(y*96+x)+3]>80;
   for(let y=4;y<70;y++){
    let left=-1;
    for(let x=0;x<96;x++){
     if(!opaque(x,y))continue;
     const span=x-left-1;
     if(left>=0&&span>=3&&span<=27){
      const m=(left+x)>>1;
      let roof=false;
      for(let v=y-1;v>=Math.max(0,y-13)&&!roof;v--)
       roof=opaque(m,v)||opaque(m-1,v)||opaque(m+1,v);
      if(roof&&alpha[4*(y*96+m)+3]<32){
       const score=(1-y/108)*(.3+.7*fade(span/9));
       slots.push({u:(m+.5)/96,v:(y+.5)/128,span:span/96,score});
      }
     }
     left=x;
    }
   }
   // Prefer broad, high gaps, but vary the choice between neighbouring stems.
   slots.sort((a,b)=>b.score-a.score);
   const chosen=[];
   for(const p of slots){
    if(chosen.every(q=>Math.abs(p.u-q.u)+Math.abs(p.v-q.v)>.083))chosen.push(p);
    if(chosen.length===12)break;
   }
   return chosen;
  }
  // Optical coverage comes only from the alpha of real bamboo. Pre-filter
  // once per sprite. The camera and absolute position have no influence.
  function leafDensity(alpha){
   const d=new Float32Array(96*128);
   for(let y=0;y<128;y++)for(let x=0;x<96;x++){
    let sum=0;
    for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++){
     if(x+i>=0&&x+i<96&&y+j>=0&&y+j<128)
      sum+=(3-Math.abs(i))*(3-Math.abs(j))*alpha[((y+j)*96+x+i)*4+3];
    }
    d[y*96+x]=sum/(81*255);
   }
   return d;
  }
  // Pad the simulation, then crop the image. A crown extending across a
  // map edge still filters light and the penumbra never fades at the rim.
  const PAD=44,SX=NX+2*PAD,SY=NY+2*PAD;
  function projectionGrid(){
   const plane=()=>new Float32Array(SX*SY);
   return {ink:plane(),tmp:plane(),local:plane(),broad:plane(),sky:new Float32Array(NX*NY)};
  }
  function scatter(input,tmp,out,r){
   const scale=1/(r*2+1);
   for(let off=0;off<input.length;off+=SX){
    let sum=0;
    for(let x=0;x<r;x++)sum+=input[off+x];
    for(let x=0;x<SX;x++){
     if(x+r<SX)sum+=input[off+x+r];
     if(x>r)sum-=input[off+x-r-1];
     tmp[off+x]=sum*scale;
    }
   }
   for(let x=0;x<SX;x++){
    let sum=0;
    for(let y=0;y<r;y++)sum+=tmp[x+y*SX];
    for(let y=0,j=x;y<SY;y++,j+=SX){
     if(y+r<SY)sum+=tmp[j+r*SX];
     if(y>r)sum-=tmp[j-(r+1)*SX];
     out[j]=sum>0?sum*scale:0;
    }
   }
  }
  // The diffuse sky closes slowly, and only on sides actually sheltered
  // by living crowns. Use ground distances, independent of the camera.
  function standDensity(projected){
   const {min,max,sqrt,atan2,PI}=Math;
   const crowns=[];
   for(const q of projected){
    q.crowd=0;
    if(q.shoot||q.dry)continue;
    q.radius=min(.235,.113+.19*q.w+.068*q.h);
    q.mass=fade(q.h/.30)*min(1,q.opacity/.94)*min(1,.88+.13*sqrt(q.mask.leafArea*q.w*q.h/.0055));
    crowns.push(q);
   }
   crowns.sort((a,b)=>a.x-b.x);
   // Share each neighbour between consecutive bearings. Additional
   // culms in the same direction cannot fill an opening opposite them.
   const sectors=new Float32Array(8*crowns.length);
   function add(i,angle,weight){
    const k=angle|0,f=angle-k;
    sectors[8*i+(k&7)]+=weight*(1-f);
    sectors[8*i+((k+1)&7)]+=weight*f;
    crowns[i].crowd+=weight;
   }
   for(let i=0;i<crowns.length;i++){
    const a=crowns[i];
    for(let j=i+1;j<crowns.length;j++){
     const b=crowns[j],x=b.x-a.x;
     if(x>=a.radius+.235)break;
     const y=b.y-a.y,r=a.radius+b.radius,d2=x*x+y*y;
     if(d2>=r*r)continue;
     const overlap=fade((1-sqrt(d2)/r)/.51),angle=4+atan2(y,x)*4/PI;
     add(i,angle,overlap*b.mass);
     add(j,angle+4,overlap*a.mass);
    }
   }
   for(let i=0;i<crowns.length;i++){
    const q=crowns[i];
    let closed=0;
    for(let j=0;j<8;j++)closed+=1-max(0,1-sectors[8*i+j]*.68)**2;
    // One central culm plus fifteen mature neighbours sets the scale.
    // Keep a soft fringe on the outside of the same stand.
    const enclosure=closed/8;
    const density=min(1,q.crowd/15)*(.46+.54*enclosure);
    const base=.10+.06*fade((q.mask.leafArea-.10)/.22);
    q.shade=base+(1-base)*density;
   }
   for(const q of projected){
    if(q.shoot||q.dry)q.shade=q.shoot?1:.12;
    q.detail=.46+.54*q.shade;
    // The projected leaves overlap again during compositing. Limit the
    // soft filter per culm so a small stand cannot blacken a clearing.
    q.filter=q.shade*(1-.24*fade((q.crowd-3)/10));
    q.dapple=q.dry?0:.58*fade((q.shade-.16)/.84);
   }
  }
  function castCrown(grid,q,band,dx,dy,foliage){
   const x0=(q.x-band.x0)*60+PAD-.5,y0=(q.y-band.y0*1.6)*60+PAD-.5;
   const {ceil,min,max}=Math;
   const source=q.mask.coverage,weight=q.opacity*foliage*(q.shoot?.32:q.filter);
   const width=q.w*60,height=q.h*dy*60;
   if(width<=0||height<=0)return;
   const a=max(0,ceil(y0)),b=min(SY,ceil(y0+height));
   const step=96*q.flip/width;
   for(let j=a;j<b;j++){
    const z=(j-y0)/height,mid=x0+z*q.h*(dx+q.sway)*60;
    const lo=max(0,ceil(mid-width*.5)),hi=min(SX,ceil(mid+width*.5));
    const v=min(126.999,max(0,(1-z)*128-.5)),row=v|0,f=v-row;
    for(let i=lo;i<hi;i++){
     const u=min(94.999,max(0,47.5+step*(i-mid))),col=u|0,k=96*row+col,t=u-col;
     const ink=(1-f)*((1-t)*source[k]+t*source[k+1])+f*((1-t)*source[k+96]+t*source[k+97]);
     grid.ink[j*SX+i]+=weight*ink;
    }
   }
  }
  function coverAt(data,x,y){
   if(x<0||x>=SX-1||y<0||y>=SY-1)return 0;
   const i=x|0,j=y|0,k=i+j*SX,a=x-i,b=y-j;
   return (1-b)*((1-a)*data[k]+a*data[k+1])+b*((1-a)*data[k+SX]+a*data[k+SX+1]);
  }
  // Filtered penumbra, in leaf coordinates. Different branches on each
  // actual sprite supply the boundaries, not a map texture or trail.
  function foliageGrain(src){
   const w=192,h=160,d=new Float32Array(w*h);

   const sum=new Float32Array(w*h),tmp=new Float32Array(w*h);
   for(let y=0;y<112;y++)for(let x=0;x<96;x++)sum[(y+31)*w+x+48]=src[y*96+x];
   for(let n=0;n<3;n++){
    for(let j=0;j<h;j++){
     let v=0;for(let i=0;i<10;i++)v+=sum[j*w+i];
     for(let i=0;i<w;i++){
      if(i+10<w)v+=sum[j*w+i+10];
      if(i>10)v-=sum[j*w+i-11];
      tmp[j*w+i]=v/21;
     }
    }
    for(let i=0;i<w;i++){
     let v=0;for(let j=0;j<12;j++)v+=tmp[j*w+i];
     for(let j=0;j<h;j++){
      if(j+12<h)v+=tmp[(j+12)*w+i];
      if(j>12)v-=tmp[(j-13)*w+i];
      sum[j*w+i]=v/25;
     }
    }
   }
   const lattice=Float32Array.from({length:65536},(_,i)=>seed(i+581)-.5);
   const floor=Math.floor;
   function noise(x,y){
    const i=floor(x),j=floor(y),u=fade(x-i),v=fade(y-j);
    const a=(j&255)<<8,b=((j+1)&255)<<8,l=i&255,r=(i+1)&255;
    return (1-v)*((1-u)*lattice[a+l]+u*lattice[a+r])+v*((1-u)*lattice[b+l]+u*lattice[b+r]);
   }
   for(let y=0,k=0;y<h;y++)for(let x=0;x<w;x++,k++){
    const u=x-.58*y+4*noise(x/12,y/10),v=y+.53*x+2*noise(y/6,x/7);
    const soft=noise(u/19,v/13),mid=noise(u/7,v/5),fine=noise(u/3,v/2);
    const light=fade(.49+soft*1.64+1.02*mid+1.36*fine+.81*noise(x/2,y/1.5));
    d[k]=fade(sum[k]*7.0)*(1-.995*light)*fade((h-y)/30);
   }
   return d;
  }
  // Project the small coverage tiles into a reusable transmission buffer.
  // Scan only occupied rows instead of drawing hundreds of transformed
  // transparent canvases. No canvas readback on a layout or time change.
  const DETAIL=2,RW=NX*DETAIL,RH=NY*DETAIL;
  function attenuate(dst,q,band,dx,dy){
   const grain=q.mask.grain,reach=dx+q.sway;
   const height=q.h*60*DETAIL,span=q.w*60*DETAIL*.91+height*.66;
   const cx=(q.x-band.x0)*60*DETAIL+reach*height*.76-.5;
   const cy=(q.y-band.y0*1.6)*60*DETAIL+dy*height*.76-.5;
   const gain=.89*q.opacity*q.dapple,step=96*q.flip/span;
   const {max,min,ceil}=Math;
   const a=max(0,ceil(cy-height*dy*1.89)),b=min(RH,ceil(cy+height*dy*1.27));
   const inv=160/(height*dy*3.16);
   for(let j=a;j<b;j++){
    const mid=cx+(j-cy)*.37*reach/dy;
    const v=min(158.999,max(0,(cy-j)*inv+160*1.27/3.16-.5)),row=v|0,f=v-row;
    const lo=max(0,ceil(mid-span*.85)),hi=min(RW,ceil(mid+span*.85));
    let u=95.5+(lo-mid)*step;
    for(let k=lo+j*RW,end=hi+j*RW;k<end;k++,u+=step){

     const col=u|0,i=row*192+col,t=u-col;
     const p=grain[i]+t*(grain[i+1]-grain[i]);
     const q0=grain[i+192]+t*(grain[i+193]-grain[i+192]);
     dst[k]*=1-gain*(p+f*(q0-p));
    }
   }
  }
  // Soft parallel strands. No cone apex, hard ends or landing decal.
  function lightArt(color,n){
   const a=cn(144,180),g=a.getContext('2d'),d=g.createImageData(144,180);
   for(let i=0;i<144;i++){
    const u=(i+.5)/144;
    let weight=0;
    for(let k=0;k<16;k++){
     const key=117*n+7*k,dist=(u-.12-.76*seed(key+12))/(k%3?.014+.022*seed(key+91):.12);
     weight+=Math.exp(-dist*dist)*(k%3?.17:.22)*(.27+seed(key+1));
    }
    for(let j=0;j<180;j++){
     const v=j/180,t=4*(144*j+i);
     const dust=.65+.2*Math.sin(9*v+n+u*4)+.15*Math.cos(16*v-u*9);
     const edge=fade(u*5)*fade((1-u)*5)*fade(v*3.9)*fade((1-v)*2.6);
     d.data[t]=color[0];d.data[t+1]=color[1];d.data[t+2]=color[2];
     d.data[t+3]=255*weight*dust*edge;
    }
   }
   g.putImageData(d,0,0);
   return a;
  }
  function lightBrushes(){
   const lights=[[255,249,191],[255,195,110],[177,223,255]].map(rgb=>[0,1,2,3,4].map(n=>lightArt(rgb,n)));
   // 낮빛과 노을빛을 섞어 담는 붓 다섯 장. 여기서 한 번만 만들고 mixedLight가 다시 쓴다.
   lights.push([0,1,2,3,4].map(()=>({canvas:cn(144,180),step:-1})));
   return lights;
  }
  // One small alpha sampler and a premultiplied ink silhouette per source.
  // Sample only the bundled sprites, never the display or a saved screenshot.
  const silhouettesByArt=new WeakMap();
  function silhouette(art){
   let tile=silhouettesByArt.get(art);
   if(tile)return tile;
   const height=Math.min(448,art.height),width=Math.max(1,Math.round(height*art.width/art.height));
   const ink=cn(width,height),g=ink.getContext('2d');
   g.drawImage(art,0,0,width,height);
   g.globalCompositeOperation='source-in';g.fillStyle='#092c32';g.fillRect(0,0,width,height);
   const probe=cn(96,128),p=probe.getContext('2d',{willReadFrequently:true});
   p.drawImage(ink,0,0,96,128);
   const alpha=p.getImageData(0,0,96,128).data;
   // Diffuse only the shadow edge. Keep the original alpha for the rays.
   const soft=cn(192,256),g2=soft.getContext('2d');
   g2.filter='blur(1.25px)';g2.drawImage(ink,0,0,192,256);g2.filter='none';
   g2.globalAlpha=.24;g2.drawImage(ink,0,0,192,256);
   const coverage=leafDensity(alpha);
   const leafArea=coverage.reduce((n,v)=>n+v,0)/coverage.length;
   tile={ink:soft,alpha,leafArea,grain:foliageGrain(coverage),coverage,slots:apertures(alpha)};silhouettesByArt.set(art,tile);
   return tile;
  }
  // In plan view use one width as the unit for both axes. A unit of
  // height casts (dx,dy) on the soil. Sway shears the stem above its root.
  function poseFrame(sc,frame,s){
   const wind=sc.bambooBreeze(s);
   const t=wind?.time??-1;
   if(frame.time===t&&frame.force===wind?.strength&&frame.bearing===wind?.bearing)return frame;
   frame.time=t;frame.force=wind?.strength;frame.bearing=wind?.bearing;
   for(const q of frame.projected)q.sway=q.lean+sc.bambooSway(wind,q.o,q.flex);
   for(const p of frame.patches){
    // Source and landing are a single ray through the same leaf opening.
    // Screen y includes the loss of height in addition to forward travel.
    p.start=p.sx+p.z*p.q.sway;
    p.x=p.start+p.z*frame.dx;
    let transmission=1;
    for(const {other:q,height} of p.near){
     const u=.5+q.flip*(p.x-q.x-height*(frame.dx+q.sway))/q.w;
     const v=1-height/q.h;
     if(u<-.14||u>1.14)continue;
     let blocked=0;
     const row=Math.min(127,Math.floor(v*128))*96;
     for(let k=-3;k<=3;k++){
      const a=(u+k*.063*p.width/q.w)*96-.5;
      if(a<0||a>=95)continue;
      const i=Math.floor(a),idx=4*(row+i)+3;
      blocked+=q.mask.alpha[idx]*(1-(a-i))+q.mask.alpha[idx+4]*(a-i);
     }
     transmission*=1-q.opacity*q.detail*blocked/(7*255);
    }
    p.light=p.incident*transmission;
   }
   return frame;
  }
  // Project onto a vertical sprite at y. Take only the part of the caster
  // above the receiving point, never its own silhouette or a tree behind it.
  function intersections(frame,x,y,width,height,id){
   const list=[];
   for(const q of frame.rows.get(Math.floor(y*10))??[]){
    if(id!=null&&q.o.id===id)continue;
    const z=(y-q.y)/frame.dy;
    if(z<=0||z>=q.h)continue;
    const centre=q.x+(frame.dx+q.sway)*z;
    if(Math.abs(centre-x)>(width+q.w)*.5+height*(.27+Math.abs(q.sway)))continue;
    list.push({q,z,centre});
   }
   return list;
  }
  function projectUpright(g,list,x,bend,flip,amount){
   for(const {q,z,centre} of list){
    g.save();
    g.globalAlpha=unit(amount*q.opacity*q.detail);
    g.transform(flip*q.flip,0,flip*(bend-q.sway),1,flip*(centre-x+(bend-q.sway)*z),z);
    g.drawImage(q.mask.ink,-q.w/2,-q.h,q.w,q.h);
    g.restore();
   }
  }
  function receiverFrame(sc,y){
   const f=stands.get(sc);
   if(!f||f.simple||f.direct<.015||sc.editing||sc.inspector||sc.farFrame?.to&&sc.farFrame.to===sc.farFrame.nul)return;
   const s=sc.state();
   if(f.s!==s||f.tick!==s.worldTick||f.rev!==s.layoutRevision||!Forest.World.areaOpen(s,'lower'))return;
   const band=Forest.World.BAMBOO_BAND;
   if(y>=band.y0&&y<=band.y1)return f;
  }
  // Reuse only the translucent ink cast onto a live culm, in its own
  // coordinates. The stem, its sway and interaction bounds stay live.
  // Never keep references to retired world states or old light frames.
  const receiverPools=new WeakMap();
  function shadowSlot(sc,id){
   let pool=receiverPools.get(sc);
   if(!pool)receiverPools.set(sc,pool=new Map());
   let slot=pool.get(id);
   if(slot)pool.delete(id);
   else if(pool.size>=96){
    const oldest=pool.keys().next().value;
    slot=pool.get(oldest);pool.delete(oldest);
    slot.epoch=null;
   }else slot={};
   pool.set(id,slot);
   return slot;
  }
  function receive(sc,c,art,o,bend,rect){
   const frame=receiverFrame(sc,o.y);
   if(!frame||(!o.width&&sc.camera.z<.46))return;
   const w=rect[2]/sc.w,h=rect[3]/sc.w;
   const live=sc.farLive&&!sc.paused&&sc.camera.z>=.84&&!o.width&&Number.isInteger(o.id);
   let slot,stamp;
   if(live){
    const v=frame.view,reach=w*.5+Math.abs(bend)*h;
    if(v&&(o.x+reach<v.x0||o.x-reach>v.x1||o.y<v.y0||o.y-h/1.6>v.y1))return;
    // Stagger the soft shadow refreshes in wind. A new light solution
    // (time, weather, editing, growth) invalidates every pose immediately.
    stamp=frame.force?Math.floor(sc.phase*8+(o.id%17)/17):0;
    slot=shadowSlot(sc,o.id);
    if(slot.epoch===frame.epoch&&slot.stamp===stamp&&slot.art===art&&
       slot.x===o.x&&slot.y===o.y&&slot.w===w&&slot.h===h){
     if(slot.W){
      if(sc.groveCrop)crop(c,slot.sheet,...rect,slot.W,slot.H);
      else c.drawImage(slot.sheet,0,0,slot.W,slot.H,...rect);
     }
     return;
    }
    Object.assign(slot,{epoch:frame.epoch,stamp,art,x:o.x,y:o.y,w,h,W:0});
   }
   const hits=intersections(frame,o.x,o.y*1.6,w,h,o.id);
   if(!hits.length)return;
   // At most 96 x 160² RGBA pixels (9.375 MiB), even after a long pan.
   const limit=slot?160:320;
   const sheet=slot?(slot.sheet??=cn(limit,limit)):(frame.receiver??=cn(limit,limit));
   const g=sheet.getContext('2d');
   const k=Math.min(limit/Math.max(w,h),sc.regionalLite?290:580);
   const W=Math.max(1,Math.round(w*k)),H=Math.max(1,Math.round(h*k));
   if(slot){slot.W=W;slot.H=H;}
   g.clearRect(0,0,W,H);
   g.save();g.translate(W*.5,H);g.scale(W/w,H/h);
   projectUpright(g,hits,o.x,bend,(o.f||o.flip)?-1:1,frame.direct*(frame.lunar?.31:.52));
   g.restore();
   g.save();g.globalCompositeOperation='destination-in';g.drawImage(art,0,0,W,H);g.restore();
   if(sc.groveCrop)crop(c,sheet,...rect,W,H);
   else c.drawImage(sheet,0,0,W,H,...rect);
  }
  // Shade the isolated, fully posed friend in world coordinates. Leave the
  // condition indicators, input hit map, and gestures outside the mask.
  function friendShade(sc,c,pos,size){
   const frame=receiverFrame(sc,pos.y);
   if(!frame)return;
   const hits=intersections(frame,pos.x,pos.y*1.6,size/sc.w,size/sc.w);
   if(!hits.length)return;
   const m=c.getTransform();
   return (g,bx,by)=>{
    g.save();g.setTransform(m.a,m.b,m.c,m.d,m.e-bx,m.f-by);
    g.translate(pos.x*sc.w,pos.y*sc.h);g.scale(sc.w,sc.w);
    g.globalCompositeOperation='source-atop';
    projectUpright(g,hits,pos.x,0,1,frame.direct*(frame.lunar?.32:.46));
    g.restore();
   };
  }
  function lightFrame(sc,s,cal,sun){
   const B=Forest.BambooGrove,band=Forest.World.BAMBOO_BAND,cache=stands.get(sc);
   const moving=sc.editing||sc.facilityPreview||sc.restorePreview||sc.shopPreview;
   // Photos and recordings always solve the full light field. A slow live
   // view retains density-dependent ambient shade without per-stem passes.
   const quiet=!!(sc.farLive&&sc.groveTiming?.quiet&&!sc.inspector&&!sc.recording);
   const simple=!!moving||quiet;
   if(!moving&&cache?.s===s&&!cache.moving&&cache.simple===simple&&cache.sun===sun&&
      cache.rev===s.layoutRevision&&cache.tick===s.worldTick)return simple?cache:poseFrame(sc,cache,s);
   const cycle=B.culmState(s),boxes=Forest.bambooFootprints(s,sc.preview,sc.facilityPreview,sc.restorePreview);
   const moon=sun.night>0?(globalThis.ForestEffects?.lakeLightProfile?.(s)?.moon??0)*sun.clear:0;
   const lunar=moon>0&&!sun.direct;
   const angle=lunar?(sun.t-600)/600*Math.PI:0;
   const cast=lunar?Math.cos(angle):sun.cast,alt=lunar?.72*Math.sin(angle):sun.elevation;
   const direct=lunar?moon:sun.direct;
   const warmth=unit(sun.warmth),foliage=.56+.44*strength(cal);
   const dx=(.38+1.03*(1-alt))*cast+.16*alt,dy=.43+.22*(1-alt);
   const direction=Math.atan2(dy+1,dx);
   const projected=[];
   function add(stem,id,young=false){
    const {o,lean,bank}=young?{o:stem,lean:0,bank:0}:sc.bambooPose(stem,cycle);
    if(boxes.some(b=>Forest.World.inside(s,o,b)))return;
    const dry=cycle.dry.has(id);
    const art=sc.assets['bambooArt_'+(dry?'bamboo-single-dry.webp':o.a)]||sc.assets['bambooArt_'+o.a];
    if(!art?.width)return;
    const mask=silhouette(art),opacity=unit((o.o??1)*(1-.39*Math.max(0,-bank))*(dry?.72:1));
    projected.push({o,id,dry:dry||o.a==='bamboo-dry.webp',x:o.x,y:o.y*1.6,w:o.w,h:o.h*1.6,flip:o.f?-1:1,lean,
     flex:young?1.12:dry?.68:1,mask,opacity});
   }
   for(const o of B.stems(s)){
    if(!o.a.startsWith('bamboo-')||cycle.gone.has(o.id)||cycle.fallen.has(o.id))continue;
    if(o.replantShoot!==undefined){
     // The regrowth renderer substitutes a small, stationary shoot.
     // Its local contact shadow must never close a mature crown opening.
     const bud=globalThis.ForestBambooPlacement?.shoots?.[0];
     const art=bud&&sc.assets['bambooArt_'+bud.a];
     if(art?.width&&!boxes.some(b=>Forest.World.inside(s,o,b))){
      const k=.64+.48*o.replantShoot;
      projected.push({o,x:o.x,y:o.y*1.6,w:bud.w*k,h:bud.h*k*1.6*bud.py,flip:1,lean:0,
       flex:0,mask:silhouette(art),opacity:.75,shoot:true});
     }
     continue;
    }
    add(o,o.id);
   }
   const young=sc.assets['bambooArt_bamboo-young.webp'];
   if(young?.width)for(const [i,o] of cycle.young.entries()){
    const h=.34*o.size;
    add({...o,a:'bamboo-young.webp',w:h*1.6*young.width/young.height,h,growthScale:o.size},5000+i,true);
   }
   standDensity(projected);
   const paper=cache?.paper??cn(NX,NY),ctx=paper.getContext('2d');
   const pixels=cache?.pixels??ctx.createImageData(NX,NY),rgba=pixels.data;
   const grid=cache?.grid??projectionGrid(),depth=grid.sky;
   grid.ink.fill(0);
   const wind=sc.bambooBreeze(s);
   for(const q of projected){
    q.sway=q.lean+sc.bambooSway(wind,q.o,q.flex);
    castCrown(grid,q,band,dx,dy,foliage);
   }
   // Local cover resolves leaf gaps. Broad cover models diffuse skylight.
   // All scales are derived from this projection, including the clearings.
   scatter(grid.ink,grid.tmp,grid.local,2);
   scatter(grid.local,grid.tmp,grid.broad,21);
   scatter(grid.broad,grid.tmp,grid.broad,17);
   const exposure=cache?.exposure??ctx.createImageData(NX,NY),light=exposure.data;
   const exp=Math.exp;
   // The world already grades the open ground. Let silver pool only at
   // partially covered edges where the canopy breaks up the moonlight.
   const gold=lunar?231:255,green=lunar?228:241-52*warmth,blue=lunar?218:159-74*warmth;
   let sum=0;
   for(let j=0,i=0;j<NY;j++){
    // Fade both projected washes into the existing entrance terrain.
    // Keep coverage intact for canopy gaps and lighting on living objects.
    const fringe=fade((NY-1-j)/(NY*(Forest.World.layout?.158:.095)));
    for(let k=PAD+(j+PAD)*SX,end=k+NX;k<end;k++,i++){
     const broad=grid.broad[k],local=grid.local[k],ink=grid.ink[k];
     const d=.38*ink+1.32*local+8.3*broad;
     const tr=exp(-d);
     depth[i]=d;sum+=tr;
     // The sun reaches unoccluded ground uniformly. Leaf gaps in partial
     // shade contribute scattered light and soft, irregular penumbrae.
     const spot=direct*(lunar?.042*(1-tr):.065+.025*warmth)*tr;
     const under=(.37+.13*direct)*(1-tr)*(1-spot);
     const p=i*4,opacity=spot+under,inv=1/(opacity+.00001);
     light[p]=lunar?229:255;light[p+1]=lunar?235:249-38*warmth;light[p+2]=lunar?220:172-59*warmth;
     light[p+3]=255*fringe*direct*exp(-.79*ink-.42*local-1.39*broad)*(lunar?.28*(1-tr):.535);
     rgba[p]=(under*(lunar?38:10)+spot*gold)*inv;
     rgba[p+1]=(under*(lunar?42:52)+spot*green)*inv;
     rgba[p+2]=(under*(lunar?36:43)+spot*blue)*inv;
     rgba[p+3]=255*fringe*opacity;
    }
   }
   // The light details travel with the crown. Multiply by the combined
   // transmitted light so a second canopy cannot brighten a blocked gap.
   const specks=cache?.specks??cn(RW,RH);
   if(direct>.002&&!simple){
    const g=specks.getContext('2d');
    const mask=grid.mask??=g.createImageData(RW,RH),dst=grid.detail??=new Float32Array(RW*RH);
    dst.fill(1);
    for(const q of projected)if(!q.shoot&&q.dapple>.004)attenuate(dst,q,band,dx,dy);
    for(let i=0;i<dst.length;i++)mask.data[4*i+3]=255*dst[i];
    g.putImageData(mask,0,0);
    ctx.putImageData(exposure,0,0);
    g.globalCompositeOperation='source-in';g.drawImage(paper,0,0,RW,RH);g.globalCompositeOperation='source-over';
   }
   ctx.putImageData(pixels,0,0);
   const patches=[];
   // Bin projected heights along the direction of travel. A ray can
   // only cross silhouettes whose ground projections reach this row.
   const rows=new Map();
   if(direct>.002&&!simple)for(const q of projected){
    const end=Math.floor((q.y+dy*q.h)*10);
    for(let row=Math.floor(q.y*10);row<=end;row++){
     let list=rows.get(row);
     if(!list)rows.set(row,list=[]);
     list.push(q);
    }
   }
   if(rows.size)for(const q of projected){
    if(q.shoot||q.dry||!q.mask.slots.length)continue;
    const gaps=q.mask.slots;
    for(let i=0;i<Math.min(3,gaps.length);i++){
     const gap=gaps[i],j=q.id*13+i;
     const z=q.h*(1-gap.v),sx=q.x+q.flip*q.w*(gap.u-.5);
     const x=sx+z*(dx+q.lean),y=q.y+z*dy;
     const gx=(x+z*(q.sway-q.lean)-band.x0)*60+PAD-.5,gy=(y-band.y0*1.6)*60+PAD-.5;
     const broad=coverAt(grid.broad,gx,gy),local=coverAt(grid.local,gx,gy);
     const incident=direct*q.detail*fade(z*3.2)*gap.score*(.083+.917*fade(9*broad))*exp(-3.7*broad-2.8*local);
     if(incident<.019)continue;
     const width=Math.min(q.w*(.36+1.5*gap.span),z*.67,.35);
     const near=[];
     for(const other of rows.get(Math.floor(y*10))){
      if(other===q)continue;
      const height=(y-other.y)/dy;
      if(height<=0||height>=other.h)continue;
      const u=x-other.x-height*(dx+other.lean);
      if(Math.abs(u)<other.w*.5+.24*(z+height)+.1)near.push({other,height});
     }
     patches.push({q,j,z,sx,top:q.y-z,y:y/1.6,near,incident,width,gap});
    }
   }
   const frame={s,sun,moving,simple,dx,dy,epoch:{},receiver:cache?.receiver,rev:s.layoutRevision,tick:s.worldTick,depth,pixels,paper,grid,specks,exposure,patches,projected,rows,moon,
    warmth,lunar,direction,alt,direct,transmission:sum/(NX*NY)};
   stands.set(sc,frame);
   return simple?frame:poseFrame(sc,frame,s);
  }
  // Only soft, moving ink goes through these targets. Never downsample
  // the landscape, stems, text, picking or the photo/recording canvas.
  function liveInk(sc,c){
   return sc.farLive&&!sc.farFrame&&!sc.clusterFrame&&!sc.inspector&&!sc.recording&&
    !sc.paused&&sc.camera?.z>=.54&&c===sc.ctx&&c.canvas===sc.canvas&&
    !!c.canvas?.width&&!!c.canvas.height&&typeof c.getTransform==='function';
  }
  function groundDetail(sc,c,w,h,frame,view){
   if(frame.direct<.005||frame.simple||sc.farFrame?.to&&sc.farFrame.to===sc.farFrame.nul)return;
   const b=Forest.World.BAMBOO_BAND;
   c.save();c.beginPath();c.rect(b.x0*w,b.y0*h,(b.x1-b.x0)*w,(b.y1-b.y0+(Forest.World.layout?.28:0))*h);c.clip();
   const target=c,base=c.globalAlpha;
   // Soft silhouettes overlap many times. Combine them once per frame
   // before crossing the sharp litter layer, retaining each stem's sway.
   const m=liveInk(sc,c)&&c.getTransform();
   if(m&&!m.b&&!m.c&&frame.projected.length>=6){
    const W=c.canvas.width,H=c.canvas.height;
    const k=Math.min(.4,512/Math.max(W,H));
    const sw=Math.ceil(W*k),sh=Math.ceil(H*k);
    const paper=sc.groveShade??=cn(sw,sh);
    if(paper.width!==sw||paper.height!==sh){paper.width=sw;paper.height=sh;}
    c=paper.getContext('2d');
    c.save();c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,sw,sh);
    c.setTransform(m.a*sw/W,0,0,m.d*sh/H,m.e*sw/W,m.f*sh/H);
   }
   for(const q of frame.projected){
    const reach=frame.dx+q.sway,dy=frame.dy;
    const tip=q.x+reach*q.h;
    if(view&&(Math.max(q.x,tip)+q.w/2<view.x0||Math.min(q.x,tip)-q.w/2>view.x1||
      q.y+dy*q.h<view.y0*1.6||q.y>view.y1*1.6))continue;
    c.save();
    c.globalAlpha=base*q.opacity*q.detail*frame.direct*(frame.lunar?.27:.36)*(Forest.World.layout?.28+.72*fade((b.y1-q.o.y)/.26):1);
    c.transform(q.flip,0,-reach,-dy,q.x*w,q.y*w);
    if(sc.groveCrop)crop(c,q.mask.ink,-q.w*w/2,-q.h*w,q.w*w,q.h*w);
    else c.drawImage(q.mask.ink,-q.w*w/2,-q.h*w,q.w*w,q.h*w);
    c.restore();
   }
   if(c!==target){
    c.restore();
    target.globalAlpha=1;target.setTransform(1,0,0,1,0,0);
    target.drawImage(c.canvas,0,0,target.canvas.width,target.canvas.height);
   }
   target.restore();
  }
  function build(sc){
   const G=sc.assets,D=G['bambooArt_bamboo-dense.webp'];
   if(!G.bambooUnderstory?.width||!D?.width)return null;
   const fern=[0,3,4].map(n=>{
    const f=cn(320,320);
    f.getContext('2d').drawImage(G.bambooUnderstory,n%3*320,Math.floor(n/3)*320,320,320,0,0,320,320);
    return tint(f);
   });
   const leaf=sc.bambooLeafArt();
   return groveInk(fern,leaf);
  }
  function benchShadow(){
   const contact=cn(192,76),k=contact.getContext('2d');
   wash(k,80,38,71,16,'#1c3529',.52,-.23);
   wash(k,96,37,58,8,'#292d20',.60);
   return contact;
  }
  // Keep the foot in place while the eaves project away from the sun.
  // Mirroring a bench changes its silhouette but never changes the sun's side.
  const silhouettes=new WeakMap();
  function roofShadow(im){
   let tile=silhouettes.get(im);
   if(tile)return tile;
   tile=cn(128,88);
   const k=tile.getContext('2d');
   // Feather the projecting roof on all sides, including the atlas edges.
   k.filter='blur(4px)';k.drawImage(im,5,4,118,80);k.filter='none';
   const fade=k.createLinearGradient(0,0,0,88);
   fade.addColorStop(0,'#2c443300');fade.addColorStop(.52,'#2c4433dd');fade.addColorStop(1,'#25392e00');
   k.globalCompositeOperation='source-in';k.fillStyle=fade;k.fillRect(0,0,128,88);
   silhouettes.set(im,tile);
   return tile;
  }
  // One shared set, independent of camera zoom, weather, time of day and saved state.
  let cached,contact;
  const palette={spring:.76,summer:.94,autumn:.47,winter:.22};
  function active(sc,view){
   if(typeof document==='undefined')return false;
   const b=Forest.World.BAMBOO_BAND;
   return !view||view.y0<b.y1&&view.y1>b.y0&&view.x0<b.x1&&view.x1>b.x0;
  }
  // Sample only the part of the full-width washes visible at this zoom.
  // Whole source pixels plus a border preserve bilinear filtering at the edges.
  function washInView(c,im,w,h,view,x,y,width,height){
   if(!view||!im.width||!im.height)return c.drawImage(im,x*w,y*h,width*w,height*h);
   const sx=width/im.width,sy=height/im.height;
   const left=Math.max(0,Math.floor((view.x0-x)/sx)-2),right=Math.min(im.width,Math.ceil((view.x1-x)/sx)+2);
   const top=Math.max(0,Math.floor((view.y0-y)/sy)-2),bottom=Math.min(im.height,Math.ceil((view.y1-y)/sy)+2);
   if(right<=left||bottom<=top)return;
   if(!left&&!top&&right===im.width&&bottom===im.height)return c.drawImage(im,x*w,y*h,width*w,height*h);
   c.drawImage(im,left,top,right-left,bottom-top,(x+left*sx)*w,(y+top*sy)*h,
    (right-left)*sx*w,(bottom-top)*sy*h);
  }
  function band(c,im,w,h,view){
   const b=Forest.World.BAMBOO_BAND;
   washInView(c,im,w,h,view,b.x0,b.y0,b.x1-b.x0,b.y1-b.y0);
  }
  function strength(cal){
   const now=palette[cal?.id]??.75,prior=palette[cal?.prev]??now;
   return prior+(now-prior)*(cal?.blend??1);
  }
  function ground(sc,c,w,h,s,cal,view,base){
   if(typeof document==='undefined')return base?.(c);
   const layer=active(sc,view)?(cached??=build(sc)):null;
   const sun=Forest.Environment.solar(s),weight=strength(cal)*(sc.editing?.49:1);
   // The floor reaches past the last canopy. Keep its night opacity
   // identical when a close camera can no longer see a crown.
   const soil=ctx=>{
    if(!base)return;
    ctx.save();ctx.globalAlpha*=1-.69*sun.night;base(ctx);ctx.restore();
   };
   if(layer){
    const floor=sc.assets['bambooFloor_'+cal?.id]||sc.assets.bambooFloor;
    const frame=lightFrame(sc,s,cal,sun);
    frame.view=view;
    const paint=ctx=>{
     soil(ctx);
     ctx.save();ctx.globalAlpha*=weight*(1-.74*sun.night);band(ctx,layer.ink,w,h,sc.farFrame?null:view);ctx.restore();
     ctx.save();ctx.globalAlpha*=.54+.46*weight;
     band(ctx,frame.paper,w,h,sc.farFrame?null:view);ctx.restore();
     // This mask is computed once per light frame. Swaying silhouettes
     // remain outside this pass, on top of the filtered light.
     if(frame.direct>=.005&&!frame.simple&&!(sc.farFrame?.to&&sc.farFrame.to===sc.farFrame.nul))
      band(ctx,frame.specks,w,h,sc.farFrame?null:view);
    };
    if(floor&&base&&sc.soilPair&&view?.y1<-.24)sc.soilPair(c,floor,weight,paint,frame.epoch,'ground');
    else paint(c);
    groundDetail(sc,c,w,h,frame,view);
   }else soil(c);
   c.save();c.globalAlpha*=weight;
   // Seats can be placed outside the grove. Cull against the projected
   // shadow itself, never against the original biome or the camera centre.
   for(const site of Forest.BambooGrove.benchSites(s,sc.preview,sc.restorePreview)){
    const r=site.width*w,x=site.x*w-r*.8,y=site.y*h-r/3,dh=r*76/120;
    const rh=site.height*h,dx=.88*sun.cast*rh,dy=(.46-.26*sun.elevation)*rh;
    if(view&&(y+dh+dy<view.y0*h||y>view.y1*h||
     x+r*1.6+Math.max(0,dx)<view.x0*w||x+Math.min(0,dx)>view.x1*w))continue;
    const roof=sc.assets[site.id];
    if(sun.direct>.004&&roof?.width){
     c.save();c.globalAlpha*=.27*sun.direct;
     const eaves=site.id===Forest.BambooGrove.EAVES;
     const slope=eaves?.17:.055,base=eaves?.895:.926;
     c.transform((site.flip?-1:1)+dx*slope/r,(rh+dy)*slope/r,-dx/rh,-dy/rh,site.x*w,site.y*h+(base-1)*rh);
     c.drawImage(roofShadow(roof),-r*.5,-rh,r,rh);
     c.restore();
    }
    c.save();c.globalAlpha*=.52;
    c.drawImage(contact??=benchShadow(),x,y-rh*.052,r*1.6,dh);
    c.restore();
   }
   c.restore();
  }
  // Adapted from claude/bamboo-perf. Keep the same rays even on slow frames.
  // 낮빛·노을빛 붓을 따로 두 번 칠하던 것을, 미리 섞은 붓 하나로 한 번만 칠한다.
  // The masks are identical. Tint the existing alpha once, without
  // multiplying translucent edges by the mask a second time.
  function mixedLight(lights,n,warmth){
   if(warmth<.01)return lights[0][n];
   if(warmth>.99)return lights[1][n];
   const mix=lights[3][n],step=Math.round(warmth*255);
   if(mix.step!==step){
    const g=mix.canvas.getContext('2d'),t=step/255;
    g.globalCompositeOperation='copy';
    g.drawImage(lights[0][n],0,0);
    g.globalCompositeOperation='source-in';
    g.fillStyle='rgb(255,'+Math.round(249-54*t)+','+Math.round(191-81*t)+')';
    g.fillRect(0,0,mix.canvas.width,mix.canvas.height);
    mix.step=step;
   }
   return mix.canvas;
  }
  // Draw at the canopy's depth. Foreground leaves, roofs and
  // characters cover the beam through the normal world drawing order.
  function shafts(sc,c,w,h,s,view,layers){
   const frame=stands.get(sc);
   if(!frame||frame.s!==s||frame.simple||frame.direct<.004||frame.tick!==s.worldTick||
      frame.rev!==s.layoutRevision||!cached)return;
   const b=Forest.World.BAMBOO_BAND;
   const motion=!s.settings?.reducedMotion&&!sc.camera?.overview;
   const phase=motion?sc.phase:0;
   const groups=view&&liveInk(sc,c)?new Map():null;
   for(const p of frame.patches){
    const {start,top,x,y,width,j}=p;
    const left=Math.min(start,x)-width/2,right=Math.max(start,x)+width/2;
    if(p.light<.019||view&&(left>view.x1||right<view.x0||top/1.6>view.y1||y<view.y0))continue;
    if(right<b.x0||left>b.x1||top/1.6>b.y1||y<b.y0)continue;
    // Restrict the texture to the visible part of a long diagonal ray.
    // Leave a filtering border and keep its original projection and phase.
    let u0=0,u1=1,v0=0,v1=1;
    if(view&&!sc.farFrame&&y>top/1.6&&width>0){
     const height=y-top/1.6;
     v0=unit((view.y0-top/1.6)/height-.02);
     v1=unit((view.y1-top/1.6)/height+.02);
     const x0=start+(x-start)*v0,x1=start+(x-start)*v1;
     u0=unit(.48+(view.x0-Math.max(x0,x1))/width);
     u1=unit(.52+(view.x1-Math.min(x0,x1))/width);
    }
    if(u1<=u0||v1<=v0)continue;
    const span=p.z*(1+frame.dy)*w;
    const glow=p.light*(.96+.04*Math.sin(phase*1.1+seed(j)*32));
    const beam={at:p.q.o.y-.00001,still:true,box:[left,top/1.6,right,y],paintMeadow:(ink=c)=>{
     const c=ink;
     c.save();
     if((!view||sc.farFrame||view.x0<b.x0||view.x1>b.x1||view.y0<b.y0||view.y1>b.y1)&&
       (left<b.x0||right>b.x1||top/1.6<b.y0||y>b.y1)){c.beginPath();c.rect(b.x0*w,b.y0*h,(b.x1-b.x0)*w,(b.y1-b.y0)*h);c.clip();}
     // A horizontal shear preserves both y endpoints even at sunset.
     // Do not rotate a long rectangle above the crown.
     c.transform(1,0,frame.dx/(1+frame.dy),1,start*w,top*w);
     const draw=(art,weight)=>{
      if(weight<.01)return;
      c.globalAlpha=unit(weight*glow*(.82-.61*frame.alt*frame.alt));
      c.drawImage(art,u0*art.width,v0*art.height,(u1-u0)*art.width,(v1-v0)*art.height,
       (u0-.5)*width*w,v0*span,(u1-u0)*width*w,(v1-v0)*span);
     };
     if(frame.lunar){c.globalCompositeOperation='lighter';draw(cached.lights[2][j%5],.48);}
     else{
      // 두 번 겹쳐 칠하면 겹친 만큼 조금 덜 밝았다. 그 차이를 맞춘다.
      const a=glow*(.82-.61*frame.alt*frame.alt),mix=frame.warmth;
      draw(mixedLight(cached.lights,j%5,frame.warmth),1-.45*a*mix*(1-mix));
     }
     if(motion&&!sc.regionalLite&&glow>.22){
      c.fillStyle=frame.lunar?'#daf4ff':'#fff8ce';
      for(let k=0;k<2;k++){
       const a=seed(j*13+k*17),t=.14+.71*seed(j*19+k*31)+.04*Math.sin(phase*.77+a*14);
       c.globalAlpha=unit((glow-.22)*(.38+.35*Math.sin(phase*1.55+a*32)));
       c.beginPath();c.arc((a-.5)*width*w*(.19+t*.34),span*t,w*(.001+.002*a),0,Math.PI*2);c.fill();
      }
     }
     c.restore();
    }};
    if(!groups){layers.push(beam);continue;}
    let group=groups.get(p.q);
    if(!group)groups.set(p.q,group=[]);
    group.push(beam);
   }
   if(groups?.size)bundle(sc,c,w,h,groups,view,layers,frame.lunar);
  }
  // Repaint the openings of each crown together, once per live frame.
  // Each has its own changing transmission, shear and landing point.
  // Never blend across depth boundaries. One 1064 x 1248 atlas per scene,
  // with a transparent gutter around each cell. Overflow draws directly.
  function bundle(sc,c,w,h,groups,view,layers,lunar){
   const cols=7,rows=6,W=152,H=208;
   let n=0,g;
   for(const group of groups.values()){
    if(group.length===1||n>=cols*rows){layers.push(...group);continue;}
    const x0=Math.max(view.x0,Math.min(...group.map(r=>r.box[0])));
    const y0=Math.max(view.y0,Math.min(...group.map(r=>r.box[1])));
    const x1=Math.min(view.x1,Math.max(...group.map(r=>r.box[2])));
    const y1=Math.min(view.y1,Math.max(...group.map(r=>r.box[3])));
    if(x1<=x0||y1<=y0)continue;
    if(!g){
     const sheet=sc.groveRays??=cn(cols*W,rows*H);
     g=sheet.getContext('2d');
     g.clearRect(0,0,sheet.width,sheet.height);
    }
    const x=x0*w,y=y0*h,dw=(x1-x0)*w,dh=(y1-y0)*h;
    const u=n%cols*W+2,v=Math.floor(n/cols)*H+2;
    const sx=(W-4)/dw,sy=(H-4)/dh;
    n++;
    g.save();g.beginPath();g.rect(u,v,W-4,H-4);g.clip();
    g.setTransform(sx,0,0,sy,u-x*sx,v-y*sy);
    for(const r of group)r.paintMeadow(g);
    g.restore();
    layers.push({at:group[0].at,still:true,box:[x0,y0,x1,y1],paintMeadow:()=>{
     c.save();c.globalAlpha=1;
     if(lunar)c.globalCompositeOperation='lighter';
     c.drawImage(g.canvas,u,v,W-4,H-4,x,y,dw,dh);
     c.restore();
    }});
   }
  }
  function over(sc,c,w,h,s,cal,view){
   const frame=stands.get(sc);
   if(!active(sc,view)||!frame||frame.s!==s||frame.simple||frame.rev!==s.layoutRevision||frame.tick!==s.worldTick)return;
   c.save();c.globalAlpha*=.12*strength(cal);band(c,frame.paper,w,h,sc.farFrame?null:view);c.restore();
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
  // The meadow gets its rhythm from separate clumps. In the grove, tie
  // the brushwork to living roots instead: short sprays at the entrance,
  // longer leaves under the eaves and broken intervals on the shaded bank.
  // A small set of dry leaf impressions replaces the root wash. Each tuft
  // still costs one ground blit. Only litter.js owns collectable leaf stock.
  function leafBeds(bed,season){
   const winter=season==='winter',autumn=season==='autumn';
   const ink=winter?['#807761','#c6b690','#a59677','#ded3b8','#786951']:
    ['#8b633d','#a88043','#efc877','#b29343','#765337','#d6b669','#929144','#e6d392'];
   return Array.from({length:6},(_,v)=>{
    const im=cn(320,164),g=im.getContext('2d');
    g.globalAlpha=.55;g.drawImage(bed,50,24,220,99);g.globalAlpha=1;
    const bias=(v%2?1:-1)*(.19+seed(v)*.42);
    const count=winter?39:autumn?132:81;
    for(let j=0;j<count;j++){
     const n=v*1033+j*11+7,tail=j%4===1;
     const u=seed(n)*2-1,t=seed(n+1)*2-1;
     const x=158+u*(tail?127:88)+Math.sin(t*3)*14;
     const y=86+t*(tail?39:32)+u*bias*31+Math.sin(6*u+v)*11;
     const len=(10+seed(n+2)*17)*(tail?.82:1),side=seed(n+4)>.5?1:-1;
     const angle=bias+(seed(n+3)-.5)*(j%3===0?4.9:1.42);
     g.save();g.translate(x,y);g.scale(1,.72);g.rotate(angle);g.scale(side*len,len*(.59+.66*seed(n+5)));
     const bend=.11+seed(n+6)*.28;
     g.beginPath();g.moveTo(-.52,.09);
     g.quadraticCurveTo(-.15,-bend,.55,-.04);
     g.bezierCurveTo(.12,-.01,.02,.17,-.52,.09);

     g.globalAlpha=(tail?.46:.72)+seed(n+8)*.21;
     g.fillStyle=ink[Math.floor(seed(n+7)*ink.length)];g.fill();
     g.lineWidth=.028;g.strokeStyle=j%2?'#fff0b5':'#8a562a';
     g.beginPath();g.moveTo(-.52,.09);g.quadraticCurveTo(-.17,.06-bend*.45,.34,-.048);g.stroke();
     g.restore();
    }
    return im;
   });
  }
  const handBanks=new WeakMap();
  function leaves(sheet,season){
   let cache=handBanks.get(sheet);
   if(!cache)handBanks.set(sheet,cache={});
   if(cache[season])return cache[season];
   const [dark,green,light,warm]=({
    summer:['#193e31','#456e44','#a5ae5d','#e6c96b'],
    autumn:['#3b4632','#778249','#c39b4f','#eac374'],
    spring:['#32513a','#728849','#b3bf64','#e2d27b'],
    winter:['#4b6461','#738378','#b7bfab','#e2ddc5']
   })[season]||['#244332','#5a7645','#9cb061','#e4c471'];
   function cell(i,colour){
    const im=cn(192,192),g=im.getContext('2d');
    g.drawImage(sheet,i%3*320,Math.floor(i/3)*320,320,320,0,0,192,192);
    g.globalCompositeOperation='source-atop';
    const tint=g.createLinearGradient(0,12,0,167);
    tint.addColorStop(0,colour+'6a');tint.addColorStop(.58,green+'58');tint.addColorStop(1,dark+'ab');
    g.fillStyle=tint;g.fillRect(0,0,192,192);return im;
   }
   function spray(i,colour){
    const img=cn(304,252),g=img.getContext('2d');
    frond(g,21,102,176,-.13,dark,.44,i);
    frond(g,20,99,174,-.14,colour,.89,i);
    frond(g,60,82,113,-.27,colour,.61,i+13);
    return img;
   }
   const bed=cn(384,176),g=bed.getContext('2d');
   wash(g,190,93,184,78,dark,.50,-.03);
   for(let i=0;i<25;i++){
    const x=78+219*seed(i+73),y=67+46*seed(i+8);
    wash(g,x,y,31+43*seed(i),13+22*seed(i+18),i%4?dark:light,.22,-.23);
   }
   return cache[season]={beds:leafBeds(bed,season),fern:cell(4,green),sasa:cell(3,light),sedge:cell(1,green),
    low:cell(2,light),tips:[spray(23,green),spray(57,light),spray(38,warm)]};
  }
  // Low moss and fallen bamboo leaves meet the garden in uneven coves.
  // This paper wash never carries a living stem or a placeable fern.
  function warm(sc,s,until){
   if(Forest.World.areaOpen(s,'lower')){
    for(const name of ['dense','mixed','light','pair','single','arc','dry','single-dry','young']){
     const art=sc.assets['bambooArt_bamboo-'+name+'.webp'];
     if(!art?.width||silhouettesByArt.has(art))continue;
     silhouette(art);
     if(performance.now()>=until)return false;
    }
   }
   const sheet=sc.assets.bambooUnderstory,season=sc.cal()?.id||'summer';
   return !sheet||!Forest.World.areaOpen(s,'lower')||!!threshold(leaves(sheet,season),season,sc.assets,until);
  }
  function threshold(bank,season,assets,until){
   if(!bank.threshold){
    bank.threshold=advance(bank.painting??=paintThreshold(bank,season,assets),until);
    if(bank.threshold)bank.painting=null;
   }
   return bank.threshold;
  }
  // A broken bank of moss runs down each side of the clearing. Work in
  // the same world-space paper as the root litter, never in screen space.
  // These are low ground marks, not collectible leaves or new hit targets.
  function* mossMargin(g,bank,season,assets){
   const winter=season==='winter';
   const [earth,moss,tip,straw,leaf]=({
    spring:['#738059','#8eaa64','#dae19b','#c3aa65','#8c7846'],
    summer:['#586947','#7d9852','#cdd77c','#cfb270','#816136'],
    autumn:['#85724a','#9d9d5f','#dfd58c','#edb657','#a36231'],
    winter:['#838275','#9b9d85','#f3eed9','#cbaf7b','#917352']
   })[season];
   // Leave an S-shaped opening. Lower fingers of green reach past the
   // mouth on the west, upper pockets of pale loam climb up the east.
   const banks=[
    [-.10,-.30,170,71,.42,.28],[.30,-.24,154,65,.36,-.41],
    [.65,-.38,162,69,.44,.35],[.82,-.23,116,47,.48,.34],
    [.52,-.10,156,48,.37,-.34],[.30,-.012,121,43,.23,-.31],[.73,.027,90,53,.24,.30],
    [.90,-.09,111,52,.27,-.47],[1.07,-.18,64,29,.28,-.62],
    [1.77,-.51,175,88,.37,-.4],[1.57,-.36,136,51,.50,-.34],
    [1.76,-.20,156,54,.39,.27],[1.54,-.088,124,50,.40,-.53],
    [1.33,.028,98,50,.28,-.54],[2.06,-.21,126,59,.27,.5],
    [2.47,-.38,163,79,.33,-.31],[2.70,-.247,162,63,.40,.34],
    [2.91,-.055,157,68,.29,-.29],[3.22,-.146,120,78,.34,.52]
   ];
   for(const [x,y,r,d,a,t] of banks){
    yield;
    const X=x*360,Y=y*576;
    wash(g,X,Y,r*1.35,d*1.5,moss,a*.68,t);
    wash(g,X,Y+7,r,d,earth,a*.44,t);
    for(let i=0;i<13;i++){
     const n=x*863+i*19,u=seed(n)+seed(n+36)-1,v=seed(n+9)-.5;
     const px=X+u*r,py=Y+v*d*1.22+u*r*t;
     const w=(.14+seed(n+17)*.41)*r;
     wash(g,px,py,w,w*(.26+.31*seed(n+6)),[moss,tip,earth,straw][i%4],a*.46,t+v*.67);
    }
   }
   // Loose dry brush on the clearing. Warm paper appears between the
   // bands of pigment, even where the ambient shadow is switched off.
   for(const [x,y,r,d,t] of [[1.11,-.56,168,94,-.41],[1.28,-.28,155,74,.31],
     [1.15,-.036,120,49,-.52],[.25,-.41,89,28,-.49],[2.66,-.32,105,43,.31]]){
    wash(g,x*360,y*576,r,d,winter?'#eeeade':'#ffe4ab',.27,t);
   }
   // Each pocket has a broad damp centre, a broken moss rim and a few
   // windrows of leaf fragments at the downhill edge.
   const pockets=[
    [-.06,-.265,86,.31],[.18,-.178,63,-.30],[.37,-.33,67,-.41],
    [.45,-.066,56,-.13],[.665,-.328,81,-.09],[.83,-.217,76,.32],
    [.977,-.165,48,-.28],[.745,-.096,59,.13],
    [1.495,-.404,71,.12],[1.654,-.462,86,-.44],[1.67,-.304,64,.32],
    [1.79,-.17,67,.31],[1.555,-.091,70,-.41],[1.40,-.003,43,-.31],
    [2.065,-.192,57,.33],[2.416,-.35,69,-.26],
    [2.678,-.217,77,.35],[3.02,-.151,63,-.28],[3.183,-.245,85,-.49]
   ];
   const terrain=assets['terrain_'+season]||assets.terrain;
   // Use the moss forest's own painted ground cover in small, overlapping
   // fragments. Keep them much smaller than the selectable moss sites.
   function island(index,x,y,size,angle,opacity,flip){
    if(!terrain?.width)return;
    g.save();g.translate(x,y);g.rotate(angle);g.scale(flip,1);
    g.globalAlpha=opacity;
    g.drawImage(terrain,index%3*512,Math.floor(index/3)*512,512,512,-size*.5,-size*.66,size,size);
    g.restore();
   }
   for(const [x,y,r,t] of pockets){
    yield;
    const X=x*360,Y=y*576,key=Math.round((x+1)*1639);
    wash(g,X,Y+4,r*1.20,r*.52,earth,.38,t);
    for(let i=0;i<15;i++){
     if(i===7)yield;
     const n=key+i*73,u=seed(n)-.5,v=seed(n+3)-.5;
     const px=X+u*r*1.73,py=Y+v*r*.92+u*r*t*1.10+Math.sin(n*.48)*r*.076;
     const size=(.10+.30*seed(n+7))*r;
     wash(g,px,py+2,size*1.36,size*.69,earth,.23,t);
     wash(g,px,py-2,size*1.30,size*.61,moss,.37,t+.21);
     wash(g,px-2,py-4,size*.95,size*.39,tip,.28,t);
     art(g,bank.low,px,py-size*.17,size*2.1,.46,t+v*.42,i%2?1:-1,.60);
     if(i%3===1)island(1,px,py+2,size*1.85,v*.35,.43+seed(n+11)*.32,u<0?-1:1);
     if(i%4===1)art(g,bank.sedge,px,py-size*.2,size*1.62,.83,v*.48,u<0?-1:1,.91);
     for(let j=0;j<4;j++){
      const k=n+j*13,dx=(seed(k+6)-.5)*size*1.74,dy=(seed(k+8)-.5)*size*.75;
      g.fillStyle=[earth,tip,moss][j%3];g.globalAlpha=.22+.37*seed(k+1);
      g.beginPath();g.ellipse(px+dx,py+dy+dx*t,1+seed(k)*1.7,.55+seed(k+5),t,0,Math.PI*2);g.fill();
     }
     g.globalAlpha=1;
    }
    if(r>60)art(g,bank.fern,X-r*.12,Y-r*.15,r*1.29,winter?.28:.87,t*.34,x<1.3?-1:1,.91);
    if(y<-.22)art(g,bank.beds[key%6],X+r*.19,Y+r*.20,r*1.92,.60,t,1,1);
    for(let i=0;i<17;i++){
     const n=key+i*39,dx=(seed(n+1)-.5)*r*2.22;
     const px=X+dx,py=Y+dx*t+r*(-.26+.94*seed(n+6));
     const len=(7+seed(n+4)*15)*(x>1.4?.91:1);
     const a=t+(seed(n+5)-.5)*1.64;
     g.save();g.translate(px,py);g.rotate(a);g.scale(len,len);
     g.globalAlpha=.38+.40*seed(n+7);g.fillStyle=[leaf,straw,tip,moss][i%4];
     g.beginPath();g.moveTo(-.55,.07);g.quadraticCurveTo(-.12,-.25,.55,-.07);
     g.quadraticCurveTo(.10,.045,-.55,.07);g.fill();g.restore();
    }
   }

   // A few leaves escape into the gap between banks. Keep their curved
   // drift distinct from the playable trail, which can be edited freely.
   for(const [x,y,r,tilt] of [[.98,-.57,62,.31],[1.13,-.49,36,.42],[1.36,-.37,39,-.54],
    [1.14,-.245,58,-.48],[1.25,-.099,43,.18],[.76,.021,40,-.33],[2.89,-.104,50,.13]]){
    yield;
    const X=x*360,Y=y*576;
    for(let i=0;i<9;i++){
     const n=i*73+X,u=seed(n)-.5;
     const px=X+u*r*1.6,py=Y+u*r*tilt+(seed(n+7)-.5)*r*.75;
     const size=4+seed(n+19)*10;
     wash(g,px,py+1,size*.87,size*.25,earth,.19,tilt);
     island(4,px,py,size*1.48,seed(n+1)*2.2,.57,i%2?1:-1);
    }
   }
   // Scattered half-buried stones break the silhouette where the banks
   // turn. Preserve the open centre, the pool and the shelter approach.
   for(const [x,y,r,dir] of [[.15,-.225,39,1],[.86,-.212,53,-1],
     [1.525,-.373,47,1],[1.64,-.109,36,-1],[2.65,-.24,41,1]]){
    yield;
    const X=x*360,Y=y*576;
    wash(g,X,Y,r*.77,r*.20,earth,.43,-.18);
    island(0,X,Y,r,-.06,.89,dir);
    island(0,X-dir*r*.39,Y+r*.08,r*.51,.19,.83,-dir);
    island(1,X+dir*r*.21,Y+r*.12,r*.72,.23*dir,.80,dir);
    art(g,bank.sedge,X-r*.42*dir,Y-r*.12,r*1.14,.88,.23,dir,.94);
   }
  }
  function* paintThreshold(bank,season,assets){
   const tile=cn(1278,878),g=tile.getContext('2d');
   g.translate(90,805);
   const winter=season==='winter',autumn=season==='autumn';
   const base=winter?'#7a867d':autumn?'#807947':'#457153';
   const light=winter?'#edede1':autumn?'#e6bc68':'#bcbd77';
   for(const [x,y,rx,ry,a,t] of [
    [.07,-.70,179,93,.40,.24],[.27,-.52,145,103,.54,.37],[.50,-.41,112,68,.38,-.39],
    [.14,-.274,138,53,.28,-.47],[.10,-.135,92,37,.20,.43],[.33,-.178,78,35,.18,-.33],
    [.61,-.341,78,31,.23,-.29],[1.67,-.973,115,57,.28,-.42],
    [1.95,-.99,111,119,.38,-.23],[2.15,-.71,112,65,.40,-.29],
    [2.40,-.61,172,89,.52,.24],[2.63,-.467,179,70,.35,-.46],
    [2.27,-.365,160,61,.33,-.46],[2.07,-.233,89,53,.28,.38],
    [1.94,-.159,62,30,.21,-.38],[2.36,-.234,88,31,.22,-.51],
    [2.99,-.75,138,84,.33,-.49],[3.18,-.45,109,62,.29,.53],[3.26,-.279,81,45,.21,-.21]
   ]){
    const px=x*360,py=y*576;
    const tail=unit((y+.70)/.47),power=a*(1-.23*tail);
    // Broken washes, smaller towards the moss side. The open centre
    // keeps the underlying seasonal paper, with no path decal.
    wash(g,px,py,rx*1.78,ry*1.94,base,power*.74,t);
    // Thin the old undergrowth only where the two seasonal washes overlap.
    const tufts=tail>.35?12:32;
    for(let j=0;j<tufts;j++){
     if(j%8===0)yield;
     const n=x*208+j*93,u=seed(n)-.5,v=seed(n+7)-.5;
     const tx=px+u*rx*1.78,ty=py+v*ry*1.56+u*rx*t;
     const size=(14+seed(n+27)*46)*(1-.28*tail);
     const k=(1-1.31*Math.abs(u))*(1-1.4*Math.abs(v));
     wash(g,tx,ty,size*1.8,size*.84,j%3?base:light,k*power*.72,t-v);
     art(g,j%4===2?bank.fern:bank.low,tx,ty-7,size*1.95,k*(winter?.29:.79),t+v*.55,u<0?1:-1,.70);
     if(!winter&&j%5===1)art(g,bank.sasa,tx,ty-6,size*1.84,k*.78,t*.65,v<0?1:-1,.73);
     // Small flecks of pigment and split leaf tips catch the light.
     for(let z=0;z<(tail>.35?2:5);z++){
      const sx=tx+39*(seed(n+z)-.5),sy=ty+19*(seed(n+z+4)-.5);
      const dx=(seed(n+z+3)-.5)*25,dy=(seed(n+9+z)-.5)*9;
      g.globalAlpha=.82*k;g.fillStyle=z===1?light:z<3?'#917548':base;
      g.beginPath();g.moveTo(sx,sy);g.quadraticCurveTo(sx+dx*.4,sy+dy*.4-2,sx+dx,sy+dy);
      g.quadraticCurveTo(sx+dx*.4,sy+dy*.4+1,sx,sy);g.fill();g.globalAlpha=1;
     }
    }
   }
   yield* mossMargin(g,bank,season,assets);
   g.resetTransform();g.globalCompositeOperation='destination-in';
   const fade=g.createLinearGradient(0,0,0,tile.height);
   fade.addColorStop(0,'#fff0');fade.addColorStop(.22,'#fff');fade.addColorStop(.82,'#fff');fade.addColorStop(.91,'#fffa');fade.addColorStop(1,'#fff0');
   g.fillStyle=fade;g.fillRect(0,0,tile.width,tile.height);
   return tile;
  }
  // Map screen corners through the inverse affine transform. Restrict the
  // source, never the pose or the hit sprite. Retain two filtering texels.
  function crop(c,im,x,y,w,h,sw=im.width,sh=im.height,m){
   if(!c.canvas?.width||!c.canvas.height||(!m&&!c.getTransform)){
    c.drawImage(im,0,0,sw,sh,x,y,w,h);return;
   }
   if(!m){
    const t=c.getTransform();
    m=[t.a,t.b,t.c,t.d,t.e,t.f];
   }
   const [a,b,k,d,e,f]=m,det=a*d-b*k;
   if(!det||!sw||!sh)return;
   const X=c.canvas.width*.5,Y=c.canvas.height*.5;
   const u=((X-e)*d-(Y-f)*k)/det,v=((Y-f)*a-(X-e)*b)/det;
   const rx=(X*Math.abs(d)+Y*Math.abs(k))/Math.abs(det);
   const ry=(Y*Math.abs(a)+X*Math.abs(b))/Math.abs(det);
   const dx=w/sw,dy=h/sh;
   const l=Math.max(0,Math.floor((u-rx-x)/dx)-2),r=Math.min(sw,Math.ceil((u+rx-x)/dx)+2);
   const t=Math.max(0,Math.floor((v-ry-y)/dy)-2),z=Math.min(sh,Math.ceil((v+ry-y)/dy)+2);
   if(r<=l||z<=t)return;
   if(!l&&!t&&r===im.width&&z===im.height)c.drawImage(im,x,y,w,h);
   else c.drawImage(im,l,t,r-l,z-t,x+l*dx,y+t*dy,(r-l)*dx,(z-t)*dy);
  }
  // Reject only fully invisible quads, including shear, rotation and two pixels
  // for filtering. Never use the viewport to prune a cached offscreen tile.
  function outside(sc,c,m,x,y,w,h){
   if(c!==sc.ctx||sc.farFrame||!sc.canvas?.width)return false;
   const u=x+w*.5,v=y+h*.5;
   const cx=m[0]*u+m[2]*v+m[4],cy=m[1]*u+m[3]*v+m[5];
   const rx=(Math.abs(m[0]*w)+Math.abs(m[2]*h))*.5+2;
   const ry=(Math.abs(m[1]*w)+Math.abs(m[3]*h))*.5+2;
   return cx+rx<0||cy+ry<0||cx-rx>sc.canvas.width||cy-ry>sc.canvas.height;
  }
  function livingBank(sc,c,w,h,s,view,layers,stems,covered,breeze,fit){
   const sheet=sc.assets?.bambooUnderstory;
   if(!sheet?.width||typeof document==='undefined'||!stems?.length)return;
   const B=Forest.BambooGrove,C=B.culmState(s),season=sc.cal()?.id||'summer';
   const winter=season==='winter',rain=Forest.Environment.precipitation(s,'rain');
   const material=leaves(sheet,season);
   // Collect only painted root litter. Its footprint can change independently
   // of the calendar (growth, shelter previews, removed or relocated roots).
   const beds=[];
   const apron=!view||view.y1> -1.40&&view.y0<.13;
   const shoots=Forest.BambooGrove.liveShoots(s);
   const dense=sc.camera?.z>.52&&!sc.regionalLite;
   // Fade only the overlapping accents. Each tuft keeps its own fern,
   // side leaves, tips and root. Never thin the culms or touch targets.
   const fade=sc.clusterFrame?Math.max(0,Math.min(1,(sc.camera.z-.32)/.18)):1;
   const accents=fade*fade*(3-2*fade);
   for(const o of stems){
    if(!o.a.startsWith('bamboo-')||C.gone.has(o.id)||C.fallen.has(o.id)||C.dry.has(o.id)||
       o.replantShoot!==undefined||o.growthScale<.40||o.a==='bamboo-dry.webp')continue;
    const {x,y,id}=o,edge=y> -1.28,hash=seed(id+31),hand=seed(id+144);
    if((!edge&&hash>.49)||view&&(x<view.x0-.52||x>view.x1+.52||y<view.y0-.17||y>view.y1+.43))continue;
    const trail=B.trailX(y),side=x<trail?-1:1;
    if(covered?.(o))continue;
    const pose=fit?.(o);
    if(fit&&!pose)continue;
    const room=Math.max(.09,Math.abs(x-trail)-.115);
    const width=Math.min(w*room*1.68,(edge?97:90)*(1.03+.58*hand))*(o.growthScale??1)*(pose?.width??1);
    const front=shoots.some(q=>Math.abs(q.x-x)<.14&&Math.abs(q.y-y)<.078);
    const high=(front?.62:1)*(winter?.56:1)*(1-.21*rain)*(pose?.height??1);
    const sway=sc.bambooSway(breeze,o,1.25);
    const mossEdge=.65+.35*Math.min(1,(-y-.44)*3.6);
    const strength=(winter?.54:1)*(edge?.93:.78)*mossEdge;
    const base=x*w,heel=y*h;
    const span=width*2.11;
    if(!view||sc.farFrame||base+span*.5>=view.x0*w-2&&base-span*.5<=view.x1*w+2&&
       heel+span*.28>=view.y0*h-2&&heel-span*.20<=view.y1*h+2){
     beds.push(id%material.beds.length,base,heel,span,strength);
    }
    // 1.3.201: 가만한 식생 (멀리서 볼 때 배경 버퍼에 들어간다)
    const independent=sc.clusterFrame?.clearOfFriends(x,y),detail=independent?accents:1;
    layers.push({at:y,still:true,paintOnly:true,cluster:independent,
     box:[x-width*.85/w,y-width*1.1*high/h,x+width*.85/w,y+.03],paintMeadow:(ink=c,root)=>{
     const c=ink;
     // 1.3.227: 잎 한 장마다 저장·옮기기·기울이기·돌리기·되돌리기를 따로 불렀다(한 포기에 약 50번, 대숲이 다른 땅의
     // 두세 배 무거운 까닭). 같은 변환을 직접 곱해 잎 한 장을 변환 한 번과 그리기 한 번으로 끝낸다. 그림은 같다.
     const T=root||(typeof c.getTransform==='function'&&typeof c.setTransform==='function'?c.getTransform():null);
     if(T){
      const before=c.globalAlpha,a0=before*strength,m=compose([T.a,T.b,T.c,T.d,T.e,T.f],side,0,0,1,base,heel);
      const fan=(im,offset,scale,length,tilt,power,alpha)=>{
       const span=width*scale,sh=-(sway*power+(pose?.lean||0))*side,co=Math.cos(tilt),si=Math.sin(tilt);
       const q=compose(m,co+sh*si,high*si,sh*co-si,high*co,offset*width,0);
       if(!root&&outside(sc,c,q,-span*.5,-span*.866*length,span,span*length))return;
       c.globalAlpha=a0*alpha;c.setTransform(q[0],q[1],q[2],q[3],q[4],q[5]);
       if(sc.groveCrop&&!root)crop(c,im,-span*.5,-span*.866*length,span,span*length,im.width,im.height,q);
       else c.drawImage(im,-span*.5,-span*.866*length,span,span*length);
      };
      fan(material.fern,.02,.97,.79,.1-hash*.6,.65,.95);
      fan(hash<.55?material.sasa:material.sedge,.09,.76,.68+.51*hash,.32-hand*.48,1,.94);
      if(detail)fan(material.low,-.17,.68,.63,hand*.42-.31,.43,.94*detail);
      if(!winter&&hand>.32){
       const tips=material.tips[hash>.52?2:1],a=width*(.63+hash*.43),r=-.40-hand*.49+sway*side,co=Math.cos(r),si=Math.sin(r);
       const q=compose(m,co,si,-si,co,.12*width,-.12*width*high);
       if(root||!outside(sc,c,q,-a*.066,-a*.326,a,a*.829)){
       c.globalAlpha=a0*.82;c.setTransform(q[0],q[1],q[2],q[3],q[4],q[5]);
       c.drawImage(tips,-a*.066,-a*.326,a,a*.829);
       }
      }
      if(edge){
       if(detail)fan(material.sasa,.25,.8,.6+hand*.33,.45,1.09,.89*detail);
       fan(material.fern,-.29,.83,.66+hand*.31,-.49,.93,.81);
      }
      if(detail&&(dense||edge))fan(material.fern,.31,.66,.56,.4,.78,.64*detail);
      if(!root)c.setTransform(T);
      c.globalAlpha=before;
      return;
     }
     c.save();c.translate(base,heel);c.scale(side,1);c.globalAlpha*=strength;
     function fan(im,offset,scale,length,tilt,power,alpha){
      const span=width*scale;
      c.save();c.translate(offset*width,0);c.transform(1,0,-(sway*power+(pose?.lean||0))*side,high,0,0);
      c.rotate(tilt);c.globalAlpha*=alpha;
      c.drawImage(im,-span*.5,-span*.866*length,span,span*length);
      c.restore();
     }
     fan(material.fern,.02,.97,.79,.1-hash*.6,.65,.95);
     fan(hash<.55?material.sasa:material.sedge,.09,.76,.68+.51*hash,.32-hand*.48,1,.94);
     fan(material.low,-.17,.68,.63,hand*.42-.31,.43,.94);
     if(!winter&&hand>.32){
      const tips=material.tips[hash>.52?2:1],a=width*(.63+hash*.43);
      c.save();c.translate(.12*width,-.12*width*high);
      c.rotate(-.40-hand*.49+sway*side);c.globalAlpha*=.82;
      c.drawImage(tips,-a*.066,-a*.326,a,a*.829);c.restore();
     }
     if(edge){
      fan(material.sasa,.25,.8,.6+hand*.33,.45,1.09,.89);
      fan(material.fern,-.29,.83,.66+hand*.31,-.49,.93,.81);
     }
     if(dense||edge)fan(material.fern,.31,.66,.56,.4,.78,.64);
     c.restore();
    }});
   }
   const paint=ctx=>{
    if(apron){
     ctx.save();ctx.globalAlpha*=winter?.50:1;
     washInView(ctx,threshold(material,season,sc.assets),w,h,sc.farFrame?null:view,-.25,-805/576,3.55,878/576);
     ctx.restore();
    }
    const alpha=ctx.globalAlpha;
    for(let i=0;i<beds.length;i+=5){
     const span=beds[i+3];
     ctx.globalAlpha=alpha*beds[i+4]*(season==='autumn'?.94:.82);
     ctx.drawImage(material.beds[beds[i]],beds[i+1]-span*.5,beds[i+2]-span*.20,span,span*.48);
    }
    ctx.globalAlpha=alpha;
   };
   if(sc.soilPair&&sc.farLive&&!sc.farFrame&&view?.y1<.14){
    sc.soilPair(c,material,apron,paint,beds.join(','),'litter');
   }else paint(c);
  }
  // 변환 m 뒤에 (a,b,c,d,e,f)를 잇는다
  function compose(m,a,b,c,d,e,f){return [m[0]*a+m[2]*b,m[1]*a+m[3]*b,m[0]*c+m[2]*d,m[1]*c+m[3]*d,m[0]*e+m[2]*f+m[4],m[1]*e+m[3]*f+m[5]];}
  function sprayAtNode(sc,c,o,w,h,breeze,sway,basin,root){
   const sheet=sc.assets?.bambooUnderstory;
   if(!sheet?.width||typeof document==='undefined'||o.growthScale<.47||o.a==='bamboo-dry.webp')return;
   const edge=o.y> -1.14,k=seed(o.id+32),v=seed(o.id+273);
   const verge=Math.abs(o.x-Forest.BambooGrove.trailX(o.y))<.57;
   if(!edge&&(k>(verge?.68:.22)||o.h<.22))return;
   const season=sc.cal()?.id||'summer',bank=leaves(sheet,season);
   const x=o.x*w,y=o.y*h,level=o.h*h*(.46+.21*k);
   if(basin&&Math.abs(o.x-basin.x)<.46&&Math.abs(o.y-level/h-basin.y)<.21)return;
   const inner=o.x<Forest.BambooGrove.trailX(o.y)?1:-1;
   const facing=(k<.28?-1:1)*inner;
   const length=Math.min(o.h*h*.75,o.w*w*1.18)*(edge?1:verge?1.06:.87);
   const lag=breeze?Math.sin(breeze.time*3.5+v*8)*breeze.strength*.12:0;
   const light=seed(o.id+98);
   const turn=-.20+.4*v+facing*(sway*.74+lag),T=root||(typeof c.getTransform==='function'&&typeof c.setTransform==='function'?c.getTransform():null);
   if(T){
    // 1.3.227: 옮기기·뒤집기·돌리기를 변환 한 번으로 (위 compose)
    const before=c.globalAlpha,base=[T.a,T.b,T.c,T.d,T.e,T.f];
    const put=angle=>{const co=Math.cos(angle),si=Math.sin(angle),q=compose(base,facing*co,si,-facing*si,co,x+level*sway,y-level);c.setTransform(q[0],q[1],q[2],q[3],q[4],q[5]);};
    c.globalAlpha=before*(season==='winter'?.38:.89)*(edge?.97:.84);
    put(turn);c.drawImage(bank.tips[light>.80?2:light>.38?1:0],-.066*length,-.326*length,length,.829*length);
    if(verge&&v>.42){put(turn-.42-lag*.7);c.drawImage(bank.tips[light>.48?1:0],-.046*length,-.228*length,.7*length,.58*length);}
    if(!root)c.setTransform(T);
    c.globalAlpha=before;
    return;
   }
   c.save();c.translate(x+level*sway,y-level);c.scale(facing,1);
   c.rotate(turn);
   c.globalAlpha*=(season==='winter'?.38:.89)*(edge?.97:.84);
   c.drawImage(bank.tips[light>.80?2:light>.38?1:0],-.066*length,-.326*length,length,.829*length);
   if(verge&&v>.42){
    c.rotate(-.42-lag*.7);
    c.drawImage(bank.tips[light>.48?1:0],-.046*length,-.228*length,.7*length,.58*length);
   }
   c.restore();
  }
  return {crop,washInView,receive,friendShade,ground,over,dudeogi,shafts,shoot,livingBank,sprayAtNode,warm};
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
  const palette={
   spring:['#91a967','#536549','#fcdf9c','#d08b78'],
   summer:['#829e61','#536f51','#e3d578','#829a49'],
   autumn:['#b79758','#816243','#f9d18c','#ac4726'],
   winter:['#a5ada4','#59696c','#f7f6e7','#998369']
  };
  const floors=new WeakMap(),north=.82,end=2.94;
  function wash(color){
   const brush=canvas(96,96),g=brush.getContext('2d');
   const gradient=g.createRadialGradient(48,48,0,48,48,48);
   gradient.addColorStop(0,color);gradient.addColorStop(.48,color+'96');gradient.addColorStop(1,color+'00');
   g.fillStyle=gradient;g.fillRect(0,0,96,96);
   return brush;
  }
  // Only snow needs discrete ledges. The grass under them is continuous.
  const ridges=[
   [.23,1.31,263,.37,1.31,.83,0],[.99,1.29,291,-.11,.83,.67,1],
   [.13,1.58,444,-.12,1.18,.97,2],[.48,1.72,293,.08,.91,.79,0],
   [.74,2.06,370,.17,.86,.88,2],[1.26,1.56,394,.17,1.15,.91,0],
   [2.11,1.65,310,-.15,1.19,.93,1],[2.28,1.98,367,-.07,1.19,.8,2],
   [3.02,1.61,400,.21,1.2,.95,1],[2.87,1.75,213,-.22,.72,.59,0]
  ].map(([x,y,width,angle,depth,weight,kind])=>({x,y,width,angle,depth,weight,kind}));
  const winterInk=new WeakMap();
  function winterBrush(G,kind,packed=false){
   let brushes=winterInk.get(G);
   if(!brushes){brushes=[];winterInk.set(G,brushes);}
   const key=kind+(packed?3:0);
   if(brushes[key])return brushes[key];
   const tile=canvas(340,144),g=tile.getContext('2d');
   const blue=wash(packed?'#637989':'#737d78'),ice=wash(packed?'#fffffa':'#f8f3df'),earth=wash('#8f785b');
   const rand=i=>{const n=Math.sin(41.53*i+61*kind+.7)*26871.4;return n-Math.floor(n);};
   const lip=x=>74+11*Math.sin(x*.026+kind*2.2)+4*Math.sin(x*.046+kind);
   // Broken planes of cool ink with a narrow sunlit upper edge.
   const pockets=[[89,126,225],[113,194,216,251],[64,132,161,211]][kind];
   for(let j=0;j<32;j++){
    const x=54+232*rand(j),y=lip(x)+(rand(j+152)-.5)*26;
    const a=ease(1.27-Math.abs(x-170)/94),slope=(lip(x+9)-lip(x-9))/18;
    stamp(g,blue,x,y+8,93+rand(j+32)*54,.075*a,slope*.7,.50);
    stamp(g,ice,x-4,y-11,81,.16*a,slope*.7,.43);
   }
   for(const [j,x] of pockets.entries()){
    const y=lip(x)+rand(147+j)*29-14;
    const strength=.47+rand(215+j)*.53;
    stamp(g,blue,x+3,y+9,92,.39*strength,.04,.24);
    stamp(g,ice,x-9,y-5,74,.6*strength,-.13,.29);
    if(j===kind+1&&G.terrain_winter){
     const stone=G.terrain_winter,tw=stone.width/3,th=stone.height/2;
     g.drawImage(stone,0,kind%2*th,tw,th,x-26,y-23,44,36);
    }
    for(let i=0;i<9;i++){
     const k=263+j*79+i*7,bx=x+65*(rand(k)-.5),by=y+26*(rand(k+1)-.5);
     const a=strength*(.45+.55*rand(k+6))*(packed?.78:1);
     stamp(g,earth,bx,by+1,38,.44*a,.08,.21);
     if(G.meadowPlants&&i<3){
      const grass=G.meadowPlants,cell=grass.width/4,d=(29+25*rand(k+2))*strength;
      // Snow hides the base first. Keep the same stems registered
      // on both sides of the accumulating snow mask.
      const show=packed?.65:1;
      g.drawImage(grass,(i+j)%2*cell,0,cell,grass.height*show,bx-d*.5,by-(packed?.64:.82)*d,d,d*show);
     }
     const rise=(5+rand(k+3)*15)*a,lean=rise*(rand(k+4)-.35);
     g.beginPath();g.moveTo(bx,by);
     g.quadraticCurveTo(bx+lean*.3,by-.8*rise,bx+lean,by-rise);
     g.strokeStyle='#826346ab';g.lineWidth=1;g.stroke();
     stamp(g,ice,bx,by+3,24+26*rand(k+5),(packed?.92:.46)*a,.04,.26);
    }
   }
   return brushes[key]=tile;
  }
  function snow(sc,c,w,h,s,view,cover){
   if(!cover?.art||!(cover.settled>0)||!sc.assets||view&&(view.y1<north||view.y0>end)||
    !Forest.World.areaOpen(s,'south'))return;
   const depth=ease(cover.settled/.51);
   for(const r of ridges){
    if(view&&!visible(r,view,r.width*.6/w,r.width*.45/h))continue;
    const a=depth*ForestEffects.groundSnowAt(cover,r);
    if(a>.005)stamp(c,winterBrush(sc.assets,r.kind,true),r.x*w,r.y*h,r.width,a*r.weight,r.angle,r.depth);
   }
  }
  // Atmospheric perspective is anchored to the planting position. Neither
  // a camera zoom nor a moving branch should shift a tree between planes.
  function distance(t){
   return windowAt(t.y,Forest.World.REGIONS.south.y0,1.45,1.50,1.68);
  }
  // A few small washes shared by all tree roots. Anchor the foliage to
  // soil at the outer toes, leaving the shadow between the roots visible.
  const sprigSheets=new WeakMap(),treeSites=new WeakMap();
  function rootSprig(G,season,kind){
   if(!G.bambooUnderstory)return null;
   let tiles=sprigSheets.get(G);
   if(!tiles)sprigSheets.set(G,tiles={});
   const key=season+kind;
   if(tiles[key])return tiles[key];
   const tile=canvas(160,100),g=tile.getContext('2d');
   const ink=fernInk(G,season),cold=season==='winter';
   const leaf=(im,x,y,w,h,a)=>{
    g.globalAlpha=a;g.drawImage(im,x-.5*w,y-.86*h,w,h);
   };
   stamp(g,ink.soil,79,74,154,.30,-.05,.24);
   stamp(g,ink.shadow,82,75,108,.26,-.03,.15);
   stamp(g,ink.soil,42,81,65,.28,.08,.22);
   if(kind==='bank')leaf(ink.sedge,89,72,81,78,.81);
   if(kind==='fern')leaf(ink.broad,76,73,94,81,.93);
   if(kind==='fine')leaf(ink.fine,92,73,92,76,.88);
   leaf(ink.low,kind==='low'?77:58,80,75,kind==='low'?53:39,.89);
   leaf(ink.low,114,73,45,26,.72);
   if(!cold&&kind==='fern')leaf(ink.curl,102,79,31,38,.75);
   if(season==='autumn')stamp(g,G['prop_maple-1'],49,82,21,.82,.33,.75);
   return tiles[key]=tile;
  }
  // Cache by the same layout as rocks. Growth can change without a layout
  // revision. Pick the open side again only when a stage or layout changes.
  function rootSites(s,t,blocks,water){
   const T=Forest.Trees,W=Forest.World,stage=T.stage(t);
   let cache=treeSites.get(blocks);
   if(!cache)treeSites.set(blocks,cache=new Map());
   const old=cache.get(t.id),face=T.direction(t);
   if(old&&old.stage===stage&&old.x===t.x&&old.y===t.y&&old.face===face&&old.water===water)return old.sites;
   const shape=T.visual(t),type=T.kind(t.id),sites=[];
   const spread=stage===2?shape.width*(type==='zelkova'?.15:.12):stage===1?.042:.018;
   const center=t.x+(stage===2&&type==='zelkova'?face*.02*shape.width:0);
   const patch=Math.sin(9*t.x+4*t.y)+.62*Math.cos(15*t.y-3*t.x);
   const first=patch<0?1:-1;
   const scale=stage===0?.43:stage===1?.70:type==='zelkova'?1.17:1;
   const bank=water?.main&&t.y>water.box.y0-.16&&
    (typeof module==='object'?require('./waterway.js'):globalThis.ForestWaterway).projection(water.main,t);
   for(const side of [first,-first]){
    const small=sites.length>0;
    if(small&&(stage===0||Math.abs(patch)>1.22))break;
    const size=scale*(small?.105:.17+.016*patch);
    const x=center+side*(spread+size*(small?.05:.106)),y=t.y+(small?.003:-.003+.004*patch)*scale;
    const q={x,y};
    if(!W.inside(s,q,W.REGIONS.south)||W.inWater(s,q)||water&&insideDraft(water,q))continue;
    if(blocks.some(b=>b.id!==t.id&&x>b.x0-size*.31&&x<b.x1+size*.31&&y>b.y0-.019&&y<b.y1+.019))continue;
    // Existing natural fronds take priority. Leave their growth and
    // permanent positions to SouthFerns, including dormant plants.
    const crowded=Forest.SouthFerns.sites.some(site=>{
     const p=s.world.southFerns?.[site.id]??site;
     return !p.dormant&&Math.abs(p.x-x)<.081*scale&&Math.abs(p.y-y)<.054*scale;
    });
    if(crowded&&small)continue;
    const damp=bank&&bank.d<bank.r*1.6+.23;
    const kind=stage===0||small||crowded?'low':damp?'bank':Math.cos(11*(t.x+.075*side)+7*t.y)>.1?'fine':'fern';
    sites.push({x,y,size:crowded?size*.71:size,kind});
   }
   cache.set(t.id,{stage,x:t.x,y:t.y,face,water,sites});
   return sites;
  }
  // A single ink drawing of a crozier, with two companion stems. Unfurled
  // pinnae are made from the same pigments as the mature understory.
  function fiddlehead(ink,shade,sun){
   const tile=canvas(208,212),c=tile.getContext('2d');
   c.translate(104,193);
   const glint=c.createLinearGradient(0,0,-23,-160);
   glint.addColorStop(0,sun+'00');glint.addColorStop(.65,sun+'99');glint.addColorStop(1,sun+'18');
   for(const [x,scale,angle] of [[-7,.64,-.64],[8,.41,.54],[0,1,.17]]){
    c.save();c.translate(x,0);c.rotate(angle);c.scale(scale,scale);
    for(const [color,width,dx] of [[shade,9,0],[ink,6,0],[glint,1.6,-1.6]]){
     c.strokeStyle=color;c.lineWidth=width;c.lineCap='round';
     c.beginPath();c.moveTo(dx,0);c.bezierCurveTo(dx-19,-53,dx-23,-159,dx+8,-159);
     for(let i=1;i<=60;i++){
      const a=i*.168,r=22-i*.32;
      c.lineTo(dx+8+Math.sin(a)*r,-137-Math.cos(a)*r);
     }
     c.stroke();
    }
    for(let i=0;i<10;i++){
     const side=i%2?1:-1,x=-14+Math.abs(i-5)*.74,y=-48-i*8.6;
     const span=side*(13+15*Math.sin(i*.38));
     c.fillStyle=i%3===1?ink:shade;c.beginPath();c.moveTo(x,y);
     c.quadraticCurveTo(x+span*.68,y-2,x+span,y-24);
     c.quadraticCurveTo(x+span*.2,y-19,x,y);c.fill();
    }
    c.restore();
   }
   return tile;
  }
  const inkSheets=new WeakMap();
  function fernInk(G,season){
   const sheet=G.bambooUnderstory;
   let cache=inkSheets.get(sheet);
   if(!cache)inkSheets.set(sheet,cache={});
   if(cache[season])return cache[season];
   const [leaf,shadow,sun,earth]=palette[season];
   const winter=season==='winter',autumn=season==='autumn';
   function stain(i,colour){
    const tile=canvas(256,256),g=tile.getContext('2d');
    g.drawImage(sheet,i%3*320,Math.floor(i/3)*320,320,320,0,0,256,256);
    g.globalCompositeOperation='source-atop';
    const tone=g.createLinearGradient(0,17,0,227);
    tone.addColorStop(0,colour);tone.addColorStop(.48,colour.slice(0,7)+'63');
    tone.addColorStop(1,winter?'#b2b8b08a':shadow+'b3');
    g.fillStyle=tone;g.fillRect(0,0,256,256);return tile;
   }
   const deep=winter?'#eee8deeb':autumn?'#bc6731a6':season==='spring'?'#9eaf593e':'#67935b6b';
   return cache[season]={
    shadow:wash(shadow),soil:wash(leaf),
    sedge:stain(1,deep),broad:stain(4,deep),fine:stain(0,deep),low:stain(2,winter?deep:leaf+'63'),
    gold:stain(0,winter?deep:autumn?'#f2ac57b3':season==='summer'?'#afc46a59':'#cad87550'),
    curl:fiddlehead(winter?shadow:autumn?earth:leaf,shadow+'69',sun)
   };
  }
  // Retain the original wet edges and veins. Bake a few ochre washes
  // per atlas, never a new bitmap per plant or animation frame.
  const ageingInk=new WeakMap();
  function spentInk(ink,level){
   if(!level)return ink;
   let cache=ageingInk.get(ink);
   if(!cache)ageingInk.set(ink,cache=[]);
   if(cache[level])return cache[level];
   const out={...ink};
   for(const name of ['sedge','broad','fine','low','gold']){
    const tile=ink[name],paper=canvas(tile.width,tile.height),g=paper.getContext('2d');
    g.drawImage(tile,0,0);g.globalCompositeOperation='source-atop';
    const wash=g.createLinearGradient(0,0,0,tile.height);
    wash.addColorStop(0,'#c29958');wash.addColorStop(.58,'#956a3a');wash.addColorStop(1,'#6b583c');
    g.globalAlpha=level*.18;g.fillStyle=wash;g.fillRect(0,0,tile.width,tile.height);
    out[name]=paper;
   }
   return cache[level]=out;
  }
  // The canopy and the ground sample the same travelling wind front. Each
  // fan responds at a slightly different rate. Only the tip moves far.
  function fernMotion(p,phase,wind,bearing,rain){
   const wave=globalThis.ForestTreeWind?.windPhase;
   if(!wave||wind<=2)return {lean:0,tip:0};
   const {direction,t}=wave(phase,bearing,p.x*360,p.y*576);
   const scale=(.10+.90*ease((wind-2)/70))*clamp((wind-2)/9)*(1-rain*.35);
   const lag=(p.key*17%19)/63;
   const amplitude=(.84+.28*(p.key*11%17)/16)*(.72+.28*p.size/120);
   const swell=Math.sin((t-.23-lag)*Math.PI*.5);
   const flow=.5+.78*swell+.22*Math.sin(3.14*t-lag);
   const breeze=Math.sin(t*(2.6+lag)+p.key)*.15;
   const lean=direction*scale*amplitude*(flow+breeze)*.245;
   return {lean,tip:lean*.73+direction*scale*.08*Math.sin((t-lag)*4.6+p.key)};
  }
  const bankCover=new WeakMap();
  function coverFor(sc,s,roots){
   const preview=sc.streamPreview;
   const bank=Forest.SouthFerns.bankLayout(s,preview?.mode==='path'&&!preview.comparing?preview.guide:undefined);
   if(!bank&&!sc.groundFit)return roots;
   const edit=sc.streamPreview,prop=edit?.bankDraft;
   const cached=bankCover.get(roots);
   if(cached&&cached.bank===bank&&cached.prop===prop&&!sc.objectExpansionPreview)return cached.list;
   const layout=edit?.mode==='path'&&!edit.comparing&&(edit.guideLayout||edit.draft);
   const draft=layout?{...s,world:{...s.world,waterway:layout},layoutRevision:s.layoutRevision+1}:s;
   const blocks=Forest.SouthFerns.obstructions(draft,sc.preview,sc.facilityPreview,sc.restorePreview,
    Forest.World.REGIONS.south,sc.objectExpansionPreview);
   if(prop&&!prop.submerged){
    const old=blocks.findIndex(b=>b.id===prop.id);
    if(old>=0)blocks.splice(old,1);
    blocks.push({id:prop.id,x0:prop.x-.10,x1:prop.x+.10,y0:prop.y-.045,y1:prop.y+.045});
   }
   const low=Forest.SouthFerns.bankRoots(s,blocks,bank);
   const visibleRoots=!bank||bank.water===Forest.World.streamGeometry(s)?roots:
    roots.filter(p=>!insideDraft(bank.water,p));
   const list=[];
   for(const p of visibleRoots.concat(low)){
    const edge=sc.groundFit?.(p,blocks);
    if(edge===null)continue;
    list.push(edge&&edge.height<1?{...p,edge}:p);
   }
   list.sort((a,b)=>a.y-b.y);
   if(!sc.objectExpansionPreview)bankCover.set(roots,{bank,prop,list});
   return list;
  }
  function insideDraft(g,p){
   const Water=typeof module==='object'?require('./waterway.js'):globalThis.ForestWaterway;
   return Water.contains(g,p);
  }
  // 1.3.218 멀리서 볼 때의 고사리. 한 포기는 그림자·흙·잎 서너 장(그리기 호출 약 60번)이고 전체 보기에서는 예순 포기가
  // 한꺼번에 보인다. 화면을 끄는 동안에는 배경 버퍼(far-cache)를 쓸 수 없어 매 장 그 호출이 다 나갔다. 포기마다 바람 없는
  // 모습을 작은 그림 한 장으로 구워 두고(최근 것 260장), 그릴 때 밑동에서 기울인다.
  const FERN_BOX=[1.45,1.45,2.9,1.95],fernBakes=new Map();
  function fernSprite(id,size,k,draw){
   // One resolution per plant. Reuse the sharper image throughout a pinch,
   // upgrading only when the previous bake no longer covers the screen pixels.
   const prior=fernBakes.get(id);
   if(prior&&prior.k>=k*.8){
    fernBakes.delete(id);fernBakes.set(id,prior);return prior;
   }
   const W=Math.ceil(size*FERN_BOX[2]*k),H=Math.ceil(size*FERN_BOX[3]*k);
   if(W<2||H<2||W*H>400000)return null;
   const im=canvas(W,H),o=im.getContext('2d');o.imageSmoothingQuality='high';
   o.scale(k,k);o.translate(size*FERN_BOX[0],size*FERN_BOX[1]);draw(o);
   const entry={im,k};
   fernBakes.delete(id);fernBakes.set(id,entry);
   if(fernBakes.size>260)fernBakes.delete(fernBakes.keys().next().value);
   return entry;
  }
  function ferns(sc,c,w,h,s,cal,view,capture,layers){
   if(!cal||!sc.assets?.bambooUnderstory||!Forest.World.areaOpen(s,'south')||
    view&&(view.y1<1.02||view.y0>=Forest.World.SOUTH_STREAM.end||view.x1<-.53||view.x0>3.61))return;
   const roots=Forest.SouthFerns.active(s,sc.preview,sc.facilityPreview,sc.restorePreview);
   const cover=coverFor(sc,s,roots);
   if(!cover.length)return;
   const wind=s.settings?.reducedMotion||sc.editing?0:s.weather.wind;
   const rain=Forest.Environment.precipitation(s,'rain');
   const phase=sc.phase||0,mix=ease(cal.blend??1);
   // A single sprite can only represent a still tuft. Wind bends each leaf independently.
   let farK=0,baking=false;
   if(wind<=2&&!sc.editing&&sc.fernBake!==false&&(sc.camera?.overview||(sc.camera?.z??1)<=.54)&&typeof c.getTransform==='function'){
    const T=c.getTransform(),k=Math.hypot(T.a,T.b);            // 정원 화소 하나가 화면 화소 몇 개인가
    if(k>0&&k<=1.25)farK=Math.ceil(k*1.5*8)/8;               // 두 번 옮겨 그려도 흐려지지 않게 한 배 반으로 굽는다
   }
   function paint(season,opacity){
    if(opacity<.002)return;
    const fresh=fernInk(sc.assets,season),winter=season==='winter';
    const far=sc.farFrame,alpha=c.globalAlpha;
    // Only immediate draws share a transform. Sorted tufts can have other layers between them.
    const parent=!layers&&farK&&far?.pan?c.getTransform():null;
    let shifted=false;
    const reset=()=>{if(shifted){c.setTransform(parent);c.globalAlpha=alpha;shifted=false;}};
    // The live path composes each original leaf transform from a single
    // world matrix. Only the arithmetic is shared, never a wind sample.
    const world=wind>2&&!far&&c.getTransform&&c.setTransform?c.getTransform():null;
    for(const p of cover){
     const {key,form,x,y,side,size,growth}=p;
     if(view&&!visible(p,view,size*1.34/w,size*1.32/h))continue;
     const rest=p.stage>=4,dry=p.dry??0,level=dry?Math.ceil(dry*4):0;
     const ink=spentInk(fresh,level);
     const mature=ease((growth-.05)/.95),rise=ease(growth/.75);
     const north=ease((y-1.32)/.32),low=form===4;
     // Let the tall outer crowns taper into low scallops at the clearing.
     const verge=1-windowAt(x,-.12,.46,2.81,3.22);
     const crest=.5+.5*Math.cos(x*10+y*8);
     const scale=form===5?1:.64+.31*crest+.16*verge;
     const d=size*(.31+.69*ease(growth))*scale;
     const height=(1-.31*dry)*Math.min(p.front?.61:1,p.edge?.height??1)*(winter?.49:1)*(.72+.28*north)*(low?.74:1)*(.86+.24*(key%7)/6);
     const {lean,tip}=fernMotion(p,phase,wind,s.weather.wind_dir||0,rain);
     const bend=height*(1-.17*rain-Math.min(.12,.27*Math.abs(lean)));
     const strength=opacity*(p.weight??1)*(winter?.49:1)*(.47+.53*north)*(low?.82:1);
     const width=d*Math.min(p.front?.89:1,p.edge?.width??1);
     const rootX=world&&world.e+world.a*(x*w)+world.c*(y*h);
     const rootY=world&&world.f+world.b*(x*w)+world.d*(y*h);
     const placeRoot=()=>c.setTransform(world.a*side,world.b*side,world.c,world.d,rootX,rootY);
     const plant=(c,lean,tip,bend,strength)=>{
     if(world){
      placeRoot();
      // Shadow and soil are square washes, aligned with the root.
      const wash=(image,y,span,opacity,sy)=>{
       if(opacity<.004)return;
       c.globalAlpha=alpha*clamp(opacity);
       const high=span*image.height/image.width*sy;
       c.drawImage(image,-span/2,y-high/2,span,high);
      };
      wash(ink.shadow,2,d*(1.1+.36*mature),(.10+.07*mature)*strength,.23);
      wash(ink.soil,0,d*1.32,.09*strength,.40);
     }else{
      stamp(c,ink.shadow,0,2,d*(1.1+.36*mature),(.10+.07*mature)*strength,0,.23);
      stamp(c,ink.soil,0,0,d*1.32,.09*strength,0,.40);
      c.globalAlpha*=strength;
     }
     // Pin the foot of each original 320 px cell to y=0. Curl, fronds and
     // foreground leaf cover share a pivot, never the sprite centre.
     function fan(im,dx,k,stretch,a,slant,shear,anchor=.868){
      if(a<.003)return;
      slant+=Math.sign(slant)*dry*.20;
      const skew=-side*(shear+(p.edge?.lean||0));
      if(world){
       const u=world.a*side,v=world.b*side;
       const r=u*skew+world.c*bend,t=v*skew+world.d*bend;
       const co=Math.cos(slant),si=Math.sin(slant);
       c.globalAlpha=alpha*strength*a;
       c.setTransform(u*co+r*si,v*co+t*si,r*co-u*si,t*co-v*si,rootX+u*dx*width,rootY+v*dx*width);
      }else{
       c.save();c.globalAlpha*=a;c.translate(dx*width,0);
       c.transform(1,0,skew,bend,0,0);c.rotate(slant);
      }
      const span=width*k;
      if(!baking)capture?.(p,im,c,c.globalAlpha,-span*.5,-anchor*span*stretch,span,span*stretch);
      c.drawImage(im,-span*.5,-anchor*span*stretch,span,span*stretch);
      if(!world)c.restore();
     }
     if(rest){
      fan(ink.low,0,1.35,.64,.88,.22,lean*.21,.854);
      return;
     }
     if(form===5&&growth<.45){
      fan(ink.curl,0,1.05,.91,.90,-.1,tip*.51,.91);
      if(growth<.25)return;
     }
     if(p.shore){
      if(p.rush){
       fan(ink.sedge,-.06,1.06,p.rush,.97,-.12+.12*Math.sin(key),tip);
       if(p.rush>.7)fan(ink.sedge,.06,.81,.83*p.rush,.83,.35,lean);
      }else fan(key%2?ink.fine:ink.broad,0,.94,.61,.83,-.21,lean);
      fan(ink.low,.04,1.08,.78,.91,.12,lean*.39,.854);
      const bloom=p.bloom&&!dry&&growth===1&&!winter&&season!=='autumn'&&sc.assets['prop_bloom-'+(key%3+1)];
      if(bloom)fan(bloom,.14,.55,.84,.90,.18,tip);
      return;
     }
     if(form===5){
      fan(ink.low,.02,1.10,.65,.82,((key*43)%17-8)*.018,lean*.45,.854);
      fan(key%3===1?ink.sedge:ink.fine,-.10,.92,.88,.89,-.23,tip*.92);
      return;
     }
     if(growth<.94){
      const unfurl=1-ease((growth-.34)/.6);
      fan(ink.curl,0,1.05-.33*rise,.91,.69*unfurl,-.1,tip*.51,.91);
      fan(ink.low,0,.85,.51,.64*unfurl,.05,tip*.26,.854);
     }
     const tilt=((key*47)%17-8)*.025,open=.64+.36*rise;
     if(low){
      fan(ink.low,-.08,1.26,open*1.13,rise*.97,tilt-.09,lean*.47,.854);
      fan(ink.fine,.14,.78,open*.88,rise*.88,.44-tilt,tip*.55);
      // Leave the aster heads beside the stone doorway in view.
      fan(ink.broad,-.22,.75,key===29?.52:.92,mature*.7,tilt-.45,lean*.51);
      return;
     }
     if((verge>.42||crest>.79)&&!p.front)fan(ink.sedge,-.09,1.16,open*1.14,mature*.83,tilt-.19,tip*.85);
     fan(ink.broad,-.085,1.10,open*(form===3?.82:1),mature*.84,tilt-.35,lean*.8);
     fan(form===2?ink.broad:ink.fine,.04,1.09,open*(form===2?1.22:.97),rise,tilt+.09,lean);
     fan(form===3?ink.low:ink.broad,.14,.84,open*.87,mature*.88,.39-tilt,tip,form===3?.854:.868);
     if(form===0&&key%2)fan(ink.gold,.19,.64,.8,mature*.64,.26-tilt,tip);
     if(!dry&&!winter&&(key===14||key===15||key===49||key===52||key===51)){
      if(world){placeRoot();c.globalAlpha=alpha*strength;}
      const petal=season==='autumn'?'maple':'bloom';
      const flower=sc.assets['prop_'+petal+'-'+(1+key%2)];
      stamp(c,flower,-.21*d,-.04*d,(.16+.042*(key%4))*d,mature*.73,tilt);
      if(key===14||key===52)stamp(c,flower,.07*d,-.018*d,.13*d,mature*.59,-.27);
     }
     if(form===1&&key%3!==0&&season==='spring')fan(ink.curl,-.12,.34+.035*(key%5),.91,mature*.57,tilt-.34,tip,.91);
     };
     // A tuft is one draw at its root, including every wind-bent frond.
     // Distant still plants use the same bounded cache as bamboo and silvergrass.
     if(world&&!layers){plant(c,lean,tip,bend,strength);continue;}
     const paintMeadow=()=>{
      if(world){c.save();plant(c,lean,tip,bend,strength);c.restore();return;}
      const flex=1-.17*rain-Math.min(.12,.27*Math.abs(lean));
      const sprite=farK?fernSprite(season+'|'+level+'|'+p.stage+'|'+key+'|'+side+'|'+size+'|'+Math.round(growth*24)+'|'+Math.round(x*999)+'|'+Math.round(y*999)+'|'+(p.front?1:0)+'|'+Math.round(strength/opacity*200)+'|'+(p.edge?Math.round((p.edge.height??1)*50)+'/'+Math.round((p.edge.width??1)*50)+'/'+Math.round((p.edge.lean||0)*99):''),size,farK,o=>{baking=true;try{plant(o,0,0,height,strength/opacity);}finally{baking=false;}}):null;
      if(!sprite||!parent){reset();c.save();}
      if(sprite){
       const {im:baked,k}=sprite;
       if(parent){
        const {a,b,c:cx,d,e,f}=parent;
        c.globalAlpha=alpha*clamp(opacity);
        c.setTransform(a*side,b*side,cx*flex-a*lean*.8,d*flex-b*lean*.8,e+a*x*w+cx*y*h,f+b*x*w+d*y*h);
        shifted=true;
       }else{c.globalAlpha*=clamp(opacity);c.transform(side,0,-lean*.8,flex,x*w,y*h);}
       const bx=-size*FERN_BOX[0],by=-size*FERN_BOX[1],bw=baked.width/k,bh=baked.height/k;
       capture?.(p,baked,c,c.globalAlpha,bx,by,bw,bh);
       c.drawImage(baked,bx,by,bw,bh);
      }else{c.transform(side,0,0,1,x*w,y*h);plant(c,lean,tip,bend,strength);}
      if(!shifted)c.restore();
     };
     if(layers)layers.push({at:y,paintMeadow,still:wind<=2,box:[x-1.34*size/w,y-1.32*size/h,x+1.34*size/w,y+.45*size/h]});
     else paintMeadow();
    }
    if(world&&!layers){c.setTransform(world);c.globalAlpha=alpha;}
    reset();
   }
   if(mix<1)paint(cal.prev,1-mix);
   paint(cal.id,mix);
  }
  // One translucent lawn grows out of the moss, then thins to paper at
  // the ford. Sample in world coordinates so zoom and edits never reseed it.
  const grassTint={
   spring:[189,208,144,1.05],summer:[146,182,122,1],autumn:[218,179,105,.8],winter:[190,200,191,.39]
  };
  function grassAt(x,y){
   const rise=ease((y-.88+.046*Math.sin(4*x)+.028*Math.cos(7*x))/.79);
   const fade=1-ease((y-2.21+.055*Math.sin(3*x+1))/.67);
   const path=(x-1.45-.144*Math.sin(6*y-1))/.39;
   return {cover:rise*fade,side:1-Math.exp(-path*path)};
  }
  function paintLand(G,season,w,h){
   const r=Forest.World.REGIONS.south;
   const tile=canvas(Math.ceil((r.x1-r.x0)*w),Math.ceil((end-north)*h));
   const c=tile.getContext('2d'),winter=season==='winter';
   const [red,green,blue,pigment]=grassTint[season];
   // Unloaded foliage keeps only a pale underpainting. In a complete
   // landscape the shoulders carry more pigment than the footpath.
   const shoulder=G.bambooUnderstory ? .66 : .24;
   // A low resolution wash, then short blade strokes at garden resolution.
   const wash=canvas(240,192),g=wash.getContext('2d');
   const pixels=g.createImageData(wash.width,wash.height),rgba=pixels.data;
   for(let j=0,i=0;j<wash.height;j++){
    const y=north+(j+.5)*(end-north)/wash.height;
    for(let k=0;k<wash.width;k++,i+=4){
     const x=r.x0+(k+.5)*(r.x1-r.x0)/wash.width;
     const {cover,side}=grassAt(x,y);
     const light=7*Math.sin(3.8*x-4*y)+4*Math.cos(3.1*y+2*x)+2*Math.sin(8*x+20*y);
     rgba[i]=red+light;rgba[i+1]=green+light;rgba[i+2]=blue+light*.7;
     rgba[i+3]=255*cover*(.39+(shoulder-.39)*side)*pigment;
    }
   }
   g.putImageData(pixels,0,0);
   c.drawImage(wash,0,0,tile.width,tile.height);
   c.translate(-r.x0*w,-north*h);
   if(winter){
    for(const p of ridges)stamp(c,winterBrush(G,p.kind),p.x*w,p.y*h,p.width,.83*p.weight,p.angle,p.depth);
   }else{
    let seed=23417;
    const next=()=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
    for(let t=0;t<4050;t++){
     const x=r.x0+next()*(r.x1-r.x0),y=north+next()*(end-north);
     const {cover,side}=grassAt(x,y),strength=cover*(.32+.68*side);
     if(next()>strength)continue;
     const d=3.5+next()*6.8,lean=.69*Math.sin(x*8+y*11);
     c.globalAlpha=(.14+next()*.21)*strength;
     c.fillStyle=next()<.48?'#ffffdf':palette[season][0];
     const n=next()<.69?1:2;
     for(let i=-n;i<=n;i++){
      const u=x*w+i*d*.34,v=y*h+next()*1.6;
      const reach=d*(.53+next()*.47),tip=(lean+i*.51)*reach;
      c.beginPath();c.moveTo(u,v);c.quadraticCurveTo(u+tip*.23,v-reach*.62,u+tip,v-reach);
      c.quadraticCurveTo(u+tip*.23+1.7,v-reach*.55,u+1,v);c.fill();
     }
    }
   }
   return tile;
  }
  function terrain(sc,c,w,h,s,cal,view){
   const r=Forest.World.REGIONS.south;
   if(!cal||!Forest.World.areaOpen(s,'south')||view&&(view.y1<north||view.y0>=Forest.World.SOUTH_STREAM.end||view.x1<r.x0||view.x0>r.x1))return;
   const G=sc.assets;
   let cache=floors.get(G);
   if(!cache||cache.w!==w||cache.h!==h){cache={w,h};floors.set(G,cache);}
   // Two surfaces only during the seasonal dissolve. This is painted below
   // the editable water, the snow layer, tracks, foliage and movable objects.
   const mix=ease(cal.blend??1);
   if(cache.id!==cal.id){
    cache.last=cache.id===cal.prev?cache.current:null;
    cache.current=null;cache.id=cal.id;
   }
   function layer(tile){c.drawImage(tile,r.x0*w,north*h);}
   const alpha=c.globalAlpha;
   if(mix<1){
    cache.last??=paintLand(G,cal.prev,w,h);
    c.globalAlpha=alpha*(1-mix);
    layer(cache.last);
   }else cache.last=null;
   if(mix>0){
    cache.current??=paintLand(G,cal.id,w,h);
    c.globalAlpha=alpha*mix;
    layer(cache.current);
   }
   c.globalAlpha=alpha;
  }
  function cherryBank(G,data){
   if(data.banks)return data.banks;
   const {sage,shade,rose,petal}=data;
   return data.banks=[0,1,2].map(k=>{
    const seed=i=>ForestSeasonArt.seed('bank'+k,Math.imul(i,16777619));
    const fringe=canvas(512,194),petals=canvas(512,194);
    const fg=fringe.getContext('2d'),pg=petals.getContext('2d');
    const curve=u=>93+18*Math.sin(5*u+k)+12*Math.sin(11*u+k*4);
    const strength=u=>ease(1-Math.abs(u-.5)*2)*(.64+.36*Math.sin(15*u+k));
    // A broken, grass-covered ridge. Overlap pale broken washes off axis
    // and reserve some bare paper between the darker clumps.
    for(let j=0;j<18;j++){
     const u=.08+seed(128+j)*.84,x=24+464*u,y=curve(u)+49*(seed(376+j)-.5);
     stamp(fg,sage,x,y,127+61*seed(712+j),.24*strength(u),.31*Math.sin(j),.52);
     stamp(fg,shade,x-6,y+8,78,.25*strength(u),-.14,.24);
    }
    for(let j=0;j<33;j++){
     const u=.09+.82*seed(855+j),x=26+460*u,y=curve(u)+43*(seed(58+j)-.57);
     const n=1+(j+2*k)%6;
     stamp(fg,G['fern'+n+'_spring']||G['fern'+n],x,y-(n===6?14:6),n===6?36:55+53*seed(723+j),
      .96*ease(strength(u)*2),.24*(seed(j+8)-.5));
     if((j+2*k)%4===0)stamp(fg,G['prop_bloom-'+(1+j%3)],x+12,y-7,22+17*seed(j),.88*ease(strength(u)*2),.23*Math.sin(j));
    }
    // Petals collect in the lee of the foliage, with a few windblown
    // singles on either side of the drift. Bloom controls their density.
    for(let j=0;j<8;j++){
     const q=.10+.8*seed(1224+j),x=31+450*q,y=curve(q)+22+29*(seed(202+j)-.5);
     stamp(pg,rose,x,y,92,.18*strength(q),.08,.41);
     for(let i=0;i<17;i++){
      const r=2000+j*90+5*i,dx=(seed(r)-.5)*105,dy=(seed(r+1)-.5)*48;
      stamp(pg,i===6?G.prop_blossom:petal[(i+j)%2],x+dx,y+dy,5+seed(r+2)*11,
       ease(strength(q)*2.5)*(.48+.52*seed(r+3)),seed(r+4)*3,.58);
     }
    }
    return {fringe,petals};
   });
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
    a.drawImage(G.southCherryBloom,0,0,320,224);
    a.globalCompositeOperation='source-atop';a.fillStyle='#df47691c';a.fillRect(0,0,320,224);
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
  function ground(sc,c,w,h,s,cal,view,trees,creekWaterPath,blocks){
   if(view.y1<1.04||view.y0>2.91||!cal||!Forest.World.areaOpen(s,'south'))return;
   const open=spring(s,cal),mix=ease(cal.blend??1),T=Forest.Trees;
   const showFlowers=open>.005;
   const restore=sc.restorePreview;
   if(T.kind(restore?.id))trees=trees.concat(restore);
   if(!showFlowers&&!trees.length)return;
   const G=sc.assets,{warmth,direct:sun,cast}=Forest.Environment.solar(s);
   // Only the local root and shelter accents follow their objects.
   const x0=view.x0*w,x1=view.x1*w,y0=view.y0*h,y1=view.y1*h;
   let clipped=false;
   function dab(im,x,y,width,alpha,angle=0,sy=1){
    if(!im||alpha<.004)return;
    const ratio=im.height/im.width*sy;
    const r=width*.5*Math.sqrt(1+ratio*ratio);
    if(x+r<x0||x-r>x1||y+r<y0||y-r>y1)return;
    if(creekWaterPath&&!clipped){
     c.save();sc.streamPreview.clipFrameToBanks(c,w,h,view,creekWaterPath);
     clipped=true;
    }
    if(angle===0){
     const saved=c.globalAlpha,height=width*ratio;
     c.globalAlpha=saved*clamp(alpha);
     c.drawImage(im,x-width/2,y-height/2,width,height);
     c.globalAlpha=saved;
    }else stamp(c,im,x,y,width,alpha,angle,sy);
   }
   if(showFlowers)for(const f of sc.visibleShelters(s)){
    if(!Forest.Shelter.isRock(f)||!south(f)||!visible(f,view,.75,.56))continue;
    const {light,rose,sage,bed}=prepare(G);
    const t=Forest.Shelter.transform(f),k=1+t.extra/220,y=t.y+262*t.sy,x=t.x+110*k;
    dab(sage,x,y-45*k,332*k,.28*open,0,.66);
    dab(bed,x,y-48*k,384*k,.96*open);
    dab(rose,x-58*k*cast,y-133*k,316*k,.66*warmth*open,0,.84);
    dab(light,x-60*k*cast,y-145*k,160*k,(.31*sun+.46*warmth)*open,.12,1.32);
    dab(light,x-68*k*cast,y-145*k,75*k,.54*warmth*open,.24,1.82);
    dab(light,x-47*k*cast,y+29*k,162*k,.45*sun*open,-.22,.31);
   }
   const fallen=!showFlowers||sc.regionalLite||sc.camera?.overview?0:ForestSeasonArt.style(cal,'petals')*ForestSeasonArt.springPetals(s);
   const edit=sc.streamPreview;
   const water=edit?.mode==='path'&&!edit.comparing&&edit.guide||Forest.World.streamGeometry(s);
   for(const t of trees){
    if(!south(t)||!visible(t,view,.87,.44))continue;
    blocks??=Forest.SouthFerns.obstructions(s,sc.preview,sc.facilityPreview,restore);
    for(const p of rootSites(s,t,blocks,water)){
     const draw=(season,weight)=>{
      const image=rootSprig(G,season,p.kind);
      if(!image)return;
      const d=p.size*w,k=season==='winter'?.48:1;
      dab(image,p.x*w,p.y*h-d*.16*k,d,weight*(.91-.26*distance(t))*(season==='winter'?.46:1),0,k);
     };
     if(mix<1)draw(cal.prev,1-mix);
     if(mix>0)draw(cal.id,mix);
    }
    if(!showFlowers)continue;
    const flowers=T.blossoms(t);if(!flowers)continue;
    const x=t.x*w,y=t.y*h,span=T.visual(t).width*w,idx=T.number(t.id);
    const side=idx%2?1:-1;
    const data=prepare(G),{light,rose,scatter}=data,r=ForestSeasonArt.seed(t.id,4);
    const {fringe,petals}=cherryBank(G,data)[(idx+2)%3];
    const tip=side*(r+.55),angle=.13*tip;
    dab(fringe,x+span*.24*tip,y+4,span*1.48,.86*open,angle,1.13);
    dab(petals,x+span*.16*tip,y+14,span*1.61,Math.sqrt(fallen)*flowers*open,angle,.96);
    if(warmth>.01)dab(light,x-span*.36*cast,y-span*.23,span*.94,
     warmth*open*flowers*.39,.28*cast,.83);
    dab(rose,x,y-span*.48,span*1.53,.18*flowers*open,0,.86);
    dab(scatter,x+span*.15*tip,y+30,span*1.57,Math.sqrt(fallen)*flowers*open,angle);
    dab(light,x-span*.14*cast,y+span*.17,span*.98,.32*sun*open,.15,.28);
   }
   if(clipped)c.restore();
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
  return {terrain,ferns,fernInk,snow,distance,ground,crown,air,visitor,look};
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
  const bankWidth=235,bankHeight=186,bankSidePad=72,bankFootPad=24
  function bank(){
   return grasses??=sheet(bankWidth+2*bankSidePad,bankHeight+bankFootPad,q=>{
     q.translate(bankSidePad,0)
     const tuft=(x,w,k)=>{
       for(let j=0;j<21;j++){
        const u=j/21,r=seed(j+k),l=(156-57*u)*(1-seed(j*k+2)*.65),dx=24+65*r,X=x+w*u
        q.save();q.translate(X,187+12*seed(j+k*3));q.rotate(-.48+u*.85-.3*seed(j+11))
        const g=q.createLinearGradient(0,0,0,-l)
        g.addColorStop(0,'#0c2534');g.addColorStop(.72,r>.52?'#234b4c':'#173e44');g.addColorStop(1,r>.32?'#578067':'#456752')
        q.fillStyle=g;q.beginPath();q.moveTo(-5,0);q.quadraticCurveTo(-1,-.79*l,dx,-l);q.quadraticCurveTo(9,-l*.83,3,0);q.fill()
        q.beginPath();q.moveTo(0,-3);q.quadraticCurveTo(2,-.78*l,dx,-l);q.strokeStyle='#a1d6a74f';q.lineWidth=.88;q.stroke();q.restore()
       }
     }
     tuft(7,83,16);tuft(9,111,55)
     // Let the staggered roots blend into the bank inside the cached texture.
     const fade=q.createLinearGradient(0,165,0,201)
     fade.addColorStop(0,'#fff');fade.addColorStop(.48,'#fffc');fade.addColorStop(.76,'#fff5');fade.addColorStop(1,'#fff0')
     q.globalCompositeOperation='destination-in';q.fillStyle=fade
     q.fillRect(-bankSidePad,0,bankWidth+2*bankSidePad,bankHeight+bankFootPad)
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
   function willow(length,lean,k){
     const tex=sheet(91,length+31,q=>{
      const at=u=>45+lean*u+6*sin(5*u+k)
      q.lineWidth=1;q.strokeStyle='#6f7545b8';q.beginPath()
      for(let j=0;j<=45;j++)q.lineTo(at(j/45),length*j/45)
      q.stroke()
      for(let j=0;j<length-3;j+=6+seed(j)*4){
       const u=j/length,dir=seed(j+2*k)>.5?1:-1,v=seed(j*.28),l=14+v*15-u*7
       q.save();q.globalAlpha=(.62+.34*v)*(.5+.5*step(u,0,.11));q.translate(at(u),j);q.scale(dir,1);q.rotate(-.04-.57*seed(j+k))
       const fill=q.createLinearGradient(0,0,0,l)
       fill.addColorStop(0,'#3d5633');fill.addColorStop(.63,v>.47?'#7c974d':'#587048');fill.addColorStop(1,v>.75?'#e6d689':'#bdc875')
       q.fillStyle=fill;q.beginPath();q.moveTo(0,0);q.bezierCurveTo(13,l*.22,7,l*.68,5,l);q.bezierCurveTo(5,l*.75,1,l*.39,0,0);q.fill()
       q.strokeStyle='#cdd99b66';q.lineWidth=.6;q.beginPath();q.moveTo(2,4);q.quadraticCurveTo(7,l*.44,5,l*.97);q.stroke();q.restore()
      }
     },1)
     twigs.push(tex)
   }
   willow(155,7,1);willow(207,-8,6);willow(182,12,3);return fronds=twigs
  }
  // Depth falls away across the shallows. Build a single watercolour sheet
  // in the actual uneven basin, never a dark opaque silhouette at the bank.
  const dayWater=.26,nightWater=.71
  function glaze(L){
   if(water)return water
   return water=sheet(356,356,c=>{
    // Softer green on the sandbar. Deeper blue pools are asymmetric so
    // that the blue stays visible even underneath the evening reflection.
    c.fillStyle='#428983';c.fillRect(0,0,356,356)
    wash(c,173,184,171,172,'#103d65',.99)
    wash(c,210,212,115,87,'#0b284c',.88)
    wash(c,123,142,97,121,'#176874',.91)
    wash(c,143,156,58,90,'#459d96',.51)
    wash(c,226,83,140,54,'#98c2a1',.58)
    wash(c,66,247,71,65,'#aec0a6',.61)
    for(let i=0;i<98;i++)wash(c,seed(i)*356,seed(9*i)*356,5+seed(i-4)*46,.5+seed(i)*2.3,'#d4edda',.04+.13*seed(i+4))
    const edge=sheet(356,356,q=>{
     // Opacity builds up inward, with almost no ink at the shoreline.
     // Each ring follows waterD. Reuse angular basis across the contours.
     const angles=Array.from({length:96},(_,j)=>{
      const a=j*PI/48
      return {x:cos(a),y:sin(a),bend:.03*sin(3*a)+.024*cos(7*a)+.009*sin(17*a)}
     })
     q.fillStyle='#000'
     for(let ring=0;ring<32;ring++){
      const radius=1.04-ring*.018
      q.globalAlpha=.008+.12*step(ring,1,18)
      q.beginPath()
      for(const {x,y,bend} of angles){
       const d=radius+bend*step(ring,0,16)
       let k=d
       for(let n=0;n<2;n++)k+=d-Forest.World.waterD(L.cx+L.ru*x*k,L.cy+L.rv*y*k)
       q.lineTo(178+155*x*k,178+155*y*k)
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
  // Paint the shallows in world space. The shore is star-shaped around
  // the lake centre, but its radius varies with the actual walk mask.
  // During spring thaw both layers can be visible in the same frame.
  let margins,frost
  let pending
  function warm(sc,s,until){
   return !sc.assets.lakeFloor||!afloat(s)||!!shoreline(sc,Forest.World.LAKE,Forest.Environment.season(s),until)
  }
  function shoreline(sc,L,season,until){
   const G=sc.assets
   if(!G?.lakeFloor)return null
   const cold=season==='winter',fall=season==='autumn',spring=season==='spring'
   const plant=cold?null:sc.sa?.('fern1')||G.fern1,cache=cold?frost:margins
   if(cache?.pack===G&&cache.plant===plant&&cache.season===season)return cache.image
   if(pending?.pack!==G||pending.plant!==plant||pending.season!==season)
    pending={pack:G,plant,season,job:paintShore(sc,L,season,plant,cold,fall,spring)}
   const result=advance(pending.job,until)
   if(!result)return null
   pending=null
   if(cold)frost=result
   else margins=result
   return result.image
  }
  function* paintShore(sc,L,season,plant,cold,fall,spring){
   const G=sc.assets
   const ferns=cold?[]:Array.from({length:6},(_,n)=>sc.sa?.('fern'+(n+1))||G['fern'+(n+1)])
   const [shade,middle,tip]=cold?['#768389','#aba28c','#fffcf3']:fall?['#706044','#b68745','#f0cb7e']:
    spring?['#526c4b','#8da963','#d8dc89']:['#30554a','#698953','#b7c778']
   // full이 아니면 모래·물·돌 없이 풀과 꽃만 그린다(front가 생물 발치를 덮을 때 쓴다).
   function* paint(q,wash,full){
    q.translate(360,360)
    const rim=a=>{
     const u=cos(a),v=sin(a)
     let k=1
     for(let i=0;i<5;i++)k+=L.edge-Forest.World.waterD(L.cx+L.ru*k*u,L.cy+L.rv*k*v)
     return [264*k*u,264*k*v]
    }
    // A brush along the tangent gives the coves broad sand flats and
    // the steeper banks a narrow mossy lip. Keep breaks in the pigment.
    for(let i=0;full&&i<192;i++){
     if(i%8===0)yield
     const a=i*PI/96,[x,y]=rim(a),[nx,ny]=rim(a+.015)
     const shoal=(1+cos(a*4-1.6+.46*sin(a*7)))*.5
     const wet=.5+.5*sin(a*7+.75*cos(a*3)),n=seed(i),depth=12+20*shoal
     // The leaf boat can dock at either side or on the northern bank.
     const landing=!cold&&(y<0&&Math.abs(x)<65||Math.abs(y)<65)
     q.save();q.translate(x,y);q.rotate(Math.atan2(ny-y,nx-x))
     if(landing){
      const reach=1-step(Math.min(Math.abs(x),Math.abs(y)),4,65)
      wash(q,0,0,30,41,'#519394',.23*reach)
      wash(q,0,-9,24,31,'#76aaa3',.19*reach)
      wash(q,0,-29+n*7,22,9,'#e2cfaa',.29*reach)
      if(n<.73)wash(q,2,-16*n,12,1.6,'#fffae1',.52)
      q.globalAlpha=1-.84*reach
     }
     q.globalAlpha*=(cold?.46:.80)*(.68+.32*sin(a*11)+.22*n)
     wash(q,0,18,28,depth+25,cold?'#829eaa':'#418f88',.13+.11*wet)
     wash(q,0,7,19,12,cold?'#9eb4bf':'#406e61',.08+.17*wet)
     wash(q,0,-25,31,31+n*36,cold?'#a3b8c3':middle,.04+.06*wet)
     wash(q,0,-9,28,depth+6,cold?'#fcffff':'#f1d5a4',.28+.50*shoal)
     wash(q,0,2+n*3,15,2+n*5,cold?'#ffffff':'#fff3d1',.15+.28*shoal)
     if(n>.38)wash(q,0,10+n*5,7+n*9,1.2,'#faffed',.32)
     for(let j=0;j<8;j++){
      const z=i*31+j,r=seed(z+11),v=seed(z+71)
      dot(q,18*(v-.5),5-depth*seed(z),.45+1.4*r,.38+.54*r,r>.64?shade:'#fffcef',.07+.18*v)
     }
     q.restore()
    }
    // Alternate banks of low ground cover with open landings. Keep stones
    // in small families and fan the blades out from a common, shaded root.
    const beds=[[-2.42,.42,1],[-1.86,.17,.68],[-.82,.31,.88],[-.28,.10,.42],
     [.43,.22,.63],[.88,.36,1],[1.56,.12,.48],[2.11,.31,.86],[2.69,.12,.54],[3.41,.08,.51]]
    const roots=[]
    for(const [i,[a,arc,size]] of beds.entries()){
     const count=Math.ceil(arc*31)
     for(let j=0;j<=count;j++){
      const k=57*i+j,t=j/count*2-1,b=a+arc*t+.038*(seed(k)-.5)
      const [x,y]=rim(b),r=(.54+.46*cos(t*1.57))*size*(.69+.65*seed(k+42))
      if(cold&&seed(k+6)<.44)continue
      const d=5+seed(k+24)*50*r,px=x+d*cos(b),py=y+d*sin(b)
      wash(q,x,y,49*r,29*r,cold?'#9cacb7':'#497160',.38)
      wash(q,px,py,85*r,47*r,middle,cold?.15:.37)
      wash(q,px,py,44*r,13*r,shade,cold?.10:.35)
      roots.push({x,y,r,px,py,k,i,j})
     }
    }
    const sprig=(cell,x,y,w,flip)=>{
     if(!G.bambooUnderstory||cold||!w)return
     q.save();q.translate(x,y);q.scale(flip?-1:1,.87);q.globalAlpha*=fall?.42:.86
     q.drawImage(G.bambooUnderstory,cell%3*320,Math.floor(cell/3)*320,320,320,-w/2,-w*.87,w,w)
     q.restore()
    }
    for(const {x,y,px,py,k,r,i,j,count} of roots.sort((a,b)=>a.py-b.py)){
     yield
     if(!cold){
      const fern=ferns[Math.floor(seed(k+2)*6)]
      if(fern&&seed(k+4)>.34)art(q,fern,px,py-12*r,126*r,.65)
      sprig([0,1,2,4,5][k%5],px,py,62*r,k%2)
      sprig(2,px-14*r,py+3,40*r,k%3)
     }
     if(!cold&&j%4===2){
      // A few loose sprays catch the light beyond the dense shore leaves.
      for(let p=0;p<8;p++){
       const id=k*12+p,height=(18+33*seed(id))*r,dx=(seed(id+17)-.5)*height
       const ox=px+r*18*(seed(id+6)-.5),oy=py+2,ex=ox+dx,ey=oy-height
       q.strokeStyle=middle;q.lineWidth=.72*r;q.globalAlpha=.78
       q.beginPath();q.moveTo(ox,oy);q.quadraticCurveTo(ox,oy-height*.74,ex,ey);q.stroke()
       const col=fall?'#d7903e':spring?'#f8dbbe':i%2?'#fff9df':'#9282ab'
       for(let l=0;l<7;l++){
        const fx=ex+3*r*cos(l*2.4),fy=ey+r*(4*sin(l*2.4)+.7*l)
        dot(q,fx,fy,2.1*r,1.64*r,col)
        dot(q,fx-.3,fy-.8,1.3*r,.96*r,'#fffdec',.79)
       }
      }
      q.globalAlpha=1
     }
     const length=(cold?17:30)*r
     wash(q,x,y+1,28*r,7*r,shade,cold?.12:.46)
     for(let m=0;m<(cold?7:25);m++){
      const z=k*41+m,u=seed(z+19)*2-1,h=length*(.28+seed(z+13)*.87)
      const sx=x+u*r*12,sy=y+5*seed(z),dx=h*(u*.81+.19)
      q.fillStyle=[shade,middle,tip][m%3];q.globalAlpha=.48+seed(z+1)*.42
      q.beginPath();q.moveTo(sx,sy)
      q.quadraticCurveTo(sx+dx*.19,sy-h*.79,sx+dx,sy-h)
      q.quadraticCurveTo(sx+dx*.34+1.8*r,sy-h*.84,sx+1.3*r,sy);q.fill()
      if(!cold&&m%7===0&&j%3===1){
       const bloom=fall?'#f3c068':i%3===1?'#aca0c7':'#fff9db'
       for(let l=0;l<5;l++)dot(q,sx+dx+2*r*cos(l*2.5),sy-h-1.4*l*r,1.65*r,1.19*r,bloom)
      }
     }
     q.globalAlpha=1
     if(!cold&&k%3)wash(q,x,y+5,23*r,1.45,'#fff9d8',.61)
    }
    yield
    // Break up the sandy gaps with scattered sedges and silt. Thin
    // horizontal marks stay on the water side of the three landing sites.
    if(!cold){
     for(const [i,a] of [0,-PI/2,PI].entries()){
      const [x,y]=rim(a)
      for(let j=0;j<21;j++){
       const k=i*39+j,u=seed(k+82)-.5,v=seed(k+53)
       const sx=x+u*(i===1?92:48),sy=y+v*(i===1?27:68)-(i===1?11:34)
       wash(q,sx,sy,4+seed(k+98)*13,.64+seed(k+18)*.98,j%4?'#fffde5':'#356964',.22+.23*seed(k+12))
      }
     }
     for(const [i,a] of [-2.93,-2.06,-1.68,-1.33,-.39,.14,.72,1.38,1.67,2.51,3.01].entries()){
      const [x,y]=rim(a),r=.68+.45*seed(i+38),u=cos(a),v=sin(a)
      for(let j=0;j<5;j++){
       const k=i*41+j,d=21+seed(k+12)*34,t=(seed(k+4)-.5)*66
       const px=x+u*d+v*t,py=y+v*d-u*t,w=(33+seed(k+7)*39)*r
       wash(q,px,py,w,.38*w,middle,.20)
       wash(q,px,py,.41*w,.13*w,shade,.14)
       sprig(j%2?2:5,px,py,w,k%2)
       if(j===2&&ferns[i%6])art(q,ferns[i%6],px,py-w*.19,1.77*w,.62)
       if(j%2&&G.bank_pebble)art(q,G.bank_pebble,px-8,py+1,11*r,.73)
      }
     }
    }
    // Keep the larger rocks on the exposed ends of the banks, clear of
    // the three landings. Vary their weight and bury the bases in water.
    if(full)for(const [i,[a,size]] of [[-2.15,1.05],[-1.21,.85],[-.48,.67],[.26,.83],[1.27,.62],[1.87,1],[2.88,.72]].entries()){
     const [x,y]=rim(a),dir=i%2?-1:1
     for(let j=0;j<5;j++){
      const w=[36,24,12,16,8][j]*size,sx=x+[0,15,-17,23,-24][j]*size*dir,sy=y+[0,5,7,11,8][j]*size
      const rock=j===0?G['bank_mossy-stone']:j===1?G['bank_river-stone']:G.bank_pebble
      wash(q,sx,sy+1,w*.79,w*.21,'#274946',cold?.18:.60)
      if(rock)art(q,rock,sx,sy-w*.14,w,cold?.62:.94)
      if(cold)wash(q,sx,sy-w*.24,w*.5,w*.21,'#ffffff',1)
      else wash(q,sx+2,sy+w*.08,w*.78,1.6,'#fffbe4',.81)
     }
    }
    // Fade any outer brush tails before the texture boundary.
    const fade=q.createRadialGradient(0,0,300,0,0,359)
    fade.addColorStop(0,'#000');fade.addColorStop(1,'#0000')
    q.globalCompositeOperation='destination-in';q.fillStyle=fade;q.fillRect(-360,-360,720,720)
   }
   const scale=cold?1:1.5,image=ForestEffects.canvas(720*scale,720*scale),q=image.getContext('2d')
   q.scale(scale,scale)
   yield* paint(q,wash,true)
   return {plant,pack:G,season,image,paint}
  }
  // 물가의 풀과 꽃만 따로 그린 장. 바닥에 구운 것과 같은 자리·같은 붓이다.
  function front(sc,s){
   if(!afloat(s)||sc.camera.overview||sc.camera.z<.62)return null
   const season=Forest.Environment.season(s)
   shoreline(sc,Forest.World.LAKE,season)
   if(!margins?.paint||margins.season!==season)return null
   return margins.front??=sheet(720,720,q=>advance(margins.paint(q,()=>{},false)),1.5)
  }
  // 화면의 네모(x,y,width,height)에 놓인 풀을 q의 (0,0,size,size)에 옮겨 그린다.
  function frontAt(q,leaves,x,y,width,height,w,h,size){
   const L=Forest.World.LAKE,k=leaves.width/720,ux=264/(L.ru*w),uy=264/(L.rv*h)
   q.drawImage(leaves,((x-L.cx*w)*ux+360)*k,((y-L.cy*h)*uy+360)*k,width*ux*k,height*uy*k,0,0,size,size)
  }
  // Match the visibility envelope to the actual brush, including the
  // feathered outer rim when only a sliver of bank is in the viewport.
  const bankRadius=360/264
  function paintEdge(c,L,w,h,edge){
   if(edge){
    const a=L.ru*w*bankRadius,b=L.rv*h*bankRadius
    c.drawImage(edge,L.cx*w-a,L.cy*h-b,2*a,2*b)
   }
  }
  function winterEdge(sc,c,w,h,amount){
   const L=Forest.World.LAKE
   c.save();c.globalAlpha*=amount;paintEdge(c,L,w,h,shoreline(sc,L,'winter'));c.restore()
  }
  function paintGlaze(c,L,w,h,opacity,edge){
   c.save();paintEdge(c,L,w,h,edge)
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
   const image=sc.featherTerrain(floor,true,true),edge=shoreline(sc,Forest.World.LAKE,Forest.Environment.season(s))
   if(bed?.source===image&&bed.deep===deep&&bed.edge===edge)return bed.image
   const tile=ForestEffects.canvas(image.width,image.height),q=tile.getContext('2d')
   q.drawImage(image,0,0)
   const w=image.width/2.25,h=image.height/1.5
   q.translate(-1.05*w,.25*h)
   paintGlaze(q,Forest.World.LAKE,w,h,deep?nightWater:dayWater,edge)
   bed={source:image,deep,edge,image:tile}
   return tile
  }
  function ground(sc,c,w,h,s,cal,view,painted){
   sc.lakeHalo=null
   const L=Forest.World.LAKE
   if(view&&(view.x1<L.cx-L.ru*bankRadius||view.x0>L.cx+L.ru*bankRadius||view.y1<L.cy-L.rv*bankRadius||view.y0>L.cy+L.rv*bankRadius)||!afloat(s))return
   const p=ForestEffects.lakeLightProfile(s),m=ForestEffects.moonReflection(L,h)
   const t=Forest.Environment.dayTime(s),eve=twilight(s,cal)
   const night=s.previewTime?Number(['deep','night'].includes(s.previewTime)):pulse(t,590,654,1100,1150)
   // Hold the same value as the cached bed at both ends of the transition.
   const opacity=dayWater+(nightWater-dayWater)*night+.09*eve*(1-night)
   const strength=p.phase?Math.max(Math.min(1,p.moon**.61*1.12),eve*.73):0
   if(!painted)paintGlaze(c,L,w,h,opacity,shoreline(sc,L,Forest.Environment.season(s)))
   // The last glint extends below the disk by up to (274-51+1.4+1.14)*.77.
   if(strength<=.001||!visible(sc,m,176*sc.camera.scale))return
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
  // Start within the existing boughs. Alternate short groups with open water.
  const wisps=[[.30,.30,.31,.8],[.365,.28,.46,.91],[.40,.25,.36,.66],
   [.51,.17,.47,.82],[.56,.18,.32,.65],[.68,.17,.39,.72],
   [.73,.21,.52,.92],[.765,.27,.32,.66],[.865,.30,.44,.79],[.90,.33,.33,.51]]
  function branches(sc,c,s,cal,w,h,anchor,tree){
   const weight=summer(cal)
   if(!weight||sc.editing||!afloat(s)||Forest.World.waterD(tree.x,tree.y)>1.45)return
   const wind=s.settings.reducedMotion?0:Math.min(1,s.weather.wind/24+.14)
   const ink=willowArt(),phase=(sc.phase||0)*1.5
   c.save();c.translate(-w*anchor,-h);c.globalAlpha*=weight*.84
   for(let i=0;i<wisps.length;i++){
    const [x,y,length,alpha]=wisps[i],width=w*(.13+.043*seed(i+11))
    c.save();c.translate(w*x,h*y);c.globalAlpha*=alpha
    c.rotate((seed(i+27)-.5)*.116+wind*.064*sin(phase+x*4.7))
    c.drawImage(ink[i%3],-width*.5,0,width,h*length);c.restore()
   }
   c.restore()
  }
  function reed(sc,c,s,cal,height,p){
   const weight=summer(cal)
   if(!weight||sc.camera.overview||sc.camera.z<.68||sc.editing||!afloat(s))return
   const widthScale=height*.84/bankWidth,heightScale=height*.67/bankHeight
   c.save();c.globalAlpha*=weight*.63
   c.drawImage(bank(),-height*.47-bankSidePad*widthScale,-height*.66,
     (bankWidth+2*bankSidePad)*widthScale,(bankHeight+bankFootPad)*heightScale);c.restore()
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
  return {paper,winterEdge,ground,over,reflect,branches,reed,pad,wake,visit,rider,front,frontAt,warm}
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
   for(const p of frame.flora)if(p.id==='creek-touch-me-not')p.width*=p.side>0?1.08:1.37;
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
       // 흩어질 때는 달아나는 쪽을, 제자리로 돌아올 때는 돌아오는 쪽을 본다(꼬리 쪽으로 헤엄치지 않게).
       const turn=age<.55?(amt>.3?sign:0):amt>.05&&Math.abs(dx)>.002?-Math.sign(dx):0;
       if(turn&&p.face!==turn){p.angle=-p.angle;p.face=turn;}
       break;
      }
     }
    }
   }
  }
  // Let the underlying watercolour supply the shoreline. Add sand and a
  // few small clusters of stones on the inside of the broader bends.
  function bank(sc,c,w,h,g,season){
   if(season==='winter')return;
   const nodes=path(g),summer=season==='summer',fall=season==='autumn';
   const alpha=c.globalAlpha,stone=sc.assets.bank_pebble,moss=sc.assets['bank_mossy-stone'];
   const leaf=fall?'#c1aa70':summer?'#92ac72':'#b1c787';
   const open=p=>!g.fixtures.some(q=>dist(p,q)<.18||q.nodes?.some(n=>dist(p,n)<.115));
   const land=(p,side,offset)=>({x:p.x*w-p.uy*side*offset,y:p.y*h+p.ux*side*offset});
   function dab(p,rx,ry,angle,color,a){
    c.save();c.translate(p.x,p.y);c.rotate(angle);c.scale(1,ry/rx);
    wash(c,0,0,rx,color,alpha*a);c.restore();
   }
   c.save();
   // Arc length avoids a dark band where control points are close together.
   const length=nodes.at(-1).d;
   for(let d=.03;d<length;d+=.067){
    const p=sample(nodes,d),r=p.r*w,angle=Math.atan2(p.uy,p.ux);
    if(!open(p))continue;
    wash(c,p.x*w,p.y*h,1.15*r,summer?'#228b88':'#417f79',alpha*(summer?.27:.14));
    for(const side of [-1,1]){
     const edge=land(p,side,1.24*r);
     const depth=.5+.5*Math.sin(6*d+side*1.6);
     dab(edge,48,r*(.72+.42*depth),angle,leaf,.065+.09*depth);
     dab(land(p,side,.99*r),26,6,angle,'#637c63',.10);
    }
   }
   // Separate the shoals by open reaches. Select the gentler, concave bank
   // from the local change in tangent, even after the course is redrawn.
   for(const [i,x] of [.06,.69,1.43,2.05,2.78,3.21].entries()){
    const p=nodes.find(q=>q.x>=x);
    if(!p||!open(p))continue;
    const a=sample(nodes,p.d-.20),b=sample(nodes,p.d+.20);
    const turn=a.ux*b.uy-a.uy*b.ux;
    const side=Math.abs(turn)<.08?(i%2?1:-1):Math.sign(turn);
    const size=.72+.27*noise(i+21);
    for(let j=-5;j<=5;j++){
     const q=sample(nodes,p.d+j*.029*size),r=q.r*w;
     if(!open(q))continue;
     const strength=1-(j/6)**2,angle=Math.atan2(q.uy,q.ux);
     dab(land(q,side,r*1.17),25,6+15*strength,angle,'#efdfbc',.46*strength);
     dab(land(q,side,r*.86),17,3+3*strength,angle,'#fff9db',.39*strength);
    }
    for(let j=0;j<5;j++){
     const q=sample(nodes,p.d+[0,-.038,.046,.079,-.10][j]*size);
     if(!open(q))continue;
     const im=j===0&&i%2&&moss?moss:stone;
     if(!im)continue;
     const k=i*17+j,span=(j===0?25:j===1?17:7+6*noise(k))*size;
     const pos=land(q,side,q.r*w*(.85+.43*noise(k+8)));
     dab(pos,span*.72,span*.19,0,'#776f54',.33);
     c.save();c.translate(pos.x,pos.y);c.scale(j%2?-1:1,1);
     c.globalAlpha=alpha*(j<2?.86:.65);
     const height=span*im.height/im.width*.86;
     c.drawImage(im,-span*.5,-height*.73,span,height);c.restore();
    }
   }
   c.restore();
  }
  function ground(sc,c,w,h,s,cal,view){
   const W=Forest.World;
   if(editing(sc)||s.mode!=='game'||cal?.id==='winter'||W.streamIce(s)>0)return;
   // The stream renderer already painted solar glints under its liquid mask.
   const show=visits.get(sc);
   if(!show||show.t>6.7)return;
   const alpha=c.globalAlpha;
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
