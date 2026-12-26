'use strict';
const test=require('node:test'),a=require('node:assert/strict'),path=require('node:path');
const {createCanvas,loadImage}=require('@napi-rs/canvas');
const web=path.resolve(__dirname,'../../app/src/main/assets/web')+'/';
const F=require(web+'engine'),H=require(web+'heredity'),E=require(web+'editions'),A=require(web+'coat-art'),R=require(web+'rig');
const trees={active:()=>['cherry','willow','zelkova'].map(id=>({id})),stage:()=>2,kind:x=>x};
test('legacy wear is cleared, actual lineage, old discoveries and deterministic marks survive reload',()=>{
 const s=F.create(0,51);s.editions={found:['geum','bi'],misses:3};
 const p=s.individuals[0];p.edition='geum';
 const plain=F.migrate(s);
 a.equal(plain.individuals[0].birthEdition,undefined);a.equal(plain.individuals[0].edition,undefined);
 a.deepEqual(E.known(plain),['geum','bi']);a.equal(E.wear,undefined);
 p.birthEdition='bi';
 const q=F.migrate(s),r=F.migrate(q);
 a.equal(q.individuals[0].birthEdition,'bi');a.equal(q.individuals[0].edition,undefined);
 a.deepEqual(q.individuals[0].blades,r.individuals[0].blades);
 r.individuals[0].blades=[-1,1,90];a.throws(()=>F.valid(r),/잎 무늬/);
});
test('season shards follow real calendar changes once, without a tree or open UI',()=>{
 const s=F.create(0,51),len=F.Environment.SEASON_LEN;
 s.started=true;s.environment.calendar.start=17;
 for(let n=1;n<=5;n++){
  s.worldTick=17+n*len-1;
  a.equal(E.collectShard(s),undefined);
  F.step(s,{visible:false});
  const k=F.Environment.SEASONS[(n-1)%4];
  a.equal(s.events.find(e=>e.type==='season'&&e.tick===s.worldTick)?.shard,k);
  a.equal(E.collectShard(s),undefined);
 }
 a.deepEqual(s.editions.shards,{spring:2,summer:1,autumn:1,winter:1});
 const saved=F.migrate(F.clone(s));
 a.equal(E.collectShard(saved),undefined);
 a.deepEqual(saved.editions.shards,s.editions.shards);
 saved.editions.shards.spring=-1;a.throws(()=>F.valid(saved),/조각/);
});
test('preview pays nothing and a legacy observation does not block the first real shard',()=>{
 const s=F.create(0,51);s.worldTick=s.environment.calendar.start+F.Environment.SEASON_LEN;
 s.previewTime='night';a.equal(E.collectShard(s),undefined);
 delete s.previewTime;s.editions={found:[],season:0};a.equal(E.collectShard(s),'spring');
 a.equal(E.shardCount(s,'spring'),1);
 s.worldTick+=F.Environment.SEASON_LEN;a.equal(E.collectShard(s),'summer');
});
test('shards are spent only on an eligible tree, then remembered until its next birth',()=>{
 const s=F.create(0,51),p=s.individuals[0];
 const tree={id:'cherry-1'},other={id:'willow-1'},grove={...trees,active:()=>[tree,other]};
 s.editions={found:[],shards:{winter:2}};
 a.throws(()=>E.useShard(s,grove,tree.id,'spring'),/조각/);
 a.throws(()=>E.useShard(s,grove,'missing','winter'),/성목/);
 a.throws(()=>E.useShard(s,{...grove,stage:()=>1},tree.id,'winter'),/나무/);
 a.equal(E.shardCount(s,'winter'),2);
 E.useShard(s,grove,tree.id,'winter');
 a.throws(()=>E.useShard(s,grove,tree.id,'winter'));
 a.equal(E.shardCount(s,'winter'),1);
 a.equal(E.plan(s,'cherry',[p],{},tree).rates.seol,8);
 E.birth(s,{id:'test',species:p.species},p,null,'willow',{},other);a.equal(tree.seasonMemory,'winter');
 E.birth(s,{id:'test2',species:p.species},p,null,'cherry',{},tree);a.equal(tree.seasonMemory,undefined);
 a.equal(E.plan(s,'cherry',[p],{},tree).rates.seol,undefined);
 E.useShard(s,grove,other.id,'winter');a.equal(E.shardCount(s,'winter'),0);
 a.throws(()=>E.useShard(s,grove,tree.id,'winter'),/조각/);
});
test('misses and previously worn looks never affect a roll, inheritance can change the blade count',()=>{
 const s=F.create(0,456);s.deviceId='mist';const p=s.individuals[0],rng=F.clone(s.rng);
 const other=F.clone(s);let longest=0,run=0,two=false,ordinary=0;
 for(let i=0;i<1200;i++){
  const kid={id:'spore-'+i,species:'ridley'},q=F.clone(kid),r=F.clone(kid);
  s.editions={found:[],misses:3};other.editions={found:[],misses:0};
  E.birth(s,kid,{...p,edition:'geum'},null,'cherry');E.birth(other,q,p,null,'cherry');
  a.deepEqual(kid,q);
  if(kid.birthEdition){run=0;ordinary++;}else longest=Math.max(longest,++run);
  E.birth(other,r,{...p,birthEdition:'geum',blades:[0,100,0]},null,'cherry');
  if(r.birthEdition==='geum'&&r.blades.filter(Boolean).length===2)two=true;
 }
 a.ok(longest>10&&two&&ordinary>0&&ordinary<210);a.deepEqual(s.rng,rng);
});
test('blade distribution and variable anatomy',()=>{
 const counts=[0,0,0,0,0];
 for(let i=0;i<15000;i++){
  const x=E.expression('ridley','id-'+i),n=x.filter(Boolean).length;
  counts[n===3?4:(n-1)*2+Number(x.includes(100))]++;
 }
 for(const [i,rate] of [.45,.30,.15,.08,.02].entries())a.ok(Math.abs(counts[i]/15000-rate)<.025,counts.join());
 for(const sp of Object.keys(H.NATIVE))for(let i=0;i<80;i++){
  const x=E.expression(sp,'id-'+i);
  a.equal(x.length,E.parts[sp].length);a.ok(x.some(Boolean));
 }
});
const specimen={species:'ridley',coat:{body:'cream',bodyGene:'cream',leaf:['grass','deep']},birthEdition:'blossom',blades:[100,0,48]};
test('studio, favorites, double confirmation, water, history, leaving and rollback',()=>{
 const first=F.create(0,34),start=F.totalWater(first);
 const s=F.transaction(first,v=>F.createSpecimen(v,specimen),()=>true);
 const p=s.individuals[1];a.ok(p.active&&p.adminMade);a.deepEqual(E.known(s),[]);
 a.equal(s.ledger.admin,50);
 F.favorite(s,p.id);a.throws(()=>F.sendAway(s,[p.id],true),/즐겨찾기/);F.favorite(s,p.id);
 a.throws(()=>F.sendAway(s,[p.id]),/희귀/);
 a.throws(()=>F.transaction(s,v=>F.sendAway(v,[p.id],true),()=>false),/저장/);a.equal(s.individuals.length,2);
 const t=F.transaction(s,v=>F.sendAway(v,[p.id],true),()=>true);
 a.equal(t.individuals.length,1);a.equal(F.totalWater(t),start);a.equal(t.departed[0].id,p.id);
 a.throws(()=>F.sendAway(t,[t.individuals[0].id],true),/남겨/);
 const r=F.migrate(t);F.valid(r);a.notEqual(F.createSpecimen(r,specimen),p.id);
 F.step(r);F.valid(r);
});
test('departed parent keeps the family tree and spore IDs cannot be reused',()=>{
 const s=F.create(0,86);s.settings.adoptByHand=true;
 const p=s.individuals[0];p.sporeStored=true;
 const q=F.Recruitment.germinate(s,p.id,F.personality,F.event);
 q.sporeStored=true;const kid=F.Recruitment.germinate(s,q.id,F.personality,F.event);
 F.sendAway(s,[q.id],true);F.valid(s);F.valid(F.migrate(s));
 a.equal(kid.parentId,s.departed[0].id);
 p.sporeStored=true;const next=F.Recruitment.germinate(s,p.id,F.personality,F.event);
 a.notEqual(next.id,kid.parentId);F.valid(s);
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
 a.deepEqual(skins,new Set(H.BODY_PALETTE));a.equal(colors.size,12);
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
  // Same pose and assets across different individuals, including both
  // animated skirts of Superbum, must use each individual's own colour.
  const seen=new Set([before.toString('base64')]);
  for(const i of E.parts[species].keys()){
   const pet={...p,id:species+i,birthEdition:'geum',blades:E.parts[species].map((_,j)=>i===j?100:0)};
   const picture=shot(A.forPet(assets,pet)).toString('base64');
   a.ok(!seen.has(picture),species+' '+i);seen.add(picture);
  }
  a.deepEqual(shot(assets),before);
  p.birthEdition='yeobaek';p.blades=E.parts[species].map(()=>100);const saved=JSON.stringify(p);
  const view=A.forPet(assets,p);a.equal(view,A.forPet(assets,{...p,id:'copy-'+i,patternSeed:p.id}));
  a.notDeepEqual(shot(view),before,species);
  shot(view,{leafState:F.Leaf.PALE|F.Leaf.DRY,expression:'happy'});
  a.equal(JSON.stringify(p),saved);
  delete p.birthEdition;delete p.blades;a.equal(A.forPet(assets,p),assets);a.deepEqual(shot(assets),before);
 }
});
test('release multiple friends at the 50-record limit and fill free slots without reusing their IDs',()=>{
 const s=F.create(0,51);s.settings.adoptByHand=true;
 const p=s.individuals[0],R=F.Recruitment;
 for(let i=0;i<49;i++){p.sporeStored=true;R.germinate(s,p.id,F.personality,F.event);}
 F.valid(s);
 const ids=s.individuals.slice(1,4).map(q=>q.id);
 const next=F.transaction(s,t=>F.sendAway(t,ids,true),()=>true);
 a.equal(next.individuals.length,47);a.equal(next.departed.length,3);
 next.individuals[0].sporeStored=true;
 const q=R.germinate(next,p.id,F.personality,F.event);
 a.equal(q.id,'spore-50');a.ok(!ids.includes(q.id));F.valid(F.migrate(next));
});
test('tree observation doubles the eligibility threshold once and does not turn into a guarantee',()=>{
 const s=F.create(0,19),p=s.individuals[0];s.deviceId='orchard';
 const tally=[0,0];
 for(let i=0;i<6000;i++)for(const boost of [0,1]){
  s.editions={found:[],...(boost?{boost:true}:{})};
  const child={id:'q-'+i,species:'ridley',coat:p.coat};
  E.birth(s,child,p,null,'cherry');if(child.birthEdition)tally[boost]++;
  a.equal(s.editions.boost,undefined);
 }
 a.ok(Math.abs(tally[0]/6000-.13)<.02&&Math.abs(tally[1]/6000-.26)<.025,tally.join());
});
async function coatAssets(...names){
 const assets={};
 for(const k of names)assets[k]=await loadImage(web+R.files[k]);
 return assets;
}
const pixels=im=>im.getContext('2d').getImageData(0,0,im.width,im.height).data;
function goldCount(im){
 const d=pixels(im);let n=0;
 for(let i=0;i<d.length;i+=4)if(d[i+3]>200&&d[i]>140&&d[i]-d[i+2]>49)n++;
 return n;
}
const artPet=(species,blades)=>({id:'watercolour',species,visualStage:3,birthEdition:'geum',blades,
 coat:{body:'mid',bodyGene:'mid',leaf:[H.native(species),'grass']}});
