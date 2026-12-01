(function(){
 const basePad=36,rad=Math.PI/180;
 const shapes={
  zelkova:{
   fullEdge:true,size:[288,166],limit:[.62,.685],rise:.83,release:1.42,rebound:.18,flutter:0,
   tips:[
    {parent:1,end:[19,92],lag:.105,gain:1},
    {parent:2,end:[280,84],lag:.12,gain:1},
   ],
   limbs:[
    {p:[155,83],c:[149,29],r:[94,62],delay:0,soft:1.0,gust:4.5},
    {p:[137,111],c:[63,81],r:[94,43],delay:.17,soft:1.25,gust:7.3},
    {p:[172,104],c:[228,62],r:[76,52],delay:.29,soft:1.30,gust:7.0},
   ],
  },
  cherry:{
   size:[320,224],limit:[.58,.645],rise:.42,release:.79,rebound:.53,flutter:.20,
   tips:[
    {parent:0,start:[187,60],end:[162,28],width:25,lag:.14,gain:.86},
    {parent:1,start:[101,124],end:[15,119],width:24,lag:.22,gain:.83},
    {parent:1,start:[99,132],end:[61,137],width:15,lag:.25,gain:.81},
    {parent:2,start:[251,97],end:[303,104],width:23,lag:.20,gain:.84},
   ],
   limbs:[
    {p:[202,92],c:[179,39],r:[81,46],delay:0,soft:1.6,gust:10.5},
    {p:[143,151],c:[70,111],r:[90,58],delay:.12,soft:1.65,gust:8.7},
    {p:[205,111],c:[260,85],r:[72,59],delay:.25,soft:2.25,gust:12.1},
   ],
  },
 };
 const unit=x=>Math.min(1,Math.max(0,x));
 function smooth(a,b,x){const q=unit((x-a)/(b-a));return q*q*(3-2*q);}
 function angles(shape,wind,t){
  const steady=smooth(5,42,wind),pressure=smooth(40,70,wind);
  return shape.limbs.map(({delay,soft,gust},index)=>{
   const age=t-4.15-delay,release=age-shape.rise;
   const bend=smooth(0,shape.rise,age)*(1-smooth(0,shape.release,release));
   const pulse=(start,peak,end)=>smooth(start,peak,release)*(1-smooth(peak,end,release));
   const recoil=shape.rebound*pulse(shape.release*.81,shape.release*1.31,shape.release*1.97);
   const after=index===0?0:shape.flutter*pulse(shape.release*1.75,shape.release*2.18,shape.release*2.85);
   const response=bend-recoil+after;
   const breeze=Math.sin((t-delay*2.1)*Math.PI/2)+.12*Math.sin((t-delay)*Math.PI);
   return rad*(steady*(1-pressure*.74)*soft*breeze+pressure*gust*response);
  });
 }
 function tipStrength({start,end,width},x,y){
  const vx=end[0]-start[0],vy=end[1]-start[1],len=Math.hypot(vx,vy);
  const dx=x-start[0],dy=y-start[1];
  const progress=(dx*vx+dy*vy)/(len*len);
  const across=Math.abs(dx*vy-dy*vx)/len;
  return smooth(.03,.88,progress)*(1-smooth(1.04,1.27,progress))*(1-smooth(width*.60,width,across));
 }
 const atlases=new WeakMap();
 function source(atlas,cell,shape,w=atlas.width/2,h=atlas.height/2){
  let seasons=atlases.get(atlas);
  if(!seasons){seasons=new Map();atlases.set(atlas,seasons);}
  const key=cell+':'+w;
  if(seasons.has(key))return seasons.get(key);
  const nativeW=atlas.width/2,nativeH=atlas.height/2;
  const cv=new OffscreenCanvas(w,h);
  const gfx=cv.getContext('2d',{willReadFrequently:true});
  gfx.drawImage(atlas,(cell%2)*nativeW,Math.floor(cell/2)*nativeH,nativeW,nativeH,0,0,w,h);
  const pixels=gfx.getImageData(0,0,w,h).data;
  const components=shape.limbs.length+shape.tips.length;
  const field=new Float32Array(w*h*components*2);
  const [sw,sh]=shape.size;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const srcX=x/w*sw,srcY=y/h*sh;
   if(shape.fullEdge){
    const left=1-smooth(110,153,srcX),right=smooth(159,203,srcX);
    const center=1-left-right;
    const edge=smooth(17,58,Math.abs(srcX-150));
    const height=1-smooth(98+18*edge,124+3*edge,srcY);
    const leftTail=1-smooth(55,111,srcX),rightTail=smooth(194,235,srcX);
    const offset=(y*w+x)*components*2;
    const force=(slot,parent,weight)=>{
     const q=shape.limbs[parent].p;
     const px=q[0]*w/sw,py=q[1]*h/sh;
     const release=smooth(3,19,Math.hypot(srcX-q[0],srcY-q[1]));
     field[offset+slot*2]=(py-y+.055*w*release)*weight*height*release;
     field[offset+slot*2+1]=(x-px)*weight*height*release;
    };
    force(0,0,center);
    force(1,1,left*(1-leftTail));
    force(2,2,right*(1-rightTail));
    force(3,1,left*leftTail);
    force(4,2,right*rightTail);
    continue;
   }
   const lower=1-smooth(...shape.limit,y/h);
   const base=shape.limbs.map(({c,r})=>{
    const distance=Math.hypot((srcX-c[0])/r[0],(srcY-c[1])/r[1]);
    return (1-smooth(.56,1.26,distance))*lower;
   });
   const tip=shape.tips.map(guide=>tipStrength(guide,srcX,srcY));
   const tipPeak=Math.max(...tip),tipSum=tip.reduce((a,b)=>a+b,0);
   const sum=Math.max(1,base.reduce((a,b)=>a+b,0));
   const distanceToFork=Math.min(...shape.limbs.map(({p})=>Math.hypot(srcX-p[0],srcY-p[1])));
   const awayFromFork=smooth(2.5,17,distanceToFork);
   const offset=(y*w+x)*components*2;
   const put=(slot,parent,intensity)=>{
    const {p}=shape.limbs[parent],forkX=p[0]*w/sw,forkY=p[1]*h/sh;
    const along=(parent===0?.025:.075)*w*smooth(8,sw*.22,Math.hypot(srcX-p[0],srcY-p[1]));
    field[offset+slot*2]=(forkY-y+along)*intensity;
    field[offset+slot*2+1]=(x-forkX)*intensity;
   };
   for(let i=0;i<base.length;i++)put(i,i,base[i]*(1-tipPeak)*awayFromFork/sum);
   if(tipSum)for(const [i,g] of shape.tips.entries())
    if(tip[i])put(base.length+i,g.parent,tip[i]/tipSum*tipPeak*g.gain*awayFromFork);
  }
  const pad=Math.ceil(basePad*w/sw);
  const art={w,h,pad,pixels,field,components,frames:new Map()};
  seasons.set(key,art);return art;
 }
 function draw(art,as){
  const {w,h,pad,pixels,field,components,frames}=art;
  const key=as.map(v=>v.toFixed(6)).join(',');
  if(frames.has(key))return frames.get(key);
  let cv;
  if(frames.size>=2){
   const first=frames.keys().next().value;cv=frames.get(first);frames.delete(first);
  }else{cv=new OffscreenCanvas(w+2*pad,h+2*pad);}
  const c=cv.getContext('2d'),image=c.createImageData(cv.width,cv.height),out=image.data;
  const flow=new Float32Array(w*h*2);
  for(let i=0;i<w*h;i++){
   const q=i*2,offset=q*components;
   for(let n=0;n<components;n++){
    flow[q]+=field[offset+n*2]*as[n];
    flow[q+1]+=field[offset+n*2+1]*as[n];
   }
  }
  for(let j=0;j<cv.height;j++){
   const y=j-pad;
   for(let i=0;i<cv.width;i++){
    const x=i-pad;
    const first=(Math.min(h-1,Math.max(0,y))*w+Math.min(w-1,Math.max(0,x)))*2;
    const provisionalX=x-flow[first],provisionalY=y-flow[first+1];
    const px=Math.min(w-1,Math.max(0,provisionalX)),py=Math.min(h-1,Math.max(0,provisionalY));
    const ix=Math.floor(px),iy=Math.floor(py),fx=px-ix,fy=py-iy;
    const a0=(iy*w+ix)*2, a1=a0+(ix+1<w?2:0);
    const b0=a0+(iy+1<h?w*2:0), b1=b0+(ix+1<w?2:0);
    const mix=k=>(flow[a0+k]*(1-fx)+flow[a1+k]*fx)*(1-fy)+
      (flow[b0+k]*(1-fx)+flow[b1+k]*fx)*fy;
    const atX=x-mix(0),atY=y-mix(1);
    const a=Math.floor(atX),b=Math.floor(atY);
    if(a<-1||a>=w||b<-1||b>=h)continue;
    const dx=atX-a,dy=atY-b,idx=(b*w+a)*4;
    const al=a>=0&&b>=0?pixels[idx+3]*(1-dx)*(1-dy):0;
    const ar=a+1<w&&b>=0?pixels[idx+7]*dx*(1-dy):0;
    const bl=a>=0&&b+1<h?pixels[idx+w*4+3]*(1-dx)*dy:0;
    const br=a+1<w&&b+1<h?pixels[idx+w*4+7]*dx*dy:0;
    const total=al+ar+bl+br;
    if(total<.5)continue;
    const outAt=(j*cv.width+i)*4;
    out[outAt+3]=total;
    for(let n=0;n<3;n++){
     out[outAt+n]=((al?pixels[idx+n]*al:0)+(ar?pixels[idx+n+4]*ar:0)+
      (bl?pixels[idx+n+w*4]*bl:0)+(br?pixels[idx+n+w*4+4]*br:0))/total;
    }
   }
  }
  c.putImageData(image,0,0);
  frames.set(key,cv);return cv;
 }
 function frame(atlas,cell,wind,time,direction,type,w,h){
  const shape=shapes[type];
  const root=angles(shape,wind,time);
  const ends=shape.tips.map(tip=>angles(shape,wind,time-tip.lag)[tip.parent]);
  return draw(source(atlas,cell,shape,w,h),root.concat(ends).map(a=>a*direction));
 }
 self.ForestBranchWind={frame};
})();
