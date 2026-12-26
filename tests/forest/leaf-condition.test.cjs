const {test}=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {createCanvas,loadImage}=require('@napi-rs/canvas');
const web=path.resolve(__dirname,'../../app/src/main/assets/web');
const F=require(web+'/engine.js'),Leaf=require(web+'/leaf-state.js'),W=require(web+'/weather-care.js');
const R=require(web+'/rig.js'),S=require(web+'/skills.js'),A=require(web+'/admin.js'),T=require(web+'/traits.js');

test('leaf looks use independent thresholds, compose, and turn off with recovery',()=>{
 const s=F.create(0),p=s.individuals[0];
 Object.assign(p,{B:12,nutrition:12,damage:5});Leaf.update(p);
 assert.equal(Leaf.flags(p),Leaf.DRY|Leaf.PALE|Leaf.TORN);
 p.damage=4.1;Leaf.update(p);assert.ok(Leaf.flags(p)&Leaf.TORN);
 const save=F.migrate(JSON.parse(JSON.stringify(s)));
 assert.ok(Leaf.flags(save.individuals[0])&Leaf.TORN);
 Object.assign(p,{B:50,nutrition:50,damage:3.9});Leaf.update(p);
 assert.equal(Leaf.flags(p),0);
});

test('Madi darkens the front leaf and raises its right lip without changing the eye opening',async()=>{
 for(const [asset,key] of [['madiLeaf','madiLeaf'],['madiTucked','madiTuckedLeaf']]){
  const source=await loadImage(path.join(web,R.files[asset]));
  const lifted=Leaf.texture(source,key,Leaf.RICH),w=lifted.width,h=lifted.height;
  const before=createCanvas(w,h).getContext('2d'),after=lifted.getContext('2d');
  before.drawImage(source,0,0,w,h);
  const x=Math.ceil(w*.84),width=Math.floor(w*.97)-x;
  const lipBottom=ctx=>{
   const pixels=ctx.getImageData(x,0,width,h).data;
   for(let i=pixels.length-1;i>0;i-=4)if(pixels[i]>180)return Math.floor(i/(width*4));
   return -1;
  };
  assert.ok(lipBottom(before)-lipBottom(after)>=h*.03,asset+' raises the free rim');
  const left=[0,0,Math.floor(w*.60),h];
  const intact=before.getImageData(...left).data,dyed=after.getImageData(...left).data;
  let darkened=0;
  for(let i=0;i<intact.length;i+=4){
   assert.equal(dyed[i+3],intact[i+3],asset+' keeps the left edge and opening intact');
   if(intact[i+3]>240&&intact[i]>dyed[i]+22)darkened++;
  }
  assert.ok(darkened>w*h*.07,asset+' pigments the width of the front leaf');
 }
});

test('Elephan shades the brim and folds the right tip while keeping the rear outline',async()=>{
 const front=await loadImage(path.join(web,R.files.neolbiFront));
 const rear=await loadImage(path.join(web,R.files.neolbiRear));
 const sample=(source,key,state)=>{
  const painted=Leaf.texture(source,key,state);
  const scale=Math.min(1,256/Math.max(source.width,source.height));
  const width=Math.round(source.width*scale),height=Math.round(source.height*scale);
  const ctx=createCanvas(width,height).getContext('2d');
  ctx.drawImage(painted,0,0,width,height);
  return {width,height,pixels:ctx.getImageData(0,0,width,height).data};
 };
 const base=sample(front,'neolbiFront',0),folded=sample(front,'neolbiFront',Leaf.RICH);
 const edge=[0,0];
 for(let y=0;y<base.height;y++)for(let x=0;x<base.width;x++){
  const i=(y*base.width+x)*4+3;
  if(Math.abs(base.pixels[i]-folded.pixels[i])>70){
   if(x<base.width*.33)edge[0]++;
   if(x>base.width*.74)edge[1]++;
  }
 }
 assert.equal(edge[0],0,'the left edge keeps its outline');
 assert.ok(edge[1]>60,'the exposed right end bends');
 const middle=Math.floor(base.height*.33)*base.width*4+Math.floor(base.width*.57)*4;
 assert.equal(folded.pixels[middle+3],base.pixels[middle+3]);
 assert.ok(base.pixels[middle]-folded.pixels[middle]>20,'the centre of the brim picks up pigment');
 for(const state of [0,Leaf.DRY,Leaf.TORN]){
  const original=sample(rear,'neolbiRear',state).pixels;
  const colored=sample(rear,'neolbiRear',state|Leaf.RICH).pixels;
  assert.notDeepEqual(colored,original);
  for(let i=3;i<original.length;i+=4)assert.equal(colored[i],original[i]);
 }
});

