'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const {createCanvas,loadImage}=require('@napi-rs/canvas');
const web=__dirname+'/../../app/src/main/assets/web/';
const F=require(web+'engine.js');
const Scene=vm.runInNewContext(fs.readFileSync(web+'scene.js','utf8')+'\nForestScene',{
 Forest:F,ForestEffects:require(web+'world-effects.js')
});
const w=360,h=576,rock={x:-.12,y:1.073};
const garden=()=>{
 const s=F.create(0,410);
 s.started=true;s.worldTick=100;s.environment.tutorialDone=true;s.recruitment.nextAttempt=1e9;
 Object.assign(s.weather,{kind:'sun',wind:0,intensity:0,transition:0});
 return s;
};
const scene=s=>Object.assign(Object.create(Scene.prototype),{w,h,state:()=>s,preview:{},assets:{meadowButterfly:{}}});
const roots=list=>list.ferns.map(({x,y})=>[x,y]);

test('이끼의 숲에서 바위에 가린 고사리 한 포기만 옆으로 옮기고 취소와 재진입에서도 같은 위치를 쓴다',()=>{
 const s=garden(),sc=scene(s),before=JSON.stringify(s),base=sc.mossPlants(s);
 sc.preview={rock};
 const draft=sc.mossPlants(s),moved=draft.ferns.filter((p,i)=>p.x!==base.ferns[i].x||p.y!==base.ferns[i].y);
 assert.equal(draft.ferns.length,base.ferns.length);
 assert.equal(moved.length,1);
 assert.ok(F.World.inside(s,moved[0],F.World.REGIONS.forest));
 assert.ok(!sc.groundBlocks(s).some(box=>F.World.inside(s,moved[0],box)));
 sc.preview={rock:{x:.31,y:.89}};
 assert.deepEqual(roots(sc.mossPlants(s)),roots(base));
 sc.preview={};
 assert.equal(sc.mossPlants(s),base);
 assert.equal(JSON.stringify(s),before);
 const placed=F.transaction(s,t=>F.layout(t,{rock}),()=>true);
 assert.deepEqual(roots(sc.mossPlants(placed)),roots(draft));
 const loaded=F.migrate(F.clone(placed));
 assert.deepEqual(roots(scene(loaded).mossPlants(loaded)),roots(draft));
 const stored=F.transaction(placed,t=>F.storeObject(t,'rock'),()=>true);
 assert.deepEqual(roots(sc.mossPlants(stored)),roots(base));
 sc.restorePreview={id:'rock',...rock};
 assert.deepEqual(roots(sc.mossPlants(stored)),roots(draft));
 sc.restorePreview=null;
 assert.deepEqual(roots(sc.mossPlants(stored)),roots(base));
 const restored=F.transaction(stored,t=>F.unstoreObject(t,'rock',rock),()=>true);
 assert.deepEqual(roots(sc.mossPlants(restored)),roots(draft));
});

test('사물 옆으로 옮긴 고사리는 그림과 터치가 함께 이동하고 주변까지 막히면 숨는다',async()=>{
 const s=garden(),sc=scene(s),save=JSON.stringify(s);
 sc.assets.fern6=await loadImage(web+'assets/forest/ferns/fern-6.png');
 sc.assets.gardenWide=createCanvas(1,1);
 sc.featherTerrain=im=>im;
 const c=createCanvas(300,180).getContext('2d');
 c.translate(135,145-1.05*h);
 const draw=()=>{
  c.clearRect(-135,1.05*h-145,300,180);
  sc.drawFloor(c,w,h);
  const rgba=c.getImageData(0,0,300,180).data;
  let weight=0,center=0;
  for(let i=3;i<rgba.length;i+=4){weight+=rgba[i];center+=rgba[i]*((i>>2)%300);}
  return weight?center/weight:null;
 };
 const original=draw();
 sc.preview={rock};
 const moved=sc.mossPlants(s).ferns.find(p=>p.fern===6&&p.y>.9);
 assert.ok(draw()>original+20);
 assert.equal(sc.rustleSite(s,moved).x,moved.x);
 assert.equal(sc.rustleSite(s,{x:-.12,y:1.05}),undefined);
 const blocks=sc.groundBlocks(s);
 sc.groundBlocks=()=>[...blocks,{id:'large',x0:-.25,x1:.35,y0:.84,y1:1.24}];
 assert.equal(draw(),null);
 assert.equal(JSON.stringify(s),save);
});

test('길가 풀은 덮인 밑동만 쉬고 다른 풀의 발걸음 번호와 위치를 유지한다',()=>{
 const s=garden(),sc=scene(s),save=JSON.stringify(s),before=sc.grassSites(s);
 const root=before.find(p=>p.x===.31&&p.y===.87);
 assert.ok(root);
 sc.preview={rock:{x:root.x,y:root.y+.023}};
 const draft=sc.grassSites(s);
 assert.ok(!draft.some(p=>p.i===root.i));
 const edge=before.find(p=>p.x===.37&&p.y===.93);
 assert.ok(draft.find(p=>p.i===edge.i).fit.height<edge.fit.height);
 for(const q of draft){
  const old=before.find(p=>p.i===q.i);
  if(old){assert.equal(q.x,old.x);assert.equal(q.y,old.y);}
 }
 sc.preview={};
 assert.equal(sc.grassSites(s),before);
 assert.equal(JSON.stringify(s),save);
});

