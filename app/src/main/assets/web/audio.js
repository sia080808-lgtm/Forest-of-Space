(function(root,factory){const api=factory();if(typeof module==='object')module.exports=api;else root.ForestAudio=api;})(globalThis,function(){
'use strict';
const FILES={snowStep1:'sfx/SFX_STEP_SNOW_v01.wav',snowStep2:'sfx/SFX_STEP_SNOW_v02.wav',snowStep3:'sfx/SFX_STEP_SNOW_v03.wav',snowShake1:'sfx/SFX_SHAKE_SNOW_v01.wav',snowShake2:'sfx/SFX_SHAKE_SNOW_v02.wav',snowShake3:'sfx/SFX_SHAKE_SNOW_v03.wav',day:'bgm/BGM_DAY_FULL.ogg',night:'bgm/BGM_NIGHT_FULL.ogg',springDay:'bgm/BGM_SPRING_DAY_FULL.ogg',springNight:'bgm/BGM_SPRING_NIGHT_FULL.ogg',autumnDay:'bgm/BGM_AUTUMN_DAY_FULL.ogg',autumnNight:'bgm/BGM_AUTUMN_NIGHT_FULL.ogg',winterDay:'bgm/BGM_WINTER_DAY_FULL.ogg',winterNight:'bgm/BGM_WINTER_NIGHT_FULL.ogg',forest:'ambience/AMB_FOREST_DAY.ogg',crickets:'ambience/AMB_FOREST_NIGHT.ogg',rain:'ambience/AMB_RAIN_LEAVES.ogg',wind:'ambience/AMB_WIND_LEAVES.ogg',spring:'ambience/AMB_SPRING_WATER.ogg',drops:'ambience/AMB_POST_RAIN_DROPS.ogg',soil:'sfx/SFX_STEP_SOIL_v01.wav',leaf:'sfx/SFX_STEP_LEAF_v01.wav',stone:'sfx/SFX_STEP_STONE_v01.wav',wood:'sfx/SFX_STEP_WOOD_v01.wav',drink:'sfx/SFX_WATER_DRINK_v01.wav',groom:'sfx/SFX_LEAF_BRUSH_v01.wav',pickup:'sfx/SFX_LEAF_PICKUP_v01.wav',putdown:'sfx/SFX_LEAF_PUTDOWN_v01.wav',click:'sfx/SFX_UI_CLICK_v01.wav'};
const MUSIC=['day','night','springDay','springNight','autumnDay','autumnNight','winterDay','winterNight'];
const VOLUME_CHANNELS=['master','music','environment','effects'];
FILES.meadowCricket='sfx/SFX_MEADOW_CRICKET_v01.wav';
FILES.carpSplash='sfx/SFX_LAKE_CARP_v01.wav';
FILES.shoreBirdSong='sfx/SFX_SHORE_BIRD_v01.wav';
FILES.shoreBirdBath='sfx/SFX_SHORE_BATH_v01.wav';
FILES.bambooKnock='sfx/SFX_BAMBOO_KNOCK_v01.wav';
FILES.bambooEavesDrop='sfx/SFX_BAMBOO_EAVES_DROP_v01.wav';
FILES.bambooSnap='sfx/SFX_BAMBOO_SNAP_v01.wav';
FILES.bambooRustle1='sfx/SFX_BAMBOO_RUSTLE_v01.ogg';
FILES.bambooRustle2='sfx/SFX_BAMBOO_RUSTLE_v02.ogg';
FILES.bambooBed='ambience/AMB_BAMBOO_GROVE.ogg';
FILES.meadowBed='ambience/AMB_SILVERGRASS_FIELD.ogg';
const REGIONAL_LOOPS=new Set(['bambooBed','meadowBed']);
const Effects=typeof module==='object'?require('./world-effects.js'):globalThis.ForestEffects;
const BAMBOO_EMITTER='bamboo-rustle';
// Generated only on the first audible marker. Six mono clips together take less than 200 KiB.
// Render at 16 kHz and let AudioBufferSourceNode resample for the device.
const LOCAL_CUES={buntingFlight:.68,bambooBite:.22,creekDip:.37,lakeOar:.52,lakeGlow:.92,hedgehogSniff:.19};
// Synthesise on first audible use, after the off-screen, mute and polyphony checks.
// These are player effects. Keep them out of the regional ambience channel.
const EFFECT_CUES={
 'gesture-ridley':.25,'gesture-bonbon':.28,'gesture-dico':.4,'gesture-superbum':.45,
 'gesture-neolbi':.45,'gesture-bosong':.36,'gesture-jureong':.42,'gesture-duri':.38,
 'gesture-maria':.52,'gesture-madi':.48,sporeOpen:.53,sporeLand:.35,firstLeaf:1.02
};
function localBuffer(ctx,cue){
 const rate=16000,tau=2*Math.PI;
 const buffer=ctx.createBuffer(1,Math.round(rate*(LOCAL_CUES[cue]??EFFECT_CUES[cue])),rate),data=buffer.getChannelData(0);
 // Local noise only. A difference of two low passes gives each gesture its own texture.
 let seed=491;
 function air(start,span,level,lo,hi){
  const a=1-Math.exp(-tau*lo/rate),b=1-Math.exp(-tau*hi/rate);
  let low=0,high=0;
  const offset=Math.round(start*rate),n=Math.round(span*rate);
  for(let i=0;i<n;i++){
   seed=(Math.imul(seed,1664525)+1013904223)>>>0;
   const v=seed/2147483648-1;
   low+=a*(v-low);high+=b*(v-high);
   data[offset+i]+=level*(high-low)*Math.sin(Math.PI*i/n)**2;
  }
 }
 // Short pitch bends for drops and birds, with a slower attack for the light on the lake.
 function tone(start,freq,bend,level,decay,attack=.006){
  const offset=Math.round(start*rate),end=Math.min(data.length,offset+Math.round(6*decay*rate));
  for(let i=offset;i<end;i++){
   const t=(i-offset)/rate,phase=freq*t+bend*.037*(1-Math.exp(-t/.037));
   const fade=Math.min(1,t/attack,(end-1-i)/(.045*rate));
   data[i]+=level*fade*Math.exp(-t/decay)*Math.sin(tau*phase);
  }
 }
 if(cue==='gesture-ridley'){
  air(0,.16,.21,560,3600);air(.13,.09,.16,470,3150);
 }else if(cue==='gesture-bonbon'){
  for(let i=0;i<3;i++)air(i*.059,.085,.17-i*.025,850,4130);
  tone(.093,1370,120,.045,.043);
 }else if(cue==='gesture-dico'){
  tone(.01,733,170,.14,.079);tone(.121,1100,40,.046,.071);
 }else if(cue==='gesture-superbum'){
  tone(.015,483,-225,.19,.08);tone(.142,966,-382,.058,.057);
 }else if(cue==='gesture-neolbi'){
  air(0,.42,.29,190,1680);air(.155,.245,.12,275,2960);
 }else if(cue==='gesture-bosong'){
  air(.01,.13,.28,370,2650);tone(.03,826,-419,.154,.06);tone(.12,1205,-500,.055,.04);
 }else if(cue==='gesture-jureong'){
  air(0,.25,.14,450,2620);air(.21,.17,.26,520,3720);
 }else if(cue==='gesture-duri'){
  for(let i=0;i<4;i++)air(.07*i,.13,.25-i*.03,360,2880);
  tone(.24,263,-30,.09,.042);
 }else if(cue==='gesture-maria'){
  air(0,.18,.33,315,3410);air(.07,.42,.25,275,1440);
  tone(.04,448,-206,.12,.083);tone(.12,760,-250,.073,.06);
 }else if(cue==='gesture-madi'){
  for(let i=0;i<3;i++)tone(.113*i,235-12*i,56,.14-i*.03,.07);
  air(.02,.43,.25,125,1350);
 }else if(cue==='sporeOpen'){
  air(0,.14,.23,520,3600);air(.05,.46,.15,650,2880);
 }else if(cue==='sporeLand'){
  air(0,.29,.18,240,1900);tone(.08,417,-143,.069,.057);
 }else if(cue==='firstLeaf'){
  tone(0,659.26,4,.15,.18,.03);tone(.22,987.77,3,.14,.205,.034);
 }else if(cue==='buntingFlight'){
  for(let i=0;i<4;i++)air(i*.16,.17,.24-i*.034,235,3150);
  tone(.044,3160,-1120,.18,.058,.016);
  tone(.216,2530,690,.13,.064,.012);
 }else if(cue==='bambooBite'){
  air(0,.19,.28,265,2450);
  for(let i=0;i<8;i++)air(.006+i*.024,.016+i*.003,.50-i*.045,720,4900);
 }else if(cue==='hedgehogSniff'){
  air(0,.19,.38,245,1410);
  air(.042,.12,.54,620,1110);
  tone(.026,326,-108,.055,.055,.057);
 }else if(cue==='lakeGlow'){
  tone(0,1318.51,-5,.16,.26,.114);
  tone(.10,1975.53,0,.062,.21,.10);
 }else{
  const dip=cue==='creekDip',freq=dip?613:407;
  air(0,dip?.12:.23,.32,275,dip?3650:2370);
  air(.045,dip?.25:.45,.14,360,1770);
  tone(.009,freq,-.36*freq,.21,.062);
  tone(.049,freq*1.82,-.44*freq,.065,.037);
  tone(.115,freq*1.33,-.32*freq,.045,.041);
 }
 return buffer;
}
const NATURE=new Set([...Object.keys(LOCAL_CUES),'meadowCricket','carpSplash','shoreBirdSong','shoreBirdBath','bambooKnock','bambooEavesDrop','bambooSnap','bambooRustle1','bambooRustle2']);
const clamp=(x,lo=0,hi=1)=>Math.max(lo,Math.min(hi,x));
function soften(distance,near,far){
 const t=clamp((distance-near)/(far-near));
 return 1-t*t*(3-2*t);
}
function spatialMix(camera,point){
 if(!camera||camera.overview||!Number.isFinite(point?.x)||!Number.isFinite(point?.y))return null;
 const {x,y}=camera.screen(point),halfW=camera.vw/2,halfH=camera.visibleHeight/2;
 const dx=(x-halfW)/halfW,dy=(y-halfH)/halfH;
 if(Math.abs(dx)>=1||Math.abs(dy)>=1)return null;
 const view=soften(Math.hypot(dx,dy),.14,.98);
 const world=soften(Math.hypot(point.x-camera.cx,(point.y-camera.cy)*camera.height/camera.width),.10,.67);
 const level=.62*view*view*world;
 return level>=.01?{level,pan:clamp(dx*.85,-.65,.65)}:null;
}
const EFFECTS=Object.keys(FILES).filter(id=>FILES[id].startsWith('sfx/'));
function musicFor(s,night){const E=typeof module==='object'?require('./environment.js'):globalThis.ForestEnvironment,cal=E&&s.environment?E.calendar(s):null,se=cal?(cal.blend<.5?cal.prev:cal.id):'summer';return se==='summer'?(night?'night':'day'):se+(night?'Night':'Day');}
class Player {
 constructor(camera){this.camera=camera;this.ctx=null;this.buffers={};this.loops=new Map();this.shots=[];this.seen=new Set();this.active=false;this.generation=0;this.suspended=false;this.settings={master:.65,music:.35,environment:.45,effects:.55};this.failed=false;this.unavailable=new Set();this.desiredLoops=[];this.loadingLoop=false;}
 async unlock(){
  try{
   if(!this.ctx){
    this.ctx=new (window.AudioContext||window.webkitAudioContext)();
    this.master=this.ctx.createGain();
    this.master.connect(this.ctx.destination);
    this.groups={};
    for(const key of ['music','environment','effects']){
     const gain=this.ctx.createGain();
     gain.connect(this.master);
     this.groups[key]=gain;
    }
    this.volume(this.settings);
    this.loading=Promise.all(EFFECTS.map(async id=>{
     const buffer=await this.load(id);
     if(buffer)this.buffers[id]=buffer;
    }));
   }
   await this.resume();
  }catch{this.failed=true;}
 }
 async resume(){
  if(!this.ctx)return;
  const wasPaused=this.suspended;
  this.suspended=false;
  if(wasPaused||this.ctx.state!=='running')await this.ctx.resume();
 }
 async load(id){
  try{
   const response=await fetch('assets/audio/'+FILES[id]);
   if(!response.ok)throw Error('audio');
   return await this.ctx.decodeAudioData(await response.arrayBuffer());
  }catch{this.failed=true;this.unavailable.add(id);return null;}
 }
 async loadNextLoop(){
  if(this.loadingLoop||!this.active||typeof this.ctx.decodeAudioData!=='function')return;
  const id=this.desiredLoops.find(id=>!this.buffers[id]&&!this.unavailable.has(id));
  if(!id)return;
  // Decode one long clip at a time. A season or weather change can make it obsolete.
  this.loadingLoop=true;
  const buffer=await this.load(id);
  this.loadingLoop=false;
  if(buffer&&this.desiredLoops.includes(id))this.buffers[id]=buffer;
  if(this.active){this.refreshLoops();this.loadNextLoop();}
 }
 /* 1.1.7: the game sound as a media track for the world video (same mix the player hears; null before sound is unlocked) */
 stream(){if(!this.ctx||!this.ctx.createMediaStreamDestination)return null;if(!this.tap){this.tap=this.ctx.createMediaStreamDestination();this.master.connect(this.tap);}return this.tap.stream;}
 volume(settings,musicFade=.03){
  if(VOLUME_CHANNELS.some(k=>this.settings[k]!==settings[k]))this.settings={...settings};
  if(!this.ctx)return;
  const applied=this.gainTargets??={};
  for(const k of VOLUME_CHANNELS){
   const value=k==='music'?settings.music*(this.musicDuck??1):settings[k];
   if(applied[k]===value)continue;
   const {gain}=k==='master'?this.master:this.groups[k],now=this.ctx.currentTime;
   gain.cancelAndHoldAtTime?.(now);
   gain.setTargetAtTime(value,now,k==='music'?musicFade:.03);
   applied[k]=value;
  }
 }
 pause(){this.suspended=true;this.active=false;this.generation++;for(const [,v]of this.loops){try{v.source.stop();}catch{}}this.loops.clear();this.bambooAt=null;this.cancelShots();this.ctx?.suspend().catch(()=>{});}
 cancelShots(emitter){for(const v of this.shots)if(!emitter||v.emitter===emitter){try{v.source.stop();}catch{}}this.shots=this.shots.filter(v=>emitter&&v.emitter!==emitter);}
 loop(id,group,fade){const buffer=this.buffers[id];if(!buffer||!this.active)return;if(this.loops.has(id)&&!this.loops.get(id).leaving)return;if(this.loops.has(id)){this.loops.get(id).source.stop();this.loops.delete(id);}const cap=group==='music'?2:5,existing=[...this.loops].filter(([,v])=>v.group===group);if(existing.length>=cap){const [key,v]=existing.find(([,v])=>v.leaving)||existing[0];v.source.stop();this.loops.delete(key);}
  const source=this.ctx.createBufferSource(),gain=this.ctx.createGain();source.buffer=buffer;source.loop=true;source.connect(gain);gain.connect(this.groups[group]);gain.gain.setValueAtTime(0,this.ctx.currentTime);const level=this.loopLevel(id);gain.gain.linearRampToValueAtTime(level,this.ctx.currentTime+fade);source.start();this.loops.set(id,{source,gain,group,level,leaving:false});
  source.onended=()=>{
   if(this.loops.get(id)?.source===source)this.loops.delete(id);
   if(!this.loops.has(id)&&!this.desiredLoops.includes(id))delete this.buffers[id];
  };
 }
 loopLevel(id){
  const bamboo=this.groveMix??0,meadow=this.meadowMix??0,wind=this.regionalWind??0;
  if(id==='spring')return this.springLevel??1;
  if(id==='bambooBed')return bamboo*(.52+.36*wind);
  if(id==='meadowBed')return meadow*(.52+.46*wind);
  // Keep the general ambience in place while entering a region whose clip is still decoding.
  const coveredBamboo=this.buffers.bambooBed?bamboo:0,coveredMeadow=this.buffers.meadowBed?meadow:0;
  if(id==='forest'||id==='crickets')return 1-.34*coveredBamboo-.28*coveredMeadow;
  if(id==='wind')return 1-.97*coveredBamboo-.91*coveredMeadow;
  return 1;
 }
 updatePositionedShots(){
  const camera=this.camera?.(),time=this.ctx.currentTime;
  for(const shot of this.shots){
   if(!shot.position||shot.muted)continue;
   const mix=spatialMix(camera,shot.position);
   if(!mix){
    shot.muted=true;
    shot.gain.setTargetAtTime(0,time,.012);
    shot.source.stop(time+.06);
    continue;
   }
   const level=shot.level*mix.level;
   if(Math.abs(level-shot.mixedLevel)>=.008){
    shot.mixedLevel=level;
    shot.gain.setTargetAtTime(level,time,.043);
   }
   if(shot.panner&&Math.abs(mix.pan-shot.pan)>=.03){
    shot.pan=mix.pan;
    shot.panner.setTargetAtTime(mix.pan,time,.043);
   }
  }
 }
 syncGrove(wind,mix){
  const now=this.ctx.currentTime;
  if(mix<.1||wind<18||!this.settings.environment||!this.settings.master){
   if(this.bambooAt!=null){this.bambooAt=null;this.cancelShots(BAMBOO_EMITTER);}
   return;
  }
  if(this.bambooAt==null){this.bambooAt=now+1.1;return;}
  if(now<this.bambooAt)return;
  const strength=clamp((wind-18)/57);
  this.bambooAt=now+5.7+(1-strength)*6.5+Math.random()*3.4;
  const n=this.bambooCount=(this.bambooCount??0)+1;
  this.marker('bamboo-rustle:'+n,'bambooRustle'+(1+n%2),BAMBOO_EMITTER,
   {level:mix*(.21+.23*strength),pan:(n%2?1:-1)*.20});
 }
 sync(s,visible,springVisible=true,groveMix=0){
  const duck=s.environment?.storm?.phase==='peak'?.56:1,changed=duck!==(this.musicDuck??1);
  this.musicDuck=duck;this.volume(s.settings.audio,changed?.5:.03);
  if(!visible){if(this.active||this.loops.size)this.pause();return;}
  if(!this.ctx)return;
  // A transition may resume on its own. If the browser needs a gesture, unlock can retry.
  if(this.suspended||(this.active&&this.ctx.state!=='running'))this.resume().catch(()=>{});
  this.active=this.ctx.state==='running';
  if(!this.active)return;
  this.updatePositionedShots();
  const camera=this.camera?.();
  const meadow=camera&&!camera.overview&&Effects.windRegions(s).find(zone=>zone.id==='meadow');
  // The southern bed follows the same creek-to-grass ramp as the drawn wind.
  this.groveMix=Math.round(groveMix*40)/40;
  this.meadowMix=meadow?Math.round(Effects.windWeight(meadow,camera.cx,camera.cy)*40)/40:0;
  this.regionalWind=Math.round(clamp(s.weather.wind/75)*20)/20;
  const night=Math.floor(s.worldTick/600)%2===1,rain=s.weather.kind==='rain';// 0.8.1: each season has its own music (summer keeps the original day/night tracks); a season change crossfades in 6 s
  const desired=[musicFor(s,night),night?'crickets':'forest'];
  if(this.groveMix>0)desired.push('bambooBed');
  if(this.meadowMix>0)desired.push('meadowBed');
  if(rain)desired.push('rain');
  else if(s.worldTick-s.weather.lastRainEnd<60&&s.patches.some(p=>p.S/p.cap>.2))desired.push('drops');
  if(s.weather.wind>=45)desired.push('wind');
  const b=s.firstDay?.trail?.discovery?.brook,stone=globalThis.ForestWorld?.brookStone?.(s);
  let localWater=0;
  if(stone&&b?.wet!=null&&!b.stored&&camera&&!camera.overview&&(!s.world?.creekDiscovered||b.opened!=null)){
   const W=globalThis.ForestWorld,mouth=W.brookMouth(s);
   const y=Math.max(stone.y,Math.min(camera.cy,b.opened!=null?mouth.y:stone.y));
   const level=b.flow==null?.23:Math.min(1,Math.max(0,(W.brookWater(b)-.20)/.62))*
    (.63+.37*(y-stone.y)/Math.max(.001,mouth.y-stone.y));
   localWater=level*(1-W.brookIce(s,b))*Math.max(0,1-Math.hypot(camera.cx-W.brookX(y,mouth,stone),(camera.cy-y)*1.6)/.65);
  }
  this.springLevel=springVisible&&(s.spring.inflow||0)>0?1:localWater;
  if(s.mode==='game'&&this.springLevel>0)desired.push('spring');
  if(this.desiredLoops.length!==desired.length||desired.some((id,i)=>id!==this.desiredLoops[i])){
   for(const id of this.desiredLoops)if(!desired.includes(id)&&!this.loops.has(id))delete this.buffers[id];
   this.desiredLoops=desired;
  }
  this.refreshLoops();
  this.loadNextLoop();
  this.syncGrove(s.weather.wind,this.groveMix);
 }
 refreshLoops(){
  const desired=this.desiredLoops,music=desired[0];
  const waitingForMusic=!this.buffers[music]&&!this.unavailable.has(music);
  for(const [id,v]of this.loops){
   if(desired.includes(id)||v.leaving||v.group==='music'&&waitingForMusic)continue;
   v.leaving=true;
   const t=this.ctx.currentTime,fade=this.loopFade(id,v.group);
   v.gain.gain.cancelAndHoldAtTime(t);v.gain.gain.linearRampToValueAtTime(0,t+fade);v.source.stop(t+fade);
  }
  for(const id of desired){
   const group=MUSIC.includes(id)?'music':'environment';
   this.loop(id,group,this.loopFade(id,group));
   const track=this.loops.get(id),level=this.loopLevel(id);
   if(!track||track.level===level)continue;
   const now=this.ctx.currentTime;
   track.level=level;
   track.gain.gain.cancelAndHoldAtTime(now);
   track.gain.gain.setTargetAtTime(level,now,.42);
  }
 }
 loopFade(id,group){
  if(group==='music')return 6;
  if(REGIONAL_LOOPS.has(id))return 1.2;
  return id==='spring'?2:10;
 }
 marker(id,cue,emitter,{level=1,duration,pan=0,position,gesture,waitForBuffer=false}={}){
  if(cue==='friendGesture')cue='gesture-'+gesture;
  const group=NATURE.has(cue)?'environment':'effects';
  if(this.seen.has(id)||waitForBuffer&&!this.buffers[cue])return false;
  this.seen.add(id);
  if(this.seen.size>512)this.seen.delete(this.seen.values().next().value);
  if(!this.active||this.ctx?.state!=='running'||this.settings.master===0||
   this.settings[group]===0||this.shots.length>=6||this.shots.length+this.loops.size>=12)return false;
  const mix=position&&spatialMix(this.camera?.(),position);
  if(position&&!mix)return false;
  if(!this.buffers[cue]){
   if(!this.ctx.createBuffer||!(Object.prototype.hasOwnProperty.call(LOCAL_CUES,cue)||
      Object.prototype.hasOwnProperty.call(EFFECT_CUES,cue)))return false;
   try{this.buffers[cue]=localBuffer(this.ctx,cue);}catch{return false;}
  }
  const mixedLevel=mix?level*mix.level:level;
  pan=mix?.pan??pan;
  const source=this.ctx.createBufferSource();
  source.buffer=this.buffers[cue];
  let signal=source,positionGain,panParam;
  if(position||mixedLevel<1||duration){
   const gain=this.ctx.createGain();
   gain.gain.value=mixedLevel;
   signal.connect(gain);
   signal=gain;
   positionGain=gain.gain;
  }
  if(duration){
   let envelope=positionGain;
   if(position){
    // Keep distance updates independent of the sample's scheduled fade.
    const fade=this.ctx.createGain();
    signal.connect(fade);
    signal=fade;
    envelope=fade.gain;
   }
   const end=this.ctx.currentTime+duration;
   envelope.setValueAtTime(position?1:mixedLevel,end-Math.min(.08,duration/2));
   envelope.linearRampToValueAtTime(0,end);
  }
  if((pan||position)&&this.ctx.createStereoPanner){
   const panner=this.ctx.createStereoPanner();
   panner.pan.value=pan;
   signal.connect(panner);
   signal=panner;
   panParam=panner.pan;
  }
  signal.connect(this.groups[group]);
  const shot={source,emitter,position,level,mixedLevel,pan,gain:positionGain,panner:panParam};
  this.shots.push(shot);
  source.onended=()=>this.shots=this.shots.filter(x=>x!==shot);
  if(duration)source.start(0,0,duration);else source.start();
  return true;
 }
}
return {Player,FILES,MUSIC,musicFor,spatialMix};
});
