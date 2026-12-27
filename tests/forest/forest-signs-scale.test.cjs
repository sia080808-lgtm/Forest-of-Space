const {test}=require('node:test'),assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs');
const base=path.resolve(__dirname,'../../docs/forest-signs');
const P=require(base+'/preview-scale.js');
const web=path.resolve(__dirname,'../../app/src/main/assets/web');
const D=require(web+'/bamboo-decay.js'),placement=require(web+'/bamboo-placement.js');

test('a found culm uses a real decay stage, never the decorative bundle or a second overlay',()=>{
 for(const [key,i] of [[P.dry,1],[P.litter,2]]){
  const view=P.scenes[key];
  assert.equal(key+'.webp',D.stages[i].a);
  assert.ok(placement.objects.some(q=>q.id===view.stem&&q.a==='bamboo-single.webp'));
  assert.deepEqual(P.placement(key,390,758),{scene:view.image});
 }
 assert.notEqual(P.scenes[P.dry].image,P.scenes[P.litter].image);
 assert.throws(()=>P.placement('joint',390,758));
});
test('small material groups keep their scale across cover crops, never use a shared icon width',()=>{
 const folder=base+'/art';
 const raw=fs.readdirSync(folder).filter(x=>x.endsWith('.webp')).map(x=>path.basename(x,'.webp'));
 assert.ok(raw.includes('bamboo-bundle'));
 for(const [w,h] of [[290,175],[360,175],[390,758],[462,175],[320,710]]){
  const span=Math.max(w,h*756/1200);
  for(const name of raw.concat(['grass','water','drying'])){
   const {px}=P.placement(name,w,h);
   assert.ok(px>0&&px<w,name);
  }
  assert.equal(P.placement('bamboo-bundle',w,h).px,.49*span);
  assert.equal(P.placement('stump-shoot',w,h).px,P.placement('stump',w,h).px);
  assert.ok(P.placement('shoot',w,h).px<=placement.shoots[0].w*span);
  assert.equal(P.placement('water',w,h).px,P.placement('drying',w,h).px);
 }
});
