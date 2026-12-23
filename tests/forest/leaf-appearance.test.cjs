'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {createCanvas,loadImage}=require('@napi-rs/canvas');
const web=path.resolve(__dirname,'../../app/src/main/assets/web');
const F=require(web+'/engine'),Leaf=F.Leaf,R=require(web+'/rig');

test('위험 단계는 기존 돌봄 판정과 독립적이며 수분과 영양이 함께 악화되어도 구별된다',()=>{
 const p=Object.freeze({species:'ridley',B:50,nutrition:50,xp:0});
 assert.equal(Leaf.appearance(p),0);
 for(const key of ['B','nutrition']){
  const stage=value=>Leaf.appearance({...p,[key]:value});
  assert.equal(stage(15),stage(0));
  assert.notEqual(stage(15),stage(15.01));
  assert.equal(stage(85),stage(80));
  assert.notEqual(stage(85),stage(85.01));
 }
 const both={...p,B:12,nutrition:92,damage:8};
 assert.equal(Leaf.flags(both),Leaf.DRY|Leaf.RICH|Leaf.TORN);
 const a=Leaf.appearance(both);
 assert.notEqual(a,Leaf.appearance({...both,B:23}));
 assert.notEqual(a,Leaf.appearance({...both,nutrition:81}));
 assert.notEqual(a,Leaf.appearance({...both,damage:30}));
 assert.equal(Leaf.appearance({...both,damage:30}),Leaf.appearance({...both,leafRecovery:true}));
});

test('실제 리그에서 수분과 영양의 각 위험 단계가 정지 화면에서도 구별되고 회복하면 원화로 돌아간다',async()=>{
 const assets=Object.fromEntries(await Promise.all(Object.entries(R.files)
  .map(async([name,file])=>[name,await loadImage(path.join(web,file))])));
 const c=createCanvas(208,192).getContext('2d');
 const render=(species,young,fields)=>{
  const leafState=Leaf.appearance({species,xp:0,B:50,nutrition:50,...fields});
  c.resetTransform();c.clearRect(0,0,208,192);
  c.translate(104,178);c.scale(.078,.078);c.translate(-627,-1065.9);
  R.draw(c,assets,{species,young,leafState,kind:'idle',phase:1,reduced:true});
  return c.getImageData(0,0,208,192).data;
 };
 for(const [species,young] of [...F.SPECIES.map(([id])=>[id,false]),['dico',true]]){
  const original=render(species,young,{});
  for(const key of ['B','nutrition'])for(const [mild,severe] of [[25,15],[80,90]]){
   const a=render(species,young,{[key]:mild}),b=render(species,young,{[key]:severe});
   let changed=0;
   for(let i=0;i<a.length;i+=4){
    if(b[i+3]>190&&Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]))>12)changed++;
   }
   assert.ok(changed>30,species+' '+key+' '+severe+' · '+changed);
  }
  assert.deepEqual(render(species,young,{}),original);
 }
 const source=assets.rigLeaves;
 const texture=B=>Leaf.texture(source,'ridley',Leaf.appearance({B,species:'ridley',nutrition:50,xp:0}));
 assert.equal(texture(50),source);
 assert.equal(texture(90),texture(95),'위험 단계 안에서 수치가 변해도 같은 질감을 재사용');
});

test('리들리 이마의 겹쳐진 잎은 틈 없이 이어지고 마디의 물방울은 잎 안에 남는다',async()=>{
 const brow=await loadImage(path.join(web,R.files.rigLeaves));
 for(const flag of [Leaf.PALE,Leaf.WET,Leaf.TORN]){
  const leaf=Leaf.texture(brow,'ridley',flag);
  const {width:w,height:h}=leaf;
  const seam=leaf.getContext('2d').getImageData(w*.31,h*.53,w*.105,h*.043).data;
  for(let i=3;i<seam.length;i+=4)assert.ok(seam[i]>=245,'이마 아래의 몸색이 비치면 안 됨');
 }
 const source=await loadImage(path.join(web,R.files.madiLeaf));
 const wet=Leaf.texture(source,'madiLeaf',Leaf.WET);
 const {width:w,height:h}=wet,base=createCanvas(w,h).getContext('2d');
 base.drawImage(source,0,0,w,h);
 const original=base.getImageData(0,0,w,h).data,dyed=wet.getContext('2d').getImageData(0,0,w,h).data;
 for(let i=3;i<original.length;i+=4)assert.equal(dyed[i],original[i]);
});

test('코로나의 영양 과잉 위험 단계에서도 잎 손질 동작과 짙은 잎색이 함께 보인다',async()=>{
 const assets=Object.fromEntries(await Promise.all(Object.entries(R.files)
  .filter(([name])=>name.startsWith('species_')).map(async([name,file])=>[name,await loadImage(path.join(web,file))])));
 const c=createCanvas(220,176).getContext('2d');
 const draw=c.drawImage.bind(c);
 let strips=0;
 c.drawImage=(...args)=>{
  if(args.length===9&&args[3]<12)strips++;
  draw(...args);
 };
 function paint(nutrition,reduced){
  c.resetTransform();c.clearRect(0,0,220,176);
  c.translate(110,155);c.scale(.1,.1);c.translate(-627,-1065.9);
  const species='jureong',leafState=Leaf.appearance({species,xp:150,B:55,nutrition});
  strips=0;
  R.draw(c,assets,{species,leafState,kind:'groom',phase:1.3,reduced});
  return {strips,pixels:Buffer.from(c.getImageData(0,0,220,176).data)};
 }
 const mild=paint(80,false),urgent=paint(90,false);
 assert.ok(mild.strips>50);
 assert.equal(urgent.strips,mild.strips);
 assert.ok(!urgent.pixels.equals(mild.pixels));
 assert.ok(paint(90,true).strips<mild.strips);
});
