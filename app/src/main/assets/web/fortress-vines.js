(function(root){
'use strict';
const trails={
 'fortress-wall':[[[.20,.90],[.18,.72],[.22,.53],[.17,.43],[.11,.41]],[[.19,.67],[.28,.62],[.36,.49],[.45,.42]],[[.23,.71],[.33,.74],[.40,.66]]],
 'fortress-steps':[[[.83,.87],[.87,.71],[.82,.59],[.87,.47],[.91,.38]],[[.85,.72],[.91,.66],[.94,.55]],[[.83,.83],[.73,.87],[.67,.85]]],
 'wind-meadow-ruin':[[[.24,.92],[.25,.80],[.22,.71],[.26,.60],[.25,.49],[.31,.41],[.36,.31]],[[.25,.75],[.19,.67],[.18,.57],[.21,.52]],[[.27,.55],[.32,.54],[.35,.48]]]
};
const palettes={
 spring:{stem:'#77805b',leaf:['#95a479','#b5b587','#a6ab7a','#85946d'],size:.73},
 summer:{stem:'#626d4b',leaf:['#617753','#788962','#929b6e','#a1a47b'],size:1.12},
 autumn:{stem:'#83674d',leaf:['#a86b51','#bd865f','#c59b6b','#965d4a','#a7875a'],size:1.02},
 winter:{stem:'#786b53',leaf:[],size:0}
};
// From the left/top of each stone sprite. Keep the doorway, arch and treads open.
const bases={
 'fortress-wall':[[.00,.85,.88],[.10,.96,.77],[.24,.99,.56],[.48,.88,.76],[.88,.64,.61],[.98,.66,.85]],
 'fortress-steps':[[.02,.89,.64],[.13,.99,.49],[.74,.93,.85],[.86,.86,.64],[.96,.73,.82]],
 'wind-meadow-ruin':[[.015,.98,.85],[.14,1.01,1.02],[.31,1.025,.54],[.77,1.015,.55],[.91,1.005,.94],[1.00,.92,.67]]
};
const scrub={
 spring:{wash:'#b5ad90',leaves:['#949676','#aba889','#9e9f80'],stems:'#b0a485',growth:.81},
 summer:{wash:'#a7a284',leaves:['#898f71','#9e9e7c','#a9a685'],stems:'#a39d83',growth:1},
 autumn:{wash:'#b5a68b',leaves:['#989276','#aaa181','#b4a48a'],stems:'#b1a185',growth:.91},
 winter:{wash:'#b9ac96',leaves:['#afa28d','#b5aa93','#c5b89e'],stems:'#b5a58a',growth:.66}
};
const tufts={
 'fortress-wall':[[.01,.94,.24],[.96,.70,.19]],
 'fortress-steps':[[.97,.81,.21],[.83,.94,.18]],
 'wind-meadow-ruin':[[.14,1.01,.22],[.94,1.00,.18]]
};
// Exposed stone faces in native sprite pixels (both originals are 492 px wide).
// The first value varies how long each patch remains as snow melts.
const snowFaces={
 'fortress-wall':[
  [.16,[[72,105],[88,95],[108,94],[125,99],[129,105],[118,112],[100,117],[80,113]]],
  [.45,[[120,117],[135,111],[155,110],[170,115],[175,121],[160,127],[144,129],[127,124]]],
  [.27,[[175,128],[192,118],[211,115],[230,118],[236,125],[228,134],[206,139],[185,136]]],
  [.56,[[218,109],[234,101],[250,98],[267,103],[271,108],[260,116],[243,120],[229,116]]],
  [.24,[[259,86],[276,77],[296,73],[309,77],[311,83],[302,89],[306,94],[282,100],[269,97]]],
  [.42,[[299,66],[315,57],[335,51],[346,54],[351,61],[341,69],[319,75],[305,72]]],
  [.19,[[340,48],[355,36],[376,28],[395,28],[407,33],[401,41],[382,49],[361,54],[349,52]]],
  [.32,[[399,24],[416,13],[435,9],[452,12],[460,18],[450,23],[436,29],[425,34],[410,30]]],
  [.62,[[135,217],[153,202],[176,197],[192,193],[210,199],[215,204],[204,215],[182,224],[161,227]]]],
 'fortress-steps':[
  [.21,[[254,32],[270,22],[289,17],[310,14],[320,19],[316,25],[301,31],[286,34],[275,41],[262,41]]],
  [.39,[[317,43],[338,29],[361,21],[383,19],[394,22],[385,29],[369,36],[359,47],[336,51]]],
  [.18,[[375,51],[394,40],[414,27],[436,20],[455,22],[461,28],[446,36],[429,39],[420,49],[403,55],[386,56]]],
  [.29,[[147,96],[168,86],[189,82],[207,82],[220,86],[209,94],[190,99],[177,106],[159,105]]],
  [.38,[[206,107],[226,94],[248,88],[270,86],[292,90],[301,95],[289,103],[271,109],[252,117],[232,117],[218,114]]],
  [.53,[[326,78],[343,65],[364,61],[386,58],[404,63],[408,69],[388,77],[374,88],[351,93],[335,89]]],
  [.22,[[76,163],[94,150],[115,142],[135,141],[151,146],[147,151],[130,158],[120,166],[99,170],[84,170]]],
  [.37,[[150,166],[167,153],[193,147],[211,147],[226,151],[224,158],[204,166],[195,175],[169,181],[151,178]]],
  [.44,[[239,186],[260,174],[285,169],[305,171],[315,177],[308,184],[286,190],[273,198],[250,198]]],
  [.48,[[33,231],[49,220],[68,215],[85,217],[99,222],[90,229],[76,236],[54,240],[40,237]]],
  [.58,[[131,242],[151,230],[177,225],[196,227],[212,234],[200,242],[180,251],[157,251],[142,247]]]]
};
const cache=new Map(),snowCache=new WeakMap(),WIDTH=240,HEIGHT=160;
const fringeCache=new Map();
function rng(key){
 let value=key;
 return ()=>{value=(Math.imul(value,1664525)+1013904223)>>>0;return value/4294967296;};
}
const seedOf=id=>[...id].reduce((seed,ch)=>Math.imul(seed^ch.charCodeAt(0),16777619),302319);
function leaf(c,x,y,angle,size,color){
 c.save();c.translate(x,y);c.rotate(angle);c.scale(size,size);
 c.beginPath();c.moveTo(0,0);c.bezierCurveTo(1,-3,2,-4,5,-4);c.bezierCurveTo(7,-4,8,-2,11,0);
 c.bezierCurveTo(8,2,7,4,5,4);c.bezierCurveTo(2,4,1,3,0,0);
 c.fillStyle=color;c.fill();
 c.globalAlpha*=.32;c.strokeStyle='#e5d8a3';c.lineWidth=.55;c.beginPath();c.moveTo(.9,0);c.lineTo(8.6,0);c.stroke();c.restore();
}
function overlay(id,season,stage){
 const key=id+':'+season+':'+stage;
 if(cache.has(key))return cache.get(key);
 const canvas=document.createElement('canvas');canvas.width=WIDTH;canvas.height=HEIGHT;
 const c=canvas.getContext('2d'),pal=palettes[season]??palettes.summer;
 const random=rng(seedOf(id));
 for(const [i,trail] of trails[id].entries()){
  const visible=trail.slice(0,Math.max(2,trail.length-(2-stage)));
  c.lineCap='round';c.lineJoin='round';c.strokeStyle=pal.stem;c.lineWidth=i===0?1.75:1.15;
  c.globalAlpha=season==='winter'?.62:.84;
  c.beginPath();
  for(const [index,[u,v]] of visible.entries()){
   if(index===0)c.moveTo(u*WIDTH,v*HEIGHT);
   else {const [x,y]=visible[index-1];c.quadraticCurveTo((2*x+u)*WIDTH/3,(y+2*v)*HEIGHT/3,u*WIDTH,v*HEIGHT);}
  }
  c.stroke();
  for(let j=1;j<visible.length;j++){
   const [u,v]=visible[j-1],[a,b]=visible[j];
   const reach=Math.hypot((a-u)*WIDTH,(b-v)*HEIGHT);
   const count=Math.max(1,Math.floor(reach/(season==='spring'?8:5)));
   for(let k=0;k<count;k++){
    const t=(k+.15)/count,x=(u+(a-u)*t)*WIDTH,y=(v+(b-v)*t)*HEIGHT;
    const angle=Math.atan2((b-v)*HEIGHT,(a-u)*WIDTH)+(k%2?-1:1)*(.6+random()*.8);
    if(season==='winter'){
     if(k%3!==0)continue;
     c.lineWidth=.6;c.beginPath();c.moveTo(x,y);c.lineTo(x+Math.cos(angle)*5,y+Math.sin(angle)*5);c.stroke();
    }else {
     c.globalAlpha=.83+random()*.16;
     leaf(c,x+(random()-.5)*4,y+(random()-.5)*3,angle,(.78+random()*.67)*pal.size,pal.leaf[Math.floor(random()*pal.leaf.length)]);
    }
   }
  }
 }
 cache.set(key,canvas);return canvas;
}
function draw(c,id,season,stage,rect){
 if(!trails[id])return;
 c.drawImage(overlay(id,season,stage),...rect);
}
function drawFringe(c,id,season,rect,top=false){
 if(!bases[id])return;
 const key=id+':'+season+':'+(top?'blades':'ground');
 let tile=fringeCache.get(key);
 if(!tile){
  tile=document.createElement('canvas');tile.width=300;tile.height=192;
  const ink=tile.getContext('2d'),palette=scrub[season]??scrub.summer,random=rng(seedOf(id)^0x174cdf9);
  for(const [u,v,size] of bases[id]){
   const x=26+u*246,y=12+v*155;
   if(!top){
    const radius=16*size,fade=ink.createRadialGradient(x,y,0,x,y,radius);
    fade.addColorStop(0,palette.wash);fade.addColorStop(1,'#0000');
    ink.save();ink.translate(x,y);ink.scale(1,.42);ink.translate(-x,-y);
    ink.globalAlpha=.48;ink.fillStyle=fade;ink.fillRect(x-radius,y-radius,radius*2,radius*2);ink.restore();
    continue;
   }
   for(let blade=0;blade<14;blade++){
    const stalk=blade%5===0,spread=(random()-.5)*24*size;
    const root=x+spread*.4,foot=y+(random()-.5)*7*size;
    const rise=(stalk?15+random()*21:5+random()*15)*palette.growth*size;
    const tipX=root+spread*(.53+random()*.57),tipY=foot-rise;
    const bendX=root+(tipX-root)*.26,bendY=foot-rise*.68;
    ink.globalAlpha=(stalk?.57:.67)+random()*.20;
    ink.fillStyle=stalk?palette.stems:palette.leaves[blade%palette.leaves.length];
    ink.beginPath();ink.moveTo(root-1,foot);
    ink.quadraticCurveTo(bendX-1.2,bendY,tipX,tipY);
    ink.quadraticCurveTo(bendX+1.5,bendY+2,root+1,foot);ink.fill();
    if(stalk&&season==='autumn'){
     ink.beginPath();ink.ellipse(tipX,tipY-.9,1,2.5,.32,0,Math.PI*2);ink.fill();
    }
   }
  }
  fringeCache.set(key,tile);
 }
 const [x,y,w,h]=rect;
 c.drawImage(tile,x-w*26/246,y-h*12/155,w*300/246,h*192/155);
}
function drawTufts(c,id,[x,y,w,h],art){
 if(!tufts[id])return;
 c.save();c.globalAlpha*=.67;
 for(const [u,v,ratio] of tufts[id]){
  const width=w*ratio,height=width*art.height/art.width;
  c.drawImage(art,x+u*w-width/2,y+v*h-height*.84,width,height);
 }
 c.restore();
}
const unit=n=>Math.min(1,Math.max(0,n));
const snowEase=n=>{const t=unit(n);return t*t*(3-2*t);};
function snowShape(c,points){
 const last=points.at(-1);
 c.beginPath();c.moveTo((last[0]+points[0][0])/2,(last[1]+points[0][1])/2);
 for(let i=0;i<points.length;i++){
  const [x,y]=points[i],[a,b]=points[(i+1)%points.length];
  c.quadraticCurveTo(x,y,(x+a)/2,(y+b)/2);
 }
 c.closePath();
}
function paintSnowFace(ink,points,depth,random){
 const x0=Math.min(...points.map(p=>p[0])),x1=Math.max(...points.map(p=>p[0]));
 const y0=Math.min(...points.map(p=>p[1])),y1=Math.max(...points.map(p=>p[1]));
 const cx=(x0+x1)/2,cy=y0+(y1-y0)*.43;
 const width=.40+.60*depth,height=.44+.56*depth;
 const patch=points.map(([x,y])=>[cx+(x-cx)*width,cy+(y-cy)*height]);
 const top=cy+(y0-cy)*height,bottom=cy+(y1-cy)*height;
 ink.save();ink.globalAlpha=.64+.31*depth;
 snowShape(ink,patch);
 const tint=ink.createLinearGradient(0,top,0,bottom);
 tint.addColorStop(0,'#f1f3ef');tint.addColorStop(.54,'#f7f7ef');
 tint.addColorStop(.87,'#e3e9e4');tint.addColorStop(1,'#cbd5cf');
 ink.fillStyle=tint;ink.fill();ink.clip();
 for(let i=0;i<17;i++){
  const x=cx+(x0+(x1-x0)*random()-cx)*width,y=top+(bottom-top)*random();
  const radius=.55+random()*1.7;
  ink.globalAlpha=.08+random()*.12;ink.fillStyle=i%3===0?'#b5c5c1':'#fffff7';
  ink.beginPath();ink.ellipse(x,y,radius,radius*.64,-.22,0,Math.PI*2);ink.fill();
 }
 ink.restore();
}
function drawSnow(c,id,amount,rect,stone){
 const faces=snowFaces[id],level=Math.ceil(unit(amount)*12);
 if(!faces||!level||amount<=.025||!stone)return;
 let frames=snowCache.get(stone);
 if(!frames){frames=new Map();snowCache.set(stone,frames);}
 const key=id+':'+level;
 let tile=frames.get(key);
 if(!tile){
  const nativeHeight=id==='fortress-wall'?256:309;
  tile=document.createElement('canvas');tile.width=246;tile.height=Math.ceil(nativeHeight/2);
  const ink=tile.getContext('2d');ink.scale(tile.width/492,tile.height/nativeHeight);
  for(const [index,[minimum,points]] of faces.entries()){
   if(level/12<=minimum)continue;
   const depth=snowEase((level/12-minimum)/(1-minimum));
   paintSnowFace(ink,points,depth,rng(seedOf(id)+index*193));
  }
  // Keep snow on the art and let a little of the stone's grain show through.
  ink.globalCompositeOperation='destination-in';ink.drawImage(stone,0,0,492,nativeHeight);
  ink.globalCompositeOperation='source-atop';ink.globalAlpha=.10;ink.drawImage(stone,0,0,492,nativeHeight);
  frames.set(key,tile);
 }
 c.save();c.globalAlpha*=snowEase(amount/.34);c.drawImage(tile,...rect);c.restore();
}
root.ForestFortressVines={draw,drawFringe,drawTufts,drawSnow};
})(globalThis);