test('Veitchii bends all four exposed forks while preserving the leaf below them',async()=>{
 const source=await loadImage(path.join(web,R.files.species_bosong));
 const rect=[770,29,342,617],curled=Leaf.texture(source,'bosong',Leaf.RICH,rect);
 const {width:w,height:h}=curled,ctx=createCanvas(w,h).getContext('2d');
 ctx.drawImage(source,...rect,0,0,w,h);
 const a=ctx.getImageData(0,0,w,h).data,b=curled.getContext('2d').getImageData(0,0,w,h).data;
 for(const [left,right,top,bottom] of [[.04,.22,.17,.33],[.23,.39,.19,.34],[.53,.76,0,.16],[.78,.99,0,.16]]){
  let changed=0;
  for(let y=Math.ceil(top*h);y<bottom*h;y++)for(let x=Math.ceil(left*w);x<right*w;x++){
   const i=(y*w+x)*4+3;
   if(Math.abs(a[i]-b[i])>70)changed++;
  }
  assert.ok(changed>60,'each of the four fork silhouettes bends');
 }
 const lower=Math.ceil(h*.4)*w*4;
 assert.deepEqual(a.slice(lower),b.slice(lower),'the long leaf and lower stem remain fixed');
});

test('Superbum, Maria and Dico tint both outer fronds when overfed',async()=>{
 for(const [asset,key,leafHeight,bands] of [
  ['superbum_dry_crown','superbumCrown',null,[[0,.27,.15,.48],[.73,1,.15,.48]]],
  ['superbum_wet_crown','superbumWetCrown',null,[[0,.26,.10,.33],[.74,1,.10,.33]]],
  ['maria','maria',null,[[.15,.46,.07,.32],[.55,.84,.07,.32]]],
  ['dico','dico',286,[[.13,.47,.06,.32],[.64,.94,.28,.49]]]
 ]){
  const source=await loadImage(path.join(web,R.files[asset]));
  const rect=[0,0,source.width,leafHeight??source.height];
  const rich=Leaf.texture(source,key,Leaf.RICH,rect),w=rich.width,h=rich.height;
  const ctx=createCanvas(w,h).getContext('2d');
  ctx.drawImage(source,...rect,0,0,w,h);
  const base=ctx.getImageData(0,0,w,h).data,dyed=rich.getContext('2d').getImageData(0,0,w,h).data;
  for(const [left,right,top,bottom] of bands){
   let shaded=0;
   for(let y=Math.ceil(h*top);y<h*bottom;y++)for(let x=Math.ceil(w*left);x<w*right;x++){
    const i=(y*w+x)*4;
    if(base[i+3]>230&&dyed[i+3]>230&&base[i]-dyed[i]>12)shaded++;
   }
   assert.ok(shaded>w*h*.006,key+' visibly changes each outer leaf');
  }
 }
});

test('Ridley curls the crown and the hooked front fork on actual overflow and recovers at the level-specific limit',async()=>{
 const s=F.create(0),p=s.individuals[0],V=require(web+'/vitals.js');
 for(const xp of [0,150]){
  p.xp=xp;
  const {hi}=V.band(p,'n');
  p.nutrition=hi;
  assert.equal(Leaf.flags(p)&Leaf.RICH,0);
  p.nutrition=hi+.001;
  assert.ok(Leaf.flags(p)&Leaf.RICH);
  assert.equal(Leaf.flags({...p,species:'duri'})&Leaf.RICH,Leaf.RICH);
  p.nutrition=hi;
  assert.equal(Leaf.flags(p)&Leaf.RICH,0);
 }
 const src=await loadImage(path.join(web,R.files.rigLeaves)),curled=Leaf.texture(src,'ridley',Leaf.RICH);
 assert.equal(Leaf.texture(src,'ridley',Leaf.RICH),curled);
 const willinckii=await loadImage(path.join(web,R.files.willinckiiFronds));
 assert.notEqual(Leaf.texture(willinckii,'willinckiiFronds',Leaf.RICH),willinckii);
 const w=curled.width,h=curled.height,normal=createCanvas(w,h).getContext('2d');
 normal.drawImage(src,0,0,w,h);
 const current=curled.getContext('2d');
 const a=normal.getImageData(0,0,w,h).data,b=current.getImageData(0,0,w,h).data;
 const hoodStart=Math.floor(h*.44)*w*4;
 assert.deepEqual(a.slice(hoodStart),b.slice(hoodStart),'the broad leaf over the face retains its original pixels');
 const edges=[0,0];
 for(let y=0;y<Math.floor(h*.33);y++)for(let x=0;x<Math.floor(w*.65);x++){
  const i=(y*w+x)*4;
  if(Math.abs(a[i+3]-b[i+3])>80)edges[Number(x>w*.42)]++;
 }
 assert.ok(edges.every(n=>n>30),'both outside prongs change shape');
 let tipEdges=0;
 for(let y=Math.floor(h*.27);y<Math.ceil(h*.44);y++)for(let x=Math.floor(w*.68);x<Math.ceil(w*.85);x++){
  const i=(y*w+x)*4;
  if(Math.abs(a[i+3]-b[i+3])>80)tipEdges++;
 }
 assert.ok(tipEdges>30,'the fork used by the brush motion also changes shape');
 const contactX=Math.floor(965*w/src.width),contactY=Math.floor(445*h/src.height);
 for(let y=contactY-1;y<=contactY+1;y++)for(let x=contactX-1;x<=contactX+1;x++){
  assert.ok(b[(y*w+x)*4+3]>225,'the brush contact stays on the leaf');
 }
 const marked=Leaf.texture(src,'ridley',Leaf.RICH|Leaf.TORN|Leaf.DRY);
 let cuts;
 Leaf.markTear({onLeafTear:points=>{cuts=points;}},marked,0,0,w,h);
 assert.ok(cuts?.length===2&&cuts.flat().every(Number.isFinite));
});

