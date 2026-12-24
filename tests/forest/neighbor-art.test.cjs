const test=require('node:test'),assert=require('node:assert/strict');
const {createCanvas,loadImage}=require('@napi-rs/canvas');
const web=__dirname+'/../../app/src/main/assets/web/';

test('lake swimmers keep their frame size, clear gutters and continuous tail or paddle strokes',async()=>{
 for(const [kind,n,size] of [['carp',12,152],['catfish',12,152],['beetle',6,160]]){
  const atlas=await loadImage(web+'assets/forest/lake/life-'+kind+'.png');
  assert.deepEqual([atlas.width,atlas.height],[size*n,size]);
  const c=createCanvas(size,size).getContext('2d'),frames=[];
  for(let i=0;i<n;i++){
   c.clearRect(0,0,size,size);c.drawImage(atlas,-i*size,0);
   const alpha=c.getImageData(0,0,size,size).data.filter((_,j)=>j%4===3);
   assert.ok(alpha[size/2*(size+1)]>200,kind+' has a solid centre');
   for(let x=0;x<size;x++)assert.equal(alpha[x]+alpha[size*(size-1)+x]+alpha[x*size]+alpha[(x+1)*size-1],0);
   frames.push(alpha);
  }
  const deltas=frames.map((a,i)=>a.reduce((sum,v,j)=>sum+Math.abs(v-frames[(i+1)%n][j]),0));
  assert.ok(Math.min(...deltas)>0,kind+' has no duplicate poses');
  assert.ok(deltas.at(-1)<=Math.max(...deltas.slice(0,-1))*1.3,kind+' loops without a jump');
 }
});

test('all eighteen neighbors use individual, padded poses, including both loads for ant carriers',async()=>{
 const art=require(web+'creature-art.js');
 const forest=['ant-body','springtail-rest','pillbug','soil-mite','rove-beetle','mending-spider'];
 const paths=[...forest.map(id=>{
  assert.equal(art.portraitFrames(id),6);
  return art.portrait(id);
 }),art.ANT_FILES.antBody,
 ...['cricket','butterfly','firefly'].map(id=>'assets/forest/creatures/'+id+'.png'),
 ...['strider','dragonfly','beetle','medaka','larva','carp','catfish'].map(id=>'assets/forest/lake/life-'+id+'.png'),
 'assets/forest/regions/bamboo-grove/sprites/stick-insect.webp','assets/forest/south-neighbors/grasshopper.png'];
 assert.equal(new Set(paths).size,19);
 for(const path of paths){
  const image=await loadImage(web+path);
  const fish=/life-(carp|catfish)/.test(path),size=fish?152:160,n=fish?12:6;
  assert.deepEqual([image.width,image.height],[n*size,size],path);
  const ctx=createCanvas(size,size).getContext('2d');
  const poses=new Set();
  for(let j=0;j<n;j++){
   ctx.clearRect(0,0,size,size);
   ctx.drawImage(image,j*size,0,size,size,0,0,size,size);
   const data=ctx.getImageData(0,0,size,size).data;
   let opaque=0;
   for(let p=0;p<size*size;p++){
    if(data[p*4+3]<32)continue;
    opaque++;
    assert.ok(p>=size&&p<size*(size-1)&&p%size!==0&&p%size!==size-1,path+' edge '+j);
   }
   assert.ok(opaque>320,path+' empty '+j);
   poses.add(Buffer.from(data).toString('base64'));
  }
  assert.equal(poses.size,n,path);
 }
});
