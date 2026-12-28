const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),web=__dirname+'/../../app/src/main/assets/web/';
const L=require(web+'seasonal-light.js');
const F=globalThis.Forest=require(web+'engine.js');
const E=globalThis.ForestEffects=require(web+'world-effects.js');
globalThis.ForestTreeWind=require(web+'tree-wind.js');
globalThis.ForestSurfaces=require(web+'surfaces.js');
globalThis.ForestSeasonArt=require(web+'season-art.js');
const admin=require(web+'admin.js');
function garden(index=1,timeKey='noon'){
 const s=admin.seasonPreview(F,F.create(0,138),index,3,{timeKey}).state;
 s.weather.wind=30;
 return s;
}
const view={x0:0,y0:0,x1:1,y1:1};
const point={id:'cherry-1',x:.23,y:.45};
function scene(){
 const tile=E.canvas(128,128),ctx=tile.getContext('2d');
 ctx.fillStyle='green';ctx.fillRect(0,0,128,128);
 return {w:360,h:576,phase:0,camera:{scale:1,z:1,screen:p=>({x:360*p.x,y:576*p.y})},
  assets:{cherrySeasons:tile,zelkovaSeasons:tile}};
}
function render(sc,s,phase,window=view){
 const canvas=E.canvas(360,576),c=canvas.getContext('2d'),cal=F.Environment.calendar(s);
 sc.phase=phase;
 L.ground(sc,c,360,576,s,cal,window,[point]);
 L.entrance(sc,c,s.shelters.facilities[0]);
 L.reflection(sc,c,s,s.spring.x*360+4,s.spring.y*576+5);
 L.air(sc,c,360,576,s,cal,window);
 L.over(sc,c);
 assert.equal(c.globalAlpha,1);
 return Buffer.from(c.getImageData(0,0,360,576).data);
}

test('seasonal light is hooked into the world, independent of weather grading',()=>{
 assert.match(fs.readFileSync(web+'index.html','utf8'),/seasonal-light\.js[\s\S]*src="scene\.js"/);
 const scene=fs.readFileSync(web+'scene.js','utf8');
 for(const key of ['ground','air','entrance','porch','backlight','over'])assert(scene.includes('ForestSeasonalLight?.'+key+'('));
 assert(scene.includes('light?.surfaceState(this,s)'));
 assert(scene.includes('light?.reflection(this,c,s'));
});

test('low autumn sun casts longer shadows, cloud and storm soften light',()=>{
 const profile=s=>L.profile(s,F.Environment.calendar(s),1);
 const summer=garden(),autumn=garden(2);
 assert(profile(garden(2,'dusk')).length>profile(autumn).length);
 assert(profile(garden(0,'morning')).cast>0);
 assert(profile(garden(3,'night')).night>.8);
 const clear=profile(summer).sun;
 summer.weather.kind='cloud';assert(profile(summer).sun<clear);
 summer.environment.storm={};assert.equal(profile(summer).sun,0);
 const p=L.profile(autumn,{id:'autumn',prev:'summer',blend:.4},0);
 assert.equal(p.autumn,.4);assert.equal(p.summer,.6);
});

test('garden lighting never projects tree silhouettes without a tree',()=>{
 const sc=scene(),s=garden(),before=JSON.stringify(s);
 const drawGround=(sc,phase)=>{
  const c=E.canvas(sc.w,sc.h).getContext('2d');
  sc.phase=phase;
  L.ground(sc,c,sc.w,sc.h,s,F.Environment.calendar(s),view,[]);
  return Buffer.from(c.getImageData(0,0,sc.w,sc.h).data);
 };
 const bare={...scene(),assets:{}};
 const reference=drawGround(bare,0);
 assert(reference.some(x=>x!==0),'ambient lighting remains visible');
 for(const phase of [.22,1.4])assert(drawGround(sc,phase).equals(reference));
 assert.equal(JSON.stringify(s),before);
});

test('only a visible shelter glows at minimum zoom and in overview, never by day or in edit mode',()=>{
 const sc=scene(),s=garden(3,'night');
 seatedGuests(s,1);
 const before=JSON.stringify(s);
 sc.camera.z=sc.camera.scale=.282;
 for(const overview of [false,true]){
  sc.camera.overview=overview;
  const a=render(sc,s,0);
  assert(a.some(x=>x!==0));
  assert(!render(sc,s,0,{x0:1.4,y0:0,x1:2.4,y1:1}).some(x=>x!==0));
  sc.editing=true;
  assert(!render(sc,s,0).some(x=>x!==0));
  sc.editing=false;
  assert(!render(sc,garden(3,'noon'),0).some(x=>x!==0));
 }
 assert.equal(JSON.stringify(s),before);
});

test('each porch follows the flipped sprite, clock, occupancy and reduced motion',()=>{
 const sc=scene(),s=garden(1,'night');
 sc.state=()=>s;
 s.settings.reducedMotion=true;
 seatedGuests(s,1);
 for(const id of ['shelter','rockShelter',F.BambooGrove.EAVES,F.BambooGrove.ROCK_BENCH,F.BambooDecor.ROOF]){
  const draw=(flip=false,phase=0)=>{
   const c=E.canvas(360,576).getContext('2d');
   sc.phase=phase;
   L.ground(sc,c,360,576,s,F.Environment.calendar(s),view,[]);
   c.clearRect(0,0,360,576);
   L.porch(sc,c,id,[70,200,220,160],{id:s.shelters.facilities[0].id,x:.5,flip});
   L.over(sc,c);
   assert.equal(c.globalAlpha,1);
   const data=c.getImageData(0,0,360,576).data;
   return Buffer.from(data);
  };
  const pos={x:.5,y:320/576};
  const first=draw(),sun=F.Environment.solar(s);
  const lamp=L.backlight(sc,pos);
  assert(lamp.fire>.20,id);
  assert.equal(L.backlight(sc,{x:.9,y:.9}),sun);
  assert.equal(sun.fire,undefined);
  assert(first.equals(draw(false,7)));
  assert(!first.equals(draw(true)));
  assert(lamp.side*L.backlight(sc,pos).side<0);
  const people=s.individuals;
  s.individuals=[];
  assert(!draw().some(Boolean),id+' must leave no lamp pixels');
  assert.equal(L.backlight(sc,pos),sun);
  sc.camera.z=.282;
  assert(!draw().some(Boolean),id+' must leave no distant marker');
  sc.camera.z=1;
  s.individuals=[{...pos,active:true}];
  assert(!draw().some(Boolean),'walking past does not light a seat');
  s.individuals=people;
 }
});

