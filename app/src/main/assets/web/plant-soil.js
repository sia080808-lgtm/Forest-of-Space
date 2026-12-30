/* Ground pigment is projected from live roots in world units, independent of the camera. */
(function(root){
 'use strict';
 const W=Forest.World,unit=n=>{const a=Math.sin(n*24.052+80.2)*3616.27;return a-Math.floor(a)};
 // Small watercolour stamps, shared across gardens. All distances are
 // measured in world units, so zoom and camera changes need no new ink.
 const palette={tree:[124,153,70],willow:[107,151,93],bamboo:[60,129,104],
  fern:[112,141,62],bank:[91,134,92],contact:[58,66,34],grass:[199,151,67]};
 const stamps=new Map();
 function stamp(kind){
  if(stamps.has(kind))return stamps.get(kind);
  const n=80,im=ForestEffects.canvas(n,n),c=im.getContext('2d');
  const pixels=c.createImageData(n,n),data=pixels.data;
  const [r,g,b]=palette[kind];
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
   const x=i/(n/2)-1,y=j/(n/2)-1,k=4*(j*n+i);
   const ripple=Math.sin(11*x+5*y)*Math.sin(13*y-2*x)+.5*Math.sin(27*x-21*y);
   const q=1-Math.hypot(x+.10*Math.sin(y*6),y+.115*Math.sin(5*x+.7))-.067*ripple;
   if(q<=0)continue;
   const grain=(unit(i+173*j)-.5)*24,light=grain+8*ripple+10*Math.sin(9*x-4*y);
   data[k]=r+light;data[k+1]=g+light;data[k+2]=b+.75*light;
   const edge=Math.min(1,6*(1-Math.max(Math.abs(x),Math.abs(y))));
   data[k+3]=Math.min(255,300*Math.pow(q,1.65)*(1+grain*.019)*edge);
  }
  c.putImageData(pixels,0,0);stamps.set(kind,im);
  return im;
 }
 function brush(g,x,y,rx,ry,kind,alpha,seed){
  const im=stamp(kind),dir=unit(seed)>.5?1:-1;
  g.save();g.translate(x,y);g.rotate((unit(seed+13)-.5)*.66);g.scale(dir*rx,ry);
  g.globalAlpha=alpha;g.drawImage(im,-1.3,-1.28,2.6,2.56);
  g.restore();
 }
 // Neighbourhoods use the same aspect as the world. Only roots within
 // one cell in each direction can contribute. No per-frame proximity work.
 function connect(rows){
  const cells=new Map(),span=.44;
  for(const p of rows){
   p.mass=Math.min(1,p.opacity/.27)*Math.min(1,p.r/.21);
   p.density=0;
   if(p.link)delete p.link;
   const ix=Math.floor(p.x/span),iy=Math.floor(p.y*1.6/span);
   for(let j=iy-1;j<=iy+1;j++)for(let i=ix-1;i<=ix+1;i++){
    const bucket=cells.get(j*256+i);
    if(!bucket)continue;
    for(const q of bucket){
     const dx=q.x-p.x,dy=1.6*(q.y-p.y),d2=(dx*dx+dy*dy)/(span*span);
     if(d2>=1)continue;
     const same=p.kind===q.kind;
     const influence=(1-d2)*(1-d2)*(same?1:.64);
     p.density+=q.mass*influence;q.density+=p.mass*influence;
     // Keep at most one short connecting swath per tuft.
     if(same&&p.kind==='grass'&&d2>.11&&d2<.93&&(!p.link||Math.abs(d2-.48)<Math.abs(p.link.d2-.48)))
      p.link={x:q.x,y:q.y,d2,mass:q.mass};
    }
   }
   const k=iy*256+ix;
   if(!cells.has(k))cells.set(k,[]);
   cells.get(k).push(p);
  }
  for(const p of rows)p.density=1-Math.exp(-p.density*.65);
  return rows;
 }
 // Tiny torn washes, fallen leaves and new shoots are scenery only.
 // Eight shared brushes per plant family bound memory even after division.
 const grains=new Map();
 function litter(kind,index){
  const key=kind+index;
  let tile=grains.get(key);
  if(tile)return tile;
  const seed=113*index+71*kind.length,grass=kind==='grass',bamboo=kind==='bamboo';
  const moss=kind==='fern',colors=grass?['#b18a51','#a27e43','#d7b56a','#f5deb0']:
   bamboo?['#617648','#657f6b','#ad9057','#d7bb78']:
   moss?['#597439','#7f923b','#859657','#c1be67']:['#696e3b','#9e7a3f','#95934a','#dbc177'];
  tile=ForestEffects.canvas(112,60);
  const c=tile.getContext('2d');
  c.translate(56,30);
  for(let i=0;i<67;i++){
   const n=seed+13*i,t=unit(n+2)*2-1;
   const x=t*(31+17*unit(n+6)),y=6*Math.sin(5*t+index)+(unit(n+1)+unit(n+7)-1)*18;
   const r=.4+unit(n+3)**3*(moss?5.5:3.3);
   c.globalAlpha=.18+.46*unit(n+4);c.fillStyle=colors[i%4];
   c.beginPath();c.ellipse(x,y,r,r*.51,unit(n+5)-.5,0,Math.PI*2);c.fill();
  }
  for(let i=0;i<(grass?32:moss?13:21);i++){
   const n=seed*7+i*19,t=unit(n+2)*2-1,x=t*39;
   const y=(unit(n)+unit(n+1)-1)*16+4*Math.sin(4*t);
   c.save();c.translate(x,y);c.rotate((unit(n+4)-.5)*(grass?.88:1.8));
   const length=(.6+unit(n+8))*(bamboo?9:grass?8:4.2),thick=moss?1.8:grass?.85:1.55;
   c.globalAlpha=.47+.49*unit(n+10);c.fillStyle=colors[(i+index)%4];
   c.beginPath();c.moveTo(0,0);
   c.quadraticCurveTo(length*.43,-thick,length,-1);
   c.quadraticCurveTo(length*.51,thick,0,0);c.fill();c.restore();
  }
  grains.set(key,tile);return tile;
 }
 // Small leaves need finer edges than a map-sized wash can provide.
 // Reuse the same stamps in every garden and let the camera cull them.
 const details=new WeakMap();
 function accent(art,kind,index){
  let sheet=details.get(art);
  if(!sheet)details.set(art,sheet=new Map());
  const key=kind+index;
  if(sheet.has(key))return sheet.get(key);
  const tile=ForestEffects.canvas(192,102),g=tile.getContext('2d');
  const grass=kind==='grass';
  g.globalAlpha=.64;g.drawImage(litter(kind,index),2,29,188,72);
  if(grass){
   // The sheltered shoots between mature clumps have short green blades.
   const h=49+index*4;
   g.globalAlpha=.95;
   g.drawImage(art,4,79-h,184,h);
   g.globalAlpha=.8;
   g.drawImage(art,index%2?82:8,45,96,42);
   g.globalCompositeOperation='source-atop';
   const tone=g.createLinearGradient(0,16,0,75);
   tone.addColorStop(0,'#e6cd9420');tone.addColorStop(1,'#76583265');
   g.fillStyle=tone;g.fillRect(0,0,192,102);
  }else{
   for(let i=0;i<4;i++){
    const n=index*61+i*17;
    const cell=[2,4,2,1][(i+index)%4];
    const k=(i===1?83:38+unit(n+9)*33);
    const x=34+i*37+unit(n+3)*11,y=63+unit(n+5)*23;
    g.save();g.globalAlpha=.64+unit(n+4)*.36;
    g.translate(x,y);if(n&1)g.scale(-1,1);
    g.drawImage(art,cell%3*320,Math.floor(cell/3)*320,320,320,-k*.5,-k*.82,k,k*.94);
    g.restore();
   }
  }
  sheet.set(key,tile);return tile;
 }
 function companions(rows,assets,cal,clear){
  const chosen=new Map();
  if(cal.id==='winter')return [];
  for(const p of rows){
   if(p.kind==='bamboo')continue;
   const seed=Math.round(313*p.x+p.y*641),grass=p.kind==='grass';
   const art=grass?assets.windMeadowGrassLow:assets.bambooUnderstory;
   const rich=p.density*p.mass;
   if(!art||rich<.12)continue;
   let x,y,w;
   if(grass){
    const q=p.link;
    if(!q||q.mass<.36)continue;
    const along=.36+.28*unit(seed+18);
    x=p.x+(q.x-p.x)*along;y=p.y+(q.y-p.y)*along;
    w=Math.min(.50,Math.sqrt(q.d2)*.44*(1.16+.55*rich));
   }else{
    x=p.x+(seed&1?1:-1)*Math.min(.23,p.r)*(.35+.51*unit(seed+52));
    y=p.y+(unit(seed+55)-.43)*Math.min(.145,p.d);
    w=(.155+.212*rich)*(.75+.48*unit(seed+62));
   }
   const cell=Math.floor(x*2.8)+256*Math.floor(y*4.48);
   if((chosen.get(cell)?.rich??0)>=rich||!clear({x,y}))continue;
   const image=accent(art,p.kind,seed&7);
   const h=w*(grass?.382:.332);
   chosen.set(cell,{image,x:x-w*.5,y:y-h*.72,w,h,rich,alpha:(.42+.56*rich)*(cal.id==='autumn'?.74:1)});
  }
  return [...chosen.values()];
 }
 function sites(s,cal){
  const F=Forest,G=F.Silvergrass,all=[];
  const put=(p,kind,r,d,opacity)=>all.push({x:p.x,y:p.y,kind,r,d,opacity});
  for(const t of F.Trees.active(s)){
   const k=F.Trees.kind(t.id),scale=F.Trees.coverScale(t);
   const r=(k==='zelkova'?.66:k==='willow'?.345:.413)*Math.sqrt(scale);
   put(t,k==='willow'?'willow':'tree',r,.46*r,.45);
  }
  if(W.areaOpen(s,'lower')){
   const life=F.BambooGrove.culmState(s);
   for(const {o} of F.BambooGrove.trunks(s)){
    if(life.gone.has(o.id)||life.fallen.has(o.id)||o.replantShoot!==undefined)continue;
    const r=(.25+.32*o.h)*(o.growthScale??1);
    put(o,'bamboo',r,r*.55,.39);
   }
   for(const t of s.world.bambooCycle?.young??[])if(!t.dormant){
    const size=Math.min(1,Math.max(0,(F.BambooGrove.cycleClock(s)-t.at)/F.BambooGrove.CYCLE.GROW));
    put({x:t.x,y:t.y+F.BambooGrove.YOUNG_ROOT_OFFSET},'bamboo',.14+.24*size,.08+.14*size,.15+.18*size);
   }
   for(const p of W.BambooFerns.all(s))if(!p.stored&&!p.dormant&&p.regrowAt==null){
    const k=[.33,.71,1,.65,.19,.12][W.BambooFerns.stage(p)];
    put(p,'fern',.175*k,.085*k,.29*k);
   }
  }
  if(W.areaOpen(s,'meadow')){
   const pools=F.MeadowPuddles.active(s),arch=W.meadowRuin(s),end=W.SOUTH_SCROLL_END;
   const blocks=F.meadowObstructions(s,pools,arch);
   const anchors=G.withReplanted(G.layout(G.meadowAnchors(false),cal.year,s.world.silvergrassWind,end),s,cal);
   const tufts=G.partForTrail(s,G.renderedTufts(anchors,cal,pools,blocks,G.active(s),end,undefined,s.world.wildPlants?.grass),blocks,arch);
   for(const t of tufts){
    const r=t.width*t.style.width*(t.low?1.2:1.56);
    put(t,'grass',r,r*.42,(t.low?.21:.32)*t.style.opacity);
   }
  }
  const ferns=W.areaOpen(s,'south')?F.SouthFerns.selectable(s):[];
  for(const p of ferns){
   const r=(p.size??64)/340*(p.growth??1);
   put(p,'fern',r*1.06,r*.485,.28*(p.weight??1));
  }
  for(const p of F.SouthFerns.mossPlants(s))if(p.fit){
   const r=(.092+.245*p.scale)*(.36+.64*p.growth);
   const site={x:p.x,y:p.y,kind:'fern',r,d:.42*r,opacity:.26*(1-.5*p.dry),mossRoot:true};
   all.push(site);
   if(W.areaOpen(s,'lakeshore'))site.damp=Math.max(0,Math.min(1,(2.22-W.waterD(p.x,p.y))/.97));
  }
  for(const p of s.patches)if(['moss','shade'].includes(F.Objects.kindOf(p.id)))put(p,'fern',.22,.128,.39);
  return all;
 }
 // Broad dry brush on paper and ragged pigment on established stands.
 const washes=new Map();
 function daub(kind,i){
  const key=kind+i;
  if(washes.has(key))return washes.get(key);
  const grass=kind==='grass',bare=kind==='paper';
  const tile=ForestEffects.canvas(176,88),g=tile.getContext('2d');
  const ink=bare?['#a7a373','#838760','#eacc8e','#fffbed','#fffbdb']:
   grass?['#9b7844','#a78a4e','#b9a059','#edd58d','#ffefc9']:
   kind==='bamboo'?['#53603f','#697b50','#919658','#aaba73','#e1d190']:
   ['#697749','#798b48','#97a257','#c8cb6d','#e5d28a'];
  const v=t=>unit(t+i*133.18);
  for(let j=0;j<27;j++){
   const n=j*13,t=v(n)-.5,a=16+v(n+1)*31,b=(bare?1.2:3)+v(n+2)*(bare?6:11);
   g.save();g.translate(88+t*86,43+Math.sin(6*t+i)*5+(v(n+4)-.5)*19);
   g.rotate((v(n+6)-.5)*.41);
   g.scale(a,b);
   const color=ink[(j+1)%5],gradient=g.createRadialGradient(0,0,0,0,0,1);
   gradient.addColorStop(0,color+'cb');gradient.addColorStop(.6,color+'5c');gradient.addColorStop(1,color+'00');
   g.fillStyle=gradient;g.globalAlpha=bare?.48:.66;g.fillRect(-1,-1,2,2);g.restore();
  }
  for(let j=0;j<(bare?68:205);j++){
   const n=j*29,t=v(n+2)-.5;
   const x=88+t*131,y=47+9*Math.sin(t*6+i)+(v(n+3)+v(n+4)-1)*(bare?9:20);
   const r=.18+v(n+1)**3*(bare?14:6),tilt=.23*Math.cos(t*6+i);
   g.beginPath();g.ellipse(x,y,r,bare?.08*r:.43*r,tilt+(v(n+8)-.5)*(bare?.12:1.15),0,Math.PI*2);
   g.fillStyle=ink[j%5];g.globalAlpha=(.16+.74*v(n+5))*(bare?.35:1);g.fill();
  }
  washes.set(key,tile);return tile;
 }
 function glaze(g,x,y,r,kind,seed,alpha){
  g.save();g.translate(x,y);g.rotate(-.12+(unit(seed+43)-.5)*(kind==='paper'?.19:.54));
  g.globalAlpha=alpha;g.scale(unit(seed+92)>.5?1:-1,1);
  g.drawImage(daub(kind,seed&3),-r,-r*.45,r*2,r*.9);g.restore();
 }
 function backdrop(c,b,px,py){
  for(let j=Math.floor(b.y0*4)-1;j<=b.y1*4+1;j++)for(let i=Math.floor(b.x0*2)-1;i<=b.x1*2+1;i++){
   const seed=i*1825+137*j;
   const x=((i+unit(seed+488))*.5-b.x0)*px,y=((j+unit(seed+191))*.25-b.y0)*py;
   glaze(c,x,y,px*(.39+.46*unit(seed+88)),'paper',seed,.32+.43*unit(seed+1));
  }
 }
 function texture(sc,s,cal){
  const b=W.viewBounds(s),cycle=s.world.bambooCycle;
  // The stage clock samples growth. Drag previews must not dirty the saved wash.
  const key=[s.deviceId,s.layoutRevision,cal.id,cal.year,Math.floor(cal.into/120),
   b.x0,b.x1,b.y0,b.y1,cycle?.fallen?.length,cycle?.gone?.length,cycle?.young?.length,s.world.trees?.length,
   Forest.Silvergrass.waitingCount(s)].join('|');
  const old=sc.rootWash;
  if(old?.key===key)return old;
  const px=144,py=px*1.6,dx=b.x1-b.x0,dy=b.y1-b.y0;
  const image=old?.image||ForestEffects.canvas(Math.ceil(dx*px),Math.ceil(dy*py));
  if(image.width!==Math.ceil(dx*px)||image.height!==Math.ceil(dy*py)){image.width=Math.ceil(dx*px);image.height=Math.ceil(dy*py)}
  const c=image.getContext('2d'),rows=connect(sites(s,cal));
  const F=Forest,G=F.Silvergrass,meadow=W.areaOpen(s,'meadow');
  const pools=meadow?F.MeadowPuddles.active(s):[],arch=meadow?W.meadowRuin(s):null;
  const boxes=meadow?F.meadowObstructions(s,pools,arch):[];
  const north=W.areaOpen(s,'lower')?F.bambooFootprints(s):[];
  const obstacles=F.SouthFerns.obstructions(s,{},null,null,W.travelBounds(s));
  const clear=p=>{
   if(p.y>W.SOUTH_STREAM.end&&meadow)
    return !G.archGap(p,arch)&&!pools.some(q=>G.nearBank(p,q))&&!G.contact(p,boxes);
   if(p.y>1.42&&p.y<=W.SOUTH_STREAM.end&&W.inStream(s,p))return false;
   if(p.y<-.25)return !north.some(q=>W.inside(s,p,q));
   return !obstacles.some(q=>W.inside(s,p,q))&&!W.inWater(s,p);
  };
  c.save();c.clearRect(0,0,image.width,image.height);backdrop(c,b,px,py);
  for(const p of rows){
   const x=(p.x-b.x0)*px,y=(p.y-b.y0)*py,seed=Math.round(313*p.x+p.y*641);
   const size=p.kind==='fern'?.74+.37*p.density:1+.08*p.density;
   const alpha=p.opacity*(.42+.13*p.density);
   if(p.mass>.19){
    const rich=p.density*p.mass,kind=p.kind==='grass'?'grass':p.kind==='bamboo'?'bamboo':'fern';
    const r=px*p.r*(1.18+.64*p.density);
    glaze(c,x,y,r,kind,seed,(.18+.41*rich)*p.mass);
    if(rich>.21)glaze(c,x+(unit(seed+31)-.5)*r,y+(unit(seed+71)-.5)*r*.48,r*.78,kind,seed+19,.49*rich);
   }
   if(p.mossRoot){
    // Broken strokes of cooler earth connect the wettest roots, leaving
    // open paper between isolated plants. No extra tick or light source.
    const wet=p.damp||0;
    brush(c,x,y,p.r*px*size,p.d*py*size,'fern',alpha*(.55-.38*wet),seed);
    if(wet>0)brush(c,x+.31*p.r*px,y,p.r*px*1.35,p.d*py*1.27,'bank',alpha*1.24*wet,seed+11);
   }else brush(c,x,y,p.r*px*size*1.95,p.d*py*size*1.64,p.kind,alpha,seed);
  }
  // Dry paper showing through moss. Break up the edge along the grain.
  for(const p of rows){
   if(p.mass<.29||p.density<.08)continue;
   const seed=Math.round(719*p.x+559*p.y);
   const t=unit(seed+81),x=(p.x-b.x0+.72*p.r*(unit(seed+112)-.5))*px,y=(p.y-b.y0+p.d*(unit(seed+29)-.5))*py;
   const r=px*p.r*(.94+.42*t);
   c.globalCompositeOperation='destination-out';
   glaze(c,x+.6*r,y+.23*r,r*1.45,'paper',seed,.46*p.mass);
   c.globalCompositeOperation='source-over';
   if(t>.40)glaze(c,x-r*.44,y+.25*r,r*1.43,p.kind==='grass'?'grass':'fern',seed,.45*p.mass);
  }
  if(W.areaOpen(s,'lakeshore')&&cal.id!=='winter'&&sc.assets.bambooUnderstory){
   // Follow the west bank in world units. Use the same contour as the
   // lake, and keep water, resting places and player objects clear.
   const L=W.LAKE;
   for(let i=0;i<19;i++){
    const a=(i-9)*.105,co=Math.cos(a),si=Math.sin(a);
    let k=1;
    for(let n=0;n<4;n++)k+=L.edge-W.waterD(L.cx-L.ru*k*co,L.cy+L.rv*k*si);
    const island=.5+.5*Math.sin(1.21*i+.6);
    if(island<.22||Math.abs(si)<.10)continue;
    const q={x:L.cx-L.ru*k*co-.17-.22*unit(i+1),y:L.cy+L.rv*k*si};
    if(!clear(q)||W.waterD(q.x,q.y)<1.13)continue;
    const x=(q.x-b.x0)*px,y=(q.y-b.y0)*py;
    const span=px*(.26+island*.19);
    brush(c,x,y,span*.78,span*.34,'bank',.13+.22*island,i*13);
    const art=sc.assets.bambooUnderstory;
    c.globalAlpha=.88;
    c.drawImage(accent(art,'fern',i&7),x-span*.5,y-span*.35,span,span*.48);
    const blade=span*(.49+.31*unit(i*4));
    c.globalAlpha=.61+.36*island;
    c.drawImage(art,320,0,320,320,x-.22*blade,y-blade*.67,blade,blade*.76);
    if(island>.6)c.drawImage(art,320,320,320,320,x-.65*blade,y-blade*.39,blade*.72,blade*.55);
   }
  }
  for(const p of rows){
   const x=(p.x-b.x0)*px,y=(p.y-b.y0)*py,seed=Math.round(313*p.x+p.y*641);
   if(p.density<.1||p.mass<.41)continue;
   const span=px*Math.min(.54,p.r*1.45);
   c.globalAlpha=.26+.52*p.density;
   c.drawImage(litter(p.kind,seed&7),x-span*.5,y-span*.24,span,span*.52);
  }
  // Static contact marks belong to the ground. Moving fronds still use
  // their individual wind transforms, silhouettes and touch targets.
  for(const p of rows){
   if(p.kind==='tree'||p.kind==='willow'||p.kind==='bamboo'&&globalThis.ForestSeasonalLight?.project)continue;
   const x=(p.x-b.x0)*px,y=(p.y-b.y0)*py;
   const w=px*(p.kind==='bamboo'?Math.min(.29,.61*p.r):p.kind==='grass'?.85*p.r:1.32*p.r);
   if(p.mossRoot){
    const span=w*.56;
    c.globalAlpha=.23*p.mass;
    c.drawImage(stamp('contact'),x-span*.5,y-span*.08,span,span*.16);
    continue;
   }
   c.globalAlpha=p.kind==='bamboo'?.47:p.kind==='grass'?.58*p.mass:.37*p.mass;
   c.drawImage(stamp('contact'),x-w*.5,y-w*.135,w,w*.27);
  }
  c.restore();
  const accents=companions(rows,sc.assets,cal,clear);
  return sc.rootWash={image,key,b,accents};
 }
 function paint(sc,c,w,h,s,cal,view){
  const base=sc.assets.gardenWide;
  view??=W.viewBounds(s);
  const layer=texture(sc,s,cal),fade=Math.max(0,Math.min(1,((sc.camera?.z??1)-.38)*3.4));
  // Share the existing screen cache. Live fronds are drawn afterwards.
  const draw=(ink,px,py)=>paintGround(ink,w,h,!px?view:{
   x0:view.x0-px/w,y0:view.y0-py/h,x1:view.x1+px/w,y1:view.y1+py/h
  },base,layer,fade,cal,sc.visibleCrop);
  if(sc.soilPair&&c.globalAlpha===1&&c.globalCompositeOperation==='source-over')
   sc.soilPair(c,layer,fade,draw,base,'roots');
  else draw(c);
 }
 function paintGround(c,w,h,view,base,layer,fade,cal,crop){
  c.save();
  for(let j=Math.floor((view.y0+.25)/1.5);j<=(view.y1+.25)/1.5;j++)
   for(let i=Math.floor((view.x0+.25)/1.5);i<=(view.x1+.25)/1.5;i++){
    const x=-.25+1.5*i,y=-.25+1.5*j,mx=Math.abs(i%2),my=Math.abs(j%2);
    c.save();c.translate((x+1.5*mx)*w,(y+1.5*my)*h);c.scale(mx?-1:1,my?-1:1);
    // A changing zoom bypasses the screen cache. Submit only the visible
    // portion of each reflected paper tile, including the padded cache edge.
    const tile=ForestEffects.staticTexture(c,base,1.5*w,1.5*h);
    if(crop)crop(c,tile,-.35,-.35,1.5*w+.7,1.5*h+.7);
    else c.drawImage(tile,-.35,-.35,1.5*w+.7,1.5*h+.7);
    c.restore();
   }
  {
   const {image,b,accents}=layer,dx=b.x1-b.x0,dy=b.y1-b.y0;
   const x=Math.max(b.x0,view.x0-.05),y=Math.max(b.y0,view.y0-.05),a=Math.min(view.x1+.05,b.x1)-x,d=Math.min(view.y1+.05,b.y1)-y;
   const parent=c.globalAlpha;
   c.globalAlpha*=cal.id==='winter'?.26:.56;
   if(a>0&&d>0)c.drawImage(image,(x-b.x0)*image.width/dx,(y-b.y0)*image.height/dy,a*image.width/dx,d*image.height/dy,x*w,y*h,a*w,d*h);
   if(fade>0)for(const p of accents){
    if(p.x>view.x1||p.x+p.w<view.x0||p.y>view.y1||p.y+p.h<view.y0)continue;
    c.globalAlpha=parent*p.alpha*fade;
    c.drawImage(p.image,p.x*w,p.y*h,p.w*w,p.h*h);
   }
  }
  c.restore();
 }
 root.ForestPlantSoil={paint,sites,connect};
})(globalThis);
