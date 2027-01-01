// All views read the live garden on demand. No timers, second simulation or canvas.
window.ForestJournal=function(ui){
 'use strict';
 const {F,escape:esc,portrait,petPortraitAttrs,speciesName,coat,icon,read,notice}=ui;
 const Life=window.ForestLife,editions=window.ForestEditions;
 const button=(key,label,value='',css='',disabled=false)=>'<button type="button" class="'+css+'" data-j="'+key+'" data-value="'+esc(value)+'"'+(disabled?' disabled':'')+'>'+label+'</button>';
 const chip=(key,t,v,on)=>button(key,t,v,'jr-chip'+(on?' jr-on':''));
 const action=(key,t,v='',off=false)=>button(key,t,v,'primary jr-action',off);
 const note=t=>'<p class="jr-note">'+t+'</p>';
 const photo=p=>'<img class="jr-pet" '+petPortraitAttrs(p)+' alt="">';
 const art=id=>'<img class="jr-art" src="assets/forest/regions/'+id+'.webp" alt="">';
 const header=(title,extra='')=>'<div class="jr-row"><h2>'+title+'</h2>'+extra+'</div>';
 const badge=t=>'<span class="jr-badge">'+t+'</span>';
 const get=id=>read().individuals.find(p=>p.id===id);
 const saved=id=>{const p=get(id);return p?.sporeStored?p:null;};
 const gen=p=>(p.generation||1)+'세대';
 const look=p=>p.birthEdition?editions.catalog[p.birthEdition][0]:window.ForestHeredity.leafName(coat(p).leaf[0]);
 const origin=p=>p.sporeOrigin||{};
 const collected=p=>F.Environment.SEASON_NAMES[origin(p).season]||'계절 미기록';
 const treeName=p=>Object.hasOwn(F.Trees.TYPES,F.Trees.kind(origin(p).tree))?F.Trees.name(origin(p).tree):'기록 없음';
 const region=['forest','creek','meadow','south'];
 let filter='all',reverse=false,compare=false,picks=[],selected='',starter='ridley';
 function reset(){
  filter='all';reverse=false;compare=false;picks=[];selected='';starter='ridley';
 }
 function sheet(title,html){
  ui.sheet(title,'<div class="jr">'+html+'</div>');
 }
 function toggle(key,text,on){
  return '<button class="jr-row jr-toggle" data-j="'+key+'" role="switch" aria-checked="'+!!on+'"><span>'+text+'</span><i></i></button>';
 }
 function speed(){
  const rate=ui.rate(),s=read();
  sheet('숲의 시간','<p>하루가 지나는 시간을 골라요.</p><div class="jr-speeds">'+[1,2,3,4].map(v=>{
   const t=F.Environment.DAY_SECONDS/v;
   return button('rate','<b>'+v+'×</b><small>'+Math.floor(t/60)+'분'+(t%60?' '+t%60+'초':'')+'</small>',v,v===rate?'jr-on':'');
  }).join('')+'</div>'+toggle('slow','밤이 되면 1배속으로',s.settings.slowAtNight!==false)+
  note('성장과 수분 소모, 날씨 변화도 함께 빨라져요. 숲을 옮기거나 앱을 나가면 1배속으로 돌아와요.')+
  action('close',rate+'배속으로 계속하기'));
 }
 function slots(){
  const {active,slots}=Life.directory(read());
  sheet('내 숲　'+slots.length+' / '+Life.max,'<p>지금 머무는 숲에서만 시간이 흘러요.</p>'+
   slots.map((v,j)=>button('switch',art(region[j])+badge(j===active?'✓ 지금 머무는 숲':'☾ 쉬는 중')+
    '<strong>'+esc(v.name)+'</strong><small>'+v.season+' '+v.day+'일째　·　친구 '+v.count+'명</small>'+
    '<img class="jr-guest" src="'+portrait(v.species)+'" alt="">',j,'jr-slot'+(j===active?' jr-current':''))).join('')+
   (slots.length<Life.max?button('new','＋ 새 숲 만들기','','jr-new'):'')+
   note('충전한 숲은 함께 쓰고 햇볕과 친구, 보관함은 숲마다 따로 저장돼요. 백업 파일은 현재 숲 한 곳만 담아요.'));
 }
 function newSlot(){
  const option=(id,label,on)=>'<button type="button" data-j="opening" data-value="'+id+'" aria-pressed="'+on+'">'+label+'</button>';
  sheet('새 숲 만들기','<label>숲 이름<input id="jr-name" maxlength="8" placeholder="새봄 숲" autocomplete="off"></label>'+
   '<div class="jr-opening" role="group" aria-label="시작 방법">'+option('guide','튜토리얼 진행',true)+option('skip','건너뛰기',false)+'</div>'+
   '<div id="jr-guide"><div class="jr-guide-card"><img src="'+portrait('ridley')+'" alt="">'+
   '<div><b>리들리와 처음부터</b><small>큰 바위 두 개로 바위틈을 만들고 이끼를 옮겨 심어요.</small></div></div></div>'+
   '<div id="jr-quick" hidden><p>첫 친구</p><div class="jr-starters">'+Life.starters.map(k=>
     button('starter','<img src="'+portrait(k)+'" alt="">'+esc(speciesName({species:k})),k,k===starter?'jr-on':'')).join('')+'</div>'+
   '<small>바위틈과 이끼 자리가 있는 숲에서 바로 시작해요.</small></div>'+
   note('봄 1일째부터 시작해요. 지금 숲은 그동안 쉬어 가요.')+action('create','새 숲에서 시작하기'));
 }
 const coins=n=>'<span class="jr-coins">'+icon('sun')+Number(n).toLocaleString('ko-KR')+'</span>';
 const {Credits}=F,credit=ui.creditLabel;
 const confirmation='재료는 그대로 두고 배치를 확정할 때만 숲을 써요.';
 const wallet=()=>coins(F.Sunlight.balance(read()))+button('charge',credit(Credits.balance(read()))+' ＋','','jr-charge');
 const testNote='<p class="credit-note">테스트 전용이에요. 실제 결제나 요금 청구는 없어요.</p>';
 const won=n=>(n*110).toLocaleString('ko-KR')+'원';
 function charge(n=Credits.packs[0],confirm=false){
  if(!Credits.packs.includes(n))return;
  const before=Credits.balance(read()),after=before+n,full=after>Credits.limit;
  const total='<div class="jr-row credit-total"><small>충전 후 잔액</small><b>'+before.toLocaleString('ko-KR')+'숲 → '+after.toLocaleString('ko-KR')+'숲</b></div>';
  const packs=Credits.packs.map((v,i)=>'<button class="credit-pack" data-j="pack" data-value="'+v+'" aria-pressed="'+(n===v)+'">'+
   '<span class="credit-stack" aria-hidden="true">'+ui.creditIcon.repeat(i+1)+'</span><b>'+v+'숲</b><span>'+won(v)+'</span><i>'+(v===n?'✓':'')+'</i></button>').join('');
  sheet(confirm?'테스트 충전 확인':'수북 충전소',
   button(confirm?'pack':'store',confirm?'‹ 수북 충전소':'‹ 숲 관리',n,'jr-text')+
   '<div class="credit-summary">'+credit(confirm?n:before)+'<small>'+(confirm?'테스트로 충전할 수량':'모든 숲에서 함께 쓰는 잔액')+'</small></div>'+
   (confirm?'':'<div class="jr-row"><b>충전할 수량</b><small>예시 가격 · 1숲 = 110원</small></div>'+packs)+
   (full?note('최대 99,999숲까지 보유할 수 있어요.'):total)+testNote+
   action(confirm?'chargeNow':'verifyCharge',n+'숲 테스트 충전'+(confirm?' 확정':'하기'),n,full)+
   (confirm?button('pack','취소',n,'jr-text jr-action'):''));
 }
 const balance=()=>'<div class="jr-wallet">'+wallet()+'</div>';
 function store(){
  const {active,slots}=Life.directory(read()),slot=slots[active];
  sheet('숲 관리',balance()+
   button('slots',art(region[active])+'<span>지금 머무는 숲<strong>'+esc(slot.name)+'</strong></span><b>숲 전환 〉</b>','','jr-home')+
   '<div class="jr-row"><strong>시간 가속</strong>'+button('speed','세부 설정 〉','','jr-text')+'</div>'+
   '<div class="jr-rates">'+[1,2,3,4].map(n=>button('quickRate',n+'×',n,n===ui.rate()?'jr-on':'')).join('')+'</div>'+
   '<h3 class="jr-block jr-row">프리미엄 상품'+button('charge','숲 충전 ＋','','jr-charge')+'</h3>'+ui.shardProduct()+
   button('finished',ui.thumb('rock')+'<span><b>완성품 바로 놓기</b><small>재료 없이 완성된 사물을 배치해요.</small></span>'+credit(2)+'부터 〉','','jr-buy')+
   button('materials',icon('sun')+' 햇볕으로 재료 사기 〉','','jr-text jr-shop-link jr-coins'));
 }
 function catalog(recipes){
  const choices=ui.finished(),s=read();
  const rows=Object.values(F.FieldCraft.RECIPES).filter(r=>r.id!=='litter'&&!F.FieldCraft.lampLocked(s,r)&&
   (!r.regions||r.regions.some(k=>F.World.areaOpen(s,k)))&&(recipes||choices.has(r.id)));
  const featured=['rock','spring','shelter'];
  const rank=r=>featured.includes(r.id)?featured.indexOf(r.id):featured.length;
  rows.sort((a,b)=>rank(a)-rank(b));
  sheet(recipes?'조합법':'완성품',balance()+'<div class="jr-catalog">'+
   (recipes?'':button('store','‹ 숲 관리','','jr-text'))+
   rows.map(r=>{
    const good=choices.get(r.id),type=r.result.type||r.id;
    const sub=recipes?Object.entries(r.needs).map(([k,n])=>F.FieldCraft.spec(k).name+' '+n).join(' · '):good.reason||'재료 없이 바로 놓기';
    return button(recipes?'recipe':'offer',ui.thumb(type)+'<span><b>'+esc(r.tree?'기본 쉼터 · 성목 활용':r.name)+'</b><small>'+esc(sub)+'</small></span>'+
      (recipes?'':credit(good.price))+' 〉',r.id,'jr-buy');
   }).join('')+(recipes?'':button('objects','길·돌담과 그 밖의 사물 보기 〉','','jr-text jr-shop-link'))+'</div>');
 }
 function detailsFor(id,recipes){
  const r=F.FieldCraft.RECIPES[id],good=ui.finished().get(id),s=read();
  if(!r||F.FieldCraft.lampLocked(s,r)||!recipes&&!good)return catalog(recipes);
  const needs=Object.entries(r.needs),allSold=needs.every(([k])=>F.FieldCraft.sold(s,k));
  const total=allSold?needs.reduce((sum,[k,n])=>sum+F.RockMoss.price(s,k)*n,0):0;
  const hint=r.id==='bamboo-lantern'?'그늘 대숲에서 판돌과 둥근 돌, 잔가지를 모아요. 불이 켜지면 주변 친구들이 따뜻해져요.':
   r.id==='moss'?'이끼 자리는 말라도 쉬는 친구의 몸을 따뜻하게 해요.':r.tree?'다 자란 나무 한 그루가 쉼터로 바뀌어요.':id==='meadow-thatch-shelter'?'마른 억새 잎더미 곁에서 만들어요.':
   id==='stream-crossing'?'시냇물 위에 판돌 다섯 장을 놓아요.':'재료를 가까이 놓고 숲에서 조합해요.';
  sheet(esc(r.name),balance()+button(recipes?'recipes':'finished',recipes?'‹ 조합법':'‹ 완성품','','jr-text')+
   '<div class="jr-result">'+ui.thumb(r.result.type||r.id)+'<b>'+esc(r.name)+'</b></div><h3>재료로 만들기</h3>'+
   '<div class="jr-needs">'+needs.map(([k,n])=>'<div>'+ui.thumb(k)+'<small>'+esc(F.FieldCraft.spec(k).name)+' × '+n+'</small></div>').join('')+'</div>'+
   note(hint)+(allSold?'<div class="jr-row">재료를 전부 살 때'+coins(total)+'</div>':
    note(r.needs['small-moss']?'작은 이끼는 바위에서 옮겨 심어요.':'큰 잎은 낙엽 다섯 장으로 만들어요.'))+
   button('materials','재료 상점으로 가기 〉','','secondary jr-action')+
   (good?'<h3 class="jr-block">완성품 바로 놓기</h3>'+note(good.reason||confirmation)+
    action('instant',credit(good.price)+' 완성품 놓기',id,!!good.reason):''));
 }
 function refreshMarket(){
  const root=document.querySelector('.jr-backdrop');
  if(!root?.querySelector('.jr-wallet'))return;
  root.querySelector('.jr-wallet .jr-coins').outerHTML=coins(F.Sunlight.balance(read()));
  const buy=root.querySelector('[data-j="instant"]');
  if(buy){
   const good=ui.finished().get(buy.dataset.value);
   buy.disabled=!good||!!good.reason;
   buy.previousElementSibling.textContent=good?.reason||confirmation;
  }
 }
 function preview(p){
  const r={spring:'forest',summer:'creek',autumn:'meadow',winter:'lakeshore'}[origin(p).season]||'south';
  return '<span class="jr-preview">'+art(r)+photo(p)+'</span>';
 }
 function spores(){
  const s=read(),spores=s.individuals.filter(p=>p.sporeStored);
  picks=picks.filter(saved);
  spores.sort((p,q)=>((origin(q).at??-1)-(origin(p).at??-1))*(reverse?-1:1));
  const list=spores.filter(p=>filter==='all'||(filter==='star'?origin(p).star:p.generation>=2));
  return '<div class="jr">'+header('포자 '+spores.length+'개',button('compareMode',compare?'비교 취소':'포자 비교','','jr-chip'))+
    toggle('hold','여문 포자 모아 두기',s.settings.holdSpores)+
    '<div class="jr-filters">'+chip('filter','전체 '+spores.length,'all',filter==='all')+chip('filter','♡ 즐겨찾기','star',filter==='star')+
    chip('filter','2세대 이상','young',filter==='young')+button('sort',reverse?'↑ 오래된순':'↓ 최신순','','jr-text')+'</div>'+
    '<div class="jr-grid">'+list.map(p=>{
     const id=p.id,star=origin(p).star,marked=picks.includes(id);
     return '<div class="jr-item'+(compare&&marked?' jr-current':'')+'">'+button('spore',preview(p)+badge(gen(p))+
      '<strong>'+esc(speciesName(p))+'<img src="assets/forest/spore-capsules.webp" class="jr-cap" alt=""></strong>'+
      '<small>'+esc(p.name)+' · '+esc(look(p))+' · '+collected(p)+'</small>',id,'jr-pick')+
      (compare?'<span class="jr-check">'+(marked?'✓':'○')+'</span>':'<button data-j="star" data-value="'+esc(id)+'" class="jr-fav" aria-label="'+esc(p.name)+' 포자 즐겨찾기" aria-pressed="'+!!star+'">'+(star?'♥':'♡')+'</button>')+'</div>';
    }).join('')+'</div>'+
    (!list.length?note(spores.length?'조건에 맞는 포자가 없어요.':'친구가 나무에서 포자를 여물리면 이곳에 모을 수 있어요.'):'')+
    '<p class="sub">'+(s.settings.holdSpores?'친구마다 하나씩 보관해요. 모아 두기를 꺼도 이미 모은 포자는 남아요.':'새로 여문 포자는 자동으로 틔워요. 직접 고르려면 모아 두기를 켜세요.')+'</p>'+
    (compare?'<div class="jr-foot">'+action('compare','선택한 포자 비교하기　'+picks.length+' / 2','',picks.length!==2)+'</div>':'')+'</div>';
 }
 function details(p){
  sheet(speciesName(p)+'의 포자',preview(p)+header(esc(p.name)+'의 포자',badge(gen(p)+' 부모'))+
   '<p>부모의 모색　'+esc(look(p))+'<br>여문 나무　'+esc(treeName(p))+'<br>채집 계절　'+collected(p)+'</p>'+
   button('family','가계도에서 보기',p.id,'secondary jr-action')+
   action('trees',read().individuals.length>=50?'친구 기록이 가득 찼어요':'포자 틔우기',p.id,read().individuals.length>=50));
 }
 function compareSheet(){
  if(picks.length!==2||!picks.every(saved))return ui.refresh();
  sheet('포자 비교','<div class="jr-grid">'+picks.map(id=>{
   const p=saved(id);
   return '<div class="jr-compare">'+preview(p)+'<b>'+esc(speciesName(p))+'</b><small>'+esc(p.name)+' · '+gen(p)+'</small><hr>'+
    '<small>부모의 모색</small>'+esc(look(p))+'<small>여문 나무</small>'+esc(treeName(p))+'<small>채집 계절</small>'+collected(p)+
    button('details','자세히',id,'secondary jr-action')+'</div>';
  }).join('')+'</div>'+note('같은 부모에게서도 다른 빛깔의 친구가 태어날 수 있어요.'));
 }
 function trees(p){
  const choices=F.Trees.active(read()).filter(t=>Life.canSow(t,p));
  const original=origin(p).tree;
  sheet('어디에 틔울까요?',note(esc(p.name)+'의 포자 한 개로 '+((p.generation||1)+1)+'세대 친구를 맞이해요.')+
   choices.map(t=>button('choose',icon('leaf')+esc(F.Trees.name(t.id))+(t.id===original?badge('여문 나무'):''),
    JSON.stringify([p.id,t.id]),'jr-link')).join('')+
   (!choices.length?button('choose','원래 자리에서 틔우기',JSON.stringify([p.id,'']),'secondary jr-action'):''));
 }
 function lineage(all,focus){
  // Each subtree owns a column span. Siblings never overlap even when depths differ.
  const people=all.filter(p=>p.species===focus.species),byId=new Map(people.map(p=>[p.id,{p,children:[]}]));
  const roots=[],order=[],lines=[];
  for(const n of byId.values()){
   const parent=byId.get(n.p.parentId);
   if(parent)parent.children.push(n);else roots.push(n);
  }
  let columns=0,levels=1;
  function layout(n,d){
   n.y=60+128*d;levels=Math.max(levels,d+1);
   if(!n.children.length)n.x=columns++ + .5;
   else{
    for(const c of n.children)layout(c,d+1);
    n.x=(n.children[0].x+n.children[n.children.length-1].x)/2;
    for(const c of n.children)lines.push([n,c]);
   }
   order.push(n);
  }
  for(const r of roots)layout(r,0);
  const width=Math.max(1,columns)*88,h=levels*128;
  return '<div class="jr-branch"><div style="width:max(100%, '+(width+34)+'px);height:'+h+'px">'+
   Array.from({length:levels},(_,d)=>'<small style="top:'+(d*128+36)+'px">'+(d+1)+'세대</small>').join('')+
   '<div class="jr-plot"><svg aria-hidden="true" viewBox="0 0 '+width+' '+h+'" preserveAspectRatio="none">'+
   lines.map(([a,b])=>'<path d="M'+a.x*88+' '+(a.y+46)+' V'+(a.y+68)+' H'+b.x*88+' V'+(b.y-29)+'" class="'+([a.p,b.p].includes(focus)?'jr-lit':'')+'"/>').join('')+'</svg>'+
   order.map(n=>'<button data-j="node" data-value="'+esc(n.p.id)+'" aria-pressed="'+(focus===n.p)+'" style="left:'+n.x*100/columns+'%;top:'+n.y+'px"><span>'+photo(n.p)+'</span><b>'+esc(n.p.name)+'</b></button>').join('')+
   '</div></div></div>';
 }
 function family(legacy){
  const all=editions.all(read()),p=all.find(q=>q.id===selected)||all[0];
  if(!p)return legacy;
  selected=p.id;
  const species=[...new Set(all.map(q=>q.species))];
  const kids=all.filter(q=>q.parentId===p.id),parent=all.find(q=>q.id===p.parentId);
  return '<div class="jr"><div class="jr-family">'+species.map(k=>chip('node','<img src="'+portrait(k)+'" alt="">'+esc(speciesName({species:k})),all.find(q=>q.species===k).id,k===p.species)).join('')+'</div>'+
    lineage(all,p)+'<div class="jr-summary">'+header(esc(p.name)+' '+badge(gen(p)),p.sent?badge('숲으로 떠남'):'<button data-action="detail" data-id="'+esc(p.id)+'" class="jr-text">상세 보기 〉</button>')+
    '<p>'+esc(look(p))+(parent?' · 부모 '+esc(parent.name):' · 첫 세대')+' · 자녀 '+kids.length+'명</p>'+
    (p.sporeStored?action('details',esc(p.name)+'의 포자 보기',p.id):button('spores','포자 보관함 열기','','secondary jr-action'))+'</div>'+
    '<details><summary>세대별 모색과 성격 기록</summary>'+legacy+'</details></div>';
 }
 function focusNode(){
  for(const [sel,target] of [['.jr-branch','[aria-pressed=true]'],['.jr-family','.jr-on']]){
   const box=document.querySelector(sel),node=box?.querySelector(target);
   if(!node)continue;
   const a=box.getBoundingClientRect(),b=node.getBoundingClientRect();
   box.scrollLeft+=b.left-a.left+(b.width-a.width)/2;
   box.scrollTop+=b.top-a.top+(b.height-a.height)/2;
  }
 }
 function handle(b){
  const key=b.dataset.j,id=b.dataset.value||'';
  const p=saved(id);
  if(['details','spore','star','trees'].includes(key)&&!p){ui.close();ui.refresh();notice('포자 기록이 바뀌었어요.');return;}
  switch(key){
   case 'close':return ui.close();
   case 'speed':return speed();
   case 'rate':ui.rate(Number(id));return speed();
   case 'slow':if(ui.commit(s=>{s.settings.slowAtNight=s.settings.slowAtNight===false;}))speed();return;
   case 'slots':return slots();
   case 'new':starter='ridley';return newSlot();
   case 'opening':
    for(const node of document.querySelectorAll('[data-j="opening"]'))node.setAttribute('aria-pressed',String(node===b));
    document.getElementById('jr-guide').hidden=id!=='guide';
    document.getElementById('jr-quick').hidden=id!=='skip';
    return;
   case 'starter':starter=id;for(const node of document.querySelectorAll('[data-j="starter"]'))node.classList.toggle('jr-on',node.dataset.value===id);return;
   case 'create':{
    const tutorial=document.getElementById('jr-quick').hidden;
    return ui.move(Life.directory(read()).slots.length,{tutorial,species:tutorial?'ridley':starter,
     name:document.getElementById('jr-name').value.trim()||'새봄 숲'});
   }
   case 'switch':return ui.move(Number(id));
   case 'charge':return charge();
   case 'pack':return charge(Number(id));
   case 'verifyCharge':return charge(Number(id),true);
   case 'chargeNow':{
    if(!b.isConnected||b.disabled)return;
    b.disabled=true;
    if(ui.commit(s=>Credits.charge(s,Number(id)))){
     store();notice(id+'숲을 테스트 충전했어요.');
    }else b.disabled=false;
    return;
   }
   case 'store':return store();
   case 'quickRate':ui.rate(Number(id));return store();
   case 'recipes':return catalog(true);
   case 'finished':return catalog(false);
   case 'offer':case 'recipe':return detailsFor(id,key==='recipe');
   case 'instant':return ui.placeFinished(id);
   case 'objects':case 'materials':case 'planting':return ui.browse(key);
   case 'family':selected=id;ui.close();return ui.family();
   case 'node':selected=id;break;
   case 'spores':filter='all';compare=false;picks=[];ui.close();return ui.spores();
   case 'filter':filter=id;break;
   case 'sort':reverse=!reverse;break;
   case 'hold':ui.commit(s=>{s.settings.holdSpores=!s.settings.holdSpores;});break;
   case 'star':ui.commit(s=>{const x=s.individuals.find(q=>q.id===id);x.sporeOrigin={...origin(x),star:!origin(x).star};});break;
   case 'compareMode':compare=!compare;picks=[];break;
   case 'spore':
    if(!compare)return details(p);
    if(picks.includes(id))picks=picks.filter(x=>x!==id);
    else if(picks.length<2)picks.push(id);
    else notice('선택한 포자를 하나 해제해 주세요.');
    break;
   case 'details':return details(p);
   case 'compare':return compareSheet();
   case 'trees':return trees(p);
   case 'choose':{
    const [who,tree]=JSON.parse(id);
    if(!saved(who)){ui.close();ui.refresh();return;}
    ui.confirm(tree?F.Trees.name(tree):'원래 자리',()=>{
     let childId;
     if(ui.commit(s=>{childId=Life.sprout(s,who,tree).id;})){
      compare=false;picks=[];selected=childId;ui.close();ui.family();notice('가계도에 새 친구가 이어졌어요.');
     }
    },()=>saved(who)?trees(saved(who)):ui.close());
    return;
   }
  }
  ui.refresh();
 }
 return {sheet,catalog,store,spores,family,handle,reset,focusNode,refreshMarket};
};