function guestProbe(s,id,kind){
 const sc=scene(),c=E.canvas(360,576).getContext('2d'),cal=F.Environment.calendar(s);
 sc.state=()=>s;
 const y=({shelter:.72,rockShelter:.675,[F.BambooGrove.EAVES]:.718,
  [F.BambooGrove.ROCK_BENCH]:.798,[F.BambooDecor.ROOF]:.779})[kind];
 return phase=>{
  sc.phase=phase;
  L.ground(sc,c,360,576,s,cal,view,[]);
  L.porch(sc,c,kind,[70,200,220,160],{id,x:.5});
  return L.backlight(sc,{x:.5,y:(200+160*y)/576}).fire??0;
 };
}
function seatedGuests(s,n){
 const f=s.shelters.facilities[0],Sh=F.Shelter;
 f.level=3;
 const base=s.individuals[0];
 s.individuals=[];
 for(let i=0;i<n;i++){
  const p={...base,id:'visitor-'+i,active:true,xp:0,visualStage:0};
  const q=Sh.seat(s,f,p);
  assert.ok(q);
  Object.assign(p,q,{shelter:{...q,facilityId:f.id,phase:'restingInside',units:Sh.units(p)}});
  s.individuals.push(p);
  assert(Sh.inside(s,p));
 }
 return s.individuals;
}
test('only settled guests brighten their own hut, including a legacy fifth guest',()=>{
 const s=garden(1,'night'),guests=seatedGuests(s,5),id=s.shelters.facilities[0].id;
 s.settings.reducedMotion=true;
 const probe=guestProbe(s,id,'shelter'),other=guestProbe(s,'another','shelter');
 for(const [n,level] of [0,.35,.65,1,1.10,1.10].entries()){
  s.individuals=guests.slice(0,n);
  const before=JSON.stringify(s);
  assert.equal(probe(n),level);
  assert.equal(other(n),0);
  assert.equal(JSON.stringify(s),before);
 }
 s.individuals=guests;
 guests[0].mounted=true;guests[1].active=false;
 guests[2].shelter.phase='entering';guests[3].shelter.phase='exiting';
 guests[4].shelter.phase='moving';
 assert.equal(probe(8),0);
});
test('the lamp core and spill brighten in distinct steps while a lone guest stays visible on the map',()=>{
 const sc=scene(),s=garden(1,'night'),group=seatedGuests(s,3);
 s.settings.reducedMotion=true;
 const c=E.canvas(360,576).getContext('2d');
 sc.camera.screen=()=>({x:180.5,y:280.5});
 function lamp(n,z){
  sc.camera.z=sc.camera.scale=z;
  s.individuals=group.slice(0,n);
  L.ground(sc,c,360,576,s,F.Environment.calendar(s),view,[]);
  L.porch(sc,c,'shelter',[70,360,220,160],s.shelters.facilities[0]);
  // Isolate the post-grade light on the same cool paper for every shot.
  c.fillStyle='#374154';c.fillRect(0,0,360,576);
  L.over(sc,c);
  const red=dx=>c.getImageData(180+dx,280,1,1).data[0]-55;
  return {center:red(0),spill:red(30)};
 }
 const [empty,one,two,three]=[0,1,2,3].map(n=>lamp(n,1));
 assert.equal(empty.center,0);
 assert(one.center>0&&one.center+30<two.center&&two.center+15<three.center);
 assert(one.spill<two.spill&&two.spill<three.spill);
 assert(lamp(1,.282).center>lamp(0,.282).center+45);
});

test('arrivals and departures ease for 2.5 seconds and reverse continuously',()=>{
 const s=garden(1,'night'),group=seatedGuests(s,3),id=s.shelters.facilities[0].id;
 const live=guestProbe(s,id,'shelter'),full=guestProbe({...s},id,'shelter');
 // Measure against the same fully occupied light to cancel the shared flame pulse.
 const value=t=>live(t)/full(t);
 const expect=(t,n)=>assert(Math.abs(value(t)-n)<1e-8);
 s.individuals=[];expect(1,0);
 s.individuals=group;expect(2,0);expect(3.25,.50);expect(4.5,1);
 s.individuals=[];expect(5,1);expect(6.25,.50);
 s.individuals=group.slice(0,2);expect(6.25,.50);expect(7.5,.575);expect(8.75,.65);
 s.individuals=[];expect(9,.65);expect(10.25,.325);expect(11.5,0);expect(15,0);
});
test('all settled guests must sleep before the house dims, waking reverses from the current value',()=>{
 const s=garden(1,'night'),group=seatedGuests(s,3),id=s.shelters.facilities[0].id;
 const reference={...s,individuals:group.map(p=>({...p,objectTask:null}))};
 const live=guestProbe(s,id,'shelter'),full=guestProbe(reference,id,'shelter');
 const check=(t,n)=>assert(Math.abs(live(t)/full(t)-n)<1e-8);
 for(const p of group)p.objectTask={reason:'sleep'};
 group[2].objectTask.reason='shelterRain';
 check(0,1);check(3,1);
 group[2].objectTask.reason='sleep';
 check(4,1);check(5.25,.8);
 group[0].objectTask.reason='warm';
 check(5.25,.8);check(6.5,.9);check(7.75,1);
 s.settings.reducedMotion=reference.settings.reducedMotion=true;
 group[0].objectTask.reason='sleep';
 check(8,.6);
 s.individuals=[group[0]];check(9,.21);
 s.individuals=[];check(10,0);
});

test('a passing friend shades the wet threshold, the lamp stays lit and weather follows motion preferences',()=>{
 const s=garden(1,'night'),sc=scene(),f=s.shelters.facilities[0],group=seatedGuests(s,2);
 const c=E.canvas(360,576).getContext('2d'),cal=F.Environment.calendar(s);
 sc.state=()=>s;
 s.settings.reducedMotion=true;
 const walker={active:true,id:'passing',x:.05,y:.1};
 sc.display={passing:{x:.05,y:.1}};
 group.push(walker);
 function frame(kind,time=1){
  Object.assign(s.weather,{kind,intensity:80,transition:0,wind:72});
  sc.phase=time;
  L.ground(sc,c,360,576,s,cal,view,[]);
  c.fillStyle='#26364b';c.fillRect(0,0,360,576);
  L.porch(sc,c,'shelter',[70,200,220,160],f);
  L.over(sc,c);
  const red=(x,y)=>c.getImageData(x,y,1,1).data[0];
  return {center:red(196,266),floor:red(185,351),wet:red(185,359),mist:red(151,251),
   pixels:Buffer.from(c.getImageData(0,0,360,576).data)};
 }
 const dry=frame('sun'),rain=frame('rain');
 assert(rain.wet>dry.wet);
 assert(frame('snow').wet>dry.wet);
 assert(frame('fog').mist>dry.mist);
 assert(rain.pixels.equals(frame('rain',7).pixels));
 sc.display.passing={x:185/360,y:345/576};
 const pass=frame('rain');
 assert(pass.floor+20<rain.floor);
 assert.equal(pass.center,rain.center);
 sc.display.passing=walker;
 assert(rain.pixels.equals(frame('rain').pixels));
 sc.regionalLite=true;
 assert(frame('rain').wet>frame('sun').wet);
 sc.regionalLite=false;
 s.settings.reducedMotion=false;
 assert(!frame('rain',8).pixels.equals(frame('rain',10).pixels));
});

test('the hut oval stays inside, behind guests, through a quality switch and foot traffic',()=>{
 const sc=scene(),s=garden(1,'night'),guests=seatedGuests(s,3);
 const f=s.shelters.facilities[0],c=E.canvas(360,576).getContext('2d');
 Object.assign(s.weather,{kind:'cloud',wind:75,transition:0});
 sc.state=()=>s;
 const walker={id:'passing',active:true,x:.02,y:.04};
 guests.push(walker);
 const before=JSON.stringify(s);
 function frame(t,lite,x=8,y=20){
  sc.phase=t;sc.regionalLite=lite;
  sc.display={passing:{x:x/360,y:y/576}};
  L.ground(sc,c,360,576,s,F.Environment.calendar(s),view,[]);
  c.fillStyle='#383838';c.fillRect(0,0,360,576);
  L.porch(sc,c,'shelter',[70,200,220,160],f);
  // A painted sample standing in for a guest must not get an amber overlay.
  c.fillStyle='#383838';c.fillRect(186,319,3,3);
  L.over(sc,c);
  const red=(x,y)=>c.getImageData(x,y,1,1).data[0];
  return {lamp:red(196,266),pool:red(196,306),guest:red(187,320),side:red(151,346),
   foot:red(185,349),fire:L.backlight(sc,{x:.5,y:315.2/576})?.fire};
 }
 sc.camera.z=1.5;
 const base=frame(0,false);
 assert.deepEqual(frame(0,true),base);
 assert(base.pool>base.foot+50);
 assert.equal(base.foot,56);
 assert.equal(base.side,56);
 assert.equal(base.guest,56);
 const pass=frame(0,true,185,344);
 assert.deepEqual(pass,base);
 assert.equal(frame(0,false,196,289).lamp,base.lamp);
 for(let t=0;t<=12;t+=.5)assert(Math.abs(frame(t,false).fire/base.fire-1)<.04);
 assert.equal(JSON.stringify(s),before);
});

