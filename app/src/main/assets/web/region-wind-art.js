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
 'bamboo-dry':['#bba273','#9b8052','#70593e','#bba374']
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
 }else{
  ctx.moveTo(5,22);ctx.quadraticCurveTo(43,16,77,10);
 }
 ctx.stroke();ctx.restore();
}

function leaf(kind){
 const shape=kind.startsWith('moss')?'broad':'bamboo';
 const canvas=canvasFactory()(84,shape==='broad'?60:29),ctx=canvas.getContext('2d');
 ctx.beginPath();
 if(shape==='broad'){
  ctx.moveTo(6,44);
  ctx.bezierCurveTo(13,28,19,18,30,14);
  ctx.bezierCurveTo(40,9,46,12,53,11);
  ctx.bezierCurveTo(62,11,74,15,81,19);
  ctx.bezierCurveTo(74,26,71,37,61,43);
  ctx.bezierCurveTo(44,56,25,55,6,44);
 }else{
  // Preserve the bowed spear-end silhouette of the existing bamboo litter art.
  ctx.moveTo(3,21);ctx.bezierCurveTo(20,10,33,3,56,5);
  ctx.quadraticCurveTo(69,6,81,11);
  ctx.bezierCurveTo(62,10,53,21,27,23);ctx.quadraticCurveTo(13,24,3,21);
 }
 ctx.closePath();
 leafPixels(ctx,canvas.width,canvas.height,shape,pigments[kind]);
 return canvas;
}

// Fresh silvergrass fragments are folded ribbons and loose fibers before the autumn heads ripen.
function freshGrass(fiber){
 const canvas=canvasFactory()(76,56),ctx=canvas.getContext('2d');
 ctx.lineCap='round';
 ctx.lineJoin='round';
 if(!fiber){
  ctx.beginPath();
  ctx.moveTo(5,47);
  ctx.bezierCurveTo(19,47,24,25,29,16);
  ctx.quadraticCurveTo(33,8,42,13);
  ctx.bezierCurveTo(57,24,56,33,70,28);
  ctx.bezierCurveTo(57,42,49,28,39,23);
  ctx.quadraticCurveTo(35,16,32,22);
  ctx.bezierCurveTo(23,39,20,52,5,47);
  const paint=ctx.createLinearGradient(25,9,48,46);
  paint.addColorStop(0,'#d2d6a3');paint.addColorStop(.47,'#8d9e63');paint.addColorStop(1,'#72804f');
  ctx.fillStyle=paint;ctx.fill();
  ctx.strokeStyle='#7e895c';ctx.lineWidth=1.15;ctx.stroke();
 }
 ctx.beginPath();
 ctx.moveTo(fiber?7:15,fiber?39:50);
 ctx.bezierCurveTo(32,52,33,23,47,20);
 ctx.quadraticCurveTo(55,18,69,23);
 ctx.strokeStyle='rgba(103,117,74,.72)';ctx.lineWidth=fiber?3.7:2.4;ctx.stroke();
 ctx.strokeStyle='#cdd4a3';ctx.lineWidth=fiber?2.1:1.1;ctx.stroke();
 return canvas;
}

function fluff(winter){
 const canvas=canvasFactory()(80,68),ctx=canvas.getContext('2d');
 const cream=winter?'#fbfcf3':'#fff9e5',shade=winter?'104,112,104':'125,103,73';
 // The seed tuft needs a readable body on pale paper before its fine fibers are painted.
 ctx.save();ctx.translate(48,31);ctx.rotate(-.30);ctx.scale(1,.86);
 const down=ctx.createRadialGradient(-5,-5,3,0,0,27);
 down.addColorStop(0,cream);
 down.addColorStop(.56,winter?'#f0f2e5':'#f6eed8');
 down.addColorStop(.79,winter?'rgba(170,177,166,.68)':'rgba(185,164,130,.68)');
 down.addColorStop(1,'rgba('+shade+',0)');
 ctx.fillStyle=down;ctx.beginPath();ctx.arc(0,0,27,0,Math.PI*2);ctx.fill();ctx.restore();
 ctx.lineCap='round';
 for(let i=0;i<15;i++){
  const angle=-2.05+i*.18,reach=24+(i*7%9);
  const x=47+Math.cos(angle)*reach,y=32+Math.sin(angle)*reach;
  ctx.beginPath();ctx.moveTo(29,44);
  ctx.quadraticCurveTo(39+(x-39)*.52,(32+y)/2-5,x,y);
  ctx.strokeStyle='rgba('+shade+',.53)';ctx.lineWidth=3.1;ctx.stroke();
  ctx.strokeStyle=cream;ctx.lineWidth=2.15;ctx.stroke();
 }
 ctx.fillStyle=winter?'#7a7460':'#89663d';
 ctx.beginPath();ctx.ellipse(25,47,7,3.5,-.74,0,Math.PI*2);ctx.fill();
 return canvas;
}

function looseSilk(winter){
 const canvas=canvasFactory()(64,39),ctx=canvas.getContext('2d');
 ctx.lineCap='round';
 const strands=[
  [5,26,17,8,31,23,57,9],
  [8,30,25,24,38,25,56,17],
  [13,33,23,37,43,25,50,29]
 ];
 for(const [x,y,a,b,d,e,endX,endY] of strands){
  ctx.beginPath();ctx.moveTo(x,y);ctx.bezierCurveTo(a,b,d,e,endX,endY);
  ctx.strokeStyle=winter?'rgba(108,119,109,.66)':'rgba(134,111,80,.66)';
  ctx.lineWidth=3.3;ctx.stroke();
  ctx.strokeStyle=winter?'#fafbf1':'#fff7e4';
  ctx.lineWidth=1.8;ctx.stroke();
 }
 return canvas;
}

function tile(kind){
 if(tiles.has(kind))return tiles.get(kind);
 let art;
 if(Object.hasOwn(pigments,kind))art=leaf(kind);
 else if(kind==='grass-green'||kind==='grass-green-fiber')art=freshGrass(kind==='grass-green-fiber');
 else if(kind==='grass-fluff'||kind==='grass-winter-fluff')art=fluff(kind==='grass-winter-fluff');
 else if(kind==='grass-silk'||kind==='grass-winter-silk')art=looseSilk(kind==='grass-winter-silk');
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
