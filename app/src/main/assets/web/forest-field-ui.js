// Natural materials use the same art and projection in the catalogue and on the map.
// Keep the session here. The only persistent writes go through the engine transaction.
(function(root){
'use strict';
function mount({F,read,scene,panel,commit,notice,escape,thumb,icon,focus,layout,browse,finish,begin,guide,guard,revealMeadow}){
 const C=F.FieldCraft,cam=scene.camera;
 const images=new Map(),snow=new Map(),shadows=new Map();
 let labelLayer=null,labelView=null;
 let page=null,options=[],chosen=null,lit=null,marks=[],revision='',grabStart,lastLight,pinNode;
 const item=id=>C.find(read(),id);
 const recipe=id=>C.RECIPES[id];
 const locked=r=>r.result.via==='decor'&&F.BambooDecor.spec(r.result.type)?.goal&&
  !F.BambooDecor.unlocked(read(),r.result.type);
 const recipeType=r=>r.result.type||r.id;
 const available=r=>!r.regions||r.regions.some(id=>F.World.areaOpen(read(),id));
 const activeRecipes=type=>Object.values(C.RECIPES).filter(r=>r.needs[type]&&available(r));
 const title=type=>C.spec(type).name;
 const M=F.RockMoss;
 const sale=type=>!M.intro(read())&&F.Recruitment.starterGift(read(),'moss')&&type==='small-moss'&&!read().world.naturals?.starter;
 function image(spec){
  if(!images.has(spec.art)){const im=new Image();im.src=spec.art;images.set(spec.art,im);}
  return images.get(spec.art);
 }
 function frost(d,img){
  if(!snow.has(d.type)){
   const a=document.createElement('canvas'),g=a.getContext('2d');
   a.width=150;a.height=Math.max(1,Math.round(150*d.frame[3]/d.frame[2]));
   g.drawImage(img,...d.frame,0,0,a.width,a.height);
   g.globalCompositeOperation='source-in';
   const wash=g.createLinearGradient(0,0,0,a.height);
   wash.addColorStop(0,'#fdfefe');wash.addColorStop(.46,'#edf3f5ce');wash.addColorStop(1,'#eef7ff00');
   g.fillStyle=wash;g.fillRect(0,0,a.width,a.height);snow.set(d.type,a);
  }
  return snow.get(d.type);
 }
 // Cache a soft contact shadow from the actual silhouette, including the gaps between stems.
 function shadow(d,img){
  if(!shadows.has(d.type)){
   const a=document.createElement('canvas'),g=a.getContext('2d');
   a.width=160;a.height=Math.round(160*d.frame[3]/d.frame[2]);
   g.filter='blur(2px)';g.drawImage(img,...d.frame,0,0,a.width,a.height);
   g.filter='none';g.globalCompositeOperation='source-in';g.fillStyle='#4c402e';g.fillRect(0,0,a.width,a.height);
   shadows.set(d.type,a);
  }
  return shadows.get(d.type);
 }
 function drawItem(c,w,h,s,p,draft){
  const d=C.spec(p.type),art=image(d);
  if(!art.naturalWidth)return;
  const width=w*d.width,height=width*d.frame[3]/d.frame[2],px=1/cam.scale;
  const rect=[-width/2,-height*.82,width,height];
  c.save();c.translate(p.x*w,p.y*h);
  if(p.flip)c.scale(-1,1);
  const selected=draft||chosen?.ids.includes(p.id),wet=p.type==='slab'&&F.World.inStream(s,p);
  if(selected){
   const rx=Math.max(16*px,width*.56),ry=Math.max(8*px,height*.36);
   c.beginPath();c.ellipse(0,-height*.1,rx,ry,0,0,Math.PI*2);
   c.fillStyle='#fffcdb55';c.fill();c.strokeStyle=draft&&!C.fits(s,p.type,p)?'#a94c34':'#fff7c7';c.lineWidth=2*px;c.stroke();
  }
  c.save();c.globalAlpha*=wet?.28:.17;
  c.drawImage(shadow(d,art),rect[0],rect[1]+Math.min(3*px,height*.12),width,height);
  c.restore();
  if(draft)c.globalAlpha*=.84;
  c.drawImage(art,...d.frame,...rect);
  if(p.id&&s.world.rockMoss?.[p.id]>=1)root.paintRockMoss(c,p.type,M.count(s,p.id),rect);
  if(!draft)scene.rememberSprite(c,'natural',p.id,art,rect,d.frame);
  if(scene.groundSnowLayer?.settled&&!wet)c.drawImage(frost(d,art),...rect);
  if(wet){
   c.beginPath();c.ellipse(0,.08*height,width*.53,height*.21,0,.15,3.05);
   c.strokeStyle='#ecf7efbc';c.lineWidth=px;c.stroke();
  }
  c.restore();
 }
 function layers(c,w,h,s,out){
  const items=s.world?.naturals?.items;
  if(!items?.length&&!page)return;
  const draft=page?.kind==='place'?page.point:null;
  const add=(p,preview)=>{
   const at=cam.screen(p);
   if(at.x< -w*cam.scale*.24||at.x>cam.vw+w*cam.scale*.24||at.y< -40||at.y>cam.vh+h*cam.scale*.2)return;
   out.push({at:p.y,paintMeadow:()=>drawItem(c,w,h,s,p,preview)});
  };
  if(items)for(const p of items)if(!p.stored&&p.id!==draft?.id&&F.World.areaContains(s,p))add(p,false);
  if(draft&&!page.pile)for(const p of page.gift||page.source?mossCluster(draft).slice(0,page.amount):[draft])add(p,true);
 }
 function waterOK(s,c){
  return c.recipe!=='stream-crossing'||c.ids.length===5&&c.ids.every(id=>{
   const p=C.find(s,id);
   return p&&!p.stored&&p.type==='slab'&&F.World.inStream(s,p);
  });
 }
 // Store the group's full vertical extent in world units. The icon's radius stays in screen pixels.
 function extent(s,o){
  let top=o.spot.y,bottom=top;
  for(const id of o.ids){
   const p=C.pose(C.find(s,id));if(!p||p.stored)continue;
   top=Math.min(top,p.y-p.height*.82);bottom=Math.max(bottom,p.y+p.height*.18);
  }
  return {top,bottom};
 }
 // Keep the explanation in the HUD, outside of photos, with a native touch target.
 function labelPositions(){
  if(!labelLayer&&!marks.length)return;
  const visible=!page&&marks.length&&guard();
  if(!visible){
   if(labelLayer&&!labelLayer.hidden)labelLayer.hidden=true;
   return;
  }
  if(!labelLayer){
   labelLayer=document.createElement('div');labelLayer.className='fc-labels';
   panel.parentElement.append(labelLayer);
  }
  if(labelLayer.hidden)labelLayer.hidden=false;
  const view=[cam.tx,cam.ty,cam.scale,cam.vw,cam.visibleHeight];
  if(labelView&&view.every((x,i)=>x===labelView[i]))return;
  labelView=view;
  const placed=[];
  for(const mark of marks){
   let b=mark.button;
   if(!b){
    b=mark.button=document.createElement('button');
    const multi=mark.group.length>1;
    b.type='button';b.className='fc-label';
    b.textContent=multi?'조합 '+mark.group.length+'가지 보기':mark.treeId?'나무를 쉼터로':mark.name+' 만들기';
    b.setAttribute('aria-label',multi?b.textContent:mark.name+' 만들기 미리보기');
    b.onclick=()=>{
     if(!guard()||!item(mark.ids[0])||!begin())return;
     detail(mark.ids[0],!multi,mark.group);
    };
    labelLayer.append(b);
   }
   const p=cam.screen(mark.spot),half=b.offsetWidth/2;
   const off=p.x<0||p.x>cam.vw||p.y<0||p.y>cam.visibleHeight;
   const x=Math.max(half+6,Math.min(cam.vw-half-6,p.x));
   const high=cam.screen({x:mark.spot.x,y:mark.top}).y-31;
   const low=cam.screen({x:mark.spot.x,y:mark.bottom}).y+31;
   const clear=y=>y>26&&y<cam.visibleHeight-28&&
    !(y<84&&x-half<138)&&!(y<220&&x+half>cam.vw-62)&&
    !placed.some(a=>Math.abs(a.x-x)<a.half+half+6&&Math.abs(a.y-y)<48);
   const y=clear(high)?high:low;
   // Overlapping recipes remain accessible on the decorations themselves.
   const hide=off||placed.length>=3||!clear(y);
   b.style.visibility=hide?'hidden':'';
   if(hide)continue;
   placed.push({x,y,half});
   b.style.transform='translate('+x+'px,'+y+'px) translate(-50%,-50%)';
   b.style.setProperty('--tip',Math.max(-half+15,Math.min(half-15,p.x-x))+'px');
   b.classList.toggle('below',y===low);
  }
 }
 function refreshMarks(){
  const s=read(),a=s.world?.naturals?.items;
  if(!a?.length){if(marks.length)labelLayer?.replaceChildren();marks=[];revision='';labelView=null;return;}
  const bridgeReady=F.firstBridgeDue(s);
  const k=JSON.stringify([a,s.world?.naturals?.passed,C.sites(s),C.matureTrees(s).map(t=>[t.id,t.x,t.y]),s.world?.regions,s.layoutRevision,s.firstDay?.starter?.complete,bridgeReady]);
  if(k===revision)return;
  revision=k;marks=[];labelView=null;labelLayer?.replaceChildren();
  const eligible=[];
  const candidates=C.candidates(s);
  const trees=new Map();
  for(const o of candidates){
   if(o.treeId)for(const q of C.options(s,o.ids[0])){
    if(q.treeId&&!s.world.naturals.passed?.includes(q.key))trees.set(q.key,q);
   }
  }
  for(const o of [...candidates.filter(q=>!q.treeId),...trees.values()]){
   if(!inReach(s,o))continue;
   if(!waterOK(s,o)||locked(recipe(o.recipe)))continue;
   if(o.recipe==='crevice'&&s.firstDay?.trail?.discovery&&!M.intro(s)&&!s.firstDay.starter.complete)continue;
   if(o.recipe==='stream-crossing'&&s.firstDay?.trail?.discovery&&!F.World.southScrollOpen(s)&&!bridgeReady)continue;
   eligible.push(o);
  }
  // One label per overlapping set. Keep every offered recipe accessible in its list.
  const seen=new Set();
  for(const o of eligible.sort((a,b)=>b.ids.length-a.ids.length)){
   if(seen.has(o.key))continue;
   const group=eligible.filter(q=>!seen.has(q.key)&&q.ids.some(id=>o.ids.includes(id)));
   for(const q of group)seen.add(q.key);
   const ids=[...new Set(group.flatMap(q=>q.ids))];
   marks.push({...o,group,...extent(s,{spot:o.spot,ids})});
  }
 }
 function hints(c,w,h){
  labelPositions();
  if(page?.kind==='place'){
   if(page.pile){
    const p=page.point;
    c.save();c.lineWidth=2/cam.scale;c.strokeStyle=F.Litter.pileMoveIssue(read(),page.pile,p)?'#ad553d':'#fff7c7';
    c.beginPath();c.ellipse(p.x*w,p.y*h,Math.max(18/cam.scale,w*.07),Math.max(9/cam.scale,w*.033),0,0,2*Math.PI);c.stroke();c.restore();
   }
   const g=page.guide;
   if(g){
    c.save();c.lineWidth=1.5/cam.scale;c.strokeStyle='#fff5c4';c.fillStyle='#e9eda026';
    c.setLineDash([5/cam.scale,4/cam.scale]);c.beginPath();c.arc(g.x*w,g.y*h,g.radius*w,0,Math.PI*2);c.stroke();c.fill();c.restore();
   }
   return;
  }
 }
 const action=(key,label,id='',cls='secondary',disabled=false)=>'<button class="'+cls+'" data-action="field-'+key+'" data-id="'+escape(id)+'"'+(disabled?' disabled':'')+'>'+label+'</button>';
 const art=r=>thumb(recipeType(r));
 function head(name,sub,pic){
  return '<div class="fc-line"><button class="ed-icon" data-action="field-back" aria-label="뒤로">'+icon('back')+'</button>'+pic+
   '<div class="fc-caption"><strong>'+escape(name)+'</strong><small>'+escape(sub)+'</small></div><button class="ed-icon" data-action="field-close" aria-label="닫기">'+icon('close')+'</button></div>';
 }
 const actions=html=>'<div class="fc-buttons">'+html+'</div>';
 const note=html=>'<p class="fc-note" role="status">'+html+'</p>';
 function show(html){
  panel.classList.remove('folded');panel.dataset.mode='field';panel.innerHTML='<div class="fc-wrap">'+html+'</div>';
  panel.scrollTop=0;layout();
 }
 function pin(){
  if(!pinNode)return;
  const p=cam.screen(lit.spot);
  pinNode.hidden=p.x<0||p.x>scene.vw||p.y<0||p.y>cam.visibleHeight;
  pinNode.style.transform='translate('+p.x+'px,'+p.y+'px)';
  const {top,bottom}=extent(read(),chosen);
  const rise=Math.max(24,p.y-cam.screen({x:lit.spot.x,y:top}).y+12);
  const below=p.y<rise+72;
  const gap=below?Math.max(24,cam.screen({x:lit.spot.x,y:bottom}).y-p.y+12):rise;
  pinNode.style.setProperty('--pin-gap',Math.round(gap)+'px');
  pinNode.classList.toggle('below',below);
 }
 function showResult(){
  pinNode?.remove();pinNode=null;
  if(!lit?.ok)return;
  pinNode=document.createElement('div');
  pinNode.className='fc-pin';pinNode.setAttribute('aria-hidden','true');
  pinNode.innerHTML='<div class="object-thumb">'+art(recipe(chosen.recipe))+'</div>';
  panel.parentElement.append(pinNode);pin();
 }
 function clear(){
  pinNode?.remove();pinNode=null;
  page=null;chosen=null;options=[];lit=null;grabStart=null;
 }
 function back(){
  if(page?.kind==='confirm'&&item(page.id)){detail(page.id,false,page.group);return;}
  clear();browse();
 }
 function issue(type,point){
  if(!C.fits(read(),type,point))return type==='slab'?'시냇물 위나 마른 땅에 놓아 주세요.':'열린 숲의 마른 땅을 골라 주세요.';
  return '';
 }
 function startPoint(type,near){
  const s=read(),m=near||cam.world(scene.vw/2,cam.visibleHeight*.58);
  for(let j=0;j<10;j++)for(let i=0;i<(j?12:1);i++){
   const p={x:m.x+j*.036*Math.cos(i*Math.PI/6),y:m.y+j*.0225*Math.sin(i*Math.PI/6)};
   if(C.fits(s,type,p))return p;
  }
  return {x:m.x,y:m.y};
 }
 // Follow the stream normal, spaced across the banks. Each slab still needs a tap.
 function nextSlab(last){
  const s=read(),line=F.World.streamGeometry(s)?.main;
  if(!line?.length)return;
  // Anchor the row by x so the previous stone's offset never drifts along a bend.
  const x=last?.x??F.World.WIND_MEADOW.northBank.x;
  const near=line.reduce((a,b)=>Math.abs(a.x-x)<Math.abs(b.x-x)?a:b);
  const stones=C.placed(s).filter(p=>p.type==='slab'&&F.World.inStream(s,p)&&C.distance(p,near)<=C.REACH);
  for(const k of [-.8,-.4,0,.4,.8]){
   const p={x:near.x,y:near.y+near.r*k};
   if(F.World.inStream(s,p)&&stones.every(q=>C.distance(p,q)>.016))return p;
  }
 }
 // The free clump lives only in the preview until all five can be placed together.
 function mossCluster(p){
  const cluster=[[0,0],[-.06,-.017],[.056,-.023],[-.033,.022],[.04,.015]].map(([dx,dy],i)=>({
   x:p.x+(p.flip?-dx:dx),y:p.y+dy,type:p.type,flip:i%2?!p.flip:p.flip
  }));
  if(page?.source){
   // Fill the empty parts of the same bed when moving the tufts in several trips.
   const planted=C.placed(read()).filter(z=>z.type==='small-moss');
   const occupied=q=>planted.some(z=>C.distance(q,z)<.025);
   cluster.sort((a,b)=>Number(occupied(a))-Number(occupied(b)));
  }
  return cluster;
 }
 function fromStone(id){
  const s=read(),q=M.source(s,id);
  if(!q?.count||!M.canPick(s)||!begin())return;
  const nook=F.Objects.patch(s,'crevice');
  const first=M.intro(s)&&nook&&!F.Objects.patch(s,'moss')&&s.recruitment.settled.length<2;
  const near=first?guide('moss')||{x:nook.x+(nook.x<.5?.24:-.24),y:nook.y}:{x:q.x,y:q.y+.08};
  open('small-moss',null,near);
  page.source=id;page.amount=q.count;page.firstMoss=!!first;
  if(first)page.guide={x:nook.x,y:nook.y,radius:F.Recruitment.ELLISII_RADIUS};
  render();
 }
 function movePile(id){
  const p=F.Litter.movablePile(read(),id);
  if(!p||!begin())return;
  const point={x:p.x,y:p.y};
  clear();page={kind:'place',point,pile:id};startDrag(point);
 }
 function open(type,id,near){
  if(!C.spec(type)||id&&!item(id))return;
  const p=id?item(id):null,isGift=!p&&sale(type);
  const last=C.placed(read()).filter(x=>x.type===type&&x.id!==id).at(-1);
  const firstRock=type==='boulder'&&read().firstDay?.trail?.discovery&&!F.Objects.patch(read(),'crevice')&&(M.intro(read())||read().firstDay.starter.complete);
  let target=near,g=null;
  if(isGift&&!last)target=target||{x:.64,y:.52};
  if(firstRock&&!last)target=target||(M.intro(read())?{x:.35,y:.49}:guide('crevice'));
  if(firstRock){
   const moss=F.Objects.patch(read(),'moss');
   if(moss)g={x:moss.x,y:moss.y,radius:.2};
  }
  if(last&&(isGift||firstRock||type==='slab'||near)){
   target=target||{x:last.x+.07,y:last.y};
   if(!g)g={x:last.x,y:last.y,radius:C.REACH};
  }
  if(type==='slab'&&(F.firstBridgeDue(read())||last&&F.World.inStream(read(),last))){
   target=nextSlab(last&&F.World.inStream(read(),last)?last:null)||target;
  }
  const point={...(p&&!p.stored?p:startPoint(type,target)),type,id,flip:!!p?.flip};
  clear();page={kind:'place',point,guide:g,gift:isGift,firstRock};
  startDrag(point);
 }
 function startDrag(point){
  scene.placementGrab=q=>{if(!scene.handleHit(q,point))return false;grabStart={...point,dx:point.x-q.x,dy:point.y-q.y};return true;};
  scene.placementDrag=q=>{point.x=q.x+grabStart.dx;point.y=q.y+grabStart.dy;};
  render();focus(point);
 }
 function startBridge(){
  const s=read();
  // Resume a ready set or a stored slab before proposing another purchase.
  const ready=C.candidates(s,{all:true}).find(o=>o.recipe==='stream-crossing'&&waterOK(s,o));
  if(ready){detail(ready.ids[0],false,[ready]);confirm(0);return;}
  const stored=C.items(s).find(p=>p.type==='slab'&&p.stored);
  open('slab',stored?.id);
 }
 function place(){
  if(page.pile){
   const s=read(),blocked=F.Litter.pileMoveIssue(s,page.pile,page.point);
   const silver=F.Litter.pile(s,page.pile)?.kind===F.Litter.SILVER.kind;
   show(head(silver?'억새 잎더미':'낙엽더미','자리 옮기기',thumb(silver?'dry-grass':'leaf-handful'))+
    note(blocked||'옮겨도 잎이 삭은 정도는 그대로예요.')+actions(action('place','옮기기','','primary',!!blocked)));
   return;
  }
  const {point:p,gift,firstRock}=page,s=read(),d=C.spec(p.type);
  const origin=item(p.id),buy=!origin&&!page.source,move=origin&&!origin.stored;
  const price=M.price(s,p.type);
  if(page.source){
   const q=M.source(s,page.source),points=mossCluster(p).slice(0,page.amount);
   const blocked=!q||q.count<page.amount?'이끼가 더 자라야 해요.':C.items(s).length+page.amount>C.LIMIT?'자연물 보유 한도를 확인해 주세요.':
    points.map(z=>issue(p.type,z)).find(Boolean);
   const buttons=Array.from({length:q?.count||0},(_,i)=>action('amount',i+1+'포기',String(i+1),i+1===page.amount?'primary':'secondary')).join('');
   show(head('이끼 옮겨 심기','바위에 남을 이끼 '+Math.max(0,(q?.count||0)-page.amount)+'포기',thumb(p.type))+
    note(blocked||(page.firstMoss?'바위틈 곁의 점선 안에 다섯 포기를 모아 보세요.':'옮길 포기 수와 심을 곳을 골라 주세요.'))+
    '<div class="fc-amount">'+buttons+'</div>'+actions(action('place',page.amount+'포기 옮겨 심기','','primary',!!blocked)));
   return;
  }
  const blocked=gift?mossCluster(p).map(q=>issue(p.type,q)).find(Boolean):issue(p.type,p)||(buy&&price?F.Sunlight.status(s,price):'');
  let hint='땅을 누르거나 끌어서 놓을 곳을 정해 주세요.';
  if(gift&&!move)hint='이끼 다섯 포기를 한 번에 놓아요. 모아서 이끼 자리를 만들 수도 있어요.';
  if(firstRock&&!move)hint=M.intro(s)?'큰 바위 두 개를 나란히 놓아 바위틈을 만들어 보세요.':'이끼 곁에 큰 바위 두 개를 모아 바위틈을 만들어 보세요.';
  if(p.type==='slab'&&F.World.areaOpen(s,'creek')){
   const n=C.placed(s).filter(q=>q.id!==p.id&&q.type==='slab'&&F.World.inStream(s,q)).length;
   hint='판돌 '+n+' / 5장 · 시냇물 위에 한 장씩 놓아 주세요.';
  }
  const recipes=activeRecipes(p.type);
  const unchanged=move&&origin.x===p.x&&origin.y===p.y&&!!origin.flip===!!p.flip;
  const caption=gift?'다섯 포기 · 첫 선물':move?'자리 옮기기':buy?price?'햇볕 '+price:'첫 바위틈 · 무료':'보관함에서 꺼내기';
  show(head(d.name,caption,thumb(p.type))+note(blocked?escape(blocked):hint)+
   (recipes.length?'<details class="fc-needs"><summary>만들 수 있는 것 · '+recipes.length+'종</summary>'+recipes.map(r=>'<p><b>'+escape(r.name)+'</b> · '+ingredients(r)+'</p>').join('')+'</details>':'')+
   actions(action('flip','뒤집기')+action('place',gift?'다섯 포기 놓기':buy?price?'사서 놓기':'무료로 놓기':move?'옮기기':'다시 놓기','','primary',!!blocked||unchanged)));
 }
 function ingredients(r){
  return (r.id==='meadow-thatch-shelter'?'마른 억새 잎더미 곁 · ':r.tree?'다 자란 나무 1 · ':'')+Object.entries(r.needs).map(([t,n])=>escape(title(t))+' '+n).join(' · ');
 }
 // Use the engine's final geometry, including the centre of the group and local traces.
 function inReach(s,o){
  try{C.plan(s,o.recipe,o.ids,undefined,o.treeId);return true;}catch{return false;}
 }
 function choices(id){
  const s=read();
  return C.options(s,id).filter(o=>waterOK(s,o)&&inReach(s,o));
 }
 function preview(o){
  const s=read(),r=recipe(o.recipe);
  if(!waterOK(s,o))return {reason:'시냇물 위에 판돌 다섯 장을 놓아 주세요.'};
  if(locked(r))return {reason:'숲의 목표를 달성하면 만들 수 있어요.'};
  if(r.id==='crevice'&&s.firstDay?.trail?.discovery&&!M.intro(s)&&!s.firstDay.starter.complete)return {reason:'디코가 숲에 머물면 만들 수 있어요.'};
  return o.treeId?F.craftPreview(s,o.recipe,o.ids,o.spot,o.treeId):F.craftPreview(s,o.recipe,o.ids);
 }
 function synergies(id){
  return F.Synergy.list(read()).filter(q=>q.id===id||q.with===id).map(q=>{
   if(q.kind==='leaf-drip')return q.active?'잎을 타고 빗물이 15% 더 모여요.':'비가 오면 잎을 타고 빗물이 15% 더 모여요.';
   if(q.kind==='shade-water')return q.active?'그늘 덕분에 물이 15% 덜 말라요.':'맑은 낮에는 그늘에서 물이 15% 덜 말라요.';
   return q.active?'돌담 덕분에 쉼터 안에는 바람이 들지 않아요.':'이쪽에서 바람이 불면 돌담이 쉼터를 지켜 줘요.';
  });
 }
 function detail(id,auto=false,group=null){
  clear();const p=item(id);if(!p||p.stored)return browse();
  scene.placementGrab=scene.placementDrag=null;
  page={kind:'detail',id,group,expiresAt:p.expiresAt};options=group||choices(id);
  if(auto&&options.length===1&&!read().world.naturals.passed?.includes(options[0].key))return confirm(0);
  render();focus(p);
 }
 function info(){
  const p=item(page.id);if(!p)return clear();
  const d=C.spec(p.type),s=read();
  const rows=options.map((o,i)=>{const r=recipe(o.recipe);return action('confirm',art(r)+'<span>'+escape(r.name+(o.treeId?' · '+o.treeName+' 자리':''))+'</span> 〉',String(i),'fc-option');}).join('');
  const recipes=activeRecipes(p.type);
  const details=recipes.map(r=>'<p>'+escape(r.name)+' · '+ingredients(r)+'</p>').join('');
  const price=M.price(s,p.type),q=M.source(s,p.id);
  const canRepeat=C.sold(s,p.type)&&(!price||!F.Sunlight.status(s,price))&&C.items(s).length<C.LIMIT;
  show(head(d.name,q?'이끼 '+q.count+' / '+q.max+'포기':'숲에 놓인 자연물',thumb(p.type))+
   (q?.count&&M.canPick(s)?actions(action('pick','이끼 옮겨 심기',q.id,'primary')):'')+synergies(p.id).map(note).join('')+
   (p.expiresAt!==undefined?note('한 계절 안에 조합해 주세요. 남은 시간은 숲의 시간으로 약 '+Math.max(1,Math.ceil((p.expiresAt-s.worldTick)/F.Environment.DAY_SECONDS))+'일이에요.'):'')+
   (rows?'<div class="fc-options">'+rows+'</div>':'')+
   (details?'<details class="fc-needs" '+(!rows&&recipes.length<=3?'open':'')+'><summary>조합에 필요한 재료</summary>'+details+'</details>':'')+
   actions(action('move','옮기기')+(p.expiresAt===undefined?action('store','보관하기'):'')+(canRepeat?action('more','더 놓기','','primary'):'')));
 }
 function confirm(i){
  const o=options[i];if(!o)return;
  chosen=o;lit=preview(o);page.kind='confirm';
  page.expiresAt=Math.min(...o.ids.map(id=>item(id)?.expiresAt??Infinity));render();if(lit.ok)focus(lit.spot);
 }
 function confirmation(){
  const r=recipe(chosen.recipe),tree=chosen.treeId?F.Trees.name(chosen.treeId):'';
  const counts={};
  for(const id of chosen.ids){const p=item(id);if(p)counts[p.type]=(counts[p.type]||0)+1;}
  const traces=Object.entries(r.needs).filter(([t,n])=>n>(counts[t]||0)).map(([t,n])=>
   '쓰러진 대나무 곁이라 '+title(t)+' '+(n-(counts[t]||0))+'개를 대신해요.');
  if(r.id==='meadow-thatch-shelter')traces.push('근처의 마른 억새로 지붕을 덮어요.');
  show(head(r.name,tree?tree+' 자리':'완성 미리보기',art(r))+
   '<div class="fc-recipe">'+Object.entries(counts).map(([t,n])=>'<div>'+thumb(t)+'<span>'+escape(title(t))+' × '+n+'</span></div>').join('')+'</div>'+
   (lit.ok&&traces.length?note(escape(traces.join(' '))+' 한 곳에서 한 번만 쓸 수 있어요.'):'')+
   note(lit.ok?(tree?escape(tree)+'와 그늘이 사라지고 이 자리에 '+escape(r.name)+'만 남아요. ':'')+'완성한 뒤에는 되돌릴 수 없어요.':escape(lit.reason))+
   actions(action('pass','그대로 두기')+action('make',escape(r.name)+' 만들기','','primary',!lit.ok)));
 }
 function render(){
  if(!page)return;
  lastLight=F.Sunlight.balance(read());
  if(page.kind==='place')place();else if(page.kind==='detail')info();else {confirmation();showResult();}
 }
 function handle(key,id){
  if(key==='pick')return fromStone(id);
  if(key==='restore'){
   const p=item(id);
   if(p?.stored&&begin())open(p.type,id);
   return;
  }
  if(key==='edit'){if(item(id)&&begin())detail(id);return;}
  if(!page)return;
  if(key==='back')return back();
  if(key==='close'){clear();finish();return;}
  if(page.kind==='place'){
   const p=page.point;
   if(key==='amount'&&page.source){page.amount=Number(id);render();return;}
   if(key==='flip'){p.flip=!p.flip;render();return;}
   if(key==='place'){
    if(page.pile){
     if(commit(s=>F.Litter.movePile(s,page.pile,p))){clear();finish();notice('잎더미를 옮겼어요.');}
     return;
    }
    let saved;
    if(commit(s=>{
     if(page.source){
      saved=M.transplant(s,page.source,mossCluster(p).slice(0,page.amount))[0].id;
     }else if(page.gift){
      if(!F.claimStarterMoss(s,mossCluster(p)))throw Error('첫 선물을 이미 놓았어요.');
      const gifts=C.items(s).filter(q=>q.gift);
      if(gifts.length!==C.STARTER_MOSS)throw Error('이끼 다섯 포기를 함께 놓을 수 없어요.');
      saved=gifts[0].id;
     }else if(p.id){F.moveNatural(s,p.id,p);saved=p.id;}
     else {const q=F.buyNatural(s,p.type,p);if(p.flip)q.flip=true;saved=q.id;}
    }))detail(saved,true);
   }
   return;
  }
  if(page.kind==='detail'){
   const p=item(page.id);if(!p)return back();
   if(key==='store'){
    if(commit(s=>C.store(s,p.id))){
     clear();finish();notice(F.Recruitment.josa(title(p.type),'을','를')+' 보관함에 넣었어요.');
    }
    return;
   }
   if(key==='move')return open(p.type,p.id);
   if(key==='more')return open(p.type,null,{x:p.x+.07,y:p.y});
   if(key==='confirm')confirm(Number(id));
   return;
  }
  const o=chosen;
  if(key==='pass'&&commit(s=>F.craftPass(s,o.key))){clear();finish();notice('자연물을 그대로 두었어요.');}
  if(key==='make'&&lit.ok){
   const fresh=preview(o);
   if(!fresh.ok||fresh.sites.join()!==lit.sites.join()||fresh.spot.x!==lit.spot.x||fresh.spot.y!==lit.spot.y){lit=fresh;render();return;}
   const firstCrossing=o.recipe==='stream-crossing'&&F.firstBridgeDue(read());
   if(commit(s=>o.treeId?F.craft(s,o.recipe,o.ids,o.spot,o.treeId):F.craft(s,o.recipe,o.ids))){
    const {name,spot}=lit;clear();finish();
    if(firstCrossing){revealMeadow(spot);return;}
    const center=cam.screen(spot);
    if(center.y<cam.visibleHeight*.36||center.y>cam.visibleHeight*.78||center.x<80||center.x>cam.vw-80){
     cam.follow(spot);scene.cameraChanged();
    }
    notice(F.Recruitment.josa(name,'을','를')+' 숲에 놓았어요.');
   }
  }
 }
 return {movePile,get pileDraft(){return page?.pile?page:null;},fromStone,layers,hints,pin,refreshMarks,open,startBridge,handle,back,render,clear,synergies,sale,
  get active(){return !!page;},
  drop(cancel){if(page?.kind==='place'){if(cancel&&grabStart)Object.assign(page.point,{x:grabStart.x,y:grabStart.y});render();}},
  tap(point,grabbed){
   if(page){
    if(page.kind==='place'&&!grabbed){Object.assign(page.point,{x:point.x,y:point.y});render();}
    return true;
   }
   return false;
  },
  update(){
   refreshMarks();
   if(!page||scene.drag)return;
   // Craft confirmation consumes the inputs before commit returns. Only actual
   // expiration should close an active sheet during that synchronous update.
   const until=page.kind==='place'?page.point.expiresAt:page.expiresAt;
   if((page.pile&&!F.Litter.movablePile(read(),page.pile))||until<=read().worldTick){
    clear();finish();notice('재료를 쓸 수 있는 시간이 지났어요.');return;
   }
   const id=page.source||page.id;
   const growth=id?M.count(read(),id):0;
   if(page.kind==='place'&&lastLight!==F.Sunlight.balance(read())||page.growth!==growth&&['detail','place'].includes(page.kind)){
    page.growth=growth;render();
   }
  }
 };
}
root.ForestFieldUI={mount};
})(globalThis);
