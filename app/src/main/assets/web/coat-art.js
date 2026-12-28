(function(root,build){
 if(typeof module==='object')module.exports=build(require('./heredity.js'),require('./editions.js'));
 else root.ForestCoatArt=build(root.ForestHeredity,root.ForestEditions);
})(globalThis,function(H,E){
'use strict';
// Paint a rig's source layers, never the assembled frame. Original alpha, movement
// anchors, occlusion and the subsequent wet/dry/damage pass stay with the rig.
const layers={
 ridley:{rigBody:'skin',rigFace:'ink',rigLegLeft:'skin',rigLegRight:'skin',rigPalm:'skin',rigLeaves:'leaf'},
 bonbon:{ellisiiBody:'face',ellisiiFootLeft:'skin',ellisiiFootRight:'skin',ellisiiFronds:'leaf',ellisiiFrondLeft:'leaf',ellisiiFrondRight:'leaf',ellisiiLeaf:'leaf'},
 neolbi:{neolbiBody:'skin',neolbiEyes:'ink',neolbiLegs:'skin',neolbiFront:'leaf',neolbiRear:'leaf'},
 bosong:{species_bosong:'atlas'},jureong:{species_jureong:'atlas'},
 duri:{willinckiiBody:'skin',willinckiiFace:'ink',willinckiiArm:'skin',willinckiiFootLeft:'skin',willinckiiFootRight:'skin',willinckiiFronds:'leaf',willinckiiCurl:'leaf',willinckiiBack:'mixed'},
 superbum:{},maria:{maria:'mixed'},dico:{dico:'mixed',dicoYoung:'mixed'},
 madi:{madiCore:'core',madiEyes:'ink',madiFoot:'skin',madiArm:'skin',madiLeaf:'leaf',madiTucked:'mixed',madiBackSeat:'mixed'}
};
for(const set of ['dry','wet'])for(const part of ['body','foot-left','foot-right','skirt-left','skirt-right','crown']){
 layers.superbum['superbum_'+set+'_'+part]=part==='body'?'face':part.startsWith('foot')?'skin':'leaf';
}
const ramp={
 deep:['203e34','779664'],grass:['8e8e43','d9cd90'],red:['713628','d69067'],olive:['464b2a','aab062'],
 lime:['53814a','cae48e'],teal:['195558','8cc9aa'],silver:['627371','d9e0ce'],bamboo:['52712c','b6ca63'],
 slate:['384a66','9db4cb'],plum:['4f304a','b98098'],gold:['955023','f2c96b'],pink:['994c55','f4b8ab']
};
const rgb=s=>s.match(/[0-9a-f]{2}/gi).map(v=>parseInt(v,16));
const clamp=x=>Math.min(1,Math.max(0,x));
function smooth(t){t=clamp(t);return t*t*(3-2*t);}
const mix=(a,b,t)=>a+(b-a)*t;
const RETRY_MS=500,MAX_TRIES=5,clock=()=>globalThis.performance?.now?.()??Date.now();
function canvas(w,h){
 if(typeof document==='undefined'&&typeof OffscreenCanvas==='function')return new OffscreenCanvas(w,h);
 if(typeof document==='undefined')return require('@napi-rs/canvas').createCanvas(w,h);
 const out=document.createElement('canvas');out.width=w;out.height=h;return out;
}
// A small, deterministic field in leaf coordinates. Long pigment streaks plus
// short broken edges are clustered, leaving the veins and the fold legible.
// 반엽 구역에서 눈에 띄어야 하는 얼룩의 양: 구역의 SHARE, 잎 전체의 FLOOR 가운데 큰 쪽, 단 구역의 MOST까지.
const SPECKLE_SHARE=.12,SPECKLE_FLOOR=.012,SPECKLE_MOST=.6;
const blotAt=p=>.66*smooth((p-.693)/.08)+.29*smooth((p-.63)/.10);
function pattern(id){
 const seed=H.hash(id+'|speckle'),n=160,mask=new Uint8Array(n*n),field=new Float32Array(n*n);
 function hash(x,y){
  let a=Math.imul(x,198491317)^Math.imul(y,6542989)^seed;
  a=Math.imul(a^a>>>15,0x2c1b3c6d);a=Math.imul(a^a>>>12,0x297a2d39);
  return ((a^a>>>15)>>>0)/4294967296;
 }
 function noise(x,y){
  const i=Math.floor(x),j=Math.floor(y),a=smooth(x-i),b=smooth(y-j);
  return mix(mix(hash(i,j),hash(i+1,j),a),mix(hash(i,j+1),hash(i+1,j+1),a),b);
 }
 const clusters=[[.22,.58,.25,.10],[.7,.32,.20,.09],[.42,.16,.15,.07],[.84,.74,.19,.08],[.42,.85,.12,.07]]
  .map(([x,y,w,h],i)=>[x+.22*(hash(i,1)-.5),y+.20*(hash(i,2)-.5),w,h]);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const u=x/n,v=y/n;
  let strength=0;
  for(const [cx,cy,w,h] of clusters){
   const dx=u-cx,dy=v-cy;
   strength=Math.max(strength,1-.42*(((dx-.55*dy)/w)**2+((dy+.55*dx)/h)**2));
  }
  const a=x-y*.55,b=y+x*.55+noise(x/10,y/11)*4;
  const pigment=.43*noise(a/17,b/5)+.28*noise(a/7,b/2.6)+.18*noise(x/2,y/2)+.11*hash(x,y)+.30*strength;
  // 덩이 밖의 세기도 남긴다. 반엽 구역에 덩이가 걸리지 않은 잎에서만 쓴다(bake의 lift).
  field[y*n+x]=pigment;
  if(strength)mask[y*n+x]=255*blotAt(pigment);
 }
 return {mask,field};
}
const rear=['ridley','bonbon','neolbi','bosong','jureong','duri','superbum'];
// Where the birth tree tints the new shoot. One leaf per species, at every fork of
// that leaf: [tip x, tip y, x and y where the tint ends, half width], in fractions of
// the source image (half width of its width). Shelf backs share one atlas, so theirs
// are keyed by species and counted inside the 160 px tile.
const GOLD='gold';   // Willinckii's curls carry their own yellow ends
const tips={
 rigLeaves:[[.222,.245,.335,.285,.062],[.370,.140,.385,.262,.066],[.562,.212,.462,.285,.060]],
 ellisiiFronds:[[.945,.262,.765,.375,.13]],ellisiiFrondRight:[[.945,.262,.765,.375,.13]],
 neolbiRear:[[.060,.470,.215,.300,.085]],
 species_bosong:[[.800,.028,.765,.135,.034],[.880,.040,.800,.125,.034]],
 species_jureong:[[.985,.398,.930,.285,.032]],
 willinckiiFronds:GOLD,willinckiiCurl:GOLD,willinckiiBack:GOLD,
 superbum_dry_crown:[[.285,.050,.300,.185,.088],[.005,.365,.140,.395,.095],[.100,.165,.200,.240,.066],[.440,.125,.405,.215,.052]],
 superbum_wet_crown:[[.265,.060,.285,.185,.080],[.030,.330,.135,.360,.080],[.110,.170,.205,.240,.060],[.418,.140,.385,.220,.044]],
 maria:[[.022,.840,.140,.690,.045],[.110,.975,.185,.760,.055],[.240,.950,.225,.770,.040]],
 dico:[[.405,.000,.320,.215,.17]],dicoYoung:[[.620,.000,.500,.215,.30]],
 madiCore:[[.810,.040,.725,.150,.048],[.875,.110,.770,.150,.030]],
 madiTucked:[[.745,.080,.655,.215,.045],[.795,.190,.715,.225,.024]],
 madiBackSeat:[[.160,.010,.275,.160,.075],[.120,.170,.235,.205,.036]]
};
const backTips={
 ridley:[[.350,.675,.445,.720,.040],[.430,.620,.450,.712,.040],[.530,.655,.490,.706,.032]],
 bonbon:[[.695,.610,.605,.660,.055]],neolbi:[[.175,.650,.275,.560,.038]],
 bosong:[[.530,.550,.515,.612,.022],[.605,.575,.530,.630,.022]],
 jureong:[[.790,.970,.745,.860,.040]],
 superbum:[[.285,.245,.305,.350,.080],[.065,.500,.195,.520,.085],[.155,.350,.250,.400,.058],[.465,.310,.430,.385,.044]],
 maria:[[.235,.955,.325,.855,.032],[.320,.995,.350,.890,.034]],
 dico:[[.505,.590,.515,.690,.075]],dicoYoung:[[.525,.590,.505,.690,.090]]
};
// Young friends are cut from one painting each (tools/rig-young.py). A tile is named
// 'bud:<species>:<layer>:<blade>'; the tool marks where its shoot tip is.
const YoungData=()=>typeof module==='object'?require('./young-rig-data.js'):globalThis.ForestYoungData;
const budTips=name=>{const [,sp,layer]=name.split(':');return YoungData()?.[sp]?.tips?.[layer];};
const tipSpots=(name,role,paint)=>role==='back'?backTips[paint.young?'dicoYoung':paint.species]:name.startsWith('bud:')?budTips(name):tips[name];
const brows={cream:'#493a32',pale:'#303b27',porcelain:'#453e3c',peach:'#603530',ebony:'#f8e9cd'};
const skinCenter={ridley:87,bonbon:94,neolbi:82,bosong:83,jureong:82,duri:87,superbum:100,maria:95,dico:83,madi:87};
const leafCenter={ridley:175,bonbon:156,neolbi:178,bosong:132,jureong:154,duri:145,superbum:160,maria:153,dico:140,madi:146};
const solids=new WeakMap();
// Reserve a single whole seal on the main blade. Find a square inside the
// original silhouette rather than clipping a stamp against a thin lobe.
const sealTargets=new Set(['rigLeaves','ellisiiLeaf','neolbiFront','hood','species_bosong',
 'species_jureong','willinckiiFronds','superbum_dry_crown','superbum_wet_crown','maria',
 'dico','dicoYoung','madiLeaf','madiTucked']);
function stamp(ctx,mask,w,h,left,top,right,bottom){
 const span=right-left,height=bottom-top;
 const goal=Math.max(7,Math.round(Math.min(span,height)*.102));
 const tx=left+span*.234,ty=top+height*.563;
 const run=new Uint16Array(w+1);
 let best=-Infinity,cx=0,cy=0,size=0;
 for(let y=top;y<Math.min(bottom,h);y++){
  let prev=0;
  for(let x=left;x<Math.min(right,w);x++){
   const up=run[x+1];
   const n=run[x+1]=mask[y*w+x]?1+Math.min(up,prev,run[x],goal-1):0;
   prev=up;
   if(n<5)continue;
   const px=x-n/2,py=y-n/2;
   const score=n/goal-((px-tx)/span)**2-((py-ty)/height)**2;
   if(score>best){best=score;cx=px;cy=py;size=n;}
  }
 }
 if(size<5)return;
 ctx.save();ctx.translate(cx+.5,cy+.5);ctx.scale(size/80,size/80);ctx.rotate(-.07);
 ctx.fillStyle='#b83322';ctx.fillRect(-32,-32,64,64);
 ctx.strokeStyle='#fff4df';ctx.lineWidth=5;ctx.lineJoin='round';ctx.beginPath();
 for(const path of [[-23,21,-23,-22,-6,-22,-6,-7,-15,-7,-15,7,-6,7,-6,21,-23,21],
  [5,-22,22,-22,22,-5,6,-5,6,6,23,6,23,21,6,21,6,15],[13,-20,13,-14]]){
  ctx.moveTo(path[0],path[1]);for(let j=2;j<path.length;j+=2)ctx.lineTo(path[j],path[j+1]);
 }
 ctx.stroke();ctx.restore();
}
// Normalized paths in the original cutouts. Slots follow the blade, even
// when the animated rig swaps the joined image for two separate fronds.
// Trace overlapping edges in the 360 x 330 art guide. Render a lookup
// once per source, outside the animation loop. No rectangular slices.
// Flattened poses need two outlines: which blade is on top, and where
// the body shows through. Coordinates are local to each original image
// (160px for shelf tiles). Slot 0 is the unpainted background of the map.
const silhouettes={
 madiTucked:{
  blades:[null,'M0 103 L44 107 C59 99 68 90 89 88 C110 79 121 82 136 84 C160 82 169 86 191 96 C209 106 227 104 240 110 L288 104 V204 H0Z'],
  body:'M73 174 C88 151 103 146 116 146 C136 146 147 154 157 175 L157 200 H73Z'
 },
 madiBackSeat:{
  blades:[null,'M0 181 C26 162 47 183 88 144 C110 124 152 108 179 112 C233 113 220 124 249 121 Q280 119 296 134 L347 130 V273 H0Z'],
  body:'M49 233 C83 245 91 240 112 230 C139 217 145 239 183 241 C226 244 222 215 258 229 Q278 239 293 236 V273 H49Z'
 },
 dicoYoung:{
  blades:[null,null,'M0 202 L65 202 C77 192 86 199 99 186 C110 180 116 198 130 196 Q138 196 151 201 L229 224 V380 H0Z'],
  body:'M0 261 L32 252 Q37 276 63 259 C78 250 79 220 111 219 C152 221 178 251 157 288 C140 321 177 336 184 301 L229 344 V380 H0Z'
 },
 dico:{
  blades:[null,'M179 0 L182 161 C153 210 141 252 181 299 H345 V0Z',
   'M0 336 L84 303 Q114 290 168 299 Q218 298 251 315 L345 333 V520 H0Z'],
  body:'M0 450 L39 406 C46 453 88 438 69 404 Q51 371 75 338 C108 356 110 298 170 299 C236 296 294 361 267 402 C229 453 282 444 285 417 L294 421 L294 485 L345 500 V520 H0Z'
 },
 maria:{
  body:'M138 600 L189 519 C215 449 221 403 278 364 C318 335 348 310 354 258 C369 328 475 352 482 402 Q487 431 485 464 L520 492 L547 600Z'
 },
 willinckiiBack:{
  blades:[null,'M78 57 Q73 80 63 85 C62 91 56 93 46 91 C58 96 66 100 73 90 C69 108 45 101 56 115 C60 121 78 118 70 131 L86 144 Q107 136 104 125 C102 115 86 110 95 103 Q115 88 99 62Z',
   'M99 62 Q115 88 95 103 C86 110 102 115 104 125 Q107 136 86 144 L160 160 V0Z'],
  body:'M59 132 C63 129 80 132 85 129 L85 134 Q91 138 99 134 L100 149 H56Z'
 },
 'back-ridley':{
  blades:[null,'M36 117 Q67 121 80 119 L112 119 V160 H36Z',
   'M80 119 Q84 115 86 108 L113 104 V127 L92 124 Q89 118 80 119Z'],
  body:'M45 160 L61 149 C63 140 75 137 82 134 Q91 131 89 122 L111 132 V160Z'
 },
 'back-bonbon':{
  blades:[null,'M85 109 Q84 95 103 86 L126 94 V120Z','M36 100 Q62 99 80 106 Q93 110 109 114 V160 H36Z'],
  body:'M36 145 L52 140 C58 131 66 135 74 126 Q86 111 95 115 L108 120 V160 H36Z'
 },
 'back-neolbi':{
  blades:[null,'M0 114 L44 108 C75 104 85 84 119 99 L160 109 V160 H0Z'],
  body:'M26 160 L43 129 C78 137 99 107 118 123 L133 138 V160Z'
 },
 'back-bosong':{
  blades:[null,'M75 92 Q74 101 78 113 Q82 117 81 128 H103 V72Z','M51 135 L74 121 Q84 117 82 111 L102 114 V160 H51Z'],
  body:'M62 160 L67 141 C69 131 85 133 89 124 L104 131 V160Z'
 },
 'back-jureong':{
  blades:[null,'M59 102 Q76 102 82 127 Q87 143 104 144 Q109 147 109 158 L119 150 Q116 140 108 135 C95 125 106 105 86 94 Q74 92 59 102Z',
   'M60 126 Q73 115 81 123 Q86 137 100 143 L99 156 H61Z M99 113 Q102 129 110 135 Q118 142 114 157 L146 160 V106Z'],
  body:'M33 160 L48 155 C63 152 51 132 63 129 L85 129 Q89 142 103 144 L109 157 V160Z'
 },
 'back-superbum':{
  blades:[null,'M0 103 Q38 106 62 108 L80 130 V160 H0Z','M160 104 Q111 105 99 108 L80 130 V160 H160Z'],
  body:'M42 160 L55 147 C58 129 42 111 80 97 C122 108 101 133 107 147 L118 160Z'
 },
 'back-maria':{
  blades:[null,'M80 70 Q81 97 80 121 H153 V70Z','M25 146 L60 120 Q78 115 80 109 L80 160 H25Z','M80 109 Q82 114 100 120 L145 141 V160 H80Z'],
  body:'M47 160 L59 151 C63 127 74 138 80 123 C84 136 99 132 101 152 L112 160Z'
 },
 'back-dico':{
  blades:[null,'M70 100 Q83 112 82 122 Q81 132 75 140 H20 V100Z','M25 145 L69 135 Q81 130 93 135 L135 145 V160 H25Z'],
  body:'M54 160 L67 154 Q68 143 71 146 L80 139 L90 146 Q93 143 94 154 L110 160Z'
 },
 'back-dicoYoung':{
  blades:[null,null,'M50 147 L72 132 Q80 127 88 132 L107 148 V160 H50Z'],
  body:'M52 160 L64 152 Q68 151 70 150 Q81 131 90 150 L98 153 V160Z'
 }
};
const cutouts=new Map();
function cutout(name,paint,back,w,h){
 const key=back?'back-'+(paint.young?'dicoYoung':paint.species):name;
 const shape=silhouettes[key];
 if(!shape)return null;
 if(cutouts.has(key))return cutouts.get(key);
 if(back)w=h=160;
 const ctx=canvas(w,h).getContext('2d');
 const Path=typeof module==='object'?require('@napi-rs/canvas').Path2D:globalThis.Path2D;
 const raster=path=>{
  ctx.clearRect(0,0,w,h);ctx.fill(new Path(path));
  return ctx.getImageData(0,0,w,h).data;
 };
 const skin=raster(shape.body),weight=new Uint8Array(w*h);
 for(let j=0;j<weight.length;j++)weight[j]=255-skin[4*j+3];
 const slots=shape.blades&&new Uint8Array(w*h),edges=[];
 shape.blades?.forEach((path,k)=>{
  if(!path)return;
  const data=raster(path);
  for(let j=0;j<slots.length;j++){
   const a=data[4*j+3];
   if(a>=128)slots[j]=k;
   if(a>0&&a<255)edges.push([j,Math.min(a,255-a)/255]);
  }
 });
 const result={slots,weight,width:w,height:h,edges};
 cutouts.set(key,result);return result;
}

// Restore subpixel coverage where two blades meet. Mix only with a
// differently labelled leaf pixel in this tile, never with skin or sky.
function softenEdges(outline,d,stride,x0,y0){
 if(!outline?.edges.length)return;
 const {width:w,height:h,weight,edges,slots}=outline;
 for(const [j,amount] of edges){
  const x=j%w,y=Math.floor(j/w),i=4*((y+y0)*stride+x+x0);
  if(!x||!y||x===w-1||y===h-1||weight[j]<255||d[i+3]<128)continue;
  for(const n of [j-w,j+w,j-1,j+1]){
   if(slots[n]===slots[j]||weight[n]<255)continue;
   const at=i+4*(Math.floor(n/w)-y)*stride+4*(n%w-x);
   if(d[at+3]<128)continue;
   for(let k=0;k<3;k++)d[i+k]=mix(d[i+k],d[at+k],amount);
   break;
  }
 }
}

const boundaries=new Map();
const traced=new Set(['rigLeaves','ellisiiFronds','species_bosong','species_jureong','willinckiiFronds','maria']);
function boundary(name){
 if(!traced.has(name))return null;
 if(boundaries.has(name))return boundaries.get(name);
 const sheet=canvas(720,660),c=sheet.getContext('2d');c.scale(2,2);
 const region=(i,draw)=>{c.fillStyle=i===1?'#ff0000':'#00ff00';c.beginPath();draw(c);c.closePath();c.fill();};
 switch(name){
 case 'rigLeaves':
  region(1,c=>{c.moveTo(0,210);c.lineTo(105,146);c.bezierCurveTo(127,136,145,132,155,129);c.lineTo(155,120);c.lineTo(189,110);c.lineTo(243,69);c.lineTo(270,145);c.lineTo(290,215);c.lineTo(180,330);c.lineTo(0,330);});
  region(2,c=>{c.moveTo(193,116);c.bezierCurveTo(218,111,219,84,240,94);c.bezierCurveTo(225,98,227,116,241,122);c.lineTo(275,141);c.lineTo(360,180);c.lineTo(360,0);c.lineTo(267,0);c.lineTo(222,79);});
  break;
 case 'ellisiiFronds':
  region(1,c=>{c.moveTo(292,0);c.lineTo(360,0);c.lineTo(360,170);c.lineTo(202,151);c.bezierCurveTo(188,107,220,85,264,67);c.lineTo(291,52);});
  break;
 case 'species_bosong':
  region(1,c=>{c.moveTo(140,0);c.lineTo(144,118);c.bezierCurveTo(149,153,178,153,181,189);c.lineTo(210,155);c.lineTo(360,120);c.lineTo(360,0);});
  region(2,c=>{c.moveTo(0,236);c.lineTo(143,198);c.bezierCurveTo(187,188,217,168,184,144);c.lineTo(211,123);c.lineTo(360,149);c.lineTo(360,330);c.lineTo(0,330);});
  break;
 case 'species_jureong':
  region(2,c=>{c.moveTo(109,124);c.bezierCurveTo(149,98,200,151,255,138);c.lineTo(282,106);c.lineTo(360,126);c.lineTo(360,330);c.lineTo(273,321);c.lineTo(202,203);c.lineTo(153,180);c.bezierCurveTo(137,162,122,128,109,124);});
  region(1,c=>{c.moveTo(99,0);c.lineTo(113,43);c.bezierCurveTo(183,56,163,176,211,228);c.bezierCurveTo(244,257,272,218,298,268);c.lineTo(306,267);c.bezierCurveTo(298,188,242,222,228,106);c.lineTo(202,0);});
  break;
 case 'willinckiiFronds':
  region(2,c=>{c.moveTo(193,0);c.lineTo(192,38);c.bezierCurveTo(251,49,258,105,218,151);c.lineTo(218,330);c.lineTo(360,330);c.lineTo(360,0);});
  region(1,c=>{c.moveTo(161,0);c.bezierCurveTo(168,69,135,58,132,100);c.bezierCurveTo(94,106,124,142,70,134);c.bezierCurveTo(103,148,117,140,135,132);c.bezierCurveTo(151,123,155,146,154,160);c.lineTo(218,151);c.bezierCurveTo(258,105,251,49,192,38);c.lineTo(193,0);});
  break;
 case 'maria':
  region(1,c=>{c.moveTo(217,0);c.lineTo(192,128);c.lineTo(360,202);c.lineTo(360,0);});
  for(const i of [2,3]){
   c.fillStyle=i===2?'#00ff00':'#0000ff';c.beginPath();c.moveTo(195,112);
   if(i===2){c.bezierCurveTo(174,110,199,126,159,134);c.lineTo(73,159);c.lineTo(0,236);c.lineTo(0,330);c.lineTo(194,330);}
   else{c.bezierCurveTo(218,116,190,131,247,148);c.lineTo(360,191);c.lineTo(360,330);c.lineTo(194,330);}
   c.fill();
  }
  break;
 default:return null;
 }
 const pixels=c.getImageData(0,0,720,660).data,m=new Uint8Array(720*660);
 // 구역이 맞닿는 가장자리는 두 색이 섞여 나온다. 문턱값(>127)으로 가르면 딱 반반(127,127)으로 읽히는 기기에서
 // 빨강도 초록도 아닌 3번 갈래가 되어, 갈래가 셋뿐인 친구는 칠하다가 "Cannot read properties of undefined"로 멈췄다
 // (기기의 GPU 래스터에서만 났다). 가장 센 색으로 가른다.
 for(let j=0;j<m.length;j++){const i=4*j,r=pixels[i],g=pixels[i+1],b=pixels[i+2];m[j]=pixels[i+3]<128?0:r>=g&&r>=b?1:g>=b?2:3;}
 boundaries.set(name,m);return m;
}
function blade(sp,name,px,py,w,h,u,v,mask,outline){
 if(name.startsWith('bud:'))return Number(name.at(-1));
 if(outline?.slots)return outline.slots[(py%outline.height)*outline.width+px%outline.width];
 if(mask){
  const x=(px+.5)/w,y=(py+.5)/h;
  const a=sp==='ridley'?(x*1254-211)/850:sp==='bosong'||sp==='jureong'?u:x;
  const b=sp==='ridley'?(y*1254-140)/820:sp==='bosong'||sp==='jureong'?v:y;
  // 없는 갈래 번호는 내놓지 않는다(위 지도가 어긋나도 칠은 끝까지 간다).
  return Math.min(E.parts[sp].length-1,mask[Math.round(659*clamp(b))*720+Math.round(719*clamp(a))]);
 }
 switch(sp){
 case 'bonbon':return name==='ellisiiLeaf'?2:+(name==='ellisiiFrondRight');
 case 'neolbi':return name==='neolbiRear'?0:1;
 case 'duri':return 2; // The moving curl belongs to the right frond.
 case 'superbum':return name.endsWith('left')?1:name.endsWith('right')?2:0;
 case 'madi':return +(name==='madiLeaf');
 }
}
function reach(name,slot,u,v,x,y){
 if(name.startsWith('ellisiiFrond'))return clamp((y-(slot ? .21 : .05))/(slot ? .20 : .34));
 if(name==='rigLeaves'&&slot===2)return clamp((.82-x)*4.9);
 if(name==='rigLeaves'&&slot===0)return clamp((y-.14)*4.15);
 if(name==='rigLeaves'||name==='ellisiiLeaf'||name==='neolbiFront'||name==='species_bosong'&&slot===2)return 1-u;
 if(name==='maria'&&slot>1||name==='willinckiiFronds'||name==='species_jureong'||name.includes('skirt'))return 1-v;
 if(name==='dico'||name==='dicoYoung')return slot===2?1-Math.abs(x-.5)*2:clamp(y*1.72);
 if(name==='madiLeaf')return 1-Math.abs(u-.5)*2;
 return v;
}
// Botanical coordinates. Each line follows a vein from the base to the tip
// in the 360 x 330 guide above. Additional lines are forks of that vein.
// Keep one guide for a joined frond and its independently moving cutouts.
const ribs={
 rigLeaves:[
  [[149,132,143,96,136,55],[145,108,125,85,82,84],[144,105,162,82,196,67]],
  [[223,104,198,136,141,156,99,184,81,221],[177,143,155,137,128,144],[142,156,136,169,116,175],[202,127,197,152,164,165],[118,171,111,164,96,170],[103,184,100,194,92,205]],
  [[221,99,239,91,256,96,283,118],[254,95,264,107,265,121]]],
 ellisiiFronds:[[[196,131,174,79,135,62,91,68]],[[205,136,240,97,291,87,328,95]]],
 ellisiiLeaf:[,,[[241,136,171,129,98,149,44,180,22,226]]],
 neolbiFront:[,[[314,166,247,109,185,125,113,175,59,199]]],
 neolbiRear:[[[176,253,202,164,197,92,206,37],[203,133,128,99,31,141]]],
 species_bosong:[[[164,194,147,163,92,131,30,97],[115,145,105,117,111,98]],
  [[185,181,169,117,224,68,331,23],[193,89,194,54,233,19]],
  [[168,161,230,175,200,205,90,244,31,310]]],
 species_jureong:[[[121,46,89,82,60,186,25,269],[104,60,98,172,69,301]],
  [[111,38,170,33,198,110,222,199,274,231,288,271]],[[114,134,172,146,288,150,323,248,345,284]]],
 willinckiiCurl:[,,[[277,229,265,251,282,297],[275,228,305,243,319,269]]],
 willinckiiBack:[[[169,159,101,193,87,267]],[[179,154,189,187,155,226,184,265]],[[207,169,247,197,269,274]]],
 madiTucked:[[[217,81,233,55,262,37],[218,85,209,78,121,105]],[[154,158,227,190,302,270],[155,159,75,174,33,260]]],
 madiBackSeat:[[[96,57,92,25,74,21],[99,59,138,53,193,87]],[[155,160,264,169,338,252],[155,159,75,174,33,240]]],
 willinckiiFronds:[[[157,40,96,92,42,147],[126,63,102,154,45,216],[113,146,111,213,62,275]],
  [[181,39,211,76,170,112,111,133]],[[206,35,261,92,262,135,287,188,253,254]]],
 superbum_crown:[[[180,153,133,108,91,35],[158,136,96,131,21,127],[180,153,221,95,258,36],[201,126,283,87,301,68],[203,139,263,137,330,129]]],
 'superbum_skirt-left':[ ,[[117,188,82,222,32,279],[109,203,108,252,112,291]]],
 'superbum_skirt-right':[,,[[250,193,282,224,310,300],[259,202,253,236,238,270]]],
 maria:[[[193,130,152,74,101,56]],[[194,127,224,73,266,41]],[[191,128,146,169,88,206,43,292]],[[195,125,236,166,284,213,306,282]]],
 dico:[[[143,191,129,143,132,94,124,62,142,25],[130,155,116,136,97,127],[128,86,112,69,94,64]],[[203,193,202,156,237,103,277,63]],[[173,196,105,205,16,258],[174,196,270,201,341,254]]],
 dicoYoung:[[[166,175,170,93,227,26]],,[[151,179,106,186,61,211],[151,178,248,192,321,231]]],
 madiLeaf:[,[[150,44,215,89,247,181,288,284],[177,51,128,89,86,133,43,270]]],
 madiCore:[[[198,66,239,45,265,20],[222,54,254,47,303,42],[215,58,165,74,89,121],[215,58,245,90,293,128]]]
};
// A low resolution vector field carries length along the midrib and distance
// across it. Cache by anatomy, independent of individual colour and seed.
const anatomy=new Map(),cols=121,rows=111;
function anatomyFor(name,slot){
 const key=name.replace(/^ellisiiFrond.*/,'ellisiiFronds').replace(/superbum_(wet|dry)_/,'superbum_');
 const lines=ribs[key]?.[slot];if(!lines)return null;
 const tag=key+slot;
 if(anatomy.has(tag))return anatomy.get(tag);
 const length=new Float32Array(cols*rows),side=new Float32Array(cols*rows);
 const c=canvas(720,660).getContext('2d');c.scale(2,2);
 c.lineCap='round';c.lineJoin='round';c.strokeStyle='#fff';
 const weights=new Float32Array(cols*rows),root=lines[0];
 for(const [index,points] of lines.entries()){
  const seg=[];
  let total=0;
  for(let i=2;i<points.length;i+=2){
   const x=points[i-2],y=points[i-1],dx=points[i]-x,dy=points[i+1]-y,len=Math.hypot(dx,dy);
   seg.push({x,y,dx:dx/len,dy:dy/len,len,start:total});total+=len;
  }
  // Only primary and basal forks influence the wash. Short side veins
  // carry gilding but shouldn't create a second front of colour.
  if(!index||Math.hypot(points[0]-root[0],points[1]-root[1])<40&&total>64){
   for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    let t=0,s=0,w=0;
    for(const p of seg){
     const x=i*3-p.x,y=j*3-p.y,q=x*p.dx+y*p.dy,d=y*p.dx-x*p.dy;
     const overshoot=q-clamp(q/p.len)*p.len;
     const weight=1/(120+d*d+overshoot*overshoot)**2;
     w+=weight;s+=d*weight;t+=(p.start+q-.65*overshoot)*weight;
    }
    const a=j*cols+i;
    weights[a]+=w;
    length[a]=mix(length[a],t/w/total,w/weights[a]);
    side[a]=mix(side[a],s/w/55,w/weights[a]);
   }
  }
  function point(f){
   const q=f*arcs.length,t=q%1,r=1-t;
   const [x,y,a,b,u,v]=arcs[Math.floor(q)];
   const dx=(a-x)*r+(u-a)*t,dy=(b-y)*r+(v-b)*t,len=Math.hypot(dx,dy)||1;
   return [x*r*r+2*a*t*r+u*t*t,y*r*r+2*b*t*r+v*t*t,dx/len,dy/len];
  }
  function stroke(x,y,a,b,u,v,width,alpha){
   c.globalAlpha=alpha;c.lineWidth=width;c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(a,b,u,v);c.stroke();
  }
  // Midpoints on the very same quadratic arcs are used for side veins.
  const arcs=[];
  let x=points[0],y=points[1];
  for(let i=2;i<points.length;i+=2){
   const a=points[i],b=points[i+1],u=i+2<points.length?(a+points[i+2])/2:a,v=i+2<points.length?(b+points[i+3])/2:b;
   arcs.push([x,y,a,b,u,v]);
   stroke(x,y,a,b,u,v,(index?2.6:3.82)*(1-.54*i/points.length),.96);x=u;y=v;
  }
  // Tight turns on Ridley's lobes get shorter hand-placed branches.
  if(key==='rigLeaves'){
   if(!index){
    const shoots=[
     [[.56,136,82,122,76],[.37,148,94,152,89]],
     [[.18,200,113,193,116],[.56,129,159,121,163]],
     [[.46,254,91,260,90]]
    ];
    for(const [f,a,b,u,v] of shoots[slot]){
     const [x,y]=point(f);stroke(x,y,a,b,u,v,1.05,.90);
    }
   }else if(slot===0){
    const [x,y]=point(.57);
    if(index===1)stroke(x,y,101,85,98,91,1.1,.9);
    else stroke(x,y,175,78,184,82,1.1,.9);
   }
   continue;
  }
  const pairs=Math.max(1,Math.round(total/(index?45:37)));
  for(let j=1;j<=pairs;j++){
   const t=(j-.35)/(pairs+1),[x,y,dx,dy]=point(t),sign=j%2?1:-1;
   const l=Math.min(31,total*.26)*(1-.36*t),ax=dx*l,ay=dy*l,bx=-ay*sign,by=ax*sign;
   stroke(x,y,x+ax*.25+bx*.81,y+ay*.25+by*.81,x+ax+bx,y+ay+by,1.74,.90);
   stroke(x+ax*.375+bx*.655,y+ay*.375+by*.655,x+ax*.52+bx,y+ay*.52+by,x+ax*.62+bx*1.33,y+ay*.62+by*1.33,.68,.72);
  }
 }
 // Only keep the cropped alpha of the strokes, not a full RGBA layer.
 let left=720,top=660,right=0,bottom=0;
 for(const line of lines)for(let i=0;i<line.length;i+=2){
  left=Math.min(left,line[i]*2);top=Math.min(top,line[i+1]*2);
  right=Math.max(right,line[i]*2);bottom=Math.max(bottom,line[i+1]*2);
 }
 left=Math.max(0,left-96);top=Math.max(0,top-96);
 const width=Math.min(720,right+96)-left,height=Math.min(660,bottom+96)-top;
 const rgba=c.getImageData(left,top,width,height).data,vein=new Uint8Array(width*height);
 for(let i=0;i<vein.length;i++)vein[i]=rgba[4*i+3];
 const value={length,side,vein,left,top,width,height};anatomy.set(tag,value);return value;
}
function sample(a,x,y){
 const u=x*119.999,v=y*109.999,i=u|0,j=v|0,n=j*cols+i;
 return mix(mix(a[n],a[n+1],u-i),mix(a[n+cols],a[n+cols+1],u-i),v-j);
}
function grain(x,y){
 let n=Math.imul(x,374761393)+Math.imul(y,668265263);
 n=Math.imul(n^(n>>>13),1274126177);
 return ((n^(n>>>16))>>>0)/4294967296;
}
function noise(x,y){
 const i=Math.floor(x),j=Math.floor(y),a=smooth(x-i),b=smooth(y-j);
 return mix(mix(grain(i,j),grain(i+1,j),a),mix(grain(i,j+1),grain(i+1,j+1),a),b)-.5;
}
// Distance to the actual edge in source pixels. Frost deposits on the lip
// of the leaf, never over the transparent corners of the source image.
function margin(d,w,h,left,top,right,bottom){
 const a=new Uint8Array(w*h);
 for(let y=top;y<bottom;y++)for(let x=left;x<right;x++){
  const i=y*w+x;
  if(d[4*i+3]>120)a[i]=1+Math.min(80,x===left?0:a[i-1],y===top?0:a[i-w]);
 }
 for(let y=bottom-1;y>=top;y--)for(let x=right-1;x>=left;x--){
  const i=y*w+x;
  a[i]=Math.min(a[i],1+(x+1===right?0:a[i+1]),1+(y+1===bottom?0:a[i+w]));
 }
 return a;
}
// Only the canopy arrives cropped from the worker. Keep the original
// tile coordinates for the geometry pass, which uses the unfolding pose.
// Ellisii's narrow leaf/body edge needs its full original resolution.
function sourceLayer(src,name,tile){
 const half=name==='rigLeaves'||name==='rigBody'||name==='rigFace';
 const reduced=name.startsWith('neolbi')&&name!=='neolbiLegs'||name.startsWith('ellisiiFoot');
 const w=tile?335:half?627:reduced?Math.ceil(src.width/2):src.width,h=tile?225:half?627:reduced?Math.ceil(src.height/2):src.height,im=canvas(w,h),c=im.getContext('2d',{willReadFrequently:true});
 if(tile&&src.width!==tile[2])c.drawImage(src,...tile,0,0,w,h);else c.drawImage(src,0,0,w,h);
 return {im,c,w,h};
}
const atlasRects={bosong:[770,29,342,617],jureong:[626,169,615,367]};
function leafWeight(role,paint,x,y,outline){
 if(role==='leaf')return 1;
 if(role==='atlas'){
  const [left,top,w,h]=atlasRects[paint.species];
  return +(x>=left&&x<left+w&&y>=top&&y<top+h);
 }
 if(role==='core')return +(y<285);
 if(!outline)return 0;
 return outline.weight[(Math.floor(y)%outline.height)*outline.width+Math.floor(x)%outline.width]/255;
}
// Process each painted tile independently, so a fully marked rear leaf
// cannot bleed into the body or adjacent blades, even during unfolding.
function seedling(src,paint,fast){
 const n=src.height,w=src.width,out=canvas(w,n),c=out.getContext('2d');
 const part=canvas(n,n),g=part.getContext('2d'),d=YoungData()[paint.species];
 for(let i=0;i<w/n;i++){
  g.clearRect(0,0,n,n);g.drawImage(src,i*n,0,n,n,0,0,n,n);
  const slot=d.roles[i],role=slot===-1?'skin':slot===-2?'ink':'leaf';
  const name='bud:'+paint.species+':'+d.tiles[i]+':'+Math.max(0,slot);
  const plain=role==='skin'?!paint.skin:role==='ink'?!paint.ink:
   !paint.edition&&!paint.tones&&!paint.spots&&!(paint.tip&&budTips(name));
  const image=plain?part:fast?underpaint(part,name,role,paint):bake(part,name,role,paint);
  c.drawImage(image,i*n,0);
 }
 return out;
}
function bake(src,name,role,paint,tile){
 if(role==='seedling')return seedling(src,paint,false);
 if(paint.edition&&!['skin','face','ink'].includes(role)){
  // Atlas and rear views can contain the body in the same image. Recolour
  // those pixels independently, keeping the original source as the mask.
  const body=paint.skin&&role!=='leaf'?bake(src,name,role,{...paint,edition:null,blades:null,tones:null,tip:null,spots:null,spotField:null},tile):null;
  return bakeEdition(src,name,role,paint,tile,body);
 }
 const {species:sp,skin,eye,tones,tip,spots}=paint;
 const {im,c,w,h}=sourceLayer(src,name,tile);
 if(role==='ink'){c.globalCompositeOperation='source-in';c.fillStyle=paint.ink;c.fillRect(0,0,w,h);return im;}
 const frame=c.getImageData(0,0,w,h),d=frame.data;
 const atlas=role==='atlas',back=role==='back',core=role==='core',mixed=role==='mixed'||back;
 const wet=name==='superbum_wet_crown';
 const index=back?(name==='shelfBacks'?rear.indexOf(sp):sp==='maria'?2:paint.young?1:0):0;
 const x0=back?index%4*160:0,y0=back?Math.floor(index/4)*160:0;
 const endX=back?x0+160:w,endY=back?y0+160:h;
 const leafOnly=role==='leaf';
 const shoot=tip&&tipSpots(name,role,paint),size=back?[160,160]:[w,h];
 const strokes=Array.isArray(shoot)&&shoot.map(([a,b,m,n,r])=>{
  const dx=(m-a)*size[0],dy=(n-b)*size[1],length=Math.hypot(dx,dy);
  return {x:x0+a*size[0],y:y0+b*size[1],dx:dx/length,dy:dy/length,length,half:r*size[0]};
 });
 function shootAt(x,y,r,g,b){
  if(!strokes)return smooth((r-g-10)/28)*smooth((r-b-66)/34);
  let best=0;
  for(const q of strokes){
   const a=x-q.x,c=y-q.y,side=Math.abs(c*q.dx-a*q.dy),along=a*q.dx+c*q.dy;
   // Beyond the end is another leaf, so stop just past it.
   if(side<1.25*q.half&&along>-q.half)best=Math.max(best,smooth(1.28*(1-along/q.length))*smooth(5-4*side/q.half));
  }
  return best;
 }
 let left=w,right=0,top=h,bottom=0;
 // Bounds include transparent atlas padding only where two pieces share
 // an anchor (Ellisii's separating fronds).
 const rect=atlasRects[sp];
 const frond=name.startsWith('ellisiiFrond');
 if(atlas){left=rect[0];top=rect[1];right=left+rect[2];bottom=top+rect[3];}
 else if(frond){left=0;top=0;right=w;bottom=h;}
 else if((spots||tip||paint.edition)&&role!=='skin'&&role!=='face'){
  for(let y=y0;y<endY;y++)for(let x=x0;x<endX;x++){
   if(d[(y*w+x)*4+3]<40||core&&y>=285)continue;
   if(x<left)left=x;if(x>right)right=x;if(y<top)top=y;if(y>bottom)bottom=y;
  }
 }
 const invW=1/Math.max(1,right-left),invH=1/Math.max(1,bottom-top);
 const outline=cutout(name,paint,back,w,h),mask=paint.blades&&boundary(name);
 const light=leafCenter[sp],shade=skinCenter[sp];
 // The rain/sun canopy grows to the right over 21 poses. Unstretch
 // that tile into the closed front guide to keep veins on the same blade.
 const hood=name==='hood',open=hood?(tile[1]/450*7+tile[0]/670)/20:0;
 const guides=paint.blades&&(leafOnly||mixed||core||atlas)?
  paint.blades.map((v,i)=>v&&v<100&&anatomyFor(hood?'neolbiFront':name,i)):null;
 // Quantile of painted area, per physical blade. A thin stalk must not
 // consume the whole slider. Measure on a 2px grid at bake time only.
 // Different growth along each midrib. The histogram and final pass
 // share a field, keeping the requested area for each pattern.
 let along,across,vein,cloud,fibre,grit;
 function distance(slot,x,y,u,v){
  const guide=guides[slot],a=paint.phase+slot*1.7;
  let gx=clamp(atlas||back?u:x/w),gy=clamp(atlas||back?v:y/h);
  if(hood){
   gx=clamp((.092+(gx-.092)/(1+.413*open))*335/255);
   gy=clamp((gy+open*(.098*Math.sin(Math.PI*gx)-.047*gx))*225/208);
  }
  along=guide?sample(guide.length,gx,gy):1-reach(name,slot,u,v,gx,gy);
  across=guide?sample(guide.side,gx,gy):2*(u-.5);
  if(guide){
   const px=gx*718-guide.left,py=gy*658-guide.top,r=guide.vein,row=guide.width;
   const i=px|0,j=py|0,n=j*row+i;
   vein=px<0||py<0||i>=row-1||j>=guide.height-1?0:
    mix(mix(r[n],r[n+1],px-i),mix(r[n+row],r[n+row+1],px-i),py-j)/255;
  }else{
   // Small rear-facing atlas cutouts share a fan of veins.
   const mid=back?(.5-u)*E.parts[sp].length+(E.parts[sp].length-1)*.5-slot:across;
   vein=smooth(1-Math.abs(mid*(1.25-v)+.08*Math.sin(7*v))/.058);
  }
  const tx=gx*360,ty=gy*330;
  // Highlights are broken into seeded flurries. Size is measured in
  // the original guide so zoom and frame swaps never move a fleck.
  cloud=noise(tx*.04+a,ty*.04-a);
  fibre=noise(4*along+a,13*across+.52*cloud);
  grit=noise(tx*.32,ty*.32+a);
  const side=Math.min(1,Math.max(-1,across)),tilt=Math.sin(a*3.3);
  const front=(1-along)*.61+.21+side*(tilt<0?-.25:.25)+.12*Math.sin(6*along+a+side*2);
  const mode=Math.cos(a);
  let flow=front; // sector from the tip
  if(mode<-.66)flow=.56-.28*Math.abs(side)+.16*Math.sin(4*along+side*2+a)-.31*(along-.5); // margin
  else if(mode<-.26)flow=.12+.66*Math.abs(side)+.15*(1-along); // centre
  else if(mode<.02)flow=.44+.14*Math.cos(11*across+1.4*along+cloud)+.25*(1-along)+.13*side; // streaks
  else if(mode<.22)flow=.44+.44*cloud+.24*(1-along)-.18*fibre; // islands
  return flow-.175*fibre-.12*cloud-.065*grit-.036*vein;
 }
 const limits=paint.blades?.map(n=>n*.01);
 if(limits?.some(v=>v>0&&v<1)&&(leafOnly||mixed||core||atlas)){
  const hist=limits.map(()=>new Uint32Array(640)),totals=limits.map(()=>0);
  for(let y=y0;y<endY;y+=2)for(let x=x0;x<endX;x+=2){
   const i=4*(y*w+x);
   if(d[i+3]<100||core&&y>=285||wet&&d[i+1]-d[i+2]<47&&y>107||
      atlas&&(x<left||x>=right||y<top||y>=bottom))continue;
   if(mixed&&leafWeight(role,paint,x,y,outline)<.5)continue;
   const u=(x-left)*invW,v=(y-top)*invH,slot=blade(sp,name,x,y,w,h,u,v,mask,outline);
   if(!limits[slot]||limits[slot]===1)continue;
   hist[slot][Math.round(clamp((distance(slot,x,y,u,v)+.55)/2.1)*639)]++;totals[slot]++;
  }
  for(let i=0;i<limits.length;i++)if(totals[i]){
   let n=0,j=0;
   while(j<639&&(n+=hist[i][j])<totals[i]*limits[i])j++;
   limits[i]=j/639*2.1-.55;
  }
 }
 const cell=(u,v)=>Math.floor(clamp(v)*159)*160+Math.floor(clamp(u)*159);
 const reached=(slot,amount,x,y,u,v)=>{
  if(amount===100)return 1;
  const delta=limits[slot]-distance(slot,x,y,u,v);
  return .74*smooth(.5+delta/.105)+.26*smooth(.5+delta/.32);
 };
 // 반엽은 얼룩 덩이 다섯 자리에만 나타난다. 반엽으로 정해진 구역(갈래의 끝에서 몇 %)에 덩이가 하나도
 // 걸리지 않으면 기록에는 반엽인데 잎은 민무늬였다(첫 친구 열에 하나, 잎이 가는 베이치는 절반 넘게).
 // 갈래마다 보이는 얼룩을 재고, 모자란 갈래만 같은 물감 결의 문턱을 낮춘다. 이미 보이던 잎은 그대로다.
 const lift=guides&&spots&&paint.spotField?paint.blades.map(()=>0):null;
 if(lift){
  const field=paint.spotField,n=lift.length,pigments=lift.map(()=>[]),weights=lift.map(()=>[]);
  const shown=new Float64Array(n),cover=new Float64Array(n);let whole=0;
  for(let y=y0;y<endY;y+=2)for(let x=x0;x<endX;x+=2){
   const i=4*(y*w+x);if(!d[i+3])continue;
   const r=d[i],g=d[i+1],b=d[i+2];
   if(wet&&g-b<47&&y>107)continue;
   const leaf=leafWeight(role,paint,x,y,outline);if(!leaf)continue;
   whole+=leaf;
   const u=(x-left)*invW,v=(y-top)*invH,slot=blade(sp,name,x,y,w,h,u,v,mask,outline),amount=paint.blades[slot];
   if(!amount)continue;
   const weight=leaf*reached(slot,amount,x,y,u,v);if(weight<.02)continue;
   const j=cell(u,v);
   cover[slot]+=weight;shown[slot]+=weight*spots[j]/255;pigments[slot].push(field[j]);weights[slot].push(weight);
  }
  for(let k=0;k<n;k++){
   if(!cover[k])continue;
   const want=Math.min(SPECKLE_MOST*cover[k],Math.max(SPECKLE_SHARE*cover[k],SPECKLE_FLOOR*whole));
   if(shown[k]>=want)continue;
   let lo=0,hi=1;
   for(let step=0;step<12;step++){
    const mid=(lo+hi)/2;let sum=0;
    for(let j=0;j<weights[k].length;j++)sum+=weights[k][j]*blotAt(pigments[k][j]+mid);
    if(sum>=want)hi=mid;else lo=mid;
   }
   lift[k]=hi;
  }
 }
 for(let y=y0;y<endY;y++)for(let x=x0;x<endX;x++){
  const i=(y*w+x)*4;
  if(!d[i+3])continue;
  const r=d[i],g=d[i+1],b=d[i+2];
  // The wet crown contains real water and its reflected sky.
  if(wet&&g-b<47&&y>107)continue;
  const leaf=leafWeight(role,paint,x,y,outline);

  if(!leaf&&!skin)continue;
  if(!leaf&&eye&&(role==='face'||name==='maria')&&g>152){
   const m=smooth((g-152)/66);
   for(let k=0;k<3;k++)d[i+k]=mix(skin[k],eye[k],m);
   continue;
  }
  const l=.31*r+.50*g+.19*b;
  const bright=l-light,t=bright<0?Math.max(-.24,1+bright/49):Math.min(1.14,bright/35);
  const u=(x-left)*invW,v=(y-top)*invH;
  let strength=0,slot=-1;
  if(leaf&&guides){
   slot=blade(sp,name,x,y,w,h,u,v,mask,outline);
   const amount=paint.blades[slot];
   if(amount)strength=reached(slot,amount,x,y,u,v);
  }
  const blot=!spots||!leaf?0:lift&&lift[slot]?blotAt(paint.spotField[cell(u,v)]+lift[slot]):spots[cell(u,v)]/255;
  const flush=shoot&&leaf?shootAt(x,y,r,g,b):0;
  for(let k=0;k<3;k++){
   const old=d[i+k];
   let dye=old;
   if(leaf){
    if(tones)dye=bright<0?mix(tones[0][k],tones[1][k],t):mix(tones[1][k],tones[2][k],t);
    if(flush)dye=mix(dye,tip[k]+.48*bright,flush*.96);
    if(strength&&blot)dye=mix(dye,[255,248,218][k]+.36*bright,blot*strength);
   }
   const body=skin?skin[k]+(old-shade-[16,0,-17][k])*1.08:old;
   const value=body+(dye-body)*leaf;
   d[i+k]=value;
  }
 }
 if(role==='skin'&&['porcelain','peach'].includes(paint.skinID)){
  const china=paint.skinID==='porcelain',hand=name==='rigPalm',foot=name.startsWith('rigLeg'),body=name==='rigBody';
  const edgeMap=margin(d,w,h,0,0,w,h),ink=china?[140,117,96]:[156,81,69];
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const i=4*(y*w+x);if(!d[i+3])continue;
   const dist=edgeMap[y*w+x],u=x/w,v=y/h;
   const edge=1-smooth(dist/(body?4.7:8.8)),soft=1-smooth(dist/(body?27:36));
   const shadow=body?(smooth((v-.56)*3.25)*.106+smooth((u-.49)*4)*.092):foot?.054+.1*smooth((v-.55)*2.4):.035;
   const amount=(china?1:.46)*(.62*edge+.167*soft+shadow);
   for(let k=0;k<3;k++)d[i+k]=mix(d[i+k]-(hand?(china?10:4):0),ink[k],amount);
  }
 }
 if(paint.blades)softenEdges(outline,d,w,x0,y0);
 c.putImageData(frame,0,0);

 if(name==='maria')im.coatSource=src;
 return im;
}
// Assets belong to the scene. A bounded set of views shares identical coats,
// with independent speckles per friend. No family state or game RNG is touched.
const views=new WeakMap();
// Branches start at the sampled point on a living parent, not a nearby fixed point.
function goldLines(levels){
 // Rooted centerlines. Each side branch waits until the growing midrib reaches it.
 const layer=canvas(1254,1254),g=layer.getContext('2d');g.scale(1254/360,1254/330);g.lineCap='round';g.lineJoin='round';g.strokeStyle='#fff';
 function shoot(point,f,thickness,end=.35,opacity=1){
  const path=t=>{
   t=clamp(t);let u=1-t;
   const [x,y,a,b,m,n,bx,by]=point;
   return [u*u*u*x+3*u*u*t*a+3*u*t*t*m+t*t*t*bx,u*u*u*y+3*u*u*t*b+3*u*t*t*n+t*t*t*by];
  };
  for(let k=0;k<48&&k/48<f;k++){
   const q=k/48;
   g.lineWidth=thickness*mix(1,end,q);g.globalAlpha=opacity;
   g.beginPath();g.moveTo(...path(q));g.lineTo(...path(Math.min(f,(k+1)/48)));g.stroke();
  }
  return path;
 }
 function main(slot,line,weight,branches){
  const p=levels[slot]/100,t=clamp(p/.74),trunk=shoot(line,t,weight,.48);
  for(const [f,to,width,arrival,bud] of branches){
   const begin=Math.max(f*.74,arrival-.36);
   const prog=clamp((p-begin)/(arrival-begin));
   const sprout=shoot([...trunk(f),...to],prog,width,.40);
   if(bud)shoot([...sprout(.55),...bud],clamp((p-(begin+.62*(arrival-begin)))/.20),1.03,.35,.96);
  }
 }
 main(0,[149,132,145,102,139,80,136,54],2.85,[
  [.30,[130,85,110,86,81,82],2.3,.62,[102,83,99,78,96,75]],
  [.36,[157,93,164,74,198,67],2.4,.68,[176,79,183,78,188,80]],
  [.61,[131,79,124,73,120,62],1.46,.86],
  [.77,[142,67,146,63,148,58],1.15,.94]]);
 main(1,[215,104,193,159,109,137,81,221],3.0,[
  [.10,[205,119,201,116,192,118],1.28,.48],
  [.21,[187,149,181,159,150,168],2.15,.55,[174,155,177,151,179,147]],
  [.34,[164,139,149,138,121,145],1.98,.66,[149,138,146,136,142,135]],
  [.48,[134,166,130,176,108,181],1.65,.77],
  [.60,[124,163,114,159,102,164],1.58,.86],
  [.73,[101,186,100,195,89,204],1.7,.94],
  [.81,[95,182,93,183,87,188],1.25,.99]]);
 main(2,[215,104,238,81,259,94,283,118],2.5,[
  [.39,[249,93,258,98,263,120],1.69,.72],
  [.56,[261,95,265,96,270,100],1.35,.94]]);
 const c=canvas(627,627).getContext('2d');c.drawImage(layer,0,0,627,627);
 return c.getImageData(0,0,627,627).data;
}

