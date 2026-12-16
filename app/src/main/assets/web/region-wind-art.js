(function(root,factory){
 const art=factory(()=>typeof module==='object'?require('./world-effects.js').canvas:root.ForestEffects.canvas);
 if(typeof module==='object')module.exports=art;else root.ForestRegionWindArt=art;
})(globalThis,function(canvasFactory){
'use strict';

const approved={
 petal:['prop_cherry-1','prop_cherry-2'],
 'moss-autumn':['prop_maple-1','prop_ginkgo-1','prop_maple-2','prop_ginkgo-2']
};
// Paper highlight, pigment body, shaded edge and the midrib for the smaller drawn sprites.
const pigments={
 'moss-green':['#bdc18b','#8f9b5b','#607145','#d1ca92'],
 'moss-dry':['#c2a46f','#a58755','#796140','#cbb47a'],
 'bamboo-green':['#a8ad72','#829552','#53683c','#b8b980'],
 'bamboo-ochre':['#bcb17a','#ae9a5d','#806f46','#c6b784'],
 'bamboo-dry':['#bba273','#9b8052','#70593e','#bba374'],
 'grass-green':['#b0b582','#829469','#65734b','#c4c996'],
 'grass-dry':['#d0bb8f','#ae945f','#92774a','#d5c293']
};
const tiles=new Map();

function leafPixels(ctx,w,h,shape,[paper,pigment,edge,rib]){
 const color=ctx.createLinearGradient(w*.2,0,w*.75,h);
 color.addColorStop(0,edge);
 color.addColorStop(.26,pigment);
 color.addColorStop(.49,paper);
 color.addColorStop(.67,pigment);
 color.addColorStop(1,edge);
 ctx.fillStyle=color;
 ctx.fill();
 ctx.save();ctx.clip();
 // Grain is baked into the small tile and moves with the leaf as it turns.
 for(let i=0;i<94;i++){
  ctx.globalAlpha=(i%4+1)*.055;
  ctx.fillStyle=i%3===0?paper:edge;
  ctx.fillRect((i*17.13+i*i*.13)%w,(i*13.37+i*i*.47)%h,1+i%3,1+(i&1));
 }
 ctx.globalAlpha=.69;ctx.strokeStyle=rib;ctx.lineWidth=1.2;ctx.lineCap='round';
 ctx.beginPath();
 if(shape==='broad'){
  ctx.moveTo(7,43);ctx.quadraticCurveTo(40,28,78,20);
  ctx.moveTo(25,36);ctx.quadraticCurveTo(32,25,39,18);
  ctx.moveTo(42,29);ctx.quadraticCurveTo(48,39,56,42);
  ctx.moveTo(52,26);ctx.quadraticCurveTo(62,20,64,16);
 }else if(shape==='bamboo'){
  ctx.moveTo(5,22);ctx.quadraticCurveTo(43,16,77,10);
 }else{
  ctx.moveTo(5,36);ctx.bezierCurveTo(23,30,48,15,75,9);
 }
 ctx.stroke();ctx.restore();
}

function leaf(kind){
 const shape=kind.startsWith('moss')?'broad':kind.startsWith('bamboo')?'bamboo':'grass';
 const canvas=canvasFactory()(84,shape==='broad'?60:shape==='bamboo'?29:43),ctx=canvas.getContext('2d');
 ctx.beginPath();
 if(shape==='broad'){
  ctx.moveTo(6,44);
  ctx.bezierCurveTo(13,28,19,18,30,14);
  ctx.bezierCurveTo(40,9,46,12,53,11);
  ctx.bezierCurveTo(62,11,74,15,81,19);
  ctx.bezierCurveTo(74,26,71,37,61,43);
  ctx.bezierCurveTo(44,56,25,55,6,44);
 }else if(shape==='bamboo'){
  // Preserve the bowed spear-end silhouette of the existing bamboo litter art.
  ctx.moveTo(3,21);ctx.bezierCurveTo(20,10,33,3,56,5);
  ctx.quadraticCurveTo(69,6,81,11);
  ctx.bezierCurveTo(62,10,53,21,27,23);ctx.quadraticCurveTo(13,24,3,21);
 }else{
  ctx.moveTo(3,37);ctx.bezierCurveTo(25,30,41,12,63,7);
  ctx.quadraticCurveTo(75,4,81,8);
  ctx.bezierCurveTo(66,9,57,14,47,24);ctx.quadraticCurveTo(29,39,3,37);
 }
 ctx.closePath();
 leafPixels(ctx,canvas.width,canvas.height,shape,pigments[kind]);
 return canvas;
}

function fluff(winter){
 const canvas=canvasFactory()(80,52),ctx=canvas.getContext('2d');
 const stems=winter?'#7d8982':'#8e734e';
 const fibers=winter?'#f0f0e6':'#f5e7c5';
 ctx.save();ctx.translate(48,24);ctx.rotate(-.22);ctx.scale(1,.67);
 const down=ctx.createRadialGradient(0,0,1,0,0,26);
 down.addColorStop(0,winter?'rgba(216,220,202,.84)':'rgba(224,198,151,.86)');
 down.addColorStop(.58,winter?'rgba(171,174,157,.64)':'rgba(174,143,98,.69)');
 down.addColorStop(1,'rgba(167,145,109,0)');
 ctx.fillStyle=down;ctx.beginPath();ctx.arc(0,0,26,0,Math.PI*2);ctx.fill();ctx.restore();
 ctx.lineCap='round';
 ctx.beginPath();ctx.moveTo(7,35);ctx.quadraticCurveTo(32,29,52,22);
 ctx.strokeStyle=stems;ctx.globalAlpha=.64;ctx.lineWidth=2.9;ctx.stroke();
 for(let i=0;i<12;i++){
  const x=53+(i%4)*6+(i%2)*2,y=7+i*3.35;
  const bx=34+(i%4)*2,by=29-(i%4)*.68;
  ctx.beginPath();ctx.moveTo(bx,by);
  ctx.quadraticCurveTo(x-11,y+5,x,y);
  ctx.strokeStyle=stems;ctx.globalAlpha=.38;ctx.lineWidth=3.4;ctx.stroke();
  ctx.strokeStyle=fibers;ctx.globalAlpha=.92;ctx.lineWidth=2.2;ctx.stroke();
  ctx.beginPath();ctx.moveTo(x-8,y+2);ctx.quadraticCurveTo(x-2,y,x+2,y-(i<5?2:-2));
  ctx.globalAlpha=.58;ctx.lineWidth=1.15;ctx.stroke();
 }
 return canvas;
}

function tile(kind){
 if(tiles.has(kind))return tiles.get(kind);
 let art;
 if(Object.hasOwn(pigments,kind))art=leaf(kind);
 else if(kind==='grass-fluff'||kind==='grass-winter-fluff')art=fluff(kind==='grass-winter-fluff');
 if(art)tiles.set(kind,art);
 return art;
}

/** Size is the longer tile edge, angle is in radians, and squash is the local vertical flutter. */
function paint(c,assets,kind,x,y,size,angle=0,squash=1,opacity=1,variant=0){
 if(!(size>0&&opacity>0))return false;
 const sources=Object.hasOwn(approved,kind)?approved[kind]:null;
 const index=sources?((Math.trunc(variant)%sources.length)+sources.length)%sources.length:0;
 const source=sources?(assets?.[sources[index]]??assets?.[sources[0]]):tile(kind);
 const width=source?.width,height=source?.height;
 if(!(width>0&&height>0))return false;
 const scale=size/Math.max(width,height),dw=width*scale,dh=height*scale;
 c.save();c.globalAlpha*=Math.min(1,opacity);
 c.translate(x,y);c.rotate(angle);c.scale(1,Math.max(.08,squash));
 c.drawImage(source,-dw/2,-dh/2,dw,dh);
 c.restore();
 return true;
}

return {paint};
});
