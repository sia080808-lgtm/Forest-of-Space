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