test('gale damage uses the ten-second grace period and a single species resistance',()=>{
 for(const [species,expected] of [['ridley',7.5],['maria',9],['neolbi',4.5]]){
  const s=F.create(0),p=s.individuals[0];
  s.worldTick=1000;s.weather.wind=75;p.species=species;
  for(let i=0;i<10;i++)assert.equal(W.physiology(s,p),0);
  for(let i=0;i<50;i++)W.physiology(s,p);
  assert.ok(Math.abs(p.damage-expected)<1e-8,species);
  assert.equal(!!(Leaf.flags(p)&Leaf.TORN),expected>=5,species);
  assert.equal(W.physiology(s,p,{safeCare:true}),0);
 }
});

test('Dico recruit is valid and the skill preview works for both ages',()=>{
 const lvl=T.HEX.dico;
 assert.equal(Object.values(lvl).reduce((a,b)=>a+b,0),18);
 const s=F.create(0);A.run(F,s,'welcome','dico');F.valid(s);
 const p=A.motionPreview(F,'mend','dico'),buddy=p.state.individuals[1],dico=p.state.individuals[0];
 p.update(3);assert.equal(buddy.damage,12);
 p.update(1);assert.equal(buddy.damage,0);assert.equal(dico.skill,undefined);
 assert.equal(dico.skillRest.mend,p.state.worldTick+2);
 assert.equal(S.today(p.state,dico),1);
 assert.match(p.nextLabel(),/어린/);
 p.next();p.update(4);
 assert.equal(dico.visualStage,0);assert.equal(buddy.damage,2);
 assert.equal(Leaf.flags(buddy)&Leaf.TORN,0);
 assert.match(p.status(),/88 → 98/);
});

test('all active species show independent leaf conditions and deepening snow',async()=>{
 const assets=Object.fromEntries(await Promise.all(Object.entries(R.files).map(async([k,v])=>[k,await loadImage(path.join(web,v))])));
 const canvas=createCanvas(152,160),ctx=canvas.getContext('2d');
 const render=(species,leafState,young=false,snow=0)=>{
  ctx.resetTransform();ctx.clearRect(0,0,152,160);
  ctx.translate(76,141);ctx.scale(.076,.076);ctx.translate(-627,-1065.9);
  const cuts=[];
  ctx.onLeafTear=points=>cuts.push(points);
  R.draw(ctx,assets,{species,young,leafState,kind:'idle',phase:1,reduced:true,snow});
  delete ctx.onLeafTear;
  assert.equal(cuts.length>0,Boolean(leafState&Leaf.TORN),species+' exposes the rendered cut for mending');
  assert.ok(cuts.every(points=>points.length===2&&points.flat().every(Number.isFinite)));
  return Buffer.from(ctx.getImageData(0,0,152,160).data);
 };
 for(const [species] of F.SPECIES.filter(([id])=>!F.Recruitment.retired.includes(id))){
  const p={species,B:50,xp:0};p.nutrition=require(web+'/vitals.js').band(p,'n').hi+1; // just past this species' own nutrition limit
  assert.equal(Leaf.flags(p),Leaf.RICH,species+' derives the visual state from its actual nutrition');
  const normal=render(species,0);
  const changed=pixels=>{let n=0;for(let i=0;i<normal.length;i+=4)if(normal[i+3]>200&&pixels[i]-normal[i]>8)n++;return n;};
  const light=changed(render(species,0,false,.24)),heavy=changed(render(species,0,false,.92));
  assert.ok(light>0&&heavy>light,species+' shows more snow as it accumulates');
  for(const state of [Leaf.DRY,Leaf.PALE,Leaf.TORN,Leaf.DRY|Leaf.PALE|Leaf.TORN,Leaf.RICH,Leaf.RICH|Leaf.TORN|Leaf.DRY]){
   const pixels=render(species,state);
   assert.notDeepEqual(pixels,normal,species+' / '+state);
   assert.deepEqual(render(species,state),pixels,species+' / repeat '+state);
   if(state===Leaf.TORN){
    let cut=0;for(let i=3;i<normal.length;i+=4)if(normal[i]>230&&pixels[i]<100)cut++;
    if(species==='neolbi'){
     // The new notch opens onto the rear hood, so the complete silhouette stays intact.
     assert.equal(cut,0);
     const front=Leaf.texture(assets.neolbiFront,'neolbiFront',Leaf.TORN);
     const ctx=front.getContext('2d'),torn=ctx.getImageData(0,0,front.width,front.height).data;
     const source=createCanvas(front.width,front.height).getContext('2d');
     source.drawImage(assets.neolbiFront,0,0,front.width,front.height);
     const intact=source.getImageData(0,0,front.width,front.height).data;
     let opened=0;
     for(let i=3;i<torn.length;i+=4)if(intact[i]>230&&torn[i]<100)opened++;
     assert.ok(opened>25,'the notch opens in the front hood');
    }else assert.ok(cut>7,species+' retains a readable torn edge ('+cut+' pixels)');
   }
  }
 }
 assert.notDeepEqual(render('dico',0,true),render('dico',0));
 for(const young of [false,true]){
  const intact=render('dico',0,young),belowFronds=119*152*4;
  for(const state of [Leaf.DRY,Leaf.PALE,Leaf.TORN,7,Leaf.RICH]){
   const altered=render('dico',state,young);
   assert.notDeepEqual(altered.subarray(0,belowFronds),intact.subarray(0,belowFronds));
   assert.deepEqual(altered.subarray(belowFronds),intact.subarray(belowFronds),'Dico body and feet · '+young+' / '+state);
  }
 }
 const leaf=assets.rigLeaves;
 assert.equal(Leaf.texture(leaf,'ridley',Leaf.TORN),Leaf.texture(leaf,'ridley',Leaf.TORN));
 assert.equal(Leaf.texture(leaf,'ridley',0),leaf);
});

