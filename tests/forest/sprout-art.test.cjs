'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {createCanvas}=require('@napi-rs/canvas');
const web=path.resolve(__dirname,'../../app/src/main/assets/web')+'/';
const F=require(web+'engine'),H=require(web+'heredity'),E=require(web+'editions'),Art=require(web+'coat-art');
const bud=(color='grass',body='mid')=>({id:'spore-4',species:'ridley',active:false,sprout:{at:0},
 coat:{body,bodyGene:body,leaf:[color,'red']}});
const pixel=(im,x,y)=>Array.from(im.getContext('2d').getImageData(x,y,1,1).data);
const pixels=im=>im.getContext('2d').getImageData(0,0,im.width,im.height).data;
const count=(im,check)=>{
 const d=pixels(im);let n=0;
 for(let i=0;i<d.length;i+=4)if(d[i+3]>200&&check(d[i],d[i+1],d[i+2]))n++;
 return n;
};
test('only expressed body and leaf pigments show, even when hidden genes differ',()=>{
 const p=bud(),q=bud();q.coat.leaf[1]='plum';q.coat.bodyGene='ebony';q.coat.vari='carrier';
 for(const stage of [0,1,2]){
  const im=Art.sprout(p,stage);
  assert.equal(Art.sprout(q,stage),im);
  const swatches=H.LEAVES.map(color=>pixel(Art.sprout(bud(color),stage),58,85).join(','));
  assert.equal(new Set(swatches).size,H.LEAVES.length);
 }
 const skin=H.BODY_PALETTE.map(body=>pixel(Art.sprout(bud('teal',body),2),60,60).join(','));
 assert.equal(new Set(skin).size,H.BODY_PALETTE.length);
 assert.deepEqual(pixels(Art.sprout(bud('teal','ebony'),0)),pixels(Art.sprout(bud('teal','peach'),0)));
 assert.ok(pixel(Art.sprout(bud('teal','cream'),2),49,61)[0]<120);
 assert.ok(pixel(Art.sprout(bud('teal','ebony'),2),49,61)[0]>190);
});
test('the new shoot takes the tree tip, and special coats replace tip and ordinary speckles',()=>{
 const p=bud('deep'),plain=Art.sprout(p,2);
 p.coat.tip='cherry';
 const cherry=Art.sprout(p,2);
 assert.notDeepEqual(pixel(plain,94,28),pixel(cherry,94,28));
 assert.deepEqual(pixel(plain,90,82),pixel(cherry,90,82));
 p.coat.vari='speckle';p.blades=[0,100,0];
 const dotted=Art.sprout(p,2);
 assert.ok(count(dotted,(r,g,b)=>r>210&&g>210&&b>160)>count(cherry,(r,g,b)=>r>210&&g>210&&b>160)+10);
 p.birthEdition='geum';const gold=Art.sprout(p,2);
 delete p.coat.tip;delete p.coat.vari;
 assert.equal(Art.sprout(p,2),gold);
 assert.deepEqual(pixel(gold,60,60),pixel(cherry,60,60));
 p.blades=[0,0,100];
 const other=Art.sprout(p,2);
 assert.notDeepEqual(pixels(gold),pixels(other));
 assert.ok(count(gold,(r,g,b)=>r>170&&g>100&&b<160)>12);
 assert.deepEqual(pixels(gold),pixels(Art.sprout({...p,blades:[0,100,0]},2)));
});
test('all ten species and all birth editions draw without changing inherited records',()=>{
 for(const species of Object.keys(E.parts)){
  const p={...bud(H.native(species)),species,blades:E.parts[species].map(()=>100),birthEdition:'geum'};
  const saved=JSON.stringify(p);
  for(const stage of [0,1,2])assert.ok(count(Art.sprout(p,stage),(r,g,b)=>r>165&&g>96&&b<170)>0,species);
  assert.equal(JSON.stringify(p),saved);
 }
 for(const birthEdition of E.keys){
  const p={...bud(),birthEdition,blades:[50,100,75]};
  assert.ok(count(Art.sprout(p,2),()=>true)>2500,birthEdition);
 }
});
test('the same sprout advances in thirds, survives a retry and leaves no art after walking out',()=>{
 const calls=[],ctx=createCanvas(360,576).getContext('2d');
 const Scene=vm.runInNewContext(fs.readFileSync(web+'scene.js','utf8')+'\nForestScene',{
  Forest:F,ForestCoatArt:{sprout(p,stage){calls.push([p.id,stage]);return Art.sprout(p,stage);}}});
 const sc=Object.assign(Object.create(Scene.prototype),{phase:0,w:360,h:576,sporeLanding:()=>({x:.5,y:.5})});
 const s=F.create(0,18),p=Object.assign(bud(),{x:.5,y:.5});s.individuals.push(p);
 const ticks=F.Recruitment.SPROUT_TICKS;
 for(const [age,stage] of [[0,0],[ticks/3-1,0],[ticks/3,1],[1392,1],[2*ticks/3,2],[ticks+20,2]]){
  s.worldTick=age;const save=JSON.stringify(s);
  sc.paintSprouts(ctx,s);assert.deepEqual(calls.pop(),[p.id,stage]);assert.equal(JSON.stringify(s),save);
 }
 sc.sporeReleases=new Map([['parent',{age:4,landing:{x:.5,y:.5},childId:p.id}]]);
 s.settings.reducedMotion=true;sc.paintSporeReleases(ctx,s);assert.deepEqual(calls.pop(),[p.id,0]);
 delete p.sprout;p.active=true;sc.paintSprouts(ctx,s);assert.equal(calls.length,0);
});
test('birth, reloading at 58% and walking out keep the same expressed traits',()=>{
 const s=F.create(0,18);s.started=true;s.environment.tutorialDone=true;s.recruitment.nextAttempt=1e9;
 F.World.openLake(s);s.worldTick=7199;F.step(s);F.Shelter.discoverSouth(s);s.worldTick=7400;
 F.layout(s,{'cherry-1':{x:1.65,y:1.58}});
 const p=s.individuals[0];
 Object.assign(p,{x:1.51,y:1.67,visualStage:2,xp:45,sporeStored:true,sporeOrigin:{tree:'cherry-1'}});
 F.step(s);
 const kid=s.individuals.find(q=>q.sprout);
 assert.equal(kid.parentId,p.id);
 const traits=q=>JSON.stringify([q.coat,q.birthEdition,q.blades]);
 const expected=traits(kid),pic=Art.sprout(kid,1);
 kid.sprout.at=s.worldTick-1392;
 const restored=F.migrate(F.clone(s)),child=restored.individuals.find(q=>q.id===kid.id);
 F.valid(restored);assert.equal(traits(child),expected);
 assert.deepEqual(pixels(Art.sprout(child,1)),pixels(pic));
 child.sprout.at=restored.worldTick-F.Recruitment.SPROUT_TICKS+1;
 F.step(restored);F.valid(restored);
 assert.ok(child.active&&!child.sprout);assert.equal(traits(child),expected);
});
