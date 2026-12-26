'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs'),vm=require('node:vm');
const {createCanvas,loadImage}=require('@napi-rs/canvas');
const web=path.resolve(__dirname,'../../app/src/main/assets/web');
const F=require(web+'/engine'),V=require(web+'/vitals'),R=require(web+'/rig');
const Condition=require(web+'/friend-condition'),Leaf=F.Leaf;

function garden(){
 const s=F.create(0,45),p=s.individuals[0];
 s.started=true;s.worldTick=1383;s.climate.T=50;
 Object.assign(p,{x:.45,y:.63,B:55,nutrition:55,energy:70});
 return {s,p};
}

test('수분·영양 경계와 회복이 겹쳐도 친구 카드와 같은 원인과 심각도를 표시한다',()=>{
 const {s,p}=garden();
 for(const xp of [0,150]){
  // this friend's own water band and nutrition band
  const {lo,hi}=V.band({...p,xp}),food=V.band({...p,xp},'n');
  for(const fields of [
   {B:lo-.01},{B:lo},{B:hi,wetFilm:1},{B:hi+.01},{B:85},{B:85.01,wetRecovery:true},
   {nutrition:food.lo-.01},{nutrition:food.hi+.01},{nutrition:15,damage:30},{nutrition:86,wetRecovery:true},
   {wetRecovery:true,B:hi},{leafRecovery:true,damage:20},{damage:5},{damage:4.9,tornLeaves:true}
  ]){
   const q={...p,xp,...fields},status=V.photoStatus(q);
   const {cause,halted}=Condition.read(s,q);
   assert.deepEqual({cause,halted},status);
   assert.equal(Boolean(Leaf.flags(q)&Leaf.WET),q.B>hi);
  }
 }
});

test('과습은 모든 친구의 잎에서 보이며, 영양 부족과 찢김이 겹쳐도 수선 위치가 남는다',async()=>{
 const assets=Object.fromEntries(await Promise.all(Object.entries(R.files)
  .map(async([key,file])=>[key,await loadImage(path.join(web,file))])));
 const c=createCanvas(152,160).getContext('2d');
 function render(species,young,leafState){
  c.resetTransform();c.clearRect(0,0,152,160);
  c.translate(76,141);c.scale(.076,.076);c.translate(-627,-1065.9);
  const cuts=[];
  c.onLeafTear=points=>cuts.push(points);
  R.draw(c,assets,{species,young,kind:'idle',phase:1,reduced:true,leafState});
  if(leafState&Leaf.TORN)assert.ok(cuts.some(pair=>pair.length===2&&pair.flat().every(Number.isFinite)),species);
  return c.getImageData(0,0,152,160).data;
 }
 for(const [species,young] of [...F.SPECIES.map(([id])=>[id,false]),['dico',true]]){
  const base=render(species,young,0),wet=render(species,young,Leaf.WET);
  let cooler=0;
  for(let i=0;i<base.length;i+=4){
   if(base[i+3]>200&&wet[i+3]>200&&wet[i+2]-base[i+2]>12&&base[i]-wet[i]>10)cooler++;
  }
  assert.ok(cooler>40,species+' 잎 안쪽에 청회색이 보여야 함');
  render(species,young,Leaf.WET|Leaf.TORN|Leaf.PALE);
  assert.deepEqual(render(species,young,0),base,species+' 회복 시 원화 복귀');
 }
});

test('낮과 밤 모두 실제 체감온도를 따르고 뿌리 노출 시간과 부담을 각각 구별한다',()=>{
 for(const tick of [1383,2100]){
  const {s,p}=garden();s.worldTick=tick;
  for(const T of [22,50,78]){
   s.climate.T=T;
   assert.equal(Condition.read(s,p).temp,V.temperature(s,p).label);
  }
  const site=F.Creatures.sites(s)[0].id;
  F.Creatures.arrive(s,{kind:'gnat',site});
  const {gnat}=F.Creatures.inSoil(s,site);
  gnat.larvae=35;
  for(const [seconds,burden] of [[119,20],[120,19.99]]){
   gnat.rootExposure={[p.id]:seconds};p.burden=burden;
   const info=Condition.read(s,p);
   assert.equal(info.roots,seconds>=F.Creatures.GNAT.LONG_EXPOSURE);
   assert.equal(info.burden,burden>=20);
  }
 }
});

function frame(info,p,t,reduced){
 const c=createCanvas(128,128).getContext('2d');
 c.translate(64,92);c.scale(1.5,1.5);
 Condition.draw(c,info,p,48,t,reduced);
 return Buffer.from(c.getImageData(0,0,128,128).data);
}

test('동작 줄이기에서도 상태 구분이 유지되며 그리기 횟수는 저장 상태에 영향을 주지 않는다',()=>{
 const images=[];
 for(const [fields,T=50] of [
  [{B:24}],[{B:80}],[{nutrition:22}],[{nutrition:80}],[{B:12}],[{B:92}],[{nutrition:11}],[{nutrition:93}],
  [{leafRecovery:true,damage:22}],[{wetRecovery:true,burden:41}],[{burden:25}],[{},22],[{},78]
 ]){
  const {s,p}=garden();Object.assign(p,fields);s.climate.T=T;
  const before=JSON.stringify(s),info=Condition.sample(s,p);
  const still=frame(info,p,.3,true);
  assert.deepEqual(frame(info,p,5.9,true),still);
  assert.ok(still.some((v,i)=>i%4===3&&v>30),JSON.stringify(fields));
  assert.ok(!images.some(other=>other.equals(still)),JSON.stringify(fields));
  images.push(still);
  assert.ok(!frame(info,p,.3,false).equals(frame(info,p,1.4,false)));
  assert.equal(JSON.stringify(s),before);
 }
});

