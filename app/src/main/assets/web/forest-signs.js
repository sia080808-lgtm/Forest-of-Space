// Read-only view of existing objects. No save fields or rewards. usable는 엔진의 별도 판정(F.signUsable)을 그대로 옮긴다.
(function(root,factory){
 const api=factory();
 if(typeof module==='object')module.exports=api;else root.ForestSigns=api;
})(globalThis,function(){
'use strict';
const kinds={all:'전체',wood:'나무',plant:'풀·새순',water:'물자리'};
const art='assets/forest/', icons=art+'signs/';
const bamboo=art+'regions/bamboo-grove/',silver=art+'regions/wind-meadow/silvergrass-winter/';
function collect(F,s,rain,paintMin){
 const areas=Object.entries(F.Objects.LIFE_AREAS).filter(([id])=>F.World.areaOpen(s,id))
  .map(([id,a])=>({id,label:a.label,image:icons+id+'.webp'}));
 const open=new Set(areas.map(a=>a.id)),rows=[];
 const add=(id,area,kind,name,stage,image,p)=>{
  if(open.has(area)&&Number.isFinite(p.x)&&Number.isFinite(p.y))
   rows.push({id,area,kind,name,stage,image,point:{x:p.x,y:p.y},usable:!!F.signUsable?.(s,id)});
 };
 if(open.has('lower')){
  // logs() annotates the supplied fallen records. Keep those transient fields out of the save.
  const cycle=s.world.bambooCycle;
  const copy=cycle?{...s,world:{...s.world,bambooCycle:{...cycle,fallen:cycle.fallen.map(q=>({...q}))}}}:s;
  const phases={fallen:'막 쓰러짐',drying:'마르는 중','leaf-litter':'삭는 중',compost:'거름으로 돌아가는 중'};
  for(const q of F.BambooGrove.logs(copy)){
   const label=q.stage==='compost'?'대나무 거름':'쓰러진 대나무';
   add(q.id,'lower','wood',label,phases[q.stage],bamboo+'decay/bamboo-'+q.stage+'.webp',F.BambooGrove.compostSpot(q));
  }
  for(const q of F.BambooGrove.liveShoots(s))
   add(q.id,'lower','plant','죽순',q.foraged?'뜯긴 자국':'자라는 중',bamboo+'sprites/Bamboo-Shoot-01.webp',q);
 }
 if(open.has('meadow')){
  for(const q of F.Litter.piles(s).filter(p=>p.kind==='silvergrass')){
   const k=F.Litter.silverStage(q).stage;
   add(q.id,'meadow','plant',k===2?'억새 거름':'억새 잎더미',['마른 잎','삭는 중','거름이 됨'][k],
    k===0?icons+'grass.webp':silver+(k===1?'mellow':'humus')+'-a.webp',q);
  }
  for(const q of F.MeadowPuddles.active(s)){
   if(q.water<=0&&!q.snow)continue;
   const low=q.water<q.capacity*.25;
   add(q.id,'meadow','water','들판 웅덩이',q.snow>0?'눈이 쌓임':low?'물이 적음':'물이 고임',
    icons+(low?'drying':'water')+'.webp',q);
  }
 }
 // 직접 벤 나무의 밑동. 움싹이 다 자라면 여느 나무로 돌아가 목록에서 빠진다.
 for(const q of F.Trees.active(s)){
  const waiting=F.Trees.stump(q);
  if(!waiting&&!F.Trees.resprout(q))continue;
  add('stump-'+q.id,F.World.regionAt(s,q)??'forest','wood',F.Trees.name(q.id)+' 그루터기',waiting?'움싹을 기다리는 중':'움싹이 자라는 중',
   icons+(waiting?'stump':'stump-shoot')+'.webp',q);
 }
 if(s.weather.kind!=='snow'){
  const wet=s.weather.kind==='rain';
  function pool(id,a,name,p){
   add('rain-'+id,a,'water',name,wet?'빗물이 고임':'마르는 중',icons+(wet?'water':'drying')+'.webp',p.point);
  }
  for(const q of rain.groundPools(s,wet?undefined:paintMin))pool(q.id,q.region,'빗물 웅덩이',q);
  for(const patch of s.patches){
   const q=rain.rainPool(s,patch,wet?undefined:paintMin);
   if(q)pool(patch.id,'forest',F.Objects.nameOf(patch.id,s)+' 옆 웅덩이',q);
  }
 }
 return {areas,rows};
}
function group(model,kind='all'){
 const seen=new Set();
 const areas=model.areas.map(a=>({...a,items:[]}));
 const byId=new Map(areas.map(a=>[a.id,a]));
 for(const q of model.rows){
  if(!byId.has(q.area)||seen.has(q.id)||!q.id||!Number.isFinite(q.point?.x)||!Number.isFinite(q.point?.y))continue;
  seen.add(q.id);
  if(kind==='all'||q.kind===kind)byId.get(q.area).items.push(q);
 }
 return areas;
}
function mount({panel,world,read,locate,open,position,asset=x=>x,reduced=()=>false}){
 const el=(tag,cls,text)=>{
  const node=document.createElement(tag);node.className='fs-'+cls;
  if(text!==undefined)node.textContent=text;
  if(tag==='button')node.type='button';
  return node;
 };
 const button=(cls,text,fn)=>{const b=el('button',cls,text);b.onclick=fn;return b;};
 const pic=(url,cls)=>{const img=el('img',cls);img.src=asset(url);img.alt='';return img;};
 const header=panel.querySelector('.today-head'),tabs=el('div','tabs');
 const journal=button('tab','오늘의 기록',reset),signs=button('tab','숲의 흔적',()=>enter());
 const body=el('section','body'),filters=el('div','filters'),list=el('div','list'),note=el('p','note');
 let active=false,kind='all',area=null,current=null,key='',savedY=0,focusId='';
 note.setAttribute('role','status');
 tabs.setAttribute('role','group');tabs.setAttribute('aria-label','오늘의 숲 보기');
 tabs.append(journal,signs);body.append(filters,list,note);header.after(tabs,body);
 const marker=el('div','marker'),returnBar=el('div','return');
 marker.setAttribute('aria-hidden','true');marker.hidden=returnBar.hidden=true;
 const backButton=button('resume','',resume),dismiss=button('dismiss','×',()=>clear(true));
 dismiss.setAttribute('aria-label','위치 안내 닫기');
 returnBar.append(backButton,dismiss);world.append(marker,returnBar);
 function clear(focus=false){
  const wasOpen=!!current;current=null;marker.hidden=returnBar.hidden=true;
  if(focus&&wasOpen)world.querySelector('#today-open')?.focus({preventScroll:true});
 }
 function pinpoint(){
  if(!current)return;
  const p=position(current.point);
  marker.style.left=p.x+'px';marker.style.top=p.y+'px';
  marker.classList.toggle('static',reduced());
 }
 function mode(show){
  active=show;body.hidden=!show;panel.classList.toggle('fs-on',show);
  journal.setAttribute('aria-pressed',String(!show));signs.setAttribute('aria-pressed',String(show));
 }
 function reset(){
  mode(false);clear();kind='all';area=null;key='';focusId='';savedY=0;
  list.replaceChildren();filters.replaceChildren();panel.scrollTop=0;
 }
 function enter(){
  mode(true);panel.scrollTop=0;refresh();
 }
 function jump(id){
  const q=group(read()).flatMap(a=>a.items).find(q=>q.id===id);
  if(!q){refresh();note.textContent='이 흔적은 사라졌어요.';return;}
  const prev={kind,area,savedY,rowY:list.scrollTop,focusId:id};
  locate(q.point);
  current={...q,prev};
  backButton.replaceChildren(el('span','back','‹'),pic(q.image,'tiny'),el('span','location',q.name+' · '+q.stage));
  backButton.setAttribute('aria-label',q.name+' · '+q.stage+' · 흔적 목록으로');
  returnBar.hidden=marker.hidden=false;pinpoint();backButton.focus({preventScroll:true});
 }
 function resume(){
  if(!current)return;
  const prev=current.prev;clear();open();
  if(panel.hidden)return;
  ({kind,area,savedY,focusId}=prev);
  enter();list.scrollTop=prev.rowY;
  const match=[...list.children].find(b=>b.dataset.uid===focusId);
  (match||filters.firstChild)?.focus({preventScroll:true});
 }
 function back(){
  if(current){resume();return true;}
  if(!active)return false;
  if(area){
   const before=area;area=null;key='';refresh();list.scrollTop=savedY;
   ([...list.children].find(b=>b.dataset.uid===before)||signs).focus({preventScroll:true});
  }else{reset();journal.focus({preventScroll:true});}
  return true;
 }
 function syncLocation(){
  if(!current)return;
  const row=group(read()).flatMap(a=>a.items).find(r=>r.id===current.id);
  if(!row||row.area!==current.area||row.point.x!==current.point.x||row.point.y!==current.point.y){clear();return;}
  if(current.stage===row.stage&&current.name===row.name)return;
  Object.assign(current,row);
  backButton.replaceChildren(el('span','back','‹'),pic(row.image,'tiny'),el('span','location',row.name+' · '+row.stage));
  backButton.setAttribute('aria-label',row.name+' · '+row.stage+' · 흔적 목록으로');
 }
 function refresh(){
  if(!active||panel.hidden)return;
  const model=read();
  const sections=group(model,kind),all=group(model).flatMap(a=>a.items);
  const counts=Object.keys(kinds).map(k=>k==='all'?all.length:all.filter(q=>q.kind===k).length);
  const here=sections.find(a=>a.id===area);
  if(area&&!here)area=null;
  const signature=JSON.stringify([kind,area,sections,counts]);
  if(key===signature)return;
  key=signature;
  const oldFocus=document.activeElement?.dataset.fsFocus,y=list.scrollTop;
  filters.replaceChildren();list.replaceChildren();note.textContent='';
  if(here){
   const title=button('heading','‹  '+here.label,back);
   title.setAttribute('aria-label','지역 목록으로 돌아가기');title.dataset.fsFocus='back';
   filters.append(title,el('span','total',(kind==='all'?'전체':kinds[kind])+' '+here.items.length+'개'));
   const order=new Map(),freq=new Map();
   for(const q of here.items)freq.set(q.name,(freq.get(q.name)||0)+1);
   for(const q of here.items){
    const i=(order.get(q.name)||0)+1;order.set(q.name,i);
    const multiple=freq.get(q.name)>1;
    const b=button('item','',()=>jump(q.id));
    const label=q.name+(multiple?' '+i:'');
    const text=el('span','copy');
    text.append(el('strong','name',label),el('span','state',q.stage));
    b.append(pic(q.image,'object'),text,el('span','goto','찾기'));
    b.setAttribute('aria-label',label+' · '+q.stage+' 위치 찾기');
    b.dataset.uid=b.dataset.fsFocus=q.id;list.append(b);
   }
   if(!here.items.length)note.textContent='지금 이곳에 남은 흔적이 없어요.';
  }else{
   Object.keys(kinds).forEach((k,i)=>{
    const b=button('filter',kinds[k]+' '+counts[i],()=>{
     kind=k;list.scrollTop=0;refresh();
    });
    b.dataset.fsFocus='filter-'+k;
    b.setAttribute('aria-pressed',String(kind===k));filters.append(b);
   });
   for(const a of sections){
    const n=a.items.length;
    const b=button('area','',()=>{
     savedY=list.scrollTop;area=a.id;list.scrollTop=0;refresh();
     filters.firstChild.focus({preventScroll:true});
    });
    const byStage=new Map();
    for(const q of a.items){
     const t=q.kind==='water'?'웅덩이':q.name.replace('억새 잎더미','억새 잎');
     byStage.set(t,(byStage.get(t)||0)+1);
    }
    const short=[...byStage].map(([k,v])=>k+' '+v);
    const single=n>0&&short.length===1&&a.items.every(q=>q.stage===a.items[0].stage);
    const desc=single?[...byStage.keys()][0]+' · '+a.items[0].stage:short.slice(0,2).join(' · ')+(short.length>2?' 외 '+(short.length-2)+'종':'');
    const text=el('span','copy');
    text.append(el('strong','name',a.label),el('span','sub',desc||'흔적 없음'));
    b.append(pic(a.image,'place'),text,el('strong','count',n),el('span','arrow',n?'›':''));
    b.disabled=!n;b.setAttribute('aria-label',a.label+' '+n+'개 '+desc);b.dataset.uid=b.dataset.fsFocus=a.id;list.append(b);
   }
   if(!counts[0])note.textContent='비가 오거나 바람이 불면 숲에 새 흔적이 남아요.';
  }
  list.scrollTop=y;
  if(oldFocus)([...body.querySelectorAll('button')].find(b=>b.dataset.fsFocus===oldFocus&&!b.disabled)||signs).focus({preventScroll:true});
 }
 reset();
 return {back,clear,pinpoint,reset,refresh,syncLocation,get active(){return active;},get locating(){return !!current;}};
}
return {collect,group,mount};
});
