const {test}=require('node:test'),assert=require('node:assert/strict');
const {Player,FILES}=require('../../app/src/main/assets/web/audio');
const cues=['buntingFlight','bambooBite','creekDip','lakeOar','lakeGlow','hedgehogSniff'];

function setup(){
 const camera={cx:.5,cy:.5,width:1,height:1,vw:100,visibleHeight:100,
  screen:p=>({x:100*p.x,y:100*p.y})};
 const player=new Player(()=>camera),targets=[],created=[];
 player.active=true;
 player.groups={environment:{},effects:{}};
 player.ctx={state:'running',currentTime:0,
  createBuffer(channels,length,rate){
   const samples=new Float32Array(length);
   created.push({channels,samples,rate});
   return {getChannelData:()=>samples};
  },
  createBufferSource:()=>({connect(){},start(){},stop(){}}),
  createGain:()=>({gain:{},connect:node=>targets.push(node)})};
 return {player,camera,targets,created};
}

test('regional gestures use short cached mono clips on the existing environment bus',()=>{
 const {player,targets,created}=setup();
 player.settings.effects=0;
 for(const cue of cues){
  assert.equal(FILES[cue],undefined);
  const options={position:{x:.38,y:.5}};
  assert.equal(player.marker(cue,cue,undefined,options),true);
  assert.equal(player.marker(cue,cue,undefined,options),false);
  assert.equal(targets.at(-1),player.groups.environment);
  assert.ok(player.shots.at(-1).pan<0);
  const {channels,samples,rate}=created.at(-1);
  assert.equal(channels,1);
  assert.ok(samples.length<rate);
  assert.ok(samples.every(n=>Math.abs(n)<1));
  assert.ok(samples.some(n=>Math.abs(n)>.03));
  assert.ok(Math.abs(samples[0])+Math.abs(samples.at(-1))<.0001);
 }
 assert.equal(player.marker('over-cap',cues[0]),false);
 player.cancelShots();
 assert.equal(player.marker('next',cues[0]),true);
 assert.equal(created.length,cues.length);
});

test('silent, distant and paused events allocate nothing and cannot replay late',()=>{
 const {player,camera,created}=setup();
 const mark=id=>player.marker(id,'creekDip',undefined,{position:{x:.5,y:.5}});
 for(const key of ['master','environment']){
  player.settings[key]=0;
  assert.equal(mark(key),false);
  player.settings[key]=1;
  assert.equal(mark(key),false);
 }
 player.ctx.state='suspended';
 assert.equal(mark('paused'),false);
 player.ctx.state='running';
 camera.overview=true;
 assert.equal(mark('overview'),false);
 camera.overview=false;
 camera.cx=2;
 assert.equal(mark('distant'),false);
 camera.cx=.5;
 for(const id of ['paused','overview','distant'])assert.equal(mark(id),false);
 assert.equal(created.length,0);
 player.ctx.createBuffer=()=>{throw Error('unavailable');};
 assert.equal(mark('unsupported'),false);
 assert.equal(player.shots.length,0);
});