test('평상시와 잎 손상에서는 별도 표시를 띄우지 않고 손상된 잎에 절개와 반창고를 그린다',async()=>{
 const {s,p}=garden();
 for(const damage of [0,8]){
  p.damage=damage;s.worldTick++;
  const info=Condition.sample(s,p);
  assert.equal(info.cause,damage?'잎 손상':null);
  assert.ok(!frame(info,p,.7,false).some(Boolean));
 }
 const source=await loadImage(path.join(web,R.files.rigLeaves));
 const torn=Leaf.texture(source,'ridley',Leaf.flags(p)),{width:w,height:h}=torn;
 const intact=createCanvas(w,h).getContext('2d');
 intact.drawImage(source,0,0,w,h);
 const a=intact.getImageData(0,0,w,h).data,b=torn.getContext('2d').getImageData(0,0,w,h).data;
 let cut=0,cloth=0,seam=0;
 for(let i=0;i<a.length;i+=4){
  if(a[i+3]<230)continue;
  if(b[i+3]<40)cut++;
  if(b[i+3]>230&&b[i]>225&&b[i+2]-a[i+2]>24)cloth++;
  if(b[i+3]>230&&a[i]-b[i]>20)seam++;
 }
 assert.ok(cut>15&&cloth>30&&seam>10);
});

test('앱과 바탕화면의 실제 스크립트 순서에서 같은 상태가 보이고 집어 들면 사라진다',()=>{
 for(const page of ['index.html','wallpaper.html']){
  const env=vm.createContext({URLSearchParams,document:{createElement:()=>createCanvas(1,1)}});
  const html=fs.readFileSync(path.join(web,page),'utf8');
  for(const [,file] of html.matchAll(/<script src="([^"]+)"/g)){
   vm.runInContext(fs.readFileSync(path.join(web,file),'utf8'),env,{filename:file});
   if(file==='scene.js')break;
  }
  const {s,p}=garden();s.settings.reducedMotion=true;p.B=80;
  const scene=Object.create(vm.runInContext('ForestScene.prototype',env));
  const canvas=createCanvas(360,576),ctx=canvas.getContext('2d');
  Object.assign(scene,{canvas,ctx,state:()=>s,w:360,h:576,phase:0,assets:{}});
  // Keep the real actor path, excluding the body already exercised above.
  env.ForestRig={draw(){}};
  function draw(held){
   ctx.clearRect(0,0,360,576);
   scene.pet(p,p,'idle',1,false,held);
   return Buffer.from(ctx.getImageData(0,0,360,576).data);
  }
  const before=JSON.stringify(s),wet=draw(false),held=draw(true);
  assert.equal(JSON.stringify(s),before);
  p.B=55;s.worldTick++;
  assert.ok(!wet.equals(draw(false)),page);
  assert.ok(held.equals(draw(true)),page);
 }
});

test('멀어진 카메라에서만 잎의 수선과 작은 이웃을 구별하고 원래 크기로 돌아가면 표시가 사라진다',()=>{
 const {s,p}=garden(),Art=require(web+'/creature-art');
 const before=JSON.stringify(s),normal=Condition.read(s,p);
 function render(zoom,info=normal,guests=null,time=1){
  const c=createCanvas(128,128).getContext('2d');
  c.translate(64,86);c.scale(2*zoom,2*zoom);
  const pose=c.getTransform().toString();c.globalAlpha=.92;
  const marker=Condition.draw(c,info,p,48,time,true,zoom,true,guests);
  if(marker){
   assert.equal(marker.mix,1);
   assert.ok(guests[marker.kind]);
   Art.puff(c,marker.kind,{...marker,still:true});
  }
  assert.equal(c.getTransform().toString(),pose);
  assert.ok(Math.abs(c.globalAlpha-.92)<.01);
  return Buffer.from(c.getImageData(0,0,128,128).data);
 }
 const blank=render(1);
 assert.ok(!blank.some(Boolean));
 const samples=[];
 for(const [info,guests] of [[{...normal,cause:'잎 손상'}],[normal,{mite:{density:30}}],[normal,{mealy:{density:30}}]]){
  assert.ok(render(1,info,guests).equals(blank));
  const small=render(.31,info,guests);
  assert.ok(small.some(Boolean));
  assert.ok(!samples.some(f=>f.equals(small)));
  assert.ok(render(.31,info,guests,9).equals(small));
  assert.ok(render(1.7,info,guests).equals(blank));
  samples.push(small);
 }
 const root=render(.31,{...normal,roots:true});
 assert.ok(!root.equals(blank)&&!root.equals(render(.31,{...normal,burden:true})));
 assert.ok(root.equals(render(.31,{...normal,roots:true},null,34)));
 const wet={...normal,cause:'과습',halted:true};
 assert.ok(render(.31,wet).equals(render(.31,wet,{mite:{density:55}})));
 assert.equal(JSON.stringify(s),before);
});

test('작은 화면에서 수분과 영양의 종류와 위험 단계가 각각 구분된다',()=>{
 const {s,p}=garden(),frames=[];
 for(const cause of ['수분 부족','과습','영양 부족','영양 과잉'])for(const halted of [false,true]){
  const c=createCanvas(120,120).getContext('2d');
  c.translate(48,64);c.scale(.61,.61);
  Condition.draw(c,{...Condition.read(s,p),cause,halted},p,48,1,true,.305);
  const pixels=Buffer.from(c.getImageData(0,0,120,120).data);
  const ink=pixels.filter((v,i)=>i%4===3&&v>190).length;
  assert.ok(ink>=36,cause+' visible at map scale: '+ink);
  assert.ok(!frames.some(f=>f.equals(pixels)));
  frames.push(pixels);
 }
});
