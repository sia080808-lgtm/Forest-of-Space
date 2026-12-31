(function(root,factory){const api=factory();if(typeof module==='object')module.exports=api;else root.ForestEffects=api;})(globalThis,function(){
'use strict';
const masks=new WeakMap();
function canvas(w,h){const c=typeof document!=='undefined'?document.createElement('canvas'):require('@napi-rs/canvas').createCanvas(w,h);c.width=w;c.height=h;return c;}
// Keep one smaller sampling texture per immutable image for wide camera views.
const staticTextures=new WeakMap();
function staticTexture(c,image,dw,dh){
 const m=c.getTransform();
 const width=Math.ceil(dw*Math.hypot(m.a,m.b)),height=Math.ceil(dh*Math.hypot(m.c,m.d));
 if(width<1||height<1)return image;
 let level=1;
 while(image.width/(level*2)>=width&&image.height/(level*2)>=height)level*=2;
 if(level===1)return image;
 const cached=staticTextures.get(image);
 if(cached?.level===level)return cached.tile;
 const tile=canvas(Math.ceil(image.width/level),Math.ceil(image.height/level)),ink=tile.getContext('2d');
 ink.drawImage(image,0,0,tile.width,tile.height);
 staticTextures.set(image,{level,tile});
 return tile;
}
// Once per immutable source image, never per animation frame. Only exposed upper edges.
function mask(image){if(masks.has(image))return masks.get(image);const c=canvas(image.width,image.height),ctx=c.getContext('2d');ctx.drawImage(image,0,0);const raw=ctx.getImageData(0,0,c.width,c.height),d=raw.data,depth=Math.max(2,Math.round(c.height*.014));for(let x=0;x<c.width;x++){let top=-1;for(let y=0;y<c.height;y++){const i=(y*c.width+x)*4,alpha=d[i+3];if(top<0&&alpha>100)top=y;const a=top>=0&&y-top<depth?alpha*(1-(y-top)/depth):0;d[i]=239;d[i+1]=242;d[i+2]=230;d[i+3]=a;}}ctx.putImageData(raw,0,0);masks.set(image,c);return c;}
function snow(c,im,amount,...args){if(amount<.005||!im)return;c.save();c.globalAlpha*=Math.min(.9,amount);c.drawImage(mask(im),...args);c.restore();}
// Crown snow follows the painted leaf, and deepens as its stored snow grows.
// Bound the cached tiles even when an animated canopy uses several source frames.
const leafSnowMasks=new WeakMap(),leafSnowTiles=new Set(),LEAF_SNOW_TILE_LIMIT=72;
function leafSnowMask(im,stage){
 let stages=leafSnowMasks.get(im);
 if(!stages){stages=new Map();leafSnowMasks.set(im,stages);}
 const cached=stages.get(stage);
 if(cached){leafSnowTiles.delete(cached);leafSnowTiles.add(cached);return cached.art;}
 const scale=Math.min(1,224/Math.max(im.width,im.height));
 const w=Math.max(1,Math.round(im.width*scale)),h=Math.max(1,Math.round(im.height*scale));
 const art=canvas(w,h),c=art.getContext('2d');c.drawImage(im,0,0,w,h);
 const pixels=c.getImageData(0,0,w,h),d=pixels.data;
 let top=h,bottom=-1;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(d[(y*w+x)*4+3]>120){top=Math.min(top,y);bottom=y;}
 const height=Math.max(1,bottom-top+1);
 for(let x=0;x<w;x++){
  let edge=-1;
  const depth=Math.max(1.5,height*(.014+.016*stage)*(1+.15*Math.sin(x*.24)+.09*Math.cos(x*.53)));
  for(let y=0;y<h;y++){
   const i=(y*w+x)*4,a=d[i+3];
   if(edge<0&&a>120)edge=y;
   const u=edge<0?1:(y-edge)/depth;
   const shade=unit((u-.58)/.37);
   d[i]=249-30*shade;d[i+1]=250-22*shade;d[i+2]=247-15*shade;
   d[i+3]=a*(1-unit((u-.75)/.25));
  }
 }
 c.putImageData(pixels,0,0);
 const tile={art,stages,stage};stages.set(stage,tile);leafSnowTiles.add(tile);
 if(leafSnowTiles.size>LEAF_SNOW_TILE_LIMIT){
  const oldest=leafSnowTiles.values().next().value;
  leafSnowTiles.delete(oldest);oldest.stages.delete(oldest.stage);
 }
 return art;
}
function leafSnow(c,im,amount,x,y,w=im?.width,h=im?.height){
 if(!im||!(amount>.008))return;
 const snow=unit(amount),stage=Math.max(1,Math.ceil(snow*6));
 c.save();c.globalAlpha*=Math.min(.98,1.05*Math.sqrt(snow));
 c.drawImage(leafSnowMask(im,stage),x,y,w,h);c.restore();
}

// Snow settles on the stone ledges in the ruin sprite's original coordinates.
const RUIN_SNOW_LEDGES=[
 [19,61,'M437 64 Q432 56 441 44 Q447 30 465 25 Q480 19 494 30 Q502 37 494 45 Q486 46 477 55 Q459 62 451 65 Q442 69 437 64Z'],
 [1,58,'M517 55 Q516 43 526 34 Q533 22 550 17 Q571 8 594 9 Q616 0 635 8 Q645 13 639 22 Q628 30 622 41 Q608 51 590 47 Q572 54 558 51 Q544 58 530 55 Q523 61 517 55Z'],
 [39,85,'M632 58 Q646 41 656 44 Q664 46 669 55 Q672 64 685 66 Q692 61 707 54 Q722 47 731 55 Q737 60 728 68 Q718 72 705 80 Q692 86 682 80 Q668 79 656 74 Q643 73 632 58Z'],
 [57,106,'M719 91 Q724 76 739 70 Q758 59 776 61 Q791 60 801 70 Q811 81 799 89 Q787 91 779 97 Q760 101 747 99 Q728 109 719 91Z'],
 [101,135,'M371 129 Q380 117 398 113 Q408 105 424 107 Q436 114 429 125 Q423 131 410 132 Q391 132 384 137 Q376 136 371 129Z'],
 [180,209,'M244 201 Q249 192 261 187 Q274 182 294 185 Q308 187 306 197 Q299 203 285 203 Q268 209 257 206 Q245 211 244 201Z'],
 [156,188,'M797 175 Q799 163 815 160 Q826 154 837 162 Q847 172 838 179 Q818 178 809 184 Q799 187 797 175Z'],
 [176,207,'M820 194 Q825 184 844 180 Q859 176 874 181 Q886 185 879 196 Q870 201 855 202 Q838 208 826 201 Q820 202 820 194Z'],
 [230,262,'M106 270 Q115 249 138 243 Q156 230 169 235 Q178 239 177 246 Q164 249 156 258 Q139 264 127 265 Q116 275 106 270Z'],
 [229,252,'M888 248 Q891 236 907 234 Q918 226 932 231 Q943 233 942 243 Q940 252 929 251 Q913 250 904 255 Q893 256 888 248Z']
];
let ruinSnowTile;
function ruinSnow(c,amount,x,y,w,h){
 if(amount<=.025)return;
 if(!ruinSnowTile){
  const Path=typeof Path2D==='undefined'?require('@napi-rs/canvas').Path2D:Path2D;
  const tile=canvas(1000,365),ink=tile.getContext('2d');
  for(const [top,bottom,outline] of RUIN_SNOW_LEDGES){
   const path=new Path(outline),fade=ink.createLinearGradient(0,top,0,bottom);
   fade.addColorStop(0,'#fcfcf5');fade.addColorStop(.61,'#f4f7f1');fade.addColorStop(1,'#b5c2c2');
   ink.fillStyle=fade;ink.fill(path);
  }
  const pixels=ink.getImageData(0,0,tile.width,tile.height),d=pixels.data;
  for(let j=0,i=0;j<tile.height;j++)for(let k=0;k<tile.width;k++,i+=4)if(d[i+3]){
   const grain=4*(snowGrain(k,j)-.5)+7*(snowNoise(k*.06,j*.093)-.5);
   d[i]+=grain;d[i+1]+=grain;d[i+2]+=grain;
  }
  ink.putImageData(pixels,0,0);ruinSnowTile=tile;
 }
 c.save();c.globalAlpha*=Math.min(.98,smooth(.07,.86,amount));
 c.drawImage(ruinSnowTile,x,y,w,h);c.restore();
}
// Rain uses viewport CSS pixels, before the shared world lighting pass.
function rainProfile(s){const E=typeof module==='object'?require('./environment.js'):globalThis.ForestEnvironment,r=Math.max(0,Math.min(1,E.precipitation(s,'rain')));return {intensity:r,count:Math.round(100*r*(s.settings.reducedMotion?.3:1)),length:9+13*r,width:.8+.8*r,alpha:.38+.24*r,speed:220+160*r};}
function rainGrain(n){const x=Math.sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x);}
const rainSeeds=Array.from({length:100},(_,i)=>({
 speed:rainGrain(i+1),drift:rainGrain(i+2.5),depth:.74+.26*rainGrain(i+4.2),
 length:.55+.8*rainGrain(i+7.7),offset:rainGrain(i+9.1),ink:rainGrain(i+5.3)
}));
function rain(c,s,w,h,t){
 const p=rainProfile(s);if(!p.count||w<=0||h<=0)return;
 const time=s.settings.reducedMotion?0:t,cw=Math.cos(s.weather.wind_dir||0);
 const dx0=(3+s.weather.wind*.08)*cw,drift=(20+s.weather.wind*.6)*cw,gust=1+.35*Math.sin(time*.7)+.2*Math.sin(time*1.9+1.3);
 const bands=[[],[],[],[]];
 for(let i=0;i<p.count;i++){
  const seed=rainSeeds[i],L=p.length*seed.depth*seed.length,period=h+L+40;
  const pos=seed.offset*period+time*p.speed*seed.depth*(.78+.44*seed.speed),cyc=Math.floor(pos/period),y=pos-cyc*period-L-20;
  if(y+L<0||y>h)continue;
  const x=((rainGrain(i*3.7+cyc*17.3)*w+time*drift*(.8+.4*seed.drift))%w+w)%w;
  const dx=dx0*seed.depth*gust*(.75+.5*seed.drift),band=Math.min(3,Math.floor(seed.ink*4));
  bands[band].push([x,y,x-dx,y+L]);
 }
 c.save();c.lineCap='round';
 for(const [i,lines] of bands.entries()){
  if(!lines.length)continue;
  c.beginPath();
  for(const [x,y,endX,endY] of lines){c.moveTo(x,y);c.lineTo(endX,endY);}
  const strength=(i+.5)/4,alpha=p.alpha*(.48+.52*strength),width=p.width*(.77+.22*strength);
  c.strokeStyle='#527b83';c.lineWidth=width+.65;c.globalAlpha=alpha*.32;c.stroke();
  c.strokeStyle='#e8f0eb';c.lineWidth=width;c.globalAlpha=alpha;c.stroke();
 }
 c.restore();
}
// Map coverage controls which art the screen-space breeze paints.
const windWorld=()=>typeof module==='object'?require('./world.js'):globalThis.ForestWorld;
function windRegions(s){
 const W=windWorld(),forest=W.REGIONS.forest,band=W.BAMBOO_BAND;
 const meadow={...W.MAP_SIDES,y0:W.SOUTH_STREAM.end,y1:W.SOUTH_SCROLL_END};
 const north=W.areaOpen(s,'lower'),south=W.areaOpen(s,'meadow');
 return [
  {id:'moss',x0:forest.x0,x1:forest.x1,y0:north?band.y1:forest.y0,y1:forest.y1,
   west:.14,east:.20,north:north?.40:.19,south:.30},
  ...(north?[{id:'bamboo',x0:band.x0,x1:band.x1,y0:band.y0-.05,y1:band.y1+.29,
   west:.16,east:.16,north:.24,south:.55}]:[]),
  ...(south?[{id:'meadow',x0:meadow.x0,x1:meadow.x1,y0:meadow.y0-.34,y1:meadow.y1+.08,
   west:.16,east:.16,north:.64,south:.29}]:[])
 ];
}
function windWeight(zone,x,y){
 return smooth(zone.x0,zone.x0+zone.west,x)*(1-smooth(zone.x1-zone.east,zone.x1,x))*
  smooth(zone.y0,zone.y0+zone.north,y)*(1-smooth(zone.y1-zone.south,zone.y1,y));
}
function airbornePetals(s,cal){
 const blend=unit(cal?.blend??1);
 const spring=cal?.id==='spring'?blend:cal?.prev==='spring'?1-blend:0;
 if(!spring)return 0;
 const art=typeof module==='object'?require('./season-art.js'):globalThis.ForestSeasonArt;
 return art?spring*(Number.isFinite(cal.into)?art.style(cal,'flying'):1)*art.springPetals(s):0;
}
// Original v0.8.1 gust formula. CSS screen coordinates, trajectory, seed, angle and squash
// stay the same; only the renderer decides which forest art is under that wind.
function classicGustFrame(W,H,t,rain,wind){
 const n=Math.min(22,Math.round(rain*12+Math.max(0,wind-25)/45*16));
 const vx=20+wind*2.2,vy=35+rain*90+wind*.4;
 const hs=q=>{const x=Math.sin(q*127.1+311.7)*43758.5453;return x-Math.floor(x);};
 const g=.7+.3*Math.sin(t*.45)+.25*Math.sin(t*1.3+2);
 const result=[];
 for(let i=0;i<n;i++){
  const r=hs(i+1),life=(W+H)/(vx+vy)*(1.1+r*1.3),ph=t/life+hs(i+9),cyc=Math.floor(ph),u=ph-cyc;
  if(hs(i*9.3+cyc*3.1)<.2)continue;
  const a=hs(i*3.1+cyc*17.3),top=hs(i*5.7+cyc*11.9)<.6,x0=top?a*W*1.2-W*.25:-24,y0=top?-24:a*H*.75;
  const x=((x0+u*life*vx*(.7+.6*hs(i+3))*g+Math.sin(t*(.7+r*1.6)+i)*(10+r*16)+30)%(W+60)+W+60)%(W+60)-30;
  const y=((y0+u*life*vy*(.65+.7*hs(i+5))+Math.sin(t*(1.1+r*1.4)+i*2)*(5+r*8)+30)%(H+60)+H+60)%(H+60)-30;
  result.push({i,x,y,variant:hs(i+cyc*5.1),size:hs(i+cyc),
   angle:t*(.8+r*2.2)*(i%2?1:-1)+i,squash:.3+.7*Math.abs(Math.cos(t*(1.4+r*1.8)+i))});
 }
 return result;
}
// 1.1.4 (렉 줄이기): the whole-frame CSS filter (brightness/saturate) was ~65% of a frame's drawing. The same light is
// now made with plain composites that the GPU does cheaply: brightness below 1 multiplies by a grey, above 1 adds the
// picture again with 'lighter' (x·b exactly), and saturation below 1 lays grey with the 'saturation' blend at 1−s.
// Saturation above 1 (at most 1.05, a summer noon) is left as it is.
// Collapse adjacent paper, weather and seasonal washes into one source-over
// pass. This changes no UI pixels. Direction stays in world coordinates below.
function light(c,s,w,h,src){
 const E=typeof module==='object'?require('./environment.js'):globalThis.ForestEnvironment;
 const p=E.lighting(s),b=p.brightness,sat=p.saturation,sun=E.solar(s);
 c.save();
 if(b>1.005&&src){
  c.globalCompositeOperation='lighter';c.globalAlpha=Math.min(1,b-1);c.drawImage(src,0,0,w,h);c.globalAlpha=1;
 }
 // Retain the natural range of the pigment. A small cool grey glaze also
 // avoids a destination-reading saturation pass on every dark frame.
 const neutral=Math.min(.075,Math.max(0,1-sat)*.39)*(1-.53*sun.night);
 // On opaque paper multiplying by neutral b is exactly black at alpha
 // 1-b. Neutral scaling commutes with desaturation. Fold it into this wash
 // and avoid reading the destination in another full-resolution pass.
 let a=b<.995?1-b:0,r=0,g=0,blue=0;
 function glaze(cr,cg,cb,opacity){
  if(opacity<=0)return;
  const remain=1-opacity;
  r=r*remain+cr*opacity;g=g*remain+cg*opacity;blue=blue*remain+cb*opacity;a=a*remain+opacity;
 }
 if(neutral>.002)glaze(115,124,131,neutral);
 for(const t of p.tints){
  // Only reduce the time-of-day wash. Fog, cloud, rain and snow retain
  // their own profiles, including during a weather transition.
  const scale=t===p.tints[0]?1-.49*sun.evening-.35*sun.morning-.46*sun.night:1;
  glaze(t.color[0],t.color[1],t.color[2],t.alpha*scale);
 }
 // Honey at first light, persimmon towards sunset. Diffuse blue skylight
 // is strongest just before daybreak and fades through the 1199 -> 0 wrap.
 const dawn=sun.t>=1100?sun.t-1200:sun.t;
 if(dawn>=-100&&dawn<=36)glaze(100,148,179,.19*Math.sin(Math.PI*(dawn+100)/136)**2);
 glaze(255,226,171,.05*sun.warmth*sun.morning);
 glaze(241,104,68,.071*sun.warmth*sun.evening);
 glaze(95,83,126,.083*sun.evening*(1-sun.direct));
 glaze(9,47,124,sun.night*(.172+.105*sun.clear));
 if(a>.0001){
  c.globalCompositeOperation='source-over';
  c.fillStyle=`rgba(${Math.round(r/a)},${Math.round(g/a)},${Math.round(blue/a)},${a})`;
  c.fillRect(0,0,w,h);
 }
 c.restore();
}
function grade(c,buffer,s,w,h){c.drawImage(buffer,0,0,w,h);light(c,s,w,h,buffer);}
// the world was drawn straight onto c: light it in place (no second full-screen copy; brighter than 1 re-adds c itself)
function gradeOver(c,s,w,h){light(c,s,w,h,c.canvas);}
// 1.2.8 안개 (user: "인게임 안개 연출은 안개 느낌이 안듦" → 시안 C(먹빛 안개 덩어리) → "시야가 너무 안나오고 … 번지기" → "섞어봐" →
// "좋네"): a thin haze of a few large, very soft wisps drifting over everything, and thicker wisps gathered at the screen edges,
// with the middle kept clear. Screen space, after the lighting. The wisps are baked once (blur only while baking) and each frame
// is a dozen and a half drawImage calls. Render only; still when motion is reduced.
const frnd=(i,k)=>{const v=Math.sin(i*91.7+k*13.3)*43758.5453;return v-Math.floor(v);};
const WISP=200,wisps=[];
function wisp(n){if(wisps[n])return wisps[n];const W=WISP*1.8,H=WISP*.75,cx=W/2,cy=H/2,raw=canvas(W,H),c=raw.getContext('2d');
 const blob=(x,y,w,h,a,col)=>{const r=w/2,g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,`rgba(${col},${a})`);g.addColorStop(.55,`rgba(${col},${a*.55})`);g.addColorStop(1,`rgba(${col},0)`);c.save();c.translate(x,y);c.scale(1,h/w);c.translate(-x,-y);c.fillStyle=g;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();c.restore();};
 blob(cx,cy+WISP*.08,WISP*1.1,WISP*.26,.1,'124,142,150');
 for(let k=0;k<8;k++){const a=frnd(n*8+k,3)*6.28,d=WISP*.38*frnd(n*8+k,4);blob(cx+Math.cos(a)*d,cy+Math.sin(a)*d*.3,WISP*(.35+.4*frnd(n*8+k,5)),WISP*.17,.3,'252,252,250');}
 const out=canvas(W,H),o=out.getContext('2d');if('filter' in o){o.filter='blur(13px)';}o.drawImage(raw,0,0);wisps[n]=out;return out;}
