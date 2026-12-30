const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const {createCanvas,loadImage}=require('@napi-rs/canvas');
const web=__dirname+'/../../app/src/main/assets/web/';
const F=require(web+'engine'),admin=require(web+'admin'),T=F.Trees;
const FX=require(web+'world-effects');
const sceneCode=fs.readFileSync(web+'scene.js','utf8');
const Scene=vm.runInNewContext(sceneCode+'\nForestScene',{Forest:F,ForestEffects:FX});
function south(){
 const s=F.create(10000,17);
 for(const area of ['lakeshore','south'])admin.run(F,s,'area',area,true);
 return s;
}
const cherries=s=>T.active(s).filter(t=>T.kind(t.id)==='cherry');

test('five old cherries keep their crown after moving and loading without changing the planting footprint',()=>{
 const s=south(),saved=JSON.stringify(s),trees=cherries(s),widths=trees.map(t=>T.visual(t).width);
 assert.equal(new Set(widths).size,5);
 assert.equal(widths.filter(w=>w<T.TYPES.cherry.width).length,2);
 assert.equal(widths[2],Math.max(...widths));
 assert.deepEqual(trees.map(T.direction),[1,-1,1,1,-1]);
 for(const t of trees){
  const planted={...t,growthAge:T.MATURE_AGE};
  const shape=T.visual(planted),base=T.TYPES.cherry;
  assert.equal(shape.planted,true);
  assert.equal(shape.anchor,base.anchor);
  assert.ok(Math.abs(shape.width/base.width-1)<=.041);
  assert.ok(Math.abs(shape.height/base.height-shape.width/base.width)<1e-10);
  assert.equal(T.visual({...planted,x:t.x+.05,y:t.y-.02}),shape);
  assert.equal(T.direction(planted),1);
  assert.deepEqual(T.trunk(t),T.trunk(planted));
  assert.deepEqual(T.canopy(t),T.canopy(planted));
  const moved=T.drafts(s,{[t.id]:{x:t.x+.05,y:t.y-.02}}).find(p=>p.id===t.id);
  assert.deepEqual(T.visual(moved),T.visual(t));
  assert.equal(T.direction(moved),T.direction(t));
 }
 assert.equal(JSON.stringify(s),saved);
 const restored=F.migrate(F.clone(s));
 assert.deepEqual(cherries(restored),trees);
 assert.deepEqual(cherries(restored).map(T.visual),trees.map(T.visual));
});

test('each season draws cherry roots and branch seats at the same points used by the pick mask in both directions',async()=>{
 const s=south(),atlas=await loadImage(web+'assets/forest/seasons/cherry-seasons-aligned.webp');
 const c=createCanvas(400,240).getContext('2d');
 let mask;
 const sc=Object.assign(Object.create(Scene.prototype),{
  state:()=>s,assets:{cherrySeasons:atlas},camera:{z:1},drawingPicks:true,
  rememberSprite(ctx,kind,id,image,box){mask={id,matrix:ctx.getTransform(),image,box};}
 });
 const close=(a,b)=>assert.ok(Math.abs(a-b)<.002,a+' vs '+b);
 const originalTrees=cherries(s);
 const planted=originalTrees.map(t=>({...t,growthAge:T.MATURE_AGE}));
 assert.equal(new Set(planted.map(t=>T.visual(t).width)).size,3);
 for(const t of [...originalTrees,...planted])for(const flip of [true,false])for(const id of F.Environment.SEASONS){
  const tree={...t,flip},d=T.visual(tree);
  assert.equal(T.direction(tree),flip?-1:1);
  c.resetTransform();c.clearRect(0,0,400,240);
  c.translate(200-tree.x*360,200-tree.y*576);
  mask=null;
  sc.paintTreeArt(c,tree,360,576,{id,blend:1},false);
  assert.equal(mask.id,t.id);
  assert.equal(mask.image===atlas,!!d.planted||id==='winter'&&t.id!=='cherry-2');
  const [,,width,height]=mask.box;
  const root=mask.matrix.transformPoint({x:0,y:-.046*height});
  close(root.x,200);close(root.y,200-.046*d.height*576);
  assert.ok(c.getImageData(195,Math.round(root.y)-5,10,10).data.some((v,i)=>i%4===3&&v>60));
  const friend={species:'bosong'},seat=T.perchSeat(tree,friend),base=T.TYPES.cherry;
  // Bosong's seat on the untransformed seasonal sheet. A planted tree now
  // has a lean of its own and cannot serve as the neutral reference.
  const point=mask.matrix.transformPoint({x:.024*width/base.width,y:-.075*height/base.height});
  close(point.x,200+(seat.x-tree.x)*360);close(point.y,200+(seat.y-tree.y)*576);
 }
});

