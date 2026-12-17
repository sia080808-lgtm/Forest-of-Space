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
FILES.bambooSnap='sfx/SFX_BAMBOO_SNAP_v01.wav';
FILES.bambooWind='ambience/AMB_BAMBOO_LEAVES.ogg';
const EFFECTS=Object.keys(FILES).filter(id=>FILES[id].startsWith('sfx/'));
function musicFor(s,night){const E=typeof module==='object'?require('./environment.js'):globalThis.ForestEnvironment,cal=E&&s.environment?E.calendar(s):null,se=cal?(cal.blend<.5?cal.prev:cal.id):'summer';return se==='summer'?(night?'night':'day'):se+(night?'Night':'Day');}
class Player {
 constructor(){this.ctx=null;this.buffers={};this.loops=new Map();this.shots=[];this.seen=new Set();this.active=false;this.generation=0;this.suspended=false;this.settings={master:.65,music:.35,environment:.45,effects:.55};this.failed=false;this.unavailable=new Set();this.desiredLoops=[];this.loadingLoop=false;}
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
 pause(){this.suspended=true;this.active=false;this.generation++;for(const [,v]of this.loops){try{v.source.stop();}catch{}}this.loops.clear();this.cancelShots();this.ctx?.suspend().catch(()=>{});}
 cancelShots(emitter){for(const v of this.shots)if(!emitter||v.emitter===emitter){try{v.source.stop();}catch{}}this.shots=this.shots.filter(v=>emitter&&v.emitter!==emitter);}
 loop(id,group,fade){const buffer=this.buffers[id];if(!buffer||!this.active)return;if(this.loops.has(id)&&!this.loops.get(id).leaving)return;if(this.loops.has(id)){this.loops.get(id).source.stop();this.loops.delete(id);}const cap=group==='music'?2:5,existing=[...this.loops].filter(([,v])=>v.group===group);if(existing.length>=cap){const [key,v]=existing.find(([,v])=>v.leaving)||existing[0];v.source.stop();this.loops.delete(key);}
  const source=this.ctx.createBufferSource(),gain=this.ctx.createGain();source.buffer=buffer;source.loop=true;source.connect(gain);gain.connect(this.groups[group]);gain.gain.setValueAtTime(0,this.ctx.currentTime);gain.gain.linearRampToValueAtTime(this.loopLevel(id),this.ctx.currentTime+fade);source.start();this.loops.set(id,{source,gain,group,leaving:false});
  source.onended=()=>{
   if(this.loops.get(id)?.source===source)this.loops.delete(id);
   if(!this.loops.has(id)&&!this.desiredLoops.includes(id))delete this.buffers[id];
  };
 }
 loopLevel(id){
  const edge=this.groveMix??0;
  if(id==='forest'||id==='crickets')return 1-.78*edge;
  if(id==='wind')return 1-.54*edge;
  if(id==='bambooWind')return edge*(.40+.60*this.groveWind);
  return 1;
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
  const mix=Math.round(groveMix*40)/40,wind=Math.round(Math.min(1,s.weather.wind/70)*20)/20;
  if(mix!==this.groveMix||wind!==this.groveWind){
   this.groveMix=mix;this.groveWind=wind;
   const time=this.ctx.currentTime;
   for(const id of ['forest','crickets','wind','bambooWind']){
    const track=this.loops.get(id);
    if(!track||track.leaving||id==='bambooWind'&&!mix)continue;
    track.gain.gain.cancelAndHoldAtTime(time);
    track.gain.gain.setTargetAtTime(this.loopLevel(id),time,.4);
   }
  }
  const night=Math.floor(s.worldTick/600)%2===1,rain=s.weather.kind==='rain';// 0.8.1: each season has its own music (summer keeps the original day/night tracks); a season change crossfades in 6 s
  const desired=[musicFor(s,night),night?'crickets':'forest'];if(rain)desired.push('rain');else if(s.worldTick-s.weather.lastRainEnd<60&&s.patches.some(p=>p.S/p.cap>.2))desired.push('drops');if(s.weather.wind>=45)desired.push('wind');if(s.mode==='game'&&springVisible&&(s.spring.inflow||0)>0)desired.push('spring');
  if(mix>0)desired.push('bambooWind');
  if(this.desiredLoops.length!==desired.length||desired.some((id,i)=>id!==this.desiredLoops[i])){
   for(const id of this.desiredLoops)if(!desired.includes(id)&&!this.loops.has(id))delete this.buffers[id];
   this.desiredLoops=desired;
  }
  this.refreshLoops();
  this.loadNextLoop();
 }
 refreshLoops(){
  const desired=this.desiredLoops,music=desired[0];
  const waitingForMusic=!this.buffers[music]&&!this.unavailable.has(music);
  for(const [id,v]of this.loops){
   if(desired.includes(id)||v.leaving||v.group==='music'&&waitingForMusic)continue;
   v.leaving=true;
   const t=this.ctx.currentTime,fade=v.group==='music'?6:['spring','bambooWind'].includes(id)?2:10;
   v.gain.gain.cancelAndHoldAtTime(t);v.gain.gain.linearRampToValueAtTime(0,t+fade);v.source.stop(t+fade);
  }
  for(const id of desired){const group=MUSIC.includes(id)?'music':'environment';this.loop(id,group,group==='music'?6:['spring','bambooWind'].includes(id)?2:10);}
 }
 marker(id,cue,emitter,{level=1,duration,pan=0}={}){
  const group=['meadowCricket','carpSplash','shoreBirdSong','shoreBirdBath','bambooKnock','bambooSnap'].includes(cue)?'environment':'effects';
  if(this.seen.has(id))return false;this.seen.add(id);if(this.seen.size>512)this.seen.delete(this.seen.values().next().value);if(!this.active||this.ctx?.state!=='running'||!this.buffers[cue]||this.settings.master===0||this.settings[group]===0||this.shots.length>=6||this.shots.length+this.loops.size>=12)return false;
  const source=this.ctx.createBufferSource();source.buffer=this.buffers[cue];
  let signal=source;
  if(level<1||duration){
   const gain=this.ctx.createGain();
   gain.gain.value=level;
   if(duration){
    const end=this.ctx.currentTime+duration;
    gain.gain.setValueAtTime(level,end-Math.min(.08,duration/2));
    gain.gain.linearRampToValueAtTime(0,end);
   }
   signal.connect(gain);signal=gain;
  }
  if(pan&&this.ctx.createStereoPanner){
   const panner=this.ctx.createStereoPanner();panner.pan.value=pan;
   signal.connect(panner);signal=panner;
  }
  signal.connect(this.groups[group]);
  const shot={source,emitter};this.shots.push(shot);source.onended=()=>this.shots=this.shots.filter(x=>x!==shot);
  if(duration)source.start(0,0,duration);else source.start();
  return true;
 }
}
return {Player,FILES,MUSIC,musicFor};
});
