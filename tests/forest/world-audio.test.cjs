const {test}=require('node:test'),assert=require('node:assert/strict');
const Camera=require('../../app/src/main/assets/web/camera');
const {Player,spatialMix}=require('../../app/src/main/assets/web/audio');

function camera(){
 const view=new Camera({cx:1.5,cy:.5,z:1},{x0:0,x1:3,y0:-2,y1:3},true);
 view.resize(393,780);
 return view;
}

function stubPlayer(view){
 const player=new Player(()=>view),sources=[];
 const parameter=()=>({value:1,setValueAtTime(value){this.value=value;},
  setTargetAtTime(value){this.value=value;},linearRampToValueAtTime(value){this.value=value;}});
 player.active=true;
 player.ctx={state:'running',currentTime:0,
  createGain:()=>({gain:parameter(),connect(){}}),createStereoPanner:()=>({pan:parameter(),connect(){}}),
  createBufferSource:()=>{
   const source={connect(){},start(){},stop(at){this.stoppedAt=at;}};
   sources.push(source);return source;
  }};
 player.groups={effects:{},environment:{}};
 player.buffers={soil:{},drink:{},click:{},bambooRustle1:{},bambooRustle2:{}};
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

test('bamboo rustle is an occasional, wind-gated environment cue instead of a sustained loop',()=>{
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
