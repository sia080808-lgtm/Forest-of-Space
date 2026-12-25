'use strict';
const test=require('node:test'),a=require('node:assert/strict'),path=require('node:path');
const {createCanvas,loadImage}=require('@napi-rs/canvas');
const web=path.resolve(__dirname,'../../app/src/main/assets/web')+'/';
const F=require(web+'engine'),H=require(web+'heredity'),E=require(web+'editions'),A=require(web+'coat-art'),R=require(web+'rig');
const trees={active:()=>['cherry','willow','zelkova'].map(id=>({id})),stage:()=>2,kind:x=>x};
test('all 16 are obtainable through observations without a single free friend slot',()=>{
 let s=F.create(0,51);s.deviceId='garden';
 const first=s.individuals[0],gene=F.clone(first.coat);
 a.throws(()=>E.observe(s,F.Trees),/나무/);
 a.throws(()=>E.wear(s,first.id,'geum'));
 for(let n=0;n<48&&E.known(s).length<16;n++){
  s.worldTick=n*3600+120;s.weather.kind=n%3?'rain':'sun';
  let available=E.observation(s,trees);
  if(!available.fresh.length)continue;
  const before=[...E.known(s)],got=E.observe(s,trees);
  a.ok(got.every(k=>!before.includes(k)));
  a.throws(()=>E.observe(s,trees));
  if(got.includes('yeobaek'))a.equal(E.keys.slice(0,7).every(k=>E.known(s).includes(k)),true);
 }
 a.equal(E.known(s).length,16);
 E.wear(s,first.id,'yeobaek');a.deepEqual(first.coat,gene);
 a.equal(first.birthEdition,undefined);
 s.weather.kind='sun';s.worldTick=0;
 const reload=F.migrate(JSON.parse(JSON.stringify(s)));
 a.equal(reload.individuals[0].edition,'yeobaek');
 E.wear(reload,first.id,null);a.equal(reload.individuals[0].edition,undefined);
 a.deepEqual(reload.individuals[0].coat,gene);
 const bad=F.clone(s);bad.editions.found=['invalid'];a.throws(()=>F.valid(bad));
});
test('birth rolls never consume game RNG, every fourth spore is protected, dressing up is not genetic',()=>{
 const s=F.create(0,456);s.deviceId='mist';
 const p=s.individuals[0],other=F.clone(p),rng=F.clone(s.rng);
 const original=F.clone(s);p.edition='geum';let misses=0;
 for(let i=0;i<120;i++){
  const kid={id:'spore-'+i},q=F.clone(kid);
  E.birth(s,kid,p,other,'cherry');E.birth(original,q,original.individuals[0],other,'cherry');
  a.deepEqual(kid,q);a.equal(kid.birthEdition,kid.edition);
  misses=kid.edition?0:misses+1;a.ok(misses<4);
 }
 a.deepEqual(s.rng,rng);
});
test('all base pigments express and geographic genes survive initial transfer',()=>{
 const species='ridley',parent={id:'one',species,coat:{body:'mid',bodyGene:'mid',leaf:['grass','deep']}};
 const colors=new Set(),skins=new Set();
 for(let i=0;i<6000;i++){
  const id='s'+i,area=['south','lakeshore','meadow','lower'][i%4],gene=H.BODY_PALETTE[1+i%3];
  parent.coat.bodyGene=gene;parent.coat.leaf[0]=i%2?'grass':'red';
  const born=H.inherit(id,parent,parent,{area,adapt:2,tree:'willow'});
  const c=H.express(born.coat,id,'test',born.touched);
  if(born.touched)a.equal(c.leaf[1],H.AREA_LIGHT[area]);
  a.equal(c.tip,'willow');a.ok(H.valid(c));
  if(area==='south')a.ok(!c.leaf.some(k=>H.LAND.includes(k)));
  for(const k of c.leaf)colors.add(k);skins.add(c.body);
 }
 a.equal(skins.size,5);a.equal(colors.size,12);
 const land={...parent,coat:{...parent.coat,leaf:['teal','teal']}};
 const roll=Array.from({length:200},(_,i)=>H.express(H.inherit('x'+i,parent,land).coat,'x'+i,'s',false));
 a.ok(roll.some(c=>c.leaf[0]==='teal'));
});
test('world and wallpaper keep plain assets, share identical looks and render each species without changing the pet',async()=>{
 const assets={};
 for(const [name,f] of Object.entries(R.files))assets[name]=await loadImage(web+f);
 const c=createCanvas(260,260).getContext('2d');
 for(const [i,species] of Object.keys(H.NATIVE).entries()){
  const p={id:'art-'+i,species,visualStage:3,coat:{body:'mid',bodyGene:'mid',leaf:[H.native(species),'grass']}};
  a.equal(A.forPet(assets,p),assets);
  const shot=(art,opt={})=>{c.resetTransform();c.clearRect(0,0,260,260);c.translate(130,220);c.scale(.10,.10);c.translate(-627,-1065.9);
   R.draw(c,art,{species,phase:2.1,kind:'walk',leafState:0,seed:2,...opt});return c.canvas.toBuffer('image/png');};
  const before=shot(assets);
  p.edition='yeobaek';const saved=JSON.stringify(p);
  const view=A.forPet(assets,p);a.equal(view,A.forPet(assets,{...p,id:'copy-'+i}));
  a.notDeepEqual(shot(view),before,species);
  shot(view,{leafState:F.Leaf.PALE|F.Leaf.DRY,expression:'happy'});
  a.equal(JSON.stringify(p),saved);
  delete p.edition;a.equal(A.forPet(assets,p),assets);a.deepEqual(shot(assets),before);
 }
});