const HAZE=[...Array(5)].map((_,i)=>({x:frnd(i,1)*1.2-.1,y:.08+frnd(i,2)*.88,v:.004+frnd(i,7)*.006,n:i%3,k:.7+frnd(i,3)*.6}));
const EDGE=[...Array(12)].map((_,i)=>{const sd=i%4,r1=frnd(i+40,1),r2=frnd(i+40,2);const [x,y]=sd===0?[r1,.03+r2*.12]:sd===1?[r1,.88+r2*.1]:sd===2?[-.1+r2*.16,r1]:[.94+r2*.16,r1];return {x,y,a:frnd(i+40,3)*6.28,n:(i+1)%3,k:.7+frnd(i+40,6)*.6};});
function fog(c,s,w,h,t){const E=typeof module==='object'?require('./environment.js'):globalThis.ForestEnvironment,density=E.precipitation(s,'fog'),amt=density*(1.35-.35*density);if(amt<=.01)return;
 const still=s.settings.reducedMotion,tt=still?0:t;c.save();c.globalCompositeOperation='multiply';c.fillStyle=`rgba(190,200,202,${.22*amt})`;c.fillRect(0,0,w,h);c.restore();
 const put=(p,size,alpha,x,y)=>{const im=wisp(p.n),dw=size*p.k*w*1.8,dh=size*p.k*w*.75;c.globalAlpha=alpha;c.drawImage(im,x*w-dw/2,y*h-dh/2,dw,dh);};
 c.save();for(const p of HAZE){const x=((p.x+tt*p.v+.4)%1.7+1.7)%1.7-.4;put(p,.7,.9*amt,x,p.y);}
 for(const p of EDGE)put(p,.44,amt,p.x+Math.sin(tt*.07+p.a)*.02,p.y+Math.cos(tt*.05+p.a)*.01);c.restore();}
