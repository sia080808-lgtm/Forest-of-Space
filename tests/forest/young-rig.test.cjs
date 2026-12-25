'use strict';
const {test,before}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {createCanvas,loadImage}=require('@napi-rs/canvas');
const web=path.resolve(__dirname,'../../app/src/main/assets/web');
const R=require(web+'/rig'),Y=require(web+'/young-rig'),A=require(web+'/coat-art'),E=require(web+'/editions');
const assets={},skills={
 ridley:{kind:'brush'},bonbon:{mist:2},neolbi:{kind:'umbrella',canopy:1},
 bosong:{kind:'drink',sniff:true},jureong:{kind:'rake'},duri:{bundle:{phase:'carry',progress:1}},
 superbum:{kind:'share',water:.8,side:-1},maria:{swimming:true},madi:{madiClip:'wind'}
};
before(async()=>{
 for(const key of [...Object.keys(Y.files),'willinckiiBundle'])assets[key]=await loadImage(path.join(web,R.files[key]));
});
function pet(species,birthEdition,blades){
 return {species,id:'test-'+species,visualStage:0,birthEdition,blades,
  coat:{body:'peach',bodyGene:'peach',leaf:['grass','grass']}};
}
function render(species,opts={},view=assets){
 const image=createCanvas(390,345),c=image.getContext('2d');
 c.translate(182,302);c.scale(.14,.14);c.translate(-627,-1065.9);
 let torn=false;c.onLeafTear=pts=>{torn=pts.length===2&&pts.flat().every(Number.isFinite);};
 const matrix=c.getTransform();
 R.draw(c,view,{species,young:true,phase:1.7,kind:'idle',...opts});
 assert.deepEqual(c.getTransform(),matrix);
 return {pixels:Buffer.from(c.getImageData(0,0,image.width,image.height).data),torn};
}
test('both entry points load nine seedling atlases before the common rig and retain Dico',()=>{
 for(const page of ['index.html','wallpaper.html']){
  const src=fs.readFileSync(path.join(web,page),'utf8');
  assert.ok(src.includes('"young-rig.js"')&&src.indexOf('"young-rig.js"')<src.indexOf('"rig.js"'));
 }
 assert.deepEqual(Object.keys(skills).sort(),Object.keys(E.parts).filter(s=>s!=='dico').sort());
 assert.equal(Y.has(assets,'dico'),false);assert.match(R.files.dicoYoung,/dico-young/);
});
for(const [sp,action] of Object.entries(skills)){
 test(sp+' draws its own skill, rear seat, rest and repair anchor with no adult assets',()=>{
  assert.ok(Y.has(assets,sp));
  const plain=render(sp).pixels;
  assert.ok(plain.some(v=>v));
  for(const opts of [action,{rear:true,sit:1},{kind:'sleep'},{kind:'walk',snow:1,leafState:7}]){
   assert.ok(!plain.equals(render(sp,opts).pixels),JSON.stringify(opts));
  }
  assert.ok(render(sp,{leafState:132}).torn);
  assert.ok(render(sp,{...action,reduced:true}).pixels.equals(render(sp,{...action,reduced:true,phase:4}).pixels));
 });
 test(sp+' isolates the body and each 100% leaf, preserving the saved genes',()=>{
  const key='bud_'+sp,n=assets[key].height,count=E.parts[sp].length;
  assert.equal(assets[key].width,n*(count+1));
  function tiles(slot){
   const p=pet(sp,'pied',E.parts[sp].map((_,i)=>i===slot?100:0)),initial=structuredClone(p);
   const view=A.forPet(assets,p),im=view[key],c=im.getContext('2d');
   assert.ok(render(sp,action,view).pixels.some(v=>v));
   assert.equal(view.coatTrouble,null);assert.deepEqual(p,initial);
   return Array.from({length:count+1},(_,i)=>Buffer.from(c.getImageData(i*n,0,n,n).data));
  }
  const blank=tiles(-1);
  for(let i=0;i<count;i++)tiles(i).forEach((frame,j)=>assert.equal(frame.equals(blank[j]),j!==i+1,'slot '+i+' tile '+j));
 });
}
test('the rolled canopy opens continuously over the guest and the deferred pass matches the single pass',()=>{
 let prev=0;
 for(let n=0;n<=20;n++){
  const open=n/20,opt={canopy:open,kind:'umbrella'};
  const full=render('neolbi',opt).pixels;
  let end=0;
  for(let i=3;i<full.length;i+=4)if(full[i]>95)end=Math.max(end,(i>>2)%390);
  if(n)assert.ok(end>=prev-1&&end<=prev+9,n+' '+end+' '+prev);
  prev=end;
  if(!n)continue;
  const c=createCanvas(390,345).getContext('2d');let pass;
  c.translate(182,302);c.scale(.14,.14);c.translate(-627,-1065.9);
  R.draw(c,assets,{...opt,young:true,species:'neolbi',phase:1.7,deferFront:true,onHood:(m,im)=>{pass={m,im};return true;}});
  assert.ok(pass);c.setTransform(pass.m);Y.hood(c,pass.im,{open});
  assert.ok(full.equals(Buffer.from(c.getImageData(0,0,390,345).data)));
 }
 assert.ok(prev>346);
});
test('all edition materials survive a partially marked moving crown',()=>{
 for(const name of Object.keys(E.looks)){
  const view=A.forPet(assets,pet('jureong',name,[100,38,0]));
  assert.ok(render('jureong',skills.jureong,view).pixels.some(v=>v));
  assert.equal(view.coatTrouble,null,name);
 }
});
test('the young body-cover pass always follows the body and precedes the front fronds',()=>{
 for(const species of Object.keys(skills)){
  const c=createCanvas(300,300).getContext('2d'),draw=c.drawImage.bind(c),calls=[];
  c.drawImage=(im,...args)=>{calls.push(args.length===8&&args[1]===48?'body':'part');draw(im,...args);};
  c.scale(.2,.2);
  R.draw(c,assets,{species,young:true,reduced:true,kind:'rest',bodyCover:()=>calls.push('cover')});
  assert.ok(calls.indexOf('body')>=0&&calls.indexOf('body')<calls.indexOf('cover'),species);
  assert.ok(calls.lastIndexOf('part')>calls.indexOf('cover'),species);
 }
});

