'use strict';
// Touch controls share the live forest, inventory and normal transaction boundary.
globalThis.ForestDecorTools=(()=>{
const paths={
pin:'M20 10Q20 15 12 22Q4 15 4 10A8 8 0 1 1 20 10ZM15 10A3 3 0 1 1 9 10A3 3 0 1 1 15 10Z',
down:'M5 9l7 7 7-7',ok:'M4 12l5 5 11-11',undo:'M9 5l-6 6 6 6M3 11h10q7 0 7 8',redo:'M15 5l6 6-6 6m6-6H11q-7 0-7 8',
sprout:'M12 21v-7Q1 14 2 5q10 0 10 9 0-11 10-11 1 10-10 10',
leaf:'M4 20L15 9M6 18C-3 3 16 7 20 3Q23 23 6 18Z',
stack:'M12 2L1.8 7.5 12 13 22.2 7.5ZM2 12l10 5.5L22 12M2 16.5L12 22l10-5.5',
box:'M3 4h18v5H3zM5 9v11h14V9m-9 4h4',
shop:'M4 4h16l2 6q-2 5-6.7 1-3.3 4-6.6 0Q4 15 2 10ZM4 13v8h16v-8m-10 8v-6h4v6M9 5l-.4 6M15 5l.4 6',
move:'M12 2v20M2 12h20M9 5l3-3 3 3m-6 14 3 3 3-3M5 9l-3 3 3 3M19 9l3 3-3 3',
split:'M6 21v-6q-5 0-5-6 5 0 5 6 0-7 5-8 0 7-5 8M17 21V11q-6 0-6-7 6 0 6 7 0-8 6-9 0 9-6 9M4 21h4m6 0h6',
group:'M2 8V4h4m12 0h4v4m0 8v4h-4M6 20H2v-4M12 17v-4q-6 0-6-5 6 0 6 5 0-6 6-7 0 7-6 7',
hand:'M8 13V6a2 2 0 0 1 4 0v5-1a1.8 1.8 0 0 1 3.5 0v1a1.7 1.7 0 0 1 3.3 0v1q3-1 2 4l-2 6H9l-6-8q0-3 5 0M4 7A6 6 0 0 1 16 6',
flip:'M12 2v4m0 4v4m0 4v4M8 5L1 18h7ZM16 5l7 13h-7Z',
repeat:'M18 3l4 4-4 4M22 7H7q-5 0-5 6m4 8-4-4 4-4m-4 4h15q5 0 5-6',
close:'M6 6l12 12M18 6L6 18',all:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
seat:'M4 11V5h16v6M2 12h20v4H2zM5 16v4m14-4v4',stone:'M2 16l4-8 9-3 7 9-3 5H5zM6 8l6 4 3-7m-3 7-1 7',
edit:'M4 15L16 3l5 5L9 20l-6 1zM14 5l5 5'};
const icon=k=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[k]+'"/></svg>';
const tabs=[['wild','sprout','식물'],['owned','stack','배치 관리'],['storage','box','보관함'],['shop','shop','상점']];
const plants=[['move','move','옮겨 심기'],['divide','split','포기 나누기'],['stand','group','군락 이동']];
const filters=[['all','all','전체'],['furniture','seat','가구'],['garden','stone','조경']];

// Never rewind the running simulation. Keep only changed values and reject an
// undo when those same values have since been edited by the living forest.
// A division inserts a row and changes the mother's growthAge. Match by
// stable ID, not array length/index: unrelated ferns grow on every live tick.
function fernEdits(before,after,edits){
 const old=before.world.bambooFerns,current=after.world.bambooFerns;
 const previous=new Map(old.map(p=>[p.id,p])),next=new Map(current.map(p=>[p.id,p]));
 for(const id of new Set([...previous.keys(),...next.keys()])){
  const a=previous.get(id),b=next.get(id);
  if(JSON.stringify(a)===JSON.stringify(b))continue;
  edits.push({fern:id,from:a&&{...a},to:b&&{...b},index:old.indexOf(a),at:before.worldTick});
 }
}
function conflict(){throw Error('그사이 숲이 달라져서 이 작업은 되돌릴 수 없어요.');}
function restoreFern(s,{fern,from,to,index,at}){
 const list=s.world.bambooFerns,i=list.findIndex(p=>p.id===fern),live=list[i];
 if(!!live!==!!to)conflict();
 let growth=0;
 if(live){
  if(Number.isFinite(live.growthAge)&&Number.isFinite(to.growthAge))growth=live.growthAge-to.growthAge;
  if(growth<0||growth>2*(s.worldTick-at)||
   JSON.stringify({...live,growthAge:to.growthAge})!==JSON.stringify(to))conflict();
 }
 if(!from){list.splice(i,1);return;}
 const row={...from};
 if(growth&&Number.isFinite(row.growthAge))row.growthAge+=growth;
 if(live)list[i]=row;else list.splice(index,0,row);
}
function changes(before,after){
 const edits=[];
 function compare(a,b,path){
  if(a===b)return;
  if(path.length===2&&path[0]==='world'&&path[1]==='bambooFerns'&&Array.isArray(a)&&Array.isArray(b))
   return fernEdits(before,after,edits);
  if(a&&b&&typeof a==='object'&&typeof b==='object'&&Array.isArray(a)===Array.isArray(b)&&
   (!Array.isArray(a)||a.length===b.length)){
   for(const k of new Set([...Object.keys(a),...Object.keys(b)])){
    if(!path.length&&['savedAt','worldTick','layoutRevision'].includes(k))continue;
    compare(a[k],b[k],[...path,k]);
   }
  }else edits.push({path,from:JSON.stringify(a),to:JSON.stringify(b)});
 }
 compare(before,after,[]);
 return edits;
}
function restore(s,edits){
 for(const edit of edits){
  if(edit.fern){restoreFern(s,edit);continue;}
  const {path,from,to}=edit;
  const key=path.at(-1);
  let node=s;
  for(const k of path.slice(0,-1))node=node?.[k];
  if(!node||JSON.stringify(node[key])!==to)conflict();
  if(from===undefined)delete node[key];else node[key]=JSON.parse(from);
 }
 s.layoutRevision++;
}
function mount({F,scene,panel,read,commit,notice,escape,focus,layout,finish,regions,regionFor,
 cards,products,group,thumb,more,canStore,modeChanged,regionPicker}){
 const shell=document.getElementById('shell'),world=document.getElementById('world');
 const overlay=document.createElement('div');
 overlay.className='dt-overlay';overlay.hidden=true;world.append(overlay);
 const P=F.WildPlants,D=F.BambooDecor;
 let active=false,mode,tool,filter,area,all=[],rows=[],selection=[],kind,drag,dragEnd,stamp;
 const undo=[],redo=[];
 let lastRevision,writing=false;
 const isPlant=()=>mode==='wild';
 const id=p=>p.key??p.id;
 const type=p=>isPlant()?P.standKind(p):p.kind;
 const selected=()=>selection[0];
 const centre=()=>scene.camera.world(scene.vw/2,scene.camera.visibleHeight/2);
 const within=p=>Number.isFinite(p.x)&&Number.isFinite(p.y);
 const distance=(p,q)=>within(p)?Math.hypot(p.x-q.x,p.y-q.y):Infinity;
 const visible=p=>{
  const q=scene.camera.screen(p);
  return q.x>=10&&q.x<=scene.vw-10&&q.y>72&&q.y<scene.camera.visibleHeight-45;
 };
 function eligible(p){
  if(isPlant())return tool==='move'||(tool==='divide'?!p.reason:P.groupable(p));
  const furniture=['object','shelter'].includes(group(p.kind));
  return filter==='all'||(filter==='furniture')===furniture;
 }
 function readRows(){
  const c=centre();
  all=isPlant()?P.list(read()):mode==='shop'?products():cards(mode==='storage');
  if(area!=='all')all=all.filter(p=>mode==='shop'?p.regions.includes(area):regionFor(p)===area);
  if(mode==='owned'||isPlant())all.sort((a,b)=>distance(a,c)-distance(b,c));
  const groups=new Map();
  for(const p of all)if(eligible(p)){
   const k=type(p);
   if(!groups.has(k))groups.set(k,[]);
   groups.get(k).push(p);
  }
  rows=[...groups.values()].filter(list=>!isPlant()||tool!=='stand'||list.length>1);
  if(mode==='shop')rows.sort(([a],[b])=>Number(!!a.reason)-Number(!!b.reason));
  stamp=revision();
 }
 function revision(){
  const s=read();
  return [s.layoutRevision,F.Sunlight.balance(s),Math.floor(s.worldTick/15)].join('/');
 }
 function select(p){
  selection=p?[p]:[];kind=p?type(p):null;
 }
 function reload({keep=true,initial=false}={}){
  readRows();
  const row=rows.find(list=>type(list[0])===kind);
  selection=keep&&row?selection.map(p=>row.find(q=>id(q)===id(p))).filter(Boolean):[];
  if(!selection.length){
   if(row&&mode!=='shop')select(row[0]);
   else if(initial&&isPlant())select(rows[0]?.[0]);
  }
  paint();
 }
 function reset(next){
  mode=next;modeChanged(mode);filter='all';select(null);
  panel.classList.remove('folded');
  reload({initial:true});
 }
 function open(next='wild'){
  active=true;tool='move';area='all';drag=dragEnd=null;
  lastRevision=read().layoutRevision;
  shell.classList.add('decor-touch');overlay.hidden=false;
  scene.editing=false;scene.inputLocked=true;scene.selectedPatch=null;
  scene.placementGrab=grab;scene.placementDrag=move;
  panel.dataset.mode='touch';
  reset(next);
  scene.measure();layout();
 }
 function close(){
  if(!active)return;
  active=false;undo.length=redo.length=0;all=rows=selection=[];
  drag=dragEnd=null;overlay.hidden=true;overlay.replaceChildren();shell.classList.remove('decor-touch');
  scene.placementGrab=scene.placementDrag=scene.drag=null;
  panel.classList.remove('folded');
  scene.measure();
 }
 function run(fn){
  const before=read();
  writing=true;
  try{if(!commit(fn))return false;}finally{writing=false;}
  if(before.layoutRevision!==lastRevision)undo.length=0;
  const delta=changes(before,read());
  if(delta.length){
   undo.push({delta,mode,tool,kind,area,filter,ids:selection.map(id)});
   if(undo.length>24)undo.shift();
  }
  lastRevision=read().layoutRevision;redo.length=0;
  return true;
 }
 function step(reverse){
  const source=reverse?undo:redo,entry=source.at(-1);
  if(!entry)return;
  if(read().layoutRevision!==lastRevision){
   undo.length=redo.length=0;reload();return notice('숲이 달라져서 이전 작업 기록을 닫았어요.');
  }
  const before=read();
  writing=true;
  try{if(!commit(s=>restore(s,entry.delta)))return;}finally{writing=false;}
  // Redo inverts the accepted undo, including growth accrued before it.
  entry.delta=changes(before,read());
  lastRevision=read().layoutRevision;
  source.pop();(reverse?redo:undo).push(entry);
  ({mode,tool,kind,area,filter}=entry);modeChanged(mode);
  readRows();
  const row=rows.find(r=>type(r[0])===kind)??[];
  selection=entry.ids.map(k=>row.find(p=>id(p)===k)).filter(Boolean);
  if(!selection.length&&row.length)select(row[0]);
  paint();layout();
 }
 function hit(point){
  if(!isPlant()&&mode!=='owned')return;
  const t=scene.camera.screen(point);
  let nearest,limit=23;
  for(const p of all){
   if(!within(p)||!eligible(p)||isPlant()&&tool==='stand'&&selected()&&!P.samePlant(p,selected()))continue;
   const v=scene.camera.screen(p),d=Math.hypot(t.x-v.x,t.y-v.y);
   if(d<limit){nearest=p;limit=d;}
  }
  if(mode==='owned'){
   const patch=scene.patchAt(point);
   return all.find(p=>p.id===patch?.id&&eligible(p))??nearest;
  }
  return nearest;
 }
 function choose(p,manual=false){
  if((p.action&&mode==='owned')||(mode==='storage'&&p.action!=='unstore-object'))return more(mode,p,area);
  if(mode==='shop'){
   if(p.reason)return notice(p.reason);
   return more(mode,p,area);
  }
  if(isPlant()&&tool==='stand'&&manual&&selected()&&P.samePlant(p,selected())){
   const i=selection.indexOf(p);
   if(i<0)selection.push(p);
   else if(selection.length>1)selection.splice(i,1);
  }else select(p);
  paint();
  if(!manual&&within(p)&&mode!=='storage'&&!visible(p))focus(p);
 }
 function position(p,point){
  const dest={x:point.x,y:point.y};
  if(!D.isModule(p))return dest;
  const {x,y,turn,flip}=D.snap({...p,...dest},D.sites(read(),{}));
  return {x,y,turn,flip};
 }
 function put(point){
  const p=selected();
  if(!p)return notice(mode==='shop'?'먼저 상점에서 물건을 골라 주세요.':'아래에서 종류를 먼저 골라 주세요.');
  if(isPlant()){
   const split=tool==='divide',stand=tool==='stand';
   if(stand&&selection.length<2)return notice('함께 옮길 같은 식물을 더 골라 주세요.');
   let moved;
   if(!run(s=>{
    if(stand)moved=P.moveStand(s,selection,point);
    else{
     const current=P.list(s,p.kind).find(q=>q.key===p.key);
     if(!current||current.x!==p.x||current.y!==p.y)throw Error('식물 자리가 달라졌어요. 다시 골라 주세요.');
     moved=[P.place(s,p.key,point,split)];
    }
   }))return;
   readRows();
   const row=rows.find(r=>type(r[0])===kind)??[];
   if(split){
    select(row[0]);
    if(!selected())notice('이 종류는 오늘 더 나눌 수 없어요.');
   }else{
    // Moving a wild clump may allocate a new root ID.
    selection=moved.map(t=>row.find(q=>distance(t,q)<.001)).filter(Boolean);
    if(!selection.length)select(row.find(q=>id(q)===id(p)));
   }
   paint();return;
  }
  if(mode==='owned'||mode==='storage'){
   const q=position(p,point);
   if(!run(s=>mode==='storage'?F.unstoreObject(s,p.id,q):F.layout(s,{[p.id]:q})))return;
   reload();
   if(mode==='storage'&&!selected())notice('마지막 한 개를 놓았어요.');
  }
 }
 function tap(point){
  drag=dragEnd=null;
  const p=hit(point);
  if(p)choose(p,true);
  else put(point);
  return true;
 }
 function grab(point){
  drag=dragEnd=null;
  const p=hit(point);
  if(!p||p.action||isPlant()&&tool==='divide')return false;
  if(isPlant()&&tool==='stand'&&selection.length>1&&!selection.includes(p))return false;
  drag={p,start:point};
  return true;
 }
 function move(point){
  if(!drag)return;
  if(!selection.includes(drag.p))select(drag.p);
  const a=selected();
  dragEnd={x:a.x+point.x-drag.start.x,y:a.y+point.y-drag.start.y};
  pin();
 }
 function drop(cancelled){
  const dest=dragEnd;
  drag=dragEnd=null;
  if(!cancelled&&dest)put(dest);
  paint();
 }
 function button(action,label,glyph='',value='',on=false,disabled=false){
  return '<button type="button" data-dt="'+action+'" data-value="'+escape(value)+'" aria-label="'+escape(label)+'"'+
   (disabled?' disabled':'')+(on?' class="dt-on"':'')+'>'+(glyph?icon(glyph):'')+
   (['flip','store','undo','redo','repeat','grip','detail'].includes(action)?'':escape(label))+'</button>';
 }
 function description(){
  if(!rows.length)return isPlant()?tool==='divide'?'지금 나눌 수 있는 포기가 없어요':'이곳에 해당하는 식물이 없어요':
   mode==='storage'?'배치 관리에서 물건을 보관할 수 있어요':'다른 분류를 골라 주세요';
  if(mode==='shop')return '물건을 고른 뒤 위치와 가격을 확인해요';
  if(!selected())return isPlant()?'다른 종류의 식물을 골라 주세요':mode==='storage'?'꺼내 놓을 물건을 골라 주세요':'물건을 끌거나 눌러서 골라요';
  if(mode==='storage')return selected().name+' '+(rows.find(r=>type(r[0])===kind)?.length||0)+'개 · 빈자리에 이어 놓아요';
  if(mode==='owned')return '물건을 끌거나 빈자리를 눌러 옮겨요';
  if(tool==='stand')return selection.length>1?selection.length+'포기 · 빈자리에 함께 옮겨요':'함께 옮길 같은 식물을 더 골라요';
  return tool==='divide'?'빈자리를 누를 때마다 한 포기씩 심어요':'초록 점을 끌거나 빈자리를 눌러 옮겨요';
 }
 function paint(){
  const collapsed=panel.classList.contains('folded');
  const old=panel.querySelector('.dt-cards')?.scrollLeft||0;
  const list=isPlant()?plants:filters;
  const title=({owned:'배치한 물건',storage:'보관 중인 물건',shop:'구매할 물건'})[mode]||
   ({move:'옮길 수 있는 식물',divide:'나눌 수 있는 식물',stand:'함께 옮길 식물'})[tool];
  const tiles=rows.map(([p,...others],i)=>{
   const on=selected()&&kind===type(p),amount=mode==='shop'?icon('sprout')+p.price:others.length+1;
   return '<button data-dt="tile" data-value="'+i+'" aria-pressed="'+!!on+'"'+(p.reason&&mode==='shop'?' class="dt-locked"':'')+'>'+
    thumb(p,isPlant())+'<b>'+amount+'</b>'+(on?'<i>'+icon('ok')+'</i>':'')+'<span class="dt-name">'+escape(p.name)+'</span></button>';
  }).join('');
  panel.innerHTML='<div class="dt-panel">'+button('grip',collapsed?'목록 펼치기':'목록 접기')+
   '<div class="dt-tabs">'+tabs.map(([k,g,t])=>button('tab',t,g,k,k===mode)).join('')+'</div>'+
   (collapsed?'':'<div class="dt-tools">'+list.map(([k,g,t])=>button('tool',t,g,k,k===(isPlant()?tool:filter))).join('')+'</div>'+
   '<div class="dt-title">'+title+' <small>'+rows.length+'종</small>'+button('more','전체 목록','all')+'</div>'+
   '<div class="dt-cards">'+(tiles||'<p>'+escape(description())+'</p>')+'</div>')+'</div>';
  const strip=panel.querySelector('.dt-cards');
  if(strip){
   strip.scrollLeft=old;
   const tile=strip.querySelector('[aria-pressed="true"]');
   if(tile&&(tile.offsetLeft<old||tile.offsetLeft+tile.offsetWidth>old+strip.clientWidth))strip.scrollLeft=tile.offsetLeft-16;
  }
  const p=selected(),owned=mode==='owned'&&p;
  const extra=owned?(p.id===F.World.BROOK_ID?'':button('flip',D.family(p.id)?'회전':'좌우 반전',D.family(p.id)?'repeat':'flip'))+
   (canStore(p)?button('store','보관하기','box'):'')+
   (cards(true).some(v=>v.kind===p.kind&&v.action==='unstore-object')?button('repeat','보관함에서 이어 놓기','repeat'):'')+
   button('detail','세부 조정','edit'):'';
  overlay.innerHTML='<div class="dt-top">'+button('area',area==='all'?'전 지역':regions(area),'pin')+
   '<span class="dt-sun">'+icon('sprout')+F.Sunlight.balance(read()).toLocaleString('ko-KR')+'</span>'+
   button('finish','완료','ok')+'</div><div class="dt-history">'+button('undo','실행 취소','undo','',false,!undo.length)+
   button('redo','다시 실행','redo','',false,!redo.length)+'</div><canvas class="dt-dots" aria-hidden="true"></canvas>'+
   '<div class="dt-ghost" hidden></div><div class="dt-anchor" hidden>'+(extra||(p?icon(tool==='divide'?'split':'sprout')+escape(selection.length>1?selection.length+'포기':p.name):''))+'</div>'+
   '<div class="dt-tip" role="status">'+icon(mode==='storage'?'repeat':'hand')+escape(description())+'</div>';
  pin();
 }
 function pin(){
  if(!active)return;
  const cam=scene.camera,w=scene.vw,h=cam.visibleHeight,layer=overlay.querySelector('canvas');
  if(!layer||!w||!h)return;
  const ratio=Math.min(window.devicePixelRatio||1,2);
  layer.width=w*ratio;layer.height=h*ratio;
  layer.style.width=w+'px';layer.style.height=h+'px';
  overlay.querySelector('.dt-tip').style.top=Math.max(0,h-52)+'px';
  const bar=overlay.querySelector('.dt-anchor'),ghost=overlay.querySelector('.dt-ghost');
  ghost.hidden=!dragEnd;
  bar.hidden=true;
  if(!isPlant()&&mode!=='owned')return;
  const c=layer.getContext('2d');c.scale(ratio,ratio);
  function dot(p,active,target){
   const {x,y}=cam.screen(p);
   if(x<0||x>w||y<0||y>h)return;
   c.fillStyle=target?'#a26629':active?'#365741':'#5d7b45d9';
   c.beginPath();c.arc(x,y,active?10:4.7,0,2*Math.PI);c.fill();
   c.strokeStyle='#fffdee';c.lineWidth=active?2:1.5;c.stroke();
   if(!active)return;
   c.beginPath();c.moveTo(x-4,y);c.lineTo(x-1,y+3);c.lineTo(x+4,y-3);c.stroke();
   c.beginPath();c.ellipse(x,y-4,29,11,0,0,2*Math.PI);c.stroke();
  }
  for(const list of rows){
   if(isPlant()&&tool==='stand'&&selected()&&!P.samePlant(list[0],selected()))continue;
   for(const p of list)if(within(p)&&!selection.includes(p))dot(p,false,false);
  }
  for(const p of selection)dot(p,true,false);
  const a=selected();
  if(!a)return;
  if(dragEnd){
   const dest=cam.screen(dragEnd);
   if(!ghost.children.length)ghost.innerHTML=thumb(a,isPlant());
   ghost.style.left=dest.x+'px';ghost.style.top=dest.y+'px';
   for(const p of selection)dot({x:p.x+dragEnd.x-a.x,y:p.y+dragEnd.y-a.y},true,true);
   return;
  }
  const {x,y}=cam.screen(a);
  if(x<0||x>w||y<0||y>h)return;
  bar.hidden=false;
  const edge=bar.offsetWidth/2+6;
  bar.style.left=Math.max(edge,Math.min(w-edge,x))+'px';
  const above=y-87;
  bar.style.top=Math.max(6,Math.min(h-100,above<(x>w-150?112:60)?y+21:above))+'px';
 }
 function action(b){
  const {dt:k,value:v}=b.dataset,p=selected();
  if(!active||!k)return false;
  if(scene.drag)return true;
  if(k==='tab'){if(mode!==v)reset(v);else{panel.classList.remove('folded');paint();}}
  if(k==='grip'){panel.classList.toggle('folded');paint();}
  if(k==='tool'){
   if(isPlant())tool=v;else filter=v;
   reload({initial:true});
   if(isPlant()&&selected()&&!visible(selected()))focus(selected());
  }
  if(k==='tile'){
   const list=rows[Number(v)];
   if(list)choose(list[(list.indexOf(p)+1)%list.length]);
  }
  if(k==='area')regionPicker(area,next=>{area=next;select(null);reload({initial:true});layout();});
  if(k==='undo'||k==='redo')step(k==='undo');
  if(k==='more'||k==='detail')more(mode,k==='detail'?p:null,area);
  if(k==='repeat'&&p){
   area='all';reset('storage');
   const item=all.find(q=>q.kind===p.kind&&q.action==='unstore-object');
   if(item)choose(item);
  }
  if(k==='flip'&&p){
   const pose=D.family(p.id)?{turn:p.turn===undefined?0:D.step(p.turn)}:{flip:!(F.Trees.kind(p.id)?F.Trees.direction(p)<0:p.flip)};
   if(run(s=>F.layout(s,{[p.id]:{x:p.x,y:p.y,...pose}})))reload();
  }
  if(k==='store'&&p&&canStore(p)&&run(s=>F.storeObject(s,p.id))){
   reload();notice('보관함에 넣었어요.');
  }
  if(k==='finish')finish();
  if(active)layout();
  return true;
 }
 let gripStart=null;
 panel.addEventListener('pointerdown',e=>{
  if(!active||!e.target.closest('[data-dt="grip"]'))return;
  gripStart={y:e.clientY,id:e.pointerId};
  e.target.setPointerCapture?.(e.pointerId);
 });
 panel.addEventListener('pointercancel',()=>{gripStart=null;});
 panel.addEventListener('pointerup',e=>{
  if(!active||gripStart?.id!==e.pointerId)return;
  const dy=e.clientY-gripStart.y;gripStart=null;
  if(Math.abs(dy)<12)return;
  panel.classList.toggle('folded',dy>0);paint();layout();
 });
 return {open,close,action,pin,tap,drop,get active(){return active;},
  refresh(){if(active&&!writing&&!scene.drag&&revision()!==stamp)reload();}};
}
return {mount,changes,restore};
})();
