const {test}=require('node:test');
const assert=require('node:assert/strict');
const {existsSync}=require('node:fs');
const F=require('../../app/src/main/assets/web/engine');
const Art=require('../../app/src/main/assets/web/meadow-seasons');
const Audio=require('../../app/src/main/assets/web/audio');
const E=F.Environment;

function meadow(){
 const s=F.create(0,18);
 s.started=true;s.environment.tutorialDone=true;s.recruitment.nextAttempt=1e9;
 F.World.openLake(s);s.worldTick=7199;F.step(s,{visible:false});F.Shelter.discoverSouth(s);
 Object.assign(s.weather,{kind:'cloud',wind:8,intensity:0,remaining:240,transition:0});
 return s;
}

test('local cricket calls are spaced from dusk into calm autumn nights in the unlocked meadow',()=>{
 const s=meadow(),starts=new Map();
 for(let t=7200;t<8400;t++){
  s.worldTick=t;
  const start=Art.cricketTime(s,E.calendar(s));
  if(start!=null)starts.set(start,E.timeKey(s));
 }
 assert.deepEqual([...starts.values()],['dusk','dusk','night','night','deep']);
 s.worldTick=[...starts.keys()].at(-1);
 assert.equal(Art.cricketTime(s,{id:'summer'}),null);
 Object.assign(s.weather,{kind:'rain',intensity:80});
 assert.equal(Art.cricketTime(s,E.calendar(s)),null);
 Object.assign(s.weather,{kind:'cloud',wind:28});
 assert.equal(Art.cricketTime(s,E.calendar(s)),null);
 s.weather.wind=5;
 s.world.regions=s.world.regions.filter(r=>r!=='south');
 assert.equal(Art.cricketTime(s,E.calendar(s)),null);
});

test('only a nearby live view receives each call once and only a free nearby friend may respond',()=>{
 const s=meadow(),p=s.individuals[0],memo={};
 s.worldTick=7740;
 while(Art.cricketTime(s,E.calendar(s))==null)s.worldTick++;
 const t=s.worldTick,cal=E.calendar(s),site={x:.565,y:1.754,rootY:1.782};
 const ears={x:.66,y:1.77},pos={x:.63,y:1.80};
 Object.assign(p,pos,{B:59,nutrition:65,energy:72,burden:0,drinkCycle:false,shelter:{phase:'outside'}});
 delete p.objectTask;
 const before=JSON.stringify(s);
 assert.equal(Art.cricketFrame(memo,s,cal,t-.1,site,ears),null);
 const sound=Art.cricketFrame(memo,s,cal,t,site,ears);
 assert.ok(sound?.level>.4&&sound.pan<0);
 assert.equal(Art.cricketFrame(memo,s,cal,t+.2,site,ears),null);
 s.worldTick=t+3;
 assert.equal(Art.cricketTime(s,E.calendar(s)),t);
 assert.equal(Art.cricketFrame(memo,s,cal,t+3.1,site,ears),null);
 s.worldTick=t;
 assert.equal(Art.cricketLook(memo,s,p,pos,site,t+.45)?.kind,'cricket');
 assert.equal(Art.cricketLook(memo,s,p,{x:.8,y:1.99},site,t+.45),null);
 assert.equal(Art.cricketLook(memo,s,p,pos,site,t+1.7),null);
 assert.equal(JSON.stringify(s),before);
 p.stroll={firstSouth:true};
 assert.equal(Art.cricketLook(memo,s,p,pos,site,t+.45),null);
 const off={last:t-.1};
 assert.equal(Art.cricketFrame(off,s,cal,t,site,{x:2,y:1.75}),null);
 assert.equal(Art.cricketFrame(off,s,cal,t+.12,site,ears),null);
 assert.equal(Art.cricketFrame({},s,cal,t,site,ears),null);
});

