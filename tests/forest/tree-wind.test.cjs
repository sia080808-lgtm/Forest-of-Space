const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const web=path.resolve(__dirname,'../../app/src/main/assets/web');
const Wind=require(web+'/tree-wind');

test('tree gusts follow the rain direction and travel between trees',()=>{
 assert.deepEqual([0,6,15,40,55,70,100].map(Wind.band),[0,0,15,40,55,70,70]);
 const left=Wind.windFrame(1.1,Math.PI,0,0);
 const right=Wind.windFrame(1.1,Math.PI,210,0);
 assert.equal(left.direction,1);
 assert.equal(right.direction,1);
 assert.ok(left.index>right.index);
 const reversed=Wind.windFrame(1.1,0,210,0);
 assert.equal(reversed.direction,-1);
 assert.ok(reversed.index>Wind.windFrame(1.1,0,0,0).index);
 assert.equal(Wind.windFrame(5,Math.PI,0,0).index,12);
 assert.equal(Wind.windFrame(1,0,0,0).index,Wind.windFrame(5,0,0,0).index);
});

function setup(Worker,createImageBitmap){
 const sandbox={performance,Worker,createImageBitmap};
 vm.runInNewContext(fs.readFileSync(path.join(web,'tree-wind.js'),'utf8'),sandbox);
 return sandbox.ForestTreeWind.create();
}
const input={type:'willow',cell:1,wind:70,bearing:Math.PI,phase:1.2,x:0,y:0,width:140,height:144,anchor:.16,facing:1};

test('light wind sways a small crown visibly in overview without requesting worker frames',()=>{
 let workers=0;
 const manager=setup(class Worker{constructor(){workers++;}},async()=>({close(){}}));
 const pose={...input,wind:7};
 const at=(wind,phase)=>Wind.breezeShear({...pose,wind,phase});
 const movement=(at(7,3.23)-at(7,1.23))*40;
 assert.ok(movement>=2&&movement<3);
 assert.ok(Math.abs(at(27,1.23))>Math.abs(at(7,1.23)));
 assert.ok(Math.abs(at(28,1.23))>Math.abs(at(27,1.23)));
 assert.equal(manager.draw({}, {},pose),false);
 assert.equal(manager.draw({}, {},{...pose,wind:27,compact:true}),false);
 assert.equal(workers,0);
});

test('visible trees share precomputed frames, with identical poses in reflections and bodies',async()=>{
 const calls=[],requests=[];
 let worker;
 class Worker{
  constructor(url){assert.equal(url,'tree-wind-worker.js');worker=this;}
  postMessage(job){requests.push(job);}
 }
 const asset={close(){}};
 const manager=setup(Worker,async()=>asset);
 const atlas={width:480,height:498};
 const c={drawImage(...args){calls.push(args);}};
 assert.equal(manager.draw(c,atlas,input),false);
 for(let i=0;i<60;i++)assert.equal(manager.draw(c,atlas,input),false);
 await Promise.resolve();
 assert.equal(requests.length,1);
 assert.equal(requests[0].strength,70);
 const frames=Array.from({length:Wind.frameSpec().count},()=>({bitmap:{width:244,height:235,close(){}},left:-5,top:9}));
 worker.onmessage({data:{key:requests[0].key,frames,
  sourceW:240,sourceH:249}});
 assert.equal(manager.draw(c,atlas,input),true);
 assert.equal(manager.draw(c,atlas,input),true);
 assert.equal(calls[0][0],frames[Wind.windFrame(1.2,Math.PI,0,0).index].bitmap);
 assert.deepEqual(calls[0],calls[1]);
 assert.deepEqual(calls[0].slice(1),[-.16*140-5*(140/240),-144+9*(144/249),244*(140/240),235*(144/249)]);
 assert.equal(manager.draw(c,atlas,{...input,phase:5}),true);
 assert.equal(requests.length,1);
});

test('overview shares the detailed motion at compact resolution and reuses its pose when zooming',async()=>{
 const calls=[],requests=[];
 let worker;
 class Worker{
  constructor(){worker=this;}
  postMessage(job){requests.push(job);}
 }
 const manager=setup(Worker,async()=>({close(){}}));
 const c={drawImage(...args){calls.push(args);}};
 const atlas={width:480,height:498};
 const overview={...input,compact:true};
 for(let i=0;i<45;i++)assert.equal(manager.draw(c,atlas,overview),false);
 await Promise.resolve();
 assert.equal(requests.length,1);
 const compact=requests[0];
 assert.equal(compact.maxWidth,144);
 const frames=Array.from({length:compact.count},()=>({bitmap:{width:144,height:149,close(){}},left:0,top:0}));
 worker.onmessage({data:{key:compact.key,frames,sourceW:144,sourceH:149}});
 assert.equal(manager.draw(c,atlas,{...input,prepare:false,nativeOnly:true}),false);
 await Promise.resolve();
 assert.equal(requests.length,1);
 assert.equal(manager.draw(c,atlas,overview),true);
 assert.equal(manager.draw(c,atlas,input),true);
 assert.deepEqual(calls[0],calls[1]);
 await Promise.resolve();
 const zoomed=requests[1];
 assert.equal(zoomed.maxWidth,undefined);
 for(const field of ['strength','count','start','fps','direction'])
  assert.equal(compact[field],zoomed[field]);
 assert.equal(calls[0][0],frames[Wind.windFrame(input.phase,Math.PI,0,0).index].bitmap);
 assert.equal(manager.draw(c,atlas,overview),true);
 assert.equal(requests.length,2);
});