test('all lit shelters keep the oval on their seat through traffic and quality changes',()=>{
 const s=garden(1,'night'),sc=scene(),group=seatedGuests(s,2);
 s.settings.reducedMotion=true;
 Object.assign(s.weather,{kind:'cloud',transition:0});
 const c=E.canvas(360,576).getContext('2d'),cal=F.Environment.calendar(s);
 group.push({id:'pass',active:true,x:.02,y:.02});
 for(const [kind,u,v,sill] of [['shelter',.574,.658,.86],['rockShelter',.46,.658,.776],
  [F.BambooGrove.EAVES,.5,.698,.888],[F.BambooGrove.ROCK_BENCH,.5,.78,.925],
  [F.BambooDecor.ROOF,.51,.765,.892]])for(const flip of [false,true]){
  const site={id:s.shelters.facilities[0].id,x:.5,flip};
  const draw=(lite,passing)=>{
   sc.regionalLite=lite;
   sc.display={pass:passing?{x:.5,y:(200+sill*160+7)/576}:group.at(-1)};
   L.ground(sc,c,360,576,s,cal,view,[]);
   c.clearRect(0,0,360,576);
   L.porch(sc,c,kind,[70,200,220,160],site);
   const alpha=(x,y)=>c.getImageData(x,y,1,1).data[3];
   const seat=alpha(70+220*(flip?1-u:u),200+160*v);
   const wick=180+(flip?1:-1)*.056*220;
   if(kind==='rockShelter'){
    assert(alpha(wick,272)>100);
    c.clearRect(wick-3,269,6,6);
   }
   L.over(sc,c);
   if(kind==='rockShelter')assert.equal(alpha(wick,272),0);
   return [seat,alpha(180,200+sill*160+14)];
  };
  const normal=draw(false,false);
  assert(normal[0]>65,kind);
  assert.equal(normal[1],0,kind);
  assert.deepEqual(draw(true,true),normal,kind);
 }
});

test('light follows only painted leaf edges and skips distant or empty shelters',()=>{
 const s=garden(1,'night'),sc=scene(),f=s.shelters.facilities[0];
 seatedGuests(s,2);s.settings.reducedMotion=true;
 const art=E.canvas(80,60),g=art.getContext('2d');
 g.fillRect(0,25,30,30);g.fillRect(50,25,30,30);
 const c=E.canvas(360,576).getContext('2d');
 function leaf(){
  L.ground(sc,c,360,576,s,F.Environment.calendar(s),view,[]);
  L.porch(sc,c,'shelter',[70,200,220,160],f);
  c.clearRect(0,0,360,576);
  c.save();c.translate(186,368);
  L.leafLight(sc,c,art,-40,-60,80,60,186,368,0,1);
  c.restore();
  return (x,y)=>c.getImageData(x,y,1,1).data[3];
 }
 const alpha=leaf();
 assert(alpha(161,334)>35);
 assert.equal(alpha(186,334),0);
 assert.equal(alpha(161,344),0);
 sc.camera.z=.282;assert.equal(leaf()(161,334),0);
 sc.camera.z=1;s.individuals=[];assert.equal(leaf()(161,334),0);
});

test('only seated friends lean inward and nod on independent clocks without changing the simulation',()=>{
 const s=garden(1,'night'),sc=scene(),[a,b]=seatedGuests(s,2);
 const c=E.canvas(360,576).getContext('2d'),cal=F.Environment.calendar(s);
 const frame=time=>{
  sc.phase=time;
  L.ground(sc,c,360,576,s,cal,view,[]);
 };
 const before=JSON.stringify(s);
 let nods=0,separate=0;
 for(let i=0;i<52;i++){
  frame(i*.25);
  const x=L.shelterPose(sc,a,.3),y=L.shelterPose(sc,b,1.8);
  assert(x.angle*(b.x-a.x)>=0&&y.angle*(a.x-b.x)>=0);
  assert(Math.abs(x.angle)<.19&&x.dip<.05);
  if(x.closed)nods++;
  if(x.closed!==y.closed)separate++;
 }
 assert(nods>0&&nods<26&&separate>0);
 assert.equal(JSON.stringify(s),before);
 a.objectTask={reason:'sleep'};
 for(const time of [14,18,23]){
  frame(time);
  assert(L.shelterPose(sc,a,.3).closed);
 }
 b.shelter.phase='exiting';frame(25);
 assert.equal(L.shelterPose(sc,b,1.8),undefined);
 assert(Math.abs(L.shelterPose(sc,a,.3).angle)<=.048);
 a.skill={};assert.equal(L.shelterPose(sc,a,.3),undefined);
 delete a.skill;
 s.settings.reducedMotion=true;frame(26);assert.equal(L.shelterPose(sc,a,.3),undefined);
 s.settings.reducedMotion=false;sc.editing=true;frame(27);assert.equal(L.shelterPose(sc,a,.3),undefined);
});

test('the summer porch flight is independent from the lamp and the lake discovery',()=>{
 const s=garden(1,'night'),sc=scene(),f=s.shelters.facilities[0],people=seatedGuests(s,2);
 const c=E.canvas(360,576).getContext('2d');
 Object.assign(s.weather,{kind:'sun',wind:18,intensity:0,transition:0});
 s.worldTick=750;
 const before=JSON.stringify(s);
 function frame(season,time=3){
  sc.phase=time;
  L.ground(sc,c,360,576,s,{id:season,blend:1},view,[]);
  c.clearRect(0,0,360,576);
  L.porch(sc,c,'shelter',[70,200,220,160],f);
  L.over(sc,c);
  return Buffer.from(c.getImageData(0,0,360,576).data);
 }
 const winter=frame('winter'),summer=frame('summer');
 assert(winter.some(Boolean),'the fixture stays lit in winter');
 assert(!winter.equals(summer));
 assert(winter.equals(frame('spring'))&&winter.equals(frame('autumn')));
 assert(summer.equals(frame('summer')));
 assert.equal(before,JSON.stringify(s));
 const noFireflies=()=>assert(frame('summer').equals(frame('winter')));
 for(const kind of ['rain','fog','snow']){
  Object.assign(s.weather,{kind,intensity:60});noFireflies();
 }
 Object.assign(s.weather,{kind:'cloud',intensity:0,wind:45});noFireflies();
 s.weather.wind=18;
 assert(!frame('summer').equals(frame('winter')));
 sc.camera.z=.282;noFireflies();sc.camera.z=1;
 sc.regionalLite=true;noFireflies();sc.regionalLite=false;
 s.settings.reducedMotion=true;noFireflies();
 assert(frame('summer',4).equals(frame('summer',12)));
 s.settings.reducedMotion=false;s.individuals=[];noFireflies();
 assert(!frame('summer',8).some(Boolean));
 s.individuals=people;s.worldTick=300;
 assert(!frame('summer',9).some(Boolean));
});

test('only arrived seats light the right bamboo bench or meadow roof',()=>{
 const s=garden(1,'night'),B=F.BambooGrove,D=F.BambooDecor;
 for(const id of F.World.ADMIN_AREAS)if(!F.World.areaOpen(s,id))admin.run(F,s,'area',id,true);
 s.sunlight.balance=200;
 const id=D.ROOF+'-1';
 F.layout(s,{[id]:{x:1.27,y:3.73}},{purchase:true});
 s.settings.reducedMotion=true;
 const p=s.individuals[0],base={...p,active:true,mounted:false,shelter:{phase:'outside'}};
 const rows=B.benchSites(s).map(b=>[b.id,b.id,B.benchSeats(b)]);
 rows.push([id,D.ROOF,D.meadowSeats(s).filter(q=>q.id===id).map(q=>({...q,decorSeat:id,decorSlot:q.slot}))]);
 assert.equal(rows.length,3);
 for(const [site,kind,seats] of rows){
  const probe=guestProbe(s,site,kind);
  s.individuals=seats.map((q,i)=>({...base,id:'seat-'+i,x:q.x,y:q.y,
   stroll:{...q,layout:s.layoutRevision,linger:30}}));
  assert.equal(probe(1),0);
  s.individuals[0].stroll.arrivedAt=s.worldTick;
  assert.equal(probe(2),.35);
  s.individuals[1].stroll.arrivedAt=s.worldTick;
  assert.equal(probe(3),.65);
  const reason=kind===D.ROOF?'decorReason':'benchRefuge';
  s.individuals[0].stroll[reason]='sleep';
  assert.equal(probe(3),.65);
  s.individuals[1].stroll[reason]='sleep';
  assert.equal(probe(3),.39);
  s.individuals[1].stroll[reason]='shelterRain';
  s.individuals[0].stroll.layout--;
  assert.equal(probe(4),.35);
 }
});