const Space=require(web+'/spatial');
const size=p=>48*[.65,.78,.9,1][p.visualStage]*(['ridley','bonbon'].includes(p.species)?1.14:1);
function contact(actor,guest,kind,dir=1,opts={}){
 const o={kind,phase:.15,young:true,species:actor.species,...opts};
 const state={worldTick:100,individuals:[actor,guest]};
 Y.interact(o,{},actor,{state,pos:actor,w:360,h:576,size:size(actor),mirror:dir,elapsed:.32,
  position:q=>q,facing:()=>dir,petSize:q=>size(q)*Space.diameter(q)/Space.GU,adultSites:{}});
 return o;
}
function pose(p,opt,x=220,y=295,dir=1){
 const c=createCanvas(480,400).getContext('2d'),k=size(p)*5/1254;
 c.translate(x,y);c.scale(k*dir,k);c.translate(-627,-1065.9);
 R.draw(c,assets,{species:p.species,stage:p.visualStage,young:true,phase:.15,...opt});
 return c.getImageData(0,0,480,400).data;
}
test('Ridley touches narrow leaves on either side without moving either friend',()=>{
 for(const species of ['bosong','bonbon','jureong'])for(const dir of [-1,1])for(const visualStage of [0,1]){
  const actor={id:'p',species:'ridley',x:.5,y:.5,visualStage:0,skill:{k:'brush',target:'q'}};
  const q={id:'q',species,x:actor.x+dir*.063333333,y:.496,active:true,visualStage};
  const saved=structuredClone([actor,q]),opt=contact(actor,q,'brush',dir);
  const pal=pose(q,{},220+dir*114,295-.004*576*5,dir);
  const hand=pose(actor,opt,220,295,dir);
  let shared=0;
  for(let i=3;i<pal.length;i+=4)if(pal[i]>125&&hand[i]>125)shared++;
  assert.ok(shared>3,species+' stage '+visualStage+' direction '+dir+' overlap '+shared);
  assert.deepEqual([actor,q],saved);
 }
});
test('watering follows the recipient and does not retain the target after recovery',()=>{
 for(const dir of [-1,1]){
  const p={species:'superbum',x:.5,y:.5,visualStage:0,motion:{recipient:'q'}};
  const q={id:'q',species:'bonbon',x:.5+dir*.075,y:.5,visualStage:0,active:true};
  const opt=contact(p,q,'share');
  assert.equal(opt.side,dir);
  const pixels=pose(p,opt),x=Math.round(220+opt.aim.x*size(p)*5),y=Math.round(295+opt.aim.y*size(p)*5);
  let drops=0;
  for(let j=y-6;j<=y+6;j++)for(let i=x-6;i<=x+6;i++){
   const n=4*(j*480+i);
   if(pixels[n+3]>100&&pixels[n+2]>pixels[n]+20)drops++;
  }
  assert.ok(drops>2);
  const v={budReach:1,budAim:opt.aim};
  const idle={kind:'idle'};Y.interact(idle,v,p,{elapsed:.4});
  assert.equal(v.budAim,null);assert.equal(idle.shareBlend,0);
 }
});
test('Corona tracks the skill leaf in two-second strokes without adjusting the litter count',()=>{
 const s={worldTick:12,objects:{litter:{leaves:[{id:1,x:.4,y:.5},{id:2,x:.59,y:.5}]}}};
 const p={x:.5,y:.5,species:'jureong',visualStage:0,skill:{k:'rake',ids:[1,2],at:12,cx:.5,cy:.47}};
 for(const tick of [12,13,14,15]){
  s.worldTick=tick;
  const prev=structuredClone(s),target=Y.rakeTarget(s,p.skill),opt={kind:'rake',phase:.86};
  assert.equal(target.id,tick<14?1:2);
  const mirror=target.x>p.x?-1:1;
  Y.interact(opt,{},p,{state:s,pos:p,w:360,h:576,size:size(p),mirror,elapsed:.4});
  assert.ok(opt.aim.x<0&&opt.aim.goal===0);assert.deepEqual(s,prev);
  assert.ok(!render('jureong',opt).pixels.equals(render('jureong',{...opt,aim:{x:-.36,y:0,goal:0}}).pixels));
 }
});
test('all nine show a second growth pose and remain drawable with snow, wet torn leaves and variable pigments',()=>{
 for(const [sp,action] of Object.entries(skills)){
  const petView=A.forPet(assets,pet(sp,'geum',E.parts[sp].map((_,i)=>i===0?100:32)));
  assert.ok(!render(sp,{stage:0}).pixels.equals(render(sp,{stage:1}).pixels),sp);
  const result=render(sp,{...action,stage:1,snow:.8,leafState:4|16|128},petView);
  assert.ok(result.torn,sp);assert.equal(petView.coatTrouble,null);
 }
});
test('the two Madi casts differ and movement reduction freezes the lift even as cast time advances',()=>{
 const still=(madiClip,madiAge)=>render('madi',{madiClip,madiAge,reduced:true}).pixels;
 assert.ok(!still('wind',0).equals(still('warmth',0)));
 assert.ok(still('wind',0).equals(still('wind',.5)));
});

