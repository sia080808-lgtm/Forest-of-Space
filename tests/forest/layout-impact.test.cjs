const test=require('node:test');
const assert=require('node:assert/strict');
const F=require('../../app/src/main/assets/web/engine.js');
const {preview}=require('../../app/src/main/assets/web/layout-impact.js');

function assertReadOnly(s,request){
 const before=JSON.stringify(s);
 const result=preview(F,s,request);
 assert.equal(JSON.stringify(s),before);
 return result;
}
const shade=(id,point)=>({kind:'shade',id,positions:{[id]:point}});
const shelter=(id,action,draft)=>({kind:'shelter',id,facility:{action,draft}});
const spot=({x,y})=>({x,y});

test('a moved leaf shade previews the exact live shade contribution without applying layout or cost',()=>{
 const s=F.create(1),location={x:.87,y:.32};
 const result=assertReadOnly(s,shade('shade',location));
 assert.equal(result.valid,true);
 assert.deepEqual(result.coverage,{...location,radius:.16});
 assert.equal(result.elephan,undefined);
 const after=F.clone(s);
 F.layout(after,{shade:location});
 const atRadius=radius=>({x:result.coverage.x+radius,y:result.coverage.y});
 assert.equal(F.Social.shadeFactor(after,atRadius(result.coverage.radius-.0001)),.35);
 assert.equal(F.Social.shadeFactor(after,atRadius(result.coverage.radius+.0001)),0);
 const rock=F.Objects.patch(s,'rock');
 assert.ok(F.light(after,rock)<F.light(s,rock));
});

test('a leaf shade copy detects overlapping leaf shade circles without stacking their light',()=>{
 const s=F.create(1);
 const result=assertReadOnly(s,shade('shade-2',{x:.97,y:.73}));
 assert.equal(result.valid,true);
 assert.deepEqual(result.overlap.map(q=>q.id),['shade']);
 const after=F.clone(s),overlapPoint={x:.88,y:.73};
 F.layout(after,{'shade-2':result.point});
 assert.equal(F.Social.shadeFactor(after,overlapPoint),F.Social.shadeFactor(s,overlapPoint));
 assert.equal(F.Objects.patch(s,'shade-2'),undefined);
});

test('a shade purchase checks the drafted shade even if another shade already serves Elephan',()=>{
 const s=F.create(1);
 assert.equal(s.recruitment.waiting,null);
 const existing=F.Recruitment.elephanHabitat(s,F.Space,F.Social);
 assert.equal(existing.shade.id,'shade');
 const id='shade-2';
 const near={x:.98,y:.25},far={x:1.08,y:.04};
 const check=pos=>assertReadOnly(s,{...shade(id,pos),purchase:true});
 const result=check(near);
 assert.equal(result.purchaseShade.status,'open');
 assert.equal(result.purchaseShade.path.at(-1).x,near.x);
 assert.notDeepEqual(result.purchaseShade.path.at(-1),F.Space.socket(s,'shade'));
 assert.equal(check(far).valid,true);
 assert.deepEqual(check(far).purchaseShade,{status:'blocked'});
 s.climate.L=40;
 assert.deepEqual(check(near).purchaseShade,{status:'low-light'});
 assert.equal(F.Sunlight.balance(s),0);
 assert.equal(F.Objects.patch(s,id),undefined);
});

test('the first shade in a guided garden previews the same habitat checked after purchase',()=>{
 const s=F.firstGarden(1,{starterVisit:true});
 F.Recruitment.startWaiting(s,'bonbon');
 F.layout(s,{moss:{x:.64,y:.52},crevice:{x:.37,y:.48}},{purchase:true});
 const location={x:.78,y:.73};
 const result=assertReadOnly(s,{...shade('shade',location),purchase:true});
 assert.equal(result.purchaseShade.status,'open');
 s.sunlight.balance=10;
 F.layout(s,{shade:location},{purchase:true});
 assert.ok(F.Recruitment.conditions(s,'neolbi',F.Space,F.Social).ok);
 assert.deepEqual(result.purchaseShade.path.at(-1),F.Space.socket(s,'shade'));
 assert.equal(F.Sunlight.balance(s),0);
});

