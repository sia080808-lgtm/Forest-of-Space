const {test}=require('node:test'),a=require('node:assert/strict'),path=require('node:path');
const web=path.resolve(__dirname,'../../app/src/main/assets/web'),F=require(web+'/engine'),A=require(web+'/admin');
require(web+'/forest-field-ui');
function open(){
 const s=F.create(0,341);s.started=true;s.environment.tutorialDone=true;s.sunlight.balance=400;
 for(const id of ['lakeshore','south','creek','meadow','lower'])A.run(F,s,'area',id,true);
 return s;
}
function session(initial){
 let state=initial;
 const nodes=[],panel={classList:{remove(){}},dataset:{},parentElement:{append(n){nodes.push(n);}}};
 const noop=()=>{},camera={follow:noop,vw:360,world:()=>({x:.51,y:.42}),screen:p=>({x:165,y:250}),visibleHeight:480};
 const ui=ForestFieldUI.mount({F,scene:{camera,vw:360,cameraChanged:noop},panel,read:()=>state,
  commit:change=>{state=F.transaction(state,change,()=>true);return true;},notice:noop,
  focus:noop,icon:()=>'',escape:String,thumb:String,layout:noop,browse:noop,
  finish:noop,begin:()=>true,guide:noop,guard:()=>true});
 return {ui,read:()=>state,html:()=>panel.innerHTML,labels:()=>nodes.find(n=>n.className==='fc-labels')?.children||[]};
}
const withPin=fn=>{
 const old=global.document;
 global.document={createElement:()=>({children:[],offsetWidth:110,append(n){this.children.push(n);},replaceChildren(){this.children=[];},style:{setProperty(){}},classList:{toggle(){}},setAttribute(){},remove(){}})};
 try{fn();}finally{if(old)global.document=old;else delete global.document;}
};
test('first moss is a single field gesture, cancelling does not grant materials, keeping and reopening costs nothing',()=>withPin(()=>{
 const s=F.firstGarden(1,{discovery:true,rockStart:false});s.worldTick=20;
 const {ui,read,html}=session(s);
 ui.open('small-moss');ui.handle('close');a.equal(F.FieldCraft.items(read()).length,0);
 ui.open('small-moss');ui.handle('place');a.match(html(),/그대로 두기/);
 const all=F.FieldCraft.placed(read());a.equal(all.length,5);a.equal(new Set(all.map(p=>p.x)).size,5);
 ui.handle('pass');a.equal(F.FieldCraft.candidates(read()).length,0);
 ui.handle('edit',all[0].id);ui.handle('confirm','0');ui.handle('make');ui.handle('make');
 a.equal(F.FieldCraft.items(read()).length,0);a.ok(F.Objects.patch(read(),'moss'));
 a.equal(read().sunlight.balance,0);F.valid(F.migrate(F.clone(read())));
}));
test('natural decoration purchases land directly and moving never spends twice',()=>{
 const {ui,read,html}=session(open());
 ui.open('log');a.doesNotMatch(html(),/보관|꺼내기/);ui.handle('place');
 const [log]=F.FieldCraft.placed(read());a.ok(log);a.match(html(),/보관하기/);
 ui.handle('move');ui.tap({x:.43,y:.38},false);ui.handle('place');
 a.equal(read().sunlight.balance,396);a.equal(F.FieldCraft.find(read(),log.id).x,.43);F.valid(read());
});
test('the fifth wet slab offers the crossing, dry slabs cannot replace any of the five',()=>withPin(()=>{
 for(const wet of [false,true]){
  const s=open(),ids=[];
  for(let i=0;i<5;i++)ids.push(F.buyNatural(s,'slab',{x:.5,y:!wet&&i===4?2.21:2.23+i*.022}).id);
  const {ui,read,html}=session(s);ui.handle('edit',ids[0]);
  if(!wet){a.doesNotMatch(html(),/data-action="field-confirm"/);continue;}
  a.match(html(),/data-action="field-confirm"/);ui.handle('confirm','0');a.match(html(),/징검다리 만들기/);
  const before=F.World.streamCrossings(read()).length;ui.handle('make');
  a.equal(F.World.streamCrossings(read()).length,before+1);a.equal(read().sunlight.balance,385);F.valid(read());
 }
}));
test('every shop natural has its own artwork at its declared size',async()=>{
 const {loadImage}=require('@napi-rs/canvas');
 const specs=Object.values(F.FieldCraft.MATERIALS);
 a.equal(new Set(specs.map(q=>q.art)).size,specs.length);
 for(const q of specs){
  const img=await loadImage(path.join(web,q.art));
  a.deepEqual(q.atlas,[img.width,img.height],q.type);a.equal(q.interim,false,q.type);
 }
});
test('the stone label names the result and opens a reversible preview above the group',()=>withPin(()=>{
 const s=open();
 for(const [i,t] of ['round-stone','slab','boulder'].entries())F.buyNatural(s,t,{x:.54+i*.06,y:.4});
 const {ui,labels,html,read}=session(s);
 ui.update();ui.hints();
 a.deepEqual(labels().map(b=>b.textContent),['햇살 바위 만들기']);
 labels()[0].onclick();a.match(html(),/완성 미리보기/);a.equal(F.FieldCraft.items(read()).length,3);
 ui.handle('pass');ui.update();a.equal(labels().length,0);a.equal(F.FieldCraft.items(read()).length,3);
}));
test('several valid uses of the same stone open a list, including the regional result',()=>withPin(()=>{
 const s=open();
 for(const [i,t] of ['boulder','boulder','slab','slab'].entries())F.buyNatural(s,t,{x:1.55+i*.04,y:1.72});
 const {ui,labels,html}=session(s);ui.update();ui.hints();
 a.deepEqual(labels().map(b=>b.textContent),['조합 3가지 보기']);
 labels()[0].onclick();for(const name of ['바위틈','바위쉼터','돌 선반'])a.ok(html().includes(name));
 a.equal((html().match(/data-action="field-confirm"/g)||[]).length,3);
}));
test('a loose cluster rejected by the final geometry has no misleading label',()=>withPin(()=>{
 const s=open();
 for(const x of [.5,.32,.66,.67,.68])F.FieldCraft.add(s,'small-moss',{x,y:.4});
 const {ui,labels}=session(s);ui.update();ui.hints();a.equal(labels().length,0);
}));
test('tree conversion explicitly names the tree, preserves it until confirmed and uses its root',()=>withPin(()=>{
 const s=open();s.shelters.unlocked=true;
 const tree=F.Trees.active(s).find(t=>t.id==='cherry-1');
 const ids=[[-.1,.04,'round-stone'],[.1,.04,'round-stone'],[-.06,.07,'dry-grass'],[.06,.07,'dry-grass']]
  .map(([dx,dy,t])=>F.buyNatural(s,t,{x:tree.x+dx,y:tree.y+dy}).id);
 const {ui,html,read}=session(s);ui.handle('edit',ids[0]);a.match(html(),/산벚나무 1 자리/);
 ui.handle('confirm','0');a.match(html(),/그늘이 사라지고/);a.ok(F.Trees.active(read()).some(t=>t.id===tree.id));
 ui.handle('make');a.equal(F.Trees.active(read()).some(t=>t.id===tree.id),false);
 a.equal(F.FieldCraft.items(read()).length,0);F.valid(F.migrate(F.clone(read())));
}));
test('new garden: two free boulders, first rain, cancel and transplant, confirm and welcome Ellisii',()=>withPin(()=>{
 const start=F.firstGarden(0,{discovery:true});start.started=true;
 const {ui,read,html}=session(start),M=F.RockMoss,C=F.FieldCraft;
 a.equal(F.claimStarterMoss(start),false);
 ui.open('boulder');ui.handle('place');ui.handle('more');ui.handle('place');
 a.match(html(),/바위틈 만들기/);ui.handle('make');
 a.equal(read().sunlight.balance,0);a.ok(F.Objects.patch(read(),'crevice'));
 for(let i=0;i<520&&!read().firstDay.starter.complete;i++){
  F.step(read());a.notEqual(read().weather.kind,'rain');
  if(read().recruitment.visitor?.ready){
   a.equal(read().recruitment.visitor.species,'dico');F.settleVisit(read());
  }
 }
 a.ok(read().firstDay.starter.complete);
 for(let i=0;i<35;i++)F.step(read());
 a.equal(M.count(read(),'crevice'),5);a.equal(read().weather.kind,'rain');
 ui.fromStone('crevice');ui.handle('amount','1');ui.handle('close');
 a.equal(M.count(read(),'crevice'),5);a.equal(C.stock(read(),'small-moss'),0);
 ui.fromStone('crevice');ui.handle('place');a.match(html(),/이끼 자리 만들기/);
 a.equal(M.count(read(),'crevice'),0);ui.handle('make');
 a.ok(F.Objects.patch(read(),'moss'));
 for(let i=0;i<550&&read().recruitment.settled.length<2;i++){
  F.step(read());
  if(read().recruitment.visitor?.ready){
   a.equal(read().recruitment.visitor.species,'bonbon');F.settleVisit(read());
  }
 }
 a.equal(read().recruitment.settled.length,2);F.valid(F.migrate(F.clone(read())));
}));