const moons=[];
const TWO_PI=2*Math.PI;
const moonStrength=[0,.54,.73,.87,1,.87,.73,.54];
const shimmerPoints=Array.from({length:72},(_,i)=>{
 const along=frnd(i,21);
 return {
  x:(along-.5)*.92+(frnd(i,22)-.5)*(.53+along*.44),
  y:(along-.5)*1.58,
  taper:Math.sin(Math.PI*along)**.65,
  length:frnd(i,23)**2,
  offset:frnd(i,24)*TWO_PI,
  rate:1+(i%3)*.21
 };
});
const unit=x=>Math.max(0,Math.min(1,x));
function smooth(a,b,t){
 const x=unit((t-a)/(b-a));
 return x*x*(3-2*x);
}
const groundSnowMaps=new WeakMap(),meadowSnowMaps=new WeakMap();
const SNOW_PIXELS=150000, SNOW_LEVELS=64;
const SNOW_MARGIN_X=.72,SNOW_MARGIN_Y=.45;
const mix=(a,b,t)=>a+(b-a)*t;
function snowGrain(x,y){
 const seed=Math.imul(x,0x9e3779b9)^Math.imul(y,0x85ebca77);
 const hash=Math.imul(seed^(seed>>>16),0x7feb352d);
 return ((hash^(hash>>>15))>>>0)/0x100000000;
}
function snowNoise(x,y){
 const ix=Math.floor(x),iy=Math.floor(y),u=smooth(0,1,x-ix),v=smooth(0,1,y-iy);
 return mix(mix(snowGrain(ix,iy),snowGrain(ix+1,iy),u),mix(snowGrain(ix,iy+1),snowGrain(ix+1,iy+1),u),v);
}
function snowPaper(bounds,extent,width,height,south){
 const scale=Math.min(.72,Math.sqrt(SNOW_PIXELS/(width*height)));
 const w=Math.max(1,Math.floor(width*scale)),h=Math.max(1,Math.floor(height*scale));
 const nx=Math.ceil((extent.x1-extent.x0)*20),ny=Math.ceil((extent.y1-extent.y0)*30);
 const art=canvas(w,h),ctx=art.getContext('2d'),pixels=ctx.createImageData(w,h);
 const powder=new Float32Array(w*h),specks=new Float32Array(w*h),threshold=new Float32Array(w*h);
 // Only the visible wash changes. Keep the original byte samples for
 // footprint replay and hit testing, limited to rows crossing the south.
 const row=y=>w*Math.round(h*unit((y-extent.y0)/(extent.y1-extent.y0)));
 const first=south?row(south.y0):0,last=south?row(south.y1):0;
 const slope=first<last?{first,last,ink:new Float32Array(last-first),samples:new Uint8ClampedArray(last-first)}:null;
 const column=new Uint16Array(w),fraction=new Float32Array(w),edge=new Uint8Array(w*h);
 for(let i=0;i<w;i++){
  const x=i*nx/w;column[i]=Math.floor(x);fraction[i]=x-column[i];
 }
 for(let j=0,i=0;j<h;j++)for(let k=0;k<w;k++,i++){
  const x=mix(extent.x0,extent.x1,(k+.5)/w),y=mix(extent.y0,extent.y1,(j+.5)/h);
  const broad=snowNoise(x*8+4,y*12+9);
  const brush=.55*snowNoise(x*37+15,y*63)+.30*broad+.15*snowNoise(x*86,y*125);
  const grain=snowNoise(x*190,y*240);
  powder[i]=.19+.15*grain;specks[i]=.38*smooth(.67,.86,grain);
  threshold[i]=.23+.54*brush;
  if(slope&&i>=first&&i<last){
   // Break up the visible grid with a broader, oblique ink wash.
   const fade=smooth(south.y0,south.y0+.18,y)*(1-smooth(south.y1-.35,south.y1,y));
   const driftInk=snowNoise(x*4.8+y*4,y*10.6-x*2.3);
   slope.ink[i-first]=.23+.54*mix(brush,driftInk,.79*fade);
  }
  // Snow softens past the playable ground, with broad rounded drifts and smaller gaps.
  const dx=Math.max(bounds.x0-x,x-bounds.x1),dy=1.6*Math.max(bounds.y0-y,y-bounds.y1);
  const distance=Math.hypot(Math.max(0,dx),Math.max(0,dy))+Math.min(0,Math.max(dx,dy));
  const drift=snowNoise(x*3.8+11,y*5.7+2);
  edge[i]=Math.round(255*(1-smooth(-.065+drift*.19,.31+drift*.30,distance+(brush-.5)*.065)));
  const tint=-6+4*grain+6*broad+6*drift;
  pixels.data[i*4]=244+tint;pixels.data[i*4+1]=247+tint;pixels.data[i*4+2]=247+tint;
 }
 return {art,ctx,pixels,powder,specks,threshold,slope,column,fraction,edge,extent,nx,ny,depth:new Float32Array((nx+1)*(ny+1))};
}
function snowDepth(map,sources,thaw,bamboo){
 const {extent,nx,ny,depth}=map;
 const W=windWorld(),groveEdge=W.BAMBOO_BAND.y1-.08,fadeEnd=W.bambooPathY(.19);
 for(let j=0,index=0;j<=ny;j++)for(let i=0;i<=nx;i++,index++){
  const x=mix(extent.x0,extent.x1,i/nx),y=mix(extent.y0,extent.y1,j/ny);
  const grove=bamboo&&y<fadeEnd?1-smooth(groveEdge,fadeEnd,y):0;
  const north=grove?bamboo(x,y):0;
  if(grove===1){depth[index]=north;continue;}
  let amount=0,weight=0,nearest=Infinity,local=0;
  for(const p of sources){
   const d=(p.x-x)**2+((p.y-y)*1.55)**2,k=1/(.012+d)**1.65;
   amount+=p.depth*k;weight+=k;
   if(d<nearest){nearest=d;local=p.depth;}
  }
  const settled=mix(amount/weight,local,.22*(1-smooth(.007,.06,nearest)));
  const openSoil=thaw ? .22*smooth(.074,.58,nearest)*(1-.5*smooth(.55,.99,settled)) : 0;
  depth[index]=mix(settled*(1-openSoil),north,grove);
 }
}
function paintSnowPaper(map){
 const {art,ctx,pixels,powder,specks,threshold,slope,column,fraction,edge,depth,nx,ny}=map;
 const w=art.width,h=art.height,stride=nx+1;
 let opacity=0;
 for(let j=0,i=0;j<h;j++){
  const y=j*ny/h,row=Math.floor(y)*stride,dy=y-Math.floor(y);
  for(let k=0;k<w;k++,i++){
   const left=row+column[k],dx=fraction[k];
   const amount=mix(mix(depth[left],depth[left+1],dx),mix(depth[left+stride],depth[left+stride+1],dx),dy);
   const coverage=smooth(-.08,.18,amount-threshold[i]);
   const dust=smooth(.10,.50,amount)*powder[i]+smooth(.06,.40,amount)*specks[i];
   const alpha=coverage*.98+(1-coverage)*dust;
   if(slope&&i>=slope.first&&i<slope.last){
    const n=i-slope.first,ink=smooth(-.08,.18,amount-slope.ink[n]);
    slope.samples[n]=alpha*edge[i];
    pixels.data[i*4+3]=(ink*.98+(1-ink)*dust)*edge[i];
   }else pixels.data[i*4+3]=alpha*edge[i];
   opacity+=alpha;
  }
 }
 ctx.putImageData(pixels,0,0);
 return opacity/(w*h);
}
function groundSnow(c,s,bounds,w,h,thaw=false){
 const world=windWorld(),south=world.areaOpen(s,'south')?world.REGIONS.south:null;
 const size=[bounds.x0,bounds.y0,bounds.x1,bounds.y1,w,h,!!south].join(':');
 let layer=groundSnowMaps.get(c);
 if(layer?.size!==size){
  const extent={x0:bounds.x0-SNOW_MARGIN_X,x1:bounds.x1+SNOW_MARGIN_X,y0:bounds.y0-SNOW_MARGIN_Y,y1:bounds.y1+SNOW_MARGIN_Y};
  layer={size,art:null,opacity:0,blanket:0,extent};groundSnowMaps.set(c,layer);
 }
 if(layer.state===s&&layer.tick===s.worldTick&&layer.layout===s.layoutRevision&&layer.thaw===thaw)return layer;
 layer.state=s;layer.tick=s.worldTick;layer.layout=s.layoutRevision;layer.thaw=thaw;
 const patches=(s.patches??[]).filter(p=>p.exposure>0).map(p=>({
  id:p.id,x:p.x,y:p.y,exposure:p.exposure,depth:Math.round(unit((p.snowWater||0)/(12*p.exposure))*SNOW_LEVELS)/SNOW_LEVELS
 }));
 const outdoor=patches.filter(p=>p.id!=='shelter');
 const hasSnow=samples=>samples.some(p=>p.depth>.06);
 // Use exposed ground through winter and the first thaw. Starter gardens may only have the shelter sample,
 // and a late spring pocket remains visible once the rest of the ground is clear.
 const sources=outdoor.length&&(!thaw||hasSnow(outdoor))?outdoor:patches;
 const key=(thaw?'spring|':'winter|')+sources.map(p=>p.x+':'+p.y+':'+p.exposure+':'+p.depth).join('|');
 if(key===layer.key)return layer;
 layer.key=key;
 if(!hasSnow(sources)){layer.art=null;layer.opacity=0;layer.blanket=0;layer.settled=0;return layer;}
 // Packed ground whitens the viewport paper beyond the drifts. Falling flakes and roof snow do not.
 const exposed=sources.reduce((sum,p)=>sum+p.exposure,0);
 const settled=layer.settled=sources.reduce((sum,p)=>sum+p.depth*p.exposure,0)/exposed;
 layer.blanket=smooth(.60,.82,settled);
 const b=layer.extent;
 layer.map??=snowPaper(bounds,b,(b.x1-b.x0)*w,(b.y1-b.y0)*h,south);
 const W=globalThis.ForestWorld,B=globalThis.ForestBambooGrove;
 const bamboo=bounds.y0<-.8&&W?.areaOpen(s,'lower')&&B?(x,y)=>{
  const trail=y<W.BAMBOO_BAND.y1?B.trailX(y):W.bambooConnectorX(y);
  const side=y<W.BAMBOO_BAND.y1?1:smooth(.055,.40,Math.abs(x-trail));
  const drift=snowNoise(x*4.4+y*.6,y*5.8);
  const pathCover=.72+.24*smooth(.55,.86,settled);
  const melting=thaw?1-.18*(1-drift):1;
  return unit(settled*(pathCover+side*(.23+.39*drift))*melting);
 }:null;
 snowDepth(layer.map,sources,thaw,bamboo);
 layer.art=layer.map.art;layer.opacity=paintSnowPaper(layer.map);
 return layer;
}
function meadowSnow(c,bounds,w,h,settled){
 const level=Math.round(settled*32);
 if(!level)return null;
 const size=[bounds.x0,bounds.y0,bounds.x1,bounds.y1,w,h].join(':');
 let layer=meadowSnowMaps.get(c);
 if(layer?.size!==size){
  const map=snowPaper(bounds,bounds,(bounds.x1-bounds.x0)*w,(bounds.y1-bounds.y0)*h);
  layer={size,extent:bounds,map,art:map.art};meadowSnowMaps.set(c,layer);
 }
 if(layer.level===level)return layer;
 layer.level=level;
 const {nx,ny,depth}=layer.map;
 for(let j=0,i=0;j<=ny;j++){
  const y=mix(bounds.y0,bounds.y1,j/ny);
  const bank=smooth(bounds.y0,bounds.y0+.52,y);
  for(let k=0;k<=nx;k++,i++){
   const x=mix(bounds.x0,bounds.x1,k/nx);
   const drift=snowNoise(x*4.3+y*.8,y*5.4),scour=snowNoise(x*8.8,y*2.9+3.4);
   depth[i]=unit((level/32)*bank*(.74+.34*drift+.14*scour));
  }
 }
 paintSnowPaper(layer.map);
 return layer;
}
function groundSnowAt(layer,p){
 if(!layer?.art)return 0;
 const {extent:bounds,art,map}=layer;
 const x=Math.floor((p.x-bounds.x0)/(bounds.x1-bounds.x0)*art.width);
 const y=Math.floor((p.y-bounds.y0)/(bounds.y1-bounds.y0)*art.height);
 if(x<0||x>=art.width||y<0||y>=art.height)return 0;
 const i=x+y*art.width,{slope}=map;
 if(slope&&i>=slope.first&&i<slope.last)return slope.samples[i-slope.first]/255;
 return map.pixels.data[i*4+3]/255;
}
// The local snow field already follows wet patches, drifting and the thaw.
// Return a continuous load and leave zero-depth winter plants standing.
function snowLoad(layer,p){
 const t=unit((groundSnowAt(layer,p)-.08)/.82);
 return t*t*(3-2*t);
}
// An exposed surface is fixed in the sprite's coordinates. Depth, mirroring,
// light and the moving parts of a prop belong to the world pass.
const capSources=new WeakMap(),capTiles=new Set();
let capPixels=0;
function surfaceMask(im,frame,profile){
 let bank=capSources.get(im);
 if(!bank)capSources.set(im,bank=new Map());
 const key=frame?profile+':'+frame.join(','):profile;
 let tile=bank.get(key);
 if(tile){capTiles.delete(tile);capTiles.add(tile);return tile.art;}
 const [sx,sy,sw,sh]=frame??[0,0,im.width,im.height];
 const roof=['eaves','bench','thatch','stoneRoof'].includes(profile);
 const scale=Math.min(1,(roof?384:144)/Math.max(sw,sh));
 const w=Math.max(1,Math.round(sw*scale)),h=Math.max(1,Math.round(sh*scale));
 const art=canvas(w,h),c=art.getContext('2d');
 c.drawImage(im,sx,sy,sw,sh,0,0,w,h);
 const pixels=c.getImageData(0,0,w,h),d=pixels.data;
 const flat=profile==='slab',narrow=profile==='rim',light=profile==='lamp';
 const span=h*(flat?.39:narrow?.085:light?.13:.225);
 for(let i=0;i<w;i++){
  const u=(i+.5)/w,dx=u*640;
  let top=-1;
  for(let j=0;j<h;j++){
   const k=4*(j*w+i),a=d[k+3];
   d[k+3]=0;
   if(a<46)continue;
   if(top<0&&a>128)top=j;
   if(top<0)continue;
   const v=(j+.5)/h;
   // Follow the eaves and the separate rock ledge behind the slatted roof.
   // Don't frost a vertical post, doorway, seat under cover, or lantern glass.
   let f=(j-top)/Math.max(2,span),coverage=1;
   if(profile==='moss'){
    // Leaves stick out of a low cushion. Starting a new column of snow
    // at each leaf tip would cut hard vertical gaps through the tuft.
    f=(v-.135-.05*Math.cos(12*u)-.025*Math.sin(24*u))/.68;
   }else if(profile==='eaves'){
    const y=v*471;
    const edge=Math.min(129+.17*dx,222-.035*(dx-480));
    f=(j-top)/Math.max(1,edge*h/471-top);
    if(y>edge+5||top>edge*h/471-3){
     if(y<375||dx<145||dx>370)continue;
     f=Math.min(Math.hypot((dx-212)/72,(y-390)/33),Math.hypot((dx-314)/58,(y-422)/24));
    }
   }else if(profile==='bench'){
    const y=v*402;
    f=(j-top)/(.175*h);
    if(y>169&&dx<175)coverage=1-smooth(121,159,dx);
    if(dx>=86&&dx<534){
     const slope=.118*(dx-160),left=160-.98*(y-109),right=507-.89*(y-151);
     if(y>100+slope&&y<180+slope&&dx>left-8&&dx<right+8)
      {f=Math.min(f,(y-100-slope)/76);coverage=smooth(-6,8,dx-left)*smooth(-6,8,right-dx)*smooth(0,13,y-100-slope);}
    }
    if(y>221&&dx>148&&dx<487)continue;
   }else if(profile==='thatch'){
    const x=u*484,edge=164-.035*x-Math.max(0,x-310)*.48;
    if(v*347>edge||top>edge*h/347-4)continue;
    f=(j-top)/(edge*h/347-top);
   }else if(profile==='stoneRoof'){
    const x=u*600,y=v*380;
    coverage=smooth(102,171,x)*(1-smooth(422,488,x))*(1-smooth(201,226,y));
    f=Math.abs(y-(93+Math.max(0,x-213)*.405+Math.max(0,201-x)*.57))/24;
   }else if(light&&v>.38)continue;
   if(f>1.22||profile==='chime'&&v>=.18)continue;
   const grain=snowGrain(i,j),drift=snowNoise(i*.091,j*.126);
   const depth=f+.38*(drift-.5)+.17*(grain-.5);
   const edge=smooth(.51,1,depth);
   const shade=23*edge+10*(.56-drift)+6*(.5-grain);
   const paper=(d[k]+d[k+1]+d[k+2])/765;
   d[k]=248-shade;d[k+1]=250-.68*shade;d[k+2]=247-.30*shade;
   d[k+3]=a*coverage*(.68+.29*paper)*(1-smooth(.61,1,depth));
  }
 }
 c.putImageData(pixels,0,0);
 tile={art,key,bank};bank.set(key,tile);capTiles.add(tile);capPixels+=w*h;
 while(capTiles.size>96||capPixels>1600000){
  const first=capTiles.values().next().value;
  capTiles.delete(first);first.bank.delete(first.key);capPixels-=first.art.width*first.art.height;
 }
 return art;
}
function surfaceSnow(c,im,load,rect,frame,profile='stone'){
 if(!(load>.005)||!im?.width||!im.height)return;
 const alpha=c.globalAlpha;
 c.globalAlpha=alpha*Math.sqrt(unit(load));
 c.drawImage(surfaceMask(im,frame,profile),...rect);
 c.globalAlpha=alpha;
}
// Frost the painted upper edges once. Use the same brush for the wind
// pass and the front pass, without an extra draw per visible tuft.
const snowyHeads=new WeakMap(),headTiles=new Set();
function snowHead(source,load){
 if(!(load>.07)||!source?.width)return source;
 const heavy=load>.51,slot=heavy?1:0;
 let pair=snowyHeads.get(source);
 if(!pair)snowyHeads.set(source,pair=[]);
 const old=pair[slot];
 if(old){headTiles.delete(old);headTiles.add(old);return old.art;}
 const scale=Math.min(1,208/Math.max(source.width,source.height));
 const w=Math.max(1,Math.round(source.width*scale)),h=Math.max(1,Math.round(source.height*scale));
 const art=canvas(w,h),c=art.getContext('2d');
 c.drawImage(source,0,0,w,h);
 c.globalCompositeOperation='source-in';
 const ice=c.createLinearGradient(0,0,0,h);
 ice.addColorStop(0,'#ffffff');ice.addColorStop(.43,'#e3f0f8');
 ice.addColorStop(.71,'#c2d3e7a0');ice.addColorStop(1,'#c4dbea00');
 c.fillStyle=ice;c.globalAlpha=heavy?.97:.65;c.fillRect(0,0,w,h);
 c.globalCompositeOperation='destination-out';c.globalAlpha=heavy?.53:.75;
 c.drawImage(source,0,h*(heavy?.046:.021),w,h);
 c.globalCompositeOperation='destination-over';c.globalAlpha=1;
 c.drawImage(source,0,0,w,h);
 const entry=pair[slot]={pair,slot,art};
 headTiles.add(entry);
 if(headTiles.size>56){
  const oldest=headTiles.values().next().value;
  headTiles.delete(oldest);oldest.pair[oldest.slot]=null;
 }
 return art;
}
const lakePaperMasks=new WeakMap();
function lakePaper(im){
 if(!im)return null;
 if(lakePaperMasks.has(im))return lakePaperMasks.get(im);
 // Ice and winter water share this outline. The backing keeps the original paper color beneath both washes.
 const w=Math.min(810,im.width),h=Math.round(w*im.height/im.width),mask=canvas(w,h),m=mask.getContext('2d');
 m.drawImage(im,0,0,w,h);m.globalCompositeOperation='source-in';m.fillStyle='#fafaf7';m.fillRect(0,0,w,h);
 const art=canvas(w,h),c=art.getContext('2d');
 for(let i=0;i<5;i++)c.drawImage(mask,0,0);
 lakePaperMasks.set(im,art);
 return art;
}
const lakeIceEdges=new WeakMap();
function iceEdges(im){
 const w=Math.min(368,im.width),h=Math.round(w*im.height/im.width),art=canvas(w,h),c=art.getContext('2d');
 c.drawImage(im,0,0,w,h);
 const outline=c.getImageData(0,0,w,h).data;
 c.clearRect(0,0,w,h);c.drawImage(lakePaper(im),0,0,w,h);c.drawImage(im,0,0,w,h);
 const pixels=c.getImageData(0,0,w,h),alpha=new Uint8Array(w*h),distance=new Float32Array(w*h);
 for(let i=0;i<distance.length;i++){alpha[i]=pixels.data[i*4+3];distance[i]=outline[i*4+3]>28?w+h:0;}
 // Measure inward from the painted shore. The two passes approximate a circular distance without tracing the outline each frame.
 for(let y=1;y<h;y++)for(let x=1;x<w-1;x++){
  const i=y*w+x;
  distance[i]=Math.min(distance[i],distance[i-1]+1,distance[i-w]+1,distance[i-w-1]+1.414,distance[i-w+1]+1.414);
 }
 for(let y=h-2;y>=0;y--)for(let x=w-2;x>=1;x--){
  const i=y*w+x;
  distance[i]=Math.min(distance[i],distance[i+1]+1,distance[i+w]+1,distance[i+w-1]+1.414,distance[i+w+1]+1.414);
 }
 let deepest=1;
 for(const d of distance)if(d<w+h)deepest=Math.max(deepest,d);
 for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i++){
  const u=x/w,v=y/h;
  const edge=.75*Math.sin(12*u+16*v)+.41*Math.sin(57*u-41*v)+.21*Math.cos(104*u+77*v);
  distance[i]=distance[i]/deepest-edge*.034-(u-.5)*.06;
 }
 return {art,c,pixels,alpha,distance,key:null};
}
function partialLakeIce(im,amount,thawing,thawWash=0){
 const amountStep=Math.round(amount*48);
 if(!im||!amountStep)return null;
 let tile=lakeIceEdges.get(im);
 if(!tile){tile=iceEdges(im);lakeIceEdges.set(im,tile);}
 const glass=thawing?Math.round(unit(thawWash)*8)/8:0;
 const key=amountStep+':'+thawing+':'+glass;
 if(tile.key===key)return tile.art;
 tile.key=key;
 const level=amountStep/48,limit=thawing?1-level:1.10*level;
 const softness=.052,strength=thawing?smooth(0,.09,level):smooth(0,.15,level);
 const {distance,pixels,alpha}=tile;
 for(let i=0;i<distance.length;i++){
  const inside=smooth(limit-softness,limit+softness,distance[i]);
  // Thin spring ice lets the water show through. Keep the edge readable where it meets open water.
  const clear=glass?glass*.34*smooth(limit-.008,limit+.065,distance[i]):0;
  pixels.data[i*4+3]=alpha[i]*strength*(thawing?inside:1-inside)*(1-clear);
 }
 tile.c.putImageData(pixels,0,0);
 return tile.art;
}
const environment=()=>typeof module==='object'?require('./environment.js'):globalThis.ForestEnvironment;
// Screen-space flakes are readable even when the camera pulls back from the snow-covered forest.
const MAX_FLAKES=116;
const snowMotion=new WeakMap();
const snowflakes=Array.from({length:MAX_FLAKES},(_,i)=>{
 const depth=frnd(i,31)**1.7;
 return {x:frnd(i,32),y:frnd(i,33),phase:frnd(i,34)*TWO_PI,
  size:4.7+4.3*depth,opacity:.71+.23*depth,speed:23+34*depth,
  sway:3+6*depth,drift:.60+.55*depth};
});
let flakeArt;
function snowflakeArt(){
 if(flakeArt)return flakeArt;
 const art=canvas(24,24),c=art.getContext('2d');
 const edge=c.createRadialGradient(12,12,1,12,12,11);
 edge.addColorStop(0,'rgba(97,125,146,.67)');
 edge.addColorStop(.53,'rgba(97,125,146,.47)');
 edge.addColorStop(1,'rgba(97,125,146,0)');
 c.fillStyle=edge;c.fillRect(0,0,24,24);
 c.translate(12,12);c.rotate(-.38);c.scale(.86,1.1);
 const face=c.createRadialGradient(0,0,0,0,0,8.4);
 face.addColorStop(.40,'#f6fbff');
 face.addColorStop(.73,'rgba(241,248,252,.86)');
 face.addColorStop(1,'rgba(241,248,252,0)');
 c.fillStyle=face;c.fillRect(-10,-10,20,20);
 flakeArt=art;
 return art;
}
function snowfall(c,s,w,h,t){
 const intensity=unit(environment().precipitation(s,'snow'));
 if(!intensity||w<=0||h<=0){snowMotion.delete(c);return;}
 const still=s.settings.reducedMotion,time=still?0:t;
 const screenDensity=Math.max(.7,Math.min(1.15,Math.sqrt(w*h/(393*730))));
 const amount=Math.min(MAX_FLAKES,104*screenDensity*(intensity**.85)*(still?.3:1));
 const art=snowflakeArt(),margin=6,spanX=w+2*margin,spanY=h+2*margin;
 const wind=Math.cos(s.weather.wind_dir||0)*s.weather.wind*.46;
 let drift=0;
 if(still)snowMotion.delete(c);
 else{
  // Integrate consecutive frames so a change in wind does not shift flakes already in the air.
  const previous=snowMotion.get(c),elapsed=time-(previous?.time??Infinity);
  drift=elapsed>=0&&elapsed<=.25?previous.drift+elapsed*(previous.wind+wind)/2:time*wind;
  snowMotion.set(c,{time,wind,drift});
 }
 c.save();
 for(let i=0;i<Math.ceil(amount);i++){
  const f=snowflakes[i];
  const sway=Math.sin(time*.9+f.phase)*f.sway;
  const x=((f.x*spanX+drift*f.drift+sway)%spanX+spanX)%spanX-margin;
  const y=(f.y*spanY+time*f.speed)%spanY-margin;
  c.globalAlpha=f.opacity*Math.min(1,amount-i);
  c.drawImage(art,x-f.size/2,y-f.size/2,f.size,f.size);
 }
 c.restore();
}
function lakeLightProfile(s,phaseStrength=moonStrength){
 const E=environment();
 const sun=E.solar(s);
 const t=E.dayTime(s), forced=s.previewTime;
 const morning=forced?Number(forced==='morning'):smooth(0,22,t)*(1-smooth(151,191,t));
 const dusk=forced?Number(forced==='dusk'):smooth(523,552,t)*(1-smooth(589,620,t));
 const night=forced?Number(forced==='night'||forced==='deep'):smooth(600,648,t)*(1-smooth(1100,1150,t));
 // Sample the calendar at the start of this evening so a shifted calendar never changes the moon mid-night.
 const evening=s.worldTick-t+600, epoch=s.environment?.calendar?.start??0;
 const days=Math.floor(Math.max(0,evening-epoch)/E.DAY_SECONDS),phase=(days+1)%8;
 const incident=unit((E.weatherProfile(s).brightness-.80)/(1-.80));
 const precipitation=Math.max(E.precipitation(s,'rain'),E.precipitation(s,'snow'),E.precipitation(s,'fog'));
 const clear=incident**2*(1-unit(precipitation))**2;
 const calm=1-.63*smooth(18,65,s.weather.wind);
 return {sun,morning:morning*clear*calm,dusk:dusk*clear*calm,wash:dusk*incident*(1-unit(precipitation)*.86),moon:night*clear*calm*phaseStrength[phase],phase};
}
// A single translucent brush shared by the lake, bends of the active creek and
// liquid puddles. Each caller clips to its water. The brush moves towards the
// sun, opposite to the way shadows fall, without moving the shoreline itself.
let reflectionBrush;
function waterSun(c,x,y,rx,ry,sun,strength){
 const opacity=c.globalAlpha*strength*(.48*sun.direct+.52*sun.warmth);
 if(opacity<.008)return;
 if(!reflectionBrush){
  const tile=canvas(160,192),g=tile.getContext('2d');
  g.translate(80,96);g.scale(80,96);
  // Short, broken pools of light leave water between the glints.
  for(const [u,v,w,h,a] of [[-.12,-.45,.78,.39,.52],[.15,-.17,.68,.26,.56],
    [-.14,.09,.81,.21,.48],[.31,.29,.59,.20,.29],[-.23,.55,.54,.26,.26]]){
   g.save();g.translate(u,v);g.scale(w,h);g.globalAlpha=a;
   const glow=g.createRadialGradient(0,0,0,0,0,1);
   glow.addColorStop(0,'#fffaca');glow.addColorStop(.38,'#ffe39799');glow.addColorStop(1,'#ffbc6200');
   g.fillStyle=glow;g.fillRect(-1,-1,2,2);g.restore();
  }
  g.fillStyle='#fffce3';
  for(const p of shimmerPoints){
   g.globalAlpha=.77*p.taper;
   g.beginPath();g.ellipse(p.x*.89+.18*Math.sin(12*p.y),p.y,.018+.185*p.length,.005+.007*p.length,0,0,TWO_PI);g.fill();
  }
  reflectionBrush=tile;
 }
 const a=c.globalAlpha,dx=rx*(.44-.11*sun.elevation),dy=ry*(.83-.27*sun.elevation);
 c.globalAlpha=unit(opacity);
 c.drawImage(reflectionBrush,x-.43*sun.cast*rx-dx,y-.07*ry-dy,2*dx,2*dy);
 c.globalAlpha=a;
}
function moonArt(phase){
 if(moons[phase])return moons[phase];
 const art=canvas(96,96),c=art.getContext('2d'),x=48,r=26;
 const glow=c.createRadialGradient(x,x,2,x,x,43);
 glow.addColorStop(0,'rgba(225,248,255,.63)');
 glow.addColorStop(.4,'rgba(176,227,250,.27)');
 glow.addColorStop(1,'rgba(135,200,236,0)');
 c.fillStyle=glow;c.fillRect(0,0,96,96);
 const wax=phase<=4, side=wax?1:-1;
 const edge=Math.cos(phase*Math.PI/4)*r*side*1.333;
 c.beginPath();
 if(wax)c.arc(x,x,r,-Math.PI/2,Math.PI/2);
 else c.arc(x,x,r,Math.PI/2,3*Math.PI/2);
 c.bezierCurveTo(x+edge,x+side*r,x+edge,x-side*r,x,x-side*r);
 c.closePath();
 const face=c.createLinearGradient(32,30,65,66);
 face.addColorStop(0,'#fffff8');face.addColorStop(1,'#c5e7f5');
 c.fillStyle=face;c.fill();
 // Soften the reflected disk before sampling its ripples. Cache the result per phase.
 const soft=canvas(art.width,art.height),ink=soft.getContext('2d');
 if(!('filter' in ink)){moons[phase]=art;return art;}
 ink.filter='blur(3.2px)';
 ink.drawImage(art,0,0);
 moons[phase]=soft;
 return soft;
}

