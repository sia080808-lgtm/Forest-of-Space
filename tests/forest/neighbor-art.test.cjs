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

// 다리나 더듬이가 몸에서 떨어지면 불투명한 덩어리가 둘 이상으로 나뉜다.
function pieces(data,w,h){
 const seen=new Uint8Array(w*h),sizes=[];
 for(let p=0;p<w*h;p++){
  if(seen[p]||data[p*4+3]<90)continue;
  const queue=[p];seen[p]=1;let n=0;
  while(queue.length){
   const q=queue.pop(),x=q%w;n++;
   for(const [r,ok] of [[q-1,x>0],[q+1,x<w-1],[q-w,q>=w],[q+w,q<w*(h-1)]])if(ok&&!seen[r]&&data[r*4+3]>=90){seen[r]=1;queue.push(r);}
  }
  sizes.push(n);
 }
 return sizes;
}
async function cells(path,n){
 const image=await loadImage(web+'assets/forest/'+path),w=image.width/n,h=image.height,c=createCanvas(w,h).getContext('2d');
 return Array.from({length:n},(_,i)=>{c.clearRect(0,0,w,h);c.drawImage(image,-i*w,0);return {data:c.getImageData(0,0,w,h).data,w,h};});
}
const box=({data,w,h})=>{
 let x0=w,x1=0,y0=h,y1=0;
 for(let p=0;p<w*h;p++)if(data[p*4+3]>127){const x=p%w,y=p/w|0;x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);}
 return {w:x1-x0+1,h:y1-y0+1,bottom:y1};
};
test('쏙쏙이와 돌돌이는 걷거나 꽁무니를 들거나 몸을 말 때 다리와 더듬이가 몸에서 떨어지지 않는다',async()=>{
 for(const [name,n] of [['rove-beetle',6],['rove-beetle-raise',8],['pillbug',6],['pillbug-curl',12]])
  for(const [i,cell] of (await cells('creatures/'+name+'.png',n)).entries())assert.equal(pieces(cell.data,cell.w,cell.h).length,1,name+' '+i);
});
test('돌돌이는 걷는 그림에서 시작해 땅에 닿은 채 둥근 공이 된다',async()=>{
 const curl=await cells('creatures/pillbug-curl.png',12),[walk]=await cells('creatures/pillbug.png',6),boxes=curl.map(box);
 assert.deepEqual(curl[0].data,walk.data);
 assert.ok(Math.abs(boxes[11].w-boxes[11].h)<=2);
 for(let i=1;i<12;i++){assert.ok(boxes[i].w<=boxes[i-1].w+1,'narrows '+i);assert.ok(Math.abs(boxes[i].bottom-boxes[0].bottom)<=3,'on the ground '+i);}
});
test('달팽이 셋은 몸이 껍데기 안으로 다 들어가고 껍데기는 바닥에 내려앉는다',async()=>{
 for(const path of ['lake/life-snail-tuck.png','south-neighbors/land-snail-tuck.png','creek-neighbors/river-snail-tuck.webp']){
  const tuck=await cells(path,8),boxes=tuck.map(box);
  assert.ok(boxes[7].w<boxes[0].w*.85,path);assert.ok(Math.abs(boxes[7].bottom-boxes[0].bottom)<=2,path);
  assert.equal(pieces(tuck[7].data,tuck[7].w,tuck[7].h).length,1,path);
 }
});
