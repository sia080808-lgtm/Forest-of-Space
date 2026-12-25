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

const size=p=>48*[.65,.78,.9,1][p.visualStage]*(['ridley','bonbon'].includes(p.species)?1.14:1);
function pose(p,opt,x=220,y=295,dir=1){
 const c=createCanvas(480,400).getContext('2d'),k=size(p)*5/1254;
 c.translate(x,y);c.scale(k*dir,k);c.translate(-627,-1065.9);
 R.draw(c,assets,{species:p.species,stage:p.visualStage,young:true,phase:.15,...opt});
 return c.getImageData(0,0,480,400).data;
}
// Requiring the silhouette to overlap a faraway friend forced long rubber
// arms. Measure the actual transform at the feet and the painted footprint.
function silhouette(p,opt,dir){
 const data=pose(p,opt,220,295,dir);
 let x0=480,x1=0,count=0;
 for(let i=3;i<data.length;i+=4)if(data[i]>115){
  const x=(i>>2)%480;x0=Math.min(x0,x);x1=Math.max(x1,x);count++;
 }
 return {width:x1-x0+1,count};
}
for(const [species,kind] of [['ridley','brush'],['jureong','rake']]){
 test(species+' uses the adult pivot and keeps its leaf area across a complete cycle',()=>{
  for(const visualStage of [0,1])for(const dir of [-1,1]){
   const p={species,visualStage},rest=silhouette(p,{kind:'idle'},dir);
   for(let i=0;i<=16;i++){
    const phase=i/10,opt={kind,phase,aim:{x:-2*dir,y:-1,goal:.4}};
    const action=silhouette(p,opt,dir);
    assert.ok(action.width<rest.width*1.26,JSON.stringify({p,phase,action,rest}));
    assert.ok(Math.abs(action.count/rest.count-1)<.09);
    const c=createCanvas(4,4).getContext('2d'),turn=c.rotate.bind(c),angles=[];
    c.rotate=a=>{angles.push(a);turn(a);};
    R.draw(c,assets,{species,young:true,stage:visualStage,...opt});
    assert.ok(Math.abs(angles[0]-(kind==='brush'?.07:.09*Math.sin(phase*4.2)))<1e-7);
    if(kind==='brush'){
     const tap=phase%1.6<.9?Math.max(0,Math.sin((phase%1.6)/.3*Math.PI)):0;
     assert.ok(angles.filter(a=>Math.abs(a-(.14+.1*tap))<1e-7).length>=2);
    }
   }
  }
 });
}
test('both sizes of Superbum use the same rim pour clock, on either side, only when wet',()=>{
 const S=require(web+'/superbum');
 for(const side of [-1,1])for(const water of [0,.9])for(const phase of [0,.6,1.2,3,5.4,6]){
  const opt={kind:'share',phase,side,water},adult=S.pose('share',phase,opt);
  const c=createCanvas(8,8).getContext('2d'),calls=[],draw=c.createLinearGradient.bind(c);
  c.createLinearGradient=(...args)=>{calls.push(args);return draw(...args);};
  R.draw(c,assets,{...opt,young:true,species:'superbum'});
  assert.equal(calls.length,+(adult.pour>.02));
  if(calls.length)assert.deepEqual(calls[0],[0,0,0,120]);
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
