// 0.8.1 계절 풍경 (SRS v2.31 SE-16~): the paper background stays, the objects take the season's ink-wash pictures, season
// props, winter snow cover and footprints, seasonal footsteps and music. Render/audio only: the state never changes.
const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const web=path.resolve(__dirname,'../../app/src/main/assets/web'),F=require(web+'/engine'),E=F.Environment,Au=require(web+'/audio');
const game=()=>{const s=F.create(0,6);s.started=true;s.environment.calendar={start:0};return s;};

test('SE-16 the paper background never changes with the season (no seasonal colour over the world)',()=>{
 const s=game(),grade=t=>{s.worldTick=t;return JSON.stringify(E.lighting(s));};
 // same time of day and weather in every season gives the same world grade
 for(const t of [600+3600,600+7200,600+10800])a.equal(grade(t),grade(600));
 for(const se of ['spring','summer','autumn','winter'])a.equal(E.SEASON_TINT[se][3],0);
});

test('SE-17 seasonal pictures for every object picture and the season props exist',()=>{
 const dir=path.join(web,'assets/forest/seasons');
 for(const n of ['frame','shade-plant','shade-ground','terrain','shelter-art',...[1,2,3,4,5,6].map(i=>'fern-'+i)])for(const se of ['spring','autumn','winter'])a.ok(fs.statSync(path.join(dir,n+'-'+se+'.png')).size>500,n+se);
 for(const se of ['spring','autumn','winter'])a.ok(fs.statSync(path.join(dir,'garden-dry-'+se+'.jpg')).size>1000);
 for(const n of ['sprout-1','sprout-2','sprout-3','blossom','maple-1','maple-2','ginkgo-1','ginkgo-2','snow-1','snow-2'])a.ok(fs.statSync(path.join(dir,'props',n+'.png')).size>200,n);
 const scene=fs.readFileSync(path.join(web,'scene.js'),'utf8');for(const k of ['seasonProps','seasonFall','snowCover','springSeason','footprint','drawPrints'])a.match(scene,new RegExp(k+'\\('));
});

test('SE-18 each season has its own music (summer keeps the original tracks), day and night, full mixes',()=>{
 const s=game(),pick=(t,night)=>{s.worldTick=t;return Au.musicFor(s,night);};
 a.equal(pick(600,false),'springDay');a.equal(pick(600,true),'springNight');a.equal(pick(4200,false),'day');a.equal(pick(4200,true),'night');
 a.equal(pick(7800,false),'autumnDay');a.equal(pick(11400,true),'winterNight');
 a.equal(pick(3600+30,false),'springDay','the first 60 s of a season still play the last season (crossfade from halfway)');
 for(const k of Au.MUSIC){a.ok(Au.FILES[k].endsWith('_FULL.ogg'),k);a.ok(fs.statSync(path.join(web,'assets/audio',Au.FILES[k])).size>100000,k);}
 const save={...game(),environment:undefined};a.equal(Au.musicFor(save,false),'day','no calendar: the original music');
});

test('winter ground follows stored patch snow through buildup and thaw without writing to the save',()=>{
 const fx=require(web+'/world-effects'),s=game(),ctx=fx.canvas(1,1).getContext('2d');
 const b=F.World.bounds(s),ground=state=>fx.groundSnow(ctx,state,b,360,576);
 const setSnow=(state,amount)=>{for(const p of state.patches)p.snowWater=p.exposure*12*amount;};
 s.worldTick=12100;
 for(const p of s.patches)p.roofSnow=p.exposure*12;
 const before=JSON.stringify(s);
 a.equal(ground(s).art,null,'a snowy roof does not cover dry ground');
 a.equal(JSON.stringify(s),before);
 const shallow=F.clone(s);setSnow(shallow,.43);
 const view=ground(shallow),partial=view.opacity;
 const art=view.art;
 a.ok(partial>.15&&partial<.65);
 a.equal(ground(shallow).art,art);
 const packed=F.clone(shallow);setSnow(packed,.96);
 Object.assign(packed.weather,{kind:'sun',intensity:0});
 a.ok(ground(packed).opacity>.94,'stored snow survives when the sky clears');
 const thaw=F.clone(packed);setSnow(thaw,0);
 const crevice=thaw.patches.find(p=>p.id==='crevice');
 crevice.snowWater=crevice.exposure*12*.62;
 a.ok(ground(thaw).opacity<partial,'only the remaining pocket is drawn');
 const moss=thaw.patches.find(p=>p.id==='moss');
 a.ok(fx.groundSnowAt(ground(thaw),crevice)>fx.groundSnowAt(ground(thaw),moss));
 ++thaw.worldTick;setSnow(thaw,0);
 a.equal(ground(thaw).art,null);
 a.equal(fx.groundSnowAt(ground(thaw),crevice),0);
});

