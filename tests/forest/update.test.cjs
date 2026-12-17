const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const F=require('../../app/src/main/assets/web/engine.js'),A=require('../../app/src/main/assets/web/audio.js'),S=F.Space;
const game=()=>{const s=F.create(1000,33);s.started=true;return s;},near=(x,y)=>a.ok(Math.abs(x-y)<1e-7,`${x} != ${y}`);
test('0.3.1 migration retains coordinates, resources, rewards, names, clocks and random streams',()=>{const s=game();F.advance(s,450);s.rules='SRS-2.5-stage1';s.version='0.3.1';delete s.settings.audio;for(const p of s.patches)p.film=0;for(const p of s.individuals)delete p.motion;const before=F.clone(s),stable=F.clone(s),next=F.migrate(s);F.Shelter.rebuild(stable);for(const k of ['individuals','patches','spring','ledger','rng','worldTick','discoveries','events'])a.deepEqual(next[k],stable[k]);a.equal(next.version,F.VERSION);a.deepEqual(s,before);});
test('relocation preserves biology and pending hydration cycle; write failure is atomic',()=>{const s=game();F.advance(s,8);const p=s.individuals[0],before=F.clone(s),q={x:.50,y:.65};const next=F.transaction(s,n=>F.relocate(n,p.id,q),()=>true);for(const k of ['B','Q','V','energy','mood','nutrition','damage','burden','xp','growthSeconds','first','personality','drinkCycle','actionSeconds'])a.deepEqual(next.individuals[0][k],p[k]);a.deepEqual(next.patches,s.patches);a.deepEqual(next.ledger,s.ledger);a.deepEqual(s,before);a.throws(()=>F.transaction(s,n=>F.relocate(n,p.id,q),()=>false));a.deepEqual(s,before);});
test('placement validates the footprint and limits correction to one adult diameter',()=>{const s=game(),id=s.individuals[0].id;for(const point of [s.spring,s.patches[0],{x:-1,y:.4},{x:NaN,y:.5}])a.equal(S.placement(s,id,point,false).ok,false);const point={x:.07,y:.5},q=S.placement(s,id,point);a.equal(q.ok,true);a.ok(S.distance(point,q)<=S.GU+1e-7);a.equal(S.placement(s,id,{x:-2,y:3}).ok,false);});
test('blocked paths go around the water, and finish at the shallow drinking entrance',()=>{const s=game(),start={x:.12,y:.65},end=S.socket(s,'spring'),route=S.route(s,start,end);a.ok(route);let previous=start;for(const p of route){a.ok(S.segment(s,previous,p));previous=p;}a.ok(S.walkable(s,end));a.ok(end.y>s.spring.y&&S.distance(end,s.spring)<.05);});
test('held plants stay at their reserved origin, use biology time but gain no resting water or energy',()=>{const s=game(),p=s.individuals[0];p.x=.5;p.y=.6;p.action='rest';p.target='shelter';const old=F.clone(p),rng=F.clone(s.rng);F.advance(s,5,{held:p.id});a.equal(p.x,old.x);a.equal(p.y,old.y);a.equal(p.energy,old.energy);a.equal(p.actionSeconds,old.actionSeconds);a.equal(p.motion.water,0);a.equal(s.rng.behavior,rng.behavior);a.notEqual(p.B,old.B);});
test('new movement speed depends on need and root hysteresis, never growth size',()=>{const s=game(),p=s.individuals[0];p.action='wander';p.drinkCycle=false;a.equal(S.gait(p,s).kind,'walk');p.drinkCycle=true;near(S.gait(p,s).speed,S.GU*1.3);p.Q=16;a.equal(S.gait(p,s).kind,'slow');p.Q=13;a.equal(S.gait(p,s).kind,'slow');p.Q=11;a.equal(S.gait(p,s).kind,'hurry');s.weather.wind=75;a.equal(S.gait(p,s).kind,'run');p.energy=30;a.equal(S.gait(p,s).kind,'walk');p.xp=150;near(S.gait(p,s).speed,S.GU);});
function careTrip(stats){
 const s=game(),p=s.individuals[0];
 s.environment.tutorialDone=true;
 s.worldTick=240;
 Object.assign(s.weather,{kind:'sun',wind:20,remaining:240,transition:0});
 Object.assign(p,{x:.35,y:.48,B:60,nutrition:64,energy:84,Q:0,wetSlow:false,nextObjectChoice:0,...stats});
 return {s,p};
}

