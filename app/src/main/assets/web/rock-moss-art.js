// Anchors follow the existing art, including its paper margins. Each tuft is
// painted once at tile scale. Placement, mirroring and snow stay with the base.
(function(root){
 'use strict';
 const tiles=new Map();
 // Coordinates in source pixels, grouped by the order of growth.
 const anchors={
  'round-stone':[306,189,[
   [[77,57,28,14,-.46],[108,41,33,17,-.28],[139,34,24,13,.06],[162,37,13,7,.16],[57,75,15,8,-.69],[90,70,16,10,-.66],[85,85,9,5,-.7],[76,97,5,3,-.97],[124,58,13,6,-.41],[144,50,6,4,.2],[176,44,5,3,.1],[102,22,10,5,-.35]]]],
  slab:[402,171,[
   [[39,66,24,13,-.45],[68,49,32,18,-.33],[96,35,21,13,-.16],[83,67,17,9,-.4],[106,55,10,5,-.38],[102,70,6,4,.06],[124,52,4,2,0],[120,22,22,9,-.1],[141,20,9,4,0],[56,76,12,4,-.3]],
   [[285,127,29,11,-.15],[315,117,21,11,-.15],[336,104,16,8,-.4],[355,94,8,5,-.47],[285,112,16,10,.2],[266,104,7,4,.1],[254,128,13,5,-.1],[240,130,6,3,-.1]]]],
  boulder:[367,225,[
   [[32,157,22,15,-.7],[40,151,21,13,-1],[50,133,12,7,-.75],[59,122,7,4,0],[65,114,4,3,0],[47,169,33,15,.05],[76,191,24,12,.18],[100,202,11,5,.06]],
   [[68,100,14,7,-.78],[93,76,21,9,-.62],[112,64,22,9,-.45],[136,55,10,4,-.16],[159,52,6,3,0],[145,40,25,12,-.42],[172,29,13,6,-.12]],
   [[285,181,26,12,-.17],[311,171,26,17,-.37],[333,162,17,12,-.62],[346,151,7,4,-.8],[256,188,11,5,0],[311,149,10,6,.6],[295,140,5,4,0],[204,122,24,12,-.66],[229,105,13,8,-.4],[246,100,6,4,.15],[215,133,9,5,-.21],[183,144,14,7,-.94],[173,158,5,4,-.92]]]],
  rock:[512,512,[
   [[112,319,32,16,.25],[134,333,27,13,-.2],[164,325,13,7,-.46],[181,311,10,5,-.7],[124,304,11,5,.21]],
   [[354,342,31,16,-.28],[386,322,27,13,-.59],[411,306,14,6,-.47],[323,351,14,7,-.22],[305,356,6,4,0]],
   [[261,218,29,13,.1],[289,213,30,14,.14],[312,227,20,11,.53],[304,241,14,8,.85],[287,231,9,6,-.3],[308,255,6,3,1.03],[330,246,9,4,.58],[228,216,14,6,-.25],[206,225,6,3,-.16]]]],
  crevice:[512,512,[
   [[121,310,33,20,-.34],[101,287,20,15,-1],[132,289,17,10,-.76],[151,274,11,6,-.78],[92,320,15,8,.22]],
   [[374,325,30,17,-.35],[402,311,20,14,-.34],[419,298,12,6,-.61],[343,339,18,9,-.36],[320,343,9,4,-.22]],
   [[165,219,28,15,-.48],[194,200,31,16,-.49],[225,182,20,12,-.22],[247,181,13,8,.47],[147,229,12,6,-.64],[178,236,13,6,-.43],[210,212,12,7,.07],[231,205,6,4,.07],[159,248,5,3,-.74]],
   [[316,256,24,12,-.11],[342,253,21,11,-.07],[367,263,14,7,.32],[295,265,11,5,-.41],[280,276,6,3,-.81]],
   [[141,333,24,12,.2],[167,327,25,16,-.43],[187,306,20,12,-.62],[201,288,11,6,-.94],[210,270,6,4,-.88],[121,335,13,8,-.12]]]],
  spring:[420,270,[
   [[64,111,25,14,-.44],[93,97,21,11,-.27],[112,90,12,6,-.31],[45,128,11,5,-.64]],
   [[290,107,22,12,.48],[314,121,20,10,.3],[333,138,12,6,.68],[269,101,9,5,.2]],
   [[99,192,21,14,.26],[119,206,21,11,.53],[145,211,14,7,.22],[78,182,14,9,.9],[108,178,11,6,-.3],[130,174,5,3,-.26]],
   [[324,197,23,11,-.32],[347,182,17,10,-.76],[324,181,14,6,.41],[311,172,6,4,.73],[308,213,12,6,-.29],[292,217,7,4,.06]],
   [[163,85,23,13,.17],[149,69,15,7,.24],[166,69,7,5,.4],[193,97,18,10,.65],[207,111,9,6,.54],[140,87,12,6,-.34],[124,91,7,4,-.2]]]]
 };
 function tuft(g,a,index){
  let seed=139+index*443+a[0][0];const u=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const oval=(x,y,w,h,fill,angle=0)=>{g.fillStyle=fill;g.beginPath();g.ellipse(x,y,w,h,angle,0,Math.PI*2);g.fill()};
  const stops=[[62,77,49],[87,101,61],[128,140,76],[174,181,111],[210,205,148]];
  function moss(x,y,w,h,a,lit){
   g.save();g.translate(x,y);g.rotate(a);
   const grad=g.createRadialGradient(-w*.21,-h*.72,0,0,0,1.15*w);
   for(const [v,col] of [[0,'#d3cf80'],[.39,'#aeb064'],[.7,'#7b8d49'],[1,'#545f36']])grad.addColorStop(v,col);
   g.save();g.scale(1,h/w);oval(0,0,w,w,grad);g.restore();
   const N=Math.round(w*h*.36)+19;
   for(let i=0;i<N;i++){
    const p=u()*6.283,t=Math.sqrt(u())*1.13,u1=Math.cos(p)*t,v=Math.sin(p)*t;
    const value=2.2+lit-1.7*v-.42*u1-.45*t+u()*1.65-.83;
    const col=stops[Math.max(0,Math.min(4,Math.round(value)))];
    const s=(.5+u()*1.65)*Math.min(1,.2+w/13);
    oval(u1*w,v*h,s,s*(.5+u()*.6),'rgba('+col+','+(.16+u()*.56)+')',u()*3);
   }
   g.restore();
  }

  for(const [x,y,w,h,r] of a){
   for(let k=0;k<6;k++)oval(x+1,y+2,w*(1.03+.09*k),h*(1+.14*k),'#7470370e',r);
   oval(x+1,y+3,w*1.04,h*1.11,'#48462737',r);
  }
   for(const [x,y,w,h,r] of a){
    for(let j=0;j<28;j++){
     const dx=(u()-.5)*w*2.76,dy=(u()-.5)*h*3;
     oval(x+dx*Math.cos(r)-dy*Math.sin(r),y+dx*Math.sin(r)+dy*Math.cos(r),u()*2+.45,u()*1.3+.4,'#7f894d79',r);
    }
    moss(x,y,w,h,r,-.32);
    for(let j=0;j<6;j++){
     const dx=(u()-.5)*w*2.1,dy=(u()-.5)*h*1.45;
     moss(x+dx*Math.cos(r)-dy*Math.sin(r),y+dx*Math.sin(r)+dy*Math.cos(r),w*(.21+u()*.32),h*(.32+u()*.36),r+(u()-.5)*.74,u()*.8-.38);
    }
   }

  const [x,y]=a[0];
  for(let k=0;k<4;k++){
   const dx=u()*24-9,dy=-16-u()*17;
   g.lineWidth=1.25;g.strokeStyle='#79723dd6';g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x+dx*.4,y+dy,x+dx,y+dy);g.stroke();
   oval(x+dx+1,y+dy,3,1.55,'#a37739cd',.43);
  }
 }
 // Apply the wash only to moss pixels. Keep the paper, the underlying
 // stone and the original alpha intact, including the spaces between tufts.
 const washes={spring:[171,202,85,.27],summer:[35,114,51,.21],
  autumn:[165,121,42,.35],winter:[119,131,136,.50]};
 const sources=new WeakMap(),recent=new Set();
 let pixels=0;
 root.forestMossTile=(im,frame,cal,depth=0,stone=false)=>{
  if(!cal)return im;
  const blend=Math.round(cal.blend*12)/12,load=Math.round(Math.max(0,Math.min(1,depth))*12)/12;
  let bank=sources.get(im);
  if(!bank)sources.set(im,bank=new Map());
  const key=(frame?frame.join(','):'all')+'|'+cal.id+'|'+blend+'|'+load;
  let entry=bank.get(key);
  if(entry){recent.delete(entry);recent.add(entry);return entry.tile;}
  const [sx,sy,w,h]=frame||[0,0,im.width,im.height];
  const scale=Math.min(1,(stone?192:384)/Math.max(w,h));
  const tile=document.createElement('canvas');tile.width=Math.round(w*scale);tile.height=Math.round(h*scale);
  const g=tile.getContext('2d');
  g.drawImage(im,sx,sy,w,h,0,0,tile.width,tile.height);
  const a=washes[cal.prev]||washes[cal.id],b=washes[cal.id];
  const mix=i=>Math.round(a[i]+(b[i]-a[i])*blend);
  g.globalCompositeOperation='source-atop';
  const base='rgb('+mix(0)+','+mix(1)+','+mix(2)+')';
  const autumn=(cal.prev==='autumn'?1-blend:0)+(cal.id==='autumn'?blend:0);
  if(autumn){
   // Keep the tips golden while the sheltered base still shows green.
   const shade=g.createLinearGradient(0,tile.height*(w>h ? .23 : .43),0,tile.height*(w>h ? .85 : .72));
   const moss=[70,143,58].map((v,i)=>Math.round(mix(i)*(1-autumn)+v*autumn));
   shade.addColorStop(0,base);
   shade.addColorStop(1,'rgb('+moss.join(',')+')');
   g.fillStyle=shade;
  }else g.fillStyle=base;
  g.globalAlpha=a[3]+(b[3]-a[3])*blend;
  g.fillRect(0,0,tile.width,tile.height);
  g.globalAlpha=1;g.globalCompositeOperation='source-over';
  if(load)root.ForestEffects.surfaceSnow(g,im,load,[0,0,tile.width,tile.height],frame,stone?'slab':'moss');
  entry={key,bank,tile};bank.set(key,entry);recent.add(entry);pixels+=tile.width*tile.height;
  while(recent.size>48||pixels>1800000){
   const old=recent.values().next().value;
   old.bank.delete(old.key);recent.delete(old);pixels-=old.tile.width*old.tile.height;
  }
  return tile;
 };
 root.paintRockMoss=(c,type,n,rect,cal,depth)=>{
  if(!n||!Object.hasOwn(anchors,type))return;
  const [w,h,groups]=anchors[type],full=Math.floor(n),part=Math.floor((n-full)*4);
  if(!full&&!part)return;
  // Quantize the next cushion and keep only one partial tile per stone type.
  const key=type+(part?'_growing':full);
  let tile=tiles.get(key);
  if(!tile){
   tile=document.createElement('canvas');tile.width=w;tile.height=h;
   const g=tile.getContext('2d');
   if(part){
    // Single small tuft, reused for each subsequent patch.
    tuft(g,[[w/2,h/2,20,12,0]],0);
   }else groups.slice(0,full).forEach((a,i)=>tuft(g,a,i));
   tiles.set(key,tile);
  }
  if(part&&full)root.paintRockMoss(c,type,full,rect,cal,depth);
  if(cal)tile=root.forestMossTile(tile,null,cal,depth,true);
  c.save();c.globalAlpha*=.89;
  if(part){
   const [x,y]=groups[full][0],scale=.32+part*.24;
   c.translate(rect[0]+rect[2]*x/w,rect[1]+rect[3]*y/h);
   c.drawImage(tile,-rect[2]*scale/2,-rect[3]*scale/2,rect[2]*scale,rect[3]*scale);
  }else c.drawImage(tile,...rect);
  c.restore();
 };
})(globalThis);
