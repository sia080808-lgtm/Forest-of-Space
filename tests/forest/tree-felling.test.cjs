const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const web=path.resolve(__dirname,'../../app/src/main/assets/web');
const F=require(web+'/engine'),A=require(web+'/admin'),T=F.Trees,C=F.FieldCraft,UI=require(web+'/forest-signs'),R=require(web+'/after-rain');
function planted(){
 let s=F.create(0,341);s.started=true;s.environment.tutorialDone=true;s.sunlight.balance=400;
 for(const id of ['lakeshore','south','creek','meadow','lower'])A.run(F,s,'area',id,true);
 const id=T.nextId(s,'zelkova'),at=T.candidates(s,'zelkova',{x:1,y:1}).find(p=>{try{F.validateLayout(s,{[id]:p});return true;}catch{return false;}});
 a.ok(at,'room for a tree');
 s=F.transaction(s,d=>F.layout(d,{[id]:at},{purchase:true}),()=>true);
 return {s,id};
}
const tree=(s,id)=>T.all(s).find(t=>t.id===id);
test('only a planted, fully grown tree can be felled; forest-grown trees are protected',()=>{
 const {s,id}=planted();
 a.match(F.fellPreview(s,id).reason,/다 자란 나무만/);a.throws(()=>F.fellTree(s,id),/다 자란 나무만/);
 const wild=T.all(s).find(t=>t.growthAge===undefined);
 if(wild)a.match(F.fellPreview(s,wild.id).reason,/숲이 키운 나무/);
 tree(s,id).origin='squirrel';tree(s,id).growthAge=T.MATURE_AGE;
 a.match(F.fellPreview(s,id).reason,/숲이 키운 나무/);
});
test('felling shows what changes first, then leaves one stump, drops wood once and removes the shade',()=>{
 const {s,id}=planted();tree(s,id).growthAge=T.MATURE_AGE;
 const t=tree(s,id),under={x:t.x,y:t.y+.05},before=JSON.stringify(s);
 const view=F.fellPreview(s,id);
 a.ok(view.ok);a.equal(JSON.stringify(s),before);a.deepEqual(view.yields,{log:1,twig:2});a.equal(view.returnsIn,T.STUMP_REST+T.MATURE_AGE);
 a.ok(T.effects(s,under).shade>0);
 const paid=s.sunlight.balance;
 F.fellTree(s,id);
 a.equal(s.sunlight.balance,paid);a.ok(T.stump(tree(s,id)));a.equal(T.effects(s,under).shade,0);
 a.equal(C.stock(s,'log'),1);a.equal(C.stock(s,'twig'),2);a.ok(C.items(s).every(p=>p.stored));
 a.throws(()=>F.fellTree(s,id),/움싹이 돋기를/);a.equal(C.items(s).length,3);
 F.valid(s);F.valid(F.migrate(F.clone(s)));
 const row=UI.collect(F,s,R).rows.find(r=>r.id==='stump-'+id);
 a.equal(row.stage,'움싹을 기다리는 중');a.equal(row.usable,false);a.ok(fs.existsSync(path.join(web,row.image)));
});
test('the stump rests two game days, sprouts in place, regrows in the usual hour and becomes an ordinary tree again',()=>{
 const {s,id}=planted();tree(s,id).growthAge=T.MATURE_AGE;
 const spot={x:tree(s,id).x,y:tree(s,id).y};
 F.fellTree(s,id);
 const tick=n=>{for(let i=0;i<n;i++){s.worldTick++;T.grow(s,s.worldTick);}};
 tick(T.STUMP_REST-1);a.ok(T.stump(tree(s,id)));a.equal(tree(s,id).growthAge,0);
 tick(1);a.ok(T.resprout(tree(s,id)));a.equal(tree(s,id).growthAge,1);
 a.equal(UI.collect(F,s,R).rows.find(r=>r.id==='stump-'+id).stage,'움싹이 자라는 중');
 F.valid(s);
 tick(T.MATURE_AGE);
 const t=tree(s,id);
 a.equal(T.stage(t),2);a.equal(t.felled,undefined);a.deepEqual({x:t.x,y:t.y},spot);
 a.ok(T.effects(s,{x:t.x,y:t.y+.05}).shade>0);
 a.equal(UI.collect(F,s,R).rows.some(r=>r.id==='stump-'+id),false);
 a.equal(F.fellPreview(s,id).ok,true);
});
test('a full natural storage blocks felling without changing anything, and bad stump records are rejected',()=>{
 const {s,id}=planted();tree(s,id).growthAge=T.MATURE_AGE;
 while(C.items(s).length<C.LIMIT-2)C.add(s,'twig',null);
 const before=JSON.stringify(s);
 a.match(F.fellPreview(s,id).reason,/자리가 모자라요/);a.throws(()=>F.fellTree(s,id),/자리가 모자라요/);a.equal(JSON.stringify(s),before);
 s.world.naturals.items.length=0;F.fellTree(s,id);
 for(const bad of [{at:s.worldTick+5},{at:-1},{at:0,sprouted:1}]){
  const t=F.clone(s);tree(t,id).felled=bad;a.throws(()=>F.valid(t),/그루터기 기록/);
 }
});