test('snow tracks follow a small ground-only path and fade with time or added snow',()=>{
 const s=meadow(),memo={};
 s.worldTick=10800;
 while(!Art.winterTime(s,E.calendar(s)))s.worldTick++;
 const before=JSON.stringify(s),cal=E.calendar(s),start=s.worldTick;
 const trail=Art.winterFrame(memo,s,cal,0);
 assert.ok(trail.hops.length>=4);
 assert.ok(trail.hops.every(q=>!F.World.inWater(s,q)&&!F.Shelter.cover(s,q)&&F.Space.walkable(s,q)));
 assert.equal(JSON.stringify(s),before);
 const mock={globalAlpha:1,save(){},restore(){},translate(){},rotate(){},scale(){},beginPath(){},ellipse(){},fill(){this.fills++;},fills:0};
 Art.paintTracks(mock,trail,100,100,()=>.15);
 assert.equal(mock.fills,0);
 Art.paintTracks(mock,trail,100,100,()=>.85);
 assert.ok(mock.fills>0);
 const dusted=Art.winterFrame(memo,s,cal,4);
 assert.ok(dusted.amount<trail.amount&&dusted.amount>0);
 assert.equal(Art.winterFrame(memo,s,cal,8),null);
 s.worldTick=start+67;
 assert.ok(Art.winterFrame({},s,cal,0).amount<.3);
 s.worldTick=start+85;
 assert.equal(Art.winterFrame({},s,cal,0),null);
 s.worldTick=start;
 assert.equal(Art.winterFrame({},s,{id:'spring'},0),null);
});

test('the cricket pauses at the landing then walks into the tuft with grounded steps',()=>{
 const start=7752,from={x:.59,y:1.785},to={x:.556,y:1.77},hide={x:.575,y:1.751},site={from,to,hide};
 const read=(age,options=site)=>Art.cricketPose(start,start+age,options);
 assert.equal(read(-.1),null);
 assert.deepEqual([read(.35).x,read(.35).y,read(.35).lift],[from.x,from.y,0]);
 assert.ok(read(1.01).crouch>.85);
 const mid=read(1.16);
 assert.ok(mid.lift>.99&&mid.x>to.x&&mid.x<from.x);
 assert.deepEqual([read(1.45).x,read(1.45).y,read(1.45).lift],[to.x,to.y,0]);
 const pause=read(2.05);
 assert.deepEqual([pause.x,pause.y,pause.lift,pause.gait,pause.opacity],[to.x,to.y,0,0,1]);
 assert.notEqual(pause.antenna,read(1.85).antenna);
 const walking=read(2.80);
 assert.ok(walking.x>to.x&&walking.x<hide.x&&walking.y<to.y);
 assert.equal(walking.lift,0);
 assert.equal(walking.direction,-1);
 assert.ok(Math.abs(walking.gait)>.5&&walking.opacity>.98);
 assert.ok(read(3.41).opacity<.3);
 assert.deepEqual([read(3.52).x,read(3.52).y],[hide.x,hide.y]);
 assert.equal(read(3.68),null);
 assert.equal(read(1.16,{from,to:null}).lift,0);
 assert.equal(read(2.80,{from,to,hide:null}).x,to.x);
 const still=Art.cricketPose(start,start+2.80,site,true);
 assert.deepEqual([still.x,still.y,still.lift,still.antenna],[from.x,from.y,0,0]);
});

test('moving a stone shelf into the cricket lane blocks the covered landing or the whole encounter',()=>{
 const s=meadow(),from={x:.59,y:1.785},to={x:.556,y:1.77};
 const hide={x:.575,y:1.726};
 assert.deepEqual(Art.cricketLane(s,from,to,hide),{from,to,hide});
 s.world.shelf={x:.575,y:1.70};
 assert.deepEqual(Art.cricketLane(s,from,to,hide),{from,to,hide:null});
 s.world.shelf={x:.37,y:1.78};
 assert.deepEqual(Art.cricketLane(s,from,to,hide),{from,to:null,hide:null});
 s.world.shelf.x=.43;
 assert.equal(Art.cricketLane(s,from,to,hide),null);
});

test('the cricket uses garden-sound volume and the existing one-shot limit and pan path',()=>{
 const a=new Audio.Player(),connections=[];
 const node=(name,values={})=>({name,...values,connect(to){connections.push([name,to.name]);},start(){}});
 a.active=true;a.settings={master:1,environment:.7,effects:0};
 a.groups={environment:node('environment'),effects:node('effects')};
 a.ctx={state:'running',createBufferSource:()=>node('source'),
  createGain:()=>node('gain',{gain:{}}),createStereoPanner:()=>node('pan',{pan:{}})};
 a.buffers.meadowCricket={};a.buffers.soil={};
 assert.equal(a.marker('chirp','meadowCricket',undefined,{level:.4,pan:-.2}),true);
 assert.deepEqual(connections,[['source','gain'],['gain','pan'],['pan','environment']]);
 assert.equal(a.marker('chirp','meadowCricket'),false);
 assert.equal(a.marker('foot','soil'),false);
 a.settings.environment=0;
 assert.equal(a.marker('later','meadowCricket'),false);
 assert.ok(existsSync(new URL('../../app/src/main/assets/web/assets/audio/'+Audio.FILES.meadowCricket,'file://'+__filename)));
});