test('tree paintings and shadow density progress within each season and survive calendar boundaries',()=>{
 const art=require(web+'/season-art'),s=game(),id='cherry-2';
 const layers=tick=>{s.worldTick=tick;return art.treeFrames(E.calendar(s),id,art.snow(s));};
 const weights=list=>Object.fromEntries(list.map(([tile,alpha])=>[tile.join(':'),alpha]));
 const checkSeam=(a,b)=>{
  const one=weights(layers(a)),two=weights(layers(b));
  for(const name of new Set([...Object.keys(one),...Object.keys(two)])){
   const delta=Math.abs((one[name]||0)-(two[name]||0));
   if(delta>=.002)throw new Error(name+' jumps at '+b+' by '+delta);
  }
 };
 for(const boundary of [3600,7200,10800,14400]){
  checkSeam(boundary-1,boundary);
  checkSeam(boundary+119,boundary+120);
 }
 a.deepEqual(layers(11400),[[['early',3],1]],'winter clock alone does not paint snow on trees');
 for(const p of s.patches)p.snowWater=p.exposure*12;
 a.ok(weights(layers(11401))['main:3']>.85,'winter crown follows stored snow');
 s.worldTick=300;const early=art.style(E.calendar(s),'shade');
 s.worldTick=2000;a.ok(art.style(E.calendar(s),'shade')>early);
 a.notDeepEqual(art.treeFrames(E.calendar(s),'cherry-1',0),art.treeFrames(E.calendar(s),'cherry-2',0));
 const tree={id,x:.5,y:.6};
 a.deepEqual(art.groundSites(tree,'cherry'),art.groundSites({...tree},'cherry'));
});

test('visible carryover snow keeps cherry trees dormant until the ground clears',()=>{
 const art=require(web+'/season-art'),s=game(),patch=s.patches.find(p=>p.id==='shelter');
 s.worldTick=15100;const cal=E.calendar(s);
 patch.snowWater=patch.exposure*12*.055;
 a.equal(art.springBloom(s),0);
 const draw=id=>art.treeFrames(cal,id,art.snow(s),art.springBloom(s));
 a.ok(draw('cherry-1').every(([[,cell]])=>cell===3));
 a.ok(draw('zelkova-1').some(([[,cell]])=>cell===0));
 ++s.worldTick;patch.snowWater=0;
 a.equal(art.springBloom(s),1);
 a.ok(draw('cherry-1').some(([[,cell]])=>cell===0));
});

test('flowers come out before petals fall after a late snowmelt',()=>{
 const art=require(web+'/season-art'),s=game();
 s.worldTick=15900;s.weather.remaining=30;
 const patch=s.patches.find(p=>p.id==='shelter');
 patch.snowWater=patch.exposure*12*.54;
 E.step(s,()=>.5);
 a.equal(s.environment.cherryThawTick,null);
 a.equal(art.springBloom(s),0);
 patch.snowWater=0;++s.worldTick;
 a.equal(art.springBloom(s),0,'melt during the tick does not cause an early flash');
 a.equal(art.springPetals(s),0);
 ++s.worldTick;E.step(s,()=>.5);
 a.equal(s.environment.cherryThawTick,s.worldTick);
 a.equal(art.springBloom(s),0);
 s.worldTick+=110;
 a.equal(art.springBloom(s),1);
 a.equal(art.springPetals(s),0);
 s.worldTick+=170;
 a.equal(art.springPetals(s),1);
});
