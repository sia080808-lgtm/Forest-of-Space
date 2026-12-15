'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const F=require('../../app/src/main/assets/web/engine');
const Admin=require('../../app/src/main/assets/web/admin');
const Bamboo=require('../../app/src/main/assets/web/bamboo-grove');
const source=require('../../app/src/main/assets/web/assets/forest/regions/bamboo-grove/placement.json');
const W=F.World,E=F.Environment;
const grove=Bamboo.layout(source);

function garden(){
 const s=F.firstGarden(0,{starterVisit:true});
 s.started=true;
 for(const id of W.ADMIN_AREAS)Admin.run(F,s,'area',id,true);
 Object.assign(s.weather,{kind:'sun',wind:20,transition:0,intensity:0});
 return s;
}

test('bamboo panels cover the approved bounds and use packaged runtime images',()=>{
 assert.equal(grove.panels[0].y,5.02);
 assert.equal(grove.panels[2].bottom,6.16);
 for(const [i,panel] of grove.panels.entries()){
  if(i)assert.equal(panel.y,grove.panels[i-1].bottom);
  assert.ok(fs.existsSync(path.resolve(__dirname,'../../app/src/main/assets/web',Bamboo.ROOT,panel.sprite)));
 }
 assert.ok(Math.abs(grove.insect.width*grove.artScale-.085)<.001);
 assert.ok(Math.abs(grove.mouse.width*grove.artScale-.10)<.001);
 assert.deepEqual(W.BAMBOO_REST,W.bambooPoint(source.shelter.x,source.shelter.y+1731));
 assert.deepEqual(grove.shoots.map(o=>o.collision),[false,false,false,false,false,false]);
 assert.ok(Bamboo.shootsVisible({id:'spring',day:3}));
 assert.ok(Bamboo.shootsVisible({id:'summer',day:1}));
 assert.equal(Bamboo.shootsVisible({id:'summer',day:2}),false);
});

test('bamboo neighbors move continuously, pause, and use stationary poses with reduced motion',()=>{
 const s=garden(),cal={id:'spring'},pose=(id,t)=>Bamboo.neighbors(grove,s,cal,t).find(o=>o.id===id);
 const mouse=t=>pose('bamboo-field-mouse',t),stick=t=>pose('bamboo-stick-insect',t);
 const start=mouse(0),stop=mouse(3);
 assert.ok(Math.abs(stop.x-start.x)>=.10&&Math.abs(stop.x-start.x)<=.20);
 assert.deepEqual(new Set([0,.125,.25].map(t=>mouse(t).cell)),new Set([0,1,2]));
 for(const t of [3,4,5,6.99]){
  assert.equal(mouse(t).cell,grove.mouse.atlas.idleFrame);
  assert.equal(mouse(t).x,stop.x);
 }
 assert.notEqual(stick(6).y,stick(8).y);
 assert.equal(stick(2).depth,stick(8).depth);
 s.settings.reducedMotion=true;
 assert.equal(mouse(.2).cell,grove.mouse.atlas.idleFrame);
 assert.equal(stick(6).y,stick(8).y);
 s.weather.kind='snow';
 assert.deepEqual(Bamboo.neighbors(grove,s,cal,2),[]);
});

test('owned bamboo is navigable, affects weather locally, and keeps its journal when masked',()=>{
 const s=garden(),point=W.BAMBOO_REST,id='bamboo-stick-insect';
 Admin.run(F,s,'time','noon');
 assert.equal(W.regionAt(s,point),'lower');
 assert.equal(W.accessTravelBounds(s).y1,6.16);
 assert.ok(F.Space.route(s,W.WIND_MEADOW.approach,point,s.individuals[0].id));
 assert.equal(F.Weather.latitudeShift(s,W.bambooPoint(0,0)),5);
 assert.equal(F.Weather.latitudeShift(s,W.bambooPoint(0,5193)),10);
 const open=W.bambooPoint(2001,3012);
 assert.ok(F.Social.shadeFactor(s,point)>F.Social.shadeFactor(s,open));
 assert.ok(F.Weather.wind(s,{x:.35,y:5.55})<F.Weather.wind(s,open));
 Admin.run(F,s,'time','night');
 assert.ok(E.dayTime(s)>=E.TIME_START.night);
 assert.equal(F.Weather.latitudeShift(s,W.bambooPoint(0,5193)),5);
 F.step(s,{visible:true,neighborSightings:new Set([id]),journalSightings:[[id,point]]});
 assert.ok(s.discoveries[id]&&s.world.neighborObservations.lower[id]);
 Admin.run(F,s,'area','lower',false);
 assert.equal(W.accessTravelBounds(s).y1,5.02);
 assert.deepEqual(Bamboo.neighbors(grove,s,{id:'spring'},2),[]);
 assert.ok(F.migrate(F.clone(s)).world.neighborObservations.lower[id]);
});
