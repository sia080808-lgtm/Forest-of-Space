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
function canvas(w,h){
 if(typeof document==='undefined')return require('@napi-rs/canvas').createCanvas(w,h);
 const out=document.createElement('canvas');out.width=w;out.height=h;return out;
}
// A small, deterministic field in leaf coordinates. Long pigment streaks plus
// short broken edges are clustered, leaving the veins and the fold legible.
function pattern(id){
 const seed=H.hash(id+'|speckle'),n=160,mask=new Uint8Array(n*n);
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
  if(!strength)continue;
  const a=x-y*.55,b=y+x*.55+noise(x/10,y/11)*4;
  const pigment=.43*noise(a/17,b/5)+.28*noise(a/7,b/2.6)+.18*noise(x/2,y/2)+.11*hash(x,y)+.30*strength;
  mask[y*n+x]=255*(.66*smooth((pigment-.693)/.08)+.29*smooth((pigment-.63)/.10));
 }
 return mask;
}
const rear=['ridley','bonbon','neolbi','bosong','jureong','duri','superbum'];
const tips={willinckiiBack:[.48,.11],madiBackSeat:[.24,.12],rigLeaves:[.36,.08],ellisiiLeaf:[.22,.2],neolbiRear:[.62,.13],species_bosong:[.56,.09],
 species_jureong:[.39,.09],willinckiiFronds:[.58,.12],maria:[.48,.1],dico:[.33,.08],dicoYoung:[.33,.08],
 madiCore:[.73,.13],madiTucked:[.7,.13]};