test('summer leaf sprays fill the left arm, preserve trunk ink and use a separate wind frame for each form',async()=>{
 const s=south(),trees=cherries(s),atlas=await loadImage(web+'assets/forest/seasons/cherry-seasons-aligned.webp');
 const windy=vm.runInNewContext(sceneCode+'\nForestScene',{Forest:F,ForestEffects:FX,ForestTreeWind:require(web+'tree-wind')});
 const c=createCanvas(320,224).getContext('2d'),phases=new Set(),forms=new Set();
 const measure=image=>{
  c.clearRect(0,0,320,224);c.drawImage(image,-320,0);
  const sum=(x,y,w,h)=>c.getImageData(x,y,w,h).data.reduce((a,v,i)=>i%4===3?a+v:a,0);
  return {top:sum(0,0,320,155),left:sum(16,80,114,75),roots:sum(0,160,320,64)};
 };
 const base=measure(atlas);
 let mask;
 Object.assign(s.weather,{wind:48,wind_dir:0});
 const sc=Object.assign(Object.create(windy.prototype),{
  state:()=>s,assets:{cherrySeasons:atlas},camera:{z:1},drawingPicks:true,phase:1,
  rememberSprite(ctx,kind,id,image){mask=image;},
  treeWind:{draw(ctx,image,pose){
   assert.equal(image,mask);phases.add(pose.stage);forms.add(image);return true;
  }}
 });
 for(const t of trees){
  sc.paintTreeArt(c,t,360,576,{id:'summer',blend:1},false);
  const ink=measure(mask);
  assert.ok(ink.top>base.top*1.12);
  assert.equal(ink.roots,base.roots);
  if(t.id==='cherry-3')assert.ok(ink.left>base.left*1.25);
 }
 assert.equal(phases.size,5);
 assert.equal(forms.size,5);
});

test('a queued wind job keeps the early painting when a preview jumps ahead to late summer',async()=>{
 const [main,early,late]=await Promise.all(['aligned','early','late'].map(phase=>
  loadImage(web+'assets/forest/seasons/cherry-seasons-'+phase+'.webp')));
 const sc={},crown=vm.runInNewContext(sceneCode+'\ncherryCrown',{Forest:F,ForestEffects:FX});
 const sheet=(source,stage)=>crown(sc,'cherry-3',source,stage,1);
 const original=sheet(main,'main'),queued=sheet(early,'early');
 const sample=image=>Buffer.from(image.getContext('2d').getImageData(320,0,320,224).data);
 const before=sample(queued);
 assert.equal(sheet(early,'early'),queued);
 const next=sheet(late,'late');
 assert.notEqual(next,queued);
 assert.deepEqual(sample(queued),before);
 assert.notDeepEqual(sample(next),before);
 assert.equal(sheet(main,'main'),original);
 assert.equal(sc.cherryCrowns.size,2);
});

test('the second cherry’s winter spur stays attached on dry and snowy branches without modifying the surrounding cells',async()=>{
 const crown=vm.runInNewContext(sceneCode+'\ncherryCrown',{Forest:F,ForestEffects:FX}),sc={};
 for(const phase of ['early','aligned']){
  const atlas=await loadImage(web+'assets/forest/seasons/cherry-seasons-'+phase+'.webp');
  const stage=phase==='early'?'early':'main';
  const art=crown(sc,'cherry-2',atlas,stage,3),c=art.getContext('2d');
  assert.equal(crown(sc,'cherry-4',atlas,stage,3),atlas);
  assert.equal(crown(sc,'cherry-2',atlas,'budding',3),atlas);
  const ink=c.getImageData(0,0,640,448).data;
  for(let x=148;x<201;x++){
   let alpha=0;
   for(let y=143;y<167;y++)alpha=Math.max(alpha,ink[((224+y)*640+320+x)*4+3]);
   assert.ok(alpha>5,'the twig meets the fork at column '+x);
  }
  assert.ok(c.getImageData(0,0,640,224).data.every(v=>!v));
  assert.ok(c.getImageData(0,224,320,224).data.every(v=>!v));
 }
});
