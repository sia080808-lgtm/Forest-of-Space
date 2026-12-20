const {test}=require('node:test'),assert=require('node:assert/strict');
const web='../../app/src/main/assets/web/';
const Dialogue=require(web+'friend-dialogue'),Voices=require(web+'friend-voices'),Leaves=require(web+'lake-leaves'),F=require(web+'engine');
const ridley={id:'ridley',species:'ridley',personality:{e:1}};
const maria={id:'maria',species:'maria',personality:{e:0}};
function views(key='autumn:0:0',second=key){
 return [{pet:ridley,pos:{x:1.49,y:.50},look:{key,type:'maple'}},
  {pet:maria,pos:{x:1.50,y:.56},look:{key:second,type:'maple'}}];
}
function open(controller,t=0){
 const pair=views();
 for(const dt of [0,.19,.37])controller.advance(t+dt,pair,null,true);
 return controller.advance(t+.54,pair,null,true);
}
test('both friends need to see the same leaf before a turn, and the listener turns before replying',()=>{
 const d=Dialogue.create();
 assert.equal(d.advance(0,views('a','b'),null,true),null);
 assert.equal(d.advance(.2,views('a','b'),null,true),null);
 const first=open(d,1);
 assert.equal(first.id,ridley.id);
 assert.match(first.text,/단풍잎/);
 d.shown(d.advance(1.7,views(),null,true));
 const replyPose=d.gaze(2.1,maria.id,{key:'autumn:0:0'},false,false);
 assert.ok(replyPose===null);
 assert.ok(d.gaze(3.1,maria.id,{key:'autumn:0:0'},false,false).amount>0);
 assert.equal(d.advance(3.14,views(),null,true),null);
 assert.equal(d.advance(3.32,views(),null,true),null);
 assert.equal(d.advance(3.35,views(),null,true).id,maria.id);
 assert.equal(d.gaze(3.34,maria.id,{key:'autumn:0:0'},false,true),null);
});
test('lost view or a new leaf cancels the reply and makes the pair wait before using a fresh first line',()=>{
 const d=Dialogue.create(),first=open(d);
 assert.equal(first.id,ridley.id);
 d.shown(d.advance(.81,views(),null,true));
 assert.equal(d.advance(1.8,views('autumn:0:1'),null,true),null);
 assert.equal(d.advance(2.5,views(),null,true),null);
 assert.equal(open(d,31),null);
 const again=open(d,61);
 assert.ok(again);
 assert.notEqual(again.text,first.text);
 assert.equal(d.advance(63,views(),null,false),null);
});
test('brief separated glances cannot turn into a sustained shared glance',()=>{
 const d=Dialogue.create();
 d.advance(1,views(),null,true);
 d.advance(1.30,views().slice(0,1),null,true);
 assert.equal(d.advance(1.45,views(),null,true),null);
 assert.equal(d.advance(1.64,views(),null,true),null);
 assert.equal(d.advance(1.83,views(),null,true).id,ridley.id);
});
test('all friends have distinct authored lake lines, with individual temperament ordering the preferences',()=>{
 const lines=F.SPECIES.map(([species])=>Voices.candidates({species,personality:{e:0}},'lake','maple')[0].text);
 assert.equal(new Set(lines).size,F.SPECIES.length);
 assert.ok(lines.every(line=>line.includes('단풍잎')));
 const quiet=Voices.candidates({species:'madi',personality:{e:-1}},'greet')[0].text;
 const outgoing=Voices.candidates({species:'madi',personality:{e:1}},'greet')[0].text;
 assert.equal(quiet,'공기가 차네.');
 assert.equal(outgoing,'어, 왔구나. 안녕.');
});
test('the lake listener answers the question that the other friend actually asked',()=>{
 const d=Dialogue.create(),pair=views();
 pair[0].pet={...ridley,personality:{e:0}};
 pair[1].pet={...maria,species:'bonbon'};
 d.advance(0,pair,null,true);
 const question=d.advance(.5,pair,null,true);
 assert.equal(question.text,'저 단풍잎은 어디까지 갈까?');
 d.shown(d.advance(.72,pair,null,true));
 const reply=d.advance(2.55,pair,null,true,undefined,true);
 assert.equal(reply.id,maria.id);
 assert.equal(reply.text,'글쎄. 아직은 물결 따라가네.');
});
test('visible lines cycle across later encounters while an undrawn line remains available',()=>{
 const d=Dialogue.create(),spoken=[];
 const invisible=d.advance(0,passingViews(),null,true);
 d.advance(2,[],null,true);
 for(let t=10;t<10+5*80;t+=80){
  const start=d.advance(t,passingViews(),null,true);
  spoken.push(start.text);
  d.shown(d.advance(t+.24,passingViews(),null,true));
  d.advance(t+3,[],null,true);
 }
 assert.equal(spoken[0],invisible.text);
 assert.equal(new Set(spoken.slice(0,4)).size,4);
});
test('puddle reply waits for the real second footfall of that paired outing',()=>{
 const d=Dialogue.create(),pair=views().map(v=>({...v,look:null}));
 const rain={key:'rain-end-7:paired-10',ids:[maria.id,ridley.id],lead:false,reply:false};
 assert.equal(d.advance(0,pair,rain,true),null);
 const first=d.advance(.5,pair,{...rain,lead:true},true);
 assert.equal(first.id,maria.id);
 d.shown(first);
 assert.equal(d.advance(1.3,pair,{...rain,lead:true},true).id,maria.id);
 assert.equal(d.advance(1.6,pair,{...rain,lead:true,reply:true},true).id,ridley.id);
 assert.equal(d.advance(3,pair,null,true),null);
});
test('one new copy of a drifting leaf has its own identity and reduced motion stays stable',()=>{
 const s=F.create(0,5); F.World.openLake(s);
 s.worldTick=7400;
 const slot=(q)=>q.key.startsWith('autumn:0:');
 assert.notEqual(Leaves.points(s,0).find(slot).key,Leaves.points(s,24).find(slot).key);
 s.settings.reducedMotion=true;
 assert.equal(Leaves.points(s,0).find(slot).key,Leaves.points(s,24).find(slot).key);
});
test('a shore invitation holds one visible leaf and ends when that leaf drifts out or the walk changes',()=>{
 const watch=Leaves.createWatch(),leaf={key:'autumn:0:1',x:1.62,y:.6,alpha:1};
 const otherLeaf={...leaf,key:'autumn:1:3',x:1.35};
 const lead={id:'lead',pos:{x:1.48,y:.60},still:true,leaf};
 const walker={id:'walker',pos:{x:1.38,y:.59},walker:true};
 const actors=[lead,walker],leaves=[otherLeaf,leaf];
 watch.update(0,10,actors,leaves,true);
 assert.equal(watch.reserves(walker.id),false);
 watch.update(.10,10,actors,leaves);
 assert.equal(watch.reserves(walker.id),true);
 watch.update(.36,10,actors,leaves);
 assert.equal(watch.request(.60,10),null);
 assert.equal(watch.request(.98,10).key,leaf.key);
 assert.equal(watch.request(.98,11),null);
 walker.watching=watch.request(.98,10).id;
 watch.update(1,11,actors,leaves);
 assert.equal(watch.look(1.02,walker.id,walker.pos,leaves,false).side,1);
 assert.equal(watch.look(1.02,walker.id,walker.pos,leaves,true).amount,0);
 assert.equal(watch.speech(1.2).text,'저기 봐.');
 watch.update(1.3,11,actors,[otherLeaf]);
 assert.equal(watch.request(1.5,11),null);
 assert.equal(watch.look(1.5,walker.id,walker.pos,leaves,false),null);
});
test('a live lake invitation slows only the current safe stroll and keeps its route and next normal pace',()=>{
 const s=F.create(0,58),a=s.individuals[0],b={...F.clone(a),id:'lake-walker',species:'bonbon',name:'엘리시'};
 s.started=true;s.worldTick=7384;s.environment.tutorialDone=true;s.recruitment.nextAttempt=1e9;
 F.World.openLake(s);Object.assign(s.weather,{kind:'sun',remaining:100,wind:8});
 s.individuals.push(b);
 for(const p of s.individuals)Object.assign(p,{B:60,nutrition:70,energy:83,mood:82,nextObjectChoice:7420,socialUntil:7420,action:'wander'});
 Object.assign(a,{x:1.475,y:.585,stroll:{x:1.475,y:.585,since:7370,arrivedAt:7379,deadline:7430,linger:19,view:true,boatChecked:true}});
 Object.assign(b,{x:1.38,y:.49,stroll:{x:1.38,y:.94,since:7380,deadline:7420,linger:12,amble:true}});
 const regular=F.clone(s),interrupted=F.clone(s);
 const leafWatch={id:1,tick:s.worldTick,key:'autumn:0:0',lead:a.id,other:b.id,point:{x:1.62,y:.60}};
 F.step(regular);F.step(s,{leafWatch});
 assert.equal(b.motion.lakeWatch,1);
 assert.equal(b.motion.kind,'slow');
 assert.ok(b.motion.distance<regular.individuals[1].motion.distance);
 assert.equal(b.stroll.y,.94);
 assert.equal(b.stroll.deadline,7421);
 F.step(s);
 assert.equal(b.motion.kind,'walk');
 assert.equal(b.motion.lakeWatch,undefined);
 delete interrupted.individuals[0].stroll.arrivedAt;
 F.step(interrupted,{leafWatch});
 assert.equal(interrupted.individuals[1].motion.lakeWatch,undefined);
 F.valid(s);
});
test('one tail stays with its speaker when the bubble needs to move to the side',()=>{
 const view={width:385,height:640},speaker={x:147,y:325,foot:{x:150,y:378},radius:20};
 assert.deepEqual(Dialogue.layout(view,speaker,115,[]),{left:89.5,top:295,join:147,side:0});
 const partner={x:147,y:274,foot:{x:148,y:330},radius:25};
 const side=Dialogue.layout(view,speaker,115,[partner]);
 assert.ok(side.side);
 const blocked={x:0,y:0,foot:{x:160,y:350},radius:160};
 assert.equal(Dialogue.layout(view,speaker,115,[blocked]),null);
 assert.equal(side.join,speaker.y);
});
test('a reply cannot appear for a first line that was off screen, even with motion reduced',()=>{
 const d=Dialogue.create();
 open(d);
 assert.equal(d.advance(2.4,views(),null,true,undefined,true),null);
 const a=open(d,63);
 assert.ok(a);
 d.shown(d.advance(63.7,views(),null,true));
 assert.equal(d.advance(65.5,views(),null,true,undefined,true).id,maria.id);
});
test('an ordinary engine walk produces a conversation with the lake still locked',()=>{
 const s=F.create(0,18),a=s.individuals[0],b={...F.clone(a),id:'walk-friend',species:'bonbon',name:'엘리시'};
 const Friends=require(web+'friendship'),controller=Dialogue.create(),shown=new Set();
 s.started=true;s.worldTick=180;s.environment.tutorialDone=true;
 Object.assign(s.weather,{kind:'sun',remaining:100,wind:8});
 s.individuals.push(b);
 for(const [p,x] of [[a,.52],[b,.92]])Object.assign(p,{x,y:.88,B:57,energy:82,mood:82,nutrition:67,nextObjectChoice:250});
 assert.equal(F.World.lakeOpen(s),false);
 for(let i=0;i<12;i++){
  F.step(s);
  for(let frame=0;frame<10;frame++){
   const t=i+frame*.1,vis=s.individuals.map(p=>({pet:p,pos:p,together:Friends.pose(s,p)?.conversation}));
   for(const v of vis)controller.gaze(t,v.pet.id,null,!!v.pet.motion.distance,false,v.together);
   const line=controller.advance(t,vis,null,true);
   if(line?.alpha>.3){controller.shown(line);shown.add(line.id);}
  }
 }
 assert.deepEqual([...shown].sort(),[a.id,b.id].sort());
 assert.ok(s.events.some(e=>e.type==='friendship'&&e.activity==='walk'));
});
test('walkers belonging to different outings cannot exchange lines',()=>{
 const d=Dialogue.create(),pair=views().map((v,i)=>({...v,look:null,together:{kind:'walk',key:'walk:'+i}}));
 for(const t of [0,.2,.4,.6,1])assert.equal(d.advance(t,pair,null,true),null);
});
function passingViews(){
 return [{pet:ridley,pos:{x:.4,y:.7},pass:{dx:.065,dy:0}},
  {pet:maria,pos:{x:.58,y:.75},pass:{dx:-.065,dy:0}}];
}
test('a close walking pair recalls a recorded shared shelf, once per rest in this scene',()=>{
 const d=Dialogue.create(),pair=passingViews(),shelf={id:'stone-shelf-2',x:.49,y:.72};
 const other={...shelf,id:'stone-shelf-3'};
 for(const v of pair)v.pass.leisure=true;
 const [a,b]=pair,ids=F.Objects.pairKey(a.pet,b.pet);
 const s={worldTick:450,objects:{friendships:{[ids]:{shelfRests:{[shelf.id]:{count:1,last:440}}}}}};
 const recall=(p,q,expected)=>Dialogue.shelfRecall(s,[other,shelf],p,q,expected);
 assert.equal(recall(a,b),null,'leaving a shared rest does not immediately repeat it');
 s.worldTick=500;
 assert.deepEqual(recall(a,b),{id:shelf.id,last:440});
 assert.equal(Dialogue.shelfRecall(s,[other],a,b),null);
 assert.equal(recall(a,{...b,pos:{x:.83,y:.82}}),null);
 assert.equal(recall(a,{...b,pet:{id:'visitor'}}),null);
 assert.equal(recall(a,{...b,pass:{...b.pass,leisure:false,busy:true}}),null);
 const advance=(t,vs=pair)=>d.advance(t,vs,null,true,undefined,false,recall);
 const first=advance(0);
 assert.match(first.text,/같이 쉬었던 선반/);
 d.shown(advance(.26));
 d.gaze(.74,b.pet.id,null,true,false,null,b.pass);
 assert.match(advance(1.32).text,/기억/);
 advance(3,[]);
 assert.doesNotMatch(advance(80).text,/선반/);
});
test('a quiet listener sometimes nods after a visible greeting, with normal text in reduced motion',()=>{
 const d=Dialogue.create();
 for(const [i,t] of [0,80,160,240,320,400,480,560].entries()){
  const [a,b]=passingViews();
  a.pet={...ridley,species:'bonbon'};
  const pair=[a,b],reduced=i===5;
  d.advance(t,pair,null,true,undefined,reduced);
  d.shown(d.advance(t+.25,pair,null,true,undefined,reduced));
  d.gaze(t+.71,b.pet.id,null,true,reduced,null,b.pass);
  const reply=d.advance(t+1.30,pair,null,true,undefined,reduced);
  const pose=d.gaze(t+1.58,b.pet.id,null,true,reduced,null,b.pass);
  if(i===2||i===7){
   assert.equal(reply,null);
   assert.equal(pose.kind,'reply-nod');
   assert.ok(pose.nod>.95);
   assert.equal(d.advance(t+1.62,pair,null,true),null);
  }else{
   assert.equal(reply.id,b.pet.id);
   assert.notEqual(pose?.kind,'reply-nod');
   d.shown(d.advance(t+1.58,pair,null,true,undefined,reduced));
  }
  d.advance(t+3,[],null,true);
 }
});
test('independent walkers greet and respond while moving, with a longer pause before repeating the greeting',()=>{
 const d=Dialogue.create(),pair=passingViews();
 assert.deepEqual(d.advance(0,pair,null,true),{id:ridley.id,text:'어, 오랜만이네.',alpha:.01});
 d.shown(d.advance(.23,pair,null,true));
 assert.ok(d.gaze(.72,maria.id,null,true,false,null,pair[1].pass).amount>.08);
 d.advance(.93,pair,null,true);
 assert.equal(d.advance(.99,[pair[0],{...pair[1],pass:null}],null,true),null);
 assert.equal(d.advance(1.01,pair,null,true).id,ridley.id);
 pair[0].pos.x=.51;
 pair[1].pos.x=.47;
 assert.equal(d.advance(1.3,pair,null,true).id,maria.id);
 assert.equal(d.advance(1.6,pair,null,true).text,'돌아와서 또 봐.');
 // 1.3.146: the two were looking at the same kind of thing, so one of them adds a closing line
 assert.equal(d.advance(2.7,pair,null,true).text,'음, 그런가.');
 assert.equal(d.advance(4.3,pair,null,true),null);
 assert.equal(d.advance(30,passingViews(),null,true),null);
 assert.equal(d.advance(80,passingViews(),null,true).id,ridley.id);
});
test('a hurried walker acknowledges the greeting without stopping for a reply',()=>{
 const d=Dialogue.create(),pair=passingViews();
 pair[1].pass.busy=true;
 pair[1].pass.destination='spring';
 assert.equal(d.advance(0,pair,null,true).text,'어, 오랜만이네.');
 d.shown(d.advance(.23,pair,null,true));
 assert.ok(d.gaze(.72,maria.id,null,true,false,null,pair[1].pass).amount>.08);
 assert.equal(d.advance(1.3,pair,null,true),null);
});
test('a resting friend turns and answers a nearby walker without sharing an outing',()=>{
 const d=Dialogue.create(),[walker,friend]=passingViews();
 const resting={...friend,pos:{x:.53,y:.75},pass:null,attentive:'rest'};
 assert.equal(d.advance(0,[walker,{...resting,attentive:null}],null,true),null);
 const pair=[walker,resting];
 assert.equal(d.advance(.2,pair,null,true).text,'많이 걸었어?');
 d.shown(d.advance(.43,pair,null,true));
 const reaction=d.gaze(.92,friend.pet.id,null,false,false,null,null,'rest');
 assert.ok(reaction.amount>.4);
 assert.equal(reaction.side,-1);
 assert.equal(d.advance(1.8,pair,null,true).text,'앉든가.');
});
test('attention must persist while two friends linger and other activities can cancel the answer',()=>{
 const d=Dialogue.create(),pair=passingViews().map(v=>({...v,pass:null,attentive:'idle'}));
 assert.equal(d.advance(0,pair,null,true),null);
 assert.equal(d.advance(.4,pair,null,true),null);
 assert.equal(d.advance(.8,pair,null,true).text,'어, 오랜만이네.');
 d.shown(d.advance(1.05,pair,null,true));
 pair[1].attentive=null;
 assert.equal(d.advance(2.4,pair,null,true,undefined,true),null);
});
test('a greeting that could not be drawn does not use the ordinary pair cooldown',()=>{
 const d=Dialogue.create(),pair=passingViews();
 assert.equal(d.advance(0,pair,null,true).id,ridley.id);
 assert.equal(d.advance(1.2,pair,null,true),null);
 assert.equal(d.advance(5,pair,null,true).id,ridley.id);
});
test('the reply names a current spring destination and stays stable once it is on screen',()=>{
 for(const changedBeforeReply of [true,false]){
  const d=Dialogue.create(),pair=passingViews();
  pair[1].pass.destination='spring';
  assert.equal(d.advance(0,pair,null,true).text,'어, 어디 가?');
  d.shown(d.advance(.23,pair,null,true));
  if(changedBeforeReply)pair[1].pass.destination=null;
  const expected=changedBeforeReply?'이따 봐.':'샘터 쪽이야.';
  assert.equal(d.advance(1.3,pair,null,true,undefined,true).text,expected);
  pair[1].pass.destination=null;
  assert.equal(d.advance(1.6,pair,null,true,undefined,true).text,expected);
 }
});
test('following or parallel routes outside greeting distance do not start a passing exchange',()=>{
 const following=passingViews(),distant=passingViews(),d=Dialogue.create();
 following[1].pass.dx=.02;
 distant[1].pos.y=.825;
 assert.equal(d.advance(0,following,null,true),null);
 assert.equal(d.advance(1,distant,null,true),null);
});
function parallelViews(){
 return passingViews().map((v,i)=>({...v,pos:{x:.4+i*.045,y:.7+i*.08},pass:{dx:.065,dy:0,leisure:true}}));
}
test('side-by-side leisure walkers need a steady stretch before an exchange, with no prompt for followers or care trips',()=>{
 const d=Dialogue.create(),pair=parallelViews();
 for(const t of [0,.2,.4])assert.equal(d.advance(t,pair,null,true),null);
 assert.equal(d.advance(.62,pair,null,true).text,'네 걸음이 빠르네.');
 d.shown(d.advance(.85,pair,null,true));
 assert.ok(d.gaze(1.3,maria.id,null,true,false,null,pair[1].pass).amount>.08);
 assert.equal(d.advance(2.2,pair,null,true).text,'옆으로 갈게.');
 for(const invalid of ['following','care']){
  const controller=Dialogue.create(),noGreeting=parallelViews();
  if(invalid==='following')noGreeting[1].pos={x:.50,y:.70};
  else noGreeting[1].pass.leisure=false;
  for(const t of [0,.2,.4,.62,.85,1.1])assert.equal(controller.advance(t,noGreeting,null,true),null);
 }
});
test('two friends can talk at the same shore spot and rearm only after visibly parting',()=>{
 const d=Dialogue.create(),pair=passingViews().map((v,i)=>({...v,pos:{x:.4+i*.295,y:.7},pass:null,attentive:'idle',place:'shore'}));
 for(const t of [0,.2,.4,.6])assert.equal(d.advance(t,pair,null,true),null);
 assert.equal(d.advance(.8,pair,null,true).text,'여기선 물결이 잘 보여.');
 d.shown(d.advance(1.05,pair,null,true));
 assert.equal(d.advance(2.4,pair,null,true,undefined,true).text,'응. 물 좀 더 보고 갈래.');
 assert.equal(d.advance(4.4,pair,null,true),null);
 for(const t of [71,71.2,71.4,71.6,71.8])assert.equal(d.advance(t,pair,null,true),null);
 assert.equal(d.advance(72,[pair[0],{...pair[1],pos:{x:.85,y:.7}}],null,true),null);
 for(const t of [73,73.2,73.4,73.6])assert.equal(d.advance(t,pair,null,true),null);
 assert.equal(d.advance(73.8,pair,null,true).id,ridley.id);
});
test('a side-by-side reply changes if their routes diverge before the speaking turn',()=>{
 const d=Dialogue.create(),pair=parallelViews();
 for(const t of [0,.2,.4,.62])d.advance(t,pair,null,true);
 d.shown(d.advance(.85,pair,null,true));
 pair[1].pass.dy=.04;
 assert.equal(d.advance(2.2,pair,null,true,undefined,true).text,'이따 봐.');
});
test('a paired puddle footfall can take the speech turn from a passing greeting',()=>{
 const d=Dialogue.create(),pair=passingViews();
 const c={pet:{...ridley,id:'rain-a'},pos:{x:.32,y:.6}},e={pet:{...maria,id:'rain-b'},pos:{x:.32,y:.66}};
 const rain={key:'puddle',ids:[c.pet.id,e.pet.id],lead:true,reply:false};
 assert.equal(d.advance(0,pair,null,true).id,ridley.id);
 assert.equal(d.advance(.23,[...pair,c,e],rain,true).id,c.pet.id);
});
test('a lone friend thinks while going about its normal activity and has a gap after a visible thought',()=>{
 const d=Dialogue.create(),v={pet:ridley,pos:{x:.33,y:.51},think:'hurry'};
 assert.equal(d.advance(0,[v],null,true),null);
 assert.equal(d.advance(3.3,[v],null,true),null);
 const first=d.advance(3.5,[v],null,true);
 assert.equal(first.id,ridley.id);
 assert.equal(first.thought,true);
 d.shown(d.advance(3.8,[v],null,true));
 assert.equal(d.advance(4.3,[{...v,think:null}],null,true),null);
 assert.equal(d.advance(14.8,[v],null,true),null);
 const again=d.advance(15.1,[{...v,think:'sip'}],null,true);
 assert.match(again.text,/물|모금|목/);
 assert.notEqual(first.text,again.text);
});
test('a pair can preempt a thought and reserves the listener pause',()=>{
 const d=Dialogue.create(),v={...views()[0],look:null,think:'idle'};
 d.advance(0,[v],null,true);
 assert.equal(d.advance(3.5,[v],null,true).thought,true);
 const pair=views().map(z=>({...z,think:'idle'}));
 assert.equal(d.advance(3.7,pair,null,true),null);
 d.advance(3.9,pair,null,true);
 const first=d.advance(4.1,pair,null,true);
 assert.equal(first.id,ridley.id);
 assert.equal(first.thought,undefined);
 d.shown(d.advance(4.4,pair,null,true));
 assert.equal(d.advance(5.9,pair,null,true),null);
 assert.equal(d.advance(6,pair,null,false),null);
});
test('the optional friend speech preference validates separately from life notices in older saves',()=>{
 const s=F.create(0,30);
 s.settings.showSpeech=false;
 let migrated=F.migrate(F.clone(s));
 assert.equal(migrated.settings.showSpeech,false);
 assert.notEqual(migrated.settings.showFriendSpeech,false);
 s.settings.showFriendSpeech=false;
 migrated=F.migrate(F.clone(s));
 assert.equal(migrated.settings.showFriendSpeech,false);
 s.settings.showFriendSpeech='false';
 assert.throws(()=>F.valid(s),/설정/);
});

