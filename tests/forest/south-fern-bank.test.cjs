'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {createCanvas,loadImage}=require('@napi-rs/canvas');
const web=__dirname+'/../../app/src/main/assets/web/';
const F=globalThis.Forest=require(web+'engine.js'),W=F.World;
const Waterway=globalThis.ForestWaterway=require(web+'waterway.js');
globalThis.ForestEffects=require(web+'world-effects.js');
globalThis.ForestTreeWind=require(web+'tree-wind.js');
const art=require(web+'regional-art.js').south;
const atlas=loadImage(web+'assets/forest/regions/bamboo-grove/sprites/north-bamboo-understory.webp');
const view={x0:.70,x1:1.34,y0:1.89,y1:2.74};
const width=Math.ceil((view.x1-view.x0)*360),height=Math.ceil((view.y1-view.y0)*576);
async function setup(){
 const s=F.create(0,410);
 s.worldTick=7200;W.openLake(s);s.sunlight.balance=1900;
 F.unlockArea(s,'south');F.unlockArea(s,'creek');F.buyWaterwayKit(s);
 Object.assign(s.weather,{wind:53,wind_dir:0,kind:'sun',transition:0});
 s.settings.reducedMotion=true;
 const draft=F.clone(s.world.waterway);
 for(const i of [5,6,7])draft.points[i].y+=.18;
 const sc={assets:{bambooUnderstory:await atlas},camera:{z:1},phase:.95};
 function draw(state,streamPreview){
  const c=createCanvas(width,height).getContext('2d');
  c.translate(-view.x0*360,-view.y0*576);
  art.ferns({...sc,streamPreview},c,360,576,state,{id:'summer',blend:1},view);
  return Buffer.from(c.getImageData(0,0,width,height).data.buffer);
 }
 return {s,sc,draft,draw};
}
// Measure the distribution of the actual painted leaves below the permanent
// crowns. Merely hiding some foliage at an edited waterline is insufficient.
function centre(ink){
 let sum=0,moment=0;
 for(let i=3;i<ink.length;i+=4){
  sum+=ink[i];moment+=ink[i]*Math.floor(i/4/width);
 }
 assert(sum>255*100);
 return moment/sum;
}
test('bank leaves follow the edited bend, compare with the original and survive reopening',async()=>{
 const {s,draft,draw}=await setup(),save=JSON.stringify(s);
 const guideLayout=F.previewWaterway(s,draft);
 const edit={mode:'path',comparing:false,draft,guideLayout,guide:Waterway.geometry(guideLayout)};
 const original=draw(s),preview=draw(s,edit);
 assert(centre(preview)>centre(original)+8);
 edit.comparing=true;
 assert(draw(s,edit).equals(original));
 assert(draw(s).equals(original));
 assert.equal(JSON.stringify(s),save);
 const moved=F.transaction(s,t=>F.setWaterway(t,draft),()=>true);
 assert(draw(moved).equals(preview));
 assert(draw(F.migrate(F.clone(moved))).equals(preview));
});
test('reduced motion and temporary high water preserve the custom bank and saved roots',async()=>{
 const {s,sc,draft,draw}=await setup();
 F.setWaterway(s,draft);
 const roots=F.clone(F.SouthFerns.active(s)),dry=draw(s);
 sc.phase+=3;
 assert(draw(s).equals(dry));
 for(let i=0;i<40;i++)W.updateStreamWater(s,1);
 assert(W.streamClosed(s));
 const flooded=JSON.stringify(s);
 // Floodwater is painted over the bank in a later pass. It must not move
 // the underlying fern layer outward and back with every change in level.
 assert(draw(s).equals(dry));
 assert.equal(JSON.stringify(s),flooded);
 assert.deepEqual(F.SouthFerns.active(s),roots);
 for(let i=0;i<60;i++)W.updateStreamWater(s,0);
 assert.equal(W.streamSpread(s),0);
 assert(draw(s).equals(dry));
});

test('every painted bank root is selectable, moves once and stays put after a channel edit and reload',async()=>{
 const {s,sc,draft}=await setup(),P=F.WildPlants,S=F.SouthFerns;
 const cards=require(web+'object-cards.js');
 function painted(v){
  const c=createCanvas(width,height).getContext('2d'),seen=new Set();
  art.ferns(sc,c,360,576,v,{id:'summer',blend:1},view,p=>{if(p.form===5)seen.add(p.id);});
  return seen;
 }
 const before=painted(s),rows=P.list(s,'south');
 assert.ok(before.size>4);
 for(const id of before)assert.ok(id&&rows.some(q=>q.id===id),id);
 const src=rows.find(q=>q.id==='sf-bank-94'),point={x:1.01,y:2.93};
 assert.ok(before.has(src.id));assert.match(cards.render(s,src.id),/move-south-fern/);
 const tx=(v,fn)=>F.transaction(v,fn,()=>true);
 const moved=tx(s,n=>P.place(n,src.key,point));
 assert.ok(!painted(moved).has(src.id));
 assert.ok(!S.bankRoots(moved).some(p=>p.id===src.id));
 const v=F.migrate(tx(moved,n=>F.setWaterway(n,draft)));F.valid(v);
 const found=P.list(v,'south').filter(p=>p.id===src.id);
 assert.equal(found.length,1);assert.equal(F.Space.distance(found[0],point),0);
 const split=tx(v,n=>P.place(n,src.key,{x:1.4,y:2.94},true));
 const cut=F.migrate(tx(split,n=>P.cut(n,found[0])));F.valid(cut);
 assert.ok(!P.list(cut,'south').some(p=>p.id===src.id));
 assert.equal(S.active(cut).find(p=>p.id==='sf-div-1').form,5);
 assert.ok(painted(s).has(src.id));
});

test('dividing an untouched shore plant preserves the original, cutting it leaves only the child',async()=>{
 const {s}=await setup(),P=F.WildPlants,S=F.SouthFerns;
 const q=S.bankRoots(s).find(p=>p.shore&&!p.rush);
 const mother=P.list(s,'south').find(p=>p.id===q.id);
 const divided=F.transaction(s,n=>P.place(n,mother.key,{x:1.01,y:2.93},true),()=>true);
 assert.ok(S.bankRoots(divided).some(p=>p.id===q.id));
 const after=F.migrate(F.transaction(divided,n=>P.cut(n,mother),()=>true));F.valid(after);
 assert.ok(!S.bankRoots(after).some(p=>p.id===q.id));
 assert.ok(S.active(after).some(p=>p.id==='sf-div-1'&&p.shore));
});
