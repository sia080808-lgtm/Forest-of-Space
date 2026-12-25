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
 willinckiiCurl:[[[277,229,265,251,282,297],[275,228,305,243,319,269]]],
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
   stroke(x,y,a,b,u,v,(index?1.95:2.65)*(1-.54*i/points.length),.96);x=u;y=v;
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
   stroke(x,y,x+ax*.25+bx*.81,y+ay*.25+by*.81,x+ax+bx,y+ay+by,1.1,.84);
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
// Transparent washes from shadow to paper. The original illustration supplies
// the folds, and the same granulation is used for every edition.
const washes={
 geum:['10181e','22292a','4a5148','edc370'],
 blossom:['a64559','e6818b','fff2d8','fff2dc'],
 ripple:['215959','58ac99','d2edcd','e6ffed'],
 maple:['913f2c','d87d3b','ffd48b','f9d68c'],
 frost:['526d83','8bb4c6','f2f6e9','fcfff7'],
 ruby:['671f40','b9435a','ffc4a0','ffc297'],
 galaxy:['151f35','353e6c','b49bd1','ffe7af'],
 aurora:['465e87','78c7b8','f1bbc9','fff8da'],
 bi:['253338','71807a','fdf4db','faf4dc']
};
for(const k of Object.keys(washes))washes[k]=washes[k].map(rgb);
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
 const style=paint.edition,wash=washes[style];
 const pigment=!wash&&paint.edition&&(leafOnly||mixed||core||atlas)?field(paint.sheet,paint.edition):null;
 const fallback=!wash&&paint.edition&&!pigment?rgb(E.catalog[paint.edition][1]):null;
 const white=paint.edition==='yeobaek',edge=Math.max(1,Math.round(Math.min(w,h)*.005));
 // The rain/sun canopy grows to the right over 21 poses. Unstretch
 // that tile into the closed front guide to keep veins on the same blade.
 const hood=name==='hood',open=hood?(tile[1]/450*7+tile[0]/670)/20:0;
 const guides=paint.blades&&(leafOnly||mixed||core||atlas)?
  paint.blades.map((v,i)=>v&&(wash||v<100)&&anatomyFor(hood?'neolbiFront':name,i)):null;
 const ice=style==='frost'&&guides?
  margin(d,w,h,atlas?left:x0,atlas?top:y0,atlas?right:endX,atlas?bottom:endY):null;
 const span=Math.min(right-left,bottom-top);
 const seal=white&&sealTargets.has(name)?new Uint8Array(w*h):null;
 // Quantile of painted area, per physical blade. A thin stalk must not
 // consume the whole slider. Measure on a 2px grid at bake time only.
 // Different growth along each midrib. The histogram and final pass
 // share a field, keeping the requested area for each pattern.
 let along,across,vein,cloud,fibre,grit,accent;
 function distance(slot,x,y,u,v,detail=false){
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
  accent=0;
  if(detail&&(style==='blossom'||style==='geum'||style==='galaxy'||style==='ruby')){
   const px=tx/19+a,py=ty/17+a*.33,i=px|0,j=py|0;
   const h=grain(i,j);
   if(h>(style==='galaxy'?.84:.52)){
    const dx=px-i-.22-.56*grain(j,i+37),dy=py-j-.22-.56*grain(i+21,j);
    const m=dx*dx+dy*dy;
    if(style==='blossom'){
     const rot=(h-.75)*4,u=dx+dy*rot,v=dy-dx*rot;
     accent=.94*smooth(1-(u*u*50+v*v*13)/(1+rot*rot));
    }else if(style==='galaxy'){
     accent=(.35+4*(h-.84))*(.34*smooth(1-m*15)+smooth(1-m*220)+.89*smooth(1-10*Math.sqrt(Math.abs(dx*dy))-m*12));
    }else accent=smooth(1-m*(h>.87?65:205));
   }
  }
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
   if(mixed&&d[i+1]-d[i+2]<35&&!(feather&&!back&&y<(paint.young?193:286)||name==='maria'&&y<263))continue;
   const u=(x-left)*invW,v=(y-top)*invH,slot=blade(sp,name,x/w,y/h,u,v,back,mask);
   if(!limits[slot]||limits[slot]===1)continue;
   hist[slot][Math.round(clamp((distance(slot,x,y,u,v)+.55)/2.1)*639)]++;totals[slot]++;
  }
  for(let i=0;i<limits.length;i++)if(totals[i]){
   let n=0,j=0;
   while(j<639&&(n+=hist[i][j])<totals[i]*limits[i])j++;
   limits[i]=j/639*2.1-.55;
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
  let strength=0,pool=0;
  if(leaf&&guides){
   const slot=blade(sp,name,x/w,y/h,u,v,back,mask),amount=paint.blades[slot];
   if(amount===100&&!wash)strength=1;
   else if(amount){
    const delta=limits[slot]-distance(slot,x,y,u,v,true);
    strength=amount===100?1:.74*smooth(.5+delta/.105)+.26*smooth(.5+delta/.32);
    if(amount!==100)pool=4*strength*(1-strength);
   }
  }
  let lum=0,glint=0,veil=0;
  if(wash&&strength){
   const t=clamp(along),s=Math.abs(across),a=paint.phase;
   const grainy=grain(x,y)-.5;
   const mottling=.26*cloud+.13*fibre+.15*grit+.047*grainy;
   const dust=grain(x>>1,y>>1);
   const bend=Math.sin(t*5+across*2+a*.45);
   lum=.38+.30*t+.1*bend+mottling;
   glint=.28*vein;
   switch(style){
    case 'geum':
     lum=.35+.23*t+.12*bend+mottling*.89;
     glint=Math.max(vein*(1+.12*grit),accent,dust>.96&&cloud>.06?.63+grit*.6:0);
     break;
    case 'blossom':
     lum=.79-.44*t+.16*bend+1.17*mottling;
     veil=Math.max(accent,smooth((cloud+.35*grit+.23*fibre-.17)/.27)*.74);
     break;
    case 'ripple':
     lum=.26+.40*t+.18*bend+mottling*.67;
     glint=.55*vein+.42*smooth((Math.cos(14*across+5*t+cloud*.55)-.80)/.20)*(.63+cloud);
     break;
    case 'galaxy':{
     const nebula=smooth(1-Math.abs(across*1.08+.28*bend+.29*cloud));
     lum=.16+.49*nebula+.08*t+mottling;
     glint=Math.max(.10*vein,accent*(.69+.39*nebula),dust>.989&&nebula>.18?.7+grit*.47:grainy>.455?.32:0);
     break;
    }
    case 'frost':{
     const frost=smooth(1-ice[y*w+x]/Math.max(3,span*.175)+cloud*.53);
     lum=.25+.26*t+.14*s+.41*frost+mottling*.75;
     glint=Math.max(.66*vein,dust>.96&&cloud>0?.66:0);
     break;
    }
    case 'maple':lum=.75-.48*t+.15*bend+mottling;glint=.52*vein;break;
    case 'ruby':lum=.61-.31*t+.2*bend+mottling;glint=Math.max(.59*vein,accent,dust>.977&&cloud>.05?.74:0);break;
    case 'aurora':lum=.53+.40*Math.sin(4*t+across*2.3+a)+mottling*.52;break;
    case 'bi':
     lum=.1+.95*t+.15*bend+1.3*mottling;
     if(dust>.966&&cloud>.06)lum*=.09;
     break;
   }
   lum=clamp(lum);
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
    if(strength&&wash){
     const base=lum<.5?mix(wash[0][k],wash[1][k],lum*2):mix(wash[1][k],wash[2][k],lum*2-1);
     const fold=l-(sp==='ridley'?187:light);
     const paper=mix(base,wash[2][k],veil)+fold*(style==='geum'?.42:.84);
     const color=mix(paper,wash[3][k]+grit*24,clamp(glint));
     dye=mix(dye,color,strength);
     if(pool)dye=mix(dye,wash[2][k]+fold*.4,pool*(style==='geum'?.14:.28));
    }
    else if(strength&&pigment)dye=mix(dye,pigment[tex+k]+(l-(sp==='ridley'?187:light))*(white?.54:.79),strength);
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
