const {test}=require('node:test'),assert=require('node:assert/strict');
const Camera=require('../../app/src/main/assets/web/camera');
const F=require('../../app/src/main/assets/web/engine');
const {Player,spatialMix}=require('../../app/src/main/assets/web/audio');

function camera(){
 const view=new Camera({cx:1.5,cy:.5,z:1},{x0:0,x1:3,y0:-2,y1:3},true);
 view.resize(393,780);
 return view;
}

function stubPlayer(view){
 const player=new Player(()=>view),sources=[];
 const parameter=()=>({value:1,cancelAndHoldAtTime(){},setValueAtTime(value){this.value=value;},
  setTargetAtTime(value){this.value=value;},linearRampToValueAtTime(value){this.value=value;}});
 player.active=true;
 player.ctx={state:'running',currentTime:0,
  createGain:()=>({gain:parameter(),connect(){}}),createStereoPanner:()=>({pan:parameter(),connect(){}}),
  createBufferSource:()=>{
   const source={connect(){},start(){},stop(at){this.stoppedAt=at;}};
   sources.push(source);return source;
  }};
 player.groups={effects:{},environment:{}};
 player.buffers={soil:{},drink:{},click:{},bambooRustle1:{},bambooRustle2:{},bambooBed:{},meadowBed:{},forest:{}};
 return {player,sources};
}

test('character effects fade at the edges, obey visible height, and stay local when zoomed out',()=>{
 const view=camera(),point=(dx,dy)=>view.world(view.vw*(.5+dx),view.visibleHeight*(.5+dy));
 const center=spatialMix(view,point(0,0));
 assert.equal(center.pan,0);
 assert.ok(center.level>.55);
 const left=spatialMix(view,point(-.21,0)),right=spatialMix(view,point(.21,0));
 assert.ok(left.pan<0&&right.pan>0&&right.level<center.level);
 assert.ok(spatialMix(view,point(.37,0)).level<right.level*.4);
 assert.equal(spatialMix(view,point(0,.53)),null);
 view.setBottomOcclusion(240);
 const hidden=view.world(view.vw/2,view.visibleHeight+45);
 assert.equal(spatialMix(view,hidden),null);
 view.zoom(.38);
 const remote={x:view.cx+.75,y:view.cy};
 assert.ok(view.screen(remote).x<view.vw,'still on-screen when zoomed out');
 assert.equal(spatialMix(view,remote),null);
 view.setOverview(true);
 assert.equal(spatialMix(view,{x:view.cx,y:view.cy}),null);
});

test('off-screen marker IDs do not replay later, and an active drink stops as the camera leaves',()=>{
 const view=camera(),{player,sources}=stubPlayer(view);
 const edge=view.world(view.vw+20,400),center={x:view.cx,y:view.cy};
 assert.equal(player.marker('step:1','soil','friend',{position:edge}),false);
 assert.equal(player.marker('step:1','soil','friend',{position:center}),false);
 assert.equal(player.marker('sip:1','drink','friend',{position:center}),true);
 assert.ok(player.shots[0].gain.value>.5);
 view.follow({x:.4,y:.5});
 player.updatePositionedShots();
 assert.equal(player.shots[0].gain.value,0);
 assert.ok(sources[0].stoppedAt<=.06);
 view.setOverview(true);
 assert.equal(player.marker('click:1','click','ui'),true,'UI stays audible without a world position');
});

test('bamboo gust accents have an interval and are separate from the continuous bed',()=>{
 const {player,sources}=stubPlayer(camera());
 player.syncGrove(15,1);
 player.ctx.currentTime=8;
 player.syncGrove(15,1);
 assert.equal(sources.length,0);
 player.syncGrove(55,1);
 player.ctx.currentTime=10;
 player.syncGrove(55,1);
 assert.equal(sources.length,1);
 player.syncGrove(55,1);
 assert.equal(sources.length,1);
 assert.ok(player.bambooAt>=player.ctx.currentTime+5);
 player.groveMix=1;
 assert.ok(player.loopLevel('wind')<.05);
 player.syncGrove(55,0);
 assert.equal(player.shots.length,0);
 assert.ok(player.bambooAt==null);
});

