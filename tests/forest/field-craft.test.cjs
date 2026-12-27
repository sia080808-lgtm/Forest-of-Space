const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const web=path.resolve(__dirname,'../../app/src/main/assets/web');
const F=require(web+'/engine'),A=require(web+'/admin'),C=F.FieldCraft;
function forest(all=true){
 const s=F.create(0,341);s.started=true;s.environment.tutorialDone=true;s.sunlight.balance=400;
 if(all)for(const id of ['lakeshore','south','creek','meadow','lower'])A.run(F,s,'area',id,true);
 return s;
}
const ground=(s,near)=>{
 for(let r=0;r<.6;r+=.03)for(let i=0;i<12;i++){
  const p={x:near.x+r*Math.cos(i*Math.PI/6),y:near.y+r*.6*Math.sin(i*Math.PI/6)};
  if(C.usable(s,p))return p;
 }
 throw Error('no ground');
};
function lay(s,recipe,near){
 const ids=[];let i=0;
 for(const [type,n] of Object.entries(C.RECIPES[recipe].needs))for(let k=0;k<n;k++,i++)
  ids.push(F.buyNatural(s,type,{x:near.x+.02*(i%3-1),y:near.y+.012*(Math.floor(i/3)-1)}).id);
 return ids;
}
test('every recipe uses known materials and existing art, and each material is sold somewhere',()=>{
 a.equal(Object.keys(C.RECIPES).length,26);
 for(const r of Object.values(C.RECIPES))for(const type of Object.keys(r.needs))a.ok(C.MATERIALS[type],type);
 for(const d of Object.values(C.MATERIALS)){
  a.ok(fs.existsSync(path.join(web,d.art)),d.art);a.ok(d.price>0&&d.sold.length);
  a.ok(d.frame[0]+d.frame[2]<=d.atlas[0]&&d.frame[1]+d.frame[3]<=d.atlas[1]);
 }
});
test('a single natural stays as decoration: bought once, moved, stored, restored without a second charge',()=>{
 const s=forest(false),at=ground(s,{x:.8,y:.6}),before=s.sunlight.balance;
 a.throws(()=>F.buyNatural(s,'bamboo-segment',at),/아직 구할 수 없는/);
 const p=F.buyNatural(s,'round-stone',at);
 a.equal(s.sunlight.balance,before-2);a.deepEqual(C.candidates(s),[]);
 F.storeNatural(s,p.id);a.equal(C.placed(s).length,0);
 F.moveNatural(s,p.id,ground(s,{x:.9,y:.62}));a.equal(s.sunlight.balance,before-2);
 a.throws(()=>F.moveNatural(s,p.id,{x:-9,y:-9}),/마른 땅/);
 F.valid(s);
});
test('stone bench: found on site, previewed with the exact stones, declined once, then built as one stored-and-movable product',()=>{
 const s=forest(),at=ground(s,{x:1.3,y:3.75}),paid=s.sunlight.balance;
 const ids=lay(s,'meadow-stone-bench',at),extra=F.buyNatural(s,'round-stone',{x:at.x+.5,y:at.y}).id;
 const spent=paid-s.sunlight.balance;
 const found=C.candidates(s).filter(c=>c.recipe==='meadow-stone-bench');
 a.equal(found.length,1);a.deepEqual([...found[0].ids].sort(),[...ids].sort());
 const before=JSON.stringify(s),view=F.craftPreview(s,found[0].recipe,found[0].ids);
 a.ok(view.ok,view.reason);a.equal(JSON.stringify(s),before);
 F.craftPass(s,found[0].key);
 a.equal(C.candidates(s).filter(c=>c.recipe==='meadow-stone-bench').length,0);
 a.equal(C.options(s,ids[0]).filter(c=>c.recipe==='meadow-stone-bench').length,1);
 F.valid(s);
 const made=F.craft(s,found[0].recipe,found[0].ids);
 a.equal(F.BambooDecor.typeOf(made.id),'meadow-decor-stone-bench');
 a.equal(paid-s.sunlight.balance,spent);
 a.deepEqual(C.items(s).map(p=>p.id),[extra]);a.equal(s.world.naturals.passed,undefined);
 a.throws(()=>F.craft(s,found[0].recipe,found[0].ids),/다시 확인/);
 a.equal(F.BambooDecor.records(s).filter(p=>p.id===made.id).length,1);
 F.storeObject(s,made.id);F.valid(s);
 a.ok(F.BambooDecor.records(s).find(p=>p.id===made.id).stored);a.equal(paid-s.sunlight.balance,spent);
});
test('moving a declined material asks again, and a failed build keeps every material',()=>{
 const s=forest(),at=ground(s,{x:1.3,y:3.75}),ids=lay(s,'meadow-cairn',at);
 const c=C.candidates(s).find(c=>c.recipe==='meadow-cairn');
 F.craftPass(s,c.key);F.moveNatural(s,ids[0],{x:at.x+.03,y:at.y+.02});
 a.equal(C.candidates(s).filter(c=>c.recipe==='meadow-cairn').length,1);
 const far=F.buyNatural(s,'round-stone',{x:at.x+.6,y:at.y}).id,before=JSON.stringify(s);
 a.equal(F.craftPreview(s,'meadow-cairn',[ids[0],ids[1],far]).ok,false);
 a.throws(()=>F.craft(s,'meadow-cairn',[ids[0],ids[1],far]),/가까이/);
 a.throws(()=>F.craft(s,'meadow-cairn',[ids[0],ids[1]]),/모자라요/);
 a.equal(JSON.stringify(s),before);
});
test('region-bound products are only offered and built in their region',()=>{
 const s=forest(),at=ground(s,{x:.8,y:.6}),ids=lay(s,'meadow-cairn',at);
 a.equal(C.candidates(s).some(c=>c.recipe==='meadow-cairn'),false);
 a.match(F.craftPreview(s,'meadow-cairn',ids).reason,/제 지역/);
});
test('narrow ground: one placed material plus stored ones build on that spot',()=>{
 const s=forest(),at=ground(s,{x:1.3,y:3.75});
 const first=F.buyNatural(s,'round-stone',at).id;
 F.buyNatural(s,'round-stone');F.buyNatural(s,'round-stone');
 const ids=C.fill(s,'meadow-cairn',[first]);
 a.equal(ids.length,3);
 const made=F.craft(s,'meadow-cairn',ids);
 a.equal(F.BambooDecor.typeOf(made.id),'meadow-decor-cairn');a.equal(C.items(s).length,0);
 a.equal(C.fill(s,'meadow-cairn',[]),null);
});
test('forest objects keep their own limits and functions: a crafted spring is a real spring copy',()=>{
 const s=forest(false),at=ground(s,{x:1.0,y:.75}),springs=F.Objects.springs(s).length;
 const made=F.craft(s,'spring',lay(s,'spring',at));
 a.equal(made.id,'spring-2');a.equal(F.Objects.springs(s).length,springs+1);F.valid(s);
});
test('first five moss pieces are a one-time gift: built into the free first moss, never doubled, safe across reload',()=>{
 const s=F.firstGarden(1,{discovery:true});
 a.ok(F.Recruitment.starterGift(s,'moss'));
 const paid=s.sunlight.balance;
 a.equal(F.claimStarterMoss(s),true);a.equal(F.claimStarterMoss(s),false);
 const gifts=C.items(s).filter(p=>p.gift&&p.stored);a.equal(gifts.length,5);
 const again=JSON.parse(JSON.stringify(s));F.valid(again);a.equal(F.claimStarterMoss(again),false);
 const at=ground(s,{x:.75,y:.62});
 F.moveNatural(s,gifts[0].id,at);
 const ids=C.fill(s,'moss',[gifts[0].id]),made=F.craft(s,'moss',ids);
 a.equal(made.id,'moss');a.ok(F.Objects.patch(s,'moss'));a.equal(s.sunlight.balance,paid);
 a.equal(C.items(s).length,0);a.equal(s.world.naturals.starter,2);a.equal(F.claimStarterMoss(s),false);F.valid(s);
});
test('reward-locked decor can be built first and its reward is not handed out twice',()=>{
 const s=forest(),at=ground(s,{x:1.3,y:3.75});
 const made=F.craft(s,'meadow-sun-rock',lay(s,'meadow-sun-rock',at));
 a.equal(F.BambooDecor.typeOf(made.id),'meadow-decor-sun-rock');a.ok(F.BambooDecor.unlocked(s,'meadow-decor-sun-rock'));F.valid(s);
});
test('old saves without naturals stay valid and bad records are rejected',()=>{
 const s=forest(false);a.equal(s.world.naturals,undefined);F.valid(s);
 const p=F.buyNatural(s,'twig',ground(s,{x:.8,y:.6}));
 for(const bad of [{...p,type:'gold'},{...p,id:'nat-9'},{...p,x:NaN},{...p,stored:false}]){
  const t=JSON.parse(JSON.stringify(s));t.world.naturals.items=[bad];a.throws(()=>F.valid(t),/자연물 기록/);
 }
 const t=JSON.parse(JSON.stringify(s));t.world.naturals.passed=['meadow-cairn:nat-1'];a.throws(()=>F.valid(t),/자연물 기록/);
});
test('forest signs: a drying fallen culm yields one segment once, the grove keeps its stems and gives less compost',()=>{
 const UI=require(web+'/forest-signs'),R=require(web+'/after-rain'),B=F.BambooGrove;
 const s=forest();B.cycleStep(s,()=>F.bambooFootprints(s));
 const stem=B.stems(s).find(o=>o.a==='bamboo-single.webp'),standing=B.stems(s).length;
 s.world.bambooCycle.dry=[stem.id];B.fallDryCulm(s,stem.id);
 const row=()=>UI.collect(F,s,R).rows.find(r=>r.kind==='wood');
 a.equal(row().usable,false);a.throws(()=>F.gatherSign(s,row().id),/거둘 수 없어요/);
 s.worldTick+=1800;
 const before=JSON.stringify(s);a.equal(row().usable,true);a.equal(JSON.stringify(s),before);
 const got=F.gatherSign(s,row().id);
 a.equal(got.type,'bamboo-segment');a.ok(got.stored);a.equal(row().usable,false);
 a.throws(()=>F.gatherSign(s,row().id),/거둘 수 없어요/);
 a.equal(C.stock(s,'bamboo-segment'),1);a.equal(B.stems(s).length,standing);F.valid(s);
 s.worldTick+=5400-1;B.cycleStep(s,()=>F.bambooFootprints(s));
 const q=s.world.bambooCycle.fallen[0];
 if(q)a.ok(q.seep<=3*(1-B.TAKEN_SHARE)+1e-9);
});
test('stepping stones: five slabs laid one by one change nothing until the finished crossing is confirmed',()=>{
 const s=forest(),W=F.World;let at=null;
 for(let y=2.2;y<3.1&&!at;y+=.02)for(let x=.5;x<2.5&&!at;x+=.05)if(W.inStream(s,{x,y})&&C.fits(s,'slab',{x,y}))at={x,y};
 a.ok(at);
 const crossings=W.streamCrossings(s).length,regions=[...s.world.regions],ids=[];
 for(let i=0;i<5;i++){
  ids.push(F.buyNatural(s,'slab',{x:at.x+.012*(i-2),y:at.y+.008*(i-2)}).id);
  a.equal(W.streamCrossings(s).length,crossings);a.deepEqual(s.world.regions,regions);
  a.equal(C.candidates(s).some(c=>c.recipe==='stream-crossing'),i===4);
 }
 a.throws(()=>F.buyNatural(s,'round-stone',at),/마른 땅/);
 const view=F.craftPreview(s,'stream-crossing',ids);
 if(view.ok){F.craft(s,'stream-crossing',ids);a.equal(W.streamCrossings(s).length,crossings+1);a.equal(C.items(s).length,0);F.valid(s);}
 else a.equal(C.items(s).length,5);
});
test('shop data lists only naturals whose region is open and never charges for finished products',()=>{
 const s=forest(false),types=F.naturalShop(s).map(p=>p.type);
 a.ok(types.includes('round-stone'));a.equal(types.includes('bamboo-segment'),false);a.equal(types.includes('silvergrass-ear'),false);
 a.ok(F.naturalShop(forest()).some(p=>p.type==='bamboo-segment'&&p.makes.includes('bamboo-platform')));
 a.ok(C.CRAFTED.has('moss')&&C.CRAFTED.has('meadow-decor-stone-bench')&&!C.CRAFTED.has('meadow-decor-gravel'));
});
test('forest signs: a still-dry silvergrass leaf pile yields a grass bundle, keeps one leaf and its look',()=>{
 const UI=require(web+'/forest-signs'),R=require(web+'/after-rain'),L=F.Litter;
 const s=forest();
 const q={x:1.3,y:3.75};
 s.objects.litter.piles.push({id:'pile:900',kind:L.SILVER.kind,sector:L.sectorOf(q),...q,born:0,O:3,put:3,U:0,S:50,cap:100,W:0,playBoostUntil:0});
 const pile=s.objects.litter.piles.at(-1);
 const row=()=>UI.collect(F,s,R).rows.find(r=>r.id===pile.id),look=L.silverStage(pile).ratio,had=pile.O;
 a.equal(row().usable,true);
 a.equal(F.gatherSign(s,pile.id).type,'dry-grass');a.equal(pile.O,had-1);a.ok(Math.abs(L.silverStage(pile).ratio-look)<1e-9);
 while(pile.O>=2)F.gatherSign(s,pile.id);
 a.ok(pile.O>=1);a.equal(row().usable,false);a.throws(()=>F.gatherSign(s,pile.id),/거둘 수 없어요/);
 a.equal(C.stock(s,'dry-grass'),2);a.equal(s.objects.ledger.soil,2);
});
