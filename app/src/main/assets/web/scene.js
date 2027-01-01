'use strict';
const LANDSCAPE_OVERLAP=36;
// World views queue rooted plants. Standalone art previews can draw immediately.
function plantAt(layers,at,paintMeadow){
 if(layers)layers.push({at,paintMeadow});
 else paintMeadow();
}
function paintGrowth(p){
 const small=p.species==='ridley'||p.species==='bonbon'||p.species==='dico';
 return Forest.Shelter.growth(p)*(small?1.14:1);
}
const LAKE_LIFE_SPRITES=['strider','snail','snail-tuck','eggs','tadpole','frog','frogswim','nymph','dragonfly','beetle','medaka','larva','pupa','mosquito'];
// 연잎 아래로 지나가는 생물. 소금쟁이는 수면에 있지만 잎과 꽃을 밟고 지나가 보이지 않게 여기에 둔다.
const LAKE_UNDER=new Set(['eggs','tadpole','beetle','medaka','larva','pupa','strider']);
const LAKE_JOURNAL_KIND={'snail-tuck':'snail',eggs:'frog',tadpole:'frog',frogswim:'frog',nymph:'dragonfly',pupa:'larva',mosquito:'larva'};
const LAKE_JOURNAL_RANK={eggs:0,tadpole:1,frogswim:2,frog:3,nymph:0,dragonfly:1,pupa:0,mosquito:1};
const LAKE_LIFE_SIZE={strider:16,snail:13,eggs:18,tadpole:9,frog:18,nymph:16,dragonfly:26,beetle:13,medaka:11,larva:8,pupa:9,mosquito:12};
const LAKE_FLOOR={x0:1.05,y0:-.25,x1:3.3,y1:1.25};
const WIND_MEADOW_WASHES=[
 [.88,2.54,.63,.24,'161,180,168',.25],[1.51,2.62,.53,.23,'151,177,164',.26],
 [2.02,2.79,.51,.17,'163,183,163',.20],[2.65,2.97,.92,.22,'199,211,188',.22],
 [.84,3.16,1.03,.32,'214,198,145',.24],[2.08,3.27,1.06,.33,'215,196,139',.27],
 [2.94,3.53,.87,.41,'211,188,122',.21],[.63,3.91,1.06,.54,'191,178,119',.25],
 [1.74,4.10,1.08,.58,'217,193,126',.22],[2.82,4.52,1.13,.55,'196,180,115',.27],
 [.79,4.80,1.28,.45,'210,186,117',.24],

];
// Match each rear sprite's visible silhouette to its front-facing seated rig.
const SHELF_REAR_SCALE={ridley:.98,bonbon:.66,neolbi:.885,bosong:.91,jureong:.875,duri:.95,superbum:.95,maria:.90,dico:.90};
const SHELF_REAR_SNOW={ridley:[94,32],bonbon:[73,34],neolbi:[66,48],bosong:[85,34],jureong:[95,39],superbum:[37,58],maria:[80,40],dico:[94,40]};
const shelfTurnWidth=turn=>turn>0&&turn<1?1-.54*Math.sin(turn*Math.PI):1;
// Widest visible half of each grown sitting rig, including its leaves, in world pixels.
const SHELF_HALF_WIDTH={ridley:16,bonbon:23,neolbi:32,bosong:9,jureong:23,duri:26,superbum:41,maria:20,dico:12,madi:38};
const overlapsView=(view,x0,y0,x1,y1)=>!view||x1>=view.x0&&x0<=view.x1&&y1>=view.y0&&y0<=view.y1;
const seasonAmount=(cal,season)=>!cal?0:cal.id===season?cal.blend:cal.prev===season?1-cal.blend:0;
const outsideSegment=(q,a,b,margin)=>q<Math.min(a,b)-margin||q>Math.max(a,b)+margin;
// From the northern fern bed to the southern meadow, leave an open sweep beside the lake.
const OUTER_SCENERY={
 north:{
  washes:[[.21,-.29,111,40,.14],[.44,-.42,150,48,.06],[2.52,-.32,140,48,.027]],
  ferns:[[-.02,-.30,4,38,.64],[.15,-.29,5,76,.96],[.29,-.35,2,46,.77],
   [.35,-.405,4,25,.44],[.51,-.31,6,32,.51]],
  stones:[[.22,-.275,0,20,.75]]
 },
 south:{
  washes:[],ferns:[],
  stones:[[.28,1.70,0,32,.75],[.49,1.78,1,23,.56],[2.83,1.52,0,31,.66]]
 }
};
const GRASS_TOUCH=.026,GRASS_RECOVERY=1.05;
const WET_GRASS_TOUCH=.064,WET_GRASS_EFFECT=1.60;
const PRINT_LIFE=60,PRINT_REPLAY_LIFE=30,PRINT_SNOW_FILL=2.8;
const TRACK_REACH=.015,TRACK_COOLDOWN=14;
const GROUND_STEPS=new Set(['walk','slow','hurry','run','duck','avoid','step']);
const ICE_SLIP_LENGTH=1.4;
const friendPoseSeed=id=>[...id].reduce((n,x)=>n+x.charCodeAt(0),0)%47/10;
const LEAF_TOUCH=.026,LEAF_SETTLE=.42,FISH_LOOK_RANGE=.205;
const CROWN_PETAL_END=2.65,PETAL_PASS_END=2.22;
const softBeat=(age,on,off,edge)=>gentle((age-on)/edge)*(1-gentle((age-off)/edge));
const gentle=u=>{const a=Math.max(0,Math.min(1,u));return a*a*(3-2*a);};
function wetGrassAmount(s){
 const rainEnd=s.weather.lastRainEnd,age=s.worldTick-rainEnd;
 if(s.settings.reducedMotion||!Number.isFinite(rainEnd)||rainEnd<0||age<3||s.environment.storm||
  s.weather.kind==='rain'||s.weather.kind==='snow'||s.weather.wind>=50||
  Forest.Environment.precipitation(s,'rain')>.06||Forest.Environment.precipitation(s,'snow')>.02)return 0;
 return 1-gentle((age-24)/(s.weather.kind==='sun'?40:62));
}
function meadowLiquidShape(p){
 const amount=p.water/p.capacity,spread=.34+.66*Math.sqrt(amount);
 // Match the painted liquid core, inside the softer edge of its padded tile.
 return {amount,spread,rx:p.rx*spread*104/128,ry:p.ry*spread*36/56};
}
function meadowLiquidLanding(landing,pools){
 for(const p of pools){
  const shape=meadowLiquidShape(p);
  if(shape.amount>.025&&Math.hypot((landing.x-p.x)/shape.rx,(landing.y-p.y)/shape.ry)<.95)return {p,...shape};
 }
 return null;
}
function wetGrassDrop(plant,width,height,w,h,touch,i,pools){
 const side=touch.side;
 const tip={x:plant.x+(side*(.23+.08*i)*width+side*.10*height)/w,
  y:plant.y-height*(i?.62:.82)/h};
 let landing={x:tip.x+side*(i?.018:.040),y:plant.y+(i?.015:-.009)};
 if(i===0&&!meadowLiquidLanding(landing,pools)){
  // A long frond on the bank can carry a bead over the rim as it springs back.
  let closest=.066,target=null;
  for(const p of pools){
   const shape=meadowLiquidShape(p);
   if(shape.amount<=.025)continue;
   const dx=landing.x-p.x,dy=landing.y-p.y,d=Math.hypot(dx/shape.rx,dy/shape.ry);
   const rim={x:p.x+dx*.87/d,y:p.y+dy*.87/d};
   const distance=Forest.Space.distance(landing,rim);
   if(distance<closest){closest=distance;target=rim;}
  }
  if(target)landing=target;
 }
 return {tip,landing};
}
const reedStem=art=>art?Math.min(36,art.width*.63):36;
const pileSeed=p=>+p.id.slice(5)||1;
const pileCount=p=>Math.ceil(p.O-1e-6);
const pileRadius=p=>(.03+.02*Math.min(1,(p.O+p.U)/12))*(p.kind?1:.78+(pileSeed(p)*13%23)*.019);
const pileLeafKey=(p,k)=>p.id+':'+k;
const samePile=(hit,p,count)=>hit?.pileX===p.x&&hit.pileY===p.y&&hit.born===p.born&&hit.count===count;
function pileLeaf(k,count,seed,radius,natural){
 if(natural){
  const hash=(seed*37+k*17+k*k*13)%31;
  const angle=k*2.399+seed*1.7+hash*.053,rad=radius*(.22+.93*(k+.4)/count)*(.72+hash*.014);
  const x=Math.cos(angle)*rad;
  return {dx:x,dy:Math.sin(angle)*rad*.46+x*((seed*7%11)-5)*.05-radius*.21,rot:seed*.8+hash*.53,art:k+seed};
 }
 const angle=k*2.399+seed*1.7,rad=Math.sqrt((k+.5)/count)*radius;
 return {dx:Math.cos(angle)*rad,dy:(Math.sin(angle)*rad*.45-(count-k)/count*radius*.5),rot:angle*1.3,art:k+seed};
}
const RAIN_STEPS=[[.48,-1],[1.45,1],[2.48,-1]];
const SPRING_STEPS=[[.52,-1],[1.52,1]],SPRING_PLAY_SECONDS=3.15;
const WATER_GESTURES={
 ridley:{spring:[[.43,-1],[1.08,1],[1.77,-1]],rain:[[.48,-1],[1.16,1],[1.92,-1]],ring:.76,drop:.73},
 neolbi:{spring:[[.91,1]],rain:[[.57,-1],[1.83,1]],ring:1.31,drop:.63},
 maria:{spring:[[.58,-1],[1.41,1]],rain:[[.46,-1],[1.48,1]],ring:1.06,drop:1.15},
};
const DEFAULT_WATER_GESTURE={spring:SPRING_STEPS,rain:RAIN_STEPS,ring:1,drop:1};
const waterGesture=p=>WATER_GESTURES[p.species]??DEFAULT_WATER_GESTURE;
const SNOW_SHED_AT=.5;
// Leaf edge, release delay, fall time, and size relative to the friend.
const SNOW_CLUMPS=[[-1,0,.30,.034],[.86,.044,.28,.043],[-.46,.085,.26,.024]];
const RAIN_GESTURES={
 ridley:{crown:[0,-.56],width:.18,shake:.075,tap:.47,step:1},
 bonbon:{crown:[.01,-.57],width:.14,shake:.06,tap:.51,step:.82},
 neolbi:{crown:[.02,-.50],width:.22,shake:.043,tap:.57,step:.66},
 bosong:{crown:[-.02,-.59],width:.16,shake:.08,tap:.44,step:.97},
 jureong:{crown:[0,-.57],width:.19,shake:.083,tap:.42,step:1.1},
 duri:{crown:[-.01,-.60],width:.17,shake:.056,tap:.54,step:.78},
 superbum:{crown:[.025,-.64],width:.18,shake:.04,tap:.58,step:.66},
 maria:{crown:[.02,-.52],width:.15,shake:.066,tap:.46,step:.90},
 dico:{crown:[.01,-.58],width:.16,shake:.069,tap:.49,step:.87},
 madi:{crown:[.03,-.56],width:.15,shake:.049,tap:.55,step:.72},
};
const rainGesture=p=>RAIN_GESTURES[p.species]??RAIN_GESTURES.ridley;
const dialogueRest=p=>(p.stroll?.view||p.stroll?.cool)&&p.stroll.arrivedAt!=null||p.motion?.hangout;
const rainPoolDrying=(s,rain=Forest.Environment.precipitation(s,'rain'))=>s.weather.kind==='rain'?0:1-Math.min(1,rain/.22);
const rainBankY=(foot,y,high)=>y+Math.max(-high*.54,Math.min(high*.54,foot-y));
function rainStep(age,beats,strength){
 for(const [beat,side] of beats){
  const t=age-beat;
  if(t<-.37||t>.40)continue;
  const reach=gentle((t+.37)/.33)*(1-gentle((t-.08)/.32));
  const lift=t<0?Math.sin(Math.PI*gentle((t+.37)/.37)):
   t>.075?Math.sin(Math.PI*gentle((t-.075)/.325))*.42:0;
  const press=gentle((t+.09)/.09)*(1-gentle(t/.26));
  const lean=.45*reach+.55*press;
  return {side,reach,lift:lift*strength,press:press*strength,lean:lean*strength};
 }
 return null;
}
function rainContact(pos,size,foot,pool,bank,w,h,passing,spring){
 const x=pos.x*w,y=pos.y*h,shape=pool&&ForestSurfaces.rainPoolSize(pool,w);
 if(spring){
  const {cx,cy,g,level}=spring,range=g*(.55+.45*Math.sqrt(level))*23;
  const reach=Math.max(-range,Math.min(range,x+foot*size*.13-cx));
  return {x:cx+reach,y:cy+g*(4.6+(1-level)*4.5)};
 }
 if(passing||!shape)return {x:x+(passing?0:foot*size*.14),y};
 const px=pool.point.x*w,py=pool.point.y*h;
 if(!bank)return {x:Math.max(px-shape.wide*.78,Math.min(px+shape.wide*.78,x+foot*size*.14)),y:py+shape.high*.10};
 const sy=rainBankY(y,py,shape.high),depth=(sy-py)/shape.high;
 return {x:px+bank*shape.wide*Math.min(.73,Math.sqrt(.76**2-depth**2)),y:sy};
}
function positionRainFoot(ctx,side,active,x,y,joint,target,amount){
 if(side!==active||!amount)return;
 const m=ctx.getTransform(),d=m.a*m.d-m.b*m.c;
 if(Math.abs(d)<1e-10)return;
 const tx=target.x-m.e,ty=target.y-m.f;
 const dx=((m.d*tx-m.c*ty)/d-x)*amount;
 const dy=((m.a*ty-m.b*tx)/d-y)*amount;
 const height=Math.max(1,y-joint),bend=dx/height;
 // Keep the leg root behind the original body while the tip meets the surface.
 const stretch=Math.max(-.70,Math.min(1.1,dy/height));
 ctx.transform(1,0,bend,1+stretch,-bend*joint,-stretch*joint);
}
// An after-rain drop has one trajectory and one landing. The water is a read-only surface.
function treeDraining(s,time){
 const since=time-s.weather.lastRainEnd;
 return !s.settings.reducedMotion&&s.weather.lastRainEnd>=0&&s.weather.kind!=='rain'&&s.weather.kind!=='snow'&&
  since>=6&&since<=57&&!s.environment.storm&&s.weather.wind<56&&Forest.Environment.precipitation(s,'rain')<=.12;
}
function treeDrainFrame(s,trees,pools,w,h,time,view){
 if(!treeDraining(s,time))return {air:[],hits:[]};
 const rain=Forest.Environment.precipitation(s,'rain'),since=time-s.weather.lastRainEnd;
 const T=Forest.Trees,W=Forest.World,air=[],hits=[];
 const wet=pools.map(pool=>({pool,shape:ForestSurfaces.rainPoolPaint(pool,w,1-Math.min(1,rain/.22))}))
  .filter(({shape})=>shape.water>.08);
 for(const tree of trees){
  if(T.stage(tree)<1||air.length+hits.length>=5)continue;
  const shape=T.visual(tree),span=shape.width*.43;
  if(!overlapsView(view,tree.x-span,tree.y-shape.height,tree.x+span,tree.y+.12))continue;
  const index=T.number(tree.id)+(T.kind(tree.id)==='cherry'?6:0),interval=3.75+(index%5)*.37;
  const phase=(since-6+index*.71)%interval,fall=.68,bead=.51,ripple=.67;
  if(phase>bead+fall+ripple)continue;
  const course=Math.floor((since-6+index*.71)/interval);
  const fallbackX=tree.x+T.direction(tree)*shape.width*(course%2===0?-.27:.29);
  const nearest=wet.reduce((best,spot)=>{
   const {x,y}=spot.pool.point;
   if(Math.abs(x-tree.x)>span||y<tree.y-shape.height*.20||y>tree.y+.14)return best;
   const d=Forest.Space.distance(tree,spot.pool.point);
   return !best||d<best.d?{...spot,d}:best;
  },null);
  const pool=nearest?.pool,rx=nearest?.shape.wide??0,ry=nearest?.shape.high??0;
  const landing=pool?{x:pool.point.x+((index%3)-1)*rx*.23/w,y:pool.point.y+((course%3)-1)*ry*.18/h}:
   {x:fallbackX,y:tree.y+.018};
  if(!W.inside(s,landing)||W.inWater(s,landing)||Forest.Shelter.cover(s,landing))continue;
  const wind=.005*(s.weather.wind/45)*Math.cos(s.weather.wind_dir||0);
  const tip={x:landing.x-wind,y:tree.y-shape.height*(.49+(index%3)*.069)};
  if(landing.y-tip.y<.06)continue;
  const alpha=1-gentle((since-34)/23);
  if(phase<bead+fall){
   const u=Math.max(0,(phase-bead)/fall),forming=Math.min(1,phase/bead);
   air.push({x:(tip.x+wind*u)*w,y:(tip.y+(landing.y-tip.y)*u*u)*h,forming,running:u>0,alpha});
  }else{
   hits.push({id:pool?.id,pool,point:landing,drip:true,age:phase-bead-fall,
    tick:time-(phase-bead-fall),fraction:0,seconds:ripple,alpha});
  }
 }
 return {air,hits};
}
const MIST_PARTS=Object.freeze([[-1,0,.9],[1,.15,1],[0,-.25,.7],[-.6,.3,.6],[.6,.35,.6]]);   // 1.2.7 엘리시 물안개 숨결: [side, rise, size] of each cloud
// The small stone's foot and the seated adult rigs' foot offsets, in crevice atlas pixels.
const CREVICE_REST_BASE=352;
const CREVICE_REST_FOOT=Object.freeze({ridley:16,bonbon:6,neolbi:22,bosong:9,jureong:7,duri:16,superbum:40,maria:6,dico:17,madi:6});
// Blanket bounds in the adult rig's local pixels.
const PERCH_COVER=Object.freeze({
 ridley:[-17,-14,35,24],bonbon:[-15,-19,32,29],bosong:[-11,-12,23,21],
 duri:[-15,-14,31,24],jureong:[-23,-13,48,23],neolbi:[-25,-22,51,34],
 superbum:[-21,-23,43,37],maria:[-15,-16,31,25],dico:[-13,-20,28,33]
});
// Root in the 1254-unit rig, capsule width, rotation, and vertical fit.
const SPORE_SAC_CROWN=Object.freeze({
 ridley:[548,455,276,-.43,.91],bonbon:[690,490,266,-.16,.90],neolbi:[615,-138,361,.32,1],
 bosong:[640,435,242,-.04,.88],jureong:[582,555,300,.86,.95],duri:[612,-67,319,.29,.94],
 superbum:[627,124,374,.89,.95],maria:[646,378,268,.83,.93],dico:[627,710,255,.57,.87],
 madi:[540,577,314,.78,.90]
});
const SPORE_VISUAL_SECONDS=8;
// Take only leafy tips above the forks in the original 320 x 224 painting.
// One set of soft-edged brushes per source cell, shared by the five trees.
const cherryBrushes=new WeakMap();
function cherryTips(source,cell){
 if(!cherryBrushes.has(source))cherryBrushes.set(source,[]);
 const brushes=cherryBrushes.get(source);
 if(brushes[cell])return brushes[cell];
 const crop=(x,y,rx,ry)=>{
  const paper=ForestEffects.canvas(2*rx,2*ry),g=paper.getContext('2d');
  g.drawImage(source,cell%2*320+x-rx,Math.floor(cell/2)*224+y-ry,2*rx,2*ry,0,0,2*rx,2*ry);
  g.globalCompositeOperation='destination-in';g.translate(rx,ry);g.scale(rx,ry);
  const edge=g.createRadialGradient(0,0,.67,0,0,1);
  edge.addColorStop(0,'#fff');edge.addColorStop(1,'#fff0');
  g.fillStyle=edge;g.fillRect(-1,-1,2,2);
  return paper;
 };
 return brushes[cell]=[crop(56,100,46,23),crop(131,50,54,25),crop(265,83,44,24),
  crop(183,30,41,21),crop(158,94,34,17),crop(102,66,34,18)];
}
// Source, centre, signed width scale, height scale, rotation. The last spray
// hangs in front. Leave the main fork and the friends' seats in open air.
const CHERRY_CROWNS={
 'cherry-1':[[2,88,80,-1.24,1.08,-.19],[1,167,77,1.12,1.14,-.17],[3,138,37,.91,1,-.19],
  [5,97,108,-1.31,1.05,-.12],[2,249,65,.99,.82,.26],[1,84,109,-1.12,1.13,-.21]],
 'cherry-2':[[2,100,73,-1,1.2,-.21],[0,187,72,1.31,1.15,-.12],[4,213,102,1.19,1.17,.09],
  [3,126,39,-1.04,1,.22],[1,247,87,-1.05,1.1,.33]],
 'cherry-3':[[0,74,78,1.07,.99,.01],[2,129,91,-1.31,1.14,.07],[1,214,70,-1.32,1.08,.1],
  [4,76,126,-1.38,1.04,-.33],[5,59,111,1.22,1.21,-.14],[2,257,98,1,.85,-.04],
  [3,104,55,-1.17,1.12,-.04],[0,179,75,-1.25,1.05,-.22],[1,118,100,1.15,1.01,-.16]],
 'cherry-4':[[3,94,76,1.21,1.12,-.29],[1,147,83,-1.32,1.18,-.18],[2,235,71,1,1.16,.16],
  [0,233,94,-1.16,.91,.48],[3,180,100,-1.16,1.1,-.16]],
 'cherry-5':[[2,246,69,1,.98,.13],[0,176,68,1.22,1.17,-.17],[0,89,80,1.16,.93,-.28],
  [1,232,86,-.98,.94,.04],[3,118,105,.89,.99,-.34],[2,179,60,-1.04,1.04,.08]]
};
function cherryCrown(sc,id,source,stage,cell){
 // No foliage on bare branches or unopened buds.
 if(!id||cell===3&&id!=='cherry-2'||stage==='budding'||cell===2&&stage==='late'||
    source.width!==640||source.height!==448||!globalThis.ForestEffects?.canvas)return source;
 // Two sheets per tree at most. Early and late never share a seasonal
 // blend in the same cell. Retire a superseded sheet instead of painting
 // over a cell that might still be waiting in the wind worker queue.
 const cache=sc.cherryCrowns??=new Map(),key=id+(stage==='main'?'':'-edge');
 let sheet=cache.get(key);
 if(sheet?.cells[cell]===source)return sheet.atlas;
 if(!sheet||sheet.cells[cell]){
  sheet={atlas:ForestEffects.canvas(640,448),cells:[]};
  cache.set(key,sheet);
 }
 const {atlas,cells}=sheet;
 const x=cell%2*320,y=Math.floor(cell/2)*224,c=atlas.getContext('2d');
 if(cell===3){
  // The second cherry has a low spur visible only in winter. Trace the
  // gap around the outer twig in both registered bare and snowy paintings.
  // Its heel sits behind the trunk, well inside the painted fork.
  c.save();c.translate(x+145,y+162);c.rotate(-.14);c.scale(.92,.94);c.translate(-221,-108);
  c.beginPath();c.moveTo(221,98);c.lineTo(234,96);c.lineTo(246,93);
  c.lineTo(265,92);c.lineTo(275,82);c.lineTo(311,82);c.lineTo(311,131);
  c.lineTo(221,131);c.closePath();c.clip();
  c.drawImage(source,x,y,320,224,0,0,320,224);c.restore();
  c.drawImage(source,x,y,320,224,x,y,320,224);
  cells[cell]=source;return atlas;
 }
 const full=cell===0?(stage==='early'?.17:stage==='late'?.58:.9):cell===2?.84:1;
 const brushes=cherryTips(source,cell);
 c.save();c.translate(x,y);c.beginPath();c.rect(0,0,320,224);c.clip();c.clearRect(0,0,320,224);
 const spray=([index,u,v,sx,sy,turn])=>{
  const paper=brushes[index];
  c.save();c.translate(u,v);c.rotate(turn);c.scale(sx,sy);
  c.drawImage(paper,-paper.width/2,-paper.height/2);c.restore();
 };
 const arms=CHERRY_CROWNS[id];
 c.globalAlpha=full*.90;
 for(let i=0;i<arms.length-1;i++)spray(arms[i]);
 c.globalCompositeOperation='source-atop';
 c.fillStyle=['#9f5c60','#43633e','#955232'][cell];c.globalAlpha=.25;c.fillRect(0,0,320,164);
 c.globalCompositeOperation='source-over';c.globalAlpha=1;
 c.drawImage(source,x,y,320,224,0,0,320,224);
 c.globalAlpha=full*.79;spray(arms[arms.length-1]);
 // A translucent glaze cools only the lower leaves, preserving the original
 // highlights at the tips and the ink of the trunk below the fork.
 if(cell===1){
  const wash=c.createLinearGradient(0,13,0,151);
  wash.addColorStop(0,'#fff4a990');wash.addColorStop(.31,'#f8ef9e23');
  wash.addColorStop(.38,'#edf19400');wash.addColorStop(.67,'#234d3655');wash.addColorStop(1,'#234d3600');
  c.globalCompositeOperation='source-atop';c.fillStyle=wash;c.globalAlpha=.86;c.fillRect(0,0,320,151);
 }
 c.restore();cells[cell]=source;return atlas;
}
// Loose canopy washes in the same warm ink as the roots.
const TREE_SHADOWS=Object.freeze({
 cherry:{crown:[[.30,.49,.20,.23,.66],[.57,.54,.25,.20,.82],[.73,.62,.16,.19,.36]],opacity:.17},
 zelkova:{crown:[[.27,.52,.24,.24,.64],[.50,.45,.29,.23,.92],[.74,.49,.24,.22,.64]],opacity:.21},
 willow:{crown:[[.40,.37,.18,.23,.79],[.55,.61,.20,.26,.80],[.69,.70,.15,.19,.44]],opacity:.18}
});
const BAMBOO_UNDERSTORY_CELL=320;
const BAMBOO_UNDERSTORY_ROOT=278/320;
const BAMBOO_SOIL_SOUTH=-.10;
// Art pass: pull only the entry fringe toward the moss forest, leaving the deep grove in place.
const BAMBOO_ENTRANCE_BLEND=-1.56;
function bambooFloorPaintY(y){
 const {NORTH_PATH,BAMBOO_ADVANCE}=Forest.World;
 const yPaint=y+.10*gentle((y-BAMBOO_ENTRANCE_BLEND)/(NORTH_PATH.y0-BAMBOO_ENTRANCE_BLEND));
 return yPaint+BAMBOO_ADVANCE*(1-.29*gentle((yPaint+1.15)/1.27));
}
function crossfadeBambooSoils(ink,image,groveTop,pixelsPerUnit){
 const {width,height}=image;
 const row=y=>Math.round((y-groveTop)*pixelsPerUnit);
 const north=row(-1.12);
 const tail=height-north;
 const softness=Math.round(pixelsPerUnit*.078),pad=softness*3;
 const padded=ForestEffects.canvas(width+2*pad,tail);
 const source=padded.getContext('2d');
 source.drawImage(image,0,north,width,tail,pad,0,width,tail);
 source.drawImage(image,0,north,1,tail,0,0,pad,tail);
 source.drawImage(image,width-1,north,1,tail,width+pad,0,pad,tail);
 const blurred=ForestEffects.canvas(width+2*pad,tail);
 const soft=blurred.getContext('2d',{willReadFrequently:true});
 soft.filter='blur('+softness+'px)';
 soft.drawImage(padded,0,0);
 soft.filter='none';
 const fine=ink.getImageData(0,north,width,tail);
 const wash=soft.getImageData(pad,0,width,tail);
 const hash=(x,y,seed)=>{
  let n=Math.imul(x,0x6d2b79f5)^Math.imul(y,0x45d9f3b)^seed;
  n=Math.imul(n^(n>>>16),0x45d9f3b);
  return ((n^(n>>>16))>>>0)/2147483648-1;
 };
 const raw=fine.data,diffuse=wash.data;
 // 1.3.228: 네 겹의 결(field)은 화소마다 격자 값을 열여섯 번 새로 뽑았다. 한 줄에서는 세로 격자가 같으므로 줄마다
 // 격자 값을 한 번씩만 뽑아 두고 같은 식으로 섞는다(같은 값, 같은 계산 순서).
 const LAYERS=[[3.25,0,1.8,1.65,3,19],[8.2,0,-1,4.2,1,502],[29,10.4,0,16,0,731],[79,-6,0,62,0,883]];   // x 배율, y가 x에 주는 몫, x 더하기, y 배율, y 더하기, 씨앗
 const rows=LAYERS.map(()=>({ix0:0,u:0,top:new Float64Array(0),bottom:new Float64Array(0)}));
 const value=[0,0,0,0];
 for(let r=0;r<tail;r++){
  const y=groveTop+(north+r)/pixelsPerUnit;
  for(let l=0;l<4;l++){
   const [kx,ky,ox,sy,oy,seed]=LAYERS[l],row=rows[l],fy=y*sy+oy,iy=Math.floor(fy);
   const lo=ky*y+ox,hi=kx+ky*y+ox,ix0=Math.floor(Math.min(lo,hi))-1,n=Math.floor(Math.max(lo,hi))+3-ix0;
   if(row.top.length<n){row.top=new Float64Array(n);row.bottom=new Float64Array(n);}
   row.ix0=ix0;row.u=gentle(fy-iy);
   for(let k=0;k<n;k++){row.top[k]=hash(ix0+k,iy,seed);row.bottom[k]=hash(ix0+k,iy+1,seed);}
  }
  // 이 셋은 줄마다 같다
  const glaze=.83*gentle((y+1.02)/.54),carry=.16*gentle((y+.74)/.48),sourceRow=Math.max(0,r-Math.round(carry*pixelsPerUnit));
  for(let c=0;c<width;c++){
   const x=c/(width-1);
   for(let l=0;l<4;l++){
    const L=LAYERS[l],row=rows[l],fx=l<2?x*L[0]+L[2]:x*L[0]+y*L[1],ix=Math.floor(fx),t=gentle(fx-ix),k=ix-row.ix0,u=row.u;
    const top=row.top[k]*(1-t)+row.top[k+1]*t,bottom=row.bottom[k]*(1-t)+row.bottom[k+1]*t;
    value[l]=top*(1-u)+bottom*u;
   }
   const drift=.16*value[0]+.08*value[1];
   const threads=.026*value[2]+.012*value[3];
   const fade=1-gentle((y-drift-threads+.80)/1.10);
   const i=4*(r*width+c),j=4*(sourceRow*width+c);
   const paper=(1-glaze)*raw[i+3];
   const pigment=glaze*diffuse[j+3];
   const alpha=paper+pigment;
   if(alpha<1){raw[i+3]=0;continue;}
   for(let k=0;k<3;k++)raw[i+k]=(paper*raw[i+k]+pigment*diffuse[j+k])/alpha;
   raw[i+3]=fade*alpha;
  }
 }
 ink.putImageData(fine,0,north);
}
function bambooDepthSite(p){
 const {BAMBOO_BAND:b,NORTH_PATH:n}=Forest.World;
 return p.x>=b.x0&&p.x<=b.x1&&p.y>=b.y0&&p.y<n.y1;
}
function snowLandscapeBounds(s){
 const W=Forest.World,bounds=W.bounds(s);
 return W.areaOpen(s,'lower')?{...W.MAP_SIDES,y0:W.BAMBOO_BAND.y0,y1:bounds.y1}:bounds;
}
const bambooSeasonCache=new WeakMap(),culmInkBands=new WeakMap(),fernCells=new WeakMap();
const bambooSeasonColor={
 spring:{plants:[3,12,-3,1.13]},
 summer:{plants:[-19,-10,-7,1.24]},
 autumn:{plants:[12,7,-4,1.13],culm:[-16,-6,-8,1.26],golden:[18,3,-14,1.27]},
 winter:{plants:[-10,-3,7,.84]}
};
function bambooSeasonImage(image,season,part,ink=false,scene=null){
 if(!image?.width||!image.height||typeof document==='undefined'||!bambooSeasonColor[season])return image;
 // Originals live for the lifetime of the page, so a WeakMap keyed by
 // those originals alone never releases tinted crowns after leaving the grove.
 const stem=!!scene;
 const bank=stem?(scene.groveStems??=new WeakMap()):bambooSeasonCache;
 if(stem)scene.groveArtAt=scene.last;
 let cache=bank.get(image);
 if(!cache){cache=new Map();bank.set(image,cache);}
 const key=season+'-'+part;
 if(cache.has(key))return cache.get(key);
 const art=document.createElement('canvas');
 art.width=image.width;
 art.height=image.height;
 // This one read is for the tint. The retained canvas is a live draw source
 // on every frame, including full-size crowns and the 960px fern atlas.
 const c=art.getContext('2d',{willReadFrequently:false});
 c.drawImage(image,0,0,art.width,art.height);
 const pixels=c.getImageData(0,0,art.width,art.height);
 const [red,green,blue,saturation]=bambooSeasonColor[season][part];
 const d=pixels.data;
 // Record the nontransparent span of each 32-row band while tinting.
 // This keeps empty crown margins out of the moving close-up without extra draws.
 const bands=stem?new Int32Array(2*Math.ceil(art.height/32)):null;
 const stride=art.width;
 const span=BAMBOO_UNDERSTORY_CELL;
 const cells=!stem&&stride===3*span&&art.height===2*span?
  Array.from({length:6},()=>[stride,art.height,0,0]):null;
 if(bands)for(let i=0;i<bands.length;i+=2)bands[i]=stride;
 for(let i=0;i<d.length;i+=4){
  if(d[i+3]===0)continue;
  if(bands){
   const x=(i>>>2)%stride,j=2*Math.floor(i/(128*stride));
   if(x<bands[j])bands[j]=x;
   if(x>=bands[j+1])bands[j+1]=x+1;
  }
  if(cells){
   const x=(i>>>2)%stride,y=Math.floor((i>>>2)/stride);
   const box=cells[3*Math.floor(y/span)+Math.floor(x/span)];
   if(x<box[0])box[0]=x;
   if(y<box[1])box[1]=y;
   if(x>=box[2])box[2]=x+1;
   if(y>=box[3])box[3]=y+1;
  }
  const r=d[i],g=d[i+1],b=d[i+2],l=.26*r+.61*g+.13*b;
  const amount=.39+.61*gentle((g-r+21)/32);
  d[i]=r+amount*(red+(r-l)*(saturation-1));
  d[i+1]=g+amount*(green+(g-l)*(saturation-1));
  d[i+2]=b+amount*(blue+(b-l)*(saturation-1));
  // The new pale washes need the same contrast as the original ink. Only on a seasonal cache miss.
  if(ink){
   d[i]=d[i]*.86+l*.14-10;d[i+1]=d[i+1]*.78+l*.22-13;d[i+2]=d[i+2]*.82+l*.18-2;
   d[i+3]*=1.26;
  }
 }
 if(bands)culmInkBands.set(art,bands);
 if(cells)fernCells.set(art,cells);
 c.putImageData(pixels,0,0);
 if(cache.size>=2)cache.delete(cache.keys().next().value);
 cache.set(key,art);
 return art;
}

// One root per divided bamboo. A single shared crown can also carry a
// low side branch. Both shapes retain the original stem and pick mask.
const leafySingles=new WeakMap();
function branchedCulm(source){
 let image=leafySingles.get(source);
 if(image)return image;
 const w=source.width,h=source.height;
 image=ForestEffects.canvas(w,h);
 const c=image.getContext('2d');
 c.drawImage(source,0,0);
 c.translate(w*.5,h*.47);c.scale(-.72,.72);
 c.drawImage(source,w*.52,0,w*.48,h*.22,0,-h*.18,w*.48,h*.22);
 leafySingles.set(source,image);
 return image;
}
// Art, mature height, width factor and lean. Reflection pivots at the foot.
const shootLooks=[
 [0,.311,.91,-.038],[1,.345,.94,.043],[2,.354,.91,-.025],
 [1,.308,1.02,-.065],[2,.332,.97,.07],[0,.369,.87,.036],
 [2,.324,1.01,-.056],[0,.295,.98,.044],[1,.363,.95,.02],
 [0,.343,.91,-.019],[1,.326,.9,.053],[2,.371,.86,-.048]
];
// Picking and snow masks still use the original art at wide zoom.
const distantCulms=new WeakMap();
function distantCulm(art){
 if(typeof document==='undefined'||!(art.width>210))return art;
 let tile=distantCulms.get(art);
 if(!tile){
  tile=ForestEffects.canvas(192,Math.round(192*art.height/art.width));
  tile.getContext('2d').drawImage(art,0,0,tile.width,tile.height);
  distantCulms.set(art,tile);
 }
 return tile;
}
// The six old forest sprites have a translucent duplicate fringe below the
// stems. Keep their painted detail but pin the solid crown to its real root.
const forestFronds=new WeakMap();
function rootedFern(source,fern,season){
 if(!globalThis.ForestEffects?.canvas)return source;
 const prior=forestFronds.get(source);
 if(prior&&prior.season===season)return prior.image;
 const w=source.width,h=source.height;
 const image=ForestEffects.canvas(w,h),c=image.getContext('2d');
 const root=[0,.80,.87,.82,.74,.88,.82][fern]??.85;
 const shift=Math.round((1-root)*h*.69);
 c.drawImage(source,0,shift);
 c.globalCompositeOperation='destination-in';
 c.drawImage(source,0,shift);
 const feather=c.createLinearGradient(0,h*.76,0,h);
 feather.addColorStop(0,'#fff');feather.addColorStop(.57,'#ffffffd2');feather.addColorStop(1,'#ffffff00');
 c.fillStyle=feather;c.fillRect(0,0,w,h);
 if(season!=='winter'){
  const autumn=season==='autumn',spring=season==='spring';
  c.globalCompositeOperation='source-atop';
  const ink=c.createLinearGradient(0,shift,0,h);
  ink.addColorStop(0,autumn?'#b0884030':spring?'#9ea8515c':'#88a3626a');
  ink.addColorStop(.55,autumn?'#9763305e':spring?'#78924785':'#58825c8d');
  ink.addColorStop(1,autumn?'#7045259c':'#4e7553bd');
  c.fillStyle=ink;c.fillRect(0,0,w,h);
 }
 forestFronds.set(source,{season,image});return image;
}
// The six border paintings repeat their own reflection. For selectable crowns
// combine two different fronds on one pivot. Reuse the brush across gardens.
const mossFans=new WeakMap();
function mossFan(ink,key){
 let fans=mossFans.get(ink);
 if(!fans)mossFans.set(ink,fans=[]);
 const i=key%9;
 if(fans[i])return fans[i];
 const image=ForestEffects.canvas(224,224),g=image.getContext('2d');
 const tall=i%3,spread=Math.floor(i/3);
 function frond(art,width,height,tilt,flip){
  g.save();g.translate(112,216);g.rotate(tilt);g.scale(flip?-1:1,1);
  g.drawImage(art,-width/2,-height*.868,width,height);
  g.restore();
 }
 frond(tall===1?ink.broad:ink.fine,155+spread*19,145+18*tall,-.32-.09*spread,true);
 frond(tall===2?ink.fine:ink.broad,184+16*tall,237-16*spread,.06+.12*tall,false);
 return fans[i]=image;
}
const dryFernCells=new WeakMap();
function dryFernCell(art,cell,span){
 let cells=dryFernCells.get(art);
 if(!cells){cells=new Map();dryFernCells.set(art,cells);}
 if(cells.has(cell))return cells.get(cell);
 const image=ForestEffects.canvas(span,span),ctx=image.getContext('2d',{willReadFrequently:true});
 ctx.drawImage(art,cell%3*span,Math.floor(cell/3)*span,span,span,0,0,span,span);
 const pixels=ctx.getImageData(0,0,span,span),d=pixels.data;
 for(let i=0;i<d.length;i+=4){
  if(!d[i+3])continue;
  const light=d[i]*.26+d[i+1]*.61+d[i+2]*.13;
  d[i]=light*.91+26;d[i+1]=light*.83+14;d[i+2]=light*.64+11;
 }
 ctx.putImageData(pixels,0,0);
 cells.set(cell,image);
 return image;
}

function bambooLeafSprite(paper,edge,vein){
 const canvas=ForestEffects.canvas(84,29);
 const ctx=canvas.getContext('2d');
 const pigment=ctx.createLinearGradient(10,8,74,21);
 pigment.addColorStop(0,edge);
 pigment.addColorStop(.44,paper);
 pigment.addColorStop(1,edge);
 ctx.fillStyle=pigment;
 ctx.beginPath();
 ctx.moveTo(3,21);
 ctx.bezierCurveTo(20,10,33,3,56,5);
 ctx.quadraticCurveTo(69,6,81,11);
 ctx.bezierCurveTo(62,10,53,21,27,23);
 ctx.quadraticCurveTo(13,24,3,21);
 ctx.fill();
 ctx.strokeStyle=vein;
 ctx.lineWidth=1.2;
 ctx.beginPath();
 ctx.moveTo(3,22);
 ctx.quadraticCurveTo(42,15,76,11);
 ctx.stroke();
 ctx.globalAlpha=.24;
 for(let i=0;i<14;i++){
  ctx.fillStyle=i%3===0?vein:edge;
  ctx.fillRect(13+(i*17)%53,9+(i*7)%12,1+(i&1),.75);
 }
 return canvas;
}

function bambooLeafMark(c,art,x,y,size,angle,width,opacity){
 c.save();
 c.globalAlpha*=opacity;
 c.translate(x,y);
 c.rotate(angle);
 c.scale(1,width);
 c.drawImage(art,-size/2,-size*.16,size,size*.32);
 c.restore();
}
// Rub a little farther into the pile each time. The contact beat drives the
// leaves, grounded shadow and intact character, including its resting crown.
function brookPush(age,layer){
 return gentle((age-(layer===0?.83:.67))/(layer===2?.64:.49));
}
function clearingPose(phase,age,side,layer,size,unit){
 if(phase==='look'){
  const peer=gentle(age/.66)-gentle((age-1.01)/.17),hop=Math.sin(Math.PI*Math.min(1,Math.max(0,(age-1.04)/.48)));
  const back=gentle((age-1.03)/.31)-gentle((age-1.64)/.57);
  const near=gentle((age-1.74)/.57)-gentle((age-2.63)/.37);
  return {side,lean:peer*.21-back*.18+near*.26,dx:peer*58-back*185+near*112,
   dy:-hop*191+near*38+52*Math.sin(Math.PI*gentle((age-1.49)/.26)),
   expression:age<1.03?'focused':age<1.68?'surprised':'happy'};
 }
 // Keep the hip at the same world-space contact point for buds and adults.
 // Between strokes take a short step back rather than returning to the start.
 const push=brookPush(age,layer),settle=gentle((age-1.35)/.63);
 const approach=gentle((age-(layer===0?.48:.13))/(layer===0?.35:.54));
 const rest=layer===0?0:layer===1?5:8,finish=layer===0?5:layer===1?8:0;
 const press=approach*(1-settle),rub=Math.sin(push*Math.PI);
 const start=6+layer*3-Math.max(0,size/unit-34)*.18;
 const travel=(rest+(start-rest)*approach+push*(layer===2?7:6))*(1-settle)+finish*settle;
 const lean=-press*(.14+.11*rub)+.08*Math.sin(2*Math.PI*push);
 return {side,lean,dx:travel*unit*1254/size,dy:-22*rub-28*Math.sin(Math.PI*settle),
  squash:1-.065*press-.048*rub,expression:age<1.35?'focused':'happy'};
}
class ForestScene {
 // fern clumps on the new ground (world units; the garden is 0..1): x, y, sprite, size, mirrored. Decoration only.
 // 0.8.0 사계절: seasonal pictures of the fern frame, the fern clumps and the leaf-shade plant (tools/build-season-art.py,
 // from the original pixels). Summer uses the original picture. The first 120 s of a season cross-fade from the last one.
 // 0.8.1: the same seasonal palette also on the object atlas (moss, rocks, crevice, litter), the shelter, the leaf-shade
 // ground and the spring's stone basin; the paper background never changes. Season props (sprouts, fallen maple and ginkgo
 // leaves, snow drifts, plum petals) are drawn by seasonProps / seasonFall below.
 static PROPS=['sprout-1','sprout-2','blossom','cherry-1','cherry-2','cherry-pile','bloom-1','bloom-2','bloom-3','maple-1','maple-2','ginkgo-1','ginkgo-2','snow-1','snow-2'];
 static seasonFiles(){const o={},file={frame:'frame',shadePlant:'shade-plant',terrain:'terrain',shelterArt:'shelter-art',springArt:'spring-art',shadeGround:'shade-ground'};for(let i=1;i<=6;i++)file['fern'+i]='fern-'+i;for(const [k,f] of Object.entries(file))for(const se of ['spring','autumn','winter'])o[k+'_'+se]='assets/forest/seasons/'+f+'-'+se+'.png';
  for(const se of ['spring','autumn','winter'])o['basin_'+se]='assets/forest/seasons/garden-dry-'+se+'.jpg';for(const n of ForestScene.PROPS)o['prop_'+n]='assets/forest/seasons/props/'+n+'.png';
   for(const tree of ['zelkova','cherry','willow'])for(const stage of ['early','late'])
   o[tree+'Seasons_'+stage]='assets/forest/seasons/'+tree+'-seasons-'+stage+'.webp';
  o['prop_lake-green-leaf']='assets/forest/species/ellisii-leaf.png';
  for(const [key,name] of Object.entries({terrain:'terrain',shelterArt:'shelter-art',shadePlant:'shade-plant',springArt:'spring-art'}))
   o[key+'_springBase']='assets/forest/seasons/'+name+'-spring-base.webp';
  o.treeGrowth='assets/forest/seasons/tree-growth-readable.webp';
  o.fernFronds='assets/forest/ferns/fronds.webp';
  o.cherrySeasons_budding='assets/forest/seasons/cherry-seasons-budding.webp';
  o.southCherryBloom='assets/forest/seasons/cherry-bloom.webp';
  o.lakeFloorThaw='assets/forest/lake/lake-floor-early-spring.webp';
  o.meadowPlants='assets/forest/meadow-plants.webp';
  {const P=globalThis.ForestBambooPlacement;
   if(P){
    o.bambooFloor=P.TERRAIN_DIR+'north-bamboo-floor-summer.webp';
    for(const season of ['spring','autumn','winter'])
     o['bambooFloor_'+season]=P.TERRAIN_DIR+'north-bamboo-floor-'+season+'.webp';
    o.bambooUnderstory=P.SPRITE_DIR+'north-bamboo-understory.webp';
    o.bambooSpringBed=P.SPRITE_DIR+'bamboo-spring-bed.webp';
    o.bambooSpringTube=P.SPRITE_DIR+'bamboo-spring-tube.webp';
    o.bambooDecor=Forest.BambooDecor.ART;
    o.bambooPebbles=Forest.BambooDecor.spec(Forest.BambooDecor.PEBBLES).art;
    for(const id of ['bamboo-leaf-eaves','bamboo-rock-bench'])o[id]=P.SPRITE_DIR+id+'.webp';
    const names=new Set([...Object.keys(Forest.BambooGrove?.VARIANTS??{}),'bamboo-pair.webp','bamboo-arc.webp',...P.objects.map(q=>q.a),...P.shoots.map(q=>q.a),...P.ground.map(q=>q.a),
     P.neighbors.stick.a,P.neighbors.mouse.a,Forest.BambooLife.DUDEOGI_ART.a,Forest.BambooLife.DUDEOGI_ART.sleepAsset,'bamboo-single-dry.webp','bamboo-young.webp']);
    for(const a of names)o['bambooArt_'+a]=P.SPRITE_DIR+a;
    const D=globalThis.ForestBambooDecay;
    if(D)for(const a of [...D.stages.map(q=>q.a),D.fall.a,D.decay.a])o['bambooDecay_'+a]=D.DIR+a;
   }}
  o.meadowStonework=Forest.BambooDecor.spec(Forest.BambooDecor.GRAVEL).art;
  o.meadowFurnishings=Forest.BambooDecor.meadowCatalog['meadow-decor-asters'].art;
  o.meadowFurniture=Forest.BambooDecor.spec(Forest.BambooDecor.ROOF).art;
  o.meadowWallStones='assets/forest/regions/wind-meadow/decor/dry-stones.webp';
  o.windMeadowGrass='assets/forest/wind-meadow-silvergrass.webp';
  o.windMeadowGrassLow='assets/forest/wind-meadow-silvergrass-low.webp';
  // 겨울 억새(docs/silvergrass-winter): 겨울 군락 둘과 마른 잎·잎더미·삭는 더미·거름 각 세 모양.
  for(const name of ['tuft-high','tuft-low',...['blade','heap','mellow','humus'].flatMap(n=>['a','b','c'].map(v=>n+'-'+v))])
   o['silver_'+name]='assets/forest/regions/wind-meadow/silvergrass-winter/'+name+'.webp';
  o.windMeadowArch='assets/forest/wind-meadow-ruined-arch.webp';
  for(const key of ['wall','steps'])o['fortress-'+key]='assets/forest/fortress-'+key+'.webp';
  o.windMeadowBunting='assets/forest/wind-meadow-bunting.webp';
  o.windMeadowLizard='assets/forest/wind-meadow-lizard-rig.webp';
  o.meadowGobi='assets/forest/gobi-watercolor.png';
  o.reedSeasons='assets/forest/seasons/reed-seasons.webp';
  o.reedShell='assets/forest/lake/dragonfly-shell.webp';
  const creek=globalThis.ForestCreekNeighbors;
  if(creek){
   o.southernWatercolor='assets/forest/southern-watercolor.webp';
   for(const name of ['pebble','river-stone','mossy-stone'])o['bank_'+name]='assets/forest/forage/'+name+'.png';
   for(const id of Object.keys(creek.CATALOG))if(!creek.isSeat(id))o[id]=creek.artPath(id);
   o.riverSnailTuck='assets/forest/creek-neighbors/river-snail-tuck.webp';
  }
  o.mendingBody='assets/forest/creatures/mending-spider.png';
  o.firefly='assets/forest/creatures/firefly.png';
  o.meadowButterfly='assets/forest/creatures/butterfly.png';
  o.meadowCaterpillar='assets/forest/creatures/butterfly-larva.png';
  o.meadowChrysalis='assets/forest/creatures/butterfly-chrysalis.png';
  o.meadowCricket='assets/forest/creatures/cricket.png';
  const south=globalThis.ForestSouthNeighbors;
  if(south){
   for(const kind of Object.keys(south.SPECIES))o[south.sightingId(kind)]=south.imagePath(kind);
   o.squirrelClimb=south.CLIMB_ART;o.landSnailTuck='assets/forest/south-neighbors/land-snail-tuck.png';
  }
  o.carp='assets/forest/lake/life-carp.png';o.catfish='assets/forest/lake/life-catfish.png';
  o.shoreBird='assets/forest/lake/life-shore-bird.webp';
  o.duckweed='assets/forest/lake/duckweed.png';
  return o;}
 cal(){const E=typeof ForestEnvironment!=='undefined'?ForestEnvironment:null,s=this.state();return E&&s?.environment?E.calendar(s):null;}
 seasonPicture(name,season,cal){
  const A=this.assets,painted=season==='summer'?A[name]:A[name+'_'+season]||A[name];
  const bare=season==='spring'&&A[name+'_springBase'];
  if(!bare||!painted)return painted;
  const step=Math.max(0,Math.min(8,Math.round(this.springAmt(cal)*8)));
  if(!step)return bare;
  if(step===8)return painted;
  const cache=this.springSurfaceTiles??=new Map(),last=cache.get(name);
  if(last?.step===step)return last.tile;
  // Fresh source identity prevents already-cached wet tiles and shelter mouths from keeping the old color.
  const tile=ForestEffects.canvas(painted.width,painted.height),c=tile.getContext('2d');
  c.globalCompositeOperation='lighter';
  c.globalAlpha=1-step/8;c.drawImage(bare,0,0);
  c.globalAlpha=step/8;c.drawImage(painted,0,0);
  cache.set(name,{step,tile});
  return tile;
 }
 // A whole-picture seasonal swap happens halfway through the season blend.
 sa(name){const c=this.cal();return c?this.seasonPicture(name,c.blend<.5?c.prev:c.id,c):this.assets[name];}
 seasonal(base,draw){const A=this.assets,E=typeof ForestEnvironment!=='undefined'?ForestEnvironment:null,s=this.state(),c=E&&s?.environment?E.calendar(s):null,pick=id=>this.seasonPicture(base,id,c);
  if(!c){if(A[base])draw(A[base]);return;}const cur=pick(c.id);if(c.blend<1){const prev=pick(c.prev);if(prev)draw(prev,c.prev);const g=this.ctx;g.save();g.globalAlpha*=c.blend;if(cur)draw(cur,c.id);g.restore();}else if(cur)draw(cur,c.id);}
 // Spring seedlings use open soil beside each painted footprint so foreground art cannot cut off their leaves.
 bloomSpots(s){
  const W=Forest.World,O=Forest.Objects;
  const feet={rock:[.137,.019],crevice:[.125,.016],moss:[.142,.017],shade:[.089,.023],spring:[.181,.043]};
  const {patches,springs}=Forest.objectDrafts(s,this.preview);
  const sites=[...patches,...springs].flatMap(p=>{
   const id=O.objectId(p),type=O.kindOf(id),foot=feet[type];
   if(!foot)return [];
   const preview=this.objectExpansionPreview;
   const [rx,dy]=foot,scale=preview?.id===(type==='spring'?'spring':id)?preview.scale:O.scale(s,id);
   return [{id,x:p.x,y:p.y,rx:rx*scale,dy:dy*scale}];
  });
  const shelterBounds=(s.shelters?.facilities??[]).map(Forest.Shelter.setupBounds);
  const spots=[];
  for(const [i,p] of sites.entries()){
   const seed=globalThis.ForestSeasonArt?.seed(p.id,45)??((i*7+3)%5)/5;
   const side=seed<.5?-1:1;
   const root=(direction,small)=>{
    const q={x:p.x+direction*(p.rx+.007+(small?.007:0)),y:p.y+p.dy+(small?.007:0),
     size:small?.030:.044,leaf:!small&&seed>.63?2:1,v:1+Math.floor(seed*3),flip:direction<0};
    if(!W.inside(s,q)||W.inWater(s,q)||shelterBounds.some(b=>W.inside(s,q,b)))return false;
    if(sites.some(other=>other!==p&&Math.hypot((q.x-other.x)/(other.rx+.014),(q.y-other.y)/(other.dy+.029))<1))return false;
    spots.push(q);
    return true;
   };
   if(!root(side,false))root(-side,false);
   else if(seed>.68)root(-side,true);
  }
  return spots.sort((a,b)=>a.y-b.y);
 }
 // 0.8.1 가을: fallen leaves lie around each object (user: "떨어진 단풍잎 … 오브젝트들 주위로"): scattered on an ellipse round
 // its foot, a little uneven, the ones at the back half hidden by the object; open ground stays empty.
 leafRing(s){const RING={rock:[.07,.006,.016],crevice:[.068,.008,.016],moss:[.072,.02,.018],shade:[.045,.014,.014],spring:[.085,.034,.02]},o=[];
  for(const [j,p] of [...(s.patches||[]),...Forest.Objects.springs(s).map(z=>({...z,kind:'spring'}))].entries()){const f=RING[p.kind||Forest.Objects.kindOf(p.id)];if(!f)continue;const [rx,dy,ry]=f,n=7+j%3;
   for(let k=0;k<n;k++){const r=(j*37+k*53)%97/97,a=(k+r*.7)/n*Math.PI*2+j,d=.8+.35*((j*13+k*29)%11)/11;o.push({x:p.x+Math.cos(a)*rx*d,y:p.y+dy+Math.sin(a)*ry*d,size:.026+.008*((j+k)%3),v:(j*3+k)%4,rot:a*1.7+k});}}
  return o.sort((a,b)=>a.y-b.y);}
 seasonProp(c,w,h,q,name,amount=1,flat=1){
  const im=this.assets['prop_'+name];
  if(!im||amount<=0)return;
  const scale=q.size*w/Math.max(im.width,im.height);
  c.save();c.globalAlpha*=amount;c.translate(q.x*w,q.y*h);
  c.scale(q.flip?-1:1,flat);
  if(q.rot)c.rotate(q.rot);
  c.drawImage(im,-im.width*scale/2,-im.height*scale*(flat===1?1:.5),im.width*scale,im.height*scale);
  c.restore();
 }
 seasonalGroundInk(){
  if(this.seasonGreenInk)return this.seasonGreenInk;
  const image=ForestEffects.canvas(96,48);
  ForestSurfaces.wash(image.getContext('2d'),48,24,39,18,'135,151,105',1,7.1);
  return (this.seasonGreenInk=image);
 }
 seasonRootSites(s,tree,kind,art){
  const cache=this.seasonRootCache??=new Map(),stored=cache.get(tree.id);
  const {x,y}=tree,lake=Forest.World.areaOpen(s,'lakeshore');
  if(stored&&stored.x===x&&stored.y===y&&stored.lake===lake&&stored.layout===s.layoutRevision&&
     stored.world===s.deviceId&&stored.south===Forest.World.areaOpen(s,'south'))return stored.sites;
  const world=Forest.World;
  const sites=art.groundSites(tree,kind).filter(q=>world.inside(s,q,world.bounds(s))&&!world.inWater(s,q)&&!Forest.Shelter.cover(s,q));
  cache.set(tree.id,{x,y,lake,world:s.deviceId,layout:s.layoutRevision,south:world.areaOpen(s,'south'),sites});
  return sites;
 }
 drawSeasonSoil(c,w,h,s,trees,view,art,cal){
  const green=art?.style(cal,'green')??0;
  if(green<.02)return;
  const plants=(s.patches??[]).filter(p=>Forest.Objects.kindOf(p.id)==='moss');
  const image=this.seasonalGroundInk();
  c.save();this.clipLakeLand(c,s,w,h);c.globalAlpha*=green*.14;
  for(const site of [...trees,...plants]){
   const {x,y}=site,q={x,y:y+.008},kind=Forest.Trees.kind(site.id);
   const scale=kind?Forest.Trees.coverScale(site):1,rx=(kind==='zelkova'?.093:.058)*scale,ry=.019*scale;
   if(!overlapsView(view,x-rx,q.y-ry,x+rx,q.y+ry)||Forest.World.inWater(s,q)||Forest.Shelter.cover(s,q))continue;
   c.drawImage(image,(q.x-rx)*w,(q.y-ry)*h,2*rx*w,2*ry*h);
  }
  c.restore();
 }
 drawThawGround(c,w,h,s,trees,cal,view){
  const art=globalThis.ForestSeasonArt,thaw=art?.thawLandscape(cal)??0;
  if(thaw<.025)return;
  const W=Forest.World,T=Forest.Trees,ink=this.seasonalGroundInk();
  const sites=[...trees,...Forest.Objects.patchesOf(s,'moss')];
  for(const site of sites){
   if(!overlapsView(view,site.x-.15,site.y-.08,site.x+.15,site.y+.07))continue;
   if(T.kind(site.id)&&T.stage(site)<1)continue;
   const seed=art.seed(site.id,103),side=seed<.53?-1:1;
   const size=T.kind(site.id)?T.coverScale(site):1;
   const x=site.x+side*(.075+.022*seed)*size,y=site.y+.019;
   const q={x,y,flip:side<0,size:(.052+.016*seed)*size};
   if(!W.inside(s,q)||W.inWater(s,q)||Forest.Shelter.cover(s,q))continue;
   const snow=ForestEffects.groundSnowAt(this.groundSnowLayer,q);
   const exposed=thaw*(1-gentle((snow-.16)/.48));
   if(exposed<.025)continue;
   c.save();c.globalAlpha*=exposed*.23;
   const rx=.062*size,ry=.018*size;
   c.drawImage(ink,(x-rx)*w,(y-ry)*h,2*rx*w,2*ry*h);c.restore();
   this.seasonProp(c,w,h,q,seed<.55?'sprout-1':'sprout-2',exposed*.88);
   const neighbor={...q,x:x+side*.035*size,y:y-.008,size:q.size*.62,flip:!q.flip};
   if(W.inside(s,neighbor)&&!W.inWater(s,neighbor)&&!Forest.Shelter.cover(s,neighbor)){
    const depth=ForestEffects.groundSnowAt(this.groundSnowLayer,neighbor);
    this.seasonProp(c,w,h,neighbor,'sprout-1',exposed*(1-gentle((depth-.20)/.46))*.58);
   }
  }
 }
 seasonProps(c,w,h,view,trees=[],creekWaterPath){
  this.groundSnowLayer=null;
  this.meadowSnowLayer=null;
  this.snowPrintFrost=0;
  const cal=this.cal();if(!cal)return;
  const s=this.state(),T=Forest.Trees,art=globalThis.ForestSeasonArt;
  const style=(key,fallback)=>art&&Number.isFinite(cal.into)?art.style(cal,key):fallback;
  this.drawSeasonSoil(c,w,h,s,trees,view,art,cal);
  this.drawWornGrass(c,w,h,s,view,cal);
  const winter=seasonAmount(cal,'winter'),spring=seasonAmount(cal,'spring'),autumn=seasonAmount(cal,'autumn');
  this.snowPrintFrost=.48*winter;
  if(winter||cal.id==='spring'){
   const thaw=cal.id==='spring';
   this.snowCover(c,w,h,s,thaw||cal.id==='winter'?1:winter,thaw,creekWaterPath,view);
   if(this.meadowTracks&&this.groundSnowLayer)
    ForestMeadowSeasons.paintTracks(c,this.meadowTracks,w,h,q=>ForestEffects.groundSnowAt(this.groundSnowLayer,q),view);
   if(winter)this.drawPrints(c,w,h,winter,view);
  }
  const thawed=art?.springBloom(s)??1;
  const growth=style('growth',spring),petals=style('petals',0)*(art?.springPetals(s)??1),leaves=style('leaves',autumn);
  for(const q of growth>0?this.bloomSpots(s):[]){
   if(!overlapsView(view,q.x-.06,q.y-.11,q.x+.06,q.y+.014)||Forest.World.inWater(s,q))continue;
   const snow=globalThis.ForestEffects?.groundSnowAt(this.groundSnowLayer,q)??0;
   const exposed=1-gentle((snow-.23)/.44);
   if(!exposed)continue;
   const sprout=Math.min(1,1.8*growth),bloom=art?.ease((growth-.36)/.45)??1;
   this.seasonProp(c,w,h,q,'sprout-'+q.leaf,sprout*(1-bloom)*.58*exposed);
   if(spring)this.seasonProp(c,w,h,q,'bloom-'+q.v,spring*bloom*.90*thawed*exposed);
   this.seasonProp(c,w,h,q,'sprout-'+q.leaf,growth*.47*bloom*(1-spring)*exposed);
  }
  const fallArt=['maple-1','ginkgo-1','maple-2','ginkgo-2'];
  const leafOpacity=q=>art?.ease((leaves-(q.rank??art.seed(q.x+':'+q.y,31))+.15)/.27)??leaves;
  for(const q of leaves>0?this.leafRing(s):[]){
   if(overlapsView(view,q.x-.04,q.y-.03,q.x+.04,q.y+.03)&&!Forest.World.inWater(s,q))this.seasonProp(c,w,h,q,fallArt[q.v],leafOpacity(q)*.82,.6);
  }
  if(art&&(petals||leaves))for(const t of trees){
   const type=T.kind(t.id),bloom=T.blossoms(t),canopy=T.coverScale(t);
   if(!overlapsView(view,t.x-.18,t.y-.08,t.x+.21,t.y+.10))continue;
   if(!leaves&&!bloom)continue;
   for(const source of this.seasonRootSites(s,t,type,art)){
    const q=canopy===1?source:{...source,x:t.x+(source.x-t.x)*canopy,y:t.y+(source.y-t.y)*canopy};
    if(leaves)this.seasonProp(c,w,h,q,fallArt[q.v],leafOpacity(q)*.77*canopy,q.flat);
    if(bloom&&petals)this.seasonProp(c,w,h,{...q,size:q.size*.8},'cherry-'+(q.v%2+1),
     art.ease((petals*bloom-q.rank+.10)/.28)*.77,q.flat);
   }
  }
  this.winterLake(c,w,h,s,cal,view);
 }
 // winter: one continuous snow cover over most of the ground (cached), the paper showing through in thawing patches;
 // paper-white with a faint cool grey wash along its edges, like snow left blank in an ink painting
 // 1.0.2 (user: B): in a winter whose lake stays open (마른 숲 건기) the snow still covers the shore; only the open water of
 // the lake picture shows, cut out with the ice picture's shape (render only, built once)
 openWater(f=this.assets.lakeFloor){
  const ice=this.assets.lakeIce;if(!f||!ice||typeof document==='undefined'||!document.createElement)return f||null;
  this.openWaterCache??=new WeakMap();
  if(!this.openWaterCache.has(f)){
   const cv=document.createElement('canvas');cv.width=f.width;cv.height=f.height;
   const q=cv.getContext('2d');q.drawImage(f,0,0);q.globalCompositeOperation='destination-in';q.drawImage(ice,0,0,f.width,f.height);
   this.openWaterCache.set(f,cv);
  }
  return this.openWaterCache.get(f);
 }
 // The land follows stored snowfall; the lake surface follows its own freezing and thawing clock.
 objectSnowAt(p){
  if(!p)return 0;
  const layer=p.y>=2.62&&this.meadowSnowLayer?this.meadowSnowLayer:this.groundSnowLayer;
  return layer?.art?ForestEffects.snowLoad(layer,p):0;
 }
 // Stone pictures already contain painted snow. Blend that tile only where
 // the ground is actually covered, including lingering spring pockets.
 snowStoneSeason(p,cal){
  if(!this.groundSnowLayer||!cal||cal.id!=='winter'&&cal.id!=='spring')return cal;
  const depth=this.objectSnowAt(p);
  return depth?{id:'winter',prev:cal.id==='spring'?'spring':'autumn',blend:depth}:
   {id:cal.id==='spring'?'spring':'autumn',blend:1};
 }
 snowCover(c,w,h,s,amount,thaw,creekWaterPath,view){
  const cover=this.groundSnowLayer=ForestEffects.groundSnow(c,s,snowLandscapeBounds(s),w,h,thaw);
  if(cover.art&&amount){
   const b=cover.extent;
   c.save();
   this.clipLakeLand(c,s,w,h,b);
   if(creekWaterPath)this.streamPreview.clipToBanks(c,w,h,b,creekWaterPath);
   c.globalAlpha*=amount;
   c.drawImage(cover.art,b.x0*w,b.y0*h,(b.x1-b.x0)*w,(b.y1-b.y0)*h);
   globalThis.ForestRegionalArt?.south?.snow?.(this,c,w,h,s,view,cover);
   c.restore();
  }
  const W=Forest.World;
  if(amount&&cover.settled&&W.areaOpen(s,'meadow')){
   const bounds={...W.MAP_SIDES,y0:2.62,y1:W.SOUTH_SCROLL_END};
   if(overlapsView(view,bounds.x0,bounds.y0,bounds.x1,bounds.y1)){
    const layer=this.meadowSnowLayer=ForestEffects.meadowSnow(c,bounds,w,h,cover.settled);
    if(layer){
     const b=layer.extent;
     c.save();
     if(creekWaterPath)this.streamPreview.clipToBanks(c,w,h,b,creekWaterPath);
     c.globalAlpha*=amount;
     c.drawImage(layer.art,b.x0*w,b.y0*h,(b.x1-b.x0)*w,(b.y1-b.y0)*h);
     c.restore();
    }
   }
  }
  if(creekWaterPath)this.streamPreview.drawSnowBanks(c,w,h,cover,creekWaterPath,amount,view);
 }
 winterLake(c,w,h,s,cal,view){
  const W=Forest.World;
  if(!W.areaOpen(s,'lakeshore')||view&&!W.mayCrossWater(s,view.x0-.10,view.y0-.10,view.x1+.10,view.y1+.10))return;
  const {stage,amount}=W.iceState(s),winter=seasonAmount(cal,'winter'),ice=this.assets.lakeIce;
  if(winter<=0&&amount<=0)return;
  const x=1.05*w,y=-.25*h,dw=2.25*w,dh=1.5*h;
  if(amount===1){
   const paper=ForestEffects.lakePaper(ice);
   if(paper)c.drawImage(paper,x,y,dw,dh);
   if(ice)c.drawImage(ice,x,y,dw,dh);
   globalThis.ForestRegionalArt?.lake?.winterEdge?.(this,c,w,h,1);
   return;
  }
  if(winter>0){
   c.save();c.globalAlpha*=winter;
   const floor=this.lakeFloorFor(cal),paper=ForestEffects.lakePaper(ice),water=this.openWater(floor);
   if(paper)c.drawImage(paper,x,y,dw,dh);
   if(water)c.drawImage(water,x,y,dw,dh);
   this.drawLakeLight(c,w,h,s,false,floor);c.restore();
  }
  const thaw=globalThis.ForestSeasonArt?.thawLandscape(cal)??0;
  const partial=ForestEffects.partialLakeIce(ice,amount,stage==='thawing',thaw);
  if(partial)c.drawImage(partial,x,y,dw,dh);
  if(winter>0)globalThis.ForestRegionalArt?.lake?.winterEdge?.(this,c,w,h,winter);
 }
 snowPrintOpacity(pos,seated=false){
  if(!this.groundSnowLayer)return 1;
  const meadow=this.meadowSnowLayer?ForestEffects.groundSnowAt(this.meadowSnowLayer,pos):0;
  const depth=Math.max(ForestEffects.groundSnowAt(this.groundSnowLayer,pos),meadow);
  const snow=Math.min(1,(depth-.08)*2.4);
  // Steps can scuff the visible winter frost before the first snowfall.
  return Math.max(seated?0:this.snowPrintFrost??0,snow);
 }
 // Winter impressions live with the scene. The simulation keeps its original route and pace.
 footprint(key,pos,p,tread,seated=false){
  const cover=this.snowPrintOpacity(pos,seated);
  if(!cover||seated&&(!this.groundSnowLayer||cover<.35))return;
  this._prints??=[];this._printKeys??=new Set();
  if(this._printKeys.has(key))return;
  this._printKeys.add(key);
  if(this._printKeys.size>600)this._printKeys.delete(this._printKeys.values().next().value);
  const big=['neolbi','superbum'].includes(p.species)?1.4:1;
  const side=(tread??this._prints.length)%2?1:-1;
  this._prints.push({x:pos.x,y:pos.y,side,big,at:this.phase,owner:p.id,tread,seated,snowAt:this.snowPrintfall??0});
  if(this._prints.length>240)this._prints.shift();
 }
 drawPrints(c,w,h,opacity=1,view){
  const trail=this.inspector?.clip?.snowTrail;
  if(this.inspector&&!trail||this.editing||!trail&&!this._prints?.length)return;
  const now=this.phase;
  if(!trail)this._prints=this._prints.filter(q=>now-q.at<PRINT_LIFE);
  const elapsed=trail?this.inspector.time-trail.tick:0,prints=trail?.marks??this._prints;
  c.save();const alpha=c.globalAlpha*opacity;
  for(const [i,q] of prints.entries()){
   if(!overlapsView(view,q.x-.04,q.y-.02,q.x+.04,q.y+.02))continue;
   const age=trail?q.age+elapsed:now-q.at;
   const sincePress=trail?elapsed-trail.duration*(.25+.5*i):now-(q.pressed??-Infinity);
   const snowfall=trail?0:Math.max(0,(this.snowPrintfall??0)-(q.snowAt??0));
   const life=trail?PRINT_REPLAY_LIFE:PRINT_LIFE;
   const remaining=Math.max(0,1-(age+snowfall*PRINT_SNOW_FILL)/life);
   if(!remaining)continue;
   const opacity=remaining**2*(trail?1:this.snowPrintOpacity(q,q.seated));
   if(!opacity)continue;
   const width=1-.42*Math.min(1,snowfall*PRINT_SNOW_FILL/life);
   if(q.seated){
    const x=q.x*w,y=q.y*h+1;
    c.globalAlpha=alpha*opacity;
    ForestSurfaces.wash(c,x,y,9*q.big*width,4.4*q.big,'151,170,181',.37,2.4);
    ForestSurfaces.wash(c,x-.5,y+2.1,7.5*q.big*width,2.3*q.big,'251,251,248',.64,3.1);
    continue;
   }
   const press=sincePress<0?0:Math.max(0,1-sincePress/1.5);
   const x=q.x*w+q.side*2.6*q.big,y=q.y*h+1;
   if(press>0){
    c.globalAlpha=alpha*.24*press*opacity;c.fillStyle='#ffffff';c.beginPath();
    c.ellipse(x-.85,y+.7,2.85*q.big,1.9*q.big,0,0,Math.PI*2);c.fill();
   }
   c.globalAlpha=alpha*(.4+.32*press)*opacity;c.fillStyle='rgb(140,147,152)';c.beginPath();
   c.ellipse(x,y,2.1*q.big*width,1.3*q.big*width,0,0,Math.PI*2);c.fill();
  }
  c.restore();
 }
 resetSnowTrail(s,winter){
  const key=winter?s.deviceId+':'+s.createdAt+':'+s.layoutRevision:null;
  const previous=this.snowTrailTick;this.snowTrailTick=s.worldTick;
  if(this.snowTrailKey!==key||!(previous<=s.worldTick)){
   this.snowTrailKey=key;
   this._prints=[];this._printKeys=new Set();this.snowTrailPlans=new Map();this.snowTrailAfter=new Map();
   this.snowPrintfall=0;this.snowPrintWeather=null;
  }
  if(!winter||this.paused||this.editing){this.snowPrintWeather=null;return;}
  // Keep the snow that fell on each impression even after the weather clears.
  const intensity=Forest.Environment.precipitation(s,'snow'),last=this.snowPrintWeather;
  if(last){
   const seconds=Math.max(0,Math.min(.25,this.phase-last.phase));
   this.snowPrintfall+=seconds*(last.intensity+intensity)/2;
   last.phase=this.phase;last.intensity=intensity;
  }else this.snowPrintWeather={phase:this.phase,intensity};
 }
 findSnowTrail(s,p,contacts){
  const prints=this._prints,space=Forest.Space;
  if(!prints?.length)return null;
  const prior=new Map();
  let best=null,score=Infinity;
  for(const q of prints){
   if(q.owner===p.id||q.tread==null||q.tread>=s.worldTick*2||this.phase-q.at>9||this.snowPrintOpacity(q)<.30)continue;
   const a=prior.get(q.owner);prior.set(q.owner,q);
   if(a?.tread!==q.tread-1)continue;
   const first=space.distance(a,contacts[0]),second=space.distance(q,contacts[1]);
   if(first>TRACK_REACH||second>TRACK_REACH||first+second>=score)continue;
   const dot=(q.x-a.x)*(contacts[1].x-contacts[0].x)+(q.y-a.y)*(contacts[1].y-contacts[0].y)*space.ASPECT**2;
   if(dot<=0)continue;
   if(![a,q].every((mark,i)=>!Forest.World.inWater(s,mark)&&!Forest.World.onIce(s,mark)&&
      space.walkable(s,mark,p.id)&&space.segment(s,contacts[i],mark,p.id)))continue;
   best=[a,q];score=first+second;
  }
  return best;
 }
 winterTread(s,p,pos,fraction,canFollow){
  const m=p.motion,duration=m.duration||1;
  if(m.path?.length!==2||duration<.75)return null;
  const progress=Math.min(1,fraction/duration);
  const plans=this.snowTrailPlans;
  let plan=plans.get(p.id);
  if(plan?.tick!==s.worldTick){
   const [from,to]=m.path;
   const contacts=[.25,.75].map(u=>({x:from.x+(to.x-from.x)*u,y:from.y+(to.y-from.y)*u}));
   const usable=contacts.every(q=>!Forest.World.inWater(s,q)&&!Forest.World.onIce(s,q)&&!Forest.World.inStream(s,q)&&!this.onRock(q));
   const ready=canFollow&&progress<.25&&s.worldTick>=(this.snowTrailAfter.get(p.id)??0);
   const marks=usable&&ready?this.findSnowTrail(s,p,contacts):null;
   plan={tick:s.worldTick,contacts,marks,usable,pressed:0};
   plans.set(p.id,plan);
  }
  if(!plan.usable)return null;
  if(!canFollow)plan.marks=null;
  while(plan.pressed<2&&progress>=(plan.pressed+.5)/2){
   const i=plan.pressed++,mark=plan.marks?.[i],tread=s.worldTick*2+i;
   if(mark){
    mark.pressed=this.phase;
    this.snowTrailAfter.set(p.id,s.worldTick+TRACK_COOLDOWN);
    if(i===1&&this.onSnowTrail){
     this.onSnowTrail({tick:s.worldTick,actor:p.id,leader:mark.owner,duration,contacts:plan.contacts,
      marks:plan.marks.map(({x,y,side,big,tread,at})=>({x,y,side,big,tread,age:Math.max(0,this.phase-at-fraction)}))});
    }
   }else this.footprint(p.id+':'+s.worldTick+':foot:'+i,plan.contacts[i],p,tread);
  }
  return this.snowTreadPose(p,pos,progress,plan.contacts,plan.marks,plan.pressed-1);
 }
 snowTreadPose(p,pos,progress,contacts,marks,contact){
  const step=Math.min(1,Math.floor(progress*2)),mark=marks?.[step];
  if(!mark)return {pos,amount:0,contact};
  const m=p.motion,nominal=contacts[step],amount=Math.sin((progress*2-step)*Math.PI)**2;
  return {pos:{x:pos.x+(mark.x-nominal.x)*amount,y:pos.y+(mark.y-nominal.y)*amount},amount,contact,
   side:Math.sign(m.path[1].x-m.path[0].x)||1};
 }
 // a soft patch of lying snow on open ground: paper-white wash with a faint cool grey ink edge (irregular, 3 lobes)
 snowPatch(c,x,y,r,i){c.save();for(let k=0;k<3;k++){const ox=Math.cos(i*1.7+k*2.1)*r*.45,oy=Math.sin(i*2.3+k*1.3)*r*.12,rr=r*(.55+.25*((i+k)%3)/2),g=c.createRadialGradient(x+ox,y+oy,0,x+ox,y+oy,rr);g.addColorStop(0,'rgba(251,251,248,.92)');g.addColorStop(.72,'rgba(246,247,245,.78)');g.addColorStop(.9,'rgba(200,206,210,.22)');g.addColorStop(1,'rgba(200,206,210,0)');c.save();c.translate(x+ox,y+oy);c.scale(1,.34);c.translate(-x-ox,-y-oy);c.fillStyle=g;c.beginPath();c.arc(x+ox,y+oy,rr,0,Math.PI*2);c.fill();c.restore();}c.restore();}
 petalsFromBranch(c,base){
  const s=this.state(),sp=ForestEffects.airbornePetals(s,this.cal()),art=globalThis.ForestSeasonArt;
  if(!art||s.settings.reducedMotion||sp<=0)return;
  const cam=this.camera,t=this.phase||0,scale=cam.scale;
  const viewH=cam.visibleHeight,wind=s.weather.wind||0,heading=Math.cos(s.weather.wind_dir||0);
  const moss=ForestEffects.windRegions(s).find(zone=>zone.id==='moss');
  if(!moss)return;
  c.save();c.setTransform(base);
  for(const tree of Forest.Trees.active(s)){
   if(!ForestEffects.windWeight(moss,tree.x,tree.y))continue;
   const blossom=Forest.Trees.blossoms(tree);
   if(!blossom)continue;
   const info=Forest.Trees.visual(tree);
   const pos=cam.screen({x:tree.x,y:tree.y-info.height*.76});
   if(pos.x<-105||pos.x>this.vw+105||pos.y>viewH||pos.y<-130)continue;
   for(let i=0;i<Math.ceil(3*blossom);i++){
    const im=this.assets['prop_cherry-'+(i%2+1)];if(!im)continue;
    const seed=art.seed(tree.id,91+i),life=6+seed*6,run=t/life+seed,u=run-Math.floor(run);
    const x=pos.x+((seed-.5)*Math.min(95,info.width*this.w*.59)+(13+wind*1.55)*u*heading+Math.sin(t*1.15+i)*7)*scale;
    const y=pos.y+(84*u*u+23*u)*scale;
    const foot=cam.world(x,y),land=ForestEffects.windWeight(moss,foot.x,foot.y);
    if(land<=.005)continue;
    const k=(3.7+seed*2.5)*scale/Math.max(im.width,im.height);
    c.save();c.globalAlpha*=land*sp*Math.sqrt(blossom)*art.ease(u/.09)*art.ease((1-u)/.18)*.83;
    c.translate(x,y);c.rotate(t*.80+i);c.scale(1,.55+.45*Math.abs(Math.cos(t*1.42+i)));
    c.drawImage(im,-im.width*k/2,-im.height*k/2,im.width*k,im.height*k);c.restore();
   }
  }
  c.restore();
 }
 // The original breeze is a screen-space pass. A leaf keeps its path through a border
 // and only its art changes with the ground below it.
 classicWind(c,base,w,h,s,cal){
  if(!cal||s.settings.reducedMotion)return;
  const W=Forest.World,forest=W.REGIONS.forest,band=W.BAMBOO_BAND;
  const north=W.areaOpen(s,'lower'),zones=ForestEffects.windRegions(s);
  const mossZone=zones[0],meadowZone=zones.find(zone=>zone.id==='meadow');
  const blend=(a,b,value)=>gentle((value-a)/(b-a));
  const northMix=y=>north?blend(band.y1-.04,forest.y0+.035,y):+(y>=forest.y0);
  // Carry the forest's wind through the open creek. Use the same ramp in reverse
  // as the meadow's north edge so the two sprites share one uninterrupted flight.
  const east=W.areaOpen(s,'lakeshore')?W.REGIONS.lakeshore.x1:forest.x1;
  const southEdge=W.areaOpen(s,'south')?W.viewBounds(s).y1:forest.y1;
  const meadowStart=meadowZone?.y0??southEdge-.07;
  const meadowFull=meadowZone?meadowStart+meadowZone.north:southEdge;
  const mossWeight=(x,y)=>x>=forest.x0&&x<=east?
   northMix(y)*(1-blend(meadowStart,meadowFull,y)):0;
  const bambooWeight=(x,y)=>north&&x>=band.x0&&x<=band.x1&&y>=band.y0?1-northMix(y):0;
  const rain=ForestEnvironment.precipitation(s,'rain')||0,wind=s.weather?.wind||0,t=this.phase||0;
  const autumn=seasonAmount(cal,'autumn');
  const petalTime=ForestEffects.airbornePetals(s,cal);
  const blossom=petalTime>0?Math.max(0,...Forest.Trees.active(s).filter(q=>
   W.areaContains(s,q)&&ForestEffects.windWeight(mossZone,q.x,q.y)>0).map(Forest.Trees.blossoms)):0;
  const spring=petalTime*blossom;
  const amount=Math.max(spring,autumn);
  const foliage=spring>0?0:1-autumn;
  const winter=seasonAmount(cal,'winter');
  const mossArt=spring>=autumn?['cherry-1','cherry-2']:['maple-1','ginkgo-1','maple-2','ginkgo-2'];
  const dry=cal.id==='winter',fall=cal.id==='autumn';
  const bambooArt=dry?'bamboo-dry':fall?'bamboo-ochre':'bamboo-green';
  const meadowArt=dry?'grass-winter-fluff':fall?'grass-fluff':'grass-green';
  const art=globalThis.ForestRegionWindArt;
  const camera=this.camera,assets=this.assets;
  const sample=ForestEffects.classicGustFrame(this.vw,camera.visibleHeight,t,rain,wind);
  c.save();c.setTransform(base);
  for(const gust of sample){
   const point=camera.world(gust.x,gust.y);
   const mw=mossWeight(point.x,point.y);
   if(mw>0&&amount>0){
    const im=assets['prop_'+mossArt[Math.floor(gust.variant*mossArt.length)]];
    if(im){
     const size=(spring>=autumn?8:10)+gust.size*5,k=size/Math.max(im.width,im.height);
     c.save();c.globalAlpha*=amount*.9*mw;c.translate(gust.x,gust.y);c.rotate(gust.angle);
     c.scale(1,gust.squash);
     c.drawImage(im,-im.width*k/2,-im.height*k/2,im.width*k,im.height*k);c.restore();
    }
   }
   if(!art)continue;
   const plain=.9*mw*foliage;
   if(plain>0){
    const size=10+gust.size*5;
    if(winter<1)
     art.paint(c,assets,'moss-green',gust.x,gust.y,size,gust.angle,gust.squash,plain*(1-winter),gust.i);
    if(winter>0)
     art.paint(c,assets,'moss-dry',gust.x,gust.y,size,gust.angle,gust.squash,plain*winter,gust.i);
   }
   const bw=bambooWeight(point.x,point.y);
   const gw=meadowZone?ForestEffects.windWeight(meadowZone,point.x,point.y):0;
   if(bw>0)
    art.paint(c,assets,bambooArt,gust.x,gust.y,10+gust.size*5,gust.angle,gust.squash,.9*bw,gust.i);
   if(gw>0){
    const tuft=meadowArt.endsWith('-fluff');
    const loose=tuft&&gust.variant<.55;
    const kind=loose?(dry?'grass-winter-silk':'grass-silk'):
     !tuft&&gust.variant<.38?'grass-green-fiber':meadowArt;
    const size=loose?9+gust.size*4:tuft?
     (gust.variant>.91?14+gust.size*3:9+gust.size*4):9+gust.size*4;
    art.paint(c,assets,kind,gust.x,gust.y,size,gust.angle,
     tuft&&!loose?.62+gust.squash*.38:gust.squash,Math.min(1,gw*(tuft?1.08:.9)),gust.i);
   }
  }
  c.restore();

  // Preserve the small companion leaves for the original autumn and cherry gusts.
  if(amount>0&&wind>=40&&assets.terrain){
   const seeds=wind>=70?12:5;
   c.save();c.setTransform(base);
   for(let i=0;i<seeds;i++){
    const x=((i*93.7+t*wind*.6)%w+w)%w/w*this.vw;
    const y=((i*71.3+Math.sin(t+i)*14)%h)/h*camera.visibleHeight;
    const point=camera.world(x,y),weight=mossWeight(point.x,point.y);
    if(weight<=0)continue;
    c.save();c.translate(x,y);c.rotate(t*(.5+i%3)+i);c.globalAlpha*=.35*weight;
    c.drawImage(assets.terrain,733,689,132,68,-4,-2,8,4);c.restore();
   }
   c.restore();
  }
 }

 static get FERNS(){return Forest.SouthFerns.mossSites;}
 constructor(canvas,getState){this.canvas=canvas;this.ctx=canvas.getContext('2d');this.state=getState;this.assets={};this.selected=null;this.editing=false;this.preview={};this.selectedPatch='moss';this.phase=0;this.display={};this.ready=false;this.onSelect=()=>{};this.onMove=()=>{};this.paused=false;this.drag=null;this.last=0;this.resize=new ResizeObserver(()=>this.measure());this.resize.observe(canvas);this.measure();
  this.cameraKey=Forest.World.STREAM_PREVIEW?'forest-stream-preview-camera-v5':'forest-camera-v2';
  let saved;try{saved=JSON.parse(localStorage.getItem(this.cameraKey));}catch{}
  if(saved&&[saved.z,saved.cx,saved.cy].every(Number.isFinite))this.initialCamera=saved;
  this.camera=new ForestCamera(saved);this.measure();
 }
 async load(){
  if(typeof fetch==='function')fetch('assets/forest/wind-meadow-lizard-rig.json')
   .then(response=>response.ok?response.json():null).then(rig=>this.windMeadowLizardRig=rig).catch(()=>{});
  const warm=globalThis.ForestCoatArt?.warm?.(this.assets,this.state()?.individuals);
  const seasonal=ForestScene.seasonFiles();   /* 1.3.189: 그림 288장마다 이 표를 두 번씩 새로 만들고 있었다 */
  const paths={...seasonal,shadePlant:'assets/forest/shade-plant.png',shadeGround:'assets/forest/shade-ground.png',gardenWide:'assets/forest/garden-wide.png',frame:'assets/forest/frame.png',shelterArt:'assets/forest/shelter-art.png',rockShelterSeasons:'assets/forest/seasons/rock-shelter-seasons.webp',zelkovaSeasons:'assets/forest/seasons/zelkova-seasons-aligned.webp',cherrySeasons:'assets/forest/seasons/cherry-seasons-aligned.webp',cherrySphagnum:'assets/forest/cherry-sphagnum.webp',willowSeasons:'assets/forest/seasons/willow-seasons-aligned.webp',stoneShelf:'assets/forest/stone-shelf.webp',stoneShelfSeasons:'assets/forest/seasons/stone-shelf-seasons.webp',shelfBacks:'assets/forest/shelf-backs.webp',shelfDicoMariaBacks:'assets/forest/shelf-backs-dico-maria.webp',springArt:'assets/forest/spring-art.png',lakeFloor:'assets/forest/lake/lake-floor.png',lakeIce:'assets/forest/lake/lake-ice.png',lakeDusk:'assets/forest/lake/lake-dusk.webp',...Object.fromEntries(['leaf','bud','half','full','sink','wither'].map(n=>['lily_'+n,'assets/forest/lake/lily-'+n+'.png'])),...Object.fromEntries(LAKE_LIFE_SPRITES.map(n=>['life_'+n,'assets/forest/lake/life-'+n+'.png'])),...Object.fromEntries([1,2,3,4,5,6].map(i=>['fern'+i,'assets/forest/ferns/fern-'+i+'.png']))};
  await Promise.all([...Object.keys(seasonal),'shadePlant','shadeGround','garden','gardenWide','frame','shelterArt','rockShelterSeasons','zelkovaSeasons','cherrySeasons','cherrySphagnum','willowSeasons','stoneShelf','stoneShelfSeasons','shelfBacks','shelfDicoMariaBacks','springArt','fern1','fern2','fern3','fern4','fern5','fern6','ridley','terrain','basin','lakeFloor','lakeIce','lakeDusk','lily_leaf','lily_bud','lily_half','lily_full','lily_sink','lily_wither',...LAKE_LIFE_SPRITES.map(n=>'life_'+n),...Object.keys(ForestRig.files)].map(n=>{
   // A wallpaper retry can begin while unrelated images are still loading.
   // Share those requests and keep the decoded sprites from the first pass.
   if(this.assets[n])return;
   const pending=this.pendingImages??=new Map();
   if(!pending.has(n)){
    const job=new Promise((resolve,reject)=>{
     const im=new Image();
     im.onload=()=>{this.assets[n]=im;resolve();warm?.(n);};
     im.onerror=()=>reject(Error('정원 그림을 불러오지 못했어요.'));
     im.src=paths[n]||ForestRig.files[n]||'assets/forest/'+(n==='garden'?'garden-open':n==='basin'?'garden-dry':n)+'.png';
    }).finally(()=>pending.delete(n));
    pending.set(n,job);
   }
   return pending.get(n);
  }));
  this.prepareLitter();this.ready=true;this.frameRequest=requestAnimationFrame(t=>this.frame(t));
 }

 prepareLitter(){const im=this.assets.terrain,c=document.createElement('canvas');c.width=c.height=512;const x=c.getContext('2d');x.drawImage(im,512,512,512,512,0,0,512,512);const silhouette=document.createElement('canvas');silhouette.width=silhouette.height=512;const q=silhouette.getContext('2d');q.drawImage(c,0,0);q.globalCompositeOperation='source-in';q.fillStyle='rgba(62,53,30,.19)';q.fillRect(0,0,512,512);this.litterShadow=silhouette;{/* 1.1.6: the litter shadow's soft edge is baked once (it was a blur filter every frame) */const soft=document.createElement('canvas');soft.width=soft.height=512;const sx=soft.getContext('2d');sx.filter='blur(.6px)';sx.drawImage(silhouette,0,0);this.litterShadowSoft=soft;}this.litterPicked=document.createElement('canvas');this.litterPicked.width=im.width;this.litterPicked.height=im.height;const v=this.litterPicked.getContext('2d');v.drawImage(im,0,0);v.save();v.globalCompositeOperation='destination-out';v.beginPath();v.ellipse(803,714,62,29,-.12,0,Math.PI*2);v.fill();v.restore();}
 measure(){
  const r=this.canvas.getBoundingClientRect();if(!r.width||!r.height)return;
  this.vw=r.width;this.vh=r.height;this.w=360;this.h=576;
  this.camera?.resize(r.width,r.height);this.resizeBacking();
  this.pickFrame=null;this.paintedMoment=null;this.cameraChanged();
 }
 // Let unused crowns, fan composites and the litter viewport go together.
 // Track real draws, not the camera centre: branches can cross the boundary.
 // Keep the shared fern atlas (used elsewhere), original art and pick masks.
 trimGroveArt(){
  if(this.groveArtAt==null||this.last-this.groveArtAt<2000)return;
  this.groveStems=this.groveTufts=this.groveLitter=null;
  this.groveArtAt=null;
 }
 worldPixelCap(elapsed){
  if(!this.liveWallpaper&&this.state?.()?.settings?.adaptiveQuality===false){
   this.regionalLite=false;this.regionalTiming=null;
   this.worldTiming=this.groveTiming=this.groveReturn=null;
   return Infinity;
  }
  const previous=this.groveTiming?.cap??2;
  const cap=this.grovePixelCap(elapsed);
  if(!this.camera?.world||this.camera.overview||this.liveWallpaper||this.frameGap>33||
     this.inspector||this.editing||this.recording||this.paused||this.firstMorning||
     this.facilityPreview||this.restorePreview||this.shopPreview||this.streamPreview?.active||
     this.inputLocked||!Number.isFinite(elapsed)||elapsed<=0||elapsed>1.5){
   this.worldTiming=null;
   return cap;
  }
  if(this.groveTiming){
   // Don't undo a wide-view backoff while pinching across the grove boundary.
   this.groveTiming.cap=Math.min(cap,this.worldTiming?.cap??2);
   this.worldTiming=null;
   return this.groveTiming.cap;
  }
  // Pinching out below .54 is still live play. The previous frame was
  // rendered at the old scale, so carry its cap but start a new sample.
  const q=this.worldTiming??={frames:0,slow:0,stable:0,cap:previous};
  if(elapsed>.070)q.slow++;
  if(elapsed>.050)q.stable=0;
  if(++q.frames===10){
   if(q.slow>=7){
    q.cap=q.cap<=1.5?1:1.5;
    q.stable=0;
   }else if(q.cap<2){
    q.stable=q.slow?0:q.stable+1;
    if(q.stable>=(q.cap<1.5?6:18)){
     q.cap=q.cap<1.5?1.5:2;
     q.stable=0;
    }
   }
   q.frames=q.slow=0;
  }
  return q.cap;
 }
 // Sample only consecutive live grove frames. Hold a cheaper pass until
 // leaving the grove so improved frame times cannot cause quality cycling.
 grovePixelCap(elapsed){
  const cam=this.camera,b=Forest.World.BAMBOO_BAND;
  if(!cam?.world||cam.overview||cam.z<.54||this.liveWallpaper||this.frameGap>33||
     this.inspector||this.editing||this.recording||this.paused||this.firstMorning||
     this.facilityPreview||this.restorePreview||this.shopPreview){
   this.groveTiming=null;return 2;
  }
  const a=cam.world(0,0),z=cam.world(this.vw,this.vh);
  const dx=Math.max(0,Math.min(z.x,b.x1)-Math.max(a.x,b.x0));
  const dy=Math.max(0,Math.min(z.y,b.y1)-Math.max(a.y,b.y0));
  const coverage=dx*dy/((z.x-a.x)*(z.y-a.y));
  if(!(coverage>=(this.groveTiming?.cap<2 ? .20 : .40))||!Forest.World.areaOpen(this.state(),'lower')){
   this.groveTiming=null;return 2;
  }
  // A quick pinch out, or a trip to the launcher, used to discard a
  // measured close-up budget. Reuse it only on a return to a close-up.
  const now=this.last,prior=this.groveReturn;
  const close=cam.z>=1.25;
  const reuse=close&&prior&&now>=prior.at&&now-prior.at<45000&&prior.device===this.state().deviceId;
  const first=!this.groveTiming;
  const q=this.groveTiming??={n:0,late:0,severe:0,cap:2};
  if(reuse&&q.cap>prior.cap)q.cap=prior.cap;
  if(first)return q.cap;
  if(!Number.isFinite(elapsed)||elapsed<=0||elapsed>1.5){
   q.n=q.late=q.severe=0;return q.cap;
  }
  if(elapsed>.046)q.late++;
  if(elapsed>.080)q.severe++;
  // Two consecutive >80 ms frames on a new close-up are already well
  // over four frame budgets. A single stall or a resume gap never qualifies.
  q.n++;
  const stalled=close&&q.n===2&&q.severe===2;
  if(q.n===4||stalled){
   if(q.late>=3||stalled){
    // Ground shadows are always simple. Keep the existing fallback
    // for sustained misses while zoomed into overlapping artwork.
    if(stalled||q.severe>=3)q.cap=1;
    else if(q.cap>1.25)q.cap=1.25;
    if(close&&Number.isFinite(now))this.groveReturn={at:now,cap:q.cap,device:this.state().deviceId};
   }
   q.n=q.late=q.severe=0;
  }
  return q.cap;
 }
 resizeBacking(liveCap=Infinity){
  // Keep wallpaper quality independent from the live game budget.
  const base=Math.min(devicePixelRatio||1,this.pixelCap||2);
  const d=this.liveWallpaper?base:Math.min(base,liveCap);
  const width=Math.max(1,Math.round(this.vw*d)),height=Math.max(1,Math.round(this.vh*d));
  if(this.canvas.width!==width||this.canvas.height!==height){
   this.canvas.width=width;this.canvas.height=height;
   this.pickFrame=null;this.paintedMoment=null;
  }
 }

 point(e){const r=this.canvas.getBoundingClientRect();return this.camera.world(e.clientX-r.left,e.clientY-r.top);}
 cameraChanged(){this.onCamera?.(this.camera);this.streamPreview?.sync();}
 saveCamera(){if(this.firstMorning||this.temporaryCamera||this.inspector||this.followFrame)return;try{localStorage.setItem(this.cameraKey,JSON.stringify(this.camera.snapshot()));}catch{}}
 petSize(p){return 48*paintGrowth(p)*(p.species==='neolbi'?ForestNeolbi.SIZE:p.species==='superbum'?ForestSuperbum.SIZE:1);}
 petAt(point){
  const s=this.state(),guest=Forest.Recruitment.visible(s);
  let pet=null,nearest=Infinity;
  for(const p of [...s.individuals.filter(p=>p.active),...(guest?[guest]:[])]){
   const distance=Forest.Space.distance(this.display[p.id]||p,point);
   if(distance<nearest&&distance<.09*this.petSize(p)/48){pet=p;nearest=distance;}
  }
  return pet;
 }
 // 1.3.201: 화면 밖 친구를 그릴 때 쓰는 '아무것도 그리지 않는 그림판'. 변환은 화면과 같게 맞춘다.
 unseenInk(c){
  if(!globalThis.ForestFarCache||typeof c.getTransform!=='function')return c;
  const ink=this.blankInk??=ForestFarCache.blank(c);
  ink.reset();ink.setTransform(c.getTransform());ink.globalAlpha=c.globalAlpha;
  return ink;
 }
 // 1.3.201: 배경 버퍼에 먼저 그려 둔 식생 가운데 이 친구보다 앞에 선 것만, 친구 둘레에 한해 다시 덧그린다.
 repaintInFront(c,layers,depth,x0,y0,x1,y1,w,h){
  let lo=0,hi=layers.length;
  while(lo<hi){const mid=lo+hi>>1;if(layers[mid].at<=depth)lo=mid+1;else hi=mid;}
  const picks=this.drawingPicks;let open=false;
  for(let i=lo;i<layers.length&&layers[i].at<=depth+1.3;i++){
   const b=layers[i].box;
   if(b[0]>x1||b[2]<x0||b[1]>y1||b[3]<y0)continue;
   if(!open){open=true;this.drawingPicks=null;c.save();c.beginPath();c.rect(x0*w,y0*h,(x1-x0)*w,(y1-y0)*h);c.clip();}
   layers[i].paintMeadow();
  }
  if(open){c.restore();this.drawingPicks=picks;}
 }
 pickMatrix(c){
  const {a,b,c:cx,d,e,f}=c.getTransform(),ratio=this.canvas.width/this.vw;
  return [a/ratio,b/ratio,cx/ratio,d/ratio,e/ratio,f/ratio];
 }
 clipForPick(c,path,rule='nonzero'){
  if(typeof path==='function'){c.beginPath();path(c);c.clip(rule);}
  else c.clip(path,rule);
  if(this.drawingPicks)this.pickClip={m:this.pickMatrix(c),path,rule,previous:this.pickClip};
 }
 rememberPick(c,kind,id,bounds,paint,matrix){
  if(!this.drawingPicks||c!==this.ctx)return;
  const [x,y,w,h]=bounds,m=matrix||this.pickMatrix(c);
  const centerX=m[0]*(x+w/2)+m[2]*(y+h/2)+m[4],centerY=m[1]*(x+w/2)+m[3]*(y+h/2)+m[5];
  const rx=(Math.abs(m[0])*w+Math.abs(m[2])*h)/2,ry=(Math.abs(m[1])*w+Math.abs(m[3])*h)/2;
  if(centerX+rx<0||centerY+ry<0||centerX-rx>this.vw||centerY-ry>this.vh)return;
  this.drawingPicks.push({kind,id,m,centerX,centerY,rx,ry,paint,clip:this.pickClip});
 }
 // The same root transform as paintBambooStem, also when a cached stand
 // supplies the pixels. Keep individual silhouettes and touch order.
 foliagePick(c,x,y,flip,sway,rect,paint,id=null){
  const {scale:k,tx,ty}=this.camera;
  this.rememberPick(c,'bamboo-foliage',id,rect,paint,[flip?-k:k,0,-sway*k,k,tx+x*k,ty+y*k]);
 }
 rememberSprite(c,kind,id,image,rect,source){
  if(this.drawingPicks&&image)this.rememberPick(c,kind,id,rect,ctx=>ctx.drawImage(image,...(source??[]),...rect));
 }
 // Replay nearby hit shapes only on a press, from the front of the last painted frame.
 pickAt(point,editor=false,choices){
  if(!Forest.World.areaContains(this.state(),point))return null;
  const margin=7,size=margin*2+1,{x,y}=this.camera.screen(point);
  let close=null,closest=margin*margin+1;
  const covered=choices?new Uint8Array(size*size):null;
  for(let i=this.pickFrame.length-1;i>=0;i--){
   const hit=this.pickFrame[i];
   if(editor&&(hit.kind==='pet'||hit.id==='lily-boat'||String(hit.id).startsWith('pile')))continue;
   if(Math.abs(x-hit.centerX)>hit.rx+margin||Math.abs(y-hit.centerY)>hit.ry+margin)continue;
   if(!editor&&choices&&this.skipPlantCard?.(hit))continue;
   if(!this.pickProbe){
    const canvas=document.createElement('canvas');canvas.width=canvas.height=size;
    this.pickProbe=canvas.getContext('2d',{willReadFrequently:true});
   }
   const ctx=this.pickProbe,offsetX=margin+.5-x,offsetY=margin+.5-y;
   const transform=([a,b,c,d,e,f])=>ctx.setTransform(a,b,c,d,e+offsetX,f+offsetY);
   ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,size,size);
   ctx.save();
   try{
    for(let clip=hit.clip;clip;clip=clip.previous){
     transform(clip.m);
     if(typeof clip.path==='function'){ctx.beginPath();clip.path(ctx);ctx.clip(clip.rule);}
     else ctx.clip(clip.path,clip.rule);
    }
    transform(hit.m);hit.paint(ctx);
   }finally{ctx.restore();}
   const rgba=ctx.getImageData(0,0,size,size).data;
   const exact=rgba[(margin*size+margin)*4+3]>=85;
   const foliage=hit.kind==='bamboo-foliage';
   // A newly emerged sprout can share pixels with the trunk. Keep sibling
   // choices, but do not make the player choose between the sprout and its tree.
   if(choices?.[0]?.kind==='sprout'&&hit.kind!=='sprout')return choices[0];
   if(exact&&foliage)return choices?.[0]??hit;
   if(exact&&!choices)return hit;
   let exposed=false;
   if(covered)for(let pixel=0;pixel<covered.length;pixel++)if(rgba[pixel*4+3]>=105){
    if(!covered[pixel])exposed=true;
    covered[pixel]=1;
   }
   if(foliage)continue;
   if(exact&&(choices.length===0||exposed||hit.kind==='sprout')&&!choices.some(item=>item.kind===hit.kind&&item.id===hit.id)){
    choices.push({kind:hit.kind,id:hit.id});
    if(choices.length===4)return choices[0];
   }
   if(choices?.length)continue;
   for(let dy=-margin;dy<=margin;dy++)for(let dx=-margin;dx<=margin;dx++){
    const distance=dx*dx+dy*dy;
    if(distance>=closest||rgba[((dy+margin)*size+dx+margin)*4+3]<105)continue;
    closest=distance;close=hit;
   }
  }
  return choices?.[0]??close;
 }
 editorItems(){
  const s=this.state(),O=Forest.Objects,{patches,springs}=Forest.objectDrafts(s,this.preview);
  const items=[...patches.filter(p=>p.id!=='shelter'),...springs].map(z=>{
   const id=O.objectId(z),name=z.name??'샘터';
   return {...z,id,name:O.isCopy(id)?name+' '+id.at(-1):name};
  });
  if(Forest.World.brookMovable(s))items.push({id:Forest.World.BROOK_ID,name:'젖은 돌',
   ...(this.preview[Forest.World.BROOK_ID]??Forest.World.brookStone(s))});
  items.push(...Forest.World.shelfDrafts(s,this.preview).map(shelf=>({...shelf,name:'돌 선반'+(shelf.id===Forest.World.SHELF_IDS[0]?'':' '+shelf.id.at(-1))})));
  items.push(...Forest.Trees.drafts(s,this.preview).filter(t=>!t.stored).map(t=>({...t,name:Forest.Trees.name(t.id)})));
  const R=Forest.World.Reeds;
  items.push(...R.drafts(s,this.preview).map(reed=>({...reed,name:R.name(reed.id)})));
  const F=Forest.World.BambooFerns;
  if(Forest.World.areaOpen(s,'lower'))
   items.push(...F.drafts(s,this.preview).filter(p=>!p.stored&&!p.dormant).map(p=>({...p,name:F.name(p.id)})));
  const spring=Forest.BambooGrove.springSite(s);
  if(spring)items.push({...spring,...this.preview[spring.id]});
  items.push(...Forest.BambooGrove.benchSites(s,this.preview));
  items.push(...Forest.BambooDecor.sites(s,this.preview));
  return items.filter(p=>p.id===Forest.World.BROOK_ID||Forest.World.areaContains(s,p));
 }
 editorShelters(){
  const s=this.state(),facilities=s.shelters.facilities.filter(f=>Forest.World.areaContains(s,f));
  return facilities.map(f=>{
   const siblings=facilities.filter(q=>Forest.Shelter.isRock(q)===Forest.Shelter.isRock(f));
   return {...f,label:Forest.Shelter.name(f)+(siblings.length>1?' '+(siblings.indexOf(f)+1):'')};
  });
 }
 drawShelterEditLabels(c){
  if(!this.editing&&!this.facilityPreview)return;
  const list=this.editorShelters(),preview=this.facilityPreview;
  if(preview&&!list.some(f=>f.id===preview.id))list.push(preview);
  const px=1/this.camera.scale;
  c.save();
  c.font=11*px+'px Pretendard';
  c.textAlign='center';c.textBaseline='middle';
  for(const f of list){
   const selected=preview?.id===f.id,shown=selected?preview:f;
   const {x,y,extra}=Forest.Shelter.transform(shown),name=selected?Forest.Shelter.name(shown):f.label;
   const cx=x+(220+extra)/2,cy=y+17*px,width=c.measureText(name).width+12*px;
   c.fillStyle=selected?'#526443':'#fffcf5ee';
   c.fillRect(cx-width/2,cy-9*px,width,18*px);
   c.fillStyle=selected?'#fffcf5':'#43513b';c.fillText(name,cx,cy);
  }
  c.restore();
 }
 paintCreek(c,pose,w,h){
  const creek=globalThis.ForestCreekNeighbors,art=this.assets[creek.artKey(pose.id)];
  if(pose.flip===undefined&&creek.flipped(this.state(),pose.id))pose={...pose,flip:true};
  creek.paint(c,pose,w,h,art,this.assets.riverSnailTuck);
  if(art&&!pose.submerged&&pose.opacity>0&&(creek.isSeat(pose.id)||creek.HABITATS[creek.kind(pose.id)])){
   const depth=this.objectSnowAt(pose);
   if(depth){
    c.save();c.globalAlpha*=pose.opacity;creek.placeSprite(c,pose,w,h);
    ForestEffects.surfaceSnow(c,art,depth,creek.spriteBounds(pose,art),creek.artFrame(pose.id));
    c.restore();
   }
  }
  if(!this.drawingPicks||!art||!creek.kind(pose.id)||this.editing&&!creek.isPurchasedId(pose.id)&&creek.isPlant(pose.id))return;
  if(pose.phase&&!pose.phase.flower){
   this.rememberPick(c,'creek-prop',pose.id,[pose.x*w-14,pose.y*h-16,28,18],
    target=>creek.paint(target,pose,w,h,art));
  }else{
   c.save();creek.placeSprite(c,pose,w,h);
   this.rememberSprite(c,'creek-prop',pose.id,art,creek.spriteBounds(pose,art),creek.artFrame(pose.id));
   c.restore();
  }
 }
 drawEditMarker(c,p,valid=true){
  const x=p.x*this.w,y=p.y*this.h,scale=this.camera.scale;
  c.save();
  c.translate(x,y);c.scale(1/scale,1/scale);
  c.beginPath();c.ellipse(0,3,valid?16:21,valid?5:7,0,0,Math.PI*2);
  c.strokeStyle='#fff9e8a8';c.lineWidth=valid?2:3;c.stroke();
  c.strokeStyle=valid?'#56644eac':'#a14a3a';c.lineWidth=valid?1:1.6;c.stroke();
  if(!valid){
   c.beginPath();c.moveTo(-3,0);c.lineTo(3,6);c.moveTo(-3,6);c.lineTo(3,0);
   c.strokeStyle='#fff9e8';c.lineWidth=3;c.stroke();
   c.strokeStyle='#a14a3a';c.lineWidth=1.6;c.stroke();
  }
  c.restore();
 }
 /* 1.3.102 (user: "지금 보이는 이웃 클릭하면 왜 꾸미기 기능의 자리배치 원이 뜨냐"): '여기서 봤어요'는 꾸미기의
    배치 표식과 다른 그림이어야 한다. 채운 타원과 십자 조준 대신, 먹빛 테두리가 번져 나가며 옅어지는 고리를 둔다. */
 drawLookMarker(c,p,life=1){
  const x=p.x*this.w,y=p.y*this.h,scale=this.camera.scale;
  const ease=t=>1-Math.pow(1-t,2);
  const fade=Math.max(0,Math.min(1,(1-life)*4));
  c.save();
  c.translate(x,y);c.scale(1/scale,1/scale);
  for(const delay of [0,.5]){
   const cycle=life*3-delay; // 3초 동안 1초에 한 번씩 번진다
   if(cycle<=0)continue;
   const t=ease(cycle-Math.floor(cycle));
   c.beginPath();c.ellipse(0,0,19+t*34,6+t*11,0,0,Math.PI*2);
   c.strokeStyle='#fff9e8';c.globalAlpha=.34*(1-t)*fade;c.lineWidth=4;c.stroke();
   c.strokeStyle='#4a5f42';c.globalAlpha=.62*(1-t)*fade;c.lineWidth=2;c.stroke();
  }
  c.globalAlpha=1;
  c.restore();
 }
 drawReedGuide(c,s,view){
  const W=Forest.World,R=W.Reeds,id=this.shopPreview?.id??this.restorePreview?.id??(this.editing?this.selectedPatch:null);
  if(!R.is(id)||!R.ready(s,id))return;
  const placed=R.drafts(s,this.preview).filter(r=>r.id!==id);
  const key=[s.deviceId,id,s.layoutRevision,W.iceState(s).stage,W.streamPreviewOpen(s),W.streamClosed(s),W.streamIce(s)>.25,...placed.map(r=>r.id+','+r.x+','+r.y)].join('|');
  if(this.reedGuide?.key!==key){
   const rows=R.guide(s,id,placed),step=rows[0]?.height;
   this.reedGuide={key};
   if(step){
    const x=Math.min(...rows.map(r=>r.x)),y=Math.min(...rows.map(r=>r.y));
    const width=Math.max(...rows.map(r=>r.x+r.width))-x,height=Math.max(...rows.map(r=>r.y+r.height))-y;
    const canvas=ForestEffects.canvas(Math.ceil(width/step)+1,Math.ceil(height/step)+1);
    const brush=canvas.getContext('2d');
    brush.fillStyle='#348f8440';
    for(const row of rows)brush.fillRect(Math.round((row.x-x)/step),Math.round((row.y-y)/step),Math.round(row.width/step),1);
    Object.assign(this.reedGuide,{canvas,x,y,width:canvas.width*step,height:canvas.height*step});
   }
  }
  const {canvas,x,y,width,height}=this.reedGuide;
  if(canvas&&overlapsView(view,x,y,x+width,y+height)){
   c.save();c.imageSmoothingEnabled=true;c.imageSmoothingQuality='medium';
   c.drawImage(canvas,x*this.w,y*this.h,width*this.w,height*this.h);c.restore();
  }
 }
 drawLayoutShade(c){
  const impact=this.layoutImpact;
  if((!this.editing&&!this.shopPreview&&!this.restorePreview)||impact?.kind!=='shade'||!impact.valid||!impact.coverage)return;
  const {coverage,overlap}=impact,px=1/this.camera.scale,w=this.w,h=this.h;
  const footprint=spot=>{
   c.moveTo((spot.x+spot.radius)*w,spot.y*h);
   c.ellipse(spot.x*w,spot.y*h,spot.radius*w,spot.radius*h,0,0,Math.PI*2);
  };
  c.save();
  c.beginPath();footprint(coverage);
  c.fillStyle='#76906734';c.fill();
  if(overlap?.length){
   // Two plant shades cover the same ground without increasing the plant-shade factor there.
   c.save();c.clip();c.beginPath();for(const spot of overlap)footprint(spot);
   c.fillStyle='#fcf7e78c';c.fill();c.restore();
  }
  c.beginPath();footprint(coverage);
  c.strokeStyle='#3e6344b0';c.lineWidth=1.15*px;c.setLineDash([4*px,5*px]);c.stroke();
  c.restore();
 }
 drawLayoutGrowth(c){
  const growth=this.layoutGrowth;
  if(!growth||!this.editing&&!this.shopPreview&&!this.restorePreview)return;
  const {room,blockers,canMature}=growth,w=this.w,h=this.h,px=1/this.camera.scale;
  const ink=canMature?'#56785c':'#985b46';
  c.save();
  c.beginPath();c.ellipse(room.x*w,room.y*h,room.rx*w,room.ry*h,0,0,Math.PI*2);
  c.fillStyle=canMature?'#6d977b26':'#b77b6529';c.fill();
  c.setLineDash([4*px,3*px]);
  c.strokeStyle='#fff8e8d4';c.lineWidth=3.1*px;c.stroke();
  c.strokeStyle=ink;c.lineWidth=1.3*px;c.stroke();
  c.setLineDash([]);
  for(const tree of blockers){
   c.beginPath();c.ellipse(tree.x*w,tree.y*h,11*px,4.8*px,0,0,Math.PI*2);
   c.fillStyle='#d9a68d7a';c.fill();
   c.strokeStyle='#fff8e8d4';c.lineWidth=2.8*px;c.stroke();
   c.strokeStyle=ink;c.lineWidth=1.2*px;c.stroke();
  }
  c.restore();
 }
 drawLayoutRoute(c){
  const impact=this.layoutBlockedRoute??this.layoutImpact;
  if((!this.editing&&!this.shopPreview&&!this.restorePreview&&!this.facilityPreview)||!impact)return;
  const shelter=impact.kind==='shelter'||impact.kind==='passage',blocked=shelter&&impact.status==='blocked';
  if(!impact.valid&&!blocked)return;
  const path=shelter?(blocked?impact.blockedPath:impact.path):(impact.purchaseShade??impact.elephan)?.path;
  const point=shelter?(blocked?impact.blockedPoint??impact.blockedEntrance??impact.entrance:impact.entrance):path?.at(-1);
  if(!point&&!path?.length)return;
  const px=1/this.camera.scale,w=this.w,h=this.h,ink=blocked?'#9a4a3a':'#4c6a48';
  c.save();
  c.lineJoin='round';c.lineCap='round';
  if(path?.length>1){
   c.beginPath();path.forEach(({x,y},i)=>i?c.lineTo(x*w,y*h):c.moveTo(x*w,y*h));
   c.lineWidth=4*px;c.strokeStyle='#fff9e8dc';c.stroke();
   c.lineWidth=1.8*px;c.strokeStyle=ink;c.setLineDash([6*px,5*px]);c.stroke();c.setLineDash([]);
   if(impact.purchaseShade){
    c.beginPath();c.arc(path[0].x*w,path[0].y*h,5*px,0,Math.PI*2);
    c.fillStyle='#ffe0a0';c.fill();c.lineWidth=1.25*px;c.strokeStyle='#805b32';c.stroke();
   }
  }
  if(point){
   c.translate(point.x*w,point.y*h);c.scale(px,px);
   c.beginPath();c.arc(0,0,6,0,Math.PI*2);
   c.fillStyle='#fff9e8';c.fill();c.lineWidth=1.5;c.strokeStyle=ink;c.stroke();
   if(blocked){
    c.beginPath();c.moveTo(-2,-2);c.lineTo(2,2);c.moveTo(2,-2);c.lineTo(-2,2);c.stroke();
   }
  }
  c.restore();
 }
 patchAt(point){
  const items=this.editorItems().map(p=>({...p,...this.preview[p.id]}));
  if(this.pickFrame){const hit=this.pickAt(point,true);return items.find(p=>p.id===hit?.id)??null;}
  return items.reduce((nearest,p)=>{
   const distance=Forest.dist(p,point);
   const hit=Forest.World.SHELF_IDS.includes(p.id)?Forest.World.inside(this.state(),point,Forest.World.shelfBounds(p)):distance<.10;
   return hit&&(!nearest||distance<Forest.dist(nearest,point))?p:nearest;
  },null);
 }
 handleHit(point,p){const a=this.camera.screen(point),b=this.camera.screen(p);return Math.hypot(a.x-b.x,a.y-b.y)<=24;}
 facilityAt(point){return Forest.Shelter.underArt(this.state(),point);}
 selectLayoutAt(point){
  if(this.pickFrame){
   const hit=this.pickAt(point,true);
   if(hit?.kind==='bamboo-foliage')return;
   if(hit?.kind==='natural')return this.onSelect(hit.kind,hit.id);
   if(hit?.kind==='facility'||hit?.kind==='creek-prop'||hit?.kind==='stream-crossing'||hit?.kind==='meadow-ruin'||hit?.kind==='fortress-ruin'||hit?.kind==='meadow-puddle'||hit?.kind==='silvergrass')return this.onSelect(hit.kind,hit.id);
   if(hit)return this.onMove(hit.id);
   return;
  }
  const p=this.patchAt(point);
  if(p)return this.onMove(p.id);
  const facility=this.facilityAt(point);
  if(facility)this.onSelect('facility',facility.id);
 }
 // Taps already passed the gesture/overlap checks. Keep their small responses in
 // the renderer only: no catch, sighting, extra water, path, or saved world event.
 livingTap(s){
  return s.mode==='game'&&!s.settings.reducedMotion&&!this.paused&&!this.inspector&&!this.editing&&
   !this.inputLocked&&!this.carry&&!this.streamPreview?.active&&!this.shopPreview&&!this.restorePreview;
 }
 rustleSite(s,point){
  const E=Forest.Environment,season=E.calendar(s).id;
  if(!this.assets.meadowButterfly||!['spring','summer'].includes(season)||
   E.dayTime(s)>=E.TIME_START.dusk||s.environment.storm||s.weather.wind>=24||
   !['sun','cloud'].includes(s.weather.kind)||E.precipitation(s,'rain')+E.precipitation(s,'snow')>=.03||
   season==='spring'&&s.environment.cherryThawTick===null)return;
  return this.plantAt(s,point);
 }
 mossShape(s,p,im,clock){
  const life=Forest.SouthFerns.life(s,p,s.world.wildPlants?.mossFerns?.[p.id],clock);
  const k=p.scale*.55*(.32+.68*life.growth);
  const fan=(p.key*37%17)/16,rise=(p.key*23%13)/12;
  const leafy=this.assets.bambooUnderstory&&globalThis.ForestRegionalArt?.south?.fernInk;
  return {life,dw:(leafy?178:im.width)*k*(.86+.28*fan),dh:(leafy?166:im.height)*k*(.87+.24*rise)*(1-life.dry*.34)};
 }
 // Resolve scenery only on an otherwise empty tap. No extra per-frame foliage masks.
 plantAt(s,point,inspect=false){
  const near=(x,y,width,height,fit)=>{
   const rise=(y-point.y)*this.h;
   if(fit){
    x+=Math.max(0,rise)*fit.lean/(this.w*fit.height);
    width*=fit.width;height*=fit.height;
   }
   return Math.abs(point.x-x)*this.w<Math.max(12,width*.46)&&rise>=-5&&rise<=Math.max(14,height);
  };
  const {sites,ferns}=this.mossPlants(s);
  for(const plant of sites){
   if(this.assets['fern'+plant.fern]&&near(plant.x,plant.y,plant.width,plant.width*.8,plant.fit))return inspect?'forest-ferns':plant;
  }
  const clock=Forest.SouthFerns.season(s);
  let nearestFern,best=Infinity;
  for(const p of ferns){
   const im=this.assets['fern'+p.fern];
   if(!im)continue;
   const {dw,dh}=this.mossShape(s,p,im,clock);
   if(!near(p.x,p.y,dw,dh,p.fit))continue;
   const distance=Math.hypot((point.x-p.x)*this.w,(point.y-p.y)*this.h);
   if(distance<best){nearestFern=p;best=distance;}
  }
  if(nearestFern)return inspect?nearestFern.id:{x:nearestFern.x,y:nearestFern.y};
  if(inspect){
   if(point.y>1&&point.y<Forest.World.SOUTH_STREAM.end){
    let nearest,dist=Infinity;
    for(const p of Forest.SouthFerns.selectable(s)){
     const size=p.size*(.31+.69*p.growth);
     if(!near(p.x,p.y,size,size*.71))continue;
     const d=Math.hypot((point.x-p.x)*this.w,(point.y-p.y)*this.h);
     if(d<dist){nearest=p;dist=d;}
    }
    if(nearest)return nearest.id;
   }
   for(const [id,site,lift] of this.scenerySightings??[]){
    if(id!=='lakeshore-lily'&&id!=='lakeshore-duckweed')continue;
    if(near(site.x,site.y,lift*3,lift*1.6))return id;
   }
  }
  if(Forest.World.southScrollOpen(s)&&point.y>2.29){
   for(const p of this.silvergrassPaint?.rendered??[]){
    const im=p.low?this.assets.windMeadowGrassLow:this.assets.windMeadowGrass;
    if(im&&p.style.opacity>.25&&near(p.x,p.y,p.width*this.w*p.style.width,p.width*this.w*im.height/im.width*p.style.height))
     return inspect?(p.planted?p.id:'wind-silvergrass'):{x:point.x,y:point.y+.01};
   }
  }
 }
 // 톡 친 생물이 하는 짓 (creature-taps.js). 그리는 자리에서 부르면 자리를 알리고, 진행 중인 반응을 돌려받는다.
 // 멀리서 볼 때는 생물이 점처럼 작고 배경 버퍼에 그려지기도 해서 쉬게 둔다.
 beginCreatureTaps(s){
  const T=globalThis.ForestCreatureTaps;
  this.creatureTaps=T&&!this.farFrame&&!this.camera?.overview&&this.livingTap(s)?this.creatureTapMemo??=T.create():null;
  if(this.creatureTaps)this.creatureTaps.begin(this.phase||0,s.deviceId+':'+s.createdAt+':'+s.layoutRevision);
  else this.creatureTapMemo=null;
 }
 critter(kind,id,x,y,r,options){return this.creatureTaps?.mark(kind,id,x,y,r,options)??null;}
 // 개구리가 뛰어들 물. 물가에 앉았으면 호수 안쪽으로, 물 위에 있으면 바로 앞으로.
 wayToWater(s,x,y,w,h,face){
  const W=Forest.World,wet=(dx,dy)=>W.waterD((x+dx)/w,(y+dy)/h)<.95;
  if(wet(0,0))for(const [dx,dy] of [[face*26,5],[-face*26,5],[0,16]])if(wet(dx,dy))return {x:dx,y:dy};
  const dx=W.LAKE.cx*w-x,dy=W.LAKE.cy*h-y,d=Math.hypot(dx,dy)||1;
  for(let r=16;r<=110;r+=4)if(wet(dx/d*r,dy/d*r))return {x:dx/d*(r+5),y:dy/d*(r+5)};
  return {x:face*24,y:0};
 }
 lakeCritter(c,s,kind,id,x,y,w,h,r=9){
  const T=globalThis.ForestCreatureTaps,q=this.critter(kind,id,x,y,r,{water:true});
  if(!q)return null;
  const m=T.move(q),W=Forest.World;
  let k=1;
  if(!W.inWater(s,{x:(x+m.x)/w,y:(y+m.y)/h})){
   let lo=0,hi=1;
   for(let i=0;i<6;i++){const u=(lo+hi)/2;if(W.inWater(s,{x:(x+m.x*u)/w,y:(y+m.y*u)/h}))lo=u;else hi=u;}
   k=lo;
  }
  m.x*=k;m.y*=k;
  T.under(c,q,x+m.x,y+m.y);
  return m;
 }
 touchCreature(point,water){
  const taps=this.creatureTaps,T=globalThis.ForestCreatureTaps;
  if(!taps)return false;
  const hit=taps.touch(point.x*this.w,point.y*this.h,this.camera.scale,water);
  for(const spot of hit){
   const cue=T.CUES[spot.kind];
   if(cue)this.onMarker?.('creature-tap:'+spot.kind+':'+spot.id+':'+Math.round(this.phase*100),cue[0],undefined,
    {level:cue[1],position:{x:spot.x/this.w,y:spot.y/this.h}});
  }
  return hit.length>0;
 }
 // View-only greetings never change the friend's task, position or save.
 greetFriend(id,stroke=null){
  if(!this.forestView||!this.livingTap(this.state()))return;
  const now=this.phase,prev=this.viewGreeting;
  if(stroke!==null&&prev?.id===id&&prev.stroke!==null){
   prev.stroke=stroke;prev.last=now;return;
  }
  this.viewGreeting={id,stroke,start:now,last:now,lean:0,amount:0,frame:now};
 }
 updateGreeting(s){
  const q=this.viewGreeting,now=this.phase,age=now-q.start,tail=now-q.last;
  if(!this.forestView||!this.livingTap(s)||age<0||tail>=(q.stroke===null ? .72 : .52)){
   this.viewGreeting=null;return;
  }
  if(q.stroke===null)q.amount=softBeat(age,0,.41,.30);
  else{
   q.lean+=(q.stroke-q.lean)*(1-Math.exp(-18*(now-q.frame)));
   q.frame=now;
   q.amount=gentle(age/.14)*(1-gentle((tail-.1)/.42));
  }
 }
 touchNature(point,hit){
  const s=this.state(),W=Forest.World,E=Forest.Environment,at=this.phase;
  if(!this.livingTap(s)||(!this.forestView&&this.dialogueEnabled?.()===false)||!W.areaContains(s,point))return;
  const last=this.natureTaps?.at(-1);
  if(last&&at-last.at<.32)return;
  let effect;
  const water=!hit&&(W.inWater(s,point)&&W.areaOpen(s,'lakeshore')&&W.liquidLake(s)||
   W.areaOpen(s,'creek')&&W.inStream(s,point)&&W.streamIce(s)<=.25);
  const met=hit?.kind!=='pet'&&this.touchCreature(point,water);
  if(hit?.kind==='patch'&&Forest.Trees.kind(hit.id)){
   if(this.forestView)return;
   const tree=Forest.Trees.active(s).find(t=>t.id===hit.id);
   if(!tree||point.y>tree.y-Forest.Trees.visual(tree).height*.19)return;
   const snow=E.precipitation(s,'snow')>.025||
    seasonAmount(E.calendar(s),'winter')>.05&&globalThis.ForestSeasonArt?.snow(s)>.08;
   const since=s.worldTick-s.weather.lastRainEnd;
   if(!snow&&!(s.weather.lastRainEnd>=0&&since>=0&&since<=57)&&E.precipitation(s,'rain')<.025)return;
   effect={...point,kind:snow?'powder':'drops',duration:snow?1.62:1.16,feet:tree.y};
  }else if(!hit&&W.inWater(s,point)){
   if(!W.areaOpen(s,'lakeshore')||!W.liquidLake(s))return;
   effect={...point,kind:'ring',duration:1.65};
  }else if(water){
   effect={...point,kind:'ring',creek:true,duration:1.65};
  }else if(met){
   effect={...point,kind:'poke',duration:1.4};
  }else if(!hit&&!W.inStream(s,point)){
   if(this.natureTaps?.some(q=>q.kind==='flutter'))return;
   const site=this.rustleSite(s,point);
   if(!site||ForestEffects.groundSnowAt(this.groundSnowLayer,site)>.1)return;
   const side=site.x<point.x?-1:1;
   effect={x:site.x,y:site.y,kind:'flutter',duration:2.2,side};
  }
  if(!effect&&met)effect={...point,kind:'poke',duration:1.4};
  if(!effect)return;
  const taps=this.natureTaps??=[];
  taps.push({...effect,at,world:s.deviceId,created:s.createdAt,layout:s.layoutRevision});
  if(taps.length>6)taps.shift();
 }
 updateNatureTaps(s){
  if(!this.natureTaps)return;
  const taps=this.natureTaps;
  if(!this.livingTap(s))taps.length=0;
  for(let i=taps.length-1;i>=0;i--){
   const q=taps[i],age=this.phase-q.at;
   if(age<0||age>=q.duration||q.world!==s.deviceId||q.created!==s.createdAt||q.layout!==s.layoutRevision||
    q.kind==='ring'&&(q.creek?!Forest.World.areaOpen(s,'creek'):!Forest.World.areaOpen(s,'lakeshore')||!Forest.World.liquidLake(s)))taps.splice(i,1);
  }
  if(!taps.length)this.natureTaps=null;
 }
 natureLook(pos){
  const q=this.natureTaps?.at(-1);
  if(!q)return;
  const dx=q.x-pos.x,d=Math.hypot(dx,(q.y-pos.y)*1.6);
  if(d>.51)return;
  const amount=.54*softBeat(this.phase-q.at,.05,.78,.32)*(1-gentle((d-.35)/.16));
  if(amount>.005)return {kind:'tap',side:Math.sign(dx),amount};
 }
 paintTapRings(c,w,h){
  if(!this.natureTaps?.some(q=>q.kind==='ring'&&!q.creek))return;
  c.save();
  // Clip to the same waterline throughout the ripple, including while zooming.
  const edge=this.lakeOutline(),Path=globalThis.ForestSurfaces?.pathType?.(),memo=this.rippleClip;
  if(Path&&memo?.edge===edge&&memo.w===w&&memo.h===h)c.clip(memo.path);
  else{
   const path=Path?new Path():c;
   if(!Path)c.beginPath();
   edge.forEach((p,i)=>i?path.lineTo(p.x*w,p.y*h):path.moveTo(p.x*w,p.y*h));
   path.closePath();
   if(Path){this.rippleClip={edge,w,h,path};c.clip(path);}
   else c.clip();
  }
  const alpha=c.globalAlpha;
  for(const q of this.natureTaps){
   if(q.kind!=='ring'||q.creek)continue;
   for(let i=0;i<3;i++){
    const u=(this.phase-q.at-i*.21)/1.23;
    if(u<0||u>=1)continue;
    const r=2+38*u*(1.7-.7*u);
    c.globalAlpha=alpha*(1-u)**1.45*(1-i*.22);
    for(const shadow of [true,false]){
     c.strokeStyle=shadow?'rgba(64,108,119,.45)':'rgba(253,253,234,.95)';
     c.lineWidth=shadow?1.8:1.15;
     c.beginPath();c.ellipse(q.x*w,q.y*h+(shadow?1:0),r,.41*r,0,0,Math.PI*2);c.stroke();
    }
   }
  }
  c.restore();
 }
 // 시냇물의 물결은 둑에서 끊긴다.
 paintCreekRings(c,w,h){
  const W=Forest.World,s=this.state(),taps=this.natureTaps?.filter(q=>q.creek);
  if(!taps?.length)return;
  c.save();
  const alpha=c.globalAlpha;
  for(const q of taps)for(let i=0;i<3;i++){
   const u=(this.phase-q.at-i*.21)/1.23;
   if(u<0||u>=1)continue;
   const r=2+30*u*(1.7-.7*u);
   c.globalAlpha=alpha*(1-u)**1.45*(1-i*.22);
   for(const shadow of [true,false]){
    let wet=false;
    c.beginPath();
    for(let k=0;k<=36;k++){
     const a=k/36*2*Math.PI,x=q.x*w+r*Math.cos(a),y=q.y*h+(shadow?1:0)+.41*r*Math.sin(a),inside=W.inStream(s,{x:x/w,y:y/h});
     if(inside){if(wet)c.lineTo(x,y);else c.moveTo(x,y);}
     wet=inside;
    }
    c.strokeStyle=shadow?'rgba(64,108,119,.45)':'rgba(253,253,234,.95)';
    c.lineWidth=shadow?1.8:1.15;c.stroke();
   }
  }
  c.restore();
 }
 paintTapAir(c,w,h){
  if(!this.natureTaps)return;
  for(const q of this.natureTaps){
   const age=this.phase-q.at,u=age/q.duration;
   if(q.kind==='ring'||q.kind==='poke')continue;
   if(q.kind==='flutter'){
    const arc=Math.sin(Math.PI*u),wave=Math.sin(Math.PI*u*3);
    globalThis.ForestMeadowButterfly?.paint(c,{x:q.x+q.side*(.14*u+.035*wave),y:q.y-.02-.108*u-.025*arc,
     depth:q.y,opacity:gentle(u*12)*(1-gentle((u-.65)/.35)),air:arc,tilt:q.side*(.4+.32*wave),
     fold:.7+.3*Math.cos(2*Math.PI*age*7.5)},w,h,this.assets.meadowButterfly);
    continue;
   }
   const powder=q.kind==='powder',reach=Math.min(94,(q.feet-q.y)*h);
   c.save();
   const alpha=c.globalAlpha;
   for(let i=0;i<(powder?11:6);i++){
    const t=(age-.053*(i%6))/(q.duration-.27);
    if(t<0||t>=1)continue;
    const side=Math.sin(i*7.25),fall=reach*t*t;
    const x=q.x*w+side*(6+t*(powder?18:7)),y=q.y*h+fall*(1-.07*(i%4))+3*Math.cos(i);
    c.globalAlpha=alpha*.94*softBeat(t,0,.68,.31);
    c.fillStyle=powder?'#fcfcf8':'#6896a7';
    c.beginPath();c.ellipse(x,y,powder?1.5+i%3*.48:1.35,powder?1.7:1.6+t*1.65,0,0,Math.PI*2);c.fill();
    if(!powder){c.fillStyle='#f6fff8';c.beginPath();c.ellipse(x-.4,y-.5,.65,1.2,0,0,Math.PI*2);c.fill();}
   }
   c.restore();
  }
 }
 selectAt(point,hit=this.targetAt(point),choices){
  if(!this.editing&&!this.inspector&&!this.carry&&!hit&&this.onBrookTap){
   const b=Forest.World.creekClue(this.state()),q=Forest.World.brookStone(this.state());
   if(b&&!b.stored){
    const y=(point.y-q.y)*this.h*390/this.w;
    const onWater=b.opened==null&&b.flow!=null&&y>=0&&y<130&&Math.abs(point.x-Forest.World.brookX(point.y,Forest.World.brookMouth(this.state())))*390<17;
    if((onWater||Forest.dist(point,q)<.086)&&this.onBrookTap())return;
   }
  }
  if(this.trailLights&&this.trailAvailable?.()){
   const q=this.camera.screen(point);
   if(this.trailLights.some(p=>Math.hypot(p.x-q.x,p.y-q.y)<25)){this.followLight();return;}
  }
  if(choices?.length>1&&this.onOverlap?.(point,choices))return;
  this.touchNature(point,hit);
  if(!hit&&this.followFrame&&this.onGroundTap?.(point))return;
  if(!hit&&this.pickFrame&&!this.editing&&!this.inspector&&!(choices&&this.skipPlantCard?.())&&Forest.World.areaContains(this.state(),point)){
   const id=this.plantAt(this.state(),point,true);
   if(id)return this.onSelect('patch',id);
  }
  this.onSelect(hit?.kind??null,hit?.id??null);
 }
 targetAt(point,choices){
  if(this.pickFrame){
   const target=this.pickAt(point,false,choices);
   if(target?.kind==='bamboo-foliage')return target.id?{kind:'patch',id:target.id}:null;
   const trace=this.habitatTraceAt(point);
   if(!target)return trace;
   // The pressed leaf is painted on its own pile. Prefer it only on its drawn edge.
   if(trace?.pile===target.id&&trace.distance<=8&&(!choices||choices.length<=1)){
    if(choices)choices.length=0;
    return trace;
   }
   return target;
  }
  const s=this.state(),pet=this.petAt(point);
  if(pet)return {kind:'pet',id:pet.id};
  const f=this.facilityAt(point);
  if(f)return {kind:'facility',id:f.id};
  const shelf=Forest.World.stoneShelves(s).find(q=>Forest.World.inside(s,point,Forest.World.shelfBounds(q)));
  if(shelf)return {kind:'patch',id:shelf.id};
  const boat=s.world?.lake?.boat;
  if(boat&&Forest.World.liquidLake(s)&&Forest.dist(boat,point)<.11)return {kind:'patch',id:'lily-boat'};
  const tree=Forest.Trees.active(s).reduce((nearest,t)=>{
   const distance=Forest.dist(t,point);
   return distance<.085&&(!nearest||distance<Forest.dist(nearest,point))?t:nearest;
  },null);
  if(tree)return {kind:'patch',id:tree.id};
  const p=s.patches.find(p=>Forest.dist(p,point)<.1)||(s.objects?.litter?.piles||[]).find(p=>Forest.dist(p,point)<.05)||
   (!this.editing&&Forest.MeadowGobi.piles(s).find(p=>Forest.dist(p,point)<.05));
  if(p)return {kind:'patch',id:p.id};
  const spring=Forest.Objects.springs(s).find(z=>Forest.dist(z,point)<.12);
  if(spring)return {kind:'spring',id:Forest.Objects.objectId(spring)};
  const canopy=Forest.Trees.active(s).find(t=>{
   const T=Forest.Trees,d=T.visual(t),offset=(point.x-t.x)*T.direction(t);
   if(d.sweep){
    const dx=offset/d.width+.046*d.sweep,dy=(point.y-t.y)/d.height;
    const v=(dy-d.rise*dx)/(1+d.rise*d.sweep),u=dx+d.sweep*v;
    return v<0&&v>-1&&u>-d.anchor&&u<1-d.anchor;
   }
   return point.y<t.y&&point.y>t.y-d.height&&offset>-d.width*d.anchor&&offset<d.width*(1-d.anchor);
  });
  return canopy?{kind:'patch',id:canopy.id}:this.habitatTraceAt(point);
 }
 springVisible(){return Forest.Objects.springs(this.state()).some(z=>{const p=this.camera.screen(z);return p.x>-30&&p.x<this.vw+30&&p.y>-30&&p.y<this.vh+30;});}

 hasMomentImage(player){
  return !!player?.clip&&this.inspector===player&&this.paintedMoment?.player===player&&this.paintedMoment.time===player.time;
 }
 /* 1.3.189 첫 장면 미리 그리기. 숲에 들어가 처음 그리는 한 장은 평소 한 장의 스무 배쯤 걸렸다: 바닥·지형·그림자처럼 한 번 구워 두고 쓰는
    그림 100여 장을 그 한 장 안에서 한꺼번에 만들기 때문이다(4배 늦춘 CPU에서 4.8초, 그동안 화면이 멎는다). 입장 화면이 떠 있는 동안 그 장을
    가려진 캔버스에 조금씩 미리 그려 둔다. 화면 캔버스에 처음 그려지는 그림(구운 캔버스·처음 푸는 그림)을 하나 그릴 때마다 시간을 보고,
    몫(budget)을 넘겼으면 그 장을 그만두고 다음 프레임에 처음부터 다시 그린다. 이미 한 번 그린 그림은 건너뛰므로 되풀이는 싸다.
    굽는 그림은 따로 둔 캔버스에 그려지고 화면 캔버스를 되읽는 곳은 없어서, 건너뛰어도 구운 결과는 평소와 같다.
    한 장이 끝까지 그려지면 primed. 평소 프레임이 한 번이라도 그려져도 primed다(frame). 그리는 동안 앱으로 나가는 알림(소리·관찰·대화)은 막는다. */
 static PRIME_STOP=Object.freeze({prime:'stop'});
 static PRIME_MUTE=['onMarker','onLeafBrush','onSnowTrail','onSharedMoment','onConversation','onJournalObservation','onCreekObservation','onNeighborSighting','onLiveHabitats'];
 primeStep(t,budget=12){
  if(this.primed)return true;
  if(!this.ready||!this.w||!this.vw||this.inspector)return false;
  const ctx=this.ctx,seen=this.primeSeen??=new WeakSet(),STOP=ForestScene.PRIME_STOP,start=performance.now(),muted={};
  const paint=ctx.drawImage;
  ctx.drawImage=function(image,...rest){
   if(seen.has(image))return;
   paint.call(this,image,...rest);seen.add(image);
   if(performance.now()-start>budget)throw STOP;
  };
  for(const key of ForestScene.PRIME_MUTE)if(typeof this[key]==='function'){muted[key]=this[key];this[key]=()=>{};}
  let whole=false,failed=false;
  try{this.phase=t/1000;this.dt=.033;this.resizeBacking();this.draw(this.dt);whole=true;}
  catch(error){failed=error!==STOP;}
  finally{
   delete ctx.drawImage;Object.assign(this,muted);this.ctx=ctx;
   // 그만둔 장은 save가 풀리지 않은 채 남는다. 상태를 통째로 되돌리고, 건너뛰며 그린 반쪽 그림도 지운다
   if(typeof ctx.reset==='function')ctx.reset();else{const width=this.canvas.width;this.canvas.width=width;}
   this.pickFrame=null;this.paintedMoment=null;this.journalSeen=null;this.habitatFrames=null;this.liveHabitatFrames=null;
  }
  this.primeSlices=(this.primeSlices||0)+1;
  // 진짜 오류면 여기서 붙잡지 않는다(평소 프레임이 같은 자리에서 알린다). 끝없이 되풀이되는 일도 없게 한도를 둔다
  if(whole||failed||this.primeSlices>=900){this.primed=true;this.primeSeen=null;}
  return !!this.primed;
 }
 frame(t){this.frameRequest=requestAnimationFrame(n=>this.frame(n));if(this.paused||!this.ready||!this.w||t-this.last<(this.frameGap||33))return;   /* 1.3.175: 바탕화면은 더 느리게 그린다(frameGap). 앱은 예전처럼 33ms */
  const elapsed=(t-this.last)/1000||.033;
  if(!this.inspector&&(this.liveWallpaper||this.state?.()?.settings?.adaptiveQuality!==false))globalThis.ForestRegionalArt?.sample(this,elapsed);
  this.dt=Math.min(.1,elapsed);this.last=t;
  const player=this.inspector;
  if(player?.clip&&(player.paused||player.finished)&&this.hasMomentImage(player))return;
  if(player){player.update(player.clip?elapsed:this.dt);this.phase=player.time;}
  else this.phase=t/1000;
  if(this.canvas)this.resizeBacking(this.worldPixelCap(elapsed));
  this.farLive=true;
  try{this.draw(this.dt);}finally{this.farLive=false;}
  if(this.groveArtAt!=null)this.trimGroveArt();
  this.lastDrawn=t;   // last is set before drawing and also advances when draw throws.
  if(!this.primed){this.primed=true;this.primeSeen=null;}
  this.paintedMoment=player?.clip?{player,time:player.time}:null;
  if(this.onSunlightGain)this.presentSunlight(t/1000);
  this.onShelterThanksFrame?.(t);
  this.onWalkInviteFrame?.();
 }
 drawGreeting(canvas,pet,{point=pet,time=0,reactionAge=null}={}){
  if(!this.ready)return;
  const s=this.state(),width=canvas.width,height=canvas.height,c=canvas.getContext('2d'),cal=this.cal();
  const treeStages=Forest.Trees.active(s).map(Forest.Trees.stage).join('');
  const key=[pet.id,point.x,point.y,width,height,s.layoutRevision,treeStages,s.world.regions.join(','),cal?.id,cal?.blend<.5,Math.floor((cal?.into??0)/90),Math.round((globalThis.ForestSeasonArt?.springBloom(s)??1)*6),Math.round(this.springAmt(cal)*8),Forest.Environment.timeKey(s),s.weather.kind,Math.round(Forest.World.iceState(s).amount*48)].join('|');
  if(this.greetingShot?.canvas!==canvas||this.greetingShot.key!==key){
   const scale=width/120,foot={x:width*.50,y:height*.66};
   const tx=foot.x-point.x*this.w*scale,ty=foot.y-point.y*this.h*scale;
   const shot=this.greetingShot={canvas,key,foot,scale,last:-Infinity,background:ForestEffects.canvas(width,height)};
   this.drawGreetingGround(shot.background,{scale,tx,ty,time,cal});
  }
  const shot=this.greetingShot,greeting=reactionAge!==null,reduced=s.settings.reducedMotion;
  if(shot.greeted===greeting&&(reduced||time-shot.last<1/24))return;
  shot.greeted=greeting;shot.last=time;
  c.drawImage(shot.background,0,0);
  const growth=Forest.Shelter.growth(pet),foot=shot.foot,scale=shot.scale,direction=this.facing?.[pet.id]||1;
  ForestSurfaces.wash(c,foot.x,foot.y,9*growth*scale,2*growth*scale,'68,61,42',.20,1);
  c.save();
  c.translate(foot.x,foot.y);
  c.scale(pet.species==='madi'?-direction:pet.species==='dico'?1:direction,1);
  c.scale(48*growth*scale/1254,48*growth*scale/1254);
  c.translate(-627,-1065.9);
  ForestRig.draw(c,globalThis.ForestCoatArt?.forPet(this.assets,pet,true)??this.assets,{
   species:pet.species,young:pet.visualStage<2,stage:pet.visualStage,kind:pet.species==='madi'?(greeting?'greet':'peek'):'idle',
   phase:reduced?0:(reactionAge??time),expression:greeting?'happy':'neutral',reduced,personality:pet.personality
  });
  c.restore();
  ForestEffects.gradeOver(c,s,width,height);
 }
 drawGreetingGround(canvas,{scale,tx,ty,time,cal}){
  const s=this.state(),c=canvas.getContext('2d'),w=this.w,h=this.h,vw=canvas.width,vh=canvas.height;
  const screen=p=>({x:p.x*w*scale+tx,y:p.y*h*scale+ty});
  const view={x0:-tx/(w*scale),y0:-ty/(h*scale),x1:(vw-tx)/(w*scale),y1:(vh-ty)/(h*scale)};
  // On-screen terrain methods are reused with a fixed camera, so the portrait never moves the player's camera.
  const scene=Object.assign(Object.create(this),{ctx:c,vw,vh,phase:time,camera:{scale,screen},preview:{},objectExpansionPreview:null,_prints:null,shoreFish:null,treeStageChanges:null,_lifePos:null,antScoutMemo:null});
  const region=Forest.World.bounds(s);
  this.drawPaper(c,vw,vh,cal);
  c.save();c.translate(tx,ty);c.scale(scale,scale);
  const trees=Forest.Trees.drafts(s,{}).filter(t=>!t.stored).sort((a,b)=>a.y-b.y);
  scene.drawLandscape(c,w,h,s,trees,cal,view);
  c.beginPath();c.rect(region.x0*w,region.y0*h,(region.x1-region.x0)*w,(region.y1-region.y0)*h);c.clip();
  scene.drawTreeGround(c,s,trees,w,h,cal,view);
  for(const f of s.shelters?.facilities||[])scene.shelterArt(f);
  scene.drawStoneShelf(c,s,w,h);
  const {patches,springs}=Forest.objectDrafts(s,{});
  const visible=patches.filter(p=>overlapsView(view,p.x-.27,p.y-.25,p.x+.27,p.y+.08)).sort((a,b)=>a.y-b.y);
  for(const p of visible)scene.terrain(p);
  scene.drawFallen(false);
  scene.springFlow(springs.filter(p=>overlapsView(view,p.x-.3,p.y-.16,p.x+.3,p.y+.16)));
  for(const layer of scene.vegetationLayers(trees,visible,view))scene.paintVegetation(c,layer,w,h,cal);
  c.restore();
 }
 presentSunlight(now){
  const s=this.state(),gain=s.sunlight?.gain;
  if(this.sunlightPreview!==this.inspector){
   this.sunlightPreview=this.inspector;
   this.sunlightSeen=this.inspector?-1:s.worldTick;
   this.sunlightPulse=null;
  }
  if(gain&&gain.tick>(this.sunlightSeen??-1)&&gain.tick>=(s.worldTick-1)){
   this.sunlightSeen=gain.tick;
   if(this.inspector||gain.tick>(this.silentTick??-1)){
    const pulse=this.sunlightPulse;
    const amount=pulse&&now-pulse.at<.45?pulse.amount+gain.amount:gain.amount;
    this.sunlightPulse={...gain,amount,at:now};
   }
  }
  const pulse=this.sunlightPulse;
  const age=now-(pulse?.at??0);
  const pet=pulse&&s.individuals.find(p=>p.id===pulse.id&&p.active);
  const pos=pet&&this.display[pet.id];
  if(!pos||age>=1.25||this.carry?.id===pet.id||this.editing||this.facilityPreview||this.restorePreview){
   this.onSunlightGain(null);
   return;
  }
  const reduced=s.settings.reducedMotion;
  const xy=this.camera.screen(pos);
  const y=xy.y-this.petSize(pet)*this.camera.scale*.83-6-(reduced?0:age*13);
  const visible=xy.x>=12&&xy.x<=this.vw-12&&y>=12&&y<this.camera.visibleHeight;
  this.onSunlightGain(visible?{
   x:xy.x,y,amount:pulse.amount,opacity:reduced?1:Math.min(1,(1.25-age)*4)
  }:null);
 }
 landed(id){this.landing={id,until:this.phase+.8};const p=this.state().individuals.find(p=>p.id===id);this.display[id]={x:p.x,y:p.y};}
 // A friend standing on (or climbing) the sun rock is drawn over it, not hidden by the rock's occlusion pass.
 onRock(pos,id){return Forest.Space.obstacles(this.state()).some(t=>t.type==='rock'&&(!id||t.id===id)&&((pos.x-t.x)/t.rx)**2+((pos.y-t.y)/t.ry)**2<1);}
 rainPuddle(pool,reflection){
  const c=this.ctx,s=this.state(),x=pool.point.x*this.w,y=pool.point.y*this.h;
  const rain=Forest.Environment.precipitation(s,'rain'),drying=rainPoolDrying(s,rain);
  const {level,wide,high,edge,water}=ForestSurfaces.rainPoolPaint(pool,this.w,drying);
  const depth=Math.min(1,Math.max(level,pool.amount/1.35)),seed=pool.point.x*7+pool.point.y*3;
  ForestSurfaces.wash(c,x,y,wide*1.08,high*1.12,'133,126,104',.075*Math.sqrt(level)*edge,seed);
  if(water>0)ForestSurfaces.wash(c,x,y,wide,high,'119,154,150',.57*Math.sqrt(depth)*water,seed);
  if(reflection&&s.weather.kind!=='rain'&&s.weather.kind!=='snow'&&rain<.12&&water>.04)
   this.puddleReflection(c,pool,{x,y,wide,high,seed,strength:water*gentle(1-rain/.12)},reflection);
  if(rain>.05&&water>.025&&!s.settings.reducedMotion){
   c.save();
   ForestSurfaces.outline(c,x,y,wide,high,seed);c.clip();
   const shore=ForestSurfaces.waveShore(x,y,wide,high,seed);
   for(let i=0;i<2;i++){
    const age=(this.phase*(.60+rain*.45)+seed*.17+i*.51)%1;
    const k=.08+.40*(1-(1-age)**1.6);
    ForestSurfaces.waveStroke(c,x+wide*(i-.5)*.62,y+high*(.08-i*.23),wide*k,high*k,
     .76-.28*age,.50*(1-age)*Math.sqrt(rain)*water,.10,seed+i*2.7+age*4,shore);
   }
   c.restore();
  }
 }
 puddleReflection(c,pool,paint,{trees,cal,steps,time,still}){
  const {x,y,wide,high,seed,strength}=paint;
  const colour=cal.id==='winter'?'180,197,206':cal.id==='autumn'?'216,220,199':'193,222,219';
  const hits=still?[]:steps.filter(step=>((step.id!=null&&step.id===pool.id)||step.pool?.point.x===pool.point.x&&step.pool?.point.y===pool.point.y)&&
   time>=step.tick+step.fraction&&time<step.tick+step.fraction+step.seconds);
  const impulse=hits.reduce((sum,hit)=>{
   const age=time-hit.tick-hit.fraction;
   return sum+Math.sin(age*(hit.drip?23:15))*(1-age/hit.seconds)*(hit.drip?.37*hit.alpha:1);
  },0);
  const wave=Math.max(-1.2,Math.min(1.2,impulse));
  c.save();ForestSurfaces.outline(c,x,y,wide,high,seed);c.clip();
  const sky=c.createLinearGradient(x,y-high,x,y+high);
  sky.addColorStop(0,'rgba('+colour+','+(.49*strength)+')');
  sky.addColorStop(.46,'rgba('+colour+','+(.30*strength)+')');
  sky.addColorStop(1,'rgba('+colour+',0)');
  c.fillStyle=sky;c.fillRect(x-wide*1.2,y-high*1.2,wide*2.4,high*2.4);

  const T=Forest.Trees;
  let tree=null,reach=.27;
  for(const t of trees){
   if(T.stage(t)<1)continue;
   const distance=Forest.Space.distance(t,pool.point);
   if(distance<reach){tree=t;reach=distance;}
  }
  if(tree){
   const type=T.kind(tree.id),atlas=this.assets[type+'Seasons'];
   if(atlas){
    const cell=Math.max(0,Forest.Environment.SEASONS.indexOf(cal.id));
    const sw=atlas.width/2,sh=atlas.height/2,d=T.visual(tree);
    const width=wide*2.15,height=high*2.6,dir=T.direction(tree);
    const offset=Math.max(-.85,Math.min(.85,(tree.x-pool.point.x)*5))*wide;
    c.save();c.translate(x+offset+wave*wide*.075,y-high*.96);c.transform(dir,0,wave*.17,-1,0,0);
    if(d.sweep)c.transform(1,d.rise*height/width,-d.sweep*width/height,1,-d.sweep*width*.046,0);
    c.globalAlpha*=strength*(.58-.30*reach/.27);
    const frame=cherryCrown(this,d.sweep&&!d.planted&&tree.id,atlas,'main',cell);
    c.drawImage(frame,(cell%2)*sw,Math.floor(cell/2)*sh,sw,sh,-width*d.anchor,-height,width,height);
    c.restore();
   }
  }
  const shore=hits.length&&ForestSurfaces.waveShore(x,y,wide,high,seed);
  for(const hit of hits){
   const age=(time-hit.tick-hit.fraction)/hit.seconds,k=hit.drip?.55:1;
   const spread=1-(1-age)**1.4;
   ForestSurfaces.waveStroke(c,hit.point.x*this.w,hit.point.y*this.h,wide*(.09+spread*1.3)*k,high*(.11+spread*.83)*k,
    hit.drip?.76:.62,.54*strength*(1-age)*(hit.drip?hit.alpha:1),.12,seed+hit.tick+age*4,shore);
  }
  c.restore();
 }
 terrain(p,foreground=false,paintShadeBase=true,reflection){const type=Forest.Objects.kindOf(p.id),c=this.ctx,im=this.sa('terrain'),ix={rock:0,moss:1,shade:2,crevice:3,litter:4}[type];if(ix===undefined)return;
  const s=this.state(),size={rock:.28,moss:.3,shade:.34,crevice:.25,litter:.23}[type]*this.w*(this.objectExpansionPreview?.id===p.id?this.objectExpansionPreview.scale:Forest.Objects.scale(s,p.id)),sh=im.height/2,sw=im.width/3,x=p.x*this.w,y=p.y*this.h;
  const wet=Math.max((p.film||0)*.65,Math.max(0,Math.min(1,(Forest.moisture(p)-20)/60)));
  if(!foreground){
   c.save();
   if(p.flip){c.translate(2*x,0);c.scale(-1,1);}
   ForestSurfaces.ground(c,type===p.id?p:{...p,id:type},x,y,size,p.film||0);
   c.restore();
   if(type==='rock'||type==='crevice'||type==='moss'){
    globalThis.ForestSeasonalLight?.grounded(c,Forest.Environment.solar(s),im,
     [x-size/2,y-size*.75,size,size],p.flip,type,type==='moss'?.08:.21,[(ix%3)*sw,Math.floor(ix/3)*sh,sw,sh]);
   }
   if(type==='shade'){
    c.save();
    if(p.flip){c.translate(2*x,0);c.scale(-1,1);}
    const light=Forest.Environment.solar(s),mirror=p.flip?-1:1;
    const span=size*.43,sy=y-size*.032;
    // Paint in local space; mirror the sun as well when the object is
    // flipped. A thin ink contact remains underneath the object at night.
    const dx=mirror*light.cast*span*.95;
    ForestSurfaces.wash(c,x,sy,span*.90,size*.047,'65,67,46',.28,1.5);
    if(light.direct>.01){
     ForestSurfaces.wash(c,x+dx*.75,sy+size*.043,span*.86,size*.065,
      '62,67,65',.37*light.direct,1.1);
     ForestSurfaces.wash(c,x+dx*.91+span*.32,sy+size*.019,span*.58,size*.041,
      '76,72,60',.22*light.direct,3.7);
    }
    c.restore();
   }
   const pool=globalThis.ForestAfterRain?.rainPool(s,p,s.weather.kind==='rain'?undefined:ForestSurfaces.RAIN_POOL_PAINT_MIN);
   if(pool&&s.weather.kind!=='snow')this.rainPuddle({...pool,id:p.id},reflection);
  }
  if(type==='shade'){if(paintShadeBase&&this.assets.shadePlant)this.canopy(p,'base');return;}
  c.save();c.translate(x,y);if(p.flip)c.scale(-1,1);
  if(type==='litter'&&s.objects){
   if(this.groundSnowLayer?.art)c.globalAlpha*=1-.86*this.objectSnowAt(p);
   this.drawLitter(p,size,wet);
   this.rememberPick(c,'patch',p.id,[-size*.4,-size*.39,size*.8,size*.3],ctx=>{
    ctx.beginPath();ctx.ellipse(0,-size*.24,size*.4,size*.15,0,0,2*Math.PI);ctx.fill();
   });
   c.restore();return;
  }
  this.rememberSprite(c,'patch',p.id,im,[-size/2,-size*.75,size,size],[(ix%3)*sw,Math.floor(ix/3)*sh,sw,sh]);
  if(type==='litter'&&this.litterShadow){c.save();c.drawImage(this.litterShadowSoft||this.litterShadow,-size/2,-size*.75+size*.009,size,size);c.restore();}
  const moss=type==='moss'&&globalThis.forestMossTile;
  if(moss){
   const T=c.getTransform();
   const wetArt=this.wetTile(im,ix,wet,size*Math.max(Math.hypot(T.a,T.b),Math.hypot(T.c,T.d)));
   const snow=Math.max(this.objectSnowAt(p),(p.snowWater||0)/(12*(p.exposure||1)));
   const tile=moss(wetArt||im,wetArt?null:[sw,0,sw,sh],this.cal(),snow);
   c.drawImage(tile,-size/2,-size*.75,size,size);
  }else {/* 1.1.6: the damp look (brightness/saturate by wetness) is baked into the object's tile once per wetness step instead of a filter pass every frame */const src=type==='litter'&&this.litterPicked&&s.individuals.some(q=>q.target===p.id&&q.motion?.kind==='litter')?this.litterPicked:im,T=c.getTransform(),t=this.wetTile(src,ix,wet,size*Math.max(Math.hypot(T.a,T.b),Math.hypot(T.c,T.d)));if(t)c.drawImage(t,0,0,t.width,t.height,-size/2,-size*.75,size,size);else c.drawImage(src,(ix%3)*sw,Math.floor(ix/3)*sh,sw,sh,-size/2,-size*.75,size,size);}
  if(s.world.rockMoss?.[p.id]>0)globalThis.paintRockMoss(c,type,s.world.rockMoss[p.id],[-size/2,-size*.75,size,size],this.cal(),this.objectSnowAt(p));
  c.restore();
  if(!moss&&(p.snowWater||0)>.01){this.snowTiles??={};if(!this.snowTiles[p.id]){const tile=ForestEffects.canvas(sw,sh);tile.getContext('2d').drawImage(im,(ix%3)*sw,Math.floor(ix/3)*sh,sw,sh,0,0,sw,sh);this.snowTiles[p.id]=tile;}
   c.save();if(p.flip){c.translate(2*x,0);c.scale(-1,1);}
   ForestEffects.snow(c,this.snowTiles[p.id],p.snowWater/(12*p.exposure),x-size/2,y-size*.75,size,size);c.restore();}
 }
 drawLitter(p,size,wet,quantity,compost){const c=this.ctx,s=this.state(),cap=Forest.Objects.capacity(s,'litter');quantity??=Math.min(5,p.O/cap*5);compost??=p.U>.01?Math.min(1,.35+p.U/40):0;
  if(compost>0){this.compostStain(0,-size*.24,size*.34,size*.085,compost,7);
   // A few rotted, darkened leaf fragments show this is where leaves broke down (only when no raw leaves remain).
   if(quantity<.5){const shapes=this.leafShapes;for(let k=0;k<3;k++){const a=k*2.1+.4,pts=shapes[(k*2+1)%shapes.length],cx=pts.reduce((v,q)=>v+q[0],0)/pts.length,cy=pts.reduce((v,q)=>v+q[1],0)/pts.length,ls=size*.95;c.save();c.globalAlpha=.85*Math.min(1,compost+.3);c.translate(Math.cos(a)*size*.16,-size*.24+Math.sin(a)*size*.035);c.scale(1,.55);c.rotate(a*1.7);c.scale(ls/512,ls/512);c.translate(-cx,-cy);{const sp=this.bakeLeaf((k*2+1)%shapes.length,this.leafQ(c,1),{filter:'saturate(.8) brightness(.97)'});c.drawImage(sp.cv,sp.x0,sp.y0,sp.w,sp.h);}c.restore();}}}
  const leaves=this.leafShapes;
  const cal=this.cal(),spring=this.springAmt(cal),wq=Math.round(wet*20)/20;
  const filter=wq>0?`brightness(${1-.18*wq}) saturate(${1+.12*wq})`:'';
  leaves.forEach((pts,i)=>{
   const alpha=Math.max(0,Math.min(1,quantity-i));
   if(!alpha)return;
   c.save();c.scale(size/512,size/512);c.translate(-768,-896);
   const petal=spring>0&&this.assets[i%2?'prop_cherry-1':'prop_cherry-2'];
   if(petal){
    const x=pts.reduce((total,q)=>total+q[0],0)/pts.length,y=pts.reduce((total,q)=>total+q[1],0)/pts.length;
    const scale=(59+i%3*9)/Math.max(petal.width,petal.height),w=petal.width*scale,h=petal.height*scale;
    c.save();c.globalAlpha*=alpha*spring;c.translate(x,y);c.rotate(i*1.8);
    c.drawImage(petal,-w/2,-h/2,w,h);c.restore();
   }
   const raw=alpha*(petal?1-spring:1);
   if(raw>0){
    c.globalAlpha*=raw;
    const sp=this.bakeLeaf(i,this.leafQ(c,1),{dy:1.5,sa:.18,filter,...this.litterTint(cal,i)});
    c.drawImage(sp.cv,sp.x0,sp.y0,sp.w,sp.h);
   }
   c.restore();
  });
 }
 // Compost soaked into the ground: a soft, uneven brown stain (no dots), stronger with more compost.
 // Crowns can shed together in autumn. Reuse the same ink wash, bounded
 // to twelve small tiles, instead of building four gradients per root per frame.
 fernHumusStain(x,y,rx,ry,amount,seed){
  const tiles=this.fernHumusTiles??=[],k=seed%12,c=this.ctx;
  let tile=tiles[k];
  if(!tile){
   tile=tiles[k]=document.createElement('canvas');tile.width=96;tile.height=40;
   this.compostStain.call({ctx:tile.getContext('2d')},48,20,44,16.5,1,k);
  }
  const alpha=c.globalAlpha;
  c.globalAlpha=alpha*amount;
  c.drawImage(tile,x-rx*48/44,y-ry*20/16.5,rx*96/44,ry*40/16.5);
  c.globalAlpha=alpha;
 }
 compostStain(x,y,rx,ry,amount,seed){const c=this.ctx,a=Math.max(0,Math.min(1,amount));if(a<=0)return;c.save();
  for(let k=0;k<4;k++){const ox=Math.cos(seed+k*1.9)*rx*.28,oy=Math.sin(seed*1.3+k*2.4)*ry*.3,r=rx*(.55+.18*((k+seed)%3)/2),g=c.createRadialGradient(x+ox,y+oy,0,x+ox,y+oy,r);g.addColorStop(0,`rgba(146,112,70,${.24*a})`);g.addColorStop(.6,`rgba(158,132,94,${.1*a})`);g.addColorStop(1,'rgba(160,134,96,0)');c.fillStyle=g;c.beginPath();c.ellipse(x+ox,y+oy,r,r*ry/rx,0,0,Math.PI*2);c.fill();}
  c.restore();}
 get leafShapes(){return ForestScene.LEAVES??=[[[594,713],[626,710],[669,704],[706,711],[738,731],[764,742],[755,763],[708,780],[662,774],[632,757],[610,731]],[[746,695],[778,677],[806,678],[835,688],[852,703],[867,704],[848,725],[811,742],[786,739],[765,725]],[[782,773],[826,750],[864,732],[900,734],[934,744],[955,738],[947,754],[919,780],[882,803],[845,806],[817,794]],[[565,820],[598,792],[631,790],[657,788],[679,782],[669,808],[653,828],[621,838],[591,834]],[[692,799],[730,786],[766,785],[796,803],[825,823],[840,829],[815,846],[775,863],[745,858],[717,841]]];}
 // v2.24 sectors: loose leaves (one each, no compost) and piles (5~12 raw leaves + compost) on the ground.
 drawFallenLeaf(x,y,rot,size,idx,alpha=1){const cal=this.cal(),sp=this.springAmt(cal);if(sp>0){const im=idx%3?null:this.assets[idx%2?'prop_cherry-1':'prop_cherry-2'];if(im){const c=this.ctx,k=size*.36/Math.max(im.width,im.height);const pc=Math.cos(rot),ps=Math.sin(rot);c.save();c.globalAlpha*=alpha*sp;c.transform(pc,.7*ps,-ps,.7*pc,x,y);c.drawImage(im,-im.width*k/2,-im.height*k/2,im.width*k,im.height*k);c.restore();}if(sp>=1)return;alpha*=1-sp;}const c=this.ctx,shapes=this.leafShapes,si=idx%shapes.length,mid=ForestScene.LEAF_MID??=shapes.map(pts=>[pts.reduce((v,q)=>v+q[0],0)/pts.length,pts.reduce((v,q)=>v+q[1],0)/pts.length]),cx=mid[si][0],cy=mid[si][1];
  // 1.1.6: every fallen leaf used to run a blur filter for its shadow plus a clipped texture draw each frame (in the browser
  // that was over half a frame with a few dozen leaves). Each leaf shape is now baked once into a small sprite (texture,
  // blurred shadow, winter/autumn tint) at the screen's resolution and drawn with the same transform.
  const sp2=this.bakeLeaf(si,this.leafQ(c,size/512),{dy:1.75,sa:.16,...this.litterTint(cal,idx)});
  // 1.3.221: 옮기기·눕히기·돌리기·줄이기를 변환 한 번으로 합친다(잎 한 장에 호출 여덟 번 → 네 번, 같은 그림)
  const k=size/512,ca=Math.cos(rot)*k,sa=Math.sin(rot)*k,ta=ca,tb=.62*sa,tc=-sa,td=.62*ca;
  c.save();c.globalAlpha*=alpha;c.transform(ta,tb,tc,td,x-ta*cx-tc*cy,y-tb*cx-td*cy);c.drawImage(sp2.cv,sp2.x0,sp2.y0,sp2.w,sp2.h);c.restore();}
 // 1.1.6: a leaf shape baked once into a sprite in leaf (512) space at scale q: optional blurred shadow, the terrain
 // texture clipped to the shape (with a one-time filter), winter white and autumn tint. Drawn later with the leaf's transform.
 // 1.1.6: one terrain tile with the damp filter baked in, per source image, tile and wetness step (1/20); null when dry
 wetTile(im,ix,wet,dev){const wq=Math.round(Math.max(0,Math.min(1,wet))*20)/20;if(wq<=0||!im)return null;this.wetTiles??=new WeakMap();let bank=this.wetTiles.get(im);if(!bank)this.wetTiles.set(im,bank=new Map());const sw=im.width/3,sh=im.height/2,px=Math.min(sw,Math.max(16,Math.ceil((dev||sw)/8)*8)),key=ix+'|'+wq+'|'+px;let t=bank.get(key);
  if(!t){/* baked at the size it is drawn on screen (like the old filtered draw, which filtered after scaling down) */t=document.createElement('canvas');t.width=px;t.height=Math.round(px*sh/sw);const g=t.getContext('2d');g.filter=`brightness(${1-.18*wq}) saturate(${1+.12*wq})`;g.drawImage(im,(ix%3)*sw,Math.floor(ix/3)*sh,sw,sh,0,0,t.width,t.height);bank.set(key,t);if(bank.size>24)bank.delete(bank.keys().next().value);}return t;}
 bakeLeaf(si,q,o={}){const terr=this.sa('terrain'),pts=this.leafShapes[si],key=si+'|'+q.toFixed(4)+'|'+(o.dy??'')+'|'+(o.sa??'')+'|'+(o.filter||'')+'|'+(o.wi||0)+'|'+(o.au||0)+'|'+(o.su||0)+'|'+(o.tint||0);
  this.leafSprites??=new WeakMap();let bank=this.leafSprites.get(terr);if(!bank)this.leafSprites.set(terr,bank=new Map());let sp=bank.get(key);if(sp)return sp;
  let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;for(const [px,py] of pts){x0=Math.min(x0,px);y0=Math.min(y0,py);x1=Math.max(x1,px);y1=Math.max(y1,py);}const m=4+8/q;x0-=m;y0-=m;x1+=m;y1+=m+(o.dy||0);
  const cv=document.createElement('canvas');cv.width=Math.max(1,Math.ceil((x1-x0)*q));cv.height=Math.max(1,Math.ceil((y1-y0)*q));const g=cv.getContext('2d');g.scale(q,q);g.translate(-x0,-y0);
  const shape=()=>{g.beginPath();pts.forEach(([px,py],j)=>j?g.lineTo(px,py):g.moveTo(px,py));g.closePath();};
  if(o.sa){g.save();g.translate(0,o.dy||0);g.filter='blur(3px)';shape();g.fillStyle=`rgba(62,48,27,${o.sa})`;g.fill();g.restore();}
  g.save();shape();g.clip();if(o.filter)g.filter=o.filter;g.drawImage(terr,0,0);g.filter='none';
  if(o.su>0){
   g.globalCompositeOperation='color';g.globalAlpha=o.su;
   g.fillStyle=ForestRig.litterColors('summer',o.tint)[0];g.fillRect(x0,y0,x1-x0,y1-y0);
  }
  if(o.au>0){
   g.globalCompositeOperation='multiply';g.globalAlpha=o.au;
   g.fillStyle=ForestRig.litterColors('autumn',o.tint)[0];g.fillRect(x0,y0,x1-x0,y1-y0);
  }
  if(o.wi>0){
   g.globalCompositeOperation='source-over';g.globalAlpha=.6*o.wi;
   g.fillStyle='#f8f8f5';g.fillRect(x0,y0,x1-x0,y1-y0);
  }
  g.restore();
  sp={cv,x0,y0,w:x1-x0,h:y1-y0};bank.set(key,sp);if(bank.size>400)bank.delete(bank.keys().next().value);return sp;}
 leafQ(c,scale){const T=c.getTransform(),dev=Math.max(Math.hypot(T.a,T.b),Math.hypot(T.c,T.d))*scale;return Math.pow(1.25,Math.ceil(Math.log(Math.max(.05,dev))/Math.log(1.25)));}
 springAmt(cal=this.cal()){
  const amount=seasonAmount(cal,'spring'),art=globalThis.ForestSeasonArt;
  if(!amount||!art||!Number.isFinite(cal?.into))return amount;
  const s=this.state(),cache=this.cherrySource;
  if(cache?.state!==s||cache.tick!==s.worldTick||cache.layout!==s.layoutRevision){
   this.cherrySource={state:s,tick:s.worldTick,layout:s.layoutRevision,amount:Math.max(0,...Forest.Trees.active(s).map(Forest.Trees.blossoms))};
  }
  return Math.min(amount,art.style(cal,'petals'))*art.springPetals(s)*this.cherrySource.amount;
 }
 litterTint(cal,index){
  const su=Math.round(seasonAmount(cal,'summer')*17)/20,au=Math.round(seasonAmount(cal,'autumn')*11)/20;
  return {su,au,wi:Math.round(seasonAmount(cal,'winter')*20)/20,tint:su||au?index%4:0};
 }
 // v2.24 sectors: loose leaves (one each, no compost) and piles (5~12 raw leaves heaped in a low mound, compost beneath).
 leafFootfalls(s,{leaves,piles}){
  if(this.inspector?.clip){
   const hit=this.inspector.clip.leafBrush;
   return !s.settings.reducedMotion&&hit?new Map([[hit.key,{...hit,start:hit.tick+hit.offset}]]):null;
  }
  if(s.mode!=='game'||s.settings.reducedMotion||this.inspector||this.editing||!leaves.length&&!piles.length){
   this.leafFootfallFrame=null;return null;
  }
  const previous=this.leafFootfallFrame;
  if(previous?.tick===s.worldTick)return previous.hits;
  const hits=new Map(),ratio=Forest.Space.ASPECT,at=this.tickAt??this.phase,lake=s.world?.lake;
  const old=previous?.tick<s.worldTick?previous.hits:null;
  const free=[];
  for(const l of leaves){
   const h=old?.get(l.id);
   if(h?.x===l.x&&h.y===l.y&&h.moved===l.moved)hits.set(l.id,h);
   else free.push({key:l.id,x:l.x,y:l.y,moved:l.moved,art:l.id});
  }
  const spring=piles.length?this.springAmt():0;
  const brushedPiles=new Map();
  for(const p of piles){
   const count=pileCount(p),seed=pileSeed(p),radius=pileRadius(p);
   if(count<=0)continue;
   const edge=[];
   // Select from the same outer leaves drawn later in this pass.
   for(let k=Math.floor(count/2);k<count;k++){
    const leaf=pileLeaf(k,count,seed,radius,!p.kind),key=pileLeafKey(p,k);
    if(spring>=1&&(leaf.art%3||!this.assets[leaf.art%2?'prop_cherry-1':'prop_cherry-2']))continue;
    const hit=old?.get(key);
    if(samePile(hit,p,count)){
     hits.set(key,hit);
     if(at-hit.start<1.15)brushedPiles.set(p.id,hit);
    }else edge.push({key,x:p.x+leaf.dx,y:p.y+leaf.dy*this.w/this.h,art:leaf.art,
     pile:{id:p.id,count,pileX:p.x,pileY:p.y,born:p.born}});
   }
   if(!brushedPiles.has(p.id))free.push(...edge);
  }
  if(free.length)for(const p of s.individuals){
   const m=p.motion,stroll=p.stroll,last=p.lastObject;
   if(!p.active||p.mounted||this.carry?.id===p.id||lake?.boat?.rider===p.id||lake?.swim?.ids.includes(p.id)||
      m?.tick!==s.worldTick||!m.distance||!(m.path?.length>1)||!GROUND_STEPS.has(m.kind)||
      m.rainPair||m.rainSip||stroll?.puddle||stroll?.board||stroll?.ice||stroll?.perch||stroll?.shelf||
      last?.tick===s.worldTick&&last.kind==='rest'&&Forest.Objects.kindOf(last.object)==='crevice')continue;
   let elapsed=0;
   for(let j=1;j<m.path.length;j++){
    const a=m.path[j-1],b=m.path[j],dx=b.x-a.x,dy=(b.y-a.y)*ratio,len=Math.hypot(dx,dy);
    if(!len)continue;
    for(const l of free){
     if(outsideSegment(l.x,a.x,b.x,LEAF_TOUCH)||outsideSegment(l.y,a.y,b.y,LEAF_TOUCH/ratio))continue;
     const lx=l.x-a.x,ly=(l.y-a.y)*ratio,u=Math.max(0,Math.min(1,(lx*dx+ly*dy)/(len*len)));
     const gap=Math.hypot(lx-dx*u,ly-dy*u);
     if(gap>=LEAF_TOUCH||Forest.World.inWater(s,l)||Forest.World.onIce(s,l))continue;
     const start=at+(elapsed+len*u)/m.distance*(m.duration||1);
     const prior=l.pile?brushedPiles.get(l.pile.id):hits.get(l.key);
     if(prior?.start<=start)continue;
     const side=Math.sign(dx*ly-dy*lx)||(l.art%2?1:-1);
     const contact=1-gap/LEAF_TOUCH,push=l.pile ? .008+.012*contact : .018*contact;
     const hit={key:l.key,x:l.x,y:l.y,moved:l.moved,actor:p.id,start,tick:s.worldTick,offset:start-at,...l.pile,
      dx:(.28*dx-side*dy)*push/len,dy:(.28*dy+side*dx)*push/(ratio*len),rot:side*push*12};
     if(l.pile){
      if(prior)hits.delete(prior.key);
      brushedPiles.set(l.pile.id,hit);
     }
     hits.set(l.key,hit);
    }
    elapsed+=len;
   }
  }
  this.leafFootfallFrame={tick:s.worldTick,hits};
  return hits;
 }
 leafFootfallHit(hits,key){
  const hit=hits?.get(key);
  if(hit&&hit.actor===this.carry?.id&&this.carry.phaseStart<=hit.start){
   hits.delete(key);return null;
  }
  return hit;
 }
 drawBrushedLeaf(x,y,rot,size,index,alpha,hit,view){
  if(!hit){this.drawFallenLeaf(x,y,rot,size,index,alpha);return;}
  const age=this.phase-hit.start,u=Math.max(0,Math.min(1,age/LEAF_SETTLE)),settle=1-(1-u)**3;
  if(view&&age>0&&!hit.heard){
   hit.heard=true;
   const visibleArt=this.springAmt()<1||index%3===0&&this.assets[index%2?'prop_cherry-1':'prop_cherry-2'];
   const wx=x/this.w,wy=y/this.h;
   if(age<LEAF_SETTLE&&hit.tick>(this.silentTick??-1)&&!this.paused&&!this.inspector&&visibleArt&&
      overlapsView(view,wx,wy,wx,wy)){
    this.onMarker?.('leaf-brush:'+hit.actor+':'+hit.tick+':'+hit.key,'groom',hit.actor,{level:.32,duration:.43});
    if(hit.id!==undefined)this.onLeafBrush?.(hit);
   }
  }
  this.drawFallenLeaf(x+hit.dx*this.w*settle,y+hit.dy*this.h*settle,
   rot+hit.rot*(settle+Math.sin(Math.PI*u)*.25),size,index,alpha);
 }
 // Retain only the current bend. While dragging use a light centreline
 // preview, then bake the watercolour and the exposed bank on release.
 brookWash(q,mouth,preview){
  const W=Forest.World,old=this.brookTile;
  const curve=mouth.curve,key=[curve.a,curve.b,curve.u,curve.v].join();
  if(old&&old.key===key&&old.slope===mouth.slope&&old.x===q.x&&old.y===q.y&&old.mx===mouth.x&&old.my===mouth.y&&old.preview===preview)return old;
  const samples=[],length=(mouth.y-q.y)*624,H=Math.ceil(length+8);
  let lo=0,hi=0,arc=0;
  const path=W.brookPath(mouth,q),count=Math.ceil((length+Math.abs(mouth.x-q.x)*160)*(preview?.95:1.7));
  for(let i=0;i<=count;i++){
   const u=i/count,p=path(u);
   const x=(p.x-q.x)*390,y=(p.y-q.y)*624;
   const prev=samples.at(-1);
   if(prev)arc+=Math.hypot(x-prev.x,y-prev.y);
   samples.push({x,y,u,arc});lo=Math.min(x,lo);hi=Math.max(x,hi);
  }
  const left=Math.floor(lo-39),width=Math.ceil(hi+39-left),res=preview?1:2;
  const make=()=>{
   const tile=document.createElement('canvas');
   tile.width=res*width;tile.height=res*H;
   const g=tile.getContext('2d');
   g.setTransform(res,0,0,res,-left*res,0);
   return g;
  };
  const g=make(),bank=make(),A=this.assets;
  let seed=345;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const dab=(ctx,x,y,w,h,color,angle=0)=>{
   ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(x,y,w,h,angle,0,7);ctx.fill();
  };
  // Use the same wash while dragging. The convex bank widens on a bend,
  // while the inside accumulates gravel. Leave the centreline smooth.
  const reach=Math.max(2,Math.round(count*.046)),size=Math.min(1,length/275);
  const bell=(x,w)=>Math.exp(-(x*x)/(w*w));
  for(let i=0;i<=count;i++){
   const p=samples[i],t=p.u,d=p.arc;
   const a=samples[Math.max(0,i-reach)],b=samples[Math.min(count,i+reach)];
   const turn=Math.atan2(b.y-p.y,b.x-p.x)-Math.atan2(p.y-a.y,p.x-a.x);
   const bend=Math.sin(turn)*gentle(t/.15)*(1-gentle((t-.78)/.13));
   p.angle=Math.atan2(b.y-a.y,b.x-a.x);
   // The two shallow pools follow the handles. Reduce their size on a short
   // route, so neither can swallow the source or the junction.
   const basin=bell(t-(curve.u+.084),.058)+.67*bell(t-(curve.v+.062),.087);
   const inlet=gentle((t-.78)/.19);
   p.r=2.05+3.9*t+size*(10.7*basin+1.3*Math.abs(bend)+.8*Math.sin(d*.111)+.48*Math.sin(d*.229)+1.08*Math.sin(11*t)**2)+11.5*inlet;
   const shift=size*(.75*Math.sin(d*.136)+.44*Math.sin(d*.297)-basin*2.6+2*bend);
   p.x+=Math.sin(p.angle)*shift;p.y-=Math.cos(p.angle)*shift;
  }
  // Bake both banks and the translucent current once per route. A coarse
  // draft during dragging keeps the same pool positions and clear centre.
  for(const p of samples){
   const {x,y,r,u,angle}=p;
   const edge=1-gentle((u-.84)/.117);
   if(edge){
    bank.globalAlpha=(preview?.72:.36+.13*Math.sin(p.arc*.09))*edge;
    dab(bank,x,y,4,r+rand()*9,'#aa95581c',angle);
    dab(bank,x,y,2.7,r+1.6+rand()*4,'#a2805014',angle);
   }
   g.globalAlpha=1-gentle((u-.875)/.122);
   if(preview){
    dab(g,x,y,5,r+2,'#66897836',angle);
    dab(g,x,y,4,r,'#65a2a382',angle);
    dab(g,x+.9,y,4,r*.62,'#b6d9ca48',angle);
    continue;
   }
   const nx=Math.sin(angle),ny=-Math.cos(angle);
   const bias=r*(.10+.11*Math.sin(p.arc*.06));
   dab(g,x,y,4,r+rand()*2.8,'#64857120',angle);
   dab(g,x,y,3.4,r*(.91+rand()*.14),'#507f7938',angle);
   dab(g,x+nx*bias,y+ny*bias,3.5,r*(.58+rand()*.24),'#8ac4ba45',angle);
   dab(g,x+nx*bias*2,y+ny*bias*2,3.8,r*(.26+rand()*.37),'#c8dfc819',angle);
  }
  bank.globalAlpha=g.globalAlpha=1;
  if(A.southernWatercolor){
   g.save();g.globalCompositeOperation='source-atop';g.globalAlpha=.43;
   g.translate(left,H);g.rotate(-Math.PI/2);g.drawImage(A.southernWatercolor,0,0,H,width);g.restore();
  }
  if(!preview){
   // A broken bank edge, small shallows, and granular washes on both sides.
   // All noise uses the private brush seed, never the forest simulation.
   const grit=['#68512e33','#fff0c046','#63734936','#a9865d3d'];
   const stones=['#998770','#b7a587','#8c9080','#b0a189'];
   const leaves=['#4f6c39a1','#76863bb0','#bfc575b8','#7c854ea6'];
   for(const p of samples){
    const bar=Math.sin(p.arc*.037+1),off=bar*p.r*.91;
    const x=p.x-off*Math.sin(p.angle),y=p.y+off*Math.cos(p.angle);
    g.globalAlpha=.29*bar**4*(1-gentle((p.u-.81)/.14));
    dab(g,x,y,3.2,p.r*(.36+rand()*.46),'#e9dfbd21',p.angle);
    dab(g,x,y,1.6,p.r*.26,'#e6daae25',p.angle);
   }
   g.globalAlpha=1;
   for(let i=0;i<arc*2.55;i++){
    const p=samples[Math.floor(rand()*count*.955)],side=rand()>.5?1:-1;
    const off=side*(p.r*(.70+rand()*.41)+rand()**3*8);
    const x=p.x-off*Math.sin(p.angle),y=p.y+off*Math.cos(p.angle);
    bank.globalAlpha=1-gentle((p.u-.82)/.12);
    dab(bank,x,y,.55+rand()**2*3,.28+rand()*1.1,
     grit[i%4],p.angle+rand()-.5);
   }
   bank.globalAlpha=1;
   const pebble=(ctx,x,y,w)=>{
    const a=rand()*.58-.3,h=w*(.38+rand()*.27);
    dab(ctx,x-.25,y+h*.5,w*1.14,h,'#49402c51',a);
    dab(ctx,x,y,w,h,stones[Math.floor(rand()*4)],a);
    dab(ctx,x+w*.1,y-h*.35,w*.83,h*.73,'#ffecc68c',a);
   };
   for(let i=0;i<arc*1.9;i++){
    const p=samples[Math.floor(rand()*count*.966)],h=(rand()*2-1)*(p.r+5.5);
    const x=p.x-h*Math.sin(p.angle),y=p.y+h*Math.cos(p.angle);
    if(Math.abs(h)>p.r*.77&&i%4===0){
     const ctx=Math.abs(h)>p.r?bank:g;
     ctx.globalAlpha=(ctx===bank?.69:.32)*(1-gentle((p.u-.84)/.11));
     pebble(ctx,x,y,.32+rand()**2*1.38);
     ctx.globalAlpha=1;
    }else{
     dab(Math.abs(h)>p.r?bank:g,x,y,.28+rand()**3*3,.14+rand()*.55,
      i%3?'#fffee13d':'#3c686b28',rand()*.47-.23);
    }
   }
   // Leave stretches of open water between small outcrops. Keep the
   // upstream side submerged, with a slip of reflected sky on the rim.
   const sedge=(bx,by,scale)=>{
    for(let j=0;j<11;j++){
     const lean=((rand()-.5)*24+1.2)*scale,height=(6+rand()*15)*scale;
     bank.fillStyle=leaves[j%4];
     bank.beginPath();bank.moveTo(bx,by);
     bank.quadraticCurveTo(bx+lean*.25,by-height,bx+lean,by-height*.73);
     bank.quadraticCurveTo(bx+lean*.32+1.4*scale,by-height*.85,bx+1,by);
     bank.fill();
    }
   };
   seed=3674;
   // Half-buried shingle under the spring rock.
   for(let i=0;i<25;i++){
    const a=rand()*Math.PI,r=14+rand()*7;
    pebble(bank,-3+r*Math.cos(a),5+r*.36*Math.sin(a),.5+rand()**2*2.6);
   }
   const groups=Math.max(1,Math.round(length/78));
   for(let i=0;i<groups;i++){
    const p=samples[Math.floor((.06+(i+.12+rand()*.73)*.83/groups)*count)];
    const side=(i%2?1:-1)*(rand()>.8?-1:1);
    const off=side*(p.r+1.5+rand()*1.7);
    const x=p.x-off*Math.sin(p.angle),y=p.y+off*Math.cos(p.angle);
    const w=5.4+rand()*5.6,tilt=rand()*.38-.19;
    dab(bank,x,y+.8,w*1.25,w*.52,'#64624438',tilt);
    for(let j=0;j<10;j++)pebble(bank,x+(rand()-.5)*w*2.45,y+(rand()-.5)*w,.55+rand()**2*3.3);
    if(i%3!==0){
     bank.save();bank.translate(x-side*2,y);bank.rotate(tilt);bank.scale(side,1);
     bank.globalAlpha=.83;
     bank.drawImage(A.terrain,512,0,512,512,-w*1.21,-w*1.45,w*2.65,w*2.55);
     bank.restore();
    }
    if(i%3!==1){
     // Keep stones in the exposed bed when the current recedes.
     bank.save();bank.translate(x,y);bank.rotate(tilt);bank.scale(side,1);
     dab(bank,0,1,w*.73,w*.26,'#334c425c');
     const art=A['creek-riffle-stone'];
     if(art&&i%2)bank.drawImage(art,-w*.71,-w*.51,w*1.42,w*1.42*art.height/art.width);
     else bank.drawImage(A.terrain,0,0,512,512,-w*1.34,-w*1.43,w*2.68,w*2.68);
     bank.restore();
     dab(g,x-side*2,y+w*.19,w*.41,.34,'#ffffdb7a',tilt);
    }
    // Fine arching sedges, drawn towards the sky regardless of the flow.
    if(i%3!==2){
     sedge(x-side*4,y,.86+rand()*.44);
     sedge(x+side*6,y+1,.55);
    }
   }
   // Keep the boulders near a single bank, with a low fringe of moss
   // at the inside of the first pool.
   if(length>255){
    const p=samples[Math.round((curve.u+.11)*count)],side=curve.a>=0?1:-1;
    const x=p.x-side*(p.r+4)*Math.sin(p.angle),y=p.y+side*(p.r+4)*Math.cos(p.angle);
    bank.drawImage(A.terrain,512,0,512,512,x-19,y-19,38,36);
    sedge(x-3,y-2,.91);
    for(let j=0;j<10;j++)pebble(bank,x+rand()*12-5,y+rand()*5,rand()*1.85+.45);
   }
   g.lineCap='round';
   for(let i=0;i<arc/12;i++){
    const p=samples[Math.floor(rand()*count*.978)];
    const w=p.r*(.14+rand()*.40),x=p.x+(rand()-.5)*p.r*.85;
    g.strokeStyle=i%5?'#fffde25e':'#f5fff4a8';g.lineWidth=.24+rand()*.52;
    g.beginPath();g.moveTo(x-w,p.y+.5);g.quadraticCurveTo(x,p.y-.55,x+w,p.y+.1);g.stroke();
   }
  }
  // Blend into the receiving water without a dark plug across the mouth.
  const depth=g.createLinearGradient(0,length*.84,0,length);
  depth.addColorStop(0,'#95ccb300');depth.addColorStop(1,'#789e9755');
  g.globalCompositeOperation='source-atop';g.fillStyle=depth;g.fillRect(left,0,width,H);
  const alpha=g.createLinearGradient(0,length-16,0,length+7);
  alpha.addColorStop(0,'#fff');alpha.addColorStop(1,'#fff0');
  g.globalCompositeOperation='destination-in';g.fillStyle=alpha;g.fillRect(left,0,width,H);
  return this.brookTile={key,tile:g.canvas,bed:bank.canvas,left,width,H,length,res,samples,slope:mouth.slope,x:q.x,y:q.y,mx:mouth.x,my:mouth.y,preview};
 }
 // Keep the existing wash's grain and transparent join. Bake the pale
 // margins and tiny fractures just once for this route, only in winter.
 brookFrost(wash){
  if(wash.frost)return wash.frost;
  const {tile,res,left,width,H,samples,preview}=wash;
  const sheet=document.createElement('canvas');
  sheet.width=tile.width;sheet.height=tile.height;
  const g=sheet.getContext('2d');
  g.drawImage(tile,0,0);
  g.setTransform(res,0,0,res,-left*res,0);
  g.globalCompositeOperation='source-atop';
  g.fillStyle='#a8c4d7ae';g.fillRect(left,0,width,H);
  if(!preview){
   for(const p of samples){
    const r=p.r*(.85+.09*Math.cos(p.arc*.09)+.08*Math.sin(p.arc*.25));
    const dx=Math.sin(p.angle)*r,dy=-Math.cos(p.angle)*r;
    g.fillStyle='#f5ffff14';g.globalAlpha=.62+.38*Math.sin(p.arc*.13);
    g.beginPath();g.ellipse(p.x+dx,p.y+dy,2.4,r*.34,p.angle,0,7);g.fill();
    g.fillStyle='#eff9ff10';g.globalAlpha=.63+.37*Math.cos(p.arc*.06);
    g.beginPath();g.ellipse(p.x-dx,p.y-dy,2.8,r*.31,p.angle,0,7);g.fill();
   }
   g.globalAlpha=1;
   // Cold mineral flecks sit in uneven patches below the ice.
   let seed=712;
   const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
   for(let i=0;i<samples.length*2;i++){
    const p=samples[Math.floor(rnd()*samples.length)],d=(rnd()*2-1)*p.r;
    const x=p.x+d*Math.sin(p.angle),y=p.y-d*Math.cos(p.angle);
    g.fillStyle=rnd()<.5?'#fbffff25':'#506f800f';
    g.beginPath();g.ellipse(x,y,.3+rnd()**3*3,.2+rnd()**3*1.6,rnd()-.5,0,7);g.fill();
   }
   g.lineWidth=.43;g.strokeStyle='#f9ffff9c';g.beginPath();
   let next=31;
   for(const p of samples){
    if(p.arc<next||p.u>.91)continue;
    const side=Math.sin(next)>.15?1:-1,dx=Math.sin(p.angle)*p.r*side,dy=-Math.cos(p.angle)*p.r*side;
    g.moveTo(p.x+dx,p.y+dy);g.lineTo(p.x+dx*.3,p.y+dy*.3+2);
    g.lineTo(p.x+dx*.38,p.y+dy*.38+3);g.lineTo(p.x-dx*.35,p.y-dy*.35+5);
    next+=55+24*Math.cos(p.arc*.07);
   }
   g.stroke();
  }
  return wash.frost=sheet;
 }
 brook(s,view,now){
  const W=Forest.World,b=W.creekClue(s);
  if(!b||this.streamPreview?.mode==='path'||b.opened==null&&s.world.creekDiscovered||!W.areaOpen(s,'south'))return;
  const restore=this.restorePreview?.id===W.BROOK_ID?this.restorePreview:null;
  if(b.stored&&!restore)return;
  const draft=restore||this.brookOrigin||(this.editing&&this.preview?.[W.BROOK_ID]),q=draft||W.brookStone(s);
  const mouth=W.brookMouth(s,q,this.brookDraft);
  if(!overlapsView(view,q.x-1.06,q.y-(b.shower!=null?.17:.065),q.x+1.06,b.opened==null?q.y+.24:Math.max(q.y+.06,mouth.y+.03)))return;
  const ice=W.brookIce(s,b),liquid=1-ice;
  const c=this.ctx,still=s.settings.reducedMotion||ice===1,wet=b.wet==null?-1:now-b.wet;
  const flow=b.flow==null?-1:now-b.flow,scale=this.w/390;
  const selected=!!restore||this.editing&&this.selectedPatch===W.BROOK_ID;
  const water=selected?1:gentle((W.brookWater(b)-.15)/.7);
  c.save();c.translate(q.x*this.w,q.y*this.h);c.scale(scale,scale);
  if(flow>=0&&mouth.y>q.y+.035&&W.validStone(q)){
   const preview=this.drag===W.BROOK_ID||!!restore&&this.drag==='placement'||!!this.brookDragging;
   const wash=this.brookWash(q,mouth,preview);
   const {tile,bed,left,width,H,res,samples}=wash;
   const frost=ice&&water?this.brookFrost(wash):null;
   const elapsed=this.regionWelcome?.id==='creek'?this.phase-this.regionWelcome.start+5.15:now-b.opened;
   let front=b.opened==null?134*(still?1:gentle(flow/3.45)):
    Math.min(134,H+22)+Math.max(0,H+22-134)*(still?1:gentle(elapsed/4.55));
   if(selected)front=H+22;
   if(b.opened!=null){
    c.save();c.globalAlpha*=selected?1:(.4+.6*water)*(1-.58*ice)*gentle(elapsed/4.55);c.drawImage(bed,left,0,width,H);c.restore();
   }
   c.save();c.globalAlpha*=water;
   if(!still&&!selected&&b.runAt!=null)front=Math.min(front,(H+22)*gentle((now-b.runAt)/5));
   const draw=(y,h)=>{
    if(h<=0)return;
    if(liquid){
     const a=c.globalAlpha;c.globalAlpha=a*(1-ice*ice);
     c.drawImage(tile,0,y*res,width*res,h*res,left,y,width,h);c.globalAlpha=a;
    }
    if(frost){
     const a=c.globalAlpha;c.globalAlpha=a*ice;
     c.drawImage(frost,0,y*res,width*res,h*res,left,y,width,h);c.globalAlpha=a;
    }
   };
   if(water>0&&front>=H+20)draw(0,H);
   else if(water>0){
    c.save();
    const a=c.globalAlpha,base=Math.max(0,Math.floor(front-20));
    draw(0,base);
    for(let y=base;y<Math.min(H,front);y+=4){
     c.globalAlpha=a*gentle((front-y)/20);draw(y,Math.min(4,H-y));
    }
    c.restore();
   }
   // As the banks dry, the last runnel contracts to the deeper join.
   c.globalAlpha*=liquid;
   if(liquid&&water>0&&water<.85&&front>12&&!preview){
    c.save();c.globalAlpha*=1-water/.85;
    c.lineWidth=1+4*water;c.lineCap='round';c.lineJoin='round';c.strokeStyle='#568988';
    c.beginPath();
    for(const p of samples){if(p.y>front-10||p.u>.96)break;c.lineTo(p.x,p.y);}
    c.stroke();c.restore();
   }
   if(!still&&water>0&&!preview){
    c.lineWidth=.58;c.lineCap='round';c.strokeStyle='#ffffed99';c.beginPath();
    for(let i=0;i<Math.min(40,H/12);i++){
     const t=now*(.8+.27*Math.cos(i*3))+i*2.71;
     const p=samples[Math.floor(((i*.618+t*7/H)%1)*(samples.length-1))];
     if(p.y>front-9||p.u>.99)continue;
     const x=p.x+Math.sin(i*17)*p.r*.43,w=Math.min(3.2,p.r*.44)*Math.sin(t)**2;
     c.moveTo(x-w,p.y);c.quadraticCurveTo(x,p.y+.28*w,x+w,p.y-.23);
    }
    c.stroke();
   }
   c.restore();
  }
  if(!overlapsView(view,q.x-.14,q.y-(b.shower!=null?.17:.065),q.x+.14,q.y+.056)){c.restore();return;}
  const A=this.assets;
  ForestSurfaces.wash(c,-3,1,28,9,'112,96,55',.25,1);
  c.drawImage(A.terrain,512,0,512,512,-24,-20,33,33);
  const rock=A['creek-riffle-stone'];
  if(rock)c.drawImage(rock,-21,-13,32,32*rock.height/rock.width);
  else c.drawImage(A.terrain,0,0,512,512,-21,-18,31,31);
  if(this.editing&&W.brookMovable(s))this.rememberPick(c,'patch',W.BROOK_ID,[-22,-15,38,25],
   g=>{g.beginPath();g.ellipse(-3,-3,19,12,0,0,7);g.fill();});
  if(b.shower!=null&&now>=b.shower&&now<b.shower+22){
   const age=now-b.shower;
   c.save();c.globalAlpha*=gentle(age/2)*gentle((22-age)/2);
   ForestSurfaces.wash(c,0,0,76,33,'75,114,122',.22,1);
   if(!still){
    c.strokeStyle='#e4faffc4';c.lineWidth=.56;c.beginPath();
    for(let i=0;i<65;i++){
     const t=(age*(.94+.35*Math.sin(i*71))+i*.618)%1;
     const x=59*Math.cos(i*31.23)-t*8,y=12*Math.sin(i*5.78)-(1-t)*86;
     if(t<.94){c.moveTo(x,y);c.lineTo(x-.65,y+5);}
     else{c.moveTo(x+1.8,y);c.ellipse(x,y,1.8,.68,0,0,7);}
    }
    c.stroke();
   }
   c.restore();
  }
  if(wet>=0&&(water>0||b.opened==null)){
   c.save();
   if(b.opened!=null)c.globalAlpha*=water;
   const v=still?1:gentle(wet/.95),p=still?1:gentle((wet-.68)/.89);
   ForestSurfaces.wash(c,-2,6,19*v,8*v,'78,75,49',.53,1);
   if(liquid)ForestSurfaces.wash(c,-2,7,15*p,5.9*p,'83,151,147',.88*liquid,1);
   if(ice){
    ForestSurfaces.wash(c,-2,7,15*p,5.9*p,'175,204,218',.97*ice,1);
    ForestSurfaces.wash(c,-4,5,11*p,2*p,'235,247,249',.75*ice,1);
    c.globalAlpha*=liquid;
   }
   const t=ice===1?2.44:still?1.4:wet%2.44,u=gentle(t/.57),fall=Math.max(0,(t-.65)/.41)**2;
   if(t<1.06){
    const y=-3+11*fall;
    c.fillStyle='#aadbd1';c.strokeStyle='#597d77';c.lineWidth=.48;
    c.beginPath();c.ellipse(-2,y,1.62*u,(1.74+fall)*u,0,0,7);c.fill();c.stroke();
    c.fillStyle='#fffbe2';c.beginPath();c.arc(-2.55,y-.67,u*.71,0,7);c.fill();
   }else if(t<2.39){
    for(let i=0;i<2;i++){
     const a=(t-1.06-i*.27)/1.06;
     if(a<0||a>1)continue;
     c.strokeStyle='rgba(255,255,239,'+(.88*(1-a))+')';c.lineWidth=.76;
     c.beginPath();c.ellipse(-2,8,1+11*a,.52+4.6*a,0,0,7);c.stroke();
    }
   }
   c.restore();
  }
  if(b.opened!=null){
   if(!b.stone&&now-b.opened<1.5){
    c.globalAlpha*=1-gentle((now-b.opened)/1.5);
   }else{c.restore();return;}
  }
  const stroke=b.sweeps<3&&wet<0&&s.individuals.find(p=>p.skill?.brook&&p.skill.phase==='rake');
  const side=stroke?Math.sign(stroke.x-q.x):b.side||1;
  if(!still&&(stroke||wet>=0&&wet<1.75&&b.sweeps<3)){
   this.brookLeaves(c,b,wet,stroke,side,now);
  }else{
   const count=wet>=0?3:b.sweeps,key=side*(count+1);
   if(this.brookLeafKey!==key){
    const tile=this.brookLeafTile??=document.createElement('canvas');
    tile.width=320;tile.height=144;
    const g=tile.getContext('2d');g.setTransform(4,0,0,4,160,72);
    this.brookLeaves(g,{sweeps:count},-1,null,side,0);
    this.brookLeafKey=key;
   }
   c.drawImage(this.brookLeafTile,-40,-18,80,36);
  }
  c.restore();
 }
 brookLeaves(c,b,wet,stroke,side,now){
  const leaves=[[594,703,168,72],[745,676,121,63],[783,733,172,70],[564,780,113,54],[695,788,144,72]];
  for(let i=0;i<15;i++){
   const group=i%3,r=Math.sin(i*5.14),k=Math.cos(i*2.41);
   const t=stroke&&group===b.sweeps?now-stroke.skill.at:-1;
   const push=group<b.sweeps?1:wet>=0?gentle((wet-group*.34)/1.05):brookPush(t,group);
   const drift=group<b.sweeps||wet>=0?push:gentle((t-1.07-i*.006)/.61);
   const arc=Math.sin(drift*Math.PI),w=7.4+1.97*k;
   const x=(6-group*2.5+3.5*k-push*6-drift*(12+5*r-group*1.2))*side;
   const y=(2.4+3*r)*(1-drift)+(4-7*k)*drift-arc*(2+1.6*r);
   c.save();c.translate(x,y);c.rotate(i*1.08+side*(push*.31+drift*(i%2?1.16:-1.16)));
   c.drawImage(this.assets.terrain,...leaves[i%5],-w/2,-w/4,w,w*.5);c.restore();
  }
 }
 drawFallen(footfalls=true,view=null,hedgehog=null){const s=this.state(),L=s.objects?.litter;if(!L)return;const w=this.w,h=this.h,size=.23*w*.62;
  const visitor=this.state().recruitment?.visitor;
  const hits=footfalls?this.leafFootfalls(s,L):null;
  for(const l of L.leaves){
   if(visitor?.pet.carriedLeaf&&visitor.journey.source==='leaf:'+l.id)continue;
   const hit=this.leafFootfallHit(hits,l.id);
   const drift=l.drift&&l.moved===s.worldTick&&!s.settings.reducedMotion?
    1-gentle((this.phase-(this.tickAt??this.phase))/.72):0;
   const x=drift?l.x+(l.drift.x-l.x)*drift:l.x,y=drift?l.y+(l.drift.y-l.y)*drift:l.y;
   // 1.3.201: 화면 밖 낙엽은 그리지 않는다(밟힌 잎은 소리 판정이 있어 그대로 둔다)
   if(!hit&&!overlapsView(view,x-.12,y-.09,x+.12,y+.09))continue;
   if(l.kind==='bamboo'){
    this.paintBambooLitter(x*w,y*h,l.rot+Math.sin(Math.PI*drift)*.6,size,l.id,1);
    continue;
   }
   if(l.kind==='silvergrass'){this.paintSilverBlade(this.ctx,x*w,y*h,l.id,(l.rot/6.28-.5)*.9,1,1);continue;}
   this.drawBrushedLeaf(x*w,y*h,l.rot+Math.sin(Math.PI*drift)*.7,size,l.id,1,hit?.x===l.x&&hit.y===l.y&&hit.moved===l.moved?hit:null,view);
  }
  const moving=this.fieldUI?.pileDraft;
  for(const raw of L.piles){
   const p=raw.id===moving?.pile?{...raw,...moving.point}:raw;
   const x=p.x*w,y=p.y*h,seed=pileSeed(p),n=pileCount(p),R=pileRadius(p)*w;
   // 1.3.201: 화면 밖 더미는 그리지 않는다(밟힌 잎은 소리 판정이 있어 그대로 둔다)
   const reach=R*1.7/w+.1,away=hedgehog?.habitatId!==p.id&&!overlapsView(view,p.x-reach,p.y-reach,p.x+reach,p.y+reach);
   if(!away)this.rememberPick(this.ctx,'patch',p.id,[x-R*1.6,y-R*.7,R*3.2,R*1.4],ctx=>{
    ctx.beginPath();ctx.ellipse(x,y,R*1.6,R*.65,0,0,2*Math.PI);ctx.fill();
   });
   if(p.kind==='silvergrass'){if(!away)this.paintSilverHeap(p,x,y);continue;}
   if(p.U>.01&&!away){
    const stain=p.fernHumus?this.fernHumusStain:this.compostStain;
    stain.call(this,x,y+R*.1,R*1.6,R*.6,.45+.55*Math.min(1,p.U/8),seed);
   }
   const animal=hedgehog?.habitatId===p.id&&hedgehog.leafAge!=null?hedgehog:null;
   const leaves=animal?Array.from({length:n},(_,k)=>pileLeaf(k,n,seed,R,!p.kind)):null;
   let touched=-1;
   if(animal&&n>0){
    const facing=animal.face,age=animal.leafAge;
    if(age>=7.8&&age<24)touched=leaves.reduce((best,leaf,i)=>facing*leaf.dx<facing*leaves[best].dx?i:best,0);
   }
   for(let k=n-1;k>=0;k--){
    const leaf=leaves?.[k]??pileLeaf(k,n,seed,R,!p.kind),hit=this.leafFootfallHit(hits,pileLeafKey(p,k));
    if(away&&!hit)continue;
    const alpha=Math.max(.25,Math.min(1,p.O-k)),drawSize=size*(p.kind?1.1+.12*((k*7+seed)%3)/2:.89+.038*((k*7+seed*13)%13));
    if(p.kind==='bamboo'&&k!==touched)this.paintBambooLitter(x+leaf.dx,y+leaf.dy,leaf.rot,drawSize,leaf.art,alpha);
    else if(k===touched){
     const age=animal.leafAge,nudge=gentle((age-7.8)/2.0),onto=gentle((age-10.3)/2.55);
     const off=gentle((age-22.24)/1.42),dx=x+leaf.dx+animal.face*3.8*nudge*(1-off),dy=y+leaf.dy+1.8*nudge*(1-off);
     if(age<10.3||off>=1)this.drawFallenLeaf(dx,dy,leaf.rot+.46*nudge*(1-off),drawSize,leaf.art,alpha);
     else{
      const backX=animal.x*w-animal.face*5,backY=animal.y*h-14;
      animal.looseLeaf={x:dx+(backX-dx)*onto*(1-off),y:dy+(backY-dy)*onto*(1-off)-8*Math.sin(Math.PI*off),
       rot:leaf.rot+.46*nudge-2.2*off,size:drawSize,index:leaf.art,alpha};
     }
    }else this.drawBrushedLeaf(x+leaf.dx,y+leaf.dy,leaf.rot,drawSize,leaf.art,alpha,samePile(hit,p,n)?hit:null,view);
   }
  }
  this.drawCreatures(view);
 }
 // v2.24 6a small neighbours (state is only read here): ant nest + workers, a carrier with its real leaf, springtails on a pile.
 // Per-species perches in unmirrored leaf art. The second perch is used
 // when the two kinds coexist, away from the first face and the host's eyes.
 static LEAF_SITES={
  ridley:[[-5.8,-17.8],[4.2,-22]],bonbon:[[-5.2,-17.2],[2,-25.8]],
  neolbi:[[-6.8,-18],[6,-22]],bosong:[[-3.6,-18.4],[2.4,-25.8]],
  jureong:[[4.5,-20.8],[-6.2,-20]],duri:[[-5.7,-31.1],[6.8,-32.4]],
  superbum:[[-6,-23],[7.5,-25]],maria:[[-5.8,-30],[6.2,-30]],
  dicoYoung:[[-2,-18.5],[1,-28]],dico:[[-2.7,-18.7],[.3,-28]],
  madi:[[-6.6,-21],[6.4,-23.7]]
 };
 leafNeighbours(p,pos,phase){const s=this.state(),Art=typeof ForestCreatureArt!=='undefined'?ForestCreatureArt:null,on=Forest.Creatures?.onLeaf?.(s,p.id);if(!Art||!on||(!on.mite&&!on.keeper&&!on.mealy&&!on.lady&&!on.ant))return;
  const c=this.ctx,k=this.petSize(p)/48,cx=pos.x*this.w,cy=pos.y*this.h,still=s.settings.reducedMotion,t=still?0:phase,seed=[...p.id].reduce((a,ch)=>a*31+ch.charCodeAt(0)>>>0,7);
  if(this.journalSeen){
   if(on.mite)this.observeJournal('spidermite',pos,21*k);
   if(on.keeper&&this.assets.predatoryMite)this.observeJournal('predatory-mite',pos,20*k);
   if(on.mealy)this.observeJournal('mealybug',pos,15*k);
   if(on.lady&&this.assets.ladybird)this.observeJournal('ladybird',pos,12*k);
   if(on.ant&&this.assets.antBody)this.observeJournal('ant-body',pos,k);
  }
  if(on.mite||on.mealy||on.keeper||on.lady){
   const sites=ForestScene.LEAF_SITES;
   const leaf=p.visualStage<2&&globalThis.ForestYoung?.files['bud_'+p.species]?
    globalThis.ForestYoung.perches(p.species,p.visualStage,this.petSize(p)/(48*paintGrowth(p))):
    p.species==='dico'&&p.visualStage<2?sites.dicoYoung:sites[p.species]||sites.ridley;
   const v=this.visual?.[p.id],frame=v?.leafGuests;
   c.save();
   if(frame){
    c.setTransform(frame.matrix);c.translate(627,1065.9);c.scale(frame.unit,frame.unit);
    c.translate(0,-14+2.7*(v.sitK||0));c.rotate(frame.tilt);c.translate(0,14);
   }else{c.translate(cx,cy);c.scale(k,k);}
   // A colony grows modestly in place. Keep the pose on the leaf
   // while the zoomed-out detail takes over, even during a turn.
   const paint=(kind,[x,y])=>{
    const guest=on[kind],map=v?.mapGuest;
    const room=(on.mite&&on.mealy ? .81 : 1)*(p.species==='bosong' ? .84 : 1);
    let size=(4.35+1.44*Math.min(1,guest.density/55))*room;
    if(map?.kind===kind){
     const f=gentle(map.mix);
     x+=Math.sign(x)*map.x*f;
     y+=map.y*f;
     size*=1+(map.multiplier-1)*f;
    }
    Art.puff(c,kind,{x,y,size,dir:x>0?1:-1,phase:t+seed%9+(kind==='mite'?0:1.5),still,honey:guest.honey});
   };
   if(on.mite)paint('mite',leaf[0]);
   if(on.mealy)paint('mealy',leaf[on.mite?1:0]);
   // Small helpers perch above the leaf tips instead of crossing the eyes.
   const crowded=on.mite&&on.mealy||on.keeper&&on.lady;
   const top=Math.min(leaf[0][1],leaf[1][1]);
   if(on.keeper){
    const [x,y]=crowded?[leaf[1][0]+3,top-6.5]:leaf[1];
    Art.puff(c,'keeper',{x,y,dir:1,size:4.85,phase:t+1,still});
   }
   const visiting=p.species==='bonbon'&&on.lady?.stage==='adult'&&!still&&v?.ladyPainted===this.phase;
   if(on.lady&&!visiting){
    const larva=on.lady.stage==='larva';
    const [x,y]=crowded?[leaf[0][0]-2,top-6]:leaf[1];
    Art.neighbour(c,this.assets,larva?'ladybirdLarva':'ladybird',{
     x,y:y+2,size:larva?4.8:5.25,phase:t,still});
   }
   c.restore();
  }
  if(on.ant){const a=t*.6;Art.antSprite(c,this.assets,{x:cx+(14+Math.cos(a)*3)*k,y:cy-1*k,size:9*k,dir:Math.cos(a)>0?-1:1,phase:t,still});}}
 drawHabitatTraces(s,time,view){
  this.tracePicks=[];
  if(!this.liveHabitatFrames||this.camera.overview)return;
  const c=this.ctx,w=this.w,h=this.h;
  for(const trace of this.habitatTraceList?.(s,time)??[]){
   for(const [i,point] of trace.points.entries()){
    if(!overlapsView(view,point.x-.045,point.y-.027,point.x+.045,point.y+.027))continue;
    const x=point.x*w,y=point.y*h;
    c.save();c.globalAlpha*=trace.alpha;
    if(trace.kind==='shore-bird-bath'){
     c.translate(x,y);c.scale(point.face,1);c.rotate(i===1?.24:-.20);
     ForestSurfaces.wash(c,0,0,4.8,3.1,'61,111,106',.22,0);
     c.lineCap='round';c.lineWidth=1.25;c.strokeStyle='rgba(48,83,75,.75)';
     c.beginPath();c.moveTo(-2,1.4);c.lineTo(.8,.2);c.lineTo(4,-1.1);
     c.moveTo(.8,.2);c.lineTo(4.5,.4);c.moveTo(.8,.2);c.lineTo(3,2.4);c.stroke();
     c.fillStyle='rgba(218,233,214,.8)';c.fillRect(1,-.2,1.3,.7);
    }else if(trace.kind==='hedgehog-leaf-rest'){
     ForestSurfaces.wash(c,x,y+1,15,7.4,'114,82,54',.30,1);
     for(const [j,dx,dy,angle] of [[0,-12,2,.42],[1,9,4,-.26],[2,2,-5,.71]]){
      c.save();c.translate(x+dx,y+dy);c.scale(1,.63);
      this.drawFallenLeaf(0,0,angle,16,j+7,.88);c.restore();
      if(trace.alpha>.18)this.tracePicks.push({kind:trace.kind,pile:trace.pile,point:{x:point.x+dx/w,y:point.y+dy/h}});
     }
     c.strokeStyle='rgba(115,83,48,.33)';c.lineWidth=.68;c.lineCap='round';c.beginPath();
     c.moveTo(x-10,y+4);c.quadraticCurveTo(x-7,y+6,x-3,y+6);
     c.moveTo(x+3,y+6);c.quadraticCurveTo(x+6,y+5.8,x+9,y+4);c.stroke();
    }else if(trace.kind==='meadow-bunting-fluff'){
     c.translate(x,y);c.rotate(i===1?.60:-.40);
     c.lineCap='round';c.lineWidth=.9;c.strokeStyle='rgba(118,99,62,.67)';
     c.beginPath();c.moveTo(-2.5,2.7);c.quadraticCurveTo(-.7,.6,1.5,-1);c.stroke();
     ForestSurfaces.wash(c,1.5,-1,4,2.8,'255,246,215',.76,0);
     c.strokeStyle='rgba(255,250,230,.93)';c.lineWidth=1.05;
     c.beginPath();c.moveTo(.5,.2);c.quadraticCurveTo(.2,-2,2,-3.2);
     c.moveTo(.5,.2);c.quadraticCurveTo(1.6,-.2,4.4,-1.4);c.stroke();
    }else if(trace.kind==='creek-kingfisher-dive'){
     const progress=s.settings.reducedMotion ? .25 : (time-trace.start)/(trace.end-trace.start);
     const radius=12+28*progress;
     c.lineWidth=1.15;c.strokeStyle='rgba(239,248,224,.86)';c.beginPath();
     c.ellipse(x,y,radius,radius*.30,-.09,0,Math.PI*2);c.stroke();
     c.lineWidth=.72;c.strokeStyle='rgba(100,148,137,.74)';c.beginPath();
     c.ellipse(x,y,radius*.68,radius*.20,-.09,0,Math.PI*2);c.stroke();
    }else{
     c.translate(x,y);c.rotate(i%2?.32:-.40);
     c.fillStyle=i%2?'rgba(144,117,59,.86)':'rgba(143,102,56,.85)';
     c.beginPath();c.moveTo(-3,1);c.quadraticCurveTo(-2,-3,3.5,-2.4);c.lineTo(2.2,-.3);
     c.lineTo(3.1,1);c.quadraticCurveTo(-.2,2.8,-3,1);c.fill();
     c.strokeStyle='rgba(225,195,126,.85)';c.lineWidth=.55;c.beginPath();c.moveTo(-2,1);c.lineTo(2,-1);c.stroke();
    }
    c.restore();
    if(trace.alpha>.18)this.tracePicks.push({kind:trace.kind,pile:trace.pile,point});
   }
  }
 }
 habitatTraceAt(point){
  if(this.editing||this.inspector||this.camera.overview||this.camera.z<1.18)return null;
  const {x,y}=this.camera.screen(point);
  const rendered=this.tracePicks??[];
  const s=this.state(),time=s.worldTick+Math.min(1,Math.max(0,this.phase-(this.tickAt??this.phase)));
  const visible=this.liveHabitatEnabled?.()?(this.habitatTraceList?.(s,time)??[]):[];
  const marks=rendered.length?rendered:visible.filter(trace=>trace.alpha>.18).flatMap(trace=>
   trace.points.map(point=>({kind:trace.kind,pile:trace.pile,point})));
  let result=null,distance=19;
  for(const mark of marks){
   const at=this.camera.screen(mark.point),d=Math.hypot(at.x-x,at.y-y);
   if(d<distance){result={kind:'trace',id:mark.kind,pile:mark.pile,distance:d};distance=d;}
  }
  return result;
 }
 antWatchReady(s,p,pos,resting){
  const motion=p.motion?.tick===s.worldTick?p.motion:null;
  return p.active&&!p.mounted&&!p.skill&&!p.wetRecovery&&!p.leafRecovery&&!p.carriedLeaf&&!p.drinkCycle&&
   !p.shelter?.facilityId&&!p.stroll?.perch&&!p.stroll?.shelf&&!motion?.hangout&&!motion?.firstLife&&
   !Forest.Shelter.inside(s,p)&&this.socialGestureOnScreen?.(p,pos)&&
   (!resting||!p.objectTask&&!p.skillHold&&!p.shelterRequest&&!motion?.distance&&
    ['idle','rest','photo','moss'].includes(motion?.kind??'idle'));
 }
 antCarrierLook(s,p,pos,time,available){
  const carriers=this.antCarriers;
  if(!available||!carriers?.length)return null;
  const leader=p.species==='ridley';
  if(!this.antWatchReady(s,p,pos,!leader))return null;
  const memo=this.antCarrierLooks??=new Map();
  if(!leader){
   for(const [id,look] of memo){
    const age=time-look.at;
    if(look.peer!==p.id||age<=.18||age>=1.48||
     !(this.activeAntLooks.has(id)||this.priorAntLooks?.has(id)))continue;
    const ant=carriers.find(carrier=>carrier.key===look.key);
    const ridley=s.individuals.find(q=>q.id===id),origin=this.display?.[id]??ridley;
    if(ant&&ridley&&this.antWatchReady(s,ridley,origin,false)&&Forest.Space.distance(origin,ant)<.135&&
     Forest.Space.distance(pos,origin)<.16&&Forest.Space.distance(pos,ant)<.16)
     return {kind:'ant-carrier',side:Math.sign(ant.x-pos.x)||look.dir,amount:.36*softBeat(age,.18,1.48,.25)};
   }
   return null;
  }
  let look=memo.get(p.id);
  const current=look&&carriers.find(carrier=>carrier.key===look.key);
  if(look&&time-look.at<1.48&&time>=look.at&&current&&Forest.Space.distance(pos,current)<.135){
   const age=time-look.at,dir=Math.sign(current.x-pos.x)||look.dir;
   this.activeAntLooks.add(p.id);
   return {kind:'ant-carrier',age,side:dir,amount:.49*softBeat(age,0,1.48,.26)};
  }
  const nearest=carriers.reduce((best,ant)=>{
   const distance=Forest.Space.distance(pos,ant);
   return distance<.115&&ant.key!==look?.key&&(!best||distance<best.distance)?{ant,distance}:best;
  },null);
  if(!nearest||look&&time>=look.at&&time-look.at<12)return null;
  let peer=null,closest=.145;
  for(const q of s.individuals){
   if(q.species==='ridley')continue;
   const point=this.display?.[q.id]??q,distance=Forest.Space.distance(pos,point);
   if(distance<closest&&Forest.Space.distance(point,nearest.ant)<.148&&this.antWatchReady(s,q,point,true)){
    peer=q.id;closest=distance;
   }
  }
  memo.set(p.id,{key:nearest.ant.key,at:time,dir:Math.sign(nearest.ant.x-pos.x)||1,peer});
  return null;
 }
 drawCreatures(view){this.antCarriers=[];this.priorAntLooks=this.activeAntLooks;this.activeAntLooks=new Set();
  const s=this.state(),C=s.objects?.creatures,Art=typeof ForestCreatureArt!=='undefined'?ForestCreatureArt:null;if(!C||!Art)return;
  const c=this.ctx,w=this.w,h=this.h,A=this.assets,t=s.settings.reducedMotion?0:this.phase,frac=Math.min(1,Math.max(0,this.phase-(this.tickAt??this.phase)));
  const scout=!this.editing&&!this.inspector?Forest.Creatures.antScout(s,this.antScoutMemo??={},s.worldTick+(frac||0),s.settings.reducedMotion):null;
  if(scout&&overlapsView(view,scout.x-.022,scout.y-.014,scout.x+.022,scout.y+.014)){
   if(A.antBody&&scout.alpha>.4)this.observeJournal('ant-body',scout);
   c.save();c.globalAlpha*=scout.alpha;
   Art.antSprite(c,A,{x:scout.x*w,y:scout.y*h,size:w*.027,dir:scout.face,phase:t,still:scout.still});
   c.restore();
  }
  for(const g of C.groups){
   // One representative at each wet site. Only adults can lift off.
   if(g.kind==='gnat'||g.kind==='soilmite'||g.kind==='rove'){const z=Forest.Creatures.site(s,g.site);if(!z)continue;const zx=z.x*w,zy=(z.y-(g.site==='litter'?.03:0))*h,still=s.settings.reducedMotion;
    if(g.kind==='gnat'){
     if(g.adults>0||g.larvae>0||g.eggs>=2){
      this.observeJournal('root-gnat',z);
      // A visible, affected friend already carries this colony's portrait.
      // Keep the litter cue if a more urgent symptom took the root slot.
      const signs=globalThis.ForestFriendCondition;
      if(!this.forestView&&g.rootExposure&&signs&&s.mode==='game'&&!this.editing&&!this.inspector&&s.individuals.some(p=>{
       if(!p.active||p.id===this.carry?.id||!(g.rootExposure[p.id]>=Forest.Creatures.GNAT.LONG_EXPOSURE))return false;
       const pos=this.display?.[p.id]||p;
       if(!overlapsView(view,pos.x,pos.y,pos.x,pos.y))return false;
       const info=signs.sample(s,p);
       return info.roots&&!info.cause;
      }))continue;
      const fly=g.adults>0,phase=t*1.46;
      const x=zx+(fly?.016*Math.cos(phase):-.009)*w;
      const y=zy+(fly?-.022+.007*Math.sin(phase*1.6):.011)*w;
      const q=this.critter(fly?'gnat':'soilmite','gnat:'+g.id,x,y,9),m=globalThis.ForestCreatureTaps?.move(q);
      c.save();if(q)c.globalAlpha*=m.alpha;
      Art.puff(c,fly?'gnat':'bud',{x:x+(m?.x??0),y:y+(m?.y??0),size:w*(fly?.019:.014),phase:t,still});
      c.restore();
     }
    }
    else if(g.kind==='soilmite'){if(A.soilMite)this.observeJournal('soil-mite',z);const a=t*.3,x=zx+Math.cos(a)*w*.02,y=zy+w*.008+Math.sin(a)*w*.005;const m=globalThis.ForestCreatureTaps?.move(this.critter('soilmite',g.id,x,y,8));Art.neighbour(c,A,'soilMite',{x,y:y+(m?.y??0),size:w*.011,dir:-Math.sin(a)>=0?1:-1,phase:t,still,alpha:m?.alpha??1});}
    else{// 쏙쏙이: hunts around the wet litter, slips behind its rock/crevice now and then and comes back out
     const hd=s.patches.find(q=>q.id===g.hide)||z,cyc=still?0:(t%14),hx=hd.x*w,hy=(hd.y+.02)*h;let x,y,dir;
     // 맴돌던 그 자리에서 숨으러 떠나고, 돌아와서는 맴돌 자리로 바로 들어선다(가운데로 튀지 않게).
     const ring=a=>[zx+Math.cos(a)*w*.025,zy+w*.01+Math.sin(a)*w*.006];
     const [ox,oy]=ring((t-cyc+6)*.45),[bx,by]=ring((t-cyc+14)*.45);
     // 먼 은신처는 2초에 주파하지 않는다. 걸음 속도에 맞춰 최대 4초까지 늘린다.
     const go=Math.min(4,Math.max(2,Math.hypot(hx-ox,hy-oy)/26));let fade=1;
     if(cyc<6){const a=t*.45;[x,y]=ring(a);dir=-Math.sin(a)>=0?1:-1;}
     else if(cyc<6+go){const u=(cyc-6)/go;x=ox+(hx-ox)*u;y=oy+(hy-oy)*u;dir=hx>=ox?1:-1;fade=Math.min(1,(6+go-cyc)/.3);}
     // 톡 쳐서 반응하는 중이면 다 보일 때까지 숨지 않는다.
     else if(cyc<11){if(this.creatureTaps?.get('rove',g.id)){x=hx;y=hy;dir=hx>=zx?1:-1;}else x=null;}
     else{const u=(cyc-11)/3;x=hx+(bx-hx)*u;y=hy+(by-hy)*u;dir=bx>=hx?1:-1;fade=Math.min(1,(cyc-11)/.3);}
     if(x!=null){
      if(A.roveBeetle)this.observeJournal('rove-beetle',{x:x/w,y:y/h});
      const m=globalThis.ForestCreatureTaps?.move(this.critter('rove',g.id,x,y-2,9));
      c.save();c.translate(x+(m?.x??0),y+(m?.y??0));dir=m?.face||dir;
      if(fade<1&&!this.creatureTaps?.get('rove',g.id))c.globalAlpha*=Math.max(0,fade);
      if(m?.raise>.02&&A.roveRaise)Art.roveRaise(c,A,{size:w*.028,dir,raise:m.raise});else Art.neighbour(c,A,'roveBeetle',{x:0,y:0,size:w*.028,dir,phase:t*(m?.rate??1),still});c.restore();
     }}
    continue;}
   if(g.kind==='ant'){const n=g.nest;Art.nestSprite(c,A,{x:n.x*w,y:n.y*h,size:w*.11});
    const awake=Forest.Creatures?.antActive?.(s)!==false,rush=this.critter('ant-nest',g.id,n.x*w,n.y*h-w*.012,13);
    if(rush)for(const a of globalThis.ForestCreatureTaps.nestAnts(rush,w*.11,awake).sort((p,q)=>p.y-q.y)){
     c.save();c.globalAlpha*=a.alpha;
     Art.antSprite(c,A,{x:n.x*w+a.x,y:n.y*h+a.y,size:w*.027,dir:a.dir,phase:a.phase,still:false});c.restore();
    }
    // two workers patrol around the nest by day in dry, calm weather; at night, in rain, snow or strong wind they stay inside (0.7.1)
    if(Forest.Creatures?.antActive?.(s)!==false)for(let k=0;k<2;k++){
     const a=t*.35+k*Math.PI,x=n.x*w+Math.cos(a)*w*.06,y=n.y*h+w*.006+Math.sin(a)*w*.02,dir=-Math.sin(a)>=0?1:-1;
     const point={x:x/w,y:y/h};
     if(!Forest.World.inWater(s,point)){
      if(A.antBody)this.observeJournal('ant-body',point);
      const m=globalThis.ForestCreatureTaps?.move(this.critter('ant',g.id+':'+k,x,y-2,8));
      Art.antSprite(c,A,{x:x+(m?.x??0),y:y+(m?.y??0),size:w*.03,dir:m?.face||dir,phase:(t+k*.4)*(m?.rate??1),still:s.settings.reducedMotion});
     }
    }
    const carrier=Forest.Creatures.antCarryPose(g,s.worldTick+frac);
    if(carrier){
     const {x,y,trip}=carrier;
     if(carrier.loaded&&this.liveHabitatFrames)this.liveHabitatFrames.push({kind:'ant-leaf-carry',episode:carrier.key,point:{x,y},completesAt:trip.arrive});
     if(!carrier.loaded&&overlapsView(view,trip.fromX-.035,trip.fromY-.02,trip.fromX+.035,trip.fromY+.02))
      this.drawFallenLeaf(trip.fromX*w,trip.fromY*h,trip.rot,.23*w*.62,trip.leafId);
     if(overlapsView(view,x-.03,y-.025,x+.03,y+.025)){
      if(A.antBody)this.observeJournal('ant-body',carrier);
      Art.antSprite(c,A,{x:x*w,y:y*h,size:w*.03,dir:carrier.face,phase:t,carry:carrier.loaded,still:s.settings.reducedMotion});
      if(carrier.loaded)this.antCarriers.push(carrier);
     }
    }
   }
   else{const p=(s.objects.litter.piles||[]).find(z=>z.id===g.pile);if(!p)continue;if(A.springtailRest)this.observeJournal('springtail-rest',p);const jump=this.critter('springtail',g.id,p.x*w,p.y*h,16);for(let k=0;k<4;k++){const a=k*1.6+((+g.id.slice(3))||0),r=w*(.022+.008*(k%2)),up=jump?globalThis.ForestCreatureTaps.pop(jump,k):{x:0,y:0};Art.springtailSprite(c,A,{x:p.x*w+Math.cos(a)*r+up.x,y:p.y*h+Math.sin(a)*r*.4+up.y,size:w*.016,phase:t,seed:k+1,still:s.settings.reducedMotion});}}}
 }
 // 0.6.33: the leaf-shade plant is drawn in two parts. The stems and the grass tuft around their base ('base', below
 // the leaves' undersides: image row 262 left of the stems, 300 to the right) stand on the ground and take part in the normal depth order like the stones; the leaves ('leaves', above
 // it) are overhead. Friends can walk under them, and closer trees mask only the parts that overlap their art.
 canopy(p,part='leaves'){const c=this.ctx,size=.34*this.w,x=p.x*this.w,y=p.y*this.h,s=this.state(),t=s.settings.reducedMotion?0:this.phase;
 const leaves=ctx=>{ctx.moveTo(-64,-64);ctx.lineTo(640,-64);ctx.lineTo(640,300);ctx.lineTo(236,300);ctx.lineTo(228,262);ctx.lineTo(-64,262);ctx.closePath();};
 const a=ForestSurfaces.shadeSway(t,s.weather.wind);
 c.save();c.translate(x,y);if(p.flip)c.scale(-1,1);
 c.translate(-size/2,-size*.75);c.scale(size/512,size/512);
 if(part==='base'){
  c.save();c.translate(204,395);c.rotate(a);c.translate(-204,-395);
  this.clipForPick(c,ctx=>{ctx.rect(-64,-64,704,704);leaves(ctx);},'evenodd');
  this.seasonal('shadePlant',f=>c.drawImage(f,0,0));
  const art=this.sa('shadePlant');
  if(art)this.rememberSprite(c,'patch',p.id,art,[0,0,art.width,art.height]);
  this.pickClip=null;c.restore();c.drawImage(this.sa('shadeGround'),0,0);c.restore();return;
 }
 c.save();c.translate(204,395);c.rotate(a);c.translate(-204,-395);this.clipForPick(c,leaves);this.seasonal('shadePlant',f=>c.drawImage(f,0,0));
  const shadeArt=this.sa('shadePlant');
  if(shadeArt)this.rememberSprite(c,'patch',p.id,shadeArt,[0,0,shadeArt.width,shadeArt.height]);
  this.pickClip=null;
  ForestEffects.snow(c,this.assets.shadePlant,(p.roofSnow||0)/(12*p.exposure),0,0);
 c.restore();c.restore();
 }
 vegetationLayers(trees,patches,view,restore){
  const T=Forest.Trees,restoredTree=restore&&T.kind(restore.id);
  const restoredShade=restore&&Forest.Objects.kindOf(restore.id)==='shade';
  const treeLayers=(restoredTree?[...trees,restore]:trees).flatMap(p=>{
   const shape=this.assets.treeGrowth||T.stage(p)===2?T.visual(p):T.data(p);
   const anchor=T.direction(p)>0?shape.anchor:1-shape.anchor;
   const left=p.x-shape.width*anchor;
   // Include the sway at the edge of the tile. The actual sprite alpha makes the overlap.
   const sway=shape.width*(.17+Math.abs(shape.sweep||0));
   const tip=shape.height*Math.abs(shape.rise||0)*.56;
   const bounds={x0:left-sway,y0:p.y-shape.height-tip,x1:left+shape.width+sway,y1:p.y+tip};
   return overlapsView(view,bounds.x0,bounds.y0,bounds.x1,bounds.y1)
    ?[{p,bounds,at:p.y,depth:p.y,ghost:p===restore}]:[];
  }).sort((a,b)=>a.depth-b.depth);
  const shades=patches.filter(p=>Forest.Objects.kindOf(p.id)==='shade');
  if(restoredShade)shades.push(restore);
  const leafLayers=shades.flatMap(p=>{
   const bounds={x0:p.x-.23,y0:p.y-.20,x1:p.x+.23,y1:p.y+.012};
   if(!overlapsView(view,bounds.x0,bounds.y0,bounds.x1,bounds.y1))return [];
   return [{p,bounds,at:p.y,depth:p.y,leaf:true,ghost:p===restore}];
  });
  const layers=[...leafLayers,...treeLayers];
  if(restoredShade&&overlapsView(view,restore.x-.23,restore.y-.12,restore.x+.23,restore.y+.065)){
   // The translucent stem is painted once at its ground anchor, even with several friends behind it.
   layers.push({p:restore,at:restore.y,depth:restore.y,base:true,ghost:true});
  }
  return layers.sort((a,b)=>a.at-b.at||Number(!!b.base)-Number(!!a.base));
 }
 paintVegetation(c,layer,w,h,cal){
  if(layer.ghost){c.save();c.globalAlpha*=.72;}
  try{
   if(layer.base||layer.leaf)this.canopy(layer.p,layer.base?'base':'leaves');
   else this.drawTreeArt(c,layer.p,w,h,cal);
  }
  finally{if(layer.ghost)c.restore();}
 }
 paintHood(c,pass){
  c.save();c.setTransform(...pass.matrix);c.filter=pass.filter;c.globalAlpha=pass.alpha;
  if(pass.bud){
   const paint=ctx=>globalThis.ForestYoung.hood(ctx,pass.bud,pass);
   this.rememberPick(c,'pet',pass.id,[0,0,660,384],paint);paint(c);c.restore();return;
  }
  this.rememberPick(c,'pet',pass.id,[-190,-210,650,420],ctx=>
   ForestNeolbi.front(ctx,pass.rain?this.assets.neolbiRainCanopy:this.assets.neolbiCanopy,pass.open,pass.leafState,pass.snow,pass.coatCanopy));
  ForestNeolbi.front(c,pass.rain?this.assets.neolbiRainCanopy:this.assets.neolbiCanopy,pass.open,pass.leafState,pass.snow,pass.coatCanopy);
  ForestNeolbi.surface(c,pass.open,pass.wet,pass.time,pass.rain,pass.reduced);c.restore();
 }
 springFlow(springs=Forest.objectDrafts(this.state(),this.preview).springs){
  const s=this.state(),g=this.objectExpansionPreview?.id==='spring'?this.objectExpansionPreview.scale:Forest.Objects.scale(s,'spring');
  for(const spring of springs){
   const c=this.ctx,x=spring.x*this.w,y=spring.y*this.h,art=this.sa('springArt');
   globalThis.ForestSeasonalLight?.grounded(c,Forest.Environment.solar(s),art,
    [x-72*g,y-47.22*g,147.65625*g,101.25*g],spring.flip,'spring',.11,null,72/147.65625);
   this.springAt(c,{...s,spring},x,y,g,this.phase);
   c.save();if(spring.flip){c.translate(2*x,0);c.scale(-1,1);}
   const depth=this.objectSnowAt(spring);
   if(depth)ForestEffects.surfaceSnow(c,art,depth,[x-72*g,y-47.22*g,147.65625*g,101.25*g],null,'rim');
   this.rememberSprite(c,'spring',Forest.Objects.objectId(spring),art,[x-72*g,y-47.22*g,147.65625*g,101.25*g]);
   c.restore();
  }
 }
 // The spring as it looks in the world: the stone basin cut from the garden art, then the water surface. Also used by
 // the first-meeting card so its spring is the same object (0.6.29).
 springAt(c,s,x,y,g,phase){c.save();c.translate(x,y);c.scale(s.spring?.flip?-g:g,g);c.translate(-x,-y);/* 1.2.13: the stone basin is its own cut sprite (tools/cut-spring-art.py), so no paper blob shows round it; the old rounded clip of the garden picture stays as the fallback */const cut=this.sa('springArt'),im=cut?null:this.sa('basin');if(cut)c.drawImage(cut,x-72,y-47.22,147.65625,101.25);if(im){c.save();c.translate(x,y);c.beginPath();c.moveTo(-69,6);c.bezierCurveTo(-73,-21,-47,-43,-18,-43);c.bezierCurveTo(6,-51,45,-31,62,-5);c.bezierCurveTo(78,30,37,42,-6,40);c.bezierCurveTo(-46,39,-75,25,-69,6);c.closePath();c.clip();c.drawImage(im,0,980,420,270,-72,-47.22,147.65625,101.25);c.restore();}
  const id=Forest.Objects.objectId(s.spring);
  if(s.world.rockMoss?.[id]>0)globalThis.paintRockMoss(c,'spring',s.world.rockMoss[id],[x-72,y-47.22,147.65625,101.25],this.cal(),this.objectSnowAt(s.spring));
  const light=globalThis.ForestSeasonalLight;
  ForestSurfaces.spring(c,light?.surfaceState(this,s)??s,x+4,y+5,phase);
  light?.reflection(this,c,s,x+4,y+5);
  this.springSeason(c,s,x+4,y+5,phase);c.restore();}
 // 0.8.1: winter ice over the water (a pale paper-white sheet with fine ink cracks); autumn: a few maple/ginkgo leaves float
 springSeason(c,s,x,y,phase){const cal=this.cal();if(!cal||!(s.spring?.water>=Forest.Objects.SPRING_USE.drinkRate/60))return;const A=this.assets,amt=se=>cal.id===se?cal.blend:cal.prev===se?1-cal.blend:0,ice=amt('winter'),fall=amt('autumn'),lvl=Math.max(.15,Math.min(1,s.spring.water/(s.spring.capacity||60)));
  if(ice>0){c.save();c.globalAlpha*=ice;ForestSurfaces.basinClip(c,x,y,1);ForestSurfaces.basinClip(c,x,y,lvl);const g=c.createLinearGradient(x-30,y-14,x+20,y+16);g.addColorStop(0,'rgba(248,248,244,.78)');g.addColorStop(1,'rgba(214,222,224,.62)');c.fillStyle=g;c.fillRect(x-42,y-20,84,42);c.strokeStyle='rgba(96,104,108,.4)';c.lineWidth=.6;for(const [a,b,d,e] of [[-18,-4,2,3],[2,3,14,-6],[2,3,6,12],[-8,6,-20,9]]){c.beginPath();c.moveTo(x+a,y+b);c.lineTo(x+d,y+e);c.stroke();}c.restore();}
  if(fall>0){c.save();c.globalAlpha*=fall;const t=s.settings.reducedMotion?0:phase;for(const [i,dx,dy] of [[0,-16,0],[1,8,-4],[2,18,6]]){const im=A['prop_'+['maple-1','ginkgo-1','maple-2'][i]];if(!im)continue;const k=11/Math.max(im.width,im.height);c.save();c.translate(x+dx+Math.sin(t*.3+i)*2,y+dy);c.scale(1,.55);c.rotate(i*2.1+Math.sin(t*.2+i)*.3);c.drawImage(im,-im.width*k/2,-im.height*k/2,im.width*k,im.height*k);c.restore();}c.restore();}}

 drinkContact(p){
  if(p.motion?.kind==='drink'&&p.motion.bambooBasin)return p.motion.water>0;
  if(p.motion?.kind==='drink'&&p.motion.snowAt)return p.motion.water>0;
  if(!['drink','splash'].includes(p.motion?.kind)||Forest.Objects.kindOf(p.target)!=='spring')return false;
  const spring=Forest.Objects.patch(this.state(),p.target);
  return !!spring&&(p.motion.water>0||p.motion.kind==='splash'&&spring.water>=spring.capacity*.2);
 }
 ripples(p,water){const s=this.state();if(water<=0||s.settings.reducedMotion)return;const drinking=s.individuals.some(x=>x.motion?.water>0&&!x.motion.springSnow&&x.target==='spring'&&p===s.spring&&!this.carry);if(s.weather.kind!=='rain'&&!drinking)return;
  const c=this.ctx,w=this.w,h=this.h,phase=this.phase;for(let i=0;i<2;i++){const age=(phase+i*.5)%1,offset=Math.sin(Math.floor(phase+i*.5)*2.7+i)*.028;c.strokeStyle=`rgba(223,237,230,${(1-age)*.6})`;c.lineWidth=.9;c.beginPath();const radius=(.005+.03*age)*w;c.ellipse((p.x+offset)*w,(p.y+.008)*h,radius,radius*.3,0,0,Math.PI*2);c.stroke();}
 }
 // The pocket and foreground stone are measured in the 512 px crevice tile.
 creviceGeom(id){const s=this.state(),z=Forest.Objects.patch(s,id);if(!z)return null;
  const size=.25*this.w*(this.objectExpansionPreview?.id===id?this.objectExpansionPreview.scale:Forest.Objects.scale(s,id));
  return (u,v)=>({x:z.x*this.w+(u-256)/512*size*(z.flip?-1:1),y:z.y*this.h+(v-384)/512*size});
 }
 doorwayClip(f){
  const Sh=Forest.Shelter,t=Sh.transform(f);
  const arch=Sh.isRock(f)?Sh.ROCK_SHELTER_OPENING:Sh.BASE_SHELTER_OPENING;
  this.clipForPick(this.ctx,ctx=>{
   arch.forEach(([u,v],i)=>{
    const x=t.x+Sh.sourceX(u,f),y=t.y+(v-190)*t.sy;
    i?ctx.lineTo(x,y):ctx.moveTo(x,y);
   });
   ctx.lineTo(t.x+Sh.sourceX(arch.at(-1)[0],f),t.y+350);
   ctx.lineTo(t.x+Sh.sourceX(arch[0][0],f),t.y+350);
   ctx.closePath();
  });
 }
 nookClip(id,tuck){
  const c=this.ctx,px=this.creviceGeom(id);
  c.save();
  if(!px)return;
  // Only the small foreground stone covers the friend. The tall stone is painted behind them.
  const foreground=[[304,258],[298,266],[295,272],[291,278],[289,284],[285,290],[283,296],
   [283,308],[280,314],[279,320],[278,332],[277,340],[280,350],[300,354],
   [452,352],[464,332],[468,310],
   [460,288],[440,268],[410,254],[370,247],[330,249]];
  const reveal=246+(354-246)*Math.min(1,tuck/.29);
  this.clipForPick(c,ctx=>{
   ctx.rect(-1e4,-1e4,3e4,3e4);
   foreground.forEach(([u,v],i)=>{const q=px(u,Math.min(v,reveal));if(i)ctx.lineTo(q.x,q.y);else ctx.moveTo(q.x,q.y);});
   ctx.closePath();
  },'evenodd');
 }
 creviceSeat(p){
   const growth=Forest.Shelter.growth(p),smaller=Math.max(0,.9-growth);
   let u=269+36*smaller;
   if(p.species==='maria')u=268;
   else if(p.species==='dico'&&p.visualStage<2)u=263;
   else if(p.species==='neolbi')u=269+18*growth;
   const foot=(CREVICE_REST_FOOT[p.species]??CREVICE_REST_FOOT.ridley)*growth;
   return [u,CREVICE_REST_BASE-foot];
 }
 // The same curve is traversed in reverse when leaving. Enter at the open
 // side of the foreground stone, then slide horizontally between the layers.
 crevicePath(id,ground,inside,t){
  const side=Forest.Objects.patch(this.state(),id).flip?1:-1;
  const elbow=inside.x+side*.079;
  const u=1-t;
  return {x:u*u*ground.x+2*u*t*elbow+t*t*inside.x,y:inside.y+(ground.y-inside.y)*u*u*u};
 }
 creviceStep(s,p,fraction,path){
  const previous=this.nookS?.[p.id],task=p.objectTask,boat=s.world?.lake?.boat;
  const resting=p.active&&task?.kind==='rest'&&task.arrived&&Forest.Objects.kindOf(task.object)==='crevice'&&
   Forest.Space.distance(p,task)<.002;
  const id=resting?task.object:previous?.id;
  const tile=id&&this.creviceGeom(id);
  if(!tile||p.mounted||boat?.rider===p.id||this.carry?.id===p.id||p.motion?.rainPair||this.inspector){
   if(previous)delete this.nookS[p.id];
   return null;
  }
  const motion=p.motion?.tick===s.worldTick?p.motion:null;
  const last=previous?.id===id&&previous.layout===s.layoutRevision?previous:null;
  let seat=last?.seat;
  if(!seat){
   seat=this.creviceSeat(p);
  }
  const mouth=tile(...seat),inside={x:mouth.x/this.w,y:mouth.y/this.h};
  if(resting){
   const ground={x:p.x,y:p.y},entry=last?.exitTick==null?last:null;
   const dt=entry?Math.max(0,Math.min(.25,this.phase-entry.phase)):0;
   const distance=Forest.Space.distance(ground,inside);
   const arrivalEnd=motion?.distance>0?(motion.duration||1):0;
   const progress=s.settings.reducedMotion?1:Math.min(1,(entry?.progress??0)+
    (fraction>=arrivalEnd?dt/Math.max(.8,distance/(Forest.Space.GU*.84)):0));
   const tuck=progress*progress*(3-2*progress);
   (this.nookS??={})[p.id]={id,ground,seat,tuck,progress,phase:this.phase,tick:s.worldTick,layout:s.layoutRevision};
   return {id,inside,tuck,fraction,dir:Math.sign(inside.x-ground.x),approaching:fraction<arrivalEnd};
  }
  const ground=motion?.distance>0?path[0]:p;
  if(s.settings.reducedMotion||!last?.tuck||
     last.exitTick!=null&&last.exitTick!==s.worldTick||
     last.exitTick==null&&(s.worldTick-last.tick>1||Forest.Space.distance(ground,last.ground)>.006)){
   delete this.nookS[p.id];
   return null;
  }
  if(previous.exitTick==null){
   previous.exitTick=s.worldTick;
   previous.exitPhase=this.phase-(previous.tick===s.worldTick?0:fraction);
   // Budget time for the extra step out, then finish the regular route in this tick.
   const distance=Forest.Space.distance(previous.ground,inside);
   const speed=motion?.distance>0?motion.distance/(motion.duration||1):Forest.Space.GU*.5;
   previous.exitTime=Math.max(.28,Math.min(.72,distance/(distance+speed)))*previous.tuck;
  }
  const time=previous.exitTime;
  const elapsed=motion?.distance>0?fraction:this.phase-previous.exitPhase;
  if(elapsed<time){
   const progress=elapsed/time;
   const dx=previous.ground.x-inside.x,dy=previous.ground.y-inside.y;
   return {id,inside,tuck:previous.tuck*(1-progress*progress*(2-progress)),fraction:0,
    dir:Math.abs(dx)>Math.abs(dy)*.34?Math.sign(dx):0,exiting:true};
  }
  return {fraction:motion?.distance>0?(fraction-time)/(1-time):fraction,exiting:true};
 }
 // 1.1.6: draw fn into a buffer covering the friend (its box in the 1254 px rig frame, feet at 627,1066, tall enough for 슈퍼범), darken it by ×0.86
 // (= the old brightness(.86) filter) and put it back; the main canvas's clip and alpha still apply
 dimmed(c,fn,rim,dim=true){const T=c.getTransform(),pts=[[-450,-1000],[1700,-1000],[-450,1350],[1700,1350]].map(([u,v])=>[T.a*u+T.c*v+T.e,T.b*u+T.d*v+T.f]);
  const W=this.canvas.width,H=this.canvas.height;
  // Keep the rim anchored to the full pose at the edges of the viewport.
  const pad=rim?384:0;
  const bx=Math.max(-pad,Math.floor(Math.min(...pts.map(q=>q[0])))),by=Math.max(-pad,Math.floor(Math.min(...pts.map(q=>q[1]))));
  const bw=Math.min(W+pad,Math.ceil(Math.max(...pts.map(q=>q[0]))))-bx,bh=Math.min(H+pad,Math.ceil(Math.max(...pts.map(q=>q[1]))))-by;
  if(bx>=W||by>=H||bx+bw<=0||by+bh<=0)return;
  // Extra sunlight detail is limited to a small, already isolated rig.
  const moon=rim&&!rim.fire&&rim.night>0&&!rim.direct;
  if(moon){
   rim=globalThis.ForestSeasonalLight.moonRim(this,rim,bw,bh);
   if(!rim)return fn(c);
  }
  const limit=rim?.fire?(this.regionalLite?384:640):(this.regionalLite&&!moon?224:384);
  if(rim&&(bw>limit||bh>limit||bw<28||bh<28)){
   return fn(c);
  }
  const buf=this.dimBuf??=document.createElement('canvas');if(buf.width<bw||buf.height<bh){buf.width=Math.max(buf.width,bw);buf.height=Math.max(buf.height,bh);}const o=buf.getContext('2d');o.setTransform(1,0,0,1,0,0);o.globalCompositeOperation='source-over';o.globalAlpha=1;o.clearRect(0,0,bw,bh);
  o.setTransform(T.a,T.b,T.c,T.d,T.e-bx,T.f-by);
  this.dimOrigin={x:bx,y:by};
  try{fn(o);}finally{this.dimOrigin=null;}
  o.setTransform(1,0,0,1,0,0);
  if(rim)globalThis.ForestSeasonalLight.rim(o,bw,bh,rim,this.regionalLite);
  else if(dim){o.globalCompositeOperation='source-atop';o.globalAlpha=1;o.fillStyle='rgba(0,0,0,.14)';o.fillRect(0,0,bw,bh);o.globalCompositeOperation='source-over';}
  c.save();c.setTransform(1,0,0,1,0,0);c.drawImage(buf,0,0,bw,bh,bx,by,bw,bh);c.restore();}
 // The selection ring shares world lighting with the friend.
 selectionRing(p,pos,phase){const c=this.ctx,s=this.state(),k=this.petSize(p)/48,x=pos.x*this.w,y=pos.y*this.h+1.5*k,rx=21*k,ry=6.6*k,light=Forest.Environment.lighting?.(s)?.brightness||1,boost=Math.min(1.6,1/Math.max(.58,light)),pulse=s.settings.reducedMotion?.5:.5+.5*Math.sin(phase*2.4),a=v=>Math.min(1,v*boost);this.ringPass={x,y,rx,ry,lw:Math.max(1,k*.8),pulse,light};
  c.save();
  c.lineCap='round';const lw=Math.max(1,k*.8);c.strokeStyle=`rgba(64,52,20,${a(.26)})`;c.lineWidth=.4*lw;c.beginPath();c.ellipse(x,y,rx+1.4*lw,ry+1*lw,0,0,Math.PI*2);c.stroke();
  for(const [wd,al] of [[3.3,.2],[2.2,.32],[1.3,.6]]){c.strokeStyle=`rgba(255,206,84,${a(al*(.8+.4*pulse))})`;c.lineWidth=wd*lw;c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.stroke();}
  c.strokeStyle=`rgba(255,253,236,${a(1)})`;c.lineWidth=.65*lw;c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.stroke();c.restore();}
 boatPosition(b){
  const s=this.state(),u=Math.min(1,Math.max(0,this.phase-(this.tickAt??this.phase)));
  if(b.rider){
   this.boatDriftFrame=null;
   return Forest.Boat.ridePoint(b,s.worldTick-b.start+u);
  }
  if(b.drift){
   this.boatDriftFrame={route:b.drift,world:s.deviceId,tick:s.worldTick};
   return Forest.Boat.driftActive(s)?Forest.Boat.driftPoint(b.drift,s.worldTick-1+u):b;
  }
  // Keep the last segment drawable during the tick that removes an arrived drift.
  const last=this.boatDriftFrame;
  if(last?.world===s.deviceId&&last.tick+1===s.worldTick&&last.route.to.x===b.x&&last.route.to.y===b.y)
   return Forest.Boat.driftPoint(last.route,s.worldTick-1+u);
  this.boatDriftFrame=null;
  return b;
 }
 lilyRidePose(p){
  const s=this.state(),b=s.world?.lake?.boat;
  if(!b||b.rider!==p.id)return null;
  const fraction=Math.min(1,Math.max(0,this.phase-(this.tickAt??this.phase)));
  const age=s.worldTick-b.start+fraction,left=b.duration-age;
  const pulse=(t,length)=>t<=0||t>=length?0:Math.sin(Math.PI*t/length);
  const large=p.species==='superbum'||p.species==='neolbi',hopScale=large?.12:.22;
  const edgeLean=['neolbi','jureong','bonbon','duri'].includes(p.species);
  const paddle=age>=5&&age<9?pulse((age-5)%2,2):0;
  const press=pulse(age,.45),up=pulse(age-.45,.8),off=pulse(.95-left,.95);
  const shake=age>=13&&age<14.5?Math.sin((age-13)*23)*pulse(age-13,1.5):0;
  const reduced=s.settings.reducedMotion;
  return {reach:!reduced&&!edgeLean&&paddle>.05,age,sit:age>=1.25&&left>1,hop:reduced?0:(up+off)*hopScale,
   tilt:reduced?0:press*.09+paddle*(edgeLean?.16:.10)+shake*(large?.06:.10),
   leafTilt:reduced?0:press*.09-up*.04+paddle*.06-off*.09,
   paddle:reduced?0:paddle,dew:age>=10&&age<14.5,
   drop:reduced?0:Math.min(1,Math.max(0,(age-13)/1.5)),
   direction:b.cross?Math.sign(b.cross.landing.x-b.home.x):0};
 }
 shelfBack(p,pos,greeting=0,settle=1,leafSway=0){
  // A seated back uses its own sprite and bypasses pet(). Never reuse a
  // front-facing frame from before the turn or a previous camera position.
  const visual=this.visual?.[p.id];
  if(visual){visual.leafGuests=null;visual.mapGuest=null;}
  const snow=Math.min(1,(p.snowWater||0)/(12*Forest.Environment.area(p)));
  const artSet=globalThis.ForestCoatArt?.forPet(this.assets,p,true)??this.assets;
  if(p.visualStage<2&&globalThis.ForestYoung?.has(artSet,p.species)){
   const scale=Forest.Shelter.growth(p),x=pos.x*this.w,y=pos.y*this.h;
   const rear=ctx=>{
    ctx.save();ctx.translate(x,y);ctx.scale(-48*scale/1254,48*scale/1254);ctx.translate(-627,-1065.9);
    ForestRig.draw(ctx,artSet,{species:p.species,young:true,stage:p.visualStage,rear:true,kind:'idle',phase:this.phase,
     reduced:!!this.state().settings.reducedMotion,sit:settle,leafTilt:greeting*.06+leafSway,leafState:Forest.Leaf.appearance(p),snow});
    ctx.restore();
   };
   ForestSurfaces.wash(this.ctx,x,y,10*scale,2*scale,'68,61,42',.18,1);
   this.rememberPick(this.ctx,'pet',p.id,[x-55*scale,y-75*scale,110*scale,85*scale],rear);
   rear(this.ctx);return true;
  }
  if(p.species==='madi'){
   const art=MadiRig.artFor(artSet);
   if(!art?.backSeat)return false;
   const scale=Forest.Shelter.growth(p),x=pos.x*this.w,y=pos.y*this.h;
   ForestSurfaces.wash(this.ctx,x,y,12*scale,2*scale,'68,61,42',.18,1);
   const pose={x,y,scale,settle,sway:greeting*.06+leafSway,leafState:Forest.Leaf.appearance(p),snow};
   this.rememberPick(this.ctx,'pet',p.id,[x-45*scale,y-65*scale,90*scale,70*scale],ctx=>MadiRig.drawBack(ctx,art,pose));
   MadiRig.drawBack(this.ctx,art,pose);
   return true;
  }
  const extra=p.species==='dico'||p.species==='maria';
  const willinckii=p.species==='duri'&&artSet.willinckiiBack;
  const art=willinckii||(extra?artSet.shelfDicoMariaBacks:artSet.shelfBacks);
  const index=willinckii?0:extra?(p.species==='maria'?2:p.visualStage<2?1:0):
   ['ridley','bonbon','neolbi','bosong','jureong','duri','superbum'].indexOf(p.species);
  if(!art||index<0)return false;
  const c=this.ctx,scale=Forest.Shelter.growth(p),x=pos.x*this.w,y=pos.y*this.h;
  const seated=scale*SHELF_REAR_SCALE[p.species];
  const lift=1-settle,w=92*seated*(1-.035*lift),h=90*seated*(1+.12*lift);
  ForestSurfaces.wash(c,x,y,9*seated,2*seated,'68,61,42',.18,1);
  if(greeting||leafSway){
   c.save();c.translate(x,y);c.rotate(greeting*.065);
   c.transform(1,0,leafSway,1,0,0);c.translate(-x,-y);
  }
  const sx=index%4*160,sy=Math.floor(index/4)*160;
  const leaves=Forest.Leaf;
  const key=p.species==='dico'&&p.visualStage<2?'dicoYoungBack':p.species+'Back';
  const image=leaves.texture(art,key,leaves.flags(p)&leaves.RICH,[sx,sy,160,160]);
  const source=image===art?[sx,sy,160,160]:[0,0,160,160],destination=[x-w/2,y-h,w,h];
  this.rememberSprite(c,'pet',p.id,image,destination,source);
  c.drawImage(image,...source,...destination);
  if(snow>.008){
   this.shelfSnowCaps??=new WeakMap();let caps=this.shelfSnowCaps.get(image);
   if(!caps){caps=[];this.shelfSnowCaps.set(image,caps);}
   const [top,capHeight]=image===art?[0,91]:SHELF_REAR_SNOW[p.species]??[0,91];
   if(!caps[index]){
    const cap=ForestEffects.canvas(160,capHeight);
    cap.getContext('2d').drawImage(image,source[0],source[1]+top,160,capHeight,0,0,160,capHeight);
    caps[index]=cap;
   }
   ForestEffects.leafSnow(c,caps[index],snow,x-w/2,y-h+h*top/160,w,h*capHeight/160);
  }
  if(greeting||leafSway)c.restore();
  return true;
 }
 drawStoneShelf(c,s,w,h){
  for(const shelf of Forest.World.shelfDrafts(s,this.preview))this.drawShelfArt(c,shelf,w,h);
 }
 drawShelfArt(c,shelf,w,h){
  const sx=180/570,sy=63/185;
  const bounds=[shelf.x*w-105-90*sx,shelf.y*h-27-55*sy,750*sx,295*sy];
  const atlas=this.assets.stoneShelfSeasons,cal=this.snowStoneSeason(shelf,this.cal());
  const i=Math.max(0,Forest.Environment.SEASONS.indexOf(cal?.blend<.5?cal.prev:cal?.id));
  globalThis.ForestSeasonalLight?.grounded(c,Forest.Environment.solar(this.state()),atlas??this.assets.stoneShelf,
   bounds,shelf.flip,'shelf',.10,atlas?[i%2*750,Math.floor(i/2)*295,750,295]:null,(105+90*sx)/bounds[2]);
  if(shelf.flip){c.save();c.translate(2*shelf.x*w,0);c.scale(-1,1);}
  if(!this.drawStoneSeason(c,atlas,750,295,...bounds,{kind:'patch',id:shelf.id},cal)){
   const art=this.assets.stoneShelf;
   if(art){c.drawImage(art,...bounds);this.rememberSprite(c,'patch',shelf.id,art,bounds);}
  }
  if(shelf.flip)c.restore();
  this.scenery?.('south-stone-shelf',{x:shelf.x,y:shelf.y},18);
 }
 swimPet(p,pose,phase,night){
  const c=this.ctx,s=this.state(),x=pose.x*this.w,y=pose.y*this.h,size=this.petSize(p);
  const dive=p.species==='maria'&&globalThis.ForestFriendScenesThree?.swim(this,s,p,pose);
  const face=dive?.face??pose.face;
  if(pose.entrySplashes?.length&&!s.settings.reducedMotion){
   for(const {point,age,beat,key} of pose.entrySplashes){
    const x=point.x*this.w,y=point.y*this.h,strength=beat?.91:.69;
    c.save();
    c.strokeStyle='#e7f3eb';c.lineWidth=.9;c.globalAlpha=(1-age/.78)*.71;
    const radius=(2.6+age*19)*strength;
    for(const side of [-1,1]){
     c.beginPath();c.ellipse(x,y,radius,radius*.38,0,side===1?.18:3.05,side===1?2.85:6.06);c.stroke();
     if(age<.4){
      const t=age/.4;
      c.fillStyle='#d5ecde';c.beginPath();
      c.ellipse(x+side*(2+10*t),y-36*t*(1-t),.9-.42*t,1.7-.85*t,side*.38,0,2*Math.PI);c.fill();
     }
    }
    c.restore();
    if(age<.20&&!this.inspector&&!this.paused&&!(dive&&pose.depth&&beat===0)){
     this.onMarker?.(key,'shoreBirdBath',p.id,{level:beat?.33:.25,position:point});
    }
   }
  }
  this.facing[p.id]=face;
  if(!pose.depth){
   this.pet(p,pose,pose.shake&&!s.settings.reducedMotion?'groom':'idle',phase,night,false,0,p.species==='madi'&&pose.shake?'recovery':false);
   if(pose.shake&&!s.settings.reducedMotion){
    c.save();c.globalAlpha=(1-pose.shake)*.7;c.fillStyle='#9ec4c7';
    for(const side of [-1,1]){
     c.beginPath();c.ellipse(x+side*size*(.26+pose.shake*.22),y-size*(.35+pose.shake*.25),1,1.8,side*.25,0,Math.PI*2);c.fill();
    }
    c.restore();
   }
   return;
  }
  const still=s.settings.reducedMotion;
  const phaseOffset=pose.i*.35;
  const beat=still?0:Math.sin((phase+phaseOffset)*11);
  const depth=size*(p.species==='maria'?.22:.17)*pose.depth;
  // The wake trails the direction of travel. The swaying body itself is drawn once.
  c.save();c.translate(x,y);c.rotate(Math.atan2(pose.dy*this.h,pose.dx*this.w));
  if(pose.speed>.02){
   const age=still?.2:((phase+phaseOffset)*.85)%1;
   c.globalAlpha=pose.depth*(.75-age*.33);c.strokeStyle='#e9f4eb';c.lineWidth=.9;
   const tail=size*(.26+.29*age),spread=size*(.08+.12*age);
   c.beginPath();
   c.moveTo(-tail,spread);c.quadraticCurveTo(-tail*.53,spread*.25,-tail*.25,1.4);
   c.moveTo(-tail*.25,-1.4);c.quadraticCurveTo(-tail*.53,-spread*.25,-tail,-spread);
   c.stroke();
  }
  c.restore();
  c.save();c.globalAlpha=.21*pose.depth;c.fillStyle='#547f84';c.beginPath();
  c.ellipse(x-face*(3+beat),y+2,size*.24,size*.063,0,0,Math.PI*2);c.fill();
  c.restore();
  c.save();
  this.clipForPick(c,ctx=>ctx.rect(x-size*1.5,y-size*1.8,size*3,size*1.8+1));
  const tap=!still&&!dive?.jump&&pose.entryTap;
  const footfall=tap&&rainStep(tap.age,[[0,tap.beat?1:-1]],.76);
  if(footfall)footfall.contact={x:tap.point.x*this.w,y:tap.point.y*this.h};
  this.pet(p,{x:pose.x,y:pose.y+(depth+beat*.55-(dive?.jump||0)*size*.23)/this.h},pose.glance?'sniff':'walk',phase+phaseOffset,
   night,false,0,pose.swimPhase||'stroke',footfall||null);
  this.pickClip=null;c.restore();
  c.save();c.globalAlpha=pose.depth*.76;c.strokeStyle='#eaf5ee';c.lineWidth=.85;c.beginPath();
  c.moveTo(x-size*.31,y);c.quadraticCurveTo(x,y+3,x+size*.31,y);c.stroke();c.restore();
  if(dive&&pose.entrySplashes?.length)globalThis.ForestFriendScenesThree.splash(this,s,p,pose,size);
 }

 crownPetal(c,p,size,age,shake){
  const art=this.assets[p.id.length%2?'prop_cherry-1':'prop_cherry-2'];
  if(!art)return;
  const [cx,top]=ForestFriendDialogue.crown(p.species),cy=top+.085;
  const fall=Math.max(0,(age-1.57)/.72),landing=gentle(age/.64),drop=Math.min(1,fall)**1.6;
  const wind=Math.sin(age*8)*.095;
  const dx=cx-(1-landing)*.27+wind*(1-landing)+drop*.58+shake*.68;
  const dy=cy-(1-landing)*.48+drop*(-cy-.025);
  const width=size*.105,height=width*art.height/art.width;
  c.save();c.translate(dx*size,dy*size);c.rotate(-.24+(1-landing)*1.2+drop*2.4+shake);
  c.globalAlpha*=Math.min(1,age/.13,(CROWN_PETAL_END-age)/.25);
  c.drawImage(art,-width/2,-height/2,width,height);c.restore();
 }
 mendResponse(s,p,pos,cue,fraction){
  if(!cue||p.mendedAt!==cue.tick)return null;
  const by=s.individuals.find(q=>q.id===cue.individual&&q.active);
  const age=s.worldTick-cue.tick+fraction;
  if(!by||this.carry?.id===by.id||Forest.Space.distance(p,by)>=.28||age<0||age>=1.75)return null;
  const side=by.x<pos.x?-1:1;
  const amount=gentle(age/.46)*(1-gentle((age-1.08)/.67));
  return {mended:{amount,side,frondSide:cue.frondSide||side}};
 }
 littleGesture(s,p,pos,kind,{nook,perch},blocked,otherLook,fraction,spring,speaker){
  if(nook||perch||this.paused||this.inspector||this.editing||s.mode!=='game'||s.settings.reducedMotion)return null;
  const rest=kind==='rest'||kind==='moss',quiet=rest||kind==='idle'||kind==='photo';
  const mended=this.mended?.get(p.id);
  const yoyo=rest&&p.species==='dico';
  const petal=quiet&&spring&&p.species!=='dico'&&s.weather.wind<30;
  if(!mended&&!yoyo&&!petal)return null;
  const beat=(this.gestureBeats??=new Map()).get(p.id)??{};
  const free=quiet&&!blocked&&!p.motion?.distance&&!p.skill&&!p.skillHold&&!p.shelterRequest&&!p.mounted&&
   !p.carriedLeaf&&!p.wetRecovery&&!p.motion?.rainSip&&this.socialGestureOnScreen?.(p,pos)&&
   !Forest.Shelter.inside(s,p)&&!Forest.World.inWater(s,pos)&&!Forest.World.onIce(s,pos);
  const response=free?this.mendResponse(s,p,pos,mended,fraction):null;
  if(response)return response;
  if(!free||!yoyo&&(otherLook||!petal)){beat.since=null;return null;}
  if(beat.world!==s.deviceId||this.phase-(beat.seen??-Infinity)>1){
   beat.since=null;beat.world=s.deviceId;
  }
  this.gestureBeats.set(p.id,beat);
  beat.seen=this.phase;beat.since??=this.phase;
  if(yoyo){
   const age=this.phase-(beat.yoyo??-Infinity);
   if(age<ForestMendingArt.YOYO_END)return {yoyo:age};
   if(!otherLook&&speaker!==p.id&&this.phase-beat.since>=1.45&&age>=45){
    beat.yoyo=this.phase;return {yoyo:0};
   }
  }else{
   const age=this.phase-(beat.petal??-Infinity);
   if(age<CROWN_PETAL_END)return {petal:age};
   if(this.phase-beat.since>=1.9&&this.phase-(this.lastCrownPetal??-Infinity)>=21){
    beat.petal=this.lastCrownPetal=this.phase;return {petal:0};
   }
  }
  return null;
 }
 sharedFrame(s,views,time,spring){
  let cue=this.sharedMoment;
  if(this.sharedWorld!==s.deviceId||this.phase-(this.sharedSeen??-Infinity)>.6){
   this.sharedWorld=s.deviceId;
   cue=this.sharedMoment=null;this.lastPassedPetal=null;this.onSharedMoment?.(null);
  }
  this.sharedSeen=this.phase;
  const near=(a,b)=>Forest.Space.distance(a.pos,b.pos);
  if(cue){
   const lead=views.find(v=>v.p.id===cue.lead);
   const friend=views.find(v=>v.p.id===cue.friend);
   const age=time-cue.at,petals=cue.kind==='petal-pass',end=petals?PETAL_PASS_END:ForestMendingArt.YOYO_END;
   if(!lead||cue.friend&&!friend||friend&&near(lead,friend)>(petals?.29:.37)){
    this.sharedMoment=null;this.onSharedMoment?.(null);return;
   }
   if(age>=end-.035||!petals&&lead.little?.yoyo==null&&age>=end-.13){
    this.sharedMoment=null;
    this.onSharedMoment?.(!cue.friend||this.sharedReacted?cue:null,true);return;
   }
   if(petals?lead.kind!=='litter'||!friend.rest:lead.little?.yoyo==null){
    this.sharedMoment=null;this.onSharedMoment?.(null);return;
   }
   this.onSharedMoment?.(cue,false);return;
  }
  for(const lead of views){
   const {p,little,kind}=lead;
   const tossing=kind==='litter'&&p.objectTask?.kind==='litterPlay'&&p.carriedLeaf&&p.objectContact?.cue==='pickup';
   const tossClock=tossing?ForestRig.litterClock(p.species,time-p.objectContact.tick):Infinity;
   const isYoyo=little?.yoyo!=null&&little.yoyo<.16;
   const isPass=spring&&tossClock>=.95&&tossClock<1.08&&this.lastPassedPetal!==p.carriedLeaf?.key;
   if(!isYoyo&&!isPass)continue;
   const min=isYoyo?.075:.085,max=isYoyo?.31:.25;
   let friend,best=max;
   for(const next of views){
    if(next===lead||next.little?.mended||next.little?.yoyo!=null||next.kind==='litter'||(isYoyo?!next.strolling:!next.rest))continue;
    if(isPass&&Math.abs(next.pos.x-lead.pos.x)*this.w<.43*(this.petSize(p)+this.petSize(next.p)))continue;
    const distance=near(lead,next);
    if(distance>=min&&distance<best){friend=next;best=distance;}
   }
   if(isPass&&!friend)continue;
   if(isPass)this.lastPassedPetal=p.carriedLeaf.key;
   cue={kind:isYoyo?'dico-yoyo':'petal-pass',at:time,lead:p.id,friend:friend?.p.id??null,world:s.deviceId};
   this.sharedMoment=cue;this.sharedReacted=false;this.onSharedMoment?.(cue,false);return;
  }
 }
 sharedPetal(c,lead,receiver,age){
  const im=this.assets['prop_cherry-2'];
  if(!im||age<0||age>=PETAL_PASS_END)return;
  const sx=lead.pos.x*this.w,sy=lead.pos.y*this.h,feet=receiver.pos.y*this.h;
  const size=this.petSize(receiver.p),dir=Math.sign(receiver.pos.x-lead.pos.x)||1;
  const [cx,cy]=ForestFriendDialogue.crown(receiver.p.species);
  const face=receiver.p.species==='dico'?1:this.facing?.[receiver.p.id]||1;
  const tx=receiver.pos.x*this.w+cx*size*face,ty=feet+(cy+.085)*size;
  let x=tx,y=ty;
  if(age<.76){
   const u=age/.76;
   x=sx+(tx-sx)*gentle(u);
   y=sy+(ty-sy)*u-Math.sin(Math.PI*u)*size*.93;
  }else if(age>=.95){
   const u=Math.min(1,(age-.95)/1.15);
   const landingX=(tx+sx)/2-dir*size*.08,landingY=(feet+sy)/2;
   x=tx+(landingX-tx)*u+dir*Math.sin(u*Math.PI*2)*size*.045;
   y=ty+(landingY-ty)*u-Math.sin(Math.PI*u)*size*.81;
  }
  const width=size*.115,stretch=.75+.25*Math.cos(age*11)**2;
  const height=width*im.height/im.width*stretch;
  c.save();c.translate(x,y);c.rotate(age*4.8*dir);
  c.globalAlpha*=1-gentle((age-2.04)/.18);
  c.drawImage(im,-width/2,-height/2,width,height);c.restore();
 }
 pet(p,pos,kind,phase,night,held=false,sphagnum=0,swimming=false,footfall=null,shakeAge=null,glance=null,gesture=null){const c=this.ctx,s=this.state(),level=Forest.level(p),growth=paintGrowth(p),size=48*growth,x=pos.x*this.w,y=pos.y*this.h;
  const tiredWalk=!held&&!swimming&&!footfall&&!gesture?.iceGlide&&s.mode==='game'&&p.active&&
   ['walk','slow','hurry'].includes(kind)&&!!globalThis.ForestVitals?.photoStatus(p).cause;
  if(tiredWalk)kind='slow';
  const moving=['walk','slow','hurry','run','duck','step','avoid'].includes(kind),reduced=s.settings.reducedMotion,beat=phase*(kind==='run'?16:kind==='hurry'?12:kind==='slow'?6:9),stride=moving&&!reduced?Math.sin(beat):0;
  const ride=!held&&this.lilyRidePose(p);
  const brookPose=p.skill?.brook&&p.skill.phase!=='go'&&!reduced&&!held?
   clearingPose(p.skill.phase,s.worldTick+Math.min(1,Math.max(0,this.phase-(this.tickAt??this.phase)))-p.skill.at,Math.sign(p.skill.cx-p.x),Forest.World.creekClue(s)?.sweeps??0,size,this.w/390):null;
  if(!held&&!swimming&&!ride&&!glance?.air){
   const footX=brookPose?x+brookPose.dx*brookPose.side*size/1254:x;
   if(gesture?.thatchSit!=null)ForestSurfaces.wash(c,footX,y,12*growth,2.6*growth,'61,42,30',.37,0);
   else globalThis.ForestSeasonalLight?.foot(c,Forest.Environment.solar(s),footX,y,size);
   ForestSurfaces.wash(c,footX,y,9*growth,2*growth,'68,61,42',.20,1);
  }
  const mend=this.mending?.actors.get(p.id),recipient=this.mending?.targets.get(p.id);
  if(mend)mend.body=this.assets.mendingBody;
  const dicoYoyo=gesture?.yoyo!=null?ForestMendingArt.yoyoPose(gesture.yoyo,this.canvas.width/this.vw*this.camera.scale,this.assets.mendingBody):null;
  const beads=!held&&!swimming&&!ride&&p.wetFilm>.05&&p.species!=='neolbi'&&globalThis.ForestFriendNature;
  const wing=this.pathWing?.flight.id===p.id&&this.pathWing.look?this.pathWing:null;
  const worldMatrix=(footfall||beads||wing)&&c.getTransform();
  c.save();c.translate(x,y);
  const greeting=this.viewGreeting?.id===p.id&&!held&&!swimming&&!ride&&!mend&&!recipient&&!dicoYoyo&&
   !reduced&&!p.skill&&!p.skillHold&&!['sleep','nightrest'].includes(kind)?this.viewGreeting:null;
  if(greeting){
   const {amount,stroke,lean}=greeting;
   if(stroke===null)c.translate(0,-size*.065*amount);
   else{
    c.rotate(.17*lean*amount);
    c.scale(1+.055*amount,1-.085*amount);
   }
  }
  const playerGreeting=glance?.kind==='player',replyNod=glance?.kind==='reply-nod';
  if(gesture?.sprayHit){
   const {amount,side}=gesture.sprayHit;
   c.rotate(.225*side*amount);c.scale(1+.045*amount,1-.115*amount);
  }
  if(playerGreeting)c.translate(0,-size*.038*glance.amount);
  else if(glance?.kind==='flower-guest'){
   c.rotate(glance.side*glance.amount*(.16-.26*glance.lift));
   c.scale(1,1+.085*glance.lift);
  }else if(glance?.kind==='lake-sky'){
   c.rotate(glance.side*glance.amount*(.29-.2*glance.lift));
   c.scale(1,1+.105*glance.amount*glance.lift);
  }else if(glance?.kind==='puddle-guest'){
   c.rotate(.13*glance.side*glance.amount);
   c.scale(1,1+.085*glance.amount);
  }else if(glance?.kind==='ant-carrier'){
   c.rotate(.15*glance.side*glance.amount);c.translate(0,size*.027*glance.amount);
  }else if(glance?.amount&&!['medaka','butterfly','cricket','carp','ant-carrier'].includes(glance.kind)&&!replyNod){
   const {side,amount}=glance;
   c.rotate(.32*side*amount);
   c.scale(1+.035*amount,1-(side?.10:.17)*amount);
  }
  if(shakeAge!==null&&shakeAge>=.16&&shakeAge<.86){
   const t=(shakeAge-.16)/.70;
   c.rotate(rainGesture(p).shake*Math.sin(t*Math.PI)*Math.sin(t*Math.PI*5));
  }
  if(footfall){
   const {side,press,lean}=footfall;
   c.translate(size*side*(lean*.085),size*(press*.030));
   c.rotate(side*(lean*.063));
   c.scale(1+.026*press,1-.058*press);
  }
  if(mend&&!s.settings.reducedMotion)c.rotate(ForestMendingArt.tilt(mend.age)*mend.direction);
  if(gesture?.shadeDrop)c.rotate(.30*gesture.shadeDrop.tilt);
  if(dicoYoyo){
   if(gesture.yoyoPeer){
    const look=softBeat(gesture.yoyo,2.84,3.12,.12);
    dicoYoyo.lookX+=look*gesture.yoyoPeer*1.6;
   }
   c.rotate(dicoYoyo.lean);
  }
  const skate=gesture?.iceGlide;
  if(skate)c.rotate(skate.side*(.055*skate.glide+.20*skate.push-.24*skate.brake));
  if(ride){
   const face=ride.direction||this.facing?.[p.id]||1;
   c.translate(0,-size*ride.hop);c.rotate(ride.tilt*face);
   if(ride.paddle){c.save();c.strokeStyle='rgba(235,248,244,.78)';c.lineWidth=.7;c.beginPath();
    c.ellipse(face*size*.35,0,2+ride.paddle*5,1+ride.paddle*2,0,0,Math.PI*2);c.stroke();c.restore();}
   if(ride.dew){c.save();c.fillStyle='rgba(172,217,224,.95)';c.beginPath();
    c.arc(face*size*(.18+ride.drop*.12),-size*(.72-ride.drop*.5),1.7,0,Math.PI*2);c.fill();c.restore();}
  }
  const current=!held&&!swimming&&p.motion?.tick===s.worldTick?p.motion:null;
  const bundle=current?.bundle,meal=current?.meadowMeal;
  const bundleAge=bundle?this.bundleAge(s,bundle):0;
  const mealPoint=Number.isFinite(meal?.x)?meal:bundle?.phase!=='carry'?bundle:null;
  const mealLook=Number.isFinite(mealPoint?.x)?Math.sign(mealPoint.x-pos.x):0;
  const invite=this.walkInvite;
  const beckon=!held&&!this.inspector&&!reduced&&invite?.id===p.id&&
   p.motion?.hangout&&p.hangout?.visit?.start===invite.start?this.phase-invite.at:-1;
  // Turn once and wave the leaf twice. The walk path and the foot cycle continue.
  const turnBack=beckon>=.22&&beckon<1.27;
  if(beckon>=0&&beckon<1.6)c.rotate(.075*Math.sin(beckon*Math.PI*2.5)*Math.sin(beckon*Math.PI/1.6));
  const facing=turnBack?-(this.facing?.[p.id]||1):mealLook||(!moving&&!p.motion?.distance&&glance?.kind!=='medaka'&&glance?.kind!=='cricket'&&glance?.side)||this.facing?.[p.id];
  if(p.motion?.rainSip==='drink'&&kind==='drink')c.rotate(.085*(facing||1));
  if(kind==='moss'&&!s.settings.reducedMotion)c.rotate(Math.sin(this.phase*1.4)*.025);if(kind==='sniff'&&!s.settings.reducedMotion){const u=((phase%1.1)+1.1)%1.1,nod=u<.45?Math.abs(Math.sin(u/.15*Math.PI))*.09:0;c.rotate(((p.species==='neolbi'||p.species==='superbum'?.07:.14)+nod)*(this.facing?.[p.id]||1));}
  // Young Dico and Madi have left-facing source art.
  const direction=ride?.direction||facing||1;
  const mirror=p.species==='dico'?(p.visualStage<2&&moving&&!held&&!swimming&&facing===1?-1:1):
   p.species==='madi'?-direction:
   ride?.direction||(p.species==='neolbi'&&(p.canopy||(p.canopyProgress||0)>0||p.canopyClosing)?1:direction);
  c.scale(mirror,1);
  const meadowBite=meal&&!meal.resting&&current.nutrition>0;
  const eating=meadowBite||bundle?.phase==='eat'&&current.nutrition>0;
  const chew=meadowBite?Math.PI*Math.min(1,this.bundleAge(s,meal)):bundleAge*Math.PI/1.28;
  const bite=eating?(reduced?.55:Math.sin(chew)**2):0;
  if(eating){c.translate(0,size*.035*bite);c.rotate(.10*bite*direction*mirror);}
  const drink=kind==='drink'||kind==='splash'&&p.motion?.water>0&&Math.sin(phase*3)>.35,rest=kind==='rest'||kind==='moss',groom=kind==='groom',land=kind==='land';
  const heldAge=held?Math.max(0,this.inspector?phase%3:phase-(this.carry?.phaseStart??phase)):0,wriggleAge=heldAge-.2,wiggle=held&&!reduced&&wriggleAge>=0&&wriggleAge<.8?Math.sin(wriggleAge*Math.PI*5)*Math.sin(wriggleAge*Math.PI/.8):0;
  const context=held||swimming?null:Forest.Space.context(s,pos);if(moving&&!reduced){if(context==='duck'||kind==='duck'){c.translate(0,1.5*growth);c.rotate(-.10);}if(context==='step'||kind==='step')c.translate(0,-Math.abs(stride)*2*growth);if(context==='avoid'||kind==='avoid')c.rotate(stride*.045);}
  const visual=this.visual||(this.visual={}),v=visual[p.id]||(visual[p.id]={rest:rest?1:0,phase:phase});
  const elapsed=Math.min(.1,Math.max(0,phase-v.phase));v.phase=phase;v.rest+=Math.sign((rest?1:0)-v.rest)*Math.min(Math.abs((rest?1:0)-v.rest),elapsed/0.8);if(reduced)v.rest=rest?1:0;
  // 0.6.38: a 슈퍼범 entering, resting in or leaving a shelter folds its nest leaf (render only; the shelter outline is this pose)
  const huddleTo=p.species==='superbum'&&p.shelter?.facilityId&&['entering','restingInside','exiting'].includes(p.shelter.phase)?1:0;v.huddle??=huddleTo;v.huddle+=Math.sign(huddleTo-v.huddle)*Math.min(Math.abs(huddleTo-v.huddle),elapsed/0.6);if(reduced)v.huddle=huddleTo;
  const targetCanopy=p.species==='neolbi'&&!held?(p.canopyProgress??(p.canopy?1:0)):0;v.canopy??=0;v.canopy+=Math.sign(targetCanopy-v.canopy)*Math.min(Math.abs(targetCanopy-v.canopy),elapsed/.6);if(reduced)v.canopy=targetCanopy;
  // 0.8.7 (user: "앉아 있는 모션 좀 성의가 없는데, 엘리시처럼 다리가 짧아졌다가 일어날 때 원래 길이로"): sitting down at a walk's
  // end, the legs shorten over 0.6 s and grow back when it stands up: the part above the legs moves down, the leg band is
  // kept on the ground while the body settles over them, like 엘리시 (rig option sit). Render only.
  const shelfSit=gesture?.thatchSit??gesture?.shelfSit;
  const sitTo=shelfSit??(ride?(ride.sit?1:0):gesture?.stairSeat||kind==='rest'&&
   (p.stroll?.arrivedAt!=null||p.motion?.quietSeat||gesture?.creviceSeat)?1:0);
  v.sit??=sitTo;v.sit+=Math.sign(sitTo-v.sit)*Math.min(Math.abs(sitTo-v.sit),elapsed/.6);
  if(reduced||shelfSit!=null)v.sit=sitTo;
  v.sitK=shelfSit??gentle(v.sit);   // 엘리시 uses it as its own rest amount (its sit used to snap in at once)
  const seed=friendPoseSeed(p.id);
  const bob=v.rest*1.4*growth+(reduced?0:Math.sin(phase*(rest?1.6:1.5)+seed)*(rest?.4:.14));
  c.translate(0,bob);if(!reduced)c.rotate(held?wiggle*.08:drink?.1+Math.sin(phase*5)*.06:0);
  c.scale(1,land?.97:1);const shade=Forest.Objects.patchesOf(s,'shade').some(z=>Math.abs(pos.x-z.x)<.09&&Math.abs(pos.y-z.y)<.04);if(!held&&(shade||s.individuals.some(n=>n.id!==p.id&&n.active&&n.species==='neolbi'&&n.canopyProgress>=1&&ForestNeolbi.canFit(n,pos,p)))){if(footfall||p.species==='neolbi'||p.species==='madi'||mend||recipient||dicoYoyo)c.filter='brightness(.86)';else this.dimNext=true;}   /* 1.1.6: under the shade a friend is dimmed by drawing it once into a small buffer and darkening that (source-atop, the same ×0.86), not with a filter on every one of its draws; 엘레판 keeps the filter (its canopy is drawn in a later pass from its matrix) */
  // 0.9.3 호수 이벤트 반응 (user: friends react differently): startle (frog plops in), slip (on the winter ice), watch
  // (dragonfly, fireflies). Each species moves its own way; render only, from World.reaction and the ice.
  let RX=null;if(!ride&&!held&&!reduced&&!mend&&!recipient){const W=Forest.World,R=W?.reaction?.(s,p);if(R){const key=R.kind+(s.worldTick-R.age);if(v.rxKey!==key){v.rxKey=key;v.rxT=phase;}const el=phase-v.rxT,dur=R.kind==='startle'?1.6:5;if(el<dur)RX={k:R.kind,u:el/dur};}
   if(!RX&&!skate&&moving&&!glance?.iceWitness){const u=this.iceSlipAge(s,p,pos,phase,seed);if(u!==null)RX={k:'slip',u:u/ICE_SLIP_LENGTH};}}
  if(RX){const u=RX.u,e=Math.sin(Math.PI*Math.min(1,u)),sp=p.species;
   if(RX.k==='watch')c.rotate(-.05*e);
   else if(RX.k==='startle'){if(sp==='ridley'){c.translate(-size*.14*e,-size*.16*e);c.rotate(-.3*e);}
    else if(sp==='bonbon'){c.translate(-size*.05*e,0);c.scale(1+.12*e,1-.22*e);}
    else if(sp==='neolbi'){c.translate(0,size*.05*e);c.scale(1+.05*e,1-.08*e);}
    else if(sp==='bosong')c.translate(0,-size*.14*e);
    else if(sp==='jureong'){const w=Math.sin(u*Math.PI*5)*(1-u);c.scale(1-.1*w,1+.2*w);}
    else if(sp!=='madi')c.translate(0,-size*.1*e);}
   else{if(sp==='ridley'){c.translate(size*.06*e,0);c.rotate(Math.sin(u*Math.PI*3)*.35*(1-u*.4));}
    else if(sp==='bonbon'){const j=Math.sin(u*Math.PI*8);c.translate(j*size*.03,0);c.rotate(.05*j);}
    else if(sp==='neolbi')c.rotate(.05*e);
    else if(sp==='bosong'){c.translate(size*.1*e,0);c.rotate(-.12*e);}
    else if(sp==='jureong'){c.translate(size*.1*e,0);c.scale(1+.08*e,1-.18*e);}
    else if(sp!=='madi')c.rotate(Math.sin(u*Math.PI*2)*.16);}}
  let careBreeze=0,stoneBask=kind==='bask'&&!!p.warmVisit&&!!ForestWarmStone.at(s,p);
  if(p.madiCare&&!held&&!swimming&&!ride&&!mend&&!recipient){
   const age=s.worldTick-p.madiCare.repeatUntil+ForestSkills.SK.climate.repeat+
    Math.min(1,Math.max(0,this.phase-(this.tickAt??this.phase)));
   if(p.madiCare.mode==='wind'&&age>=0&&age<.82&&!reduced){
    const actor=s.individuals.find(q=>q.id===p.madiCare.by);
    if(actor)careBreeze=MadiEffects.receiveWind(p.species,age,(p.x<actor.x?-1:1)*mirror);
   }
   // Reuse sun-rock basking only while the recipient is already standing or resting.
   stoneBask||=p.madiCare.mode==='warmth'&&age>=0&&age<2.0&&
    ['idle','photo','rest','bask'].includes(kind)&&!p.objectTask&&!p.stroll?.shelf&&!p.stroll?.perch&&!RX;
  }
  // The body-cover pass sits behind the front foliage for every species.
  const release=this.sporeReleases?.get(p.id);
  const spore=release?(release.age<1.4?2:3):Forest.Recruitment.hasSporeSac(p)?(p.sporeSeconds>=45?1:0):null;
  const paintSpore=spore===null?undefined:(ctx,anchor)=>this.drawSporeSac(ctx,p,spore,release,anchor);
  const followsRig=(!(p.visualStage<2)||p.species==='dico')&&['maria','dico','superbum','neolbi'].includes(p.species);
  const behindHood=p.species==='madi'&&paintSpore;
  const sporeLayer=paintSpore&&!followsRig&&!behindHood?(ctx,drawBody)=>{
   paintSpore(ctx,{part:'base'});drawBody();paintSpore(ctx,{part:'bud'});
  }:undefined;
  const bodyCover=sphagnum>0||behindHood?(ctx,reveal)=>{
   if(sphagnum>0)this.drawPerchSphagnum(ctx,p,sphagnum);
   if(behindHood)paintSpore(ctx,{hoodReveal:reveal});
  }:undefined;
  // Common intact-body renderer for every current and future character.
  c.save();c.scale(size/1254,size/1254);c.translate(-627,-1065.9);
  const artSet=globalThis.ForestCoatArt?.forPet(this.assets,p,true)??this.assets;
  const expression=this.inspector?.expression!=='auto'&&this.inspector?.expression|| (RX?.k==='watch'?'happy':RX?'surprised':glance?'focused':kind==='photo'?'happy':kind==='bask'?'sleepy':rest?'sleepy':held?'surprised':p.B<35||p.energy<40||p.burden>=40?'sad':groom||drink||kind==='sniff'?'focused':this.selected===p.id?'happy':'neutral');const onLeaf=Forest.Creatures?.onLeaf?.(s,p.id);const rigOpt={distant:this.farLive&&this.camera.z<.54&&!this.inspector&&!this.recording&&!this.editing&&!held,kind:ride?.reach?'drink':p.species==='superbum'&&kind==='idle'&&p.harvestTick>0?'collect':kind==='sniff'?'drink':RX&&RX.k!=='watch'&&['bosong','neolbi'].includes(p.species)?RX.k:kind,water:p.species==='superbum'?(p.V||0)/Forest.Social.NEST:0,phase:(typeof ForestNeolbi!=='undefined'&&p.species==='neolbi'?ForestNeolbi.Motion.active(s,p):null)?s.worldTick-(typeof ForestNeolbi!=='undefined'&&p.species==='neolbi'?ForestNeolbi.Motion.active(s,p):null).start+(phase%1):phase,reduced,wiggle,seed,restBlend:v.rest,huddle:v.huddle||0,vigor:held||RX||rest||swimming?null:p.energy>=80?'high':p.energy<15?'faint':p.energy<40?'low':null,photo:['bask','photo'].includes(kind)&&this.photoOnRock?.[p.id],expression:swimming?(kind==='sniff'?'focused':'neutral'):expression,species:p.species,young:p.visualStage<2,leafState:Forest.Leaf.appearance(p),itch:!mend&&!recipient&&(onLeaf?.mite?.density||0)>=5,personality:p.personality,clip:(typeof ForestNeolbi!=='undefined'&&p.species==='neolbi'?ForestNeolbi.Motion.active(s,p):null)?.id,snow:Math.min(1,(p.snowWater||0)/(12*Forest.Environment.area(p))),wetFilm:p.wetFilm||0,damage:p.damage||0,burden:p.burden||0,canopy:v.canopy,wind:s.weather.wind,rain:s.weather.kind==='rain',deferFront:p.species==='neolbi'&&!held&&!recipient&&v.canopy>.001,onHood:(m,bud)=>{if(!m||![m.a,m.b,m.c,m.d,m.e,m.f].every(Number.isFinite))return false;(this.hoodPasses??=[]).push({id:p.id,bud,coatCanopy:artSet.coatCanopy,x:pos.x,y:pos.y,matrix:[m.a,m.b,m.c,m.d,m.e,m.f],leafState:Forest.Leaf.appearance(p),open:v.canopy,snow:Math.min(1,(p.snowWater||0)/(12*Forest.Environment.area(p))),wet:p.wetFilm||0,time:phase,reduced,filter:c.filter,alpha:c.globalAlpha,rain:s.weather.kind==='rain'});return true;}};{
   if(rigOpt.young&&globalThis.ForestYoung?.has(artSet,p.species)){
    rigOpt.stage=p.visualStage;
    rigOpt.swimming=swimming;
    if(p.species==='bonbon'&&this.frameMisters?.includes(p))
     rigOpt.mist=(this.phase+p.id.length*1.37)%5;
    if(p.species==='superbum'&&kind==='share'){
     const friend=s.individuals.find(q=>q.id===current?.recipient&&q.active);
     if(friend)rigOpt.side=(friend.x<pos.x?-1:1)*mirror;
    }
   }
   // Apply before the drawing and picking paths split. Anchor the feet
   // and let the leaf settle slightly after the body, without moving a seat.
   const quiet=(kind==='idle'||kind==='rest'||kind==='sleep')&&!reduced&&!held&&!swimming&&
    !ride&&!mend&&!recipient&&!RX&&!glance&&(!gesture||gesture.thatchSit!=null)&&!footfall&&!eating&&!stoneBask&&
    !v.canopy&&!p.motion?.distance&&shakeAge==null&&s.mode==='game'&&
    (p.shelter?.phase==='restingInside'||p.stroll?.arrivedAt!=null);
   const porch=quiet&&globalThis.ForestSeasonalLight?.shelterPose?.(this,p,seed);
   if(porch){
    const ease=1-Math.exp(-elapsed*6),lag=1-Math.exp(-elapsed*4);
    v.lean??=porch.angle;v.dip??=porch.dip;v.tip??=porch.leaf;
    v.lean+=(porch.angle-v.lean)*ease;v.dip+=(porch.dip-v.dip)*ease;
    v.tip+=(porch.leaf-v.tip)*lag;
    c.translate(627,1065.9);c.transform(1,0,-mirror*v.lean,1-v.dip,0,0);c.translate(-627,-1065.9);
    rigOpt.leafTilt=mirror*v.tip;
    if(porch.closed)rigOpt.expression='sleepy';
   }else if(v.lean!=null){
    v.lean=v.dip=v.tip=undefined;
   }
   if(rigOpt.vigor||tiredWalk)rigOpt.fatigueScale=Math.min(2.8,Math.max(1,44/(size*(this.camera?.scale||1))));
   if(tiredWalk){
    rigOpt.tiredWalk=true;
    rigOpt.vigor=p.energy<15?'faint':'low';
    if(!this.inspector?.expression||this.inspector.expression==='auto')rigOpt.expression='sad';
   }
   if(p.species==='duri'&&bundle&&!eating){
    rigOpt.bundle={phase:bundle.phase==='wrap'?'gather':bundle.phase,progress:Math.min(1,bundleAge/Forest.Bundle.ACTION_SECONDS)};
   }
   if(eating){rigOpt.expression='focused';rigOpt.itch=false;}
   if(greeting||playerGreeting||glance?.kind==='flower-guest'&&glance.lift>.96)rigOpt.expression='happy';
   if(gesture?.mended){rigOpt.expression='focused';rigOpt.itch=false;}
   if(dicoYoyo||gesture?.sharedLook)rigOpt.itch=false;
   if(gesture?.sharedLook?.react>.48)rigOpt.expression='surprised';
   if(gesture?.shadeDrop?.blink){rigOpt.expression='sleepy';rigOpt.itch=false;}
   if(kind==='litter'&&p.objectContact?.cue==='pickup'){
    const frac=this.inspector?.momentFrame?this.inspector.fraction:Math.min(1,Math.max(0,this.phase-(this.tickAt??this.phase)));
    const age=s.worldTick-p.objectContact.tick+frac;
    rigOpt.phase=age;
    rigOpt.litterAge=age;
   }
   if(p.species==='madi'){
    const skill=p.skill?.k==='climate'&&p.skill.phase==='do'?p.skill:null;
    const friend=this.inspector?.momentFrame?.friendship?.[p.id]??ForestFriendship.pose(s,p);
    const frac=this.inspector?.momentFrame?this.inspector.fraction:Math.min(1,Math.max(0,this.phase-(this.tickAt??this.phase)));
    const motion=MadiMotion.resolve(kind,{
     swim:swimming,ride:ride&&(ride.hop>0?'hop':ride.paddle>0?'paddle':'sit'),
     shelfFront:!!(p.stroll?.shelf&&p.stroll.arrivedAt!=null&&rest),
     shelterPhase:p.shelter?.phase,perch:sphagnum>0,
     feeding:eating||p.objectTask?.kind==='nutrition'&&kind==='groom',
     carryingLeaf:!!p.carriedLeaf,friendship:friend?.type,
     reaction:RX?.k||(p.braceHere?'fold':kind==='idle'&&s.weather.kind==='rain'?'rainLook':null),skill:skill?.mode
    });
    if(v.madiMotion!==motion){
     v.madiStopped=motion==='idle'&&['walk','slow','hurry','run','duck','step','avoid','follow','carry'].includes(v.madiMotion);
     v.madiMotion=motion;v.madiSince=this.phase;
    }
    const age=Math.max(0,this.phase-v.madiSince);
    rigOpt.madiClip=v.madiStopped&&age<.6?'stop':motion;
    if(!reduced&&motion==='idle'&&!this.inspector&&age>1.2&&(age+seed*3)%17<1.9){
     rigOpt.madiClip='peek';rigOpt.madiAge=(age+seed*3)%17;
    }else rigOpt.madiAge=skill?MadiRig.castPhase(Math.max(0,s.worldTick-skill.at+frac)):
      RX?RX.u*(MadiMotion.catalog[rigOpt.madiClip]?.[0]??1):rigOpt.litterAge??age;
   }
   if(skate){
    rigOpt.kind=skate.push>.01?'walk':'idle';
    if(skate.push>.01)rigOpt.phase=skate.side*mirror*Math.asin(skate.push)/8;
    rigOpt.expression='focused';rigOpt.vigor=null;rigOpt.itch=false;
    if(p.species==='madi'){rigOpt.madiClip=rigOpt.kind;rigOpt.madiAge=skate.push*.23;}
   }
   if(footfall){
    rigOpt.kind='idle';rigOpt.phase=0;rigOpt.clip=null;
    rigOpt.expression='happy';rigOpt.vigor=null;rigOpt.itch=false;
    const {x:cx,y:cy}=footfall.contact,y=cy-size*.15*footfall.lift,m=worldMatrix;
    const target={x:m.a*cx+m.c*y+m.e,y:m.b*cx+m.d*y+m.f};
    const side=footfall.side*Math.sign(mirror);
    rigOpt.tap=(ctx,leg,lx,ly,joint)=>positionRainFoot(ctx,leg,side,lx,ly,joint,target,footfall.reach);
    if(p.species==='madi'){rigOpt.madiClip='idle';rigOpt.madiAge=0;rigOpt.tapReveal=.88*gentle(footfall.reach/.66);}
   }
   if(footfall)rigOpt.leafTilt=.10*(footfall.lift-footfall.press)*footfall.side*mirror;
   if(replyNod)rigOpt.leafTilt=(.045*glance.amount+.17*glance.nod)*(glance.side||1)*mirror;
   else if(glance?.amount)rigOpt.leafTilt=(glance.kind==='medaka'?.19:.13)*(glance.side||1)*mirror*glance.amount;
   if(gesture?.sharedLook?.leaf)rigOpt.leafTilt=(rigOpt.leafTilt||0)+gesture.sharedLook.leaf*mirror;
   if(gesture?.shadeDrop)rigOpt.leafTilt=(rigOpt.leafTilt||0)+gesture.shadeDrop.tilt;
   if(gesture?.snowStep)rigOpt.leafTilt=(rigOpt.leafTilt||0)+.067*gesture.snowStep.amount*gesture.snowStep.side*mirror;
   if(skate)rigOpt.leafTilt=(rigOpt.leafTilt||0)+.14*(skate.brake-skate.push)*skate.side*mirror;
   if(gesture?.mended){
    const {amount,frondSide}=gesture.mended;
    rigOpt.leafTilt=.19*amount*frondSide*mirror;
   }
   const petalAge=gesture?.petal;
   const shake=petalAge>=1.24&&petalAge<1.66?Math.sin((petalAge-1.24)*Math.PI/.42)*Math.sin((petalAge-1.24)*31)*.16:0;
   if(shake)rigOpt.leafTilt=(rigOpt.leafTilt||0)+shake;
   if(careBreeze)rigOpt.leafTilt=(rigOpt.leafTilt||0)+careBreeze;
   if(beckon>=0&&beckon<1.6){
    rigOpt.leafTilt=.24*Math.sin(beckon*Math.PI*2.5)*Math.sin(beckon*Math.PI/1.6)*mirror;
    rigOpt.expression='happy';
   }
   if(gesture?.sprayHit){
    const {amount,side,blink}=gesture.sprayHit;
    rigOpt.leafTilt=(rigOpt.leafTilt||0)-.19*side*amount*mirror;
    rigOpt.expression=blink?'surprised':'happy';
   }
   if(gesture?.shelfLeaf)rigOpt.leafTilt=(rigOpt.leafTilt||0)+gesture.shelfLeaf*mirror;
   if(!held&&!swimming&&!ride&&!RX&&!mend&&!recipient&&!reduced&&
      (dicoYoyo||glance?.kind==='ant-carrier'||p.species==='bonbon'&&onLeaf?.lady||rigOpt.kind==='collect'))
    globalThis.ForestFriendScenesTwo?.pose(this,s,p,pos,v,rigOpt,glance,gesture,dicoYoyo,mirror,onLeaf?.lady);
   if(brookPose){
    const side=brookPose.side*mirror;
    rigOpt.kind='idle';rigOpt.expression=brookPose.expression;
    c.translate(627+side*brookPose.dx,1065.9+brookPose.dy);
    c.rotate(side*brookPose.lean);
    if(brookPose.squash)c.scale(1/Math.sqrt(brookPose.squash),brookPose.squash);
    c.translate(-627,-1065.9);
   }
   if(stoneBask){
    rigOpt.kind='bask';rigOpt.expression='sleepy';rigOpt.photo=false;rigOpt.baskGlow=false;
    if(p.species==='madi')rigOpt.madiClip='bask';
   }
   if(this.dialogueAnchors?.has(p.id)){
    const [x,y]=ForestFriendDialogue.crown(p.species),m=c.getTransform(),d=this.canvas.width/this.vw;
    const px=627+x*1254,py=1065.9+y*1254;
    this.dialogueAnchors.set(p.id,{x:(m.a*px+m.c*py+m.e)/d,y:(m.b*px+m.d*py+m.f)/d-3,
     foot:this.camera.screen(pos),radius:this.petSize(p)*this.camera.scale*.42});
   }
   v.leafGuests=onLeaf?.mite||onLeaf?.mealy||onLeaf?.keeper||onLeaf?.lady?{matrix:c.getTransform(),unit:1254*this.petSize(p)/(48*size),tilt:(rigOpt.leafTilt||0)+v.rest*.04}:null;
   const dim=this.dimNext;this.dimNext=false;
   if(recipient)c.onLeafTear=points=>{recipient.tear??=ForestMendingArt.project(c,recipient.scale,points);};
   const beforeFronds=mend?(ctx,young)=>ForestMendingArt.behind(ctx,mend,young):undefined;
   const litterCalendar=rigOpt.kind==='litter'||rigOpt.madiClip==='litter'?this.cal():null;
   let petalLitter=litterCalendar;
   if(seasonAmount(litterCalendar,'spring')&&globalThis.ForestSeasonArt&&Number.isFinite(litterCalendar.into)){
    const petals=this.springAmt(litterCalendar);
    petalLitter={...litterCalendar,blend:litterCalendar.id==='spring'?petals:1-petals};
   }
   const sit=skate?.crouch??(v.sit>0||sitTo?v.sitK:undefined);
   const lakeVisitor=(ride||night)&&!held&&!swimming&&globalThis.ForestRegionalArt?.lake?.visit(this,s,p,pos,kind,rigOpt,ride);
   if(!held&&!ride&&!mend&&!recipient&&!reduced&&!RX&&!lakeVisitor&&!gesture&&!glance&&(!footfall||swimming))
    globalThis.ForestFriendScenesThree?.react(this,s,p,pos,rigOpt,mirror,growth,stoneBask,swimming);
   const rim=!dim&&!held&&!swimming&&!ride&&!footfall&&!mend&&!recipient&&!dicoYoyo&&!rigOpt.deferFront&&
    !sporeLayer&&!paintSpore&&(!c.filter||c.filter==='none')&&typeof document!=='undefined'&&document.createElement&&
    globalThis.ForestSeasonalLight?.backlight(this,pos);
   const go=cx=>ForestRig.draw(cx,artSet,{...rigOpt,sit,litterCalendar:petalLitter,
    bodyCover,sporeLayer,sporeSprout:followsRig?paintSpore:undefined,beforeFronds,dicoYoyo,passPetal:gesture?.passPetal});
   if(!held&&this.drawingPicks){
    const shape={...rigOpt,sit,litterCalendar:petalLitter,onHood:rigOpt.deferFront?()=>true:undefined,
     windLeaf:undefined,tap:undefined,baskGlow:false,dicoYoyo,ladyGuest:undefined,rainGesture:undefined};
    this.rememberPick(c,'pet',p.id,[-600,-700,2454,2100],ctx=>ForestRig.draw(ctx,artSet,shape));
   }
   try{
    if(dim||rim)this.dimmed(c,go,rim,!!dim);
    else go(c);
   }finally{if(recipient)delete c.onLeafTear;}
   if(ride||lakeVisitor)globalThis.ForestRegionalArt?.lake?.rider(this,c,s,p,ride,lakeVisitor,direction*mirror);
   if(wing)globalThis.ForestFriendNature.perchPoint(wing,c,worldMatrix,rigOpt,sit);
   if(beads)beads.rainBeads(this,s,p,worldMatrix,v,rigOpt,sit,moving,size);
   if(petalAge!=null){
    c.save();c.translate(627,1065.9);this.crownPetal(c,p,1254,petalAge,shake);c.restore();
   }
  }c.restore();
  if(RX&&RX.k!=='watch'&&p.species==='superbum'&&(p.V||0)>2){c.save();c.fillStyle='#a8ccd1';c.globalAlpha=.8*(1-RX.u);for(let j=0;j<4;j++){const a=j*1.3+.4,r=size*(.25+RX.u*.35);c.beginPath();c.ellipse(Math.cos(a)*r*.8,-size*.75+RX.u*RX.u*size*.5-Math.sin(a)*r*.3,1.1,1.6,0,0,Math.PI*2);c.fill();}c.restore();}   /* 슈퍼범: the nest water slops over */
  // Keep condition art outside the interaction mask and the editable preview.
  const signs=globalThis.ForestFriendCondition;
  v.mapGuest=null;
  if(!this.forestView&&signs&&!p.skill?.brook&&s.mode==='game'&&p.active&&!this.editing&&!this.inspector&&!held&&!swimming&&!ride&&!mend&&!recipient){
   const info=signs.sample(s,p);
   // The hovering neighbour stays to the same side when the friend turns.
   const fixed=info.roots&&!info.cause;
   if(fixed){c.save();c.scale(-mirror,1);}
   v.mapGuest=signs.draw(c,info,p,size,phase,reduced,this.camera?.scale,night,onLeaf);
   if(fixed)c.restore();
  }
  if(drink){
   const x=size*.04,y=-size*.17;
   c.fillStyle=p.motion?.springSnow?'#f7f5ed':'#a8ccd1';c.beginPath();c.arc(x,y,1.2,0,Math.PI*2);c.fill();
   if(p.motion?.springSnow){c.beginPath();c.arc(x+.95,y-.3,.95,0,Math.PI*2);c.fill();}
  }
  if(eating){
   c.save();c.fillStyle='#a37c48';c.globalAlpha=.68*bite;
   for(let i=0;i<3;i++){
    c.beginPath();c.ellipse(size*(.14+.031*i),size*(-.16+.065*i-.025*bite),1.08-i*.17,.75,0,0,Math.PI*2);c.fill();
   }
   c.restore();
  }
  c.restore();
 }

 madiHelp(p,pos,fraction){
  const s=this.state(),t=p.skill,target=s.individuals.find(q=>q.id===t.target&&q.active);
  const art=MadiRig.artFor(this.assets);
  if(!target)return;
  const reduced=s.settings.reducedMotion,age=s.worldTick-t.at+fraction;
  const phase=MadiRig.castPhase(age),pose=MadiRig.poseAt(t.mode,phase,reduced);
  const x=pos.x*this.w,y=pos.y*this.h,scale=Forest.Shelter.growth(p);
  const targetX=(t.impactX??target.x)*this.w,targetY=(t.impactY??target.y)*this.h;
  const dir=targetX<x?-1:1,ctx=this.ctx;
  if(t.mode==='warmth'&&art?.stone&&!t.applied){
   const options={x,y:y+2*scale,scale,flip:dir<0,
    contact:t.stoneX===undefined?targetX-dir*10*scale:t.stoneX*this.w,
    contactY:t.stoneY===undefined?targetY+1:t.stoneY*this.h-scale};
   MadiRig.drawStone(ctx,art,pose,options);
  }else if(t.mode==='wind')MadiEffects.gust(ctx,this.assets,{x,y,targetX,targetY,scale,time:age,reduced});
 }
 shakeRain(pos,p,age){
  if(age<0||age>=1.40)return;
  const c=this.ctx,x=pos.x*this.w,y=pos.y*this.h,size=this.petSize(p),{crown,width}=rainGesture(p);
  const facing=this.facing?.[p.id]||1;
  const beads=[[-1,.02,.42,-.22],[.24,-.066,.50,.16],[1,.025,.56,.22],[-.35,-.09,.61,-.12]];
  c.save();
  for(const [edge,offset,release,spread] of beads){
   const t=Math.max(0,(age-release)/.73);
   if(t>=1.08)continue;
   const ox=x+size*facing*(crown[0]+edge*width+spread*t),oy=y+size*(crown[1]+offset-.12*t+.65*t*t);
   c.globalAlpha=.87*(1-Math.max(0,(t-.72)/.36));
   c.fillStyle='#83b0af';c.beginPath();c.ellipse(ox,oy,1.12,1.50,-.30,0,Math.PI*2);c.fill();
   c.fillStyle='#edf9f1';c.beginPath();c.arc(ox-.29,oy-.41,.45,0,Math.PI*2);c.fill();
  }
  c.restore();
 }
 shakeSnow(s,pos,p,fraction){
  const age=fraction-SNOW_SHED_AT;
  if(p.snowShedTick!==s.worldTick||age<0||fraction>=1)return;
  const c=this.ctx,x=pos.x*this.w,y=pos.y*this.h,size=this.petSize(p),{crown,width}=rainGesture(p);
  const face=this.facing?.[p.id]||1;
  const facing=p.species==='madi'?-face:p.species==='dico'?1:face;
  const still=s.settings.reducedMotion,alpha=c.globalAlpha;
  c.save();
  for(const [edge,delay,fall,radius] of SNOW_CLUMPS){
   const time=still?fall+.05:age-delay;
   if(time<0)continue;
   const u=Math.min(1,time/fall),r=size*radius;
   const origin=x+size*facing*(crown[0]+edge*width);
   const drift=size*facing*edge*.32;
   const xx=origin+drift*u,yy=y+size*(crown[1]*(1-u*u)+.025*u*u);
   if(time<fall){
    c.globalAlpha=alpha*Math.min(1,.44+u*4);
    c.fillStyle='#c2d0d1';c.beginPath();
    c.moveTo(xx-r,yy+r*.20);
    c.quadraticCurveTo(xx-r*1.09,yy-r*.45,xx-r*.38,yy-r*.64);
    c.quadraticCurveTo(xx+r*.03,yy-r,xx+r*.44,yy-r*.35);
    c.quadraticCurveTo(xx+r*1.13,yy-r*.27,xx+r*.94,yy+r*.32);
    c.quadraticCurveTo(xx+r*.35,yy+r*.83,xx-r*.18,yy+r*.62);
    c.closePath();c.fill();
    c.fillStyle='#f1f6f3';c.beginPath();c.ellipse(xx,yy-r*.09,r*.77,r*.50,-.16,0,Math.PI*2);c.fill();
    continue;
   }
   const burst=(time-fall)/.15;
   if(burst>=1)continue;
   c.globalAlpha=alpha*.69*(1-burst);
   for(let i=-1;i<=1;i++){
    const px=xx+i*r*(.7+2*burst),py=yy-Math.abs(i)*r*(.5+burst);
    c.fillStyle='#a5bac0';c.beginPath();c.ellipse(px,py,r*.56,r*.33,0,0,Math.PI*2);c.fill();
    c.fillStyle='#f7faf8';c.beginPath();c.ellipse(px,py-r*.20,r*.46,r*.27,0,0,Math.PI*2);c.fill();
   }
  }
  c.restore();
 }
 rainSplash(pos,size,age,reduced,beats,pool,bank,passing=false,spring,style=DEFAULT_WATER_GESTURE,layer){
  if(!beats.length||age<0||spring?.frozen||reduced&&layer==='spray')return;
  if(!reduced&&!beats.some(([beat])=>age>=beat&&age-beat<(layer==='spray'?.64:1.28)))return;
  const c=this.ctx,w=this.w,h=this.h;
  const shape=pool&&ForestSurfaces.rainPoolPaint(pool,w,rainPoolDrying(this.state()));
  if(shape&&!(shape.water>0)||spring&&!(spring.level>0))return;
  const clip=()=>{
   if(spring){
    const transform=c.getTransform();
    c.translate(spring.cx,spring.cy);c.scale(spring.flip?-spring.g:spring.g,spring.g);
    ForestSurfaces.basinClip(c,0,0,1);
    if(spring.level<1)ForestSurfaces.basinClip(c,0,0,spring.level);
    c.setTransform(transform);
   }else if(shape){
    c.save();c.translate(pool.point.x*w,pool.point.y*h);c.scale(shape.wide,shape.high);
    ForestSurfaces.outline(c,0,0,1,1,pool.point.x*7+pool.point.y*3);c.restore();c.clip();
   }
  };
  const shore=layer==='spray'?null:spring?ForestSurfaces.springShore(spring):
   shape?ForestSurfaces.waveShore(pool.point.x*w,pool.point.y*h,shape.wide,shape.high,pool.point.x*7+pool.point.y*3):null;
  const contact=side=>rainContact(pos,size,side,pool,bank,w,h,passing,spring);
  const volume=passing?.46:(.44+.59*style.drop)*(spring?1:.86);
  const spread=style.ring*(passing?.55:spring?1.02:.83);
  const paint=front=>{
   for(const [beat,side] of beats){
    const t=age-beat;
    if(t<0||t>=1.28||front&&t>.64)continue;
    const at=contact(side),seed=beat*19+side*7+(spring?.cycle??0)*11;
    // The spray can clear the edge. Keep the large drops over water when
    // the dip is at the near bank or the spring is low.
    const space=spring?spring.g*(.55+.45*Math.sqrt(spring.level))*26+side*(spring.cx+(spring.flip?-5:5)*spring.g-at.x):
     shape?shape.wide+side*(pool.point.x*w-at.x):20;
    const reach=Math.min(volume*1.13,Math.max(.12,space/25));
    ForestSurfaces.splashBeat(c,at,side,t,volume,spread,reach,seed,passing,front,shore);
   }
  };
  c.save();
  if(shape)c.globalAlpha*=shape.water;
  if(layer!=='spray'){
   c.save();clip();
   if(reduced){
    const {x,y}=contact(beats[0][1]);
    ForestSurfaces.waveStroke(c,x,y,6.4,1.95,.54,.64,.04);
   }else paint(false);
   c.restore();
  }
  if(!reduced&&layer!=='surface'){
   if(!passing){
    for(const [beat,side] of beats){
     const t=age-beat;
     if(t<0||t>.33)continue;
     const {x,y}=contact(side);
     c.save();clip();
     const dip=Math.min(1,t/.04)*(1-t/.33)**2,span=Math.min(6,size*.12);
     // Tint the bottom of the planted foot, leaving its joint and silhouette intact.
     ForestSurfaces.wash(c,x,y,span,3.2,'97,174,182',.86*dip,beat);
     ForestSurfaces.waveStroke(c,x,y-.73,span,1.18,.54,.76*dip,.14*side);
     c.restore();
    }
   }
   paint(true);
  }
  c.restore();
 }
 mossFront(p,z,x,y,bottom=y+9){
  const c=this.ctx,width=this.petSize(p);
  const prior=this.pickClip;
  c.save();
  this.clipForPick(c,ctx=>{
   ctx.moveTo(x-width*.55,bottom);ctx.lineTo(x-width*.55,y-2);
   for(let i=0;i<8;i++){
    const xx=x-width*.55+i*width*.14;
    ctx.quadraticCurveTo(xx+width*.04,y-8-(i%3)*1.2,xx+width*.14,y-4);
   }
   ctx.lineTo(x+width*.57,bottom);ctx.closePath();
  });
  this.terrain(z,true);
  this.pickClip=prior;c.restore();
 }
 interaction(p,pos,kind,t,afterRain=false){const c=this.ctx,z=this.state().patches.find(z=>z.id===p.target),x=pos.x*this.w,y=pos.y*this.h;
 if(Forest.Objects.kindOf(z?.id)==='moss'&&['moss','rest'].includes(kind)){
  this.mossFront(p,z,x,y);
 }
 if(!afterRain&&!p.motion?.springSnow&&(kind==='splash'||kind==='drink')){c.save();c.strokeStyle='#e6eee1';c.globalAlpha=.6;c.lineWidth=.5;for(let i=0;i<2;i++){const q=(t+i*.5)%1;c.beginPath();c.ellipse(x,y,2+q*9,.5+q*2,0,0,Math.PI*2);c.stroke();}c.restore();}
 }

 prepareShelter(){if(this.shelterPaper)return;const im=this.assets.garden;this.shelterPaper=document.createElement('canvas');const can=this.shelterPaper;can.width=im.width;can.height=im.height;const c=can.getContext('2d');c.drawImage(im,0,0);const patch=document.createElement('canvas');patch.width=530;patch.height=370;const q=patch.getContext('2d');q.drawImage(im,500,540,520,370,0,0,530,370);q.globalCompositeOperation='destination-in';const v=q.createLinearGradient(0,0,0,370);v.addColorStop(0,'transparent');v.addColorStop(.10,'black');v.addColorStop(.90,'black');v.addColorStop(1,'transparent');q.fillStyle=v;q.fillRect(0,0,530,370);q.globalCompositeOperation='destination-in';const h=q.createLinearGradient(0,0,530,0);h.addColorStop(0,'black');h.addColorStop(.86,'black');h.addColorStop(1,'transparent');q.fillStyle=h;q.fillRect(0,0,530,370);c.drawImage(patch,0,180);}
 drawStoneSeason(c,atlas,tileW,tileH,x,y,w,h,pick,season=this.cal()){
  if(!atlas||!season)return false;
  const ids=['spring','summer','autumn','winter'];
  if(pick){
   const i=ids.indexOf(season.blend<.5?season.prev:season.id);
   this.rememberSprite(c,pick.kind,pick.id,atlas,[x,y,w,h],[i%2*tileW,Math.floor(i/2)*tileH,tileW,tileH]);
  }
  const draw=id=>{
   const i=ids.indexOf(id);
   c.drawImage(atlas,i%2*tileW,Math.floor(i/2)*tileH,tileW,tileH,x,y,w,h);
  };
  if(season.blend<1){
   draw(season.prev);
   c.save();c.globalAlpha*=season.blend;draw(season.id);c.restore();
  }else draw(season.id);
  return true;
 }
 drawRockShelter(t,pick,site){
  const atlas=this.assets.rockShelterSeasons,sx=(220+t.extra)/500;
  const season=this.snowStoneSeason(site,this.cal())??{id:'summer',blend:1};
  // The high-resolution tiles keep the original padded footprint and the entrance anchors.
  this.drawStoneSeason(this.ctx,atlas,atlas.width/2,atlas.height/2,
   t.x-50*sx,t.y-20*t.sy,600*sx,380*t.sy,pick,season);
  const depth=this.objectSnowAt(site);
  if(depth)ForestEffects.surfaceSnow(this.ctx,atlas,depth,[t.x-50*sx,t.y-20*t.sy,600*sx,380*t.sy],
   [atlas.width/2,atlas.height/2,atlas.width/2,atlas.height/2],'stoneRoof');
  this.scenery?.('south-rock-shelter',{x:t.x,y:t.y},26);
 }
 shelterThresholdArt(im,winter){
  const cache=this.shelterThresholdTiles??=new WeakMap();
  if(cache.has(im))return cache.get(im);
  const tile=ForestEffects.canvas(500,330),c=tile.getContext('2d');
  c.drawImage(im,0,0);
  const left=141,top=145,width=301,height=160;
  const [red,green,blue]=winter?[190,179,163]:[198,181,154];
  const floor=c.getImageData(left,top,width,height),pixels=floor.data;
  // Feather the painted threshold into the live ground underneath. Its snow wash then
  // reaches the mouth by the same amount as the nearby soil, while the recessed floor stays dry.
  for(let i=0;i<width;i++){
   const x=left+i;
   const lip=265-.155*(x-160)+3*Math.sin(x/15)+2*Math.sin(x/6);
   const sides=gentle((x-141)/42)*gentle((442-x)/42);
   for(let j=0;j<height;j++){
    const y=top+j,index=4*(j*width+i);
    const pale=gentle((pixels[index+1]-149)/79);
    const wash=sides*gentle((y-lip+80)/58)*pale*(winter?.78:.49);
    pixels[index]+=(red-pixels[index])*wash;
    pixels[index+1]+=(green-pixels[index+1])*wash;
    pixels[index+2]+=(blue-pixels[index+2])*wash;
    pixels[index+3]*=1-sides*gentle((y-lip+49)/49)*gentle((301-y)/31);
   }
  }
  c.putImageData(floor,left,top);
  cache.set(im,tile);
  return tile;
 }
 // The original winter painting includes its own roof. Only visible ground
 // snow can blend it in. Stored roof water is independent of this artwork.
 baseShelterPicture(f){
  const winter=this.assets.shelterArt_winter,season=this.cal(),picture=this.sa('shelterArt');
  if(season?.id!=='winter'&&season?.id!=='spring')return picture&&this.shelterThresholdArt(picture,false);
  const bare=picture===winter&&winter
   ?this.seasonPicture('shelterArt',season?.id==='spring'?'spring':'autumn',season):picture;
  if(!bare)return null;
  const dry=this.shelterThresholdArt(bare,false);
  if(!winter||!this.groundSnowLayer)return dry;
  // The painted ground at the doorway follows the same snow layer as the soil next to it.
  const depth=ForestEffects.groundSnowAt(this.groundSnowLayer,Forest.Shelter.entry(f));
  const step=Math.round(depth*24);
  if(!step)return dry;
  const snowy=this.shelterThresholdArt(winter,true);
  if(step===24)return snowy;
  const blends=this.baseShelterBlends??=new Map(),cached=blends.get(f.id);
  if(cached?.dry===dry&&cached.snowy===snowy&&cached.step===step)return cached.art;
  const art=cached?.art??ForestEffects.canvas(500,330),ink=art.getContext('2d');
  ink.clearRect(0,0,500,330);
  ink.globalCompositeOperation='lighter';
  ink.globalAlpha=1-step/24;ink.drawImage(dry,0,0);
  ink.globalAlpha=step/24;ink.drawImage(snowy,0,0);
  ink.globalAlpha=1;ink.globalCompositeOperation='source-over';
  if(!cached&&blends.size===3)blends.delete(blends.keys().next().value);
  blends.set(f.id,{dry,snowy,step,art});
  return art;
 }

 visibleShelters(s){
  const preview=this.facilityPreview,facilities=s.shelters?.facilities??[];
  let drawn=facilities;
  if(preview)drawn=facilities.some(f=>f.id===preview.id)?facilities.map(f=>f.id===preview.id?preview:f):[...facilities,preview];
  return drawn.filter(f=>Forest.World.areaContains(s,f));
 }
 shelterArt(f){
  if(!Forest.World.areaContains(this.state(),f))return;
  const Sh=Forest.Shelter,t=Sh.transform(f),c=this.ctx,im=this.assets.garden;
  c.save();
  if(f.flip){c.translate(2*t.x+220+t.extra,0);c.scale(-1,1);}
  if(Sh.isRock(f)&&this.assets.rockShelterSeasons)this.drawRockShelter(t,{kind:'facility',id:f.id},f);
  else{
   const art=this.baseShelterPicture(f);
   const rect=[t.x,t.y,220+t.extra,330*t.sy],source=[0,art?0:190,500,330];
   c.drawImage(art??im,...source,...rect);
   const season=this.cal()?.id;
   const hit=season==='winter'||season==='spring'?art:this.sa('shelterArt');
   this.rememberSprite(c,'facility',f.id,hit??im,rect,source);
  }
  c.restore();
 }
 shelterFront(p,pos){const Sh=Forest.Shelter,s=this.state(),f=Sh.facility(s,p.shelter?.facilityId);if(!f||!['entering','restingInside','exiting'].includes(p.shelter.phase)||!Sh.inPoly(pos,Sh.polygon(f)))return;
  // Only the shelter roof and sides may cover an admitted character. The entrance
  // ground and the rectangular source-image paper always stay below every pet.
  const c=this.ctx,t=Sh.transform(f),poly=Sh.polygon(f),b=Sh.bounds(p,pos);c.save();
  const foliageMargin=p.species==='duri'?16*Sh.growth(p):0;
  this.clipForPick(c,ctx=>ctx.rect(b.left*360-2-foliageMargin,b.top*576-2-foliageMargin,
   (b.right-b.left)*360+4+2*foliageMargin,(b.bottom-b.top)*576+4+foliageMargin));
  c.beginPath();const arch=Sh.isRock(f)?[[18,454],[18,210],[482,210],[482,454],...Sh.ROCK_SHELTER_OPENING]:[[35,470],[25,380],[70,315],[150,257],[240,238],[340,255],[415,310],[455,405],...Sh.BASE_SHELTER_OPENING];
  this.clipForPick(c,ctx=>{
   arch.forEach(([x,y],i)=>{
    const px=t.x+Sh.sourceX(x,f),py=t.y+(y-190)*t.sy;i?ctx.lineTo(px,py):ctx.moveTo(px,py);
   });ctx.closePath();
  });
  this.shelterArt(f);
  // 사용자 제보("쉼터 그래픽 버그"): 덧그린 지붕 조각에는 쉼터 안 등불 빛이 없어 밤에 어두운 네모로 보였다.
  if(Sh.isRock(f)&&Forest.World.areaContains(s,f))globalThis.ForestSeasonalLight?.entrance(this,c,f,true);
  this.pickClip=null;c.restore();
 }
 shelterDebug(){if(!this.inspector?.scenario?.startsWith('SH'))return;const c=this.ctx,s=this.state(),Sh=Forest.Shelter;c.save();c.font='8px sans-serif';for(const f of s.shelters.facilities){const poly=Sh.polygon(f),a=Sh.ledger(s,f);c.strokeStyle='#4b8169';c.beginPath();poly.forEach((q,i)=>i?c.lineTo(q.x*360,q.y*576):c.moveTo(q.x*360,q.y*576));c.closePath();c.stroke();const t=Sh.transform(f);c.fillStyle='#334d40';c.fillText((a.used/4)+' used / '+(a.reserved/4)+' reserved / '+a.total/4,t.x+25,t.y+184);}for(const p of s.individuals){const b=Sh.bounds(p);c.strokeStyle=Sh.inside(s,p)?'#538661':'#b37a4d';c.strokeRect(b.left*360,b.top*576,(b.right-b.left)*360,(b.bottom-b.top)*576);}c.restore();}

 // 1.3.101: 지역의 풍경(풀·바위·유적)도 실제로 그려진 자리에서 도감에 남는다.
 scenery(id,point,lift=0){(this.scenerySightings??=[]).push([id,point,lift]);}
 /* 1.3.103: 자리는 실제로 그려진 높이로 남긴다(친구 잎 위의 이웃이 발밑에 찍히던 문제).
    rank는 한살이 단계로, 같은 틱에 더 자란 단계가 보이면 그쪽 자리를 쓴다(개구리를 눌렀는데 올챙이가 잡히던 문제). */
 observeJournal(id,point,lift=0,rank=0){
  if(!this.journalSeen||!Number.isFinite(point?.x)||!Number.isFinite(point?.y))return;
  const seen=this.journalSeen.get?.(id);
  if(seen!==undefined&&seen>=rank)return;
  const at={x:point.x,y:point.y-lift/this.h};
  const screen=this.camera.screen(at);
  if(screen.x<=6||screen.x>=this.vw-6||screen.y<=6||screen.y>=this.dialogueScreenHeight-6)return;
  this.journalSeen.set(id,rank);
  this.onJournalObservation(id,at,rank);
 }
 silenceDialogue(){this.dialogue?.advance(performance.now()/1000,[],null,false);this.dialogueSpeech=null;}
 draw(seconds=0){const target=this.ctx,d=this.canvas.width/this.vw;   /* 1.1.4: the world is drawn straight onto the screen and lit in place (no world buffer and no whole-frame filter each frame) */target.save();target.setTransform(d,0,0,d,0,0);target.clearRect(0,0,this.vw,this.vh);target.restore();target.save();target.setTransform(d,0,0,d,0,0);this.ringPass=null;this.habitatFrames=null;this.liveHabitatFrames=this.liveHabitatEnabled?.()?[]:null;this.drawingPicks=this.inspector||this.recording?null:[];
  // 1.3.201: 멀리서 볼 때(바람에 흔들리지 않을 때)는 움직이지 않는 배경을 버퍼에 그려 두고 다시 쓴다 (far-cache.js)
  const far=this.farLive&&globalThis.ForestFarCache?(this.far??=ForestFarCache.create()).begin(this,target,this.state()):null;
  this.farFrame=far;if(far)this.ctx=far.ctx;
  try{this.drawWorld(seconds);this.pickFrame=this.drawingPicks;}finally{this.drawingPicks=null;this.pickClip=null;this.clusterFrame=null;this.ctx=target;this.farFrame=null;far?.end();target.restore();}target.save();target.setTransform(d,0,0,d,0,0);ForestEffects.gradeOver?ForestEffects.gradeOver(target,this.state(),this.vw,this.vh):ForestEffects.grade(target,target.canvas,this.state(),this.vw,this.vh);const s=this.state(),period=Forest.Environment.timeKey(s),night=['night','deep','dawn'].includes(period);if(night){for(let i=0;i<(s.settings.reducedMotion?2:6);i++){target.fillStyle=`rgba(234,234,163,${.2+.4*Math.abs(Math.sin(this.phase*.5+i))})`;target.beginPath();const q=this.camera.screen({x:i%2?.94:.05,y:.2+(i*.139)%.7});target.arc(q.x,q.y,1.3*this.camera.scale,0,Math.PI*2);target.fill();}}globalThis.ForestSeasonalLight?.over(this,target);ForestEffects.fog?.(target,s,this.vw,this.vh,this.phase||0);this.fireflies(target);if(s.firstDay?.trail)globalThis.ForestFirstMorning?.trail?.(this,target,s);globalThis.ForestRegionalArt?.lake?.over(this,target,s);this.ringGlow(target);
  if(this.dialogueSpeech){
   const view={width:this.vw,height:this.dialogueScreenHeight};
   if(ForestFriendDialogue.draw(target,view,this.dialogueAnchors,this.dialogueSpeech,s.settings.reducedMotion,night&&period!=='dawn'))
    this.dialogue.shown(this.dialogueSpeech);
  }
  target.restore();this.journalSeen=null;
  if(this.habitatFrames)for(const {id,location,screen} of this.habitatFrames)this.onNeighborSighting(id,location,screen);
  if(this.onLiveHabitats)this.onLiveHabitats(s,s.worldTick+Math.min(1,Math.max(0,this.phase-(this.tickAt??this.phase))),this.liveHabitatFrames);
 }
// 0.9.3 여름밤 반딧불: soft lights drifting over the lake shore, drawn after grading so they glow at night. Render only.
fireflies(c){const s=this.state();if(!Forest.World?.fireflies?.(s))return;const t=s.settings.reducedMotion?0:this.phase||0,hs=q=>{const x=Math.sin(q*127.1+311.7)*43758.5453;return x-Math.floor(x);};c.save();
 for(let i=0;i<30;i++){const x=1.2+hs(i+1)*1.9+Math.sin(t*.13+i)*.025,y=-.05+hs(i+7)*1.1+Math.sin(t*.17+i*2)*.03,q=this.camera.screen({x,y});let b=Math.max(0,Math.sin(t*(.6+hs(i+3)*.7)+i*1.9));const lit=this.creatureTaps?globalThis.ForestCreatureTaps.glow(this.creatureTaps.last,this.phase,x*this.w,y*this.h):null;if(lit){q.x+=lit.x*this.camera.scale;q.y+=lit.y*this.camera.scale;b=Math.max(b,lit.light);}const r=(2.4+b*2.2)*(1+.35*(lit?.light??0))*this.camera.scale;if(b<.05)continue;
  if(b>.4)this.observeJournal('lake-fireflies',{x,y});
  const g=c.createRadialGradient(q.x,q.y,0,q.x,q.y,r*2.4);g.addColorStop(0,`rgba(254,224,129,${.92*b})`);g.addColorStop(.16,`rgba(242,202,100,${.72*b})`);g.addColorStop(.47,`rgba(229,184,80,${.28*b})`);g.addColorStop(1,'rgba(211,165,67,0)');c.fillStyle=g;c.beginPath();c.arc(q.x,q.y,r*2.4,0,Math.PI*2);c.fill();
  const fly=this.assets?.firefly;
  if(fly&&b>.15){
   const size=9*this.camera.scale,side=fly.height,frame=s.settings.reducedMotion?0:Math.floor(t*17+i)%6;
   c.save();c.globalAlpha*=Math.min(1,(b-.15)*1.8);
   c.drawImage(fly,side*frame,0,side,side,q.x-size*.68,q.y-size*.62,size,size);c.restore();
  }
 }
 c.restore();}
ringGlow(t){const r=this.ringPass,n=r?Math.min(1,Math.max(0,(.95-r.light)/(.95-.58))):0;if(!n)return;// Night: add light after grading, only on the near half of the ring so the body still covers the back half.
  t.save();t.translate(this.camera.tx,this.camera.ty);t.scale(this.camera.scale,this.camera.scale);t.globalCompositeOperation='lighter';t.lineCap='round';
  for(const [wd,al] of [[5,.10],[3,.18],[1.6,.32],[.7,.5]]){t.strokeStyle=`rgba(255,${wd<1?236:196},${wd<1?170:80},${al*n*(.8+.4*r.pulse)})`;t.lineWidth=wd*r.lw;t.beginPath();t.ellipse(r.x,r.y,r.rx,r.ry,0,.05,Math.PI-.05);t.stroke();}t.restore();}
 // Travel stays open to both shores. Only the widest framing grows with discoveries.
 syncWorld(){
  const s=this.state(),W=Forest.World,cam=this.camera,stream=W.SOUTH_STREAM;
  const b=W.viewBounds(s),editingPath=W.areaOpen(s,'creek')&&this.streamPreview?.mode==='path';
  const x0=editingPath?stream.x:W.MAP_SIDES.x0,x1=editingPath?stream.x+stream.width:Math.min(W.MAP_SIDES.x1,Math.max(b.x1,W.MAP_SIDES.x0+1.5));
  // Use the visible southern edge, including old saves and temporarily closed areas.
  // Before the lake, the forest itself limits the span to 1.5 garden widths.
  const maxSpan=editingPath?Infinity:W.layout?2:b.y1>=W.SOUTH_SCROLL_END?Infinity:b.y1>=stream.end?2.6:2;
  let y1=b.y1;
  if(editingPath)y1=Math.max(y1,ForestWaterway.editMaxY+.24);
  const fitWidth=!editingPath,old=cam.bounds;
  if(old.x0!==x0||old.y0!==b.y0||old.x1!==x1||old.y1!==y1||cam.fitWidth!==fitWidth||cam.maxSpan!==maxSpan)
   cam.setWorld({x0,y0:b.y0,x1,y1},fitWidth,maxSpan);
  if(this.initialCamera){
   const {z,cx,cy}=this.initialCamera;
   delete this.initialCamera;
   Object.assign(cam,{z,cx,cy});cam.clamp();
  }
  return cam.bounds;
 }
 // the floor: the wide forest floor (garden-wide.png, baked shelter already erased) over the forest region, plus the fern
 // clumps on the new ground. Without the wide floor (old asset set) the garden floor is drawn as before.
 // 0.9.1 수련: flat on the water (drawn with the floor, under every friend). Day rhythm is render only: open flowers close
 // to a bud at night and in heavy rain, half open at dusk and dawn. A slow bob unless motion is reduced.
 // 0.9.2 물가 이웃: each creature plays its 6-frame strip (tools/draw-lake-life.py) and moves a little on its own (render
 // only: positions are the saved ones; the drift below never changes state). Striders and dragonflies hide in heavy rain,
 // dragonflies rest at night; motion stops when motion is reduced.
 drawLakeLeaves(c,w,h,leaves=[]){
  for(const leaf of leaves){
   const x=leaf.x*w,y=leaf.y*h;
   if(!this.state().settings.reducedMotion){
    c.save();c.globalAlpha=leaf.alpha*.63*leaf.wake;c.translate(x,y);c.rotate(leaf.heading);
    c.strokeStyle='#e9e5cc';c.lineWidth=1;c.beginPath();c.moveTo(-14,-3);c.quadraticCurveTo(-9,-2,-4,-2);c.moveTo(-12,4);c.quadraticCurveTo(-8,3,-3,3);c.stroke();c.restore();
   }
   const art=this.assets['prop_'+leaf.sprite];
   if(!art)continue;
   const scale=leaf.size/Math.max(art.width,art.height);
   c.save();c.translate(x,y);c.rotate(leaf.rotation);c.scale(1,.72);c.globalAlpha=leaf.alpha;
   c.drawImage(art,-art.width*scale/2,-art.height*scale/2,art.width*scale,art.height*scale);c.restore();
  }
 }
 lakeLifeTime(s,now){
  return s.worldTick+Math.max(0,Math.min(1,now-(this.tickAt??now)));
 }
 lakeLifePositions(s,life){
  if(!this._lifePos||this._lifeCacheWorld!==s.deviceId||this._lifeCacheCreated!==s.createdAt){
   this._lifePos=Object.create(null);this._lifeCacheWorld=s.deviceId;this._lifeCacheCreated=s.createdAt;
   this._lifeCacheTick=null;
  }
  const positions=this._lifePos;
  if(this._lifeCacheTick!==s.worldTick){
   const live=new Set(life.map(o=>o.id));
   for(const id of Object.keys(positions))if(!live.has(id))delete positions[id];
   this._lifeCacheTick=s.worldTick;
  }
  return positions;
 }
 lakeLifePoint(positions,o,now,still){
  let q=positions[o.id];
  if(!q){let hash=0;for(const ch of o.id)hash=(hash*31+ch.charCodeAt(0))>>>0;q=positions[o.id]={x:o.x,y:o.y,t:now,hash};}
  else if(still||Math.hypot(o.x-q.x,o.y-q.y)>.1){q.x=o.x;q.y=o.y;q.t=now;}
  else{const k=Math.min(1,Math.max(0,now-q.t)*2.5);q.x+=(o.x-q.x)*k;q.y+=(o.y-q.y)*k;q.t=now;}
  return q;
 }
 reedFrog(s,o,time,rippleAt){
  if(o.kind!=='frog'||!o.reedVisit||this.preview?.[o.reedVisit.id])return null;
  return Forest.World.Reeds.frogPose(s,o,time,rippleAt);
 }
 /* 호수 개구리가 이번 장에 취할 자세. 딛고 있는 곳(연잎·뭍·물)은 lake-frogs.js가 가린다.
    q.show는 지난 장에 그린 자리라, 쉬다가 떠나거나 도착해 앉을 때 그 자리에서 이어 간다. */
 lakeFrogs(s,w,h,view){
  const result=new Map(),life=s.world?.lake?.life||[],now=this.phase||0,still=s.settings.reducedMotion;
  const positions=this.lakeLifePositions(s,life),t=still?0:now,worldTime=this.lakeLifeTime(s,now);
  const G=globalThis.ForestLakeFrogs,W=Forest.World;
  let pads=null,padKey='';
  const at=(x,y)=>G.ground(W,pads,x,y,w,h);
  for(const o of life){
   // 쉬는 자리에서 뛰어드는 물까지 넉넉히 본다.
   if(o.kind!=='frog'||!overlapsView(view,o.x-112/w,o.y-96/h,o.x+112/w,o.y+96/h))continue;
   if(this.reedFrog(s,o,worldTime))continue;
   if(!pads){pads=G.pads(s,W,w,h);padKey=pads.map(p=>p.id+':'+p.rx.toFixed(1)).join();}
   const q=this.lakeLifePoint(positions,o,now,still),X=q.x*w,Y=q.y*h,face=q.hash&1?1:-1;
   let show=still?null:q.show;
   if(show&&(now-show.at>.6||now<show.at))show=null;
   q.show=show;
   const moving=o.tx!=null,st=moving?null:G.seat(W,pads,o,X,Y);
   const dipOf=seat=>{
    const key=seat.on+Math.round(seat.x)+','+Math.round(seat.y)+'|'+padKey;
    if(q.dipKey!==key){q.dipKey=key;q.dip=G.dip(W,pads,seat,q.hash,w,h);}
    return q.dip;
   };
   // 친구가 다가와 놀란 개구리는 그 순간 앉아 있던 자리에서 물로 뛰어든다. 이미 물에 있으면 그대로 간다.
   const elapsed=worldTime-(o.dive??-Infinity);
   let jolt=null;
   if(!still&&elapsed>=0&&elapsed<G.BACK-G.SIT){
    jolt=q.jolt;
    if(jolt?.dive!==o.dive){
     const from=show??{x:st?.x??X,y:st?.y??Y},wet=at(from.x,from.y)==='water';
     const seat=wet?null:st??{on:at(from.x,from.y),x:from.x,y:from.y};
     jolt={dive:o.dive,st:seat,d:seat&&(st?dipOf(seat):G.dip(W,pads,seat,q.hash,w,h))};
    }
   }
   q.jolt=jolt;
   const startled=!!jolt?.d,base=(q.hash%100)/100*6.283*4;
   const tapped=startled?null:this.creatureTaps?.get('frog',o.id);
   let pose,held=false;
   if(tapped){
    // 톡 치면 가까운 물로 퐁. 다녀오는 동안 앉아 쉬는 시계는 멈춰 둔다.
    const T=globalThis.ForestCreatureTaps,data=tapped.data,hx=st?.x??X,hy=st?.y??Y,seat=data.seat??={x:hx,y:hy};
    if(!data.held){data.held=true;q.tapShift=(q.tapShift||0)-T.SECONDS.frog;}
    const home=gentle((tapped.age-3.4)/.8),d=st&&dipOf(st);
    pose=T.frog(tapped,seat.x+(hx-seat.x)*home,seat.y+(hy-seat.y)*home,
     data.way??=d?{x:d.x,y:d.y}:this.wayToWater(s,seat.x,seat.y,w,h,face),face);
   }else if(startled){
    const u=G.SIT+elapsed;
    q.tapShift=u-t-base;
    pose=G.rest(u,jolt.st,jolt.d,face,t,q.hash);
   }else if(moving){
    q.away=true;
    if(still)pose=at(X,Y)==='water'?G.afloat(X,Y,o.tx>=o.x?1:-1,0,q.hash):{kind:'frog',x:X,y:Y,frame:0,face:o.tx>=o.x?1:-1};
    else{
     show=q.show??={x:X,y:Y,at:now};held=true;
     const hx=(o.tx-q.x)*w,hy=(o.ty-q.y)*h;
     if(Math.hypot(hx,hy)<4){
      // 거의 다 왔다: 남은 걸음을 기다리지 않고 닿을 자리로 바로 간다(도착하는 순간 자리가 튀지 않게).
      const end=G.seat(W,pads,{x:o.tx,y:o.ty},o.tx*w,o.ty*h);
      pose=G.chase(show,end.x,end.y,now,t,q.hash,at,{near:1.5})??
       (at(show.x,show.y)==='water'?G.afloat(show.x,show.y,show.face||face,t,q.hash):{kind:'frog',x:show.x,y:show.y,gy:show.y,frame:0,face:show.face||face});
     }else pose=G.chase(show,X,Y,now,t,q.hash,at,{hx,hy});
    }
   }else{
    // 막 도착했으면 쉬는 자리까지 마저 가서 앉고, 앉는 것부터 쉬기 시작한다.
    if(q.away&&show){pose=G.chase(show,st.x,st.y,now,t,q.hash,at,{near:1.5});held=!!pose;}
    if(!pose){
     if(q.away){q.away=false;q.tapShift=-t-base;}
     const u=still?0:(((t+base+(q.tapShift||0))%G.LOOP)+G.LOOP)%G.LOOP;
     pose=G.rest(u,st,dipOf(st),face,t,q.hash);
     if(pose.seated)this.critter('frog',o.id,pose.x,pose.y,11,{water:true});
    }
   }
   if(!held)q.show=still?null:{x:pose.x,y:pose.gy??pose.y,at:now,face:pose.face};
   result.set(o.id,pose);
  }
  return result;
 }
 drawLakeRain(c,w,h,view,rain,time){
  const W=Forest.World,L=W.LAKE,count=Math.round((40+rain*120)*2.2);
  const seed=value=>{const mixed=Math.sin(value*127.1+311.7)*43758.5453;return mixed-Math.floor(mixed);};
  const left=L.cx-L.ru*1.06,top=L.cy-L.rv*1.06,width=L.ru*2.12,height=L.rv*2.12;
  const drops=this.lakeRainDrops??=[];
  c.save();c.strokeStyle='rgba(244,249,247,.9)';c.lineWidth=.8;
  for(let i=0;i<count;i++){
   const drop=drops[i]??={period:.9+seed(i+.5)*.8,phase:seed(i+2)};
   const phase=time/drop.period+drop.phase,cycle=Math.floor(phase),age=phase-cycle;
   // A raindrop's center and water contact are fixed until its ring ends.
   if(drop.cycle!==cycle){
    drop.cycle=cycle;
    drop.x=left+seed(i*7.1+cycle*1.3)*width;
    drop.y=top+seed(i*3.7+cycle*2.9)*height;
    drop.wet=undefined;
   }
   const {x,y}=drop;
   if(view&&!overlapsView(view,x-12/w,y-5/h,x+12/w,y+5/h))continue;
   drop.wet??=W.waterD(x,y)<.99;
   if(!drop.wet)continue;
   const radius=1.5+age*(5+rain*5);
   c.globalAlpha=(1-age)*.85;c.beginPath();c.ellipse(x*w,y*h,radius,radius*.38,0,0,Math.PI*2);c.stroke();
   if(age>.3){
    c.globalAlpha=(1-age)*.35;c.beginPath();c.ellipse(x*w,y*h,radius*.55,radius*.2,0,0,Math.PI*2);c.stroke();
   }
  }
  c.restore();
 }
 lakeSprite(c,w,h,view){
  const A=this.assets;
  return (kind,x,y,frame,face=1,size=LAKE_LIFE_SIZE[kind],alpha=1,angle=0,stretch=1)=>{
   const im=A['life_'+kind];if(!im)return;
   const n=Math.max(1,Math.round(im.width/im.height)),fw=im.width/n,sx=((frame%n+n)%n)*fw,d=size*1.6;
   if(view&&!overlapsView(view,(x-d/2)/w,(y-d/2)/h,(x+d/2)/w,(y+d/2)/h))return;
   const opacity=c.globalAlpha;c.globalAlpha=opacity*alpha;
   if(this.journalSeen&&opacity*alpha>.4)this.observeJournal(LAKE_JOURNAL_KIND[kind]??kind,{x:x/w,y:y/h},0,LAKE_JOURNAL_RANK[kind]??0);
   if(face<0||angle||stretch!==1){c.save();c.translate(x,y);if(angle)c.rotate(angle);c.scale(face<0?-stretch:stretch,1);c.drawImage(im,sx,0,fw,im.height,-d/2,-d/2,d,d);c.restore();}
   else c.drawImage(im,sx,0,fw,im.height,x-d/2,y-d/2,d,d);
   c.globalAlpha=opacity;
  };
 }
 /* 물가 풀숲에 선 작은 생물의 발치를 그 자리의 풀로 다시 덮는다. 풀은 바닥에 그려 둔 바로 그 풀이라
    생물이 풀 앞에 붙여 놓은 것처럼 보이지 않고 풀 사이에 앉은 것으로 보인다. gy는 발 디딘 땅의 높이다. */
 shoreGrassOver(c,s,w,h,kind,x,y,frame,face,size,gy,alpha=1){
  const R=globalThis.ForestRegionalArt?.lake,im=this.assets['life_'+kind];
  if(!R?.front||!im||Forest.World.waterD(x/w,gy/h)<.985)return;
  const leaves=R.front(this,s);
  if(!leaves)return;
  const d=size*1.6,S=128,scratch=this.shoreGrassScratch??=ForestEffects.canvas(S,S),q=scratch.getContext('2d');
  const n=Math.max(1,Math.round(im.width/im.height)),fw=im.width/n,sx=((frame%n+n)%n)*fw;
  q.setTransform(1,0,0,1,0,0);q.globalCompositeOperation='source-over';q.globalAlpha=1;q.clearRect(0,0,S,S);
  R.frontAt(q,leaves,x-d/2,y-d/2,d,d,w,h,S);
  // 생물 몸에 걸친 풀만 남긴다.
  q.globalCompositeOperation='destination-in';
  q.save();if(face<0){q.translate(S,0);q.scale(-1,1);}q.drawImage(im,sx,0,fw,im.height,0,0,S,S);q.restore();
  // 발치는 다 덮고 몸 가운데부터 위로는 드러낸다.
  const foot=(gy+d*.19-(y-d/2))/d*S,rise=d*.2/d*S,g=q.createLinearGradient(0,foot-rise,0,foot-rise*.3);
  g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,'rgba(0,0,0,1)');
  q.fillStyle=g;q.fillRect(0,0,S,S);
  q.globalCompositeOperation='source-over';
  const opacity=c.globalAlpha;c.globalAlpha=opacity*alpha;
  c.drawImage(scratch,x-d/2,y-d/2,d,d);
  c.globalAlpha=opacity;
 }
 drawMedaka(s,o,q,t,time,w,h,view,sprite,refuge){
  const W=Forest.World,meal=s.world.lake.catfishMeal,age=time-(meal?.tick??-Infinity);
  const red=s.settings.reducedMotion,storm=s.weather.kind==='rain'&&s.weather.intensity>=.4||s.weather.wind>=60;
  const scatter=!red&&meal?.school===o.id&&age>=0&&age<2.4?Math.sin(Math.PI*age/2.4):0;
  let startled=0;
  if(this.natureTaps&&!red&&!refuge)for(const tap of this.natureTaps){
   if(tap.kind!=='ring'||tap.creek)continue;
   const d=Math.hypot((q.x-tap.x)*w,(q.y-tap.y)*h),after=this.phase-tap.at-d*.003;
   startled=Math.max(startled,(1-gentle((d-26)/42))*gentle(after/.24)*(1-gentle((after-.32)/1.05)));
  }
  const moving=o.tx!=null,mdir=moving?(o.tx>=o.x?1:-1):0;
  const ph=(q.hash%100)/100*6.283,pull=refuge?.pull??0,pad=refuge?.pad;
  const X=(q.x+(pad?(pad.x-q.x)*pull:0))*w,Y=(q.y+(pad?(pad.y-q.y)*pull:0))*h;
  const size=W.schoolSize(o),space=((moving?.4:1)+scatter*.75)*(1-.72*pull);
  for(let i=0;i<size;i++){
   const a=t*.6+ph+i*.5,r=9+i*1.5;
   const dx=Math.cos(a)*r,dy=Math.sin(a)*r*.5;
   let x=X+dx*space-mdir*i*4*(1-pull),y=Y+dy*space;
   if(startled){
    // Ease toward the bank without losing a fish or moving the simulated school.
    let extra=startled*1.5;
    if(!W.inWater(s,{x:(x+dx*extra)/w,y:(y+dy*extra)/h})){
     let lo=0,hi=extra;
     for(let j=0;j<5;j++){
      const k=(lo+hi)/2;
      if(W.inWater(s,{x:(x+dx*k)/w,y:(y+dy*k)/h}))lo=k;else hi=k;
     }
     extra=lo;
    }
    x+=dx*extra;y+=dy*extra;
   }
   const toward=pad&&(pad.x>=q.x?1:-1);
   const heading=pull>.12?(refuge.returning?-toward:toward):moving?mdir:Math.sin(a)>0?-1:1;
   const wx=x/w,wy=y/h;
   if(pull&&!W.inWater(s,{x:wx,y:wy}))continue;
   sprite('medaka',x,y,Math.floor(t*6+q.hash)+i,heading,LAKE_LIFE_SIZE.medaka,.85-.22*pull);
   if(pull<.45&&this.shoreFish&&this.assets.life_medaka&&!red&&!storm&&overlapsView(view,wx,wy,wx,wy)&&W.inWater(s,{x:wx,y:wy})){
    this.shoreFish.push({school:o.id,index:i,x:wx,y:wy});
   }
  }
 }
 drawShelteringMedaka(c,s,w,h,view,refuge){
  const life=s.world.lake.life||[],school=life.find(o=>o.id===refuge.school&&o.kind==='medaka');
  if(!school)return;
  const now=this.phase||0,positions=this.lakeLifePositions(s,life);
  const q=this.lakeLifePoint(positions,school,now,false);
  this.drawMedaka(s,school,q,now,this.lakeLifeTime(s,now),w,h,view,this.lakeSprite(c,w,h,view),refuge);
 }
 /* layer 'under'는 물속 생물(연잎 아래), 'over'는 수면 위와 연잎·뭍에 올라선 생물이다. 없으면 한 번에 다 그린다. */
 drawLakeLife(c,w,h,view,carpBite,frogs,refuge,layer){
  const s=this.state(),red=s.settings.reducedMotion,t=red?0:this.phase||0;
  const below=layer==='under',surface=layer!=='under',wants=kind=>!layer||LAKE_UNDER.has(kind)===below;
  const storm=s.weather.kind==='rain'&&s.weather.intensity>=.4||s.weather.wind>=60;
  const dragonfliesVisible=Forest.World.dragonfliesVisible(s),sprite=this.lakeSprite(c,w,h,view);
  const SZ=LAKE_LIFE_SIZE,FPS={strider:4,snail:2,tadpole:6,nymph:3,dragonfly:14,beetle:3,larva:3,pupa:2,mosquito:16};
  const rain=Forest.Environment.precipitation(s,'rain')||0;
  if(surface&&rain>0&&!Forest.World.frozen(s))this.drawLakeRain(c,w,h,view,rain,t);
  if(surface&&this.natureTaps)this.paintTapRings(c,w,h);
  if(surface&&this.fishTaps)for(const q of this.fishTaps)if(q)globalThis.ForestCreatureTaps.fishWater(c,q);
  const lake=s.world?.lake,life=lake?.life||[],now=this.phase||0;
  const worldTime=this.lakeLifeTime(s,now),chase=red?null:Forest.World.mosquitoChase(s,worldTime);
  const LP=this.lakeLifePositions(s,life);
  frogs??=this.lakeFrogs(s,w,h,view);
  for(const o of life){
   if(o.kind!=='frog'&&!wants(o.kind))continue;
   if(o.kind==='mosquito'){
    if(!Forest.World.mosquitoesVisible(s))continue;
    const flight=Forest.World.mosquitoFlight(o,red?s.worldTick:worldTime);
    const age=worldTime-o.born;
    if(!red&&age<2)sprite('pupa',o.x*w,o.y*h,0,1,SZ.pupa,.35*(1-flight.lift));
    const x=flight.x*w,y=flight.y*h-18*flight.lift,m=globalThis.ForestCreatureTaps?.move(this.critter('mosquito',o.id,x,y,8));
    sprite('mosquito',x+(m?.x??0),y+(m?.y??0),Math.floor(t*FPS.mosquito),flight.face,SZ.mosquito,flight.alpha);
    continue;
   }
   if(o.kind==='frog'){
    const pose=frogs.get(o.id);
    if(!pose||layer&&!!pose.under!==below)continue;
    if(pose.splash){
     const {x,y,age}=pose.splash;
     c.save();c.strokeStyle='rgba(236,244,240,.8)';c.lineWidth=.6;
     for(let r=0;r<2;r++){
      const k=Math.max(0,age-r*.25);c.globalAlpha=(1-k)*.9;c.beginPath();
      c.ellipse(x,y,2+k*10,.8+k*3.5,0,0,Math.PI*2);c.stroke();
     }
     c.restore();
    }
    if(pose.dip)globalThis.ForestCreatureTaps.frogWater(c,pose.dip);
    if(pose.alpha!==0)sprite(pose.kind,pose.x,pose.y,pose.frame,pose.face,18,pose.alpha??(pose.kind==='frogswim'?.9:1));
    if(pose.kind==='frog'&&pose.alpha!==0)this.shoreGrassOver(c,s,w,h,'frog',pose.x,pose.y,pose.frame,pose.face,18,pose.gy??pose.y,pose.alpha??1);
    continue;
   }
   // Include the stroke and wingbeat plus the interpolation from the previous position.
   if(chase?.hunter!==o.id&&view&&!overlapsView(view,o.x-60/w,o.y-48/h,o.x+60/w,o.y+48/h))continue;
   const q=this.lakeLifePoint(LP,o,now,red);
   const hsh=q.hash;
   const moving=o.tx!=null,mdir=moving?(o.tx>=o.x?1:-1):0;
   const ph=(hsh%100)/100*6.283,X=q.x*w,Y=q.y*h,fr=k=>Math.floor(t*(FPS[k]||4)+hsh);
   if(o.kind==='strider'){if(storm)continue;const a=t*.35+ph,r=7,x=X+Math.cos(a)*r,y=Y+Math.sin(a)*r*.5,m=this.lakeCritter(c,s,'strider',o.id,x,y,w,h,10);
    sprite('strider',x+(m?.x??0),y+(m?.y??0),fr('strider'),m?-m.face:moving?-mdir:Math.sin(a)>0?1:-1);}
   else if(o.kind==='snail'){const x=moving?X:X+Math.sin(t*.05+ph)*4,m=this.lakeCritter(c,s,'snail',o.id,x,Y,w,h,8);
const face=moving?mdir:Math.cos(t*.05+ph)>0?1:-1;
    // 껍데기 숨기 칸은 0.05 넘게 들어갔을 때만 쓴다.
    if(m?.tuck>.05&&this.assets['life_snail-tuck'])sprite('snail-tuck',x,Y,Math.round(m.tuck*7),face,SZ.snail);
    else sprite('snail',x,Y,m?0:fr('snail'),face);}
   else if(o.kind==='eggs'){const m=this.lakeCritter(c,s,'eggs',o.id,X,Y,w,h,10);sprite('eggs',X,Y+Math.sin(t*.8+ph)*.4,0,1,SZ.eggs,1,0,m?.stretch??1);}
   else if(o.kind==='tadpole'){const m=this.lakeCritter(c,s,'tadpole',o.id,X,Y,w,h,12);
    for(let i=0;i<Math.min(4,o.n??4);i++){const a=t*.9+ph+i*1.57,dx=Math.cos(a)*(5+i),dy=Math.sin(a)*(5+i)*.6;let k=1+(m?.spread??0);
     while(k>1&&!Forest.World.inWater(s,{x:(X+dx*k)/w,y:(Y+dy*k)/h}))k=Math.max(1,k-.5);
     sprite('tadpole',X+dx*k,Y+dy*k,(m?Math.floor(t*15+hsh):fr('tadpole'))+i,m?.spread>.6?(dx>0?-1:1):moving?-mdir:Math.sin(a)>0?-1:1);}}
   else if(o.kind==='nymph'){const m=this.lakeCritter(c,s,'nymph',o.id,X,Y-6,w,h,9);sprite('nymph',X,Y-6+(m?.y??0),fr('nymph'));}
   else if(o.kind==='dragonfly'){
    if(!dragonfliesVisible)continue;
    const R=Forest.World.Reeds,age=worldTime-o.born;
    if(age>=0&&age<R.takeoff&&R.host(s,o))continue;
    const a=t*.5+ph,bobX=Math.sin(a)*22,bobY=Math.sin(a*2)*7;
    if(chase?.hunter===o.id){
     const turn=gentle(chase.progress*3)*(1-gentle(chase.settle));
     const heading=Math.atan2(chase.dx*w,-chase.dy*h);
     const reach=gentle((chase.progress-.55)/.45)*turn*8;
     sprite('dragonfly',chase.x*w+bobX*(1-turn)-Math.sin(heading)*reach,
      chase.y*h-18+bobY*(1-turn)+Math.cos(heading)*reach,fr('dragonfly'),1,SZ.dragonfly,1,(heading+2.02)*turn);
    }else{
     const x=X+bobX,y=Y-18+bobY,m=globalThis.ForestCreatureTaps?.move(this.critter('dragonfly',o.id,x,y,15));
     sprite('dragonfly',x+(m?.x??0),y+(m?.y??0),fr('dragonfly'));
    }
   }
   else if(o.kind==='beetle'){const a=t*.2+ph,x=X+Math.cos(a)*6,y=Y+Math.sin(a)*3,m=this.lakeCritter(c,s,'beetle',o.id,x,y,w,h,10);
    sprite('beetle',x+(m?.x??0),y+(m?.y??0),fr('beetle'),moving?mdir:1,SZ.beetle,.85*(m?.alpha??1),0,m?.stretch??1);}
   else if(o.kind==='medaka'){
    if(refuge?.school!==o.id)this.drawMedaka(s,o,q,t,worldTime,w,h,view,sprite);
   }
   else if(o.kind==='larva'||o.kind==='pupa'){const m=this.lakeCritter(c,s,o.kind,o.id,X,Y,w,h,7);
    sprite(o.kind,X+(m?.x??0),Y+(m?.y??0),fr(o.kind),1,SZ[o.kind],m?.alpha??1,m?.angle??0);}
  }
  if(carpBite?.age<0&&(!layer||below)){
   const {x,y}=carpBite.meal;
   sprite('larva',x*w,y*h,Math.floor(t*FPS.larva));
  }
 }
 fishGlance(p,pos,eligible,occupied){
  const looks=this.fishLooks??=new Map(),now=this.phase,old=looks.get(p.id);
  if(!eligible){looks.delete(p.id);return null;}
  // One glance per stop at the bank, following the same fish as its school passes.
  const arrived=p.stroll.arrivedAt,ratio=Forest.Space.ASPECT;
  let look=old?.arrived===arrived?old:null;
  if(occupied){
   if(look)look.end=now;
   return null;
  }
  let nearest=null,best=FISH_LOOK_RANGE;
  if(!look)for(const fish of this.shoreFish){
   const d=Math.hypot(fish.x-pos.x,(fish.y-pos.y)*ratio);
   if(d<best){best=d;nearest=fish;}
  }
  if(nearest){
   look={arrived,school:nearest.school,index:nearest.index,start:now,end:now+2.4,at:now,turn:0};
   looks.set(p.id,look);
  }
  if(!look||now>=look.end)return null;
  const fish=nearest??this.shoreFish.find(q=>q.school===look.school&&q.index===look.index);
  if(fish&&Math.hypot(fish.x-pos.x,(fish.y-pos.y)*ratio)<FISH_LOOK_RANGE+.035){
   const turn=Math.max(-1,Math.min(1,(fish.x-pos.x)/.10));
   look.turn+=(turn-look.turn)*(1-Math.exp(-Math.max(0,now-look.at)/.19));
  }else look.end=Math.min(look.end,now+.40);
  look.at=now;
  const u=Math.max(0,Math.min(1,(now-look.start)/.42,(look.end-now)/.40));
  const amount=Math.abs(look.turn)*u*u*(3-2*u);
  return amount>.005?{kind:'medaka',side:Math.sign(look.turn),amount}:null;
 }
 drawLilies(c,w,h){const s=this.state(),W=Forest.World,A=this.assets,tk=Forest.Environment?.timeKey?.(s),t=s.settings.reducedMotion?0:this.phase||0;
  const boat=s.world?.lake?.boat,leaf=A.lily_leaf;
  if(boat&&leaf&&W.liquidLake(s)){const rider=boat.rider&&s.individuals.find(p=>p.id===boat.rider),pose=rider&&this.lilyRidePose(rider);const pos=this.boatPosition(boat),x=pos.x*w,y=pos.y*h;if(pose)globalThis.ForestRegionalArt?.lake?.wake(this,c,s,pos,pose,rider);c.save();c.translate(x,y);c.rotate(.035*Math.sin(t*1.4)+(pose?.leafTilt||0));if(rider&&['neolbi','superbum'].includes(rider.species))c.scale(1.25,1.25);c.drawImage(leaf,-76,-45,152,76);this.rememberSprite(c,'patch','lily-boat',leaf,[-76,-45,152,76]);if(boat.rider){c.strokeStyle='rgba(235,248,244,.62)';c.lineWidth=1;c.beginPath();c.ellipse(0,1,29+Math.sin(t*2)*2,9,0,0,Math.PI);c.stroke();}c.restore();}
  const lilies=s.world?.lake?.lilies??[],stages=this.lilyPaintStages??=new Map(),now=this.phase||0;
  for(const id of stages.keys())if(!lilies.some(l=>l.id===id))stages.delete(id);
  for(const l of lilies){
   let stage=W.lilyStage(s,l);
   if(stage&&stage!=='sink'&&stage!=='wither')this.scenery?.('lakeshore-lily',{x:l.x,y:l.y},13);
   if(stage==='full'||stage==='half'){
    if(tk==='night'||tk==='deep'||s.weather.kind==='rain'&&s.weather.intensity>=.6)stage='bud';
    else if(stage==='full'&&(tk==='dusk'||tk==='dawn'))stage='half';
   }
   const image=A['lily_'+stage];if(!image)continue;
   let prior=stages.get(l.id);
   if(prior?.image!==image){
    prior={image,from:prior?.image,at:now};
    stages.set(l.id,prior);
   }
   const blend=prior.from?gentle((now-prior.at)/1.2):1;
   if(blend===1)prior.from=null;
   let hash=0;
   for(const ch of l.id)hash=(hash*31+ch.charCodeAt(0))>>>0;
   const width=64*(.85+(hash%31)/100);
   const draw=(art,alpha)=>{
    const height=width*art.height/art.width;
    c.globalAlpha=opacity*alpha;
    c.drawImage(art,-width*.5,-height*130/220,width,height);
   };
   c.save();
   const opacity=c.globalAlpha;
   c.translate(l.x*w,l.y*h+Math.sin(t*.8+hash)*.35);
   if(stage==='bud'||stage==='half'||stage==='full'||stage==='leaf')globalThis.ForestRegionalArt?.lake?.pad(this,c,s,l,t,hash,width);
   if(hash&1)c.scale(-1,1);
   if(prior.from)draw(prior.from,1-blend);
   draw(image,blend);
   c.restore();
  }
 }
 thawLakeDusk(floor){
  if(this.thawDusk?.floor===floor)return this.thawDusk.image;
  const water=this.openWater(floor),{width,height}=water;
  const image=ForestEffects.canvas(width,height),c=image.getContext('2d');
  c.drawImage(water,0,0);
  c.globalCompositeOperation='source-atop';
  const warmth=c.createLinearGradient(0,0,0,height);
  warmth.addColorStop(0,'rgba(222,153,110,.21)');
  warmth.addColorStop(.47,'rgba(225,161,114,.54)');
  warmth.addColorStop(1,'rgba(212,159,124,.26)');
  c.fillStyle=warmth;c.fillRect(0,0,width,height);
  this.thawDusk={floor,image};
  return image;
 }
 drawLakeLight(c,w,h,s,includeFloor=false,floor=this.assets.lakeFloor){
  if(typeof ForestEffects==='undefined')return;
  const W=Forest.World,L=W.LAKE;
  const p=this.camera.screen({x:L.cx,y:L.cy}),rx=L.ru*w*this.camera.scale*1.25,ry=L.rv*h*this.camera.scale*1.25;
  if(p.x+rx<0||p.x-rx>this.vw||p.y+ry<0||p.y-ry>this.vh)return;
  if(globalThis.ForestRegionalArt?.lake?.reflect(s))return false;
  const dusk=this.assets.lakeDusk;
  // The dusk painting contributes water color. The land always comes from the current bank.
  const overlay=floor!==this.assets.lakeFloor?()=>this.thawLakeDusk(floor):dusk?()=>this.openWater(dusk):null;
  const ground=includeFloor?this.featherTerrain(floor,true,true):floor;
  return ForestEffects.lakeLight?.(c,s,L,w,h,this.phase,ground,overlay,includeFloor);
 }
 outerLandscape(id,region,w,h,season){
  this.outerFloors??=new Map();
  const key=[id,season,w,h].join(':'),cached=this.outerFloors.get(key);
  if(cached)return cached;
  const pad=LANDSCAPE_OVERLAP;
  const floor=ForestEffects.canvas(Math.ceil(((region.x1-region.x0)*w+2*pad)*.5),Math.ceil(((region.y1-region.y0)*h+2*pad)*.5));
  const c=floor.getContext('2d');
  const tint={spring:'147,165,107',summer:'126,145,100',autumn:'159,141,100',winter:'172,183,187'}[season];
  for(const [x,y,rx,ry,opacity] of OUTER_SCENERY[id].washes){
   c.save();c.translate(((x-region.x0)*w+pad)*.5,((y-region.y0)*h+pad)*.5);c.scale(1,ry/rx);
   const wash=c.createRadialGradient(0,0,0,0,0,rx);
   wash.addColorStop(0,'rgba('+tint+','+opacity+')');wash.addColorStop(1,'rgba('+tint+',0)');
   c.fillStyle=wash;c.fillRect(-rx,-rx,rx*2,rx*2);c.restore();
  }
  this.outerFloors.set(key,floor);
  return floor;
 }
 drawOuterDetails(c,w,h,s,id,season,cal,view,cover,layers){
  const {ferns,stones}=OUTER_SCENERY[id],art=name=>this.seasonPicture(name,season,cal);
  for(const [x,y,i,width,opacity=1] of ferns){
   if(!overlapsView(view,x-.15,y-.18,x+.15,y+.02)||Forest.Shelter.cover(s,{x,y}))continue;
   const fern=art('fern'+i);
   if(!fern)continue;
   const snow=ForestEffects.groundSnowAt(this.groundSnowLayer,{x,y})*cover;
   const exposed=1-gentle((snow-(.11+.59*opacity))/.51);
   const size=width*(1-.24*snow),height=size*fern.height/fern.width*(1-.35*snow);
   this.drawSnowDrift(c,x*w,y*h,width*1.45,snow*opacity);
   const alpha=c.globalAlpha*opacity*exposed;
   plantAt(layers,y,()=>{
    c.save();c.globalAlpha=alpha;
    c.drawImage(fern,x*w-size/2,y*h-height,size,height);c.restore();
   });
  }
  const terrain=art('terrain');
  if(!terrain)return;
  const tileW=terrain.width/3,tileH=terrain.height/2;
  for(const [x,y,row,size,opacity=1] of stones){
   if(!overlapsView(view,x-.08,y-.08,x+.08,y+.03)||Forest.Shelter.cover(s,{x,y}))continue;
   const snow=ForestEffects.groundSnowAt(this.groundSnowLayer,{x,y})*cover;
   this.drawSnowDrift(c,x*w,y*h,size*1.65,snow*opacity);
   c.save();c.globalAlpha*=opacity;
   c.drawImage(terrain,0,row*tileH,tileW,tileH,x*w-size/2,y*h-size*.72,size,size);c.restore();
  }
 }
 drawOuterLand(c,w,h,s,cal,view,details,layers){
  const W=Forest.World;
  if(details||!W.areaOpen(s,'south'))return;
  const cover=cal?.id==='spring'||cal?.id==='winter'?1:seasonAmount(cal,'winter');
  const pad=LANDSCAPE_OVERLAP,id='south',r=W.REGIONS.south;
  if(!overlapsView(view,r.x0-.16,r.y0-.18,r.x1+.16,r.y1+pad/h))return;
  // The live bank in regional-art follows the editable channel.
  const draw=season=>{
   if(OUTER_SCENERY[id].washes.length)c.drawImage(this.outerLandscape(id,r,w,h,season),r.x0*w-pad,r.y0*h-pad,(r.x1-r.x0)*w+2*pad,(r.y1-r.y0)*h+2*pad);
   this.drawOuterDetails(c,w,h,s,id,season,cal,view,cover,layers);
  };
  if(cal?.blend<1){
   c.save();c.globalAlpha*=1-cal.blend;draw(cal.prev);c.restore();
   c.save();c.globalAlpha*=cal.blend;draw(cal.id);c.restore();
  }else draw(cal?.id||'summer');
 }
 drawBambooUnderstory(c,w,h,s,view,layers,stems,rootCovered,fit){
  if(!Forest.World.areaOpen(s,'lower'))return;
  const art=bambooSeasonImage(this.assets.bambooUnderstory,this.cal()?.id,'plants');
  if(!art)return;
  const W=Forest.World,B=Forest.BambooGrove,P=globalThis.ForestBambooPlacement;
  if(!P)return;
  const breeze=this.bambooBreeze(s);
  if(stems)globalThis.ForestRegionalArt?.bamboo?.livingBank?.(this,c,w,h,s,view,layers,stems,rootCovered,breeze,fit);
  const draw=([cell,x,y,width,flip,id,dry=0,stage=2,growth=1])=>{
   const pose=id?null:fit?.({x,y});
   if(!id&&fit&&!pose)return;
   const load=this.groundSnowLayer?ForestEffects.snowLoad(this.groundSnowLayer,{x,y}):0;
   const size=width*w*(pose?.width??1),height=size*(1-.28*dry)*(pose?.height??1)*(1-.45*load);
   if(!overlapsView(view,x-width/2,y-size/h,x+width/2,y+.04)||rootCovered?.({x,y},Boolean(id)))return;
   const span=BAMBOO_UNDERSTORY_CELL;
   const sx=(cell%3)*span,sy=Math.floor(cell/3)*span;
   const sway=this.bambooSway(breeze,{x,y},(1-dry*.36)*1.21)+(pose?.lean||0);
   const imageRect=[-size/2,-height*BAMBOO_UNDERSTORY_ROOT,size,height];
   // Only trim transparent margins on the live pass. Keep the exact original
   // atlas cell, transform and bounds for taps, drying plants and curled tips.
   const frond=id&&W.BambooFerns.is(id)&&stage>0&&stage<4&&
    globalThis.ForestRegionalArt?.south?.fernInk?.(this.assets,this.cal()?.id||'summer').frond?.(
     W.BambooFerns.slot(id),growth,cell===4);
   const bounds=!frond&&this.groveCrop&&!dry&&stage!==0&&fernCells.get(art)?.[cell];
   const group=!id&&!load&&this.clusterFrame?.clearOfFriends(x,y);
   layers.push({at:y,still:true,box:[x-width/2,y-size/h,x+width/2,y+.04],
    cluster:group,
    onReuse:group?()=>this.foliagePick(c,x*w,y*h,flip,sway,imageRect,
     ctx=>ctx.drawImage(art,sx,sy,span,span,...imageRect)):null,
    paintMeadow:(ink=c,root)=>{
    const c=ink;
    if(root){
     this.clusterFrame.plant(c,root,x*w,y*h,flip?-1:1,sway);
     c.drawImage(art,sx,sy,span,span,...imageRect);
     return;
    }
    c.save();c.transform(flip?-1:1,0,-sway,1,x*w,y*h);
    const paint=ctx=>{
     if(stage===0){
      const curl=globalThis.ForestRegionalArt?.south?.fernInk?.(this.assets,this.cal()?.id||'summer').curl;
      if(curl){ctx.drawImage(curl,...imageRect);return;}
     }
     if(frond){
      ctx.drawImage(frond,...imageRect);
      if(dry){
       ctx.save();ctx.globalAlpha*=dry;
       ctx.drawImage(dryFernCell(frond,0,frond.width),...imageRect);ctx.restore();
      }
      return;
     }
     if(dry<=0){ctx.drawImage(art,sx,sy,span,span,...imageRect);return;}
     const tint=dryFernCell(art,cell,span);
     ctx.drawImage(tint,...imageRect);
     if(dry<1){
      ctx.save();ctx.globalAlpha*=1-dry;
      ctx.drawImage(art,sx,sy,span,span,...imageRect);ctx.restore();
     }
    };
    if(bounds&&ink===this.ctx){
     const l=Math.max(sx,bounds[0]-2),t=Math.max(sy,bounds[1]-2);
     const sw=Math.min(sx+span,bounds[2]+2)-l,sh=Math.min(sy+span,bounds[3]+2)-t;
     if(sw>0&&sh>0)c.drawImage(art,l,t,sw,sh,imageRect[0]+(l-sx)*size/span,
      imageRect[1]+(t-sy)*height/span,sw*size/span,sh*height/span);
    }else paint(c);
    if(id)this.rememberPick(c,'patch',id,imageRect,paint);
    else this.rememberPick(c,'bamboo-foliage',null,imageRect,paint);
    if(id&&stage===3&&dry>.35&&!s.settings.reducedMotion&&!this.editing&&!this.paused&&!this.restorePreview){
     const slot=W.BambooFerns.slot(id),phase=Math.min(1,Math.max(0,this.phase-(this.tickAt??this.phase)));
     const t=((s.worldTick+slot*7)%23+phase)/2.8;
     if(t<1){
      const wind=s.weather.wind_dir??0,spread=height*(.14+.64*t);
      c.globalAlpha*=.40*Math.sin(Math.PI*t);
      c.fillStyle='#927647';
      for(let i=0;i<3;i++){
       const offset=(B.hash(slot*5+i)-.5)*height*.40;
       c.fillRect(offset+Math.cos(wind)*spread,-height*(.48+.32*t)+Math.sin(wind)*spread*.3+i*.7,1.1,1.1);
      }
     }
    }
    c.restore();
   }});
  };
  const F=W.BambooFerns,restore=this.restorePreview;
  const ferns=F.drafts(s,this.preview).filter(p=>!p.stored&&!p.dormant);
  if(F.is(restore?.id))ferns.push(restore);
  for(const fern of ferns){
   if(!W.areaContains(s,fern))continue;
   const slot=F.slot(fern.id),stage=F.stage(fern);
   const bitten=fern.regrowAt!==undefined,graze=F.graze(s,fern);
   const width=(.195+(slot%3)*.026)*[.46,.72,1,1,.36,.44][stage]*(1-(bitten?1.5:.63)*graze);
   const dry=stage>=4?1:stage===3?.30+.70*F.dryProgress(fern):0;
   draw([slot%2?0:4,fern.x,fern.y,width,fern.flip,fern.id,dry,stage,(fern.growthAge??F.matureAge)/F.matureAge]);
  }
  if(stems)Forest.WildPlants.groveHerbs(s,stems,draw);
 }
 drawSnowDrift(c,x,y,width,depth){
  const opacity=gentle((depth-.40)/.47);
  if(!opacity)return;
  if(!this.snowDriftInk){
   const image=ForestEffects.canvas(128,48),ink=image.getContext('2d');
   ForestSurfaces.wash(ink,64,27,50,12,'161,180,191',.32,5.4);
   ForestSurfaces.wash(ink,52,19,43,12,'254,253,247',.91,2.2);
   this.snowDriftInk=image;
  }
  c.save();c.globalAlpha*=opacity;
  c.drawImage(this.snowDriftInk,x-width*.47,y-width*.15,width,width*.375);c.restore();
 }
 drawMeadowPlants(c,w,h,s,cal,view,layers){
  const atlas=this.assets.meadowPlants,meadowPlants=globalThis.ForestMeadowSeasons?.meadowPlants;
  if(!atlas||!meadowPlants)return;
  const W=Forest.World,shore=W.areaOpen(s,'lakeshore'),meadow=W.areaOpen(s,'south');
  const winter=seasonAmount(cal,'winter'),thaw=globalThis.ForestSeasonArt?.thawLandscape(cal)??0;
  const cover=cal?.id==='spring'||cal?.id==='winter'?1:winter,size=atlas.width/4;
  const draw=(plant,i,rows)=>{
   const q=Forest.WildPlants.herbPoint(s,(rows===meadowPlants?'field-':'shore-')+i,plant);
   if(!q)return;
   const {x,y}=q,[,,cell,width,height]=plant;
   const visible=overlapsView(view,x-.12,y-.16,x+.12,y+.03);
   const perch=plant===meadowPlants[0]?0:plant===meadowPlants[1]?1:-1;
   const keepPerch=perch>=0&&this.southPerches;
   if((!visible&&!keepPerch)||W.inWater(s,q)||Forest.Shelter.cover(s,q))return;
   const snow=ForestEffects.groundSnowAt(this.groundSnowLayer,q)*cover;
   const opacity=1-gentle((snow-height)/.76);
   const growth=1-.18*thaw;
   const top=width*growth*(1-.42*snow);
   if(keepPerch&&snow<.12){
    this.southPerches[perch]={x:x+([74,69][perch]/128-.5)*width/w,y:y+(79-104)/128*top/h,depth:y};
   }
   if(!visible)return;
   let host;
   // The butterfly rests on a seed head at (48.5, 58) in this painted 128 px tile.
   if(plant===meadowPlants[2]&&snow<.12){
    this.butterflyPerch={x:x+(48.5/128-.5)*width/w,y:y+(58-104)/128*top/h,rootY:y};
    if(this.meadowBrood){
     // Cell 0's two right-hand stalks support the leaf and the silk attachment.
     const point=(u,v)=>({x:x+(u/128-.5)*width/w,y:y+(v-104)/128*top/h});
     const lower=point(92,87),upper=point(108,73),pupa=point(82.5,80.4);
     const angle=Math.atan2((upper.y-lower.y)*h,(upper.x-lower.x)*w);
     this.butterflyHost={blade:{lower,upper,angle},pupa,depth:y};
     host=this.butterflyHost;
    }
    if(this.meadowCricketStart!=null){
     const from={x:x+.26*width/w,y:y+.04*top/h,rootY:y};
     const to={x:x-.23*width/w,y:y-.16*top/h};
     const hide={x:x+.012*width/w,y:y-.12*top/h};
     this.meadowCricketSite=ForestMeadowSeasons.cricketLane(s,from,to,hide);
    }
   }
   plantAt(layers,y,()=>{
    c.save();c.globalAlpha*=opacity*(1-.23*winter);
    // The painted roots sit at 104/128 of the tile; snow buries the stems at that foot.
    c.drawImage(atlas,cell*size,0,size,atlas.height,x*w-width/2,y*h-top*104/128,width,top);
    c.restore();
    if(host)ForestMeadowButterfly.paintHost(c,host,w,h);
    this.drawSnowDrift(c,x*w,y*h,width,Math.max(0,snow-.13));
   });
  };
  if(shore)Forest.WildPlants.SHORE_PLANTS.forEach(draw);
  if(meadow)meadowPlants.forEach(draw);
 }
 treeBlendTile(name,atlas,layers,compact,crown){
  const cache=this.treeSeasonTiles??=new Map(),size=24;
  let total=0,used=0;
  const rounded=layers.map(([tile,alpha])=>{
   total+=alpha;
   const next=Math.round(total*size),weight=(next-used)/size;
   used=next;return [tile,weight];
  });
  const stamp=name+(crown||'')+':'+(compact?'small:':'full:')+rounded.map(([[stage,cell],weight])=>stage+cell+'@'+weight).join(',');
  if(cache.has(stamp)){
   const previous=cache.get(stamp);
   cache.delete(stamp);cache.set(stamp,previous);
   return previous;
  }
  const sw=atlas.width/2,sh=atlas.height/2,w=compact?Math.min(220,sw):sw,h=Math.round(sh*w/sw);
  const tile=ForestEffects.canvas(w,h),ctx=tile.getContext('2d');
  ctx.globalCompositeOperation='lighter';
  for(const [[stage,cell],alpha] of rounded){
   if(alpha<=0)continue;
   const image=cherryCrown(this,crown,this.assets[name+'_'+stage]||atlas,stage,cell);
   ctx.globalAlpha=alpha;
   ctx.drawImage(image,(cell%2)*sw,Math.floor(cell/2)*sh,sw,sh,0,0,w,h);
  }
  if(cache.size>=24)cache.delete(cache.keys().next().value);
  cache.set(stamp,tile);
  return tile;
 }
 growingTreeFrame(atlas,row,layers){
  const sw=atlas.width/6,sh=atlas.height/6;
  if(layers.length===1)return {image:atlas,sx:layers[0][0]*sw,sy:row*sh,sw,sh};
  const cache=this.growingTreeFrames??=new Map(),key=row+':'+layers.flat().join(':');
  if(!cache.has(key)){
   const image=ForestEffects.canvas(sw,sh),c=image.getContext('2d');
   c.globalCompositeOperation='lighter';
   for(const [col,opacity] of layers){
    c.globalAlpha=opacity;
    c.drawImage(atlas,col*sw,row*sh,sw,sh,0,0,sw,sh);
   }
   if(cache.size>=26)cache.delete(cache.keys().next().value);
   cache.set(key,image);
  }
  return {image:cache.get(key),sx:0,sy:0,sw,sh};
 }
 drawTreeBend(c,{image,sx,sy,sw,sh},left,width,height,bend){
  if(!bend){c.drawImage(image,sx,sy,sw,sh,left,-height,width,height);return;}
  // Adjacent bands share the same endpoint and the bend tapers to zero at the roots.
  const bands=this.camera.overview||this.camera.z<.58?3:6;
  for(let i=0;i<bands;i++){
   const f=i/bands,g=(i+1)/bands,dy=(f-1)*height,dh=(g-f)*height;
   const a=bend*(1-f)**1.65,b=bend*(1-g)**1.65,slope=(b-a)/dh;
   c.save();c.transform(1,0,slope,1,a-slope*dy,0);
   c.drawImage(image,sx,sy+sh*f,sw,sh*(g-f),left,dy,width,dh);
   c.restore();
  }
 }
 drawGrowingTree(c,t,w,h,cal,reflection){
  const atlas=this.assets.treeGrowth;if(!atlas)return;
  const T=Forest.Trees,type=T.kind(t.id),stage=T.stage(t),d=T.visual(t),dir=T.direction(t),s=this.state();
  const art=globalThis.ForestSeasonArt,wind=globalThis.ForestTreeWind;
  const season=cal?.id??'spring',typeRow={cherry:0,zelkova:2,willow:4}[type];
  const colors={spring:0,summer:1,autumn:2,winter:3};
  const blend=cal?.blend??1,cover=art?.snow(s)??0,amounts=new Map();
  const add=(col,weight)=>{if(weight>0)amounts.set(col,(amounts.get(col)||0)+weight);};
  const winter=amount=>{
   const snow=art?.ease((cover-.05)/.50)??0;
   add(3,amount*(1-snow));add(4,amount*snow);
  };
  const paint=(key,amount)=>{
   if(key==='winter')winter(amount);
   else if(key==='spring'&&type==='cherry'){
    const thaw=art?.springBloom(s)??1;
    const into=cal?.into??1600;
    const flower=stage===1&&season==='spring'?(art?.ease((into-150)/680)??1)*(1-(art?.ease((into-2850)/750)??0)):0;
    winter(amount*(1-thaw));add(0,amount*thaw*(1-flower));add(5,amount*thaw*flower);
   }else add(colors[key],amount);
  };
  if(blend<1)paint(cal.prev,1-blend);
  paint(season,blend);
  const ink=art?.treeInk([...amounts],col=>col===3||col===4?'bare':'leafy')??[...amounts];
  const layers=ink.map(([col,weight])=>[col,Math.round(weight*12)]).filter(([,weight])=>weight>0);
  const total=layers.reduce((sum,[,weight])=>sum+weight,0);
  const {image,sx,sy,sw,sh}=this.growingTreeFrame(atlas,typeRow+stage,layers.map(([col,weight])=>[col,weight/total]));
  const width=d.width*w,height=d.height*h,left=-d.anchor*width;
  const bend=s.settings.reducedMotion||this.editing||this.preview?.[t.id]?0:wind?.growingTip({
   wind:s.weather.wind,bearing:s.weather.wind_dir||0,phase:this.phase||0,x:t.x*w,y:t.y*h,height,facing:dir,stage,seed:T.number(t.id)
  })??0;
  c.save();
  if(reflection){
   const L=Forest.World.LAKE;
   c.translate((t.x+(L.cx-t.x)*.27)*w,(t.y+(L.cy-t.y)*.43)*h);
   c.scale(dir,-.38);c.globalAlpha*=.17;
  }else{c.translate(t.x*w,t.y*h);c.scale(dir,1);}
  if(d.sweep)c.transform(1,0,-d.sweep*width/height,1,-d.sweep*width*.046,0);
  if(!reflection)this.rememberSprite(c,'patch',t.id,image,[left,-height,width,height],[sx,sy,sw,sh]);
  this.drawTreeBend(c,{image,sx,sy,sw,sh},left,width,height,bend);
  c.restore();
 }
 drawTreeArt(c,t,w,h,cal,reflection=false){
  const s=this.state(),T=Forest.Trees;
  if(t.growthAge===undefined||s.settings.reducedMotion||this.editing||this.inspector||!this.assets.treeGrowth){
   this.treeStageChanges?.delete(t.id);
   this.paintTreeArt(c,t,w,h,cal,reflection);return;
  }
  const stage=T.stage(t),time=this.phase||0,changes=this.treeStageChanges??=new Map();
  let entry=changes.get(t.id);
  if(!entry||entry.world!==s.deviceId||entry.stage>stage){
   entry={stage,world:s.deviceId,tick:s.worldTick};changes.set(t.id,entry);
  }
  if(entry.stage!==stage){
   const oldAge=stage===1?T.YOUNG_AGE-1:T.MATURE_AGE-1;
   const animate=stage===entry.stage+1&&s.worldTick<=entry.tick+8;
   entry={stage,world:s.deviceId,started:time,previous:animate?{...t,growthAge:oldAge}:null};
   changes.set(t.id,entry);
  }
  entry.tick=s.worldTick;
  if(entry.previous){
   const p=Math.min(1,Math.max(0,(time-entry.started)/1.35));
   if(p<1){
    this.blendTreeGrowth(c,entry.previous,t,w,h,cal,reflection,p*p*(3-2*p));return;
   }
   delete entry.previous;
  }
  this.paintTreeArt(c,t,w,h,cal,reflection);
 }
 blendTreeGrowth(c,previous,t,w,h,cal,reflection,amount){
  if(!amount){this.paintTreeArt(c,previous,w,h,cal,reflection);return;}
  const T=Forest.Trees,d=T.visual(t),L=Forest.World.LAKE,dir=T.direction(t);
  const width=d.width*w,height=d.height*h;
  const cx=(reflection?t.x+(L.cx-t.x)*.27:t.x)*w,cy=(reflection?t.y+(L.cy-t.y)*.43:t.y)*h;
  const left=cx-width*(dir>0?d.anchor:1-d.anchor)-width*.23-4;
  const top=cy-(reflection?height*.16:height*1.15)-4;
  const sw=Math.ceil(width*1.46+8),sh=Math.ceil(height*1.37+8);
  const tile=this.growingTreeBlend??=ForestEffects.canvas(576,320),ctx=tile.getContext('2d');
  ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,sw,sh);
  ctx.setTransform(1,0,0,1,-left,-top);
  // Blend premultiplied ink off the world canvas so the common trunk stays solid.
  ctx.globalCompositeOperation='lighter';
  ctx.globalAlpha=1-amount;this.paintTreeArt(ctx,previous,w,h,cal,reflection);
  ctx.globalAlpha=amount;this.paintTreeArt(ctx,t,w,h,cal,reflection);
  c.drawImage(tile,0,0,sw,sh,left,top,sw,sh);
 }
 paintTreeArt(c,t,w,h,cal,reflection){
  const T=Forest.Trees;
  if(T.stage(t)<2&&this.assets.treeGrowth){this.drawGrowingTree(c,t,w,h,cal,reflection);return;}
  const type=T.kind(t.id),d=T.stage(t)===2?T.visual(t):T.data(t),name=type+'Seasons',atlas=this.assets[name];
  if(!atlas)return;
  const crown=d.sweep&&!d.planted&&t.id;
  const tw=atlas.width/2,th=atlas.height/2,dir=T.direction(t),s=this.state();
  const windModule=globalThis.ForestTreeWind,art=globalThis.ForestSeasonArt;
  const compact=this.camera.overview||this.camera.z<.58;
  const phases=art?.treeFrames(cal,t.id,art.snow(s),cal?.id==='spring'?art.springBloom(s):1);
  // Cherry sheets share a registered root. Composite them into a single tile
  // before bending, so the new leaves develop through the seasonal blend.
  const changingCherry=type==='cherry'&&phases?.length>1&&
   art.treeOutline(phases[0][0])!==art.treeOutline(phases[1][0]);
  const staged=changingCherry?phases:phases&&art.treeInk(phases);
  const slot=id=>Math.max(0,Forest.Environment.SEASONS.indexOf(id));
  const layers=staged??(cal?.blend<1?[[['main',slot(cal.prev)],1-cal.blend],[['main',slot(cal.id)],cal.blend]]:
   [[['main',slot(cal?.id)],1]]);
  const strongest=layers.reduce((best,entry)=>entry[1]>=best[1]?entry:best);
  const wind=windModule?.band(s.weather.wind)&&!s.settings.reducedMotion&&!this.editing&&!this.preview?.[t.id]
   ?{type,wind:s.weather.wind,bearing:s.weather.wind_dir||0,phase:this.phase,
     x:t.x*w,y:t.y*h,width:d.width*w,height:d.height*h,anchor:d.anchor,facing:dir,compact}
   :null;
  const breeze=wind?windModule.breezeShear(wind):0;
  c.save();
  if(reflection){
   const L=Forest.World.LAKE;
   c.translate((t.x+(L.cx-t.x)*.27)*w,(t.y+(L.cy-t.y)*.43)*h);
   c.scale(dir,-.38);c.globalAlpha*=.17;
  }else{c.translate(t.x*w,t.y*h);c.scale(dir,1);}
  const width=d.width*w,height=d.height*h;
  // Branches, pick mask, wind frames and blooms inherit one root transform.
  if(d.sweep)c.transform(1,d.rise*height/width,-d.sweep*width/height,1,-d.sweep*width*.046,0);
  if(!reflection&&this.drawingPicks){
   const [[stage,cell]]=strongest,image=cherryCrown(this,crown,this.assets[name+'_'+stage]||atlas,stage,cell);
   c.save();
   const shear=wind?breeze+windModule.distantShear({...wind,cell}):0;
   if(shear)c.transform(1,0,shear,1,0,0);
   this.rememberSprite(c,'patch',t.id,image,[-d.anchor*width,-height,width,height],[(cell%2)*tw,Math.floor(cell/2)*th,tw,th]);
   c.restore();
  }
  if(type==='cherry'&&!reflection)c.globalAlpha*=1-(crown?.063:.15)*(globalThis.ForestRegionalArt?.south?.distance?.(t)??0);
  const drawLayers=(target,paints=layers)=>{
   for(const entry of paints){
    const [[stage,cell],alpha]=entry;
    if(!alpha)continue;
    const source=this.assets[name+'_'+stage]||atlas;
    const frame=cherryCrown(this,crown,source,stage,cell);
    const closeBlend=!compact&&paints.length>1;
    const prepare=staged?paints.length===1||entry===strongest:!closeBlend||cell===slot(cal.id);
    const pose=wind&&{...wind,cell,stage:frame!==source?stage+':'+crown:source===atlas?'main':stage,prepare,nativeOnly:closeBlend};
    target.save();target.globalAlpha*=alpha;
    if(breeze)target.transform(1,0,breeze,1,0,0);
    const sways=pose&&(this.treeWind??=windModule.create()).draw(target,frame,pose);
    if(!sways){
     const shear=pose?windModule.distantShear(pose):0;
     if(shear)target.transform(1,0,shear,1,0,0);
     target.drawImage(frame,(cell%2)*tw,Math.floor(cell/2)*th,tw,th,-d.anchor*width,-height,width,height);
    }
    target.restore();
   }
  };
  const sharedBranches=staged&&art.treeOutline(strongest[0])===3;
  const canWarp=wind&&windModule.band(wind.wind)>=28&&typeof Worker==='function'&&typeof createImageBitmap==='function';
  let crownBreeze=breeze;
  if(changingCherry||sharedBranches&&(wind||layers.length>1)){
   // Bend the already composited branches and leaves together at every bloom or snow weight.
   const image=this.treeBlendTile(name,atlas,layers,compact,crown);
   const shear=wind?windModule.distantShear({...wind,cell:3}):0;
   const bend=wind&&windModule.band(wind.wind)>=28
    ?windModule.growingTip({...wind,stage:1,seed:T.number(t.id)})*({willow:.9,zelkova:.52,cherry:.68}[type]):0;
   if(breeze||shear)c.transform(1,0,breeze+shear,1,0,0);
   crownBreeze=0; // The blossom pass inherits this transform.
   this.drawTreeBend(c,{image,sx:0,sy:0,sw:image.width,sh:image.height},-d.anchor*width,width,height,bend);
  }else if(staged&&layers.length>1&&canWarp){
   // Use one complete drawing under the moving crown, never a worker pose plus a static ghost.
   drawLayers(c,[[strongest[0],1]]);
  }else if(staged&&layers.length>1){
   const [[stage,cell],alpha]=strongest;
   const shear=wind?windModule.distantShear({...wind,cell}):0;
   if(breeze||shear)c.transform(1,0,breeze+shear,1,0,0);
   crownBreeze=0; // The blossom pass inherits this transform.
   // The blend uses 24 ink steps. If even the combined remainder is
   // below half a step the tile is an exact copy of the original cell.
   // Avoid a second canvas source and its sync on the last spring frames.
   if(!compact&&alpha>1-1/48){
    const source=cherryCrown(this,crown,this.assets[name+'_'+stage]||atlas,stage,cell);
    c.drawImage(source,(cell%2)*tw,Math.floor(cell/2)*th,tw,th,-d.anchor*width,-height,width,height);
   }else c.drawImage(this.treeBlendTile(name,atlas,layers,compact,crown),-d.anchor*width,-height,width,height);
  }else drawLayers(c);
  if(!reflection&&type==='willow'&&!compact)globalThis.ForestRegionalArt?.lake?.branches(this,c,s,cal,width,height,d.anchor,t);
  if(type==='cherry'&&!reflection)globalThis.ForestRegionalArt?.south?.crown(this,c,s,t,cal,d,width,height,crownBreeze);
  c.restore();
 }
 shoreBirdBranchShift(branch,s,cal){
  const wind=globalThis.ForestTreeWind,art=globalThis.ForestSeasonArt;
  if(!branch||s.settings.reducedMotion||!wind?.band(s.weather.wind))return 0;
  const tree=branch.tree,T=Forest.Trees,shape=T.visual(tree),facing=T.direction(tree);
  const frames=art?.treeFrames(cal,tree.id,art.snow(s),cal?.id==='spring'?art.springBloom(s):1);
  const staged=frames&&art.treeInk(frames);
  const strongest=staged?.reduce((best,entry)=>entry[1]>=best[1]?entry:best);
  const cell=strongest?(art.treeOutline(strongest[0])===3?3:strongest[0][1]):
   Math.max(0,Forest.Environment.SEASONS.indexOf(cal?.id));
  const pose={type:T.kind(tree.id),cell,facing,wind:s.weather.wind,bearing:s.weather.wind_dir||0,phase:this.phase,
   x:tree.x*this.w,y:tree.y*this.h,width:shape.width*this.w,height:shape.height*this.h};
  const shear=wind.breezeShear(pose)+wind.distantShear(pose);
  return facing*shear*(branch.y-tree.y)*this.h/this.w;
 }
 drawSporeSac(c,p,stage,release,anchor){
  const art=this.assets.sporeCapsules;
  if(!art)return;
  const [x,y,rigWidth,tilt,fit]=SPORE_SAC_CROWN[p.species]||SPORE_SAC_CROWN.ridley;
  const scale=anchor?.scale??1,width=rigWidth/scale,height=width*80/96*fit;
  c.save();
  c.translate(anchor?.x??x,anchor?.y??y);
  if(p.species==='madi'){
   // This pass sits below the forward hood. Its lower edge hides the stem root.
   const rise=(191+146*(anchor?.hoodReveal??0))/scale;
   c.strokeStyle='#86824e';c.lineWidth=28/scale;c.lineCap='round';
   c.beginPath();c.moveTo(0,-rise+12/scale);c.quadraticCurveTo(-18/scale,-rise*.39,9/scale,26/scale);c.stroke();
   c.translate(0,-rise);
  }
  c.rotate(tilt);
  const left=-width*87/96,top=-height*76/80;
  if(anchor?.part){
   const split=top+height*.80;
   c.beginPath();
   if(anchor.part==='base')c.rect(left,split,width,height*.20);
   else c.rect(left,top,width,height*.80);
   c.clip();
  }
  c.drawImage(art,stage*96,0,96,80,left,top,width,height);
  const dim=c.canvas===this.dimBuf?this.dimOrigin:null;
  if(release&&!release.start&&anchor?.part!=='base'&&(c===this.ctx||dim)){
   const m=c.getTransform(),d=this.canvas.width/this.vw;
   const px=left+width*.16,py=top+height*.28;
   release.start=this.camera.world((m.a*px+m.c*py+m.e+(dim?.x??0))/d,(m.b*px+m.d*py+m.f+(dim?.y??0))/d);
  }
  c.restore();
 }
 prepareSporeReleases(s){
  const fraction=Math.max(0,Math.min(1,this.phase-(this.tickAt??this.phase)));
  const next=new Map();
  for(const event of s.events??[]){
   const age=s.worldTick+fraction-event.tick;
   if(event.type!=='spore'||event.tick<=(this.silentTick??-1)||age<0||age>=SPORE_VISUAL_SECONDS)continue;
   const previous=this.sporeReleases?.get(event.individual);
   const pet=s.individuals.find(p=>p.id===event.individual);
   if(!pet)continue;
   if(previous?.id===event.id){
    next.set(pet.id,{...previous,age,stored:pet.sporeStored});
    continue;
   }
   const site=event.sporeSite??pet;
   const tree=Forest.Trees.active(s).find(t=>t.id===(site.tree??pet.perchTree));
   const landing=this.sporeLanding(s,site,tree);
   // Manual welcomes have no rooted record. Match the child in this release only.
   const child=s.individuals.find(q=>q.parentId===pet.id&&s.events.some(e=>e.tick===event.tick&&
    e.individual===q.id&&(e.type==='welcome'||e.type==='sprout')));
   next.set(pet.id,{childId:child?.id,id:event.id,petId:pet.id,age,site,landing,start:null,stored:pet.sporeStored});
  }
  this.sporeReleases=next;
 }
 paintSporeReleases(c,s){
  for(const release of this.sporeReleases?.values()??[]){
   const {age,site,landing,start,stored}=release;
   const x=landing.x*this.w,y=landing.y*this.h;
   if(age<2.5&&!s.settings.reducedMotion){
    c.save();
    const alpha=c.globalAlpha;
    const from=start??{x:site.x-12/this.w,y:site.y-25/this.h};
    const a=from.x*this.w,b=from.y*this.h;
    for(let i=0;i<24;i++){
     const n=(i*67+11)%113/113,r=(i*47+19)%127/127,t=(age-i*.045)/(1.27+r*.68);
     if(t<0||t>1)continue;
     const scatter=Math.sin(Math.PI*t);
     c.globalAlpha=alpha*(.21+n*.19)*scatter;
     c.fillStyle=i%3?'#b18a59':'#ead0a0';
     c.beginPath();c.ellipse(a+(x-a)*t+(n-.5)*14*scatter,b+(y-b)*t-8*scatter+(r-.5)*13*scatter,
      .47+n*.63,.39+r*.36,0,0,Math.PI*2);c.fill();
    }
    c.restore();
   }
   if(!this.inspector&&!this.editing){
    // A cue belongs to a single real event. Missing a beat never queues it for a later visit.
    const cue=age<.32?'sporeOpen':stored?null:age>=1.9&&age<2.24?'sporeLand':
     age>=3.2&&age<3.55?'firstLeaf':null;
    if(cue&&release.cue!==cue){
     release.cue=cue;
     this.onMarker?.('spore:'+release.id+':'+cue,cue,undefined,
      {level:.71,position:cue==='sporeOpen'?(start??site):landing});
    }
   }
   if(stored||age<1.9)continue;
   const still=s.settings.reducedMotion;
   const root=still?1:gentle((age-1.9)/.73);
   const stem=still?1:gentle((age-2.28)/.95);
   const unfold=still?1:gentle((age-2.96)/1.04);
   // 새싹으로 남는 포자(SRS v2.40)는 사라지지 않고 paintSprouts가 그대로 이어 그린다.
   const child=s.individuals.find(q=>q.id===release.childId)??s.individuals.find(q=>q.sprout&&!q.active&&q.parentId===release.petId&&q.sprout.at>=s.worldTick-SPORE_VISUAL_SECONDS-1);
   const stays=Forest.Recruitment.isSprout(child);
   this.paintSprout(c,x,y,root,stem,unfold,stays?1:Math.min(1,(SPORE_VISUAL_SECONDS-age)/1.15),child);
  }
 }
 // Rooted stages follow the same clock as the sprout card, including after loading.
 paintSprouts(c,s,layers){
  const R=Forest.Recruitment,counts=new Map();
  const fraction=Math.max(0,Math.min(1,this.phase-(this.tickAt??this.phase)));
  for(const p of s.individuals){
   if(!R.isSprout(p))continue;
   const site=R.sproutSite(s,Forest.Trees,p),n=counts.get(site.tree?.id??p.id)??0;
   counts.set(site.tree?.id??p.id,n+1);
   const age=s.worldTick+fraction-p.sprout.at;
   // 떨어지는 연출이 도는 동안에는 그쪽이 그린다(같은 자리, 같은 그림).
   if(age<SPORE_VISUAL_SECONDS&&[...this.sporeReleases?.values()??[]].some(r=>r.petId===p.parentId))continue;
   const landing=this.sporeLanding(s,site,site.tree);
   const grown=Math.max(0,Math.min(1,age/R.SPROUT_TICKS));
   const foot=landing.y+(n%2)*2/this.h,px=landing.x*this.w+n*7,py=foot*this.h;
   const camera=this.camera;
   if(camera&&this.vw&&this.vh){
    const x=camera.tx+px*camera.scale,y=camera.ty+py*camera.scale,r=22*camera.scale+7;
    if(x< -r||x>this.vw+r||y< -r||y>this.vh+2*r)continue;
   }
   plantAt(layers,foot,()=>this.paintSprout(c,px,py,1,1,1,1,p,grown));
  }
 }
 sporeLanding(s,site,tree){
  const bark=tree??site;
  const log=globalThis.ForestCreekNeighbors.sites(s).find(q=>q.id==='creek-moss-log'&&Math.hypot(q.x-bark.x,1.6*(q.y-bark.y))<.28);
  return log?{x:log.x-12/this.w,y:log.y-11/this.h}:{x:bark.x-11/this.w,y:bark.y+2/this.h};
 }
 paintSprout(c,x,y,root,stem,unfold,alpha,pet,grown=0){
   if(!root||!alpha)return;
   const stage=grown<1/3?0:grown<2/3?1:2;
   const image=globalThis.ForestCoatArt.sprout(pet??{species:'ridley'},stage);
   // Full opening and the first rooted frame have exactly the same foot and scale.
   const size=(33+7*grown)*(.18*root+.58*stem+.24*unfold);
   c.save();c.translate(x,y);c.globalAlpha*=alpha*root;
   if(Forest.Recruitment.isSprout(pet)&&stem>.35&&!this.editing&&this.drawingPicks){
    const r=Math.max(9,Math.min(18,11/this.camera.scale));
    const rx=Math.max(r,size*(stage===0?.2:stage===1?.38:.46)),ry=Math.max(r,size*(stage===0?.25:.4));
    const cy=-size*(stage===0?.26:.4);
    this.rememberPick(c,'sprout','sprout:'+pet.id,[-rx,cy-ry,2*rx,2*ry],probe=>{
     probe.beginPath();probe.ellipse(0,cy,rx,ry,0,0,Math.PI*2);probe.fill();
    });
   }
   c.drawImage(image,-size*.5,-size*.84,size,size*.9);
   c.restore();
 }
 drawPerchSphagnum(c,p,amount){
  const art=this.assets.cherrySphagnum;
  if(!art)return;
  const [x,y,w,h]=PERCH_COVER[p.species]||PERCH_COVER.ridley;
  const scale=1254/48,spread=.42+.58*amount,rise=.26+.74*amount;
  c.save();
  c.globalAlpha*=amount;
  // Wrap up from the feet within the same rig frame as the face and foliage.
  c.drawImage(art,627+x*spread*scale,1065.9+(y+(1-rise)*h)*scale,w*spread*scale,h*rise*scale);
  c.restore();
 }
 treeShadow(type,lit=false){
  this.treeShadows??={};
  const key=lit?type+'-lit':type;
  if(this.treeShadows[key])return this.treeShadows[key];
  const profile=TREE_SHADOWS[type],image=document.createElement('canvas');
  image.width=144;image.height=88;
  const g=image.getContext('2d');
  if(lit){
   g.drawImage(this.treeShadow(type),0,0);
   globalThis.ForestSeasonalLight.canopyLight(g,type,0,.58,true);
   return (this.treeShadows[key]=image);
  }
  const pixels=g.createImageData(image.width,image.height);
  const smooth=v=>{const t=Math.max(0,Math.min(1,v));return t*t*(3-2*t);};
  for(let y=0;y<image.height;y++)for(let x=0;x<image.width;x++){
   const u=x/(image.width-1),v=y/(image.height-1);
   let density=0;
   for(const [cx,cy,rx,ry,a] of profile.crown)density+=a*Math.exp(-.5*(((u-cx)/rx)**2+((v-cy)/ry)**2));
   const edge=smooth(u/.24)*smooth((1-u)/.24)*smooth(v/.29)*smooth((1-v)/.29);
   const wash=.94+.06*Math.sin(u*13+v*8)*Math.cos(u*9-v*7);
   pixels.data.set([101,93,73,255*profile.opacity*Math.min(1,density*.86)*edge*wash],(y*image.width+x)*4);
  }
  g.putImageData(pixels,0,0);
  return (this.treeShadows[key]=image);
 }
 treeRootWash(id,seed){
  this.treeRoots??=new Map();
  if(this.treeRoots.has(id))return this.treeRoots.get(id);
  const image=document.createElement('canvas');image.width=80;image.height=48;
  // Same wash shape, rasterized once at the trunk instead of rebuilding a path every frame.
  ForestSurfaces.wash(image.getContext('2d'),40,24,32,19.2,'110,99,82',1,seed);
  this.treeRoots.set(id,image);
  return image;
 }
 drawTreeGround(c,s,trees,w,h,cal,view){
  if(!trees.length)return;
  const T=Forest.Trees,art=globalThis.ForestSeasonArt;
  const leaves=art&&Number.isFinite(cal?.into)?art.style(cal,'shade'):
   cal?T.leafiness(cal.id)*cal.blend+T.leafiness(cal.prev)*(1-cal.blend):.8;
  const solar=Forest.Environment.solar(s),L=globalThis.ForestSeasonalLight;
  const light=L&&cal?L.treeProfile(s,cal,this.phase||0):null;
  const contrast=.15+.85*(light?.lunar?light.sun*2:solar.direct);
  const castX=solar.cast*.10*solar.direct;
  for(const t of trees){
   const type=T.kind(t.id),trunk=T.trunk(t),x=t.x*w,y=t.y*h;
   const maturity=T.coverScale(t),stage=T.stage(t),facing=T.direction(t);
   const shape=T.visual(t),width=shape.width*w,height=shape.height*h;
   const root=L?.treeFoot?.(type,x,y,width,height,shape.anchor,facing,stage,cal);
   const sxRange=shape.width+Math.abs(light?.cast??solar.cast)*height/w;
   const rootAtlas=stage===2?this.assets[type+'Seasons']:this.assets.treeGrowth;
   if(light&&rootAtlas){
    if(overlapsView(view,t.x-sxRange,t.y-.06,t.x+sxRange,t.y+.46*shape.height)){
     // All ages cast from the same root as the seasonal artwork.
     L.project(this,c,light,cal,type,x,y,width,height,shape.anchor,facing,s,
      light.sun*(.20+.29*leaves)*maturity,root,shape,
      shape.sweep&&!shape.planted?cell=>cherryCrown(this,t.id,this.assets.cherrySeasons,'main',cell):null,T.number(t.id));
    }
   }else{
    const p=T.canopy(t);
    const shadeScale=type==='zelkova'?2:1;
    const rx=stage===2?p.rx*shadeScale:shape.width*.55;
    const ry=stage===2?p.ry*shadeScale:shape.height*.26;
    const sx=stage===2?p.x+castX:((root?.x??x)+solar.cast*height*.26)/w;
    const sy=stage===2?p.y-.010:(root?.y??y)/h+ry*.55;
    const drift=stage<2?shape.height*h/w*.07:0;
    if(overlapsView(view,sx-rx-drift,sy-ry,sx+rx+drift,sy+ry)){
     const youngSun=stage<2&&solar.direct>.01&&leaves>.22&&!!L?.canopyLight;
     const pose=youngSun&&!this.editing&&!this.preview?.[t.id]&&light?.wind>5&&globalThis.ForestTreeWind?
      {wind:light.wind,bearing:s.weather.wind_dir||0,phase:light.time,x,y,height,facing,stage,seed:T.number(t.id)}:null;
     const bend=pose?globalThis.ForestTreeWind.growingTip(pose):0;
     c.save();c.globalAlpha*=leaves*contrast*.63*maturity;
     c.translate(sx*w+facing*bend*.55,sy*h);c.scale(facing,1);
     const tile=this.treeShadow(type,youngSun);
     if(pose)L.drawShade(c,tile,-rx*w,-ry*h,rx*2*w,ry*2*h,this.camera,pose,pose.seed);
     else c.drawImage(tile,-rx*w,-ry*h,rx*2*w,ry*2*h);
     c.restore();
    }
   }
   if(!overlapsView(view,t.x-.16,t.y-.07,t.x+.16,t.y+.035))continue;
   if(root)L.treeContact(c,root,width,height,contrast,rootAtlas,facing,cal,shape);
   else{
    const rootW=trunk.rx*w*1.19*maturity,rootH=trunk.ry*h*.53*maturity;
    c.save();c.globalAlpha*=.075+.075*contrast;
    c.drawImage(this.treeRootWash(t.id,T.number(t.id)*2.4),x-rootW,y-rootH,rootW*2,rootH*2);
    c.restore();
   }
  }
 }
 lakeOutline(){
  const W=Forest.World,L=W.LAKE;
  return this.treeWaterEdge??=Array.from({length:96},(_,i)=>{
   const a=i*Math.PI/48,dx=Math.cos(a)*L.ru,dy=Math.sin(a)*L.rv;
   let lo=.8,hi=1.2;
   for(let j=0;j<9;j++){
    const r=(lo+hi)/2;
    if(W.waterD(L.cx+dx*r,L.cy+dy*r)<L.edge-.01)lo=r;else hi=r;
   }
   return {x:L.cx+dx*lo,y:L.cy+dy*lo};
  });
 }
 clipLakeLand(c,s,w,h,b=Forest.World.bounds(s)){
  if(!Forest.World.areaOpen(s,'lakeshore'))return;
  // 1.3.221: 호수 둘레(96점)는 늘 같은 모양이다. 한 번 만들어 두고 오려 낼 때 그대로 쓴다.
  const trace=g=>{g.rect(b.x0*w,b.y0*h,(b.x1-b.x0)*w,(b.y1-b.y0)*h);this.lakeOutline().forEach((q,i)=>i?g.lineTo(q.x*w,q.y*h):g.moveTo(q.x*w,q.y*h));g.closePath();};
  const Path=globalThis.ForestSurfaces?.pathType?.();
  if(!Path){c.beginPath();trace(c);c.clip('evenodd');return;}
  const key=b.x0+'|'+b.y0+'|'+b.x1+'|'+b.y1+'|'+w+'|'+h,memo=this.lakeLandClip;
  let path=memo?.key===key&&memo.edge===this.lakeOutline()?memo.path:null;
  if(!path){path=new Path();trace(path);this.lakeLandClip={key,edge:this.lakeOutline(),path};}
  c.clip(path,'evenodd');
 }
 /* 1.3.103 (user: "물에 비친 나무 그림자 하나도 안 맞음. 이렇게 할거면 걍 지우는 게 나음"): 호수에 비치던
    수양버들 그림자를 없앴다. 물 안쪽으로 잘라 내려고 호수 가운데 쪽으로 밀어 둔 그림이라 나무 밑동과 어긋날
    수밖에 없었다. 빗물 웅덩이의 반영은 그대로 둔다(웅덩이 바로 곁의 나무를 비춘다). */
 // Taps, footsteps and drawing share the same edited roots.
 mossPlants(s){
  const draft=this.editing||this.facilityPreview||this.restorePreview||this.shopPreview||
   this.objectExpansionPreview||this.decorRestoreBatch||this.moduleBatch||this.streamPreview?.active||this.streamPreview?.mode==='path'||
   Object.keys(this.preview??{}).length;
  const W=Forest.World,open=[...(s.world?.regions??[]),W.areaOpen(s,'lower'),W.areaOpen(s,'creek')].join(',');
  const cached=this.grassGround;
  if(!draft&&cached?.layout===s.layoutRevision&&cached.open===open&&cached.world===s.deviceId&&
     cached.created===s.createdAt)return cached;
  const bounds=W.travelBounds(s),blocks=this.groundBlocks(s,bounds);
  const sites=Forest.WildPlants.FOOTPATH_GRASS.flatMap((plant,i)=>{
   const root=Forest.WildPlants.herbPoint(s,'path-'+i,plant);
   if(!root)return [];
   const {x,y}=root,[,,fern,width]=plant;
   if(!W.inside(s,root,bounds)||W.inWater(s,root))return [];
   const fit=this.groundFit(root,blocks);
   if(!fit)return [];
   // Keep the resting pose straight when the tip would move less than a
   // tenth of a world pixel. Footsteps and wind still use the full bend.
   if(Math.abs(fit.lean)*width<.1)fit.lean=0;
   return [{i,x,y,fern,width,fit}];
  });
  const ferns=Forest.SouthFerns.mossRoots(s,blocks,q=>this.groundFit(q,blocks));
  // Lean away from the nearest crown without moving either foot.
  for(const p of ferns)if(p.fit){
   const tilt=((p.key*31%19)/18-.5)*.34;
   let push=0;
   for(const q of ferns)if(q!==p&&q.fit){
    const d=Math.hypot(p.x-q.x,(p.y-q.y)*1.6);
    if(d<.17)push+=Math.sign(p.x-q.x)*(.17-d);
   }
   p.fit.lean+=Math.max(-.23,Math.min(.23,tilt+push));
  }
  const result={layout:s.layoutRevision,open,world:s.deviceId,created:s.createdAt,sites,
   blocks,sprigs:Forest.WildPlants.sprigs(s,blocks,this.streamPreview),ferns:ferns.filter(p=>p.fit)};
  if(!draft)this.grassGround=result;
  return result;
 }
 grassSites(s){return this.mossPlants(s).sites;}
 grassContacts(s,sites,cache='footpathGrass',reach=GRASS_TOUCH,view){
  const frame=this[cache];
  if(frame?.tick===s.worldTick&&frame.sites===sites)return frame.events;
  const at=this.tickAt??this.phase;
  const events=new Map();
  if(frame?.tick===s.worldTick-1&&frame.sites===sites){
   for(const [i,hits] of frame.events){
    const live=hits.filter(h=>at-h.start<GRASS_RECOVERY);
    if(live.length)events.set(i,live);
   }
  }
  const ratio=Forest.Space.ASPECT,lake=s.world?.lake;
  for(const p of s.individuals){
   const m=p.motion;
   const released=p.lastObject;
   if(!p.active||p.mounted||this.carry?.id===p.id||p.id===lake?.boat?.rider||lake?.swim?.ids.includes(p.id)||
      m?.tick!==s.worldTick||!m.distance||!(m.path?.length>1)||!GROUND_STEPS.has(m.kind)||
      released?.tick===s.worldTick&&released.kind==='rest'&&Forest.Objects.kindOf(released.object)==='crevice')continue;
   if(view&&!overlapsView(view,p.x-m.distance-.08,p.y-m.distance-.15,p.x+m.distance+.08,p.y+m.distance+.10))continue;
   let elapsed=0;
   for(let j=1;j<m.path.length;j++){
    const a=m.path[j-1],b=m.path[j],dx=b.x-a.x,dy=(b.y-a.y)*ratio,len=Math.hypot(dx,dy);
    if(!len)continue;
    for(const {i,x,y} of sites){
     if(x<Math.min(a.x,b.x)-reach||x>Math.max(a.x,b.x)+reach||
        y<Math.min(a.y,b.y)-reach/ratio||y>Math.max(a.y,b.y)+reach/ratio)continue;
     const u=Math.max(0,Math.min(1,((x-a.x)*dx+(y-a.y)*ratio*dy)/(len*len)));
     const gap=Math.hypot(x-a.x-dx*u,(y-a.y)*ratio-dy*u);
     if(gap>=reach)continue;
     if(view&&!overlapsView(view,x-.13,y-.12,x+.13,y+.025))continue;
     const start=at+(elapsed+len*u)/m.distance*(m.duration||1);
     const side=Math.abs(dx)>len*.23?Math.sign(dx):Math.sign(x-a.x-dx*u)||1;
     const hits=events.get(i)??[];
     const strength=(1-gap/reach)*.64;
     if(hits.some(h=>h.id===p.id&&Math.abs(h.start-start)<.26))continue;
     events.set(i,[...hits,{id:p.id,start,side,strength}].slice(-4));
    }
    elapsed+=len;
   }
  }
  this[cache]={tick:s.worldTick,sites,events};
  return events;
 }
 wetMeadowContacts(s,sites,view,playing){
  const amount=playing&&!this.paused&&!this.pickClip&&s.mode==='game'?wetGrassAmount(s):0;
  if(!amount){this.wetMeadow=null;this.wetMeadowTrace=null;return null;}
  const key=[s.deviceId,s.createdAt,s.layoutRevision,s.weather.lastRainEnd].join(':');
  if(this.wetMeadow?.key!==key){
   this.wetMeadow={key,active:new Map(),friends:new Map(),clumps:new Map()};
   this.wetMeadowTrace=null;
  }
  const {active,friends,clumps}=this.wetMeadow;
  for(const [seed,event] of active)if(this.phase-event.start>=WET_GRASS_EFFECT)active.delete(seed);
  if(this.wetMeadow.tick===s.worldTick)return active;
  this.wetMeadow.tick=s.worldTick;
  if(active.size>=2)return active;
  const touches=this.grassContacts(s,sites,'wetMeadowTrace',WET_GRASS_TOUCH,view),candidate=new Map();
  for(const [seed,hits] of touches)for(const hit of hits){
   if(hit.strength<.12||hit.start<(this.tickAt??this.phase)||hit.start<(friends.get(hit.id)??0)||
    hit.start<(clumps.get(seed)??0))continue;
   if(!candidate.has(hit.id)||candidate.get(hit.id).hit.strength<hit.strength)candidate.set(hit.id,{seed,hit});
  }
  for(const {seed,hit} of candidate.values()){
   if(active.has(seed))continue;
   active.set(seed,{...hit,amount});
   friends.set(hit.id,hit.start+5);clumps.set(seed,hit.start+10);
   if(active.size>=2)break;
  }
  return active;
 }
 grassShelterFriends(s,time,view,playing){
  if(!playing||s.mode!=='game')return [];
  const still=s.settings.reducedMotion,lake=s.world?.lake;
  return s.individuals.flatMap(p=>{
   const t=p.stroll,m=p.motion;
   if(!p.active||p.mounted||p.objectTask||p.id===this.carry?.id||p.id===lake?.boat?.rider||
      lake?.swim?.ids.includes(p.id)||t?.windbreak!=='silvergrass'||t.arrivedAt==null||
      m?.tick!==s.worldTick||m.kind!=='rest'||m.distance>0)return [];
   const pos={x:p.x,y:p.y};
   if(!overlapsView(view,pos.x-.23,pos.y-.22,pos.x+.23,pos.y+.12))return [];
   const settle=still?1:gentle((time-t.arrivedAt-1)/.64);
   return [{id:p.id,pos,size:this.petSize(p),settle,brush:4*settle*(1-settle)}];
  });
 }
 grassShelterContact(plant,width,height,friends,w,h){
  if(height<12||plant.style.opacity<.24)return null;
  let contact=null;
  for(const friend of friends){
   const {pos,size}=friend,dx=(plant.x-pos.x)*w,dy=(plant.y-pos.y)*h;
   const reachX=Math.min(70,width*.50+size*.38),reachY=Math.min(48,height*.55+size*.21);
   if(dy>height*.87+size*.15||dy<-size*.44)continue;
   const distance=Math.hypot(dx/reachX,dy/reachY);
   if(distance>=1||contact&&distance>=contact.distance)continue;
   const influence=1-gentle(distance);
   const side=Math.max(-1,Math.min(1,dx/(size*.39)));
   contact={friend,distance,bend:side*influence*friend.brush*.47,
    calm:1-(.45+.48*influence)*friend.settle,
    foreground:dy>0};
  }
  return contact;
 }
 paintSilvergrass(c,plant,art,width,height,sway,w,h,mirror=1){
  c.save();c.globalAlpha*=plant.opacity;c.transform(1,0,-sway,1,plant.x*w,plant.y*h);
  c.globalAlpha*=plant.style.opacity;
  if(plant.style.opacity>.01){
   c.drawImage(art,-width*.55,-height,width,height);
   globalThis.ForestSeasonalLight?.leafLight?.(this,c,art,-width*.55,-height,width,height,plant.x*w,plant.y*h,sway*mirror,mirror);
  }
  c.restore();
 }
 // Stable, translucent pigment on the paper, beneath leaves and snow. Nothing is
 // traced between samples, so a turn or a gap in the route never makes a stripe.
 drawWornGrass(c,w,h,s,view,cal){
  if(!s.wornGrass?.length||this.editing||this.inspector||this.streamPreview?.active||s.previewTime){
   this.wearFrame=null;return;
  }
  let frame=this.wearFrame;
  const sites=this.grassSites(s);
  if(frame?.rows!==s.wornGrass||frame.tick!==s.worldTick||frame.sites!==sites){
   const spots=Forest.PlaceMemories.wornSpots(s),flatten=new Map();
   for(const q of spots){
    const seed=q.x*307+q.y*623;
    q.size=.163+.014*Math.sin(seed);
    q.brush=Math.floor(Math.abs(seed))%4;
    q.aspect=.89+.14*Math.cos(seed*1.4);
    for(const {x,y,i} of sites){
     const d=((x-q.x)**2+2.56*(y-q.y)**2)/.064**2;
     if(d<1)flatten.set(i,Math.max(flatten.get(i)||0,(1-d)*q.strength));
    }
   }
   frame=this.wearFrame={rows:s.wornGrass,tick:s.worldTick,sites,spots,flatten,flowers:Forest.PlaceMemories.pathFlowers(s,spots)};
  }
  if(!frame.spots.length)return;
  this.grassWash??=Array.from({length:4},(_,seed)=>{
   const brush=ForestEffects.canvas(96,96),ink=brush.getContext('2d');
   // Flattened grass catches the light. Feather one pale wash across
   // adjacent steps and keep the darker grain of the terrain underneath.
   const g=ink.createRadialGradient(48,48,0,48,48,48);
   for(const [f,a] of [[0,.68],[.32,.52],[.64,.19],[.86,.035],[1,0]])
    g.addColorStop(f,'rgba(225,244,212,'+a+')');
   ink.fillStyle=g;ink.fillRect(0,0,96,96);
   // Short bent blades, baked once without touching the simulation RNG.
   ink.fillStyle='#f4ffe7';
   for(let i=0;i<12;i++){
    const angle=i*2.4+seed,r=30*Math.sqrt((i*7+seed*3)%13/13);
    const x=48+r*Math.cos(angle),y=48+r*Math.sin(angle);
    const tip=(seed%2?1:-1)*(5+i%6);
    ink.globalAlpha=.46*(1-r/38);
    ink.beginPath();ink.moveTo(x,y);
    ink.quadraticCurveTo(x+tip*.43,y-4,x+tip,y-3);
    ink.quadraticCurveTo(x+tip*.48,y-2,x,y+1);ink.fill();
   }
   return brush;
  });
  c.save();
  const opacity=c.globalAlpha*.155*(1-seasonAmount(cal,'winter')-.60*seasonAmount(cal,'autumn'));
  for(const q of frame.spots){
   if(!overlapsView(view,q.x-.09,q.y-.06,q.x+.09,q.y+.06))continue;
   const width=q.size*w,height=q.size*q.aspect*h/1.6;
   c.globalAlpha=opacity*q.strength;
   c.drawImage(this.grassWash[q.brush],q.x*w-width/2,q.y*h-height/2,width,height);
  }
  c.restore();
 }
 drawPathFlowers(c,s,w,h,view,fraction,layers){
  const flowers=this.wearFrame?.flowers,art=this.assets.bambooDecor;
  if(!flowers?.length||!art||this.editing||this.inspector||this.streamPreview?.active)return;
  const spec=Forest.BambooDecor.spec('bamboo-decor-wildflowers');
  const visits=Forest.PlaceMemories.flowerVisits(s,flowers);
  for(const q of flowers){
   if(!overlapsView(view,q.x-.12,q.y-.10,q.x+.12,q.y+.04))continue;
   const size=(.072+.007*(q.seed%4))*w,height=size*spec.frame[3]/spec.frame[2];
   plantAt(layers,q.y,()=>{
    c.save();c.globalAlpha*=.92*q.strength;
    c.translate(q.x*w,q.y*h);if(q.seed%2)c.scale(-1,1);
    c.drawImage(art,...spec.frame,-size*.5,-height*.86,size,height);
    c.restore();
   });
   const visit=visits.find(v=>v.site===q);
   if(!visit||!globalThis.ForestMeadowButterfly)continue;
   const still=s.settings.reducedMotion,t=visit.age+(still?0:fraction);
   const offset=still?0:Math.max(0,1-t/4,(t-14)/4);
   // 꽃마다 날아오는 쪽이 다르고, 나비는 가는 쪽을 본다(원화는 머리가 왼쪽).
   const heading=q.seed%2?1:-1;
   const x=q.x+offset*.08*(t<4?-heading:heading),y=q.y-.55*height/h-offset*(.04+.012*Math.sin(t*4));
   const base={face:-heading,x,y,depth:q.y,opacity:q.strength*Math.min(1,t,18-t),air:offset,
    fold:still?.58:.55+.16*Math.cos(t*3)+offset*.28*Math.sin(t*36),tilt:-.38+offset*.3};
   // 1.3.235 (사용자: "쉼터 뒷 레이어로 날아가더라고 … 나비가 사실 맨 앞으로 나와야"): 꽃은 바닥 층이라 여기서 바로 그리면
   // 나비가 쉼터·풀·친구 뒤에 깔렸다. 자리만 적어 두고 친구들을 다 그린 뒤 맨 위에 그린다.
   if(globalThis.ForestFriendNature?.pathVisit(this,s,visit,t,base))continue;
   // 1.3.237 (사용자: "길가 꽃 나비도 톡 치기 넣어줘"): 톡 치면 파르르 날아올랐다가 제 꽃으로 돌아와 앉는다. 렌더 전용.
   if(base.opacity>.5){
    const tap=this.critter('flower-butterfly',Math.round(q.x*1000)+':'+Math.round(q.y*1000),x*w,y*h,13);
    if(tap){
     const u=tap.age/1.6,rise=Math.min(1,u/.22)*Math.min(1,(1-u)/.4),lift=rise*rise*(3-2*rise);
     base.x+=.022*lift*Math.sin(tap.age*5.2);base.y-=.05*lift;base.air=Math.max(base.air,lift);
     base.fold=.55+.3*Math.sin(tap.age*34)*lift+(1-lift)*(base.fold-.55);base.tilt+=.3*lift*Math.sin(tap.age*5.2);
    }
   }
   this.flowerWings.push(base);
  }
 }
 drawFootpathGrass(c,s,view,layers){
  if(s.mode!=='game'||!this.assets.fern4)return;
  const fixed=s.settings.reducedMotion||this.inspector||this.editing;
  if(fixed)this.footpathGrass=null;
  const sites=this.grassSites(s),touches=fixed?null:this.grassContacts(s,sites);
  const wind=s.weather.wind/100,heading=Math.cos(s.weather.wind_dir||0);
  const cal=this.cal();
  const cover=cal?.id==='spring'||cal?.id==='winter'?1:seasonAmount(cal,'winter');
  for(const {i,x,y,fern,width,fit} of sites){
   if(!overlapsView(view,x-.07,y-.08,x+.07,y+.02))continue;
   const name='fern'+fern,art=this.assets[name];
   if(!art)continue;
   let bend=0,pressure=this.wearFrame?.flatten.get(i)??0;
   for(const hit of touches?.get(i)??[]){
    const age=this.phase-hit.start;
    if(hit.id===this.carry?.id||age<0||age>=GRASS_RECOVERY)continue;
    const envelope=age<.10?age/.10:(1-(age-.10)/(GRASS_RECOVERY-.10))**2;
    const amount=hit.strength*envelope;
    bend+=hit.side*amount;pressure=Math.max(pressure,amount);
   }
   const windBend=fixed?0:wind*(.15*heading+.10*Math.sin(this.phase*2.35+i*1.7));
   const w=width*this.w/360,h=w*art.height/art.width;
   const snow=cover*(globalThis.ForestEffects?.groundSnowAt(this.groundSnowLayer,{x,y})??0);
   const paintMeadow=()=>{
    c.save();c.translate(x*this.w,y*this.h);c.globalAlpha*=(cal?.id==='winter'?.68:.86)*(1-.7*snow);
    c.transform(fit.width,0,-Math.max(-.78,Math.min(.78,windBend+bend+fit.lean)),fit.height*(1-pressure*.37),0,0);
    this.seasonal(name,(f,season)=>c.drawImage(rootedFern(f,fern,season),-w/2,-h,w,h));c.restore();
   };
   plantAt(layers,y,paintMeadow);
  }
 }
 lakeFloorFor(cal){
  const {lakeFloor,lakeFloorThaw}=this.assets;
  if(!lakeFloor||!lakeFloorThaw)return lakeFloor;
  const step=Math.round((globalThis.ForestSeasonArt?.thawLandscape(cal)??0)*8);
  if(!step)return lakeFloor;
  if(step===8)return lakeFloorThaw;
  if(this.thawBank?.step===step)return this.thawBank.image;
  const {width,height}=lakeFloorThaw,image=ForestEffects.canvas(width,height),c=image.getContext('2d');
  // One premultiplied ground image keeps the forest edge solid through the gradual change.
  c.globalCompositeOperation='lighter';
  c.globalAlpha=1-step/8;c.drawImage(lakeFloor,0,0,width,height);
  c.globalAlpha=step/8;c.drawImage(lakeFloorThaw,0,0);
  this.thawBank={step,image};
  return image;
 }
 featherTerrain(source,lake,connected){
  if(!source)return source;
  this.terrainEdges??=new WeakMap();
  const cached=this.terrainEdges.get(source);
  if(cached?.connected===connected)return cached.image;
  const scale=Math.min(1,1080/source.width,1152/source.height);
  const w=Math.round(source.width*scale),h=Math.round(source.height*scale);
  const image=ForestEffects.canvas(w,h),c=image.getContext('2d');
  c.drawImage(source,0,0,w,h);
  // The forest and lake overlap along their shared side. Feather only the surrounding paper.
  const fade=(width,height,first,last)=>{
   const g=c.createLinearGradient(0,0,width,height);
   if(first){g.addColorStop(0,'transparent');g.addColorStop(first*.35,'rgba(0,0,0,.27)');g.addColorStop(first,'black');}
   if(last){g.addColorStop(1-last,'black');g.addColorStop(1-last*.35,'rgba(0,0,0,.27)');g.addColorStop(1,'transparent');}
   c.fillStyle=g;c.fillRect(0,0,w,h);
  };
  c.globalCompositeOperation='destination-in';
  // Fade only the dry lip west of the first inlet. Water stays opaque.
  const west=lake?(connected ? .174 : 0):.13;
  fade(w,0,west,connected&&!lake?0:.12);
  fade(0,h,.19,lake?.135:.23);
  this.terrainEdges.set(source,{connected,image});
  return image;
 }
 drawPaper(c,w,h,cal,snowContext=c){
  const paper=this.assets.garden;
  c.drawImage(paper,paper.width*.44,paper.height*.02,paper.width*.16,paper.height*.1,0,0,w,h);
  const cold=seasonAmount(cal,'winter');
  if(cold){c.fillStyle='rgba(155,172,178,'+(.14*cold)+')';c.fillRect(0,0,w,h);}
  const thaw=cal?.id==='spring';
  if(cold||thaw){
   const s=this.state(),snow=ForestEffects.groundSnow(snowContext,s,snowLandscapeBounds(s),this.w,this.h,thaw);
   const wash=snow.blanket*(thaw||cal.id==='winter'?1:cold);
   if(wash>.005){c.fillStyle='rgba(245,248,247,'+(.92*wash)+')';c.fillRect(0,0,w,h);}
  }
 }
 // The grove extends east above the unopened lake. Keep the world clip
 // intact and soften only its ground with the same screen-aligned paper.
 featherLakeCorner(c,base,cal,view){
  const {x0,y0,y1}=Forest.World.REGIONS.lakeshore;
  const dx=.18,dy=.16;
  if(view.x1<=x0-dx||view.y1<=y0-dy||view.y0>=y1+dy||
     (view.x0>=x0&&view.y0>=y0&&view.y1<=y1))return;
  const tile=this.lakeCornerPaper??=ForestEffects.canvas(256,256);
  const g=tile.getContext('2d'),sx=tile.width/(view.x1-view.x0),sy=tile.height/(view.y1-view.y0);
  g.save();
  g.clearRect(0,0,tile.width,tile.height);
  this.drawPaper(g,tile.width,tile.height,cal,c);
  g.globalCompositeOperation='destination-in';
  const fade=(x,y,u,v)=>{
   const ramp=g.createLinearGradient(x,y,u,v);
   for(let i=0;i<=8;i++)ramp.addColorStop(i/8,'rgba(0,0,0,'+gentle(i/8)+')');
   g.fillStyle=ramp;g.fillRect(0,0,tile.width,tile.height);
  };
  const left=(x0-view.x0)*sx,top=(y0-view.y0)*sy,bottom=(y1-view.y0)*sy;
  if(left>0)fade(left-dx*sx,0,left,0);
  if(top>0)fade(0,top-dy*sy,0,top);
  if(bottom<tile.height)fade(0,bottom+dy*sy,0,bottom);
  g.restore();
  c.save();c.setTransform(base);c.drawImage(tile,0,0,this.vw,this.vh);c.restore();
 }
 drawWindMeadowGround(c,w,h,s,cal,view){
  const W=Forest.World;
  if(!W.areaOpen(s,'meadow'))return;
  const end=W.SOUTH_SCROLL_END;
  const {x0,x1}=W.MAP_SIDES,top=2.29;
  if(!overlapsView(view,x0,top,x1,end))return;
  const grounds=this.windMeadowGrounds??=new Map();
  if(!grounds.has(end)){
   const ground=ForestEffects.canvas(Math.ceil((x1-x0)*w/2),Math.ceil((end-top)*h/2));
   const ink=ground.getContext('2d');ink.scale(.5,.5);
   for(let i=0;i<WIND_MEADOW_WASHES.length;i++){
    const [x,oldY,rx,ry,color,opacity]=WIND_MEADOW_WASHES[i],y=Forest.World.layout?.mapY(oldY)??oldY;
    ForestSurfaces.wash(ink,(x-x0)*w,(y-top)*h,rx*w,ry*h,color,opacity,i*1.67);
   }
   grounds.set(end,ground);
  }
  const ground=grounds.get(end);
  c.save();c.globalAlpha*=1-.39*seasonAmount(cal,'winter');
  c.drawImage(ground,x0*w,top*h,ground.width*2,ground.height*2);c.restore();
 }
 meadowPuddleArt(seed){
  const cache=this.meadowPuddleTiles??=new Map();
  if(cache.has(seed))return cache.get(seed);
  const {outline,wash}=ForestSurfaces;
  const tile=paint=>{
   const image=ForestEffects.canvas(256,112),ink=image.getContext('2d');
   ink.translate(128,56);paint(ink);return image;
  };
  const trace=(ink,points,stroke,width)=>{
   ink.beginPath();
   for(const [i,[x,y]] of points.entries())i?ink.lineTo(x,y):ink.moveTo(x,y);
   ink.lineWidth=width;ink.strokeStyle=stroke;ink.stroke();
  };
  const dry=tile(ink=>{
   wash(ink,0,1,121,46,'156,128,83',.26,seed);
   wash(ink,4,-3,112,39,'143,119,77',.52,seed);
   wash(ink,0,4,104,34,'235,218,175',.86,seed);
   outline(ink,0,0,90,31,seed);ink.clip();
   for(let i=0;i<12;i++){
    const x=96*Math.sin(i*2.099+seed),y=31*Math.cos(i*1.624-seed),side=Math.cos(i+seed)>=0?1:-1;
    trace(ink,[[x-10,y-7],[x,y],[x+side*13,y+4],[x+side*19,y+11]],'rgba(135,108,72,.34)',1.3);
    trace(ink,[[x,y],[x+side*9,y-8]],'rgba(135,108,72,.28)',1);
   }
  });
  const liquid=tile(ink=>{
   wash(ink,0,-1,119,45,'119,117,87',.54,seed);
   wash(ink,0,0,109,39,'91,132,135',.97,seed);
   wash(ink,2,5,102,34,'163,196,195',.88,seed);
   wash(ink,-21,-8,86,20,'87,128,125',.48,seed+1.4);
   outline(ink,0,0,104,36,seed);ink.clip();
   for(let i=0;i<13;i++){
    const x=94*Math.sin(i*2.4+seed),y=-16+17*Math.cos(i*1.9+seed);
    trace(ink,[[x,y],[x+6,y+5],[x+11,y+12]],'rgba(74,105,92,.22)',1.6);
   }
   trace(ink,[[-72,12],[-44,15],[-26,15],[-10,17]],'rgba(236,247,229,.65)',1.3);
   trace(ink,[[19,-3],[33,-4],[51,-2]],'rgba(230,246,224,.55)',1.2);
  });
  const frozen=tile(ink=>{
   wash(ink,0,0,124,47,'240,248,246',.98,seed);
   wash(ink,-4,0,108,37,'132,170,186',.83,seed);
   wash(ink,16,8,99,30,'217,232,232',.90,seed+1.1);
   outline(ink,0,0,106,37,seed);ink.clip();
   for(let i=0;i<11;i++){
    const x=105*Math.cos(i*2.38+seed),y=39*Math.sin(i*2.38+seed);
    wash(ink,x,y,23,9,'247,251,248',.91,seed+i);
    trace(ink,[[x,y],[x*.79+6,y*.7],[x*.62,y*.48]],'rgba(242,253,252,.81)',1.2);
   }
   trace(ink,[[-29,11],[-11,5],[5,6],[23,1]],'rgba(245,253,249,.70)',1.35);
  });
  const snow=tile(ink=>wash(ink,0,1,118,42,'239,246,244',.83,seed));
  const art={dry,liquid,frozen,snow};cache.set(seed,art);return art;
 }

 paintFortressStone(c,s,id,art,rect,cal=this.cal()){
  const season=cal?.blend<.5?cal.prev:cal?.id;
  const edge=globalThis.ForestFortressVines;
  if(!this.pickClip)edge?.drawFringe(c,id,season,rect);
  const rockArt=this.fortressStoneArt??=new WeakMap();
  if(!rockArt.has(art)){
   const tile=ForestEffects.canvas(art.width,art.height),ink=tile.getContext('2d');
   ink.filter='saturate(.83) contrast(.95) brightness(1.025)';
   ink.drawImage(art,0,0);
   ink.filter='none';
   ink.globalCompositeOperation='source-atop';
   const base=ink.createLinearGradient(0,art.height*.29,0,art.height);
   base.addColorStop(0,'rgba(192,178,149,.08)');
   base.addColorStop(1,'rgba(183,168,136,.21)');
   ink.fillStyle=base;ink.fillRect(0,0,art.width,art.height);
   rockArt.set(art,tile);
  }
  c.drawImage(rockArt.get(art),...rect);
  edge?.draw(c,id,season,Forest.Ruins.vineStage(s,id),rect);
  if(this.meadowSnowLayer){
   const snow=this.groundSnowLayer?.settled??0;
   if(id===Forest.World.MEADOW_RUIN.id)ForestEffects.ruinSnow(c,snow,...rect);
   else{
    const thaw=cal?.id==='spring'?gentle(cal.blend??1):0;
    edge?.drawSnow(c,id,snow*(1-.31*thaw),rect,art);
   }
  }
  if(!this.pickClip){
   edge?.drawFringe(c,id,season,rect,true);
  }
 }
 meadowMoonContacts(s){
  let cache=this.meadowMoonSips;
  if(!cache||cache.device!==s.deviceId||cache.created!==s.createdAt||cache.layout!==s.layoutRevision||s.worldTick<cache.tick)
   cache=this.meadowMoonSips={device:s.deviceId,created:s.createdAt,layout:s.layoutRevision,tick:-1,ripples:[]};
  if(cache.tick!==s.worldTick){
   cache.tick=s.worldTick;
   cache.ripples=cache.ripples.filter(sip=>s.worldTick-sip.tick<2);
   for(const p of s.individuals){
    const m=p.motion;
    if(m?.tick===s.worldTick&&m.meadowSip&&m.water>0)
     cache.ripples.push({id:m.meadowSip,x:p.x,y:p.y,tick:s.worldTick});
   }
  }
  return cache.ripples;
 }
 drawMeadowPuddles(c,w,h,s,view,pools){
  if(!pools.length)return;
  /* 1.3.165: 겨울 진행도는 바람들판 전체가 같지만, 얼음 두께는 웅덩이마다 제 위도를 따른다.
     남쪽 웅덩이가 물로 남으면 그 물에만 빛이 어린다. */
  const winter=Forest.World.streamIce(s),rain=Forest.Environment.precipitation(s,'rain');
  const draft=this.streamPreview?.meadowPuddleDraft;
  const light=s.weather.kind==='sun'&&!this.editing&&!this.pickClip&&
   pools.some(p=>p.water/p.capacity>.025&&!Forest.MeadowPuddles.frozen(s,p))?ForestEffects.lakeLightProfile(s):null;
  const sun=!this.editing&&!this.pickClip&&Forest.Environment.solar(s);
  const still=s.settings.reducedMotion||this.paused||this.inspector;
  const time=this.phase||0,tick=s.worldTick+Math.min(1,Math.max(0,time-(this.tickAt??time)));
  const sips=light?.moon>.07&&!still?this.meadowMoonContacts(s):[];
  const breeze=still?0:gentle((s.weather.wind-3)/39);
  for(const saved of pools){
   const picked=draft?.id===saved.id,p=picked?draft:saved,b=Forest.MeadowPuddles.footprint(p,1.18);
   if(!overlapsView(view,b.x0,b.y0,b.x1,b.y1))continue;
   const art=this.meadowPuddleArt(p.seed),x=p.x*w,y=p.y*h,rx=p.rx*w,ry=p.ry*h;
   const ice=Forest.MeadowPuddles.frozen(s,p)?Math.min(1,winter*Forest.World.iceDepth(s,p)):0;   // 1.3.222: 바람들판 웅덩이는 얼지 않는다
   const liquid=meadowLiquidShape(saved),{amount,spread}=liquid;
   const draw=(image,sx=1,sy=sx)=>c.drawImage(image,x-rx*sx,y-ry*sy,rx*2*sx,ry*2*sy);
   const opacity=c.globalAlpha*(picked?.80:1);
   c.save();c.globalAlpha=opacity;draw(art.dry);
   if(this.meadowSnowLayer){
    c.globalAlpha=opacity*gentle((ForestEffects.groundSnowAt(this.meadowSnowLayer,p)-.12)/.45)*.76;
    draw(art.snow);
   }
   if(amount>.025){
    const alpha=opacity*gentle(amount/.16);
    c.globalAlpha=alpha*(1-ice);if(ice<1)draw(art.liquid,spread);
    c.globalAlpha=alpha*ice;if(ice>0)draw(art.frozen,spread);
    if(sun&&sun.direct+sun.warmth>.008&&!picked&&ice<1&&!Forest.MeadowPuddles.frozen(s,p)){
     c.globalAlpha=alpha*(1-ice)*gentle(amount/.24);
     ForestEffects.waterSun(c,x,y,liquid.rx*w*.79,liquid.ry*h*.80,sun,1.26);
    }
    if(light?.moon>.07&&!picked){
     const core={x,y,rx:liquid.rx*w,ry:liquid.ry*h,amount,seed:p.seed};
     const rings=sips.filter(sip=>sip.id===p.id&&tick-sip.tick<1.25)
      .map(sip=>({x:sip.x*w,y:sip.y*h,age:tick-sip.tick}));
     c.save();c.globalAlpha=alpha*gentle(amount/.24)*(1-ice);
     ForestSurfaces.outline(c,x,y,core.rx,core.ry,p.seed);c.clip();
     ForestEffects.puddleMoon(c,core,light,time,breeze,rings);
     c.restore();
    }
    if(ice<.25&&rain>.05&&!s.settings.reducedMotion&&!picked){
     c.strokeStyle='#edf6eb';c.lineWidth=.9;
     for(let i=0;i<2;i++){
      const age=(this.phase*(.71+.32*rain)+p.seed*.19+i*.54)%1,r=.055+.28*age;
      c.globalAlpha=alpha*rain*(1-age)*.71;
      c.beginPath();c.ellipse(x+rx*spread*(i-.48)*.46,y+ry*spread*(.13-i*.34),
       rx*spread*r,ry*spread*r,0,.1,Math.PI*1.94);c.stroke();
     }
    }
   }
   c.restore();
   this.rememberPick(c,'meadow-puddle',p.id,[x-rx,y-ry,rx*2,ry*2],hit=>{
    ForestSurfaces.outline(hit,x,y,rx*.91,ry*.86,p.seed);hit.fillStyle='#fff';hit.fill();
   });
   if(picked){
    c.save();c.strokeStyle='#55715a';c.lineWidth=1.25;c.setLineDash([4,3]);
    ForestSurfaces.outline(c,x,y,rx*.98,ry*.96,p.seed);c.stroke();c.restore();
   }
  }
 }
 paintWetMeadowGrass(c,w,h,plant,width,height,touch,pools){
  const age=this.phase-touch.start;
  if(age<=0||age>=WET_GRASS_EFFECT)return;
  const drops=touch.drops??=[wetGrassDrop(plant,width,height,w,h,touch,0,pools),wetGrassDrop(plant,width,height,w,h,touch,1,pools)];
  for(let i=0;i<2;i++){
   const delay=i?.18:.095,fall=i?.43:.51,t=(age-delay)/fall;
   if(t<=0)continue;
   const {tip,landing}=drops[i];
   const opacity=touch.amount*Math.min(1,touch.strength*2.15);
   if(t<1){
    const x=(tip.x+(landing.x-tip.x)*t)*w,y=(tip.y+(landing.y-tip.y)*t*t)*h;
    c.save();c.globalAlpha*=opacity;
    c.fillStyle='#a8bcb5';c.beginPath();c.ellipse(x,y,i?.78:1.2,1.45+t*1.9,.13*touch.side,0,Math.PI*2);c.fill();
    c.fillStyle='#f6fbf0';c.beginPath();c.ellipse(x-.26,y-.7,.43,.9,0,0,Math.PI*2);c.fill();c.restore();
    continue;
   }
   const u=(age-delay-fall)/.66;
   if(u>=1)continue;
   const hit=meadowLiquidLanding(landing,pools),x=landing.x*w,y=landing.y*h;
   if(hit){
    const {p,rx,ry}=hit;
    c.save();ForestSurfaces.outline(c,p.x*w,p.y*h,rx*w,ry*h,p.seed);c.clip();
    c.globalAlpha*=opacity*(1-u);c.strokeStyle='#ecf3e8';c.lineWidth=.9;
    c.beginPath();c.ellipse(x,y,2+u*11,.85+u*4.2,0,.12,Math.PI*1.93);c.stroke();c.restore();
   }else if(u<.32)ForestSurfaces.wash(c,x,y,1.9+u*2,.72+u,'116,128,104',.30*opacity*(1-u/.32),2);
  }
 }

 silvergrassArt(image,sprout=false,tint=true,form=0){
  const cache=this.silvergrassArtCache??=new WeakMap();
  const tiles=cache.get(image)??new Map();
  if(!cache.has(image))cache.set(image,tiles);
  const key=2*form+Number(sprout);
  if(tiles.has(key))return tiles.get(key);
  const cut=sprout?Math.floor(image.height*.46):0;
  const width=320,height=Math.round((image.height-cut)*width/image.width);
  const tile=ForestEffects.canvas(width,height),ink=tile.getContext('2d');
  // Cache the silhouette and wash together. Wind, wet contact and picking
  // all use this exact brush and a common ground anchor.
  if(form){
   const flip=form%2?-1:1;
   ink.save();ink.translate(width*.55,height);
   ink.transform(flip*(flip<0?.89:1),0,(form%3-1)*.08,1,0,0);
   ink.drawImage(image,0,cut,image.width,image.height-cut,-width*.55,-height,width,height);
   ink.restore();
  }else ink.drawImage(image,0,cut,image.width,image.height-cut,0,0,width,height);
  if(cut){
   ink.globalCompositeOperation='destination-in';
   const edge=ink.createLinearGradient(0,0,0,height*.22);
   edge.addColorStop(0,'#0000');edge.addColorStop(1,'#000');
   ink.fillStyle=edge;ink.fillRect(0,0,width,height);
  }
  // 겨울 원화는 이미 마른 색이다. 색을 한 번 더 얹으면 누렇게 뜬다.
  if(tint){
   ink.globalCompositeOperation='source-atop';
   ink.fillStyle='rgba(187,164,121,.17)';
   ink.fillRect(0,0,width,height);
  }
  if(form&&tint){
   ink.globalCompositeOperation='source-atop';
   const tone=ink.createLinearGradient(0,0,0,height);
   tone.addColorStop(0,'#fff7dd50');tone.addColorStop(.43,'#edcf8a10');
   tone.addColorStop(1,['#5f7056a8','#805a3880','#384d4caf'][form%3]);
   ink.fillStyle=tone;ink.fillRect(0,0,width,height);
  }
  tiles.set(key,tile);return tile;
 }

 meadowGobiMoundArt(){
  if(this.gobiMoundArt)return this.gobiMoundArt;
  const mound=document.createElement('canvas');mound.width=150;mound.height=52;
  const c=mound.getContext('2d');c.scale(2,2);
  ForestSurfaces.wash(c,37,20,34,5.3,'115,90,65',.38,2);
  c.beginPath();c.moveTo(7,20);c.quadraticCurveTo(10,15,17,15);c.quadraticCurveTo(19,8,27,9);
  c.quadraticCurveTo(32,2,40,6);c.quadraticCurveTo(47,4,51,11);c.quadraticCurveTo(59,10,63,16);
  c.quadraticCurveTo(72,20,66,22);c.quadraticCurveTo(33,25,7,20);c.closePath();
  const soil=c.createLinearGradient(0,6,0,23);soil.addColorStop(0,'#a58d6d');soil.addColorStop(.66,'#a08160');
  soil.addColorStop(1,'rgba(154,127,95,.26)');c.fillStyle=soil;c.fill();
  // Retain the original nutrient-mound texture after removing the old body painter.
  let seed=2972743097;
  const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  c.save();c.clip();
  for(let i=0;i<280;i++){
   c.fillStyle=i%3?'rgba(248,221,168,.22)':'rgba(71,53,35,.21)';
   c.beginPath();c.ellipse(rnd()*75,rnd()*26,.25+rnd()*.90,.20+rnd()*.54,rnd()*3,0,Math.PI*2);c.fill();
  }
  c.restore();
  for(const [x,y,r] of [[14,19,1.4],[32,8,1.6],[47,14,1.9],[67,20,1.5],[7,23,1.1],[56,24,1.25]]){
   c.fillStyle='#b49c7b';c.beginPath();c.ellipse(x,y,r*1.5,r,-.3,0,Math.PI*2);c.fill();
  }
  c.fillStyle='#bb9d65';c.beginPath();c.moveTo(29,14);c.quadraticCurveTo(33,12,36,16);c.quadraticCurveTo(34,18,29,14);c.fill();
  return this.gobiMoundArt=mound;
 }
 paintMeadowGobi(c,w,h,g){
  const atlas=this.assets.meadowGobi;
  if(!atlas)return;
  // The cells contain the original watercolor. Scale both uniformly to a level-one Ellisii torso.
  const scale=.056,sink=g.depth*13;
  c.save();c.translate(g.x*w,g.y*h);
  ForestSurfaces.wash(c,0,-.5,5.5-g.depth*2.1,1.6,'113,94,60',.14-g.hop*.009,1);
  if(g.depth>0)ForestSurfaces.wash(c,0,0,15,3.9,'128,95,65',.22*g.depth,1);
  // The original face looks left. Flip the whole sprite around its feet.
  c.save();c.scale(-g.face,1);
  if(g.depth<.994){
   c.save();c.beginPath();c.rect(-20,-44,40,45);c.clip();
   c.drawImage(atlas,0,0,256,256,-124*scale,-243*scale+sink-g.hop,256*scale,256*scale);
   c.restore();
  }
  c.save();c.translate(14.5*scale,Math.min(-1,-222*scale+sink)-g.hop);
  // 1.3.105 (user: "자더라도 낮에 들어갔을 때랑 똑같이"): 잘 때만 잎을 눕히고 납작하게 누르던 것을 없앤다.
  // 이제 자는 모습은 낮에 흙으로 들어갈 때와 같다 — 잎을 세운 채 가라앉고, 다 묻히면 잎만 남는다.
  c.rotate(g.sway+g.flutter);
  c.drawImage(atlas,256,0,288,256,-28.5*scale,-227*scale,288*scale,256*scale);
  c.restore();
  c.restore();
  if(g.scatter>.05)for(let i=0;i<5;i++){
   c.fillStyle=i%2?'#b39772':'#ab916d';c.globalAlpha=g.scatter*.65;
   c.beginPath();c.ellipse((i-2)*(4+g.scatter*4),-g.scatter*(3+i%3*3),1.15,.71,-.3,0,Math.PI*2);c.fill();
  }
  c.restore();
 }
 paintOldMeadowLeaf(c,x,y,size,tilt){
  c.save();c.translate(x,y);c.rotate(tilt);c.scale(size,size);
  c.fillStyle='#baa06a';c.beginPath();c.moveTo(-.68,.07);c.quadraticCurveTo(-.08,-.39,.65,-.21);
  c.quadraticCurveTo(.34,.10,-.05,.19);c.quadraticCurveTo(-.43,.27,-.68,.07);c.fill();
  c.strokeStyle='#e3c892';c.lineWidth=.065;c.beginPath();c.moveTo(-.56,.12);c.quadraticCurveTo(-.01,-.12,.55,-.20);c.stroke();
  c.restore();
 }
 paintGobiMound(c,w,h,p,time){
  const mound=this.meadowGobiMoundArt(),amount=Forest.MeadowGobi.moundFullness(p),size=.24+.76*Math.sqrt(amount);
  const opacity=gentle(time-p.born+.15)*gentle(amount/.22),rect=[-37.5,-21,75,26];
  c.save();c.globalAlpha*=opacity;
  c.translate(p.x*w,p.y*h);c.scale(size,.36+.64*size);
  c.drawImage(mound,...rect);
  if(!this.editing&&opacity>.06)this.rememberSprite(c,'patch',p.id,mound,rect);
  c.restore();
 }

 drawSouthScrollPreview(c,w,h,s,cal,view,layers,pools=[]){
  const W=Forest.World;
  if(!W.areaOpen(s,'meadow')){this.windMeadowFlock=this.windMeadowLizard=null;return;}
  if(!Number.isFinite(cal?.year)||!Number.isFinite(cal?.into))cal={...Forest.Environment.calendar(s),...cal};
  const end=W.SOUTH_SCROLL_END;
  const life=globalThis.ForestWindMeadowLife,phase=this.phase||0;
  const time=s.worldTick+Math.min(1,Math.max(0,phase-(this.tickAt??phase)));
  const G=Forest.Silvergrass,year=cal.year;
  const layoutKey=[s.deviceId,year,s.layoutRevision,s.world.silvergrassWind?.[year]?.slot,
   s.world.silvergrassGobiSites?.year===year,G.waitingCount(s)].join(':');
  if(this.silvergrassLayout?.key!==layoutKey){
   const rows=G.layout(G.meadowAnchors(false),year,s.world.silvergrassWind,end);
   this.silvergrassLayout={key:layoutKey,roots:G.withReplanted(rows,s,cal)};
  }
  const ruinDraft=this.streamPreview?.meadowRuinDraft,arch=ruinDraft??W.meadowRuin(s);
  const fortressDraft=this.streamPreview?.fortressDraft;
  const grassDraft=this.streamPreview?.silvergrassDraft;
  const owned=G.active(s).filter(p=>p.id!==grassDraft?.id);
  if(grassDraft)owned.push(grassDraft);
  const B=Forest.BambooGrove,D=Forest.BambooDecor,isPreview=id=>B.isBench(id)||D.spec(id)?.region==='meadow';
  const restore=isPreview(this.restorePreview?.id)?this.restorePreview:undefined;
  const preview=Object.fromEntries(Object.entries(this.preview).filter(([id])=>isPreview(id)));
  for(const point of this.moduleBatch?.points??[])if(isPreview(point.id))preview[point.id]=point;
  const benchPreview=Object.entries(preview);
  const benchStamp=[...benchPreview,...(restore?[[restore.id,restore]]:[])].map(([id,p])=>[id,p.x,p.y,p.flip,p.turn].join(',')).join(';');
  const layoutStamp=[layoutKey,cal.id,Math.floor(cal.into/48),
   pools.map(p=>p.x+','+p.y).join(';'),arch?.x,arch?.y,arch?.flip,grassDraft?.x,grassDraft?.y,fortressDraft?.x,fortressDraft?.y,benchStamp].join(':');
  if(this.silvergrassPaint?.key!==layoutStamp){
   const blocks=Forest.meadowObstructions(s,pools,arch,Object.fromEntries(benchPreview),restore).filter(q=>q.id!==fortressDraft?.id);
   if(fortressDraft)blocks.push(Forest.Ruins.footprint(fortressDraft));
   const roots=G.renderedTufts(this.silvergrassLayout.roots,cal,pools,blocks,owned,end,grassDraft,s.world.wildPlants?.grass);
   const rendered=G.partForTrail(s,roots,blocks,arch,preview,restore);
   const cover=rendered.flatMap(p=>{
    const width=p.width*p.style.width*p.style.opacity*p.style.height;
    return !p.low&&width>=.20?[{...p,width}]:[];
   });
   const wetSites=rendered.filter(p=>p.y>W.SOUTH_STREAM.end&&p.style.opacity>.25)
    .map(p=>({i:p.seed,x:p.x,y:p.y}));
   const atArch=arch&&D.sites(s,preview,restore).some(p=>D.family(p.id)==='gravel'&&
    D.shape(p)?.ends.some(q=>D.distance(arch,q)<.18));
   const top=owned.reduce((y,p)=>Math.min(y,p.y-.30),2.29);
   this.silvergrassPaint={key:layoutStamp,rendered,cover,wetSites,atArch,top};
  }
  const {rendered:tufts,cover,wetSites}=this.silvergrassPaint;
  const playing=!this.inspector&&!this.editing&&!this.streamPreview?.active&&
   !this.shopPreview&&!this.restorePreview&&!this.facilityPreview;
  if(playing&&life)this.windMeadowFlock=life.update(this.windMeadowFlock,s,cover,cal.id,end,this.carry?.id);
  if(playing&&life&&this.windMeadowLizardRig)this.windMeadowLizard=life.updateLizard(this.windMeadowLizard,s,
   (this.groundSnowLayer?.settled??0)>.12,this.carry?.id);
  if(!overlapsView(view,W.MAP_SIDES.x0,this.silvergrassPaint.top,W.MAP_SIDES.x1,end))return;
  const {windMeadowGrass:grass,windMeadowGrassLow:lowGrass,windMeadowArch:stonework}=this.assets;
  if(!grass||!lowGrass||!stonework)return;
  const winterHigh=this.assets['silver_tuft-high'],winterLow=this.assets['silver_tuft-low'],third=Forest.Environment.SEASON_LEN/3;
  const winterTufts=!winterHigh||!winterLow?0:cal.id==='winter'?1:cal.id==='autumn'?Math.max(0,(cal.into-2*third)/third):
   cal.id==='spring'?Math.max(0,1-cal.into/third):0;
  const wet=this.wetMeadowContacts(s,wetSites,view,playing);
  const liquid=wet?.size?pools.filter(p=>!Forest.MeadowPuddles.frozen(s,p)):[];
  const sheltered=this.grassShelterFriends(s,time,view,playing);
  const meadowLayers=layers??[];
  // 1.3.201: 범위(box)를 주면 '가만한' 식생이다. 멀리서 볼 때 배경 버퍼에 들어간다 (far-cache.js)
  // live면 움직이는 것이다: 매 장 화면에 그리되, 앞에 선 가만한 식생을 그 둘레만 덧그린다.
  const drawAt=(at,paintMeadow,box,live,paintOnly=false)=>meadowLayers.push(box?{at,paintMeadow,box,still:!live,paintOnly}:{at,paintMeadow});
  const archWidth=.77,openingAnchor=.589,archHeight=archWidth*w*stonework.height/stonework.width/h;
  const archLeft=arch&&arch.x-archWidth*(arch.flip?1-openingAnchor:openingAnchor);
  if(playing&&arch)this.scenery?.('wind-arch',{x:arch.x,y:arch.y},archHeight*h*.5);
  if(playing)for(const tuft of cover.slice(0,20))this.scenery?.('wind-silvergrass',{x:tuft.x,y:tuft.y},tuft.width*62);
  const drawArch=()=>{
   c.save();c.translate(arch.x*w,arch.y*h);
   if(arch.flip)c.scale(-1,1);
   if(ruinDraft)c.globalAlpha*=.8;
   const artRect=[-archWidth*openingAnchor*w,-archHeight*h,archWidth*w,archHeight*h];
   // A recess inside the stone opening so the worn earth continues under the lintel.
   if(this.silvergrassPaint?.atArch){
    ForestSurfaces.wash(c,0,-.046*h,.123*w,.071*h,'64,53,38',.39,0);
   }
   this.paintFortressStone(c,s,W.MEADOW_RUIN.id,stonework,artRect,cal);
   this.rememberSprite(c,'meadow-ruin',W.MEADOW_RUIN.id,stonework,artRect);
   c.restore();
  };
  const solar=Forest.Environment.solar(s),shadowRange=archHeight*h/w*.84;
  if(arch&&overlapsView(view,archLeft-shadowRange,arch.y-archHeight*.26,archLeft+archWidth+shadowRange,arch.y+archHeight*.36)){
   globalThis.ForestSeasonalLight?.grounded(c,solar,stonework,
    [(arch.x-archWidth*openingAnchor)*w,(arch.y-archHeight)*h,archWidth*w,archHeight*h],
    arch.flip,'arch',ruinDraft?.25:.38,null,openingAnchor);
  }
  const archInView=arch&&overlapsView(view,archLeft,arch.y-archHeight,archLeft+archWidth,arch.y+.035);
  if(archInView){
   drawAt(arch.y,drawArch,ruinDraft?null:[archLeft,arch.y-archHeight,archLeft+archWidth,arch.y+.035]);
  }
  const ruins=Forest.Ruins,draft=fortressDraft,draftId=this.streamPreview?.target?.kind==='fortress-ruin'?this.streamPreview.target.id:null;
  const placed=ruins.placed(s).filter(p=>p.id!==draftId||!draft);
  if(draft)placed.push(draft);
  for(const stone of placed){
   const art=this.assets[stone.id];if(!art)continue;
   const width=stone.width*w,height=width*art.height/art.width;
   const margin=(width*.51+height*.84)/w;
   if(!overlapsView(view,stone.x-margin,stone.y-height/h,stone.x+margin,stone.y+height*.37/h+.025))continue;
   globalThis.ForestSeasonalLight?.grounded(c,solar,art,
    [stone.x*w-width/2,stone.y*h-height+5,width,height],stone.flip,stone.id,.17);
   if(!overlapsView(view,stone.x-width*.51/w,stone.y-height/h,stone.x+width*.51/w,stone.y+.025))continue;
   if(playing&&stone!==draft)this.scenery?.(stone.id===ruins.STEPS?'wind-steps':'wind-wall',{x:stone.x,y:stone.y},height*.5);
   const isSteps=stone.id===ruins.STEPS,depth=isSteps?ruins.top(stone).y-.003:stone.y;
   drawAt(depth,()=>{
    c.save();c.translate(stone.x*w,stone.y*h);
    if(stone.flip)c.scale(-1,1);
    if(stone===draft)c.globalAlpha*=.8;
    const rect=[-width/2,-height+5,width,height];
    this.paintFortressStone(c,s,stone.id,art,rect,cal);
    this.rememberSprite(c,'fortress-ruin',stone.id,art,rect);
    c.restore();
   },stone===draft?null:[stone.x-width*.51/w,stone.y-height/h,stone.x+width*.51/w,stone.y+.025]);
  }
  const breeze=s.settings.reducedMotion?0:Math.min(1,s.weather.wind/32);
  const direction=s.weather.wind_dir||0,heading=Math.cos(direction);
  const openings=this.visibleShelters(s).map(Forest.Shelter.entrancePolygon);
  globalThis.ForestRegionalArt?.meadow?.shade?.(this,c,w,h,tufts,view,openings);
  const gobiPiles=Forest.MeadowGobi.piles(s),gobiPoses=Forest.MeadowGobi.poses(s,time,s.settings.reducedMotion);
  let seedMarks=0;
  const visitor=s.recruitment?.visitor;
  const parting=visitor?.species==='bosong'&&visitor.debut&&visitor.journey.phase==='intro'&&
   playing&&!s.settings.reducedMotion&&visitor.debut;
  const elapsed=parting?parting.seen+Math.min(1,phase-this.tickAt):0;
  const part=gentle((elapsed-.4)/1.7)*(1-gentle((elapsed-4.4)/2.5));
  const sign=this.regionWelcome?.id==='meadow'&&this.regionWelcome;
  const spread=sign?gentle((phase-sign.start-.8)/1.4)*(1-gentle((phase-sign.start-4.7)/1.6)):0;
  for(const plant of tufts){
   const style=plant.style;
   // 겨울 군락: 이삭이 선 다 자란 포기만, 늦가을에 한 포기씩 바뀌고 이른 봄에 한 포기씩 돌아온다.
   const wintered=winterTufts>0&&style.heads&&style.stage===3&&winterTufts>=(plant.seed*.61803%1+1)%1;
   const low=plant.low&&!plant.porch;
   const source=wintered?(low?winterLow:winterHigh):low?lowGrass:grass;
   const form=plant.planted&&!wintered&&style.heads?1+(plant.seed*7%5):0;
   const width=plant.width*w*style.width*(1+.026*form);
   const rootSnow=this.meadowSnowLayer?ForestEffects.groundSnowAt(this.meadowSnowLayer,plant):0;
   const load=rootSnow>.08?gentle((rootSnow-.08)/.82):0;
   const height=plant.width*w*source.height/source.width*style.height*(form?.78+.29*Forest.BambooGrove.hash(plant.seed):1)*(1-.18*load);
   const exposure=.16+.84*gentle((plant.y-2.62)/.86);
   // Cull using the wind envelope, but only remove grass rooted inside the opening.
   const lean=(.13+.13+.045+.34)*exposure*height/w;
   // Include the wider feathered edge, taller seed heads and short shadow when panning.
   const sheaf=style.heads&&!plant.planted&&!plant.front&&plant.y>2.77;
   const extent=plant.width*.85+lean*1.5;
   const envelope=form?width/w:plant.width;
   const left=plant.x-(sheaf?extent:envelope*.55+lean),right=plant.x+(sheaf?extent:envelope*.45+lean);
   const top=plant.y-height/h*(sheaf?1.5:1);
   if(!overlapsView(view,left,top,right,plant.y+(sheaf?.04:.01))||!G.visibleRoot(s,plant,openings))continue;
   const bare=this.silvergrassArt(source,!style.heads,!wintered,form);
   const art=load&&style.heads&&!sheaf?ForestEffects.snowHead(bare,load):bare;
   const wave=phase*2-plant.x*3.1-plant.y*2.7;
   const gust=playing&&breeze&&life?life.gust(plant,time,direction,s.weather.wind):0;
   const touch=wet?.get(plant.seed),age=touch?phase-touch.start:0;
   const brush=touch&&age>0&&age<.96?touch.side*touch.strength*gentle(age/.10)*Math.exp(-age*3.3)*Math.cos(age*10):0;
   const contact=sheltered.length?this.grassShelterContact(plant,width,height,sheltered,w,h):null;
   const separate=spread&&Math.abs(plant.y-sign.point.y)<.24&&Math.abs(plant.x-sign.point.x)<.36?spread*Math.sign(plant.x-sign.point.x||1)*.35:part&&Math.abs(plant.y-parting.y)<.19&&Math.abs(plant.x-parting.x)<.22?
    part*Math.sign(plant.x-parting.x||1)*.24:0;
   const sway=separate+exposure*(1-.28*load)*(gust+breeze*(.13*heading+.13*Math.sin(wave)+.045*Math.sin(wave*2+plant.seed*.71)))*
    (contact?.calm??1)+brush+(contact?.bend??0);
   const seedFlight=cal.id==='autumn'&&style.heads&&style.stage===3&&playing&&breeze>.47&&plant.seed%17===0&&seedMarks<10;
   if(seedFlight)seedMarks++;
   const group=!separate&&!plant.planted&&!contact&&!touch&&!seedFlight&&!load&&this.clusterFrame?.clearOfFriends(plant.x,plant.y);
   drawAt(plant.y,(ink=c,root)=>{
    const c=ink;
    if(!globalThis.ForestRegionalArt?.meadow?.reed(this,c,plant,art,width,height,sway,w,h,contact,root,load)){
     if(root){
      this.clusterFrame.plant(c,root,plant.x*w,plant.y*h,1,sway);
      c.globalAlpha*=plant.opacity*style.opacity;
      if(style.opacity>.01)c.drawImage(art,-width*.55,-height,width,height);
     }else this.paintSilvergrass(c,plant,art,width,height,sway,w,h);
    }
    if(touch)this.paintWetMeadowGrass(c,w,h,plant,width,height,touch,liquid);
    if(plant.planted&&!this.editing){
     this.rememberPick(c,'silvergrass',plant.id,[left*w,top*h,(right-left)*w,height],probe=>{
      probe.transform(1,0,-sway,1,plant.x*w,plant.y*h);
      probe.drawImage(art,-width*.55,-height,width,height);
     });
    }else if(plant.planted){
     this.rememberPick(c,'silvergrass',plant.id,[plant.x*w-width*.60,plant.y*h-height,width*1.2,Math.max(16,height)],hit=>{
      hit.fillStyle='#fff';hit.fillRect(plant.x*w-width*.28,plant.y*h-Math.max(16,height*.65),width*.56,Math.max(16,height*.65));
     });
    }
    if(seedFlight){
     const age=(phase*.71+plant.seed*.113)%1;
     if(age>.08&&age<.92){
      c.save();c.globalAlpha*=gentle(age/.19)*gentle((1-age)/.27)*.58;
      c.fillStyle='#ead9ad';c.beginPath();
      c.ellipse(plant.x*w+height*(.10+heading*age*.83),plant.y*h-height*(.84+age*.34),
       1.35,.62,.55,0,Math.PI*2);c.fill();c.restore();
     }
    }
    if(rootSnow>.31){
     const driftWidth=width*(.62+.21*Math.sin(plant.seed*2.15)**2);
     this.drawSnowDrift(c,(plant.x+.014*Math.cos(plant.seed*1.13))*w,plant.y*h+2,driftWidth,rootSnow);
    }
   },contact||touch?null:[left,top,right,plant.y+.04],false,!this.editing&&!plant.planted);
   if(group)meadowLayers[meadowLayers.length-1].cluster=true;
  }
  const flock=this.windMeadowFlock?.visit;
  if(playing&&life&&this.assets.windMeadowBunting&&flock?.flushed!=null&&flock.flushed===s.worldTick&&time-flock.flushed<.22&&
   !this.paused&&!this.carry&&!this.camera.overview&&!s.settings.reducedMotion){
   this.onMarker?.('bunting-flight:'+flock.flushed,'buntingFlight',undefined,
    {position:{x:flock.from.x,y:flock.from.y-flock.from.width*87/h},level:.68});
  }
  if(playing&&this.assets.windMeadowBunting&&this.liveHabitatFrames&&flock?.flushed!==undefined&&flock.from.style.heads&&flock.from.style.stage===3&&
   time<flock.flushed+1.9&&overlapsView(view,flock.from.x-.04,flock.from.y-.06,flock.from.x+.04,flock.from.y+.025)){
   this.liveHabitatFrames.push({kind:'meadow-bunting-fluff',episode:flock.start,point:flock.from,
    face:Math.sign(flock.to.x-flock.from.x),completesAt:flock.flushed+1.9});
  }
  if(flock&&flock.flushed===undefined&&this.creatureTaps?.get('bunting',flock.start))flock.flushed=time;
  if(playing&&life&&this.assets.windMeadowBunting)for(const bird of life.birds(flock,time,s.settings.reducedMotion)){
   const top=bird.y-bird.lift/h;
   if(!bird.flying&&bird.alpha>.6&&flock.flushed===undefined)this.critter('bunting',flock.start,bird.x*w,top*h-4,12);
   // Paint behind the actual grass, even during takeoff and landing. Lift reveals the bird.
   if(overlapsView(view,bird.x-.08,top-.045,bird.x+.08,top+.025))
    drawAt(bird.grassDepth-.001,()=>life.paint(c,this.assets.windMeadowBunting,globalThis.ForestRegionalArt?.meadow?.flight(this,bird)??bird,w,h),
     [bird.x-.08,top-.045,bird.x+.08,top+.025],true);
   // 떼 전체가 한 항목이라 실제로 보이는 첫 마리만 센다. 날아오르는 순간도 이 종의 장면이다.
   if(bird.alpha>.4)(this.windMeadowSightings??=[]).push(['wind-bunting',{x:bird.x,y:bird.y},bird.lift]);
  }
  if(playing&&life&&this.windMeadowLizardRig&&this.assets.windMeadowLizard){
   const visit=this.windMeadowLizard?.visit;
   if(visit&&this.creatureTaps?.get('lizard',visit.start))life.startle(visit,time);
   const pose=life.lizard(visit,time,s.settings.reducedMotion);
   if(pose&&['bask','walk','peek'].includes(pose.phase))this.critter('lizard',visit.start,pose.x*w,pose.y*h-4,15);
   if(pose&&overlapsView(view,pose.x-.12,pose.y-.07,pose.x+.12,pose.y+.02))
    drawAt(pose.depth,()=>life.paintLizard(c,this.assets.windMeadowLizard,this.windMeadowLizardRig,pose,w,h),
     [pose.x-.12,pose.y-.07,pose.x+.12,pose.y+.02],true);
   if(pose)(this.windMeadowSightings??=[]).push(['wind-lizard',{x:pose.x,y:pose.y},6]);
  }
  const aid=Forest.MeadowGobi.aidView(s,time,s.settings.reducedMotion);
  for(const q of aid.leaves)if(overlapsView(view,q.x-.05,q.y-.025,q.x+.05,q.y+.02))
   drawAt(q.y+.002,()=>{
    this.paintOldMeadowLeaf(c,q.x*w-3,q.y*h,9,-.32);
    this.paintOldMeadowLeaf(c,q.x*w+2,q.y*h-1,8,.32);
   });
  const insects=globalThis.ForestCreatureArt;
  if(insects)for(const q of aid.workers)if(overlapsView(view,q.x-.04,q.y-.02,q.x+.04,q.y+.02))
   drawAt(q.y+.001,()=>{
    const x=q.x*w,y=q.y*h;
    insects.antSprite(c,this.assets,{x,y,size:w*.026,dir:q.dir,phase:time,still:s.settings.reducedMotion});
    if(q.loaded)this.paintOldMeadowLeaf(c,x+q.dir*3,y-3,6,q.dir*.31);
   });
  for(const p of gobiPiles){
   if(overlapsView(view,p.x-.12,p.y-.035,p.x+.12,p.y+.025))
    drawAt(p.y-.002,()=>this.paintGobiMound(c,w,h,p,time),[p.x-.12,p.y-.035,p.x+.12,p.y+.025],true);
  }
  for(let gobi of gobiPoses){
   if(this.creatureTaps)gobi=globalThis.ForestCreatureTaps.gobi(gobi,this.critter('gobi',gobi.id,gobi.x*w,gobi.y*h-6,13),w,h);
   if(overlapsView(view,gobi.x-.08,gobi.y-.12,gobi.x+.08,gobi.y+.02))
    drawAt(gobi.y,()=>this.paintMeadowGobi(c,w,h,gobi),[gobi.x-.08,gobi.y-.12,gobi.x+.08,gobi.y+.02],true);
   if(gobi.depth<Forest.MeadowGobi.VISIBLE_DEPTH)
    (this.windMeadowSightings??=[]).push(['wind-gobi',{x:gobi.x,y:gobi.y},8]);
  }
  if(!layers)for(const layer of meadowLayers.sort((a,b)=>a.at-b.at))layer.paintMeadow();
 }
 /* 1.3.107 대숲. 바닥 세 장과 기존 줄기 그림은 art/bamboo-grove-assets(PR #335)의 수채 원화이고,
    배치는 bamboo-placement.js가 월드 좌표로 들고 있다. 줄기는 밑동 y 순으로 늘어서 있어 그리는
    순서가 곧 앞뒤가 된다. 죽순은 엔진이 들고 있는 실제 죽순(먹히면 줄고 사라진다)을 따라 그린다. */
 /* 1.3.107 쓰러진 줄기: 밑동에서 휘어 내려앉고(1.33초), 그 뒤 네 단계를 거쳐 삭는다.
    그루터기는 네 단계 모두 그림 안에 있어 원래 자리에 남는다. 마지막 단계에 거름 한 곳이
    남고, 친구가 먹어 줄면 그루터기는 그대로 둔 채 거름 쪽만 낮아진다. */
 drawFallenCulm(c,w,h,s,q,standing){
  const D=globalThis.ForestBambooDecay,A=this.assets;
  if(!D)return;
  const still=s.settings?.reducedMotion;
  const fraction=this.inspector?.momentFrame?this.inspector.fraction:
   Math.min(1,Math.max(0,this.phase-(this.tickAt??this.phase)));
  const elapsed=q.since+fraction;
  const falling=!still&&elapsed<D.FALL_SECONDS;
  const put=(art,sx,sy,sw,sh,box)=>{
   if(!art)return;
   c.save();
   c.translate(q.x*w,q.y*h);
   if(q.flip)c.scale(-1,1);
   const rect=[-box.px*w,-box.py*h,box.w*w,box.h*h],source=[sx,sy,sw,sh];
   c.drawImage(art,...source,...rect);
   if(!falling&&!this.editing)this.rememberSprite(c,'patch',q.id,art,rect,source);
   if(!falling&&this.groundSnowLayer?.art)ForestEffects.surfaceSnow(c,art,this.objectSnowAt(q),rect,source,'rim');
   c.restore();
  };
  c.globalAlpha=1;
  if(falling){
   const f=D.fall,art=A['bambooDecay_'+f.a];
   const i=Math.min(f.n-1,Math.floor(elapsed*f.fps));
   const opacity=standing?Math.min(1,elapsed/.18):1;
   if(opacity<1){
    c.globalAlpha=(1-opacity)*(standing.row.o??1);
    const flex=(q.flip?-1:1)*.14*gentle(elapsed/.18);
    this.paintBambooStem(c,w,h,standing.row,standing.art,flex);
   }
   c.globalAlpha=opacity;
   put(art,(i%f.cols)*f.fw,((i/f.cols)|0)*f.fh,f.fw,f.fh,f);
   if(elapsed>=.18){
    const u=(elapsed-.18)/(D.FALL_SECONDS-.18),direction=q.flip?-1:1;
    for(let j=0;j<7;j++){
     const seed=Forest.BambooGrove.hash(q.at+j*1.71+(q.flip?3:0));
     const x=(q.x+direction*(.028+(.14+seed*.14)*u))*w;
     const y=(q.y-.21-seed*.12+(.18+seed*.07)*u*u)*h;
     bambooLeafMark(c,this.bambooLeafArt().ochre,x,y,w*(.015+seed*.009),seed*7+direction*u*6,
      .55+.45*Math.cos(u*9+j)**2,Math.sin(Math.PI*u)*.90);
    }
   }
   c.globalAlpha=1;
   return;
  }
  const d=D.decay,art=A['bambooDecay_'+d.a];
  if(!art){ // 아틀라스가 아직 없으면 단계 그림으로
   put(A['bambooDecay_'+D.stages[q.stage].a],0,0,512,320,D.still);
   return;
  }
  const i=Math.min(d.n-1,Math.floor(q.run*d.n));
  const sx=(i%d.cols)*d.fw,sy=((i/d.cols)|0)*d.fh;
  // 마지막 단계에서는 남은 거름만큼만 거름 쪽을 세운다(그루터기는 그대로).
  const left=Math.max(0,Math.min(d.fw,Math.round((D.compostFrom/d.w)*d.fw)));
  const k=q.stage===3?Math.max(.25,Math.min(1,q.U/3)):1;
  if(k>=1||left<=0||left>=d.fw){put(art,sx,sy,d.fw,d.fh,d);return;}
  const lw=left/d.fw*d.w,rw=d.w-lw;
  c.save();
  c.translate(q.x*w,q.y*h);
  if(q.flip)c.scale(-1,1);
  const stump=[-d.px*w,-d.py*h,lw*w,d.h*h],soil=[(-d.px+lw)*w,(-d.py+d.h*(1-k))*h,rw*w,d.h*k*h];
  const stumpSource=[sx,sy,left,d.fh],soilSource=[sx+left,sy,d.fw-left,d.fh];
  c.drawImage(art,...stumpSource,...stump);
  c.drawImage(art,...soilSource,...soil);
  const depth=this.objectSnowAt(q);
  if(depth){
   ForestEffects.surfaceSnow(c,art,depth,stump,stumpSource,'rim');
   ForestEffects.surfaceSnow(c,art,depth,soil,soilSource,'rim');
  }
  if(!this.editing){
   this.rememberSprite(c,'patch',q.id,art,stump,stumpSource);
   this.rememberSprite(c,'patch',q.id,art,soil,soilSource);
  }
  c.restore();
 }
 /* 1.3.202 대벌레는 제가 붙은 대를 따라 그린다. 대의 선은 줄기 그림마다 재어 둔 두 점(BambooLife.PERCH)을 잇고,
    줄기가 바람에 휘는 만큼 같이 휜다. 몸은 대 옆에 나란히 두고 다리가 대를 건너 잡게 한다. */
 paintStickInsect(c,w,h,s,o,sway,a,art){
  const Life=Forest.BambooLife,perch=Life.PERCH[o.a];
  if(!perch||!art)return;
  const up=Math.min(1,Math.max(0,a.up??0)),dw=o.w*w,dh=o.h*h,flip=o.f?-1:1;
  const u=perch.low[0]+(perch.high[0]-perch.low[0])*up,v=perch.low[1]+(perch.high[1]-perch.low[1])*up;
  const lift=(1-v)*dh,x=o.x*w+(u-.5)*dw*flip+sway*lift,y=o.y*h-lift;
  const rise=(perch.low[1]-perch.high[1])*dh;
  const tilt=Math.atan2((perch.high[0]-perch.low[0])*dw*flip+sway*rise,rise);
  const seed=Forest.BambooGrove.hash((a.stem??0)*3.7+Number(String(a.id).replace(/\D/g,''))*1.9);
  const side=seed<.5?-1:1,size=Life.STICK.SIZE*h,still=s.settings?.reducedMotion;
  const tm=globalThis.ForestCreatureTaps?.move(this.critter('stick',a.id??'stick',x,y,12));
  // 다리는 실제로 대를 오르내리는 동안만 움직인다(낮에 가만히 붙어 있을 때는 멈춘 칸).
  const frame=still||tm?.hold||Life.frozen(s,a)||!(a.climb>0)?0:Math.floor((this.phase||0)*5+(a.x+1)*6)%6,cell=art.height;
  c.save();
  c.globalAlpha=1;
  c.translate(x,y);c.rotate(tilt+(tm?.angle??0));c.scale(side,1);
  // 그림 한 칸(160)에서 다리는 몸 왼쪽으로 뻗는다. 대의 가운데가 다리 중간에 오게 몸을 옆으로 뺀다
  c.translate(size*.10+perch.width*dw*.5,-size*.04);
  c.rotate(2.00);
  c.drawImage(art,frame*cell,0,cell,cell,-size/2,-size/2,size,size);
  c.restore();
  this.observeJournal('lower-stick-insect',{x:x/w,y:o.y},lift);
 }
 /* 1.3.107 대숲의 작은 이웃. 등줄쥐는 바닥을 종종거린다.
    걷기 세 칸과 멈춤 한 칸을 한 장에 담은 아틀라스를 쓴다. */
 drawBambooLife(c,w,h,s,view,P,A,breeze,drawAt,shoots,fraction){
  const Life=Forest.BambooLife;
  if(!Life)return;
  const seen=q=>!view||q.y>=view.y0-.2&&q.y<=view.y1+.2&&q.x>=view.x0-.2&&q.x<=view.x1+.2;
  const N=P.neighbors,still=s.settings?.reducedMotion;
  const m=N.mouse,mouseArt=A['bambooArt_'+m.a];
  const dudeogi=Life.dudeogi(s);
  if(dudeogi&&seen(dudeogi))this.drawDudeogi(c,w,h,s,Life,dudeogi,A,fraction,drawAt);
  if(mouseArt)for(const a of Life.mice(s)){
   const layoutChanged=a.leg?.layout!==undefined&&a.leg.layout!==s.layoutRevision;
   const pose=Life.mousePose(a,fraction,still||layoutChanged);
   if(!seen(pose))continue;
   const fright=this.critter('mouse',a.id??'mouse',pose.x*w,pose.y*h-6,13),tm=fright?globalThis.ForestCreatureTaps.move(fright):null;
   const food=Life.mouseFeeding(a,shoots);
   const heading=tm?.face||(food?Math.sign(food.x-a.x):pose.heading);
   const frame=tm?tm.run?m.walk[Math.floor(fright.age*17)%m.walk.length]:m.idle:pose.gait===null?m.idle:m.walk[Math.floor(pose.gait*m.fps)%m.walk.length];
   const dw=m.w*w,dh=m.h*h,x=pose.x*w+(tm?.x??0),y=pose.y*h;
   const nibble=food&&!still?(.5+.5*Math.sin((s.worldTick+fraction)*Math.PI*7.2))**2:0;
   drawAt(pose.y,()=>{
    c.globalAlpha=1;
    ForestSurfaces.wash(c,x,y+dh*.035,dw*.32*pose.turnWidth,dh*.14,'76,62,40',.27,1.4);
    c.save();c.translate(x,y-(tm?.lift??0));c.scale(heading*pose.turnWidth,1);
    if(nibble)c.rotate(nibble*.055);
    // Anchor the body under its shoulders and the visible feet on the ground in every atlas cell.
    c.drawImage(mouseArt,frame*m.fw,0,m.fw,m.fh,-dw*.59,-dh*.96,dw,dh);
    c.restore();
    this.observeJournal('lower-field-mouse',pose,0);
   },[pose.x-m.w*.7,pose.y-m.h*1.1,pose.x+m.w*.7,pose.y+.02],true);
  }
 }
 drawDudeogi(c,w,h,s,Life,npc,assets,fraction,drawAt){
  const art=Life.DUDEOGI_ART,sprite=assets['bambooArt_'+art.a];
  if(!sprite)return;
  let pose=Life.dudeogiPose(s,npc,fraction,s.settings?.reducedMotion);
  const width=art.w*w,height=art.w*art.fh/art.fw/1.6*h;
  const x=pose.x*w,y=pose.y*h;
  if(this.creatureTaps&&pose.alpha>.8)pose=globalThis.ForestCreatureTaps.dudeogi(pose,this.critter('dudeogi','dudeogi',x,y-height*.4,Math.max(15,width*.42)),art);
  drawAt(pose.y,()=>{
   ForestSurfaces.wash(c,x,y,width*.40,height*.11,'80,66,45',.22*pose.alpha,1.4);
   globalThis.ForestRegionalArt?.bamboo?.dudeogi(this,c,s,npc,pose,fraction,x,y,width,height);
   c.save();
   const sleeping=assets['bambooArt_'+art.sleepAsset],sleep=sleeping?pose.sleep:0;
   const left=-width*art.anchorX/art.fw,top=-height*art.anchorY/art.fh;
   c.translate(x,y);
   c.scale(pose.face||pose.heading,1);
   if(sleep>0){
    c.save();
    c.globalAlpha=pose.alpha*sleep;
    c.scale(1+pose.breathing*.009,1+pose.breathing*.048);
    c.drawImage(sleeping,left,top,width,height);
    c.restore();
   }
   if(sleep<1){
    c.globalAlpha=pose.alpha*(1-sleep);
    c.translate(pose.rub*width*.065,-height*(pose.bob+.17*pose.hop));
    c.rotate(-pose.rub*.065-pose.hop*.075+pose.sip*.065+pose.chew*.029+pose.glance-pose.stretch*.10);
    c.scale(1+pose.stretch*.045,1+pose.stretch*.07);
    c.drawImage(sprite,pose.frame%art.cols*art.fw,Math.floor(pose.frame/art.cols)*art.fh,art.fw,art.fh,left,top,width,height);
   }
   c.restore();
   const used=npc.used;
   if(used?.tick===s.worldTick&&!this.editing&&!this.inspector&&(!s.settings.reducedMotion||used.kind==='drink')){
    const px=used.x*w,py=used.y*h,f=s.settings.reducedMotion?.5:Math.min(1,fraction*1.22);
    c.save();
    if(used.kind==='drink'){
     c.globalAlpha=.30*(1-f);
     c.strokeStyle='#d1ddc5';c.lineWidth=.65;
     c.beginPath();
     c.ellipse(px,py,2+4*f,1+2*f,0,0,Math.PI*2);c.stroke();
     if(!this.paused&&!this.camera.overview&&fraction>=.29)
      this.onMarker?.('dudeogi-drink:'+npc.since,'drink',null,{position:used,level:.42});
    }else{
     c.globalAlpha=.45*Math.sin(Math.PI*f);
     c.fillStyle=used.kind==='fern'?'#87915a':'#b69c62';
     if(!this.paused&&!this.carry&&!this.camera.overview&&s.mode==='game'&&fraction>=.12&&fraction<.36)
      this.onMarker?.('dudeogi-bite:'+used.tick,'bambooBite',undefined,
       {position:{x:used.x,y:used.y},level:used.kind==='shoot'?.80:.55});
     for(let i=0;i<3;i++)c.fillRect(px+(i-1)*4*f,py-(2.2+.1*i)*height/8-(.7+.5*i)*f,1,1);
    }
    c.restore();
   }
   if(pose.alpha>=.8)this.observeJournal('lower-dudeogi',pose,0);
  },[pose.x-art.w*.7,pose.y-height/h*1.15,pose.x+art.w*.7,pose.y+.03],true);
 }
 // Use the live dimensions for both the sprite and its small contact shadow.
 bambooPose(stem,C){
   const B=Forest.BambooGrove;
   // Work in small stands, rather than putting each culm on the same
   // vertical grid. A stand shares a lean and a break in the light. Roots,
   // selectable single stems and the width of the walk do not move.
   const bundle=stem.id<1000&&stem.a!=='bamboo-single.webp'&&stem.a!=='bamboo-dry.webp'&&stem.a!=='shelter-rock.webp'&&!C.dry.has(stem.id);
   const bank=bundle?Math.sin(stem.x*7.12+stem.y*4.23)*.57+Math.cos(stem.y*11.5-stem.x*3.8)*.43:0;
   const variation=bundle?B.hash(stem.id*1.12+7):.5;
   const margin=bundle&&stem.a==='bamboo-light.webp'&&stem.y>-.99?
    gentle((stem.y+.99)/.39)*(.29+.62*variation):0;
   const growth=stem.growthScale??1;
   const o=growth===1&&!bundle?stem:{...stem,w:stem.w*growth*(1+margin*.85+bank*.083),
    h:stem.h*growth*(1+margin+bank*.19+(variation-.5)*.21)};
   const lean=bundle?.082*bank+.047*(variation-.5):0;
   return {o,bank,bundle,lean};
 }
 bambooBreeze(s){
  const strength=Math.min(s.weather.wind/70,1);
  if(!strength||s.settings.reducedMotion||this.editing)return null;
  const bearing=s.weather.wind_dir||0;
  return {strength,x:-Math.cos(bearing),y:-Math.sin(bearing),bearing,time:this.phase||0};
 }
 bambooSway(breeze,{x,y},flex=1){
  if(!breeze)return 0;
  const front=globalThis.ForestTreeWind?.windPhase?.(breeze.time,breeze.bearing,x*360,y*576).t
    ??breeze.time-(x*breeze.x+y*1.6*breeze.y)*360/700;
  // A gust crosses the grove. Nearby culms follow it, with a smaller local variation.
  const ripple=Math.sin(front*2.05+x*3.3-y*2.4);
  const direction=Math.abs(breeze.x)<.12?Math.sign(breeze.y):Math.sign(breeze.x);
  return flex*breeze.strength*(.055*breeze.x+.092*direction*Math.sin((front-.23)*Math.PI*.5)+.035*ripple);
 }
 paintBambooStem(c,w,h,o,art,sway=0,occludes=false){
  // A divided culm retains its natural lean even with motion disabled.
  sway+=o.restLean??0;
  const season=this.cal()?.id,plant=o.a!=='shelter-rock.webp';
  const golden=season==='autumn'&&o.id!==undefined&&Forest.BambooGrove.hash(o.id*7.12)<.28;
  if(plant)art=bambooSeasonImage(art,season,golden?'golden':season==='autumn'?'culm':'plants',Forest.BambooGrove.VARIANTS?.[o.a],this);
  const snow=plant&&this.groundSnowLayer?ForestEffects.snowLoad(this.groundSnowLayer,o):0;
  const frost=snow*(.68+.18*Math.sin(o.x*7.8+o.y*16.3));
  const dw=o.w*w,dh=o.h*h,x=o.x*w,y=o.y*h;
  const bent=o.f||sway;
  if(bent){
   c.save();
   // Shear around the root. Mirroring the art does not reverse the wind.
   c.transform(o.f?-1:1,0,-sway,1,x,y);
  }
  const rect=[(bent?0:x)-dw/2,(bent?0:y)-dh,dw,dh];
  // Reuse the miniature where it still has more horizontal samples
  // than the display. Keep the source for hit tests and frost.
  const small=this.camera?.z<.46||dw*this.camera?.scale*(this.canvas?.width/this.vw)<=168;
  const image=plant&&small?distantCulm(art):art;
  const crop=plant&&occludes&&this.groveCrop;
  if(crop)crop(c,image,...rect,image.width,image.height,null,culmInkBands.get(image));
  else c.drawImage(image,...rect);
  if(plant&&occludes){
   if(!bent){c.save();c.translate(x,y);}
   globalThis.ForestSeasonalLight?.leafLight?.(this,c,art,-dw/2,-dh,dw,dh,x,y,sway,o.f?-1:1);
   if(!bent)c.restore();
  }
  if(occludes)this.rememberSprite(c,'bamboo-foliage',plant?'lower-bamboo':null,art,rect);
  else if(!plant&&!this.editing)this.rememberSprite(c,'patch','lower-clearing-rock',art,rect);
  if(frost)ForestEffects.leafSnow(c,art,frost,...rect);
  if(!plant&&this.groundSnowLayer?.art)ForestEffects.surfaceSnow(c,art,this.objectSnowAt(o),rect,null,'slab');
  if(bent)c.restore();
 }

 bambooLeafArt(){
  return this.bambooLeafSprites??={
   green:bambooLeafSprite('#788d4f','#4f6136','#aaad70'),
   ochre:bambooLeafSprite('#a7995f','#817247','#b6ab75'),
   dry:bambooLeafSprite('#9c8758','#695435','#b8a173')
  };
 }
 paintBambooLitter(x,y,angle,size,seed,alpha){
  const art=this.bambooLeafArt();
  bambooLeafMark(this.ctx,seed%4===0?art.ochre:art.dry,x,y,size*.58,angle,.85,alpha);
 }
 // 겨울 억새. 그림 너비는 360 너비 화면 기준(docs/silvergrass-winter/manifest.json).
 paintSilverBlade(c,x,y,seed,angle,flutter,alpha){
  const art=this.assets['silver_blade-'+'abc'[Math.abs(seed)%3]];
  if(!art)return;
  const width=this.w*19/360,height=width*art.height/art.width;
  c.save();c.globalAlpha*=alpha;c.translate(x,y);c.rotate(angle);c.scale(seed%2?-1:1,flutter);
  c.drawImage(art,-width/2,-height/2,width,height);c.restore();
 }
 paintSilverHeap(p,x,y){
  const L=Forest.Litter,c=this.ctx,{stage}=L.silverStage(p),names=['heap','mellow','humus'],widths=[48,45,40];
  // 단계가 바뀌면 같은 바닥점에서 0.4초 동안 겹쳐 넘긴다.
  const seen=this.silverHeapStages??=new Map(),prior=seen.get(p.id),now=this.phase;
  if(!prior||prior.stage!==stage)seen.set(p.id,{stage,from:prior?.stage,since:prior?now:-1});
  const cur=seen.get(p.id),blend=cur.from===undefined||this.state().settings.reducedMotion?1:Math.min(1,(now-cur.since)/.4);
  // 거름은 먹은 만큼 낮아진다. 금빛 잎 흔적은 끝까지 남는다.
  const left=stage===2?.72+.28*Math.min(1,p.U/2.5):1;
  const draw=(k,alpha,scale)=>{
   const art=this.assets['silver_'+names[k]+'-'+'abc'[p.look??0]];
   if(!art||alpha<=0)return;
   const width=this.w*widths[k]/360*scale,height=width*art.height/art.width;
   c.save();c.globalAlpha*=alpha;c.drawImage(art,x-width/2,y-height*.93,width,height);
   if(this.groundSnowLayer?.art)ForestEffects.surfaceSnow(c,art,this.objectSnowAt(p),[x-width/2,y-height*.93,width,height],null,'slab');
   c.restore();
  };
  if(blend<1)draw(cur.from,1-blend,1);
  draw(stage,blend,left);
 }
 drawSilverAir(c,w,h,s,view){
  const L=Forest.Litter,W=Forest.World;
  if(s.settings.reducedMotion||!overlapsView(view,W.MAP_SIDES.x0,W.MEADOW_BAND.y0-.3,W.MAP_SIDES.x1,W.MEADOW_BAND.y1))return;
  const fraction=Math.min(1,Math.max(0,this.phase-(this.tickAt??this.phase)));
  for(const q of L.silverFlights(s)){
   const t=Math.min(1,(s.worldTick+fraction-q.at)/q.span),ease=gentle(t);
   // 군락 아래쪽에서 떨어져 휘청이다 돌아눕고 멈춘다.
   const x=(q.from.x+(q.to.x-q.from.x)*t)*w+Math.sin(q.at+t*9)*7*Math.sin(Math.PI*t);
   const y=(q.from.y+(q.to.y-q.from.y)*ease)*h-Math.sin(Math.PI*t)*.012*h;
   this.paintSilverBlade(c,x,y,q.at,Math.sin(q.at+t*7)*.9*(1-t)+.2*t,.45+.55*Math.abs(Math.cos(t*8+q.at)),Math.min(1,t*8));
  }
 }
 drawBambooAir(c,w,h,s,view){
  const W=Forest.World,B=Forest.BambooGrove;
  if(s.settings.reducedMotion||!W.areaOpen(s,'lower')||
    !overlapsView(view,W.MAP_SIDES.x0,B.Y0-.4,W.MAP_SIDES.x1,B.Y1+.45))return;
  const fraction=Math.min(1,Math.max(0,this.phase-(this.tickAt??this.phase)));
  for(const q of Forest.Litter.bambooFlights(s)){
   const t=Math.min(1,(s.worldTick+fraction-q.at)/q.span),ease=gentle(t);
   const x=(q.from.x+(q.to.x-q.from.x)*t)*w+Math.sin(q.at+t*12)*9*Math.sin(Math.PI*t);
   const y=(q.from.y+(q.to.y-q.from.y)*ease)*h-(1-t)*(.085+.06*Math.sin(t*3))*h;
   const angle=q.at*.7+t*3.2,flutter=.28+.72*Math.abs(Math.cos(t*14+q.at));
   bambooLeafMark(c,this.bambooLeafArt().ochre,x,y,w*.044,angle,flutter,Math.min(1,t*10));
  }
 }

 drawBambooSpring(c,w,h,s,view,layers){
  const B=Forest.BambooGrove,site=B.springSite(s),restore=this.restorePreview;
  const restoring=B.isSpring(restore?.id);
  const q=restoring?restore:site&&{...site,...this.preview[site.id]};
  const basin=restoring?s.world.bambooSpring:B.spring(s);
  const bed=this.assets.bambooSpringBed,tube=this.assets.bambooSpringTube;
  const width=B.SPRING.width;
  if(!q||!bed||!tube||!overlapsView(view,q.x-width*.56,q.y-.20,q.x+width*.56,q.y+.025))return;
  layers.push({at:q.y,box:[q.x-width*.56,q.y-.20,q.x+width*.56,q.y+.025],paintMeadow:()=>{
   const dw=width*w,dh=dw*778/1364,k=dw/1364,x=q.x*w-dw/2,y=q.y*h-dh;
   const fill=basin?.cup??0,still=s.settings.reducedMotion;
   const fraction=Math.min(1,Math.max(0,this.phase-(this.tickAt??this.phase)));
   const age=basin?.pouredAt==null?Infinity:s.worldTick-basin.pouredAt+fraction;
   const down=still||age>=1.18?0:gentle(age/.34)*(1-gentle((age-.57)/.52));
   const bounce=still||age<1.06||age>=1.18?0:.026*Math.sin((age-1.06)*Math.PI/.12);
   const angle=.17-.255*down-.022*fill/B.SPRING.cup+bounce;
   // Pivot and endpoints in the basin drawing's source pixels.
   const pivotX=x+716*k,pivotY=y+367*k;
   const transform=(dx,dy)=>[pivotX+(dx*Math.cos(angle)-dy*Math.sin(angle))*k,
    pivotY+(dx*Math.sin(angle)+dy*Math.cos(angle))*k];
   const mouth=transform(-320,68),inlet=transform(179,-63);
   c.save();
   if(restoring)c.globalAlpha*=.80;
   if(q.flip){c.translate(q.x*w*2,0);c.scale(-1,1);}
   globalThis.ForestSeasonalLight?.grounded(c,Forest.Environment.solar(s),bed,[x,y,dw,dh],false,'bambooSpring');
   // In the mirrored drawing the horizontal offset also needs mirroring.
   // Let the taller rear rock cast farther than the low collecting bowl.
   const sun=Forest.Environment.solar(s);
   if(sun.direct>.008){
    const dx=(q.flip?-1:1)*sun.cast*dw,depth=dh*(.08-.05*sun.elevation);
    ForestSurfaces.wash(c,x+1090*k+dx*.129,y+441*k+depth,dw*.212,dh*.097,'54,60,48',.43*sun.direct,.31);
    ForestSurfaces.wash(c,x+370*k+dx*.084,y+730*k+depth*.73,dw*.242,dh*.085,'65,58,44',.37*sun.direct,1.7);
   }
   c.drawImage(bed,x,y,dw,dh);
   const depth=this.objectSnowAt(q);
   if(depth)ForestEffects.surfaceSnow(c,bed,depth,[x,y,dw,dh],null,'rim');
   if(!restoring)this.rememberPick(c,'patch',q.id,[x,y,dw,dh],ctx=>ctx.drawImage(bed,x,y,dw,dh));
   const dry=1-gentle((basin?.water??0)/1.6);
   if(dry>.005){
    const bottom=c.createRadialGradient(x+343*k,y+559*k,30*k,x+343*k,y+559*k,204*k);
    bottom.addColorStop(0,'rgba(173,157,111,'+(.76*dry)+')');
    bottom.addColorStop(.72,'rgba(162,145,99,'+(.50*dry)+')');
    bottom.addColorStop(1,'rgba(162,145,99,0)');
    c.fillStyle=bottom;
    c.beginPath();
    c.ellipse(x+343*k,y+558*k,204*k,78*k,-.08,0,2*Math.PI);c.fill();
   }
   c.save();
   c.translate(pivotX,pivotY);c.rotate(angle);
   c.drawImage(tube,-354*k,-86*k,552*k,184*k);
   if(depth)ForestEffects.surfaceSnow(c,tube,depth,[-354*k,-86*k,552*k,184*k],null,'rim');
   if(!restoring)this.rememberSprite(c,'patch',q.id,tube,[-354*k,-86*k,552*k,184*k]);
   c.restore();
   if(!still&&basin){
    const stroke=(start,end,shape,alpha,width)=>{
     c.strokeStyle='rgba(203,224,216,'+alpha+')';c.lineWidth=width;c.lineCap='round';
     c.beginPath();c.moveTo(...start);
     c.quadraticCurveTo(start[0]+shape,start[1]+(end[1]-start[1])*.39,...end);c.stroke();
    };
    const seep=[x+947*k,y+199*k],pool=[x+343*k,y+563*k];
    if(!down)stroke(seep,inlet,-8*k,.68,1.10);
    if(age>.20&&age<.76){
     const wash=gentle((age-.20)/.14)*(1-gentle((age-.59)/.17));
     stroke(mouth,pool,-22*k,.75*wash,1.55);
    }
    if(age>.31&&age<1.18){
     const spread=(age-.31)/.87;
     c.strokeStyle='rgba(220,235,214,'+(.56*(1-spread))+')';c.lineWidth=.68;
     for(let i=0;i<2;i++){
      c.beginPath();c.ellipse(pool[0],pool[1],(10+35*spread+i*6)*k,(2+8*spread+i*2)*k,-.13,0,2*Math.PI);c.stroke();
     }
    }
   }
   c.restore();
   if(!restoring&&!this.paused&&!this.editing&&!this.inspector&&!this.camera.overview&&age>=1.08&&age<1.26){
    const offset=q.x-this.camera.cx,d=Math.hypot(offset,(q.y-this.camera.cy)*1.6);
    if(d<.83&&this.bambooSpringMark!==basin.pouredAt){
     this.bambooSpringMark=basin.pouredAt;
     this.onMarker?.('bamboo-spring:'+basin.pouredAt,'bambooKnock',q.id,{
      level:.62*(1-.92*d/.83),pan:Math.max(-.65,Math.min(.65,offset*2))
     });
    }
   }
  }});
 }
 drawBambooTerrain(c,w,h,view){
  const {BAMBOO_BAND:{x0,x1,y0:groveTop},OLD_BAMBOO_TOP:y0}=Forest.World;
  const edge=bambooFloorPaintY(BAMBOO_SOIL_SOUTH);
  if(!overlapsView(view,x0,groveTop,x1,edge))return;
  const floor=this.assets['bambooFloor_'+this.cal()?.id]||this.assets.bambooFloor;
  if(!floor)return;
  let warped=this.bambooFloorWarp;
  if(warped?.source!==floor){
   // Assemble the entrance warp at whole bitmap pixels so the camera never sees strip edges.
   const pixelsPerUnit=floor.height/(BAMBOO_SOIL_SOUTH-y0);
   const height=Math.round((edge-groveTop)*pixelsPerUnit);
   const reuse=warped&&Object.hasOwn(this,'bambooFloorWarp');
   const image=reuse?warped.image:ForestEffects.canvas(floor.width,height);
   if(reuse){image.width=floor.width;image.height=height;}
   const ink=image.getContext('2d');
   const pixel=y=>Math.round((bambooFloorPaintY(y)-groveTop)*pixelsPerUnit);
   const strip=(top,bottom)=>{
    const y=pixel(top),end=pixel(bottom);
    const sourceY=(top-y0)*pixelsPerUnit,sourceH=(bottom-top)*pixelsPerUnit;
    ink.drawImage(floor,0,sourceY,floor.width,sourceH,0,y,floor.width,end-y);
   };
   const cut=BAMBOO_ENTRANCE_BLEND,dy=(BAMBOO_SOIL_SOUTH-cut)/12;
   strip(y0,cut);
   for(let i=0;i<12;i++)strip(cut+dy*i,cut+dy*(i+1));
   // Blend the two neighbouring washes over the pale track once per seasonal floor.
   // Preserve the moss-forest approach and the soft transparent southern edge.
   const wash=ForestEffects.canvas(image.width,image.height),brush=wash.getContext('2d');
   brush.drawImage(image,-Math.round(image.width*.21),0);brush.globalAlpha=.5;
   brush.drawImage(image,Math.round(image.width*.23),0);brush.globalAlpha=1;
   brush.globalCompositeOperation='destination-in';
   const mask=brush.createLinearGradient(0,0,image.width,0);
   for(const [t,a] of [[0,0],[.29,0],[.42,1],[.59,1],[.71,0],[1,0]])mask.addColorStop(t,'rgba(0,0,0,'+a+')');
   brush.fillStyle=mask;brush.fillRect(0,0,image.width,height);
   const tail=brush.createLinearGradient(0,height*.73,0,height*.89);
   tail.addColorStop(0,'black');tail.addColorStop(1,'transparent');
   brush.fillStyle=tail;brush.fillRect(0,0,image.width,height);
   ink.drawImage(wash,0,0);
   crossfadeBambooSoils(ink,image,groveTop,pixelsPerUnit);
   this.bambooFloorWarp=warped={source:floor,image};
  }
  const crop=globalThis.ForestRegionalArt?.bamboo?.washInView;
  if(crop&&!this.farFrame)crop(c,warped.image,w,h,view,x0,groveTop,x1-x0,edge-groveTop);
  else c.drawImage(warped.image,x0*w,groveTop*h,(x1-x0)*w,(edge-groveTop)*h);
 }
 // Source pixels. Fade the painted earth while protecting each leg,
 // post and the separate stepping stones with their original silhouettes.
 // Lengthen only the posts in the clear strip above the bench.
 thatchArt(art,p){
  if(this.thatchTile?.source===art)return this.thatchTile;
  const base=this.seatFloorArt(art,Forest.BambooDecor.ROOF,p.frame);
  const rise=36,tile=ForestEffects.canvas(base.width,base.height+rise);
  const g=tile.getContext('2d');
  g.drawImage(base,0,0,484,181,0,0,484,181);
  g.drawImage(base,0,181,484,14,0,181,484,14+rise);
  g.drawImage(base,0,195,484,116,0,195+rise,484,116);
  const front=ForestEffects.canvas(tile.width,tile.height),f=front.getContext('2d');
  f.drawImage(tile,45,0,310,181,45,0,310,181);
  for(const x of [65,304])f.drawImage(tile,x,181,35,135,x,181,35,135);
  return this.thatchTile={source:art,tile,front,rise};
 }
 thatchRect(rect){
  const extra=rect[3]*36/311;
  return [rect[0],rect[1]-extra,rect[2],rect[3]+extra];
 }
 seatFloorArt(art,id,frame){
  const cache=this.seatFloorTiles??=new WeakMap();
  if(cache.has(art))return cache.get(art);
  const eaves=id===Forest.BambooGrove.EAVES,thatch=id===Forest.BambooDecor.ROOF;
  const cell=frame??[0,0,art.width,art.height],tile=ForestEffects.canvas(cell[2],cell[3]);
  const g=tile.getContext('2d');
  g.drawImage(art,...cell,0,0,tile.width,tile.height);
  // [centre of post, foot, half-width]. Round off the bottom of each
  // exclusion so no rectangular strip of earth survives around the post.
  const legs=thatch?[[83,274,16],[321,297,17],[410,232,15]]:
   eaves?[[204,377,9],[407,410,9],[457,381,9]]:
   [[228,355,7],[252,344,6],[394,371,8],[434,354,7]];
  const [x0,y0,x1,y1]=thatch?[42,201,450,310]:eaves?[192,331,472,415]:[168,318,449,392];
  const floor=g.getImageData(x0,y0,x1-x0,y1-y0);
  for(let x=x0;x<x1;x++){
   // The two stone blocks have angled bottom faces, unlike the round
   // posts. Let the ground show through the last few grains of stone.
   const dx=x<220?x-169:x-280;
   const block=thatch&&Math.abs(dx)<=19;
   const edge=(x<220?264:273)+(dx<0?.19:-.41)*dx
    +.45*Math.sin(x*1.31)+.28*Math.sin(x*2.9);
   const lip=eaves?369+.164*(x-217)-.64*Math.max(0,x-404):370+.046*(x-243);
   const cut=lip+1.4*Math.sin(x*.16)+.9*Math.sin(x*.33);
   const sides=gentle((x-x0)/9)*gentle((x1-x)/10);
   const sill=237+.114*(x-148)-63*gentle((x-304)/49);
   for(let y=y0;y<y1;y++){
    let fade=thatch?.92*gentle((y-sill+9)/31):gentle((y-cut+36)/32);
    if(!fade)continue;
    if(eaves&&x<397&&y>lip+6)continue;
    for(const [u,v,r] of legs){
     const dx=Math.abs(x-u)/r;
     const end=v-2.3*dx*dx;
     fade*=1-gentle((1.18-dx)*4)*gentle((end+2-y)/4);
    }
    const i=4*((y-y0)*floor.width+x-x0);
    if(block){
     const face=gentle((19-Math.abs(dx))/3);
     const soil=face*gentle((y-edge+6)/6);
     fade*=1-face*gentle((edge+1-y)/4);
     for(let k=0;k<3;k++)floor.data[i+k]*=1-.21*soil;
    }
    floor.data[i+3]*=1-sides*fade;
   }
  }
  g.putImageData(floor,x0,y0);
  cache.set(art,tile);
  return tile;
 }
 // Local strips behind the legs, aligned with the original painting.
 // No per-frame gradients or new textures when the snow depth changes.
 seatDetail(stone,snow){
  const cache=this.seatDetailTiles??=[];
  const key=stone?0:snow?2:1;
  if(cache[key])return cache[key];
  const width=stone?484:640,top=stone?196:300;
  const tile=ForestEffects.canvas(width,136),g=tile.getContext('2d');
  g.translate(0,-top);
  const dab=(x,y,rx,ry,color,alpha,angle=0)=>{
   g.save();g.translate(x,y);g.rotate(angle);
   ForestSurfaces.wash(g,0,0,rx,ry,color,alpha,x*.032+y*.27);g.restore();
  };
  const speck=(x,y,rx,ry,angle,color)=>{
   g.fillStyle=color;g.beginPath();g.ellipse(x,y,rx,ry,angle,0,Math.PI*2);g.fill();
  };
  // Dry brush flecks stay fixed on the paper during camera movement.
  let seed=stone?743:301;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  if(stone){
   // Each block has a broad front face and a receding side face.
   for(const [x,y] of [[169,264],[280,273]]){
    dab(x,y-1,37,10,'122,101,69',.38,-.06);
    dab(x-8,y-1.5,17,3.8,'63,48,32',.76,.19);
    dab(x+8,y-3.3,14,3.2,'66,54,38',.70,-.39);
    for(let i=0;i<72;i++){
     const dx=rand()*46-23,dy=dx*(dx<0?.19:-.41)+Math.max(0,Math.abs(dx)-15)*.86+rand()*rand()*9-.8;
     speck(x+dx,y+dy,rand()*2+.5,.28+rand()*.68,(rand()-.46)*.75,
      i%3?'#58452c35':'#c9af7945');
    }
   }
   for(const [x,y] of [[83,274],[322,296],[410,232]]){
    dab(x,y-.6,20,4.2,'69,53,35',.61);
    dab(x-10,y+1,30,4,'172,142,88',.28,-.09);
   }
   for(const [x,y] of [[319,297],[399,235]]){
    for(let i=0;i<7;i++){
     const dx=rand()*40-20;
     speck(x+dx,y+rand()*6,.8+rand()*4,.25+rand()*.42,dx*.02-.16,
      i%3?'#edd59749':'#83623749');
    }
   }
  }else if(snow){
   // Sheltered, blue-grey packed snow, broken by warmer dry patches at
   // the rear. Use overlapping short strokes to avoid a level snow line.
   dab(316,363,175,37,'106,126,143',.44,.062);
   for(let i=0;i<64;i++){
    const x=166+rand()*296,t=(x-166)/296,y=347+t*14+Math.sin(13*t)*3+rand()*12;
    dab(x,y,13+rand()*22,6+rand()*12,'100,96,85',.16,.05);
   }
   // Uneven, low drifts collect outside the overhang. Their shaded
   // shoulders follow the opening instead of outlining individual posts.
   for(const [x,y,len] of [[140,383,61],[205,379,39],[278,376,52],[371,394,66],[458,403,57]]){
    dab(x,y+4,len,10,'145,168,185',.19,-.08);
    for(let i=0;i<12;i++){
     const dx=(rand()-.5)*len*1.28;
     dab(x+dx,y-4+rand()*8-dx*.065,9+rand()*16,3+rand()*6,'251,252,248',.19,-.1);
    }
   }
   for(const [x,y,r] of [[161,378,15],[228,355,9],[394,371,9],[460,399,16]]){
    dab(x,y+1,r*2.45,6,'83,102,124',.58,-.075);
   }
   for(let i=0;i<360;i++){
    const x=110+rand()*392,y=367+.06*(x-260)+rand()*34+4*Math.sin(x*.063);
    speck(x,y,.38+rand()*2,.19+rand()*.48,-.17,i%3?'#fffefa50':'#8a9ea737');
   }
  }else{
   for(const [x,y,r] of [[161,378,12],[228,355,8],[394,371,8],[460,399,11]]){
    dab(x,y,r*1.54,3.3,'57,44,32',.65);
   }
  }
  return cache[key]={tile,top,full:stone?311:402};
 }
 seatFooting(c,rect,site,stone){
  const depth=Math.max(ForestEffects.groundSnowAt(this.groundSnowLayer,site),
   ForestEffects.groundSnowAt(this.meadowSnowLayer,site));
  const cover=gentle((depth-.06)/.62);
  const [x,y,w,h]=rect;
  const draw=(snow,weight)=>{
   if(weight<.005)return;
   const {tile,top,full}=this.seatDetail(stone,snow);
   c.save();c.globalAlpha*=weight;c.drawImage(tile,x,y+top*h/full,w,tile.height*h/full);c.restore();
  };
  if(!stone)draw(true,cover);
  draw(false,stone?1-.55*cover:1);
 }
 drawBambooBenches(c,w,h,s,view,layers){
  const B=Forest.BambooGrove;
  const restore=this.restorePreview;
  for(const site of B.benchSites(s,this.preview,restore)){
   const art=this.assets[site.id],left=site.x-site.width*.5,top=site.y-site.height;
   if(!art||!overlapsView(view,left,top,left+site.width,site.y))continue;
   const rect=[left*w,top*h,site.width*w,site.height*h],seats=B.benchSeats(site);
   // Stamp the feet above snow too.
   const painted=this.seatFloorArt(art,site.id);
   globalThis.ForestSeasonalLight?.grounded(c,Forest.Environment.solar(s),painted,rect,site.flip,site.id);
   // The eaves and bench back are behind both seated friends in the normal world depth pass.
   layers.push({at:seats[0].y-.012,box:[left,top,left+site.width,top+site.height],paintMeadow:()=>{
    c.save();
    if(site.flip){c.translate(2*site.x*w,0);c.scale(-1,1);}
    if(site.id===B.ROCK_BENCH)this.seatFooting(c,rect,site,false);
    c.drawImage(painted,...rect);
    const depth=this.objectSnowAt(site);
    if(depth)ForestEffects.surfaceSnow(c,painted,depth,rect,null,site.id===B.EAVES?'eaves':'bench');
    this.rememberSprite(c,this.editing?'patch':'bamboo-bench',site.id,art,rect);
    c.restore();
    globalThis.ForestSeasonalLight?.porch(this,c,site.id,rect,site);
    if(site.id===B.EAVES&&!this.editing&&!restore&&!this.facilityPreview&&!this.shopPreview)
     this.drawBambooEavesRain(c,w,h,s,site);
   }});
  }
 }
 makeLampLight(){
  // One cached sheet: ground above, stone openings and night spill below.
  const tile=ForestEffects.canvas(256,256),g=tile.getContext('2d');
  function wash(x,y,rx,ry,angle,color,opacity){
   g.save();g.translate(x,y);g.rotate(angle);g.scale(rx,ry);
   const tint=g.createRadialGradient(0,0,0,0,0,1);
   tint.addColorStop(0,color);tint.addColorStop(.43,color+'88');tint.addColorStop(1,color+'00');
   g.globalAlpha=opacity;g.fillStyle=tint;g.fillRect(-1,-1,2,2);g.restore();
  }
  // A low, broken reflection along the soil and two softer spills from the panes.
  wash(128,52,118,43,-.055,'#ffbd64',.26);
  wash(101,74,73,29,-.34,'#ffc266',.34);
  wash(168,65,76,22,.16,'#ffd88a',.36);
  wash(122,61,59,15,-.08,'#ffdf92',.36);
  wash(76,94,37,8,-.14,'#ffdc90',.12);
  wash(180,78,48,6,.09,'#ffcf80',.14);
  g.translate(0,128);
  wash(64,70,61,40,0,'#ffad43',.38);
  wash(54,69,23,21,.08,'#ffbc45',.73);
  wash(84,68,16,20,-.08,'#ffbf4e',.72);
  // Follow the tapered stone frames in the original 163 × 169 sprite.
  g.fillStyle='#fff7cf';g.globalAlpha=.77;
  g.beginPath();g.moveTo(49,64);g.lineTo(63,64);g.lineTo(63,75);g.lineTo(49,73);g.fill();
  g.beginPath();g.moveTo(80,63);g.lineTo(87,62);g.lineTo(87,72);g.lineTo(80,74);g.fill();
  g.translate(128,0);
  wash(64,60,59,34,-.04,'#ff8a2a',.32);
  wash(51,61,38,23,-.32,'#ff9c3b',.68);
  wash(80,59,32,20,.26,'#ffb546',.58);
  wash(64,85,56,10,.06,'#ff8f2c',.17);
  return tile;
 }
 drawRegionalDecor(c,w,h,s,view,layers,region){
  const D=Forest.BambooDecor,aboveSnow=[],ground=[],paths=[];
  const meadow=region==='meadow';
  const restore=this.restorePreview,batch=this.decorRestoreBatch;
  const sites=Forest.BambooDecor.sites(s,this.preview,restore);
  if(batch)for(const point of batch.points)sites.push(Forest.BambooDecor.pose(point));
  const modules=this.moduleBatch;
  if(modules)for(const point of modules.points)sites.push(Forest.BambooDecor.pose(point));
  const posts=new Set();
  for(const p of sites){
   if(p.region!==region)continue;
   const type=D.typeOf(p.id),d=D.spec(type);
   // Old dirt records have no turn. Give them a default paint direction without writing it to the save.
   const line=D.shape(p)??(D.family(type)==='dirt'?D.shape({...p,turn:0}):null);
   const art=meadow?(p.art===D.spec(D.GRAVEL).art?this.assets.meadowStonework:
    p.art===D.spec(D.ROOF).art?this.assets.meadowFurniture:this.assets.meadowFurnishings):
    type===D.PEBBLES?this.assets.bambooPebbles:this.assets.bambooDecor;
   if(!art)continue;
   if(line){
    const dirt=p.flat,shapePoints=[line.at(0),line.at(.5),line.at(1)];
    const xs=shapePoints.map(q=>q.x),ys=shapePoints.map(q=>q.y);
    const left=Math.min(...xs)-.15,top=Math.min(...ys)-.14,right=Math.max(...xs)+.15,bottom=Math.max(...ys)+.085;
    const visible=overlapsView(view,left,top,right,bottom);
    if(!visible&&!(meadow&&dirt))continue;
    const paint=()=>{
     const draw=ink=>{
      ink.beginPath();
      for(const [a,b] of line.spans)for(let i=0;i<=12;i++){const q=line.at(a+(b-a)*i/12);if(i===0)ink.moveTo(q.x*w,q.y*h);else ink.lineTo(q.x*w,q.y*h);}
      ink.lineWidth=(dirt?.105:.075)*w;ink.lineCap='round';ink.stroke();
     };
     if(!dirt&&!meadow){
      c.save();this.drawJoinedFence(c,w,h,art,line.ends,posts);c.restore();
     }
     this.rememberPick(c,'patch',p.id,[left*w,top*h,(right-left)*w,(bottom-top)*h],draw);
    };
    if(dirt){paths.push({line,taper:d.variant==='end',visible});if(visible)paint();}
    else{
     if(meadow)this.queueMeadowWall(c,w,h,p,line,layers);
     layers.push({at:Math.max(...ys),paintMeadow:paint});
    }
    continue;
   }
   const base=d.anchor??(p.flat?.53:.92);
   const anchor=type===D.FLAG?.21:.5;
   const left=p.x-p.width*anchor,top=p.y-p.height*base;
   const planted=type==='meadow-decor-sparse-grass'||type==='meadow-decor-dense-grass';
   const rect=[left*w,top*h,p.width*w,p.height*h];
   // Upright furniture needs its contact above the seasonal snow mask.
   // Painted paths, leaves and grasses already belong to the soil.
   if(!planted&&(!p.flat||p.aboveSnow)&&p.frame&&overlapsView(view,p.x-p.width-p.height*1.4,top,p.x+p.width+p.height*1.4,p.y+p.height*.43))
    aboveSnow.push(()=>globalThis.ForestSeasonalLight?.grounded(c,Forest.Environment.solar(s),art,rect,p.flip,type,
     p.flat?0:.25,p.frame,anchor));
   // The warm area is unchanged. Only the visible reflection follows the ground plane.
   const lit=type===D.LAMP&&D.lampLit(s,Forest.Environment);
   if(lit){
    const r=D.LAMP_RADIUS;
    if(overlapsView(view,p.x-r,p.y-r*.5/1.6,p.x+r,p.y+r*.5/1.6)){
     const tile=this.lampLight??=this.makeLampLight();
     aboveSnow.push(()=>{
      if(p.flip){c.save();c.translate(2*p.x*w,0);c.scale(-1,1);}
      c.drawImage(tile,0,0,256,128,(p.x-r)*w,p.y*h-r*w*.5,2*r*w,r*w);
      if(p.flip)c.restore();
     });
    }
   }
   const right=p.flip?p.x+p.width*anchor:left+p.width;
   const roofTop=type===D.ROOF?top-p.height*36/311:top;
   if(!overlapsView(view,right-p.width,roofTop,right,top+p.height))continue;
   const paint=()=>{
    c.save();
    if(p.flip){c.translate(2*p.x*w,0);c.scale(-1,1);}
    if(meadow)this.drawMeadowFurnishing(c,w,h,s,p,art,rect);
    else if(type===D.BASIN||type===D.CHIME)this.drawBambooDecorDetail(c,s,p,art,rect,type);
    else c.drawImage(art,...p.frame,...rect);
    if(lit){
     c.drawImage(this.lampLight??=this.makeLampLight(),0,128,128,128,...rect);
     globalThis.ForestSeasonalLight?.stoneLamp?.(this,p);
    }
    if(!meadow&&(!p.flat||p.aboveSnow)){
     const depth=this.objectSnowAt(p);
     if(depth){
      const profile=type===D.CHIME?'chime':type===D.BASIN?'rim':type===D.LAMP?'lamp':p.flat?'slab':'stone';
      ForestEffects.surfaceSnow(c,art,depth,rect,p.frame,profile);
     }
    }
    if(this.editing||this.drawingPicks){
     const grass=meadow&&this.assets[type==='meadow-decor-sparse-grass'?'windMeadowGrassLow':
      type==='meadow-decor-dense-grass'?'windMeadowGrass':''];
     if(grass){
      const width=p.width*w,height=width*grass.height/grass.width;
      this.rememberSprite(c,'patch',p.id,grass,[p.x*w-width*.55,p.y*h-height,width,height]);
     }else if(p.flat&&this.editing)this.rememberPick(c,'patch',p.id,rect,probe=>probe.fillRect(...rect));
     else if(type===D.ROOF)this.rememberSprite(c,'patch',p.id,this.thatchArt(art,p).tile,this.thatchRect(rect));
     else this.rememberSprite(c,'patch',p.id,art,rect,p.frame);
    }
    c.restore();
    if(type===D.ROOF)globalThis.ForestSeasonalLight?.porch(this,c,type,rect,p);
   };
   if(!p.flat)layers.push({at:meadow&&d.group==='shelter'?p.y-.027:p.y,box:[p.x-p.width,roofTop,p.x+p.width,top+p.height],paintMeadow:paint});
   else if(p.aboveSnow)aboveSnow.push(paint);
   else ground.push(paint);
   if(type===D.ROOF&&s.individuals.some(q=>q.stroll?.decorSeat===p.id&&q.stroll.arrivedAt!=null)){
    // Restore just the near thatch and uprights over the occupants.
    layers.push({at:p.y-.012,paintMeadow:()=>{
     c.save();
     if(p.flip){c.translate(2*p.x*w,0);c.scale(-1,1);}
     const front=this.thatchArt(art,p).front,bounds=this.thatchRect(rect);
     c.drawImage(front,...bounds);
     const depth=this.objectSnowAt(p);
     if(depth)ForestEffects.surfaceSnow(c,front,depth,bounds,null,'thatch');
     c.restore();
    }});
   }
  }
  if(paths.some(p=>p.visible))this.drawGroundPaths(c,w,h,region,paths);
  for(const paint of ground)paint();
  return aboveSnow;
 }
 drawBambooDecorDetail(c,s,p,art,rect,type){
  const D=Forest.BambooDecor,[sx,sy,sw,sh]=p.frame,[x,y,width,height]=rect;
  const live=!this.editing&&!this.shopPreview&&!this.restorePreview&&!this.inspector&&!this.paused&&!this.camera.overview;
  if(type===D.BASIN){
   c.drawImage(art,...p.frame,...rect);
   const fill=(p.water??0)/D.BASIN_CAPACITY,cx=x+width*.489,cy=y+height*.379;
   c.save();
   c.fillStyle='rgba(110,96,72,'+(.91*(1-fill))+')';
   c.beginPath();c.ellipse(cx,cy,width*.263,height*.105,-.025,0,Math.PI*2);c.fill();
   const tick=s.worldTick,npc=Forest.BambooLife.dudeogi(s);
   const sipping=npc?.used?.tick===tick&&npc.used.basin===p.id||
    s.individuals.some(friend=>friend.motion?.tick===tick&&friend.motion.bambooBasin===p.id);
   if(live&&sipping){
    const f=s.settings.reducedMotion?.36:Math.max(0,Math.min(1,this.phase-(this.tickAt??this.phase)));
    c.strokeStyle='rgba(225,233,209,'+(.65*(1-f))+')';c.lineWidth=.8;
    c.beginPath();c.ellipse(cx,cy,width*(.06+.13*f),height*(.027+.038*f),0,0,Math.PI*2);c.stroke();
   }
   c.restore();
   return;
  }
  const sway=live&&!s.settings.reducedMotion&&s.weather.wind>=14
   ?Math.sin(this.phase*4.1+p.x*3+p.y)*Math.min(.15,s.weather.wind/320):0;
  if(sway){
   const cut=.595,top=.18;
   c.drawImage(art,sx,sy,sw,sh*top,x,y,width,height*top);
   c.drawImage(art,sx,sy+sh*top,sw*cut,sh*(1-top),x,y+height*top,width*cut,height*(1-top));
   c.save();c.translate(x+width*.772,y+height*top);c.rotate(sway);
   c.drawImage(art,sx+sw*cut,sy+sh*top,sw*(1-cut),sh*(1-top),width*(cut-.772),0,width*(1-cut),height*(1-top));
   c.restore();
  }else c.drawImage(art,...p.frame,...rect);
  if(!live)return;
  const listener=[Forest.BambooLife.dudeogi(s),...s.individuals].find(q=>D.chimeLook(s,q)?.id===p.id);
  if(listener)this.onMarker?.('wind-chime:'+p.id+':'+listener.bambooChime.tick,'bambooKnock',p.id,{position:p,level:.44,duration:.65,waitForBuffer:true});
 }
 decorModuleThumbnail(type){
  const D=Forest.BambooDecor,family=D.family(type);
  if(!family||!this.ready)return null;
  if(family==='stone-wall'&&!this.assets.meadowWallStones||family==='fence'&&!this.assets.bambooDecor)return null;
  const cache=this.decorModuleThumbnails??=new Map();
  if(cache.has(type))return cache.get(type);
  const canvas=ForestEffects.canvas(152,104),ink=canvas.getContext('2d'),w=208,h=1.6*w;
  const point={id:type,x:canvas.width/2/w,y:canvas.height*.56/h,turn:0,flip:false};
  const line=D.shape(point);
  if(family==='stone-wall'){
   const layers=[];
   this.queueMeadowWall(ink,w,h,point,line,layers,false);
   for(const layer of layers.sort((a,b)=>a.at-b.at))layer.paintMeadow();
  }else if(family==='fence')this.drawJoinedFence(ink,w,h,this.assets.bambooDecor,line.ends,new Set(),false);
  else this.paintGroundPaths(ink,w,h,D.spec(type).region,[{line,taper:D.spec(type).variant==='end'}]);
  const {width,height}=canvas,{data}=ink.getImageData(0,0,width,height);
  let left=width,top=height,right=-1,bottom=-1;
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
   if(data[(y*width+x)*4+3]<12)continue;
   left=Math.min(left,x);top=Math.min(top,y);right=Math.max(right,x);bottom=Math.max(bottom,y);
  }
  let art=canvas;
  if(right>=left){
   const dw=right-left+1,dh=bottom-top+1;
   art=ForestEffects.canvas(dw+8,dh+8);
   art.getContext('2d').drawImage(canvas,left,top,dw,dh,4,4,dw,dh);
  }
  const url=art.toDataURL?.();
  const thumbnail=url?.startsWith('data:image/png;base64,')?url:null;
  cache.set(type,thumbnail);
  return thumbnail;
 }
 traceGroundPaths(c,w,h,paths,radius,fade=0,wobble=1,phase=0){
  // Construct one continuously filled silhouette for the connected pieces. Brush width is measured
  // on the ground plane, so viewport-vertical paths and rotated curves retain the same width at a joint.
  c.beginPath();
  for(const {line,taper,openStart,openEnd} of paths){
   const bank=[[],[]],bleed=.105*radius/.095;
   // Feather the free end of a player-laid dirt path. Joined ports keep
   // their exact overlap, even where two modules bend in opposite directions.
   const first=openStart?fade-bleed:-.032,last=taper?1:openEnd?1+bleed-fade:1.032;
   for(let i=0;i<=24;i++){
    const t=first+(last-first)*i/24,p=line.at(t),a=line.at(t-.005),b=line.at(t+.005);
    const dx=b.x-a.x,dy=(b.y-a.y)*1.6,n=Math.hypot(dx,dy);
     const ripple=1+wobble*(.057*Math.sin(p.x*31+p.y*15+phase)+.032*Math.sin(p.x*73-p.y*39+phase*1.7));
    const outside=openStart&&t<fade?fade-t:openEnd&&t>1-fade?t-1+fade:0;
    const soften=Math.sqrt(Math.max(0,1-(outside/bleed)**2));
    const r=radius*ripple*soften*(taper?Math.max(.025,1-gentle((t-.16)/.84)):1);
    const ox=-dy/n*r,oy=dx/n*r/1.6;
    bank[0].push([(p.x+ox)*w,(p.y+oy)*h]);bank[1].push([(p.x-ox)*w,(p.y-oy)*h]);
   }
   c.moveTo(...bank[0][0]);
   for(const q of bank[0].slice(1))c.lineTo(...q);
   for(const q of bank[1].reverse())c.lineTo(...q);
   c.closePath();
  }
 }
 drawGroundPaths(c,w,h,region,paths){
  const limits=paths.map(path=>[...path.line.ends,path.line.at(.5)]);
  const key=JSON.stringify([w,h,...paths.map((path,i)=>[path.taper,limits[i]])]);
  const cache=this.groundPathLayers??={};
  if(cache[region]?.key!==key){
   const points=limits.flat(),xs=points.map(q=>q.x*w),ys=points.map(q=>q.y*h),padding=.21*w;
   const x=Math.floor(Math.min(...xs)-padding),y=Math.floor(Math.min(...ys)-padding);
   const image=ForestEffects.canvas(Math.ceil(Math.max(...xs)+padding-x),Math.ceil(Math.max(...ys)+padding-y));
   const ink=image.getContext('2d');ink.translate(-x,-y);this.paintGroundPaths(ink,w,h,region,paths);
   cache[region]={key,x,y,image};
  }
  const {image,x,y}=cache[region];c.drawImage(image,x,y);
 }
 paintMeadowTread(c,w,h,paths){
  // Rasterise the union once on layout change. The seeded paper pigment,
  // broken edges and gravel stay fixed in world space while panning.
  const strips=Forest.BambooDecor.meadowTread(paths),all=strips.flatMap(s=>s.points);
  const xs=all.map(p=>p.x*w),ys=all.map(p=>p.y*h),border=Math.ceil(.19*w);
  const left=Math.floor(Math.min(...xs))-border,top=Math.floor(Math.min(...ys))-border;
  const width=Math.ceil(Math.max(...xs))+border-left,height=Math.ceil(Math.max(...ys))+border-top;
  const tile=ForestEffects.canvas(width,height),ink=tile.getContext('2d');
  const field=new Float32Array(width*height),side=new Int8Array(width*height),pic=ink.createImageData(width,height),data=pic.data;
  const hash=(x,y)=>{
   let a=Math.imul(x,374761393)+Math.imul(y,668265263);
   a=Math.imul(a^(a>>>13),1274126177);
   return ((a^(a>>>16))>>>0)/4294967296;
  };
  const noise=(x,y,n)=>{
   x/=n;y/=n;
   const i=Math.floor(x),j=Math.floor(y),u=gentle(x-i),v=gentle(y-j);
   return ((1-u)*hash(i,j)+u*hash(i+1,j))*(1-v)+((1-u)*hash(i,j+1)+u*hash(i+1,j+1))*v;
  };
  for(const {points} of strips){
   for(let j=1;j<points.length;j++){
    const a=points[j-1],b=points[j],x=a.x*w-left,y=a.y*h-top;
    const dx=(b.x-a.x)*w,dy=(b.y-a.y)*h,len=dx*dx+dy*dy||1;
    const pad=Math.max(a.radius,b.radius)*w;
    const x0=Math.max(0,Math.floor(x+Math.min(dx,0)-pad)),x1=Math.min(width,Math.ceil(x+Math.max(dx,0)+pad));
    const y0=Math.max(0,Math.floor(y+Math.min(dy,0)-pad)),y1=Math.min(height,Math.ceil(y+Math.max(dy,0)+pad));
    for(let yy=y0;yy<y1;yy++)for(let xx=x0;xx<x1;xx++){
     const sx=xx+.5-x,sy=yy+.5-y,u=Math.max(0,Math.min(1,(sx*dx+sy*dy)/len));
     const d2=(sx-dx*u)**2+(sy-dy*u)**2;
     if(d2>pad*pad)continue;
     const amount=1-Math.sqrt(d2)/(w*(a.radius+u*(b.radius-a.radius)));
     const index=yy*width+xx;
     if(amount>field[index]){
      field[index]=amount;
      const nx=sx-dx*u,ny=sy-dy*u;
      side[index]=Math.round(100*(ny*.84-nx*.54)/(Math.sqrt(d2)||1));
     }
    }
   }
  }
  for(let k=0;k<field.length;k++){
   if(!field[k])continue;
   const x=k%width+left,y=Math.floor(k/width)+top;
   const depth=gentle((y/h-2.46)/1.78),rise=gentle((y/h-2.49)/.38);
   const sand=noise(x,y,26),dust=noise(x+53,y-41,6),grain=hash(x,y);
   const fleck=noise(x,y*1.65,2.6),bank=field[k]+(sand-.5)*.24+(dust-.5)*.18+(fleck-.5)*.112;
   const body=gentle((bank-.044)/.58),tread=gentle((bank-.20)/.58);
   const rim=gentle((bank-.18)/.17)*(1-gentle((bank-.34)/.27));
   const sun=side[k]*.01,vein=noise(x*.71,y*1.40,13);
   const tooth=(.60+.43*depth)*(1-.39*tread);
   const worn=(sand-.5)*23+(vein-.5)*14+((dust-.5)*19+(fleck-.5)*25+(grain-.5)*18)*tooth;
   const lip=(sun*18-7)*rim*(.20+1.27*vein);
   const shade=(1-tread)*gentle((.72-vein)*2.6)*16;
   const v=worn+lip-shade;
   const offset=4*k;
   data[offset]=165+59*tread+v+depth*5;
   data[offset+1]=147+48*tread+v+depth*3;
   data[offset+2]=108+39*tread+v*.76+(1-depth)*14;
   data[offset+3]=body*(107+84*tread+16*depth)*(1-.26*gentle((dust-.66)*3))*(.61+.39*rise);
  }
  ink.putImageData(pic,0,0);
  // Tiny chipped stones, low brush strokes and loose grains at the verge.
  for(let k=0;k<field.length;k+=2){
   const f=field[k];if(f<.20)continue;
   const x=k%width,y=Math.floor(k/width),i=x+left,j=y+top;
   const depth=gentle((j/h-2.46)/1.78);
   if(hash(i+242,j-176)>(.024+.019*depth)*(f>.66?.21:1))continue;
   const r=hash(i-21,j),p=hash(i,j+9),size=(.44+2.65*r**5)*(.59+.56*depth);
   const color=p<.4?'113,81,53':p<.57?'139,126,84':'255,239,193';
   ink.fillStyle='rgba('+color+','+(.17+.37*r)*gentle((f-.2)/.26)+')';
   ink.beginPath();ink.ellipse(x+p,y+r,size*(p<.08?2.2:1.18),size*.58,(p-.5)*1.2,0,Math.PI*2);ink.fill();
   if(size>1.35&&p<.57){
    ink.fillStyle='rgba(255,238,192,.45)';ink.fillRect(x-size*.42,y-size*.32,size*.85,.68);
   }
  }
  // Broken blades at the verge are part of the dry wash, under any snow.
  for(let k=0;k<field.length;k+=3){
   const f=field[k];if(f<.13||f>.33)continue;
   const x=k%width,y=Math.floor(k/width),i=x+left,j=y+top;
   if(hash(i+46,j+29)>.022||noise(i+4,j,14)<.45)continue;
   const h0=(1+3*hash(i+9,j))*(.55+.6*gentle((j/h-2.48)/1.73));
   ink.lineWidth=.62;
   for(let n=0;n<4;n++){
    const lean=hash(i+13*n,j+6)*2-1,z=h0*(1.2-.6*Math.abs(lean));
    ink.beginPath();ink.moveTo(x,y);
    ink.quadraticCurveTo(x+lean*z*.65,y-z,x+lean*z*1.45,y-z*.82);
    ink.strokeStyle=n===1?'rgba(254,227,165,.66)':'rgba(97,104,60,.41)';
    ink.stroke();
   }
  }
  c.drawImage(tile,left,top);
 }
 paintGroundPaths(c,w,h,region,paths){
  if(region==='meadow')return this.paintMeadowTread(c,w,h,paths);
  const D=Forest.BambooDecor;
  for(const path of paths){
   const joined=end=>end&&paths.some(other=>other!==path&&other.line.ports.some(q=>q&&D.distance(end,q)<.016));
   path.openStart=!joined(path.line.ports[0]);path.openEnd=!path.taper&&!joined(path.line.ports[1]);
  }
  const radius=.074,pigments=['117,90,51','213,181,129','239,219,168'];
  const grains=this.groundPathGrains??={};
  if(!grains[region]){
   const size=128,texture=grains[region]=ForestEffects.canvas(size,size),ink=texture.getContext('2d');
   const random=n=>{const v=Math.sin(n*17.153+9.47)*27131.513;return v-Math.floor(v);};
   for(let i=0;i<550;i++){
    const x=size*random(i+111),y=size*random(i+1701),r=.23+.65*random(i+3897);
    const brush=i%5===0,angle=Math.sin(i*11);
    ink.fillStyle='rgba('+pigments[i%3]+','+(brush?.13:i%3===2?.32:.28)+')';
    ink.beginPath();ink.ellipse(x,y,r*(brush?4.8:1.7),r*(brush?1.2:.55),angle,0,Math.PI*2);ink.fill();
   }
  }
  const grain=c.createPattern(grains[region],'repeat');
  c.save();
  for(let i=0;i<11;i++){
   c.fillStyle='rgba('+pigments[1]+',.087)';
   this.traceGroundPaths(c,w,h,paths,radius*(1-i*.064),i*.015);
   c.fill();
  }
  if(grain){
   this.traceGroundPaths(c,w,h,paths,radius*.64,.05);
   c.fillStyle=grain;c.fill();
  }
  c.restore();
 }
 queueMeadowWall(c,w,h,p,line,layers,inWorld=true){
  const atlas=this.assets.meadowWallStones;
  if(!atlas)return;
  const end=Forest.BambooDecor.spec(p.id).variant==='end';
  // Build both stone courses from individual blocks with top and side faces. The spacing follows
  // the wall's exact floor line, including the gap, while each upright stone keeps its own volume.
  for(const [from,to] of line.spans){
   const a=line.at(from),b=line.at(to),n=Math.ceil(Forest.BambooDecor.distance(a,b)/.055);
   const blocks=[];
   for(let i=0;i<n;i++){
    const t=from+(to-from)*(i+.50)/n,q=line.at(t),x=q.x*w,y=q.y*h;
    const taper=end?1-.36*gentle(t):1;
    const seed=Math.floor(q.x*133+q.y*251)+i*11;
    const width=w*(.093+.007*Math.sin(seed))*taper,height=w*(.056+.004*Math.cos(seed))*taper;
    const upper=line.at(from+(to-from)*(i+.60)/n);
    blocks.push({x,y,width,height,seed,upper:t<.75||!end?upper:null});
   }
   blocks.sort((a,b)=>a.y-b.y);
   layers.push({at:Math.max(a.y,b.y),paintMeadow:()=>{
    for(const q of blocks){
     globalThis.ForestSeasonalLight?.lowStone(c,Forest.Environment.solar(this.state()),q.x,q.y,q.width*1.23,q.height*2);
     this.paintMeadowWallStone(c,atlas,q.seed,q.x,q.y,q.width,q.height,!inWorld||q.upper?0:this.objectSnowAt({x:q.x/w,y:q.y/h}));
    }
    for(const q of blocks)if(q.upper)this.paintMeadowWallStone(c,atlas,q.seed+3,q.upper.x*w,q.upper.y*h-q.height*.63,q.width*.93,q.height*.91,inWorld?this.objectSnowAt(q.upper):0);
   }});
  }
 }
 paintMeadowWallStone(c,atlas,seed,x,y,w,h,depth=0){
  const tile=((seed%6)+6)%6,col=tile%3,row=Math.floor(tile/3),tw=atlas.width/3,th=atlas.height/2;
  c.drawImage(atlas,col*tw,row*th,tw,th,x-w/2,y-h*.89,w,h);
  if(depth)ForestEffects.surfaceSnow(c,atlas,depth,[x-w/2,y-h*.89,w,h],[col*tw,row*th,tw,th],'slab');
 }
 drawMeadowFurnishing(c,w,h,s,p,art,rect){
  const D=Forest.BambooDecor,type=D.typeOf(p.id),[sx,sy,sw,sh]=p.frame,[x,y,dw,dh]=rect;
  const wind=Math.min(1,(s.weather.wind??0)/70),dir=Math.cos(s.weather.wind_dir??0),time=this.phase??0;
  const still=s.settings.reducedMotion||this.paused,depth=this.objectSnowAt(p);
  const grass=['meadow-decor-sparse-grass','meadow-decor-dense-grass'].includes(type);
  if(grass){
   const low=type==='meadow-decor-sparse-grass',source=this.assets[low?'windMeadowGrassLow':'windMeadowGrass'];
   if(source){
    const cal=Forest.Environment.calendar(s),style=Forest.Silvergrass.appearance({width:p.width,seed:3,planted:true},cal);
    const bare=this.silvergrassArt(source,style.heads===false);
    const leaf=depth&&style.heads?ForestEffects.snowHead(bare,depth):bare;
    this.paintSilvergrass(c,{x:p.x,y:p.y,seed:3,opacity:1,style:{...style,opacity:.94}},leaf,dw,dw*source.height/source.width*(1-.18*depth),
     still?0:wind*(1-.28*depth)*(dir*.13+.13*Math.sin(time*2-p.x*3.1-p.y*2.7)),w,h,p.flip?-1:1);
    return;
   }
  }
  c.save();
  if(type==='meadow-decor-asters')c.globalAlpha*=.80;
  if(type===D.SUN_ROCK||type==='meadow-decor-slate')c.filter='sepia(.19) saturate(.78) contrast(.91)';
  if(type==='meadow-decor-dry-grass'||type==='meadow-decor-loose-leaves')c.globalAlpha*=.72;
  if(type===D.ROOF){
   this.seatFooting(c,rect,p,true);
   const roof=this.thatchArt(art,p).tile,bounds=this.thatchRect(rect);
   c.drawImage(roof,...bounds);
   if(depth)ForestEffects.surfaceSnow(c,roof,depth,bounds,null,'thatch');
  }
  else if(type===D.FLAG){
   const split=Math.round(sw*.24),width=dw*split/sw;
   const ripple=still?0:Math.sin(time*4.3+p.x*3)*wind*.10;
   c.drawImage(art,sx,sy,split,sh,x,y,width,dh);
   if(depth)ForestEffects.surfaceSnow(c,art,depth,[x,y,width,dh],[sx,sy,split,sh],'rim');
   c.save();c.transform(1,ripple,0,1,x+width,y);
   c.drawImage(art,sx+split,sy,sw-split,sh,0,0,dw-width,dh);
   if(depth)ForestEffects.surfaceSnow(c,art,depth*.36,[0,0,dw-width,dh],[sx+split,sy,sw-split,sh],'rim');
   c.restore();
  }else c.drawImage(art,...p.frame,...rect);
  c.restore();
  if(depth&&type!==D.ROOF&&type!==D.FLAG&&(!p.flat||p.aboveSnow))
   ForestEffects.surfaceSnow(c,art,depth,rect,p.frame,type===D.LANTERN?'lamp':p.flat?'slab':'stone');
  if(type===D.LANTERN&&['dusk','night','deep'].includes(Forest.Environment.timeKey(s))){
   const px=x+dw*.52,py=y+dh*.52,r=dw*.70,glow=c.createRadialGradient(px,py,0,px,py,r);
   glow.addColorStop(0,'rgba(250,187,89,.29)');glow.addColorStop(1,'rgba(250,187,89,0)');
   c.fillStyle=glow;c.fillRect(px-r,py-r,r*2,r*2);
  }
 }
 drawJoinedFence(c,w,h,art,ports,posts,inWorld=true){
  const [sx,sy]=Forest.BambooDecor.spec(Forest.BambooDecor.FENCE).frame;
  const [a,b]=[...ports].sort((p,q)=>p.x-q.x),x=a.x*w,y=a.y*h,dx=(b.x-a.x)*w,dy=(b.y-a.y)*h;
  const unit=w*.32/259;
  c.save();c.transform(dx/180,dy/180,0,unit,x,y);
  c.drawImage(art,sx+54,sy+20,154,60,10,-79,154,60);
  const snow=inWorld&&this.objectSnowAt({x:(a.x+b.x)*.5,y:(a.y+b.y)*.5});
  if(snow)ForestEffects.surfaceSnow(c,art,snow,[10,-79,154,60],[sx+54,sy+20,154,60]);
  c.restore();
  for(const q of [a,b]){
   const key=Math.round(q.x*4000)+','+Math.round(q.y*4000);
   if(posts.has(key))continue;
   posts.add(key);
   const rect=[q.x*w-33*unit,q.y*h-94*unit,54*unit,103*unit],cell=[sx+11,sy+5,54,103];
   globalThis.ForestSeasonalLight?.grounded(c,Forest.Environment.solar(this.state()),art,rect,false,'fencePost',.23,cell);
   c.drawImage(art,...cell,...rect);
   const depth=inWorld&&this.objectSnowAt(q);
   if(depth)ForestEffects.surfaceSnow(c,art,depth,rect,cell,'rim');
  }
 }
 drawModuleGuides(c,w,h,batch){
  const active=batch.ends[batch.side];
  if(active&&batch.dragTarget){
   const unit=1/this.camera.scale;
   c.save();c.strokeStyle='#4f674bbb';c.lineWidth=1.3*unit;c.setLineDash([3*unit,4*unit]);
   c.beginPath();c.moveTo(active.x*w,active.y*h);c.lineTo(batch.dragTarget.x*w,batch.dragTarget.y*h);c.stroke();c.restore();
  }
  for(const end of batch.ends){
   if(!end)continue;
   const unit=1/this.camera.scale;
   c.save();c.translate(end.x*w,end.y*h);c.scale(unit,unit);
   c.fillStyle=end===active?'#526d48':'#faf5e6';c.strokeStyle=end===active?'#faf5e6':'#526d48';c.lineWidth=1.3;
   c.beginPath();c.arc(0,0,5.5,0,Math.PI*2);c.fill();c.stroke();
   c.beginPath();c.moveTo(-2.5,0);c.lineTo(2.5,0);c.moveTo(0,-2.5);c.lineTo(0,2.5);c.stroke();c.restore();
  }
  if(batch.blocked)this.drawEditMarker(c,batch.blocked,false);
 }
 drawPebbleBatch(c,w,h,batch){
  for(const p of batch.points)this.drawEditMarker(c,p);
  if(batch.blocked)this.drawEditMarker(c,batch.blocked,false);
  if(batch.points.length>=batch.available.length)return;
  const d=1/this.camera.scale;
  c.save();
  c.lineWidth=1.4*d;c.fillStyle='#f8f5df';c.strokeStyle='#47593b';
  for(const p of batch.guides){
   if(batch.points.some(q=>Math.hypot(p.x-q.x,(p.y-q.y)*1.6)<.1))continue;
   const x=p.x*w,y=p.y*h;
   c.beginPath();c.arc(x,y,10*d,0,2*Math.PI);c.fill();c.stroke();
   c.beginPath();c.moveTo(x-4*d,y);c.lineTo(x+4*d,y);c.moveTo(x,y-4*d);c.lineTo(x,y+4*d);c.stroke();
  }
  c.restore();
 }
 drawBambooEavesRain(c,w,h,s,site){
  if(s.weather.kind==='snow')return;
  const fraction=Math.min(1,Math.max(0,this.phase-(this.tickAt??this.phase)));
  const time=s.worldTick+fraction,rain=Forest.Environment.precipitation(s,'rain');
  const elapsed=s.weather.lastRainEnd>=0?time-s.weather.lastRainEnd:Infinity;
  const falling=rain>=.12;
  const draining=!falling&&s.weather.kind!=='rain'&&elapsed>=0&&elapsed<17&&s.weather.wind<40&&!s.environment.storm;
  const wet=falling?Math.min(1,.48+rain):.79*Math.max(0,1-elapsed/43);
  if(!wet)return;
  const tips=Forest.BambooGrove.eavesTips(site);
  const rhythm=falling?Math.max(2.15,3.6-rain*1.35):6.9;
  for(const [index,tip] of tips.entries()){
   const x=tip.x*w,y=tip.y*h,gy=tip.ground.y*h;
   if(Forest.World.inWater(s,tip.ground)||Forest.World.inStream(s,tip.ground))continue;
   ForestSurfaces.wash(c,x,gy,10+index*3,3.7,'73,89,72',.25*wet,index+28);
   if(s.settings.reducedMotion||!falling&&!draining)continue;
   const clock=(falling?time:elapsed)+index*(falling?1.14:2.32),cycle=Math.floor(clock/rhythm),age=clock-cycle*rhythm;
   const form=.37,fall=.48,impact=age-form-fall;
   if(age<form+fall){
    const travel=Math.max(0,(age-form)/fall);
    const at=y+(gy-y)*travel*travel,size=age<form?.43+.57*age/form:1;
    c.save();c.globalAlpha=.83*size;c.fillStyle='#658e93';
    c.beginPath();c.ellipse(x,at,1.05*size,travel>0?2.25:1.45*size,0,0,Math.PI*2);c.fill();
    c.fillStyle='#e9f1db';c.beginPath();c.ellipse(x-.29,at-.49,.39,.55,0,0,Math.PI*2);c.fill();c.restore();
   }else if(impact<.34){
    const u=impact/.34;
    c.save();c.globalAlpha=(1-u)*.54;c.lineWidth=.8;c.strokeStyle='#c6d6bc';
    c.beginPath();c.ellipse(x,gy,1.9+u*5,1+u*1.5,0,0,Math.PI*2);c.stroke();c.restore();
    const id=[site.id,s.createdAt,s.layoutRevision,falling?s.weather.rainEpoch:s.weather.lastRainEnd,index,cycle].join(':');
    const cam=this.camera,d=cam&&Math.hypot(tip.ground.x-cam.cx,(tip.ground.y-cam.cy)*1.6);
    if(impact<.11&&d<.39&&!cam.overview&&!this.inspector&&!this.paused){
     const marks=this.bambooEavesMarks??=[];
     if(marks[index]!==id){
      marks[index]=id;
      this.onMarker?.(id,'bambooEavesDrop',site.id,{position:tip.ground,level:(falling?.52:.40)*(1-.75*d/.39)});
     }
    }
   }
  }
 }
 drawBambooGrove(c,w,h,s,view,layers,stems,rootCovered){
  const B=Forest.BambooGrove,P=globalThis.ForestBambooPlacement;
  if(!P||!Forest.World.areaOpen(s,'lower')||view&&(view.y1<B.Y0-.2||view.y0>Forest.World.MOSS_EDGE.y1+.1))return;
  const A=this.assets;
  // 한살이: 늙어 마른 줄기, 쓰러져 삭아 가는 줄기, 죽순에서 자라는 어린 줄기.
  const C=B.culmState(s),breeze=this.bambooBreeze(s);
  const basin=this.preview?.[B.SPRING.id]??B.springSite(s);
  const Life=Forest.BambooLife,npc=Life.dudeogi(s);
  const fraction=this.inspector?.momentFrame?this.inspector.fraction:
   Math.min(1,Math.max(0,this.phase-(this.tickAt??this.phase)));
  const brushing=npc?.mode==='rub'?Life.dudeogiPose(s,npc,fraction,s.settings?.reducedMotion):null;
  const youngArt=A['bambooArt_bamboo-young.webp'];
  const sprout=P.shoots[0],sproutArt=sprout&&A['bambooArt_'+sprout.a];
  const dryArt=A['bambooArt_bamboo-single-dry.webp'];
  // 1.3.201: 범위(box)를 주면 '가만한' 식생이다. 멀리서 볼 때 배경 버퍼에 들어간다 (far-cache.js)
  const drawAt=(at,paintMeadow,box,live,bare)=>layers.push({at,paintMeadow:bare?paintMeadow:()=>{
   c.save();paintMeadow();c.restore();
  },...(box&&{still:!live,box})});
  const rootShadow=this.rootWash&&!this.editing&&this.cal()?.id!=='winter'?null:globalThis.ForestRegionalArt?.bamboo?.rootShadow;
  if(youngArt)for(const q of C.young){
   if(!overlapsView(view,q.x-.32,q.y-.38,q.x+.32,q.y+.05)||rootCovered?.(q))continue;
   const [shape,tall,spread,lean]=shootLooks[q.form??0];
   const single=A['bambooArt_bamboo-single.webp'];
   let growingArt=youngArt;
   if(q.size>=.82&&single)growingArt=shape===1?(A['bambooArt_bamboo-arc.webp']||single):
    shape===2?branchedCulm(single):single;
   const height=tall*q.size,stem={...q,f:q.form&1,restLean:lean*q.size,w:height*h/w*spread*growingArt.width/growingArt.height,h:height};
   rootShadow?.(c,w,h,stem,view);
   drawAt(q.y,()=>{
    c.globalAlpha=.86+.14*q.size;
    this.paintBambooStem(c,w,h,stem,growingArt,this.bambooSway(breeze,stem,1.12),true);
   },[q.x-.32,q.y-.38,q.x+.32,q.y+.05]);
  }
  // 바닥에 깔리는 그림자: 공터 쉼 자리의 그늘과 쉼터 돌의 접지. 지형 위, 줄기 아래에 둔다.
  for(const g of P.ground){
   const art=A['bambooArt_'+g.a];
   if(!art||view&&(g.y-g.h/2>view.y1+.1||g.y+g.h/2<view.y0-.1))continue;
   c.globalAlpha=1;
   c.drawImage(art,(g.x-g.w/2)*w,(g.y-g.h/2)*h,g.w*w,g.h*h);
  }
  const tracks=Life.tracks(s);
  for(const mark of tracks??[]){
   if(!overlapsView(view,mark.x-.018,mark.y-.016,mark.x+.018,mark.y+.016)||rootCovered?.(mark))continue;
   const age=s.worldTick+fraction-mark.at;
   if(age<0||age>=Life.TRACK.LIFE)continue;
   c.save();
   c.translate(mark.x*w,mark.y*h);
   c.scale(w,h/1.6);c.rotate(mark.angle);
   c.globalAlpha=.57*(1-age/Life.TRACK.LIFE)**1.4;
   c.fillStyle='#5b4c3b';
   c.beginPath();
   c.ellipse(.004,-.005,.0046,.0028,.22,0,Math.PI*2);
   c.moveTo(.001,.004);
   c.ellipse(-.004,.004,.005,.0028,-.19,0,Math.PI*2);
   c.fill();
   c.restore();
  }
  const stickArt=A['bambooArt_'+P.neighbors?.stick.a],clinging=new Map();
  for(const a of Life.sticks(s))if(a.stem!==undefined)clinging.set(a.stem,[...clinging.get(a.stem)??[],a]);
  for(const stem of stems??B.stems(s)){
   if(C.gone.has(stem.id))continue;
   const down=C.fallen.get(stem.id);
   if(down){
    if(!overlapsView(view,down.x-.54,down.y-.42,down.x+.54,down.y+.12)||rootCovered?.(down))continue;
    const row={...stem,x:down.x,y:down.y};
    drawAt(down.y,()=>{
     this.drawFallenCulm(c,w,h,s,down,dryArt&&{row,art:dryArt});
     if(down.since===0&&!this.paused&&!this.editing&&!this.inspector&&!this.camera.overview){
      const dx=down.x-this.camera.cx,d=Math.hypot(dx,(down.y-this.camera.cy)*1.6);
      const fraction=this.phase-(this.tickAt??this.phase);
      if(d<.74&&fraction>=.24&&this.bambooSnapMark!==down.id+':'+down.at){
       this.bambooSnapMark=down.id+':'+down.at;
       this.onMarker?.('bamboo-snap:'+this.bambooSnapMark,'bambooSnap',down.id,
        {level:.62*(1-.77*d/.74),pan:Math.max(-.7,Math.min(.7,dx*2))});
      }
     }
    });
    continue;
   }
   if(stem.replantShoot!==undefined&&sproutArt){
    if(!overlapsView(view,stem.x-.065,stem.y-.065,stem.x+.065,stem.y+.01)||rootCovered?.(stem))continue;
    const size=.64+.48*stem.replantShoot;
    const width=sprout.w*w*size,height=sprout.h*h*size;
    drawAt(stem.y,()=>{
     const rect=[stem.x*w-width*sprout.px,stem.y*h-height*sprout.py,width,height];
     c.drawImage(sproutArt,...rect);
     if(this.groundSnowLayer?.art)ForestEffects.surfaceSnow(c,sproutArt,this.objectSnowAt(stem),rect);
     if(!this.editing)this.rememberSprite(c,'patch','bamboo-regrowth:'+stem.id,sproutArt,rect);
    },[stem.x-.065,stem.y-.065,stem.x+.065,stem.y+.01]);
    continue;
   }
   const pose=this.bambooPose(stem,C),{bank,bundle,lean}=pose;
   const juvenile=youngArt&&stem.growthScale<.42&&!C.dry.has(stem.id);
   const o=juvenile?{...pose.o,a:'bamboo-young.webp',w:pose.o.h*1.6*youngArt.width/youngArt.height}:pose.o;
   const rock=o.a==='shelter-rock.webp',dry=C.dry.has(o.id);
   const rub=dry&&brushing&&o.id===npc.culm?brushing.heading*brushing.rub*.11:0;
   const reach=rock?0:(bundle?.10*o.h*h/w:0)+((breeze||rub)?.19*o.h*h/w:0)+Math.min(.67*o.w,.42*o.h*h/w);
   if(!overlapsView(view,o.x-o.w/2-reach,o.y-o.h,o.x+o.w/2+reach,o.y+.05)||!rock&&rootCovered?.(o))continue;
   const art=dry?(dryArt||A['bambooArt_'+o.a]):A['bambooArt_'+o.a];
   if(!art)continue;

   if(!rock)rootShadow?.(c,w,h,o,view);
   const sway=rock?0:this.bambooSway(breeze,o,dry ? .68 : 1)+rub+lean;
   // Sway pivots about the root. A crown can lean into view even when
   // the root is outside. Its side spray has its own independent extent.
   const shift=sway*o.h*h/w;
   const visibleStem=!view||this.farFrame||this.clusterFrame||overlapsView(view,
    o.x-o.w/2+Math.min(0,shift)-.01,o.y-o.h-.01,o.x+o.w/2+Math.max(0,shift)+.01,o.y+.01);
   const group=(bundle||stem.id>=1000)&&!dry&&!clinging.has(o.id)&&o.growthScale===undefined&&!this.groundSnowLayer?.settled&&
    this.clusterFrame?.clearOfFriends(o.x,o.y);
   const season=group&&this.cal()?.id;
   const brush=group&&bambooSeasonImage(art,season,season==='autumn'&&B.hash(o.id*7.12)<.28?'golden':season==='autumn'?'culm':'plants',B.VARIANTS?.[o.a],this);
   const box=[o.x-o.w/2-reach,o.y-o.h,o.x+o.w/2+reach,o.y+.05];
   const note=()=>this.scenery(rock?'lower-clearing-rock':'lower-bamboo',{x:o.x,y:o.y},0);
   // The row pass registers individual picks and sightings after painting.
   drawAt(o.y,(ink=c,root)=>{
    const before=ink.globalAlpha;
    ink.globalAlpha=(o.o??1)*(1-.39*Math.max(0,-bank));
    if(root){
     this.clusterFrame.plant(ink,root,o.x*w,o.y*h,o.f?-1:1,sway);
     const small=this.camera.z<.46||o.w*w*this.camera.scale*this.canvas.width/this.vw<=168;
     ink.drawImage(small?distantCulm(brush):brush,-o.w*w/2,-o.h*h,o.w*w,o.h*h);
    }else if(visibleStem)this.paintBambooStem(ink,w,h,o,art,sway,!rock);
    // These paintings include the secondary leaf sprays in the moving crown.
    if(!rock&&!dry&&!juvenile&&(!B.VARIANTS?.[o.a]||o.a==='bamboo-jade.webp'||o.a==='bamboo-crown.webp')&&(root||ink!==c||!this.farFrame||this.farFrame.to!==this.farFrame.nul))
     globalThis.ForestRegionalArt?.bamboo?.sprayAtNode?.(this,ink,o,w,h,breeze,sway,basin,root);
    if(!root)note();
    ink.globalAlpha=before;
   },rub?null:box,false,true);
   if(group){
    const layer=layers[layers.length-1];
    layer.cluster=true;
    layer.onReuse=()=>{
     const rect=[-o.w*w/2,-o.h*h,o.w*w,o.h*h];
     this.foliagePick(c,o.x*w,o.y*h,o.f,sway,rect,ctx=>ctx.drawImage(brush,...rect),'lower-bamboo');
     note();
    };
   }
   // 1.3.202: 이 대에 붙은 대벌레. 제 대 바로 앞, 더 앞에 선 줄기보다는 뒤에 그린다
   const riders=!dry&&!rock&&stickArt&&clinging.get(o.id);
   if(riders)drawAt(o.y+1e-4,()=>{
    for(const a of riders)this.paintStickInsect(c,w,h,s,o,sway,a,stickArt);
   },[o.x-o.w/2-reach-.06,o.y-o.h,o.x+o.w/2+reach+.06,o.y+.05],true);
  }
  // 죽순은 남은 양만큼 작아진다. 등줄쥐가 껍질을 갉으면 그만큼 줄어든 채로 보인다.
  const shoots=B.liveShoots(s).filter(q=>!rootCovered?.(q)),list=B.shootList();
  this.drawBambooLife(c,w,h,s,view,P,A,breeze,drawAt,shoots,fraction);
  for(const z of shoots){
   const i=list.findIndex(q=>z.id==='bamboo-shoot-'+q.seed),sp=P.shoots[i];
   if(i<0||!sp)continue;
   const art=bambooSeasonImage(A['bambooArt_'+sp.a],this.cal()?.id,'plants');
   if(!art||view&&(z.y<view.y0-.1||z.y>view.y1+.1))continue;
   const clipped=z.foraged?1-Math.min(.4,z.foraged.amount/1.2):1;
   const growth=.46+.54*gentle(B.shootGrowth(s,z));
   const k=(z.size??1)*(.62+.38*Math.min(1,z.U/B.SHOOT_U))*clipped*growth;
   const dw=sp.w*k*w,dh=sp.h*k*h;
   drawAt(z.y,()=>{
    const x=z.x*w,y=z.y*h;
    c.save();globalThis.ForestRegionalArt?.bamboo?.shoot(this,c,s,z,x,y,dw,dh,fraction);
    c.drawImage(art,x-dw*sp.px,y-dh*sp.py,dw,dh);
    if(this.groundSnowLayer?.art)ForestEffects.surfaceSnow(c,art,this.objectSnowAt(z),[x-dw*sp.px,y-dh*sp.py,dw,dh]);
    if(!this.editing)this.rememberSprite(c,'patch',z.id,art,[x-dw*sp.px,y-dh*sp.py,dw,dh]);
    c.restore();
    if(z.gnaw>0){
     const scars=Math.min(5,Math.ceil(z.gnaw/.09)),base=y-dh*.18;
     c.globalAlpha=Math.min(.85,.36+z.gnaw*2);
     c.lineCap='round';c.lineWidth=Math.max(.8,dw*.034);
     for(let n=0;n<scars;n++){
      const dx=(n-(scars-1)/2)*dw*.072,dy=(n%2)*dh*.055;
      c.strokeStyle=n%2?'#88603b':'#e3bf88';
      c.beginPath();c.moveTo(x+dx-dw*.04,base-dy);
      c.lineTo(x+dx+dw*.025,base-dy-dh*.065);c.stroke();
     }
     c.globalAlpha=1;
    }
    this.scenery('lower-shoot',{x:z.x,y:z.y},0);
   });
  }
 }
 // The stream's end can be as far south as the meadow even when the
 // camera only sees the middle of its course, high above the screen.
 // Keep a padded envelope around each short span, including dry banks,
 // high water, snow, fixtures and the two feathered ends. Never hide an
 // edited channel or a submerged actor on the strength of the old path.
 streamInView(s,view,submerged){
  if(!view||this.editing||this.shopPreview||this.restorePreview||this.streamPreview?.active||
     this.streamPreview?.mode||this.streamPreview?.comparing||submerged?.length)return true;
  const line=Forest.World.streamGeometry(s)?.main;
  if(!line||line.length<2)return true;
  const first=line[0],last=line[line.length-1];
  if(view.x0<first.x+.48||view.x1>last.x-.48)return true;
  for(let i=1;i<line.length;i++){
   const a=line[i-1],b=line[i];
   const r=Math.max(a.r,b.r)*3.6+.44;
   if(view.x0<=Math.max(a.x,b.x)+r&&view.x1>=Math.min(a.x,b.x)-r&&
      view.y0<=Math.max(a.y,b.y)+r*.625&&view.y1>=Math.min(a.y,b.y)-r*.625)return true;
  }
  return false;
 }
 // At a stable camera position, sample the soil and clock-only washes
 // together. Leave moving shadows, wind, objects, picking and friends live.
 // The regions share one base bitmap. Root litter sits above the moving shade.
 soilPair(c,source,opacity,paint,seasonKey=0,grove=false){
  const canvas=this.canvas;
  if(!canvas||c!==this.ctx||this.editing||this.inspector||this.paused||
     (grove?(!this.farLive||this.farFrame||this.shopPreview||this.restorePreview||this.facilityPreview):
      !this.regionalLite&&source!==this.assets?.garden)||canvas.width*canvas.height>1500000){paint(c);return;}
  const m=c.getTransform(),{width,height}=canvas;
  // Ground and root litter have independent invalidation. No world-sized
  // buffers: at most two viewports, regardless of camera scale.
  if(grove==='litter')this.groveArtAt=this.last;
  const slot=grove==='litter'?(this.groveLitter??={}):(this.soilLayer??={});
  if(grove==='roots'&&!m.b&&!m.c&&m.a>0&&m.d>0){
   // Reuse one padded view while panning. The guard band is capped by
   // the same pixel budget as the other soil caches. Never stretch on zoom.
   const pad=Math.min(96,Math.floor((Math.sqrt((width-height)**2+6000000)-width-height)/4));
   if(pad>=24){
    const valid=slot.roots===source&&slot.width===width&&slot.height===height&&
     slot.a===m.a&&slot.d===m.d&&slot.opacity===opacity&&slot.seasonKey===seasonKey;
    if(!valid){
     Object.assign(slot,{roots:source,source,opacity,seasonKey,width,height,a:m.a,d:m.d,e:m.e,f:m.f,stable:0});
     paint(c);return;
    }
    const dx=m.e-slot.e,dy=m.f-slot.f;
    if(slot.stable===3&&Math.abs(dx)<pad-2&&Math.abs(dy)<pad-2){
     c.save();c.setTransform(1,0,0,1,0,0);
     // Keep a filtering margin when the camera falls between pixels.
     const x=Math.floor(pad-dx)-1,y=Math.floor(pad-dy)-1;
     c.drawImage(slot.image,x,y,width+3,height+3,x+dx-pad,y+dy-pad,width+3,height+3);c.restore();return;
    }
    slot.e=m.e;slot.f=m.f;
    if(Math.abs(dx)>pad*1.5||Math.abs(dy)>pad*1.5){slot.stable=0;paint(c);return;}
    const w=width+2*pad,h=height+2*pad;
    const im=slot.image??=ForestEffects.canvas(w,h);
    if(im.width!==w||im.height!==h){im.width=w;im.height=h;}
    const ink=im.getContext('2d');
    ink.setTransform(1,0,0,1,0,0);ink.clearRect(0,0,w,h);
    ink.setTransform(m.a,0,0,m.d,m.e+pad,m.f+pad);
    paint(ink,pad/m.a,pad/m.d);slot.stable=3;
    c.save();c.setTransform(1,0,0,1,0,0);c.drawImage(im,-pad,-pad);c.restore();return;
   }
  }
  if(slot.roots){slot.roots=null;slot.stable=0;}
  if(slot.width!==width||slot.height!==height||
     slot.a!==m.a||slot.d!==m.d||slot.e!==m.e||slot.f!==m.f||m.b||m.c){
   Object.assign(slot,{source,opacity,seasonKey,width,height,a:m.a,d:m.d,e:m.e,f:m.f,stable:0});
  }else if(slot.source!==source||slot.opacity!==opacity||slot.seasonKey!==seasonKey){
   // Only camera movement needs a settling period. A lighting tick over
   // the same view refreshes once, without two extra direct passes.
   slot.source=source;slot.opacity=opacity;slot.seasonKey=seasonKey;
   if(slot.stable>2)slot.stable=2;
  }
  if(slot.stable<2){slot.stable++;paint(c);return;}
  if(slot.stable===2){
   const im=slot.image??=ForestEffects.canvas(width,height);
   if(im.width!==width||im.height!==height){im.width=width;im.height=height;}
   const ink=im.getContext('2d');
   ink.setTransform(1,0,0,1,0,0);ink.clearRect(0,0,width,height);
   ink.setTransform(m);paint(ink);slot.stable=3;
  }
  c.save();c.setTransform(1,0,0,1,0,0);c.drawImage(slot.image,0,0);c.restore();
 }
 // One rule for wild ground cover. A placed base owns the ground beneath it.
 // The nearest free roots taper and lean away. Do not change a saved plant.
 groundBlocks(s,region=Forest.World.REGIONS.forest){
  const edit=this.streamPreview;
  const path=edit?.mode==='path'&&!edit.comparing&&(edit.guideLayout||edit.draft);
  const terrain=path?{...s,world:{...s.world,waterway:path},layoutRevision:s.layoutRevision+1}:s;
  const blocks=Forest.SouthFerns.obstructions(terrain,this.preview,this.facilityPreview,this.restorePreview,
   region,this.objectExpansionPreview);
  return Forest.WildPlants.groundBlocks(s,blocks,region,this.preview,this.restorePreview,this.moduleBatch,this.decorRestoreBatch);
 }
 groundFit(p,blocks){
  let lean=0,height=1,width=1;
  for(const b of blocks){
   const dx=p.x<b.x0?p.x-b.x0:p.x>b.x1?p.x-b.x1:0;
   const dy=p.y<b.y0?p.y-b.y0:p.y>b.y1?p.y-b.y1:0;
   if(!dx&&!dy)return null;
   if(Math.abs(dx)>=.14||Math.abs(dy)>=.0875)continue;
   const t=1-Math.hypot(dx,dy*1.6)/.14;
   if(t<=0)continue;
   const influence=t*t*(3-2*t);
   height=Math.min(height,1-influence*(dy>0?.57:dy<0?.25:.36));
   width=Math.min(width,1-influence*.23);
   const bend=Math.sign(dx)*Math.min(1,Math.abs(dx)/.032)*influence*.29;
   if(Math.abs(bend)>Math.abs(lean))lean=bend;
  }
  return {height,width,lean};
 }
 drawGroundSprigs(c,w,h,s,cal,view,layers){
  if(!this.assets?.bambooUnderstory||!globalThis.ForestSurfaces)return;
  const {sprigs,blocks}=this.mossPlants(s);
  const winter=seasonAmount(cal,'winter')||0,phase=this.phase||0;
  const wind=s.settings?.reducedMotion||this.editing?0:Math.min(1,(s.weather.wind||0)/48);
  for(const {x,y,width,small,cell,seed,side} of sprigs){
   if(!overlapsView(view,x-width*.6,y-width,x+width*.6,y+.03))continue;
   const sheet=bambooSeasonImage(this.assets.bambooUnderstory,cal?.id,'plants');
   const d=width*w,span=BAMBOO_UNDERSTORY_CELL,stretch=(small?.62:.82)*(1-.49*winter);
   const sway=.079*wind*Math.sin(phase*1.75+7*x-3*y+seed);
   plantAt(layers,y,()=>{
    c.save();c.translate(x*w,y*h);c.globalAlpha*=1-.72*winter;
    ForestSurfaces.wash(c,-side*d*.12,0,d*.80,d*.24,'87,106,62',small?.21:.31,seed*14);
    c.transform(side,0,-side*.19-sway,stretch,0,0);c.globalAlpha*=small?.61:.82;
    c.drawImage(sheet,cell%3*span,Math.floor(cell/3)*span,span,span,-d*.5,-d*BAMBOO_UNDERSTORY_ROOT,d,d);
    c.restore();
   });
  }
  return blocks;
 }
 drawLandscape(c,w,h,s,trees,cal,view,fish,reedLayers,creekWater,meadowLayers,paper){
  const W=Forest.World,reedCover=W.areaOpen(s,'lakeshore')&&(cal?.id==='spring'||seasonAmount(cal,'winter')>0||W.iceState(s).amount>0);
  this.groveCrop=this.farLive&&!this.farFrame&&!this.clusterFrame&&this.camera?.z>=1&&
   !this.inspector&&!this.editing&&!this.recording&&c===this.ctx&&globalThis.ForestRegionalArt?.bamboo?.crop;
  this.drawFloor(c,w,h,trees,cal,view,fish,reedCover,reedLayers);
  this.drawOuterLand(c,w,h,s,cal,view,false,meadowLayers);
  if(!globalThis.ForestPlantSoil)globalThis.ForestRegionalArt?.south?.terrain?.(this,c,w,h,s,cal,view);
  globalThis.ForestRegionalArt?.south?.ferns?.(this,c,w,h,s,cal,view,null,meadowLayers);
  this.farFrame?.split(1);
  const groveLayers=meadowLayers??[];
  let groundDecor=[];
  if(W.areaOpen(s,'lower')){
   const grove=globalThis.ForestRegionalArt?.bamboo;
   if(grove)grove.ground(this,c,w,h,s,cal,view,globalThis.ForestPlantSoil?null:ctx=>this.drawBambooTerrain(ctx,w,h,view));
   else this.drawBambooTerrain(c,w,h,view);
   const B=Forest.BambooGrove;
   const eaves=B.benchSites(s,this.preview,this.restorePreview).find(site=>site.id===B.EAVES);
   if(eaves&&overlapsView(view,eaves.x-.34,eaves.y-.10,eaves.x+.34,eaves.y+.25)){
    const side=B.trailX(eaves.y+.18)<eaves.x?-1:1;
    for(let i=0;i<4;i++){
    const t=i/3,x=eaves.x+side*(-.04+.24*t),y=eaves.y+.032+.147*t;
     ForestSurfaces.wash(c,x*w,y*h,.112*w,.062*h,'161,131,83',.14-.08*t,i*.57);
    }
   }
   groundDecor=this.drawRegionalDecor(c,w,h,s,view,groveLayers,'lower');
  }
  const field=globalThis.ForestRegionalArt?.meadow;
  if(field)field.ground(this,c,w,h,s,cal,view,globalThis.ForestPlantSoil?null:ctx=>{
   if(paper){
    ctx.save();ctx.setTransform(paper);this.drawPaper(ctx,this.vw,this.vh,cal);ctx.restore();
   }
   this.drawWindMeadowGround(ctx,w,h,s,cal,view);
  },paper&&this.assets.garden);
  else this.drawWindMeadowGround(c,w,h,s,cal,view);
  if(W.areaOpen(s,'meadow'))groundDecor.push(...this.drawRegionalDecor(c,w,h,s,view,groveLayers,'meadow'));
  field?.gaps?.(this,c,w,h,view);
  const showStream=W.areaOpen(s,'creek')&&this.streamInView(s,view,creekWater);
  // Crossing stones draw before the banks. Share this tick's cached field.
  if(showStream&&globalThis.ForestEffects?.groundSnow)this.groundSnowLayer=cal&&(seasonAmount(cal,'winter')||cal.id==='spring')?
   ForestEffects.groundSnow(c,s,snowLandscapeBounds(s),w,h,cal.id==='spring'):null;
  const creekWaterPath=showStream?
   this.streamPreview?.draw(c,w,h,s,view,creekWater):null;
  if(creekWaterPath)globalThis.ForestRegionalArt?.creek?.ground(this,c,w,h,s,cal,view);
  if(this.natureTaps&&creekWaterPath)this.paintCreekRings(c,w,h);
  this.seasonProps(c,w,h,view,trees,creekWaterPath);
  for(const paint of groundDecor)paint();
  this.drawOuterLand(c,w,h,s,cal,view,true,meadowLayers);
  this.southTreeBlocks=this.drawGroundSprigs(c,w,h,s,cal,view,meadowLayers);
  const pools=Forest.MeadowPuddles.active(s),puddleDraft=this.streamPreview?.meadowPuddleDraft;
  this.drawMeadowPuddles(c,w,h,s,view,pools);
  this.drawSouthScrollPreview(c,w,h,s,cal,view,meadowLayers,puddleDraft?
   pools.map(p=>p.id===puddleDraft.id?puddleDraft:p):pools);
  this.drawMeadowPlants(c,w,h,s,cal,view,meadowLayers);
  if(W.areaOpen(s,'lower')){
   const grove=Forest.BambooGrove;
   const rootsVisible=overlapsView(view,W.MAP_SIDES.x0,grove.Y0-.22,W.MAP_SIDES.x1,W.MOSS_EDGE.y1+.10);
   if(rootsVisible){
    const footprints=Forest.bambooFootprints(s,this.preview,this.facilityPreview,this.restorePreview);
    const rootCovered=(q,editable=false)=>footprints.some(box=>(!editable||!box.naturalOnly)&&W.inside(s,q,box));
    const stems=grove.stems(s);
    // Same scaled bases for the preview and the next committed frame.
    // Keep collision, sight lines and player-owned fern rules independent.
    const bases=this.mossPlants(s).blocks.filter(b=>b.y0<.14);
    const spring=grove.isSpring(this.restorePreview?.id)?this.restorePreview:grove.springSite(s);
    if(spring)bases.push(grove.springFootprint({...spring,...this.preview?.[spring.id]}));
    this.drawBambooUnderstory(c,w,h,s,view,groveLayers,stems,rootCovered,q=>this.groundFit(q,bases));
    this.drawBambooGrove(c,w,h,s,view,groveLayers,stems,rootCovered);
   }else if(W.BambooFerns.all(s).some(p=>p.planted&&overlapsView(view,p.x-.2,p.y-.25,p.x+.2,p.y+.04))){
    this.drawBambooUnderstory(c,w,h,s,view,groveLayers,null);
   }
   this.drawBambooSpring(c,w,h,s,view,groveLayers);
  }
  this.drawBambooBenches(c,w,h,s,view,groveLayers);
  if(!meadowLayers)for(const layer of groveLayers.sort((a,b)=>a.at-b.at))layer.paintMeadow();
  if(reedCover)this.drawReeds(c,s,w,h,view,cal,W.frozen(s),fish?.reedWave,reedLayers);
  if(W.areaOpen(s,'creek')&&(!view||view.y1>=W.REGIONS.south.y0))
   this.drawReeds(c,s,w,h,view,cal,W.streamIce(s)>.25,null,reedLayers,true);
  this.drawThawGround(c,w,h,s,trees,cal,view);
  return creekWaterPath;
 }
 drawReeds(c,s,w,h,view,cal,ice=false,wave,reedLayers,creek=false){
  const R=Forest.World.Reeds,art=this.assets.meadowPlants;
  if(!art)return;
  const restore=this.restorePreview;
  const placed=this.editing||this.shopPreview?R.drafts(s,this.preview):R.all(s);
  const plants=(R.is(restore?.id)?[...placed,restore]:placed).filter(p=>R.creekArea(p)===creek);
  if(!plants.length)return;
  const seasonal=this.assets.reedSeasons,seasonOffsets={spring:0,autumn:2,winter:4};
  const layer=(season,alpha)=>{
   const offset=seasonal?seasonOffsets[season]:undefined;
   return offset===undefined?{image:art,offset:2,alpha}:{image:seasonal,offset,alpha};
  };
  const layers=seasonal&&cal?.blend<1?[layer(cal.prev,1-cal.blend),layer(cal.id,cal.blend)]:[layer(cal?.id??'summer',1)];
  const cell=art.width/4,winter=seasonAmount(cal,'winter'),thaw=globalThis.ForestSeasonArt?.thawLandscape(cal)??0;
  const cover=cal?.id==='spring'||cal?.id==='winter'?1:winter;
  const frogs=new Map(),takingOff=new Map(),phase=this.phase||0,time=this.lakeLifeTime(s,phase);
  if(!ice&&!creek){
   const life=s.world?.lake?.life||[],visible=Forest.World.dragonfliesVisible(s);
   for(const o of life){
    const contact=wave&&wave.host===o.reedVisit?.id?wave.arrival:undefined;
    const pose=this.reedFrog(s,o,time,contact);
    if(pose)frogs.set(pose.id,pose);
    if(!visible||o.kind!=='dragonfly'||time<o.born||time-o.born>=R.takeoff)continue;
    const host=R.host(s,o);
    if(host)takingOff.set(host.id,o);
   }
  }
  const sprite=takingOff.size?this.lakeSprite(c,w,h,view):null;
  for(const p of [...plants].sort((a,b)=>a.y-b.y)){
   if(!overlapsView(view,p.x-.12,p.y-.16,p.x+.12,p.y+.03))continue;
   const paintReed=()=>{
    const x=p.x*w,y=p.y*h,stage=R.stage(p),size=[13,28,47][stage],native=R.art(p.id);
    const snow=native&&cover?ForestEffects.groundSnowAt(this.groundSnowLayer,p)*cover:0;
    c.save();c.translate(x,y);
    if(!ice&&!native)ForestSurfaces.wash(c,0,1,13,3.4,'65,94,73',.17,1);
    const frog=frogs.get(p.id);
    if(frog?.alpha){
     if(frog.alpha>.4)this.observeJournal('frog',frog);
     this.drawFrogUnderReed(c,frog,frog.x*w-x,frog.y*h-y);
    }
    if(p.flip)c.scale(-1,1);
    if(!s.settings.reducedMotion){
     const sway=.045*Math.sin((this.phase||0)*1.55+x*.051)*Math.min(1,s.weather.wind/26);
     const ripple=wave?.host===p.id&&!this.preview?.[p.id]?wave.brush:0;
     c.transform(1,0,sway+.13*(frog?.brush??0)+ripple,1,0,0);
    }
    if(ice&&!native)c.globalAlpha*=.72;
    if(stage===2){
     const height=native?native.width*(1-.44*thaw)*(1-.42*snow):size;
     const bounds=native?[-native.width/2,-height*104/128,native.width,height]:[-24,-size,48,size+2];
     const shell=R.shell(s,p),stem=reedStem(native);
     if(!ice&&!creek)globalThis.ForestRegionalArt?.lake?.reed(this,c,s,cal,height,p);
     if(native)c.globalAlpha*=(1-gentle((snow-native.snowHeight)/.76))*(1-.23*winter);
     const paint=ctx=>{
      const alpha=ctx.globalAlpha;
      for(const {image,offset,alpha:weight} of layers){
       if(!weight)continue;
       const sx=(offset+(native?native.cell-2:1))*cell;
       ctx.globalAlpha=alpha*weight;
       if(native)ctx.drawImage(image,sx,0,cell,art.height,...bounds);
       else for(const [dx,dy,f] of [[-10,1,.70],[10,1,.80],[0,0,1]]){
        const tuft=size*f,crop=image===seasonal?66:58,width=tuft*.59*crop/58;
        ctx.drawImage(image,sx+63-crop/2,14,crop,97,dx-width/2,dy-tuft,width,tuft);
       }
      }
      ctx.globalAlpha=alpha;
      if(shell)this.drawReedShell(ctx,stem,shell);
     };
     paint(c);this.rememberPick(c,'patch',p.id,bounds,paint);
    }else{
     const blades=stage===0?[[-4,.60],[0,.9],[5,.68]]:[[-11,.7],[-6,.9],[0,1],[7,.79],[12,.62]];
     const paint=ctx=>{
      for(const [i,[dx,height]] of blades.entries()){
       ctx.fillStyle=ice?'#9fa181':['#a3a777','#6f8763','#8e9563'][i%3];
       ctx.beginPath();ctx.moveTo(dx*.24,1);ctx.quadraticCurveTo(dx*.26,-size*height*.64,dx,-size*height);
       ctx.quadraticCurveTo(dx*.83,-size*height*.68,dx*.24+1.8,1);ctx.fill();
      }
     };
     paint(c);this.rememberPick(c,'patch',p.id,[-14,-size,28,size+2],paint);
    }
    c.restore();
    if(snow>.13)this.drawSnowDrift(c,x,y,native.width,snow-.13);
    const fly=takingOff.get(p.id);
    if(fly&&!this.preview?.[p.id])this.drawTakingOffDragonfly(s,fly,native,x,y,time,sprite);
   };
   if(reedLayers)reedLayers.push({at:p.y,paintReed});
   else paintReed();
  }
 }
 drawTakingOffDragonfly(s,fly,native,x,y,time,sprite){
  const age=time-fly.born,still=s.settings.reducedMotion,phase=still?0:this.phase||0;
  const q=this.lakeLifePoint(this.lakeLifePositions(s,s.world.lake.life),fly,this.phase||0,still);
  const climb=still?1:gentle(age/1.65),lift=5+(reedStem(native)-5)*climb;
  if(!still&&age<1.65)sprite('nymph',x+1.5*climb,y-lift,Math.floor(phase*3+q.hash),1,13);
  else{
   const spread=still?1:gentle((age-1.65)/1.95),launch=still?0:gentle((age-4.75)/1.25);
   const frame=age>4.75?Math.floor(phase*14+q.hash):0;
   sprite('dragonfly',x+2+launch*12,y-lift-launch*8,frame,1,20+5*launch,.75+.25*spread,0,.36+.64*spread);
  }
 }
 drawFrogUnderReed(c,pose,x,y){
  const art=this.assets.life_frog,frames=Math.max(1,Math.round(art.width/art.height)),cell=art.width/frames,size=29;
  c.save();c.globalAlpha*=pose.alpha;c.translate(x,y);c.scale(pose.face,1);
  c.drawImage(art,(pose.step%frames)*cell,0,cell,art.height,-size/2,-size/2,size,size);c.restore();
 }
 drawReedShell(c,stem,alpha){
  const art=this.assets.reedShell;
  if(!art)return;
  const scale=Math.min(6.6/art.width,10.6/art.height),width=art.width*scale,height=art.height*scale;
  c.save();
  c.globalAlpha*=alpha;
  c.translate(2,-stem+2);
  c.rotate(.28);
  c.drawImage(art,-width/2,1-height/2,width,height);
  c.restore();
 }
 drawLakeDuckweed(c,w,h,s,cal,view,frogs){
  const art=this.assets.duckweed,W=Forest.World;
  if(!art||!cal||cal.id==='winter'||!W.liquidLake(s))return;
  const season=cal.id==='spring'?.62*gentle((cal.into-550)/900):
   cal.id==='autumn'?.91-.69*gentle(cal.into/Forest.Environment.SEASON_LEN):.82+.18*gentle(cal.into/240);
  if(season<=0)return;
  const time=s.settings.reducedMotion?0:this.phase||0,cell=art.width/6;
  const wind=s.settings.reducedMotion?0:Math.min(1,s.weather.wind/50);
  const wakes=[];
  if(!s.settings.reducedMotion&&frogs)for(const q of frogs.values()){
   if(q.kind!=='frogswim'||!W.inWater(s,{x:q.x/w,y:q.y/h}))continue;
   const length=Math.hypot(q.dx,q.dy);
   if(length>.01)wakes.push({x:q.x,y:q.y,dx:q.dx/length,dy:q.dy/length});
  }
  c.save();c.globalAlpha*=season*.84;
  for(const {x,y,tile,size,phase} of Forest.WildPlants.duckweed(s)){
   if(!overlapsView(view,x-.075,y-.046,x+.075,y+.046))continue;
   const a=time*.32+tile+(phase??x)*3,dx=.007*Math.sin(a)+.003*wind*Math.cos(a*1.27),dy=.004*Math.sin(a*1.13);
   const baseX=x+dx,baseY=y+dy;
   const depth=W.waterD(baseX,baseY);
   if(depth>=.98)continue;
   this.scenery?.('lakeshore-duckweed',{x:baseX,y:baseY},6);
   let pushX=0,pushY=0,strongest=0;
   for(const q of wakes){
    const vx=baseX*w-q.x,vy=baseY*h-q.y;
    const along=vx*q.dx+vy*q.dy,side=vy*q.dx-vx*q.dy;
    if(along>22||along<-48||Math.abs(side)>21)continue;
    const reach=along<0?48:22;
    const strength=gentle(1-Math.hypot(along/reach,side/21));
    if(strength<=strongest)continue;
    strongest=strength;
    const lane=(y*h-q.y)*q.dx-(x*w-q.x)*q.dy,preference=tile&1?1:-1;
    const sign=preference+(Math.sign(lane)-preference)*gentle(Math.abs(lane)/9);
    pushX=-q.dy*sign*strength*19/w;
    pushY=q.dx*sign*strength*19/h;
   }
   // Keep clumps in open water when a wake reaches the shoreline.
   const coast=gentle((.98-depth)/.12);
   let px=baseX+pushX*coast,py=baseY+pushY*coast;
   if(strongest&&W.waterD(px,py)>=.98){px=baseX;py=baseY;}
   c.drawImage(art,tile*cell,0,cell,art.height,px*w-size/2,py*h-size*.31,size,size*.62);
  }
  c.restore();
 }
 drawFloor(c,w,h,trees=[],cal=null,view,fish,reedCover=false,reedLayers){const A=this.assets,f=Forest.World?.REGIONS.forest,s=this.state();
  if(A.gardenWide&&f){
   const lakeOpen=Forest.World.areaOpen(s,'lakeshore');
   if(globalThis.ForestPlantSoil)ForestPlantSoil.paint(this,c,w,h,s,cal,view);
   else if(overlapsView(view,f.x0,f.y0,f.x1,f.y1)){
    const image=this.featherTerrain(A.gardenWide,false,lakeOpen),width=(f.x1-f.x0)*w,height=(f.y1-f.y0)*h;
    c.drawImage(ForestEffects.staticTexture(c,image,width,height),f.x0*w,f.y0*h,width,height);
   }
   // 0.9.0 동쪽 호수 물가 (0.9.5: the whole lake, art x 1.05..3.3) (fading in over the forest's east edge); only the open part shows (world clip)
   if(lakeOpen&&overlapsView(view,LAKE_FLOOR.x0-.24,LAKE_FLOOR.y0-.15,LAKE_FLOOR.x1+.24,LAKE_FLOOR.y1+.15)){
    const ice=Forest.World.frozen(s),floor=this.lakeFloorFor(cal),regular=floor===A.lakeFloor;
    const lakePaper=regular&&!ice&&globalThis.ForestRegionalArt?.lake?.paper(this,s,floor);
    const lit=regular&&!ice&&!lakePaper&&this.drawLakeLight(c,w,h,s,true);
    if(floor&&!lit){
     const image=lakePaper||this.featherTerrain(floor,true,true);
     c.drawImage(ForestEffects.staticTexture(c,image,2.25*w,1.5*h),1.05*w,-.25*h,2.25*w,1.5*h);
    }
    // The cached daytime paper stores the bank and water, never the solar reflection.
    if(!ice&&(!regular||lakePaper&&Forest.Environment.solar(s).direct>.008))this.drawLakeLight(c,w,h,s,false,floor);
    if(!ice)globalThis.ForestRegionalArt?.lake?.ground(this,c,w,h,s,cal,view,!!lakePaper);
    if(!ice&&overlapsView(view,1.5,.1,3,.88)){
     const fraction=Math.min(1,Math.max(0,this.phase-(this.tickAt??this.phase)));
     ForestEffects.lakeSky(c,Forest.World.lakeSky(s),w,h,fraction,s.settings.reducedMotion);
    }
    const inView=q=>overlapsView(view,q.x-.12,q.y-.10,q.x+.12,q.y+.07);
    if(fish)ForestLakeFish.paint(c,w,h,fish,A,inView,false,ForestEffects.canvas);
    const frogs=ice?null:this.lakeFrogs(s,w,h,view);
    if(!ice)this.drawLakeDuckweed(c,w,h,s,cal,view,frogs);
    const refuge=fish?.moonPass?.refuge;
    if(!ice&&refuge)this.drawShelteringMedaka(c,s,w,h,view,refuge);
    // 물속 생물과 헤엄치는 개구리는 연잎 아래, 수면 위와 연잎·뭍에 오른 생물은 연잎 위에 그린다.
    if(!ice)this.drawLakeLife(c,w,h,view,fish?.carpBite,frogs,refuge,'under');
    this.drawLilies(c,w,h);if(!ice){if(!reedCover)this.drawReeds(c,s,w,h,view,cal,false,fish?.reedWave,reedLayers);this.drawLakeLife(c,w,h,view,fish?.carpBite,frogs,refuge,'over');this.drawLakeLeaves(c,w,h,this.lakeLeaves);}
    if(fish)ForestLakeFish.paint(c,w,h,fish,A,inView,true,ForestEffects.canvas);
   }
   const clock=Forest.SouthFerns.season(s);
   for(const p of this.mossPlants(s).ferns){
    const {x,y,fern,flip,fit}=p;
    const name='fern'+fern,im=A[name];if(!im)continue;
    const {life,dw,dh}=this.mossShape(s,p,im,clock);
    // Include the lean of the top leaf when skipping off-camera crowns.
    const reach=(dw*fit.width*.5+dh*Math.abs(fit.lean))/w;
    if(!overlapsView(view,x-reach,y-dh*fit.height/h,x+reach,y))continue;
    const paintMeadow=()=>{
     const load=this.groundSnowLayer?.art?this.objectSnowAt(p):0;
     c.save();c.translate(x*w,y*h);c.transform(flip?-fit.width:fit.width,0,-fit.lean,fit.height*(1-.34*load),0,0);
     if(load)c.globalAlpha*=1-.63*load;
     const curl=life.stage===0&&A.bambooUnderstory&&globalThis.ForestRegionalArt?.south?.fernInk?.(A,cal?.id||"summer").curl;
     if(curl)c.drawImage(curl,-dw/2,-dh*.91,dw,dh);
     else this.seasonal(name,(source,season)=>{
      const ink=A.bambooUnderstory&&globalThis.ForestRegionalArt?.south?.fernInk?.(A,season);
      const frond=life.stage<4&&ink?.frond?.(p.key,life.growth,p.key%2===0);
      const f=frond||(ink?mossFan(ink,p.key):rootedFern(source,fern,season));
      const top=frond?-.87*dh:-dh;
      c.drawImage(f,-dw/2,top,dw,dh);
      if(life.dry){
       c.save();c.globalAlpha*=life.dry;
       c.drawImage(dryFernCell(f,0,Math.max(f.width,f.height)),0,0,f.width,f.height,-dw/2,top,dw,dh);
       c.restore();
      }
     });c.restore();
    };
    plantAt(reedLayers,y,paintMeadow);
    this.scenery?.('forest-ferns',{x,y},dh*fit.height*.5);
   }}
  else{this.prepareShelter();c.drawImage(this.shelterPaper,0,0,w,h);}}
 // the fern frame: fixed to the screen edges at today's size (where the garden's edge ferns sat in the default view),
 // drawn over the floor and under every object and friend. It does not move or scale with the camera.
 drawFrame(c,base){const im=this.assets.frame;if(!im||this.state().settings?.showFrame===false)return;
  if(this.forestView)return;
  const cam=this.camera,fw=360*cam.fit,fh=576*cam.fit,x=(this.vw-fw)/2,y=(cam.visibleHeight-fh)/2;
  c.save();c.setTransform(base);
  const canvas=this.canvas,cal=this.cal();
  if(!this.inspector&&!this.paused&&c===this.ctx&&canvas&&cal&&
     !base.b&&!base.c&&!base.e&&!base.f&&canvas.width*canvas.height<=1200000){
   // A steady season uses one immutable screen-sized fern border. Keep
   // the original world clip (including icy banks) at the point of use.
   const {width,height}=canvas;
   const current=this.seasonPicture('frame',cal.id,cal);
   this.seasonal('frame',image=>{
    // During a blend keep the previous season underneath. Only sample
    // the incoming border into the cache, preserving the animated alpha.
    if(image!==current){c.drawImage(image,x,y,fw,fh);return;}
    const memo=this.borderLayer??={};
    if(memo.source!==image||memo.width!==width||memo.height!==height||memo.y!==y||
       memo.x!==x||memo.fw!==fw||memo.scale!==base.a||memo.scaleY!==base.d){
     const tile=memo.tile??=ForestEffects.canvas(width,height);
     if(tile.width!==width||tile.height!==height){tile.width=width;tile.height=height;}
     const g=tile.getContext('2d');
     g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,width,height);
     g.setTransform(base);g.drawImage(image,x,y,fw,fh);
     Object.assign(memo,{source:image,width,height,x,y,fw,scale:base.a,scaleY:base.d});
    }
    c.setTransform(1,0,0,1,0,0);c.drawImage(memo.tile,0,0);
   });
  }else this.seasonal('frame',image=>c.drawImage(image,x,y,fw,fh));
  c.restore();
 }
 // SRS v2.36 고유 스킬 (render only): 베이치's puddles (wash ellipse, smaller as the water goes) and the faint mist round
 // a 엘리시 keeping the leaves near it moist
 drawSkillGround(c,w,h,t){const s=this.state(),K=typeof ForestSkills!=='undefined'?ForestSkills:null;if(!K)return;
  this.drawBundleMeals(c,w,h,t,s);
  for(const d of K.puddles(s)){const k=Math.sqrt(Math.max(0,d.W)/K.SK.dig.amount),rx=.05*w*(.45+.55*k),ry=rx*.42,x=d.x*w,y=d.y*h;c.save();
   const g=c.createRadialGradient(x,y,0,x,y,rx);g.addColorStop(0,'rgba(150,186,190,.62)');g.addColorStop(.7,'rgba(160,192,192,.42)');g.addColorStop(1,'rgba(170,196,190,0)');c.fillStyle=g;c.beginPath();c.ellipse(x,y,rx,ry,0,0,7);c.fill();
   c.strokeStyle='rgba(236,244,240,.55)';c.lineWidth=.6;c.beginPath();c.ellipse(x-rx*.15,y-ry*.2,rx*.45,ry*.3,0,Math.PI*1.1,Math.PI*1.8);c.stroke();
   if(!s.settings.reducedMotion){const u=(t*.4)%1;c.globalAlpha=.4*(1-u);c.beginPath();c.ellipse(x,y,rx*(.3+.5*u),ry*(.3+.5*u),0,0,7);c.stroke();}c.restore();}
  /* 1.2.7 물안개 숨결 (user: "수묵화 느낌" → "주변에 미스트 치는 것 처럼" → "예뻤으면 좋겠는데 과하지 않고" → "너무 렉걸리지 않는 로직으로"):
     every 5 s a soft watercolour mist blooms from the fronds, drifts out to both sides over 4 s and fades; as it fades a
     dew glint shows on each friend it keeps moist. The mist is one cloud picture baked once (no blur filter per frame):
     five drawImage calls per 엘리시. Reduced motion: a faint still mist. */
  }
 drawBundleMeals(c,w,h,t,s){
  const Bundle=Forest.Bundle,{willinckiiBundle:closed,willinckiiMeal:open}=this.assets;
  if(!closed||!open)return;
  const draw=(point,size,opening,alpha=1,wrapping=false)=>{
   const x=point.x*w,y=point.y*h,width=22*size,height=14*size;
   c.save();c.globalAlpha*=alpha;
   ForestSurfaces.wash(c,x,y+1,7*size,1.8*size,'74,59,35',.23,1);
   if(wrapping&&opening>0&&opening<1&&globalThis.ForestFriendScenesThree){
    globalThis.ForestFriendScenesThree.wrap(c,closed,open,x,y,width,height,1-opening);
    c.restore();return;
   }
   for(const [art,opacity] of [[closed,1-opening],[open,opening]]){
    if(opacity<=0)continue;
    c.save();c.globalAlpha*=opacity;
    c.drawImage(art,x-width*.5,y-height+1,width,height);c.restore();
   }
   c.restore();
  };
  const still=s.settings.reducedMotion;
  for(const f of s.shelters.facilities){
   const meal=f.compostMeal;
   if(!meal?.amount)continue;
   const opening=meal.lastEater?still||!Number.isFinite(meal.started)?1:gentle(this.bundleAge(s,{at:meal.started},t)/.36):0;
   draw(Bundle.point(f),1,opening,.65+.35*Math.min(1,meal.amount/.25));
  }
  for(const p of s.individuals){
   const b=p.motion?.bundle;
   if(!p.active||p.motion?.tick!==s.worldTick||!b)continue;
   const age=this.bundleAge(s,b,t);
   if(b.phase==='wrap'){
    const point={x:p.x+(b.x-p.x)*.48,y:p.y+.006};
    const opening=still?(age<.6?1:0):1-gentle((age-.48)/.54);
    const alpha=still?(age<1.1?1:0):gentle(age/.18)*(1-gentle((age-1.02)/.44));
    if(alpha>0)draw(point,.90,opening,alpha,!still);
   }else if(b.phase==='drop'){
    const alpha=still?(age>=1.42?1:0):gentle((age-1.10)/.45);
    if(alpha>0)draw(b,1,0,alpha);
   }
  }
 }
 bundleAge(s,b,phase=this.phase){
  const fraction=this.inspector?.momentFrame?this.inspector.fraction:Math.min(1,Math.max(0,phase-(this.tickAt??phase)));
  return Math.max(0,s.worldTick+fraction-b.at);
 }
 // drawn over the friends (after the leaf-shade canopy), under weather and lighting
 drawMist(c,w,h,t){const s=this.state(),K=typeof ForestSkills!=='undefined'?ForestSkills:null;if(!K)return;
  const ms=this.frameMisters??K.misters(s);if(!ms.length)return;const cl=this.mistCloud();if(!cl)return;const still=!!s.settings.reducedMotion;
  for(const e of ms){const x=e.x*w,y=e.y*h,size=this.petSize(e),reach=K.lv(e,'mist','range')*w,off=(e.id.length*1.37)%5,u=still?.45:((t+off)%5)/5*1.25;if(u>1)continue;
   const ease=1-Math.pow(1-Math.min(1,u/.8),2.4),al=(still?.55:Math.sin(u*Math.PI))*.9,top=y-size*.8;
   for(const [dx,dy,k] of MIST_PARTS){const r=(.45+.8*ease)*k*size*.55;c.globalAlpha=al*k;c.drawImage(cl,x+dx*reach*.62*ease-r*1.3,top+(dy-.25*ease+.4*u)*size*.6-r*.6,r*2.6,r*1.2);}
   c.globalAlpha=1;if(!still&&u>.75){const g=Math.sin((u-.75)/.25*Math.PI);if(g>0)for(const q of s.individuals)if(q.id!==e.id&&q.active&&!q.mounted&&Math.hypot(q.x-e.x,q.y-e.y)<reach/w)this.dewGlint(c,q.x*w,q.y*h-this.petSize(q)*.7,g);}}}
 mistCloud(){if(this.mistImg!==undefined)return this.mistImg;this.mistImg=null;if(typeof document==='undefined')return null;const cv=document.createElement('canvas');cv.width=160;cv.height=74;const q=cv.getContext('2d');if(!q)return null;
  const rnd=i=>{const v=Math.sin(i*127.1+311.7)*43758.5453;return v-Math.floor(v);};for(let k=0;k<7;k++){const cx=80+(rnd(k)-.5)*60,cy=37+(rnd(k+9)-.5)*16,rr=24+14*rnd(k+5);
   const g=q.createRadialGradient(cx,cy,0,cx,cy,rr);g.addColorStop(0,'rgba(255,255,255,.42)');g.addColorStop(.55,'rgba(226,236,238,.26)');g.addColorStop(.85,'rgba(170,192,200,.10)');g.addColorStop(1,'rgba(170,192,200,0)');q.fillStyle=g;q.beginPath();q.ellipse(cx,cy,rr*1.3,rr*.6,0,0,7);q.fill();}
  return this.mistImg=cv;}
 dewGlint(c,x,y,a){c.save();c.globalAlpha=a;c.fillStyle='rgba(255,255,255,.95)';c.beginPath();c.ellipse(x,y,1.3,1.6,0,0,7);c.fill();c.strokeStyle='rgba(255,255,255,.8)';c.lineWidth=.6;const L=3*a;c.beginPath();c.moveTo(x-L,y);c.lineTo(x+L,y);c.moveTo(x,y-L);c.lineTo(x,y+L);c.stroke();c.restore();}
 drawWarmStones(s,view,fraction,winter){
  if(!s.skills?.stones?.length||!this.assets.madiStone)return;
  const stones=ForestWarmStone.list(s);
  const gameTime=s.worldTick+(s.settings.reducedMotion?0:fraction),art=MadiRig.artFor(this.assets);
  if(!art?.stone)return;
  for(const stone of stones){
   if(stone.until<=gameTime||!overlapsView(view,stone.x-.13,stone.y-.075,stone.x+.13,stone.y+.065))continue;
   const x=stone.x*this.w,y=stone.y*this.h,alpha=Math.min(1,stone.until-gameTime);
   const visitors=winter?ForestWarmStone.visitors(s,stone):[];
   const company=visitors.length===2&&visitors.every(p=>p.motion?.kind==='bask'&&ForestWarmStone.at(s,p));
   MadiEffects.stoneGlow(this.ctx,x,y,alpha,company);
   MadiRig.drawGroundStone(this.ctx,art,{x,y,scale:stone.scale,alpha});
   if(gameTime-stone.born<2.6)globalThis.ForestFriendScenesThree?.steam(this,s,stone,x,y,gameTime-stone.born);
  }
 }
 puddleGuestLook(s,owner,pos,time){
  const puddles=s.skills?.puddles;
  if(!puddles?.some(p=>p.by===owner.id))return null;
  let closest=Forest.Space.GU*3.3,look=null;
  for(const guest of s.individuals){
   const drink=guest.stroll,m=guest.motion;
   if(guest.id===owner.id||!guest.active||m?.tick!==s.worldTick||m.kind!=='drink'||!(m.water>0)||!drink?.puddle||
      !Number.isFinite(drink.arrivedAt)||!puddles.some(p=>p.id===drink.puddle&&p.by===owner.id))continue;
   const distance=Forest.Space.distance(pos,guest);
   if(distance>=closest)continue;
   const amount=.72*softBeat(time-drink.arrivedAt,1,2.35,.4);
   if(amount<=0)continue;
   closest=distance;
   look={kind:'puddle-guest',side:Math.sign(guest.x-pos.x)||1,amount};
  }
  return look;
 }
 mendingFrame(s,fraction){
  let frame=null;
  for(const p of s.individuals){
   const t=p.skill;
   if(t?.k!=='mend'||t.phase!=='do')continue;
   const age=s.worldTick-t.at+fraction;
   if(age>=3)continue;
   frame??={actors:new Map(),targets:new Map()};
   const fx={age,scale:this.canvas.width/this.vw*this.camera.scale,direction:t.x<p.x?-1:1,reduced:s.settings.reducedMotion};
   frame.actors.set(p.id,fx);frame.targets.set(t.target,fx);
   if(!this.inspector&&s.mode==='game'&&s.worldTick>(this.silentTick??-1))
    for(const [i,contact] of [.10,1.27,1.80].entries())
     if(age>=contact)this.onMarker?.('mend:'+p.id+':'+t.at+':'+i,'groom',p.id);
  }
  return frame;
 }
 iceGlidePose(s,p,pos,fraction){
  const t=p.stroll,m=p.motion;
  if(s.settings.reducedMotion||!t?.ice||!t.gliding||m?.tick!==s.worldTick||!(m.distance>0)||!(m.path?.length>1)||
     !GROUND_STEPS.has(m.kind)||!Forest.World.onIce(s,pos))return null;
  const duration=m.duration||1;
  const elapsed=s.worldTick-(t.deadline-Forest.Objects.STROLL.deadline)+fraction;
  const launch=elapsed>=0&&elapsed<.56?Math.sin(Math.PI*elapsed/.56):0;
  const start=Math.max(0,duration-.30),end=Math.min(1,duration+.20);
  const brake=t.arrivedAt===s.worldTick&&fraction>start&&fraction<end?Math.sin(Math.PI*(fraction-start)/(end-start)):0;
  const side=Math.sign(m.path.at(-1).x-m.path[0].x)||this.facing?.[p.id]||1;
  const glide=1-gentle((fraction-duration)/.20);
  return {side,glide,push:launch,brake,crouch:.05*glide+.28*launch+.28*brake};
 }
 iceSlipAge(s,p,pos,phase,seed=friendPoseSeed(p.id)){
  if(!Forest.World.iceEntry(s)||!Forest.World.onIce(s,pos))return null;
  const age=(phase+seed*1.7)%8;
  return age>=0&&age<ICE_SLIP_LENGTH?age:null;
 }
 iceWatch(s,actors,places,view,fraction){
  if(!places){this.iceWitness=null;return null;}
  const inView=p=>overlapsView(view,p.x-.035,p.y-.065,p.x+.035,p.y);
  const free=p=>p?.active&&!p.mounted&&!p.stroll?.gliding&&!p.objectTask&&!p.skill&&!p.skillHold&&
   !p.shelterRequest&&!p.shelter?.facilityId&&!p.carriedLeaf&&!p.guideTo&&!p.drinkCycle&&!p.wetRecovery&&!p.leafRecovery&&
   p.action==='wander'&&!p.motion?.hangout&&!p.motion?.rainPair&&!p.motion?.firstLife&&
   !p.motion?.playerGreeting&&!p.motion?.quietLook&&!p.motion?.passageYield&&!p.motion?.passageWait&&
   !(this.landing?.id===p.id&&this.landing.until>this.phase)&&!this.mending?.targets.has(p.id)&&!this.mending?.actors.has(p.id);
  const pos=p=>places.get(p?.id)?.pos;
  const onIce=p=>{const point=pos(p);return point&&inView(point)&&Forest.World.onIce(s,point);};
  const walking=p=>p.motion?.tick===s.worldTick&&GROUND_STEPS.has(p.motion.kind)&&p.motion.distance>0;
  let cue=this.iceWitness;
  if(cue){
   const observer=actors.find(p=>p.id===cue.observer),actor=actors.find(p=>p.id===cue.actor);
   const age=this.phase-cue.at;
   if(age>=0&&age<1.05&&free(observer)&&free(actor)&&onIce(observer)&&onIce(actor)&&Forest.Space.distance(pos(actor),pos(observer))<.29)return cue;
   cue=null;this.iceWitness=null;
  }
  if(this.phase<(this.iceWitnessAfter??0))return null;
  const walkers=actors.filter(p=>free(p)&&walking(p)&&onIce(p)&&!Forest.World.reaction(s,p));
  const slips=new Map(walkers.map(p=>[p.id,this.iceSlipAge(s,p,pos(p),this.phase)]));
  let nearest=.25;
  for(const actor of walkers){
   const age=slips.get(actor.id);
   if(age===null||age>.55)continue;
   for(const observer of walkers){
    if(observer===actor||slips.get(observer.id)!==null||this.iceSlipAge(s,observer,pos(observer),this.phase+1.05)!==null)continue;
    const dx=pos(actor).x-pos(observer).x;
    if(Math.abs(dx)<.014)continue;
    const distance=Forest.Space.distance(pos(actor),pos(observer));
    if(distance<.088||distance>=nearest)continue;
    const end=observer.motion.duration||1;
    if(end-fraction<.26)continue;
    nearest=distance;
    cue={actor:actor.id,observer:observer.id,side:Math.sign(dx),at:this.phase,tick:s.worldTick,start:fraction,end,
     release:fraction+Math.min(.19,(end-fraction)*.40)};
   }
  }
  if(cue){this.iceWitness=cue;this.iceWitnessAfter=this.phase+9;}
  return cue;
 }
 iceWatchFraction(cue,tick,fraction){
  if(tick!==cue.tick||fraction<=cue.start||fraction>=cue.end)return fraction;
  if(fraction<=cue.release)return cue.start;
  return cue.start+(fraction-cue.release)*(cue.end-cue.start)/(cue.end-cue.release);
 }
 iceShavings(c,p,pos,skate){
  const force=Math.max(skate.push*.72,skate.brake);
  if(force<.06)return;
  const size=this.petSize(p),x=pos.x*this.w,y=pos.y*this.h;
  c.save();c.strokeStyle='#b7ced3';c.lineCap='round';c.lineWidth=.7;
  c.globalAlpha*=force*.7;c.beginPath();
  for(let i=0;i<3;i++){
   const tail=x-skate.side*size*(.02+i*.05);
   const yy=y-i*size*.038;
   c.moveTo(tail,yy);c.lineTo(tail-skate.side*size*(.06+force*.10),yy-i*.8);
  }
  c.stroke();c.restore();
 }
 motionPlacement(s,p,routeFraction){
  const motion=p.motion,path=motion?.path||[p];
  let pos={x:p.x,y:p.y},travelDx=0,travel=null;
  if(motion?.tick===s.worldTick&&motion.distance>0){
   const duration=motion.duration||1;
   let remaining=motion.distance*Math.min(1,routeFraction/duration);pos={...path[0]};
   for(let i=1;i<path.length;i++){
    const from=path[i-1],to=path[i],d=Forest.Space.distance(from,to);
    if(!d)continue;
    const n=Math.min(d,remaining);
    const dx=to.x-from.x;
    if(routeFraction<duration){
     travelDx=dx;
     const pace=motion.distance/(duration*d);
     travel={dx:dx*pace,dy:(to.y-from.y)*pace};
    }
    pos={x:from.x+dx*n/d,y:from.y+(to.y-from.y)*n/d};
    remaining-=n;if(remaining<=0)break;
   }
  }
  return {pos,travelDx,travel};
 }
 shelfSeatMotion(s,p,perch,time){
  if(s.settings.reducedMotion)return {sit:1,rear:perch.back,width:1,leafSway:0};
  const r=p.stroll;
  // The landing tick still has an interpolated walk to finish.
  const age=time-r.arrivedAt-1,left=r.arrivedAt+r.linger-time;
  const sit=gentle((age-.12)/.47)*gentle(left/.62);
  const turn=perch.back?gentle(age/.34)*gentle(left/.36):0;
  const leafAge=age-.24,leafSettle=leafAge>=0?.044*Math.sin(leafAge*16)*Math.exp(-leafAge*5):0;
  const leafRise=.025*Math.sin((1-gentle(left/.59))*Math.PI*2);
  return {sit,rear:perch.back&&turn>=.5,width:shelfTurnWidth(turn),leafSway:leafSettle+leafRise};
 }
 shelfSeatOffset(s,p,time){
  const a=p.stroll,partner=Forest.Objects.shelfVisitors(s,a.shelfId)
   .find(q=>q.id!==p.id&&q.id!==this.carry?.id&&Forest.Objects.shelfPose(s,q));
  if(!partner)return 0;
  const b=partner.stroll;
  // Legacy visits may have no numbered slot, so use the reserved coordinates for either orientation.
  const direction=Math.sign(a.x-b.x);
  if(!direction)return 0;
  const half=q=>(SHELF_HALF_WIDTH[q.species]??16)*Forest.Shelter.growth(q);
  const own=half(p),other=half(partner),width=own+other;
  const additional=Math.max(0,width+14-Math.abs(a.x-b.x)*this.w,(Math.max(own,other)-27)*.28);
  const start=Math.max(a.arrivedAt,b.arrivedAt)+1,end=Math.min(a.arrivedAt+a.linger,b.arrivedAt+b.linger);
  const ease=s.settings.reducedMotion?1:gentle((time-start)/.65)*gentle((end-time)/.74);
  return direction*ease*Math.min(6.5,additional*Math.max(.35,Math.min(.65,own/width)))/this.w;
 }
 shelfPresentation(s,p,time,seatMotion,offset,exit){
  if(s.settings.reducedMotion||this.inspector?.momentFrame)return {seatMotion,offset};
  const key=s.deviceId+':'+s.createdAt+':'+s.layoutRevision;
  if(this.shelfVisualKey!==key){this.shelfVisualKey=key;this.shelfVisuals=new Map();}
  const previous=this.shelfVisuals.get(p.id),elapsed=time-(previous?.time??time);
  const recent=previous&&elapsed>=0&&elapsed<1.2?previous:null;
  const seated=seatMotion?{...seatMotion,end:p.stroll.arrivedAt+p.stroll.linger}:recent?.seated;
  // Ease out from the last visible position if a visitor was called away early.
  if(offset===0&&recent)offset=recent.offset*Math.exp(-elapsed*12);
  if(seated||Math.abs(offset)*this.w>.02)this.shelfVisuals.set(p.id,{offset,time,seated});
  else this.shelfVisuals.delete(p.id);
  if(exit?.elapsed===0&&seated?.end>s.worldTick){
   const age=(time-s.worldTick)/(p.motion?.distance>0?.62:1);
   const turn=seated.rear?1-gentle((age-.12)/.37):0;
   seatMotion={sit:seated.sit*(1-gentle(age/.54)),rear:turn>=.5,
    width:shelfTurnWidth(turn),leafSway:.026*Math.sin(gentle(age/.55)*Math.PI*2)};
  }
  return {seatMotion,offset};
 }
 // The navigation slots straddle the shelter. The board itself is foreshortened
 // and off centre in the 484 x 311 painting. Keep saves and route endpoints intact.
 thatchSeat(s,p,pos,fraction){
  const r=p.stroll,D=Forest.BambooDecor,now=s.worldTick+fraction;
  const last=this.thatchSeats?.get(p.id);
  if(this.carry?.id===p.id||s.mode!=='game'||p.mounted){
   if(last)this.thatchSeats.delete(p.id);
   return;
  }
  if(r?.decorSeat&&r.layout===s.layoutRevision&&D.typeOf(r.decorSeat)===D.ROOF&&
     !p.objectTask&&D.distance(r,pos)<.13){
   const house=D.records(s,'meadow').find(q=>q.id===r.decorSeat&&!q.stored);
   if(!house){if(last)this.thatchSeats.delete(p.id);return;}
   const d=D.spec(house.id),scale=d.width/d.frame[2],right=Boolean(r.decorSlot)!==Boolean(house.flip);
   const x=house.x+(house.flip?-1:1)*((right?267:176)-d.frame[2]*.5)*scale;
   const y=house.y+((right?234:227)-d.anchor*d.frame[3])*scale/1.6;
   // Approach the board between the posts, including the side near the lamp.
   const arrived=r.arrivedAt!=null&&now>=r.arrivedAt;
   const approach=gentle(1-D.distance(r,pos)/.12);
   const startX=pos.x+(x-r.x)*approach*.83;
   if(!arrived)return {feet:{x:startX,y:pos.y},depth:pos.y,sit:0};
   const t=s.settings.reducedMotion?1:gentle((now-r.arrivedAt-.05)/.72);
   const sit=s.settings.reducedMotion?1:gentle((now-r.arrivedAt-.49)/.61);
   const feet={x:startX+(x-startX)*t,y:pos.y+(y-pos.y)*t-.006*4*t*(1-t)};
   const depth=house.y-.022+(right?.001:0);
   (this.thatchSeats??=new Map()).set(p.id,{feet,depth,now,sit});
   return {feet,depth,sit,face:r.decorSlot?-1:1};
  }
  if(!last)return;
  // Blend into the next walk, also when rain stops before the visit times out.
  const age=now-last.now;
  if(age<0||age>=.66||s.settings.reducedMotion||D.distance(pos,last.feet)>.27){
   this.thatchSeats.delete(p.id);return;
  }
  const t=gentle(age/.66);
  return {feet:{x:last.feet.x+(pos.x-last.feet.x)*t,y:last.feet.y+(pos.y-last.feet.y)*t-.003*4*t*(1-t)},
   depth:last.depth+(pos.y-last.depth)*t,sit:last.sit*(1-gentle(age/.35))};
 }
 friendPlacement(s,p,fraction,swim){
  if(swim&&this.carry?.id!==p.id){
   if(this.nookS)delete this.nookS[p.id];
   return {pos:swim,swimming:true};
  }
  const path=p.motion?.path||[p];
  const crevice=this.creviceStep(s,p,fraction,path);
  const routeFraction=crevice?.fraction??fraction;
  let {pos,travelDx,travel}=this.motionPlacement(s,p,routeFraction);
  const boat=s.world?.lake?.boat;
  if(boat?.rider===p.id)pos=this.boatPosition(boat);
  let nook=null,nookTuck=0,pose=crevice?.approaching?'slow':null;
  if(crevice?.tuck>0){
   nook=crevice.id;nookTuck=crevice.tuck;
   pos=this.crevicePath(nook,pos,crevice.inside,nookTuck);
   if(crevice.exiting||nookTuck<1){
    pose='slow';travelDx=crevice.dir;travel=null;
   }
  }
  const shelf=s.mode==='game'&&p.stroll?.shelf&&this.carry?.id!==p.id&&Forest.World.stoneShelf(s,p.stroll.shelfId);
  let perch=null,seatMotion=null;
  if(shelf){
   const remaining=Forest.Space.distance(pos,p.stroll);
   if(remaining<.004)perch=Forest.Objects.shelfPose(s,p);
   const lift=perch?.lift??shelf.rise*Math.max(0,1-remaining/.095);
   pos={x:pos.x,y:pos.y-lift/this.h};
   if(perch){
    const time=s.worldTick+fraction;
    seatMotion=this.shelfSeatMotion(s,p,perch,time);
    pose=seatMotion.sit>.05?'rest':'idle';
    pos.x+=this.shelfPresentation(s,p,time,seatMotion,this.shelfSeatOffset(s,p,time)).offset;
   }
  }else if(s.mode==='game'&&this.carry?.id!==p.id&&!s.settings.reducedMotion){
   const exit=Forest.Objects.shelfDeparture(s,p);
   if(exit){
    const step=Forest.Space.distance(pos,exit.origin);
    const descent=step>0?Math.max(step/.045,fraction/.53):exit.elapsed>=2?fraction:0;
    const leaving=this.shelfPresentation(s,p,s.worldTick+fraction,null,0,exit);
    seatMotion=leaving.seatMotion;
    if(seatMotion?.sit>.05)pose='rest';
    pos={x:pos.x+leaving.offset,y:pos.y-exit.lift*(1-gentle(descent))/this.h};
   }
  }
  let sphagnum=0,treeDepth=pos.y;
  if(p.stroll?.perch&&p.stroll.arrivedAt!=null&&this.carry?.id!==p.id){
   const tree=Forest.Trees.all(s).find(t=>t.id===p.stroll.perch&&!t.stored);
   if(tree){
    const seat=Forest.Trees.perchSeat(tree,p);
    treeDepth=Math.max(treeDepth,tree.y);
    const elapsed=s.worldTick+fraction-p.stroll.arrivedAt,left=p.stroll.linger-elapsed;
    const k=s.settings.reducedMotion?1:Math.max(0,Math.min(1,elapsed/2,left/2));
    pos={x:pos.x+(seat.x-pos.x)*k,y:pos.y+(seat.y-pos.y)*k};
    pose=k>=1?'rest':'slow';
    const cover=Math.max(0,Math.min(1,elapsed-2,left-2));
    sphagnum=s.settings.reducedMotion?1:cover*cover*(3-2*cover);
   }
  }
  const thatch=(p.stroll?.decorSeat||this.thatchSeats?.has(p.id))&&this.thatchSeat(s,p,pos,fraction);
  if(thatch){
   pos=thatch.feet;treeDepth=thatch.depth;
   if(thatch.face){
    (this.facing??={})[p.id]=thatch.face;
    pose=p.stroll.decorReason==='sleep'?'sleep':thatch.sit>.01?'rest':'idle';
   }
  }
  return {pos,path,travelDx,travel,nook,nookTuck,thatch,creviceExit:crevice?.exiting,routeFraction,pose,perch,seatMotion,treeDepth,sphagnum};
 }
 drawWorld(seconds){this.hoodPasses=[];const s=this.state(),c=this.ctx,w=this.w,h=this.h,phase=s.settings.reducedMotion?0:this.phase,far=this.farFrame;
  this.frameMisters=globalThis.ForestSkills?.misters(s);
  if(this.viewGreeting)this.updateGreeting(s);
  this.updateNatureTaps(s);this.beginCreatureTaps(s);
  if(this.tick!==s.worldTick){this.tick=s.worldTick;this.tickAt=this.phase;}
  this.prepareSporeReleases(s);
  const moment=this.inspector?.momentFrame;
  const fraction=moment?this.inspector.fraction:Math.min(1,Math.max(0,this.phase-(this.tickAt??this.phase)));
  const W=Forest.World,cal=this.cal(),wb=this.syncWorld(),visibleBounds=W.viewBounds(s),ownedBounds=W.bounds(s);
  if(this.firstMorning)globalThis.ForestFirstMorning?.frame(this,s,fraction);
  const lakeVisible=W.areaOpen(s,'lakeshore');
  const closedLake=W.lakeOpen(s)&&!lakeVisible;
  const clipVertical=visibleBounds.y0>ownedBounds.y0||visibleBounds.y1<ownedBounds.y1;
  const swimming=s.world?.lake?.swim?.ids.map(id=>Forest.Swim.pose(s,id,fraction));
  const swimFor=id=>swimming?.[s.world.lake.swim.ids.indexOf(id)];
  let followedFriend,followedPlacement;
  if(!this.inspector)this.followFrame?.(seconds,p=>{
   // Use the same interpolated position for this frame's camera and sprite.
   followedFriend=p;
   followedPlacement=this.friendPlacement(s,p,fraction,swimFor(p.id));
   return followedPlacement.pos;
  });
  if(this.mendedTick!==s.worldTick||this.mendedWorld!==s.deviceId){
   const previous=this.mendedWorld===s.deviceId?this.mended:new Map();
   this.mendedTick=s.worldTick;this.mendedWorld=s.deviceId;this.mended=new Map();
   const tick=Math.max(s.worldTick-1,(this.silentTick??-1)+1);
   for(let i=s.events.length-1;i>=0&&s.events[i].tick>=tick;i--){
    const e=s.events[i];
    if(e.type!=='skill'||e.activity!=='mend'||this.mended.has(e.companion))continue;
    const tear=this.mending?.targets.get(e.companion)?.tear,pet=s.individuals.find(p=>p.id===e.companion);
    const foot=pet&&this.camera.screen(this.display[e.companion]||pet).x/this.camera.scale;
    const side=previous?.get(e.companion)?.frondSide??(tear&&foot!=null?Math.sign((tear[0][0]+tear[1][0])/2-foot):0);
    this.mended.set(e.companion,{...e,frondSide:side});
   }
  }
  this.mending=this.mendingFrame(s,fraction);
  const base=c.getTransform();
  const a=this.camera.world(0,0),b=this.camera.world(this.vw,this.vh),view={x0:a.x,y0:a.y,x1:b.x,y1:b.y};
  const enter=(clipHeight=true)=>{
   c.save();c.translate(this.camera.tx,this.camera.ty);c.scale(this.camera.scale,this.camera.scale);
   const y0=clipHeight||clipVertical?wb.y0:view.y0,y1=clipHeight||clipVertical?wb.y1:view.y1;
   const band=(top,bottom,x1)=>{if(bottom>top)c.rect(wb.x0*w,top*h,(x1-wb.x0)*w,(bottom-top)*h);};
   c.beginPath();
   if(W.areaOpen(s,'lower')&&!lakeVisible){
    const north=W.NORTH_PATH.y1,south=W.areaOpen(s,'south')?W.REGIONS.south.y0:y1;
    band(y0,Math.min(y1,north),wb.x1);
    band(Math.max(y0,north),Math.min(y1,south),W.REGIONS.forest.x1);
    band(Math.max(y0,south),y1,wb.x1);
   }else band(y0,y1,closedLake?Math.min(wb.x1,visibleBounds.x1):wb.x1);
   c.clip();
  };
  const interactions=s.mode==='game'&&!this.inspector&&!this.editing&&!this.carry&&this.dialogueEnabled?.();
  this.dialogueScreenHeight=interactions?Math.min(this.camera.visibleHeight,this.dialogueBottom?.()??this.vh):0;
  this.journalSeen=interactions&&!this.paused&&!this.camera.overview&&this.onJournalObservation?new Map():null;
  this.windMeadowSightings=null;
  this.scenerySightings=null;
  const leaves=globalThis.ForestLakeLeaves;
  this.lakeLeaves=[];
  this.shoreFish=[];
  if(leaves&&lakeVisible&&W.mayCrossWater(s,view.x0-.24,view.y0-.24,view.x1+.24,view.y1+.24)){
   const target=leaves.breeze(s);
   const breeze=this.lakeBreeze??={...target,at:this.phase};
   const blend=1-Math.exp(-Math.max(0,this.phase-breeze.at)/2);
   breeze.x+=(target.x-breeze.x)*blend;breeze.y+=(target.y-breeze.y)*blend;breeze.at=this.phase;
   this.lakeLeaves=leaves.points(s,this.phase,breeze);
  }
  const glanceLeaves=this.lakeLeaves.filter(q=>overlapsView(view,q.x,q.y,q.x,q.y));
  const springPetals=this.springAmt(cal)>.35,trees=Forest.Trees.drafts(s,this.preview).filter(t=>!t.stored&&W.areaContains(s,t)).sort((a,b)=>a.y-b.y);
  const winter=seasonAmount(cal,'winter')>=.5;
  if(!this.inspector)this.resetSnowTrail(s,winter);
  const meadowSeasons=globalThis.ForestMeadowSeasons,fishArt=globalThis.ForestLakeFish;
  const lakeFish=lakeVisible&&overlapsView(view,LAKE_FLOOR.x0,LAKE_FLOOR.y0,LAKE_FLOOR.x1,LAKE_FLOOR.y1)?
   fishArt?.frame(s,s.worldTick+fraction):null;
  if(lakeFish&&this.creatureTaps){
   const T=globalThis.ForestCreatureTaps,{carp,catfish}=lakeFish;
   const free=p=>p.depth<.62&&!p.lift&&!(p.moonGlow>.05);
   const call=free(carp)&&!lakeFish.leap&&!lakeFish.carpBite?this.critter('carp','lake',carp.x*w,carp.y*h,22,{water:true,reach:118}):this.creatureTaps.get('carp','lake');
   const scare=!lakeFish.strike&&!lakeFish.moonPass&&free(catfish)?this.critter('catfish','lake',catfish.x*w,catfish.y*h,24,{water:true,reach:66}):this.creatureTaps.get('catfish','lake');
   if(!lakeFish.leap&&!lakeFish.carpBite)lakeFish.carp=T.carp(carp,call,w,h);
   lakeFish.catfish=T.catfish(catfish,scare);
   this.fishTaps=[call,scare];
  }else this.fishTaps=null;
  const butterflyArt=globalThis.ForestMeadowButterfly;
  this.meadowBrood=!this.editing&&(!this.inspector||this.inspector.seasonPreview)?butterflyArt?.development(s,cal):null;
  this.meadowTracks=!this.inspector&&!this.editing?
   meadowSeasons?.winterFrame(this.meadowTrackClock??={},s,cal,this.snowPrintfall??0):null;
  const cricketStart=this.meadowCricketStart=!this.inspector&&!this.editing?meadowSeasons?.cricketTime(s,cal)??null:null;
  const shoreBirdArt=globalThis.ForestShoreBird;
  const birdStart=(lakeVisible&&!this.editing?shoreBirdArt?.start(s):null)??null;
  let shoreBird=null;
  if(birdStart!==null){
   const key=`${s.deviceId}:${s.createdAt}:${s.layoutRevision}:${birdStart}`;
   if(this.shoreBirdRoute?.key!==key)this.shoreBirdRoute={key,site:shoreBirdArt.site(s)};
   const route=this.shoreBirdRoute.site;
   shoreBird=shoreBirdArt.visit(s,s.worldTick+fraction,route,birdStart,this.shoreBirdBranchShift(route?.branch,s,cal));
  }
  if(shoreBird&&this.creatureTaps)shoreBird=globalThis.ForestCreatureTaps.shoreBird(shoreBird,
   this.critter('shore-bird',birdStart,shoreBird.x*w,shoreBird.y*h-shoreBird.lift-9,14));
  this.bankVisitor=this.assets.shoreBird&&shoreBird;
  this.bankArrival=birdStart;
  const creek=globalThis.ForestCreekNeighbors;
  const creekFrame=view.y1>=1.65&&W.areaOpen(s,'creek')?
   this.streamPreview?.mode==='path'?{sites:creek.sites(s),flora:[],neighbors:[]}:
    creek.frame(s,cal,fraction,(this.creekSchoolMotion??={})):null;
  if(creekFrame&&this.creatureTaps){
   const inside=(x,y)=>W.inStream(s,{x,y});
   creekFrame.neighbors=creekFrame.neighbors.map((p,i)=>p.opacity<.4?p:globalThis.ForestCreatureTaps.creek(p,
    this.critter(p.id,i,p.x*w,p.y*h-(p.lift||0)-(p.id==='creek-kingfisher'?10:0),p.id==='creek-kingfisher'?15:10,{water:p.id!=='creek-kingfisher'}),w,h,inside));
  }
  globalThis.ForestRegionalArt?.creek?.prepare(this,s,cal,view,creekFrame);
  const creekDraft=this.streamPreview?.bankDraft;
  const creekVisible=creekFrame?[...creekFrame.sites,...creekFrame.neighbors,...creekFrame.flora].filter(p=>this.assets[creek.artKey(p.id)]&&
   !this.streamPreview?.hidesProp(p.id)&&
   overlapsView(view,p.x-.13,p.y-.11,p.x+.13,p.y+.04)):[];
  const south=globalThis.ForestSouthNeighbors;
  const southInView=overlapsView(view,-.37,.85,3.42,2.59);
  const southVisits=south&&W.areaOpen(s,'south')&&!this.editing&&!this.inspector&&(southInView||this.liveHabitatFrames)?south.visits(s,cal):[];
  const hedgeVisit=southVisits.find(event=>event.kind==='hedgehog');
  const hedgehog=hedgeVisit&&south.frame(this.southVisitMemo??={},s,hedgeVisit,s.worldTick+fraction,[],s.settings.reducedMotion);
  this.butterflyPerch=null;this.butterflyHost=null;this.meadowCricketSite=null;
  if(this.liveHabitatFrames){
   if(this.assets['creek-kingfisher'])for(const cue of creek.observations(s,cal,fraction,creekFrame?.neighbors)){
    const water=cue.water;
    if(water&&overlapsView(view,water.x-.04,water.y-.03,water.x+.04,water.y+.03)){
     cue.tracePoint=water;cue.completesAt=cue.episode+12.69;
    }
    this.liveHabitatFrames.push(cue);
   }
   if(this.assets['south-hedgehog']&&hedgehog?.resting&&hedgehog.opacity>.45)
    this.liveHabitatFrames.push({kind:'hedgehog-leaf-rest',episode:hedgeVisit.at,point:hedgehog.restPoint,
     tracePoint:{x:hedgehog.x,y:hedgehog.y},pile:hedgehog.habitatId,completesAt:hedgeVisit.at+south.HEDGE_REST_END});
   if(this.assets.shoreBird&&shoreBird?.bathing&&shoreBird.alpha>.4)
    this.liveHabitatFrames.push({kind:'shore-bird-bath',episode:birdStart,point:shoreBird.waterPoint,
     tracePoint:this.shoreBirdRoute.site,face:shoreBird.face,completesAt:birdStart+shoreBirdArt.BATH_WET_END});
  }
  this.southPerches=southInView&&southVisits.some(event=>event.kind==='grasshopper')?[]:null;
  const reedLayers=[],meadowLayers=[];
  const groveOpen=W.areaOpen(s,'lower'),inGrove=p=>groveOpen&&bambooDepthSite(p);
  // Upright objects share the vegetation pass. Ground markings stay on the floor.
  const paintOnGround=(p,paint)=>{
   if(inGrove(p)||['rock','shade'].includes(Forest.Objects.kindOf(p.id)))meadowLayers.push({at:p.y,paintMeadow:paint});
   else paint();
  };
  // In the interior of the meadow nothing intervenes between the dry
  // paper and the soil. Sample both together at native resolution. The
  // scroll edges, creek overlap and changing snow must still paint first.
  // An opaque paper layer stays valid across decorative quality changes.
  // Keep it at both quality levels to avoid rewarming the same full canvas.
  const paper=!globalThis.ForestPlantSoil&&!this.paused&&!this.editing&&!this.inspector&&
   this.assets.gardenWide&&globalThis.ForestRegionalArt?.meadow&&W.areaOpen(s,'meadow')&&
   (cal.id==='summer'||cal.id==='autumn')&&!seasonAmount(cal,'winter')&&
   view.x0>wb.x0+.01&&view.x1<wb.x1-.01&&view.y1<wb.y1-.01&&
   view.y0>W.SOUTH_STREAM.end+LANDSCAPE_OVERLAP/h+.01&&
   !this.shopPreview&&!this.restorePreview&&!this.streamPreview?.active&&!this.facilityPreview&&
   !Forest.BambooGrove.benchSites(s,this.preview,this.restorePreview).some(seat=>seat.y>W.SOUTH_STREAM.end-.5)?base:null;
  if(!paper)this.drawPaper(c,this.vw,this.vh,cal);
  if(far)far.reenter=()=>enter(false);
  enter(false);
  const rows=this.farLive&&this.camera.z<.54&&globalThis.ForestFarCache?.PlantRows?
   (this.plantRows??=new ForestFarCache.PlantRows()):null;
  this.clusterFrame=rows?.begin(this,s)?rows:null;
  const creekWaterPath=this.drawLandscape(c,w,h,s,trees,cal,view,lakeFish,reedLayers,[...creekVisible.filter(p=>p.submerged),...(creekDraft?.submerged?[{...creekDraft,opacity:.75}]:[])],meadowLayers,paper);
  if(creekWaterPath&&this.assets.frame&&s.settings?.showFrame!==false&&Forest.World.streamIce(s)>=.975)
   this.streamPreview.clipFrameToBanks(c,w,h,view,creekWaterPath);
  this.drawFrame(c,base);
  if(groveOpen&&!lakeVisible)this.featherLakeCorner(c,base,cal,view);
  c.restore();
  far?.part(2);
  enter();if(W.creekClue(s))this.brook(s,view,s.worldTick+fraction);
  this.drawFootpathGrass(c,s,view,meadowLayers);
  const nature=globalThis.ForestFriendNature;
  nature?.wetGround(this,s,s.worldTick+fraction);
  this.pathWing=null;this.flowerWings=[];
  this.drawPathFlowers(c,s,w,h,view,fraction,meadowLayers);
  if(!this.pathWing)this.flowerFlight=null;
  globalThis.ForestRegionalArt?.south?.ground(this,c,w,h,s,cal,view,trees,creekWaterPath,this.southTreeBlocks);
  globalThis.ForestSeasonalLight?.ground(this,c,w,h,s,cal,view,trees);
  this.drawTreeGround(c,s,trees,w,h,cal,view);this.drawReedGuide(c,s,view);this.drawLayoutShade(c);this.drawLayoutGrowth(c);
  const guestGuide=this.shopPreview?.guestGuide;
  if(guestGuide){
   const a=guestGuide,p=this.shopPreview.point;
   const inside=globalThis.ForestGuestTools.inside(a,p,Forest);
   c.save();
   c.beginPath();c.arc(a.x*w,a.y*h,a.radius*w,0,2*Math.PI);
   c.fillStyle='rgba(107,138,70,.075)';c.fill();
   c.strokeStyle='rgba(255,252,239,.9)';c.lineWidth=2.8;c.stroke();
   c.setLineDash([4,4]);c.lineWidth=1.5;c.strokeStyle='#506d45';c.stroke();
   c.beginPath();c.moveTo(a.x*w,a.y*h);c.lineTo(p.x*w,p.y*h);
   c.setLineDash([1.7,2.6]);c.strokeStyle=inside?'#506d45':'#98482e';c.stroke();
   c.restore();
  }
  // Include the projecting shadow, the entrance light, mirrored roofs and
  // the tallest upgrade. Never prune a partly visible building or a far tile.
  const closeView=!!this.groveCrop;
  for(const f of this.visibleShelters(s))paintOnGround(f,()=>{
   const Sh=Forest.Shelter,t=Sh.transform(f),rock=Sh.isRock(f);
   if(closeView&&!overlapsView(view,(t.x-520*t.sy)/w,(t.y-170*t.sy)/h,
    (t.x+220+t.extra+520*t.sy)/w,(t.y+690*t.sy)/h))return;
   const art=rock?this.assets.rockShelterSeasons:this.sa('shelterArt');
   if(art){
    const width=220+t.extra;
    const cell=rock?Math.max(0,Forest.Environment.SEASONS.indexOf(cal?.blend<.5?cal.prev:cal?.id)):0;
    const source=rock?[cell%2*art.width/2,Math.floor(cell/2)*art.height/2,art.width/2,art.height/2]:null;
    const bounds=rock?[t.x-width*.1,t.y-20*t.sy,width*1.2,380*t.sy]:[t.x,t.y,width,330*t.sy];
    globalThis.ForestSeasonalLight?.grounded(c,Forest.Environment.solar(s),rock?art:this.shelterThresholdArt(art,art===this.assets.shelterArt_winter),
      bounds,f.flip,rock?'rockShelter':'shelter',rock?.15:.105,source);
   }
   const adding=f===this.facilityPreview&&!s.shelters.facilities.some(q=>q.id===f.id);
   if(adding){c.save();c.globalAlpha=.65;}
   this.shelterArt(f);
   if(!adding&&W.areaContains(s,f))globalThis.ForestSeasonalLight?.entrance(this,c,f);
   if(adding)c.restore();
  });
  for(const shelf of W.shelfDrafts(s,this.preview)){
   if(closeView&&!overlapsView(view,shelf.x-.8,shelf.y-.23,shelf.x+.8,shelf.y+.23)){
    this.scenery('south-stone-shelf',{x:shelf.x,y:shelf.y},18);
   }else paintOnGround(shelf,()=>this.drawShelfArt(c,shelf,w,h));
  }
  const birdWater=shoreBird?.waterPoint??shoreBird?.bill;
  if(shoreBird?.rings.length&&overlapsView(view,birdWater.x-.03,birdWater.y-.02,birdWater.x+.03,birdWater.y+.02))
   shoreBirdArt.water(c,shoreBird,w,h);
  const rain=globalThis.ForestAfterRain,pass=moment?moment.pass:rain?.passRipple(s),steps=rain?.walkRipples(s)??[];
  if(pass)steps.push(pass);
  const groundPools=s.weather.kind==='snow'?[]:rain?.groundPools(s)??[];
  const poolPaint=s.weather.kind==='rain'||s.weather.kind==='snow'?groundPools:
   rain?.groundPools(s,ForestSurfaces.RAIN_POOL_PAINT_MIN)??[];
  const draining=!this.editing&&!this.inspector&&!moment&&trees.length>0&&treeDraining(s,s.worldTick+fraction);
  const terrainPools=draining?s.patches.flatMap(p=>{
   const pool=rain?.rainPool(s,p);
   return pool?[{...pool,id:p.id}]:[];
  }):[];
  const canopyDrops=draining?
   treeDrainFrame(s,trees,[...groundPools,...terrainPools],w,h,s.worldTick+fraction,view):{air:[],hits:[]};
  const reflection=cal?{trees,cal,steps:[...steps.filter(step=>step.walker!==this.carry?.id),...canopyDrops.hits.filter(hit=>hit.pool)],
   time:s.worldTick+fraction,still:s.settings.reducedMotion}:null;
  for(const pool of poolPaint){
   const {x,y}=pool.point,r=pool.radius*1.7;
   if(overlapsView(view,x-r,y-r,x+r,y+r))this.rainPuddle(pool,reflection);
  }
  const drips=globalThis.ForestShadeDrips;
  const dripFrame=drips?.frame(this.shadeDripClock??={},s,{t:this.phase,w,h,view,groundPools,
   interactive:s.mode==='game'&&!this.inspector&&!this.paused&&!this.carry&&this.dialogueEnabled?.(),
   editing:!!(this.editing||this.shopPreview||this.restorePreview||this.facilityPreview||this.objectExpansionPreview)});
  const dripTouch=dripFrame?.tips&&this.shadeDripClock.touched;
  const dripPeople=dripTouch&&(dripFrame.tips.length||dripTouch.drops.size||dripTouch.reactions.size)?[]:null;
  drips?.stains(c,dripFrame.stains);
  const drafts=Forest.objectDrafts(s,this.preview);
  const patches=drafts.patches.filter(p=>W.areaContains(s,p)),springs=drafts.springs.filter(p=>W.areaContains(s,p));
  const type=p=>Forest.Objects.kindOf(p?.id);
  const restore=this.restorePreview,restoreShade=type(restore)==='shade';
  patches.sort((a,b)=>a.y-b.y);
  const raised=patches.filter(p=>inGrove(p)||type(p)==='rock'),crevices=patches.filter(p=>!inGrove(p)&&type(p)==='crevice');
  // Exclude only paint work. The same unfiltered patches still determine
  // shelter, friend depth, interactions and drops. Bounds include the largest
  // upgrade, wind, the cast shadow in either direction and the rain pocket.
  for(const p of patches)if(overlapsView(view,p.x-.62,p.y-.43,p.x+.62,p.y+.32))
   paintOnGround(p,()=>this.terrain(p,false,true,reflection));
  if(restoreShade)this.terrain(restore,false,false);
  const terrainRestore=restore&&restore.id!==W.BROOK_ID&&!Forest.Trees.kind(restore.id)&&!W.BambooFerns.is(restore.id)&&
   !Forest.BambooGrove.isSpring(restore.id)&&!Forest.BambooGrove.isBench(restore.id)&&!Forest.BambooDecor.spec(restore.id)&&!restoreShade;
  const paintRestore=()=>this.terrain(restore);
  if(terrainRestore&&inGrove(restore))paintOnGround(restore,paintRestore);
  this.drawFallen(true,view,hedgehog);this.drawHabitatTraces(s,s.worldTick+fraction,view);this.drawSkillGround(c,w,h,phase);
  const seedSpot=s.world.squirrelSeed;
  if(seedSpot&&overlapsView(view,seedSpot.x-.018,seedSpot.y-.012,seedSpot.x+.018,seedSpot.y+.012)){
   south.paintBuriedSeed(c,seedSpot,w,h);
   if(!this.editing)this.rememberPick(c,'patch','squirrel-seed',[seedSpot.x*w-7,seedSpot.y*h-5,14,8],
    target=>south.paintBuriedSeed(target,seedSpot,w,h));
  }
  for(const step of steps){
   if(this.carry?.id===step.walker||!overlapsView(view,step.point.x-.05,step.point.y-.05,step.point.x+.05,step.point.y+.05))continue;
   const age=s.worldTick-step.tick+fraction-step.fraction;
   if(age>=0&&age<step.seconds)this.rainSplash(step.point,0,age,s.settings.reducedMotion,[[0,step.side]],step.pool,0,true);
  }
  for(const hit of canopyDrops.hits)if(!hit.pool){
   const u=hit.age/hit.seconds;
   ForestSurfaces.wash(c,hit.point.x*w,hit.point.y*h,2+u*1.5,.65+u*.45,'95,115,99',.21*(1-u)*hit.alpha,2);
  }
  drips?.contacts(c,dripFrame.contacts);
  this.drawWarmStones(s,view,fraction,winter);
  const visibleSprings=springs.filter(p=>overlapsView(view,p.x-.4,p.y-.23,p.x+.4,p.y+.23));
  if(visibleSprings.length){
   this.springFlow(visibleSprings.filter(p=>!inGrove(p)));
   for(const spring of visibleSprings)if(inGrove(spring))paintOnGround(spring,()=>this.springFlow([spring]));
  }
  this.drawLayoutRoute(c);
  for(const p of s.individuals.filter(p=>p.active&&p.species==='neolbi'&&p.canopyProgress>0)){const g=ForestNeolbi.geometry(p);ForestSurfaces.wash(c,g.cx*w,g.cy*h,g.rx*w,g.ry*h,'71,82,60',.14*p.canopyProgress,1.5);}
  const night=Math.floor(s.worldTick/600)%2===1;

  // 돌돌이 (SRS sheet 01): walks slowly in front of the crevice; curls into a ball when a friend comes close or the wind is
  // strong (render only — the visit itself is the engine's neighbour rule)
  const pillbug=Forest.World.pillbugPoint(s);
  if(pillbug){if(this.assets.pillbug)this.observeJournal('pillbug',pillbug);const Art=typeof ForestCreatureArt!=='undefined'?ForestCreatureArt:null,{x:bx,y:by}=pillbug;
   const touch=this.critter('pillbug','pillbug',(bx+(this.pillSway??0)*.012)*w,by*h-3,10),tm=touch?globalThis.ForestCreatureTaps.move(touch):null;
   const size=w*.04,rolled=tm?.curl||s.weather.wind>=60||s.individuals.some(q=>q.active&&!q.mounted&&Math.hypot(q.x-bx,q.y-by)<.08),still=s.settings.reducedMotion,tt=still?0:this.phase;
   // 0.6.38: it curls up (and opens again) over 0.7 s instead of switching pictures; reduced motion snaps
   const want=rolled?1:0,dtp=Math.max(0,Math.min(.1,this.phase-(this.pillPhase??this.phase)));this.pillPhase=this.phase;this.pillRoll??=want;this.pillRoll+=Math.sign(want-this.pillRoll)*Math.min(Math.abs(want-this.pillRoll),dtp/.7);if(still)this.pillRoll=want;
   if(Art&&this.assets.pillbug){
    // 말려 있거나 톡 쳐서 구르는 동안에는 거닐던 자리의 시계를 멈춰, 풀리고 나서 옆으로 튀지 않는다.
    const r=this.pillRoll,walk=r<.001;this.pillClock=still?0:(this.pillClock??tt)+(walk&&!tm?dtp:0);
    const sw=Math.sin(this.pillClock*.25),away=(tm?.spin??0)*2*Math.PI*Art.pillbugRadius(size),x=(bx+sw*.012)*w+away,y=by*h;
    const dir=walk?tm?.face||(Math.cos(this.pillClock*.25)>=0?1:-1):(this.pillDir??1);this.pillSway=sw;if(walk)this.pillDir=dir;
    if(walk||!this.assets.pillbugCurl)Art.neighbour(c,this.assets,'pillbug',{x,y,size,dir,phase:tt,still});
    else Art.pillbugCurl(c,this.assets,{x,y,size,dir,r,roll:r>=.999?away/Art.pillbugRadius(size):0});}
   else{const x=bx*w,y=by*h;c.fillStyle='#777a69';c.beginPath();c.ellipse(x,y,5,3.6,-.2,0,Math.PI*2);c.fill();}}
  const visitor=s.recruitment?.visitor;
  const vegetation=this.vegetationLayers(trees,patches,view,restore),paintedDrops=new Set();
  this.paintSprouts(c,s,meadowLayers);
  this.fieldUI?.layers(c,w,h,s,meadowLayers);
  if(meadowLayers.length){vegetation.push(...meadowLayers);vegetation.sort((a,b)=>a.at-b.at);}
  const insertLayer=layer=>{
   const next=vegetation.findIndex(q=>q.at>layer.at);
   vegetation.splice(next<0?vegetation.length:next,0,layer);
  };
  const snowPlay=!this.inspector&&!this.editing&&!this.streamPreview?.active&&Forest.PlaceMemories.snowScene(s);
  if(snowPlay?.phase==='figure')insertLayer({at:snowPlay.point.y,snowman:snowPlay});
  for(const layer of reedLayers)insertLayer(layer);
  const lunch=s.firstDay?.trail?.discovery?.lunch;
  const sinceLunch=lunch?.foundAt==null?null:s.worldTick-lunch.foundAt+fraction;
  if(lunch&&this.regionWelcome?.id!=='lower'&&(!s.firstDay.trail.discovery.found?.duri||sinceLunch!=null&&sinceLunch<2)&&
     Forest.World.areaOpen(s,'lower')&&!s.recruitment.records.duri&&s.recruitment.visitor?.species!=='duri'&&
     !s.individuals.some(p=>p.species==='duri')&&overlapsView(view,lunch.x-.05,lunch.y-.05,lunch.x+.05,lunch.y+.02)){
   const alpha=sinceLunch==null?1:s.settings.reducedMotion?0:Math.min(1,2-sinceLunch);
   insertLayer({at:lunch.y,paintMeadow:()=>globalThis.ForestFirstMorning?.lunchOnPath(this,c,lunch,0,alpha)});
  }
  if(this.regionWelcome&&globalThis.ForestFirstMorning){
   const intro=globalThis.ForestFirstMorning;
   insertLayer({at:intro.welcomeFoot(this,this.regionWelcome),paintMeadow:()=>intro.welcome(this,c,s)});
  }
  for(const pose of creekVisible)if(!pose.submerged&&!this.streamPreview?.hidesProp(pose.id)&&
   (!creekDraft||creek.SPECIES[pose.id]?.host!==creekDraft.id))insertLayer({at:pose.depth,creekPose:pose});
  if(creekDraft&&!creekDraft.submerged)insertLayer({at:creekDraft.depth,creekPose:{...creekDraft,opacity:.75}});
  let vegetationIndex=0;
  const vegetationBefore=depth=>{
   while(vegetationIndex<vegetation.length&&vegetation[vegetationIndex].at<=depth){
    const layer=vegetation[vegetationIndex++];
    if(stillLayers&&layer.still)continue;
    if(!stillLayers&&this.clusterFrame&&layer.cluster){
     const n=this.clusterFrame.paint(vegetation,vegetationIndex-1,c,depth);
     if(n){vegetationIndex+=n-1;continue;}
    }
    const cover=stillLayers?.length&&(layer.box||layer.bounds&&[layer.bounds.x0,layer.bounds.y0,layer.bounds.x1,layer.bounds.y1]);
    if(layer.snowman)ForestEffects.snowFigure(c,layer.snowman,w,h);
    else if(layer.paintReed)layer.paintReed();
    else if(layer.paintMeadow)layer.paintMeadow();
    else if(layer.butterfly)ForestMeadowButterfly.paint(c,layer.butterfly,w,h,this.assets.meadowButterfly);
    else if(layer.youngButterfly)ForestMeadowButterfly.paintYoung(c,layer.youngButterfly,w,h,
     layer.youngButterfly.kind==='chrysalis'?this.assets.meadowChrysalis:this.assets.meadowCaterpillar);
    else if(layer.cricket)ForestMeadowSeasons.paintCricket(c,layer.cricket,w,h,this.assets.meadowCricket);
    else if(layer.shoreBird)shoreBirdArt.paint(c,this.assets.shoreBird,layer.shoreBird,w,h);
    else if(layer.creekPose)this.paintCreek(c,layer.creekPose,w,h);
    else if(layer.southNeighbor){
     const pose=layer.southNeighbor;
     if(pose.kind!=='hedgehog'||!globalThis.ForestRegionalArt?.south?.visitor(this,c,s,cal,w,h,south,pose,s.worldTick+fraction-hedgeVisit.at,trees))
      south.paint(c,pose,w,h,this.assets[pose.climb?'squirrelClimb':south.sightingId(pose.kind)],this.assets.landSnailTuck);
     const leaf=pose.looseLeaf;
     if(leaf)this.drawFallenLeaf(leaf.x,leaf.y,leaf.rot,leaf.size,leaf.index,leaf.alpha*pose.opacity);
    }
    else if(layer.leaf&&Number.isFinite(layer.at)){
     // Keep an umbrella that is physically underneath this shade below its leaves.
     this.hoodPasses=this.hoodPasses.filter(pass=>{
      if(pass.y>layer.depth||pass.y<layer.p.y-.16||Math.abs(pass.x-layer.p.x)>.29)return true;
      this.paintHood(c,pass);return false;
     });
     this.paintVegetation(c,layer,w,h,cal);
     if(dripFrame){
      const drops=dripFrame.air.filter(drop=>drop.shade===layer.p.id);
      for(const tip of dripFrame.tips??[])if(tip.shade===layer.p.id)drops.push({bead:{...tip.from,progress:.86}});
      if(drops.length)drips.air(c,drops);
      paintedDrops.add(layer.p.id);
     }
    }else this.paintVegetation(c,layer,w,h,cal);
    if(cover)this.repaintInFront(c,stillLayers,layer.at,cover[0],cover[1],cover[2],cover[3],w,h);
   }
  };
  const rainScene=moment?moment.rain:(globalThis.ForestAfterRain?.live(s)??this.wallpaperRain?.(s));
  const talk=globalThis.ForestFriendDialogue;
  const dialogueAllowed=!!(talk&&interactions&&s.settings.showFriendSpeech!==false);
  const dialogueViewY=interactions?this.camera.world(0,this.dialogueScreenHeight).y:0;
  const inFrame=q=>q.x>view.x0+.024&&q.x<view.x1-.024&&q.y>view.y0+.13&&q.y<dialogueViewY-.02;
  const watchLeaves=interactions&&glanceLeaves.length&&leaves.calm(s)?glanceLeaves.filter(q=>q.y<dialogueViewY):[];
  const shoreWatch=watchLeaves.length?(this.shoreWatch??=leaves.createWatch()):null;
  const watchActors=shoreWatch?[]:null;
  if(!shoreWatch)this.shoreWatch?.clear(this.phase);
  const paired=dialogueAllowed&&rainScene?.paired&&!rainScene.passing&&rainScene.companion&&rainScene.pool&&
   overlapsView({...view,y1:dialogueViewY},rainScene.point.x,rainScene.point.y,rainScene.point.x,rainScene.point.y);
  const pairedIds=paired?[rainScene.pet.id,rainScene.companion.id]:null;
  const calmTalk=dialogueAllowed&&s.weather.wind<55&&!s.environment?.storm&&Forest.Environment.precipitation(s,'rain')<.35;
  const leafTalk=calmTalk&&glanceLeaves.length;
  const recallShelves=calmTalk&&W.areaOpen(s,'south')
   ?Forest.World.stoneShelves(s).filter(q=>overlapsView(view,q.x,q.y,q.x,q.y)):null;
  const dialogue=paired||calmTalk?(this.dialogue??=talk.create()):null;
  const observers=dialogue?[]:null,speaker=dialogue?this.dialogueSpeech?.id:null;
  const time=s.worldTick+fraction,sharedLive=interactions&&!this.paused&&!s.settings.reducedMotion;
  const lightLook=sharedLive&&s.firstDay?.trail&&globalThis.ForestFirstMorning?.watching?.(this,s,time);
  const spray=nature?.exchange(this,s,rainScene,time,rainGesture,rainContact);
  const snowReplay=this.inspector?.clip?.snowTrail;
  const replay=this.inspector?.clip;
  const mendReplay=replay?.kind==='leaf-mend'&&!s.settings.reducedMotion?
   {tick:replay.tick,individual:replay.frames[0].people[0].id,companion:replay.frames[0].people[1].id}:null;
  const cue=s.settings.reducedMotion?null:moment?this.inspector.clip.shared:sharedLive?this.sharedMoment:null;
  const age=cue?time-cue.at:-1,views=sharedLive?[]:null;
  const participants=cue?.kind==='petal-pass'?{}:null;
  if(!sharedLive&&!moment&&this.sharedMoment){this.sharedMoment=null;this.onSharedMoment?.(null);}
  this.dialogueAnchors?.clear();
  if(dialogue)this.dialogueAnchors??=new Map();
  this.dialogueSpeech=null;
  if(!dialogue){
   if(dialogueAllowed)this.dialogue?.advance(this.phase,[],null,true);
   else this.silenceDialogue();
  }
  const guest=Forest.Recruitment.visible(s),actors=s.individuals.filter(p=>p.active);
  const placementFor=p=>p===followedFriend?followedPlacement:this.friendPlacement(s,p,fraction,swimFor(p.id));
  const butterflyStart=!this.inspector&&!this.editing ? butterflyArt?.interval(s,cal) : null;
  const seedHead=this.butterflyPerch;
  const perch=seedHead&&overlapsView(view,seedHead.x,seedHead.y,seedHead.x,seedHead.y)?seedHead:null;
  const flight=this.creatureTaps?.get('butterfly','meadow');
  if(flight&&!flight.data.flown&&this.butterflyClock?.key){flight.data.flown=true;this.butterflyClock.takeoff={id:null,at:time,side:flight.side};}
  const butterfly=butterflyArt?.frame(this.butterflyClock??={},s,butterflyStart??null,perch,time,
   sharedLive&&!!perch&&inFrame(perch),p=>{const pos=placementFor(p).pos;return inFrame(pos)?pos:null;},this.meadowBrood,this.butterflyHost);
  let youngButterfly=butterflyArt?.youngPose(s,this.meadowBrood,this.butterflyHost,time,this.paused||!!this.inspector);
  if(this.creatureTaps){
   if(butterfly&&butterfly.opacity>.5)this.critter('butterfly','meadow',butterfly.x*w,butterfly.y*h,13);
   if(youngButterfly)youngButterfly=globalThis.ForestCreatureTaps.youngButterfly(youngButterfly,
    this.critter(youngButterfly.kind,'meadow',youngButterfly.point.x*w,youngButterfly.point.y*h,11));
  }
  const cricketClock=this.meadowCricketClock??={};
  const cricketGround=this.meadowCricketSite;
  const cricketSite=interactions&&!this.paused&&cricketGround&&inFrame(cricketGround.from)?cricketGround.from:null;
  const ears=cricketSite?this.camera.world(this.vw/2,this.dialogueScreenHeight/2):null;
  const chirp=!this.inspector&&!this.editing?meadowSeasons?.cricketFrame(cricketClock,s,cal,time,cricketSite,ears,cricketStart):null;
  if(chirp)this.onMarker?.(chirp.id,'meadowCricket',undefined,{level:chirp.level,pan:chirp.pan});
  if(shoreBird&&(shoreBird.song>=0||shoreBird.bathCall>=0)&&interactions&&!this.paused&&!this.camera.overview&&!this.inspector){
   const listener=this.camera.world(this.vw/2,this.dialogueScreenHeight/2);
   const sound=shoreBirdArt.soundCue(shoreBird,listener,birdStart);
   if(sound&&this.shoreBirdSound!==sound.id){
    this.shoreBirdSound=sound.id;
    this.onMarker?.(sound.id,sound.cue,undefined,{level:sound.level,pan:sound.pan});
   }
  }
  if(sharedLive&&hedgehog&&this.assets['south-hedgehog']&&inFrame(hedgehog)){
   // The visitor also sniffs on routes without a leaf pile, where leafAge is absent.
   const elapsed=time-hedgeVisit.at;
   if(elapsed>=5.16&&elapsed<6.7&&Math.sin((elapsed-5)*5.2)>.72){
    const beat=elapsed<6?0:1;
    this.onMarker?.('hedgehog-sniff:'+hedgeVisit.at+':'+beat,'hedgehogSniff',undefined,
     {position:{x:hedgehog.x,y:hedgehog.y},level:beat?.53:.65});
   }
  }
  if(hedgehog?.leafAge>=8.3&&hedgehog.leafAge<8.58&&sharedLive&&inFrame(hedgehog)){
   const id='hedgehog-leaves:'+hedgeVisit.at;
   if(this.hedgehogSound!==id){
    this.hedgehogSound=id;
    this.onMarker?.(id,'leaf',undefined,{level:.29,pan:Math.max(-.65,Math.min(.65,(hedgehog.x-this.camera.cx)*2))});
   }
  }
  const landing=lakeFish?.leap?.into,carpSite=landing&&inFrame(landing)?landing:null;
  const fishClock=this.carpSoundClock??={};
  const splash=interactions&&!this.paused?fishArt?.cue(fishClock,s,time,carpSite?
   this.camera.world(this.vw/2,this.dialogueScreenHeight/2):null):null;
  if(!interactions||this.paused)fishClock.time=null;
  if(splash)this.onMarker?.(splash.id,'carpSplash',undefined,{level:splash.level,pan:splash.pan});
  const cricketPose=interactions&&!this.paused&&cricketGround?
   meadowSeasons?.cricketPose(cricketStart,time,cricketGround,s.settings.reducedMotion):null;
  const cricket=cricketPose&&inFrame(cricketPose)?this.creatureTaps?globalThis.ForestCreatureTaps.cricket(cricketPose,
   this.critter('cricket',cricketStart,cricketPose.x*w,cricketPose.y*h-4,11)):cricketPose:null;
  const southPoses=[];
  if(southInView&&southVisits.length){
   for(const event of southVisits){
    const id=south.sightingId(event.kind);
    if(!this.assets[id])continue;
    let pose=event===hedgeVisit?hedgehog:south.frame(this.southVisitMemo??={},s,event,time,this.southPerches??[],s.settings.reducedMotion);
    if(!pose)continue;
    if(this.creatureTaps&&!pose.climb&&pose.opacity>.5){
     const q=this.critter(pose.kind,event.at,pose.x*w,pose.y*h-(pose.lift||0)-5,14);
     if(q){q.data.lift??=(pose.lift||0)+5;pose=globalThis.ForestCreatureTaps.south(pose,q,w,h);}
    }
    const y=pose.y-pose.lift/h;
    if(!overlapsView(view,pose.x-.10,y-.12,pose.x+.10,y+.04))continue;
    southPoses.push(pose);
    insertLayer({at:pose.depth??pose.y,southNeighbor:pose});
   }
  }
  if(this.onNeighborSighting&&interactions&&!this.paused&&!this.camera.overview){
   const observe=(id,point,lift=0,location,journal=false)=>{
    if(!point)return;
    if(!id.startsWith('creek-')&&!location)this.observeJournal(id,point,lift);
    if(s.discoveries[id]&&!journal)return;
    const screen=this.camera.screen({x:point.x,y:point.y-lift/h});
    if(screen.x>6&&screen.x<this.vw-6&&screen.y>6&&screen.y<this.dialogueScreenHeight-6){
     if(journal)this.onCreekObservation?.(id,point);
     if(s.discoveries[id])return;
     if(location)(this.habitatFrames??=[]).push({id,location,screen});
     else this.onNeighborSighting(id);
    }
   };
   if(!this.streamPreview?.active)for(const pose of creekVisible)if(pose.opacity>.52&&pose.discoverable!==false){
    const id=creek.artKey(pose.id);
    observe(id,pose,pose.submerged?0:(pose.lift||0)+12,undefined,creek.JOURNAL_SPECIES.includes(id));
   }
   if(lakeFish&&this.assets.gardenWide){
    if(this.assets.carp&&lakeFish.carp.alpha>.30)observe('lake-carp',lakeFish.carp,32*lakeFish.carp.lift);
    if(this.assets.catfish&&lakeFish.catfish.alpha>.30)observe('lake-catfish',lakeFish.catfish);
   }
   if(this.assets.shoreBird&&shoreBird?.alpha>.4){
    observe('shore-bird',shoreBird,shoreBird.lift);
    if(shoreBird.bathing&&(s.settings.reducedMotion||shoreBird.rings.some(age=>age>=.16&&age<.40)))
     observe('shore-bird-bath',shoreBird,shoreBird.lift,shoreBird.waterPoint);
   }
   for(const carrier of this.antCarriers??[])observe('ant-leaf-carry',carrier,0,carrier);
   if(cricket?.opacity>.4)observe('meadow-cricket',cricket);
   observe('meadow-butterfly',butterfly?.opacity>.4?butterfly:youngButterfly?.point);
   for(const [id,point,lift] of this.windMeadowSightings??[])observe(id,point,lift);
   for(const [id,point,lift] of this.scenerySightings??[])observe(id,point,lift);
   for(const pose of southPoses)if(pose.opacity>.45&&!pose.behindTree){
    const lift=pose.lift+south.SPECIES[pose.kind].size*.24;
    observe(south.sightingId(pose.kind),pose,lift);
    if(pose.resting)observe('hedgehog-leaf-rest',pose,lift,pose.restPoint);
   }
  }
  if(butterfly||youngButterfly||cricket){
   const depth=butterfly?.depth??youngButterfly?.depth??cricket.y;
   insertLayer({at:depth,butterfly,youngButterfly,cricket});
  }
  if(shoreBird){
   const y=shoreBird.y-shoreBird.lift/h;
   if(overlapsView(view,shoreBird.x-.12,y-.12,shoreBird.x+.12,y+.05))
    insertLayer({at:shoreBird.depth??shoreBird.y,shoreBird});
  }
  const icePlaces=view.x1>1.25&&s.mode==='game'&&!this.paused&&!this.inspector&&!this.editing&&!this.carry&&!s.settings.reducedMotion&&Forest.World.iceEntry(s)
   ?new Map(actors.map(p=>[p.id,placementFor(p)])):null;
  const iceCue=this.iceWatch(s,actors,icePlaces,view,fraction);
  if(guest)actors.push(guest);
  const firstPhotoActor=interactions&&!this.paused&&!this.camera.overview?this.firstPhotoActor?.():null;
  const stairPair=Forest.Objects.stairPair(s);
  let stillLayers=null;
  if(far){
   // 여기까지가 배경이다. 가만한 식생을 버퍼에 마저 그리고 화면에 옮긴 뒤, 친구와 동물은 화면에 바로 그린다.
   c.restore();
   stillLayers=far.layers(vegetation,enter,layer=>layer.paintMeadow(),this.clusterFrame).filter(layer=>layer.box);
   far.present();
   enter();
  }
  // Sort the actual poses once. A walking friend crosses a root at the
  // interpolated foot, never a tick early at its destination or at the head.
  const ordered=actors.map(p=>{
   let placement=icePlaces?.get(p.id)??placementFor(p);
   const iceObserver=iceCue?.observer===p.id?iceCue:null;
   const iceHold=iceObserver&&iceObserver.tick===s.worldTick&&fraction>=iceObserver.start&&fraction<=iceObserver.release;
   if(iceObserver){
    const adjusted=this.iceWatchFraction(iceObserver,s.worldTick,fraction);
    if(adjusted!==fraction)placement={...placement,...this.motionPlacement(s,p,adjusted),routeFraction:adjusted};
   }
   const {pos,nook}=placement;
   let depth=placement.treeDepth??pos.y,entry;
   if(!placement.swimming){
    if(inGrove(pos)){
     const Sh=Forest.Shelter,room=Sh.facility(s,p.shelter?.facilityId);
     if(room&&Sh.inPoly(pos,Sh.polygon(room)))depth=Math.max(depth,room.y);
     const shelf=p.stroll?.shelf&&W.stoneShelf(s,p.stroll.shelfId);
     if(shelf)depth=Math.max(depth,shelf.y);
    }
    for(const z of raised)if(z.id===nook||type(z)==='rock'&&this.onRock(pos,z.id))depth=Math.max(depth,z.y);
    if(p===guest&&visitor.journey.phase==='intro'){
     const intro=globalThis.ForestFirstMorning;
     if(visitor.debut)entry=intro?.regionalEntrance?.(this,c,s,visitor,pos);
     else if(visitor.origin)entry=intro?.entrance?.(this,c,s,visitor,pos,time-visitor.arrivedAt);
     if(entry)depth=entry.foot;
    }
   }
   return {p,placement,depth,entry,iceObserver,iceHold};
  }).sort((a,b)=>a.depth-b.depth);
  for(const {p,placement,depth,entry,iceObserver,iceHold} of ordered){
   if(placement.swimming){
    const swim=placement.pos;
    vegetationBefore(swim.y);this.display[p.id]=swim;this.facing??={};
    const pt=this.camera.screen(swim),button=document.querySelector('[data-pet="'+p.id+'"]');
    if(button){button.style.left=pt.x+'px';button.style.top=pt.y+'px';const size=this.petSize(p)*this.camera.scale;button.style.width=Math.max(48,size*.8)+'px';button.style.height=Math.max(48,size*.9)+'px';button.hidden=pt.x<0||pt.x>this.vw||pt.y<0||pt.y>this.vh;}
    if(overlapsView(view,swim.x-.15,swim.y-.16,swim.x+.15,swim.y+.08)){
     if(!this.recording&&this.selected===p.id)this.selectionRing(p,swim,phase);
     this.swimPet(p,swim,phase,night);
    }
    continue;
   }
   const {pos,path,travelDx,travel,nook,nookTuck,creviceExit,routeFraction,perch,seatMotion,sphagnum}=placement,motion=p.motion;
   const stairPeer=p===stairPair?.host?stairPair.guest:p===stairPair?.guest?stairPair.host:null;
   let kind=motion?.kind||'idle';if(kind==='drink'&&!motion?.rainSip&&!motion?.bambooBasin&&!motion?.springSnow&&p.objectTask?.kind!=='edgeDrink'&&!p.objectTask?.shallow&&s.worldTick%8<5)kind='splash';if(motion?.distance>0&&routeFraction>=1&&['walk','slow','hurry','run'].includes(kind))kind='idle';if(s.mode!=='game')kind='idle';
   const gobiWatch=kind==='rest'&&motion?.tick===s.worldTick?motion.gobiWatch:null;
   const gobiSide=gobiWatch&&Math.sign(gobiWatch.point.x-pos.x);
   if(gobiSide)(this.facing??={})[p.id]=gobiSide;
   const crossingLook=motion?.tick===s.worldTick&&motion.crossingCompany?.waiting?motion.crossingCompany.side:0;
   if(crossingLook)(this.facing??={})[p.id]=crossingLook;
   if(motion?.passageYield&&kind==='avoid'&&routeFraction>=motion.duration)kind='idle';
   const landing=this.landing?.id===p.id?this.landing:null;
   if(landing&&landing.until>this.phase)kind='land';
   if(kind==='look'&&p.motion?.hangout){
    if(!s.settings.reducedMotion){
     this.facing??={};this.facing[p.id]=Math.floor((s.worldTick+fraction)/1.36)%2?1:-1;
    }
    kind='idle';
   }
   if(kind==='rest'&&p.species==='maria'&&motion?.hangout)(this.facing??={})[p.id]=Forest.World.LAKE.cx>=pos.x?1:-1;
   const carry=this.carry?.id===p.id&&this.carry.mode==='drag';
   const creekSeat=creek?.isSeat(p.stroll?.creek);
   const decorPose=s.mode==='game'&&!carry&&(p.stroll?.decorSeat||creekSeat)&&p.stroll.arrivedAt!=null?
    Forest.Objects.strollPose(s,p,s.worldTick+fraction):null;
   const strollPose=(kind==='idle'||kind==='rest'&&(p.stroll?.bambooBench||decorPose?.lift))&&s.mode==='game'?
    decorPose??Forest.Objects.strollPose?.(s,p,s.worldTick+fraction):null;
   if(strollPose){
    kind=strollPose.pose==='sniff'?'sniff':strollPose.pose==='sit'?'rest':'idle';
    if(strollPose.face&&!s.settings.reducedMotion)(this.facing??={})[p.id]=strollPose.face;
   }
   // 1.0.3 광합성 / 볕 쬐기 (render only): a friend standing still by day where it photosynthesises well shows the 광합성
   // pose; one resting on the sun rock while it holds sun shows 볕 쬐기 (with the bigger light motes when it also photosynthesises)
   let photoOnRock=false;{const V=typeof ForestVitals!=='undefined'?ForestVitals:null;if(V&&p!==guest&&s.mode==='game'){const g=V.photoGrade(s,p,Forest.light(s,p),Forest.Shelter.inside(s,p));
    // on the rock: 볕 쬐기 only when the rock warms it (a cold day), 슈퍼 광합성 (big motes) whenever it photosynthesises there
    if(kind==='rest'&&V.restingAt(p,'rock')&&V.rockSun(s,p.objectTask?.object)>0){photoOnRock=!!g&&g!=='dark';kind=V.isCold(s,p)?'bask':photoOnRock?'photo':'rest';}
    else if(kind==='idle'&&!p.skill?.brook&&!crossingLook&&!(strollPose?.pose==='look'&&(p.stroll?.ordinaryDistance!==undefined||p.stroll?.south||strollPose.place==='shore'||strollPose.place==='creek'||strollPose.place==='wind-meadow'))&&(g==='good'||g==='near'||g==='strong'&&motion?.photosynthesizing)&&!(p.species==='superbum'&&p.harvestTick>0)&&!(motion?.hangout&&!motion.distance)&&!(motion?.distance>0&&fraction<1))kind='photo';}(this.photoOnRock??={})[p.id]=photoOnRock;}
   if(placement.pose)kind=placement.pose;
   const friendship=moment?moment.friendship?.[p.id]:globalThis.ForestFriendship?.pose(s,p);
   if(friendship?.face&&(p.species!=='madi'||Math.abs(travelDx)<=1e-6)){
    this.facing??={};this.facing[p.id]=friendship.face;
   }
   vegetationBefore(depth);
   this.display[p.id]=pos;

   this.facing=this.facing||{};
   if(p.species==='dico')this.facing[p.id]=Math.abs(travelDx)>1e-6?Math.sign(travelDx):0;
   else if(p.species==='madi'){
    if(Math.abs(travelDx)>1e-6)this.facing[p.id]=Math.sign(travelDx);
   }else if((nook||creviceExit)&&Math.abs(travelDx)>1e-6){
    this.facing[p.id]=Math.sign(travelDx);
   }else if(!nook&&!friendship?.face&&path.length>1){
    const dx=path.at(-1).x-path[0].x;
    if(Math.abs(dx)>.001)this.facing[p.id]=dx<0?-1:1;
   }
   if(p.skill?.k==='climate'&&p.skill.phase==='do'){
    const r=s.individuals.find(q=>q.id===p.skill.target);
    if(r)this.facing[p.id]=(p.skill.impactX??r.x)<pos.x?-1:1;
   }
   if(p.skill?.k==='brush'&&p.skill.phase==='do'){const r=s.individuals.find(q=>q.id===p.skill.target);if(r)this.facing[p.id]=r.x<p.x?-1:1;}   /* 1.2.7: 리들리 faces the friend whose leaves it taps */
   if(kind==='drink'&&(motion?.rainSip==='drink'||motion?.bambooBasin))this.facing[p.id]=motion.sipX<pos.x?-1:1;
    const lead=rainScene?.pet===p,reply=!rainScene?.passing&&rainScene?.companion===p&&rainScene.replyAt!==null;
    const springId=p.objectTask?.object;
    const water=kind==='splash'&&!lead&&!reply&&Forest.Objects.kindOf(springId)==='spring'?
     Forest.Objects.patch(s,springId):null;
    const scale=water?Forest.Objects.scale(s,springId):0;
    const springTime=water?s.worldTick-(p.objectTask.splashAt??p.objectTask.since??s.worldTick)+fraction:0;
    const springPlay=water&&water.water>0?{cx:water.x*w+(water.flip?-4:4)*scale,cy:water.y*h+5*scale,g:scale,
     flip:!!water.flip,frozen:seasonAmount(cal,'winter')>=.98,cycle:Math.floor(springTime/SPRING_PLAY_SECONDS),
     level:Math.min(1,water.water/(water.capacity||Forest.Objects.capacity(s,springId)))}:null;
    const splashAge=lead?s.worldTick-rainScene.started+fraction:reply?s.worldTick-rainScene.replyAt+fraction:
     springPlay?springTime%SPRING_PLAY_SECONDS:null;
    const bank=reply?rainScene.replySide:lead?rainScene.leadBank:0;
    const gesture=rainGesture(p),waterStyle=waterGesture(p);
    const beats=springPlay?waterStyle.spring:bank?[[gesture.tap,-bank]]:waterStyle.rain;
    if(lead&&rainScene.bankedLead)beats.push([1.45,-bank]);
    const singleTap=rainScene?.paired||rainScene?.local;
    const tapping=splashAge!==null&&(springPlay?splashAge<2.12:lead&&!singleTap||splashAge<1.03);
    const footfall=tapping&&!springPlay?.frozen&&!s.settings.reducedMotion?rainStep(splashAge,beats,gesture.step):null;
    const splashPool=springPlay?null:rainScene?.pool;
    if(footfall)footfall.contact=rainContact(pos,this.petSize(p),footfall.side,splashPool,bank,w,h,false,springPlay);
    const paintKind=iceHold||tapping||lead&&singleTap&&!tapping?'idle':
     springPlay?p.motion?.water>0&&splashAge>=2.31&&splashAge<2.88?'drink':'idle':kind;
    const shakeAt=!carry&&!s.settings.reducedMotion?(moment?moment.shake?.[p.id]:globalThis.ForestAfterRain?.shake(s,p)):null;
    const shakeAge=shakeAt!=null?s.worldTick-shakeAt+fraction:null;
    const look=!carry?globalThis.ForestAfterRain?.glance(s,p):null;
    const lookAge=look?s.worldTick-look.tick+fraction:0;
    const lean=look?Math.max(0,Math.min(1,lookAge/.28,(look.seconds-lookAge)/.48)):0;
    const nod=look?.seconds>2?.78-.22*Math.cos(4*Math.PI*lookAge/look.seconds):1;
    const settledLanding=kind==='land'&&landing&&this.phase>=landing.until-.35;
    const rainLook=look&&lookAge<look.seconds;
    const lakeActivity=['walk','slow','idle','sniff','photo'].includes(kind)||kind==='rest'&&dialogueRest(p);
    const interest=!this.inspector&&!this.editing&&!carry&&(!friendship||leafTalk&&friendship.type==='walk')&&!p.skill&&!p.objectTask&&!p.skillHold&&
     !p.shelterRequest&&(settledLanding||lakeActivity)&&!p.motion?.rainPair&&glanceLeaves.length
     ?leaves.interest(glanceLeaves,pos,dialogue?.watching(p.id)):null;
    const leaf=interest?.leaf,inView=inFrame(pos);
    const playerGreeting=interactions&&motion?.tick===s.worldTick&&motion.playerGreeting&&fraction<1&&
     this.socialGestureOnScreen?.(p,pos);
    const quietKind=motion?.quietLook?.kind,inviting=quietKind==='shelf-invite',answering=quietKind==='shelf-answer';
    const quietInView=inviting||answering?this.socialGestureOnScreen:inFrame;
    const quietVisible=inviting||answering?quietInView?.(p,pos):inView;
    const shelfReplay=this.inspector?.clip?.kind==='shelf-reunion';
    const replayLook=shelfReplay&&(quietKind==='shelf'||inviting||answering);
    const liveLook=interactions&&quietVisible&&!rainLook&&!carry&&!friendship;
    const quietLook=(replayLook||liveLook)&&(!(quietKind==='shelf'||inviting)||perch)
     ?ForestQuietSocial.glance(s,p,pos,fraction,s.settings.reducedMotion,replayLook?()=>true:quietInView):null;
    const visible=dialogue&&inView,watching=shoreWatch?.watching(p.id);
    const naturalLook=leaves?.glanceAt(interest,pos,s.settings.reducedMotion);
    const canWatch=shoreWatch&&inView&&p!==guest&&!nook&&!perch&&!rainLook&&!friendship&&!quietLook&&!playerGreeting&&
     !motion?.rainPair&&!motion?.rainSip&&!motion?.firstLife&&!motion?.hangout&&s.world?.lake?.boat?.rider!==p.id&&
     motion?.tick===s.worldTick&&leaves.free(p);
    if(canWatch){
     const still=!motion.distance&&lakeActivity;
     const walker=leaves.strolling(p)&&motion.distance>0&&['walk','slow'].includes(motion.kind);
     const isLooking=still&&leaf?.alpha>=.52&&leaf.y<dialogueViewY&&interest.distance<=.229;
     if(still||walker)watchActors.push({id:p.id,pos,still,walker,leaf:isLooking?leaf:null,watching:motion.lakeWatch});
    }
    const sharedLeaf=leafTalk&&leaf&&!rainLook&&!playerGreeting&&lakeActivity&&leaf.alpha>=.47&&interest.distance<.235&&leaf.y<dialogueViewY&&
     p.energy>=35&&!nook&&!perch&&!p.mounted&&s.world?.lake?.boat?.rider!==p.id&&!p.motion?.firstLife&&!p.wetRecovery&&!p.leafRecovery&&!Forest.Shelter.inside(s,p);
    const together=calmTalk&&!rainLook&&!(p.skill||p.skillHold||p.objectTask||p.shelterRequest||p.mounted||
     s.world?.lake?.boat?.rider===p.id)&&['walk','slow','idle','photo','rest','sniff'].includes(kind)
     ?friendship?.conversation:null;
    const leafCue=sharedLeaf&&!watching?{key:leaf.key,type:leaf.sprite.includes('green')?'green':leaf.sprite.split('-')[0]}:null;
    const sipping=motion?.kind==='drink'&&motion.water>0&&this.drinkContact(p);
    const eatingGobiSoil=motion?.nutrition>0&&(motion.meadowMeal||Forest.MeadowGobi.isPile(p.objectTask?.object));
    const think=visible&&!watching&&!quietLook&&!playerGreeting&&calmTalk&&p!==guest&&!rainLook&&!p.motion?.rainPair&&!(p.skill||p.skillHold||p.shelterRequest||
     p.mounted||perch||nook||p.wetRecovery||p.leafRecovery||s.world?.lake?.boat?.rider===p.id||Forest.Shelter.inside(s,p))
     ?talk.thoughtKind(eatingGobiSoil?'gobiMeal':sipping&&!motion.snowAt?(motion.springSnow?'snowSip':'sip'):kind,leafCue):null;
    const walks=kind==='walk'||kind==='slow'||kind==='hurry';
    const canGreet=visible&&!watching&&!quietLook&&!playerGreeting&&calmTalk&&p!==guest&&!nook&&!perch&&!rainLook&&!friendship&&
     !motion?.passageYield&&!motion?.passageWait&&
     !motion?.rainPair&&!motion?.rainSip&&!motion?.firstLife&&!p.skill&&!p.skillHold&&!p.shelterRequest&&!p.mounted&&
     !p.shelter?.facilityId&&!p.wetRecovery&&!p.leafRecovery&&s.world?.lake?.boat?.rider!==p.id;
    const stroll=p.stroll,task=p.objectTask;
    const pass=canGreet&&walks&&travel
     ?{...travel,busy:kind==='hurry'&&p.B<35,destination:motion?.toSpring?'spring':null,
       leisure:kind!=='hurry'&&!task&&!motion?.hangout&&!stroll?.lake&&!stroll?.puddle&&!stroll?.board&&!stroll?.ice}:null;
    const attentive=canGreet&&motion?.tick===s.worldTick&&!motion.distance&&['idle','rest','sniff','photo','bask'].includes(kind)?kind:null;
    if(visible&&p!==guest&&(watching||leafCue||together||think||pass||attentive||pairedIds?.includes(p.id))){
     const place=attentive&&(task?.arrived&&task.kind==='rest'?'object:'+task.object:
      stroll?.arrivedAt!=null&&(stroll.view||stroll.cool)?'shore':null);
     observers.push({pet:p,pos,look:leafCue,together,think,pass,attentive,place,walking:walks&&motion?.distance>0});
     this.dialogueAnchors.set(p.id,null);
    }
    const replyLook=visible&&(leafCue||together||pass||attentive)?dialogue.gaze(this.phase,p.id,leafCue,
     walks,s.settings.reducedMotion,together,pass,attentive):null;
    const followingLook=canWatch?shoreWatch.look(this.phase,p.id,pos,watchLeaves,s.settings.reducedMotion):null;
    const helpLook=playerGreeting?{kind:'player',side:0,amount:s.settings.reducedMotion?0:Math.sin(Math.PI*fraction)}:null;
    // A small bow and an answering bow within the existing idle second.
    const nodAge=friendship?.nod===2?fraction-.36:fraction;
    const pairLook=(interactions||this.inspector?.clip?.kind==='wall-walk')&&!carry&&friendship?.nod&&!s.settings.reducedMotion&&nodAge>0&&nodAge<.64?
     {side:friendship.face,amount:.9*Math.sin(Math.PI*nodAge/.64)}:null;
    const benchLook=interactions&&!carry&&!s.settings.reducedMotion&&strollPose?.glance;
    const otherLook=rainLook?{side:s.settings.reducedMotion?0:look.side,
     amount:s.settings.reducedMotion?0:lean*lean*(3-2*lean)*nod}:quietLook||pairLook||benchLook||helpLook||followingLook||replyLook||null;
    const atBank=s.mode==='game'&&!s.settings.reducedMotion&&!this.inspector&&!this.editing&&!carry&&p!==guest&&
     !nook&&!perch&&!friendship&&!p.mounted&&!p.skill&&!p.skillHold&&!p.objectTask&&!p.shelterRequest&&
     !Forest.Shelter.inside(s,p)&&s.world?.lake?.boat?.rider!==p.id&&
     !p.wetRecovery&&!p.leafRecovery&&!motion?.distance&&!motion?.rainPair&&!motion?.rainSip&&!motion?.firstLife&&
     paintKind==='rest'&&(stroll?.view||stroll?.cool)&&stroll.arrivedAt!=null&&
     overlapsView(view,pos.x,pos.y,pos.x,pos.y)&&!Forest.World.inWater(s,pos)&&Forest.World.waterD(pos.x,pos.y)<1.18;
    let little=this.littleGesture(s,p,pos,paintKind,placement,
     carry||p===guest||friendship||tapping||shakeAge!==null&&shakeAge>=0&&shakeAge<1.4||
     motion?.rainPair||motion?.firstLife||s.world?.lake?.boat?.rider===p.id,otherLook,fraction,springPetals,speaker);
    const free=!carry&&p!==guest&&!nook&&!perch&&!p.mounted&&!p.skill&&!p.skillHold&&
     !p.shelterRequest&&!p.shelter?.facilityId&&!p.wetRecovery&&!p.leafRecovery&&!friendship&&!tapping&&!rainLook&&
     shakeAge===null&&!motion?.rainSip&&!motion?.rainPair&&!motion?.firstLife&&!motion?.passageYield&&!motion?.passageWait&&
     s.world?.lake?.boat?.rider!==p.id;
    const rest=free&&!otherLook&&!motion?.distance&&!p.carriedLeaf&&['idle','rest','photo','moss'].includes(paintKind);
    const strolling=free&&!otherLook&&!p.objectTask&&!p.carriedLeaf&&!p.drinkCycle&&motion?.distance>0&&['walk','slow'].includes(motion.kind);
    if(rest&&mendReplay?.companion===p.id)little=this.mendResponse(s,p,pos,mendReplay,fraction);
    if(views&&free&&this.socialGestureOnScreen?.(p,pos))views.push({p,pos,kind:paintKind,little,rest,strolling});
    const sharedActive=cue&&age>=0&&free;
    if(sharedActive){
     if(p.id===cue.lead){
      if(cue.kind==='dico-yoyo'&&(little?.yoyo!=null||moment&&age<ForestMendingArt.YOYO_END)){
       const peer=s.individuals.find(q=>q.id===cue.friend);
       little={...little,yoyo:little?.yoyo??age,yoyoPeer:peer?Math.sign(peer.x-pos.x):0};
      }else if(participants&&paintKind==='litter'&&age<PETAL_PASS_END){
       participants.lead={p,pos};little={...little,passPetal:true};
      }
     }else if(p.id===cue.friend&&(moment||!otherLook)&&!little?.mended){
      const peer=s.individuals.find(q=>q.id===cue.lead),side=peer&&Math.sign(peer.x-pos.x)||1;
      if(cue.kind==='dico-yoyo'&&strolling){
       const react=softBeat(age,1.28,1.43,.14);
       if(!moment&&react>.5)this.sharedReacted=true;
       const strength=peer?Math.min(1,Math.abs(peer.x-pos.x)/.035):0;
       const amount=(.24*softBeat(age,.22,1.84,.34)+.38*react)*strength;
       little={...little,sharedLook:{kind:'yoyo-watch',side,amount,react}};
      }else if(participants&&rest&&age<PETAL_PASS_END){
       participants.friend={p,pos};
       const amount=.28*softBeat(age,.13,.99,.30),leaf=-side*.22*softBeat(age,.80,1.02,.14);
       little={...little,petal:undefined,sharedLook:{kind:'petal-pass',side,amount,leaf}};
      }
     }
    }
    const mendLook=little?.mended?{kind:'mend-thanks',side:little.mended.side,amount:little.mended.amount*.24}:null;
    const watchingMoment=little?.yoyo!=null||little?.sharedLook?.amount>0,observer=observers?.at(-1);
    if(watchingMoment&&observer?.pet===p)observer.think=null;
    const puddleLook=p.species==='bosong'&&free&&!otherLook&&(!little||little.petal!=null)&&
     !motion?.distance&&!p.carriedLeaf&&!p.drinkCycle&&
     ['idle','rest','photo','moss'].includes(paintKind)&&s.mode==='game'&&!this.inspector&&!this.editing&&!this.paused&&
     !s.settings.reducedMotion&&this.socialGestureOnScreen?.(p,pos)?this.puddleGuestLook(s,p,pos,time):null;
    const iceGlance=iceObserver&&{side:iceObserver.side,amount:.68*softBeat(this.phase-iceObserver.at,0,.62,.35),iceWitness:true};
    const butterflyLook=strolling&&!motion?.hangout&&butterfly?butterflyArt.glance(p,pos,butterfly):null;
    const cricketLook=sharedLive&&cricketSite&&inFrame(pos)&&(rest||strolling)&&!motion?.hangout?
     meadowSeasons?.cricketLook(cricketClock,s,p,pos,cricket?{...cricketSite,x:cricket.x}:cricketSite,time):null;
    const carpLook=sharedLive&&carpSite&&p!==guest&&inFrame(pos)&&['idle','walk','slow','rest'].includes(paintKind)&&
     !motion?.hangout&&!motion?.firstLife&&!motion?.rainPair&&!motion?.rainSip&&!friendship&&!nook&&!perch&&
     fishArt.glance(s,p,carpSite,pos,time);
    const gobiLook=gobiSide&&!s.settings.reducedMotion?{side:gobiSide,amount:.64*softBeat(time-gobiWatch.since,0,2,.45)}:null;
    const stairAge=stairPeer?time-stairPair.since-(p===stairPair.guest ? .5 : 0):0;
    const stairLook=stairPeer&&!s.settings.reducedMotion&&stairAge>=0&&stairAge<1.1?
     {side:Math.sign(stairPeer.x-pos.x),amount:.59*softBeat(stairAge,0,.72,.28)}:null;
    const chime=sharedLive&&!s.settings.reducedMotion&&!p.skill&&!p.shelterRequest&&Forest.BambooDecor.chimeLook(s,p);
    const chimeGlance=chime&&{side:Math.sign(chime.x-pos.x),amount:.68*softBeat(time-chime.tick,0,1.8,.4)};
    const bankLook=sharedLive&&creekSeat&&decorPose?.lift&&!s.settings.reducedMotion&&creek.kingfisherGlance(pos,creekVisible);
    const skyLook=motion?.sky&&motion.tick===s.worldTick&&!s.settings.reducedMotion&&
     !carry&&!this.inspector&&!this.editing&&!friendship&&!nook&&!perch&&
     ForestEffects.skyLook(Forest.World.lakeSky(s),motion.sky,pos,fraction);
    const flowerLook=this.pathWing?.flight.id===p.id&&rest&&!playerGreeting&&this.pathWing.look;
    const firstLook=little?.sharedLook||mendLook||iceGlance||gobiLook||stairLook||chimeGlance||bankLook||this.fishGlance(p,pos,atBank,otherLook||carpLook)||
     otherLook||flowerLook||skyLook||carpLook||puddleLook||naturalLook||butterflyLook||cricketLook||
     (sharedLive&&free&&!motion?.hangout&&!motion?.distance&&['idle','rest','photo'].includes(paintKind)&&globalThis.ForestRegionalArt?.creek?.look(this,p,pos));
    const antLook=this.antCarrierLook(s,p,pos,time,!firstLook&&!little&&sharedLive&&!s.settings.reducedMotion&&free&&
     (strolling||rest)&&!motion?.hangout&&!motion?.firstLife&&!p.drinkCycle);
    const glance=little?.yoyo!=null?null:firstLook||antLook||
     (lightLook?.id===p.id&&!carry&&!little&&!friendship&&['idle','rest','sniff','photo'].includes(paintKind)&&lightLook)||
     (hedgehog&&sharedLive&&rest&&!little&&!p.objectTask&&!motion?.hangout&&!s.settings.reducedMotion&&inFrame(pos)&&inFrame(hedgehog)?
      globalThis.ForestRegionalArt?.south?.look(pos,hedgehog,time-hedgeVisit.at):null)||
     // 바탕화면에서는 쉬던 친구만, 게임의 따라보기에서는 산책 중인 친구도 잠깐 돌아본다.
     ((rest||this.followFrame&&strolling)&&!little&&this.extraLook?.(p,pos))||
     (this.natureTaps&&sharedLive&&(rest||strolling)&&!little&&!p.objectTask&&!p.drinkCycle&&
      !motion?.hangout&&this.natureLook(pos))||null;
    const meadowSeat=strollPose?.meadow?p.stroll.arrivedAt:
     motion?.quietSeat&&quietKind==='meadow'?motion.quietLook.tick:null;
    if(winter&&paintKind==='rest'&&meadowSeat!=null&&p!==guest&&!carry&&!this.inspector&&!this.editing&&!this.paused&&!this.onRock(pos))
     this.footprint(p.id+':meadow-seat:'+meadowSeat,pos,p,undefined,true);
    const snowyWalk=winter&&!s.settings.reducedMotion&&!this.inspector&&!this.editing&&!this.paused&&
     s.mode==='game'&&!carry&&!nook&&!perch&&!creviceExit&&motion?.tick===s.worldTick&&motion.distance>0&&
     ['walk','slow'].includes(motion.kind)&&!p.stroll?.ice&&!p.stroll?.board&&!p.stroll?.puddle&&!p.stroll?.perch&&
     !p.stroll?.shelf&&!Forest.Shelter.inside(s,p)&&!Forest.World.inWater(s,pos)&&!Forest.World.onIce(s,pos);
    const walkFree=snowyWalk&&free&&!little&&!otherLook&&p.action==='wander'&&!p.objectTask&&!p.drinkCycle&&
     !p.carriedLeaf&&!p.warmVisit&&!p.stroll?.heat&&!motion?.hangout&&s.weather.wind<50&&this.socialGestureOnScreen?.(p,pos);
    let tracks=snowyWalk?this.winterTread(s,p,pos,routeFraction,walkFree):null;
    if(snowReplay?.actor===p.id&&snowReplay.tick===s.worldTick&&!s.settings.reducedMotion){
     const progress=Math.min(1,routeFraction/snowReplay.duration);
     tracks=this.snowTreadPose(p,pos,progress,snowReplay.contacts,snowReplay.marks,Math.floor(progress*2+.5)-1);
    }
    const groundPos=tracks?.pos??pos;
    const lift=decorPose?.lift?(p.stroll.arrivedAt===s.worldTick&&!s.settings.reducedMotion?
     decorPose.lift*gentle((routeFraction-.50)/.50):decorPose.lift):
     !s.settings.reducedMotion&&motion?.decorStepOff?motion.decorStepOff*(1-gentle(routeFraction)):0;
    const paintPos=lift?{...groundPos,y:groundPos.y-lift}:groundPos;
    if(creekFrame&&sharedLive&&free&&!motion?.distance&&!motion?.hangout&&!carry&&['idle','rest','photo'].includes(paintKind))
     globalThis.ForestRegionalArt?.creek?.perch(this,p,paintPos,glance);
    if(tracks?.amount>0)little={...little,snowStep:tracks};
    if(spray?.hit?.id===p.id)little={...little,sprayHit:spray.hit};
    const iceGlide=!carry&&kind!=='land'&&!this.editing?this.iceGlidePose(s,p,paintPos,routeFraction):null;
    if(iceGlide){little={...little,iceGlide};this.iceShavings(c,p,paintPos,iceGlide);}
    const quietDrip=!little||little.petal!=null&&!little.sharedLook&&!little.snowStep&&!little.mended;
    const dripWalk=travel&&!p.objectTask&&(paintKind==='walk'||paintKind==='slow');
    const calmRest=!p.objectTask||p.objectTask.arrived&&['rest','moss'].includes(p.objectTask.kind);
    const dripRest=calmRest&&!motion?.distance&&['idle','rest','photo','moss'].includes(paintKind);
    const canDrip=dripPeople&&free&&quietDrip&&!playerGreeting&&!p.drinkCycle&&!p.carriedLeaf&&
     !p.warmVisit&&!stroll?.heat&&!motion?.hangout&&!nook&&!creviceExit&&
     (dripWalk||dripRest)&&this.socialGestureOnScreen?.(p,pos);
    if(canDrip){
     const size=48*paintGrowth(p),span=this.petSize(p),[cx,cy]=ForestFriendDialogue.crown(p.species);
     const face=p.species==='dico'&&p.visualStage>=2?1:dripRest&&glance?.side||this.facing[p.id]||1;
     const x=paintPos.x*w+cx*size*face,feet=paintPos.y*h;
     dripPeople.push({id:p.id,x,feet,y:feet+(cy+.13)*size,rx:span*.27,ry:span*.17,
      walk:dripWalk?(travelDx||travel.dy||1):0});
     const shadeDrop=drips.reaction(this.shadeDripClock,p.id,x);
     if(shadeDrop)little={...little,petal:undefined,shadeDrop};
    }
    if(nook&&nookTuck===1&&!creviceExit)little={...little,creviceSeat:true};
    if(stairPeer)little={...little,stairSeat:true};
    const shelfSway=perch?.back&&!s.settings.reducedMotion
     ?quietLook&&(quietLook.kind==='shelf'||quietLook.kind==='shelf-invite')?quietLook.side*quietLook.amount:
      shelfReplay?0:Forest.Objects.shelfGreeting(s,p):0;
   let firstPhoto=false;
   if(firstPhotoActor===p.id&&!carry&&!perch){
    const sipping=paintKind==='drink'&&motion?.water>0&&this.drinkContact(p)&&(s.settings.reducedMotion||fraction>=.52);
    const late=s.worldTick>=145&&!nook&&['rest','groom','walk','slow','idle','photo'].includes(paintKind);
    if(sipping||late){
     const y=paintPos.y-this.petSize(p)*.42/h;
     const subject=this.camera.screen({x:paintPos.x,y}),spring=sipping&&Forest.Objects.patch(s,p.target);
     const screen=spring?this.camera.screen({x:(paintPos.x+spring.x)/2,y}):subject;
     firstPhoto=subject.x>12&&subject.x<this.vw-12&&subject.y>12&&subject.y<this.dialogueScreenHeight-12;
     if(firstPhoto)(this.habitatFrames??=[]).push({id:Forest.World.FIRST_PHOTO,location:pos,screen});
    }
   }
   const showSplash=!carry&&splashAge!==null&&!springPlay?.frozen&&
    (!s.settings.reducedMotion||tapping&&(!singleTap||splashAge>=.30));
   if(nature&&!moment&&p!==guest){
    if(showSplash)for(const [at] of beats)if(splashAge>=at&&splashAge-at<.42)
     nature.wetContact(this,s,p,time-splashAge+at,splashPool,springPlay);
    if(!nook&&!carry&&!perch&&!lift&&!creviceExit)nature.wetWalk(this,s,p,routeFraction);
   }
   // 1.3.201: 화면 밖 친구는 판단·소리·터치 판정만 돌리고 그리지 않는다(화면에 없어도 한 명에 예순 번쯤 그리고 있었다)
   const shown=carry||overlapsView(view,pos.x-.45,pos.y-.7,pos.x+.45,pos.y+.35),screenInk=this.ctx;
   if(!shown)this.ctx=this.unseenInk(c);
   if(showSplash)this.rainSplash(pos,this.petSize(p),splashAge,s.settings.reducedMotion,beats,splashPool,bank,false,springPlay,waterStyle,'surface');
   if(!carry&&nook)this.nookClip(nook,1);
   if(!carry&&!this.recording&&!firstPhoto&&this.selected===p.id)this.selectionRing(p,pos,phase);
    if(!carry){
     const width=seatMotion?.width??1;
     if(width!==1){c.save();c.translate(pos.x*w,0);c.scale(width,1);c.translate(-pos.x*w,0);}
     if(!(seatMotion?.rear&&this.shelfBack(p,pos,shelfSway*seatMotion.sit,seatMotion.sit,seatMotion.leafSway))){
      if(seatMotion)little={...little,shelfSit:seatMotion.sit,shelfLeaf:seatMotion.leafSway};
      if(placement.thatch)little={...little,thatchSit:placement.thatch.sit};
      if(shown&&entry)entry.draw((q,pose,look)=>this.pet(p,q,pose,phase,night,false,0,false,null,null,look));
      else this.pet(p,paintPos,paintKind,phase,night,kind==='held',sphagnum,false,footfall,shakeAge,glance,little);
      const frond=motion?.tick===s.worldTick&&motion.meadowLeaf;
      if(frond&&!(frond.phase==='drop'&&(s.settings.reducedMotion||fraction>=.70))){
       const carrySide=Math.sign((frond.to??frond.leaf).x-paintPos.x)||this.facing[p.id]||1;
       const size=this.petSize(p),x=paintPos.x*w+carrySide*size*.39,y=paintPos.y*h-size*.29;
       const ground=frond.leaf??frond.to;
       const u=frond.phase==='gather'&&!s.settings.reducedMotion?gentle((time-frond.at)/1.65):
        frond.phase==='drop'?1-gentle((fraction-.35)/.35):1;
       this.paintOldMeadowLeaf(c,ground.x*w+(x-ground.x*w)*u,ground.y*h+(y-ground.y*h)*u,size*.26,carrySide*.39);
      }
     }
     if(width!==1)c.restore();
    }
   const liveMarkers=!carry&&s.mode==='game'&&motion?.tick===s.worldTick&&s.worldTick>(this.silentTick??-1);
   const snowShed=liveMarkers&&!this.inspector&&!this.editing&&kind!=='held'&&p.snowShedTick===s.worldTick;
   if(!carry){
    this.leafNeighbours(p,paintPos,phase);
    if(snowShed)this.shakeSnow(s,paintPos,p,fraction);
    if(nook){this.pickClip=null;this.ctx.restore();}
     this.interaction(p,pos,paintKind,phase,tapping||lead&&singleTap||!!springPlay);
     if(showSplash&&!s.settings.reducedMotion)this.rainSplash(pos,this.petSize(p),splashAge,false,beats,splashPool,bank,false,springPlay,waterStyle,'spray');
     if(shakeAge!==null)this.shakeRain(pos,p,shakeAge);
    if(p.species==='madi'&&p.skill?.k==='climate'&&p.skill.phase==='do')this.madiHelp(p,pos,fraction);
    this.shelterFront(p,pos);
   }
   // stones in front of this friend are drawn again over it; when that redraws the sun rock (a friend passing behind
   // it), friends already resting on the rock are drawn again on top, so the rock never covers them (0.6.31)
   const shownAt=this.display[p.id]||pos;
   if(!carry)for(const z of crevices)if(z.id!==nook&&z.y>depth&&Math.abs(z.x-shownAt.x)<.22&&
    !(p===guest&&shownAt!==pos&&visitor.origin===z.id))this.terrain(z,true);
   this.ctx=screenInk;
   if(shown&&!carry&&stillLayers?.length){
    const size=this.petSize(p);
    this.repaintInFront(c,stillLayers,depth,shownAt.x-size*.62/w,shownAt.y-size*1.15/h,shownAt.x+size*.62/w,shownAt.y+.03,w,h);
   }
   const b=document.querySelector('[data-pet="'+p.id+'"]');if(b){const point=this.camera.screen(shownAt),size=this.petSize(p)*this.camera.scale;b.style.left=point.x+'px';b.style.top=point.y+'px';b.style.width=Math.max(48,size*.8)+'px';b.style.height=Math.max(48,size*.9)+'px';b.hidden=carry||point.x<0||point.x>this.vw||point.y<0||point.y>this.vh;}
   if(liveMarkers){const id=p.id+':'+s.worldTick;
    if(p.skill?.brook&&!this.inspector&&!this.editing){
     const age=s.worldTick+fraction-p.skill.at;
     if(p.skill.phase==='rake'&&age<1.3&&brookPush(age,W.creekClue(s)?.sweeps)>0)this.onMarker?.(p.id+':sweep:'+p.skill.at,'groom',p.id);
     if(p.skill.phase==='look'&&age>=1.06&&age<1.45)this.onMarker?.(p.id+':drip:'+p.skill.at,'creekDip',p.id);
    }
    if(p.objectContact?.tick===s.worldTick&&!this.inspector)this.onMarker?.(p.objectContact.id,p.objectContact.cue,p.id);
    if(this.drinkContact(p)&&motion.water>0&&!motion.springSnow){
     if(springPlay&&splashAge>=2.37&&splashAge<2.85){
      const cycle=springPlay.cycle;
      this.onMarker?.('spring-sip:'+p.id+':'+(p.objectTask.serial??p.objectTask.since)+':'+cycle,'drink',p.id);
     }else if(!springPlay&&fraction>=Math.max(.55,motion.duration||0))this.onMarker?.(motion.contact||id+':water','drink',p.id);
    }
    if(p.species==='neolbi'&&fraction>=.55&&(p.motion?.kind==='umbrella'||p.motion?.kind==='shade')&&s.events.some(e=>e.type==='protect'&&e.individual===p.id&&s.worldTick-e.tick===1))this.onMarker?.('protect:'+p.id+':'+s.worldTick,'groom',p.id);
    if(snowShed&&fraction>=SNOW_SHED_AT)this.onMarker?.(id+':snow','snowShake'+(1+s.worldTick%3),p.id);
    if(kind==='groom'&&ForestRig.pose(kind,phase).reach>.7&&fraction>=.5&&s.worldTick%3===0)this.onMarker?.(id+':groom','groom',p.id);
    if(motion.distance>0&&routeFraction<(motion.passageYield?motion.duration:1)&&!(nook&&creviceExit)){const step=tracks?.contact??Math.floor(routeFraction*(kind==='run'?4:2));const patch=s.patches.find(z=>Forest.dist(z,pos)<.10);const cal=this.cal(),se=cal?(cal.blend<.5?cal.prev:cal.id):null,indoor=!!Forest.Shelter?.inside?.(s,p),hard=['rock','crevice'].includes(type(patch))||patch?.id==='shelter'||indoor;
     // 0.8.1: in winter every step outdoors crunches snow and leaves a footprint that fades; in autumn steps rustle fallen leaves
     const cue=(se==='winter'&&!hard)||(patch?.snowWater||0)>.01?'snowStep'+(1+(s.worldTick+step)%3):['rock','crevice'].includes(type(patch))?'stone':patch?.id==='shelter'?'wood':(se==='autumn'&&!hard)||['litter','moss','shade'].includes(type(patch))?'leaf':'soil';if(step>=0)this.onMarker?.(id+':foot:'+step,cue,p.id);
     if(se==='winter'&&!hard&&!tracks&&!this.inspector&&!this.editing&&!this.paused&&
        !Forest.World.inWater(s,pos)&&!Forest.World.onIce(s,pos)&&!Forest.World.inStream(s,pos))this.footprint(id+':foot:'+step,pos,p);}
   }
  }
  for(const wing of this.flowerWings)globalThis.ForestMeadowButterfly.paint(c,wing,w,h,this.assets.meadowButterfly);
  if(this.pathWing)nature.paintVisit(this,globalThis.ForestMeadowButterfly);
  if(spray)nature.paintSpray(c,spray);
  if(participants?.lead&&participants.friend){
   this.sharedPetal(c,participants.lead,participants.friend,age);
   if(!moment&&age>=.95&&age<1.48)this.sharedReacted=true;
  }
  if(views)this.sharedFrame(s,views,time,springPetals&&s.weather.wind<30);
  const joined=shoreWatch?.update(this.phase,s.worldTick,watchActors,watchLeaves,!!pairedIds||dialogue?.inActivity());
  if(joined)dialogue?.watchedTogether(this.phase,joined.lead,joined.other);
  if(dialogue){
   const rain=pairedIds?{ids:pairedIds,key:JSON.stringify([rainScene.rainEnd,rainScene.started,...pairedIds]),
    lead:s.worldTick-rainScene.started+fraction>=rainGesture(rainScene.pet).tap,
    reply:rainScene.replyAt!==null&&s.worldTick-rainScene.replyAt+fraction>=rainGesture(rainScene.companion).tap}:null;
   const talkers=shoreWatch?observers.filter(v=>!shoreWatch.reserves(v.pet.id)):observers;
   const recallAt=recallShelves?.length?(a,b,expected)=>talk.shelfRecall(s,recallShelves,a,b,expected):null;
   this.dialogueSpeech=dialogue.advance(this.phase,talkers,rain,true,(p,q)=>Forest.Objects.affinityTotal(s,p,q),s.settings.reducedMotion,recallAt)
    ??shoreWatch?.speech(this.phase,id=>dialogue.watchWord(s.individuals.find(p=>p.id===id)));
   const talked=dialogue.finished();
   if(talked)for(const [first,second] of talked)this.onConversation?.(first,second);
  }
  const touched=dripPeople?drips.brush(this.shadeDripClock,dripFrame,dripPeople):null;
  if(touched)drips.contacts(c,touched.contacts);
  if(this.mending)for(const [id,fx] of this.mending.actors){
   ForestMendingArt.front(c,fx);
   if(fx.hand)this.observeJournal('mending-spider',this.display[id],this.petSize(s.individuals.find(p=>p.id===id))*.45);
  }
  if(snowPlay&&snowPlay.phase!=='figure'&&!this.carry){
   const players=snowPlay.ids.map(id=>{
    const p=s.individuals.find(q=>q.id===id),pos=this.display[id];
    return pos&&{x:pos.x*w,y:pos.y*h,size:this.petSize(p),face:this.facing?.[id]||1};
   });
   ForestEffects.snowGame(c,snowPlay,w,h,s.worldTick-snowPlay.start+fraction,players,s.settings.reducedMotion);
  }
  vegetationBefore(Number.MAX_VALUE);
  if(creekFrame)globalThis.ForestRegionalArt?.creek?.over(this,c,w,h,s,view);
  if(canopyDrops.air.length){
   c.save();
   for(const d of canopyDrops.air){
    if(d.forming<.10)continue;
    c.globalAlpha=d.alpha*d.forming*.85;
    c.fillStyle='#81a6a6';c.beginPath();c.ellipse(d.x,d.y,.67+d.forming*.43,d.running?1.8:1.15,0,0,Math.PI*2);c.fill();
    c.fillStyle='#edf7e7';c.beginPath();c.ellipse(d.x-.27,d.y-.45,.32,.56,0,0,Math.PI*2);c.fill();
   }
   c.restore();
  }
  // The rest of the shade still sits above nearby visitors and their umbrellas.
  for(const pass of this.hoodPasses)this.paintHood(c,pass);
  vegetationBefore(Infinity);
  if(!this.forestView)this.fieldUI?.hints(c,w,h);
  drips?.air(c,dripFrame.air.filter(drop=>!paintedDrops.has(drop.shade)));
  if(touched)drips.air(c,touched.air.filter(drop=>!paintedDrops.has(drop.shade)));
  if(this.natureTaps)this.paintTapAir(c,w,h);
  globalThis.ForestRegionalArt?.south?.air(this,c,w,h,s,cal,view,trees);
  globalThis.ForestSeasonalLight?.air(this,c,w,h,s,cal,view);
  this.drawMist(c,w,h,phase);
  if(this.carry){const q=this.carry.result||this.carry.origin,p=q.ok?q:(this.carry.pointerPoint||this.carry.origin);c.strokeStyle=q.ok?'#638361':'#b56950';c.fillStyle=q.ok?'#91ab7926':'#b5695026';c.lineWidth=2;c.setLineDash([4,3]);c.beginPath();c.ellipse(p.x*w,p.y*h,22,8,0,0,Math.PI*2);c.fill();c.stroke();c.setLineDash([]);}
  if(this.carry?.mode==='drag'){const pet=s.individuals.find(p=>p.id===this.carry.id);if(pet)this.pet(pet,this.carry.hover,'held',phase,night,true);}
  if(this.moduleBatch){
   this.drawModuleGuides(c,w,h,this.moduleBatch);
  }else if(this.decorRestoreBatch){
   this.drawPebbleBatch(c,w,h,this.decorRestoreBatch);
  }else if(restore){
   if(terrainRestore&&!inGrove(restore))paintRestore();
   this.drawEditMarker(c,restore,restore.valid);
  }else if(this.shopPreview){
   this.drawEditMarker(c,this.shopPreview.point,this.shopPreview.valid);
  }else if(this.editing&&!this.brookDraft){
   const p=this.editorItems().find(item=>item.id===this.selectedPatch);
   if(p){
    this.drawEditMarker(c,p);
    const x=p.x*w,y=p.y*h,rx=26/this.camera.scale,ry=8/this.camera.scale;
    this.rememberPick(c,'patch',p.id,[x-rx,y-ry,2*rx,2*ry],ctx=>{
     ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,2*Math.PI);ctx.fill();
    });
   }
  }else if(this.facilityPreview)this.drawShelterEditLabels(c);
  const creekConflict=this.streamPreview?.comparing?null:this.streamPreview?.pathConflict??this.creekPlacementConflict;
  if(creekConflict)this.drawEditMarker(c,creekConflict,false);
  if(this.destinationMark){
   // 1.3.106 (user: "가끔 먹선 동그라미 안 뜰 때, 특히 게임 켜고 처음"): phase는 월드를 그릴 때만 흐른다.
   // 도감에 머무는 동안 멈춰 있다가 돌아오면 한 번에 뛰어서, 세워 둔 시한을 이미 지나 있었다.
   // 그래서 시한은 이 표식을 처음 그리는 프레임에 센다.
   this.destinationMark.until??=this.phase+3;
   if(this.phase>=this.destinationMark.until)this.destinationMark=null;
   else if(!this.inspector&&!this.editing&&!this.streamPreview?.active)
    this.drawLookMarker(c,this.destinationMark.point,1-(this.destinationMark.until-this.phase)/3);
  }
  this.paintSporeReleases(c,s);
  this.drawBambooAir(c,w,h,s,view);
  this.drawSilverAir(c,w,h,s,view);
  this.classicWind(c,base,w,h,s,cal);
  const trail=s.firstDay?.trail?.discovery;
  if(trail?.leafSite&&s.worldTick-trail.grassRest<12)globalThis.ForestFirstMorning?.bambooLeaf(this,c,s,trail);
  this.petalsFromBranch(c,base);this.shelterDebug();c.restore();
  ForestEffects.rain(c,s,this.vw,this.vh,phase);
  ForestEffects.snowfall(c,s,this.vw,this.vh,phase);
  if(this.firstMorning)globalThis.ForestFirstMorning?.foreground(this,c,s);
 }
}
