/* 철 나기 측정용: 플레이어가 놓을 수 있는 살림을 대숲과 억새숲에 놓는다(SRS v2.41 SR-13).
   실제 구매 경로(F.purchaseShelter, F.layout purchase)만 쓴다 — 게임에서 놓을 수 없는 것은 여기서도 못 놓는다. */
const F=require('../app/src/main/assets/web/engine'),O=F.Objects,D=F.BambooDecor;
module.exports=function furnish(s){
 const out={},bounds={lower:[-3.4,-.4],meadow:[3.0,5.05]};
 const place=(area,label,count,fn)=>{
  let done=0,last='';
  for(let y=bounds[area][0];y<bounds[area][1]&&done<count;y+=.1)for(let x=.15;x<3.6&&done<count;x+=.12){
   const q={x:+x.toFixed(2),y:+y.toFixed(2)};
   if(O.lifeArea(s,q)!==area)continue;
   try{fn(q);done++;}catch(e){last=e.message;}
  }
  out[area+':'+label]=done||('불가 — '+last);
 };
 s.sunlight.balance=5000;s.shelters.unlocked=true;
 const shelter=s.shelters.facilities.find(f=>f.kind!=='stone')??s.shelters.facilities[0];
 for(const area of ['lower','meadow']){
  place(area,'은신처',2,q=>F.purchaseShelter(s,shelter.id,'copy',q));
  for(const [kind,label,n] of [['spring','샘터',1],['litter','낙엽',2],['moss','이끼',1]])
   place(area,label,n,q=>F.layout(s,{[O.nextCopyId(s,kind)]:q},{purchase:true}));
 }
 for(const [type,label,n] of [[D.ROOF,'억새 지붕 쉼터',3],[D.STONE_BENCH,'돌벤치',2],['meadow-decor-wood-platform','나무 평상',2]])
  place('meadow',label,n,q=>F.layout(s,{[D.nextId(s,type)]:{...q,flip:false}},{purchase:true}));
 // 새로 놓은 샘터는 비어 있다. 플레이어가 물을 채워 둔 것으로 본다.
 for(const z of O.springs(s))if(O.lifeArea(s,z)==='lower')z.water=Math.max(z.water,O.capacity(s,'spring')*.6);
 s.sunlight.balance=5000;
 return out;
};
