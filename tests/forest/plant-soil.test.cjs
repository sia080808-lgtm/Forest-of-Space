const {test}=require('node:test'),a=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),{createCanvas}=require('@napi-rs/canvas');
const web=__dirname+'/../../app/src/main/assets/web/';
require(web+'compact-regions');
const F=require(web+'engine'),W=F.World,A=require(web+'admin'),B=F.BambooGrove;
function garden(){
 const s=F.firstGarden(0,{discovery:true,rockStart:false});
 s.started=true;s.worldTick=8680;s.sunlight.balance=2000;
 W.openLake(s);F.unlockArea(s,'south');
 Object.assign(W.creekClue(s),{since:7260,visited:true,sweeps:3,wet:7400,flow:8400});
 F.unlockArea(s,'creek');
 for(const id of ['meadow','lower'])A.run(F,s,'area',id,true);
 return A.seasonPreview(F,s,1,2).state;
}
function renderer(){
 const ctx={Forest:F,ForestEffects:{canvas:createCanvas,staticTexture:(c,im)=>im}};
 vm.runInNewContext(fs.readFileSync(web+'plant-soil.js','utf8'),ctx);
 return ctx.ForestPlantSoil;
}
test('new forests leave open ground without shrinking the map or thinning a saved forest',()=>{
 const s=garden(),bounds=W.viewBounds(s);
 const trunks=B.trunks(s);
 a.equal(trunks.length,17);
 a.equal(new Set(trunks.map(q=>q.o.a)).size,12);
 a.equal(trunks.filter(q=>q.o.a==='bamboo-single.webp').length,6);
 a.deepEqual(B.trunks(F.migrate(s,0)),trunks);
 delete s.world.openPlanting;
 const loaded=F.migrate(s,0);
 a.equal(B.trunks(loaded).length,32);
 a.deepEqual(W.viewBounds(loaded),bounds);
 F.valid(loaded);
});
test('one pigment cache survives pan and zoom and follows a relocated zelkova',()=>{
 const s=garden(),soil=renderer(),sc={assets:{gardenWide:createCanvas(32,48)}};
 const dst=createCanvas(360,576).getContext('2d'),cal=F.Environment.calendar(s);
 const paint=(view,w=360)=>soil.paint(sc,dst,w,w*1.6,s,cal,view);
 paint({x0:0,x1:1,y0:0,y1:1});
 const original=sc.rootWash;
 paint({x0:2,x1:2.5,y0:2,y1:2.5},720);
 a.equal(sc.rootWash,original);
 const from=F.Trees.active(s).find(t=>t.id==='zelkova-1'),to={x:.807,y:.283};
 const ink=({x,y})=>{
  const {image,b}=sc.rootWash;
  return image.getContext('2d').getImageData((x-b.x0)*image.width/(b.x1-b.x0),(y-b.y0)*image.height/(b.y1-b.y0),1,1).data[3];
 };
 const prev=ink(from),next=ink(to),old={x:from.x,y:from.y};
 F.WildPlants.place(s,'tree-zelkova-1',to);
 F.valid(s);paint();
 a.notEqual(sc.rootWash,original);
 a.ok(ink(old)<prev);
 a.ok(ink(to)>next);
 a.equal(sc.rootWash.image,original.image);
});
test('unopened gardens have no hidden grove or meadow pigment',()=>{
 const s=F.firstGarden(0,{discovery:true,rockStart:false});
 const rows=renderer().sites(s,F.Environment.calendar(s));
 a.ok(!rows.some(p=>p.kind==='bamboo'||p.kind==='grass'));
});
test('local cover builds from neighbours across cell boundaries and drops when separated',()=>{
 const soil=renderer();
 const row=(x,y,kind='grass',r=.31)=>({x,y,kind,r,opacity:.34});
 const p=row(.42,.26),near=row(.66,.28),empty=row(.42,1.1);
 const patch=[p,near,empty];
 soil.connect(patch);
 const pair=p.density;
 a.ok(pair>0&&pair<1);a.equal(near.density,pair);
 a.ok(near.link);a.equal(empty.density,0);
 soil.connect([...patch,row(.48,.31),row(.39,.34,'fern')]);
 a.ok(p.density>pair&&p.density<1);
 near.x+=1;
 soil.connect(patch);
 a.equal(p.density,0);a.equal(near.link,undefined);
});
test('divided culms keep their single-stem form during a move, growth and reload',()=>{
 const s=garden(),P=F.WildPlants;
 P.place(s,'bamboo-67',{x:.198,y:-.935},true);
 const shape=B.culmState(s).young[0].form;
 a.ok(Number.isInteger(shape)&&shape>=0&&shape<12);
 P.place(s,'bamboo-young-0',{x:.49,y:-1.207});
 a.equal(B.culmState(s).young[0].form,shape);
 a.equal(B.culmState(F.migrate(s,0)).young[0].form,shape);
 s.worldTick+=B.CYCLE.GROW;
 const adult=B.culmState(s).young[0];
 a.equal(adult.size,1);a.equal(adult.form,shape);
 s.world.bambooCycle.young[0].form=12;
 a.throws(()=>F.valid(s),/대숲 줄기/);
});
test('understory is a bounded visual layer, skipped in winter without changing saved plants',()=>{
 const soil=renderer(),s=garden(),before=JSON.stringify(s);
 const sc={assets:{gardenWide:createCanvas(8,8),bambooUnderstory:createCanvas(960,640),windMeadowGrassLow:createCanvas(64,32)},camera:{z:1}};
 const dst=createCanvas(64,80).getContext('2d'),cal=F.Environment.calendar(s);
 soil.paint(sc,dst,64,80,s,cal);
 const original=sc.rootWash;
 a.ok(original.accents.length>0&&original.accents.length<=soil.sites(s,cal).length);
 sc.camera.z=2.1;soil.paint(sc,dst,64,80,s,cal,{x0:.1,x1:.7,y0:-1.2,y1:-.7});
 a.equal(original,sc.rootWash);
 soil.paint(sc,dst,64,80,s,{...cal,id:'winter',index:3});
 a.equal(sc.rootWash.accents.length,0);
 a.equal(JSON.stringify(s),before);
});
test('a padded ground view follows pan, rebuilds on zoom or planting and respects the pixel budget',()=>{
 const Scene=vm.runInNewContext(fs.readFileSync(web+'scene.js','utf8')+'\nForestScene',
  {Forest:F,ForestEffects:{canvas:createCanvas},devicePixelRatio:2});
 const canvas=createCanvas(720,1096),c=canvas.getContext('2d');
 const sc=Object.assign(Object.create(Scene.prototype),{canvas,ctx:c,farLive:true});
 const base={};let draws=0,layer={};
 function draw(x,zoom=1){
  c.setTransform(zoom,0,0,zoom,x,0);
  sc.soilPair(c,layer,1,(ink,px,py)=>{
   draws++;
   if(ink!==c)a.ok(px>0&&py>0);
   ink.fillStyle='#765432';ink.fillRect(50,40,30,30);
  },base,'roots');
 }
 draw(0);draw(0);draw(16);
 a.equal(draws,2);
 a.ok(sc.soilLayer.image.width*sc.soilLayer.image.height<=1500000);
 c.resetTransform();c.clearRect(0,0,720,1096);draw(35);
 a.equal(c.getImageData(55,48,1,1).data[3],0);
 a.equal(c.getImageData(90,48,1,1).data[3],255);
 a.equal(draws,2);
 draw(120);a.equal(draws,3);
 draw(125,2);draw(130,2);draw(135,2);a.equal(draws,5);
 layer={};draw(135,2);a.equal(draws,6);
 sc.editing=true;draw(135,2);a.equal(draws,7);
});
test('wet fern pigment follows the open lake and does not alter fern ownership',()=>{
 const s=garden(),cal=F.Environment.calendar(s),soil=renderer(),saved=JSON.stringify(s);
 const roots=soil.sites(s,cal).filter(p=>p.mossRoot);
 a.ok(roots.some(p=>p.damp>.5)&&roots.some(p=>p.damp===0));
 a.equal(roots.length,F.SouthFerns.mossPlants(s).length);
 const closed=F.firstGarden(0,{discovery:true,rockStart:false});
 a.ok(soil.sites(closed,F.Environment.calendar(closed)).every(p=>!p.damp));
 a.equal(JSON.stringify(s),saved);
});
test('dividing bamboo never creates a harvestable fern',()=>{
 const s=garden(),roots=JSON.stringify(W.BambooFerns.all(s));
 F.WildPlants.place(s,'bamboo-67',{x:.198,y:-.935},true);
 a.equal(JSON.stringify(W.BambooFerns.all(s)),roots);
 a.ok(B.culmState(s).young.some(p=>p.x===.198));
});
