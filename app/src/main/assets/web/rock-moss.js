'use strict';
(function(root,make){
 if(typeof module==='object')module.exports=make;else root.ForestRockMoss=make;
})(globalThis,function({Obj,World,Env,Trees,C,event}){
 const capacity=Object.freeze({'round-stone':1,slab:2,boulder:3,rock:3,crevice:5,spring:5});
 const intro=s=>s.firstDay?.trail?.discovery?.stones;
 const typeOf=p=>p.type||Obj.kindOf(Obj.objectId(p));
 const count=(s,id)=>Math.floor(s.world.rockMoss?.[id]||0);
 const active=(s,p)=>p&&!p.stored&&Object.hasOwn(capacity,typeOf(p))&&World.regionAt(s,p)==='forest';
 function source(s,id){
  const p=id?.startsWith('nat-')?C.find(s,id):Obj.patch(s,id);
  if(!active(s,p))return null;
  return {id,x:p.x,y:p.y,count:count(s,id),max:capacity[typeOf(p)]};
 }
 function price(s,type){
  const d=intro(s);
  if(type==='boulder'&&d&&!d.built&&d.given<2)return 0;
  return C.spec(type).price;
 }
 function step(s){
  const d=intro(s);
  // The first rain belongs to this garden. A stored nook pauses the lesson.
  if(d&&!d.done){
   if(!s.firstDay.starter.complete||!Obj.patch(s,'crevice')||s.environment.storm)return;
   if(d.rain===undefined){
    Env.firstShower(s,event);d.rain=0;
    event(s,'first-day','바위틈에 빗방울이 맺히기 시작했어요.');
   }
   if(Env.precipitation(s,'rain')>0){
    d.rain++;
    (s.world.rockMoss??={}).crevice=Math.floor(d.rain/6);
    if(d.rain===30){
     d.done=true;
     event(s,'first-day','바위틈에 이끼 다섯 포기가 자랐어요. 부드러운 땅으로 옮겨 심어 볼까요?');
    }
   }else if(s.weather.kind!=='rain')Env.firstShower(s,event);
   return;
  }
  if(s.worldTick%10||Env.calendar(s).id==='winter')return;
  const rows=[...s.patches,...Obj.springs(s),...C.placed(s)].filter(p=>active(s,p));
  const bank=s.world.rockMoss??={},rain=Env.precipitation(s,'rain');
  const full=rows.filter(p=>count(s,Obj.objectId(p))===capacity[typeOf(p)]);
  const water=Obj.springs(s).filter(p=>p.water>0);
  const shade=Obj.patchesOf(s,'shade'),sunny=Env.solar(s).direct>.45;
  const near=(p,q,r)=>(p.x-q.x)**2+(p.y-q.y)**2<=r*r;
  // Read the mature neighbours before any growth, so placement order cannot cascade.
  for(const p of rows){
   const id=Obj.objectId(p),max=capacity[typeOf(p)],old=bank[id]||0;
   if(old>=max)continue;
   const cool=Trees.effects(s,p).shade>0||shade.some(q=>near(p,q,.15));
   const damp=water.some(q=>near(p,q,.24))||World.waterD(p.x,p.y)<1.17;
   const spread=full.some(q=>near(p,q,.17));
   const rate=(cool ? 1.6 : sunny ? .55 : 1)+(damp ? .8 : 0)+(spread ? 1.5 : 0)+rain*10;
   bank[id]=Math.min(max,old+rate*10/360);
  }
 }
 function canPick(s){return !intro(s)||intro(s).done===true;}
 function transplant(s,id,points){
  const q=source(s,id);
  if(!canPick(s)||!q||!Array.isArray(points)||!points.length||points.length>q.count)throw Error('자란 이끼를 다시 확인해 주세요.');
  if(C.items(s).length+points.length>C.LIMIT||!points.every(p=>p&&C.fits(s,'small-moss',p)))throw Error('이끼를 놓을 빈 땅과 자연물 보유 한도를 확인해 주세요.');
  const plants=points.map(p=>C.add(s,'small-moss',p));
  s.world.rockMoss[id]-=plants.length;
  return plants;
 }
 function validate(s){
  const d=intro(s),bank=s.world.rockMoss;
  const bad=()=>{throw Error('바위의 이끼 성장 기록을 확인해 주세요.');};
  if(d!==undefined&&(!d||typeof d!=='object'||Array.isArray(d)||!Number.isInteger(d.given)||d.given<0||d.given>2||
   d.rain!==undefined&&(!Number.isInteger(d.rain)||d.rain<0||d.rain>30)||
   !!d.done!==(d.rain===30)||[d.done,d.built].some(x=>x!==undefined&&x!==true)))bad();
  if(d?.rain!==undefined&&!d.done&&bank?.crevice!==Math.floor(d.rain/6))bad();
  if(bank===undefined)return;
  if(!bank||typeof bank!=='object'||Array.isArray(bank))bad();
  for(const [id,v] of Object.entries(bank)){
   const type=id.startsWith('nat-')?C.find(s,id)?.type:Obj.kindOf(id);
   if(!/^(nat-[1-9]\d*|(spring|crevice|rock)(-[23])?)$/.test(id)||!Object.hasOwn(capacity,type)||!Number.isFinite(v)||v<0||v>capacity[type])bad();
  }
 }
 return {step,capacity,source,count,intro,price,transplant,canPick,validate};
});
