(function(root,factory){
 const api=factory(typeof module==='object'?require('./world.js'):root.ForestWorld);
 if(typeof module==='object')module.exports=api;else root.ForestBambooDecor=api;
})(globalThis,function(W){
 'use strict';

 const ART='assets/forest/regions/bamboo-grove/decor/placement-atlas.webp';
 const MEADOW_ART='assets/forest/regions/wind-meadow/decor/';
 const PEBBLES='bamboo-decor-pebble-path';
 const PEBBLE_ART='assets/forest/regions/bamboo-grove/decor/stepping-stones.webp';
 const PEBBLE_WIDTHS=[.132,.145,.128,.144,.137,.150];
 const raisedGround=new Set(['slab-path','pebble-path','twig-pile']);
 const rows=[
  ['straight-path','곧은 흙길',3,.46,0,[33,108,274,90]],
  ['curved-path','굽은 흙길',3,.39,0,[350,47,238,190]],
  ['slab-path','넓적 디딤돌',5,.38,0,[633,70,266,150]],
  ['pebble-path','작은 징검돌',4,.29,0,[0,0,209,149]],
  ['fence','낮은 대나무 울타리',6,.32,.77,[1239,92,259,117]],
  ['fern','어린 고사리 장식',3,.16,.22,[58,305,212,159]],
  ['bracken','고사리 군락 장식',5,.23,.37,[335,287,272,190]],
  ['moss-stone','이끼 바위',6,.22,.72,[645,323,247,142]],
  ['twig-pile','마른 가지 더미',3,.23,0,[934,346,264,105]],
  ['young-bamboo','어린 대나무 장식',8,.21,.30,[1283,282,175,197]],
  ['log-seat','통나무 의자',8,.31,.83,[33,579,268,116]],
  ['seat-stone','앉음돌',5,.18,.77,[366,586,205,112]],
  ['platform','낮은 대나무 평상',10,.33,.78,[632,571,274,133]],
  ['rain-basin','빗물 돌확',8,.18,.84,[969,579,193,123],'대숲에서 친구나 두덕이가 물 마시는 모습을 봐요.'],
  ['leaf-canopy','잎 그늘막',12,.34,.75,[1232,531,270,184]],
  ['chime','대나무 풍경',7,.13,.39,[85,764,144,193],'대숲 꾸미기 아이템 3종을 놓아요.'],
  ['lantern','작은 돌등',8,.11,.59,[388,775,163,169],'노을이나 밤에 대숲을 둘러봐요.'],
  ['fallen-leaves','대잎 더미',2,.20,0,[641,819,260,110]],
  ['wildflowers','흰 들꽃 장식',4,.19,.30,[1238,779,255,167]]
 ];
 const catalog=Object.freeze(Object.fromEntries(rows.map(([kind,name,price,width,base,frame,goal],index)=>{
  const type='bamboo-decor-'+kind;
  const pebble=type===PEBBLES;
  return [type,Object.freeze({type,name,price,width,base,region:'lower',art:pebble?PEBBLE_ART:ART,
   atlas:pebble?[frame[2]*PEBBLE_WIDTHS.length,frame[3]]:[1536,1024],aboveSnow:raisedGround.has(kind),frame,index,goal,limit:index<5?24:12})];
 })));
 const meadowRows=[
  ['gravel','곧은 마사토길',3,.46,0,[13,197,337,153],'ground','gravel'],
  ['gravel-bend','굽은 마사토길',3,.40,0,[383,133,306,261],'ground','gravel','bend'],
  ['gravel-end','길 끝 마사토',2,.33,0,[724,205,307,145],'ground','gravel','end'],
  ['slate','납작한 판석',5,.32,0,[1050,180,350,189],'ground',null,null,true],
  ['loose-leaves','바람에 쓸린 억새잎',2,.22,0,[1408,207,353,144],'ground'],
  ['wall','낮은 돌담 직선',6,.42,.7,[7,600,346,138],'object','stone-wall'],
  ['wall-corner','돌담 모서리',6,.36,.7,[373,550,329,220],'object','stone-wall','bend'],
  ['wall-end','돌담 끝돌',4,.25,.7,[716,604,292,151],'object','stone-wall','end'],
  ['wall-gap','돌담 출입구',8,.56,.7,[1041,632,356,107],'object','stone-wall','gate'],
  ['sun-rock','볕받이 너럭바위',8,.35,.79,[1409,592,360,166],'shelter',null,null,false,'바람들판에서 친구가 쉬는 모습을 봐요.'],
  ['sparse-grass','성긴 억새 포기',3,.21,.30,[38,78,283,321],'plant'],
  ['dense-grass','키 큰 억새 군락',5,.33,.37,[343,14,389,401],'plant'],
  ['asters','쑥부쟁이 군락',4,.22,.30,[727,166,316,240],'plant'],
  ['dry-grass','마른 풀 더미',3,.23,0,[1049,236,341,163],'natural',null,null,true],
  ['stone-bench','낮은 돌벤치',7,.30,.70,[1110,242,352,211],'shelter'],
  ['thatch-shelter','억새 지붕 쉼터',15,.46,.84,[41,149,484,311],'shelter'],
  ['wood-platform','작은 나무 평상',9,.32,.77,[592,218,402,231],'shelter'],
  ['wind-pennant','바람깃대',6,.24,.28,[191,606,260,351],'object',null,null,false,'바람들판에서 강풍을 관찰해요.'],
  ['cairn','작은 돌탑',4,.14,.56,[632,669,290,272],'object'],
  ['star-lantern','별빛 돌등',7,.15,.62,[1144,600,269,346],'object',null,null,false,'맑은 밤에 바람들판을 둘러봐요.']
 ];
 const meadowCatalog=Object.freeze(Object.fromEntries(meadowRows.map(([kind,name,price,width,base,frame,group,module,variant,aboveSnow,goal],index)=>{
  const furniture=index>=14;
  const type='meadow-decor-'+kind,art=MEADOW_ART+(furniture?'field-objects.webp':index<10?'stonework.webp':'field-furnishings.webp');
  const anchor={
   'thatch-shelter':.93,'wood-platform':.89,'stone-bench':.92,'wind-pennant':.95,cairn:.93,'star-lantern':.94
  }[kind];
  return [type,Object.freeze({type,name,price,width,base,frame,group,module,variant,aboveSnow,goal,art,atlas:furniture?[1536,1024]:[1774,887],anchor,region:'meadow',limit:module?24:12})];
 })));
 const ROOF='meadow-decor-thatch-shelter',SUN_ROCK='meadow-decor-sun-rock',STONE_BENCH='meadow-decor-stone-bench';
 // The bamboo lamp is distinct from the meadow's cosmetic star lantern.
 const LAMP='bamboo-decor-lantern',LAMP_RADIUS=.18,LAMP_HEAT=6;
 function lampLit(s,env){
  const t=env.timeKey(s);
  return t==='dusk'||t==='night'||t==='deep'||s.weather.kind==='snow'||env.season(s)==='winter';
 }
 function lampWarmth(s,p,env){
  const items=s.world?.bambooDecor?.items;
  if(!items?.length||p.y>W.BAMBOO_BAND.y1+LAMP_RADIUS/1.6||!W.areaOpen(s,'lower'))return 0;
  for(const lamp of items){
   if(lamp.stored||Math.abs(lamp.x-p.x)>LAMP_RADIUS||!lamp.id.startsWith(LAMP+'-'))continue;
   if(distance(lamp,p)<=LAMP_RADIUS)return lampLit(s,env)?LAMP_HEAT:0;
  }
  return 0;
 }
 const FLAG='meadow-decor-wind-pennant',LANTERN='meadow-decor-star-lantern';
 const WALL='meadow-decor-wall',GRAVEL='meadow-decor-gravel';
 const BASIN='bamboo-decor-rain-basin',CHIME='bamboo-decor-chime',BASIN_CAPACITY=8;
 const allCatalog={...catalog,...meadowCatalog};
 const typeOf=id=>{
  if(typeof id!=='string')return null;
  const type=id.replace(/-\d+$/,'');
  return Object.hasOwn(allCatalog,type)?type:null;
 };
 const spec=id=>allCatalog[typeOf(id)]??null;
 const ROAD='bamboo-decor-straight-path',BEND='bamboo-decor-curved-path',FENCE='bamboo-decor-fence';
 const family=id=>spec(id)?.module??(typeOf(id)===FENCE?'fence':[ROAD,BEND].includes(typeOf(id))?'dirt':null);
 const isBarrier=id=>['fence','stone-wall'].includes(family(id));
 const isBend=id=>typeOf(id)===BEND||spec(id)?.variant==='bend';
 const moduleTypes=id=>({dirt:[ROAD,BEND],fence:[FENCE],gravel:[GRAVEL,GRAVEL+'-bend',GRAVEL+'-end'],
  'stone-wall':[WALL,WALL+'-corner',WALL+'-end',WALL+'-gap']}[family(id)]??[]);
 const moduleName=id=>({dirt:'흙길',fence:'대나무 울타리',gravel:'마사토길','stone-wall':'낮은 돌담'}[family(id)]);
 const isModule=p=>p.turn!==undefined&&!!family(p.id);
 const validTurn=turn=>Number.isInteger(turn)&&turn>=0&&turn<8;
 const distance=(a,b)=>Math.hypot(a.x-b.x,1.6*(a.y-b.y));
 const step=(turn,amount=1)=>(turn+amount+8)%8;
 function shape(p){
  if(!isModule(p))return null;
  const type=typeOf(p.id),d=spec(type),bend=isBend(type),wall=family(type)==='stone-wall';
  // The small bias for upright structures keeps their front visible end-on.
  const angle=(p.turn+(isBarrier(type)?1/3:0))*Math.PI/4,c=Math.cos(angle),s=Math.sin(angle);
  const project=(x,y)=>({x:p.x+c*x-s*y,y:p.y+(s*x+c*y)/1.6});
  const r=type===FENCE?.112:d.variant==='gate'?.27:d.variant==='end'?.11:bend?.15:.185,sign=p.flip?1:-1;
  const a=project(-r,bend?-sign*r:0),b=project(r,bend?sign*r:0),control=bend?project(r,-sign*r):null;
  const mix=(e,f,t)=>({x:e.x+(f.x-e.x)*t,y:e.y+(f.y-e.y)*t});
  const at=!bend?t=>mix(a,b,t):wall?t=>t<.5?mix(a,control,t*2):mix(control,b,t*2-1):
   t=>mix(mix(a,control,t),mix(control,b,t),t);
  const end=(q,near)=>({...q,dx:q.x-near.x,dy:q.y-near.y});
  const spans=d.variant==='gate'?[[0,.27],[.73,1]]:wall&&bend?[[0,.5],[.5,1]]:[[0,1]];
  return {at,spans,ends:[a,b],ports:[end(a,control??b),d.variant==='end'?null:end(b,control??a)]};
 }

 // Follow the actual connectors. Along a shared port, average across both
 // pieces so a 45-degree turn reads as one continuous worn track.
 function meadowTread(paths){
  const gentle=t=>{const u=Math.max(0,Math.min(1,t));return u*u*(3-2*u);};
  const portOf=(path,side)=>{
   const end=path.line.ports[side];
   if(end)for(const other of paths)if(other!==path){
    const j=other.line.ports.findIndex(p=>p&&distance(p,end)<.016);
    if(j!==-1)return t=>other.line.at(j===0?t:1-t);
   }
  };
  return paths.map(path=>{
   const a=portOf(path,0),b=portOf(path,1),at=path.line.at;
   function sample(t){
    return t<0&&a?a(-t):t>1&&b?b(t-1):at(t);
   }
   const points=[];
   for(let k=0;k<=16;k++){
    const t=k/16,p=at(t);
    // Broad, soft corners with no change to anchors, cost or saved turns.
    let x=0,y=0;
    for(let j=-6;j<=6;j++){
     const q=sample(t+j/7.6),weight=7-Math.abs(j);
     x+=q.x*weight;y+=q.y*weight;
    }
    x/=49;y/=49;
    const keep=(!a?gentle(t*3):1)*(!b?gentle((1-t)*3):1);
    x=p.x+(x-p.x)*keep;y=p.y+(y-p.y)*keep;
    const wx=.014*Math.sin(x*6+y*8.9)+.003*Math.sin(y*19-x*14);
    const wy=.010*Math.sin(x*6.2-y*7.7)+.002*Math.sin(x*19+y*10);
    const depth=gentle((y-2.46)/1.78);
    const radius=(.084+.069*depth)*(1+.056*Math.sin(x*11+y*17)+.041*Math.sin(y*31-x*8));
    const cap=(a?1:.80+.20*gentle(t*3))*(b?1:1-(path.taper?.43:.20)*gentle((t-.55)/.45));
    points.push({x:x+wx*keep,y:y+wy*keep,t,radius:radius*cap});
   }
   for(let k=0;k<points.length;k++){
    const p=points[Math.max(0,k-1)],q=points[Math.min(points.length-1,k+1)],d=distance(p,q)||1;
    points[k].nx=(p.y-q.y)*1.6/d;points[k].ny=(q.x-p.x)/d;
   }
   return {points};
  });
 }
 const facing=(a,b)=>{
  const dot=a.dx*b.dx+2.56*a.dy*b.dy;
  return dot/(Math.hypot(a.dx,1.6*a.dy)*Math.hypot(b.dx,1.6*b.dy));
 };
 function attachment(p,end,index){
  const port=shape(p).ports[index];
  return {...p,x:p.x+end.x-port.x,y:p.y+end.y-port.y};
 }
 function snap(p,neighbors){
  const line=shape(p);
  if(!line)return p;
  let nearest=null,best=.072;
  for(const q of neighbors){
   if(q.id===p.id||family(q.id)!==family(p.id))continue;
   for(const end of shape(q)?.ports??[])for(const [index,port] of line.ports.entries()){
    if(!end||!port)continue;
    const gap=distance(end,port);
    if(gap>=best||facing(end,port)>(isBarrier(p.id)?.02:-.68))continue;
    best=gap;nearest=attachment(p,end,index);
   }
  }
  return nearest??p;
 }
 function extensions(id,end,target,turn){
  const choices=[];
  for(let t=0;t<8;t++)for(const flip of isBend(id)?[false,true]:[false]){
   for(const index of [0,1]){
    if(turn!==undefined&&t!==turn||index===1&&spec(id).variant==='end')continue;
    const p=attachment({id,x:end.x,y:end.y,turn:t,flip},end,index);
    const ports=shape(p).ports;
    if(facing(ports[index],end)>(isBarrier(id)?.02:-.68))continue;
    choices.push({p,end:ports[1-index],gap:distance(ports[1-index]??shape(p).ends[1-index],target)});
   }
  }
  return choices.sort((a,b)=>a.gap-b.gap);
 }
 const bags={lower:'bambooDecor',meadow:'meadowDecor'};
 const home={lower:{x:1.32,y:-.85},meadow:{x:1.27,y:3.73}};
 const regionLabel={lower:'그늘 대숲',meadow:'바람들판'};
 const state=(s,region='lower')=>s.world[bags[region]]??={items:[],unlocked:{}};
 const records=(s,region)=>region?s.world?.[bags[region]]?.items??[]:
  [...(s.world?.bambooDecor?.items??[]),...(s.world?.meadowDecor?.items??[])];
 function meadowApproach(s){
  const arch=W.meadowRuin(s);
  return arch&&{x:arch.x,y:arch.y+.22,turn:2};
 }
 function meadowStarter(s){
  const starter=s.world.meadowDecor?.firstTrail;
  return !starter?.done&&records(s,'meadow').find(p=>p.id===starter?.id&&p.stored);
 }
 function grantMeadowStarter(s,event){
  if(!W.areaOpen(s,'meadow')||s.world.meadowDecor?.firstTrail)return;
  const items=records(s,'meadow');
  if(items.some(p=>!p.stored&&family(p.id)==='gravel'))return;
  const saved=items.find(p=>p.stored&&typeOf(p.id)===GRAVEL);
  const id=saved?.id??nextId(s,GRAVEL);
  if(!id)return;
  const bag=state(s,'meadow');
  if(!saved){
   bag.items.push({id,...(meadowApproach(s)??{...home.meadow,turn:2}),flip:false,stored:true});
   event(s,'meadow-decor-reward','첫 오솔길을 놓을 수 있게 곧은 마사토길 1개를 보관함에 넣었어요.',
    {region:'meadow',viewPoint:meadowApproach(s)??home.meadow});
  }
  bag.firstTrail={id,done:false};
 }
 function completeMeadowStarter(s,placed,event){
  const starter=s.world.meadowDecor?.firstTrail;
  const first=starter&&!starter.done&&placed.find(p=>p.id===starter.id);
  if(!first)return;
  starter.done=true;
  event(s,'trail','억새숲에 첫 오솔길을 놓았어요.',{region:'meadow',viewPoint:{x:first.x,y:first.y}});
 }
 const placed=(s,type)=>W.areaOpen(s,'lower')?records(s,'lower').filter(p=>!p.stored&&typeOf(p.id)===type):[];
 const basins=s=>placed(s,BASIN);
 const basin=(s,id)=>basins(s).find(p=>p.id===id);
 const water=s=>records(s,'lower').reduce((n,p)=>n+(p.water??0),0);
 const basinMouth=p=>({x:p.x,y:p.y-.038});
 const banks=(p,reach=.104)=>[-1,1].map(side=>({x:p.x+side*reach,y:p.y-.024,heading:-side}));
 function collectRain(s,rain){
  for(const p of basins(s)){
   const amount=p.water??0;
   if(rain>0){
    // 잎 끝 아래에 놓인 돌확은 빗물이 더 모인다(synergy.js, 한 단계).
    const collected=Math.min(BASIN_CAPACITY-amount,rain*.095*(typeof module==='object'?require('./synergy.js'):globalThis.ForestSynergy).basinRain(s,p));
    if(collected>0){p.water=amount+collected;s.ledger.rain+=collected;}
   }else if(amount>0){
    const lost=Math.min(amount,.005+s.weather.wind*.00012);
    p.water=amount-lost;s.ledger.evaporation+=lost;
   }
  }
 }
 function hearChime(s,actor,from){
  if(!from||s.weather.wind<14||s.weather.wind>=55||s.environment.storm||
     s.worldTick-(actor.bambooChime?.tick??-Infinity)<90||!pointInRegion(s,actor,'lower'))return null;
  const p=placed(s,CHIME).filter(q=>distance(from,q)>.21&&distance(actor,q)<=.21)
   .sort((a,b)=>distance(a,actor)-distance(b,actor))[0];
  return p?actor.bambooChime={id:p.id,x:p.x,y:p.y,tick:s.worldTick,layout:s.layoutRevision}:null;
 }
 function chimeLook(s,actor){
  const q=actor?.bambooChime;
  return q&&q.layout===s.layoutRevision&&q.tick<=s.worldTick&&s.worldTick-q.tick<2?q:null;
 }
 const unlockKey=id=>typeOf(id)??typeOf('bamboo-decor-'+id);
 const unlocked=(s,id)=>{
  const type=unlockKey(id),d=spec(type);
  return !!(d&&s.world[bags[d.region]]?.unlocked[type]);
 };
 // Gravel can continue across the dry apron to the south lip of the
 // editable creek. Keep saved coordinates valid if the channel later moves.
 const gravelBounds={...W.MEADOW_BAND,y0:W.REGIONS.south.y0};
 const pointInRegion=(s,p,region,id=p.id)=>W.inside(s,p,region==='lower'?W.BAMBOO_BAND:
  family(id)==='gravel'?gravelBounds:W.MEADOW_BAND)&&W.areaContains(s,p);
 const usable=(s,p,region,id)=>pointInRegion(s,p,region,id)&&W.inside(s,p,W.accessTravel(s))&&W.travelSite(s,p)&&
  (family(id)!=='gravel'||W.southBank(s,p))&&!W.inWater(s,p)&&!W.inStream(s,p)&&!W.streamFlooded(s,p);
 function nextId(s,type,reserved=new Set()){
  const d=spec(type);
  if(!d)return null;
  const used=new Set(records(s,d.region).map(p=>p.id));
  for(let i=1;i<=d.limit;i++)if(!used.has(type+'-'+i)&&!reserved.has(type+'-'+i))return type+'-'+i;
  return null;
 }
 function locked(s,type){
  const d=spec(type);
  if(d&&!W.areaOpen(s,d.region))return regionLabel[d.region]+'이 열리면 놓을 수 있어요.';
  return unlocked(s,type)?'':d?.goal??'';
 }
 function pose(p){
  const d=spec(p?.id);
  if(!d)return null;
  let frame=d.frame,width=d.width;
  if(d.type===PEBBLES){
   const variant=((+p.id.slice(PEBBLES.length+1)||1)-1)%PEBBLE_WIDTHS.length;
   width=PEBBLE_WIDTHS[variant];
   frame=[variant*frame[2],...frame.slice(1)];
  }
  return {...p,name:d.name,width,height:width*frame[3]/frame[2]/1.6,flat:!d.base,aboveSnow:d.aboveSnow,frame,region:d.region,art:d.art};
 }
 function footprint(p){
  const d=spec(p?.id);
  if(!d?.base)return null;
  const radius=d.width*d.base/2;
  return {id:p.id,x0:p.x-radius,x1:p.x+radius,y0:p.y-radius*.35,y1:p.y+radius*.23,bambooDecor:true};
 }
 function footprints(p){
  if(isModule(p)&&isBarrier(p.id))return fenceBases(p).map(({x,y,rx,ry})=>({id:p.id,x0:x-rx,x1:x+rx,y0:y-ry,y1:y+ry,bambooDecor:true}));
  const box=footprint(p);
  return box?[box]:[];
 }
 // Paths are walkable. Sample the same curve as the painter, independently of walls.
 function pathSoil(p){
  if(family(p.id)==='dirt'){
   const line=shape({...p,turn:p.turn??0});
   return Array.from({length:11},(_,i)=>{
    const {x,y}=line.at(i/10);
    return {id:p.id,x0:x-.074,x1:x+.074,y0:y-.046,y1:y+.046,pathSoil:true};
   });
  }
  if(![PEBBLES,'bamboo-decor-slab-path'].includes(typeOf(p.id)))return [];
  const {x,y,width,height}=pose(p);
  return [{id:p.id,x0:x-width*.42,x1:x+width*.42,y0:y-height*.44,y1:y+height*.44,pathSoil:true}];
 }
 function forageGround(s){
  const rect=(p,x,y)=>({x0:p.x-x,x1:p.x+x,y0:p.y-y,y1:p.y+y});
  return records(s,'lower').flatMap(p=>{
   const d=spec(p.id);
   if(p.stored||d.base)return [];
   // A new sprout should also miss low objects that leave established roots alone.
   const road=family(p.id)==='dirt'&&shape({...p,turn:p.turn??0});
   if(road)return Array.from({length:11},(_,i)=>rect(road.at(i/10),.059,.037));
   const {width,height}=pose(p);
   return [rect(p,width*.47,height*.41)];
  });
 }
 function fenceBases(p){
  const line=shape(p);
  const wall=family(p.id)==='stone-wall';
  return line.spans.flatMap(([a,b])=>{
   const steps=wall?Math.max(1,Math.ceil(distance(line.at(a),line.at(b))/.031)):7;
   return Array.from({length:steps+1},(_,i)=>({id:p.id,type:wall?'meadow-wall':'bamboo-fence',
    ...line.at(a+(b-a)*i/steps),rx:.025,ry:.014}));
  });
 }
 function walls(s){
  const active=records(s).filter(p=>!p.stored&&W.areaOpen(s,spec(p.id)?.region));
  return active.flatMap(p=>isModule(p)&&isBarrier(p.id)?fenceBases(p):
   typeOf(p.id)===ROOF?roofPosts(p):[]);
 }
 function sharesPost(box,b,neighbors){
  if(!b.bambooDecor||!isBarrier(box.id)||family(box.id)!==family(b.id))return false;
  const first=neighbors.find(q=>q.id===box.id),other=neighbors.find(q=>q.id===b.id);
  if(!first||!other)return false;
  const center=z=>({x:(z.x0+z.x1)/2,y:(z.y0+z.y1)/2});
  return !!shape(first)?.ports.some(a=>a&&shape(other)?.ports.some(z=>z&&distance(a,z)<.009&&facing(a,z)<=.02&&
   distance(a,center(box))<.055&&distance(a,center(b))<.055));
 }
 function sites(s,positions={},restore){
  if(!W.areaOpen(s,'lower')&&!W.areaOpen(s,'meadow'))return [];
  const installed=records(s),placed=installed.flatMap(p=>p.id===restore?.id||p.stored&&!positions[p.id]?[]:[{...p,...positions[p.id],id:p.id}]);
  for(const [id,p] of Object.entries(positions))if(spec(id)&&!installed.some(row=>row.id===id))placed.push({...p,id});
  if(spec(restore?.id))placed.push(restore);
  return placed.filter(p=>{const d=spec(p.id);return d&&W.areaOpen(s,d.region)&&pointInRegion(s,p,d.region);}).map(pose);
 }
 function candidates(s,near,id){
  const region=spec(id)?.region??'lower';
  const seed=near&&usable(s,near,region,id)?{x:near.x,y:near.y}:home[region];
  const out=[seed];
  for(let r=.075;r<=.81;r+=.075)for(let i=0;i<12;i++){
   const a=i*Math.PI/6;
   out.push({x:seed.x+r*Math.cos(a),y:seed.y+r*.66*Math.sin(a)});
  }
  for(let y=-.53;y>=W.BAMBOO_BAND.y0+.22;y-=.22)for(const x of [.38,.75,1.14,1.51,1.89,2.26,2.65])out.push({x,y});
  if(region==='meadow')for(let y=3.22;y<=4.82;y+=.22)for(const x of [.42,.78,1.13,1.54,1.92,2.30,2.65])out.push({x,y});
  return out.filter(p=>usable(s,p,region,id));
 }
 function check(s,id,q,blocks,neighbors,purchased=false,restoring=false,reserved){
  const d=spec(id),existing=records(s).find(p=>p.id===id);
  if(!d||!W.areaOpen(s,d.region))throw Error((regionLabel[d?.region]??'지역')+'이 열려야 놓을 수 있어요.');
  if(existing?!!existing.stored!==restoring:!purchased||id!==nextId(s,d.type,reserved)||locked(s,d.type))
   throw Error('보유한 사물과 해금 조건을 확인해 주세요.');
  const p={id,x:q.x,y:q.y,flip:q.flip??existing?.flip??false};
  if(d.type===BASIN&&existing?.water!==undefined)p.water=existing.water;
  const turn=q.turn??existing?.turn??(d.module?0:undefined);
  if(turn!==undefined){
   if(!family(id)||!validTurn(turn))throw Error('조각의 방향을 확인해 주세요.');
   p.turn=turn;
  }
  const height=d.width*d.frame[3]/d.frame[2]/1.6,line=shape(p),boxes=footprints(p);
  const corners=line?Array.from({length:13},(_,i)=>line.at(i/12)).flatMap(q=>[
   {x:q.x-.027,y:q.y-.015},{x:q.x+.027,y:q.y+.015}]):boxes.length?boxes.flatMap(box=>[{x:box.x0,y:box.y0},{x:box.x1,y:box.y1}]):[
   {x:p.x-d.width*.36,y:p.y-height*.37},{x:p.x+d.width*.36,y:p.y+height*.32}];
  if(line&&d.module==='gravel'){
   // Test both verges as well as the centre, including diagonal and bent pieces.
   for(let i=0;i<=12;i++){
    const t=i/12,mid=line.at(t),a=line.at(t-.01),b=line.at(t+.01);
    const len=distance(a,b),dx=(b.y-a.y)*1.6*.058/len,dy=(a.x-b.x)*.058/len/1.6;
    for(const v of [-1,0,1])if(!usable(s,{x:mid.x+v*dx,y:mid.y+v*dy},d.region,id))
     throw Error('마사토길은 바람들판과 시냇물 남쪽의 마른 땅에 놓을 수 있어요.');
   }
  }
  if(typeof p.flip!=='boolean'||![p,...corners].every(q=>usable(s,q,d.region,id)&&
   !blocks.some(b=>d.region==='meadow'&&String(b.id).startsWith('meadow-puddle-')&&W.inside(s,q,b))))
   throw Error(regionLabel[d.region]+' 안쪽의 마른 땅을 골라 주세요.');
  if(!boxes.length&&neighbors.some(old=>old.id!==id&&(line&&isModule(old)?family(old.id)===family(id):typeOf(old.id)===d.type)&&
   Math.hypot(p.x-old.x,(p.y-old.y)*1.6)<d.width*.34))throw Error('같은 장식은 조금 떨어뜨려 놓아주세요.');
  if(boxes.some(box=>blocks.some(b=>b.id!==id&&!b.sightlineOnly&&W.boxesOverlap(box,b)&&!sharesPost(box,b,neighbors))))
   throw Error('설치된 사물이나 식물 밑동과 간격을 두어 주세요.');
  if((line&&isBarrier(id)||d.type===ROOF)&&s.individuals.some(q=>q.active&&!q.mounted&&boxes.some(b=>W.inside(s,q,b))))
   throw Error('친구가 자리를 비운 뒤 울타리를 놓아 주세요.');
  return p;
 }
 function award(s,type,event,point){
  const d=spec(type);
  if(!d?.goal||unlocked(s,type)||!W.areaOpen(s,d.region))return false;
  const id=nextId(s,type);
  if(!id)return false;
  const bag=state(s,d.region);
  bag.unlocked[type]=true;
  bag.items.push({id,...home[d.region],flip:false,stored:true});
  event(s,d.region==='lower'?'bamboo-decor-reward':'meadow-decor-reward',d.name+' 1개를 받았어요. 꾸미기 보관함에서 꺼낼 수 있어요.',
   point?{region:d.region,viewPoint:{x:point.x,y:point.y}}:{region:d.region});
  return true;
 }
 function afterPlacement(s,event,point){
  if(new Set(records(s,'lower').filter(p=>!p.stored).map(p=>typeOf(p.id))).size>=3)award(s,'bamboo-decor-chime',event,point);
 }
 function observe(s,view,shown,Env,BambooLife,event){
  if(W.areaOpen(s,'meadow')){
   if(view&&pointInRegion(s,view,'meadow')){
    if(s.weather.wind>=60)award(s,FLAG,event,view);
    if(Env.weatherKey(s)==='sun'&&['night','deep'].includes(Env.timeKey(s)))award(s,LANTERN,event,view);
   }
   if(shown&&!unlocked(s,SUN_ROCK)){
    const resting=s.individuals.find(p=>p.active&&!p.mounted&&p.motion?.tick===s.worldTick&&p.motion.kind==='rest'&&
     pointInRegion(s,p,'meadow')&&shown(p));
    if(resting)award(s,SUN_ROCK,event,resting);
   }
  }
  if(!W.areaOpen(s,'lower'))return;
  if(view&&pointInRegion(s,view,'lower')&&['dusk','night','deep'].includes(Env.timeKey(s)))
   award(s,LAMP,event,view);
  if(!shown||unlocked(s,'rain-basin'))return;
  const drinking=s.individuals.find(p=>p.active&&!p.mounted&&p.motion?.tick===s.worldTick&&p.motion.kind==='drink'&&
   p.motion.water>0&&pointInRegion(s,p,'lower')&&shown(p));
  const used=BambooLife.dudeogi(s)?.used;
  const point=drinking||(used?.kind==='drink'&&s.worldTick-used.tick<=2&&pointInRegion(s,used,'lower')&&shown(used)?used:null);
  if(point)award(s,'bamboo-decor-rain-basin',event,point);
 }
 function roofPosts(p){
  return [-.173,.173].map(dx=>({id:p.id,type:'decor-roof-post',x:p.x+dx,y:p.y,rx:.028,ry:.016}));
 }
 function meadowSeats(s){
  if(!W.areaOpen(s,'meadow'))return [];
  const sitting={[STONE_BENCH]:1,'meadow-decor-wood-platform':2,[SUN_ROCK]:1,[ROOF]:2};
  return records(s,'meadow').flatMap(p=>{
   const type=typeOf(p.id),count=sitting[type];
   if(p.stored||!count)return [];
   return Array.from({length:count},(_,i)=>({id:p.id,slot:i,type,x:p.x+(count===1?0:(i-.5)*.16),y:p.y-.022}));
  });
 }
 function meadowRoof(s,p){
  if(!p?.stroll?.decorSeat)return null;
  const t=p.stroll;
  if(t.arrivedAt==null||t.layout!==s.layoutRevision)return null;
  return meadowSeats(s).find(q=>q.id===t.decorSeat&&q.slot===t.decorSlot&&q.type===ROOF&&distance(q,p)<.055)??null;
 }
 // A low wall shelters the whole bench when its solid span crosses the
 // incoming wind at the middle of the seats. A gate's opening stays open.
 const THATCH_COVER=.90;
 function thatchWindbreak(s,id){
  if(typeOf(id)!==ROOF||!W.areaOpen(s,'meadow'))return null;
  const items=records(s,'meadow'),house=items.find(p=>p.id===id&&!p.stored);
  if(!house)return null;
  const dir=s.weather.wind_dir??0,c=Math.cos(dir),sn=Math.sin(dir);
  const x=house.x,y=house.y-.022;
  let best=null,reach=.44;
  for(const z of items){
   if(z.stored||family(z.id)!=='stone-wall'||Math.abs(z.x-x)>.72||Math.abs(z.y-y)>.45)continue;
   const line=shape(z);
   if(!line)continue;
   for(const [from,to] of line.spans){
    const a=line.at(from),b=line.at(to),dx=b.x-a.x,dy=(b.y-a.y)*1.6;
    const cross=dy*c-dx*sn;
    if(Math.abs(cross)<.38*Math.hypot(dx,dy))continue;
    const u=((y-a.y)*1.6*c-(x-a.x)*sn)/cross;
    if(u<0||u>1)continue;
    const gap=(x-a.x-u*dx)*c+((y-a.y)*1.6-u*dy)*sn;
    if(gap>0&&gap<reach){best=z;reach=gap;}
   }
  }
  return best;
 }
 function meadowWindCover(s,p){
  if(!W.areaOpen(s,'meadow')||!pointInRegion(s,p,'meadow'))return 0;
  const seat=meadowRoof(s,p);
  if(seat)return thatchWindbreak(s,seat.id)?1:THATCH_COVER;
  const angle=s.weather.wind_dir??0,c=Math.cos(angle),sn=Math.sin(angle);
  let cover=0;
  for(const z of records(s,'meadow')){
   if(z.stored||!isBarrier(z.id)||distance(z,p)>.56)continue;
   const line=shape(z);
   if(!line)continue;
   for(const [from,to] of line.spans)for(let i=0;i<=5;i++){
    const q=line.at(from+(to-from)*i/5),dx=p.x-q.x,dy=(p.y-q.y)*1.6;
    const lee=dx*c+dy*sn,side=Math.abs(dx*sn-dy*c);
    if(lee>0&&lee<.30&&side<.085)cover=Math.max(cover,.47*(1-lee/.36)*(1-side/.14));
   }
  }
  return cover;
 }
 function validateBag(s,region){
  const d=s.world[bags[region]];
  if(d===undefined)return;
  const owned=W.withOwnedAreas(s),fixed=Object.values(allCatalog).filter(t=>t.region===region&&t.goal).map(t=>t.type);
  const ids=new Set();
  const valid=d&&Array.isArray(d.items)&&d.unlocked&&typeof d.unlocked==='object'&&!Array.isArray(d.unlocked)&&
   W.areaOpen(owned,region)&&Object.entries(d.unlocked).every(([k,v])=>fixed.includes(k)&&v===true)&&d.items.every(p=>{
    const a=spec(p?.id);
    if(!a||a.region!==region||a.module&&!validTurn(p.turn)||ids.has(p.id)||typeof p.flip!=='boolean'||p.stored!==undefined&&p.stored!==true||
     p.water!==undefined&&(a.type!==BASIN||!Number.isFinite(p.water)||p.water<0||p.water>BASIN_CAPACITY)||
     p.turn!==undefined&&(!family(p.id)||!validTurn(p.turn))||
     !pointInRegion(owned,p,region)||a.goal&&!d.unlocked[a.type])return false;
    const slot=Number(p.id.slice(a.type.length+1));
    if(p.id!==a.type+'-'+slot||!Number.isInteger(slot)||slot<1||slot>a.limit)return false;
    ids.add(p.id);return true;
   })&&Object.keys(d.unlocked).every(type=>d.items.some(p=>typeOf(p.id)===type));
  if(!valid)throw Error(regionLabel[region]+' 꾸미기 보관 기록을 확인해 주세요.');
  if(d.firstTrail!==undefined){
   const first=d.firstTrail,record=d.items.find(p=>p.id===first?.id);
   if(region!=='meadow'||!first||typeof first.done!=='boolean'||!record||
      (first.done?family(record.id)!=='gravel':typeOf(record.id)!==GRAVEL)||
      !first.done&&!record.stored)throw Error('억새숲 첫 오솔길 기록을 확인해 주세요.');
  }
 }
 function validate(s){
  for(const region of Object.keys(bags))validateBag(s,region);
  for(const actor of [...s.individuals,s.world.bambooLife?.dudeogi]){
   const q=actor?.bambooChime;
   if(q!==undefined&&(!q||typeOf(q.id)!==CHIME||!pointInRegion(s,q,'lower')||
    !Number.isSafeInteger(q.tick)||q.tick<0||q.tick>s.worldTick||
    !Number.isSafeInteger(q.layout)||q.layout<0||q.layout>s.layoutRevision))
    throw Error('대나무 풍경 반응 기록을 확인해 주세요.');
  }
 }
 return {LAMP,LAMP_RADIUS,LAMP_HEAT,lampLit,lampWarmth,pathSoil,meadowTread,ART,PEBBLES,ROAD,BEND,FENCE,catalog,meadowCatalog,GRAVEL,WALL,ROOF,SUN_ROCK,STONE_BENCH,FLAG,LANTERN,BASIN,CHIME,BASIN_CAPACITY,bags,isBarrier,isBend,moduleTypes,moduleName,meadowSeats,meadowRoof,THATCH_COVER,thatchWindbreak,meadowWindCover,meadowApproach,meadowStarter,grantMeadowStarter,completeMeadowStarter,typeOf,spec,state,records,unlocked,nextId,locked,pose,footprint,footprints,forageGround,walls,sharesPost,sites,candidates,check,afterPlacement,observe,validate,family,isModule,distance,step,shape,snap,extensions,basins,basin,banks,basinMouth,water,collectRain,hearChime,chimeLook};
});
