'use strict';
(()=>{
const F=Forest,$=id=>document.getElementById(id),escape=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icons={world:'<path d="M4 15c0-6 4-9 8-9s8 3 8 9v4H4z"/><path d="M8 19v-5a4 4 0 0 1 8 0v5M12 6V3m0 2 4-2"/>',friends:'<circle cx="9" cy="8" r="3"/><path d="M3 20v-3a6 6 0 0 1 12 0v3M16 5a3 3 0 0 1 0 6m2 3a5 5 0 0 1 3 5"/>',book:'<path d="M12 6C8 3 5 4 2 5v15c4-2 7-1 10 0 3-1 6-2 10 0V5c-3-1-6-2-10 1Zm0 0v14"/>',leaf:'<path d="M12 21V10C8 4 3 4 2 4c0 8 5 11 10 8M12 15c1-8 7-10 10-10 0 7-5 11-10 10"/>',gear:'<path d="M19.391 8.939 L19.846 10.439 L21.808 10.049 L21.808 13.951 L19.846 13.561 L19.391 15.061 L19.391 15.061 L18.652 16.445 L20.315 17.556 L17.556 20.315 L16.445 18.652 L15.061 19.391 L15.061 19.391 L13.561 19.846 L13.951 21.808 L10.049 21.808 L10.439 19.846 L8.939 19.391 L8.939 19.391 L7.555 18.652 L6.444 20.315 L3.685 17.556 L5.348 16.445 L4.609 15.061 L4.609 15.061 L4.154 13.561 L2.192 13.951 L2.192 10.049 L4.154 10.439 L4.609 8.939 L4.609 8.939 L5.348 7.555 L3.685 6.444 L6.444 3.685 L7.555 5.348 L8.939 4.609 L8.939 4.609 L10.439 4.154 L10.049 2.192 L13.951 2.192 L13.561 4.154 L15.061 4.609 L15.061 4.609 L16.445 5.348 L17.556 3.685 L20.315 6.444 L18.652 7.555 L19.391 8.939 Z"/><circle cx="12" cy="12" r="3.2"/>',close:'<path d="m6 6 12 12M6 18 18 6"/>',tool:'<path d="M14.5 5.5a4 4 0 0 0-5 5L4 16l4 4 5.5-5.5a4 4 0 0 0 5-5l-2.5 2.5-3-.5-.5-3z"/>',arrow:'<path d="m9 5 7 7-7 7"/>',back:'<path d="m15 5-7 7 7 7"/>',expand:'<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',home:'<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3"/>',video:'<path d="M3 8h12v11H3z"/><circle cx="9" cy="13.5" r="3"/><path d="m15 12 6-3.2v9.4L15 15"/><path d="M5.5 8 6.6 5.8h3.8L11.5 8"/>',camera:'<path d="M4 8h3.2l1.8-2.2h6l1.8 2.2H20v11H4z"/><circle cx="12" cy="13.2" r="3.4"/>'};
Object.assign(icons,{sun:'<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4"/>',moon:'<path d="M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5z"/>',horizon:'<path d="M3 18h18m-14 0v-3a5 5 0 0 1 10 0v3m-5-11V5M5 10 3.6 8.6M19 10l1.4-1.4"/>'});
icons.catalogSearch='<circle cx="10" cy="10" r="6.8"/><path d="m15 15 6 6"/>';

icons.catalogDown='<path d="m5 9 7 7 7-7"/>';
icons.journal='<path d="M12 11Q8 8 2 9v11q5-1 10 1 5-2 10-1V9q-6-1-10 2v10M12 11V8M12 8Q7 8 6 4q5 0 6 4Zm0 0q1-5 7-6-1 5-7 6Z"/>';
icons.widen='<path d="M9 3H5.5A2.5 2.5 0 0 0 3 5.5V9m12-6h3.5A2.5 2.5 0 0 1 21 5.5V9M3 15v3.5A2.5 2.5 0 0 0 5.5 21H9m6 0h3.5a2.5 2.5 0 0 0 2.5-2.5V15"/>';
icons.narrow='<path d="M3 9h4a2 2 0 0 0 2-2V3m6 0v4a2 2 0 0 0 2 2h4M3 15h4a2 2 0 0 1 2 2v4m6 0v-4a2 2 0 0 1 2-2h4"/>';
icons.movie='<rect x="2" y="6" width="13" height="12" rx="2.5"/><path d="m15 10 6-3v10l-6-3"/>';
const icon=k=>'<svg viewBox="0 0 24 24" aria-hidden="true">'+icons[k]+'</svg>';
const native=window.RidleyNative,KEY=F.World.STREAM_PREVIEW?'forest-of-space-stream-preview-v5':'forest-of-space-v1';let inspector=null,inspectionCamera=null,storySession=null,storySpecies='bonbon',visitReaction=null,visitTimer;let hintKey='',hintUntil=0,hintAction=null,state,tab='world',selected=null,patchSelected=null,dex='species',dexRegion=null,kin='friends',editor=false,ready=false,storageFailed=false,foreground=!document.hidden,last=performance.now(),acc=0,lastSave=0,toastTimer,returnPage='world',pendingImport=null,facilityDraft=null;
function notice(t){
 if(scene?.forestView)return;
 const toast=$('toast');
 if(toast.classList.contains('show')&&toast.textContent===t)return;
 toast.textContent=t;toast.classList.add('show');clearTimeout(toastTimer);
 const duration=String(t).length>26||/못했|실패|확인해|다시 시도/.test(t)?5500:3000;
 toastTimer=setTimeout(()=>toast.classList.remove('show'),duration);
}
function rawRead(){return native?native.read():localStorage.getItem(KEY)||'';}
function copyForTick(s){return F.Space.copyForTick(s,F.copyForTick(s));}
let checkpointId=0,pendingCheckpoint=null;
let atMeadowTrail=false;
function write(s){
 if(handedOff)return false;
 if(storySession)return true;
 try{
  const savedAt=Math.max(s.savedAt,Date.now());
  const text=JSON.stringify({...s,savedAt});
  if(native){if(!native.save(text))return false;}else localStorage.setItem(KEY,text);
  s.savedAt=savedAt;
  pendingCheckpoint=null;
  lastSave=0;
  return true;
 }catch{return false;}
}
function checkpoint(s){
 if(!native?.saveInBackground||storySession){lastSave=0;return write(s);}
 if(pendingCheckpoint){lastSave=Math.max(5,lastSave);return true;}
 try{
  const savedAt=Math.max(s.savedAt,Date.now()),id=++checkpointId;
  if(!native.saveInBackground(JSON.stringify({...s,savedAt}),id))return false;
  pendingCheckpoint={id,savedAt};
  lastSave=0;
  return true;
 }catch{return false;}
}
function checkpointFinished(id,saved){
 if(pendingCheckpoint?.id!==id)return;
 const {savedAt}=pendingCheckpoint;
 pendingCheckpoint=null;
 if(!saved){
  if(!storySession)saveFailure();
  return;
 }
 if(!storySession){
  state.savedAt=Math.max(state.savedAt,savedAt);
  if(lastSave>=5&&foreground&&ready&&!storageFailed&&!checkpoint(state))saveFailure();
 }
}
function historyKey(){
 const index=state?ForestLife.index(state):0;
 return KEY+'-history'+(index?'-'+index:'');
}
function archive(s){const text=typeof s==='string'?s:JSON.stringify(s);try{if(native)return native.archive(text);const previous=JSON.parse(localStorage.getItem(historyKey())||'[]');previous.unshift({at:Date.now(),text});localStorage.setItem(historyKey(),JSON.stringify(previous.slice(0,10)));return true;}catch{return false;}}
function archiveRead(){return native?native.readArchive():(JSON.parse(localStorage.getItem(historyKey())||'[]')[0]?.text||'');}
function commit(fn,after){if(inspector){notice('검수 화면에서는 실제 기록을 바꾸지 않아요.');return false;}try{
 const revision=state.layoutRevision,known=state.world.bambooDecor?.unlocked;
 state=F.transaction(state,fn,write);
 if(state.layoutRevision!==revision)audio.cancelShots(F.BambooGrove.EAVES);
 storageFailed=false;after?.();
 if(Object.keys(state.world.bambooDecor?.unlocked??{}).some(type=>!known?.[type])){
  const reward=state.events.find(e=>['bamboo-decor-reward','meadow-decor-reward'].includes(e.type)&&e.tick===state.worldTick);
  if(reward)notice(reward.text);
 }
 update();return true;
}catch(e){notice(e.message);return false;}}
const portrait=id=>id==='madi'?'assets/forest/species/madi/portrait.png':id==='dico'?'assets/forest/species/dico.webp':id==='maria'?'assets/forest/species/maria.webp':id==='bonbon'?'assets/forest/species/ellisii-portrait.png':id==='superbum'?'assets/forest/species/superbum-portrait.png':id==='neolbi'?'assets/forest/neolbi/portrait.png':['bonbon','bosong','jureong','duri'].includes(id)?'assets/forest/species/'+id+'-portrait.png':'assets/forest/ridley.png';
// 모색을 입은 친구는 카드 초상도 그 빛깔로 그린다. 전에는 늘 종 기본 초상이라 잎색을 바꾼 친구도 기본 그림으로 보였다.
// 월드와 같은 조각(ForestRig·ForestCoatArt)으로 한 번 그려 두고, 기본 빛깔이면 종 초상을 그대로 쓴다.
const coatPortraits=new Map(),portraitQueue=[];
let portraitTimer=0;
const PORTRAIT_RIG={neolbi:.165,superbum:.185,maria:.193,dico:.195,duri:.19,madi:.205,bonbon:.25};
function portraitKey(p){const c=p.coat;return [p.species,p.birthEdition||'',c.body,c.leaf[0],c.tip||'',c.vari||'',Math.min(2,p.visualStage??2),(p.blades||[]).join('.'),p.patternSeed??''].join('|');}
// 종 초상마다 그림이 차지하는 자리가 다르다(솜털이는 가운데 작게, 니들은 가득). 모색 초상도 그 자리에 맞춰 넣는다.
const portraitFrames=new Map();
function portraitFrame(species){
 if(!portraitFrames.has(species))portraitFrames.set(species,new Promise(done=>{
  const im=new Image();
  im.onerror=()=>done(null);
  im.onload=()=>{
   try{
    const w=160,h=Math.max(1,Math.round(w*im.naturalHeight/im.naturalWidth)),c=document.createElement('canvas');c.width=w;c.height=h;
    const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(im,0,0,w,h);
    const d=g.getImageData(0,0,w,h).data;let x0=w,y0=h,x1=-1,y1=-1;
    for(let y=0,i=3;y<h;y++)for(let x=0;x<w;x++,i+=4)if(d[i]>12){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;}
    done(x1<0?null:{ratio:h/w,x0:x0/w,x1:(x1+1)/w,y0:y0/h,y1:(y1+1)/h});
   }catch{done(null);}
  };
  im.src=portrait(species);
 }));
 return portraitFrames.get(species);
}
function drawPortrait(p,frame){
 const view=window.ForestCoatArt.forPet(scene.assets,p,true);
 if(view===scene.assets&&!(p.visualStage<2))return null;
 const young=p.visualStage<2,S=480,work=document.createElement('canvas');work.width=work.height=S;
 const c=work.getContext('2d',{willReadFrequently:true}),k=(young ? .75 : 1)*(PORTRAIT_RIG[p.species]||.212)*1.25;
 c.translate(S/2,S*.88);c.scale(k,k);c.translate(-627,-1065.9);
 window.ForestRig.draw(c,view,{species:p.species,young,stage:p.visualStage,kind:'idle',phase:0,reduced:true,expression:'neutral',leafState:0,seed:0});
 // 그려진 부분만 잘라 발을 아래에 맞춘다. 같은 그림이면 다시 바꾸지 않게 합도 센다.
 const d=c.getImageData(0,0,S,S).data;let x0=S,y0=S,x1=-1,y1=-1,sum=0;
 for(let y=0,i=3;y<S;y++)for(let x=0;x<S;x++,i+=4)if(d[i]>12){
  if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;
  sum=(sum*31+d[i-3]+d[i-2]*3+d[i-1]*7+d[i])|0;
 }
 if(x1<0)return null;
 const w=x1-x0+1,h=y1-y0+1,out=document.createElement('canvas'),box=frame||{ratio:1,x0:.1,x1:.9,y0:.08,y1:.94};
 out.width=240;out.height=Math.round(240*box.ratio);
 const bw=(box.x1-box.x0)*out.width,bh=(box.y1-box.y0)*out.height,f=Math.min(bw/w,bh/h);
 out.getContext('2d').drawImage(work,x0,y0,w,h,box.x0*out.width+(bw-w*f)/2,box.y1*out.height-h*f,w*f,h*f);
 // 목록은 종 초상의 여백 대신 방금 그린 개체의 실제 영역을 쓴다.
 const cx=(box.x0+box.x1)/2,fw=w*f/out.width,fh=h*f/out.height;
 return {canvas:out,sum,frame:{ratio:out.height/out.width,x0:cx-fw/2,x1:cx+fw/2,y0:box.y1-fh,y1:box.y1}};
}
function fitFriendPortrait(img){
 const hit=coatPortraits.get(img.dataset.portraitId),src=img.getAttribute('src');
 const fit=box=>{
  if(!box||!img.isConnected||img.getAttribute('src')!==src)return;
  // 종 기본 초상에서 개체 그림으로 교체될 때도 성장 단계별 표시 크기는 유지한다.
  const {x0,x1,y0,y1,ratio}=box;
  const size=img.hasAttribute('data-young')?46:70;
  img.style.width=size/Math.max(x1-x0,(y1-y0)*ratio)+'px';
  img.style.height='auto';
  img.style.transform='translate('+(-50*(x0+x1))+'%,'+(-50*(y0+y1))+'%)';
 };
 if(hit?.url===src)fit(hit.frame);
 else portraitFrame(img.dataset.friendSpecies).then(fit);
}
function queuePortrait(id){
 if(!portraitQueue.includes(id))portraitQueue.push(id);
 if(!portraitTimer)portraitTimer=setTimeout(runPortraits,30);
}
function runPortraits(){
 portraitTimer=0;
 const id=portraitQueue.shift(),hit=coatPortraits.get(id);
 if(portraitQueue.length)portraitTimer=setTimeout(runPortraits,60);   // 한 번에 하나씩만 그린다
 if(!hit)return;
 // 색은 먼저 대강 칠해지고 조금 뒤에 다 칠한 그림으로 바뀐다(coat-art의 작업자). 몇 번 더 그려 그 그림을 받는다.
 const again=()=>{if(++hit.pass<4)setTimeout(()=>{if(coatPortraits.get(id)===hit)queuePortrait(id);},900*hit.pass);};
 portraitFrame(hit.pet.species).then(frame=>{
  let made=null;
  try{made=drawPortrait(hit.pet,frame);}catch{}
  if(!made||made.sum===hit.sum||coatPortraits.get(id)!==hit){again();return;}
  made.canvas.toBlob(blob=>{
   if(!blob||coatPortraits.get(id)!==hit){again();return;}
   const old=hit.url;hit.url=URL.createObjectURL(blob);hit.sum=made.sum;hit.frame=made.frame;
   for(const img of document.querySelectorAll('img[data-portrait-id]'))if(img.dataset.portraitId===id){img.removeAttribute('data-fit');img.src=hit.url;if(img.dataset.friendSpecies)fitFriendPortrait(img);}
   if(old)setTimeout(()=>URL.revokeObjectURL(old),2000);
   again();
  },'image/png');
 });
}
function petPortrait(p){
 const base=portrait(p.species),H=window.ForestHeredity;
 if(!p.coat||!H?.valid(p.coat)||H.plain(p)&&!(p.visualStage<2)||!window.ForestCoatArt||!window.ForestRig||!scene?.ready)return base;
 const key=portraitKey(p);let hit=coatPortraits.get(p.id);
 if(hit?.key!==key){
  if(hit?.url){const old=hit.url;setTimeout(()=>URL.revokeObjectURL(old),5000);}
  if(coatPortraits.size>120)for(const [id,row] of coatPortraits)if(!state.individuals.some(q=>q.id===id)){if(row.url)URL.revokeObjectURL(row.url);coatPortraits.delete(id);}
  hit={key,url:null,sum:null,pass:0,pet:p};coatPortraits.set(p.id,hit);queuePortrait(p.id);
 }else hit.pet=p;
 return hit.url||base;
}
// 1.3.231 (사용자: "색을 가진 케릭터를 눌렀을 때 … 기본 케릭터 이미지로 떳다가 해당케릭터로 변하는 잡버그"): 모색 초상을 카드가
// 처음 열릴 때에야 그리기 시작해서, 그동안 종 기본 초상이 먼저 보였다. 함께 사는 친구의 초상은 숲이 열린 뒤 한가할 때
// 하나씩 미리 그려 둔다(1.5초에 한 친구. 이미 그린 친구는 열쇠만 견주고 지나간다).
const portraitWarm=new Map();
setInterval(()=>{
 try{
  if(document.hidden||!scene?.ready||!state?.started||portraitQueue.length)return;
  // 기본 빛깔 친구는 종 초상을 그대로 써서 기록이 남지 않는다. 본 친구는 따로 적어 두어 같은 친구에서 멈추지 않게 한다.
  const p=state.individuals.find(q=>q.active&&!q.sprout&&q.coat&&portraitWarm.get(q.id)!==portraitKey(q));
  if(p){portraitWarm.set(p.id,portraitKey(p));petPortrait(p);}
 }catch{}
},1500);
const petPortraitAttrs=p=>'src="'+petPortrait(p)+'" data-portrait-id="'+escape(p.id)+'"';
function friendPortraitHtml(p){
 return '<span class="friend-portrait"><img data-friend-species="'+escape(p.species)+'" '+petPortraitAttrs(p)+(p.visualStage<2?' data-young':'')+' alt=""></span>';
}
const speciesName=p=>F.SPECIES.find(x=>x[0]===p.species)?.[1]||'친구';
// small neighbours on this friend's leaves (SRS ECO-09: say what they do and why, no raw density)
function leafNote(p){const on=F.Creatures?.onLeaf?.(state,p.id);if(!on)return '';const roots=F.Creatures.rootsNear?.(state,p);const m=on.mite,k=on.keeper;
 if(on.mealy){if(on.lady)return on.lady.stage==='larva'?' · 점박이 유충이 솜깍지를 먹는 중':' · 점박이가 솜깍지 알주머니를 살피는 중';if(on.ant)return ' · 짐꾼개미가 솜깍지의 감로 곁에 머물러요';return on.mealy.density>=30?' · 잎 사이 솜깍지가 늘어 영양이 덜 가요. 잎을 정돈하거나 쉼터에서 쉬면 줄어요':' · 잎 사이에 솜깍지가 붙어 있어요';}
 if(on.lady)return ' · 점박이가 남은 솜깍지를 살피는 중';
 if(!m&&!k&&roots)return (()=>{const S=F.Creatures.inSoil(state,roots.z.id),who=[S.soilmite&&'흙지기',S.rove&&'쏙쏙이'].filter(Boolean).join('·');return who?' · '+who+'가 젖은 낙엽 속 뿌리날파리 유충을 줄이는 중':' · 젖은 낙엽 곁이라 뿌리날파리 유충이 뿌리를 귀찮게 해요';})();
 if(k&&m)return ' · 잎지기가 잎응애를 찾아 먹는 중';if(k)return ' · 잎지기가 남은 잎응애를 살피는 중';if(!m)return '';const l=F.Creatures.leaf(state,p);return m.density>=30?' · 잎응애가 늘어 잎이 지쳐요. 그늘·물가에서 쉬면 줄어요':l.H>55||l.wet||l.inside?' · 잎이 촉촉해져 잎응애가 줄고 있어요':' · 마른 잎에 잎응애가 머물러요';}
// SRS v2.28 species traits: strong and weak points from the motif fern (detail page and the guide)
// SRS v2.36 고유 스킬 칸 (친구 자세히 보기 · 도감)
function skillProgress(p){
 const K=window.ForestSkills;
 if(p.species==='bonbon')return K.misters(state).includes(p)?'촉촉한 잎 곁 효과가 켜져 있어요':'발동 조건을 기다리고 있어요';
 return '오늘 '+K.today(state,p)+'번 사용했어요';
}
function skillHtml(p){
 const K=window.ForestSkills,i=K?.INFO[p.species];
 if(!i)return '';
 const v=K.levelLines(p),last=p.skillDay?.last;
 return '<div class="panel traits" data-skill-detail><h3>고유 스킬 · '+escape(i.name)+'</h3><p class="sub">'+escape(i.line)+'</p>'
  +'<p class="sub">Lv'+v.level+' · '+escape(v.now)+'</p>'
  +(v.next?'<p class="sub">다음 Lv'+v.next.level+' · '+escape(v.next.line)+'</p>':'')
  +'<p class="sub" data-skill-progress>'+escape(skillProgress(p))+'</p>'
  +'<p class="sub" data-skill-latest'+(last?'':' hidden')+'>'+(last?'최근 · '+escape(last):'')+'</p></div>';
}
function walkHabitHtml(p){
 const T=globalThis.ForestTraits;
 const habit={sit:'잠깐 풀 향을 맡고 이내 앉아 쉬어요.',sniff:'고개를 숙여 한참 풀 향을 맡아요.',look:'앉기 전에 이쪽저쪽 오래 둘러봐요.'};
 const recent=T.walkSummary(p,state.individuals);
 return '<div class="panel traits"><h3>산책 습관</h3><p>'+habit[T.walkStyle(p)]+'</p>'+
  '<p class="sub" data-walk-summary'+(recent?'':' hidden')+'>'+escape(recent)+'</p></div>';
}
function traitHtml(id,pet){const T=globalThis.ForestTraits,t=T?.text(id);if(!t||!t.good.length)return '';const li=a=>a.map(x=>'<li>'+escape(x)+'</li>').join('');/* 1.3.141: the species traits are shared by every friend of that kind; the personality line below is this one friend's. */const mine=pet&&T?.personaText?'<p class="sub persona">'+escape(T.personaText(pet))+'</p>':'';return '<div class="panel traits"><h3>타고난 특성</h3><div class="trait-cols"><div><small>강한 점</small><ul>'+li(t.good)+'</ul></div><div><small>약한 점</small><ul>'+li(t.bad)+'</ul></div></div>'+mine+'</div>';}
function actionReason(p){const bundle=F.Bundle?.status?.(state,p);if(bundle)return bundle;const swim=F.Swim.reason(state,p);if(swim)return swim;const boat=F.Boat.reason(state,p);if(boat)return boat;const canopy=F.Social.canopyReason(state,p);if(canopy)return canopy;if(!p.active)return p.sprout?sproutLine(p):'정원 밖에서 쉬고 있어요';if(p.motion?.tick===state.worldTick&&p.motion.creekTogether)return '친구와 단골 물가에서 나란히 쉬고 있어요';if(p.motion?.creekLog)return '이끼 통나무 곁에서 기운을 채우고 있어요';if(p.motion?.creekWatch)return '여울 바위 곁에서 친구와 가재를 보고 있어요';if(p.motion?.firstLife){const moment=F.FirstLife.info(state,p);if(moment)return moment.label;}if(p.motion?.hangout){const label=F.Hangouts.info(state,p)?.label;if(label)return label;}if(p.mounted||(p.shelter?.phase&&p.shelter.phase!=='outside')||p.action==='rest'&&p.target==='shelter'&&!p.protectedBy)return F.Shelter.label(state,p);{const k=window.ForestSkills?.status(state,p);if(k&&(p.skill||p.skillHold||p.guideTo||!F.Objects.reason(state,p)))return k;}if(p.species==='superbum'&&p.restSelf&&p.motion?.kind==='rest')return '둥지잎을 접고 제자리에서 쉬어요';{const splash=globalThis.ForestAfterRain.outing(state);if(splash?.pet===p)return splash.started===null?'비가 갠 뒤 웅덩이로 걸어가고 있어요':!splash.passing&&splash.replyAt!==null&&splash.companion?'친구와 함께 물장구를 치고 있어요':'비가 갠 뒤 웅덩이에서 물장구를 치고 있어요';if(!splash?.passing&&splash?.companion===p){if(splash.replyMoving)return '물장구 소리를 듣고 웅덩이로 다가가요';if(splash.replyAt===state.worldTick)return '친구의 물장구를 따라 해요';}}if(p.motion?.sunlight)return p.motion.kind==='moss'?'이끼 자리에서 쉬며 햇볕을 모아요':'햇볕을 쬐고 있어요';if(F.Objects.reason(state,p))return F.Objects.reason(state,p);if(p.protectedBy)return '엘레판의 잎 아래서 비와 바람을 피하고 있어요';if(p.wetRecovery)return '뿌리가 오래 젖어 마른 자리로 가요';if(p.leafRecovery||p.damage>=10)return '잎이 지쳐 안전한 곳에서 쉬어요';if(p.motion?.kind==='umbrella')return '큰 잎으로 친구의 빗방울을 덜어줘요';if(p.species==='bonbon'&&F.Social.ellisiiHabitat(state,p))return '잎틈에서 작은 이웃이 쉬기 좋은 자리를 살펴요';if(p.motion?.kind==='share')return '모아 둔 물을 친구에게 나눠요';if(p.species==='superbum'&&p.harvestTick>0)return '둥지잎에 빗물을 모으고 있어요';if(p.motion?.kind==='receive')return '친구가 건넨 물을 마셔요';if(p.motion?.kind==='shade')return '큰 잎으로 그늘을 만들어요';if(p.mounted)return '목부작 자리에서 쉬고 있어요';if(p.action==='drink')return p.motion?.water>0?'물가에서 천천히 물을 마시고 있어요':'목이 말라 샘터로 가고 있어요';if(p.motion?.kind==='run')return '바람을 피해 쉼터로 달려가요';if(p.action==='rest')return p.protectedBy?'잎 그늘 아래서 쉬고 있어요':F.Shelter.label(state,p);if(p.action==='groom')return '자기 잎을 살며시 정돈하고 있어요';return '정원의 작은 변화를 살피고 있어요';}
/* SRS v2.40 HD-04: 새싹은 대기 목록이 아니라 나무 밑동에서 자란다. 문구는 사용자 검수 전 초안이다. */
/* 새싹이 걸어 나온 순간 이름을 묻는다. 건너뛰면 종 이름 그대로다. 다른 일을 하던 중이면 월드로 돌아올 때까지 기다린다. */
const sproutNames=[];
function offerSproutName(){
 if(!sproutNames.length||tab!=='world'||editor||inspector||adminOpen||storySession||carry.session||!$('welcome').hidden||$('dialog-root').children.length)return;
 const id=sproutNames.shift(),p=state.individuals.find(x=>x.id===id);
 if(!p||!p.active||p.customName)return;
 notice(p.name+' · 새싹에서 걸어 나왔어요.');
 dialog('새 식구가 걸어 나왔어요','이름을 지어 줄까요? 그대로 두면 '+speciesName(p)+'라고 불러요.',[{label:'그대로 둘게요',fn:closeDialog},{label:'이름 저장',fn:()=>{
  const name=$('dialog-input').value.trim();
  if(!name){notice('이름을 한 글자 이상 적어 주세요.');return;}
  commit(s=>{const pet=s.individuals.find(x=>x.id===id);pet.name=name;pet.customName=true;},()=>{closeDialog();targets();});}}],p.name);
}
function sproutLine(p){
 const kind=p.sprout?.tree&&F.Trees.kind(p.sprout.tree),left=Math.ceil(F.Recruitment.sproutLeft(state,p)/1200);
 return (kind?F.Trees.TYPES[kind].name+' 밑동에서 ':'')+'새싹으로 자라고 있어요'+(left>0?' · '+left+'일쯤 뒤 걸어 나와요':' · 곧 걸어 나와요');
}
function leafCondition(p){return 100-clampPct(p.damage||0);}
function leafConditionLabel(p){return Math.floor(leafCondition(p)*10)/10+' / 100';}
function leafDamageStat(p){
 const torn=Boolean(F.Leaf.flags(p)&F.Leaf.TORN);
 return '<div class="stat"><span>잎 상태</span><progress max="100" value="'+leafCondition(p)+'" aria-label="잎 상태'+(torn?' · 찢어짐':'')+'" aria-valuetext="'+leafConditionLabel(p)+'"></progress><b>'+leafConditionLabel(p)+'</b></div>';
}
function rangeStat(label,value,band,status,readout,style){
 const position=clampPct(value);
 return '<div class="stat two '+style+'"><span>'+label+'</span><div class="track" role="meter" aria-label="'+label+'" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+position+'" aria-valuetext="'+readout+'"><i class="fit" style="left:'+band.lo+'%;width:'+(band.hi-band.lo)+'%"></i><i class="mark" style="left:'+position+'%"></i></div><b>'+status+'</b></div>';
}
function stats(p){
 const V=window.ForestVitals,{band:waterBand,nutritionBand,water}=V.targets(p),energy=V.shown(p);
 const needsWater=p.active&&!p.mounted&&(p.B<water.start||p.objectNeeds?.water&&p.B<water.end);
 const care=(label,value,band,low,high,replenish=false)=>{
  const zone=V.zone(value,band),soon=zone==='ok'&&replenish;
  const name=zone==='ok'?(soon?'보충':'적정'):value<band.lo?low:high;
  const rounded=Math.round(value);
  // Keep one decimal on the original side of the threshold if rounding changes the condition.
  const shown=V.zone(rounded,band)===zone?rounded:(rounded<value?Math.ceil(value*10):Math.floor(value*10))/10;
  const readout=shown+' · '+name;
  return rangeStat(label,value,band,readout,soon?shown+' · 적정 범위, 수분을 보충할 때':readout,zone);
 };
 const temp=V.temperature(state,p);
 const tempReadout=(Math.round(temp.value*10)/10)+' · '+temp.label;
 const temperature=p.active?rangeStat('체감온도',temp.value,V.tempBand(p),tempReadout,tempReadout,'temperature'):
  '<div class="stat two temperature"><span>체감온도</span><div class="track" aria-hidden="true"></div><b>—</b></div>';
 const vigor='<div class="stat"><span>기운</span><progress max="100" value="'+p.energy+'" aria-label="기운"></progress><b>'+energy.now+' / '+energy.max+'</b></div>';
 const {halted,cause}=V.photoStatus(p,waterBand);
 const debuff=p.active&&cause?'<div class="condition-effect">'+cause+' · '+(halted?'광합성 정지':'성장·햇볕 적립 중지')+'</div>':'';
 return '<div class="stats">'+vigor+care('수분',p.B,waterBand,'마름','과습',needsWater)+
  leafDamageStat(p)+care('영양',p.nutrition,nutritionBand,'결핍','과잉')+growthStat(p)+temperature+debuff+'</div>';
}
function refreshStats(container,p){
 const current=container.querySelector('.stats');
 if(!current)return;
 const html=stats(p);
 if(current.outerHTML!==html)current.outerHTML=html;
}
// 1.2.3 (user: "성장 경험도 바 형태로 … 기운 오른쪽 영양 아래 … 성장으로 표시하고 … 총량분에 몇 채워졌다"): progress through the current level
function growthStat(p){const L=F.level(p),lo=F.LEVELS[L-1],hi=F.LEVELS[L],top=hi==null,got=top?1:Math.floor(p.xp)-lo,need=top?1:hi-lo;return '<div class="stat grow"><span>성장</span><progress max="'+need+'" value="'+got+'" aria-label="성장 '+(top?'최대':got+' / '+need)+'"></progress><b>'+(top?'최대':got+' / '+need)+'</b></div>';}
function clampPct(v){return Math.max(0,Math.min(100,v));}
// 육각형 종족값 (SRS v2.34 ST34-04): six stats 1..5 drawn as a small hexagon
function hexHtml(p){const T=window.ForestTraits,h=T.hex(p.species,T.level(p.xp)),K=T.KEYS,c=60,r=44,pt=(i,v)=>{const a=-Math.PI/2+i*Math.PI/3;return [(c+Math.cos(a)*r*v/5).toFixed(1),(c+Math.sin(a)*r*v/5).toFixed(1)];};
 const ring=v=>K.map((k,i)=>pt(i,v).join(',')).join(' '),shape=K.map((k,i)=>pt(i,h[k]).join(',')).join(' ');
 const labels=K.map((k,i)=>{const [x,y]=pt(i,6.3);return '<text x="'+x+'" y="'+y+'" text-anchor="middle" dominant-baseline="middle">'+T.NAMES[k]+' '+h[k]+'</text>';}).join('');
 return '<div class="panel hexstats"><h3>종족값</h3><svg viewBox="-14 -6 148 132" role="img" aria-label="종족값 '+K.map(k=>T.NAMES[k]+' '+h[k]).join(', ')+'"><polygon points="'+ring(5)+'" class="r5"/><polygon points="'+ring(3)+'" class="r3"/><polygon points="'+shape+'" class="me"/>'+labels+'</svg><p class="sub">합계 '+K.reduce((n,k)=>n+h[k],0)+' · 레벨 3·6·9에 가장 낮은 칸이 1씩 올라요.</p></div>';}
const scene=new ForestScene($('garden'),()=>inspector?.state||state),audio=new ForestAudio.Player(()=>scene.camera);
{
 scene.streamPreview=new ForestStreamPreview(scene,{
  checkPath:layout=>F.previewWaterway(state,layout),
  openPresets:showWaterwayPresets,
  savePath:layout=>commit(next=>F.setWaterway(next,layout),()=>notice('물길을 저장했어요. 키트 1개를 사용했어요.')),
  savePlacement:(point,target)=>{
   const crossing=target.kind==='crossing'&&F.firstBridgeDue(state);
   return commit(next=>target.recipe?F.buyFinished(next,target.recipe,point,target.id):target.kind==='silvergrass'?F.placeSilvergrass(next,point,target.id):
   target.kind==='meadow-puddle'?F.moveMeadowPuddle(next,point,target.id):
   target.kind==='meadow-ruin'?F.moveMeadowRuin(next,point):target.kind==='fortress-ruin'?F.moveFortressRuin(next,point,target.id):target.kind==='crossing'
   ?F.placeStreamCrossing(next,point,target.id):F.moveCreekProp(next,point,target.id),
   ()=>{
    if(crossing){
     scene.streamPreview.cancel(false);
     revealMeadow(point);
    }else notice(target.purchase||target.stored||!target.id?F.Recruitment.josa(target.name,'을','를')+' 놓았어요.':target.name+' 배치를 저장했어요.');
   });
  },
  storePlacement:target=>commit(next=>target.kind==='meadow-ruin'?F.storeMeadowRuin(next):target.kind==='fortress-ruin'?F.storeFortressRuin(next,target.id):target.kind==='crossing'
   ?F.storeStreamCrossing(next,target.id):F.storeCreekProp(next,target.id),
   ()=>notice(F.Recruitment.josa(target.name,'을','를')+' 보관했어요.')),
  checkPlacement:(point,target)=>{
   if(target.recipe&&F.Credits.status(state,target.price))throw Error(F.Credits.status(state,target.price));
   if(target.kind==='silvergrass'){
    const cost=target.purchase?F.Sunlight.status(state,F.Sunlight.prices.silvergrass):'';
    if(cost)throw Error(cost);
    return F.previewSilvergrass(state,point,target.id);
   }
   if(target.kind==='meadow-puddle')return F.previewMeadowPuddle(state,point,target.id);
   if(target.kind==='meadow-ruin')return F.previewMeadowRuin(state,point);
   if(target.kind==='fortress-ruin')return F.previewFortressRuin(state,point,target.id);
   if(target.kind!=='crossing')return F.previewCreekProp(state,point,target.id).pose;
   const cost=!target.id&&!target.recipe&&F.Sunlight.status(state,F.Sunlight.prices['stream-crossing']);
   if(cost)throw Error(cost);
   const draft=F.previewStreamCrossing(state,point,target.id);
   const id=target.id||F.World.nextStreamCrossing(state);
   return ForestWaterway.geometry(draft).crossings.find(c=>c.id===id);
  }
 });
 scene.streamPreview.mount($('world'));
}
const sunlightCoin='<svg class="sunlight-coin" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11"/><circle class="coin-rim" cx="12" cy="12" r="8.6"/><path d="M12 17v-4m0 .2c-3.6 0-5.7-1.5-5.7-4.6 3.2 0 5.7 1.3 5.7 4.6Zm0-.1c3.6 0 5.7-1.5 5.7-4.6-3.2 0-5.7 1.3-5.7 4.6Z"/></svg>';
const sunlightLabel=(cost)=>'<span class="sunlight-price">'+sunlightCoin+'<span>'+cost.toLocaleString('ko-KR')+'</span><span class="sr-only"> 햇볕</span></span>';
const gainMark=$('sunlight-gain');
gainMark.innerHTML=sunlightCoin+'<span></span>';
$('sunlight-icon').innerHTML=sunlightCoin;
const creditIcon='<svg class="credit-icon" viewBox="0 0 48 48" aria-hidden="true"><use href="#forest-credit"/></svg>';
const creditLabel=n=>'<span class="credit-price">'+creditIcon+n.toLocaleString('ko-KR')+'숲</span>';
let lastSunlight,lastCredits;
function updateSunlight(){
 const credits=F.Credits.balance(state);
 if(credits!==lastCredits){
  lastCredits=credits;
  const text=credits.toLocaleString('ko-KR')+'숲';
  $('credit-amount').textContent=text;
  $('credit-balance').setAttribute('aria-label','보유 '+text+' · 수북 테스트 충전소 열기');
 }
 const amount=F.Sunlight.balance(inspector&&!inspector.clip?inspector.state:state);
 if(amount!==lastSunlight){
  lastSunlight=amount;
  $('sunlight-amount').textContent=amount.toLocaleString('ko-KR');
  $('sunlight-balance').setAttribute('aria-label','햇볕 '+amount.toLocaleString('ko-KR')+' · 새로 놓기 열기');
 }
}
scene.onSunlightGain=gain=>{
 if(gainMark.hidden===Boolean(gain))gainMark.hidden=!gain;
 if(!gain)return;
 const value='+'+gain.amount;
 if(gainMark.lastElementChild.textContent!==value)gainMark.lastElementChild.textContent=value;
 gainMark.style.left=gain.x+'px';
 gainMark.style.top=gain.y+'px';
 gainMark.style.opacity=gain.opacity;
};
let focusedFriend=null,pointed=null,pointHintUntil=null;
scene.onGroundTap=point=>{
 if(!focusedFriend||focusedFriend!==selected||!worldReplayActive()||carry.session||storageFailed)return false;
 if(pointed&&scene.phase-pointed.at<1.6)return true;
 const p=state.individuals.find(q=>q.id===focusedFriend);
 const response=ForestFriendship.pointResponse(state,p,point);
 if(!response)return true;
 if(response==='walk'&&!commit(next=>ForestFriendship.visitPoint(next,next.individuals.find(q=>q.id===p.id),point)))return true;
 scene.destinationMark={point};
 pointed={point,at:scene.phase,response};
 showCard();
 return true;
};
scene.extraLook=(p,pos)=>{
 if(!pointed||focusedFriend!==p.id||state.settings.reducedMotion)return null;
 const age=scene.phase-pointed.at;
 if(age<0||age>=1.6)return null;
 return {kind:'tap',side:Math.sign(pointed.point.x-pos.x),amount:.55*Math.min(1,age/.28,(1.6-age)/.5)};
};
function releaseFriendFocus(){
 if(focusedFriend===null)return;
 const following=!!scene.followFrame;
 scene.followFrame=null;
 if(pointed&&scene.destinationMark?.point===pointed.point)scene.destinationMark=null;
 pointed=null;
 if(pointHintUntil!=null)pointHintUntil=0;
 focusedFriend=null;
 scene.camera.setBottomOcclusion(0);
 scene.cameraChanged();
 if(following)syncFollowButton();
}
function syncFollowButton(card=$('select-card')){
 const button=card.querySelector('[data-action="follow-friend"]');
 if(!button)return;
 const following=!!scene.followFrame;
 card.classList.toggle('is-following',following);
 const pressed=String(following);
 if(button.getAttribute('aria-pressed')!==pressed){
  button.setAttribute('aria-pressed',pressed);
  button.setAttribute('aria-label',following?'따라보기 끄기':'따라보기');
  updateText(button.querySelector('.follow-text'),following?'따라보는 중':'따라보기');
 }
 if(following){
  const cam=scene.camera,cover=Math.min(card.offsetHeight+24,Math.max(0,cam.vh-48));
  if(cam.bottom!==cover)cam.setBottomOcclusion(cover);
 }
}
function toggleFriendFollow(byButton=false){
 if(scene.followFrame){releaseFriendFocus();return;}
 const p=state.individuals.find(q=>q.id===selected&&q.active&&!q.mounted);
 if(!p)return;
 if(byButton&&state.settings.showSpeech)pointHintUntil??=scene.phase+4;
 focusedFriend=p.id;
 const cam=scene.camera;
 const shown={cx:cam.cx,cy:cam.cy,z:cam.z};
 cam.setOverview(false);
 const zoom=Math.max(cam.normalZoom,shown.z);
 Object.assign(cam,shown);
 let start=null,elapsed=0;
 scene.followFrame=(seconds,positionFor)=>{
  const friend=state.individuals.find(q=>q.id===focusedFriend&&q.active&&!q.mounted);
  if(!friend){releaseFriendFocus();return;}
  const point=positionFor(friend);
  if(elapsed<.32){
   const {cx,cy,z}=start;
   elapsed=state.settings.reducedMotion?.32:Math.min(.32,elapsed+seconds);
   const t=1-(1-elapsed/.32)**3;
   cam.z=z+(zoom-z)*t;
   cam.follow({x:cx+(point.x-cx)*t,y:cy+(point.y-cy)*t});
   return;
  }
  cam.follow(point);
 };
 showCard();
 start={cx:cam.cx,cy:cam.cy,z:cam.z};
 scene.cameraChanged();
}
function findFriend(p,center){
 scene.firstMorning=null;
 adminOpen=false;
 switchTab('world');
 scene.onSelect('pet',p.id);
 focusedFriend=p.id;
 const cam=scene.camera,card=$('select-card');
 scene.syncWorld();
 cam.setOverview(false);
 cam.setBottomOcclusion(card.offsetHeight?card.offsetHeight+24:0);
 const point=center||F.Swim.pose(state,p.id,1)||p;
 cam.cx=point.x;cam.cy=point.y;cam.clamp();
 scene.cameraChanged();
}
const todayPanel=$('today-panel'),todayLauncher=$('today-open'),liveHabitats=ForestToday.createLiveHabitats(),habitatTraces=ForestHabitatTraces.create();
let observationPhotoReturn=null;
const NEIGHBOR_ZOOM=1.35;
const legacyMoments={getItem:key=>localStorage.getItem(key),setItem:(key,value)=>localStorage.setItem(key,value)};
const momentStorage=typeof globalThis.indexedDB?.open==='function'?
 ForestMomentStorage.create(globalThis.indexedDB,legacyMoments):legacyMoments;
const moments=ForestMoments.create(momentStorage,()=>notice('숲의 장면 저장소를 열거나 기록하지 못했어요. 저장 공간을 확인해 주세요.'),
 ()=>{if(ready)updateToday();});
const momentPanel=$('moment-player'),momentToggle=$('moment-toggle'),momentPhoto=$('moment-photo');
let shownMoments,momentPhotoFor;
$('moment-close').innerHTML=icon('close');
momentPanel.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();closeMoment();}});
function momentActions(clip){
 const id=escape(clip.id),title=ForestMoments.title(clip),starred=!!clip.starred;
 return '<button class="moment-star" data-action="moment-star" data-id="'+id+'" aria-pressed="'+starred+'" aria-label="'+title+' 보관">'+(starred?'★':'☆')+'</button>'+
  '<button class="moment-delete" data-action="moment-delete" data-id="'+id+'" aria-label="'+title+' 장면 삭제">삭제</button>';
}
function updateMoments(clips,inline){
 const recent=clips.filter(clip=>!clip.starred&&!inline.has(clip.id)).sort((a,b)=>b.tick-a.tick);
 const saved=clips.filter(clip=>clip.starred);
 const daySeconds=F.Environment.DAY_SECONDS,date=Math.floor(state.worldTick/daySeconds);
 const key=JSON.stringify([date,recent.map(clip=>clip.id),saved.map(clip=>clip.id),inline.size>0]);
 if(shownMoments===key)return;
 shownMoments=key;
 function row(clip,dateLabel=''){
  const id=escape(clip.id),title=ForestMoments.title(clip);
  return '<li class="today-moment"><button data-action="moment-play" data-id="'+id+'"><span><span class="today-story-text">'+
   title+'</span><small class="today-time">'+dateLabel+escape(clip.names.join(' · '))+' · '+clip.frames.length+'초</small></span><span class="today-replay-play">▶ 재생</span></button>'+
   momentActions(clip)+'</li>';
 }
 const home=recent.filter(ForestMoments.isWallpaper),other=recent.filter(c=>!ForestMoments.isWallpaper(c));
 $('recent-moments').hidden=!other.length&&(home.length>0||saved.length>0||inline.size>0);
 $('today-replays-empty').hidden=recent.length>0;
 const labels=['','어제 · ','그제 · '];
 const dated=c=>row(c,labels[date-Math.floor(c.tick/daySeconds)]||'');
 $('today-wallpaper-replays').innerHTML=home.map(dated).join('');
 $('today-replays').innerHTML=other.map(dated).join('');
 $('saved-moments').hidden=saved.length===0;
 $('saved-replays').innerHTML=saved.map(c=>row(c,ForestMoments.isWallpaper(c)?'바탕화면 · ':'')).join('');
}
function toggleMomentStar(id){
 if(todayPanel.hidden)return;
 const clip=moments.list(state).find(item=>item.id===id);
 if(!clip)return;
 if(!moments.toggleStar(state,id)){notice('장면을 보관하지 못했어요. 기기 저장 공간을 확인해 주세요.');return;}
 updateToday(false);
 [...todayPanel.querySelectorAll('[data-action="moment-star"]')].find(b=>b.dataset.id===id)?.focus();
 if(clip.starred&&!ForestMoments.isRecent(state,clip))$('today-close').focus({preventScroll:true});
}
function updateMomentControls(){
 const play=inspector;
 if(!play?.clip)return;
 updateText($('moment-status'),play.status());
 updateText(momentToggle,play.finished?'재생':play.paused?'계속 보기':'일시정지');
 const disabled=momentPhotoFor===play||!scene.hasMomentImage(play);
 if(momentPhoto.disabled!==disabled)momentPhoto.disabled=disabled;
}
function toggleMoment(){
 if(!inspector?.clip)return;
 if(inspector.paused||inspector.finished)inspector.play();
 else inspector.pause();
 updateMomentControls();
}
function startMoment(id,fromHistory,place){
 if(tab!=='world'||editor||rec||inspector||place&&patchSelected!==place||!place&&todayPanel.hidden)return;
 const clip=place?moments.placeClip(state,place,F.PlaceMemories.latest(state,place)):
  moments.list(state).find(item=>item.id===id);
 if(clip?.id!==id)return;
 const next=ForestMoments.player(clip,state.settings.reducedMotion);
 next.fromHistory=fromHistory;next.returnPlace=place;
 carry.cancel();audio.cancelShots();audio.pause();closeCard();
 inspectionCamera={...scene.camera};
 inspector=scene.inspector=next;
 scene.inputLocked=true;scene.tick=null;scene.display={};$('targets').hidden=true;
 $('world').classList.add('playing-moment');
 momentPanel.hidden=false;
 $('moment-title').textContent=ForestMoments.title(clip);
 updateMomentControls();
 scene.camera.setOverview(false);scene.syncWorld();
 scene.camera.setBottomOcclusion(momentPanel.offsetHeight+28);
 scene.camera.z=1.75;scene.camera.cx=next.point.x;scene.camera.cy=next.point.y;
 if(ForestMoments.isWallpaper(clip)||clip.kind==='shelf-reunion'||clip.kind==='leaf-brush'||clip.kind==='warm-company'||clip.shared||clip.snowTrail||ForestMoments.isSkill(clip)){
  const camera=scene.camera;
  const points=[clip.point,...clip.frames.flatMap(frame=>frame.people.flatMap(p=>[p,...(Array.isArray(p.motion?.path)?p.motion.path:[])]))]
   .filter(p=>Number.isFinite(p?.x)&&Number.isFinite(p?.y));
  const xs=points.map(p=>p.x),ys=points.map(p=>p.y);
  const left=Math.min(...xs)-.10,right=Math.max(...xs)+.10,top=Math.min(...ys)-.17,bottom=Math.max(...ys)+.08;
  camera.cx=(left+right)/2;camera.cy=(top+bottom)/2;
  camera.z=Math.min(camera.z,camera.vw/(camera.fit*camera.width*(right-left)),
   camera.visibleHeight/(camera.fit*camera.height*(bottom-top)));
 }
 scene.camera.clamp();scene.cameraChanged();$('moment-close').focus({preventScroll:true});
}
function closeMoment(){
 if(!inspector?.clip)return;
 const {clip:{id},fromHistory,returnPlace}=inspector;
 stopMotionPreview();
 if(returnPlace){
  patchSelected=returnPlace;showCard();
  const card=$('select-card');
  (card.querySelector('[data-action="place-replay"]')||card.querySelector('[data-action="close-card"]'))?.focus({preventScroll:true});
  return;
 }
 toggleToday();
 const buttons=[...todayPanel.querySelectorAll('[data-action="moment-play"]')].filter(b=>b.dataset.id===id);
 const launch=buttons.find(b=>!!b.closest('#today-history')===fromHistory)||buttons[0];
 launch?.focus({preventScroll:true});
}
function deleteMoment(id){
 if(todayPanel.hidden||!moments.list(state).some(clip=>clip.id===id))return;
 dialog('이 장면을 삭제할까요?','삭제한 장면은 다시 볼 수 없어요.',[
  {label:'취소',fn:closeDialog},
  {label:'삭제',fn:()=>{
   closeDialog();
   if(!moments.remove(state,id)){notice('장면을 삭제하지 못했어요.');return;}
   updateToday(false);
   $('today-close').focus({preventScroll:true});
  }}
 ]);
}
const worldTools=$('world-tools'),worldToolsToggle=$('world-tools-toggle'),worldToolsPanel=$('world-tools-panel');
function worldToolIcon(id,name){$(id).querySelector('.world-tool-icon').innerHTML=icon(name);}
function setWorldTools(open){
 worldToolsPanel.hidden=!open;
 worldToolsToggle.setAttribute('aria-expanded',String(open));
 worldToolsToggle.setAttribute('aria-label',open?'보기 메뉴 닫기':'숲 바라보기 및 촬영');
 worldToolsToggle.innerHTML=icon(open?'close':'camera');
}
function closeWorldTools(restoreFocus=false){
 if(worldToolsPanel.hidden)return false;
 setWorldTools(false);
 if(restoreFocus)worldToolsToggle.focus({preventScroll:true});
 return true;
}
setWorldTools(false);
worldToolsToggle.onclick=()=>{
 if(worldToolsPanel.hidden)closeToday();
 setWorldTools(worldToolsPanel.hidden);
};
worldToolsPanel.addEventListener('click',e=>{if(e.target.closest('button:not(:disabled)'))closeWorldTools(e.detail===0);},true);
worldTools.addEventListener('keydown',e=>{if(e.key==='Escape'&&closeWorldTools(true))e.preventDefault();});
document.addEventListener('pointerdown',e=>{if(!worldToolsPanel.hidden&&!worldToolsPanel.contains(e.target)&&!worldToolsToggle.contains(e.target))closeWorldTools();},true);
worldToolIcon('today-open','journal');
$('today-close').innerHTML=icon('close');
const forestSigns=ForestSigns.mount({
 panel:todayPanel,world:$('world'),read:()=>ForestSigns.collect(F,state,ForestAfterRain,ForestSurfaces.RAIN_POOL_PAINT_MIN),
 locate:point=>focusWorld(point,1.25),position:point=>scene.camera.screen(point),
 open:toggleToday,reduced:()=>state.settings.reducedMotion
});
function closeToday(restoreFocus=false){
 if(forestSigns.locating||forestSigns.active)forestSigns.reset();
 if(todayPanel.hidden)return;
 todayPanel.hidden=true;
 todayLauncher.setAttribute('aria-expanded','false');
 if(restoreFocus)todayLauncher.focus({preventScroll:true});
}
todayPanel.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();if(!forestSigns.back())closeToday(true);}});
function toggleToday(){
 closeWorldTools();
 if(!todayPanel.hidden){closeToday(true);return;}
 if(tab!=='world'||editor||carry.session||inspector||adminOpen||seasonShot||wallFrame)return;
 closeCard();todayPanel.hidden=false;todayLauncher.setAttribute('aria-expanded','true');
 updateToday(false);todayPanel.scrollTop=0;$('today-close').focus({preventScroll:true});
}
function updateToday(keepCompleted=true){
 if(foreground&&!storySession&&state.wallpaperMoment&&moments.receiveWallpaper(state))delete state.wallpaperMoment;
 const unread=todayPanel.hidden&&(moments.hasUnread(state)||liveHabitats.list(state).some(row=>row.endedAt===undefined));
 if(todayLauncher.hasAttribute('data-new-moment')!==unread){
  todayLauncher.toggleAttribute('data-new-moment',unread);
  if(unread)todayLauncher.setAttribute('aria-label','오늘의 숲, 새 장면 있음');
  else todayLauncher.removeAttribute('aria-label');
 }
 if(todayPanel.hidden)return;
 forestSigns.refresh();
 if(!moments.markRead(state))notice('새 장면의 읽음 상태를 저장하지 못했어요.');
 const clips=moments.list(state);
 const {now,history,wallpaper,growth,habitats}=ForestToday.collect(state,moments.hiddenEvents(state)),live=$('today-live');
 const button=live.querySelector('button');
 // Keep the pointer target in place through a splash's last frame.
 const completed=keepCompleted&&!live.hidden&&history.find(row=>row.liveId===button.dataset.id);
 const feature=completed||now,stories=completed?history.filter(row=>row!==completed):history;
 const eventKey=(id,tick,actor)=>JSON.stringify([id,tick,actor]);
 const byEvent=new Map(clips.filter(ForestMoments.isSkill).map(c=>
  [eventKey(c.eventId,c.tick,c.frames[0].people[0].id),c]));
 const linked=new Map(stories.map(item=>[item.id,byEvent.get(eventKey(item.eventId,item.tick,item.individual))]));
 updateMoments(clips,new Set([...linked.values()].filter(Boolean).map(c=>c.id)));
 live.hidden=!feature;
 if(feature){updateText($('today-live-text'),feature.text);updateText(live.querySelector('.today-time'),completed?'조금 전':'지금');button.dataset.id=completed?completed.liveId:now.id;}
 const happening=renderLiveHabitats(),firstPhoto=!!ForestToday.firstPhotoFriend(state);
 $('today-first-photo').hidden=!firstPhoto;
 $('today-empty').hidden=!!feature||happening||firstPhoto||wallpaper.length>0||stories.length>0||clips.length>0||growth.length>0||habitats.length>0;
 $('today-wallpaper').hidden=!wallpaper.length&&!clips.some(c=>!c.starred&&ForestMoments.isWallpaper(c));
 renderTodayStories($('today-wallpaper-list'),wallpaper);
 $('today-history-title').hidden=stories.length===0;
 $('today-growth').hidden=growth.length===0;
 renderTodayStories($('today-history'),stories,linked);
 renderTodayStories($('today-growth-list'),growth);
 $('today-habitats').hidden=habitats.length===0;
 renderTodayStories($('today-habitats-list'),habitats);
 const hints=Object.entries(F.World.HABITAT_SIGHTINGS).filter(([id,kind])=>
  kind.hint&&!state.discoveries[id]&&(!kind.region||state.world.regions.includes(kind.region))).map(([,kind])=>kind.hint);
 const hintPanel=$('today-habitat-hints'),hintList=$('today-habitat-hint-list');
 hintPanel.hidden=!hints.length;
 const hintKey=hints.join('|');
 if(hintList.dataset.key!==hintKey){
  hintList.dataset.key=hintKey;
  hintList.replaceChildren(...hints.map(hint=>{const item=document.createElement('li');item.textContent=hint;return item;}));
 }
}
function renderLiveHabitats(){
 const rows=liveHabitats.list(state);
 $('today-happening').hidden=!rows.length;
 renderTodayStories($('today-happening-list'),rows,null,'today-habitat-live');
 if(rows.length)$('today-empty').hidden=true;
 return rows.length>0;
}
function renderTodayStories(list,stories,linked,action='today-story'){
 const rows=new Map([...list.children].map(row=>[row.dataset.id,row]));
 for(const [id,row] of rows)if(!stories.some(item=>item.id===id)){
  if(row.dataset.photoUrl)URL.revokeObjectURL(row.dataset.photoUrl);
  row.remove();rows.delete(id);
 }
 let next=list.firstElementChild;
 for(const item of stories){
  let row=rows.get(item.id);
  if(!row){
   row=document.createElement('li');row.dataset.id=item.id;
   row.innerHTML='<button data-action="today-story"><span><small class="today-time"></small><span class="today-story-text"></span></span>'+icon('arrow')+'</button><div class="today-story-actions" hidden></div>';
   row.firstElementChild.dataset.id=item.id;
   row.firstElementChild.dataset.action=action;
  }
  if(row!==next)list.insertBefore(row,next);
  next=row.nextElementSibling;
  updateText(row.querySelector('.today-time'),item.label);updateText(row.querySelector('.today-story-text'),item.text);
  row.firstElementChild.disabled=!item.target;
  if(item.sighting)updateObservationCard(row,item);
  const clip=linked?.get(item.id),actions=row.lastElementChild,key=clip?JSON.stringify([clip.id,!!clip.starred]):'';
  if(actions.dataset.key!==key){
   actions.dataset.key=key;
   actions.hidden=!clip;
   row.classList.toggle('today-story-with-clip',!!clip);
   actions.innerHTML=clip?'<button class="today-replay-play" data-action="moment-play" data-id="'+escape(clip.id)+'" aria-label="'+ForestMoments.title(clip)+' 재생">▶ 재생</button>'+momentActions(clip):'';
  }
 }
}
function updateObservationCard(row,item){
 const button=row.firstElementChild,key=ForestPhotoAlbum.observationKey(state,item.sighting);
 if(row.dataset.photoKey===key)return;
 if(row.dataset.photoUrl){URL.revokeObjectURL(row.dataset.photoUrl);delete row.dataset.photoUrl;}
 row.dataset.photoKey=key??'';
 row.querySelector('img')?.remove();
 button.dataset.action='today-story';
 button.setAttribute('aria-label',item.text+' '+item.label+' · 처음 본 자리로 가기');
 if(!key)return;
 ForestPhotoAlbum.observation(key).then(photo=>{
  if(!photo||!row.isConnected||row.dataset.photoKey!==key||row.dataset.photoUrl)return;
  const image=document.createElement('img');
  image.className='today-observation-photo';image.alt='';image.width=336;image.height=192;image.decoding='async';
  row.dataset.photoUrl=URL.createObjectURL(photo);
  image.src=row.dataset.photoUrl;
  button.dataset.action='today-observation-photo';
  button.setAttribute('aria-label',item.text+' '+item.label+' · 사진 크게 보기');
  button.prepend(image);
 }).catch(()=>{});
}
function openObservationPhoto(button){
 if(todayPanel.hidden)return;
 const {habitats}=ForestToday.collect(state),item=habitats.find(row=>row.id===button.dataset.id);
 const thumb=button.querySelector('img');
 if(!item||!thumb?.src||button.parentElement.dataset.photoKey!==ForestPhotoAlbum.observationKey(state,item.sighting))return;
 dialog('관찰 사진',item.text+'\n'+item.label,[{label:'닫기',fn:closeDialog},
  {label:'그 자리로 가기',fn:()=>{closeDialog();followToday('today-story',item.id);}}]);
 observationPhotoReturn=button;
 const panel=$('dialog-root').querySelector('.dialog');
 panel.classList.add('observation-preview');
 const image=document.createElement('img');
 image.src=thumb.src;image.alt=item.text;image.width=336;image.height=192;
 panel.querySelector('p').before(image);
}
function followToday(action,id){
 if(todayPanel.hidden)return;
 if(action==='today-habitat-live'){
  const row=liveHabitats.list(state).find(item=>item.id===id);
  if(row)focusWorld(row.target.point,NEIGHBOR_ZOOM);else renderLiveHabitats();
  return;
 }
 const {now,history,wallpaper,growth,habitats}=ForestToday.collect(state,moments.hiddenEvents(state));
 const item=action==='today-live'?(now?.id===id?now:history.find(row=>row.liveId===id)):
  history.find(row=>row.id===id)||wallpaper.find(row=>row.id===id)||growth.find(row=>row.id===id)||habitats.find(row=>row.id===id);
 if(!item?.target){updateToday();return;}
 if(item.target.tree){
  const tree=F.Trees.active(state).find(t=>t.id===item.target.tree);
  if(tree){focusWorld(tree,1);scene.onSelect('patch',tree.id);}
  return;
 }
 if(item.target.point){focusWorld(item.target.point,item.target.neighbor?NEIGHBOR_ZOOM:item.target.trail ? .92 : 0);return;}
 const p=state.individuals.find(p=>p.id===item.target.individual);
 if(p?.active)findFriend(p);
 else if(p){returnPage='world';switchTab('detail');selected=p.id;renderPage();}
}

/* 0.8.2: two small see-through icons (user: "작고 투명한 아이콘으로 전체모드, 원래 화면 배율") */
/* 0.8.2: one button (user: "두 개로 나누지 말고 한 개 버튼"): in the overview it brings the default scale back, otherwise it shows the whole forest */
let overviewIcon;
const viewButtons=()=>{
 const overview=!!scene.camera.overview;
 if(overviewIcon===overview)return;
 overviewIcon=overview;
 const button=$('overview'),label=overview?'기본 배율로 돌아가기':'숲 전체 보기';
 worldToolIcon('overview',overview?'narrow':'widen');
 button.setAttribute('aria-label',label);
 button.title=label;
};
scene.onCamera=()=>{
 if(editor&&touchTools.active)touchTools.pin();
 if(editor&&editorMode==='wild')wildMarkers();
 if(forestSigns.locating)forestSigns.pinpoint();
 scene.fieldUI?.pin();
 if(scene.brookDraft)syncBrookPoints();
 viewButtons();syncRegionTrail();
 if(editor&&editorMode==='owned'&&!ownedDetail)queueCatalogView();
};
scene.onManualCamera=()=>{forestSigns.clear();scene.firstMorning=null;regionReveal=null;closeOverlap();if(scene.followFrame)releaseFriendFocus();};
const carry=new ForestCarry($('world'),scene,()=>state,commit,notice);
// Only completed, stationary single-pointer taps belong to this shortcut.
let viewTaps=null;
function canViewForest(){
 return tab==='world'&&foreground&&!editor&&!storySession&&!inspector&&!adminOpen&&!carry.session&&
  !scene.inputLocked&&!scene.streamPreview?.active&&!scene.recording&&!seasonShot&&!wallFrame&&
  $('welcome').hidden&&todayPanel.hidden&&!$('dialog-root').children.length&&!$('area-friends')&&shelterThanks.hidden;
}
function setForestView(on){
 viewTaps=null;
 if(!!scene.forestView===on||on&&!canViewForest())return;
 if(on){
  closeWorldTools();closeCard();scene.onManualCamera();scene.destinationMark=null;
  scene.silenceDialogue();$('toast').classList.remove('show');
 }
 scene.viewGreeting=null;
 scene.forestView=on;
 $('shell').classList.toggle('forest-view',on);
 const canvas=$('garden');
 if(on){
  canvas.setAttribute('aria-label','숲 바라보기 · 세 번 누르거나 뒤로 가기로 돌아가기');
  canvas.focus({preventScroll:true});
 }else canvas.removeAttribute('aria-label');
 scene.measure();syncRegionTrail();
}
$('forest-view').onclick=()=>setForestView(true);
scene.resetViewTaps=()=>{viewTaps=null;};
scene.viewTap=(start,end,point)=>{
 if(!scene.forestView&&(start.hit||!canViewForest())||end-start.at>270){
  viewTaps=null;return !!scene.forestView;
 }
 if(!viewTaps||end-viewTaps.at>340||Math.hypot(start.x-viewTaps.x,start.y-viewTaps.y)>34)
  viewTaps={x:start.x,y:start.y,count:0};
 viewTaps.at=end;
 if(++viewTaps.count===3){setForestView(!scene.forestView);return true;}
 // Respond immediately to the first tap without firing again on the exit gesture.
 if(scene.forestView&&viewTaps.count===1&&canViewForest()){
  if(start.viewHit?.kind==='pet')scene.greetFriend(start.viewHit.id);
  else scene.touchNature(point,start.viewHit);
 }
 return !!scene.forestView;
};
document.addEventListener('pointerdown',event=>{
 if(event.target!==scene.canvas)viewTaps=null;
},true);
document.addEventListener('keydown',event=>{
 if(scene.forestView&&event.key==='Escape'){event.preventDefault();setForestView(false);}
});
const overlapPicker=$('overlap-picker'),overlapOptions=$('overlap-options');
function closeOverlap(restoreFocus=false){
 if(overlapPicker.hidden)return false;
 overlapPicker.hidden=true;overlapOptions.replaceChildren();
 if(restoreFocus)scene.canvas.focus({preventScroll:true});
 return true;
}
function overlapLabel({kind,id}){
 if(kind==='natural')return F.FieldCraft.specOf(state,id)?.name;
 if(kind==='sprout'){
  const m=ForestObjectCards.model(state,id);
  const parent=m?.metrics.find(v=>v.id==='parent');
  return m&&m.name+' · '+m.progress+'%'+(parent?' · '+parent.value:'');
 }
 if(kind==='bamboo-bench')return F.BambooGrove.benchDesign(id)?.name;
 if(kind==='pet')return (state.individuals.find(p=>p.id===id&&p.active)||
  (F.Recruitment.visible(state)?.id===id?F.Recruitment.visible(state):null))?.name;
 return ForestObjectCards.model(state,id)?.name;
}
scene.onOverlap=(point,choices)=>{
 if(editor||inspector||adminOpen||seasonShot||wallFrame||carry.session||!todayPanel.hidden||!$('welcome').hidden)return false;
 const matches=choices.map(hit=>({hit,label:overlapLabel(hit)})).filter(item=>item.label);
 if(matches.length<2)return false;
 const anchor=scene.camera.screen(point);
 closeCard();
 overlapOptions.replaceChildren(...matches.map(({hit,label})=>{
  const row=document.createElement('li'),button=document.createElement('button');
  button.type='button';button.textContent=label;row.append(button);
  button.onclick=()=>{if(overlapLabel(hit))scene.onSelect(hit.kind,hit.id);else closeOverlap(true);};
  return row;
 }));
 overlapPicker.hidden=false;
 const edge=10,width=overlapPicker.offsetWidth,height=overlapPicker.offsetHeight;
 overlapPicker.style.left=Math.max(edge,Math.min(scene.vw-width-edge,anchor.x-width/2))+'px';
 overlapPicker.style.top=Math.max(edge,Math.min(scene.vh-height-edge,anchor.y-height-12>=edge?anchor.y-height-12:anchor.y+12))+'px';
 overlapOptions.querySelector('button')?.focus({preventScroll:true});
 return true;
};
$('overlap-close').onclick=()=>closeOverlap(true);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&(closeOverlap(true)||!$('dialog-root').children.length&&scene.streamPreview?.cancel()))e.preventDefault();});
document.addEventListener('pointerdown',e=>{if(!overlapPicker.contains(e.target))closeOverlap();},true);
// After a map drag some WebViews send the next touch's pointer events but omit its click.
let followTouch=null;
$('select-card').addEventListener('pointerdown',e=>{
 if(e.pointerType!=='touch')return;
 const button=e.target.closest('[data-action="follow-friend"]');
 followTouch=e.isPrimary&&button?{id:e.pointerId,button,x:e.clientX,y:e.clientY}:null;
});
$('select-card').addEventListener('pointermove',e=>{
 if(followTouch?.id===e.pointerId&&Math.hypot(e.clientX-followTouch.x,e.clientY-followTouch.y)>8)followTouch=null;
});
$('select-card').addEventListener('pointercancel',e=>{if(followTouch?.id===e.pointerId)followTouch=null;});
$('select-card').addEventListener('pointerup',e=>{
 if(followTouch?.id!==e.pointerId)return;
 const {button,x,y}=followTouch;followTouch=null;
 if(!carry.pointers.size&&button.contains(e.target)&&Math.hypot(e.clientX-x,e.clientY-y)<=8){
  // The card moves under the finger; ignore any follow-up click retargeted to the world.
  carry.consume(e);
  toggleFriendFollow(true);
 }
});
$('cancel-carry').onclick=()=>carry.cancel();
scene.onCarry=active=>{if(active){closeToday();closeCard();if(carry.held){audio.cancelShots(carry.held);playWorldMarker('pickup:'+performance.now(),'groom',carry.held);}}scene.cameraChanged();targets();};
const shelterThanks=$('shelter-thanks');
const dialogueCard=$('select-card');
let dialogueCardTop=0;
const dialogueViewport=new ResizeObserver(()=>{
 dialogueCardTop=dialogueCard.hidden?0:dialogueCard.offsetTop;
});
dialogueViewport.observe(dialogueCard);
dialogueViewport.observe($('garden'));
scene.dialogueEnabled=()=>!scene.forestView&&tab==='world'&&foreground&&!storySession&&!editor&&!adminOpen&&!carry.session&&
 $('welcome').hidden&&todayPanel.hidden&&shelterThanks.hidden&&!$('dialog-root').children.length;
scene.dialogueBottom=()=>dialogueCard.hidden?scene.vh:dialogueCardTop;
let thankedFriend=null;
scene.onShelterHelp=id=>{
 const friend=state.individuals.find(p=>p.id===id);
 if(!friend||!F.Shelter.inside(state,friend))return;
 thankedFriend={id,until:performance.now()+3400};
 shelterThanks.textContent=friend.name+' · 데려다줘서 고마워!';
};
scene.onShelterThanksFrame=now=>{
 if(!thankedFriend)return;
 const friend=state.individuals.find(p=>p.id===thankedFriend.id);
 if(now>=thankedFriend.until||!friend||!F.Shelter.inside(state,friend)){
  thankedFriend=null;shelterThanks.hidden=true;return;
 }
 const point=scene.camera.screen(scene.display[friend.id]||friend);
 shelterThanks.hidden=!!inspector||editor||!!carry.held||point.x<0||point.x>scene.vw||point.y<0||point.y>scene.vh;
 if(shelterThanks.hidden)return;
 shelterThanks.style.left=Math.min(scene.vw-114,Math.max(114,point.x))+'px';
 shelterThanks.style.top=Math.max(43,point.y-scene.petSize(friend)*scene.camera.scale*.8-8)+'px';
};
const walkInvite=$('walk-invite');
function invitationVisible(){
 return ready&&state?.mode==='game'&&!state.previewTime&&state.settings.showSpeech!==false&&
  scene.dialogueEnabled()&&!inspector&&!scene.recording&&!seasonShot&&!wallFrame&&!storageFailed&&
  !scene.streamPreview?.active&&!scene.followFrame&&!selected&&!patchSelected&&!scene.dialogueSpeech&&
  $('overlap-picker').hidden&&!scene.camera.overview;
}
function hideInvitation(){
 if(!walkInvite.hidden)walkInvite.hidden=true;
 scene.walkInvite=null;
}
const acceptedInvitations=new Map();
function visibleInvitation(p){
 if(!p?.hangout?.visit||!F.Hangouts.invitation(state,p))return;
 const v=p.hangout.visit,key=[state.deviceId,state.createdAt,p.id,v.start].join('/');
 if(acceptedInvitations.get(p.id)===key)return;
 const q=scene.camera.screen(scene.display[p.id]||p);
 const y=q.y-scene.petSize(p)*scene.camera.scale*.96-6;
 if(q.x<24||q.x>scene.vw-24||q.y>scene.vh-6||y<48||
    q.x<174&&y<98||q.x>scene.vw-108&&y<232)return;
 return {p,v,key,q,y};
}
scene.onWalkInviteFrame=()=>{
 if(!invitationVisible())return hideInvitation();
 const old=scene.walkInvite;
 let next=old&&visibleInvitation(state.individuals.find(q=>q.id===old.id));
 if(!next)for(const friend of state.individuals){
  next=visibleInvitation(friend);
  if(next)break;
 }
 if(!next)return hideInvitation();
 const {p,v,key,q,y}=next;
 if(old?.key!==key){
  scene.walkInvite={id:p.id,key,start:v.start,at:scene.phase};
  walkInvite.setAttribute('aria-label',p.name+'의 산책 초대 수락');
 }
 const x=Math.max(53,Math.min(scene.vw-53,q.x));
 walkInvite.style.left=Math.round(x)+'px';
 walkInvite.style.top=Math.round(y)+'px';
 walkInvite.style.setProperty('--tip',Math.round(q.x-x)+'px');
 walkInvite.hidden=false;
};
walkInvite.onclick=()=>{
 const invite=scene.walkInvite;
 if(!invite||walkInvite.hidden||!invitationVisible())return;
 const p=state.individuals.find(q=>q.id===invite.id);
 if(visibleInvitation(p)?.key!==invite.key)return hideInvitation();
 acceptedInvitations.set(p.id,invite.key);
 hideInvitation();
 scene.onSelect('pet',p.id);
 toggleFriendFollow();
};
function playWorldMarker(id,cue,emitter,options){
 if(inspector)return;
 const guest=emitter&&state&&F.Recruitment.visible(state);
 const friend=emitter&&(guest?.id===emitter?guest:state?.individuals.find(p=>p.id===emitter));
 const point=friend&&(options?.position??scene.display[emitter]??friend);
 return audio.marker(id,cue,emitter,point?{...options,position:{x:point.x,y:point.y}}:options);
}
scene.onMarker=playWorldMarker;
let pendingNeighborSightings;
const canRecordNeighborSightings=()=>worldReplayActive()&&scene.dialogueEnabled()&&(!adminOn||!adminLock);
function neighborSightingQueue(){
 if(!canRecordNeighborSightings()||state.offline||!state.started)return null;
 if(pendingNeighborSightings?.state!==state)pendingNeighborSightings={state,ids:new Set(),habitats:new Map(),creek:new Map(),journal:new Map()};
 return pendingNeighborSightings;
}
scene.liveHabitatEnabled=()=>worldReplayActive()&&state.started&&!state.offline&&$('welcome').hidden&&(!adminOn||!adminLock);
scene.onLiveHabitats=(view,t,frames)=>{
 if(view!==state)return;
 habitatTraces.observe(state,t,frames);
 if(liveHabitats.observe(state,t,frames))updateToday();
};
scene.habitatTraceList=habitatTraces.list;
scene.firstPhotoActor=()=>scene.followFrame&&ForestToday.firstPhotoFriend(state)?.id===focusedFriend&&
 !(pendingNeighborSightings?.state===state&&pendingNeighborSightings.habitats.has(F.World.FIRST_PHOTO))?focusedFriend:null;
scene.onNeighborSighting=(id,point,screen)=>{
 const queue=neighborSightingQueue();
 if(!queue)return;
 if(!point)queue.ids.add(id);
 else if(!queue.habitats.has(id)){
  const photo=observationPhoto(id,screen);
  if(id!==F.World.FIRST_PHOTO||photo)queue.habitats.set(id,{x:point.x,y:point.y,photo});
 }
};
scene.onCreekObservation=(id,point)=>{
 const queue=neighborSightingQueue();
 if(queue&&!queue.creek.has(id))queue.creek.set(id,{x:point.x,y:point.y});
};
/* 1.3.104 (user: "호수에 버젓이 개구리가 있는데 올챙이가 잡힌다"): 한살이가 한 항목인 이웃은
   같은 틱에 여러 단계가 보인다. 먼저 온 것만 받으면 늘 어린 단계가 이기므로, 더 자란 단계로 덮어쓴다. */
scene.onJournalObservation=(id,point,rank=0)=>{
 const queue=neighborSightingQueue();
 if(!queue)return;
 const seen=queue.journal.get(id);
 if(seen&&seen.rank>=rank)return;
 queue.journal.set(id,{x:point.x,y:point.y,rank});
};
function observationPhoto(id,screen){
 if(!screen)return null;
 const source=scene.canvas,visible=Math.min(scene.vh,scene.dialogueScreenHeight);
 const width=Math.min(id==='ant-leaf-carry'?130:218,scene.vw,visible*1.75),height=width/1.75;
 if(width<=0)return null;
 const x=Math.max(0,Math.min(scene.vw-width,screen.x-width/2));
 const y=Math.max(0,Math.min(visible-height,screen.y-height/2));
 const frame=document.createElement('canvas');frame.width=336;frame.height=192;
 const sx=source.width/scene.vw,sy=source.height/scene.vh;
 try{frame.getContext('2d').drawImage(source,x*sx,y*sy,width*sx,height*sy,0,0,frame.width,frame.height);}
 catch{return null;}
 return new Promise(resolve=>{
  try{frame.toBlob(resolve,'image/webp',.85);}catch{resolve(null);}
 });
}
function saveObservationPhotos(s,sightings){
 if(!sightings)return;
 for(const [id,{photo}] of sightings.habitats){
  if(!photo||sightings.state.discoveries[id]||!s.discoveries[id])continue;
  const key=ForestPhotoAlbum.observationKey(s,id);
  photo.then(blob=>ForestPhotoAlbum.saveObservation(key,blob)).then(saved=>{
   if(!saved||key!==ForestPhotoAlbum.observationKey(state,id))return;
   const row=[...$('today-habitats-list').children].find(item=>item.dataset.id==='habitat:'+id);
   if(row?.dataset.photoKey===key&&!row.dataset.photoUrl)delete row.dataset.photoKey;
   if(id===F.World.FIRST_PHOTO)notice('첫 사진을 남겼어요. 오늘의 숲에서 볼 수 있어요.');
   updateToday();
  }).catch(()=>{});
 }
};
function worldReplayActive(){
 return tab==='world'&&foreground&&!storySession&&!adminOpen&&!inspector&&!editor&&
  !scene.streamPreview?.active&&!scene.paused&&scene.ready&&(!adminOn||adminSpeed===1);
}
function leafReplayOnScreen(){
 return !adminOn&&worldReplayActive()&&todayPanel.hidden?scene.socialGestureOnScreen:null;
}
scene.onLeafBrush=hit=>{
 if(leafReplayOnScreen())moments.brush(state,hit);
};
scene.onSnowTrail=hit=>{
 if(worldReplayActive()&&todayPanel.hidden)moments.snowTrail(state,hit,carry.held);
};
// 1.3.146: a talk that ran to its third line — the two friends were looking at the same thing — becomes friendship.
scene.onConversation=(first,second)=>{
 const a=state.individuals.find(p=>p.id===first),b=state.individuals.find(p=>p.id===second);
 if(!a||!b||!Forest.Objects.awardAffinity(state,a,b))return;
 updateToday();
 if(lastSave&&!checkpoint(state))saveFailure();
};
scene.onSharedMoment=(cue,done)=>{
 if(!moments.shared(state,leafReplayOnScreen()?cue:null,done))return;
 updateToday();
 if(lastSave&&!checkpoint(state))saveFailure();
};
const landed=scene.landed.bind(scene);scene.landed=id=>{landed(id);playWorldMarker('land:'+performance.now(),'putdown',id);};
function unlockWorldAudio(){
 if(foreground&&!document.hidden&&!storageFailed&&!inspector&&tab==='world'&&$('welcome').hidden)audio.unlock();
}
document.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse')unlockWorldAudio();},{passive:true,capture:true});
document.addEventListener('pointerup',e=>{if(e.pointerType!=='mouse')unlockWorldAudio();},{passive:true,capture:true});
// 1.2.1 (user: "관리자 모드에서 스크롤 내릴 때 특정 항목 눌려져서 불편함"): a finger that moved or scrolled the admin panel
// is a scroll, not a tap — swallow the click that some WebViews still send at the end of it
{let sx=0,sy=0,moved=false;const inPanel=e=>e.target?.closest?.('#admin-panel');
 document.addEventListener('pointerdown',e=>{if(inPanel(e)){sx=e.clientX;sy=e.clientY;moved=false;}},{passive:true,capture:true});
 document.addEventListener('pointermove',e=>{if(inPanel(e)&&Math.hypot(e.clientX-sx,e.clientY-sy)>10)moved=true;},{passive:true,capture:true});
 document.addEventListener('scroll',e=>{if(e.target?.closest?.('#admin-panel'))moved=true;},{passive:true,capture:true});
 document.addEventListener('click',e=>{if(moved&&inPanel(e)){e.stopPropagation();e.preventDefault();}moved=false;},true);}
document.addEventListener('keydown',unlockWorldAudio,{passive:true});
document.addEventListener('click',e=>{if(!inspector&&foreground&&e.target.closest('button'))audio.marker('ui:'+performance.now(),'click','ui');},{passive:true});
function inspectLeafDamage(id){
 if(storySession||inspector)return;
 const resident=state.individuals.find(p=>p.id===id);
 if(F.Recruitment.canObserveLeaf(state,resident))commit(s=>F.Recruitment.observeLeaf(s,id,F.event));
}
scene.onSelect=(kind,id)=>{
 if(editor&&editorMode==='owned'&&!facilityDraft&&
   ['natural','creek-prop','silvergrass','facility','stream-crossing','meadow-puddle','meadow-ruin','fortress-ruin'].includes(kind)){
  const type=kind==='natural'?F.FieldCraft.find(state,id)?.type:kind==='creek-prop'?ForestCreekNeighbors.kind(id):kind;
  if(plantItem(type)!==plantList())return;
 }
 if(kind==='natural'){
  if(editor&&touchTools.active)return;
  if(!inspector&&!storySession&&!adminOpen){closeOverlap();fieldUI.handle('edit',id);}
  return;
 }
 if(!editor&&!inspector&&!storySession&&state.firstDay?.trail?.discovery&&
    state.firstDay.trail.discovery.explored===undefined&&(kind==='meadow-ruin'||kind==='fortress-ruin'))
  commit(s=>F.inspectMeadowRuin(s,id));
 scene.firstMorning=null;closeOverlap();closeToday();if(editor&&!facilityDraft){if(kind==='meadow-ruin'){openMeadowRuin();return;}if(kind==='fortress-ruin'){openFortressRuin(id);return;}if(kind==='meadow-puddle'){openMeadowPuddle(id);return;}if(kind==='silvergrass'){openSilvergrass(id);return;}if(kind==='creek-prop'){openCreekProp(id);return;}if(kind==='stream-crossing'){openStreamCrossing(id);return;}}if(kind==='bamboo-bench'){releaseFriendFocus();selected=null;scene.selected=null;patchSelected=id;showCard();return;}if(kind==='trace'){closeCard();notice(ForestHabitatTraces.text(id));return;}if(kind==='pet'&&F.Recruitment.visible(state)?.id===id){closeCard();selected=id;scene.selected=id;showCard();return;}if(kind==='pet'&&adminOpen&&adminOn){/* 1.2.1: tapping a friend picks it without leaving the open tab (보기 · 스킬 범위 stays put) */adminFriend=id;scene.selected=id;adminFocus(id);renderAdmin();return;}if(focusedFriend!==id||kind!=='pet')releaseFriendFocus();if(kind==='pet'){selected=id;patchSelected=null;scene.selected=id;showCard();}else if(editor&&!facilityDraft&&kind==='facility'){editFacility(id,'move');}else if(editor&&!facilityDraft&&(kind==='patch'||kind==='spring')&&!String(id).startsWith('pile')){scene.onMove(id);}else if(kind==='patch'||kind==='spring'||kind==='facility'||kind==='creek-prop'||kind==='stream-crossing'||kind==='meadow-puddle'||kind==='fortress-ruin'||kind==='meadow-ruin'||kind==='silvergrass'||kind==='sprout'){selected=null;scene.selected=null;patchSelected=id;showCard();}else closeCard();};
scene.onMove=id=>{if(editor&&editorMode==='owned')selectManagedObject(id);};
scene.onPlacementMove=()=>{
 if(touchTools.active)return;
 if(fieldUI.active)return;
 if(moduleBatch)return;
 if(facilityDraft&&scene.facilityPreview){
  scene.facilityPreview.x=facilityDraft.x;
  scene.facilityPreview.y=facilityDraft.y;
 }
 if(placementChecking)return;
 placementChecking=true;
 scene.layoutImpact=scene.layoutGrowth=scene.creekPlacementConflict=scene.layoutBlockedRoute=null;
 const panel=$('editor'),status=panel.querySelector('.ed-status');
 if(status){status.textContent='배치 확인 중';status.classList.remove('ed-error');}
 panel.querySelectorAll('.ed-impact,.ed-error:not(.ed-status)').forEach(message=>{message.hidden=true;});
 panel.querySelectorAll('[data-action="save-layout"],[data-action="facility-save"],[data-action="shop-save"],[data-action="shop-save-next"],[data-action="restore-object-save"]').forEach(button=>{
  button.disabled=true;
  if(!status)button.textContent='배치 확인 중';
 });
};
scene.onPlacementEnd=(id,cancelled)=>{
 if(touchTools.active)return touchTools.drop(cancelled);
 if(fieldUI.active)return fieldUI.drop(cancelled);
 if(moduleBatch){
  const target=moduleBatch.dragTarget;
  moduleBatch.dragTarget=null;
  if(!cancelled&&target)extendModuleBatch(target,true);
  return;
 }
 if(!editor||!placementChecking)return;
 placementChecking=false;
 if(!cancelled){
  const p=shopDraft?{id:shopDraft.id,...shopDraft.point}:scene.restorePreview??scene.editorItems().find(p=>p.id===id);
  if(p&&F.BambooDecor.isModule(p))positionModule(p,F.BambooDecor.snap(p,F.BambooDecor.sites(state,scene.preview)));
 }
 renderEditor();
};
function targets(){const root=$('targets');root.replaceChildren();for(const p of state.individuals.filter(p=>p.active)){const b=document.createElement('button');b.className='pet-target';b.dataset.pet=p.id;b.setAttribute('aria-label',p.name+' · '+speciesName(p)+' 선택');b.addEventListener('click',()=>scene.onSelect('pet',p.id));const label=document.createElement('span');label.className='pet-label';label.hidden=!state.settings.showName&&!state.settings.showLevel;label.textContent=[state.settings.showName?p.name:'',state.settings.showLevel?'Lv.'+F.level(p):''].filter(Boolean).join(' · ');b.append(label);root.append(b);}}
function syncGuestTarget(){
 const root=$('targets'),button=root.querySelector('[data-guest]'),pet=F.Recruitment.visible(state);
 if(button?.dataset.pet===pet?.id)return;
 button?.remove();
 if(!pet)return;
 const target=document.createElement('button');
 target.className='pet-target';target.dataset.pet=pet.id;target.dataset.guest='';
 target.setAttribute('aria-label',pet.name+' · 숲에 온 손님 선택');
 target.addEventListener('click',()=>scene.onSelect('pet',pet.id));
 root.append(target);
}
function visitGuest(){
 const v=state.recruitment.visitor;
 if(!v)return;
 if(v.debut&&v.journey.phase==='intro'){switchTab('world');focusWorld(v.pet,2.15);return;}
 if(v.origin){focusGuest(v.id);return;}
 if(v.journey.phase==='intro'){
  if(tab==='world'&&editor)endEditor();
  commit(s=>F.Recruitment.open(s),()=>switchTab('visit'));
 }else focusGuest(v.id);
}
function focusGuest(id){
 const pet=F.Recruitment.visible(state);
 if(!pet||pet.id!==id)return;
 adminOpen=false;switchTab('world');focusWorld(pet,1.5);
 scene.onSelect('pet',pet.id);
 focusedFriend=pet.id;
 const cam=scene.camera;
 cam.setBottomOcclusion(Math.min(($('select-card').offsetHeight||0)+16,cam.vh/2));
 cam.follow(pet);scene.cameraChanged();
}
function guestCard(card,v){
 const R=F.Recruitment,p=v.pet,key=v.id+'|'+v.journey.phase;
 if(card.dataset.guestKey!==key){
  card.dataset.guestKey=key;
  card.scrollTop=0;
  card.innerHTML='<div class="select-head"><img class="portrait" '+petPortraitAttrs(p)+' alt="">'
   +'<div><h2>'+escape(p.name)+'</h2><p>숲에 온 손님</p></div>'
   +'<button class="icon close" data-action="close-card" aria-label="선택 닫기">'+icon('close')+'</button></div>'
   +'<p class="sub guest-status"></p>'
   +'<section class="guest-activity" aria-labelledby="guest-activity-title" hidden><h3 id="guest-activity-title"></h3><p id="guest-activity-text"></p><div class="guest-activity-options" role="group" aria-label="살펴볼 자리"></div></section>'
   +'<div class="guest-actions">'+(v.journey.phase==='intro'&&!v.origin&&!v.debut?'<button class="primary" data-action="visit">첫인사 나누기</button>':
     v.ready?'<button class="primary" id="visit-settle" data-action="visit-settle">함께 살기</button>':'')
   +'<button class="text-button" data-action="visit-focus" data-id="'+escape(v.id)+'" hidden>자리 보기</button>'
   +'<button class="text-button" data-action="visit-defer" data-id="'+escape(v.id)+'">다음에 만나기</button></div>';
 }
 const info=v.journey.phase==='explore'?R.activityInfo(state):null;
 const activity=card.querySelector('.guest-activity'),status=card.querySelector('.guest-status');
 const choices=activity.querySelector('.guest-activity-options');
 const options=info?R.activityOptions(state):[];
 const optionKey=JSON.stringify(options.map(({id,label})=>[id,label]));
 if(choices.dataset.options!==optionKey){
  choices.dataset.options=optionKey;
  choices.innerHTML=options.map(({id,label})=>'<button class="text-button" data-action="visit-option" data-visit="'+escape(v.id)+'" data-id="'+escape(id)+'">'+escape(label)+'</button>').join('');
 }
 for(const choice of choices.children){
  const pressed=String(choice.dataset.id===info?.optionId);
  if(choice.getAttribute('aria-pressed')!==pressed)choice.setAttribute('aria-pressed',pressed);
 }
 activity.hidden=!info;
 status.hidden=!!info;
 if(info){
  updateText(activity.querySelector('h3'),info.title);
  updateText(activity.querySelector('p'),info.text);
 }
 card.querySelector('[data-action="visit-focus"]').hidden=!info?.point;
 const full=v.ready&&state.individuals.length>=50;
 updateText(status,full?'친구 기록이 가득 차서 이곳에서 기다리고 있어요.':R.status(v));
 const settle=card.querySelector('#visit-settle');
 if(settle)settle.disabled=full;
}
function closeCard(){closeOverlap();closeToday();releaseFriendFocus();delete $('select-card').dataset.guestKey;delete $('select-card').dataset.key;delete $('select-card').dataset.objectId;delete $('select-card').dataset.objectHtml;$('select-card').classList.remove('object-card');selected=null;patchSelected=null;scene.selected=null;$('select-card').hidden=true;}
function treeHistoryPhoto(id){
 const history=ForestObjectCards.treeHistory(state,id);
 if(!history)return null;
 const key=JSON.stringify(history);
 if(scene.treeHistoryCache?.key===key)return scene.treeHistoryCache;
 const canvas=document.createElement('canvas'),columns=history.frames.length;
 canvas.width=columns*272;canvas.height=222;
 const c=canvas.getContext('2d'),T=F.Trees,type=history.type;
 c.fillStyle='#f4eddf';c.fillRect(0,0,canvas.width,canvas.height);
 for(const [i,frame] of history.frames.entries()){
  const center=i*272+136,stage=frame.stage,img=stage===0?scene.assets.treeGrowth:scene.assets[type+'Seasons'];
  if(!img)return null;
  const col=F.Environment.SEASONS.indexOf(frame.season),cols=stage===0?6:2,rows=stage===0?6:2;
  const x=stage===0?col:col%2,y=stage===0?({cherry:0,zelkova:2,willow:4}[type]):Math.floor(col/2);
  const sw=img.width/cols,sh=img.height/rows;
  const image=T.visual({id,growthAge:stage===0?0:T.MATURE_AGE});
  const w=image.width*226,h=image.height*340;
  c.fillStyle='#e6dfcc';c.beginPath();c.ellipse(center,159,24+w*.20,4+h*.05,0,0,Math.PI*2);c.fill();
  c.drawImage(img,x*sw,y*sh,sw,sh,center-w*image.anchor,158-h*.96,w,h);
  c.textAlign='center';c.fillStyle='#48513a';c.font='600 15px sans-serif';c.fillText(frame.title,center,181);
  if(frame.stamp){c.font='12px sans-serif';c.fillStyle='#766c5a';c.fillText(frame.stamp,center,201);}
  if(i){c.fillStyle='#e1d9c8';c.fillRect(i*272,15,1,192);}
 }
 return scene.treeHistoryCache={key,url:canvas.toDataURL('image/png'),caption:history.name+' · 청설모가 심은 나무의 성장 기록'};
}
// Use the shop's actual artwork. Build it only when the selection changes.
function objectThumb(id){
 if(id.startsWith('sprout:')||id==='squirrel-seed')return icon('leaf');
 const f=F.Shelter.facility(state,id);
 if(f)return editThumb(F.Shelter.isRock(f)?'rock-shelter':'shelter',id);
 const entry=ForestRegionScenery.CATALOG[id];
 if(entry?.art)return editImageThumb(entry.art);
 if(F.BambooGrove.isShoot(id)||id.startsWith('bamboo-regrowth:'))return editImageThumb(ForestRegionScenery.CATALOG['lower-shoot'].art);
 if(/^(sf|mf)-/.test(id))return editThumb('bamboo-fern',id);
 if(F.Ruins.types.includes(id))return editThumb('fortress-ruin',id);
 if(id===F.World.MEADOW_RUIN.id)return editThumb('meadow-ruin',id);
 if(id.startsWith('silvergrass-'))return editThumb('silvergrass',id);
 if(F.World.streamCrossings(state).some(p=>p.id===id))return editThumb('stream-crossing',id);
 if(F.MeadowPuddles.find(state,id))return editThumb('meadow-puddle',id);
 const kind=ForestCreekNeighbors.kind(id)||editKind(id);
 if(EDIT_ART.includes(kind)||F.BambooDecor.spec(id)||F.BambooGrove.isBench(id)||F.BambooGrove.isSpring(id)||
    ForestCreekNeighbors.kind(id)||['stone-shelf','reed','bamboo-fern','stream-fall'].includes(kind))return editThumb(kind,id);
 return icon('leaf');
}
function updateObjectCard(card,id){
 const memory=F.PlaceMemories.latest(state,id);
 const clip=memory&&moments.placeClip(state,id,memory);
 const html=ForestObjectCards.render(state,id,icon('close'),clip?{...memory,clipId:clip.id}:memory,fieldUI.synergies(id));
 if(!html){closeCard();return;}
 if(card.dataset.objectId!==id){
  card.innerHTML=html;
  card.querySelector('.object-thumb').innerHTML=objectThumb(id);
  card.dataset.objectId=id;card.classList.add('object-card');card.scrollTop=0;
 }else if(card.dataset.objectHtml!==html){
  if(ForestCreekNeighbors.kind(id)===ForestCreekNeighbors.BALSAM)
   card.querySelector('.object-thumb').innerHTML=objectThumb(id);
  const fresh=document.createElement('template');fresh.innerHTML=html;
  const scroll=card.scrollTop;
  for(const next of fresh.content.querySelectorAll('[data-object-content]')){
   const current=card.querySelector('[data-object-content="'+next.dataset.objectContent+'"]');
   if(current.innerHTML!==next.innerHTML){
    const focused=current.contains(document.activeElement)&&document.activeElement.dataset.action==='place-replay';
    current.innerHTML=next.innerHTML;
    if(focused)(current.querySelector('[data-action="place-replay"]')||card.querySelector('[data-action="close-card"]'))?.focus({preventScroll:true});
   }
  }
  const actions=card.querySelector('.object-actions'),nextActions=fresh.content.querySelector('.object-actions');
  const buttons=[...actions.children],nextButtons=[...nextActions.children];
  if(buttons.length!==nextButtons.length||buttons.some((button,i)=>button.dataset.action!==nextButtons[i].dataset.action||button.dataset.friend!==nextButtons[i].dataset.friend)){
   actions.replaceChildren(...nextButtons);
  }else for(const [i,button] of buttons.entries()){
   const next=nextButtons[i];
   if(button.textContent!==next.textContent)button.textContent=next.textContent;
   if(button.disabled!==next.disabled)button.disabled=next.disabled;
  }
  if(actions.hidden!==nextActions.hidden)actions.hidden=nextActions.hidden;
  card.scrollTop=scroll;
 }
 card.dataset.objectHtml=html;
 const treeImage=card.querySelector('[data-tree-history-image]');
 if(treeImage){
  const photo=treeHistoryPhoto(id);
  if(photo&&treeImage.src!==photo.url)treeImage.src=photo.url;
  treeImage.hidden=!photo;
 }
}
function previewObjectUpgrade(id){try{const next=F.Objects.planUpgrade(state,id),u=F.Objects.upgradeStatus(state,id);dialog('자리를 넓힐까요?','보유량 '+u.capacity+' → '+u.nextCapacity+'. 지금 남아 있는 양은 그대로이고 비용은 없어요.',[{label:'취소',fn:closeDialog},{label:'넓히기',fn:()=>commit(s=>{F.Objects.upgrade(s,id);F.event(s,'object-upgrade','자리를 넓혔어요.',{object:id});},()=>{closeDialog();showCard();})}]);scene.objectExpansionPreview={id,scale:F.Objects.scale(next,id)};}catch(e){notice(e.message);}}
function hangoutRow(p){
 return '<div class="friend-hangout" data-friend-hangout hidden><span><small>단골 자리</small><strong data-hangout-name></strong></span>'+
  '<button class="text-button" type="button" data-action="hangout-focus" data-id="'+escape(p.id)+'" hidden>자리 보기</button></div>';
}
function refreshHangout(container,p){
 const row=container.querySelector('[data-friend-hangout]'),place=F.Hangouts.info(state,p);
 row.hidden=!place?.name;
 if(place?.name){
  updateText(row.querySelector('[data-hangout-name]'),place.name);
  row.querySelector('[data-action="hangout-focus"]').hidden=!hangoutPoint(place);
 }
}
function hangoutPoint(place){
 const point=place?.point;
 return place?.available&&Number.isFinite(point?.x)&&Number.isFinite(point?.y)?point:null;
}
function showCard(){if(editor)return;updateToday();const card=$('select-card');if(!selected&&!patchSelected){card.hidden=true;return;}card.hidden=false;
 const guest=state.recruitment.visitor;
 if(selected&&guest?.id===selected){guestCard(card,guest);return;}
 delete card.dataset.guestKey;
 if(selected){
  card.classList.remove('object-card');delete card.dataset.objectId;delete card.dataset.objectHtml;
  const p=state.individuals.find(x=>x.id===selected);
  if(!p){closeCard();return;}
  const key=p.id+'|'+p.name+'|'+state.settings.showState;
  let activity=actionReason(p);
  if(scene.followFrame&&p.id===focusedFriend&&!p.motion?.sky){
   if(p.motion?.hangout&&p.motion.tick===state.worldTick&&p.motion.hangout===p.hangout?.favorite)
    activity=p.motion.distance?'단골 자리로 앞장서서 걸어가요.':F.Hangouts.info(state,p).label;
   else if(!pointed&&scene.phase<pointHintUntil)activity='산책할 때 가까운 빈 땅을 톡 눌러 보세요.';
   else if(pointed?.response==='look'&&scene.phase-pointed.at<1.6)activity='가리킨 곳을 바라봐요.';
   else if(pointed?.response==='walk'&&p.stroll?.x===pointed.point.x&&p.stroll.y===pointed.point.y)
    activity=p.stroll.arrivedAt==null?'가리킨 곳으로 걸어가요.':'가리킨 곳을 둘러봐요.';
  }
  if(card.dataset.key===key){
   card.querySelector('.badge').textContent='Lv.'+F.level(p);
   card.querySelector('.select-head p').textContent=activity+leafNote(p);
   refreshStats(card,p);
  }else{
   card.dataset.key=key;
   card.innerHTML='<div class="select-head follow-head"><img class="portrait" '+petPortraitAttrs(p)+' alt="">'+
    '<div class="follow-title"><h2><span class="follow-name">'+escape(p.name)+'</span> <span class="badge">Lv.'+F.level(p)+'</span></h2>'+
    '<p>'+escape(activity)+escape(leafNote(p))+'</p></div><div class="follow-actions">'+
    '<button class="follow-toggle" data-action="follow-friend" aria-pressed="false" aria-label="따라보기">'+
    '<span class="follow-content"><span class="follow-target" aria-hidden="true"></span><span class="follow-text">따라보기</span></span></button>'+
    '<button class="icon close" data-action="close-card" aria-label="선택 닫기">'+icon('close')+'</button></div></div>'+
    '<div class="friend-travel" hidden><small role="status" hidden></small><button class="secondary" data-action="friend-destination" hidden></button><button class="secondary" data-action="friend-favorite" hidden></button></div>'+
    (state.settings.showState?stats(p):'<p class="sub">상태 수치는 설정에서 다시 켤 수 있어요.</p>')+
    hangoutRow(p)+'<div class="button-pair"><button class="secondary" data-action="move-pet" data-id="'+escape(p.id)+'">옮기기</button>'+
    '<button class="primary" data-action="detail" data-id="'+escape(p.id)+'">자세히 보기</button></div>';
  }
  const travel=F.friendTravelInfo(state,p),favorite=F.Objects.regionalFavorite(state,p);
  const row=card.querySelector('.friend-travel'),note=row.querySelector('small');
  const destination=row.querySelector('[data-action="friend-destination"]'),regular=row.querySelector('[data-action="friend-favorite"]');
  row.hidden=!travel&&!favorite;
  note.hidden=!travel?.note;
  if(travel?.note)updateText(note,travel.note);
  destination.hidden=!travel?.point;
  if(travel?.point)updateText(destination,travel.label+' 위치 보기');
  regular.hidden=!favorite;
  if(favorite)updateText(regular,'단골 자리 · '+favorite.label);
  refreshHangout(card,p);
  syncFollowButton(card);
 }else {delete card.dataset.key;if(patchSelected==='shelter')patchSelected='shelter-0';updateObjectCard(card,patchSelected);}
}

// 1.2.6 (user: "슬라이드가 있는 카드 혹은 창에서 슬라이드를 넘겨 특정 항목 고르면 다시 슬라이드가 원상복구되는 오류 싹 다"): choosing an item
// rebuilds that card or page, and every sideways slide row in it (chips, tabs, portraits, cards) came back scrolled to the start. Each
// slide's sideways position is remembered by where it sits on the screen (tab + the chain of ids/classes up to it) and put back as soon
// as the rebuilt row is in the page, before it is drawn. Changing tab starts fresh.
const slides=new Map(),slideSel=new Set(),slideCls=n=>typeof n.className==='string'?n.className.trim().split(/\s+/).filter(c=>c&&!['on','go','active','selected','sel','show','open'].includes(c)):[];
function slideKey(el){let k='',n=el;while(n&&n!==document.body){if(n.id){k='#'+n.id+k;break;}const c=slideCls(n),par=n.parentElement,i=par?[...par.children].filter(x=>x.tagName===n.tagName&&slideCls(x).join('.')===c.join('.')).indexOf(n):0;k='>'+n.tagName+(c.length?'.'+c.join('.'):'')+':'+i+k;n=par;}return tab+'|'+k;}
document.addEventListener('scroll',e=>{const el=e.target;if(!(el instanceof Element)||el.scrollWidth<=el.clientWidth+1)return;slides.set(slideKey(el),el.scrollLeft);const c=slideCls(el);slideSel.add(el.tagName.toLowerCase()+(c.length?'.'+c.map(x=>CSS.escape(x)).join('.'):''));},true);
new MutationObserver(ms=>{if(!slides.size)return;const sel=[...slideSel].join(',');for(const m of ms)for(const nd of m.addedNodes){if(!(nd instanceof Element))continue;for(const el of [...(nd.matches(sel)?[nd]:[]),...nd.querySelectorAll(sel)]){const v=slides.get(slideKey(el));if(v!=null&&el.scrollLeft!==v&&el.scrollWidth>el.clientWidth+1)el.scrollLeft=v;}}}).observe(document.body,{childList:true,subtree:true});
const menuMotion=globalThis.ForestMenuMotion?.(document,()=>state.settings.reducedMotion);
function switchTab(next){
 if(scene.forestView)setForestView(false);
 closeWorldTools();
 forestSigns.clear();
 if($('area-friends'))dismissAreaFriends();
 if(next!=='detail')areaReturn=null;
 if(editor)touchTools.close();
 const oldMenu=editor?'decorate':tab;scene.firstMorning=null;scene.streamPreview?.cancel(false);closeSeasonShot();closeWallFrame();if(next!==tab){scene.silenceDialogue();liveHabitats.observe(state,0,null);habitatTraces.pause();}if(tab==='visit'&&next!=='visit'){if(state.recruitment.visitor?.open&&!commit(s=>F.Recruitment.close(s)))return;clearTimeout(visitTimer);visitReaction=null;}stopMotionPreview();if(tab==='album'&&next!=='album')releaseAlbum();if(next!==tab){slides.clear();slideSel.clear();pageView='';}setTimeout(()=>renderAdmin(),0);editorReturn=null;clearPlacement();scene.camera.setBottomOcclusion(0);$('world').classList.remove('editing-layout');carry.cancel();audio.cancelShots();scene.silentTick=scene.sunlightSeen=state.worldTick;scene.sunlightPulse=null;gainMark.hidden=true;$('sunlight-balance').setAttribute('aria-expanded','false');if(editor){editor=false;scene.editing=false;scene.preview={};$('editor').hidden=true;$('targets').hidden=false;}tab=next;$('shell').classList.toggle('settings-open',next==='settings');$('shell').classList.toggle('dex-open',next==='dex');closeCard();$('world').hidden=next!=='world';$('page').hidden=next==='world';scene.paused=next!=='world'||!foreground;$('nav').querySelectorAll('button').forEach(b=>{const active=b.dataset.tab===(next==='detail'?returnPage:next);b.classList.toggle('active',active);if(active)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});if(next==='world'){scene.measure();targets();}else renderPage();menuMotion?.move(oldMenu,next);}
// 1.2.6: choosing an item on a page (a climate card low in 설정, a friend's switch in 자세히 보기, a 도감 entry) rebuilt the page and
// sent it back to the top. The same view keeps its scroll; a different tab, 도감 tab or friend starts at the top.
let pageView='';function renderPage(){const page=$('page'),view=tab+'|'+(tab==='settings'?settingsSection:'')+'|'+(tab==='dex'?dex+'|'+(dex==='neighbors'?dexRegion??'':''):'')+'|'+(tab==='friends'?kin:'')+'|'+(tab==='detail'?selected:''),keep=view===pageView?page.scrollTop:0;renderPageNow();pageView=view;page.scrollTop=keep;}
function renderPageNow(){const page=$('page'),p=state.individuals[0];
 page.classList.remove('st');page.classList.toggle('fieldbook',tab==='dex');page.classList.toggle('friend-detail-page',tab==='detail');
 if(tab==='visit'){renderVisit();return;}
 if(tab==='album'){renderAlbum(page);return;}
 if(tab==='friends'){const seatsOpen=page.querySelector('.family-seats')?.open;
  const kinChips='<div class="chips">'+[['friends','친구 목록'],['kin','가계도'],['spores','포자 보관함']].map(([key,label])=>'<button class="chip '+(key===kin?'active':'')+'" data-kin="'+key+'">'+label+'</button>').join('')+'</div>';
  if(kin==='spores'){page.innerHTML='<h2>친구들</h2>'+kinChips+journal.spores();return;}
  if(kin==='kin'){page.innerHTML='<h2>친구들</h2>'+kinChips+journal.family(kinHtml());journal.focusNode();return;}
  /* 1.3.164: 포자가 잘 돌게 되자 2세가 30게임일에 열세 마리까지 대기 목록에 쌓였다. 맞이하는 길은
     친구 자세히 보기 안의 버튼 하나뿐이라 목록 → 열기 → 누르기 → 돌아가기를 열세 번 되풀이해야 했다.
     정원 친구와 기다리는 친구를 나누고, 기다리는 줄에서 바로 들인다. */
  const inGarden=state.individuals.filter(x=>x.active),sprouts=state.individuals.filter(x=>!x.active&&x.sprout),waiting=state.individuals.filter(x=>!x.active&&!x.sprout);
  const kinWaiting=waiting.filter(x=>(x.generation||1)>1).length;
  const friendCard=(x,wait)=>{const body=friendPortraitHtml(x)+'<div><h3>'+(x.favorite?'★ ':'')+escape(x.name)+'</h3><p>'+speciesName(x)+(x.birthEdition?' · '+Editions.catalog[x.birthEdition][0]:'')+(x.adminMade?' · 관리자':'')+(x.parentId?' · '+x.generation+'세':'')+' · <span data-friend-level>Lv.'+F.level(x)+'</span></p><p class="sub" data-activity-for="'+escape(x.id)+'">'+escape(actionReason(x))+'</p></div>';
   return wait?'<div class="friend-card waiting"><button class="card-main" data-action="detail" data-id="'+escape(x.id)+'">'+body+'</button><button class="adopt" data-action="adopt" data-id="'+escape(x.id)+'">정원에<br>들이기</button></div>'
    :'<button class="friend-card" data-action="detail" data-id="'+escape(x.id)+'">'+body+'</button>';};
  page.innerHTML='<h2>함께 지내는 친구</h2><p class="sub">각자의 속도로, 같은 정원에서.</p>'+kinChips
   +(choosingGuest()?guestChoice():'')
   +familySeatsHtml()
   +inGarden.map(x=>friendCard(x,false)).join('')
   +(sprouts.length?'<div class="section-title"><span>자라는 새싹</span><span class="badge">'+sprouts.length+'</span></div>'
     +'<p class="sub">새싹은 때가 되면 스스로 걸어 나와 식구가 돼요.</p>'+sprouts.map(x=>friendCard(x,false)).join(''):'')
   +(waiting.length?'<div class="section-title"><span>기다리는 친구</span><span class="badge">'+waiting.length+'명</span></div>'
     +(kinWaiting?'<p class="sub">포자에서 자란 친구 '+kinWaiting+'명이 기다려요.</p><button class="secondary" data-action="adopt-all">모두 맞이하기</button>':'')
     +waiting.map(x=>friendCard(x,true)).join(''):'')
   +sendList([...inGarden,...waiting])+(choosingGuest()?'':recruitmentPanel());
  if(seatsOpen)page.querySelector('.family-seats').open=true;
  page.querySelectorAll('img[data-friend-species]').forEach(fitFriendPortrait);
 }
 else if(tab==='detail'){const x=state.individuals.find(x=>x.id===selected)||p;page.innerHTML='<button class="text-button" data-action="detail-back">‹ 돌아가기</button><div class="detail-hero"><img '+petPortraitAttrs(x)+' alt="'+speciesName(x)+'"><h2>'+escape(x.name)+' <span class="badge" data-detail-level>Lv.'+F.level(x)+'</span></h2><p class="sub">'+speciesName(x)+' · '+F.SPECIES.find(z=>z[0]===x.species)[3]+'</p></div><div class="panel"><p data-activity-for="'+escape(x.id)+'">'+escape(actionReason(x))+'</p>'+stats(x)+'<div class="data-grid"><div><small>성장 경험</small><strong data-detail-xp>'+x.xp+' XP</strong></div><div><small>좋아하는 볕</small><strong>'+window.ForestTraits.ofPet(x).light.join('~')+'</strong></div></div>'+hangoutRow(x)+'</div>'+'<div id="spore-detail">'+sporeDetails(x)+'</div>'+coatHtml(x)+hexHtml(x)+skillHtml(x)+traitHtml(x.species,x)+walkHabitHtml(x)+'<p class="sub">낮에 볕을 받아 광합성을 하면 물을 조금 쓰고 기운과 성장 경험을 얻어요. 좋아하는 밝기에서 가장 잘 자라요. 한곳에 머물러 광합성하면 꾸미기에 쓸 햇볕도 모여요.</p><button class="secondary" data-action="rename">별명 바꾸기</button>'+(x.sprout?'':'<button class="secondary" data-action="roster" data-id="'+escape(x.id)+'">'+(x.active?'대기로 옮기기':'정원에 들이기')+'</button>')+'<button class="primary" data-action="find-pet">정원에서 보기</button>';}
 else if(tab==='dex'){
  let heading,content;
  if(dex==='species'){
   const species=dexSpecies(),owned=new Set(Editions.all(state).filter(p=>!p.adminMade).map(p=>p.species));
   heading=dexHeading('함께한 친구',species.filter(([id])=>owned.has(id)).length,species.length);
   content=dexSpeciesGrid();
  }else if(dex==='neighbors'){
   dexRegions=neighborRegions();dexNames=neighborNameIndex(dexRegions);dexArt=neighborArtIndex(dexRegions);
   const all=dexRegions.flatMap(r=>r.species),here=dexRegions.find(r=>r.region===dexRegion&&r.open);
   heading=dexHeading('만난 이웃',countSeen(all),all.length);
   content=here?dexRegionPage(here):dexRegionIndex(dexRegions);
  }else ({heading,content}=regionCards());
  const tabs=[['species','식물 친구'],['neighbors','작은 이웃'],['regions','지역 발견']];
  page.innerHTML='<div class="book-top">'+heading+'<div class="book-tabs">'+tabs.map(([key,label])=>
   '<button aria-pressed="'+(key===dex)+'" data-dex="'+key+'">'+label+'</button>').join('')+'</div></div><div class="book-body">'+content+'</div>';
  if(dex==='neighbors'){guideMemo={};updateNeighborSightings();}
 }
 else if(tab==='settings')settingsPage(page);
 if(tab==='friends'){
  page.querySelector('.section-title').insertAdjacentHTML('beforebegin','<aside id="waiting-guest" class="waiting-guest" hidden><p></p><button class="primary" data-action="visit">만나러 가기</button></aside>');
  page.querySelector('.section-title').insertAdjacentHTML('beforebegin','<section id="waiting-friend" class="waiting-friend" hidden aria-labelledby="waiting-friend-title">'
   +'<h3 id="waiting-friend-title">기다리는 친구</h3><strong id="waiting-friend-name"></strong><p id="waiting-friend-status" tabindex="-1" aria-live="polite"></p>'
   +'<div class="waiting-friend-actions">'
   +(storySession?.start==='habitat'?'<button class="text-button" data-action="story-prepare" hidden></button>':'')
   +'<button class="text-button" data-action="visit-place" hidden></button>'
   +'<button class="text-button" data-action="waiting-cancel">기다리기 취소</button></div></section>');
  page.querySelector('.section-title').insertAdjacentHTML('beforebegin','<section id="visit-history" hidden aria-labelledby="visit-history-title"><h3 id="visit-history-title">다녀간 친구</h3><ul class="visit-history-list"></ul></section>');
  updateWaitingGuest();updateWaitingFriends();updateVisitHistory();
 }
 fitArt(page);
 if(tab==='detail'){
  $('spore-detail').insertAdjacentHTML('beforebegin','<section id="friend-relationship" class="panel friend-relationship"><h3>함께 지내는 친구</h3><p class="sub" data-bond-empty>아직 친밀도가 쌓인 친구가 없어요.</p><ul class="bond-list" hidden></ul></section>');
  const friend=state.individuals.find(x=>x.id===selected)||p;
  refreshHangout(page,friend);
  updateFriendRelationship(friend);
 }
}
const countSeen=entries=>entries.filter(entry=>entry.met).length;
function forestNeighbors(){
 const seen=state.objects?.creatures?.seen||{},skillSeen=state.skills?.seen;
 const entries=[
  ['돌돌이','pillbug','Armadillidium vulgare · 육상 등각류(갑각류)','촉촉한 바위틈에 쉬러 와요. 친구가 가까이 오면 공처럼 몸을 말아요.',!!state.discoveries.neighbor],
  ['짐꾼개미','ant-body','개미 · 곤충','리들리 곁에 둥지를 틀고, 낮에 둘레의 낙엽을 물어 날라요. 밤이나 궂은 날에는 둥지에서 쉬어요.',!!seen.ant],
  ['톡토기','springtail-rest','Collembola · 톡토기류','촉촉한 낙엽더미에 모여 낙엽이 흙이 되는 걸 도와요. 엘리시가 가까이 있으면 더 잘 찾아와요.',!!seen.springtail],
  ['잎응애','spidermite','Tetranychus 계열 · 진드기류','덥고 마른 잎에 자리를 잡아요. 잎이 촉촉해지거나 친구가 잎을 정돈하면 줄어요.',!!seen.mite],
  ['잎지기','predatory-mite','Phytoseiulus persimilis · 진드기류','잎응애가 있는 촉촉한 잎을 찾아와 잡아먹어요. 먹이가 없으면 떠나요.',!!seen.keeper],
  ['뿌리날파리','root-gnat','Bradysia 계열 · 곤충','젖어서 썩어 가는 낙엽에 알을 낳아요. 낙엽이 마르면 줄어요.',!!seen.gnat],
  ['흙지기','soil-mite','Stratiolaelaps scimitus · 진드기류','물이 빠진 촉촉한 흙에서 뿌리날파리의 알과 유충을 먹어요.',!!seen.soilmite],
  ['쏙쏙이','rove-beetle','Dalotia coriaria · 반날개(곤충)','젖은 낙엽에서 뿌리날파리 유충을 찾아요. 가끔 바위 뒤로 쏙 숨어요.',!!seen.rove],
  ['솜깍지','mealybug','알주머니형 깍지벌레 · 곤충','따뜻한 잎 사이에 붙어요. 많아지면 알주머니와 달콤한 감로를 남겨요.',!!seen.mealy],
  ['점박이','ladybird','Cryptolaemus montrouzieri · 곤충','솜깍지가 많아지면 찾아와요. 유충이 솜깍지를 먹어요.',!!seen.lady],
  ['작은 거미','mending-spider','거미류','디코가 찢어진 잎을 수선할 때 나와요. 가는 거미줄로 찢어진 데를 꿰매요.',skillSeen?.mendingSpider!=null||skillSeen?.dico!=null]
 ];
 return entries.map(([name,pic,classification,description,met])=>({
  kind:pic,name,description,met,classification,picture:ForestCreatureArt.portrait(pic),frames:ForestCreatureArt.portraitFrames(pic)
 }));
}
function lakeNeighbors(){
 const seen=state.world?.lake?.seen||{};
 const entries=[
  ['소금쟁이','strider','긴 다리로 물 위를 미끄러지듯 맴돌아요. 큰비와 강풍에는 숨어요.',['strider']],
  ['물달팽이','snail','물가를 기어 다니다가 시든 수련을 먹어요.',['snail']],
  ['개구리','frog','봄 물가의 알이 올챙이를 거쳐 개구리가 돼요. 수련 잎이나 갈대 사이에 앉아 있어요.',['eggs','tadpole','frog']],
  ['잠자리','dragonfly','여름 아침 부들 줄기에서 애벌레가 날아올라요. 물가를 돌며 모기를 낚아채요.',['nymph','dragonfly']],
  ['물방개','beetle','여름 물속을 천천히 헤엄쳐요.',['beetle']],
  ['송사리','medaka','여름 물 위를 작은 떼로 헤엄쳐요. 큰 물고기가 오면 흩어졌다 다시 모여요.',['medaka']],
  ['장구벌레','larva','잔잔한 여름 얕은 물가에 모여요. 살아남으면 번데기를 거쳐 모기가 돼요.',['larva','pupa','mosquito']]
 ];
 return [...entries.map(([name,pic,description,kinds])=>({
  kind:pic,name,description,met:kinds.some(kind=>seen[kind]!=null),picture:'assets/forest/lake/life-'+pic+'.png',frames:6
 })),{
  kind:'lake-fireflies',name:'반딧불이',description:'맑고 바람이 잔잔한 여름밤, 호숫가에서 작은 빛을 반짝여요.',
  met:!!state.discoveries['lake-fireflies'],picture:'assets/forest/creatures/firefly.png',frames:6
 },
 observedNeighbor('lake-carp','잉어','호수를 넓게 헤엄치며 바닥의 먹이를 찾아요. 잔잔한 날에는 수면 밖으로 뛰어올라요.','assets/forest/lake/life-carp.png',12),
 observedNeighbor('lake-catfish','메기','낮에는 갈대 가까운 물밑에서 쉬고, 밤에 호수 안쪽을 돌아다녀요.','assets/forest/lake/life-catfish.png',12),
 observedNeighbor('shore-bird','작은 새','바람이 잔잔한 아침이면 호숫가에 내려앉아 물을 마셔요. 가끔 얕은 물에서 날개를 적셔요.','assets/forest/creatures/shore-bird.png')];
}
function meadowNeighbors(){
 return [
  observedNeighbor('meadow-cricket','귀뚜라미','잔잔한 가을 저녁과 밤, 빈터의 풀 곁에서 잠깐 울어요.','assets/forest/creatures/cricket.png',6),
  observedNeighbor('meadow-butterfly','나비','봄에 애벌레와 번데기를 볼 수 있어요. 자란 나비는 잔잔한 봄여름 빈터를 찾아와요.','assets/forest/creatures/butterfly.png',6),
  ...Object.entries(ForestSouthNeighbors.SPECIES).map(([kind,entry])=>
   observedNeighbor(ForestSouthNeighbors.sightingId(kind),entry.name,entry.guide,ForestSouthNeighbors.imagePath(kind),6))
 ];
}
const creekTrailButton='<button class="secondary" data-action="find-creek-trail">남쪽 숲의 길 찾기</button>';
function windMeadowNeighbors(){
 const catalog={...F.MeadowGobi.CATALOG,...ForestWindMeadowLife.CATALOG};
 return Object.entries(catalog).map(([id,entry])=>
  ({...observedNeighbor(id,entry.name,entry.guide,entry.art),classification:entry.classification}));
}
function lowerNeighbors(){
 const catalog=globalThis.ForestBambooLife?.CATALOG||{};
 return Object.entries(catalog).map(([id,entry])=>
  ({...observedNeighbor(id,entry.name,entry.guide,entry.art,id==='lower-stick-insect'?6:1),classification:entry.classification}));
}
function creekGroups(){
 if(!F.World.STREAM_ENABLED&&!F.World.guidedRegions(state))return null;
 const creek=globalThis.ForestCreekNeighbors;
 const list=defs=>Object.entries(defs).map(([id,data])=>observedNeighbor(id,data.name,data.guide,creek.artPath(id)));
 return {region:'creek',name:'시냇가',open:F.World.streamPreviewOpen(state),
  species:list(creek.SPECIES),
  trail:F.World.creekDiscoverable(state),
  locked:F.World.creekDiscoverable(state)?F.regionUnlock(state,'creek').waiting||'남쪽 숲 끝에서 들리는 물소리를 따라가 보세요.':'남쪽 숲이 열리면 시냇가로 이어지는 길을 찾을 수 있어요.'};
}
// 도감 '작은 이웃'은 지역 하나를 한 줄로 보여 주고, 누르면 그 지역만 펼친다.
// 아직 못 연 지역은 줄 하나로 왜 못 가는지만 말한다(열리지 않은 지역의 카드는 그리지 않는다).
function neighborRegions(){
 const W=F.World,creek=creekGroups();
 return [
  {region:'forest',name:'이끼의 숲',open:true,species:forestNeighbors()},
  {region:'lower',name:W.REGION_NAMES.lower,open:W.areaOpen(state,'lower'),species:lowerNeighbors(),
   locked:'이끼의 숲 북쪽에서 대숲 샛길을 열면 만날 수 있어요.'},
  {region:'lakeshore',name:'동쪽 호수',open:W.lakeOpen(state),species:lakeNeighbors(),
   locked:'숲 동쪽 물가가 열리면 만날 수 있어요.'},
  {region:'south',name:'남쪽 숲',open:W.southOpen(state),species:meadowNeighbors(),
   locked:'첫 여름이 지나면 햇볕으로 남쪽 숲길을 열 수 있어요.'},
  {region:'north',name:'북쪽 숲길',open:W.areaOpen(state,'north'),species:[],
   note:'이끼의 숲에서 대숲 쪽으로 이어지는 길이에요. 여기서 만난 이웃이 기록돼요.',
   locked:'그늘 대숲을 열면 이 길이 이어져요.'},
  ...(creek?[creek]:[]),
  {region:'meadow',name:'바람들판',open:W.areaOpen(state,'meadow'),species:windMeadowNeighbors(),
   locked:'시냇가를 지나 바람들판이 열리면 만날 수 있어요.'}
 ];
}
const neighborArtIndex=regions=>Object.fromEntries(regions.flatMap(r=>
 r.species.map(entry=>[entry.kind,{picture:entry.picture,frames:entry.frames}])));
const neighborNameIndex=regions=>Object.fromEntries([
 ...regions.flatMap(r=>r.species.map(entry=>[entry.kind,entry.name])),
 ...Object.entries(ForestRegionScenery.CATALOG).map(([id,entry])=>[id,entry.name])]);
const regionTally=r=>r.species.length?'만난 이웃 '+countSeen(r.species)+' / '+r.species.length:r.note??'';
const habitatArt={
 forest:'forest.webp',lower:'bamboo-grove/terrain/Bamboo-Grove-02-Clearing.webp',lakeshore:'lakeshore.webp',
 south:'south.webp',creek:'creek.webp',meadow:'meadow.webp'
};
function habitatStyle(id){
 const position={forest:'94% 50%',lakeshore:'0% 50%',lower:'50% 62%'}[id]||'50% 50%';
 return 'background-image:url(assets/forest/regions/'+habitatArt[id]+');background-position:'+position;
}
function dexRegionIndex(regions){
 return '<section id="dex-live" class="dex-live" hidden></section><h3 class="book-caption">지역별 이웃</h3>'
  +regions.map(r=>r.open
   ?'<button class="dex-region" data-dex-region="'+r.region+'">'+
    (habitatArt[r.region]?'<span class="habitat-thumb" style="'+habitatStyle(r.region)+'"></span>':'<span class="habitat-thumb path">'+icon('leaf')+'</span>')+
    '<span><strong>'+escape(r.name)+'</strong><small>'+escape(regionTally(r))+'</small></span>'+icon('arrow')+'</button>'
   :'<div class="dex-region unmet"><span><strong>'+escape(r.name)+'</strong><small>'+escape(r.locked)+'</small></span></div>'
    +(r.trail?creekTrailButton:'')).join('');
}
function dexRegionPage(r){
 return '<div class="neighbor-title"><button data-action="dex-region-back" aria-label="지역 목록으로 돌아가기">'+icon('back')+'지역 목록</button>'+
  '<h3>'+escape(r.name)+'</h3>'+(r.species.length?'<span>'+escape(regionTally(r))+'</span>':'')+'</div>'+
  (r.species.length?'<div class="neighbor-grid">'+r.species.map(entry=>neighborCard(entry,r.region)).join('')+'</div>':'<p>'+escape(r.note||'')+'</p>')+
  visitorList(r)+(r.region==='creek'?'<button class="secondary" data-action="show-creek">시냇가 둘러보기</button>':'');
}
function toggleNeighbor(tile){
 const grid=tile.closest('.neighbor-grid'),open=tile.getAttribute('aria-expanded')!=='true';
 const old=grid.querySelector('[aria-expanded=true]');
 if(old){
  old.setAttribute('aria-expanded','false');
  $(old.getAttribute('aria-controls')).hidden=true;
 }
 if(!open){tile.focus({preventScroll:true});return;}
 const info=$(tile.getAttribute('aria-controls'));
 const cards=[...grid.querySelectorAll('[data-neighbor-tile]')],index=cards.indexOf(tile);
 for(const [i,card] of cards.entries())card.style.order=Math.floor(i/3)*2;
 info.style.order=Math.floor(index/3)*2+1;
 tile.setAttribute('aria-expanded','true');info.hidden=false;
 info.scrollIntoView?.({block:'nearest'});
}
let regionReturn=0;
function backToRegions(){
 const previous=dexRegion;dexRegion=null;renderPage();
 $('page').scrollTop=regionReturn;
 $('page').querySelector('[data-dex-region="'+previous+'"]')?.focus({preventScroll:true});
}
function observationRows(region){
 return (region==='creek'?state.world.creekObservations:state.world.neighborObservations?.[region])??{};
}
/* 1.3.101 (user: "도감에서 관찰수첩은 밑에 케릭터 카드랑 합쳐져서 표현되었으면"): 관찰 기록을 따로 모아 두면
   같은 이름이 두 번 나오고 대부분 '아직 관찰 기록이 없어요' 줄만 쌓인다. 이제 그 이웃 카드 안에 들어가고,
   기록이 없으면 줄도 없다. */
function observationLines(region,kind,name){
 const row=observationRows(region)[kind];
 if(!row)return '';
 const link=(visit,caption,first)=>{
  const label=escape(ForestToday.observationLabel(visit));
  return '<button type="button" data-action="neighbor-observation" data-region="'+region+'" data-id="'+kind+'"'+
   (first?' data-first="true"':'')+' aria-label="'+escape(name)+' '+caption+' 자리 보기 · '+label+'">'+
   '<span><b>'+caption+'</b><small>'+label+'</small></span>'+icon('arrow')+'</button>';
 };
 const earlier=row.first&&row.first.tick!==row.tick;
 return '<div class="nb-log">'+(earlier?link(row.first,'첫 관찰',true):'')
  +link(row,earlier?'마지막 관찰':'첫 관찰',false)+'</div>';
}
// 이 지역에서 봤지만 카드는 다른 지역에 있는 이웃은 한 줄로 남긴다.
function visitorList(r){
 const listed=new Set(r.species.map(entry=>entry.kind));
 const rows=Object.keys(observationRows(r.region)).filter(id=>!listed.has(id)&&dexNames[id]);
 if(!rows.length)return '';
 return '<h4 class="dex-visitors">여기서 본 다른 이웃</h4>'
  +rows.map(id=>'<div class="panel nb-visitor"><strong>'+escape(dexNames[id])+'</strong>'
   +observationLines(r.region,id,dexNames[id])+'</div>').join('');
}
function observedNeighbor(kind,name,description,picture,frames){
 return {kind,name,description,picture,frames,met:!!state.discoveries[kind]};
}
const neighborStages={
 frog:[['알','lake/life-eggs.png'],['올챙이','lake/life-tadpole.png',6],['개구리','lake/life-frog.png',6]],
 dragonfly:[['애벌레','lake/life-nymph.png',6],['잠자리','lake/life-dragonfly.png',6]],
 larva:[['장구벌레','lake/life-larva.png',6],['번데기','lake/life-pupa.png',6],['모기','lake/life-mosquito.png',6]],
 'meadow-butterfly':[['애벌레','creatures/butterfly-larva.png'],['번데기','creatures/butterfly-chrysalis.png'],['나비','creatures/butterfly.png',6]]
};
function neighborArt(picture,label,frames){
 return '<img src="'+picture+'" data-fit="'+picture+'"'
  +(frames?' data-frames="'+frames+'" style="object-fit:cover;object-position:0 50%"':'')+' alt="'+label+'">';
}
function neighborCard({kind,name,description,met,picture,frames,classification,unseenLabel='아직 못 만났어요'},region='forest'){
 const stages=met&&neighborStages[kind];
 return '<div class="neighbour-entry'+(met?'':' unmet')+'">'+
  '<button class="neighbor-tile" data-action="neighbor-info" data-neighbor-tile="'+kind+'" aria-expanded="false" aria-controls="note-'+kind+'" aria-label="'+escape(name+(met?'':' · '+unseenLabel))+'">'+
  neighborArt(picture,met?name:'아직 못 만난 이웃',frames)+'<strong>'+escape(name)+'</strong></button>'+
  '<section class="neighbor-note" hidden id="note-'+kind+'" aria-label="'+escape(name)+' 상세">'+
  '<div class="note-heading"><h3>'+escape(name)+'</h3>'+(met?'':'<small>'+escape(unseenLabel)+'</small>')+
  '<button data-action="neighbor-close" aria-label="상세 닫기">'+icon('close')+'</button></div>'+
  '<p>'+escape(description)+'</p>'+(classification?'<p class="sub">'+escape(classification)+' · 도감 그림은 확대 표현이에요.</p>':'')
  +(stages?'<ol class="neighbor-stages" aria-label="성장 단계">'+stages.map(([label,file,frames])=>
   '<li>'+neighborArt('assets/forest/'+file,'',frames)+'<span>'+label+'</span></li>').join('')+'</ol>':'')
  +observationLines(region,kind,name)
  +'<div data-observation-guide="'+kind+'" data-region="'+region+'" data-name="'+escape(name)+'">'
  +'<div class="neighbor-sighting" data-neighbor-sighting="'+kind+'" hidden><p></p>'
  +'<button class="secondary" data-action="show-neighbor" data-id="'+kind+'" aria-label="'+escape(name)+' 지금 보러 가기">지금 보러 가기</button></div>'
  +'<div class="neighbor-sighting neighbor-availability" hidden><p></p>'
  +'<button class="secondary" data-action="show-observation-area" data-id="'+kind+'" hidden></button></div>'
  +'</div></section></div>';
}
let guideMemo={},dexRegions=[],dexNames={},dexArt={};
const sceneryOpen=new Set();
const liveObservationGuide=()=>ForestObservationGuide.live(state,F,guideMemo);
let liveExpanded=false;
function syncLiveExpansion(box){
 const button=box.querySelector('[data-action=live-expand]');
 box.classList.toggle('expanded',liveExpanded);
 button.setAttribute('aria-expanded',String(liveExpanded));
 updateText(button,liveExpanded?'접기':'모두 보기');
}
function refreshLiveStrip(sightings){
 const box=$('dex-live');if(!box)return;
 // 1.3.101 (user: "지금 보이는 이웃에서 해당 이웃 그래픽도 보여줬으면"): 작은 캐릭터 카드로 보여 준다.
 // 풀·바위 같은 풍경은 늘 그 자리에 있으니 '지금 보이는'에 올리지 않는다(dexArt에 동물만 들어 있다).
 // 1.3.106 (user: "이웃카드들 늘어나면서 이웃 그래픽들 크기나 배열 막 변함. 잉어는 갑자기 작아지고 두마리되고"):
 // 목록이 바뀔 때마다 통째로 다시 그리면 그림이 fitArt를 거치지 않은 원본 아틀라스(잉어 여러 칸)로 돌아갔다.
 // 이제 카드를 그대로 두고 자리만 옮기며, 새로 생긴 카드만 다듬는다.
 const rows=[...sightings].filter(([id])=>dexArt[id]);
 box.hidden=!rows.length;
 if(!rows.length){box.innerHTML='';return;}
 let strip=box.querySelector('.live-strip');
 if(!strip){
  box.innerHTML='<div class="live-heading"><h3 class="book-caption">지금 보이는 이웃 <span></span></h3>'+
   '<button data-action="live-expand" aria-expanded="false">모두 보기</button></div><div class="live-strip"></div>';
  strip=box.querySelector('.live-strip');
  syncLiveExpansion(box);
 }
 updateText(box.querySelector('h3 span'),String(rows.length));
 box.querySelector('[data-action=live-expand]').hidden=rows.length<=3;
 const have=new Map([...strip.children].map(el=>[el.dataset.id,el]));
 for(const [i,[id,found]] of rows.entries()){
  let card=have.get(id);
  if(card)have.delete(id);
  else{
   card=document.createElement('button');
   card.className='live-card';card.dataset.action='dex-live';card.dataset.id=id;
   card.setAttribute('aria-label',dexNames[id]+' 지금 보러 가기');
   card.innerHTML=neighborArt(dexArt[id].picture,'',dexArt[id].frames)
    +'<strong>'+escape(dexNames[id])+'</strong><small></small>';
  }
  updateText(card.lastElementChild,found.place);
  if(strip.children[i]!==card)strip.insertBefore(card,strip.children[i]||null);
  // fitArt는 붙은 뒤에 부른다(아직 화면에 없는 그림에는 적용되지 않는다).
  if(!card.dataset.fitted){card.dataset.fitted='1';fitArt(card);}
 }
 for(const card of have.values())card.remove();
}
function updateNeighborSightings(sightings=liveObservationGuide()){
 refreshLiveStrip(sightings);
 for(const row of $('page').querySelectorAll('[data-observation-guide]')){
  const guide=ForestObservationGuide.guide(state,F,row.dataset.observationGuide,row.dataset.region,sightings);
  const live=row.firstElementChild,waiting=row.lastElementChild;
  live.hidden=!guide.live;
  waiting.hidden=!!guide.live;
  const visible=guide.live?live:waiting;
  updateText(visible.firstElementChild,guide.text);
  const button=visible.lastElementChild;
  button.hidden=!guide.point;
  if(guide.point){
   updateText(button,guide.action);
   const label=row.dataset.name+' · '+guide.action;
   if(button.getAttribute('aria-label')!==label)button.setAttribute('aria-label',label);
  }
 }
}
function showNeighbor(button,active){
 const row=button.closest('[data-observation-guide]');
 if(!row)return;
 const sightings=liveObservationGuide();
 const guide=ForestObservationGuide.guide(state,F,button.dataset.id,row.dataset.region,sightings);
 if(!guide.point||active!==!!guide.live){updateNeighborSightings(sightings);return;}
 showObservationPoint(guide.point);
}
function showObservationPoint(point){
 switchTab('world');focusWorld(point,NEIGHBOR_ZOOM);
 scene.destinationMark={point};
}
const dexClues={
 weather:'잔잔한 날씨에',entrance:'쉼터로 가는 길 비우기',leavesMissing:'낙엽이 떨어지면',litterRoute:'낙엽으로 가는 길 비우기',
 ellisiiFog:'안개가 끼면',mossMissing:'이끼 자리 마련하기',mossDry:'이끼가 촉촉해지면',heavyRain:'큰비가 그치면',
 creviceMissing:'바위틈 마련하기',creviceFlooded:'바위틈 물이 빠지면',tooFar:'이끼를 바위틈 곁으로',
 habitatRoute:'바위틈까지 길 비우기',creviceRoute:'바위틈까지 길 비우기',shadeMissing:'잎 그늘 마련하기',
 lightLow:'볕이 들면',lightShadeRoute:'그늘까지 길 비우기',dryMissing:'마른 땅이 생기면',waterMissing:'샘에 물이 차면',
 drySpringRoute:'샘터까지 길 비우기',springRoute:'샘터까지 길 비우기',springAmount:'샘에 물이 차면',
 regionClosed:'지역 발견하기',debutSite:'자리를 마련해요',debutRoute:'길을 열어 주세요',southClosed:'남쪽 숲이 열리면',creekClosed:'시냇가 발견하기',creekLookout:'물가까지 길 비우기',
 lakeClosed:'호수가 열리면',lakeFrozen:'얼음이 녹으면',shoreRoute:'호숫가까지 길 비우기',shoreWeather:'호숫가가 잔잔해지면',
 arrival:'입구 비우기',leafDelivery:'마른 자리 비우기',shelterRestUnseen:'쉼터에서 한 번 쉬면',
 leafDamageUnseen:'찢어진 잎 살펴보기',willinckiiWind:'바람이 잦아들면',quietWind:'바람이 잦아들면'
};
function dexPortrait(id,known){
 const src=portrait(id);
 return '<span class="dex-art'+(known?'':' silhouette')+'"><img src="'+src+'" data-fit="'+src+'" alt=""></span>';
}
const youngGuides=new Map();
function guideArt(id,known){
 const adult=dexPortrait(id,known);
 if(!known||!scene?.ready||!window.ForestRig||!window.ForestCoatArt)return adult;
 if(!youngGuides.has(id)){
  const made=drawPortrait({species:id,id:'guide-'+id,visualStage:0});
  if(!made)return adult;
  youngGuides.set(id,made.canvas.toDataURL());
 }
 return '<span class="guide-stages"><span><img alt="" src="'+youngGuides.get(id)+'">어린 모습</span><span>'+adult+'자란 모습</span></span>';
}
function dexSpecies(){
 return F.SPECIES.filter(([id])=>!F.Recruitment.retired.includes(id)||state.individuals.some(p=>p.species===id));
}
function dexHeading(label,count,total){
 return '<div class="dex-heading"><h2>숲의 도감</h2><span>'+label+' <b>'+count+' / '+total+'</b><i style="--seen:'+(total?100*count/total:0)+'%"></i></span></div>';
}
function dexClue(id,first){
 if(state.departed?.some(p=>p.species===id)&&!state.individuals.some(p=>p.species===id)&&!state.recruitment.records[id]&&state.recruitment.visitor?.species!==id)return '숲으로 떠남';
 if(state.individuals.some(p=>p.species===id))return state.individuals.some(p=>p.species===id&&p.active)?'정원에서 생활 중':'정원에서 대기 중';
 const r=state.recruitment;
 if(r.visitor?.species===id)return '지금 숲에 온 손님';
 if(r.records[id])return '다시 만나기';
 if(F.Recruitment.onTrail(state))return first&&F.Recruitment.STARTER_SETS[id]?'첫 손님':'방문 조건 보기';
 if(first&&!first.species&&F.Recruitment.STARTER_SETS[id])return id==='bonbon'?'이끼와 바위틈 마련':'바위틈 마련하기';
 const {eligible,cause}=F.Recruitment.waitingEligibility(state,id,F.Space,F.Social);
 if(eligible)return r.waiting?.species===id?'기다리는 중':F.Recruitment.canWait(state,id)?'자리 준비 완료':'첫 손님 정착 후';
 if(cause==='leafDamageUnseen'&&state.individuals.some(p=>F.Recruitment.canObserveLeaf(state,p)))return '다친 친구 살피기';
 return dexClues[cause]??'방문 조건 보기';
}
function dexSpeciesGrid(){
 const first=F.Recruitment.pendingStarter(state),species=dexSpecies();
 const starter=id=>!!first&&!!F.Recruitment.STARTER_SETS[id];
 if(first)species.sort(([a],[b])=>Number(starter(b))-Number(starter(a)));
 const prompt=first&&!F.Recruitment.onTrail(state)&&!state.recruitment.visitor?'<div class="dex-focus"><strong>'+(first.species?'첫 손님을 기다려요':'첫 손님은 누구로 할까요?')+
  '</strong><button class="text-button" data-action="dex-friends">'+(first.species?'준비 확인':'친구 고르기')+' 〉</button></div>':'';
 return prompt+'<div class="dex-grid">'+species.map(([id,name])=>{
  const owned=Editions.all(state).some(p=>p.species===id&&!p.adminMade),known=owned||state.recruitment.visitor?.species===id||!!state.recruitment.records[id];
  const clue=dexClue(id,first),highlight=starter(id)||clue==='자리 준비 완료'||clue==='다친 친구 살피기';
  return '<button class="dex-card '+(known?'met':'locked')+(highlight?' next':'')+'" data-action="species" data-species="'+id+'">'+
   (owned?'<span class="met-mark">'+icon('leaf')+'</span>':'')+dexPortrait(id,known)+'<strong>'+escape(name)+'</strong><small>'+escape(clue)+'</small></button>';
 }).join('')+'</div>';
}
function dexFriends(id){
 kin='friends';switchTab('friends');
 if(!id||F.Recruitment.pendingStarter(state))return;
 const r=state.recruitment;
 const target=r.waiting?.species===id?$('waiting-friend'):r.records[id]?$('visit-history'):
  $('page').querySelector('[data-recruit-species="'+id+'"]');
 target?.scrollIntoView?.({block:'nearest'});
 target?.querySelector('button[data-action="recruit-wait"]')?.focus({preventScroll:true});
}
function dexVisitGuide(id){
 const status=F.Recruitment.waitingEligibility(state,id,F.Space,F.Social);
 const advice=globalThis.ForestVisitGuidance.availability(state,id,F,status);
 const first=F.Recruitment.pendingStarter(state),wait=state.recruitment.waiting?.species===id;
 const friends=label=>({label,fn:()=>{closeDialog();dexFriends(id);}});
 const guide={...advice,action:null};
 if(F.Recruitment.onTrail(state)){
  guide.guidance=(state.firstDay?.trail?.discovery&&(id==='maria'?F.Recruitment.lakeGuide:F.Recruitment.combinations[id])||F.Recruitment.habitats[id]?.[3])??'첫날에는 자리가 마음에 든 친구가 스스로 들러요.';
  return guide;
 }
 if(first){
  if(!first.species&&F.Recruitment.STARTER_SETS[id]){
   guide.guidance=id==='bonbon'?'첫 손님으로 고르면 이끼 자리와 바위틈을 무료로 놓을 수 있어요.':'첫 손님으로 고르면 바위틈을 무료로 놓을 수 있어요.';
   guide.action=friends('친구 고르기');
  }else if(first.species!==id){
   guide.guidance='첫 손님이 정착한 뒤 만날 수 있어요. '+(advice.guidance??'');
   guide.action=friends('첫 손님 보기');
  }else if(['mossMissing','creviceMissing'].includes(status.cause)){
   guide.action={label:'자리 마련하기',fn:()=>{closeDialog();startEditor('shop',null,true);}};
  }else guide.action=friends('친구들에서 보기');
  return guide;
 }
 const damaged=id==='dico'&&!advice.canInvite&&state.individuals.find(p=>F.Recruitment.canObserveLeaf(state,p));
 if(damaged){
  guide.guidance=damaged.name+'의 잎이 찢어졌어요. 자세히 보기에서 잎 상태를 살펴보세요.';
  guide.action={label:'다친 친구 살피기',fn:()=>{
   closeDialog();returnPage='dex';inspectLeafDamage(damaged.id);switchTab('detail');selected=damaged.id;renderPage();
  }};
  return guide;
 }
 const type={mossMissing:'moss',creviceMissing:'crevice',shadeMissing:'shade'}[status.cause];
 if(type){
  const name=F.Objects.nameOf(type);
  const stored=state.objects.stored?.some(p=>F.Objects.kindOf(p.id)===type);
  const price=F.Sunlight.prices[type],missing=F.Sunlight.shortfall(state,price);
  if(!stored)guide.checks.splice(status.conditions.safe?2:1,0,{label:'햇볕 '+F.Sunlight.balance(state)+' / '+price,ok:!missing});
  if(!stored&&missing){
   guide.guidance=F.Recruitment.josa(name,'을','를')+' 놓으려면 햇볕이 '+missing+' 더 필요해요. 숲에서 햇볕을 모아 보세요.';
   if(!advice.location)guide.action={label:'숲으로 가기',fn:()=>{closeDialog();switchTab('world');}};
  }else{
   if(stored)guide.guidance='보관함에서 '+F.Recruitment.josa(name,'을','를')+' 꺼내 놓아 주세요.';
   guide.action={label:stored?'보관함에서 보기':'자리 마련하기',fn:()=>{
    closeDialog();editorRegion='all';startEditor(stored?'storage':'shop');
    editorQuery=name;renderEditor();
   }};
  }
 }else if(status.cause==='ellisiiFog'&&!wait){
  guide.guidance='자리가 준비됐어요. ‘기다리기’를 누르면 안개가 낄 때부터 시간이 흘러요.';
  guide.action=friends('기다리러 가기');
 }else if(advice.canInvite&&F.Recruitment.canWait(state,id))guide.action=friends('친구들에서 보기');
 return guide;
}
function skillPanel(id){
 const K=globalThis.ForestSkills,skill=K?.INFO[id];
 if(!skill)return '';
 const levels=[0,150].map(xp=>K.levelLines?.({species:id,xp})?.now?.split(' · ')||[]);
 const shared=[],rows=[];
 for(const [i,line] of levels[0].entries()){
  if(line===levels[1][i])shared.push(escape(line));
  else rows.push('<tr><td>'+escape(line)+'</td><td>'+escape(levels[1][i]||'—')+'</td></tr>');
 }
 const values=rows.length?'<table aria-label="레벨별 스킬 효과"><thead><tr><th>Lv. 1</th><th>Lv. 10</th></tr></thead><tbody>'+rows.join('')+'</tbody></table>':'';
 return '<div class="guide-skill"><h3><span>고유 스킬</span>'+escape(skill.name)+'</h3><p>'+escape(skill.line)+'</p>'+values+
  (shared.length?'<p class="skill-common">'+shared.join(' · ')+'</p>':'')+'</div>';
}
function guideTraits(id){
 const t=globalThis.ForestTraits?.text(id);
 if(!t?.good.length)return '';
 const list=(name,items)=>'<div><b>'+name+'</b><ul>'+items.map(v=>'<li>'+escape(v)+'</li>').join('')+'</ul></div>';
 return '<details class="guide-traits"><summary>강한 점과 약한 점</summary>'+list('강한 점',t.good)+list('약한 점',t.bad)+'</details>';
}
// Count observed colours separately. A save can hold fewer friends than the
// number of combinations. The special collection tracks each species separately.
function coatBook(own){
 const H=window.ForestHeredity,grown=own.filter(p=>!p.adminMade&&!F.Recruitment.isSprout(p));
 if(!H||!grown.length)return '';
 const coats=grown.map(coatOf),leaves=new Set(coats.map(c=>c.leaf[0])),bodies=new Set(coats.map(c=>c.body));
 const vari=coats.some(c=>c.vari==='speckle');
 const row=(keys,seen,colors,name)=>'<div class="swatch-row">'+keys.map(k=>
  seen.has(k)?chip(colors[k],name(k)):'<span class="coat-chip unmet"><i aria-hidden="true"></i>'+name(k)+'</span>').join('')+'</div>';
 return '<details class="guide-traits coat-book" open><summary>빛깔 수첩 <small>잎 '+leaves.size+' / '+H.LEAVES.length+' · 몸통 '+bodies.size+' / '+H.BODY_PALETTE.length+'</small></summary>'+
  row(H.LEAVES,leaves,H.LEAF_CHIP,H.leafName)+row(H.BODY_PALETTE,bodies,H.BODY_CHIP,H.bodyName)+
  '<p class="coat-line"><span class="coat-chip vari'+(vari?'':' unmet')+'"><i aria-hidden="true"></i>반엽'+(vari?'':' ?')+'</span></p>'+
  '<p class="sub">함께 지낸 친구가 타고난 빛깔을 기록해요.</p></details>'+editionGuide(grown);
}
function editionSample(key){
 const i=Editions.keys.indexOf(key);
 if(i>=16){
  const [base,mark]=Editions.looks[key],bg='#'+Editions.materials[base][1];
  const bands=mark==='silk'?'#ac3b46 20%,#eec448 20% 40%,#378977 40% 60%,#315483 60% 80%,#df8da0 80%':
   mark==='half'?'#f3e8c9 48%,#222925 49%':bg+' 43%,#d7aa49 45% 54%,#'+Editions.materials[base][2]+' 56%';
  return '<i class="edition-sample" aria-hidden="true" style="background:linear-gradient(55deg,'+bands+')"></i>';
 }
 return '<i class="edition-sample" aria-hidden="true" style="background-position:'+(i%4*100/3)+'% '+(Math.floor(i/4)*100/3)+'%"></i>';
}
function editionGuide(grown){
 const found=new Set(grown.filter(p=>!p.adminMade).map(p=>p.birthEdition).filter(Boolean));
 const old=Editions.known(state).filter(k=>!Editions.all(state).some(p=>p.birthEdition===k&&!p.adminMade));
 return '<details class="guide-traits coat-book"><summary>이 종의 특별한 빛깔 <small>'+found.size+' / '+Editions.keys.length+'</small></summary>'+
  '<p class="sub">이 종으로 태어난 친구만 기록해요. 숲으로 떠난 뒤에도 기록은 남아요. 나무가 겪은 날씨는 게임 하루 동안 남고, 계절을 기억한 나무는 다음 포자 한 번에 그 계절을 적용해요. 반엽 기질에는 숨은 기질도 포함돼요.</p><p class="sub">지정 교배와 하늘 관찰을 먼저 판정해요. 그 외에는 특별 부모 한 명은 10%, 서로 다른 두 명은 25%, 같은 두 명은 40%로 부모 모색을 물려받아요. 남은 경우에 아래 환경 확률을 적용해요.</p>'+
  Editions.groups.map(([name,keys])=>'<h4>'+name+'</h4>'+keys.map(k=>{
   const [label,,,hint]=Editions.catalog[k],seen=found.has(k);
   return '<div class="edition-row">'+editionSample(k)+'<span><b>'+label+'</b>'+(seen?' · 발견':'')+'<small>'+hint+'</small></span></div>';
  }).join('')).join('')+(old.length?'<p class="sub">예전 숲에서 관찰한 빛깔 · '+old.map(k=>Editions.catalog[k][0]).join(' · ')+'</p>':'')+'</details>';
}
function bladeLine(p){
 return p.blades?.map((n,i)=>n?Editions.parts[p.species][i]+' '+(n===100?'전체':n+'%'):'').filter(Boolean).join(' · ')||'';
}
// The shard is applied to one tree immediately.
function shardProduct(){
 return '<button type="button" class="jr-buy" data-action="shards-open"><i class="shard-icon" aria-hidden="true"></i>'+
  '<span><b>계절의 조각</b><small>나무 한 그루에 바로 적용</small></span>'+creditLabel(Editions.shardPrice)+' 〉</button>';
}
function seasonMemoryHtml(season='',id=''){
 const T=F.Trees,names=F.Environment.SEASON_NAMES;
 const icon=k=>'<i class="shard-icon shard-'+k+'" aria-hidden="true"></i>';
 const {reason,choices}=Editions.observation(state,T);
 const waiting=(state.world.trees||[]).filter(t=>t.seasonMemory);
 const chosen=choices.find(t=>t.id===id);
 const cards=F.Environment.SEASONS.map(k=>'<button type="button" data-action="shard-pick" data-season="'+k+'" aria-pressed="'+(season===k)+'">'+
  icon(k)+'<span>'+names[k]+'</span></button>').join('');
 const owner=t=>{const who=T.perchOwner(state,t.id);return who?escape(who.name):'착생한 친구 없음';};
 const hint={spring:'산벚나무 · 꽃비와 홍묵',summer:'수양버들 · 물비늘',autumn:'느티나무 · 금묵과 단풍',winter:'모든 나무 · 설묵'}[season];
 const trees=choices.map(t=>'<button type="button" data-action="shard-tree" data-id="'+escape(t.id)+'" aria-pressed="'+(chosen===t)+'">'+
  '<b>'+escape(T.name(t.id))+'</b><small>'+owner(t)+'</small><i aria-hidden="true"></i></button>').join('');
 const saved=waiting.map(t=>'<li>'+icon(t.seasonMemory)+'<span>'+escape(T.name(t.id))+' · '+names[t.seasonMemory]+
  '</span><small>'+(t.stored?'보관 중':'다음 포자까지')+'</small></li>').join('');
 const price=Editions.shardPrice,short=F.Credits.status(state,price);
 const help=reason||(!season?'나무에 기억시킬 계절을 골라 주세요.':'');
 const action=short||(chosen?price+'숲으로 '+escape(T.name(chosen.id))+'에 '+names[season]+' 적용':'나무를 골라 주세요');
 return '<section class="season-memory" data-season="'+season+'" data-tree="'+(chosen?escape(chosen.id):'')+'">'+
  '<div class="shard-title"><b>한 번에 '+price+'숲</b><button data-j="charge" class="jr-text">보유 '+creditLabel(F.Credits.balance(state))+' ＋</button></div>'+
  '<p>선택한 나무에서 다음 포자 한 번에만 적용돼요.<br>환경 발현 확률은 2배, 날씨는 최근 하루 기준이에요.</p><div class="shard-grid">'+cards+'</div>'+
  (help?'<p class="shard-help">'+help+'</p>':'<h4>어느 나무에 적용할까요?</h4><p class="shard-hint">'+hint+' 기회</p><div class="shard-trees">'+trees+'</div>'+
   '<button type="button" class="shard-use" data-action="shard-use"'+(chosen&&!short?'':' disabled')+'>'+action+'</button>')+
  (saved?'<h4 class="shard-saved">기억을 간직한 나무</h4><ul>'+saved+'</ul>':'')+'</section>';
}
function refreshShardPanel(box,season=box.dataset.season,id=box.dataset.tree,focus){
 const scroll=box.querySelector('.shard-trees')?.scrollTop||0;
 box.outerHTML=seasonMemoryHtml(season,id);
 const panel=$('dialog-root').querySelector('.season-memory'),trees=panel?.querySelector('.shard-trees');
 if(trees)trees.scrollTop=scroll;
 if(focus)panel?.querySelector(focus)?.focus({preventScroll:true});
}
function editionDetails(p){
 if(p.sprout)return '';
 const opportunity=[p.rainbowReady&&'무지개 · 색동 20%',p.meteorReady&&'별똥별 · 은하 15%'].filter(Boolean);
 const mate=Editions.all(state).find(q=>q.id===(p.sporeOrigin?.mate||p.sporeSac));
 if(mate&&!mate.adminMade&&!p.adminMade){
  const special=Editions.forecast({family:[p.birthEdition,mate.birthEdition]}).direct;
  for(const [k,v] of Object.entries(special))opportunity.push('교배 · '+Editions.catalog[k][0]+' '+v+'%');
 }
 return '<div class="edition-closet">'+(p.adminMade?'<p class="sub">관리자 생성 · 자연 발견 기록에서 제외</p>':'')+
  (opportunity.length?'<p>다음 포자 한 번 · '+opportunity.join(' / ')+'</p>':'')+
  (p.blades?'<h4>'+(p.birthEdition?Editions.catalog[p.birthEdition][0]:'반엽')+' <small>'+p.blades.filter(Boolean).length+' / '+p.blades.length+'장</small></h4><p>'+bladeLine(p)+'</p>':'')+
  '<div class="kin-actions"><button class="secondary" data-action="pet-lock" aria-pressed="'+!!p.favorite+'" data-id="'+escape(p.id)+'">'+(p.favorite?'★ 잠금 해제':'☆ 즐겨찾기')+'</button>'+
  '<button class="secondary" data-action="pet-send" data-id="'+escape(p.id)+'" '+(p.favorite?'disabled':'')+'>숲으로 보내기</button></div></div>';
}
function confirmSend(ids,second=false,spore=false){
 // 차례: 고른 친구 확인 → (희귀한 친구) → (포자를 지닌 친구). 뒤의 둘은 해당하는 친구가 있을 때만 묻는다.
 const group=state.individuals.filter(p=>ids.includes(p.id)),rare=group.filter(F.rareFriend);
 const carrying=group.filter(p=>p.sporeStored||F.Recruitment.hasSporeSac(p));
 if(!group.length){notice('보낼 친구를 골라 주세요.');return;}
 const step=spore?'spore':second?'rare':'base';
 const next=step==='base'&&rare.length?'rare':step!=='spore'&&carrying.length?'spore':null;
 const names=(step==='spore'?carrying:step==='rare'?rare:group).map(p=>p.name+(p.birthEdition?' · '+Editions.catalog[p.birthEdition][0]:'')).join(', ');
 // '포자를 지닌 친구' 문구는 사용자 검수 전 초안이다.
 dialog(step==='spore'?'포자를 지닌 친구가 있어요':step==='rare'?'희귀한 친구가 포함돼 있어요':group.length+'명을 숲으로 보낼까요?',
  names+'\n'+(step==='spore'?'함께 떠나면 그 포자는 새싹이 되지 못해요.':step==='rare'?'보내면 다시 데려올 수 없어요.':'도감과 핏줄 기록은 남아요. 떠난 친구는 돌아오거나 새 포자를 맺을 수 없어요.'),
  [{label:'취소',fn:closeDialog},{label:next?'계속':'숲으로 보내기',fn:()=>{
   if(next)return confirmSend(ids,second||next==='rare',next==='spore');
   closeDialog();
   commit(s=>F.sendAway(s,ids,second,spore),()=>{
    selected=null;kin='friends';scene.syncWorld();targets();switchTab('friends');renderPage();notice('친구가 숲으로 떠났어요.');
   });
  }}]);
}
function sendList(people){
 if(people.length<2)return '';
 return '<details class="panel send-list"><summary>여러 친구를 숲으로 보내기</summary>'+
  people.map(p=>'<label><input type="checkbox" data-send-id="'+escape(p.id)+'" '+(p.favorite?'disabled':'')+'><span>'+escape(p.name)+(p.favorite?' ★':'')+
    '<small>'+speciesName(p)+' · Lv.'+F.level(p)+(p.birthEdition?' · '+Editions.catalog[p.birthEdition][0]:'')+(p.adminMade?' · 관리자':'')+'</small></span></label>').join('')+
  '<button data-action="send-group" class="secondary">선택한 친구 확인</button></details>';
}
function showSpeciesGuide(id){
 const species=F.SPECIES.find(x=>x[0]===id);
 if(!species)return;
 const own=Editions.all(state).filter(p=>p.species===id);
 const visitor=()=>state.recruitment.visitor?.species===id?F.Recruitment.visible(state):null;
 const active=()=>state.individuals.find(p=>p.species===id&&p.active)??visitor();
 const present=active(),remembered=state.recruitment.records[id],known=own.length||present||remembered;
 const advice=present||remembered||own.some(p=>!p.sent)?null:dexVisitGuide(id);
 const clue=present?visitor()?'지금 숲에 손님으로 와 있어요.':'지금 숲에서 지내고 있어요.':
  own.some(p=>!p.sent)?'친구들 탭에서 정원에 들이면 볼 수 있어요.':own.length?'숲으로 떠난 친구의 기록이 남아 있어요.':
  remembered?'다녀간 친구에서 다시 만날 수 있어요.':advice.guidance??'방문 조건을 확인해 주세요.';
 const buttons=[{label:'닫기',fn:closeDialog}];
 if(present||advice?.location)buttons.push({label:advice?.location?.label??'숲에서 자리 보기',fn:()=>{
  const place=active()?{point:active()}:globalThis.ForestVisitGuidance.availability(state,id,F).location;
  closeDialog();
  if(place?.editId)startEditor('owned',place.editId);
  else if(place)showObservationPoint({x:place.point.x,y:place.point.y});
  else showSpeciesGuide(id);
 }});
 if(advice?.action)buttons.push(advice.action);
 if(known&&!advice)buttons.push({label:'친구들에서 보기',fn:()=>{closeDialog();dexFriends(id);}});
 dialog(species[1],clue,buttons);
 const box=$('dialog-root').querySelector('.dialog');
 box.classList.add('dex-guide');
 box.classList.toggle('night',state.settings.theme==='night');
 const checks=advice?.checks.map(({label,ok})=>'<li><span>'+escape(label)+'</span><b class="'+(ok?'ready':'missing')+'">'+(ok?'준비됨':'필요')+'</b></li>').join('');
 const title=box.querySelector('h2'),exit=box.querySelector('[data-dialog="0"]'),footer=box.querySelector('.button-pair');
 const header=document.createElement('div');
 header.className='guide-header';
 exit.className='guide-exit';exit.setAttribute('aria-label','닫기');exit.innerHTML=icon('close');
 header.append(title,exit);
 const body=document.createElement('div');
 body.className='guide-scroll';
 const about=skillPanel(id)+guideTraits(id)+coatBook(own);
 body.innerHTML='<div class="guide-profile">'+guideArt(id,known)+'<div><strong>'+escape(species[3])+'</strong><em>'+escape(species[2])+'</em></div></div>'+
  '<div class="dex-summary"><p>'+escape(clue)+'</p></div>'+
  (checks?'<ul class="dex-checks">'+checks+'</ul>':'')+
  (known?about:'<details class="guide-more"><summary>종과 습성 자세히 보기</summary><p>'+escape(F.Recruitment.goal(state,id))+'</p>'+about+'</details>');
 box.replaceChildren(header,body,footer);
 fitArt(box);
}
/* 1.3.101 (user: "ㅇㅇ을 지나면 뭐 나와요 이러는데, 오브젝트는 옮길 수 있거든"): 지역 설명은 못 옮기는 것만 적는다.
   샘터·쉼터·돌선반·바위쉼터·통나무·고성 잔해까지 전부 꾸미기에서 옮기고 보관할 수 있어서, 그 위치로 지역을 설명하면
   보관하는 순간 거짓말이 된다. 땅과 물, 계절, 길의 방향만 쓴다. */
function sceneryRow(region,entry){
 const met=!!state.discoveries[entry.id],row=met?observationRows(region)[entry.id]:null;
 const note=escape(entry.note)+(row?' · '+escape(ForestToday.observationLabel(row)):met?'':' · 아직 못 봤어요');
 const tag=row?'button':'div';
 return '<'+tag+' class="spot'+(met?'':' unmet')+'"'
  +(row?' type="button" data-action="neighbor-observation" data-region="'+region+'" data-id="'+entry.id+'"'
   +' aria-label="'+escape(entry.name)+' 본 자리 보기"':'')+'>'
  +neighborArt(entry.art,'')+'<span><strong>'+escape(entry.name)+'</strong><small>'+note+'</small></span>'
  +(row?icon('arrow'):'')+'</'+tag+'>';
}
function sceneryFold(region,name){
 const rows=ForestRegionScenery.list(region);
 if(!rows.length)return '';
 const open=sceneryOpen.has(region),seen=rows.filter(entry=>state.discoveries[entry.id]).length;
 return '<button class="fold'+(open?' open':'')+'" data-action="dex-scenery" data-region="'+region+'"'
  +' aria-expanded="'+open+'"><strong>'+escape(name)+' 풍경</strong><small>'+seen+' / '+rows.length+'</small>'
  +icon('arrow')+'</button>'+(open?rows.map(entry=>sceneryRow(region,entry)).join(''):'');
}
/* 1.3.144: 그 땅에 적응한 핏줄을 뿌리의 이름으로 모아 지역 카드에 적는다. 한 핏줄에서
   여러 세대가 같은 땅에 살면 가장 높은 단계를 쓴다. */
function adaptedKin(area){
 const all=Editions.all(state),O=F.Objects,roots=new Map();
 for(const p of state.individuals){
  const level=p.homeArea===area?O.adaptLevel(p):0;
  if(!level)continue;
  let root=p,guard=0;
  while(root.parentId&&guard++<all.length){const up=all.find(q=>q.id===root.parentId);if(!up)break;root=up;}
  roots.set(root.id,{name:root.name,level:Math.max(roots.get(root.id)?.level??0,level)});
 }
 return [...roots.values()];
}
const kinTally=area=>{const rows=adaptedKin(area);
 return rows.length?' · 이 땅에 적응한 핏줄 '+rows.map(r=>escape(r.name)+' '+r.level+'단계').join(', '):'';};
function regionCards(){
 const lake=lakeNeighbors(),meadow=meadowNeighbors(),wind=windMeadowNeighbors(),lower=lowerNeighbors();
 const regions=[
  ['forest','이끼의 숲',
   '처음 친구들과 함께 지내기 시작한 숲이에요. 고사리 덤불이 가장자리를 둘러요.',
   '함께 지내는 친구 '+state.individuals.filter(p=>p.active).length+'명 · 만난 이웃 '+countSeen(forestNeighbors())+' / '+forestNeighbors().length,''],
  ['lower',F.World.REGION_NAMES.lower,
   '이끼의 숲 북쪽 샛길을 따라 들어가는 대나무 숲이에요. 봄에 죽순이 돋고, 가운데 공터에는 한낮에도 서늘한 반그늘이 있어요.',
   '만난 이웃 '+countSeen(lower)+' / '+lower.length,
   state.firstDay?.trail?.discovery?'바람들판에 억새를 심고, 고성 유적이나 오솔길을 살펴보세요.':'바람들판을 열고 이끼의 숲 북쪽 샛길을 찾아보세요.'],
  ['lakeshore','동쪽 호수',
   '숲 동쪽으로 넓게 펼쳐진 물이에요. 여름에는 수련이 피고, 추운 겨울에는 얼어붙어 그 위를 걸어요.',
   '만난 이웃 '+countSeen(lake)+' / '+lake.length,'첫 봄이 지나야 호숫길을 열 수 있어요.'],
  ['south','남쪽 숲',
   '호수 아래로 이어지는 넓은 숲이에요. 가을 저녁이면 빈터에서 풀벌레 소리가 들려요.',
   '만난 이웃 '+countSeen(meadow)+' / '+meadow.length,'동쪽 호수를 열고 첫 여름을 보내면 길이 드러나요.'],
  ['creek','시냇가',
   '남쪽 숲 끝에서 물소리를 따라가면 나와요. 비가 오면 물이 불어 건너기 어려워져요.',
   (creekGroups()?'만난 이웃 '+countSeen(creekGroups().species)+' / '+creekGroups().species.length:''),
   '남쪽 숲 끝에서 물소리가 들려요.'],
  ['meadow','바람들판',
   '은빛 억새가 바람에 눕는 넓은 들판이에요. 가을에 이삭이 패고, 야생 더피가 흙 속에서 양분을 모아요.',
   '만난 이웃 '+countSeen(wind)+' / '+wind.length,state.firstDay?.trail?.discovery?'시냇가를 발견하면 판돌 다섯 장으로 징검다리를 놓아 보세요.':'시냇가에서 서로 다른 날에 이틀 활동한 뒤 다시 물가를 찾아와 보세요.']
 ];
 const owned=F.World.withOwnedAreas(state);
 const heading=dexHeading('발견한 지역',regions.filter(([id])=>F.World.areaOpen(owned,id)).length,regions.length);
 const content=regions.map(([id,name,desc,note,hint])=>{
  if(F.World.areaOpen(owned,id)){
   const kin=kinTally(id);
   return '<article class="region-entry"><details class="region-story"'+(regionStories.has(id)?' open':'')+' data-story="'+id+'"><summary>'+
    '<span class="region-art" style="'+habitatStyle(id)+'"></span>'+
    '<div class="region-caption"><h3>'+escape(name)+'</h3><span class="region-totals">'+note.split(' · ').filter(Boolean).map(x=>'<span>'+escape(x)+'</span>').join('')+'</span></div>'+icon('arrow')+'</summary>'+
    '<p>'+escape(desc)+'</p>'+(kin?'<p class="sub">'+kin.slice(3)+'</p>':'')+
    (id==='creek'&&F.World.areaOpen(state,'creek')?'<button class="secondary" data-action="show-creek">시냇가 둘러보기</button>':'')+'</details>'+
    sceneryFold(id,name)+'</article>';
  }
  const offer=groveInOrder(F.regionUnlock(state,id));
  if(id==='lakeshore'&&state.firstDay?.trail)return '<article class="region-entry unmet"><h3>'+escape(name)+'</h3><p class="sub">'+(offer.waiting||'동쪽에서 물소리가 들려요.')+'</p>'+
   (offer.ready?'<button class="secondary" data-action="find-region-trail" data-id="lakeshore">호숫길 따라가기</button>':'')+'</article>';
  const badge=id==='meadow'&&state.firstDay?.trail?.discovery?'징검다리 · 판돌 5장':'햇볕 '+offer.price;
  const findTrail=offer.available&&(offer.ready||id==='lower'||id==='meadow'||id==='creek')?'<button class="secondary" data-action="find-region-trail" data-id="'+id+'">길 찾아가기</button>':'';
  return '<article class="region-entry unmet"><h3>'+escape(name)+' <span class="badge">'+badge+'</span></h3><p class="sub">'+escape(offer.waiting||hint)+'</p>'+findTrail+'</article>';
 }).join('');
 return {heading,content};
}
const regionStories=new Set();
$('page').addEventListener('toggle',e=>{
 const id=e.target.dataset.story;
 if(id&&e.target.isConnected){if(e.target.open)regionStories.add(id);else regionStories.delete(id);}
},true);
// 1.2.0 (user: "도감 케릭터 및 작은 친구들 크기 제각각인데 동일하게"): guide pictures have very different empty margins,
// so each one is cropped to its painted area (lake strips: the first of 6 frames) and fitted into the same square
const fitCache=new Map();
function fitArt(root){root.querySelectorAll('img[data-fit]').forEach(img=>{const key=img.dataset.fit+'|'+(img.dataset.frames||1);const done=url=>{if(url&&img.isConnected){img.src=url;if(img.dataset.frames){img.style.objectFit='contain';img.style.objectPosition='center';}}};if(fitCache.has(key)){done(fitCache.get(key));return;}const src=new Image();src.onload=()=>{try{const fw=Math.floor(src.width/(+img.dataset.frames||1)),h=src.height,c=document.createElement('canvas');c.width=fw;c.height=h;const x=c.getContext('2d');x.drawImage(src,0,0,fw,h,0,0,fw,h);const d=x.getImageData(0,0,fw,h).data;let x0=fw,y0=h,x1=-1,y1=-1;for(let y=0;y<h;y++)for(let i=0;i<fw;i++)if(d[(y*fw+i)*4+3]>24){if(i<x0)x0=i;if(i>x1)x1=i;if(y<y0)y0=y;if(y>y1)y1=y;}if(x1<0){fitCache.set(key,null);return;}const S=192,pad=12,w=x1-x0+1,hh=y1-y0+1,k=(S-pad*2)/Math.max(w,hh),o=document.createElement('canvas');o.width=o.height=S;o.getContext('2d').drawImage(c,x0,y0,w,hh,(S-w*k)/2,(S-hh*k)/2,w*k,hh*k);const url=o.toDataURL();fitCache.set(key,url);done(url);}catch(e){fitCache.set(key,null);}};src.src=img.dataset.fit;});}
// 0.9.5 설정 정리 (user: "설정창 좀 깨끗하게 카테고라이징"): 화면 / 움직임 / 소리 / 숲 / 기록 / 관리자 / 정보
// The settings list and its subpages are transient. Keep the list position
// across changes and the wallpaper framing round trip, never in the save.
let settingsSection='',settingsScroll=0;
function openSettings(section=''){
 settingsSection=section;
 if(!section)settingsScroll=0;
 switchTab('settings');
 if(tab==='settings')$('page').querySelector('h2')?.focus({preventScroll:true});
}
function settingsNavigate(section){
 const page=$('page'),previous=settingsSection;
 if(!previous)settingsScroll=page.scrollTop;
 settingsSection=section;
 renderPage();
 page.scrollTop=section?0:settingsScroll;
 const target=section?page.querySelector('h2'):page.querySelector('[data-section="'+previous+'"]');
 target?.focus({preventScroll:true});
}
function settingsRadioKeys(event){
 const step={ArrowUp:-1,ArrowLeft:-1,ArrowDown:1,ArrowRight:1}[event.key];
 if(!step||event.altKey||event.ctrlKey||event.metaKey)return;
 const choices=Array.from(event.currentTarget.querySelectorAll('[role="radio"]:not(:disabled)'));
 const index=choices.indexOf(event.target);
 if(index<0)return;
 event.preventDefault();
 const next=choices[(index+step+choices.length)%choices.length];
 next.focus();
 next.click();
}
function syncSettingsClimate(){
 const e=state.environment,C=F.Environment.CLIMATES;
 const current=F.Environment.SEASON_NAMES[F.Environment.calendar(state).id]+' · '+C[e.climate].name;
 updateText($('st-current'),current);
 const pending=$('st-pending');
 pending.hidden=!e.pendingClimate;
 if(e.pendingClimate){
  const wait=e.storm?'폭풍이 지나면':e.pendingClimate.notice+'초 뒤';
  updateText(pending,wait+' '+C[e.pendingClimate.id].name+' 기후로 바뀌기 시작해요.');
 }
}
function settingsPage(page){
 const focused=page.contains(document.activeElement)?document.activeElement:null;
 const focusKey=focused?.dataset.toggle||focused?.dataset.action;

 const I={tag:'<path d="M4 12V5h7l9 9-7 7z"/><circle cx="8" cy="8.5" r="1.3"/>',star:'<path d="m12 4 2.3 4.8 5.2.7-3.8 3.6.9 5.2L12 15.8 7.4 18.3l.9-5.2L4.5 9.5l5.2-.7z"/>',card:'<rect x="4" y="5" width="16" height="14" rx="3"/><path d="M8 10h8M8 14h5"/>',chat:'<path d="M5 6h14v9H10l-4 3v-3H5z"/>',fern:'<path d="M12 21V5M12 8l-4-2M12 11l-5-2M12 14l-5-1M12 8l4-2M12 11l5-2M12 14l5-1"/>',wave:'<path d="M3 12c2-3 4-3 6 0s4 3 6 0 4-3 6 0"/>',vol:'<path d="M5 10h3l4-3v10l-4-3H5z"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a7.5 7.5 0 0 1 0 11"/>',music:'<path d="M9 17V6l10-2v11"/><circle cx="7" cy="17" r="2"/><circle cx="17" cy="15" r="2"/>',leaf:'<path d="M5 19c0-8 6-13 14-13 0 8-5 14-13 14M5 19l7-7"/>',spark:'<path d="M12 4v4M12 16v4M4 12h4M16 12h4M7 7l2 2M15 15l2 2M7 17l2-2M15 9l2-2"/>',chev:'<path d="m9 6 6 6-6 6"/>',up:'<path d="M12 16V5M8 9l4-4 4 4M5 15v4h14v-4"/>',down:'<path d="M12 5v11M8 12l4 4 4-4M5 15v4h14v-4"/>',undo:'<path d="M8 8H4V4M4.5 8a8 8 0 1 1-.5 6"/>',tool:icons.tool,info:'<circle cx="12" cy="12" r="8"/><path d="M12 11v5M12 8v.5"/>'};
 Object.assign(I,{
  power:'<path d="M12 3v9M6.7 5.9a8.3 8.3 0 1 0 10.6 0"/>',
  screen:'<rect x="3" y="4" width="18" height="13" rx="3"/><path d="M8 21h8m-4-4v4"/>',
  sound:I.vol,wall:'<rect x="4" y="2" width="16" height="20" rx="3"/><path d="m4 16 5-5 4 4 3-3 4 4"/><circle cx="14.5" cy="7.5" r="1.5"/>',
  climate:'<path d="M5 14a5 5 0 1 1 9-5M8 3V1M3 6 1.5 4.5M3 10H1M13 4l1.5-1.5"/><path d="M8 20a3.5 3.5 0 0 1 0-7 5 5 0 0 1 9.7 0 3.5 3.5 0 1 1 .3 7Z"/>',
  backup:'<rect x="3" y="4" width="18" height="5" rx="1.5"/><path d="M5 9v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9m-9 4h4"/>',
  check:'<path d="m5 12 4.5 4.5L19 7"/>'
 });
 const ic=k=>'<svg viewBox="0 0 24 24" aria-hidden="true">'+(I[k]||icons[k])+'</svg>';
 const group=(name,rows)=>'<section class="st-group"><h3 class="st-cap">'+name+'</h3><div class="st-card">'+rows+'</div></section>';
 const link=(key,label,sub='',action='settings-open',value='')=>
  '<button class="st-it st-go" data-action="'+action+'"'+(action==='settings-open'?' data-section="'+key+'"':'')+'>'
  +'<span class="st-ico">'+ic(key)+'</span><span class="st-tx">'+label+(sub?'<small>'+sub+'</small>':'')+'</span>'
  +(value?'<span class="st-value">'+value+'</span>':'')+'<span class="st-chev">'+ic('chev')+'</span></button>';
 const enabled=k=>state.settings[k]??['showFrame','showFriendSpeech','adaptiveQuality'].includes(k);
 const option=(icon,key,label,hint='')=>{
  const admin=key==='admin-mode';
  return '<button class="st-it st-option" role="switch" aria-checked="'+(admin?adminOn:enabled(key))+'" '
   +(admin?'data-action':'data-toggle')+'="'+key+'"><span class="st-ico">'+ic(icon)+'</span><span class="st-tx">'+label
   +(hint?'<small>'+hint+'</small>':'')+'</span><span class="st-knob" aria-hidden="true"></span></button>';
 };
 const theme=state.settings.theme==='night'?'night':'day',e=state.environment;
 const fixed=e.climateMode==='fixed',sel=e.pendingClimate?.id||e.climate;
 const climates=F.Environment.CLIMATES;
 const names={screen:'화면과 움직임',sound:'소리',wall:'바탕화면',friends:'친구 표시와 안내',climate:'숲의 기후',backup:'백업과 복원'};
 let body='';
 switch(settingsSection){
  case 'screen':
   body=group('화면 모드','<div class="st-seg" role="radiogroup" aria-label="화면 모드">'
    +[['day','sun','라이트'],['night','moon','다크']].map(([v,k,label])=>
     '<button role="radio" aria-checked="'+(theme===v)+'" data-action="theme-set" data-v="'+v+'">'+ic(k)+label+'</button>').join('')
    +'</div><p class="st-now">메뉴 색상이 바뀌어요. 숲의 밝기는 숲속 시간을 따라가요.</p>')
    +group('월드 연출',option('fern','showFrame','고사리 액자','화면 가장자리를 고사리로 꾸며요')
     +option('wave','reducedMotion','움직임 줄이기','흔들리거나 튀어 오르는 움직임을 줄여요'))
    +group('화질',option('screen','adaptiveQuality','화질 자동 조절',enabled('adaptiveQuality')?
     '화면이 끊길 때 해상도를 낮춰 움직임을 부드럽게 해요.':'기본 해상도를 유지해요. 기기에 따라 화면이 끊길 수 있어요.'));
   break;
  case 'friends':
   body=group('친구 정보',option('tag','showName','이름 표시')+option('star','showLevel','레벨 표시')
    +option('card','showState','상태 표시','친구 카드에 수분, 영양, 기운을 보여줘요'))
    +group('대화와 소식',option('chat','showFriendSpeech','친구 말풍선','친구들의 대화와 혼잣말을 보여줘요')
     +option('info','showSpeech','생활 안내','손님이 찾아오거나 숲에 변화가 생기면 화면 아래에 알려요.'))
    +group('새 식구',option('leaf','adoptByHand','새 식구를 내가 직접 맞이하기','끄면 포자에서 돋은 새싹이 자라 스스로 식구가 돼요'));
   break;
  case 'sound':{
   const slider=(key,k,label)=>{
    const v=Math.round(state.settings.audio[key]*100);
    return '<div class="st-vol"><span class="st-ico">'+ic(k)+'</span><label for="volume-'+key+'">'+label+'</label>'
     +'<output for="volume-'+key+'">'+v+'%</output><input id="volume-'+key+'" data-volume="'+key+'" type="range" min="0" max="100" value="'+v+'" aria-label="'+label+' 음량"></div>';
   };
   body=group('전체 음량',slider('master','vol','전체'))+group('소리별 음량',slider('music','music','배경 음악')
    +slider('environment','leaf','정원의 소리')+slider('effects','spark','행동 효과음'));
   break;
  }
  case 'wall':
   body=wallCard(link,ic,group);
   break;
  case 'climate':{
   const blurb={season:'계절이 바뀔 때마다 기후가 새로 정해져요',C01:'비가 자주 오고 여름에는 장마가 찾아와요',C02:'사계절이 고르고 겨울에는 추워요',C03:'안개가 잦고 겨울이 매우 추워요',C04:'여름에는 건조하고 겨울에는 따뜻해요'};
   body='<p class="st-weather">'+ic('climate')+'<span><span id="st-current"></span><small id="st-pending" hidden></small></span></p>'
    +group('기후 선택','<div class="st-cl" role="radiogroup" aria-label="숲의 기후">'
     +['season',...Object.keys(climates)].map(id=>{
      const on=fixed?sel===id:id==='season';
      return '<button role="radio" aria-checked="'+on+'" class="st-it st-ct" data-action="climate-set" data-v="'+id+'">'
       +'<i class="dot" aria-hidden="true"></i><span class="st-tx">'+(id==='season'?'계절마다 바뀜':climates[id].name)
       +'<small>'+blurb[id]+'</small></span><span class="st-check">'+ic('check')+'</span></button>';
     }).join('')+'</div>');
   break;
  }
  case 'backup':
   body=group('백업 파일',link('up','백업 내보내기','휴대폰을 바꾸기 전에 기록을 파일로 저장해요','export')
     +link('down','백업 가져오기','저장해 둔 파일에서 숲을 불러와요','import')
     +(state.legacy?link('up','이전 모바일 기록 내보내기','','export-legacy'):''))
    +group('이 기기에서 복원',link('undo','최근 안전 백업 복원','','restore-last')+link('undo','다시 시작 전 숲 복원','','restore-restart'))
    +group('새 숲 시작',link('leaf','처음부터 다시 시작','지금 숲을 따로 보관하고 새 숲을 만들어요','new-forest'));
   break;
  default:{
   const wall=native?.wallpaper?wallRead():{mode:'auto'},friend=wall.mode==='friend'&&wallFriends().some(p=>p.id===wall.friend);
   const wallSummary=wall.mode==='spot'?'위치 고정':wall.mode==='friend'&&friend?'한 친구':'자동';
   const row=(key,value)=>link(key,names[key],'','settings-open',value);
   body=group('앱 환경',row('screen',theme==='night'?'다크':'라이트')+row('sound','전체 '+Math.round(state.settings.audio.master*100)+'%')
     +(native?.wallpaper?row('wall',wallSummary):''))
    +group('숲과 친구들',row('friends')+row('climate',fixed?climates[sel].name:'계절마다 바뀜'))
    +group('기록과 관리',row('backup')+option('tool','admin-mode','관리자 모드'))
    +'<div class="st-foot"><button data-action="home">'+ic('world')+'시작 화면 보기</button><span>여백의 숲 '+F.VERSION+'</span></div>';
  }
 }
 page.classList.add('st');
 page.innerHTML='<div class="st-wrap"><div class="st-title"><button data-action="settings-back" aria-label="'+(settingsSection?'설정 목록으로 돌아가기':'월드로 돌아가기')+'">'
  +ic('back')+'</button><h2 tabindex="-1">'+(names[settingsSection]||'설정')+'</h2></div>'+body+'</div>';
 if(settingsSection==='climate')syncSettingsClimate();
 page.querySelectorAll('[role="radiogroup"]').forEach(group=>{
  group.querySelectorAll('[role="radio"]').forEach(b=>b.tabIndex=b.getAttribute('aria-checked')==='true'?0:-1);
  group.addEventListener('keydown',settingsRadioKeys);
 });
 if(focusKey){
  const target=Array.from(page.querySelectorAll('button')).find(b=>
   (b.dataset.toggle||b.dataset.action)===focusKey&&b.dataset.v===focused.dataset.v&&b.dataset.id===focused.dataset.id);
  target?.focus({preventScroll:true});
 }
 page.querySelectorAll('[data-volume]').forEach(el=>{
  const output=el.previousElementSibling;
  el.addEventListener('input',()=>{
   output.value=el.value+'%';
   audio.volume({...state.settings.audio,[el.dataset.volume]:Number(el.value)/100});
  });
  el.addEventListener('change',()=>{
   if(!commit(s=>s.settings.audio[el.dataset.volume]=Number(el.value)/100)){
    el.value=Math.round(state.settings.audio[el.dataset.volume]*100);
    audio.volume(state.settings.audio);
   }
   output.value=el.value+'%';
  });
 });
}
// 0.9.5 관리자 · 창조주 도구 (user: "깨끗하게 테스트 할 수 있는 모든 경우의 수", "특정 해금 푼다던가 하는 것까지 있는 창조주 영역",
// "레벨 … 리셋", "다 관리자 기능으로"). Every button changes the real save through commit (validated, saved, undo by backup).
/* 1.2.0 관리자 모드 (user: "관리자 모드 따로보고 인게임모드 병렬로"): a panel over the running world instead of a settings page.
   The switch lives in settings (per device); the tool button opens a bottom panel with time controls (pause, 1x/4x/16x),
   tabs (friend, time, weather, objects, creatures, lake, unlocks, view) and drawings over the world (paths, what each
   friend is doing, skill reach, shelter room, speed). Every change still goes through the save transaction (ForestAdmin). */
let adminOn=(()=>{try{return localStorage.getItem('forest-admin-mode')==='1';}catch{return false;}})(),adminOpen=false,adminTab='friend',adminSpeed=1,adminLock=false,adminFriend=null,adminView={path:false,task:false,range:false,room:false,perf:false},adminPerf={frames:0,since:0,fps:0,tick:0},adminDrawn=0;
const ADMIN_TABS=[['friend','친구'],['studio','개체 생성'],['motion','모션 보기'],['story','스토리 체험'],['time','시간'],['weather','날씨'],['object','사물'],['creature','생물'],['lake','호수'],['unlock','해금'],['view','보기']];
const ADMIN_MAP_AREAS={
 lakeshore:['동쪽 호수','숲 동쪽 물가'],
 south:['남쪽 숲','숲 아래 바위쉼터로 가는 길이에요.','동쪽 호수를 먼저 열어 주세요.'],
 creek:['시냇가','시냇물과 징검다리 구간','남쪽 숲을 먼저 열어 주세요.'],
 meadow:['바람 들판','억새밭과 돌 아치 산책길','시냇가를 먼저 열어 주세요.'],
 lower:[F.World.REGION_NAMES.lower,'죽순이 돋고 공터에 반그늘이 있는 대나무 숲','이끼의 숲 북쪽에서 샛길을 찾아 주세요.']
};
let motionSpecies=null;
function stopMotionPreview(){
 if(!inspector)return;
 Object.assign(scene.camera,inspectionCamera);
 if(inspector.clip){
  momentPanel.hidden=true;scene.paintedMoment=null;$('world').classList.remove('playing-moment');
  scene.camera.resize(scene.vw,scene.vh);
 }
 inspectionCamera=null;inspector=null;scene.inspector=null;
 scene.inputLocked=false;scene.tick=null;scene.display={};$('targets').hidden=false;
 last=performance.now();scene.cameraChanged();update();
}
function startMotionPreview(kind,species){
 if(!adminOn||!adminOpen||tab!=='world'||editor||rec)return;
 try{
  const next=window.ForestAdmin.motionPreview(F,kind,species,state.settings.reducedMotion);
  carry.cancel();audio.cancelShots();closeCard();
  inspectionCamera??={...scene.camera};
  inspector=scene.inspector=next;updateSunlight();
  scene.inputLocked=true;scene.tick=null;scene.display={};$('targets').hidden=true;
  $('admin-view').innerHTML='';
  scene.camera.setOverview(false);scene.syncWorld();
  scene.camera.z=1.75;scene.camera.cx=next.point.x;scene.camera.cy=next.point.y;
  renderAdmin();scene.camera.cx=next.point.x;scene.camera.cy=next.point.y;scene.camera.clamp();scene.cameraChanged();
 }catch(e){notice(e.message);}
}
function seasonPreviewControls(index,day,conditions){
 const A=window.ForestAdmin;
 const chip=(action,value,label,active)=>'<button class="pill'+(active?' go':'')+'" data-action="'+action+
  '" data-v="'+value+'" aria-pressed="'+active+'">'+label+'</button>';
 const picker=(key,label,choices,labelIndex)=>'<label><span>'+label+'</span><select data-season-condition="'+key+'">'+
  Object.entries(choices).map(([id,option])=>'<option value="'+id+'">'+
   escape(option[labelIndex])+'</option>').join('')+'</select></label>';
 return '<section class="adm-season" aria-label="계절 풍경 미리보기">'+
  '<div class="adm-season-options" role="group" aria-label="계절">'+A.SEASONS.map((name,i)=>
   chip('admin-preview-season',i,name,index===i)).join('')+'</div>'+
  '<div class="adm-season-options" role="group" aria-label="일차">'+[1,2,3,4].map(d=>
   chip('admin-preview-day',d,d+'일차',day===d)).join('')+'</div>'+
  (conditions?'<div class="adm-season-conditions">'+picker('timeKey','시간대',A.TIMES,1)+
   picker('weatherKey','날씨',A.WEATHER,3)+'</div>':'')+
  '<p class="adm-note">4일차는 다음 계절이 시작되기 직전이에요.</p></section>';
}
function startSeasonPreview(index,day,changes){
 if(!adminOn||!adminOpen||tab!=='world'||editor||rec)return;
 try{
  const previous=inspector?.seasonPreview?inspector:null;
  const next=window.ForestAdmin.seasonPreview(F,state,index,day,{...previous?.conditions,...changes});
  if(previous)next.time=previous.time;
  else{
   carry.cancel();audio.cancelShots();audio.pause();closeCard();
   inspectionCamera??={...scene.camera};
   $('targets').hidden=true;$('admin-view').innerHTML='';
  }
  inspector=scene.inspector=next;
  scene.inputLocked=true;scene.tick=null;scene.display={};
  displaySeason(next.state,day);updateClock(next.state);updateSunlight();
  if(!previous||previous.index!==index||previous.day!==day)renderAdmin();
 }catch(e){notice(e.message);}
}
function renderSeasonPreview(panel){
 const v=inspector;
 panel.dataset.tab='season-preview';
 panel.innerHTML='<div class="adm-grab"></div><div class="adm-bar"><div class="adm-clock"><b>'+
  escape(v.status())+'</b>원래 숲의 시간은 멈춰 있어요.</div>'+
  '<button class="adm-x" data-action="admin-motion-close" aria-label="원래 숲으로 돌아가기">'+icon('close')+'</button></div>'+
  '<div class="adm-body">'+seasonPreviewControls(v.index,v.day,v.conditions)+'</div>';
 for(const select of panel.querySelectorAll('[data-season-condition]')){
  select.value=v.conditions[select.dataset.seasonCondition];
  select.onchange=()=>startSeasonPreview(inspector.index,inspector.day,{[select.dataset.seasonCondition]:select.value});
 }
 scene.camera.setBottomOcclusion(Math.max(0,$('garden').getBoundingClientRect().bottom-panel.getBoundingClientRect().top));
 const camera=scene.camera;
 if(camera.overview){camera.z=camera.zMin;camera.clamp();}
 scene.cameraChanged();
}
function renderMotionPreview(panel){
 const A=window.ForestAdmin,v=inspector,button=(action,label)=>'<button class="pill" data-action="'+action+'">'+label+'</button>';
 panel.innerHTML='<div class="adm-grab"></div><div class="adm-bar"><div class="adm-clock"><b>'+escape(A.MOTIONS[v.kind])+'</b>저장에 반영하지 않는 미리보기</div>'
  +'<button class="adm-x" data-action="admin-motion-close" aria-label="미리보기 닫기">'+icon('close')+'</button></div><div class="adm-body">'
  +'<p id="admin-motion-status" class="adm-note">'+escape(v.status())+'</p><div class="adm-row">'
  +button('admin-motion-replay','다시 보기')+(v.nextLabel()?button('admin-motion-next',v.nextLabel()):'')+'</div></div>';
 scene.camera.setBottomOcclusion(Math.max(0,$('garden').getBoundingClientRect().bottom-panel.getBoundingClientRect().top));
}
const windStory=title=>({title,label:'바람 잦아들게 하기',setup:s=>{
 s.weather.wind=45;
 s.environment.windTarget=s.environment.windFrom=45;
},command:['weather','sun']});
const storyHabitats={
 ridley:{title:'낙엽과 쉼터 길',label:'숲 바닥에 낙엽 놓기',setup:clearStoryLeaves,command:['floorLeaves']},
 bonbon:{title:'이끼와 바위틈',label:'이끼 자리 옮기기',setup:s=>F.layout(s,{moss:{x:.65,y:.58}}),patch:'moss'},
 neolbi:{title:'볕과 잎 그늘',label:'잎 그늘 옮기기',setup:s=>F.layout(s,{shade:{x:.1,y:.91}}),patch:'shade'},
 bosong:{title:'마른 자리와 마실 물',label:'샘터에 물 채우기',setup:s=>window.ForestAdmin.run(F,s,'spring',false),command:['spring',true]},
 jureong:{title:'낙엽과 마른 자리',label:'옮길 낙엽 놓기',setup:clearStoryLeaves,command:['floorLeaves']},
 superbum:{title:'물이 찬 샘터',label:'샘터에 물 채우기',setup:s=>window.ForestAdmin.run(F,s,'spring',false),command:['spring',true]},
 maria:{title:'호수와 물가 길',label:'동쪽 호수 열기',command:['openLake']},
 dico:{title:'바위틈으로 가는 길',label:'바위틈 꺼내기',setup:s=>F.storeObject(s,'crevice'),stored:'crevice'},
 duri:windStory('조용한 쉼터 앞'),
 madi:windStory('바람이 잔잔한 쉼터')
};
function clearStoryLeaves(s){
 F.Litter.leaves(s).length=0;
 s.objects.arrivedToday=s.objects.dayQuota;
}
function prepareStoryHabitat(){
 if(storySession?.start!=='habitat')return;
 const species=storySession.species,waiting=F.Recruitment.waitingStatus(state);
 if(waiting?.species!==species||waiting.eligible)return;
 const habitat=storyHabitats[species];
 if(habitat.command){
  commit(s=>window.ForestAdmin.run(F,s,...habitat.command),()=>$('waiting-friend-status')?.focus({preventScroll:true}));
  return;
 }
 if(habitat.stored){
  startEditor('storage');
  startRestore(habitat.stored);
  return;
 }
 const point=F.Objects.patch(state,habitat.patch);
 if(point){
  focusWorld(point);
  startEditor('owned',habitat.patch);
 }
}
function storyGarden(start,species){
 if(start==='hangout'){
  const garden=F.create();
  garden.started=true;
  garden.recruitment.serial=1;
  const A=window.ForestAdmin;
  A.run(F,garden,'weather','sun');
  if(species==='maria'||species==='duri')F.World.openLake(garden);
  if(species==='jureong')A.run(F,garden,'leaves');
  if(species!=='ridley'){
   A.run(F,garden,'welcome',species);
   F.roster(garden,garden.individuals[0].id,false);
  }
  const pet=garden.individuals.find(p=>p.species===species);
  if(species==='duri'){
   garden.worldTick=7*F.Environment.DAY_SECONDS+110;
   if(!F.Shelter.discoverSouth(garden))throw Error('돌 선반이 있는 남쪽 숲을 열지 못했어요.');
   F.relocate(garden,pet.id,{x:2.84,y:1.53});
  }
  A.run(F,garden,'stats',pet.id,'full');
  if(!F.Hangouts.preview(garden,pet))throw Error('단골 자리를 준비하지 못했어요.');
  return F.valid(garden);
 }
 const habitat=start==='habitat'?storyHabitats[species]:null;
 const firstLife=start==='first-life';
 const garden=habitat||firstLife?F.create():F.firstGarden();
 if(start==='waiting'||habitat||firstLife){
  garden.started=true;
  garden.recruitment.serial=1;
  if(species==='ridley'){
   F.welcomeNeolbi(garden);
   const p=garden.individuals[1];
   F.roster(garden,p.id,true);
   garden.individuals.shift();
   garden.events.length=0;
  }
  if(habitat||firstLife)window.ForestAdmin.run(F,garden,'weather',habitat&&species==='bonbon'?'fog':'sun');
  if(habitat)habitat.setup?.(garden);
  else if(species==='maria')F.World.openLake(garden);
  if(firstLife){
   if(species==='jureong')window.ForestAdmin.run(F,garden,'floorLeaves');
   const v=F.Recruitment.arrive(garden,species,F.personality,F.event);
   F.Recruitment.open(garden);F.Recruitment.greet(garden);
   for(let i=0;i<160&&!v.ready;i++)F.step(garden,{guestEngaged:true});
   if(!v.ready)throw Error('함께 살기 직후의 장면을 준비하지 못했어요.');
   F.settleVisit(garden);
  }else F.Recruitment.startWaiting(garden,species);
  return F.valid(garden);
 }
 if(start!=='start'){
  garden.started=true;
  if(species==='bonbon'){
   while(garden.worldTick<360&&!garden.recruitment.visitor)F.step(garden);
   if(garden.recruitment.visitor?.species!=='bonbon')throw Error('엘리시 도착 지점을 준비하지 못했어요.');
  }else{
   if(species==='maria')F.World.openLake(garden);
   F.advance(garden,70);
   if(species==='jureong')window.ForestAdmin.run(F,garden,'floorLeaves');
   F.Recruitment.arrive(garden,species,F.personality,F.event,{source:start==='brief'?'natural':'direct'});
  }
  if(start==='explore'||start==='brief'){F.Recruitment.open(garden);F.Recruitment.greet(garden);}
 }
 return F.valid(garden);
}
function showGarden(garden,showWelcome){
 closeDialog();
 clearTimeout(toastTimer);$('toast').classList.remove('show');
 switchTab('world');
 state=garden;
 scene.tick=null;scene.display={};scene.sunlightSeen=scene.silentTick=state.worldTick;
 resetHints();acc=0;last=performance.now();lastSave=0;
 scene.measure();scene.syncWorld();scene.cameraChanged();
 $('welcome').hidden=!showWelcome;scene.paused=showWelcome||!foreground;
 if(showWelcome){
  $('welcome').classList.remove('w-play');
  void $('welcome').offsetWidth;
  $('welcome').classList.add('w-play');
 }
 targets();renderAdmin();update();
 if(showWelcome)welcomeStart();
 else globalThis.ForestWelcome?.stop();
}
function startStory(start,species=storySpecies){
 if(!adminOn||!storySession&&!adminOpen||rec)return;
 if(!['start','arrival','explore','habitat','waiting','brief','first-life','hangout'].includes(start)||!F.Recruitment.ids.includes(species)||F.Recruitment.retired.includes(species))return;
 if(start==='brief'&&species!=='maria'&&species!=='jureong')return;
 if(start==='start')species='bonbon';
 let garden;
 try{garden=storyGarden(start,species);}catch(e){notice(e.message);return;}
 if(!storySession){
  if(!write(state)){saveFailure();return;}
  storySession={state,camera:scene.camera,speed:adminSpeed,lock:adminLock,advance:adminAdvance,follow:adminFollow,start,species};
 }
 adminOpen=false;adminSpeed=1;adminLock=false;adminAdvance=null;adminFollow=null;
 scene.temporaryCamera=true;
 $('shell').classList.add('story-active');
 $('shell').classList.toggle('story-hangout',start==='hangout');
 $('story-bar').hidden=false;
 const name=F.SPECIES.find(([id])=>id===species)[1];
 const storyLabel=start==='habitat'?name+' · '+storyHabitats[species].title:
  name+(start==='waiting'?' 기다리기':start==='arrival'?' 도착부터':start==='brief'?' 첫 방문':
   start==='first-life'?' · 함께 살기 직후':start==='hangout'?' · 단골 자리':' 자리 살피기');
 $('story-start-label').textContent=start==='start'?'처음부터':storyLabel;
 $('story-start-label').title=$('story-start-label').textContent;
 closeCard();scene.camera=new ForestCamera();
 showGarden(garden,start==='start');
 if(start==='explore'||start==='brief')focusGuest(garden.recruitment.visitor.id);
 if(start==='first-life')focusWorld(garden.individuals.find(p=>p.species===species),1.3);
 if(start==='hangout'){
  const pet=garden.individuals.find(p=>p.species===species);
  const place=hangoutPoint(F.Hangouts.info(garden,pet));
  // Landmarks rise above their map point, so leave more space above the walk.
  const center=place?{x:(pet.x+place.x)/2,y:(pet.y+2*place.y)/3}:null;
  if(center&&species==='madi'){
   center.y-=.09;
   scene.camera.z=.8;
  }
  findFriend(pet,center);
 }
 if(start==='waiting'||start==='habitat')switchTab('friends');
}
function endStory(){
 const previous=storySession;
 if(!previous)return;
 closeDialog();
 switchTab('world');
 storySession=null;
 $('shell').classList.remove('story-active','story-hangout');$('story-bar').hidden=true;
 scene.temporaryCamera=false;scene.camera=previous.camera;
 adminSpeed=previous.speed;adminLock=previous.lock;adminAdvance=previous.advance;adminFollow=previous.follow;
 adminTab='story';adminOpen=true;
 showGarden(previous.state,false);
}
function setAdminMode(on){if(storySession)return;adminOn=on;try{localStorage.setItem('forest-admin-mode',on?'1':'0');}catch{}if(!on){adminOpen=false;adminSpeed=1;adminLock=false;}adminButton();renderAdmin();}
function adminButton(){const b=$('admin-tool');if(!b)return;b.hidden=!adminOn||!!storySession;b.classList.toggle('on',adminOpen);b.setAttribute('aria-pressed',String(adminOpen));}
function adminClock(){const cal=F.Environment.calendar(state),tt=((state.worldTick%1200)+1200)%1200,phase={morning:'이른 햇살',noon:'한낮',dusk:'노을',night:'밤',deep:'깊은 밤',dawn:'새벽'}[F.Environment.timeKey(state)]||'';
 return '<b>'+F.Environment.SEASON_NAMES[cal.id]+' '+(Math.floor(cal.into/1200)+1)+'일째 · '+phase+' <span class="adm-sec">'+tt+'/1200초</span></b>'+F.Environment.NAMES[F.Environment.weatherKey(state)]+' · 바람 '+Math.round(state.weather.wind)+' · '+F.Environment.CLIMATES[state.environment.climate].name+(state.environment.climateMode==='fixed'?'(고정)':'')+(adminLock?' · 날씨 고정':'');}
function adminWeatherSlider(key,label){
 const id='admin-'+key,value=Math.round(adminWeatherValue(key));
 return '<label class="adm-sl adm-weather-slider"><span>'+label+'</span><div class="adm-track"><input id="'+id+'" data-admin-weather="'+key+'" type="range" min="0" max="100" step="1" value="'+value+'" aria-label="'+label+'"></div><output id="'+id+'-value" for="'+id+'">'+value+'</output></label>';
}
function adminWeatherValue(key){
 return key==='wind'?state.weather.wind:100*F.Environment.precipitation(state,state.weather.kind);
}
function syncAdminWeatherSlider(input,force=false){
 const value=String(Math.round(adminWeatherValue(input.dataset.adminWeather)));
 // A weather tick should only move the thumb when the player is not dragging it.
 if(!force&&(input.value!==input.defaultValue||input.value===value))return;
 input.defaultValue=input.value=value;
 $(input.id+'-value').value=value;
}
function syncAdminWeather(){
 const wind=$('admin-wind');if(!wind)return;
 syncAdminWeatherSlider(wind);
 const input=$('admin-intensity'),row=input.closest('.adm-sl');
 const kind=state.weather.kind,label=window.ForestAdmin.WEATHER_INTENSITY[kind];
 if(row.dataset.kind!==kind){
  row.dataset.kind=kind;
  row.hidden=!label;
  if(!label)return;
  row.querySelector('span').textContent=label;
  input.setAttribute('aria-label',label);
  syncAdminWeatherSlider(input,true);
 }else if(label)syncAdminWeatherSlider(input);
}
function adminPick(){const list=state.individuals.filter(p=>p.active);if(!list.some(p=>p.id===adminFriend))adminFriend=null;return adminFriend?list.find(p=>p.id===adminFriend):null;}
// 특별한 빛깔은 잎을 통째로 덮는다. 처음부터 금묵으로 열면 잎색·새순·반엽을 바꿔도 미리보기가 그대로라 '옵션이 안 먹는다'로 보였다. 기본으로 연다.
let sample={species:'ridley',body:'mid',leaf:'grass',tip:'',edition:'',vari:'',age:'adult',seed:1,blades:[100,0,0]};
function specimen(){
 const m=sample,coat={body:m.body,bodyGene:m.body,leaf:[m.leaf,m.leaf]};
 if(m.tip)coat.tip=m.tip;
 if(m.vari)coat.vari=m.vari;
 const young=m.age==='young',patternSeed='pattern-'+m.seed;
 return {id:'studio-preview',species:m.species,young,visualStage:young?0:3,coat,patternSeed,
   birthEdition:m.edition||undefined,blades:m.edition||m.vari?m.blades.slice():undefined};
}
function studioPanel(){
 const m=sample,H=Heredity,E=Editions;
 const field=(k,label,options)=>'<label>'+label+'<select data-studio="'+k+'">'+Object.entries(options).map(([id,name])=>'<option value="'+id+'" '+(m[k]===id?'selected':'')+'>'+name+'</option>').join('')+'</select></label>';
 return '<div class="studio"><div class="studio-hero"><canvas width="390" height="274" id="studio-pet"></canvas><div><strong id="studio-label"></strong><small id="studio-desc"></small><small id="studio-trouble" hidden></small><button class="pill" data-action="studio-pattern">무늬 다시 뽑기</button></div></div>'+
 '<div class="studio-fields">'+field('species','종',Object.fromEntries(F.SPECIES.map(([id,n])=>[id,n])))+field('age','성장 단계',{young:'어린 친구',adult:'다 자란 친구'})+
 field('body','몸통색',H.BODY_NAMES)+field('leaf','기본 잎색',H.LEAF_NAMES)+
 field('tip','새순',{'':'없음',...H.TIPS})+field('vari','일반 반엽',{'':'없음',speckle:'밝은 반점'})+'</div>'+
 field('edition','특별한 빛깔',{'':'기본',...Object.fromEntries(E.groups.flatMap(([name,keys])=>keys.map(k=>[k,name+' · '+E.catalog[k][0]])))})+
 '<small id="studio-covered" hidden>특별한 빛깔이 잎을 덮어서 기본 잎색·새순·일반 반엽은 미리보기에 나타나지 않아요.</small>'+
 '<div class="studio-leaves">'+E.parts[m.species].map((label,i)=>'<label><span>'+label+'</span><input type="range" min="0" max="100" step="1" data-blade="'+i+'" value="'+m.blades[i]+'"><output>'+m.blades[i]+'%</output></label>').join('')+
 '<small>0%는 원래 잎, 100%는 잎 전체에 무늬가 나타나요.</small></div>'+
 '<div class="kin-actions"><button class="secondary" data-action="studio-random">랜덤 조합</button><button class="primary" data-action="studio-add">정원에 추가</button></div>'+
 '<small>관리자 생성 개체는 자연 발견 수에 포함되지 않아요.</small></div>';
}
function changePattern(){
 sample.seed++;
 sample.blades=Editions.expression(sample.species,sample.species+'|'+sample.seed);
}
function mountStudio(panel){
 const canvas=$('studio-pet'),ctx=canvas.getContext('2d'),note=$('studio-trouble'),m=sample;
 let pet,changed=true,last=-Infinity;
 function refresh(){
  pet=specimen();changed=true;
  const show=!!pet.blades;
  panel.querySelector('.studio-leaves').hidden=!show;
  panel.querySelector('[data-action="studio-pattern"]').disabled=!show;
  const invalid=show&&!pet.blades.some(Boolean);
  panel.querySelector('[data-action="studio-add"]').disabled=invalid;
  // 덮여서 보이지 않는 옵션은 흐리게 하고 까닭을 적는다(고를 수는 있다. 유전자로는 남는다).
  for(const k of ['leaf','tip','vari'])panel.querySelector('[data-studio="'+k+'"]').closest('label').classList.toggle('covered',!!m.edition);
  $('studio-covered').hidden=!m.edition;
  $('studio-label').textContent=m.edition?Editions.catalog[m.edition][0]:m.vari?'반엽':Heredity.leafName(m.leaf);
  $('studio-desc').textContent=invalid?'잎을 하나 이상 골라 주세요.':bladeLine(pet)||Heredity.bodyName(m.body)+' 몸통';
 }
 for(const el of panel.querySelectorAll('[data-studio]'))el.onchange=()=>{
  const k=el.dataset.studio;m[k]=el.value;
  if(k==='species'){m.leaf=Heredity.native(m.species);changePattern();renderAdmin();return;}
  refresh();
 };
 // 막대를 끄는 동안에는 숫자만 따라가고, 손이 멈추면 한 번 칠한다(눈금마다 새로 칠하지 않는다).
 let settle=0;
 for(const el of panel.querySelectorAll('[data-blade]'))el.oninput=()=>{
  m.blades[Number(el.dataset.blade)]=Number(el.value);el.nextElementSibling.textContent=el.value+'%';
  clearTimeout(settle);settle=setTimeout(()=>{if(canvas.isConnected)refresh();},140);
 };
 refresh();
 function show(art,scale,t){
  ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,390,274);
  ctx.translate(192,241);ctx.scale(scale,scale);ctx.translate(-627,-1065.9);
  window.ForestRig.draw(ctx,art,{species:pet.species,young:pet.young,kind:'idle',phase:t/1000,reduced:!!state.settings.reducedMotion,expression:'neutral',leafState:0,seed:0});
 }
 function paint(t){
  if(!canvas.isConnected||!adminOpen||!adminOn||adminTab!=='studio'||panel.hidden)return;
  // 1.3.206 (user: "옵션 적용해도 미리보기 안댐"): 다음 장을 먼저 예약한다. 예전에는 한 장이 오류로 끊기면 미리보기가 영영 멈췄다
  requestAnimationFrame(paint);
  if(scene.ready&&t-last>65){
   last=t;
   const small=pet.young ? .75 : 1,scale=small*({neolbi:.165,superbum:.185,maria:.193,dico:.195,duri:.19,madi:.205,bonbon:.25}[pet.species]||.212);
   let trouble='';
   try{
    // 월드와 같은 길로 칠한다: 바탕색을 바로 보이고 고운 무늬는 작업자가 뒤에서 칠해 넘긴다.
    // 화면을 그리는 쪽에서 통째로 칠하면 폰에서는 옵션을 바꿀 때마다 화면이 멈췄다.
    if(changed){pet.view=window.ForestCoatArt.forPet(scene.assets,pet,true);changed=false;}
    show(pet.view,scale,t);
    trouble=pet.view.coatTrouble||'';
   }catch(error){
    // 반쯤 그린 그림과 풀리지 않은 save를 걷어내고, 까닭은 패널에 적어 둔다
    trouble=String(error?.message||error);
    canvas.width=390;
   }
   if(note.textContent!==trouble){note.textContent=trouble;note.hidden=!trouble;}
  }
 }
 requestAnimationFrame(paint);
}
function renderAdmin(){const panel=$('admin-panel');if(!panel)return;adminButton();if(storySession||!adminOn||!adminOpen||tab!=='world'){panel.hidden=true;$('admin-view').innerHTML='';if(tab==='world'&&!editor&&!inspector&&!scene.streamPreview?.active&&focusedFriend===null)scene.camera.setBottomOcclusion(0);return;}panel.hidden=false;closeCard();
 if(inspector){if(inspector.seasonPreview)renderSeasonPreview(panel);else renderMotionPreview(panel);return;}
 const A=window.ForestAdmin,b=(label,args,cls='')=>'<button class="pill '+cls+'" data-action="admin-run" data-args="'+escape(JSON.stringify(args))+'">'+label+'</button>',row=x=>'<div class="adm-row">'+x.join('')+'</div>',lbl=t=>'<div class="adm-lbl">'+t+'</div>';
 const motionButton=(id,label,species)=>'<button class="pill" data-action="admin-motion-play" data-id="'+id+'" data-species="'+species+'">'+escape(label)+'</button>';
 const p=adminPick(),friends=state.individuals.filter(q=>q.active),others=F.SPECIES.filter(([id])=>!state.individuals.some(q=>q.species===id)&&!F.Recruitment.retired.includes(id));
 const chips=friends.map(q=>'<button class="pill'+(q.id===adminFriend?' go':'')+'" data-action="admin-friend" data-id="'+escape(q.id)+'">'+escape(q.name)+'</button>').join('');
 let body='';
 if(adminTab==='friend'){
  if(!p)body='<p class="adm-note">월드에서 친구를 눌러 고르세요. 고른 친구의 수치를 바로 바꿀 수 있어요.</p>'+row([chips]);
  else{const V=window.ForestVitals,band=V.band(p),nBand=V.band(p,'n'),e=V.shown(p),sl=(key,name,val,min,max,shown,lo,hi)=>'<label class="adm-sl"><span>'+name+'</span><div class="adm-track">'+(lo!=null?'<i class="band" style="left:'+(lo-min)/(max-min)*100+'%;width:'+(hi-lo)/(max-min)*100+'%"></i>':'')+'<input type="range" min="'+min+'" max="'+max+'" step="1" value="'+val+'" data-admin-set="'+key+'" aria-label="'+name+'"></div><output>'+shown+'</output></label>';
   body='<div class="adm-who"><img '+petPortraitAttrs(p)+' alt=""><div><b>'+escape(p.name)+'</b> <small>Lv.'+F.level(p)+'</small><small class="doing">'+escape(actionReason(p))+'</small></div></div>'
    +sl('B','수분',Math.round(p.B),0,100,Math.round(p.B),band.lo,band.hi)+sl('nutrition','영양',Math.round(p.nutrition),0,100,Math.round(p.nutrition),nBand.lo,nBand.hi)+sl('energy','기운',Math.round(p.energy),0,100,e.now+' / '+e.max)+'<p class="adm-note" data-admin-leaf-damage>손상 '+leafConditionLabel(p)+'</p>'+sl('level','레벨',F.level(p),1,F.LEVELS.length,'Lv.'+F.level(p))
    +(window.ForestSkills?.INFO[p.species]?lbl('고유 스킬 · '+escape(window.ForestSkills.INFO[p.species].name))+row([p.species==='maria'||p.species==='dico'?motionButton(p.species==='maria'?'swim':'mend','스킬 보기',p.species):b('스킬 보기',['skillShow',p.id])]):'')+row([b('스킬 대기 없애기',['skillReady',p.id]),...Object.entries(A.STATS).map(([k,v])=>b(v[0],['stats',p.id,k]))])
    +lbl('다른 친구')+row([chips])
    +lbl('정원 친구 모두')+row([b('모두 적정하게',['stats','all','full']),b('모두 스킬 대기 없애기',['skillReady','all']),b('모든 친구 레벨 초기화',['resetLevels'],'warn')]);}
  body+=lbl('찾아오는 친구')+(others.length?row(others.map(([id,n])=>b(n+' 부르기',['summon',id])).concat(others.map(([id,n])=>b(n+' 바로 들이기',['welcome',id])))):'<p class="adm-note">모든 친구가 함께 살고 있어요.</p>')+(state.recruitment.visitor?row([b('입구 손님 돌려보내기',['dismiss'])]):'');}
 else if(adminTab==='studio')body=studioPanel();
 else if(adminTab==='motion'){
  const species=motionSpecies??p?.species??friends[0]?.species??'ridley';
  body=lbl('미리 볼 친구')+row(F.SPECIES.filter(([id])=>!F.Recruitment.retired.includes(id)).map(([id,name])=>'<button class="pill'+(id===species?' go':'')+'" aria-pressed="'+(id===species)+'" data-action="admin-motion-species" data-id="'+id+'">'+escape(name)+'</button>'))
   +lbl('비가 갠 뒤')+row(Object.entries(A.RAIN_MOTIONS).map(([id,label])=>motionButton(id,label,species)))
   +lbl('모션')+row(Object.entries(A.MOTIONS).filter(([id])=>!Object.hasOwn(A.RAIN_MOTIONS,id)&&(id!=='willowPerch'||F.Trees.fitsPerch('willow-1',{species}))&&(id!=='mend'||species==='dico')&&(!id.startsWith('madi')||species==='madi')).map(([id,label])=>motionButton(id,label,species)))
   +'<p class="adm-note">포자 심기 후 어린 친구가 목록에 생기는 과정과 정원 입장까지 확인할 수 있어요.</p>';
 }
 else if(adminTab==='story'){
  const species=F.SPECIES.filter(([id])=>!F.Recruitment.retired.includes(id));
  const name=species.find(([id])=>id===storySpecies)[1];
  body='<div class="adm-story"><label for="story-friend">체험할 친구</label><select id="story-friend">'
   +species.map(([id,label])=>'<option value="'+id+'"'+(id===storySpecies?' selected':'')+'>'+escape(label)+'</option>').join('')
   +'</select><h3>방문 조건 체험</h3>'
   +row(['<button class="pill" data-action="story-start" data-id="habitat">'+escape(storyHabitats[storySpecies].title)+'</button>'])
   +'<h3>친구의 첫 만남</h3>'+row([
    storySpecies==='bonbon'?'<button class="pill go" data-action="story-start" data-id="start">엘리시가 찾아온 첫날</button>':'',
    '<button class="pill" data-action="story-start" data-id="arrival">'+escape(name)+' 도착부터</button>',
    '<button class="pill" data-action="story-start" data-id="explore">자리 살피기부터</button>',
    '<button class="pill" data-action="story-start" data-id="waiting">'+escape(name)+' 기다리기</button>',
    (storySpecies==='maria'||storySpecies==='jureong')?'<button class="pill" data-action="story-start" data-id="brief">첫 방문과 재방문</button>':''])
   +'<h3>정착 후</h3>'+row([
    '<button class="pill" data-action="story-start" data-id="first-life">함께 살기 직후</button>',
    '<button class="pill" data-action="story-start" data-id="hangout">단골 자리</button>'])+'</div>';
 }
 else if(adminTab==='time')body=lbl('계절 풍경 미리보기')+seasonPreviewControls(null,null)+lbl('그 시각으로 (앞으로만)')+row(Object.entries(A.TIMES).map(([k,v])=>b(v[1],['time',k])))+lbl('실제로 진행')+row([b('1분',['advance',60]),b('10분',['advance',600]),b('하루',['advance',1200])])+lbl('실제 숲의 계절 바꾸기')+row(A.SEASONS.map((n,i)=>b(n,['season',i])))+'<p class="adm-note">위의 ⏸ · 1× · 4× · 16×로 시간을 멈추거나 빨리 감아요. 빨리 감기는 관리자 모드를 끄면 1×로 돌아와요.</p>';
 else if(adminTab==='weather'){
  body=lbl('날씨')+row(Object.entries(A.WEATHER).map(([k,v])=>b(v[3],['weather',k])))
   +adminWeatherSlider('wind','바람 세기')+adminWeatherSlider('intensity','')
   +'<div class="adm-tog"><div>날씨 고정<small>켜 두면 지금 날씨가 바뀌지 않아요(이 화면을 닫아도 관리자 모드 동안 유지)</small></div><button class="switch" role="switch" aria-checked="'+adminLock+'" data-action="admin-lock" aria-label="날씨 고정"></button></div>'
   +lbl('기후')+row([b('계절마다 바뀜',['climateAuto'],state.environment.climateMode==='fixed'?'':'go'),...Object.entries(F.Environment.CLIMATES).map(([id,c])=>b(c.name,['climate',id],state.environment.climateMode==='fixed'&&state.environment.climate===id?'go':''))]);
 }
 else if(adminTab==='object'){/* 1.2.1 (user: "햇살바위 가득채우기 눌러도 … 안 채워지고", "낙엽자리 관리자 기능 직관적이지 않음"): the values changed but the panel never showed them; each tool now sits under its live amount */const L=F.Litter,z=state.patches.find(q=>q.id==='litter'),V=window.ForestVitals,now=(t,v)=>'<div class="adm-lbl">'+t+' <b class="adm-val">'+v+'</b></div>';
 body=now('샘터 물',Math.round(state.spring.water)+' / '+F.Objects.capacity(state,'spring'))+row([b('가득 채우기',['spring',true]),b('비우기',['spring',false])])
 +now('햇살 바위 볕',Math.round(V?.rockSun?.(state)??0)+' / 100')+row([b('가득 채우기',['rockSun',true]),b('비우기',['rockSun',false])])
 +now('숲 바닥 낙엽',L.floor(state)+' / '+L.cap(state)+'장 · 더미 '+L.piles(state).length+'개')+row([b('낙엽 10장 떨어뜨리기',['floorLeaves'])])
 +now('낙엽 자리',(z?Math.round(z.O)+'장 · 거름 '+Math.round(z.U):'-')+' / '+F.Objects.capacity(state,'litter'))+row([b('낙엽 +10장',['leaves']),b('거름 +30',['compost'])])
 +'<p class="adm-note">숲 바닥 낙엽은 바람에 날리고, 한 칸에 5장이 모이면 더미가 돼요. 낙엽 자리는 처음부터 있던 사물이에요(낙엽+거름 합쳐 가득 차면 더 넣을 수 없어요).</p>'+'<p class="adm-note">쉼터를 옮기거나 좌우로 뒤집으려면 꾸미기를 열어 주세요.</p>';}
 else if(adminTab==='creature'){const host=p||friends[0],img={mite:'spidermite',mealy:'mealybug',keeper:'predatory-mite',lady:'ladybird',gnat:'root-gnat',soilmite:'soil-mite',spring:'springtail-rest',ant:'ant-body'};
  body=lbl(host?'눌러서 바로 부르기 · 잎에 붙는 이웃은 '+escape(host.name)+'에게':'눌러서 바로 부르기')+'<div class="adm-grid">'+Object.entries(A.CALL).map(([k,n])=>'<button class="adm-cell" data-action="admin-run" data-args="'+escape(JSON.stringify(['creature',k,host?.id||'']))+'">'+neighborArt(ForestCreatureArt.portrait(img[k]),'',ForestCreatureArt.portraitFrames(img[k]))+n+'</button>').join('')+'</div>'+row([b('작은 이웃 돌려보내기(개미는 남김)',['clearCreatures'])])+'<p class="adm-note">해충은 한 번에 두 종류까지 머물러요. 짐꾼개미는 리들리 곁에만 둥지를 틀어요.</p>';}
 else if(adminTab==='lake')body=F.World.areaOpen(state,'lakeshore')?row([b('호수 생명 채우기',['fillLake']),b('여름 밤 반딧불',['fireflies'])])+'<p class="adm-note">반딧불은 여름 밤으로 옮기고 맑게 바꾼 뒤 띄워요.</p>':'<button class="pill" data-action="admin-tab" data-tab-id="unlock">구역 해금 설정</button>';
 else if(adminTab==='unlock'){
  body=F.World.ADMIN_AREAS.map(id=>{
   const [label,description,dependency]=ADMIN_MAP_AREAS[id];
   const open=F.World.areaOpen(state,id),ready=F.World.areaReady(state,id);
   return '<div class="adm-tog"><div>'+label+'<small>'+(ready?description:dependency)+'</small></div>'
    +'<button class="switch" role="switch" aria-label="'+label+'" aria-checked="'+open+'" data-action="admin-area" data-area="'+id+'"'+(ready?'':' disabled')+'></button></div>';
  }).join('')+row([...(state.shelters?.unlocked?[]:[b('쉼터 추가 열기',['unlockShelter'],'warn')]),
   b('샘터·이끼·낙엽 자리 3단계까지',['unlockObjects'],'warn')]);
 }
 else body=[['path','걷는 길','친구가 가려는 곳까지 점선'],['task','할 일 글자','친구 머리 위에 지금 하는 일'],['range','스킬 범위','고른 친구의 고유 스킬이 닿는 곳'],['room','사물 상태','쉼터 빈자리 · 샘터 물 · 햇살 바위 볕 · 이끼·바위틈 물 · 낙엽 자리'],['perf','화면 속도','초당 장수와 엔진 한 번 시간']].map(([k,n,d])=>'<div class="adm-tog"><div>'+n+'<small>'+d+'</small></div><button class="switch" role="switch" aria-checked="'+adminView[k]+'" data-action="admin-view" data-key="'+k+'" aria-label="'+n+'"></button></div>').join('');
 /* 1.2.1 (user: "관리자모드에서 특정 항목 고르면 컨트롤창이 맨 위로"): rebuilding the panel reset its scroll; keep where the body and tab row were */const keep={b:panel.querySelector('.adm-body')?.scrollTop||0,t:panel.querySelector('.adm-tabs')?.scrollLeft||0,tab:panel.dataset.tab};
 panel.innerHTML='<div class="adm-grab"></div><div class="adm-bar"><div class="adm-clock" id="admin-clock">'+adminClock()+'</div>'+[[0,'⏸'],[1,'1×'],[4,'4×'],[16,'16×']].map(([v,t])=>'<button class="adm-speed'+(adminSpeed===v?' on':'')+'" data-action="admin-speed" data-v="'+v+'" aria-label="'+(v?v+'배속':'멈춤')+'">'+t+'</button>').join('')+'<button class="adm-x" data-action="admin-close" aria-label="관리자 패널 닫기">'+icon('close')+'</button></div><div class="adm-tabs" role="tablist">'+ADMIN_TABS.map(([k,n])=>'<button role="tab" class="adm-tab'+(k===adminTab?' on':'')+'" data-action="admin-tab" data-tab-id="'+k+'" aria-selected="'+(k===adminTab)+'">'+n+'</button>').join('')+'</div><div class="adm-body">'+(adminAdvance?'<div class="adm-prog"><span id="admin-progress">'+advanceText()+'</span><button class="pill" data-action="admin-advance-stop">멈추기</button></div>':'')+body+'</div>';
 if(adminTab==='studio')mountStudio(panel);
 if(adminTab==='creature')fitArt(panel);
 {const bd=panel.querySelector('.adm-body'),tb=panel.querySelector('.adm-tabs');if(tb)tb.scrollLeft=keep.t;if(bd&&keep.tab===adminTab)bd.scrollTop=keep.b;panel.dataset.tab=adminTab;const picker=$('story-friend');if(picker)picker.onchange=()=>{storySpecies=picker.value;renderAdmin();$('story-friend').focus({preventScroll:true});};}
 panel.querySelectorAll('[data-admin-set]').forEach(el=>{el.addEventListener('input',()=>{const k=el.dataset.adminSet,v=Number(el.value),o=el.closest('.adm-sl').querySelector('output');o.textContent=k==='level'?'Lv.'+v:k==='energy'?Math.round(v*window.ForestVitals.band(adminPick()).max/100)+' / '+window.ForestVitals.band(adminPick()).max:v;});el.addEventListener('change',()=>adminRun(['set',adminFriend,el.dataset.adminSet,Number(el.value)]));});
 panel.querySelectorAll('[data-admin-weather]').forEach(input=>{
  input.addEventListener('input',()=>$(input.id+'-value').value=input.value);
  input.addEventListener('change',()=>{
   const key=input.dataset.adminWeather,value=Number(input.value);
   if(value!==adminWeatherValue(key))commit(s=>A.run(F,s,key,value));
   syncAdminWeatherSlider(input,true);
  });
 });
 syncAdminWeather();
 scene.camera.setBottomOcclusion(Math.max(0,$('garden').getBoundingClientRect().bottom-panel.getBoundingClientRect().top));if(adminFollow){const c=scene.camera,d=scene.display?.[adminFollow.id]||state.individuals.find(q=>q.id===adminFollow.id);if(d){c.cx=d.x;c.cy=d.y;c.clamp();}Object.assign(adminFollow,{cx:c.cx,cy:c.cy,z:c.z});}scene.cameraChanged();}
// 1.2.1 (user: "실제로 진행에서 1분, 10분, 하루 누르면 너무오래걸리면서 해당 시간으로 이동함"): the jump ran every engine
// second in one go and froze the screen until it was done (a day is 1,200 full steps). Now it runs as many seconds as fit
// in ~40 ms per frame while the world keeps drawing, with progress and a stop button in the panel.
let adminAdvance=null;
function adminAdvanceStep(){const a=adminAdvance;if(!a)return false;if(!adminOn){adminAdvance=null;return false;}const next=copyForTick(state),t0=performance.now();
 while(a.left>0&&performance.now()-t0<40){F.step(next,{visible:false});a.left--;}
 const done=a.left<=0||a.stop;if(done)F.event(next,'admin','관리자 · '+Math.round((a.total-a.left)/60)+'분을 실제로 진행했어요.');
 if(!write(next)){adminAdvance=null;saveFailure();return true;}state=next;acc=0;update();
 const el=document.getElementById('admin-progress');if(el)el.textContent=advanceText();
 if(done){adminAdvance=null;notice(Math.round((a.total-a.left)/60)+'분을 실제로 진행했어요.');renderAdmin();targets();}return true;}
function advanceText(){const a=adminAdvance;return a?'실제로 진행하는 중 · '+Math.floor((a.total-a.left)/60)+' / '+a.total/60+'분':'';}
function adminRun(args){let msg='';if(commit(s=>{msg=window.ForestAdmin.run(F,s,...args);},()=>{
 if(args[0]==='area'||args[0]==='southScrollPreview'||args[0]==='openCreek'){
  if(!F.World.areaOpen(state,'creek')&&scene.streamPreview?.active)scene.streamPreview.cancel(false);
  adminFollow=null;scene.syncWorld();scene.cameraChanged();scene.saveCamera();
 }
 renderAdmin();targets();
})){notice(msg);
 // 1.2.1 (user: "잎에 붙는 이웃 … 붙이면 리들리한테 화면 확대하여 보여주는 기능"): a neighbour placed on a friend's leaves
 // zooms in on that friend and follows it, so the new guest is visible straight away
 if(args[0]==='creature')adminFocusNeighbour(args[1]);}}
// 1.2.1 (user: "관리자 모드에서 이웃들 버튼 클릭했을 때 해당 이웃으로 화면 클로즈업"): after calling a neighbour, close up on
// where it is — the friend it sits on (followed), the litter spot or leaf pile it lives in, or the ant nest
function adminFocusNeighbour(kind){if(kind==='spring')kind='springtail';const g=[...(state.objects?.creatures?.groups||[])].reverse().find(q=>q.kind===kind);if(!g)return;
 if(g.host&&['mite','mealy','keeper','lady'].includes(kind)){adminFriend=g.host;scene.selected=g.host;adminFocus(g.host,3);renderAdmin();return;}
 let pt=g.nest||null;if(!pt&&typeof g.site==='string'){const pile=F.Litter.piles(state).find(p=>p.id===g.site)||null;pt=pile||state.patches.find(p=>p.id===g.site)||null;}
 if(!pt&&typeof g.pile==='string')pt=F.Litter.piles(state).find(p=>p.id===g.pile)||null;
 if(!pt&&g.host){const h=state.individuals.find(p=>p.id===g.host);if(h)pt=h;}
 if(pt)adminFocusPoint(pt);}
function adminFocusPoint(pt){const cam=scene.camera;adminFollow=null;cam.setOverview?.(false);cam.z=Math.max(cam.z,2.4);cam.cx=pt.x;cam.cy=pt.y;cam.clamp();scene.cameraChanged();scene.saveCamera();}
// 1.2.1 (user: "다른친구에서 특정 케릭터 고르면 그 케릭터 위치로 화면이 가지 않는 버그 … 그 케릭터 확대해서 화면이 따라가게"):
// picking a friend zooms in (at least 2x) and keeps the camera on that friend while it walks, in the world area above the
// panel (the camera already treats the panel as covered screen). A drag or pinch by the player, closing the panel or
// picking someone else ends the follow.
let adminFollow=null;
function adminFocus(id,zoom=2){const p=state.individuals.find(q=>q.id===id);if(!p)return;const cam=scene.camera,d=scene.display?.[id]||p;cam.setOverview?.(false);cam.z=Math.max(cam.z,zoom);cam.cx=d.x;cam.cy=d.y;cam.clamp();scene.cameraChanged();adminFollow={id,cx:cam.cx,cy:cam.cy,z:cam.z};}
function adminFollowStep(){const f=adminFollow;if(!f)return;const cam=scene.camera;if(!adminOpen||!adminOn||tab!=='world'){adminFollow=null;scene.saveCamera();return;}
 if(Math.abs(cam.cx-f.cx)>1e-6||Math.abs(cam.cy-f.cy)>1e-6||Math.abs(cam.z-f.z)>1e-6){adminFollow=null;scene.saveCamera();return;}// the player moved the view
 const p=state.individuals.find(q=>q.id===f.id&&q.active);if(!p){adminFollow=null;return;}const d=scene.display?.[f.id]||p;
 cam.cx+=(d.x-cam.cx)*.12;cam.cy+=(d.y-cam.cy)*.12;cam.clamp();scene.cameraChanged();f.cx=cam.cx;f.cy=cam.cy;f.z=cam.z;}
// drawings over the world (render only): paths, what each friend is doing, the picked friend's skill reach, shelter room, speed
function adminOverlay(now){const svg=$('admin-view');if(!svg)return;const any=adminOn&&tab==='world'&&Object.values(adminView).some(Boolean);if(!any){if(svg.innerHTML)svg.innerHTML='';return;}if(now-adminDrawn<100)return;adminDrawn=now;
 const C=scene.camera,sc=q=>C.screen(q),out=[],tw=t=>[...t].reduce((n,c)=>n+(/[\u3131-\uD7A3]/.test(c)?10.6:6.2),0),txt=(x,y,t,cls='')=>{const w=tw(t)+14;out.push('<g class="tag '+cls+'" transform="translate('+x.toFixed(1)+','+y.toFixed(1)+')"><rect x="'+(-w/2).toFixed(1)+'" y="-15" width="'+w.toFixed(1)+'" height="17" rx="8"/><text y="-3">'+escape(t)+'</text></g>');};
 for(const p of state.individuals.filter(q=>q.active)){const s0=sc(p);
  if(adminView.path&&p.walkPlan){const pts=[p,...(p.walkPlan.pts||[]),{x:p.walkPlan.tx,y:p.walkPlan.ty}].map(sc);out.push('<polyline class="path'+(p.id===adminFriend?' sel':'')+'" points="'+pts.map(q=>q.x.toFixed(1)+','+q.y.toFixed(1)).join(' ')+'"/><circle class="goal" cx="'+pts.at(-1).x.toFixed(1)+'" cy="'+pts.at(-1).y.toFixed(1)+'" r="3.5"/>');}
  if(adminView.task)txt(s0.x,s0.y-scene.petSize(p)*C.scale-6,p.name+' · '+actionReason(p).replace(/<[^>]*>/g,'').slice(0,18),p.id===adminFriend?'sel':'');
  if(adminView.range&&p.id===adminFriend){const K=window.ForestSkills,k=Object.keys(K.SK).find(k=>K.SK[k].species===p.species);if(k){const L=K.LEVEL[k]||{},f=L.reach?'reach':L.range?'range':null,r=f?K.lv(p,k,f):(K.SK[k].reach||K.SK[k].range||0);if(r){const rx=r*C.width*C.scale;out.push('<ellipse class="range" cx="'+s0.x.toFixed(1)+'" cy="'+s0.y.toFixed(1)+'" rx="'+rx.toFixed(1)+'" ry="'+(rx*C.height/C.width).toFixed(1)+'"/>');}}}}
 if(adminView.room){for(const f of state.shelters?.facilities||[]){const l=F.Shelter.ledger(state,f),q=sc(F.Shelter.entry(f));txt(q.x,q.y,'쉼터 빈 '+(l.free/4)+' / '+(l.total/4)+' · '+(l.friends??0)+'명','room');}const w=sc(state.spring);txt(w.x,w.y+28,'샘터 물 '+Math.round(state.spring.water)+' / '+Math.round(F.Objects.capacity(state,'spring')),'room');/* 1.2.1 (user: "햇살바위의 햇살 양, 이끼의 물양 등도 표시"): every object's live amount, under the object */
 const V=window.ForestVitals,ob={rock:z=>'햇살 바위 볕 '+Math.round(V?.rockSun?.(state)??0)+' / 100',moss:z=>'이끼 물 '+(Math.round(z.S*10)/10)+' / '+F.Objects.capacity(state,'moss'),crevice:z=>'바위틈 고인 물 '+(Math.round(z.W*10)/10)+' / '+z.pool,litter:z=>'낙엽 자리 낙엽 '+Math.round(z.O)+' · 거름 '+Math.round(z.U),shade:z=>'잎 그늘 흙 물 '+(Math.round(z.S*10)/10)};
 for(const z of state.patches){const f=ob[z.id];if(!f)continue;const q=sc(z);txt(q.x,q.y+26,f(z),'room');}
 for(const pd of (window.ForestSkills?.puddles?.(state)||[])){const q=sc(pd);txt(q.x,q.y+16,'웅덩이 물 '+(Math.round((pd.water??pd.W??0)*10)/10),'room');}}
 if(adminView.perf){adminPerf.frames++;if(now-adminPerf.since>1000){adminPerf.fps=Math.round(adminPerf.frames*1000/(now-adminPerf.since));adminPerf.frames=0;adminPerf.since=now;}out.push((()=>{const t='화면 '+adminPerf.fps+'장/초 · 엔진 '+adminPerf.tick.toFixed(1)+'ms · '+adminSpeed+'×',w=tw(t)+16;return '<g class="tag perf" transform="translate(12,26)"><rect x="0" y="-15" width="'+w.toFixed(1)+'" height="18" rx="8"/><text x="'+(w/2).toFixed(1)+'" y="-2">'+t+'</text></g>';})());}
 svg.innerHTML=out.join('');}
// The guided first visit reuses recruitment, the live shop and the layout transaction.
// Only the choice of which editor to display is transient.
const guestTools=globalThis.ForestGuestTools;
let guestKit=false;
const choosingGuest=()=>!storySession&&!F.Recruitment.onTrail(state)&&F.Recruitment.pendingStarter(state)?.species===null;
const guestName=id=>F.SPECIES.find(([key])=>key===id)[1];
const guestPiece=id=>id==='moss'?'이끼':'바위틈';
function guestChoice(){
 return '<section id="recruitments" class="panel guest-choice" aria-labelledby="recruitments-title">'
  +'<h3 id="recruitments-title">첫 손님은 누구로 할까요?</h3><p class="sub">친구가 좋아하는 자리를 무료로 꾸밀 수 있어요.</p>'
  +'<div class="guest-pair">'+Object.entries(F.Recruitment.STARTER_SETS).map(([id,pieces])=>{
   const name=guestName(id);
   return '<button data-menu-card class="guest-item" data-action="recruit-wait" data-species="'+id+'">'
    +'<img src="'+portrait(id)+'" alt=""><strong>'+name+'</strong><small>'+pieces.map(guestPiece).join('와 ')+'</small>'
    +'<span class="guest-label">'+name+' 고르기</span></button>';
  }).join('')+'</div></section>';
}
function guestKitLink(){
 const kit=storySession?null:guestTools.kit(state,F);
 return kit?.missing.length?'<button class="text-button guest-link" data-action="guest-kit">'+guestName(kit.species)+'의 첫 자리 꾸미기 ›</button>':'';
}
function renderGuestKit(kit){
 $('editor').dataset.mode='guest-kit';
 const {species,pieces,missing,stored,canChange}=kit;
 shopRenderKey=shopKey();
 const title=guestName(species)+'의 자리';
 const hint=species==='dico'?'바위틈에 몸을 숨기고 쉬는 걸 좋아해요.':'이끼와 바위틈을 가까이 놓아 주세요.';
 $('editor').innerHTML='<div class="ed-head guest-head"><img src="'+portrait(species)+'" alt=""><h2>'+title+'</h2>'
  +(canChange?'<button class="text-button" data-action="guest-rechoose">다시 고르기</button>':'')
  +'<button class="ed-icon" data-action="cancel-layout" aria-label="꾸미기 닫기">'+icon('close')+'</button></div>'
  +'<p>'+hint+'</p><div class="ed-catalog guest-pair" aria-label="'+title+' 꾸미기">'+pieces.map(id=>{
   const placed=!missing.includes(id),kept=stored.includes(id),name=guestPiece(id);
   return '<button data-menu-card class="guest-item" data-action="'+(kept?'guest-restore':'shop-place')+'" data-id="'+id+'" '+(placed?'disabled':'')+'>'
    +'<small>'+(placed?'✓ 배치 완료':kept?'보관 중':'무료')+'</small>'+editThumb(id)
    +'<span class="guest-label">'+name+(placed?' 놓았어요':kept?' 꺼내기':' 놓기')+'</span></button>';
  }).join('')+'</div>';
}
function guestPlacement(draft,guide,problem){
 const {name,type,point}=draft;
 const price=state.firstDay?.trail?.discovery&&type==='crevice'?F.Sunlight.prices.crevice:0;
 const other=guide&&guestPiece(guide.id);
 const far=guide&&!guestTools.inside(guide,point,F);
 const status=far?other+'에서 멀어요':problem?'배치 불가':'✓ 배치 가능';
 const tip=problem||(state.firstDay?.trail?.discovery?(guide?'초록 점선 안에 놓으면 이끼와 함께 촉촉한 은신처가 돼요.':'리들리가 쉴 이끼예요. 원하는 땅을 눌러 주세요.'):guide?'초록 점선 안쪽의 빈 땅을 눌러 주세요.':'놓을 자리를 누르거나 사물을 끌어 옮겨요.');
 return '<div class="ed-head ed-placement"><button class="ed-icon" data-action="cancel-layout" aria-label="꾸미기로 돌아가기">'+icon('back')+'</button>'
  +'<h2>'+guestPiece(type)+' 놓기</h2><span class="ed-status'+(draft.valid?'':' ed-error')+'">'+status+'</span></div>'
  +'<p class="ed-placement-tip" role="status">'+escape(tip)+'</p>'
  +'<div class="ed-actions">'+(guide?'<button class="secondary" data-action="guest-recommend">추천 자리로</button>':'<button class="secondary" data-action="cancel-layout">취소</button>')
  +'<button class="primary ed-confirm" data-action="shop-save" '+(draft.valid?'':'disabled')+'>'+(price?'햇볕 '+price+'로 구매':'이 자리에 놓기')+'</button></div>';
}
function updateFirstGuest(){
 const id=!storySession&&!inspector&&!F.Recruitment.onTrail(state)&&F.Recruitment.pendingStarter(state)?.species;
 let strip=$('first-guest');
 if(!id){strip?.remove();return;}
 const visitor=state.recruitment.visitor,waiting=state.recruitment.waiting;
 const arrived=visitor?.species===id;
 const kit=guestTools.kit(state,F);
 if(!arrived&&(!kit||kit.missing.length)){
  strip?.remove();return;
 }
 const name=guestName(id),limit=F.Recruitment.STARTER_WAIT_SECONDS;
 // During the countdown, eligibility has already been checked in the simulation tick.
 const status=!arrived&&!waiting.seconds&&F.Recruitment.waitingStatus(state);
 const blocked=status&&!status.eligible;
 const mode=arrived?'arrived':blocked?'blocked':'waiting';
 const key=id+'-'+mode;
 if(!strip){
  strip=document.createElement('aside');strip.id='first-guest';
  strip.setAttribute('aria-label','첫 손님');$('world').append(strip);
 }
 if(strip.dataset.mode!==key){
  strip.dataset.mode=key;
  const heading=arrived?F.Recruitment.josa(name,'이','가')+' 왔어요':name+(blocked?'의 자리를 살펴보세요':'의 자리가 준비됐어요');
  strip.innerHTML='<img src="'+portrait(id)+'" alt=""><div><strong role="status">'+heading+'</strong><span></span>'
   +(mode==='waiting'?'<progress aria-label="첫 손님이 오기까지" max="'+limit+'"></progress>':'')+'</div>'
   +(arrived?'<button class="primary" data-action="visit">만나기</button>':'');
 }
 updateText(strip.querySelector('span'),arrived?(visitor.ready?'함께 살 준비를 마쳤어요.':'숲에서 기다려요.'):blocked?status.reason:
  F.Recruitment.josa(name,'이','가')+' 오기까지 '+(limit-waiting.seconds)+'초');
 if(mode==='waiting')strip.querySelector('progress').value=waiting.seconds;
}
function recruitmentPanel(){
 if(F.Recruitment.onTrail(state))return '<section class="panel"><h3>숲에 찾아오는 친구</h3><p class="sub">첫날에는 친구들이 좋아하는 자리를 찾아 스스로 들러요.</p></section>';
 const first=F.Recruitment.pendingStarter(state);
 return '<section id="recruitments" class="panel" aria-labelledby="recruitments-title"><h3 id="recruitments-title">'+(first?'첫 손님 맞이하기':'숲에 찾아오는 친구')+'</h3>'
  +'<p class="sub">'+(first?'엘리시나 디코를 골라요. 좋아하는 자리를 무료로 마련할 수 있어요.':
   state.firstDay?.starter?.complete?'만나고 싶은 친구를 고르고, 그 친구가 좋아하는 환경을 60초 동안 유지해요.':'먼저 만나고 싶은 친구를 한 명 기다릴 수 있어요.')+'</p><div id="recruitment-list"></div></section>';
}
function updateVisitPlace(button,location){
 if(!button)return;
 button.hidden=!location;
 if(location)updateText(button,location.label);
}
function updateWaitingFriends(){
 const box=$('waiting-friend'),list=$('recruitment-list');
 if(tab!=='friends'||!box||!list)return;
 const r=state.recruitment,wait=r.waiting,visitor=r.visitor?.species,first=F.Recruitment.pendingStarter(state);
 const status=wait&&F.Recruitment.waitingStatus(state);
 const waitingInfo=status&&globalThis.ForestVisitGuidance.availability(state,wait.species,F,status);
 box.hidden=!status;
 if(status){
  const returning=r.returnSpecies&&r.records[r.returnSpecies];
  const reunion=returning&&!visitor&&status.ready&&status.eligible&&F.Recruitment.returnStatus(state,returning).ok;
  const name=F.SPECIES.find(([id])=>id===wait.species)[1];
  const text=visitor&&state.firstDay?.starter?'지금 손님의 만남이 끝나면 기다리기 시작해요.':!status.eligible?(waitingInfo.guidance??status.reason):
   status.firstDayPending?'첫 손님이 먼저 찾아오는 동안 숲을 둘러봐도 좋아요.':
   !status.ready?(state.firstDay?.starter?(first?'첫 손님이':'친구가')+' 오기까지 '+status.remaining+'초':'이 친구가 들르기 좋은 자리예요.'):
   visitor?'지금 손님의 만남이 끝나면 들를 수 있어요.':
   reunion?'다시 만나기로 한 손님이 먼저 들러요.':'숲에 들를 준비가 됐어요.';
  updateText($('waiting-friend-name'),name);
  updateText($('waiting-friend-status'),text);
  updateVisitPlace(box.querySelector('[data-action="visit-place"]'),waitingInfo.location);
  box.querySelector('[data-action="waiting-cancel"]').hidden=!!first;
  const prepare=box.querySelector('[data-action="story-prepare"]');
  if(prepare){
   prepare.hidden=status.eligible||wait.species!==storySession.species;
   updateText(prepare,storyHabitats[storySession.species].label);
  }
 }
 const rows=F.SPECIES.filter(([id])=>F.Recruitment.canWait(state,id));
 const key=JSON.stringify([wait?.species,r.target,first?.species,rows.map(([id])=>id)]);
 if(list.dataset.rows!==key){
  list.dataset.rows=key;
  list.innerHTML=(first?.species&&wait?guestKitLink():'')+rows.map(([id,name])=>'<div class="recruit-row" data-recruit-species="'+id+'"><strong>'+escape(name)+'</strong>'
   +'<span class="recruit-readiness"></span><p class="recruit-clue"></p>'
   +'<details class="recruit-conditions"><summary>방문 조건</summary><ul></ul></details><div class="recruit-actions">'
   +(wait?.species===id?'':'<button class="text-button" data-action="visit-place" data-species="'+id+'" hidden></button>'
    +'<button class="text-button" data-action="recruit-wait" data-species="'+id+'" aria-label="'+escape(name)+' 기다리기">'+(first?'첫 손님으로 정하기':'기다리기')+'</button>')
   +(r.target===id?'<button class="text-button" data-action="recruit-unmark" data-species="'+id+'">관심 표시 해제</button>':'')
   +'</div></div>').join('');
  delete list.dataset.clues;
 }
 const timingKey=[Math.floor(state.worldTick/5),state.layoutRevision,state.weather.kind,F.World.frozen(state),state.firstDay?.starter?.shelterRested,state.firstDay?.starter?.leafDamageSeen].join('|');
 if(list.dataset.clues===timingKey)return;
 list.dataset.clues=timingKey;
 for(const row of list.querySelectorAll('[data-recruit-species]')){
  const species=row.dataset.recruitSpecies;
  const {badge,guidance,checks,canInvite,location}=species===status?.species?waitingInfo:
   globalThis.ForestVisitGuidance.availability(state,species,F);
  updateVisitPlace(row.querySelector('[data-action="visit-place"]'),location);
  const invite=row.querySelector('[data-action="recruit-wait"]');
  if(invite)invite.disabled=!canInvite;
  const readiness=row.querySelector('.recruit-readiness');
  updateText(readiness,badge);
  readiness.dataset.ready=String(badge==='준비됨');
  updateText(row.querySelector('.recruit-clue'),guidance??'숲이 편안해지면 찾아와요.');
  const conditions=row.querySelector('.recruit-conditions ul');
  const html=checks.map(({label,ok})=>'<li><span>'+escape(label)+'</span><small>'+ (ok?'충족':'필요')+'</small></li>').join('');
  if(conditions.dataset.items!==html){conditions.innerHTML=html;conditions.dataset.items=html;}
 }
}
function updateWaitingGuest(){
 const v=state.recruitment.visitor,nav=$('nav').querySelector('[data-tab="friends"]');
 if(nav&&nav.hasAttribute('data-guest-waiting')!==!!v){
  nav.toggleAttribute('data-guest-waiting',!!v);
  if(v)nav.setAttribute('aria-label','친구들 · 숲에 온 손님 있음');else nav.removeAttribute('aria-label');
 }
 const banner=$('waiting-guest');
 if(!banner)return;
 banner.hidden=!v;
 if(v){
  const text=F.Recruitment.josa(v.pet.name,'이','가')+(v.ready?' 함께 살 준비를 마쳤어요.':v.journey.phase==='intro'&&(v.origin||v.debut)?(v.debut?.id==='bamboo-lunch'?' 도시락을 놓아둔 길로 돌아와요.':v.species==='duri'?' 도시락을 들고 와요.':' 모습을 드러내요.'):v.journey.phase==='intro'?' 첫인사를 기다려요.':' 정원을 둘러보고 있어요.');
  updateText(banner.firstElementChild,text);
  updateText(banner.lastElementChild,v.journey.phase==='intro'?'만나러 가기':'손님 보러 가기');
 }
}
function applyGardenLayout(s,positions,brookCurve){
 const id=s.recruitment.waiting?.species??(s.recruitment.target==='neolbi'?'neolbi':null);
 const canVisit=()=>F.Recruitment.conditions(s,id,F.Space,F.Social).ok;
 const before=id&&canVisit();
 F.layout(s,positions,{purchase:true,brookCurve});
 if(!id||before||!canVisit())return false;
 const clue=globalThis.ForestVisitGuidance.hint(s,id,F);
 const text=id==='neolbi'?'햇살이 드는 곳에서 그늘까지 길이 이어졌어요.':'친구가 쉬어 갈 자리가 생겼어요.';
 F.event(s,id==='neolbi'?'elephan-shade-path':'waiting-habitat',text,clue?.point?{viewPoint:clue.point}:{});
 return true;
}
function updateVisitHistory(){
 const box=$('visit-history');
 if(!box||tab!=='friends')return;
 const entries=F.Recruitment.remembered(state);
 const pending=state.recruitment.returnSpecies;
 const queuedVisit=entries.find(v=>v.species===pending);
 const gate=queuedVisit&&!state.recruitment.visitor?F.Recruitment.returnStatus(state,queuedVisit):null;
 const waitingText=gate&&!gate.ok?gate.reason:'다음에 들를 자리를 기다려요.';
 const key=JSON.stringify([pending,waitingText,entries.map(v=>[v.id,v.journey.phase,v.journey.shortFinished])]);
 if(box.dataset.records===key)return;
 box.dataset.records=key;box.hidden=!entries.length;
 const list=box.querySelector('ul');
 list.innerHTML=entries.map(v=>{
  const queued=pending===v.species,phase=v.journey.phase;
  const clue=v.species==='maria'?'다시 만나면 두 번째 물가를 걸어봐요.':'다시 만나면 낙엽을 모아둘 자리를 살펴봐요.';
  const label=queued?waitingText:phase==='ready'?'다시 만나면 함께 살기를 고를 수 있어요.':v.journey.shortFinished?clue:
   phase==='explore'?'다시 만나면 이어서 둘러봐요.':'숲에 잠시 들렀어요.';
  return '<li class="visit-history-row"><div><strong>'+escape(v.pet.name)+'</strong><p>'+escape(label)+'</p></div>'
   +'<button class="text-button" data-action="'+(queued?'visit-return-cancel':'visit-return')+'" data-species="'+escape(v.species)
   +'" aria-label="'+escape(v.pet.name)+(queued?' 다시 만나기 취소':' 다시 만나기')+'">'+(queued?'기다리기 취소':'다시 만나기')+'</button></li>';
 }).join('');
}
function renderVisit(){
 const v=state.recruitment.visitor;
 if(!v){switchTab('friends');return;}
 const place=F.Recruitment.arrivalLabel(state,v.species);
 $('page').innerHTML='<button class="text-button" data-action="visit-close">‹ 정원으로 돌아가기</button>'
  +'<h2>'+escape(F.Recruitment.josa(v.pet.name,'과','와'))+' 첫 만남</h2>'
  +'<canvas id="visit-canvas" width="720" height="580" aria-label="'+place+'에서 만나는 '+escape(v.pet.name)+'"></canvas>'
  +'<div class="visit-intro"><p id="visit-status" role="status">'+place+'에서 조용히 기다리고 있어요.</p>'
  +'<div class="guest-actions"><button id="visit-greet" class="primary" data-action="visit-greet">반갑게 인사하기</button>'
  +'<button class="text-button" data-action="visit-defer" data-id="'+escape(v.id)+'">다음에 만나기</button></div></div>';
 drawVisit(performance.now()/1000);
}
function drawVisit(t){
 const canvas=$('visit-canvas'),v=state.recruitment.visitor;
 if(!canvas||!v)return;
 scene.drawGreeting(canvas,v.pet,{point:visitReaction?.point??v.pet,time:t,
  reactionAge:visitReaction?.id===v.id?Math.max(0,t-visitReaction.at):null});
}
function syncEditorViewport(){
 // Use layout coordinates while the sheet slides so the camera's safe area stays fixed.
 const panel=editor?$('editor'):null,top=panel&&!panel.hidden?
  (panel.offsetParent===$('world')?$('world').getBoundingClientRect().top+panel.offsetTop:panel.getBoundingClientRect().top):null;
 const toast=$('toast');
 if(top===null)toast.style.removeProperty('--decor-toast-bottom');
 else toast.style.setProperty('--decor-toast-bottom',Math.max(8,window.innerHeight-top+8)+'px');
 if(scene.streamPreview?.active){scene.cameraChanged();return;}
 if(!editor&&focusedFriend!==null)return;
 const canvas=$('garden').getBoundingClientRect();
 scene.camera.setBottomOcclusion(top===null?0:Math.max(0,canvas.bottom-top));
 if(scene.brookDraft){frameBrook();return;}
 scene.cameraChanged();
}
const editorViewportObserver=new ResizeObserver(syncEditorViewport);editorViewportObserver.observe($('editor'));editorViewportObserver.observe($('garden'));
let editorCategory='all',editorMore=false,editorReturn=null,editorMode='owned',placementChecking=false;
let shopShowAll=false;
let shopScope='materials',shopCategory='all',shopDraft=null,shopScroll=0,shopRenderKey='';
let editorFiltersOpen=false;
let editorRegion='all',editorQuery='',storageScroll=0,storageRenderKey='',pebbleBatch=null,moduleBatch=null,ownedScroll=0,ownedDetail=false;
const EDIT_REGIONS=[['all','전 지역'],['forest','이끼의 숲'],['lower','그늘 대숲'],['lakeshore','동쪽 호수'],['south','남쪽 숲'],['creek','시냇가'],['meadow','바람들판']];
const editRegionLabel=id=>EDIT_REGIONS.find(([key])=>key===id)?.[1]??'';
const regionReady=id=>id==='all'||id==='forest'||F.World.areaOpen(state,id);
const matchesEditorQuery=name=>name.toLocaleLowerCase('ko').replace(/\s/g,'').includes(editorQuery.toLocaleLowerCase('ko').replace(/\s/g,''));
function specialtyRegions(type){
 if(F.FieldCraft.spec(type))return F.FieldCraft.spec(type).sold.includes('forest')?EDIT_REGIONS.slice(1).map(x=>x[0]).filter(regionReady):F.FieldCraft.spec(type).sold;
 if(F.BambooDecor.spec(type))return [F.BambooDecor.spec(type).region];
 if(type==='bamboo-fern'||F.BambooGrove.isBench(type)||F.BambooGrove.isSpring(type))return ['lower'];
 if(ForestCreekNeighbors.kind(type)||type==='stream-crossing'||type==='stream-kit')return ['creek'];
 if(type===F.World.BROOK_ID||type==='stone-shelf'||type==='rock-shelter')return ['south'];
 if(type==='willow'||type==='reed')return ['lakeshore','creek'];
 if(type==='cherry')return ['forest','south'];
 if(type==='zelkova')return ['forest','creek'];
 if(type==='silvergrass'||type==='meadow-ruin'||type==='fortress-ruin')return ['meadow'];
 return ['forest'];
}
function layoutRegion(card){
 const {kind,id,x,y}=card,W=F.World;
 if(kind===W.BROOK_ID)return 'south';
 if(F.BambooDecor.spec(kind))return F.BambooDecor.spec(kind).region;
 if(F.BambooGrove.isBench(id)||F.BambooGrove.isSpring(id)||kind==='bamboo-fern')return 'lower';
 if(ForestCreekNeighbors.kind(kind)||kind==='stream-crossing')return 'creek';
 if(!Number.isFinite(x)||!Number.isFinite(y))return specialtyRegions(kind)[0];
 if(W.areaOpen(state,'lower')&&W.inside(state,card,W.BAMBOO_BAND))return 'lower';
 if(y>=W.SOUTH_STREAM.y&&W.creekRegionPoint(state,card))return 'creek';
 const physical=W.regionAt(state,card);
 return editRegionLabel(physical)?physical:'forest';
}
const SHOP_FIRST=['moss','shade','rock','zelkova','cherry','willow','bamboo-fern','reed','stream-kit','stream-crossing','creek-bank-seat','creek-moss-log','creek-riffle-stone','creek-touch-me-not','creek-watermilfoil'];
const SHOP_BENEFITS={
 moss:'물과 기운을 나눠 주고, 말라도 쉬는 친구의 몸을 따뜻하게 해요.',
 'bamboo-decor-lantern':'겨울과 눈 오는 날, 노을부터 밤까지 주변을 따뜻하게 해요.',
 shade:'햇빛과 빗방울을 덜 맞는 그늘을 만들어요.',
 rock:'볕을 모아 광합성을 돕고 젖은 몸을 말려요.',
 crevice:'바람을 피하고 틈에 고인 물을 나눠줘요.',
 litter:'낙엽이 거름이 되면 친구가 영양을 얻어요.',
 spring:'처음에는 비어 있고 비나 녹은 눈으로 차요.',
 'stone-shelf':'두 친구가 나란히 앉아 쉬는 자리예요.',
 zelkova:'그늘을 만들고 큰 친구도 착생할 수 있어요.',
 willow:'호숫가와 시냇가에서 친구의 뿌리 수분 흡수를 도와요.',
 reed:'호숫가나 시냇가의 얕은 물에 심을 수 있어요.',
 'bamboo-fern':'새순에서 어린 포기, 다 자란 포기로 자라요.',
 'creek-moss-log':'친구가 쉬고 물총새가 찾아오는 둑의 자리예요.',
 'creek-riffle-stone':'가재와 다슬기가 찾아오는 둑의 자리예요.',
 'creek-bank-seat':'시냇물을 바라볼 자리예요. 물이 차오르면 친구는 둑으로 올라가요.',
 'creek-touch-me-not':'마른 둑에 심으면 잎이 자라고 제철에 꽃이 피어요.',
 'creek-watermilfoil':'얕은 물에 심으면 버들치가 잎 사이에 숨어요.',
 cherry:'계절마다 꽃과 잎이 바뀌고 착생 자리가 생겨요.',
 shelter:'비와 바람을 피하고 기운을 회복해요.'
};
const CATALOG_GROUPS=[['all','전체'],['natural','자연물'],['ground','길·바닥'],['plant','식물'],['shelter','쉼터'],['object','소품']];
const SHOP_GROUPS=CATALOG_GROUPS.filter(([id])=>['all','ground','object'].includes(id));
const EDIT_ART=['moss','shade','crevice','shelter','rock','spring','litter',null,'rock-shelter','zelkova','willow','cherry'];
const editGroup=id=>F.BambooDecor.spec(id)?'bamboo':F.Trees.kind(id)||Object.hasOwn(F.Trees.TYPES,id)?'tree':
 id==='reed'||id==='bamboo-fern'||F.World.BambooFerns.is(id)||id==='silvergrass'||id.startsWith('silvergrass-')||F.World.Reeds.is(id)||ForestCreekNeighbors.isPlant(id)?'plant':
 id==='shelter'||id==='rock-shelter'||id.startsWith('shelter-')||F.BambooGrove.isBench(id)||ForestCreekNeighbors.isSeat(id)?'shelter':'object';
const editKind=id=>id===F.World.BROOK_ID?id:F.BambooDecor.typeOf(id)??(F.BambooGrove.isBench(id)?id:F.World.BambooFerns.is(id)?'bamboo-fern':F.World.Reeds.is(id)?'reed':F.Trees.kind(id)||(F.World.SHELF_IDS.includes(id)?'stone-shelf':F.Objects.kindOf(id)));
const plantItem=kind=>!!F.WildPlants.plantGroup(kind);
// Filter only direct world taps. Guided visits, the editor and card shortcuts
// still resolve their explicit targets, including trees and the moss bed.
scene.skipPlantCard=hit=>{
 if(editor||inspector||storySession||adminOpen)return false;
 if(!hit)return true;
 const {kind,id}=hit;
 if(kind==='silvergrass'||kind==='bamboo-foliage')return true;
 if(kind==='creek-prop')return ForestCreekNeighbors.isPlant(id);
 if(kind==='natural')return plantItem(F.FieldCraft.find(state,id)?.type)&&!tutorialPiece();
 return kind==='patch'&&typeof id==='string'&&(F.BambooGrove.isShoot(id)||id.startsWith('bamboo-regrowth:')||
  id==='lower-bamboo'||plantItem(editKind(id)));
};
const plantList=()=>editorMode==='owned'&&editorCategory==='plant';
function catalogGroup(type){
 if(plantItem(type))return 'plant';
 if(F.FieldCraft.spec(type))return "natural";
 const decor=F.BambooDecor.spec(type);
 if(decor){
  if(decor.group)return decor.group;
  const kind=decor.type.slice('bamboo-decor-'.length);
  if(['log-seat','seat-stone','platform','leaf-canopy'].includes(kind))return 'shelter';
  return decor.base?'object':'ground';
 }
 if([F.World.BROOK_ID,'stream-kit','stream-crossing','rock','creek-riffle-stone'].includes(type))return 'ground';
 return editGroup(type);
}
const SHIFT={left:[-.025,0],right:[.025,0],up:[0,-.025],down:[0,.025]};
function editorPad(action){
 return '<div class="position-pad" aria-label="선택한 자리 이동">'
  +[['left','←','왼쪽'],['up','↑','위'],['down','↓','아래'],['right','→','오른쪽']].map(([id,arrow,label])=>
   '<button '+(action?'data-action="'+action+'" data-dir':'data-move')+'="'+id+'" aria-label="'+label+'으로 조금 이동">'+arrow+'</button>').join('')+'</div>';
}
function editorMenu(content){
 return '<button class="ed-menu secondary" data-action="editor-more" aria-label="세부 조정" aria-expanded="'+editorMore+'">조정</button>'
  +(editorMore?'<div class="ed-options">'+content+'</div>':'');
}
const editImageThumb=src=>'<img class="ed-thumb ed-image-thumb" src="'+escape(src)+'" alt="" draggable="false">';
const winterBalsamThumbs=[];
function editThumb(kind,id){
 const material=F.FieldCraft.spec(kind);
 if(material){
  if(material.frame[2]===material.atlas[0]&&material.frame[3]===material.atlas[1])return editImageThumb(material.art);
  return '<svg class="ed-thumb ed-bamboo-frame" viewBox="'+material.frame.join(' ')+'" aria-hidden="true"><image href="'+material.art+'" width="'+material.atlas[0]+'" height="'+material.atlas[1]+'"/></svg>';
 }
 if(kind===F.World.BROOK_ID)return editImageThumb(ForestCreekNeighbors.artPath('creek-riffle-stone'));
 if(kind==='stone-shelf')return editImageThumb(scene.assets.stoneShelf?.src??ForestRegionScenery.CATALOG['south-stone-shelf'].art);
 const decor=F.BambooDecor.spec(kind);
 if(decor){
  const painted=scene.decorModuleThumbnail(decor.type);
  if(painted)return editImageThumb(painted);
  const frame=F.BambooDecor.pose({id:id??kind})?.frame??decor.frame;
  const grass=kind==='meadow-decor-sparse-grass'?scene.assets.windMeadowGrassLow:
   kind==='meadow-decor-dense-grass'?scene.assets.windMeadowGrass:null;
  if(grass?.src)return editImageThumb(grass.src);
  return '<svg class="ed-thumb ed-bamboo-frame" viewBox="'+frame.join(' ')+'" aria-hidden="true"><image href="'+decor.art+'" width="'+decor.atlas[0]+'" height="'+decor.atlas[1]+'"/></svg>';
 }
 if(F.BambooGrove.isBench(kind))return '<span class="ed-thumb ed-creek-thumb" style="background-image:url('+ForestBambooPlacement.SPRITE_DIR+kind+'.webp)" aria-hidden="true"></span>';
 if(F.BambooGrove.isSpring(kind))return '<span class="ed-thumb ed-creek-thumb" style="background-image:url('+ForestBambooPlacement.SPRITE_DIR+'bamboo-spring-bed.webp)" aria-hidden="true"></span>';
 if(kind==='bamboo-fern')return '<span class="ed-thumb" style="background-image:url(assets/forest/regions/bamboo-grove/sprites/north-bamboo-understory.webp);background-size:300% 200%;background-position:0 0" aria-hidden="true"></span>';
 if(kind==='reed')return '<span class="ed-thumb ed-reed-thumb" aria-hidden="true"></span>';
 if(kind==='stream-kit')return '<span class="ed-thumb ed-stream-kit-thumb" aria-hidden="true"></span>';
 if(kind==='stream-crossing')return '<span class="ed-thumb ed-stream-crossing-thumb" aria-hidden="true"><i></i><i></i><i></i></span>';
 if(kind==='stream-fall')return '<span class="ed-thumb ed-stream-crossing-thumb" aria-hidden="true"><i></i><i></i></span>';
 if(kind==='meadow-puddle')return '<span class="ed-thumb" style="background:radial-gradient(ellipse at 46% 56%,#a7bfc0 19%,#8ea9a5 32%,#d6c39e 39%,transparent 52%)" aria-hidden="true"></span>';
 if(kind==='silvergrass')return '<span class="ed-thumb ed-creek-thumb" style="background-image:url(assets/forest/wind-meadow-silvergrass.webp)" aria-hidden="true"></span>';
 if(kind==='fortress-ruin')return '<span class="ed-thumb ed-creek-thumb" style="background-image:url(assets/forest/'+id+'.webp)" aria-hidden="true"></span>';
 if(kind==='meadow-ruin')return '<span class="ed-thumb ed-creek-thumb" style="background-image:url(assets/forest/wind-meadow-ruined-arch.webp)" aria-hidden="true"></span>';
 if(ForestCreekNeighbors.isSeat(kind)){
  const art=F.BambooDecor.spec(F.BambooDecor.SUN_ROCK);
  return '<svg class="ed-thumb ed-bamboo-frame" viewBox="'+art.frame.join(' ')+'" aria-hidden="true"><image href="'+art.art+'" width="'+art.atlas[0]+'" height="'+art.atlas[1]+'"/></svg>';
 }
 if(kind===ForestCreekNeighbors.BALSAM){
  const plant=ForestCreekNeighbors.records(state).find(q=>q.id===id);
  const phase=plant&&ForestCreekNeighbors.growth(state,plant);
  if(phase?.winter){
   const tile=ForestCreekNeighbors.winterBalsamTile(phase.stage);
   if(tile)return editImageThumb(winterBalsamThumbs[phase.stage]??=tile.toDataURL('image/png'));
  }
 }
 if(ForestCreekNeighbors.kind(kind))
  return '<span class="ed-thumb ed-creek-thumb" style="background-image:url('+ForestCreekNeighbors.artPath(kind)+')" aria-hidden="true"></span>';
 const index=EDIT_ART.indexOf(kind);
 return '<span class="ed-thumb" aria-hidden="true" style="background-position:'+((index%4)*100/3)+'% '+(Math.floor(index/4)*50)+'%"></span>';
}
const SMALL_PLANT_STAGES=['새순','어린 포기','다 자란 포기'];
function storedPlantCards(state){
 const W=F.World,T=F.Trees,C=ForestCreekNeighbors,cards=[];
 const add=(plant,kind,name,stage,labels,action='unstore-object')=>
  cards.push({id:plant.id,x:plant.x,y:plant.y,kind,name,stage,stageLabel:labels[stage],action,kept:true});
 for(const tree of T.stored(state)){
  const kind=T.kind(tree.id);
  add(tree,kind,T.TYPES[kind].name,T.stage(tree),['묘목','어린나무','성목']);
 }
 for(const reed of W.Reeds.stored(state))add(reed,'reed','갈대 군락',W.Reeds.stage(reed),SMALL_PLANT_STAGES);
 for(const fern of W.BambooFerns.all(state))if(fern.stored)
  add(fern,'bamboo-fern','고사리',W.BambooFerns.stage(fern),W.BambooFerns.stageNames);
 if(W.areaOpen(state,'creek'))for(const p of C.records(state))if(p.stored&&C.isPlant(p.id)){
  const kind=C.kind(p.id),stage=kind===C.BALSAM?C.growth(state,p).stage:2;
  add(p,kind,C.caption(p.id),stage,SMALL_PLANT_STAGES,'move-creek-prop');
 }
 return cards.sort((a,b)=>a.name.localeCompare(b.name,'ko')||a.stage-b.stage);
}
function groupStoredCards(cards){
 const groups=new Map();
 return cards.filter(card=>{
  if(!card.kept)return true;
  const key=[card.action,card.kind,card.stage,card.variant,card.mossCount].join(':');
  const first=groups.get(key);
  if(first){first.count++;first.discardId??=card.discardId;if(card.regions)for(const area of card.regions)first.regions.add(area);return false;}
  card.count=1;
  groups.set(key,card);
  return true;
 });
}
function editorCards(items){
 const objects=items.map(p=>({...p,kind:editKind(p.id)}));
 const stored=(state.objects?.stored||[]).map(p=>({
  ...p,kind:editKind(p.id),action:'unstore-object',kept:true
 }));
 const brook=F.World.storedBrook(state);
 if(brook)stored.push({...brook,kind:brook.id,action:'unstore-object',kept:true});
 const spring=F.BambooGrove.springObject(state);
 if(spring?.stored)stored.push({...spring,kind:spring.id,action:'unstore-object',kept:true});
 for(const p of F.BambooGrove.benchRecords(state))if(p.stored)
  stored.push({...p,name:F.BambooGrove.benchDesign(p.id).name,kind:p.id,action:'unstore-object',kept:true});
 for(const p of F.BambooDecor.records(state))if(p.stored&&F.World.areaOpen(state,F.BambooDecor.spec(p.id).region))
  stored.push({...p,name:F.BambooDecor.spec(p.id).name,kind:editKind(p.id),action:'unstore-object',kept:true});
 const shelters=scene.editorShelters().map(f=>({
  id:f.id,x:f.x,y:f.y,name:f.label,kind:F.Shelter.isRock(f)?'rock-shelter':'shelter',action:'edit-shelter'
 }));
 const keptShelters=state.shelters.stored.map(f=>({
  id:f.id,x:f.x,y:f.y,name:F.Shelter.name(f),kind:F.Shelter.isRock(f)?'rock-shelter':'shelter',variant:f.level,action:'unstore-shelter',kept:true
 }));
 const stream=F.World.areaOpen(state,'creek');
 const kits=F.World.streamKits(state);
 const streamItems=stream?[...F.World.streamCrossings(state),...F.World.storedStreamCrossings(state).map(p=>({...p,stored:true}))].map(p=>({
  id:p.id,x:p.x,y:p.y,name:p.stored?'징검다리':'징검다리 '+(ForestWaterway.crossingIds.indexOf(p.id)+1),kind:'stream-crossing',action:'move-stream-crossing',
  kept:!!p.stored
 })):[];
 if(stream){
  const C=ForestCreekNeighbors,base=C.sites(state).filter(p=>C.kind(p.id)===p.id);
  const falls=F.World.streamLayout(state).objects.find(p=>p.id===C.FALL);
  const fallPoint=F.World.streamGeometry(state)?.fixtures.find(p=>p.id===C.FALL);
  streamItems.unshift({id:C.FALL,x:fallPoint?.x,y:fallPoint?.y,name:C.caption(C.FALL),kind:C.FALL,action:'move-creek-prop',kept:!!falls?.stored},
   ...[...base,...C.storedBanks(state).map(p=>({...p,stored:true})),...C.records(state).filter(p=>!p.stored||!C.isPlant(p.id))].map(p=>({
    id:p.id,x:p.x,y:C.at(state,p.id)?.y,name:C.caption(p.id)+(!p.stored&&C.isPurchasedId(p.id)?' '+p.id.split('-').at(-1):''),
    kind:C.kind(p.id),variant:C.isPurchasedId(p.id)?undefined:p.id,action:'move-creek-prop',kept:!!p.stored
   })));
 }
 if(stream)streamItems.unshift({id:'stream-kit',name:'물길 편집 · 키트 '+kits+'개',kind:'stream-kit',action:'use-stream-kit'});
 const cards=[...objects,...stored,...storedPlantCards(state),...shelters,...keptShelters,...streamItems];
 if(F.World.areaOpen(state,'meadow')){
  const {id,name}=F.World.MEADOW_RUIN,ruin=F.World.meadowRuinRecord(state);
  cards.push({id,name,x:ruin.x,y:ruin.y,kind:'meadow-ruin',action:'move-meadow-ruin',kept:!!ruin.stored});
  for(const key of F.Ruins.types){const p=F.Ruins.pose(state,key);cards.push({id:key,x:p.x,y:p.y,name:p.name,kind:'fortress-ruin',action:'move-fortress-ruin',kept:!!p.stored});}
  for(const p of F.MeadowPuddles.active(state))
   cards.push({id:p.id,x:p.x,y:p.y,name:F.MeadowPuddles.label(p.id),kind:'meadow-puddle',action:'move-meadow-puddle'});
  for(const p of F.Silvergrass.active(state))
   cards.push({id:p.id,x:p.x,y:p.y,name:F.Silvergrass.label(p.id),kind:'silvergrass',action:'move-silvergrass'});
 }
 for(const p of F.FieldCraft.items(state))cards.push({...p,name:F.FieldCraft.spec(p.type).name,kind:p.type,
  kept:!!p.stored,action:p.stored?'field-restore':'field-edit'});
 const first=['moss','shade','crevice','shelter-0'];
 const order=id=>first.includes(id)?first.indexOf(id):first.length;
 cards.sort((a,b)=>order(a.id)-order(b.id));
 return cards;
}
function editorHeader(empty=false){
 const folded=$('editor').classList.contains('folded');
 const active=editorRegion!=='all'||editorQuery!=='';
 const controls=empty?'':'<button class="ed-icon ed-find'+(active?' active':'')+'" aria-label="검색 및 지역 선택" data-action="editor-find" aria-expanded="'+editorFiltersOpen+'">'+icon('catalogSearch')+'</button>';
 return '<div class="ed-head ed-browse">'+(folded?'<h2>꾸미기</h2>':editorModeButtons()+controls)+
  '<button class="ed-icon editor-fold ed-list-toggle" data-action="fold-editor" aria-expanded="'+!folded+'" aria-label="'+(folded?'목록 펼치기':'숲 넓게 보기, 목록 접기')+'">'+(folded?'목록 펼치기':icon('catalogDown'))+'</button>'+
  '<button class="ed-icon" data-action="cancel-layout" aria-label="꾸미기 닫기">'+icon('close')+'</button></div>';
}
function editorModeButtons(){
 const active=plantList()?'wild':editorMode==='shop'?({planting:'wild',objects:'owned',materials:'shop'})[shopScope]:editorMode;
 return '<div class="ed-modes" aria-label="꾸미기 보기">'+[['wild','식물'],['owned','사물'],['storage','보관함'],['shop','재료 상점']].map(([mode,label])=>
  '<button data-action="editor-mode" data-id="'+mode+'" aria-pressed="'+(active===mode)+'">'+label+'</button>').join('')+'</div>';
}
function editorBrowseControls(){
 const clear=editorQuery||editorRegion!=='all';
 const summary=clear&&!editorFiltersOpen?'<button class="ed-reset" data-action="editor-reset" title="지역 및 검색 초기화">'+escape([editorRegion!=='all'?editRegionLabel(editorRegion):'',editorQuery].filter(Boolean).join(' · '))+' ×</button>':'';
 return summary+'<div class="ed-filters"'+(editorFiltersOpen?'':' hidden')+'><button class="secondary ed-region" data-action="editor-region-open" aria-label="지역 선택, '+editRegionLabel(editorRegion)+'">'+editRegionLabel(editorRegion)+' <span aria-hidden="true">⌄</span></button>'
  +'<input type="search" inputmode="search" class="ed-search" placeholder="이름으로 찾기" aria-label="장식 검색" value="'+escape(editorQuery)+'">'+(clear?'<button class="ed-clear" data-action="editor-reset">초기화</button>':'')+'</div>';
}
function chooseEditorRegion(){
 dialog('지역 선택','보고 싶은 지역을 골라 주세요.',EDIT_REGIONS.filter(([id])=>regionReady(id)).map(([id,label])=>({
  label:label+(id===editorRegion?' · 선택됨':''),fn:()=>{
   closeDialog();editorRegion=id;shopCategory='all';if(!plantList())editorCategory='all';shopScroll=storageScroll=ownedScroll=0;
   const ed=$('editor'),list=ed.querySelector('.ed-catalog,.ed-storage-list,.ed-owned-list');if(list)list.scrollTop=0;
   renderEditor();ed.querySelector('.ed-region')?.focus({preventScroll:true});
  }
 })).concat({label:'닫기',fn:closeDialog}));
 $('dialog-root').querySelector('.dialog').classList.add('ed-region-dialog');
}
// Variants keep their own save IDs and prices. Only the catalog groups them.
function shapeName(type){
 const D=F.BambooDecor;
 if(D.isBend(type))return D.family(type)==='stone-wall'?'모서리':'곡선';
 return ({end:D.family(type)==='stone-wall'?'끝돌':'길 끝',gate:'출입구'})[D.spec(type)?.variant]??'직선';
}
function matchesPart(name,type){
 const D=F.BambooDecor;
 return matchesEditorQuery(name)||!!D.family(type)&&matchesEditorQuery(D.moduleName(type)+' '+shapeName(type)+(D.family(type)==='stone-wall'?' 돌벽':''));
}
function partGroups(cards,key,shop=false){
 const groups=new Map(),D=F.BambooDecor;
 for(const c of cards){
  const type=key(c),family=D.family(type);
  const group=shop&&isPath(type)?'path':family||c;
  if(!groups.has(group))groups.set(group,[]);
  groups.get(group).push(c);
 }
 return [...groups.values()];
}
function partRows(group,render){
 const type=group[0].kind,D=F.BambooDecor;
 if(!D.family(type)||group.length===1)return render(group[0]);
 const count=group.reduce((n,c)=>n+(c.count||1),0);
 return '<li class="ed-family"><details data-stock-family="'+D.family(type)+'"><summary>'+editThumb(type,group[0].id)+'<strong>'+D.moduleName(type)+'</strong><span>×'+count+'</span></summary><ul>'+
  group.map(render).join('')+'</ul></details></li>';
}
function confirmDiscard(id){
 const card=editorCards([]).find(q=>q.kept&&q.id===id);
 if(!card||!F.canDiscardStored(state,id))return;
 const moss=F.RockMoss.count(state,id);
 const message=card.name+' 1개'+(moss?'와 붙어 있는 이끼 '+moss+'포기':'')+'를 버려요. 햇볕은 돌아오지 않고 되돌릴 수 없어요.';
 dialog('보관한 물건을 버릴까요?',message,[
  {label:'취소',fn:closeDialog},
  {label:'1개 버리기',fn:()=>{
   closeDialog();
   commit(s=>F.discardStored(s,id),()=>{drawStorage();syncEditorViewport();notice(card.name+' 1개를 버렸어요.');});
  }}
 ]);
}
function drawStorage(){
 const ed=$('editor'),list=ed.querySelector('.ed-storage-list');
 if(list)storageScroll=list.scrollTop;
 storageRenderKey=storageKey();
 const expanded=new Set([...ed.querySelectorAll('details[open][data-stock-family]')].map(el=>el.dataset.stockFamily));
 const stored=editorCards([]).filter(card=>card.kept);
 if(!stored.length){
  ed.innerHTML=editorHeader(true)+'<div class="ed-body"><div class="ed-first">'+editThumb('shade')+
   '<strong>아직 보관한 장식이 없어요</strong><p>식물이나 사물을 고른 뒤<br>‘보관하기’를 눌러 보세요.</p>'+
   '<button class="primary" data-action="editor-manage">사물 보기</button></div></div>';
  return;
 }
 const filtered=stored.filter(card=>editorRegion==='all'||layoutRegion(card)===editorRegion);
 const cards=groupStoredCards(filtered.filter(card=>matchesPart(card.name,card.kind)&&(editorCategory==='all'||editorCategory===catalogGroup(card.kind)))
  .map(card=>({...card,mossCount:F.RockMoss.count(state,card.id),discardId:F.canDiscardStored(state,card.id)?card.id:null,regions:new Set([layoutRegion(card)])})));
 const total=cards.reduce((n,card)=>n+card.count,0);
 const starter=F.BambooDecor.meadowStarter(state);
 const groups=partGroups(cards,c=>c.kind);
 const rows=groups.map(group=>partRows(group,card=>{
  const trail=card.kind===F.BambooDecor.PEBBLES&&card.count>1;
  const first=starter&&card.kind===F.BambooDecor.GRAVEL;
  const label=trail?'연속 배치':first?'첫 오솔길 놓기':'꺼내기';
  const detail=[card.stageLabel,card.mossCount?'이끼 '+card.mossCount+'포기':'',editorRegion==='all'&&(card.regions.size>1?'여러 지역':editRegionLabel([...card.regions][0]))].filter(Boolean).join(' · ');
  return '<li'+(card.stage===undefined?'':' class="ed-storage-stage-'+card.stage+'"')+'>'+editThumb(card.kind,card.id)+'<div><strong>'+escape(card.name)+'</strong> <span class="ed-quantity">×'+card.count+'</span>'
   +(detail?'<small>'+escape(detail)+'</small>':'')+'</div><span class="ed-stock-actions">'+
   (card.discardId?'<button class="ed-discard" data-action="discard-stored" data-id="'+escape(card.discardId)+'" aria-label="'+escape(card.name)+' 버리기">버리기</button>':'')+
   '<button class="secondary" data-action="'+(trail?'restore-pebbles':card.action)+'" data-id="'+(first?starter.id:card.id)
   +'" aria-label="'+escape(card.name+' '+label)+'">'+label+'</button></span></li>';
 })).join('');
 ed.innerHTML=editorHeader()+'<div class="ed-body">'+editorBrowseControls()+editorGroupButtons(editorCategory)
  +'<p class="ed-result-count">'+groups.length+'종 · '+total+'개</p><ul class="ed-storage-list" aria-label="보관한 장식">'
  +(rows||'<li class="ed-empty">'+(editorQuery?'찾는 장식이 없어요.':'이 목록에 보관한 장식이 없어요.')+'</li>')+'</ul></div>';
 for(const el of ed.querySelectorAll('details[data-stock-family]'))el.open=expanded.has(el.dataset.stockFamily);
 ed.querySelector('.ed-storage-list').scrollTop=storageScroll;
}
function storageKey(){
 return state.layoutRevision+':'+F.BambooDecor.records(state).length+':'+F.FieldCraft.items(state).filter(p=>p.stored).length;
}
function editorGroupButtons(category,groups=CATALOG_GROUPS){
 return '<div class="ed-tabs" aria-label="꾸미기 종류">'+groups.map(([id,label])=>
  '<button data-action="editor-group" data-id="'+id+'" aria-pressed="'+(id===category)+'">'+label+'</button>').join('')+'</div>';
}
function streamCrossingCount(){
 return F.World.streamCrossings(state).length+F.World.storedStreamCrossings(state).length;
}

function shopProducts(includeCrafted=false){
 const {Objects:O,World:W,Shelter:Sh}=F;
 const stored=state.objects.stored||[];
 const products=O.COPY_KINDS.map(type=>{
  const owned=O.patchesOf(state,type);
  const kept=stored.filter(p=>O.kindOf(p.id)===type);
  return {type,name:O.nameOf(type),id:O.nextCopyId(state,type),source:owned[0]||kept[0],count:owned.length+kept.length,limit:3};
 });
 products.push(...F.Trees.shop(state));
 const shelves=W.stoneShelves(state),shelfId=W.SHELF_IDS.find(id=>!W.stoneShelf(state,id));
 products.push({type:'stone-shelf',name:'돌 선반',id:shelves.length&&shelfId,source:shelves[0],
  count:shelves.length,limit:W.SHELF_IDS.length,locked:shelves.length?'':'남쪽 숲 발견 후'});
 const owned=[...state.shelters.facilities,...state.shelters.stored];
 const keptStandard=Sh.storedFor(state,'add');
 const rock=state.shelters.facilities.find(Sh.isRock);
 products.push(
  {type:'shelter',name:'기본 쉼터',id:Sh.standardRoom(state),count:owned.filter(f=>!Sh.isRock(f)).length,limit:Sh.MAX_PER_TYPE,
   facility:'add',locked:!state.shelters.unlocked?'쉼터 추가 해금 후':keptStandard?'보관함에서 꺼낼 수 있어요':''},
  {type:'rock-shelter',name:'바위쉼터',id:Sh.canCopy(state,rock)&&rock.id,count:owned.filter(Sh.isRock).length,limit:Sh.MAX_PER_TYPE,
   facility:'copy',locked:!W.areaOpen(state,'south')?'남쪽 숲이 열리면 놓을 수 있어요.':!rock?'보관함에서 꺼낼 수 있어요':''}
 );
 if((W.STREAM_ENABLED||W.guidedRegions(state))&&!storySession){
  const locked=W.areaOpen(state,'creek')?'':'시냇가가 열리면 놓을 수 있어요.';
  products.push({type:'stream-kit',name:'물길 커스텀 키트',id:'stream-kit',count:W.streamKits(state),locked},
   ...(!state.firstDay?.trail?.discovery||F.firstBridgeDue(state)||W.southScrollOpen(state)?
    [{type:'stream-crossing',name:'징검다리',id:'stream-crossing',count:streamCrossingCount(),limit:ForestWaterway.crossingIds.length,locked}]:[]));
  const C=ForestCreekNeighbors;
  for(const [type,{limit}] of Object.entries(C.DECOR))
   products.push({type,name:C.caption(type),id:C.nextId(state,type),count:C.stock(state,type),limit,locked});
 }
 for(const d of [...Object.values(F.BambooDecor.catalog),...Object.values(F.BambooDecor.meadowCatalog)])if(W.areaOpen(state,d.region))products.push({
  type:d.type,name:d.name,id:F.BambooDecor.nextId(state,d.type),limit:d.limit,
  count:F.BambooDecor.records(state).filter(p=>F.BambooDecor.typeOf(p.id)===d.type).length,locked:F.BambooDecor.locked(state,d.type)
 });
 // 1.3.236 (사용자: "이끼숲인데 꾸미기에 다른 지역 오브젝트들이 들어가 있어 … 해금 조건 풀리고 나서 보이게"): 아직 열리지 않은
 // 지역의 품목은 잠긴 카드로도 보이지 않는다. 지역이 열리면 그때 목록에 나타난다. 나무는 제 지역(버들·호수, 산벚·남쪽 숲,
 // 느티·시냇가)이 열려야 풀리므로 그 잠금을 그대로 따른다. 이미 가진 것(보관함·숲에 놓인 것)은 다른 목록이라 그대로다.
 if(!includeCrafted&&!storySession&&!guestKit){
  const naturals=F.naturalShop(state).map(p=>({...p,id:p.type,natural:true,price:fieldUI.sale(p.type)?0:p.price}));
  products.splice(0,products.length,...naturals,...products.filter(p=>!F.FieldCraft.CRAFTED.has(p.type)||F.BambooDecor.moduleTypes(p.type).length>1));
 }
 return products.filter(p=>p.type!=='litter'&&(p.type!=='moss'||storySession||guestKit&&F.Recruitment.starterGift(state,p.id))&&!F.WildPlants.isRetired(p.type)&&specialtyRegions(p.type).some(regionReady));
}
function offerGroup(p){
 if(plantItem(p.type))return 'planting';
 return p.natural?'materials':'objects';
}
function finishedOffers(){
 const offers=new Map(),items=new Map(shopProducts(true).map(p=>[p.type,p]));
 for(const r of Object.values(F.FieldCraft.RECIPES)){
  const price=F.finishedPrice(r.id),p=items.get(r.result.type||r.id);
  if(!p||price===null||F.FieldCraft.lampLocked(state,r)||r.id==='stream-crossing'&&F.firstBridgeDue(state)||r.regions&&!r.regions.some(regionReady)||p.id&&F.Recruitment.starterGift(state,p.id))continue;
  const item={...p,recipe:r.id,price};
  offers.set(r.id,{...item,reason:shopAvailability(item,true)||F.Credits.status(state,price)});
 }
 return offers;
}
function browseShop(scope,area='all'){
 closeDialog();
 if(scope==='materials'&&touchTools.active){touchTools.materials();return;}
 if(editor)endEditor();
 editorRegion=area;startEditor('shop',null,false,scope==='materials',scope);
}
function placeFinished(id){
 const p=finishedOffers().get(id);
 if(!p||p.reason)return notice(p?.reason||'현재 이 사물을 놓을 수 없어요.');
 browseShop('objects');
 openShopPlacement(p.type,p);
}
function shopPrice(p){
 if(p.recipe)return p.price;
 if(p.natural)return p.price;
 const decor=F.BambooDecor.spec(p.type);
 if(decor)return decor.price;
 if(p.id&&F.Recruitment.starterGift(state,p.id))return 0;
 return p.facility?F.Sunlight.prices.shelter:F.Sunlight.prices[p.type];
}
function shopAvailability(p,preview=false){
 if(p.natural){
  if(p.room<(fieldUI.sale(p.type)?F.FieldCraft.STARTER_MOSS:1))return '보관함을 포함한 자연물 보유 한도에 도달했어요.';
  return F.Sunlight.status(state,p.price);
 }
 if(p.count>=p.limit)return '보유 한도 도달';
 if(p.locked)return p.locked;
 if(p.type==='stream-kit'&&p.count)return '';
 if(state.firstDay?.trail?.discovery&&!F.RockMoss.intro(state)&&p.id==='crevice'&&!state.firstDay.starter.complete)return '디코가 함께 살면 햇볕으로 살 수 있어요.';
 if(F.Recruitment.chooseStarterBeforePlacing(state,p.id))return '친구들에서 첫 손님을 먼저 골라주세요.';
 if(!p.id)return '추가할 자리가 없어요.';
 if(preview)return '';
 if(p.recipe)return F.Credits.status(state,p.price);
 const missing=F.Sunlight.shortfall(state,shopPrice(p));
 return missing?'햇볕 '+missing.toLocaleString('ko-KR')+' 부족':'';
}
const isPath=type=>['dirt','gravel'].includes(F.BambooDecor.family(type));
const shopRows=items=>partGroups(items,p=>p.type,true).map(shopRow);
const productRegions=(p,parts)=>[...new Set((parts||[p]).flatMap(item=>specialtyRegions(item.type)))];
function shopRow(parts){
 const D=F.BambooDecor;
 if(!D.family(parts[0].type))return {p:parts[0],reason:shopAvailability(parts[0])};
 const order=p=>D.moduleTypes(p.type).indexOf(p.type);
 parts.sort((a,b)=>order(a)-order(b));
 const available=parts.filter(p=>!shopAvailability(p));
 const p=available[0]||parts[0],prices=parts.map(shopPrice);
 return {p,reason:shopAvailability(p),parts,name:isPath(p.type)?'길':D.family(p.type)==='stone-wall'?'돌담':D.moduleName(p.type),
  count:parts.reduce((n,q)=>n+q.count,0),low:Math.min(...prices),high:Math.max(...prices)};
}
function renderShop(){
 const kit=guestKit?guestTools.kit(state,F):null;
 if(kit?.missing.length)return renderGuestKit(kit);

 const ed=$('editor'),grid=ed.querySelector('.ed-catalog');
 if(grid)shopScroll=grid.scrollTop;
 const focused=grid?.contains(document.activeElement)?document.activeElement.dataset.id:null;
 shopRenderKey=shopKey();
 const bridge=F.firstBridgeDue(state);
 const rank=p=>bridge&&p.type==='slab'?-5:p.natural?fieldUI.sale(p.type)?-4:p.type==='boulder'&&tutorialPiece()==='crevice'?-3:-2:SHOP_FIRST.includes(p.type)?SHOP_FIRST.indexOf(p.type):SHOP_FIRST.length;
 const cards=shopProducts().filter(p=>p.type!=='moss'&&(storySession||guestKit||offerGroup(p)===shopScope)).sort((a,b)=>(shopCategory==='all'||bridge?rank(a)-rank(b):0)||shopPrice(a)-shopPrice(b));
 const matches=cards.filter(p=>{
  const group=catalogGroup(p.type);
  const shopGroup=group==='ground'?'ground':'object';
  return (shopCategory==='all'||shopCategory===shopGroup)&&matchesPart(p.name,p.type)&&
   (editorRegion==='all'||specialtyRegions(p.type).includes(editorRegion));
 });
 // Keep the normal shop order within each group. Locked items remain searchable.
 const products=shopRows(matches);
 const available=products.filter(row=>!row.reason),locked=products.filter(row=>row.reason);
 const filter=available.length&&locked.length&&!shopShowAll&&!bridge;
 const label=storySession||guestKit?'품목':({materials:'재료',planting:'식물',objects:'사물'})[shopScope];
 const count=filter?'바로 놓을 수 있는 '+available.length+'종':label+' '+products.length+'종';
 const shopLinks=storySession||guestKit?'':'<div class="ed-sources">'+
  [['planting','식물 심기'],['objects','사물 놓기']].map(([k,t])=>'<button data-action="supply" data-id="'+k+'" aria-pressed="'+(k===shopScope)+'">'+t+'</button>').join('')+
  '<button data-j="recipes">조합법</button></div>';
 const toggle=available.length&&locked.length?'<button class="text-button" data-action="shop-filter">'+
  (filter?'전체 '+products.length+'종 보기':'배치 가능 '+available.length+'종')+' 〉</button>':'';
 ed.innerHTML=editorHeader()+'<div class="ed-body">'+editorBrowseControls()+shopLinks+(shopScope==='objects'?editorGroupButtons(shopCategory,SHOP_GROUPS):'')
  +(typeof guestKitLink==='function'?guestKitLink():'')
  +(shopScope==='planting'&&!storySession&&!guestKit?'<small class="ed-plant-note">작은 이끼는 바위에서 떼어 옮겨 심을 수 있어요.</small>':'')
  +'<div class="ed-result-count shop-count"><strong>'+count+'</strong>'+toggle+'</div>'
  +'<div class="ed-catalog shop-grid" aria-label="꾸미기 품목">'+available.concat(locked).map(({p,reason,parts,name,count,low,high})=>{
   const shadePreview=reason&&p.type==='shade'&&!shopAvailability(p,true);
   const price=shopPrice(p);
   const stock=parts?'<small class="ed-count">'+count+'개 · '+parts.length+'가지</small>':p.limit?'<small class="ed-count" aria-label="보유 '+p.count+'개, 최대 '+p.limit+'개">'+p.count+'/'+p.limit+'</small>':
    '<small class="ed-count" aria-label="보유 '+p.count+'개">'+p.count+'개</small>';
   const artClass=bridge&&p.type==='slab'?' bridge-new':F.BambooDecor.family(p.type)?' ed-product-module':'';
   return '<button class="ed-card ed-product'+artClass+'" data-action="shop-place" data-id="'+p.type+'" '+(reason&&!shadePreview?'disabled ':'')+(filter&&reason?'hidden':'')+'>'
    +(bridge&&p.type==='slab'?'<small class="ed-count">징검다리 재료</small>':p.natural?'':stock)
    +editThumb(p.type)+'<span class="ed-card-name">'+escape(name||p.name)+'</span>'+(parts&&low!==high?sunlightLabel(low+'–'+high):price===0?'<small class="ed-product-price">첫 꾸미기 무료</small>':sunlightLabel(price))
    +(p.natural?'<small class="ed-card-region">'+(p.makes.length?escape(F.FieldCraft.RECIPES[p.makes[0]].name)+(p.makes.length>1?' 외 '+(p.makes.length-1)+'종':''):'자연물')+'</small>':editorRegion==='all'?'<small class="ed-card-region">'+productRegions(p,parts).map(editRegionLabel).join(' · ')+'</small>':'')
    +(reason?'<small class="ed-product-reason">'+escape(reason)+(shadePreview?'<br>배치 미리보기':'')+'</small>':'')+'</button>';
  }).join('')+(!products.length?'<p class="ed-empty">'+(shopScope==='planting'&&!editorQuery?'이 지역에서 새로 심을 묘목이 없어요. 식물 탭에서 자란 포기를 나눠 보세요.':'찾는 '+label+'이 없어요.')+'</p>':'')+'</div></div>';
 ed.querySelector('.ed-catalog').scrollTop=shopScroll;
 if(focused)ed.querySelector('[data-action="shop-place"][data-id="'+focused+'"]')?.focus({preventScroll:true});
}
function shopKey(){
 return [state.layoutRevision,F.firstBridgeDue(state),F.Sunlight.balance(state),F.World.lakeOpen(state),F.World.southOpen(state),state.shelters.unlocked,F.World.Reeds.ready(state),F.World.streamKits(state),streamCrossingCount(),F.World.areaOpen(state,'meadow'),F.World.areaOpen(state,'lower'),F.Silvergrass.plants(state).length,F.World.BambooFerns.all(state).length,F.BambooDecor.records(state).length].join(':');
}
function openShopPlacement(type,offer){
 if(!storySession&&!guestKit&&F.FieldCraft.spec(type)){
  if(!F.FieldCraft.sold(state,type)&&!fieldUI.sale(type))return;
  shopScroll=$('editor').querySelector('.ed-catalog')?.scrollTop||0;
  return fieldUI.open(type);
 }
 const p=offer||shopProducts().find(x=>x.type===type);
 if(!p)return;
 const error=shopAvailability(p,type==='shade');
 if(error){notice(error);return;}
 shopScroll=$('editor').querySelector('.ed-catalog')?.scrollTop??shopScroll;
 if(type==='stream-kit'){openWaterwayKit();return;}
 if(type==='stream-crossing'){openStreamCrossing(undefined,offer);return;}
 if(type==='silvergrass'){openSilvergrass();return;}
 if(ForestCreekNeighbors.kind(type)){openCreekProp(p.id,true,offer);return;}
 if(p.facility){startFacilityEdit(p.facility==='add'?null:p.id,p.facility,offer);return;}
 const valid=point=>F.validateLayout(state,{[p.id]:point});
 const allowed=point=>{try{valid(point);return true;}catch{return false;}};
 const grove=visibleGroveCenter();
 let point;
 if(F.BambooDecor.spec(type)){
  const region=F.BambooDecor.spec(type).region,near=region==='lower'?grove:{x:scene.camera.cx,y:scene.camera.cy};
  const family=F.BambooDecor.family(type),arch=family==='gravel'&&F.World.meadowRuin(state);
  // When decorating beside the arch, start with a piece facing its opening.
  const approach=arch&&type===F.BambooDecor.GRAVEL&&F.BambooDecor.distance(near,arch)<.68
   ?F.BambooDecor.meadowApproach(state):null;
  point=[...(approach?[approach]:[]),...F.BambooDecor.candidates(state,near,type).map(q=>family?{...q,turn:0}:q)].find(allowed);
  if(!point){notice(editRegionLabel(region)+'에 꾸밀 빈자리가 없어요.');return;}
 }else if(type==='reed'){
  point=F.World.Reeds.candidates(state,{x:scene.camera.cx,y:scene.camera.cy}).find(allowed);
  if(!point){notice('얕은 물가에 갈대를 심을 자리가 없어요.');return;}
 }else if(type==='bamboo-fern'){
  point=F.World.BambooFerns.candidates(state,{x:scene.camera.cx,y:scene.camera.cy}).find(allowed);
  if(!point){notice('샛길이나 대숲의 빈 땅을 골라 주세요.');return;}
 }else if(F.Trees.TYPES[p.type]){
  const candidates=F.Trees.candidates(state,p.type,{x:scene.camera.cx,y:scene.camera.cy});
  point=candidates.find(point=>F.Trees.growthStatus(state,p.id,{[p.id]:point}).canMature&&allowed(point))??candidates.find(allowed);
  if(!point){notice('나무를 심을 빈자리가 부족해요. 주변 사물을 옮겨 주세요.');return;}
 }else if(grove&&p.id!=='spring'){
  point=allowed(grove)?grove:adjacentCopyPosition(grove,valid);
 }else if(p.source)point=adjacentCopyPosition(p.source,valid);
 else{
  const defaultPoints={moss:{x:.64,y:.52},crevice:{x:.37,y:.48},rock:{x:.73,y:.32},shade:{x:.78,y:.73},litter:{x:.54,y:.83}};
  const origin=defaultPoints[type]??{x:.52,y:.6};
  point=allowed(origin)?origin:adjacentCopyPosition(origin,valid);
 }
 if(guestTools.guide(state,p.id,F))point=guestTools.recommend(state,p.id,F)??point;
 startShopPlacement(p,point);
}
function useWaterwayKit(){
 if(!F.World.areaOpen(state,'creek'))return;
 closeDialog();
 endEditor();closeCard();
 $('world-note').textContent='';
 scene.syncWorld();
 scene.streamPreview.beginPath();
}

function showWaterwayPresets(){
 const stream=scene.streamPreview;
 const slots=ForestWaterway.presetSlots;
 dialog('물길 배치안','배치안을 보관하거나 편집 화면에 불러올 수 있어요. 숲의 물길을 바꿀 때 키트 1개를 사용해요.',[
  ...slots.map(slot=>({label:'배치안 '+slot+(state.world.waterwayPresets?.[slot]?'':' · 빈칸'),fn:()=>{
   const preset=state.world.waterwayPresets?.[slot];
   const buttons=[{label:'뒤로',fn:showWaterwayPresets}];
   if(preset)buttons.push({label:'편집 화면에 불러오기',fn:()=>{closeDialog();stream.loadPreset(preset);}});
   buttons.push({label:preset?'현재 편집안으로 덮어쓰기':'현재 편집안 보관',fn:()=>{
    if(commit(next=>F.saveWaterwayPreset(next,slot,stream.draft),()=>notice('물길 배치안을 보관했어요.')))closeDialog();
   }});
   dialog('물길 배치안 '+slot,preset?'보관 중인 물길이에요.':'비어 있는 보관 자리예요.',buttons);
  }})),{label:'닫기',fn:closeDialog}
 ]);
}

function openWaterwayKit(){
 const count=F.World.streamKits(state),cost=F.Sunlight.prices['stream-kit'];
 const buttons=[{label:'닫기',fn:closeDialog},{label:count?'키트 사용':'물길 살펴보기',fn:useWaterwayKit}];
 if(!F.Sunlight.shortfall(state,cost))buttons.push({
  label:'햇볕 '+cost+'에 구매',
  fn:()=>commit(F.buyWaterwayKit,()=>{
   renderEditor();
   dialog('키트를 구입했어요','남쪽 숲에서 물길을 바꾼 뒤 저장하면 키트 1개를 사용해요.',[
    {label:'닫기',fn:closeDialog},{label:'키트 사용',fn:useWaterwayKit}
   ]);
  })
 });
 dialog('물길 커스텀 키트','보유 '+count+'개. 남쪽 숲의 시냇물 굴곡을 조정하고 저장할 때 1개를 사용해요.',buttons);
}

function focusStreamPlacement(point,target){
 if(editor)saveEditorReturn();
 const previousEdit=editor?editorReturn:null;
 endEditor();
 $('world-note').textContent='';
 const camera=scene.camera;
 camera.setOverview(false);
 camera.zoom(Math.min(1,Math.max(.82,camera.z)));
 scene.streamPreview.beginPlacement(point,target,previousEdit?()=>{
  editorReturn=previousEdit;
  resumeEditor({list:true});markDecorating(true);
 }:undefined);
 camera.follow(point);
 viewButtons();scene.cameraChanged();
}

function openStreamCrossing(id,offer){
 if(!F.World.areaOpen(state,'creek'))return;
 const g=F.World.streamGeometry(state),existing=g.crossings.find(p=>p.id===id);
 const stored=F.World.storedStreamCrossings(state).find(p=>p.id===id);
 if(id&&!existing&&!stored)return;
 const camera=scene.camera;
 const near=stored?.x??(camera.world(0,camera.visibleHeight).y>=g.box.y0?camera.cx:1.6);
 const candidates=g.main.filter((p,i)=>i%3===0&&p.x>ForestWaterway.minX&&p.x<ForestWaterway.maxX)
  .sort((a,b)=>Math.abs(a.x-near)-Math.abs(b.x-near));
 const point=existing||[...(stored?[stored]:[]),...candidates].find(p=>{
  try{F.previewStreamCrossing(state,p,id);return true;}catch{return false;}
 });
 if(!point){notice('지금 물길에는 징검다리를 놓을 자리가 없어요.');return;}
 focusStreamPlacement(point,{id,kind:'crossing',name:'징검다리',stored:!!stored,price:offer?.price,recipe:offer?.recipe});
}

function openCreekProp(id,purchase=false,offer){
 const C=ForestCreekNeighbors,fall=id===C.FALL,g=F.World.streamGeometry(state);
 if(!g)return;
 const record=C.records(state).find(p=>p.id===id);
 const storedBank=C.storedBanks(state).find(p=>p.id===id);
 const storedFall=fall&&F.World.streamLayout(state).objects.find(p=>p.id===id&&p.stored);
 const stored=Boolean(record?.stored||storedBank||storedFall);
 const existing=fall?g.fixtures.find(p=>p.id===id):C.at(state,id);
 const water=C.kind(id)===C.MILFOIL;
 const creekX=scene.camera.world(0,scene.camera.visibleHeight).y>=g.box.y0?scene.camera.cx:1.5;
 const near=(record??storedBank??storedFall)?.x??creekX;
 const sides=record?.side===1?[1,-1]:[-1,1];
 const candidates=()=>g.main.filter((p,i)=>i%3===0&&p.x>=ForestWaterway.minX&&p.x<=ForestWaterway.maxX)
  .sort((a,b)=>Math.abs(a.x-near)-Math.abs(b.x-near))
  .flatMap(p=>fall?[p]:sides.map(side=>({x:p.x,y:p.y+side*(water?.015:.11)})));
 const start=storedBank||storedFall||C.storedSite(state,record);
 const available=p=>{
  if(!p)return false;
  try{F.previewCreekProp(state,p,id);return true;}catch{return false;}
 };
 const frozenOrFlooded=C.isPlant(id)&&(F.World.streamClosed(state)||water&&F.World.streamIce(state)>.48);
 const point=existing||((purchase||stored)&&!frozenOrFlooded&&
  (available(start)?start:candidates().find(available)))||start||(record&&g.main.find(p=>p.x>=record.x));
 if(!point){notice('시냇가에 빈자리가 없어요.');return;}
 const price=offer?.price??(purchase?F.Sunlight.prices[C.kind(id)]:0);
 focusStreamPlacement(point,{id,kind:fall?'fall':'bank',name:C.caption(id),purchase,price,water,recipe:offer?.recipe,
  planting:C.isPlant(id),storable:!purchase,stored,pose:!fall&&existing?C.placementPose(state,existing,record):null});
}

function openSilvergrass(id){
 if(!F.World.areaOpen(state,'meadow'))return;
 const existing=id&&F.Silvergrass.active(state).find(q=>q.id===id);
 const available=p=>{try{F.previewSilvergrass(state,p,id);return true;}catch{return false;}};
 const candidates=existing?[existing]:F.Silvergrass.meadowAnchors(false).filter(p=>p.y>=3.2&&p.y<=4.8)
  .sort((a,b)=>{
   const camera=scene.camera,near=camera.cy>3?camera:{cx:.8,cy:3.65};
   return Math.hypot(a.x-near.cx,a.y-near.cy)-Math.hypot(b.x-near.cx,b.y-near.cy);
  });
 const p=candidates.find(available);
 if(!p){notice('들판에 억새를 심을 자리가 부족해요.');return;}
 focusStreamPlacement(p,{id,name:F.Silvergrass.label(id),kind:'silvergrass',flip:false,pose:{...p,id},
  purchase:!id,planting:true,price:F.Sunlight.prices.silvergrass});
}

function openMeadowPuddle(id){
 const p=F.MeadowPuddles.active(state).find(p=>p.id===id);
 if(p)focusStreamPlacement(p,{id,name:F.MeadowPuddles.label(id),kind:'meadow-puddle',flip:false,pose:p});
}

function openFortressRuin(id){
 const p=F.Ruins.pose(state,id);
 if(p)focusStreamPlacement(p,{id,name:p.name,kind:'fortress-ruin',storable:true,stored:!!p.stored,flip:!!p.flip,pose:p});
}

function openMeadowRuin(){
 const W=F.World;
 if(!W.areaOpen(state,'meadow'))return;
 const ruin=W.meadowRuinRecord(state),{id,name}=W.MEADOW_RUIN;
 focusStreamPlacement(ruin,{id,name,kind:'meadow-ruin',storable:true,stored:!!ruin.stored,flip:!!ruin.flip,pose:ruin});
}

function startShopPlacement(p,point){
 editorMore=false;
 scene.drag=null;
 shopDraft={id:p.id,type:p.type,name:p.name,point,recipe:p.recipe};
 if(!storySession&&!p.recipe)shopDraft.guestGuide=guestTools.guide(state,p.id,F)??F.Recruitment.pairGuide(state,p.type,point);
 scene.preview={[p.id]:point};
 scene.shopPreview=shopDraft;
 setupPlacementDrag(point,q=>scene.handleHit(q,point)||Math.abs(q.x-point.x)<.12&&q.y>point.y-.13&&q.y<point.y+.06);
 renderEditor();
 syncEditorViewport();
 focusPlacement(point);
}
const repeatDecor=type=>!F.BambooDecor.family(type)&&(F.BambooDecor.spec(type)?.index??Infinity)<5;
function treeGrowthNote(id,positions,restorePoint){
 const growth=F.Trees.growthGuide(state,id,positions,restorePoint);
 scene.layoutGrowth=growth;
 if(!growth)return '';
 const {canMature,paused,blockers}=growth;
 const text=canMature?'표시된 공간에서 성목까지 자랄 수 있어요.':paused?
  '여기에 둘 수 있어요. 주변 나무와 거리가 가까워 성장이 멈춰요.':
  '어린나무까지 자라요. 성목이 되려면 주변 나무와 간격이 더 필요해요.';
 const nearby=blockers.slice(0,2).map(tree=>F.Trees.name(tree.id)).join(', ')
  +(blockers.length>2?' 외 '+(blockers.length-2)+'그루':'');
 return '<p class="ed-impact" data-tree-growth="'+(canMature?'room':'wait')+'">'+escape(text)
  +(nearby?'<br><span>간격이 필요한 나무 · '+escape(nearby)+'</span>':'')+'</p>';
}
let placementCheck=null;
function checkPlacement(key,validate){
 key=JSON.stringify(key);
 if(placementCheck?.state!==state||placementCheck.key!==key){
  try{placementCheck={state,key,proposal:validate(),error:null};}
  catch(error){placementCheck={state,key,proposal:null,error};}
 }
 return placementCheck;
}
function showPlacementError(error){
 scene.creekPlacementConflict=error?.point??null;
 scene.layoutBlockedRoute=error?.routeImpact??null;
 return error?.message??'';
}
function routeImpactNote(){
 const route=scene.layoutBlockedRoute??scene.layoutImpact;
 if(route?.kind!=='passage')return '';
 const message=route.status==='blocked'?'막히는 곳 · '+route.label:'기본 쉼터에서 '+route.label+'까지 걸을 수 있어요.';
 return '<p class="ed-impact" data-layout-impact="passage" data-status="'+route.status+'">'+escape(message)+'</p>';
}
// A new tree starts as a sapling even if its ID matches one of the old cherries.
const shopMirrorPose=()=>({id:shopDraft.id,...shopDraft.point,growthAge:0});
function pathMaterials(type){
 if(!isPath(type))return '';
 const D=F.BambooDecor;
 const paths=shopProducts().filter(p=>isPath(p.type)&&(editorRegion==='all'||specialtyRegions(p.type).includes(editorRegion)));
 const rows=partGroups(paths,p=>p.type).map(shopRow);
 if(rows.length<2)return '';
 return '<div class="ed-module-links" role="group" aria-label="길 재질">'+rows.map(({p,reason})=>
  '<button class="secondary" data-action="shop-material" data-id="'+p.type+'" aria-pressed="'+(D.family(type)===D.family(p.type))+'" '+(reason?'disabled':'')+'>'+
  D.moduleName(p.type)+' · '+editRegionLabel(D.spec(p.type).region)+'</button>').join('')+'</div>';
}
function ownedShapes(id){
 const D=F.BambooDecor,type=D.typeOf(id);
 return '<div class="ed-module-links ed-shapes" role="group" aria-label="모양 변경">'+D.moduleTypes(type).map(t=>{
  const current=type===t,full=!current&&!D.nextId(state,t),locked=D.locked(state,t);
  const cost=Math.max(0,D.spec(t).price-D.spec(type).price);
  return '<button class="secondary" data-action="owned-shape" data-id="'+t+'" aria-pressed="'+current+'" '+(current||full||locked||F.Sunlight.status(state,cost)?'disabled':'')+'>'+
   shapeName(t)+'<small>'+(current?'현재':full?'보유 한도':locked?'잠김':cost?'햇볕 −'+cost:'무료')+'</small></button>';
 }).join('')+'</div>';
}
function moduleChooser(type){
 const D=F.BambooDecor,types=D.moduleTypes(type);
 if(types.length<2)return '';
 return '<div class="ed-module-links ed-shapes" role="group" aria-label="형태">'+types.map(t=>{
  const spec=D.spec(t),full=!D.nextId(state,t),locked=D.locked(state,t);
  return '<button class="secondary" data-action="shop-shape" data-id="'+t+'" aria-pressed="'+(type===t)+'" '+(full||locked?'disabled':'')+'>'+
   shapeName(t)+'<small>'+(full?'보유 한도':locked?'잠김':'햇볕 '+spec.price)+'</small></button>';
 }).join('')+'</div>';
}
function switchShopShape(type){
 const D=F.BambooDecor;
 if(!shopDraft||moduleBatch||!D.moduleTypes(shopDraft.type).includes(type)||type===shopDraft.type)return;
 const p=shopProducts().find(p=>p.type===type);
 if(!p?.id||p.locked)return;
 const point={...shopDraft.point};
 if(!D.isBend(type))point.flip=false;
 startShopPlacement(p,point);
 $('editor').querySelector('[data-action="shop-shape"][aria-pressed="true"]')?.focus({preventScroll:true});
}
function renderShopPlacement(){
 const {name,type}=shopDraft;
 const reed=type==='reed',fern=type==='bamboo-fern';
 if(reed)shopDraft.reedOpen=F.World.Reeds.readyAt(state,shopDraft.point);
 if(type==='shade'){
  shopDraft.light=state.climate.L;
  shopDraft.shadeTopology=shadePreviewTopology();
 }
 const routeTarget=type==='spring'?shopDraft.id:undefined;
 const {error:problem,proposal}=checkPlacement([scene.preview,routeTarget],()=>F.validateLayout(state,scene.preview,routeTarget));
 const guide=shopDraft.guestGuide;
 const error=showPlacementError(problem)||(guide&&!guide.optional&&!guestTools.inside(guide,shopDraft.point,F)?guestPiece(guide.id)+'에서 멀어요. 초록 점선 안쪽으로 옮겨 주세요.':'');
 shopDraft.valid=!error;
 shopDraft.error=error;
 if(guestKit&&F.Recruitment.starterGift(state,shopDraft.id)||state.firstDay?.trail?.discovery&&(F.Recruitment.starterGift(state,shopDraft.id)||shopDraft.id==='crevice'&&guide)){
  $('editor').innerHTML=guestPlacement(shopDraft,guide,showPlacementError(problem));return;
 }
 const cost=F.finishedPrice(shopDraft.recipe)??F.layoutCost(state,scene.preview),shortage=placementWallet().status(state,cost);
 scene.layoutImpact=routeTarget?proposal:null;scene.layoutGrowth=null;
 const impact=type==='shade'?layoutImpactNote({kind:'shade',id:shopDraft.id,positions:scene.preview,error,purchase:true}):
  !error&&F.Trees.TYPES[type]?treeGrowthNote(shopDraft.id,scene.preview):'';
 const hint=guide?.optional?(guestTools.inside(guide,shopDraft.point,F)?'두 자리가 이어져요. 친구가 이용하는 모습을 지켜보세요.':'점선 안에 놓으면 주변 사물과 어울려요.') : reed?'청록색 물가를 누르거나 갈대를 끌어 자리를 골라요.':'놓을 자리를 누르거나 사물을 끌어 옮겨요.';
 const flip=mirrorButton('shop-mirror',shopMirrorPose());
 const modular=F.BambooDecor.family(type);
 const more=modular?'':editorMenu((fern?'':'<div class="ed-extra">'+flip+'</div>')+editorPad('shop-shift'));
 $('editor').innerHTML=placementPanel((modular?F.BambooDecor.moduleName(type):name)+(reed||fern||F.Trees.TYPES[type]?' 심기':' 추가'),!error,
  error||shortage||hint,'shop-save',more,cost,(guide&&!guide.optional?'<button class="text-button" data-action="guest-recommend">추천 자리로</button>':'')+routeImpactNote()+impact+shopPlacementDetails(type,cost)
   +(fern?fernTools(0,flip):'')+(modular?pathMaterials(type)+moduleChooser(type)+moduleTools({id:shopDraft.id,...shopDraft.point},!error,'shop-mirror'):''),!shortage,shopDraft.recipe?false:repeatDecor(type)?'place':reed||fern);
}
function updateShopShadePreview(){
 shopDraft.light=state.climate.L;
 const note=$('editor').querySelector('[data-layout-impact="shade"]');
 if(!note||!shopDraft.valid)return;
 const result=window.ForestLayoutImpact.preview(F,state,{
  kind:'shade',id:shopDraft.id,positions:scene.preview,error:'',purchase:true
 });
 scene.layoutImpact=result;
 if(!result?.purchaseShade)return;
 note.dataset.status=result.purchaseShade.status;
 updateText(note,shadeRouteText(result.purchaseShade.status));
 const badge=$('editor').querySelector('.ed-status');
 if(badge&&!placementChecking)updateText(badge,placementStatus(true,!placementWallet().status(state,F.finishedPrice(shopDraft.recipe)??F.layoutCost(state,scene.preview))));
}
function placementWallet(){
 return shopDraft?.recipe||facilityDraft?.recipe?F.Credits:F.Sunlight;
}
function placementPrice(n){return placementWallet()===F.Credits?creditLabel(n):sunlightLabel(n);}
function shopPlacementDetails(type,cost){
 const remaining=placementWallet().balance(state)-cost;
 const text=SHOP_BENEFITS[type];
 const benefit=text?'<p class="ed-benefit">'+escape(text)+'</p>':'';
 return benefit+(remaining<0?'':'<div class="ed-balance"><span>확정 후 잔액</span><strong>'+placementPrice(remaining)+'</strong></div>');
}
function returnToShop(){
 if(shopDraft?.recipe||facilityDraft?.recipe){
  endEditor();journal.catalog(false);return;
 }
 const type=shopDraft?.type||(facilityDraft?.kind==='add'?'shelter':'rock-shelter');
 clearPlacement();scene.preview={};scene.inputLocked=true;scene.editing=false;
 renderEditor();syncEditorViewport();
 $('editor').querySelector('[data-action="shop-place"][data-id="'+type+'"]')?.focus({preventScroll:true});
}
function finishShopPurchase(name,cost,continueAt,type){
 if(shopDraft?.recipe||facilityDraft?.recipe){
  endEditor();notice(name+' 배치 완료 · −'+cost+'숲');return;
 }
 if(state.firstDay?.trail?.discovery&&state.recruitment.settled.length<2&&['moss','crevice'].includes(type)){
  endEditor();notice(type==='moss'?'이끼를 놓았어요. 리들리가 쉬러 올 거예요.':'햇볕 '+(F.Sunlight.balance(state)+cost)+' → '+F.Sunlight.balance(state)+' · 촉촉한 은신처가 생겼어요.');
  return;
 }
 if(guestKit&&cost===0&&F.Recruitment.starterGift(state,type)){
  if(guestTools.kit(state,F)?.missing.length){
   returnToShop();$('editor').querySelector('[data-action="shop-place"]:enabled')?.focus({preventScroll:true});
  }else endEditor();
  return;
 }
 let message=F.Recruitment.josa(name,'을','를')+' 놓았어요. · 햇볕 −'+cost.toLocaleString('ko-KR');
 if(shopDraft&&F.BambooDecor.family(type)&&!storySession){
  const id=shopDraft.id;
  clearPlacement();scene.preview={};editorMode='owned';editorCategory='all';scene.editing=true;
  selectManagedObject(id);notice(message);return;
 }
 if(continueAt){
  const p=shopProducts().find(item=>item.type===type);
  const reason=shopAvailability(p),fern=type==='bamboo-fern';
  const options=repeatDecor(type)?F.BambooDecor:fern?F.World.BambooFerns:F.World.Reeds;
  const candidates=reason?[]:options.candidates(state,continueAt);
  const allowed=point=>{try{F.validateLayout(state,{[p.id]:point});return true;}catch{return false;}};
  const next=candidates.find(point=>placementInView(point)&&allowed(point))??candidates.find(allowed);
  if(next){
   startShopPlacement(p,{...next,...(continueAt.flip===undefined?{}:{flip:continueAt.flip})});
   $('editor').querySelector('[data-action="shop-save-next"]').focus({preventScroll:true});
   return;
  }
  returnToShop();
  message+=' · '+(reason||(repeatDecor(type)?'주변에 이어 놓을 빈 땅이 없어요.':fern?'주변에 고사리를 놓을 빈 땅이 없어요.':'얕은 물가에 갈대를 심을 자리가 없어요.'));
 }else if(storySession)endEditor();
 else returnToShop();
 notice(message);
}
function cancelEditorPlacement(){
 if(fieldUI.active)return fieldUI.back();
 if(moduleBatch){
  if(!moduleBatch.points.length){resumeEditor();return;}
  dialog('이어 놓기를 취소할까요?','미리 놓은 조각과 햇볕은 그대로 남아요.',[
   {label:'계속 배치',fn:closeDialog},{label:'배치 취소',fn:()=>{closeDialog();resumeEditor();}}
  ]);
 }else if(pebbleBatch){
  if(!pebbleBatch.points.length){resumeEditor();return;}
  dialog('연속 배치를 취소할까요?','미리 놓은 징검돌은 보관함에 그대로 남아요.',[
   {label:'계속 배치',fn:closeDialog},{label:'배치 취소',fn:()=>{closeDialog();resumeEditor();}}
  ]);
 }else if(editorMode==='shop'&&(shopDraft||facilityDraft))returnToShop();
 else if(editorReturn)resumeEditor();
 else if(editorMode==='owned'&&ownedDetail){scene.preview={};showOwnedList();}
 else endEditor();
}
// Root markers are only rebuilt when the camera moves or a planting changes.
let wild=null;
function closeWild(){
 wild?.layer.remove();wild=null;
}
function wildMarkers(){
 if(!wild)return;
 if(!editor||editorMode!=='wild'){closeWild();return;}
 const cam=scene.camera,layer=wild.layer,w=scene.vw,h=cam.visibleHeight;
 if(!(w>0&&h>0))return;
 const ratio=Math.min(devicePixelRatio||1,2);
 layer.width=w*ratio;layer.height=h*ratio;
 layer.style.width=w+'px';layer.style.height=h+'px';
 const c=layer.getContext('2d');c.scale(ratio,ratio);
 function pin(p,selected,target){
  const {x,y}=cam.screen(p);
  if(x<0||x>w||y<0||y>h)return;
  c.beginPath();c.arc(x,y,selected?10:3.6,0,Math.PI*2);
  c.fillStyle=target?'#965824':selected?'#38563f':'#456444bc';c.fill();
  c.lineWidth=selected?2.4:1.45;c.strokeStyle='#fffce7';c.stroke();
  if(selected){
   // Draw the glyphs ourselves so Android font fallback cannot drop the check.
   c.beginPath();c.lineWidth=2;c.lineJoin='round';c.lineCap='round';
   if(target){c.moveTo(x-4,y);c.lineTo(x+4,y);c.moveTo(x,y-4);c.lineTo(x,y+4);}
   else{c.moveTo(x-4,y);c.lineTo(x-1,y+3);c.lineTo(x+4,y-3);}
   c.stroke();
   if(wild.group&&p===wild.selected){
    c.beginPath();c.arc(x,y,14,0,Math.PI*2);c.stroke();
   }
  }
 }
 if(wild.group){
  const centre=cam.screen(wild.selected),edge=cam.screen({...wild.selected,x:wild.selected.x+wild.radius});
  c.beginPath();c.arc(centre.x,centre.y,Math.abs(edge.x-centre.x),0,2*Math.PI);
  c.fillStyle='#e7f3c632';c.fill();c.strokeStyle='#fffdebdf';c.lineWidth=1.5;
  c.setLineDash([5,5]);c.stroke();c.setLineDash([]);
  if(!wild.mode)for(const p of wild.list)if(F.WildPlants.samePlant(p,wild.selected))pin(p,false,false);
  for(const p of wild.group)pin(p,true,false);
  for(const p of wild.destinations??[])pin(p,true,true);
 }else{
  if(!wild.mode)for(const p of wild.list)pin(p,false,false);
  if(wild.selected)pin(wild.selected,true,false);
  if(wild.target)pin(wild.target,true,true);
 }
}
const cutLabel=q=>['tree','reed','grass','bamboo','shoot'].includes(q.kind)?'베어내기':'제거하기';
function confirmCut(q){
 const reason=F.WildPlants.cutReason(state,q);
 if(reason){wild.error=reason;renderWild();syncEditorViewport();return;}
 const season=q.kind==='shoot'?' 다음 봄에 죽순이 다시 돋을 수 있어요.':
  q.kind==='bamboo'?' 대숲이 자라면서 새 대나무가 돋을 수 있어요.':'';
 const group=wild.group?.length>1?wild.group.slice():null;
 const count=group?group.length+'포기 ':'';
 dialog(q.name+' '+count+cutLabel(q),(q.stage!=null?'뿌리까지 없애서 다시 자라지 않아요. ':'선택한 식물만 없애요. ')+'보관함에 남지 않고 되돌릴 수 없어요.'+season,[
  {label:'취소',fn:closeDialog},
  {label:count+cutLabel(q),fn:()=>{
   closeDialog();
   if(wild?.selected!==q||wild.mode)return;
   if(commit(s=>group?F.WildPlants.cutStand(s,group):F.WildPlants.cut(s,q))){
    closeWild();renderWild();syncEditorViewport();notice('선택한 식물을 정리했어요.');
   }
  }}
 ]);
}
function renderWild(){
 if(!wild){
  const layer=document.createElement('canvas');
  layer.className='wild-roots';layer.setAttribute('aria-hidden','true');$('garden').after(layer);
  wild={layer,list:F.WildPlants.list(state)};
 }
 const {selected:q,mode,target,error}=wild;
 const button=(id,text,primary=false,disabled=false)=>'<button class="'+(primary?'primary':'secondary')+'" data-action="wild-action" data-id="'+id+'"'+(disabled?' disabled':'')+'>'+text+'</button>';
 const stage=q?.stage!=null&&!mode?' · '+F.World.BambooFerns.stageNames[q.stage]:'';
 const group=wild.group;
 const title=group?q.name+' 군락 · '+group.length+'포기':!q?'숲에서 자라는 식물':q.name+stage+(mode==='divide'?' · 포기 나누기':mode?' · 옮겨 심기':'');
 const groupHint=group&&(mode?(target?'주황색 위치에 함께 심어요.':'처음 고른 포기를 옮길 자리를 눌러 주세요.'):
  '범위를 바꾸거나 같은 식물을 눌러 더하고 뺄 수 있어요.');
 const hint=error||groupHint||(mode?(target?'주황색 표시가 새 자리예요. 다른 곳을 눌러도 돼요.':q.tip+'에 새 자리를 골라 주세요.'):
  q?q.reason||'포기를 나누면 원래 자리에 어미가 남아요.':wild.list.length?'초록 점을 눌러 식물을 고르세요.':'아직 옮겨 심을 식물이 없어요.');
 let buttons='';
 if(mode)buttons=button('back','취소')+button('apply','이곳에 심기',true,!target);
 else if(group)buttons=button('back','취소')+button('shrink','좁게',false,wild.radius<=.15)+button('grow','넓게',false,wild.radius>=.55)+button('together','옮기기',true,group.length<2);
 else if(q)buttons=button('back','다시 고르기')+(F.WildPlants.groupable(q)?button('stand','군락 선택'):'')+(q.stage===3?button('trim','잎 거두기'):!['shoot','moss','mosslet','tree','herb','decor'].includes(q.kind)?button('divide','포기 나누기',false,!!q.reason):'')+button('move','옮겨 심기',true);
 else if(wild.list.length)buttons=button('find','가까운 식물 찾기');
 if(q&&!mode&&!group)buttons+=button('status','상태');
 if(!mode&&!group&&!q)buttons+=button('manage','식물 관리');
 const cut=q&&q.kind!=='mosslet'&&!mode&&(!group||group.length>1&&F.WildPlants.canCutStand(q))?button('cut',cutLabel(q)):'';
 $('editor').innerHTML=editorHeader(true)+'<section class="wild-info">'+cut+'<strong>'+escape(title)+'</strong><p aria-live="polite">'+escape(hint)+'</p><div>'+buttons+'</div></section>';
 wildMarkers();
}
function wildTap(point){
 if(!wild||$('dialog-root').children.length)return true;
 const {mode,selected}=wild;
 wild.error='';wild.target=null;wild.destinations=null;
 if(wild.group&&!mode){
  const cam=scene.camera,at=cam.screen(point);
  let best=25,hit;
  for(const p of wild.list)if(F.WildPlants.samePlant(p,selected)){
   const v=cam.screen(p),d=Math.hypot(v.x-at.x,v.y-at.y);
   if(d<best){hit=p;best=d;}
  }
  if(!hit)wild.error='같은 종류의 식물 밑동을 눌러 주세요.';
  else if(hit===selected)wild.error='처음 고른 포기는 옮길 때 기준이 돼요.';
  else if(wild.group.includes(hit))wild.group=wild.group.filter(q=>q!==hit);
  else wild.group.push(hit);
 }else if(!mode){
  const cam=scene.camera,at=cam.screen(point);
  let best=25;
  for(const p of wild.list){
   const v=cam.screen(p),dist=Math.hypot(v.x-at.x,v.y-at.y);
   if(dist<best){wild.selected=p;best=dist;}
  }
  if(best===25){wild.selected=null;wild.error='식물 밑의 초록 점을 눌러 주세요.';}
 }else{
  try{
   let target;
   let destinations;
   F.transaction(state,n=>{
    if(mode==='together'){
     destinations=F.WildPlants.moveStand(n,wild.group,point);target=destinations[0];
    }else target=F.WildPlants.place(n,selected.key,point,mode==='divide');
   },()=>true);
   wild.destinations=destinations;
   wild.point=point;wild.target=target;
  }catch(e){wild.error=e.message;}
 }
 $('editor').classList.remove('folded');renderWild();syncEditorViewport();
 // A rejected bank tap should leave the camera at the bank, not back at the parent.
 if(wild.target||!wild.group&&wild.selected&&(!mode||selected.kind!=='south'))focusPlacement(wild.target||wild.selected);
 return true;
}
function wildAction(action){
 if(!wild)return;
 if(action==='manage'){showEditorMode('plants');return;}
 if(action==='status'&&wild.selected){plantStatus(wild.selected);return;}
 const {list,mode,point,selected:q}=wild;
 if(action==='stand'||action==='shrink'||action==='grow'){
  if(!F.WildPlants.groupable(q)||mode)return;
  wild.radius=action==='stand'?.25:Math.max(.15,Math.min(.55,Math.round((wild.radius+(action==='grow'?.10:-.10))*100)/100));
  wild.group=F.WildPlants.stand(list,q,wild.radius);
 }else if(action==='together'&&wild.group?.length>=2)wild.mode=action;
 if(action==='trim'&&q&&!mode){
  if(commit(s=>F.WildPlants.trim(s,q))){
   closeWild();renderWild();syncEditorViewport();notice('낙엽 한 장을 얻었어요. 뿌리는 남겨 뒀어요.');
  }
  return;
 }
 if(action==='cut'&&q&&!mode)return confirmCut(q);
 if(action==='apply'&&mode&&wild.target){
  const group=wild.group;
  if(commit(n=>mode==='together'?F.WildPlants.moveStand(n,group,point):F.WildPlants.place(n,q.key,point,mode==='divide'))){
   closeWild();renderWild();syncEditorViewport();
   notice(group?group.length+'포기를 함께 옮겼어요.':mode==='divide'?'새 포기를 심었어요.':'새 자리로 옮겨 심었어요.');
  }
  return;
 }
 if(action==='back'){
  if(!mode){if(wild.group)wild.group=null;else wild.selected=null;}
  wild.mode='';wild.destinations=null;
 }
 else if(action==='find'){
  const cam=scene.camera,centre=cam.world(scene.vw/2,cam.visibleHeight/2);
  const dist=p=>F.Space.distance(centre,p);
  wild.selected=list.reduce((a,b)=>dist(a)<dist(b)?a:b);focusWorld(wild.selected);
 }else if(q&&(action==='move'||action==='divide'&&!q.reason))wild.mode=action;
 wild.error='';wild.target=null;renderWild();syncEditorViewport();
}
function showEditorMode(mode){
 if(editorMode===mode&&!plantList()){
  if(mode==='owned'){showOwnedList();return;}
  $('editor').classList.remove('folded');renderEditor();syncEditorViewport();return;
 }
 const change=()=>{
  closeWild();editorMode=mode==='plants'?'owned':mode;editorCategory=mode==='plants'?'plant':'all';clearPlacement();scene.preview={};scene.selectedPatch=null;ownedDetail=false;
  scene.editing=editorMode==='owned';scene.inputLocked=!scene.editing;
  $('editor').classList.remove('folded');renderEditor();syncEditorViewport();
 };
 if(Object.keys(scene.preview).length){
  dialog('꾸미기 변경을 취소할까요?','지금 편집한 배치가 취소돼요.',[
   {label:'계속 편집',fn:closeDialog},{label:mode==='shop'?'재료 상점 보기':mode==='owned'?'사물 보기':mode==='storage'?'보관함 보기':'식물 보기',fn:()=>{closeDialog();change();}}
  ]);
 }else change();
}
function shadeRouteText(status){
 if(status==='open')return '엘레판이 볕 드는 자리에서 이 그늘까지 걸어갈 수 있어요.';
 if(status==='low-light')return '지금은 볕이 약해요. 밝아지면 엘레판이 다닐 길을 확인할 수 있어요.';
 return '엘레판이 못 와요. 볕 드는 곳 가까이 옮겨 보세요.';
}
let impactDraft=null;
function layoutImpactNote(request){
 const key=JSON.stringify(request);
 if(impactDraft?.state!==state||impactDraft.key!==key){
  impactDraft={state,key,result:window.ForestLayoutImpact.preview(F,state,request)};
 }
 const result=scene.layoutImpact=impactDraft.result;
 if(!result)return '';
 let message='',status='open';
 if(result.purchaseShade){
  status=result.purchaseShade.status;
  message=shadeRouteText(status);
 }else if(result.kind==='shade'&&result.valid){
  const route=result.elephan;
  message='잎 그늘이 닿는 범위예요.';
  if(route&&route.before!==route.after){
   status=route.after?'open':'blocked';
   message=route.after?'엘레판이 볕 드는 자리에서 그늘까지 걸을 수 있어요.':'엘레판이 볕 드는 자리에서 그늘까지 가기 어려워져요.';
  }
 }else if(result.kind==='shelter'&&(result.valid||result.status==='blocked')){
  status=result.status;
  const source=result.sourceId==='spring'?'기본 샘터':'샘터 '+result.sourceId.slice(-1);
  message=status==='open'?source+'에서 쉼터 입구까지 걸을 수 있어요.':
   result.blockedShelterId===result.id?'쉼터 입구로 가는 길이 막혀요.':'다른 쉼터 입구로 가는 길이 막혀요.';
 }
 return message?'<p class="ed-impact" data-layout-impact="'+result.kind+'" data-status="'+status+'">'+escape(message)+'</p>':'';
}
const mirrored=p=>F.Trees.kind(p.id)?F.Trees.direction(p)<0:!!p.flip;
const mirrorButton=(action,p)=>'<button class="secondary" data-action="'+action+'" aria-pressed="'+mirrored(p)+'">좌우 뒤집기</button>';
const fernTools=(stage,flip)=>'<div class="ed-fern-tools"><span>'+F.World.BambooFerns.stageNames[stage]+'</span>'+flip+'</div>';
function renderEditor(){
 if(touchTools.active)return touchTools.refresh();
 if(fieldUI.active)return fieldUI.render();
 if(scene.brookDraft)return;
 if(placementChecking&&scene.drag)return;
 scene.layoutImpact=scene.layoutGrowth=scene.creekPlacementConflict=scene.layoutBlockedRoute=null;
 $('editor').dataset.mode=moduleBatch?'modules':pebbleBatch?'trail':shopDraft||facilityDraft||scene.restorePreview?'placement':editorMode==='owned'&&ownedDetail?'owned-edit':editorMode;
 $('sunlight-balance').setAttribute('aria-expanded',String(editor&&editorMode==='shop'));
 if(moduleBatch)return renderModuleBatch();
 if(pebbleBatch)return renderPebbleBatch();
 if(facilityDraft)return renderFacilityEditor();
 if(scene.restorePreview)return renderRestoreEditor();
 if(shopDraft)return renderShopPlacement();
 if(editorMode==='wild')return renderWild();
 if(editorMode==='shop')return renderShop();
 if(editorMode==='storage')return drawStorage();
 const items=scene.editorItems(),p=items.find(x=>x.id===scene.selectedPatch);
 if(ownedDetail&&!p){ownedDetail=false;scene.selectedPatch=null;$('editor').dataset.mode='owned';}
 if(ownedDetail)return drawOwnedDetail(p,items);
 drawOwnedCatalog(items);
}
function showOwnedList(){
 ownedDetail=false;editorMore=false;
 const ed=$('editor');ed.classList.remove('folded');
 renderEditor();syncEditorViewport();
}
let changingShape=false;
function selectManagedObject(id){
 if(plantItem(editKind(id))!==plantList())return;
 const item=scene.editorItems().find(p=>p.id===id);
 if(!item)return;
 const ed=$('editor'),list=ed.querySelector('.ed-owned-list');
 if(list)ownedScroll=list.scrollTop;
 ed.classList.remove('folded');
 ownedDetail=true;editorMore=false;changingShape=false;scene.selectedPatch=id;
 renderEditor();syncEditorViewport();if(id===F.World.BROOK_ID)frameBrook();else focusPlacement(item);
}
function ownedDraftStatus(p){
 let error='';
 const count=Object.keys(scene.preview).length;
 if(count){
  const routeTarget=p&&F.Objects.kindOf(p.id)==='spring'&&scene.preview[p.id]?p.id:undefined;
  const result=checkPlacement([scene.preview,routeTarget],()=>F.validateLayout(state,scene.preview,routeTarget));
  error=showPlacementError(result.error);
  if(routeTarget)scene.layoutImpact=result.proposal;
 }
 const cost=F.layoutCost(state,scene.preview),shortage=F.Sunlight.status(state,cost);
 const message=error||shortage;
 const feedback=message?'<p class="ed-error" role="status">'+escape(message)+'</p>':'';
 const save='<button class="primary ed-confirm" data-action="save-layout" '+(message?'disabled':'')+'>배치 완료'+(cost?' '+sunlightLabel(cost):'')+'</button>';
 return {count,error,feedback,save};
}
const catalogViews=new WeakMap();
let catalogFrame=0;
function queueCatalogView(){
 if(catalogFrame)return;
 catalogFrame=requestAnimationFrame(()=>{
  catalogFrame=0;
  const list=$('editor').querySelector('.ed-owned-list');
  if(!list?.clientHeight||!catalogViews.has(list))return;
  for(const {row,point} of catalogViews.get(list)){
   if(!Number.isFinite(point?.x)||!Number.isFinite(point.y))continue;
   const {x,y}=scene.camera.screen(point);
   const visible=x>=0&&x<=scene.vw&&y>=0&&y<=scene.camera.visibleHeight;
   row.querySelector('.ed-near').hidden=!visible;
   if(!list.scrollTop)row.style.order=visible?'-1':'';
  }
 });
}
function drawOwnedCatalog(items){
 const ed=$('editor'),list=ed.querySelector('.ed-owned-list');
 if(list)ownedScroll=list.scrollTop;
 const cards=editorCards(items).filter(card=>!card.kept&&(editorRegion==='all'||layoutRegion(card)===editorRegion)&&
  plantItem(card.kind)===plantList()&&(plantList()||editorCategory==='all'||editorCategory===catalogGroup(card.kind))&&matchesPart(card.name,card.kind));
 const rows=partGroups(cards,c=>c.kind).map(group=>partRows(group,card=>{
  const area=editorRegion==='all'?editRegionLabel(layoutRegion(card)):'';
  const attr=card.action?'data-action="'+card.action+'" data-id':'data-patch';
  return '<li><button class="ed-owned-card" '+attr+'="'+escape(card.id)+'">'+editThumb(card.kind,card.id)
   +'<span><strong>'+escape(card.name)+'</strong>'+(area?'<small>'+escape(area)+'</small>':'')+'</span>'
   +'<span><span class="ed-near" hidden>화면 안</span></span>'+
   '<span class="ed-owned-arrow" aria-hidden="true">'+icon('arrow')+'</span></button></li>';
 })).join('');
 const draft=ownedDraftStatus(),label=plantList()?'식물':'사물';
 ed.innerHTML=editorHeader()+'<div class="ed-body">'+editorBrowseControls()+(plantList()?'<strong>식물 관리</strong>':editorGroupButtons(editorCategory,CATALOG_GROUPS.filter(([key])=>key!=='plant')))
  +'<p class="ed-result-count">'+cards.length+'개 항목</p><ul class="ed-owned-list" aria-label="숲에 놓인 '+label+'" >'
  +(rows||'<li class="ed-empty">'+((editorQuery?'찾는 ':'이 목록에 놓인 ')+label+'이 없어요.')+'</li>')+'</ul>'
  +(draft.count?draft.feedback+'<div class="ed-actions ed-owned-pending"><span>변경 '+draft.count+'개</span>'+draft.save+'</div>':'')+'</div>';
 const catalog=ed.querySelector('.ed-owned-list');
 catalog.scrollTop=ownedScroll;
 const lookup=new Map(cards.map(c=>[c.id,c]));
 const itemsOnMap=[...catalog.querySelectorAll('.ed-owned-card')].map(button=>{
  const id=button.dataset.patch||button.dataset.id;
  return {row:button.parentElement,point:scene.preview[id]||lookup.get(id)};
 });
 // Measure after the editor has resized the playable area. Keep scrolled rows still.
 catalogViews.set(catalog,itemsOnMap);
 queueCatalogView();
}
function canStoreItem(p){
 const type=editKind(p.id);
 return p.id===F.World.BROOK_ID||F.BambooDecor.spec(p.id)||F.BambooGrove.isBench(p.id)||F.BambooGrove.isSpring(p.id)||F.World.BambooFerns.is(p.id)||!!F.World.Reeds.at(state,p.id)||F.Trees.active(state).some(t=>t.id===p.id)||
  F.STORABLE.includes(type)&&!!F.Objects.patch(state,p.id);
}
function drawOwnedDetail(p,items){
 const ed=$('editor'),type=editKind(p.id),shelf=type==='stone-shelf',fern=type==='bamboo-fern';
 const canStore=canStoreItem(p);
 const draft=ownedDraftStatus(p);
 let copy='';
 if(shelf||F.Objects.COPY_KINDS.includes(type)){
  const id=shelf?F.World.SHELF_IDS.find(id=>!items.some(item=>item.id===id)):F.Objects.nextCopyId(state,p.id,scene.preview);
  const count=items.filter(item=>editKind(item.id)===type).length+(state.objects?.stored||[]).filter(item=>editKind(item.id)===type).length;
  copy='<button class="secondary" data-action="'+(shelf?'shelf-copy':'object-add')+'" '+(id?'':'disabled')+'>복사 · '+count+'/3 '+sunlightLabel(F.Sunlight.prices[type])+'</button>';
 }
 const flip=type===F.World.BROOK_ID?'<button class="secondary" data-action="brook-edit">물길 편집</button>':mirrorButton(shelf?'shelf-mirror':type==='willow'?'willow-mirror':'object-mirror',p);
 const impact=type==='shade'?layoutImpactNote({kind:'shade',id:p.id,positions:scene.preview,error:draft.error}):
  !draft.error&&F.Trees.kind(p.id)?treeGrowthNote(p.id,draft.count?scene.preview:undefined):'';
 const detail=[editRegionLabel(layoutRegion({...p,kind:type})),fern&&F.World.BambooFerns.stageNames[F.World.BambooFerns.stage(p)]].filter(Boolean).join(' · ');
 ed.innerHTML='<div class="ed-head ed-owned-head"><button class="ed-icon" data-action="owned-list" aria-label="배치 목록으로">'+icon('back')+'</button>'
  +'<div><h2>'+escape(p.name)+'</h2><small>'+escape(detail)+'</small></div></div>'
  +'<p class="ed-placement-tip">'+(type===F.World.BROOK_ID?'돌을 옮기면 빗물이 흐를 길이 보여요.':'놓을 자리를 누르거나 사물을 끌어 옮겨요.')+(draft.count?' · 변경 '+draft.count+'개':'')+'</p>'
  +draft.feedback+routeImpactNote()+impact+'<div class="ed-owned-tools">'
  +'<button class="ed-menu secondary" data-action="editor-more" aria-expanded="'+editorMore+'">세부 조정</button>'+(F.BambooDecor.family(p.id)?moduleTurnButton(p):flip)
  +(canStore?'<button class="secondary" data-action="store-object" data-id="'+escape(p.id)+'">보관하기</button>':'')+'</div>'
  +(F.BambooDecor.family(p.id)?'<div class="ed-module-links">'+moduleLinkButton(true)+
    (F.BambooDecor.moduleTypes(p.id).length>1?'<button class="secondary" data-action="change-shape" aria-expanded="'+changingShape+'" '+(draft.count?'disabled':'')+'>모양 변경</button>':'')+
    (F.BambooDecor.isBend(p.id)?flip:'')+'</div>'+(changingShape&&!draft.count?ownedShapes(p.id):''):'')
  +(editorMore?'<div class="ed-owned-adjust">'+editorPad()+copy+'</div>':'')
  +'<div class="ed-actions"><button class="secondary" data-action="cancel-layout">취소</button>'+draft.save+'</div>';
}
function updateEditorSearch(event){
 const input=event.target;
 if(!input.classList.contains('ed-search')||event.isComposing||!input.isConnected)return;
 editorFiltersOpen=true;
 editorQuery=input.value;
 const start=input.selectionStart,end=input.selectionEnd,ed=$('editor');
 const list=ed.querySelector('.ed-catalog,.ed-storage-list,.ed-owned-list');if(list)list.scrollTop=0;
 shopScroll=storageScroll=ownedScroll=0;renderEditor();
 const next=ed.querySelector('.ed-search');if(!next)return;next.focus({preventScroll:true});
 if(start!==null&&end!==null)next.setSelectionRange(start,end);
}
$('editor').addEventListener('input',updateEditorSearch);
$('editor').addEventListener('compositionend',updateEditorSearch);
function placementInView(point){
 const cam=scene.camera,p=cam.screen(point);
 return p.x>=40&&p.x<=scene.vw-40&&p.y>=56&&p.y<=cam.visibleHeight-35;
}
function focusPlacement(point){
 if(placementInView(point))return;
 const cam=scene.camera,p=cam.screen(point);
 cam.pan(scene.vw/2-p.x,cam.visibleHeight*.6-p.y);
 scene.cameraChanged();
}
function setupPlacementDrag(draft,contains){
 let grab=null;
 scene.placementGrab=point=>{
  if(!contains(point))return false;
  grab={dx:draft.x-point.x,dy:draft.y-point.y};
  return true;
 };
 scene.placementDrag=point=>{
  if(!grab)return;
  draft.x=Math.round((point.x+grab.dx)*400)/400;
  draft.y=Math.round((point.y+grab.dy)*400)/400;
 };
}
function tapSinglePlacement(point){
 const draft=shopDraft?.point??scene.restorePreview??(facilityDraft&&placeFacility(facilityDraft.kind)?facilityDraft:null);
 const managed=!draft&&!facilityDraft&&editorMode==='owned'&&ownedDetail;
 if(!draft&&!managed)return false;
 // In placement management, tapping a different object still selects it.
 if(managed&&(scene.pickFrame?scene.pickAt(point,true):scene.patchAt(point)||scene.facilityAt(point)))return false;
 const item=facilityDraft?null:selectedModule();
 if(!draft&&!item)return false;
 if(draft){
  const from=scene.camera.screen(draft),to=scene.camera.screen(point);
  if(Math.hypot(to.x-from.x,to.y-from.y)<=8)return true;
 }
 const position={x:Math.round(point.x*400)/400,y:Math.round(point.y*400)/400};
 const D=F.BambooDecor;
 if(item&&D.isModule(item))positionModule(item,D.snap({...item,...position},D.sites(state,scene.preview)));
 else if(draft)Object.assign(draft,position);
 else scene.preview[item.id]={...scene.preview[item.id],...position};
 renderEditor();return true;
}
function saveEditorReturn(){
 const panel=$('editor');
 if(editorMode==='storage')storageScroll=panel.querySelector('.ed-storage-list')?.scrollTop??storageScroll;
 if(editorMode==='owned')ownedScroll=panel.querySelector('.ed-owned-list')?.scrollTop??ownedScroll;
 editorReturn={mode:editorMode,preview:scene.preview,sel:scene.selectedPatch,folded:panel.classList.contains('folded'),ownedDetail};
 $('editor').classList.remove('folded');
 scene.preview={};
}
const MODULE_ARROWS=['→','↘','↓','↙','←','↖','↑','↗'];
const moduleTurnButton=p=>'<button class="secondary" data-action="module-turn">방향 바꾸기'+(p.turn===undefined?'':' '+MODULE_ARROWS[p.turn])+'</button>';
const moduleLinkButton=enabled=>shopDraft?.recipe?'':'<button class="secondary" data-action="module-start" '+(enabled?'':'disabled')+'>이어 붙이기</button>';
const moduleTools=(p,valid,flipAction)=>'<div class="ed-module-links">'+moduleTurnButton(p)+moduleLinkButton(valid)
 +(F.BambooDecor.isBend(p.id)?mirrorButton(flipAction,p):'')+'</div>';
function positionModule(p,q){
 const next={x:q.x,y:q.y,flip:q.flip,turn:q.turn};
 if(shopDraft)Object.assign(shopDraft.point,next);
 else if(scene.restorePreview)Object.assign(scene.restorePreview,next);
 else scene.preview[p.id]=next;
}
function selectedModule(){
 if(shopDraft)return {id:shopDraft.id,...shopDraft.point};
 return scene.restorePreview??scene.editorItems().find(p=>p.id===scene.selectedPatch);
}
function moduleSourceError(batch,points=batch.points){
 try{return {cost:F.planModulePlacement(state,points,batch.anchorDraft).cost,error:''};}
 catch(error){return {cost:0,error:error.message};}
}
function startModuleBatch(){
 if(shopDraft?.recipe)return;
 const D=F.BambooDecor,p=selectedModule();
 if(!p||!D.family(p.id))return;
 const from=shopDraft?'shop':scene.restorePreview?'storage':'owned';
 const start={id:p.id,x:p.x,y:p.y,turn:p.turn??0,flip:!!p.flip};
 const anchorDraft=from==='owned'&&(scene.preview[p.id]||p.turn===undefined)?start:null;
 const batch={type:D.typeOf(p.id),from,anchorDraft,
  ends:D.shape(start).ports,points:from==='owned'?[]:[start],side:null,turn:undefined,history:[],problem:'',blocked:null};
 const problem=moduleSourceError(batch).error;
 if(problem){notice(problem);return;}
 if(!editorReturn){
  if(shopDraft)scene.preview={};
  saveEditorReturn();
 }
 clearPlacement();
 if(anchorDraft)scene.preview={[anchorDraft.id]:anchorDraft};
 scene.inputLocked=true;scene.editing=false;
 moduleBatch=scene.moduleBatch=batch;
 scene.placementGrab=point=>{
  const side=nearModuleEnd(batch,point);
  if(side===null)return false;
  batch.side=side;
  return true;
 };
 scene.placementDrag=point=>{batch.dragTarget=point;};
 renderEditor();syncEditorViewport();focusWorld(start,1.05);
}
function nearModuleEnd(batch,point){
 const cam=scene.camera,at=cam.screen(point);
 const distances=batch.ends.map(end=>{if(!end)return Infinity;const q=cam.screen(end);return Math.hypot(q.x-at.x,q.y-at.y);});
 const side=distances[0]<distances[1]?0:1;
 return distances[side]<=18?side:null;
}
function nextModule(batch){
 const D=F.BambooDecor,used=new Set(batch.points.map(p=>p.id));
 if(batch.from!=='shop'){
  const stored=D.records(state).find(p=>p.stored&&D.typeOf(p.id)===batch.type&&!used.has(p.id));
  if(stored)return stored.id;
 }
 return batch.from==='storage'?null:D.nextId(state,batch.type,used);
}
function extendModuleBatch(target,multiple=false){
 const D=F.BambooDecor,b=moduleBatch;
 const tapped=nearModuleEnd(b,target);
 if(!multiple&&tapped!==null){b.side=tapped;b.problem='';b.blocked=null;renderEditor();return;}
 const gaps=b.ends.map(end=>end?D.distance(target,end):Infinity);
 const side=b.ends[b.side]?b.side:gaps[0]<gaps[1]?0:1;
 let problem='',added=0;
 for(let i=0;i<(multiple?24:1);i++){
  const end=b.ends[side];
  if(!end){if(!added)problem='이쪽 조각은 끝났어요. 다른 끝점을 골라 주세요.';break;}
  const id=nextModule(b);
  if(!id){problem=b.from==='storage'?'보관함에 이 조각이 더 없어요.':'이 조각은 더 살 수 없어요.';break;}
  const options=D.extensions(id,end,target,b.turn);
  if(!options.length){problem='이 방향은 연결할 수 없어요. 다른 방향을 골라 주세요.';break;}
  const closest=options[0].gap;
  if(multiple&&added&&closest>=D.distance(end,target)-.025)break;
  let rejected='';
  const next=options.find(option=>{
   if(option.gap>closest+.075)return false;
   const {error}=moduleSourceError(b,[...b.points,option.p]);
   if(error)rejected||=error;
   return !error;
  });
  if(!next){problem=rejected;break;}
  b.history.push({ends:[...b.ends],side:b.side});
  b.points.push(next.p);b.ends[side]=next.end;b.side=side;added++;
  if(!multiple||!next.end||next.gap<.11)break;
 }
 b.problem=problem;b.blocked=problem?target:null;
 renderEditor();
}
function renderModuleBatch(){
 const D=F.BambooDecor,b=moduleBatch,n=b.points.length;
 const ed=$('editor');
 const hadFocus=ed.contains(document.activeElement);
 const control=hadFocus&&document.activeElement.dataset.action;
 const controlId=control==='module-type'&&document.activeElement.dataset.id;
 const {cost,error}=moduleSourceError(b);
 const choices=D.moduleTypes(b.type);
 const types=choices.length<2?'':'<div class="ed-module-links">'+choices.map(type=>
  '<button class="secondary" data-action="module-type" data-id="'+type+'" aria-pressed="'+(b.type===type)+'">'+shapeName(type)+'</button>').join('')+'</div>';
 const problem=b.problem||error;
 const tip=problem||(b.ends.some(Boolean)?'끝점에서 끌거나, 끝점을 고른 뒤 숲을 눌러요.':'양 끝을 마감했어요. 더 잇고 싶으면 끝 조각을 되돌려요.');
 const direction=b.turn===undefined?'자동':MODULE_ARROWS[b.turn];
 ed.innerHTML='<div class="ed-head ed-placement"><button class="ed-icon" data-action="cancel-layout" aria-label="꾸미기로 돌아가기">'+icon('back')+'</button>'
  +'<div class="ed-module-heading"><h2>'+D.moduleName(b.type)+' 이어 붙이기</h2>'
  +'<p class="ed-trail-count" role="status"><strong>'+n+'개 배치 중</strong>'+(cost?' · '+sunlightLabel(cost):'')+'</p></div></div>'
  +'<p class="ed-placement-tip'+(problem?' ed-error':'')+'">'+escape(tip)+'</p>'+types
  +'<label id="ed-module-direction" class="ed-module-direction"'+(b.directionOpen?'':' hidden')+'>다음 조각 방향'
  +'<select data-action="module-direction"><option value="">자동</option>'
  +['동','남동','남','남서','서','북서','북','북동'].map((label,turn)=>
   '<option value="'+turn+'"'+(b.turn===turn?' selected':'')+'>'+MODULE_ARROWS[turn]+' '+label+'</option>').join('')+'</select></label>'
  +'<div class="ed-actions"><button class="secondary" data-action="module-direction-toggle" aria-expanded="'+!!b.directionOpen+'" aria-controls="ed-module-direction">방향 '+direction+'</button>'
  +'<button class="secondary" data-action="module-undo" '+(b.history.length?'':'disabled')+'>되돌리기</button>'
  +'<button class="primary ed-confirm" data-action="module-save" '
  +(n&&!error?'':'disabled')+'>배치 확정</button></div>';
 ed.querySelector('[data-action="module-direction"]').onchange=event=>{
  const value=event.target.value;
  b.turn=value===''?undefined:Number(value);
  b.problem='';b.blocked=null;renderEditor();
 };
 if(control)ed.querySelector('[data-action="'+control+'"]'+(controlId?'[data-id="'+controlId+'"]':''))?.focus({preventScroll:true});
}
function storedPebbles(){
 return F.BambooDecor.records(state).filter(p=>p.stored&&F.BambooDecor.typeOf(p.id)===F.BambooDecor.PEBBLES);
}
const pebbleApproach=[[-.071,.055],[.032,.096],[.143,.136],[.242,.184],[.324,.244],[.385,.312]];
function startPebbleBatch(){
 if(pebbleBatch)return;
 const available=storedPebbles();
 if(available.length<2)return;
 saveEditorReturn();
 const eaves=F.BambooGrove.benchSites(state).find(site=>site.id===F.BambooGrove.EAVES);
 const start=eaves??F.World.BAMBOO_ENTRY;
 const guides=[];
 for(const [dx,dy] of pebbleApproach.slice(0,available.length)){
  const y=start.y+dy,trail=F.BambooGrove.trailX(y);
  const side=trail<start.x?-1:1;
  const progress=dy/pebbleApproach.at(-1)[1];
  const drift=Math.max(-.09,Math.min(.09,Math.abs(trail-start.x)-.53));
  const x=start.x+side*(dx+drift*progress)+(eaves?.flip?-.025:.025)*(1-progress);
  const point={...available[guides.length],x,y};
  try{guides.push(F.planPebbleRestore(state,[...guides,point]).at(-1));}catch{}
 }
 pebbleBatch=scene.decorRestoreBatch={points:[],guides,available:available.map(({id,flip})=>({id,flip})),problem:'',blocked:null};
 scene.inputLocked=true;scene.editing=false;
 renderEditor();syncEditorViewport();
 const cam=scene.camera;
 scene.syncWorld();cam.setOverview(false);
 cam.zoom(Math.min(1.1,cam.vw/(cam.fit*cam.width*.84),cam.visibleHeight/(cam.fit*cam.height*.76)));
 const end=guides.at(-1)??start;
 cam.follow({x:(start.x+end.x)/2,y:(start.y-(eaves?.height??.24)*.55+end.y)/2});
 scene.cameraChanged();
}
function renderPebbleBatch(){
 const {points,available,problem}=pebbleBatch,total=points.length;
 $('editor').innerHTML='<div class="ed-head ed-placement"><button class="ed-icon" data-action="cancel-layout" aria-label="보관함으로 돌아가기">'+icon('back')+'</button>'
  +'<h2>작은 징검돌</h2><button class="secondary ed-trail-undo" data-action="pebble-undo" '+(total?'':'disabled')+'>되돌리기</button></div>'
  +'<p class="ed-trail-count" role="status"><strong>'+total+'개 배치 중</strong> · '+(available.length-total)+'개 남음</p>'
  +'<p class="ed-placement-tip'+(problem?' ed-error':'')+'">'+escape(problem||(total===available.length?'꺼낼 수 있는 징검돌을 모두 놓았어요.':'숲을 한 번 누를 때마다 징검돌 하나를 놓아요.'))+'</p>'
  +'<div class="ed-actions"><button class="secondary" data-action="cancel-layout">취소</button><button class="primary ed-confirm" data-action="pebble-save" '+(total?'':'disabled')+'>'+(total?total+'개 ':'')+'배치 확정</button></div>';
}
scene.onPlacementTap=(point,grabbed)=>{
 if(touchTools.active)return $('dialog-root').children.length>0||touchTools.tap(point);
 if(editor&&editorMode==='wild')return wildTap(point);
 if(fieldUI.tap(point,grabbed))return true;
 if(scene.streamPreview?.mode==='prop'){
  if(!$('dialog-root').children.length)scene.streamPreview.updatePlacement(point);
  return true;
 }
 if(moduleBatch){
  if(!grabbed&&!$('dialog-root').children.length)extendModuleBatch(point);
  return true;
 }
 const batch=pebbleBatch;
 if(!batch)return editor&&!$('dialog-root').children.length&&tapSinglePlacement(point);
 if($('dialog-root').children.length)return true;
 const item=batch.available[batch.points.length];
 if(!item)return true;
 const target=scene.camera.screen(point);
 let guide=null,distance=17;
 for(const p of batch.guides){
  const screen=scene.camera.screen(p),delta=Math.hypot(screen.x-target.x,screen.y-target.y);
  if(delta<distance){guide=p;distance=delta;}
 }
 const next={...item,x:guide?.x??Math.round(point.x*400)/400,y:guide?.y??Math.round(point.y*400)/400};
 try{
  F.planPebbleRestore(state,[...batch.points,next]);batch.points.push(next);batch.problem='';batch.blocked=null;
 }catch(error){batch.problem=error.message;batch.blocked=next;}
 renderPebbleBatch();
 return true;
};
function startRestore(id){
 if(!editor||facilityDraft||scene.restorePreview)return;
 const tree=F.Trees.kind(id),reed=F.World.Reeds.is(id),fern=F.World.BambooFerns.is(id);
 const bench=F.BambooGrove.benchDesign(id);
 const decor=F.BambooDecor.spec(id);
 const items=id===F.World.BROOK_ID?[F.World.storedBrook(state)].filter(Boolean):
  decor?F.BambooDecor.records(state).filter(p=>p.stored):tree?F.Trees.stored(state):reed?F.World.Reeds.stored(state):
  bench?F.BambooGrove.benchRecords(state).filter(p=>p.stored):
  fern?F.World.BambooFerns.all(state).filter(p=>p.stored):F.BambooGrove.isSpring(id)?
  [F.BambooGrove.springObject(state)].filter(p=>p?.stored):state.objects?.stored;
 const item=items?.find(p=>p.id===id);
 if(!item)return;
 let position;
 try{position=F.restoreSpot(state,id);}catch{position={x:item.x,y:item.y};}
 saveEditorReturn();editorMore=false;
 const draft=scene.restorePreview={...item,...position,name:decor?.name??bench?.name??(tree?F.Trees.name(id):reed?F.World.Reeds.name(id):fern?F.World.BambooFerns.name(id):item.name)};
 scene.editing=false;
 scene.inputLocked=true;
 const pose=decor?F.BambooDecor.pose(draft):bench&&F.BambooGrove.benchPose(id,draft);
 setupPlacementDrag(draft,point=>Math.abs(point.x-draft.x)<(pose?pose.width/2:.16)&&
  point.y>draft.y-(pose?.height??(tree?F.Trees.visual(draft).height:.16))&&point.y<draft.y+.075);
 renderEditor();
 syncEditorViewport();
 if(id===F.World.BROOK_ID){frameBrook();return;}
 const arch=F.BambooDecor.meadowStarter(state)?.id===id&&F.World.meadowRuin(state);
 if(arch&&F.BambooDecor.distance(draft,arch)<.6){
  const cam=scene.camera,art=scene.assets.windMeadowArch;
  const upper=arch.y-(art?.width ? .77*cam.width*art.height/(cam.height*art.width) : .29);
  const lower=draft.y+.15;
  cam.zoom(Math.min(cam.z,(cam.visibleHeight-34)/(cam.fit*cam.height*(lower-upper))));
  cam.follow({x:arch.x,y:(upper+lower)/2});
  scene.cameraChanged();
 }else focusPlacement(draft);
}
function placementStatus(valid,affordable){
 if(!valid)return '배치 불가';
 if(!affordable)return placementWallet()===F.Credits?'숲 부족':'햇볕 부족';
 const impact=scene.layoutImpact;
 if(impact?.purchaseShade?.status==='blocked'||impact?.status==='blocked'||(impact?.elephan?.before&&!impact.elephan.after))return '이동 경로 주의';
 return '✓ 배치 가능';
}
function placementPanel(title,valid,message,action,more='',cost=0,details='',affordable=true,repeat=false){
 const disabled=valid&&affordable?'':'disabled';
 const price=cost?' '+placementPrice(cost):'';
 const verb=repeat==='place'?'놓고':'심고';
 const controls=repeat
  ?'<button class="secondary" data-action="shop-save-next" '+disabled+'>'+verb+' 계속'+price+'</button><button class="primary ed-confirm" data-action="'+action+'" '+disabled+'>배치 확정'+price+'</button>'
  :'<button class="secondary" data-action="cancel-layout">취소</button><button class="primary ed-confirm" data-action="'+action+'" '+disabled+'>배치 확정'+price+'</button>';
 return '<div class="ed-head ed-placement"><button class="ed-icon" data-action="cancel-layout" aria-label="꾸미기로 돌아가기">'+icon('back')+'</button><h2>'+escape(title)+'</h2>'
  +'<span class="ed-status'+(valid&&affordable?'':' ed-error')+'">'+placementStatus(valid,affordable)+'</span></div>'
  +'<p class="ed-placement-tip" role="status">'+escape(message)+'</p>'+details+'<div class="ed-actions">'+more
  +controls+'</div>';
}
function renderRestoreEditor(){
 const d=scene.restorePreview;
 const modular=F.BambooDecor.family(d.id);
 const firstTrail=F.BambooDecor.meadowStarter(state)?.id===d.id;
 const {error:problem}=checkPlacement(['restore',d.id,d.x,d.y,d.flip,d.turn],()=>F.validateRestore(state,d.id,d));
 const error=showPlacementError(problem);
 d.valid=!error;
 scene.layoutImpact=scene.layoutGrowth=null;
 const impact=editKind(d.id)==='shade'?layoutImpactNote({kind:'shade',id:d.id,restore:{x:d.x,y:d.y},error}):
  !error&&F.Trees.kind(d.id)?treeGrowthNote(d.id,undefined,d):'';
 const fern=F.World.BambooFerns.is(d.id),bench=F.BambooGrove.isBench(d.id),flip=mirrorButton('restore-mirror',d);
 const more=modular?'':editorMenu((fern||bench||d.id===F.World.BROOK_ID?'':'<div class="ed-extra">'+flip+'</div>')+editorPad('restore-shift'))+(bench?flip:'');
 const hint=d.id===F.World.BROOK_ID?'돌을 옮겨 비가 올 때 흐를 물길을 확인해 보세요.':firstTrail&&F.World.meadowRuin(state)?'길 끝을 돌문 입구에 맞춰 놓으면 친구가 산책하다 돌문을 지나가요.':
  F.World.Reeds.is(d.id)?'청록색 물가를 누르거나 갈대를 끌어 자리를 골라요.':'놓을 자리를 누르거나 사물을 끌어 옮겨요.';
 $('editor').innerHTML=placementPanel(firstTrail?'첫 오솔길 놓기':d.name+' 배치',!error,error||hint,'restore-object-save',more,0,
  routeImpactNote()+impact+(fern?fernTools(F.World.BambooFerns.stage(d),flip):'')+(modular?moduleTools(d,!error,'restore-mirror'):''));
}
function adjacentCopyPosition(subject,tryPlacement){
 for(const [dx,dy] of [[.55,0],[-.55,0],[0,.18],[0,-.18],[.35,.21],[-.35,.21],[.75,0],[-.75,0],[1,0],[-1,0],[0,.32],[0,-.32]]){
  const point={x:subject.x+dx,y:subject.y+dy,flip:!!subject.flip};
  try{tryPlacement(point);return point;}catch{}
 }
 return {x:subject.x,y:subject.y,flip:!!subject.flip};
}
function visibleGroveCenter(){
 const camera=scene.camera,q={x:camera.cx,y:camera.cy};
 return F.World.areaOpen(state,'lower')&&F.World.inside(state,q,F.World.BAMBOO_BAND)?q:null;
}
const placeFacility=kind=>['add','move','restore','copy'].includes(kind);
function editFacility(id,kind){
 if(!editor||facilityDraft||scene.restorePreview)return;
 saveEditorReturn();
 startFacilityEdit(id,kind);
}
function startFacilityEdit(id,kind,offer){const f=F.Shelter.facility(state,id),stored=F.Shelter.storedFor(state,kind,id),subject=kind==='add'?stored:stored||f;facilityDraft={id,kind,recipe:offer?.recipe,x:subject?.x??.45,y:subject?.y??.70,flip:!!subject?.flip};
 const grove=(kind==='add'&&!stored||kind==='copy')&&visibleGroveCenter();
 if(grove){
  const origin={...grove,flip:facilityDraft.flip};
  const plan=p=>F.Shelter.plan(state,id,kind,p);
  try{plan(origin);Object.assign(facilityDraft,origin);}catch{
   Object.assign(facilityDraft,adjacentCopyPosition(origin,plan));
  }
 }else if(kind==='add'&&!stored&&state.shelters.unlocked){
  try{F.Shelter.plan(state,id,kind,facilityDraft);}catch{
   const base=F.Shelter.facility(state,'shelter-0');
   Object.assign(facilityDraft,adjacentCopyPosition(base,p=>F.Shelter.plan(state,id,kind,p)));
  }
 }
 if(!grove&&kind==='copy'&&subject)Object.assign(facilityDraft,adjacentCopyPosition(subject,p=>F.Shelter.plan(state,id,kind,p)));
 /* 1.2.0 (user: "손가락으로 드래그 앤 드롭으로도 추가"): while adding or moving, the shelter preview can be dragged; elsewhere the map still pans */
 if(placeFacility(kind)){
  setupPlacementDrag(facilityDraft,p=>{
   const t=F.Shelter.transform(scene.facilityPreview);
   return p.x*360>=t.x&&p.x*360<=t.x+220+t.extra&&p.y*576>=t.y+40&&p.y*576<=t.y+330*t.sy+30;
  });
 }else{scene.placementGrab=null;scene.placementDrag=null;}
 scene.editing=false;scene.inputLocked=true;editorMore=false;
 $('editor').hidden=false;$('targets').hidden=true;renderEditor();syncEditorViewport();
 if(placeFacility(kind))focusPlacement(facilityDraft);
}
function renderFacilityEditor(){
 const d=facilityDraft,old=F.Shelter.facility(state,d.id),subject=F.Shelter.storedFor(state,d.kind,d.id)||(d.kind==='add'?null:old);
 const {proposal,error:problem}=checkPlacement(['facility',d.id,d.kind,d.x,d.y,d.flip],()=>F.Shelter.plan(state,d.id,d.kind,d));
 const error=showPlacementError(problem);
 scene.facilityPreview=proposal||{...subject,id:d.kind==='copy'?'new-preview':subject?.id||'new-preview',
  level:d.kind==='copy'?1:subject?.level||1,x:d.x,y:d.y,flip:d.flip};
 const title=F.Shelter.name(scene.facilityPreview)+' '+({add:'추가',restore:'꺼내기',move:'옮기기',flip:'좌우 뒤집기',copy:'복사'})[d.kind];
 const flip='<button class="secondary" data-action="facility-mirror" aria-pressed="'+d.flip+'">좌우 뒤집기</button>';
 const inManagement=editorMode==='owned'&&d.kind==='move';
 const store=d.kind==='move'&&old&&!old.base?'<button class="secondary" data-action="facility-store-edit">보관하기</button>':'';
 const extra=d.kind==='move'&&old
  ?'<button class="secondary" data-action="facility-copy" '+(F.Shelter.canCopy(state,old)?'':'disabled')+'>복사 '+sunlightLabel(F.Sunlight.prices.shelter)+'</button>'
   +(inManagement?'':store):'';
 const more=editorMenu('<div class="ed-extra">'+(inManagement?'':flip)+extra+'</div>'+editorPad('facility-shift'));
 const cost=F.finishedPrice(d.recipe)??F.shelterCost(state,d.id,d.kind),shortage=placementWallet().status(state,cost);
 d.placementError=error;
 d.shelterBlocked=F.Shelter.editBlocked(state,d.id,d.kind);
 const impact=routeImpactNote()||!d.shelterBlocked&&layoutImpactNote({kind:'shelter',id:d.id,facility:{action:d.kind,draft:{x:d.x,y:d.y,flip:d.flip},proposal,preview:scene.facilityPreview,error}});
 $('editor').innerHTML=placementPanel(title,!error,error||shortage||(placeFacility(d.kind)?'놓을 자리를 누르거나 쉼터를 끌어 옮겨요.':'입구와 주변 공간을 살펴보세요.'),
  'facility-save',more,cost,(impact||'')+(inManagement?'<div class="ed-owned-tools">'+flip+store+'</div>':'')+(editorMode==='shop'?shopPlacementDetails('shelter',cost):''),!shortage);
}
function clearPlacement(){
 fieldUI.clear();
 if(scene.brookDraft)clearBrookEditor();
 placementChecking=false;
 impactDraft=placementCheck=null;scene.layoutImpact=scene.layoutGrowth=scene.creekPlacementConflict=scene.layoutBlockedRoute=null;
 scene.inputLocked=false;facilityDraft=null;shopDraft=null;scene.facilityPreview=null;scene.restorePreview=null;scene.shopPreview=null;
 pebbleBatch=scene.decorRestoreBatch=moduleBatch=scene.moduleBatch=null;scene.placementGrab=null;scene.placementDrag=null;scene.drag=null;editorMore=false;
}
function markDecorating(active){
 menuMotion?.move(active?'world':'decorate',active?'decorate':'world');
 for(const id of ['world','decorate']){
  const b=$('nav').querySelector('[data-tab="'+id+'"]'),selected=active?id==='decorate':id==='world';
  b.classList.toggle('active',selected);
  if(selected)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');
 }
}
const fieldUI=scene.fieldUI=ForestFieldUI.mount({
 F,scene,read:()=>state,commit,notice,escape,thumb:editThumb,icon,panel:$('editor'),
 focus:focusPlacement,layout:syncEditorViewport,
 guide:id=>guestTools.recommend(state,id,F),
 begin:()=>{
  if(inspector||storySession||adminOpen)return false;
  if(!editor)startEditor('owned');
  if(Object.keys(scene.preview).length){notice('편집 중인 배치를 먼저 확정해 주세요.');return false;}
  scene.editing=false;scene.inputLocked=true;return true;
 },
 guard:()=>!inspector&&!storySession&&!adminOpen&&!editor&&!carry.session&&!selected&&!patchSelected&&todayPanel.hidden&&tab==='world',
 browse:()=>{clearPlacement();scene.editing=editorMode==='owned';scene.inputLocked=!scene.editing;renderEditor();syncEditorViewport();},
 finish:endEditor,revealMeadow
});
// The compact editor is the regular entry point. The full catalog remains
// available for search, precise adjustments and specialized placement tools.
function touchThumb(p,plant){
 if(!plant||p.kind==='mosslet')return editThumb(p.kind==='mosslet'?'small-moss':p.kind,p.id);
 const base='assets/forest/',grove=base+'regions/bamboo-grove/sprites/';
 if(p.kind==='herb'||p.species==='clover'||p.species==='sedge'){
  const cell=p.species==='clover'?2:p.cell??1;
  return '<span class="ed-thumb" style="background-image:url('+grove+'north-bamboo-understory.webp);background-size:300% 200%;background-position:'+(cell%3*50)+'% '+(cell<3?0:100)+'%"></span>';
 }
 const src={wood:base+'ferns/fern-1.png',south:base+'ferns/fern-3.png',
  bamboo:grove+'bamboo-young.webp',shoot:grove+'Bamboo-Shoot-01.webp',
  flower:ForestCreekNeighbors.artPath('creek-touch-me-not'),waterleaf:ForestCreekNeighbors.artPath('creek-watermilfoil')}[p.kind];
 if(src)return editImageThumb(src);
 if(p.kind==='lily')return editImageThumb(base+'lake/lily-full.png');
 if(p.kind==='duck')return '<span class="ed-thumb" style="background-image:url(assets/forest/lake/duckweed.png);background-size:600% 100%"></span>';
 return editThumb(({tree:F.Trees.kind(p.id),decor:F.BambooDecor.typeOf(p.id),fern:'bamboo-fern',grass:'silvergrass'})[p.kind]||p.kind,p.id);
}
function plantStatus(p){
 const key=({lily:'lakeshore-lily',duck:'lakeshore-duckweed',bamboo:'lower-bamboo'})[p.kind]||
  (p.kind==='grass'&&p.wild?'wind-silvergrass':p.record||p.id);
 const info=p.kind==='herb'||p.wild&&['flower','waterleaf'].includes(p.kind)?null:ForestObjectCards.model(state,key);
 const actions=[{label:'닫기',fn:closeDialog}];
 if(info)actions.push({label:'상세 보기',fn:()=>{
  closeDialog();endEditor();scene.onSelect('patch',key);
 }});
 const text=[info?.status,...(info?.metrics??[]).map(m=>m.label+' '+m.value),
  p.reason||'포기를 나눌 수 있어요.',p.tip&&'심을 곳 · '+p.tip].filter(Boolean).join('\n');
 dialog(p.name,text,actions);
 $('dialog-root').querySelector('.dialog')?.classList.add('plant-status');
}
function plantActions(p){
 if(p.kind==='mosslet')return {store:s=>{F.FieldCraft.store(s,p.id);s.layoutRevision++;},detail:true};
 if(['flower','waterleaf'].includes(p.kind)&&!p.wild&&p.record){
  const C=ForestCreekNeighbors;
  return {
   flip:s=>F.moveCreekProp(s,{x:p.x,y:p.y,flip:!C.flipped(s,p.record)},p.record),
   store:s=>F.storeCreekProp(s,p.record)
  };
 }
 if(!['tree','moss','reed','fern','decor'].includes(p.kind))return {};
 const raw=scene.editorItems().find(item=>item.id===p.id);
 if(!raw)return {};
 return {
  flip:s=>F.layout(s,{[raw.id]:{x:raw.x,y:raw.y,flip:!mirrored(raw)}}),
  store:canStoreItem(raw)?s=>F.storeObject(s,raw.id):null,
  detail:true
 };
}
function touchMore(mode,p,region='all',action){
 touchTools.close();
 if(p?.kind==='mosslet'){editorMode='wild';fieldUI.handle('edit',p.id);return;}
 if(mode==='shop')shopScope=p?offerGroup(p):'materials';
 editorCategory='all';
 if(mode==='wild'&&p){mode='owned';editorCategory='plant';}
 editorRegion=region;editorMode=mode;scene.editing=mode==='owned';scene.inputLocked=!scene.editing;
 renderEditor();syncEditorViewport();
 if(!p)return;
 if(mode==='shop')return openShopPlacement(p.kind);
 if(!p.action){
  selectManagedObject(p.id);
  if(action==='link')startModuleBatch();
  if(action==='detail'&&F.BambooDecor.moduleTypes(p.id).length>1){changingShape=true;renderEditor();syncEditorViewport();}
  return;
 }
 const target=[...$('editor').querySelectorAll('[data-action][data-id]')].find(b=>b.dataset.id===p.id&&b.dataset.action===p.action);
 if(target)target.click();
}
const touchTools=globalThis.ForestDecorTools.mount({
 F,scene,panel:$('editor'),read:()=>state,commit,notice,escape,focus:focusWorld,
 layout:syncEditorViewport,finish:endEditor,regions:editRegionLabel,regionFor:layoutRegion,
 cards:stored=>editorCards(stored?[]:scene.editorItems()).filter(p=>!!p.kept===stored&&(stored||!plantItem(p.kind))),
 products:(area,scope)=>shopRows(shopProducts().filter(p=>offerGroup(p)===scope&&(area==='all'||specialtyRegions(p.type).includes(area))))
  .map(({p,parts,name,reason,low,high})=>({...p,kind:p.type,name:name||p.name,price:parts&&low!==high?low+'–'+high:shopPrice(p),reason})),
 plantStatus,plantActions,plantPatch:id=>plantItem(editKind(id)),group:catalogGroup,thumb:touchThumb,more:touchMore,canStore:canStoreItem,
 modeChanged:m=>{editorMode=m;},
 recipes:()=>journal.catalog(true),browse:browseShop,
 regionPicker:(region,select)=>dialog('숲 이동','작업할 지역을 골라 주세요.',EDIT_REGIONS.filter(([k])=>regionReady(k)).map(([k,label])=>({
  label:label+(region===k?' · 선택됨':''),fn:()=>{
   closeDialog();
   const point=({forest:{x:.5,y:.55},south:{x:1.34,y:1.6},meadow:{x:1.65,y:3.86},lower:{x:1.31,y:-1.4},
    lakeshore:{x:1.95,y:.62},creek:{x:1.3,y:2.44}})[k];
   if(point)focusWorld(point,1.42);
   select(k);
  }
 })).concat({label:'닫기',fn:closeDialog}))
});
function startEditor(mode='owned',selection=null,firstKit=false,compact=false,scope='materials'){
 shopScope=scope;
 closeWorldTools();
 guestKit=firstKit;
 scene.firstMorning=null;
 if(tab==='visit'&&state.recruitment.visitor?.open&&!commit(s=>F.Recruitment.close(s)))return;
 adminOpen=false;
 switchTab('world');$('world').classList.add('editing-layout');
 editor=true;editorMode=mode;ownedDetail=mode==='owned'&&!!selection;scene.editing=mode==='owned';scene.inputLocked=mode!=='owned';scene.preview={};scene.selectedPatch=selection;
 shopShowAll=false;
 editorCategory=selection&&mode==='owned'&&plantItem(editKind(selection))?'plant':'all';shopCategory='all';shopScroll=storageScroll=ownedScroll=0;editorQuery='';editorFiltersOpen=false;
 if(!regionReady(editorRegion))editorRegion='all';
 $('editor').classList.remove('folded');$('editor').hidden=false;$('targets').hidden=true;
 if(compact)touchTools.open(mode);else renderEditor();
 markDecorating(true);syncEditorViewport();
}
function resumeEditor({list=false}={}){
 const r=editorReturn;editorReturn=null;clearPlacement();editor=true;
 editorMode=r?.mode??'owned';scene.editing=editorMode==='owned';scene.inputLocked=!scene.editing;
 scene.preview=r?.preview||{};scene.selectedPatch=list?null:r?.sel??null;ownedDetail=scene.editing&&!list&&!!r?.ownedDetail;
 $('editor').classList.toggle('folded',!!r?.folded);$('world').classList.add('editing-layout');
 $('editor').hidden=false;$('targets').hidden=true;renderEditor();
 syncEditorViewport();
}
function endEditor(){
 touchTools.close();
 closeWild();
 guestKit=false;
 editorReturn=null;clearPlacement();$('world').classList.remove('editing-layout');
 editor=false;scene.editing=false;scene.preview={};$('editor').hidden=true;$('targets').hidden=false;
 $('sunlight-balance').setAttribute('aria-expanded','false');markDecorating(false);syncEditorViewport();
}
function dialog(title,text,buttons,input){if(scene.forestView)setForestView(false);carry.cancel();audio.cancelShots();scene.objectExpansionPreview=null;const root=$('dialog-root');root.innerHTML='<div class="dialog-backdrop"><section class="dialog" role="dialog" aria-modal="true" aria-labelledby="dialog-title"><h2 id="dialog-title">'+escape(title)+'</h2><p>'+escape(text)+'</p>'+(input?'<input id="dialog-input" maxlength="20" aria-label="친구 별명" value="'+escape(input)+'">':'')+'<div class="button-pair">'+buttons.map((b,i)=>'<button class="'+(i===buttons.length-1?'primary':'secondary')+'" data-dialog="'+i+'">'+escape(b.label)+'</button>').join('')+'</div></section></div>';buttons.forEach((b,i)=>root.querySelector('[data-dialog="'+i+'"]').onclick=()=>b.fn());root.querySelector('input,button').focus();root.onkeydown=e=>{if(e.key==='Escape')closeDialog();if(e.key==='Tab'){const nodes=[...root.querySelectorAll('input,button,summary')];const first=nodes[0],last=nodes[nodes.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}};}
function closeDialog(){
 menuMotion?.closeDetail();
 scene.objectExpansionPreview=null;
 const clockOpen=$('forest-clock-detail'),photoButton=observationPhotoReturn;
 observationPhotoReturn=null;
 $('dialog-root').replaceChildren();pendingImport=null;
 if(clockOpen)$('forest-clock').focus();
 else if(photoButton?.isConnected&&!todayPanel.hidden)photoButton.focus({preventScroll:true});
}

// 1.2.6 (user: "관리자모드에서 검수실 기능 삭제"): the 검수실 (fixture scenes and a motion player) is gone from the app; a friend's skill is now shown
// from the admin 친구 tab with '스킬 보기' on the real garden.
viewButtons();worldToolIcon('photo','camera');
$('overview').onclick=()=>{closeWorldTools();carry.cancel();scene.onManualCamera();if(scene.camera.overview){scene.camera.setOverview(false);scene.camera.reset();}else scene.camera.setOverview(true);viewButtons();scene.cameraChanged();scene.saveCamera();};
/* 0.8.2 사진 (user: "카메라 버튼 … 줌 하거나 줌 아웃 하면 지금 월드 화면 딱 그 구도가 스샷 … 버튼들은 안 찍히는 구조"): only the world
   canvas is saved (buttons, hints and cards are page elements, not part of it); the selection ring is left out of the photo */
function saveForestPhoto(url,caption,download=false,tag){
 if(!url.startsWith('data:image/png;base64,')){notice('사진을 찍지 못했어요.');return;}
 $('world').classList.remove('flash');void $('world').offsetWidth;$('world').classList.add('flash');
 const d=new Date(),p2=n=>String(n).padStart(2,'0'),name='여백의숲-'+d.getFullYear()+p2(d.getMonth()+1)+p2(d.getDate())+'-'+p2(d.getHours())+p2(d.getMinutes())+p2(d.getSeconds())+'-'+String(d.getMilliseconds()).padStart(3,'0')+'.png';
 const saved=tag?'':'사진을 찍었어요. 오늘의 숲에서 앨범을 열 수 있어요.';
 const failure='사진을 저장하지 못했어요.';
 if(native?.savePhoto){
  try{
   const result=tag?native.saveSeasonPhoto(url,name,caption,tag.season,tag.group):native.savePhoto(url,name,caption);
   if(result===2){notice('사진은 저장했지만 사계절 칸에 담지 못했어요.');return false;}
   if(!result||saved)notice(result?saved:failure);
   return !!result;
  }catch{notice(failure);return false;}
 }
 if(download){
  const link=document.createElement('a');link.href=url;link.download=name;document.body.appendChild(link);link.click();link.remove();
 }
 return ForestPhotoAlbum.save(url,caption,+d,tag).then(
  ()=>{if(saved)notice(saved);return true;},
  ()=>{notice(download?'사진을 내려받았어요. 앨범에는 담지 못했어요.':failure);return false;});
}
function captureForestPhoto(){
 carry.cancel();const sel=scene.selected;
 try{scene.selected=null;scene.resizeBacking();scene.draw();return $('garden').toDataURL('image/png');}
 catch{return '';}
 finally{scene.selected=sel;try{scene.draw();}catch{}}
}
function takePhoto(){
 if(!scene.ready||inspector||storySession||seasonShot||wallFrame)return;
 const cam=scene.camera,url=captureForestPhoto();
 saveForestPhoto(url,ForestPhotoAlbum.caption(state,cam.world(cam.vw/2,cam.vh/2),cam.overview),true);
}
async function takeMomentPhoto(){
 const play=inspector;
 if(!play?.clip||momentPhotoFor===play||!scene.hasMomentImage(play))return;
 play.pause();momentPhotoFor=play;updateMomentControls();
 try{
  const cam=scene.camera,point=cam.world(cam.vw/2,cam.visibleHeight/2);
  const caption=ForestMoments.title(play.clip)+' · '+ForestPhotoAlbum.caption(play.state,point,false);
  await saveForestPhoto(scene.canvas.toDataURL('image/png'),caption);
 }catch{notice('사진을 찍지 못했어요.');}
 finally{
  if(momentPhotoFor===play)momentPhotoFor=null;
  if(inspector===play)updateMomentControls();
 }
}
$('photo').onclick=takePhoto;

let album,seasonShot,wallFrame=null;
async function openAlbum(fromCapture=false){
 if(storySession||!fromCapture&&todayPanel.hidden)return;
 $('toast').classList.remove('show');
 const view={photos:null,seasonPhotos:[],frame:ForestPhotoAlbum.readFrame(localStorage),preview:null,scroll:0,urls:[]};
 album=view;
 switchTab('album');
 $('album-back').focus();
 try{
  const rows=native?.listPhotos?JSON.parse(native.listPhotos()):await ForestPhotoAlbum.recent();
  if(album!==view)return;
  if(!Array.isArray(rows))throw Error('Album unavailable');
  const photos=rows.slice(0,ForestPhotoAlbum.LIMIT+4).filter(row=>/^\d{1,19}$/.test(row?.id)).map(row=>{
   const id=String(row.id);
   if(row.photo){
    const url=URL.createObjectURL(row.photo);
    view.urls.push(url);
    return {...row,id,thumb:url,src:url};
   }
   return {...row,id,thumb:'/forest-album/thumb/'+id,src:'/forest-album/photo/'+id};
  });
  view.photos=photos.filter(row=>row.recent!==false).slice(0,ForestPhotoAlbum.LIMIT);
  if(view.frame)view.seasonPhotos=photos.filter(row=>row.group===view.frame.group);
 }catch{
  if(album!==view)return;
  view.failed=true;
 }
 renderPage();
 $('album-back').focus({preventScroll:true});
}
function releaseAlbum(){
 for(const url of album?.urls||[])URL.revokeObjectURL(url);
 album=null;
}
function renderAlbum(page){
 const photo=album.preview,date=value=>value>0?new Date(value).toLocaleDateString('ko-KR'):'';
 const back=photo?'앨범으로':'오늘의 숲으로';
 page.innerHTML='<button id="album-back" class="text-button" data-action="album-back">‹ '+back+'</button>';
 if(photo){
  page.insertAdjacentHTML('beforeend',
   '<figure class="album-view"><img src="'+escape(photo.src)+'" alt=""><p class="sub" hidden>사진을 열 수 없어요.</p><figcaption>'
   +escape(photo.caption||'숲의 사진')+(date(photo.created)?'<small>'+escape(date(photo.created))+'</small>':'')+'</figcaption></figure>');
  const img=page.querySelector('img');
  img.addEventListener('error',()=>{img.hidden=true;img.nextElementSibling.hidden=false;},{once:true});
  return;
 }
 page.insertAdjacentHTML('beforeend','<h2>숲의 앨범</h2>'+seasonAlbumMarkup());
 if(!album.photos?.length){
  const message=album.failed?'앨범을 불러오지 못했어요.':album.photos?'아직 사진이 없어요. 월드에서 카메라를 눌러 찍어보세요.':'사진을 불러오고 있어요.';
  page.insertAdjacentHTML('beforeend','<p class="sub" role="status">'+message+'</p>');
  return;
 }
 page.insertAdjacentHTML('beforeend','<div class="album-grid">'+album.photos.map(row=>
  '<button class="album-tile'+(row.caption?.endsWith('청설모가 심은 나무의 성장 기록')?' album-tree-growth':'')+'" data-action="album-photo" data-id="'+row.id+'"><img src="'+escape(row.thumb)+'" alt="" loading="lazy"><span>'
  +escape(row.caption||date(row.created)||'숲의 사진')+'</span></button>').join('')+'</div>');
}
function seasonAlbumMarkup(){
 const slots=F.Environment.SEASONS.map(season=>{
  const name=F.Environment.SEASON_NAMES[season],photo=album.seasonPhotos.find(row=>row.season===season);
  return photo?'<button class="season-tile" data-action="album-photo" data-id="'+photo.id+'" data-season-slot="'+season+'" aria-label="'+name+' 사진"><img src="'+escape(photo.thumb)+'" alt="" loading="lazy"><span>'+name+'</span></button>':
   '<div class="season-tile empty" data-season-slot="'+season+'"><span>'+name+'</span><small>'+ (album.photos?'사진 없음':'—')+'</small></div>';
 }).join('');
 return '<section class="season-album" aria-labelledby="season-album-title"><h3 id="season-album-title">같은 자리, 사계절</h3><div class="season-grid">'+slots+'</div>'
  +'<div class="season-actions"><button class="secondary" data-action="season-visit">'+(album.frame?'저장한 구도로 가기':'구도 정하기')+'</button>'
  +(album.frame?'<button class="text-button" data-action="season-reframe">구도 바꾸기</button>':'')+'</div></section>';
}
function openAlbumPhoto(id,season){
 const photo=(season?album.seasonPhotos:album.photos)?.find(row=>row.id===id);
 if(!photo)return;
 album.scroll=$('page').scrollTop;
 album.focusSlot=season;
 album.preview=photo;
 renderPage();
 $('page').scrollTop=0;
 $('album-back').focus({preventScroll:true});
}
function backFromAlbum(){
 const photo=album.preview;
 if(photo){
  album.preview=null;
  renderPage();
  $('page').scrollTop=album.scroll;
  const selector=album.focusSlot?'[data-season-slot="'+album.focusSlot+'"]':'[data-action="album-photo"][data-id="'+photo.id+'"]:not([data-season-slot])';
  $('page').querySelector(selector)?.focus({preventScroll:true});
 }else{
  switchTab('world');
  toggleToday();
  todayPanel.querySelector('[data-action="album-open"]').focus({preventScroll:true});
 }
}
function closeSeasonShot(){
 if(!seasonShot)return;
 seasonShot=null;
 scene.inputLocked=false;
 $('season-shot').hidden=true;
 $('world').classList.remove('season-framing','season-framing-fixed');
}
/* 1.3.177 바탕화면 구도 (user: "바탕화면으로 설정할 위치를 맵에서 고를 수 있게 … 줌 정도로도 … 선택"): 앱에서 화면을 옮기고
   벌려 정한다. 구도는 기기 설정이라 저장 파일에 넣지 않는다(셸의 작은 설정, 브라우저에서는 localStorage). 화면 모양이
   앱과 바탕화면이 달라서 배율이 아니라 가운데와 가로 폭으로 적는다. 고르는 동안은 머리글과 아래 메뉴를 걷어 화면 전체를
   쓰므로, 보이는 그대로 바탕화면이 된다(위아래로 조금 더 보인다).
   mode: auto 친구들이 모인 곳을 따라감 · spot 고른 자리 · friend 한 친구를 따라감. */
const WALL_KEY='forest-wallpaper-view';
const groveInOrder=offer=>offer?.id==='lower'&&offer.available&&!F.World.areaOpen(F.World.withOwnedAreas(state),'meadow')?{...offer,available:false,ready:false,waiting:'바람들판 너머에서 대숲으로 이어지는 길이 드러나요.'}:offer;
function wallRead(){
 let raw='';
 try{raw=native?.wallpaperView?String(native.wallpaperView()||''):(localStorage.getItem(WALL_KEY)||'');}catch{}
 let v=null;try{v=raw?JSON.parse(raw):null;}catch{}
 const out={mode:'auto'};
 if(v&&typeof v==='object'){
  if(Number.isFinite(v.span)&&v.span>.05&&v.span<20)out.span=v.span;
  if(Number.isFinite(v.cx)&&Number.isFinite(v.cy)){out.cx=v.cx;out.cy=v.cy;}
  if(typeof v.friend==='string'&&v.friend&&v.friend.length<80)out.friend=v.friend;
  if(v.mode==='spot'&&out.cx!=null||v.mode==='friend'&&out.friend)out.mode=v.mode;
  if(v.sharp===true)out.sharp=true;      // 1.3.179: 선명하게(기본은 가볍게 그린다)
 }
 return out;
}
function wallWrite(cfg){
 const raw=JSON.stringify(cfg);
 try{
  if(native?.setWallpaperView){if(!native.setWallpaperView(raw))throw Error('refused');}
  else localStorage.setItem(WALL_KEY,raw);
  return true;
 }catch{notice('바탕화면 구도를 저장하지 못했어요.');return false;}
}
const wallFriends=()=>state.individuals.filter(p=>p.active&&!p.mounted);
function wallCard(link,ic,group){
 if(!native?.wallpaper)return '';
 const cfg=wallRead(),friends=wallFriends(),who=friends.find(p=>p.id===cfg.friend);
 const mode=cfg.mode==='friend'&&!who?'auto':cfg.mode;
 const place=cfg.cx!=null?F.World.REGION_NAMES[F.World.regionAt(state,{x:cfg.cx,y:cfg.cy})]||'숲':'';
 const now=mode==='spot'?escape(place)+'에 고정해요.':mode==='friend'?'따라갈 친구를 골라 주세요.':'친구들이 모인 곳을 따라가요.';
 const choices=[['auto','자동'],['friend','한 친구'],['spot','위치 고정']];
 const modes='<div class="st-seg" role="radiogroup" aria-label="바탕화면 구도">'
  +choices.map(([v,n])=>'<button role="radio" aria-checked="'+(mode===v)+'" data-action="wall-mode" data-v="'+v+'">'+n+'</button>').join('')+'</div>';
 const chips=mode==='friend'?'<div class="chips st-chips" role="radiogroup" aria-label="따라갈 친구">'
  +friends.map(p=>'<button class="chip'+(p.id===cfg.friend?' active':'')+'" role="radio" aria-checked="'+(p.id===cfg.friend)+'" data-action="wall-friend" data-id="'+escape(p.id)+'">'+escape(p.name)+'</button>').join('')+'</div>':'';
 const sharp='<button class="st-it st-option" role="switch" aria-label="바탕화면 선명하게 그리기" aria-checked="'+!!cfg.sharp+'" data-action="wall-sharp">'
  +'<span class="st-ico">'+ic('spark')+'</span><span class="st-tx">선명하게 보기</span><span class="st-knob" aria-hidden="true"></span></button>';
 return group('화면 구도',modes+'<p class="st-now">'+now+'</p>'+chips
  +link('fern',mode==='spot'?'위치와 크기 조절':'화면 크기 조절','','wall-frame')+sharp)
  +'<div class="st-wall-actions"><button class="primary" data-action="wallpaper">바탕화면으로 설정</button>'
  +(native.wallpaperPicker?'<button class="text-button" data-action="wall-off">다른 배경화면 선택</button>':'')+'</div>';
}
function wallMode(mode){
 const cfg=wallRead();
 if(mode==='spot'&&cfg.cx==null){beginWallFrame(true);return;}     // 아직 고른 자리가 없으면 바로 고르러 간다
 if(mode==='friend'&&!wallFriends().some(p=>p.id===cfg.friend)){const first=wallFriends()[0];if(!first){notice('아직 숲에 사는 친구가 없어요.');return;}cfg.friend=first.id;}
 cfg.mode=mode;
 if(wallWrite(cfg))renderPage();
}
function wallSharp(){
 const cfg=wallRead();
 if(cfg.sharp)delete cfg.sharp;else cfg.sharp=true;
 if(wallWrite(cfg))renderPage();
}
function wallFriend(id){
 if(!wallFriends().some(p=>p.id===id))return;
 const cfg=wallRead();cfg.friend=id;cfg.mode='friend';
 if(wallWrite(cfg))renderPage();
}
function beginWallFrame(pickSpot=false){
 if(!scene.ready){notice('숲을 불러오고 있어요. 잠시 후 다시 눌러 주세요.');return;}
 if(storySession||inspector||rec||!state.started)return;
 switchTab('world');closeCard();
 const cam=scene.camera,cfg=wallRead();
 wallFrame={camera:{overview:!!cam.overview,...cam.snapshot()},temporary:!!scene.temporaryCamera,spot:pickSpot||cfg.mode==='spot'};
 scene.inputLocked=true;scene.temporaryCamera=true;          // 고르느라 움직인 화면은 평소 보던 구도로 남기지 않는다
 $('shell').classList.add('wall-framing');$('world').classList.add('wall-framing');
 $('wall-frame-size').hidden=wallFrame.spot;
 $('wall-frame').querySelector('[data-action=wall-frame-save]').hidden=!wallFrame.spot;
 $('wall-frame').querySelector('span').textContent=wallFrame.spot?'화면을 옮겨 위치를 잡고 두 손가락으로 크기를 맞춰요.':'두 손가락으로 크기를 맞춰요. 따라가기는 유지돼요.';
 $('wall-frame').hidden=false;
 scene.measure();scene.syncWorld();cam.setOverview(false);
 if(wallFrame.spot&&cfg.cx!=null){cam.cx=cfg.cx;cam.cy=cfg.cy;}
 if(cfg.span)cam.setSpan(cfg.span);
 if(wallFrame.spot&&cfg.cx!=null){cam.cx=cfg.cx;cam.cy=cfg.cy;}
 cam.clamp();scene.cameraChanged();
 $('wall-frame').querySelector('[data-action="wall-frame-cancel"]').focus({preventScroll:true});
}
function closeWallFrame(){
 if(!wallFrame)return;
 const f=wallFrame,cam=scene.camera;wallFrame=null;
 scene.inputLocked=false;
 $('shell').classList.remove('wall-framing');$('world').classList.remove('wall-framing');
 $('wall-frame').hidden=true;
 scene.measure();cam.setOverview(false);
 Object.assign(cam,{z:f.camera.z,cx:f.camera.cx,cy:f.camera.cy});cam.clamp();
 if(f.camera.overview)cam.setOverview(true);
 scene.temporaryCamera=f.temporary;scene.cameraChanged();
}
function saveWallFrame(sizeOnly){
 if(!wallFrame)return;
 const cam=scene.camera,cfg=wallRead();
 cfg.span=+cam.span.toFixed(4);
 if(!sizeOnly){cfg.cx=+cam.cx.toFixed(4);cfg.cy=+cam.cy.toFixed(4);cfg.mode='spot';}
 if(!wallWrite(cfg))return;
 closeWallFrame();openSettings('wall');
 notice(sizeOnly?'바탕화면에 담을 크기를 정했어요.':'이 자리를 바탕화면에 담았어요.');
}
/* 1.3.177 (user: "바탕화면에서 줌 인 모션으로 게임으로 들어갈 때 해당 배경위치로 들어가는 것"): 바탕화면에서 두 손가락을 벌려
   앱이 열리면, 바탕화면이 비추던 자리에서 열린다. 첫 화면은 건너뛴다(벌리는 손짓이 곧 들어가기다). 무언가를 하던
   중이면(꾸미기·검수·녹화 등) 그 화면을 그대로 둔다.
   1.3.182 (user: "줌인 모션하면 어떠한 중간 이미지 같은 거 없어, 끊김 없이 게임내 딱 그 화면으로 들어가야함. 줌인 모션으로
   들어가니 좀 더 확대된 게임화면으로 들어감이 인지적으로 더 자연스러울 것 같음"):
   - 앱이 준비되는 동안 창은 비쳐 보이고, 그 뒤에는 바탕화면이 다가간 채 멈춰 서 있다. 여기서는 그 화면과 같은 숲이 같은 자리에
     겹치도록 구도를 맞춘다. 바탕화면은 화면 전체를 쓰고 월드는 머리글 아래에서 시작하므로, 폭만이 아니라 화면에서의 위치까지
     맞춘다(top·left는 이 화면이 놓인 자리, w·h는 바탕화면의 크기).
   - 구도가 놓이면 셸에 알리고(entryShown), 셸이 앱을 드러내며 되알려 주면(entryRevealed) 거기서 더 다가간다. 바탕화면이
     쉬고 있던 폭의 WALL_FINAL분의 일까지다. 벌리기 → 바탕화면이 다가감 → 앱이 이어서 다가감이 한 걸음으로 읽히게 한다. */
const WALL_FINAL=1.9,WALL_LEAN_MS=800;
let entryRun=0,entryStart=null,entryBusy=false;
function takeEntryView(){
 let raw='';
 try{raw=native?.entryView?String(native.entryView()||''):'';}catch{}
 if(!raw)return null;
 try{const v=JSON.parse(raw);return v&&[v.cx,v.cy,v.span].every(Number.isFinite)&&v.span>.05&&v.span<20?v:null;}catch{return null;}
}
// 셸에 "이제 드러내도 된다"고 알린다. 셸이 드러내며 entryRevealed를 부르면 start가 돈다. 셸이 기다리고 있지 않으면 바로 돈다.
function entryReady(start){
 if(start)entryStart=start;
 let asked=false;
 try{if(native?.entryShown){native.entryShown();asked=true;}}catch{}
 if(!asked)entryRevealed();else if(start)setTimeout(()=>{if(entryStart===start)entryRevealed();},1700);
}
function entryRevealed(){const start=entryStart;entryStart=null;start?.();}
function enterFromWallpaper(){
 const v=takeEntryView();
 if(!v||!ready||!state?.started||storageFailed||storySession||inspector||editor||seasonShot||wallFrame||rec||carry.session||
  adminOpen||$('dialog-root').children.length||scene.streamPreview?.active){if(!entryBusy)entryReady();return false;}
 if(!$('welcome').hidden&&!enterForest()){if(!entryBusy)entryReady();return false;}
 if(tab!=='world')switchTab('world');
 closeCard();
 const cam=scene.camera;
 scene.syncWorld();scene.measure();cam.setOverview(false);
 // 바탕화면이 멈춰 선 구도: 벌리기 전 폭 v.span을 v.k분의 일로 다가간 화면. 그 화면의 한가운데(숲의 v.cx, v.cy)가 이 캔버스에서
 // 놓일 자리까지 맞춘다(camera.overlay). 더 다가가는 동안에도 그 점은 제자리에 있다.
 const box=$('garden').getBoundingClientRect(),k=Math.max(1,Math.min(4,Number(v.k)||1));
 const behind={cx:v.cx,cy:v.cy,w:v.w,h:v.h,left:(Number(v.left)||0)+box.left,top:(Number(v.top)||0)+box.top};
 const match=v.span/k,to=state.settings.reducedMotion?match:Math.min(match,v.span/WALL_FINAL);
 const put=span=>{cam.overlay(behind,span);scene.cameraChanged();return [cam.cx,cam.cy,cam.z];};
 const run=++entryRun;
 let kept=put(match),at=0,told=false;
 const lean=t=>{
  if(run!==entryRun||tab!=='world')return;
  if([cam.cx,cam.cy,cam.z].some((n,i)=>Math.abs(n-kept[i])>1e-6))return;      // 손으로 화면을 옮기면 그만둔다
  at||=t;
  const u=Math.min(1,(t-at)/WALL_LEAN_MS),e=u<.5?4*u*u*u:1-Math.pow(-2*u+2,3)/2;
  kept=put(match+(to-match)*e);
  if(u<1)requestAnimationFrame(lean);else scene.saveCamera();
 };
 // 맞춘 구도로 한 장을 그린 뒤에 알린다. 가려진 동안 그리기 박자가 멎어 있어도 조금 뒤에는 알린다.
 const tell=()=>{
  if(told)return;told=true;entryBusy=false;
  entryReady(()=>{if(run!==entryRun)return;if(to<match-1e-6)requestAnimationFrame(lean);else scene.saveCamera();});
 };
 entryBusy=true;
 requestAnimationFrame(()=>requestAnimationFrame(tell));setTimeout(tell,350);
 return true;
}
function restoreSeasonFrame(frame){
 releaseFriendFocus();
 const camera=scene.camera;
 scene.syncWorld();
 camera.setOverview(!!frame.overview);
 Object.assign(camera,{cx:frame.cx,cy:frame.cy,z:frame.z});
 camera.clamp();
 scene.cameraChanged();
 return ['cx','cy','z'].every(key=>Math.abs(camera[key]-frame[key])<.00001);
}
function beginSeasonShot(reframe=false){
 if(!scene.ready||storySession||inspector)return;
 const frame=reframe?null:album.frame;
 switchTab('world');
 seasonShot={frame,busy:false,reachable:!frame||restoreSeasonFrame(frame)};
 scene.inputLocked=true;
 $('world').classList.add('season-framing');
 $('season-shot').hidden=false;
 updateSeasonShot();
 $('season-shot').querySelector('[data-action="season-cancel"]').focus({preventScroll:true});
}
function updateSeasonShot(){
 if(!seasonShot)return;
 const shot=seasonShot,{name}=F.Environment.calendar(state);
 $('world').classList.toggle('season-framing-fixed',!!shot.frame);
 const text=shot.frame?(shot.reachable?'같은 자리, 사계절':'이 구도로 돌아갈 수 없어요.'):'사진에 담을 위치와 배율을 정해 주세요.';
 updateText($('season-shot-note'),text);
 updateText($('season-shot-save'),shot.frame?name+' 사진 찍기':'구도 저장');
 $('season-shot-save').disabled=shot.busy||!shot.reachable;
}
async function captureSeason(){
 const shot=seasonShot;
 if(!shot||shot.busy||!shot.reachable||!scene.ready||inspector||storySession)return;
 if(!shot.frame){
  try{shot.frame=ForestPhotoAlbum.writeFrame(localStorage,scene.camera);}
  catch{notice('구도를 저장하지 못했어요.');return;}
  scene.inputLocked=true;
  updateSeasonShot();
  return;
 }
 shot.reachable=restoreSeasonFrame(shot.frame);
 if(!shot.reachable){updateSeasonShot();return;}
 const {id:season,name}=F.Environment.calendar(state),point={x:shot.frame.cx,y:shot.frame.cy};
 const caption=ForestPhotoAlbum.caption(state,point,shot.frame.overview);
 shot.busy=true;
 updateSeasonShot();
 try{
  const ok=await saveForestPhoto(captureForestPhoto(),caption,false,{season,group:shot.frame.group});
  if(ok&&seasonShot===shot){
   await openAlbum(true);
   if(tab==='album')notice(name+' 사진을 앨범에 담았어요.');
  }
 }finally{if(seasonShot===shot){shot.busy=false;updateSeasonShot();}}
}
/* 1.1.7 영상 (user: "일정시간 월드를 비디오 녹화" → "최대 시간은 1분 … 그 안에서 찍다가 정지"): records the world canvas only, like the photo
   (no buttons, cards or selection ring), with the game's sound when it is on; tap again to stop, it stops by itself at one minute.
   On Android the pieces go straight into the gallery (동영상/여백의 숲) every second, so a minute of video is never held as one string. */
const REC_MAX=60;let rec=null;
function recFormat(){const M=window.MediaRecorder;if(!M||!M.isTypeSupported)return null;for(const t of ['video/mp4;codecs=avc1,mp4a.40.2','video/mp4;codecs=avc1','video/mp4','video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm'])if(M.isTypeSupported(t)){const mime=t.split(';')[0];return {type:t,mime,ext:mime==='video/mp4'?'mp4':'webm'};}return null;}
function recButton(){
 const b=$('record');
 b.hidden=!rec;$('world-tools-record').hidden=!!rec;$('forest-view').hidden=!!rec;b.classList.toggle('recording',!!rec);
 if(!rec)return;
 const left=Math.max(0,REC_MAX-Math.floor((performance.now()-rec.start)/1000));
 b.innerHTML='<span class="rec-stop"></span><span class="rec-time">'+Math.floor(left/60)+':'+String(left%60).padStart(2,'0')+'</span>';
}
/* 1.1.7.1: the data URL's type can itself hold a comma ("video/mp4;codecs=avc1,mp4a.40.2"), so the data is what follows ";base64," */
function toBase64(blob){return new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>{const t=String(r.result),i=t.indexOf(';base64,');i<0?no(Error('no data')):ok(t.slice(i+8));};r.onerror=no;r.readAsDataURL(blob);});}
function startRecording(){if(rec||!scene.ready||inspector||storySession)return;const f=recFormat(),canvas=$('garden');if(!f||!canvas.captureStream){notice('이 기기에서는 영상을 찍을 수 없어요.');return;}
 carry.cancel();let stream;try{
  if(scene.groveTiming?.cap<2){
   scene.groveTiming=null;scene.resizeBacking();scene.draw();
  }
  stream=canvas.captureStream(30);const sound=audio.stream?.();if(sound)for(const t of sound.getAudioTracks())stream.addTrack(t);}catch{notice('영상을 찍지 못했어요.');return;}
 const d=new Date(),p2=n=>String(n).padStart(2,'0'),name='여백의숲-'+d.getFullYear()+p2(d.getMonth()+1)+p2(d.getDate())+'-'+p2(d.getHours())+p2(d.getMinutes())+p2(d.getSeconds())+'.'+f.ext;
 const toGallery=!!(native&&native.videoBegin);if(toGallery&&!native.videoBegin(name,f.mime)){notice('영상을 저장할 수 없어요.');return;}
 let mr;try{mr=new MediaRecorder(stream,{mimeType:f.type,videoBitsPerSecond:2500000});}catch{if(toGallery)native.videoEnd(false);notice('영상을 찍지 못했어요.');return;}
 const r={mr,f,name,toGallery,parts:[],chain:Promise.resolve(true),start:performance.now(),timer:0,stream};rec=r;scene.recording=true;
 mr.ondataavailable=e=>{if(!e.data||!e.data.size)return;if(!r.toGallery){r.parts.push(e.data);return;}r.chain=r.chain.then(ok=>ok&&toBase64(e.data).then(b=>native.videoChunk(b))).catch(()=>false);};
 mr.onstop=()=>{for(const t of r.stream.getVideoTracks())t.stop();if(r.toGallery)notice('영상을 저장하고 있어요…');r.chain.then(ok=>new Promise(res=>setTimeout(()=>res(ok),60))).then(ok=>{if(r.toGallery){const saved=native.videoEnd(!!ok);notice(saved?'영상을 갤러리(동영상/여백의 숲)에 저장했어요.':'영상을 저장하지 못했어요.');return;}
  if(!r.parts.length){notice('영상을 저장하지 못했어요.');return;}const url=URL.createObjectURL(new Blob(r.parts,{type:r.f.mime})),a=document.createElement('a');a.href=url;a.download=r.name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),10000);notice('영상을 저장했어요.');});};
 try{mr.start(1000);}catch{rec=null;scene.recording=false;if(toGallery)native.videoEnd(false);notice('영상을 찍지 못했어요.');return;}
 r.timer=setInterval(()=>{recButton();if(performance.now()-r.start>=REC_MAX*1000)stopRecording();},250);recButton();notice('녹화 중 · 다시 누르면 멈춰요 (최대 1분)');}
function stopRecording(){const r=rec;if(!r)return;rec=null;clearInterval(r.timer);scene.recording=false;recButton();try{if(r.mr.state!=='inactive')r.mr.stop();}catch{if(r.toGallery)native.videoEnd(false);}}
worldToolIcon('admin-tool','tool');worldToolIcon('world-tools-record','movie');adminButton();recButton();
$('world-tools-record').onclick=startRecording;
$('record').onclick=()=>{stopRecording();worldToolsToggle.focus({preventScroll:true});};
function exportData(data){if(storySession)return;if(!write(state)){notice('저장 실패로 내보내기를 멈췄어요. 다시 시도해 주세요.');return;}const text=JSON.stringify(data,null,2);if(native)native.exportBackup(text);else{const url=URL.createObjectURL(new Blob([text],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='Forest-of-Space-'+new Date().toISOString().slice(0,10)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),5000);}}
function archiveBeforeRestart(s,slot){
 slot+=2*ForestLife.index(s);
 try{
  const text=JSON.stringify(s);
  if(native)return native.archiveBeforeRestart(slot,text);
  localStorage.setItem(KEY+'-before-restart-'+slot,text);
  return true;
 }catch{return false;}
}
function confirmNewForest(){
 dialog('처음부터 다시 시작할까요?','지금 숲을 따로 보관하고, 새 숲을 시작해요. 설정의 ‘백업과 복원’에서 마지막으로 보관한 숲을 되돌릴 수 있어요.',[
  {label:'취소',fn:closeDialog},
  {label:'새 숲 시작',fn:()=>{
   const next=F.firstGarden(Date.now(),{discovery:true});
   next.settings=F.clone(state.settings);
   ForestLife.preserveBook(state,next);
   // Alternate slots so failed writes cannot replace the backup referenced by the current save.
   next.restartBackupSlot=state.restartBackupSlot===0?1:0;
   F.valid(next);
   const previous=F.pause(F.clone(state));
   if(!archiveBeforeRestart(previous,next.restartBackupSlot)){notice('현재 숲을 백업하지 못했어요. 새 숲을 시작하지 않았어요.');return;}
   if(!write(next)){notice('새 숲을 저장하지 못했어요. 현재 숲을 유지했어요.');return;}
   state=next;
   storageFailed=false;
   adminOpen=false;
   adminSpeed=1;adminLock=false;adminFollow=null;adminAdvance=null;
   pendingNeighborSightings=null;
   moments.discard();
   moments.list(state);
   audio.pause();
   journal.reset();setForestRate(1);showGarden(next,true);
   scene.camera.setOverview(false);
   scene.camera.reset();
   scene.cameraChanged();
   scene.saveCamera();
   $('enter').focus({preventScroll:true});
  }}
 ]);
}
function offerImport(text){if(storySession)return;carry.cancel();try{if(text.length>16*1024*1024)throw Error('백업 파일이 너무 커요.');pendingImport=F.migrate(JSON.parse(text));if(state.restartBackupSlot===undefined)delete pendingImport.restartBackupSlot;
 else pendingImport.restartBackupSlot=state.restartBackupSlot;
 dialog('백업을 불러올까요?','현재 기록을 먼저 안전 백업으로 보관한 뒤 선택한 파일로 바꿔요.',[{label:'취소',fn:closeDialog},{label:'불러오기',fn:()=>{const beforeRestore=F.clone(state);if(!beforeRestore.offline)F.pause(beforeRestore,Date.now());if(!write(beforeRestore)||!archive(beforeRestore)){notice('현재 기록을 백업하지 못해 복원을 멈췄어요.');return;}const next=ForestLife.preserveBook(state,F.clone(pendingImport));if(next.offline)F.resume(next);F.Recruitment.close(next);if(!write(next)){notice('저장하지 못했어요. 원래 기록을 유지해요.');return;}state=next;storageFailed=false;journal.reset();setForestRate(1);resetHints();closeDialog();notice('기록을 불러왔어요.');switchTab('world');targets();update();}}]);}catch(e){notice('복원하지 않았어요. '+e.message);}}
/* 1.3.142: 핏줄 보기. 포자에서 자란 친구는 부모의 세 축을 그대로 받고 한 축만 달라지므로,
   세대를 들여써서 나란히 놓으면 그 한 축이 어디로 기울어 왔는지 한 화면에서 읽힌다.
   부모를 넘기면 달라진 축만 '보통 → 높음'으로 적고 나머지는 지금 값만 적는다. */
function personaLine(p,parent){
 const T=window.ForestTraits,mine=T.personaAxes(p),up=parent?T.personaAxes(parent):null;
 return mine.map((axis,i)=>escape(axis.name)+' '+(up&&up[i].level!==axis.level?escape(up[i].level)+' → '+escape(axis.level):escape(axis.level))).join(' · ');
}
/* 1.3.144: 핏줄 한 줄에 집과 적응 단계, 자리 잡기를 함께 적는다. 적응은 부모와 같은 땅에
   자리 잡을 때만 오르므로, 세대를 따라 읽으면 그 핏줄이 어느 땅에 뿌리내렸는지가 보인다. */
function homeLine(p){
 if(p.sent)return "";
 const O=F.Objects,parts=[],label=p.homeArea&&O.LIFE_AREAS[p.homeArea]?.label;
 if(label){const n=O.adaptLevel(p);parts.push(n?label+' 적응 '+n+'단계':label);}
 if(window.ForestVitals.rooted(p))parts.push('숲에 자리 잡음');
 return parts.join(' · ');
}
function kinBranch(p,byParent,depth,seen){
 const parent=p.parentId?Editions.all(state).find(x=>x.id===p.parentId):null;
 // 저장 검사가 세대 고리를 막지만, 그리는 쪽에서 한 번 더 막아 둔다. 들여쓰기는 좁은 화면을 생각해 여섯 세대까지만 깊어진다.
 if(seen.has(p.id))return '';
 seen.add(p.id);
 const home=homeLine(p);
 return '<div class="kin-row" style="padding-left:'+Math.min(depth,6)*16+'px"><div class="kin-name">'+(depth?'<span class="kin-mark">┗</span>':'')
  +(p.sent?'<strong>'+escape(p.name)+'</strong>':'<button class="text-button" data-action="detail" data-id="'+escape(p.id)+'">'+escape(p.name)+'</button>')
  +'<span class="badge">'+(p.parentId?p.generation:1)+'세</span></div>'
  +'<small>'+speciesName(p)+' · Lv.'+F.level(p)+(p.sent?' · 숲으로 떠남':p.active?'':p.sprout?' · 새싹':' · 대기')+(p.adminMade?' · 관리자':'')+'</small>'
  +'<small class="coat-line">'+coatChips(p)+'</small>'
  +'<small>'+personaLine(p,parent)+'</small>'+(home?'<small>'+escape(home)+'</small>':'')+'</div>'
  +(byParent.get(p.id)||[]).map(child=>kinBranch(child,byParent,depth+1,seen)).join('');
}
function kinHtml(){
 const all=Editions.all(state),byParent=new Map();
 for(const p of all){
  if(!p.parentId)continue;
  const list=byParent.get(p.parentId);
  if(list)list.push(p);else byParent.set(p.parentId,[p]);
 }
 const roots=all.filter(p=>!p.parentId||!all.some(x=>x.id===p.parentId));
 if(!roots.length)return '<div class="empty">아직 친구가 없어요.</div>';
 const note=byParent.size?'':'<p class="sub">친밀도가 가득 찬 친구에게 포자낭이 맺혀요. 나무에서 포자가 여물면 그 친구 아래로 다음 세대가 이어져요.</p>';
 const seen=new Set();
 return note+roots.map(p=>'<section class="panel">'+kinBranch(p,byParent,0,seen)+'</section>').join('');
}
const Editions=window.ForestEditions;
const Heredity=window.ForestHeredity;
const coatOf=p=>Heredity.valid(p.coat)?p.coat:Heredity.legacy(p,Editions.all(state).find(x=>x.id===p.parentId));
const kidsOf=p=>Editions.all(state).filter(x=>x.parentId===p.id);
const chip=(color,label)=>'<span class="coat-chip"><i style="background:'+color+'" aria-hidden="true"></i>'+label+'</span>';
function coatChips(p){
 const coat=coatOf(p),kids=kidsOf(p);
 const hiddenShown=coat.leaf[1]===coat.leaf[0]||kids.some(k=>coatOf(k).leaf.includes(coat.leaf[1])&&coatOf(k).leaf[0]===coat.leaf[1]);
 return (p.birthEdition?chip(Editions.catalog[p.birthEdition][1],Editions.catalog[p.birthEdition][0]+' · '+p.blades?.filter(Boolean).length+'장'):'')
  +chip(Heredity.BODY_CHIP[coat.body],'몸통 '+Heredity.bodyName(coat.body))
  +(coat.body===coat.bodyGene?'':kids.length?chip(Heredity.BODY_CHIP[coat.bodyGene],'숨은 몸통빛 '+Heredity.bodyName(coat.bodyGene)):'<span class="coat-chip hidden"><i aria-hidden="true"></i>숨은 몸통빛 ?</span>')
  +chip(Heredity.LEAF_CHIP[coat.leaf[0]],'잎 '+Heredity.leafName(coat.leaf[0]))
  +(hiddenShown?chip(Heredity.LEAF_CHIP[coat.leaf[1]],'숨은 빛 '+Heredity.leafName(coat.leaf[1])):'<span class="coat-chip hidden"><i aria-hidden="true"></i>숨은 빛 ?</span>')
  +(coat.tip?chip(Heredity.TIP_CHIP[coat.tip],'새순 '+Heredity.TIPS[coat.tip]):'')
  +(coat.vari==='speckle'?'<span class="coat-chip vari"><i aria-hidden="true"></i>반엽</span>':coat.vari==='carrier'?'<span class="coat-chip">반엽 기질</span>':'');
}
function coatHtml(p){
 const taste=window.ForestTraits.tasteText(p);
 return '<section class="panel coat-panel"><h3>빛깔</h3><p class="coat-line">'+coatChips(p)+'</p>'+(taste?'<p class="sub">'+taste+'</p>':'')+editionDetails(p)+'</section>';
}
function bornLines(p,parent){
 const born=p.bornAt;
 if(!born)return '';
 const area=born.area&&F.Objects.LIFE_AREAS[born.area]?.label,tree=born.tree&&F.Trees.TYPES[born.tree]?.name;
 const mate=born.mate&&Editions.all(state).find(x=>x.id===born.mate);
 const where=area||tree?'<p>'+[area,tree].filter(Boolean).join(' ')+(tree?' 아래서':'에서')+' 태어났어요.</p>':'';
 const from=parent?'<p class="sub">몸통빛은 '+escape(parent.name)+'에게서, 잎빛은 '+(mate?escape(F.Recruitment.josa(parent.name,'과','와'))+' '+escape(mate.name)+'에게서 하나씩':escape(parent.name)+'에게서')+' 받았어요.</p>':'';
 const own=p.independent?.to&&F.Objects.LIFE_AREAS[p.independent.to]?'<p class="sub">다 자라서 '+F.Recruitment.josa(F.Objects.LIFE_AREAS[p.independent.to].label,'으로','로')+' 분가했어요.</p>':'';
 return where+from+own;
}
// Friends and developing spores/sprouts share seats. The forest has its own cap.
function familySeatsHtml(){
 const f=areaRoster();
 return '<details class="family-seats section-title" data-counts="'+seatCounts(f)+'">'
  +'<summary><svg class="seat-leaves" viewBox="0 0 40 40" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">'
  +'<path fill="currentColor" fill-opacity=".12" d="M19 22C8 23 5 17 4 9c9 0 15 3 15 13Z"/><path fill="currentColor" fill-opacity=".23" d="M20 19C20 8 27 5 36 4c-1 10-5 16-16 15Z"/>'
  +'<path d="M20 33c1-10-2-14-9-19m9 9c0-5 4-9 9-13m-9 21c3-4 7-6 11-7M8 34q12-4 24 0"/><path d="M23 28c1-5 6-8 13-7-2 6-6 9-13 7Z"/></svg>'
  +'<span class="seat-overview">'+seatOverview(f.total)+'</span><span class="seat-toggle">자리 현황</span></summary>'
  +'<div class="seat-breakdown">'+seatBreakdown(f)+'</div></details>';
}
function seatCounts(f){
 return Object.entries(f.areas).map(([id,r])=>[id,r.family,r.coming,r.seats,r.here.length].join(':')).join('|');
}
function seatOverview(t){
 const free=Math.max(0,t.seats-t.family-t.coming);
 return '<span>정원에서 생활 중 <strong>'+t.family+'명</strong></span>'
  +'<small>빈자리 '+(free?free+'곳':'없음')+(t.coming?' · 포자·새싹 '+t.coming+'개':'')+'</small>';
}
// Use the same visible position as findFriend (including a swim), not the home used for seats.
function currentArea(p){
 return F.Objects.lifeArea(state,F.Swim.pose(state,p.id,1)||p);
}
function areaRoster(){
 const f=F.Objects.family(state);
 for(const row of Object.values(f.areas))row.here=[];
 f.total.here=0;
 for(const p of state.individuals){
  if(!p.active)continue;
  const area=currentArea(p);
  if(!f.areas[area])continue;
  f.areas[area].here.push(p);
  f.total.here++;
 }
 return f;
}
function seatBreakdown({areas,total}){
 function row(r,id){
  const taken=r.family+r.coming,label=id?escape(r.label):'숲 전체';
  const tag=taken<r.seats?'':'<span class="seat-limit">'+(taken>r.seats?'초과':'가득')+'</span>';
  const trigger=id?'<button type="button" data-area-list="'+id+'" aria-haspopup="dialog" aria-label="'+label+'에 있는 친구 보기">'+label+tag+'</button>':label+tag;
  return '<tr'+(id?' data-seat-area="'+id+'"':'')+'><th scope="row">'+trigger+'</th><td>'+(id?r.here.length:r.here)+'</td><td>'+r.family+'</td><td>'+r.coming+'</td><td>'+r.seats+'</td><td aria-hidden="true">'+(id?icon('arrow'):'')+'</td></tr>';
 }
 return '<table aria-label="지역별 자리 현황"><thead><tr><th scope="col">지역</th><th scope="col">현재</th><th scope="col">거주</th><th scope="col">포자·새싹</th><th scope="col">자리</th><th aria-hidden="true"></th></tr></thead>'
  +'<tbody>'+Object.entries(areas).map(([id,r])=>row(r,id)).join('')+'</tbody><tfoot>'+row(total)+'</tfoot></table>'
  +'<p>지역을 누르면 <strong>지금 그곳에 있는 친구</strong>를 볼 수 있어요.</p>'
  +'<details class="seat-guide"><summary>자리는 어떻게 정해지나요?</summary><p>거주하는 친구와 포자·새싹이 한 자리씩 차지해요. 놀러 온 친구는 원래 살던 곳에 자리를 둬요.</p>'
  +'<p>지역이나 숲 전체가 가득 차면 새 포자낭이 맺히지 않아요. 물자리와 쉼 자리를 놓으면 지역별 자리가 늘어요. 숲 전체는 최대 '+F.Objects.FOREST_SEATS_MAX+'명이에요.</p></details>';
}
function refreshFamilySeats(){
 const panel=$('page').querySelector('.family-seats');
 if(!panel)return;
 const f=areaRoster(),counts=seatCounts(f);
 if(panel.dataset.counts!==counts){
  const guide=panel.querySelector('.seat-guide').open;
  const focus=document.activeElement?.dataset?.areaList;
  panel.dataset.counts=counts;
  panel.querySelector('.seat-overview').innerHTML=seatOverview(f.total);
  panel.querySelector('.seat-breakdown').innerHTML=seatBreakdown(f);
  panel.querySelector('.seat-guide').open=guide;
  if(focus)panel.querySelector('[data-area-list="'+focus+'"]')?.focus({preventScroll:true});
 }
 const sheet=$('area-friends');
 if(sheet)syncAreaFriends(sheet,f);
}
function syncAreaPortrait(container,p){
 const img=container.querySelector('img');
 if(img.hasAttribute('data-young')===(p.visualStage<2))return;
 img.toggleAttribute('data-young',p.visualStage<2);
 img.src=petPortrait(p);
 fitFriendPortrait(img);
}
function areaActivity(p){
 if(F.Swim.pose(state,p.id,1))return '함께 수영 중';
 const canopy=state.social?.sessions.find(a=>a.type==='CANOPY'&&a.ids.includes(p.id));
 if(canopy){
  if(canopy.ids[0]===p.id)return state.weather.kind==='rain'?'비 막아 주는 중':'그늘 나누는 중';
  return canopy.phase==='rest'?'잎 아래서 쉬는 중':'이동 중';
 }
 const together=ForestFriendship.pose(state,p)?.type;
 if(together==='walk')return '함께 산책 중';
 if(together==='dance')return '함께 춤추는 중';
 if(together==='chat')return '이야기 중';
 if(p.motion?.sunlight)return '햇볕 쬐는 중';
 if(p.motion?.kind==='umbrella')return '잎 우산을 펴는 중';
 if(p.protectedBy)return '잎 아래서 쉬는 중';
 if(p.motion?.kind==='share')return '물 나누는 중';
 if(p.motion?.tick===state.worldTick&&p.motion.distance>0)return p.stroll?'산책 중':'이동 중';
 if(p.action==='drink'&&p.motion?.water>0)return '물 마시는 중';
 if(p.action==='groom')return '잎 정돈 중';
 if(p.action==='rest'||p.mounted)return '쉬는 중';
 const text=actionReason(p);
 return text==='정원의 작은 변화를 살피고 있어요'?'둘러보는 중':text;
}
let areaReturn=null;
function dismissAreaFriends(){
 const sheet=$('area-friends');
 if(!sheet)return;
 const trigger=$('page').querySelector('[data-area-list="'+sheet.dataset.area+'"]');
 sheet.close();sheet.remove();
 trigger?.focus({preventScroll:true});
}
function showAreaFriends(id,restore){
 const f=areaRoster();
 if(!f.areas[id])return;
 const sheet=document.createElement('dialog');
 sheet.id='area-friends';sheet.dataset.area=id;
 sheet.setAttribute('aria-labelledby','area-title');
 sheet.innerHTML='<div class="area-handle"></div><div class="area-heading"><h2 id="area-title">지금 '+escape(f.areas[id].label)+'에 있는 친구 <span class="badge"></span></h2>'
  +'<button type="button" data-area-back hidden>‹ '+escape(f.areas[id].label)+' 친구들</button>'
  +'<button type="button" class="area-close" data-area-close aria-label="닫기">'+icon('close')+'</button></div>'
  +'<div class="area-list"><div class="area-legend"><span></span><span></span></div><div class="area-grid"></div><p class="area-empty" hidden>지금은 이곳에 친구가 없어요.</p></div>'
  +'<div class="area-card" hidden></div>';
 $('dialog-root').append(sheet);
 sheet.oncancel=e=>{e.preventDefault();backAreaFriends();};
 sheet.onclick=e=>{
  if(e.target!==sheet)return;
  const r=sheet.getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dismissAreaFriends();
 };
 syncAreaFriends(sheet,f);
 sheet.showModal();
 if(restore){
  sheet.scrollTop=restore.scroll;
  if(restore.pet)openAreaCard(sheet,restore.pet);
 }
}
function backAreaFriends(){
 const sheet=$('area-friends');
 if(!sheet)return false;
 if(!sheet.dataset.pet){dismissAreaFriends();return true;}
 const pet=sheet.dataset.pet;
 delete sheet.dataset.pet;
 sheet.querySelector('.area-card').replaceChildren();
 sheet.querySelector('.area-card').hidden=true;
 sheet.querySelector('.area-list').hidden=false;
 sheet.querySelector('h2').hidden=false;
 sheet.querySelector('[data-area-back]').hidden=true;
 sheet.setAttribute('aria-labelledby','area-title');
 syncAreaFriends(sheet,areaRoster());
 sheet.scrollTop=Number(sheet.dataset.scroll)||0;
 const previous=[...sheet.querySelectorAll('[data-area-pet]')].find(b=>b.dataset.areaPet===pet);
 (previous||sheet.querySelector('[data-area-close]')).focus({preventScroll:true});
 return true;
}
function openAreaCard(sheet,id){
 const p=state.individuals.find(q=>q.active&&q.id===id);
 if(!p)return;
 sheet.dataset.scroll=sheet.scrollTop;
 sheet.dataset.pet=id;
 sheet.querySelector('h2').hidden=true;
 sheet.querySelector('.area-list').hidden=true;
 sheet.querySelector('[data-area-back]').hidden=false;
 const card=sheet.querySelector('.area-card');
 card.hidden=false;
 card.innerHTML='<div class="area-hero">'+friendPortraitHtml(p)+'<h3 id="area-name">'+escape(p.name)+' <span class="badge"></span></h3><p></p></div>'
  +'<div class="area-vitals"></div><div class="area-actions"><button class="secondary" data-area-detail>자세히 보기</button>'
  +'<button class="primary" data-area-find><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 10c0 5-7 12-7 12S5 15 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2.5"/></svg>정원에서 보기</button></div>';
 fitFriendPortrait(card.querySelector('img'));
 sheet.setAttribute('aria-labelledby','area-name');
 syncAreaCard(sheet,p);
 sheet.scrollTop=0;
 sheet.querySelector('[data-area-back]').focus({preventScroll:true});
}
function syncAreaCard(sheet,p){
 syncAreaPortrait(sheet.querySelector('.area-hero'),p);
 const area=currentArea(p);
 const moved=area&&area!==sheet.dataset.area?'지금은 '+F.Objects.LIFE_AREAS[area].label+' · ':'';
 updateText(sheet.querySelector('#area-name .badge'),'Lv.'+F.level(p));
 updateText(sheet.querySelector('.area-hero p'),moved+actionReason(p));
 const box=sheet.querySelector('.area-vitals');
 const html=state.settings.showState?stats(p):'<p>상태 수치는 설정에서 다시 켤 수 있어요.</p>';
 if(box._lastStats!==html){box.innerHTML=html;box._lastStats=html;}
}
function syncAreaFriends(sheet,f){
 const id=sheet.dataset.area,row=f.areas[id];
 if(!row){dismissAreaFriends();return;}
 if(sheet.dataset.pet){
  // Keep the card attached to the individual even after it crosses a boundary.
  const p=state.individuals.find(q=>q.active&&q.id===sheet.dataset.pet);
  if(p)syncAreaCard(sheet,p);else backAreaFriends();
  return;
 }
 const grid=sheet.querySelector('.area-grid'),list=row.here;
 const home=p=>F.Objects.familyArea(state,p,f.areas)===id;
 const residents=list.filter(home).length;
 updateText(sheet.querySelector('h2 .badge'),list.length+'명');
 const legend=sheet.querySelector('.area-legend');
 updateText(legend.firstElementChild,'거주 중 '+residents+'명');
 updateText(legend.lastElementChild,'놀러 옴 '+(list.length-residents)+'명');
 sheet.querySelector('.area-empty').hidden=!!list.length;
 // Reuse portrait nodes and focus when a friend changes activity or moves.
 const buttons=new Map([...grid.children].map(b=>[b.dataset.areaPet,b]));
 let next=grid.firstElementChild;
 for(const p of list){
  let b=buttons.get(p.id);
  if(!b){
   b=document.createElement('button');b.type='button';b.dataset.areaPet=p.id;
   b.innerHTML='<span class="area-kind"></span>'+friendPortraitHtml(p)+'<span class="area-caption"><strong></strong><small></small></span><span class="area-activity"></span>';
   grid.insertBefore(b,next);
   fitFriendPortrait(b.querySelector('img'));
  }else if(b!==next)grid.insertBefore(b,next);
  buttons.delete(p.id);next=b.nextElementSibling;
  syncAreaPortrait(b,p);
  const local=home(p);
  b.classList.toggle('visiting',!local);
  updateText(b.querySelector('.area-kind'),local?'거주 중':'놀러 옴');
  updateText(b.querySelector('strong'),p.name);
  updateText(b.querySelector('small'),'Lv.'+F.level(p));
  updateText(b.querySelector('.area-activity'),areaActivity(p));
 }
 for(const b of buttons.values())b.remove();
}
function restoreAreaCard(){
 if(!areaReturn||tab!=='detail'||selected!==areaReturn.pet)return false;
 const origin=areaReturn;
 switchTab('friends');
 $('page').querySelector('.family-seats').open=true;
 $('page').scrollTop=origin.pageScroll;
 showAreaFriends(origin.id,origin);
 return true;
}
function sporeDetails(p){
 const r=F.Recruitment,parent=Editions.all(state).find(other=>other.id===p.parentId);
 const lineage=(parent?'<p>부모 · '+escape(parent.name)+'</p><p class="sub">'+personaLine(p,parent)+'</p>':'')+bornLines(p,parent);
 const settled=window.ForestVitals.rooted(p)?'<p>숲에 자리 잡았어요.</p><p class="sub">착생한 나무에 올라 있는 동안 광합성이 조금 더 잘 돼요.</p>':'';
 if(!p.perchTree&&!r.hasSporeSac(p)&&!p.sporeStored&&!parent)return '';
 const source=state.individuals.find(other=>other.id===p.sporeSac);
 const bond=source?'<p class="sub">'+escape(F.Recruitment.josa(source.name,'과','와'))+' 쌓은 친밀도로 포자낭이 맺혔어요.</p>':'';
 const progress=p.perchTree||r.hasSporeSac(p)||p.sporeStored?'<p>'+r.sporeStatus(p)+'</p><p class="sub">'+(p.sporeStored?(p.sporeOrigin?.held?'친구들의 포자 보관함에서 직접 틔울 수 있어요.':state.individuals.length>=50?'친구 기록이 가득 찼어요. 포자는 보관 중이에요.':'자리가 나면 어린 친구가 대기 목록에 들어와요.'):r.hasSporeSac(p)?(p.perchTree?'착생한 나무에서 광합성한 시간이 누적돼요.':'숲에 맞는 나무가 있으면 스스로 올라가 포자를 여물려요.'):'친구 한 명과 친밀도가 최대가 되면 포자낭이 맺혀요.')+'</p>':'';
 return '<section class="panel"><h3>착생과 세대 · '+r.generation(p)+'세</h3>' +lineage+settled+bond+progress+'</section>';
}
function updateFriendActivities(){
 if(tab==='friends'&&kin==='friends')refreshFamilySeats();
 if(tab!=='friends'&&tab!=='detail')return;
 const box=$('spore-detail');
 if(box){
  const p=state.individuals.find(p=>p.id===selected);
  if(p){const html=sporeDetails(p);if(box.dataset.content!==html){box.innerHTML=html;box.dataset.content=html;}}
 }
 for(const label of $('page').querySelectorAll('[data-activity-for]')){
  const pet=state.individuals.find(p=>p.id===label.dataset.activityFor);
  if(!pet)continue;
  updateText(label,actionReason(pet));
  updateText(label.parentElement.querySelector('[data-friend-level]'),'Lv.'+F.level(pet));
 }
}
function updateText(el,text){if(el&&el.textContent!==text)el.textContent=text;}
const relationshipCauses={
 mend:'잎을 고쳐 주며 가까워졌어요.',brush:'잎을 털어 주며 가까워졌어요.',
 swim:'함께 헤엄치며 가까워졌어요.',walk:'함께 산책하며 가까워졌어요.',
 shelf:'돌선반에서 함께 쉬며 가까워졌어요.', shelter:'한 쉼터에서 나란히 쉬며 가까워졌어요.', canopy:'잎 우산 아래서 함께 비를 피하며 가까워졌어요.', 'meadow-meal':'바람들판에서 양분을 나눠 먹으며 가까워졌어요.', 'creek-watch':'여울에서 가재를 함께 보며 가까워졌어요.', 'after-rain':'비가 갠 뒤 함께 물장구를 치며 가까워졌어요.'
};
function relationshipRow({friend,points,sharedPlace,sharedSpore,firstHelp,firstActivity},isRecent=false){
 const label=isRecent?'새로 친해진 친구':!friend.active?'대기 중':sharedSpore?'포자낭을 맺은 친구':
  points>=F.Objects.AFFINITY.familiar?'친한 친구':'친해지는 중';
 const cause=relationshipCauses[firstHelp?.kind??firstActivity]||
  (sharedSpore?'함께 포자낭을 맺은 적 있어요.':'');
 const base=portrait(friend.species),src=petPortrait(friend);   // 모색 초상은 이미 딱 맞게 잘라 둔 그림이다
 return '<li class="bond-row'+(isRecent?' bond-recent':'')+'"><span class="bond-avatar"><img src="'+src+'" data-portrait-id="'+escape(friend.id)+'"'+(src===base?' data-fit="'+src+'"':'')+' alt=""></span>'+
  '<strong>'+escape(friend.name)+'</strong><span class="bond-state">'+label+'</span>'+
  (cause?'<p class="bond-cause">'+cause+'</p>':'')+
  (sharedPlace?'<p class="bond-cause">둘만의 단골 자리가 있어요.</p>':'')+'</li>';
}
function updateFriendRelationship(p){
 const panel=$('friend-relationship'),{closest,recent}=F.Objects.friendRelationships(state,p);
 const list=panel.querySelector('.bond-list');
 panel.querySelector('[data-bond-empty]').hidden=!!closest;
 list.hidden=!closest;
 const html=closest?relationshipRow(closest)+(recent&&recent.friend.id!==closest.friend.id?relationshipRow(recent,true):''):'';
 if(list.dataset.rows===html)return;
 list.dataset.rows=html;list.innerHTML=html;fitArt(list);
}
function refreshFriendDetail(page,p){
 const walks=page.querySelector('[data-walk-summary]');
 if(walks){
  const text=globalThis.ForestTraits.walkSummary(p,state.individuals);
  walks.hidden=!text;updateText(walks,text);
 }
 refreshStats(page,p);
 refreshHangout(page,p);
 updateFriendRelationship(p);
 const level=page.querySelector('[data-detail-level]'),levelText='Lv.'+F.level(p);
 let skill=page.querySelector('[data-skill-detail]');
 if(level&&level.textContent!==levelText){
  level.textContent=levelText;
  page.querySelector('.hexstats').outerHTML=hexHtml(p);
  if(skill)skill.outerHTML=skillHtml(p);
  skill=page.querySelector('[data-skill-detail]');
 }
 updateText(page.querySelector('[data-detail-xp]'),p.xp+' XP');
 if(!skill)return;
 updateText(skill.querySelector('[data-skill-progress]'),skillProgress(p));
 const result=skill.querySelector('[data-skill-latest]');
 const last=p.skillDay?.last;
 updateText(result,last?'최근 · '+last:'');
 result.hidden=!last;
}
const CLOCK_PHASES={
 morning:['아침','이른 햇살','horizon'],noon:['낮','햇살이 드는 낮','sun'],
 dusk:['해질녘','노을이 드는 숲','horizon'],night:['밤','달빛이 드는 밤','moon'],
 deep:['깊은 밤','고요한 깊은 밤','moon'],dawn:['새벽','이슬 맺힌 새벽','horizon']
};
const clockKeys=Object.keys(F.Environment.TIME_START);
function clockDetail(view=state){
 const E=F.Environment,t=E.dayTime(view),key=E.timeKey(view);
 const next=clockKeys[clockKeys.indexOf(key)+1]||'morning';
 const left=Math.ceil(((next==='morning'?E.DAY_SECONDS:E.TIME_START[next])-t)/forestRate);
 const minutes=Math.floor(left/60),seconds=left%60;
 const remaining=[minutes&&minutes+'분',seconds&&seconds+'초'].filter(Boolean).join(' ');
 return '지금은 '+CLOCK_PHASES[key][0]+'이에요. '+remaining+' 후 '+CLOCK_PHASES[next][0]+' 시간대가 시작돼요.';
}
function updateClock(view=state){
 const E=F.Environment,key=E.timeKey(view),[label,,symbol]=CLOCK_PHASES[key],clock=$('forest-clock');
 const status=$('clock-phase').parentElement;
 const weather=E.NAMES[E.weatherKey(view)]+' · '+window.ForestVitals.temperature(view).label;
 if(clock.dataset.phase!==key||!$('clock-icon').firstElementChild){
  clock.dataset.phase=status.dataset.phase=key;
  $('clock-icon').innerHTML=icon(symbol);
  $('clock-phase').textContent=label;
  clock.setAttribute('aria-label','숲의 시간, '+label+' · 자세히 보기');
 }
 if($('weather').textContent!==weather)$('weather').textContent=weather;
 clock.style.setProperty('--clock-progress',(100*E.dayTime(view)/E.DAY_SECONDS)+'%');
 const details=$('forest-clock-detail');
 if(details)details.textContent=clockDetail(view);
}
function displaySeason(view,previewDay){
 const cal=F.Environment.calendar(view),label=$('season');
 label.textContent=cal.name+' '+(previewDay?previewDay+'일차':cal.day+'일째');
 label.dataset.season=cal.id;
}
const seenGuestHints=new Set();
let shownNeighborVisit=null;
function resetHints(){
 hintKey='';hintUntil=0;hintAction=null;seenGuestHints.clear();shownNeighborVisit=null;
}
function ambientHintVisible(){
 return ready&&scene.dialogueEnabled()&&!scene.paused&&!inspector&&!storageFailed&&
  !seasonShot&&!wallFrame&&!rec&&!scene.streamPreview.active&&!selected&&!patchSelected&&
  !state.previewTime&&state.settings.showSpeech&&!$('first-guest')&&$('overlap-picker').hidden&&
  !$('toast').classList.contains('show')&&!$('world').classList.contains('playing-moment');
}
function creviceNeed(){
 const rocks=F.FieldCraft.items(state).filter(p=>p.type==='boulder').length;
 return Math.max(0,2-rocks)*F.FieldCraft.spec('boulder').price;
}
function tutorialPiece(){
 const t=state.firstDay?.trail;
 if(!t?.discovery||storySession||state.recruitment.visitor||state.recruitment.settled.length>=2||state.worldTick<15)return;
 if(t.discovery.stones){
  if(!F.Objects.patch(state,'crevice'))return 'crevice';
  if(!t.discovery.stones.done||F.Objects.patch(state,'moss'))return;
  if(state.objects.stored?.some(p=>p.id==='moss')||F.FieldCraft.stock(state,'small-moss')>=5)return 'moss';
  if(F.RockMoss.count(state,'crevice'))return 'transplant';
  return;
 }
 if(!F.Objects.patch(state,'moss'))return 'moss';
 if(F.Objects.patch(state,'crevice'))return;
 if(state.firstDay.starter.complete&&(F.Sunlight.balance(state)>=creviceNeed()||
    state.objects.stored?.some(p=>p.id==='crevice')))return 'crevice';
 return 'collect';
}
function updateHint(){
 const hint=$('hint'),events=state.events;
 let latest=null;
 for(let i=events.length-1;i>=0;i--){
  const e=events[i];
  // Let the bridge prompt remain readable after the five-second camera move.
  const age=state.worldTick-e.tick;
  if(age>10)break;
  if(age>6&&e.guide!=='bridge')continue;
  if(e.guide==='starter'&&F.Recruitment.pendingStarter(state)?.species!==null)continue;
  if(e.guide==='bridge'){
   if(F.firstBridgeDue(state)){latest=e;break;}
   continue;
  }
  if(latest)continue;
  if(e.type==='rain-nutrition'||e.type==='first-life-start'||e.type==='visitor-departed'&&e.shortFinished||
     e.type==='world'||e.type==='visit-milestone'||e.type==='waiting-habitat'||e.type==='elephan-shade-path'||
     e.type==='season'&&e.climate||e.type==='first-day'&&!state.recruitment.visitor)latest=e;
 }
 const visitor=state.recruitment.visitor;
 if(latest?.guide==='lake-light'&&F.World.lakeOpen(state))latest=null;
 const visitorMessage=visitor?.debut&&visitor.journey.phase==='intro'?F.Recruitment.habitats[visitor.species][2]+' · 보러 가기':
  visitor?.origin&&visitor.journey.phase==='intro'?
  ({bonbon:visitor.origin==='crevice'?'바위틈에서 작은 잎이 보여요.':'이끼 사이에서 잎이 살랑여요.',dico:visitor.origin==='moss'?'이끼 사이로 누군가 빼꼼 고개를 내밀어요.':'바위틈에서 누군가 빼꼼 고개를 내밀어요.',madi:'쉼터 안쪽에서 발소리가 들려요.',duri:'곱슬잎 친구가 도시락을 들고 다가와요.'})[visitor.species]:
  visitor?.ready?F.Recruitment.josa(visitor.pet.name,'이','가')+' 여기서 지내고 싶어 해요.':
  visitor?.journey.phase==='intro'?F.Recruitment.josa(visitor.pet.name,'이','가')+(visitor.returnedAt!=null?' 숲에 다시 들렀어요.':' 찾아왔어요 · 만나기'):
  visitor?.returnedAt!=null?F.Recruitment.josa(visitor.pet.name,'이','가')+' 숲에 다시 들렀어요.':'';
 // A habitat discovery and the visitor introduction can describe the same arrival.
 if(visitor?.debut&&visitor.journey.phase==='intro'&&latest?.type==='world'&&
    latest.text===F.Recruitment.habitats[visitor.species][2])latest=null;
 const starter=!visitor&&!F.Recruitment.onTrail(state)&&state.firstDay?.followShown&&F.Recruitment.pendingStarter(state)?.species===null&&
  (!latest||latest.guide==='starter');
 const piece=latest?.guide==='bridge'?null:tutorialPiece(),collecting=piece==='collect';
 hint.classList.toggle('earning',collecting);
 if(!collecting)hint.style.removeProperty('--earned');
 hint.classList.toggle('first-guest-cta',!!starter||!!piece);
 if(piece){
  const stored=state.objects.stored?.some(p=>p.id===piece);
  const visible=tab==='world'&&!editor&&!inspector&&!carry.session&&!adminOpen&&!selected&&!patchSelected&&!seasonShot&&!wallFrame&&!rec;
  hintKey='pair-'+piece;hintAction={guide:'pair',piece,stored};
  const need=creviceNeed(),have=F.Sunlight.balance(state);
  if(collecting){
   hint.style.setProperty('--earned',Math.min(100,100*have/need)+'%');
   updateText(hint,have<need?'바위틈 만들기 · 햇볕 '+have+' / '+need:'햇볕이 모였어요. 첫 손님을 기다려 볼까요?');
  }else if(F.RockMoss.intro(state)&&!stored){
   const n=F.FieldCraft.stock(state,'boulder');
   updateText(hint,piece==='transplant'?'바위틈의 이끼 옮겨 심기':piece==='moss'?'이끼 다섯 포기 모아 이끼 자리 만들기':
    n>=2?'바위틈 만들기':'큰 바위 놓기 · '+n+' / 2');
  }else updateText(hint,stored?guestPiece(piece)+' 다시 놓기':piece==='moss'?'작은 이끼 다섯 포기 놓기 · 무료':need?'바위틈 만들기 · 햇볕 '+need:'바위틈 만들기');
  hint.hidden=!visible;hint.disabled=!visible;hint.classList.toggle('show',visible);return;
 }
 if(starter){
  const visible=state.settings.showSpeech&&!inspector&&!editor&&!carry.session&&!adminOpen&&
   !selected&&!patchSelected&&!seasonShot&&!wallFrame&&!rec;
  hintKey='first-guest';hintAction={guide:'starter'};
  if(hint.textContent!=='첫 손님 고르기')hint.textContent='첫 손님 고르기';
  hint.hidden=!visible;hint.disabled=!visible;hint.classList.toggle('show',visible);
  return;
 }
 const now=performance.now();
 const visiting=state.neighbor.stage==='visiting';
 const rain=state.weather.kind==='rain'&&(!state.rainHintSeen||hintKey==='rain'&&now<hintUntil);
 let message=latest?.text||visitorMessage;
 let key=latest?'event:'+latest.id:visitorMessage?'visitor:'+visitor.id+':'+(visitor.returnedAt??'first')+':'+(visitor.ready?'ready':visitor.journey.phase):'';
 // Never put a spent background message back into a fading button.
 if(!key&&(visiting||rain)&&ambientHintVisible()){
  const neighborKey='neighbor:'+state.neighbor.visits;
  if(visiting&&(shownNeighborVisit!==state.neighbor.visits||hintKey===neighborKey&&now<hintUntil)){
   key=neighborKey;message='작은 이웃이 바위틈에서 쉬고 있어요.';
  }else if(rain){
   key='rain';message='빗방울이 숲을 적셔요.';
  }
 }
 if(key!==hintKey){
  hintKey=key;
  const repeated=!latest&&visitorMessage&&seenGuestHints.has(key);
  const important=latest?.guide||!latest&&visitorMessage||latest?.type==='rain-nutrition'||
   latest?.type==='first-life-start'||latest?.type==='visit-milestone'||latest?.shortFinished;
  const duration=latest?.guide==='bridge'?10000:important?5000:3000;
  hintUntil=message&&!repeated?now+duration:0;
  if(key==='rain'){
   state.rainHintSeen=true;
   if(!checkpoint(state))saveFailure();
  }else if(key.startsWith('neighbor:'))shownNeighborVisit=state.neighbor.visits;
  if(message&&!repeated)hint.textContent=message;
  if(latest?.guide==='south-expanse'&&tab==='world'&&!editor&&!inspector&&!carry.session&&!adminOpen&&!rec&&!seasonShot&&!wallFrame&&
    focusedFriend===null&&!selected&&!patchSelected)showForestOverview();
  if(visitorMessage&&!latest){
   seenGuestHints.add(key);
   if(seenGuestHints.size>32)seenGuestHints.delete(seenGuestHints.values().next().value);
  }
 }
 hintAction=latest?(['first-life-start','rain-nutrition'].includes(latest.type)?{friend:latest.individual}:latest.shortFinished?{guide:'visit-history'}:
  latest.guide?{guide:latest.guide}:latest.type==='visit-milestone'?{guide:'visit-milestone'}:latest.viewPoint?{point:latest.viewPoint}:null):visitorMessage?{visitor:visitor.id}:null;
 const meeting=!latest&&visitorMessage&&(visitor.debut&&visitor.journey.phase==='intro'||
  (visitor.origin||visitor.debut)&&visitor.ready&&!selected&&!patchSelected);
 const visible=!scene.streamPreview.active&&!!message&&(now<hintUntil||meeting)&&state.settings.showSpeech&&!editor&&!carry.session;
 if(visible&&meeting)updateText(hint,message);
 if(!message&&hint.textContent)hint.textContent='';
 hint.hidden=!!inspector||!message;
 hint.classList.toggle('show',visible);
 hint.disabled=!visible||!hintAction;
}
function startFirstPhotoFollow(){
 const friend=ForestToday.firstPhotoFriend(state);
 if(friend){findFriend(friend);toggleFriendFollow();}
}
function showBridgeShop(){
 editorRegion='creek';startEditor('shop');shopCategory='natural';renderEditor();
}
function startBridge(){
 if(!F.firstBridgeDue(state))return;
 const stored=F.World.storedStreamCrossings(state)[0];
 if(stored){openStreamCrossing(stored.id);return;}
 startEditor('shop');
 fieldUI.startBridge();
}
function followHint(){
 if(hintAction?.guide==='bridge'&&F.firstBridgeDue(state)){startBridge();return;}
 if(hintAction?.guide==='meadow-play'){
  startEditor('wild');
  const tuft=wild?.list.find(p=>p.kind==='grass');
  if(tuft){wild.selected=tuft;renderWild();syncEditorViewport();focusWorld(tuft);}
  return;
 }
 if(hintAction?.guide==='pair'){
  const {piece,stored}=hintAction;
  if(tutorialPiece()!==piece)return;
  if(piece==='transplant'){fieldUI.fromStone('crevice');return;}
  if(piece==='collect'){
   dialog('햇볕 모으기','친구가 광합성을 하면 햇볕이 조금씩 쌓여요. 첫 손님이 함께 살게 되면 보너스도 받아요.\n\n첫 손님을 맞이하고 햇볕 '+creviceNeed()+'을 모아 이끼 옆에 큰 바위 두 개를 놓아 보세요.',[{label:'확인',fn:closeDialog}]);return;
  }
  if(stored){startEditor('storage');startRestore(piece);return;}
  const type=piece==='moss'?'small-moss':'boulder',C=F.FieldCraft;
  const materials=C.placed(state).filter(p=>p.type===type);
  const kept=C.items(state).find(p=>p.type===type&&p.stored);
  if(kept&&materials.length<(piece==='moss'?C.STARTER_MOSS:2)){
   startEditor('storage');fieldUI.handle('restore',kept.id);return;
  }
  if(materials.length>=(piece==='moss'?C.STARTER_MOSS:2)){
   fieldUI.handle('edit',materials[0].id);return;
  }
  startEditor('shop');openShopPlacement(type);return;
 }
 if(hintAction?.guide==='trail-storage'){startEditor('storage');return;}
 if(hintAction?.guide==='lake-light'){followLight();return;}
 if(hintAction?.guide==='starter'){
  kin='friends';switchTab('friends');
  $('recruitments')?.scrollIntoView?.({block:'nearest'});
  return;
 }
 if(hintAction?.friend){
  const p=state.individuals.find(q=>q.id===hintAction.friend&&q.active);
  if(p)findFriend(p);
  return;
 }
 if(hintAction?.guide==='follow'){
  const p=state.individuals.find(p=>p.species==='ridley'&&p.active);
  if(p){findFriend(p);toggleFriendFollow();}
  return;
 }
 if(hintAction?.guide==='south-expanse'){showForestOverview();return;}
 if(hintAction?.guide==='sunlight'){startEditor('shop');if(storySession&&state.firstDay?.sunlightShown)openShopPlacement('moss');return;}
 if(hintAction?.guide==='visit-milestone'){switchTab('friends');$('recruitments')?.scrollIntoView?.({block:'nearest'});return;}
 if(hintAction?.guide==='visit-history'){
  switchTab('friends');
  $('visit-history')?.scrollIntoView?.({block:'nearest'});
  return;
 }
 if(hintAction?.visitor){
  if(state.recruitment.visitor?.id===hintAction.visitor)visitGuest();
  return;
 }
 const point=hintAction?.point;
 if(!point||!Number.isFinite(point.x)||!Number.isFinite(point.y))return;
 focusWorld(point);
}
function showForestOverview(){
 closeCard();
 scene.syncWorld();
 scene.camera.setOverview(true);viewButtons();scene.cameraChanged();scene.saveCamera();
}
function focusWorld(point,minZoom=0){
 regionReveal=null;
 closeCard();
 const cam=scene.camera;
 scene.syncWorld();cam.setOverview(false);
 cam.z=Math.max(cam.z,minZoom);
 cam.cx=point.x;cam.cy=point.y;cam.clamp();scene.cameraChanged();scene.saveCamera();
}
let regionReveal=null;
function trailAvailable(){
 return !scene.forestView&&!!state?.firstDay?.trail&&F.World.trailReady(state)&&!F.World.lakeOpen(state)&&
  !editor&&!adminOpen&&!inspector&&!storySession&&!carry.session&&tab==='world'&&$('welcome').hidden;
}
function followLight(panning=false){
 if(!trailAvailable())return;
 const offer=F.regionUnlock(state,'lakeshore');
 if(!offer?.ready||!commit(s=>F.unlockArea(s,'lakeshore')))return;
 releaseFriendFocus();closeCard();
 const cam=scene.camera;
 cam.setOverview(false);scene.syncWorld();
 scene.firstLakeAt=scene.phase;
 scene.onMarker?.('first-lake:open','lakeGlow',undefined,{position:{x:cam.cx,y:cam.cy},level:.5});
 const discovery=state.firstDay?.trail?.discovery;
 const reed=discovery&&F.World.Reeds.all(state).find(p=>p.id==='reed-7');
 const point=reed??{x:1.45,y:.415};
 if(discovery&&!state.settings.reducedMotion&&!state.individuals.some(p=>p.species==='maria')){
  const pet=F.Recruitment.makePet(state,'maria','glimpse-maria',F.personality);
  scene.regionWelcome={id:'lakeshore',point,pet,start:scene.phase+(panning?.35:3.85)};
 }
 if(panning){scene.cameraChanged();return;}
 const to=discovery?{x:point.x+.076,y:point.y+.04}:{x:1.63,y:.458},zoom=discovery?2.10:1.4;
 if(state.settings.reducedMotion){focusWorld(to,zoom);return;}
 regionReveal={id:'lakeshore',start:performance.now(),from:{x:cam.cx,y:cam.cy,z:cam.z},to,zoom,duration:4400};
}
scene.followLight=followLight;
scene.onEastDrag=()=>{
 if(trailAvailable()&&scene.camera.cx+scene.camera.span/2>=1.22)followLight(true);
};
scene.trailAvailable=trailAvailable;
const brookStyles=[
 ['natural','자연형','M3 16C19 14 9 4 29 2'],
 ['winding','굽이형','M3 16C38 16 -6 2 29 2'],
 ['bow','활형','M3 16Q4 1 29 2'],
 ['line','직선형','M3 16L29 2']
];
function brookSource(){return scene.brookOrigin??scene.preview[F.World.BROOK_ID]??F.World.brookStone(state);}
function brookPositions(){
 return scene.brookOrigin?{...scene.preview,[F.World.BROOK_ID]:scene.brookOrigin}:scene.preview;
}
function checkBrookDraft(){
 const tip=$('brook-tip'),save=$('editor').querySelector('[data-action="brook-save"]');
 let error='';
 if(scene.brookOrigin){
  try{F.validateBrookSource(state,brookPositions(),scene.brookDraft);}catch(e){error=e.message;}
 }
 save.disabled=!!error;
 tip.classList.toggle('ed-error',!!error);
 $('brook-points').classList.toggle('invalid',!!error);
 const hint=error||'젖은 돌을 위아래로 끌어 길이를 바꿔요.';
 if(tip.textContent!==hint)tip.textContent=hint;
}
function syncBrookPoints(){
 const layer=$('brook-points'),c=scene.brookDraft;
 if(!layer||!c)return;
 const W=F.World,q=brookSource(),path=W.brookPath(W.brookMouth(state,q,c),q);
 for(const [i,t] of [c.u,c.v,1,0].entries()){
  const p=scene.camera.screen(path(t)),node=layer.children[i];
  node.style.left=p.x+'px';node.style.top=p.y+'px';
 }
 let name='직접 조절';
 for(const button of $('editor').querySelectorAll('[data-action="brook-preset"]')){
  const shape=W.BROOK_SHAPES[button.dataset.id];
  const chosen=Object.keys(shape).every(k=>shape[k]===c[k]);
  button.setAttribute('aria-pressed',String(chosen));
  if(chosen)name=button.textContent;
 }
 const status=$('brook-status');
 if(status&&status.textContent!==name)status.textContent=name;
}
function keepBrookVisible(){
 const cam=scene.camera,layer=$('brook-points');
 if(!layer)return;
 const nodes=[...layer.children];
 const crowded=nodes.some((a,i)=>nodes.slice(i+1).some(b=>
  Math.hypot(a.offsetLeft-b.offsetLeft,a.offsetTop-b.offsetTop)<34));
 if(crowded||nodes.some(b=>b.offsetLeft<=24||b.offsetLeft>=cam.vw-24||
  b.offsetTop<=25||b.offsetTop>=cam.visibleHeight-24))frameBrook();
}
function brookHandle(button,index){
 let drag=null;
 const move=p=>{
  const W=F.World;
  if(index===3){
   // Pin the join to the same spot on the main stream while moving the source.
   const mouth=drag?.mouth??W.brookMouth(state,brookSource(),scene.brookDraft);
   const x=Math.max(.18,mouth.x-.44,Math.min(2.94,mouth.x+.44,p.x));
   const y=Math.max(1.33,Math.min(2.38,mouth.y-.16,p.y));
   scene.brookOrigin={x,y};
   scene.brookDraft={...scene.brookDraft,dx:Math.max(-.44,Math.min(.44,mouth.x-x))};
  }else scene.brookDraft=W.dragBrook(state,brookSource(),scene.brookDraft,index,p);
  checkBrookDraft();
  syncBrookPoints();
 };
 const start=e=>{
  if(scene.brookDragging||!e.isPrimary||e.button!==0)return;
  e.preventDefault();button.setPointerCapture(e.pointerId);
  const r=button.getBoundingClientRect();
  const source=brookSource();
  drag={id:e.pointerId,start:scene.brookDraft,origin:scene.brookOrigin,source,sx:e.clientX,sy:e.clientY,
   mouth:F.World.brookMouth(state,brookSource(),scene.brookDraft),dx:r.left+r.width/2-e.clientX,dy:r.top+r.height/2-e.clientY};
  scene.brookDragging=true;button.classList.add('active');
 };
 button.onpointermove=e=>{
  if(drag?.id!==e.pointerId)return;
  const cam=scene.camera,r=scene.canvas.getBoundingClientRect();
  if(index===3){
   const start=cam.screen(drag.source);
   const x=Math.max(20,Math.min(cam.vw-20,start.x+e.clientX-drag.sx));
   const y=Math.max(24,Math.min(cam.visibleHeight-20,start.y+e.clientY-drag.sy));
   const p=cam.world(x,y);
   move({x:e.clientX===drag.sx?drag.source.x:p.x,y:p.y});
   return;
  }
  const x=Math.max(19,Math.min(cam.vw-19,e.clientX+drag.dx-r.left));
  move(cam.world(x,e.clientY+drag.dy-r.top));
 };
 const finish=e=>{
  if(drag?.id!==e.pointerId)return;
  if(!scene.brookDraft)return;
  if(e.type!=='pointerup'){
   scene.brookDraft=drag.start;scene.brookOrigin=drag.origin;checkBrookDraft();
  }
  drag=null;scene.brookDragging=false;button.classList.remove('active');syncBrookPoints();keepBrookVisible();
 };
 button.onpointerup=button.onpointercancel=button.onlostpointercapture=finish;
 button.onkeydown=e=>{
  if(!e.key.startsWith('Arrow')||scene.brookDragging)return;
  e.preventDefault();
  const r=button.getBoundingClientRect(),box=scene.canvas.getBoundingClientRect();
  move(scene.camera.world(r.left+r.width/2-box.left+8*((e.key==='ArrowRight')-(e.key==='ArrowLeft')),
   r.top+r.height/2-box.top+8*((e.key==='ArrowDown')-(e.key==='ArrowUp'))));
  keepBrookVisible();
 };
 return start;
}
function clearBrookEditor(){
 delete scene.brookDraft;delete scene.brookOrigin;scene.brookDragging=false;
 $('brook-points')?.remove();
}
function enterBrookEditor(){
 if(!F.World.brookMovable(state)||!editor||scene.selectedPatch!==F.World.BROOK_ID)return;
 const pending=Object.keys(scene.preview).length;
 if(pending)try{F.validateLayout(state,scene.preview);}catch(e){notice(e.message);return;}
 scene.brookDraft={...F.World.brookCurve(state)};
 if($('toast').textContent==='물길을 저장했어요.')$('toast').classList.remove('show');
 const layer=document.createElement('div'),handles=[];layer.id='brook-points';
 for(const [i,label] of ['위쪽 굽이','아래쪽 굽이','시냇가 합류점','젖은 돌 시작점'].entries()){
  const button=document.createElement('button');button.type='button';
  button.setAttribute('aria-label',label+' 이동');
  button.innerHTML=i===2?'<span>↔</span>':i===3?'<span class="brook-source"></span>':'<span></span>';
  handles.push(brookHandle(button,i));layer.append(button);
 }
 // Overlapping touch targets on short channels must not hide the inner bends.
 layer.onpointerdown=e=>{
  let nearest=-1,best=Infinity;
  for(const [i,node] of [...layer.children].entries()){
   const r=node.getBoundingClientRect(),dx=e.clientX-r.left-r.width/2,dy=e.clientY-r.top-r.height/2;
   const distance=dx*dx+dy*dy;
   if(Math.abs(dx)<=r.width/2&&Math.abs(dy)<=r.height/2&&distance<best){nearest=i;best=distance;}
  }
  if(nearest>=0)handles[nearest](e);
 };
 $('world').append(layer);
 const ed=$('editor');
 ed.dataset.mode='brook';
 ed.innerHTML='<div class="brook-heading"><h2>물길 편집</h2><small id="brook-status" aria-live="polite"></small></div>'+
  '<p class="ed-placement-tip" id="brook-tip" role="status"></p>'+
  '<div class="brook-presets">'+brookStyles.map(([id,label,path])=>
   '<button data-action="brook-preset" data-id="'+id+'"><svg aria-hidden="true" viewBox="0 0 32 18"><path d="'+path+'"/></svg>'+label+'</button>').join('')+'</div>'+
  '<div class="ed-actions"><button class="secondary" data-action="brook-cancel">취소</button>'+
  '<button class="primary ed-confirm" data-action="brook-save">'+(pending?'배치와 물길 저장':'물길 저장')+'</button></div>';
 checkBrookDraft();ed.scrollTop=0;syncEditorViewport();frameBrook();syncBrookPoints();
}
function cancelBrookEditor(){
 clearBrookEditor();renderEditor();syncEditorViewport();frameBrook();
}
function saveBrookEditor(){
 const curve=scene.brookDraft;
 if(!curve||scene.brookDragging)return;
 commit(s=>{
  const positions=brookPositions();
  if(positions[F.World.BROOK_ID])applyGardenLayout(s,positions,curve);
  else{
   if(Object.keys(positions).length)applyGardenLayout(s,positions);
   F.shapeBrook(s,curve);
  }
 },()=>{
  endEditor();frameBrook();if($('hint').hidden)notice('물길을 저장했어요.');
 });
}

function frameBrook(){
 const W=F.World,cam=scene.camera,q=scene.restorePreview??brookSource(),mouth=W.brookMouth(state,q,scene.brookDraft);
 cam.setOverview(false);cam.cx=(q.x+mouth.x)/2;cam.cy=(q.y+mouth.y)/2;
 cam.z=Math.min(2.3,cam.visibleHeight/(cam.fit*cam.height*(mouth.y-q.y+.17)),
  cam.vw/(cam.fit*cam.width*(Math.min(1.38,(mouth.y-q.y)*1.6)*.65+Math.abs(mouth.x-q.x)+.12)));
 if(scene.brookDraft){
  const c=scene.brookDraft,path=W.brookPath(mouth,q);
  const xs=[q.x,mouth.x,path(c.u).x,path(c.v).x],left=Math.min(...xs),right=Math.max(...xs);
  // Leave room above the stone to lengthen the brook without closing the sheet.
  const top=Math.max(1.33,q.y-Math.min(.32,(mouth.y-q.y)*.48));
  cam.cy=(top+mouth.y)/2;
  cam.cx=(left+right)/2;
  cam.z=Math.min(2.7,(cam.vw-68)/(cam.fit*cam.width*Math.max(.1,right-left)),
   (cam.visibleHeight-64)/(cam.fit*cam.height*Math.max(.1,mouth.y-top)));
 }
 cam.clamp();scene.cameraChanged();
}
scene.onBrookTap=()=>{
 if(tab==='world'&&!editor&&!adminOpen&&!storySession&&!inspector&&F.World.brookMovable(state)){
  const water=F.World.brookWater(F.World.creekClue(state));
  const ice=F.World.brookIce(state);
  const note=water>.15&&ice===1?'돌 틈에 남은 물이 시냇물과 함께 얼었어요.':
   water>.15&&ice>0?'물길에 얇은 얼음이 남아 있어요.':water>.5?'돌 사이로 빗물이 흘러 시냇가에 닿아요.':water>.16?'고인 물이 조금씩 잦아들고 있어요.':'지금은 말라 있어요. 비가 충분히 오면 물이 다시 흘러요.';
  dialog('젖은 돌',note+' 돌을 옮기면 물길도 달라져요.',[
   {label:'닫기',fn:closeDialog},{label:'돌 옮기기',fn:()=>{closeDialog();startEditor('owned',F.World.BROOK_ID);frameBrook();}},
   {label:'물길 편집',fn:()=>{closeDialog();startEditor('owned',F.World.BROOK_ID);enterBrookEditor();}}
  ]);
  return true;
 }
 if(tab!=='world'||editor||adminOpen||storySession||inspector||!F.World.creekClue(state)||!F.World.creekDiscoverable(state))return false;
 const offer=F.regionUnlock(state,'creek');
 if(offer.ready)openRegionOffer('creek');else notice(offer.waiting);
 return true;
};
function revealMeadow(point){
 revealRegion('meadow',{trail:point,entry:F.World.WIND_MEADOW.approach});
 notice('징검다리 너머로 바람들판이 펼쳐졌어요.');
}
function revealRegion(id,offer){
 const W=F.World,cam=scene.camera;
 if(state.firstDay?.trail?.discovery&&id!=='lakeshore'){
  const point=({south:{x:1.34,y:1.64},creek:id==='creek'?W.brookMouth(state):null,
   meadow:{x:1.65,y:3.876},lower:{x:1.31,y:-1.46}})[id]??offer.entry;
  const lunch=id==='lower'&&state.firstDay.trail.discovery.lunch;
  if(lunch){point.x=lunch.x-.09;point.y=lunch.y-.012;}
  const species=({south:'jureong',creek:'superbum',meadow:'bosong',lower:'duri'})[id];
  if(state.settings.reducedMotion||tab!=='world'){focusWorld(point,1.42);return;}
  const pet=species&&!state.individuals.some(p=>p.species===species)?F.Recruitment.makePet(state,species,'glimpse-'+species,F.personality):null;
  if(id==='creek'&&W.creekClue(state)){
   const from={x:cam.cx,y:cam.cy,z:cam.z};
   focusWorld(offer.trail,1.7);
   if(Math.hypot(from.x-offer.trail.x,from.y-offer.trail.y)<.28){
    cam.cx=from.x;cam.cy=from.y;cam.z=from.z;cam.clamp();
   }
   scene.regionWelcome={id,point,pet,start:scene.phase+5.15};
   regionReveal={id,start:performance.now(),from:{x:cam.cx,y:cam.cy,z:cam.z},to:point,zoom:1.68,duration:4800,brook:true};
   return;
  }
  focusWorld(offer.trail,id==='meadow'?1.08:1.42);
  scene.regionWelcome={id,point,pet,start:scene.phase+(id==='meadow'?1.55:0)};
  regionReveal={id,start:performance.now(),from:{x:cam.cx,y:cam.cy,z:cam.z},to:point,zoom:2.08,duration:id==='meadow'?2900:1510};
  return;
 }
 const reveal={
  lakeshore:[offer.trail,{x:W.LAKE.cx,y:W.LAKE.cy},1.10],
  south:[offer.trail,W.SOUTH_TRAIL,1.23],
  creek:[offer.trail,offer.entry,1.20],
  lower:[offer.trail,offer.entry,1.20]
 }[id];
 if(!reveal){focusWorld(W.meadowRuin(state)??offer.entry,1);return;}
 const [from,to,zoom]=reveal;
 if(state.settings.reducedMotion||tab!=='world'){focusWorld(to,zoom);return;}
 focusWorld(from,zoom);
 regionReveal={id,start:performance.now(),from:{x:cam.cx,y:cam.cy,z:cam.z},to,zoom};
}
function advanceRegionReveal(now){
 if(!regionReveal)return;
 if(!foreground||tab!=='world'||editor||adminOpen||carry.session||!F.World.areaOpen(state,regionReveal.id)){
  regionReveal=null;return;
 }
 const {start,from,to,zoom}=regionReveal,cam=scene.camera;
 const t=Math.max(0,Math.min(1,(now-start-240)/(regionReveal.duration||1650))),u=t*t*(3-2*t);
 cam.cx=from.x+(to.x-from.x)*u;cam.cy=from.y+(to.y-from.y)*u;
 if(regionReveal.brook){
  const W=F.World;
  // Follow the large bends, not every ripple in the banks.
  const guide=y=>(W.brookX(y-.065,to)+2*W.brookX(y,to)+W.brookX(y+.065,to))/4;
  cam.cx=guide(cam.cy)+(from.x-guide(from.y))*(1-u)+(to.x-guide(to.y))*u;
 }
 cam.z=from.z+(zoom-from.z)*u;cam.clamp();scene.cameraChanged();
 if(t===1){regionReveal=null;scene.saveCamera();}
}
function groveAudioMix(){
 if(scene.camera.overview||!F.World.areaOpen(state,'lower'))return 0;
 const depth=Math.max(0,Math.min(1,(F.BambooGrove.Y1+.22-scene.camera.cy)/.70));
 return depth*depth*(3-2*depth);
}
function syncRegionTrail(){
 let button=$('region-trail');
 const decorate=$('nav').querySelector('[data-tab="decorate"]');
 decorate?.classList.toggle('new-bridge',!!state&&!editor&&!storySession&&F.firstBridgeDue(state));
 decorate?.classList.toggle('bridge-motion',!!state&&!state.settings.reducedMotion);
 if(!state||tab!=='world'||editor||storySession||adminOpen||inspector||!$('welcome').hidden){
  if(button)button.hidden=true;
  return;
 }
 const cam=scene.camera,trail=F.World.WIND_MEADOW.northBank;
 if(!cam.overview&&!state.firstDay?.trail?.discovery){
  const nearTrail=Math.abs(cam.cx-trail.x)<.55&&Math.abs(cam.cy-trail.y)<.30;
  const arrived=nearTrail&&!atMeadowTrail;
  atMeadowTrail=nearTrail;
  if(arrived&&F.meadowRevisitDue(state)&&commit(F.revisitMeadowTrail))return;
 }
 // 1.3.234 (사용자: "여전히 이거 뜨잖아"): 1.3.233은 샛길을 이미 찾아 둔 숲을 예외로 둬서, 고치기 전에 한 번 눌러 본 숲에는
 // "그늘 대숲 길 열기"가 그대로 남았다. 화면에서는 예외 없이 바람들판이 열린 뒤에만 대숲 길을 권한다.
 const bamboo=groveInOrder(F.regionUnlock(state,'lower'));
 const bambooOnScreen=bamboo?.available&&cam.screen(bamboo.trail);
 const nearBamboo=!cam.overview&&bambooOnScreen&&bambooOnScreen.x>=18&&bambooOnScreen.x<=cam.vw-18&&
  bambooOnScreen.y>=34&&bambooOnScreen.y<cam.visibleHeight*.34;
 const offer=nearBamboo?bamboo:F.nextRegionUnlock(state);
 const lightPath=offer?.id==='lakeshore'&&state.firstDay?.trail;
 if(lightPath&&state.worldTick<F.World.lightAt(state)+35){
  if(button)button.hidden=true;
  return;
 }
 const meadowClue=offer?.id==='meadow'&&(offer.bridge||state.world.creekActivityDays?.length);
 if(scene.streamPreview.active){
  if(button)button.hidden=true;
  return;
 }
 if(!offer?.available||!offer.ready&&!meadowClue&&offer.id!=='lower'){
  if(button)button.hidden=true;
  return;
 }
 if(!button){
  button=document.createElement('button');
  button.id='region-trail';
  button.className='secondary';
  button.dataset.action='unlock-region';
  $('world').append(button);
 }
 button.dataset.id=offer.id;
 const meadowDays=state.world.creekActivityDays?.length??0;
 const label=offer.id==='lower'&&!offer.ready?offer.name+' 샛길 살펴보기':offer.id==='creek'?'물소리 따라가기':offer.id==='meadow'?
  offer.ready?'건너편 길 열기':F.meadowRevisitDue(state)?'시냇가 단서 확인하기':'시냇가 기록 · '+meadowDays+'/2일':offer.name+' 길 열기';
 const marker=offer.id==='meadow'?(offer.bridge?'bridge':'silvergrass'):'';
 const text=lightPath?'호숫길 따라가기':offer.iceTrail?'얼음길 건너기':offer.bridge?'징검다리 놓기':offer.ready?label+' · 햇볕 '+offer.price:label;
 if(marker){
  if(button.dataset.marker!==marker)button.dataset.marker=marker;
  const accessibleLabel=marker==='silvergrass'?'억새 솜털 · '+text:text;
  if(button.getAttribute('aria-label')!==accessibleLabel)button.setAttribute('aria-label',accessibleLabel);
  updateText(button,'');
 }else{
  delete button.dataset.marker;button.removeAttribute('aria-label');updateText(button,text);
 }
 const brook=offer.id==='creek'&&F.World.creekClue(state);
 let point=brook?{x:F.World.brookX(offer.trail.y+.122),y:offer.trail.y+.122}:offer.trail;
 if(offer.id==='meadow'&&!offer.bridge&&F.World.brookMovable(state)){
  const q=F.World.brookStone(state),mouth=F.World.brookMouth(state,q);
  // Where the tributary crosses the old label, anchor the clue on the
  // opposite bank. At close zoom keep it in reach at the original marker.
  if(point.y>q.y-.06&&point.y<mouth.y&&Math.abs(F.World.brookX(point.y,mouth,q)-point.x)<.26){
   const bank={x:point.x,y:mouth.y+.089},mark=cam.screen(bank);
   if(mark.y>=34&&mark.y<cam.visibleHeight-24)point=bank;
  }
 }
 const {x,y}=cam.screen(point);
 button.hidden=x<18||x>cam.vw-18||y<34||y>cam.visibleHeight-24;
 if(button.hidden)return;
 const margin=button.offsetWidth/2+8;
 button.style.left=Math.max(margin,Math.min(cam.vw-margin,x))+'px';
 button.style.top=y+'px';
}
function openRegionOffer(id){
 if(id==='lakeshore'&&state.firstDay?.trail){switchTab('world');followLight();return;}
 let offer=F.regionUnlock(state,id);
 if(!offer?.available)return;
 if(offer.bridge){startBridge();return;}
 if(id==='lower'&&!offer.ready){
  if(!commit(F.discoverBambooTrail))return;
  offer=F.regionUnlock(state,id);
 }
 const missing=F.Sunlight.status(state,offer.price);
 const price='햇볕 '+offer.price;
 const story={lakeshore:'첫 봄이 지나고 숲 동쪽으로 가는 길이 드러났어요.',
  south:'숲 아래 바위쉼터로 가는 길을 열어요.',
  creek:state.firstDay?.trail?.discovery?'낙엽 아래에서 시작된 물길이 숲 너머로 이어져요. 물소리를 따라 내려가 볼까요?':'물소리를 따라 시냇가로 내려가는 길을 열어요.',
  meadow:offer.iceTrail?'꽁꽁 언 시냇물을 건너 바람들판으로 가 볼까요? 얼음이 녹으면 징검다리가 필요해요.':'억새 솜털이 날아온 건너편 길을 열어요.',lower:'이끼의 숲 북쪽 샛길을 따라 '+offer.name+'으로 들어가요.'};
 const buttons=offer.ready&&!missing?[{label:'나중에',fn:closeDialog},{label:offer.iceTrail?'얼음길 건너기':id==='creek'&&F.World.creekClue(state)?'물소리 따라가기':price+'으로 길 열기',fn:()=>{
  if(!commit(s=>F.unlockArea(s,id)))return;
  closeDialog();
  revealRegion(id,offer);
  const starter=id==='meadow'&&F.BambooDecor.meadowStarter(state);
  if(starter&&state.firstDay?.trail?.discovery){
   notice('바람들판이 열렸어요. 보관함에 첫 오솔길이 있어요.');return;
  }
  if(starter){
   dialog('바람들판이 열렸어요','첫 오솔길을 놓을 수 있게 곧은 마사토길 1개를 보관함에 넣었어요.',[
    {label:'나중에',fn:closeDialog},
    {label:'첫 배치 시작',fn:()=>{
     closeDialog();editorRegion='meadow';startEditor('storage');startRestore(starter.id);
    }}
   ]);
   return;
  }
  if(id==='creek'&&F.World.creekClue(state))return;
  notice(id==='meadow'&&!F.World.streamIceEntry(state)&&!F.World.streamCrossings(state).length?
   '바람들판이 열렸어요. 징검다리를 놓으면 친구도 건널 수 있어요.':offer.name+' 길이 열렸어요.');
 }}]:[{label:'확인',fn:closeDialog}];
 dialog(id==='meadow'&&!offer.ready?'억새 솜털':offer.name,(offer.waiting||story[id])+(offer.price?'\n\n필요한 햇볕 '+offer.price:'')+(offer.ready&&missing?'\n'+missing:''),buttons);
}
const shadePreviewTopology=()=>[state.layoutRevision,F.World.iceState(state).stage,F.World.streamClosed(state)].join('|');
function update(){if(!state)return;
 const name=state.forestBook?.slots?.[ForestLife.index(state)]?.name||'여백의 숲';
 updateText($('forest-picker').querySelector('.place-name'),name);
 if(editor&&touchTools.active)touchTools.refresh();
 fieldUI.update();if(forestSigns.locating)forestSigns.syncLocation();syncRegionTrail();updateSeasonShot();updateFriendActivities();updateWaitingGuest();updateWaitingFriends();updateVisitHistory();syncGuestTarget();updateFirstGuest();
 if(tab==='settings'&&settingsSection==='climate')syncSettingsClimate();
 if(adminOpen&&adminTab==='weather')syncAdminWeather();
 if(tab==='dex'&&dex==='neighbors')updateNeighborSightings();
 if(tab==='detail'){
  const p=state.individuals.find(x=>x.id===selected)||state.individuals[0];
  refreshFriendDetail($('page'),p);
 }
 if(adminOpen){const c=$('admin-clock');if(c)c.innerHTML=adminClock();const d=document.querySelector('#admin-panel .doing');const ap=adminPick();if(d&&ap)d.textContent=actionReason(ap);const damage=document.querySelector('#admin-panel [data-admin-leaf-damage]');if(damage&&ap){const label='손상 '+leafConditionLabel(ap);if(damage.textContent!==label)damage.textContent=label;}}const night=state.settings.theme==='night';$('shell').classList.toggle('night',night);$('shell').classList.toggle('reduced',state.settings.reducedMotion);displaySeason(state);updateClock();updateSunlight();
 if(editor&&$('editor').dataset.mode==='owned-edit'&&F.World.BambooFerns.is(scene.selectedPatch)){
  const fern=F.World.BambooFerns.all(state).find(p=>p.id===scene.selectedPatch&&!p.stored);
  if(fern)updateText($('editor').querySelector('.ed-owned-head small'),editRegionLabel('lower')+' · '+F.World.BambooFerns.stageNames[F.World.BambooFerns.stage(fern)]);
 }
 if(editor&&!fieldUI.active&&editorMode==='shop'&&!shopDraft&&!facilityDraft&&!scene.restorePreview&&!pebbleBatch&&!moduleBatch&&shopKey()!==shopRenderKey&&
  !document.activeElement?.classList.contains('ed-search'))renderEditor();
 if(editor&&!fieldUI.active&&editorMode==='storage'&&!facilityDraft&&!scene.restorePreview&&!pebbleBatch&&!moduleBatch&&storageKey()!==storageRenderKey&&
  !document.activeElement?.classList.contains('ed-search'))renderEditor();
 if(shopDraft?.type==='reed'&&shopDraft.reedOpen!==F.World.Reeds.readyAt(state,shopDraft.point))renderEditor();
 if(shopDraft?.type==='shade'&&!scene.drag&&!placementChecking){
  if(shopDraft.shadeTopology!==shadePreviewTopology())renderEditor();
  else if(shopDraft.light!==state.climate.L)updateShopShadePreview();
 }
 updateHint();
 $('world-note').textContent=editor?'꾸미는 동안에도 숲의 시간은 흘러요.':'';if(tab==='visit'&&!state.recruitment.visitor)switchTab('world');showCard();if(native&&!storySession)native.theme(night);}
let forestRate=1;
function setForestRate(rate){
 if(![1,2,3,4].includes(rate))return;
 forestRate=rate;
 acc=Math.min(acc,1);
 const el=$('forest-rate');
 el.querySelector('b').textContent=rate+'×';
 el.classList.toggle('jr-on',rate>1);
 el.setAttribute('aria-label','시간 가속 · '+rate+'배속');
}
const slotIo={
 read:index=>native?native.readGarden(index):localStorage.getItem(KEY+'-parked-'+index),
 park(index,text){
  if(native)return native.parkGarden(index,text);
  localStorage.setItem(KEY+'-parked-'+index,text);
  return true;
 },
 write
};
let gardenTransition=null;
const paintFrame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
async function gardenProgress(tr,percent,label){
 if(tr.cancelled)return false;
 const box=tr.box,bar=box.querySelector('[role="progressbar"]');
 bar.setAttribute('aria-valuenow',String(percent));
 bar.style.setProperty('--done',percent+'%');
 box.querySelector('b').textContent=percent+'%';
 box.querySelector('[role="status"]').textContent=label;
 // Paint the milestone before performing synchronous WebView storage work.
 // A slow step consumes the interval; it never adds a second loading timer.
 const until=tr.start+(tr.reduced?0:percent*6);
 do{await paintFrame();}while(!tr.cancelled&&performance.now()<until);
 return !tr.cancelled&&foreground&&!handedOff&&!storageFailed&&ready;
}
function resetGardenView(){
 // Keep the decoded artwork, canvas, input handlers and existing animation loop.
 // Two independent gardens can use the same pet, tree and patch identifiers.
 scene.onManualCamera();scene.silenceDialogue();moments.discard();
 liveHabitats.observe(state,0,null);habitatTraces.pause();
 pendingNeighborSightings=null;sproutNames.length=0;
 adminOpen=false;adminSpeed=1;adminLock=false;adminFollow=null;
 kin='friends';journal.reset();setForestRate(1);
 scene.camera.setOverview(false);scene.camera.reset();
 scene.destinationMark=null;scene.pickFrame=null;scene.paintedMoment=null;
 scene.far=null;scene.plantRows=null;scene.journalSeen=null;scene.sharedMoment=null;
 scene.habitatFrames=null;scene.liveHabitatFrames=null;
 scene.seasonRootCache?.clear();scene.baseShelterBlends?.clear();
 scene.last=performance.now();scene.lastDrawn=null;
 moments.list(state);showGarden(state,false);
 scene.camera.reset();scene.cameraChanged();scene.saveCamera();
}
async function moveGarden(index,options){
 if(gardenTransition)return;
 if(!foreground||!ready||handedOff||storySession||inspector||adminAdvance||rec||editor||storageFailed||seasonShot||wallFrame){
  notice('현재 작업을 마친 뒤 다시 시도해 주세요.');return;
 }
 if(index===ForestLife.index(state)){closeDialog();switchTab('world');return;}
 if(tab==='visit'){switchTab('world');if(tab==='visit')return;}
 const current=state,box=$('forest-transition');
 const tr=gardenTransition={box,start:performance.now(),reduced:!!state.settings.reducedMotion};
 const paused=scene.paused;
 let committed=false;
 try{
  const target=options||ForestLife.directory(state).slots[index];
  box.querySelector('h2').textContent=target.name;
  box.querySelector('.crossing-art span').style.backgroundImage='url("'+portrait(target.species)+'")';
  box.classList.toggle('still',tr.reduced);box.hidden=false;
  $('shell').inert=true;box.focus({preventScroll:true});scene.paused=true;
  if(!await gardenProgress(tr,10,options?'새 숲을 준비하고 있어요':'숲의 기록을 꺼내고 있어요'))return;
  const plan=ForestLife.prepareGarden(current,index,slotIo,options);
  if(!await gardenProgress(tr,35,'지금 머무는 숲을 보관하고 있어요')||state!==current)return;
  ForestLife.parkGarden(plan,slotIo);
  if(!await gardenProgress(tr,65,'숲의 기록을 저장하고 있어요')||state!==current)return;
  // Do not yield between the committed write and the in-memory handoff.
  state=ForestLife.activateGarden(plan,slotIo);
  committed=true;
  resetGardenView();
  if(!await gardenProgress(tr,85,'숲에 들어가는 중…'))return;
  // A frame must have really been painted before the veil is lifted.
  if(scene.lastDrawn==null&&scene.ready&&scene.w)scene.draw(0);
  await gardenProgress(tr,100,'숲에 도착했어요');
 }catch(e){
  if(committed){
   closeDialog();switchTab('world');resetHints();scene.tick=null;scene.display={};
   notice('숲을 옮겼어요. 화면을 다시 그릴게요.');
  }else notice(e instanceof SyntaxError?'숲의 기록을 읽을 수 없어요.':e.message);
 }finally{
  gardenTransition=null;box.hidden=true;$('shell').inert=false;
  last=performance.now();acc=0;
  scene.paused=!foreground||handedOff||(!committed&&paused);
  if(committed)$('forest-picker').focus({preventScroll:true});
  else $('dialog-root').querySelector('input,button')?.focus({preventScroll:true});
 }
}
const journal=ForestJournal({
 F,escape,portrait,petPortraitAttrs,speciesName,coat:coatOf,icon,read:()=>state,notice,
 commit,move:moveGarden,close:closeDialog,refresh:renderPage,
 finished:finishedOffers,placeFinished,browse:browseShop,thumb:editThumb,
 rate(v){if(v!==undefined)setForestRate(v);return forestRate;},
 sheet(title,html){
  dialog(title,'',[{label:'닫기',fn:closeDialog}]);
  const box=$('dialog-root').querySelector('.dialog');
  box.parentElement.classList.add('jr-backdrop');
  box.querySelector('p').remove();
  box.querySelector('.button-pair').remove();
  box.insertAdjacentHTML('beforeend','<button data-j="close" class="jr-close" aria-label="닫기">×</button>'+html);
  box.querySelector('button').focus({preventScroll:true});
 },
 confirm(name,yes,no){dialog('포자를 틔울까요?',name+'에 포자 한 개를 심어요.',[{label:'다시 고르기',fn:no},{label:'틔우기',fn:yes}]);},
 creditIcon,creditLabel,shardProduct,spores(){kin='spores';switchTab('friends');},
 family(){kin='kin';switchTab('friends');}
});
function handle(e){
 if(gardenTransition)return;
 const areaRow=e.target.closest('[data-seat-area]');
 if(areaRow){showAreaFriends(areaRow.dataset.seatArea);return;}
 const b=e.target.closest('button');if(!b||b.disabled)return;const a=b.dataset.action;
 if(a==='shards-open'){
  if(!ready||storySession||inspector||handedOff||adminAdvance||storageFailed)return;
  journal.sheet('계절의 조각',seasonMemoryHtml());return;
 }
 if(a==='shard-pick'||a==='shard-tree'||a==='shard-use'){
  const box=b.closest('.season-memory');
  if(!box||!box.isConnected||handedOff||storageFailed)return;
  const {season,tree}=box.dataset;
  if(a==='shard-pick')return refreshShardPanel(box,b.dataset.season,tree,'.shard-grid [aria-pressed="true"]');
  if(a==='shard-tree')return refreshShardPanel(box,season,b.dataset.id,'.shard-trees [aria-pressed="true"]');
  commit(s=>Editions.buyShard(s,F.Trees,F.Credits,tree,season),()=>{
   closeDialog();
   notice(F.Trees.name(tree)+'에 '+F.Environment.SEASON_NAMES[season]+'의 기억을 남겼어요.');
  });
  return;
 }
 if(b.dataset.j){
  if(b.dataset.j==='close'){closeDialog();return;}
  if(!ready||storySession||inspector||handedOff||adminAdvance||storageFailed)return;
  if(b.dataset.j==='slots'&&editor){notice('꾸미기를 마치고 숲을 옮겨 주세요.');return;}
  if(b.dataset.j==='charge'&&editor){notice('꾸미기를 마친 뒤 충전해 주세요.');return;}
  if(b.dataset.j==='charge'||b.dataset.j==='store'||b.dataset.j==='slots')closeWorldTools();
  if(['speed','quickRate'].includes(b.dataset.j)&&adminOn&&adminSpeed!==1){notice('관리자 배속을 먼저 해제해 주세요.');return;}
  try{journal.handle(b);}catch(error){notice(error.message);}
  return;
 }
 if(b.dataset.dt&&touchTools.action(b))return;
 const sheet=$('area-friends');
 if(sheet&&sheet.contains(b)){
  if(b.hasAttribute('data-area-close'))dismissAreaFriends();
  else if(b.hasAttribute('data-area-back'))backAreaFriends();
  else if(b.dataset.areaPet)openAreaCard(sheet,b.dataset.areaPet);
  else if(b.hasAttribute('data-area-find')||b.hasAttribute('data-area-detail')){
   const p=state.individuals.find(q=>q.active&&q.id===sheet.dataset.pet);
   if(!p){backAreaFriends();return;}
   if(b.hasAttribute('data-area-find')){dismissAreaFriends();findFriend(p);return;}
   areaReturn={id:sheet.dataset.area,pet:p.id,scroll:Number(sheet.dataset.scroll),pageScroll:$('page').scrollTop};
   dismissAreaFriends();
   returnPage='friends';inspectLeafDamage(p.id);switchTab('detail');selected=p.id;renderPage();
  }
  return;
 }
 if((a==='admin-preview-season'||a==='admin-preview-day')&&(!inspector||inspector.seasonPreview)){
  const cal=F.Environment.calendar(state),value=Number(b.dataset.v);
  const season=inspector?.index??cal.index,day=inspector?.day??1;
  startSeasonPreview(a==='admin-preview-season'?value:season,a==='admin-preview-day'?value:day);
  $('admin-panel').querySelector('[data-action="'+a+'"][aria-pressed="true"]')?.focus({preventScroll:true});
  return;
 }
 if(inspector){
  if(a==='moment-close')closeMoment();
  if(a==='moment-toggle')toggleMoment();
  if(a==='moment-photo')takeMomentPhoto();
  if(a==='moment-restart'&&inspector.clip){inspector.restart();updateMomentControls();}
  if(a==='admin-motion-close'||a==='admin-toggle'){stopMotionPreview();renderAdmin();}
  if(a==='admin-motion-replay')startMotionPreview(inspector.kind,inspector.species);
  if(a==='admin-motion-next'){try{inspector.next();renderAdmin();}catch(error){notice(error.message);}}
  if(b.dataset.tab){stopMotionPreview();if(b.dataset.tab==='decorate'){if(F.firstBridgeDue(state))showBridgeShop();else startEditor();}else switchTab(b.dataset.tab);}
  return;
 }
 if(a==='story-start'){startStory(b.dataset.id);return;}
 if(a==='story-prepare'){prepareStoryHabitat();return;}
 if(a==='story-restart'&&storySession){startStory(storySession.start,storySession.species);return;}
 if(a==='story-exit'&&storySession){endStory();return;}
 if(storySession&&['admin-toggle','import','restore-last','restore-restart','new-forest','home'].includes(a))return;
 if(a==='brook-edit'){enterBrookEditor();return;}
 if(scene.brookDraft){
  if(a==='brook-cancel'){cancelBrookEditor();return;}
  if(a==='brook-save'){saveBrookEditor();return;}
  if(a==='brook-preset'&&!scene.brookDragging){
   const shape=F.World.BROOK_SHAPES[b.dataset.id];
   scene.brookDraft={...scene.brookDraft,...shape};syncBrookPoints();keepBrookVisible();return;
  }
  if(a==='open-sunlight-shop'){cancelBrookEditor();return;}
 }
 if(a==='trim-fern'&&!storySession&&!editor){
  const id=b.dataset.id;
  if(patchSelected!==id)return;
  const q=F.WildPlants.list(state,id.startsWith('mf-')?'wood':id.startsWith('sf-')?'south':'fern').find(p=>p.id===id);
  if(q)commit(s=>F.WildPlants.trim(s,q),()=>{closeCard();notice('낙엽 한 장을 얻었어요. 뿌리는 남겨 뒀어요.');});
  return;
 }
 if(a==='move-south-fern'&&!storySession&&!editor){
  const id=b.dataset.id;
  if(patchSelected!==id)return;
  closeCard();startEditor('wild');
  const fern=wild?.list.find(p=>p.id===id);
  if(fern){wild.selected=fern;wildAction('move');}
  return;
 }
 if(a==='move-leaf-pile'&&!storySession&&!editor){
  const id=b.dataset.id;
  if(patchSelected!==id||!F.Litter.movablePile(state,id))return;
  closeCard();fieldUI.movePile(id);return;
 }
 if(a==='make-broad-leaf'&&!storySession&&!editor){
  const id=b.dataset.id;
  if(patchSelected!==id)return;
  commit(s=>F.makeBroadLeaf(s,id),()=>{closeCard();notice('낙엽 다섯 장을 큰 잎 한 장으로 바꿨어요.');});return;
 }
 if(a==='pick-rock-moss'){closeCard();fieldUI.fromStone(b.dataset.id);return;}
 if(a?.startsWith('field-')){fieldUI.handle(a.slice(6),b.dataset.id);return;}
 if(a==='open-sunlight-shop'){
  if(fieldUI.active||touchTools.active)return;
  if(!editor)startEditor('shop');
  else if(!shopDraft&&!facilityDraft&&!scene.restorePreview&&!pebbleBatch&&!moduleBatch){
   shopScope='materials';shopCategory='all';showEditorMode('shop');
  }
  return;
 }
 if(a==='wild-action'&&editor){wildAction(b.dataset.id);return;}
 if(a==='supply'&&editor&&editorMode==='shop'){
  shopScope=b.dataset.id;shopCategory='all';shopScroll=0;shopShowAll=false;
  $('editor').querySelector('.ed-catalog').scrollTop=0;
  renderEditor();syncEditorViewport();return;
 }
 if(a==='editor-mode'&&editor){if(b.dataset.id==='shop'){shopScope='materials';shopCategory='all';shopScroll=0;}showEditorMode(b.dataset.id);return;}
 if(a==='owned-list'&&editorMode==='owned'){
  const id=scene.selectedPatch;
  showOwnedList();
  ($('editor').querySelector('[data-patch="'+id+'"]')||$('editor').querySelector('.ed-search'))?.focus({preventScroll:true});return;
 }
 if(a==='editor-find'&&editor){
  editorFiltersOpen=!editorFiltersOpen;renderEditor();
  $('editor').querySelector(editorFiltersOpen?'.ed-region':'.ed-find')?.focus({preventScroll:true});return;
 }
 if((a==='editor-reset'||a==='editor-manage')&&editor){
  editorRegion='all';editorQuery='';shopScroll=storageScroll=ownedScroll=0;
  const list=$('editor').querySelector('.ed-catalog,.ed-owned-list,.ed-storage-list');
  if(list)list.scrollTop=0;
  if(a==='editor-manage'){editorFiltersOpen=false;showEditorMode('owned');}
  else{renderEditor();$('editor').querySelector(editorFiltersOpen?'.ed-region':'.ed-find')?.focus({preventScroll:true});}
  return;
 }
 if(a==='editor-region-open'&&editor){chooseEditorRegion();return;}
 if(a==='shop-material'&&shopDraft&&isPath(shopDraft.type)&&isPath(b.dataset.id)){
  if(F.BambooDecor.family(shopDraft.type)!==F.BambooDecor.family(b.dataset.id))openShopPlacement(b.dataset.id);
  return;
 }
 if(a==='change-shape'&&ownedDetail){changingShape=!changingShape;renderEditor();syncEditorViewport();return;}
 if(a==='owned-shape'&&ownedDetail&&changingShape&&!Object.keys(scene.preview).length){
  const id=scene.selectedPatch;
  let next;
  commit(s=>{next=F.reshapeModule(s,id,b.dataset.id);},()=>{selectManagedObject(next);notice('모양을 바꿨어요.');});
  return;
 }
 if(a==='shop-shape'&&editor){switchShopShape(b.dataset.id);return;}
 if(a==='module-turn'&&editor){
  const p=selectedModule(),D=F.BambooDecor;
  if(!p||!D.family(p.id))return;
  const next={...p,turn:p.turn===undefined?0:D.step(p.turn)};
  positionModule(p,D.snap(next,D.sites(state,scene.preview)));
  renderEditor();$('editor').querySelector('[data-action="module-turn"]')?.focus({preventScroll:true});return;
 }
 if(a==='module-start'&&editor){startModuleBatch();return;}
 if(a==='module-type'&&moduleBatch){
  if(!F.BambooDecor.moduleTypes(moduleBatch.type).includes(b.dataset.id))return;
  moduleBatch.type=b.dataset.id;moduleBatch.turn=undefined;moduleBatch.problem='';moduleBatch.blocked=null;renderEditor();return;
 }
 if(a==='module-direction-toggle'&&moduleBatch){
  moduleBatch.directionOpen=!moduleBatch.directionOpen;
  renderEditor();syncEditorViewport();
  if(moduleBatch.directionOpen)$('editor').querySelector('[data-action="module-direction"]').focus({preventScroll:true});
  return;
 }
 if(a==='module-undo'&&moduleBatch?.history.length){
  const batch=moduleBatch,{ends,side}=batch.history.pop();
  batch.points.pop();batch.ends=ends;batch.side=side;batch.problem='';batch.blocked=null;renderEditor();return;
 }
 if(a==='module-save'&&moduleBatch?.points.length){
  const batch=moduleBatch;
  if(!commit(s=>F.placeModules(s,batch.points,batch.anchorDraft),()=>{
   if(batch.anchorDraft&&editorReturn)delete editorReturn.preview[batch.anchorDraft.id];
   resumeEditor({list:true});notice('조각 '+batch.points.length+'개를 이어 놓았어요.');
  }))renderEditor();
  return;
 }
 if(a==='restore-pebbles'&&editorMode==='storage'){startPebbleBatch();return;}
 if(a==='pebble-undo'&&pebbleBatch){pebbleBatch.points.pop();pebbleBatch.problem='';pebbleBatch.blocked=null;renderEditor();return;}
 if(a==='pebble-save'&&pebbleBatch?.points.length){
  const points=pebbleBatch.points;
  commit(s=>F.restorePebbles(s,points),()=>{resumeEditor();notice('작은 징검돌 '+points.length+'개를 배치했어요.');});return;
 }
 if(a==='use-stream-kit'&&editor){useWaterwayKit();return;}
 if(a==='move-stream-crossing'&&editor){openStreamCrossing(b.dataset.id);return;}
 if(a==='move-creek-prop'&&editor){openCreekProp(b.dataset.id);return;}
 if(a==='move-meadow-ruin'&&editor){openMeadowRuin();return;}
 if(a==='move-fortress-ruin'&&editor){openFortressRuin(b.dataset.id);return;}
 if(a==='move-meadow-puddle'&&editor){openMeadowPuddle(b.dataset.id);return;}
 if(a==='move-silvergrass'&&editor){openSilvergrass(b.dataset.id);return;}
 if(a==='guest-kit'&&guestTools.kit(state,F)?.missing.length){
  startEditor('shop',null,true);return;
 }
 if(a==='guest-restore'&&editor&&guestKit&&guestTools.kit(state,F)?.stored.includes(b.dataset.id)){
  guestKit=false;showEditorMode('storage');startRestore(b.dataset.id);return;
 }
 if(a==='guest-rechoose'&&editor&&guestKit&&!shopDraft){
  commit(s=>guestTools.rechoose(s,F),()=>{
   endEditor();kin='friends';switchTab('friends');
   $('page').querySelector('[data-action="recruit-wait"]')?.focus({preventScroll:true});
  });return;
 }
 if(a==='guest-recommend'&&shopDraft?.guestGuide){
  const q=guestTools.recommend(state,shopDraft.id,F);
  if(!q){notice('점선 안이 꽉 찼어요. 먼저 놓은 물건을 옮겨 주세요.');return;}
  startShopPlacement(shopDraft,q);$('editor').querySelector('[data-action="shop-save"]')?.focus({preventScroll:true});return;
 }
 if(a==='dex-friends'){dexFriends();return;}
 if(a==='shop-filter'&&editor&&editorMode==='shop'){
  shopShowAll=!shopShowAll;$('editor').querySelector('.ed-catalog').scrollTop=0;
  renderShop();$('editor').querySelector('[data-action="shop-filter"]')?.focus({preventScroll:true});return;
 }
 if(a==='shop-place'&&editor&&editorMode==='shop'&&!shopDraft&&!facilityDraft){openShopPlacement(b.dataset.id);return;}
 if(a==='shop-mirror'&&shopDraft){
  shopDraft.point.flip=!mirrored(shopMirrorPose());
  renderShopPlacement();return;
 }
 if(shopDraft&&(a==='shop-save'||a==='shop-save-next'&&(['reed','bamboo-fern'].includes(shopDraft.type)||repeatDecor(shopDraft.type)))){
  if(shopDraft.guestGuide&&!shopDraft.guestGuide.optional&&!guestTools.inside(shopDraft.guestGuide,shopDraft.point,F)){renderShopPlacement();return;}
  const {name,type,recipe}=shopDraft,cost=F.finishedPrice(recipe)??F.layoutCost(state,scene.preview);
  const continueAt=a==='shop-save-next'?{...shopDraft.point}:null;
  if(!commit(s=>recipe?F.buyFinished(s,recipe,shopDraft.point,shopDraft.id):applyGardenLayout(s,scene.preview),()=>finishShopPurchase(name,cost,continueAt,type)))renderEditor();
  return;
 }
 if(a==='today-toggle'){toggleToday();return;}
 if(a==='today-close'){closeToday(true);return;}
 if(a==='moment-play'){startMoment(b.dataset.id,!!b.closest('#today-history'));return;}
 if(a==='place-replay'&&patchSelected&&!$('select-card').hidden){startMoment(b.dataset.id,false,patchSelected);return;}
 if(a==='moment-delete'){deleteMoment(b.dataset.id);return;}
 if(a==='moment-star'){toggleMomentStar(b.dataset.id);return;}
 if(a==='today-first-photo'){startFirstPhotoFollow();return;}
 if(a==='today-observation-photo'){openObservationPhoto(b);return;}
 if(a==='today-live'||a==='today-story'||a==='today-habitat-live'){followToday(a,b.dataset.id);return;}
 if(a==='neighbor-observation'&&tab==='dex'&&dex==='neighbors'){
  const region=b.dataset.region,row=observationRows(region)[b.dataset.id];
  const point=(b.dataset.first?row?.first:row)?.point;
  const valid=region==='creek'?F.World.creekRegionPoint(state,point):F.World.regionAt(state,point)===region;
  if(valid)showObservationPoint(point);
  return;
 }
 if(a==='find-creek-trail'||a==='find-region-trail'){
  const offer=F.regionUnlock(state,a==='find-creek-trail'?'creek':b.dataset.id);
  if(offer?.id==='lakeshore'&&state.firstDay?.trail){switchTab('world');followLight();return;}
  if(offer?.available){
   switchTab('world');focusWorld(offer.trail,offer.id==='creek'&&F.World.creekClue(state)?2.18:1.1);
  }
  return;
 }
 if(a==='unlock-region'&&tab==='world'&&!editor&&!adminOpen&&!storySession&&!inspector){openRegionOffer(b.dataset.id);return;}
 if(a==='show-creek'&&tab==='dex'){
  if(!F.World.areaOpen(state,'creek'))return;
  const places=ForestCreekNeighbors.sites(state),points=places.length?places:[{x:1.4,y:2.38}];
  const minX=Math.min(...points.map(p=>p.x)),maxX=Math.max(...points.map(p=>p.x));
  const minY=Math.min(...points.map(p=>p.y)),maxY=Math.max(...points.map(p=>p.y));
  switchTab('world');
  const camera=scene.camera;
  const zoom=Math.min(1.1,
   camera.vw/(camera.fit*camera.width*(maxX-minX+.34)),
   camera.visibleHeight/(camera.fit*camera.height*(maxY-minY+.40)));
  camera.setOverview(false);camera.zoom(zoom);camera.follow({x:(minX+maxX)/2,y:(minY+maxY)/2-.035});
  viewButtons();scene.cameraChanged();scene.saveCamera();
  return;
 }
 if(a==='live-expand'){liveExpanded=!liveExpanded;syncLiveExpansion($('dex-live'));return;}
 if(a==='neighbor-info'){toggleNeighbor(b);return;}
 if(a==='neighbor-close'){toggleNeighbor(b.closest('.neighbour-entry').querySelector('[data-neighbor-tile]'));return;}
 if(a==='dex-region-back'&&tab==='dex'&&dex==='neighbors'){backToRegions();return;}
 if(a==='dex-scenery'&&tab==='dex'&&dex==='regions'){
  const region=b.dataset.region;
  if(sceneryOpen.has(region))sceneryOpen.delete(region);else sceneryOpen.add(region);
  renderPage();return;}
 if(a==='dex-live'&&tab==='dex'&&dex==='neighbors'){
  const found=liveObservationGuide().get(b.dataset.id);
  if(found)showObservationPoint(found.point);else renderPage();
  return;
 }
 if((a==='show-neighbor'||a==='show-observation-area')&&tab==='dex'&&dex==='neighbors'){
  showNeighbor(b,a==='show-neighbor');return;
 }
 if((a==='friend-destination'||a==='friend-favorite')&&tab==='world'){
  const p=state.individuals.find(p=>p.id===selected);
  const point=(a==='friend-destination'?F.friendTravelInfo(state,p):F.Objects.regionalFavorite(state,p))?.point;
  if(point){focusWorld(point,NEIGHBOR_ZOOM);scene.destinationMark={point};}
  return;
 }
 if(a==='album-open'){openAlbum();return;}
 if(tab==='album'&&a==='album-photo'){openAlbumPhoto(b.dataset.id,b.dataset.seasonSlot);return;}
 if(tab==='album'&&a==='album-back'){backFromAlbum();return;}
 if(tab==='album'&&a==='season-visit'){beginSeasonShot();return;}
 if(tab==='album'&&a==='season-reframe'){
  dialog('구도 바꾸기','사계절 칸을 새로 시작해요. 최근 사진은 앨범에서 계속 볼 수 있어요.',[
   {label:'취소',fn:closeDialog},{label:'구도 바꾸기',primary:true,fn:()=>{closeDialog();beginSeasonShot(true);}}
  ]);return;
 }
 if(a==='season-cancel'&&seasonShot){openAlbum(true);return;}
 if(a==='season-capture'){captureSeason();return;}
 if(a==='admin-motion-species'&&adminOpen){motionSpecies=b.dataset.id;renderAdmin();return;}
 if(a==='admin-motion-play'){startMotionPreview(b.dataset.id,b.dataset.species);return;}
 if(a==='tree-history-photo'){const photo=treeHistoryPhoto(b.dataset.id);if(photo)saveForestPhoto(photo.url,photo.caption);return;}
 if(a==='tree-assign'||a==='tree-unassign'){commit(s=>{F.Trees.assignPerch(s,b.dataset.id,b.dataset.friend);},showCard);return;}
 if(a==='object-expand'){previewObjectUpgrade(b.dataset.id);return;}
 if(a==='edit-bamboo-bench'){
  const site=F.BambooGrove.benchSites(state).find(p=>p.id===b.dataset.id);
  if(site){closeCard();startEditor('owned',site.id);focusPlacement(site);}
  return;
 }
 if(a==='facility-mirror'&&facilityDraft){facilityDraft.flip=!facilityDraft.flip;renderFacilityEditor();return;}
 if(a==='facility-copy'&&editorReturn&&facilityDraft?.kind==='move'){
  const f=F.Shelter.facility(state,facilityDraft.id);
  if(F.Shelter.canCopy(state,f))startFacilityEdit(f.id,'copy');
  return;
 }
 if(a==='editor-group'){
  if(editorMode==='shop'){shopCategory=b.dataset.id;$('editor').querySelector('.ed-catalog').scrollTop=0;}
  else {editorCategory=b.dataset.id;const list=$('editor').querySelector('.ed-storage-list,.ed-owned-list');if(list)list.scrollTop=0;}
  editorMore=false;renderEditor();
  $('editor').querySelector('[aria-pressed="true"][data-action="editor-group"]').focus({preventScroll:true});return;
 }
 if(a==='editor-more'){
  editorMore=!editorMore;renderEditor();
  const panel=$('editor');
  panel.querySelector('.ed-menu').focus({preventScroll:true});
  panel.scrollTop=editorMore?panel.scrollHeight:0;
  syncEditorViewport();
  const point=shopDraft?.point||facilityDraft||scene.restorePreview||
   (ownedDetail&&scene.editorItems().find(item=>item.id===scene.selectedPatch));
  if(point)focusPlacement(point);
  return;
 }
 if(a==='facility-shift'||a==='restore-shift'||a==='shop-shift'){
  const d=a==='facility-shift'?facilityDraft:a==='restore-shift'?scene.restorePreview:shopDraft?.point;
  if(d){const [x,y]=SHIFT[b.dataset.dir];d.x+=x;d.y+=y;renderEditor();syncEditorViewport();focusPlacement(d);}
  return;
 }
 if(a==='facility-save'&&facilityDraft){
  const d=facilityDraft,cost=F.finishedPrice(d.recipe)??F.shelterCost(state,d.id,d.kind),name=F.Shelter.name(scene.facilityPreview);
  commit(s=>d.recipe?F.buyFinished(s,d.recipe,{x:d.x,y:d.y,flip:d.flip}):F.purchaseShelter(s,d.id,d.kind,{x:d.x,y:d.y,flip:d.flip}),()=>{
   if(editorMode==='shop'){finishShopPurchase(name,cost);return;}
   if(editorReturn)resumeEditor({list:true});else endEditor();
   notice('쉼터 공간을 바꿨어요.');
  });
  if(facilityDraft)renderEditor();
  return;
 }
 if(a==='edit-shelter'){editFacility(b.dataset.id,'move');return;}
 if(a==='unstore-shelter'){editFacility(b.dataset.id,'restore');return;}
 if(a==='store-object'){const id=b.dataset.id;commit(s=>F.storeObject(s,id),()=>{
  delete scene.preview[id];scene.selectedPatch=null;showOwnedList();notice('보관함에 넣었어요.');
 });return;}
 if(a==='discard-stored'&&editor&&editorMode==='storage'&&!scene.restorePreview&&!moduleBatch&&!pebbleBatch){confirmDiscard(b.dataset.id);return;}
 if(a==='unstore-object'){startRestore(b.dataset.id);return;}
 if(a==='restore-mirror'&&scene.restorePreview){
  scene.restorePreview.flip=!mirrored(scene.restorePreview);renderRestoreEditor();return;
 }
 if(a==='restore-object-save'&&scene.restorePreview){
  const {id,x,y,flip,turn}=scene.restorePreview;
  const firstTrail=F.BambooDecor.meadowStarter(state)?.id===id;
  commit(s=>F.unstoreObject(s,id,{x,y,flip,turn}),()=>{
   resumeEditor({list:true});notice(firstTrail?'억새숲에 첫 오솔길을 놓았어요.':'숲에 다시 놓았어요.');
  });
  if(scene.restorePreview)renderRestoreEditor();
  return;
 }
 if(a==='facility-store-edit'&&facilityDraft?.kind==='move'){const id=facilityDraft.id;commit(s=>F.Shelter.build(s,id,'store'),()=>{if(editorReturn)resumeEditor();else endEditor();notice('쉼터를 보관함에 넣었어요.');});return;}
 if(b.dataset.tab){
  if(b.dataset.tab==='decorate'){
   if(pebbleBatch||moduleBatch)cancelEditorPlacement();
   else if(!editor){if(storySession||F.firstBridgeDue(state))startEditor('shop');else startEditor('wild',null,false,true);}
   else if(!shopDraft&&!facilityDraft&&!scene.restorePreview){
    if(!guestKit&&!storySession&&!fieldUI.active&&!Object.keys(scene.preview).length&&!ownedDetail&&!editorReturn&&!scene.streamPreview?.active){
     closeWild();clearPlacement();touchTools.open(editorMode);
    }else showEditorMode(editorMode);
   }
  }
  else {
   switchTab(b.dataset.tab);
   if(b.dataset.tab==='world')unlockWorldAudio();
  }
  return;
 }
 if(b.dataset.dexRegion){regionReturn=$('page').scrollTop;dexRegion=b.dataset.dexRegion;renderPage();return;}
 if(b.dataset.dex){dex=b.dataset.dex;dexRegion=null;renderPage();return;}
 if(b.dataset.kin){kin=b.dataset.kin;renderPage();return;}
 if(b.dataset.patch){
  scene.onMove(b.dataset.patch);
  return;
 }
 if(a==='object-add'&&scene.editing){
  const source=scene.editorItems().find(p=>p.id===scene.selectedPatch);
  const id=source&&F.Objects.nextCopyId(state,source.id,scene.preview);
  if(id){
   scene.preview[id]=adjacentCopyPosition(source,p=>F.validateLayout(state,{...scene.preview,[id]:p}));
   scene.selectedPatch=id;renderEditor();focusPlacement(scene.preview[id]);
  }
  return;
 }
 if(['willow-mirror','shelf-mirror','object-mirror'].includes(a)&&scene.editing){
  const p=scene.editorItems().find(item=>item.id===scene.selectedPatch);
  if(!p)return;
  scene.preview[p.id]={x:p.x,y:p.y,flip:!mirrored(p),...(p.turn===undefined?{}:{turn:p.turn})};
  renderEditor();return;
 }
 if(a==='shelf-copy'&&scene.editing){
  const item=scene.editorItems().find(p=>p.id===scene.selectedPatch&&F.World.SHELF_IDS.includes(p.id));
  if(!item)return;
  const id=F.World.SHELF_IDS.find(id=>!F.World.stoneShelf(state,id)&&!scene.preview[id]);
  if(!id)return;
  scene.preview[id]=adjacentCopyPosition(item,p=>F.validateLayout(state,{...scene.preview,[id]:p}));
  scene.selectedPatch=id;
  renderEditor();focusPlacement(scene.preview[id]);return;
 }
 if(b.dataset.move&&scene.editing){
  const id=scene.selectedPatch,item=scene.editorItems().find(p=>p.id===id);
  if(!item)return;
  const p={...item,...scene.preview[id]},delta=SHIFT[b.dataset.move];
  scene.preview[id]={...scene.preview[id],x:p.x+delta[0],y:p.y+delta[1]};renderEditor();return;
 }
 if(b.dataset.toggle){const k=b.dataset.toggle;commit(s=>{if(k==='mounted'){const p=s.individuals.find(p=>p.id===selected)||s.individuals[0];F.Social.cancel(s,p.id);F.Objects.release(s,p,'mounted');p.mounted=!p.mounted;}else s.settings[k]=!(s.settings[k]??(['showFrame','showFriendSpeech','adaptiveQuality'].includes(k)));},()=>{renderPage();targets();});return;}
 if(a==='adopt'){commit(s=>F.roster(s,b.dataset.id,true),()=>{renderPage();targets();});return;}
 /* 1.3.164: 기다리는 2세를 한 번에. 자리가 모자라면 들어간 만큼만 들이고 남은 수를 알린다. */
 if(a==='adopt-all'){let came=0,left=0;
  commit(s=>{came=0;left=0;
   for(const q of s.individuals.filter(x=>!x.active&&!x.sprout&&(x.generation||1)>1)){try{F.roster(s,q.id,true);came++;}catch(e){left++;}}
   if(!came)throw Error('지금은 맞이할 자리가 없어요. 정원을 조금 비워 주세요.');},
   ()=>{renderPage();targets();notice(came+'명을 맞이했어요.'+(left?' 남은 '+left+'명은 자리가 나면 들어와요.':''));});
  return;}
 if(a==='roster'){commit(s=>F.roster(s,b.dataset.id,!s.individuals.find(p=>p.id===b.dataset.id).active),()=>{renderPage();targets();});return;}
 
 if(a==='settings-open'){settingsNavigate(b.dataset.section);return;}
 if(a==='settings-back'){back();return;}
 if(a==='theme-set'){commit(s=>s.settings.theme=b.dataset.v,renderPage);return;}
 // 1.2.1 (user: "설정에 온화한 숲 촉촉한 숲 이런거 선택이 안됨"): the pick only queued a 30 s change, so no card lit up and it looked like nothing happened. The queued climate now shows as picked.
 if(a==='climate-set'){const v=b.dataset.v;commit(s=>{const e=s.environment;if(v==='season'){delete e.climateMode;delete e.pendingClimate;}else{if(v===e.climate)delete e.pendingClimate;else F.Environment.changeClimate(s,v);e.climateMode='fixed';}},renderPage);return;}
 if(a==='admin-mode'){setAdminMode(!adminOn);renderPage();notice(adminOn?'관리자 모드를 켰어요. 월드 오른쪽 위 공구 버튼으로 패널을 열어요.':'관리자 모드를 껐어요.');return;}
 if(a==='admin-toggle'){closeWorldTools();closeToday();adminOpen=!adminOpen;if(adminOpen&&tab!=='world')switchTab('world');renderAdmin();return;}if(a==='admin-close'){adminOpen=false;renderAdmin();return;}if(a==='admin-advance-stop'){if(adminAdvance)adminAdvance.stop=true;return;}
 if(a==='studio-pattern'||a==='studio-random'||a==='studio-add'){
  if(!adminOn||!adminOpen||adminTab!=='studio'||storySession||inspector)return;
  if(a==='studio-add'){
   let id;const draft=specimen();
   commit(s=>{id=F.createSpecimen(s,draft);},()=>{
    adminFriend=id;adminOpen=false;renderAdmin();targets();scene.syncWorld();
    focusWorld(state.individuals.find(p=>p.id===id),1.8);notice('관리자 개체를 정원에 들였어요.');
   });return;
  }
  if(a==='studio-random'){
   const choose=items=>items[Math.floor(Math.random()*items.length)];
   sample.body=choose(Heredity.BODY_PALETTE);sample.leaf=choose(Heredity.LEAVES);
   sample.tip=choose(['',...Object.keys(Heredity.TIPS)]);sample.edition=choose(['',...Editions.keys]);
   sample.vari=sample.edition?'':'speckle';
  }
  changePattern();renderAdmin();return;
 }
 if(a==='admin-speed'){setForestRate(1);adminSpeed=Number(b.dataset.v);acc=Math.min(acc,1);renderAdmin();return;}if(a==='admin-tab'){adminTab=b.dataset.tabId;renderAdmin();return;}
 if(a==='admin-lock'){adminLock=!adminLock;renderAdmin();return;}if(a==='admin-view'){adminView[b.dataset.key]=!adminView[b.dataset.key];adminDrawn=0;renderAdmin();return;}
 if(a==='admin-area'){const id=b.dataset.area;if(adminOn&&F.World.areaReady(state,id))adminRun(['area',id,!F.World.areaOpen(state,id)]);return;}
 if(a==='admin-friend'){adminFriend=b.dataset.id;scene.selected=adminFriend;adminFocus(adminFriend);renderAdmin();return;}
 if(a==='admin-run'){const args=JSON.parse(b.dataset.args),run=()=>adminRun(args);if(args[0]==='advance'){if(!adminAdvance){adminAdvance={left:args[1],total:args[1]};renderAdmin();}return;}if(args[0]==='resetLevels'||args[0]==='openLake'||args[0]==='openCreek'||args[0].startsWith('unlock'))dialog('정말 할까요?',{resetLevels:'모든 친구의 레벨과 성장 경험이 처음으로 돌아가요.',openLake:'숲 성장 조건과 동쪽 산책을 건너뛰고 물가를 열어요. 다시 닫을 수 없어요.',openCreek:'호수 물가와 남쪽 숲을 함께 열고 시냇가까지 이어져요. 다시 닫을 수 없어요.'}[args[0]]||'해금은 다시 닫을 수 없어요.',[{label:'취소',fn:closeDialog},{label:'하기',fn:()=>{closeDialog();run();}}]);else run();return;}if(a==='open-lake'&&adminOn){dialog('호수 물가를 바로 열까요?','관리자 기능이에요. 숲 성장 조건과 동쪽 산책을 건너뛰고 지금 물가를 열어요. 다시 닫을 수는 없어요.',[{label:'취소',fn:closeDialog},{label:'열기',fn:()=>{closeDialog();commit(s=>{F.World.openLake(s);},()=>{renderPage();notice('숲 동쪽에 호수가 보여요. 오른쪽을 살펴보세요.');});}}]);return;}
 if(a==='fold-editor'){$('editor').classList.toggle('folded');renderEditor();syncEditorViewport();return;}
 if(a==='move-pet'){const id=b.dataset.id;carry.begin(id);return;}
 if(a==='follow-friend'){
  if(e.pointerType!=='touch'&&!e.sourceCapabilities?.firesTouchEvents)toggleFriendFollow(true);
  return;
 }
 if(a==='close-card')closeCard();
 if(a==='hangout-focus'){
  const pet=state.individuals.find(p=>p.id===b.dataset.id);
  const point=pet&&hangoutPoint(F.Hangouts.info(state,pet));
  if(point){
   if(tab!=='world')switchTab('world');
   focusWorld(point,1.3);
  }
  return;
 }
 if(a==='detail'){returnPage=tab;const id=b.dataset.id;inspectLeafDamage(id);switchTab('detail');selected=id;renderPage();}
 if(a==='pet-lock'){commit(s=>F.favorite(s,b.dataset.id),renderPage);return;}
 if(a==='pet-send'){confirmSend([b.dataset.id]);return;}
 if(a==='send-group'){confirmSend([...document.querySelectorAll('[data-send-id]:checked')].map(el=>el.dataset.sendId));return;}
 if(a==='detail-back'){if(restoreAreaCard())return;const id=selected;switchTab(returnPage==='dex'?'dex':returnPage==='friends'?'friends':'world');if(tab==='world')scene.onSelect('pet',id);}
 if(a==='find-pet'){
  const p=state.individuals.find(p=>p.id===(selected||state.individuals[0].id));
  // 새싹은 맞이할 수 없다. 대기 안내 대신 자라는 나무 곁을 비춘다.
  if(p&&F.Recruitment.isSprout(p)){
   const at=F.Recruitment.sproutSite(state,F.Trees,p),cam=scene.camera;
   scene.firstMorning=null;adminOpen=false;switchTab('world');scene.syncWorld();
   cam.setOverview(false);cam.cx=at.x;cam.cy=at.y;cam.clamp();scene.cameraChanged();
   scene.onSelect('sprout','sprout:'+p.id);return;
  }
  if(!p?.active){notice('기다리는 친구예요. 먼저 숲으로 맞아 주세요.');return;}
  findFriend(p);return;
 }
 if(a==='visit'){visitGuest();return;}
 if(a==='visit-close'){switchTab('world');return;}
 if(a==='visit-option'){
  if(state.recruitment.visitor?.id===b.dataset.visit)commit(s=>F.Recruitment.selectActivityOption(s,b.dataset.id));
  return;
 }
 if(a==='visit-focus'){
  if(state.recruitment.visitor?.id!==b.dataset.id)return;
  const point=F.Recruitment.activityInfo(state)?.point;
  if(point){
   const cam=scene.camera;
   cam.setOverview(false);
   cam.z=Math.max(cam.z,1.35);
   cam.setBottomOcclusion(Math.min(($('select-card').offsetHeight||0)+16,cam.vh/2));
   cam.follow(point);scene.cameraChanged();
  }
  return;
 }
 if(a==='visit-defer'){
  if(state.recruitment.visitor?.id!==b.dataset.id)return;
  commit(s=>F.Recruitment.defer(s,F.event),()=>switchTab('world'));
  return;
 }
 if(a==='visit-return'){
  commit(s=>F.Recruitment.requestReturn(s,b.dataset.species));
  return;
 }
 if(a==='visit-return-cancel'){
  if(state.recruitment.returnSpecies===b.dataset.species)commit(s=>{s.recruitment.returnSpecies=null;});
  return;
 }
 if(a==='visit-greet'){
  commit(s=>F.Recruitment.greet(s),()=>{
   const pet=F.Recruitment.visible(state);
   if(state.settings.reducedMotion){focusGuest(pet.id);return;}
   visitReaction={id:pet.id,point:{x:pet.x,y:pet.y},at:performance.now()/1000};
   b.disabled=true;updateText($('visit-status'),'인사를 나눴어요.');
   visitTimer=setTimeout(()=>{if(tab==='visit'&&F.Recruitment.visible(state)?.id===pet.id)focusGuest(pet.id);},650);
  });return;
 }
 if(a==='visit-settle'){
  let pet;
  const before=F.Sunlight.balance(state);
  commit(s=>{pet=F.settleVisit(s);},()=>{
   const added=F.Sunlight.balance(state)-before;
   const reward=added?' · 첫 손님 정착 보상 햇볕 +'+added:'';
   if(pet.active){
    switchTab('world');targets();notice(F.Recruitment.josa(pet.name,'이','가')+' 숲에 들어왔어요.'+reward);
   }else{
    switchTab('friends');targets();notice('새 친구가 함께 살기로 했어요. 숲으로 맞아 주세요.'+reward);
   }
  });
  return;
 }
 if(a==='recruit-wait'){
  commit(s=>F.Recruitment.startWaiting(s,b.dataset.species),()=>{
   if(!storySession&&guestTools.kit(state,F)?.canChange){
    startEditor('shop',null,true);$('editor').querySelector('[data-action="shop-place"]')?.focus({preventScroll:true});return;
   }
   updateWaitingFriends();$('waiting-friend').scrollIntoView?.({block:'nearest'});$('waiting-friend-status').focus({preventScroll:true});});
  return;
 }
 if(a==='waiting-cancel'){
  commit(s=>F.Recruitment.cancelWaiting(s));
  return;
 }
 if(a==='recruit-unmark'){
  if(state.recruitment.target===b.dataset.species)commit(s=>{s.recruitment.target=null;});
  return;
 }
 if(a==='visit-place'){
  const species=b.dataset.species||state.recruitment.waiting?.species;
  if(!F.Recruitment.canWait(state,species))return;
  const place=globalThis.ForestVisitGuidance.availability(state,species,F).location;
  if(!place){updateVisitPlace(b,null);return;}
  const {point,editId}=place;
  if(editId)startEditor('owned',editId);
  else switchTab('world');
  focusWorld(point,1.2);
  scene.destinationMark={point};
  return;
 }

 if(a==='rename'){const p=state.individuals.find(x=>x.id===selected)||state.individuals[0];dialog('어떻게 부를까요?','종 이름은 '+F.Recruitment.josa(speciesName(p),'으로','로')+' 유지돼요.',[{label:'취소',fn:closeDialog},{label:'이름 저장',fn:()=>{const name=$('dialog-input').value.trim();if(!name){notice('별명을 한 글자 이상 적어 주세요.');return;}commit(s=>{const pet=s.individuals.find(x=>x.id===p.id);pet.name=name;pet.customName=true;},()=>{closeDialog();renderPage();targets();});}}],p.name);}
 if(a==='save-layout'&&!Object.keys(scene.preview).length){showOwnedList();return;}
 if(a==='save-layout'){
  let openedPath=false;
  commit(s=>{openedPath=applyGardenLayout(s,scene.preview);},()=>{
   if(storySession||openedPath)endEditor();else{scene.preview={};showOwnedList();}
   if(!openedPath)notice('자리를 바꿨어요.');
  });
 }
 if(a==='cancel-layout')cancelEditorPlacement();
 if(a==='species'){showSpeciesGuide(b.dataset.species);menuMotion?.openDetail(b);return;}
 if(a==='export')exportData(state);
 if(a==='export-legacy')exportData(state.legacy);
 if(a==='new-forest')confirmNewForest();
 if(a==='restore-restart'){
  try{
   const slot=state.restartBackupSlot===undefined?undefined:state.restartBackupSlot+2*ForestLife.index(state);
   const previous=slot===undefined?'':native?native.readRestartArchive(slot):localStorage.getItem(KEY+'-before-restart-'+slot);
   if(previous)offerImport(previous);
   else notice('다시 시작하기 전에 보관한 숲이 없어요.');
  }catch{notice('보관한 숲을 읽지 못했어요.');}
 }
 if(a==='import'){if(native)native.importBackup();else $('import-file').click();}
 if(a==='restore-last'){try{const text=archiveRead();if(text)offerImport(text);else notice('아직 안전 백업이 없어요.');}catch{notice('최근 백업을 읽지 못했어요.');}}
 if(a==='wallpaper'){native?.wallpaper?.();return;}
 if(a==='wall-off'){native?.wallpaperPicker?.();return;}
 if(a==='wall-mode'){wallMode(b.dataset.v);return;}
 if(a==='wall-friend'){wallFriend(b.dataset.id);return;}
 if(a==='wall-sharp'){wallSharp();return;}
 if(a==='wall-frame'){beginWallFrame();return;}
 if(a==='wall-frame-cancel'&&wallFrame){closeWallFrame();openSettings('wall');return;}
 if(a==='wall-frame-save'||a==='wall-frame-size'){saveWallFrame(a==='wall-frame-size');return;}
 if(a==='home'){switchTab('world');const w=$('welcome');w.hidden=false;w.classList.remove('w-play');void w.offsetWidth;w.classList.add('w-play');welcomeStart();scene.paused=true;pause(false);}
}
let handedOff=false;
// The in-app title screen pauses the clock without giving the home screen the save.
function pause(allowHandoff=true){
 if(gardenTransition)gardenTransition.cancelled=true;
 if(forestRate!==1)setForestRate(1);
 if($('dialog-root').querySelector('.jr-speeds'))closeDialog();else if($('dialog-root').querySelector('.jr-rates'))journal.store();
 closeWorldTools();
 foreground=false;
 if(handedOff||!state||!ready)return;
 scene.firstMorning=null;scene.silenceDialogue();moments.discard();
 if(inspector){stopMotionPreview();renderAdmin();}
 stopRecording();liveHabitats.observe(state,0,null);habitatTraces.pause();scene.onManualCamera();
 carry.cancel();audio.pause();scene.paused=true;F.pause(state);
 if(!write(state))saveFailure();
 else if(allowHandoff&&!storySession&&!storageFailed&&native?.leaveForest){
  native.leaveForest();
  handedOff=true;
 }
 last=performance.now();acc=0;
}
function nativeResume(){
 foreground=true;
 if(!ready)return;
 scene.tick=null;
 let next;
 try{
  const live=handedOff?native.takeWallpaper():'';
  handedOff=false;
  next=live?F.migrate(JSON.parse(live)):F.clone(state);
  if(live){
   F.valid(next);
   if(!next.offline)F.pause(next,next.savedAt);
   scene.silentTick=next.worldTick;
   scene.display={};
   pendingNeighborSightings=null;
  }
 }catch{
  // Do not allow a stale in-memory save to replace an unreadable handoff.
  handedOff=true;foreground=false;
  location.reload();
  return;
 }
 const summary=F.resume(next);
 state=next;
 if(!write(next)){saveFailure();entryReady();return;}
 moments.list(state);for(const p of state.individuals)delete p.motion;
 last=performance.now();acc=0;scene.paused=tab!=='world'||!$('welcome').hidden;
 if(summary.seconds>60)notice('쉬는 동안 기운을 천천히 회복했어요.'+(summary.xp?' 성장 +'+summary.xp+' XP':''));
 update();enterFromWallpaper();
 if(!$('welcome').hidden&&$('welcome').classList.contains('w-launch'))startPrime();
}
function saveFailure(){carry.cancel();audio.pause();storageFailed=true;notice('저장 공간을 확인해 주세요. 기록을 지키기 위해 생활을 잠시 멈췄어요.');dialog('저장하지 못했어요','기존 저장은 유지돼요. 저장 공간을 확보한 뒤 다시 시도해 주세요.',[{label:'다시 저장',fn:()=>{if(write(state)){storageFailed=false;closeDialog();notice('기록을 저장했어요.');}}}]);}
function back(){if(gardenTransition)return true;if(scene.forestView){setForestView(false);return true;}if(forestSigns.back())return true;if(closeOverlap(true))return true;if(carry.session){carry.cancel();return true;}if(backAreaFriends())return true;if($('dialog-root').children.length){closeDialog();return true;}if(closeWorldTools(true))return true;if(scene.streamPreview?.cancel())return true;if(seasonShot){openAlbum(true);return true;}if(wallFrame){closeWallFrame();openSettings('wall');return true;}if(inspector?.clip){closeMoment();return true;}if(!todayPanel.hidden){closeToday(true);return true;}if(inspector){stopMotionPreview();renderAdmin();return true;}if(tab==='dex'&&dex==='neighbors'&&dexRegion){
 const open=$('page').querySelector('[data-neighbor-tile][aria-expanded=true]');
 if(open)toggleNeighbor(open);else backToRegions();
 return true;
}if(tab==='album'){backFromAlbum();return true;}if(adminOpen&&tab==='world'){adminOpen=false;renderAdmin();return true;}if(editor){if(fieldUI.active)fieldUI.back();else if(scene.brookDraft)cancelBrookEditor();else if(editorMode==='owned'&&ownedDetail&&!editorReturn)showOwnedList();else cancelEditorPlacement();return true;}if(restoreAreaCard())return true;if(selected||patchSelected){closeCard();if(tab==='detail')switchTab('friends');return true;}if(tab==='settings'&&settingsSection){settingsNavigate('');return true;}if(tab==='admin'){openSettings();return true;}if(tab!=='world'){switchTab('world');return true;}if(storySession){endStory();return true;}return false;}
window.RidleyApp={nativePause:pause,nativeResume,back,notice,offerImport,checkpointFinished,entryRevealed};
function puddleOnScreen(friend,pool){
 if(editor)return false;
 const camera=scene.camera,a=camera.screen(friend),b=camera.screen(pool);
 const top=scene.petSize(friend)*camera.scale*.60;
 const inside=(point,margin)=>point.x>=0&&point.x<=camera.vw&&point.y>=margin&&point.y<=camera.visibleHeight;
 return inside(a,top)&&inside(b,0);
}
scene.socialGestureOnScreen=(friend,position=friend)=>{
 const camera=scene.camera,point=camera.screen(position);
 const size=scene.petSize(friend)*camera.scale;
 const bottom=Math.min(camera.visibleHeight,scene.dialogueBottom());
 return point.x>size*.5&&point.x<camera.vw-size*.5&&point.y>size&&point.y<bottom-12;
};
function tick(now){requestAnimationFrame(tick);if(gardenTransition){last=now;return;}if(inspector){if(inspector.clip)updateMomentControls();else updateText($('admin-motion-status'),inspector.status());updateSunlight();last=now;return;}if(!ready||!foreground||storageFailed||!$('welcome').hidden){last=now;return;}const elapsed=(now-last)/1000;last=now;if(tab==='visit')drawVisit(now/1000);if(elapsed>5){F.pause(state,state.savedAt);nativeResume();return;}if(adminAdvanceStep()){adminOverlay(now);return;}acc=Math.min(24,acc+elapsed*(adminOn&&adminSpeed!==1?adminSpeed:storySession?1:forestRate));
 // If a frame falls behind, spread the remaining simulation ticks across frames.
 const start=performance.now();let steps=0;while(acc>=1&&(!steps||performance.now()-start<8)){acc--;steps++;const next=copyForTick(state);if(adminOn&&adminLock){next.weather.remaining=Math.max(next.weather.remaining||0,30);next.weather.strongSeconds=0;}   /* 1.2.11: a locked strong wind keeps blowing (the natural 90 s fade to 45 is skipped) */
 const guest=F.Recruitment.visible(state),guestEngaged=tab==='visit'||!!guest&&tab==='world'&&selected===guest.id&&!$('select-card').hidden&&!editor;
 const leafWatch=scene.dialogueEnabled()&&!scene.paused?scene.shoreWatch?.request(scene.phase,next.worldTick):null;
 const gestureOnScreen=scene.ready&&!scene.paused&&!adminOn&&scene.dialogueEnabled()?scene.socialGestureOnScreen:null;
 const sightings=pendingNeighborSightings?.state===state&&canRecordNeighborSightings()?pendingNeighborSightings:null;
 pendingNeighborSightings=null;
 // Leave enough of this second to show both looks before the next simulation tick.
 const shelfInviteOnScreen=acc<.2?gestureOnScreen:null;
 const watchingDecor=!adminOn&&worldReplayActive()&&(F.World.areaOpen(state,'lower')||F.World.areaOpen(state,'meadow'));
 const bambooView=watchingDecor?scene.camera.world(scene.vw/2,scene.camera.visibleHeight/2):null;
 const bambooObserved=watchingDecor?point=>{
  const q=scene.camera.screen(point);
  return q.x>=0&&q.x<=scene.vw&&q.y>=0&&q.y<scene.camera.visibleHeight;
 }:null;
 const entry=next.recruitment.visitor;
 const at=entry?.debut&&entry.journey.phase==='intro'&&scene.camera.screen(scene.display?.[entry.id]??entry.pet);
 const debutVisible=!!at&&tab==='world'&&!editor&&!adminOpen&&!scene.camera.overview&&
  at.x>=10&&at.x<=scene.vw-10&&at.y>=22&&at.y<=scene.camera.visibleHeight-12;
 const t0=performance.now();F.step(next,{visible:tab==='world',debutVisible,held:carry.held,shelterCarry:true,guestEngaged,puddleOnScreen,leafWatch,bambooView,bambooObserved,
  playerGreetingOnScreen:gestureOnScreen,shelfInviteOnScreen,neighborSightings:sightings?.ids,habitatSightings:sightings?.habitats,creekSightings:sightings?.creek,journalSightings:sightings?.journal.size?[...sightings.journal].map(([id,p])=>[id,{x:p.x,y:p.y}]):null,allowSquirrelSeeds:!editor});adminPerf.tick=adminPerf.tick*.8+(performance.now()-t0)*.2;
 if(carry.held){
  const friend=next.individuals.find(p=>p.id===carry.held);
  if((next.weather.wind>=60||friend?.B<20)&&!F.Objects.shelterNeed(next,friend)){
   carry.cancel();carry.suppressUntil=performance.now()+700;notice('더 안전한 곳으로 옮겨 가요.');
  }
 }
 const streamChange=F.World.streamClosed(state)!==F.World.streamClosed(next);
 const streamEvent=streamChange&&next.events.find(e=>e.type==='waterway'&&e.tick===next.worldTick);
 const decorReward=next.events.find(e=>['bamboo-decor-reward','meadow-decor-reward'].includes(e.type)&&e.tick===next.worldTick);
 const treePromoted=F.Trees.promotedNow(next),seedChanged=next.world.squirrelSeed?.buriedAt!==state.world.squirrelSeed?.buriedAt;
 lastSave++;const balanceChanged=F.Sunlight.balance(next)!==F.Sunlight.balance(state);const regionProgress=next.world.lake?.ready!==state.world.lake?.ready||next.world.creekActivityDays?.length!==state.world.creekActivityDays?.length||next.firstDay?.trail?.discovery?.grassRest!==state.firstDay?.trail?.discovery?.grassRest;
 const inventoryChanged=next.individuals.some((p,i)=>p.sporeStored!==state.individuals[i]?.sporeStored);
 const important=inventoryChanged||decorReward||regionProgress||streamChange||balanceChanged||treePromoted||seedChanged||F.PlaceMemories.updated(next)||next.events.some(e=>['transfer','object-upgrade','spore','sprout','independent','welcome','friendship','after-rain','rain-nutrition','gobi-watch','gobi-ant-aid','gobi-corona-aid','gobi-ant-harvest','gobi-corona-harvest','first-day','visitor','visitor-activity','visit-milestone','first-life-start','first-life-complete','favorite-place','visitor-ready','visitor-departed','visitor-return','elephan-shade-path','waiting-habitat','bundle-pickup','bundle-place','bundle-eat'].includes(e.type)&&e.tick===next.worldTick)||next.weather.afterRainPlayedAt!==state.weather.afterRainPlayedAt||next.weather.afterRainSharedAt!==state.weather.afterRainSharedAt||next.skills?.seen?.mendingSpider!==state.skills?.seen?.mendingSpider||JSON.stringify(next.discoveries)!==JSON.stringify(state.discoveries)||next.individuals.some((p,i)=>p.playerShelterHelp?.greetedAt===next.worldTick||JSON.stringify(p.carriedLeaf)!==JSON.stringify(state.individuals[i]?.carriedLeaf)||p.xp!==state.individuals[i].xp||p.skillDay?.last!==state.individuals[i].skillDay?.last||p.skillDay?.n!==state.individuals[i].skillDay?.n||p.skillDay?.d!==state.individuals[i].skillDay?.d||p.sporeSac!==state.individuals[i].sporeSac||JSON.stringify(p.first)!==JSON.stringify(state.individuals[i].first));if((lastSave>=5||important)&&!checkpoint(next)){saveFailure();break;}state=next;
 if(forestRate!==1&&ForestLife.afterStep(forestRate,state)===1){
  setForestRate(1);acc=0;if($('dialog-root').querySelector('.jr-speeds'))closeDialog();else if($('dialog-root').querySelector('.jr-rates'))journal.store();notice('밤이 되어 1배속으로 돌아왔어요.');
 }
 if(balanceChanged)journal.refreshMarket();
 if(inventoryChanged&&tab==='friends'&&(kin==='spores'||kin==='kin'))renderPage();
 if(decorReward)notice(decorReward.text);
 if(balanceChanged||treePromoted||important&&next.events.some(e=>e.tick===next.worldTick&&['sprout','welcome'].includes(e.type))){
  const panel=$('dialog-root').querySelector('.season-memory');
  if(panel)refreshShardPanel(panel);
 }
 for(const e of state.events)if(e.type==='welcome'&&e.sprouted&&e.tick===state.worldTick&&!sproutNames.includes(e.individual))sproutNames.push(e.individual);
 offerSproutName();
 if(streamEvent&&tab==='world'&&!editor&&!scene.streamPreview?.active&&
  scene.camera.world(0,scene.camera.visibleHeight).y>=F.World.REGIONS.south.y0)notice(streamEvent.text);
 if(sightings)saveObservationPhotos(state,sightings);
 if(!storySession&&(!adminOn||adminSpeed===1)){
  if(moments.sample(state,carry.held,leafReplayOnScreen(),worldReplayActive())&&lastSave&&!checkpoint(state)){
   saveFailure();break;
  }
 }else moments.discard();
 update();if(editor&&!placementChecking&&(treePromoted&&scene.layoutGrowth||balanceChanged&&(facilityDraft||Object.keys(scene.preview).length)||shopDraft?.error==='친구가 있는 자리를 비워주세요.'||facilityDraft&&facilityDraft.shelterBlocked!==F.Shelter.editBlocked(state,facilityDraft.id,facilityDraft.kind)||editorMode==='shop'&&facilityDraft?.placementError==='친구가 있는 자리를 비워주세요.'))renderEditor();}if(!steps)F.Shelter.warmSeats(state,4);   /* 1.3.191: 틱이 없는 프레임에 자리 후보를 마저 채운다(새 친구·성장·쉼터 이동 뒤에도) */
 adminFollowStep();advanceRegionReveal(now);adminOverlay(now);audio.sync(state,tab==='world'&&foreground&&$('welcome').hidden,scene.springVisible(),groveAudioMix());}
// 일반 실행만 자동 입장한다. 설정의 처음 화면으로 돌아왔을 때는 버튼으로 다시 들어간다.
let launchAt=0,launchPercent=0;
function showLaunch(percent){
 if(percent<=launchPercent)return;
 launchPercent=percent;
 const bar=$('welcome-progress');
 bar.setAttribute('aria-valuenow',String(percent));
 bar.style.setProperty('--done',percent+'%');
 $('welcome-percent').textContent=percent+'%';
 if(percent===95||percent===100)$('welcome-status').textContent=percent===100?'숲에 도착했어요':'첫 풍경을 그리고 있어요';
}
async function loadGarden(){
 // load()가 등록한 중복 없는 이미지 요청을 한 프레임에 한 번만 센다.
 const loading=scene.load(),images=scene.pendingImages,total=images?.size;
 let frame;
 function progress(){
  showLaunch(Math.floor(90*(total-images.size)/total));
  frame=requestAnimationFrame(progress);
 }
 if(total)progress();
 try{await loading;}finally{if(frame)cancelAnimationFrame(frame);}
 showLaunch(95);
}
const PRIME_IDLE=24,PRIME_TAP=80,PRIME_WAIT=8000;
let entering=0,priming=false;
function finishEnter(){
 entering=0;$('welcome').classList.remove('w-entering');
 const firstMorning=globalThis.ForestFirstMorning?.begin(state,scene.camera);
 if(!enterForest()){$('welcome').classList.remove('w-launch');welcomeStart();return;}
 scene.firstMorning=firstMorning;
 // primeStep은 마지막에 캔버스를 지운다. 메뉴만 한 프레임 보이지 않도록 이번 페인트에 숲도 그린다.
 if(scene.lastDrawn==null&&scene.ready&&scene.w){
  scene.draw(0);
  scene.lastDrawn=scene.last=performance.now();
 }
}
function requestEnter(){
 if(entering)return;
 if(ready&&!scene.primed)scene.primeStep(performance.now(),PRIME_TAP);
 if(ready&&scene.primed||storageFailed){finishEnter();return;}
 entering=performance.now();$('welcome').classList.add('w-entering');startPrime();
}
function startPrime(){if(priming||!ready)return;priming=true;requestAnimationFrame(primeLoop);}
function primeLoop(t){
 if($('welcome').hidden){priming=false;entering=0;return;}
 const launch=$('welcome').classList.contains('w-launch');
 if(launch&&(!foreground||document.hidden)){priming=false;return;}
 if(!scene.primed&&!document.hidden)scene.primeStep(t,entering?PRIME_TAP:PRIME_IDLE);
 const drawn=scene.primed||entering&&performance.now()-entering>PRIME_WAIT;
 if(drawn&&entering){priming=false;finishEnter();return;}
 // 첫 장을 준비한 뒤 100%를 그리는 한 프레임만 남긴다. 기존 미리 그리기 상한은 유지한다.
 if(launch&&(drawn||performance.now()-launchAt>PRIME_WAIT)){
  if(launchPercent===100){priming=false;finishEnter();return;}
  showLaunch(100);requestAnimationFrame(primeLoop);return;
 }
 // 1.3.191: 첫 장면이 준비되면 쉼터 자리 후보를 프레임마다 조금씩 채워 둔다(Shelter.warmSeats). 들어가기를 기다리게 하지는 않는다.
 if(drawn&&(document.hidden||F.Shelter.warmSeats(state,8))){priming=false;return;}
 requestAnimationFrame(primeLoop);
}
function enterForest(){if(!commit(s=>{s.started=true;if(s.offline)F.resume(s);}))return false;entering=0;$('welcome').classList.remove('w-entering','w-launch');$('welcome').hidden=true;globalThis.ForestWelcome?.stop();foreground=true;unlockWorldAudio();scene.paused=false;last=performance.now();acc=0;scene.measure();return true;}
function welcomeStart(){
 $('welcome').classList.toggle('still',!!state.settings.reducedMotion);
 $('welcome-when').textContent=$('season').textContent+' · '+CLOCK_PHASES[F.Environment.timeKey(state)][1]+' · '+$('weather').textContent;
 if($('welcome').classList.contains('w-launch')){launchAt=performance.now();return;}
 globalThis.ForestWelcome?.start({assets:scene.assets,reduced:!!state?.settings?.reducedMotion});}
function welcomeSkip(e){if(e.target.closest('#enter'))return;$('welcome').classList.remove('w-play');globalThis.ForestWelcome?.skip();}
function streamPreviewGarden(){
 const garden=F.create(Date.now(),18);garden.started=true;garden.worldTick=14475;
 garden.environment.tutorialDone=true;garden.recruitment.serial=1;
 garden.world.streamKits=0;garden.sunlight.balance=52;
 F.World.openLake(garden);F.Shelter.discoverSouth(garden);
 Object.assign(garden.weather,{kind:'sun',wind:8,remaining:240,intensity:0,transition:0});
 return garden;
}
function migratePreviewSave(saved){
 if(F.World.STREAM_PREVIEW&&saved.world&&!saved.world.waterway){
  try{
   const layout=JSON.parse(localStorage.getItem('forest-waterway-layout-preview-v1'));
   if(layout?.points)return F.migrate({...saved,world:{...saved.world,waterway:layout}});
  }catch{/* The main save remains available if an older detached layout cannot be loaded. */}
 }
 return F.migrate(saved);
}
async function boot(){try{const raw=rawRead();if(raw){const parsed=JSON.parse(raw);state=migratePreviewSave(parsed);/* 1.2.3: 목부작으로 쉬기 is gone from the screen, so a friend left mounted is brought back */for(const p of state.individuals)if(p.mounted)p.mounted=false;if((parsed.app!=='ForestOfSpace'||parsed.rules!==F.RULES)&&!archive(raw))throw Error('이전 기록을 백업하지 못했어요.');if(state.started){if(!state.offline)F.pause(state,state.savedAt);F.resume(state);}}else if(F.World.STREAM_PREVIEW){
  try{const previous=localStorage.getItem('forest-of-space-stream-preview-v4');state=migratePreviewSave(previous?JSON.parse(previous):streamPreviewGarden());}
  catch{state=streamPreviewGarden();notice('기존 미리보기 기록은 보관했어요. 새 물길 배치를 열었어요.');}
 }else state=F.firstGarden(Date.now(),{discovery:true});if(state.mode==='landscape')state.mode='game';
// Launch returns to the garden. A saved encounter can be reopened with its progress intact.
F.Recruitment.close(state);
F.valid(state);if(!write(state))throw Error('첫 저장을 완료하지 못했어요.');
 moments.list(state);
 scene.silentTick=state.worldTick;
 $('settings').innerHTML=icon('gear');$('settings').onclick=()=>{if(!storySession&&!inspector?.clip)openSettings();};$('nav').innerHTML=[['world','월드','world'],['friends','친구들','friends'],['dex','도감','book'],['decorate','꾸미기','leaf']].map(([key,name,ic])=>'<button data-tab="'+key+'" class="'+(key==='world'?'active':'')+'">'+icon(ic)+'<span>'+name+'</span></button>').join('');document.addEventListener('click',handle);
 $('forest-clock').onclick=()=>{
  if(inspector?.seasonPreview)return;
  dialog('숲의 시간',clockDetail(),[{label:'닫기',fn:closeDialog}]);
  $('dialog-root').querySelector('.dialog p').id='forest-clock-detail';
 };
 $('season').onclick=()=>{if(!state||inspector?.seasonPreview)return;const E=F.Environment,c=E.calendar(state),fx=E.seasonFx(state),daily={spring:'적게(×0.6)',summer:'조금 적게(×0.8)',autumn:'아주 많이(×2)',winter:'거의 안(×0.3)'}[c.id];
  const notes={spring:'새 잎이 돋는 철이에요. 친구들이 1.25배 빨리 자라고, 겨울을 난 개미와 톡토기가 일찍 돌아와요.',summer:'숲이 무성한 철이에요. 촉촉한 숲에는 장마와 폭풍이, 마른 숲에는 가뭄이 와요.',autumn:'낙엽이 쏟아지는 철이에요. 개미가 바쁘게 나르고 톡토기가 낙엽더미를 거름으로 바꿔요.',winter:'숲이 쉬는 철이에요. 개미는 둥지에서 겨울잠을 자고 해충은 새로 오지 않아요. 눈 위의 톡토기는 찾아와요. 친구들은 0.75배로 천천히 자라요.'}[c.id];
  dialog(c.name+' '+c.day+'일째 · '+c.year+'년',notes+' 기온 '+(fx.T>=0?'+':'')+Math.round(fx.T)+', 낙엽은 '+daily+' 떨어져요. 계절은 3일마다 바뀌어요.',[{label:'닫기',fn:closeDialog}]);};
 $('hint').onclick=followHint;
 $('enter').onclick=e=>{e.stopPropagation();requestEnter();};
 $('import-file').addEventListener('change',async e=>{const file=e.target.files[0];if(file)offerImport(await file.text());e.target.value='';});
 /* The title screen opens on every launch. Enter can be tapped while the artwork loads. */
 $('welcome').hidden=false;scene.paused=true;$('welcome').addEventListener('click',welcomeSkip);
 $('welcome').classList.toggle('still',!!state.settings.reducedMotion);
 targets();await loadGarden();ready=true;update();
 globalThis.ForestRegionalArt?.warmMap?.(scene);
 if(!foreground||document.hidden)pause();
 if(!enterFromWallpaper()&&!$('welcome').hidden){welcomeStart();startPrime();}
 requestAnimationFrame(tick);
 document.addEventListener('visibilitychange',()=>document.hidden?pause():nativeResume());window.addEventListener('pagehide',pause);window.addEventListener('pageshow',e=>{if(e.persisted)nativeResume();});
 }catch(e){entryReady();$('welcome').hidden=true;$('page').hidden=false;$('world').hidden=true;$('page').innerHTML='<h2>정원을 열지 못했어요</h2><p>원래 기록은 지우지 않았어요. 앱을 다시 열거나 안전 백업으로 복구해 주세요.</p><p class="save-error">'+escape(e.message)+'</p><button class="primary" id="retry">다시 열기</button><button class="secondary" id="recover">최근 안전 백업 복구</button>';$('retry').onclick=()=>location.reload();$('recover').onclick=()=>{try{const previous=archiveRead();if(!previous)throw Error('사용할 안전 백업이 없어요.');const candidate=F.migrate(JSON.parse(previous));if(!write(candidate))throw Error('저장하지 못했어요.');location.reload();}catch(error){notice(error.message);}};}
}
boot();
})();
