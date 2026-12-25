(function(root,build){
 if(typeof module==='object')module.exports=build(require('./heredity.js'),require('./environment.js'),require('./traits.js'));
 else root.ForestEditions=build(root.ForestHeredity,root.ForestEnvironment,root.ForestTraits);
})(globalThis,function(H,Env,Traits){
'use strict';
// Only a born edition is inherited. Older closet discoveries remain historical records.
const catalog=Object.freeze({
 dam:['담묵','#b3a18d','#846f5e','모든 나무'],
 cheong:['청묵','#40648f','#313b4f','수양버들'],
 nong:['농묵','#393632','#5b5450','느티나무 · 짙은 초록 부모가 있으면 더 자주'],
 bi:['비묵','#d5c6ae','#4d413b','비 오는 날 또는 반엽이 있는 숲'],
 seol:['설묵','#e3e2dc','#343132','겨울 · 눈이 오면 더 자주'],
 geum:['금묵','#d8ab4b','#272322','가을 느티나무 · 레벨 9 이상이면 더 자주'],
 hong:['홍묵','#bc4237','#372b2a','봄 산벚나무'],
 yeobaek:['여백','#fcf5e8','#f9f0db','다른 수묵 일곱 가지를 모은 뒤 모든 나무'],
 blossom:['꽃비','#ed9898','#805345','봄 산벚나무'],
 ripple:['물비늘','#55ab9b','#494245','여름 수양버들'],
 maple:['단풍','#db702d','#854838','가을 느티나무'],
 frost:['첫눈','#9cb2da','#49495b','겨울 모든 나무'],
 half:['반달','#456239','#503529','모든 나무 · 반엽 친구가 있으면 더 자주'],
 ruby:['홍옥','#ce4e78','#542d34','산벚나무 또는 반엽이 있는 숲'],
 galaxy:['은하','#454978','#303049','모든 나무 · 밤이면 더 자주'],
 aurora:['오로라','#a4cbbf','#654452','반달·홍옥·은하를 모은 뒤 모든 나무']
});
const keys=Object.freeze(Object.keys(catalog));
const groups=Object.freeze([['수묵',keys.slice(0,8)],['사계절',keys.slice(8,12)],['희귀 반엽',keys.slice(12)]]);
const validKey=k=>typeof k==='string'&&Object.hasOwn(catalog,k);
const known=s=>s.editions?.found??[];
const period=s=>Math.floor(Math.max(0,s.worldTick-(s.environment?.calendar?.start??0))/Env.SEASON_LEN);
function validate(s){
 const book=s.editions;
 if(book!==undefined&&(!book||!Array.isArray(book.found)||book.found.length>keys.length||
  !book.found.every(validKey)||new Set(book.found).size!==book.found.length||
  book.misses!==undefined&&(!Number.isInteger(book.misses)||book.misses<0||book.misses>3)||
  (book.season!==undefined&&(!Number.isSafeInteger(book.season)||book.season<0))))throw Error('빛깔 수첩을 확인해 주세요.');
 if(book?.boost!==undefined&&book.boost!==true)throw Error('나무 관찰 기록을 확인해 주세요.');
 if(s.departed!==undefined&&(!Array.isArray(s.departed)||s.departed.some(p=>!p||!p.sent||p.active||typeof p.id!=='string'||typeof p.name!=='string'||!Object.hasOwn(parts,p.species)||!H.valid(p.coat))))throw Error('떠난 친구 기록을 확인해 주세요.');
 for(const p of all(s)){
  if(p.patternSeed!==undefined&&(typeof p.patternSeed!=='string'||p.patternSeed.length>100))throw Error('잎 무늬를 확인해 주세요.');
  if(p.blades!==undefined&&(!Array.isArray(p.blades)||p.blades.length!==parts[p.species]?.length||
     !p.blades.every(n=>Number.isInteger(n)&&n>=0&&n<=100)||!p.blades.some(Boolean)))throw Error('잎 무늬를 확인해 주세요.');
  if(p.adminMade!==undefined&&p.adminMade!==true||p.favorite!==undefined&&p.favorite!==true)throw Error('친구 기록을 확인해 주세요.');
  for(const k of [p.edition,p.birthEdition]){
   if(k!==undefined&&(!validKey(k)||!p.adminMade&&!known(s).includes(k)))throw Error('친구의 특별한 빛깔을 확인해 주세요.');
  }
 }
}
function choices(s,trees,parents){
 const season=Env.season(s),weather=s.weather?.kind,found=known(s);
 const pool=parents||s.individuals.filter(p=>p.active&&!p.sprout);
 const cherry=trees.includes('cherry'),willow=trees.includes('willow'),zelkova=trees.includes('zelkova');
 const vari=pool.some(p=>p.coat?.vari==='speckle'),green=pool.some(p=>p.coat?.leaf?.[0]==='deep');
 const elder=pool.some(p=>Traits.level(p.xp)>=9);
 const night=['night','deep'].includes(Env.timeKey(s));
 const w={dam:7,half:vari?9:3,galaxy:night?4:1};
 if(keys.slice(0,7).every(k=>found.includes(k)))w.yeobaek=5;
 if(willow)w.cheong=8;
 if(zelkova)w.nong=green?9:4;
 if(weather==='rain'||vari)w.bi=weather==='rain'&&vari?12:6;
 if(season==='winter'){w.seol=weather==='snow'?12:5;w.frost=9;}
 if(cherry||vari)w.ruby=vari?5:2;
 if(season==='autumn'&&zelkova){w.geum=elder?10:4;w.maple=9;}
 if(season==='spring'&&cherry){w.hong=5;w.blossom=9;}
 if(season==='summer'&&willow)w.ripple=11;
 if(['half','ruby','galaxy'].every(k=>found.includes(k)))w.aurora=2;
 return Object.entries(w);
}
function select(entries,id){
 let t=H.roll(id,'choice')*entries.reduce((n,e)=>n+e[1],0);
 for(const [key,weight] of entries)if((t-=weight)<0)return key;
 return entries.at(-1)?.[0];
}
const parts=Object.freeze({
 ridley:['뒤 갈래','앞잎','오른쪽 새잎'],bonbon:['왼쪽 잎','오른쪽 잎','앞잎'],
 neolbi:['뒷잎','앞잎'],bosong:['왼쪽 잎','오른쪽 잎','앞잎'],
 jureong:['왼쪽 잎','가운데 잎','오른쪽 잎'],duri:['왼쪽 잎','가운데 잎','오른쪽 잎'],
 superbum:['윗잎','왼쪽 잎','오른쪽 잎'],maria:['왼쪽 윗잎','오른쪽 윗잎','왼쪽 앞잎','오른쪽 앞잎'],
 dico:['왼쪽 잎','오른쪽 잎','아랫잎'],madi:['뒷잎','앞잎']
});
// Percent of the blade area reached from the tip. Full coverage is one
// distinct outcome so even a two-blade silhouette has just a 2% full roll.
function expression(species,id){
 const order=parts[species].map((_,i)=>i);
 for(let i=order.length-1;i>0;i--){
  const j=Math.floor(H.roll(id,'blade'+i+'|shuffle')*(i+1));
  [order[i],order[j]]=[order[j],order[i]];
 }
 const q=H.roll(id,'extent'),n=q<.75?1:q>=.98?order.length:order.length===4&&q>=.95?3:2;
 const full=q>=.98||q>=.45&&q<.75||q>=.9&&order.length>2;
 return order.map((_,i)=>order.indexOf(i)>=n?0:full?100:35+Math.floor(H.roll(id,'length'+i+'|extent')*48));
}
const init=s=>s.editions??={found:[]};
const all=s=>s.departed?.length?[...s.individuals,...s.departed]:s.individuals;
function migrate(s){
 if(s.editions){validate(s);delete s.editions.misses;}
 for(const p of s.individuals){
  delete p.edition;
  if((p.birthEdition||p.coat?.vari==='speckle')&&!p.blades)p.blades=expression(p.species,p.id+'|'+s.deviceId);
 }
}
function birth(s,child,parent,mate,tree){
 const id=child.id+'|'+s.deviceId+'|birth',parents=[parent,mate].filter(Boolean);
 const family=parents.filter(p=>!p.adminMade).map(p=>p.birthEdition).filter(validKey);
 const odds=family.length===2?(family[0]===family[1] ? .4 : .25):family.length*.1;
 const boost=s.editions?.boost?2:1;
 if(s.editions)delete s.editions.boost;
 let key=family.length&&H.roll(id,'line')<odds?family[Math.floor(H.roll(id,'parent')*family.length)]:null;
 if(!key){
  const q=H.roll(id,'edition')/boost;
  const group=q<.005?0:q<.030?1:q<.040?2:-1;
  if(group!==-1){
   const entries=choices(s,[tree],[...parents,child]).filter(([k])=>groups[group][1].includes(k));
   if(entries.length)key=select(entries,id);
  }
 }
 if(key||child.coat?.vari==='speckle')child.blades=expression(child.species,id);
 if(!key)return [];
 child.birthEdition=key;
 const first=!all(s).some(p=>p.species===child.species&&!p.adminMade&&p.birthEdition===key);
 const b=init(s);
 if(!b.found.includes(key))b.found.push(key);
 return first?[key]:[];
}
function observation(s,Trees){
 const reason=s.editions?.boost?'다음 포자가 자랄 때 관찰한 빛이 깃들어요.':
  s.editions?.season===period(s)?'다음 계절에 다시 관찰할 수 있어요.':
  !Trees.active(s).some(t=>Trees.stage(t)===2)?'다 자란 나무가 있어야 관찰할 수 있어요.':'';
 return {reason};
}
function observe(s,Trees){
 const {reason}=observation(s,Trees);
 if(reason)throw Error(reason);
 const b=init(s);b.season=period(s);b.boost=true;
}
return Object.freeze({catalog,groups,keys,parts,validKey,known,all,migrate,validate,expression,birth,observation,observe});
});