test('a legacy expanded hut keeps its lamp as it moves and the sun sets',()=>{
 const sc=scene(),s=garden(1,'night'),Lodge=F.Shelter;
 sc.state=()=>s;
 const hut=Object.assign(s.shelters.facilities[0],{level:3,x:1.95,y:2.55});
 seatedGuests(s,1);
 const c=E.canvas(360,576).getContext('2d'),cal=F.Environment.calendar(s);
 const light=(time,place=true)=>{
  s.previewTime=time;
  L.ground(sc,c,360,576,s,cal,{x0:1.4,y0:2,x1:2.8,y1:3},[]);
  if(place)L.entrance(sc,c,hut);
  const t=Lodge.transform(hut);
  const pos={x:(t.x+(220+t.extra)/2)/360,y:(t.y+330*t.sy*.72)/576};
  return L.backlight(sc,pos);
 };
 const dusk=light('dusk'),night=light('night'),dawn=light('dawn');
 assert(night.fire>dusk.fire&&dusk.fire>0);
 assert(night.fire>dawn.fire&&dawn.fire>0);
 hut.flip=true;seatedGuests(s,1);assert(Math.abs(light('night').side+night.side)<1e-12);
 assert.equal(light('night',false).fire,undefined);
 assert.equal(light('noon').fire,undefined);
});

test('warm light stays inside a close-up rig and changes edges when the light moves',()=>{
 const c=E.canvas(460,460).getContext('2d');
 for(const side of [-1,1]){
  c.clearRect(0,0,460,460);
  c.fillStyle='#273832';c.fillRect(144,144,170,170);c.clearRect(169,150,10,35);
  L.rim(c,460,460,{cast:0,elevation:0,direct:0,warmth:0,night:1,clear:1,side,fire:1});
  const pix=x=>c.getImageData(x,171,1,1).data;
  assert.equal(pix(143)[3],0);assert.equal(pix(173)[3],0);assert.equal(pix(314)[3],0);
  assert(pix(side>0?144:313)[0]>pix(side>0?313:144)[0]+40);
 }
});

test('frozen water holds still and reflections never leave a depleted basin',()=>{
 const sc=scene(),s=garden(3,'night');
 render(sc,s,0);
 assert.equal(L.surfaceState(sc,s).settings.reducedMotion,true);
 assert(!s.settings.reducedMotion);
 const summer=garden();render(sc,summer,0);
 assert.equal(L.surfaceState(sc,summer),summer);
 const canvas=E.canvas(96,64),c=canvas.getContext('2d');
 const pixels=()=>c.getImageData(0,0,96,64).data;
 summer.spring.water=0;L.reflection(sc,c,summer,48,32);
 assert(!pixels().some(x=>x!==0));
 summer.spring.water=8;L.reflection(sc,c,summer,48,32);
 assert(pixels().some(x=>x!==0));
 c.globalCompositeOperation='destination-out';c.fillStyle='#fff';
 globalThis.ForestSurfaces.basin(c,48,32,8/(summer.spring.capacity||60));c.fill();
 // Only partially-covered pixels along the original anti-aliased edge can remain.
 assert(Math.max(...pixels().filter((_,i)=>i%4===3))<64);
});

test('seasonal ground light stays on the forest side when the camera crosses the lake',()=>{
 const sc=scene(),s=garden(0,'morning'),cal=F.Environment.calendar(s);
 const canvas=E.canvas(260,444),c=canvas.getContext('2d');
 const boundary=F.World.REGIONS.forest.x1*360;
 c.translate(130-boundary,0);
 L.ground(sc,c,360,576,s,cal,{x0:.91,x1:1.61,y0:0,y1:.80},[]);
 assert(c.getImageData(0,0,120,444).data.some(x=>x!==0));
 assert(!c.getImageData(132,0,128,444).data.some(x=>x!==0));
});

test('garden light feathers before the lake and south even with a relocated moss patch',async()=>{
 const {loadImage}=require('@napi-rs/canvas');
 const sc=scene(),s=garden(),cal=F.Environment.calendar(s);
 sc.assets.fern2=await loadImage(web+'assets/forest/ferns/fern-2.png');
 const moss=s.patches.find(p=>p.id==='moss');
 const {x1,y1}=F.World.REGIONS.forest;
 const east=x1*sc.w,south=y1*sc.h;
 const boundary={x0:0,y0:0,x1:x1+.25,y1:y1+.25};
 for(const [x,y] of [[x1-.1,.58],[.42,y1-.04]]){
  Object.assign(moss,{x,y});
  const c=E.canvas(east+90,south+144).getContext('2d');
  L.ground(sc,c,sc.w,sc.h,s,cal,boundary,[]);
  function peak(x,y,w,h){
   const data=c.getImageData(x,y,w,h).data;
   let highest=0;
   for(let i=3;i<data.length;i+=4)highest=Math.max(highest,data[i]);
   return highest;
  }
  assert(peak(east-110,0,50,south)>16,'the summer wash remains visible inside the garden');
  assert(peak(east-10,0,10,south)<16,'the last strip fades before the border');
  assert.equal(peak(east-1,0,91,south),0);
  assert.equal(peak(0,south-1,east,145),0);
 }
});

test('seasonal washes stay translucent at close range and soften under rain on the same night',()=>{
 // Lite draws the same ambient sheet without tree silhouettes or damp soil.
 const sc=scene();
 sc.regionalLite=true;
 function peak(s,kind,z=1){
  Object.assign(s.weather,{kind,transition:0});
  sc.camera.z=z;
  const c=E.canvas(540,864).getContext('2d');
  c.translate(90,144);
  L.ground(sc,c,360,576,s,F.Environment.calendar(s),null,[]);
  const pixels=c.getImageData(0,0,540,864).data;
  let alpha=0;
  for(let i=3;i<pixels.length;i+=4)alpha=Math.max(alpha,pixels[i]);
  return alpha;
 }
 for(let i=0;i<4;i++){
  const night=garden(i,'night'),day=garden(i,'noon');
  const clear=peak(night,'sun'),rain=peak(night,'rain');
  assert(clear>0&&clear<=64,'overlapping moon and seasonal colors must stay below quarter opacity');
  assert(rain>0&&rain<clear&&rain<=40,'cloud cover softens even a cached night sheet');
  assert.equal(peak(night,'sun',1.5),clear);
  assert.equal(peak(night,'sun',.32),0);
  const noon=peak(day,'sun');
  assert(noon>0&&noon<=64,'preserve a light seasonal tint at noon');
 }
});

test('diffuse moon and summer washes have no steep bands across the garden or its rim',()=>{
 const sc=scene();
 sc.regionalLite=true;
 for(const [season,timeKey,weatherKey,limit] of [[0,'night','rain',10],[1,'noon','sun',14]]){
  const s=admin.seasonPreview(F,F.create(0,138),season,2,{timeKey,weatherKey}).state;
  const c=E.canvas(540,864).getContext('2d');
  c.translate(90,144);
  L.ground(sc,c,360,576,s,F.Environment.calendar(s),null,[]);
  const {data,width,height}=c.getImageData(0,0,540,864);
  // Compare both axes over a tenth of the garden width in world pixels.
  const span=36;
  let delta=0;
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
   const i=(y*width+x)*4+3;
   if(x+span<width)delta=Math.max(delta,Math.abs(data[i]-data[i+4*span]));
   if(y+span<height)delta=Math.max(delta,Math.abs(data[i]-data[i+4*width*span]));
  }
  assert(delta>0&&delta<=limit,`${timeKey} wash changed by ${delta} alpha levels`);
 }
});

test('garden shade changes continuously across the old 0.58 zoom cutoff',()=>{
 const sc=scene(),s=garden(),cal=F.Environment.calendar(s);
 function sample(z){
  sc.camera.z=z;
  const c=E.canvas(360,576).getContext('2d');
  L.ground(sc,c,sc.w,sc.h,s,cal,view,[]);
  assert.equal(c.globalAlpha,1);
  return c.getImageData(0,0,360,576).data;
 }
 for(const lite of [false,true]){
  sc.regionalLite=lite;
  const a=sample(.579),b=sample(.581),full=sample(.68);
  let peak=0,fullPeak=0,delta=0;
  for(let i=3;i<a.length;i+=4){
   peak=Math.max(peak,a[i]);
   fullPeak=Math.max(fullPeak,full[i]);
   delta=Math.max(delta,Math.abs(a[i]-b[i]));
  }
  // The lite pass contains only the diffuse sheet. Check its zoom response
  // against its own close-up, separately from the darker tree silhouettes.
  if(lite)assert(fullPeak>=20&&Math.abs(peak-.81*fullPeak)<=2);
  else assert(peak>40,'the wash is already present below the old cutoff');
  assert(delta<=4,'the two samples must differ by at most four alpha levels');
 }
});

