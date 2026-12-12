const {test}=require('node:test');
const assert=require('node:assert/strict');
const F=require('../../app/src/main/assets/web/engine');
const A=require('../../app/src/main/assets/web/admin');
const {MeadowGobi:G,MeadowPuddles:P,World:W}=F;

function meadow(){
 const s=F.create(0,25);
 s.started=true;
 for(const id of W.ADMIN_AREAS.slice(0,-1))A.run(F,s,'area',id,true);
 A.run(F,s,'season',1);A.run(F,s,'time','morning');A.run(F,s,'weather','sun');
 s.weather.remaining=240;
 s.world.meadowPuddles=P.active(s).map(p=>({...p,water:p.capacity}));
 return s;
}
const advance=(s,count)=>{for(let i=0;i<count;i++)F.step(s);};

test('five wild Gobi emerge on existing meadow saves and play together before scattering',()=>{
 const s=F.migrate(meadow(),0);
 assert.equal(s.world.meadowGobi,undefined);
 advance(s,1);
 const g=s.world.meadowGobi,first=g.actors.map(({x,y})=>[x,y]);
 assert.equal(g.actors.length,5);
 advance(s,8);
 assert.ok(g.play.ids.length>=2);
 assert.ok(g.actors.some(a=>a.mode==='roam'));
 assert.ok(g.actors.every((a,i)=>a.x!==first[i][0]||a.y!==first[i][1]));
 advance(s,20);
 assert.equal(g.play,undefined);
 assert.equal(g.actors.filter(a=>a.mode==='play').length,0);
 F.valid(s);
});

test('Gobi faces each step including small turns during group play and after loading',()=>{
 const s=meadow(),directions=new Set();
 let shortTurn,playStep=false;
 for(let i=0;i<20;i++){
  advance(s,1);
  for(const a of s.world.meadowGobi.actors){
   const dx=a.x-a.from.x;
   if(Math.abs(dx)<=1e-6)continue;
   const direction=Math.sign(dx);
   directions.add(direction);
   assert.equal(a.facing,direction);
   playStep||=a.mode==='play';
   if(!shortTurn&&Math.abs(dx)<.008){
    const legacy=structuredClone(s);
    legacy.world.meadowGobi.actors[a.id].facing=-direction;
    shortTurn={legacy,id:a.id,direction};
   }
  }
 }
 assert.deepEqual(directions,new Set([-1,1]));
 assert.ok(playStep&&shortTurn);
 const {legacy,id,direction}=shortTurn,loaded=F.migrate(legacy,0);
 for(const reduced of [false,true]){
  assert.equal(G.poses(loaded,loaded.worldTick+.5,reduced).find(p=>p.id===id).face,direction);
 }
});

test('during group play two Gobi briefly wave their fronds in turn',()=>{
 const s=meadow(),wavers=new Set();
 advance(s,8);
 const play=s.world.meadowGobi.play;
 assert.ok(play);
 let positive=false,negative=false;
 while(s.worldTick<play.until){
  for(let frame=0;frame<10;frame++){
   const time=s.worldTick+frame/10;
   const waved=G.poses(s,time,false).filter(p=>p.flutter!==0);
   assert.ok(waved.length<=1);
   for(const p of waved){
    assert.ok(play.ids.includes(p.id));
    wavers.add(p.id);
    positive||=p.flutter>0;negative||=p.flutter<0;
   }
   assert.ok(G.poses(s,time,true).every(p=>p.flutter===0));
  }
  advance(s,1);
 }
 assert.equal(wavers.size,2);
 assert.ok(positive&&negative);
 assert.ok(G.poses(s,s.worldTick,false).every(p=>p.flutter===0));
});