// 1.3.146: every line of the five commonest situations carries a personality point. Length reads as liveliness,
// the ending as caution, where it looks as warmth — so two friends of the same kind do not sound alike.
test('1.3.146: a personality point picks the line, and species keep their own words',()=>{
 const say=(species,personality,intent)=>Voices.candidates({species,personality},intent)[0].text;
 for(const [species] of F.SPECIES)for(const intent of ['rest','walk','greet','askRest','walkTogether']){
  const lively=say(species,{a:1,c:-1,e:0},intent),quiet=say(species,{a:-1,c:-1,e:-1},intent);
  assert.notEqual(lively,quiet,species+' '+intent);
  assert.ok(lively.length<quiet.length,species+' '+intent+': the lively friend says it shorter');
 }
 // The same personality in ten friends still sounds like ten friends.
 for(const intent of ['rest','greet','askRest']){
  const lines=F.SPECIES.map(([species])=>say(species,{a:1,c:0,e:1},intent));
  assert.equal(new Set(lines).size,F.SPECIES.length,intent);
 }
 const careful=say('bosong',{a:-1,c:1,e:0},'askRest'),warm=say('bosong',{a:0,c:0,e:1},'askRest');
 assert.match(careful,/려나|인가|\?$/);
 assert.notEqual(careful,warm);
});
test('1.3.146: warmth speaks first and caution listens',()=>{
 const walker=(id,species,personality,x)=>({pet:{id,species,personality},pos:{x,y:.7},pass:{dx:x<.5?.065:-.065,dy:0}});
 const first=(a,b)=>Dialogue.create().advance(0,[a,b],null,true).id;
 assert.equal(first(walker('shy','ridley',{a:0,c:1,e:0},.4),walker('open','maria',{a:0,c:0,e:0},.58)),'open');
 assert.equal(first(walker('open','ridley',{a:0,c:0,e:0},.4),walker('shy','maria',{a:0,c:1,e:0},.58)),'open');
 // Warmth still outweighs caution when both are high.
 assert.equal(first(walker('warm','ridley',{a:0,c:1,e:1},.4),walker('plain','maria',{a:0,c:0,e:0},.58)),'warm');
});
test('1.3.146: a talk reaches its third line when both look at the same kind of thing',()=>{
 const walker=(id,species,personality,x)=>({pet:{id,species,personality},pos:{x,y:.7},pass:{dx:x<.5?.065:-.065,dy:0}});
 const run=(a,b,bond)=>{
  const d=Dialogue.create(),pair=[a,b],at=t=>d.advance(t,pair,null,true,()=>bond);
  at(0);d.shown(at(.25));d.gaze(.72,b.pet.id,null,true,false,null,b.pass);
  at(1.3);at(1.6);
  const closing=at(2.7);
  at(4.4);
  return {closing,done:d.finished()};
 };
 const near=run(walker('a','ridley',{a:0,c:0,e:0},.4),walker('b','maria',{a:0,c:0,e:0},.58),0);
 assert.ok(near.closing&&near.closing.id==='a','a close friend answers with a third line');
 assert.deepEqual(near.done,[['a','b']],'the finished talk is handed to the app');
 const far=run(walker('a','ridley',{a:1,c:-1,e:1},.4),walker('b','maria',{a:-1,c:1,e:-1},.58),0);
 assert.equal(far.closing,null,'friends who look at different things just say their piece');
 assert.equal(far.done,null);
 // Once they have known each other a while, even the mismatched pair follows along.
 const known=run(walker('a','ridley',{a:1,c:-1,e:1},.4),walker('b','maria',{a:-1,c:1,e:-1},.58),16);
 assert.ok(known.closing,'a long friendship carries a talk across different temperaments');
 assert.deepEqual(known.done,[['a','b']]);
});
test('1.3.146: friendship keeps a running total across pouches',()=>{
 const s=F.create(0,7);s.started=true;s.environment.tutorialDone=true;s.recruitment.nextAttempt=1e9;
 const a=s.individuals[0],b={...F.clone(a),id:'p-b',species:'bonbon',name:'b',x:.3,y:.3,active:true};
 s.individuals.push(b);
 for(const p of [a,b])p.visualStage=3;
 const seen=[];
 for(let i=0;i<26;i++){s.worldTick+=200;if(F.Objects.awardAffinity(s,a,b))seen.push([F.Objects.affinity(s,a,b),F.Objects.affinityTotal(s,a,b)]);}
 assert.deepEqual(seen[7],[0,8],'points return to zero when the pouch is handed over');
 assert.deepEqual(seen[8],[1,9],'the total keeps counting');
 F.valid(s);
 const old={...s.objects.friendships[F.Objects.pairKey(a,b)]};
 delete old.total;
 s.objects.friendships[F.Objects.pairKey(a,b)]=old;
 F.valid(s);
 assert.equal(F.Objects.affinityTotal(s,a,b),old.points,'a save from before 1.3.146 falls back to points');
});