test('critical dehydration and hunger sprint only on their selected care trip',()=>{
 for(const [stats,reason] of [[{B:15},'water'],[{nutrition:13},'nutrition']]){
  const {s,p}=careTrip(stats);
  F.step(s);
  a.equal(p.objectTask?.reason,reason);
  a.equal(p.motion.kind,'run');
  near(p.motion.distance,S.GU*1.6);
  // Even with a critical need, a different destination does not inherit the sprint.
  a.equal(S.gait(p,s,{x:.45,y:.5}).kind,reason==='water'?'hurry':'walk');
  let received=false;
  for(let i=0;i<16;i++){
   F.step(s);
   if(!(p.motion[reason]>0))continue;
   a.notEqual(p.motion.kind,'run');
   received=true;
   break;
  }
  a.equal(received,true,'the friend reaches the resource and uses it');
 }
});

test('ordinary thirst, fatigue and wet roots keep the established gait',()=>{
 for(const [stats,gait] of [[{B:30},'hurry'],[{B:15,energy:30},'slow'],[{B:15,Q:16},'slow']]){
  const {s,p}=careTrip(stats);
  F.step(s);
  a.equal(p.objectTask?.reason,'water');
  a.equal(p.motion.kind,gait);
 }
 const {s,p}=careTrip({B:15});
 const leisure={x:.4,y:.5,lake:'watch'};
 p.stroll=leisure;
 a.equal(S.gait(p,s,leisure).kind,'walk');
 const puddle={x:.4,y:.5,puddle:F.BambooGrove.SPRING.id};
 p.stroll=puddle;
 a.equal(S.gait(p,s,puddle).kind,'run');
 puddle.arrivedAt=s.worldTick;
 a.equal(S.gait(p,s,puddle).kind,'walk');
});

test('a critical friend can run to an available lakeshore and stop to drink',()=>{
 const {s,p}=careTrip({x:1.30,y:.80,B:15});
 F.World.openLake(s);
 s.spring.water=0;
 F.step(s);
 a.equal(p.stroll?.lake,'drink');
 a.equal(p.motion.kind,'run');
 F.step(s);
 F.step(s);
 a.equal(p.motion.kind,'drink');
 a.equal(p.motion.distance,0);
 a.ok(p.motion.water>0);
});