test('drought keeps the crown and hood attached while both outer hood tips sag',async()=>{
 const alphaAt=(canvas,x,y)=>canvas.getContext('2d').getImageData(
  Math.round(x*(canvas.width-1)),Math.round(y*(canvas.height-1)),1,1).data[3];
 for(const [asset,key,points] of [
  ['rigLeaves','ridley',[[.50,.43],[.55,.48]]],
  ['neolbiFront','neolbiFront',[[.56,.27],[.60,.28],[.61,.35]]],
  ['neolbiRear','neolbiRear',[[.57,.17],[.61,.19],[.52,.23]]],
 ]){
  const im=await loadImage(path.join(web,R.files[asset]));
  const normal=Leaf.texture(im,key,Leaf.PALE),dry=Leaf.texture(im,key,Leaf.DRY);
  for(const [x,y] of points){
   assert.ok(alphaAt(normal,x,y)>240,key+' original attachment');
   assert.ok(alphaAt(dry,x,y)>240,key+' dry attachment');
  }
  if(key==='neolbiFront'){
   const edgeY=(canvas,x)=>{
    for(let row=canvas.height-1;row>=0;row--){
     const y=row/(canvas.height-1);
     if(alphaAt(canvas,x,y)>175)return y;
    }
    throw Error('no visible hood edge');
   };
   for(const x of [.18,.86])assert.ok(edgeY(dry,x)-edgeY(normal,x)>.035,key+' outer tip '+x);
  }
 }
});

test('Maria wears the cross bandage on her hanging leaf and exposes that tear to Dico',async()=>{
 const image=await loadImage(path.join(web,R.files.maria));
 const normal=Leaf.texture(image,'maria',0),injured=Leaf.texture(image,'maria',Leaf.TORN);
 function at(source,u,v){
  const canvas=createCanvas(injured.width,injured.height),ctx=canvas.getContext('2d');
  ctx.drawImage(source,0,0,canvas.width,canvas.height);
  return [...ctx.getImageData(Math.round(u*canvas.width),Math.round(v*canvas.height),1,1).data];
 }
 const band=at(injured,.808,.707),leaf=at(normal,.808,.707);
 assert.ok(band[0]-leaf[0]>60&&band[1]-leaf[1]>60&&band[3]>230);
 for(const u of [.53,.59,.64])for(const v of [.655,.69,.73])assert.deepEqual(at(injured,u,v),at(normal,u,v));
 for(const flags of [Leaf.TORN,Leaf.TORN|Leaf.DRY,Leaf.TORN|Leaf.PALE,Leaf.TORN|Leaf.DRY|Leaf.PALE]){
  let tear;
  Leaf.markTear({onLeafTear(value){tear=value;}},Leaf.texture(image,'maria',flags),0,0,656,600);
  assert.ok(tear?.every(([x,y])=>x>510&&x<610&&y>390&&y<495),'mending follows the right frond in every leaf condition');
 }
});

function mendingWorld(damage=24,seed=123){
 const s=F.create(0,seed);s.worldTick=420;s.started=true;s.recruitment.nextAttempt=1e9;
 A.run(F,s,'welcome','dico');
 const [buddy,p]=s.individuals;
 Object.assign(p,{x:.35,y:.71,nutrition:60,B:58,energy:80,mood:80,moodSync:80,
  xp:0,visualStage:0,action:'wander',nextObjectChoice:40999});
 Object.assign(buddy,{species:'superbum',name:'슈퍼범',x:.45,y:.71,nutrition:65,B:60,
  damage,energy:65,mood:65,moodSync:65,action:'rest',restSelf:true,nextObjectChoice:40999});
 return {s,buddy,p};
}

