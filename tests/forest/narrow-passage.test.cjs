const {test}=require('node:test'),assert=require('node:assert/strict');
const F=require('../../app/src/main/assets/web/engine'),Space=F.Space,Sh=F.Shelter;

function garden(){
 const s=F.create(0,3);
 s.started=true;s.worldTick=132;s.environment.tutorialDone=true;s.recruitment.nextAttempt=1e9;
 s.environment.climate='C01';s.environment.climateMode='fixed';s.climate.T=60;
 Object.assign(s.weather,{kind:'sun',wind:8,intensity:0,remaining:240,transition:0});
 return s;
}
function friend(s,p,{x,y,goal,id=p.id,species=p.species}){
 Object.assign(p,{id,species,x,y,xp:115,visualStage:3,B:58,nutrition:65,energy:70,mood:85,action:'wander',
  objectNeeds:{water:false,energy:false,nutrition:false,mood:false},target:null,actionSeconds:20,nextObjectChoice:s.worldTick+20,
  shelter:{phase:'outside',since:s.worldTick},socialUntil:s.worldTick+30});
 if(goal)p.stroll={...goal,since:s.worldTick-5,deadline:s.worldTick+60,linger:16};
 return p;
}
const cloneTick=s=>F.step(Space.copyForTick(s,F.copyForTick(s)));
function display(p,t){
 const m=p.motion;
 let remaining=m.distance*Math.min(1,t/(m.duration||1)),from=m.path[0];
 for(const to of m.path.slice(1)){
  const d=Space.distance(from,to);
  if(d&&remaining<d)return {x:from.x+(to.x-from.x)*remaining/d,y:from.y+(to.y-from.y)*remaining/d};
  remaining-=d;from=to;
 }
 return from;
}
function staysSeparate(s){
 const [p,q]=s.individuals,clearance=.4*(Space.diameter(p)+Space.diameter(q));
 for(let n=0;n<=48;n++)assert.ok(Space.distance(display(p,n/48),display(q,n/48))>=clearance-1e-8,
  'visible crossing at '+s.worldTick+' + '+n+'/48');
}

for(const copy of [false,true])test('two close walkers clear a '+(copy?'copied':'default')+' crevice in sequence',()=>{
 let s=garden();
 if(copy)s.patches.push({...F.Objects.patch(s,'crevice'),id:'crevice-2',x:.8,y:.59});
 const offset=copy?.43:0,y=copy?.67:.56;
 const p=s.individuals[0],q=F.clone(p);
 friend(s,p,{x:.343+offset,y,goal:{x:.533+offset,y}});
 friend(s,q,{id:'walker-2',species:'bosong',x:.403+offset,y,goal:{x:.203+offset,y}});
 s.individuals.push(q);
 const moves=[];
 for(let i=0;i<9;i++){
  s=cloneTick(s);
  F.valid(s);staysSeparate(s);
  const [a,b]=s.individuals;
  if(a.motion.passageYield&&a.motion.distance)moves.push(a.id);
  assert.ok(!b.motion.passageYield);
  if(i===0){
   assert.equal(a.motion.kind,'avoid');
   assert.equal(b.motion.passageWait,true);
   assert.equal(b.motion.distance,0);
  }
 }
 assert.deepEqual(moves,[p.id]);
 assert.ok(s.individuals.every(p=>p.stroll?.arrivedAt!=null));
 assert.ok(s.individuals.every(p=>Space.distance(p,p.stroll)<1e-8));
});

test('a stroller makes room for a real shelter booking without rerouting its holder',()=>{
 let s=garden();
 const p=s.individuals[0],q=F.clone(p);
 friend(s,p,{x:.185,y:.49});Object.assign(p,{action:'rest',target:'shelter',energy:50});
 p.objectTask={...F.Objects.option(s,p,'shelter','rest','free',true),serial:s.objects.nextSession++,
  since:s.worldTick,deadline:s.worldTick+90,remaining:20};
 Sh.prepare(s,null,Space);
 const facility=p.shelter.facilityId,door=Sh.entry(Sh.facility(s,facility),p.shelter);
 const request=p.shelterRequest.id;
 friend(s,q,{id:'walker-2',species:'bosong',x:.185,y:.42,goal:{x:.185,y:.58}});
 s.individuals.push(q);
 for(let i=0;i<11;i++){
  s=cloneTick(s);F.valid(s);staysSeparate(s);
  const [arriving,walker]=s.individuals;
  assert.ok(!arriving.motion.passageWait&&!arriving.motion.passageYield);
  if(i===0){
   assert.equal(walker.motion.passageYield,true);
   assert.equal(arriving.shelterRequest.id,request);
   assert.ok(arriving.x>.185&&arriving.x<door.x&&arriving.y<.49);
  }
  assert.equal(arriving.shelter.facilityId,facility);
 }
 const [arriving,walker]=s.individuals;
 assert.ok(Sh.inside(s,arriving));
 assert.ok(walker.stroll.arrivedAt!=null);
});

test('open ground and a blocked shoulder leave existing movement in control',()=>{
 for(const mode of ['open','blocked']){
  const s=garden(),p=s.individuals[0],q=F.clone(p),y=mode==='open'?.97:.56;
  friend(s,p,{x:.29,y,goal:{x:.55,y}});friend(s,q,{id:'walker-2',species:'bosong',x:.455,y,goal:{x:.21,y}});
  s.individuals.push(q);
  if(mode==='blocked'){
   for(const [i,pos] of [[.29,y-.05],[.29,y+.05],[.455,y-.05],[.455,y+.05]].entries()){
    const blocker=friend(s,F.clone(p),{id:'parked-'+i,x:pos[0],y:pos[1]});
    blocker.mounted=true;s.individuals.push(blocker);
   }
  }
  const next=cloneTick(s);
  assert.ok(next.individuals.every(p=>!p.motion.passageYield&&!p.motion.passageWait),mode);
 }
});

test('thirst ends a sidestep and the friend switches to care immediately',()=>{
 let s=garden();
 const p=s.individuals[0],q=F.clone(p);
 friend(s,p,{x:.343,y:.56,goal:{x:.533,y:.56}});
 friend(s,q,{id:'walker-2',species:'bosong',x:.403,y:.56,goal:{x:.203,y:.56}});
 s.individuals.push(q);
 s=cloneTick(s);
 assert.equal(s.individuals[0].motion.passageYield,true);
 Object.assign(s.individuals[0],{B:12,nextObjectChoice:0});
 s=cloneTick(s);
 const thirsty=s.individuals[0];
 assert.ok(!thirsty.motion.passageYield&&!thirsty.motion.passageWait);
 assert.equal(thirsty.objectTask?.reason,'water');
 assert.equal(thirsty.target,'spring');
});
