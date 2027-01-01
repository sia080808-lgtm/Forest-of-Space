'use strict';
// Touch controls share the live forest, inventory and normal transaction boundary.
globalThis.ForestDecorTools=(()=>{
const paths={
brush:'M5 16a3 3 0 1 0 0 6 3 3 0 0 0 0-6Zm14-14a3 3 0 1 0 0 6 3 3 0 0 0 0-6ZM7 17 17 7',
lasso:'M9 20c-4-1-7-4-6-9s6-9 12-8 8 5 6 10-9 9-12 6 3-6 5-3-1 6-4 6',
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
repeat:'M18 3l4 4-4 4M22 7H7q-5 0-5 6m4 8-4-4 4-4m-4 4h15q5 0 5-6',
close:'M6 6l12 12M18 6L6 18',all:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
seat:'M4 11V5h16v6M2 12h20v4H2zM5 16v4m14-4v4',stone:'M2 16l4-8 9-3 7 9-3 5H5zM6 8l6 4 3-7m-3 7-1 7'};
const icon=k=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[k]+'"/></svg>';
const tabs=[['wild','sprout','식물'],['owned','stack','사물'],['storage','box','보관함'],['shop','shop','재료 상점']];
const plants=[['stand','group','군락 선택'],['divide','split','포기 나누기'],['move','move','옮겨 심기']];
const filters={
 wild:[['moss','이끼'],['leaf','풀·꽃'],['tree','나무'],['bamboo','대나무']],
 owned:[['stone','돌·목재'],['shelter','쉼터'],['ground','길·바닥'],['water','물가'],['other','소품']],
 storage:[['plants','식물'],['objects','사물']],
 shop:[['stone','돌'],['wood','목재'],['other','잎·풀']]
};
const stones=['boulder','slab','round-stone','rock','stone-shelf','crevice'];
const wood=['twig','log','bent-branch','bamboo-segment'];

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
// Work in screen pixels so the brush keeps its finger-sized radius at every zoom.
const brushRadius=23;
function swept(p,a,b){
 const dx=b.x-a.x,dy=b.y-a.y;
 const t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy||1)));
 return Math.hypot(p.x-a.x-dx*t,p.y-a.y-dy*t)<=brushRadius;
}
function enclosed(p,path){
 let inside=false,prev=path.at(-1);
 for(const q of path){
  if((q.y>p.y)!==(prev.y>p.y)&&p.x<(prev.x-q.x)*(p.y-q.y)/(prev.y-q.y)+q.x)inside=!inside;
  prev=q;
 }
 return inside;
}
function strokePreview(c,{path,lasso}){
 const end=path.at(-1);
 c.save();c.lineJoin=c.lineCap='round';
 c.beginPath();c.moveTo(path[0].x,path[0].y);
 for(const q of path)c.lineTo(q.x,q.y);
 if(lasso){
  c.closePath();c.fillStyle='#bfe77460';c.fill('evenodd');
  c.lineWidth=5;c.strokeStyle='#fffdebeb';c.stroke();
 }else{
  c.lineWidth=brushRadius*2;c.strokeStyle='#d2ef8278';c.stroke();
 }
 c.lineWidth=2.5;c.strokeStyle=lasso?'#345936':'#fffef1';c.setLineDash([6,6]);c.stroke();
 c.setLineDash([]);c.beginPath();c.arc(end.x,end.y,brushRadius,0,Math.PI*2);
 c.fillStyle='#f4ffd54d';c.fill();c.strokeStyle='#fffef3';c.lineWidth=2;c.stroke();
 c.restore();
}
function mount({F,scene,panel,read,commit,notice,escape,focus,layout,finish,regions,regionFor,
 cards,products,browse,recipes,plantStatus,plantActions,plantPatch,group,thumb,more,canStore,modeChanged,regionPicker}){
 const shell=document.getElementById('shell'),world=document.getElementById('world');
 const overlay=document.createElement('div');
 overlay.className='dt-overlay';overlay.hidden=true;world.append(overlay);
 const P=F.WildPlants,D=F.BambooDecor;
 let active=false,mode,tool,filter,area,all=[],rows=[],selection=[],kind,drag,dragEnd,stamp;
 let gesture='brush',picked=false;
 const undo=[],redo=[];
 let lastRevision,writing=false;
 const isPlant=()=>mode==='wild';
 const id=p=>p.key??p.id;
 const type=p=>isPlant()?P.standKind(p):p.kind;
 const selected=()=>selection[0];
 const standMode=()=>isPlant()&&tool==='stand';
 const speciesRow=()=>rows.find(list=>type(list[0])===kind);
 const centre=()=>scene.camera.world(scene.vw/2,scene.camera.visibleHeight/2);
 const within=p=>Number.isFinite(p.x)&&Number.isFinite(p.y);
 const distance=(p,q)=>within(p)?Math.hypot(p.x-q.x,p.y-q.y):Infinity;
 const visible=p=>{
  const q=scene.camera.screen(p);
  return q.x>=10&&q.x<=scene.vw-10&&q.y>72&&q.y<scene.camera.visibleHeight-45;
 };
 function category(p){
  if(isPlant())return P.plantGroup(p.kind==='decor'?p.id:p.kind);
  if(mode==='storage')return P.plantGroup(p.kind)?'plants':'objects';
  if(mode==='owned'&&(p.kind==='slab'||D.family(p.kind)))return 'ground';
  if(stones.includes(p.kind))return 'stone';
  if(wood.includes(p.kind))return mode==='shop'?'wood':'stone';
  if(mode==='shop')return 'other';
  if([F.World.BROOK_ID,'stream-kit','stream-crossing','creek-riffle-stone','spring','meadow-puddle'].includes(p.kind))return 'water';
  const g=group(p.kind);
  return ['ground','water','shelter'].includes(g)?g:'other';
 }
 function eligible(p){
  if(filter!=='all'&&filter!==category(p))return false;
  return !isPlant()||tool==='move'||(tool==='divide'?!p.reason:P.groupable(p));
 }
 function readRows(){
  const c=centre();
  all=isPlant()?P.list(read()):mode==='shop'?products(area,'materials'):cards(mode==='storage');
  if(mode!=='shop'&&area!=='all')all=all.filter(p=>regionFor(p)===area);
  if(mode==='owned'||isPlant())all.sort((a,b)=>distance(a,c)-distance(b,c));
  const groups=new Map();
  for(const p of all)if(eligible(p)){
   const k=type(p);
   if(!groups.has(k))groups.set(k,[]);
   groups.get(k).push(p);
  }
  rows=[...groups.values()].filter(list=>!isPlant()||tool!=='stand'||list.length>1);
  if(isPlant())rows.sort(([a],[b])=>Number(category(b)==='moss')-Number(category(a)==='moss'));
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
  const row=speciesRow();
  selection=keep&&row?selection.map(p=>row.find(q=>id(q)===id(p))).filter(Boolean):[];
  if(!selection.length){
   if(standMode())kind=row?kind:rows.length?type(rows[0][0]):null;
   else if(row)select(row[0]);
   else if(initial&&(isPlant()||mode==='shop'))select(rows[0]?.[0]);
  }
  paint();
 }
 function reset(next){
  mode=next;tool='move';modeChanged(mode);filter='all';select(null);picked=false;
  panel.classList.remove('folded');
  reload({initial:true});
 }
 function open(next='wild'){
  active=true;gesture='brush';tool='move';area='all';drag=dragEnd=null;
  lastRevision=read().layoutRevision;
  shell.classList.add('decor-touch');overlay.hidden=false;
  scene.editing=false;scene.inputLocked=true;scene.selectedPatch=null;
  scene.placementGrab=grab;scene.placementDrag=move;scene.placementPinch=standMode;
  panel.dataset.mode='touch';
  reset(next);
  scene.measure();layout();
 }
 function close(){
  if(!active)return;
  active=false;undo.length=redo.length=0;all=rows=selection=[];
  drag=dragEnd=null;overlay.hidden=true;overlay.replaceChildren();shell.classList.remove('decor-touch');
  scene.placementGrab=scene.placementDrag=scene.placementPinch=scene.drag=null;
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
 const blocked=Symbol('plant');
 function hit(point){
  if(!isPlant()&&mode!=='owned')return;
  const t=scene.camera.screen(point);
  let nearest,limit=23;
  for(const p of standMode()?speciesRow()??[]:all){
   if(!within(p)||!eligible(p))continue;
   const v=scene.camera.screen(p),d=Math.hypot(t.x-v.x,t.y-v.y);
   if(d<limit){nearest=p;limit=d;}
  }
  if(mode==='owned'){
   const patch=scene.patchAt(point);
   if(patch&&plantPatch(patch.id))return blocked;
   for(const m of F.FieldCraft.placed(read()))if(m.type==='small-moss'){
    const v=scene.camera.screen(m);
    if(Math.hypot(v.x-t.x,v.y-t.y)<limit)return blocked;
   }
   return all.find(p=>p.id===patch?.id&&eligible(p))??nearest;
  }
  if(!nearest&&tool==='move'){
   const patch=scene.patchAt(point);
   if(patch&&!plantPatch(patch.id))return blocked;
  }
  return nearest;
 }
 function choose(p,manual=false){
  if((p.action&&mode==='owned')||(mode==='storage'&&p.action!=='unstore-object'))return more(mode,p,area);
  if(mode==='shop'){select(p);paint();return;}
  if(isPlant())picked=!standMode();
  if(standMode()&&!manual){
   kind=type(p);selection=[];
  }else if(standMode()&&manual&&selected()&&P.samePlant(p,selected())){
   const i=selection.indexOf(p);
   if(i<0)selection.push(p);
   else selection.splice(i,1);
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
  if(standMode()&&!p)return notice(description());
  if(!p)return notice(mode==='shop'?'먼저 재료를 골라 주세요.':'아래에서 종류를 먼저 골라 주세요.');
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
  if(p===blocked)return true;
  if(p)choose(p,true);
  else put(point);
  return true;
 }
 function grab(point){
  drag=dragEnd=null;
  const p=hit(point);
  if(standMode()&&kind&&!(selection.length>1&&selection.includes(p))){
   const lasso=gesture==='lasso',cam=scene.camera;
   if(!p&&!lasso)return false; // Empty ground still pans in brush mode.
   const candidates=[];
   for(const root of speciesRow()??[]){
    const v=cam.screen(root);
    if(v.x>=0&&v.x<=scene.vw&&v.y>=0&&v.y<=cam.visibleHeight)candidates.push({root,v});
   }
   drag={lasso,path:[cam.screen(point)],candidates,preview:new Set(selection)};
   return true;
  }
  if(!p||p===blocked||p.action||isPlant()&&tool==='divide')return false;
  drag={p,start:point};
  return true;
 }
 function move(point){
  if(!drag)return;
  if(drag.path){
   const {path,candidates,lasso}=drag,a=path.at(-1),b=scene.camera.screen(point);
   if(distance(a,b)<1)return;
   path.push(b);
   // Rebuild a changing loop from the pre-gesture selection. Sweeps accumulate
   // across segments, including roots crossed between sparse pointer events.
   if(lasso)drag.preview=new Set(selection);
   for(const {root,v} of candidates){
    if(lasso?enclosed(v,path):swept(v,a,b))drag.preview.add(root);
   }
   pin();return;
  }
  if(!selection.includes(drag.p))select(drag.p);
  const a=selected();
  dragEnd={x:a.x+point.x-drag.start.x,y:a.y+point.y-drag.start.y};
  pin();
 }
 function drop(cancelled){
  const dest=dragEnd,stroke=drag;
  drag=dragEnd=null;
  if(!cancelled&&stroke?.path){
   if(stroke.preview.size===selection.length)notice('새로 선택한 식물이 없어요.');
   selection=[...stroke.preview];
  }
  if(!cancelled&&dest)put(dest);
  paint();
 }
 function button(action,label,glyph='',value='',on=false,disabled=false){
  return '<button type="button" data-dt="'+action+'" data-value="'+escape(value)+'" aria-label="'+escape(label)+'"'+
   (disabled?' disabled':'')+(on?' class="dt-on"':'')+'>'+(glyph?icon(glyph):'')+
   (['clear','undo','redo','grip'].includes(action)?'':escape(label))+'</button>';
 }
 function standHint(count){
  if(count)return speciesRow()[0].name+' '+count+'포기 선택'+(count>1&&!drag?.path?' · 끌어서 이동':'');
  return gesture==='lasso'?'함께 옮길 식물을 둥글게 감싸세요':'초록 점에서 시작해 쓸어 담으세요';
 }
 function description(){
  if(!rows.length)return isPlant()?tool==='divide'?'지금 나눌 수 있는 포기가 없어요':'이곳에 해당하는 식물이 없어요':
   mode==='storage'?'식물이나 물건을 보관하면 여기에 보여요':'다른 분류를 골라 주세요';
  if(standMode())return standHint(selection.length);
  if(mode==='shop')return selected()?.reason||'재료를 가까이 놓으면 조합할 수 있어요';
  if(!selected())return isPlant()?'다른 종류의 식물을 골라 주세요':mode==='storage'?'꺼내 놓을 물건을 골라 주세요':'물건을 끌거나 눌러서 골라요';
  if(mode==='storage')return selected().name+' '+(rows.find(r=>type(r[0])===kind)?.length||0)+'개 · 빈자리에 이어 놓아요';
  if(mode==='owned')return selected().name+' · 끌거나 빈자리를 눌러 이동';
  return tool==='divide'?'빈자리를 누를 때마다 한 포기씩 심어요':'초록 점을 끌거나 빈자리를 눌러 옮겨요';
 }
 function paint(){
  const collapsed=panel.classList.contains('folded');
  const previous=panel.querySelector('.dt-cards'),old=previous?.scrollTop||0;
  const scroll=panel.querySelector('.dt-categories')?.scrollLeft||0;
  const options=[['all','전체'],...filters[mode]];
  const shortcut=mode==='shop'||mode==='storage'?'':isPlant()?
   button('browse','심기','sprout','planting'):button('browse','사물 놓기','stack','objects');
  const p=selected(),owned=mode==='owned'&&p;
  const actions=p&&isPlant()&&tool==='move'?plantActions(p):{};
  const modular=owned&&D.family(p.id);
  const extra=(p&&isPlant()&&tool==='move'?button('status','상태'):'')+
   (modular?button('link','이어 붙이기')+(D.moduleTypes(p.id).length>1?button('detail','모양 변경'):'')+button('flip','회전'):
    owned&&p.id!==F.World.BROOK_ID||actions.flip?button('flip','좌우 반전'):'')+
   (owned&&canStore(p)||actions.store?button('store','보관'):'')+
   (owned&&!modular&&cards(true).some(v=>v.kind===p.kind&&v.action==='unstore-object')?button('repeat','더 놓기'):'')+
   (owned&&!modular||actions.detail?button('detail',p.id===F.World.BROOK_ID?'물길 편집':'세부 조정'):'');
  const shelf=owned&&!collapsed;
  const tiles=rows.map(([p,...others],i)=>{
   const on=kind===type(p)&&(standMode()||selected());
   const unit=isPlant()?(p.kind==='tree'?'그루':p.kind==='moss'?'곳':'포기'):
    p.kind==='shelter'||p.kind==='rock-shelter'?'곳':'개';
   const amount=mode==='shop'?'햇볕 '+p.price:(others.length+1)+unit;
   return '<button data-dt="tile" data-value="'+i+'" aria-pressed="'+!!on+'"'+(p.reason&&mode==='shop'?' class="dt-locked"':'')+'>'+
    thumb(p,isPlant())+(on?'<i>'+icon('ok')+'</i>':'')+'<span class="dt-name">'+escape(p.name)+'</span><b>'+amount+'</b></button>';
  }).join('');
  panel.innerHTML='<div class="dt-panel">'+button('grip',collapsed?'목록 펼치기':'목록 접기')+
   (collapsed?'':'<div class="dt-title">꾸미기'+shortcut+button('more','전체 목록','all')+'</div>')+
   '<div class="dt-tabs">'+tabs.map(([k,g,t])=>button('tab',t,g,k,k===mode)).join('')+'</div>'+
   (collapsed?'':'<div class="dt-categories">'+options.map(([k,t])=>button('category',t,'',k,k===filter)).join('')+'</div>'+
   '<div class="dt-cards">'+(tiles||'<p>'+escape(description())+'</p>')+'</div>'+
   (isPlant()?'<div class="dt-tools">'+plants.map(([k,g,t])=>button('tool',t,g,k,k===tool)).join('')+'</div>':
    mode==='shop'?'<div class="dt-tools dt-shop-tools">'+button('recipes','조합법')+
     button('material',p?'햇볕 '+p.price+' · 구입해 놓기':'구입해 놓기','', '',true,!p||!!p.reason)+'</div>':
    shelf?'<div class="dt-tools dt-object-tools">'+extra+'</div>':''))+'</div>';
  const strip=panel.querySelector('.dt-cards');
  if(strip){
   const same=previous?.dataset.list===[mode,filter,tool,area].join('/');
   strip.dataset.list=[mode,filter,tool,area].join('/');
   const tile=strip.querySelector('[aria-pressed="true"]');
   strip.scrollTop=same?old:0;
   if(tile&&(!same||tile.dataset.value!==previous?.querySelector('[aria-pressed="true"]')?.dataset.value)&&
      (tile.offsetTop<strip.scrollTop||tile.offsetTop+tile.offsetHeight>strip.scrollTop+strip.clientHeight))strip.scrollTop=tile.offsetTop;
   panel.querySelector('.dt-categories').scrollLeft=previous?.dataset.list.startsWith(mode+'/')?scroll:0;
  }
  const picker=standMode()?'<div class="dt-picker" role="group" aria-label="군락 선택 방식">'+
   button('gesture','쓸어 담기','brush','brush',gesture==='brush')+button('gesture','영역 선택','lasso','lasso',gesture==='lasso')+'</div>':'';
  overlay.innerHTML=picker+'<div class="dt-top">'+button('area',area==='all'?'전 지역':regions(area),'pin')+
   '<span class="dt-sun">'+icon('sprout')+F.Sunlight.balance(read()).toLocaleString('ko-KR')+'</span>'+
   button('finish','완료','ok')+'</div><div class="dt-history">'+button('undo','실행 취소','undo','',false,!undo.length)+
   button('redo','다시 실행','redo','',false,!redo.length)+'</div><canvas class="dt-dots" aria-hidden="true"></canvas>'+
   '<div class="dt-ghost'+(standMode()?' dt-stand-ghost':'')+'" hidden></div><div class="dt-anchor" hidden>'+(!shelf&&extra||(p?icon(owned?'stack':tool==='divide'?'split':'sprout')+escape(selection.length>1?selection.length+'포기':p.name):''))+'</div>'+
   '<div class="dt-tip" role="status">'+icon(mode==='storage'?'repeat':'hand')+'<span>'+escape(description())+'</span>'+
   (standMode()&&selection.length?button('clear','선택 해제','close'):'')+'</div>';
  pin();
 }
 function pin(){
  if(!active)return;
  const cam=scene.camera,w=scene.vw,h=cam.visibleHeight,layer=overlay.querySelector('canvas');
  if(!layer||!w||!h)return;
  const ratio=Math.min(window.devicePixelRatio||1,2);
  if(layer.width!==Math.floor(w*ratio)||layer.height!==Math.floor(h*ratio)){
   layer.width=w*ratio;layer.height=h*ratio;
  }
  layer.style.width=w+'px';layer.style.height=h+'px';
  overlay.querySelector('.dt-tip').style.top=Math.max(0,h-52)+'px';
  const bar=overlay.querySelector('.dt-anchor'),ghost=overlay.querySelector('.dt-ghost');
  ghost.hidden=!dragEnd;
  bar.hidden=true;
  if(!isPlant()&&mode!=='owned')return;
  const c=layer.getContext('2d');c.setTransform(ratio,0,0,ratio,0,0);c.clearRect(0,0,w,h);
  const marked=drag?.path?.length>1?drag.preview:new Set(selection);
  if(drag?.path&&drag.path.length>1){
   strokePreview(c,drag);
   const label=overlay.querySelector('.dt-tip span'),hint=standHint(marked.size);
   if(label.textContent!==hint)label.textContent=hint;
  }
  function dot(p,active,target){
   const {x,y}=cam.screen(p);
   if(x<0||x>w||y<0||y>h)return;
   if(active){
    c.strokeStyle='#fffdee';c.lineWidth=1.6;
    c.beginPath();c.ellipse(x,y-3,standMode()?21:29,standMode()?8:11,0,0,2*Math.PI);c.stroke();
   }
   c.fillStyle=target&&!standMode()?'#a26629':active?'#365741':'#5d7b45d9';
   c.beginPath();c.arc(x,y,active?10:4.7,0,2*Math.PI);c.fill();
   c.strokeStyle='#fffdee';c.lineWidth=active?2:1.5;c.stroke();
   if(!active)return;
   c.beginPath();c.moveTo(x-4,y);c.lineTo(x-1,y+3);c.lineTo(x+4,y-3);c.stroke();
  }
  for(const list of rows){
   if(standMode()&&type(list[0])!==kind)continue;
   for(const p of list)if(within(p)&&!marked.has(p))dot(p,false,false);
  }
  if(standMode()&&dragEnd)c.globalAlpha=.36;
  for(const p of marked)dot(p,true,false);
  c.globalAlpha=1;
  const a=selected();
  if(!a||standMode()&&!dragEnd)return;
  if(dragEnd){
   if(standMode()){
    // Show the whole translated stand, anchored to whichever root was grabbed.
    const start=cam.screen(drag.p),end=cam.screen(dragEnd),pivot=cam.screen(a);
    const dx=end.x-pivot.x,dy=end.y-pivot.y;
    if(Math.hypot(dx,dy)>40){
     c.save();c.translate(start.x,start.y);c.rotate(Math.atan2(dy,dx));
     const length=Math.hypot(dx,dy)-19;
     c.strokeStyle='#fffef1';c.lineWidth=3;c.lineCap='round';c.shadowColor='#253d28';c.shadowBlur=4;
     c.beginPath();c.moveTo(15,0);c.lineTo(length,0);c.stroke();
     c.beginPath();c.moveTo(length-8,-6);c.lineTo(length,0);c.lineTo(length-8,6);c.stroke();c.restore();
    }
    let i=0;
    for(const p of selection){
     const v=cam.screen(p),x=v.x+dx,y=v.y+dy;
     if(x<0||x>w||y<0||y>h)continue;
     if(!ghost.children[i])ghost.insertAdjacentHTML('beforeend',thumb(p,true));
     const el=ghost.children[i++];
     if(!el)continue;
     el.hidden=false;el.style.transform='translate('+x+'px,'+y+'px) translate(-50%,-83%)';
     dot({x:p.x+dragEnd.x-a.x,y:p.y+dragEnd.y-a.y},true,true);
    }
    for(;i<ghost.children.length;i++)ghost.children[i].hidden=true;
    return;
   }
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
  if(k==='gesture'){gesture=v;paint();}
  if(k==='clear'){selection=[];paint();}
  if(k==='material'&&mode==='shop'&&p&&!p.reason){more(mode,p,area);return true;}
  if(k==='browse'){browse(v,area);return true;}
  if(k==='recipes'){recipes();return true;}
  if(k==='category'&&filter!==v){filter=v;picked=false;select(null);reload({initial:true});}
  if(k==='tool'){
   if(isPlant()&&tool!==v){
    if(v==='stand'&&!picked)selection=[];
    if(tool==='stand')selection=selection.slice(0,1);
    picked=false;tool=v;
   }
   reload({initial:true});
   const target=selected()??(standMode()&&speciesRow()?.[0]);
   if(isPlant()&&target&&!visible(target))focus(target);
  }
  if(k==='tile'){
   const list=rows[Number(v)];
   if(list){
    if(standMode()&&kind===type(list[0])&&selection.length)focus(p);
    else choose(list[(list.indexOf(p)+1)%list.length]);
   }
  }
  if(k==='status'&&isPlant()&&p&&tool==='move')plantStatus(p);
  if(k==='area')regionPicker(area,next=>{area=next;select(null);reload({initial:true});layout();});
  if(k==='undo'||k==='redo')step(k==='undo');
  if(k==='more'||k==='detail'||k==='link')more(mode,k==='more'?null:p,area,k);
  if(isPlant()&&p&&(k==='flip'||k==='store')){
   const apply=tool==='move'&&plantActions(p)[k];
   if(apply&&run(apply)){
    reload();layout();
    if(k==='store')notice('보관함에 넣었어요.');
   }
   return true;
  }
  if(k==='repeat'&&p){
   area='all';reset('storage');
   const item=all.find(q=>q.kind===p.kind&&q.action==='unstore-object');
   if(item)choose(item);
  }
  if(k==='flip'&&mode==='owned'&&p){
   const pose=D.family(p.id)?{turn:p.turn===undefined?0:D.step(p.turn),flip:!!p.flip}:{flip:!(F.Trees.kind(p.id)?F.Trees.direction(p)<0:p.flip)};
   if(run(s=>F.layout(s,{[p.id]:{x:p.x,y:p.y,...pose}})))reload();
  }
  if(k==='store'&&mode==='owned'&&p&&canStore(p)&&run(s=>F.storeObject(s,p.id))){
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
 return {open,close,action,pin,tap,drop,
  materials(){if(mode!=='shop')reset('shop');layout();},
  get active(){return active;},
  refresh(){if(active&&!writing&&!scene.drag&&revision()!==stamp)reload();}};
}
return {mount,changes,restore};
})();