const brows={cream:'#493a32',pale:'#303b27'};
const skinCenter={ridley:87,bonbon:94,neolbi:82,bosong:83,jureong:82,duri:87,superbum:100,maria:95,dico:83,madi:87};
const leafCenter={ridley:175,bonbon:156,neolbi:178,bosong:132,jureong:154,duri:145,superbum:160,maria:153,dico:140,madi:146};
// One 384px field per edition. The sprite's own geometry and fold shadows
// survive the pigment pass, including the moving canopy and back views.
const fields=new WeakMap(),solids=new WeakMap();
function field(src,key){
 if(!src)return null;
 let tiles=fields.get(src);
 if(!tiles){tiles=new Map();fields.set(src,tiles);}
 if(!tiles.has(key)){
  const i=E.keys.indexOf(key),n=384,c=canvas(n,n).getContext('2d');
  c.drawImage(src,i%4*n,Math.floor(i/4)*n,n,n,0,0,n,n);
  tiles.set(key,c.getImageData(0,0,n,n).data);
 }
 return tiles.get(key);
}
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
const boundaries=new Map();
const traced=new Set(['rigLeaves','ellisiiFronds','species_bosong','species_jureong','willinckiiFronds','maria','dico']);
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
  region(1,c=>{c.moveTo(140,0);c.lineTo(144,118);c.bezierCurveTo(149,153,178,153,181,189);c.lineTo(255,167);c.lineTo(360,0);});
  region(2,c=>{c.moveTo(0,247);c.lineTo(140,181);c.lineTo(143,198);c.bezierCurveTo(179,188,199,174,200,164);c.lineTo(185,144);c.lineTo(205,124);c.lineTo(360,162);c.lineTo(360,330);c.lineTo(0,330);});
  break;
 case 'species_jureong':
  region(2,c=>{c.moveTo(103,120);c.bezierCurveTo(149,95,200,151,255,138);c.lineTo(282,106);c.lineTo(360,126);c.lineTo(360,330);c.lineTo(273,321);c.lineTo(202,203);c.lineTo(153,180);c.bezierCurveTo(137,162,122,128,103,120);});
  region(1,c=>{c.moveTo(99,0);c.lineTo(113,43);c.bezierCurveTo(183,56,163,176,211,228);c.bezierCurveTo(244,257,272,218,298,268);c.lineTo(306,267);c.bezierCurveTo(298,188,242,222,228,106);c.lineTo(202,0);});
  break;
 case 'willinckiiFronds':
  region(1,c=>{c.moveTo(163,0);c.bezierCurveTo(143,49,147,83,92,113);c.bezierCurveTo(77,137,116,154,143,154);c.lineTo(148,224);c.lineTo(211,212);c.bezierCurveTo(261,120,277,71,210,0);});
  region(2,c=>{c.moveTo(211,0);c.bezierCurveTo(277,71,261,120,211,212);c.lineTo(189,330);c.lineTo(360,330);c.lineTo(360,0);});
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
 case 'dico':
  region(1,c=>{c.moveTo(197,0);c.lineTo(185,109);c.bezierCurveTo(154,139,155,171,188,193);c.lineTo(360,243);c.lineTo(360,0);});
  region(2,c=>{c.moveTo(0,232);c.lineTo(87,194);c.bezierCurveTo(116,181,196,190,255,200);c.lineTo(360,224);c.lineTo(360,330);c.lineTo(0,330);});
  break;
 default:return null;
 }
 const pixels=c.getImageData(0,0,720,660).data,m=new Uint8Array(720*660);
 for(let j=0;j<m.length;j++){const i=4*j;m[j]=pixels[i+3]<128?0:pixels[i]>127?1:pixels[i+1]>127?2:3;}
 boundaries.set(name,m);return m;
}
function blade(sp,name,x,y,u,v,back,mask){
 if(mask){
  const a=sp==='ridley'?(x*1254-211)/850:sp==='bosong'||sp==='jureong'?u:x;
  const b=sp==='ridley'?(y*1254-140)/820:sp==='bosong'||sp==='jureong'?v:y;
  return mask[Math.round(659*clamp(b))*720+Math.round(719*clamp(a))];
 }
 if(back)return Math.min(E.parts[sp].length-1,Math.floor((1-clamp(u))*E.parts[sp].length));
 switch(sp){
 case 'bonbon':return name==='ellisiiLeaf'?2:+(name==='ellisiiFrondRight');
 case 'neolbi':return name==='neolbiRear'?0:1;
 case 'duri':return name==='willinckiiCurl'?0:x<.35?0:x<.68?1:2;
 case 'superbum':return name.endsWith('left')?1:name.endsWith('right')?2:0;
 case 'dico':return y>.52+.12*Math.abs(x-.5)?2:+(x>.48);
 case 'madi':return name==='madiLeaf'?1:name==='madiCore'?0:name==='madiBackSeat'?+(y>.39):+(y>.285+.51*Math.abs(x-.5));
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
function bake(src,name,role,paint,tile){
 const {species:sp,skin,eye,tones,tip,spots}=paint;
 const half=name==='rigLeaves'||name==='rigBody'||name==='rigFace';
 const reduced=name.startsWith('neolbi')&&name!=='neolbiLegs'||name.startsWith('ellisii')&&name!=='ellisiiBody';
 const w=tile?335:half?627:reduced?Math.ceil(src.width/2):src.width,h=tile?225:half?627:reduced?Math.ceil(src.height/2):src.height,im=canvas(w,h),c=im.getContext('2d');
 if(tile)c.drawImage(src,...tile,0,0,w,h);else c.drawImage(src,0,0,w,h);
 if(role==='ink'){c.globalCompositeOperation='source-in';c.fillStyle=paint.ink;c.fillRect(0,0,w,h);return im;}
 const frame=c.getImageData(0,0,w,h),d=frame.data;
 const atlas=role==='atlas',back=role==='back',core=role==='core',mixed=role==='mixed'||back;
 const wet=name==='superbum_wet_crown',crown=name.endsWith('_crown');
 const feather=sp==='dico',index=back?(name==='shelfBacks'?rear.indexOf(sp):sp==='maria'?2:paint.young?1:0):0;
 const x0=back?index%4*160:0,y0=back?Math.floor(index/4)*160:0;
 const endX=back?x0+160:w,endY=back?y0+160:h;
 const leafOnly=role==='leaf';
 const main=tip&&(tips[name]||crown&&[.35,.08]||back&&[.55,.16]);
 let left=w,right=0,top=h,bottom=0;
 // Bounds include transparent atlas padding only where two pieces share
 // an anchor (Ellisii's separating fronds).
 const rect=sp==='bosong'?[770,29,342,617]:[626,169,615,367];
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
 const mask=paint.blades&&boundary(name);
 const light=leafCenter[sp],shade=skinCenter[sp];
 const pigment=paint.edition&&(leafOnly||mixed||core||atlas)?field(paint.sheet,paint.edition):null;
 const fallback=paint.edition&&!pigment?rgb(E.catalog[paint.edition][1]):null;
 const white=paint.edition==='yeobaek',edge=Math.max(1,Math.round(Math.min(w,h)*.005));
 const seal=white&&sealTargets.has(name)?new Uint8Array(w*h):null;
 // Quantile of painted area, per physical blade. A thin stalk must not
 // consume the whole slider. Measure on a 2px grid at bake time only.
 function distance(slot,x,y,u,v){
  const a=paint.phase+slot*1.7;
  return reach(name,slot,u,v,x/w,y/h)-.062*Math.sin(12*u+5*v+a)-.026*Math.sin(46*v-23*u+a)-.014*Math.sin((x+y*3)*.42);
 }
 const limits=paint.blades?.map(n=>n*.01);
 if(limits?.some(v=>v>0&&v<1)&&(leafOnly||mixed||core||atlas)){
  const hist=limits.map(()=>new Uint32Array(640)),totals=limits.map(()=>0);
  for(let y=y0;y<endY;y+=2)for(let x=x0;x<endX;x+=2){
   const i=4*(y*w+x);
   if(d[i+3]<100||core&&y>=285||wet&&d[i+1]-d[i+2]<47&&y>107||
      atlas&&(x<left||x>=right||y<top||y>=bottom))continue;
   if(mixed&&d[i+1]-d[i+2]<35&&!(feather&&!back&&y<(paint.young?193:286)||name==='maria'&&y<263))continue;
   const u=(x-left)*invW,v=(y-top)*invH,slot=blade(sp,name,x/w,y/h,u,v,back,mask);
   if(!limits[slot]||limits[slot]===1)continue;
   hist[slot][Math.round(clamp((distance(slot,x,y,u,v)+.125)*.8)*639)]++;totals[slot]++;
  }
  for(let i=0;i<limits.length;i++)if(totals[i]){
   let n=0,j=0;
   while(j<639&&(n+=hist[i][j])<totals[i]*limits[i])j++;
   limits[i]=j/639*1.25-.125;
  }
 }
 const rim=(x,y,i)=>x<edge||y<edge||x>=w-edge||y>=h-edge||
  Math.min(d[i+3-4*edge],d[i+3+4*edge],d[i+3-4*w*edge],d[i+3+4*w*edge])<100;
 for(let y=y0;y<endY;y++)for(let x=x0;x<endX;x++){
  const i=(y*w+x)*4;
  if(!d[i+3])continue;
  const r=d[i],g=d[i+1],b=d[i+2];
  // The wet crown contains real water and its reflected sky.
  if(wet&&g-b<47&&y>107)continue;
  let leaf=leafOnly?1:0;
  if(atlas)leaf=+(x>=left&&x<right&&y>=top&&y<bottom);
  if(core)leaf=+(y<285);
  if(mixed){
   leaf=smooth((g-b-26)/18);
   if(feather&&!back&&y<(paint.young?193:286))leaf=1;
   if(name==='maria'&&y<263)leaf=1;
   if(back&&sp==='bosong'&&g>r)leaf=1;
  }

  if(!leaf&&!skin)continue;
  if(!leaf&&eye&&(role==='face'||name==='maria')&&g>152){
   const m=smooth((g-152)/66);
   for(let k=0;k<3;k++)d[i+k]=mix(skin[k],eye[k],m);
   continue;
  }
  const l=.31*r+.50*g+.19*b;
  const bright=l-light,t=bright<0?Math.max(-.24,1+bright/49):Math.min(1.14,bright/35);
  const u=(x-left)*invW,v=(y-top)*invH;
  let strength=0;
  if(leaf&&paint.blades){
   const slot=blade(sp,name,x/w,y/h,u,v,back,mask),amount=paint.blades[slot];
   if(amount===100)strength=1;
   else if(amount)strength=smooth(.5+(limits[slot]-distance(slot,x,y,u,v))/.045);
  }
  if(seal&&leaf>.95&&strength>.95&&d[i+3]>240)seal[i/4]=1;
  const tex=leaf&&pigment?4*(Math.round(clamp(v*.94+paint.offset)*383)*384+Math.round(clamp(u*.94+.06-paint.offset)*383)):0;
  const line=white&&strength>.6&&rim(x,y,i);
  const blot=spots&&leaf?spots[Math.floor(clamp(v)*159)*160+Math.floor(clamp(u)*159)]/255:0;
  const flush=main&&leaf?smooth(1-((u-main[0])/.193)**2-((v-main[1])/.195)**2):0;
  for(let k=0;k<3;k++){
   const old=d[i+k];
   let dye=old;
   if(leaf){
    if(tones)dye=bright<0?mix(tones[0][k],tones[1][k],t):mix(tones[1][k],tones[2][k],t);



    if(flush)dye=mix(dye,tip[k]+.48*bright,flush*.96);
    if(strength&&pigment)dye=mix(dye,pigment[tex+k]+(l-(sp==='ridley'?187:light))*(white?.54:.79),strength);
    else if(strength&&fallback)dye=mix(dye,fallback[k]+bright*.7,strength);
    if(strength&&blot)dye=mix(dye,[255,248,218][k]+.36*bright,blot*strength);
   }
   const body=skin?skin[k]+(old-shade-[16,0,-17][k])*1.08:old;
   const value=body+(dye-body)*leaf;
   d[i+k]=line?mix(value,[50,43,37][k],.86):value;
  }
 }
 c.putImageData(frame,0,0);
 if(seal)stamp(c,seal,w,h,left,top,right,bottom);
 if(name==='maria')im.coatSource=src;
 return im;
}
// Assets belong to the scene. A bounded set of views shares identical coats,
// with independent speckles per friend. No family state or game RNG is touched.
const views=new WeakMap();
function forPet(assets,p){
 if(!H||!p||H.plain(p)||!layers[p.species]||!H.valid(p.coat)){
  if(p)views.get(assets)?.delete(p.id);
  return assets;
 }
 const edition=E.validKey(p.birthEdition)?p.birthEdition:null;
 const sp=p.species,coat=p.coat,color=coat.leaf[0],body=coat.body,tip=coat.tip,young=sp==='dico'&&p.visualStage<2;
 const seed=p.patternSeed??p.id,individual=coat.vari==='speckle'?seed:null;
 const blades=edition||individual?p.blades??E.expression(sp,seed):null;
 const key=[sp,edition,body,color,tip,young,individual,blades,blades?seed:''].join('|');
 let cache=views.get(assets);
 if(!cache){cache=new Map();views.set(assets,cache);}
 // One current look per friend. IDs stay stable across simulation snapshots.
 const previous=cache.get(p.id);
 if(previous?.key===key)return previous.view;
 cache.delete(p.id);
 if(cache.size>=52)cache.delete(cache.keys().next().value);
 for(const shared of cache.values())if(shared.key===key){
  cache.set(p.id,shared);return shared.view;
 }
 const ink=brows[body],tone=ramp[color];
 const paint={species:sp,young,ink,edition,sheet:assets.editionLeaves,
  blades,offset:.06*H.roll(seed,'wash'),phase:H.roll(seed,'pattern')*6.28,skin:body!=='mid'?rgb(H.BODY_CHIP[body]):null,eye:ink&&rgb(ink),
  tones:color===H.native(sp)?null:[rgb(tone[0]),rgb(H.LEAF_CHIP[color]),rgb(tone[1])],
  tip:tip&&rgb(H.TIP_CHIP[tip]),spots:individual&&pattern(individual)};
 const view=Object.create(assets),changeLeaf=edition||paint.tones||tip||individual;
 view.coatInk=ink;
 const entries={...layers[sp]};
 if(sp!=='duri'&&sp!=='madi')entries[sp==='maria'||sp==='dico'?'shelfDicoMariaBacks':'shelfBacks']='back';
 for(const [name,role] of Object.entries(entries)){
  if(role==='skin'&&!paint.skin||role==='face'&&!paint.skin||role==='leaf'&&!changeLeaf||role==='ink'&&!ink)continue;
  // Lazy so wet/dry sets, uncommon poses and rear views cost nothing until seen.
  let source,painted;
  Object.defineProperty(view,name,{get(){
   const im=assets[name];if(!im)return im;
   if(source!==im){
    if(role==='skin'||role==='face'||role==='ink'){
     let colors=solids.get(im);
     if(!colors){colors=new Map();solids.set(im,colors);}
     const shade=role==='ink'?ink:body;
     if(!colors.has(shade))colors.set(shade,bake(im,name,role,paint));
     painted=colors.get(shade);
    }else painted=bake(im,name,role,paint);
    source=im;
   }
   return painted;
  }});
 }
 if(sp==='neolbi'&&changeLeaf){
  const sheets=new WeakMap();
  view.coatCanopy=(src,i,r)=>{
   let a=sheets.get(src);if(!a){a=[];sheets.set(src,a);}
   return a[i]??=bake(src,'hood','leaf',paint,r);
  };
 }
 cache.set(p.id,{key,view});return view;
}
return Object.freeze({forPet});
});