test('regional beds stay continuous in calm conditions and follow the creek boundary',()=>{
 const view=camera(),s=F.create(0,5);
 F.World.openLake(s);
 s.world.regions.push('south');
 s.world.creekDiscovered=true;
 s.world.southScrollPreview=true;
 view.setWorld(F.World.viewBounds(s),true);
 const {player}=stubPlayer(view);
 player.volume=()=>{};
 s.weather.wind=0;
 view.follow({x:1.55,y:-1.5});
 player.sync(s,true,false,1);
 const bamboo=player.loops.get('bambooBed');
 assert.ok(bamboo.source.loop&&bamboo.level>0);
 s.weather.wind=33;
 player.sync(s,true,false,1);
 assert.equal(player.loops.get('bambooBed'),bamboo);
 assert.ok(bamboo.level>.52);

 view.follow({x:1.55,y:2.5});
 player.sync(s,true,false,0);
 assert.equal(bamboo.leaving,true);
 assert.equal(player.desiredLoops.includes('meadowBed'),false);
 view.follow({x:1.55,y:3.0});
 player.sync(s,true,false,0);
 const meadow=player.loops.get('meadowBed'),edge=meadow.level;
 assert.ok(meadow.source.loop&&edge>0);
 view.follow({x:1.55,y:3.7});
 player.sync(s,true,false,0);
 assert.equal(player.loops.get('meadowBed'),meadow);
 assert.ok(meadow.level>edge);
 s.world.adminClosedAreas=['meadow'];
 player.sync(s,true,false,0);
 assert.equal(meadow.leaving,true);
});

test('rain, general wind and nearby spring water can keep playing beside a regional bed',()=>{
 const view=camera(),s=F.create(0,7),{player}=stubPlayer(view);
 player.volume=()=>{};
 Object.assign(player.buffers,{rain:{},wind:{},spring:{}});
 s.weather.wind=75;
 s.weather.kind='rain';
 s.spring.inflow=.5;
 player.sync(s,true,true,1);
 const layers=['forest','bambooBed','rain','wind','spring'];
 const first=layers.map(id=>player.loops.get(id));
 assert.ok(first.every(layer=>layer?.source.loop));
 for(let i=0;i<15;i++)player.sync(s,true,true,1);
 assert.deepEqual(layers.map(id=>player.loops.get(id)),first);
 assert.ok(player.loopLevel('wind')<.05,'the older wind stays well below the local foliage');
});

test('frozen brook silences its own loop but leaves an independent spring audible',t=>{
 const s=F.firstGarden(0,{discovery:true}),W=F.World,view=camera(),{player}=stubPlayer(view);
 const old=globalThis.ForestWorld;
 t.after(()=>{globalThis.ForestWorld=old;});
 globalThis.ForestWorld=W;
 s.started=true;s.worldTick=8680;s.sunlight.balance=2000;W.openLake(s);F.unlockArea(s,"south");W.openCreek(s);
 Object.assign(W.creekClue(s),{wet:7400,flow:8400,opened:8680,moisture:1});
 const q=W.brookStone(s);
 view.cx=q.x;view.cy=q.y;view.overview=false;
 player.volume=player.loadNextLoop=player.refreshLoops=()=>{};
 s.environment.calendar.start=0;s.environment.climate='C02';
 s.worldTick=3*F.Environment.SEASON_LEN-1;
 player.sync(s,true,false);assert.ok(player.springLevel>0);
 s.worldTick+=125;assert.equal(W.brookIce(s),1);
 player.sync(s,true,false);assert.equal(player.springLevel,0);
 assert.ok(!player.desiredLoops.includes('spring'));
 s.spring.inflow=1;player.sync(s,true,true);assert.equal(player.springLevel,1);
});