test('returning a stored leaf shade previews it, with the active Elephan wait seeing the actual sunny route',()=>{
 const s=F.create(1),old=spot(F.Objects.patch(s,'shade'));
 F.storeObject(s,'shade');
 s.recruitment.waiting={species:'neolbi',seconds:0};
 const result=assertReadOnly(s,{kind:'shade',id:'shade',restore:old});
 assert.equal(result.valid,true);
 assert.equal(result.elephan.before,false);
 assert.equal(result.elephan.after,true);
 const after=F.clone(s);
 F.unstoreObject(after,'shade',old);
 const pair=F.Recruitment.elephanHabitat(after,F.Space,F.Social);
 assert.deepEqual(result.elephan.path[0],F.Space.socket(after,pair.sun.id));
 assert.deepEqual(result.elephan.path.at(-1),F.Space.socket(after,pair.shade.id));
 assert.ok(s.objects.stored.some(p=>p.id==='shade'));
});

test('shelter move, mirror, copy and storage return use the corresponding planned entrance',()=>{
 const s=F.create(1);
 s.shelters.unlocked=true;
 const id='shelter-0',location={x:.9,y:.22};
 for(const [action,draft] of [['move',location],['flip',{flip:true}],['copy',location],['add',location]]){
  const source=action==='add'?null:id;
  const result=assertReadOnly(s,shelter(source,action,draft));
  const planned=F.Shelter.plan(s,source,action,draft);
  assert.equal(result.valid,true,action);
  assert.equal(result.status,'open',action);
  assert.equal(result.id,planned.id);
  assert.deepEqual(result.entrance,F.Shelter.entry(planned));
  assert.deepEqual(result.path[0],result.approach);
  assert.deepEqual(result.path.at(-1),result.entrance);
 }
 F.Shelter.build(s,id,'copy',location);
 F.Shelter.build(s,'shelter-1','store');
 const result=assertReadOnly(s,shelter('shelter-1','restore',{...location,flip:true}));
 assert.equal(result.valid,true);
 assert.equal(result.status,'open');
 assert.equal(result.id,'shelter-1');
 assert.deepEqual(result.entrance,F.Shelter.entry(F.Shelter.plan(s,'shelter-1','restore',{...location,flip:true})));
});

test('an unreachable shelter doorway marks the actual blocked endpoint, while unrelated placement errors stay separate',()=>{
 const s=F.create(1);
 const blocked=assertReadOnly(s,shelter('shelter-0','move',{x:.61,y:1.10}));
 assert.equal(blocked.valid,false);
 assert.equal(blocked.status,'blocked');
 assert.deepEqual(blocked.blockedPoint,blocked.entrance);
 assert.deepEqual(blocked.blockedEntrance,blocked.entrance);
 assert.equal(blocked.path,undefined);
 const invalid=assertReadOnly(s,shelter('shelter-0','move',{x:-.11,y:.55}));
 assert.equal(invalid.valid,false);
 assert.equal(invalid.status,'open');
 assert.equal(invalid.blockedPoint,undefined);
 assert.ok(invalid.error);
});

test('the editor can pass its already verified draft and avoid repeating the full placement validator',()=>{
 const s=F.create(1),location={x:.87,y:.32};
 const isolated={...F,validateLayout(){throw Error('unnecessary repeated validation');}};
 assert.equal(preview(isolated,s,{...shade('shade',location),error:''}).valid,true);
 const facility={action:'flip',draft:{flip:true}};
 facility.proposal=F.Shelter.plan(s,'shelter-0',facility.action,facility.draft);
 facility.error='';
 const independent={...F,Shelter:{...F.Shelter,plan(){throw Error('unnecessary repeated validation');}}};
 assert.equal(preview(independent,s,{kind:'shelter',id:'shelter-0',facility}).status,'open');
});

test('moving an object identifies its blocked destination without applying the draft',()=>{
 const s=F.create(1,88),before=F.clone(s),draft={shade:{x:.27,y:.58}};
 assert.throws(()=>F.validateLayout(s,draft),error=>{
  assert.match(error.message,/길을 비워주세요/);
  assert.equal(error.routeImpact.kind,'passage');
  assert.equal(error.routeImpact.label,'잎 그늘');
  assert.equal(error.routeImpact.blockedEntrance.x,.27);
  assert.ok(Math.abs(error.routeImpact.blockedEntrance.y-.67)<1e-9);
  return true;
 });
 assert.deepEqual(s,before);
});

test('the old base shelter doorway stays walkable when a route could otherwise escape from it',()=>{
 const s=F.create(0,18),draft={rock:{x:.2311111111111111,y:.3789930555555556}};
 assert.throws(()=>F.validateLayout(s,draft),error=>{
  assert.equal(error.routeImpact.label,'기본 쉼터 입구');
  assert.deepEqual(error.routeImpact.blockedEntrance,F.Space.socket(s,'shelter'));
  return true;
 });
});
