const {test}=require('node:test'),assert=require('node:assert/strict');
const F=require('../../app/src/main/assets/web/engine');
const S=F.Shelter;
function garden(weather={},condition={}){
 const s=F.create(0,3),p=s.individuals[0],f=s.shelters.facilities[0];
 s.started=true;s.worldTick=280;s.environment.tutorialDone=true;s.recruitment.nextAttempt=1e9;
 Object.assign(s.weather,{kind:'sun',wind:10,intensity:0,transition:0,remaining:220,...weather});
 Object.assign(p,{x:.55,y:.62,B:63,energy:78,nutrition:65,...condition});
 const t=S.transform(f),roof={x:(t.x+108)/360,y:(t.y+32)/576};
 return {s,p,f,roof};
}
test('shelter help uses the normal weather and individual needs and moves the friend into an actual seat',()=>{
 const scenarios=[
  [{kind:'rain',intensity:85}, {}, 'shelterRain'],
  [{kind:'cloud',wind:75}, {}, 'safety'],
  [{kind:'snow',intensity:60}, {}, 'shelterRain'],
  [{kind:'cloud'}, {species:'bonbon'}, 'warm'],
  [{}, {wetRecovery:true}, 'safety'],
  [{}, {damage:15}, 'safety'],
  [{}, {energy:26}, 'energy']
 ];
 for(const [weather,condition,reason] of scenarios){
  const {s,p,f,roof}=garden(weather,condition);
  if(reason==='warm')s.climate.T=12;
  assert.equal(S.cover(s,roof),null);
  const before=JSON.stringify(s),place=F.carryPlacement(s,p.id,roof);
  assert.equal(place.assist,reason);
  assert.equal(JSON.stringify(s),before);
  const next=F.transaction(s,q=>F.relocate(q,p.id,place,{assist:true}),()=>true);
  const helped=next.individuals[0];
  assert.equal(S.inside(next,helped),true);
  assert.equal(helped.shelter.facilityId,f.id);
  assert.equal(helped.objectTask.reason,reason);
  for(const key of ['B','energy','mood','nutrition','damage'])assert.equal(helped[key],p[key]);
  assert.equal(F.carryPlacement(next,p.id,roof).assist,undefined);
  const reopened=F.migrate(next);
  assert.equal(S.inside(reopened,reopened.individuals[0]),true);
  F.step(next);
  assert.equal(S.inside(next,helped),true);
 }
});
test('healthy, already sheltered, full and unsaved drops do not count as help',()=>{
 const healthy=garden();
 assert.equal(F.carryPlacement(healthy.s,healthy.p.id,healthy.roof).assist,undefined);
 const {s,p,f,roof}=garden({kind:'rain',intensity:85});
 const place=F.carryPlacement(s,p.id,roof),before=JSON.stringify(s);
 assert.throws(()=>F.transaction(s,q=>F.relocate(q,p.id,place,{assist:true}),()=>false),/저장하지/);
 assert.equal(JSON.stringify(s),before);
 for(let i=0;i<S.seats(f);i++){
  const guest={...F.clone(p),id:'already-inside-'+i,visualStage:0};
  const q=S.seat(s,f,guest);
  assert.ok(q);
  Object.assign(guest,q,{shelter:{...q,phase:'restingInside',facilityId:f.id,units:S.units(guest),since:s.worldTick,revision:f.revision}});
  s.individuals.push(guest);
 }
 assert.ok(S.ledger(s,f,p.id).free>=S.units(p),'space units remain but the seat limit is full');
 assert.deepEqual(F.carryPlacement(s,p.id,roof),{ok:false,message:'쉼터가 가득 찼어요.'});
 assert.throws(()=>F.relocate(s,p.id,place,{assist:true}),/가득/);
 const occupant=s.individuals[1];
 occupant.shelter.beforeHeld='restingInside';
 occupant.shelter.phase='held';
 assert.equal(F.Objects.shelterNeed(s,occupant),null);
});
test('strong wind allows an eligible shelter carry while outdoor release stays blocked',()=>{
 const {s,p,roof}=garden({kind:'rain',intensity:85,wind:75});
 assert.equal(F.carryPlacement(s,p.id,{x:.53,y:.72}).ok,false);
 const old={x:p.x,y:p.y};
 F.step(s,{held:p.id,shelterCarry:true});
 assert.equal(p.motion.kind,'held');
 assert.deepEqual({x:p.x,y:p.y},old);
 assert.equal(F.carryPlacement(s,p.id,roof).assist,'safety');
});
test('a blocked candidate does not hide another seat in the same shelter',()=>{
 const {s,p,f,roof}=garden({kind:'rain',intensity:88,wind:75});
 s.individuals.push({...F.clone(p),id:'outside-friend',x:.12,y:.25,visualStage:0});
 const first=S.seat(s,f,p);
 assert.equal(F.Space.placement(s,p.id,first,false).ok,false);
 const place=F.carryPlacement(s,p.id,roof);
 assert.equal(place.assist,'safety');
 assert.notEqual(place.y,first.y);
});
