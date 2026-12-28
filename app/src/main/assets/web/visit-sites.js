(function(root,factory){
 const api=factory();
 if(typeof module==='object')module.exports=api;
 else root.ForestVisitSites=api;
})(globalThis,function(){
'use strict';
const dep=name=>typeof module==='object'?require('./'+name+'.js'):globalThis[{
 spatial:'ForestSpace',social:'ForestSocial',objects:'ForestObjects',world:'ForestWorld',
 shelter:'ForestShelter',environment:'ForestEnvironment',waterway:'ForestWaterway'
}[name]];
const BENDS=Object.freeze({
 a:Object.freeze({x:1.4747,y:.3846}),
 b:Object.freeze({x:1.6718,y:.2006})
});
const SHORE_RADIUS=.10;
// Eligibility for a natural visit uses .32. An already active visit can keep its pair after a small garden edit.
const ELLISII_VISIT_DISTANCE=.36;
const DEFAULT_LIMIT=3;
const OUTSIDE=[[0,0],[-.06,0],[.06,0],[0,.045],[0,-.045]];
const xy=(x,y)=>({x,y});
const at=(q,[dx,dy])=>xy(q.x+dx,q.y+dy);
const positions=(q,offsets)=>q?offsets.map(d=>at(q,d)):[];
const copy=q=>xy(q.x,q.y);
const earlier=(v,key)=>v.journey?.sites?.[key]??v.journey?.[key];
function alongPath(Space,from,path){
 const total=path.reduce((sum,q,i)=>sum+Space.distance(i?path[i-1]:from,q),0);
 if(total<.08)return null;
 let left=Math.min(.20,total*.65),start=from;
 for(const end of path){
  const length=Space.distance(start,end);
  if(length>0&&left<=length){
   const t=left/length;
   return xy(start.x+(end.x-start.x)*t,start.y+(end.y-start.y)*t);
  }
  left-=length;start=end;
 }
 return null;
}
const realDry=z=>z.cap>0&&100*z.S/z.cap<60&&z.W<1;
const rawSpring=z=>z.water>=1;
const beychiDry=z=>z?.id!=='shelter'&&z?.cap>0&&realDry(z);

function shoreWeather(s,{World=dep('world'),Environment=dep('environment')}={}){
 return World.liquidLake(s)&&!s.environment?.storm&&s.weather.wind<30&&
  Environment.precipitation(s,'rain')===0&&Environment.precipitation(s,'snow')===0;
}

function options(s,visitor,task,deps={}){
 const Space=deps.Space??dep('spatial'),Social=deps.Social??dep('social');
 const Objects=deps.Objects??dep('objects'),World=deps.World??dep('world');
 const Shelter=deps.Shelter??dep('shelter'),Environment=deps.Environment??dep('environment');
 const from=deps.from??visitor.pet;
 if(!from||!Number.isFinite(from.x)||!Number.isFinite(from.y))return [];
 const pet={...visitor.pet,...copy(from)};
 if(pet.objectNeeds)pet.objectNeeds={...pet.objectNeeds};
 const nav={...s,individuals:[...s.individuals.filter(p=>p.id!==pet.id),pet]};
 const others=s.individuals.filter(p=>p.id!==pet.id&&p.active&&!p.mounted);
 const obstacles=Space.obstacles(nav);
 const clear=(q,extra=()=>true)=>q&&!World.inWater(s,q)&&extra(q)&&Space.walkable(nav,q,pet.id,null,obstacles)&&
  others.every(p=>Space.distance(p,q)>.4*(Space.diameter(pet)+Space.diameter(p)));
 const reachable=(a,q)=>!!Space.route(nav,a,q,pet.id);
 const find=(qs,a=from,predicate)=>qs.find(q=>clear(q,predicate)&&reachable(a,q));
 const socket=z=>z&&Space.socket(nav,Objects.objectId(z),pet.id);
 const objectName=id=>Objects.nameOf(id)+(Objects.isCopy(id)?' '+id.slice(id.lastIndexOf('-')+1):'');
 const make=(id,label,point,site)=>({id,label,point:copy(point),...(site?{site}:{})});
 const siteOption=(z,qs,predicate)=>{const point=find(qs,from,predicate),id=Objects.objectId(z);
  return point&&make(id,objectName(id),point,id);};
 const sorted=entries=>{
  const seen=new Set();
  return entries.filter(Boolean).sort((a,b)=>Space.distance(from,a.point)-Space.distance(from,b.point)||
   a.id.localeCompare(b.id)).filter(o=>{
   if(seen.has(o.id))return false;
   seen.add(o.id);return true;
  }).slice(0,DEFAULT_LIMIT);
 };
 const terrain=kind=>Objects.patchesOf(s,kind);
 const outdoor=q=>!Shelter.cover(s,q);
 const requested=String(task);
 const creviceSpots=z=>positions(socket(z),OUTSIDE);
 const shadeSpot=(z,start=from)=>{
  const id=Objects.objectId(z),walker=start===from?pet:{...pet,...copy(start)};
  const choice=Objects.option(nav,walker,id,'rest','visit',true);
  if(choice.fail||!clear(choice)||!Objects.fits(nav,walker,id,choice,'rest'))return null;
  return choice;
 };
 const patio=(door,offsets)=>positions(door,offsets);
 const facilities=()=>s.shelters.facilities.map(f=>{
  const name=Shelter.name(f);
  const same=s.shelters.facilities.filter(z=>Shelter.name(z)===name).sort((a,b)=>a.id.localeCompare(b.id));
  const label=same.length>1?name+' '+(same.indexOf(f)+1):name;
  return {f,door:Shelter.entry(f),label};
 });
 const pairedMoss=(allowDry=false)=>{
  const cover=terrain('crevice').filter(z=>z.W<5);
  const pairs=[];
  for(const moss of terrain('moss')){
   if(!allowDry&&moss.S/moss.cap<.4)continue;
   const p=find(positions(socket(moss),OUTSIDE),from,q=>Objects.fits(nav,pet,moss.id,q,'rest'));
   if(!p)continue;
   for(const crevice of cover){
    if(Space.distance(moss,crevice)>=ELLISII_VISIT_DISTANCE)continue;
    const q=find(creviceSpots(crevice),p,outdoor);
    if(q)pairs.push({moss,crevice,p,q});
   }
  }
  return pairs;
 };
 const shadePairs=()=>{
  const pairs=[],bright=s.climate.L>=50;
  if(!bright)return pairs;
  for(const sun of s.patches){
   if(Objects.kindOf(sun.id)==='shade')continue;
   const p=find([socket(sun)],from,q=>s.climate.L*(1-Social.shadeFactor(s,q))>=50);
   if(!p)continue;
   const lit=Social.shadeFactor(s,p);
   for(const shade of terrain('shade')){
    if(Space.distance(sun,shade)>.400002)continue;
    const q=shadeSpot(shade,p);
    if(q&&Social.shadeFactor(s,q)>=.35-1e-8&&Social.shadeFactor(s,q)-lit>=.15){
     pairs.push({sun,shade,p,q});
    }
   }
  }
  return pairs;
 };

 if(requested==='shoreFirst'||requested==='shoreSecond'){
  if(!shoreWeather(s,{World,Environment}))return [];
  const first=requested==='shoreFirst',bend=first?'a':'b',anchor=BENDS[bend],previous=visitor.journey?.firstShore;
  const bank=q=>World.regionAt(s,q)==='lakeshore'&&World.waterD(q.x,q.y)>=World.LAKE.edge&&
   World.waterD(q.x,q.y)<=World.LAKE.edge+.085&&Math.hypot(q.x-anchor.x,q.y-anchor.y)<=SHORE_RADIUS&&
   (first||!previous||Math.hypot(q.x-previous.x,q.y-previous.y)>=.15);
  const usable=q=>clear(q,bank)&&reachable(from,q);
  const point=usable(anchor)?anchor:World.freeLanding(s,anchor,usable);
  return point?[make('shore-'+bend,first?'처음 만난 물가':'조금 더 안쪽 물가',point)]:[];
 }

 if(visitor.species==='ridley'){
  const rooms=facilities().flatMap(({f,door,label})=>{
   const point=find(patio(door,[[-.12,.06],[.12,.06]]),from,outdoor);
   return point?[make(f.id,label+' 곁',point,f.id)]:[];
  });
  const shades=terrain('shade').map(z=>siteOption(z,[shadeSpot(z)]));
  const litter=terrain('litter').map(z=>siteOption(z,positions(socket(z),OUTSIDE),outdoor));
  const ends=sorted([...rooms,...shades,...litter]);
  if(requested==='restSafe')return ends;
  if(requested==='entry')return ends.flatMap(goal=>{
   const path=Space.route(nav,from,goal.point,pet.id);
   const step=path&&alongPath(Space,from,path);
   return clear(step,outdoor)&&reachable(from,step)?[make('entry-'+goal.id,goal.label+' 쪽으로 이어지는 길',step,goal.site)]:[];
  });
 }

 if(visitor.species==='bonbon'){
  if(requested==='moss'||requested==='leafNook'){
   const moss=requested==='leafNook'&&Objects.patch(s,earlier(visitor,'moss'));
   if(!moss){
    const wetPairs=pairedMoss();
    // Once greeted, Ellisii can still look around if the moss dried while waiting.
    const pairs=wetPairs.length||visitor.journey.phase!=='explore'?wetPairs:pairedMoss(true);
    return sorted(requested==='moss'
     ?pairs.map(({moss,p})=>make(moss.id,objectName(moss.id),p,moss.id))
     :pairs.map(({crevice,q})=>make(crevice.id,objectName(crevice.id),q,crevice.id)));
   }
   return sorted(terrain('crevice').filter(z=>z.W<5&&Space.distance(moss,z)<ELLISII_VISIT_DISTANCE)
    .map(z=>siteOption(z,creviceSpots(z),outdoor)));
  }
  if(requested==='rest'){
   const crevice=Objects.patch(s,earlier(visitor,'leafNook'));
   const point=find(positions(socket(crevice),OUTSIDE),from,outdoor)??find([from],from,outdoor);
   return point?[make('quiet-rest','둘러본 자리에서 쉬기',point,crevice?.id)]:[];
  }
 }

 if(visitor.debut&&visitor.species==='neolbi'){
  const z=s.world.bambooDecor?.items.find(p=>p.id===visitor.debut.id&&!p.stored);
  if(z&&['sun','shade'].includes(requested)){
   const sun=requested==='sun';
   const point=find(positions(z,sun?[[.21,.05],[-.21,.05],[0,.15]]:[[0,.005],[-.04,0],[.04,0]]),from,
    q=>outdoor(q)&&(!sun||s.climate.L*(1-Social.shadeFactor(s,q))>=50));
   return point?[make(z.id,sun?'그늘막 옆 햇볕':'잎 그늘막 아래',point,z.id)]:[];
  }
 }
 if(visitor.species==='neolbi'){
  if(requested==='sun'){
   return sorted(shadePairs().map(({sun,p})=>make(sun.id,objectName(sun.id)+'의 볕',p,sun.id)));
  }
  if(requested==='shade'){
   const sun=Objects.patch(s,earlier(visitor,'sun'));
   const sunPoint=socket(sun),lit=sunPoint?Social.shadeFactor(s,sunPoint):null;
   return sorted(terrain('shade').filter(z=>!sun||Space.distance(sun,z)<=.400002).map(z=>{
    const point=shadeSpot(z);
    if(!point||lit!==null&&(Social.shadeFactor(s,point)<.35-1e-8||Social.shadeFactor(s,point)-lit<.15))return null;
    return make(z.id,objectName(z.id),point,z.id);
   }));
  }
 }

 if(visitor.species==='bosong'){
  const watered=Objects.springs(s).filter(rawSpring);
  const waterSites=watered.map(z=>({z,points:positions(socket(z),OUTSIDE).filter(q=>clear(q,outdoor))}));
  if(requested==='dry'&&waterSites.some(({points})=>points.length)){
   const places=[];
   const clump=visitor.debut&&s.world.silvergrassPlants?.find(p=>p.id===visitor.debut.id);
   if(clump){
    const point=find(positions(clump,OUTSIDE),from,outdoor);
    const water=point&&waterSites.find(({points})=>points.some(w=>reachable(point,w)));
    if(water)return [make(clump.id,'은빛 억새 밑의 마른 자리',point,clump.id)];
    return [];
   }
   for(const z of s.patches.filter(beychiDry)){
    let pair;
    const point=find(positions(socket(z),OUTSIDE),from,q=>{
     if(!outdoor(q))return false;
     pair=waterSites.find(({points})=>points.some(water=>reachable(q,water)));
     return !!pair;
    });
    if(!point)continue;
    const place={...make(z.id,objectName(z.id)+'의 마른 쪽',point,z.id),waterSite:Objects.objectId(pair.z)};
    if(deps.firstOnly)return [place];
    places.push(place);
   }
   return sorted(places);
  }
  if(requested==='water'){
   return sorted(waterSites.map(({z,points})=>siteOption(z,points,outdoor)));
  }
 }

 if(visitor.species==='superbum'){
  if(World.guidedRegions(s)){
   const geometry=World.streamGeometry(s);
   if(!geometry)return [];
   const open=q=>outdoor(q)&&!World.inStream(s,q)&&Social.shadeFactor(s,q)<.2;
   const waterway=dep('waterway');
   const offsets=[.055,.09,.13];
   for(const x of [1.65,2.05,1.25,2.45,.85]){
    const center=geometry.main.find(p=>p.x>=x);
    if(!center)continue;
    const {normal}=waterway.projection(geometry.main,center);
    const bank=offset=>xy(center.x+normal.x*offset,center.y+normal.y*offset/1.6);
    const side=(from.x-center.x)*normal.x+(from.y-center.y)*Space.ASPECT*normal.y>=0?1:-1;
    const near=offsets.map(offset=>bank(side*(center.r*1.6+offset)));
    const bankPoint=requested==='spring'?find(near,from,outdoor):null;
    if(requested==='spring'&&!bankPoint)continue;
    const look=find(near.slice(1),bankPoint??from,open);
    if(!look)continue;
    const name='creek-'+x+'-'+side;
    return [make(name,requested==='spring'?'시냇물 가장자리':'하늘이 트인 시냇가',bankPoint??look,name)];
   }
   return [];
  }
  const springs=Objects.springs(s);
  if(requested==='spring'){
   return sorted(springs.filter(rawSpring).map(z=>siteOption(z,positions(socket(z),OUTSIDE),outdoor)));
  }
  if(requested==='sky'){
   const remembered=Objects.patch(s,earlier(visitor,'spring'))??springs[0];
   const spring=socket(remembered);
   if(!spring)return [];
   const open=q=>outdoor(q)&&Social.shadeFactor(s,q)<.2;
   const west=find(positions(spring,[[-.15,.06],[-.20,.05],[-.14,.10]]),from,open);
   const east=find(positions(spring,[[.15,.06],[.20,.05],[.14,.10]]),from,open);
   return [west&&make('sky-west','샘터 왼쪽의 열린 자리',west),
    east&&make('sky-east','샘터 오른쪽의 열린 자리',east)].filter(Boolean);
  }
 }

 if(visitor.species==='dico'){
  if(s.firstDay?.trail?.discovery&&!s.firstDay.trail.discovery.stones&&!s.firstDay.starter.complete){
   const moss=Objects.patch(s,'moss');
   if(moss&&['leafNook','repairSpot'].includes(requested)){
    const offsets=requested==='leafNook'?OUTSIDE:[[-.07,.055],[.07,.055],[0,.085]];
    return sorted([siteOption(moss,positions(socket(moss),offsets),outdoor)]);
   }
  }
  if(requested==='leafNook')return sorted(terrain('crevice').map(z=>siteOption(z,creviceSpots(z),outdoor)));
  if(requested==='repairSpot'){
   const picked=Objects.patch(s,earlier(visitor,'leafNook'));
   const crevices=picked?[picked]:terrain('crevice');
   return sorted(crevices.flatMap(z=>{
    const side=socket(z);
    return [-1,1].flatMap(dir=>{
     const point=find(positions(side,[[dir*.09,.015],[dir*.12,.035],[dir*.085,.06]]),from,outdoor);
     return point?[make(z.id+(dir<0?'-west':'-east'),objectName(z.id)+(dir<0?' 왼쪽 자리':' 오른쪽 자리'),point,z.id)]:[];
    });
   }));
  }
 }

 if(visitor.species==='duri'&&visitor.debut&&['shelter','restCalm'].includes(requested)){
  if(visitor.debut.id==='bamboo-lunch'){
   const site=visitor.debut;
   const point=find(positions(site,requested==='shelter'?[[.08,.04],[-.08,.04],[0,.065]]:[[-.12,.06],[.12,.06],[0,.11]]),from,outdoor)??find([from],from,outdoor);
   return point?[make(site.id,'도시락 곁',point,site.id)]:[];
  }
  const seat=s.world.bambooDecor?.items.find(q=>q.id===visitor.debut.id&&!q.stored);
  if(seat){
   const point=find(positions(seat,requested==='shelter'?[[0,.09],[-.12,.07],[.12,.07]]:[[.18,.05],[-.18,.05],[0,.15]]),from,outdoor);
   return point?[make(seat.id,'대나무 평상 곁',point,seat.id)]:[];
  }
 }
 if(visitor.species==='duri'&&requested==='firstShade'){
  return sorted(terrain('shade').map(z=>siteOption(z,positions(socket(z),OUTSIDE),outdoor)));
 }
 if(visitor.species==='madi'||visitor.species==='duri'){
  if(requested==='shelter'){
   return sorted(facilities().map(({f,door,label})=>{
    const point=find(patio(door,[[0,.04],[-.08,.05],[.08,.05]]),from,outdoor);
    return point&&make(f.id,label+' 앞',point,f.id);
   }));
  }
  if(requested==='restCalm'){
   const selected=earlier(visitor,'shelter');
   const rooms=facilities().filter(({f})=>f.id===selected);
   return sorted((rooms.length?rooms:facilities()).flatMap(({f,door,label})=>[-1,1].flatMap(dir=>{
    const point=find(patio(door,[[dir*.13,.065],[dir*.17,.065],[dir*.14,.11]]),from,outdoor);
    return point?[make(f.id+(dir<0?'-west':'-east'),label+(dir<0?' 왼쪽 쉼자리':' 오른쪽 쉼자리'),point,f.id)]:[];
   })));
  }
 }
 return [];
}
return {options,shoreWeather,beychiDry,shoreBends:Object.freeze({'shore-a':BENDS.a,'shore-b':BENDS.b})};
});