test('Lv1 Dico approaches and mends a torn leaf once through the engine',()=>{
 const {s,buddy,p}=mendingWorld();
 F.step(s);
 assert.equal(p.skill.target,buddy.id);
 assert.ok(p.x>.35);
 while(p.skill?.phase==='go'&&s.worldTick<430)F.step(s);
 assert.equal(p.skill?.phase,'do');
 const at=p.skill.at;
 assert.equal(s.skills.seen.mendingSpider,at);
 F.advance(s,2);assert.ok(buddy.damage>23);
 assert.equal(F.Objects.affinity(s,p,buddy),0);
 F.step(s);
 assert.ok(buddy.damage>13&&buddy.damage<=14);
 assert.equal(buddy.mendedAt,at+3);
 assert.equal(buddy.skillHold,undefined);
 assert.equal(p.skillRest.mend,at+5);
 assert.equal(S.today(s,p),1);
 F.valid(s);
 const saved=F.migrate(JSON.parse(JSON.stringify(s)));
 assert.equal(saved.individuals.find(o=>o.id===buddy.id).mendedAt,at+3);
 assert.equal(saved.skills.seen.mendingSpider,at);
 assert.equal(F.Objects.affinity(saved,p,buddy),1);
 assert.deepEqual(F.Objects.closestFriend(saved,saved.individuals[0]).firstHelp,{kind:'mend',by:p.id});
});
test('Dico starts a friendship after completely fixing a visible tear smaller than five points',()=>{
 const {s,buddy,p}=mendingWorld(4.5);
 buddy.tornLeaves=true;
 for(let i=0;i<20&&!buddy.mendedAt;i++)F.step(s);
 assert.ok(buddy.mendedAt);
 assert.equal(buddy.damage,0);
 assert.ok(!(Leaf.flags(buddy)&Leaf.TORN));
 assert.equal(F.Objects.affinity(s,p,buddy),1);
 F.valid(s);
});

test('A nearby torn leaf takes priority over a free visit, even if Dico has reserved a shelter seat',()=>{
 for(const [seed,openedRequest] of [[1,false],[2,true]]){
  const {s,p,buddy}=mendingWorld(8,seed);
  p.nextObjectChoice=s.worldTick;
  F.step(s);
  assert.equal(s.shelters.nextRequest>1,openedRequest);
  assert.equal(p.shelter.phase,'outside');
  assert.equal(p.shelterRequest,undefined);
  assert.equal(p.objectTask,undefined);
  assert.equal(p.skill?.target,buddy.id);
  F.advance(s,5);
  assert.equal(buddy.damage,0);
  F.valid(s);
 }
 const {s,p}=mendingWorld(0,2);
 p.nextObjectChoice=s.worldTick;
 F.step(s);
 assert.equal(p.objectTask?.object,'shelter','no injured friend: keep the ordinary visit');
 assert.equal(p.shelter.phase,'moving');
});

test('An ordinary object choice cannot cancel Dico on the way or during the three-second stitch',()=>{
 const {s,p,buddy}=mendingWorld(8,1);
 p.x=.25;p.nextObjectChoice=s.worldTick+2;
 F.step(s);
 assert.equal(p.skill?.phase,'go');
 while(p.skill?.phase==='go'&&s.worldTick<443)F.step(s);
 assert.equal(p.skill?.phase,'do');
 const {at}=p.skill;
 p.nextObjectChoice=s.worldTick+1;
 buddy.nextObjectChoice=s.worldTick+1;
 F.advance(s,2);
 assert.equal(p.skill?.phase,'do');
 assert.equal(buddy.skillHold,p.id);
 // 1.3.187: 제자리에서 쉬는 동안 잎이 조금씩 낫는다(분당 1). 디코가 닿기 전 몇 틱의 몫만 줄어 있다.
 assert.ok(buddy.damage>7.9&&buddy.damage<=8,'not yet stitched: '+buddy.damage);
 F.step(s);
 assert.equal(buddy.damage,0);
 assert.equal(buddy.mendedAt,at+3);
 assert.equal(buddy.skillHold,undefined);
});

test('An urgent need or strong wind interrupts mending and leaves the friend free',()=>{
 for(const emergency of ['water','wind']){
  const {s,p,buddy}=mendingWorld(8,1);
  F.step(s);
  assert.equal(p.skill?.phase,'do');
  if(emergency==='water')p.B=15;
  else s.weather.wind=76;
  p.nextObjectChoice=s.worldTick;
  F.step(s);
  assert.equal(p.skill,undefined,emergency);
  assert.equal(buddy.skillHold,undefined,emergency);
  assert.ok(buddy.damage>7.9&&buddy.damage<=8,emergency+': the stitch did not land ('+buddy.damage+')');   // 1.3.187: 제자리 쉼의 몇 틱 몫만 줄었다
  assert.equal(buddy.mendedAt,undefined,emergency);
  assert.equal(F.Objects.affinity(s,p,buddy),0,emergency);
  assert.equal(p.skillRest.mend,s.worldTick+5,emergency);
 }
});