const curves={
 ellisiiFronds:[
 [[194,132,157,77,150,52,93,68],[.22,162,66,197,42,257,43],[.41,145,63,136,57,121,51],[.56,131,76,118,74,107,81]],
 [[210,136,236,103,274,86,324,94],[.26,242,94,248,87,268,80],[.49,275,101,280,105,298,104]]],
 ellisiiLeaf:[,,[[239,135,169,113,68,141,22,221],[.20,192,130,177,145,156,151],[.35,139,124,131,118,113,120],[.48,103,154,92,174,67,186],[.64,81,150,67,147,54,153],[.79,47,188,36,198,34,208]]],
 neolbiFront:[,[[313,164,227,42,147,176,56,195],[.15,271,117,243,127,225,127],[.25,230,97,213,97,191,96],[.41,185,118,167,149,141,161],[.53,154,130,135,128,117,144],[.66,120,161,99,184,84,188],[.78,94,169,76,174,60,182]]],
 neolbiRear:[[[180,177,180,131,212,92,202,31],[.37,146,77,79,95,31,142],[.23,206,116,240,123,257,94],[.48,178,120,152,85,127,83],[.63,231,106,242,89,251,68],[.75,210,70,192,66,183,49]]],
 species_bosong:[
 [[161,197,135,118,62,138,31,94],[.30,105,145,100,114,113,95],[.55,63,124,58,108,54,102]],
 [[184,179,124,83,237,55,329,23],[.35,196,65,208,33,242,16],[.53,233,64,254,61,273,48]],
 [[189,146,312,219,38,195,25,308],[.28,223,205,195,214,170,221],[.43,182,210,158,207,140,211],[.56,136,224,108,243,79,252],[.7,84,235,64,236,49,248],[.82,52,260,42,280,37,295]]],
 species_jureong:[
 [[112,48,59,51,84,177,20,272],[.46,72,151,81,234,62,302],[.26,76,81,66,107,68,127],[.61,56,192,34,203,30,227]],
 [[108,47,238,-59,181,250,285,226],[.15,167,36,181,47,186,66],[.35,182,74,195,69,202,99],[.48,204,140,203,154,228,180],[.66,243,185,244,187,254,204],[.78,247,226,255,230,277,234],[.92,299,216,284,252,287,276]],
 [[113,143,179,110,252,200,279,153],[.87,314,109,325,262,343,270],[.29,159,151,171,156,186,156]]],
 willinckiiFronds:[
 [[151,54,65,105,133,195,47,267],[.22,100,98,72,102,59,134],[.44,84,158,58,172,41,193],[.61,85,210,75,227,73,279],[.7,79,234,91,251,107,282]],
 [[178,34,274,60,139,96,108,132],[.14,214,61,228,98,183,128],[.46,176,87,150,85,125,98],[.78,146,109,142,121,134,130]],
 [[218,46,232,103,305,187,252,255],[.29,265,109,270,112,279,131],[.5,241,149,269,163,261,181],[.73,287,195,306,208,319,233]]],
 willinckiiCurl:[,,[[279,231,264,246,275,262,286,294],[.17,286,245,301,245,320,266]]],
 superbum_crown:[[[180,151,154,124,130,69,92,33],[.01,209,117,246,53,265,37],[.13,133,134,58,106,22,119],[.07,232,113,305,133,330,123],[.36,130,90,107,89,65,66],[.49,126,74,145,64,145,52],[.7,102,68,78,58,65,54],[.85,93,47,96,45,89,41],[.035,219,109,289,80,301,65]]],
 'superbum_skirt-left':[,[[118,188,86,210,76,266,68,297],[.16,96,220,60,228,33,277],[.31,100,245,111,251,118,283]]],
 'superbum_skirt-right':[,,[[247,188,273,210,283,258,292,302],[.16,270,226,291,224,309,265],[.35,267,242,251,252,241,275]]],
 maria:[
 [[193,122,180,86,131,57,95,57],[.1,164,89,162,46,161,24],[.07,166,111,131,105,107,95],[.36,150,65,134,44,122,36]],
 [[195,123,198,89,221,50,259,35],[.17,223,97,254,76,292,72],[.25,204,86,209,61,210,47],[.07,229,114,251,103,273,104]],
 [[192,123,150,179,87,189,50,297],[.18,163,147,114,157,95,189],[.52,86,206,39,227,20,258],[.66,81,250,92,258,88,291]],
 [[195,124,226,166,288,190,298,298],[.12,252,147,270,158,281,193],[.47,302,222,322,231,344,267],[.68,277,256,278,271,275,283]]],
 dico:[
 [[144,183,111,111,168,63,141,20],[.19,105,133,107,125,89,118],[.33,162,111,144,95,163,79],[.56,142,78,116,65,79,53],[.71,156,46,159,40,161,27]],
 [[198,187,190,134,238,122,279,65],[.37,223,116,202,113,223,87],[.53,258,118,254,104,274,104],[.74,263,82,265,76,261,70]],
 [[173,192,131,184,72,202,16,253],[.01,262,197,278,221,341,251],[.53,68,221,58,243,67,264]]],
 madiCore:[[[212,60,241,56,248,33,275,20],[.18,252,46,279,48,300,41],[.01,163,69,147,93,87,126],[.02,245,72,267,88,292,134]]],
 madiLeaf:[,[[143,44,210,59,192,236,284,287],[.02,93,69,44,148,48,275],[.24,194,112,233,133,252,146],[.47,208,208,269,204,290,191],[.76,248,271,269,277,306,279]]]
};
const lineMemo=new Map();
function lineArt(key,slot,amount){
 const spec=curves[key]?.[slot];if(!spec)return null;
 const tag=key+'#'+slot+'#'+amount;
 if(lineMemo.has(tag))return lineMemo.get(tag);
 const c=canvas(720,660).getContext('2d');c.scale(2,2);c.strokeStyle='white';c.lineCap='round';c.lineJoin='round';
 const z=amount/100;
 const main=([x,y,a,b,h,k,u,v],end,width)=>{
  const point=t=>{const r=1-t;return [r*r*r*x+3*r*r*t*a+3*r*t*t*h+t*t*t*u,r*r*r*y+3*r*r*t*b+3*r*t*t*k+t*t*t*v]};
  for(let j=0;j<72&&j/72<end;j++){let t=j/72;c.lineWidth=width*(1-.65*t);c.beginPath();c.moveTo(...point(t));c.lineTo(...point(Math.min(end,(j+1)/72)));c.stroke()}
  return point;
 };
 const thin=key.startsWith('willinckii')?.84:key.startsWith('ellisii')?1.28:key==='madiLeaf'?1.18:1;
 const rib=main(spec[0],clamp(z/.76),3.75*thin);
 for(const [f,...tip] of spec.slice(1)){
  const begin=.76*f,base=f<.1||Math.hypot(tip[4]-rib(f)[0],tip[5]-rib(f)[1])>88;
  main([...rib(f),...tip],clamp((z-begin)/Math.min(1-begin,base?.79:.38)),thin*(base?3.04:2.05));
 }
 const d=c.getImageData(0,0,720,660).data,vein=new Uint8Array(720*660);
 for(let i=0;i<vein.length;i++)vein[i]=d[i*4+3];
 let art={vein,left:0,top:0,width:720,height:660};
 if(lineMemo.size>38)lineMemo.delete(lineMemo.keys().next().value);
 lineMemo.set(tag,art);
 return art;
}
function bakeEdition(src,name,role,paint,tile,body){
 const sp=paint.species;
 const {im,c,w,h}=sourceLayer(src,name,tile);
 const frame=c.getImageData(0,0,w,h),d=frame.data;
 const atlas=role==='atlas',back=role==='back',core=role==='core';
 const wet=name==='superbum_wet_crown';
 const index=back?(name==='shelfBacks'?rear.indexOf(sp):sp==='maria'?2:paint.young?1:0):0;
 const x0=back?index%4*160:0,y0=back?Math.floor(index/4)*160:0;
 const endX=back?x0+160:w,endY=back?y0+160:h;
 let left=w,right=0,top=h,bottom=0;
 // Bounds include transparent atlas padding only where two pieces share
 // an anchor (Ellisii's separating fronds).
 const rect=atlasRects[sp];
 const frond=name.startsWith('ellisiiFrond');
 if(atlas){left=rect[0];top=rect[1];right=left+rect[2];bottom=top+rect[3];}
 else if(frond){left=0;top=0;right=w;bottom=h;}
 else{
  for(let y=y0;y<endY;y++)for(let x=x0;x<endX;x++){
   if(d[(y*w+x)*4+3]<40||core&&y>=285)continue;
   if(x<left)left=x;if(x>right)right=x;if(y<top)top=y;if(y>bottom)bottom=y;
  }
 }
 const invW=1/Math.max(1,right-left),invH=1/Math.max(1,bottom-top);
 const outline=cutout(name,paint,back,w,h),mask=paint.blades&&boundary(name);
 const light=leafCenter[sp];
 // The rain/sun canopy grows to the right over 21 poses. Unstretch
 // that tile into the closed front guide to keep veins on the same blade.
 const hood=name==='hood',open=hood?(tile[1]/450*7+tile[0]/670)/20:0;
 const [b,m]=E.looks[paint.edition],p=paint.blades,focus=lead[sp],seal=m==='void'&&p[focus]===100&&(sealTargets.has(name)||name.startsWith('bud:'+sp+':')&&name.endsWith(':'+focus))?new Uint8Array(w*h):null;
 const low=rgb(E.materials[b][1]),high=rgb(E.materials[b][2]);
 const ridGold=sp==="ridley"&&name==="rigLeaves"&&m==="gold"?goldLines(p):null;
 const guides=p.map((_,i)=>anatomyFor(hood?'neolbiFront':name,i));
 const key=(hood?"neolbiFront":name).replace(/^ellisiiFrond.*/,"ellisiiFronds").replace(/superbum_(wet|dry)_/,"superbum_");const lines=p.map((v,i)=>m==="gold"?lineArt(key,i,v):null);
 const hist=p.map(()=>new Float64Array(1024)),total=p.map(()=>0);
 // Bound scratch allocations to the opaque pixels. Typed blocks avoid a
 // separate long-lived JS object per pixel on large crowns.
 const blocks=[],stride=13;
 let block,at=0;
 const hl=atlas?left:x0,hr=atlas?right:endX,ht=atlas?top:y0,hb=atlas?bottom:endY;
 const edgeMap=margin(d,w,h,hl,ht,hr,hb);
 const unit=Math.max(.55,Math.min(hr-hl,hb-ht)/520);
 for(let y=ht;y<hb;y++)for(let x=hl;x<hr;x++){
  const i=(y*w+x)*4,alpha=d[i+3];if(!alpha)continue;
  const r=d[i],g=d[i+1];
  {const b=d[i+2];
  // The wet crown contains real water and its reflected sky.
  if(wet&&g-b<47&&y>107)continue;
  const leaf=leafWeight(role,paint,x,y,outline);

  if(!leaf)continue;

  const u=(x-left)*invW,v=(y-top)*invH,k=blade(sp,name,x,y,w,h,u,v,mask,outline);
  const guide=guides[k];let gx=clamp(atlas||back?u:x/w),gy=clamp(atlas||back?v:y/h);
  if(hood){gx=clamp((.092+(gx-.092)/(1+.413*open))*335/255);gy=clamp((gy+open*(.098*Math.sin(Math.PI*gx)-.047*gx))*225/208);}
  const t=clamp(guide?sample(guide.length,gx,gy):1-reach(name,k,u,v,gx,gy)),s=guide?sample(guide.side,gx,gy):2*(u-.5);
  const X=gx*360,Y=gy*330;
  let vein=0;
  if(guide){const guide=lines[k]||guides[k];
   const px=gx*718-guide.left,py=gy*658-guide.top,r=guide.vein,row=guide.width;
   const i=px|0,j=py|0,n=j*row+i;
   vein=px<0||py<0||i>=row-1||j>=guide.height-1?0:mix(mix(r[n],r[n+1],px-i),mix(r[n+row],r[n+row+1],px-i),py-j)/255;
  }else if(name.startsWith('bud:')){
   // Per-tile midrib and side veins use the actual painted extent.
   const dx=Math.abs(u-.5+.06*Math.sin(v*5)),branch=Math.abs(((v+.62*dx)*5)%1-.5);
   vein=Math.max(smooth(1-dx/.055),.78*smooth(1-branch/.095)*smooth((.48-dx)*5));
  }else vein=smooth(1-Math.abs((.5-u)*p.length+(p.length-1)*.5-k+.08*Math.sin(7*v))/.047);
  const detail=noise(X*.13,Y*.12),wash=.72*noise(X*.04+31,Y*.043-15)+.4*detail+.25*noise(X*.45,Y*.47),tint=noise(t*5,s*8+wash);
  const l=.31*r+.50*g+.19*b-(sp==='ridley'?186:light);
  let f=m==='silk'?(sp==='ridley'&&k===0?gy*3-.1*Math.sin(gx*8):sp==='duri'?1-.66*t-.34*gy:1-t+.054*Math.min(2,s*s)+.04*s+.004*wash):m==='half'||m==='void'?1-t-.21*s-.18*wash-.08*tint:1-t+.25*s+.16*Math.sin(4*t+s*2+k)-.40*wash-.16*tint;
  const idx=Math.round(clamp((f+.85)/2.7)*1023);
  hist[k][idx]+=alpha*leaf;total[k]+=alpha*leaf;
  if(!block||at===block.length){block=new Float64Array(stride*4096);blocks.push(block);at=0;}
  block[at++]=i;block[at++]=leaf;block[at++]=k;block[at++]=t;block[at++]=s;
  block[at++]=wash;block[at++]=detail;block[at++]=tint;block[at++]=l;block[at++]=vein;
  block[at++]=X;block[at++]=Y;block[at++]=idx;
  }
 }
 for(const [k,histogram] of hist.entries()){
  let acc=0;
  for(let i=0;i<1024;i++){const wt=histogram[i];histogram[i]=(acc+.5*wt)/(total[k]||1);acc+=wt;}
 }
 if(body)d.set(body.getContext('2d').getImageData(0,0,w,h).data);
 for(const buf of blocks)for(let pos=0,end=buf===block?at:buf.length;pos<end;pos+=stride){
  const i=buf[pos],leaf=buf[pos+1],k=buf[pos+2],t=buf[pos+3],s=buf[pos+4],
   wash=buf[pos+5],detail=buf[pos+6],tint=buf[pos+7],l=buf[pos+8],vein=buf[pos+9],
   X=buf[pos+10],Y=buf[pos+11],idx=buf[pos+12],edge=edgeMap[i/4]/unit,alpha=d[i+3];
  const z=p[k]*.01,q=hist[k][idx],e=q,h=grain(X*2|0,Y*2|0),grain2=grain(X|0,Y|0),rim=1-smooth(edge/5.5);
  const mixin=(rank,width)=>z===0?0:z===1?1:smooth(.5+(z-rank)/width);
  const grainy=wash*.54+detail*.22+(h-.5)*.22;
  let tone=clamp(.34+.32*t+.13*Math.sin(5*t+s*2)+.29*grainy+.12*tint);
  const dark=b==='black'||b==='night'||b==='blue',pale=b==='snow'||b==='mist';
  const fold=l*(dark?.42:pale?.66:.86)+grainy*10;
  let target=[255,249,219],amount=mixin(q,.13),shine=0,line=[248,226,177],under=0;
  switch(m){
    case 'silk':{
    const f=clamp((1-e)*.95+.05*t+.006*wash);
    const u=f*7.25,cell=Math.floor(u),u0=u-cell;
    const baseBand=silk[cell%8],sheen=5*Math.cos(190*u)+8*Math.sin(2.8*s+t*5);
    const seam=(1-smooth(Math.min(u0,1-u0)/.055))*.57;
    target=baseBand.map((v,j)=>mix(v+sheen+wash*22,[255,227,155][j],seam));
    amount=mixin(e,.018);shine=vein*.21*amount;
    break;
  }

  case 'gold':{
    const light=b==='snow'||b==='pink';
    const t0=ridGold?ridGold[i+3]/255:lines[k]?vein:vein*smooth((z*1.36-t)*14+.5);
    const dust=grain2>.943&&wash>0&&t<z?(grain2-.943)*16:0;
    const gleam=clamp(.47+.26*Math.sin(X*.1+Y*.13)+.34*wash+.20*detail);
    target=light?[150+64*gleam,80+70*gleam,10+22*gleam]:[224+34*gleam,160+76*gleam,61+100*gleam];
    amount=z===0?0:Math.max(t0,dust*smooth((z-.5)*2.45));
    break;
  }
  case 'dark':target=[4,6,10];amount=mixin(q,.22)*clamp(.72+.63*grainy);tone+=.25;break;
  case 'red':target=[166+40*t,41+35*t,33+24*t];amount=mixin(q,.117)*clamp(.86+.34*grainy);shine=vein*.31*amount;break;
  case 'half':amount=mixin(e,.045);target=[239-27*rim,229-26*rim,197-23*rim];shine=vein*.28*z;break;
  case 'dam':target=[119,113,104];amount=mixin(q,.23)*clamp(.44+.55*grainy+.15*t);shine=vein*.19*z;break;
  case 'void':target=[254,246,225];amount=mixin(e,.072);line=[62,53,42];shine=amount*(edge<=2?.94:vein*.32);if(seal&&k===focus&&alpha>234)seal[i/4]=1;break;
  case 'blue':target=[126,171,191];amount*=.74+.40*grainy;shine=vein*.26*amount;break;
  case 'spots':target=[20,27,29];amount*=clamp(.24+.54*grainy+(grain2>.957?.76:0)+.63*smooth((wash-.085)*4));break;
  case 'ink':target=[35,36,35];amount=mixin(q,.17)*clamp(.80+.63*grainy);break;
  case 'petal':target=[255,244,215];amount*=clamp(.10+.9*smooth((tint+.52*wash+.40*detail+.025)*3.9));break;
  case 'wave':target=[197,229,210];amount*=clamp(.19+.63*smooth((Math.cos(13*s+4*t+.43*wash)-.66)*3.3)+grainy*.27);shine=vein*.72*mixin(q,.15);break;
  case 'frost':target=[248,251,237];amount=mixin(clamp(q*.51+edge*.014-.16*wash),.18)*clamp(.33+rim*.46+.8*grainy+(grain2>.91?.5:0));shine=vein*amount;break;
  case 'ruby':target=[255,162,159];amount*=clamp(.06+smooth((wash+.57*detail-.07)*4));break;
  case 'stars':{
    const glimmer=smooth(1-Math.abs(s+.13*Math.sin(7*t)+.28*wash));
    const sx=X/12,sy=Y/12,ix=Math.floor(sx),iy=Math.floor(sy),dx=sx-ix-.5,dy=sy-iy-.5;
    const star=grain(ix,iy)>.82?smooth(1-8*Math.sqrt(Math.abs(dx*dy))-7*(dx*dx+dy*dy)):0;
    target=[255,225,174];amount*=Math.max(star,grain2>.988?.84:h>.985?.53:.18*glimmer);break;
  }
  case 'glow':{const f=.5+.5*Math.cos(t*6+s*2+.45*wash);
    target=[130+112*f,213-47*f,191+10*f];amount*=.71+.22*grainy;break;}
  }
  for(let j=0;j<3;j++){
   const base=mix(low[j],high[j],tone)+fold-(b==='snow'?rim*39:0);
   const accent=target[j]+(m==='gold'?0:fold*(m==='void'?.22:.62));
   d[i+j]=mix(d[i+j],mix(mix(base,accent,clamp(amount)),line[j],clamp(shine)),leaf);
  }

 }
 if(paint.blades)softenEdges(outline,d,w,x0,y0);
 c.putImageData(frame,0,0);
 if(seal)stamp(c,seal,w,h,left,top,right,bottom);
 if(name==='maria')im.coatSource=src;
 return im;
}
const silk=['305c85','f5cf65','ce4b49','f7e8cd','419283','ec9390','51476b','df6254'].map(rgb);
const lead={ridley:1,bonbon:2,neolbi:1,bosong:2,jureong:1,duri:1,superbum:0,maria:2,dico:2,madi:1};
// Only live scenes defer the pixel pass. Studio, exports and older WebViews
// retain the synchronous API, including its bounded retry behaviour.
const liveViews=new WeakMap(),queue=[];
let worker,active,timeout,disabled=false;
function stopWorker(){
 disabled=true;worker?.terminate();worker=null;
 clearTimeout(timeout);
 if(active)active.done(null);
 active=null;
 for(const job of queue.splice(0))job.done(null);
}
function available(){
 if(disabled||typeof Worker!=='function'||typeof OffscreenCanvas!=='function'||typeof createImageBitmap!=='function')return false;
 if(!worker){
  try{
   worker=new Worker('coat-worker.js');
   worker.onerror=stopWorker;
   worker.onmessageerror=stopWorker;
   worker.onmessage=({data})=>{
    clearTimeout(timeout);
    const job=active;active=null;
    if(job)job.done(data.image);else data.image?.close();
    pump();
   };
  }catch{stopWorker();}
 }
 return !!worker;
}
async function pump(){
 if(active||!worker||!queue.length)return;
 const job=active=queue.shift();
 // Only one decoded input in transit, even with a full garden. Send only
 // the requested canopy tile, not its 21-frame source sheet.
 timeout=setTimeout(stopWorker,15000);
 try{
  const {src,name,role,paint,tile}=job;
  const input=await createImageBitmap(src,...(tile||[]));
  if(active!==job){input.close();return;}
  worker.postMessage({input,name,role,paint,tile},[input]);
 }catch{if(active===job)stopWorker();}
}
function enqueue(src,name,role,paint,tile,done){
 queue.push({src,name,role,paint,tile,done});pump();
}
// Keep the correct base pigment while the worker lays in the fine pattern.
// A single composite preserves the original silhouette and translucency.
function underpaint(src,name,role,paint,tile){
 if(role==='seedling')return seedling(src,paint,true);
 const material=paint.edition&&E.materials[E.looks[paint.edition][0]];
 const tone=material?'#'+material[1]:paint.tones&&'rgb('+paint.tones[1].join(',')+')';
 const body=paint.skin&&H.BODY_CHIP[paint.skinID];
 if(role==='back'||(!tile&&!tone&&!body))return src;
 const w=tile?335:src.width,h=tile?225:src.height;
 if((role==='leaf'&&name!=='superbum_wet_crown')||role==='skin'||tile){
  const color=role==='skin'?body:tone;
  if(!tile&&!color)return src;
  // The two legs use absolute source rectangles in one atlas.
  const k=tile||name==='neolbiLegs'?1:Math.min(1,360/Math.max(w,h));
  const im=canvas(Math.ceil(w*k),Math.ceil(h*k)),c=im.getContext('2d');
  if(tile)c.drawImage(src,...tile,0,0,w,h);else c.drawImage(src,0,0,im.width,im.height);
  if(color){c.globalCompositeOperation='source-atop';c.globalAlpha=.88;c.fillStyle=color;c.fillRect(0,0,w,h);}
  return im;
 }
 // Mixed sheets need their original coordinates, including face patches.
 // Use the same segmentation at thumbnail scale until the final pass arrives.
 const k=Math.min(1,192/Math.max(w,h)),tw=Math.ceil(w*k),th=Math.ceil(h*k);
 const thumb=canvas(tw,th),g=thumb.getContext('2d');g.drawImage(src,0,0,tw,th);
 const frame=g.getImageData(0,0,tw,th),d=frame.data;
 const outline=cutout(name,paint,false,w,h);
 const pigment=material?rgb(material[1]):paint.tones?.[1];
 for(let v=0;v<th;v++)for(let u=0;u<tw;u++){
  const i=(v*tw+u)*4;if(!d[i+3])continue;
  const x=u*w/tw,y=v*h/th;
  if(name==='superbum_wet_crown'&&d[i+1]-d[i+2]<47&&y>107)continue;
  const leaf=leafWeight(role,paint,x,y,outline)>.5;
  const color=leaf?pigment:paint.eye&&d[i+1]>180?paint.eye:paint.skin;
  if(color)for(let a=0;a<3;a++)d[i+a]=mix(d[i+a],color[a],.9);
 }
 g.putImageData(frame,0,0);
 const im=canvas(w,h),c=im.getContext('2d');
 c.drawImage(src,0,0);c.globalCompositeOperation='source-atop';c.drawImage(thumb,0,0,w,h);
 if(name==='maria')im.coatSource=src;
 return im;
}
// Soft shadow below the nest leaf, clipped to the body. Generated once
// from the ORIGINAL alpha masks, independent of the chosen pigments.
const shadows=new WeakMap();
function contact(leaf,body){
 if(!leaf||!body)return null;
 if(shadows.has(leaf))return shadows.get(leaf);
 const w=288,h=Math.round(w*leaf.height/leaf.width);
 const im=canvas(w,h),c=im.getContext('2d');
 c.filter='blur(2.4px)';c.drawImage(leaf,0,3,w,h);c.filter='none';
 c.globalCompositeOperation='source-in';c.fillStyle='rgba(48,30,20,.32)';c.fillRect(0,0,w,h);
 c.globalCompositeOperation='destination-in';c.drawImage(body,0,0,w,h);
 shadows.set(leaf,im);return im;
}
// A rooted child has a coat already. The curled shoot, the two outer leaves
// and (for Maria) the rear pair use the same blade order as the walking rig.
// Slots: shoot, left, right, optional second rear leaf. Split folds share a blade.
const sproutSlots={
 ridley:[0,1,2],bonbon:[1,0,2],neolbi:[0,1,1],bosong:[1,0,2],jureong:[2,0,1],
 duri:[2,0,1],superbum:[0,1,2],maria:[2,0,3,1],dico:[0,2,1],madi:[0,1,1]
};
const sprung=new Map();
function sprout(p,stage){
 const sp=p.species,coat=p.coat,color=coat?.leaf?.[0]??H.native(sp),body=coat?.body??'mid';
 const edition=E.validKey(p.birthEdition)?p.birthEdition:null;
 const seed=p.patternSeed??p.id,speckle=!edition&&coat?.vari==='speckle';
 const blades=edition||speckle?p.blades??E.expression(sp,seed):null;
 const tip=!edition&&H.TIP_CHIP[coat?.tip];
 const key=[stage,sp,color,body,tip,edition,blades,blades?seed:''].join('|');
 if(sprung.has(key))return sprung.get(key);
 const slots=sproutSlots[sp],mark=speckle?pattern(seed):null;
 const paint={species:sp,edition,blades,phase:H.roll(seed,'pattern')*6.28,spots:mark?.mask,spotField:mark?.field};
 const n=120,h=108,out=canvas(n,h),c=out.getContext('2d',{willReadFrequently:true});
 const Path=typeof Path2D==='function'?Path2D:require('@napi-rs/canvas').Path2D;
 const [low,high]=ramp[color],mid=H.LEAF_CHIP[color];
 const tones=color==='grass'?['#858749','#b6b56b','#e1d78a']:['#'+low,mid,'#'+high];
 const skin=H.BODY_CHIP[body],ink=brows[body]||'#fff2d7';
 const wash=(ctx,x,y,b,d,a,z)=>{
  const g=ctx.createLinearGradient(x,y,b,d);g.addColorStop(0,a);g.addColorStop(1,z);return g;
 };
 const oval=(x,y,w,r,fill)=>{
  c.fillStyle=fill;c.beginPath();c.ellipse(x,y,w,r,0,0,Math.PI*2);c.fill();
 };
 c.scale(.5,.5);
 const shadow=c.createRadialGradient(120,201,0,120,201,89);
 shadow.addColorStop(0,'rgba(62,43,21,.31)');shadow.addColorStop(1,'rgba(102,77,38,0)');
 c.save();c.translate(0,171);c.scale(1,.15);oval(120,201,89,89,shadow);c.restore();
 c.fillStyle=edition?"#"+E.materials[E.looks[edition][0]][1]:tones[0];c.fill(new Path('M113 183 Q116 192 112 202 Q121 207 126 202 L127 181Z'));
 for(const [x,y,r] of [[82,202,4],[96,199,8],[107,202,6],[127,201,8],[138,199,6],[155,203,3]]){
  c.globalAlpha=.54;oval(x,y,r,r*.56,'#797040');
 }
 c.globalAlpha=1;
 // Tint each layer before stacking it. Keep the eyes, dew and ground out of the leaf mask.
 const layer=blades?canvas(n,h):null;
 function leaf(slot,path,from,to,light=2,dark=0,shoot=false){
  const ctx=layer?layer.getContext('2d'):c;
  if(layer){ctx.setTransform(.5,0,0,.5,0,0);ctx.clearRect(0,0,240,216);}
  const shape=new Path(path);
  ctx.fillStyle=wash(ctx,...from,...to,edition?'#d8d698':tones[light],edition?'#838348':tones[dark]);
  ctx.fill(shape);
  if(shoot&&tip){
   const g=ctx.createRadialGradient(...from,1,...from,stage?38:25);
   g.addColorStop(0,tip);g.addColorStop(1,tip+'00');ctx.fillStyle=g;ctx.fill(shape);
  }
  if(layer){
   const name='bud:'+sp+':rooted:'+slot;
   const image=edition||blades[slot]?bake(layer,name,'leaf',paint):layer;
   c.drawImage(image,0,0,240,216);
  }
 }
 const [shoot,left,right,rear]=slots;
 if(stage===0){
  leaf(left,'M117 188 C67 180 64 142 98 114 Q133 88 138 90 Q158 102 158 144 Q159 187 117 188Z',[105,111],[136,188]);
  leaf(shoot,'M114 187 C72 178 69 146 101 115 C117 100 133 98 139 88 C157 82 167 101 157 107 Q150 111 149 100 C143 151 86 143 114 187Z',[150,91],[95,183],2,1,true);
  oval(136,91,5.8,4.6,'#fff9df');
 }else{
  const open=stage===2;
  leaf(rear??right,open?'M106 177 C136 139 168 92 211 96 Q237 103 217 150 L149 186Z':'M112 176 Q156 96 192 87 Q222 78 208 126 L161 178Z',[173,94],[152,166],1);
  if(open){
   leaf(shoot,'M121 76 L112 39 L125 38 L135 71Z',[113,39],[130,68],1);
   leaf(shoot,'M97 31 C98 2 142 1 144 29 C147 57 97 60 97 31Z',[107,9],[132,59]);
  }
  const y=open?130:156;
  oval(120,y,open?74:34,open?57:33,skin);
  oval(120,y,open?74:34,open?57:33,wash(c,102,y-56,120,y+38,'#fff6d72b','#331d1d36'));
  if(open){
   c.strokeStyle=ink;c.lineCap='round';c.lineWidth=4.6;c.beginPath();
   for(const x of [99,138]){c.moveTo(x,118);c.lineTo(x,126);}c.stroke();
   c.lineWidth=2.6;c.beginPath();c.moveTo(115,131);c.lineTo(122,131);c.stroke();
   leaf(shoot,'M41 132 Q53 58 119 57 C158 66 156 26 191 48 C209 60 196 87 182 73 Q178 69 188 66 Q169 52 151 93 C134 118 67 97 41 132Z',[192,55],[55,117],2,1,true);
  }else{
   leaf(shoot,'M84 138 C75 79 117 87 135 45 C153 9 186 42 163 55 Q152 59 154 45 C140 62 166 80 121 105 Q96 118 97 143Z',[155,39],[94,141],2,1,true);
  }
  leaf(left,open?'M122 188 C63 193 19 164 13 110 C12 90 36 77 47 94 Q36 123 70 126 Q107 129 136 163Z':'M122 188 C71 190 28 141 34 102 Q39 70 66 79 C93 91 115 140 142 159Z',[34,88],[130,182]);
  leaf(right,open?'M106 187 C114 133 204 142 226 101 C242 145 194 199 106 187Z':'M108 188 C104 135 178 137 207 91 C226 135 178 190 108 188Z',[209,103],[117,198]);
 }
 // Fine paper grain is baked once. No simulation randomness, including after reload.
 const frame=c.getImageData(0,0,n,h),d=frame.data;
 for(let i=0;i<d.length;i+=4)if(d[i+3]){
  const delta=(grain(i/4%n,i/4/n|0)-.5)*17;
  for(let j=0;j<3;j++)d[i+j]+=delta;
 }
 c.resetTransform();c.putImageData(frame,0,0);
 if(sprung.size>=52)sprung.delete(sprung.keys().next().value);
 sprung.set(key,out);return out;
}

