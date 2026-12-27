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
 ellisiiFog:'자리 준비 완료 · 안개가 끼면 찾아와요.',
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
 drySpringRoute:'숲 입구에서 마른 자리를 거쳐 물이 있는 샘터까지 걸어갈 수 있게 길을 비워 주세요.',
 arrival:'숲 입구에 손님이 잠시 머물 빈자리를 비워 주세요.',
 shoreWeather:'호숫가의 비나 눈이 그치고 바람이 잦아들면 찾아와요.',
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
 leafDamageUnseen:'잎이 찢어진 친구의 자세히 보기에서 잎 상태를 확인해 주세요.',
 shelterRestUnseen:'첫 손님이 정착한 뒤 친구가 쉼터에서 한 번 쉬면 마디를 기다릴 수 있어요.',
 willinckiiWind:'바람이 잦아들면 윌링키가 쉼터 앞을 둘러볼 수 있어요.',
 quietWind:'바람이 잦아들면 마디가 쉼터 곁을 둘러볼 수 있어요.'
};
const READY={
 ridley:'낙엽과 쉼터로 가는 길이 마련됐어요.',
 bonbon:'이끼에 물기가 있고 바위틈까지 걸어갈 수 있어요.',
 neolbi:'볕 드는 자리에서 잎 그늘까지 길이 이어졌어요.',
 bosong:'마른 자리를 거쳐 물이 있는 샘터까지 걸어갈 수 있어요.',
 jureong:'옮길 낙엽과 그 낙엽을 내려놓을 마른 자리가 있어요.',
 superbum:'샘터에 물이 차 있고 그곳까지 걸어갈 수 있어요.',
 maria:'호수가 열려 있고 호숫가까지 걸어갈 수 있어요.',
 dico:'입구에서 바위틈까지 걸어갈 수 있어요.',
 duri:'쉼터 앞에 윌링키가 걸어갈 수 있는 고요한 자리가 있어요.',
 madi:'바람이 잔잔하고 쉼터까지 걸어갈 수 있어요.'
};
function hint(s,species,F,existing){
 const R=F.Recruitment;
 if(!R.ids.includes(species)||R.retired.includes(species)||s.individuals.some(p=>p.species===species))return null;
 const {ok,cause,point,reason}=existing??R.conditions(s,species,F.Space,F.Social);
 if(s.firstDay?.trail&&R.habitats?.[species]&&!s.recruitment.records[species]){
  const text=reason;
  return point&&F.World.inside(s,point,F.World.accessTravel(s))?{text,point:{x:point.x,y:point.y}}:{text};
 }
 const regional=F.World.guidedRegions(s);
 if(regional&&species==='superbum'&&ok)return {text:'시냇물 곁에 하늘이 트인 자리가 있어요.',point};
 if(regional&&species==='jureong'&&!ok&&cause==='leavesMissing')return {text:'남쪽 숲에 옮길 낙엽이 떨어지면 찾아와요.'};
 let text=ok?READY[species]:CAUSES[cause]??reason;
 if(species==='bonbon'&&cause==='creviceMissing')text='이끼 자리 근처에 바위틈을 마련해 주세요.';
 if(species==='jureong'&&cause==='leavesMissing')text='옮길 수 있는 낙엽이 숲에 떨어지면 찾아올 수 있어요.';
 return point&&F.World.inside(s,point,F.World.bounds(s))?{text,point:{x:point.x,y:point.y}}:{text};
}
const LABELS={
 weather:'잔잔한 날씨',entrance:'입구에서 쉼터로 가는 길',leavesMissing:'옮길 낙엽',litterRoute:'낙엽 자리로 가는 길',
 ellisiiFog:'안개 날씨',mossMissing:'이끼 자리',creviceMissing:'바위틈',creviceRoute:'바위틈으로 가는 길',lightLow:'볕이 드는 시간',
 shadeMissing:'잎 그늘',lightShadeRoute:'볕 드는 자리에서 그늘로 이어지는 길',dryMissing:'쉼터 밖의 마른 자리',
 waterMissing:'물이 있는 샘터',drySpringRoute:'입구 → 마른 자리 → 샘터로 이어지는 길',leafDelivery:'낙엽을 옮겨 놓을 마른 자리와 길',
 lakeClosed:'동쪽 호수 발견',lakeFrozen:'얼음이 녹은 호수',shoreRoute:'호숫가로 가는 길',shoreWeather:'비·눈이 없고 바람이 잔잔한 호숫가',
 southClosed:'남쪽 숲 발견',creekClosed:'시냇가 발견',creekLookout:'걸어갈 수 있고 하늘이 트인 시냇물가',
 leafDamageUnseen:'잎이 찢어진 친구의 상태 확인',shelterRestUnseen:'첫 정착 뒤 친구가 쉼터에서 쉼',
 willinckiiWind:'바람 수치 35 미만',quietWind:'바람 수치 35 미만',arrival:'입구의 빈자리',habitat:'머물 자리'
};
const REGIONS=new Set(['regionClosed','lakeClosed','southClosed','creekClosed']);
const WAIT_CAUSES=new Set(['weather','leavesMissing','heavyRain','ellisiiFog','lightLow','lakeFrozen','shoreWeather','quietWind','willinckiiWind']);
function location(s,species,F,status,clue,locked){
 if(!F.Recruitment.canWait(s,species))return null;
 if(locked){
  if(locked.cause==='creekClosed'&&F.World.creekDiscoverable(s))
   return F.World.creekClue(s)&&!F.regionUnlock(s,'creek').ready?
    {point:F.World.WET_STONE,label:'남쪽 숲 낙엽 아래 살펴보기'}:
    {point:F.World.CREEK_TRAIL,label:'물소리가 들리는 곳 보기'};
  return null;
 }
 if(WAIT_CAUSES.has(status.cause)||status.cause==='arrival')return null;
 if(species==='jureong'&&status.cause==='leafDelivery'&&F.World.guidedRegions(s))return null;
 if(!clue?.point)return null;
 const editId=status.cause==='tooFar'?status.conditions.point?.id:null;
 return {point:clue.point,editId,label:editId?'꾸미기에서 이끼 자리 보기':'숲에서 자리 보기'};
}
function availability(s,species,F,existing){
 const status=existing??F.Recruitment.waitingEligibility(s,species,F.Space,F.Social);
 const c=status.conditions;
 const locked=c.gates.find(g=>!g.ok&&REGIONS.has(g.cause));
 const checks=[{label:LABELS.weather,ok:c.safe}];
 if(c.safe)checks.push({label:LABELS.entrance,ok:c.cause!=='entrance'});
 if(c.checks.length){
  checks.push(...c.checks.map(({label,need,ok})=>({label:label+' · '+need,ok})));
 }else{
  checks.push(...c.gates.map(({cause,ok})=>({label:LABELS[cause],ok})).filter(({label})=>label));
 }
 if(!status.eligible&&c.ok&&LABELS[status.cause])
  checks.push({label:LABELS[status.cause],ok:false});
 const badge=locked?'지역 잠김':status.eligible?'준비됨':'부족함';
 const clue=hint(s,species,F,c);
 const guidance=locked?(CAUSES[locked.cause]??status.reason):!status.eligible&&c.ok?status.reason:
  status.eligible&&s.recruitment.visitor?'지금 손님이 다녀간 뒤 기다릴 수 있어요.':clue?.text;
 return {badge,guidance,checks,canInvite:c.milestone?.met!==false&&!(s.firstDay?.trail&&locked),location:location(s,species,F,status,clue,locked)};
}
return {hint,availability};
});
