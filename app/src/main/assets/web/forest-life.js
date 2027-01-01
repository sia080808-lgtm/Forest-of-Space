/* One live garden, up to three parked snapshots. The live save owns the directory.
   A snapshot left behind by an interrupted switch never becomes authoritative. */
(function(root,build){
 if(typeof module==='object')module.exports=build(require('./engine.js'));
 else root.ForestLife=build(root.Forest);
})(globalThis,function(F){
'use strict';
const starters=['ridley','bonbon','dico'],max=4;
const index=s=>s.forestBook?.active??0;
function summary(s,name){
 const c=F.Environment.calendar(s);
 return {name,season:c.name,day:c.day,count:s.individuals.length,species:s.individuals[0].species};
}
function directory(s){
 const book=s.forestBook;
 if(!book)return {active:0,slots:[summary(s,'여백의 숲')]};
 const {active,slots}=book;
 if(!Number.isInteger(active)||!Array.isArray(slots)||active<0||active>=slots.length||slots.length>max||
    slots.some(r=>!r||typeof r.name!=='string'||!r.name.trim()||r.name.length>12||
       !F.Recruitment.ids.includes(r.species)||!Number.isInteger(r.count)||!Number.isInteger(r.day)||
       !Object.values(F.Environment.SEASON_NAMES).includes(r.season)))throw Error('숲 목록을 확인할 수 없어요. 현재 숲을 유지해요.');
 const copy=slots.slice();
 copy[active]=summary(s,slots[active].name);
 return {active,slots:copy};
}
function transferCredits(current,next){
 // A parked slot, restart or imported backup must never restore a past balance.
 delete next.testForestCredits;
 if(current.testForestCredits!==undefined)next.testForestCredits=current.testForestCredits;
}
function preserveBook(current,next){
 transferCredits(current,next);
 // Restart and import can replace a garden, never another device's slot directory.
 if(current.forestBook)next.forestBook=F.clone(current.forestBook);
 else delete next.forestBook;
 return next;
}
// Split the switch at durable boundaries so the app can paint progress and
// cancel on Android pause before the only write that changes the active slot.
function prepareGarden(current,to,io,options,now=Date.now()){
 const {active,slots}=directory(current);
 if(to===active)return null;
 if(!Number.isInteger(to)||to<0||to>=max||to>slots.length||current.offline)throw Error('지금은 숲을 옮길 수 없어요.');
 let next;
 if(to===slots.length){
  const name=options?.name?.trim(),species=options?.species;
  if(!name||name.length>8||/[\x00-\x1f]/.test(name)||slots.some(r=>r.name===name))throw Error('다른 숲과 겹치지 않는 이름을 8자 안으로 지어 주세요.');
  const tutorial=options.tutorial===true;
  if(!tutorial&&!starters.includes(species))throw Error('첫 친구를 골라 주세요.');
  // Discovery uses the same Ridley and two-stone opening as the first garden.
  next=F.firstGarden(now,{discovery:tutorial});
  next.started=true;
  next.settings=F.clone(current.settings);
  if(!tutorial){
   const pet=next.individuals[0];
   pet.species=species;
   pet.name=F.Recruitment.names[F.Recruitment.ids.indexOf(species)];
   // Do not offer the legacy Ridley photo or moss prompts on a quick start.
   next.firstDay.followShown=next.firstDay.sunlightShown=true;
  }
  slots.push(summary(next,name));
 }else{
  const raw=io.read(to);
  if(!raw)throw Error('이 숲을 읽지 못했어요. 지금 숲을 그대로 유지해요.');
  const saved=JSON.parse(raw);
  if(index(saved)!==to||saved.offline||!saved.started)throw Error('숲의 저장 위치를 확인할 수 없어요.');
  next=F.migrate(saved,now);
  // Parked time earns neither offline rest nor XP.
  next.savedAt=now;
 }
 transferCredits(current,next);
 next.forestBook={active:to,slots};
 F.valid(next);
 const leaving={...current,savedAt:now,forestBook:{active,slots:slots.slice(0,current.forestBook?.slots.length??1)}};
 delete leaving.testForestCredits;
 return {active,leaving,next};
}
function parkGarden({active,leaving},io){
 if(!io.park(active,JSON.stringify(leaving)))throw Error('현재 숲을 보관하지 못했어요. 저장 공간을 확인해 주세요.');
}
function activateGarden({next},io){
 if(!io.write(next))throw Error('새 기록을 저장하지 못해 현재 숲을 유지해요.');
 return next;
}
function switchGarden(current,to,io,options,now){
 const plan=prepareGarden(current,to,io,options,now);
 if(!plan)return current;
 parkGarden(plan,io);
 return activateGarden(plan,io);
}
const canSow=(t,p)=>F.Trees.stage(t)>=2&&F.Trees.fitsPerch(t.id,p);
function sprout(s,id,treeId){
 const p=s.individuals.find(q=>q.id===id);
 if(!p?.sporeStored)throw Error('이미 틔웠거나 보관 중인 포자가 없어요.');
 if(treeId){
  const t=F.Trees.active(s).find(t=>t.id===treeId);
  if(!t||!canSow(t,p))throw Error('이 친구에게 맞는 나무를 다시 골라 주세요.');
  p.sporeOrigin={...p.sporeOrigin,tree:t.id};
 }
 return F.Recruitment.germinate(s,id,F.personality,F.event,{Trees:F.Trees,Obj:F.Objects,Social:F.Social});
}
function afterStep(rate,s){
 return rate!==1&&s.settings.slowAtNight!==false&&F.Environment.dayTime(s)===F.Environment.TIME_START.night?1:rate;
}
return {starters,max,index,directory,preserveBook,prepareGarden,parkGarden,activateGarden,switchGarden,sprout,canSow,afterStep};
});
