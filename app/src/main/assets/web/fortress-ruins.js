(function(root,factory){const api=factory(typeof module==='object'?require('./world.js'):root.ForestWorld);if(typeof module==='object')module.exports=api;else root.ForestFortressRuins=api;})(globalThis,function(World){
'use strict';
const STEPS='fortress-steps';
const DESIGNS=Object.freeze({
 'fortress-wall':Object.freeze({id:'fortress-wall',name:'고성 성벽',x:.39,y:World.layout?3.38:3.46,rx:.240,ry:.045,width:.63,wind:.48}),
 [STEPS]:Object.freeze({id:STEPS,name:'고성 계단',x:2.60,y:World.layout?4.085:4.57,rx:.182,ry:.055,width:.45,wind:.36}),
});
const types=Object.keys(DESIGNS);
// Ground contact follows the sloping stone bases in the art. Friends use the
// existing stair sockets, while ground-level neighbors go around the steps.
const GROUND_CONTACT={
 'fortress-wall':[
  [-.217,-.018,.096,.031],[-.089,-.024,.113,.037],[.047,-.049,.112,.037],
  [.169,-.077,.103,.037],[.242,-.101,.068,.031],
 ],
 [STEPS]:[[-.105,-.029,.115,.039],[.01,-.059,.143,.069],[.104,-.096,.114,.066]],
};
const BOUNDS=Object.freeze({...World.MEADOW_RUIN_BOUNDS,x0:.32,x1:2.87});
const AGES=[420,1200], MAX_AGE=2400;
const archHost=ruin=>({...ruin,rx:.31,ry:.045,wind:.53});
const record=(s,id)=>s.world?.fortressRuins?.[id];
function pose(s,id){
 const def=Object.hasOwn(DESIGNS,id)?DESIGNS[id]:null;return def?{...def,...record(s,id)}:null;
}
function active(s,id){
 if(!World.areaOpen(s,'meadow')||!Object.hasOwn(DESIGNS,id))return null;
 const saved=record(s,id);
 return !saved||saved.stored?null:{...DESIGNS[id],...saved};
}
const placed=s=>types.map(id=>active(s,id)).filter(Boolean);
function rock(s){
 const steps=active(s,STEPS);
 if(!steps)return null;
 return {...steps,get sun(){return s.world.fortressStepSun??0;},
  set sun(amount){s.world.fortressStepSun=amount;}};
}
const top=p=>({x:p.x+.085*(p.flip?-1:1),y:p.y-.129,rx:.074,ry:.030});
const footprint=p=>({x0:p.x-p.rx,x1:p.x+p.rx,y0:p.y-p.ry,y1:p.y+p.ry});
const stairApproach=p=>({x:p.x-.075*(p.flip?-1:1),y:p.y+p.ry+.025});
const stairTreads=p=>[[.04,-.035],[.072,-.078]].map(([dx,dy])=>({x:p.x+dx*(p.flip?-1:1),y:p.y+dy}));
function obstacles(s){
 return placed(s).map(p=>({id:p.id,x:p.x,y:p.y,rx:p.rx,ry:p.ry,
  type:p.id===STEPS?'rock':'meadow-wall',...(p.id===STEPS?{top:top(p),steps:stairTreads(p)}:{})}));
}
function groundObstacles(s,pad){
 const shape=(x,y,rx,ry)=>({x,y,rx:rx+pad,ry:ry+pad*.2,type:'gobi-ruin'});
 const arch=World.meadowRuinWalls(World.meadowRuin(s)).map(p=>shape(p.x,p.y,p.rx,p.ry));
 return [...arch,...placed(s).flatMap(p=>GROUND_CONTACT[p.id].map(([dx,dy,rx,ry])=>
  shape(p.x+(p.flip?-dx:dx),p.y+dy,rx,ry)))];
}
function treeSites(s){
 const arch=World.meadowRuin(s);
 return [...placed(s),...(arch?[archHost(arch)]:[])];
}
function behind(p,host){
 return Math.abs(p.x-host.x)<=host.rx+.10&&p.y>=host.y-.32&&p.y<=host.y-.125;
}
function windHosts(s){
 const walls=World.meadowRuinWalls(World.meadowRuin(s));
 return [...placed(s),...walls.map(w=>({...w,wind:.53}))];
}
function windPocket(s,p,walkable){
 if(p.y<3.10||p.y>4.90||!World.areaOpen(s,'meadow'))return null;
 const dir=s.weather.wind_dir||0,dx=Math.cos(dir),dy=Math.sin(dir);
 const spots=windHosts(s).map(host=>{
  const offset=Math.hypot(host.rx*dx,host.ry*1.6*dy)+.105;
  const x=host.x+dx*offset,y=host.y+dy*offset/1.6;
  return {x,y,windbreak:host.id,distance:Math.hypot(x-p.x,(y-p.y)*1.6)};
 }).filter(q=>q.distance<=.45&&s.weather.wind*(1-windCover(s,q))<50).sort((a,b)=>a.distance-b.distance);
 return spots.find(walkable);
}
function windCover(s,p){
 if(!World.areaOpen(s,'meadow')||p.y<3.12||p.y>4.99)return 0;
 const dir=s.weather.wind_dir||0, dx=Math.cos(dir),dy=Math.sin(dir);
 let best=0;
 const hosts=windHosts(s);
 for(const ruin of hosts){
  const x=p.x-ruin.x,y=(p.y-ruin.y)*1.6;
  const along=x*dx+y*dy,across=Math.abs(x*dy-y*dx);
  const edge=Math.hypot(ruin.rx*dx,ruin.ry*1.6*dy);
  const span=Math.hypot(ruin.rx*dy,ruin.ry*1.6*dx)+.04;
  if(along<=edge||along>edge+.38||across>=span)continue;
  const falloff=Math.min(1,(edge+.38-along)/.19)*Math.min(1,(span-across)/.055);
  best=Math.max(best,ruin.wind*falloff);
 }
 return best;
}
function set(s,p,stored=false){
 const map=s.world.fortressRuins??={};
 map[p.id]={x:p.x,y:p.y,...(p.flip?{flip:true}:{}),...(stored?{stored:true}:{})};
}
function vineStage(s,id){
 const age=s.world?.fortressVines?.[id]??760;
 return age<AGES[0]?0:age<AGES[1]?1:2;
}
function grow(s,season){
 if(!World.areaOpen(s,'meadow')||s.worldTick%60||season>1)return;
 const vines=s.world.fortressVines??={};
 const hosts=placed(s).map(p=>p.id);
 if(World.meadowRuin(s))hosts.push(World.MEADOW_RUIN.id);
 for(const id of hosts)vines[id]=Math.min(MAX_AGE,(vines[id]??760)+60);
}
function validate(s){
 const validMap=(map,test)=>map===undefined||map!==null&&typeof map==='object'&&!Array.isArray(map)&&Object.entries(map).every(test);
 if(!validMap(s.world.fortressRuins,([id,p])=>Object.hasOwn(DESIGNS,id)&&p&&[p.x,p.y].every(Number.isFinite)&&
  World.inside(s,p,BOUNDS)&&(p.flip===undefined||typeof p.flip==='boolean')&&(p.stored===undefined||typeof p.stored==='boolean'))||
  !validMap(s.world.fortressVines,([id,n])=>(Object.hasOwn(DESIGNS,id)||id===World.MEADOW_RUIN.id)&&Number.isInteger(n)&&n>=0&&n<=MAX_AGE)||
  (s.world.fortressStepSun!==undefined&&(!Number.isFinite(s.world.fortressStepSun)||s.world.fortressStepSun<0||s.world.fortressStepSun>100)))
  throw Error('고성 잔해 기록을 확인해 주세요.');
}
return {STEPS,DESIGNS,BOUNDS,types,pose,active,placed,rock,top,stairApproach,stairTreads,obstacles,groundObstacles,footprint,treeSites,behind,windCover,windPocket,set,vineStage,grow,validate};
});
