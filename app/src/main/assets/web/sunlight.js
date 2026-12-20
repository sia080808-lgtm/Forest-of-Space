(function(root,factory){
 const api=factory();
 if(typeof module==='object')module.exports=api;
 else root.ForestSunlight=api;
})(globalThis,function(){
 'use strict';

 const rates=[4,3,2,1];
 const light={good:4,near:2,strong:1};
 const unitsPerCoin=12*16;
 const maxBalance=999999;
 const prices=Object.freeze({
  moss:8, shade:10, rock:12, crevice:12, litter:12, spring:16,
  'stone-shelf':14, 'stream-kit':12, 'stream-crossing':14,
  'creek-moss-log':10, 'creek-riffle-stone':12, 'creek-bank-seat':7, 'creek-touch-me-not':8, 'creek-watermilfoil':8, zelkova:16, willow:20, cherry:18, reed:14, 'bamboo-fern':2, silvergrass:12, shelter:20, expansion:16
 });

 function init(s){
  if(s.sunlight===undefined)s.sunlight={balance:0,units:0};
  return s;
 }

 function balance(s){return s.sunlight?.balance??0;}

 function validate(s){
  if(s.sunlight===undefined)return;
  const w=s.sunlight;
  const integer=(n,max)=>Number.isSafeInteger(n)&&n>=0&&n<=max;
  // Earlier review saves can still contain unused fractions of a unit.
  if(!w||!integer(w.balance,maxBalance)||!integer(w.units,unitsPerCoin-1)||
     w.quarters!==undefined&&!integer(w.quarters,3))
   throw Error('햇볕 기록을 확인해 주세요.');
  if(w.gain!==undefined&&(!w.gain||!integer(w.gain.tick,s.worldTick)||
     !integer(w.gain.amount,1)||!w.gain.amount||!s.individuals.some(p=>p.id===w.gain.id)))
   throw Error('햇볕 획득 기록을 확인해 주세요.');
 }

 function shortfall(s,cost){return Math.max(0,cost-balance(s));}

 function status(s,cost){
  const missing=shortfall(s,cost);
  return missing?'햇볕이 '+missing.toLocaleString('ko-KR')+' 더 필요해요.':'';
 }

 function spend(s,cost){
  if(!cost)return;
  const error=status(s,cost);
  if(error)throw Error(error);
  s.sunlight.balance-=cost;
 }

 function award(s,amount){
  init(s);
  const added=Math.min(amount,maxBalance-s.sunlight.balance);
  s.sunlight.balance+=added;
  return added;
 }

 function earn(s,contributors,visible=true){
  init(s);
  const w=s.sunlight;
  if(!contributors.length||w.balance>=maxBalance)return;
  let source=null;
  contributors.sort((a,b)=>light[b.grade]-light[a.grade]);
  for(let i=0;i<Math.min(rates.length,contributors.length);i++){
   const {id,grade}=contributors[i];
   w.units+=light[grade]*rates[i];
   if(w.units>=unitsPerCoin){
    w.units-=unitsPerCoin;
    source=id;
   }
  }
  if(source){
   w.balance++;
   if(visible)w.gain={id:source,amount:1,tick:s.worldTick};
  }
 }

 return Object.freeze({init,balance,validate,spend,award,status,shortfall,earn,prices,unitsPerCoin});
});