test('buried Gobi replenish and leave edible soil that a hungry friend actually eats and saves',()=>{
 const s=meadow(),p=s.individuals[0];
 Object.assign(p,{x:.91,y:3.65,B:52,nutrition:34,energy:78});
 advance(s,20);
 const g=s.world.meadowGobi,a=g.actors.find(a=>a.mode==='down');
 assert.ok(a);
 assert.equal(G.poses(s,s.worldTick+.9,false).find(p=>p.id===a.id).depth,1);
 const stock=[a.water,a.nutrition];
 advance(s,4);
 assert.ok(a.water>stock[0]&&a.nutrition>stock[1]);
 advance(s,2);
 const mound=G.piles(s)[0],amount=mound.U;
 assert.equal(a.mode,'out');
 assert.deepEqual([mound.x,mound.y],[a.x,a.y]);
 const absorbed=s.objects.ledger.absorbed;
 advance(s,14);
 assert.equal(p.objectTask.object,mound.id);
 assert.ok(p.motion.nutrition>0);
 assert.ok(mound.U<amount);
 assert.equal(s.objects.ledger.absorbed,absorbed);
 const loaded=F.migrate(s,0);
 assert.equal(loaded.individuals[0].target,mound.id);
 assert.equal(G.pile(loaded,mound.id).U,mound.U);
 advance(loaded,60);
 assert.ok(!G.pile(loaded,mound.id));
 assert.notEqual(loaded.individuals[0].objectTask?.object,mound.id);
 F.valid(loaded);
});

test('dry soil and ice do not yield new mounds, and locking the meadow hides its residents and food',()=>{
 const s=meadow();
 Object.assign(s.climate,{T:68,H:37});
 for(const p of P.active(s))p.water=0;
 for(let i=0;i<90;i++){s.worldTick++;G.step(s);}
 assert.equal(G.piles(s).length,0);
 assert.equal(s.world.meadowGobi.actors.length,5);
 A.run(F,s,'season',3);A.run(F,s,'time','noon');s.climate.T=10;
 for(const p of P.active(s))p.water=p.capacity;
 for(let i=0;i<90;i++){s.worldTick++;G.step(s);}
 assert.equal(G.piles(s).length,0);
 A.run(F,s,'area','meadow',false);
 assert.deepEqual(G.poses(s,s.worldTick,false),[]);
 assert.deepEqual(G.piles(s),[]);
 assert.equal(s.world.meadowGobi.actors.length,5);
 F.valid(s);
});

test('Gobi keeps feeding from damp ground when all six food spots are occupied',()=>{
 const s=meadow(),start=s.worldTick;
 Object.assign(s.climate,{T:61,H:76});
 while(G.piles(s).length<6&&s.worldTick-start<180){s.worldTick++;G.step(s);}
 assert.equal(G.piles(s).length,6);
 const g=s.world.meadowGobi,born=g.nextMound,recovered=new Set();
 for(let i=0;i<140;i++){
  const buried=g.actors.filter(a=>a.mode==='down').map(a=>[a,a.water,a.nutrition]);
  s.worldTick++;G.step(s);
  for(const [a,water,nutrition] of buried)if(a.water>water&&a.nutrition>nutrition)recovered.add(a.id);
  assert.equal(G.piles(s).length,6);
 }
 assert.ok(recovered.size>=3);
 assert.equal(g.nextMound,born);
 F.valid(s);
});

test('uncollected food settles gradually and matches after loading and stepping across missed ticks',()=>{
 const s=meadow();
 advance(s,26);
 const mound=G.piles(s)[0],id=mound.id,full=mound.U;
 const start=mound.born+200,middle=mound.born+350,end=mound.until;
 s.worldTick=start;G.step(s);
 assert.equal(G.pile(s,id).U,full);
 s.worldTick=middle;G.step(s);
 assert.ok(Math.abs(G.pile(s,id).U-full/2)<1e-8);
 const loaded=F.migrate(s,0);
 for(let i=middle+1;i<end;i++){
  s.worldTick=i;G.step(s);
 }
 loaded.worldTick=end-1;G.step(loaded);
 assert.ok(Math.abs(G.pile(s,id).U-full/300)<1e-8);
 assert.ok(Math.abs(G.pile(loaded,id).U-G.pile(s,id).U)<1e-8);
 loaded.worldTick=end;G.step(loaded);
 assert.equal(G.pile(loaded,id),undefined);
 F.valid(loaded);
});
