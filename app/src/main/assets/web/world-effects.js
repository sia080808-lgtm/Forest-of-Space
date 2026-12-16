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
// Wind particles live in stable world-space fields. Their own position controls the land-edge fade,
// so a viewport spanning the transition can see both kinds without restarting either animation.
const windWorld=()=>typeof module==='object'?require('./world.js'):globalThis.ForestWorld;
const windKinds={
 moss:{spring:['petal','petal','moss-green'],summer:['moss-green'],autumn:['moss-autumn','moss-autumn','moss-dry'],winter:['moss-dry']},
 bamboo:{spring:['bamboo-green'],summer:['bamboo-green'],autumn:['bamboo-ochre','bamboo-green'],winter:['bamboo-dry']},
 meadow:{
  spring:['grass-green','grass-dry'],summer:['grass-green','grass-green','grass-dry'],
  autumn:['grass-fluff','grass-fluff','grass-fluff','grass-fluff','grass-dry'],
  winter:['grass-winter-fluff','grass-winter-fluff','grass-winter-fluff','grass-winter-fluff','grass-dry']
 }
};
const breezeSeeds=[44,91,82].map((count,field)=>Array.from({length:count},(_,index)=>{
 const key=index+field*121;
 return {index:key,front:index%4===1||index%4===3,
  x:rainGrain(key*2.13+11),y:rainGrain(key*3.62+4),offset:rainGrain(key*3.11+90),
  duration:5.3+rainGrain(key*.73+8)*3.4,ink:.54+rainGrain(key*4.29)*.46,
  size:rainGrain(key*6.15+2),roll:rainGrain(key*2.18+77)*6.283,variety:rainGrain(key*5.21+1),
  threshold:rainGrain(key*1.23-48)*.86};
}));
function windRegions(s){
 const W=windWorld(),forest=W.REGIONS.forest,band=W.BAMBOO_BAND;
 const meadow={...W.MAP_SIDES,y0:W.SOUTH_STREAM.end,y1:W.SOUTH_SCROLL_END};
 const north=W.areaOpen(s,'lower'),south=W.areaOpen(s,'meadow');
 return [
  {id:'moss',x0:forest.x0,x1:forest.x1,y0:north?band.y1:forest.y0,y1:forest.y1,
   west:.14,east:.20,north:north?.40:.19,south:.30,field:0},
  ...(north?[{id:'bamboo',x0:band.x0,x1:band.x1,y0:band.y0-.05,y1:band.y1+.29,
   west:.16,east:.16,north:.24,south:.55,field:1}]:[]),
  ...(south?[{id:'meadow',x0:meadow.x0,x1:meadow.x1,y0:meadow.y0-.34,y1:meadow.y1+.08,
   west:.16,east:.16,north:.64,south:.29,field:2}]:[])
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
function windPetals(s,cal,W,zone){
 const season=airbornePetals(s,cal);
 if(!season)return 0;
 const trees=typeof module==='object'?require('./trees.js'):globalThis.ForestTrees;
 let blossom=0;
 for(const tree of trees.active(s))if(W.areaContains(s,tree)&&windWeight(zone,tree.x,tree.y)>0)
  blossom=Math.max(blossom,trees.blossoms(tree));
 return season*blossom;
}
function windKind(region,season,seed,petals){
 const types=windKinds[region][season]??windKinds[region].summer;
 const kind=types[Math.floor(types.length*seed.variety)];
 return kind==='petal'&&seed.size>=petals?'moss-green':kind;
}
function wrapWind(value,span){
 // A particle wraps outside the field's transparent edges, never at the viewport.
 const pad=.18,loop=span+pad*2;
 return ((value+pad)%loop+loop)%loop-pad;
}
function windParticles(s,view,time,cal,{
 front,headingX=Math.cos(s.weather.wind_dir??0),headingY=Math.sin(s.weather.wind_dir??0)
}={}){
 if(!cal||s.settings.reducedMotion)return [];
 const rain=environment().precipitation(s,'rain');
 const wind=s.weather.wind??0,gust=unit((wind-11)/40+rain*.43);
 // Convert the original screen sweep to world units at the normal drawing scale.
 const sweep=(20+wind*2.2)/360,fall=(35+rain*90+wind*.4)/576;
 const season=cal.id,from=cal.prev??season,blend=unit(cal.blend??1);
 const passive=(from==='autumn'?1-blend:0)+(season==='autumn'?blend:0);
 const out=[];
 for(const zone of windRegions(s)){
  if(view&&(zone.x1<view.x0||zone.x0>view.x1||zone.y1<view.y0||zone.y0>view.y1))continue;
  const strength=Math.max(gust,zone.id==='moss'?.13*passive:0);
  if(strength<=0)continue;
  const petals=zone.id==='moss'?windPetals(s,cal,windWorld(),zone):0;
  const width=zone.x1-zone.x0,depth=zone.y1-zone.y0;
  for(const p of breezeSeeds[zone.field]){
   if(front!==undefined&&p.front!==front)continue;
   const density=smooth(p.threshold-.13,p.threshold+.16,strength);
   if(density<=0)continue;
   const age=time/p.duration+p.offset,cycle=Math.floor(age),u=age-cycle;
   const elapsed=(u-.5)*p.duration,pace=.73+.54*p.size;
   const sx=.72*p.x+.28*rainGrain(p.index+cycle*4.45),sy=.71*p.y+.29*rainGrain(p.index*.65+cycle*7.31);
   const drift=pace*(sweep*elapsed+.054*Math.sin(elapsed*1.8+p.roll));
   const flutterX=Math.sin(p.roll+elapsed*(.9+p.size*1.5))*(.028+p.size*.042);
   const flutterY=Math.sin(p.roll+elapsed*(1.1+p.size*1.4))*(.009+p.size*.013);
   const settling=zone.id==='meadow'?.76:.96;
   const x=zone.x0+wrapWind(sx*width+headingX*drift+flutterX,width);
   const y=zone.y0+wrapWind(sy*depth+headingY*drift*.625+fall*settling*elapsed+flutterY,depth);
   if(view&&(x+.06<view.x0||x-.06>view.x1||y+.06<view.y0||y-.06>view.y1))continue;
   const weight=windWeight(zone,x,y);
   if(weight<=.006)continue;
   const envelope=smooth(0,.09,u)*(1-smooth(.87,1,u));
   const opacity=weight*envelope*density*p.ink*(p.front?.98:.68)*(.62+.38*strength);
   if(opacity<.015)continue;
   const angle=p.roll+elapsed*(.8+p.size*2.2)*(p.index%2?1:-1);
   const squash=.30+.70*Math.abs(Math.cos(p.roll+elapsed*(1.4+p.size*1.8)));
   const size=10+p.size*5;
   const kind=windKind(zone.id,season,p,petals),previous=windKind(zone.id,from,p,petals);
   out.push({region:zone.id,kind,previous,mix:kind===previous?1:blend,x,y,size,angle,squash,opacity,index:p.index,front:p.front});
  }
 }
 return out;
}
// 1.1.4 (렉 줄이기): the whole-frame CSS filter (brightness/saturate) was ~65% of a frame's drawing. The same light is
// now made with plain composites that the GPU does cheaply: brightness below 1 multiplies by a grey, above 1 adds the
// picture again with 'lighter' (x·b exactly), and saturation below 1 lays grey with the 'saturation' blend at 1−s.
// Saturation above 1 (at most 1.05, a summer noon) is left as it is.
function light(c,s,w,h,src){const E=typeof module==='object'?require('./environment.js'):globalThis.ForestEnvironment,p=E.lighting(s),b=p.brightness,sat=p.saturation;c.save();
 if(b<.995){const v=Math.round(255*b);c.globalCompositeOperation='multiply';c.fillStyle=`rgb(${v},${v},${v})`;c.fillRect(0,0,w,h);}
 else if(b>1.005&&src){c.globalCompositeOperation='lighter';c.globalAlpha=Math.min(1,b-1);c.drawImage(src,0,0,w,h);c.globalAlpha=1;}
 if(sat<.995){c.globalCompositeOperation='saturation';c.globalAlpha=1-sat;c.fillStyle='#808080';c.fillRect(0,0,w,h);c.globalAlpha=1;}
 c.globalCompositeOperation='source-over';for(const t of p.tints){if(t.alpha<=0)continue;c.fillStyle=`rgba(${t.color.map(Math.round).join(',')},${t.alpha})`;c.fillRect(0,0,w,h);}c.restore();}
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
function snowPaper(bounds,extent,width,height){
 const scale=Math.min(.72,Math.sqrt(SNOW_PIXELS/(width*height)));
 const w=Math.max(1,Math.floor(width*scale)),h=Math.max(1,Math.floor(height*scale));
 const nx=Math.ceil((extent.x1-extent.x0)*20),ny=Math.ceil((extent.y1-extent.y0)*30);
 const art=canvas(w,h),ctx=art.getContext('2d'),pixels=ctx.createImageData(w,h);
 const powder=new Float32Array(w*h),specks=new Float32Array(w*h),threshold=new Float32Array(w*h);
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
  // Snow softens past the playable ground, with broad rounded drifts and smaller gaps.
  const dx=Math.max(bounds.x0-x,x-bounds.x1),dy=1.6*Math.max(bounds.y0-y,y-bounds.y1);
  const distance=Math.hypot(Math.max(0,dx),Math.max(0,dy))+Math.min(0,Math.max(dx,dy));
  const drift=snowNoise(x*3.8+11,y*5.7+2);
  edge[i]=Math.round(255*(1-smooth(-.065+drift*.19,.31+drift*.30,distance+(brush-.5)*.065)));
  const tint=-6+4*grain+6*broad+6*drift;
  pixels.data[i*4]=244+tint;pixels.data[i*4+1]=247+tint;pixels.data[i*4+2]=247+tint;
 }
 return {art,ctx,pixels,powder,specks,threshold,column,fraction,edge,extent,nx,ny,depth:new Float32Array((nx+1)*(ny+1))};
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
 const {art,ctx,pixels,powder,specks,threshold,column,fraction,edge,depth,nx,ny}=map;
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
   pixels.data[i*4+3]=alpha*edge[i];
   opacity+=alpha;
  }
 }
 ctx.putImageData(pixels,0,0);
 return opacity/(w*h);
}
function groundSnow(c,s,bounds,w,h,thaw=false){
 const size=[bounds.x0,bounds.y0,bounds.x1,bounds.y1,w,h].join(':');
 let layer=groundSnowMaps.get(c);
 if(layer?.size!==size){
  const extent={x0:bounds.x0-SNOW_MARGIN_X,x1:bounds.x1+SNOW_MARGIN_X,y0:bounds.y0-SNOW_MARGIN_Y,y1:bounds.y1+SNOW_MARGIN_Y};
  layer={size,art:null,opacity:0,blanket:0,extent};groundSnowMaps.set(c,layer);
 }
 if(layer.state===s&&layer.tick===s.worldTick&&layer.layout===s.layoutRevision&&layer.thaw===thaw)return layer;
 layer.state=s;layer.tick=s.worldTick;layer.layout=s.layoutRevision;layer.thaw=thaw;
 const sources=(s.patches??[]).filter(p=>p.exposure>0).map(p=>({
  x:p.x,y:p.y,exposure:p.exposure,depth:Math.round(unit((p.snowWater||0)/(12*p.exposure))*SNOW_LEVELS)/SNOW_LEVELS
 }));
 const key=(thaw?'spring|':'winter|')+sources.map(p=>p.x+':'+p.y+':'+p.exposure+':'+p.depth).join('|');
 if(key===layer.key)return layer;
 layer.key=key;
 if(!sources.some(p=>p.depth>.06)){layer.art=null;layer.opacity=0;layer.blanket=0;layer.settled=0;return layer;}
 // Packed ground whitens the viewport paper beyond the drifts. Falling flakes and roof snow do not.
 const exposed=sources.reduce((sum,p)=>sum+p.exposure,0);
 const settled=layer.settled=sources.reduce((sum,p)=>sum+p.depth*p.exposure,0)/exposed;
 layer.blanket=smooth(.60,.82,settled);
 const b=layer.extent;
 layer.map??=snowPaper(bounds,b,(b.x1-b.x0)*w,(b.y1-b.y0)*h);
 const W=globalThis.ForestWorld,B=globalThis.ForestBambooGrove;
 const bamboo=bounds.y0<-.8&&W?.areaOpen(s,'lower')&&B?(x,y)=>{
  const trail=y<W.BAMBOO_BAND.y1?B.trailX(y):W.bambooConnectorX(y);
  const side=smooth(.055,.40,Math.abs(x-trail));
  const drift=snowNoise(x*4.4+y*.6,y*5.8);
  const pathCover=.72+.24*smooth(.55,.86,settled);
  const melting=thaw?1-.18*(1-drift):1;
  return unit(settled*(pathCover+side*(.23+.39*drift))*melting);
 }:null;
 snowDepth(layer.map,sources,thaw,bamboo);
 layer.art=layer.map.art;layer.opacity=paintSnowPaper(layer.map);
 return layer;
}
function meadowSnow(c,bounds,w,h,settled,trail){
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
  const y=mix(bounds.y0,bounds.y1,j/ny),center=trail(y);
  const bank=smooth(bounds.y0,bounds.y0+.52,y);
  for(let k=0;k<=nx;k++,i++){
   const x=mix(bounds.x0,bounds.x1,k/nx);
   const drift=snowNoise(x*4.3+y*.8,y*5.4),scour=snowNoise(x*8.8,y*2.9+3.4);
   const trailCover=.83+.17*smooth(.035,.22,Math.abs(x-center));
   depth[i]=unit((level/32)*bank*trailCover*(.74+.34*drift+.14*scour));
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
 return map.pixels.data[(x+y*art.width)*4+3]/255;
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
function lakeLightProfile(s){
 const E=environment();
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
 return {morning:morning*clear*calm,dusk:dusk*clear*calm,wash:dusk*incident*(1-unit(precipitation)*.86),moon:night*clear*calm*moonStrength[phase],phase};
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
const lakeShimmer={
 morning:{ink:'#faffef',speed:1.25,len:14,x:-.02,width:1,strokes:72},
 dusk:{ink:'#fff1be',speed:.90,len:24,x:-.08,width:1,strokes:64},
 moon:{ink:'#f0fbff',speed:.76,len:22,x:-.19,width:.85,strokes:68}
};
function moonReflection(lake,height=576){
 return {x:lake.cx+lake.ru*lakeShimmer.moon.x,y:lake.cy-18/height};
}
function shimmer(c,kind,x,y,rx,ry,t,amount,still){
 const spec=lakeShimmer[kind], moonWidth=kind==='moon'?.68+.36*amount:1;
 c.strokeStyle=spec.ink;c.lineCap='round';
 const buckets=[[],[],[]];
 const count=still?24:spec.strokes;
 for(let i=0;i<count;i++){
  const p=shimmerPoints[i], wave=Math.sin(t*spec.speed*p.rate+p.offset);
  const flash=(.5+.5*wave)**3*p.taper;
  if(flash<.13)continue;
  buckets[flash>.67?2:flash>.38?1:0].push({p,wave,flash});
 }
 for(let band=0;band<buckets.length;band++){
  const points=buckets[band];
  if(!points.length)continue;
  c.beginPath();c.globalAlpha=amount*shimmerOpacity[band];c.lineWidth=1.05+band*.40;
  for(const {p,wave,flash} of points){
   const px=x+rx*(spec.x+p.x*spec.width*moonWidth)+wave*2.8,py=y+p.y*ry+wave*1.2;
   const len=(2.4+p.length*spec.len)*(.7+.55*flash);
   c.moveTo(px-len/2,py);c.lineTo(px+len/2,py+.22);
  }
  c.stroke();
 }
}
function lakeLight(c,s,lake,w,h,t,floor,duskArt,includeFloor=false){
 if(!environment()||!floor)return;
 const p=lakeLightProfile(s), strongest=Math.max(p.morning,p.dusk,p.moon);
 const fullDusk=includeFloor&&duskArt&&typeof duskArt!=='function'&&p.wash>=.995;
 if(includeFloor)c.drawImage(fullDusk?duskArt:floor,1.05*w,-.25*h,2.25*w,1.5*h);
 if(Math.max(strongest,p.wash)<.01)return includeFloor;
 const x=lake.cx*w,y=lake.cy*h,rx=lake.ru*w,ry=lake.rv*h;
 const still=s.settings.reducedMotion,time=still?0:t;
 c.save();
 const base=c.globalAlpha;
 if(!fullDusk&&duskArt&&p.wash>=.01){
  c.globalAlpha=base*p.wash;
  c.drawImage(typeof duskArt==='function'?duskArt():duskArt,1.05*w,-.25*h,2.25*w,1.5*h);
 }
 if(strongest>=.01){
  c.beginPath();c.ellipse(x,y,rx*.91,ry*.89,0,0,TWO_PI);c.clip();
  c.globalCompositeOperation='screen';
  if(p.moon>=.01){
   c.globalAlpha=base*p.moon;
   const moon=moonReflection(lake,h);
   c.drawImage(moonRipple(p.phase,time),moon.x*w-48,moon.y*h-48);
  }
  const layers=[['morning',p.morning],['dusk',p.dusk],['moon',p.moon]];
  for(const [kind,amount] of layers)if(amount>=.01)shimmer(c,kind,x,y,rx,ry,time,base*amount,still);
 }
 c.restore();
 return includeFloor;
}
return {canvas,staticTexture,snow,leafSnow,ruinSnow,mask,groundSnow,meadowSnow,groundSnowAt,lakePaper,partialLakeIce,rainProfile,rain,snowfall,windRegions,windWeight,airbornePetals,windParticles,grade,gradeOver,fog,lakeLightProfile,lakeLight,moonReflection,puddleMoon};
});
