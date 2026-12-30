'use strict';
const {test}=require('node:test'),a=require('node:assert/strict');
const {loadImage}=require('@napi-rs/canvas');
const web=__dirname+'/../../app/src/main/assets/web/';
const F=globalThis.Forest=require(web+'engine.js'),C=F.FieldCraft;
globalThis.ForestEffects=require(web+'world-effects.js');
const art=require(web+'regional-art.js').south;
test('placement preview, moving, flipping and reloading retain all three silhouettes per material',async()=>{
 const atlas=await loadImage(web+C.appearance({type:'slab'}).art);
 for(const type of ['round-stone','slab','boulder','small-moss']){
  const shapes=new Set();
  for(let n=1;n<=6;n++){
   const p={id:'nat-'+n,type,x:.4,y:.3},d=C.appearance(p);
   shapes.add(d.form);
   a.equal(C.appearance({...p,x:.8,y:.5,flip:true},5000),d);
   if(type!=='small-moss')a.equal(C.appearance({type},0,n),d);
   const [x,y,w,h]=d.frame;
   a.ok(x>=0&&y>=0&&x+w<=atlas.width&&y+h<=atlas.height);
  }
  a.equal(shapes.size,3);
 }
});
test('young moss fills out without changing the craft count or restarting after moving',()=>{
 const s=F.create(0,341);s.worldTick=15;
 const p=C.add(s,'small-moss',{x:.43,y:.38});
 a.equal(C.appearance(p,15),C.appearance({type:p.type}));
 const stages=[15,255,615,1215].map(t=>C.appearance(p,t));
 a.equal(new Set(stages).size,4);
 a.ok(stages.every((d,i)=>!i||d.width>stages[i-1].width));
 s.worldTick=615;C.move(s,p.id,{x:.44,y:.38});a.equal(C.appearance(p,s.worldTick),stages[2]);
 a.equal(C.stock(s,p.type),1);F.valid(F.migrate(F.clone(s)));
});
test('a divided fern sheds mature fronds. Both habits share juvenile forms and cache each seasonal painting',async()=>{
 const assets={bambooUnderstory:await loadImage(web+'assets/forest/regions/bamboo-grove/sprites/north-bamboo-understory.webp'),
  fernFronds:await loadImage(web+'assets/forest/ferns/fronds.webp')};
 const f=art.fernInk(assets,'summer').frond,keys=[0,1,2,3,4,5];
 a.equal(new Set(keys.map(k=>f(k,.4,false))).size,1);
 a.equal(new Set(keys.map(k=>f(k,.76,false))).size,2);
 a.equal(new Set(keys.map(k=>f(k,1,k%2))).size,6);
 a.notEqual(f(2,.5,false),f(2,1,false));
 a.equal(art.fernInk(assets,'summer').frond(2,1,false),f(2,1,false));
 a.notEqual(art.fernInk(assets,'autumn').frond(2,1,false),f(2,1,false));
});
test('one shared seedling, two young forms and three mature forms keep the aspect ratio of each species',()=>{
 for(const type of ['cherry','zelkova','willow']){
  const shapes=growthAge=>[1,2,3].map(i=>F.Trees.visual({id:type+'-'+i,growthAge}));
  for(const [age,n] of [[0,1],[1200,2],[3600,3]]){
   const rows=shapes(age);
   a.equal(new Set(rows.map(t=>t.width)).size,n);
   for(const t of rows)a.ok(Math.abs(t.width/t.height-rows[0].width/rows[0].height)<1e-8);
  }
 }
});