test('Healthy Dico mends a friend resting outdoors in the deep night, then rests again',()=>{
 for(const [energy,success] of [[96,true],[46,false]]){
  const {s,p,buddy}=mendingWorld(8);
  s.worldTick=3310;s.environment.tutorialDone=true;
  Object.assign(s.weather,{kind:'sun',wind:8,remaining:240,intensity:0});
  Object.assign(p,{x:.78,y:.73,xp:25,visualStage:1,B:45,nutrition:50,energy});
  Object.assign(buddy,{x:.66,y:.73,energy:75});
  const O=F.Objects;
  F.layout(s,{rock:{x:.58,y:.68}});
  Object.assign(O.patch(s,'rock'),{S:0,W:0});
  Object.assign(O.patch(s,'shade'),{S:1,W:0});
  for(const [q,spot] of [[p,'shade'],[buddy,'rock']]){
   const plan=O.option(s,q,spot,'rest','sleep');
   assert.equal(plan.fail,undefined);
   Object.assign(q,{x:plan.x,y:plan.y,action:'rest',target:spot,nextObjectChoice:s.worldTick+50});
   q.objectTask={...plan,since:s.worldTick,serial:s.objects.nextSession++,remaining:60,deadline:s.worldTick+150};
   assert.ok(O.at(s,q));
  }
  assert.equal(F.Environment.timeKey(s),'deep');
  F.step(s);
  assert.equal(p.skill?.target,success?buddy.id:undefined);
  F.advance(s,10);
  assert.equal(Number.isInteger(buddy.mendedAt),success);
  assert.equal(p.objectTask?.reason,'sleep');
  assert.equal(buddy.objectTask?.object,'rock');
  assert.equal(buddy.skillHold,undefined);
  if(success)assert.equal(buddy.damage,0);
  F.valid(s);
 }
});

test('Dico mends during nonurgent feeding and resumes eating afterward',()=>{
 for(const [urgent,success] of [[false,true],[true,false]]){
  const {s,p,buddy}=mendingWorld(8);
  s.environment.tutorialDone=true;
  Object.assign(s.weather,{kind:'sun',wind:8,remaining:240,intensity:0});
  Object.assign(p,{x:.43,y:.71,xp:25,visualStage:1,B:45,energy:95,
   objectNeeds:{nutrition:true},nextObjectChoice:s.worldTick});
  // one point under the friend's own feeding threshold is urgent; 46 is not
  p.nutrition=urgent?require(web+'/vitals.js').band(p,'n').warnLo-1:46;
  Object.assign(buddy,{x:.50,y:.71,energy:75});
  Object.assign(F.Objects.patch(s,'litter'),{U:15,S:1,W:0});
  F.advance(s,8);
  assert.equal(Number.isInteger(buddy.mendedAt),success);
  assert.equal(buddy.damage,success?0:8);
  assert.equal(p.objectTask?.kind,'nutrition');
  F.valid(s);
 }
});

test('Mending upgrades recovery only and locks the same target for 30 seconds',()=>{
 for(const [xp,amount] of [[0,10],[3,10],[8,14],[25,14],[40,18],[85,18],[115,22],[150,26]]){
  const {s,p,buddy}=mendingWorld(34);
  p.xp=xp;assert.ok(S.force(s,p));S.act(s,p);
  assert.equal(p.skill?.phase,'do');
  s.worldTick+=3;S.act(s,p);
  assert.equal(buddy.damage,34-amount);
  assert.equal(p.skillRest.mend,s.worldTick+2);
  const other={...F.clone(buddy),id:'other',x:.55,mendedAt:undefined,damage:12};
  s.individuals.push(other);
  const completed=s.worldTick;
  s.worldTick=completed+1;S.prepare(s);assert.equal(p.skill,undefined);
  s.worldTick=completed+2;S.prepare(s);assert.equal(p.skill?.target,other.id);
  S.stop(s,p);other.damage=0;Leaf.update(other);
  s.worldTick=completed+29;S.prepare(s);assert.equal(p.skill,undefined);
  s.worldTick=completed+30;S.prepare(s);assert.equal(p.skill?.target,buddy.id);
 }
});

test('Mending reserves the most damaged nearby friend and releases them if Dico is picked up',()=>{
 const {s,p,buddy}=mendingWorld();
 const mild={...F.clone(buddy),id:'mild',x:.51,damage:12};
 const other={...F.clone(p),id:'other-dico',x:.62,y:.76};
 s.individuals.push(mild,other);
 assert.ok(S.force(s,p));assert.equal(p.skill.target,buddy.id);
 assert.ok(S.force(s,other));assert.equal(other.skill.target,mild.id);
 S.act(s,p);assert.equal(buddy.skillHold,p.id);
 s.worldTick++;S.prepare(s,{held:p.id});
 assert.equal(buddy.skillHold,undefined);assert.equal(p.skill,undefined);
 assert.equal(buddy.damage,24);assert.equal(buddy.mendedAt,undefined);
 assert.equal(p.skillRest.mend,s.worldTick+5);
});