test('visible drink contacts spend actual supply and disappear when there is no transfer',()=>{const s=game(),p=s.individuals[0];Object.assign(p,S.socket(s,'spring'));p.drinkCycle=true;F.step(s);a.ok(p.motion.water>0);a.equal(p.motion.kind,'drink');a.ok(p.motion.contact);p.B=80;p.Q=0;p.drinkCycle=false;F.step(s);a.equal(p.motion.water,0);a.equal(p.motion.contact,undefined);});
test('connected runoff has one owner and moving terrain never fills its water',()=>{const s=game();s.weather.remaining=240;s.weather.kind='sun';const high=s.patches.find(p=>p.id==='rock'),low=s.patches.find(p=>p.id==='moss');high.S=2;low.S=0;const water=F.totalWater(s);F.step(s,{held:s.individuals[0].id});a.ok(low.S>0);const l=s.ledger;near(F.totalWater(s),water+l.rain+l.spring-l.evaporation-l.outflow-l.physiology);const old=low.S;F.layout(s,{moss:{x:.6,y:.56}});near(s.patches.find(p=>p.id==='moss').S,old);});
test('sound files exist, source hashes match and music uses only full mixes',()=>{const base=path.resolve(__dirname,'../../app/src/main/assets/web/assets/audio'),crypto=require('node:crypto');for(const f of Object.values(A.FILES))a.ok(fs.statSync(path.join(base,f)).size>1000,f);const rows=JSON.parse(fs.readFileSync(path.join(base,'manifest.json')));for(const r of rows)a.equal(crypto.createHash('sha256').update(fs.readFileSync(path.join(base,r.file))).digest('hex'),r.sha256);a.ok(Object.values(A.FILES).filter(f=>f.startsWith('bgm/')).every(f=>f.includes('_FULL.')));});
function audio(){const player=new A.Player(),sources=[];player.ctx={state:'running',currentTime:0,createBufferSource(){const v={connect(){},start(){},stop(){this.onended?.();}};sources.push(v);return v;}};player.groups={effects:{}};player.active=true;player.buffers={drink:{},soil:{}};return {player,sources};}
test('sound contacts deduplicate repeated frames, cap six one-shots and cancel an emitter',()=>{const {player,sources}=audio();a.equal(player.marker('water:1','drink','p'),true);for(let i=0;i<30;i++)a.equal(player.marker('water:1','drink','p'),false);for(let i=0;i<12;i++)player.marker('step:'+i,'soil','p');a.equal(sources.length,6);player.cancelShots('p');a.equal(player.shots.length,0);});
test('muted and missing-buffer events are consumed rather than played late',()=>{const {player,sources}=audio();player.settings.master=0;player.marker('water:1','drink','p');player.settings.master=1;a.equal(player.marker('water:1','drink','p'),false);player.marker('later:1','absent','p');player.buffers.absent={};a.equal(player.marker('later:1','absent','p'),false);a.equal(sources.length,0);});
test('a leaf rustle uses a low effects gain and fades within the first part of the sample',()=>{
 const {player}=audio(),steps=[],gain={gain:{setValueAtTime:(...args)=>steps.push(args),linearRampToValueAtTime:(...args)=>steps.push(args)},connect:target=>a.equal(target,player.groups.effects)};
 player.ctx.createGain=()=>gain;
 player.ctx.createBufferSource=()=>({
  connect:target=>a.equal(target,gain),start:(...args)=>steps.push(args)
 });
 player.buffers.groom={};
 a.equal(player.marker('leaf-brush:1','groom','p',{level:.32,duration:.43}),true);
 a.equal(gain.gain.value,.32);near(steps[0][1],.35);
 a.deepEqual(steps.slice(1),[[0,.43],[0,0,.43]]);
 a.equal(player.marker('leaf-brush:1','groom','p',{level:.32,duration:.43}),false);
});
test('unchanged audio skips gain scheduling and music follows each storm transition',()=>{
 const p=new A.Player(),s=game(),targets=[];
 const gain=channel=>({gain:{setTargetAtTime:(value,at,duration)=>targets.push([channel,value,duration])}});
 p.ctx={state:'running',currentTime:1};p.master=gain('master');
 p.groups={music:gain('music'),environment:gain('environment'),effects:gain('effects')};
 p.sync(s,true);
 a.equal(targets.length,4);
 targets.length=0;
 for(let i=0;i<120;i++)p.sync(s,true);
 a.deepEqual(targets,[]);
 s.environment.storm={phase:'peak'};
 p.sync(s,true);p.sync(s,true);
 a.deepEqual(targets,[['music',s.settings.audio.music*.56,.5]]);
 targets.length=0;
 s.environment.storm=null;
 p.sync(s,true);
 a.deepEqual(targets,[['music',s.settings.audio.music,.5]]);
});
test('audio startup loads one current loop at a time and crossfades when the next track is ready',async()=>{
 const player=new A.Player(),s=game(),requests=[],resolvers=new Map();
 const gain=()=>({connect(){},gain:{setTargetAtTime(){},setValueAtTime(){},linearRampToValueAtTime(){},cancelAndHoldAtTime(){}}});
 player.ctx={state:'running',currentTime:1,decodeAudioData(){},createGain:gain,
  createBufferSource:()=>({connect(){},start(){},stop(){}})};
 player.master=gain();
 player.groups={music:gain(),environment:gain(),effects:gain()};
 player.load=id=>new Promise(resolve=>{requests.push(id);resolvers.set(id,resolve);});
 const decoded=async id=>{resolvers.get(id)({id});await new Promise(resolve=>setImmediate(resolve));};
 s.worldTick=11040;
 player.sync(s,true,false);
 player.sync(s,true,false);
 a.deepEqual(requests,['winterDay']);
 await decoded('winterDay');
 a.deepEqual(requests,['winterDay','forest']);
 a.equal(player.loops.get('winterDay').leaving,false);

 s.worldTick=11640;
 player.sync(s,true,false);
 await decoded('forest');
 a.equal(player.buffers.forest,undefined,'a completed but obsolete ambient decode is discarded');
 a.equal(requests.at(-1),'winterNight');
 a.equal(player.loops.get('winterDay').leaving,false);
 await decoded('winterNight');
 a.equal(player.loops.get('winterDay').leaving,true);
 a.equal(player.loops.get('winterNight').leaving,false);
 player.loops.get('winterDay').source.onended();
 a.equal(player.buffers.winterDay,undefined);
 a.equal(requests.at(-1),'crickets');
 await decoded('crickets');
 a.deepEqual(Object.keys(player.buffers),['winterNight','crickets']);
});
test('unlock only preloads effects and the first visible world adds its current loops',async()=>{
 const previousWindow=globalThis.window,previousFetch=globalThis.fetch,requests=[];
 const gain=()=>({connect(){},gain:{setTargetAtTime(){},setValueAtTime(){},linearRampToValueAtTime(){}}});
 globalThis.window={AudioContext:class {
  constructor(){this.state='suspended';this.currentTime=0;}
  createGain(){return gain();}
  createBufferSource(){return {connect(){},start(){},stop(){}};}
  async resume(){this.state='running';}
  async decodeAudioData(bytes){return bytes;}
 }};
 globalThis.fetch=async url=>{requests.push(url);return {ok:true,arrayBuffer:async()=>({url})};};
 try{
  const player=new A.Player(),s=game();
  s.worldTick=11040;
  await player.unlock();
  await player.loading;
  const effects=Object.values(A.FILES).filter(file=>file.startsWith('sfx/'));
  a.deepEqual(requests,effects.map(file=>'assets/audio/'+file));
  player.sync(s,false,false);
  a.equal(requests.length,effects.length);
  player.sync(s,true,false);
  await new Promise(resolve=>setImmediate(resolve));
  a.deepEqual(requests.slice(effects.length),['assets/audio/'+A.FILES.winterDay,'assets/audio/'+A.FILES.forest]);
  a.deepEqual([...player.loops.keys()],['winterDay','forest']);
 }finally{
  if(previousWindow===undefined)delete globalThis.window;else globalThis.window=previousWindow;
  globalThis.fetch=previousFetch;
 }
});
test('a world gesture can resume paused audio without waiting for the next frame',async()=>{
 const player=new A.Player(),s=game();
 const gain=()=>({connect(){},gain:{setTargetAtTime(){},setValueAtTime(){},linearRampToValueAtTime(){}}});
 let gesture=false,resumes=0;
 player.ctx={
  state:'running',currentTime:0,createGain:gain,
  createBufferSource:()=>({connect(){},start(){},stop(){}}),
  async suspend(){this.state='suspended';},
  async resume(){
   resumes++;
   if(!gesture)throw new Error('Gesture required');
   this.state='running';
  }
 };
 player.master=gain();
 player.groups={music:gain(),environment:gain(),effects:gain()};
 player.buffers={springDay:{},forest:{}};
 player.sync(s,true,false);
 a.equal(player.loops.get('springDay').group,'music');
 player.pause();
 a.equal(player.loops.size,0);
 gesture=true;
 const firstGesture=player.unlock();
 gesture=false;
 await firstGesture;
 a.equal(resumes,1);
 a.equal(player.ctx.state,'running');
 player.sync(s,true,false);
 a.deepEqual([...player.loops.keys()],['springDay','forest']);

 player.pause();
 player.sync(s,true,false);
 player.sync(s,true,false);
 a.equal(resumes,2,'a rejected automatic resume does not repeat every frame');
 a.equal(player.loops.size,0);
 gesture=true;
 const retryGesture=player.unlock();
 gesture=false;
 await retryGesture;
 player.sync(s,true,false);
 a.deepEqual([...player.loops.keys()],['springDay','forest']);
});
test('invalid audio settings are rejected without affecting saved biology',()=>{const s=game(),before=F.clone(s);a.throws(()=>F.transaction(s,n=>n.settings.audio.master=2,()=>true));a.deepEqual(s,before);});

test('surface film wets in rain and dries gradually without creating usable water',()=>{const s=game();s.weather.kind='rain';s.weather.remaining=240;const p=s.patches[0];F.advance(s,60);a.ok(p.film>0);const film=p.film,water=F.totalWater(s),ledger=F.clone(s.ledger);s.weather.kind='sun';F.step(s);a.ok(p.film<film&&p.film>0);const l=s.ledger;near(F.totalWater(s),water+(l.rain-ledger.rain)+(l.spring-ledger.spring)-(l.evaporation-ledger.evaporation)-(l.outflow-ledger.outflow)-(l.physiology-ledger.physiology));});