test('같은 배치 번호여도 다른 숲을 열거나 새 지역이 열리면 풀과 고사리 위치를 다시 확인한다',()=>{
 const a=garden(),b=garden(),sc=scene(a);
 F.layout(a,{rock});F.layout(b,{rock:{x:.31,y:.893}});
 assert.equal(a.layoutRevision,b.layoutRevision);
 const first=sc.mossPlants(a);
 assert.equal(sc.mossPlants(F.clone(a)),first);
 const second=sc.mossPlants(b);
 assert.notDeepEqual(roots(second),roots(first));
 assert.ok(F.World.openLake(b));
 assert.notEqual(sc.mossPlants(b),second);
});

test('같은 바위라도 이끼의 숲, 깊은 대숲, 남쪽 숲의 가장자리 식생이 다르고 저장을 바꾸지 않는다',()=>{
 const s=garden(),W=F.World;
 s.worldTick=19560;W.openLake(s);s.sunlight.balance=19000;
 F.unlockArea(s,'south');
 if(!W.streamPreviewOpen(s))F.discoverCreek(s);
 s.world.bambooTrailFound=true;/* 1.3.233: 대숲은 바람들판 다음에 열린다. 검사는 샛길을 이미 찾은 숲에서 시작한다. */F.unlockArea(s,'lower');
 const sc=scene(s),before=JSON.stringify(s);
 const accents=(sc,t)=>sc.mossPlants(t).sprigs.filter(p=>p.owner==='rock');
 for(const [x,y,cell] of [[.88,1.15,0],[2.22,-1.4,3],[.21,1.74,4]]){
  sc.preview={rock:{x,y}};
  const preview=accents(sc,s);
  assert.equal(preview[0]?.cell,cell);
  for(const p of preview){
   assert(!W.inStream(s,p)&&!W.inWater(s,p));
   assert(!sc.mossPlants(s).blocks.some(b=>W.inside(s,p,b)));
  }
  const t=F.transaction(s,q=>F.layout(q,sc.preview),()=>true);
  assert.deepEqual(accents(scene(t),t),preview);
  const reopened=F.migrate(F.clone(t));
  assert.deepEqual(accents(scene(reopened),reopened),preview);
 }
 sc.preview={};
 assert.equal(JSON.stringify(s),before);
});

test('밑동은 비우고 양옆은 반대쪽으로 눕힌다. 확장 취소 시 원래 높이와 위치를 되찾는다',()=>{
 const s=garden(),sc=scene(s),near={x:.44,y:.84};
 sc.preview={rock:{x:.32,y:.86}};
 const blocks=sc.groundBlocks(s),fit=p=>sc.groundFit(p,blocks);
 assert.equal(fit({x:.32,y:.84}),null);
 assert(fit(near).lean>0&&fit({x:.20,y:.84}).lean<0);
 assert(fit({x:.32,y:.89}).height<fit({x:.32,y:.79}).height);
 assert.equal(fit({x:.84,y:.87}).height,1);
 sc.objectExpansionPreview={id:'rock',scale:1.5};
 assert.equal(sc.groundFit(near,sc.groundBlocks(s)),null);
 sc.objectExpansionPreview=null;
 assert.deepEqual(sc.groundFit(near,sc.groundBlocks(s)),fit(near));
});

test('시냇가의 이끼 통나무 아래로 바위 가장자리 풀이 자라지 않고 물길 편집도 따라간다',()=>{
 const s=garden(),W=F.World;
 s.worldTick=19560;W.openLake(s);s.sunlight.balance=19000;F.unlockArea(s,'south');
 if(!W.streamPreviewOpen(s))F.discoverCreek(s);
 F.buyWaterwayKit(s);
 const sc=scene(s),log=plants=>plants.blocks.find(b=>b.id==='creek-moss-log');
 const b=log(sc.mossPlants(s));
 assert(b);
 sc.preview={rock:{x:b.x1+.06,y:b.y0+.025}};
 const accents=sc.mossPlants(s).sprigs.filter(p=>p.owner==='rock');
 assert.equal(accents.length,1);
 assert(accents[0].x>sc.preview.rock.x);
 sc.preview={};
 const draft=F.clone(s.world.waterway);
 for(const i of [5,6,7])draft.points[i].y+=.18;
 const guideLayout=F.previewWaterway(s,draft);
 sc.streamPreview={mode:'path',guideLayout};
 const moved=log(sc.mossPlants(s));
 assert(moved.y0>b.y0+.05);
 sc.streamPreview.comparing=true;
 assert.deepEqual(log(sc.mossPlants(s)),b);
});
test('seasonal fern stamps soften translucent echoes and fade into the root without a cut edge',async()=>{
 const rootInk=vm.runInNewContext(fs.readFileSync(web+'scene.js','utf8')+'\nrootedFern',
  {Forest:F,ForestEffects:require(web+'world-effects.js')});
 for(const season of ['summer','spring','autumn','winter']){
  const file=season==='summer'?'ferns/fern-6.png':'seasons/fern-6-'+season+'.png';
  const source=await loadImage(web+'assets/forest/'+file);
  const out=rootInk(source,6,season);
  assert.equal(rootInk(source,6,season),out);
  const {width:w,height:h}=source;
  assert.equal(out.width,w);assert.equal(out.height,h);
  const c=createCanvas(w,h).getContext('2d');c.drawImage(source,0,0);
  const raw=c.getImageData(0,0,w,h).data,ink=out.getContext('2d').getImageData(0,0,w,h).data;
  let before=0,after=0,solid=0;
  for(let i=3;i<raw.length;i+=4){
   before+=raw[i];after+=ink[i];
   if(ink[i]>195)solid++;
   if(i>=4*w*(h-1))assert.ok(ink[i]<20);
  }
  assert.ok(after<before&&solid>50,season);
 }
});
