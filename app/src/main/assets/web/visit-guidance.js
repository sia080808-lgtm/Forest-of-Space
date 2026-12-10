(function(root,factory){
 const api=factory();
 if(typeof module==='object')module.exports=api;
 else root.ForestVisitGuidance=api;
})(globalThis,function(){
'use strict';
const CAUSES={
 weather:'날씨가 잔잔해지면 친구가 찾아올 수 있어요.',
 entrance:'숲 입구에서 쉼터까지 걸어갈 수 있게 길을 비워 주세요.',
 leavesMissing:'숲에 친구가 살펴볼 낙엽이 떨어지면 다시 와 보세요.',
 litterRoute:'입구에서 낙엽 자리까지 걸어갈 수 있게 길을 비워 주세요.',
 mossMissing:'바위틈 근처에 이끼 자리를 마련해 주세요.',
 mossDry:'이끼에 물기가 더 필요해요. 비가 지나면 살펴보세요.',
 heavyRain:'큰비가 그치면 이끼와 바위틈을 살펴볼 수 있어요.',
 creviceFlooded:'바위틈에 고인 물이 빠지면 찾아올 수 있어요.',
 tooFar:'이끼 자리를 바위틈 가까이 옮겨 보세요.',
 habitatRoute:'입구에서 이끼와 바위틈까지 걸어갈 길을 비워 주세요.',
 lightLow:'볕이 다시 들면 엘레판이 그늘로 이어지는 길을 살펴볼 수 있어요.',
 shadeMissing:'볕이 드는 자리 가까이에 잎 그늘을 마련해 주세요.',
 lightShadeRoute:'볕 드는 자리와 잎 그늘 사이에 걸어갈 길을 만들어 보세요.',
 dryMissing:'발밑이 마른 자리가 필요해요. 물기가 줄어들면 주위를 살펴보세요.',
 dryRoute:'입구에서 마른 자리까지 걸어갈 수 있게 길을 비워 주세요.',
 waterMissing:'물이 조금 찬 샘터가 필요해요. 샘터에 물이 차면 살펴보세요.',
 springRoute:'물이 있는 샘터까지 걸어갈 수 있게 길을 비워 주세요.',
 leafDelivery:'낙엽 한 장을 내려놓을 빈 마른 자리를 살펴보세요.',
 springAmount:'샘터에 물이 30% 이상 차면 둘러보러 올 수 있어요.',
 lakeClosed:'숲에 첫 봄이 지나고 동쪽에 호수가 열리면 물가를 살펴보세요.',
 lakeFrozen:'호수의 얼음이 녹으면 마리아가 물가를 둘러볼 수 있어요.',
 shoreRoute:'입구에서 호숫가까지 걸어갈 수 있게 길을 비워 주세요.',
 creviceMissing:'숲에 바위틈을 마련해 주세요.',
 creviceRoute:'입구에서 바위틈까지 걸어갈 수 있게 길을 비워 주세요.',
 southClosed:'첫 여름이 지나 남쪽 숲이 열리면 만날 수 있어요.',
 creekClosed:'남쪽 숲 끝에서 물소리를 따라 시냇가를 발견해 주세요.',
 creekLookout:'시냇물 가장자리와 하늘이 트인 자리까지 길을 비워 주세요.',
 quietWind:'바람이 잦아들면 마디가 쉼터 곁을 둘러볼 수 있어요.'
};
const READY={
 ridley:'낙엽과 쉼터로 가는 길이 마련됐어요.',
 bonbon:'이끼에 물기가 있고 바위틈까지 걸어갈 수 있어요.',
 neolbi:'볕 드는 자리에서 잎 그늘까지 길이 이어졌어요.',
 bosong:'마른 자리가 있고, 물이 있는 샘터에도 걸어갈 수 있어요.',
 jureong:'옮길 낙엽과 그 낙엽을 내려놓을 마른 자리가 있어요.',
 superbum:'샘터에 물이 차 있고 그곳까지 걸어갈 수 있어요.',
 maria:'호수가 열려 있고 호숫가까지 걸어갈 수 있어요.',
 dico:'입구에서 바위틈까지 걸어갈 수 있어요.',
 madi:'바람이 잔잔하고 쉼터까지 걸어갈 수 있어요.'
};
function hint(s,species,F){
 const R=F.Recruitment;
 if(!R.ids.includes(species)||R.retired.includes(species)||s.individuals.some(p=>p.species===species))return null;
 const {ok,cause,point,reason}=R.conditions(s,species,F.Space,F.Social);
 const regional=F.World.guidedRegions(s);
 if(regional&&species==='superbum'&&ok)return {text:'시냇물 곁에 하늘이 트인 자리가 있어요.',point};
 if(regional&&species==='jureong'&&!ok&&cause==='leavesMissing')return {text:'남쪽 숲에 옮길 낙엽이 떨어지면 찾아와요.'};
 let text=ok?READY[species]:CAUSES[cause]??reason;
 if(species==='bonbon'&&cause==='creviceMissing')text='이끼 자리 근처에 바위틈을 마련해 주세요.';
 if(species==='jureong'&&cause==='leavesMissing')text='옮길 수 있는 낙엽이 숲에 떨어지면 찾아올 수 있어요.';
 return point&&F.World.inside(s,point,F.World.bounds(s))?{text,point:{x:point.x,y:point.y}}:{text};
}
return {hint};
});
