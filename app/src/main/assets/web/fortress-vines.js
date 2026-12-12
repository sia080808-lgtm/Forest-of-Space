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
// Normalized ledges follow the exposed tops in the artwork, including each stair tread.
const snowLedges={
 'fortress-wall':[
  [7,[[.088,.354],[.159,.341],[.254,.415]]],
  [7,[[.399,.345],[.499,.275],[.591,.208]]],
  [8,[[.642,.16],[.723,.094],[.808,.073],[.904,.068]]]],
 'fortress-steps':[
  [9,[[.531,.14],[.615,.077],[.713,.084],[.802,.122]]],
  [7,[[.375,.375],[.46,.322],[.574,.306],[.676,.259]]],
  [7,[[.164,.65],[.255,.624],[.335,.584],[.442,.569]]]]
};
const cache=new Map(),snowCache=new Map(),WIDTH=240,HEIGHT=160;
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
function drawSnow(c,id,amount,rect){
 const ledges=snowLedges[id];
 if(!ledges||amount<=.025)return;
 let tile=snowCache.get(id);
 if(!tile){
  tile=document.createElement('canvas');tile.width=WIDTH;tile.height=HEIGHT;
  const ink=tile.getContext('2d');ink.lineCap='round';ink.lineJoin='round';
  for(const [width,path] of ledges){
   for(const [color,scale,shift] of [['#c1cbca',1.08,2.1],['#f3f5ec',1,0],['#fcfcf4',.57,-.8]]){
    ink.beginPath();ink.lineWidth=width*scale;ink.strokeStyle=color;
    for(const [i,[x,y]] of path.entries()){
     if(!i)ink.moveTo(x*WIDTH,y*HEIGHT+shift);
     else ink.lineTo(x*WIDTH,y*HEIGHT+shift);
    }
    ink.stroke();
   }
  }
  snowCache.set(id,tile);
 }
 c.save();c.globalAlpha*=Math.min(.94,amount*1.2);c.drawImage(tile,...rect);c.restore();
}
root.ForestFortressVines={draw,drawFringe,drawTufts,drawSnow};
})(globalThis);