test('friend rim follows the light and cannot spill onto the paper or tint the interior',()=>{
 const c=E.canvas(120,120).getContext('2d');
 const rgb=x=>Array.from(c.getImageData(x,40,1,1).data);
 for(const cast of [1,-1]){
  c.fillStyle='#334437';c.fillRect(20,10,80,86);
  const body=rgb(50);
  L.rim(c,120,120,{cast,elevation:.1,direct:1,warmth:.8,night:0,clear:1});
  assert.equal(rgb(19)[3],0);
  assert.equal(rgb(100)[3],0);
  assert.deepEqual(rgb(50),body);
  assert.deepEqual(rgb(cast>0?99:20),body);
  assert(rgb(cast>0?20:99)[0]>body[0]+35);
 }
});

test('moonlight lifts a real leaf edge without adding pixels around the friend',()=>{
 const night={cast:0,elevation:0,direct:0,warmth:0,night:1,clear:1};
 for(const lite of [false,true]){
  const g=E.canvas(120,120).getContext('2d');
  const pixel=x=>Array.from(g.getImageData(x,63,1,1).data);
  g.fillStyle='#4a5328';g.fillRect(22,29,71,62);
  g.clearRect(47,31,7,35);
  const before=pixel(37);
  L.rim(g,120,120,night,lite);
  assert.equal(pixel(21)[3],0);
  assert.equal(pixel(53)[3],0,'the gap between the leaves stays open');
  assert.equal(pixel(93)[3],0);
  assert(pixel(22)[2]>pixel(37)[2]+35);
  assert(pixel(54)[2]>pixel(70)[2]+35);
  if(lite)assert.deepEqual(pixel(37),before);
  else assert(pixel(37)[1]>before[1]);
  assert.equal(g.globalAlpha,1);
  assert.equal(g.globalCompositeOperation,'source-over');
 }
 const c=E.canvas(120,120).getContext('2d');
 const at=(x,y)=>c.getImageData(x,y,1,1).data[3];
 L.foot(c,{...night,clear:0},60,85,48);
 assert.equal(at(60,85),0,'cloud cover hides the moon');
 L.foot(c,night,60,85,48);
 assert(at(60,85)>40);
 assert.equal(at(60,70),0,'no halo around the face');
});

test('lite reserves the friend silhouette pass for close views on clear nights',()=>{
 const sc=scene(),night=garden(1,'night'),noon=garden(1,'noon');
 sc.state=()=>night;sc.regionalLite=true;
 assert.equal(L.backlight(sc),undefined);
 sc.camera.z=1.6;
 assert.equal(L.backlight(sc),F.Environment.solar(night));
 sc.camera.overview=true;
 assert.equal(L.backlight(sc),undefined);
 sc.camera.overview=false;sc.state=()=>noon;
 assert.equal(L.backlight(sc),undefined);
});

test('tree shadows connect to the painted roots across species, growth stages and facing',async()=>{
 const {loadImage}=require('@napi-rs/canvas'),vm=require('node:vm');
 const Scene=vm.runInNewContext(fs.readFileSync(web+'scene.js','utf8')+'\nForestScene',{
  Forest:F,ForestSeasonalLight:L,ForestSeasonArt,ForestSurfaces,
  document:{createElement:()=>E.canvas(1,1)}
 });
 const sc=Object.assign(Object.create(Scene.prototype),scene());
 const w=360,h=576;
 sc.assets.treeGrowth=await loadImage(web+"assets/forest/seasons/tree-growth-readable.webp");
 // Measure the root flares in the shipped sprite cells, independently of the renderer.
 const roots={zelkova:[.53,.95],cherry:[.445,.954],willow:[.155,.953]};
 for(const type of Object.keys(F.Trees.TYPES)){
  assert(roots[type],type+' needs a measured trunk contact for the shared shadow test');
  const [rootU,rootV]=roots[type];
  sc.assets[type+'Seasons']=await loadImage(web+'assets/forest/seasons/'+type+'-seasons-aligned.webp');
  for(const face of [1,-1])for(const time of ['morning','noon','dusk','night']){
   const s=garden(0,time),cal=F.Environment.calendar(s),before=JSON.stringify(s);
   for(const growthAge of [0,1600,3800]){
    const t={id:type+'-1',x:.50,y:.73,flip:face<0,growthAge};
    const {width,height,anchor}=F.Trees.visual(t);
    const paintedU=growthAge===3800?rootU:type==='willow'&&growthAge===1600?.18:anchor;
    const rootX=(t.x+(paintedU-anchor)*face*width)*w;
    const rootY=(t.y+((growthAge===3800?rootV:.956)-1)*height)*h;
    const c=E.canvas(w,h).getContext('2d');
    sc.drawTreeGround(c,s,[t],w,h,cal,view);
    const r=Math.max(2,Math.round(height*h*.023));
    const rows=c.getImageData(Math.floor(rootX)-3,Math.floor(rootY),7,r).data;
    const minimum=time==='night'?14:growthAge===0?22:31;
    for(let y=0;y<r;y++){
     const sample=rows.slice(y*28,(y+1)*28);
     assert(sample.some((v,i)=>i%4===3&&v>=minimum),type+'/'+growthAge+'/'+time+'/'+face+' row '+y);
    }
    if(type==='zelkova'&&growthAge===3800&&time==='night'){
     // No projected sunlight. Both outward roots still cast contact ink
     // at the positions measured in the spring cell, also after a flip.
     for(const [u,v] of [[.386,.952],[.672,.94]]){
      const px=(t.x+(u-anchor)*face*width)*w;
      const py=(t.y+(v-1+.009)*height)*h;
      const fork=c.getImageData(Math.floor(px)-2,Math.floor(py)-2,5,5).data;
      assert(fork.some((alpha,i)=>i%4===3&&alpha>=12),'unshaded root fork '+u+'/'+face);
     }
    }
    assert.equal(c.globalAlpha,1);
   }
   assert.equal(JSON.stringify(s),before);
  }
 }
});

test('facility feet follow the visible supports, including flips, without shading the arch opening at night',async()=>{
 const {loadImage}=require('@napi-rs/canvas');
 const dir=web+'assets/forest/',grove='regions/bamboo-grove/sprites/';
 for(const [kind,file,pivot,feet] of [
  ['arch','wind-meadow-ruined-arch.webp',.589,[[.4,.97],[.73,.97]]],
  ['shelter','shelter-art.png',.5,[[.21,.87],[.87,.70]]],
  ['bamboo-rock-bench',grove+'bamboo-rock-bench.webp',.5,[[.238,.944],[.74,.985]]],
  ['bamboo-leaf-eaves',grove+'bamboo-leaf-eaves.webp',.5,[[.126,.86],[.742,.98]]],
  ['bambooSpring',grove+'bamboo-spring-bed.webp',.5,[[.795,.55],[.26,.95]]]
 ]){
  const art=await loadImage(dir+file),c=E.canvas(520,245).getContext('2d');
  const tiles=new Set(),draw=c.drawImage.bind(c);
  c.drawImage=(im,...args)=>{tiles.add(im);draw(im,...args)};
  for(const flip of [true,false])for(const direct of [0,1]){
   c.clearRect(0,0,520,245);
   const w=flip?250:320,h=w*.6,px=flip?270:225;
   L.grounded(c,{cast:flip?-1:1,direct,elevation:.4},art,[px-pivot*w,10,w,h],flip,kind,.28,null,pivot);
   const alpha=(u,v)=>c.getImageData(Math.round(px+(flip?-1:1)*(u-pivot)*w),Math.round(10+v*h),1,1).data[3];
   for(const [u,v] of feet)assert(alpha(u,v)>24,kind+' support '+u+' flip '+flip+' direct '+direct);
   if(kind==='arch'&&!direct)assert(alpha(.589,.965)<3,'gate clear between the piers');
   assert.equal(c.globalAlpha,1);
   assert.equal(c.getTransform().a,1);
  }
  assert.equal(tiles.size,2,'one reusable contact and projection per source');
 }
});