function forPet(assets,p,live=false){
 const pool=live?liveViews:views;
 if(!H||!p||H.plain(p)||!layers[p.species]||!H.valid(p.coat)){
  if(p)pool.get(assets)?.delete(p.id);
  return assets;
 }
 const edition=E.validKey(p.birthEdition)?p.birthEdition:null;
 const sp=p.species,coat=p.coat,color=coat.leaf[0],body=coat.body,tip=coat.tip,young=sp==='dico'&&p.visualStage<2;
 const seed=p.patternSeed??p.id,individual=coat.vari==='speckle'?seed:null;
 const genes=edition||individual?p.blades??E.expression(sp,seed):null;
 // Young Dico has one unsplit upper frond. Preserve both adult values.
 const blades=young&&genes?[Math.max(genes[0],genes[1]),0,genes[2]]:genes;
 const key=[sp,edition,body,color,tip,young,individual,blades,blades?seed:''].join('|');
 let cache=pool.get(assets);
 if(!cache){cache=new Map();pool.set(assets,cache);}
 // One current look per friend. IDs stay stable across simulation snapshots.
 const previous=cache.get(p.id);
 if(previous?.key===key)return previous.view;
 cache.delete(p.id);
 if(cache.size>=52)cache.delete(cache.keys().next().value);
 for(const shared of cache.values())if(shared.key===key){
  cache.set(p.id,shared);return shared.view;
 }
 const ink=brows[body],tone=ramp[color];
 const paint={species:sp,young,ink,edition,skinID:body,
  blades,phase:H.roll(seed,'pattern')*6.28,skin:body!=='mid'?rgb(H.BODY_CHIP[body]):null,eye:ink&&rgb(ink),
  tones:color===H.native(sp)?null:[rgb(tone[0]),rgb(H.LEAF_CHIP[color]),rgb(tone[1])],
  tip:tip&&rgb(H.TIP_CHIP[tip]),spots:null,spotField:null};
 if(individual){const marks=pattern(individual);paint.spots=marks.mask;paint.spotField=marks.field;}
 const view=Object.create(assets),changeLeaf=edition||paint.tones||individual;
 view.coatInk=ink;view.coatTrouble=null;
 if(sp==='bonbon'||sp==='ridley')Object.defineProperty(view,'coatShadow',{get(){
  try{return sp==='bonbon'?contact(assets.ellisiiLeaf,assets.ellisiiBody):contact(assets.rigLeaves,assets.rigBody);}
  catch{return null;}
 }});
 const entries={...layers[sp]};
 if(sp!=='dico')entries['bud_'+sp]='seedling';
 if(sp!=='duri'&&sp!=='madi')entries[sp==='maria'||sp==='dico'?'shelfDicoMariaBacks':'shelfBacks']='back';
 for(const [name,role] of Object.entries(entries)){
  if(role==='skin'&&!paint.skin||role==='face'&&!paint.skin||role==='leaf'&&!changeLeaf&&!(tip&&tipSpots(name,role,paint))||role==='ink'&&!ink)continue;
  // Lazy so wet/dry sets, uncommon poses and rear views cost nothing until seen.
  let source,painted,pending,sync=false,failures=0,wait=0;
  Object.defineProperty(view,name,{get(){
   const im=assets[name];if(!im)return im;
   if(source===im||pending===im||failures&&clock()<wait)return painted;
   try{
    const solid=role==='skin'||role==='face'||role==='ink',shade=role==='ink'?ink:body;
    let colors=solid&&solids.get(im);
    if(solid&&!colors){colors=new Map();solids.set(im,colors);}
    if(colors&&colors.has(shade))painted=colors.get(shade);
    else if(live&&!sync&&role!=='ink'&&available()){
     painted=underpaint(im,name,role,paint);
     pending=im;
     enqueue(im,name,role,paint,null,result=>{
      if(pending!==im){result?.close();return;}
      pending=null;
      if(!result){sync=true;return;}
      if(name==='maria')result.coatSource=im;
      if(colors)colors.set(shade,result);
      source=im;painted=result;
     });
     return painted;
    }else{
     painted=bake(im,name,role,paint);
     if(colors)colors.set(shade,painted);
    }
    source=im;
    if(failures){failures=0;view.coatTrouble=null;}
   }catch(error){
    // 1.3.206: 칠하다 난 오류를 그리는 쪽으로 던지면 그 친구가 몸통까지만 그려진 채 끊긴다.
    // 원래 그림으로 마저 그리고 잠시 뒤 다시 칠한다. 거듭 실패하면 원래 그림으로 둔다.
    painted=im;view.coatTrouble=String(error?.message||error);
    wait=clock()+RETRY_MS*++failures;
    if(failures>=MAX_TRIES){source=im;failures=0;}
   }
   return painted;
  }});
 }
 if(sp==='neolbi'&&changeLeaf){
  const sheets=new WeakMap();
  view.coatCanopy=(src,i,r)=>{
   let a=sheets.get(src);if(!a){a=[];sheets.set(src,a);}
   if(a[i])return a[i];
   try{
    if(live&&available()&&a[i]!==null){
     a[i]=underpaint(src,'hood','leaf',paint,r);
     enqueue(src,'hood','leaf',paint,r,image=>{a[i]=image||null;});
     return a[i];
    }
    return a[i]=bake(src,'hood','leaf',paint,r);
   }
   catch(error){   // 이 자세만 원래 잎으로 그리고, 다음에 그릴 때 다시 칠한다
    view.coatTrouble=String(error?.message||error);
    const plain=canvas(335,225);plain.getContext('2d').drawImage(src,...r,0,0,335,225);return plain;
   }
  };
 }
 cache.set(p.id,{key,view});return view;
}
// Warm the normal pose behind the title, including friends outside the
// initial viewport. Alternate poses stay lazy until they are actually used.
function warm(assets,pets){
 if(!H||!E)return;
 const wanted=new Map();
 for(const p of pets||[]){
  if(!p.active||H.plain(p))continue;
  if(!available())return;
  const view=forPet(assets,p,true);
  const bud=p.visualStage<2&&p.species!=='dico'?'bud_'+p.species:null;
  for(const name of bud?[bud]:Object.keys(layers[p.species]||{})){
   if(name.includes('_wet_')||/(?:FrondLeft|FrondRight|Tucked|BackSeat|Back)$/.test(name))continue;
   if(p.species==='dico'&&name!==(p.visualStage<2?'dicoYoung':'dico'))continue;
   if(!wanted.has(name))wanted.set(name,new Set());
   wanted.get(name).add(view);
  }
 }
 return name=>{
  if(!worker)return;
  for(const view of wanted.get(name)||[])void view[name];
  wanted.delete(name);
 };
}
return Object.freeze(typeof document==='undefined'&&typeof importScripts==='function'?{bake}:{forPet,warm,sprout});
});
