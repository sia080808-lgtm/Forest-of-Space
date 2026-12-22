const {test}=require('node:test'),a=require('node:assert/strict');
const F=require('../../app/src/main/assets/web/engine.js'),G=require('../../app/src/main/assets/web/guest-tools.js');
function first(species){
 const s=F.firstGarden(0,{starterVisit:true});
 F.Recruitment.startWaiting(s,species);
 return s;
}
test('first guest can change until the first confirmed item, even after reopening the forest',()=>{
 let s=first('dico');
 a.deepEqual(G.kit(s,F).missing,['crevice']);
 a.ok(G.kit(s,F).canChange);
 G.rechoose(s,F);
 a.equal(s.firstDay.starter.species,null);
 a.equal(s.recruitment.waiting,null);
 F.Recruitment.startWaiting(s,'bonbon');
 F.layout(s,{moss:{x:.64,y:.52}},{purchase:true});
 s=F.clone(s);
 a.deepEqual(G.kit(s,F).missing,['crevice']);
 a.throws(()=>G.rechoose(s,F),/첫 자리/);
 F.storeObject(s,'moss');
 a.deepEqual(G.kit(s,F).stored,['moss']);
 a.throws(()=>G.rechoose(s,F),/첫 자리/);
 a.equal(F.Sunlight.balance(s),0);
});
for(const [piece,other,q] of [['moss','crevice',{x:.64,y:.52}],['crevice','moss',{x:.37,y:.48}]]){
 test('Ellisii accepts '+piece+' first and recommends a free, reachable '+other,()=>{
  const s=first('bonbon');
  F.layout(s,{[piece]:q},{purchase:true});
  const before=JSON.stringify(s);
  const guide=G.guide(s,other,F),recommended=G.recommend(s,other,F);
  a.equal(guide.radius,F.Recruitment.ELLISII_RADIUS);
  a.ok(G.inside(guide,recommended,F));
  a.equal(G.inside(guide,{x:q.x,y:q.y+.21},F),false);
  a.equal(G.inside({x:0,y:0,radius:guide.radius},{x:guide.radius,y:0},F),false);
  a.equal(JSON.stringify(s),before);
  F.layout(s,{[other]:recommended},{purchase:true});
  a.equal(F.Sunlight.balance(s),0);
  a.equal(F.Recruitment.waitingStatus(s).eligible,true);
  a.equal(F.Recruitment.waitingStatus(s).remaining,20);
  a.equal(G.guide(s,other+'-2',F),null);
 });
}
test('the first-visit guide leaves legacy gardens, Dico and completed visits unchanged',()=>{
 const legacy=F.firstGarden(0),s=first('dico');
 a.equal(G.kit(legacy,F),null);
 a.equal(G.guide(legacy,'moss',F),null);
 a.equal(G.guide(s,'crevice',F),null);
 s.firstDay.starter.complete=true;
 a.equal(G.kit(s,F),null);
});