test('a slanted doorway stays registered while the sun crosses the sky',()=>{
 const src=E.canvas(100,100),m=src.getContext('2d');
 m.fillRect(0,0,100,100);
 for(const flip of [true,false])for(const cast of [-.89,0,.89]){
  let matrix;
  const c={save(){},restore(){},globalAlpha:1,transform(...v){matrix=v},drawImage(){}};
  L.object(c,{cast,elevation:.3,direct:1},src,222,105,200,140,.5,flip,.25,null,.775,-.235);
  const [a,b,k,d,x,y]=matrix;
  for(const u of [-78,78]){
   const v=-.235*140*u/200;
   assert(Math.abs(a*u+k*v+x-(222+(flip?-u:u)))<1e-6);
   assert(Math.abs(b*u+d*v+y-(105+v))<1e-6);
  }
  assert.equal(Math.sign(-k),Math.sign(cast));
 }
});

test('painted seating floors fade into the world without erasing posts, stones or the seat',async()=>{
 const {loadImage}=require('@napi-rs/canvas'),vm=require('node:vm');
 const Scene=vm.runInNewContext(fs.readFileSync(web+'scene.js','utf8')+'\nForestScene',{Forest:F,ForestEffects:E});
 const sc=Object.create(Scene.prototype),dir=web+'assets/forest/regions/';
 const B=F.BambooGrove,D=F.BambooDecor;
 for(const [kind,floor,solid] of [
  [B.EAVES,[[275,378],[367,391],[430,392]],[[204,370],[407,400],[210,400],[319,323]]],
  [B.ROCK_BENCH,[[247,367],[312,372],[376,374]],[[228,350],[394,364],[310,310]]],
  [D.ROOF,[[125,263],[245,277],[352,248]],[[322,287],[410,221],[197,231]]]
 ]){
  const frame=D.spec(kind)?.frame;
  const im=await loadImage(dir+(frame?'wind-meadow/decor/field-objects.webp':'bamboo-grove/sprites/'+kind+'.webp'));
  const tile=sc.seatFloorArt(im,kind,frame),paint=tile.getContext('2d');
  assert.equal(tile,sc.seatFloorArt(im,kind,frame));
  const src=E.canvas(tile.width,tile.height).getContext('2d');
  src.drawImage(im,-(frame?.[0]??0),-(frame?.[1]??0));
  const a=(ctx,x,y)=>ctx.getImageData(x,y,1,1).data[3];
  if(kind===D.ROOF){
   // Sample both the front and receding faces on each stone support.
   for(const [x,y] of [[163,263],[181,259],[272,271],[290,269]]){
    assert.equal(a(paint,x,y-5),a(src,x,y-5));
    assert(a(paint,x,y-1)>70 && a(paint,x,y-1)<200);
    assert(a(paint,x,y+2)<40);
   }
  }
  for(const [x,y] of floor){
   assert(a(src,x,y)>40,kind+' sample must contain painted ground at '+[x,y]);
   assert(a(paint,x,y)<a(src,x,y)*.35,kind+' hard lip at '+[x,y]);
  }
  for(const [x,y] of solid){
   assert(a(src,x,y)>200,kind+' sample must be solid at '+[x,y]);
   assert.equal(a(paint,x,y),a(src,x,y),kind+' support at '+[x,y]);
  }
 }
});

test('the threshold also reveals the ground in summer and autumn',async()=>{
 const {loadImage}=require('@napi-rs/canvas'),vm=require('node:vm');
 const Scene=vm.runInNewContext(fs.readFileSync(web+'scene.js','utf8')+'\nForestScene',{Forest:F,ForestEffects:E});
 const sc=Object.create(Scene.prototype);
 for(const id of ['summer','autumn']){
  const art=await loadImage(web+'assets/forest/'+(id==='summer'?'shelter-art.png':'seasons/shelter-art-autumn.png'));
  sc.assets={shelterArt:art};sc.cal=()=>({id});sc.sa=()=>art;
  const tile=sc.baseShelterPicture({}),g=tile.getContext('2d');
  assert.equal(tile,sc.baseShelterPicture({}));
  assert(g.getImageData(275,240,1,1).data[3]<35);
  assert(g.getImageData(275,131,1,1).data[3]>245);
 }
});

test('stone feet stay separate and the winter bench shade responds to local snow without rebuilding tiles',()=>{
 const Scene=require('node:vm').runInNewContext(fs.readFileSync(web+'scene.js','utf8')+'\nForestScene',
  {Forest:F,ForestEffects:E,ForestSurfaces});
 const sc=Object.create(Scene.prototype),site={x:.5,y:.5};
 const layer=level=>({extent:view,art:{width:1,height:1},map:{pixels:{data:[0,0,0,level]}}});
 const paint=stone=>{
  const c=E.canvas(640,440).getContext('2d');
  sc.seatFooting(c,stone?[0,0,484,311]:[0,0,640,402],site,stone);
  assert.equal(c.globalAlpha,1);
  return (x,y)=>c.getImageData(x,y,1,1).data[3];
 };
 const rocks=paint(true),dry=paint(false);
 assert(rocks(163,263)>rocks(220,267)+50);
 assert(rocks(271,273)>rocks(220,267)+50);
 assert(dry(228,355)>50);
 assert.equal(dry(310,354),0);
 sc.groundSnowLayer=layer(120);
 const dust=paint(false),tiles=[...sc.seatDetailTiles];
 sc.groundSnowLayer=layer(240);
 const deep=paint(false);
 assert(dust(310,354)>0 && deep(310,354)>dust(310,354));
 assert.equal(deep(310,311),0);
 sc.groundSnowLayer=null;
 sc.meadowSnowLayer=layer(240);
 assert(paint(true)(163,263)<rocks(163,263));
 assert.equal(sc.seatDetailTiles.length,3);
 tiles.forEach((tile,i)=>assert.equal(sc.seatDetailTiles[i],tile));
});

test('open seats cast a soft shadow between separate supports in both orientations',async()=>{
 const {loadImage}=require('@napi-rs/canvas');
 const dir=web+'assets/forest/regions/';
 const bamboo=await loadImage(dir+'bamboo-grove/decor/placement-atlas.webp');
 const field=await loadImage(dir+'wind-meadow/decor/field-objects.webp');
 for(const [kind,src,feet] of [
  ['bamboo-decor-platform',bamboo,[[.106,.75],[.756,.884],[.901,.60]]],
  ['bamboo-decor-log-seat',bamboo,[[.216,.737],[.788,.84]]],
  ['bamboo-decor-leaf-canopy',bamboo,[[.118,.84],[.737,.91],[.885,.80]]],
  ['meadow-decor-stone-bench',field,[[.25,.867],[.76,.637]]],
  ['meadow-decor-wood-platform',field,[[.14,.81],[.55,.91],[.874,.506]]]
 ]){
  const c=E.canvas(480,290).getContext('2d');
  const cell=F.BambooDecor.spec(kind).frame;
  for(const flip of [false,true])for(const direct of [0,1]){
   c.clearRect(0,0,480,290);
   L.grounded(c,{cast:.06,direct,elevation:.95},src,[80,18,320,200],flip,kind,.25,cell);
   const alpha=(u,v)=>c.getImageData(Math.round(80+320*(flip?1-u:u)),Math.round(18+200*v),1,1).data[3];
   for(const [x,y] of feet)assert(alpha(x,y)>28,kind+' foot '+x);
   assert(alpha(.46,.90)<56,kind+' opening should show the soil');
   assert.equal(alpha(.46,1.05),0,kind+' leaves no detached line underneath');
  }
 }
});

