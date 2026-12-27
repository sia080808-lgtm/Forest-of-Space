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
 const panel={classList:{remove(){}},dataset:{},parentElement:{append(){}}};
 const noop=()=>{},camera={world:()=>({x:.51,y:.42}),screen:p=>p,visibleHeight:480};
 const ui=ForestFieldUI.mount({F,scene:{camera,vw:360},panel,read:()=>state,
  commit:change=>{state=F.transaction(state,change,()=>true);return true;},notice:noop,
  focus:noop,icon:()=>'',escape:String,thumb:String,layout:noop,browse:noop,
  finish:noop,begin:()=>true,guide:noop,guard:()=>true});
 return {ui,read:()=>state,html:()=>panel.innerHTML};
}
const withPin=fn=>{
 const old=global.document;
 global.document={createElement:()=>({style:{},classList:{toggle(){}},setAttribute(){},remove(){}})};
 try{fn();}finally{if(old)global.document=old;else delete global.document;}
};
test('first moss is a single field gesture, cancelling does not grant materials, keeping and reopening costs nothing',()=>withPin(()=>{
 const s=F.firstGarden(1,{discovery:true});s.worldTick=20;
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
 const [log]=F.FieldCraft.placed(read());a.ok(log);a.doesNotMatch(html(),/보관|꺼내기/);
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
