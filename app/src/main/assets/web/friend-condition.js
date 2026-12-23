// One quiet symptom beside a friend. Foliage, fatigue and the creatures on
// the leaf are still painted by the rig and the actual neighbour sprites.
(function(root,build){
 if(typeof module==='object')module.exports=build(require('./engine.js'),require('./vitals.js'));
 else root.ForestFriendCondition=build(root.Forest,root.ForestVitals);
})(globalThis,function(F,V){
'use strict';
function read(s,p){
 const status=V.photoStatus(p);
 return {cause:status.cause,halted:status.halted,temp:V.temperature(s,p).label,
  roots:!!F.Creatures?.rootPressure?.(s,p),burden:p.burden>=20};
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
const edge={ridley:[17,-25],bonbon:[14,-19],bosong:[12,-22],jureong:[23,-26],
 duri:[21,-29],neolbi:[22,-33],superbum:[28,-39],maria:[19,-28],dico:[12,-19],madi:[22,-22]};
const tau=Math.PI*2;
function oval(c,x,y,w,h,angle,ink){
 c.fillStyle=ink;c.beginPath();c.ellipse(x,y,w,h,angle,0,tau);c.fill();
}
function stroke(c,ink,width){
 c.lineWidth=width;c.strokeStyle=ink;c.stroke();
}
function drop(c,x,y,r,empty=false){
 c.save();c.translate(x,y);c.scale(r,r);c.beginPath();
 c.moveTo(0,-1.45);c.bezierCurveTo(-.14,-.96,-1.04,-.2,-.86,.48);
 c.bezierCurveTo(-.63,1.38,.67,1.3,.87,.44);c.bezierCurveTo(1.01,-.23,.26,-.95,0,-1.45);
 c.closePath();c.fillStyle=empty?'#fff3d6ad':'#7bacbde6';c.fill();
 stroke(c,empty?'#a36b3e':'#537987',.19);
 if(empty){
  c.beginPath();c.moveTo(-.68,.53);c.quadraticCurveTo(.04,.18,.68,.45);
  c.quadraticCurveTo(.08,1.48,-.68,.53);c.fillStyle='#c69051';c.fill();
 }else oval(c,-.32,.08,.15,.34,.48,'#f6fffd');
 c.restore();
}
function blade(c,x,y,a,l,ink){
 c.save();c.translate(x,y);c.rotate(a);c.scale(l,l);
 c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(-.52,-.54,-.04,-1);
 c.quadraticCurveTo(.48,-.52,0,0);c.fillStyle=ink;c.fill();
 stroke(c,'#55462c61',.058);c.beginPath();c.moveTo(0,0);c.lineTo(-.015,-.63);stroke(c,'#fff2c2cd',.066);c.restore();
}
function shoot(c,amount){
 c.beginPath();c.moveTo(0,1.6);c.quadraticCurveTo(-.46,.4,.1,-1.9);stroke(c,'#658255',.63);
 blade(c,0,-.32,-1.01-amount*.13,3.91,'#72955d');
 blade(c,0,-.7,.86+amount*.19,4.67,'#a7bc68');
}
function rootMark(c,info,t,wave){
 c.save();c.translate(0,-1.2);
 const healing=info.cause==='뿌리 과습 회복 중',pest=info.roots&&!healing;
 const color=pest?'#94603e':'#517f7a';
 for(const side of [-1,1]){
  c.beginPath();c.moveTo(side*6.5,0);
  c.quadraticCurveTo(side*8,2,side*10.2,1.5);
  c.quadraticCurveTo(side*11.4,.9,side*(13+.6*wave),2.2);
  c.moveTo(side*9,1.65);c.lineTo(side*10,3);
  stroke(c,color,.66);
 }
 if(pest){
  for(const side of [-1,1]){
   c.save();c.translate(side*12,.2);c.rotate(side*wave*.22);
   c.beginPath();c.moveTo(-1.5,0);c.bezierCurveTo(-.6,-2,.8,.6,1.5,-1.25);
   stroke(c,'#99623d',1.29);stroke(c,'#fff0cc',.84);
   oval(c,1.48,-1.23,.58,.52,0,'#664431');c.restore();
  }
 }else if(healing){
  c.translate(12,.8);shoot(c,wave);
 }else drop(c,12,-1.52+.36*Math.sin(t*2),1.83);
 c.restore();
}
function breeze(c,cold,t,wave){
 if(cold){
  for(let i=0;i<2;i++){
   c.save();c.translate(i*3.25-1.7,-i*2.6+wave*.6);c.rotate(.11*wave);
   c.beginPath();c.moveTo(-.65,-2.3);c.lineTo(.62,-.61);c.lineTo(-.45,.48);c.lineTo(.69,2.1);
   stroke(c,'#fafafa',1.4);stroke(c,'#63899e',.75);c.restore();
  }
  for(let i=0;i<3;i++){
   const q=(t*.49+i/3)%1;
   oval(c,q*6-1,10-q*3,1+q*1.6,.85+q,-.32,'rgba(174,203,214,'+(.72*(1-q))+')');
  }
 }else{
  for(let i=0;i<2;i++){
   const x=i*3.2-2,bend=Math.sin(t*3+i)*2;
   c.beginPath();c.moveTo(x,1.4);c.bezierCurveTo(x+bend+1,-.7,x-1.28,-2.3,x+.3,-4.7+wave);
   stroke(c,'#ffeed6',1.44);stroke(c,i?'#b76948':'#cc8651',.79);
  }
  drop(c,-2.8,5+wave*1.24,1.53);
 }
}
function draw(c,info,p,size,phase,reduced){
 const {cause,halted,temp,burden,roots}=info;
 const atRoots=cause==='뿌리 과습 회복 중'||(!cause&&(roots||burden));
 if(cause==='잎 손상')return; // The woven patch already sits on the torn edge.
 if(!cause&&!atRoots&&(temp==='적정'||p.energy<40))return;
 const t=reduced?.48:phase,wave=reduced?0:Math.sin(t*2.65);
 const [x,y]=edge[p.species]||edge.ridley;
 c.save();c.scale(size/48,size/48);c.lineCap='round';c.lineJoin='round';
 if(atRoots){rootMark(c,info,t,wave);c.restore();return;}
 c.translate(x,y+.64*wave);
 const urgent=halted&&cause!=='잎 손상 회복 중';
 if(urgent){
  const r=5.6+.64*wave;
  oval(c,0,0,r,r,0,'rgba(221,141,69,.16)');
  for(const i of [-1,1]){
   c.beginPath();c.moveTo(i*2.5,-4.2);c.lineTo(i*3.66,-5.6-.36*wave);stroke(c,'#b36e3e',.82);
  }
 }
 switch(cause){
  case '수분 부족':drop(c,0,0,urgent?3.07:2.64,true);break;
  case '과습':
   drop(c,-1.46,.43+.42*wave,2.46);drop(c,2.37,-1.64-.38*wave,1.48);
   c.beginPath();c.ellipse(0,4,3.13+wave*.56,.63,0,0,tau);stroke(c,'#6994a6b8',.45);break;
  case '영양 부족':
   blade(c,1.4,-2.66,3.75+.28*wave,6.15,'#d0a05a');
   c.beginPath();c.moveTo(-1.85,2.7);c.lineTo(1.85,2.7);stroke(c,'#986435',.85);break;
  case '영양 과잉':
   for(const a of [-1.04,0,1.04])blade(c,0,.97,a*(1+.1*wave),a?4.26:5.1,a?'#578260':'#779648');
   c.beginPath();c.moveTo(-1.44,2.95);c.lineTo(1.44,2.95);c.moveTo(0,1.54);c.lineTo(0,4.37);stroke(c,'#436844',.76);break;
  case '잎 손상 회복 중':shoot(c,wave);break;
  default:breeze(c,temp==='추움',t,wave);
 }
 c.restore();
}
return Object.freeze({read,sample,draw});
});
