(function(root,factory){
 const api=typeof module==='object'?factory(require('./world.js'),require('./environment.js'),require('./spatial.js'),require('./meadow-puddles.js'),require('./fortress-ruins.js')):
  factory(root.ForestWorld,root.ForestEnvironment,root.ForestSpace,root.ForestMeadowPuddles,root.ForestFortressRuins);
 if(typeof module==='object')module.exports=api;else root.ForestMeadowGobi=api;
})(globalThis,function(World,Env,Space,Puddles,Ruins){
'use strict';

const HOMES=Object.freeze([
 {x:1.09,y:3.37},{x:1.80,y:3.49},{x:.98,y:3.77},{x:2.12,y:3.84},{x:1.16,y:4.42}
]);
const RINGS=[0,.12,.24,.40,.58], MAX_PILES=6, PILE_LIFE=500, PILE_SETTLING=300;
const BODY_PAD=.018;
const clamp=(x,min=0,max=1)=>Math.max(min,Math.min(max,x));
const lerp=(a,b,t)=>a+(b-a)*t;
const smooth=t=>t*t*(3-2*t);
const point=p=>({x:p.x,y:p.y});
const faceAlong=(dx,previous)=>Math.abs(dx)>1e-6?Math.sign(dx):previous;
const state=s=>s.world?.meadowGobi;
const isPile=id=>typeof id==='string'&&/^gobi-soil-[1-9]\d*$/.test(id);
function active(s){
 const g=state(s);
 return g&&g.layout===s.layoutRevision&&World.areaOpen(s,'meadow')?g:null;
}
const piles=s=>active(s)?.mounds??[];
const pile=(s,id)=>piles(s).find(p=>p.id===id);
const hasPile=(s,id)=>state(s)?.mounds.some(p=>p.id===id);
const dist=Space.distance;

function roll(g){
 let n=g.seed;
 n^=n<<13;n^=n>>>17;n^=n<<5;
 g.seed=n>>>0;
 return g.seed/4294967296;
}

function onLand(s,p,obs,basins){
 return p.x>World.MAP_SIDES.x0+.12&&p.x<World.MAP_SIDES.x1-.12&&
  p.y>World.SOUTH_STREAM.end+.06&&p.y<World.SOUTH_SCROLL_END-.11&&
  Space.walkable(s,p,null,null,obs,BODY_PAD)&&
  !World.inStream(s,p)&&!basins.some(z=>Math.hypot((p.x-z.x)/(z.rx+.025),(p.y-z.y)/(z.ry+.016))<1);
}

function nearby(s,p,obs,basins,accept=()=>true){
 for(const r of RINGS)for(let i=0;i<(r?8:1);i++){
  const a=i*Math.PI/4,q={x:p.x+r*Math.cos(a),y:p.y+r*.63*Math.sin(a)};
  if(onLand(s,q,obs,basins)&&accept(q))return q;
 }
 return null;
}

function routeStep(s,a,goal,obs,basins){
 const range=dist(a,goal);
 if(range<.0001)return false;
 const speed=a.mode==='play'?.092:.062,heading=Math.atan2((goal.y-a.y)*1.6,goal.x-a.x);
 for(const turn of [0,.68,-.68,1.38,-1.38]){
  const step=Math.min(speed,range),angle=heading+turn;
  const q={x:a.x+step*Math.cos(angle),y:a.y+step*Math.sin(angle)/1.6};
  const half={x:(a.x+q.x)*.5,y:(a.y+q.y)*.5};
  if(!onLand(s,q,obs,basins)||!onLand(s,half,obs,basins)||!Space.segment(s,a,q,null,obs))continue;
  a.facing=faceAlong(q.x-a.x,a.facing);
  a.x=q.x;a.y=q.y;
  return true;
 }
 return false;
}

function wetness(s,q,basins){
 const soil=clamp((s.climate.H-48)/48)*.54;
 const rainfall=Env.precipitation(s,'rain')*.48;
 const recent=clamp(1-(s.worldTick-(s.weather.lastRainEnd??-9999))/360)*.23;
 const bank=Puddles.frozen(s)?0:basins.reduce((best,z)=>
  Math.max(best,clamp(1-dist(q,z)/.48)*Math.sqrt(z.water/z.capacity)*.83),0);
 return clamp(soil+rainfall+recent+bank);
}

function digSpot(s,g,a,obs,basins){
 if(Puddles.frozen(s)||s.climate.T<27)return null;
 const free=q=>!g.mounds.some(p=>dist(p,q)<.145)&&
  !g.actors.some(p=>p.id!==a.id&&['dig','down','out'].includes(p.mode)&&dist(p.goal??p,q)<.15);
 const local=[point(a)];
 for(const b of basins){
  if(dist(a,b)>.72||!b.water)continue;
  local.push({x:b.x+Math.sign(a.x-b.x||1)*(b.rx+.06),y:b.y},
   {x:b.x,y:b.y+Math.sign(a.y-b.y||1)*(b.ry+.068)});
 }
 return local.sort((p,q)=>dist(a,p)-dist(a,q))
  .map(p=>nearby(s,p,obs,basins,q=>dist(a,q)<.52&&free(q)&&wetness(s,q,basins)>=.23))
  .find(Boolean)??null;
}

function change(a,mode,t){
 a.mode=mode;a.since=t;delete a.goal;
}

function chooseWalk(s,g,a,obs,basins){
 const home=HOMES[a.id],angle=roll(g)*Math.PI*2,r=.16+roll(g)*.46;
 a.goal=nearby(s,{x:lerp(a.x,home.x,.32)+Math.cos(angle)*r,
  y:lerp(a.y,home.y,.32)+Math.sin(angle)*r*.63},obs,basins)??point(a);
 a.until=s.worldTick+7+Math.floor(roll(g)*8);
}

function circle(meet,slot,t){
 const a=(t-meet.start)*.73+slot*Math.PI*2/meet.ids.length;
 return {x:meet.x+.115*Math.cos(a),y:meet.y+.066*Math.sin(a)};
}

function startPlay(s,g,obs,basins){
 const t=s.worldTick;
 if(g.play||t<g.nextPlay||s.weather.wind>=55)return;
 const free=g.actors.filter(a=>a.mode==='roam');
 const leader=free.length?free[Math.floor(roll(g)*free.length)]:null;
 const partners=leader?free.filter(a=>a!==leader&&dist(a,leader)<1.05).sort((a,b)=>dist(a,leader)-dist(b,leader)):[];
 const members=leader?[leader,...partners.slice(0,roll(g)<.2?4:2)]:[];
 const meet=leader&&members.length>=2&&nearby(s,leader,obs,basins,q=>
  [0,1,2,3,4,5,6,7].every(i=>onLand(s,{x:q.x+.13*Math.cos(i*Math.PI/4),y:q.y+.077*Math.sin(i*Math.PI/4)},obs,basins)));
 g.nextPlay=t+(meet?32+Math.floor(roll(g)*22):7);
 if(!meet)return;
 g.play={...meet,ids:members.map(a=>a.id),start:t+6,until:t+17};
 for(const a of members)change(a,'play',t);
}

function emerge(s,g,a,stock){
 change(a,'out',s.worldTick);
 a.until=s.worldTick+2;
 if(!stock||g.mounds.length>=MAX_PILES)return;
 g.mounds.push({id:'gobi-soil-'+g.nextMound++,x:a.x,y:a.y,U:1.2+roll(g)*.6,W:0,
  born:s.worldTick,until:s.worldTick+PILE_LIFE});
}

function initialize(s,obs,basins){
 const t=s.worldTick;
 const g={seed:((s.rng.neighbor^0x7389d45b)>>>0)||1,layout:s.layoutRevision,nextPlay:t+5,nextMound:1,
  mounds:[],actors:[]};
 for(const [id,home] of HOMES.entries()){
  const origin=nearby(s,home,obs,basins,q=>!g.actors.some(a=>dist(a,q)<.10))??home;
  g.actors.push({...origin,id,facing:id%2?1:-1,mode:'roam',since:t,feedAt:t+16+id*8,water:.40,nutrition:.40});
 }
 return g;
}

function step(s){
 if(!World.areaOpen(s,'meadow'))return;
 const t=s.worldTick,basins=Puddles.active(s);
 const obs=[...Space.obstacles(s).filter(p=>p.type!=='meadow-wall'&&p.id!==Ruins.STEPS),...Ruins.groundObstacles(s,BODY_PAD)];
 const g=s.world.meadowGobi??=initialize(s,obs,basins);
 g.mounds=g.mounds.filter(p=>{
  if(p.U<=1e-8||t>=p.until||g.layout!==s.layoutRevision&&!onLand(s,p,obs,basins))return false;
  const start=p.until-PILE_SETTLING,previous=Math.max(start,p.settledAt??p.born);
  if(t>previous){
   // Scale the stock left after any meals so skipped ticks and a resumed save settle by the same fraction.
   p.U*=(p.until-t)/(p.until-previous);
   p.settledAt=t;
  }
  return p.U>1e-8;
 });
 g.layout=s.layoutRevision;
 if(g.play&&(t>=g.play.until||s.weather.wind>=55))delete g.play;
 startPlay(s,g,obs,basins);
 for(const a of g.actors){
  a.from=point(a);
  if(!onLand(s,a,obs,basins)){
   const q=nearby(s,a,obs,basins)??nearby(s,HOMES[a.id],obs,basins);
   if(!q)continue;
   Object.assign(a,q,{from:q});change(a,'roam',t);
  }
  if(a.mode==='play'){
   if(g.play?.ids.includes(a.id)){
    const slot=g.play.ids.indexOf(a.id);
    routeStep(s,a,circle(g.play,slot,Math.max(t,g.play.start)),obs,basins);
    continue;
   }
   change(a,'roam',t);
  }
  if(a.mode==='dig'){
   if(!onLand(s,a.goal,obs,basins)||t>=a.until){
    change(a,'roam',t);a.feedAt=t+12;
   }else{
    routeStep(s,a,a.goal,obs,basins);
    if(dist(a,a.goal)<.018){change(a,'down',t);a.until=t+8;}
    continue;
   }
  }
  if(a.mode==='down'){
   const moisture=wetness(s,a,basins);
   if(moisture<.18||Puddles.frozen(s)||s.climate.T<27){
    emerge(s,g,a,false);a.feedAt=t+15;
   }else if(t>a.since){
    a.water=clamp(a.water+.126*moisture+.060);
    a.nutrition=clamp(a.nutrition+.115);
    if(t>=a.until){emerge(s,g,a,true);a.feedAt=t+42+Math.floor(roll(g)*28);}
   }
   continue;
  }
  if(a.mode==='out'){
   if(t<a.until)continue;
   change(a,'roam',t);
  }
  a.water=clamp(a.water-.011);
  a.nutrition=clamp(a.nutrition-.009);
  if(t>=a.feedAt&&(a.water<.58||a.nutrition<.57)){
   const q=digSpot(s,g,a,obs,basins);
   if(q){
    change(a,'dig',t);a.goal=q;a.until=t+14;
    continue;
   }
   a.feedAt=t+10+Math.floor(roll(g)*6);
  }
  if(!a.goal||t>=a.until||dist(a,a.goal)<.025)chooseWalk(s,g,a,obs,basins);
  routeStep(s,a,a.goal,obs,basins);
 }
}

function validate(s){
 const g=state(s);
 if(!g)return;
 const finite=p=>!!p&&Number.isFinite(p.x)&&Number.isFinite(p.y);
 const tick=n=>Number.isSafeInteger(n)&&n>=0;
 if(!Array.isArray(g.actors)||g.actors.length!==HOMES.length||!Array.isArray(g.mounds)||
  g.mounds.length>MAX_PILES||!tick(g.nextMound)||!tick(g.nextPlay)||!tick(g.layout)||!tick(g.seed)||!g.seed||
  g.actors.some((a,i)=>!a||a.id!==i||!finite(a)||!['roam','play','dig','down','out'].includes(a.mode)||
   ![-1,1].includes(a.facing)||!tick(a.since)||!tick(a.feedAt)||(a.until!=null&&!tick(a.until))||
   (a.from!=null&&!finite(a.from))||(a.goal!=null&&!finite(a.goal))||(a.mode==='dig'&&!a.goal)||
   ![a.water,a.nutrition].every(x=>Number.isFinite(x)&&x>=0&&x<=1))||
  g.mounds.some(p=>!finite(p)||!isPile(p.id)||!tick(p.born)||!tick(p.until)||p.until-p.born!==PILE_LIFE||
   (p.settledAt!=null&&(!tick(p.settledAt)||p.settledAt<=p.until-PILE_SETTLING||p.settledAt>=p.until))||
   !Number.isFinite(p.U)||p.U<0||p.U>1.8||p.W!==0)||
  new Set(g.mounds.map(p=>p.id)).size!==g.mounds.length||
  g.play&&(!finite(g.play)||!tick(g.play.start)||!tick(g.play.until)||!Array.isArray(g.play.ids)||
   g.play.ids.length<2||g.play.ids.some(i=>!g.actors[i])||new Set(g.play.ids).size!==g.play.ids.length))
  throw Error('억새숲 고비 기록을 확인해 주세요.');
}

function playFlutter(play,a,time){
 if(!play||a.mode!=='play')return 0;
 const slot=play.ids.indexOf(a.id),count=play.ids.length;
 if(slot<0)return 0;
 // One leaf ripples, then a nearby playmate answers a moment later.
 const lead=play.start%count,turn=(slot+count-lead)%count;
 if(turn>1)return 0;
 const start=play.start+1.15+(play.start%4)*.22+turn*2.1;
 const u=(time-start)/1.8;
 if(u<=0||u>=1)return 0;
 return Math.sin(Math.PI*u)**2*Math.sin(Math.PI*3.3*u)*.27;
}

function poses(s,time,reduced){
 const g=active(s);
 if(!g)return [];
 const fraction=reduced?1:clamp(time-s.worldTick);
 return g.actors.map(a=>{
  const from=a.from??a,moving=dist(a,from)>.006,phase=time*2.8+a.id*.27;
  const age=time-a.since,depth=a.mode==='down'?smooth(clamp(age/1.06)):
   a.mode==='out'?1-smooth(clamp(age/1.23)):0;
  const hop=moving&&!reduced&&!depth?Math.pow(Math.max(0,Math.sin(phase*Math.PI*2)),1.35)*(a.mode==='play'?5.9:3.6):0;
  return {id:a.id,x:lerp(from.x,a.x,fraction),y:lerp(from.y,a.y,fraction),depth,
   face:faceAlong(a.x-from.x,a.facing),hop,sway:reduced?0:Math.sin(phase*Math.PI)*(.065+hop*.017),
   flutter:reduced?0:playFlutter(g.play,a,time),
   scatter:reduced?0:['down','out'].includes(a.mode)?Math.sin(clamp(age/1.35)*Math.PI):0};
 });
}

return {step,validate,isPile,piles,pile,hasPile,poses};
});
