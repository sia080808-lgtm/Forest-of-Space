const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const web=path.resolve(__dirname,'../../app/src/main/assets/web');
const Wind=require(web+'/tree-wind');

test('tree gusts follow the rain direction and travel between trees',()=>{
 assert.deepEqual([0,6,15,40,55,70,100].map(Wind.band),[0,0,15,40,55,70,70]);
 const left=Wind.windFrame(1.1,70,Math.PI,0,0);
 const right=Wind.windFrame(1.1,70,Math.PI,210,0);
 assert.equal(left.direction,1);
 assert.equal(right.direction,1);
 assert.ok(left.index>right.index);
 const reversed=Wind.windFrame(1.1,70,0,210,0);
 assert.equal(reversed.direction,-1);
 assert.ok(reversed.index>Wind.windFrame(1.1,70,0,0,0).index);
 assert.equal(Wind.windFrame(5,70,Math.PI,0,0).index,-1);
 assert.equal(Wind.windFrame(1,40,0,0,0).index,Wind.windFrame(5,40,0,0,0).index);
});

function setup(Worker,createImageBitmap){
 const sandbox={performance,Worker,createImageBitmap};
 vm.runInNewContext(fs.readFileSync(path.join(web,'tree-wind.js'),'utf8'),sandbox);
 return sandbox.ForestTreeWind.create();
}
const input={type:'willow',cell:1,wind:70,bearing:Math.PI,phase:1.2,x:0,y:0,width:140,height:144,anchor:.16,facing:1};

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
 const frames=Array.from({length:51},()=>({bitmap:{width:244,height:235,close(){}},left:-5,top:9}));
 worker.onmessage({data:{key:requests[0].key,frames,
  sourceW:240,sourceH:249}});
 assert.equal(manager.draw(c,atlas,input),true);
 assert.equal(manager.draw(c,atlas,input),true);
 assert.equal(calls[0][0],frames[Wind.windFrame(1.2,70,Math.PI,0,0).index].bitmap);
 assert.deepEqual(calls[0],calls[1]);
 assert.deepEqual(calls[0].slice(1),[-.16*140-5*(140/240),-144+9*(144/249),244*(140/240),235*(144/249)]);
 assert.equal(manager.draw(c,atlas,{...input,phase:5}),false);
 assert.equal(requests.length,1);
});

test('the distant pose sways and reverses with the wind without preparing frames',()=>{
 const one={...input,phase:.9};
 assert.notEqual(Wind.distantShear(one),0);
 assert.equal(Wind.distantShear({...one,bearing:0}),-Wind.distantShear(one));
 assert.equal(Wind.distantShear({...one,facing:-1}),-Wind.distantShear(one));
 assert.equal(Wind.distantShear({...one,wind:0}),0);
 assert.equal(Wind.distantShear({...one,phase:5}),0);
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
