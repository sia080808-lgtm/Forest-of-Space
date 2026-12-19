(function(root,factory){
 const api=factory(typeof module==='object'?require('./world.js'):root.ForestWorld);
 if(typeof module==='object')module.exports=api;else root.ForestBambooDecor=api;
})(globalThis,function(W){
 'use strict';

 const ART='assets/forest/regions/bamboo-grove/decor/placement-atlas.webp';
 const PEBBLES='bamboo-decor-pebble-path';
 const raisedGround=new Set(['slab-path','pebble-path','twig-pile','pinecones']);
 const rows=[
  ['straight-path','곧은 흙길',3,.46,0,[33,108,274,90]],
  ['curved-path','굽은 흙길',3,.39,0,[350,47,238,190]],
  ['slab-path','넓적 디딤돌',5,.38,0,[633,70,266,150]],
  ['pebble-path','작은 징검돌',4,.29,0,[965,67,209,149]],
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
  ['pinecones','솔방울',2,.12,0,[990,812,168,109]],
  ['wildflowers','흰 들꽃 장식',4,.19,.30,[1238,779,255,167]]
 ];
 const catalog=Object.freeze(Object.fromEntries(rows.map(([kind,name,price,width,base,frame,goal],index)=>{
  const type='bamboo-decor-'+kind;
  return [type,Object.freeze({type,name,price,width,base,aboveSnow:raisedGround.has(kind),frame,index,goal,limit:index<5?24:12})];
 })));
 const typeOf=id=>{
  if(typeof id!=='string')return null;
  const type=id.replace(/-\d+$/,'');
  return Object.hasOwn(catalog,type)?type:null;
 };
 const spec=id=>catalog[typeOf(id)]??null;
 const ROAD='bamboo-decor-straight-path',BEND='bamboo-decor-curved-path',FENCE='bamboo-decor-fence';
 const family=id=>typeOf(id)===FENCE?'fence':[ROAD,BEND].includes(typeOf(id))?'dirt':null;
 const isModule=p=>p.turn!==undefined&&!!family(p.id);
 const validTurn=turn=>Number.isInteger(turn)&&turn>=0&&turn<8;
 const distance=(a,b)=>Math.hypot(a.x-b.x,1.6*(a.y-b.y));
 const step=(turn,amount=1)=>(turn+amount+8)%8;
 function shape(p){
  if(!isModule(p))return null;
  const type=typeOf(p.id),bend=type===BEND;
  // Offset the fence's compass angles slightly so its upright posts remain visible end-on.
  const angle=(p.turn+(type===FENCE?1/3:0))*Math.PI/4,c=Math.cos(angle),s=Math.sin(angle);
  const project=(x,y)=>({x:p.x+c*x-s*y,y:p.y+(s*x+c*y)/1.6});
  const r=type===FENCE?.112:bend?.15:.185,d=p.flip?1:-1;
  const a=project(-r,bend?-d*r:0),b=project(r,bend?d*r:0),control=bend?project(r,-d*r):null;
  const at=t=>control?{
   x:(1-t)**2*a.x+2*t*(1-t)*control.x+t*t*b.x,
   y:(1-t)**2*a.y+2*t*(1-t)*control.y+t*t*b.y
  }:{x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t};
  const end=(q,near)=>({...q,dx:q.x-near.x,dy:q.y-near.y});
  return {at,ports:[end(a,control??b),end(b,control??a)]};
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
    const gap=distance(end,port);
    if(gap>=best||facing(end,port)>(family(p.id)==='fence'?.02:-.68))continue;
    best=gap;nearest=attachment(p,end,index);
   }
  }
  return nearest??p;
 }
 function extensions(id,end,target,turn){
  const kind=family(id),choices=[];
  for(let t=0;t<8;t++)for(const flip of typeOf(id)===BEND?[false,true]:[false]){
   for(const index of [0,1]){
    if(turn!==undefined&&t!==turn)continue;
    const p=attachment({id,x:end.x,y:end.y,turn:t,flip},end,index);
    const ports=shape(p).ports;
    if(facing(ports[index],end)>(kind==='fence'?.02:-.68))continue;
    choices.push({p,end:ports[1-index],gap:distance(ports[1-index],target)});
   }
  }
  return choices.sort((a,b)=>a.gap-b.gap);
 }
 const state=s=>s.world.bambooDecor??={items:[],unlocked:{}};
 const records=s=>s.world.bambooDecor?.items??[];
 const unlocked=(s,id)=>!!s.world.bambooDecor?.unlocked[typeOf(id)];
 const pointInGrove=(s,p)=>W.inside(s,p,W.BAMBOO_BAND)&&W.areaContains(s,p);
 const usable=(s,p)=>pointInGrove(s,p)&&W.inside(s,p,W.accessTravel(s))&&W.travelSite(s,p)&&!W.inWater(s,p)&&!W.inStream(s,p)&&!W.streamFlooded(s,p);
 function nextId(s,type,reserved=new Set()){
  const d=spec(type);
  if(!d)return null;
  const used=new Set(records(s).map(p=>p.id));
  for(let i=1;i<=d.limit;i++)if(!used.has(type+'-'+i)&&!reserved.has(type+'-'+i))return type+'-'+i;
  return null;
 }
 function locked(s,type){
  if(!W.areaOpen(s,'lower'))return '그늘 대숲이 열리면 놓을 수 있어요.';
  return unlocked(s,type)?'':spec(type)?.goal??'';
 }
 function pose(p){
  const d=spec(p?.id);
  return d&&{...p,name:d.name,width:d.width,height:d.width*d.frame[3]/d.frame[2]/1.6,flat:!d.base,aboveSnow:d.aboveSnow,frame:d.frame};
 }
 function footprint(p){
  const d=spec(p?.id);
  if(!d?.base)return null;
  const radius=d.width*d.base/2;
  return {id:p.id,x0:p.x-radius,x1:p.x+radius,y0:p.y-radius*.35,y1:p.y+radius*.23,bambooDecor:true};
 }
 function footprints(p){
  if(isModule(p)&&family(p.id)==='fence')return fenceBases(p).map(({x,y,rx,ry})=>({id:p.id,x0:x-rx,x1:x+rx,y0:y-ry,y1:y+ry,bambooDecor:true}));
  const box=footprint(p);
  return box?[box]:[];
 }
 function fenceBases(p){
  const line=shape(p);
  return Array.from({length:8},(_,i)=>({id:p.id,type:'bamboo-fence',...line.at(i/7),rx:.025,ry:.014}));
 }
 function walls(s){
  if(!W.areaOpen(s,'lower'))return [];
  return records(s).filter(p=>!p.stored&&isModule(p)&&family(p.id)==='fence').flatMap(fenceBases);
 }
 function sharesPost(box,b,neighbors){
  if(!b.bambooDecor||family(box.id)!=='fence'||family(b.id)!=='fence')return false;
  const first=neighbors.find(q=>q.id===box.id),other=neighbors.find(q=>q.id===b.id);
  if(!first||!other)return false;
  const center=z=>({x:(z.x0+z.x1)/2,y:(z.y0+z.y1)/2});
  return !!shape(first)?.ports.some(a=>shape(other)?.ports.some(z=>distance(a,z)<.009&&facing(a,z)<=.02&&
   distance(a,center(box))<.055&&distance(a,center(b))<.055));
 }
 function sites(s,positions={},restore){
  if(!W.areaOpen(s,'lower'))return [];
  const installed=records(s),placed=installed.flatMap(p=>p.id===restore?.id||p.stored&&!positions[p.id]?[]:[{...p,...positions[p.id],id:p.id}]);
  for(const [id,p] of Object.entries(positions))if(spec(id)&&!installed.some(row=>row.id===id))placed.push({...p,id});
  if(spec(restore?.id))placed.push(restore);
  return placed.filter(p=>pointInGrove(s,p)).map(pose);
 }
 function candidates(s,near){
  const seed=near&&pointInGrove(s,near)?{x:near.x,y:near.y}:{x:1.32,y:-.85};
  const out=[seed];
  for(let r=.075;r<=.81;r+=.075)for(let i=0;i<12;i++){
   const a=i*Math.PI/6;
   out.push({x:seed.x+r*Math.cos(a),y:seed.y+r*.66*Math.sin(a)});
  }
  for(let y=-.53;y>=W.BAMBOO_BAND.y0+.22;y-=.22)for(const x of [.38,.75,1.14,1.51,1.89,2.26,2.65])out.push({x,y});
  return out.filter(p=>usable(s,p));
 }
 function check(s,id,q,blocks,neighbors,purchased=false,restoring=false,reserved){
  const d=spec(id),existing=records(s).find(p=>p.id===id);
  if(!d||!W.areaOpen(s,'lower'))throw Error('그늘 대숲이 열려야 놓을 수 있어요.');
  if(existing?!!existing.stored!==restoring:!purchased||id!==nextId(s,d.type,reserved)||locked(s,d.type))
   throw Error('보유한 사물과 해금 조건을 확인해 주세요.');
  const p={id,x:q.x,y:q.y,flip:q.flip??existing?.flip??false};
  const turn=q.turn??existing?.turn;
  if(turn!==undefined){
   if(!family(id)||!validTurn(turn))throw Error('조각의 방향을 확인해 주세요.');
   p.turn=turn;
  }
  const art=pose(p),line=shape(p),boxes=footprints(p);
  const corners=line?Array.from({length:13},(_,i)=>line.at(i/12)).flatMap(q=>[
   {x:q.x-.027,y:q.y-.015},{x:q.x+.027,y:q.y+.015}]):boxes.length?boxes.flatMap(box=>[{x:box.x0,y:box.y0},{x:box.x1,y:box.y1}]):[
   {x:p.x-d.width*.36,y:p.y-art.height*.37},{x:p.x+d.width*.36,y:p.y+art.height*.32}];
  if(typeof p.flip!=='boolean'||![p,...corners].every(q=>usable(s,q)))
   throw Error('그늘 대숲 안쪽의 마른 땅을 골라 주세요.');
  if(!boxes.length&&neighbors.some(old=>old.id!==id&&(line&&isModule(old)?family(old.id)===family(id):typeOf(old.id)===d.type)&&
   Math.hypot(p.x-old.x,(p.y-old.y)*1.6)<d.width*.34))throw Error('같은 장식은 조금 떨어뜨려 놓아주세요.');
  if(boxes.some(box=>blocks.some(b=>b.id!==id&&!b.sightlineOnly&&W.boxesOverlap(box,b)&&!sharesPost(box,b,neighbors))))
   throw Error('설치된 사물이나 식물 밑동과 간격을 두어 주세요.');
  if(line&&family(id)==='fence'&&s.individuals.some(q=>q.active&&!q.mounted&&boxes.some(b=>W.inside(s,q,b))))
   throw Error('친구가 자리를 비운 뒤 울타리를 놓아 주세요.');
  return p;
 }
 function award(s,kind,event,point){
  const type='bamboo-decor-'+kind;
  if(unlocked(s,type)||!W.areaOpen(s,'lower'))return false;
  const id=nextId(s,type);
  if(!id)return false;
  const bag=state(s),home={x:1.32,y:-.85};
  bag.unlocked[type]=true;
  bag.items.push({id,...home,flip:false,stored:true});
  event(s,'bamboo-decor-reward',catalog[type].name+' 1개를 받았어요. 꾸미기 보관함에서 꺼낼 수 있어요.',point?{viewPoint:{x:point.x,y:point.y}}:{});
  return true;
 }
 function afterPlacement(s,event,point){
  if(new Set(records(s).filter(p=>!p.stored).map(p=>typeOf(p.id))).size>=3)award(s,'chime',event,point);
 }
 function observe(s,view,shown,Env,BambooLife,event){
  if(!W.areaOpen(s,'lower'))return;
  if(!unlocked(s,'lantern')&&view&&pointInGrove(s,view)&&['dusk','night','deep'].includes(Env.timeKey(s)))
   award(s,'lantern',event,view);
  if(!shown||unlocked(s,'rain-basin'))return;
  const drinking=s.individuals.find(p=>p.active&&!p.mounted&&p.motion?.tick===s.worldTick&&p.motion.kind==='drink'&&
   p.motion.water>0&&pointInGrove(s,p)&&shown(p));
  const used=BambooLife.dudeogi(s)?.used;
  const point=drinking||(used?.kind==='drink'&&s.worldTick-used.tick<=2&&pointInGrove(s,used)&&shown(used)?used:null);
  if(point)award(s,'rain-basin',event,point);
 }
 function validate(s){
  const d=s.world.bambooDecor;
  if(d===undefined)return;
  const owned=W.withOwnedAreas(s),fixed=[...Object.keys(catalog).filter(t=>catalog[t].goal)];
  const ids=new Set();
  const valid=d&&Array.isArray(d.items)&&d.unlocked&&typeof d.unlocked==='object'&&!Array.isArray(d.unlocked)&&
   W.areaOpen(owned,'lower')&&Object.entries(d.unlocked).every(([k,v])=>fixed.includes(k)&&v===true)&&d.items.every(p=>{
    const a=spec(p?.id);
    if(!a||ids.has(p.id)||typeof p.flip!=='boolean'||p.stored!==undefined&&p.stored!==true||
     p.turn!==undefined&&(!family(p.id)||!validTurn(p.turn))||
     !pointInGrove(owned,p)||a.goal&&!d.unlocked[a.type])return false;
    const slot=Number(p.id.slice(a.type.length+1));
    if(p.id!==a.type+'-'+slot||!Number.isInteger(slot)||slot<1||slot>a.limit)return false;
    ids.add(p.id);return true;
   })&&Object.keys(d.unlocked).every(type=>d.items.some(p=>typeOf(p.id)===type));
  if(!valid)throw Error('대숲 꾸미기 보관 기록을 확인해 주세요.');
 }
 return {ART,PEBBLES,ROAD,BEND,FENCE,catalog,typeOf,spec,state,records,unlocked,nextId,locked,pose,footprint,footprints,walls,sharesPost,sites,candidates,check,afterPlacement,observe,validate,family,isModule,distance,step,shape,snap,extensions};
});