test('compact branch and willow renders keep the strong-wind displacement of the original rigs',async()=>{
 const {createCanvas,loadImage}=require('@napi-rs/canvas');
 const rigs={ForestTreeWind:Wind};
 function OffscreenCanvas(w,h){return createCanvas(w,h);}
 for(const name of ['tree-wind-willow','tree-wind-branches']){
  const code=fs.readFileSync(path.join(web,name+'.js'),'utf8');
  vm.compileFunction(code,['self','OffscreenCanvas'])(rigs,OffscreenCanvas);
 }
 function center(frame){
  const {width,height}=frame;
  const alpha=frame.getContext('2d').getImageData(0,0,width,height).data;
  let mass=0,position=0;
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
   const weight=alpha[(y*width+x)*4+3];
   mass+=weight;position+=x*weight;
  }
  return position/mass;
 }
 for(const [type,compact] of Object.entries({willow:144,zelkova:224,cherry:160})){
  const asset=await loadImage(path.join(web,'assets/forest/seasons',type+'-seasons.webp'));
  const rig=type==='willow'?rigs.ForestWillowWind:rigs.ForestBranchWind;
  const shifts=[asset.width/2,compact].map(width=>{
   const height=Math.round(asset.height*width/asset.width);
   const at=time=>center(rig.frame(asset,1,70,time,1,type,width,height));
   return (at(4.98)-at(3.95))/width;
  });
  assert.ok(Math.abs(shifts[0])>.008,type);
  assert.ok(Math.abs(shifts[1]-shifts[0])<.004,type);
 }
});

test('the distant pose matches the sampled crown lean in both directions and uses a continuous return',()=>{
 const Lean=require(web+'/tree-wind-lean');
 for(const type of ['willow','zelkova','cherry'])for(let cell=0;cell<4;cell++){
  for(const wind of [15,40,55,70])for(const facing of [-1,1]){
   const {fps,count}=Wind.frameSpec();
   const samples=Lean[type][cell][wind][facing<0?0:1];
   assert.equal(samples.length,count);
   const frame=samples.findIndex((n,i)=>i+1<count&&Math.abs(n)>0);
   assert.ok(frame>=0);
   const pose={...input,type,cell,wind,facing,phase:(frame+.5)/fps};
   const expected=(samples[frame]+samples[frame+1])*.5*pose.width/(pose.height*4096);
   assert.ok(Math.abs(Wind.distantShear(pose)-expected)<.000001);
   assert.equal(Wind.distantShear({...pose,wind:0}),0);
   assert.ok(Math.abs(Wind.distantShear({...pose,phase:pose.phase+4})-expected)<.000001);
   if(wind>=55){
    const seam={...pose,phase:(count-.5)/fps};
    const joined=(samples[count-1]+samples[0])*.5*pose.width/(pose.height*4096);
    assert.ok(Math.abs(Wind.distantShear(seam)-joined)<.000001);
    assert.ok(Math.max(...samples)>0&&Math.min(...samples)<0);
   }
  }
 }
});

test('the zelkova seasonal atlas keeps its grid at twice the source resolution',()=>{
 const {Image}=require('@napi-rs/canvas');
 const atlas=new Image();
 atlas.src=fs.readFileSync(path.join(web,'assets/forest/seasons/zelkova-seasons.webp'));
 assert.equal(atlas.width,1152);
 assert.equal(atlas.height,664);
});

test('browsers without the worker path and rejected worker jobs use the original artwork',async()=>{
 const c={drawImage(){assert.fail('A missing pose must use the scene fallback');}};
 assert.equal(setup().draw(c,{},input),false);
 assert.equal(setup(class Worker{constructor(){throw Error('disabled');}},async()=>({})).draw(c,{},input),false);
 let attempts=0,worker,job;
 class Worker{
  constructor(){attempts++;worker=this;}
  postMessage(data){job=data;}
 }
 const manager=setup(Worker,async()=>({close(){}}));
 assert.equal(manager.draw(c,{},input),false);
 await Promise.resolve();
 worker.onmessage({data:{key:job.key,failed:true}});
 for(let i=0;i<15;i++)assert.equal(manager.draw(c,{},input),false);
 assert.equal(attempts,1);
});

test('a young tree leans with the breeze, follows the wind bearing and rests in still air',()=>{
 const scene={wind:50,bearing:0,phase:.4,x:144,y:320,height:80,facing:1,stage:0,seed:2};
 const initial=Wind.growingTip(scene);
 assert.ok(Math.abs(initial)>.1);
 assert.equal(Wind.growingTip({...scene,wind:0}),0);
 assert.equal(Wind.growingTip({...scene,facing:-1}),-initial);
 assert.notEqual(Wind.growingTip({...scene,phase:2.4}),initial);
 assert.ok(Math.abs(Wind.growingTip({...scene,stage:1}))<Math.abs(initial));
});
