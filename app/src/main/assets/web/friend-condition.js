// One quiet symptom beside a friend. Foliage, fatigue and the creatures on
// the leaf are still painted by the rig and the actual neighbour sprites.
(function(root,build){
 if(typeof module==='object')module.exports=build(require('./engine.js'),require('./vitals.js'),require('./creature-art.js'));
 else root.ForestFriendCondition=build(root.Forest,root.ForestVitals,root.ForestCreatureArt);
})(globalThis,function(F,V,Art){
'use strict';
function read(s,p){
 const status=V.photoStatus(p),roots=!!F.Creatures?.rootPressure?.(s,p);
 const wings=roots&&F.Creatures.groups(s).some(g=>g.kind==='gnat'&&g.adults>0&&
  g.rootExposure?.[p.id]>=F.Creatures.GNAT.LONG_EXPOSURE);
 return {cause:status.cause,halted:status.halted,temp:V.temperature(s,p).label,
  roots,wings,burden:p.burden>=20};
}
// Do not write render data to a save or recompute shade and shelter at display FPS.
const samples=new WeakMap();
function sample(s,p){
 const last=samples.get(p);
 if(last&&last.world===s&&last.tick===s.worldTick&&last.layout===s.layoutRevision)return last.value;
 const value=read(s,p);
 samples.set(p,{world:s,tick:s.worldTick,layout:s.layoutRevision,value});
 return value;
}
// Coordinates in a 48-unit adult rig. Use each silhouette's outer edge,
// leaving the eyes, leaf guests, interactive objects and dialogue free.
const edge={ridley:[20,-25],bonbon:[21,-19],bosong:[14,-22],jureong:[28,-26],
 duri:[28,-30],neolbi:[32,-36],superbum:[44,-48],maria:[21,-28],dico:[16.5,-19],madi:[40,-35]};
const tau=Math.PI*2;
function oval(c,x,y,w,h,angle,ink){
 c.fillStyle=ink;c.beginPath();c.ellipse(x,y,w,h,angle,0,tau);c.fill();
}
function stroke(c,ink,width){
 c.lineWidth=width;c.strokeStyle=ink;c.stroke();
}
function fill(c,ink){c.fillStyle=ink;c.fill();}
function fleck(c,x,y,r,ink){
 c.beginPath();c.moveTo(x,y-r);
 c.quadraticCurveTo(x+.05*r,y-.2*r,x+r*.76,y);
 c.quadraticCurveTo(x+.1*r,y+.1*r,x,y+r);
 c.quadraticCurveTo(x-.06*r,y+.16*r,x-r*.76,y);
 c.quadraticCurveTo(x-.08*r,y-.1*r,x,y-r);fill(c,ink);
}
// Feather the wash all the way to transparent. The paper underneath stays visible.
function wash(c,x,y,r,ink){
 const g=c.createRadialGradient(x,y,.3,x,y,r);
 g.addColorStop(0,ink+'c4');g.addColorStop(.52,ink+'77');g.addColorStop(1,ink+'00');
 oval(c,x,y,r,r,0,g);
}
function drop(c,x,y,r,empty=false){
 c.save();c.translate(x,y);c.scale(r,r);
 c.beginPath();c.moveTo(.07,-1.47);c.bezierCurveTo(-.12,-.97,-.98,-.24,-.93,.44);
 c.bezierCurveTo(-.85,1.52,.84,1.5,.92,.39);c.bezierCurveTo(.97,-.21,.31,-.79,.07,-1.47);
 c.closePath();fill(c,empty?'#fff2d5':'#84c4c7');
 stroke(c,empty?'#995329':'#37667c',.23);
 c.beginPath();
 if(empty){
  c.moveTo(-.8,.52);c.quadraticCurveTo(-.13,.15,.75,.55);
  c.bezierCurveTo(.48,1.24,-.56,1.29,-.8,.52);fill(c,'#c17833');
  c.beginPath();c.moveTo(-.48,-.09);c.lineTo(-.14,-.16);c.lineTo(-.22,.09);c.lineTo(.11,-.02);
  stroke(c,'#b47b46',.12);
 }else{
  c.moveTo(-.73,.56);c.quadraticCurveTo(.39,.81,.69,-.12);
  c.bezierCurveTo(1,.69,.1,1.42,-.73,.56);fill(c,'#4e879f');
  oval(c,-.32,.04,.15,.33,.48,'#fbfff7');oval(c,-.51,.42,.09,.09,0,'#eff8f2');
 }
 c.restore();
}
function blade(c,x,y,a,l,ink,rim){
 c.save();c.translate(x,y);c.rotate(a);c.scale(l,l);
 c.beginPath();c.moveTo(0,0);c.bezierCurveTo(-.33,-.21,-.36,-.59,.085,-1);
 c.quadraticCurveTo(.48,-.32,0,0);fill(c,ink);stroke(c,rim,.092);
 c.beginPath();c.moveTo(.02,-.06);c.quadraticCurveTo(-.075,-.44,.055,-.79);
 stroke(c,'#fff4c3d9',.063);c.restore();
}
function shoot(c,wave){
 c.beginPath();c.moveTo(.2,2.08);c.quadraticCurveTo(-.7,-.1,.16,-1.92);stroke(c,'#456645',.82);
 blade(c,-.18,-.04,-1.08-wave*.1,4.02,'#77a45b','#456840');
 blade(c,-.19,-.86,.82+wave*.1,5.16,'#b1c45c','#496737');
 oval(c,.2,2.04,1.72,.53,-.15,'#8d764d99');
 fleck(c,-2.13,-4.46+.44*wave,1.44+.3*wave,'#b88a38');
}
// A pair of tapered root fans. The inner ends stay attached even when the
// symptom grows a little at overview scale. Keep the two contours unequal.
function root(c,side,reach,ink,weight){
 c.save();c.scale(side,1);c.translate(5.6,-.84);
 const l=reach-5.6,h=side>0?1.55:2.02;
 c.beginPath();c.moveTo(0,-.43*weight);
 c.bezierCurveTo(l*.28,h-.32*weight,l*.45,-.91,l*.63,.26);
 c.quadraticCurveTo(l*.82,1.34,l,side>0?1.1:2.12);
 c.quadraticCurveTo(.8*l,1.9,.58*l,.6+weight*.74);
 c.bezierCurveTo(l*.44,1.08+weight*.6,l*.21,h+.75*weight,0,.38*weight);fill(c,ink);
 c.beginPath();c.moveTo(.29*l,h*.55);c.quadraticCurveTo(.39*l,2.6,.66*l,3.23);
 c.quadraticCurveTo(.31*l,3.22,.23*l,h*.65);fill(c,ink);
 c.beginPath();c.moveTo(.61*l,.67);c.quadraticCurveTo(.74*l,-.8,l*.86,-.73);
 c.quadraticCurveTo(.73*l,-.42,l*.68,1.16);fill(c,ink);
 c.beginPath();c.moveTo(.035*l,.06);c.quadraticCurveTo(.18*l,h*.53,.53*l,.48);
 stroke(c,'#fbe8ab69',.23);c.restore();
}
// Offsets measured on the neutral 48-unit rig, not the species' hit
// box. For a broad overhanging leaf, come forward onto the ground rather
// than sending the gnat outside the portrait at close zoom.
const rootEdge={ridley:18.9,bonbon:15.8,bosong:14.5,dico:16,
 neolbi:26.6,jureong:31.2,duri:32.3,maria:29.6,madi:16.3,superbum:16.7};
function rootGuest(c,species,flying,t,wave,k,still){
 const forward=species==='madi'||species==='superbum';
 const scale=1+Math.min(.82,(k-1)*.52);
 const reach=rootEdge[species]??18.9;
 const base=species==='superbum'?12.95:forward?10.65:1.35;
 const drift=still?0:Math.sin(t*1.7+.28*wave);
 const x=reach+(forward?0:3*(scale-1));
 // Leave a single curled, fallen leaf in the litter. Its contact wash
 // and the wing shadow share a ground plane, even on a very broad host.
 const shift=flying?1.96+drift*1.02:0;
 const height=flying?(forward?3.14:5.81)-wave*.78+.2*drift:1.78;
 const ground=base+(forward?9.6*(scale-1):0);
 const sx=x+shift*scale,sy=ground-height*scale;
 c.save();c.translate(x-.36,ground);c.scale(scale,scale);
 c.save();c.scale(1.23,.42);c.globalAlpha*=.62;
 wash(c,-.38,-.35,5.3,'#b1905c');c.restore();
 oval(c,-.23,-.09,5.3,.84,-.06,'#72533536');
 c.beginPath();c.moveTo(-4.66,.15);
 c.bezierCurveTo(-2.7,-1.83,-.91,-1.38,.33,-1.07);
 c.quadraticCurveTo(3.39,-.4,4.42,-1.72);
 c.bezierCurveTo(3.14,.99,.09,1.35,-1.55,.59);
 c.quadraticCurveTo(-3.85,.32,-4.66,.15);
 fill(c,'#b5955eac');
 c.beginPath();c.moveTo(-5.68,.58);c.quadraticCurveTo(-4.22,-.5,-.52,-.06);
 c.quadraticCurveTo(2.33,.21,3.56,-.86);stroke(c,'#84643c9c',.19);
 oval(c,-3.3,.89,.82,.25,.12,'#8c704389');
 oval(c,5.8,.51,.37,.18,.18,'#98785497');
 if(flying)oval(c,.36+shift,-.33,2.57+.29*wave,.7,-.08,'#5943293a');
 c.restore();
 Art.puff(c,flying?'gnat':'bud',{x:sx,y:sy,size:scale*(flying?6.6:5.5),phase:t,still});
}
function rootMark(c,info,species,t,wave,k,night,still){
 const healing=info.cause==='뿌리 과습 회복 중';
 if(info.roots&&!healing)return rootGuest(c,species,info.wings,t,wave,k,still);
 const ink=healing?'#668448':'#426e73';
 const x=14.7+4.7*(k-1),y=-1.18-1.1*(k-1),reach=x+1.2;
 for(const s of [-1,1]){
  oval(c,s*(reach+4)/2,1,(reach-4)*.53,1.19*k,.065*s,'#61847621');
  root(c,s,s>0?reach:reach*.93,ink,Math.sqrt(k));
 }
 c.save();c.translate(x,y);c.scale(k,k);
 wash(c,0,-1.4,6.25,night?'#fff6db':'#fff6dd');
 if(healing){
  c.translate(.1,-.65);shoot(c,wave);
 }else{
  c.translate(.12,-2.31+.31*wave);
  drop(c,0,.05,2.39);
  c.beginPath();c.moveTo(-3.9,1.57);c.quadraticCurveTo(-3.17,3.7,0,3.6);
  c.quadraticCurveTo(2.78,3.65,3.97,1.56);stroke(c,'#39626b',.83);
  c.beginPath();c.moveTo(.11,3.81);c.quadraticCurveTo(.04,5,1.06,5.42);stroke(c,'#39626b',.75);
 }
 c.restore();
}
function breeze(c,cold,t,wave){
 if(cold){
  // A branching frost crystal stays legible when the breath fades.
  c.save();c.rotate(.11*wave);
  for(let j=0;j<6;j++){
   c.beginPath();c.moveTo(0,0);c.lineTo(0,-4.1);
   c.moveTo(-1.03,-3.22);c.lineTo(0,-2.09);c.lineTo(1.03,-3.22);
   stroke(c,'#447899',.88);c.rotate(tau/6);
  }
  oval(c,0,0,.86,.86,0,'#d9faf7');c.restore();
  for(let i=0;i<3;i++){
   const q=(t*.52+i/3)%1,alpha=Math.sin(q*Math.PI);
   c.save();c.globalAlpha*=alpha;
   oval(c,q*6-4,10-q*3,1.23+q*1.33,.95+q,-.32,'#8dbad4be');
   oval(c,q*6-3.89,9.8-q*3,.98+q*1.14,.73+q,-.32,'#f3fcffbe');c.restore();
  }
 }else{
  for(let i=-1;i<2;i++){
   const x=i*2.93,bend=Math.sin(t*3+i)*1.25,off=i===0?-1:.57;
   c.beginPath();c.moveTo(x,1.35+off);c.bezierCurveTo(x+2.07+bend,-.68+off,x-2.05,-2.6+off,x+.51,-4.38+off+.55*wave);
   stroke(c,'#ffeed6',1.55);stroke(c,i?'#b85d36':'#ca7339',.98);
  }
  drop(c,-2.8,5+wave*1.24,1.63);
 }
}
function urgency(c,wave){
 wash(c,0,0,8.3+wave*.5,'#f7c287');
 c.save();c.translate(0,-5.46-wave*.39);
 // Three small strokes form an open crown, no persistent warning badge.
 for(const i of [-1,0,1]){
  c.save();c.translate(3.22*i,i?1.14:0);c.rotate(.69*i);
  c.beginPath();c.moveTo(-.45,0);c.bezierCurveTo(-.57,-.91,-1.26,-2.76,0,-2.87);
  c.quadraticCurveTo(1.25,-2.89,.38,0);c.closePath();fill(c,'#af4b2e');c.restore();
 }
 c.restore();
}
function bandage(c){
 for(const a of [-.66,.84]){
  c.save();c.rotate(a);c.beginPath();c.moveTo(-3.1,-1.38);c.lineTo(3.1,-1.38);
  c.quadraticCurveTo(5.53,0,3.1,1.38);c.lineTo(-3.1,1.38);c.quadraticCurveTo(-5.53,0,-3.1,-1.38);
  c.closePath();fill(c,'#fee0a6');stroke(c,'#955c3f',.65);
  for(const i of [-1,1])oval(c,i*2.67,0,.43,.44,0,'#b47443');
  c.restore();
 }
 oval(c,0,0,1.01,1.01,0,'#bd7151');
}
// The zoom factor is in CSS px, independent of device pixel ratio. Anchor
// at each silhouette first, then enlarge just the ink as the view recedes.
function draw(c,info,p,size,phase,reduced,scale=1,night=false,guests=null){
 const {cause,halted,temp,burden,roots}=info;
 const atRoots=cause==='뿌리 과습 회복 중'||(!cause&&(roots||burden));
 const plain=!cause&&!atRoots&&(temp==='적정'||p.energy<40);
 const torn=cause==='잎 손상';
 const pixelSize=size*scale;
 const detailOpacity=Math.min(1,(48-pixelSize)/14);
 const k=Math.min(4,Math.max(1,40.5/pixelSize));
 const [x,y]=edge[p.species]||edge.ridley;
 if((plain||torn)&&detailOpacity<=0)return;
 // Stay within the original leaf. At map scale move just a few units
 // toward its tip and cap growth relative to the host, even at minimum zoom.
 if(plain){
  const mite=guests?.mite?.density||0,mealy=guests?.mealy?.density||0;
  if(!mite&&!mealy)return;
  return {kind:mite>mealy?'mite':'mealy',x:1.25+.56*(k-1),y:-.75-.42*(k-1),
   multiplier:1.25+.26*(k-1),mix:detailOpacity};
 }
 const t=reduced?.48:phase,wave=reduced?0:Math.sin(t*2.65);
 c.save();c.scale(size/48,size/48);c.lineCap='round';c.lineJoin='round';
 if(atRoots){rootMark(c,info,p.species,t,wave,k,night,reduced);c.restore();return;}
 const urgent=halted&&cause!=='잎 손상 회복 중';
 c.translate(x+4.75*(k-1)+(urgent?1.05:0),y+.65*wave-1.15*(k-1));
 const inkSize=k*(urgent?1.13:1)*Math.max(.86,Math.min(1,1.09-pixelSize/900));
 c.scale(inkSize,inkSize);
 if(torn)c.globalAlpha*=detailOpacity;
 wash(c,0,-.56,night?7.42:6.72,night?'#fffae9':'#fffbeb');
 if(torn){bandage(c);c.restore();return;}
 if(urgent)urgency(c,wave);
 switch(cause){
  case '수분 부족':drop(c,0,0,3.04,true);break;
  case '과습':
   drop(c,-1.13,.18+.45*wave,2.71);drop(c,2.75,-1.25-.45*wave,1.52);
   c.beginPath();c.ellipse(.12,4.45,3.85+wave*.46,.74,0,0,tau);stroke(c,'#3c7c91ce',.57);break;
  case '영양 부족':
   blade(c,1.69,-3.65,3.98+.24*wave,6.52,'#e8b44f','#995930');
   c.beginPath();c.moveTo(-2.57,3.02);c.lineTo(2.18,3.02);stroke(c,'#90512e',1.22);break;
  case '영양 과잉':
   for(const a of [-1.12,0,1.12])blade(c,0,1,a*(1+.072*wave),a?4.48:5.42,a?'#4d8969':'#76a447','#3b6343');
   c.beginPath();c.moveTo(-1.88,3.35);c.lineTo(1.88,3.35);c.moveTo(0,1.6);c.lineTo(0,5.11);stroke(c,'#316143',1.05);break;
  case '잎 손상 회복 중':shoot(c,wave);break;
  default:breeze(c,temp==='추움',t,wave);
 }
 c.restore();
}
return Object.freeze({read,sample,draw});
});
