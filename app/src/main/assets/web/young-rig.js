(function(root,build){
 const api=build(typeof module==='object'?require('./leaf-state.js'):root.ForestLeafState);
 if(typeof module==='object')module.exports=api;else root.ForestYoung=api;
})(globalThis,function(Leaf){
'use strict';
// Local sole (128,250). Body, limb sockets and facial features are independent
// of the moving foliage. Heights are measured in the adult rig's coordinates.
const models={
 // width, height, foot offset, eye centre, spacing, stroke, length, arm offset
 ridley:[851,914,36,135,166,29,8,19,78],
 bonbon:[758,846,32,163,141,23,9,24,0],
 neolbi:[1210,1260,28,131,173,29,13,22,0],
 bosong:[755,1010,30,127,166,26,14,0,69],
 jureong:[998,882,35,126,167,39,11,21,0],
 duri:[1240,1060,40,131,147,30,9,18,0],
 superbum:[1800,1715,48,128,164,27,8,20,0],
 maria:[1130,1070,35,135,164,31,9,17,79],
 madi:[1500,1320,38,124,210,17,10,16,0]
};
const files=Object.fromEntries(Object.keys(models).map(s=>['bud_'+s,'assets/forest/species/'+s+'-young.webp']));
const has=(a,sp)=>!!models[sp]&&!!a?.['bud_'+sp];
const clamp=x=>Math.min(1,Math.max(0,x)),ease=x=>(x=clamp(x))*x*(3-2*x);
const fx=()=>typeof module==='object'?require('./world-effects.js'):globalThis.ForestEffects;
// Contact sites on each inset leaf, in the same 256-unit frame as the art.
// Keep them inside the painted edge for both facing directions.
const sites={
 ridley:[[95,42],[159,96]],bonbon:[[100,36],[154,73]],
 neolbi:[[51,105],[184,80]],bosong:[[114,74],[158,101]],
 jureong:[[39,133],[217,119]],duri:[[37,132],[235,146]],
 superbum:[[62,68],[195,66]],maria:[[75,66],[192,69]],madi:[[54,150],[199,162]]
};
const mix=(a,b,f)=>a+(b-a)*f;
const bound=(v,min,max)=>Math.max(min,Math.min(max,v));
function site(sp,i,stage=0){
 const [x,y]=sites[sp][i],m=models[sp],g=stage===1?1.055:1;
 return [(x-128)*m[0]*g/(256*1254),(y-110)*m[1]*g/(256*1254)-145*m[1]/(256*1254)];
}
function perches(sp,stage,factor){
 return [0,1].map(i=>site(sp,i,stage).map(v=>v*48/factor));
}
// Distances below are fractions of the actor's nominal 48-unit drawing size.
// World position, routing, skill timing and saved attributes remain untouched.
function rakeTarget(s,task){
 if(task?.k!=='rake'||!task.ids?.length||!Number.isFinite(task.at))return null;
 const i=Math.min(task.ids.length-1,Math.floor(Math.max(0,s.worldTick-task.at)/2));
 return s.objects.litter.leaves.find(q=>q.id===task.ids[i]);
}
function interact(o,v,p,{state:s,pos,w,h,size,mirror,elapsed,position,facing,petSize,adultSites}){
 const sp=p.species,kind=o.kind,task=p.skill;
 o.stage=p.visualStage;
 const blend=(key,active,seconds)=>{
  const prev=v[key]??0,to=+!!active;
  return v[key]=o.reduced||kind==='held'?to:prev+bound(to-prev,-elapsed/seconds,elapsed/seconds);
 };
 const relative=(x,y)=>({x:mirror*(x-pos.x)*w/size,y:(y-pos.y)*h/size});
 if(sp==='bosong')o.sniffBlend=blend('budDig',o.sniff,.29);
 if(sp==='maria')o.swimBlend=blend('budSwim',o.swimming||kind==='swim',.32);
 if(sp==='madi'){
  o.warmBlend=blend('budWarm',o.madiClip==='warmth',.35);
  o.windBlend=blend('budWind',o.madiClip==='wind',.25);
 }
 const action=sp==='ridley'?'brush':sp==='jureong'?'rake':sp==='superbum'?'share':null;
 if(!action)return;
 const active=kind===action,amount=blend('budReach',active,.32);
 o[action+'Blend']=amount;
 if(!active&&!amount){v.budAim=null;return;}
 if(active&&action!=='rake'){
  const id=action==='brush'?task?.target:p.motion?.recipient;
  const guest=id&&s.individuals.find(q=>q.id===id&&q.active);
  if(guest){
   const loc=position(guest),a=relative(loc.x,loc.y);
   const dir=facing(guest),index=(loc.x-pos.x)*dir>=0?0:1;
   const young=guest.visualStage<2&&sites[guest.species];
   const ratio=petSize(guest)/size;
   const scale=guest.species==='superbum'?1.7:guest.species==='neolbi'?1.5:1;
   const points=young?perches(guest.species,guest.visualStage,scale):adultSites[guest.species==='dico'&&guest.visualStage<2?'dicoYoung':guest.species];
   if(points){
    const [dx,dy]=points[index];
    a.x+=dx*dir*mirror*ratio/48;a.y+=dy*ratio/48;
   }
   v.budAim=a;v.pourSide=(loc.x<pos.x?-1:1)*mirror;
  }else v.budAim=null;
 }
 if(action==='rake'&&active){
  const leaf=rakeTarget(s,task);
  if(leaf){
   const at=relative(leaf.x,leaf.y),goal=relative(task.cx,task.cy);
   v.budAim={x:at.x,y:at.y,goal:goal.x};
  }else v.budAim=null;
 }
 if(action==='share')o.side=v.pourSide||1;
 if(amount)o.aim=v.budAim;
}
const strips=new WeakMap();
function part(sheet,n){
 let tiles=strips.get(sheet);
 if(!tiles){tiles=[];strips.set(sheet,tiles);}
 if(tiles[n])return tiles[n];
 const w=sheet.height,im=fx().canvas(w,w);
 im.getContext('2d').drawImage(sheet,n*w,0,w,w,0,0,w,w);
 return tiles[n]=im;
}
function pivot(c,x,y,a,sx=1,sy=1){
 c.translate(x,y);c.rotate(a);c.scale(sx,sy);c.translate(-x,-y);
}
function line(c,x,y,u,v,w){
 c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke();
}
function dot(c,x,y,r,h=r){c.beginPath();c.ellipse(x,y,r,h,0,0,7);c.fill();}
function face(c,s,m,t,expr,seed,still,ink){
 const [,,,cx,cy,sep,thick,len]=m;
 const closed=expr==='sleepy'||!still&&(t+seed*.83+1.1)%4.85<.11;
 c.save();c.lineCap='round';c.strokeStyle=c.fillStyle=ink||'#fff4da';
 c.translate(cx,cy);if(s==='bonbon')c.rotate(-.52);
 for(const d of [-1,1]){
  const x=d*sep,l=len*(expr==='surprised'?1.35:1)*.5;
  if(closed||expr==='happy'||expr==='sad'){
   c.lineWidth=thick*.66;c.beginPath();c.moveTo(x-9,0);
   c.quadraticCurveTo(x,closed?5:expr==='happy'?-13:9,x+9,0);c.stroke();
  }else if(!len)dot(c,x,0,expr==='surprised'?9:7);
  else if(s==='superbum')line(c,x-l,0,x+l,0,thick);
  else{
   const slant=expr==='focused'?d*2.1:0;
   line(c,x+slant,-l,x-slant,l,thick);
   if(s==='duri'||s==='maria')for(let j=0;j<3;j++)line(c,x,-l+j*2,x+d*(7+j*2),-l-7+j*4,1.8);
  }
 }
 if(['ridley','jureong','bosong','duri','maria'].includes(s)){
  if(expr==='surprised')dot(c,0,18,4.8,6);else line(c,-7,17,7,17,4.5);
 }
 c.restore();
}
// A short rolled frond opens outwards from its fixed root. Only the moving
// span is articulated. The surface, veins and edge follow the same sections.
const folds=new WeakMap();
function span(x,canopy){return canopy?clamp((x-68)/181):clamp((109-x)/108);}
// Compress the rolled underside as the tip rises. The deformation is shared
// by the painted surface, its torn edge, the repair thread and the snow cap.
// Measured vertical sections of the rolled brim at x=152..248 (8 units
// apart). Open the outer half to a bowed lower edge with a rounded lip.
const brim=[
 [41,118,13,88],[44,115,13,83],[47,119,13,79],[51,131,14,75],
 [56,140,16,72],[61,147,19,70],[67,152,23,69],[73,156,28,69],
 [80,159,34,70],[88,159,41,73],[97,158,50,78],[107,155,63,86],[129,142,83,90]
];
function extent(x,q,cap){
 const k=span(x,cap);
 if(!cap)return [x-80*q*k,q*(52*k+45*Math.sin(1.8*k)),1];
 const open=ease((x-144)/16),u=bound((x-152)/8,0,brim.length-1),i=Math.min(brim.length-2,Math.floor(u));
 const section=j=>mix(brim[i][j],brim[i+1][j],u-i);
 const top=section(0),thin=(section(3)-section(2))/(section(1)-top);
 const lift=mix(-31*Math.sin(k*2.42),section(2)-top*thin,open);
 return [x+152*q*k,q*lift,mix(1,thin,open*q)];
}
function curl(c,q){
 if(q>=.92)return;
 c.save();c.globalCompositeOperation='source-atop';
 c.globalAlpha=.46*(1-ease(q/.92));c.strokeStyle='#838335';c.lineCap='round';
 const pt=(x,y)=>{const [a,b,h]=extent(x,q,true);return [a,b+y*h];};
 c.lineWidth=19*(1-.6*q);
 c.beginPath();c.moveTo(...pt(160,112));c.bezierCurveTo(...pt(217,82),...pt(252,105),...pt(246,139));
 c.bezierCurveTo(...pt(241,164),...pt(190,159),...pt(203,131));
 c.quadraticCurveTo(...pt(216,118),...pt(224,134));c.stroke();c.restore();
}
function unfold(src,canopy,step){
 if(!step&&!canopy)return src;
 let arr=folds.get(src);
 if(!arr){arr=[];folds.set(src,arr);}
 if(arr[step])return arr[step];
 const w=canopy?418:344,h=canopy?256:282;
 const out=fx().canvas(Math.round(w*.64),Math.round(h*.64)),c=out.getContext('2d');
 c.scale(out.width/w,out.height/h);
 const q=step/20;
 // Keep sampling the uncut source; one shared contour per painted frame.
 const left=canopy?0:88;
 for(let x=0;x<256;x+=2){
  const [,dy,scale]=extent(x+1,q,canopy),dx=extent(x,q,canopy)[0],end=extent(x+2,q,canopy)[0];
  c.drawImage(src,x*src.width/256,0,2*src.width/256,src.height,
   left+dx,dy,end-dx+.55,256*scale);
 }
 if(canopy)curl(c,q);
 return arr[step]={out,w,h,left};
}
function blade(c,im,state,snow,amount=0,canopy=false){
 const step=Math.round(clamp(amount)*20);
 if(!step&&!canopy){Leaf.draw(c,im,'bud',state,0,0,256,256,snow);return;}
 const src=Leaf.texture(im,'bud',state);
 const {out,w,h,left}=unfold(src,canopy,step);
 c.drawImage(out,-left,0,w,h);
 if(snow>0)fx().leafSnow(c,out,snow,-left,0,w,h);
 if(c.onLeafTear)Leaf.markTear({onLeafTear:points=>c.onLeafTear(points.map(([x,y])=>{
  const [u,v,h]=extent(x,step/20,canopy);return [u,v+y*h];
 }))},src,0,0,256,256);
}
function hood(c,im,o){
 const q=clamp(o.open);
 blade(c,im,o.leafState||0,o.snow||0,q,true);
 if(o.rain&&q>.15){
  const t=o.reduced?0:(o.time*.97)%1;
  c.save();c.fillStyle='#a3d4d2';c.globalAlpha*=.83*(1-t);
  const [x,y,h]=extent(244,q,true);dot(c,x,y+149*h+t*56,3.5,5);c.restore();
 }
}
function draw(c,a,o,{cover,reach}){
 const s=o.species,m=models[s],atlas=a['bud_'+s],body=part(atlas,0);
 const k=o.kind||'idle',still=!!o.reduced,t=still?0:o.phase||0,seed=o.seed||0;
 const rear=o.rear,sit=o.sit||0,rest=o.restBlend??(['sleep','rest','moss','nightrest'].includes(k)?1:0);
 const walk=['walk','slow','run','hurry','step','avoid','duck','carry','escort'].includes(k);
 const older=o.stage===1,grow=older?1.055:1;
 const beat=t*(k==='slow'?6:k==='hurry'||k==='run'?11:8)*(older?1:1.12);
 const step=still?0:Math.sin(beat);
 const stride=walk?step:0,breath=still?0:Math.sin(t*2.6+seed);
 const wave=still?0:Math.sin(5*t),groom=k==='groom',rake=ease(o.rakeBlend??+(k==='rake')),swim=ease(o.swimBlend??+(o.swimming||k==='swim'));
 const cycle=still?.47:((o.rakeClock??t)%2)/2;
 const scoop=ease(cycle/.32)*(1-ease((cycle-.74)/.26));
 const pull=ease((cycle-.34)/.4)*(1-ease((cycle-.75)/.25));
 const share=ease(o.shareBlend??+(k==='share')),pour=share*(still?.75:.84+.13*wave);
 const wind=ease(o.windBlend??+(o.madiClip==='wind'||k==='wind'));
 const warm=ease(o.warmBlend??+(o.madiClip==='warmth'||k==='warmth'));
 const open=s==='neolbi'?clamp(o.canopy??(['umbrella','shade'].includes(k)?1:0)):0;
 const sniff=ease(o.sniffBlend??+(o.sniff||k==='sniff'));
 const dip=sniff?sniff*(.7+.26*wave):k==='drink'||k==='feed'?.5+.14*wave:0;
 const head=still?0:(o.leafTilt||0)+(walk?Math.sin(beat-.47)*.052:0)+(groom?.13*Math.sin(t*10):0)+breath*.018;
 const brush=ease(o.brushBlend??+(k==='brush')),pat=brush&&!still&&t%1.6<.9?Math.abs(Math.sin(t*Math.PI/.3)):0;
 const stretch=brush*(.32+pat*.11);
 const seat=clamp(Math.max(sit,rest)),dry=(o.leafState||0)&Leaf.DRY;
 const shy=s==='madi'&&(k==='startle'||o.madiClip==='fold'||rest>.5);
 const move=swim?swim*wave:stride;
 const bend=(o.droop||0)*.085+dip*.14+rake*scoop*.06+seat*.086+warm*.1;
 const bob=still||open?0:Math.abs(stride)*4+breath*1.25+swim*wave*5;
 const fold=s==='superbum'?clamp(o.huddle||0):0;
 const unitX=m[0]/256,unitY=m[1]/256;
 c.save();c.translate(627,1065.9);c.scale(unitX,unitY);c.translate(-128,-250);
 // Feet touch the original sole even while the chest settles to sit or sleep.
 const reveal=s!=='madi'||walk||warm||wind||o.tap;
 if(reveal&&!rear)for(const d of [-1,1]){
  const x=128+m[2]*d,amount=(k==='held'?step:move)*d;
  c.save();o.tap?.(c,d,x,250,212);
  c.translate(x,212-Math.max(0,amount)*10);c.rotate(amount*(k==='held'?.46:older?.21:.17));
  const fw=s==='neolbi'?29:s==='bonbon'?24:34;
  c.drawImage(body,4,1,40,47,-fw/2,-22,fw,62);c.restore();
 }
 const lean=open?0:stride*.024+dip*.11-warm*.14+pour*.08*(o.side||1)+
   (k==='held'?.04*step:0)+brush*(.115+.072*pat);
 c.translate(128,250-bob);c.rotate(lean);
 c.scale(1+bend*.23,1-bend);c.translate(-128,-250);
 c.translate(0,-5+13*seat);
 // Invert only our own torso pose. Camera zoom, device DPI and mirroring
 // have already been factored out by interact().
 function localPoint(a){
  const x=a.x*1254/unitX,y=a.y*1254/unitY+bob;
  return {x:128+(x*Math.cos(lean)+y*Math.sin(lean))/(1+bend*.23),
   y:255-13*seat+(y*Math.cos(lean)-x*Math.sin(lean))/(1-bend)};
 }
 const aim=o.aim&&localPoint(o.aim);
 const touch=brush&&aim?{x:bound(aim.x-8*(1-pat),196,412),y:bound(aim.y-7*(1-pat),-65,182)}:null;
 const leaf=(i,angle=0,x=128,y=94,sx=1,sy=1,amount=0)=>{
  c.save();if(fold)pivot(c,128,127,0,1-.16*fold,1-.17*fold);
  if(older){const f=mix(grow,1,Math.max(rake,brush,open,reach?.reach||0));pivot(c,128,110,0,f,f);}
  pivot(c,x,y,angle,sx,sy);
  blade(c,part(atlas,i+1),o.leafState||0,o.snow||0,amount);c.restore();
 };
 if(s==='neolbi')leaf(0,open?0:head*.54,126,72,1-.29*open,1-.04*open);
 if(['ridley','madi','superbum'].includes(s))leaf(0,head*.54+pour*.15*(o.side||1));
 if(s==='bonbon'||s==='bosong'){
  const mist=o.mist==null?0:still?.6:Math.sin(clamp(o.mist/4)*Math.PI);
  const fan=mist*.43+dip*.3+(groom?.11:0);
  leaf(0,head-fan,118,95);leaf(1,head+fan*(1+.15*wave),140,91);
 }
 c.save();c.globalAlpha*=o.bodyAlpha??1;
 c.drawImage(body,0,48,192,144,0,64,256,192);
 c.restore();
 if(!rear&&m[8])for(const d of [-1,1]){
  const lift=groom&&d===1?65+wave*14:swim?swim*(22+Math.sin(t*5-.65)*d*24):k==='splash'?18+wave*d*22:
    brush&&d===1?brush*(92+pat*22):o.antWatch?.side===d?o.antWatch.wave*36:dip*19;
  const target=o.hands?.[d===1?1:0];
  let x=target?128+target.x*1254/48/unitX:128+d*m[8]+(d===1?brush*(28+12*pat):0);
  let y=target?250+target.y*1254/48/unitY:196-lift;
  if(!target&&touch&&d===1){
   const f=bound(102/Math.max(1,Math.hypot(touch.x-164,touch.y-76)),.38,.93);
   x=mix(206,mix(164,touch.x,f),brush);
   y=mix(196,mix(76,touch.y,f)+12,brush);
  }else if(!target&&sniff){
   const paw=sniff*(.5+.5*d*wave);
   x+=d*paw*17;y+=paw*68;
  }else if(!target&&swim)x+=d*swim*(10+8*Math.cos(t*5));
  c.save();
  if(target||touch&&d===1||sniff||lift>30||swim||k==='splash'){
   const dx=x-(128+d*(m[8]-14)),dy=y-176,length=Math.hypot(dx,dy);
   c.translate(x,y);c.rotate(-Math.atan2(dx,dy));
   c.drawImage(body,52,0,40,48,-10,-length-9,20,length+16);
  }else c.translate(x,y);
  c.rotate(d*(-.39+move*.33));
  c.drawImage(body,52,0,40,48,-12,-16,26,34);c.restore();
 }
 if(!rear&&!shy)face(c,s,m,t,rest>.45?'sleepy':o.ladyGuest?.smile?'happy':o.expression,seed,still,a.coatInk);
 cover?.();
 if(rear)pivot(c,128,98,0,1.015,1.085);
 const local=fn=>{
  c.save();c.translate(128,250);c.scale(1254/48/unitX,1254/48/unitY);fn(c);c.restore();
 };
 const tilt=head+(dry?.045:0);
 switch(s){
 case 'neolbi':{
  const im=part(atlas,2);
  if(!open)pivot(c,98,106,tilt+(k==='greet'||k==='hoodnod'?.09*(1+wave):rest*.09));
  if(!(open&&o.deferFront&&o.onHood?.(c.getTransform(),im)))
   hood(c,im,{...o,open,time:t});
  break;
 }
 case 'jureong':{
  leaf(1,head*.34);
  // Extend along the ground toward this tick's selected leaf, then bring
  // the tip back to the pile. Very distant leaves stay on their game path.
  const outward=aim?bound(Math.abs(aim.x-128),155,269):206;
  const inward=aim?bound(Math.abs(o.aim.goal||0)*1254/unitX,107,162):112;
  const amount=rake*(.54+.46*scoop);
  const destination=mix(outward,inward,pull);
  const height=bound(aim?.y??263,218,265);
  const sx=mix(1,destination/(107+64*amount),rake);
  const sy=mix(1,(mix(192,height-14,scoop)-89)/(57+82*amount),rake);
  leaf(0,tilt*.36*(1-rake),129,89,sx,sy,amount);
  leaf(2,head*.43,115,80);
  if(o.windLeaf)local(o.windLeaf);
  break;
 }
 case 'ridley':
  leaf(1,tilt*.55);
  c.save();
  if(touch){
   // Aim the curled frond, with its painted tip (204,86), at the actual
   // near leaf. Preserve the cross section instead of scaling the whole pet.
   const dx=touch.x-164,dy=touch.y-76;
   c.translate(164,76);c.rotate(mix(tilt,Math.atan2(dy,dx)-Math.atan2(10,40),brush));
   c.rotate(Math.atan2(10,40));c.scale(mix(1,Math.hypot(dx,dy)/Math.hypot(40,10),brush),1);
   c.rotate(-Math.atan2(10,40));c.translate(-164,-76);
  }else pivot(c,162,77,tilt+.62*stretch,1+stretch*1.65,1+stretch);
  leaf(2);c.restore();
  if(pat>.8&&brush>.85){
   const x=touch?.x??244,y=touch?.y??89;
   c.fillStyle='#efcc77';dot(c,x+7,y-9,4);dot(c,x+15,y-17,2.7);
  }
  break;
 case 'bonbon':{
  const pulse=still||o.mist==null?0:Math.sin(clamp((o.mist-.16)/3.76)*Math.PI);
  leaf(2,tilt+(o.ladyGuest?.tilt||0)-pulse*.09,115,96,1+pulse*.05,1);
  if(pulse>.04){
   c.save();c.globalAlpha*=pulse*.88;c.fillStyle='#d2eddf';
   for(const d of [-1,1])dot(c,129+d*(60+32*pulse),50-25*pulse,4,5);
   c.restore();
  }
  if(o.ladyGuest)local(ctx=>o.ladyGuest.draw(ctx));
  break;
 }
 case 'bosong':
  leaf(2,tilt*.7+dip*.1);break;
 case 'duri':{
  leaf(0,head*.6);leaf(1,tilt*.44);
  const down=reach?.reach||0,point=o.packagePoint&&localPoint(o.packagePoint);
  const dx=point?bound(point.x-177,-60,153):30,dy=point?bound(point.y-133,80,153):123;
  const turn=down?Math.atan2(dy,dx)-Math.atan2(72,49):0;
  const angle=head*.62+mix(reach?.turn||0,turn,down),extend=mix(1,Math.hypot(dx,dy)/87,down);
  const axis=Math.atan2(72,49);
  c.save();c.translate(177,92);c.rotate(angle+axis);c.scale(extend,1);c.rotate(-axis);c.translate(-177,-92);
  leaf(2);
  if(reach?.held&&a.willinckiiBundle){
   c.globalAlpha*=reach.held;c.translate(226,164);c.rotate(axis);c.scale(1/extend,1);c.rotate(-axis);
   c.rotate(-angle*.94);
   c.drawImage(a.willinckiiBundle,-40,-5,80,51);
  }
  c.restore();break;
 }
 case 'superbum':{
  const side=o.side||1,fill=clamp(o.water||0);
  if(o.rainGesture){
   c.save();c.translate(128,70+o.rainGesture.dip*.5);c.scale(.53,.53);c.translate(-238,-155);
   o.rainGesture.draw(c,c.getTransform());c.restore();
  }
  if(fill>.01||k==='collect'||share){
   c.save();if(fold)pivot(c,128,127,0,1-.16*fold,1-.17*fold);
   pivot(c,128,90,side*pour*.16);
   c.fillStyle='rgba(138,197,191,.88)';dot(c,128,77,53+fill*16,6+8*fill);
   c.fillStyle='#e9f6dc';dot(c,110+wave*15,74,13,1.8);
   if(pour){
    c.globalAlpha*=share;const x=128+side*64;c.lineCap='round';c.strokeStyle='#92ced0';
    const r=-side*pour*.16,dx=(aim?.x??(x+side*82))-128,dy=(aim?.y??155)-90;
    const endX=aim?128+dx*Math.cos(r)-dy*Math.sin(r):x+side*82;
    const endY=aim?90+dy*Math.cos(r)+dx*Math.sin(r):158+wave*6;
    const u=ease(share*1.35),cx=x+side*bound(Math.abs(endX-x)*.55,18,78),cy=Math.min(62,endY-22);
    const tx=mix(mix(x,cx,u),mix(cx,endX,u),u),ty=mix(mix(77,cy,u),mix(cy,endY,u),u);
    c.beginPath();c.moveTo(x,77);c.quadraticCurveTo(mix(x,cx,u),mix(77,cy,u),tx,ty);c.lineWidth=5;c.stroke();
    dot(c,tx,ty+2+wave*2,3,4);
   }
   c.restore();
  }
  leaf(1,head*.36+pour*.07*side);leaf(2,head*.36+pour*.07*side);
  break;
 }
 case 'maria':{
  const stroke=swim?swim*(.43+.32*wave):k==='splash'?.27+.18*wave:0;
  leaf(0,head*.54-stroke*.23);leaf(1,head*.54+stroke*.23);
  leaf(2,tilt*.5+stroke,123,102);leaf(3,tilt*.5-stroke,138,102);
  break;
 }
 case 'madi':{
  const t0=o.madiAge??t;
  const peek=o.madiClip==='peek'&&!still?16*Math.sin(Math.PI*clamp(t0/1.9)):0;
  const gust=still?0:Math.sin(7*t0)*wind;
  const lift=wind||warm?wind*21+13*gust+warm*(10+3*breath):shy?-29:walk?6:peek;
  if(warm){
   c.save();c.globalAlpha*=warm*.6;c.fillStyle='#f4c882';
   dot(c,58,228,30+breath*3,9);dot(c,58,222,15,6);c.restore();
  }
  c.translate(-10*wind, -lift);leaf(1,tilt*.42+.12*gust-.11*warm,122,150,1+.06*wind,1);
  break;
 }
 }
 c.restore();
}
return Object.freeze({files,has,draw,hood,interact,perches,rakeTarget});
});
