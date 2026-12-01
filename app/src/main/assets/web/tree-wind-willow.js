(function(){
 const loop=12, pad=36;
 const unit=n=>Math.max(0,Math.min(1,n));
 const smooth=(lo,hi,n)=>{const t=unit((n-lo)/(hi-lo));return t*t*(3-2*t);};
 const wrap=(n,period)=>(n%period+period)%period;
 const TAU=Math.PI*2;
 const gusts=[{at:4.15,rise:.64,fall:1.78,power:1}];
 function impulse(t,lag,rebound){
  return gusts.reduce((sum,{at,rise,fall,power})=>{
   const age=t-at-lag, release=age-rise;
   const flex=smooth(0,rise,age)*(1-smooth(0,fall*.70,release));
   const reboundPulse=smooth(fall*.58,fall*.94,release)*(1-smooth(fall*.94,fall*1.44,release));
   return sum+power*(flex-rebound*reboundPulse);
  },0);
 }
 // Match the previous gust at 55, then let the strongest gust bend farther.
 const bendWind=wind=>wind<=40?wind:40+2*Math.min(15,wind-40);
 const extraFlex=wind=>1+.32*smooth(55,70,wind);
 // A strong gust bends the upper trunk. The lower trunk and perch stay planted.
 function trunkFlex(wind,phase){
  return 7.3*extraFlex(wind)*smooth(53,70,bendWind(wind))*impulse(wrap(phase,loop),.035,.36);
 }
 const trunkProfile=(y,h)=>1-smooth(.21,.665,y/h);
 function motion(wind,phase,depth=0){
  const extra=extraFlex(wind);wind=bendWind(wind);
  const t=wrap(phase,loop);
  const light=smooth(4,15,wind),middle=smooth(15,47,wind),strong=smooth(40,70,wind);
  const wave=smooth(.28,.89,depth);
  const sway=lag=>Math.sin(TAU*(t-lag)/4)+.13*Math.sin(2*TAU*(t-lag)/4);
  return {
   short:middle*(1-strong)*2.1*sway(.11*wave)+strong*extra*7.4*impulse(t,.13*wave,.46+.08*wave),
   long:light*.42*sway(.10+.26*wave)+middle*(1-strong)*4.2*sway(.16+.26*wave)+strong*extra*13.3*impulse(t,.055+.29*wave,.63+.14*wave),
   far:light*.65*sway(.24+.31*wave)+middle*(1-strong)*6*sway(.26+.34*wave)+strong*extra*19.6*impulse(t,.09+.43*wave,.69+.22*wave),
  };
 }
 const spine=[[0,124],[48,119],[85,107],[120,76],[158,55],[196,42],[249,30]];
 function trunkAt(y){
  const i=spine.findIndex(([edge])=>edge>y);
  if(i<1)return spine[Math.max(0,i)][1];
  const [ay,ax]=spine[i-1],[by,bx]=spine[i];
  return ax+(bx-ax)*(y-ay)/(by-ay);
 }
 const sources=new WeakMap();
 function source(atlas,cell,w=atlas.width/2,h=atlas.height/2){
  const seasons=sources.get(atlas)??new Map();
  sources.set(atlas,seasons);
  const key=cell+':'+w;
  if(seasons.has(key))return seasons.get(key);
  const nativeW=atlas.width/2,nativeH=atlas.height/2,scaleX=w/nativeW,scaleY=h/nativeH;
  const image=new OffscreenCanvas(w,h);
  const ctx=image.getContext('2d',{willReadFrequently:true});
  ctx.drawImage(atlas,(cell%2)*nativeW,Math.floor(cell/2)*nativeH,nativeW,nativeH,0,0,w,h);
  const pixels=ctx.getImageData(0,0,w,h).data;
  const weights=new Float32Array(w*h*3);
  for(let y=0;y<h;y++){
   const srcY=y/scaleY,spine=trunkAt(srcY),height=smooth(41,188,srcY)*(1-smooth(219,237,srcY));
   for(let x=0;x<w;x++){
    const srcX=x/scaleX;
    const moving=height*smooth(14,45,Math.abs(srcX-spine))*smooth(12,30,Math.hypot((srcX-64)*.9,srcY-166));
    const outer=smooth(150,216,srcX),right=smooth(88,148,srcX);
    const i=(y*w+x)*3;
    weights[i]=moving*(1-right)*.74;
    weights[i+1]=moving*right*(1-outer)*.86;
    weights[i+2]=moving*outer;
   }
  }
  const value={w,h,scaleX,scaleY,padding:Math.ceil(pad*scaleX),pixels,weights,frames:new Map()};
  seasons.set(key,value);return value;
 }
 function bend(s,weather,localTime,force){
  const {w,h,scaleX,scaleY,padding,pixels,weights,frames}=s;
  const key=[weather,localTime.toFixed(5),force.toFixed(6)].join(',');
  if(frames.has(key))return frames.get(key);
  let c;
  if(frames.size>=2){const cached=frames.keys().next().value;c=frames.get(cached);frames.delete(cached);}
  else{c=new OffscreenCanvas(w+2*padding,h);}
  const ctx=c.getContext('2d'),image=ctx.createImageData(c.width,h),out=image.data;
  const trunk=trunkFlex(weather,localTime);
  const mapped=new Float32Array(w+2);
  const alpha=[];
  for(let y=0;y<h;y++){
   const {short,long,far}=motion(weather,localTime,y/h);
   const stemOffset=force*trunk*trunkProfile(y,h)*scaleX;
   mapped[0]=-1+stemOffset;
   for(let x=0;x<w;x++){
    const i=(y*w+x)*3;
    const offset=stemOffset+force*(short*weights[i]+long*weights[i+1]+far*weights[i+2])*scaleX;
    mapped[x+1]=Math.max(x+offset,mapped[x]+.60);
   }
   mapped[w+1]=Math.max(w+stemOffset,mapped[w]+.60);
   let right=1;
   for(let j=0;j<c.width;j++){
    const x=j-padding;
    if(x<=mapped[0]||x>=mapped[w+1])continue;
    while(x>mapped[right])right++;
    const left=right-2,f=(x-mapped[right-1])/(mapped[right]-mapped[right-1]);
    const sourceX=Math.max(0,Math.min(w-1,left));
    const weight=(y*w+sourceX)*3;
    const freedom=weights[weight]+weights[weight+1]+weights[weight+2];
    const shift=x-(left+f)-stemOffset;
    const sy=Math.min(h-1,y+Math.abs(shift)*.23*freedom*scaleY/scaleX);
    const top=Math.floor(sy),v=sy-top;
    const a=(top*w+left)*4,b=a+4,d=(Math.min(h-1,top+1)*w+left)*4,e=d+4;
    alpha[0]=left<0?0:pixels[a+3]*(1-f)*(1-v);
    alpha[1]=left+1>=w?0:pixels[b+3]*f*(1-v);
    alpha[2]=left<0?0:pixels[d+3]*(1-f)*v;
    alpha[3]=left+1>=w?0:pixels[e+3]*f*v;
    const total=alpha[0]+alpha[1]+alpha[2]+alpha[3];
    if(total<.5)continue;
    const to=(y*c.width+j)*4;
    out[to+3]=total;
    for(let n=0;n<3;n++){
     out[to+n]=((alpha[0]?pixels[a+n]*alpha[0]:0)+(alpha[1]?pixels[b+n]*alpha[1]:0)
       +(alpha[2]?pixels[d+n]*alpha[2]:0)+(alpha[3]?pixels[e+n]*alpha[3]:0))/total;
    }
   }
  }
  ctx.putImageData(image,0,0);
  frames.set(key,c);return c;
 }
 self.ForestWillowWind={frame:(atlas,cell,wind,time,direction,type,w,h)=>bend(source(atlas,cell,w,h),wind,time,direction)};
})();