test('Migration clears the old Dico skill and lets existing saves keep playing',()=>{
 const {s,p,buddy}=mendingWorld();
 p.skill={k:'repose',target:buddy.id,start:s.worldTick,phase:'rest'};
 p.skillRest={repose:s.worldTick+300};
 const saved=F.migrate(JSON.parse(JSON.stringify(s)));
 const dico=saved.individuals.find(o=>o.id===p.id);
 assert.equal(dico.skill,undefined);assert.equal(dico.skillRest?.repose,undefined);
 F.valid(saved);
});

test('Dico swaps the open face for two closed lids and keeps the body joined during both steps',async()=>{
 const dico=await loadImage(path.join(web,R.files.dico)),dicoYoung=await loadImage(path.join(web,R.files.dicoYoung));
 for(const [young,image] of [[false,dico],[true,dicoYoung]]){
  const {width:w,height:h}=image;
  const canvas=createCanvas(w,h),c=canvas.getContext('2d');
  const draw=opt=>{
   c.resetTransform();c.clearRect(0,0,w,h);
   c.translate(w/2,h*.96);c.scale(h/(1.79*520),h/(1.79*520));c.translate(-627,-1065.9);
   R.draw(c,{dico,dicoYoung},{species:'dico',young,kind:'idle',phase:0,reduced:true,...opt});
  };
  const countMarks=()=>{
   const x0=Math.round(w*.23),y0=Math.round(h*.64),width=Math.round(w*.49),height=Math.round(h*.18);
   const {data}=c.getImageData(x0,y0,width,height);
   const light=Uint8Array.from({length:width*height},(_,i)=>{
    const k=i*4;return data[k]>222&&data[k+1]>207&&data[k+2]>170&&data[k+3]>220?1:0;
   });
   let marks=0;
   for(let i=0;i<light.length;i++){
    if(!light[i])continue;
    const pending=[i];light[i]=0;let area=0;
    while(pending.length){
     const j=pending.pop();area++;
     for(const next of [j%width?j-1:-1,j%width<width-1?j+1:-1,j-width,j+width]){
      if(light[next]){light[next]=0;pending.push(next);}
     }
    }
    if(area>5)marks++;
   }
   return marks;
  };
  draw({});assert.equal(countMarks(),3);
  for(const kind of ['rest','repose','sleep']){
   draw({kind});assert.equal(countMarks(),2,kind+' / young '+young);
  }
  draw({phase:4.75,reduced:false});assert.equal(countMarks(),2,'blink replaces the open eyes');
  const baseline=Buffer.from(c.getImageData(0,Math.floor(h*.91),w,h-Math.floor(h*.91)).data);
  for(const phase of [.2,.6]){
   draw({kind:'walk',phase,reduced:false});
   const left=Math.round(w*.47),top=Math.round(h*.911),width=Math.round(w*.06),height=Math.round(h*.027);
   const {data}=c.getImageData(left,top,width,height);
   for(let i=3;i<data.length;i+=4)assert.ok(data[i]>230,'the torso lower centre stays joined');
   assert.notDeepEqual(Buffer.from(c.getImageData(0,Math.floor(h*.91),w,h-Math.floor(h*.91)).data),baseline);
  }
 }
});

test('Ellisii curls both free fronds without exposing the dark crown',async()=>{
 const files=Object.entries(R.files).filter(([k])=>k.startsWith('ellisii'));
 const assets=Object.fromEntries(await Promise.all(files.map(async([k,v])=>[k,await loadImage(path.join(web,v))])));
 const c=createCanvas(270,300).getContext('2d');
 const draw=leafState=>{
  c.resetTransform();c.clearRect(0,0,270,300);
  c.translate(132,287);c.scale(.228,.228);c.translate(-627,-1065.9);
  R.draw(c,assets,{species:'bonbon',kind:'idle',phase:0,reduced:true,leafState});
  return [Buffer.from(c.getImageData(0,65,270,85).data),Buffer.from(c.getImageData(100,163,8,10).data)];
 };
 const [normalFronds,normalCap]=draw(0),[dryFronds,dryCap]=draw(Leaf.DRY);
 assert.notDeepEqual(dryFronds,normalFronds);
 assert.deepEqual(dryCap,normalCap);
});