test('partial ink follows the selected blade, respects its area and reuses the baked cutout',async()=>{
 const assets=await coatAssets('rigLeaves');
 // Compare a light mark with the same dark unmarked base. The base now
 // colours all leaves, so using raw green as the denominator measures pigment.
 const p={...artPet('ridley',[0,58,0]),birthEdition:'pied'},part=A.forPet(assets,p).rigLeaves;
 a.equal(A.forPet(assets,{...p,blades:p.blades.slice()}).rigLeaves,part);
 const full=A.forPet(assets,{...p,blades:[0,100,0]}).rigLeaves;
 const base=pixels(A.forPet(assets,{...p,blades:[0,0,0]}).rigLeaves);
 const c=createCanvas(part.width,part.height);
 c.getContext('2d').drawImage(assets.rigLeaves,0,0,c.width,c.height);
 const d=pixels(part),all=pixels(full),src=pixels(c);
 let n=0,area=0;
 for(let i=0;i<d.length;i+=4){
  if(d[i+3]!==src[i+3])a.fail('source alpha changed');
  if(src[i+3]<190)continue;
  const delta=all[i+1]-base[i+1];
  if(delta>55){area++;if(d[i+1]-base[i+1]>.5*delta)n++;}
  else if(!delta&&Math.abs(d[i+1]-base[i+1])>4)a.fail('tint leaked');
 }
 a.ok(area>1000&&Math.abs(n/area-.58)<.04,n+'/'+area);
 const gold=n=>goldCount(A.forPet(assets,artPet('ridley',[0,n,0])).rigLeaves);
 a.ok(gold(58)>40&&gold(100)>gold(58));
 a.deepEqual(pixels(A.forPet({...assets},p).rigLeaves),d);
});
test('gold vein persists through 21 canopy poses, tucked leaves and independent fronds',async()=>{
 const assets=await coatAssets('neolbiCanopy','neolbiRainCanopy','madiTucked','madiBackSeat','willinckiiCurl','ellisiiFrondLeft','ellisiiFrondRight');
 const view=A.forPet(assets,artPet('neolbi',[0,100]));
 for(const im of [assets.neolbiCanopy,assets.neolbiRainCanopy])for(let i=0;i<=20;i++){
  const r=[i%7*670,Math.floor(i/7)*450,670,450],tile=view.coatCanopy(im,i,r);
  a.equal(view.coatCanopy(im,i,r),tile);
  a.ok(goldCount(tile)>30,'canopy '+i);
 }
 for(const [species,names] of [['madi',['madiTucked','madiBackSeat']],['duri',['willinckiiCurl']],['bonbon',['ellisiiFrondLeft','ellisiiFrondRight']]]){
  const aSet=A.forPet(assets,artPet(species,E.parts[species].map(()=>100)));
  for(const k of names)a.ok(goldCount(aSet[k])>8,k);
 }
});
test('1.3.206: a leaf that fails to paint once still draws the whole friend and is painted again',async()=>{
 const napi=require('@napi-rs/canvas'),make=napi.createCanvas,im=await loadImage(web+'assets/forest/rig/leaves.png');
 const art=()=>({rigLeaves:im});
 const pet={id:'studio-preview',species:'ridley',visualStage:3,coat:{body:'mid',bodyGene:'mid',leaf:['silver','silver']},patternSeed:'pattern-1',birthEdition:'geum',blades:[100,67,0]};
 const now=performance.now,clock={t:1000};performance.now=()=>clock.t;
 try{
  napi.createCanvas=()=>{throw RangeError('Out of memory at ImageData creation');};
  const view=A.forPet(art(),pet);
  a.equal(view.rigLeaves,im,'칠하지 못한 동안은 원래 잎');a.match(view.coatTrouble,/Out of memory/);
  napi.createCanvas=make;
  a.equal(view.rigLeaves,im,'바로 되풀이하지 않는다');
  clock.t+=600;
  const painted=view.rigLeaves;a.notEqual(painted,im);a.equal(view.coatTrouble,null);a.equal(view.rigLeaves,painted);
  // 끝내 안 되면 원래 잎으로 두고 더 애쓰지 않는다
  let calls=0;napi.createCanvas=()=>{calls++;throw RangeError('no');};
  const stuck=A.forPet(art(),{...pet,blades:[100,66,0]});
  for(let i=0;i<40;i++){a.equal(stuck.rigLeaves,im);clock.t+=5000;}
  a.equal(calls,5);a.equal(stuck.coatTrouble,'no');
 }finally{napi.createCanvas=make;performance.now=now;}
});