test('tree moonlight shares the lake calendar and fades in poor weather',()=>{
 const s=F.create(0,18);
 Object.assign(s.weather,{kind:'sun',wind:12,transition:0});
 const at=t=>{
  s.worldTick=t;
  return L.treeProfile(s,F.Environment.calendar(s),5);
 };
 const noon=at(3900);
 assert.deepEqual(noon,L.profile(s,F.Environment.calendar(s),5));
 const full=at(4450);
 assert.equal(E.lakeLightProfile(s).phase,4);
 assert(full.lunar&&full.cast>0&&full.sun>.24&&full.sun<=.25);
 assert.equal(at(4450+1200*8).sun,full.sun);
 assert.equal(at(9250).sun,0);
 const levels=[0,.60,.80,1,1,1,.80,.60],reflections=[0,.54,.73,.87,1,.87,.73,.54];
 for(let phase=1;phase<=7;phase++){
  const light=at(850+1200*(phase-1));
  assert(Math.abs(light.sun/full.sun-levels[phase])<1e-9,'tree phase '+phase);
  assert.equal(E.lakeLightProfile(s).moon,reflections[phase],'lake phase '+phase);
  assert.equal(light.length,full.length);
  assert.equal(light.cast,full.cast);
 }
 for(const kind of ['cloud','rain','snow','fog']){
  s.weather.kind=kind;
  assert(at(4450).sun<full.sun*(kind==='cloud'?.6:.01),kind);
 }
});

test('night portrait keeps a continuous glaze through both quality changes and zoom limits',()=>{
 const sc=scene(),s=garden(1,'night'),cal=F.Environment.calendar(s);
 sc.state=()=>s;sc.dt=1/30;
 const c=E.canvas(360,576).getContext('2d');
 const read=(lite,w=150)=>{
  sc.regionalLite=lite;
  L.ground(sc,c,360,576,s,cal,view,[]);
  const sun=L.backlight(sc);
  return sun&&L.moonRim(sc,sun,w,w);
 };
 let last=read(false).body;
 assert.equal(last,1);
 for(const lite of [true,false]){
  for(let i=0;i<30;i++){
   const current=read(lite)?.body??0;
   assert(Math.abs(current-last)<.041);
   assert(lite?current<=last:current>=last);
   last=current;
  }
  assert.equal(last,lite?0:1);
 }
 assert(read(false,383).body<.03);
 assert.equal(read(false,384),undefined);
 sc.camera.z=.63;assert(read(false).body<.06);
 sc.camera.z=.62;assert.equal(read(false),undefined);
 sc.camera.z=1.6;
 for(let i=0;i<30;i++)read(true);
 assert.equal(read(true).body,0);
 assert.equal(read(true,224),undefined);
});

test('planted trees carry sun and moon shadows through growth, wind, storage, a flip and a move',async()=>{
 const {loadImage}=require('@napi-rs/canvas'),vm=require('node:vm');
 const Scene=vm.runInNewContext(fs.readFileSync(web+'scene.js','utf8')+'\nForestScene',{
  Forest:F,ForestSeasonalLight:L,ForestSeasonArt,ForestSurfaces,ForestTreeWind,ForestEffects:E,
  document:{createElement:()=>E.canvas(1,1)}
 });
 const sc=Object.assign(Object.create(Scene.prototype),scene());
 const T=F.Trees,s=F.create(0,18),w=360,h=576;
 sc.assets.treeGrowth=await loadImage(web+'assets/forest/seasons/tree-growth-readable.webp');
 s.started=true;s.worldTick=3900;s.sunlight.balance=3000;s.environment.tutorialDone=true;
 F.World.openLake(s);Object.assign(s.weather,{kind:'sun',wind:32,wind_dir:.2,transition:0});
 for(const [type,x,y] of [['cherry',.8,.92],['zelkova',.42,.94],['willow',2.2,.004]]){
  sc.assets[type+'Seasons']=await loadImage(web+'assets/forest/seasons/'+type+'-seasons-aligned.webp');
  F.layout(s,{[type+'-1']:{x,y}},{purchase:true});
 }
 function cast(t,phase){
  const cal=F.Environment.calendar(s),c=E.canvas(360,576).getContext('2d');
  const draw=c.drawImage.bind(c),images=[];
  c.drawImage=(tile,...args)=>{
   const m=c.getTransform();
   images.push({tile,args,alpha:c.globalAlpha,matrix:[m.a,m.b,m.c,m.d,m.e,m.f]});
   draw(tile,...args);
  };
  sc.phase=phase;
  sc.drawTreeGround(c,s,[t],w,h,cal,{x0:-.25,x1:3,y0:-.25,y1:1.25});
  return images;
 }
 const flecks=tile=>{
  const pixels=tile.getContext('2d').getImageData(0,0,tile.width,tile.height).data;
  let n=0;
  for(let i=0;i<pixels.length;i+=4)if(pixels[i+3]>7&&pixels[i]>157&&pixels[i+1]>135)n++;
  return n;
 };
 for(const age of [0,1600,3600]){
  for(let i=T.active(s)[0].growthAge;i<age;i++)T.grow(s);
  for(const t of T.active(s)){
   const before=JSON.stringify(s),casts=cast(t,0),a=casts[0],b=cast(t,1.25)[0];
   assert.equal(t.growthAge,age);
   const base=3; // contact, cast and a near-field trunk for all growth stages
   assert.equal(casts.length,base+2,'only two partial highlights in a breeze');
   const [left,right]=casts.slice(1,3),later=cast(t,1.25);
   assert.equal(left.tile,right.tile);
   assert.equal(left.tile,later[1].tile,'reuse both openings');
   assert.equal(left.tile.width,120);
   assert.equal(left.tile.height,64);
   assert.deepEqual(left.args.slice(0,4),[0,0,60,64]);
   assert.deepEqual(right.args.slice(0,4),[60,0,60,64]);
   assert.deepEqual(left.matrix,a.matrix);
   assert.deepEqual(right.matrix,a.matrix);
   assert.ok(flecks(left.tile)>0);
   const differences=Array.from({length:8},(_,i)=>{
    const [,l,r]=cast(t,i*.5);
    return l.alpha-r.alpha;
   });
   assert.ok(Math.max(...differences)>.01&&Math.min(...differences)<-.01,
    "each opening takes a turn as the brighter one over a wind cycle");
   sc.camera.overview=true;
   assert.equal(cast(t,0).length,2,'no extra trunk or gaps in overview');
   sc.camera.overview=false;sc.camera.z=.5;
   assert.equal(cast(t,0).length,2,'distant contact and cast only');
   sc.camera.z=1;
   s.weather.wind=0;
   assert.equal(cast(t,0).length,base);
   s.weather.wind=32;
   assert.equal(a.tile,b.tile,'reuse the same image as the breeze changes');
   assert.ok(flecks(a.tile)>0,t.id+' has sun at '+age);
   assert.notDeepEqual(a.matrix,b.matrix,'light and shade move together');
   assert.equal(JSON.stringify(s),before,'rendering is neutral');
   s.settings.reducedMotion=true;
   assert.equal(cast(t,0).length,base);
   assert.deepEqual(cast(t,0)[0].matrix,cast(t,1.25)[0].matrix);
   s.settings.reducedMotion=false;
   s.weather.kind='rain';
   assert.equal(flecks(cast(t,0)[0].tile),0,'no glow in rain');
   s.weather.kind='sun';s.worldTick=4450;
   const night=cast(t,0),windy=cast(t,1.25);
   assert.equal(night.length,base+2);
   assert.notEqual(night[0].tile,a.tile);
   assert.equal(night[0].tile,windy[0].tile);
   assert.equal(night[1].tile,windy[1].tile);
   assert.equal(flecks(night[0].tile),0,'no pale pigment in the moon shadow');
   assert.equal(flecks(night[1].tile),0,'the moving layer only returns ink');
   const openings=night[1].tile;
   const pixels=openings.getContext('2d').getImageData(0,0,120,64).data;
   assert(pixels.some((v,i)=>i%4===3&&v>8),'moving ink follows the crown');
   assert.notEqual(night[1].alpha,windy[1].alpha);
   if(age===3600)assert(night[0].alpha>.24,'full moon leaves a legible silhouette');
   sc.camera.overview=true;
   assert.equal(cast(t,0).length,2,'no extra drawing in overview');
   sc.camera.overview=false;
   assert.deepEqual(night[1].matrix,night[0].matrix);
   assert.notDeepEqual(night[0].matrix,windy[0].matrix);
   s.settings.reducedMotion=true;
   assert.equal(cast(t,0).length,base,'still moonlight needs no animated layers');
   assert.deepEqual(cast(t,0).map(p=>[p.alpha,p.matrix]),cast(t,1.25).map(p=>[p.alpha,p.matrix]));
   s.settings.reducedMotion=false;
   s.worldTick=9250;
   assert.equal(cast(t,0).length,1,'new moon keeps only root contact');
   s.worldTick=11100;
   assert.equal(flecks(cast(t,0)[0].tile),0,'bare winter branches');
   s.worldTick=3900;
  }
 }
 const id='cherry-1',tree=()=>T.active(s).find(t=>t.id===id);
 const old=cast(tree(),0)[0];
 F.storeObject(s,id);assert.equal(tree(),undefined);
 F.unstoreObject(s,id);F.layout(s,{[id]:{x:.84,y:.92,flip:true}},{purchase:true});
 const moved=cast(tree(),0)[0];
 assert.equal(moved.tile,old.tile);
 assert.equal(moved.matrix[0],-old.matrix[0]);
 assert.ok(Math.abs(moved.matrix[4]-old.matrix[4]-.04*w)<.01);
 F.valid(s);
});