// 1.3.147: the first line already split by personality, but every friend answered with the same shared lines.
test('1.3.147: a reply follows the answering friend\'s personality, in that species\' own words',()=>{
 const SPECIES=['ridley','bonbon','neolbi','bosong','jureong','duri','superbum','maria','dico','madi'];
 const BACKS=['greetBack','restBack','walkBack','passBack','waitBack'];
 const line=(sp,intent,v)=>Voices.candidates({species:sp,personality:v},intent)[0].text;
 const lively={a:1,c:-1,e:0},quiet={a:-1,c:-1,e:-1},warm={a:0,c:0,e:1};
 for(const sp of SPECIES)for(const intent of BACKS){
  const own=Voices.candidates({species:sp,personality:lively},intent).filter(l=>l.axes);
  assert.equal(own.length,6,sp+'/'+intent+' needs six lines with a personality point');
  // liveliness reads as length, the same rule the opening lines follow
  assert.ok(line(sp,intent,lively).length<line(sp,intent,quiet).length,sp+'/'+intent+' lively line must be shorter');
  assert.notEqual(line(sp,intent,lively),line(sp,intent,warm),sp+'/'+intent+' must not collapse to one line');
 }
 // and the ten species must not answer with the same sentence
 for(const intent of BACKS)for(const v of [lively,quiet,warm]){
  const said=SPECIES.map(sp=>line(sp,intent,v));
  assert.equal(new Set(said).size,said.length,intent+' replies repeat across species: '+said.join(' / '));
 }
});