// 사용자 실기기(v1.3.209): 개체 생성에서 여백·잎 100/100/96 → "Cannot read properties of undefined (reading '412')".
// 갈래 지도에서 두 구역이 맞닿는 가장자리 픽셀이 기기의 GPU 래스터에서는 딱 반반(127,127)으로 읽힌다.
test('a blade map whose seam pixels read as an even mix still paints every special coat',async()=>{
 const fs=require('node:fs'),vm=require('node:vm');
 let seam=0;
 function Canvas(w,h){
  const c=createCanvas(w,h),get=c.getContext.bind(c);
  c.getContext=(...args)=>{
   const g=get(...args);
   if(w===720&&h===660&&!g.seamRead){
    const read=g.getImageData.bind(g);g.seamRead=true;
    g.getImageData=(...rect)=>{
     const im=read(...rect),d=im.data;
     for(let i=0;i<d.length;i+=4)if(d[i+3]>=128&&d[i]>0&&d[i]<255&&d[i+1]>0&&d[i+1]<255&&d[i+2]===0){d[i]=127;d[i+1]=127;seam++;}
     return im;
    };
   }
   return g;
  };
  return c;
 }
 const ctx={ForestHeredity:H,ForestEditions:E,OffscreenCanvas:Canvas,setTimeout,clearTimeout,performance};
 vm.runInNewContext(fs.readFileSync(web+'coat-art.js','utf8'),ctx);
 const api=ctx.ForestCoatArt,im=await loadImage(web+'assets/forest/rig/leaves.png');
 for(const edition of ['yeobaek','geum','blossom']){
  const view=api.forPet({rigLeaves:im},{id:'seam-'+edition,species:'ridley',visualStage:3,coat:{body:'mid',bodyGene:'mid',leaf:['gold','gold']},
   patternSeed:'pattern-1',birthEdition:edition,blades:[100,100,96]});
  const painted=view.rigLeaves;
  a.equal(view.coatTrouble,null,edition);a.notEqual(painted,im,edition);
 }
 a.ok(seam>100,'가장자리 픽셀을 실제로 바꿔 읽었다: '+seam);
});
// 반엽은 얼룩 덩이 다섯 자리에만 나타난다. 반엽 구역(갈래 끝에서 몇 %)에 덩이가 걸리지 않으면 기록만 반엽이고 잎은 민무늬였다.
test('a speckled founder always shows speckles on its expressed blade, and rich ones keep their look',async()=>{
 const fs=require('node:fs'),vm=require('node:vm'),source=fs.readFileSync(web+'coat-art.js','utf8');
 const knobs='const SPECKLE_SHARE=.12,SPECKLE_FLOOR=.012,SPECKLE_MOST=.6;';
 a.ok(source.includes(knobs));
 const load=text=>{const ctx={ForestHeredity:H,ForestEditions:E,OffscreenCanvas:createCanvas,setTimeout,clearTimeout,performance};vm.runInNewContext(text,ctx);return ctx.ForestCoatArt;};
 const now=load(source),before=load(source.replace(knobs,'const SPECKLE_SHARE=0,SPECKLE_FLOOR=0,SPECKLE_MOST=.6;'));
 for(const [species,name] of [['ridley','rigLeaves'],['bosong','species_bosong']]){
  const assets=await coatAssets(name);let bare=0,kept=0;
  for(let i=0,k=0;k<6;i++){
   const p={id:'f'+i,species,visualStage:3};E.welcome(p,'salt');
   if(p.coat.vari!=='speckle')continue;
   k++;
   const shown=api=>{
    // 같은 id로 그려 앞 친구의 그림을 붙들지 않는다. 그림은 합으로만 남긴다.
    const on=pixels(api.forPet(assets,{...p,id:'probe',patternSeed:p.id})[name]),off=pixels(api.forPet(assets,{...p,id:'probe-plain',patternSeed:p.id,blades:p.blades.map(()=>0)})[name]);
    let n=0,sum=0;
    for(let j=0;j<on.length;j+=4){
     if(Math.abs(on[j]-off[j])+Math.abs(on[j+1]-off[j+1])+Math.abs(on[j+2]-off[j+2])>30)n++;
     sum=(sum*31+on[j]+on[j+1]*3+on[j+2]*7)|0;
    }
    return [n,sum];
   };
   const [was,old]=shown(before),[is,fresh]=shown(now);
   a.ok(is>=900,species+' '+p.id+' '+p.blades.join('/')+': '+is);
   if(was<100)bare++;
   a.ok(is>=was,species+' '+p.id+': 얼룩은 줄지 않는다 '+was+' → '+is);
   if(fresh===old)kept++;
  }
  a.ok(bare>=1,species+': 예전에는 안 보이던 친구가 표본에 있다');a.ok(kept>=1,species+': 이미 잘 보이던 친구는 그림이 그대로다');
 }
});
test('live layers queue once, replace provisional art and recover if the worker fails',async()=>{
 const fs=require('node:fs'),vm=require('node:vm');
 const sent=[];let worker;
 const ctx={ForestHeredity:H,ForestEditions:E,OffscreenCanvas:createCanvas,createImageBitmap:async src=>src,
  Worker:class {constructor(){worker=this;}postMessage(job){sent.push(job);}terminate(){}},
  setTimeout,clearTimeout,performance};
 vm.runInNewContext(fs.readFileSync(web+'coat-art.js','utf8'),ctx);
 const api=ctx.ForestCoatArt,assets=await coatAssets('ellisiiLeaf','ellisiiBody');
 const pet={...artPet('bonbon',[0,60,100]),active:true},saved=JSON.stringify(pet);
 const warm=api.warm(assets,[pet]);warm('ellisiiLeaf');
 const view=api.forPet(assets,pet,true),first=view.ellisiiLeaf;
 a.equal(view.ellisiiLeaf,first);a.notEqual(first,assets.ellisiiLeaf);
 await new Promise(setImmediate);
 a.equal(sent.length,1);a.equal(sent[0].name,'ellisiiLeaf');
 const painted=createCanvas(470,629);
 worker.onmessage({data:{image:painted}});
 a.equal(api.forPet(assets,pet,true).ellisiiLeaf,painted);
 const next=api.forPet(assets,{...pet,birthEdition:'yeobaek'},true);
 a.notEqual(next.ellisiiLeaf,painted);
 await new Promise(setImmediate);
 a.equal(sent.length,2);worker.onerror();
 a.ok(next.ellisiiLeaf.width===assets.ellisiiLeaf.width);
 a.equal(next.coatTrouble,null);a.equal(JSON.stringify(pet),saved);
});
test('Ellisii and Ridley share a soft contact shadow only on recoloured views',async()=>{
 for(const [species,leaf,body] of [['bonbon','ellisiiLeaf','ellisiiBody'],['ridley','rigLeaves','rigBody']]){
  const assets=await coatAssets(leaf,body),p=artPet(species,[0,50,100]);
  const view=A.forPet(assets,p),shadow=view.coatShadow;
  const alphas=pixels(shadow).filter((_,i)=>i%4===3);
  a.ok(alphas.some(a=>a>0&&a<80));a.ok(alphas.every(a=>a<90));
  a.equal(A.forPet(assets,{...p,birthEdition:'seol'}).coatShadow,shadow);
  a.equal(A.forPet(assets,{...p,birthEdition:undefined,blades:undefined}),assets);
  a.equal(assets.coatShadow,undefined);
  if(species==='bonbon')a.equal(view[leaf].height,assets[leaf].height);
 }
});
test('1.3.212: the birth tree tints the ends of one chosen leaf per species, front and back',async()=>{
 // [layer, box the tint stays inside, the ends that must be tinted], as fractions of the image or shelf tile.
 const spec={
  ridley:[['rigLeaves',[.19,.13,.59,.31],[[.23,.25],[.37,.17],[.55,.215]]],['back',[.33,.61,.56,.73],[[.36,.68],[.43,.64],[.52,.665]]]],
  bonbon:[['ellisiiFronds',[.74,.19,.96,.38],[[.90,.27]]],['ellisiiFrondRight',[.74,.19,.96,.38],[[.90,.27]]],['back',[.59,.57,.72,.67],[[.67,.61]]]],
  neolbi:[['neolbiRear',[.04,.27,.25,.50],[[.08,.44]]],['back',[.16,.54,.29,.67],[[.19,.63]]]],
  bosong:[['species_bosong',[.74,.02,.90,.14],[[.795,.05],[.865,.06]]],['back',[.49,.54,.62,.64],[[.53,.57],[.59,.59]]]],
  jureong:[['species_jureong',[.89,.27,1,.41],[[.97,.38]]],['back',[.70,.85,.83,1],[[.785,.95]]]],
  duri:[['willinckiiFronds',null,[[.161,.422],[.816,.402],[.109,.813],[.201,.883]]],['willinckiiCurl',null,[[.789,.914],[.891,.809]]],['willinckiiBack',null,[[.225,.819],[.731,.613]]]],
  superbum:[['superbum_dry_crown',[0,.04,.49,.53],[[.28,.08],[.03,.37],[.13,.18],[.43,.15]]],
   ['superbum_wet_crown',[0,.04,.49,.45],[[.265,.09],[.05,.34],[.135,.18],[.42,.16]]],['back',[.05,.23,.50,.62],[[.29,.28],[.09,.50]]]],
  maria:[['maria',[.01,.68,.28,1],[[.03,.81],[.12,.95],[.24,.93]]],['back',[.22,.84,.38,1],[[.25,.94],[.325,.97]]]],
  dico:[['dico',[.14,0,.52,.23],[[.40,.03]]],['back',[.42,.58,.61,.70],[[.505,.62]]]],
  madi:[['madiCore',[.70,.03,.89,.17],[[.78,.06],[.85,.12]]],['madiTucked',[.62,.07,.82,.25],[[.72,.10],[.77,.19]]],['madiBackSeat',[.10,0,.30,.22],[[.19,.03],[.15,.16]]]]
 };
 a.deepEqual(Object.keys(spec).sort(),Object.keys(H.NATIVE).sort());
 const art={shelfBacks:await loadImage(web+'assets/forest/shelf-backs.webp'),shelfDicoMariaBacks:await loadImage(web+'assets/forest/shelf-backs-dico-maria.webp')};
 for(const [k,f] of Object.entries(R.files))art[k]=await loadImage(web+f);
 const pixels=(im,crop,w,h)=>{const c=createCanvas(w,h).getContext('2d');c.drawImage(im,...crop,0,0,w,h);return c.getImageData(0,0,w,h).data;};
 function check(p,layer,box,ends){
  const label=p.species+(p.visualStage<2?' young ':' ')+layer,view=A.forPet(art,p);let crop,name=layer;
  if(layer==='back'){
   const extra=p.species==='dico'||p.species==='maria';name=extra?'shelfDicoMariaBacks':'shelfBacks';
   const i=extra?(p.species==='maria'?2:p.visualStage<2?1:0):['ridley','bonbon','neolbi','bosong','jureong','duri','superbum'].indexOf(p.species);
   crop=[i%4*160,Math.floor(i/4)*160,160,160];
  }
  const im=view[name];a.equal(view.coatTrouble,null,label);crop??=[0,0,im.width,im.height];
  const [w,h]=[crop[2],crop[3]],now=pixels(im,crop,w,h),old=pixels(art[name],layer==='back'?crop:[0,0,art[name].width,art[name].height],w,h);
  const tinted=(x,y)=>{const i=4*(y*w+x);return now[i+3]>200&&Math.abs(now[i]-old[i])+Math.abs(now[i+1]-old[i+1])+Math.abs(now[i+2]-old[i+2])>45;};
  for(const [u,v] of ends)a.ok(tinted(Math.round(u*w),Math.round(v*h)),`${label} end ${u},${v}`);
  // Willinckii is tinted by its own yellow curl ends. They stay a small part of the mane.
  if(!box){let on=0,all=0;for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(now[4*(y*w+x)+3]>200){all++;on+=tinted(x,y);}a.ok(on/all<.16,`${label} covers ${on/all}`);}
  else for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(tinted(x,y))a.ok(x>=box[0]*w-2&&x<=box[2]*w+2&&y>=box[1]*h-2&&y<=box[3]*h+2,`${label} leaks to ${(x/w).toFixed(3)},${(y/h).toFixed(3)}`);
 }
 const pet=(species,more={})=>({id:'tip-'+species,species,visualStage:3,coat:{body:'mid',bodyGene:'mid',leaf:[H.native(species),'grass'],tip:'cherry'},...more});
 for(const [species,layers] of Object.entries(spec))for(const row of layers)check(pet(species),...row);
 const young=pet('dico',{id:'tip-young',visualStage:1});
 check(young,'dicoYoung',[.30,0,.75,.23],[[.62,.03]]);check(young,'back',[.44,.58,.61,.71],[[.525,.62]]);
 // Leaves that carry no shoot keep the untouched source, and special coats still cover the tint.
 const neolbi=A.forPet(art,pet('neolbi'));a.equal(neolbi.neolbiFront,art.neolbiFront);a.equal(neolbi.coatCanopy,undefined);
 a.equal(A.forPet(art,pet('bonbon')).ellisiiLeaf,art.ellisiiLeaf);
 const special=tip=>{const p=pet('ridley',{id:'tip-gold'+tip,patternSeed:'gold',birthEdition:'geum',blades:[100,0,0]});if(!tip)delete p.coat.tip;return A.forPet(art,p).rigLeaves.toBuffer('image/png');};
 a.deepEqual(special(true),special(false));
});

