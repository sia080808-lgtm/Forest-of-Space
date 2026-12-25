(function(root,build){
 if(typeof module==='object')module.exports=build(require('./heredity.js'),require('./environment.js'),require('./traits.js'));
 else root.ForestEditions=build(root.ForestHeredity,root.ForestEnvironment,root.ForestTraits);
})(globalThis,function(H,Env,Traits){
'use strict';
// A born edition is immutable. Wearing a discovery never changes either parent's genes.
const catalog=Object.freeze({
 dam:['담묵','#b3a18d','#846f5e','모든 나무'],
 cheong:['청묵','#40648f','#313b4f','수양버들'],
 nong:['농묵','#393632','#5b5450','느티나무 · 짙은 초록 부모가 있으면 더 자주'],
 bi:['비묵','#d5c6ae','#4d413b','비 오는 날 또는 반엽이 있는 숲'],
 seol:['설묵','#e3e2dc','#343132','겨울 · 눈이 오면 더 자주'],
 geum:['금묵','#d8ab4b','#272322','가을 느티나무 · 레벨 9 이상이면 더 자주'],
 hong:['홍묵','#bc4237','#372b2a','봄 산벚나무'],
 yeobaek:['여백','#fcf5e8','#f9f0db','다른 수묵 일곱 가지를 모으면 함께 발견'],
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
  !Number.isInteger(book.misses)||book.misses<0||book.misses>3||
  (book.season!==undefined&&(!Number.isSafeInteger(book.season)||book.season<0))))throw Error('빛깔 수첩을 확인해 주세요.');
 for(const p of s.individuals)for(const k of [p.edition,p.birthEdition]){
  if(k!==undefined&&(!validKey(k)||!known(s).includes(k)))throw Error('친구의 특별한 빛깔을 확인해 주세요.');
 }
}
function wear(s,id,key){
 const p=s.individuals.find(q=>q.id===id&&!q.sprout);
 if(!p||key!==null&&!known(s).includes(key))throw Error('먼저 이 빛깔을 발견해 주세요.');
 if(key===null)delete p.edition;else p.edition=key;
}
function choices(s,trees,parents){
 const season=Env.season(s),weather=s.weather?.kind,found=known(s);
 const pool=parents||s.individuals.filter(p=>p.active&&!p.sprout);
 const cherry=trees.includes('cherry'),willow=trees.includes('willow'),zelkova=trees.includes('zelkova');
 const vari=pool.some(p=>p.coat?.vari==='speckle'),green=pool.some(p=>p.coat?.leaf?.[0]==='deep');
 const elder=pool.some(p=>Traits.level(p.xp)>=9);
 const night=['night','deep'].includes(Env.timeKey(s));
 const w={dam:7,half:vari?9:3,galaxy:night?4:1};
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
const init=s=>s.editions??={found:[],misses:0};
function record(s,key){
 const b=init(s),newly=[];
 if(!b.found.includes(key)){b.found.push(key);newly.push(key);}
 if(keys.slice(0,7).every(k=>b.found.includes(k))&&!b.found.includes('yeobaek')){
  b.found.push('yeobaek');newly.push('yeobaek');
 }
 return newly;
}
function birth(s,child,parent,mate,tree){
 const id=child.id+'|'+s.deviceId+'|birth',b=init(s),parents=[parent,mate].filter(Boolean);
 const family=parents.map(p=>p.birthEdition).filter(k=>keys.slice(0,7).includes(k));
 const odds=family.length===2 ? (family[0]===family[1] ? .4 : .25) : family.length*.1;
 let key=family.length&&H.roll(id,'line')<odds?family[Math.floor(H.roll(id,'parent')*family.length)]:null;
 if(!key){
  const entries=choices(s,[tree],[...parents,child]),fresh=entries.filter(([k])=>!b.found.includes(k));
  if(H.roll(id,'edition')<.25+.25*b.misses)key=select(fresh.length?fresh:entries,id);
 }
 if(!key){b.misses++;return [];}
 b.misses=0;child.birthEdition=child.edition=key;
 return record(s,key);
}
// One observation per forest season, even when no more births fit. No clock or gameplay RNG.
function observation(s,Trees){
 const trees=Trees.active(s).filter(t=>Trees.stage(t)===2).map(t=>Trees.kind(t.id));
 const fresh=trees.length?choices(s,trees).filter(([k])=>!known(s).includes(k)):[];
 const reason=known(s).length===keys.length?'모든 특별한 빛깔을 찾았어요.':
  s.editions?.season===period(s)?'다음 계절에 다시 관찰할 수 있어요.':
  !trees.length?'다 자란 나무가 있어야 관찰할 수 있어요.':
  !fresh.length?'다른 계절이나 날씨, 나무에서 찾아보세요.':'';
 return {fresh,reason};
}
function observe(s,Trees){
 const {fresh,reason}=observation(s,Trees);
 if(reason)throw Error(reason);
 const season=period(s),key=select(fresh,s.deviceId+'|season|'+season);
 init(s).season=season;
 return record(s,key);
}
return Object.freeze({catalog,groups,keys,validKey,known,validate,birth,wear,observation,observe});
});