test('both young guest perches land on visible pixels at rest and in action',()=>{
 for(const [species,skill] of Object.entries(skills))for(const visualStage of [0,1]){
  const p={species,visualStage},points=Y.perches(species,visualStage,1);
  for(const opts of [{},...Array.from({length:6},(_,i)=>({...skill,phase:i/5}))]){
   const d=pose(p,opts);
   for(const [x,y] of points){
    const px=Math.round(220+x*size(p)*5/48),py=Math.round(295+y*size(p)*5/48);
    assert.ok(d[(py*480+px)*4+3]>80,[species,visualStage,opts.phase,px,py].join('/'));
   }
  }
 }
});
test('1.3.212 shoot tint follows the designated young frond on both sides, with no tint under a special coat',()=>{
 const H=require(web+'/heredity');
 const tips={
  ridley:{0:[[.33,.06]]},bonbon:{1:[[.73,.13]]},neolbi:{0:[[.40,.16]]},
  bosong:{1:[[.62,.07]]},jureong:{2:[[.9,.53]]},duri:{0:[[.10,.61]],2:[[.92,.65]]},
  superbum:{0:[[.076,.25],[.318,.07]]},maria:{2:[[.082,.746]]},madi:{0:[[.727,.29],[.795,.36]]}
 };
 for(const [species,points] of Object.entries(tips)){
  const key='bud_'+species,raw=assets[key],w=raw.width,h=raw.height,c=createCanvas(w,h).getContext('2d');
  const sample=im=>{c.clearRect(0,0,w,h);c.drawImage(im,0,0);return c.getImageData(0,0,w,h).data;};
  const render=(tip,birthEdition)=>{
   const p=pet(species,birthEdition,birthEdition?E.parts[species].map(()=>100):undefined);
   p.coat={body:'mid',bodyGene:'mid',leaf:[H.native(species),'grass']};
   if(tip)p.coat.tip='cherry';
   const view=A.forPet(assets,p),result=sample(view[key]);assert.equal(view.coatTrouble,null);
   return result;
  };
  const a=sample(raw),b=render(true);
  const changed=(x,y)=>{const i=(w*y+x)*4;return a[i+3]>180&&Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])>45;};
  for(let k=-1;k<E.parts[species].length;k++){
   const left=(k+1)*h;
   if(points[k]){
    for(const [u,v] of points[k])assert.ok(changed(left+Math.round(u*h),Math.round(v*h)),species+' tip '+k+' '+u);
   }else{
    let count=0;for(let y=0;y<h;y++)for(let x=left;x<left+h;x++)if(changed(x,y))count++;
    assert.equal(count,0,species+' tint leak '+k);
   }
  }
  assert.ok(Buffer.from(render(true,'geum')).equals(Buffer.from(render(false,'geum'))),species+' special');
 }
});