test('single-blade masks follow the folds of the resting and rear poses of every species',async()=>{
 const assets=await coatAssets('madiTucked','madiBackSeat','dicoYoung','dico','willinckiiBack','willinckiiCurl');
 assets.shelfBacks=await loadImage(web+'assets/forest/shelf-backs.webp');
 assets.shelfDicoMariaBacks=await loadImage(web+'assets/forest/shelf-backs-dico-maria.webp');
 // Interior landmarks on the original sprites. Pairs on the same row or
 // column catch geometric splits that a whole-image colour count cannot.
 const cases=[
  ['madi','madiTucked',0,[[[185,66],[213,92],[81,86]],[[122,104],[179,127],[45,146]]],[116,163]],
  ['madi','madiBackSeat',0,[[[134,68],[156,98]],[[141,143],[209,201]]],[170,251]],
  ['dico','dico',0,[[[95,115],[119,238]],[[227,135],[217,262]],[[90,317],[263,342]]],[165,431]],
  ['duri','willinckiiBack',0,[[[49,109]],[[82,93]],[[111,110]]],[78,137]],
  ['ridley','shelfBacks',0,[[[61,109],[76,109]],[[63,132],[84,125]],[[95,115]]],[79,144]],
  ['bonbon','shelfBacks',1,[[[71,89],[87,85]],[[99,99]],[[59,123],[78,114]]],[81,139]],
  ['neolbi','shelfBacks',2,[[[52,94],[108,85]],[[46,119],[103,108]]],[79,143]],
  ['bosong','shelfBacks',3,[[[68,104]],[[83,95]],[[72,130],[85,121]]],[79,147]],
  ['jureong','shelfBacks',4,[[[48,119],[51,138]],[[85,106],[95,135]],[[121,135]]],[81,144]],
  ['superbum','shelfBacks',6,[[[51,69],[110,71]],[[36,139]],[[126,141]]],[81,130]],
  ['dico','shelfDicoMariaBacks',0,[[[84,114]],[[69,115]],[[72,138]]],[80,152]],
  ['maria','shelfDicoMariaBacks',2,[[[69,101]],[[92,104]],[[58,132]],[[102,133]]],[79,148]]
 ];
 for(const [species,name,tile,points,body] of cases){
  const count=E.parts[species].length;
  a.equal(points.length,count);
  for(let k=0;k<count;k++){
   const pet={...artPet(species,points.map((_,i)=>i===k?100:0)),birthEdition:'pied'};
   const view=A.forPet(assets,pet),im=view[name],d=pixels(im);
   const read=([x,y])=>{
    const i=4*((y+(tile>>2)*160)*im.width+x+(tile%4)*160);
    return d.subarray(i,i+4);
   };
   for(const [slot,samples] of points.entries())for(const point of samples){
    const [r,,,alpha]=read(point);
    a.ok(alpha>160&&(slot===k?r>155:r<105),species+' '+name+' '+point+' blade '+k+' '+read(point));
   }
   const [r,g,b,alpha]=read(body);
   a.ok(alpha>160&&r>g&&g>b&&r<160,species+' skin '+read(body));
  }
 }
 for(const name of ['dicoYoung','shelfDicoMariaBacks']){
  const render=blades=>pixels(A.forPet(assets,{...artPet('dico',blades),birthEdition:'pied',visualStage:0})[name]);
  const whole=render([100,0,0]);
  a.deepEqual(whole,render([0,100,0]));
  const x=name==='dicoYoung'?105:240,y=name==='dicoYoung'?120:109;
  a.ok(whole[4*(y*assets[name].width+x)]>155);
 }
 const curl=blades=>pixels(A.forPet(assets,{...artPet('duri',blades),birthEdition:'pied'}).willinckiiCurl);
 const at=(201*assets.willinckiiCurl.width+233)*4;
 a.ok(curl([0,0,100])[at]>155&&curl([100,0,0])[at]<105);
});