function puddleMoon(c,shape,light,time,wind,sips){
 const {x,y,rx,ry,amount,seed}=shape;
 const size=.48+.52*Math.sqrt(amount),width=Math.min(53,rx*.88)*size,height=Math.min(32,ry*1.4)*size;
 const mx=x+rx*.18,my=y-ry*.32,art=moonArt(light.phase);
 const rings=sips.map(({x:fromX,y:fromY,age})=>{
  const dx=(fromX-x)/rx,dy=(fromY-y)/ry,reach=.76/Math.max(.76,Math.hypot(dx,dy));
  return {x:x+(fromX-x)*reach,y:y+(fromY-y)*reach,age:unit(age/1.25)};
 });
 let nearby=0;
 for(const ring of rings){
  const distance=Math.hypot((ring.x-mx)/rx,(ring.y-my)/ry);
  nearby=Math.max(nearby,(1-smooth(.18,.96,distance))*Math.sin(ring.age*Math.PI));
 }
 const sway=unit(wind*.8+nearby*.72),opacity=c.globalAlpha;
 c.save();c.globalCompositeOperation='screen';
 c.globalAlpha=opacity*light.moon*.87;
 if(sway<.025)c.drawImage(art,mx-width/2,my-height/2,width,height);
 else{
  // Six horizontal pieces share the lake's softened lunar phase.
  const left=mx-width/2,top=my-height/2,band=height/6,source=art.height/6;
  for(let i=0;i<6;i++){
   const wave=Math.sin(time*2.65+seed+i*1.27)+.45*Math.sin(time*4.1-i*.93);
   const dx=wave*sway*width*.11,cut=band*sway*(i%2?.30:.12);
   c.drawImage(art,0,i*source,art.width,source,left+dx,top+i*band,width,band-cut);
  }
 }
 c.strokeStyle='#e2f4ef';c.lineWidth=.9;
 for(const ring of rings){
  const radius=1.4+ring.age*Math.min(17,rx*.42);
  c.globalAlpha=opacity*light.moon*.62*Math.sin(ring.age*Math.PI)*(1-ring.age*.46);
  c.beginPath();c.ellipse(ring.x,ring.y,radius,radius*Math.min(.44,ry/rx),0,.22,TWO_PI-.24);c.stroke();
 }
 c.restore();
}
// Keep one phase of the five-second animation in memory. Only the first visit to each
// frame needs to bend the bitmap and mask the ripples.
const moonRippleFrames=[];
let moonRipplePhase;
const moonRippleBands=[
 [32,33,25,1.3,.24,0],[57,43,37,2.1,.30,2.1],
 [42,57,47,1.45,.26,3.4],[61,64,30,1.72,.23,4.5]
];
function moonRipple(phase,time){
 if(moonRipplePhase!==phase){
  moonRipplePhase=phase;
  moonRippleFrames.length=0;
 }
 const frame=(Math.floor(time*12)%60+60)%60;
 if(moonRippleFrames[frame])return moonRippleFrames[frame];
 const art=moonArt(phase),result=canvas(art.width,art.height),ctx=result.getContext('2d');
 const angle=frame*TWO_PI/60;
 // The rows touch, keeping the moon whole as the edge follows two overlapping waves.
 for(let row=0;row<art.height;row+=2){
  const dx=2.65*Math.sin(angle+row*.163)+1.45*Math.sin(2*angle-row*.094+1.7);
  ctx.drawImage(art,0,row,art.width,2,dx,row,art.width,2);
 }
 ctx.globalCompositeOperation='destination-out';
 for(const [x,y,width,height,opacity,offset] of moonRippleBands){
  const px=x+Math.sin(angle+offset)*3,py=y+Math.sin(angle+offset)*2,left=px-width/2;
  const fade=ctx.createLinearGradient(left,0,left+width,0);
  fade.addColorStop(0,'transparent');
  fade.addColorStop(.27,`rgba(0,0,0,${opacity*.6})`);
  fade.addColorStop(.58,`rgba(0,0,0,${opacity})`);
  fade.addColorStop(1,'transparent');
  ctx.fillStyle=fade;ctx.fillRect(left,py,width,height);
 }
 moonRippleFrames[frame]=result;
 return result;
}
const shimmerOpacity=[.25,.53,.91];
// Reuse three stroke buffers. At maximum density a single band can hold all
// the points. Never construct per-ripple objects while drawing a frame.
const shimmerBands=shimmerOpacity.map(()=>new Float64Array(3*shimmerPoints.length));
const shimmerSizes=new Uint16Array(shimmerBands.length);
const lakeShimmer={
 morning:{ink:'#faffef',speed:1.25,len:14,x:0,width:.54,strokes:72},
 dusk:{ink:'#fff1be',speed:.90,len:24,x:0,width:.54,strokes:64},
 moon:{ink:'#f0fbff',speed:.76,len:22,x:-.19,width:.85,strokes:68}
};
function moonReflection(lake,height=576){
 return {x:lake.cx+lake.ru*lakeShimmer.moon.x,y:lake.cy-18/height};
}
function shimmer(c,kind,x,y,rx,ry,t,amount,still){
 const spec=lakeShimmer[kind], moonWidth=kind==='moon'?.68+.36*amount:1;
 c.strokeStyle=spec.ink;c.lineCap='round';
 shimmerSizes.fill(0);
 const count=still?24:spec.strokes;
 for(let i=0;i<count;i++){
  const p=shimmerPoints[i], wave=Math.sin(t*spec.speed*p.rate+p.offset);
  const flash=(.5+.5*wave)**3*p.taper;
  if(flash<.13)continue;
  const k=flash>.67?2:flash>.38?1:0,band=shimmerBands[k],index=shimmerSizes[k];
  band[index]=x+rx*(spec.x+p.x*spec.width*moonWidth)+wave*2.8;
  band[index+1]=y+p.y*ry+wave*1.2;
  band[index+2]=(2.4+p.length*spec.len)*(.7+.55*flash);
  shimmerSizes[k]+=3;
 }
 for(let band=0;band<shimmerBands.length;band++){
  const points=shimmerBands[band],size=shimmerSizes[band];
  if(!size)continue;
  c.beginPath();c.globalAlpha=amount*shimmerOpacity[band];c.lineWidth=1.05+band*.40;
  for(let i=0;i<size;i+=3){
   const px=points[i],py=points[i+1],len=points[i+2];
   c.moveTo(px-len/2,py);c.lineTo(px+len/2,py+.22);
  }
  c.stroke();
 }
}
// The bank art already supplies the liquid mask (also during thaw). Leave
// a pool of warm colour under the western sun, feathering to cool water at
// either side. Keep the paper grain and use only one small sheet per source.
const eveningWashes=new WeakMap();
function eveningWater(image,lake){
 let tile=eveningWashes.get(image);
 if(tile)return tile;
 const scale=Math.min(1,540/image.width),width=Math.round(image.width*scale),height=Math.round(image.height*scale);
 tile=canvas(width,height);
 const q=tile.getContext('2d');
 const x=(lake.cx-1.05+.43*lake.ru)/2.25*width,y=(lake.cy+.25-.10*lake.rv)/1.50*height;
 q.translate(x,y);q.scale(lake.ru/2.25*width,lake.rv/1.5*height*1.08);q.rotate(.24);
 const pool=q.createRadialGradient(0,0,0,0,0,1.25);
 pool.addColorStop(0,'#fdb96844');
 pool.addColorStop(.13,'#e8956214');
 pool.addColorStop(.30,'#68828ba1');
 pool.addColorStop(.52,'#28647ace');
 pool.addColorStop(1,'#43847bd2');
 q.fillStyle=pool;q.fillRect(-5,-4,10,8);
 for(const [u,v,w,h] of [[-.17,.19,.42,.095],[.14,-.21,.25,.048],[.24,.39,.48,.13],[-.09,-.49,.46,.13]]){
  q.save();q.translate(u,v);q.rotate(-.24);q.scale(w,h);
  const gap=q.createRadialGradient(0,0,0,0,0,1);
  gap.addColorStop(0,'#5476788b');gap.addColorStop(1,'#63828c00');
  q.fillStyle=gap;q.fillRect(-1,-1,2,2);q.restore();
 }
 // Feather only the colour. Applying the source last retains its exact
 // coverage at translucent banks and in the gaps between ice floes.
 q.setTransform(lake.ru/2.25*width,0,0,lake.rv/1.50*height,
  (lake.cx-1.05)/2.25*width,(lake.cy+.25)/1.50*height);
 const edge=q.createRadialGradient(0,0,0,0,0,1.17);
 edge.addColorStop(0,'#000');edge.addColorStop(.72,'#000');
 edge.addColorStop(.84,'#000c');edge.addColorStop(1,'#0000');
 q.globalCompositeOperation='destination-in';q.fillStyle=edge;q.fillRect(-3,-3,6,6);
 q.setTransform(1,0,0,1,0,0);
 q.globalCompositeOperation='destination-atop';q.drawImage(image,0,0,width,height);
 eveningWashes.set(image,tile);
 return tile;
}
function lakeLight(c,s,lake,w,h,t,floor,duskArt,includeFloor=false){
 if(!environment()||!floor)return;
 const p=lakeLightProfile(s), strongest=Math.max(p.morning,p.dusk,p.moon);
 if(includeFloor)c.drawImage(floor,1.05*w,-.25*h,2.25*w,1.5*h);
 if(Math.max(strongest,p.wash,p.sun.direct,p.sun.warmth)<.01)return includeFloor;
 const x=lake.cx*w,y=lake.cy*h,rx=lake.ru*w,ry=lake.rv*h;
 const still=s.settings.reducedMotion,time=still?0:t;
 c.save();
 const base=c.globalAlpha;
 if(duskArt&&p.wash>=.01){
  const source=typeof duskArt==='function'?duskArt():duskArt;
  c.globalAlpha=base*p.wash*(typeof duskArt==='function'?.72:1);
  c.drawImage(eveningWater(source,lake),1.05*w,-.25*h,2.25*w,1.5*h);
 }
 if(strongest>=.01||p.sun.direct>=.01||p.sun.warmth>=.01){
  c.beginPath();c.ellipse(x,y,rx*.91,ry*.89,0,0,TWO_PI);c.clip();
  c.globalAlpha=base;
  waterSun(c,x,y,rx,ry,p.sun,.94);
  c.globalCompositeOperation='screen';
  if(p.moon>=.01){
   c.globalAlpha=base*p.moon;
   const moon=moonReflection(lake,h);
   c.drawImage(moonRipple(p.phase,time),moon.x*w-48,moon.y*h-48);
  }
  const sunX=x-.43*p.sun.cast*rx;
  if(p.morning>=.01)shimmer(c,'morning',sunX,y,rx,ry,time,base*p.morning,still);
  if(p.dusk>=.01)shimmer(c,'dusk',sunX,y,rx,ry,time,base*p.dusk,still);
  if(p.moon>=.01)shimmer(c,'moon',x,y,rx,ry,time,base*p.moon,still);
 }
 c.restore();
 return includeFloor;
}
// Small reusable washes, placed in lake coordinates beneath the reeds and the passing fish.
let bowWash,fogWash,starWash;
function lakeBow(){
 if(bowWash)return bowWash;
 const art=canvas(760,370),c=art.getContext('2d');
 c.scale(1,.74);
 const ink=c.createRadialGradient(380,444,0,380,444,438);
 for(const [r,col] of [[0,'#ede4ff00'],[.68,'#ede4ff00'],[.74,'#b9a5ee55'],[.775,'#8ed9ff88'],
  [.81,'#acedd289'],[.846,'#ffed98ad'],[.87,'#ffb68895'],[.9,'#fa968073'],[.965,'#ffc99e00']])ink.addColorStop(r,col);
 c.fillStyle=ink;c.fillRect(0,0,760,500);
 const mask=c.createRadialGradient(380,75,0,380,75,380);
 mask.addColorStop(0,'#fff');mask.addColorStop(.52,'#ffffffcf');mask.addColorStop(1,'#ffffff00');
 c.globalCompositeOperation='destination-in';c.fillStyle=mask;c.fillRect(0,0,760,500);
 return bowWash=art;
}
function lakeMist(){
 if(fogWash)return fogWash;
 const art=canvas(384,92),c=art.getContext('2d');
 for(let i=0;i<14;i++){
  const x=80+222*snowGrain(i,14),y=27+36*snowGrain(i,39);
  c.save();c.translate(x,y);c.scale(42+38*snowGrain(i,32),10+17*snowGrain(i,11));
  const cloud=c.createRadialGradient(0,0,0,0,0,1);
  cloud.addColorStop(0,'#fffaf044');cloud.addColorStop(1,'#e5f8ff00');
  c.fillStyle=cloud;c.fillRect(-1,-1,2,2);c.restore();
 }
 return fogWash=art;
}
function fallingStar(){
 if(starWash)return starWash;
 const art=canvas(300,60),c=art.getContext('2d');
 const tail=c.createLinearGradient(0,0,270,0);
 tail.addColorStop(0,'#ccfaff00');tail.addColorStop(1,'#fff6cf');
 c.fillStyle=tail;c.beginPath();c.moveTo(0,30);c.lineTo(270,27);c.lineTo(270,33);c.fill();
 const glow=c.createRadialGradient(270,30,0,270,30,30);
 glow.addColorStop(0,'#fff');glow.addColorStop(.18,'#fff6d8db');glow.addColorStop(1,'#ffe2b200');
 c.fillStyle=glow;c.fillRect(240,0,60,60);
 c.fillStyle='#fffce7';c.beginPath();c.arc(270,30,3.6,0,Math.PI*2);c.fill();
 // The little horizontal flecks stay parallel to the shoreline when the brush is rotated.
 c.rotate(.49);
 for(let i=0;i<26;i++){
  const x=65+209*snowGrain(i,31),y=30+17*(snowGrain(i,49)-.5);
  c.globalAlpha=x/380;
  c.fillRect(x*.882-y*.471,x*.471+y*.882,3+10*snowGrain(i,17),1.2);
 }
 return starWash=art;
}
// The reflection and the direction of a friend's gaze use one trajectory.
function starPoint(t,still){
 const n=still?0:Math.floor(t/6),u=still?.61:t/6-n;
 return {u,x:-89+u*265+(still?0:30*Math.sin(n*3.5)),y:83-142*u+35*Math.sin(n*4)};
}
function skyLook(sky,response,pos,fraction){
 if(!sky||!response||sky.kind!==response.kind||response.kind==='mist')return null;
 const age=response.age+fraction;
 const star=response.kind==='meteor'?starPoint(sky.age+fraction,false):null;
 const dx=sky.point.x-pos.x+(star?star.x/360:0);
 const amount=response.strength*smooth(0,.45,age)*(1-smooth(response.span-.6,response.span,age));
 return {kind:'lake-sky',side:Math.sign(dx),amount,lift:star?star.u:.42};
}
function lakeSky(c,sky,w,h,fraction,still){
 if(!sky)return;
 const t=sky.age+(still?0:fraction),x=sky.point.x*w,y=sky.point.y*h;
 c.save();c.translate(x,y);
 if(!still)c.globalAlpha*=smooth(0,4,t)*(1-smooth(sky.duration-5,sky.duration,t));
 if(sky.kind==='rainbow'){
  c.globalAlpha*=.76;
  c.drawImage(lakeBow(),-176,-96,352,171);
 }else if(sky.kind==='mist'){
  for(let i=0;i<4;i++){
   const drift=still?0:Math.sin(i*2+t*.12)*22;
   c.drawImage(lakeMist(),(i%2?63:-63)-158+drift,-126+i*48,316,78);
  }
 }else{
  // A reflected trail moves upwards across the water in short, staggered passes.
  const star=starPoint(t,still),u=star.u;
  c.globalAlpha*=smooth(0,.36,u)*(1-smooth(.64,1,u));
  c.translate(star.x,star.y);c.rotate(-.49);
  c.drawImage(fallingStar(),-111,-12,123,24);
 }
 c.restore();
}
// Layer soft blue snow over the same ground plane as the walkers. Local coordinates
// are based on the size of one small friend, not the phone's screen resolution.
function snowBall(c,x,y,r,turn=0,squash=1){
 c.save();c.translate(x,y);c.rotate(turn);c.scale(r,r*squash);
 const wash=c.createRadialGradient(-.33,-.48,.09,0,0,1.12);
 wash.addColorStop(0,'#fffef5');wash.addColorStop(.52,'#f0f4f2');
 wash.addColorStop(.88,'#c2d1da');wash.addColorStop(1,'#a4b4c4');
 c.fillStyle=wash;c.strokeStyle='rgba(96,121,140,.45)';c.lineWidth=.067;
 c.beginPath();c.moveTo(-.94,.32);c.bezierCurveTo(-1.22,-.54,-.51,-1.11,.19,-.97);
 c.bezierCurveTo(.84,-.89,1.13,-.35,.95,.45);c.bezierCurveTo(.68,1.18,-.73,1.16,-.94,.32);
 c.fill();c.stroke();
 for(let i=0;i<11;i++){
  const angle=i*2.4,d=.17+.065*i;
  c.fillStyle=i%3?'rgba(133,153,159,.16)':'rgba(255,255,247,.84)';
  c.beginPath();c.arc(Math.cos(angle)*d,Math.sin(angle)*d,.045+.017*(i%4),0,Math.PI*2);c.fill();
 }
 c.restore();
}
function snowShadow(c,x,y,r){
 c.save();c.translate(x,y);c.scale(r*1.42,r*.38);
 const shade=c.createRadialGradient(0,0,0,0,0,1);
 shade.addColorStop(0,'rgba(67,87,101,.38)');shade.addColorStop(1,'rgba(77,106,116,0)');
 c.fillStyle=shade;c.fillRect(-1,-1,2,2);c.restore();
}
function snowFigure(c,r,w,h){
 const k=Math.min(1,r.life/150);
 c.save();c.translate(r.point.x*w,r.point.y*h);
 c.globalAlpha*=Math.min(1,k*4);
 snowShadow(c,0,0,10);
 c.scale(.86+.14*k,.25+.75*k);
 c.lineWidth=1.15;c.strokeStyle='#796250';c.lineCap='round';c.lineJoin='round';
 for(const side of [-1,1]){
  c.save();c.scale(side,1);c.beginPath();
  c.moveTo(4,-10);c.lineTo(11,-12);c.lineTo(14,side===1?-17:-14);
  c.moveTo(11,-12);c.lineTo(14,-11.6);c.stroke();c.restore();
 }
 snowBall(c,0,-8,9.25,0,.91);
 c.save();c.translate(-.7,-20);c.rotate(-.13);
 snowBall(c,0,0,7.25);
 c.fillStyle='#494135';
 for(const x of [-3.5,2.2]){c.beginPath();c.ellipse(x,-.5,.82,1.02,0,0,Math.PI*2);c.fill();}
 c.fillStyle='#bb7144';c.beginPath();c.moveTo(-.1,.1);c.lineTo(-4,1.5);c.lineTo(-.2,2.3);c.fill();
 // Two fallen leaves, with the smaller blade just peeking from the back.
 c.fillStyle='#85915c';c.beginPath();c.moveTo(0,-6);
 c.quadraticCurveTo(-7,-5,-7.8,-10);c.quadraticCurveTo(-1,-11,0,-6);c.fill();
 c.fillStyle='#6d7c47';c.beginPath();c.moveTo(-.6,-6);
 c.quadraticCurveTo(3,-14,9,-11);c.quadraticCurveTo(6,-5,-.6,-6);c.fill();
 c.strokeStyle='#b9c48b';c.lineWidth=.65;c.beginPath();c.moveTo(0,-6.2);c.lineTo(6,-10);c.stroke();
 c.restore();c.restore();
}
function snowGame(c,r,w,h,t,people,still){
 const [a,b]=people,home={x:r.point.x*w,y:r.point.y*h};
 if(!a||r.phase==='pair'&&!b)return;
 const u=still?.5:Math.min(1,t/2);
 for(const p of people){
  const side=b?(p.x<home.x?1:-1):p.face;
  const x=p.x+side*p.size*.37,y=p.y+1;
  const k=b?u*u*(3-2*u):0;
  const first=p===a,radius=first?4+5.25*u:3+4.25*u;
  const bx=x+(home.x-x)*k+(first?0:14*k);
  const by=y+(home.y-y)*k;
  const stack=!first&&!still?Math.max(0,(t-4.2)/.8):0;
  snowShadow(c,bx,by,radius);
  snowBall(c,bx-14*stack,by-radius-12.7*stack-10*Math.sin(Math.PI*stack),radius,
   still?0:side*(b?u*5:t*3),.94);
 }
 if(!b||still)return;
 for(const [from,to,start] of [[a,b,1.92],[b,a,3.04]]){
  const u=(t-start)/.84;
  if(u<0||u>=1.32)continue;
  const x=from.x+(to.x-from.x)*Math.min(1,u);
  const y=from.y+(to.y-from.y)*Math.min(1,u);
  if(u<=1){
   const lift=4*u*(1-u)*(20+Math.min(15,Math.abs(to.x-from.x)*.11));
   snowShadow(c,x,y,3.6);
   snowBall(c,x,y-from.size*.35*(1-u)-to.size*.3*u-lift,3.2,u*5);
  }else{
   c.save();const age=(u-1)/.32;c.globalAlpha*=1-age;c.fillStyle='#fffff5';
   for(let i=0;i<7;i++){
    c.beginPath();c.arc(x+age*11*Math.cos(i*2.4),y-to.size*.3-age*(16-2*i)+age*age*15,1.5-.7*age,0,Math.PI*2);c.fill();
   }
   c.restore();
  }
 }
}
return {snowFigure,snowGame,lakeSky,skyLook,canvas,staticTexture,snow,leafSnow,ruinSnow,mask,groundSnow,meadowSnow,groundSnowAt,snowLoad,snowHead,surfaceSnow,lakePaper,partialLakeIce,rainProfile,rain,snowfall,windRegions,windWeight,airbornePetals,classicGustFrame,grade,gradeOver,fog,lakeLightProfile,lakeLight,moonReflection,puddleMoon,waterSun};
});