test('nutrition fades Superbum foliage but keeps its water and fades both sides of Maria’s face opening',async()=>{
 const [wet,maria]=await Promise.all(['superbum_wet_crown','maria'].map(k=>loadImage(path.join(web,R.files[k]))));
 const pale=Leaf.texture(wet,'superbumWetCrown',Leaf.PALE);
 const damaged=Leaf.texture(wet,'superbumWetCrown',Leaf.TORN);
 const rich=Leaf.texture(wet,'superbumWetCrown',Leaf.RICH);
 const base=createCanvas(pale.width,pale.height),c=base.getContext('2d');
 c.drawImage(wet,0,0,pale.width,pale.height);
 const sample=(im,src,x,y)=>Array.from(im.getContext('2d').getImageData(
  Math.round(x*im.width/src.width),Math.round(y*im.height/src.height),1,1).data);
 assert.deepEqual(sample(pale,wet,240,163),sample(base,wet,240,163),'wet crown keeps its water colour');
 assert.notDeepEqual(sample(pale,wet,160,80),sample(base,wet,160,80),'the leaf itself fades');
 const waterBand=im=>im.getContext('2d').getImageData(80,82,93,22).data;
 assert.deepEqual(waterBand(damaged),waterBand(base),'tears and bandage stay clear of the water');
 assert.deepEqual(waterBand(rich),waterBand(base),'the two curled edges leave the water intact');

 const c2=createCanvas(656,600).getContext('2d'),scale=594/309;
 for(const cover of [undefined,()=>{}]){
  c2.resetTransform();c2.clearRect(0,0,656,600);
  c2.translate(345.5,581);c2.scale(1/scale,1/scale);c2.translate(-627,-1065.9);
  R.draw(c2,{maria},{species:'maria',kind:'idle',phase:1,reduced:true,expression:'neutral',leafState:Leaf.PALE,bodyCover:cover});
  for(const [x,y] of [[242,371],[255,376],[470,366],[474,367]]){
   const [r,g]=c2.getImageData(x,y,1,1).data;
   assert.ok(r>200&&g>195,'leaf next to the face fades completely at '+x+','+y);
  }
  const [r,g,b]=c2.getImageData(365,400,1,1).data;
  assert.ok(r<150&&r>g&&g>b,'skin stays brown');
 }
});

test('Dico nutrition fades the full length of both ages without changing the applied dye near the stem',()=>{
 const fronds=createCanvas(56,80);
 const c=fronds.getContext('2d');
 c.fillStyle='#849451';c.fillRect(0,0,56,80);
 for(const key of ['dico','dicoYoung']){
  const pale=Leaf.texture(fronds,key,Leaf.PALE).getContext('2d');
  const upper=Array.from(pale.getImageData(28,12,1,1).data);
  const base=Array.from(pale.getImageData(28,72,1,1).data);
  assert.deepEqual(base,upper,key+' dye does not taper toward the base');
  assert.ok(base[0]>base[1]&&base[1]>base[2]&&base[0]<223,key+' stays visible against light ground');
 }
});

test('Madi dry fronds drop both tips and retain the center attachment',async()=>{
 const leaf=await loadImage(path.join(web,'assets/forest/species/madi/leaf.png'));
 const normal=Leaf.texture(leaf,'madiLeaf',Leaf.PALE);
 const wilted=Leaf.texture(leaf,'madiLeaf',Leaf.PALE|Leaf.DRY);
 const firstOpaque=(im,u)=>{
  const {width,height}=im,x=Math.round((width-1)*u);
  const pixels=im.getContext('2d').getImageData(x,0,1,height).data;
  for(let y=0;y<height;y++)if(pixels[y*4+3]>140)return y;
  return height;
 };
 for(const u of [.12,.89])assert.ok(firstOpaque(wilted,u)-firstOpaque(normal,u)>normal.height*.25);
 assert.equal(firstOpaque(wilted,.50),firstOpaque(normal,.50));
});

test('Madi dyes the front and rear foliage and shows a cloth bandage in each pose',async()=>{
 const Madi=require(web+'/madi-rig.js');
 const assets=Object.fromEntries(await Promise.all(Object.entries(Madi.files).map(async([k,v])=>[k,await loadImage(path.join(web,v))])));
 const art=Madi.artFor(assets);
 function draw(pose,leafState){
  const c=createCanvas(128,100).getContext('2d'),options={x:64,y:88,scale:1.3,leafState};
  if(pose==='back')Madi.drawBack(c,art,options);
  else Madi.draw(c,art,Madi.poseAt(pose,.2,true),options);
  return (x,y)=>Array.from(c.getImageData(x,y,1,1).data);
 }
 const samples={
  idle:{leaves:[[70,40],[80,70]],patch:[93,77]},
  walk:{leaves:[[70,40],[80,70]],patch:[93,71]},
  back:{leaves:[[60,51],[46,72]],patch:[40,73]}
 };
 for(const [pose,{leaves,patch}] of Object.entries(samples)){
  const normal=draw(pose,0),pale=draw(pose,Leaf.PALE),torn=draw(pose,Leaf.TORN);
  for(const [x,y] of leaves){
   const [r,g,b,a]=pale(x,y);
   assert.ok(a>240&&b>normal(x,y)[2]+50&&r>g&&g>b&&r<223,pose+' changed all visible foliage');
  }
  assert.deepEqual(pale(60,82),normal(60,82),pose+' preserves the body');
  assert.ok(torn(...patch)[0]>220&&torn(...patch)[2]>160&&normal(...patch)[0]<190,pose+' shows the cloth bandage');
 }
});