test('summer cherry touches the soil at both outer roots and keeps a round cast across the morning and afternoon',async()=>{
 const {loadImage}=require('@napi-rs/canvas');
 const atlas=await loadImage(web+'assets/forest/seasons/cherry-seasons-aligned.webp');
 const sc={camera:{z:1},assets:{cherrySeasons:atlas}};
 const s=F.create(0,18),shape=F.Trees.visual({id:'cherry-3'}),w=900,h=540;
 s.started=true;Object.assign(s.weather,{kind:'sun',wind:0,transition:0});
 for(const facing of [-1,1]){
  const foot=L.treeFoot('cherry',500,420,w,h,shape.anchor,facing);
  const c=E.canvas(1100,720).getContext('2d');
  const alpha=(x,y)=>c.getImageData(Math.round(x),Math.round(y),1,1).data[3];
  s.worldTick=4945;
  const cal=F.Environment.calendar(s);
  L.treeContact(c,foot,w,h,1,atlas,facing,cal,shape);
  // Painted tips in the summer atlas. Test the contact independently of sunlight.
  for(const [u,v] of [[.339,.970],[.548,.954]]){
   const x=foot.x+facing*w*(u-.445-shape.sweep*(v-.954));
   const y=foot.y+h*(v-.954+shape.rise*(u-.445));
   assert.ok(alpha(x,y+4)>55,'root tip is grounded');
   assert.ok(alpha(x,y+28)<24,'no dark border beyond the tip');
  }
  for(const tick of [4945,5255]){
   c.clearRect(0,0,1100,720);s.worldTick=tick;
   const m=L.profile(s,cal,0);
   L.project(sc,c,m,cal,'cherry',500,420,w,h,shape.anchor,facing,s,m.sun*.49,foot,shape,null,3);
   // Sample a cross-section normal to the cast, 60% of the way to the
   // first fork. The stem is 14–15 pixels wide in the 320px summer cell.
   const ty=(-.282+shape.rise*.010)*h;
   const dx=facing*(.010+.282*shape.sweep)*w-ty*m.cast*.74,dy=-ty*m.length*1.18;
   const length=Math.hypot(dx,dy);
   const sample=i=>alpha(foot.x+.6*dx-i*dy/length,foot.y+.6*dy+i*dx/length);
   const middle=sample(0);
   assert.ok(middle>40,'continuous cast');
   let width=1;
   for(const dir of [-1,1])for(let i=1;i<50&&sample(dir*i)>middle*.5;i++)width++;
   assert.ok(width>=32&&width<=52,'cross-section width '+width);
  }
 }
});

test('the entire inner root fan stays shaded between the painted roots, with a soft outer edge',async()=>{
 const {loadImage}=require('@napi-rs/canvas');
 const growth=await loadImage(web+'assets/forest/seasons/tree-growth-readable.webp');
 const c=E.canvas(600,160).getContext('2d'),w=900,h=560;
 for(const [type,span] of [['zelkova',.100],['cherry',.082],['willow',.073]]){
  const mature=await loadImage(web+'assets/forest/seasons/'+type+'-seasons-aligned.webp');
  for(const stage of [0,1,2])for(const id of F.Environment.SEASONS)for(const facing of [-1,1]){
   const cal={id,blend:1},t={id:type+'-1',growthAge:[0,1600,3800][stage]};
   const {anchor}=F.Trees.visual(t);
   const root=L.treeFoot(type,300,80,w,h,anchor,facing,stage,cal);
   const radius=Math.round(w*(stage===2?span:.062));
   const x=Math.round(root.x),y=Math.round(root.y);
   c.clearRect(0,0,600,160);
   L.treeContact(c,root,w,h,1,stage===2?mature:growth,facing,cal);
   const band=c.getImageData(x-radius,y,radius*2+1,6).data;
   const label=type+'/'+stage+'/'+id+'/'+facing;
   for(let i=3;i<band.length;i+=4)assert.ok(band[i]>=70,label+' gap at '+i+' alpha '+band[i]);
   for(const offset of [-.2,.2])assert.ok(c.getImageData(x+offset*w,y,1,1).data[3]<12,label+' beyond tips');
  }
 }
});

test('a passing cloud reaches the eastern bank, friend and reflection in world order',()=>{
 const s=F.create(0,18),sc=scene(),pos={x:2.055,y:.082},lake=E.moonReflection(F.World.LAKE);
 Object.assign(s.weather,{kind:'sun',transition:0,wind:26});
 sc.state=()=>s;
 const shade=t=>{
  s.worldTick=Math.floor(t);
  L.cloudFrame(sc,s,t-s.worldTick);
  return L.moonAt(sc,pos.x,pos.y);
 };
 const a=shade(4447);
 assert(L.moonAt(sc,2.44,.08)<a&&a<.55);
 assert.equal(L.moonAt(sc,lake.x,lake.y),1);
 assert.equal(L.backlight(sc,pos).clear,a);
 assert.equal(L.backlight(sc,{x:.7,y:.3}).clear,1);
 const b=shade(4450);
 assert(b<.3&&L.moonAt(sc,lake.x,lake.y)<.4);
 const snapshot=JSON.stringify(s);
 sc.regionalLite=true;sc.camera.z=1.5;
 assert.equal(shade(4450),b,'switching quality never moves the cloud');
 assert.equal(JSON.stringify(s),snapshot);
 let last=shade(4442);
 for(let i=1;i<=570;i++){
  const value=shade(4442+i/30);
  assert(Math.abs(value-last)<.012,'soft edge across a clock tick');
  last=value;
 }
 assert.equal(last,1);
 s.settings.reducedMotion=true;assert.equal(shade(4450),1);
 s.settings.reducedMotion=false;
 assert.equal(shade(9250),1,'new moon');
 assert.equal(shade(3900),1,'noon');
 s.weather.kind='rain';assert.equal(shade(4450),1);
});

test('cloud ink stays on the same ground when cropped, with one shared brush and no offscreen pass',()=>{
 const s=F.create(0,18),sc=scene(),c=E.canvas(240,240).getContext('2d');
 Object.assign(s.weather,{kind:'sun',wind:26,transition:0});s.worldTick=4450;
 const draw=c.drawImage.bind(c),tiles=[];
 c.drawImage=(tile,...args)=>{tiles.push(tile);draw(tile,...args);};
 const sample=x=>{
  const v={x0:x,y0:0,x1:x+1,y1:1};
  c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,240,240);c.translate(-240*x,0);
  L.cloudFrame(sc,s,0,v);L.cloudShadow(sc,c,240,240,v);
  assert.equal(c.globalAlpha,1);
  return c.getImageData(Math.round((2.1-x)*240),24,1,1).data[3];
 };
 const a=sample(1.5),b=sample(1.8);
 assert(a>30&&Math.abs(a-b)<3);
 assert.equal(tiles.length,2);assert.equal(tiles[0],tiles[1]);
 L.cloudFrame(sc,s,0,{x0:-.25,x1:.25,y0:0,y1:1});
 L.cloudShadow(sc,c,240,240,view);
 assert.equal(tiles.length,2);
});
