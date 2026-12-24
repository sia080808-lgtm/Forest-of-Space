(function(root,factory){
 const api=typeof module==='object'
  ?factory(require('./world.js'),require('./environment.js'),require('./spatial.js'),require('./shelter.js'),require('./lake-leaves.js'))
  :factory(root.ForestWorld,root.ForestEnvironment,root.ForestSpace,root.ForestShelter,root.ForestLakeLeaves);
 if(typeof module==='object')module.exports=api;else root.ForestLakeFish=api;
})(globalThis,function(World,Env,Space,Shelter,Leaves){
'use strict';
const TAU=2*Math.PI, LAP=120, LAND=.88, END=10;
const clamp=x=>Math.max(0,Math.min(1,x));
const ease=x=>{const u=clamp(x);return u*u*(3-2*u);};
const {cx,cy,ru,rv}=World.LAKE;
const DIVE_CYCLE=100;
const CARP_BITE_TIME=.62;
const join=(a,b,u)=>a+(b-a)*u;
const cycleTime=(time,length)=>((time%length)+length)%length;
const effects=()=>typeof module==='object'?require('./world-effects.js'):globalThis.ForestEffects;
const DIVES={
 // Both scheduled leaps land outside the dive windows.
 carp:{starts:[30,34,38],down:3.8,hold:7.2,up:4.2,inward:.22,breaths:[.85,4.5]},
 catfish:{starts:[63,69,65],down:4.6,hold:10.8,up:4.8,breaths:[1.3,6.8]}
};

function forage(time){
 // Slow the clock around the feeding patch, clear of both the dives and the splash approaches.
 const u=(cycleTime(time,DIVE_CYCLE)-54)/20;
 if(u<=0||u>=1)return {strength:0,delay:0,progress:0};
 const bell=Math.sin(Math.PI*u)**2;
 return {strength:bell**3,delay:2.9*Math.sin(TAU*u)*bell,progress:u};
}

function carpRoute(time,jumpAt){
 const grazing=forage(time),a=cycleTime(time+grazing.delay,LAP)/LAP*TAU+Math.PI/2;
 const u=jumpAt==null?-1:time-jumpAt;
 const gain=u<LAND?.19*ease(u/LAND):.19*(1-ease((u-LAND)/(END-LAND)));
 const direction=a+gain,vertical=Math.sin(direction);
 const reach=(vertical>0?.76+.125*vertical*vertical:.76)-.11*grazing.strength;
 return {x:cx+ru*(.75-.10*grazing.strength)*Math.cos(direction),y:cy+rv*(reach*vertical+.037*Math.sin(direction*2))};
}

const BEDS=[carpRoute(64),carpRoute(364)];
const BENTHOS_REGROWTH=180;

// Local, submerged shelter on the reed side. At night the search reaches more of the lake bed.
const CAT_HOME=[-.68,-.24];
// Use the same turn direction for both paths so heading blends through dusk and pauses.
const CAT_DAY=[
 [0,...CAT_HOME,0],[30,...CAT_HOME,0],[37,...CAT_HOME,.74],[53,-.43,-.02,.85],
 [71,-.30,.17,1.27],[84,-.42,.22,3.62],[96,...CAT_HOME,4.36],[100,...CAT_HOME,TAU]
];
const CAT_NIGHT=[
 [0,...CAT_HOME,0],[12,...CAT_HOME,-.42],[33,-.19,-.36,.10],[55,.26,-.20,1.21],
 [69,.28,.34,2.62],[85,-.12,.49,3.55],[96,-.54,.09,4.50],[100,...CAT_HOME,TAU]
];
function nightActivity(time){
 const t=cycleTime(time,Env.DAY_SECONDS),{dusk,night,dawn}=Env.TIME_START;
 return ease((t-dusk)/(night-dusk))*ease((Env.DAY_SECONDS-t)/(Env.DAY_SECONDS-dawn));
}

function trail(phase,stops){
 const i=stops.findIndex(stop=>stop[0]>phase),a=stops[i-1],b=stops[i];
 const u=ease((phase-a[0])/(b[0]-a[0]));
 return [join(a[1],b[1],u),join(a[2],b[2],u),join(a[3],b[3],u)];
}

function catRoute(time){
 const phase=cycleTime(time,DIVE_CYCLE),active=nightActivity(time);
 const day=trail(phase,CAT_DAY),night=trail(phase,CAT_NIGHT);
 return {x:cx+ru*(join(day[0],night[0],active)+.007*Math.sin(time*.16)),
  y:cy+rv*(join(day[1],night[1],active)+.009*Math.cos(time*.12)),
  heading:join(day[2],night[2],active)+.055*Math.sin(time*.21)};
}

function catDepth(time){
 const phase=cycleTime(time,DIVE_CYCLE);
 const firstLook=ease((phase-46)/7)*ease((65-phase)/3);
 const lastLook=ease((phase-83)/4)*ease((100-phase)/3);
 const shelter=.72-.55*Math.max(firstLook,lastLook);
 return join(shelter,.32,nightActivity(time));
}

function calm(s){
 return s.mode==='game'&&World.liquidLake(s)&&!s.environment.storm&&s.weather.wind<30&&
  ['sun','cloud'].includes(s.weather.kind)&&Env.precipitation(s,'rain')+Env.precipitation(s,'snow')<.04;
}

const RIPPLE_ASPECT=.60,RIPPLE_Y=576/360/RIPPLE_ASPECT,RIPPLE_SPEED=.11,RIPPLE_START=.24;
const rippleDistance=(a,b)=>Math.hypot(a.x-b.x,(a.y-b.y)*RIPPLE_Y);
function reedContact(from,reed){
 if(World.waterD(reed.x,reed.y)<.994)return reed;
 let lo=0,hi=1;
 for(let i=0;i<12;i++){
  const u=(lo+hi)/2;
  if(World.waterD(join(from.x,reed.x,u),join(from.y,reed.y,u))<.994)lo=u;
  else hi=u;
 }
 return {x:join(from.x,reed.x,lo),y:join(from.y,reed.y,lo)};
}
function setReedWave(s,lake){
 if(lake.carpReedWave)return;
 const from=landing(s);
 if(!from)return;
 let target=null,distance=.46;
 for(const r of World.Reeds.mature(s)){
  const d=rippleDistance(from,r);
  if(d<distance){target=r;distance=d;}
 }
 if(target)lake.carpReedWave={id:target.id,x:target.x,y:target.y};
}
function reedWave(s,time,from){
 const saved=s.world.lake?.carpReedWave;
 if(!saved||!from)return null;
 const host=World.Reeds.at(s,saved.id);
 if(!host||host.x!==saved.x||host.y!==saved.y)return null;
 const age=time-from.at;
 if(age<RIPPLE_START)return null;
 const to=reedContact(from,host),distance=rippleDistance(from,to);
 const arrival=from.at+RIPPLE_START+distance/RIPPLE_SPEED,contact=time-arrival;
 if(contact>=1.9)return null;
 const brush=contact<0?0:-(Math.sign(host.x-from.x)||1)*Math.sin(contact*6.3)*Math.exp(-contact*2.4)*.15;
 return {from,to,host:host.id,age,arrival,contact,brush};
}

const MOON_CROSS=9,MOON_LENGTH=20,MOON_THRESHOLD=.37,MOON_LAST_PASS=1024;
const activeMoon=(lake,t)=>lake.catfishMoonPass&&t>=lake.catfishMoonPass.at&&t<lake.catfishMoonPass.at+MOON_LENGTH;
function clearRoute(a,b){
 for(let i=1;i<=8;i++)if(World.waterD(join(a.x,b.x,i/8),join(a.y,b.y,i/8))>=.98)return false;
 return true;
}
function alivePad(s,pad){
 const stage=World.lilyStage(s,pad);
 return stage&&stage!=='sink'&&stage!=='wither';
}
function findRefuge(s,lake,moon){
 const pads=(lake.lilies||[]).filter(p=>alivePad(s,p));
 let best=null,nearest=Infinity;
 for(const school of lake.life||[]){
  if(school.kind!=='medaka')continue;
  const nearMoon=World.waterDistance2(school,moon);
  if(nearMoon>.34**2)continue;
  for(const pad of pads){
   const leg=World.waterDistance2(school,pad),score=nearMoon+leg;
   if(leg<.045**2||leg>.32**2||score>=nearest||!clearRoute(school,pad))continue;
   best={school:school.id,pad:pad.id};nearest=score;
  }
 }
 return best;
}
function setMoonPass(s,lake,t,day){
 if(t%DIVE_CYCLE!==24||Env.dayTime(s)<648||Env.dayTime(s)>1100||
  Math.floor((lake.catfishMoonPass?.at??-1200)/Env.DAY_SECONDS)===day||
  t-(lake.catfishMeal?.tick??-Infinity)<3||!calm(s))return;
 const lights=effects();
 if(lights.lakeLightProfile(s).moon<MOON_THRESHOLD)return;
 const refuge=findRefuge(s,lake,lights.moonReflection(World.LAKE));
 // Give a nearby school time to meet a living pad before scheduling the quiet solo pass.
 if(!refuge&&Env.dayTime(s)<MOON_LAST_PASS)return;
 lake.catfishMoonPass=refuge?{at:t,refuge}:{at:t};
}
function moonRoute(time,pass,origin,goal){
 const age=time-pass.at,route=catRoute(time);
 const bend=ease(age/MOON_CROSS)*ease((MOON_LENGTH-age)/(MOON_LENGTH-MOON_CROSS));
 return {x:route.x+(goal.x-origin.x)*bend,y:route.y+(goal.y-origin.y)*bend};
}
function moonFrame(s,time,cat){
 const lake=s.world.lake;
 if(!lake||!activeMoon(lake,time))return null;
 const pass=lake.catfishMoonPass,age=time-pass.at,lights=effects();
 const moon=lights.moonReflection(World.LAKE),center=catRoute(pass.at+MOON_CROSS);
 const target=moonRoute(time,pass,center,moon);
 const ahead=moonRoute(time+2,pass,center,moon),back=moonRoute(time-2,pass,center,moon);
 const heading=Math.atan2((ahead.y-back.y)*1.6,ahead.x-back.x),turn=heading-cat.heading;
 cat.x=target.x;cat.y=target.y;
 cat.heading+=Math.atan2(Math.sin(turn),Math.cos(turn))*ease(age/4)*ease((MOON_LENGTH-age)/4);
 const distance=Math.hypot((cat.x-moon.x)*360,(cat.y-moon.y)*576);
 const light=lights.lakeLightProfile(s).moon;
 const glow=ease(1-distance/72)*light;
 cat.depth=join(cat.depth,.14,glow);
 cat.alpha=Math.min(1,cat.alpha+.37*glow);
 cat.moonGlow=glow;
 const wake=ease((age-2.5)/3)*ease((17-age)/3)*light;
 const saved=pass.refuge;
 const pad=saved&&lake.lilies?.find(p=>p.id===saved.pad&&alivePad(s,p));
 const pull=ease((age-4.5)/3.1)*ease((18-age)/4.5);
 const refuge=pad&&pull>0?{school:saved.school,pad,pull,returning:age>13.5}:null;
 return {wake,refuge};
}

function feed(s,lake,hunting,event){
 const t=s.worldTick,L=lake.life||[];
 if(!lake.benthos)lake.benthos=[World.BENTHOS_CAPACITY,World.BENTHOS_CAPACITY];
 if(t%BENTHOS_REGROWTH===0)for(let i=0;i<BEDS.length;i++)lake.benthos[i]=Math.min(World.BENTHOS_CAPACITY,lake.benthos[i]+1);
 if(t%DIVE_CYCLE===64&&lake.carpMeal?.tick!==t&&lake.carpJumpAt==null){
  const p=carpRoute(t),bed=BEDS.findIndex(q=>World.waterDistance2(p,q)<.11**2);
  const larvae=Math.floor(t/DIVE_CYCLE)%3===2?L.filter(o=>o.kind==='larva'):[];
  const nearby=larvae.length>=6?larvae.filter(o=>t-o.born>=30&&World.waterDistance2(p,o)<.18**2):[];
  if(nearby.length>=3){
   const o=nearby[0];L.splice(L.indexOf(o),1);lake.carpMeal={tick:t,x:o.x,y:o.y,kind:'larva'};
   event?.(s,'lake-feeding','잉어가 물가의 장구벌레를 한 마리 먹었어요.',{viewPoint:{x:o.x,y:o.y}});
  }else if(bed>=0&&lake.benthos[bed]>0){
   const q=BEDS[bed];lake.benthos[bed]--;lake.carpMeal={tick:t,x:q.x,y:q.y,kind:'bottom'};
  }
 }
 // A brief night encounter. Keep a reserve in each school and at least one other school in the lake.
 if(!hunting||dive(t,'catfish').depth>.25)return;
 const schools=L.filter(o=>o.kind==='medaka');
 if(schools.length<2)return;
 const hunter=catRoute(t);let nearest=null,best=.11**2;
 for(const school of schools){
  const distance=World.waterDistance2(hunter,school);
  if(distance<best&&World.schoolSize(school)>World.SCHOOL_RESERVE&&World.waterD(school.x,school.y)<.79&&!World.schoolCover(s,school)){
   best=distance;nearest=school;
  }
 }
 if(nearest){
  nearest.n=World.schoolSize(nearest)-1;nearest.regrowAt=t+World.SCHOOL_RECOVERY;
  const {x,y,id}=nearest;lake.catfishMeal={tick:t,x,y,school:id};
  event?.(s,'lake-feeding','메기가 송사리 한 마리를 먹자 나머지 떼가 흩어졌어요.',{viewPoint:{x,y}});
 }
}

function step(s,event){
 const lake=s.world?.lake;
 if(!lake||!World.lakeOpen(s))return;
 const at=lake.carpJumpAt, tick=s.worldTick;
 if(at!=null&&(tick<at||tick-at>=END||!World.liquidLake(s))){delete lake.carpJumpAt;delete lake.carpReedWave;}
 // One circuit is 120 forest seconds. There is only one scheduled leap per forest day.
 const day=Math.floor(tick/Env.DAY_SECONDS);
 // Alternating afternoon landings use the existing route near the western reeds.
 if(Env.dayTime(s)===(day%2?510:120)&&calm(s))lake.carpJumpAt=tick;
 if(tick===lake.carpJumpAt+Math.ceil(LAND))setReedWave(s,lake);
 setMoonPass(s,lake,tick,day);
 const hunting=tick%5===0&&(lake.catfishMeal?.tick??-1)<day*Env.DAY_SECONDS&&nightActivity(tick)>=.65&&!activeMoon(lake,tick);
 if(lake.benthos&&tick%BENTHOS_REGROWTH!==0&&tick%DIVE_CYCLE!==64&&!hunting)return;
 if(s.mode==='game'&&World.liquidLake(s)&&Env.calendar(s).id!=='winter')feed(s,lake,hunting,event);
}

function landing(s){
 const at=s.world?.lake?.carpJumpAt;
 return at==null||s.worldTick<at||s.worldTick-at>=END||!World.liquidLake(s)?null:{...carpRoute(at+LAND,at),at:at+LAND};
}

function dive(time,kind){
 const plan=DIVES[kind],cycle=Math.floor(time/DIVE_CYCLE);
 const start=cycle*DIVE_CYCLE+plan.starts[(cycle%3+3)%3];
 const deepAt=start+plan.down,upAt=deepAt+plan.hold;
 return {depth:ease((time-start)/plan.down)*ease((upAt+plan.up-time)/plan.up),deepAt};
}

function track(time,kind,jumpAt,depth){
 if(kind==='catfish')return catRoute(time);
 const p=carpRoute(time,jumpAt),inward=depth*DIVES.carp.inward;
 return {x:p.x+(cx-p.x)*inward,y:p.y+(cy-p.y)*inward};
}

const BUBBLE_LIFE=1.16;
const BUBBLE_OFFSETS=[[-.013,.006,1.5],[.008,.012,2.2],[.017,.003,1.25]];
function diveBubbles(out,time,kind,d){
 if(d.depth!==1)return;
 for(const [j,breath] of DIVES[kind].breaths.entries()){
  const packet=d.deepAt+breath;
  if(time<packet||time-packet>BUBBLE_LIFE+.46)continue;
  const anchor=track(packet,kind,undefined,1);
  for(let i=0;i<(j===0?3:2);i++){
   const u=(time-packet-.23*i)/BUBBLE_LIFE;
   if(u<=0||u>=1)continue;
   const [dx,dy,r]=BUBBLE_OFFSETS[i],rise=ease(u);
   const x=anchor.x+dx+Math.sin(u*Math.PI)*dx*.28,y=anchor.y+dy-.014*rise;
   if(World.waterD(x,y)>=.91)continue;
   out.push({x,y,radius:r*(.62+.44*rise),alpha:ease(u/.24)*ease((1-u)/.24),pop:ease((u-.75)/.25)});
  }
 }
}

function approach(p,start,target,pull,turnAmount=pull){
 const turn=Math.atan2((target.y-start.y)*1.6,target.x-start.x)-start.heading;
 p.x=join(p.x,target.x,pull);p.y=join(p.y,target.y,pull);
 p.heading+=Math.atan2(Math.sin(turn),Math.cos(turn))*turnAmount;
}

function frame(s,time){
 if(s.mode!=='game'||!World.liquidLake(s))return null;
 const still=s.settings.reducedMotion;
 const at=s.world.lake?.carpJumpAt;
 const age=still||at==null?NaN:time-at;
 const active=age>=0&&age<END;
 const airborne=active&&time<at+LAND;
 const u=airborne?age/LAND:0;
 const lift=airborne?4*u*(1-u):0;
 const carpTime=still?14:time,catTime=still?88:time;
 const jumpAt=active?at:undefined;
 const carpDive=still||active?null:dive(carpTime,'carp'),catDive=still?null:dive(catTime,'catfish');
 const bubbles=[];
 if(carpDive)diveBubbles(bubbles,carpTime,'carp',carpDive);
 if(catDive)diveBubbles(bubbles,catTime,'catfish',catDive);
 const carp=pose(carpTime,'carp',jumpAt,still,lift,airborne?u:undefined,carpDive?.depth??0);
 const catfish=pose(catTime,'catfish',undefined,still,0,undefined,catDive?.depth??0);
 const carpMeal=still?null:s.world.lake?.carpMeal;
 const biteAge=carpMeal?.kind==='larva'?time-carpMeal.tick:Infinity;
 if(biteAge>=0&&biteAge<2.1){
  const reach=ease(biteAge/CARP_BITE_TIME)*ease((2.1-biteAge)/1.4);
  approach(carp,pose(carpMeal.tick,'carp',undefined,false,0,undefined,0),carpMeal,.76*reach,.93*reach);
 }
 const meal=still?null:s.world.lake?.catfishMeal;
 const strikeAge=meal?time-meal.tick:Infinity;
 if(strikeAge>=0&&strikeAge<1.25){
  const pull=.62*ease(strikeAge/.24)*ease((1.25-strikeAge)/.74);
  approach(catfish,catRoute(meal.tick),meal,pull);
 }
 const into=active?landing(s):null;
 return {
  carp,catfish,bubbles,benthos:s.world.lake?.benthos,
  carpBite:biteAge>=0&&biteAge<1.6?{meal:carpMeal,age:biteAge-CARP_BITE_TIME}:null,
  strike:strikeAge>=0&&strikeAge<1.25?{meal,age:strikeAge}:null,
  leap:into&&age<LAND+1.65?{age,from:carpRoute(at),into}:null,
  reedWave:reedWave(s,time,into),moonPass:still?null:moonFrame(s,time,catfish)
 };
}

function pose(time,kind,jumpAt,still,lift,u,diveDepth){
 const cat=kind==='catfish',grazing=cat||still?null:forage(time);
 const depth=cat&&!still?join(catDepth(time),1,diveDepth):diveDepth;
 const p=track(time,kind,jumpAt,diveDepth);
 const q=cat?p:track(time-.032,kind,jumpAt,still||jumpAt!=null?0:dive(time-.032,kind).depth);
 const dx=p.x-q.x,dy=(p.y-q.y)*1.6;
 const heading=cat?p.heading:Math.atan2(dy,dx);
 const shallow=cat?.64+.05*Math.sin(time*.12):lift>0?.92+lift*.08:jumpAt!=null?.86:.79;
 const stroke=cat?time*3.7+1.6*Math.sin(time*.15):(time+(grazing?.delay??0))*12;
 return {...p,heading:heading+(u==null?0:(-.61+1.17*u)*Math.sign(dx)),
  lift,depth,frame:still?0:cycleTime(Math.floor(stroke),12),grazing:grazing?.strength??0,grazeProgress:grazing?.progress??0,
  alpha:shallow*(1-ease((depth-.16)/.47)),
  shadow:.45*ease((depth-.09)/.38)*ease((1-depth)/.34)};
}

function canWatch(s,p,point,q){
 return point&&Leaves.free(p)&&p.burden<35&&p.shelter?.phase==='outside'&&
  !p.stroll?.firstSouth&&!p.stroll?.perch&&!p.stroll?.shelf&&!p.carriedLeaf&&!p.drinkCycle&&
  s.world.lake.boat?.rider!==p.id&&!World.inWater(s,q)&&World.waterD(q.x,q.y)<1.24&&
  Space.distance(point,q)<.23&&!Shelter.cover(s,q);
}

function stopForSplash(s,p,point){
 return point&&s.worldTick===Math.ceil(point.at)&&!s.settings.reducedMotion&&Leaves.strolling(p)&&
  p.stroll.deadline>=s.worldTick&&canWatch(s,p,point,p);
}

function glance(s,p,point,q,time){
 if(s.settings.reducedMotion||!canWatch(s,p,point,q))return null;
 const age=time-point.at,dx=point.x-q.x;
 const amount=.84*ease(age/.24)*ease((1.72-age)/.54);
 if(amount<=.016)return null;
 return {kind:'carp',side:Math.sign(dx)||1,amount};
}

function cue(clock,s,time,listener){
 const last=clock.time;
 clock.time=time;
 const point=landing(s);
 if(!point||last==null||last>=point.at||time<point.at||time-point.at>.28||time-last>.65||!listener)return null;
 const key='carp-splash:'+s.deviceId+':'+s.createdAt+':'+point.at;
 if(clock.key===key)return null;
 clock.key=key;
 const d=Space.distance(listener,point);
 if(d>=.69)return null;
 return {id:key,level:.85*(1-ease(d/.69)),pan:clamp(.5+(point.x-listener.x)/.66)*2-1};
}

const silhouettes=new WeakMap();
function silhouette(sheet,canvas){
 let ink=silhouettes.get(sheet);
 if(ink)return ink;
 ink=canvas(sheet.width,sheet.height);
 const brush=ink.getContext('2d');
 brush.filter='blur(2px)';brush.drawImage(sheet,0,0);
 brush.filter='none';brush.globalCompositeOperation='source-in';
 brush.fillStyle='#2c5051';brush.fillRect(0,0,ink.width,ink.height);
 silhouettes.set(sheet,ink);
 return ink;
}

function paintBody(c,w,h,p,sheet,cat,canvas){
 if(!sheet||p.alpha<=0&&p.shadow<=0)return;
 const {x,y,heading,lift,depth,alpha,shadow}=p,sw=sheet.width/12,sh=sheet.height;
 const d=(cat?65:63)*(1-.19*depth);
 const px=x*w,py=y*h;
 if(depth<.3){
  c.save();c.translate(px,py+4);c.rotate(heading);c.globalAlpha*=1-ease(depth/.3);
  c.fillStyle=cat?'rgba(68,90,82,.12)':'rgba(82,112,102,.11)';
  c.beginPath();c.ellipse(-2,0,19,5,0,0,TAU);c.fill();c.restore();
 }
 c.save();c.translate(px,py-32*lift);c.rotate(heading);
 // Side views keep the dorsal fin above the belly when turning west.
 if(Math.cos(heading)<0)c.scale(1,-1);
 if(lift)c.scale(1,1-.12*lift);
 if(p.grazing>0){
  c.scale(1-.13*p.grazing,1);
  c.save();c.fillStyle='#9b8c61';
  const opacity=c.globalAlpha;
  for(let i=0;i<4;i++){
   const u=clamp((p.grazeProgress-.38-i*.047)*5.8);
   c.globalAlpha=opacity*p.grazing*.27*Math.sin(Math.PI*u);
   c.beginPath();c.ellipse(16+u*(7+i*1.4),i*2.3-3+(i%2?1:-1)*u*5,1.15+u*.7,1,0,0,TAU);c.fill();
  }
  c.restore();
 }
 if(shadow>0){
  c.save();c.globalAlpha*=shadow;
  c.drawImage(silhouette(sheet,canvas),p.frame*sw,0,sw,sh,-d/2,-d/2,d,d);c.restore();
 }
 if(alpha>0){
  c.globalAlpha*=alpha;
  c.drawImage(sheet,p.frame*sw,0,sw,sh,-d/2,-d/2,d,d);
  if(cat&&p.moonGlow>.01){
   c.globalAlpha*=p.moonGlow;
   c.strokeStyle='#d4e6db';c.lineWidth=.79;c.lineCap='round';
   c.beginPath();c.moveTo(d*.29,-2.5);c.quadraticCurveTo(d*.37,-6,d*.43,-11);
   c.moveTo(d*.29,2.5);c.quadraticCurveTo(d*.42,5,d*.45,10);c.stroke();
  }
 }
 c.restore();
}

function paintBubble(c,w,h,b){
 const x=b.x*w,y=b.y*h,r=b.radius*(1+.38*b.pop);
 c.save();c.globalAlpha*=b.alpha;
 c.lineWidth=.76;c.strokeStyle='rgba(64,111,116,.58)';
 c.beginPath();c.ellipse(x+.24,y+.44,r,r*.80,0,.15,TAU-.46*b.pop);c.stroke();
 c.strokeStyle='rgba(249,247,221,.88)';
 c.beginPath();c.ellipse(x-.26,y-.30,r,r*.76,0,Math.PI*1.03,Math.PI*(1.87-.28*b.pop));c.stroke();
 c.restore();
}

function rings(c,x,y,age,power){
 if(age<0||age>1.58)return;
 c.save();
 for(let i=0;i<3;i++){
  const u=(age-i*.14)/1.42;
  if(u<0||u>1)continue;
  const r=2.8+24*u;
  c.strokeStyle=`rgba(249,248,229,${(1-u)*power*(.90-i*.16)})`;
  c.lineWidth=1.06-.42*u;
  c.beginPath();c.ellipse(x,y,r,r*.39,-.025,.12,TAU-.38);c.stroke();
  c.strokeStyle=`rgba(102,139,136,${(1-u)*power*.35})`;
  c.lineWidth=.68;
  c.beginPath();c.ellipse(x,y+1.25,r+.7,(r+.7)*.39,-.025,.7,3.9);c.stroke();
 }
 c.restore();
}

const DROPS=[[-17,18],[-11,22],[-5,16],[1,29],[6,23],[10,16],[15,19],[20,12]];
function spray(c,x,y,age,power){
 if(age<0||age>.42)return;
 const u=age/.42;
 c.save();c.fillStyle='#f6f5e1';
 for(const [dx,height] of DROPS){
  const q=u*(1+Math.abs(dx)*.017);
  if(q>=1)continue;
  c.globalAlpha=(1-q)*.92*power;
  c.beginPath();c.ellipse(x+dx*q*power,y-height*q*(1-q)*power,
   .67+.18*Math.abs(dx%3),.91+.17*(height%3),dx*.04,0,TAU);c.fill();
 }
 c.restore();
}

function paintReedWave(c,w,h,wave){
 const {from,to,age,contact}=wave,reach=rippleDistance(from,to);
 if(contact>1.2||reach<.006)return;
 const angle=Math.atan2((to.y-from.y)*RIPPLE_Y,to.x-from.x),sx=from.x*w,sy=from.y*h;
 c.save();c.lineCap='round';
 for(let i=0;i<2;i++){
  const radius=(age-RIPPLE_START-i*.23)*RIPPLE_SPEED;
  if(radius<=0||radius>reach+.035)continue;
  const spread=.74-i*.12,fade=ease((age-RIPPLE_START)/.34)*ease((reach+.035-radius)/.05);
  for(let side=0;side<2;side++){
   let pen=false;c.beginPath();
   for(let k=0;k<=24;k++){
    const a=angle+spread*(k/12-1),x=Math.cos(a)*radius,y=Math.sin(a)*radius/RIPPLE_Y;
    if(World.waterD(from.x+x,from.y+y)>.995){pen=false;continue;}
    const X=sx+x*w,Y=sy+y*h+side*1.2;
    if(pen)c.lineTo(X,Y);else c.moveTo(X,Y);
    pen=true;
   }
   c.lineWidth=side?.78:1.3;
   c.strokeStyle=side?`rgba(93,135,134,${fade*.30})`:`rgba(250,249,232,${fade*(.74-i*.21)})`;
   c.stroke();
  }
 }
 c.restore();
}

function paintMoonWake(c,w,h,moon,cat){
 if(moon.wake<=.01)return;
 const angle=cat.heading;
 c.save();c.translate(cat.x*w,cat.y*h);c.rotate(angle);c.lineCap='round';
 for(let i=0;i<2;i++){
  const tip=7-i*13,tail=tip-41-i*7,width=8+i*4.5;
  c.globalAlpha*=i?.54:1;
  const fade=c.createLinearGradient(tip,0,tail,0);
  fade.addColorStop(0,`rgba(234,248,252,${moon.wake*.55})`);
  fade.addColorStop(.50,`rgba(199,227,233,${moon.wake*.38})`);
  fade.addColorStop(1,'rgba(199,227,233,0)');
  c.strokeStyle=fade;c.lineWidth=i?.8:1.22;
  c.beginPath();c.moveTo(tail,-width);c.quadraticCurveTo(tip-12,-width*.34,tip,-1.1);
  c.moveTo(tip,1.1);c.quadraticCurveTo(tip-12,width*.34,tail,width);c.stroke();
 }
 c.restore();
}

function paint(c,w,h,frames,assets,inView,surface,canvas){
 if(!frames)return;
 const {carp,catfish,leap,bubbles,benthos,strike,carpBite,reedWave,moonPass}=frames;
 if(!surface){
  if(benthos)for(const [i,bed] of BEDS.entries()){
   if(!benthos[i]||!inView(bed))continue;
   c.save();c.fillStyle='rgba(120,108,76,.34)';c.beginPath();
   for(let k=0;k<benthos[i];k++){
    const x=bed.x*w+(k-1.4)*2.4,y=bed.y*h+(k%2)*2.2;
    c.moveTo(x+1.25,y);c.ellipse(x,y,1.25,.52,k*.25,0,TAU);
   }
   c.fill();c.restore();
  }
  if(inView(catfish))paintBody(c,w,h,catfish,assets.catfish,true,canvas);
  if(moonPass&&inView(catfish))paintMoonWake(c,w,h,moonPass,catfish);
  if(!carp.lift&&inView(carp))paintBody(c,w,h,carp,assets.carp,false,canvas);
  return;
 }
 for(const bubble of bubbles)if(inView(bubble))paintBubble(c,w,h,bubble);
 if(strike&&inView(strike.meal))rings(c,strike.meal.x*w,strike.meal.y*h,strike.age,.22);
 if(carpBite&&carpBite.age>=0&&inView(carpBite.meal))rings(c,carpBite.meal.x*w,carpBite.meal.y*h,carpBite.age,.16);
 if(reedWave)paintReedWave(c,w,h,reedWave);
 if(!leap)return;
 const {age,from,into}=leap;
 if(inView(from)){rings(c,from.x*w,from.y*h,age,.52);spray(c,from.x*w,from.y*h,age,.58);}
 if(inView(into)){rings(c,into.x*w,into.y*h,age-LAND,1);spray(c,into.x*w,into.y*h,age-LAND,1);}
 if(carp.lift&&inView(carp))paintBody(c,w,h,carp,assets.carp,false,canvas);
}

return {step,landing,frame,stopForSplash,glance,cue,paint};
});
