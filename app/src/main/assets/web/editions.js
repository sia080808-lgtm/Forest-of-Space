(function(root,build){
 if(typeof module==='object')module.exports=build(require('./heredity.js'),require('./environment.js'),require('./traits.js'));
 else root.ForestEditions=build(root.ForestHeredity,root.ForestEnvironment,root.ForestTraits);
})(globalThis,function(H,Env,Traits){
'use strict';
// Only a born edition is inherited. Older closet discoveries remain historical records.
const materials={
 black:['먹빛','161b1e','39423f'], snow:['설백색','dcded2','fff9e8'], blue:['남청색','1a3048','436382'],
 pink:['연분홍','c47c7e','efb4a7'], mist:['회백색','bcb3a2','eee3ca'], green:['짙은 초록','27503c','658054'],
 grey:['회청색','627878','a2b4ad'], jade:['비취색','236b60','77b39a'], red:['주홍색','993c2a','e68446'],
 ice:['청회색','7793a0','b1cdd3'], plum:['자주색','783047','b95465'], night:['남보라','262343','595380'],
 aqua:['청록색','235c64','76afa1'], grass:['풀빛','738046','b9c575']
};
const marks={
 silk:'색동 띠',gold:'금빛 잎맥',dark:'짙은 먹',red:'붉은 먹',half:'백색 조각반',dam:'옅은 먹 번짐',void:'한지 여백',blue:'푸른 농담',spots:'먹물 반점',ink:'검은 먹 번짐',petal:'백색 산반',wave:'은빛 물결',frost:'서리',ruby:'분홍 반점',stars:'별가루',glow:'오색 농담'
};
// Edition names describe a base pigment paired with a single mark.
const looks=Object.freeze({
 dam:['mist','dam'],cheong:['blue','blue'],nong:['black','dark'],bi:['grey','spots'],
 seol:['snow','ink'],geum:['black','gold'],hong:['black','red'],yeobaek:['green','void'],
 blossom:['pink','petal'],ripple:['jade','wave'],maple:['red','gold'],frost:['ice','frost'],
 half:['green','half'],ruby:['plum','ruby'],galaxy:['night','stars'],aurora:['aqua','glow'],
 whiteGold:['snow','gold'],blueGold:['blue','gold'],pinkGold:['pink','gold'],pied:['black','half'],saekdong:['snow','silk']
});
const catalog=Object.freeze({
 dam:['담묵','#b3a18d','#846f5e','모든 나무 2%'],
 cheong:['청묵','#40648f','#313b4f','수양버들 6%'],
 nong:['농묵','#393632','#5b5450','느티나무 3% · 짙은 초록 겉잎 부모가 있으면 5%'],
 bi:['비묵','#d5c6ae','#4d413b','비를 맞은 나무 3% · 일반 반엽이 드러난 부모가 있으면 5%'],
 seol:['설묵','#e3e2dc','#343132','겨울 4% · 눈을 맞은 나무 6%'],
 geum:['금묵','#d8ab4b','#272322','가을 느티나무 6% · 부모 중 레벨 9 이상이 있으면 9%'],
 hong:['홍묵','#bc4237','#372b2a','봄 산벚나무 5%'],
 yeobaek:['여백','#fcf5e8','#f9f0db','다른 수묵 일곱 가지 발견 후 5%'],
 blossom:['꽃비','#ed9898','#805345','봄 산벚나무 6%'],
 ripple:['물비늘','#55ab9b','#494245','여름 수양버들 6%'],
 maple:['단풍','#db702d','#854838','가을 느티나무 6%'],
 frost:['첫눈','#9cb2da','#49495b','겨울에 눈을 맞은 나무 6%'],
 half:['반달','#456239','#503529','맑은 밤을 보낸 나무와 반엽 기질 부모 5%'],
 ruby:['홍옥','#ce4e78','#542d34','산벚나무와 반엽 기질 부모 8%'],
 galaxy:['은하','#454978','#303049','맑은 밤을 보낸 나무 2% · 부모가 별똥별을 보면 다음 포자에 별도 15%'],
 aurora:['오로라','#a4cbbf','#654452','겨울 북쪽 숲길에서 맑은 깊은 밤을 보낸 나무 6%'],
 whiteGold:['백금빛','#e4daba','#ab7423','설묵 × 금묵 교배 35%'],
 blueGold:['청금빛','#273f5e','#efc679','청묵 × 금묵 교배 35%'],
 pinkGold:['분홍 금맥','#d99489','#ac7829','꽃비 × 금묵 교배 35%'],
 pied:['흑백 반엽','#23292b','#efe5c5','농묵 × 반달 교배 35%'],
 saekdong:['색동','#e8dfcb','#c94d49','동쪽 호수 무지개를 바라본 부모의 다음 포자 한 번에 20%']
});
const keys=Object.freeze(Object.keys(catalog));
const groups=Object.freeze([['수묵',keys.slice(0,8)],['사계절',keys.slice(8,12)],['희귀 반엽',keys.slice(12,16)],['교배',keys.slice(16,20)],['무지개',keys.slice(20)]]);
const validKey=k=>typeof k==='string'&&Object.hasOwn(catalog,k);
const known=s=>s.editions?.found??[];
const period=s=>Math.floor(Math.max(0,s.worldTick-(s.environment?.calendar?.start??0))/Env.SEASON_LEN);
function validate(s){
 const book=s.editions;
 if(book!==undefined&&(!book||!Array.isArray(book.found)||book.found.length>keys.length||
  !book.found.every(validKey)||new Set(book.found).size!==book.found.length||
  book.misses!==undefined&&(!Number.isInteger(book.misses)||book.misses<0||book.misses>3)||
  (book.season!==undefined&&(!Number.isSafeInteger(book.season)||book.season<0))))throw Error('빛깔 수첩을 확인해 주세요.');
 if(book?.shards!==undefined){
  const bag=book.shards;
  if(!bag||typeof bag!=='object'||Array.isArray(bag)||Object.entries(bag).some(([k,v])=>
   !Env.SEASONS.includes(k)||!Number.isSafeInteger(v)||v<0))throw Error('계절의 조각 수량을 확인해 주세요.');
 }
 if(book?.shardPeriod!==undefined&&(!Number.isSafeInteger(book.shardPeriod)||book.shardPeriod<1))
  throw Error('계절의 조각 지급 기록을 확인해 주세요.');
 if(book?.boost!==undefined&&book.boost!==true)throw Error('나무 관찰 기록을 확인해 주세요.');
 for(const t of s.world?.trees||[]){
  if(t.seasonMemory!==undefined&&!Env.SEASONS.includes(t.seasonMemory))
   throw Error('나무의 계절 기억을 확인해 주세요.');
  const record=t.coatWeather;
  if(record!==undefined&&(!record||typeof record!=='object'||Array.isArray(record)||
   Object.entries(record).some(([k,v])=>!['rain','snow','moon','north'].includes(k)||!Number.isSafeInteger(v)||v<0||v>s.worldTick)))
   throw Error('나무가 겪은 날씨를 확인해 주세요.');
 }
 if(s.departed!==undefined&&(!Array.isArray(s.departed)||s.departed.some(p=>!p||!p.sent||p.active||typeof p.id!=='string'||typeof p.name!=='string'||!Object.hasOwn(parts,p.species)||!H.valid(p.coat))))throw Error('떠난 친구 기록을 확인해 주세요.');
 for(const p of all(s)){
  if(p.rainbowSeen!==undefined&&(typeof p.rainbowSeen!=='string'||!/^rainbow:[0-9]{1,16}$/.test(p.rainbowSeen))||
     p.rainbowReady!==undefined&&(p.rainbowReady!==true||!p.rainbowSeen))throw Error('무지개 관찰 기록을 확인해 주세요.');
  if(p.meteorSeen!==undefined&&(typeof p.meteorSeen!=='string'||!/^meteor:[0-9]{1,16}$/.test(p.meteorSeen))||
     p.meteorReady!==undefined&&(p.meteorReady!==true||!p.meteorSeen))throw Error('별똥별 관찰 기록을 확인해 주세요.');
  if(p.patternSeed!==undefined&&(typeof p.patternSeed!=='string'||p.patternSeed.length>100))throw Error('잎 무늬를 확인해 주세요.');
  if(p.blades!==undefined&&(!Array.isArray(p.blades)||p.blades.length!==parts[p.species]?.length||
     !p.blades.every(n=>Number.isInteger(n)&&n>=0&&n<=100)||!p.blades.some(Boolean)))throw Error('잎 무늬를 확인해 주세요.');
  if(p.adminMade!==undefined&&p.adminMade!==true||p.favorite!==undefined&&p.favorite!==true)throw Error('친구 기록을 확인해 주세요.');
  for(const k of [p.edition,p.birthEdition]){
   if(k!==undefined&&(!validKey(k)||!p.adminMade&&!known(s).includes(k)))throw Error('친구의 특별한 빛깔을 확인해 주세요.');
  }
 }
}
// Spores ripen in daylight. Remember exposure on the actual mature tree, never
// the preview clock, a tree in storage or a different tree on the same map.
function rememberWeather(s,Trees,World){
 if(!s.world?.trees?.length||s.previewTime)return;
 // The admin clock can rewind even during a weather transition. Invalidate
 // only the exposures in the abandoned future, including on stored trees.
 for(const t of s.world.trees){
  const log=t.coatWeather;
  if(log)for(const key in log)if(log[key]>s.worldTick)delete log[key];
 }
 if(s.weather.transition>0)return;
 const kind=s.weather.kind,time=Env.timeKey(s);
 const moon=kind==='sun'&&(time==='night'||time==='deep');
 if(!moon&&kind!=='rain'&&kind!=='snow')return;
 const winter=Env.season(s)==='winter';
 if(kind==='snow'&&!winter)return;
 for(const t of s.world.trees){
  if(t.stored||Trees.stage(t)!==2)continue;
  const log=t.coatWeather??={};
  log[moon?'moon':kind]=s.worldTick;
  if(moon&&winter&&time==='deep'&&World.regionAt(s,t)==='north')log.north=s.worldTick;
 }
}
function exposure(s,t,north){
 const recent=k=>{const tick=t?.coatWeather?.[k];return Number.isSafeInteger(tick)&&tick<=s.worldTick&&s.worldTick-tick<Env.DAY_SECONDS;};
 return {rain:recent('rain'),snow:recent('snow'),moon:recent('moon'),north:!!north&&recent('north')};
}
const crosses=Object.freeze([['seol','geum','whiteGold'],['cheong','geum','blueGold'],['blossom','geum','pinkGold'],['nong','half','pied']]);
// Percentages within the environmental draw. All eligible intervals are
// disjoint, including when observation doubles them.
function chances({season,tree,green,elder,vari,carrier,found=[],rain,snow,moon,north}){
 const w={dam:2};
 if(keys.slice(0,7).every(k=>found.includes(k)))w.yeobaek=5;
 if(tree==='willow')w.cheong=6;
 if(tree==='zelkova')w.nong=green?5:3;
 if(rain)w.bi=vari?5:3;
 if(moon){w.galaxy=2;if(vari||carrier)w.half=5;}
 if(season==='winter'){
  w.seol=snow?6:4;
  if(snow)w.frost=6;
  if(moon&&north)w.aurora=6;
 }
 if(tree==='cherry'&&(vari||carrier))w.ruby=8;
 if(season==='autumn'&&tree==='zelkova'){w.geum=elder?9:6;w.maple=6;}
 if(season==='spring'&&tree==='cherry'){w.hong=5;w.blossom=6;}
 if(season==='summer'&&tree==='willow')w.ripple=6;
 return w;
}
// Reserve exact combinations and witnessed events first. The remainder can
// inherit either parent's original look, then enter the environmental draw.
function forecast(input){
 const family=(input.family||[]).filter(k=>keys.includes(k));
 const match=family.length===2&&crosses.find(([a,b])=>family.includes(a)&&family.includes(b));
 const direct={},inherited={},environment={},total={};
 if(match)direct[match[2]]=35;
 if(input.rainbow)direct.saekdong=20;
 if(input.meteor)direct.galaxy=15;
 const odds=family.length===2?(family[0]===family[1]?40:25):family.length*10;
 const remaining=100-Object.values(direct).reduce((n,v)=>n+v,0);
 for(const k of family)inherited[k]=(inherited[k]||0)+remaining*odds/100/family.length;
 const rates=chances(input);
 for(const [k,v] of Object.entries(rates)){
  if(input.boost)rates[k]=v*2;
  environment[k]=rates[k]*remaining*(100-odds)/10000;
 }
 for(const group of [direct,inherited,environment])
  for(const [k,v] of Object.entries(group))total[k]=(total[k]||0)+v;
 return {direct,inherited,environment,total,rates};
}
function plan(s,tree,parents,sky={},source){
 const pool=parents.filter(p=>!p.adminMade);
 return forecast({...sky,tree,season:source?.seasonMemory??Env.season(s),found:known(s),boost:!!(source?.seasonMemory||s.editions?.boost),
  family:pool.map(p=>p.birthEdition).filter(validKey),
  vari:pool.some(p=>p.coat?.vari==='speckle'),carrier:pool.some(p=>p.coat?.vari==='carrier'),
  green:pool.some(p=>p.coat?.leaf?.[0]==='deep'),elder:pool.some(p=>Traits.level(p.xp)>=9),
  rainbow:pool.some(p=>p.rainbowReady),meteor:pool.some(p=>p.meteorReady)});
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
// Fix the appearance on arrival, before the first animation and any later recalls.
function welcome(p,salt){
 const id=p.id+'|'+salt;
 p.coat=H.founder(id,p.species);
 if(p.coat.vari==='speckle'){
  const slots=parts[p.species],chosen=Math.floor(H.roll(id,'first-blade')*slots.length);
  p.blades=slots.map((_,i)=>i===chosen?10+Math.floor(31*H.roll(id,'first-size')):0);
 }
}
function watchRainbow(p,eventId){
 if(p.adminMade||p.rainbowSeen===eventId)return;
 p.rainbowSeen=eventId;
 p.rainbowReady=true;
}
function watchMeteor(p,eventId){
 if(p.adminMade||p.meteorSeen===eventId)return;
 p.meteorSeen=eventId;p.meteorReady=true;
}
function migrate(s){
 if(s.editions){validate(s);delete s.editions.misses;}
 for(const p of s.individuals){
  delete p.edition;
  if((p.birthEdition||p.coat?.vari==='speckle')&&!p.blades)p.blades=expression(p.species,p.id+'|'+s.deviceId);
 }
}
function birth(s,child,parent,mate,tree,sky,source){
 const id=child.id+'|'+s.deviceId+'|birth',parents=[parent,mate].filter(Boolean);
 // A tree can move or be stored. Consume its memory only on actual
 // germination, including a direct cross, event or ordinary outcome.
 const {total}=plan(s,tree,parents,sky,source);
 if(source?.seasonMemory)delete source.seasonMemory;
 if(s.editions)delete s.editions.boost;
 for(const p of parents){delete p.rainbowReady;delete p.meteorReady;}
 let roll=H.roll(id,'edition')*100,key=null;
 for(const [k,rate] of Object.entries(total)){
  if(roll<rate){key=k;break;}
  roll-=rate;
 }
 if(key||child.coat?.vari==='speckle')child.blades=expression(child.species,id);
 if(!key)return [];
 child.birthEdition=key;
 // One visible mark. Preserve the speckle gene without painting a second pattern.
 if(child.coat?.vari==='speckle')child.coat.vari='carrier';
 const first=!all(s).some(p=>p.species===child.species&&!p.adminMade&&p.birthEdition===key);
 const b=init(s);
 if(!b.found.includes(key))b.found.push(key);
 return first?[key]:[];
}
// One shard for the season just completed, even without a tree. Only the live
// calendar boundary calls this. Restoring a save or previewing a season pays nothing.
function collectShard(s){
 const n=period(s),cal=Env.calendar(s);
 if(s.previewTime||!n||cal.into!==0||n<=(s.editions?.shardPeriod??0))return;
 const book=init(s);
 book.shardPeriod=n;
 const bag=book.shards??={};
 bag[cal.prev]=(bag[cal.prev]??0)+1;
 return cal.prev;
}
function shardCount(s,season){
 return Env.SEASONS.includes(season)?s.editions?.shards?.[season]??0:0;
}
function observation(s,Trees){
 const mature=Trees.active(s).filter(t=>Trees.stage(t)===2);
 const choices=mature.filter(t=>!t.seasonMemory);
 const reason=s.editions?.boost?'이전 관찰 효과가 남아 있어요. 다음 포자 한 번의 환경 발현 확률이 2배예요.':
  !mature.length?'숲에 다 자란 나무가 있어야 쓸 수 있어요.':
  !choices.length?'다 자란 나무들이 이미 계절을 기억하고 있어요.':'';
 return {reason,choices};
}
function useShard(s,Trees,id,season){
 if(!shardCount(s,season))throw Error('보유한 계절의 조각을 골라 주세요.');
 const {reason,choices}=observation(s,Trees);
 if(reason)throw Error(reason);
 const tree=choices.find(t=>t.id===id);
 if(!tree)throw Error('아직 계절을 기억하지 않은 성목을 골라 주세요.');
 s.editions.shards[season]--;
 tree.seasonMemory=season;
}
return Object.freeze({catalog,groups,keys,parts,looks,materials,marks,crosses,chances,forecast,plan,rememberWeather,exposure,watchMeteor,welcome,watchRainbow,validKey,known,all,migrate,validate,expression,birth,period,collectShard,shardCount,observation,useShard});
});
